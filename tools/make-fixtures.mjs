// 生成 QA 用上传卡图 fixture（600×800 PNG）
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'file:///C:/Users/Administrator/AppData/Roaming/npm/node_modules/@deepseek-ai/dsh/node_modules/sharp/dist/index.mjs';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'qa', 'fixtures');
await mkdir(dir, { recursive: true });
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#123b5e"/><stop offset=".5" stop-color="#2e7f86"/><stop offset="1" stop-color="#f0a13a"/>
    </linearGradient>
  </defs>
  <rect width="600" height="800" fill="url(#g)"/>
  <circle cx="300" cy="300" r="150" fill="#fff3" stroke="#ffe9b0" stroke-width="4"/>
  <path d="M300 170l40 90 100 12-74 68 20 100-86-48-86 48 20-100-74-68 100-12z" fill="#ffe9b0" opacity=".9"/>
  <text x="300" y="700" fill="#fff" font-family="Noto Sans SC" font-size="42" text-anchor="middle">QA 上传卡图</text>
</svg>`;
const out = path.join(dir, 'upload-test.png');
await sharp(Buffer.from(svg)).png().toFile(out);
console.log('wrote', out);
