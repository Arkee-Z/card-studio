// 牌匠 CARDWRIGHT — workbench application.
// Native ES modules, zero dependencies, offline. State lives in localStorage.

import { icon, ABILITY_ICONS, abilityIconLabel } from './icons.js';
import { ART, ART_ORDER } from './art.js';
import { TEMPLATES, SAMPLE_DECK, DEFAULT_DECK_META, RARITY_OPTIONS, TRAIT_SUGGESTIONS } from './presets.js';
import {
  renderCardSvg,
  renderArtThumb,
  renderPatternPreview,
  normalizeCard,
  defaultCustomText,
  nextId,
  THEMES,
  THEME_ORDER,
  LAYOUT_OPTIONS,
  ART_SHAPE_OPTIONS,
  PATTERN_OPTIONS,
  CUSTOM_FONTS,
  RARITY_META,
  getArtViewport,
  layerLabel,
  escapeXml,
} from './render.js';
import {
  svgMarkupToPng,
  downloadBlob,
  downloadText,
  createZip,
  buildPrintSheetHtml,
  openPrintSheet,
  sanitizeFilename,
} from './export.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'cardwright.workbench.v1';
const MAX_ABILITIES = 4;
const MAX_TRAITS = 5;
const MAX_CUSTOM = 8;
const MAX_CUSTOM_TEMPLATES = 20;
const MAX_TEMPLATE_NAME = 12;
const ZOOM_STEPS = [0.6, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
const ART_NAMES = {
  astral: '星穹回响',
  ember: '赤烬王座',
  verdant: '苍森低语',
  tide: '潮汐挽歌',
  frost: '霜境孤塔',
  clockwork: '齿轮之心',
  void: '深渊回响',
  sakura: '绯樱秘境',
};

const LAYER_ICONS = {
  title: 'type',
  typeLine: 'type',
  traits: 'sparkle',
  abilities: 'book',
  flavor: 'feather',
  footer: 'file',
  rarity: 'star',
  collection: 'cards',
  cost: 'coin',
  stats: 'shield',
  pattern: 'sparkle',
  art: 'image',
};

const LAYER_TARGETS = {
  title: { tab: 'content', anchor: '#sec-identity', focus: '#edit-title' },
  typeLine: { tab: 'content', anchor: '#sec-identity', focus: '#edit-typeLine' },
  rarity: { tab: 'content', anchor: '#sec-identity', focus: '#edit-rarity' },
  cost: { tab: 'content', anchor: '#sec-identity', focus: '#edit-cost' },
  stats: { tab: 'content', anchor: '#sec-identity', focus: '#edit-attack' },
  traits: { tab: 'content', anchor: '#sec-traits' },
  abilities: { tab: 'content', anchor: '#sec-abilities' },
  flavor: { tab: 'content', anchor: '#sec-narrative', focus: '#edit-flavor' },
  collection: { tab: 'content', anchor: '#sec-narrative', focus: '#edit-collection' },
  footer: { tab: 'content', anchor: '#sec-narrative', focus: '#edit-footer' },
  art: { tab: 'face', anchor: '#sec-art' },
  pattern: { tab: 'face', anchor: '#sec-pattern' },
};

const RANGE_FMT = {
  'art.zoom': (v) => `${Math.round(v * 100)}%`,
  'art.x': (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`,
  'art.y': (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`,
  patternOpacity: (v) => `${Math.round(v * 100)}%`,
};

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let deck = null;
let activeId = null;
let customTemplates = [];
const ui = {
  tab: 'face',
  selectedLayer: null,
  zoom: 1,
  modal: null,
  previewIndex: 0,
  exportScale: 2,
  exportBusy: false,
  iconPicker: null,
  modalReturnFocus: null,
  galleryTab: 'builtin',
};
const history = { stack: [], index: -1, lastKey: null, lastTime: 0 };
let drag = null;
let saveTimer = null;
let saveErrorShown = false;
let thumbCache = new Map();
let templatePreviewCache = new Map();

// Cached element refs.
const els = {};

// ---------------------------------------------------------------------------
// Tiny helpers
// ---------------------------------------------------------------------------

const pad2 = (n) => String(n).padStart(2, '0');
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const clone = (obj) => JSON.parse(JSON.stringify(obj));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function getActive() {
  return deck?.cards.find((c) => c.id === activeId) || null;
}
function getActiveIndex() {
  return deck?.cards.findIndex((c) => c.id === activeId) ?? -1;
}
function rarityName(id) {
  return RARITY_META[id]?.name || '普通';
}
function layoutName(id) {
  return LAYOUT_OPTIONS.find((l) => l.id === id)?.name || '满幅';
}
function themeName(id) {
  return THEMES[id]?.name || '星夜';
}
function artName(card) {
  if (card.art.upload) return '自定义';
  return ART[card.art.asset]?.name || ART_NAMES[card.art.asset] || '内置卡图';
}
function patternName(id) {
  return PATTERN_OPTIONS.find((p) => p.id === id)?.name || '无纹样';
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------

function showToast(message, { type = 'info', action = null, onAction = null, duration = 3400 } = {}) {
  const root = $('#toast-root');
  if (!root) return;
  while (root.children.length >= 3) root.firstElementChild?.remove();
  const node = document.createElement('div');
  node.className = `toast${type === 'error' ? ' is-error' : ''}`;
  node.setAttribute('role', type === 'error' ? 'alert' : 'status');
  node.innerHTML = `<span class="toast-ic">${icon(type === 'error' ? 'info' : 'sparkle', 15)}</span><span class="toast-msg">${escapeXml(message)}</span>`;
  let timer = null;
  const dismiss = () => {
    if (!node.isConnected) return;
    clearTimeout(timer);
    node.classList.add('is-leaving');
    setTimeout(() => node.remove(), 190);
  };
  if (action && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.className = 'toast-action';
    btn.type = 'button';
    btn.textContent = action;
    btn.addEventListener('click', () => {
      dismiss();
      onAction();
    });
    node.appendChild(btn);
  }
  const close = document.createElement('button');
  close.className = 'toast-close';
  close.type = 'button';
  close.setAttribute('aria-label', '关闭通知');
  close.innerHTML = icon('x', 13);
  close.addEventListener('click', dismiss);
  node.appendChild(close);
  root.appendChild(node);
  timer = setTimeout(dismiss, duration);
}

// ---------------------------------------------------------------------------
// Storage & history
// ---------------------------------------------------------------------------

function createSampleDeck() {
  const meta = { ...DEFAULT_DECK_META };
  return {
    name: meta.name || '星陨纪元',
    subtitle: meta.subtitle || 'MYRIA · 第一幕',
    author: meta.author || '弥夜工坊',
    cards: SAMPLE_DECK.map((c) => normalizeCard(clone(c))),
  };
}

function readSaved() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return { deck: null, activeId: null, customTemplates: [], storage: false };
  }
  if (!raw) return { deck: null, activeId: null, customTemplates: [], storage: true };
  try {
    const payload = JSON.parse(raw);
    const clean = sanitizeDeck(payload?.deck ?? payload, { allowEmpty: true });
    if (!clean) return { deck: null, activeId: null, customTemplates: [], storage: true };
    const wanted = payload?.activeId;
    const templates = sanitizeCustomTemplates(payload?.customTemplates ?? payload?.templates);
    return {
      deck: clean,
      activeId: clean.cards.some((c) => c.id === wanted) ? wanted : clean.cards[0]?.id || null,
      customTemplates: templates,
      storage: true,
    };
  } catch {
    return { deck: null, activeId: null, customTemplates: [], storage: true };
  }
}

/**
 * A custom template is a saved card design: visual + all content.
 * `defaults` is a complete Card object without `id` (normalised on load).
 */
function sanitizeTemplate(raw) {
  if (!raw || typeof raw !== 'object' || !raw.defaults || typeof raw.defaults !== 'object') return null;
  const name = String(raw.name ?? '').trim().replace(/\s+/g, ' ').slice(0, MAX_TEMPLATE_NAME);
  if (!name) return null;
  const defaults = normalizeCard({ ...raw.defaults, id: raw.defaults.id || 'tpl' });
  delete defaults.id;
  defaults.customTexts = (defaults.customTexts || []).map((c, i) => ({ ...c, id: c.id || nextId('t') }));
  return {
    id: String(raw.id || nextId('tpl')),
    name,
    blurb: String(raw.blurb ?? '').trim().replace(/\s+/g, ' ').slice(0, 48),
    custom: true,
    icon: 'cards',
    createdAt: Number(raw.createdAt) || Date.now(),
    defaults,
  };
}

function sanitizeCustomTemplates(rawList, { limit = MAX_CUSTOM_TEMPLATES } = {}) {
  const out = [];
  if (!Array.isArray(rawList)) return out;
  const ids = new Set();
  const names = new Set(TEMPLATES.map((t) => String(t.name || '').trim().toLowerCase()));
  const reservedIds = new Set(TEMPLATES.map((t) => t.id));
  for (const raw of rawList) {
    const tpl = sanitizeTemplate(raw);
    if (!tpl) continue;
    if (ids.has(tpl.id) || reservedIds.has(tpl.id)) tpl.id = nextId('tpl');
    const nameKey = tpl.name.toLowerCase();
    if (names.has(nameKey)) continue;
    ids.add(tpl.id);
    names.add(nameKey);
    out.push(tpl);
    if (out.length >= limit) break;
  }
  return out;
}

/** Build normalised template defaults from the current card. */
function templateDefaultsFromCard(card, mode = 'full') {
  const copy = clone(card);
  delete copy.id;
  copy.customTexts = (copy.customTexts || []).map((c) => ({ ...c, id: nextId('t') }));
  if (mode === 'blank') {
    copy.title = '未命名卡牌';
    copy.typeLine = card.typeLine || '新卡牌 · 类型';
    copy.flavor = '';
    copy.traits = [];
    copy.footer = 'MYRIA · 000/120';
    copy.customTexts = [];
    copy.abilities = (card.abilities.length ? card.abilities : [{ icon: 'spark', name: '', text: '' }]).map((ab, i) => ({
      icon: ab.icon || 'spark',
      name: `新能力 ${i + 1}`,
      text: '',
    }));
  }
  const norm = normalizeCard({ ...copy, id: 'tpl' });
  delete norm.id;
  return norm;
}

function findTemplate(id) {
  return TEMPLATES.find((t) => t.id === id) || customTemplates.find((t) => t.id === id) || null;
}

function takenTemplateName(name) {
  const key = String(name || '').trim().toLowerCase();
  return [...TEMPLATES, ...customTemplates].some((t) => String(t.name || '').trim().toLowerCase() === key);
}

function uniqueTemplateName(base) {
  const clipped = [...String(base || '')].slice(0, MAX_TEMPLATE_NAME).join('');
  const start = clipped || '我的模板';
  if (!takenTemplateName(start)) return start;
  for (let i = 2; i < 100; i += 1) {
    const suffix = ` ${i}`;
    const stem = [...start].slice(0, MAX_TEMPLATE_NAME - suffix.length).join('');
    const candidate = `${stem}${suffix}`;
    if (!takenTemplateName(candidate)) return candidate;
  }
  return `${start.slice(0, 8)} ${Date.now().toString(36).slice(-2)}`.slice(0, MAX_TEMPLATE_NAME);
}

function mergeCustomTemplates(incoming) {
  const clean = sanitizeCustomTemplates(incoming);
  let added = 0;
  let updated = 0;
  for (const tpl of clean) {
    const byId = customTemplates.find((t) => t.id === tpl.id);
    if (byId) {
      if (JSON.stringify(byId) !== JSON.stringify(tpl)) {
        Object.assign(byId, tpl);
        updated += 1;
      }
      continue;
    }
    if (customTemplates.some((t) => t.name.toLowerCase() === tpl.name.toLowerCase())) continue;
    if (customTemplates.length >= MAX_CUSTOM_TEMPLATES) break;
    customTemplates.push(tpl);
    added += 1;
  }
  if (added || updated) templatePreviewCache = new Map();
  return { added, updated };
}

function sanitizeDeck(raw, { allowEmpty = false } = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const rawCards = Array.isArray(raw.cards) ? raw.cards : null;
  if (!rawCards) return null;
  if (!allowEmpty && rawCards.length === 0) return null;
  const cards = [];
  const seen = new Set();
  for (let i = 0; i < rawCards.length; i += 1) {
    const src = rawCards[i];
    if (!src || typeof src !== 'object') throw new Error(`第 ${i + 1} 张卡牌的数据无效`);
    const card = normalizeCard({ ...src, id: src.id || nextId('c') });
    if (seen.has(card.id)) card.id = nextId('c');
    seen.add(card.id);
    cards.push(card);
  }
  const name = String(raw.name ?? raw.meta?.name ?? '未命名牌组').trim().slice(0, 24) || '未命名牌组';
  const subtitle = String(raw.subtitle ?? raw.meta?.subtitle ?? '').trim().slice(0, 40);
  const author = String(raw.author ?? raw.meta?.author ?? '').trim().slice(0, 30);
  return { name, subtitle, author, cards };
}

function payloadForExport() {
  return {
    app: 'cardwright',
    version: 1,
    exportedAt: new Date().toISOString(),
    deck: {
      name: deck.name,
      subtitle: deck.subtitle,
      author: deck.author,
      cards: deck.cards,
    },
    customTemplates: customTemplates.map((t) => ({
      id: t.id,
      name: t.name,
      blurb: t.blurb,
      icon: t.icon,
      createdAt: t.createdAt,
      defaults: t.defaults,
    })),
  };
}

function updateSaveState(state, text) {
  const el = $('#save-state');
  if (!el) return;
  el.classList.toggle('is-saving', state === 'saving');
  el.classList.toggle('is-error', state === 'error');
  const label = $('#save-text');
  if (label) label.textContent = text || (state === 'saving' ? '保存中…' : state === 'error' ? '无法保存到本机' : '已保存');
  el.title =
    state === 'error'
      ? '浏览器本地存储不可用或空间不足，当前修改仅在本次会话保留。可导出 JSON 备份。'
      : state === 'saving'
        ? '正在自动保存到本机浏览器'
        : '修改已自动保存到本机浏览器';
}

function scheduleSave() {
  updateSaveState('saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 420);
}

function saveNow() {
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, savedAt: Date.now(), activeId, deck, customTemplates }));
    updateSaveState('saved');
  } catch (err) {
    updateSaveState('error');
    if (!saveErrorShown) {
      saveErrorShown = true;
      showToast('本地存储空间不足，当前修改可能无法在刷新后保留。建议导出牌组 JSON 备份。', { type: 'error', duration: 5200 });
    }
  }
}

function pushHistory(key = null, { force = false } = {}) {
  const snap = JSON.stringify(deck);
  const now = Date.now();
  const top = history.index >= 0 ? history.stack[history.index] : null;
  if (top && top.snap === snap) {
    top.activeId = activeId;
    history.lastKey = key;
    history.lastTime = now;
    updateTopbar();
    return;
  }
  if (!force && key && key === history.lastKey && now - history.lastTime < 1400 && history.index >= 0) {
    history.stack[history.index] = { snap, activeId };
    history.lastTime = now;
    history.lastKey = key;
  } else {
    history.stack = history.stack.slice(0, history.index + 1);
    history.stack.push({ snap, activeId });
    if (history.stack.length > 60) history.stack.shift();
    history.index = history.stack.length - 1;
    history.lastKey = key;
    history.lastTime = now;
  }
  updateTopbar();
}

function resetHistory() {
  history.stack = [{ snap: JSON.stringify(deck), activeId }];
  history.index = 0;
  history.lastKey = null;
  history.lastTime = 0;
  updateTopbar();
}

/** Keep the current entry's active card in sync without creating a history step. */
function syncHistoryActive() {
  const entry = history.stack[history.index];
  if (entry) entry.activeId = activeId;
}

function undo() {
  if (ui.modal) return;
  if (history.index <= 0) {
    showToast('没有可以撤销的操作');
    return;
  }
  history.index -= 1;
  restoreFromHistory();
  showToast('已撤销上一步');
}

function redo() {
  if (ui.modal) return;
  if (history.index >= history.stack.length - 1) {
    showToast('没有可以重做的操作');
    return;
  }
  history.index += 1;
  restoreFromHistory();
  showToast('已重做');
}

