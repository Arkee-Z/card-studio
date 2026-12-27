// 牌匠 CARDWRIGHT — 导出模块自测（浏览器端，由 _export-check/run.mjs 通过 CDP 驱动）
import {
  svgMarkupToPng,
  downloadBlob,
  downloadText,
  createZip,
  buildPrintSheetHtml,
  openPrintSheet,
  sanitizeFilename,
} from '../src/export.js';
import { crc32, buildZipBytes } from '../src/zip.js';
import { renderCardSvg } from '../src/render.js';
import { SAMPLE_DECK } from '../src/presets.js';
import { ART } from '../src/art.js';

const CHECK = (window.__EXPORT_CHECK__ = {
  startedAt: new Date().toISOString(),
  done: false,
  current: null,
  results: [],
  meta: {},
});

const resultsEl = document.getElementById('results');
const summaryEl = document.getElementById('summary');

function logResult(name, ok, detail, ms) {
  CHECK.results.push({ name, ok, detail: detail == null ? '' : String(detail), ms: Math.round(ms) });
  const li = document.createElement('li');
  li.className = ok ? 'ok' : 'fail';
  li.innerHTML = `<span class="mark">${ok ? 'PASS' : 'FAIL'}</span><span class="name"></span><span class="detail"></span>`;
  li.querySelector('.name').textContent = name;
  li.querySelector('.detail').textContent = detail == null ? '' : String(detail);
  resultsEl.appendChild(li);
  if (summaryEl) summaryEl.textContent = `${CHECK.results.filter((r) => r.ok).length} / ${CHECK.results.length}`;
}

async function test(name, fn) {
  CHECK.current = name;
  const t0 = performance.now();
  try {
    const detail = await fn();
    logResult(name, true, detail, performance.now() - t0);
  } catch (err) {
    logResult(name, false, err && err.stack ? err.stack : String(err), performance.now() - t0);
  } finally {
    CHECK.current = null;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || '断言失败');
}
function assertEq(actual, expected, msg) {
  if (actual !== expected) throw new Error(`${msg || '断言失败'}：期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`);
}
function assertClose(actual, expected, tolerance, msg) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${msg || '断言失败'}：期望 ${expected}±${tolerance}，实际 ${actual}`);
  }
}
async function expectReject(promise, expectedCode, label) {
  try {
    await promise;
  } catch (err) {
    if (expectedCode && err && err.code !== expectedCode) {
      throw new Error(`${label}: 期望错误码 ${expectedCode}，实际 ${err.code || '(无)'} — ${err.message}`);
    }
    return err;
  }
  throw new Error(`${label}: 期望被拒绝，但成功返回了`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ */
/* 测试素材                                                            */
/* ------------------------------------------------------------------ */

function makeTestImageDataUrl() {
  const c = document.createElement('canvas');
  c.width = 200;
  c.height = 200;
  const g = c.getContext('2d');
  const quads = [
    ['#ff2d95', 0, 0],
    ['#1e90ff', 100, 0],
    ['#2ecc71', 0, 100],
    ['#00d5ff', 100, 100],
  ];
  for (const [color, x, y] of quads) {
    g.fillStyle = color;
    g.fillRect(x, y, 100, 100);
  }
  return c.toDataURL('image/png');
}
const TEST_IMG = makeTestImageDataUrl();

/** 一张 750×1050 的完整卡面（Noto 系统字体 + 渐变 + 内联 dataURL 上传图 + 中文）。 */
function buildCardSvg({
  uid = 'tcard',
  title = '星穹织梦者',
  typeLine = '英雄 · 星界',
  image = TEST_IMG,
  palette = ['#10182e', '#1d2b4d', '#0a0d18'],
  glow = '#7fa7ff',
} = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 750 1050" width="750" height="1050">
  <defs>
    <linearGradient id="${uid}-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${palette[0]}"/><stop offset="0.55" stop-color="${palette[1]}"/><stop offset="1" stop-color="${palette[2]}"/>
    </linearGradient>
    <radialGradient id="${uid}-glow" cx="0.5" cy="0.3" r="0.62">
      <stop offset="0" stop-color="${glow}" stop-opacity="0.5"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="${uid}-clip"><rect x="50" y="470" width="300" height="300" rx="18"/></clipPath>
    <filter id="${uid}-blur"><feGaussianBlur stdDeviation="6"/></filter>
  </defs>
  <rect width="750" height="1050" fill="url(#${uid}-bg)"/>
  <rect width="750" height="1050" fill="url(#${uid}-glow)"/>
  <g fill="#f4e6c6" opacity="0.8">
    <circle cx="90" cy="410" r="2.4"/><circle cx="660" cy="360" r="1.8"/><circle cx="140" cy="330" r="1.5"/>
    <circle cx="610" cy="830" r="2.2"/><circle cx="320" cy="400" r="1.4"/><circle cx="470" cy="330" r="1.9"/>
  </g>
  <circle cx="70" cy="70" r="34" fill="#0b0d18" stroke="#d8b56a" stroke-width="2"/>
  <text x="70" y="82" text-anchor="middle" font-family="'Noto Serif SC', 'Palatino Linotype', serif" font-size="38" font-weight="700" fill="#f4e6c6">4</text>
  <rect x="44" y="44" width="662" height="962" rx="28" fill="none" stroke="#d8b56a" stroke-opacity="0.55" stroke-width="2"/>
  <text x="375" y="140" text-anchor="middle" font-family="'Noto Serif SC', 'Songti SC', serif" font-size="64" font-weight="700" letter-spacing="3" fill="#f4e6c6">${title}</text>
  <text x="375" y="196" text-anchor="middle" font-family="'Noto Sans SC', 'Microsoft YaHei', sans-serif" font-size="26" letter-spacing="4" fill="#c8b98f">${typeLine}</text>
  <g clip-path="url(#${uid}-clip)">
    <image href="${image}" x="50" y="470" width="300" height="300" preserveAspectRatio="none"/>
  </g>
  <rect x="50" y="470" width="300" height="300" rx="18" fill="none" stroke="#e8c987" stroke-width="2" opacity="0.7"/>
  <text x="390" y="545" font-family="'Noto Serif SC', serif" font-size="32" font-weight="700" fill="#f3e9d2">星轨编织</text>
  <text x="390" y="600" font-family="'Noto Sans SC', sans-serif" font-size="24" fill="#e6dcc6">每当你施放法术，</text>
  <text x="390" y="640" font-family="'Noto Sans SC', sans-serif" font-size="24" fill="#e6dcc6">抽一张牌。</text>
  <text x="390" y="700" font-family="'Noto Serif SC', serif" font-size="22" fill="#b9ac8e">她以群星为线，</text>
  <text x="390" y="732" font-family="'Noto Serif SC', serif" font-size="22" fill="#b9ac8e">缝合尚未发生的夜晚。</text>
  <text x="375" y="880" text-anchor="middle" font-family="'Noto Serif SC', serif" font-size="23" fill="#d9cdb4">她以群星为线，缝合每一个尚未发生的夜晚。</text>
  <text x="375" y="980" text-anchor="middle" font-family="'Palatino Linotype', 'Noto Serif SC', Georgia, serif" font-size="18" letter-spacing="3" fill="#d8b56a">MYRIA · 001/120 · 绘：砚青</text>
  <text x="375" y="1012" text-anchor="middle" font-family="'JetBrains Mono', 'Noto Sans SC', monospace" font-size="12" letter-spacing="2" fill="#93a0bd">CARDWRIGHT · EXPORT PROOF</text>
</svg>`;
}

const SERIF_NOTO = "'Noto Serif SC', 'Songti SC', serif";
const SERIF_SIMSUN = "'SimSun', 'Songti SC', serif";
const SANS_NOTO = "'Noto Sans SC', 'Microsoft YaHei', sans-serif";
const SANS_YAHEI = "'Microsoft YaHei', 'PingFang SC', sans-serif";

function buildProofSvg(serifFamily, sansFamily) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 1050" width="750" height="1050">
  <rect width="750" height="1050" fill="#ffffff"/>
  <text x="375" y="210" text-anchor="middle" font-family="${serifFamily}" font-size="84" font-weight="700" fill="#111111">星穹织梦者</text>
  <text x="375" y="320" text-anchor="middle" font-family="${sansFamily}" font-size="40" fill="#111111">牌匠 · 卡牌工作台</text>
  <text x="375" y="410" text-anchor="middle" font-family="'Palatino Linotype', Georgia, serif" font-size="36" fill="#111111">CARDWRIGHT · Print Proof</text>
  <text x="375" y="480" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="22" fill="#111111">MYRIA · 001/120</text>
  <text x="375" y="580" text-anchor="middle" font-family="'Noto Serif SC', serif" font-size="28" fill="#333333">她以群星为线，缝合每一个尚未发生的夜晚。</text>
