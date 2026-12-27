// 牌匠 CARDWRIGHT — 卡图美术自测渲染器
// 说明：本会话的 DSH Windows 沙箱拒绝 Chrome/Edge/Firefox 创建命名管道，浏览器无法启动；
// 因此用 DSH 安装目录自带的 sharp (librsvg 2.63.2) 把 SVG 光栅化做视觉自查。
// 用法：
//   node _art-check/render.mjs                 # 渲染全部 8 张 + 总览
//   node _art-check/render.mjs astral ember    # 只渲染指定 key
// 产物在 _art-check/art/ 下。
import sharp from 'file:///C:/Users/Administrator/AppData/Roaming/npm/node_modules/@deepseek-ai/dsh/node_modules/sharp/dist/index.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ART, ART_ORDER } from '../src/art.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'art');
mkdirSync(OUT, { recursive: true });

const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const keys = ART_ORDER.filter((k) => ART[k] && (!only.length || only.includes(k)));

function fullSvg(body, vb = '0 0 600 800', par = 'xMidYMid slice') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="${par}">${body}</svg>`;
}

async function render(body, file, { vb = '0 0 600 800', w = 600, h = 800, par = 'xMidYMid slice', density } = {}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="${par}" width="${w}" height="${h}">${body}</svg>`;
  await sharp(Buffer.from(svg), { density: density || 96 }).png().toFile(path.join(OUT, file));
  return path.join(OUT, file);
}

function footer(text) {
  return `<rect width="900" height="60" y="1140" fill="#0b0f17"/><text x="24" y="1178" font-family="Noto Sans SC, Segoe UI, sans-serif" font-size="26" fill="#d9c79a">${text}</text>`;
}

async function main() {
  const made = [];
  for (const key of keys) {
    const a = ART[key];
    // 750×1050 满幅卡（viewBox slice，等价于 5:7 卡面铺满）
    await render(a.body, `card-${key}.png`, { w: 750, h: 1050 });
    // 中央 630×500 裁切（对应整图中间区域 y 162–638）
    await render(a.body, `crop-${key}.png`, { vb: '0 162 600 476', w: 630, h: 500 });
    // 典藏开窗更紧的中央区域（x 48–552，y 220–620）
    await render(a.body, `arch-${key}.png`, { vb: '48 220 504 400', w: 630, h: 500 });
    // 60px 缩略图（双倍渲染便于查看）
    await render(a.body, `thumb-${key}.png`, { w: 120, h: 160 });
    await render(a.body, `thumb60-${key}.png`, { w: 60, h: 80 });
    // 900×1200 细看
    await render(a.body, `full-${key}.png`, { w: 900, h: 1200 });
    made.push(key);
    console.log('rendered', key);
  }
  if (only.length) return;

  // —— 总览拼图：4 列满幅（450×600）+ 4 列裁切（420×333）+ 缩略图 ——
  const W = 4 * 450 + 5 * 16;
  const H = 60 + 600 + 56 + 333 + 32 + 60 + 40;
  const comps = [];
  const labels = [];
  keys.forEach((key, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 16 + col * (450 + 16);
    comps.push({ input: path.join(OUT, `card-${key}.png`), left: x, top: 60 + row * (600 + 16) });
  });
  let canvas = sharp({ create: { width: W, height: 60 + 800 + 16 + 60 + 380 + 60 + 60 + 30, channels: 3, background: '#080b12' } });
  canvas = canvas.composite([...comps]);
  await canvas.png().toFile(path.join(OUT, 'sheet-card.png'));

  // 裁切总览
  const W2 = 4 * 420 + 5 * 16;
  const comps2 = [];
  keys.forEach((key, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    comps2.push({ input: path.join(OUT, `crop-${key}.png`), left: 16 + col * (420 + 16), top: 50 + row * (333 + 16) });
  });
  const cropTop = keys.slice(0, 4).map((k, i) => `<image href="data:image/png;base64,${readFileSync(path.join(OUT, `crop-${k}.png`)).toString('base64')}" x="${16 + i * 436}" y="50" width="420" height="333"/>`).join('');
  const cropBottom = keys.slice(4).map((k, i) => `<image href="data:image/png;base64,${readFileSync(path.join(OUT, `crop-${k}.png`)).toString('base64')}" x="${16 + i * 436}" y="${50 + 349}" width="420" height="333"/>`).join('');
  const thumbRow = keys.map((k, i) => `<image href="data:image/png;base64,${readFileSync(path.join(OUT, `thumb-${k}.png`)).toString('base64')}" x="${16 + i * 70}" y="${50 + 349 + 333 + 24}" width="60" height="80"/><text x="${46 + i * 70}" y="${50 + 349 + 333 + 124}" text-anchor="middle" font-family="Noto Sans SC, Segoe UI, sans-serif" font-size="15" fill="#cdbb92">${k}</text>`).join('');
  const cropSheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${W2}" height="${50 + 349 + 333 + 140}" viewBox="0 0 ${W2} ${50 + 349 + 333 + 140}"><rect width="100%" height="100%" fill="#080b12"/>${cropTop}${cropBottom}${thumbRow}</svg>`;
  await sharp(Buffer.from(cropSheet)).png().toFile(path.join(OUT, 'sheet-crop.png'));
  console.log('sheets done');
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
