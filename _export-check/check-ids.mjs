// 真实 render.js + art.js 的 SVG id 体检（不依赖浏览器）：
//   node _export-check/check-ids.mjs
// 检查：单卡内 id 唯一、url(#id) 引用有定义、8 张示例卡同页拼版（独立 uid）跨卡无重复 id。
import { renderCardSvg } from '../src/render.js';
import { SAMPLE_DECK } from '../src/presets.js';
import { ART } from '../src/art.js';

const keySet = new Set(Object.keys(ART));
console.log(`ART keys (${keySet.size}): ${[...keySet].join(', ')}`);
let issues = 0;
const globalIds = new Map(); // id -> card ids

for (const card of SAMPLE_DECK) {
  const svg = renderCardSvg(card, { uid: `verify-${card.id}` });
  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const counts = new Map();
  for (const id of ids) counts.set(id, (counts.get(id) || 0) + 1);
  const dups = [...counts].filter(([, n]) => n > 1).map(([id]) => id);
  const refs = new Set([
    ...[...svg.matchAll(/url\(#([^)\s"']+)\)/g)].map((m) => m[1]),
    ...[...svg.matchAll(/(?:xlink:)?href="#([^"]+)"/g)].map((m) => m[1]),
  ]);
  const missing = [...refs].filter((r) => !counts.has(r));
  const artMissing = card.art && !keySet.has(card.art.asset);
  for (const id of counts.keys()) {
    if (!globalIds.has(id)) globalIds.set(id, []);
    globalIds.get(id).push(card.id);
  }
  const ok = dups.length === 0 && missing.length === 0 && !artMissing;
  if (!ok) issues++;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${card.id} ${card.title} [${card.layout}/${card.theme}] asset=${card.art.asset} ids=${ids.length} unique=${counts.size} dups=${dups.length}${dups.length ? ' -> ' + dups.join(',') : ''} missingRefs=${missing.length}${missing.length ? ' -> ' + missing.join(',') : ''}${artMissing ? ' ART_MISSING' : ''}`
  );
}

// 8 张卡同页拼版：每卡独立 uid（与 app.js 的 print-i 一致），跨卡 id 应无重复。
const pageIds = new Map();
for (let i = 0; i < SAMPLE_DECK.length; i++) {
  const card = SAMPLE_DECK[i];
  const svg = renderCardSvg(card, { uid: `print-${i + 1}` });
  for (const m of svg.matchAll(/\sid="([^"]+)"/g)) {
    pageIds.set(m[1], (pageIds.get(m[1]) || 0) + 1);
  }
}
const crossDups = [...pageIds].filter(([, n]) => n > 1).map(([id, n]) => `${id}x${n}`);
const sharedArt = [...globalIds].filter(([, cards]) => new Set(cards).size > 1).map(([id, cards]) => `${id}@${[...new Set(cards)].join('+')}`);
console.log(`\n拼版同页 8 卡（uid=print-1..8）：id 总数 ${[...pageIds.values()].reduce((a, b) => a + b, 0)}，跨卡重复 ${crossDups.length}${crossDups.length ? ' -> ' + crossDups.slice(0, 12).join(', ') : ''}`);
console.log(`SAMPLE_DECK 跨卡共享 id（不同 uid 下）：${sharedArt.length}${sharedArt.length ? ' -> ' + sharedArt.slice(0, 12).join(', ') : ''}`);
console.log(`\n结论：${issues === 0 && crossDups.length === 0 ? '全部通过（单卡 id 唯一、引用完整、跨卡无重复、8 张卡图齐全）' : '存在问题'}`);
process.exitCode = issues === 0 && crossDups.length === 0 ? 0 : 1;