</svg>`;
}

/* ------------------------------------------------------------------ */
/* 图片 / PNG 工具                                                     */
/* ------------------------------------------------------------------ */

async function blobToBitmap(blob) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob);
    } catch {
      /* fall through */
    }
  }
  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('PNG 图片解码失败'));
    img.src = URL.createObjectURL(blob);
  });
}

async function readPixels(blob) {
  const bmp = await blobToBitmap(blob);
  const width = bmp.width;
  const height = bmp.height;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const { data } = ctx.getImageData(0, 0, width, height);
  if (bmp.close) bmp.close();
  canvas.width = 0;
  canvas.height = 0;
  return { width, height, data };
}

async function pngInfo(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) assert(bytes[i] === sig[i], 'PNG 签名不正确');
  assert(bytes[12] === 73 && bytes[13] === 72 && bytes[14] === 68 && bytes[15] === 82, 'PNG 缺少 IHDR 块');
  const dv = new DataView(bytes.buffer);
  const width = dv.getUint32(16);
  const height = dv.getUint32(20);
  // 末尾应存在 IEND 块
  const iend = bytes.length - 8;
  assert(bytes[iend] === 73 && bytes[iend + 1] === 69 && bytes[iend + 2] === 78 && bytes[iend + 3] === 68, 'PNG 缺少 IEND 结束块');
  return { width, height, bytes: bytes.length };
}

function pixelAt(img, x, y) {
  const i = (y * img.width + x) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
}
function colorDiff(a, b) {
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]), Math.abs(a[3] - b[3]));
}

/** 比较两张同尺寸图，统计明显不同的像素数（按通道差 > threshold）。 */
function diffImages(a, b, threshold = 24) {
  assert(a.width === b.width && a.height === b.height, `尺寸不一致：${a.width}×${a.height} vs ${b.width}×${b.height}`);
  let count = 0;
  let max = 0;
  const n = a.width * a.height;
  for (let i = 0; i < n; i++) {
    const j = i * 4;
    const d = Math.max(
      Math.abs(a.data[j] - b.data[j]),
      Math.abs(a.data[j + 1] - b.data[j + 1]),
      Math.abs(a.data[j + 2] - b.data[j + 2])
    );
    if (d > threshold) count++;
    if (d > max) max = d;
  }
  return { count, max };
}

/** 统计区域内的“墨迹”像素（RGB 均小于阈值）。 */
function countInk(img, x0, y0, x1, y1, threshold = 110) {
  let n = 0;
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(img.height, Math.ceil(y1)); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(img.width, Math.ceil(x1)); x++) {
      const i = (y * img.width + x) * 4;
      if (img.data[i] < threshold && img.data[i + 1] < threshold && img.data[i + 2] < threshold) n++;
    }
  }
  return n;
}

async function saveBlob(rel, blob) {
  const res = await fetch('/__save?path=' + encodeURIComponent(rel), { method: 'POST', body: blob });
  if (!res.ok) throw new Error(`保存 ${rel} 失败：HTTP ${res.status}`);
  return await res.json();
}
async function saveText(rel, text) {
  return await saveBlob(rel, new Blob([text], { type: 'text/plain;charset=utf-8' }));
}

/* ------------------------------------------------------------------ */
/* ZIP 解析辅助（用于断言）                                            */
/* ------------------------------------------------------------------ */

function parseZip(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // EOCD 在最后 22 字节（本测试无注释）
  const eocdOffset = bytes.length - 22;
  const eocdSig = dv.getUint32(eocdOffset, true);
  assert(eocdSig === 0x06054b50, 'EOCD 签名不正确');
  const total = dv.getUint16(eocdOffset + 10, true);
  const cdSize = dv.getUint32(eocdOffset + 12, true);
  const cdOffset = dv.getUint32(eocdOffset + 16, true);
  assert(cdOffset + cdSize === eocdOffset, '中央目录结束位置与 EOCD 不吻合');
  const entries = [];
  let p = cdOffset;
  const dec = new TextDecoder();
  for (let i = 0; i < total; i++) {
    const sig = dv.getUint32(p, true);
    assert(sig === 0x02014b50, `中央目录第 ${i} 项签名不正确`);
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    const crc = dv.getUint32(p + 16, true);
    const csize = dv.getUint32(p + 20, true);
    const usize = dv.getUint32(p + 24, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const extAttr = dv.getUint32(p + 38, true);
    const localOffset = dv.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    // 本地文件头
    const lSig = dv.getUint32(localOffset, true);
    assert(lSig === 0x04034b50, `本地文件头签名不正确：${name}`);
    const lFlags = dv.getUint16(localOffset + 6, true);
    const lMethod = dv.getUint16(localOffset + 8, true);
    const lCrc = dv.getUint32(localOffset + 14, true);
    const lCsize = dv.getUint32(localOffset + 18, true);
    const lUsize = dv.getUint32(localOffset + 22, true);
    const lNameLen = dv.getUint16(localOffset + 26, true);
    const lExtraLen = dv.getUint16(localOffset + 28, true);
    const lName = dec.decode(bytes.subarray(localOffset + 30, localOffset + 30 + lNameLen));
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const data = bytes.subarray(dataStart, dataStart + csize);
    entries.push({
      name, flags, method, crc, csize, usize, extAttr, localOffset,
      lFlags, lMethod, lCrc, lCsize, lUsize, lName, data,
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return { total, entries, cdOffset, cdSize };
}

/* ------------------------------------------------------------------ */
/* 测试                                                                */
/* ------------------------------------------------------------------ */

async function main() {
  // ---------- CRC32 / 文件名 ----------
  await test('crc32 标准向量', () => {
    assertEq(crc32(''), 0, '空串 CRC32');
    assertEq(crc32('123456789'), 0xcbf43926, '123456789 CRC32');
    assertEq(crc32('a'), 0xe8b7be43, '"a" CRC32');
    const cn = crc32('牌匠 CARDWRIGHT');
    CHECK.meta.crcCn = cn;
    return '123456789 → 0xCBF43926；牌匠 CARDWRIGHT → 0x' + cn.toString(16).toUpperCase().padStart(8, '0');
  });

  await test('sanitizeFilename 非法字符 / 中文 / 保留名 / 长度', () => {
    const cases = [
      ['牌匠:测试/文件*?.txt', '牌匠 测试 文件.txt'],
      ['星陨纪元：第一幕', '星陨纪元：第一幕'],
      ['星陨纪元 · 星穹篇', '星陨纪元 · 星穹篇'],
      ['CON.png', '_CON.png'],
      ['aux', '_aux'],
      ['LPT1.txt', '_LPT1.txt'],
      ['  ..隐藏..  ', '隐藏'],
      ['', '未命名'],
      ['a/b\\c|d<e>f"g?h', 'a b c d e f g h'],
    ];
    for (const [input, expected] of cases) {
      assertEq(sanitizeFilename(input), expected, `sanitize(${JSON.stringify(input)})`);
    }
    const long = sanitizeFilename('牌'.repeat(300) + '.png');
    assert(long.length <= 120, `长度应 ≤120，实际 ${long.length}`);
    assert(long.endsWith('.png'), '长文件名应保留扩展名');
    assert(!/[<>:"/\\|?*]/.test(sanitizeFilename('x<>:"/\\|?*y.png')), '仍含非法字符');
    return '9 组用例 + 超长名截断通过';
  });

  await test('downloadBlob / downloadText 触发下载并清理文件名', async () => {
    const origClick = HTMLAnchorElement.prototype.click;
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    let captured = null;
    let capturedBlob = null;
    let revoked = 0;
    HTMLAnchorElement.prototype.click = function () {
      captured = { download: this.download, href: this.href, rel: this.rel };
    };
    URL.createObjectURL = (blob) => {
      capturedBlob = blob;
      return 'blob:cardwright-test';
    };
    URL.revokeObjectURL = () => {
      revoked++;
    };
    try {
      const name = downloadBlob(new Blob(['hello'], { type: 'text/plain' }), '牌匠:测试/文件*?.txt');
      assertEq(name, '牌匠 测试 文件.txt', 'downloadBlob 返回清理后的文件名');
      assertEq(captured.download, '牌匠 测试 文件.txt', 'a[download]');
      assertEq(captured.href, 'blob:cardwright-test', 'a[href]');
      assertEq(captured.rel, 'noopener', 'a[rel]');
      assert(capturedBlob instanceof Blob && capturedBlob.type === 'text/plain', '传入 Blob');

      captured = null;
      capturedBlob = null;
      downloadText('{"牌匠":true}', '牌匠-卡组.json');
      assertEq(captured.download, '牌匠-卡组.json', 'downloadText 文件名');
      assertEq(capturedBlob.type, 'application/json;charset=utf-8', 'downloadText MIME');
      assertEq(await capturedBlob.text(), '{"牌匠":true}', 'downloadText 内容');

      downloadText('<svg/>', 'a.svg', 'image/svg+xml; charset=utf-8');
      assertEq(capturedBlob.type, 'image/svg+xml; charset=utf-8', '已有 charset 不重复追加');
      return '锚点 download/href/rel、MIME、UTF-8 内容、文件名清理均正确';
    } finally {
      HTMLAnchorElement.prototype.click = origClick;
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
      setTimeout(() => {
        void revoked;
      }, 0);
    }
  });

  // ---------- PNG 导出 ----------
  let pngScale1 = null;
  let pngScale2 = null;
  let pngScale3 = null;

  await test('PNG scale=1：750×1050、image/png、非空', async () => {
    const blob = await svgMarkupToPng(buildCardSvg({ uid: 's1' }), { scale: 1 });
    pngScale1 = blob;
    assert(blob instanceof Blob, '应返回 Blob');
    assertEq(blob.type, 'image/png', 'Blob type');
    const info = await pngInfo(blob);
    assertEq(info.width, 750, '宽度');
    assertEq(info.height, 1050, '高度');
    assert(blob.size > 30000, `PNG 体积过小：${blob.size}`);
    return `${info.width}×${info.height}，${(blob.size / 1024).toFixed(1)} KB`;
  });

  await test('PNG scale=2：1500×2100、非空、色彩与透明通道正常', async () => {
    const blob = await svgMarkupToPng(buildCardSvg({ uid: 's2' }), { scale: 2 });
    pngScale2 = blob;
    const info = await pngInfo(blob);
    assertEq(info.width, 1500, '宽度');
    assertEq(info.height, 2100, '高度');
    assert(blob.size > 100000, `PNG 体积过小：${blob.size}`);
    const img = await readPixels(blob);
    // 统计不透明像素 / 颜色多样性 / 亮度
    let opaque = 0;
    let bright = 0;
    const quant = new Set();
    for (let i = 0; i < img.width * img.height; i++) {
      const j = i * 4;
      const r = img.data[j], g = img.data[j + 1], b = img.data[j + 2], a = img.data[j + 3];
      if (a > 250) opaque++;
      if (r > 190 && g > 175 && b > 140) bright++;
      quant.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
    }
    const total = img.width * img.height;
    assert(opaque === total, `应有完整不透明背景，实际 ${opaque}/${total}`);
    assert(bright > 3000, `浅色文字/边框像素过少：${bright}`);
    assert(quant.size > 120, `颜色过于单一（可能空白/纯色）：${quant.size}`);
    return `1500×2100，${(blob.size / 1024).toFixed(1)} KB，不透明 ${(opaque / total * 100).toFixed(1)}%，色阶 ${quant.size}，浅色像素 ${bright}`;
  });

  await test('PNG scale=3：2250×3150、非空、内容非空白', async () => {
    const blob = await svgMarkupToPng(buildCardSvg({ uid: 's3' }), { scale: 3 });
    pngScale3 = blob;
    const info = await pngInfo(blob);
    assertEq(info.width, 2250, '宽度');
    assertEq(info.height, 3150, '高度');
    assert(blob.size > 200000, `PNG 体积过小：${blob.size}`);
    const bmp = await blobToBitmap(blob);
    const c = document.createElement('canvas');
    c.width = 375;
    c.height = 525;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(bmp, 0, 0, 375, 525);
    if (bmp.close) bmp.close();
    const d = g.getImageData(0, 0, 375, 525).data;
    const colors = new Set();
    let bright = 0;
    for (let i = 0; i < 375 * 525; i++) {
      const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
      colors.add(((r >> 4) << 8) | ((gg >> 4) << 4) | (b >> 4));
      if (r > 190 && gg > 175 && b > 140) bright++;
    }
    assert(colors.size > 100, `缩略采样颜色过少：${colors.size}`);
    assert(bright > 200, `缩略采样浅色像素过少：${bright}`);
    return `2250×3150，${(blob.size / 1024).toFixed(1)} KB，色阶 ${colors.size}`;
  });

  await test('并发导出队列：Promise.all 同时调用仍全部正确，且前一个失败不阻塞后续', async () => {
    const bad = svgMarkupToPng('', { scale: 1 });
    const jobs = [1, 2, 3].map((i) => svgMarkupToPng(buildCardSvg({ uid: `conc-${i}` }), { scale: i }));
    await expectReject(bad, 'SVG_INVALID', '队列中的失败任务');
    const blobs = await Promise.all(jobs);
    const dims = [];
    for (let i = 0; i < blobs.length; i++) {
      const info = await pngInfo(blobs[i]);
      assertEq(info.width, 750 * (i + 1), `并发任务 ${i + 1} 宽度`);
      assertEq(info.height, 1050 * (i + 1), `并发任务 ${i + 1} 高度`);
      dims.push(`${info.width}×${info.height}`);
    }
    return dims.join(' / ') + '；失败任务后队列继续执行';
  });

  await test('内联 dataURL 上传图：四象限颜色正确渲染', async () => {
    const img = await readPixels(pngScale2);
    const s = 2;
    const samples = [
      ['左上 品红', 125, 545, [255, 45, 149]],
      ['右上 蓝', 275, 545, [30, 144, 255]],
      ['左下 绿', 125, 695, [46, 204, 113]],
      ['右下 青', 275, 695, [0, 213, 255]],
    ];
    const details = [];
    for (const [label, x, y, expected] of samples) {
      const px = pixelAt(img, x * s, y * s);
      const d = colorDiff(px, [expected[0], expected[1], expected[2], 255]);
      assert(d <= 10, `${label} 期望 ${expected}，实际 ${px.slice(0, 3)}（差 ${d}）`);
      details.push(`${label}=rgb(${px.slice(0, 3).join(',')})`);
    }
    return details.join('；');
  });

  await test('系统字体可用性：document.fonts.check + 实际渲染差异（Noto Serif SC vs SimSun）', async () => {
    const families = ['Noto Serif SC', 'Noto Sans SC', 'Palatino Linotype', 'Georgia', 'JetBrains Mono', 'SimSun', 'Microsoft YaHei'];
    const checks = {};
    for (const f of families) {
      try {
        checks[f] = document.fonts.check(`16px "${f}"`);
      } catch {
        checks[f] = null;
      }
    }
    CHECK.meta.fontCheck = checks;
    for (const f of ['Noto Serif SC', 'Noto Sans SC', 'Palatino Linotype', 'Georgia', 'JetBrains Mono']) {
      assert(checks[f] === true, `系统字体 ${f} 不可用（document.fonts.check=${checks[f]}）`);
    }
    const noto = await svgMarkupToPng(buildProofSvg(SERIF_NOTO, SANS_NOTO), { scale: 2 });
    const simsun = await svgMarkupToPng(buildProofSvg(SERIF_SIMSUN, SANS_NOTO), { scale: 2 });
    const notoPx = await readPixels(noto);
    const simsunPx = await readPixels(simsun);
    // 仅比较首行（y≈210，字号 84）所在区域
    let bandDiff = 0;
    for (let y = 120; y < 460; y++) {
      for (let x = 100; x < 1400; x++) {
        const i = (y * notoPx.width + x) * 4;
        const d = Math.max(
          Math.abs(notoPx.data[i] - simsunPx.data[i]),
          Math.abs(notoPx.data[i + 1] - simsunPx.data[i + 1]),
          Math.abs(notoPx.data[i + 2] - simsunPx.data[i + 2])
        );
        if (d > 24) bandDiff++;
      }
    }
    assert(bandDiff > 500, `Noto Serif SC 与 SimSun 渲染几乎相同（首行差异像素 ${bandDiff}）——Noto Serif SC 可能未生效`);
    const ink = countInk(notoPx, 200, 240, 1300, 470, 110);
    assert(ink > 1500, `中文标题墨迹像素过少：${ink}`);
    CHECK.meta.fontDiffSerif = bandDiff;
    CHECK.meta.fontInk = ink;
    return `首行差异像素 ${bandDiff}（Noto Serif SC vs SimSun），中文标题墨迹 ${ink}px；fonts.check=${JSON.stringify(checks)}`;
  });

  await test('中文字体：Noto Sans SC vs Microsoft YaHei 实际渲染不同', async () => {
    const noto = await svgMarkupToPng(buildProofSvg(SERIF_NOTO, SANS_NOTO), { scale: 2 });
    const yahei = await svgMarkupToPng(buildProofSvg(SERIF_NOTO, SANS_YAHEI), { scale: 2 });
    const notoPx = await readPixels(noto);
    const yaheiPx = await readPixels(yahei);
    // 第二行（y≈320，字号 40）所在区域：SVG y 280..350 → 像素 560..700
    let bandDiff = 0;
    let maxD = 0;
    for (let y = 540; y < 710; y++) {
      for (let x = 300; x < 1200; x++) {
        const i = (y * notoPx.width + x) * 4;
        const d = Math.max(
          Math.abs(notoPx.data[i] - yaheiPx.data[i]),
          Math.abs(notoPx.data[i + 1] - yaheiPx.data[i + 1]),
          Math.abs(notoPx.data[i + 2] - yaheiPx.data[i + 2])
        );
        if (d > 24) bandDiff++;
        if (d > maxD) maxD = d;
      }
    }
    assert(bandDiff > 200, `Noto Sans SC 与 Microsoft YaHei 渲染几乎相同（第二行差异像素 ${bandDiff}，max ${maxD}）`);
    CHECK.meta.fontDiffSans = bandDiff;
    return `第二行差异像素 ${bandDiff}，maxDelta ${maxD} → Noto Sans SC 生效（与雅黑不同）`;
  });

  await test('透明底与自定义背景', async () => {
    const ring = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 1050" width="750" height="1050"><circle cx="375" cy="525" r="160" fill="#d8b56a"/></svg>`;
    const transparent = await readPixels(await svgMarkupToPng(ring, { scale: 1 }));
    assertEq(pixelAt(transparent, 5, 5)[3], 0, '默认透明底：角落 alpha 应为 0');
    assertEq(pixelAt(transparent, 375, 525)[3], 255, '圆内应不透明');
    const withBg = await readPixels(await svgMarkupToPng(ring, { scale: 1, background: '#102030' }));
    const corner = pixelAt(withBg, 5, 5);
    assert(corner[3] === 255 && corner[0] === 16 && corner[1] === 32 && corner[2] === 48, `背景色应为 #102030，实际 ${corner}`);
    return '默认透明底 + background:#102030 填充正确';
  });

  await test('错误处理：空输入 / 非法 SVG / 外部资源 / 超时', async () => {
    const e1 = await expectReject(svgMarkupToPng(''), 'SVG_INVALID', '空字符串');
    const broken = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 1050"><rect width="750" height="1050" fill="#000"></svg>`;
    const e2 = await expectReject(svgMarkupToPng(broken), 'SVG_LOAD_FAILED', '格式错误的 SVG');
    const external = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 1050"><image href="https://example.com/a.png" x="0" y="0" width="100" height="100"/></svg>`;
    const e3 = await expectReject(svgMarkupToPng(external), 'EXTERNAL_RESOURCE', '外部图片');
    const e4 = await expectReject(svgMarkupToPng(buildCardSvg({ uid: 'slow' }), { timeout: 1 }), 'SVG_TIMEOUT', '1ms 超时');
    assert(e1 && e2 && e3 && e4, '错误码齐全');
    return '空输入→SVG_INVALID；坏 SVG→SVG_LOAD_FAILED；外链→EXTERNAL_RESOURCE；超时→SVG_TIMEOUT';
  });

  // 保存 PNG 产物供人工/read_image 检查
  await test('保存 PNG 产物与字体证明图', async () => {
    await saveBlob('png/card-scale-1.png', pngScale1);
    await saveBlob('png/card-scale-2.png', pngScale2);
    await saveBlob('png/card-scale-3.png', pngScale3);
    await saveBlob('png/font-proof-noto.png', await svgMarkupToPng(buildProofSvg(SERIF_NOTO, SANS_NOTO), { scale: 2 }));
    await saveBlob('png/font-proof-simsun.png', await svgMarkupToPng(buildProofSvg(SERIF_SIMSUN, SANS_NOTO), { scale: 2 }));
    await saveBlob('png/font-proof-yahei.png', await svgMarkupToPng(buildProofSvg(SERIF_NOTO, SANS_YAHEI), { scale: 2 }));
    return 'out/png/*.png';
  });

  // ---------- ZIP ----------
  let zipA = null;
  let zipB = null;

  await test('ZIP：folders:true 自动补目录、UTF-8 文件名、store 头字段正确', async () => {
    const pngBytes = new Uint8Array(await pngScale1.arrayBuffer());
    const deckJson = JSON.stringify({ name: '星陨纪元', subtitle: 'MYRIA · 第一幕', cards: ['星穹织梦者', '赤烬王座'] }, null, 2);
    const readme = '牌匠 CARDWRIGHT 导出包\r\n本包含中文文件名与 cards/ 目录。\r\n';
    const svgText = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 1050"><rect width="750" height="1050" fill="#1b1008"/><text x="375" y="525" text-anchor="middle" font-family="'Noto Serif SC', serif" font-size="56" fill="#f3d79b">赤烬王座</text></svg>`;
    const entries = [
      { name: 'deck.json', data: deckJson },
      { name: 'README.txt', data: readme },
      { name: 'cards/01-星穹织梦者.png', data: pngBytes },
      { name: 'cards/02-赤烬王座.svg', data: svgText },
    ];
    zipA = await createZip(entries, { folders: true, date: new Date(2026, 0, 15, 10, 30, 20) });
    assert(zipA instanceof Blob, '应返回 Blob');
    assertEq(zipA.type, 'application/zip', 'Blob type');
    const bytes = new Uint8Array(await zipA.arrayBuffer());
    const parsed = parseZip(bytes);
    const names = parsed.entries.map((e) => e.name);
    assertEq(parsed.total, 5, '条目数（自动补 cards/）');
    assertEq(names.join('|'), 'deck.json|README.txt|cards/|cards/01-星穹织梦者.png|cards/02-赤烬王座.svg', '条目顺序/名称');
    for (const e of parsed.entries) {
      assertEq(e.flags, 0x0800, `${e.name} 通用位应含 UTF-8 flag`);
      assertEq(e.lFlags, 0x0800, `${e.name} 本地头 UTF-8 flag`);
      assertEq(e.method, 0, `${e.name} 应为 store`);
      assertEq(e.lMethod, 0, `${e.name} 本地头应为 store`);
      assertEq(e.csize, e.usize, `${e.name} 压缩/原始大小应相等`);
      assertEq(e.lCrc, e.crc, `${e.name} 本地头与中央目录 CRC 应一致`);
      assertEq(e.lName, e.name, `${e.name} 本地头/中央目录文件名应一致`);
    }
    const dir = parsed.entries.find((e) => e.name === 'cards/');
    assert((dir.extAttr & 0x10) === 0x10, 'cards/ 应带 DOS 目录属性');
    assertEq(dir.csize, 0, '目录项数据长度应为 0');
    // 内容与 CRC 校验
    const dec = new TextDecoder();
    const byName = Object.fromEntries(parsed.entries.map((e) => [e.name, e]));
    assertEq(dec.decode(byName['deck.json'].data), deckJson, 'deck.json 内容');
    assertEq(dec.decode(byName['README.txt'].data), readme, 'README.txt 内容');
    assertEq(byName['cards/01-星穹织梦者.png'].crc, crc32(pngBytes), 'PNG CRC32');
    assertEq(dec.decode(byName['cards/02-赤烬王座.svg'].data), svgText, 'svg 内容');
    await saveBlob('zips/牌匠-星陨纪元.zip', zipA);
    await saveText('expected/deck.json', deckJson);
    await saveText('expected/README.txt', readme);
    await saveBlob('expected/cards/01-星穹织梦者.png', new Blob([pngBytes]));
    await saveText('expected/cards/02-赤烬王座.svg', svgText);
    CHECK.meta.zipA = { bytes: bytes.length, entries: names };
    return `${parsed.total} 项；${bytes.length} 字节；${names.join(' / ')}`;
  });

  await test('ZIP：显式文件夹项 + 根级中文文件名 + Blob 数据 + 空格/间隔号', async () => {
    const entries = [
      { name: '牌组附件/', dir: true, data: '' },
      { name: '牌组附件/说明.txt', data: '中文目录测试：牌匠 CARDWRIGHT。' },
      { name: '星陨纪元 · 卡表.json', data: JSON.stringify({ 名称: '星陨纪元', 卡牌: ['星穹织梦者', '赤烬王座'] }) },
      { name: 'blob-entry.txt', data: new Blob(['Blob 条目中文内容']) },
    ];
    zipB = await createZip(entries, { date: new Date(2026, 0, 15, 10, 30, 20) });
    const bytes = new Uint8Array(await zipB.arrayBuffer());
    const parsed = parseZip(bytes);
    const names = parsed.entries.map((e) => e.name);
    assertEq(parsed.total, 4, '条目数');
    assertEq(names.join('|'), '牌组附件/|牌组附件/说明.txt|星陨纪元 · 卡表.json|blob-entry.txt', '名称');
    const dec = new TextDecoder();
    const byName = Object.fromEntries(parsed.entries.map((e) => [e.name, e]));
    assertEq(dec.decode(byName['牌组附件/说明.txt'].data), '中文目录测试：牌匠 CARDWRIGHT。', '说明.txt');
    assertEq(dec.decode(byName['星陨纪元 · 卡表.json'].data), JSON.stringify({ 名称: '星陨纪元', 卡牌: ['星穹织梦者', '赤烬王座'] }), '卡表.json');
    assertEq(dec.decode(byName['blob-entry.txt'].data), 'Blob 条目中文内容', 'Blob 条目');
    await saveBlob('zips/中文目录测试.zip', zipB);
    await saveText('expected-cn/牌组附件/说明.txt', '中文目录测试：牌匠 CARDWRIGHT。');
    await saveText('expected-cn/星陨纪元 · 卡表.json', JSON.stringify({ 名称: '星陨纪元', 卡牌: ['星穹织梦者', '赤烬王座'] }));
    await saveText('expected-cn/blob-entry.txt', 'Blob 条目中文内容');
    CHECK.meta.zipB = { bytes: bytes.length, entries: names };
    return `${parsed.total} 项；${bytes.length} 字节`;
  });

  await test('ZIP：显式目录 + folders:true 不重复；空归档合法；错误输入被拒', async () => {
    const bytes = buildZipBytes(
      [
        { name: 'cards/', data: '' },
        { name: 'cards/a.txt', data: 'A' },
        { name: 'cards/sub/b.txt', data: 'B' },
      ],
      { folders: true }
    );
    const parsed = parseZip(bytes);
    const names = parsed.entries.map((e) => e.name).join('|');
    assertEq(names, 'cards/|cards/a.txt|cards/sub/|cards/sub/b.txt', '显式目录不应重复，缺失父目录应补齐');
    const empty = parseZip(buildZipBytes([]));
    assertEq(empty.total, 0, '空归档条目数');
    const emptyBlob = await createZip([]);
    assertEq(emptyBlob.type, 'application/zip', '空归档 Blob 类型');
    assertEq(new Uint8Array(await emptyBlob.arrayBuffer()).length, 22, '空归档应只有 22 字节 EOCD');
    await expectReject(createZip([{ name: 'a.txt', data: '1' }, { name: 'a.txt', data: '2' }]), undefined, '重名条目');
    await expectReject(createZip([{ name: '../evil.txt', data: 'x' }]), undefined, '路径穿越');
    await expectReject(createZip([{ name: '', data: 'x' }]), undefined, '空名称');
    await expectReject(createZip([{ name: 'a.bin', data: 12345 }]), undefined, '非法数据类型');
    return `目录自动补齐正确（${names}）；空归档 22B；重名/../空名/非法数据均被拒绝`;
  });

  // ---------- 打印拼版 ----------
  const TITLES = ['星穹织梦者', '赤烬王座', '苍森低语', '潮汐挽歌', '霜境孤塔', '齿轮之心', '深渊回响', '绯樱秘境', '星界信使', '余烬守卫'];
  const PALETTES = [
    ['#10182e', '#1d2b4d', '#0a0d18', '#7fa7ff'],
    ['#2a0f0a', '#5a2412', '#160806', '#ff9d6b'],
    ['#0d2418', '#1c4a2e', '#07130c', '#8fe3a8'],
    ['#0b1f2e', '#16405a', '#061018', '#7fd8ee'],
    ['#12202c', '#2b4a60', '#081018', '#bfe4ff'],
    ['#221a0d', '#4a3616', '#0e0a05', '#f0c67a'],
    ['#160d22', '#33204d', '#0a0612', '#c39bff'],
    ['#2a1220', '#592a3e', '#140810', '#ffb3c8'],
  ];
  let printHtml10 = '';
  let printHtml9 = '';
  let printCards10 = [];

  await test('拼版：10 张 → 2 页；每页页眉牌组名/副标题/页码；3×3 网格与裁切标记', async () => {
    printCards10 = TITLES.map((title, i) => {
      const pal = PALETTES[i % PALETTES.length];
      return {
        title,
        svgMarkup: buildCardSvg({ uid: `print-${i}`, title, typeLine: i % 2 ? '法术 · 星界' : '英雄 · 星界', palette: [pal[0], pal[1], pal[2]], glow: pal[3] }),
      };
    });
    printHtml10 = buildPrintSheetHtml({ cards: printCards10, deckName: '星陨纪元', subtitle: 'MYRIA · 第一幕' });
    printHtml9 = buildPrintSheetHtml({ cards: printCards10.slice(0, 9), deckName: '星陨纪元', subtitle: 'MYRIA · 第一幕' });
    const doc = new DOMParser().parseFromString(printHtml10, 'text/html');
    const sheets = [...doc.querySelectorAll('section.sheet')];
    assertEq(sheets.length, 2, '页数');
    const cells0 = [...sheets[0].querySelectorAll('.cell')];
    const cells1 = [...sheets[1].querySelectorAll('.cell')];
    assertEq(cells0.length, 9, '第 1 页卡数');
    assertEq(cells1.length, 1, '第 2 页卡数');
    assertEq(sheets[0].querySelectorAll('.card > svg').length, 9, '第 1 页内联 SVG 数');
    assertEq(sheets[0].querySelectorAll('.crop').length, 36, '第 1 页裁切角标数（9×4）');
    assertEq(sheets[0].querySelector('.deck-name').textContent, '星陨纪元', '页眉牌组名');
    assertEq(sheets[0].querySelector('.subtitle').textContent, 'MYRIA · 第一幕', '页眉副标题');
    assertEq(sheets[0].querySelector('.page-no').textContent.trim(), '第 1 / 2 页', '第 1 页页码');
    assertEq(sheets[1].querySelector('.page-no').textContent.trim(), '第 2 / 2 页', '第 2 页页码');
    assertEq(sheets[0].querySelector('.cell').getAttribute('data-title'), '星穹织梦者', '卡牌标题属性');
    assertEq(sheets[0].querySelector('.card svg').getAttribute('viewBox'), '0 0 750 1050', '卡面 viewBox 保留');
    // CSS 关键规则
    for (const rule of [
      '@page { size: A4; margin: 8mm; }',
      '@media print',
      'grid-template-columns: repeat(3, 60mm)',
      'grid-auto-rows: 84mm',
      'page-break-after: always',
      'break-after: page',
      '.no-print { display: none !important; }',
      'width: 194mm',
    ]) {
      assert(printHtml10.includes(rule), `打印 CSS 缺少：${rule}`);
    }
    assert(printHtml10.includes('window.print()'), '缺少打印按钮');
    assert(printHtml10.includes('牌匠 CARDWRIGHT'), '缺少品牌页脚');
    return '2 页（9+1），页眉/页码/内联 SVG/36 个角标/@page/@media print 规则齐全';
  });

  await test('拼版：分页边界（0/9/18 张）与空状态', async () => {
    const simple = (i) => ({ title: `卡牌 ${i + 1}`, svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 1050"><rect width="750" height="1050" fill="#123"/></svg>` });
    const p0 = new DOMParser().parseFromString(buildPrintSheetHtml({ cards: [], deckName: '空牌组', subtitle: '' }), 'text/html');
    assertEq(p0.querySelectorAll('section.sheet').length, 1, '空牌组页数');
    assert(p0.querySelector('.empty'), '空状态提示缺失');
    assertEq(p0.querySelector('.page-no').textContent.trim(), '第 1 / 1 页', '空牌组页码');
    const p9 = new DOMParser().parseFromString(buildPrintSheetHtml({ cards: Array.from({ length: 9 }, (_, i) => simple(i)), deckName: '九张' }), 'text/html');
    assertEq(p9.querySelectorAll('section.sheet').length, 1, '9 张页数');
    assertEq(p9.querySelectorAll('.cell').length, 9, '9 张卡数');
    const p18 = new DOMParser().parseFromString(buildPrintSheetHtml({ cards: Array.from({ length: 18 }, (_, i) => simple(i)), deckName: '十八张' }), 'text/html');
    assertEq(p18.querySelectorAll('section.sheet').length, 2, '18 张页数');
    assertEq(p18.querySelectorAll('section.sheet')[0].querySelectorAll('.cell').length, 9, '18 张第 1 页');
    assertEq(p18.querySelectorAll('section.sheet')[1].querySelectorAll('.cell').length, 9, '18 张第 2 页');
    return '0 张→1 页空状态；9 张→1 页；18 张→2 页×9';
  });

  await test('拼版：HTML 转义、XML 声明剥离、缺卡面占位', () => {
    const deckName = '星陨 & <b>牌组</b> "引号"';
    const cardTitle = 'A "quoted" & <tag>';
    const html = buildPrintSheetHtml({
      cards: [
        { title: cardTitle, svgMarkup: `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 1050"><rect width="750" height="1050" fill="#123"/></svg>` },
        { title: '缺失卡面', svgMarkup: '' },
      ],
      deckName,
      subtitle: '<i>副标题</i> & 星',
    });
    const doc = new DOMParser().parseFromString(html, 'text/html');
    assert(!doc.querySelector('.deck-name b'), '牌组名注入的 <b> 未被转义');
    assert(!doc.querySelector('.subtitle i'), '副标题注入的 <i> 未被转义');
    assert(!doc.querySelector('.card tag'), '卡牌标题注入的 <tag> 未被转义');
    assertEq(doc.querySelector('.deck-name').textContent, deckName, '牌组名文本');
    assertEq(doc.querySelector('.subtitle').textContent, '<i>副标题</i> & 星', '副标题文本');
    assertEq(doc.querySelector('.cell').getAttribute('data-title'), cardTitle, 'data-title 转义');
    assert(!html.includes('<?xml'), 'XML 声明未剥离');
    assertEq(doc.querySelectorAll('.card > svg').length, 1, '应保留 1 个内联 SVG');
    assert(doc.querySelector('.cell-missing'), '缺失卡面应显示占位');
    return 'HTML 转义、XML 声明剥离、缺卡面占位均正确';
  });

  await test('拼版：屏幕几何 = A4 3×3、卡面 60×84mm（5:7）', async () => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:absolute;left:-12000px;top:0;width:900px;height:1400px;border:0;';
    iframe.srcdoc = printHtml9;
    document.body.appendChild(iframe);
    try {
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('打印预览 iframe 加载超时')), 8000);
        iframe.addEventListener('load', () => {
          clearTimeout(t);
          resolve();
        }, { once: true });
      });
      await sleep(350);
      const win = iframe.contentWindow;
      const doc = iframe.contentDocument;
      const mm = (px) => px / (96 / 25.4);
      const sheet = doc.querySelector('.sheet').getBoundingClientRect();
      const cards = [...doc.querySelectorAll('.card')].map((el) => el.getBoundingClientRect());
      const cell = doc.querySelector('.cell').getBoundingClientRect();
      const crop = doc.querySelector('.crop').getBoundingClientRect();
      assertClose(mm(sheet.width), 210, 0.6, 'A4 纸宽（屏幕预览）');
      assertClose(mm(sheet.height), 297, 0.6, 'A4 纸高（屏幕预览）');
      assertClose(mm(cell.width), 60, 0.2, '卡面宽');
      assertClose(mm(cell.height), 84, 0.2, '卡面高');
      assertClose(cellsRatio(cards), 5 / 7, 0.002, '卡面宽高比');
      const lefts = [...new Set(cards.map((r) => Math.round(r.left)))];
      const tops = [...new Set(cards.map((r) => Math.round(r.top)))];
      assertEq(lefts.length, 3, '应为 3 列');
      assertEq(tops.length, 3, '应为 3 行');
      const colGap = mm(lefts[1] - lefts[0] - cards[0].width);
      const rowGap = mm(tops[1] - tops[0] - cards[0].height);
      assertClose(colGap, 5.5, 0.25, '列间距');
      assertClose(rowGap, 5, 0.25, '行间距');
      assert(crop.width > 0 && crop.height > 0, '裁切角标应可见');
      // 第一张卡左上角裁切角标位于卡面外
      const firstCard = cards[0];
      const tlCrop = doc.querySelector('.cell .crop-tl').getBoundingClientRect();
      assert(tlCrop.right <= firstCard.left + 1 && tlCrop.bottom <= firstCard.top + 1, '左上角标应位于卡面外');
      CHECK.meta.geometry = {
        sheetW: +mm(sheet.width).toFixed(2), sheetH: +mm(sheet.height).toFixed(2),
        cardW: +mm(cell.width).toFixed(2), cardH: +mm(cell.height).toFixed(2),
        colGap: +colGap.toFixed(2), rowGap: +rowGap.toFixed(2),
      };
      return `纸 ${mm(sheet.width).toFixed(1)}×${mm(sheet.height).toFixed(1)}mm；卡面 ${mm(cell.width).toFixed(2)}×${mm(cell.height).toFixed(2)}mm；列距 ${colGap.toFixed(2)}mm；行距 ${rowGap.toFixed(2)}mm`;
    } finally {
      iframe.remove();
    }
  });

  await test('保存拼版 HTML（9 张 / 10 张）供打印与 PDF 验证', async () => {
    await saveText('prints/print-sheet.html', printHtml10);
    await saveText('prints/print-sheet-9.html', printHtml9);
    CHECK.meta.print = { pages10: 2, pages9: 1 };
    return 'out/prints/print-sheet.html（10 张→2 页）、out/prints/print-sheet-9.html（9 张→1 页）';
  });

  // ---------- 真实 render.js / 真实样例回归 ----------
  await test('真实样例 real-sample.svg：PNG 2x（1500×2100）、圆角外透明、内容非空白', async () => {
    const res = await fetch('./real-sample.svg');
    assert(res.ok, `读取 real-sample.svg 失败：HTTP ${res.status}`);
    const sample = await res.text();
    assert(/<svg[\s>]/.test(sample), '样例不是 SVG');
    const blob = await svgMarkupToPng(sample, { scale: 2 });
    const info = await pngInfo(blob);
    assertEq(info.width, 1500, '宽度');
    assertEq(info.height, 2100, '高度');
    const img = await readPixels(blob);
    const total = img.width * img.height;
    let opaque = 0;
    let transparent = 0;
    const quant = new Set();
    let bright = 0;
    for (let y = 0; y < img.height; y += 2) {
      for (let x = 0; x < img.width; x += 2) {
        const i = (y * img.width + x) * 4;
        const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2], a = img.data[i + 3];
        if (a > 250) opaque++;
        if (a === 0) transparent++;
        quant.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
        if (r > 190 && g > 175 && b > 140) bright++;
      }
    }
    const sampled = Math.ceil(img.height / 2) * Math.ceil(img.width / 2);
    assert(opaque / sampled > 0.9, `不透明像素不足：${opaque}/${sampled}（${(opaque / sampled * 100).toFixed(1)}%）`);
    assert(quant.size > 100, `颜色过于单一：${quant.size}`);
    assert(bright > 2000, `浅色文字/高光像素过少：${bright}`);
    // 卡面是圆角卡：四角应在圆角外 → 透明（Lead 明确要求透明底、不要白边）
    const corners = [pixelAt(img, 1, 1), pixelAt(img, img.width - 2, 1), pixelAt(img, 1, img.height - 2), pixelAt(img, img.width - 2, img.height - 2)];
    const cornerAlphas = corners.map((p) => p[3]);
    assert(cornerAlphas.every((a) => a === 0), `圆角外应为透明，实际角 alpha=${cornerAlphas.join('/')}`);
    await saveBlob('png/real-sample-2x.png', blob);
    CHECK.meta.realSample = { bytes: info.bytes, opaqueRatio: +(opaque / sampled).toFixed(3), transparentRatio: +(transparent / sampled).toFixed(4), cornerAlphas, colors: quant.size };
    return `1500×2100，${(blob.size / 1024).toFixed(0)} KB；不透明 ${(opaque / sampled * 100).toFixed(1)}%；色阶 ${quant.size}；浅色像素 ${bright}；四角 alpha=${cornerAlphas.join('/')}`;
  });

  await test('真实 render.js：SAMPLE_DECK 可用卡图逐张导出 2x PNG', async () => {
    const available = SAMPLE_DECK.filter((c) => ART && ART[c.art.asset]);
    assert(available.length >= 3, `可用卡图太少：${available.length}`);
    const details = [];
    for (const card of available) {
      const svg = renderCardSvg(card, { uid: `real-${card.id}` });
      assert(/<svg[\s>]/.test(svg), `${card.title} 未返回 SVG`);
      assert(svg.includes('viewBox="0 0 750 1050"'), `${card.title} viewBox 不符`);
      const blob = await svgMarkupToPng(svg, { scale: 2 });
      const info = await pngInfo(blob);
      assertEq(info.width, 1500, `${card.title} 宽度`);
      assertEq(info.height, 2100, `${card.title} 高度`);
      const img = await readPixels(blob);
      let opaque = 0;
      let sampled = 0;
      const quant = new Set();
      for (let y = 0; y < img.height; y += 4) {
        for (let x = 0; x < img.width; x += 4) {
          const i = (y * img.width + x) * 4;
          sampled++;
          if (img.data[i + 3] > 250) opaque++;
          quant.add(((img.data[i] >> 4) << 8) | ((img.data[i + 1] >> 4) << 4) | (img.data[i + 2] >> 4));
        }
      }
      assert(opaque / sampled > 0.93, `${card.title} 不透明像素比例过低：${(opaque / sampled * 100).toFixed(1)}%`);
      assert(quant.size > 80, `${card.title} 颜色过于单一：${quant.size}`);
      await saveBlob(`png/real/${card.id}.png`, blob);
      details.push(`${card.title}(${card.layout}/${card.theme}) ${(blob.size / 1024).toFixed(0)}KB/${quant.size}色`);
    }
    return `${available.length} 张：${details.join('；')}`;
  });

  await test('真实 render.js：c-astral 3x（2250×3150）导出耗时与内容', async () => {
    const card = SAMPLE_DECK.find((c) => c.id === 'c-astral') || SAMPLE_DECK[0];
    const svg = renderCardSvg(card, { uid: 'real-3x' });
    const t0 = performance.now();
    const blob = await svgMarkupToPng(svg, { scale: 3 });
    const ms = performance.now() - t0;
    const info = await pngInfo(blob);
    assertEq(info.width, 2250, '宽度');
    assertEq(info.height, 3150, '高度');
    assert(blob.size > 200000, `PNG 体积过小：${blob.size}`);
    const bmp = await blobToBitmap(blob);
    const c = document.createElement('canvas');
    c.width = 375;
    c.height = 525;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(bmp, 0, 0, 375, 525);
    if (bmp.close) bmp.close();
    const d = g.getImageData(0, 0, 375, 525).data;
    const colors = new Set();
    let bright = 0;
    for (let i = 0; i < 375 * 525; i++) {
      const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
      colors.add(((r >> 4) << 8) | ((gg >> 4) << 4) | (b >> 4));
      if (r > 190 && gg > 175 && b > 130) bright++;
    }
    assert(colors.size > 80, `缩略采样颜色过少：${colors.size}`);
    assert(bright > 1000, `浅色像素过少：${bright}`);
    CHECK.meta.real3x = { ms: Math.round(ms), bytes: blob.size, colors: colors.size };
    await saveBlob('png/real/c-astral-3x.png', blob);
    return `2250×3150，${(blob.size / 1024 / 1024).toFixed(1)} MB，耗时 ${Math.round(ms)} ms，色阶 ${colors.size}`;
  });

  await test('真实 render.js：上传图 dataURL 优先于内置卡图并正常光栅化', async () => {
    const base = SAMPLE_DECK.find((c) => c.id === 'c-astral') || SAMPLE_DECK[0];
    const withUpload = { ...base, art: { ...base.art, upload: TEST_IMG } };
    const svgBase = renderCardSvg(base, { uid: 'real-upload-base' });
    const svgUp = renderCardSvg(withUpload, { uid: 'real-upload-new' });
    assert(/<image\b[^>]*href="data:image\/png;base64,/.test(svgUp), '上传图未以 dataURL <image> 内联');
    const [blobBase, blobUp] = await Promise.all([
      svgMarkupToPng(svgBase, { scale: 2 }),
      svgMarkupToPng(svgUp, { scale: 2 }),
    ]);
    const [pxBase, pxUp] = [await readPixels(blobBase), await readPixels(blobUp)];
    const diff = diffImages(pxBase, pxUp, 24);
    assert(diff.count > 5000, `上传图未生效（与内置卡图差异像素仅 ${diff.count}）`);
    await saveBlob('png/real/c-astral-upload.png', blobUp);
    return `上传图 2x 导出正常；与内置 astral 卡图差异像素 ${diff.count}（maxDelta ${diff.max}）`;
  });

  await test('真实拼版：SAMPLE_DECK 8 张（fullart/archive/relic）→ 1 页、内联 id 不重复', async () => {
    const cards = SAMPLE_DECK.map((c, i) => ({
      title: c.title,
      svgMarkup: renderCardSvg(c, { uid: `print-real-${i}` }),
    }));
    const html = buildPrintSheetHtml({ cards, deckName: '星陨纪元', subtitle: 'MYRIA · 第一幕' });
    // 先落盘，保证后续 PDF/截图即使断言失败也能验证真实文件
    await saveText('prints/print-sheet-real.html', html);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    assertEq(doc.querySelectorAll('section.sheet').length, 1, '8 张应 1 页');
    assertEq(doc.querySelectorAll('.cell').length, 8, '卡数');
    assertEq(doc.querySelectorAll('.card > svg').length, 8, '内联 SVG 数');
    // 同页重复 id 检查：a-<artKey>- 是 art.js 跨卡共享的卡图 defs（Lead 约定可接受，缺失卡图会回退 astral），
    // 这里单独记录；render.js 的 uid 前缀 id（pattern/clip/gradient/...）必须全局唯一，否则拼版会串图。
    const ids = new Map();
    const rendererDups = [];
    const artDups = new Set();
    for (const el of doc.querySelectorAll('.card svg [id]')) {
      const id = el.getAttribute('id');
      if (ids.has(id)) {
        if (id.startsWith('a-')) artDups.add(id);
        else rendererDups.push(id);
      }
      ids.set(id, (ids.get(id) || 0) + 1);
    }
    assertEq(rendererDups.length, 0, '拼版内出现重复的非 a-* id：' + rendererDups.slice(0, 10).join(', '));
    CHECK.meta.printReal = { uniqueIds: ids.size, artDupCount: artDups.size, artDups: [...artDups] };
    return `1 页 8 张（3 种版式）；唯一 id ${ids.size} 个；renderer uid 重复 0；a-* 重复 ${artDups.size} 个${artDups.size ? '（' + [...artDups].slice(0, 5).join(', ') + '…；见给 artisan 的重复 id 反馈）' : ''}`;
  });

  await test('真实 ZIP：真实卡 PNG/SVG + deck.json + README（folders:true）', async () => {
    const available = SAMPLE_DECK.filter((c) => ART && ART[c.art.asset]).slice(0, 4);
    const deck = { name: '星陨纪元', subtitle: 'MYRIA · 第一幕', author: '弥夜工坊' };
    const deckJson = JSON.stringify(
      {
        app: '牌匠 CARDWRIGHT',
        format: 'cardwright-deck',
        version: 1,
        deck,
        cards: available.map((c) => ({ id: c.id, title: c.title, layout: c.layout, theme: c.theme, rarity: c.rarity, cost: c.cost, attack: c.attack, health: c.health })),
      },
      null,
      2
    );
    const readme = [
      '牌匠 CARDWRIGHT · 牌组导出包',
      '================================',
      `牌组：${deck.name}（${deck.subtitle}）`,
      `作者：${deck.author}`,
      '',
      '本包包含：',
      '  · deck.json —— 牌组元数据与卡表',
      '  · cards/    —— 每张卡的 PNG 卡面与 SVG 源文件',
      '',
      'PNG 为 2 倍导出；SVG 可继续在牌匠中导入。',
      '',
    ].join('\r\n');
    const entries = [
      { name: 'deck.json', data: deckJson },
      { name: 'README.txt', data: readme },
    ];
    for (let i = 0; i < available.length; i++) {
      const card = available[i];
      const num = String(i + 1).padStart(2, '0');
      const safeTitle = sanitizeFilename(card.title);
      const svg = renderCardSvg(card, { uid: `zip-real-${i}` });
      const png = await svgMarkupToPng(svg, { scale: 2 });
      entries.push({ name: `cards/${num}-${safeTitle}.png`, data: new Uint8Array(await png.arrayBuffer()) });
      entries.push({ name: `cards/${num}-${safeTitle}.svg`, data: svg });
    }
    const zip = await createZip(entries, { folders: true });
    const bytes = new Uint8Array(await zip.arrayBuffer());
    const parsed = parseZip(bytes);
    const names = parsed.entries.map((e) => e.name);
    assertEq(names[0], 'deck.json', '首项 deck.json');
    assert(names.includes('cards/'), '缺少自动补齐的 cards/ 目录项');
    assertEq(parsed.total, entries.length + 1, '条目数（含 cards/ 目录）');
    for (const e of parsed.entries) {
      if (e.name.endsWith('/')) continue;
      assertEq(e.method, 0, `${e.name} 应为 store`);
      assertEq(e.flags, 0x0800, `${e.name} UTF-8 flag`);
    }
    for (const e of entries) {
      if (typeof e.data === 'string') await saveText(`expected-real/${e.name}`, e.data);
      else await saveBlob(`expected-real/${e.name}`, new Blob([e.data]));
    }
    await saveBlob('zips/牌匠-星陨纪元-真实.zip', zip);
    CHECK.meta.realZip = { bytes: bytes.length, entries: names };
    return `${parsed.total} 项；${(bytes.length / 1024 / 1024).toFixed(1)} MB；${names.join(' / ')}`;
  });

  // ---------- openPrintSheet ----------
  const FAKE_HTML = '<!DOCTYPE html><html><head><title>fake</title></head><body><h1>牌匠</h1></body></html>';

  function makeFakeWindow(opts = {}) {
    const events = [];
    const fake = {
      events,
      closed: false,
      written: null,
      printed: false,
      document: {
        readyState: opts.readyState || 'complete',
        fonts: { ready: opts.fonts || Promise.resolve() },
        open() {
          events.push('doc.open');
        },
        write(html) {
          events.push('doc.write');
          if (opts.writeThrows) throw new Error('write failed');
          fake.written = html;
        },
        close() {
          events.push('doc.close');
        },
      },
      addEventListener(type, cb) {
        events.push('addEventListener:' + type);
        if (type === 'load') setTimeout(cb, 25);
      },
      requestAnimationFrame(cb) {
        return setTimeout(() => cb(performance.now()), 4);
      },
      focus() {
        events.push('focus');
      },
      print() {
        events.push('print');
        fake.printed = true;
      },
      close() {
        events.push('win.close');
        fake.closed = true;
      },
    };
    return fake;
  }

  async function withStubOpen(returnValue, fn) {
    const orig = window.open;
    let calls = 0;
    window.open = function () {
      calls++;
      return typeof returnValue === 'function' ? returnValue() : returnValue;
    };
    try {
      return await fn(calls);
    } finally {
      window.open = orig;
    }
  }

  await test('openPrintSheet：弹窗被拦截 → 返回 false', async () => {
    const ok = await withStubOpen(null, () => openPrintSheet(FAKE_HTML));
    assertEq(ok, false, '弹窗被拦截应返回 false');
    const empty = await withStubOpen(makeFakeWindow(), () => openPrintSheet(''));
    assertEq(empty, false, '空 HTML 应返回 false');
    const blank = await withStubOpen(makeFakeWindow(), () => openPrintSheet('   '));
    assertEq(blank, false, '空白 HTML 应返回 false');
    return 'window.open 返回 null → false；空/空白 HTML → false';
  });

  await test('openPrintSheet：写入新窗口 → 返回 true，等渲染后调用 print（顺序正确）', async () => {
    const fake = makeFakeWindow();
    const ok = await withStubOpen(fake, () => openPrintSheet(FAKE_HTML));
    assertEq(ok, true, '应返回 true');
    assertEq(fake.written, FAKE_HTML, 'document.write 内容');
    await sleep(500);
    assert(fake.printed, '应调用 print()');
    const events = fake.events;
    const closeIdx = events.indexOf('doc.close');
    const printIdx = events.indexOf('print');
    const focusIdx = events.indexOf('focus');
    assert(closeIdx !== -1 && printIdx > closeIdx, `print 应在写入并关闭后调用：${events.join(',')}`);
    assert(focusIdx !== -1 && focusIdx < printIdx, '应先 focus 再 print');
    assert(events.includes('doc.open') && events.includes('doc.write'), '应调用 document.open/write');
    return '事件顺序：' + events.join(' → ');
  });

  await test('openPrintSheet：写入异常 → 返回 false 并关闭窗口；readyState=loading 时等待 load', async () => {
    const fake = makeFakeWindow({ writeThrows: true });
    let ret = null;
    await withStubOpen(fake, () => {
      ret = openPrintSheet(FAKE_HTML);
    });
    assertEq(ret, false, '写入异常应返回 false');
    assert(fake.closed, '写入异常应关闭窗口');
    assert(!fake.printed, '写入异常不应调用 print');

    // readyState=loading：只有 load 事件后才会继续 → print
    const slow = makeFakeWindow({ readyState: 'loading' });
    const ok = await withStubOpen(slow, () => openPrintSheet(FAKE_HTML));
    assertEq(ok, true, 'loading 状态应返回 true');
    await sleep(120);
    assert(!slow.printed, 'load 触发前不应 print');
    await sleep(600);
    assert(slow.printed, 'load 事件后应 print');
    assert(slow.events.indexOf('addEventListener:load') !== -1, '应监听 load');
    return '写入异常→false+close；loading 态等 load 后再 print；事件：' + slow.events.join(' → ');
  });

  // 真实弹窗（由 run.mjs 用 CDP userGesture 调用）
  window.__runPopupTest = function runPopupTest() {
    const popupHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>popup-waiting</title></head><body><h1>牌匠打印弹窗测试</h1><script>window.__events=[]; window.addEventListener('load', function(){ window.__events.push('load'); }); window.print = function(){ window.__events.push('print'); document.title = 'printed'; };<\/script></body></html>`;
    return openPrintSheet(popupHtml);
  };

  // 真实下载（由 run.mjs 检查下载目录）
  await test('真实下载（供 run.mjs 检查文件落盘）', async () => {
    downloadText('{"牌匠":true,"ok":1}', '牌匠-下载测试.json', 'application/json');
    downloadBlob(new Blob(['real download 中文内容'], { type: 'text/plain;charset=utf-8' }), '牌匠-下载测试.txt');
    CHECK.meta.downloads = [
      { name: '牌匠-下载测试.json', content: '{"牌匠":true,"ok":1}' },
      { name: '牌匠-下载测试.txt', content: 'real download 中文内容' },
    ];
    await sleep(300);
    return '已触发 2 个真实下载，等待 run.mjs 校验';
  });
}

function cellsRatio(rects) {
  return rects[0].width / rects[0].height;
}

main()
  .catch((err) => {
    logResult('测试脚本自身异常', false, err && err.stack ? err.stack : String(err), 0);
  })
  .finally(() => {
    CHECK.current = null;
    CHECK.done = true;
    const failed = CHECK.results.filter((r) => !r.ok);
    if (summaryEl) {
      summaryEl.textContent = `${CHECK.results.length - failed.length} / ${CHECK.results.length} 通过`;
      summaryEl.className = failed.length ? 'fail' : 'ok';
    }
    document.documentElement.dataset.done = '1';
  });
