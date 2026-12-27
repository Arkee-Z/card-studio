// 牌匠 CARDWRIGHT — 端到端验收套件（QA）
// 用法：node tools/qa.mjs [--port 9222] [--out qa/results.json]
// 说明：连接 Lead 在沙箱外启动的 Chrome（9222），使用独立 browser context（隔离 localStorage / 下载 / target）。
//       不修改应用源码；报告写入 qa/report.md，证据（截图/下载/结果）写入 qa/。
import { writeFile, readFile, mkdir, readdir, rm, stat, cp } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import {
  createDriver,
  APP_URL,
  SHOTS_DIR,
  DOWNLOADS_DIR,
  QA_DIR,
  CARD_STUDIO_ROOT,
  sleep,
} from './cdp.mjs';

const args = process.argv.slice(2);
const getArg = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const PORT = Number(getArg('--port', process.env.CDP_PORT || 9222));
const OUT = getArg('--out', path.join(QA_DIR, 'results.json'));
const EXPORTS_DIR = path.join(QA_DIR, 'exports');
const FIXTURES_DIR = path.join(QA_DIR, 'fixtures');
const EXPECTED_IDS = ['c-astral', 'c-ember', 'c-verdant', 'c-frost', 'c-tide', 'c-clockwork', 'c-void', 'c-sakura'];
const EXPECTED_TITLES = ['星穹织梦者', '焚誓者', '森语唤春', '孤塔霜印', '潮落挽歌', '守钟人', '渊语者', '花见之夜'];
const TITLE_EDIT = '焚誓者·改写';

const results = [];
const observations = [];
let d = null;
let currentSection = '';

