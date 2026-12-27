// 牌匠 CARDWRIGHT — card renderer.
// Pure SVG string renderer: 750 × 1050 card (63 × 88 mm), 3 layouts, 5 themes,
// 8 patterns, built-in / uploaded art, auto-fitting abilities, free text layers.
// Everything is self-contained so the same markup can be shown on screen,
// thumbnailed in the deck rail, rasterised for PNG export, or printed.

import { iconInner } from './icons.js';
import { RARITY_OPTIONS } from './presets.js';
import { ART } from './art.js';

export const CARD_W = 750;
export const CARD_H = 1050;

// ---------------------------------------------------------------------------
// Fonts
// ---------------------------------------------------------------------------

export const FONT = {
  serif: `"Noto Serif SC", "Songti SC", "STSong", "SimSun", serif`,
  sans: `"Noto Sans SC", "Microsoft YaHei", "PingFang SC", "DengXian", sans-serif`,
  display: `"Palatino Linotype", "Book Antiqua", "Noto Serif SC", "Songti SC", Georgia, serif`,
  mono: `"JetBrains Mono", "Noto Sans SC", Consolas, monospace`,
  number: `"Palatino Linotype", "Noto Serif SC", Georgia, serif`,
};

export const CUSTOM_FONTS = {
  serif: { id: 'serif', name: '雅宋', stack: FONT.serif },
  sans: { id: 'sans', name: '现代', stack: FONT.sans },
  display: { id: 'display', name: '西文衬线', stack: FONT.display },
  mono: { id: 'mono', name: '等宽', stack: FONT.mono },
};

const FONT_WEIGHTS = [400, 500, 600, 700, 800, 900];
const ALIGNMENTS = ['left', 'center', 'right'];

// ---------------------------------------------------------------------------
// Themes
// ---------------------------------------------------------------------------

const THEME_LIST = [
  {
    id: 'midnight',
    name: '星夜',
    en: 'MIDNIGHT',
    note: '深蓝夜空 · 黄铜星辉',
    swatch: ['#0a1020', '#1b2a4a', '#c59d57', '#f4edde'],
    frame: ['#0a1020', '#1b2a4a'],
    frameEdge: '#070b14',
    paper: ['#f4edde', '#e7dbc2'],
    paperEdge: '#d3c4a5',
    ink: '#261f18',
    inkSoft: '#6a5b47',
    inkMuted: '#84755f',
    accent: '#c59d57',
    accentHi: '#f1d391',
    accentDeep: '#83602a',
    accentInk: '#22180b',
    panel: '#eee4d0',
    panelStroke: '#cdb991',
    onArt: '#fbf6ea',
    onArtSoft: '#ddd2bf',
    onArtMuted: '#c4b9a4',
    scrim: '#070b16',
    light: '#e6c98d',
    patternColor: '#e7cf9b',
    paperPattern: '#a98b55',
    glow: '#d9bd85',
  },
  {
    id: 'ember',
    name: '赤烬',
    en: 'EMBER',
    note: '熔岩暗红 · 余烬流金',
    swatch: ['#1d0c0d', '#3a1716', '#d9a25c', '#f5ead8'],
    frame: ['#1d0c0d', '#3a1716'],
    frameEdge: '#120607',
    paper: ['#f5ead8', '#ead4b6'],
    paperEdge: '#d5bd99',
    ink: '#2a1a12',
    inkSoft: '#6f4f39',
    inkMuted: '#8b7058',
    accent: '#d9a25c',
    accentHi: '#ffd9a0',
    accentDeep: '#9a4b25',
    accentInk: '#26140a',
    panel: '#f0e0c8',
    panelStroke: '#d1b48a',
    onArt: '#fdf3e4',
    onArtSoft: '#ead6bc',
    onArtMuted: '#cbb89f',
    scrim: '#130606',
    light: '#ffb174',
    patternColor: '#f0c081',
    paperPattern: '#b16c3b',
    glow: '#f0a05a',
  },
  {
    id: 'verdant',
    name: '苍森',
    en: 'VERDANT',
    note: '苔绿幽林 · 古金微光',
    swatch: ['#091a13', '#17382a', '#c7b072', '#f3eedc'],
    frame: ['#091a13', '#17382a'],
    frameEdge: '#050f0b',
    paper: ['#f3eedc', '#e7dfc5'],
    paperEdge: '#cfc5a8',
    ink: '#1e2a20',
    inkSoft: '#596b56',
    inkMuted: '#788775',
    accent: '#c7b072',
    accentHi: '#f0dda8',
    accentDeep: '#536b3c',
    accentInk: '#1b2114',
    panel: '#ece5d0',
    panelStroke: '#c9bea0',
    onArt: '#f7f4e8',
    onArtSoft: '#d6d9c4',
    onArtMuted: '#bdc2ad',
    scrim: '#06130e',
    light: '#8ad6aa',
    patternColor: '#e8d69a',
    paperPattern: '#889a57',
    glow: '#8ad6aa',
  },
  {
    id: 'frost',
    name: '霜境',
    en: 'FROST',
    note: '冰蓝长夜 · 霜银冷光',
    swatch: ['#0b1a26', '#1b394c', '#b9d2d8', '#f0f4f3'],
    frame: ['#0b1a26', '#1b394c'],
    frameEdge: '#06121a',
    paper: ['#f0f4f3', '#dfe9e8'],
    paperEdge: '#c6d6d6',
    ink: '#1b2a31',
    inkSoft: '#54707b',
    inkMuted: '#728a92',
    accent: '#b9d2d8',
    accentHi: '#f3fbfc',
    accentDeep: '#3b6676',
    accentInk: '#0d1c20',
    panel: '#e8efef',
    panelStroke: '#bfd0d2',
    onArt: '#f2fbfd',
    onArtSoft: '#d4e5ea',
    onArtMuted: '#b6c9cf',
    scrim: '#07141c',
    light: '#8ad2ef',
    patternColor: '#d8ecf0',
    paperPattern: '#7fa3ad',
    glow: '#8ad2ef',
  },
  {
    id: 'ivory',
    name: '古籍',
    en: 'IVORY',
    note: '皮面古卷 · 温润羊皮纸',
    swatch: ['#b59a70', '#876b45', '#7b5a2a', '#fbf4e2'],
    frame: ['#b59a70', '#876b45'],
    frameEdge: '#5f4a2c',
    paper: ['#fbf4e2', '#f0e3c6'],
    paperEdge: '#dccba9',
    ink: '#2b241b',
    inkSoft: '#71624c',
    inkMuted: '#8b7a63',
    accent: '#b08a4a',
    accentHi: '#f8e5b8',
    accentDeep: '#7b5a2a',
    accentInk: '#22180b',
    panel: '#f4ead4',
    panelStroke: '#d2bd98',
    onArt: '#f8efdc',
    onArtSoft: '#e2d6bf',
    onArtMuted: '#c9bca5',
    scrim: '#1a130d',
    light: '#e6c68a',
    patternColor: '#f2debb',
    paperPattern: '#9c7c4c',
    glow: '#e6c68a',
  },
];

export const THEMES = Object.fromEntries(THEME_LIST.map((t) => [t.id, t]));
export const THEME_ORDER = THEME_LIST.map((t) => t.id);

// ---------------------------------------------------------------------------
// Layout / shape / rarity / pattern metadata
// ---------------------------------------------------------------------------

export const LAYOUT_OPTIONS = [
  { id: 'fullart', name: '满幅', en: 'FULL ART', desc: '插画铺满卡面，电影感构图，适合英雄与随从。', icon: 'image' },
  { id: 'archive', name: '典藏', en: 'ARCHIVE', desc: '拱窗插画与纸感文字区，适合法术与事件。', icon: 'bookOpen' },
  { id: 'relic', name: '圆章', en: 'RELIC', desc: '圆形藏品画框与典藏版式，适合装备与奇物。', icon: 'compass' },
];

export const ART_SHAPE_OPTIONS = [
  { id: 'arch', name: '拱形', icon: 'bookOpen' },
  { id: 'rounded', name: '圆角', icon: 'layout' },
  { id: 'circle', name: '正圆', icon: 'compass' },
];

export const PATTERN_OPTIONS = [
  { id: 'none', name: '无纹样' },
  { id: 'stars', name: '星屑' },
  { id: 'constellation', name: '星图' },
  { id: 'runes', name: '符文' },
  { id: 'clouds', name: '云纹' },
  { id: 'waves', name: '潮汐' },
  { id: 'grid', name: '菱格' },
  { id: 'floral', name: '花枝' },
  { id: 'circuit', name: '机枢' },
];

const RARITY_PIPS = { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 };

export const RARITY_META = Object.fromEntries(
  (RARITY_OPTIONS || []).map((r) => [r.id, { ...r, pips: RARITY_PIPS[r.id] || 1 }]),
);
export const RARITY_ORDER = (RARITY_OPTIONS || []).map((r) => r.id);

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

const val = (v) => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Math.round(Number(v)) : null);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const num = (v, fallback) => (Number.isFinite(Number(v)) ? Number(v) : fallback);

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
const escapeAttr = escapeXml;

