// 卡图静态检查：约束、重复 id、悬空引用
import { ART, ART_ORDER } from '../src/art.js';

const issues = [];
const note = (key, msg) => issues.push(`[${key}] ${msg}`);

const forbidden = [
  ['<svg', 'body 不应包含外层 <svg>'],
  ['<script', '不允许脚本'],
  ['<style', '不允许 <style>'],
  ['<text', '不允许文本元素'],
  ['<tspan', '不允许文本元素'],
  ['<textPath', '不允许文本元素'],
  ['<foreignObject', '不允许 foreignObject'],
  ['<image', '不允许位图 image'],
  ['<use', '不使用 use，避免引用歧义'],
  ['href=', '不允许 href'],
  ['xlink', '不允许 xlink'],
  ['http://', '不允许外链'],
  ['https://', '不允许外链'],
  ['data:', '不允许 data URL'],
  ['<iframe', '不允许 iframe'],
  ['<a ', '不允许链接'],
  ['<animate', '不带动画'],
  ['<set ', '不带动画'],
];

if (ART_ORDER.length !== 8) note('global', `ART_ORDER 长度 ${ART_ORDER.length} != 8`);
const expectKeys = ['astral', 'ember', 'verdant', 'tide', 'frost', 'clockwork', 'void', 'sakura'];
if (JSON.stringify(ART_ORDER) !== JSON.stringify(expectKeys)) note('global', `ART_ORDER 顺序/内容不符: ${ART_ORDER.join(',')}`);
if (JSON.stringify(Object.keys(ART).sort()) !== JSON.stringify([...expectKeys].sort())) note('global', `ART keys 不符: ${Object.keys(ART).join(',')}`);

let total = 0;
for (const key of ART_ORDER) {
  const art = ART[key];
  if (!art) {
    note(key, '缺失');
    continue;
  }
  if (art.id !== key) note(key, `id 字段 ${art.id} != ${key}`);
  if (!art.name || !art.en || !art.mood) note(key, '缺 name/en/mood');
  const body = art.body || '';
  total += body.length;
  if (body.length < 4000) note(key, `body 过短 ${body.length}`);
  for (const [needle, why] of forbidden) {
    const idx = body.toLowerCase().indexOf(needle.toLowerCase());
    if (idx >= 0) note(key, `${why}（"${needle}" @${idx}）`);
  }
  if (!/<defs>/.test(body)) note(key, '缺 <defs>');
  // on* 事件属性
  const ev = body.match(/\son[a-z]+\s*=/gi);
  if (ev) note(key, `事件属性 ${ev.join(',')}`);
  // 标签配对粗检
  const opens = (body.match(/<(?!\/)([a-zA-Z][\w:-]*)(?=[\s>\/])/g) || []).length;
  const selfClose = (body.match(/\/>/g) || []).length;
  const closes = (body.match(/<\/[a-zA-Z][\w:-]*>/g) || []).length;
  if (opens - selfClose !== closes) note(key, `标签可能未闭合: open=${opens} self=${selfClose} close=${closes}`);
  // id 唯一 + 前缀
  const ids = [...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) note(key, `重复 id: ${[...new Set(dup)].join(', ')}`);
  for (const id of ids) {
    if (!id.startsWith(`a-${key}-`)) note(key, `id 前缀不符: ${id}`);
    if (/^[0-9]/.test(id)) note(key, `id 不能以数字开头: ${id}`);
  }
  const idSet = new Set(ids);
  const refs = [...body.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);
  const missing = refs.filter((r) => !idSet.has(r));
  if (missing.length) note(key, `悬空引用: ${[...new Set(missing)].join(', ')}`);
  // 跨卡同名 id
  console.log(`${key.padEnd(10)} body=${String(body.length).padStart(6)}  ids=${String(ids.length).padStart(3)}  refs=${String(refs.length).padStart(3)}  tags=${opens}`);
}
// 跨 key id 冲突检查（前缀应天然隔离）
const allIds = {};
for (const key of ART_ORDER) {
  if (!ART[key]) continue;
  for (const m of ART[key].body.matchAll(/\sid="([^"]+)"/g)) {
    (allIds[m[1]] ||= []).push(key);
  }
}
for (const [id, keys] of Object.entries(allIds)) {
  if (new Set(keys).size > 1) note(id, `跨卡 id 冲突: ${keys.join(',')}`);
}

console.log(`\n总字符数: ${total}`);
if (issues.length) {
  console.log(`\n发现 ${issues.length} 个问题:`);
  for (const i of issues) console.log(' - ' + i);
  process.exitCode = 1;
} else {
  console.log('\n全部通过 ✔');
}
