// 通用截图工具：node tools/shot.mjs <url> <name> [width] [height] [fullPage] [waitExpr]
// 连接外部 Chrome（默认 9222），截图存 qa/shots/ 或绝对路径。
import { createDriver, APP_URL } from './cdp.mjs';

const [urlArg, nameArg, wArg, hArg, fullArg, waitArg] = process.argv.slice(2);
const url = urlArg || APP_URL;
const name = nameArg || 'shot.png';
const width = Number(wArg || 1440);
const height = Number(hArg || 900);
const fullPage = fullArg === 'full' || fullArg === '1' || fullArg === 'true';
const d = await createDriver({ remotePort: Number(process.env.CDP_PORT || 9222), width, height });
try {
  await d.goto(url);
  if (waitArg) await d.waitForFunction(waitArg, { timeout: 12000 });
  await d.waitForFunction('document.readyState === "complete"');
  await new Promise((r) => setTimeout(r, 900));
  const file = await d.screenshot(name, { fullPage });
  const errs = await d.getErrors();
  console.log('SHOT', file);
  console.log('ERRORS', JSON.stringify({ consoleErrors: errs.consoleErrors, pageErrors: errs.pageErrors, httpErrors: errs.httpErrors, failed: errs.failedRequests }, null, 2));
} catch (e) {
  console.error('SHOT ERR', e);
  process.exitCode = 1;
} finally {
  await d.close();
  process.exit(process.exitCode || 0);
}