const SAFE_LAYOUTS = ['fullart', 'archive', 'relic'];
const SAFE_SHAPES = ['arch', 'rounded', 'circle'];
const SAFE_PATTERNS = ['none', 'stars', 'constellation', 'runes', 'clouds', 'waves', 'grid', 'floral', 'circuit'];
const SAFE_HIDDEN = ['art', 'pattern', 'cost', 'stats', 'rarity', 'title', 'typeLine', 'traits', 'abilities', 'flavor', 'footer', 'collection'];

function safeColor(value, fallback) {
  const s = String(value ?? '').trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
  if (/^rgba?\([\d\s.,%]+\)$/.test(s)) return s;
  if (/^(white|black|currentColor)$/.test(s)) return s;
  return fallback;
}

function safeUpload(value) {
  const s = String(value ?? '');
  if (/^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(s) && s.length < 26 * 1024 * 1024) return s;
  return null;
}

const ID_COUNTER = { n: 0 };

export function nextId(prefix = 'card') {
  ID_COUNTER.n += 1;
  return `${prefix}-${Date.now().toString(36)}-${ID_COUNTER.n.toString(36)}`;
}

// ---------------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------------

export const DEFAULT_CARD = {
  id: 'card',
  title: '未命名卡牌',
  typeLine: '英雄 · 星界',
  rarity: 'common',
  cost: null,
  attack: null,
  health: null,
  layout: 'fullart',
  theme: 'midnight',
  collection: '星陨纪元',
  footer: '',
  flavor: '',
  art: { asset: 'astral', upload: null, shape: 'arch', zoom: 1, x: 0, y: 0 },
  pattern: 'none',
  patternOpacity: 0.22,
  traits: [],
  abilities: [],
  customTexts: [],
  hidden: [],
};

export function normalizeCustomText(raw = {}, index = 0) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    id: String(src.id || `t-${index + 1}`),
    text: String(src.text ?? ''),
    x: clamp(num(src.x, 275), -200, 900),
    y: clamp(num(src.y, 500), -200, 1100),
    width: clamp(num(src.width, 200), 40, 720),
    fontSize: clamp(num(src.fontSize, 22), 10, 96),
    font: CUSTOM_FONTS[src.font] ? src.font : 'serif',
    color: safeColor(src.color, '#f3d79b'),
    weight: FONT_WEIGHTS.includes(Number(src.weight)) ? Number(src.weight) : 700,
    italic: !!src.italic,
    align: ALIGNMENTS.includes(src.align) ? src.align : 'center',
    letterSpacing: clamp(num(src.letterSpacing, 0), -2, 14),
    hidden: !!src.hidden,
  };
}

export function normalizeCard(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const a = src.art && typeof src.art === 'object' ? src.art : {};
  const asset = Object.prototype.hasOwnProperty.call(ART, a.asset) ? a.asset : 'astral';
  const abilities = Array.isArray(src.abilities)
    ? src.abilities.slice(0, 6).map((ab) => ({
        icon: typeof ab?.icon === 'string' ? ab.icon : 'spark',
        name: String(ab?.name ?? '').slice(0, 40),
        text: String(ab?.text ?? '').slice(0, 320),
      }))
    : [];
  const traits = Array.isArray(src.traits)
    ? src.traits.map((t) => String(t ?? '').trim()).filter(Boolean).slice(0, 8).map((t) => t.slice(0, 12))
    : [];
  const customTexts = Array.isArray(src.customTexts)
    ? src.customTexts.slice(0, 16).map((c, i) => normalizeCustomText(c, i))
    : [];
  const hidden = Array.isArray(src.hidden)
    ? [...new Set(src.hidden.filter((h) => typeof h === 'string' && (SAFE_HIDDEN.includes(h) || h.startsWith('custom:'))))]
    : [];
  return {
    id: String(src.id || 'card'),
    title: String(src.title ?? DEFAULT_CARD.title).slice(0, 60),
    typeLine: String(src.typeLine ?? '').slice(0, 48),
    rarity: RARITY_META[src.rarity] ? src.rarity : 'common',
    cost: val(src.cost),
    attack: val(src.attack),
    health: val(src.health),
    layout: SAFE_LAYOUTS.includes(src.layout) ? src.layout : 'fullart',
    theme: THEMES[src.theme] ? src.theme : 'midnight',
    collection: String(src.collection ?? '').slice(0, 48),
    footer: String(src.footer ?? '').slice(0, 64),
    flavor: String(src.flavor ?? '').slice(0, 160),
    art: {
      asset,
      upload: safeUpload(a.upload),
      shape: SAFE_SHAPES.includes(a.shape) ? a.shape : 'arch',
      zoom: clamp(num(a.zoom, 1), 1, 2.2),
      x: clamp(num(a.x, 0), -1, 1),
      y: clamp(num(a.y, 0), -1, 1),
    },
    pattern: SAFE_PATTERNS.includes(src.pattern) ? src.pattern : 'none',
    patternOpacity: clamp(num(src.patternOpacity, 0.22), 0, 0.6),
    traits,
    abilities,
    customTexts,
    hidden,
  };
}

// ---------------------------------------------------------------------------
// Text measurement & wrapping
// ---------------------------------------------------------------------------

let _measureCtx = null;
function getMeasureCtx() {
  if (_measureCtx) return _measureCtx;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    _measureCtx = canvas.getContext('2d');
  }
  return _measureCtx;
}

