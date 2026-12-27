// 牌匠 CARDWRIGHT — 冒烟检查（就绪探测 + 首屏）
// 用法: node tools/smoke.mjs [--url http://127.0.0.1:4173] [--port 9222] [--shots]
// 退出码：0 通过；2 应用仍是占位页/未就绪；1 检查失败。
import { createDriver, APP_URL } from './cdp.mjs';

const args = process.argv.slice(2);
const getArg = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const url = getArg('--url', APP_URL);
const port = Number(getArg('--port', process.env.CDP_PORT || 9222));
const shots = args.includes('--shots');

const d = await createDriver({ remotePort: port, width: 1440, height: 900 });
let exitCode = 0;
try {
  await d.goto(url, { settle: 600 });
  const state = await d.evaluate(`(() => ({
    title: document.title,
    placeholder: document.body.innerText.includes('工作台正在搭建中'),
    hasBrand: document.body.innerText.includes('牌匠') && document.body.innerText.includes('CARDWRIGHT'),
    hasHero: document.body.innerText.includes('星穹织梦者'),
    cardSvgs: document.querySelectorAll('svg[data-layout]').length,
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    bodyLen: document.body.innerText.length,
    bodyHead: document.body.innerText.replace(/\\n+/g, ' | ').slice(0, 300),
  }))()`);
  console.log('STATE', JSON.stringify(state, null, 2));
  const errs = await d.getErrors();
  const relevantHttp = errs.httpErrors.filter((e) => !/favicon\.ico/.test(e.url));
  console.log(
    'ERRORS',
    JSON.stringify(
      {
        consoleErrors: errs.consoleErrors,
        pageErrors: errs.pageErrors,
        injected: errs.injectedErrors,
        http404: relevantHttp,
        failed: errs.failedRequests,
      },
      null,
      2,
    ),
  );
  if (shots) console.log('SHOT', await d.screenshot('smoke-1440x900.png'));
  const ready = state.hasHero || state.cardSvgs >= 8;
  if (state.placeholder || !ready) {
    console.log('RESULT: APP_NOT_READY（占位页或工作台未渲染）');
    exitCode = 2;
  } else {
    const problems = [];
    if (!state.hasBrand) problems.push('缺少品牌「牌匠 CARDWRIGHT」');
    if (state.cardSvgs < 8) problems.push(`svg[data-layout] 数量 ${state.cardSvgs} < 8`);
    if (state.overflowX) problems.push('1440×900 出现横向溢出');
    if (errs.consoleErrors.length || errs.pageErrors.length || errs.injectedErrors.length)
      problems.push(`存在 console/page error (${errs.consoleErrors.length + errs.pageErrors.length + errs.injectedErrors.length})`);
    if (relevantHttp.length) problems.push(`存在资源 404: ${relevantHttp.map((e) => e.url).join(', ')}`);
    if (errs.failedRequests.length) problems.push(`资源加载失败 ${errs.failedRequests.length} 个`);
    console.log('RESULT:', problems.length ? 'SMOKE_FAIL — ' + problems.join('; ') : 'SMOKE_PASS');
    exitCode = problems.length ? 1 : 0;
  }
} catch (e) {
  console.error('SMOKE ERROR', e);
  exitCode = 1;
} finally {
  await d.close();
}
process.exit(exitCode);
