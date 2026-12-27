// 牌匠 CARDWRIGHT — 导出模块（零依赖浏览器 ES Module）
//
// 对外接口（见 BRIEF.md）：
//   svgMarkupToPng(svgMarkup, { scale = 2, width = 750, height = 1050 } = {}) -> Promise<Blob>
//   downloadBlob(blob, filename)
//   downloadText(text, filename, mime = 'application/json')
//   createZip(entries) / buildZipBytes / crc32  （由 ./zip.js 提供）
//   buildPrintSheetHtml({ cards, deckName, subtitle }) -> string
//   openPrintSheet(html) -> boolean
//   sanitizeFilename(name) -> string
//
// 说明：
//  - 光栅化走 Blob URL + <img> + <canvas>，不联网、不依赖第三方库；
//    卡面使用系统字体（Noto Serif SC / Noto Sans SC / Palatino Linotype / Georgia 等），
//    因此不打包字体文件；上传图以 data URL 内联在 SVG 里，导出时同样随 SVG 一起渲染。
//  - 导出前会把根 <svg> 的 width/height 改成 目标像素尺寸（viewBox 不变），
//    这样 Chrome 会按目标分辨率栅格化文字与矢量，而不是先按 750×1050 栅格化再放大。
//  - 失败时抛出 Error，并带 err.code 便于界面给出针对性提示：
//      SVG_INVALID | SVG_LOAD_FAILED | SVG_TIMEOUT | EXTERNAL_RESOURCE
//      | CANVAS_TAINTED | CANVAS_DRAW_FAILED | CANVAS_ENCODE_FAILED
//  - 额外可选参数：timeout（毫秒，默认 20000）、background（如 '#ffffff'，默认透明底）。

import { createZip, buildZipBytes } from './zip.js';

export { createZip, buildZipBytes };

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';
const DEFAULT_TIMEOUT = 20000;
const MAX_CANVAS_SIDE = 16384;
const MAX_CANVAS_AREA = 64 * 1024 * 1024;

/** 生成带 code 的导出错误。 */
function exportError(code, message, cause) {
  const err = new Error(message);
  err.name = 'CardwrightExportError';
  err.code = code;
  if (cause !== undefined) err.cause = cause;
  return err;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* -------------------------------------------------------------------------- */
/* SVG 预处理                                                                  */
/* -------------------------------------------------------------------------- */

/** 找到根 <svg …> 开标签（正确处理引号内的 ">"）。 */
function findRootSvgTag(markup) {
  const start = markup.search(/<svg[\s>]/i);
  if (start === -1) return null;
  let quote = '';
  for (let i = start + 4; i < markup.length; i++) {
    const ch = markup[i];
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return { start, end: i + 1, tag: markup.slice(start, i + 1) };
    }
  }
  return null;
}

/**
 * 给根 <svg> 打补丁：补 xmlns/viewBox，替换 width/height 为目标像素尺寸。
 * 只改根元素属性，不改任何视觉内容。
 */