function fontCss(weight, size, family = FONT.serif, italic = false) {
  return `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;
}

function measureWidth(text, weight, size, family = FONT.serif, italic = false, letterSpacing = 0) {
  const str = String(text ?? '');
  if (!str) return 0;
  const ctx = getMeasureCtx();
  let w = 0;
  try {
    if (ctx) {
      ctx.font = fontCss(weight, size, family, italic);
      w = ctx.measureText(str).width;
    } else {
      w = [...str].reduce((sum, ch) => sum + (isCJK(ch) ? size : size * 0.55), 0);
    }
  } catch {
    w = [...str].length * size * 0.9;
  }
  return w + Math.max(0, [...str].length - 1) * letterSpacing;
}

function isCJK(ch) {
  return /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/.test(ch);
}

function tokenize(text) {
  const tokens = [];
  let latin = '';
  const flush = () => {
    if (latin) {
      tokens.push(latin);
      latin = '';
    }
  };
  for (const ch of text) {
    if (ch === ' ' || ch === '\t') {
      flush();
      tokens.push(' ');
    } else if (isCJK(ch)) {
      flush();
      tokens.push(ch);
    } else {
      latin += ch;
    }
  }
  flush();
  return tokens;
}

/**
 * Wrap mixed CJK / Latin text to a pixel width. Returns an array of lines
 * (possibly containing empty strings for explicit blank lines).
 */
export function wrapText(text, maxWidth, font, letterSpacing = 0) {
  const raw = String(text ?? '');
  if (!raw.trim()) return [];
  const ctx = getMeasureCtx();
  const widthOf = (s) => {
    if (ctx) {
      try {
        ctx.font = font;
        return ctx.measureText(s).width + Math.max(0, [...s].length - 1) * letterSpacing;
      } catch {
        /* fall through */
      }
    }
    return [...s].reduce((sum, ch) => sum + (isCJK(ch) ? 16 : 8), 0) + Math.max(0, [...s].length - 1) * letterSpacing;
  };
  const closingPunct = '，。！？；：、）》」』】…,.!?;:%)]}';
  const lines = [];
  const paragraphs = raw.replace(/\r\n?/g, '\n').split('\n');

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const tokens = tokenize(para);
    let line = '';
    for (const token of tokens) {
      if (token === ' ') {
        if (line && widthOf(line + ' ') <= maxWidth) line += ' ';
        continue;
      }
      const candidate = line + token;
      if (widthOf(candidate) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (widthOf(token) > maxWidth) {
        // A single long word: break it by characters.
        if (line) {
          lines.push(line.trimEnd());
          line = '';
        }
        let chunk = '';
        for (const ch of [...token]) {
          if (chunk && widthOf(chunk + ch) > maxWidth) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        line = chunk;
        continue;
      }
      if (closingPunct.includes(token) && line) {
        line += token;
        lines.push(line.trimEnd());
        line = '';
        continue;
      }
      if (line) lines.push(line.trimEnd());
      line = token;
    }
    if (line.trim()) lines.push(line.trimEnd());
    else if (!tokens.length) lines.push('');
  }
  return lines;
}

function ellipsize(text, maxWidth, weight, size, family, italic, letterSpacing) {
  let s = String(text ?? '');
  const fits = (v) => measureWidth(v, weight, size, family, italic, letterSpacing) <= maxWidth;
  if (fits(s)) return s;
  while (s.length > 1 && !fits(s + '…')) s = s.slice(0, -1);
  return s.replace(/[，。；：、,.;:\s]+$/u, '') + '…';
}

/** Shrinks a single line to fit maxWidth, then ellipsizes if still too long. */
function fitLine(text, { maxWidth, weight = 700, size = 24, minSize = 14, family = FONT.serif, italic = false, letterSpacing = 0, ellipsis = true } = {}) {
  let s = size;
  const str = String(text ?? '');
  const spacingAt = (sz) => letterSpacing * (sz / size);
  while (s > minSize && measureWidth(str, weight, s, family, italic, spacingAt(s)) > maxWidth) s -= 0.5;
  const ls = spacingAt(s);
  let out = str;
  if (ellipsis && measureWidth(out, weight, s, family, italic, ls) > maxWidth) {
    out = ellipsize(out, maxWidth, weight, s, family, italic, ls);
  }
  return { text: out, size: s, width: measureWidth(out, weight, s, family, italic, ls), letterSpacing: ls };
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

const ARCH_PATH = 'M62 576 Q62 586 72 586 L678 586 Q688 586 688 576 L688 360 C688 205 555 96 375 96 C195 96 62 205 62 360 Z';
const CIRCLE_C = { x: 375, y: 338, r: 236 };

function artGeometry(card) {
  if (card.layout === 'fullart') {
    return { kind: 'full', x: 0, y: 0, w: CARD_W, h: CARD_H, cx: 375, cy: 525, r: 0 };
  }
  const shape = card.layout === 'relic' ? 'circle' : card.art.shape;
  if (shape === 'circle') {
    return { kind: 'circle', x: CIRCLE_C.x - CIRCLE_C.r, y: CIRCLE_C.y - CIRCLE_C.r, w: CIRCLE_C.r * 2, h: CIRCLE_C.r * 2, cx: CIRCLE_C.x, cy: CIRCLE_C.y, r: CIRCLE_C.r };
  }
  return { kind: shape, x: 62, y: 92, w: 626, h: 496, cx: 375, cy: 340, r: 0 };
}

// ---------------------------------------------------------------------------
// Patterns
// ---------------------------------------------------------------------------

const PATTERN_TILES = {
  stars: [96, 80],
  constellation: [180, 150],
  runes: [84, 84],
  clouds: [160, 120],
  waves: [120, 60],
  grid: [56, 56],
  floral: [140, 140],
  circuit: [140, 140],
};

function patternArt(id, color) {
  const c = color;
  switch (id) {
    case 'stars':
      return `<g fill="${c}">
        <path d="M12 10l1.3 3.4 3.4 1.3-3.4 1.3L12 19.4l-1.3-3.4L7.3 14.7l3.4-1.3L12 10z"/>
        <path d="M34 60l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5z" opacity=".8"/>
        <circle cx="46" cy="34" r="1.5"/><circle cx="67" cy="14" r="1.1" opacity=".8"/>
        <circle cx="81" cy="48" r="1.7" opacity=".7"/><circle cx="6" cy="52" r=".9"/>
        <circle cx="88" cy="68" r="1" opacity=".75"/><circle cx="56" cy="72" r=".8"/>
      </g>`;
    case 'constellation':
      return `<g fill="none" stroke="${c}" stroke-width="1" opacity=".8">
          <path d="M20 30L62 18l38 34-18 42-46 8-12-32z"/><path d="M100 94l44-30 22 34-14 32"/><path d="M20 30L0 54M82 52l18 42"/>
        </g>
        <g fill="${c}">
          <circle cx="20" cy="30" r="2"/><circle cx="62" cy="18" r="2.6"/><circle cx="100" cy="52" r="2"/>
          <circle cx="82" cy="94" r="2.2"/><circle cx="36" cy="102" r="1.8"/><circle cx="144" cy="64" r="2"/>
          <circle cx="166" cy="98" r="1.8"/><circle cx="152" cy="130" r="2.4"/><circle cx="0" cy="54" r="1.6"/>
        </g>
        <g fill="none" stroke="${c}" stroke-width=".7" opacity=".5"><circle cx="62" cy="18" r="5"/><circle cx="152" cy="130" r="6"/></g>`;
    case 'runes':
      return `<g fill="none" stroke="${c}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity=".9">
        <path d="M14 14v20M14 24l9-9M14 24l9 9"/><path d="M34 12l8 10-8 10M42 12l-8 10 8 10"/>
        <path d="M58 12v20M58 22h9M67 12v20"/><path d="M14 52l10 10M24 54l-10 10M18 48v20"/>
        <path d="M38 56l7-9 7 9-7 8z"/><path d="M58 50l8 8-8 8M58 58h8"/>
        <path d="M20 70h18M29 64v18" opacity=".65"/><path d="M52 74l8-8M52 66l8 8" opacity=".65"/>
      </g>`;
    case 'clouds':
      return `<g fill="none" stroke="${c}" stroke-width="1.5" stroke-linecap="round" opacity=".9">
        <path d="M18 68c0-11 9-18 20-18 2-11 13-17 22-12 6-8 20-6 24 4 10 1 16 8 16 16 0 8-7 12-15 12H28c-6 0-10-1-10-2z"/>
        <path d="M38 66c-1-6 4-11 10-11 3-5 11-5 14 0 6 0 10 4 10 9"/>
        <path d="M92 112c0-7 6-12 13-12 2-7 9-11 15-8 4-5 13-4 16 3 6 1 10 5 10 10 0 5-4 8-9 8h-37c-5 0-8 0-8-1z" opacity=".8"/>
        <path d="M128 38c0-5 4-8 9-8 1-5 6-7 10-5 3-4 9-3 11 2 4 0 7 3 7 7 0 4-3 6-7 6h-25c-3 0-5 0-5-2z" opacity=".7"/>
        <path d="M8 108c0-4 3-7 8-7 2-4 6-6 9-4 3-3 8-2 10 2 4 1 7 3 7 6 0 3-3 5-6 5H12c-2 0-4 0-4-2z" opacity=".55"/>
      </g>`;
    case 'waves':
      return `<g fill="none" stroke="${c}" stroke-width="1.15" opacity=".9">
        <path d="M-30 60a30 30 0 0160 0M0 60a30 30 0 0160 0M30 60a30 30 0 0160 0M60 60a30 30 0 0160 0M90 60a30 30 0 0160 0M120 60a30 30 0 0160 0"/>
        <path d="M-15 30a30 30 0 0160 0M15 30a30 30 0 0160 0M45 30a30 30 0 0160 0M75 30a30 30 0 0160 0M105 30a30 30 0 0160 0"/>
        <path d="M-30 0a30 30 0 0160 0M0 0a30 30 0 0160 0M30 0a30 30 0 0160 0M60 0a30 30 0 0160 0M90 0a30 30 0 0160 0M120 0a30 30 0 0160 0"/>
      </g>`;
    case 'grid':
      return `<g fill="none" stroke="${c}" stroke-width="1.1" opacity=".85">
        <path d="M28 0L56 28L28 56L0 28Z"/><path d="M0 0L56 56M56 0L0 56" opacity=".45"/>
        <circle cx="28" cy="28" r="1.3" fill="${c}" stroke="none"/>
      </g>`;
    case 'floral':
      return `<g fill="none" stroke="${c}" stroke-width="1.2" stroke-linecap="round" opacity=".9">
        <path d="M20 130C38 94 52 66 86 36M52 72c-14 0-24-8-28-22M66 56c2-16 12-26 28-28M44 88c-12 4-24 2-34-6"/>
        <path d="M86 36c0-9 6-16 15-18-1 9-6 15-15 18zM52 72c6-11 17-16 28-12-6 10-16 14-28 12zM44 88c-2 10-9 17-19 19 2-10 8-17 19-19z"/>
        <path d="M110 112c6-10 15-15 27-14-5 9-14 15-27 14zM100 124c-2 8-8 13-16 14 2-8 7-13 16-14z"/>
        <circle cx="104" cy="94" r="2.4"/><circle cx="92" cy="108" r="1.7"/><circle cx="120" cy="82" r="1.5"/>
        <path d="M30 40c6-4 13-4 18 0M16 60c5-3 11-3 15 0" opacity=".65"/>
      </g>`;
    case 'circuit':
      return `<g fill="none" stroke="${c}" stroke-width="1.15" opacity=".85">
        <path d="M10 22H58l14 14H100M22 122V84l20-20V30M82 132V100l18-18h32M122 10v28l-16 16v32M44 62h32l12-12"/>
        <circle cx="10" cy="22" r="2.2" fill="${c}" stroke="none"/><circle cx="100" cy="36" r="2.2" fill="${c}" stroke="none"/>
        <circle cx="42" cy="64" r="2.2" fill="${c}" stroke="none"/><circle cx="132" cy="82" r="2.2" fill="${c}" stroke="none"/>
        <rect x="20" y="28" width="5" height="5" fill="${c}" stroke="none" opacity=".8"/><rect x="92" y="118" width="5" height="5" fill="${c}" stroke="none" opacity=".8"/>
      </g>`;
    default:
      return '';
  }
}

function patternMarkup(uid, patternId, color) {
  if (!PATTERN_TILES[patternId]) return { defs: '', fill: '' };
  const [w, h] = PATTERN_TILES[patternId];
  return {
    defs: `<pattern id="${uid}-pat" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${patternArt(patternId, color)}</pattern>`,
    fill: `url(#${uid}-pat)`,
  };
}

// ---------------------------------------------------------------------------
// Shared visual components
// ---------------------------------------------------------------------------

const CORNER_MARK = `<path d="M0 32V5a5 5 0 015-5h27" /><path d="M7 32V11a4 4 0 014-4h21" /><path d="M14 17l5-5 5 5" /><circle cx="6" cy="6" r="1.8" fill="currentColor" stroke="none"/>`;

