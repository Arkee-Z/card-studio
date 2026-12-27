// 牌匠 CARDWRIGHT — inline icon set (no external assets).
// All icons live on a 24×24 grid and inherit currentColor.

const S = 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';

export const ICONS = {
  // ---------- interface ----------
  undo: `<path ${S} d="M9 7L4 12l5 5"/><path ${S} d="M4 12h9a6 6 0 016 6v1"/>`,
  redo: `<path ${S} d="M15 7l5 5-5 5"/><path ${S} d="M20 12h-9a6 6 0 00-6 6v1"/>`,
  eye: `<path ${S} d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle ${S} cx="12" cy="12" r="2.6"/>`,
  eyeOff: `<path ${S} d="M3 3l18 18"/><path ${S} d="M10.6 6.1A10.7 10.7 0 0112 6c6 0 9.5 6 9.5 6a17 17 0 01-2.8 3.5M6.2 6.6A16.7 16.7 0 002.5 12S6 18 12 18c1.4 0 2.6-.3 3.8-.8"/><path ${S} d="M9.9 9.9a3 3 0 004.2 4.2"/>`,
  plus: `<path ${S} d="M12 5v14M5 12h14"/>`,
  minus: `<path ${S} d="M5 12h14"/>`,
  x: `<path ${S} d="M6 6l12 12M18 6L6 18"/>`,
  check: `<path ${S} d="M5 12.5l4.5 4.5L19 7"/>`,
  trash: `<path ${S} d="M4 7h16M9 7V4.8h6V7M6.5 7l.9 12.2h9.2L17.5 7"/><path ${S} d="M10 11v5M14 11v5"/>`,
  copy: `<rect ${S} x="8.5" y="8.5" width="11" height="11" rx="2"/><path ${S} d="M15.5 5.5v-1a2 2 0 00-2-2h-7a2 2 0 00-2 2v7a2 2 0 002 2h1"/>`,
  download: `<path ${S} d="M12 3.5v11M7.5 10.5L12 15l4.5-4.5M4.5 19.5h15"/>`,
  upload: `<path ${S} d="M12 15.5v-11M7.5 8.5L12 4l4.5 4.5M4.5 19.5h15"/>`,
  image: `<rect ${S} x="3.5" y="4.5" width="17" height="15" rx="2.2"/><circle ${S} cx="8.5" cy="9.5" r="1.5"/><path ${S} d="M4 17l5-4.5 4 3.5 2.5-2 4.5 4"/>`,
  palette: `<path ${S} d="M12 3a9 9 0 100 18c1.3 0 2.2-.8 2.2-1.9 0-.6-.2-1-.5-1.4-.3-.4-.5-.8-.5-1.3 0-1.1.9-1.9 2-1.9h1.6A4.2 4.2 0 0021 10.3C21 6.2 17 3 12 3z"/><circle cx="7.7" cy="10.4" r="1.1" fill="currentColor"/><circle cx="10.6" cy="7.2" r="1.1" fill="currentColor"/><circle cx="14.7" cy="7.6" r="1.1" fill="currentColor"/><circle cx="7.6" cy="14.3" r="1.1" fill="currentColor"/>`,
  layers: `<path ${S} d="M12 3.5l8.5 4.5L12 12.5 3.5 8 12 3.5z"/><path ${S} d="M4 12.3l8 4.2 8-4.2M4 16l8 4.2 8-4.2"/>`,
  type: `<path ${S} d="M5 6.5V4.5h14v2M12 4.5v15M8.5 19.5h7"/>`,
  sliders: `<path ${S} d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h7M15 17h5"/><circle ${S} cx="15" cy="7" r="2"/><circle ${S} cx="9" cy="12" r="2"/><circle ${S} cx="13" cy="17" r="2"/>`,
  layout: `<rect ${S} x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path ${S} d="M3.5 9h17M9 9v11.5"/>`,
  sparkle: `<path ${S} d="M12 2.5l1.9 6.4 6.6 1.6-6.6 1.9L12 19l-1.9-6.6L3.5 10.5l6.6-1.6L12 2.5z"/><path ${S} d="M19 17l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z"/>`,
  arrowLeft: `<path ${S} d="M19 12H5M11 6l-6 6 6 6"/>`,
  arrowRight: `<path ${S} d="M5 12h14M13 6l6 6-6 6"/>`,
  arrowUp: `<path ${S} d="M12 19V5M6 11l6-6 6 6"/>`,
  arrowDown: `<path ${S} d="M12 5v14M6 13l6 6 6-6"/>`,
  chevronDown: `<path ${S} d="M6 9l6 6 6-6"/>`,
  chevronRight: `<path ${S} d="M9 6l6 6-6 6"/>`,
  edit: `<path ${S} d="M14.5 5.5l4 4L8 20H4v-4L14.5 5.5z"/><path ${S} d="M12.5 7.5l4 4"/>`,
  info: `<circle ${S} cx="12" cy="12" r="9"/><path ${S} d="M12 11v6"/><circle cx="12" cy="7.6" r="1" fill="currentColor"/>`,
  help: `<circle ${S} cx="12" cy="12" r="9"/><path ${S} d="M9.4 9.2a2.7 2.7 0 115 1.6c-.9.9-2.4 1.4-2.4 2.7"/><circle cx="12" cy="17" r="1" fill="currentColor"/>`,
  more: `<circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/>`,
  fit: `<path ${S} d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>`,
  zoomIn: `<circle ${S} cx="10.5" cy="10.5" r="6.5"/><path ${S} d="M15.5 15.5L21 21M10.5 7.8v5.4M7.8 10.5h5.4"/>`,
  zoomOut: `<circle ${S} cx="10.5" cy="10.5" r="6.5"/><path ${S} d="M15.5 15.5L21 21M7.8 10.5h5.4"/>`,
  print: `<path ${S} d="M7 8V3.5h10V8M7 17H4.5a1.5 1.5 0 01-1.5-1.5v-5A2 2 0 015 8.5h14a2 2 0 012 2v5a1.5 1.5 0 01-1.5 1.5H19"/><rect ${S} x="7" y="13.5" width="10" height="7" rx="1"/>`,
  file: `<path ${S} d="M6 3.5h7.5L19 9v11.5H6V3.5z"/><path ${S} d="M13.5 3.5V9H19"/>`,
  folderOpen: `<path ${S} d="M3.5 7.5V5.8c0-.7.6-1.3 1.3-1.3h4l2 2h7c.7 0 1.3.6 1.3 1.3v1.7"/><path ${S} d="M4.2 9.5h16.6l-1.6 9.2H5.8L4.2 9.5z"/>`,
  external: `<path ${S} d="M13 5h6v6M19 5l-8 8M9 5H5.5A1.5 1.5 0 004 6.5v12A1.5 1.5 0 005.5 20h12a1.5 1.5 0 001.5-1.5V15"/>`,
  drag: `<circle cx="9" cy="6" r="1.4" fill="currentColor"/><circle cx="15" cy="6" r="1.4" fill="currentColor"/><circle cx="9" cy="12" r="1.4" fill="currentColor"/><circle cx="15" cy="12" r="1.4" fill="currentColor"/><circle cx="9" cy="18" r="1.4" fill="currentColor"/><circle cx="15" cy="18" r="1.4" fill="currentColor"/>`,
  lock: `<rect ${S} x="5" y="10.5" width="14" height="9.5" rx="2"/><path ${S} d="M8.5 10.5V7.8a3.5 3.5 0 017 0v2.7"/>`,
  shuffle: `<path ${S} d="M4 7h3.5c4.5 0 4.5 10 9 10H20M4 17h3.5c1.6 0 2.7-1.4 3.6-3M20 7h-3.5c-1.6 0-2.7 1.4-3.6 3M17 4l3 3-3 3M17 14l3 3-3 3"/>`,
  rotate: `<path ${S} d="M20 7v5h-5"/><path ${S} d="M19.3 12A7.6 7.6 0 105 16.5"/>`,
  grip: `<path ${S} d="M8 6h.01M16 6h.01M8 12h.01M16 12h.01M8 18h.01M16 18h.01" stroke-width="2.6"/>`,
  alignLeft: `<path ${S} d="M4 6h16M4 10.7h10M4 15.3h16M4 20h10"/>`,
  alignCenter: `<path ${S} d="M4 6h16M7 10.7h10M4 15.3h16M7 20h10"/>`,
  alignRight: `<path ${S} d="M4 6h16M10 10.7h10M4 15.3h16M10 20h10"/>`,
  cloudCheck: `<path ${S} d="M7 18.5a4.3 4.3 0 01-.6-8.6 6 6 0 0111.5.7A4 4 0 0117 18.5H7z"/><path ${S} d="M9 14l2.2 2.2L15 12.5"/>`,
  bookOpen: `<path ${S} d="M12 6.5C10.2 5 7.5 4.5 4 5v13c3.5-.5 6.2 0 8 1.5 1.8-1.5 4.5-2 8-1.5V5c-3.5-.5-6.2 0-8 1.5z"/><path ${S} d="M12 6.5v13"/>`,
  cards: `<rect ${S} x="7.5" y="4" width="11" height="15" rx="2"/><path ${S} d="M5 7.5v11A1.5 1.5 0 006.5 20H15"/>`,
  plusCircle: `<circle ${S} cx="12" cy="12" r="9"/><path ${S} d="M12 8v8M8 12h8"/>`,
  bookmarkPlus: `<path ${S} d="M6.5 3.5h11a1.5 1.5 0 011.5 1.5v15l-7-3.9-7 3.9V5a1.5 1.5 0 011.5-1.5z"/><path ${S} d="M12 7.5v5M9.5 10h5"/>`,
  bookmark: `<path ${S} d="M6.5 3.5h11a1.5 1.5 0 011.5 1.5v15l-7-3.9-7 3.9V5a1.5 1.5 0 011.5-1.5z"/>`,
  // ---------- ability icons ----------
  spark: `<path ${S} d="M12 2.8l1.9 6.1 6.1 2-6.1 2L12 19l-1.9-6.1L4 10.9l6.1-2L12 2.8z"/><circle cx="19" cy="18.5" r="1.1" fill="currentColor"/><circle cx="5.3" cy="18" r=".8" fill="currentColor"/>`,
  flame: `<path ${S} d="M12.5 2.5c.4 3 4.8 4.7 4.8 9.4a5.3 5.3 0 01-10.6 0c0-2 .8-3.4 2.1-4.5.2 1.6.9 2.6 2 3.1 0-3 .4-5.6 1.7-8z"/><path ${S} d="M12 13.2c-1.2 1-1.8 1.9-1.8 3a1.8 1.8 0 003.6 0c0-1.1-.6-2-1.8-3z"/>`,
  leaf: `<path ${S} d="M4.5 19.5C4.5 10 10 4.5 19.5 4.5c0 9.5-5.5 15-15 15z"/><path ${S} d="M4.8 19.2C9 14.8 12 11.8 16.5 8.5M9.5 14.5l.2-4.2M12 12l4.2-.2"/>`,
  star: `<path ${S} d="M12 2.8l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.3 1.2-6.5L2.5 9.7l6.6-.9L12 2.8z"/>`,
  moon: `<path ${S} d="M20 14.6A8.6 8.6 0 019.4 4a8.4 8.4 0 1010.6 10.6z"/><path ${S} d="M16.5 4.2l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7.7-1.7z"/>`,
  sword: `<path ${S} d="M20.5 3.5L11 13M15 4l5 5M6 13l5 5M8.2 15.8L4 20M4 16.5l3.5 3.5"/>`,
  shield: `<path ${S} d="M12 2.8l7.2 2.8v5.6c0 4.5-3 8-7.2 10-4.2-2-7.2-5.5-7.2-10V5.6L12 2.8z"/><path ${S} d="M12 7.5v7.8M8.8 11h6.4"/>`,
  heart: `<path ${S} d="M12 20.2S3.8 15.4 3.8 9.2A4.6 4.6 0 0112 6.3a4.6 4.6 0 018.2 2.9c0 6.2-8.2 11-8.2 11z"/>`,
  eye: `<path ${S} d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle ${S} cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="1" fill="currentColor"/>`,
  skull: `<path ${S} d="M12 2.8a7.2 7.2 0 00-7.2 7.2c0 2.6 1.3 4.5 3.1 5.5v2.9h8.2v-2.9c1.8-1 3.1-2.9 3.1-5.5A7.2 7.2 0 0012 2.8z"/><circle cx="9" cy="10.6" r="1.5" fill="currentColor"/><circle cx="15" cy="10.6" r="1.5" fill="currentColor"/><path ${S} d="M10 18.4v2.8M14 18.4v2.8M12 15v2.2"/>`,
  bolt: `<path ${S} d="M13.5 2.5L4.5 13.8h6.2L9 21.5l9.5-12h-6.3l1.3-7z"/>`,
  compass: `<circle ${S} cx="12" cy="12" r="8.8"/><path ${S} d="M15.5 8.5l-2 5-5 2 2-5 5-2z"/><circle cx="12" cy="12" r="1" fill="currentColor"/>`,
  key: `<circle ${S} cx="8" cy="8" r="4"/><path ${S} d="M10.9 10.9L20 20M16.2 16.2l2.3-2.3M13.5 13.5l2-2"/>`,
  crown: `<path ${S} d="M3 8.2l4.1 3.2L12 4l4.9 7.4L21 8.2l-1.9 10.3H4.9L3 8.2z"/><path ${S} d="M5.3 15.5h13.4"/>`,
  feather: `<path ${S} d="M20 4c-5 .3-9.4 2.4-12.2 6.2C6 12.6 5 15.7 4.5 20c4.3-.5 7.4-1.5 9.8-3.3C18 14 19.7 9 20 4z"/><path ${S} d="M4.5 20L15 9.5M10.5 14.5H15M9 10.5h5"/>`,
  drop: `<path ${S} d="M12 2.8C9 6.8 5 10 5 14.1a7 7 0 0014 0C19 10 15 6.8 12 2.8z"/><path ${S} d="M8.7 14.6c0 1.9 1.2 3.2 3 3.6"/>`,
  book: `<path ${S} d="M12 6.3C10.2 4.8 7.5 4.3 4 4.8v13.4c3.5-.5 6.2 0 8 1.5 1.8-1.5 4.5-2 8-1.5V4.8c-3.5-.5-6.2 0-8 1.5z"/><path ${S} d="M12 6.3v13.4M7 8.8h2.3M7 11.8h2.3M14.7 8.8H17M14.7 11.8H17"/>`,
  coin: `<circle ${S} cx="12" cy="12" r="8.8"/><circle ${S} cx="12" cy="12" r="5.3"/><path ${S} d="M12 8.5l1.1 2.2 2.4.4-1.7 1.7.4 2.4-2.2-1.1-2.2 1.1.4-2.4-1.7-1.7 2.4-.4L12 8.5z"/>`,
  wind: `<path ${S} d="M3 8.5h10.2a2.8 2.8 0 10-2.8-2.8M3 12.5h16.2a2.7 2.7 0 11-2.7 2.7M3 16.5h6.5"/>`,
  sun: `<circle ${S} cx="12" cy="12" r="4"/><path ${S} d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>`,
  wave: `<path ${S} d="M2.5 9c2 0 2.6-2 4.8-2s2.8 2 4.7 2 2.6-2 4.8-2 2.8 2 4.7 2M2.5 14c2 0 2.6-2 4.8-2s2.8 2 4.7 2 2.6-2 4.8-2 2.8 2 4.7 2M2.5 19c2 0 2.6-2 4.8-2s2.8 2 4.7 2 2.6-2 4.8-2 2.8 2 4.7 2"/>`,
  clock: `<circle ${S} cx="12" cy="12" r="8.8"/><path ${S} d="M12 6.8V12l3.6 2.2"/><path ${S} d="M12 1.9v1.5M12 20.6v1.5M1.9 12h1.5M20.6 12h1.5"/>`,
  root: `<path ${S} d="M12 3v8M12 11c-2.5 2-4 3.7-4.6 6.2M12 11c2.5 2 4 3.7 4.6 6.2M12 11c-1 2.2-1.4 4.3-1.2 7M12 11c1 2.2 1.4 4.3 1.2 7"/><path ${S} d="M8.5 6.5C7 5.5 5.5 5.2 4 5.5M15.5 6.5c1.5-1 3-1.3 4.5-1M7.4 17.2c-1.3.5-2.5 1.3-3.4 2.3M16.6 17.2c1.3.5 2.5 1.3 3.4 2.3"/>`,
  claw: `<path ${S} d="M5 19.5C5.5 13.5 8 8.5 12 4.5M9 19.8c.4-5.2 2.4-9.2 5.6-12.6M13.4 20c.2-4.3 1.8-7.6 4.3-10.3"/>`,
};