function patchSvgRoot(markup, { width, height, scale }) {
  const found = findRootSvgTag(markup);
  if (!found) {
    throw exportError('SVG_INVALID', '导出失败：卡面渲染结果不是有效的 SVG（找不到 <svg> 根元素）。');
  }
  const tag = found.tag;
  const selfClosing = /\/\s*>$/.test(tag);
  let attrs = selfClosing ? tag.slice(4, -2) : tag.slice(4, -1);

  // 去掉根元素原有的 width / height（保留 viewBox / preserveAspectRatio / style 等）。
  attrs = attrs.replace(/\s+(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/gi, '');

  const hasAttr = (name) => new RegExp(`\\s${name}\\s*=`, 'i').test(attrs);
  const additions = [];
  if (!hasAttr('xmlns')) additions.push(`xmlns="${SVG_NS}"`);
  if (!hasAttr('xmlns:xlink')) additions.push(`xmlns:xlink="${XLINK_NS}"`);
  if (!hasAttr('viewBox')) additions.push(`viewBox="0 0 ${width} ${height}"`);
  additions.push(`width="${Math.round(width * scale)}"`, `height="${Math.round(height * scale)}"`);

  const newTag = `<svg${attrs} ${additions.join(' ')}${selfClosing ? ' />' : '>'}`;
  return markup.slice(0, found.start) + newTag + markup.slice(found.end);
}

/**
 * SVG 作为 <img> 加载时不能请求任何外部资源（会被浏览器拦截，导致卡图缺失/画布污染）。
 * 提前给出比静默丢图更明确的错误——上传图必须是 data URL。
 */
function assertSelfContained(markup) {
  const externalHref = /(?:^|[\s"'(])(?:xlink:href|href)\s*=\s*["']\s*(?:(?:https?:)?\/\/|ftp:)/i;
  const externalCss = /url\(\s*["']?\s*(?:(?:https?:)?\/\/|ftp:)/i;
  if (externalHref.test(markup) || externalCss.test(markup)) {
    throw exportError(
      'EXTERNAL_RESOURCE',
      '导出失败：卡面包含外部链接资源。离线导出只支持内联 SVG 与上传的 data URL 图片，请重新上传卡图后再试。'
    );
  }
}

/* -------------------------------------------------------------------------- */
/* PNG 导出                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * 把渲染器产出的完整 SVG 字符串光栅化成 PNG。
 *
 * @param {string} svgMarkup 完整 SVG 字符串（根 <svg>，通常 viewBox="0 0 750 1050"）
 * @param {object} [options]
 * @param {1|2|3|number} [options.scale=2] 1/2/3 倍；输出尺寸 = width*scale × height*scale
 * @param {number} [options.width=750] 逻辑宽度（viewBox 宽度）
 * @param {number} [options.height=1050] 逻辑高度（viewBox 高度）
 * @param {number} [options.timeout=20000] 加载/编码超时（毫秒）
 * @param {string|null} [options.background=null] 可选底色（如 '#ffffff'）；默认透明底
 * @returns {Promise<Blob>} PNG Blob（image/png）
 *
 * 注意：对外暴露的是下方带串行队列的封装 `svgMarkupToPng`，本函数为实际执行体。
 */
async function rasterizeSvgToPng(svgMarkup, options = {}) {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw exportError('SVG_INVALID', '导出失败：svgMarkupToPng 需要在浏览器环境中运行。');
  }
  if (typeof svgMarkup !== 'string' || !svgMarkup.trim()) {
    throw exportError('SVG_INVALID', '导出失败：卡面内容为空。');
  }

  const width = Number(options.width ?? 750);
  const height = Number(options.height ?? 1050);
  let scale = Number(options.scale ?? 2);
  if (!Number.isFinite(scale) || scale <= 0) scale = 2;
  if (scale > 4) scale = 4; // 4× 已是 3000×4200，再大浏览器 canvas 也吃不消
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
    throw exportError('SVG_INVALID', '导出失败：卡面尺寸参数无效。');
  }
  const timeout = Math.max(1, Number(options.timeout) || DEFAULT_TIMEOUT);
  const background = typeof options.background === 'string' && options.background ? options.background : null;

  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));
  if (targetW > MAX_CANVAS_SIDE || targetH > MAX_CANVAS_SIDE || targetW * targetH > MAX_CANVAS_AREA) {
    throw exportError('SVG_INVALID', `导出失败：目标尺寸 ${targetW}×${targetH} 超出浏览器画布上限。`);
  }

  const markup = svgMarkup.replace(/^\uFEFF/, '');
  assertSelfContained(markup);
  const patched = patchSvgRoot(markup, { width, height, scale });

  // 系统字体无需等，但若页面恰好在加载 @font-face，稍等一下更稳。
  if (document.fonts && document.fonts.ready) {
    try {
      await Promise.race([document.fonts.ready, delay(1500)]);
    } catch {
      /* 忽略字体等待异常 */
    }
  }

  const svgBlob = new Blob([patched], { type: 'image/svg+xml;charset=utf-8' });
  const objectUrl = URL.createObjectURL(svgBlob);
  const img = new Image();
  const startedAt = Date.now();

  let canvas = null;
  try {
    // —— 1. 用 <img> 加载 SVG ——
    await new Promise((resolve, reject) => {
      let settled = false;
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        img.onload = null;
        img.onerror = null;
        fn(value);
      };
      const timer = setTimeout(() => {
        finish(
          reject,
          exportError(
            'SVG_TIMEOUT',
            `导出失败：卡面渲染超时（超过 ${Math.round(timeout / 1000)} 秒）。请检查卡图是否过大或包含无法加载的图片，然后重试。`
          )
        );
      }, timeout);
      img.onload = () => finish(resolve);
      img.onerror = () => {
        finish(
          reject,
          exportError(
            'SVG_LOAD_FAILED',
            '导出失败：浏览器无法渲染卡面（SVG 解析失败或内嵌图片损坏）。请检查上传的卡图后重试。'
          )
        );
      };
      img.src = objectUrl;
    });

    // 让浏览器完成解码（不支持的旧环境直接跳过；解码失败不阻塞，后续 drawImage 仍会给出结果）。
    if (typeof img.decode === 'function') {
      try {
        await img.decode();
      } catch {
        /* ignore */
      }
    }

    // —— 2. 画到 canvas ——
    canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw exportError('CANVAS_DRAW_FAILED', '导出失败：无法创建 2D 画布。');
    }
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, targetW, targetH);
    }
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    try {
      ctx.drawImage(img, 0, 0, targetW, targetH);
    } catch (err) {
      throw exportError('CANVAS_DRAW_FAILED', '导出失败：把卡面绘制到画布时出错。', err);
    }

    // 主动探测画布是否被跨源内容污染（污染时 getImageData 会抛 SecurityError）。
    try {
      ctx.getImageData(0, 0, 1, 1);
    } catch (err) {
      throw exportError(
        'CANVAS_TAINTED',
        '导出失败：卡面引用了跨域图片，画布被污染。请把卡图上传为本地上传图（data URL）后再导出。',
        err
      );
    }

    // —— 3. 编码为 PNG ——
    const remaining = Math.max(2000, timeout - (Date.now() - startedAt));
    const blob = await new Promise((resolve, reject) => {
      let settled = false;
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(value);
      };
      const timer = setTimeout(() => {
        finish(reject, exportError('SVG_TIMEOUT', '导出失败：PNG 编码超时，请降低导出倍率后重试。'));
      }, remaining);
      try {
        canvas.toBlob((result) => {
          if (result && result.size > 0) {
            finish(resolve, result);
          } else {
            finish(reject, exportError('CANVAS_ENCODE_FAILED', '导出失败：浏览器未能生成 PNG 数据。'));
          }
        }, 'image/png');
      } catch (err) {
        if (err && err.name === 'SecurityError') {
          finish(
            reject,
            exportError('CANVAS_TAINTED', '导出失败：画布被跨源内容污染，无法导出 PNG。', err)
          );
        } else {
          finish(reject, exportError('CANVAS_ENCODE_FAILED', '导出失败：PNG 编码出错。', err));
        }
      }
    });
    return blob;
  } finally {
    try {
      URL.revokeObjectURL(objectUrl);
    } catch {
      /* ignore */
    }
    img.onload = null;
    img.onerror = null;
    img.src = '';
    if (canvas) {
      // 尽早释放 3× 大画布占用的显存/内存。
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

// 串行队列：整套导出（例如 ZIP 里多张卡）即使被 Promise.all 并发调用，也逐张光栅化，
// 避免同时创建多个 2250×3150 大 canvas 造成内存峰值/崩溃；单张导出不受影响。
let pngQueue = Promise.resolve();

/**
 * 把渲染器产出的完整 SVG 字符串光栅化成 PNG。
 *
 * @param {string} svgMarkup 完整 SVG 字符串（根 <svg>，通常 viewBox="0 0 750 1050"）
 * @param {object} [options]
 * @param {1|2|3|number} [options.scale=2] 1/2/3 倍；输出尺寸 = width*scale × height*scale
 * @param {number} [options.width=750] 逻辑宽度（viewBox 宽度）
 * @param {number} [options.height=1050] 逻辑高度（viewBox 高度）
 * @param {number} [options.timeout=20000] 加载/编码超时（毫秒）
 * @param {string|null} [options.background=null] 可选底色（如 '#ffffff'）；默认透明底
 * @returns {Promise<Blob>} PNG Blob（image/png）
 */
export function svgMarkupToPng(svgMarkup, options = {}) {
  const run = pngQueue.then(() => rasterizeSvgToPng(svgMarkup, options));
  // 前一个任务成功或失败都不阻塞后续任务。
  pngQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

/* -------------------------------------------------------------------------- */
/* 下载                                                                        */
/* -------------------------------------------------------------------------- */

/**
 * 触发浏览器下载一个 Blob。
 * @param {Blob} blob
 * @param {string} filename
 * @returns {string} 实际使用的（清理后的）文件名
 */
export function downloadBlob(blob, filename) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    throw new Error('downloadBlob 需要在浏览器环境中运行');
  }
  if (!(blob instanceof Blob)) throw new TypeError('downloadBlob(blob, filename)：blob 必须是 Blob');
  const safeName = sanitizeFilename(filename) || 'download';
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = safeName;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    // 给浏览器足够时间开始下载后再释放 URL。
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* ignore */
      }
    }, 60000);
  }
  return safeName;
}