function cornerMarks(inset, color, opacity = 0.7) {
  return `<g fill="none" stroke="${color}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" color="${color}" opacity="${opacity}" pointer-events="none">
    <g transform="translate(${inset} ${inset})">${CORNER_MARK}</g>
    <g transform="translate(${CARD_W - inset} ${inset}) scale(-1 1)">${CORNER_MARK}</g>
    <g transform="translate(${inset} ${CARD_H - inset}) scale(1 -1)">${CORNER_MARK}</g>
    <g transform="translate(${CARD_W - inset} ${CARD_H - inset}) scale(-1 -1)">${CORNER_MARK}</g>
  </g>`;
}

function collectionMarkup(card, theme, { ypx = 64, onDark = false, maxWidth = 300, editable = false } = {}) {
  if (!card.collection || card.hidden.includes('collection')) return '';
  const fit = fitLine(card.collection, { maxWidth, weight: 600, size: 16.5, minSize: 10, family: FONT.sans, letterSpacing: 3.1 });
  const color = onDark ? theme.onArtSoft : theme.inkSoft;
  const lineColor = onDark ? theme.accentHi : theme.accent;
  const cx = 375;
  const half = fit.width / 2;
  const inner = half + 16;
  const outer = half + 50;
  const data = editable ? ' data-layer="collection"' : '';
  let marks = '';
  for (const sign of [-1, 1]) {
    marks += `<path d="M${cx + sign * inner} ${ypx - 5}H${cx + sign * outer}" stroke="${lineColor}" stroke-opacity=".55" stroke-width="1"/>`;
    marks += `<path d="M${cx + sign * (inner + 3)} ${ypx - 9}l3.4 3.4-3.4 3.4-3.4-3.4z" fill="${lineColor}" opacity=".8"/>`;
  }
  return `<g${data}>${marks}<text x="${cx}" y="${ypx}" text-anchor="middle" font-family='${FONT.sans}' font-size="${fit.size}" font-weight="600" letter-spacing="${fit.letterSpacing.toFixed(2)}" fill="${color}">${escapeXml(fit.text)}</text></g>`;
}

function rarityMarkup(card, theme, { x = 688, y = 64, onDark = false, editable = false } = {}) {
  if (card.hidden.includes('rarity')) return '';
  const meta = RARITY_META[card.rarity];
  if (!meta) return '';
  const labelW = measureWidth(meta.name, 600, 13.5, FONT.sans, false, 1.4);
  const pipW = 8;
  const pipGap = 4;
  const pipsW = meta.pips * pipW + (meta.pips - 1) * pipGap;
  const total = pipsW + 9 + labelW;
  const startX = x - total;
  const pipColor = onDark ? theme.accentHi : theme.accentDeep;
  const textColor = onDark ? theme.onArtSoft : theme.inkSoft;
  let pips = '';
  for (let i = 0; i < meta.pips; i += 1) {
    const px = startX + i * (pipW + pipGap) + 4;
    pips += `<path d="M${px} ${y - 9}l4 4.2-4 4.2-4-4.2z" fill="${pipColor}"/>`;
  }
  return `<g${editable ? ' data-layer="rarity"' : ''}>${pips}<text x="${x}" y="${y}" text-anchor="end" font-family='${FONT.sans}' font-size="13.5" font-weight="600" letter-spacing="1.4" fill="${textColor}">${escapeXml(meta.name)}</text></g>`;
}

function costMarkup(card, theme, { cx = 108, cy = 138, r = 46, editable = false } = {}) {
  if (card.cost === null || card.hidden.includes('cost')) return '';
  const value = clamp(Math.round(Number(card.cost)), 0, 99);
  const size = value >= 10 ? 36 : 43;
  return `<g${editable ? ' data-layer="cost"' : ''}>
    <circle cx="${cx}" cy="${cy + 2}" r="${r}" fill="#000" opacity=".28"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${theme.scrim}" stroke="${theme.accent}" stroke-width="2.6"/>
    <circle cx="${cx}" cy="${cy}" r="${r - 6}" fill="none" stroke="${theme.accentHi}" stroke-opacity=".42" stroke-width=".8" stroke-dasharray="2 4"/>
    <path d="M${cx} ${cy - r + 8}l4.6 4.6-4.6 4.6-4.6-4.6z" fill="${theme.accentHi}"/>
    <text x="${cx}" y="${cy + 10}" text-anchor="middle" font-family='${FONT.number}' font-weight="700" font-size="${size}" fill="${theme.accentHi}">${value}</text>
    <text x="${cx}" y="${cy + 31}" text-anchor="middle" font-family='${FONT.sans}' font-weight="500" font-size="9.5" letter-spacing="2.4" fill="${theme.accentHi}" opacity=".7">费用</text>
  </g>`;
}

function statsMarkup(card, theme, { leftX = 110, rightX = 640, cy = 574, r = 36, editable = false } = {}) {
  if (card.hidden.includes('stats')) return '';
  const slots = [];
  const hasAtk = card.attack !== null;
  const hasHp = card.health !== null;
  if (hasAtk) slots.push({ x: hasHp ? leftX : rightX, icon: 'sword', value: clamp(Math.round(card.attack), 0, 99), label: '攻击' });
  if (hasHp) slots.push({ x: rightX, icon: 'heart', value: clamp(Math.round(card.health), 0, 99), label: '生命' });
  if (!slots.length) return '';
  const medal = (s) => {
    const digits = String(s.value).length;
    const size = digits >= 3 ? 21 : digits === 2 ? 25 : 29;
    return `<g transform="translate(${s.x} ${cy})">
      <circle cx="0" cy="2" r="${r}" fill="#000" opacity=".26"/>
      <circle cx="0" cy="0" r="${r}" fill="${theme.scrim}" stroke="${theme.accent}" stroke-width="2.2"/>
      <circle cx="0" cy="0" r="${r - 5}" fill="none" stroke="${theme.accentHi}" stroke-opacity=".32" stroke-width=".7"/>
      <g transform="translate(-8 -19) scale(${16 / 24})" color="${theme.accentHi}">${iconInner(s.icon)}</g>
      <text x="0" y="${digits >= 2 ? 18 : 19}" text-anchor="middle" font-family='${FONT.number}' font-weight="700" font-size="${size}" fill="${theme.accentHi}">${s.value}</text>
    </g>`;
  };
  return `<g${editable ? ' data-layer="stats"' : ''}>${slots.map(medal).join('')}</g>`;
}

function dividerMarkup(theme, y = 712) {
  return `<g opacity=".65" pointer-events="none">
    <path d="M96 ${y}H326M424 ${y}H654" stroke="${theme.accent}" stroke-width="1"/>
    <path d="M375 ${y - 7}l7 7-7 7-7-7z" fill="${theme.accent}"/>
    <circle cx="338" cy="${y}" r="2" fill="${theme.accent}"/><circle cx="412" cy="${y}" r="2" fill="${theme.accent}"/>
    <path d="M344 ${y}H356M394 ${y}H406" stroke="${theme.accent}" stroke-width="1" opacity=".7"/>
  </g>`;
}

// ---------------------------------------------------------------------------
// Traits
// ---------------------------------------------------------------------------

function chipsMarkup(traits, theme, { x, y, maxWidth, height = 30, variant = 'paper', editable = false } = {}) {
  const items = traits.map((t) => String(t ?? '').trim()).filter(Boolean);
  if (!items.length) return '';
  const dark = variant === 'dark';
  const gap = 8;
  const padL = 19;
  const padR = 12;
  const baseFont = dark ? 16 : 15.5;

  const build = (list, fs, moreCount = 0) => {
    const chips = [];
    for (const text of list) {
      const tw = measureWidth(text, 600, fs, FONT.sans, false, 0.8);
      chips.push({ text, w: padL + Math.min(tw, maxWidth - padL - padR) + padR, tw: Math.min(tw, maxWidth - padL - padR) });
    }
    if (moreCount > 0) chips.push({ text: `+${moreCount}`, w: padL + measureWidth(`+${moreCount}`, 600, fs, FONT.sans, false, 0.8) + padR });
    const total = chips.reduce((s, c) => s + c.w, 0) + gap * Math.max(0, chips.length - 1);
    return { chips, total };
  };

  let result = null;
  let list = items.slice();
  let more = 0;
  for (let fs = baseFont; fs >= 10; fs -= 0.5) {
    const built = build(list, fs, more);
    if (built.total <= maxWidth) {
      result = { ...built, fs };
      break;
    }
  }
  if (!result) {
    // Drop trailing traits and add a "+N" chip; shrink to fit.
    for (let count = items.length - 1; count >= 1 && !result; count -= 1) {
      list = items.slice(0, count);
      more = items.length - count;
      for (let fs = 11; fs >= 9; fs -= 0.5) {
        const built = build(list, fs, more);
        if (built.total <= maxWidth) {
          result = { ...built, fs };
          break;
        }
      }
    }
  }
  if (!result) {
    // Last resort: truncate the single chip text.
    const text = ellipsize(items[0], Math.max(30, maxWidth - padL - padR), 600, 11, FONT.sans, false, 0.8);
    result = { chips: [{ text, w: Math.min(maxWidth, padL + measureWidth(text, 600, 11, FONT.sans, false, 0.8) + padR), tw: measureWidth(text, 600, 11, FONT.sans, false, 0.8) }], fs: 11 };
  }

  let cursor = x;
  let out = `<g${editable ? ' data-layer="traits"' : ''}>`;
  for (const chip of result.chips) {
    const fill = dark ? theme.scrim : theme.accent;
    const fillOp = dark ? 0.5 : 0.13;
    const stroke = dark ? theme.accentHi : theme.accent;
    const strokeOp = dark ? 0.55 : 0.5;
    const textColor = dark ? theme.accentHi : theme.accentDeep;
    out += `<rect x="${cursor.toFixed(2)}" y="${y}" width="${chip.w.toFixed(2)}" height="${height}" rx="${height / 2}" fill="${fill}" fill-opacity="${fillOp}" stroke="${stroke}" stroke-opacity="${strokeOp}" stroke-width="1"/>`;
    out += `<path d="M${(cursor + 11).toFixed(2)} ${y + height / 2 - 2.6}l2.6 2.6-2.6 2.6-2.6-2.6z" fill="${textColor}" opacity=".9"/>`;
    out += `<text x="${(cursor + padL).toFixed(2)}" y="${(y + height / 2 + result.fs * 0.36).toFixed(2)}" font-family='${FONT.sans}' font-size="${result.fs}" font-weight="600" letter-spacing=".8" fill="${textColor}">${escapeXml(chip.text)}</text>`;
    cursor += chip.w + gap;
  }
  out += '</g>';
  return out;
}