export const ABILITY_ICONS = [
  { id: 'spark', label: '星辉' },
  { id: 'flame', label: '烈焰' },
  { id: 'leaf', label: '木灵' },
  { id: 'star', label: '星辰' },
  { id: 'moon', label: '月影' },
  { id: 'sword', label: '锋刃' },
  { id: 'shield', label: '守护' },
  { id: 'heart', label: '生命' },
  { id: 'eye', label: '洞察' },
  { id: 'skull', label: '幽冥' },
  { id: 'bolt', label: '雷光' },
  { id: 'compass', label: '指引' },
  { id: 'key', label: '秘钥' },
  { id: 'crown', label: '王权' },
  { id: 'feather', label: '疾风' },
  { id: 'drop', label: '潮汐' },
  { id: 'book', label: '典籍' },
  { id: 'coin', label: '财富' },
  { id: 'wind', label: '气流' },
  { id: 'sun', label: '日耀' },
  { id: 'wave', label: '波涛' },
  { id: 'clock', label: '时序' },
  { id: 'root', label: '根须' },
  { id: 'claw', label: '兽爪' },
];

export function iconInner(name) {
  return ICONS[name] || ICONS.spark;
}

/** Returns an inline interface icon. */
export function icon(name, size = 18, cls = '') {
  return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${iconInner(name)}</svg>`;
}

export function abilityIconLabel(id) {
  return (ABILITY_ICONS.find((i) => i.id === id) || ABILITY_ICONS[0]).label;
}
