// 生成 _art-check/preview.html（内联 8 张卡图：满幅 / 中央 630×500 裁切 / 典藏拱窗示意 / 60px 缩略图）
// 以及每张卡图的单图页 single-<key>.html（600×800 原尺寸，方便 Chrome 截图细看）
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ART, ART_ORDER } from '../src/art.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));

const fullSvg = (key) =>
  `<svg viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${ART[key].name}">${ART[key].body}</svg>`;

const cropSvg = (key) =>
  `<svg viewBox="0 162 600 476" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${ART[key].name} 裁切">${ART[key].body}</svg>`;

const archSvg = (key) =>
  `<svg viewBox="0 0 630 500" role="img" aria-label="${ART[key].name} 拱窗">
    <defs><clipPath id="a-prev-arch-${key}"><path d="M35 500 L35 190 C35 70 150 10 315 10 C480 10 595 70 595 190 L595 500 Z"/></clipPath></defs>
    <rect width="630" height="500" fill="#07090d"/>
    <g clip-path="url(#a-prev-arch-${key})">
      <svg x="30" y="0" width="570" height="500" viewBox="0 162 600 476" preserveAspectRatio="xMidYMid slice">${ART[key].body}</svg>
    </g>
    <path d="M35 500 L35 190 C35 70 150 10 315 10 C480 10 595 70 595 190 L595 500" fill="none" stroke="#c9a45c" stroke-width="2.4" opacity=".7"/>
    <path d="M35 500 L35 190 C35 70 150 10 315 10 C480 10 595 70 595 190 L595 500" fill="none" stroke="#0a0806" stroke-width="9" opacity=".55" transform="translate(0 0)"/>
  </svg>`;

const thumbSvg = (key, w = 60, h = 80) =>
  `<svg viewBox="0 0 600 800" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${ART[key].name} 缩略图">${ART[key].body}</svg>`;

const order = ART_ORDER.filter((k) => ART[k]);

const fullCells = order
  .map(
    (key, i) => `<figure class="cell">
      <div class="art full">${fullSvg(key)}</div>
      <figcaption><b>${String(i + 1).padStart(2, '0')} · ${ART[key].name}</b><span>${ART[key].en} · ${key}</span></figcaption>
    </figure>`,
  )
  .join('\n');

const cropCells = order
  .map(
    (key, i) => `<figure class="cell cropcell">
      <div class="art crop">${cropSvg(key)}</div>
      <figcaption><b>${String(i + 1).padStart(2, '0')} · ${ART[key].name}</b><span>中央裁切 630×500</span></figcaption>
    </figure>`,
  )
  .join('\n');

const archCells = order
  .map(
    (key, i) => `<figure class="cell">
      <div class="art arch">${archSvg(key)}</div>
      <figcaption><b>${ART[key].name}</b><span>拱窗示意</span></figcaption>
    </figure>`,
  )
  .join('\n');

const thumbCells = order
  .map(
    (key) => `<figure class="thumbcell">
      <div class="thumbs">${thumbSvg(key, 60, 80)}${thumbSvg(key, 120, 160)}</div>
      <figcaption><b>${ART[key].name}</b><span>${key}</span></figcaption>
    </figure>`,
  )
  .join('\n');