// ---------------------------------------------------------------------------
// Abilities
// ---------------------------------------------------------------------------

function layoutAbilities(abilities, { x, y, width, height, variant, theme }) {
  const dark = variant === 'dark';
  const nameBase = dark ? 24 : 23;
  const descBase = dark ? 20.5 : 20;
  const scales = [1, 0.96, 0.92, 0.88, 0.84, 0.8, 0.76, 0.72, 0.68, 0.64, 0.6, 0.56];
  const textX = x + 36;
  const textW = width - 36;

  const build = (scale) => {
    const nameSize = nameBase * scale;
    const descSize = descBase * scale;
    const descLH = descSize * 1.44;
    const gap = 10 * scale;
    const nameGap = 7 * scale;
    const entries = [];
    let cursor = 0;
    for (const ab of abilities) {
      const name = String(ab?.name ?? '').trim();
      const desc = String(ab?.text ?? '').trim();
      let nameFit = null;
      if (name) {
        nameFit = fitLine(name, { maxWidth: textW, weight: 700, size: nameSize, minSize: Math.max(10, nameSize * 0.72), family: FONT.serif, letterSpacing: 0.4 });
      }
      const lines = desc ? wrapText(desc, textW, fontCss(500, descSize, FONT.serif), 0) : [];
      let h;
      if (nameFit) {
        h = nameFit.size + (lines.length ? nameGap + lines.length * descLH : 0);
      } else {
        h = lines.length ? lines.length * descLH : descSize * 0.7;
      }
      entries.push({ nameFit, lines, top: cursor, h, descSize, descLH, nameGap });
      cursor += h + gap;
    }
    const total = Math.max(0, cursor - gap);
    return { entries, total, nameSize, descSize, descLH, gap, scale };
  };

  let plan = null;
  for (const s of scales) {
    const built = build(s);
    if (built.total <= height) {
      plan = built;
      break;
    }
  }
  if (!plan) plan = build(scales[scales.length - 1]);

  let out = '';
  const iconR = 14.5;
  for (const entry of plan.entries) {
    const top = y + entry.top;
    const nameSize = entry.nameFit ? entry.nameFit.size : plan.nameSize;
    const iconCy = top + Math.min(19, nameSize * 0.62);
    const iconFill = dark ? theme.accent : theme.accent;
    const iconStroke = dark ? theme.accentHi : theme.accent;
    const iconColor = dark ? theme.accentHi : theme.accentDeep;
    out += `<circle cx="${(x + 15).toFixed(2)}" cy="${iconCy.toFixed(2)}" r="${iconR}" fill="${iconFill}" fill-opacity="${dark ? 0.2 : 0.15}" stroke="${iconStroke}" stroke-opacity="${dark ? 0.55 : 0.55}" stroke-width="1"/>`;
    out += `<g transform="translate(${(x + 15 - 8.5).toFixed(2)} ${(iconCy - 8.5).toFixed(2)}) scale(${17 / 24})" color="${iconColor}">${iconInner(abilities[plan.entries.indexOf(entry)]?.icon || 'spark')}</g>`;
    let baseline = top;
    if (entry.nameFit) {
      baseline = top + nameSize * 0.94;
      out += `<text x="${textX}" y="${baseline.toFixed(2)}" font-family='${FONT.serif}' font-size="${nameSize.toFixed(2)}" font-weight="700" letter-spacing=".4" fill="${dark ? theme.onArt : theme.ink}">${escapeXml(entry.nameFit.text)}</text>`;
      if (entry.lines.length) baseline = top + nameSize + entry.nameGap + entry.descSize * 0.9;
    } else if (entry.lines.length) {
      baseline = top + entry.descSize * 0.9;
    }
    for (let i = 0; i < entry.lines.length; i += 1) {
      out += `<text x="${textX}" y="${(baseline + i * entry.descLH).toFixed(2)}" font-family='${FONT.serif}' font-size="${entry.descSize.toFixed(2)}" font-weight="500" fill="${dark ? theme.onArt : theme.inkSoft}" fill-opacity="${dark ? 0.9 : 1}">${escapeXml(entry.lines[i])}</text>`;
    }
  }
  return { markup: out, fits: plan.total <= height, used: plan.total, scale: plan.scale };
}

// ---------------------------------------------------------------------------
// Flavor & footer
// ---------------------------------------------------------------------------

function panelFlourish(theme, y, onDark = false) {
  const c = onDark ? theme.accentHi : theme.accent;
  return `<g pointer-events="none" opacity="${onDark ? 0.5 : 0.55}">
    <path d="M262 ${y}H350M400 ${y}H488" stroke="${c}" stroke-width="1"/>
    <path d="M375 ${y - 5}l5 5-5 5-5-5z" fill="${c}"/>
    <circle cx="252" cy="${y}" r="1.6" fill="${c}"/><circle cx="498" cy="${y}" r="1.6" fill="${c}"/>
    <path d="M360 ${y}l7-4 7 4-7 4zM384 ${y}l7-4 7 4-7 4z" fill="none" stroke="${c}" stroke-width=".8" opacity=".7"/>
  </g>`;
}

function flavorMarkup(card, theme, { top, bottom, onDark = false, editable = false, maxWidth = 570 } = {}) {
  if (!card.flavor || card.hidden.includes('flavor')) return '';
  let fs = 21;
  let lines = [];
  for (; fs >= 12; fs -= 1) {
    lines = wrapText(card.flavor, maxWidth, fontCss(500, fs, FONT.serif, true), 0.3);
    if (lines.length <= 2) break;
  }
  if (lines.length > 2) {
    lines = [ellipsize(lines[0], maxWidth, 500, fs, FONT.serif, true, 0.3), ellipsize(lines[1] ?? '', maxWidth, 500, fs, FONT.serif, true, 0.3)];
  }
  const lh = fs * 1.5;
  const firstBaseline = lines.length <= 1 ? (top + bottom) / 2 + fs * 0.32 : top + fs * 0.9;
  const color = onDark ? theme.onArtSoft : theme.inkSoft;
  let out = `<g${editable ? ' data-layer="flavor"' : ''}>`;
  for (let i = 0; i < lines.length; i += 1) {
    out += `<text x="375" y="${(firstBaseline + i * lh).toFixed(2)}" text-anchor="middle" font-family='${FONT.serif}' font-size="${fs}" font-style="italic" font-weight="500" letter-spacing=".3" fill="${color}">${escapeXml(lines[i])}</text>`;
  }
  out += '</g>';
  return out;
}

function footerMarkup(card, theme, { y = 1016, onDark = false, editable = false } = {}) {
  if (!card.footer || card.hidden.includes('footer')) return '';
  const fit = fitLine(card.footer, { maxWidth: 548, weight: 500, size: 13.5, minSize: 8.5, family: FONT.sans, letterSpacing: 2 });
  const color = onDark ? theme.onArtMuted : theme.inkMuted;
  const diamondColor = onDark ? theme.accentHi : theme.accent;
  const half = fit.width / 2;
  const marks = half + 46 < 340
    ? `<path d="M${375 - half - 14} ${y - 9}l2.8 2.8-2.8 2.8-2.8-2.8z" fill="${diamondColor}" opacity=".7"/><path d="M${375 + half + 14} ${y - 9}l2.8 2.8-2.8 2.8-2.8-2.8z" fill="${diamondColor}" opacity=".7"/>`
    : '';
  return `<g${editable ? ' data-layer="footer"' : ''}>${marks}<text x="375" y="${y}" text-anchor="middle" font-family='${FONT.sans}' font-size="${fit.size}" font-weight="500" letter-spacing="${fit.letterSpacing.toFixed(2)}" fill="${color}">${escapeXml(fit.text)}</text></g>`;
}

