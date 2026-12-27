// 通过 Lead 在沙箱外启动的 headless Chrome（CDP 9223）截图。
// 用法：
//   node _art-check/chrome-shot.mjs --page preview.html --section "#sec-full" --out shots/chrome-full.png
//   node _art-check/chrome-shot.mjs --page single-astral.html --out shots/single-astral.png --width 700 --height 900
//   node _art-check/chrome-shot.mjs --page preview.html --full --out shots/chrome-preview.png
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CdpDriver, sleep } from '../tools/cdp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const arg = (name, def = null) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : def;
};
const flag = (name) => argv.includes(`--${name}`);

const page = arg('page', 'preview.html');
const section = arg('section', null);
const out = arg('out', 'shots/chrome.png');
const width = Number(arg('width', '1440'));
const height = Number(arg('height', '1000'));
const scale = Number(arg('scale', '1'));
const full = flag('full');
const pad = Number(arg('pad', '4'));
const port = Number(arg('port', '9223'));
const outFile = path.isAbsolute(out) ? out : path.join(HERE, out);
mkdirSync(path.dirname(outFile), { recursive: true });

const urlArg = arg('url', null);
const url = urlArg || `http://127.0.0.1:4173/_art-check/${page}`;
const d = new CdpDriver({ remotePort: port, width, height, deviceScaleFactor: scale });
try {
  await d.launch();
  await d.goto(url, { settle: 900 });
  await sleep(900);
  const errs = await d.getErrors();
  if (errs.pageErrors.length || errs.consoleErrors.length) {
    console.log('PAGE ERRORS:', JSON.stringify({ pageErrors: errs.pageErrors, consoleErrors: errs.consoleErrors }).slice(0, 800));
  }
  let clip = null;
  if (section) {
    const r = await d.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(section)}); if (!el) return null; const b = el.getBoundingClientRect(); const p = ${pad}; return { x: Math.max(0, b.left + window.scrollX - p), y: Math.max(0, b.top + window.scrollY - p), width: b.width + p * 2, height: b.height + p * 2 }; })()`);
    if (!r) throw new Error(`section not found: ${section}`);
    clip = r;
  }
  await d.screenshot(outFile, { clip, fullPage: full && !clip });
  console.log('saved', outFile, clip ? `(section ${section})` : full ? '(full page)' : '');
} catch (e) {
  console.error('SHOT ERROR:', e && e.message ? e.message : e);
  process.exitCode = 1;
} finally {
  await d.close();
}
