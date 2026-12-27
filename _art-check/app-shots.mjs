// 在真实工作台里逐张截取示例卡，检查卡图在卡面文案/主题/版式下的真实效果。
// 用 Lead 的 Chrome 9223（沙箱外）；只读应用，不改任何应用文件。
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CdpDriver, sleep } from '../tools/cdp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ids = ['c-astral', 'c-ember', 'c-verdant', 'c-frost', 'c-tide', 'c-clockwork', 'c-void', 'c-sakura'];
const d = new CdpDriver({ remotePort: 9223, width: 1440, height: 900 });
try {
  await d.launch();
  await d.goto('http://127.0.0.1:4173/', { settle: 900 });
  await sleep(900);
  for (const id of ids) {
    await d.click(`.card-row[data-card-id="${id}"]`);
    await sleep(700);
    const out = path.join(HERE, 'shots', `app-${id.replace('c-', '')}.png`);
    await d.screenshot(out);
    console.log('saved', out);
  }
  const errs = await d.getErrors();
  console.log('page errors:', errs.pageErrors.length, 'console errors:', errs.consoleErrors.length);
} catch (e) {
  console.error('APP SHOT ERROR:', e && e.message ? e.message : e);
  process.exitCode = 1;
} finally {
  await d.close();
}