// ---------------------------------------------------------------------------
// Art
// ---------------------------------------------------------------------------

function artClipMarkup(uid, geom) {
  const id = `${uid}-artclip`;
  let shape;
  if (geom.kind === 'full') shape = `<rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" rx="34"/>`;
  else if (geom.kind === 'arch') shape = `<path d="${ARCH_PATH}"/>`;
  else if (geom.kind === 'rounded') shape = `<rect x="62" y="92" width="626" height="496" rx="28"/>`;
  else shape = `<circle cx="${CIRCLE_C.x}" cy="${CIRCLE_C.y}" r="${CIRCLE_C.r}"/>`;
  return `<clipPath id="${id}">${shape}</clipPath>`;
}

function artMarkup(card, theme, uid, geom, editable = false) {
  const hidden = card.hidden.includes('art');
  const upload = card.art.upload;
  const asset = ART[card.art.asset];
  const zoom = card.art.zoom;
  const maxPanX = (zoom - 1) * geom.w * 0.5;
  const maxPanY = (zoom - 1) * geom.h * 0.5;
  const panX = card.art.x * maxPanX;
  const panY = card.art.y * maxPanY;
  const transform = `translate(${(geom.cx + panX).toFixed(2)} ${(geom.cy + panY).toFixed(2)}) scale(${zoom.toFixed(3)}) translate(${(-geom.cx).toFixed(2)} ${(-geom.cy).toFixed(2)})`;
  let content = '';
  if (!hidden) {
    if (upload) {
      content = `<image href="${escapeAttr(upload)}" x="${geom.x}" y="${geom.y}" width="${geom.w}" height="${geom.h}" preserveAspectRatio="xMidYMid slice"/>`;
    } else if (asset && asset.body) {
      content = `<svg x="${geom.x}" y="${geom.y}" width="${geom.w}" height="${geom.h}" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" overflow="hidden">${asset.body}</svg>`;
    }
  }
  if (!content) {
    content = `<rect x="${geom.x}" y="${geom.y}" width="${geom.w}" height="${geom.h}" fill="${theme.frame[0]}"/>
      <rect x="${geom.x}" y="${geom.y}" width="${geom.w}" height="${geom.h}" fill="${theme.scrim}" opacity=".45"/>
      <g transform="translate(${geom.cx} ${geom.cy})" opacity=".32" fill="none" stroke="${theme.accentHi}" stroke-width="2">
        <circle r="74"/><circle r="58" stroke-dasharray="4 8"/><path d="M-88 0h176M0 -88v176"/><path d="M0 -30l11 19-11 19-11-19z"/>
      </g>`;
  }
  const attrs = editable ? ' data-layer="art" data-art-drag="true"' : '';
  return `<g clip-path="url(#${uid}-artclip)"${attrs}><g transform="${transform}">${content}</g></g>`;
}

function artFrameMarkup(theme, geom) {
  if (geom.kind === 'full') return '';
  if (geom.kind === 'arch') {
    return `<g fill="none" pointer-events="none">
      <path d="${ARCH_PATH}" stroke="${theme.accent}" stroke-opacity=".16" stroke-width="12"/>
      <path d="${ARCH_PATH}" stroke="${theme.accent}" stroke-width="2.6"/>
      <path d="${ARCH_PATH}" stroke="${theme.accentHi}" stroke-opacity=".35" stroke-width=".9"/>
    </g>`;
  }
  if (geom.kind === 'rounded') {
    return `<g fill="none" pointer-events="none">
      <rect x="54" y="84" width="642" height="512" rx="34" stroke="${theme.accent}" stroke-opacity=".28" stroke-width="1.3"/>
      <rect x="62" y="92" width="626" height="496" rx="28" stroke="${theme.accent}" stroke-width="2.6"/>
      <rect x="67" y="97" width="616" height="486" rx="24" stroke="${theme.accentHi}" stroke-opacity=".35" stroke-width=".9"/>
    </g>`;
  }
  // Circular medallion.
  const { x, y } = CIRCLE_C;
  let ticks = '';
  for (let i = 0; i < 48; i += 1) {
    const a = (i * 7.5 * Math.PI) / 180;
    const r1 = 243;
    const r2 = i % 4 === 0 ? 252 : 248;
    ticks += `<path d="M${(x + Math.cos(a) * r1).toFixed(2)} ${(y + Math.sin(a) * r1).toFixed(2)}L${(x + Math.cos(a) * r2).toFixed(2)} ${(y + Math.sin(a) * r2).toFixed(2)}" stroke="${theme.accent}" stroke-width="${i % 4 === 0 ? 1.4 : 0.8}" opacity="${i % 4 === 0 ? 0.65 : 0.35}"/>`;
  }
  return `<g fill="none" pointer-events="none">
      <circle cx="${x}" cy="${y}" r="243" stroke="${theme.accent}" stroke-opacity=".2" stroke-width="13"/>
      <circle cx="${x}" cy="${y}" r="243" stroke="${theme.accent}" stroke-width="2.6"/>
      <circle cx="${x}" cy="${y}" r="250" stroke="${theme.accentHi}" stroke-opacity=".38" stroke-width=".9"/>
      <circle cx="${x}" cy="${y}" r="259" stroke="${theme.accent}" stroke-opacity=".35" stroke-width=".9"/>
      ${ticks}
      <path d="M${x} ${y - 266}l5.4 5.4-5.4 5.4-5.4-5.4z" fill="${theme.accent}" stroke="none"/>
      <path d="M${x} ${y + 266}l5.4 5.4-5.4 5.4-5.4-5.4z" fill="${theme.accent}" stroke="none"/>
      <path d="M${x - 266} ${y}l5.4 5.4-5.4 5.4-5.4-5.4z" fill="${theme.accent}" stroke="none"/>
      <path d="M${x + 266} ${y}l5.4 5.4-5.4 5.4-5.4-5.4z" fill="${theme.accent}" stroke="none"/>
    </g>`;
}

// ---------------------------------------------------------------------------
// Free text layers
// ---------------------------------------------------------------------------

function customMetrics(raw) {
  const c = normalizeCustomText(raw);
  const family = CUSTOM_FONTS[c.font]?.stack || FONT.serif;
  const css = fontCss(c.weight, c.fontSize, family, c.italic);
  const lines = c.text.trim() ? wrapText(c.text, c.width, css, c.letterSpacing) : [];
  const lineHeight = c.fontSize * 1.4;
  const height = Math.max(c.fontSize * 1.35, (lines.length - 1) * lineHeight + c.fontSize * 1.35);
  return { c, family, css, lines, lineHeight, height };
}