function restoreFromHistory() {
  const entry = history.stack[history.index];
  try {
    const restored = JSON.parse(entry.snap);
    deck = sanitizeDeck(restored, { allowEmpty: true }) || restored;
  } catch {
    return;
  }
  history.lastKey = null;
  history.lastTime = 0;
  activeId = deck.cards.some((c) => c.id === entry.activeId) ? entry.activeId : deck.cards[0]?.id || null;
  if (ui.selectedLayer?.startsWith('custom:')) {
    const id = ui.selectedLayer.slice(7);
    const card = getActive();
    if (!card?.customTexts.some((c) => c.id === id && !c.hidden)) ui.selectedLayer = null;
  }
  closeIconPicker();
  renderAll();
  syncDeckMetaInputs(true);
  scheduleSave();
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------

const LOGO_MARK = `<svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
  <path d="M20 2.8l14.4 8.3v16.6L20 36l-14.4-8.3V11.1L20 2.8z" fill="#111622" stroke="#d7b276" stroke-width="1.4"/>
  <path d="M20 8.5l9.5 5.5v10L20 29.5 10.5 24V14L20 8.5z" fill="none" stroke="#e7c98c" stroke-opacity=".42"/>
  <path d="M20 11l2.2 6.8L29 20l-6.8 2.2L20 29l-2.2-6.8L11 20l6.8-2.2L20 11z" fill="#f0d391"/>
  <circle cx="20" cy="20" r="1.5" fill="#171208"/>
</svg>`;

function shellHtml() {
  return `
  <div class="app-shell">
    <header class="topbar">
      <div class="brand" aria-label="牌匠 CARDWRIGHT">
        <span class="brand-mark">${LOGO_MARK}</span>
        <span class="brand-text"><span class="brand-name">牌匠</span><span class="brand-en">CARDWRIGHT STUDIO</span></span>
      </div>
      <span class="topbar-divider" aria-hidden="true"></span>
      <div class="doc-chip" aria-label="当前牌组与卡牌">
        <span class="doc-deck" id="doc-deck"></span>
        <span class="doc-sep" aria-hidden="true">/</span>
        <span class="doc-card" id="doc-card"></span>
      </div>
      <div class="topbar-spacer"></div>
      <div class="save-state" id="save-state" role="status" title="修改已自动保存到本机浏览器">
        <span class="save-dot" aria-hidden="true"></span><span id="save-text">已保存</span>
      </div>
      <div class="topbar-actions">
        <button class="icon-btn" type="button" data-action="undo" id="btn-undo" title="撤销 (Ctrl+Z)" aria-label="撤销">${icon('undo', 17)}</button>
        <button class="icon-btn" type="button" data-action="redo" id="btn-redo" title="重做 (Ctrl+Shift+Z)" aria-label="重做">${icon('redo', 17)}</button>
        <span class="topbar-divider" aria-hidden="true"></span>
        <button class="icon-btn" type="button" data-action="open-help" title="快捷键与帮助 (?)" aria-label="快捷键与帮助">${icon('help', 17)}</button>
        <button class="icon-btn" type="button" data-action="save-as-template" id="btn-save-template" title="将当前卡牌存为自定义模板" aria-label="将当前卡牌存为自定义模板">${icon('bookmarkPlus', 17)}</button>
        <button class="btn btn-ghost" type="button" data-action="open-preview" id="btn-preview" title="预览卡牌 (P)">${icon('eye', 15)} <span>预览</span></button>
        <button class="btn btn-primary" type="button" data-action="open-export" id="btn-export" title="导出作品 (Ctrl+E)">${icon('download', 15)} <span>导出</span></button>
      </div>
    </header>

    <div class="workspace">
      <aside class="rail" aria-label="牌组">
        <div class="rail-top">
          <div class="rail-eyebrow"><span>我的牌组</span><span class="rail-count" id="rail-count">0 张</span></div>
          <button class="rail-add-btn" type="button" data-action="open-templates" title="新建卡牌" aria-label="新建卡牌">${icon('plus', 16)}</button>
        </div>
        <div class="deck-meta">
          <input class="deck-name-input" id="deck-name" type="text" maxlength="24" spellcheck="false" autocomplete="off" aria-label="牌组名称" value="${escapeXml(deck.name)}" />
          <div class="deck-sub-row">
            <input class="deck-sub-input" id="deck-subtitle" type="text" maxlength="40" spellcheck="false" autocomplete="off" aria-label="牌组副标题" value="${escapeXml(deck.subtitle)}" />
          </div>
        </div>
        <div class="rail-rule"><span>卡牌</span><span class="rail-rule-line"></span><span id="rail-rule-count">0 张</span></div>
        <div class="card-list" id="card-list"></div>
        <button class="rail-add-card" type="button" data-action="open-templates">${icon('plus', 14)} <span>新建一张卡牌</span></button>
        <div class="rail-foot">
          <span class="rail-foot-item">${icon('cloudCheck', 12)} <span>仅保存在本机</span></span>
          <span class="rail-foot-item">63 × 88 mm</span>
        </div>
      </aside>

      <main class="stage-wrap" aria-label="卡牌画布">
        <div class="stage-bar">
          <div class="stage-bar-left" id="stage-chips"></div>
          <div class="stage-bar-right">
            <div class="zoom-ctl" role="group" aria-label="画布缩放">
              <button class="icon-btn sm" type="button" data-action="zoom-out" title="缩小" aria-label="缩小">${icon('minus', 14)}</button>
              <button class="zoom-value" type="button" data-action="zoom-reset" id="zoom-value" title="恢复适应大小">100%</button>
              <button class="icon-btn sm" type="button" data-action="zoom-in" title="放大" aria-label="放大">${icon('plus', 14)}</button>
              <span class="zoom-divider" aria-hidden="true"></span>
              <button class="icon-btn sm" type="button" data-action="zoom-fit" title="适应窗口" aria-label="适应窗口">${icon('fit', 14)}</button>
            </div>
          </div>
        </div>
        <div class="stage" id="stage" tabindex="-1">
          <div class="stage-inner" id="stage-inner">
            <div class="card-shell" id="card-shell"><div class="card-host" id="card-host"></div></div>
            <div class="card-caption" id="card-caption"><span>正面 · FRONT</span><span>63 × 88 mm</span></div>
          </div>
          <div class="stage-empty" id="stage-empty" hidden>
            <div class="stage-empty-icon">${icon('cards', 30)}</div>
            <h2>牌组还空着</h2>
            <p>从一套版式开始做第一张牌，或者把之前导出的牌组 JSON 带回来。</p>
            <div class="stage-empty-actions">
              <button class="btn btn-primary" type="button" data-action="open-templates">${icon('plus', 15)} 新建第一张卡牌</button>
              <button class="btn btn-ghost" type="button" data-action="trigger-import">${icon('upload', 15)} 导入牌组</button>
              <button class="btn btn-ghost" type="button" data-action="restore-sample">${icon('sparkle', 15)} 载入示例牌组</button>
            </div>
          </div>
        </div>
        <div class="stage-foot">
          <div class="hints">
            <span class="hint"><b>点击</b> 卡面元素定位编辑</span>
            <span class="hint-sep" aria-hidden="true"></span>
            <span class="hint"><b>拖拽</b> 自由文字与卡图</span>
            <span class="hint-sep" aria-hidden="true"></span>
            <span class="hint"><b>滚轮</b> 在卡面上缩放卡图</span>
          </div>
          <div class="foot-dim">750 × 1050 · 300 DPI READY</div>
        </div>
      </main>

      <aside class="inspector" id="inspector" aria-label="卡牌属性">
        <div class="inspector-tabs" role="tablist" aria-label="属性分类">
          <button class="insp-tab is-active" type="button" role="tab" data-tab="face" aria-selected="true">${icon('palette', 14)}<span>卡面</span></button>
          <button class="insp-tab" type="button" role="tab" data-tab="content" aria-selected="false">${icon('type', 14)}<span>内容</span></button>
          <button class="insp-tab" type="button" role="tab" data-tab="layers" aria-selected="false">${icon('layers', 14)}<span>图层</span></button>
          <span class="insp-index" id="insp-index">CARD 01</span>
        </div>
        <div class="inspector-body" id="inspector-body" role="tabpanel"></div>
      </aside>
    </div>
  </div>`;
}

function mountShell() {
  const app = $('#app');
  app.innerHTML = shellHtml();
  els.app = app;
  els.stage = $('#stage');
  els.stageInner = $('#stage-inner');
  els.cardHost = $('#card-host');
  els.cardShell = $('#card-shell');
  els.stageEmpty = $('#stage-empty');
  els.cardList = $('#card-list');
  els.inspectorBody = $('#inspector-body');
  els.inspector = $('#inspector');
  els.zoomValue = $('#zoom-value');
  els.stageChips = $('#stage-chips');
  els.modalRoot = $('#modal-root');
  els.popoverRoot = $('#popover-root');
  els.toastRoot = $('#toast-root');
  els.uploadArt = $('#upload-art');
  els.importDeck = $('#import-deck');
}

// ---------------------------------------------------------------------------
// Topbar / rail / stage chrome
// ---------------------------------------------------------------------------

function updateTopbar() {
  const card = getActive();
  const docDeck = $('#doc-deck');
  const docCard = $('#doc-card');
  if (docDeck) docDeck.textContent = deck?.name?.trim() || '未命名牌组';
  if (docCard) docCard.textContent = card ? card.title || '未命名卡牌' : '尚无卡牌';
  const undoBtn = $('#btn-undo');
  const redoBtn = $('#btn-redo');
  if (undoBtn) undoBtn.disabled = history.index <= 0;
  if (redoBtn) redoBtn.disabled = history.index >= history.stack.length - 1;
  const previewBtn = $('#btn-preview');
  const exportBtn = $('#btn-export');
  const saveTplBtn = $('#btn-save-template');
  if (previewBtn) previewBtn.disabled = !card;
  if (exportBtn) exportBtn.disabled = !card;
  if (saveTplBtn) {
    const templatesFull = customTemplates.length >= MAX_CUSTOM_TEMPLATES;
    saveTplBtn.disabled = !card || templatesFull;
    saveTplBtn.title = !card
      ? '先选中一张卡牌，再存为模板'
      : templatesFull
        ? `最多保存 ${MAX_CUSTOM_TEMPLATES} 个自定义模板，请先删除不用的模板`
        : '将当前卡牌存为自定义模板';
  }
  document.title = `${card ? `${card.title || '未命名卡牌'} · ` : ''}${deck?.name?.trim() || '牌组'} — 牌匠 CARDWRIGHT`;
  const idxEl = $('#insp-index');
  if (idxEl) idxEl.textContent = card ? `CARD ${pad2(getActiveIndex() + 1)} / ${pad2(deck.cards.length)}` : 'CARD —';
}

function syncDeckMetaInputs(force = false) {
  const nameEl = $('#deck-name');
  const subEl = $('#deck-subtitle');
  if (nameEl && (force || document.activeElement !== nameEl)) nameEl.value = deck?.name || '';
  if (subEl && (force || document.activeElement !== subEl)) subEl.value = deck?.subtitle || '';
}

function updateStageChips() {
  const card = getActive();
  if (!els.stageChips) return;
  if (!card) {
    els.stageChips.innerHTML = '';
    return;
  }
  els.stageChips.innerHTML = `<span class="stage-chip gold">${icon('layout', 13)} ${layoutName(card.layout)}版式</span>
    <span class="stage-chip">${icon('palette', 13)} ${themeName(card.theme)}主题</span>
    <span class="stage-chip dim">${artName(card)}</span>`;
}

// ---------------------------------------------------------------------------
// Render: rail
// ---------------------------------------------------------------------------

function thumbFor(card) {
  const sig = JSON.stringify(card);
  const cached = thumbCache.get(card.id);
  if (cached && cached.sig === sig) return cached.svg;
  const uid = `thumb-${String(card.id).replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const svg = renderCardSvg(card, { uid });
  thumbCache.set(card.id, { sig, svg });
  return svg;
}

function cardRowHtml(card, index, active) {
  return `<div class="card-row${active ? ' is-active' : ''}" data-card-id="${escapeXml(card.id)}" role="button" tabindex="0" aria-current="${active ? 'true' : 'false'}" aria-label="编辑卡牌 ${escapeXml(card.title || '未命名卡牌')}" title="${escapeXml(card.title || '未命名卡牌')}">
    <div class="card-thumb-wrap">
      <div class="card-thumb">${thumbFor(card)}</div>
      <span class="card-num">${pad2(index + 1)}</span>
    </div>
    <div class="card-row-info">
      <div class="card-row-title">${escapeXml(card.title || '未命名卡牌')}</div>
      <div class="card-row-type">${escapeXml(card.typeLine || '未设置类型')}</div>
      <div class="card-row-meta"><span class="rarity-dot rarity-${escapeXml(card.rarity)}"></span>${escapeXml(rarityName(card.rarity))}<span>·</span>${escapeXml(layoutName(card.layout))}</div>
    </div>
    <div class="card-row-actions">
      <button class="mini-btn" type="button" data-action="duplicate-card" data-id="${escapeXml(card.id)}" title="复制卡牌" aria-label="复制《${escapeXml(card.title)}》">${icon('copy', 13)}</button>
      <button class="mini-btn danger" type="button" data-action="delete-card" data-id="${escapeXml(card.id)}" title="删除卡牌" aria-label="删除《${escapeXml(card.title)}》">${icon('trash', 13)}</button>
    </div>
  </div>`;
}

function renderRailList({ scrollActive = false } = {}) {
  const list = els.cardList || $('#card-list');
  if (!list) return;
  const prevScroll = list.scrollTop;
  const active = activeId;
  const rows = deck.cards.map((card, i) => cardRowHtml(card, i, card.id === active)).join('');
  list.innerHTML = rows || `<div class="rail-empty">牌组里还没有卡牌。<br/>点击下方按钮，从一套版式开始。</div>`;
  list.scrollTop = prevScroll;
  const count = `${deck.cards.length} 张`;
  const rc = $('#rail-count');
  const rrc = $('#rail-rule-count');
  if (rc) rc.textContent = count;
  if (rrc) rrc.textContent = count;
  // Remove cached thumbnails for removed cards.
  const ids = new Set(deck.cards.map((c) => c.id));
  for (const key of thumbCache.keys()) {
    if (!ids.has(key)) thumbCache.delete(key);
  }
  if (scrollActive) {
    const activeRow = list.querySelector('.card-row.is-active');
    if (activeRow) activeRow.scrollIntoView({ block: 'nearest' });
  }
}

// ---------------------------------------------------------------------------
// Render: canvas
// ---------------------------------------------------------------------------

function renderCanvas() {
  const host = els.cardHost || $('#card-host');
  if (!host) return;
  const card = getActive();
  if (!card) {
    host.innerHTML = '';
    if (els.stageInner) els.stageInner.hidden = true;
    if (els.stageEmpty) els.stageEmpty.hidden = false;
    updateStageChips();
    return;
  }
  if (els.stageInner) els.stageInner.hidden = false;
  if (els.stageEmpty) els.stageEmpty.hidden = true;
  host.innerHTML = renderCardSvg(card, { uid: 'main', editable: true, selectedLayer: ui.selectedLayer });
  updateStageChips();
}

function layoutCanvas() {
  const stage = els.stage || $('#stage');
  const shell = els.cardShell || $('#card-shell');
  const inner = els.stageInner || $('#stage-inner');
  const zv = els.zoomValue || $('#zoom-value');
  if (!stage || !shell) return;
  if (!getActive()) {
    if (zv) zv.textContent = '—';
    return;
  }
  const availW = stage.clientWidth - 92;
  const availH = stage.clientHeight - 84;
  const fitW = clamp(Math.min(availW, Math.max(220, availH) * (750 / 1050)), 220, 760);
  const width = Math.round(fitW * ui.zoom);
  shell.style.width = `${width}px`;
  inner?.style.setProperty('--card-w', `${width}px`);
  if (zv) zv.textContent = `${Math.round(ui.zoom * 100)}%`;
}

// ---------------------------------------------------------------------------
// Inspector: shared field builders
// ---------------------------------------------------------------------------

function fieldLabel(text, iconName = null) {
  return `<label><span class="lbl">${iconName ? icon(iconName, 12) : ''}${text}</span></label>`;
}

function rangeField({ label, edit, value, min, max, step, customId = null, disabled = false, format = null }) {
  const fmt = format || RANGE_FMT[edit] || ((v) => String(v));
  const pct = Math.round(((Number(value) - min) / (max - min)) * 100);
  const id = `edit-${edit.replace(/[^a-zA-Z0-9]/g, '-')}${customId ? '-' + customId : ''}`;
  return `<div class="slider-field">
    <div class="slider-head"><label for="${id}">${label}</label><span class="range-val">${fmt(Number(value))}</span></div>
    <input type="range" id="${id}" data-edit="${edit}" ${customId ? `data-custom-id="${escapeXml(customId)}"` : ''} min="${min}" max="${max}" step="${step}" value="${value}" style="--p:${pct}%" ${disabled ? 'disabled' : ''} />
  </div>`;
}

function textareaField({ id, edit, value, placeholder = '', rows = 2, maxlength = 160, customId = null, abilityIndex = null, ariaLabel = '' }) {
  const isAbility = abilityIndex !== null && abilityIndex !== undefined;
  const attrs = [
    `id="${id}"`,
    `class="${isAbility ? 'ab-text' : ''}"`,
    `data-edit="${edit}"`,
    customId ? `data-custom-id="${escapeXml(customId)}"` : '',
    isAbility ? `data-ability-index="${abilityIndex}"` : '',
    ariaLabel ? `aria-label="${escapeXml(ariaLabel)}"` : '',
    `rows="${rows}"`,
    `maxlength="${maxlength}"`,
    `placeholder="${escapeXml(placeholder)}"`,
  ]
    .filter(Boolean)
    .join(' ');
  return `<textarea ${attrs}>${escapeXml(value ?? '')}</textarea>`;
}

// ---------------------------------------------------------------------------
// Inspector: face tab
// ---------------------------------------------------------------------------

function layoutGlyph(id) {
  if (id === 'fullart') {
    return `<svg width="32" height="40" viewBox="0 0 32 40" aria-hidden="true"><rect x="2" y="2" width="28" height="36" rx="4" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2 23l8-7 6 5 5-4 9 7v10a4 4 0 01-4 4H6a4 4 0 01-4-4z" fill="currentColor" opacity=".3"/><path d="M2 27h28" stroke="currentColor" stroke-width="1" opacity=".55"/><circle cx="20.5" cy="12" r="3" fill="currentColor" opacity=".6"/><path d="M9 31h14M11 34h10" stroke="currentColor" stroke-width="1" opacity=".55" stroke-linecap="round"/></svg>`;
  }
  if (id === 'archive') {
    return `<svg width="32" height="40" viewBox="0 0 32 40" aria-hidden="true"><rect x="2" y="2" width="28" height="36" rx="4" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6 20V13c0-5 4.5-8 10-8s10 3 10 8v7z" fill="currentColor" opacity=".3"/><path d="M6 20V13c0-5 4.5-8 10-8s10 3 10 8v7" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M8 27h16M8 30h16M8 33h10" stroke="currentColor" stroke-width="1" opacity=".55" stroke-linecap="round"/></svg>`;
  }
  return `<svg width="32" height="40" viewBox="0 0 32 40" aria-hidden="true"><rect x="2" y="2" width="28" height="36" rx="4" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="16" cy="16" r="9.5" fill="currentColor" opacity=".28" stroke="currentColor" stroke-width="1.2"/><circle cx="16" cy="16" r="7" fill="none" stroke="currentColor" stroke-width=".7" opacity=".6"/><path d="M8 29h16M8 32h16M8 35h9" stroke="currentColor" stroke-width="1" opacity=".55" stroke-linecap="round"/></svg>`;
}

