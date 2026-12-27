// 牌匠 CARDWRIGHT — 原创卡图库
// 8 张 600×800 场景插画。每张 body 为不含外层 <svg> 的 SVG 片段；
// 所有 defs id 以 a-<key>- 开头；无外链、无脚本、无文本、无 foreignObject。
// 设计时同时考虑：满幅卡（5:7 铺满）、中央 630×500 裁切、60px 缩略图。

export const ART_ORDER = ['astral', 'ember', 'verdant', 'tide', 'frost', 'clockwork', 'void', 'sakura'];

/* ———————————————————————— 绘制辅助 ———————————————————————— */

// 确定性伪随机（mulberry32），让星尘/余烬/花瓣每次加载位置一致
const rnd = (seed) => {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
};

// 散点（星尘、余烬、花瓣、雪、萤火）
function dots(seed, n, x0, y0, x1, y1, r0, r1, fill, o0 = 0.25, o1 = 0.95) {
  const R = rnd(seed);
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * (x1 - x0);
    const y = y0 + R() * (y1 - y0);
    const r = r0 + R() * (r1 - r0);
    const o = o0 + R() * (o1 - o0);
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${fill}" opacity="${o.toFixed(2)}"/>`;
  }
  return s;
}

// 四芒星
function star4(x, y, s, fill = '#fff', o = 1) {
  const k = s * 0.15;
  return `<path d="M${x} ${y - s} Q${x + k} ${y - k} ${x + s} ${y} Q${x + k} ${y + k} ${x} ${y + s} Q${x - k} ${y + k} ${x - s} ${y} Q${x - k} ${y - k} ${x} ${y - s} Z" fill="${fill}" opacity="${o}"/>`;
}

// 环形刻度
function ringTicks(cx, cy, r0, r1, n, stroke, sw = 1, opacity = 0.5, offset = 0, major = 4) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = offset + (i * Math.PI * 2) / n;
    const big = i % major === 0;
    const rr = big ? r1 + (r1 - r0) * 0.7 : r1;
    s += `<line x1="${(cx + r0 * Math.cos(a)).toFixed(1)}" y1="${(cy + r0 * Math.sin(a)).toFixed(1)}" x2="${(cx + rr * Math.cos(a)).toFixed(1)}" y2="${(cy + rr * Math.sin(a)).toFixed(1)}" stroke="${stroke}" stroke-width="${big ? sw + 0.7 : sw}" opacity="${(big ? opacity : opacity * 0.55).toFixed(2)}" stroke-linecap="round"/>`;
  }
  return s;
}

// 草叶 / 针叶剪影
function grass(seed, n, x0, y0, w, h, fill, op = 1) {
  const R = rnd(seed);
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * w;
    const len = h * (0.35 + R() * 0.65);
    const lean = (R() - 0.5) * w * 0.4;
    s += `<path d="M${x.toFixed(1)} ${y0} Q${(x + lean * 0.35).toFixed(1)} ${(y0 - len * 0.6).toFixed(1)} ${(x + lean).toFixed(1)} ${(y0 - len).toFixed(1)}" stroke="${fill}" stroke-width="${(1 + R() * 2.2).toFixed(1)}" fill="none" stroke-linecap="round" opacity="${(op * (0.45 + R() * 0.55)).toFixed(2)}"/>`;
  }
  return s;
}

// 齿轮：外齿 + 中心孔 + 可选辐条；返回一组元素
function gear(cx, cy, r, teeth, fill, rim = 'none', rimW = 1.6, opts = {}) {
  const { hole = 0.32, depth = 0.17, spokes = 0, rimO = 1, rot = 0, hub = null } = opts;
  const step = (Math.PI * 2) / teeth;
  const ro = r;
  const ri = r * (1 - depth);
  const pt = (rad, ang) => `${(cx + rad * Math.cos(ang)).toFixed(1)} ${(cy + rad * Math.sin(ang)).toFixed(1)}`;
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const a = rot + i * step;
    if (i === 0) d += `M${pt(ri, a)} `;
    else d += `L${pt(ri, a)} `;
    d += `L${pt(ro, a + step * 0.16)} L${pt(ro, a + step * 0.42)} L${pt(ri, a + step * 0.58)} L${pt(ri, a + step * 0.92)} `;
  }
  d += 'Z';
  const h = hole * r;
  const holeD = `M${(cx + h).toFixed(1)} ${cy} A${h.toFixed(1)} ${h.toFixed(1)} 0 1 0 ${(cx - h).toFixed(1)} ${cy} A${h.toFixed(1)} ${h.toFixed(1)} 0 1 0 ${(cx + h).toFixed(1)} ${cy} Z`;
  let s = `<path d="${d} ${holeD}" fill="${fill}" fill-rule="evenodd" stroke="${rim}" stroke-width="${rimW}" stroke-opacity="${rimO}" stroke-linejoin="round"/>`;
  if (spokes > 0) {
    let sp = '';
    for (let i = 0; i < spokes; i++) {
      const a = rot + (i * Math.PI * 2) / spokes;
      sp += `<line x1="${(cx + r * 0.34 * Math.cos(a)).toFixed(1)}" y1="${(cy + r * 0.34 * Math.sin(a)).toFixed(1)}" x2="${(cx + r * 0.72 * Math.cos(a)).toFixed(1)}" y2="${(cy + r * 0.72 * Math.sin(a)).toFixed(1)}"/>`;
    }
    s += `<g stroke="${rim}" stroke-width="${(r * 0.075).toFixed(1)}" opacity="${(0.5 * rimO).toFixed(2)}" stroke-linecap="round">${sp}</g>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${(r * 0.26).toFixed(1)}" fill="${fill}" stroke="${rim}" stroke-width="${rimW}" stroke-opacity="${rimO}"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${(h * 1.05).toFixed(1)}" fill="${hub || '#07090c'}" stroke="${rim}" stroke-width="${(rimW * 0.8).toFixed(1)}" stroke-opacity="${rimO}"/>`;
  }
  return s;
}

// 单枚花瓣（樱花瓣/落叶）
function petalShape(x, y, s, rot, fill, o = 1) {
  return `<path d="M0 ${-s} C${s * 0.85} ${-s * 0.5} ${s * 0.7} ${s * 0.6} 0 ${s} C${-s * 0.7} ${s * 0.6} ${-s * 0.85} ${-s * 0.5} 0 ${-s} Z" fill="${fill}" opacity="${o}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)})"/>`;
}

// 飘散花瓣
function petals(seed, n, x0, y0, x1, y1, s0, s1, fills, o0 = 0.5, o1 = 0.95) {
  const R = rnd(seed);
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * (x1 - x0);
    const y = y0 + R() * (y1 - y0);
    const sz = s0 + R() * (s1 - s0);
    s += petalShape(x, y, sz, R() * 360, fills[Math.floor(R() * fills.length)], o0 + R() * (o1 - o0));
  }
  return s;
}