function customTextsMarkup(card, theme, { editable = false, selectedLayer = null } = {}) {
  let out = '';
  for (const raw of card.customTexts) {
    const m = customMetrics(raw);
    const c = m.c;
    if (c.hidden) continue;
    if (!c.text.trim() && !editable) continue;
    const anchorX = c.align === 'center' ? c.x + c.width / 2 : c.align === 'right' ? c.x + c.width : c.x;
    const anchor = c.align === 'center' ? 'middle' : c.align === 'right' ? 'end' : 'start';
    const firstBaseline = c.y + c.fontSize * 0.95;
    const attrs = editable ? ` data-layer="custom:${escapeAttr(c.id)}" data-custom-id="${escapeAttr(c.id)}"` : '';
    out += `<g${attrs}>`;
    if (c.text.trim()) {
      out += `<text font-family='${m.family}' font-size="${c.fontSize}" font-weight="${c.weight}" font-style="${c.italic ? 'italic' : 'normal'}" fill="${c.color}" letter-spacing="${c.letterSpacing}" text-anchor="${anchor}" pointer-events="none">`;
      m.lines.forEach((line, i) => {
        out += `<tspan x="${anchorX.toFixed(2)}" y="${(firstBaseline + i * m.lineHeight).toFixed(2)}">${escapeXml(line || ' ')}</tspan>`;
      });
      out += '</text>';
    } else if (editable) {
      out += `<text x="${anchorX.toFixed(2)}" y="${firstBaseline.toFixed(2)}" text-anchor="${anchor}" font-family='${m.family}' font-size="${c.fontSize}" font-weight="${c.weight}" fill="${c.color}" opacity=".42">输入文字…</text>`;
    }
    if (editable) {
      out += `<rect x="${c.x}" y="${c.y}" width="${c.width}" height="${m.height}" fill="#000" fill-opacity=".001" pointer-events="all"/>`;
    }
    out += '</g>';

    if (editable && selectedLayer === `custom:${c.id}`) {
      const padX = 7;
      const padY = 5;
      const bx = c.x - padX;
      const by = c.y - padY;
      const bw = c.width + padX * 2;
      const bh = m.height + padY * 2;
      const mint = '#78e6cf';
      out += `<g pointer-events="none">
        <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="5" fill="none" stroke="${mint}" stroke-width="2" stroke-dasharray="7 5"/>
        ${[
          [bx, by],
          [bx + bw, by],
          [bx, by + bh],
          [bx + bw, by + bh],
        ]
          .map(([hx, hy]) => `<rect x="${hx - 4}" y="${hy - 4}" width="8" height="8" fill="${theme.scrim}" stroke="${mint}" stroke-width="1.5"/>`)
          .join('')}
      </g>
      <g pointer-events="all" data-resize-custom="${escapeAttr(c.id)}" style="cursor:nwse-resize">
        <rect x="${bx + bw - 7}" y="${by + bh - 7}" width="14" height="14" rx="3" fill="${mint}" stroke="${theme.scrim}" stroke-width="1.6"/>
        <path d="M${bx + bw - 4} ${by + bh - 1}l3-3M${bx + bw - 1} ${by + bh - 1}l-2-2" stroke="${theme.scrim}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
      </g>`;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Layout: full-art
// ---------------------------------------------------------------------------

function renderFullArt(card, theme, uid, { editable, selectedLayer }) {
  const u = uid;
  const geom = artGeometry(card);
  const defs = [];
  const pat = patternMarkup(u, card.pattern, theme.patternColor);
  const usePattern = card.pattern !== 'none' && !card.hidden.includes('pattern');
  if (usePattern) defs.push(pat.defs);
  defs.push(artClipMarkup(u, geom));
  defs.push(`<clipPath id="${u}-cardclip"><rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" rx="34"/></clipPath>`);
  defs.push(`<linearGradient id="${u}-scrim" x1="0" y1="0" x2="0" y2="1">
    <stop offset=".38" stop-color="${theme.scrim}" stop-opacity="0"/>
    <stop offset=".52" stop-color="${theme.scrim}" stop-opacity=".42"/>
    <stop offset=".64" stop-color="${theme.scrim}" stop-opacity=".82"/>
    <stop offset=".75" stop-color="${theme.scrim}" stop-opacity=".95"/>
    <stop offset="1" stop-color="${theme.scrim}" stop-opacity="1"/>
  </linearGradient>`);
  defs.push(`<linearGradient id="${u}-top" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${theme.scrim}" stop-opacity=".62"/>
    <stop offset="1" stop-color="${theme.scrim}" stop-opacity="0"/>
  </linearGradient>`);
  defs.push(`<radialGradient id="${u}-vig" cx=".5" cy=".42" r=".78">
    <stop offset=".5" stop-color="${theme.scrim}" stop-opacity="0"/>
    <stop offset="1" stop-color="${theme.scrim}" stop-opacity=".55"/>
  </radialGradient>`);

  let body = '';
  body += `<rect width="${CARD_W}" height="${CARD_H}" fill="${theme.frame[0]}"/>`;
  body += artMarkup(card, theme, u, geom, editable);
  if (usePattern) body += `<rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" fill="${pat.fill}" opacity="${card.patternOpacity}" pointer-events="none"/>`;
  body += `<rect width="${CARD_W}" height="${CARD_H}" fill="url(#${u}-vig)" pointer-events="none"/>`;
  body += `<rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" fill="url(#${u}-scrim)" pointer-events="none"/>`;
  body += `<rect width="${CARD_W}" height="290" fill="url(#${u}-top)" pointer-events="none"/>`;
  body += `<rect x="12" y="12" width="726" height="1026" rx="27" fill="none" stroke="${theme.accent}" stroke-opacity=".55" stroke-width="1.3" pointer-events="none"/>`;
  body += `<rect x="19" y="19" width="712" height="1012" rx="22" fill="none" stroke="${theme.accent}" stroke-opacity=".22" stroke-width=".8" pointer-events="none"/>`;
  body += cornerMarks(31, theme.accentHi, 0.58);

  body += collectionMarkup(card, theme, { ypx: 66, onDark: true, maxWidth: 300, editable });
  body += costMarkup(card, theme, { cx: 98, cy: 100, r: 46, editable });
  body += statsMarkup(card, theme, { leftX: 598, rightX: 674, cy: 100, r: 38, editable });
  body += rarityMarkup(card, theme, { x: 686, y: 616, onDark: true, editable });

  // Type line.
  if (card.typeLine && !card.hidden.includes('typeLine')) {
    const fit = fitLine(card.typeLine, { maxWidth: 470, weight: 600, size: 18, minSize: 8, family: FONT.sans, letterSpacing: 3 });
    body += `<g${editable ? ' data-layer="typeLine"' : ''}><path d="M64 610l5 5-5 5-5-5z" fill="${theme.accentHi}" opacity=".9"/><text x="79" y="618" font-family='${FONT.sans}' font-size="${fit.size}" font-weight="600" letter-spacing="${fit.letterSpacing.toFixed(2)}" fill="${theme.accentHi}">${escapeXml(fit.text)}</text></g>`;
  }

  // Title.
  if (card.title && !card.hidden.includes('title')) {
    const fit = fitLine(card.title, { maxWidth: 622, weight: 900, size: 64, minSize: 28, family: FONT.serif, letterSpacing: 1.4 });
    const common = `x="64" y="690" font-family='${FONT.serif}' font-size="${fit.size}" font-weight="900" letter-spacing="${fit.letterSpacing.toFixed(2)}"`;
    body += `<text ${common} fill="#000" opacity=".45" transform="translate(0 3)" pointer-events="none" aria-hidden="true">${escapeXml(fit.text)}</text>`;
    body += `<g${editable ? ' data-layer="title"' : ''}><text ${common} fill="${theme.onArt}">${escapeXml(fit.text)}</text></g>`;
  }

  // Traits.
  if (!card.hidden.includes('traits')) {
    body += chipsMarkup(card.traits, theme, { x: 64, y: 706, maxWidth: 622, height: 32, variant: 'dark', editable });
  }

  // Abilities panel.
  const hasAbilities = !card.hidden.includes('abilities') && card.abilities.length > 0;
  if (hasAbilities) {
    const panel = { x: 54, y: 744, w: 642, h: 198 };
    const plan = layoutAbilities(card.abilities, { x: panel.x + 18, y: panel.y + 18, width: panel.w - 36, height: panel.h - 38, variant: 'dark', theme });
    defs.push(`<clipPath id="${u}-abilclip"><rect x="${panel.x + 18}" y="${panel.y + 14}" width="${panel.w - 36}" height="${panel.h - 26}" rx="8"/></clipPath>`);
    const spare = panel.h - 38 - plan.used;
    body += `<g${editable ? ' data-layer="abilities"' : ''}>
      <rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" rx="18" fill="${theme.scrim}" fill-opacity=".62" stroke="${theme.accent}" stroke-opacity=".4" stroke-width="1.1"/>
      <rect x="${panel.x + 6}" y="${panel.y + 6}" width="${panel.w - 12}" height="${panel.h - 12}" rx="13" fill="none" stroke="${theme.accentHi}" stroke-opacity=".16" stroke-width=".8"/>
      <g clip-path="url(#${u}-abilclip)">${plan.markup}</g>
      ${spare > 40 && plan.fits ? panelFlourish(theme, panel.y + panel.h - 24, true) : ''}
    </g>`;
  }

  body += flavorMarkup(card, theme, { top: 954, bottom: 1000, onDark: true, editable });
  body += footerMarkup(card, theme, { y: 1013, onDark: true, editable });
  body += customTextsMarkup(card, theme, { editable, selectedLayer });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_W} ${CARD_H}" width="${CARD_W}" height="${CARD_H}" role="img" aria-label="${escapeAttr(card.title || '卡牌')}" data-layout="fullart"><defs>${defs.join('')}</defs><g clip-path="url(#${u}-cardclip)">${body}</g></svg>`;
}

// ---------------------------------------------------------------------------
// Layout: archive / relic (paper frame)
// ---------------------------------------------------------------------------

function renderPaper(card, theme, uid, { editable, selectedLayer }) {
  const u = uid;
  const geom = artGeometry(card);
  const defs = [];
  const pat = patternMarkup(u, card.pattern, theme.paperPattern);
  const usePattern = card.pattern !== 'none' && !card.hidden.includes('pattern');
  if (usePattern) defs.push(pat.defs);
  defs.push(artClipMarkup(u, geom));
  defs.push(`<clipPath id="${u}-cardclip"><rect x="0" y="0" width="${CARD_W}" height="${CARD_H}" rx="34"/></clipPath>`);
  defs.push(`<linearGradient id="${u}-frame" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${theme.frame[0]}"/><stop offset="1" stop-color="${theme.frame[1]}"/></linearGradient>`);
  defs.push(`<linearGradient id="${u}-paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${theme.paper[0]}"/><stop offset="1" stop-color="${theme.paper[1]}"/></linearGradient>`);
  defs.push(`<radialGradient id="${u}-sheen" cx=".25" cy=".1" r=".9"><stop offset="0" stop-color="${theme.light}" stop-opacity=".3"/><stop offset=".6" stop-color="${theme.light}" stop-opacity="0"/></radialGradient>`);

  let body = '';
  body += `<rect width="${CARD_W}" height="${CARD_H}" fill="${theme.frameEdge}"/>`;
  body += `<rect width="${CARD_W}" height="${CARD_H}" fill="url(#${u}-frame)"/>`;
  body += `<rect width="${CARD_W}" height="${CARD_H}" fill="url(#${u}-sheen)"/>`;
  // Paper sheet with a faint inner shadow edge.
  body += `<rect x="24" y="24" width="702" height="1002" rx="26" fill="${theme.frameEdge}" opacity=".28"/>`;
  body += `<rect x="24" y="24" width="702" height="1002" rx="26" fill="url(#${u}-paper)"/>`;
  if (usePattern) {
    body += `<rect x="24" y="24" width="702" height="1002" rx="26" fill="${pat.fill}" opacity="${(card.patternOpacity * 0.62).toFixed(3)}" pointer-events="none"/>`;
  }
  // Frame lines + corner ornaments.
  body += `<rect x="24" y="24" width="702" height="1002" rx="26" fill="none" stroke="${theme.accent}" stroke-opacity=".55" stroke-width="1.6" pointer-events="none"/>`;
  body += `<rect x="31" y="31" width="688" height="988" rx="21" fill="none" stroke="${theme.accent}" stroke-opacity=".26" stroke-width=".8" pointer-events="none"/>`;
  body += `<rect x="10" y="10" width="730" height="1030" rx="32" fill="none" stroke="${theme.accent}" stroke-opacity=".6" stroke-width="1.4" pointer-events="none"/>`;
  body += `<rect x="15" y="15" width="720" height="1020" rx="28" fill="none" stroke="${theme.accentHi}" stroke-opacity=".16" stroke-width=".7" pointer-events="none"/>`;
  body += cornerMarks(43, theme.accent, 0.72);

  // Artwork and frame.
  body += artMarkup(card, theme, u, geom, editable);
  body += artFrameMarkup(theme, geom);

  // Header / rarity / cost / stats.
  body += collectionMarkup(card, theme, { ypx: 65, onDark: false, maxWidth: 310, editable });
  body += rarityMarkup(card, theme, { x: 688, y: 65, onDark: false, editable });
  body += costMarkup(card, theme, { cx: 108, cy: card.layout === 'relic' || geom.kind === 'circle' ? 136 : 138, r: 46, editable });
  body += statsMarkup(card, theme, { leftX: 110, rightX: 640, cy: 574, r: 36, editable });

  // Title + type line.
  if (card.title && !card.hidden.includes('title')) {
    const fit = fitLine(card.title, { maxWidth: 566, weight: 900, size: 55, minSize: 28, family: FONT.serif, letterSpacing: 2 });
    body += `<g${editable ? ' data-layer="title"' : ''}><text x="375" y="660" text-anchor="middle" font-family='${FONT.serif}' font-size="${fit.size}" font-weight="900" letter-spacing="${fit.letterSpacing.toFixed(2)}" fill="${theme.ink}">${escapeXml(fit.text)}</text></g>`;
  }
  if (card.typeLine && !card.hidden.includes('typeLine')) {
    const fit = fitLine(card.typeLine, { maxWidth: 520, weight: 600, size: 18.5, minSize: 9, family: FONT.sans, letterSpacing: 2.8 });
    body += `<g${editable ? ' data-layer="typeLine"' : ''}><text x="375" y="696" text-anchor="middle" font-family='${FONT.sans}' font-size="${fit.size}" font-weight="600" letter-spacing="${fit.letterSpacing.toFixed(2)}" fill="${theme.accentDeep}">${escapeXml(fit.text)}</text></g>`;
  }
  body += dividerMarkup(theme, 712);

  // Content panel.
  const hasAbilities = !card.hidden.includes('abilities') && card.abilities.length > 0;
  const hasTraits = !card.hidden.includes('traits') && card.traits.length > 0;
  if (hasAbilities || hasTraits) {
    const panel = { x: 56, y: 726, w: 638, h: 214 };
    const innerX = panel.x + 18;
    const innerW = panel.w - 36;
    const innerTop = panel.y + 16;
    const innerBottom = panel.y + panel.h - 16;
    let cursor = innerTop;
    let inner = '';
    let abilityPlan = null;
    if (hasTraits) {
      inner += chipsMarkup(card.traits, theme, { x: innerX, y: innerTop, maxWidth: innerW, height: 30, variant: 'paper', editable });
      cursor += 30 + (hasAbilities ? 9 : 0);
    }
    if (hasAbilities) {
      abilityPlan = layoutAbilities(card.abilities, { x: innerX, y: cursor, width: innerW, height: innerBottom - cursor, variant: 'paper', theme });
      defs.push(`<clipPath id="${u}-abilclip"><rect x="${innerX}" y="${cursor}" width="${innerW}" height="${Math.max(10, innerBottom - cursor)}" rx="8"/></clipPath>`);
      inner += `<g clip-path="url(#${u}-abilclip)">${abilityPlan.markup}</g>`;
    }
    const spare = hasAbilities && abilityPlan ? innerBottom - cursor - abilityPlan.used : 0;
    const flourish = hasAbilities && abilityPlan && abilityPlan.fits && spare > 44 ? panelFlourish(theme, innerBottom - 8, false) : '';
    body += `<g${editable ? ` data-layer="${hasAbilities ? 'abilities' : 'traits'}"` : ''}>
      <rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" rx="18" fill="${theme.panel}" fill-opacity=".9" stroke="${theme.panelStroke}" stroke-opacity=".8" stroke-width="1.2"/>
      <rect x="${panel.x + 6}" y="${panel.y + 6}" width="${panel.w - 12}" height="${panel.h - 12}" rx="13" fill="none" stroke="${theme.accent}" stroke-opacity=".22" stroke-width=".8"/>
      ${inner}
      ${flourish}
    </g>`;
  }

  body += flavorMarkup(card, theme, { top: 949, bottom: 1002, onDark: false, editable, maxWidth: 560 });
  body += footerMarkup(card, theme, { y: 1016, onDark: false, editable });
  body += customTextsMarkup(card, theme, { editable, selectedLayer });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_W} ${CARD_H}" width="${CARD_W}" height="${CARD_H}" role="img" aria-label="${escapeAttr(card.title || '卡牌')}" data-layout="${card.layout}"><defs>${defs.join('')}</defs><g clip-path="url(#${u}-cardclip)">${body}</g></svg>`;
}

// ---------------------------------------------------------------------------
// Public render API
// ---------------------------------------------------------------------------

let _uidSeq = 0;

/**
 * Render a card to a standalone SVG string.
 * @param {object} rawCard
 * @param {{ uid?: string, editable?: boolean, selectedLayer?: string|null }} options
 */
export function renderCardSvg(rawCard, { uid = null, editable = false, selectedLayer = null } = {}) {
  const card = normalizeCard(rawCard);
  const theme = THEMES[card.theme] || THEMES.midnight;
  const safeUid = String(uid || `cw${(_uidSeq += 1)}`).replace(/[^a-zA-Z0-9_-]/g, '') || `cw${(_uidSeq += 1)}`;
  if (card.layout === 'fullart') {
    return renderFullArt(card, theme, safeUid, { editable, selectedLayer });
  }
  return renderPaper(card, theme, safeUid, { editable, selectedLayer });
}

/** Small art crop for the artwork picker / template gallery. */
export function renderArtThumb(assetId, { className = '' } = {}) {
  const art = ART[assetId];
  return `<svg class="art-thumb-svg ${className}" viewBox="0 80 600 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${art ? art.body : ''}</svg>`;
}

/** Miniature pattern swatch for the pattern picker. */
export function renderPatternPreview(patternId) {
  const tile = patternId || 'none';
  if (tile === 'none' || !PATTERN_TILES[tile]) {
    return `<svg viewBox="0 0 120 80" aria-hidden="true" focusable="false"><rect width="120" height="80" fill="#121722"/><path d="M36 40h48" stroke="#4a4e5c" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="3 5"/></svg>`;
  }
  const id = `patprev${(_uidSeq += 1)}`;
  const pat = patternMarkup(id, tile, '#e7cf9b');
  return `<svg viewBox="0 0 120 80" aria-hidden="true" focusable="false"><defs>${pat.defs}</defs><rect width="120" height="80" fill="#121722"/><rect width="120" height="80" fill="${pat.fill}" opacity=".92"/></svg>`;
}

/** Default visual properties for a newly added free-text layer. */
export function defaultCustomText(card, index = 0) {
  const norm = normalizeCard(card);
  const theme = THEMES[norm.theme];
  const onPaper = norm.layout !== 'fullart';
  return {
    id: nextId('t'),
    text: '在此输入文字',
    x: 275,
    y: 470,
    width: 200,
    fontSize: 26,
    font: 'serif',
    color: theme.accentHi,
    weight: 700,
    italic: false,
    align: 'center',
    letterSpacing: 1,
    hidden: false,
  };
}

/** Artwork viewport (card units) for a card — used by canvas pan/zoom interactions. */
export function getArtViewport(rawCard) {
  return artGeometry(normalizeCard(rawCard));
}

export function layerLabel(layerId) {
  const map = {
    art: '卡图',
    pattern: '卡面纹样',
    cost: '费用徽章',
    stats: '攻防数值',
    rarity: '稀有度',
    title: '标题',
    typeLine: '类型行',
    traits: '特性标签',
    abilities: '能力区',
    flavor: '风味文字',
    footer: '页脚',
    collection: '系列 / 阵营',
  };
  if (layerId.startsWith('custom:')) return '自由文字';
  return map[layerId] || layerId;
}