function faceHtml(card) {
  const theme = THEMES[card.theme];
  const layout = LAYOUT_OPTIONS.find((l) => l.id === card.layout) || LAYOUT_OPTIONS[0];
  const shapeLocked = card.layout !== 'archive';
  const art = card.art;
  const patternDisabled = card.pattern === 'none' || card.hidden.includes('pattern');

  const layoutButtons = LAYOUT_OPTIONS.map(
    (l) => `<button class="layout-tile${card.layout === l.id ? ' is-active' : ''}" type="button" data-action="set-layout" data-value="${l.id}" title="${escapeXml(l.desc)}" aria-pressed="${card.layout === l.id}">
      <span class="layout-glyph">${layoutGlyph(l.id)}</span>
      <span class="layout-name">${l.name}</span>
      <span class="layout-en">${l.en}</span>
    </button>`,
  ).join('');

  const themeButtons = THEME_ORDER.map((id) => {
    const t = THEMES[id];
    const bg = `linear-gradient(140deg, ${t.swatch[0]} 0 38%, ${t.swatch[1]} 38% 68%, ${t.swatch[2]} 68% 100%)`;
    return `<button class="theme-tile${card.theme === id ? ' is-active' : ''}" type="button" data-action="set-theme" data-value="${id}" title="${escapeXml(t.note)}" aria-pressed="${card.theme === id}">
      <span class="theme-swatch" style="background:${bg}"></span>
      <span class="theme-name">${t.name}</span>
    </button>`;
  }).join('');

  const artTiles = ART_ORDER.map((id) => {
    const name = ART[id]?.name || ART_NAMES[id] || id;
    return `<button class="art-tile${!art.upload && art.asset === id ? ' is-active' : ''}" type="button" data-action="set-art" data-value="${id}" title="${escapeXml(name)} · 内置卡图" aria-pressed="${!art.upload && art.asset === id}">
      <span class="art-tile-img">${renderArtThumb(id)}</span>
      <span class="art-tile-name">${escapeXml(name)}</span>
    </button>`;
  }).join('');

  const uploadTile = `<button class="art-tile${art.upload ? ' is-active' : ''}" type="button" data-action="upload-art" title="上传自定义卡图" aria-pressed="${!!art.upload}">
      <span class="art-upload-box">${icon('upload', 17)}<span>上传卡图</span></span>
      <span class="art-tile-name">自定义</span>
    </button>`;

  const uploadStrip = art.upload
    ? `<div class="upload-strip">
        <img src="${escapeXml(art.upload)}" alt="自定义卡图缩略图" />
        <div class="upload-strip-info"><strong>自定义卡图</strong><span>已裁切至画框，可拖拽平移到合适位置</span></div>
        <button class="mini-btn" type="button" data-action="clear-upload" title="移除自定义卡图" aria-label="移除自定义卡图">${icon('x', 14)}</button>
      </div>`
    : '';

  const shapeMarkup = shapeLocked
    ? `<div class="form-note">${icon('info', 13)}<span>${card.layout === 'relic' ? '圆章版式固定使用圆形画框；切换至「典藏」版式可选拱形、圆角与正圆。' : '满幅版式下卡图自动铺满整张卡面；切换至「典藏」或「圆章」版式可使用画框裁切。'}</span></div>`
    : `<div class="sec-sub"><span>画框形状</span><span class="sec-note">Art shape</span></div>
      <div class="seg" role="group" aria-label="画框形状">${ART_SHAPE_OPTIONS.map((s) => `<button class="seg-btn${(art.shape || 'arch') === s.id ? ' is-active' : ''}" type="button" data-action="set-shape" data-value="${s.id}" aria-pressed="${(art.shape || 'arch') === s.id}">${icon(s.icon, 12)} ${s.name}</button>`).join('')}</div>`;

  const patternButtons = PATTERN_OPTIONS.map(
    (p) => `<button class="pattern-tile${card.pattern === p.id ? ' is-active' : ''}" type="button" data-action="set-pattern" data-value="${p.id}" title="${p.name}" aria-pressed="${card.pattern === p.id}">
      <span class="pattern-preview">${renderPatternPreview(p.id)}</span>
      <span class="pattern-tile-name">${p.name}</span>
    </button>`,
  ).join('');

  return `
  <section class="sec" id="sec-layout">
    <div class="sec-head"><h3>版式</h3><span class="sec-note">Layout</span></div>
    <div class="layout-grid" role="group" aria-label="卡牌版式">${layoutButtons}</div>
    <p class="sec-desc">${escapeXml(layout.desc)}</p>
  </section>

  <section class="sec" id="sec-theme">
    <div class="sec-head"><h3>主题</h3><span class="sec-note">${escapeXml(theme.en)}</span></div>
    <div class="theme-grid" role="group" aria-label="卡牌主题">${themeButtons}</div>
    <p class="sec-desc">${escapeXml(theme.name)} · ${escapeXml(theme.note)}。主题同时决定纸面、墨色与金属饰边的配色。</p>
  </section>

  <section class="sec" id="sec-art">
    <div class="sec-head"><h3>卡图</h3><button class="text-btn" type="button" data-action="upload-art">${icon('upload', 12)} 上传自定义</button></div>
    <div class="art-grid" role="group" aria-label="内置卡图">${artTiles}${uploadTile}</div>
    ${uploadStrip}
    ${rangeField({ label: '缩放', edit: 'art.zoom', value: art.zoom, min: 1, max: 2.2, step: 0.01 })}
    ${rangeField({ label: '焦点 · 水平', edit: 'art.x', value: art.x, min: -1, max: 1, step: 0.02, disabled: art.zoom <= 1.001 })}
    ${rangeField({ label: '焦点 · 垂直', edit: 'art.y', value: art.y, min: -1, max: 1, step: 0.02, disabled: art.zoom <= 1.001 })}
    ${shapeMarkup}
    <div class="sec-sub"><span>构图操作</span><button class="text-btn" type="button" data-action="reset-art">${icon('rotate', 12)} 重置卡图构图</button></div>
    <p class="hint-text">${icon('info', 12)} 在画布上直接拖拽卡图可平移，滚轮可缩放；焦点参数随缩放值增大而生效。</p>
  </section>

  <section class="sec" id="sec-pattern">
    <div class="sec-head"><h3>卡面纹样</h3><span class="sec-note">Pattern</span></div>
    <div class="pattern-grid" role="group" aria-label="卡面纹样">${patternButtons}</div>
    ${rangeField({ label: '纹样浓度', edit: 'patternOpacity', value: card.patternOpacity, min: 0, max: 0.6, step: 0.01, disabled: patternDisabled })}
    <p class="hint-text">${icon('info', 12)} 纹样叠在卡图与纸面之上，低浓度更适合文字较多的卡面。无纹样时可在「图层」中查看或隐藏。</p>
  </section>`;
}

// ---------------------------------------------------------------------------
// Inspector: content tab
// ---------------------------------------------------------------------------

function traitsEditorHtml(card) {
  const full = card.traits.length >= MAX_TRAITS;
  const suggestions = TRAIT_SUGGESTIONS.filter((t) => !card.traits.includes(t)).slice(0, 8);
  const chips = card.traits
    .map(
      (t, i) => `<span class="trait-chip"><span>${escapeXml(t)}</span><button type="button" data-action="remove-trait" data-index="${i}" title="移除特性 ${escapeXml(t)}" aria-label="移除特性 ${escapeXml(t)}">${icon('x', 11)}</button></span>`,
    )
    .join('');
  return `<div class="trait-editor">
      <div class="trait-chips">${chips}</div>
      <div class="trait-add-row">
        <input type="text" id="trait-input" maxlength="8" placeholder="${full ? '已达到 5 个特性上限' : '输入新特性，回车添加'}" autocomplete="off" spellcheck="false" ${full ? 'disabled' : ''} />
        <button class="trait-add-btn" type="button" data-action="add-trait" title="添加特性" aria-label="添加特性" ${full ? 'disabled' : ''}>${icon('plus', 15)}</button>
      </div>
      ${suggestions.length && !full ? `<div class="suggest-label">灵感词条</div><div class="suggest-row">${suggestions.map((t) => `<button class="suggest-chip" type="button" data-action="suggest-trait" data-trait="${escapeXml(t)}">${icon('plus', 10)} ${escapeXml(t)}</button>`).join('')}</div>` : ''}
      <p class="hint-text">${icon('info', 12)} 特性最多 5 个，每个不超过 8 个字，会以标签形式排在能力区上方。</p>
    </div>`;
}

function abilityCardHtml(ab, i, total) {
  const iconId = ab.icon || 'spark';
  return `<div class="ability-card" data-ability-card="${i}">
      <div class="ability-head">
        <span class="ability-idx">0${i + 1}</span>
        <button class="icon-pick-btn" type="button" data-action="open-icon-picker" data-index="${i}" title="更换能力图标" aria-label="更换能力图标：${escapeXml(abilityIconLabel(iconId))}">
          ${icon(iconId, 15)}<span>${escapeXml(abilityIconLabel(iconId))}</span><span class="chev">${icon('chevronDown', 11)}</span>
        </button>
        <div class="ability-tools">
          <button class="mini-btn" type="button" data-action="move-ability" data-index="${i}" data-dir="-1" title="上移能力" aria-label="上移能力" ${i === 0 ? 'disabled' : ''}>${icon('arrowUp', 12)}</button>
          <button class="mini-btn" type="button" data-action="move-ability" data-index="${i}" data-dir="1" title="下移能力" aria-label="下移能力" ${i === total - 1 ? 'disabled' : ''}>${icon('arrowDown', 12)}</button>
          <button class="mini-btn danger" type="button" data-action="remove-ability" data-index="${i}" title="删除能力" aria-label="删除能力">${icon('trash', 12)}</button>
        </div>
      </div>
      <input class="ab-name" type="text" data-ability-index="${i}" data-edit="name" maxlength="20" placeholder="能力名称" value="${escapeXml(ab.name)}" autocomplete="off" spellcheck="false" aria-label="能力 ${i + 1} 名称" />
      ${textareaField({ id: `ab-text-${i}`, edit: 'text', value: ab.text, placeholder: '描述这个能力在游戏中如何生效…', rows: 2, maxlength: 160, abilityIndex: i, ariaLabel: `能力 ${i + 1} 描述` })}
    </div>`;
}

function customTextEditorHtml(card, c) {
  const alignButtons = [
    { id: 'left', icon: 'alignLeft', label: '左对齐' },
    { id: 'center', icon: 'alignCenter', label: '居中' },
    { id: 'right', icon: 'alignRight', label: '右对齐' },
  ]
    .map((a) => `<button class="seg-btn${c.align === a.id ? ' is-active' : ''}" type="button" data-action="set-custom-align" data-value="${a.id}" title="${a.label}" aria-label="${a.label}" aria-pressed="${c.align === a.id}">${icon(a.icon, 12)}</button>`)
    .join('');
  const fontOptions = Object.values(CUSTOM_FONTS).map((f) => `<option value="${f.id}" ${c.font === f.id ? 'selected' : ''}>${f.name}</option>`).join('');
  const weightOptions = [400, 500, 600, 700, 800, 900].map((w) => `<option value="${w}" ${c.weight === w ? 'selected' : ''}>${w}</option>`).join('');
  return `<div class="custom-editor" id="custom-editor" data-custom-editor="${escapeXml(c.id)}">
      <div class="custom-editor-head"><span class="custom-editor-title">文字块样式</span><span class="sec-note">${c.hidden ? '已隐藏' : '可拖拽'}</span></div>
      <div class="field">
        <label for="custom-text">文字内容 <span class="char-count" data-custom-count>${c.text.length}/80</span></label>
        ${textareaField({ id: 'custom-text', edit: 'text', value: c.text, placeholder: '输入要放在卡面上的文字…', rows: 2, maxlength: 80, customId: c.id })}
      </div>
      <div class="field-row cols-2">
        <div class="field"><label for="custom-font">字体</label><div class="select-wrap"><select id="custom-font" data-edit="font" data-custom-id="${escapeXml(c.id)}">${fontOptions}</select></div></div>
        <div class="field"><label for="custom-weight">字重</label><div class="select-wrap"><select id="custom-weight" data-edit="weight" data-custom-id="${escapeXml(c.id)}">${weightOptions}</select></div></div>
      </div>
      <div class="field-row cols-3">
        <div class="field"><label for="custom-size">字号</label><input id="custom-size" type="number" data-edit="fontSize" data-custom-id="${escapeXml(c.id)}" min="10" max="96" step="1" value="${c.fontSize}" /></div>
        <div class="field"><label>颜色</label><div class="color-field"><input type="color" data-edit="color" data-custom-id="${escapeXml(c.id)}" value="${/^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#f3d79b'}" aria-label="文字颜色" /><span>${escapeXml(c.color)}</span></div></div>
        <div class="field"><label for="custom-spacing">字距</label><input id="custom-spacing" type="number" data-edit="letterSpacing" data-custom-id="${escapeXml(c.id)}" min="-2" max="14" step="0.5" value="${c.letterSpacing}" /></div>
      </div>
      <div class="field-row cols-2">
        <div class="field"><label>对齐</label><div class="seg" role="group" aria-label="文字对齐">${alignButtons}</div></div>
        <div class="field"><label>样式</label><button class="toggle-btn${c.italic ? ' is-active' : ''}" type="button" data-action="toggle-custom-italic" aria-pressed="${c.italic}">斜体</button></div>
      </div>
      <div class="field-row cols-3">
        <div class="field"><label for="custom-x">X</label><input id="custom-x" type="number" data-edit="x" data-custom-id="${escapeXml(c.id)}" min="0" max="740" step="1" value="${Math.round(c.x)}" /></div>
        <div class="field"><label for="custom-y">Y</label><input id="custom-y" type="number" data-edit="y" data-custom-id="${escapeXml(c.id)}" min="0" max="1040" step="1" value="${Math.round(c.y)}" /></div>
        <div class="field"><label for="custom-width">宽度</label><input id="custom-width" type="number" data-edit="width" data-custom-id="${escapeXml(c.id)}" min="40" max="700" step="1" value="${Math.round(c.width)}" /></div>
      </div>
      <div class="custom-editor-foot">
        <p class="hint-text">${icon('info', 12)} 在卡面上拖拽文字可移动，拖右下角手柄可调宽度。</p>
        <button class="text-btn danger" type="button" data-action="remove-custom" data-id="${escapeXml(c.id)}">${icon('trash', 12)} 删除</button>
      </div>
    </div>`;
}

function contentHtml(card) {
  const rarityOptions = RARITY_OPTIONS.map((r) => `<option value="${r.id}" ${card.rarity === r.id ? 'selected' : ''}>${r.name}</option>`).join('');
  const selectedCustom = card.customTexts.find((c) => `custom:${c.id}` === ui.selectedLayer) || null;
  const customList = card.customTexts
    .map(
      (c) => `<button class="custom-row${selectedCustom?.id === c.id ? ' is-active' : ''}" type="button" data-action="select-custom" data-id="${escapeXml(c.id)}" aria-pressed="${selectedCustom?.id === c.id}">
        <span class="custom-row-swatch" style="background:${escapeXml(c.color)}"></span>
        <span class="custom-row-label">${escapeXml(c.text.trim() || '空文字')}</span>
        <span class="custom-row-meta">${c.hidden ? '隐藏' : `${c.fontSize}px`}</span>
      </button>`,
    )
    .join('');
  const customSection = `<section class="sec" id="sec-custom">
      <div class="sec-head"><h3>自由文字</h3><button class="text-btn" type="button" data-action="add-custom-text" ${card.customTexts.length >= MAX_CUSTOM ? 'disabled' : ''}>${icon('plus', 12)} 添加文字块</button></div>
      ${card.customTexts.length ? `<div class="custom-list">${customList}</div>` : `<p class="custom-empty-note">还没有自由文字。添加后可拖到卡面的任意位置，独立设置字体、字号、颜色与对齐，适合限量编号、额外标注或签名。</p>`}
      ${selectedCustom ? customTextEditorHtml(card, selectedCustom) : card.customTexts.length ? `<p class="hint-text">${icon('info', 12)} 从上方选择一个文字块编辑样式，或直接在画布上点击它。</p>` : ''}
    </section>`;

  return `
  <section class="sec" id="sec-identity">
    <div class="sec-head"><h3>卡牌身份</h3><span class="sec-note">Identity</span></div>
    <div class="field">
      <label for="edit-title">标题</label>
      <input id="edit-title" type="text" data-edit="title" maxlength="30" value="${escapeXml(card.title)}" placeholder="输入卡牌标题" autocomplete="off" spellcheck="false" />
    </div>
    <div class="field">
      <label for="edit-typeLine">类型行</label>
      <input id="edit-typeLine" type="text" data-edit="typeLine" maxlength="32" value="${escapeXml(card.typeLine)}" placeholder="例如：英雄 · 星界" autocomplete="off" spellcheck="false" />
    </div>
    <div class="field-row cols-2">
      <div class="field"><label for="edit-rarity">稀有度</label><div class="select-wrap"><select id="edit-rarity" data-edit="rarity">${rarityOptions}</select></div></div>
      <div class="field"><label for="edit-cost">费用</label><input id="edit-cost" type="number" data-edit="cost" min="0" max="99" step="1" value="${card.cost ?? ''}" placeholder="留空隐藏" /></div>
    </div>
    <div class="field-row cols-2">
      <div class="field"><label for="edit-attack"><span class="lbl">${icon('sword', 12)} 攻击</span></label><input id="edit-attack" type="number" data-edit="attack" min="0" max="99" step="1" value="${card.attack ?? ''}" placeholder="留空隐藏" /></div>
      <div class="field"><label for="edit-health"><span class="lbl">${icon('heart', 12)} 生命</span></label><input id="edit-health" type="number" data-edit="health" min="0" max="99" step="1" value="${card.health ?? ''}" placeholder="留空隐藏" /></div>
    </div>
    <p class="hint-text">${icon('info', 12)} 费用、攻击、生命留空时对应徽章自动隐藏；已隐藏的图层在重新输入后会恢复显示。</p>
  </section>

  <section class="sec" id="sec-traits">
    <div class="sec-head"><h3>特性标签</h3><span class="sec-note">${card.traits.length} / ${MAX_TRAITS}</span></div>
    ${traitsEditorHtml(card)}
  </section>

  <section class="sec" id="sec-abilities">
    <div class="sec-head"><h3>能力</h3><span class="sec-note">${card.abilities.length} / ${MAX_ABILITIES}</span></div>
    <div class="ability-list">${card.abilities.map((ab, i) => abilityCardHtml(ab, i, card.abilities.length)).join('')}</div>
    <button class="add-row-btn" type="button" data-action="add-ability" ${card.abilities.length >= MAX_ABILITIES ? 'disabled' : ''}>${icon('plus', 13)} 添加能力</button>
    <p class="hint-text">${icon('info', 12)} 每条能力包含一个图标、名称与效果描述。文字较多时会自动缩放；内容超出面板容量的部分会在卡面被裁切，建议每条描述控制在 60 字以内并用「预览」检查。</p>
  </section>

  <section class="sec" id="sec-narrative">
    <div class="sec-head"><h3>叙事与页脚</h3><span class="sec-note">Narrative</span></div>
    <div class="field">
      <label for="edit-flavor">风味文字 <span class="char-count" id="flavor-count">${card.flavor.length}/80</span></label>
      <textarea id="edit-flavor" data-edit="flavor" rows="2" maxlength="80" placeholder="一句让这张卡活起来的话…">${escapeXml(card.flavor)}</textarea>
    </div>
    <div class="field">
      <label for="edit-collection">系列 / 阵营</label>
      <input id="edit-collection" type="text" data-edit="collection" maxlength="32" value="${escapeXml(card.collection)}" placeholder="显示在卡面顶部" autocomplete="off" spellcheck="false" />
    </div>
    <div class="field">
      <label for="edit-footer">页脚</label>
      <input id="edit-footer" type="text" data-edit="footer" maxlength="44" value="${escapeXml(card.footer)}" placeholder="编号、绘师、版权信息…" autocomplete="off" spellcheck="false" />
    </div>
  </section>

  ${customSection}`;
}

