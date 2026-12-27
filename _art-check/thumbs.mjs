// 用 sharp 从 Chrome 渲染的 600×800 原图生成 60×80 / 120×160 缩略图，便于快速核对小尺寸可读性
import sharp from 'file:///C:/Users/Administrator/AppData/Roaming/npm/node_modules/@deepseek-ai/dsh/node_modules/sharp/dist/index.mjs';
import { mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ART_DIR = path.join(HERE, 'art');
mkdirSync(ART_DIR, { recursive: true });
const keys = ['astral', 'ember', 'verdant', 'tide', 'frost', 'clockwork', 'void', 'sakura'];
for (const key of keys) {
  const src = path.join(ART_DIR, `full-${key}.png`);
  try {
    await sharp(src).resize(60, 80, { fit: 'cover' }).png().toFile(path.join(ART_DIR, `thumb60-${key}.png`));
    await sharp(src).resize(120, 160, { fit: 'cover' }).png().toFile(path.join(ART_DIR, `thumb-${key}.png`));
  } catch (e) {
    console.error('skip', key, e.message);
  }
}
console.log('thumbs done', readdirSync(ART_DIR).length, 'files in art/');