const preview = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>牌匠 CARDWRIGHT · 卡图库自测</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: #080a0f; }
  body { color: #e9e1cf; font-family: 'Noto Sans SC', 'Segoe UI', sans-serif; -webkit-font-smoothing: antialiased; }
  a { color: inherit; text-decoration: none; }
  .wrap { width: 1460px; margin: 0 auto; padding: 34px 36px 56px; }
  header.top { display: flex; align-items: flex-end; justify-content: space-between; border-bottom: 1px solid #2a2620; padding-bottom: 18px; }
  header.top h1 { margin: 0; font-family: Georgia, 'Noto Serif SC', serif; font-weight: 600; font-size: 34px; letter-spacing: 1px; color: #f5ecd8; }
  header.top h1 em { font-style: normal; color: #c9a45c; }
  header.top .meta { text-align: right; font-size: 13px; line-height: 1.7; color: #9d947f; }
  header.top .meta b { color: #d9c79a; font-weight: 600; }
  .toc { display: flex; gap: 22px; flex-wrap: wrap; margin-top: 16px; font-size: 13px; color: #9d947f; }
  .toc span { letter-spacing: .4px; }
  .toc b { color: #c9a45c; margin-right: 6px; font-family: 'JetBrains Mono', monospace; font-weight: 500; }
  section { margin-top: 40px; }
  .sechead { display: flex; align-items: baseline; gap: 14px; margin-bottom: 16px; }
  .sechead h2 { margin: 0; font-family: Georgia, 'Noto Serif SC', serif; font-size: 21px; font-weight: 600; color: #f0e6d0; letter-spacing: .5px; }
  .sechead p { margin: 0; font-size: 12.5px; color: #8f8672; }
  .sechead .line { flex: 1; height: 1px; background: linear-gradient(90deg, #2c2820, transparent); }
  .grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px 18px; }
  .grid2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 22px 22px; }
  figure { margin: 0; }
  .art { position: relative; overflow: hidden; background: #000; border-radius: 7px; box-shadow: 0 12px 30px rgba(0,0,0,.55), 0 2px 0 rgba(255,255,255,.04) inset; }
  .art.full { aspect-ratio: 3 / 4; }
  .art.crop { aspect-ratio: 630 / 500; }
  .art.arch { aspect-ratio: 630 / 500; background: #07090d; }
  .art > svg { display: block; width: 100%; height: 100%; }
  figcaption { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin-top: 9px; font-size: 13px; color: #a99f8a; }
  figcaption b { color: #f2e9d6; font-weight: 600; font-family: Georgia, 'Noto Serif SC', serif; letter-spacing: .4px; }
  figcaption span { font-size: 11.5px; color: #8a8170; letter-spacing: .3px; white-space: nowrap; }
  .thumbs { display: flex; align-items: flex-end; gap: 14px; background: #0c0e14; border: 1px solid #1d1a15; border-radius: 6px; padding: 16px; min-height: 196px; }
  .thumbs svg { display: block; border-radius: 3px; box-shadow: 0 4px 12px rgba(0,0,0,.5); }
  .thumbcell figcaption { flex-direction: column; align-items: flex-start; gap: 2px; }
  .note { margin-top: 26px; padding: 16px 18px; border: 1px solid #24211a; border-left: 3px solid #c9a45c; border-radius: 6px; background: #0d0f15; font-size: 12.5px; line-height: 1.8; color: #9d947f; }
  .note b { color: #d9c79a; }
</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <h1>牌匠 <em>CARDWRIGHT</em> · 卡图库自测</h1>
    <div class="meta">《星陨纪元》原创场景插画 · 8 张<br><b>600×800</b> 矢量 · 满幅 / 中央裁切 / 缩略图</div>
  </header>
  <div class="toc">
    <span><b>01</b>满幅 600×800</span><span><b>02</b>中央裁切 630×500</span><span><b>03</b>典藏拱窗示意</span><span><b>04</b>60px 缩略图</span>
  </div>

  <section id="sec-full">
    <div class="sechead"><h2>01 · 满幅 600×800</h2><p>作为 fullart 卡面（5:7）使用时的构图与光影</p><div class="line"></div></div>
    <div class="grid4">
${fullCells}
    </div>
  </section>

  <section id="sec-crop">
    <div class="sechead"><h2>02 · 中央裁切 630×500</h2><p>取整图中间区域（viewBox y 162–638），主体与光比仍成立</p><div class="line"></div></div>
    <div class="grid2">
${cropCells}
    </div>
  </section>

  <section id="sec-arch">
    <div class="sechead"><h2>03 · 典藏拱窗示意</h2><p>拱形窗内再裁切后的效果（示意边框）</p><div class="line"></div></div>
    <div class="grid4">
${archCells}
    </div>
  </section>

  <section id="sec-thumb">
    <div class="sechead"><h2>04 · 缩略图</h2><p>60×80 与 120×160，检验小尺寸下的识别度</p><div class="line"></div></div>
    <div class="grid4">
${thumbCells}
    </div>
  </section>

  <div class="note">
    <b>美术说明</b>：8 张图均为原创 SVG 场景插画（渐变、高斯模糊、feTurbulence 颗粒、剪影与光效），无外链、无脚本、无文本、无 foreignObject；所有 defs id 以 <b>a-&lt;key&gt;-</b> 开头，同卡图定义完全一致，可安全重复使用。<br>
    单图页：${order.map((k) => `<a href="single-${k}.html">single-${k}.html</a>`).join(' · ')}；PNG 自查图在 <b>_art-check/art/</b>。
  </div>
</div>
</body>
</html>
`;

writeFileSync(path.join(HERE, 'preview.html'), preview, 'utf8');

for (const key of order) {
  const art = ART[key];
  const single = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${art.name} · 600×800</title>
<style>html,body{margin:0;background:#0b0c10}body{padding:24px;font-family:'Noto Sans SC',sans-serif}
.frame{width:600px;height:800px;border-radius:8px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.6)}
.frame svg{display:block;width:100%;height:100%}
.meta{display:flex;justify-content:space-between;margin-top:10px;color:#c9bba0;font-size:13px}.meta b{color:#f2e6cf;font-family:Georgia,'Noto Serif SC',serif;font-size:15px}
</style></head><body><div class="frame">${fullSvg(key)}</div>
<div class="meta"><b>${art.name} · ${art.en}</b><span>${key} · 600×800</span></div></body></html>`;
  writeFileSync(path.join(HERE, `single-${key}.html`), single, 'utf8');
}

for (const key of order) {
  const art = ART[key];
  const crop = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${art.name} · 中央裁切 630×500</title>
<style>html,body{margin:0;background:#0b0c10}body{padding:24px;font-family:'Noto Sans SC',sans-serif}
.frame{width:630px;height:500px;border-radius:8px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.6)}
.frame svg{display:block;width:100%;height:100%}
.meta{display:flex;justify-content:space-between;margin-top:10px;color:#c9bba0;font-size:13px;width:630px}.meta b{color:#f2e6cf;font-family:Georgia,'Noto Serif SC',serif;font-size:15px}
</style></head><body><div class="frame">${cropSvg(key)}</div>
<div class="meta"><b>${art.name} · ${art.en}</b><span>${key} · 中央裁切 630×500</span></div></body></html>`;
  writeFileSync(path.join(HERE, `crop-${key}.html`), crop, 'utf8');
}

console.log(`preview.html + ${order.length} single pages + ${order.length} crop pages written`);