// ---------------------------------------------------------------------------
// Inspector: layers tab
// ---------------------------------------------------------------------------

function layersFor(card) {
  const list = [];
  const add = (id, meta, exists = true) => {
    if (!exists) return;
    list.push({ id, label: layerLabel(id), meta: String(meta ?? ''), hidden: card.hidden.includes(id), icon: LAYER_ICONS[id] || 'layers' });
  };
  add('title', card.title || '未命名', true);
  add('typeLine', card.typeLine || '未设置', !!card.typeLine);
  add('traits', `${card.traits.length} 个特性`, card.traits.length > 0);
  add('abilities', `${card.abilities.length} 条能力`, card.abilities.length > 0);
  add('flavor', card.flavor || '未填写', !!card.flavor);
  add('footer', card.footer || '未填写', !!card.footer);
  add('rarity', rarityName(card.rarity), true);
  add('collection', card.collection || '未填写', !!card.collection);
  add('stats', `攻 ${card.attack ?? '—'} / 血 ${card.health ?? '—'}`, card.attack !== null || card.health !== null);
  add('cost', `费用 ${card.cost ?? '—'}`, card.cost !== null);
  add('pattern', card.pattern === 'none' ? '无纹样' : `${patternName(card.pattern)} · ${Math.round(card.patternOpacity * 100)}%`, card.pattern !== 'none');
  add('art', artName(card), true);
  return list;
}

function layersHtml(card) {
  const builtins = layersFor(card);
  const visibleBuiltin = builtins.filter((l) => !l.hidden).length;
  const customRows = card.customTexts
    .map(
      (c, i) => `<div class="layer-row is-custom${ui.selectedLayer === `custom:${c.id}` ? ' is-selected' : ''}${c.hidden ? ' is-hidden' : ''}">
        <button class="layer-main" type="button" data-action="open-layer" data-layer-id="custom:${escapeXml(c.id)}" title="编辑文字块">
          <span class="layer-icon">${icon('type', 14)}</span>
          <span class="layer-label">${escapeXml(c.text.trim() || `文字块 ${i + 1}`)}</span>
          <span class="layer-meta">${c.hidden ? '已隐藏' : `${c.fontSize}px`}</span>
        </button>
        <button class="layer-eye" type="button" data-action="toggle-layer" data-layer-id="custom:${escapeXml(c.id)}" aria-label="${c.hidden ? '显示' : '隐藏'}文字块" title="${c.hidden ? '显示' : '隐藏'}" aria-pressed="${!c.hidden}">${icon(c.hidden ? 'eyeOff' : 'eye', 15)}</button>
      </div>`,
    )
    .join('');
  const builtinRows = builtins
    .map(
      (l) => `<div class="layer-row${l.hidden ? ' is-hidden' : ''}">
        <button class="layer-main" type="button" data-action="open-layer" data-layer-id="${l.id}" title="定位编辑 ${escapeXml(l.label)}">
          <span class="layer-icon">${icon(l.icon, 14)}</span>
          <span class="layer-label">${escapeXml(l.label)}</span>
          <span class="layer-meta">${escapeXml(l.meta)}</span>
        </button>
        <button class="layer-eye" type="button" data-action="toggle-layer" data-layer-id="${l.id}" aria-label="${l.hidden ? '显示' : '隐藏'}${escapeXml(l.label)}" title="${l.hidden ? '显示' : '隐藏'}" aria-pressed="${!l.hidden}">${icon(l.hidden ? 'eyeOff' : 'eye', 15)}</button>
      </div>`,
    )
    .join('');

  return `<p class="layer-note">图层按叠放顺序从上到下排列。点击图层名称可定位到对应编辑区；关闭眼睛即可暂时隐藏该元素，隐藏不会删除内容，导出时也不会出现。</p>
    <div class="layer-group-label"><span>自由文字 · 最上层</span><span>${card.customTexts.length}</span></div>
    ${customRows ? `<div class="layer-list">${customRows}</div>` : `<div class="layer-empty">还没有自由文字。可在「内容」页添加，它会始终显示在所有卡面元素之上。</div>`}
    <div class="layer-group-label"><span>卡面图层</span><span>${visibleBuiltin} / ${builtins.length} 可见</span></div>
    <div class="layer-list">${builtinRows}</div>`;
}

// ---------------------------------------------------------------------------
// Render: inspector
// ---------------------------------------------------------------------------