/**
 * 触发浏览器下载一段文本（JSON / SVG 等），默认 UTF-8。
 * @param {string} text
 * @param {string} filename
 * @param {string} [mime='application/json']
 */
export function downloadText(text, filename, mime = 'application/json') {
  const baseType = String(mime || 'text/plain').trim() || 'text/plain';
  const type = /charset=/i.test(baseType) ? baseType : `${baseType};charset=utf-8`;
  const blob = new Blob([String(text ?? '')], { type });
  return downloadBlob(blob, filename);
}

/* -------------------------------------------------------------------------- */
/* 文件名清理                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * 清理文件名：去掉 Windows 非法字符（<>:"/\|?*）、控制字符、首尾点/空格，
 * 规避 CON/PRN/AUX/NUL/COM1-9/LPT1-9 保留名，限制长度并保留扩展名。
 * 中文、全角标点、空格、·、—、（）等正常保留。
 * @param {string} name
 * @param {string} [fallback='未命名']
 * @returns {string}
 */
export function sanitizeFilename(name, fallback = '未命名') {
  let s = String(name ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>:"/\\|?*]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+\./g, '.')
    .trim();
  s = s.replace(/^[.\s]+/, '').replace(/[.\s]+$/, '');
  if (!s || s === '.' || s === '..') s = String(fallback || '未命名');

  // 保留设备名：CON / PRN / AUX / NUL / COM1-9 / LPT1-9（不含扩展名时也非法）。
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(s.split('.')[0])) {
    s = `_${s}`;
  }

  // 长度限制（按码点计，保留扩展名）。Windows 单段上限 255，这里取 120 更稳妥。
  const MAX = 120;
  const chars = Array.from(s);
  if (chars.length > MAX) {
    const dot = s.lastIndexOf('.');
    const ext = dot > 0 && s.length - dot <= 12 ? s.slice(dot) : '';
    const base = ext ? s.slice(0, dot) : s;
    const baseChars = Array.from(base).slice(0, Math.max(1, MAX - Array.from(ext).length));
    s = `${baseChars.join('').replace(/[.\s]+$/, '')}${ext}`;
  }
  return s || String(fallback || '未命名');
}