const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
const eq = (actual, expected, label) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${label}: 期望 ${e}，实际 ${a}`);
};
const has = (str, sub, label) => {
  if (!String(str ?? '').includes(sub)) {
    throw new Error(`${label || '文本'} 不包含 ${JSON.stringify(sub)}；实际: ${JSON.stringify(String(str ?? '').slice(0, 180))}`);
  }
};
function section(title) {
  currentSection = title;
  console.log(`\n===== ${title} =====`);
}

async function test(id, name, fn) {
  const start = Date.now();
  let status = 'pass';
  let error = '';
  if (d) {
    try {
      await d.clearErrors();
    } catch {
      /* ignore */
    }
  }
  try {
    if (typeof fn === 'function') {
      let timer = null;
      try {
        await Promise.race([
          fn(),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('测试超时 (150s)')), 150000);
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    }
    if (d) {
      await sleep(150);
      const errs = await d.getErrors();
      const consoleBad = errs.consoleErrors.filter((e) => !/favicon/i.test(e.text || ''));
      const pageBad = errs.pageErrors.filter((e) => !/favicon/i.test(e.message || ''));
      const injectedBad = errs.injectedErrors || [];
      const logBad = (errs.logErrors || []).filter((e) => !/favicon\.ico/i.test(e.url || ''));
      const httpBad = (errs.httpErrors || []).filter((e) => !/favicon\.ico/i.test(e.url || ''));
      const failedBad = (errs.failedRequests || []).filter((e) => !/favicon/i.test(e.errorText || ''));
      const bad = [
        ...consoleBad.map((e) => `console.error: ${e.text}`),
        ...pageBad.map((e) => `pageerror: ${e.message}`),
        ...injectedBad.map((e) => `window.onerror: ${e.message}`),
        ...logBad.map((e) => `log ${e.level}: ${e.text} ${e.url || ''}`),
        ...httpBad.map((e) => `HTTP ${e.status}: ${e.url}`),
        ...failedBad.map((e) => `loadingFailed: ${e.errorText}`),
      ];
      if (bad.length) throw new Error(`出现 console/page/资源错误: ${bad.slice(0, 4).join(' | ')}`);
    }
  } catch (err) {
    status = 'fail';
    error = err && err.message ? err.message : String(err);
    console.log(`  ✗ ${id} ${name}: ${error}`);
    try {
      if (d) await Promise.race([d.screenshot(`qa-fail-${id}.png`), sleep(8000)]);
    } catch {
      /* ignore */
    }
    // 失败后清理残留弹窗/图标选择器，避免后续用例级联失败
    try {
      if (d) {
        const open = await d.evaluate(`({ modal: !!document.querySelector('#modal-root')?.children.length, pop: !!document.querySelector('.icon-popover') })`).catch(() => null);
        if (open && (open.modal || open.pop)) {
          await d.press('Escape');
          await sleep(300);
        }
      }
    } catch {
      /* ignore */
    }
  }
  const ms = Date.now() - start;
  results.push({ id, section: currentSection, name, status, ms, error });
  if (status === 'pass') console.log(`  ✓ ${id} ${name} (${ms}ms)`);
  return status === 'pass';
}

// ---------- helpers ----------
async function waitReady() {
  await d.waitForFunction(
    `!!document.querySelector('.app-shell') && document.querySelectorAll('svg[data-layout]').length >= 8 && !document.querySelector('.boot-screen')`,
    { timeout: 20000, label: 'workbench ready' },
  );
  await d.waitForFunction(`document.querySelector('#save-text')?.textContent === '已保存'`, { timeout: 6000 }).catch(() => {});
  await sleep(350);
}
async function tab(name) {
  await d.click(`.insp-tab[data-tab="${name}"]`);
  await sleep(280);
  const cur = await d.evaluate(`document.querySelector('.insp-tab.is-active')?.dataset.tab`);
  eq(cur, name, `tab 激活 (${name})`);
}
async function selectCard(id) {
  await d.click(`.card-row[data-card-id="${id}"]`);
  await sleep(320);
}
const readFields = () =>
  d.evaluate(`(() => {
    const v = (s) => { const el = document.querySelector(s); return el ? el.value : null; };
    return {
      title: v('#edit-title'), typeLine: v('#edit-typeLine'), rarity: v('#edit-rarity'),
      cost: v('#edit-cost'), attack: v('#edit-attack'), health: v('#edit-health'),
      flavor: v('#edit-flavor'), collection: v('#edit-collection'), footer: v('#edit-footer'),
      flavorCount: document.querySelector('#flavor-count')?.textContent || null,
      traits: [...document.querySelectorAll('.trait-chip > span:first-child')].map((e) => e.textContent),
      abilities: [...document.querySelectorAll('.ability-card .ab-name')].map((e) => e.value),
      abilityTexts: [...document.querySelectorAll('.ability-card textarea')].map((e) => e.value),
      customRows: [...document.querySelectorAll('.custom-row-label')].map((e) => e.textContent),
      customCount: document.querySelectorAll('.custom-row').length,
    };
  })()`);
const readCanvas = () =>
  d.evaluate(`(() => {
    const host = document.querySelector('#card-host');
    const svg = host?.querySelector('svg');
    const layer = (id) => host?.querySelector('[data-layer="' + id + '"]');
    const t = (id) => { const el = layer(id); return el ? el.textContent.replace(/\\s+/g, ' ').trim() : null; };
    return {
      hasSvg: !!svg, layout: svg?.getAttribute('data-layout') || null,
      ariaLabel: svg?.getAttribute('aria-label') || null,
      title: t('title'), typeLine: t('typeLine'), cost: t('cost'), stats: t('stats'),
      traits: t('traits'), abilities: t('abilities'), flavor: t('flavor'),
      footer: t('footer'), collection: t('collection'), rarity: t('rarity'),
      html: host ? host.innerHTML : '',
    };
  })()`);
const readActive = () =>
  d.evaluate(`(() => {
    const row = document.querySelector('.card-row.is-active');
    return {
      id: row?.dataset.cardId || null,
      label: row?.querySelector('.card-row-title')?.textContent || null,
      type: row?.querySelector('.card-row-type')?.textContent || null,
      thumbText: row?.querySelector('.card-thumb')?.textContent.replace(/\\s+/g, '') || '',
      thumbLayout: row?.querySelector('.card-thumb svg')?.getAttribute('data-layout') || null,
      rowCount: document.querySelectorAll('.card-row').length,
      railCount: document.querySelector('#rail-count')?.textContent || null,
      docCard: document.querySelector('#doc-card')?.textContent || null,
      deckName: document.querySelector('#deck-name')?.value || null,
      saveText: document.querySelector('#save-text')?.textContent || null,
    };
  })()`);
const readChips = () => d.evaluate(`document.querySelector('#stage-chips')?.innerText.replace(/\\s+/g, ' ') || ''`);
async function waitToast(part, timeout = 5000) {
  await d.waitForFunction(`[...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(${JSON.stringify(part)}))`, {
    timeout,
    label: `toast "${part}"`,
  });
}
async function closeModalByEsc() {
  await d.press('Escape');
  await d.waitForFunction(`!document.querySelector('#modal-root')?.children.length`, { timeout: 3000, label: 'modal closed' });
  await sleep(200);
}
async function openExportModal() {
  await d.click('#btn-export');
  await d.waitFor(`.modal-export`, { timeout: 4000 });
  await sleep(250);
}
async function setSelect(selector, value) {
  const out = await d.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return 'NOT_FOUND';
    el.value = ${JSON.stringify(String(value))};
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el.value;
  })()`);
  await sleep(180);
  return out;
}
async function setRange(selector, value) {
  await d.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error('range not found: ' + ${JSON.stringify(selector)});
    el.value = ${JSON.stringify(String(value))};
    el.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(200);
}
async function setColor(value) {
  await d.evaluate(`(() => {
    const el = document.querySelector('input[type="color"][data-edit="color"]');
    if (!el) throw new Error('color input not found');
    el.value = ${JSON.stringify(value)};
    el.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(200);
}
async function waitSaved() {
  await d.waitForFunction(`document.querySelector('#save-text')?.textContent === '已保存'`, { timeout: 6000, label: 'saved' });
  await sleep(180);
}
async function measureLayout() {
  return d.evaluate(`(() => {
    const R = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
    return {
      rail: R('.rail'), stageWrap: R('.stage-wrap'), stage: R('#stage'), card: R('#card-host'), inspector: R('.inspector'),
      topbar: R('.topbar'), exportBtn: R('#btn-export'), previewBtn: R('#btn-preview'),
      saveTplBtn: R('#btn-save-template'), helpBtn: R('[data-action="open-help"]'),
      docW: document.documentElement.scrollWidth, docH: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight,
    };
  })()`);
}
function checkLayout(m, label) {
  assert(m.rail && m.stageWrap && m.inspector && m.card, `${label}: 关键布局区域缺失`);
  assert(m.rail.r <= m.stageWrap.l + 1, `${label}: 左侧牌组栏与画布重叠 (rail.right=${m.rail.r} > stage.left=${m.stageWrap.l})`);
  assert(m.stageWrap.r <= m.inspector.l + 1, `${label}: 画布与右侧面板重叠 (stage.right=${m.stageWrap.r} > inspector.left=${m.inspector.l})`);
  assert(m.card.l >= m.stage.l - 1 && m.card.r <= m.stage.r + 1, `${label}: 卡面水平方向未完整落在画布内 (card ${m.card.l}-${m.card.r}, stage ${m.stage.l}-${m.stage.r})`);
  assert(m.card.t >= m.stage.t - 1 && m.card.b <= m.stage.b + 1, `${label}: 卡面垂直方向未完整落在画布内 (card ${m.card.t}-${m.card.b}, stage ${m.stage.t}-${m.stage.b})`);
  assert(m.inspector.r <= m.iw + 1 && m.inspector.l >= 0, `${label}: 右侧面板超出视口 (${m.inspector.l}-${m.inspector.r} / ${m.iw})`);
  assert(m.exportBtn && m.exportBtn.r <= m.iw, `${label}: 导出按钮超出视口`);
  assert(m.previewBtn && m.previewBtn.r <= m.iw, `${label}: 预览按钮超出视口`);
  assert(m.saveTplBtn && m.saveTplBtn.l >= 0 && m.saveTplBtn.r <= m.iw, `${label}: 存为模板按钮超出视口 (${JSON.stringify(m.saveTplBtn)})`);
  assert(m.saveTplBtn.r <= m.previewBtn.l + 1, `${label}: 存为模板按钮与预览按钮重叠 (save.right=${m.saveTplBtn.r} > preview.left=${m.previewBtn.l})`);
  assert(m.previewBtn.r <= m.exportBtn.l + 1, `${label}: 预览按钮与导出按钮重叠`);
  assert(m.helpBtn && m.helpBtn.r <= m.saveTplBtn.l + 1, `${label}: 帮助按钮与存为模板按钮重叠`);
  assert(m.docW <= m.iw + 1, `${label}: 页面横向溢出 (${m.docW} > ${m.iw})`);
  assert(m.docH <= m.ih + 1, `${label}: 页面纵向溢出 (${m.docH} > ${m.ih})`);
}
async function copyToExports(srcFile, destName) {
  await mkdir(EXPORTS_DIR, { recursive: true });
  const dest = path.join(EXPORTS_DIR, destName);
  await cp(srcFile, dest);
  return dest;
}
let sharpMod = null;
try {
  sharpMod = (await import('file:///C:/Users/Administrator/AppData/Roaming/npm/node_modules/@deepseek-ai/dsh/node_modules/sharp/dist/index.mjs')).default;
} catch {
  sharpMod = null;
}
async function pngInfo(file) {
  const buf = await readFile(file);
  const sig = buf.subarray(0, 8).toString('hex');
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  let stdev = null;
  if (sharpMod) {
    try {
      const stats = await sharpMod(file).stats();
      stdev = Math.max(...stats.channels.map((c) => c.stdev));
    } catch {
      /* ignore */
    }
  }
  return { sig, w, h, size: buf.length, stdev };
}
async function listTargets() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  return (await res.json()).filter((t) => t.type === 'page');
}
async function waitForTarget(pred, timeout = 6000) {
  const start = Date.now();
  for (;;) {
    const list = await listTargets();
    const hit = list.find(pred);
    if (hit) return hit;
    if (Date.now() - start > timeout) return null;
    await sleep(150);
  }
}
async function waitTargetGone(id, timeout = 5000) {
  const start = Date.now();
  for (;;) {
    const list = await listTargets();
    if (!list.some((t) => t.id === id)) return true;
    if (Date.now() - start > timeout) return false;
    await sleep(150);
  }
}

// ===========================================================================
async function main() {
  await mkdir(SHOTS_DIR, { recursive: true });
  await mkdir(EXPORTS_DIR, { recursive: true });
  await mkdir(FIXTURES_DIR, { recursive: true });
  // 清理上一轮导出物中的旧文件
  for (const f of await readdir(EXPORTS_DIR).catch(() => [])) {
    await rm(path.join(EXPORTS_DIR, f), { recursive: true, force: true }).catch(() => {});
  }
  d = await createDriver({ remotePort: PORT, isolated: true, width: 1440, height: 900, deviceScaleFactor: 1 });
  await d.clearDownloads();
  await d.goto(APP_URL, { settle: 500 });
  await waitReady();

  // ---------------------------------------------------------------- 1. 首屏
  section('1. 首屏 / 示例牌组 / 双分辨率布局');
  await test('T01', '首屏无 console error / 404，8 张示例卡与工作台三栏就绪', async () => {
    const info = await d.evaluate(`(() => {
      const rows = [...document.querySelectorAll('.card-row')];
      return {
        title: document.title,
        ids: rows.map((r) => r.dataset.cardId),
        titles: rows.map((r) => r.querySelector('.card-row-title')?.textContent),
        rowCount: rows.length,
        active: document.querySelector('.card-row.is-active')?.dataset.cardId,
        svgs: document.querySelectorAll('svg[data-layout]').length,
        boot: !!document.querySelector('.boot-screen'),
        saveText: document.querySelector('#save-text')?.textContent,
        railCount: document.querySelector('#rail-count')?.textContent,
        appShell: !!document.querySelector('.app-shell'),
        bodyHead: document.body.innerText.slice(0, 120).replace(/\\n+/g, ' | '),
      };
    })()`);
    eq(info.ids, EXPECTED_IDS, '示例卡 id 顺序');
    eq(info.rowCount, 8, '牌组卡片数量');
    assert(info.svgs >= 9, `svg[data-layout] 数量 ${info.svgs} < 9（8 缩略图 + 画布）`);
    eq(info.active, 'c-astral', '默认选中卡');
    assert(!info.boot, '启动占位屏仍存在');
    assert(info.appShell, '未挂载 app-shell');
    has(info.title, '牌匠', 'document.title');
    eq(info.railCount, '8 张', '牌组计数');
    eq(info.saveText, '已保存', '首屏保存状态');
    await d.screenshot('qa-home-1440.png');
    await d.screenshot('qa-home-1440-full.png', { fullPage: true });
  });

  await test('T02', '8 张示例卡标题全部渲染；左栏标题与右下角复制/删除按钮不重叠', async () => {
    const titles = await d.evaluate(`[...document.querySelectorAll('.card-row-title')].map((e) => e.textContent)`);
    eq(titles, EXPECTED_TITLES, '8 张卡标题');
    for (const t of EXPECTED_TITLES) has(titles.join('|'), t, '卡牌列表');
    // 左栏行布局：复制/删除按钮应在行内、且不压住标题
    const rows = await d.evaluate(`[...document.querySelectorAll('.card-row')].map((row) => {
      const rr = row.getBoundingClientRect();
      const t = row.querySelector('.card-row-title')?.getBoundingClientRect();
      const a = row.querySelector('.card-row-actions')?.getBoundingClientRect();
      if (!t || !a) return { ok: false };
      const inside = a.left >= rr.left - 1 && a.right <= rr.right + 1 && a.top >= rr.top - 1 && a.bottom <= rr.bottom + 1;
      const overlap = !(a.right <= t.left || a.left >= t.right || a.bottom <= t.top || a.top >= t.bottom);
      return { ok: inside && !overlap, inside, overlap, titleRight: Math.round(t.right), actionsLeft: Math.round(a.left), rowRight: Math.round(rr.right) };
    })`);
    const bad = rows.filter((r) => !r.ok);
    assert(bad.length === 0, `左栏行布局异常（复制/删除按钮溢出或压住标题）: ${JSON.stringify(bad[0] || {})}`);
  });

  await test('T03', '1920×1080 布局无溢出/遮挡 + 首屏截图', async () => {
    await d.setViewport(1920, 1080);
    await sleep(500);
    const m = await measureLayout();
    checkLayout(m, '1920×1080');
    const active = await readActive();
    eq(active.id, 'c-astral', '1920 下当前卡');
    await d.screenshot('qa-home-1920.png');
    await tab('content');
    await sleep(250);
    await d.screenshot('qa-content-1920.png');
    await tab('face');
  });

  await test('T04', '1440×900 三段布局无重叠、画布完整、面板可滚动且控件可达', async () => {
    await d.setViewport(1440, 900);
    await sleep(450);
    const m = await measureLayout();
    checkLayout(m, '1440×900');
    await tab('content');
    await d.waitFor('#sec-custom', { timeout: 5000 });
    await sleep(250);
    const scroll = await d.evaluate(`(() => {
      const body = document.querySelector('#inspector-body');
      const list = document.querySelector('#card-list');
      body.scrollTop = body.scrollHeight;
      list.scrollTop = list.scrollHeight;
      const target = document.querySelector('#sec-custom');
      const tr = target.getBoundingClientRect();
      const br = body.getBoundingClientRect();
      const lastRow = document.querySelector('.card-row:last-child').getBoundingClientRect();
      const lr = list.getBoundingClientRect();
      return {
        bodyScrollable: body.scrollHeight > body.clientHeight + 4,
        bodyScrollTop: body.scrollTop,
        targetVisible: tr.top < br.bottom - 2 && tr.bottom > br.top + 2,
        listScrollable: list.scrollHeight > list.clientHeight + 4,
        lastRowVisible: lastRow.top < lr.bottom && lastRow.bottom > lr.top,
        tabsVisible: (() => { const t = document.querySelector('.inspector-tabs').getBoundingClientRect(); return t.top >= 0 && t.bottom <= innerHeight; })(),
      };
    })()`);
    assert(scroll.bodyScrollable, 'inspector 内容不可滚动（内容应可滚动到自由文字）');
    assert(scroll.targetVisible, 'inspector 滚动到底后仍看不到「自由文字」区');
    assert(scroll.listScrollable, '左侧卡牌列表不可滚动');
    assert(scroll.lastRowVisible, '左侧列表滚动到底后第 8 张卡不可见');
    assert(scroll.tabsVisible, 'inspector tabs 不在视口内');
    await d.evaluate(`document.querySelector('#inspector-body').scrollTop = 0`);
    await sleep(250);
    await d.screenshot('qa-content-tab-1440.png');
    await d.evaluate(`document.querySelector('#inspector-body').scrollTop = 1e6`);
    await sleep(350);
    await d.screenshot('qa-inspector-bottom-1440.png');
    await d.evaluate(`document.querySelector('#card-list').scrollTop = 0`);
    await d.evaluate(`document.querySelector('#inspector-body').scrollTop = 0`);
    await sleep(200);
  });

  await test('T05', '8 张示例卡全部渲染可切换（逐卡截图）', async () => {
    const expected = { 'c-astral': 'fullart', 'c-ember': 'fullart', 'c-verdant': 'archive', 'c-frost': 'relic', 'c-tide': 'archive', 'c-clockwork': 'fullart', 'c-void': 'fullart', 'c-sakura': 'archive' };
    for (let i = 0; i < EXPECTED_IDS.length; i += 1) {
      const id = EXPECTED_IDS[i];
      await selectCard(id);
      const a = await readActive();
      eq(a.id, id, `切换到 ${id}`);
      const c = await readCanvas();
      assert(c.hasSvg, `${id}: 画布 SVG 缺失`);
      eq(c.layout, expected[id], `${id}: 版式`);
      has(c.title || '', EXPECTED_TITLES[i], `${id}: 画布标题`);
      eq(a.label, EXPECTED_TITLES[i], `${id}: 列表标题`);
      eq(a.thumbLayout, expected[id], `${id}: 缩略图版式`);
      assert(c.html.length > 3000, `${id}: 画布内容过短 (${c.html.length})`);
      await d.screenshot(`qa-card-0${i + 1}-${id.replace('c-', '')}.png`);
    }
    await selectCard('c-astral');
  });

  // ---------------------------------------------------------------- 2. 内容编辑
  section('2. 内容 tab：标题/类型/数值/风味/特性/能力/自由文字');
  await test('T06', '初始卡字段与参考数据一致（c-astral）', async () => {
    await tab('content');
    const f = await readFields();
    eq(f.title, '星穹织梦者', '标题');
    eq(f.typeLine, '英雄 · 星界', '类型行');
    eq(f.rarity, 'legendary', '稀有度');
    eq(f.cost, '4', '费用');
    eq(f.attack, '5', '攻击');
    eq(f.health, '7', '生命');
    eq(f.flavor, '她以群星为线，缝合每一个尚未发生的夜晚。', '风味');
    eq(f.collection, '星陨纪元 · 星穹篇', '系列');
    eq(f.footer, 'MYRIA · 001/120 · 绘：砚青', '页脚');
    eq(f.traits, ['星界', '预言', '织梦'], '特性');
    eq(f.abilities, ['星轨引线', '未竟之夜'], '能力名');
    const c = await readCanvas();
    eq(c.layout, 'fullart', '画布版式');
    has(c.stats || '', '5', '画布攻击');
    has(c.stats || '', '7', '画布生命');
    assert(c.abilities.includes('星轨引线') && c.abilities.includes('未竟之夜'), '画布能力区文本缺失');
    const row = await readActive();
    assert(!row.thumbText.includes('undefined'), '缩略图含 undefined');
  });

  await test('T07', '切换卡牌 c-ember 并编辑标题 → 画布/列表/缩略图/顶栏同步', async () => {
    await selectCard('c-ember');
    await tab('content');
    eq((await readFields()).title, '焚誓者', 'c-ember 初始标题');
    const thumbBefore = await d.evaluate(`document.querySelector('.card-row.is-active .card-thumb').innerHTML`);
    await d.type('#edit-title', TITLE_EDIT);
    await sleep(350);
    const c = await readCanvas();
    has(c.title || '', TITLE_EDIT, '画布标题');
    const a = await readActive();
    eq(a.label, TITLE_EDIT, '列表标题');
    has(a.docCard, TITLE_EDIT, '顶栏当前卡');
    has(a.thumbText, TITLE_EDIT.replace(/\s+/g, ''), '缩略图标题');
    const thumbAfter = await d.evaluate(`document.querySelector('.card-row.is-active .card-thumb').innerHTML`);
    assert(thumbAfter !== thumbBefore, '缩略图未随标题更新（innerHTML 未变化）');
    eq((await readFields()).title, TITLE_EDIT, '输入框标题');
    await d.screenshot('qa-edit-title.png');
  });

  await test('T08', '编辑类型行 → 画布与列表同步', async () => {
    const v = '随从 · 赤烬 · 誓约';
    await d.type('#edit-typeLine', v);
    await sleep(350);
    const c = await readCanvas();
    has(c.typeLine || '', v, '画布类型行');
    eq((await readActive()).type, v, '列表类型行');
    eq((await readFields()).typeLine, v, '输入框类型行');
  });

  await test('T09', '编辑费用/攻击/生命 → 画布同步；清空费用隐藏徽章后可恢复', async () => {
    const thumb0 = await d.evaluate(`document.querySelector('.card-row.is-active .card-thumb').innerHTML`);
    await d.type('#edit-cost', '6');
    await d.type('#edit-attack', '8');
    await d.type('#edit-health', '9');
    await sleep(400);
    let c = await readCanvas();
    has(c.cost || '', '6', '画布费用');
    has(c.stats || '', '8', '画布攻击');
    has(c.stats || '', '9', '画布生命');
    eq([(await readFields()).cost, (await readFields()).attack, (await readFields()).health], ['6', '8', '9'], '输入框数值');
    const thumb1 = await d.evaluate(`document.querySelector('.card-row.is-active .card-thumb').innerHTML`);
    assert(thumb1 !== thumb0, '缩略图未随数值更新');
    // 清空费用
    await d.type('#edit-cost', '');
    await sleep(400);
    c = await readCanvas();
    eq(c.cost, null, '清空费用后画布应隐藏费用徽章');
    const thumb2 = await d.evaluate(`document.querySelector('.card-row.is-active .card-thumb').innerHTML`);
    assert(thumb2 !== thumb1, '清空费用后缩略图未更新');
    // 恢复
    await d.type('#edit-cost', '4');
    await sleep(350);
    c = await readCanvas();
    has(c.cost || '', '4', '恢复后的画布费用');
  });

  await test('T10', '编辑风味文字 → 画布/缩略图/字数计数同步', async () => {
    const flavor = '星线缝夜，灯火不熄。';
    await d.type('#edit-flavor', flavor);
    await sleep(400);
    const c = await readCanvas();
    has(c.flavor || '', flavor, '画布风味');
    const f = await readFields();
    eq(f.flavor, flavor, '风味输入框');
    eq(f.flavorCount, `${[...flavor].length}/80`, '风味字数计数');
    const thumbText = (await readActive()).thumbText;
    has(thumbText, flavor.replace(/\s+/g, ''), '缩略图风味');
  });

  await test('T11', '特性：回车添加、重复拦截、焦点回输入框', async () => {
    const before = (await readFields()).traits;
    eq(before.length, 3, '初始特性数量');
    await d.type('#trait-input', '赤烬');
    await d.press('Enter');
    await sleep(350);
    await waitToast('已经在卡面上了');
    eq((await readFields()).traits, before, '重复特性不应加入');
    await d.type('#trait-input', '长夜');
    await d.press('Enter');
    await sleep(450);
    const f = await readFields();
    eq(f.traits, ['赤烬', '王庭', '誓约', '长夜'], '回车添加后特性');
    has((await readCanvas()).traits || '', '长夜', '画布特性');
    eq(await d.evaluate(`document.activeElement?.id`), 'trait-input', '添加后焦点');
    has(await d.evaluate(`document.querySelector('#sec-traits .sec-note')?.textContent`), '4 / 5', '特性计数');
  });

  await test('T12', '特性：按钮添加至 5 个上限、删除、Ctrl+Z/Ctrl+Shift+Z 撤销重做', async () => {
    await d.type('#trait-input', '星辉');
    await d.click('[data-action="add-trait"]');
    await sleep(500);
    let f = await readFields();
    eq(f.traits.length, 5, '按钮添加后特性数');
    has(f.traits.join('|'), '星辉', '新特性');
    const dis = await d.evaluate(`({ input: document.querySelector('#trait-input').disabled, btn: document.querySelector('[data-action="add-trait"]').disabled, suggest: !!document.querySelector('.suggest-row'), canvas: document.querySelector('#card-host [data-layer="traits"]')?.textContent })`);
    assert(dis.input && dis.btn, '达到 5 个特性后输入框/按钮未禁用');
    assert(!dis.suggest, '达到上限后仍显示灵感词条');
    has(dis.canvas || '', '星辉', '画布特性（第 5 个）');
    await d.screenshot('qa-traits-5.png');
    // 删除第 5 个
    await d.click('[data-action="remove-trait"][data-index="4"]');
    await sleep(450);
    f = await readFields();
    eq(f.traits, ['赤烬', '王庭', '誓约', '长夜'], '删除后特性');
    assert(!(await readCanvas()).traits.includes('星辉'), '删除后画布仍含星辉');
    // 撤销 → 恢复 5 个
    await d.press('Control+z');
    await sleep(500);
    f = await readFields();
    eq(f.traits.length, 5, '撤销删除后特性数');
    has(f.traits.join('|'), '星辉', '撤销恢复星辉');
    // 重做 → 回到 4 个
    await d.press('Control+Shift+z');
    await sleep(500);
    f = await readFields();
    eq(f.traits, ['赤烬', '王庭', '誓约', '长夜'], '重做删除后特性');
  });

  await test('T13', '能力：添加、编辑名称/描述并同步画布', async () => {
    await tab('content');
    const before = (await readFields()).abilities;
    eq(before.length, 2, '初始能力数');
    eq(before, ['焚誓', '余烬不熄'], 'c-ember 初始能力');
    await d.click('[data-action="add-ability"]');
    await sleep(650);
    let f = await readFields();
    eq(f.abilities, ['焚誓', '余烬不熄', '新能力'], '添加能力后列表');
    eq(await d.evaluate(`document.querySelectorAll('.ability-card').length`), 3, '能力卡片数');
    await d.type('[data-ability-index="2"][data-edit="name"]', '星海回响');
    await sleep(300);
    const text = '每当一张牌被置于星图，抽一张牌，然后你回复1点生命。';
    await d.type('#ab-text-2', text);
    await sleep(400);
    f = await readFields();
    eq(f.abilities[2], '星海回响', '新能力名称');
    eq(f.abilityTexts[2], text, '新能力描述');
    const c = await readCanvas();
    has(c.abilities || '', '星海回响', '画布能力名');
    has(c.abilities || '', '抽一张牌', '画布能力描述');
  });

  await test('T14', '能力图标选择器：24 图标、Esc 关闭、选择生效', async () => {
    await tab('content');
    const before = await d.evaluate(`document.querySelector('[data-action="open-icon-picker"][data-index="2"]')?.getAttribute('aria-label')`);
    const canvasBefore = await d.evaluate(`document.querySelector('#card-host [data-layer="abilities"]')?.innerHTML`);
    await d.click('[data-action="open-icon-picker"][data-index="2"]');
    await d.waitFor('.icon-popover', { timeout: 3000 });
    await sleep(250);
    const pop = await d.evaluate(`(() => {
      const p = document.querySelector('.icon-popover'); const r = p.getBoundingClientRect();
      return { count: p.querySelectorAll('[data-pick-icon]').length, l: r.left, t: r.top, r: r.right, b: r.bottom, iw: innerWidth, ih: innerHeight };
    })()`);
    eq(pop.count, 24, '图标选择器图标数量');
    assert(pop.l >= 0 && pop.t >= 0 && pop.r <= pop.iw + 1 && pop.b <= pop.ih + 1, `图标选择器超出视口: ${JSON.stringify(pop)}`);
    await d.screenshot('qa-icon-picker.png');
    await d.press('Escape');
    await sleep(300);
    eq(await d.evaluate(`!!document.querySelector('.icon-popover')`), false, 'Esc 后图标选择器未关闭');
    eq(await d.evaluate(`document.querySelector('#modal-root')?.children.length`), 0, 'Esc 关闭图标选择器时误开/误关 modal');
    // 重新打开并选择烈焰
    await d.click('[data-action="open-icon-picker"][data-index="2"]');
    await d.waitFor('.icon-popover', { timeout: 3000 });
    await sleep(200);
    await d.click('[data-pick-icon="flame"]');
    await sleep(450);
    eq(await d.evaluate(`!!document.querySelector('.icon-popover')`), false, '选择后图标选择器未关闭');
    const after = await d.evaluate(`document.querySelector('[data-action="open-icon-picker"][data-index="2"]')?.getAttribute('aria-label')`);
    eq(after, '更换能力图标：烈焰', '图标按钮 aria-label');
    assert(after !== before, '图标更换后 aria-label 未变化');
    const canvasAfter = await d.evaluate(`document.querySelector('#card-host [data-layer="abilities"]')?.innerHTML`);
    assert(canvasAfter !== canvasBefore, '图标更换后画布能力区未更新');
  });

  await test('T15', '能力：上移/下移、删除、撤销恢复、画布顺序同步', async () => {
    await tab('content');
    await d.click('[data-action="move-ability"][data-index="2"][data-dir="-1"]');
    await sleep(500);
    let f = await readFields();
    eq(f.abilities, ['焚誓', '星海回响', '余烬不熄'], '上移后能力顺序');
    const c = await readCanvas();
    assert(c.abilities.indexOf('星海回响') < c.abilities.indexOf('余烬不熄'), '画布能力顺序未随上移更新');
    const dis = await d.evaluate(`({ firstUp: document.querySelector('[data-action="move-ability"][data-index="0"][data-dir="-1"]')?.disabled, lastDown: document.querySelector('[data-action="move-ability"][data-index="2"][data-dir="1"]')?.disabled })`);
    assert(dis.firstUp && dis.lastDown, '上移/下移禁用态不正确');
    await d.click('[data-action="move-ability"][data-index="1"][data-dir="1"]');
    await sleep(500);
    eq((await readFields()).abilities, ['焚誓', '余烬不熄', '星海回响'], '下移后能力顺序');
    // 删除
    await d.click('[data-action="remove-ability"][data-index="2"]');
    await sleep(500);
    f = await readFields();
    eq(f.abilities, ['焚誓', '余烬不熄'], '删除能力后');
    assert(!((await readCanvas()).abilities || '').includes('星海回响'), '删除后画布仍有该能力');
    // 撤销恢复
    await d.press('Control+z');
    await sleep(600);
    f = await readFields();
    eq(f.abilities, ['焚誓', '余烬不熄', '星海回响'], '撤销删除能力后');
    await d.screenshot('qa-abilities-3.png');
  });

  let customId = null;
  await test('T16', '自由文字：添加、自动滚到编辑区、输入内容、画布/编辑框同步', async () => {
    await tab('content');
    await d.click('[data-action="add-custom-text"]');
    await sleep(800);
    const added = await d.evaluate(`(() => {
      const ed = document.querySelector('#custom-editor');
      const body = document.querySelector('#inspector-body');
      const er = ed?.getBoundingClientRect(); const br = body?.getBoundingClientRect();
      return { id: ed?.getAttribute('data-custom-editor'), editorVisible: !!er && er.top < br.bottom && er.bottom > br.top, scrollTop: body?.scrollTop, text: document.querySelector('#custom-text')?.value, focus: document.activeElement?.id };
    })()`);
    customId = added.id;
    assert(customId, '未生成自由文字 id');
    assert(added.editorVisible, '添加自由文字后编辑区未滚动到可见位置');
    eq(added.focus, 'custom-text', '添加后焦点未落在文字输入框');
    eq(added.text, '在此输入文字', '默认文字');
    await d.type('#custom-text', '限定版');
    await sleep(400);
    const c = await readCanvas();
    has(c.html, '限定版', '画布自由文字');
    eq(await d.evaluate(`document.querySelector('[data-custom-count]')?.textContent`), '3/80', '自由文字字数');
    eq(await d.evaluate(`document.querySelector('.custom-row.is-active .custom-row-label')?.textContent`), '限定版', '自由文字行标签实时更新');
    await d.screenshot('qa-custom-added.png');
  });

  await test('T17', '自由文字：画布拖拽移动 → x/y 输入框与画布位置同步', async () => {
    const before = await d.evaluate(`({ x: Number(document.querySelector('#custom-x')?.value), y: Number(document.querySelector('#custom-y')?.value) })`);
    await d.drag(`#card-host [data-layer="custom:${customId}"]`, { dx: 80, dy: 40 });
    await sleep(450);
    const after = await d.evaluate(`({ x: Number(document.querySelector('#custom-x')?.value), y: Number(document.querySelector('#custom-y')?.value) })`);
    assert(after.x > before.x + 30, `自由文字拖拽后 x 未按预期变化：${before.x} → ${after.x}`);
    assert(after.y > before.y + 10, `自由文字拖拽后 y 未按预期变化：${before.y} → ${after.y}`);
    has(await readCanvas().then((c) => c.html), '限定版', '拖拽后画布自由文字');
    await d.screenshot('qa-custom-dragged.png');
  });

  await test('T18', '自由文字：拖右下角手柄调宽 → width 输入框同步', async () => {
    const before = Number(await d.evaluate(`document.querySelector('#custom-width')?.value`));
    await d.drag(`#card-host [data-resize-custom="${customId}"]`, { dx: 70, dy: 0 });
    await sleep(450);
    const after = Number(await d.evaluate(`document.querySelector('#custom-width')?.value`));
    assert(after >= before + 20, `拖拽手柄后宽度未按预期增加：${before} → ${after}`);
    assert(await d.evaluate(`!!document.querySelector('#custom-editor')`), '调宽后自由文字编辑区丢失');
  });

  await test('T19', '自由文字：字体/字重/字号/颜色/对齐/斜体 → 画布 SVG 属性与列表 meta 同步', async () => {
    await tab('content');
    // 确保已选中自定义文字（T18 后仍选中）
    await setSelect('#custom-font', 'sans');
    await setSelect('#custom-weight', '800');
    await d.type('#custom-size', '30');
    await sleep(300);
    await setColor('#ffcc00');
    await d.click('[data-action="set-custom-align"][data-value="right"]');
    await sleep(300);
    await d.click('[data-action="toggle-custom-italic"]');
    await sleep(400);
    const st = await d.evaluate(`(() => {
      const g = document.querySelector('#card-host [data-layer="custom:${customId}"]');
      const t = g?.querySelector('text');
      const alignBtn = document.querySelector('[data-action="set-custom-align"][data-value="right"]');
      return {
        font: t?.getAttribute('font-family'), size: t?.getAttribute('font-size'), weight: t?.getAttribute('font-weight'),
        style: t?.getAttribute('font-style'), fill: t?.getAttribute('fill'), anchor: t?.getAttribute('text-anchor'),
        alignActive: alignBtn?.classList.contains('is-active'), italicPressed: document.querySelector('[data-action="toggle-custom-italic"]')?.getAttribute('aria-pressed'),
        fontSel: document.querySelector('#custom-font')?.value, weightSel: document.querySelector('#custom-weight')?.value,
        sizeVal: document.querySelector('#custom-size')?.value, colorSpan: document.querySelector('.color-field span')?.textContent,
      };
    })()`);
    has(st.font || '', 'Noto Sans SC', '画布字体');
    eq(st.size, '30', '画布字号');
    eq(st.weight, '800', '画布字重');
    eq(st.style, 'italic', '画布斜体');
    eq((st.fill || '').toLowerCase(), '#ffcc00', '画布颜色');
    eq(st.anchor, 'end', '右对齐 text-anchor');
    assert(st.alignActive, '右对齐按钮未激活');
    eq(st.italicPressed, 'true', '斜体按钮 aria-pressed');
    eq(st.fontSel, 'sans', '字体下拉');
    eq(st.weightSel, '800', '字重下拉');
    eq(st.sizeVal, '30', '字号输入框');
    has(st.colorSpan || '', '#ffcc00', '颜色文本');
    eq(await d.evaluate(`document.querySelector('.custom-row.is-active .custom-row-meta')?.textContent`), '30px', '自由文字行 meta 字号实时更新');
    await d.screenshot('qa-custom-styled.png');
  });

  await test('T20', '自由文字：方向键/Shift 微移、Delete 删除、撤销、按钮删除、再撤销、Esc 取消选中', async () => {
    // 点击画布上的自定义文字选中并让焦点离开输入框
    await d.click(`#card-host [data-layer="custom:${customId}"]`);
    await sleep(500);
    assert(await d.evaluate(`!!document.querySelector('#custom-editor')`), '点击画布后未选中自由文字');
    const p0 = await d.evaluate(`({ x: Number(document.querySelector('#custom-x').value), y: Number(document.querySelector('#custom-y').value) })`);
    await d.press('ArrowRight');
    await d.press('ArrowRight');
    await d.press('ArrowDown');
    await sleep(350);
    let p1 = await d.evaluate(`({ x: Number(document.querySelector('#custom-x').value), y: Number(document.querySelector('#custom-y').value) })`);
    eq([p1.x, p1.y], [p0.x + 2, p0.y + 1], '方向键微移 (+2,+1)');
    await d.press('Shift+ArrowRight');
    await sleep(300);
    p1 = await d.evaluate(`({ x: Number(document.querySelector('#custom-x').value), y: Number(document.querySelector('#custom-y').value) })`);
    eq(p1.x, p0.x + 12, 'Shift+方向键微移 (+10)');
    // Delete 删除
    await d.press('Delete');
    await sleep(500);
    eq(await d.evaluate(`!!document.querySelector('#card-host [data-layer="custom:${customId}"]')`), false, 'Delete 后画布自由文字仍存在');
    eq(await d.evaluate(`document.querySelectorAll('.custom-row').length`), 0, 'Delete 后文字列表未清空');
    // 撤销恢复
    await d.press('Control+z');
    await sleep(600);
    eq(await d.evaluate(`!!document.querySelector('#card-host [data-layer="custom:${customId}"]')`), true, '撤销后自由文字未恢复');
    eq(await d.evaluate(`document.querySelectorAll('.custom-row').length`), 1, '撤销后文字列表数量');
    // 选中后点删除按钮
    await d.click(`.custom-row[data-id="${customId}"]`);
    await sleep(500);
    has(await d.evaluate(`document.querySelector('#custom-editor')?.getAttribute('data-custom-editor') || ''`), customId, '列表选中后编辑器');
    await d.click('[data-action="remove-custom"]');
    await sleep(500);
    eq(await d.evaluate(`!!document.querySelector('#card-host [data-layer="custom:${customId}"]')`), false, '按钮删除后仍有自由文字');
    // 再撤销
    await d.press('Control+z');
    await sleep(600);
    eq(await d.evaluate(`!!document.querySelector('#card-host [data-layer="custom:${customId}"]')`), true, '再次撤销后自由文字未恢复');
    // Esc 取消选中
    await d.click(`.custom-row[data-id="${customId}"]`);
    await sleep(450);
    assert(await d.evaluate(`!!document.querySelector('#custom-editor')`), '选中文字块后编辑器未出现');
    await d.press('Escape');
    await sleep(400);
    eq(await d.evaluate(`!!document.querySelector('#custom-editor')`), false, 'Esc 后不应继续选中自定义文字');
    assert(await d.evaluate(`!!document.querySelector('#card-host [data-layer="custom:${customId}"]')`), 'Esc 取消选中不应删除自由文字');
    // 重新选中，保持选中态供后续截图/状态
    await d.click(`#card-host [data-layer="custom:${customId}"]`);
    await sleep(450);
    assert(await d.evaluate(`!!document.querySelector('#custom-editor')`), '重新点击画布未选中自定义文字');
    await d.screenshot('qa-custom-final.png');
  });

  await test('T21', '图层 tab：图层列表、点击定位标题、眼睛隐藏/显示风味', async () => {
    await tab('layers');
    await sleep(300);
    const info = await d.evaluate(`({
      rows: document.querySelectorAll('.layer-row').length,
      customRows: document.querySelectorAll('.layer-row.is-custom').length,
      labels: [...document.querySelectorAll('.layer-label')].map((e) => e.textContent),
      hiddenNote: document.querySelector('.layer-group-label')?.textContent || '',
    })`);
    assert(info.rows >= 10, `图层行数过少: ${info.rows}`);
    eq(info.customRows, 1, '图层中自由文字行数');
    has(info.labels.join('|'), '限定版', '自由文字图层标签');
    has(info.labels.join('|'), '标题', '内置图层标签');
    await d.screenshot('qa-layers-tab-1440.png');
    // 点击标题图层 → 内容 tab + 聚焦标题输入框
    await d.click('[data-action="open-layer"][data-layer-id="title"]');
    await sleep(600);
    eq(await d.evaluate(`document.querySelector('.insp-tab.is-active')?.dataset.tab`), 'content', '点击标题图层后 tab');
    eq(await d.evaluate(`document.activeElement?.id`), 'edit-title', '点击标题图层后焦点');
    // 回图层，隐藏风味
    await tab('layers');
    await d.click('[data-action="toggle-layer"][data-layer-id="flavor"]');
    await sleep(450);
    eq(await d.evaluate(`!!document.querySelector('#card-host [data-layer="flavor"]')`), false, '隐藏后画布仍有风味文字');
    eq(await d.evaluate(`document.querySelector('[data-action="toggle-layer"][data-layer-id="flavor"]')?.getAttribute('aria-pressed')`), 'false', '风味图层眼睛 aria-pressed');
    await d.click('[data-action="toggle-layer"][data-layer-id="flavor"]');
    await sleep(450);
    eq(await d.evaluate(`!!document.querySelector('#card-host [data-layer="flavor"]')`), true, '重新显示后画布无风味文字');
  });

  // ---------------------------------------------------------------- 3. 卡面编辑
  section('3. 卡面 tab：主题/版式/卡图/纹样/缩放/拖拽/上传');
  await test('T22', '主题：5 个主题逐一切换，画布/当前态/顶栏 chips 同步', async () => {
    await tab('face');
    const themes = [
      ['midnight', '星夜'],
      ['ember', '赤烬'],
      ['verdant', '苍森'],
      ['frost', '霜境'],
      ['ivory', '古籍'],
    ];
    for (const [id, name] of themes) {
      await d.click(`[data-action="set-theme"][data-value="${id}"]`);
      await sleep(350);
      eq(await d.evaluate(`document.querySelector('.theme-tile.is-active')?.dataset.value`), id, `主题激活态 (${id})`);
      has(await readChips(), `${name}主题`, `顶栏主题 chip (${id})`);
      const c = await readCanvas();
      assert(c.hasSvg, `主题 ${id} 下画布 SVG 丢失`);
    }
    await d.screenshot('qa-theme-ivory.png');
    // 回到星夜
    await d.click('[data-action="set-theme"][data-value="midnight"]');
    await sleep(400);
    eq(await d.evaluate(`document.querySelector('.theme-tile.is-active')?.dataset.value`), 'midnight', '切回星夜');
  });

  await test('T23', '版式：满幅→典藏→圆章→满幅，画框形状切换，画布/缩略图同步', async () => {
    await tab('face');
    await d.click('[data-action="set-layout"][data-value="archive"]');
    await sleep(550);
    let c = await readCanvas();
    eq(c.layout, 'archive', '画布版式 archive');
    eq(await d.evaluate(`document.querySelector('.layout-tile.is-active')?.dataset.value`), 'archive', '版式激活态');
    eq((await readActive()).thumbLayout, 'archive', '缩略图版式 archive');
    has(await readChips(), '典藏版式', '顶栏版式 chip');
    eq(await d.evaluate(`document.querySelectorAll('[data-action="set-shape"]').length`), 3, '典藏版式画框形状选项');
    await d.screenshot('qa-layout-archive.png');
    await d.click('[data-action="set-shape"][data-value="circle"]');
    await sleep(450);
    eq(await d.evaluate(`document.querySelector('[data-action="set-shape"].is-active')?.dataset.value`), 'circle', '画框形状激活态');
    c = await readCanvas();
    assert(c.layout === 'archive', '切形状后版式不应改变');
    await d.screenshot('qa-layout-archive-circle.png');
    await d.click('[data-action="set-layout"][data-value="relic"]');
    await sleep(550);
    c = await readCanvas();
    eq(c.layout, 'relic', '画布版式 relic');
    eq((await readActive()).thumbLayout, 'relic', '缩略图版式 relic');
    eq(await d.evaluate(`document.querySelectorAll('[data-action="set-shape"]').length`), 0, '圆章版式不应出现形状分段按钮');
    await d.screenshot('qa-layout-relic.png');
    await d.click('[data-action="set-layout"][data-value="fullart"]');
    await sleep(550);
    c = await readCanvas();
    eq(c.layout, 'fullart', '画布回到 fullart');
    eq((await readActive()).thumbLayout, 'fullart', '缩略图回到 fullart');
  });

  await test('T24', '卡图：8 张内置卡图切换（frost/sakura/ember），画布/缩略图/chips 同步', async () => {
    await tab('face');
    for (const [id, name] of [['frost', '霜境孤塔'], ['sakura', '绯樱秘境'], ['ember', '赤烬王座']]) {
      await d.click(`[data-action="set-art"][data-value="${id}"]`);
      await sleep(500);
      eq(await d.evaluate(`document.querySelector('.art-tile.is-active')?.dataset.value`), id, `卡图激活态 (${id})`);
      has(await readChips(), name, `顶栏卡图 chip (${id})`);
      const html = await d.evaluate(`document.querySelector('#card-host').innerHTML`);
      has(html, `a-${id}-`, `画布内联卡图 defs 前缀 (${id})`);
      const thumb = await d.evaluate(`document.querySelector('.card-row.is-active .card-thumb').innerHTML`);
      has(thumb, `a-${id}-`, `缩略图卡图 (${id})`);
      if (id === 'sakura') await d.screenshot('qa-art-sakura.png');
    }
  });

  await test('T25', '纹样：切换 waves/none/stars，浓度滑杆，画布 pattern defs 同步', async () => {
    await tab('face');
    await d.click('[data-action="set-pattern"][data-value="waves"]');
    await sleep(450);
    eq(await d.evaluate(`document.querySelector('.pattern-tile.is-active')?.dataset.value`), 'waves', '纹样激活态 waves');
    has(await d.evaluate(`document.querySelector('#card-host').innerHTML`), 'main-pat', '画布纹样 defs');
    await d.click('[data-action="set-pattern"][data-value="none"]');
    await sleep(450);
    eq(await d.evaluate(`document.querySelector('.pattern-tile.is-active')?.dataset.value`), 'none', '纹样激活态 none');
    assert(!(await readCanvas()).html.includes('main-pat'), '无纹样时画布仍含纹样 defs');
    eq(await d.evaluate(`document.querySelector('input[data-edit="patternOpacity"]')?.disabled`), true, '无纹样时浓度滑杆应禁用');
    await d.click('[data-action="set-pattern"][data-value="stars"]');
    await sleep(450);
    eq(await d.evaluate(`document.querySelector('.pattern-tile.is-active')?.dataset.value`), 'stars', '纹样激活态 stars');
    eq(await d.evaluate(`document.querySelector('input[data-edit="patternOpacity"]')?.disabled`), false, '有纹样时浓度滑杆应启用');
    await setRange('input[data-edit="patternOpacity"]', 0.4);
    await sleep(400);
    const op = await d.evaluate(`({ val: document.querySelector('input[data-edit="patternOpacity"]')?.value, label: document.querySelector('input[data-edit="patternOpacity"]')?.closest('.slider-field')?.querySelector('.range-val')?.textContent, html: document.querySelector('#card-host').innerHTML })`);
    eq(op.val, '0.4', '纹样浓度值');
    has(op.label || '', '40%', '纹样浓度标签');
    has(op.html, 'main-pat', '纹样 defs');
    has(op.html, 'opacity="0.4"', '纹样浓度写入画布');
  });

  await test('T26', '卡图缩放：滚轮在卡面上放大/缩小、焦点滑杆启用、重置', async () => {
    await tab('face');
    // 先把卡图构图重置，确保从 1x 开始
    await d.click('[data-action="reset-art"]');
    await sleep(400);
    eq(await d.evaluate(`document.querySelector('input[data-edit="art.zoom"]')?.value`), '1', '重置后 zoom');
    await d.wheel('#card-host', { deltaY: -120 });
    await sleep(450);
    let st = await d.evaluate(`({ zoom: document.querySelector('input[data-edit="art.zoom"]')?.value, label: document.querySelector('input[data-edit="art.zoom"]')?.closest('.slider-field')?.querySelector('.range-val')?.textContent, xDisabled: document.querySelector('input[data-edit="art.x"]')?.disabled, yDisabled: document.querySelector('input[data-edit="art.y"]')?.disabled })`);
    assert(Number(st.zoom) > 1.03, `滚轮放大未生效: zoom=${st.zoom}`);
    has(st.label || '', '%', '缩放标签');
    eq(st.xDisabled, false, '放大后焦点水平滑杆应启用');
    eq(st.yDisabled, false, '放大后焦点垂直滑杆应启用');
    await d.screenshot('qa-art-zoomed.png');
    // 滚轮缩小回 1
    for (let i = 0; i < 4; i += 1) {
      await d.wheel('#card-host', { deltaY: 120 });
      await sleep(180);
    }
    st = await d.evaluate(`({ zoom: document.querySelector('input[data-edit="art.zoom"]')?.value, xDisabled: document.querySelector('input[data-edit="art.x"]')?.disabled })`);
    eq(st.zoom, '1', '滚轮缩小后 zoom 应回到 1');
    eq(st.xDisabled, true, 'zoom=1 时焦点滑杆应禁用');
  });

  await test('T27', '卡图拖拽：画布拖拽平移（含 1x 自动放大到 1.14）并联动焦点滑杆', async () => {
    await tab('face');
    await d.click('[data-action="reset-art"]');
    await sleep(400);
    // 诊断命中：卡图区域中心点应为 art 层（修复后）
    const hit = await d.evaluate(`(() => {
      const host = document.querySelector('#card-host');
      const r = host.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width * 0.5, r.top + r.height * 0.3);
      return { tag: el?.tagName, layer: el?.closest('[data-layer]')?.getAttribute('data-layer') || null, artDrag: !!el?.closest('[data-art-drag]') };
    })()`);
    await d.drag('#card-host', { dx: 70, dy: 40 });
    await sleep(500);
    const st = await d.evaluate(`({ zoom: Number(document.querySelector('input[data-edit="art.zoom"]')?.value), x: Number(document.querySelector('input[data-edit="art.x"]')?.value), y: Number(document.querySelector('input[data-edit="art.y"]')?.value), label: document.querySelector('input[data-edit="art.zoom"]')?.closest('.slider-field')?.querySelector('.range-val')?.textContent })`);
    assert(st.zoom > 1.0, `1x 下拖拽卡图未自动放大（期望 1.14）：zoom=${st.zoom}，命中=${JSON.stringify(hit)}`);
    assert(Math.abs(st.x) > 0.01 || Math.abs(st.y) > 0.01, `拖拽卡图后焦点 x/y 仍为 0：${JSON.stringify(st)}，命中=${JSON.stringify(hit)}`);
    await d.screenshot('qa-art-dragged.png');
    // 已有缩放时再次拖拽
    const before = { x: st.x, y: st.y };
    await d.drag('#card-host', { dx: -50, dy: -30 });
    await sleep(500);
    const after = await d.evaluate(`({ x: Number(document.querySelector('input[data-edit="art.x"]')?.value), y: Number(document.querySelector('input[data-edit="art.y"]')?.value) })`);
    assert(Math.abs(after.x - before.x) > 0.005 || Math.abs(after.y - before.y) > 0.005, `已有缩放下再次拖拽未改变焦点：${JSON.stringify(before)} → ${JSON.stringify(after)}`);
    await d.click('[data-action="reset-art"]');
    await sleep(350);
    const reset = await d.evaluate(`({ zoom: document.querySelector('input[data-edit="art.zoom"]')?.value, x: document.querySelector('input[data-edit="art.x"]')?.value, y: document.querySelector('input[data-edit="art.y"]')?.value })`);
    eq(reset, { zoom: '1', x: '0', y: '0' }, '重置卡图构图');
    // 纸面版式（archive / relic）：在卡图区域（卡面上半部）真实拖拽也应生效
    for (const layout of ['archive', 'relic']) {
      await d.click(`[data-action="set-layout"][data-value="${layout}"]`);
      await sleep(600);
      await d.click('[data-action="reset-art"]');
      await sleep(450);
      const geo = await d.evaluate(`(() => {
        const host = document.querySelector('#card-host');
        const r = host.getBoundingClientRect();
        const el = document.elementFromPoint(r.left + r.width * 0.5, r.top + r.height * 0.3);
        return { x: r.left, y: r.top, w: r.width, h: r.height, layer: el?.closest('[data-layer]')?.getAttribute('data-layer') || null, artDrag: !!el?.closest('[data-art-drag]') };
      })()`);
      const sx = geo.x + geo.w * 0.5;
      const sy = geo.y + geo.h * 0.3;
      await d.mouseMove(sx, sy);
      await d.mouseDown(sx, sy);
      await sleep(120);
      for (let i = 1; i <= 10; i += 1) {
        await d.mouseMove(sx + i * 6, sy + i * 3, { buttons: 1, button: 'left' });
        await sleep(20);
      }
      await d.mouseUp(sx + 60, sy + 30);
      await sleep(600);
      const st2 = await d.evaluate(`({ zoom: Number(document.querySelector('input[data-edit="art.zoom"]')?.value), x: Number(document.querySelector('input[data-edit="art.x"]')?.value), y: Number(document.querySelector('input[data-edit="art.y"]')?.value) })`);
      assert(st2.zoom > 1.0, `${layout} 版式下拖拽卡图未自动放大：zoom=${st2.zoom}，命中=${JSON.stringify(geo)}`);
      assert(Math.abs(st2.x) > 0.01 || Math.abs(st2.y) > 0.01, `${layout} 版式下拖拽卡图后焦点仍为 0：${JSON.stringify(st2)}，命中=${JSON.stringify(geo)}`);
      await d.click('[data-action="reset-art"]');
      await sleep(350);
    }
    await d.click('[data-action="set-layout"][data-value="fullart"]');
    await sleep(550);
    await d.click('[data-action="reset-art"]');
    await sleep(350);
  });

  await test('T28', '上传自定义卡图（PNG 文件）→ 画布 image/缩略图/上传条/chips 同步（保留至导出/往返）', async () => {
    await tab('face');
    await d.click('.art-grid [data-action="upload-art"]');
    await sleep(250);
    await d.setFileInput('#upload-art', path.join(FIXTURES_DIR, 'upload-test.png'));
    await d.waitForFunction(`!!document.querySelector('.upload-strip') && !!document.querySelector('#card-host image[href^="data:image/"]')`, { timeout: 10000, label: 'upload applied' });
    await sleep(400);
    const st = await d.evaluate(`({ strip: !!document.querySelector('.upload-strip'), canvasImg: !!document.querySelector('#card-host image[href^="data:image/"]'), thumbImg: !!document.querySelector('.card-row.is-active .card-thumb image[href^="data:image/"]') || document.querySelector('.card-row.is-active .card-thumb')?.innerHTML.includes('data:image/'), activeUpload: document.querySelector('.art-grid .art-tile.is-active')?.getAttribute('data-action'), chip: document.querySelector('#stage-chips')?.innerText.replace(/\\s+/g, ' ') })`);
    assert(st.strip, '上传后未出现自定义卡图条');
    assert(st.canvasImg, '上传后画布未使用 data URL 图片');
    assert(st.thumbImg, '上传后缩略图未使用上传图片');
    eq(st.activeUpload, 'upload-art', '上传卡图磁贴激活态');
    has(st.chip || '', '自定义', '顶栏卡图 chip');
    await waitToast('已应用自定义卡图');
    await d.screenshot('qa-art-upload.png');
  });

  // ---------------------------------------------------------------- 4. 卡牌管理
  section('4. 卡牌管理：模板/复制/删除/撤销重做');
  let templateCardId = null;
  await test('T29', '模板画廊：打开、5 套模板、Esc 关闭、选「法术」新建卡牌', async () => {
    await d.click('.rail-add-btn');
    await d.waitFor('.modal-gallery', { timeout: 4000 });
    await sleep(400);
    const modal = await d.evaluate(`(() => {
      const m = document.querySelector('.modal-gallery'); const r = m.getBoundingClientRect();
      return { tpls: document.querySelectorAll('.tpl-card').length, names: [...document.querySelectorAll('.tpl-name')].map((e) => e.textContent), l: r.left, t: r.top, r: r.right, b: r.bottom, iw: innerWidth, ih: innerHeight };
    })()`);
    eq(modal.tpls, 5, '模板数量');
    eq(modal.names, ['英雄', '随从', '法术', '装备', '事件'], '模板名称');
    assert(modal.l >= 0 && modal.t >= 0 && modal.r <= modal.iw + 1 && modal.b <= modal.ih + 1, `模板弹窗超出视口: ${JSON.stringify(modal)}`);
    await d.screenshot('qa-modal-templates.png');
    await closeModalByEsc();
    // 重新打开并创建
    await d.click('.rail-add-btn');
    await d.waitFor('.modal-gallery', { timeout: 4000 });
    await sleep(300);
    await d.click('[data-action="create-template"][data-template="spell"]');
    await sleep(900);
    const st = await d.evaluate(`({
      count: document.querySelectorAll('.card-row').length,
      rail: document.querySelector('#rail-count')?.textContent,
      activeId: document.querySelector('.card-row.is-active')?.dataset.cardId,
      activeTitle: document.querySelector('.card-row.is-active .card-row-title')?.textContent,
      editTitle: document.querySelector('#edit-title')?.value,
      tab: document.querySelector('.insp-tab.is-active')?.dataset.tab,
      modal: document.querySelector('#modal-root')?.children.length,
      focus: document.activeElement?.id,
    })`);
    eq(st.count, 9, '新建后卡片数');
    eq(st.rail, '9 张', '新建后计数');
    eq(st.activeTitle, '唤潮', '新建卡标题');
    eq(st.editTitle, '唤潮', '新建卡内容区标题');
    eq(st.tab, 'content', '新建后切换内容 tab');
    eq(st.modal, 0, '新建后弹窗应关闭');
    assert(st.activeId && st.activeId !== 'c-astral', '新建卡未成为当前卡');
    templateCardId = st.activeId;
    await d.screenshot('qa-template-new.png');
  });

  await test('T30', '复制卡牌、删除副本、撤销/重做删除、删除模板卡回到 8 张', async () => {
    await d.click('.card-row.is-active [data-action="duplicate-card"]');
    await sleep(700);
    let st = await d.evaluate(`({ count: document.querySelectorAll('.card-row').length, title: document.querySelector('.card-row.is-active .card-row-title')?.textContent, active: document.querySelector('.card-row.is-active')?.dataset.cardId })`);
    eq(st.count, 10, '复制后卡片数');
    eq(st.title, '唤潮 · 副本', '副本标题');
    assert(st.active !== templateCardId, '复制后应选中副本');
    await waitToast('已复制为');
    // 删除副本
    await d.click('.card-row.is-active [data-action="delete-card"]');
    await sleep(700);
    st = await d.evaluate(`({ count: document.querySelectorAll('.card-row').length, title: document.querySelector('.card-row.is-active .card-row-title')?.textContent, active: document.querySelector('.card-row.is-active')?.dataset.cardId })`);
    eq(st.count, 9, '删除副本后卡片数');
    eq(st.title, '唤潮', '删除副本后当前卡');
    await waitToast('已移除');
    // 撤销 → 10 张
    await d.press('Control+z');
    await sleep(650);
    st = await d.evaluate(`({ count: document.querySelectorAll('.card-row').length, titles: [...document.querySelectorAll('.card-row-title')].map((e) => e.textContent) })`);
    eq(st.count, 10, '撤销删除后卡片数');
    has(st.titles.join('|'), '唤潮 · 副本', '撤销后副本恢复');
    // 重做 → 9 张
    await d.press('Control+Shift+z');
    await sleep(650);
    st = await d.evaluate(`({ count: document.querySelectorAll('.card-row').length, titles: [...document.querySelectorAll('.card-row-title')].map((e) => e.textContent) })`);
    eq(st.count, 9, '重做删除后卡片数');
    assert(!st.titles.includes('唤潮 · 副本'), '重做后副本仍存在');
    // 删除模板卡
    await d.click(`.card-row[data-card-id="${templateCardId}"]`);
    await sleep(400);
    await d.click('.card-row.is-active [data-action="delete-card"]');
    await sleep(700);
    st = await d.evaluate(`({ count: document.querySelectorAll('.card-row').length, ids: [...document.querySelectorAll('.card-row')].map((e) => e.dataset.cardId), active: document.querySelector('.card-row.is-active')?.dataset.cardId })`);
    eq(st.count, 8, '删除模板卡后卡片数');
    eq(st.ids, EXPECTED_IDS, '恢复 8 张示例卡');
    // 撤销以验证历史（再重做保持 8 张）
    await d.press('Control+z');
    await sleep(600);
    eq(await d.evaluate(`document.querySelectorAll('.card-row').length`), 9, '撤销删除模板卡');
    await d.press('Control+Shift+z');
    await sleep(600);
    eq(await d.evaluate(`document.querySelectorAll('.card-row').length`), 8, '重做删除模板卡');
    // 切回 c-ember 以便后续持久化/导出
    await selectCard('c-ember');
    await sleep(200);
  });

  // ---------------------------------------------------------------- 5. 持久化
  section('5. 刷新持久化 / 快捷键');
  await test('T31', '刷新后 localStorage 完整恢复编辑（字段/特性/能力/自由文字/主题版式卡图纹样/上传卡图）', async () => {
    await selectCard('c-ember');
    await tab('content');
    await waitSaved();
    const stored = await d.evaluate(`(() => { const raw = localStorage.getItem('cardwright.workbench.v1'); if (!raw) return null; const p = JSON.parse(raw); const c = p.deck.cards.find((x) => x.id === 'c-ember'); return { v: p.v, activeId: p.activeId, deckName: p.deck.name, count: p.deck.cards.length, card: { title: c.title, typeLine: c.typeLine, cost: c.cost, attack: c.attack, health: c.health, flavor: c.flavor, traits: c.traits, abilities: c.abilities.map((a) => a.name), custom: c.customTexts.map((t) => ({ text: t.text, x: t.x, y: t.y, width: t.width, font: t.font, fontSize: t.fontSize, color: t.color, weight: t.weight, italic: t.italic, align: t.align })), theme: c.theme, layout: c.layout, pattern: c.pattern, patternOpacity: c.patternOpacity, zoom: c.art.zoom, x: c.art.x, y: c.art.y, hasUpload: !!c.art.upload, uploadPrefix: c.art.upload ? c.art.upload.slice(0, 30) : null } }; })()`);
    assert(stored, 'localStorage 未写入 cardwright.workbench.v1');
    eq(stored.deckName, '星陨纪元', '本地存储牌组名');
    eq(stored.count, 8, '本地存储卡片数');
    eq(stored.activeId, 'c-ember', '本地存储当前卡');
    eq(stored.card.title, TITLE_EDIT, '本地存储标题');
    eq(stored.card.traits, ['赤烬', '王庭', '誓约', '长夜'], '本地存储特性');
    eq(stored.card.abilities, ['焚誓', '余烬不熄', '星海回响'], '本地存储能力');
    eq(stored.card.custom.length, 1, '本地存储自由文字数');
    eq(stored.card.custom[0].text, '限定版', '本地存储自由文字');
    eq(stored.card.custom[0].font, 'sans', '本地存储自由文字字体');
    eq(stored.card.custom[0].fontSize, 30, '本地存储自由文字字号');
    eq(stored.card.custom[0].color, '#ffcc00', '本地存储自由文字颜色');
    eq(stored.card.custom[0].align, 'right', '本地存储自由文字对齐');
    eq(stored.card.custom[0].italic, true, '本地存储自由文字斜体');
    eq(stored.card.theme, 'midnight', '本地存储主题');
    eq(stored.card.layout, 'fullart', '本地存储版式');
    eq(stored.card.pattern, 'stars', '本地存储纹样');
    eq(stored.card.patternOpacity, 0.4, '本地存储纹样浓度');
    eq([stored.card.zoom, stored.card.x, stored.card.y], [1, 0, 0], '本地存储卡图构图');
    assert(stored.card.hasUpload, '本地存储缺少上传卡图 data URL');

    // 刷新
    await d.reload({ settle: 500 });
    await waitReady();
    // 刷新后默认 face tab
    const after = await d.evaluate(`({
      count: document.querySelectorAll('.card-row').length,
      active: document.querySelector('.card-row.is-active')?.dataset.cardId,
      activeTitle: document.querySelector('.card-row.is-active .card-row-title')?.textContent,
      docCard: document.querySelector('#doc-card')?.textContent,
      deckName: document.querySelector('#deck-name')?.value,
      theme: document.querySelector('.theme-tile.is-active')?.dataset.value,
      layout: document.querySelector('.layout-tile.is-active')?.dataset.value,
      art: document.querySelector('.art-grid .art-tile.is-active')?.getAttribute('data-action'),
      pattern: document.querySelector('.pattern-tile.is-active')?.dataset.value,
      upload: !!document.querySelector('.upload-strip'),
      canvasLayout: document.querySelector('#card-host svg')?.getAttribute('data-layout'),
      canvasHasUpload: !!document.querySelector('#card-host image[href^="data:image/"]'),
      saveText: document.querySelector('#save-text')?.textContent,
    })`);
    eq(after.count, 8, '刷新后卡片数');
    eq(after.active, 'c-ember', '刷新后当前卡');
    eq(after.activeTitle, TITLE_EDIT, '刷新后当前卡标题');
    eq(after.docCard, TITLE_EDIT, '刷新后顶栏');
    eq(after.deckName, '星陨纪元', '刷新后牌组名');
    eq(after.theme, 'midnight', '刷新后主题');
    eq(after.layout, 'fullart', '刷新后版式');
    eq(after.art, 'upload-art', '刷新后卡图应为上传图');
    eq(after.pattern, 'stars', '刷新后纹样');
    assert(after.upload && after.canvasHasUpload, '刷新后上传卡图未恢复');
    await d.screenshot('qa-after-reload.png');
    await tab('content');
    const f = await readFields();
    eq(f.title, TITLE_EDIT, '刷新后标题');
    eq(f.typeLine, '随从 · 赤烬 · 誓约', '刷新后类型行');
    eq(f.cost, '4', '刷新后费用');
    eq(f.attack, '8', '刷新后攻击');
    eq(f.health, '9', '刷新后生命');
    eq(f.flavor, '星线缝夜，灯火不熄。', '刷新后风味');
    eq(f.traits, ['赤烬', '王庭', '誓约', '长夜'], '刷新后特性');
    eq(f.abilities, ['焚誓', '余烬不熄', '星海回响'], '刷新后能力');
    eq(f.customCount, 1, '刷新后自由文字数');
    eq(f.customRows[0], '限定版', '刷新后自由文字内容');
    await d.screenshot('qa-after-reload-content.png');
  });

  // ---------------------------------------------------------------- 6. 导出
  section('6. 导出：PNG / ZIP / JSON / 打印');
  await test('T32', '快捷键与导出弹窗：Ctrl+E 打开、倍率切换、Esc 关闭；Ctrl+S 保存提示', async () => {
    await d.press('Control+e');
    await d.waitFor('.modal-export', { timeout: 4000 });
    await sleep(350);
    const st = await d.evaluate(`({ res: document.querySelector('#export-res')?.textContent, active: document.querySelector('.export-scale-btn.is-active')?.dataset.value, buttons: [...document.querySelectorAll('.export-scale-btn')].map((b) => b.dataset.value), modal: !!document.querySelector('.modal-export') })`);
    eq(st.res, '1500 × 2100 px', '默认导出分辨率');
    eq(st.active, '2', '默认倍率');
    eq(st.buttons, ['1', '2', '3'], '倍率按钮');
    await d.screenshot('qa-modal-export.png');
    await d.click('[data-action="set-export-scale"][data-value="3"]');
    await sleep(250);
    eq(await d.evaluate(`document.querySelector('#export-res')?.textContent`), '2250 × 3150 px', '3x 分辨率文案');
    eq(await d.evaluate(`document.querySelector('.export-scale-btn.is-active')?.dataset.value`), '3', '3x 激活态');
    await d.click('[data-action="set-export-scale"][data-value="1"]');
    await sleep(250);
    eq(await d.evaluate(`document.querySelector('#export-res')?.textContent`), '750 × 1050 px', '1x 分辨率文案');
    await d.click('[data-action="set-export-scale"][data-value="2"]');
    await sleep(250);
    await closeModalByEsc();
    await d.press('Control+s');
    await sleep(300);
    await waitToast('已保存到本机浏览器');
  });

  await test('T33', '导出当前卡牌 PNG（2x / 3x）：尺寸、非空、内容方差、文件名', async () => {
    await d.clearDownloads();
    await openExportModal();
    eq(await d.evaluate(`document.querySelector('.export-scale-btn.is-active')?.dataset.value`), '2', 'PNG 导出前倍率');
    await d.click('[data-action="export-png"]');
    const dl2 = await d.waitForDownload({ timeout: 40000, match: '2x.png' });
    await sleep(500);
    eq(dl2.suggestedFilename, `${TITLE_EDIT}-2x.png`, '2x PNG 文件名');
    const f2 = await copyToExports(dl2.file.path, 'current-2x.png');
    const i2 = await pngInfo(f2);
    eq(i2.sig, '89504e470d0a1a0a', 'PNG 签名');
    eq([i2.w, i2.h], [1500, 2100], '2x PNG 尺寸');
    assert(i2.size > 300 * 1024, `2x PNG 文件过小 (${i2.size})`);
    if (i2.stdev !== null) assert(i2.stdev > 5, `2x PNG 疑似空白 (stdev=${i2.stdev})`);
    await d.waitForFunction(`document.querySelector('#export-progress')?.textContent.includes('已导出')`, { timeout: 6000 });
    // 3x
    await d.click('[data-action="set-export-scale"][data-value="3"]');
    await sleep(300);
    await d.clearDownloads();
    await d.click('[data-action="export-png"]');
    const dl3 = await d.waitForDownload({ timeout: 60000, match: '3x.png' });
    await sleep(500);
    eq(dl3.suggestedFilename, `${TITLE_EDIT}-3x.png`, '3x PNG 文件名');
    const f3 = await copyToExports(dl3.file.path, 'current-3x.png');
    const i3 = await pngInfo(f3);
    eq([i3.w, i3.h], [2250, 3150], '3x PNG 尺寸');
    assert(i3.size > i2.size * 0.8, `3x PNG 体积异常 (${i3.size})`);
    if (i3.stdev !== null) assert(i3.stdev > 5, `3x PNG 疑似空白 (stdev=${i3.stdev})`);
    await d.click('[data-action="set-export-scale"][data-value="2"]');
    await sleep(300);
    await closeModalByEsc();
  });

  await test('T34', '导出整套 ZIP（2x）：文件结构、8 张 PNG、deck.json、README，Expand-Archive 可解压', async () => {
    await d.clearDownloads();
    await openExportModal();
    eq(await d.evaluate(`document.querySelector('.export-scale-btn.is-active')?.dataset.value`), '2', 'ZIP 导出倍率');
    await d.click('[data-action="export-zip"]');
    await d.waitForFunction(`document.querySelector('#export-progress')?.textContent.includes('正在渲染') || document.querySelector('#export-progress')?.textContent.includes('正在准备')`, { timeout: 5000 }).catch(() => {});
    const dl = await d.waitForDownload({ timeout: 120000, match: '卡牌牌组-2x.zip' });
    await sleep(600);
    eq(dl.suggestedFilename, '星陨纪元-卡牌牌组-2x.zip', 'ZIP 文件名');
    const zip = await copyToExports(dl.file.path, 'deck-2x.zip');
    const zipStat = await stat(zip);
    assert(zipStat.size > 1024 * 1024, `ZIP 文件过小 (${zipStat.size})`);
    const extractDir = path.join(EXPORTS_DIR, 'zip-extract');
    await rm(extractDir, { recursive: true, force: true });
    const psQuote = (s) => `'${s.replace(/'/g, "''")}'`;
    const ps = spawnSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath ${psQuote(zip)} -DestinationPath ${psQuote(extractDir)} -Force`],
      { stdio: 'ignore', windowsHide: true },
    );
    assert(ps.status === 0, `Expand-Archive 失败 (status=${ps.status}, signal=${ps.signal})`);
    const cardsDir = path.join(extractDir, 'cards');
    const cardFiles = (await readdir(cardsDir).catch(() => [])).filter((f) => f.endsWith('.png')).sort();
    eq(cardFiles.length, 8, 'ZIP 内 cards/*.png 数量');
    for (let i = 0; i < 8; i += 1) {
      const prefix = `${String(i + 1).padStart(2, '0')}-`;
      assert(cardFiles.some((f) => f.startsWith(prefix)), `ZIP 缺少第 ${i + 1} 张卡 (${prefix}*.png)，实际: ${cardFiles.join(', ')}`);
    }
    assert(cardFiles.some((f) => f.includes('焚誓者·改写')), `ZIP 卡面文件名未反映修改后的标题: ${cardFiles.join(', ')}`);
    const firstInfo = await pngInfo(path.join(cardsDir, cardFiles[0]));
    eq([firstInfo.w, firstInfo.h], [1500, 2100], 'ZIP 内 PNG 尺寸');
    const deckJson = JSON.parse(await readFile(path.join(extractDir, 'deck.json'), 'utf8'));
    eq(deckJson.deck.cards.length, 8, 'ZIP deck.json 卡片数');
    eq(deckJson.deck.name, '星陨纪元', 'ZIP deck.json 牌组名');
    const ember = deckJson.deck.cards.find((c) => c.id === 'c-ember');
    eq(ember.title, TITLE_EDIT, 'ZIP deck.json c-ember 标题');
    eq(ember.customTexts.length, 1, 'ZIP deck.json 自由文字');
    eq(ember.customTexts[0].text, '限定版', 'ZIP deck.json 自由文字内容');
    assert(ember.art.upload && ember.art.upload.startsWith('data:image/'), 'ZIP deck.json 缺少上传卡图');
    const readme = await readFile(path.join(extractDir, 'README.txt'), 'utf8');
    has(readme, '牌匠 CARDWRIGHT', 'README.txt');
    const all = await readdir(extractDir);
    assert(all.includes('cards') && all.includes('deck.json') && all.includes('README.txt'), `ZIP 解压目录结构异常: ${all.join(', ')}`);
    await d.waitForFunction(`document.querySelector('#export-progress')?.textContent.includes('已打包')`, { timeout: 8000 });
    await writeFile(path.join(EXPORTS_DIR, 'zip-extract-listing.txt'), [...cardFiles.map((f) => `cards/${f}`), 'deck.json', 'README.txt'].join('\n'), 'utf8');
    await closeModalByEsc();
  });

  await test('T35', '导出源文件 JSON：结构/字段完整（含自由文字、上传卡图、隐藏图层字段）', async () => {
    await d.clearDownloads();
    await openExportModal();
    await d.click('[data-action="export-json"]');
    const dl = await d.waitForDownload({ timeout: 30000, match: '牌组源文件.json' });
    await sleep(400);
    eq(dl.suggestedFilename, '星陨纪元-牌组源文件.json', 'JSON 文件名');
    const f = await copyToExports(dl.file.path, 'deck-export.json');
    const data = JSON.parse(await readFile(f, 'utf8'));
    eq(data.app, 'cardwright', 'JSON app 字段');
    eq(data.version, 1, 'JSON version');
    assert(typeof data.exportedAt === 'string' && !Number.isNaN(Date.parse(data.exportedAt)), 'JSON exportedAt 无效');
    eq(data.deck.name, '星陨纪元', 'JSON 牌组名');
    eq(data.deck.subtitle, 'MYRIA · 第一幕', 'JSON 副标题');
    eq(data.deck.cards.length, 8, 'JSON 卡片数');
    const ember = data.deck.cards.find((c) => c.id === 'c-ember');
    eq(ember.title, TITLE_EDIT, 'JSON 标题');
    eq(ember.traits, ['赤烬', '王庭', '誓约', '长夜'], 'JSON 特性');
    eq(ember.abilities.length, 3, 'JSON 能力数');
    eq(ember.abilities[2].name, '星海回响', 'JSON 新能力');
    eq(ember.customTexts.length, 1, 'JSON 自由文字数');
    eq(ember.customTexts[0].text, '限定版', 'JSON 自由文字');
    eq(ember.customTexts[0].align, 'right', 'JSON 自由文字对齐');
    eq(ember.customTexts[0].italic, true, 'JSON 自由文字斜体');
    eq(ember.pattern, 'stars', 'JSON 纹样');
    eq(ember.patternOpacity, 0.4, 'JSON 纹样浓度');
    eq(ember.theme, 'midnight', 'JSON 主题');
    eq(ember.layout, 'fullart', 'JSON 版式');
    assert(Array.isArray(ember.hidden), 'JSON hidden 字段');
    assert(ember.art.upload && ember.art.upload.startsWith('data:image/'), 'JSON 缺少上传卡图');
    // 构造导入 fixture：改牌组名/首卡标题/删掉最后一张 → 7 张
    data.deck.name = '回归牌组';
    data.deck.subtitle = 'QA · 回归';
    data.deck.cards[0].title = '导入验证·星穹';
    data.deck.cards = data.deck.cards.slice(0, 7);
    const fixture = path.join(FIXTURES_DIR, 'import-deck.json');
    await writeFile(fixture, JSON.stringify(data, null, 2), 'utf8');
    // 留在导出弹窗中，下一步直接点「导入牌组」
  });

  await test('T36', '导入牌组 JSON：弹窗导入、替换牌组（7 张）、字段/自由文字/上传卡图往返保留', async () => {
    // 此时导出弹窗仍打开
    assert(await d.evaluate(`!!document.querySelector('.modal-export')`), '导入前导出弹窗未打开');
    await d.click('[data-action="import-json"]');
    await sleep(300);
    await d.setFileInput('#import-deck', path.join(FIXTURES_DIR, 'import-deck.json'));
    await d.waitForFunction(`document.querySelector('#rail-count')?.textContent === '7 张' && !document.querySelector('#modal-root')?.children.length`, { timeout: 12000, label: 'import applied' });
    await sleep(600);
    const st = await d.evaluate(`({
      count: document.querySelectorAll('.card-row').length,
      rail: document.querySelector('#rail-count')?.textContent,
      deckName: document.querySelector('#deck-name')?.value,
      subtitle: document.querySelector('#deck-subtitle')?.value,
      active: document.querySelector('.card-row.is-active')?.dataset.cardId,
      titles: [...document.querySelectorAll('.card-row-title')].map((e) => e.textContent),
      docCard: document.querySelector('#doc-card')?.textContent,
      tab: document.querySelector('.insp-tab.is-active')?.dataset.tab,
      modal: document.querySelector('#modal-root')?.children.length,
      toasts: [...document.querySelectorAll('.toast')].map((e) => e.textContent),
    })`);
    eq(st.count, 7, '导入后卡片数');
    eq(st.rail, '7 张', '导入后计数');
    eq(st.deckName, '回归牌组', '导入后牌组名');
    eq(st.subtitle, 'QA · 回归', '导入后副标题');
    eq(st.active, 'c-astral', '导入后默认选中首卡');
    eq(st.titles[0], '导入验证·星穹', '导入后首卡标题');
    eq(st.tab, 'face', '导入后回到卡面 tab');
    eq(st.modal, 0, '导入后弹窗关闭');
    has(st.toasts.join('|'), '已导入牌组《回归牌组》，共 7 张卡牌', '导入提示');
    await waitSaved();
    // 检查首卡字段
    await tab('content');
    eq((await readFields()).title, '导入验证·星穹', '导入后首卡内容区标题');
    // 切到 c-ember，检查自定义文字与上传卡图往返
    await selectCard('c-ember');
    await sleep(350);
    const f = await readFields();
    eq(f.title, TITLE_EDIT, '导入后 c-ember 标题');
    eq(f.traits, ['赤烬', '王庭', '誓约', '长夜'], '导入后 c-ember 特性');
    eq(f.abilities, ['焚誓', '余烬不熄', '星海回响'], '导入后 c-ember 能力');
    eq(f.customRows, ['限定版'], '导入后 c-ember 自由文字');
    await tab('face');
    const face = await d.evaluate(`({ upload: !!document.querySelector('.upload-strip'), canvasUpload: !!document.querySelector('#card-host image[href^="data:image/"]'), theme: document.querySelector('.theme-tile.is-active')?.dataset.value, layout: document.querySelector('.layout-tile.is-active')?.dataset.value, pattern: document.querySelector('.pattern-tile.is-active')?.dataset.value })`);
    assert(face.upload && face.canvasUpload, '导入后 c-ember 上传卡图未恢复');
    eq([face.theme, face.layout, face.pattern], ['midnight', 'fullart', 'stars'], '导入后 c-ember 主题/版式/纹样');
    await d.screenshot('qa-imported-deck.png');
    // 刷新验证导入已持久化
    await waitSaved();
    await d.reload({ settle: 500 });
    await waitReady();
    const after = await d.evaluate(`({ count: document.querySelectorAll('.card-row').length, deckName: document.querySelector('#deck-name')?.value, titles: [...document.querySelectorAll('.card-row-title')].map((e) => e.textContent), active: document.querySelector('.card-row.is-active')?.dataset.cardId })`);
    eq(after.count, 7, '刷新后导入卡数');
    eq(after.deckName, '回归牌组', '刷新后牌组名');
    eq(after.titles[0], '导入验证·星穹', '刷新后首卡标题');
    // 导入后用 T36 内切到了 c-ember 再刷新，activeId 应保持 c-ember
    eq(after.active, 'c-ember', '刷新后当前卡（导入后切到 c-ember）');
  });

  await test('T37', '清除上传卡图（导入恢复后）→ 回到内置 ember 卡图', async () => {
    await selectCard('c-ember');
    await tab('face');
    assert(await d.evaluate(`!!document.querySelector('.upload-strip')`), '清除前上传条缺失');
    await d.click('[data-action="clear-upload"]');
    await sleep(600);
    const st = await d.evaluate(`({ strip: !!document.querySelector('.upload-strip'), canvasImg: !!document.querySelector('#card-host image[href^="data:image/"]'), chip: document.querySelector('#stage-chips')?.innerText.replace(/\\s+/g, ' '), active: document.querySelector('.art-grid .art-tile.is-active')?.dataset.value })`);
    assert(!st.strip, '清除后上传条仍存在');
    assert(!st.canvasImg, '清除后画布仍为上传图');
    eq(st.active, 'ember', '清除后内置卡图');
    has(st.chip || '', '赤烬王座', '清除后 chips');
    await waitSaved();
  });

  // ---------------------------------------------------------------- 7. 预览/帮助/打印
  section('7. 预览 / 帮助 / 打印拼版 / 非法导入');
  await test('T38', '预览：P 打开、←→ 切换、圆点跳转、按钮切换、Esc 关闭', async () => {
    await selectCard('c-astral');
    await sleep(300);
    await d.press('p');
    await d.waitFor('.preview-shell', { timeout: 4000 });
    await sleep(500);
    let st = await d.evaluate(`({ title: document.querySelector('.preview-title')?.textContent, count: document.querySelector('.pcount')?.textContent, dots: document.querySelectorAll('.preview-dot').length, svg: !!document.querySelector('.preview-card svg'), modal: !!document.querySelector('.modal-backdrop.is-preview') })`);
    eq(st.title, '导入验证·星穹', '预览标题');
    eq(st.count, '01 / 07', '预览计数');
    eq(st.dots, 7, '预览圆点数');
    assert(st.svg && st.modal, '预览卡面 SVG / 弹窗缺失');
    await d.screenshot('qa-modal-preview.png');
    await d.press('ArrowRight');
    await sleep(400);
    st = await d.evaluate(`({ title: document.querySelector('.preview-title')?.textContent, count: document.querySelector('.pcount')?.textContent })`);
    eq(st.title, TITLE_EDIT, '→ 后预览标题');
    eq(st.count, '02 / 07', '→ 后预览计数');
    await d.press('ArrowLeft');
    await sleep(400);
    st = await d.evaluate(`({ title: document.querySelector('.preview-title')?.textContent, count: document.querySelector('.pcount')?.textContent })`);
    eq(st.title, '导入验证·星穹', '← 后预览标题');
    eq(st.count, '01 / 07', '← 后预览计数');
    await d.click('.preview-nav.next');
    await sleep(400);
    eq(await d.evaluate(`document.querySelector('.pcount')?.textContent`), '02 / 07', '下一张按钮');
    await d.click('[data-action="preview-goto"][data-index="6"]');
    await sleep(400);
    st = await d.evaluate(`({ title: document.querySelector('.preview-title')?.textContent, count: document.querySelector('.pcount')?.textContent })`);
    eq(st.count, '07 / 07', '圆点跳转计数');
    eq(st.title, '渊语者', '圆点跳转标题');
    await d.screenshot('qa-modal-preview-last.png');
    await closeModalByEsc();
    eq(await d.evaluate(`document.querySelector('#modal-root')?.children.length`), 0, 'Esc 后 modal 未清空');
    eq(await d.evaluate(`document.querySelector('.card-row.is-active')?.dataset.cardId`), 'c-astral', '预览关闭后当前卡不应改变');
  });

  await test('T39', '帮助：? 快捷键打开、快捷键说明/结构可见、Esc 关闭', async () => {
    await d.press('Shift+/');
    await d.waitFor('.modal-help', { timeout: 4000 });
    await sleep(450);
    const st = await d.evaluate(`(() => { const m = document.querySelector('.modal-help'); const r = m.getBoundingClientRect(); return { shortcuts: document.querySelectorAll('.shortcut-row').length, title: document.querySelector('#help-title')?.textContent, text: document.body.innerText, l: r.left, t: r.top, r: r.right, b: r.bottom, iw: innerWidth, ih: innerHeight }; })()`);
    assert(st.shortcuts >= 6, `帮助弹窗快捷键条数不足: ${st.shortcuts}`);
    has(st.title || '', '像排版师一样做一张牌', '帮助标题');
    has(st.text, 'Ctrl', '帮助内容');
    has(st.text, '自由文字', '帮助内容');
    assert(st.l >= 0 && st.t >= 0 && st.r <= st.iw + 1 && st.b <= st.ih + 1, `帮助弹窗超出视口: ${JSON.stringify(st)}`);
    await d.screenshot('qa-modal-help.png');
    await closeModalByEsc();
  });

  await test('T40', '打印拼版：弹窗/提示、A4 拼版内容、7 张卡、关闭弹窗', async () => {
    await openExportModal();
    const before = await listTargets();
    let popup = null;
    let sid = null;
    try {
      await d.click('[data-action="print-sheet"]');
      await sleep(600);
      const toast = await d.evaluate(`[...document.querySelectorAll('.toast')].map((e) => e.textContent).join(' | ')`);
      assert(/打印拼版|拦截/.test(toast), `点击打印拼版后无反馈提示: ${toast}`);
      if (/拦截/.test(toast) && !/已打开/.test(toast)) {
        // 被浏览器拦截：Lead 允许仅记录
        console.info('  [info] 打印窗口被浏览器拦截，toast:', toast);
      } else {
        popup = await waitForTarget((t) => !before.some((b) => b.id === t.id) && /拼版打印/.test(t.title || ''), 8000);
        assert(popup, `打印弹窗目标未出现；toast=${toast}`);
        const att = await Promise.race([d.send('Target.attachToTarget', { targetId: popup.id, flatten: true }, null), sleep(3000).then(() => null)]);
        assert(att && att.sessionId, '无法附加到打印弹窗 target');
        sid = att.sessionId;
        await d.send('Page.enable', {}, sid).catch(() => {});
        const info = await Promise.race([
          d.send('Runtime.evaluate', { expression: `(() => { const svgs = [...document.querySelectorAll('svg')]; const html = document.documentElement.outerHTML; return { title: document.title, svgCount: svgs.length, text: document.body.innerText, hasPageRule: html.includes('@page') && html.includes('A4'), hasCardSize: /60\\s*mm|84\\s*mm/.test(html) }; })()`, returnByValue: true }, sid),
          sleep(4000).then(() => ({ timeout: true })),
        ]);
        if (!info.timeout) {
          const v = info.result?.value || {};
          eq(v.title, '拼版打印 · 回归牌组', '打印弹窗标题（跟随导入后的牌组名）');
          assert(v.svgCount >= 7, `打印弹窗内 SVG 数量不足（期望 >=7 张卡）: ${v.svgCount}`);
          assert(v.hasPageRule, '打印拼版 HTML 缺少 @page A4 规则');
          assert(v.hasCardSize, '打印拼版 HTML 缺少 60/84mm 尺寸');
          has(v.text || '', '共 1 页', '打印页数文案');
          // 截图打印弹窗
          try {
            const metrics = await d.send('Page.getLayoutMetrics', {}, sid);
            const size = metrics.cssContentSize || metrics.contentSize;
            const shot = await d.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: true, clip: { x: 0, y: 0, width: Math.ceil(size.width), height: Math.ceil(size.height), scale: 1 } }, sid);
            await writeFile(path.join(SHOTS_DIR, 'qa-print-sheet.png'), Buffer.from(shot.data, 'base64'));
          } catch (e) {
            console.info('  [info] 打印弹窗截图失败:', e.message);
          }
        } else {
          console.info('  [info] 打印弹窗 Runtime.evaluate 超时（可能被 print() 阻塞），按「弹窗已打开」记录');
        }
      }
    } finally {
      // 关键：必须关闭 print 弹窗（先 window.close 再 Target.closeTarget），否则 print 预览会让后续截图/点击卡住
      if (popup) {
        if (sid) {
          try {
            await Promise.race([d.send('Runtime.evaluate', { expression: 'window.close(); "closing"', returnByValue: true }, sid, 3000), sleep(1500)]);
          } catch {
            /* ignore */
          }
        }
        await sleep(700);
        try {
          await d.send('Target.closeTarget', { targetId: popup.id }, null, 3000);
        } catch {
          /* ignore */
        }
        const gone = await waitTargetGone(popup.id, 5000);
        if (!gone) console.info('  [info] 打印弹窗未能自动关闭:', popup.id);
        await sleep(350);
      }
      try {
        if (await d.evaluate(`!!document.querySelector('#modal-root')?.children.length`)) await closeModalByEsc();
      } catch {
        /* ignore */
      }
    }
  });

  await test('T41', '非法 JSON 导入：给出错误提示且不破坏当前牌组', async () => {
    await openExportModal();
    const badFile = path.join(FIXTURES_DIR, 'bad-import.json');
    await writeFile(badFile, '{"deck": {"cards": [', 'utf8');
    await d.click('[data-action="import-json"]');
    await sleep(250);
    await d.setFileInput('#import-deck', badFile);
    await d.waitForFunction(`[...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('导入失败'))`, { timeout: 6000, label: 'import error toast' });
    await sleep(400);
    const st = await d.evaluate(`({ count: document.querySelectorAll('.card-row').length, deckName: document.querySelector('#deck-name')?.value, modal: !!document.querySelector('.modal-export'), toasts: [...document.querySelectorAll('.toast')].map((e) => e.textContent) })`);
    eq(st.count, 7, '非法导入后卡片数');
    eq(st.deckName, '回归牌组', '非法导入后牌组名');
    assert(st.modal, '非法导入后导出弹窗不应关闭（便于重试）');
    has(st.toasts.join('|'), '导入失败', '非法导入提示');
    await closeModalByEsc();
    await waitSaved();
  });

  await test('T42', '最终态 1440×900 / 1920×1080 布局检查与终版截图', async () => {
    await selectCard('c-astral');
    await tab('face');
    await d.evaluate(`document.querySelector('#inspector-body').scrollTop = 0`);
    await sleep(300);
    let m = await measureLayout();
    checkLayout(m, '终版 1440×900');
    await d.screenshot('qa-final-1440.png');
    await d.setViewport(1920, 1080);
    await sleep(550);
    m = await measureLayout();
    checkLayout(m, '终版 1920×1080');
    await d.screenshot('qa-final-1920.png');
    // 1024×768（应用声明的最小宽度）：三栏完整、无溢出（Lead 收尾时优化了左栏行布局）
    await d.setViewport(1024, 768);
    await sleep(550);
    m = await measureLayout();
    checkLayout(m, '终版 1024×768');
    await d.screenshot('qa-1024x768.png');
    await d.setViewport(1440, 900);
    await sleep(300);
  });

  await test('T43', '空牌组：删空后空态/三入口；载入示例牌组恢复 8 张；撤销/重做', async () => {
    // 逐一删除当前 7 张卡，验证删空后的空态
    let guard = 0;
    for (;;) {
      const n = await d.evaluate(`document.querySelectorAll('.card-row').length`);
      if (n === 0) break;
      await d.click('.card-row.is-active [data-action="delete-card"]');
      await sleep(380);
      guard += 1;
      if (guard > 14) throw new Error('删除循环未终止');
    }
    await sleep(500);
    const empty = await d.evaluate(`({
      count: document.querySelectorAll('.card-row').length,
      stageEmpty: !document.querySelector('#stage-empty')?.hidden,
      stageInner: !document.querySelector('#stage-inner')?.hidden,
      emptyActions: [...document.querySelectorAll('#stage-empty [data-action]')].map((e) => e.dataset.action),
      railEmpty: !!document.querySelector('.rail-empty'),
      railCount: document.querySelector('#rail-count')?.textContent,
      hasSvg: !!document.querySelector('#card-host svg'),
      saveTpl: { disabled: document.querySelector('#btn-save-template')?.disabled, title: document.querySelector('#btn-save-template')?.title },
    })`);
    eq(empty.count, 0, '删空后卡片数');
    eq(empty.railCount, '0 张', '删空后牌组计数');
    assert(empty.stageEmpty && !empty.stageInner, '删空后未显示空牌组舞台');
    assert(empty.railEmpty, '删空后左栏未显示空提示');
    assert(!empty.hasSvg, '删空后画布仍有 SVG');
    eq(empty.emptyActions.sort(), ['open-templates', 'restore-sample', 'trigger-import'].sort(), '空牌组三入口');
    eq(empty.saveTpl.disabled, true, '无当前卡时顶栏存为模板按钮应禁用');
    has(empty.saveTpl.title || '', '先选中一张卡牌', '无当前卡时顶栏存为模板按钮 title');
    await waitSaved();
    await d.screenshot('qa-empty-deck.png');
    // 载入示例牌组
    await d.click('#stage-empty [data-action="restore-sample"]');
    await sleep(900);
    const restored = await d.evaluate(`({
      count: document.querySelectorAll('.card-row').length,
      ids: [...document.querySelectorAll('.card-row')].map((e) => e.dataset.cardId),
      active: document.querySelector('.card-row.is-active')?.dataset.cardId,
      deckName: document.querySelector('#deck-name')?.value,
      stageEmpty: !document.querySelector('#stage-empty')?.hidden,
      svg: !!document.querySelector('#card-host svg'),
      railCount: document.querySelector('#rail-count')?.textContent,
      toasts: [...document.querySelectorAll('.toast')].map((e) => e.textContent).join(' | '),
      tab: document.querySelector('.insp-tab.is-active')?.dataset.tab,
      saveTplDisabled: document.querySelector('#btn-save-template')?.disabled,
    })`);
    eq(restored.count, 8, '载入示例后卡片数');
    eq(restored.saveTplDisabled, false, '恢复卡牌后顶栏存为模板按钮应重新启用');
    eq(restored.ids, EXPECTED_IDS, '载入示例卡 id');
    eq(restored.active, 'c-astral', '载入示例后当前卡');
    eq(restored.deckName, '星陨纪元', '载入示例后牌组名');
    has(restored.railCount || '', '8 张', '载入示例后计数');
    assert(!restored.stageEmpty && restored.svg, '载入示例后画布未恢复');
    has(restored.toasts, '示例卡', '载入示例提示');
    eq(restored.tab, 'face', '载入示例后 tab');
    await waitSaved();
    await d.screenshot('qa-empty-restored.png');
    // 撤销 → 空牌组
    await d.press('Control+z');
    await sleep(750);
    let st = await d.evaluate(`({ count: document.querySelectorAll('.card-row').length, stageEmpty: !document.querySelector('#stage-empty')?.hidden, railCount: document.querySelector('#rail-count')?.textContent, saveTplDisabled: document.querySelector('#btn-save-template')?.disabled })`);
    eq(st.count, 0, '撤销载入示例后卡片数');
    assert(st.stageEmpty, '撤销载入示例后未回到空态');
    eq(st.railCount, '0 张', '撤销载入示例后计数');
    eq(st.saveTplDisabled, true, '撤销回空态后顶栏存为模板按钮应禁用');
    // 重做 → 8 张
    await d.press('Control+Shift+z');
    await sleep(900);
    st = await d.evaluate(`({ count: document.querySelectorAll('.card-row').length, ids: [...document.querySelectorAll('.card-row')].map((e) => e.dataset.cardId), active: document.querySelector('.card-row.is-active')?.dataset.cardId, stageEmpty: !document.querySelector('#stage-empty')?.hidden, saveTplDisabled: document.querySelector('#btn-save-template')?.disabled, activeTab: document.querySelector('.insp-tab.is-active')?.dataset.tab })`);
    eq(st.count, 8, '重做载入示例后卡片数');
    eq(st.ids, EXPECTED_IDS, '重做载入示例后 id');
    eq(st.active, 'c-astral', '重做载入示例后当前卡');
    assert(!st.stageEmpty, '重做载入示例后仍为空态');
    eq(st.saveTplDisabled, false, '重做恢复卡牌后顶栏存为模板按钮应重新启用');
    await waitSaved();
    await d.screenshot('qa-empty-restored-1440.png');
  });

  await test('T44', '撤销/重做时牌组名/副标题输入框跟随恢复（焦点仍在输入框）', async () => {
    await d.type('#deck-name', 'E2E 回归牌组');
    await sleep(450);
    let st = await d.evaluate(`({ v: document.querySelector('#deck-name').value, doc: document.querySelector('#doc-deck').textContent, focus: document.activeElement?.id })`);
    eq(st.v, 'E2E 回归牌组', '输入牌组名');
    eq(st.doc, 'E2E 回归牌组', '顶栏牌组名同步');
    eq(st.focus, 'deck-name', '牌组名输入框焦点');
    await d.press('Control+z');
    await sleep(650);
    st = await d.evaluate(`({ v: document.querySelector('#deck-name').value, doc: document.querySelector('#doc-deck').textContent, focus: document.activeElement?.id })`);
    eq(st.v, '星陨纪元', '撤销后牌组名输入框值');
    eq(st.doc, '星陨纪元', '撤销后顶栏牌组名');
    eq(st.focus, 'deck-name', '撤销后焦点仍在牌组名输入框');
    await d.press('Control+Shift+z');
    await sleep(650);
    eq(await d.evaluate(`document.querySelector('#deck-name').value`), 'E2E 回归牌组', '重做后牌组名输入框值');
    await d.type('#deck-subtitle', 'QA 副标题');
    await sleep(450);
    let sub = await d.evaluate(`({ v: document.querySelector('#deck-subtitle').value, focus: document.activeElement?.id })`);
    eq(sub.v, 'QA 副标题', '输入副标题');
    eq(sub.focus, 'deck-subtitle', '副标题输入框焦点');
    await d.press('Control+z');
    await sleep(650);
    sub = await d.evaluate(`({ v: document.querySelector('#deck-subtitle').value, focus: document.activeElement?.id })`);
    eq(sub.v, 'MYRIA · 第一幕', '撤销后副标题输入框值');
    eq(sub.focus, 'deck-subtitle', '撤销后焦点仍在副标题输入框');
    await d.press('Control+Shift+z');
    await sleep(650);
    eq(await d.evaluate(`document.querySelector('#deck-subtitle').value`), 'QA 副标题', '重做后副标题输入框值');
    await waitSaved();
    await d.screenshot('qa-meta-undo.png');
  });

  // ---------------------------------------------------------------- 8. 自定义模板（新增）
  section('8. 自定义模板（新增）：入口 / 存为模板 / 我的模板 / 删除撤销 / 持久化 / 导出导入合并 / 20 上限 / 布局');
  const readStorage = () =>
    d.evaluate(`(() => {
      const raw = localStorage.getItem('cardwright.workbench.v1');
      if (!raw) return null;
      const p = JSON.parse(raw);
      return {
        keys: Object.keys(p), activeId: p.activeId, deckName: p.deck?.name, cardCount: p.deck?.cards?.length,
        activeTitle: p.deck?.cards?.find((c) => c.id === p.activeId)?.title || null,
        templates: (p.customTemplates || []).map((t) => ({
          id: t.id, name: t.name, blurb: t.blurb, icon: t.icon, createdAt: t.createdAt,
          title: t.defaults?.title, typeLine: t.defaults?.typeLine, layout: t.defaults?.layout, theme: t.defaults?.theme,
          artAsset: t.defaults?.art?.asset, artShape: t.defaults?.art?.shape,
          artUpload: typeof t.defaults?.art?.upload === 'string' && t.defaults.art.upload.startsWith('data:image/'),
          pattern: t.defaults?.pattern, cost: t.defaults?.cost, attack: t.defaults?.attack, health: t.defaults?.health,
          traits: t.defaults?.traits, flavor: t.defaults?.flavor, footer: t.defaults?.footer,
          collection: t.defaults?.collection, rarity: t.defaults?.rarity,
          abilities: (t.defaults?.abilities || []).map((a) => ({ icon: a.icon, name: a.name, text: a.text })),
          customTexts: (t.defaults?.customTexts || []).map((c) => ({ text: c.text, x: c.x, y: c.y, width: c.width })),
          hidden: t.defaults?.hidden,
        })),
      };
    })()`);
  const readGallery = () =>
    d.evaluate(`(() => {
      const modal = document.querySelector('.modal-gallery');
      const body = document.querySelector('.modal-gallery .modal-body');
      const mr = modal?.getBoundingClientRect();
      const items = [...document.querySelectorAll('.tpl-item')];
      return {
        activeTab: document.querySelector('.gallery-tab.is-active')?.dataset.value || null,
        tabs: [...document.querySelectorAll('.gallery-tab')].map((e) => ({ value: e.dataset.value, count: e.querySelector('.gallery-count')?.textContent, active: e.classList.contains('is-active'), selected: e.getAttribute('aria-selected') })),
        tplCards: document.querySelectorAll('.tpl-card').length,
        items: items.map((e) => ({
          id: e.querySelector('.tpl-card')?.dataset.template,
          name: e.querySelector('.tpl-name')?.textContent,
          blurb: e.querySelector('.tpl-blurb')?.textContent,
          aria: e.querySelector('.tpl-card')?.getAttribute('aria-label'),
          preview: e.querySelector('.tpl-preview')?.textContent.replace(/\\s+/g, ' ').trim().slice(0, 220),
        })),
        saveTile: (() => { const t = document.querySelector('.tpl-save-tile'); return t ? { disabled: t.disabled, text: t.innerText.replace(/\\s+/g, ' ').trim().slice(0, 140) } : null; })(),
        saveBtn: (() => { const b = document.querySelector('.gallery-save-btn'); return b ? { disabled: b.disabled, text: b.textContent.trim() } : null; })(),
        emptyNote: document.querySelector('.gallery-empty-note')?.innerText.replace(/\\s+/g, ' ').trim() || null,
        body: body ? { scrollH: body.scrollHeight, clientH: body.clientHeight, scrollTop: body.scrollTop } : null,
        modalRect: mr ? { l: Math.round(mr.left), t: Math.round(mr.top), r: Math.round(mr.right), b: Math.round(mr.bottom) } : null,
        gridCols: document.querySelector('.gallery-grid') ? getComputedStyle(document.querySelector('.gallery-grid')).gridTemplateColumns : null,
        modal: !!modal,
      };
    })()`);
  const readSaveModal = () =>
    d.evaluate(`(() => {
      const m = document.querySelector('.modal-template-save');
      if (!m) return null;
      const r = m.getBoundingClientRect();
      const b = m.querySelector('.modal-body');
      return {
        rect: { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }, iw: innerWidth, ih: innerHeight,
        body: b ? { scrollH: b.scrollHeight, clientH: b.clientHeight } : null,
        name: document.querySelector('#template-name')?.value, nameMax: document.querySelector('#template-name')?.getAttribute('maxlength'),
        blurb: document.querySelector('#template-blurb')?.value, blurbCount: document.querySelector('#template-blurb-count')?.textContent,
        mode: document.querySelector('input[name="tpl-mode"]:checked')?.value, modeLabel: document.querySelector('#save-tpl-mode-label')?.textContent,
        radioActive: [...document.querySelectorAll('.radio-card')].map((e) => e.classList.contains('is-active')),
        previewText: document.querySelector('#save-template-preview')?.textContent.replace(/\\s+/g, ' ').trim() || '',
        previewHasUpload: !!document.querySelector('#save-template-preview image[href^="data:image/"]'),
        error: { hidden: document.querySelector('#template-name-error')?.hidden, text: document.querySelector('#template-name-error')?.textContent || '' },
        focus: document.activeElement?.id || null,
      };
    })()`);
  const openGallery = async () => {
    await d.click('.rail-add-btn');
    await d.waitFor('.modal-gallery', { timeout: 4000 });
    await sleep(350);
  };
  const galleryTab = async (value) => {
    await d.click(`.gallery-tab[data-value="${value}"]`);
    await sleep(350);
  };
  const clickToastUndo = async () => {
    await d.click({ selector: '.toast-action', text: '撤销' });
    await sleep(900);
  };
  const toastText = () => d.evaluate(`[...document.querySelectorAll('.toast')].map((e) => e.textContent).join(' | ')`);

  await test('T45', '自定义模板入口与空「我的模板」：顶栏书签按钮、tabs/计数、空态提示', async () => {
    const top = await d.evaluate(`(() => { const b = document.querySelector('#btn-save-template'); if (!b) return { exists: false }; const r = b.getBoundingClientRect(); return { exists: true, disabled: b.disabled, title: b.title, aria: b.getAttribute('aria-label'), l: Math.round(r.left), r: Math.round(r.right), iw: innerWidth }; })()`);
    assert(top.exists, '顶栏缺少 #btn-save-template');
    eq(top.disabled, false, '有当前卡时存为模板按钮应启用');
    has(top.title || '', '存为自定义模板', '存为模板按钮 title');
    has(top.aria || '', '存为自定义模板', '存为模板按钮 aria-label');
    assert(top.l >= 0 && top.r <= top.iw, `存为模板按钮超出视口: ${JSON.stringify(top)}`);
    const s0 = await readStorage();
    eq(s0.templates.length, 0, '初始无自定义模板');
    assert(s0.keys.includes('customTemplates'), 'localStorage payload 缺顶层 customTemplates');
    await openGallery();
    eq(await d.evaluate(`document.activeElement?.getAttribute('aria-label')`), '关闭新建卡牌', '打开画廊初始焦点应在关闭按钮');
    let g = await readGallery();
    eq(g.activeTab, 'builtin', '画廊默认内置 tab');
    eq(g.tabs.map((t) => t.value + ':' + t.count), ['builtin:5', 'custom:0'], '画廊 tab 与计数');
    eq(g.tplCards, 5, '内置 tab 模板数');
    eq(g.saveBtn.disabled, false, '有当前卡时画廊保存按钮应启用');
    await galleryTab('custom');
    eq(await d.evaluate(`({ cls: document.activeElement?.className || '', val: document.activeElement?.dataset?.value || null })`), { cls: 'gallery-tab is-active', val: 'custom' }, '切换 tab 后焦点应在当前 tab');
    g = await readGallery();
    eq(g.activeTab, 'custom', '切到我的模板');
    eq(g.tabs.map((t) => t.value + ':' + t.count), ['builtin:5', 'custom:0'], 'custom tab 计数');
    eq(g.tplCards, 1, '空 custom tab 仅含保存磁贴');
    assert(g.saveTile && !g.saveTile.disabled, '空状态缺少可用的「存为模板」磁贴');
    assert(g.emptyNote, '空 custom tab 缺少 .gallery-empty-note');
    has(g.emptyNote || '', '还没有自定义模板', '空态提示标题');
    has(g.emptyNote || '', '模板不占用牌组卡位', '空态提示说明');
    eq(g.items.length, 0, '空 custom tab 无自定义模板项');
    await d.screenshot('qa-tpl-gallery-empty.png');
    await closeModalByEsc();
    eq(await d.evaluate(`document.querySelector('#modal-root')?.children.length`), 0, 'Esc 关闭画廊');
  });

  await test('T46', '存为模板弹窗：默认名/说明/焦点、完整↔占位预览切换、Esc 取消、1440 布局', async () => {
    await d.click('#btn-save-template');
    await d.waitFor('.modal-template-save', { timeout: 4000 });
    await sleep(500);
    let m = await readSaveModal();
    assert(m, '存为模板弹窗未出现');
    assert(m.rect.l >= 0 && m.rect.t >= 0 && m.rect.r <= m.iw + 1 && m.rect.b <= m.ih + 1, `存为模板弹窗超出视口: ${JSON.stringify(m.rect)}`);
    eq(m.name, '星穹织梦者·模板', '默认模板名');
    eq(m.nameMax, '12', '模板名 maxlength');
    eq(m.focus, 'template-name', '初始焦点');
    eq(m.blurb, '满幅版式 · 星夜主题 · 3 个特性', '默认说明');
    eq(m.blurbCount, '19/48', '默认说明计数');
    eq(m.mode, 'full', '默认完整模式');
    eq(m.modeLabel, '完整文案', '默认模式标签');
    eq(m.radioActive, [true, false], '默认模式卡片激活');
    has(m.previewText, '星穹织梦者', '完整预览标题');
    has(m.previewText, '星轨引线', '完整预览能力');
    has(m.previewText, '她以群星为线', '完整预览风味');
    assert(!m.previewText.includes('未命名卡牌'), '完整预览不应出现占位标题');
    await d.screenshot('qa-tpl-save-modal-1440.png');
    // 切到「仅外观」：预览/标签/卡片态实时变化
    await d.click({ selector: '.radio-card', text: '只保留外观与结构' });
    await sleep(500);
    m = await readSaveModal();
    eq(m.mode, 'blank', '切到占位模式');
    eq(m.modeLabel, '占位文案', '占位模式标签');
    eq(m.radioActive, [false, true], '占位模式卡片激活');
    has(m.previewText, '未命名卡牌', '占位预览标题');
    has(m.previewText, '新能力 1', '占位预览能力 1');
    has(m.previewText, '新能力 2', '占位预览能力 2');
    has(m.previewText, 'MYRIA · 000/120', '占位预览页脚');
    has(m.previewText, '4 费用 5 7', '占位预览保留费用/攻防');
    assert(!m.previewText.includes('星轨引线'), '占位预览不应包含源能力名');
    assert(!m.previewText.includes('她以群星为线'), '占位预览不应包含源风味');
    await d.screenshot('qa-tpl-save-modal-blank.png');
    // 切回完整
    await d.click({ selector: '.radio-card', text: '完整保存当前卡牌' });
    await sleep(450);
    m = await readSaveModal();
    eq(m.mode, 'full', '切回完整模式');
    eq(m.modeLabel, '完整文案', '切回完整标签');
    has(m.previewText, '星穹织梦者', '切回完整预览');
    // Esc 取消
    await closeModalByEsc();
    eq(await d.evaluate(`!!document.querySelector('.modal-template-save') || !!document.querySelector('.modal-gallery')`), false, 'Esc 后仍有弹窗');
    // 1024 布局
    await d.setViewport(1024, 768);
    await sleep(500);
    await d.click('#btn-save-template');
    await d.waitFor('.modal-template-save', { timeout: 4000 });
    await sleep(500);
    m = await readSaveModal();
    assert(m.rect.l >= 0 && m.rect.t >= 0 && m.rect.r <= 1024 + 1 && m.rect.b <= 768 + 1, `1024 存为模板弹窗超出视口: ${JSON.stringify(m.rect)}`);
    assert(m.body && m.body.clientH > 0, '1024 弹窗 body 不可见');
    eq(m.focus, 'template-name', '1024 弹窗初始焦点');
    await d.screenshot('qa-tpl-save-modal-1024.png');
    await closeModalByEsc();
    await d.setViewport(1440, 900);
    await sleep(450);
  });

  await test('T47', '1024×768：新增顶栏按钮后不溢出/不重叠；画廊 1024 布局与空态', async () => {
    await d.setViewport(1024, 768);
    await sleep(500);
    const tb = await d.evaluate(`(() => { const R = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; }; return { saveTpl: R('#btn-save-template'), help: R('[data-action="open-help"]'), preview: R('#btn-preview'), export: R('#btn-export'), undo: R('#btn-undo'), redo: R('#btn-redo'), iw: innerWidth, ih: innerHeight, docW: document.documentElement.scrollWidth, docH: document.documentElement.scrollHeight }; })()`);
    assert(tb.saveTpl && tb.export && tb.preview && tb.help, '1024 顶栏按钮缺失');
    assert(tb.saveTpl.l >= 0 && tb.saveTpl.r <= tb.iw, `1024 存为模板按钮超出视口: ${JSON.stringify(tb.saveTpl)}`);
    assert(tb.help.r <= tb.saveTpl.l + 1, '1024 帮助与存为模板按钮重叠');
    assert(tb.saveTpl.r <= tb.preview.l + 1, '1024 存为模板与预览按钮重叠');
    assert(tb.preview.r <= tb.export.l + 1, '1024 预览与导出按钮重叠');
    assert(tb.export.r <= tb.iw, '1024 导出按钮超出视口');
    assert(tb.docW <= tb.iw + 1, `1024 页面横向溢出: ${tb.docW} > ${tb.iw}`);
    assert(tb.docH <= tb.ih + 1, `1024 页面纵向溢出: ${tb.docH} > ${tb.ih}`);
    await d.screenshot('qa-tpl-1024-topbar.png');
    await openGallery();
    let g = await readGallery();
    assert(g.modalRect && g.modalRect.l >= 0 && g.modalRect.r <= 1024 + 1 && g.modalRect.t >= 0 && g.modalRect.b <= 768 + 1, `1024 画廊超出视口: ${JSON.stringify(g.modalRect)}`);
    // 画廊会记住上次所在 tab（T45/T46 之后为 custom）；两个 tab 都显式检查
    await galleryTab('builtin');
    g = await readGallery();
    eq(g.activeTab, 'builtin', '1024 内置 tab');
    eq(g.tplCards, 5, '1024 内置模板数');
    await galleryTab('custom');
    g = await readGallery();
    eq(g.activeTab, 'custom', '1024 我的模板 tab');
    assert(g.emptyNote, '1024 custom tab 缺少空态提示');
    assert(g.modalRect && g.modalRect.b <= 768 + 1 && g.modalRect.r <= 1024 + 1, '1024 custom tab 画廊超出视口');
    await d.screenshot('qa-tpl-gallery-1024-empty.png');
    await closeModalByEsc();
    await d.setViewport(1440, 900);
    await sleep(450);
  });

  await test('T48', '存为模板校验（空格名/内置重名/12 字上限）并完整保存（含自定义文字与上传卡图）', async () => {
    // 先给当前卡（c-astral）加自定义文字与上传卡图，验证「完整保存」克隆这些内容
    await tab('content');
    await d.click('[data-action="add-custom-text"]');
    await sleep(800);
    await d.type('#custom-text', '模板样张');
    await sleep(400);
    await tab('face');
    await d.click('.art-grid [data-action="upload-art"]');
    await sleep(250);
    await d.setFileInput('#upload-art', path.join(FIXTURES_DIR, 'upload-test.png'));
    await d.waitForFunction(`!!document.querySelector('.upload-strip') && !!document.querySelector('#card-host image[href^="data:image/"]')`, { timeout: 10000, label: 'template upload' });
    await sleep(450);
    await d.click('#btn-save-template');
    await d.waitFor('.modal-template-save', { timeout: 4000 });
    await sleep(450);
    let m = await readSaveModal();
    eq(m.name, '星穹织梦者·模板', '默认模板名（加图后）');
    has(m.blurb, '含自定义卡图', '上传后默认说明含自定义卡图');
    has(m.previewText, '模板样张', '完整预览含自定义文字');
    assert(m.previewHasUpload, '完整预览未包含上传卡图');
    // 仅空格名称
    await d.type('#template-name', '   ');
    await d.click('[data-action="confirm-save-template"]');
    await sleep(400);
    m = await readSaveModal();
    eq(m.error.hidden, false, '空名校验错误应显示');
    eq(m.error.text, '请先给模板起一个名字', '空名校验文案');
    eq(m.focus, 'template-name', '空名错误后焦点');
    assert(await d.evaluate(`!!document.querySelector('.modal-template-save')`), '空名不应关闭弹窗');
    // 内置重名（Enter 触发）
    await d.type('#template-name', '英雄');
    await d.press('Enter');
    await sleep(450);
    m = await readSaveModal();
    eq(m.error.hidden, false, '内置重名错误应显示');
    eq(m.error.text, '已有同名模板，请换一个名称，或先删除旧模板', '内置重名文案');
    assert(await d.evaluate(`!!document.querySelector('.modal-template-save')`), '内置重名不应关闭弹窗');
    // 12 字上限（浏览器 maxlength 截断）
    await d.type('#template-name', 'abcdefghijklmnop');
    await sleep(250);
    eq(await d.evaluate(`document.querySelector('#template-name').value`), 'abcdefghijkl', '名称 maxlength 12 截断');
    eq((await readSaveModal()).error.hidden, true, '输入后错误提示应清除');
    // 最终名称/说明；Enter 保存
    await d.type('#template-name', '星穹模板A');
    await d.type('#template-blurb', '满幅星夜 · 双能力英雄');
    await sleep(300);
    m = await readSaveModal();
    eq(m.blurb, '满幅星夜 · 双能力英雄', '输入说明');
    eq(m.blurbCount, `${[...m.blurb].length}/48`, '说明字数计数');
    eq(m.error.hidden, true, '输入后错误保持清除');
    await d.press('Enter');
    await d.waitForFunction(`!!document.querySelector('.modal-gallery') && !document.querySelector('.modal-template-save')`, { timeout: 5000, label: 'saved gallery' });
    await sleep(650);
    eq(await d.evaluate(`({ cls: document.activeElement?.className || '', val: document.activeElement?.dataset?.value || null })`), { cls: 'gallery-tab is-active', val: 'custom' }, '保存模板后焦点应在“我的模板”tab');
    const g = await readGallery();
    eq(g.activeTab, 'custom', '保存后自动切到我的模板');
    eq(g.tabs.map((t) => t.value + ':' + t.count), ['builtin:5', 'custom:1'], '保存后计数');
    eq(g.items.length, 1, '保存后自定义模板项');
    eq(g.items[0].name, '星穹模板A', '自定义模板名称');
    assert(g.items[0].id && g.items[0].id.startsWith('tpl-'), `自定义模板 id 前缀异常: ${g.items[0].id}`);
    has(g.items[0].aria || '', '使用自定义模板 星穹模板A 新建卡牌', '自定义模板 aria-label');
    assert(!g.emptyNote, '有模板后不应再显示空态提示');
    const s = await readStorage();
    eq(s.templates.length, 1, 'localStorage 自定义模板数');
    const t0 = s.templates[0];
    eq(t0.name, '星穹模板A', '存储模板名');
    eq(t0.blurb, '满幅星夜 · 双能力英雄', '存储模板说明');
    eq(t0.title, '星穹织梦者', '完整模板标题');
    eq(t0.typeLine, '英雄 · 星界', '完整模板类型行');
    eq([t0.layout, t0.theme, t0.artAsset, t0.pattern], ['fullart', 'midnight', 'astral', 'constellation'], '完整模板外观');
    eq(t0.artUpload, true, '完整模板保留上传卡图');
    eq([t0.cost, t0.attack, t0.health], [4, 5, 7], '完整模板费用/攻防');
    eq(t0.traits, ['星界', '预言', '织梦'], '完整模板特性');
    eq(t0.abilities.map((a) => a.name), ['星轨引线', '未竟之夜'], '完整模板能力名');
    eq(t0.customTexts.map((c) => c.text), ['模板样张'], '完整模板自由文字');
    eq(t0.flavor, '她以群星为线，缝合每一个尚未发生的夜晚。', '完整模板风味');
    eq(t0.footer, 'MYRIA · 001/120 · 绘：砚青', '完整模板页脚');
    await waitToast('已保存模板《星穹模板A》');
    // 悬停显示删除按钮
    await d.mouseMove(5, 5);
    await sleep(250);
    eq(await d.evaluate(`getComputedStyle(document.querySelector('.tpl-delete')).opacity`), '0', '未悬停时删除按钮应隐藏');
    await d.hover('.tpl-item');
    await sleep(300);
    eq(await d.evaluate(`getComputedStyle(document.querySelector('.tpl-delete')).opacity`), '1', '悬停后删除按钮应显示');
    await d.screenshot('qa-tpl-gallery-custom.png');
    await closeModalByEsc();
  });

  await test('T49', '校验自定义重名并保存「仅外观」模板：占位标题/能力，清空特性/风味/自由文字，保留外观与上传卡图', async () => {
    await d.click('#btn-save-template');
    await d.waitFor('.modal-template-save', { timeout: 4000 });
    await sleep(450);
    await d.type('#template-name', '星穹模板A');
    await d.click('[data-action="confirm-save-template"]');
    await sleep(400);
    let m = await readSaveModal();
    eq(m.error.hidden, false, '自定义重名错误应显示');
    eq(m.error.text, '已有同名模板，请换一个名称，或先删除旧模板', '自定义重名文案');
    assert(await d.evaluate(`!!document.querySelector('.modal-template-save')`), '自定义重名不应关闭弹窗');
    await d.click({ selector: '.radio-card', text: '只保留外观与结构' });
    await sleep(450);
    m = await readSaveModal();
    eq(m.mode, 'blank', '切到占位模式');
    eq(m.modeLabel, '占位文案', '占位标签');
    await d.type('#template-name', '星穹占位模板');
    await d.type('#template-blurb', '仅外观 · 占位能力');
    await sleep(300);
    m = await readSaveModal();
    eq(m.error.hidden, true, '输入后错误清除');
    eq(m.blurbCount, `${[...m.blurb].length}/48`, '说明字数计数');
    await d.click('[data-action="confirm-save-template"]');
    await d.waitForFunction(`!!document.querySelector('.modal-gallery') && !document.querySelector('.modal-template-save')`, { timeout: 5000, label: 'blank saved' });
    await sleep(650);
    const g = await readGallery();
    eq(g.activeTab, 'custom', '占位保存后 custom tab');
    eq(g.tabs.map((t) => t.value + ':' + t.count), ['builtin:5', 'custom:2'], '保存两个模板后计数');
    eq(g.items.map((i) => i.name), ['星穹模板A', '星穹占位模板'], '模板顺序');
    has(g.items[1].preview || '', '未命名卡牌', '占位模板预览标题');
    has(g.items[1].preview || '', '新能力 1', '占位模板预览能力 1');
    has(g.items[1].preview || '', '新能力 2', '占位模板预览能力 2');
    assert(!(g.items[1].preview || '').includes('星轨引线'), '占位模板预览不应含源能力');
    await d.screenshot('qa-tpl-gallery-two.png');
    const s = await readStorage();
    eq(s.templates.length, 2, 'localStorage 模板数');
    const t = s.templates[1];
    eq(t.name, '星穹占位模板', '占位模板名');
    eq(t.title, '未命名卡牌', '占位标题');
    eq(t.typeLine, '英雄 · 星界', '占位保留类型行');
    eq(t.traits, [], '占位清空特性');
    eq(t.flavor, '', '占位清空风味');
    eq(t.footer, 'MYRIA · 000/120', '占位页脚');
    eq(t.customTexts, [], '占位清空自由文字');
    eq(t.abilities, [{ icon: 'star', name: '新能力 1', text: '' }, { icon: 'moon', name: '新能力 2', text: '' }], '占位能力结构');
    eq([t.layout, t.theme, t.artAsset, t.pattern], ['fullart', 'midnight', 'astral', 'constellation'], '占位保留外观');
    eq(t.artUpload, true, '占位保留上传卡图');
    eq([t.cost, t.attack, t.health], [4, 5, 7], '占位保留费用/攻防');
    eq([t.collection, t.rarity], ['星陨纪元 · 星穹篇', 'legendary'], '占位保留系列/稀有度');
    await closeModalByEsc();
  });

  await test('T50', '从完整自定义模板新建卡牌：标题/能力/特性/风味/自由文字/上传卡图完整克隆，源卡不变', async () => {
    const s0 = await readStorage();
    const full = s0.templates.find((t) => t.name === '星穹模板A');
    assert(full, '找不到完整模板');
    await openGallery();
    let g = await readGallery();
    eq(g.activeTab, 'custom', '重新打开画廊保持我的模板 tab');
    eq(g.items.length, 2, '画廊模板数');
    eq(await d.evaluate(`document.querySelectorAll('.card-row').length`), 8, '新建前卡片数');
    await d.click(`.tpl-card[data-template="${full.id}"]`);
    await d.waitForFunction(`!document.querySelector('#modal-root')?.children.length`, { timeout: 5000, label: 'created full' });
    await sleep(800);
    const a = await readActive();
    eq(a.rowCount, 9, '从完整模板新建后卡片数');
    eq(a.label, '星穹织梦者', '新卡标题');
    assert(a.active !== 'c-astral', '新卡应为独立 id');
    has(await toastText(), '已新建', '新建提示');
    eq(await d.evaluate(`document.querySelector('.insp-tab.is-active')?.dataset.tab`), 'content', '新建后切到内容 tab');
    const f = await readFields();
    eq(f.title, '星穹织梦者', '完整克隆标题');
    eq(f.typeLine, '英雄 · 星界', '完整克隆类型行');
    eq(f.rarity, 'legendary', '完整克隆稀有度');
    eq([f.cost, f.attack, f.health], ['4', '5', '7'], '完整克隆费用/攻防');
    eq(f.flavor, '她以群星为线，缝合每一个尚未发生的夜晚。', '完整克隆风味');
    eq(f.collection, '星陨纪元 · 星穹篇', '完整克隆系列');
    eq(f.footer, 'MYRIA · 001/120 · 绘：砚青', '完整克隆页脚');
    eq(f.traits, ['星界', '预言', '织梦'], '完整克隆特性');
    eq(f.abilities, ['星轨引线', '未竟之夜'], '完整克隆能力');
    eq(f.customRows, ['模板样张'], '完整克隆自由文字');
    await d.screenshot('qa-tpl-created-full.png');
    await tab('face');
    const face = await d.evaluate(`(() => { const t = document.querySelector('.art-grid .art-tile.is-active'); return { theme: document.querySelector('.theme-tile.is-active')?.dataset.value, layout: document.querySelector('.layout-tile.is-active')?.dataset.value, art: t ? (t.dataset.value || t.getAttribute('data-action')) : null, pattern: document.querySelector('.pattern-tile.is-active')?.dataset.value, upload: !!document.querySelector('.upload-strip'), canvasUpload: !!document.querySelector('#card-host image[href^="data:image/"]'), canvasTitle: document.querySelector('#card-host [data-layer="title"]')?.textContent.replace(/\\s+/g, ' ').trim(), custom: document.querySelector('#card-host [data-layer^="custom:"]')?.textContent }; })()`);
    eq([face.theme, face.layout, face.pattern], ['midnight', 'fullart', 'constellation'], '完整克隆外观');
    eq(face.art, 'upload-art', '完整克隆上传卡图激活');
    assert(face.upload && face.canvasUpload, '完整克隆缺少上传卡图');
    has(face.canvasTitle || '', '星穹织梦者', '完整克隆画布标题');
    has(face.custom || '', '模板样张', '完整克隆画布自由文字');
    // 源卡 c-astral 不受影响
    await selectCard('c-astral');
    await sleep(350);
    await tab('content');
    const src = await readFields();
    eq(src.title, '星穹织梦者', '源卡标题保持');
    eq(src.customRows, ['模板样张'], '源卡自由文字保持');
    eq(await d.evaluate(`document.querySelectorAll('.card-row').length`), 9, '新建后总卡数保持');
  });

  await test('T51', '从「仅外观」模板新建卡牌：占位标题/能力与空文案，外观与上传卡图保留', async () => {
    const s = await readStorage();
    const blank = s.templates.find((t) => t.name === '星穹占位模板');
    assert(blank, '找不到占位模板');
    await openGallery();
    let g = await readGallery();
    eq(g.activeTab, 'custom', '画廊 tab');
    const before = await d.evaluate(`document.querySelectorAll('.card-row').length`);
    await d.click(`.tpl-card[data-template="${blank.id}"]`);
    await d.waitForFunction(`!document.querySelector('#modal-root')?.children.length`, { timeout: 5000, label: 'created blank' });
    await sleep(800);
    const a = await readActive();
    eq(a.rowCount, before + 1, '从占位模板新建后卡片数');
    eq(a.label, '未命名卡牌', '占位卡列表标题');
    assert(a.active !== 'c-astral', '占位卡独立 id');
    has(await toastText(), '已新建', '新建提示');
    const f = await readFields();
    eq(f.title, '未命名卡牌', '占位卡标题');
    eq(f.typeLine, '英雄 · 星界', '占位卡类型行');
    eq(f.rarity, 'legendary', '占位卡稀有度');
    eq([f.cost, f.attack, f.health], ['4', '5', '7'], '占位卡费用/攻防');
    eq(f.flavor, '', '占位卡风味');
    eq(f.collection, '星陨纪元 · 星穹篇', '占位卡系列');
    eq(f.footer, 'MYRIA · 000/120', '占位卡页脚');
    eq(f.traits, [], '占位卡特性');
    eq(f.abilities, ['新能力 1', '新能力 2'], '占位卡能力名');
    eq(f.abilityTexts, ['', ''], '占位卡能力描述');
    eq(f.customCount, 0, '占位卡无自由文字');
    const icons = await d.evaluate(`[...document.querySelectorAll('.ability-card .icon-pick-btn')].map((e) => e.getAttribute('aria-label'))`);
    eq(icons, ['更换能力图标：星辰', '更换能力图标：月影'], '占位卡能力图标保留');
    await d.screenshot('qa-tpl-created-blank.png');
    await tab('face');
    const face = await d.evaluate(`(() => { const t = document.querySelector('.art-grid .art-tile.is-active'); return { theme: document.querySelector('.theme-tile.is-active')?.dataset.value, layout: document.querySelector('.layout-tile.is-active')?.dataset.value, art: t ? (t.dataset.value || t.getAttribute('data-action')) : null, pattern: document.querySelector('.pattern-tile.is-active')?.dataset.value, canvasTitle: document.querySelector('#card-host [data-layer="title"]')?.textContent.replace(/\\s+/g, ' ').trim(), upload: !!document.querySelector('.upload-strip'), canvasUpload: !!document.querySelector('#card-host image[href^="data:image/"]') }; })()`);
    eq([face.theme, face.layout, face.pattern], ['midnight', 'fullart', 'constellation'], '占位卡外观保留');
    eq(face.art, 'upload-art', '占位卡保留上传卡图');
    assert(face.upload && face.canvasUpload, '占位卡上传卡图缺失');
    has(face.canvasTitle || '', '未命名卡牌', '占位卡画布标题');
  });

  await test('T52', '「仅外观」模板保留不同来源外观：从 c-frost 保存（圆章/霜境/单能力）并新建', async () => {
    await selectCard('c-frost');
    await sleep(350);
    const src = await d.evaluate(`(() => { const c = JSON.parse(localStorage.getItem('cardwright.workbench.v1')).deck.cards.find((x) => x.id === 'c-frost'); return { layout: c.layout, theme: c.theme, art: c.art.asset, pattern: c.pattern, cost: c.cost, attack: c.attack, health: c.health, rarity: c.rarity, collection: c.collection, typeLine: c.typeLine, abilities: c.abilities.length }; })()`);
    eq([src.layout, src.theme, src.art, src.pattern], ['relic', 'frost', 'frost', 'stars'], 'c-frost 原始外观');
    await d.click('#btn-save-template');
    await d.waitFor('.modal-template-save', { timeout: 4000 });
    await sleep(450);
    await d.click({ selector: '.radio-card', text: '只保留外观与结构' });
    await sleep(450);
    await d.type('#template-name', '霜印外观模板');
    await d.type('#template-blurb', '圆章霜境 · 单能力占位');
    await d.click('[data-action="confirm-save-template"]');
    await d.waitForFunction(`!!document.querySelector('.modal-gallery') && !document.querySelector('.modal-template-save')`, { timeout: 5000, label: 'frost template saved' });
    await sleep(650);
    const g = await readGallery();
    eq(g.activeTab, 'custom', '保存后 custom tab');
    eq(g.tabs.map((t) => t.value + ':' + t.count), ['builtin:5', 'custom:3'], '模板计数 3');
    eq(g.items.map((i) => i.name), ['星穹模板A', '星穹占位模板', '霜印外观模板'], '模板顺序');
    const s = await readStorage();
    const t = s.templates.find((x) => x.name === '霜印外观模板');
    assert(t, '找不到霜印外观模板');
    eq(t.title, '未命名卡牌', '占位标题');
    eq([t.layout, t.theme, t.artAsset, t.pattern], ['relic', 'frost', 'frost', 'stars'], '保留 c-frost 外观');
    eq([t.cost, t.attack, t.health], [2, null, null], '保留费用与空攻防');
    eq([t.rarity, t.collection, t.typeLine], ['uncommon', '星陨纪元 · 霜境篇', '装备 · 霜境'], '保留身份信息');
    eq(t.traits, [], '清空特性');
    eq(t.flavor, '', '清空风味');
    eq(t.abilities, [{ icon: 'shield', name: '新能力 1', text: '' }], '单能力占位结构');
    eq(t.footer, 'MYRIA · 000/120', '占位页脚');
    eq(t.customTexts, [], '清空自由文字');
    // 用占位模板新建
    const before = await d.evaluate(`document.querySelectorAll('.card-row').length`);
    await d.click(`.tpl-card[data-template="${t.id}"]`);
    await d.waitForFunction(`!document.querySelector('#modal-root')?.children.length`, { timeout: 5000, label: 'created frost blank' });
    await sleep(800);
    const a = await readActive();
    eq(a.rowCount, before + 1, '从霜印占位模板新建后卡片数');
    eq(a.label, '未命名卡牌', '霜印占位卡列表标题');
    await tab('content');
    const f = await readFields();
    eq(f.title, '未命名卡牌', '新建占位卡标题');
    eq(f.typeLine, '装备 · 霜境', '新建占位卡类型');
    eq([f.cost, f.attack, f.health], ['2', '', ''], '新建占位卡费用/空攻防');
    eq(f.rarity, 'uncommon', '新建占位卡稀有度');
    eq(f.traits, [], '新建占位卡特性');
    eq(f.flavor, '', '新建占位卡风味');
    eq(f.abilities, ['新能力 1'], '新建占位卡能力');
    await tab('face');
    const face = await d.evaluate(`(() => { const t = document.querySelector('.art-grid .art-tile.is-active'); return { theme: document.querySelector('.theme-tile.is-active')?.dataset.value, layout: document.querySelector('.layout-tile.is-active')?.dataset.value, art: t ? (t.dataset.value || t.getAttribute('data-action')) : null, pattern: document.querySelector('.pattern-tile.is-active')?.dataset.value }; })()`);
    eq([face.theme, face.layout, face.pattern], ['frost', 'relic', 'stars'], '新建占位卡保留外观');
    eq(face.art, 'frost', '新建占位卡卡图');
    await d.screenshot('qa-tpl-created-blank-frost.png');
  });

  await test('T53', '删除自定义模板 + 撤销恢复（悬停显示删除按钮；toast 撤销）', async () => {
    const s = await readStorage();
    const frostTpl = s.templates.find((t) => t.name === '霜印外观模板');
    assert(frostTpl, '找不到霜印外观模板');
    await openGallery();
    let g = await readGallery();
    eq(g.activeTab, 'custom', '画廊 tab');
    eq(g.items.length, 3, '删除前模板数');
    await d.mouseMove(5, 5);
    await sleep(250);
    eq(await d.evaluate(`getComputedStyle(document.querySelector('.tpl-delete[data-id="${frostTpl.id}"]')).opacity`), '0', '未悬停时删除按钮应隐藏');
    await d.hover({ selector: '.tpl-item', text: '霜印外观模板' });
    await sleep(300);
    eq(await d.evaluate(`getComputedStyle(document.querySelector('.tpl-delete[data-id="${frostTpl.id}"]')).opacity`), '1', '悬停后删除按钮应显示');
    await d.click(`.tpl-delete[data-id="${frostTpl.id}"]`);
    await sleep(700);
    g = await readGallery();
    eq(g.items.map((i) => i.name), ['星穹模板A', '星穹占位模板'], '删除后模板列表');
    eq(g.tabs.map((t) => t.value + ':' + t.count), ['builtin:5', 'custom:2'], '删除后计数');
    await waitToast('已删除模板《霜印外观模板》');
    has(await toastText(), '已删除模板《霜印外观模板》', '删除提示');
    await clickToastUndo();
    g = await readGallery();
    eq(g.items.map((i) => i.name), ['星穹模板A', '星穹占位模板', '霜印外观模板'], '撤销后模板恢复与原序');
    has(await toastText(), '已恢复模板《霜印外观模板》', '恢复提示');
    await d.screenshot('qa-tpl-delete-undo.png');
    eq((await readStorage()).templates.length, 3, '撤销后存储模板数');
    await closeModalByEsc();
  });

  await test('T54', '刷新持久化：payload 顶层 customTemplates 与模板画廊恢复', async () => {
    await waitSaved();
    const before = await readStorage();
    eq(before.templates.length, 3, '刷新前模板数');
    const beforeActive = await d.evaluate(`document.querySelector('.card-row.is-active')?.dataset.cardId`);
    const beforeCount = await d.evaluate(`document.querySelectorAll('.card-row').length`);
    await d.reload({ settle: 500 });
    await waitReady();
    const s = await readStorage();
    assert(s.keys.includes('customTemplates'), 'payload 顶层缺 customTemplates');
    eq(s.templates.map((t) => t.name), ['星穹模板A', '星穹占位模板', '霜印外观模板'], '刷新后模板列表');
    eq(await d.evaluate(`document.querySelectorAll('.card-row').length`), beforeCount, '刷新后卡片数');
    eq(await d.evaluate(`document.querySelector('.card-row.is-active')?.dataset.cardId`), beforeActive, '刷新后当前卡');
    eq(await d.evaluate(`document.querySelector('#btn-save-template')?.disabled`), false, '刷新后有卡时保存按钮启用');
    await openGallery();
    const g = await readGallery();
    eq(g.activeTab, 'custom', '有自定义模板时画廊默认打开我的模板 tab');
    eq(g.tabs.map((t) => t.value + ':' + t.count), ['builtin:5', 'custom:3'], '刷新后画廊计数');
    eq(g.items.map((i) => i.name), ['星穹模板A', '星穹占位模板', '霜印外观模板'], '刷新后画廊模板');
    await d.screenshot('qa-tpl-after-reload.png');
    await closeModalByEsc();
  });

  await test('T55', '导出 JSON 含 customTemplates；删除模板后导入原 JSON 恢复缺失模板并保留现有', async () => {
    await d.clearDownloads();
    await openExportModal();
    await d.click('[data-action="export-json"]');
    const dl = await d.waitForDownload({ timeout: 30000, match: '牌组源文件.json' });
    await sleep(400);
    const exportedFile = await copyToExports(dl.file.path, 'templates-export.json');
    const data = JSON.parse(await readFile(exportedFile, 'utf8'));
    assert(Array.isArray(data.customTemplates), '导出 JSON 缺少顶层 customTemplates 数组');
    eq(data.customTemplates.map((t) => t.name), ['星穹模板A', '星穹占位模板', '霜印外观模板'], '导出 JSON 自定义模板');
    for (const t of data.customTemplates) {
      assert(t.id && t.name && t.defaults && typeof t.defaults === 'object', `导出模板结构异常: ${JSON.stringify({ id: t.id, name: t.name })}`);
      assert(t.defaults.title, '导出模板 defaults 缺 title');
    }
    eq(data.customTemplates[1].defaults.title, '未命名卡牌', '导出模板占位标题');
    eq(data.customTemplates[2].defaults.layout, 'relic', '导出模板版式');
    const fixture = path.join(FIXTURES_DIR, 'tpl-export.json');
    await writeFile(fixture, JSON.stringify(data, null, 2), 'utf8');
    await closeModalByEsc();
    // 删除霜印外观模板
    const s0 = await readStorage();
    const frostTpl = s0.templates.find((t) => t.name === '霜印外观模板');
    await openGallery();
    await d.hover({ selector: '.tpl-item', text: '霜印外观模板' });
    await sleep(300);
    await d.click(`.tpl-delete[data-id="${frostTpl.id}"]`);
    await sleep(700);
    eq((await readStorage()).templates.map((t) => t.name), ['星穹模板A', '星穹占位模板'], '删除后模板数');
    await closeModalByEsc();
    // 导入原 JSON → 恢复缺失模板
    await openExportModal();
    await d.click('[data-action="import-json"]');
    await sleep(250);
    await d.setFileInput('#import-deck', fixture);
    await d.waitForFunction(`[...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('恢复 1 个自定义模板'))`, { timeout: 12000, label: 'restore templates toast' });
    await sleep(900);
    const s1 = await readStorage();
    eq(s1.templates.map((t) => t.name), ['星穹模板A', '星穹占位模板', '霜印外观模板'], '导入后恢复缺失模板并保留现有');
    eq(await d.evaluate(`document.querySelector('#modal-root')?.children.length`), 0, '导入后弹窗关闭');
    const toast = await toastText();
    has(toast, '恢复 1 个自定义模板', '导入恢复提示');
    has(toast, '已导入牌组', '导入提示');
    eq(await d.evaluate(`document.querySelector('.card-row.is-active')?.dataset.cardId`), 'c-astral', '导入后当前卡');
    await waitSaved();
  });

  await test('T56', '导入合并：同 id 覆盖、新名字追加、重名/内置名跳过，6 个模板滚动与删除可点', async () => {
    const base = JSON.parse(await readFile(path.join(FIXTURES_DIR, 'tpl-export.json'), 'utf8'));
    const s = await readStorage();
    eq(s.templates.map((t) => t.name), ['星穹模板A', '星穹占位模板', '霜印外观模板'], '合并前模板');
    const tpls = JSON.parse(JSON.stringify(base.customTemplates));
    const [tA, tBlank] = tpls;
    tA.name = '星穹模板A改';
    tA.blurb = '覆盖后的说明';
    tA.defaults.title = '覆盖后的标题';
    const cloneTpl = (id, name) => ({ id, name, blurb: `新增 ${name}`, icon: 'cards', createdAt: Date.now(), defaults: JSON.parse(JSON.stringify(tA.defaults)) });
    const incoming = [
      tA,
      tBlank,
      cloneTpl('tpl-merge-a', '追加模板甲'),
      cloneTpl('tpl-merge-b', '追加模板乙'),
      cloneTpl('tpl-merge-c', '追加模板丙'),
      cloneTpl('tpl-merge-d', '霜印外观模板'), // 与当前已有模板重名（新 id）→ 应跳过
      cloneTpl('tpl-merge-e', '英雄'), // 与内置重名 → 应跳过
    ];
    const fixture = { ...base, customTemplates: incoming, deck: { ...base.deck, name: '合并测试牌组' } };
    const file = path.join(FIXTURES_DIR, 'tpl-merge.json');
    await writeFile(file, JSON.stringify(fixture, null, 2), 'utf8');
    await openExportModal();
    await d.click('[data-action="import-json"]');
    await sleep(250);
    await d.setFileInput('#import-deck', file);
    await d.waitForFunction(`[...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('恢复 4 个自定义模板'))`, { timeout: 15000, label: 'merge toast' });
    await sleep(900);
    const s2 = await readStorage();
    eq(s2.deckName, '合并测试牌组', '导入牌组名');
    eq(s2.templates.map((t) => t.name), ['星穹模板A改', '星穹占位模板', '霜印外观模板', '追加模板甲', '追加模板乙', '追加模板丙'], '合并后模板顺序（覆盖/保留/追加）');
    const a2 = s2.templates.find((t) => t.id === tA.id);
    eq(a2.name, '星穹模板A改', '同 id 覆盖名称');
    eq(a2.blurb, '覆盖后的说明', '同 id 覆盖说明');
    eq(a2.title, '覆盖后的标题', '同 id 覆盖 defaults');
    assert(!s2.templates.some((t) => t.id === 'tpl-merge-d'), '重名模板不应加入');
    assert(!s2.templates.some((t) => t.id === 'tpl-merge-e'), '内置重名模板不应加入');
    eq(s2.templates.length, 6, '合并后模板数（6）');
    const toast = await toastText();
    has(toast, '恢复 4 个自定义模板', '合并恢复计数（1 覆盖 + 3 追加）');
    await openGallery();
    let g = await readGallery();
    eq(g.activeTab, 'custom', '导入合并后画廊 custom tab');
    eq(g.tabs.map((t) => t.value + ':' + t.count), ['builtin:5', 'custom:6'], '画廊计数 6');
    eq(g.items.map((i) => i.name), ['星穹模板A改', '星穹占位模板', '霜印外观模板', '追加模板甲', '追加模板乙', '追加模板丙'], '画廊 6 个模板');
    has(g.items[0].preview || '', '覆盖后的标题', '覆盖后模板预览标题');
    await d.screenshot('qa-tpl-gallery-merged.png');
    // 6 个模板（+保存磁贴）→ 滚动；删除最后一个并撤销
    const scrollInfo = await d.evaluate(`(() => { const b = document.querySelector('.modal-gallery .modal-body'); b.scrollTop = b.scrollHeight; const last = [...document.querySelectorAll('.tpl-item')].pop().getBoundingClientRect(); const br = b.getBoundingClientRect(); return { scrollH: b.scrollHeight, clientH: b.clientHeight, scrollTop: b.scrollTop, lastVisible: last.top < br.bottom && last.bottom > br.top }; })()`);
    await sleep(350);
    assert(scrollInfo.scrollH > scrollInfo.clientH, `6 模板画廊应可滚动: ${JSON.stringify(scrollInfo)}`);
    assert(scrollInfo.lastVisible, '滚动到底后最后一个模板不可见');
    await d.mouseMove(5, 5);
    await sleep(200);
    await d.hover({ selector: '.tpl-item', text: '追加模板丙' });
    await sleep(300);
    const lastId = await d.evaluate(`[...document.querySelectorAll('.tpl-item')].pop().querySelector('.tpl-card')?.dataset.template`);
    await d.click(`.tpl-delete[data-id="${lastId}"]`);
    await sleep(700);
    eq((await readStorage()).templates.length, 5, '6 模板删除后数量');
    await waitToast('已删除模板《追加模板丙》');
    await clickToastUndo();
    const s3 = await readStorage();
    eq(s3.templates.map((t) => t.name), ['星穹模板A改', '星穹占位模板', '霜印外观模板', '追加模板甲', '追加模板乙', '追加模板丙'], '撤销后模板顺序');
    eq(await d.evaluate(`document.querySelectorAll('.tpl-item').length`), 6, '撤销后画廊模板项数');
    await closeModalByEsc();
  });

  await test('T57', '20 上限：导入封顶、顶栏/画廊保存入口禁用、删 1 恢复、撤销回 20 再禁用；20 模板滚动可删；1024 画廊', async () => {
    const base = JSON.parse(await readFile(path.join(FIXTURES_DIR, 'tpl-export.json'), 'utf8'));
    const current = JSON.parse(await d.evaluate(`JSON.stringify(JSON.parse(localStorage.getItem('cardwright.workbench.v1')).customTemplates)`));
    eq(current.length, 6, '构造 20 模板前当前模板数');
    const existingNames = new Set(current.map((t) => t.name));
    const newTpls = [];
    for (let i = 1; i <= 14; i += 1) {
      const name = `容量模板${String(i).padStart(2, '0')}`;
      assert(!existingNames.has(name), '容量模板重名');
      const clone = JSON.parse(JSON.stringify(current[0]));
      clone.id = `tpl-cap-${String(i).padStart(2, '0')}`;
      clone.name = name;
      clone.blurb = `容量测试 ${i}`;
      clone.createdAt = Date.now() + i;
      clone.defaults.title = `容量标题${i}`;
      newTpls.push(clone);
    }
    const capFixture = { ...base, deck: { ...base.deck, name: '容量牌组' }, customTemplates: [...current, ...newTpls] };
    eq(capFixture.customTemplates.length, 20, '容量 fixture 模板数');
    const file = path.join(FIXTURES_DIR, 'tpl-cap20.json');
    await writeFile(file, JSON.stringify(capFixture, null, 2), 'utf8');
    await openExportModal();
    await d.click('[data-action="import-json"]');
    await sleep(250);
    await d.setFileInput('#import-deck', file);
    await d.waitForFunction(`JSON.parse(localStorage.getItem('cardwright.workbench.v1') || '{"customTemplates":[]}').customTemplates.length === 20 && !document.querySelector('#modal-root')?.children.length`, { timeout: 15000, label: 'cap import' });
    await sleep(900);
    let s = await readStorage();
    eq(s.templates.length, 20, '导入后封顶 20 个');
    eq(s.deckName, '容量牌组', '容量牌组名');
    eq(s.cardCount, 11, '容量牌组卡片数');
    const capToast = await toastText();
    const restoreMatch = capToast.match(/恢复 (\d+) 个自定义模板/);
    assert(restoreMatch && Number(restoreMatch[1]) >= 14, `20 上限导入 toast 未提示恢复（期望 >=14）: ${capToast}`);
    // 20 时顶栏保存按钮禁用 + title
    let top = await d.evaluate(`({ disabled: document.querySelector('#btn-save-template')?.disabled, title: document.querySelector('#btn-save-template')?.title })`);
    eq(top.disabled, true, '20 模板时顶栏存为模板按钮应禁用');
    has(top.title || '', '最多保存 20 个自定义模板，请先删除不用的模板', '20 模板时顶栏按钮 title');
    // 画廊：20 个、保存入口禁用、滚动
    await openGallery();
    let g = await readGallery();
    eq(g.activeTab, 'custom', '20 模板画廊 custom tab');
    eq(g.tabs.map((t) => t.value + ':' + t.count), ['builtin:5', 'custom:20'], '画廊计数 20');
    eq(g.items.length, 20, '画廊模板项 20');
    eq(g.saveTile?.disabled, true, '20 模板时保存磁贴应禁用');
    eq(g.saveBtn?.disabled, true, '20 模板时画廊保存按钮应禁用');
    has(g.saveTile?.text || '', '模板数量已达上限', '保存磁贴上限文案');
    assert(g.body && g.body.scrollH > g.body.clientH, `20 模板画廊应可滚动: ${JSON.stringify(g.body)}`);
    await d.screenshot('qa-tpl-gallery-20.png');
    await d.evaluate(`document.querySelector('.modal-gallery .modal-body').scrollTop = 1e6`);
    await sleep(350);
    const lastVisible20 = await d.evaluate(`(() => { const b = document.querySelector('.modal-gallery .modal-body'); const last = [...document.querySelectorAll('.tpl-item')].pop().getBoundingClientRect(); const br = b.getBoundingClientRect(); return last.top < br.bottom && last.bottom > br.top; })()`);
    assert(lastVisible20, '20 模板滚动到底后最后一个模板不可见');
    // 1024 画廊布局
    await d.setViewport(1024, 768);
    await sleep(550);
    g = await readGallery();
    assert(g.modalRect && g.modalRect.l >= 0 && g.modalRect.t >= 0 && g.modalRect.r <= 1024 + 1 && g.modalRect.b <= 768 + 1, `1024 画廊（20 模板）超出视口: ${JSON.stringify(g.modalRect)}`);
    assert(g.body && g.body.scrollH > g.body.clientH, '1024 20 模板画廊应可滚动');
    await d.evaluate(`document.querySelector('.modal-gallery .modal-body').scrollTop = 1e6`);
    await sleep(350);
    await d.screenshot('qa-tpl-gallery-20-1024.png');
    // 删除最后一个模板（容量模板14）→ 19：顶栏/磁贴/按钮恢复
    await d.mouseMove(5, 5);
    await sleep(200);
    await d.hover({ selector: '.tpl-item', text: '容量模板14' });
    await sleep(300);
    const lastId = await d.evaluate(`[...document.querySelectorAll('.tpl-item')].pop().querySelector('.tpl-card')?.dataset.template`);
    await d.click(`.tpl-delete[data-id="${lastId}"]`);
    await sleep(750);
    s = await readStorage();
    eq(s.templates.length, 19, '删除 1 个后模板数');
    eq(s.templates.some((t) => t.name === '容量模板14'), false, '被删模板应移除');
    await waitToast('已删除模板《容量模板14》');
    top = await d.evaluate(`({ disabled: document.querySelector('#btn-save-template')?.disabled, title: document.querySelector('#btn-save-template')?.title })`);
    eq(top.disabled, false, '删除 1 个后顶栏存为模板按钮应恢复可用');
    eq(top.title, '将当前卡牌存为自定义模板', '删除 1 个后顶栏按钮 title 恢复');
    let g19 = await readGallery();
    eq(g19.saveTile?.disabled, false, '删除 1 个后保存磁贴恢复可用');
    eq(g19.saveBtn?.disabled, false, '删除 1 个后画廊保存按钮恢复可用');
    // 撤销回 20 → 再禁用
    await clickToastUndo();
    s = await readStorage();
    eq(s.templates.length, 20, '撤销后模板数回 20');
    top = await d.evaluate(`({ disabled: document.querySelector('#btn-save-template')?.disabled, title: document.querySelector('#btn-save-template')?.title })`);
    eq(top.disabled, true, '撤销回 20 后顶栏存为模板按钮应再次禁用');
    has(top.title || '', '最多保存 20 个自定义模板，请先删除不用的模板', '撤销回 20 后顶栏按钮 title');
    g = await readGallery();
    eq(g.items.length, 20, '撤销后画廊模板项 20');
    eq(g.saveTile?.disabled, true, '撤销回 20 后保存磁贴再次禁用');
    eq(g.saveBtn?.disabled, true, '撤销回 20 后画廊保存按钮再次禁用');
    await d.screenshot('qa-tpl-gallery-20-1024-undo.png');
    await closeModalByEsc();
    // 关闭画廊后 1024 顶栏/主布局复检
    const lm = await measureLayout();
    checkLayout(lm, '20 模板 1024×768');
    // 禁用态点击顶栏按钮：不应打开保存弹窗、不应产生错误 toast
    await d.click('#btn-save-template');
    await sleep(500);
    eq(await d.evaluate(`!!document.querySelector('.modal-template-save') || !!document.querySelector('.modal-gallery')`), false, '20 上限时点击顶栏保存按钮不应打开弹窗');
    assert(!/最多保存/.test(await toastText()), '20 上限时点击已禁用顶栏按钮不应再弹错误 toast');
    await d.setViewport(1440, 900);
    await sleep(500);
  });

  await test('T58', '旧版 JSON（无 customTemplates）导入兼容：替换牌组但保留现有 20 个模板', async () => {
    const base = JSON.parse(await readFile(path.join(FIXTURES_DIR, 'tpl-export.json'), 'utf8'));
    const legacy = JSON.parse(JSON.stringify(base));
    delete legacy.customTemplates;
    legacy.deck.name = '旧版牌组';
    legacy.deck.subtitle = 'LEGACY';
    const file = path.join(FIXTURES_DIR, 'tpl-import-legacy.json');
    await writeFile(file, JSON.stringify(legacy, null, 2), 'utf8');
    await openExportModal();
    await d.click('[data-action="import-json"]');
    await sleep(250);
    await d.setFileInput('#import-deck', file);
    await d.waitForFunction(`[...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('旧版牌组'))`, { timeout: 15000, label: 'legacy import toast' });
    await sleep(900);
    const s = await readStorage();
    eq(s.deckName, '旧版牌组', '旧版导入牌组名');
    eq(s.templates.length, 20, '旧版导入后模板应保留 20 个');
    eq(s.cardCount, 11, '旧版导入卡片数');
    const toast = await toastText();
    has(toast, '已导入牌组《旧版牌组》，共 11 张卡牌', '旧版导入提示');
    assert(!/恢复 \d+ 个自定义模板/.test(toast), '旧版导入不应提示恢复模板');
    eq(await d.evaluate(`document.querySelector('#modal-root')?.children.length`), 0, '旧版导入后弹窗关闭');
    eq(await d.evaluate(`document.querySelector('#btn-save-template')?.disabled`), true, '20 模板时顶栏保存按钮仍禁用');
    await waitSaved();
  });

  await test('T59', '模板终态 1024×768 / 1440×900 布局复检与终版截图（20 模板 + 11 卡）', async () => {
    await d.setViewport(1024, 768);
    await sleep(550);
    let m = await measureLayout();
    checkLayout(m, '模板终态 1024×768');
    const tb = await d.evaluate(`({ disabled: document.querySelector('#btn-save-template')?.disabled, title: document.querySelector('#btn-save-template')?.title })`);
    eq(tb.disabled, true, '终态 20 模板顶栏保存按钮禁用');
    await d.screenshot('qa-tpl-final-1024.png');
    await d.setViewport(1440, 900);
    await sleep(550);
    m = await measureLayout();
    checkLayout(m, '模板终态 1440×900');
    await openGallery();
    const g = await readGallery();
    eq(g.items.length, 20, '终态画廊模板数 20');
    eq(g.saveTile?.disabled, true, '终态保存磁贴禁用');
    await d.screenshot('qa-tpl-final-gallery-1440.png');
    await closeModalByEsc();
    await d.screenshot('qa-tpl-final-1440.png');
  });

  // 结束
  await d.clearErrors();
  const finalErrs = await d.getErrors();
  await writeFile(path.join(QA_DIR, 'final-errors.json'), JSON.stringify({ capturedAt: new Date().toISOString(), ...finalErrs }, null, 2), 'utf8');
}

// ===========================================================================
let fatal = null;
try {
  await main();
} catch (err) {
  fatal = err;
  console.error('\nFATAL:', err && err.stack ? err.stack : err);
  try {
    if (d) await d.screenshot('qa-fatal.png');
  } catch {
    /* ignore */
  }
} finally {
  const summary = {
    startedAt: new Date().toISOString(),
    url: APP_URL,
    port: PORT,
    viewport: '1440x900 / 1920x1080',
    isolatedBrowserContext: true,
    fatal: fatal ? String(fatal && fatal.message ? fatal.message : fatal) : null,
    total: results.length,
    passed: results.filter((r) => r.status === 'pass').length,
    failed: results.filter((r) => r.status === 'fail').length,
    observations,
    results,
  };
  await writeFile(OUT, JSON.stringify(summary, null, 2), 'utf8').catch(() => {});
  console.log(`\n===== 汇总: ${summary.passed}/${summary.total} 通过, ${summary.failed} 失败 =====`);
  for (const r of results.filter((x) => x.status === 'fail')) console.log(`  FAIL ${r.id} ${r.name}: ${r.error}`);
  if (fatal) console.log('  FATAL:', summary.fatal);
  try {
    if (d) await d.close();
  } catch {
    /* ignore */
  }
  process.exit(fatal || summary.failed ? 1 : 0);
}