function updateTabs() {
  $$('.insp-tab').forEach((btn) => {
    const active = btn.dataset.tab === ui.tab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
}

function autoGrow(textarea) {
  if (!textarea || textarea.tagName !== 'TEXTAREA') return;
  textarea.style.height = 'auto';
  textarea.style.height = `${Math.min(Math.max(textarea.scrollHeight, 40), 420)}px`;
}

function autoGrowAll(root) {
  $$('textarea', root || document).forEach(autoGrow);
}

function renderInspector({ preserveScroll = true, focus = null, scrollTo = null } = {}) {
  const body = els.inspectorBody || $('#inspector-body');
  if (!body) return;
  const card = getActive();
  const scroll = preserveScroll ? body.scrollTop : 0;
  if (!card) {
    body.innerHTML = `<div class="inspector-empty"><div class="ie-mark">${icon('cards', 20)}</div>还没有选中卡牌。<br/>从左侧选择一张卡牌，或新建一张开始设计。</div>`;
    updateTabs();
    return;
  }
  if (ui.tab === 'content') body.innerHTML = contentHtml(card);
  else if (ui.tab === 'layers') body.innerHTML = layersHtml(card);
  else body.innerHTML = faceHtml(card);
  updateTabs();
  body.scrollTop = scroll;
  requestAnimationFrame(() => {
    autoGrowAll(body);
    if (focus) {
      const el = body.querySelector(focus);
      if (el) {
        el.focus({ preventScroll: true });
        if (el.tagName === 'INPUT' && el.type === 'text') {
          const len = el.value.length;
          try {
            el.setSelectionRange(len, len);
          } catch {
            /* noop */
          }
        }
        el.scrollIntoView({ block: 'nearest' });
      }
    }
    if (scrollTo) {
      const el = body.querySelector(scrollTo);
      if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
}

// ---------------------------------------------------------------------------
// Render: modals
// ---------------------------------------------------------------------------

function templatePreview(tpl) {
  if (templatePreviewCache.has(tpl.id)) return templatePreviewCache.get(tpl.id);
  const card = normalizeCard({ ...clone(tpl.defaults), id: `tpl-${tpl.id}` });
  const svg = renderCardSvg(card, { uid: `tpl-${tpl.id}` });
  templatePreviewCache.set(tpl.id, svg);
  return svg;
}

function templateCardHtml(tpl, { custom = false } = {}) {
  const isCustom = custom || !!tpl.custom;
  const preview = templatePreview(tpl);
  const card = `<button class="tpl-card" type="button" data-action="create-template" data-template="${escapeXml(tpl.id)}" aria-label="使用${isCustom ? '自定义' : ''}模板 ${escapeXml(tpl.name)} 新建卡牌">
      <span class="tpl-preview">${preview}</span>
      <span class="tpl-info">
        <span class="tpl-name-row">
          <span class="tpl-icon">${icon(tpl.icon || 'cards', 13)}</span>
          <span class="tpl-name">${escapeXml(tpl.name)}</span>
          <span class="tpl-en">${isCustom ? 'CUSTOM' : escapeXml(tpl.en || '')}</span>
        </span>
        <span class="tpl-blurb">${escapeXml(tpl.blurb || '')}</span>
        <span class="tpl-cta"><span>使用此模板</span>${icon('arrowRight', 13)}</span>
      </span>
    </button>`;
  if (!isCustom) return card;
  return `<div class="tpl-item">${card}<button class="tpl-delete" type="button" data-action="delete-template" data-id="${escapeXml(tpl.id)}" title="删除自定义模板" aria-label="删除自定义模板 ${escapeXml(tpl.name)}">${icon('trash', 13)}</button></div>`;
}

function saveTemplateTileHtml() {
  const card = getActive();
  const full = customTemplates.length >= MAX_CUSTOM_TEMPLATES;
  const disabled = !card || full;
  const why = !card ? '先选中或新建一张卡牌' : full ? `最多保存 ${MAX_CUSTOM_TEMPLATES} 个模板，请先删除不用的模板` : '将当前卡牌存为自定义模板';
  return `<button class="tpl-card tpl-save-tile" type="button" data-action="save-as-template" ${disabled ? 'disabled' : ''} title="${escapeXml(why)}" aria-label="将当前卡牌存为自定义模板">
      <span class="tpl-preview tpl-save-preview">
        <span class="tpl-save-ic">${icon('bookmarkPlus', 32)}</span>
        <strong>将当前卡牌<br />存为模板</strong>
        <em>${card ? `「${escapeXml(card.title || '未命名卡牌')}」` : '尚未选中卡牌'}</em>
      </span>
      <span class="tpl-info">
        <span class="tpl-name-row">
          <span class="tpl-icon">${icon('bookmarkPlus', 13)}</span>
          <span class="tpl-name">新建模板</span>
          <span class="tpl-en">${customTemplates.length} / ${MAX_CUSTOM_TEMPLATES}</span>
        </span>
        <span class="tpl-blurb">保存版式、主题、卡图、纹样、能力与文案；下次新建时直接调用，再自由改写。</span>
        <span class="tpl-cta"><span>${disabled ? (full ? '模板数量已达上限' : '先选中一张卡牌') : '存为新模板'}</span>${icon('arrowRight', 13)}</span>
      </span>
    </button>`;
}

function templateModalHtml() {
  const isCustomTab = ui.galleryTab === 'custom';
  const card = getActive();
  const saveDisabled = !card || customTemplates.length >= MAX_CUSTOM_TEMPLATES;
  let grid = '';
  if (isCustomTab) {
    const customCards = customTemplates.map((tpl) => templateCardHtml(tpl, { custom: true })).join('');
    const emptyNote = customTemplates.length
      ? ''
      : `<div class="gallery-empty-note">${icon('sparkle', 18)}<div><strong>还没有自定义模板</strong><p>把一张调好的牌存成模板：版式、主题、卡图、纹样、能力与文案都会保存下来。下次新建时从「我的模板」一键调用；模板不占用牌组卡位。</p></div></div>`;
    grid = `${saveTemplateTileHtml()}${customCards}${emptyNote}`;
  } else {
    grid = TEMPLATES.map((tpl) => templateCardHtml(tpl)).join('');
  }
  return `<div class="modal-backdrop">
    <div class="modal modal-gallery" role="dialog" aria-modal="true" aria-labelledby="tpl-title">
      <div class="modal-head">
        <div>
          <div class="modal-kicker">NEW CARD · 新建卡牌</div>
          <h2 class="modal-title" id="tpl-title">选择一张牌的开端</h2>
          <p class="modal-sub">五套内置版式已经备好纸面、卡图与示例文案；也可以把自己的设计存成模板反复使用。选定后，版式、主题、卡图、纹样和全部文字仍可自由更换。</p>
        </div>
        <button class="modal-close" type="button" data-action="close-modal" aria-label="关闭新建卡牌">${icon('x', 18)}</button>
      </div>
      <div class="modal-body">
        <div class="gallery-tabs" role="tablist" aria-label="模板来源">
          <button class="gallery-tab${isCustomTab ? '' : ' is-active'}" type="button" role="tab" aria-selected="${!isCustomTab}" data-action="gallery-tab" data-value="builtin">内置模板 <span class="gallery-count">${TEMPLATES.length}</span></button>
          <button class="gallery-tab${isCustomTab ? ' is-active' : ''}" type="button" role="tab" aria-selected="${isCustomTab}" data-action="gallery-tab" data-value="custom">我的模板 <span class="gallery-count">${customTemplates.length}</span></button>
          <span class="gallery-tab-spacer"></span>
          <button class="text-btn gallery-save-btn" type="button" data-action="save-as-template" ${saveDisabled ? 'disabled' : ''} title="${saveDisabled ? (!card ? '先选中一张卡牌' : `最多保存 ${MAX_CUSTOM_TEMPLATES} 个模板`) : '将当前卡牌存为模板'}">${icon('bookmarkPlus', 13)} 将当前卡牌存为模板</button>
        </div>
        <div class="gallery-grid">${grid}</div>
      </div>
    </div>
  </div>`;
}

function saveTemplateModalHtml() {
  const card = getActive();
  if (!card) return '';
  const mode = ui.modal?.mode === 'blank' ? 'blank' : 'full';
  const defaults = templateDefaultsFromCard(card, mode);
  const previewCard = normalizeCard({ ...clone(defaults), id: 'save-template-preview' });
  const preview = renderCardSvg(previewCard, { uid: 'save-tpl-preview' });
  const name = ui.modal?.name || '';
  const blurb = ui.modal?.blurb || '';
  const stats = [];
  stats.push(`${layoutName(card.layout)}版式`);
  stats.push(`${themeName(card.theme)}主题`);
  if (card.art.upload) stats.push('含上传卡图');
  if (card.abilities.length) stats.push(`${card.abilities.length} 条能力`);
  if (card.customTexts.length) stats.push(`${card.customTexts.length} 个自由文字`);
  return `<div class="modal-backdrop">
    <div class="modal modal-template-save" role="dialog" aria-modal="true" aria-labelledby="save-tpl-title">
      <div class="modal-head">
        <div>
          <div class="modal-kicker">SAVE TEMPLATE · 存为模板</div>
          <h2 class="modal-title" id="save-tpl-title">把这张牌变成你的模板</h2>
          <p class="modal-sub">模板保存在本机浏览器，不占用牌组卡位。之后可在「新建卡牌 → 我的模板」一键调用，也会随源文件 JSON 一起备份。</p>
        </div>
        <button class="modal-close" type="button" data-action="close-modal" aria-label="关闭存为模板">${icon('x', 18)}</button>
      </div>
      <div class="modal-body">
        <div class="save-tpl-grid">
          <div class="save-tpl-preview-wrap">
            <div class="export-preview-label"><span>模板效果预览</span><em id="save-tpl-mode-label">${mode === 'blank' ? '占位文案' : '完整文案'}</em></div>
            <div class="save-tpl-preview" id="save-template-preview">${preview}</div>
            <p class="hint-text">${icon('info', 12)} ${card.art.upload ? '当前卡牌使用了上传卡图，压缩后的图片会一并存入模板。' : '模板不包含牌组里的其它卡牌，只保存这一张设计。'}</p>
          </div>
          <div class="save-tpl-form">
            <div class="field">
              <label for="template-name">模板名称</label>
              <input id="template-name" type="text" maxlength="${MAX_TEMPLATE_NAME}" value="${escapeXml(name)}" placeholder="给模板起个名字" autocomplete="off" spellcheck="false" data-autofocus />
              <span class="field-inline-note">最多 ${MAX_TEMPLATE_NAME} 个字 · 不能与已有模板重名</span>
              <span class="field-error" id="template-name-error" role="alert" hidden></span>
            </div>
            <div class="field">
              <label for="template-blurb">一句话说明 <span class="char-count" id="template-blurb-count">${[...blurb].length}/48</span></label>
              <input id="template-blurb" type="text" maxlength="48" value="${escapeXml(blurb)}" placeholder="例如：满幅星夜，双能力英雄" autocomplete="off" spellcheck="false" />
            </div>
            <div class="field">
              <label>要保存的内容</label>
              <div class="template-mode" role="radiogroup" aria-label="模板内容">
                <label class="radio-card${mode === 'full' ? ' is-active' : ''}">
                  <input type="radio" name="tpl-mode" value="full" ${mode === 'full' ? 'checked' : ''} />
                  <span class="radio-dot" aria-hidden="true"></span>
                  <span class="radio-text"><strong>完整保存当前卡牌</strong><em>外观 + 标题、能力、风味与自由文字全部原样保存</em></span>
                </label>
                <label class="radio-card${mode === 'blank' ? ' is-active' : ''}">
                  <input type="radio" name="tpl-mode" value="blank" ${mode === 'blank' ? 'checked' : ''} />
                  <span class="radio-dot" aria-hidden="true"></span>
                  <span class="radio-text"><strong>只保留外观与结构</strong><em>保留版式、主题、卡图、纹样、费用与攻防；标题和文案换成占位，自由文字清空</em></span>
                </label>
              </div>
            </div>
            <div class="save-tpl-includes">${stats.map((s) => `<span class="save-tpl-tag">${escapeXml(s)}</span>`).join('')}</div>
            <div class="save-tpl-actions">
              <button class="btn btn-ghost" type="button" data-action="close-modal">取消</button>
              <button class="btn btn-primary" type="button" data-action="confirm-save-template">${icon('bookmarkPlus', 15)} 存为模板</button>
            </div>
            <p class="hint-text">${icon('info', 12)} 按 Enter 可直接保存；保存后会打开「我的模板」，可立即用它新建卡牌。</p>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

function previewModalHtml() {
  const total = deck.cards.length;
  if (!total) return '';
  const idx = clamp(ui.previewIndex, 0, total - 1);
  const card = deck.cards[idx];
  const svg = renderCardSvg(card, { uid: 'preview' });
  const dots = deck.cards
    .map((c, i) => `<button class="preview-dot${i === idx ? ' is-active' : ''}" type="button" data-action="preview-goto" data-index="${i}" aria-label="预览第 ${i + 1} 张：${escapeXml(c.title)}" title="${escapeXml(c.title)}"></button>`)
    .join('');
  return `<div class="modal-backdrop is-preview">
    <div class="preview-shell" role="dialog" aria-modal="true" aria-label="卡牌预览">
      <div class="preview-head">
        <div class="preview-info">
          <div class="preview-eyebrow">PREVIEW · 正面</div>
          <div class="preview-title">${escapeXml(card.title || '未命名卡牌')}</div>
          <div class="preview-sub">${escapeXml(card.typeLine || '未设置类型')} · ${escapeXml(rarityName(card.rarity))} · ${escapeXml(layoutName(card.layout))}版式</div>
        </div>
        <button class="modal-close" type="button" data-action="close-modal" aria-label="关闭预览 (Esc)">${icon('x', 18)}</button>
      </div>
      <div class="preview-stage">
        <button class="preview-nav prev" type="button" data-action="preview-step" data-dir="-1" aria-label="上一张卡牌" ${total < 2 ? 'disabled' : ''}>${icon('arrowLeft', 18)}</button>
        <div class="preview-card">${svg}</div>
        <button class="preview-nav next" type="button" data-action="preview-step" data-dir="1" aria-label="下一张卡牌" ${total < 2 ? 'disabled' : ''}>${icon('arrowRight', 18)}</button>
      </div>
      <div class="preview-foot">
        <span class="pcount">${pad2(idx + 1)} / ${pad2(total)}</span>
        <div class="preview-dots">${dots}</div>
        <span>← → 切换 · ESC 退出</span>
      </div>
    </div>
  </div>`;
}

function exportModalHtml() {
  const card = getActive();
  if (!card) return '';
  const svg = renderCardSvg(card, { uid: 'export-preview' });
  const scale = ui.exportScale;
  const res = `${750 * scale} × ${1050 * scale} px`;
  const scaleButtons = [1, 2, 3]
    .map((s) => `<button class="export-scale-btn${s === scale ? ' is-active' : ''}" type="button" data-action="set-export-scale" data-value="${s}" aria-pressed="${s === scale}">${s}×</button>`)
    .join('');
  return `<div class="modal-backdrop">
    <div class="modal modal-export" role="dialog" aria-modal="true" aria-labelledby="export-title">
      <div class="modal-head">
        <div>
          <div class="modal-kicker">EXPORT · 导出作品</div>
          <h2 class="modal-title" id="export-title">把作品带出工作台</h2>
          <p class="modal-sub">单卡 PNG 适合分享与打样，整套 ZIP 保留全部卡面与源数据，A4 拼版可以直接打印裁切。</p>
        </div>
        <button class="modal-close" type="button" data-action="close-modal" aria-label="关闭导出">${icon('x', 18)}</button>
      </div>
      <div class="modal-body">
        <div class="export-grid">
          <div class="export-preview-col">
            <div class="export-preview-label"><span>当前卡牌</span><em>${pad2(getActiveIndex() + 1)} / ${pad2(deck.cards.length)}</em></div>
            <div class="export-preview">${svg}</div>
            <div class="export-meta">
              <strong>${escapeXml(card.title || '未命名卡牌')}</strong><br />
              ${escapeXml(card.typeLine || '未设置类型')}<br />
              ${escapeXml(themeName(card.theme))}主题 · ${escapeXml(layoutName(card.layout))}版式<br />
              牌组《${escapeXml(deck.name || '未命名牌组')}》共 ${deck.cards.length} 张
            </div>
          </div>
          <div class="export-options">
            <div class="export-card">
              <span class="export-icon">${icon('image', 16)}</span>
              <div class="export-card-main">
                <h4>单卡 PNG <span class="export-resolution" id="export-res">${res}</span></h4>
                <p>当前卡牌的高清位图，圆角外透明，可直接分享、放进规则书或打印测试。</p>
                <div class="export-card-row">
                  <div class="export-scale" role="group" aria-label="导出倍率">${scaleButtons}</div>
                  <div class="export-actions"><button class="btn btn-primary btn-sm" type="button" data-action="export-png" data-export-btn>${icon('download', 13)} 导出当前卡牌</button></div>
                </div>
              </div>
            </div>
            <div class="export-card">
              <span class="export-icon">${icon('folderOpen', 16)}</span>
              <div class="export-card-main">
                <h4>整套牌组 ZIP</h4>
                <p>按当前倍率导出全部 ${deck.cards.length} 张卡面（PNG），附上牌组源文件与说明，解压即用。</p>
                <div class="export-card-row">
                  <span class="export-resolution">${deck.cards.length} 张 PNG · deck.json · README</span>
                  <div class="export-actions"><button class="btn btn-outline btn-sm" type="button" data-action="export-zip" data-export-btn>${icon('folderOpen', 13)} 导出整套 ZIP</button></div>
                </div>
              </div>
            </div>
            <div class="export-card">
              <span class="export-icon">${icon('print', 16)}</span>
              <div class="export-card-main">
                <h4>打印拼版 · A4</h4>
                <p>自动把卡面排成 A4 三列三行（60 × 84 mm），带裁切角标与页码；在打印对话框选择「实际大小 / 100%」即可。</p>
                <div class="export-card-row">
                  <span class="export-resolution">每页 9 张 · 自动分页</span>
                  <div class="export-actions"><button class="btn btn-outline btn-sm" type="button" data-action="print-sheet" data-export-btn>${icon('print', 13)} 打开打印拼版</button></div>
                </div>
              </div>
            </div>
            <div class="export-card">
              <span class="export-icon">${icon('file', 16)}</span>
              <div class="export-card-main">
                <h4>源文件与迁移</h4>
                <p>导出完整牌组 JSON（含自由文字、上传卡图与隐藏图层），可在任意电脑的牌匠中导入继续编辑。</p>
                <div class="export-card-row">
                  <span class="export-resolution">JSON · 可往返编辑</span>
                  <div class="export-actions">
                    <button class="btn btn-outline btn-sm" type="button" data-action="export-json" data-export-btn>${icon('download', 13)} 导出源文件</button>
                    <button class="btn btn-outline btn-sm" type="button" data-action="import-json" data-export-btn>${icon('upload', 13)} 导入牌组</button>
                  </div>
                </div>
              </div>
            </div>
            <div class="export-progress" id="export-progress" role="status" aria-live="polite"></div>
            <div class="export-foot">${icon('info', 13)} <span>PNG 使用系统字体渲染（Noto Serif SC / Noto Sans SC）；换到其他电脑时建议安装同名字体以保持排版一致。上传的卡图会压缩后保存在浏览器本地。</span></div>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

function helpModalHtml() {
  const shortcut = (label, keys) => `<div class="shortcut-row"><span>${label}</span><span>${keys}</span></div>`;
  return `<div class="modal-backdrop">
    <div class="modal modal-help" role="dialog" aria-modal="true" aria-labelledby="help-title">
      <div class="modal-head">
        <div>
          <div class="modal-kicker">FIELD NOTES · 使用手记</div>
          <h2 class="modal-title" id="help-title">像排版师一样做一张牌</h2>
          <p class="modal-sub">牌匠把卡面拆成版式、卡图、纹样、文字与能力五层。点选任何一层，画布与右侧面板会同步定位。</p>
        </div>
        <button class="modal-close" type="button" data-action="close-modal" aria-label="关闭帮助">${icon('x', 18)}</button>
      </div>
      <div class="modal-body">
        <div class="help-grid">
          <div class="help-section">
            <h4>快捷键</h4>
            <div class="shortcut-list">
              ${shortcut('撤销 / 重做', '<span class="kbd">Ctrl</span> <span class="kbd">Z</span> / <span class="kbd">Ctrl</span><span class="kbd">Shift</span><span class="kbd">Z</span>')}
              ${shortcut('预览当前卡牌', '<span class="kbd">P</span>')}
              ${shortcut('打开导出面板', '<span class="kbd">Ctrl</span> <span class="kbd">E</span>')}
              ${shortcut('保存到本机', '<span class="kbd">Ctrl</span> <span class="kbd">S</span>')}
              ${shortcut('关闭弹窗 / 取消选中', '<span class="kbd">Esc</span>')}
              ${shortcut('微移选中的文字块', '<span class="kbd">↑</span><span class="kbd">↓</span><span class="kbd">←</span><span class="kbd">→</span> / +Shift 加速')}
              ${shortcut('删除选中的文字块', '<span class="kbd">Delete</span>')}
              ${shortcut('预览时切换卡牌', '<span class="kbd">←</span> / <span class="kbd">→</span>')}
            </div>
          </div>
          <div class="help-section">
            <h4>工作流小抄</h4>
            <ul class="help-tips">
              <li><b>先定语气：</b>「卡面」页的版式、主题与卡图决定七成气质。英雄与随从适合满幅，法术与事件适合典藏，装备适合圆章。</li>
              <li><b>编辑文字区：</b>「内容」页管理标题、类型、费用、攻防、特性、能力、风味与页脚；也可以直接点画面对应元素跳转。</li>
              <li><b>自由文字：</b>在「内容」页添加文字块，然后拖到卡面任意位置；选中后可用方向键微移，右下角手柄调宽度。</li>
              <li><b>图案与卡图：</b>「卡面」页的卡图网格可选 8 张原创卡图或上传自己的图；滚轮缩放、拖拽平移。卡面纹样支持 8 种图案与浓度。</li>
              <li><b>自定义模板：</b>点顶栏书签按钮，或在「新建卡牌 → 我的模板」里把当前卡牌存成模板；可选择「完整保存」或「只保留外观与结构」。模板保存在本机，并会随牌组源文件 JSON 一起导出；导入时会一并恢复。</li>
              <li><b>安全余量：</b>导出前打开「预览」检查文字是否被裁切；未保存的修改会自动写入本机浏览器，仍建议定期导出 JSON 备份。</li>
            </ul>
          </div>
        </div>
        <div class="help-foot">${icon('sparkle', 14)} <span>牌匠 CARDWRIGHT · 一个不联网也能工作的卡牌设计工作台。所有卡图与纹样均为原创 SVG，牌组默认保存在本机浏览器，不会上传到任何服务器。</span></div>
      </div>
    </div>
  </div>`;
}

function renderModal() {
  const root = els.modalRoot || $('#modal-root');
  if (!root) return;
  const shell = $('.app-shell');
  if (shell) shell.inert = !!ui.modal;
  if (!ui.modal) {
    root.innerHTML = '';
    return;
  }
  if (ui.modal.type === 'templates') root.innerHTML = templateModalHtml();
  else if (ui.modal.type === 'save-template') root.innerHTML = saveTemplateModalHtml();
  else if (ui.modal.type === 'preview') root.innerHTML = previewModalHtml();
  else if (ui.modal.type === 'export') root.innerHTML = exportModalHtml();
  else if (ui.modal.type === 'help') root.innerHTML = helpModalHtml();
  requestAnimationFrame(() => {
    let focusEl = root.querySelector('[data-autofocus]');
    if (!focusEl && ui.modal?.type === 'templates' && ui.modal.focusTab) focusEl = root.querySelector('.gallery-tab.is-active');
    if (!focusEl) focusEl = root.querySelector('.modal-close');
    if (focusEl) {
      focusEl.focus({ preventScroll: true });
      if (focusEl instanceof HTMLInputElement && focusEl.dataset.autofocus !== undefined) {
        try {
          focusEl.select();
        } catch {
          /* noop */
        }
      }
    }
    autoGrowAll(root);
  });
}

function openModal(type) {
  closeIconPicker();
  if (type === 'templates') {
    // Fresh gallery opens on the library most relevant to the current state:
    // custom templates when the user has saved any, built-in templates otherwise.
    ui.galleryTab = customTemplates.length ? 'custom' : 'builtin';
  }
  if (type === 'preview') {
    const idx = getActiveIndex();
    if (idx < 0) return;
    ui.previewIndex = idx;
  }
  if (type === 'export' && !getActive()) return;
  ui.modalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  ui.modal = { type };
  renderModal();
}

function closeModal() {
  if (!ui.modal) return;
  ui.modal = null;
  renderModal();
  const target = ui.modalReturnFocus;
  ui.modalReturnFocus = null;
  if (target && document.contains(target)) {
    try {
      target.focus({ preventScroll: true });
    } catch {
      /* noop */
    }
  }
}

// ---------------------------------------------------------------------------
// Render: all
// ---------------------------------------------------------------------------

function renderAll({ inspectorScroll = true } = {}) {
  if (!deck) return;
  updateTopbar();
  syncDeckMetaInputs();
  renderRailList();
  renderCanvas();
  updateTabs();
  renderInspector({ preserveScroll: inspectorScroll });
  layoutCanvas();
  renderModal();
}

// ---------------------------------------------------------------------------
// Icon picker popover
// ---------------------------------------------------------------------------

function renderIconPicker() {
  const root = els.popoverRoot || $('#popover-root');
  if (!root) return;
  if (!ui.iconPicker) {
    root.innerHTML = '';
    return;
  }
  const card = getActive();
  const ab = card?.abilities[ui.iconPicker.index];
  if (!ab) {
    ui.iconPicker = null;
    root.innerHTML = '';
    return;
  }
  const buttons = ABILITY_ICONS.map(
    (ic) => `<button class="icon-pop-btn${ab.icon === ic.id ? ' is-active' : ''}" type="button" data-pick-icon="${ic.id}" title="${ic.label}" aria-label="${ic.label}" aria-pressed="${ab.icon === ic.id}">${icon(ic.id, 19)}</button>`,
  ).join('');
  root.innerHTML = `<div class="icon-popover" style="left:${ui.iconPicker.left}px; top:${ui.iconPicker.top}px" role="dialog" aria-label="选择能力图标">
      <div class="icon-popover-head"><span>能力图标</span><strong>${escapeXml(ABILITY_ICONS.find((i) => i.id === ab.icon)?.label || '星辉')}</strong></div>
      <div class="icon-pop-grid">${buttons}</div>
    </div>`;
  const pop = root.querySelector('.icon-popover');
  if (pop) {
    const rect = pop.getBoundingClientRect();
    if (rect.bottom > window.innerHeight - 10) {
      pop.style.top = `${Math.max(10, window.innerHeight - rect.height - 10)}px`;
    }
    if (rect.right > window.innerWidth - 10) {
      pop.style.left = `${Math.max(10, window.innerWidth - rect.width - 10)}px`;
    }
  }
}

function openIconPicker(index, anchorEl) {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const width = 286;
  let left = clamp(rect.left - 40, 12, window.innerWidth - width - 12);
  let top = rect.bottom + 8;
  if (top + 240 > window.innerHeight - 12) top = Math.max(12, rect.top - 240 - 8);
  ui.iconPicker = { index, left, top };
  renderIconPicker();
}

function closeIconPicker() {
  if (!ui.iconPicker) return;
  ui.iconPicker = null;
  const root = els.popoverRoot || $('#popover-root');
  if (root) root.innerHTML = '';
}

// ---------------------------------------------------------------------------
// Selection & layer navigation
// ---------------------------------------------------------------------------

function clearSelection({ render = true } = {}) {
  if (!ui.selectedLayer) return;
  ui.selectedLayer = null;
  closeIconPicker();
  if (render) {
    renderCanvas();
    if (ui.tab === 'content' && getActive()) renderInspector({ preserveScroll: true });
    if (ui.tab === 'layers' && getActive()) renderInspector({ preserveScroll: true });
  }
}

function openBuiltinLayer(layerId) {
  const card = getActive();
  if (!card) return;
  const target = LAYER_TARGETS[layerId];
  if (!target) return;
  closeIconPicker();
  ui.selectedLayer = layerId;
  ui.tab = target.tab;
  renderInspector({ preserveScroll: false, focus: target.focus || null, scrollTo: target.anchor || null });
  renderCanvas();
  updateTabs();
}

function selectCustom(id, { focusEditor = false, fromCanvas = false } = {}) {
  const card = getActive();
  const c = card?.customTexts.find((x) => x.id === id);
  if (!c) return;
  closeIconPicker();
  ui.selectedLayer = `custom:${id}`;
  ui.tab = 'content';
  renderInspector({ preserveScroll: !fromCanvas, focus: focusEditor ? '#custom-text' : null, scrollTo: '#custom-editor' });
  renderCanvas();
  updateTabs();
}

function selectCard(id) {
  if (id === activeId) return;
  if (!deck.cards.some((c) => c.id === id)) return;
  activeId = id;
  ui.selectedLayer = null;
  closeIconPicker();
  syncHistoryActive();
  scheduleSave();
  renderAll({ inspectorScroll: false });
  renderRailList({ scrollActive: true });
}

// ---------------------------------------------------------------------------
// Field editing
// ---------------------------------------------------------------------------

function unhide(card, layer) {
  if (card.hidden.includes(layer)) card.hidden = card.hidden.filter((h) => h !== layer);
}

function applyEditField(el, raw) {
  const card = getActive();
  if (!card) return { value: raw, changed: false };
  const key = el.dataset.edit;
  if (!key) return { value: raw, changed: false };
  const customId = el.dataset.customId || null;
  const abRaw = el.dataset.abilityIndex;
  let changed = false;
  let out = raw;
  let histKey = null;

  if (customId) {
    const c = card.customTexts.find((x) => x.id === customId);
    if (!c) return { value: raw, changed: false };
    histKey = `${card.id}:custom:${customId}:${key}`;
    if (key === 'text') {
      const v = String(raw).slice(0, 80);
      changed = c.text !== v;
      c.text = v;
      out = v;
    } else if (key === 'font') {
      if (CUSTOM_FONTS[raw]) {
        changed = c.font !== raw;
        c.font = raw;
      }
      out = c.font;
    } else if (key === 'weight') {
      const n = Number(raw);
      if ([400, 500, 600, 700, 800, 900].includes(n)) {
        changed = c.weight !== n;
        c.weight = n;
      }
      out = c.weight;
    } else if (key === 'fontSize') {
      const n = clamp(Math.round(Number(raw) || c.fontSize), 10, 96);
      changed = c.fontSize !== n;
      c.fontSize = n;
      out = n;
    } else if (key === 'letterSpacing') {
      const n = clamp(Number.isFinite(Number(raw)) ? Number(raw) : c.letterSpacing, -2, 14);
      changed = c.letterSpacing !== n;
      c.letterSpacing = n;
      out = n;
    } else if (key === 'color') {
      if (/^#[0-9a-fA-F]{6}$/.test(String(raw))) {
        changed = c.color.toLowerCase() !== String(raw).toLowerCase();
        c.color = String(raw);
      }
      out = c.color;
    } else if (key === 'x' || key === 'y' || key === 'width') {
      if (raw === '') {
        out = c[key];
      } else {
        const limits = key === 'x' ? [0, 740] : key === 'y' ? [0, 1040] : [40, 700];
        const n = clamp(Math.round(Number(raw)), limits[0], limits[1]);
        if (Number.isFinite(n)) {
          changed = c[key] !== n;
          c[key] = n;
          out = n;
        }
      }
    }
  } else if (abRaw !== undefined && abRaw !== null && abRaw !== '') {
    const i = Number(abRaw);
    const ab = card.abilities[i];
    if (!ab) return { value: raw, changed: false };
    histKey = `${card.id}:ab:${i}:${key}`;
    if (key === 'name') {
      const v = String(raw).slice(0, 20);
      changed = ab.name !== v;
      ab.name = v;
      out = v;
    } else if (key === 'text') {
      const v = String(raw).slice(0, 160);
      changed = ab.text !== v;
      ab.text = v;
      out = v;
    }
    if (changed) unhide(card, 'abilities');
  } else {
    histKey = `${card.id}:${key}`;
    const strLimits = { title: 30, typeLine: 32, collection: 32, footer: 44, flavor: 80 };
    if (key in strLimits) {
      const v = String(raw).slice(0, strLimits[key]);
      changed = card[key] !== v;
      card[key] = v;
      out = v;
      const layer = key === 'collection' ? 'collection' : key === 'footer' ? 'footer' : key === 'flavor' ? 'flavor' : key === 'typeLine' ? 'typeLine' : 'title';
      if (changed) unhide(card, layer);
    } else if (key === 'cost' || key === 'attack' || key === 'health') {
      if (raw === '') {
        changed = card[key] !== null;
        card[key] = null;
        out = '';
      } else {
        const n = Number(raw);
        if (Number.isFinite(n)) {
          const v = clamp(Math.round(n), 0, 99);
          changed = card[key] !== v;
          card[key] = v;
          out = v;
          if (key === 'cost') unhide(card, 'cost');
          else unhide(card, 'stats');
        } else {
          out = card[key] ?? '';
        }
      }
    } else if (key === 'rarity') {
      if (RARITY_META[raw]) {
        changed = card.rarity !== raw;
        card.rarity = raw;
        out = raw;
        if (changed) unhide(card, 'rarity');
      }
    } else if (key === 'art.zoom') {
      const n = clamp(Number(raw) || 1, 1, 2.2);
      changed = card.art.zoom !== n;
      card.art.zoom = n;
      if (n <= 1.001) {
        card.art.x = 0;
        card.art.y = 0;
      }
      out = n;
      if (changed) unhide(card, 'art');
    } else if (key === 'art.x' || key === 'art.y') {
      const n = clamp(Number(raw) || 0, -1, 1);
      const prop = key === 'art.x' ? 'x' : 'y';
      changed = card.art[prop] !== n;
      card.art[prop] = n;
      out = n;
      if (changed) unhide(card, 'art');
    } else if (key === 'patternOpacity') {
      const n = clamp(Number(raw) || 0, 0, 0.6);
      changed = card.patternOpacity !== n;
      card.patternOpacity = n;
      out = n;
      if (changed) unhide(card, 'pattern');
    }
  }

  if (changed) {
    pushHistory(histKey, { force: false });
    afterFieldChange();
  }
  return { value: out, changed };
}

function afterFieldChange() {
  renderCanvas();
  renderRailList();
  updateTopbar();
  scheduleSave();
}

function syncRangeUI(el, value) {
  const key = el.dataset.edit;
  const min = Number(el.min);
  const max = Number(el.max);
  const pct = max > min ? Math.round(((Number(value) - min) / (max - min)) * 100) : 50;
  el.style.setProperty('--p', `${clamp(pct, 0, 100)}%`);
  const field = el.closest('.slider-field');
  const valEl = field?.querySelector('.range-val');
  if (valEl) {
    const fmt = RANGE_FMT[key] || ((v) => String(v));
    valEl.textContent = fmt(Number(value));
  }
}

function syncArtControls(card) {
  if (ui.tab !== 'face' || !card) return;
  const body = els.inspectorBody || $('#inspector-body');
  if (!body) return;
  for (const key of ['art.zoom', 'art.x', 'art.y']) {
    const el = body.querySelector(`input[type="range"][data-edit="${key}"]`);
    if (!el) continue;
    const value = key === 'art.zoom' ? card.art.zoom : key === 'art.x' ? card.art.x : card.art.y;
    el.value = String(value);
    syncRangeUI(el, value);
    if (key === 'art.x') el.disabled = card.art.zoom <= 1.001;
    if (key === 'art.y') el.disabled = card.art.zoom <= 1.001;
  }
}

function syncCustomFields(card, id) {
  const c = card?.customTexts.find((x) => x.id === id);
  if (!c) return;
  const body = els.inspectorBody || $('#inspector-body');
  if (!body) return;
  for (const key of ['x', 'y', 'width']) {
    const el = body.querySelector(`[data-custom-id="${CSS.escape(id)}"][data-edit="${key}"]`);
    if (el && document.activeElement !== el) el.value = String(Math.round(c[key]));
  }
}

function onInspectorInput(e) {
  const el = e.target;
  if (!(el instanceof HTMLElement)) return;
  if (el.tagName === 'SELECT') return;
  const key = el.dataset.edit;
  if (!key) return;
  const res = applyEditField(el, el.value);
  if (el.type === 'range') {
    syncRangeUI(el, res.value);
    if (key === 'art.zoom') syncArtControls(getActive());
  }
  if (el.type === 'color') {
    const field = el.closest('.color-field');
    const span = field?.querySelector('span');
    if (span) span.textContent = String(res.value);
  }
  if (el.tagName === 'TEXTAREA') {
    autoGrow(el);
    updateCounters(el);
  }
  if (el.id === 'edit-flavor') updateCounters(el);
  if (el.dataset.customId && key === 'text') {
    const rowLabel = $('.custom-row.is-active .custom-row-label');
    if (rowLabel) rowLabel.textContent = el.value.trim() || '空文字';
  }
  if (el.dataset.customId && key === 'fontSize') {
    const rowMeta = $('.custom-row.is-active .custom-row-meta');
    const c = getActive()?.customTexts.find((x) => x.id === el.dataset.customId);
    if (rowMeta && c) rowMeta.textContent = c.hidden ? '隐藏' : `${c.fontSize}px`;
  }
  if (el.id === 'edit-title' || el.id === 'edit-typeLine') {
    // rail + topbar handled in afterFieldChange
  }
}

function updateCounters(el) {
  if (el.id === 'edit-flavor') {
    const card = getActive();
    const c = $('#flavor-count');
    if (c && card) c.textContent = `${card.flavor.length}/80`;
  }
  if (el.dataset.customId && el.dataset.edit === 'text') {
    const wrap = el.closest('.custom-editor');
    const c = wrap?.querySelector('[data-custom-count]');
    if (c) c.textContent = `${String(el.value).length}/80`;
  }
}

function onInspectorChange(e) {
  const el = e.target;
  if (!(el instanceof HTMLElement)) return;
  if (el.tagName === 'SELECT' && el.dataset.edit) {
    applyEditField(el, el.value);
    if (el.dataset.edit === 'font' || el.dataset.edit === 'weight') {
      // Update display of color/other none; canvas already re-rendered.
    }
    return;
  }
  if (el.matches('input[type="number"][data-edit]')) {
    applyEditField(el, el.value);
    // Re-sync the input to the normalised state value.
    const card = getActive();
    if (!card) return;
    const key = el.dataset.edit;
    const customId = el.dataset.customId;
    let value = '';
    if (customId) {
      const c = card.customTexts.find((x) => x.id === customId);
      value = c ? c[key] : '';
    } else if (key === 'cost' || key === 'attack' || key === 'health') {
      value = card[key] ?? '';
    }
    el.value = value === null || value === undefined ? '' : String(value);
  }
}

// ---------------------------------------------------------------------------
// Structural actions
// ---------------------------------------------------------------------------

function afterStructural({ focus = null, scrollTo = null, preserveScroll = true, scrollActive = false } = {}) {
  renderCanvas();
  renderRailList({ scrollActive });
  updateTopbar();
  scheduleSave();
  renderInspector({ preserveScroll, focus, scrollTo });
}

function addTrait(text) {
  const card = getActive();
  if (!card) return;
  const t = String(text || '').trim().replace(/\s+/g, '').slice(0, 8);
  if (!t) return;
  if (card.traits.includes(t)) {
    showToast(`「${t}」已经在卡面上了`);
    return;
  }
  if (card.traits.length >= MAX_TRAITS) {
    showToast(`最多添加 ${MAX_TRAITS} 个特性`);
    return;
  }
  card.traits.push(t);
  unhide(card, 'traits');
  pushHistory(null, { force: true });
  afterStructural({ focus: '#trait-input' });
}

function removeTrait(index) {
  const card = getActive();
  if (!card || !card.traits[index]) return;
  card.traits.splice(index, 1);
  pushHistory(null, { force: true });
  afterStructural();
}

function addAbility() {
  const card = getActive();
  if (!card) return;
  if (card.abilities.length >= MAX_ABILITIES) {
    showToast(`最多添加 ${MAX_ABILITIES} 条能力`);
    return;
  }
  const idx = card.abilities.length;
  card.abilities.push({ icon: 'spark', name: '新能力', text: '' });
  unhide(card, 'abilities');
  pushHistory(null, { force: true });
  afterStructural({ focus: `[data-ability-index="${idx}"][data-edit="name"]`, scrollTo: `[data-ability-card="${idx}"]` });
}

function removeAbility(index) {
  const card = getActive();
  if (!card || !card.abilities[index]) return;
  card.abilities.splice(index, 1);
  closeIconPicker();
  pushHistory(null, { force: true });
  afterStructural();
}

function moveAbility(index, dir) {
  const card = getActive();
  if (!card) return;
  const target = index + dir;
  if (target < 0 || target >= card.abilities.length) return;
  const [item] = card.abilities.splice(index, 1);
  card.abilities.splice(target, 0, item);
  closeIconPicker();
  pushHistory(null, { force: true });
  afterStructural({ scrollTo: `[data-ability-card="${target}"]` });
}

function pickAbilityIcon(id) {
  const card = getActive();
  const index = ui.iconPicker?.index;
  if (!card || index === undefined) return;
  const ab = card.abilities[index];
  if (!ab) return;
  if (!ABILITY_ICONS.some((i) => i.id === id)) return;
  if (ab.icon !== id) {
    ab.icon = id;
    unhide(card, 'abilities');
    pushHistory(`${card.id}:ab:${index}:icon`, { force: true });
    afterStructural();
  }
  closeIconPicker();
}

function addCustomText() {
  const card = getActive();
  if (!card) return;
  if (card.customTexts.length >= MAX_CUSTOM) {
    showToast(`最多添加 ${MAX_CUSTOM} 个自由文字块`);
    return;
  }
  const c = defaultCustomText(card, card.customTexts.length);
  card.customTexts.push(c);
  ui.selectedLayer = `custom:${c.id}`;
  ui.tab = 'content';
  pushHistory(null, { force: true });
  afterStructural({ focus: '#custom-text', scrollTo: '#custom-editor' });
  showToast('已添加文字块，可在卡面上拖拽移动', { duration: 2600 });
}

function removeCustom(id) {
  const card = getActive();
  if (!card) return;
  const i = card.customTexts.findIndex((c) => c.id === id);
  if (i < 0) return;
  card.customTexts.splice(i, 1);
  if (ui.selectedLayer === `custom:${id}`) ui.selectedLayer = null;
  pushHistory(null, { force: true });
  afterStructural();
  showToast('已删除文字块', { action: '撤销', onAction: () => undo() });
}

function setCustomAlign(align, btn) {
  const card = getActive();
  const c = card?.customTexts.find((x) => `custom:${x.id}` === ui.selectedLayer);
  if (!c || c.align === align) return;
  c.align = align;
  pushHistory(`${card.id}:custom:${c.id}:align`, { force: false });
  afterFieldChange();
  const editor = btn.closest('.custom-editor');
  $$('[data-action="set-custom-align"]', editor || document).forEach((b) => {
    const active = b.dataset.value === align;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });
}

function toggleCustomItalic(btn) {
  const card = getActive();
  const c = card?.customTexts.find((x) => `custom:${x.id}` === ui.selectedLayer);
  if (!c) return;
  c.italic = !c.italic;
  pushHistory(`${card.id}:custom:${c.id}:italic`, { force: false });
  afterFieldChange();
  btn.classList.toggle('is-active', c.italic);
  btn.setAttribute('aria-pressed', String(c.italic));
}

// ---------------------------------------------------------------------------
// Theme / layout / art / pattern
// ---------------------------------------------------------------------------

function updateCardVisual(patch, { historyKey = null, inspector = false, toastText = null } = {}) {
  const card = getActive();
  if (!card) return;
  let changed = false;
  for (const [k, v] of Object.entries(patch)) {
    if (card[k] !== v) {
      card[k] = v;
      changed = true;
    }
  }
  if (!changed) return;
  pushHistory(historyKey, { force: !historyKey });
  renderCanvas();
  renderRailList();
  updateTopbar();
  scheduleSave();
  if (inspector) renderInspector({ preserveScroll: true });
  if (toastText) showToast(toastText, { duration: 2000 });
}

function setTheme(themeId) {
  if (!THEMES[themeId]) return;
  updateCardVisual({ theme: themeId }, { historyKey: `${activeId}:theme`, inspector: true });
}

function setLayout(layoutId) {
  if (!LAYOUT_OPTIONS.some((l) => l.id === layoutId)) return;
  const card = getActive();
  if (!card) return;
  card.layout = layoutId;
  if (layoutId === 'archive' && card.art.shape === 'arch' && card.art.upload) {
    // keep shape as-is
  }
  pushHistory(null, { force: true });
  closeIconPicker();
  renderCanvas();
  renderRailList();
  updateTopbar();
  scheduleSave();
  renderInspector({ preserveScroll: true });
}

function setArt(assetId) {
  if (!Object.prototype.hasOwnProperty.call(ART, assetId)) return;
  const card = getActive();
  if (!card) return;
  card.art.asset = assetId;
  card.art.upload = null;
  card.art.zoom = 1;
  card.art.x = 0;
  card.art.y = 0;
  unhide(card, 'art');
  pushHistory(null, { force: true });
  renderCanvas();
  renderRailList();
  updateTopbar();
  scheduleSave();
  renderInspector({ preserveScroll: true });
}

function setShape(shape) {
  if (!ART_SHAPE_OPTIONS.some((s) => s.id === shape)) return;
  const card = getActive();
  if (!card) return;
  card.art.shape = shape;
  pushHistory(`${activeId}:shape`, { force: true });
  closeIconPicker();
  renderCanvas();
  renderRailList();
  scheduleSave();
  renderInspector({ preserveScroll: true });
}

function setPattern(patternId) {
  if (!PATTERN_OPTIONS.some((p) => p.id === patternId)) return;
  const card = getActive();
  if (!card) return;
  card.pattern = patternId;
  if (patternId !== 'none') unhide(card, 'pattern');
  pushHistory(null, { force: true });
  renderCanvas();
  renderRailList();
  scheduleSave();
  renderInspector({ preserveScroll: true });
}

function resetArt() {
  const card = getActive();
  if (!card) return;
  card.art.zoom = 1;
  card.art.x = 0;
  card.art.y = 0;
  pushHistory(`${activeId}:art:reset`, { force: true });
  renderCanvas();
  renderRailList();
  scheduleSave();
  renderInspector({ preserveScroll: true });
}

function clearUpload() {
  const card = getActive();
  if (!card || !card.art.upload) return;
  card.art.upload = null;
  card.art.zoom = 1;
  card.art.x = 0;
  card.art.y = 0;
  pushHistory(null, { force: true });
  renderCanvas();
  renderRailList();
  scheduleSave();
  renderInspector({ preserveScroll: true });
  showToast('已移除自定义卡图');
}

// ---------------------------------------------------------------------------
// Layers
// ---------------------------------------------------------------------------

function toggleLayer(layerId) {
  const card = getActive();
  if (!card) return;
  if (layerId.startsWith('custom:')) {
    const id = layerId.slice(7);
    const c = card.customTexts.find((x) => x.id === id);
    if (!c) return;
    c.hidden = !c.hidden;
    if (c.hidden && ui.selectedLayer === layerId) ui.selectedLayer = null;
  } else {
    if (card.hidden.includes(layerId)) card.hidden = card.hidden.filter((h) => h !== layerId);
    else card.hidden.push(layerId);
  }
  pushHistory(null, { force: true });
  closeIconPicker();
  renderCanvas();
  renderRailList();
  updateTopbar();
  scheduleSave();
  renderInspector({ preserveScroll: true });
}

function openLayer(layerId) {
  if (layerId.startsWith('custom:')) {
    selectCustom(layerId.slice(7), { focusEditor: false });
    return;
  }
  openBuiltinLayer(layerId);
}

// ---------------------------------------------------------------------------
// Card management
// ---------------------------------------------------------------------------

function openSaveTemplateDialog() {
  const card = getActive();
  if (!card) {
    showToast('先选中或新建一张卡牌，再存为模板');
    return;
  }
  if (customTemplates.length >= MAX_CUSTOM_TEMPLATES) {
    showToast(`最多保存 ${MAX_CUSTOM_TEMPLATES} 个自定义模板；请先在「我的模板」中删除不用的模板`, { type: 'error', duration: 4600 });
    return;
  }
  closeIconPicker();
  const baseTitle = String(card.title || '未命名卡牌').replace(/[·\s]*副本\s*$/, '').trim() || '未命名卡牌';
  const baseName = `${[...baseTitle].slice(0, 8).join('')}·模板`;
  const blurb = `${layoutName(card.layout)}版式 · ${themeName(card.theme)}主题${card.art.upload ? ' · 含自定义卡图' : ''}${card.traits.length ? ` · ${card.traits.length} 个特性` : ''}`.slice(0, 48);
  if (!ui.modal) {
    ui.modalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  ui.modal = { type: 'save-template', mode: 'full', name: uniqueTemplateName(baseName), blurb };
  renderModal();
}

function confirmSaveTemplate() {
  const card = getActive();
  if (!card) return;
  const modal = els.modalRoot || $('#modal-root');
  const nameEl = modal?.querySelector('#template-name');
  const blurbEl = modal?.querySelector('#template-blurb');
  const errEl = modal?.querySelector('#template-name-error');
  const name = String(nameEl?.value || '').trim().replace(/\s+/g, ' ');
  const showError = (msg) => {
    if (errEl) {
      errEl.hidden = false;
      errEl.textContent = msg;
    }
    if (nameEl) {
      nameEl.focus();
      try {
        nameEl.select();
      } catch {
        /* noop */
      }
    }
  };
  if (!name) {
    showError('请先给模板起一个名字');
    return;
  }
  if ([...name].length > MAX_TEMPLATE_NAME) {
    showError(`模板名称最多 ${MAX_TEMPLATE_NAME} 个字`);
    return;
  }
  if (takenTemplateName(name)) {
    showError('已有同名模板，请换一个名称，或先删除旧模板');
    return;
  }
  if (customTemplates.length >= MAX_CUSTOM_TEMPLATES) {
    showError(`最多保存 ${MAX_CUSTOM_TEMPLATES} 个自定义模板，请先删除不用的模板`);
    return;
  }
  const mode = ui.modal?.mode === 'blank' ? 'blank' : 'full';
  const tpl = {
    id: nextId('tpl'),
    name,
    blurb: String(blurbEl?.value || '').trim().replace(/\s+/g, ' ').slice(0, 48),
    custom: true,
    icon: 'cards',
    createdAt: Date.now(),
    defaults: templateDefaultsFromCard(card, mode),
  };
  customTemplates.push(tpl);
  templatePreviewCache.delete(tpl.id);
  saveNow();
  updateTopbar();
  ui.galleryTab = 'custom';
  ui.modal = { type: 'templates', focusTab: true };
  renderModal();
  showToast(`已保存模板《${name}》，可在「我的模板」中使用`, { duration: 3200 });
}

function deleteCustomTemplate(id) {
  const idx = customTemplates.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const [removed] = customTemplates.splice(idx, 1);
  templatePreviewCache.delete(id);
  saveNow();
  updateTopbar();
  if (ui.modal?.type === 'templates') renderModal();
  showToast(`已删除模板《${removed.name}》`, {
    action: '撤销',
    duration: 4800,
    onAction: () => {
      if (customTemplates.some((t) => t.id === removed.id)) return;
      if (customTemplates.length >= MAX_CUSTOM_TEMPLATES) {
        showToast(`最多保存 ${MAX_CUSTOM_TEMPLATES} 个自定义模板，无法恢复`);
        return;
      }
      if (takenTemplateName(removed.name)) {
        removed.name = uniqueTemplateName(removed.name);
      }
      customTemplates.splice(Math.min(idx, customTemplates.length), 0, removed);
      templatePreviewCache.delete(removed.id);
      saveNow();
      updateTopbar();
      if (ui.modal?.type === 'templates') renderModal();
      showToast(`已恢复模板《${removed.name}》`);
    },
  });
}

function onModalInput(e) {
  const el = e.target;
  if (!(el instanceof HTMLElement)) return;
  if (ui.modal?.type !== 'save-template') return;
  if (el.id === 'template-name') {
    const errEl = $('#template-name-error');
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = '';
    }
  } else if (el.id === 'template-blurb') {
    const counter = $('#template-blurb-count');
    if (counter) counter.textContent = `${[...el.value].length}/48`;
  }
}

function onModalChange(e) {
  const el = e.target;
  if (!(el instanceof HTMLElement)) return;
  if (ui.modal?.type !== 'save-template') return;
  if (el instanceof HTMLInputElement && el.name === 'tpl-mode') {
    const mode = el.value === 'blank' ? 'blank' : 'full';
    ui.modal.mode = mode;
    const card = getActive();
    if (card) {
      const defaults = templateDefaultsFromCard(card, mode);
      const preview = renderCardSvg(normalizeCard({ ...clone(defaults), id: 'save-template-preview' }), { uid: 'save-tpl-preview' });
      const host = $('#save-template-preview');
      if (host) host.innerHTML = preview;
      const label = $('#save-tpl-mode-label');
      if (label) label.textContent = mode === 'blank' ? '占位文案' : '完整文案';
    }
    $$('.radio-card', els.modalRoot).forEach((lab) => {
      const input = lab.querySelector('input[type="radio"]');
      lab.classList.toggle('is-active', !!input?.checked);
    });
  }
}

function createFromTemplate(templateId) {
  const tpl = findTemplate(templateId);
  if (!tpl) return;
  const raw = clone(tpl.defaults);
  raw.id = nextId('c');
  if (raw.customTexts) raw.customTexts = raw.customTexts.map((c) => ({ ...c, id: nextId('t') }));
  const card = normalizeCard(raw);
  deck.cards.push(card);
  activeId = card.id;
  ui.selectedLayer = null;
  ui.tab = 'content';
  closeIconPicker();
  ui.modal = null;
  renderModal();
  pushHistory(null, { force: true });
  renderAll({ inspectorScroll: false });
  saveNow();
  updateTopbar();
  renderRailList({ scrollActive: true });
  requestAnimationFrame(() => {
    const el = $('#edit-title');
    if (el) {
      el.focus({ preventScroll: true });
      try {
        el.select();
      } catch {
        /* noop */
      }
    }
  });
  showToast(`已新建《${card.title}》，可以直接改写内容`, { duration: 2600 });
}

function restoreSampleDeck() {
  const previous = deck.cards.length;
  deck = createSampleDeck();
  activeId = deck.cards[0]?.id || null;
  ui.selectedLayer = null;
  ui.tab = 'face';
  closeIconPicker();
  ui.modal = null;
  renderModal();
  pushHistory(null, { force: true });
  renderAll({ inspectorScroll: false });
  saveNow();
  showToast(previous ? '已重置为 8 张示例卡' : '已载入 8 张示例卡，可继续编辑');
}

function duplicateCard(id) {
  const idx = deck.cards.findIndex((c) => c.id === id);
  if (idx < 0) return;
  const src = deck.cards[idx];
  const copy = clone(src);
  copy.id = nextId('c');
  copy.title = `${src.title || '未命名卡牌'} · 副本`.slice(0, 30);
  copy.customTexts = (copy.customTexts || []).map((c) => ({ ...c, id: nextId('t') }));
  deck.cards.splice(idx + 1, 0, copy);
  activeId = copy.id;
  ui.selectedLayer = null;
  closeIconPicker();
  pushHistory(null, { force: true });
  renderAll({ inspectorScroll: false });
  saveNow();
  renderRailList({ scrollActive: true });
  showToast(`已复制为《${copy.title}》`);
}

function deleteCard(id) {
  const idx = deck.cards.findIndex((c) => c.id === id);
  if (idx < 0) return;
  const [removed] = deck.cards.splice(idx, 1);
  if (activeId === id) {
    activeId = deck.cards[Math.min(idx, deck.cards.length - 1)]?.id || null;
    ui.selectedLayer = null;
    ui.tab = deck.cards.length ? 'face' : ui.tab;
  }
  closeIconPicker();
  pushHistory(null, { force: true });
  renderAll({ inspectorScroll: false });
  saveNow();
  showToast(`已移除《${removed.title || '未命名卡牌'}》`, {
    action: '撤销',
    onAction: () => {
      if (ui.modal) return;
      undo();
    },
    duration: 4600,
  });
}

// ---------------------------------------------------------------------------
// Zoom
// ---------------------------------------------------------------------------

function setZoom(z) {
  ui.zoom = clamp(z, 0.5, 2.2);
  layoutCanvas();
}

function zoomIn() {
  const next = ZOOM_STEPS.find((s) => s > ui.zoom + 0.001);
  setZoom(next ?? ZOOM_STEPS[ZOOM_STEPS.length - 1]);
}

function zoomOut() {
  const prev = [...ZOOM_STEPS].reverse().find((s) => s < ui.zoom - 0.001);
  setZoom(prev ?? ZOOM_STEPS[0]);
}

// ---------------------------------------------------------------------------
// Export / import / print
// ---------------------------------------------------------------------------

function setExportProgress(text, isError = false) {
  const p = $('#export-progress');
  if (!p) return;
  p.textContent = text;
  p.classList.toggle('is-busy', !!ui.exportBusy && !isError);
  p.style.color = isError ? 'var(--danger)' : '';
}

function setExportBusy(busy, text = null) {
  ui.exportBusy = busy;
  const root = els.modalRoot || $('#modal-root');
  if (root) {
    $$('[data-export-btn], .export-scale-btn', root).forEach((b) => {
      b.disabled = busy;
    });
    const p = $('#export-progress');
    if (p) {
      p.classList.toggle('is-busy', busy);
      p.style.color = '';
      if (text !== null) p.textContent = text;
    }
  }
}

function exportReadme() {
  return `牌匠 CARDWRIGHT · 牌组导出\r\n================================\r\n\r\n牌组：${deck.name || '未命名牌组'}\r\n${deck.subtitle ? `副标题：${deck.subtitle}\r\n` : ''}${deck.author ? `作者：${deck.author}\r\n` : ''}导出时间：${new Date().toLocaleString('zh-CN')}\r\n倍率：${ui.exportScale}×（${750 * ui.exportScale} × ${1050 * ui.exportScale} px）\r\n\r\n文件说明\r\n- cards/：每张卡牌的正面 PNG，按牌组顺序编号。\r\n- deck.json：完整牌组源文件（含自定义模板），可在牌匠「导出」面板中重新导入继续编辑。\r\n\r\n重新导入\r\n打开牌匠 → 导出 → 导入牌组 → 选择 deck.json；牌组与其中的自定义模板会一并恢复。\r\n\r\n说明\r\n- 卡面文字使用系统字体 Noto Serif SC / Noto Sans SC / Palatino Linotype 渲染；在其他电脑查看 PNG 时无需字体，但再次导入编辑时建议安装相同字体。\r\n- 卡图与纹样为原创 SVG；上传的卡图为用户提供。\r\n\r\n—— 牌匠 · 一张一张，把世界做出来。\r\n`;
}

async function exportCurrentPng() {
  if (ui.exportBusy) return;
  const card = getActive();
  if (!card) return;
  setExportBusy(true, '正在渲染当前卡牌…');
  try {
    const svg = renderCardSvg(card, { uid: 'export-current' });
    const blob = await svgMarkupToPng(svg, { scale: ui.exportScale, width: 750, height: 1050 });
    const filename = `${sanitizeFilename(card.title || '卡牌')}-${ui.exportScale}x.png`;
    downloadBlob(blob, filename);
    setExportBusy(false);
    setExportProgress(`已导出：${filename}（${750 * ui.exportScale} × ${1050 * ui.exportScale} px）`);
    showToast(`已导出 ${filename}`);
  } catch (err) {
    setExportBusy(false);
    setExportProgress(`导出失败：${err?.message || err}`, true);
    showToast(`导出失败：${err?.message || err}`, { type: 'error' });
  }
}

async function exportDeckZip() {
  if (ui.exportBusy) return;
  const cards = deck.cards.slice();
  if (!cards.length) {
    showToast('牌组里还没有卡牌', { type: 'error' });
    return;
  }
  const scale = ui.exportScale;
  setExportBusy(true, `正在准备 ${cards.length} 张卡牌…`);
  try {
    const entries = [];
    for (let i = 0; i < cards.length; i += 1) {
      setExportProgress(`正在渲染 ${i + 1} / ${cards.length}：${cards[i].title || '未命名卡牌'}…`);
      const svg = renderCardSvg(cards[i], { uid: `zip-${i + 1}` });
      const blob = await svgMarkupToPng(svg, { scale, width: 750, height: 1050 });
      entries.push({ name: `cards/${pad2(i + 1)}-${sanitizeFilename(cards[i].title || '卡牌')}.png`, data: blob });
      await new Promise((r) => setTimeout(r, 0));
    }
    setExportProgress('正在写入源文件与说明…');
    entries.push({ name: 'deck.json', data: JSON.stringify(payloadForExport(), null, 2) });
    entries.push({ name: 'README.txt', data: exportReadme() });
    const zip = await createZip(entries, { folders: true });
    const filename = `${sanitizeFilename(deck.name || '牌组')}-卡牌牌组-${scale}x.zip`;
    downloadBlob(zip, filename);
    setExportBusy(false);
    setExportProgress(`已打包 ${cards.length} 张卡牌 + deck.json + README.txt。`);
    showToast(`已导出整套牌组：${filename}`);
  } catch (err) {
    setExportBusy(false);
    setExportProgress(`打包失败：${err?.message || err}`, true);
    showToast(`打包失败：${err?.message || err}`, { type: 'error' });
  }
}

function exportDeckJson() {
  try {
    const filename = `${sanitizeFilename(deck.name || '牌组')}-牌组源文件.json`;
    downloadText(JSON.stringify(payloadForExport(), null, 2), filename, 'application/json');
    showToast(`已导出源文件：${filename}`);
  } catch (err) {
    showToast(`导出失败：${err?.message || err}`, { type: 'error' });
  }
}

function printSheet() {
  try {
    const cards = deck.cards.map((card, i) => ({
      title: card.title || `卡牌 ${i + 1}`,
      svgMarkup: renderCardSvg(card, { uid: `print-${i + 1}` }),
    }));
    if (!cards.length) {
      showToast('牌组里还没有卡牌', { type: 'error' });
      return;
    }
    const html = buildPrintSheetHtml({ cards, deckName: deck.name, subtitle: deck.subtitle });
    const ok = openPrintSheet(html);
    if (ok) {
      showToast('已打开打印拼版：在打印对话框选择「实际大小 / 100%」', { duration: 4200 });
    } else {
      showToast('浏览器拦截了打印窗口，请允许弹窗后重试', { type: 'error', duration: 4600 });
    }
  } catch (err) {
    showToast(`打印拼版生成失败：${err?.message || err}`, { type: 'error' });
  }
}

async function handleImportFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('文件不是有效的 JSON');
    }
    const rawDeck = data?.deck ?? data;
    const clean = sanitizeDeck(rawDeck, { allowEmpty: false });
    if (!clean) throw new Error('没有找到可导入的卡牌列表，请选择由牌匠导出的 JSON 源文件');
    const incomingTemplates = data?.customTemplates ?? rawDeck?.customTemplates ?? [];
    const merged = mergeCustomTemplates(incomingTemplates);
    deck = clean;
    activeId = deck.cards[0]?.id || null;
    ui.selectedLayer = null;
    ui.tab = 'face';
    closeIconPicker();
    ui.modal = null;
    if (merged.added + merged.updated > 0) ui.galleryTab = 'custom';
    renderModal();
    pushHistory(null, { force: true });
    renderAll({ inspectorScroll: false });
    saveNow();
    const tplNote = merged.added + merged.updated > 0 ? `；恢复 ${merged.added + merged.updated} 个自定义模板` : '';
    showToast(`已导入牌组《${deck.name}》，共 ${deck.cards.length} 张卡牌${tplNote}`, { duration: 4200 });
  } catch (err) {
    showToast(`导入失败：${err?.message || err}`, { type: 'error', duration: 4600 });
  } finally {
    if (els.importDeck) els.importDeck.value = '';
  }
}

// ---------------------------------------------------------------------------
// Uploaded artwork
// ---------------------------------------------------------------------------

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法解析这张图片'));
    img.src = src;
  });
}