// 叶簇 / 花簇：在椭圆范围内随机铺小叶片
function leaves(seed, n, cx, cy, rx, ry, fills, o0 = 0.5, o1 = 0.95, w0 = 6, w1 = 16, squash = 0.42) {
  const R = rnd(seed);
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    const d = Math.sqrt(R());
    const x = cx + Math.cos(a) * rx * d;
    const y = cy + Math.sin(a) * ry * d;
    const w = w0 + R() * (w1 - w0);
    const h = w * (squash + R() * 0.2);
    s += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${w.toFixed(1)}" ry="${h.toFixed(1)}" fill="${fills[Math.floor(R() * fills.length)]}" opacity="${(o0 + R() * (o1 - o0)).toFixed(2)}" transform="rotate(${(R() * 180 - 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  }
  return s;
}

// 五瓣花（樱、梅）
function blossom(x, y, r, fill = '#ffb8cc', core = '#ffe0a0', o = 1) {
  let s = '';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const px = x + Math.cos(a) * r * 0.62;
    const py = y + Math.sin(a) * r * 0.62;
    s += `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${(r * 0.55).toFixed(1)}" ry="${(r * 0.44).toFixed(1)}" fill="${fill}" opacity="${o}" transform="rotate(${((a * 180) / Math.PI + 90).toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})"/>`;
  }
  s += `<circle cx="${x}" cy="${y}" r="${(r * 0.22).toFixed(1)}" fill="${core}" opacity="${o}"/>`;
  return s;
}

/* ———————————————————————— 1 · 星穹回响 ———————————————————————— */

const astral = {
  id: 'astral',
  name: '星穹回响',
  en: 'ASTRAL ECHO',
  mood: '星夜 / 观星 / 命运',
  body: `
<defs>
  <linearGradient id="a-astral-sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#030515"/><stop offset=".3" stop-color="#081330"/><stop offset=".56" stop-color="#0d2352"/><stop offset=".78" stop-color="#123064"/><stop offset="1" stop-color="#050b20"/>
  </linearGradient>
  <radialGradient id="a-astral-neb1" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#7b55ea" stop-opacity=".62"/><stop offset=".55" stop-color="#4a3bb0" stop-opacity=".26"/><stop offset="1" stop-color="#4a3bb0" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="a-astral-neb2" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#27b8d8" stop-opacity=".5"/><stop offset=".6" stop-color="#1b6b9a" stop-opacity=".2"/><stop offset="1" stop-color="#1b6b9a" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="a-astral-neb3" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#d05a9a" stop-opacity=".34"/><stop offset="1" stop-color="#d05a9a" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="a-astral-disc" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#3a57a8" stop-opacity=".5"/><stop offset=".6" stop-color="#223c82" stop-opacity=".22"/><stop offset="1" stop-color="#223c82" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="a-astral-halo" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#fff6d2" stop-opacity=".95"/><stop offset=".3" stop-color="#ffe3a0" stop-opacity=".6"/><stop offset=".62" stop-color="#ffb85a" stop-opacity=".2"/><stop offset="1" stop-color="#ffb85a" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="a-astral-orb" cx=".38" cy=".32" r=".72">
    <stop offset="0" stop-color="#fffef6"/><stop offset=".28" stop-color="#ffefb8"/><stop offset=".55" stop-color="#ffc96a"/><stop offset=".82" stop-color="#e08a3a"/><stop offset="1" stop-color="#8a3d1a"/>
  </radialGradient>
  <radialGradient id="a-astral-flare" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#fffef2" stop-opacity=".95"/><stop offset=".3" stop-color="#ffe9a8" stop-opacity=".62"/><stop offset=".7" stop-color="#ffd27a" stop-opacity=".18"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="a-astral-gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff1c4"/><stop offset=".5" stop-color="#e6be7a"/><stop offset="1" stop-color="#8a6a3a"/>
  </linearGradient>
  <linearGradient id="a-astral-ring" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#f2d89e" stop-opacity=".1"/><stop offset=".35" stop-color="#f2d89e" stop-opacity=".9"/><stop offset=".7" stop-color="#caa05e" stop-opacity=".7"/><stop offset="1" stop-color="#caa05e" stop-opacity=".1"/>
  </linearGradient>
  <linearGradient id="a-astral-cloud" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2a4585" stop-opacity=".85"/><stop offset="1" stop-color="#0a1636" stop-opacity=".95"/>
  </linearGradient>
  <linearGradient id="a-astral-rock" x1=".2" y1="0" x2=".7" y2="1">
    <stop offset="0" stop-color="#22325e"/><stop offset=".35" stop-color="#111c3c"/><stop offset="1" stop-color="#04070f"/>
  </linearGradient>
  <linearGradient id="a-astral-cloak" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1a2a54"/><stop offset=".5" stop-color="#0b142e"/><stop offset="1" stop-color="#03050d"/>
  </linearGradient>
  <linearGradient id="a-astral-beam" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffe9b0" stop-opacity=".38"/><stop offset=".6" stop-color="#ffd890" stop-opacity=".12"/><stop offset="1" stop-color="#ffd890" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="a-astral-crystal" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#9df2ff"/><stop offset="1" stop-color="#3aa8e0"/>
  </linearGradient>
  <radialGradient id="a-astral-vig" cx=".5" cy=".44" r=".74">
    <stop offset=".42" stop-color="#02040c" stop-opacity="0"/><stop offset=".78" stop-color="#02040c" stop-opacity=".45"/><stop offset="1" stop-color="#01030a" stop-opacity=".88"/>
  </radialGradient>
  <filter id="a-astral-soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="26"/></filter>
  <filter id="a-astral-mist" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="a-astral-glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="a-astral-glow2" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="a-astral-grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".86" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/>
  </filter>
</defs>

<!-- 夜空底色 -->
<rect width="600" height="800" fill="url(#a-astral-sky)"/>

<!-- 星云 -->
<g filter="url(#a-astral-soft)">
  <ellipse cx="120" cy="238" rx="215" ry="160" fill="url(#a-astral-neb1)"/>
  <ellipse cx="486" cy="190" rx="200" ry="140" fill="url(#a-astral-neb2)" opacity=".85"/>
  <ellipse cx="436" cy="440" rx="220" ry="150" fill="url(#a-astral-neb3)" opacity=".7"/>
  <ellipse cx="150" cy="480" rx="200" ry="140" fill="url(#a-astral-neb1)" opacity=".5"/>
</g>

<!-- 极光带 -->
<g fill="none" filter="url(#a-astral-soft)">
  <path d="M-30 300 C70 230 140 320 230 250 C320 180 420 280 630 200" stroke="#2fd4c8" stroke-width="26" opacity=".2"/>
  <path d="M-30 250 C80 180 160 270 250 200 C340 130 440 230 630 160" stroke="#8a6bff" stroke-width="18" opacity=".24"/>
</g>

<!-- 星野 -->
${dots(11, 130, 8, 8, 592, 566, 0.45, 2.0, '#dfe9ff', 0.2, 0.95)}
${dots(23, 30, 24, 24, 576, 540, 0.6, 1.7, '#ffe6b0', 0.3, 0.85)}
<g filter="url(#a-astral-glow2)">
  ${star4(84, 150, 8, '#ffffff', 0.95)}${star4(516, 118, 7, '#fff2cf', 0.9)}${star4(432, 232, 5, '#ffe6b0', 0.85)}${star4(66, 404, 5, '#ffffff', 0.8)}${star4(548, 336, 6, '#fff2cf', 0.85)}${star4(164, 358, 4, '#dfe9ff', 0.7)}${star4(478, 506, 4, '#ffe6b0', 0.75)}${star4(112, 560, 5, '#dfe9ff', 0.7)}
</g>

<!-- 星座连线 -->
<g fill="none" stroke="#a9c2ff" stroke-width="1.1" opacity=".42">
  <path d="M74 262 L108 222 L150 238 L176 198 L206 214 L232 186"/>
  <path d="M428 152 L462 176 L484 142 L512 170 L538 148"/>
  <path d="M96 474 L124 448 L154 464 L180 446"/>
</g>
<g fill="#eef3ff">
  <circle cx="74" cy="262" r="2.3"/><circle cx="108" cy="222" r="2.8"/><circle cx="150" cy="238" r="2.2"/><circle cx="176" cy="198" r="3"/><circle cx="206" cy="214" r="2.2"/><circle cx="232" cy="186" r="2.4"/>
  <circle cx="428" cy="152" r="2.6"/><circle cx="462" cy="176" r="2.2"/><circle cx="484" cy="142" r="2.8"/><circle cx="512" cy="170" r="2.2"/><circle cx="538" cy="148" r="2.4"/>
  <circle cx="96" cy="474" r="2.2"/><circle cx="124" cy="448" r="2.6"/><circle cx="154" cy="464" r="2.2"/><circle cx="180" cy="446" r="2.4"/>
</g>

<!-- 星环法阵 -->
<circle cx="300" cy="332" r="252" fill="url(#a-astral-disc)" opacity=".9"/>
<g fill="none" stroke="url(#a-astral-gold)">
  <circle cx="300" cy="332" r="212" stroke-width="1.7" opacity=".55" stroke-dasharray="132 26 58 26" transform="rotate(-64 300 332)"/>
  <circle cx="300" cy="332" r="198" stroke-width="1" opacity=".4" stroke-dasharray="2 8"/>
  <circle cx="300" cy="332" r="170" stroke-width="1.2" opacity=".35" stroke-dasharray="80 18 30 18" transform="rotate(20 300 332)"/>
</g>
${ringTicks(300, 332, 188, 197, 24, '#e8c98a', 1, 0.55, -0.2)}
<g fill="none" stroke="url(#a-astral-ring)">
  <ellipse cx="300" cy="335" rx="238" ry="70" stroke-width="1.8" opacity=".8" transform="rotate(-17 300 335)"/>
  <ellipse cx="300" cy="335" rx="200" ry="52" stroke-width="1.2" opacity=".45" transform="rotate(21 300 335)"/>
</g>
<!-- 环上小星体 -->
<g filter="url(#a-astral-glow2)">
  <circle cx="506" cy="311" r="7" fill="#ffe6b0"/><circle cx="93" cy="418" r="5" fill="#d8e6ff"/><circle cx="149" cy="246" r="4" fill="#ffe6b0"/><circle cx="468" cy="422" r="5.5" fill="#cfe4ff"/>
</g>
<ellipse cx="506" cy="311" rx="13" ry="4" fill="none" stroke="#f2d89e" stroke-width="1.4" opacity=".7" transform="rotate(-20 506 311)"/>

<!-- 星核回响 -->
<circle cx="300" cy="332" r="158" fill="url(#a-astral-halo)"/>
<path d="M300 170 L307 316 L448 332 L307 348 L300 494 L293 348 L152 332 L293 316 Z" fill="url(#a-astral-flare)" opacity=".95"/>
<path d="M300 240 L304 322 L392 332 L304 342 L300 424 L296 342 L208 332 L296 322 Z" fill="url(#a-astral-flare)" opacity=".62" transform="rotate(45 300 332)"/>
<circle cx="300" cy="332" r="102" fill="#ffd489" opacity=".38" filter="url(#a-astral-glow)"/>
<circle cx="300" cy="332" r="79" fill="none" stroke="#ffe6b0" stroke-width="1" opacity=".5" stroke-dasharray="2 7"/>
<circle cx="300" cy="332" r="61" fill="url(#a-astral-orb)"/>
<circle cx="300" cy="332" r="61" fill="none" stroke="#fff6da" stroke-width="1.8" opacity=".8"/>
<path d="M268 310 C278 299 290 294 304 293" fill="none" stroke="#fff8dd" stroke-width="2.2" opacity=".55"/>
<ellipse cx="284" cy="314" rx="21" ry="15" fill="#fffef8" opacity=".88" filter="url(#a-astral-glow2)"/>
<g filter="url(#a-astral-glow2)">${star4(300, 332, 14, '#fffef2', .9)}${star4(300, 332, 7, '#ffffff', 1)}</g>
<g filter="url(#a-astral-glow2)">${dots(37, 16, 240, 262, 360, 402, 0.8, 2.2, '#fff6d8', 0.4, 0.9)}</g>

<!-- 星辉光束（先画，后在云层之后） -->
<path d="M300 388 L246 612 L354 612 Z" fill="url(#a-astral-beam)" opacity=".8" filter="url(#a-astral-soft)"/>

<!-- 云海 -->
<g filter="url(#a-astral-mist)">
  <path d="M-20 570 C60 545 130 568 200 552 C270 536 330 560 400 548 C470 536 540 560 620 542 L620 650 L-20 650 Z" fill="#1b3368" opacity=".7"/>
  <path d="M-20 606 C70 588 150 612 230 600 C310 588 380 608 460 598 C520 590 570 602 620 594 L620 690 L-20 690 Z" fill="#0a1738" opacity=".9"/>
</g>
<ellipse cx="300" cy="632" rx="240" ry="46" fill="#3556a8" opacity=".32" filter="url(#a-astral-soft)"/>

<!-- 远处浮岛与观星台 -->
<g>
  <ellipse cx="112" cy="478" rx="66" ry="46" fill="#5b78c8" opacity=".22" filter="url(#a-astral-soft)"/>
  <path d="M70 508 C86 497 102 492 118 494 C134 489 152 495 164 507 C152 514 145 523 137 537 C125 533 112 525 100 518 C88 514 78 512 70 508 Z" fill="#0a1734"/>
  <path d="M104 499 L107 471 L114 455 L121 471 L124 499 Z" fill="#0c1a3a"/>
  <path d="M100 478 L114 455 L128 478 Z" fill="#13254c"/>
  <path d="M113 452 L114 436 L115 452 Z" fill="#0c1a3a"/>
  <rect x="111" y="481" width="5" height="8" fill="#ffd88f" opacity=".85"/>
  <rect x="112" y="491" width="4" height="5" fill="#ffd88f" opacity=".55"/>
  <path d="M66 510 C84 500 104 496 120 498 C138 494 154 500 168 510" fill="none" stroke="#ffdd9c" stroke-width="1.4" opacity=".35"/>
</g>
<g>
  <ellipse cx="492" cy="470" rx="62" ry="42" fill="#5b78c8" opacity=".18" filter="url(#a-astral-soft)"/>
  <path d="M438 470 C452 460 470 456 490 458 C510 454 526 460 538 470 C527 478 518 487 510 500 C496 498 483 492 470 484 C458 480 446 476 438 470 Z" fill="#0a1530"/>
  <path d="M476 462 L478 436 L486 424 L494 436 L496 462 Z" fill="#0b1838"/>
  <path d="M482 432 L486 412 L490 432 Z" fill="#0b1838"/>
  <rect x="483" y="440" width="5" height="7" fill="#ffd88f" opacity=".75"/>
  <path d="M434 472 C452 462 470 458 488 460 C508 456 526 462 542 472" fill="none" stroke="#ffdd9c" stroke-width="1.3" opacity=".3"/>
</g>
<!-- 漂浮碎石 -->
<g fill="#0a1530">
  <path d="M143 576 l16 -7 l13 6 l-4 12 l-14 3 l-9 -7 Z"/>
  <path d="M452 588 l12 -6 l11 5 l-3 10 l-11 2 l-7 -6 Z"/>
  <path d="M404 608 l9 -4 l7 4 l-2 7 l-8 1 Z"/>
  <path d="M196 634 l8 -4 l8 3 l-2 8 l-9 2 Z"/>
</g>
<path d="M143 576 l16 -7 l13 6" fill="none" stroke="#8fb6ff" stroke-width="1" opacity=".35"/>
<path d="M452 588 l12 -6 l11 5" fill="none" stroke="#8fb6ff" stroke-width="1" opacity=".3"/>

<!-- 中央浮岛与观星者（整体上移，让满幅卡文字区不遮住主体） -->
<g transform="translate(0 -30)">
  <ellipse cx="300" cy="676" rx="150" ry="34" fill="#0a1230" opacity=".7" filter="url(#a-astral-mist)"/>
  <path d="M178 606 C200 590 240 582 268 584 C286 575 314 575 332 584 C362 582 400 590 422 606 C410 618 394 620 386 634 C372 648 356 654 350 670 C336 684 322 696 308 706 C300 712 292 708 288 700 C276 690 262 682 252 668 C244 650 226 648 214 634 C204 620 186 618 178 606 Z" fill="url(#a-astral-rock)"/>
  <path d="M184 605 C206 591 242 584 270 586 C287 577 313 577 331 586 C360 584 396 590 418 605" fill="none" stroke="#ffdf9f" stroke-width="2" opacity=".45"/>
  <path d="M184 605 C206 591 242 584 270 586" fill="none" stroke="#8fb6ff" stroke-width="1.6" opacity=".4"/>
  <path d="M304 612 L296 636 L306 652 L300 676 L304 690" fill="none" stroke="#02040b" stroke-width="2" opacity=".8"/>
  <path d="M262 640 L256 660 L266 674 M340 634 L346 654 L338 676 M222 622 L230 640" fill="none" stroke="#02040b" stroke-width="1.8" opacity=".7"/>
  <path d="M196 614 C204 628 214 638 224 646 M380 628 C372 642 362 652 354 664" fill="none" stroke="#4a66b0" stroke-width="1" opacity=".35"/>
  <!-- 岛上小树 -->
  <g fill="#03060f">
    <path d="M232 596 l-8 14 h5 l-6 12 h6 l-5 11 h16 l-5 -11 h7 l-6 -12 h5 z"/>
    <path d="M243 602 l-6 11 h4 l-5 10 h5 l-4 9 h13 l-4 -9 h5 l-5 -10 h4 z"/>
    <path d="M366 598 l-8 14 h5 l-6 12 h6 l-5 11 h16 l-5 -11 h7 l-6 -12 h5 z"/>
    <path d="M355 604 l-6 11 h4 l-5 9 h5 l-4 8 h12 l-4 -8 h5 l-5 -9 h4 z"/>
  </g>
  <!-- 水晶灯 -->
  <g filter="url(#a-astral-glow2)"><path d="M256 588 l4 -9 l4 9 l-4 8 Z" fill="#9ff2ff"/><path d="M344 590 l3 -7 l3 7 l-3 6 Z" fill="#9ff2ff"/></g>
  <!-- 观星者 -->
  <g>
    <path d="M287 534 C268 544 252 566 236 592 C254 592 274 580 286 564 Z" fill="#081226"/>
    <path d="M300 507 C291 507 285 515 283 528 C280 548 279 574 277 600 L323 600 C321 576 319 550 317 530 C315 516 309 507 300 507 Z" fill="url(#a-astral-cloak)"/>
    <path d="M300 501 C291 501 286 509 286 521 C286 532 292 539 300 539 C308 539 314 532 314 521 C314 509 309 501 300 501 Z" fill="#060b1a"/>
    <path d="M288 516 C281 532 278 566 277 598" fill="none" stroke="#8fb6ff" stroke-width="1.4" opacity=".5"/>
    <path d="M300 502 C292 502 287 510 286 521" fill="none" stroke="#ffe2b0" stroke-width="1.8" opacity=".65" stroke-linecap="round"/>
    <path d="M283 530 C280 544 278 566 277 586" fill="none" stroke="#ffe2b0" stroke-width="1.4" opacity=".4" stroke-linecap="round"/>
    <path d="M311 526 C318 518 325 511 331 505" fill="none" stroke="#ffe2b0" stroke-width="1.5" opacity=".5" stroke-linecap="round"/>
    <path d="M236 592 C252 590 270 578 284 562" fill="none" stroke="#7ba2f0" stroke-width="1.2" opacity=".4"/>
    <path d="M310 528 C317 520 324 512 331 506" fill="none" stroke="#0b142c" stroke-width="6" stroke-linecap="round"/>
    <path d="M334 604 L338 508" fill="none" stroke="#0a1024" stroke-width="2.6"/>
    <circle cx="338" cy="500" r="18" fill="#7fe2ff" opacity=".3" filter="url(#a-astral-glow)"/>
    <path d="M339 486 L347 502 L339 518 L331 502 Z" fill="url(#a-astral-crystal)"/>
    <path d="M339 486 L347 502 L339 518" fill="none" stroke="#ffffff" stroke-width="1" opacity=".7"/>
  </g>
  <!-- 岛边星尘 -->
  <g filter="url(#a-astral-glow2)">${dots(41, 22, 190, 560, 420, 640, 0.7, 2.3, '#ffe9b8', 0.35, 0.9)}</g>
</g>

<!-- 前景岩角与流尘 -->
<g>
  <path d="M0 710 C26 694 52 700 68 720 C86 744 110 758 130 800 L0 800 Z" fill="#02050e"/>
  <path d="M0 710 C26 694 52 700 68 720 C86 744 110 758 130 800" fill="none" stroke="#6f8fd0" stroke-width="1.6" opacity=".3"/>
  <path d="M600 700 C572 688 548 698 534 718 C516 742 494 758 478 800 L600 800 Z" fill="#02050e"/>
  <path d="M600 700 C572 688 548 698 534 718 C516 742 494 758 478 800" fill="none" stroke="#6f8fd0" stroke-width="1.6" opacity=".28"/>
  <g fill="none" stroke="#8fe6ff" stroke-width="1.4" opacity=".35">
    <path d="M32 730 C36 716 40 706 48 696 M48 748 C50 732 54 722 64 712 M560 726 C556 712 550 702 542 694 M572 746 C570 732 564 718 556 710"/>
  </g>
  ${dots(47, 22, 80, 596, 520, 770, 0.6, 2.4, '#ffe9b8', 0.25, 0.8)}
</g>

<!-- 暗角与颗粒 -->
<rect width="600" height="800" fill="url(#a-astral-vig)"/>
<rect width="600" height="800" fill="#808080" filter="url(#a-astral-grain)" opacity=".2" style="mix-blend-mode:overlay"/>
`,
};

/* ———————————————————————— 2 · 赤烬王座 ———————————————————————— */

const ember = {
  id: 'ember',
  name: '赤烬王座',
  en: 'EMBER THRONE',
  mood: '熔岩 / 王权 / 誓约',
  body: `
<defs>
  <linearGradient id="a-ember-bg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0a0406"/><stop offset=".3" stop-color="#1c0708"/><stop offset=".55" stop-color="#33100b"/><stop offset=".75" stop-color="#3a120b"/><stop offset="1" stop-color="#0d0304"/>
  </linearGradient>
  <radialGradient id="a-ember-glow" cx=".5" cy=".54" r=".56">
    <stop offset="0" stop-color="#ffe9a8"/><stop offset=".28" stop-color="#ffb24e"/><stop offset=".55" stop-color="#f2622a"/><stop offset=".78" stop-color="#a52412"/><stop offset="1" stop-color="#3a0b09" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="a-ember-halo" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#fff3c0" stop-opacity=".95"/><stop offset=".38" stop-color="#ffc46a" stop-opacity=".6"/><stop offset=".72" stop-color="#ff8a30" stop-opacity=".22"/><stop offset="1" stop-color="#ff8a30" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="a-ember-frame" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#421710"/><stop offset=".35" stop-color="#250c0a"/><stop offset=".75" stop-color="#150607"/><stop offset="1" stop-color="#0b0404"/>
  </linearGradient>
  <linearGradient id="a-ember-lava" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffe7a0"/><stop offset=".2" stop-color="#ffab44"/><stop offset=".5" stop-color="#e84a18"/><stop offset=".8" stop-color="#9c2410"/><stop offset="1" stop-color="#3a0a06"/>
  </linearGradient>
  <linearGradient id="a-ember-fall" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff3bc"/><stop offset=".3" stop-color="#ffb24a"/><stop offset=".7" stop-color="#ff6a22"/><stop offset="1" stop-color="#b52a10"/>
  </linearGradient>
  <linearGradient id="a-ember-crown" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff0b8"/><stop offset=".35" stop-color="#ffc25a"/><stop offset=".7" stop-color="#e8802c"/><stop offset="1" stop-color="#8a3410"/>
  </linearGradient>
  <linearGradient id="a-ember-throne" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2a1214"/><stop offset=".45" stop-color="#120607"/><stop offset="1" stop-color="#040202"/>
  </linearGradient>
  <linearGradient id="a-ember-blade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff3c8"/><stop offset=".4" stop-color="#ff9a3a"/><stop offset="1" stop-color="#c23a14"/>
  </linearGradient>
  <linearGradient id="a-ember-column" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#060202"/><stop offset=".6" stop-color="#1c0909"/><stop offset=".84" stop-color="#5a1c10"/><stop offset="1" stop-color="#c2481a"/>
  </linearGradient>
  <linearGradient id="a-ember-column2" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".28" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/>
  </linearGradient>
  <linearGradient id="a-ember-flame" x1="0" y1="1" x2="0" y2="0">
    <stop offset="0" stop-color="#fff6c8"/><stop offset=".4" stop-color="#ffc25a"/><stop offset=".8" stop-color="#ff6a22"/><stop offset="1" stop-color="#e04a1a" stop-opacity=".2"/>
  </linearGradient>
  <linearGradient id="a-ember-beam" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffe9b0" stop-opacity=".65"/><stop offset="1" stop-color="#ffb24a" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="a-ember-vig" cx=".5" cy=".46" r=".76">
    <stop offset=".4" stop-color="#050202" stop-opacity="0"/><stop offset=".76" stop-color="#050202" stop-opacity=".42"/><stop offset="1" stop-color="#030101" stop-opacity=".9"/>
  </radialGradient>
  <filter id="a-ember-soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="24"/></filter>
  <filter id="a-ember-mist" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="a-ember-glowf" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="a-ember-glow2" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="a-ember-grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="13" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/>
  </filter>
  <filter id="a-ember-smoke" x="-30%" y="-30%" width="160%" height="160%">
    <feTurbulence type="fractalNoise" baseFrequency=".011 .018" numOctaves="3" seed="9" stitchTiles="stitch" result="t"/>
    <feColorMatrix in="t" type="matrix" values="0 0 0 0 .35  0 0 0 0 .1  0 0 0 0 .06  0 0 0 .9 0"/>
  </filter>
</defs>

<rect width="600" height="800" fill="url(#a-ember-bg)"/>
<ellipse cx="300" cy="400" rx="330" ry="380" fill="url(#a-ember-glow)" opacity=".55"/>

<!-- 顶部烟霭 -->
<g filter="url(#a-ember-soft)" opacity=".7">
  <ellipse cx="90" cy="50" rx="190" ry="86" fill="#150607"/>
  <ellipse cx="520" cy="40" rx="180" ry="76" fill="#150607"/>
  <ellipse cx="300" cy="20" rx="220" ry="60" fill="#1c0708"/>
</g>

<!-- 拱门内的熔炉之光 -->
<path d="M165 660 L165 420 C165 290 216 180 300 154 C384 180 435 290 435 420 L435 660 Z" fill="url(#a-ember-glow)"/>
<g fill="none" stroke="#ffe3a0" stroke-width="1.4" opacity=".26">
  <path d="M300 420 L300 162"/><path d="M300 420 L214 254"/><path d="M300 420 L386 254"/><path d="M300 420 L180 364"/><path d="M300 420 L420 364"/>
</g>
<path d="M186 470 C195 500 189 540 195 660 L405 660 C411 540 405 500 414 470 L414 434 L186 434 Z" fill="url(#a-ember-fall)" opacity=".85" filter="url(#a-ember-glowf)"/>
<g fill="none" stroke="#fff0b8" stroke-width="2.2" opacity=".6" filter="url(#a-ember-glow2)">
  <path d="M212 450 C206 500 214 550 208 620"/><path d="M388 450 C394 500 386 550 392 620"/><path d="M300 438 C294 480 306 530 300 600"/>
</g>

<!-- 拱框 -->
<path d="M120 660 L120 400 C120 248 190 104 300 76 C410 104 480 248 480 400 L480 660 L435 660 L435 420 C435 290 384 180 300 154 C216 180 165 290 165 420 L165 660 Z" fill="url(#a-ember-frame)"/>
<path d="M165 660 L165 420 C165 290 216 180 300 154 C384 180 435 290 435 420 L435 660" fill="none" stroke="#ff9a3c" stroke-width="2.2" opacity=".5"/>
<path d="M120 660 L120 400 C120 248 190 104 300 76 C410 104 480 248 480 400 L480 660" fill="none" stroke="#ffb24a" stroke-width="1.6" opacity=".32"/>
<path d="M131 500 L154 500 M126 380 L160 366 M150 250 L188 262 M230 130 L250 152 M460 500 L446 500 M470 380 L440 366 M450 250 L412 262 M370 130 L350 152" stroke="#000" stroke-width="1.8" opacity=".45"/>
<g fill="#ffcf80" opacity=".75">
  <path d="M138 478 l5 7 l-5 7 l-5 -7 Z"/><path d="M136 398 l5 7 l-5 7 l-5 -7 Z"/><path d="M150 298 l5 7 l-5 7 l-5 -7 Z"/><path d="M190 188 l5 7 l-5 7 l-5 -7 Z"/><path d="M300 92 l5 7 l-5 7 l-5 -7 Z"/><path d="M410 188 l5 7 l-5 7 l-5 -7 Z"/><path d="M450 298 l5 7 l-5 7 l-5 -7 Z"/><path d="M464 398 l5 7 l-5 7 l-5 -7 Z"/><path d="M462 478 l5 7 l-5 7 l-5 -7 Z"/>
</g>

<!-- 两侧玄武岩柱 -->
<g>
  <path d="M8 720 L14 430 L22 372 L36 338 L42 380 L54 348 L64 400 L78 368 L88 416 L94 720 Z" fill="url(#a-ember-column)"/>
  <path d="M8 720 L14 430 L22 372 L36 338 L42 380 L54 348 L64 400 L78 368 L88 416 L94 720 Z" fill="url(#a-ember-column2)"/>
  <path d="M94 720 L88 416 L78 368" fill="none" stroke="#ffb24a" stroke-width="1.8" opacity=".45"/>
  <path d="M70 430 L60 474 L72 502 L62 560 L70 610" fill="none" stroke="#ff7a2a" stroke-width="1.4" opacity=".45"/>
  <path d="M40 340 L42 380 L54 348" fill="none" stroke="#ffb24a" stroke-width="1.2" opacity=".4"/>
</g>
<g transform="translate(600 0) scale(-1 1)">
  <path d="M8 720 L14 430 L22 372 L36 338 L42 380 L54 348 L64 400 L78 368 L88 416 L94 720 Z" fill="url(#a-ember-column)"/>
  <path d="M8 720 L14 430 L22 372 L36 338 L42 380 L54 348 L64 400 L78 368 L88 416 L94 720 Z" fill="url(#a-ember-column2)"/>
  <path d="M94 720 L88 416 L78 368" fill="none" stroke="#ffb24a" stroke-width="1.8" opacity=".45"/>
  <path d="M70 430 L60 474 L72 502 L62 560 L70 610" fill="none" stroke="#ff7a2a" stroke-width="1.4" opacity=".45"/>
</g>

<!-- 熔岩海 -->
<path d="M0 626 C50 608 100 624 150 616 C200 608 250 622 300 616 C350 610 400 624 450 616 C500 608 550 624 600 612 L600 800 L0 800 Z" fill="url(#a-ember-lava)"/>
<g fill="none" stroke="#ffe9a8" stroke-width="2" opacity=".5" filter="url(#a-ember-glow2)">
  <path d="M24 654 C64 644 96 658 136 650"/><path d="M470 654 C510 644 548 658 584 650"/><path d="M200 672 C236 664 268 676 306 668"/><path d="M340 678 C378 670 410 682 446 674"/>
</g>

<!-- 王座与君王 -->
<g>
  <!-- 背屏尖刺 -->
  <path d="M246 600 L238 500 L224 452 L246 468 L250 386 L270 424 L278 344 L294 394 L300 320 L306 394 L322 344 L330 424 L350 386 L354 468 L376 452 L362 500 L354 600 Z" fill="url(#a-ember-throne)"/>
  <path d="M278 344 L294 394 L300 320 L306 394 L322 344" fill="none" stroke="#ffb24a" stroke-width="1.6" opacity=".42"/>
  <path d="M250 386 L270 424 L278 344 M330 424 L350 386" fill="none" stroke="#ffb24a" stroke-width="1.2" opacity=".28"/>
  <path d="M300 440 L296 480 L304 510 M284 520 L282 560 M320 530 L322 570" fill="none" stroke="#ff7a2a" stroke-width="1.3" opacity=".4"/>
  <!-- 王座侧翼暗板 -->
  <path d="M252 462 C222 472 196 498 186 534 L180 606 L254 606 L254 466 Z" fill="#0f0506"/>
  <path d="M348 462 C378 472 404 498 414 534 L420 606 L346 606 L346 466 Z" fill="#0f0506"/>
  <path d="M252 462 C222 472 196 498 186 534" fill="none" stroke="#ff9a3c" stroke-width="1.4" opacity=".3"/>
  <path d="M348 462 C378 472 404 498 414 534" fill="none" stroke="#ff9a3c" stroke-width="1.4" opacity=".3"/>
  <path d="M240 476 C214 490 200 514 194 544 L190 604" fill="none" stroke="#ff7a2a" stroke-width="1.6" opacity=".35"/>
  <path d="M360 476 C386 490 400 514 406 544 L410 604" fill="none" stroke="#ff7a2a" stroke-width="1.6" opacity=".35"/>
  <g fill="#ffb24a" opacity=".55"><path d="M214 540 l5 6 l-5 6 l-5 -6 Z"/><path d="M386 540 l5 6 l-5 6 l-5 -6 Z"/><path d="M204 574 l4 5 l-4 5 l-4 -5 Z"/><path d="M396 574 l4 5 l-4 5 l-4 -5 Z"/></g>
  <!-- 披风 -->
  <path d="M300 444 C270 446 250 464 240 496 C230 530 224 570 218 606 L382 606 C376 570 370 530 360 496 C350 464 330 446 300 444 Z" fill="#090303"/>
  <path d="M240 500 C232 534 226 574 220 604 C226 570 234 534 244 500 Z" fill="#1c0708"/>
  <path d="M360 500 C368 534 374 574 380 604 C374 570 366 534 356 500 Z" fill="#1c0708"/>
  <path d="M360 560 C342 580 320 590 300 590 C280 590 258 580 240 560 L238 600 L362 600 Z" fill="#070202"/>
  <!-- 座基 -->
  <path d="M212 562 L388 562 L402 602 L198 602 Z" fill="#1a0909"/>
  <path d="M212 562 L388 562" stroke="#ff9a3c" stroke-width="1.4" opacity=".35"/>
  <!-- 腿 -->
  <path d="M270 526 C262 546 260 574 266 600 L290 600 C286 576 288 550 292 532 Z" fill="#130606"/>
  <path d="M330 526 C338 546 340 574 334 600 L310 600 C314 576 312 550 308 532 Z" fill="#130606"/>
  <circle cx="278" cy="548" r="8" fill="#24100e"/><circle cx="322" cy="548" r="8" fill="#24100e"/>
  <path d="M272 544 C276 540 282 540 286 544" fill="none" stroke="#ffb24a" stroke-width="1.2" opacity=".5"/>
  <path d="M314 544 C318 540 324 540 328 544" fill="none" stroke="#ffb24a" stroke-width="1.2" opacity=".5"/>
  <path d="M272 566 L270 594 M328 566 L330 594" stroke="#3a1810" stroke-width="1.6" opacity=".8"/>
  <!-- 躯干 -->
  <path d="M300 446 C282 446 266 458 260 480 L264 526 L336 526 L340 480 C334 458 318 446 300 446 Z" fill="#1c0909"/>
  <path d="M284 466 C292 458 308 458 316 466 L314 488 C308 481 292 481 286 488 Z" fill="#2c0f0b"/>
  <path d="M284 466 C292 458 308 458 316 466" fill="none" stroke="#ffb24a" stroke-width="1.5" opacity=".55"/>
  <rect x="264" y="514" width="72" height="9" fill="#3a140c"/>
  <path d="M300 512 l7 7 l-7 7 l-7 -7 Z" fill="#ffcf80"/>
  <path d="M270 492 L282 500 L276 512 M330 492 L318 500 L324 512" fill="none" stroke="#3a1810" stroke-width="1.6" opacity=".7"/>
  <!-- 肩甲 -->
  <path d="M252 458 C262 444 280 444 290 456 L284 478 C270 484 256 480 248 470 Z" fill="#220c0a"/>
  <path d="M254 458 L240 436 L264 448 Z" fill="#2e0f0b"/>
  <path d="M254 458 C264 446 280 446 289 456" fill="none" stroke="#ffb24a" stroke-width="1.6" opacity=".62"/>
  <path d="M348 458 C338 444 320 444 310 456 L316 478 C330 484 344 480 352 470 Z" fill="#220c0a"/>
  <path d="M346 458 L360 436 L336 448 Z" fill="#2e0f0b"/>
  <path d="M346 458 C336 446 320 446 311 456" fill="none" stroke="#ffb24a" stroke-width="1.6" opacity=".62"/>
  <!-- 手臂 -->
  <path d="M260 474 C246 482 234 492 226 504" stroke="#1c0808" stroke-width="19" fill="none" stroke-linecap="round"/>
  <path d="M258 472 C246 480 236 490 228 500" stroke="#ff9a3c" stroke-width="1.4" fill="none" opacity=".35"/>
  <path d="M226 504 L208 510" stroke="#200b0a" stroke-width="15" stroke-linecap="round"/>
  <ellipse cx="205" cy="510" rx="10" ry="7" fill="#2c0e0b"/>
  <path d="M340 474 C354 482 366 492 374 504" stroke="#1c0808" stroke-width="19" fill="none" stroke-linecap="round"/>
  <path d="M342 472 C354 480 364 490 372 500" stroke="#ff9a3c" stroke-width="1.4" fill="none" opacity=".35"/>
  <path d="M374 504 L392 510" stroke="#200b0a" stroke-width="15" stroke-linecap="round"/>
  <ellipse cx="395" cy="510" rx="10" ry="7" fill="#2c0e0b"/>
  <!-- 头盔与双角 -->
  <path d="M284 404 C273 396 267 382 269 364 C277 376 285 386 294 392 Z" fill="#1c0808"/>
  <path d="M316 404 C327 396 333 382 331 364 C323 376 315 386 306 392 Z" fill="#1c0808"/>
  <path d="M284 402 C284 388 292 378 300 378 C308 378 316 388 316 402 C316 418 309 430 300 430 C291 430 284 418 284 402 Z" fill="#160707"/>
  <path d="M288 408 C292 404 296 404 300 406 C304 404 308 404 312 408 L311 422 C307 428 293 428 289 422 Z" fill="#0a0303"/>
  <path d="M284 398 L281 376 L291 390 L300 370 L309 390 L319 376 L316 398 Z" fill="#2c0e0b"/>
  <path d="M281 376 L291 390 L300 370 L309 390 L319 376" fill="none" stroke="#ffb24a" stroke-width="1.4" opacity=".55"/>
  <path d="M300 396 l5 5 l-5 6 l-5 -6 Z" fill="#ffcf80"/>
  <ellipse cx="292" cy="414" rx="3.4" ry="1.9" fill="#ffd27a" filter="url(#a-ember-glow2)"/>
  <ellipse cx="308" cy="414" rx="3.4" ry="1.9" fill="#ffd27a" filter="url(#a-ember-glow2)"/>
  <!-- 王座扶手 -->
  <path d="M192 564 L196 504 C200 490 216 482 236 488 L244 512 L244 564 Z" fill="#2a100d"/>
  <path d="M196 504 C200 490 216 482 236 488" fill="none" stroke="#ffb24a" stroke-width="1.8" opacity=".65"/>
  <path d="M214 490 L210 562" fill="none" stroke="#ffb24a" stroke-width="1.2" opacity=".35"/>
  <path d="M192 566 L206 566 L208 620 L194 620 Z" fill="#180908"/>
  <path d="M408 564 L404 504 C400 490 384 482 364 488 L356 512 L356 564 Z" fill="#2a100d"/>
  <path d="M404 504 C400 490 384 482 364 488" fill="none" stroke="#ffb24a" stroke-width="1.8" opacity=".65"/>
  <path d="M386 490 L390 562" fill="none" stroke="#ffb24a" stroke-width="1.2" opacity=".35"/>
  <path d="M408 566 L394 566 L392 620 L406 620 Z" fill="#180908"/>
  <!-- 长剑 -->
  <path d="M296 512 L304 512 L303 588 L300 600 L297 588 Z" fill="url(#a-ember-blade)" filter="url(#a-ember-glow2)"/>
  <path d="M286 506 L314 506 L314 512 L286 512 Z" fill="#c25a1e"/>
  <rect x="297" y="488" width="6" height="20" fill="#3a140c"/>
  <circle cx="300" cy="486" r="5" fill="#ffc25a"/>
  <!-- 台阶 -->
  <path d="M190 596 L410 596 L420 614 L180 614 Z" fill="#26110f"/>
  <path d="M170 614 L430 614 L442 634 L158 634 Z" fill="#190908"/>
  <path d="M150 634 L450 634 L462 654 L138 654 Z" fill="#100505"/>
  <path d="M190 596 L410 596 M170 614 L430 614 M150 634 L450 634" stroke="#ff9a3c" stroke-width="1.8" opacity=".45"/>
  <path d="M282 598 L318 598 L330 654 L270 654 Z" fill="#5a1410"/>
  <path d="M282 598 L288 598 L276 654 L270 654 Z M312 598 L318 598 L330 654 L324 654 Z" fill="#e8b45a" opacity=".5"/>
</g>

<!-- 悬浮王冠 -->
<g>
  <circle cx="300" cy="258" r="112" fill="url(#a-ember-halo)" opacity=".9"/>
  ${ringTicks(300, 258, 76, 100, 36, '#ffd68a', 1.2, 0.55, 0, 3)}
  <ellipse cx="300" cy="270" rx="76" ry="56" fill="#ffb24a" opacity=".35" filter="url(#a-ember-glowf)"/>
  <path d="M286 306 L278 396 L322 396 L314 306 Z" fill="url(#a-ember-beam)" opacity=".5" filter="url(#a-ember-glowf)"/>
  <path d="M250 288 L242 246 L264 266 L274 220 L290 258 L300 204 L310 258 L326 220 L336 266 L358 246 L350 288 Z" fill="url(#a-ember-crown)"/>
  <path d="M250 288 L242 246 L264 266 L274 220 L290 258 L300 204 L310 258 L326 220 L336 266 L358 246 L350 288 Z" fill="none" stroke="#fff3c8" stroke-width="1.2" opacity=".55"/>
  <path d="M250 286 C268 294 332 294 350 286 L354 302 C332 312 268 312 246 302 Z" fill="url(#a-ember-crown)"/>
  <path d="M250 286 C268 294 332 294 350 286" fill="none" stroke="#fff6d8" stroke-width="1.6" opacity=".6"/>
  <path d="M252 296 C270 304 330 304 348 296" fill="none" stroke="#7a2a0e" stroke-width="2" opacity=".55"/>
  <path d="M300 290 l6 7 l-6 8 l-6 -8 Z" fill="#fff3c0"/>
  <circle cx="268" cy="299" r="3" fill="#ffdf8f"/><circle cx="332" cy="299" r="3" fill="#ffdf8f"/>
  <path d="M252 292 l4 6 l-4 6 l-4 -6 Z M348 292 l4 6 l-4 6 l-4 -6 Z" fill="#ffdf8f"/>
  <g filter="url(#a-ember-glow2)">${star4(238, 232, 6, '#fff3c0', .9)}${star4(362, 222, 5, '#fff3c0', .85)}${star4(300, 188, 7, '#fff8dc', .95)}${star4(252, 322, 3.5, '#ffe0a0', .8)}${star4(350, 326, 3.5, '#ffe0a0', .8)}</g>
  <g filter="url(#a-ember-glow2)">${dots(57, 24, 262, 304, 338, 400, 0.5, 1.8, '#ffe0a0', 0.35, 0.9)}</g>
</g>

<!-- 悬链火盆 -->
<g>
  <path d="M128 20 L132 388" stroke="#0c0404" stroke-width="3" stroke-dasharray="7 6" fill="none"/>
  <path d="M114 392 C118 412 146 412 150 392 Z" fill="#1c0909"/>
  <path d="M114 392 C118 412 146 412 150 392" fill="none" stroke="#ffb24a" stroke-width="1.6" opacity=".6"/>
  <circle cx="132" cy="386" r="62" fill="url(#a-ember-halo)" opacity=".8"/>
  <path d="M122 392 C120 374 128 362 132 344 C136 360 146 372 142 392 Z" fill="url(#a-ember-flame)"/>
  <path d="M127 392 C126 382 131 374 133 364 C136 376 140 382 138 392 Z" fill="#fff3c0" opacity=".8"/>
</g>
<g transform="translate(600 0) scale(-1 1)">
  <path d="M128 20 L132 388" stroke="#0c0404" stroke-width="3" stroke-dasharray="7 6" fill="none"/>
  <path d="M114 392 C118 412 146 412 150 392 Z" fill="#1c0909"/>
  <path d="M114 392 C118 412 146 412 150 392" fill="none" stroke="#ffb24a" stroke-width="1.6" opacity=".6"/>
  <circle cx="132" cy="386" r="62" fill="url(#a-ember-halo)" opacity=".8"/>
  <path d="M122 392 C120 374 128 362 132 344 C136 360 146 372 142 392 Z" fill="url(#a-ember-flame)"/>
  <path d="M127 392 C126 382 131 374 133 364 C136 376 140 382 138 392 Z" fill="#fff3c0" opacity=".8"/>
</g>

<!-- 余烬 -->
${dots(52, 78, 30, 180, 570, 700, 0.6, 2.2, '#ffcf80', 0.22, 0.9)}
${dots(53, 22, 60, 240, 540, 660, 1.2, 2.8, '#ff9a3c', 0.3, 0.8)}
<g filter="url(#a-ember-glow2)">${dots(54, 20, 80, 210, 520, 640, 1.6, 3.2, '#ffe0a0', 0.35, 0.9)}</g>

<!-- 前景熔岩岩角 -->
<g>
  <path d="M0 744 L34 722 L62 752 L94 730 L120 762 L160 742 L186 800 L0 800 Z" fill="#070203"/>
  <path d="M0 744 L34 722 L62 752 L94 730 L120 762 L160 742" fill="none" stroke="#ff9a3c" stroke-width="1.5" opacity=".38"/>
  <path d="M40 760 L70 746 L88 766 L118 752" fill="none" stroke="#ff6a22" stroke-width="1.2" opacity=".4"/>
  <path d="M600 738 L566 716 L538 748 L506 728 L480 760 L442 740 L416 800 L600 800 Z" fill="#070203"/>
  <path d="M600 738 L566 716 L538 748 L506 728 L480 760 L442 740" fill="none" stroke="#ff9a3c" stroke-width="1.5" opacity=".38"/>
  <path d="M558 756 L528 742 L510 762 L480 748" fill="none" stroke="#ff6a22" stroke-width="1.2" opacity=".4"/>
</g>

<rect width="600" height="800" fill="url(#a-ember-vig)"/>
<rect width="600" height="800" fill="#808080" filter="url(#a-ember-grain)" opacity=".22" style="mix-blend-mode:overlay"/>
`,
};

/* ———————————————————————— 3 · 苍森低语 ———————————————————————— */

const verdant = {
  id: 'verdant',
  name: '苍森低语',
  en: 'VERDANT WHISPER',
  mood: '古林 / 灵鹿 / 秘境',
  body: `
<defs>
  <linearGradient id="a-verdant-bg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#04120c"/><stop offset=".35" stop-color="#071f16"/><stop offset=".62" stop-color="#0c3324"/><stop offset=".82" stop-color="#0a271b"/><stop offset="1" stop-color="#03100a"/>
  </linearGradient>
  <radialGradient id="a-verdant-light" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#f4f8c4" stop-opacity=".6"/><stop offset=".35" stop-color="#b8e49a" stop-opacity=".32"/><stop offset=".72" stop-color="#5fae74" stop-opacity=".12"/><stop offset="1" stop-color="#5fae74" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="a-verdant-shaft" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f6fbc8" stop-opacity=".6"/><stop offset=".55" stop-color="#e2f2a8" stop-opacity=".22"/><stop offset="1" stop-color="#d8ee9a" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="a-verdant-bark" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#08150f"/><stop offset=".45" stop-color="#1e3d2b"/><stop offset=".75" stop-color="#12291d"/><stop offset="1" stop-color="#050f0a"/>
  </linearGradient>
  <linearGradient id="a-verdant-bark2" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#244a34"/><stop offset=".55" stop-color="#10291d"/><stop offset="1" stop-color="#06130d"/>
  </linearGradient>
  <linearGradient id="a-verdant-stone" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#2a4536"/><stop offset=".45" stop-color="#15291f"/><stop offset="1" stop-color="#08140f"/>
  </linearGradient>
  <linearGradient id="a-verdant-stag" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fffef0"/><stop offset=".45" stop-color="#fff0b8"/><stop offset="1" stop-color="#cfe08f"/>
  </linearGradient>
  <radialGradient id="a-verdant-stagglow" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#fff8d0" stop-opacity=".8"/><stop offset=".4" stop-color="#d8f0a0" stop-opacity=".36"/><stop offset="1" stop-color="#d8f0a0" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="a-verdant-vig" cx=".5" cy=".46" r=".76">
    <stop offset=".42" stop-color="#020a06" stop-opacity="0"/><stop offset=".78" stop-color="#020a06" stop-opacity=".42"/><stop offset="1" stop-color="#010604" stop-opacity=".9"/>
  </radialGradient>
  <filter id="a-verdant-soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="26"/></filter>
  <filter id="a-verdant-mist" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="a-verdant-glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="a-verdant-glow2" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3.5"/></filter>
  <filter id="a-verdant-grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".86" numOctaves="2" seed="21" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/>
  </filter>
</defs>

<rect width="600" height="800" fill="url(#a-verdant-bg)"/>
<ellipse cx="300" cy="405" rx="258" ry="292" fill="url(#a-verdant-light)" opacity=".95"/>

<!-- 远景林影 -->
<g filter="url(#a-verdant-mist)" fill="#0b2a1e" opacity=".85">
  <path d="M96 612 C100 500 96 420 88 336 L104 336 C112 420 116 500 114 612 Z"/>
  <path d="M128 612 C132 520 130 460 122 388 L136 388 C144 460 146 520 142 612 Z"/>
  <path d="M456 612 C452 500 454 420 462 338 L478 338 C470 420 466 500 470 612 Z"/>
  <path d="M498 612 C494 520 496 460 504 390 L518 390 C510 460 508 520 512 612 Z"/>
  <path d="M176 612 C174 540 176 500 168 450 L180 450 C186 500 186 540 184 612 Z"/>
  <path d="M418 612 C420 540 418 500 426 450 L438 450 C432 500 432 540 434 612 Z"/>
  <ellipse cx="138" cy="326" rx="72" ry="58"/>
  <ellipse cx="482" cy="316" rx="80" ry="62"/>
  <ellipse cx="184" cy="430" rx="42" ry="34"/>
  <ellipse cx="420" cy="430" rx="46" ry="34"/>
</g>
<g filter="url(#a-verdant-soft)" opacity=".7">
  <ellipse cx="160" cy="560" rx="150" ry="30" fill="#2c6b4c"/>
  <ellipse cx="450" cy="545" rx="150" ry="28" fill="#2c6b4c"/>
</g>

<!-- 林间光柱 -->
<g filter="url(#a-verdant-soft)">
  <path d="M318 -30 L402 -30 L420 660 L232 660 Z" fill="url(#a-verdant-shaft)" opacity=".62"/>
  <path d="M210 -30 L262 -30 L140 660 L40 660 Z" fill="url(#a-verdant-shaft)" opacity=".45"/>
  <path d="M430 -30 L462 -30 L540 660 L468 660 Z" fill="url(#a-verdant-shaft)" opacity=".38"/>
</g>

<!-- 石拱门 -->
<g>
  <path d="M186 448 C186 352 238 300 300 296 C362 300 414 352 414 448 L392 448 C392 372 352 320 300 318 C248 320 208 372 208 448 Z" fill="url(#a-verdant-stone)"/>
  <path d="M290 292 L310 292 L314 322 L286 322 Z" fill="#20382c"/>
  <path d="M208 448 C208 372 248 320 300 318 C352 320 392 372 392 448" fill="none" stroke="#a8e08a" stroke-width="2.4" opacity=".4"/>
  <path d="M186 448 C186 352 238 300 300 296 C362 300 414 352 414 448" fill="none" stroke="#8fd08a" stroke-width="1.6" opacity=".22"/>
  <!-- 石柱 -->
  <path d="M186 612 L188 442 L222 442 L222 612 Z" fill="url(#a-verdant-stone)"/>
  <path d="M378 612 L380 442 L414 442 L416 612 Z" fill="url(#a-verdant-stone)"/>
  <path d="M222 612 L222 442" stroke="#a8e08a" stroke-width="2" opacity=".3"/>
  <path d="M378 612 L378 442" stroke="#a8e08a" stroke-width="2" opacity=".3"/>
  <path d="M180 446 L186 432 L224 432 L230 446 Z" fill="#22392e"/>
  <path d="M370 446 L376 432 L414 432 L420 446 Z" fill="#22392e"/>
  <path d="M180 612 L228 612 L234 630 L174 630 Z" fill="#14261d"/>
  <path d="M372 612 L420 612 L426 630 L366 630 Z" fill="#14261d"/>
  <!-- 石缝与苔 -->
  <g fill="none" stroke="#04100b" stroke-width="1.8" opacity=".6">
    <path d="M190 480 L220 486 M188 524 L220 518 M190 566 L220 572 M380 490 L412 484 M380 536 L412 542 M382 578 L414 572 M236 360 L252 372 M330 312 L344 326"/>
  </g>
  <g opacity=".85">
    <ellipse cx="202" cy="438" rx="20" ry="7" fill="#2f6b45"/>
    <ellipse cx="398" cy="438" rx="22" ry="7" fill="#2f6b45"/>
    <ellipse cx="244" cy="332" rx="24" ry="8" fill="#2f6b45" transform="rotate(-32 244 332)"/>
    <ellipse cx="356" cy="330" rx="24" ry="8" fill="#2f6b45" transform="rotate(32 356 330)"/>
    <ellipse cx="300" cy="300" rx="28" ry="7" fill="#3a7a4f"/>
    <ellipse cx="196" cy="624" rx="24" ry="9" fill="#27583c"/>
    <ellipse cx="404" cy="624" rx="24" ry="9" fill="#27583c"/>
  </g>
  ${leaves(74, 22, 206, 436, 16, 6, ['#3f8a52', '#5fae62', '#2a6a3f'], .5, .9, 5, 11)}
  ${leaves(75, 22, 394, 436, 16, 6, ['#3f8a52', '#5fae62', '#2a6a3f'], .5, .9, 5, 11)}
  ${leaves(76, 20, 300, 302, 26, 6, ['#3f8a52', '#6fbe6a', '#2a6a3f'], .5, .9, 5, 11)}
  <!-- 符文 -->
  <g fill="none" stroke="#9ff2c0" stroke-width="1.9" stroke-linecap="round" opacity=".7" filter="url(#a-verdant-glow2)">
    <path d="M200 474 l8 7 l-8 7 M198 494 l12 0 M204 488 l0 14"/>
    <path d="M200 526 l8 -7 l8 7 M200 526 l0 14 M208 540 l8 -6"/>
    <path d="M400 480 l-8 7 l8 7 M402 500 l-12 0 M396 494 l0 14"/>
    <path d="M400 532 l-8 -7 l-8 7 M400 532 l0 14 M392 546 l-8 -6"/>
  </g>
  <!-- 垂藤 -->
  <g fill="none" stroke="#1d4a32" stroke-width="2" opacity=".85">
    <path d="M238 336 C236 366 244 392 238 424"/>
    <path d="M262 318 C260 350 268 376 262 404"/>
    <path d="M338 316 C340 348 332 372 338 398"/>
    <path d="M362 330 C364 360 356 386 362 414"/>
  </g>
  ${leaves(77, 10, 238, 396, 6, 24, ['#3a8a52', '#5fae62', '#2f7a4f'], .55, .95, 4, 9)}
  ${leaves(78, 10, 262, 380, 6, 22, ['#3a8a52', '#5fae62', '#2f7a4f'], .55, .95, 4, 9)}
  ${leaves(79, 10, 338, 372, 6, 22, ['#3a8a52', '#5fae62', '#2f7a4f'], .55, .95, 4, 9)}
  ${leaves(80, 10, 362, 390, 6, 22, ['#3a8a52', '#5fae62', '#2f7a4f'], .55, .95, 4, 9)}
</g>

<!-- 拱内暗部（衬托灵鹿与鹿角） -->
<ellipse cx="302" cy="450" rx="100" ry="158" fill="#041d14" opacity=".66" filter="url(#a-verdant-mist)"/>
<ellipse cx="300" cy="468" rx="128" ry="128" fill="url(#a-verdant-stagglow)" opacity=".55"/>

<!-- 石阶 -->
<g>
  <path d="M232 594 L368 594 L378 612 L222 612 Z" fill="#243d30"/>
  <path d="M210 612 L390 612 L402 632 L198 632 Z" fill="#172b21"/>
  <path d="M232 594 L368 594" stroke="#b8e89a" stroke-width="2.2" opacity=".45"/>
  <path d="M210 612 L390 612" stroke="#b8e89a" stroke-width="1.6" opacity=".28"/>
  <path d="M240 600 L236 608 M352 600 L356 608 M228 618 L224 628 M374 618 L378 628" stroke="#04100b" stroke-width="1.6" opacity=".5"/>
  <ellipse cx="236" cy="596" rx="12" ry="4" fill="#3a7a4f" opacity=".7"/>
  <ellipse cx="362" cy="597" rx="10" ry="3.5" fill="#3a7a4f" opacity=".7"/>
</g>

<!-- 灵鹿 -->
<g>
  <ellipse cx="302" cy="512" rx="124" ry="112" fill="url(#a-verdant-stagglow)" opacity=".95"/>
  <ellipse cx="300" cy="597" rx="92" ry="12" fill="#e9ffc0" opacity=".3" filter="url(#a-verdant-glow)"/>
  <g fill="none" stroke-linecap="round">
    <path d="M296 534 L291 562 L287 594" stroke="#f6ecc0" stroke-width="7"/>
    <path d="M285 534 L278 566 L273 594" stroke="#fff3c8" stroke-width="7.5"/>
    <path d="M334 534 L340 566 L337 594" stroke="#e2d79e" stroke-width="7"/>
    <path d="M344 530 L350 562 L348 594" stroke="#d8cd96" stroke-width="7"/>
  </g>
  <g fill="#6a5526">
    <ellipse cx="287" cy="596" rx="5" ry="3.2"/><ellipse cx="273" cy="596" rx="5" ry="3.2"/><ellipse cx="337" cy="597" rx="5" ry="3.2"/><ellipse cx="348" cy="597" rx="5" ry="3.2"/>
  </g>
  <path d="M346 508 C356 502 364 512 360 526 C354 520 348 518 344 516 Z" fill="#fff0c0"/>
  <path d="M274 514 C286 498 320 494 340 502 C354 508 358 524 350 534 C336 544 306 546 288 536 C278 530 272 522 274 514 Z" fill="url(#a-verdant-stag)"/>
  <path d="M282 534 C298 542 326 542 344 534" fill="none" stroke="#c8d48e" stroke-width="1.4" opacity=".5"/>
  <path d="M284 514 C276 502 268 488 262 474 L284 462 C294 476 300 492 300 508 Z" fill="url(#a-verdant-stag)"/>
  <path d="M270 468 C262 458 252 454 242 458 C234 462 232 470 236 476 C240 484 250 488 260 486 C268 484 274 478 274 472 Z" fill="#fff7d6"/>
  <path d="M267 461 L276 443 L283 459 Z" fill="#fff0c0"/>
  <path d="M240 487 C250 491 262 487 272 479" fill="none" stroke="#c8b878" stroke-width="1.2" opacity=".5"/>
  <path d="M250 490 C242 496 236 492 232 484" fill="none" stroke="#ffe9b0" stroke-width="2" opacity=".5"/>
  <circle cx="248" cy="471" r="2" fill="#3a2a16"/><circle cx="237" cy="476" r="1.6" fill="#3a2a16"/>
  <!-- 鹿角：柔光底 + 清晰金线 -->
  <g fill="none" stroke="#ffc85a" stroke-linecap="round" opacity=".55" filter="url(#a-verdant-glow2)">
    <path d="M258 462 C246 444 232 430 212 420" stroke-width="9"/>
    <path d="M248 447 C241 433 241 420 243 405" stroke-width="7"/>
    <path d="M235 433 C224 424 212 419 198 418" stroke-width="7"/>
    <path d="M224 422 C219 410 221 400 225 389" stroke-width="6"/>
    <path d="M260 460 C270 440 288 426 310 420" stroke-width="9"/>
    <path d="M274 438 C278 423 282 410 282 397" stroke-width="7"/>
    <path d="M288 428 C298 420 310 416 326 414" stroke-width="7"/>
    <path d="M300 424 C306 412 308 401 308 389" stroke-width="6"/>
    <path d="M262 456 C260 440 267 423 277 407" stroke-width="6"/>
    <path d="M310 418 C318 408 321 398 320 388" stroke-width="6"/>
  </g>
  <g fill="none" stroke="#ffe6a0" stroke-linecap="round">
    <path d="M258 462 C246 444 232 430 212 420" stroke-width="4.8"/>
    <path d="M248 447 C241 433 241 420 243 405" stroke-width="3.4"/>
    <path d="M235 433 C224 424 212 419 198 418" stroke-width="3.4"/>
    <path d="M224 422 C219 410 221 400 225 389" stroke-width="3"/>
    <path d="M260 460 C270 440 288 426 310 420" stroke-width="4.8"/>
    <path d="M274 438 C278 423 282 410 282 397" stroke-width="3.4"/>
    <path d="M288 428 C298 420 310 416 326 414" stroke-width="3.4"/>
    <path d="M300 424 C306 412 308 401 308 389" stroke-width="3"/>
    <path d="M262 456 C260 440 267 423 277 407" stroke-width="3"/>
    <path d="M310 418 C318 408 321 398 320 388" stroke-width="3"/>
  </g>
  <circle cx="262" cy="400" r="15" fill="#fff6c8" opacity=".4" filter="url(#a-verdant-glow)"/>
  <g filter="url(#a-verdant-glow2)">${star4(262, 400, 7.5, '#fffbe0', .95)}${star4(232, 444, 3.5, '#fff3b8', .8)}${star4(302, 428, 3.5, '#fff3b8', .8)}</g>
  <path d="M268 590 C246 570 238 548 250 526" fill="none" stroke="#fff3b8" stroke-width="2" opacity=".35" filter="url(#a-verdant-glow2)"/>
  <path d="M322 500 C338 482 356 472 374 468" fill="none" stroke="#fff3b8" stroke-width="2" opacity=".32" filter="url(#a-verdant-glow2)"/>
  ${petals(63, 8, 220, 420, 336, 570, 2.5, 5, ['#d8ffb0', '#fff0b8', '#a8e88a'], 0.4, 0.8)}
</g>

<!-- 巨树与枝叶（左右合抱） -->
<g>
  <path d="M-20 820 L-20 300 C8 250 44 210 62 150 C72 110 70 70 58 30 L104 20 C120 80 126 150 118 220 C112 280 118 340 112 400 C104 470 90 530 96 600 C102 660 126 710 150 760 L176 820 Z" fill="url(#a-verdant-bark)"/>
  <path d="M92 250 C150 190 220 150 300 140 C350 134 400 140 450 160 C400 162 350 172 300 190 C230 216 170 270 130 330 Z" fill="url(#a-verdant-bark2)"/>
  <path d="M-20 300 C8 250 44 210 62 150 C72 110 70 70 58 30" fill="none" stroke="#6fbf7a" stroke-width="2.4" opacity=".4"/>
  <path d="M62 150 C70 110 70 70 58 30" fill="none" stroke="#9fe08a" stroke-width="1.4" opacity=".5"/>
  <path d="M100 196 C152 158 216 132 288 124" fill="none" stroke="#7fcf7a" stroke-width="2.2" opacity=".4"/>
  <path d="M96 600 C102 660 126 710 150 760" fill="none" stroke="#6fbf7a" stroke-width="2" opacity=".24"/>
  <path d="M30 420 C34 360 44 300 66 250 M50 480 C56 430 62 390 76 350" fill="none" stroke="#08150f" stroke-width="3" opacity=".7"/>
</g>
<g transform="translate(600 0) scale(-1 1)">
  <path d="M-20 820 L-20 300 C8 250 44 210 62 150 C72 110 70 70 58 30 L104 20 C120 80 126 150 118 220 C112 280 118 340 112 400 C104 470 90 530 96 600 C102 660 126 710 150 760 L176 820 Z" fill="url(#a-verdant-bark)"/>
  <path d="M92 250 C150 190 220 150 300 140 C350 134 400 140 450 160 C400 162 350 172 300 190 C230 216 170 270 130 330 Z" fill="url(#a-verdant-bark2)"/>
  <path d="M-20 300 C8 250 44 210 62 150 C72 110 70 70 58 30" fill="none" stroke="#6fbf7a" stroke-width="2.4" opacity=".4"/>
  <path d="M62 150 C70 110 70 70 58 30" fill="none" stroke="#9fe08a" stroke-width="1.4" opacity=".5"/>
  <path d="M100 196 C152 158 216 132 288 124" fill="none" stroke="#7fcf7a" stroke-width="2.2" opacity=".4"/>
  <path d="M30 420 C34 360 44 300 66 250 M50 480 C56 430 62 390 76 350" fill="none" stroke="#08150f" stroke-width="3" opacity=".7"/>
</g>

<!-- 树冠 -->
<g>
  <ellipse cx="50" cy="76" rx="130" ry="96" fill="#05140e"/>
  <ellipse cx="178" cy="52" rx="112" ry="74" fill="#06170f"/>
  <ellipse cx="300" cy="40" rx="124" ry="64" fill="#04120c"/>
  <ellipse cx="430" cy="58" rx="122" ry="82" fill="#06170f"/>
  <ellipse cx="558" cy="86" rx="112" ry="102" fill="#05140e"/>
  <ellipse cx="118" cy="176" rx="64" ry="48" fill="#071a12"/>
  <ellipse cx="486" cy="170" rx="66" ry="50" fill="#071a12"/>
  <ellipse cx="232" cy="128" rx="56" ry="42" fill="#0a2417"/>
  <ellipse cx="372" cy="122" rx="58" ry="42" fill="#0a2417"/>
  ${leaves(71, 46, 70, 120, 100, 62, ['#0d2a1c', '#103322', '#0a2318', '#163d27'], 0.55, 0.95, 9, 20)}
  ${leaves(72, 46, 530, 120, 100, 62, ['#0d2a1c', '#103322', '#0a2318', '#163d27'], 0.55, 0.95, 9, 20)}
  ${leaves(73, 44, 300, 66, 150, 40, ['#0d2a1c', '#103322', '#0a2318', '#163d27'], 0.55, 0.95, 8, 18)}
  ${leaves(74, 30, 176, 134, 60, 26, ['#1d4a31', '#2a6a3f', '#3a8a52', '#5fae62'], 0.5, 0.9, 6, 13)}
  ${leaves(75, 30, 424, 140, 60, 26, ['#1d4a31', '#2a6a3f', '#3a8a52', '#5fae62'], 0.5, 0.9, 6, 13)}
  ${leaves(76, 16, 300, 132, 70, 18, ['#1d4a31', '#2a6a3f', '#3a8a52', '#5fae62'], 0.42, 0.8, 6, 12)}
</g>

<!-- 垂藤 -->
<g fill="none" stroke="#1d4a32" stroke-width="2" opacity=".8">
  <path d="M206 206 C204 244 212 276 206 316"/>
  <path d="M256 180 C254 218 262 250 256 288"/>
  <path d="M346 168 C348 206 340 238 346 274"/>
  <path d="M402 184 C400 220 408 250 402 282"/>
  <path d="M300 148 C298 180 304 204 300 232"/>
</g>
${leaves(81, 12, 206, 294, 6, 26, ['#3a8a52', '#5fae62', '#2f7a4f'], .55, .95, 5, 10)}
${leaves(82, 12, 256, 266, 6, 24, ['#3a8a52', '#5fae62', '#2f7a4f'], .55, .95, 5, 10)}
${leaves(83, 12, 346, 252, 6, 24, ['#3a8a52', '#5fae62', '#2f7a4f'], .55, .95, 5, 10)}
${leaves(84, 12, 402, 260, 6, 24, ['#3a8a52', '#5fae62', '#2f7a4f'], .55, .95, 5, 10)}

<!-- 地面与前景 -->
<path d="M0 712 C60 686 130 712 200 698 C270 684 330 704 400 698 C470 692 540 712 600 692 L600 800 L0 800 Z" fill="#04130d"/>
<path d="M0 712 C60 686 130 712 200 698 C270 684 330 704 400 698 C470 692 540 712 600 692" fill="none" stroke="#2f7a4f" stroke-width="2" opacity=".35"/>
<path d="M0 636 C28 610 62 616 84 638 C102 656 110 678 114 704 L0 704 Z" fill="#06170f"/>
<path d="M0 636 C28 610 62 616 84 638" fill="none" stroke="#3f8a52" stroke-width="2.2" opacity=".5"/>
<path d="M600 628 C568 604 534 614 514 638 C496 660 488 682 484 704 L600 704 Z" fill="#06170f"/>
<path d="M600 628 C568 604 534 614 514 638" fill="none" stroke="#3f8a52" stroke-width="2.2" opacity=".5"/>
${leaves(85, 30, 70, 670, 80, 30, ['#0c2a1c', '#123b26', '#1d5236', '#2a6a3f'], .6, .95, 9, 22)}
${leaves(86, 30, 536, 670, 80, 30, ['#0c2a1c', '#123b26', '#1d5236', '#2a6a3f'], .6, .95, 9, 22)}
${leaves(87, 20, 250, 676, 80, 24, ['#0c2a1c', '#123b26', '#1d5236'], .55, .9, 8, 18)}
${leaves(88, 20, 360, 690, 80, 24, ['#0c2a1c', '#123b26', '#1d5236'], .55, .9, 8, 18)}
${grass(5, 26, 16, 664, 96, 66, '#0c2e1f', .9)}
${grass(6, 26, 492, 660, 96, 70, '#0c2e1f', .9)}
${grass(7, 20, 150, 630, 70, 42, '#123b26', .8)}
${grass(8, 20, 390, 630, 70, 42, '#123b26', .8)}
<!-- 萤菇 -->
<g>
  <circle cx="150" cy="606" r="22" fill="#9ff2d0" opacity=".28" filter="url(#a-verdant-glow)"/>
  <path d="M150 616 L150 604" stroke="#d8e8b8" stroke-width="3" stroke-linecap="round"/>
  <path d="M141 604 C142 596 158 596 159 604 Z" fill="#9ff2d0"/>
  <path d="M164 620 L164 612" stroke="#d8e8b8" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M158 612 C159 606 169 606 170 612 Z" fill="#bff6dc"/>
  <circle cx="440" cy="607" r="22" fill="#ffe08a" opacity=".25" filter="url(#a-verdant-glow)"/>
  <path d="M440 617 L440 605" stroke="#e8e0b8" stroke-width="3" stroke-linecap="round"/>
  <path d="M431 605 C432 597 448 597 449 605 Z" fill="#ffe08a"/>
  <path d="M455 620 L455 612" stroke="#e8e0b8" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M449 612 C450 606 460 606 461 612 Z" fill="#fff0b8"/>
</g>
<!-- 流萤与飞叶 -->
<g filter="url(#a-verdant-glow2)">${dots(61, 34, 70, 420, 530, 700, 0.9, 2.4, '#e9ffa0', 0.35, 0.95)}</g>
${dots(62, 26, 90, 440, 510, 700, 0.6, 1.6, '#fff8c8', 0.25, 0.8)}
${petals(64, 16, 80, 280, 520, 640, 3, 7, ['#8fdc8a', '#c8f09a', '#5fae62', '#e9ffb0'], 0.35, 0.75)}

<rect width="600" height="800" fill="url(#a-verdant-vig)"/>
<rect width="600" height="800" fill="#808080" filter="url(#a-verdant-grain)" opacity=".2" style="mix-blend-mode:overlay"/>
`,
};

/* ———————————————————————— 4 · 潮汐挽歌 ———————————————————————— */

const tide = {
  id: 'tide',
  name: '潮汐挽歌',
  en: 'TIDAL ELEGY',
  mood: '月夜 / 巨浪 / 鲸歌',
  body: `
<defs>
  <linearGradient id="a-tide-sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#020b15"/><stop offset=".32" stop-color="#06202f"/><stop offset=".58" stop-color="#0a3448"/><stop offset=".82" stop-color="#15566a"/><stop offset="1" stop-color="#06161f"/>
  </linearGradient>
  <linearGradient id="a-tide-sea" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#11516a"/><stop offset=".35" stop-color="#0b3a4e"/><stop offset="1" stop-color="#041622"/>
  </linearGradient>
  <linearGradient id="a-tide-wave" x1=".2" y1="0" x2=".6" y2="1">
    <stop offset="0" stop-color="#2f9caa" stop-opacity=".96"/><stop offset=".45" stop-color="#12687c" stop-opacity=".97"/><stop offset="1" stop-color="#062c3a"/>
  </linearGradient>
  <linearGradient id="a-tide-wave2" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#49b8bc" stop-opacity=".8"/><stop offset="1" stop-color="#0b4052" stop-opacity=".9"/>
  </linearGradient>
  <linearGradient id="a-tide-whale" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1e5066"/><stop offset=".45" stop-color="#0d2c40"/><stop offset="1" stop-color="#04131e"/>
  </linearGradient>
  <radialGradient id="a-tide-moon" cx=".4" cy=".36" r=".78">
    <stop offset="0" stop-color="#fffef4"/><stop offset=".5" stop-color="#fff2c8"/><stop offset=".82" stop-color="#f2ce86"/><stop offset="1" stop-color="#b88a4e"/>
  </radialGradient>
  <radialGradient id="a-tide-moonglow" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#fff2c0" stop-opacity=".65"/><stop offset=".35" stop-color="#bfe8e0" stop-opacity=".26"/><stop offset="1" stop-color="#bfe8e0" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="a-tide-sail" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f2f0d8"/><stop offset="1" stop-color="#9bb4ac"/>
  </linearGradient>
  <radialGradient id="a-tide-vig" cx=".5" cy=".46" r=".78">
    <stop offset=".4" stop-color="#01080e" stop-opacity="0"/><stop offset=".76" stop-color="#01080e" stop-opacity=".42"/><stop offset="1" stop-color="#01060a" stop-opacity=".92"/>
  </radialGradient>
  <linearGradient id="a-tide-warm" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffcf80" stop-opacity=".8"/><stop offset="1" stop-color="#ffcf80" stop-opacity="0"/>
  </linearGradient>
  <filter id="a-tide-soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="24"/></filter>
  <filter id="a-tide-mist" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="a-tide-glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="a-tide-glow2" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3.5"/></filter>
  <filter id="a-tide-grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="31" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/>
  </filter>
  <clipPath id="a-tide-waveclip">
    <path d="M-20 690 L-20 560 C0 505 18 462 42 428 C70 388 104 360 146 344 C184 330 220 332 246 348 C260 357 270 374 272 392 C274 410 266 426 250 436 C232 446 210 442 194 432 C178 446 168 470 166 498 C164 530 158 566 144 598 C126 640 86 668 34 686 L-20 700 Z"/>
  </clipPath>
</defs>

<rect width="600" height="800" fill="url(#a-tide-sky)"/>
${dots(91, 120, 6, 6, 594, 430, 0.45, 1.9, '#e6f4ff', 0.2, 0.9)}
${dots(92, 22, 20, 20, 580, 380, 0.6, 1.6, '#fff0c8', 0.3, 0.85)}
<g filter="url(#a-tide-glow2)">${star4(96, 140, 7, '#ffffff', 0.9)}${star4(498, 96, 8, '#fff4d0', 0.9)}${star4(530, 214, 5, '#fff4d0', 0.8)}${star4(160, 250, 4, '#e6f4ff', 0.7)}${star4(72, 370, 5, '#e6f4ff', 0.7)}</g>

<!-- 月亮 -->
<circle cx="300" cy="286" r="176" fill="url(#a-tide-moonglow)" opacity=".95"/>
<circle cx="300" cy="286" r="60" fill="url(#a-tide-moon)"/>
<g fill="#d2b47a" opacity=".32">
  <circle cx="282" cy="272" r="8"/><circle cx="314" cy="266" r="5"/><circle cx="322" cy="294" r="9"/><circle cx="290" cy="302" r="6"/><circle cx="306" cy="314" r="4"/><circle cx="270" cy="292" r="4"/>
</g>
<circle cx="300" cy="286" r="60" fill="none" stroke="#fff8dc" stroke-width="1.4" opacity=".45"/>
<circle cx="300" cy="286" r="74" fill="none" stroke="#ffeebc" stroke-width="1" opacity=".3" stroke-dasharray="2 6"/>

<!-- 云与飞鸟 -->
<g filter="url(#a-tide-mist)" opacity=".75">
  <ellipse cx="130" cy="336" rx="150" ry="20" fill="#0d3a4c"/>
  <ellipse cx="480" cy="310" rx="140" ry="18" fill="#0d3a4c"/>
  <ellipse cx="300" cy="356" rx="180" ry="14" fill="#0a2c3c"/>
  <ellipse cx="400" cy="250" rx="90" ry="12" fill="#2a6a78" opacity=".5"/>
</g>
<g fill="none" stroke="#051c28" stroke-width="2" stroke-linecap="round" opacity=".85">
  <path d="M388 250 q5 -6 10 -1 q5 -5 10 1"/><path d="M404 236 q4 -5 8 -1 q4 -4 8 1"/><path d="M370 232 q4 -5 8 -1 q4 -4 8 1"/><path d="M420 220 q3 -4 6 -1 q3 -3 6 1"/>
</g>

<!-- 远处海面与雾 -->
<ellipse cx="300" cy="470" rx="330" ry="22" fill="#6fd0c8" opacity=".2" filter="url(#a-tide-soft)"/>
<path d="M0 464 C80 456 160 468 240 462 C320 456 400 468 480 462 C540 458 580 464 600 460 L600 640 L0 640 Z" fill="url(#a-tide-sea)"/>

<!-- 月光倒影 -->
<g fill="none" stroke="#ffe9b0" stroke-linecap="round">
  <path d="M286 474 C294 471 306 477 314 474" stroke-width="3.4" opacity=".62"/>
  <path d="M272 486 C284 483 294 488 308 485" stroke-width="3" opacity=".5"/>
  <path d="M290 494 C300 491 312 496 326 493" stroke-width="3.2" opacity=".52"/>
  <path d="M262 506 C276 502 288 508 302 505" stroke-width="3.6" opacity=".44"/>
  <path d="M300 512 C312 508 328 514 344 510" stroke-width="3.4" opacity=".42"/>
  <path d="M250 524 C268 520 286 526 304 523" stroke-width="3.8" opacity=".38"/>
  <path d="M296 532 C314 528 334 534 352 530" stroke-width="3.6" opacity=".36"/>
  <path d="M240 544 C262 540 286 546 310 543" stroke-width="4" opacity=".32"/>
  <path d="M300 552 C322 548 346 554 368 550" stroke-width="4" opacity=".3"/>
  <path d="M228 566 C256 561 286 568 314 565" stroke-width="4.4" opacity=".26"/>
  <path d="M306 576 C332 572 360 578 388 574" stroke-width="4.4" opacity=".24"/>
  <path d="M214 590 C246 585 282 592 314 589" stroke-width="5" opacity=".2"/>
  <path d="M318 600 C350 596 382 602 410 598" stroke-width="5" opacity=".18"/>
  <path d="M200 614 C238 608 280 616 318 612" stroke-width="5" opacity=".15"/>
</g>
<g fill="none" stroke="#bfeee8" stroke-linecap="round" opacity=".3">
  <path d="M40 486 C80 480 120 488 160 484" stroke-width="1.6"/>
  <path d="M360 494 C400 488 440 496 480 492" stroke-width="1.6"/>
  <path d="M80 512 C120 506 160 514 200 510" stroke-width="1.4"/>
  <path d="M420 520 C460 514 500 522 540 518" stroke-width="1.4"/>
  <path d="M330 540 C360 534 390 542 420 538" stroke-width="1.4"/>
</g>

<!-- 巨浪 -->
<g>
  <path d="M-20 690 L-20 560 C0 505 18 462 42 428 C70 388 104 360 146 344 C184 330 220 332 246 348 C260 357 270 374 272 392 C274 410 266 426 250 436 C232 446 210 442 194 432 C178 446 168 470 166 498 C164 530 158 566 144 598 C126 640 86 668 34 686 L-20 700 Z" fill="url(#a-tide-wave)"/>
  <g clip-path="url(#a-tide-waveclip)" fill="none" stroke-linecap="round">
    <path d="M24 590 C34 520 54 464 92 416" stroke="#8ff0e6" stroke-width="3.2" opacity=".34"/>
    <path d="M72 630 C82 566 100 508 132 464" stroke="#8ff0e6" stroke-width="2.6" opacity=".3"/>
    <path d="M118 654 C126 600 136 556 152 518" stroke="#8ff0e6" stroke-width="2.2" opacity=".25"/>
    <path d="M-10 560 C22 512 44 476 76 444" stroke="#0a3644" stroke-width="14" opacity=".4"/>
    <path d="M-10 640 C40 620 80 598 112 566" stroke="#0a3644" stroke-width="20" opacity=".35"/>
    <path d="M108 402 C132 378 162 360 198 352" stroke="#bff8ec" stroke-width="6" opacity=".25"/>
    <path d="M56 462 C74 440 96 422 122 410" stroke="#bff8ec" stroke-width="4" opacity=".22"/>
    <path d="M150 470 C166 486 176 506 180 530" stroke="#8ff0e6" stroke-width="2" opacity=".25"/>
  </g>
  <!-- 浪脊亮部 -->
  <path d="M146 344 C184 330 220 332 246 348 C260 357 270 374 272 392 C274 410 266 426 250 436 C264 414 260 390 242 374 C222 356 190 350 164 360 C150 366 138 378 130 392 C130 376 136 358 146 344 Z" fill="#5fd0d4" opacity=".42"/>
  <!-- 卷起的浪唇与暗腔 -->
  <path d="M250 436 C232 446 210 442 194 432 C178 446 168 470 166 498 C164 530 158 566 144 598 C158 570 170 536 176 500 C180 470 196 448 218 440 C230 436 242 436 250 436 Z" fill="#03202b" opacity=".62"/>
  <path d="M270 400 C268 414 258 426 244 434 C232 440 220 440 210 436" fill="none" stroke="#bff8ec" stroke-width="3" opacity=".55" stroke-linecap="round"/>
  <!-- 浪尖白沫 -->
  <path d="M100 376 C112 356 132 344 152 336 C178 326 206 324 232 330 C250 334 264 344 274 358 C282 370 288 386 288 402 C288 414 282 426 272 436" fill="none" stroke="#e8fff8" stroke-width="6.5" opacity=".8" filter="url(#a-tide-glow2)" stroke-linecap="round"/>
  <path d="M98 384 C108 366 124 352 144 342 C170 330 200 326 228 332 C244 336 258 344 268 356" fill="none" stroke="#ffffff" stroke-width="2.4" opacity=".65" stroke-linecap="round"/>
  <g fill="#f2fffb">
    <circle cx="104" cy="370" r="2.6" opacity=".9"/><circle cx="116" cy="360" r="2.2" opacity=".85"/><circle cx="128" cy="350" r="3.4" opacity=".9"/><circle cx="142" cy="342" r="2.4" opacity=".85"/><circle cx="156" cy="337" r="4.2" opacity=".92"/><circle cx="172" cy="332" r="3" opacity=".88"/><circle cx="188" cy="329" r="4.6" opacity=".92"/><circle cx="204" cy="328" r="3" opacity=".88"/><circle cx="220" cy="331" r="4.4" opacity=".9"/><circle cx="236" cy="338" r="3" opacity=".85"/><circle cx="250" cy="348" r="4" opacity=".9"/><circle cx="262" cy="362" r="2.8" opacity=".85"/><circle cx="270" cy="378" r="3.8" opacity=".88"/><circle cx="274" cy="394" r="2.6" opacity=".8"/><circle cx="270" cy="410" r="3.2" opacity=".8"/><circle cx="262" cy="424" r="2.4" opacity=".75"/><circle cx="250" cy="434" r="2.8" opacity=".75"/><circle cx="236" cy="440" r="2.2" opacity=".7"/><circle cx="220" cy="441" r="2.6" opacity=".65"/>
  </g>
  <g fill="#e8fff8" opacity=".72">
    <circle cx="128" cy="360" r="1.8"/><circle cx="146" cy="350" r="1.6"/><circle cx="164" cy="342" r="2"/><circle cx="182" cy="338" r="1.6"/><circle cx="200" cy="337" r="1.8"/><circle cx="238" cy="350" r="1.6"/><circle cx="256" cy="368" r="1.8"/><circle cx="266" cy="388" r="1.5"/>
  </g>
</g>
<!-- 浪尖飞沫 -->
<g filter="url(#a-tide-glow2)" opacity=".85">${dots(96, 20, 244, 328, 324, 434, 0.7, 2.4, '#e8fff8', 0.3, 0.85)}</g>
<g filter="url(#a-tide-glow)" opacity=".2"><ellipse cx="286" cy="400" rx="38" ry="28" fill="#bff8ec"/></g>

<!-- 帆船 -->
<g>
  <ellipse cx="286" cy="566" rx="36" ry="7" fill="#021018" opacity=".7"/>
  <path d="M254 541 C264 556 300 558 316 543 L311 559 C296 568 272 566 260 559 Z" fill="#031019"/>
  <path d="M254 541 C264 556 300 558 316 543" fill="none" stroke="#9fe0dc" stroke-width="1.6" opacity=".55"/>
  <path d="M288 546 L288 480" stroke="#031019" stroke-width="2.8"/>
  <path d="M292 486 C312 498 322 520 318 542 L293 546 Z" fill="url(#a-tide-sail)" opacity=".92"/>
  <path d="M284 496 C272 510 267 527 268 545 L284 547 Z" fill="url(#a-tide-sail)" opacity=".72"/>
  <path d="M292 490 L308 506 M292 506 L314 522 M292 520 L318 534" stroke="#031019" stroke-width="1" opacity=".3"/>
  <path d="M288 480 L304 474 L288 487 Z" fill="#ffcf80" opacity=".7"/>
  <path d="M288 480 L288 470" stroke="#031019" stroke-width="2"/>
  <circle cx="260" cy="540" r="10" fill="#ffcf80" opacity=".4" filter="url(#a-tide-glow)"/>
  <circle cx="260" cy="540" r="2.6" fill="#ffe0a0"/>
  <path d="M266 550 L266 568" stroke="#ffcf80" stroke-width="2" opacity=".22" stroke-dasharray="2 3"/>
</g>


<!-- 巨鲸 -->
<g>
  <ellipse cx="430" cy="520" rx="130" ry="50" fill="#7fe8e0" opacity=".12" filter="url(#a-tide-soft)"/>
  <path d="M344 538 C340 520 346 496 360 478 C380 452 414 442 444 450 C466 456 484 470 500 484 C512 490 524 490 532 480 C538 470 542 456 552 442 C557 438 560 444 558 452 C554 468 552 482 554 496 C548 506 536 510 520 510 C500 512 480 506 462 501 C438 495 414 500 396 516 C380 531 358 541 344 538 Z" fill="url(#a-tide-whale)"/>
  <path d="M532 480 C540 494 546 506 554 514 C542 514 530 508 520 498 Z" fill="#0a2434"/>
  <path d="M420 452 C428 438 440 432 448 434 C444 440 442 448 444 456 Z" fill="#0d2c40"/>
  <path d="M380 514 C366 532 350 550 334 562 C348 564 368 552 386 534 C392 526 390 518 384 512 Z" fill="#0d2c40"/>
  <path d="M352 484 C374 460 404 448 436 448 C460 448 482 458 500 474" fill="none" stroke="#8ff0e6" stroke-width="2.4" opacity=".6" filter="url(#a-tide-glow2)"/>
  <path d="M360 530 C388 540 418 534 446 526 M372 536 C396 544 420 540 444 534" fill="none" stroke="#5a9aa8" stroke-width="1.3" opacity=".5"/>
  <path d="M344 522 C354 514 368 510 380 512" fill="none" stroke="#8ff0e6" stroke-width="1.6" opacity=".45"/>
  <circle cx="360" cy="500" r="8" fill="#bff8f0" opacity=".25" filter="url(#a-tide-glow2)"/>
  <circle cx="360" cy="500" r="2.4" fill="#e8fff8"/>
  <g fill="#9ff2e6" opacity=".8">
    <circle cx="392" cy="480" r="1.8"/><circle cx="414" cy="470" r="1.6"/><circle cx="438" cy="468" r="1.9"/><circle cx="462" cy="474" r="1.5"/><circle cx="482" cy="486" r="1.8"/><circle cx="500" cy="494" r="1.4"/><circle cx="404" cy="494" r="1.5"/><circle cx="430" cy="486" r="1.3"/>
  </g>
  <!-- 入水浪花 -->
  <g fill="none" stroke="#d8fff8" stroke-linecap="round">
    <path d="M330 544 C350 534 376 540 392 552 C408 540 434 538 452 548 C468 542 486 546 500 554" stroke-width="3" opacity=".7"/>
    <path d="M348 556 C366 548 384 552 396 562 M460 556 C476 550 492 554 504 562" stroke-width="2" opacity=".55"/>
  </g>
  <g fill="#e8fff8">
    <circle cx="336" cy="532" r="4" opacity=".8"/><circle cx="324" cy="522" r="3" opacity=".7"/><circle cx="320" cy="510" r="2.2" opacity=".6"/><circle cx="508" cy="544" r="3.6" opacity=".7"/><circle cx="524" cy="552" r="2.8" opacity=".6"/><circle cx="540" cy="546" r="2.2" opacity=".55"/><circle cx="404" cy="540" r="4" opacity=".85"/><circle cx="420" cy="532" r="3" opacity=".75"/><circle cx="386" cy="548" r="3.4" opacity=".75"/>
  </g>
</g>

<!-- 前景海浪 -->
<g>
  <path d="M0 654 C50 632 100 660 160 650 C220 640 270 664 330 654 C390 644 440 668 500 656 C540 648 580 656 600 650 L600 800 L0 800 Z" fill="#062330"/>
  <path d="M0 654 C50 632 100 660 160 650 C220 640 270 664 330 654 C390 644 440 668 500 656 C540 648 580 656 600 650" fill="none" stroke="#9ff2e6" stroke-width="2.4" opacity=".45"/>
  <path d="M0 716 C60 692 120 718 190 706 C260 694 320 722 390 710 C450 700 510 724 600 702 L600 800 L0 800 Z" fill="#031722"/>
  <path d="M0 716 C60 692 120 718 190 706 C260 694 320 722 390 710 C450 700 510 724 600 702" fill="none" stroke="#6fd8d0" stroke-width="2" opacity=".32"/>
  <g fill="#e8fff8">
    <ellipse cx="70" cy="641" rx="14" ry="3" opacity=".35" transform="rotate(-16 70 641)"/>
    <ellipse cx="160" cy="652" rx="18" ry="3.4" opacity=".5" transform="rotate(4 160 652)"/>
    <ellipse cx="210" cy="646" rx="12" ry="2.6" opacity=".4" transform="rotate(-10 210 646)"/>
    <ellipse cx="330" cy="656" rx="20" ry="3.6" opacity=".48" transform="rotate(3 330 656)"/>
    <ellipse cx="392" cy="650" rx="12" ry="2.6" opacity=".38" transform="rotate(-8 392 650)"/>
    <ellipse cx="500" cy="658" rx="16" ry="3.2" opacity=".45" transform="rotate(3 500 658)"/>
    <ellipse cx="552" cy="652" rx="10" ry="2.4" opacity=".35" transform="rotate(-6 552 652)"/>
  </g>
  <g fill="#f2fffb" opacity=".85">
    <circle cx="152" cy="650" r="2.4"/><circle cx="168" cy="653" r="1.8"/><circle cx="142" cy="645" r="1.6"/><circle cx="186" cy="650" r="2"/>
    <circle cx="322" cy="653" r="2.4"/><circle cx="338" cy="657" r="1.8"/><circle cx="312" cy="650" r="1.6"/><circle cx="354" cy="653" r="2"/>
    <circle cx="492" cy="655" r="2.2"/><circle cx="508" cy="659" r="1.8"/><circle cx="482" cy="651" r="1.6"/><circle cx="526" cy="655" r="1.8"/>
    <circle cx="64" cy="639" r="1.8"/><circle cx="82" cy="643" r="1.4"/>
  </g>
  <path d="M0 748 C30 728 62 738 80 762 C94 780 104 792 112 800 L0 800 Z" fill="#021019"/>
  <path d="M0 748 C30 728 62 738 80 762" fill="none" stroke="#6fd8d0" stroke-width="1.6" opacity=".3"/>
</g>

<!-- 水雾与飞沫 -->
<g filter="url(#a-tide-glow2)">${dots(93, 44, 40, 310, 300, 470, 0.9, 3, '#dcfff8', 0.3, 0.9)}</g>
${dots(94, 36, 300, 500, 560, 580, 0.8, 2.6, '#dcfff8', 0.3, 0.85)}
<g filter="url(#a-tide-soft)" opacity=".45">
  <ellipse cx="210" cy="650" rx="160" ry="22" fill="#9fe8e0"/>
  <ellipse cx="420" cy="620" rx="120" ry="16" fill="#9fe8e0" opacity=".6"/>
</g>

<rect width="600" height="800" fill="url(#a-tide-vig)"/>
<rect width="600" height="800" fill="#808080" filter="url(#a-tide-grain)" opacity=".2" style="mix-blend-mode:overlay"/>
`,
};

/* ———————————————————————— 5 · 霜境孤塔 ———————————————————————— */

const frost = {
  id: 'frost',
  name: '霜境孤塔',
  en: 'FROST LONE TOWER',
  mood: '极光 / 冰原 / 孤守',
  body: `
<defs>
  <linearGradient id="a-frost-sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#020812"/><stop offset=".28" stop-color="#061a30"/><stop offset=".52" stop-color="#0c2f4c"/><stop offset=".74" stop-color="#164460"/><stop offset="1" stop-color="#061420"/>
  </linearGradient>
  <radialGradient id="a-frost-moonglow" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#dff4ff" stop-opacity=".65"/><stop offset=".4" stop-color="#8fc8f0" stop-opacity=".28"/><stop offset="1" stop-color="#8fc8f0" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="a-frost-moon" cx=".42" cy=".38" r=".82">
    <stop offset="0" stop-color="#f2fbff"/><stop offset=".42" stop-color="#d2ecff"/><stop offset=".74" stop-color="#8fb8dc"/><stop offset="1" stop-color="#3e648a"/>
  </radialGradient>
  <linearGradient id="a-frost-mtn" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1e4c6e"/><stop offset=".5" stop-color="#0c2842"/><stop offset="1" stop-color="#071b2e"/>
  </linearGradient>
  <linearGradient id="a-frost-tower" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#1a3856"/><stop offset=".35" stop-color="#0d2036"/><stop offset=".75" stop-color="#071424"/><stop offset="1" stop-color="#030a14"/>
  </linearGradient>
  <linearGradient id="a-frost-crag" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1a3652"/><stop offset=".4" stop-color="#0b1e32"/><stop offset="1" stop-color="#030a14"/>
  </linearGradient>
  <linearGradient id="a-frost-ice" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#e8fbff" stop-opacity=".95"/><stop offset=".45" stop-color="#7fc4e8" stop-opacity=".8"/><stop offset="1" stop-color="#2a6a94" stop-opacity=".55"/>
  </linearGradient>
  <linearGradient id="a-frost-lake" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0e3049"/><stop offset=".4" stop-color="#0a2438"/><stop offset="1" stop-color="#030d17"/>
  </linearGradient>
  <linearGradient id="a-frost-snow" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3e678a"/><stop offset=".5" stop-color="#19364f"/><stop offset="1" stop-color="#081a2b"/>
  </linearGradient>
  <linearGradient id="a-frost-reflect" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff0c0" stop-opacity=".55"/><stop offset="1" stop-color="#fff0c0" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="a-frost-vig" cx=".5" cy=".46" r=".76">
    <stop offset=".42" stop-color="#01060d" stop-opacity="0"/><stop offset=".78" stop-color="#01060d" stop-opacity=".42"/><stop offset="1" stop-color="#01040a" stop-opacity=".9"/>
  </radialGradient>
  <filter id="a-frost-soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="24"/></filter>
  <filter id="a-frost-mist" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>
  <filter id="a-frost-glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="a-frost-glow2" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3.5"/></filter>
  <filter id="a-frost-grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="41" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/>
  </filter>
</defs>

<rect width="600" height="800" fill="url(#a-frost-sky)"/>
${dots(111, 120, 6, 6, 594, 480, 0.45, 1.9, '#e8f6ff', 0.2, 0.9)}
${dots(112, 20, 20, 20, 580, 420, 0.6, 1.6, '#fff0d0', 0.3, 0.85)}
<g filter="url(#a-frost-glow2)">${star4(86, 116, 7, '#ffffff', 0.9)}${star4(508, 90, 8, '#fff6dc', 0.9)}${star4(542, 208, 5, '#e8f6ff', 0.8)}${star4(132, 250, 4, '#e8f6ff', 0.7)}${star4(440, 170, 4, '#ffffff', 0.75)}${star4(70, 330, 5, '#e8f6ff', 0.7)}</g>

<!-- 极光 -->
<g fill="none" filter="url(#a-frost-soft)">
  <path d="M-30 150 C80 70 170 160 270 90 C370 20 470 100 630 20" stroke="#4dffb8" stroke-width="36" opacity=".46"/>
  <path d="M-30 205 C100 133 200 223 310 143 C420 63 520 143 630 73" stroke="#5f8cff" stroke-width="30" opacity=".4"/>
  <path d="M40 322 C120 272 200 312 280 262" stroke="#c08cff" stroke-width="26" opacity=".34"/>
  <path d="M356 180 C420 130 480 150 544 88" stroke="#7dffd0" stroke-width="22" opacity=".38"/>
  <path d="M60 110 C130 60 190 116 250 70 C310 24 360 60 420 30" stroke="#9cffd8" stroke-width="16" opacity=".42"/>
</g>
<g fill="none" stroke="#8fffe0" stroke-linecap="round" opacity=".16" filter="url(#a-frost-mist)">
  <path d="M60 120 L52 250" stroke-width="12"/><path d="M110 84 L100 230" stroke-width="10"/><path d="M160 100 L156 230" stroke-width="14"/><path d="M220 60 L220 190" stroke-width="10"/>
  <path d="M420 90 L424 210" stroke-width="12"/><path d="M480 60 L486 190" stroke-width="10"/><path d="M540 86 L552 220" stroke-width="14"/>
</g>

<!-- 寒月 -->
<circle cx="300" cy="300" r="172" fill="url(#a-frost-moonglow)" opacity=".82"/>
<circle cx="300" cy="300" r="90" fill="url(#a-frost-moon)"/>
<g fill="#7fa6c8" opacity=".35">
  <circle cx="272" cy="278" r="12"/><circle cx="326" cy="266" r="8"/><circle cx="336" cy="312" r="14"/><circle cx="286" cy="332" r="9"/><circle cx="306" cy="350" r="6"/><circle cx="256" cy="316" r="6"/><circle cx="348" cy="278" r="5"/>
</g>
<circle cx="300" cy="300" r="90" fill="none" stroke="#ffffff" stroke-width="1.6" opacity=".5"/>
<circle cx="300" cy="300" r="106" fill="none" stroke="#cfefff" stroke-width="1" opacity=".3" stroke-dasharray="2 7"/>
<g filter="url(#a-frost-mist)" opacity=".55">
  <ellipse cx="300" cy="356" rx="160" ry="12" fill="#8fc0dc"/>
  <ellipse cx="150" cy="322" rx="100" ry="10" fill="#6fa0c4"/>
  <ellipse cx="470" cy="300" rx="90" ry="9" fill="#6fa0c4"/>
</g>

<!-- 远山 -->
<path d="M0 566 L0 474 L36 420 L66 448 L98 386 L132 442 L164 412 L196 472 L232 502 L260 544 L260 566 Z" fill="url(#a-frost-mtn)" opacity=".92"/>
<path d="M600 566 L600 474 L566 418 L534 446 L500 382 L466 440 L436 408 L406 468 L372 498 L344 542 L340 566 Z" fill="url(#a-frost-mtn)" opacity=".92"/>
<g fill="none" stroke="#a8d4f0" stroke-width="2.2" opacity=".4" stroke-linecap="round">
  <path d="M36 420 L48 438 L66 448 M98 386 L112 410 L132 442 M164 412 L176 434 M566 418 L552 436 L534 446 M500 382 L486 406 L466 440 M436 408 L424 430"/>
</g>
<g filter="url(#a-frost-mist)" opacity=".5">
  <ellipse cx="160" cy="520" rx="160" ry="22" fill="#2a5a78"/>
  <ellipse cx="450" cy="512" rx="160" ry="20" fill="#2a5a78"/>
</g>

<!-- 冰湖 -->
<rect x="0" y="560" width="600" height="240" fill="url(#a-frost-lake)"/>
<path d="M0 560 C100 554 200 564 300 560 C400 556 500 566 600 558 L600 570 L0 570 Z" fill="#2f6a8c" opacity=".35"/>
<!-- 月与塔的倒影 -->
<ellipse cx="300" cy="612" rx="42" ry="64" fill="url(#a-frost-reflect)" opacity=".55" filter="url(#a-frost-mist)"/>
<g fill="none" stroke="#cfefff" stroke-linecap="round" opacity=".4">
  <path d="M262 590 C282 586 318 594 338 590" stroke-width="3"/><path d="M254 604 C280 600 322 608 346 604" stroke-width="3"/><path d="M246 622 C276 618 326 626 354 622" stroke-width="3"/><path d="M236 644 C270 640 332 648 364 644" stroke-width="2.6"/><path d="M224 670 C264 666 338 674 378 670" stroke-width="2.4" opacity=".7"/>
</g>
<g opacity=".5" filter="url(#a-frost-mist)">
  <path d="M284 568 L288 676 L300 690 L312 676 L316 568 Z" fill="#061626"/>
  <rect x="296" y="576" width="7" height="46" fill="#ffcf80" opacity=".5"/>
</g>
<g filter="url(#a-frost-mist)" opacity=".45">
  <ellipse cx="300" cy="716" rx="260" ry="26" fill="#1c4866"/>
  <ellipse cx="150" cy="690" rx="120" ry="18" fill="#1c4866"/>
  <ellipse cx="460" cy="700" rx="120" ry="18" fill="#1c4866"/>
</g>
<!-- 浮冰 -->
<g>
  <path d="M108 674 L152 656 L200 668 L186 690 L130 692 Z" fill="url(#a-frost-ice)" opacity=".45"/>
  <path d="M108 674 L152 656 L200 668" fill="none" stroke="#dff6ff" stroke-width="1.8" opacity=".6"/>
  <path d="M410 700 L450 684 L494 696 L480 716 L430 718 Z" fill="url(#a-frost-ice)" opacity=".4"/>
  <path d="M410 700 L450 684 L494 696" fill="none" stroke="#dff6ff" stroke-width="1.6" opacity=".5"/>
  <path d="M236 744 L278 730 L318 740 L306 758 L258 760 Z" fill="url(#a-frost-ice)" opacity=".35"/>
  <path d="M96 736 L126 726 L154 734 L146 748 L112 750 Z" fill="url(#a-frost-ice)" opacity=".28"/>
</g>

<!-- 冰岩与孤塔 -->
<g>
  <circle cx="300" cy="420" r="100" fill="#bfe6ff" opacity=".08" filter="url(#a-frost-soft)"/>
  <path d="M142 662 C158 630 184 610 214 600 C230 596 246 584 262 576 L286 566 L314 566 L340 578 C360 586 380 598 402 604 C428 612 448 630 462 662 Z" fill="url(#a-frost-crag)"/>
  <path d="M286 566 L314 566 L340 578 C326 578 314 574 300 576 C288 574 278 572 268 572 Z" fill="#b8dcf2" opacity=".55"/>
  <path d="M142 662 C158 630 184 610 214 600 C230 596 246 584 262 576" fill="none" stroke="#9fc6e2" stroke-width="1.8" opacity=".35"/>
  <path d="M462 662 C448 630 428 612 402 604 C380 598 360 586 340 578" fill="none" stroke="#9fc6e2" stroke-width="1.8" opacity=".3"/>
  <g fill="none" stroke="#04101c" stroke-width="2" opacity=".65">
    <path d="M190 632 L206 616 L214 634 L232 622 M380 640 L396 622 L408 640 M268 596 L274 610 L266 622 M336 600 L330 616"/>
  </g>
  <g fill="none" stroke="#b8dcf2" stroke-width="1.4" opacity=".3">
    <path d="M214 600 L224 610 M402 604 L392 616 M250 586 L258 598"/>
  </g>
  <!-- 塔身 -->
  <path d="M274 566 L278 472 L322 472 L326 566 Z" fill="url(#a-frost-tower)"/>
  <path d="M274 566 L278 472" stroke="#9fd8ff" stroke-width="1.6" opacity=".55"/>
  <path d="M276 472 L276 462 L282 462 L282 470 L290 470 L290 462 L296 462 L296 470 L304 470 L304 462 L310 462 L310 470 L318 470 L318 462 L324 462 L324 472 Z" fill="#0b1d31"/>
  <path d="M277 462 L281 450 L286 462 Z" fill="#b8dcf2" opacity=".55"/>
  <path d="M312 462 L317 450 L321 462 Z" fill="#b8dcf2" opacity=".45"/>
  <path d="M284 470 L288 352 L312 352 L316 470 Z" fill="#0b1e34"/>
  <path d="M284 470 L288 352" stroke="#8fc8f0" stroke-width="1.4" opacity=".48"/>
  <path d="M276 352 L324 352 L320 363 L280 363 Z" fill="#122b44"/>
  <path d="M276 352 L324 352" stroke="#bfe6ff" stroke-width="1.5" opacity=".45"/>
  <path d="M280 363 L291 363 L291 365 L280 365 Z M309 363 L320 363 L320 365 L309 365 Z" fill="#b8dcf2" opacity=".4"/>
  <path d="M290 352 L292 286 L308 286 L310 352 Z" fill="#0a1d32"/>
  <path d="M290 352 L292 286" stroke="#8fc8f0" stroke-width="1.2" opacity=".4"/>
  <!-- 灯室 -->
  <path d="M286 288 L286 262 L314 262 L314 288 Z" fill="#0e253c"/>
  <rect x="291" y="266" width="6" height="15" rx="3" fill="#ffe2a0"/>
  <rect x="303" y="266" width="6" height="15" rx="3" fill="#ffe2a0"/>
  <circle cx="300" cy="272" r="28" fill="#ffcf80" opacity=".35" filter="url(#a-frost-glow)"/>
  <!-- 尖顶 -->
  <path d="M284 262 L300 206 L316 262 Z" fill="#081827"/>
  <path d="M284 262 L300 206" fill="none" stroke="#9fd8ff" stroke-width="1.8" opacity=".6"/>
  <path d="M284 262 L300 206 L316 262 Z" fill="none" stroke="#0a1a2c" stroke-width="1"/>
  <path d="M300 206 L300 190" stroke="#bfe6ff" stroke-width="2"/>
  <circle cx="300" cy="186" r="16" fill="#bfeaff" opacity=".45" filter="url(#a-frost-glow)"/>
  <circle cx="300" cy="186" r="4.5" fill="#f2fbff"/>
  <g filter="url(#a-frost-glow2)">${star4(300, 186, 9, '#ffffff', .95)}</g>
  <!-- 窗与门 -->
  <rect x="296" y="430" width="8" height="15" rx="4" fill="#ffd88f"/>
  <circle cx="300" cy="437" r="17" fill="#ffcf80" opacity=".35" filter="url(#a-frost-glow)"/>
  <rect x="297" y="318" width="6" height="12" rx="3" fill="#ffcf80"/>
  <rect x="285" y="498" width="4" height="7" rx="2" fill="#ffcf80" opacity=".7"/>
  <rect x="311" y="498" width="4" height="7" rx="2" fill="#ffcf80" opacity=".7"/>
  <path d="M294 566 L294 552 C294 546 306 546 306 552 L306 566 Z" fill="#ffd88f"/>
  <circle cx="300" cy="557" r="16" fill="#ffcf80" opacity=".32" filter="url(#a-frost-glow)"/>
  <path d="M300 552 L300 562" stroke="#8a5a1e" stroke-width="1.4"/>
  <path d="M280 566 L278 472 L274 566 M320 566 L322 472 L326 566" fill="none" stroke="#cfefff" stroke-width="1" opacity=".2"/>
  <!-- 塔前冰晶与灯柱 -->
  <path d="M232 664 L242 606 L258 652 L252 676 L238 680 Z" fill="url(#a-frost-ice)" opacity=".85"/>
  <path d="M242 606 L258 652 L252 676" fill="none" stroke="#f2fbff" stroke-width="1.6" opacity=".75"/>
  <path d="M372 668 L362 614 L348 654 L354 676 L368 682 Z" fill="url(#a-frost-ice)" opacity=".8"/>
  <path d="M362 614 L348 654 L354 676" fill="none" stroke="#f2fbff" stroke-width="1.4" opacity=".7"/>
  <path d="M198 678 L206 634 L218 664 L212 684 Z" fill="url(#a-frost-ice)" opacity=".6"/>
  <path d="M406 674 L414 630 L426 660 L420 680 Z" fill="url(#a-frost-ice)" opacity=".6"/>
  <ellipse cx="300" cy="670" rx="120" ry="20" fill="#8fd0f0" opacity=".18" filter="url(#a-frost-soft)"/>
  <!-- 灯柱与行人 -->
  <g>
    <circle cx="250" cy="602" r="16" fill="#ffcf80" opacity=".35" filter="url(#a-frost-glow)"/>
    <path d="M250 604 L250 632" stroke="#0a1a2c" stroke-width="3"/>
    <circle cx="250" cy="600" r="4" fill="#ffe0a0"/>
    <path d="M250 600 L250 590" stroke="#0a1a2c" stroke-width="3"/>
    <path d="M232 606 C229 606 227 610 226 616 C226 622 225 628 224 632 L240 632 C239 628 238 622 238 616 C237 610 235 606 232 606 Z" fill="#05121f"/>
    <circle cx="232" cy="603" r="4.5" fill="#05121f"/>
    <circle cx="243" cy="622" r="10" fill="#ffcf80" opacity=".4" filter="url(#a-frost-glow)"/>
    <circle cx="243" cy="622" r="2.4" fill="#ffe0a0"/>
    <path d="M236 614 L243 622" stroke="#05121f" stroke-width="2"/>
    <circle cx="218" cy="644" r="2" fill="#05121f" opacity=".7"/><circle cx="208" cy="654" r="1.8" fill="#05121f" opacity=".6"/><circle cx="200" cy="666" r="1.6" fill="#05121f" opacity=".5"/>
  </g>
</g>

<!-- 前景雪坡与松 -->
<path d="M0 690 C50 668 100 690 150 712 C190 730 220 762 238 800 L0 800 Z" fill="url(#a-frost-snow)" opacity=".85"/>
<path d="M0 690 C50 668 100 690 150 712 C190 730 220 762 238 800" fill="none" stroke="#bfe6ff" stroke-width="1.6" opacity=".3"/>
<path d="M600 684 C550 664 506 690 466 714 C430 736 406 764 390 800 L600 800 Z" fill="url(#a-frost-snow)" opacity=".85"/>
<path d="M600 684 C550 664 506 690 466 714 C430 736 406 764 390 800" fill="none" stroke="#bfe6ff" stroke-width="1.6" opacity=".28"/>
<g fill="#04101c">
  <path d="M40 700 L16 752 L30 752 L8 790 L24 790 L6 800 L76 800 L58 790 L74 790 L52 752 L66 752 Z"/>
  <path d="M80 744 L62 780 L72 780 L56 800 L104 800 L88 780 L98 780 L80 744 Z" opacity=".9"/>
  <path d="M548 712 L522 764 L538 764 L514 800 L582 800 L562 778 L576 778 L552 764 L566 764 Z" opacity=".95"/>
  <path d="M584 746 L568 780 L578 780 L564 800 L600 800 L600 778 L590 778 L584 746 Z" opacity=".9"/>
</g>
<g fill="none" stroke="#bfe6ff" stroke-width="2" opacity=".35">
  <path d="M40 700 L30 720 M30 752 L20 770 M548 712 L540 732 M538 764 L524 786"/>
</g>
<!-- 吹雪 -->
${dots(113, 100, 0, 0, 600, 800, 0.6, 2.4, '#e8f6ff', 0.22, 0.85)}
<g filter="url(#a-frost-glow2)" opacity=".5">${dots(114, 24, 0, 80, 600, 780, 2.5, 5, '#ffffff', 0.15, 0.5)}</g>

<rect width="600" height="800" fill="url(#a-frost-vig)"/>
<rect width="600" height="800" fill="#808080" filter="url(#a-frost-grain)" opacity=".2" style="mix-blend-mode:overlay"/>
`,
};

/* ———————————————————————— 6 · 齿轮之心 ———————————————————————— */

const clockwork = {
  id: 'clockwork',
  name: '齿轮之心',
  en: 'HEART OF CLOCKWORK',
  mood: '机械 / 钟楼 / 匠心',
  body: `
<defs>
  <radialGradient id="a-clockwork-bg" cx=".5" cy=".42" r=".78">
    <stop offset="0" stop-color="#16302f"/><stop offset=".4" stop-color="#0b1a1c"/><stop offset=".75" stop-color="#060d10"/><stop offset="1" stop-color="#020507"/>
  </radialGradient>
  <linearGradient id="a-clockwork-brass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#f6d590"/><stop offset=".4" stop-color="#c9963f"/><stop offset=".75" stop-color="#8a5a24"/><stop offset="1" stop-color="#5a3a16"/>
  </linearGradient>
  <linearGradient id="a-clockwork-brass2" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff0c0"/><stop offset=".4" stop-color="#e8b45a"/><stop offset="1" stop-color="#8a5a24"/>
  </linearGradient>
  <linearGradient id="a-clockwork-gear" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#52401f"/><stop offset=".45" stop-color="#2a2013"/><stop offset="1" stop-color="#0c0805"/>
  </linearGradient>
  <linearGradient id="a-clockwork-gear2" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#8a6a30"/><stop offset=".45" stop-color="#4a3418"/><stop offset="1" stop-color="#160f08"/>
  </linearGradient>
  <radialGradient id="a-clockwork-lens" cx=".5" cy=".42" r=".62">
    <stop offset="0" stop-color="#2e5e5c" stop-opacity=".55"/><stop offset=".65" stop-color="#12292c" stop-opacity=".78"/><stop offset="1" stop-color="#060e10" stop-opacity=".92"/>
  </radialGradient>
  <radialGradient id="a-clockwork-core" cx=".5" cy=".45" r=".55">
    <stop offset="0" stop-color="#fff9e0"/><stop offset=".3" stop-color="#ffd27a"/><stop offset=".62" stop-color="#ff8a3a"/><stop offset="1" stop-color="#a02a12"/>
  </radialGradient>
  <radialGradient id="a-clockwork-glow" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#ffd88f" stop-opacity=".85"/><stop offset=".4" stop-color="#ff9a3c" stop-opacity=".4"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="a-clockwork-vig" cx=".5" cy=".46" r=".78">
    <stop offset=".42" stop-color="#020506" stop-opacity="0"/><stop offset=".78" stop-color="#020506" stop-opacity=".45"/><stop offset="1" stop-color="#010304" stop-opacity=".92"/>
  </radialGradient>
  <filter id="a-clockwork-soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="22"/></filter>
  <filter id="a-clockwork-glowf" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="a-clockwork-glow2" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="a-clockwork-grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".86" numOctaves="2" seed="51" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/>
  </filter>
  <clipPath id="a-clockwork-heartclip">
    <path d="M300 486 C272 462 232 438 226 406 C220 376 240 356 264 356 C282 356 296 368 300 386 C304 368 318 356 336 356 C360 356 380 376 374 406 C368 438 328 462 300 486 Z"/>
  </clipPath>
  <radialGradient id="a-clockwork-owlglow" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#ffd27a" stop-opacity=".45"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/>
  </radialGradient>
</defs>

<rect width="600" height="800" fill="url(#a-clockwork-bg)"/>
<ellipse cx="300" cy="400" rx="300" ry="320" fill="url(#a-clockwork-glow)" opacity=".3"/>

<!-- 远处机括 -->
<g opacity=".8">
  ${gear(84, 132, 104, 22, '#0a1214', '#3a3a24', 2, { spokes: 6, rot: 0.1, hole: 0.3 })}
  ${gear(520, 140, 92, 20, '#0a1214', '#3a3a24', 2, { spokes: 6, rot: 0.35, hole: 0.3 })}
  ${gear(554, 610, 110, 24, '#080f11', '#2a2a1c', 2, { spokes: 6, rot: 0.2, hole: 0.3 })}
  ${gear(40, 610, 100, 22, '#080f11', '#2a2a1c', 2, { spokes: 6, rot: 0.45, hole: 0.3 })}
</g>
<g fill="none" stroke="#3a5a58" stroke-width="2" opacity=".25">
  <path d="M0 250 C60 280 80 340 70 420 M600 230 C540 270 520 330 530 410 M0 470 C50 480 80 520 86 580 M600 500 C550 500 520 540 514 600"/>
</g>

<!-- 钟面 -->
<g>
  <circle cx="300" cy="380" r="214" fill="#020506" opacity=".65" filter="url(#a-clockwork-soft)"/>
  <circle cx="300" cy="380" r="196" fill="url(#a-clockwork-lens)"/>
  <!-- 玻璃后的机括 -->
  <g opacity=".5">
    ${gear(214, 302, 48, 14, '#16302f', '#3a6a66', 2, { spokes: 5, rot: 0.1 })}
    ${gear(390, 468, 58, 16, '#142b2c', '#3a6a66', 2, { spokes: 5, rot: 0.3 })}
    ${gear(398, 292, 38, 12, '#142b2c', '#3a6a66', 2, { spokes: 4, rot: 0.2 })}
    ${gear(214, 474, 40, 12, '#142b2c', '#3a6a66', 2, { spokes: 4, rot: 0.45 })}
  </g>
  <!-- 刻度 -->
  ${ringTicks(300, 380, 156, 180, 12, '#ffe0a0', 3.4, 0.85, 0, 99)}
  ${ringTicks(300, 380, 168, 178, 48, '#d8b878', 1, 0.5, 0.05, 4)}
  <g fill="#ffe0a0" opacity=".8">
    <path d="M300 214 l5 6 l-5 6 l-5 -6 Z"/><path d="M466 380 l-6 5 l-6 -5 l6 -5 Z"/><path d="M300 546 l5 -6 l-5 -6 l-5 6 Z"/><path d="M134 380 l6 -5 l6 5 l-6 5 Z"/>
  </g>
  <!-- 同心环 -->
  <circle cx="300" cy="380" r="140" fill="none" stroke="#e0b060" stroke-width="1.4" opacity=".35"/>
  <circle cx="300" cy="380" r="146" fill="none" stroke="#e0b060" stroke-width="1" opacity=".22" stroke-dasharray="3 7"/>
  <path d="M176 300 A170 170 0 0 1 268 214" fill="none" stroke="#bfeee8" stroke-width="2.4" opacity=".28" filter="url(#a-clockwork-glow2)"/>
  <path d="M420 470 A170 170 0 0 1 330 540" fill="none" stroke="#ffe0a0" stroke-width="2" opacity=".18" filter="url(#a-clockwork-glow2)"/>
  <!-- 指针 -->
  <g>
    <path d="M300 380 L196 350" stroke="#1a120a" stroke-width="11" stroke-linecap="round" opacity=".8"/>
    <path d="M300 380 L196 350" stroke="url(#a-clockwork-brass2)" stroke-width="6" stroke-linecap="round"/>
    <path d="M300 380 L341 236" stroke="#1a120a" stroke-width="9" stroke-linecap="round" opacity=".8"/>
    <path d="M300 380 L341 236" stroke="url(#a-clockwork-brass2)" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M196 350 l-10 -2 l-2 9 Z" fill="#ffe0a0"/>
    <path d="M341 236 l4 9 l10 -2 Z" fill="#ffe0a0"/>
  </g>
</g>

<!-- 外圈大齿轮 -->
<g>
  ${gear(152, 258, 72, 18, 'url(#a-clockwork-gear)', '#f0c070', 2.6, { spokes: 6, rot: 0.18, hole: 0.3, rimO: 0.95 })}
  ${gear(458, 300, 60, 16, 'url(#a-clockwork-gear2)', '#ffd88f', 2.4, { spokes: 5, rot: 0.4, hole: 0.3 })}
  ${gear(112, 486, 64, 16, 'url(#a-clockwork-gear)', '#d8a850', 2.4, { spokes: 6, rot: 0.1, hole: 0.3 })}
  ${gear(492, 478, 66, 16, 'url(#a-clockwork-gear)', '#e8b860', 2.4, { spokes: 6, rot: 0.32, hole: 0.3 })}
  ${gear(148, 632, 82, 20, 'url(#a-clockwork-gear)', '#c9963f', 2.6, { spokes: 6, rot: 0.24, hole: 0.3 })}
  ${gear(466, 630, 88, 22, 'url(#a-clockwork-gear)', '#c9963f', 2.6, { spokes: 6, rot: 0.12, hole: 0.3 })}
  ${gear(216, 190, 32, 10, 'url(#a-clockwork-gear2)', '#ffd88f', 2, { spokes: 4, rot: 0.3, hole: 0.32 })}
  ${gear(388, 178, 30, 9, 'url(#a-clockwork-gear2)', '#ffd88f', 2, { spokes: 4, rot: 0.1, hole: 0.32 })}
  ${gear(548, 380, 38, 11, 'url(#a-clockwork-gear2)', '#d8a850', 2, { spokes: 4, rot: 0.2, hole: 0.32 })}
  ${gear(52, 370, 36, 11, 'url(#a-clockwork-gear2)', '#d8a850', 2, { spokes: 4, rot: 0.4, hole: 0.32 })}
</g>
<!-- 齿轮高光 -->
<g fill="none" stroke="#ffe6ac" stroke-width="2" opacity=".4" stroke-linecap="round">
  <path d="M104 214 A72 72 0 0 1 160 192 M70 456 A64 64 0 0 1 110 426 M512 440 A66 66 0 0 1 544 470"/>
</g>

<!-- 心脏 -->
<g>
  <circle cx="300" cy="412" r="160" fill="url(#a-clockwork-glow)" opacity=".9"/>
  <path d="M300 486 C272 462 232 438 226 406 C220 376 240 356 264 356 C282 356 296 368 300 386 C304 368 318 356 336 356 C360 356 380 376 374 406 C368 438 328 462 300 486 Z" fill="#0d0906"/>
  <g clip-path="url(#a-clockwork-heartclip)">
    <rect x="220" y="350" width="160" height="140" fill="#140d08"/>
    <ellipse cx="300" cy="424" rx="82" ry="76" fill="url(#a-clockwork-core)" opacity=".92"/>
    <g opacity=".95">
      ${gear(300, 424, 40, 13, '#ffd88f', '#fff6d8', 2.4, { spokes: 6, rot: 0.2, hole: 0.34, hub: '#b23a1a' })}
      ${gear(264, 392, 23, 9, '#ffb24a', '#fff0c0', 1.8, { spokes: 0, rot: 0.3, hole: 0.35 })}
      ${gear(338, 394, 25, 9, '#ffb24a', '#fff0c0', 1.8, { spokes: 0, rot: 0.1, hole: 0.35 })}
      ${gear(300, 456, 20, 8, '#ff9a3c', '#ffe6b0', 1.6, { spokes: 0, rot: 0.4, hole: 0.35 })}
    </g>
    <path d="M250 424 C258 398 280 384 300 388" fill="none" stroke="#fff6dc" stroke-width="3" opacity=".55" filter="url(#a-clockwork-glow2)"/>
    <path d="M300 388 L300 470" stroke="#fff6dc" stroke-width="2" opacity=".45"/>
    <circle cx="300" cy="404" r="14" fill="#fffbe8" opacity=".8" filter="url(#a-clockwork-glow2)"/>
  </g>
  <path d="M300 486 C272 462 232 438 226 406 C220 376 240 356 264 356 C282 356 296 368 300 386 C304 368 318 356 336 356 C360 356 380 376 374 406 C368 438 328 462 300 486 Z" fill="none" stroke="#2a1a0e" stroke-width="13"/>
  <path d="M300 486 C272 462 232 438 226 406 C220 376 240 356 264 356 C282 356 296 368 300 386 C304 368 318 356 336 356 C360 356 380 376 374 406 C368 438 328 462 300 486 Z" fill="none" stroke="url(#a-clockwork-brass2)" stroke-width="8"/>
  <path d="M300 486 C272 462 232 438 226 406 C220 376 240 356 264 356 C282 356 296 368 300 386 C304 368 318 356 336 356 C360 356 380 376 374 406 C368 438 328 462 300 486 Z" fill="none" stroke="#fff3c8" stroke-width="1.6" opacity=".55"/>
  <path d="M240 388 C240 372 252 362 264 358" fill="none" stroke="#fffbe8" stroke-width="3" opacity=".7" stroke-linecap="round"/>
  <path d="M360 388 C360 372 348 362 336 358" fill="none" stroke="#fffbe8" stroke-width="2" opacity=".35" stroke-linecap="round"/>
  <circle cx="300" cy="412" r="86" fill="none" stroke="#ffe0a0" stroke-width="1.2" opacity=".28" stroke-dasharray="4 9"/>
  <circle cx="300" cy="412" r="102" fill="none" stroke="#ffe0a0" stroke-width="1" opacity=".16" stroke-dasharray="2 12"/>
  <!-- 黄铜导管 -->
  <g fill="none" stroke-linecap="round">
    <path d="M232 436 C202 470 192 510 196 552" stroke="#2a1c10" stroke-width="11"/>
    <path d="M232 436 C202 470 192 510 196 552" stroke="url(#a-clockwork-brass)" stroke-width="5"/>
    <path d="M370 436 C402 470 410 510 404 552" stroke="#2a1c10" stroke-width="11"/>
    <path d="M370 436 C402 470 410 510 404 552" stroke="url(#a-clockwork-brass)" stroke-width="5"/>
    <path d="M262 362 C238 332 214 286 196 216" stroke="#2a1c10" stroke-width="10"/>
    <path d="M262 362 C238 332 214 286 196 216" stroke="url(#a-clockwork-brass)" stroke-width="4.4"/>
    <path d="M338 362 C362 332 386 286 404 216" stroke="#2a1c10" stroke-width="10"/>
    <path d="M338 362 C362 332 386 286 404 216" stroke="url(#a-clockwork-brass)" stroke-width="4.4"/>
  </g>
  <g fill="#e8b45a">
    <circle cx="196" cy="554" r="6"/><circle cx="404" cy="554" r="6"/><circle cx="196" cy="216" r="6"/><circle cx="404" cy="216" r="6"/>
  </g>
  <g fill="#3a2410"><circle cx="196" cy="554" r="2.4"/><circle cx="404" cy="554" r="2.4"/><circle cx="196" cy="216" r="2.4"/><circle cx="404" cy="216" r="2.4"/></g>
</g>

<!-- 钟顶机械鸮 -->
<g>
  <circle cx="446" cy="206" r="42" fill="url(#a-clockwork-owlglow)"/>
  <path d="M430 242 C424 226 430 208 446 204 C462 208 468 226 462 242 C458 250 452 254 446 254 C440 254 434 250 430 242 Z" fill="#0d1012"/>
  <path d="M432 222 L422 204 L438 214 Z M460 222 L470 204 L454 214 Z" fill="#0d1012"/>
  <path d="M430 242 C436 250 442 254 446 254 C450 254 458 250 462 242" fill="none" stroke="#c9963f" stroke-width="1.8" opacity=".65"/>
  <circle cx="438" cy="226" r="6.4" fill="#1a120c" stroke="#d8a850" stroke-width="1.6"/>
  <circle cx="454" cy="226" r="6.4" fill="#1a120c" stroke="#d8a850" stroke-width="1.6"/>
  <circle cx="438" cy="226" r="2.8" fill="#ffd27a"/><circle cx="454" cy="226" r="2.8" fill="#ffd27a"/>
  <path d="M446 232 L441 239 L446 243 L451 239 Z" fill="#d8a850"/>
  <path d="M434 250 L434 258 M440 252 L440 260 M452 252 L452 260 M458 250 L458 258" stroke="#d8a850" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M436 214 L446 210 L456 214" fill="none" stroke="#ffd27a" stroke-width="1.4" opacity=".5"/>
  <path d="M456 240 C468 238 474 232 478 226 M434 240 C422 238 416 232 412 226" fill="none" stroke="#0d1012" stroke-width="6" stroke-linecap="round"/>
</g>

<!-- 机芯尘光 -->
${dots(151, 34, 190, 300, 410, 520, 0.6, 2.2, '#ffe0a0', 0.25, 0.85)}
<g filter="url(#a-clockwork-glow2)">${dots(152, 16, 200, 320, 400, 500, 1.6, 3, '#ffe9b8', 0.35, 0.85)}</g>

<!-- 前景铁栏与管道 -->
<g>
  <g filter="url(#a-clockwork-soft)" opacity=".5">
    <ellipse cx="70" cy="730" rx="110" ry="50" fill="#7fb0a8"/>
    <ellipse cx="530" cy="720" rx="110" ry="48" fill="#7fb0a8"/>
  </g>
  <path d="M0 700 C34 700 54 720 56 752 L56 800 L0 800 Z" fill="#050b0d"/>
  <path d="M0 700 C34 700 54 720 56 752" fill="none" stroke="#c9963f" stroke-width="2" opacity=".3"/>
  <path d="M600 696 C566 696 546 718 544 750 L544 800 L600 800 Z" fill="#050b0d"/>
  <path d="M600 696 C566 696 546 718 544 750" fill="none" stroke="#c9963f" stroke-width="2" opacity=".3"/>
  <g fill="none" stroke="#060c0e">
    <path d="M0 742 L600 742" stroke-width="8"/>
    <path d="M86 742 L86 800 M128 742 L128 800 M420 742 L420 800 M462 742 L462 800" stroke-width="6"/>
    <path d="M214 742 L214 800 M388 742 L388 800" stroke-width="4" opacity=".8"/>
  </g>
  <g fill="none" stroke="#e8b45a" opacity=".35">
    <path d="M0 739 L600 739" stroke-width="1.4"/>
    <path d="M86 744 L86 800 M128 744 L128 800 M420 744 L420 800 M462 744 L462 800" stroke-width="1"/>
  </g>
  <g fill="#c9963f" opacity=".55">
    <circle cx="86" cy="742" r="4"/><circle cx="128" cy="742" r="4"/><circle cx="420" cy="742" r="4"/><circle cx="462" cy="742" r="4"/>
  </g>
  <path d="M262 742 L262 784 C262 796 300 800 300 800 C300 800 338 796 338 784 L338 742" fill="none" stroke="#060c0e" stroke-width="7"/>
  <path d="M262 742 L262 784 C262 796 300 800 300 800 C300 800 338 796 338 784 L338 742" fill="none" stroke="#d8a850" stroke-width="1.4" opacity=".35"/>
</g>

<rect width="600" height="800" fill="url(#a-clockwork-vig)"/>
<rect width="600" height="800" fill="#808080" filter="url(#a-clockwork-grain)" opacity=".22" style="mix-blend-mode:overlay"/>
`,
};

/* ———————————————————————— 7 · 深渊回响 ———————————————————————— */

const voidArt = {
  id: 'void',
  name: '深渊回响',
  en: 'ABYSS ECHO',
  mood: '深渊 / 凝视 / 回响',
  body: `
<defs>
  <linearGradient id="a-void-bg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#04020a"/><stop offset=".3" stop-color="#0b0518"/><stop offset=".58" stop-color="#190a2e"/><stop offset=".8" stop-color="#0e061c"/><stop offset="1" stop-color="#030108"/>
  </linearGradient>
  <radialGradient id="a-void-glow" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#f4e0ff"/><stop offset=".22" stop-color="#d9a6ff"/><stop offset=".45" stop-color="#9a4dff"/><stop offset=".7" stop-color="#5a1ba8"/><stop offset=".88" stop-color="#2a0a5a"/><stop offset="1" stop-color="#1a0632" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="a-void-eye" cx=".5" cy=".5" r=".56">
    <stop offset="0" stop-color="#6a2ab0"/><stop offset=".55" stop-color="#351060"/><stop offset="1" stop-color="#12051f"/>
  </radialGradient>
  <radialGradient id="a-void-iris" cx=".42" cy=".4" r=".62">
    <stop offset="0" stop-color="#fff0ff"/><stop offset=".3" stop-color="#e2b8ff"/><stop offset=".6" stop-color="#a05cff"/><stop offset=".85" stop-color="#4a1a9a"/><stop offset="1" stop-color="#1a0838"/>
  </radialGradient>
  <radialGradient id="a-void-halo" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#d9a6ff" stop-opacity=".6"/><stop offset=".45" stop-color="#8a3fff" stop-opacity=".28"/><stop offset="1" stop-color="#8a3fff" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="a-void-rock" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#3c2660"/><stop offset=".45" stop-color="#1b1132"/><stop offset="1" stop-color="#05020d"/>
  </linearGradient>
  <linearGradient id="a-void-rock2" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#4c2c7c"/><stop offset=".4" stop-color="#22123c"/><stop offset="1" stop-color="#07030f"/>
  </linearGradient>
  <linearGradient id="a-void-bridge" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1e1034"/><stop offset="1" stop-color="#070310"/>
  </linearGradient>
  <radialGradient id="a-void-vig" cx=".5" cy=".46" r=".78">
    <stop offset=".42" stop-color="#020107" stop-opacity="0"/><stop offset=".78" stop-color="#020107" stop-opacity=".45"/><stop offset="1" stop-color="#010005" stop-opacity=".93"/>
  </radialGradient>
  <filter id="a-void-soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="26"/></filter>
  <filter id="a-void-mist" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="a-void-glowf" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="11"/></filter>
  <filter id="a-void-glow2" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="a-void-grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".86" numOctaves="2" seed="61" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/>
  </filter>
  <filter id="a-void-aura" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".008 .013" numOctaves="3" seed="17" stitchTiles="stitch" result="t"/>
    <feColorMatrix in="t" type="matrix" values="0 0 0 0 .3  0 0 0 0 .1  0 0 0 0 .55  0 0 0 .8 0"/>
  </filter>
</defs>

<rect width="600" height="800" fill="url(#a-void-bg)"/>
<rect width="600" height="800" filter="url(#a-void-aura)" opacity=".5"/>
<g filter="url(#a-void-soft)" opacity=".7">
  <ellipse cx="120" cy="180" rx="170" ry="130" fill="#5a1ba8" opacity=".3"/>
  <ellipse cx="480" cy="640" rx="190" ry="150" fill="#4a158a" opacity=".3"/>
</g>

<!-- 遥远回响星系 -->
${dots(171, 70, 20, 40, 580, 340, 0.4, 1.8, '#d9c2ff', 0.18, 0.8)}
<g filter="url(#a-void-glow2)">${star4(84, 140, 6, '#f0e0ff', 0.8)}${star4(520, 120, 7, '#f0e0ff', 0.8)}${star4(504, 260, 4, '#ffd0f0', 0.7)}${star4(70, 300, 4, '#d9c2ff', 0.7)}</g>

<!-- 巨型暗环 -->
<circle cx="300" cy="396" r="216" fill="none" stroke="#6a2fc0" stroke-width="34" opacity=".16" filter="url(#a-void-soft)"/>
<circle cx="300" cy="396" r="196" fill="none" stroke="#9a5ce0" stroke-width="1.6" opacity=".28" stroke-dasharray="30 14 6 14" transform="rotate(-40 300 396)"/>
<circle cx="300" cy="396" r="182" fill="none" stroke="#d9a6ff" stroke-width="1" opacity=".22" stroke-dasharray="2 10"/>

<!-- 裂隙 -->
<circle cx="300" cy="400" r="190" fill="url(#a-void-halo)" opacity=".7"/>
<path d="M300 112 C332 176 364 250 390 334 C404 376 406 408 392 452 C368 526 338 590 300 682 C262 590 232 526 208 452 C194 408 196 376 210 334 C236 250 268 176 300 112 Z" fill="#06020d"/>
<path d="M300 140 C326 196 352 258 376 332 C389 372 391 402 378 442 C358 512 330 570 300 656 C270 570 242 512 222 442 C209 402 211 372 224 332 C248 258 274 196 300 140 Z" fill="url(#a-void-glow)"/>
<path d="M300 110 C332 176 364 250 390 334 C404 376 406 408 392 452 C368 526 338 590 300 682" fill="none" stroke="#e2c4ff" stroke-width="1.6" opacity=".35"/>
<path d="M300 110 C268 176 236 250 210 334 C196 376 194 408 208 452 C232 526 262 590 300 682" fill="none" stroke="#e2c4ff" stroke-width="1.6" opacity=".25"/>
<g fill="none" stroke="#f0dcff" stroke-width="1.6" opacity=".55" filter="url(#a-void-glow2)" stroke-linejoin="round">
  <path d="M300 152 L292 196 L304 222 L290 266 L298 292"/>
  <path d="M300 650 L310 606 L298 580 L308 548"/>
  <path d="M234 342 L250 358 L242 384 L258 398"/>
  <path d="M366 342 L350 358 L358 384 L342 398"/>
  <path d="M240 470 L254 482 L246 504"/>
  <path d="M360 470 L346 482 L354 504"/>
</g>

<!-- 回响之眼 -->
<g>
  <ellipse cx="300" cy="396" rx="94" ry="58" fill="#d9a6ff" opacity=".28" filter="url(#a-void-glowf)"/>
  <!-- 上下回响残眼 -->
  <g fill="none" stroke="#d9a6ff" stroke-linejoin="round">
    <path d="M258 294 C272 278 286 270 300 270 C314 270 328 278 342 294 C328 310 314 318 300 318 C286 318 272 310 258 294 Z" stroke-width="1.6" opacity=".24"/>
    <ellipse cx="300" cy="294" rx="9" ry="15" fill="#1a0838" stroke-width="1.4" opacity=".32"/>
  </g>
  <!-- 眼睑触须 -->
  <g fill="none" stroke="#0a0514" stroke-linecap="round">
    <path d="M228 398 C198 376 172 378 146 360 C132 350 126 336 120 322" stroke-width="9"/>
    <path d="M372 398 C402 376 428 378 454 360 C468 350 474 336 480 322" stroke-width="9"/>
    <path d="M226 406 C200 420 180 420 158 438" stroke-width="7"/>
    <path d="M374 406 C400 420 420 420 442 438" stroke-width="7"/>
  </g>
  <g fill="none" stroke="#b77aff" stroke-width="1.6" opacity=".35" stroke-linecap="round">
    <path d="M228 398 C198 376 172 378 146 360"/>
    <path d="M372 398 C402 376 428 378 454 360"/>
  </g>
  <path d="M224 396 C250 356 274 338 300 336 C326 338 350 356 376 396 C350 436 326 454 300 456 C274 454 250 436 224 396 Z" fill="url(#a-void-eye)"/>
  <path d="M224 396 C250 356 274 338 300 336 C326 338 350 356 376 396 C350 436 326 454 300 456 C274 454 250 436 224 396 Z" fill="none" stroke="#0a0514" stroke-width="7"/>
  <path d="M228 392 C252 356 275 342 300 340 C325 342 348 356 372 392" fill="none" stroke="#c88bff" stroke-width="1.8" opacity=".5"/>
  <circle cx="300" cy="396" r="40" fill="url(#a-void-iris)"/>
  <circle cx="300" cy="396" r="40" fill="none" stroke="#1a0838" stroke-width="6"/>
  ${ringTicks(300, 396, 15, 37, 30, '#2a0a4a', 1.1, 0.4, 0.1, 99)}
  <circle cx="300" cy="396" r="25" fill="none" stroke="#f2dcff" stroke-width="1.2" opacity=".35"/>
  <ellipse cx="300" cy="396" rx="8" ry="29" fill="#030108"/>
  <ellipse cx="300" cy="396" rx="8" ry="29" fill="none" stroke="#ffd0ff" stroke-width="1.4" opacity=".45"/>
  <ellipse cx="285" cy="380" rx="8" ry="6" fill="#ffffff" opacity=".85" filter="url(#a-void-glow2)"/>
  <circle cx="315" cy="412" r="3.6" fill="#ffd0f0" opacity=".65"/>
  <circle cx="300" cy="396" r="48" fill="none" stroke="#e2c4ff" stroke-width="2.4" opacity=".4" filter="url(#a-void-glow2)"/>
  <path d="M248 372 C260 360 276 352 292 350" fill="none" stroke="#fff0ff" stroke-width="2.4" opacity=".35" stroke-linecap="round"/>
</g>

<!-- 能量触须 -->
<g fill="none" filter="url(#a-void-soft)" opacity=".65">
  <path d="M40 236 C120 180 200 250 300 206 C390 166 450 226 560 190" stroke="#4a1a8a" stroke-width="30"/>
  <path d="M60 590 C140 632 220 570 300 610 C380 650 460 590 550 628" stroke="#4a1a8a" stroke-width="26"/>
</g>
<g fill="none" stroke="#c08bff" stroke-width="1.9" opacity=".5" filter="url(#a-void-glow2)" stroke-linecap="round">
  <path d="M186 322 C158 300 126 312 108 342 C92 370 102 402 134 412"/>
  <path d="M414 322 C442 300 474 312 492 342 C508 370 498 402 466 412"/>
  <path d="M206 504 C176 524 158 562 168 602"/>
  <path d="M394 504 C424 524 442 562 432 602"/>
  <path d="M96 196 C130 220 150 250 152 288"/>
  <path d="M504 196 C470 220 450 250 448 288"/>
</g>

<!-- 浮空黑曜碑 -->
<g>
  <path d="M112 612 L100 520 L122 470 L140 492 L152 402 L178 448 L204 432 L210 498 L192 540 L198 612 Z" fill="url(#a-void-rock)"/>
  <path d="M152 402 L178 448 L204 432 L210 498 L192 540 L198 612" fill="none" stroke="#d2a4ff" stroke-width="2.6" opacity=".75"/>
  <path d="M122 470 L140 492 L152 402" fill="none" stroke="#8a5fe0" stroke-width="1.4" opacity=".3"/>
  <path d="M168 470 L164 500 L174 520 L170 552" fill="none" stroke="#d9a6ff" stroke-width="1.6" opacity=".55" filter="url(#a-void-glow2)"/>
  <g fill="none" stroke="#d9a6ff" stroke-width="4.5" opacity=".55" filter="url(#a-void-glow2)" stroke-linecap="round">
    <path d="M126 512 l10 6 l-10 6 M132 526 l0 12 M132 532 l8 5"/>
    <path d="M176 550 l8 -6 l8 6 M184 550 l0 14"/>
    <path d="M132 462 l0 18 M126 470 l12 0"/>
  </g>
  <g fill="none" stroke="#f6eaff" stroke-width="2.2" opacity=".88" stroke-linecap="round" stroke-linejoin="round">
    <path d="M126 512 l10 6 l-10 6 M132 526 l0 12 M132 532 l8 5"/>
    <path d="M176 550 l8 -6 l8 6 M184 550 l0 14"/>
    <path d="M132 462 l0 18 M126 470 l12 0"/>
    <path d="M188 496 l6 6 l-6 6"/>
  </g>
</g>
<g>
  <path d="M486 612 L498 524 L478 470 L458 496 L444 408 L418 452 L394 438 L388 504 L406 544 L400 612 Z" fill="url(#a-void-rock)"/>
  <path d="M444 408 L418 452 L394 438 L388 504 L406 544 L400 612" fill="none" stroke="#d2a4ff" stroke-width="2.6" opacity=".75"/>
  <path d="M478 470 L458 496 L444 408" fill="none" stroke="#8a5fe0" stroke-width="1.4" opacity=".3"/>
  <path d="M432 474 L436 504 L426 522 L430 556" fill="none" stroke="#d9a6ff" stroke-width="1.6" opacity=".55" filter="url(#a-void-glow2)"/>
  <g fill="none" stroke="#d9a6ff" stroke-width="4.5" opacity=".55" filter="url(#a-void-glow2)" stroke-linecap="round">
    <path d="M470 512 l-10 6 l10 6 M464 526 l0 12 M464 532 l-8 5"/>
    <path d="M424 550 l-8 -6 l-8 6 M416 550 l0 14"/>
    <path d="M468 462 l0 18 M462 470 l12 0"/>
  </g>
  <g fill="none" stroke="#f6eaff" stroke-width="2.2" opacity=".88" stroke-linecap="round" stroke-linejoin="round">
    <path d="M470 512 l-10 6 l10 6 M464 526 l0 12 M464 532 l-8 5"/>
    <path d="M424 550 l-8 -6 l-8 6 M416 550 l0 14"/>
    <path d="M468 462 l0 18 M462 470 l12 0"/>
    <path d="M408 496 l-6 6 l6 6"/>
  </g>
</g>
<!-- 悬浮碎碑 -->
<g>
  <path d="M62 336 l28 -18 l26 10 l-6 32 l-28 8 l-24 -12 Z" fill="url(#a-void-rock2)"/>
  <path d="M62 336 l28 -18 l26 10 l-6 32" fill="none" stroke="#b77aff" stroke-width="1.6" opacity=".5"/>
  <path d="M488 330 l30 -14 l24 16 l-8 30 l-30 4 l-16 -18 Z" fill="url(#a-void-rock2)"/>
  <path d="M488 330 l30 -14 l24 16 l-8 30" fill="none" stroke="#b77aff" stroke-width="1.6" opacity=".5"/>
  <path d="M150 646 l26 -14 l22 10 l-4 26 l-26 10 l-20 -14 Z" fill="url(#a-void-rock)"/>
  <path d="M150 646 l26 -14 l22 10" fill="none" stroke="#a26bff" stroke-width="1.4" opacity=".45"/>
  <path d="M430 650 l26 -12 l22 12 l-6 24 l-26 8 l-18 -14 Z" fill="url(#a-void-rock)"/>
  <path d="M430 650 l26 -12 l22 12" fill="none" stroke="#a26bff" stroke-width="1.4" opacity=".4"/>
  <path d="M88 640 l20 -10 l18 8 l-4 20 l-20 6 l-16 -10 Z" fill="url(#a-void-rock)" opacity=".85"/>
  <path d="M500 640 l18 -8 l16 8 l-4 18 l-18 6 l-14 -10 Z" fill="url(#a-void-rock)" opacity=".85"/>
</g>
<!-- 浮游灵光 -->
<g filter="url(#a-void-glow2)">
  <circle cx="218" cy="462" r="3" fill="#f0d0ff"/><circle cx="382" cy="462" r="3" fill="#f0d0ff"/><circle cx="150" cy="350" r="2.4" fill="#d9a6ff"/><circle cx="450" cy="346" r="2.4" fill="#d9a6ff"/><circle cx="120" cy="392" r="2" fill="#ff9ae0"/><circle cx="480" cy="392" r="2" fill="#ff9ae0"/><circle cx="200" cy="560" r="2.2" fill="#d9a6ff"/><circle cx="404" cy="560" r="2.2" fill="#d9a6ff"/>
</g>

<!-- 顶部岩棚与垂须 -->
<g>
  <path d="M0 0 L600 0 L600 54 L566 92 L534 48 L500 102 L470 56 L430 110 L398 60 L360 96 L330 48 L300 74 L270 48 L240 96 L202 60 L170 110 L140 56 L100 102 L66 48 L34 92 L0 54 Z" fill="#05030c"/>
  <path d="M0 54 L34 92 L66 48 L100 102 L140 56 L170 110 L202 60 L240 96 L270 48 L300 74 L330 48 L360 96 L398 60 L430 110 L470 56 L500 102 L534 48 L566 92 L600 54" fill="none" stroke="#8a5fe0" stroke-width="1.4" opacity=".3"/>
  <g fill="none" stroke="#0a0514" stroke-linecap="round">
    <path d="M150 80 C172 128 162 160 190 196 C210 224 200 246 212 272" stroke-width="10"/>
    <path d="M450 80 C428 128 438 160 410 196 C390 224 400 246 388 272" stroke-width="10"/>
    <path d="M230 96 C242 140 250 164 246 204" stroke-width="6"/>
    <path d="M370 96 C358 140 350 164 354 204" stroke-width="6"/>
  </g>
  <g fill="none" stroke="#b77aff" stroke-width="1.4" opacity=".32" stroke-linecap="round">
    <path d="M154 92 C174 136 166 164 192 198"/>
    <path d="M446 92 C426 136 434 164 408 198"/>
  </g>
</g>

<!-- 石桥与旅人（整体上移，让满幅卡文字区不遮住旅人） -->
<g transform="translate(0 -42)">
  <!-- 桥下深渊雾 -->
  <g filter="url(#a-void-soft)" opacity=".7">
    <ellipse cx="300" cy="720" rx="240" ry="60" fill="#3a1070"/>
    <ellipse cx="300" cy="770" rx="300" ry="50" fill="#1e0850"/>
  </g>
  <path d="M130 630 C180 690 240 712 300 712 C360 712 420 690 470 630 Z" fill="#080410"/>
  <path d="M130 630 C180 690 240 712 300 712 C360 712 420 690 470 630" fill="none" stroke="#8a5fe0" stroke-width="1.4" opacity=".3"/>
  <path d="M96 612 L504 612 L504 630 L96 630 Z" fill="url(#a-void-bridge)"/>
  <path d="M96 612 L504 612 L504 630 L96 630 Z" fill="none" stroke="#8a5fe0" stroke-width="1.4" opacity=".4"/>
  <path d="M104 616 L496 616" stroke="#c88bff" stroke-width="1" opacity=".3"/>
  <g fill="#0d0717">
    <rect x="116" y="588" width="5" height="26"/><rect x="146" y="588" width="5" height="26"/><rect x="176" y="588" width="5" height="26"/><rect x="206" y="588" width="5" height="26"/><rect x="236" y="588" width="5" height="26"/>
    <rect x="360" y="588" width="5" height="26"/><rect x="390" y="588" width="5" height="26"/><rect x="420" y="588" width="5" height="26"/><rect x="450" y="588" width="5" height="26"/><rect x="480" y="588" width="5" height="26"/>
    <circle cx="118.5" cy="586" r="4"/><circle cx="148.5" cy="586" r="4"/><circle cx="178.5" cy="586" r="4"/><circle cx="208.5" cy="586" r="4"/><circle cx="238.5" cy="586" r="4"/><circle cx="362.5" cy="586" r="4"/><circle cx="392.5" cy="586" r="4"/><circle cx="422.5" cy="586" r="4"/><circle cx="452.5" cy="586" r="4"/><circle cx="482.5" cy="586" r="4"/>
  </g>
  <path d="M96 592 L242 592 M358 592 L504 592" stroke="#0d0717" stroke-width="5"/>
  <path d="M96 590 L242 590 M358 590 L504 590" stroke="#b77aff" stroke-width="1" opacity=".28"/>
  <!-- 断链 -->
  <path d="M502 630 C508 656 500 676 506 702 C510 718 506 732 510 744" fill="none" stroke="#0d0717" stroke-width="4" stroke-dasharray="8 5"/>
  <path d="M98 630 C92 652 100 672 94 694" fill="none" stroke="#0d0717" stroke-width="4" stroke-dasharray="8 5"/>
  <!-- 旅人 -->
  <g>
    <circle cx="328" cy="556" r="22" fill="#d9a6ff" opacity=".4" filter="url(#a-void-glowf)"/>
    <path d="M300 570 C293 570 287 578 285 590 C283 600 282 608 281 614 L319 614 C318 608 317 600 315 590 C313 578 307 570 300 570 Z" fill="#020106"/>
    <path d="M300 564 C293 564 288 572 288 582 C288 594 294 602 300 602 C306 602 312 594 312 582 C312 572 307 564 300 564 Z" fill="#020106"/>
    <path d="M288 588 C284 600 282 608 281 614" fill="none" stroke="#c88bff" stroke-width="1.3" opacity=".55"/>
    <path d="M312 592 C314 600 315 606 315 612" fill="none" stroke="#b77aff" stroke-width="1.2" opacity=".35"/>
    <path d="M322 616 L327 550" stroke="#05020c" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="327" cy="546" r="12" fill="#e2c4ff" opacity=".5" filter="url(#a-void-glowf)"/>
    <path d="M327 536 L333 546 L327 557 L321 546 Z" fill="#f0e0ff"/>
    <path d="M310 588 L322 578" stroke="#05020c" stroke-width="3.4" stroke-linecap="round"/>
    <ellipse cx="310" cy="614" rx="26" ry="5" fill="#d9a6ff" opacity=".15" filter="url(#a-void-glow2)"/>
  </g>
  <!-- 桥下浮石 -->
  <g>
    <path d="M196 700 l24 -12 l20 10 l-4 22 l-24 8 l-18 -12 Z" fill="url(#a-void-rock)" opacity=".9"/>
    <path d="M196 700 l24 -12 l20 10" fill="none" stroke="#a26bff" stroke-width="1.2" opacity=".35"/>
    <path d="M396 722 l22 -10 l18 10 l-4 20 l-22 6 l-16 -10 Z" fill="url(#a-void-rock)" opacity=".85"/>
    <path d="M396 722 l22 -10 l18 10" fill="none" stroke="#a26bff" stroke-width="1.2" opacity=".3"/>
  </g>
</g>

<!-- 前景触须与岩角 -->
<g>
  <path d="M0 800 L0 700 C36 706 54 740 66 768 C80 748 96 752 104 780 C110 792 114 800 118 800 Z" fill="#050210"/>
  <path d="M0 700 C36 706 54 740 66 768 C80 748 96 752 104 780" fill="none" stroke="#8a5fe0" stroke-width="1.6" opacity=".35"/>
  <path d="M600 800 L600 690 C562 698 544 732 532 762 C518 744 500 750 492 778 C486 792 482 800 478 800 Z" fill="#050210"/>
  <path d="M600 690 C562 698 544 732 532 762 C518 744 500 750 492 778" fill="none" stroke="#8a5fe0" stroke-width="1.6" opacity=".35"/>
  <g fill="none" stroke="#0a0514" stroke-linecap="round">
    <path d="M30 720 C60 690 84 672 116 660" stroke-width="8"/>
    <path d="M570 712 C540 684 516 668 486 656" stroke-width="8"/>
  </g>
</g>

<!-- 深渊回响微粒 -->
${dots(173, 64, 40, 160, 560, 700, 0.7, 2.2, '#c88bff', 0.25, 0.85)}
${dots(174, 24, 100, 200, 500, 660, 1.4, 3, '#ff9ae0', 0.25, 0.7)}
<g filter="url(#a-void-glow2)">${dots(175, 22, 90, 220, 510, 640, 1.4, 3, '#f0d0ff', 0.3, 0.8)}</g>

<rect width="600" height="800" fill="url(#a-void-vig)"/>
<rect width="600" height="800" fill="#808080" filter="url(#a-void-grain)" opacity=".22" style="mix-blend-mode:overlay"/>
`,
};

/* ———————————————————————— 8 · 绯樱秘境 ———————————————————————— */

const sakura = {
  id: 'sakura',
  name: '绯樱秘境',
  en: 'SAKURA SANCTUM',
  mood: '绯樱 / 神社 / 夜祭',
  body: `
<defs>
  <linearGradient id="a-sakura-sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#07040e"/><stop offset=".3" stop-color="#160a1e"/><stop offset=".55" stop-color="#2e0f2a"/><stop offset=".78" stop-color="#4a1636"/><stop offset="1" stop-color="#180916"/>
  </linearGradient>
  <radialGradient id="a-sakura-moonglow" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#ff9aa4" stop-opacity=".62"/><stop offset=".35" stop-color="#ff647e" stop-opacity=".3"/><stop offset=".7" stop-color="#d0406a" stop-opacity=".12"/><stop offset="1" stop-color="#d0406a" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="a-sakura-moon" cx=".42" cy=".38" r=".76">
    <stop offset="0" stop-color="#fff6ec"/><stop offset=".38" stop-color="#ffe2d4"/><stop offset=".68" stop-color="#ffb4ac"/><stop offset=".88" stop-color="#ff8490"/><stop offset="1" stop-color="#d04a60"/>
  </radialGradient>
  <linearGradient id="a-sakura-torii" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#ff8a66"/><stop offset=".32" stop-color="#ec5646"/><stop offset=".62" stop-color="#c8323c"/><stop offset=".86" stop-color="#8a1f2c"/><stop offset="1" stop-color="#4a0d16"/>
  </linearGradient>
  <linearGradient id="a-sakura-torii-v" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ff9a74"/><stop offset=".4" stop-color="#e04c42"/><stop offset=".8" stop-color="#a82832"/><stop offset="1" stop-color="#6a1420"/>
  </linearGradient>
  <linearGradient id="a-sakura-dark" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2a1222"/><stop offset="1" stop-color="#0a0410"/>
  </linearGradient>
  <linearGradient id="a-sakura-branch" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#3f1c2c"/><stop offset=".5" stop-color="#1e0b18"/><stop offset="1" stop-color="#08030a"/>
  </linearGradient>
  <linearGradient id="a-sakura-stone" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3e2a3c"/><stop offset="1" stop-color="#120b18"/>
  </linearGradient>
  <linearGradient id="a-sakura-step" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#432a40"/><stop offset=".45" stop-color="#2a1630"/><stop offset="1" stop-color="#150a1c"/>
  </linearGradient>
  <linearGradient id="a-sakura-water" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3c1432"/><stop offset=".5" stop-color="#1c0a1e"/><stop offset="1" stop-color="#0a0510"/>
  </linearGradient>
  <linearGradient id="a-sakura-mtn" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3a1230"/><stop offset="1" stop-color="#1a0820"/>
  </linearGradient>
  <radialGradient id="a-sakura-vig" cx=".5" cy=".48" r=".78">
    <stop offset=".42" stop-color="#08030e" stop-opacity="0"/><stop offset=".78" stop-color="#08030e" stop-opacity=".42"/><stop offset="1" stop-color="#05020a" stop-opacity=".9"/>
  </radialGradient>
  <filter id="a-sakura-soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="24"/></filter>
  <filter id="a-sakura-mist" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="a-sakura-glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="a-sakura-glow2" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3.5"/></filter>
  <filter id="a-sakura-grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="71" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/>
  </filter>
</defs>

<rect width="600" height="800" fill="url(#a-sakura-sky)"/>
${dots(211, 80, 8, 8, 592, 330, 0.45, 1.8, '#ffe6f0', 0.18, 0.85)}
<g filter="url(#a-sakura-glow2)">${star4(90, 120, 6, '#fff0f4', 0.85)}${star4(510, 96, 7, '#fff0f4', 0.85)}${star4(430, 190, 4, '#ffe0f0', 0.7)}${star4(160, 220, 4, '#ffe0f0', 0.65)}${star4(540, 260, 4, '#ffe0f0', 0.65)}${star4(60, 260, 4, '#ffe0f0', 0.6)}</g>

<!-- 夜云 -->
<g filter="url(#a-sakura-soft)" opacity=".55">
  <ellipse cx="110" cy="236" rx="150" ry="34" fill="#7a2a52"/>
  <ellipse cx="490" cy="180" rx="140" ry="30" fill="#7a2a52"/>
  <ellipse cx="430" cy="330" rx="120" ry="20" fill="#8a3058"/>
  <ellipse cx="120" cy="360" rx="100" ry="18" fill="#6a2448"/>
</g>

<!-- 绯月 -->
<circle cx="300" cy="462" r="205" fill="url(#a-sakura-moonglow)" opacity=".95"/>
<circle cx="300" cy="462" r="64" fill="url(#a-sakura-moon)"/>
<g fill="#d05a6a" opacity=".3">
  <circle cx="282" cy="446" r="9"/><circle cx="320" cy="438" r="6"/><circle cx="330" cy="470" r="11"/><circle cx="288" cy="480" r="7"/><circle cx="306" cy="496" r="5"/><circle cx="266" cy="466" r="5"/>
</g>
<circle cx="300" cy="462" r="64" fill="none" stroke="#fff0e0" stroke-width="1.6" opacity=".5"/>
<circle cx="300" cy="462" r="78" fill="none" stroke="#ffb0b0" stroke-width="1" opacity=".35" stroke-dasharray="2 7"/>
<g filter="url(#a-sakura-mist)" opacity=".5">
  <ellipse cx="300" cy="404" rx="110" ry="9" fill="#4a1636"/>
  <ellipse cx="250" cy="512" rx="90" ry="9" fill="#5a1a3a"/>
</g>

<!-- 远山与林线 -->
<path d="M0 548 C60 512 110 528 160 498 C200 474 240 510 280 500 C320 490 360 508 400 488 C450 462 500 512 600 494 L600 580 L0 580 Z" fill="url(#a-sakura-mtn)" opacity=".9"/>
<path d="M212 556 C232 530 250 540 268 530 C284 520 300 537 318 528 C336 520 352 540 370 530 C386 522 398 536 410 556 Z" fill="#2a0c26" opacity=".95"/>
<!-- 远塔 -->
<g fill="#1e0a1e">
  <path d="M450 486 C460 474 463 466 465 456 L479 456 C481 466 484 474 494 486 Z"/>
  <path d="M460 456 C466 446 468 440 470 432 L474 432 C476 440 478 446 484 456 Z"/>
  <path d="M467 432 L472 410 L477 432 Z"/>
  <rect x="470" y="470" width="5" height="7" fill="#ffd88f" opacity=".65"/>
</g>
<!-- 水面与月影 -->
<path d="M0 552 C100 546 200 550 300 548 C400 546 500 550 600 546 L600 650 L0 650 Z" fill="url(#a-sakura-water)"/>
<g fill="none" stroke="#ffb0b0" stroke-linecap="round" opacity=".45">
  <path d="M274 536 C288 532 312 540 326 536" stroke-width="3.2"/>
  <path d="M264 548 C284 544 318 552 338 548" stroke-width="3.6"/>
  <path d="M256 562 C282 558 322 566 346 562" stroke-width="4"/>
  <path d="M246 578 C278 574 326 582 354 578" stroke-width="4"/>
  <path d="M236 594 C272 590 330 598 362 594" stroke-width="4"/>
  <path d="M224 612 C264 608 338 616 378 612" stroke-width="4"/>
</g>
<!-- 远桥 -->
<g>
  <path d="M250 566 C272 550 328 550 350 566 L350 574 L250 574 Z" fill="#120716"/>
  <path d="M250 566 C272 550 328 550 350 566" fill="none" stroke="#ff9a9a" stroke-width="1.2" opacity=".35"/>
  <rect x="268" y="552" width="4" height="16" fill="#120716"/><rect x="328" y="552" width="4" height="16" fill="#120716"/>
  <circle cx="262" cy="556" r="7" fill="#ffcf80" opacity=".35" filter="url(#a-sakura-glow)"/><circle cx="262" cy="556" r="2.2" fill="#ffe0a0"/>
  <circle cx="338" cy="556" r="7" fill="#ffcf80" opacity=".35" filter="url(#a-sakura-glow)"/><circle cx="338" cy="556" r="2.2" fill="#ffe0a0"/>
</g>

<!-- 鸟居 -->
<g>
  <g filter="url(#a-sakura-soft)" opacity=".5" fill="#ff5a5a">
    <path d="M222 396 L242 396 L250 594 L218 594 Z"/>
    <path d="M358 396 L378 396 L382 594 L350 594 Z"/>
    <path d="M180 386 L420 386 L420 402 L180 402 Z"/>
    <path d="M134 310 C182 334 238 344 300 344 C362 344 418 334 466 310 L470 334 C420 358 364 368 300 368 C236 368 180 358 130 334 Z"/>
  </g>
  <!-- 柱 -->
  <path d="M222 396 L242 396 L250 594 L218 594 Z" fill="url(#a-sakura-torii)"/>
  <path d="M236 396 L242 396 L250 594 L242 594 Z" fill="#4a0f1c" opacity=".6"/>
  <path d="M224 400 L220 590" stroke="#ffc4a8" stroke-width="1.8" opacity=".5"/>
  <path d="M358 396 L378 396 L382 594 L350 594 Z" fill="url(#a-sakura-torii)"/>
  <path d="M372 396 L378 396 L382 594 L374 594 Z" fill="#4a0f1c" opacity=".6"/>
  <path d="M356 400 L348 590" stroke="#ffcfb8" stroke-width="2" opacity=".55"/>
  <!-- 贯（下横梁） -->
  <path d="M180 386 L420 386 L420 402 L180 402 Z" fill="url(#a-sakura-torii-v)"/>
  <rect x="172" y="384" width="12" height="20" rx="2" fill="#1a0a14"/>
  <rect x="416" y="384" width="12" height="20" rx="2" fill="#1a0a14"/>
  <path d="M180 386 L420 386" stroke="#ffc4a8" stroke-width="1.8" opacity=".5"/>
  <path d="M182 402 L418 402" stroke="#3a0c16" stroke-width="2.4" opacity=".7"/>
  <!-- 额束与扁额 -->
  <rect x="296" y="358" width="8" height="30" fill="#c23a40"/>
  <rect x="276" y="360" width="48" height="28" rx="3" fill="#1a0b14" stroke="#e8b45a" stroke-width="2"/>
  <rect x="280" y="364" width="40" height="20" rx="2" fill="none" stroke="#e8b45a" stroke-width="1" opacity=".45"/>
  ${blossom(300, 374, 8.5, '#ffd27a', '#fff3c8', 0.95)}
  <!-- 笠木（顶梁） -->
  <path d="M134 306 C182 332 238 342 300 342 C362 342 418 332 466 306 L470 330 C420 354 364 364 300 364 C236 364 180 354 130 330 Z" fill="url(#a-sakura-torii-v)"/>
  <path d="M132 300 C182 326 238 336 300 336 C362 336 418 326 468 300 L468 312 C418 338 362 348 300 348 C238 348 182 338 132 312 Z" fill="url(#a-sakura-dark)"/>
  <path d="M136 304 C184 328 238 338 300 338 C362 338 416 328 464 304" fill="none" stroke="#ffb8a0" stroke-width="2.4" opacity=".6"/>
  <path d="M136 330 C184 352 240 360 300 360 C360 360 416 352 464 330" fill="none" stroke="#6a1420" stroke-width="2.4" opacity=".6"/>
  <path d="M144 318 C190 340 242 350 300 350 C358 350 410 340 456 318" fill="none" stroke="#ffe0c0" stroke-width="1.2" opacity=".3"/>
  <!-- 柱基 -->
  <path d="M212 594 L256 594 L260 608 L208 608 Z" fill="#241722"/>
  <path d="M344 594 L388 594 L392 608 L340 608 Z" fill="#241722"/>
  <path d="M212 594 L256 594" stroke="#ffb8a0" stroke-width="1.8" opacity=".45"/>
  <path d="M344 594 L388 594" stroke="#ffb8a0" stroke-width="1.8" opacity=".45"/>
  <path d="M236 600 L236 604 M250 600 L250 604 M364 600 L364 604 M350 600 L350 604" stroke="#0a0610" stroke-width="2" opacity=".6"/>
</g>

<!-- 石阶 -->
<g>
  <path d="M234 604 L366 604 L376 616 L224 616 Z" fill="url(#a-sakura-step)"/>
  <path d="M218 616 L382 616 L394 634 L206 634 Z" fill="url(#a-sakura-step)"/>
  <path d="M200 634 L400 634 L414 656 L186 656 Z" fill="url(#a-sakura-step)"/>
  <path d="M180 656 L420 656 L438 686 L162 686 Z" fill="url(#a-sakura-step)"/>
  <path d="M154 686 L446 686 L470 726 L130 726 Z" fill="url(#a-sakura-step)"/>
  <path d="M122 726 L478 726 L508 776 L92 776 Z" fill="url(#a-sakura-step)"/>
  <path d="M82 776 L518 776 L550 800 L50 800 Z" fill="#0c0612"/>
  <g fill="none" stroke="#ffb4a8" stroke-linecap="round">
    <path d="M234 604 L366 604" stroke-width="2.4" opacity=".5"/>
    <path d="M218 616 L382 616" stroke-width="2.2" opacity=".42"/>
    <path d="M200 634 L400 634" stroke-width="2" opacity=".35"/>
    <path d="M180 656 L420 656" stroke-width="2" opacity=".3"/>
    <path d="M154 686 L446 686" stroke-width="2" opacity=".24"/>
    <path d="M122 726 L478 726" stroke-width="2" opacity=".18"/>
  </g>
  <g fill="none" stroke="#0a0610" stroke-width="2" opacity=".55">
    <path d="M244 606 L240 614 M354 606 L358 614 M230 620 L226 630 M370 620 L374 630 M216 640 L212 652 M384 640 L388 652 M198 662 L192 680 M402 662 L408 680"/>
  </g>
  <ellipse cx="300" cy="680" rx="130" ry="60" fill="#ff7a80" opacity=".12" filter="url(#a-sakura-soft)"/>
  <ellipse cx="300" cy="700" rx="80" ry="40" fill="#ffcf80" opacity=".1" filter="url(#a-sakura-soft)"/>
  ${petals(213, 26, 200, 606, 400, 790, 2.5, 5, ['#ffc2d4', '#ff9ab4', '#ffe4ec'], 0.45, 0.85)}
</g>

<!-- 石灯笼（左右各一） -->
<g>
  <circle cx="112" cy="590" r="48" fill="#ffb45a" opacity=".32" filter="url(#a-sakura-soft)"/>
  <path d="M94 656 L130 656 L126 640 L98 640 Z" fill="#1c1220"/>
  <path d="M106 640 L118 640 L116 608 L108 608 Z" fill="#2a1c2c"/>
  <path d="M96 606 L128 606 L132 592 L92 592 Z" fill="#241722"/>
  <rect x="96" y="576" width="32" height="20" rx="3" fill="#1a101c"/>
  <rect x="100" y="580" width="9" height="13" fill="#ffd88a"/>
  <rect x="115" y="580" width="9" height="13" fill="#ffd88a"/>
  <path d="M88 578 L112 558 L136 578 Z" fill="#1c101c"/>
  <path d="M88 578 L112 558 L136 578" fill="none" stroke="#ffb0a0" stroke-width="1.6" opacity=".55"/>
  <path d="M112 558 L112 546" stroke="#2a1c2c" stroke-width="3"/>
  <circle cx="112" cy="544" r="4" fill="#ffcf80"/>
  <circle cx="112" cy="588" r="28" fill="#ffcf80" opacity=".4" filter="url(#a-sakura-glow)"/>
  <ellipse cx="112" cy="658" rx="36" ry="9" fill="#ffcf80" opacity=".22" filter="url(#a-sakura-soft)"/>
  <path d="M92 592 L132 592 M96 606 L128 606" stroke="#ffb0a0" stroke-width="1" opacity=".35"/>
  <path d="M102 640 L122 640 M100 652 L124 652" stroke="#ffb0a0" stroke-width="1" opacity=".25"/>
</g>
<g transform="translate(600 0) scale(-1 1)">
  <circle cx="112" cy="590" r="48" fill="#ffb45a" opacity=".32" filter="url(#a-sakura-soft)"/>
  <path d="M94 656 L130 656 L126 640 L98 640 Z" fill="#1c1220"/>
  <path d="M106 640 L118 640 L116 608 L108 608 Z" fill="#2a1c2c"/>
  <path d="M96 606 L128 606 L132 592 L92 592 Z" fill="#241722"/>
  <rect x="96" y="576" width="32" height="20" rx="3" fill="#1a101c"/>
  <rect x="100" y="580" width="9" height="13" fill="#ffd88a"/>
  <rect x="115" y="580" width="9" height="13" fill="#ffd88a"/>
  <path d="M88 578 L112 558 L136 578 Z" fill="#1c101c"/>
  <path d="M88 578 L112 558 L136 578" fill="none" stroke="#ffb0a0" stroke-width="1.6" opacity=".55"/>
  <path d="M112 558 L112 546" stroke="#2a1c2c" stroke-width="3"/>
  <circle cx="112" cy="544" r="4" fill="#ffcf80"/>
  <circle cx="112" cy="588" r="28" fill="#ffcf80" opacity=".4" filter="url(#a-sakura-glow)"/>
  <ellipse cx="112" cy="658" rx="36" ry="9" fill="#ffcf80" opacity=".22" filter="url(#a-sakura-soft)"/>
  <path d="M92 592 L132 592 M96 606 L128 606" stroke="#ffb0a0" stroke-width="1" opacity=".35"/>
  <path d="M102 640 L122 640 M100 652 L124 652" stroke="#ffb0a0" stroke-width="1" opacity=".25"/>
</g>

<!-- 樱枝 -->
<g>
  <!-- 左枝 -->
  <path d="M-20 350 C40 330 74 310 100 276 C126 244 160 226 198 206 C234 188 262 168 286 142 C296 154 282 176 258 192 C228 212 196 226 168 246 C140 268 118 300 92 336 C60 366 22 382 -20 394 Z" fill="url(#a-sakura-branch)"/>
  <g fill="none" stroke="#1e0b18" stroke-linecap="round">
    <path d="M150 226 C140 194 126 172 104 152" stroke-width="7"/>
    <path d="M220 192 C232 162 250 142 274 126" stroke-width="6"/>
    <path d="M78 302 C62 272 46 252 28 238" stroke-width="7"/>
    <path d="M196 206 C214 190 240 178 262 176" stroke-width="5"/>
    <path d="M132 260 C112 232 96 220 78 210" stroke-width="5"/>
    <path d="M270 160 C286 156 300 146 312 132" stroke-width="4"/>
  </g>
  <path d="M-10 344 C50 324 80 300 104 270 C132 238 166 220 204 200 C238 182 264 164 286 144" fill="none" stroke="#ffb0b8" stroke-width="1.8" opacity=".35"/>
</g>
<g transform="translate(600 0) scale(-1 1)">
  <path d="M-20 350 C40 330 74 310 100 276 C126 244 160 226 198 206 C234 188 262 168 286 142 C296 154 282 176 258 192 C228 212 196 226 168 246 C140 268 118 300 92 336 C60 366 22 382 -20 394 Z" fill="url(#a-sakura-branch)"/>
  <g fill="none" stroke="#1e0b18" stroke-linecap="round">
    <path d="M150 226 C140 194 126 172 104 152" stroke-width="7"/>
    <path d="M220 192 C232 162 250 142 274 126" stroke-width="6"/>
    <path d="M78 302 C62 272 46 252 28 238" stroke-width="7"/>
    <path d="M196 206 C214 190 240 178 262 176" stroke-width="5"/>
    <path d="M132 260 C112 232 96 220 78 210" stroke-width="5"/>
    <path d="M270 160 C286 156 300 146 312 132" stroke-width="4"/>
  </g>
  <path d="M-10 344 C50 324 80 300 104 270 C132 238 166 220 204 200 C238 182 264 164 286 144" fill="none" stroke="#ffb0b8" stroke-width="1.8" opacity=".35"/>
</g>

<!-- 顶部细枝 -->
<g fill="none" stroke="#1e0b18" stroke-linecap="round">
  <path d="M300 154 C298 118 302 84 300 44" stroke-width="7"/>
  <path d="M300 104 C282 88 264 78 244 70" stroke-width="5"/>
  <path d="M300 96 C324 78 342 68 362 62" stroke-width="5"/>
  <path d="M300 132 C288 118 278 108 264 102" stroke-width="4"/>
  <path d="M300 132 C314 116 326 106 338 100" stroke-width="4"/>
  <path d="M300 72 C288 58 276 48 260 42" stroke-width="4"/>
  <path d="M300 64 C314 52 328 44 344 40" stroke-width="4"/>
</g>

<!-- 花簇 -->
<g>
  <g filter="url(#a-sakura-soft)" opacity=".24" fill="#ff86a8">
    <ellipse cx="60" cy="252" rx="56" ry="34"/><ellipse cx="540" cy="252" rx="56" ry="34"/>
    <ellipse cx="180" cy="150" rx="46" ry="26"/><ellipse cx="420" cy="150" rx="46" ry="26"/>
    <ellipse cx="300" cy="84" rx="62" ry="20"/>
  </g>
  <!-- 暗叶底：碎叶铺陈，避免大色块 -->
  <g opacity=".4" fill="#2a0d1c">
    <ellipse cx="60" cy="264" rx="40" ry="26"/><ellipse cx="540" cy="264" rx="40" ry="26"/>
    <ellipse cx="176" cy="158" rx="44" ry="22"/><ellipse cx="424" cy="158" rx="44" ry="22"/>
    <ellipse cx="300" cy="74" rx="64" ry="18"/>
    <ellipse cx="88" cy="232" rx="30" ry="18"/><ellipse cx="512" cy="232" rx="30" ry="18"/>
  </g>
  ${leaves(219, 46, 60, 262, 64, 46, ['#2a0d1c', '#3a1226', '#1e0814', '#4a1830'], 0.72, 0.95, 8, 18, 0.5)}
  ${leaves(320, 46, 540, 262, 64, 46, ['#2a0d1c', '#3a1226', '#1e0814', '#4a1830'], 0.72, 0.95, 8, 18, 0.5)}
  ${leaves(321, 36, 160, 186, 76, 34, ['#2a0d1c', '#3a1226', '#1e0814', '#4a1830'], 0.72, 0.95, 8, 17, 0.5)}
  ${leaves(322, 36, 440, 186, 76, 34, ['#2a0d1c', '#3a1226', '#1e0814', '#4a1830'], 0.72, 0.95, 8, 17, 0.5)}
  ${leaves(323, 40, 300, 74, 104, 28, ['#2a0d1c', '#3a1226', '#1e0814', '#4a1830'], 0.72, 0.95, 8, 18, 0.5)}
  ${leaves(324, 20, 300, 114, 62, 18, ['#2a0d1c', '#3a1226', '#1e0814'], 0.72, 0.95, 7, 15, 0.5)}
  ${leaves(325, 22, 70, 308, 44, 22, ['#2a0d1c', '#3a1226', '#1e0814'], 0.72, 0.95, 8, 17, 0.5)}
  ${leaves(326, 22, 530, 308, 44, 22, ['#2a0d1c', '#3a1226', '#1e0814'], 0.72, 0.95, 8, 17, 0.5)}
  ${leaves(221, 44, 56, 262, 60, 44, ['#ffd3dd', '#ffb0c4', '#ff86a8', '#ffe8ee', '#f27a9c'], 0.45, 0.95, 5, 12, 0.5)}
  ${leaves(222, 44, 544, 262, 60, 44, ['#ffd3dd', '#ffb0c4', '#ff86a8', '#ffe8ee', '#f27a9c'], 0.45, 0.95, 5, 12, 0.5)}
  ${leaves(223, 38, 160, 186, 70, 32, ['#ffd3dd', '#ffb0c4', '#ff86a8', '#ffe8ee', '#f27a9c'], 0.45, 0.95, 5, 12, 0.5)}
  ${leaves(224, 38, 440, 186, 70, 32, ['#ffd3dd', '#ffb0c4', '#ff86a8', '#ffe8ee', '#f27a9c'], 0.45, 0.95, 5, 12, 0.5)}
  ${leaves(225, 30, 300, 74, 100, 26, ['#ffd3dd', '#ffb0c4', '#ff86a8', '#ffe8ee', '#f27a9c'], 0.45, 0.95, 5, 11, 0.5)}
  ${leaves(226, 30, 300, 116, 60, 18, ['#ffd3dd', '#ffb0c4', '#ff86a8', '#ffe8ee', '#f27a9c'], 0.45, 0.95, 5, 11, 0.5)}
  ${leaves(227, 16, 60, 310, 40, 18, ['#ffd3dd', '#ffb0c4', '#ff86a8', '#ffe8ee'], 0.45, 0.9, 5, 11, 0.5)}
  ${leaves(228, 16, 540, 310, 40, 18, ['#ffd3dd', '#ffb0c4', '#ff86a8', '#ffe8ee'], 0.45, 0.9, 5, 11, 0.5)}
  <!-- 亮花 -->
  <g>
    ${blossom(40, 258, 11, '#fff0f4', '#ffd27a', 0.96)}${blossom(76, 238, 9, '#ffd3dd', '#ffd27a', 0.95)}${blossom(106, 210, 10, '#ffc2d4', '#ffe0a0', 0.95)}${blossom(140, 194, 9, '#fff0f4', '#ffd27a', 0.94)}${blossom(178, 164, 11, '#ffd3dd', '#ffd27a', 0.96)}${blossom(216, 146, 9, '#ffc2d4', '#ffe0a0', 0.94)}${blossom(256, 126, 10, '#fff0f4', '#ffd27a', 0.95)}${blossom(292, 108, 8, '#ffd3dd', '#ffd27a', 0.92)}${blossom(60, 300, 9, '#ffc2d4', '#ffe0a0', 0.93)}${blossom(118, 260, 8, '#fff0f4', '#ffd27a', 0.92)}${blossom(152, 228, 8, '#ffb0c4', '#ffe0a0', 0.9)}
    ${blossom(560, 258, 11, '#fff0f4', '#ffd27a', 0.96)}${blossom(524, 238, 9, '#ffd3dd', '#ffd27a', 0.95)}${blossom(494, 210, 10, '#ffc2d4', '#ffe0a0', 0.95)}${blossom(460, 194, 9, '#fff0f4', '#ffd27a', 0.94)}${blossom(422, 164, 11, '#ffd3dd', '#ffd27a', 0.96)}${blossom(384, 146, 9, '#ffc2d4', '#ffe0a0', 0.94)}${blossom(344, 126, 10, '#fff0f4', '#ffd27a', 0.95)}${blossom(308, 108, 8, '#ffd3dd', '#ffd27a', 0.92)}${blossom(540, 300, 9, '#ffc2d4', '#ffe0a0', 0.93)}${blossom(482, 260, 8, '#fff0f4', '#ffd27a', 0.92)}${blossom(448, 228, 8, '#ffb0c4', '#ffe0a0', 0.9)}
    ${blossom(250, 78, 9, '#fff0f4', '#ffd27a', 0.92)}${blossom(300, 62, 11, '#ffd3dd', '#ffd27a', 0.95)}${blossom(352, 80, 9, '#fff0f4', '#ffd27a', 0.92)}${blossom(190, 108, 8, '#ffc2d4', '#ffe0a0', 0.9)}${blossom(412, 108, 8, '#ffc2d4', '#ffe0a0', 0.9)}${blossom(330, 146, 8, '#ffd3dd', '#ffd27a', 0.9)}${blossom(270, 150, 8, '#ffd3dd', '#ffd27a', 0.9)}
  </g>
  <g filter="url(#a-sakura-glow2)">${star4(70, 246, 5, '#fff6dc', .9)}${star4(206, 138, 6, '#fff6dc', .9)}${star4(380, 138, 5, '#fff6dc', .85)}${star4(530, 244, 5, '#fff6dc', .85)}${star4(300, 50, 6, '#fff6dc', .9)}${star4(120, 198, 4, '#ffe6c8', .8)}${star4(478, 200, 4, '#ffe6c8', .8)}</g>
</g>

<!-- 飘落花瓣 -->
${petals(231, 44, 30, 170, 570, 770, 2.5, 6, ['#ffd3dd', '#ffb0c4', '#ff86a8', '#ffe8ee', '#f27a9c'], 0.45, 0.9)}
<g filter="url(#a-sakura-mist)" opacity=".8">${petals(232, 8, 20, 640, 580, 790, 8, 13, ['#ffc2d4', '#ff9ab4', '#ffe4ec'], 0.5, 0.8)}</g>

<!-- 前景岩角与灯火 -->
<g>
  <path d="M0 760 C28 742 56 750 72 772 C84 788 92 800 96 800 L0 800 Z" fill="#08040e"/>
  <path d="M0 760 C28 742 56 750 72 772" fill="none" stroke="#ff9aa8" stroke-width="1.6" opacity=".3"/>
  <path d="M600 756 C572 740 548 748 534 770 C522 788 514 800 510 800 L600 800 Z" fill="#08040e"/>
  <path d="M600 756 C572 740 548 748 534 770" fill="none" stroke="#ff9aa8" stroke-width="1.6" opacity=".3"/>
  <g filter="url(#a-sakura-soft)" opacity=".3">
    <ellipse cx="300" cy="742" rx="220" ry="24" fill="#ff8a9a"/>
  </g>
  <g filter="url(#a-sakura-glow2)">${dots(216, 26, 80, 520, 520, 720, 0.8, 2.2, '#ffe0a0', 0.35, 0.9)}</g>
  ${dots(217, 20, 100, 280, 500, 560, 1.2, 2.6, '#ffe6c8', 0.15, 0.55)}
</g>

<rect width="600" height="800" fill="url(#a-sakura-vig)"/>
<rect width="600" height="800" fill="#808080" filter="url(#a-sakura-grain)" opacity=".22" style="mix-blend-mode:overlay"/>
`,
};

export const ART = { astral, ember, verdant, tide, frost, clockwork, void: voidArt, sakura };
