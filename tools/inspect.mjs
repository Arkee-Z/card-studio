// 探查应用 DOM：node tools/inspect.mjs [--url ...] [--port 9222] [--shot name]
import { writeFile } from 'node:fs/promises';
import { createDriver, APP_URL } from './cdp.mjs';

const args = process.argv.slice(2);
const getArg = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const url = getArg('--url', APP_URL);
const port = Number(getArg('--port', process.env.CDP_PORT || 9222));
const shot = getArg('--shot', '');
const out = getArg('--out', '');

const d = await createDriver({ remotePort: port, width: 1440, height: 900 });
try {
  await d.goto(url, { settle: 800 });
  const info = await d.evaluate(`(() => {
    const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim();
    const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
    const desc = (el) => {
      const attrs = {};
      for (const a of el.attributes) if (a.name.startsWith('data-') || a.name === 'id' || a.name === 'name' || a.name === 'aria-label' || a.name === 'role' || a.name === 'type' || a.name === 'title') attrs[a.name] = a.value;
      const r = el.getBoundingClientRect();
      return { tag: el.tagName.toLowerCase(), ...attrs, text: norm(el.textContent).slice(0, 70), vis: visible(el), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] };
    };
    const buttons = [...document.querySelectorAll('button, [role="button"], a[href], [data-action]')].map(desc);
    const inputs = [...document.querySelectorAll('input, textarea, select')].map((el) => ({ ...desc(el), value: el.value, placeholder: el.placeholder || '', options: el.tagName === 'SELECT' ? [...el.options].map((o) => o.value + ':' + o.textContent.trim()) : undefined, checked: el.checked, min: el.min, max: el.max, step: el.step }));
    const selects = [...document.querySelectorAll('select')].map((el) => ({ ...desc(el), options: [...el.options].map((o) => o.value + ':' + o.textContent.trim()) }));
    const dataEls = [...document.querySelectorAll('[data-action], [data-testid], [data-tab], [data-panel], [data-layer], [data-custom-id], [data-tool], [data-theme], [data-layout], [data-card-id], [data-field]')].slice(0, 160).map(desc);
    const svgs = [...document.querySelectorAll('svg[data-layout]')].map((el) => { const r = el.getBoundingClientRect(); return { layout: el.getAttribute('data-layout'), label: el.getAttribute('aria-label'), editable: !!el.querySelector('[data-layer]'), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], parent: el.parentElement ? (el.parentElement.className || el.parentElement.tagName) : '' }; });
    const ids = [...document.querySelectorAll('[id]')].map((el) => el.id).slice(0, 120);
    let storage = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); storage[k] = (localStorage.getItem(k) || '').slice(0, 300); } } catch (e) { storage = { error: String(e) }; }
    const overflow = { docW: document.documentElement.scrollWidth, innerW: innerWidth, docH: document.documentElement.scrollHeight, innerH: innerHeight };
    return {
      title: document.title,
      bodyText: document.body.innerText.slice(0, 4000),
      buttons, inputs, selects, dataEls, svgs, ids, storage, overflow,
      rootClasses: document.body.className,
      appHtmlHead: (document.querySelector('main, #app, #workbench, .app, .workbench') || document.body).outerHTML.slice(0, 500),
      fonts: { serif: getComputedStyle(document.body).fontFamily },
    };
  })()`);
  if (out) await writeFile(out, JSON.stringify(info, null, 2), 'utf8');
  else console.log(JSON.stringify(info, null, 2));
  const errs = await d.getErrors();
  console.log('ERRORS', JSON.stringify({ consoleErrors: errs.consoleErrors, pageErrors: errs.pageErrors, httpErrors: errs.httpErrors, failed: errs.failedRequests }, null, 2));
  if (shot) console.log('SHOT', await d.screenshot(shot));
} catch (e) {
  console.error('INSPECT ERR', e);
  process.exitCode = 1;
} finally {
  await d.close();
  process.exit(process.exitCode || 0);
}