async function compressArtwork(file) {
  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawUrl);
  const maxDim = 1400;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器无法处理图片');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#0b0d13';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const data = canvas.toDataURL('image/jpeg', 0.87);
  if (!data.startsWith('data:image/')) throw new Error('图片编码失败');
  return data;
}

async function handleUploadFile(file) {
  if (!file) return;
  if (!/^image\/(png|jpe?g|webp|gif|avif)$/i.test(file.type)) {
    showToast('请选择 PNG、JPG、WebP 或 GIF 图片', { type: 'error' });
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    showToast('图片超过 15 MB，请压缩后再上传', { type: 'error' });
    return;
  }
  const targetId = activeId;
  try {
    const data = await compressArtwork(file);
    const card = deck.cards.find((c) => c.id === targetId);
    if (!card) return;
    card.art.upload = data;
    card.art.zoom = 1;
    card.art.x = 0;
    card.art.y = 0;
    unhide(card, 'art');
    if (activeId === targetId) {
      pushHistory(null, { force: true });
      renderCanvas();
      renderRailList();
      updateTopbar();
      scheduleSave();
      renderInspector({ preserveScroll: true });
    } else {
      scheduleSave();
      renderRailList();
    }
    showToast('已应用自定义卡图，可拖拽或滚轮调整构图');
  } catch (err) {
    showToast(`卡图处理失败：${err?.message || err}`, { type: 'error' });
  }
}