/* -------------------------------------------------------------------------- */
/* A4 拼版打印                                                                 */
/* -------------------------------------------------------------------------- */

const PRINT_PER_PAGE = 9;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return ch;
    }
  });
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/\n/g, ' ');
}

/** 去掉 XML 声明 / doctype / 注释首尾（内联进 HTML 时 XML 声明会成为非法节点）。 */
function inlineSvgMarkup(markup) {
  return String(markup ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .trim();
}

const PRINT_SHEET_CSS = `
@page { size: A4; margin: 8mm; }

* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  background: #e9e4d9;
  color: #201b15;
  font-family: "Noto Sans SC", "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
  -webkit-font-smoothing: antialiased;
}

/* —— 屏幕上的预览工具栏（打印时隐藏） —— */
.toolbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 24px;
  padding: 12px 24px;
  background: #14161d;
  color: #ece4d2;
  box-shadow: 0 2px 14px rgba(0, 0, 0, 0.28);
}
.toolbar-title { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 14px; }
.toolbar-title strong {
  font-family: "Noto Serif SC", "Palatino Linotype", Georgia, serif;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #f0d9a6;
}
.toolbar-title span { font-size: 12px; letter-spacing: 0.04em; color: #a8a092; }
.toolbar-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 16px; }
.toolbar .hint { font-size: 11px; color: #8f887b; letter-spacing: 0.03em; }
.toolbar button {
  appearance: none;
  border: 1px solid #c9a65c;
  border-radius: 2px;
  background: linear-gradient(180deg, #d8b56a 0%, #b98f43 100%);
  color: #1b1409;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.1em;
  padding: 8px 20px;
  cursor: pointer;
}
.toolbar button:hover { filter: brightness(1.06); }
.toolbar button:active { transform: translateY(1px); }

/* —— A4 纸张 —— */
.sheets {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 26px;
  padding: 28px 16px 56px;
}
.sheet {
  position: relative;
  flex: none;
  width: 210mm;
  height: 297mm;
  padding: 8mm;
  background: #ffffff;
  box-shadow: 0 14px 38px rgba(38, 28, 14, 0.22), 0 2px 6px rgba(38, 28, 14, 0.14);
  overflow: hidden;
}

/* 页眉：牌组名 / 副标题 / 页码 */
.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6mm;
  height: 11mm;
  margin-bottom: 3mm;
  padding-bottom: 1.6mm;
  border-bottom: 0.25mm solid #cfc7b5;
  line-height: 1;
}
.head-left { display: flex; align-items: baseline; gap: 3.2mm; min-width: 0; }
.eyebrow {
  font-family: "Palatino Linotype", "Noto Serif SC", Georgia, serif;
  font-size: 6.2pt;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #94886f;
  white-space: nowrap;
}
.deck-name {
  font-family: "Noto Serif SC", "Palatino Linotype", Georgia, serif;
  font-size: 13pt;
  font-weight: 700;
  letter-spacing: 0.07em;
  color: #1c1712;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 108mm;
}
.head-right { display: flex; align-items: baseline; gap: 5mm; flex: none; }
.subtitle {
  font-size: 7.5pt;
  letter-spacing: 0.1em;
  color: #6e6454;
  white-space: nowrap;
  max-width: 70mm;
  overflow: hidden;
  text-overflow: ellipsis;
}
.page-no {
  font-family: "JetBrains Mono", "Noto Sans SC", monospace;
  font-size: 8pt;
  letter-spacing: 0.06em;
  color: #3a332a;
  white-space: nowrap;
}

/* 3×3 网格：卡面 60×84mm（严格 5:7），外围留 1.5mm 给角标 */
.grid {
  display: grid;
  grid-template-columns: repeat(3, 60mm);
  grid-auto-rows: 84mm;
  column-gap: 5.5mm;
  row-gap: 5mm;
  width: 191mm;
  margin: 0 1.5mm;
  justify-content: center;
  align-content: start;
}

.cell {
  position: relative;
  width: 60mm;
  height: 84mm;
  break-inside: avoid;
  page-break-inside: avoid;
}
/* 裁切虚线：位于卡面边缘外 0.9mm，沿卡片轮廓 */
.cell::after {
  content: "";
  position: absolute;
  inset: -0.9mm;
  border: 0.16mm dashed #b7ae9a;
  pointer-events: none;
}
/* 四角裁切角标：距卡角 1.5mm，L 形，落在留白/网格间隙里 */
.crop {
  position: absolute;
  width: 1.5mm;
  height: 1.5mm;
  z-index: 3;
  pointer-events: none;
}
.crop-tl { top: -1.5mm; left: -1.5mm; border-top: 0.18mm solid #8f8672; border-left: 0.18mm solid #8f8672; }
.crop-tr { top: -1.5mm; right: -1.5mm; border-top: 0.18mm solid #8f8672; border-right: 0.18mm solid #8f8672; }
.crop-bl { bottom: -1.5mm; left: -1.5mm; border-bottom: 0.18mm solid #8f8672; border-left: 0.18mm solid #8f8672; }
.crop-br { bottom: -1.5mm; right: -1.5mm; border-bottom: 0.18mm solid #8f8672; border-right: 0.18mm solid #8f8672; }

.card {
  width: 60mm;
  height: 84mm;
  overflow: hidden;
  background: #0b0d13;
}
.card > svg {
  display: block !important;
  width: 100% !important;
  height: 100% !important;
  max-width: none !important;
  max-height: none !important;
}
.cell-missing {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f0ece3;
  color: #8b8172;
  font-size: 9pt;
  letter-spacing: 0.08em;
  border: 0.2mm dashed #b7ae9a;
}
.empty {
  margin: 20mm auto 0;
  padding: 12mm;
  text-align: center;
  color: #8b8172;
  font-size: 11pt;
  letter-spacing: 0.1em;
  border: 0.3mm dashed #c9c0ad;
  width: 120mm;
}
.sheet-foot {
  position: absolute;
  left: 8mm;
  right: 8mm;
  bottom: 3.2mm;
  display: flex;
  justify-content: space-between;
  font-size: 6pt;
  letter-spacing: 0.16em;
  color: #a79d8a;
  font-family: "Palatino Linotype", "Noto Sans SC", serif;
}

/* —— 打印 —— */
@media print {
  html, body {
    width: auto;
    height: auto;
    background: #ffffff !important;
  }
  .no-print { display: none !important; }
  .sheets {
    display: block;
    padding: 0;
    margin: 0;
  }
  .sheet {
    width: 194mm;
    height: 280mm; /* 8mm 页边距内可用 194×281mm，留 1mm 防浏览器舍入产生空白页 */
    margin: 0;
    padding: 0;
    box-shadow: none;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
  }
  .sheet:last-child {
    page-break-after: auto;
    break-after: auto;
  }
  .cell, .card, .sheet-head { break-inside: avoid; page-break-inside: avoid; }
  .toolbar { display: none !important; }
  .sheet-foot { left: 0; right: 0; bottom: 0; }
}
`;

/**
 * 生成 A4 竖版 3×3 拼版打印 HTML（每页 9 张，自动分页）。
 *
 * @param {object} params
 * @param {Array<{title?: string, svgMarkup: string}>} [params.cards]
 * @param {string} [params.deckName='未命名牌组']
 * @param {string} [params.subtitle='']
 * @returns {string} 完整 HTML 文档字符串（可直接交给 openPrintSheet 或写入 iframe/新窗口）
 */
export function buildPrintSheetHtml({ cards, deckName, subtitle } = {}) {
  const list = Array.isArray(cards) ? cards : [];
  const name = String(deckName ?? '').trim() || '未命名牌组';
  const sub = String(subtitle ?? '').trim();
  const pageCount = Math.max(1, Math.ceil(list.length / PRINT_PER_PAGE));

  const pagesHtml = [];
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
    const pageCards = list.slice(pageIndex * PRINT_PER_PAGE, (pageIndex + 1) * PRINT_PER_PAGE);
    let body;
    if (!list.length) {
      body = `<div class="empty">本牌组暂无卡牌，添加卡牌后再来打印拼版。</div>`;
    } else if (!pageCards.length) {
      body = '';
    } else {
      const cells = pageCards
        .map((card, i) => {
          const title = String(card && card.title != null ? card.title : `卡牌 ${pageIndex * PRINT_PER_PAGE + i + 1}`);
          const markup = inlineSvgMarkup(card && card.svgMarkup);
          const face = /<svg[\s>]/i.test(markup)
            ? markup
            : `<div class="cell-missing" role="img" aria-label="${escapeAttr(title)}">卡面暂不可用</div>`;
          return `<div class="cell" data-title="${escapeAttr(title)}" aria-label="${escapeAttr(title)}">` +
            `<div class="card" role="img" aria-label="${escapeAttr(title)}">${face}</div>` +
            `<span class="crop crop-tl" aria-hidden="true"></span>` +
            `<span class="crop crop-tr" aria-hidden="true"></span>` +
            `<span class="crop crop-bl" aria-hidden="true"></span>` +
            `<span class="crop crop-br" aria-hidden="true"></span>` +
            `</div>`;
        })
        .join('\n');
      body = `<div class="grid">${cells}</div>`;
    }

    pagesHtml.push(
      `<section class="sheet" data-page="${pageIndex + 1}" data-total="${pageCount}" aria-label="第 ${pageIndex + 1} 页，共 ${pageCount} 页">` +
        `<header class="sheet-head">` +
        `<div class="head-left"><span class="eyebrow">Cardwright · Print Sheet</span><span class="deck-name">${escapeHtml(name)}</span></div>` +
        `<div class="head-right">${sub ? `<span class="subtitle">${escapeHtml(sub)}</span>` : ''}<span class="page-no">第 ${pageIndex + 1} / ${pageCount} 页</span></div>` +
        `</header>` +
        body +
        `<footer class="sheet-foot" aria-hidden="true"><span>牌匠 CARDWRIGHT · 裁切线仅作参考，请以 100% 比例打印</span><span>${pageIndex + 1} / ${pageCount}</span></footer>` +
        `</section>`
    );
  }

  const totalCards = list.length;
  const title = `拼版打印 · ${name}`;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="generator" content="牌匠 CARDWRIGHT">
<link rel="icon" href="data:,">
<title>${escapeHtml(title)}</title>
<style>${PRINT_SHEET_CSS}</style>
</head>
<body>
<div class="toolbar no-print" role="toolbar" aria-label="打印工具栏">
  <div class="toolbar-title">
    <strong>拼版打印预览</strong>
    <span>${escapeHtml(name)}${sub ? ` · ${escapeHtml(sub)}` : ''} · ${totalCards} 张卡牌 · 共 ${pageCount} 页 A4</span>
  </div>
  <div class="toolbar-actions">
    <span class="hint">打印请选择 A4 竖版、100% 比例（勿缩放），每页 9 张</span>
    <button type="button" onclick="window.print()">打印 / 另存为 PDF</button>
  </div>
</div>
<main class="sheets">
${pagesHtml.join('\n')}
</main>
</body>
</html>
`;
}

/* -------------------------------------------------------------------------- */
/* 打开打印窗口                                                                */
/* -------------------------------------------------------------------------- */

/** 等待打印页内联 SVG 里的 data URL 图片完成解码（避免 print 时上传图尚未绘制）。 */
function waitForInlineImages(win, doc, timeout = 2500) {
  let images = [];
  try {
    images = Array.from(doc.querySelectorAll('image'));
  } catch {
    return Promise.resolve();
  }
  if (!images.length) return Promise.resolve();
  const tasks = images.map((el) => {
    let href = null;
    try {
      href = el.getAttribute('href') || el.getAttributeNS(XLINK_NS, 'href');
    } catch {
      href = null;
    }
    if (!href || !/^data:/i.test(href)) return Promise.resolve();
    return new Promise((resolve) => {
      try {
        const probe = new win.Image();
        probe.onload = () => resolve();
        probe.onerror = () => resolve();
        probe.src = href;
        if (typeof probe.decode === 'function') probe.decode().then(resolve, resolve);
      } catch {
        resolve();
      }
    });
  });
  return Promise.race([Promise.all(tasks), delay(timeout)]);
}

function waitForPopupReady(win) {
  return new Promise((resolve) => {
    const doc = win.document;
    const start = async () => {
      // 先等内联 SVG 的 dataURL 图片解码完成，再等字体与两帧布局。
      try {
        await waitForInlineImages(win, doc);
      } catch {
        /* ignore */
      }
      try {
        const fonts = doc.fonts;
        if (fonts && fonts.ready) {
          await Promise.race([fonts.ready, delay(2500)]);
        }
      } catch {
        /* ignore */
      }
      // 等两帧让内联 SVG 完成布局与绘制（字体/排版稳定），再加一点缓冲。
      await new Promise((done) => {
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          clearTimeout(fallback);
          done();
        };
        const fallback = setTimeout(finish, 700);
        try {
          const raf = win.requestAnimationFrame || ((cb) => setTimeout(cb, 16));
          raf(() => raf(finish));
        } catch {
          finish();
        }
      });
      await delay(160);
      resolve();
    };

    let started = false;
    const launch = () => {
      if (started) return;
      started = true;
      start();
    };

    try {
      if (doc.readyState === 'complete') {
        launch();
      } else {
        let timer = setTimeout(launch, 3000);
        win.addEventListener(
          'load',
          () => {
            clearTimeout(timer);
            launch();
          },
          { once: true }
        );
      }
    } catch {
      launch();
    }
  });
}

/**
 * 在新窗口写入拼版 HTML，等渲染/字体就绪后自动调起打印。
 * 同步返回：
 *  - true：窗口已打开并写入，打印触发在后台异步进行；
 *  - false：弹窗被浏览器拦截、HTML 为空或写入失败（未打开任何窗口）。
 *
 * @param {string} html buildPrintSheetHtml() 生成的完整 HTML
 * @returns {boolean}
 */
export function openPrintSheet(html) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (typeof html !== 'string' || !html.trim()) return false;

  let win = null;
  try {
    win = window.open('', '_blank');
  } catch {
    win = null;
  }
  if (!win) return false;

  try {
    win.document.open();
    win.document.write(html);
    win.document.close();
  } catch {
    try {
      win.close();
    } catch {
      /* ignore */
    }
    return false;
  }

  // 不阻塞调用方；即使打印被取消/窗口已关闭，也只记录日志，不影响应用。
  waitForPopupReady(win)
    .then(() => {
      try {
        if (win.closed) return;
        if (typeof win.focus === 'function') win.focus();
        win.print();
      } catch (err) {
        console.error('[cardwright] 打印窗口未能触发打印：', err);
      }
    })
    .catch((err) => {
      console.error('[cardwright] 打印窗口准备失败：', err);
    });

  return true;
}

export default {
  svgMarkupToPng,
  downloadBlob,
  downloadText,
  createZip,
  buildPrintSheetHtml,
  openPrintSheet,
  sanitizeFilename,
};