// ---------------------------------------------------------------------------
// Canvas pointer interaction
// ---------------------------------------------------------------------------

function eventToCardPoint(e) {
  const host = els.cardHost;
  const rect = host.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * 750,
    y: ((e.clientY - rect.top) / rect.height) * 1050,
    unit: 750 / rect.width,
  };
}

function onCanvasPointerDown(e) {
  if (e.button !== undefined && e.button !== 0) return;
  const card = getActive();
  if (!card) return;
  const target = e.target;
  if (!(target instanceof Element)) return;

  // Clicking on the card ends any inspector field editing, so keyboard nudges
  // and Delete target the selected canvas layer rather than a stale input.
  const ae = document.activeElement;
  if (ae instanceof HTMLElement && ae !== document.body && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) {
    ae.blur();
  }

  const resizeEl = target.closest('[data-resize-custom]');
  if (resizeEl) {
    const id = resizeEl.getAttribute('data-resize-custom');
    const c = card.customTexts.find((x) => x.id === id);
    if (!c) return;
    if (ui.selectedLayer !== `custom:${id}`) selectCustom(id, { fromCanvas: true });
    closeIconPicker();
    drag = {
      type: 'resize',
      pointerId: e.pointerId,
      id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startWidth: c.width,
      unit: eventToCardPoint(e).unit,
      moved: false,
    };
    e.preventDefault();
    return;
  }

  const customEl = target.closest('[data-custom-id]');
  if (customEl) {
    const id = customEl.getAttribute('data-custom-id');
    const c = card.customTexts.find((x) => x.id === id);
    if (!c) return;
    if (ui.selectedLayer !== `custom:${id}`) selectCustom(id, { fromCanvas: true });
    closeIconPicker();
    drag = {
      type: 'custom',
      pointerId: e.pointerId,
      id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: c.x,
      startY: c.y,
      unit: eventToCardPoint(e).unit,
      moved: false,
    };
    e.preventDefault();
    return;
  }

  const artEl = target.closest('[data-art-drag]');
  if (artEl) {
    if (ui.selectedLayer !== 'art') openBuiltinLayer('art');
    closeIconPicker();
    drag = {
      type: 'art',
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: card.art.x,
      startY: card.art.y,
      zoom: card.art.zoom,
      pendingAutoZoom: card.art.zoom <= 1.001,
      unit: eventToCardPoint(e).unit,
      moved: false,
    };
    e.preventDefault();
    return;
  }

  const layerEl = target.closest('[data-layer]');
  if (layerEl) {
    const layer = layerEl.getAttribute('data-layer');
    if (layer) {
      if (layer.startsWith('custom:')) selectCustom(layer.slice(7), { fromCanvas: true });
      else openBuiltinLayer(layer);
      e.preventDefault();
      return;
    }
  }

  // Clicked the card itself outside any layer: deselect.
  if (target.closest('#card-host')) clearSelection();
}

function onWindowPointerMove(e) {
  if (!drag) return;
  const card = getActive();
  if (!card) {
    drag = null;
    return;
  }
  if (e.pointerId !== undefined && drag.pointerId !== undefined && e.pointerId !== drag.pointerId) return;
  const dxClient = e.clientX - drag.startClientX;
  const dyClient = e.clientY - drag.startClientY;
  if (Math.abs(dxClient) + Math.abs(dyClient) > 1) drag.moved = true;

  if (drag.type === 'custom') {
    const c = card.customTexts.find((x) => x.id === drag.id);
    if (!c) return;
    const x = clamp(drag.startX + dxClient * drag.unit, 0, Math.max(0, 750 - Math.min(c.width, 750)));
    const y = clamp(drag.startY + dyClient * drag.unit, 0, Math.max(0, 1040 - c.fontSize * 1.2));
    if (c.x !== Math.round(x) || c.y !== Math.round(y)) {
      c.x = Math.round(x);
      c.y = Math.round(y);
      pushHistory(`${card.id}:custom:${c.id}:move`, { force: false });
      renderCanvas();
      syncCustomFields(card, c.id);
      scheduleSave();
    }
  } else if (drag.type === 'resize') {
    const c = card.customTexts.find((x) => x.id === drag.id);
    if (!c) return;
    const n = clamp(Math.round(drag.startWidth + dxClient * drag.unit), 40, 700);
    if (c.width !== n) {
      c.width = n;
      pushHistory(`${card.id}:custom:${c.id}:resize`, { force: false });
      renderCanvas();
      syncCustomFields(card, c.id);
      scheduleSave();
    }
  } else if (drag.type === 'art') {
    const moved = drag.moved;
    if (drag.pendingAutoZoom) {
      if (!moved) return;
      card.art.zoom = 1.14;
      card.art.x = 0;
      card.art.y = 0;
      drag.pendingAutoZoom = false;
      drag.zoom = card.art.zoom;
      drag.startX = 0;
      drag.startY = 0;
      drag.startClientX = e.clientX;
      drag.startClientY = e.clientY;
      syncArtControls(card);
    }
    const deltas = { x: e.clientX - drag.startClientX, y: e.clientY - drag.startClientY };
    const geom = getArtViewport(card);
    const maxPanX = ((drag.zoom - 1) * geom.w) / 2;
    const maxPanY = ((drag.zoom - 1) * geom.h) / 2;
    const nx = maxPanX > 0 ? clamp(drag.startX + (deltas.x * drag.unit) / maxPanX, -1, 1) : 0;
    const ny = maxPanY > 0 ? clamp(drag.startY + (deltas.y * drag.unit) / maxPanY, -1, 1) : 0;
    if (card.art.x !== nx || card.art.y !== ny) {
      card.art.x = Math.round(nx * 100) / 100;
      card.art.y = Math.round(ny * 100) / 100;
      pushHistory(`${card.id}:art:pan`, { force: false });
      renderCanvas();
      syncArtControls(card);
      scheduleSave();
    }
  }
}

function onWindowPointerUp() {
  if (!drag) return;
  const wasDragging = drag.type === 'art' || drag.type === 'custom' || drag.type === 'resize';
  drag = null;
  if (wasDragging) {
    renderRailList();
    updateTopbar();
  }
}

function onCanvasWheel(e) {
  const card = getActive();
  if (!card) return;
  // Only zoom when the pointer is over the card itself.
  if (!(e.target instanceof Element) || !e.target.closest('#card-host')) return;
  e.preventDefault();
  const dir = e.deltaY < 0 ? 1 : -1;
  const next = clamp(Math.round(card.art.zoom * (dir > 0 ? 1.08 : 1 / 1.08) * 100) / 100, 1, 2.2);
  if (next === card.art.zoom) return;
  card.art.zoom = next;
  if (next <= 1.001) {
    card.art.zoom = 1;
    card.art.x = 0;
    card.art.y = 0;
  }
  unhide(card, 'art');
  pushHistory(`${card.id}:art.zoom`, { force: false });
  renderCanvas();
  syncArtControls(card);
  renderRailList();
  scheduleSave();
}

// ---------------------------------------------------------------------------
// Global clicks & keys
// ---------------------------------------------------------------------------

function onDocumentClick(e) {
  const target = e.target;
  if (!(target instanceof Element)) return;

  // Icon picker picks & outside clicks.
  const pick = target.closest('[data-pick-icon]');
  if (pick) {
    e.preventDefault();
    pickAbilityIcon(pick.getAttribute('data-pick-icon'));
    return;
  }
  if (target.closest('.icon-popover')) return;
  if (ui.iconPicker) {
    const trigger = target.closest('[data-action="open-icon-picker"]');
    if (trigger && Number(trigger.dataset.index) === ui.iconPicker.index) {
      closeIconPicker();
      return;
    }
    closeIconPicker();
  }

  // Modal backdrop click (direct target only).
  if (target.classList.contains('modal-backdrop')) {
    closeModal();
    return;
  }

  // Tabs (no data-action).
  const tabEl = target.closest('.insp-tab[data-tab]');
  if (tabEl) {
    e.preventDefault();
    const nextTab = tabEl.dataset.tab;
    if (!getActive() || nextTab === ui.tab) return;
    ui.tab = nextTab;
    closeIconPicker();
    renderInspector({ preserveScroll: false });
    updateTabs();
    return;
  }

  // Any data-action.
  const actionEl = target.closest('[data-action]');
  if (actionEl) {
    const action = actionEl.dataset.action;
    if (action === 'close-modal' && actionEl.closest('#modal-root')) {
      e.preventDefault();
      closeModal();
      return;
    }
    if (actionEl.closest('#modal-root')) {
      e.preventDefault();
      handleModalAction(action, actionEl);
      return;
    }
    e.preventDefault();
    handleAction(action, actionEl);
    return;
  }

  // Rail card selection.
  const row = target.closest('.card-row[data-card-id]');
  if (row) {
    selectCard(row.dataset.cardId);
    return;
  }

  // Clicking the stage background outside the card clears selection.
  if (target.closest('#stage') && !target.closest('#card-host') && !target.closest('button')) {
    clearSelection();
  }
}

function handleAction(action, el) {
  switch (action) {
    case 'undo':
      undo();
      break;
    case 'redo':
      redo();
      break;
    case 'open-templates':
      openModal('templates');
      break;
    case 'open-preview':
      openModal('preview');
      break;
    case 'open-export':
      openModal('export');
      break;
    case 'open-help':
      openModal('help');
      break;
    case 'save-as-template':
      openSaveTemplateDialog();
      break;
    case 'trigger-import':
      els.importDeck?.click();
      break;
    case 'restore-sample':
      restoreSampleDeck();
      break;
    case 'zoom-in':
      zoomIn();
      break;
    case 'zoom-out':
      zoomOut();
      break;
    case 'zoom-reset':
    case 'zoom-fit':
      setZoom(1);
      break;
    case 'duplicate-card': {
      const id = el.dataset.id;
      if (id) duplicateCard(id);
      break;
    }
    case 'delete-card': {
      const id = el.dataset.id;
      if (id) deleteCard(id);
      break;
    }
    case 'upload-art':
      els.uploadArt?.click();
      break;
    case 'clear-upload':
      clearUpload();
      break;
    case 'reset-art':
      resetArt();
      break;
    case 'set-layout':
      setLayout(el.dataset.value);
      break;
    case 'set-theme':
      setTheme(el.dataset.value);
      break;
    case 'set-art':
      setArt(el.dataset.value);
      break;
    case 'set-shape':
      setShape(el.dataset.value);
      break;
    case 'set-pattern':
      setPattern(el.dataset.value);
      break;
    case 'add-trait': {
      const input = $('#trait-input');
      if (input) addTrait(input.value);
      break;
    }
    case 'suggest-trait':
      addTrait(el.dataset.trait);
      break;
    case 'remove-trait':
      removeTrait(Number(el.dataset.index));
      break;
    case 'add-ability':
      addAbility();
      break;
    case 'remove-ability':
      removeAbility(Number(el.dataset.index));
      break;
    case 'move-ability':
      moveAbility(Number(el.dataset.index), Number(el.dataset.dir));
      break;
    case 'open-icon-picker': {
      const index = Number(el.dataset.index);
      if (ui.iconPicker && index === ui.iconPicker.index) {
        closeIconPicker();
        break;
      }
      openIconPicker(index, el);
      break;
    }
    case 'add-custom-text':
      addCustomText();
      break;
    case 'select-custom': {
      const id = el.dataset.id;
      if (id) selectCustom(id, { focusEditor: false });
      break;
    }
    case 'remove-custom': {
      const id = el.dataset.id;
      if (id) removeCustom(id);
      break;
    }
    case 'set-custom-align':
      setCustomAlign(el.dataset.value, el);
      break;
    case 'toggle-custom-italic':
      toggleCustomItalic(el);
      break;
    case 'toggle-layer':
      toggleLayer(el.dataset.layerId);
      break;
    case 'open-layer':
      openLayer(el.dataset.layerId);
      break;
    default:
      break;
  }
}

function handleModalAction(action, el) {
  switch (action) {
    case 'create-template':
      createFromTemplate(el.dataset.template);
      break;
    case 'gallery-tab':
      ui.galleryTab = el.dataset.value === 'custom' ? 'custom' : 'builtin';
      if (ui.modal?.type === 'templates') ui.modal.focusTab = true;
      renderModal();
      break;
    case 'save-as-template':
      openSaveTemplateDialog();
      break;
    case 'confirm-save-template':
      confirmSaveTemplate();
      break;
    case 'delete-template': {
      const id = el.dataset.id;
      if (id) deleteCustomTemplate(id);
      break;
    }
    case 'preview-step': {
      const total = deck.cards.length;
      if (!total) return;
      ui.previewIndex = (ui.previewIndex + Number(el.dataset.dir) + total) % total;
      renderModal();
      break;
    }
    case 'preview-goto': {
      const i = Number(el.dataset.index);
      if (Number.isInteger(i) && deck.cards[i]) {
        ui.previewIndex = i;
        renderModal();
      }
      break;
    }
    case 'set-export-scale': {
      if (ui.exportBusy) return;
      const s = Number(el.dataset.value);
      if (![1, 2, 3].includes(s)) return;
      ui.exportScale = s;
      const root = els.modalRoot || $('#modal-root');
      if (root) {
        $$('.export-scale-btn', root).forEach((b) => {
          const active = Number(b.dataset.value) === s;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        const res = $('#export-res');
        if (res) res.textContent = `${750 * s} × ${1050 * s} px`;
      }
      break;
    }
    case 'export-png':
      exportCurrentPng();
      break;
    case 'export-zip':
      exportDeckZip();
      break;
    case 'export-json':
      exportDeckJson();
      break;
    case 'import-json':
      els.importDeck?.click();
      break;
    case 'print-sheet':
      printSheet();
      break;
    default:
      break;
  }
}

function onAppInput(e) {
  const el = e.target;
  if (!(el instanceof HTMLElement)) return;
  if (el.id === 'deck-name') {
    deck.name = el.value.slice(0, 24);
    pushHistory('deck:name', { force: false });
    updateTopbar();
    scheduleSave();
  } else if (el.id === 'deck-subtitle') {
    deck.subtitle = el.value.slice(0, 40);
    pushHistory('deck:subtitle', { force: false });
    scheduleSave();
  }
}

function onAppChange(e) {
  const el = e.target;
  if (!(el instanceof HTMLElement)) return;
  if (el.id === 'deck-name') {
    syncDeckMetaInputs();
  } else if (el.id === 'deck-subtitle') {
    syncDeckMetaInputs();
  }
}

function onWindowKeyDown(e) {
  const target = e.target;
  const tag = target instanceof HTMLElement ? target.tagName : '';
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target instanceof HTMLElement && target.isContentEditable);
  const mod = e.ctrlKey || e.metaKey;

  // Enter / Space on rail rows selects the card.
  if ((e.key === 'Enter' || e.key === ' ') && target instanceof Element && !target.closest('button')) {
    const row = target.closest('.card-row[data-card-id]');
    if (row) {
      e.preventDefault();
      selectCard(row.dataset.cardId);
      return;
    }
  }

  if (e.key === 'Escape') {
    if (ui.iconPicker) {
      e.preventDefault();
      closeIconPicker();
      return;
    }
    if (ui.modal) {
      e.preventDefault();
      closeModal();
      return;
    }
    if (ui.selectedLayer) {
      e.preventDefault();
      clearSelection();
      return;
    }
    return;
  }

  if (ui.modal) {
    if (
      ui.modal.type === 'save-template' &&
      e.key === 'Enter' &&
      target instanceof HTMLElement &&
      target.tagName === 'INPUT' &&
      target.getAttribute('type') !== 'radio'
    ) {
      e.preventDefault();
      confirmSaveTemplate();
      return;
    }
    if (ui.modal.type === 'preview' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const total = deck.cards.length;
      if (total) {
        ui.previewIndex = (ui.previewIndex + (e.key === 'ArrowLeft' ? -1 : 1) + total) % total;
        renderModal();
      }
    }
    return;
  }

  if (mod && (e.key === 'z' || e.key === 'Z')) {
    e.preventDefault();
    if (e.shiftKey) redo();
    else undo();
    return;
  }
  if (mod && (e.key === 'y' || e.key === 'Y')) {
    e.preventDefault();
    redo();
    return;
  }
  if (mod && (e.key === 's' || e.key === 'S')) {
    e.preventDefault();
    saveNow();
    showToast('已保存到本机浏览器');
    return;
  }
  if (mod && (e.key === 'e' || e.key === 'E')) {
    e.preventDefault();
    if (getActive()) openModal('export');
    return;
  }
  if (typing) return;

  if (e.key === 'p' || e.key === 'P') {
    if (!mod && getActive()) {
      e.preventDefault();
      openModal('preview');
    }
    return;
  }
  if (e.key === '?' || (e.shiftKey && e.key === '/')) {
    e.preventDefault();
    openModal('help');
    return;
  }

  if (ui.selectedLayer?.startsWith('custom:')) {
    const id = ui.selectedLayer.slice(7);
    const card = getActive();
    const c = card?.customTexts.find((x) => x.id === id);
    if (c) {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        removeCustom(id);
        return;
      }
      const step = e.shiftKey ? 10 : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      if (dx || dy) {
        e.preventDefault();
        c.x = clamp(c.x + dx, 0, 740);
        c.y = clamp(c.y + dy, 0, 1040);
        pushHistory(`${card.id}:custom:${id}:move`, { force: false });
        renderCanvas();
        syncCustomFields(card, id);
        renderRailList();
        scheduleSave();
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Event wiring
// ---------------------------------------------------------------------------

function bindEvents() {
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onWindowKeyDown);
  els.app.addEventListener('input', onAppInput);
  els.app.addEventListener('change', onAppChange);

  const inspector = els.inspector;
  inspector.addEventListener('input', onInspectorInput);
  inspector.addEventListener('change', onInspectorChange);
  inspector.addEventListener('keydown', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.id === 'trait-input' && e.key === 'Enter') {
      e.preventDefault();
      addTrait(target.value);
    }
    if (target.id === 'trait-input' && e.key === ',' ) {
      // tolerate Chinese comma as a separator
      e.preventDefault();
      addTrait(target.value);
    }
  });
  const inspBody = els.inspectorBody;
  inspBody.addEventListener('scroll', () => {
    if (ui.iconPicker) closeIconPicker();
  });

  els.cardHost.addEventListener('pointerdown', onCanvasPointerDown);
  els.cardHost.addEventListener('wheel', onCanvasWheel, { passive: false });
  window.addEventListener('pointermove', onWindowPointerMove);
  window.addEventListener('pointerup', onWindowPointerUp);
  window.addEventListener('pointercancel', onWindowPointerUp);
  window.addEventListener('resize', () => layoutCanvas());

  els.uploadArt.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) handleUploadFile(file);
  });
  els.importDeck.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleImportFile(file);
  });
  if (els.modalRoot) {
    els.modalRoot.addEventListener('input', onModalInput);
    els.modalRoot.addEventListener('change', onModalChange);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveNow();
  });
  window.addEventListener('pagehide', () => saveNow());

  if (typeof ResizeObserver !== 'undefined') {
    try {
      const ro = new ResizeObserver(() => layoutCanvas());
      ro.observe(els.stage);
    } catch {
      /* noop */
    }
  }
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

function boot() {
  const saved = readSaved();
  if (saved.deck) {
    deck = saved.deck;
    activeId = saved.activeId;
    customTemplates = saved.customTemplates || [];
  } else {
    deck = createSampleDeck();
    activeId = deck.cards[0]?.id || null;
    customTemplates = [];
  }
  ui.galleryTab = customTemplates.length ? 'custom' : 'builtin';
  mountShell();
  bindEvents();
  resetHistory();
  renderAll({ inspectorScroll: false });
  requestAnimationFrame(() => {
    layoutCanvas();
    autoGrowAll();
  });
  if (saved.storage === false) {
    updateSaveState('error');
    saveErrorShown = true;
    showToast('当前浏览器禁用了本地存储，修改只能保留在本次会话。请及时导出 JSON 备份。', { type: 'error', duration: 5200 });
  } else {
    updateSaveState('saved');
    scheduleSave();
  }
}

try {
  boot();
} catch (err) {
  // Surface fatal boot errors instead of leaving a blank loading screen.
  const app = document.getElementById('app');
  if (app) {
    app.innerHTML = `<div class="boot-screen"><div class="boot-mark">${LOGO_MARK}</div><div class="boot-name">牌匠</div><div class="boot-error">工作台启动失败：${escapeXml(err?.message || err)}<br/>请刷新页面重试；如果问题持续，请打开浏览器控制台查看详细信息。</div></div>`;
  }
  throw err;
}
