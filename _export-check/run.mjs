// 牌匠 CARDWRIGHT — 导出模块自测驱动（零依赖：Node 内置 WebSocket + 本机 Chrome CDP）
// 用法：node _export-check/run.mjs [--keep-open]
// 产物：_export-check/out/{png,zips,prints,pdf,screens,downloads,unzipped}/ 与 out/report.json / report.md
import { spawn, spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { startServer } from './serve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'out');
const PROFILE = path.join(HERE, '.chrome-profile');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
    this.closed = false;
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', () => reject(new Error('CDP WebSocket 连接失败')));
    });
    this.ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message || 'CDP error'}（code ${msg.error.code}）`));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const cb of this.listeners.get(msg.method) || []) {
          try {
            cb(msg.params);
          } catch {
            /* ignore */
          }
        }
      }
    });
    this.ws.addEventListener('close', () => {
      this.closed = true;
      for (const { reject } of this.pending.values()) reject(new Error('CDP 连接已关闭'));
      this.pending.clear();
    });
  }
  on(method, cb) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(cb);
  }
  async send(method, params = {}) {
    await this.ready;
    if (this.closed) throw new Error('CDP 连接已关闭');
    const id = ++this.id;
    return await new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (err) {
        this.pending.delete(id);
        reject(err);
      }
    });
  }
  async eval(expression, { awaitPromise = false, returnByValue = true, userGesture = false } = {}) {
    const r = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise,
      returnByValue,
      userGesture,
      replMode: false,
    });
    if (r.exceptionDetails) {
      const desc = r.exceptionDetails.exception?.description || r.exceptionDetails.text || '未知异常';
      throw new Error('页面脚本异常：' + desc);
    }
    return r.result?.value;
  }
  close() {
    try {
      this.ws.close();
    } catch {
      /* ignore */
    }
  }
}

async function withTimeout(promise, ms, label) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} 超时（${ms}ms）`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function listFilesRecursive(dir, base = dir) {
  const out = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await listFilesRecursive(full, base)));
    } else if (entry.isFile()) {
      out.push(path.relative(base, full).split(path.sep).join('/'));
    }
  }
  return out.sort();
}

async function compareDirs(expectedDir, actualDir, label) {
  const expected = await listFilesRecursive(expectedDir);
  const actual = await listFilesRecursive(actualDir);
  const missing = expected.filter((f) => !actual.includes(f));
  const extra = actual.filter((f) => !expected.includes(f));
  const mismatched = [];
  for (const rel of expected) {
    if (!actual.includes(rel)) continue;
    const a = await readFile(path.join(expectedDir, rel));
    const b = await readFile(path.join(actualDir, rel));
    if (!a.equals(b)) mismatched.push(rel);
  }
  return {
    name: label,
    ok: missing.length === 0 && extra.length === 0 && mismatched.length === 0 && expected.length > 0,
    expectedFiles: expected,
    actualFiles: actual,
    missing,
    extra,
    mismatched,
    detail:
      missing.length || extra.length || mismatched.length
        ? `缺失:[${missing.join(', ')}] 多余:[${extra.join(', ')}] 内容不一致:[${mismatched.join(', ')}]`
        : `${actual.length} 个文件逐字节一致：${actual.join(' / ')}`,
  };
}

async function expandZip(zipPath, destDir) {
  await rm(destDir, { recursive: true, force: true });
  await mkdir(destDir, { recursive: true });
  const quote = (s) => s.replace(/'/g, "''");
  const cmd = `Expand-Archive -LiteralPath '${quote(zipPath)}' -DestinationPath '${quote(destDir)}' -Force`;
  for (const exe of ['powershell.exe', 'pwsh.exe']) {
    try {
      const r = spawnSync(exe, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', cmd], {
        stdio: 'ignore',
        windowsHide: true,
        timeout: 120000,
      });
      if (r.status === 0) return { ok: true, tool: exe, status: r.status };
      if (r.error && r.error.code === 'ENOENT') continue;
      return { ok: false, tool: exe, status: r.status, error: r.error ? String(r.error.message || r.error) : null };
    } catch (err) {
      if (exe === 'pwsh.exe') return { ok: false, tool: exe, error: String(err && err.message ? err.message : err) };
    }
  }
  return { ok: false, tool: null, error: 'powershell.exe / pwsh.exe 均不可用' };
}

function countPdfPages(buffer) {
  const latin = buffer.toString('latin1');
  const matches = latin.match(/\/Type\s*\/Page(?![s])/g);
  return matches ? matches.length : 0;
}

async function main() {
  const startedAt = new Date();
  await rm(PROFILE, { recursive: true, force: true, maxRetries: 2 }).catch(() => {});
  // Chrome 会给下载目录设置“拒绝删除”ACL，因此下载目录放在系统临时目录、不随 out 清理；
  // 这里只清理 out 下本轮产物（若历史 out/downloads 被 ACL 锁定则跳过）。
  for (const staleDir of ['png', 'zips', 'prints', 'pdf', 'screens', 'unzipped', 'expected', 'expected-cn', 'expected-real']) {
    await rm(path.join(OUT, staleDir), { recursive: true, force: true, maxRetries: 2 }).catch(() => {});
  }
  for (const staleFile of ['report.json', 'report.md']) {
    await rm(path.join(OUT, staleFile), { force: true }).catch(() => {});
  }
  await mkdir(OUT, { recursive: true });

  const serverInfo = await startServer({ port: 0 });
  const base = serverInfo.url;
  console.log(`[run] 测试服务器：${base}`);

  let chrome = null;
  let cdp = null;
  let chromePort = null;
  let browserInfo = null;
  let remoteMode = false;
  let browserCdp = null;
  let contextId = null;
  let mainTargetId = null;
  let createdTargetId = null;
  const consoleErrors = [];
  const report = {
    startedAt: startedAt.toISOString(),
    node: process.version,
    chrome: null,
    baseUrl: base,
    tests: { total: 0, passed: 0, failed: 0, results: [] },
    consoleErrors: [],
    popup: null,
    downloads: null,
    zipExpand: [],
    zipTree: {},
    pdf: {},
    screenshots: [],
    extraChecks: [],
    error: null,
  };
  const extra = (name, ok, detail) => {
    report.extraChecks.push({ name, ok: !!ok, detail: String(detail ?? '') });
    console.log(`${ok ? 'PASS' : 'FAIL'}  [extra] ${name} — ${detail ?? ''}`);
  };

  try {
    // —— 连接浏览器 ——
    // 优先连接“沙箱外已启动”的 Chrome（默认 CDP 9224；可用 CDP_PORT 覆盖）。
    // 本会话的 DSH Windows 沙箱拒绝命名管道，Chrome 多进程启动即 FATAL mojo platform_channel，
    // 所以 run.mjs 默认连接外部 Chrome；连不上时才尝试本地 spawn（--single-process 兜底）。
    let versionInfo = null;
    const wantedRemote = Number(process.env.CDP_PORT || 9224);
    for (let i = 0; i < 4 && !versionInfo; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${wantedRemote}/json/version`);
        if (res.ok) versionInfo = await res.json();
      } catch {
        /* retry */
      }
      if (!versionInfo) await sleep(250);
    }
    remoteMode = !!versionInfo;
    let mainTarget = null;

    if (remoteMode) {
      chromePort = wantedRemote;
      console.log(`[run] 连接外部 Chrome：CDP 端口 ${chromePort}`);
      browserInfo = { browser: versionInfo.Browser, userAgent: versionInfo['User-Agent'] };
      report.chrome = browserInfo;
      browserCdp = new CDP(versionInfo.webSocketDebuggerUrl);
      await browserCdp.ready;
      // 独立 browser context + 新 target，不干扰 verifier(9222) / artisan(9223) 的页面
      const ctx = await browserCdp.send('Target.createBrowserContext', { disposeOnDetach: true });
      contextId = ctx.browserContextId;
      const created = await browserCdp.send('Target.createTarget', { url: 'about:blank', browserContextId: contextId });
      createdTargetId = created.targetId;
      mainTargetId = createdTargetId;
      for (let i = 0; i < 80; i++) {
        try {
          const list = await (await fetch(`http://127.0.0.1:${chromePort}/json/list`)).json();
          mainTarget = list.find((t) => t.id === createdTargetId) || null;
          if (mainTarget && mainTarget.webSocketDebuggerUrl) break;
        } catch {
          /* retry */
        }
        await sleep(150);
      }
      if (!mainTarget) throw new Error('外部 Chrome 未暴露新建 target 的 WebSocket 地址');
    } else {
      // 本地 spawn 兜底（多数受限沙箱会失败；供普通本机环境使用）
      console.log('[run] 未发现外部 Chrome，尝试本地启动…');
      const args = [
        '--headless=new',
        '--single-process',
        '--no-sandbox',
        '--disable-crash-reporter',
        '--disable-breakpad',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-extensions',
        '--disable-component-update',
        '--disable-background-networking',
        '--disable-sync',
        '--disable-features=Translate,MediaRouter,OptimizationHints',
        '--metrics-recording-only',
        '--mute-audio',
        '--hide-scrollbars',
        '--window-size=1440,1000',
        '--force-device-scale-factor=1',
        '--remote-debugging-port=0',
        `--user-data-dir=${PROFILE}`,
        'about:blank',
      ];
      chrome = spawn(CHROME, args, { stdio: 'ignore', windowsHide: true });
      chrome.on('error', (err) => console.error('[run] Chrome 启动错误：', err.message));
      const portFile = path.join(PROFILE, 'DevToolsActivePort');
      let portText = '';
      const t0 = Date.now();
      while (Date.now() - t0 < 25000) {
        try {
          portText = (await readFile(portFile, 'utf8')).trim();
          if (portText) break;
        } catch {
          /* not ready */
        }
        await sleep(150);
      }
      if (!portText) throw new Error('Chrome 未在 25s 内写出 DevToolsActivePort');
      chromePort = Number(portText.split(/\r?\n/)[0]);
      if (!chromePort) throw new Error('DevToolsActivePort 端口解析失败');
      console.log(`[run] 本地 Chrome CDP 端口：${chromePort}`);

      let localVersion = null;
      for (let i = 0; i < 40; i++) {
        try {
          const res = await fetch(`http://127.0.0.1:${chromePort}/json/version`);
          localVersion = await res.json();
          break;
        } catch {
          await sleep(150);
        }
      }
      if (localVersion) {
        browserInfo = { browser: localVersion.Browser, userAgent: localVersion['User-Agent'] };
        report.chrome = browserInfo;
      }
      let targets = [];
      for (let i = 0; i < 40; i++) {
        try {
          const res = await fetch(`http://127.0.0.1:${chromePort}/json/list`);
          targets = await res.json();
          if (targets.some((t) => t.type === 'page')) break;
        } catch {
          /* retry */
        }
        await sleep(150);
      }
      mainTarget = targets.find((t) => t.type === 'page') || null;
      if (!mainTarget) throw new Error('未找到 Chrome 页面 target');
      mainTargetId = mainTarget.id;
    }
    console.log(`[run] ${browserInfo?.browser || 'Chrome'}`);

    cdp = new CDP(mainTarget.webSocketDebuggerUrl);
    await cdp.ready;
    cdp.on('Runtime.exceptionThrown', (p) => {
      consoleErrors.push('EXCEPTION: ' + (p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || ''));
    });
    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        consoleErrors.push('CONSOLE.ERROR: ' + p.args.map((a) => a.value ?? a.description ?? '').join(' '));
      }
    });
    cdp.on('Log.entryAdded', (p) => {
      if (p.entry?.level === 'error') consoleErrors.push('LOG.ERROR: ' + p.entry.text + (p.entry.url ? ' @' + p.entry.url : ''));
    });

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

    // —— 下载目录（系统临时目录；Chrome 会给下载目录加防删除 ACL，不放在工作区）——
    const downloadDir = path.join(os.tmpdir(), `cardwright-export-downloads-${Date.now()}`);
    await mkdir(downloadDir, { recursive: true });
    console.log(`[run] 下载目录：${downloadDir}`);
    let downloadBehaviorOk = false;
    if (remoteMode) {
      // 仅对本次独立 browser context 设置下载目录，不影响其他使用 9224 的页面。
      try {
        await browserCdp.send('Browser.setDownloadBehavior', {
          behavior: 'allow',
          downloadPath: downloadDir,
          eventsEnabled: false,
          browserContextId: contextId,
        });
        downloadBehaviorOk = true;
      } catch (err) {
        console.warn('[run] 设置下载目录失败（独立 context）：', err.message);
      }
    }
    if (!downloadBehaviorOk) {
      try {
        await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir });
        downloadBehaviorOk = true;
      } catch (err) {
        try {
          await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir, eventsEnabled: false });
          downloadBehaviorOk = true;
        } catch (err2) {
          console.warn('[run] 无法设置下载目录：', err.message, '/', err2.message);
        }
      }
    }
    console.log(`[run] 下载目录设置：${downloadBehaviorOk ? '成功' : '失败'}`);

    // —— 打开测试页并等待全部测试完成 ——
    const testUrl = `${base}/_export-check/test.html`;
    console.log(`[run] 打开 ${testUrl}`);
    await cdp.send('Page.navigate', { url: testUrl });
    let state = null;
    const testStart = Date.now();
    while (Date.now() - testStart < 240000) {
      await sleep(300);
      try {
        const raw = await cdp.eval(
          `(() => { const c = window.__EXPORT_CHECK__; return c ? JSON.stringify({done: !!c.done, total: c.results.length, current: c.current}) : ''; })()`
        );
        if (raw) {
          state = JSON.parse(raw);
          if (state.done) break;
        }
      } catch (err) {
        // 页面可能正在导航/尚未就绪
        if (!/Cannot find context|Execution context|异常/.test(err.message)) console.warn('[run] 轮询异常：', err.message);
      }
    }
    if (!state || !state.done) {
      throw new Error(`测试页在 240s 内未完成（当前：${state ? JSON.stringify(state) : '无状态'}）`);
    }
    const rawResult = await cdp.eval(
      `JSON.stringify({ results: window.__EXPORT_CHECK__.results, meta: window.__EXPORT_CHECK__.meta || {} })`
    );
    const pageResult = JSON.parse(rawResult);
    report.tests.results = pageResult.results;
    report.tests.total = pageResult.results.length;
    report.tests.passed = pageResult.results.filter((r) => r.ok).length;
    report.tests.failed = report.tests.total - report.tests.passed;
    for (const r of pageResult.results) {
      console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : ' — ' + r.detail}`);
    }
    console.log(`[run] 浏览器端测试：${report.tests.passed}/${report.tests.total} 通过（${((Date.now() - testStart) / 1000).toFixed(1)}s）`);
    const meta = pageResult.meta || {};

    // —— 真实下载校验 ——
    await sleep(1200);
    if (meta.downloads) {
      const downloadChecks = [];
      for (const item of meta.downloads) {
        const file = path.join(downloadDir, item.name);
        let actual = null;
        for (let i = 0; i < 30; i++) {
          try {
            actual = await readFile(file, 'utf8');
            break;
          } catch {
            await sleep(200);
          }
        }
        const ok = actual !== null && actual === item.content;
        downloadChecks.push({ name: item.name, ok, ...(actual === null ? { error: '文件未落盘' } : {}) });
      }
      report.downloads = { behaviorSet: downloadBehaviorOk, dir: downloadDir, checks: downloadChecks };
      for (const c of downloadChecks) {
        extra(`真实下载 ${c.name}`, c.ok, c.ok ? '文件存在且内容一致' : c.error || '内容不一致');
      }
    }

    // —— openPrintSheet 真实弹窗（CDP userGesture，弹窗内脚本覆盖 print 以记录调用）——
    try {
      const opened = await cdp.eval('window.__runPopupTest ? window.__runPopupTest() : null', { userGesture: true });
      let popupInfo = null;
      let popupTarget = null;
      const t1 = Date.now();
      while (Date.now() - t1 < 10000) {
        await sleep(250);
        try {
          const res = await fetch(`http://127.0.0.1:${chromePort}/json/list`);
          let list = await res.json();
          if (remoteMode && browserCdp && contextId) {
            // 只认本次独立 browser context 的页面，避免把其他 agent 的页面当成弹窗
            const tg = await browserCdp.send('Target.getTargets');
            const own = new Set(
              tg.targetInfos.filter((t) => t.browserContextId === contextId).map((t) => t.targetId)
            );
            list = list.filter((t) => own.has(t.id));
          }
          popupTarget = list.find((t) => t.type === 'page' && t.id !== mainTargetId) || null;
          if (!popupTarget) continue;
          const p = new CDP(popupTarget.webSocketDebuggerUrl);
          try {
            await p.ready;
            const raw = await p.eval(
              `(() => ({ title: document.title, href: location.href, events: Array.isArray(window.__events) ? window.__events.slice() : null, text: (document.body && document.body.innerText || '').slice(0, 80) }))()`
            );
            popupInfo = raw;
            if (raw && Array.isArray(raw.events) && raw.events.includes('print')) break;
          } finally {
            p.close();
          }
        } catch {
          /* retry */
        }
      }
      const popupOk = !!(popupTarget && popupInfo && Array.isArray(popupInfo.events) && popupInfo.events.includes('print'));
      report.popup = {
        opened,
        ok: popupOk,
        target: popupTarget ? { id: popupTarget.id, title: popupTarget.title, url: popupTarget.url } : null,
        info: popupInfo,
      };
      extra('openPrintSheet 真实弹窗 + print 调用', popupOk, JSON.stringify({ opened, info: popupInfo }));
      if (popupTarget) {
        try {
          if (remoteMode && browserCdp) await browserCdp.send('Target.closeTarget', { targetId: popupTarget.id });
          else await fetch(`http://127.0.0.1:${chromePort}/json/close/${popupTarget.id}`);
        } catch {
          /* ignore */
        }
      }
    } catch (err) {
      report.popup = { ok: false, error: String(err && err.message ? err.message : err) };
      extra('openPrintSheet 真实弹窗 + print 调用', false, report.popup.error);
    }

    // —— 拼版页面截图 + PDF ——
    const resetToScreen = async (width, height, dsf = 1) => {
      await cdp.send('Emulation.setEmulatedMedia', { media: '' });
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dsf, mobile: false });
    };
    const navigateWait = async (url) => {
      await cdp.send('Page.navigate', { url });
      const t = Date.now();
      while (Date.now() - t < 25000) {
        await sleep(150);
        try {
          const rs = await cdp.eval('document.readyState');
          const href = await cdp.eval('location.href');
          if (rs === 'complete' && href === url) break;
        } catch {
          /* retry */
        }
      }
      await sleep(700);
    };
    const saveScreenshot = async (file, clip) => {
      const params = { format: 'png', fromSurface: true, captureBeyondViewport: true };
      if (clip) params.clip = clip;
      const shot = await cdp.send('Page.captureScreenshot', params);
      await writeFile(file, Buffer.from(shot.data, 'base64'));
      report.screenshots.push(path.relative(OUT, file).split(path.sep).join('/'));
    };

    const sheet10Url = `${base}/_export-check/out/prints/print-sheet.html`;
    const sheet9Url = `${base}/_export-check/out/prints/print-sheet-9.html`;
    const sheetRealUrl = `${base}/_export-check/out/prints/print-sheet-real.html`;
    await mkdir(path.join(OUT, 'screens'), { recursive: true });
    await mkdir(path.join(OUT, 'pdf'), { recursive: true });

    await resetToScreen(1440, 1500, 1);
    await navigateWait(sheet10Url);
    await saveScreenshot(path.join(OUT, 'screens', 'print-preview-screen.png'));

    // 打印媒体仿真截图（A4 内容宽 794px）
    await cdp.send('Emulation.setEmulatedMedia', { media: 'print' });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 794, height: 1123, deviceScaleFactor: 2, mobile: false });
    await sleep(500);
    await saveScreenshot(path.join(OUT, 'screens', 'print-preview-print.png'));
    await cdp.send('Emulation.setEmulatedMedia', { media: '' });

    // 10 张 → 2 页
    const pdf10 = await cdp.send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
    });
    const pdf10Buf = Buffer.from(pdf10.data, 'base64');
    await writeFile(path.join(OUT, 'pdf', 'print-sheet-10.pdf'), pdf10Buf);
    const pages10 = countPdfPages(pdf10Buf);
    // 9 张 → 1 页
    await resetToScreen(1440, 1500, 1);
    await navigateWait(sheet9Url);
    const pdf9 = await cdp.send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
    });
    const pdf9Buf = Buffer.from(pdf9.data, 'base64');
    await writeFile(path.join(OUT, 'pdf', 'print-sheet-9.pdf'), pdf9Buf);
    const pages9 = countPdfPages(pdf9Buf);
    // 真实 8 张拼版 → 1 页 + 屏幕截图
    await resetToScreen(1440, 1500, 1);
    await navigateWait(sheetRealUrl);
    await saveScreenshot(path.join(OUT, 'screens', 'print-preview-real-screen.png'));
    const pdfReal = await cdp.send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
    });
    const pdfRealBuf = Buffer.from(pdfReal.data, 'base64');
    await writeFile(path.join(OUT, 'pdf', 'print-sheet-real.pdf'), pdfRealBuf);
    const pagesReal = countPdfPages(pdfRealBuf);

    report.pdf = {
      '10 cards': { pages: pages10, expected: 2, bytes: pdf10Buf.length },
      '9 cards': { pages: pages9, expected: 1, bytes: pdf9Buf.length },
      'real 8 cards': { pages: pagesReal, expected: 1, bytes: pdfRealBuf.length },
    };
    extra('Print to PDF：10 张拼版应恰好 2 页（无溢出空白页）', pages10 === 2, `实际 ${pages10} 页，${pdf10Buf.length} 字节`);
    extra('Print to PDF：9 张拼版应恰好 1 页', pages9 === 1, `实际 ${pages9} 页，${pdf9Buf.length} 字节`);
    extra('Print to PDF：真实 8 张拼版应恰好 1 页', pagesReal === 1, `实际 ${pagesReal} 页，${pdfRealBuf.length} 字节`);

    // —— ZIP 解压校验（Windows PowerShell Expand-Archive）——
    const deckZip = path.join(OUT, 'zips', '牌匠-星陨纪元.zip');
    const cnZip = path.join(OUT, 'zips', '中文目录测试.zip');
    const realZip = path.join(OUT, 'zips', '牌匠-星陨纪元-真实.zip');
    const unzipRoot = path.join(OUT, 'unzipped');
    await mkdir(unzipRoot, { recursive: true });
    const zipChecks = [
      { zip: deckZip, dest: path.join(unzipRoot, '牌匠-星陨纪元'), expected: path.join(OUT, 'expected'), label: 'ZIP A（牌匠-星陨纪元.zip）' },
      { zip: cnZip, dest: path.join(unzipRoot, '中文目录测试'), expected: path.join(OUT, 'expected-cn'), label: 'ZIP B（中文目录测试.zip）' },
      { zip: realZip, dest: path.join(unzipRoot, '牌匠-星陨纪元-真实'), expected: path.join(OUT, 'expected-real'), label: 'ZIP Real（真实牌组导出包）' },
    ];
    for (const z of zipChecks) {
      const ex = await expandZip(z.zip, z.dest);
      const tree = ex.ok ? await listFilesRecursive(z.dest) : [];
      report.zipTree[z.label] = tree;
      const cmp = ex.ok
        ? await compareDirs(z.expected, z.dest, z.label)
        : { name: z.label, ok: false, detail: `Expand-Archive 失败：${ex.error || ex.status}` };
      report.zipExpand.push({ ...cmp, expand: ex });
      extra(`Expand-Archive 解压 ${z.label}`, cmp.ok, `${ex.ok ? `使用 ${ex.tool}；` : ''}${cmp.detail}`);
    }

    // —— CRC32 与 Node zlib 交叉校验 ——
    if (meta.crcCn != null && typeof zlib.crc32 === 'function') {
      const nodeCrc = zlib.crc32(Buffer.from('牌匠 CARDWRIGHT', 'utf8')) >>> 0;
      const ok = nodeCrc === meta.crcCn;
      extra('CRC32 与 Node zlib.crc32 交叉校验', ok, `浏览器 0x${meta.crcCn.toString(16).toUpperCase()} / Node 0x${nodeCrc.toString(16).toUpperCase()}`);
    }

    report.consoleErrors = consoleErrors;
    extra('测试期间无 console error / 未捕获异常', consoleErrors.length === 0, consoleErrors.length ? consoleErrors.join(' | ') : '0 条');
  } catch (err) {
    report.error = err && err.stack ? err.stack : String(err);
    console.error('[run] 失败：', report.error);
  } finally {
    if (cdp) cdp.close();
    if (remoteMode) {
      // 只关闭本次创建的 target 与独立 browser context；外部 Chrome 继续运行。
      try {
        if (browserCdp) {
          if (createdTargetId) {
            await browserCdp.send('Target.closeTarget', { targetId: createdTargetId }).catch(() => {});
          }
          if (contextId) {
            await browserCdp.send('Target.disposeBrowserContext', { browserContextId: contextId }).catch(() => {});
          }
          browserCdp.close();
        }
      } catch {
        /* ignore */
      }
    } else if (chrome) {
      try {
        chrome.kill();
      } catch {
        /* ignore */
      }
      if (process.platform === 'win32' && chrome.pid) {
        try {
          spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 15000 });
        } catch {
          /* ignore */
        }
      }
    }
    await sleep(500);
    if (!process.argv.includes('--keep-open')) {
      try {
        await rm(PROFILE, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {
        /* ignore */
      }
    }
    try {
      await serverInfo.close();
    } catch {
      /* ignore */
    }
  }

  report.finishedAt = new Date().toISOString();
  const failedExtra = report.extraChecks.filter((c) => !c.ok);
  report.ok = report.tests.failed === 0 && failedExtra.length === 0 && !report.error;
  try {
    await mkdir(OUT, { recursive: true });
    await writeFile(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
    const md = [];
    md.push('# 牌匠 CARDWRIGHT · 导出模块自测报告');
    md.push('');
    md.push(`- 时间：${report.startedAt} → ${report.finishedAt}`);
    md.push(`- 环境：Node ${report.node}；${report.chrome?.browser || 'Chrome 未知'}`);
    md.push(`- 浏览器端测试：**${report.tests.passed} / ${report.tests.total}** 通过`);
    md.push(`- 额外校验：**${report.extraChecks.filter((c) => c.ok).length} / ${report.extraChecks.length}** 通过`);
    md.push(`- 结论：${report.ok ? '✅ 全部通过' : '❌ 存在失败项'}`);
    md.push('');
    md.push('## 浏览器端测试');
    md.push('');
    md.push('| 结果 | 测试 | 详情 |');
    md.push('| --- | --- | --- |');
    for (const r of report.tests.results) {
      const detail = String(r.detail || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
      md.push(`| ${r.ok ? 'PASS' : 'FAIL'} | ${r.name.replace(/\|/g, '\\|')} | ${detail.length > 240 ? detail.slice(0, 240) + '…' : detail} |`);
    }
    md.push('');
    md.push('## 额外校验（下载 / 弹窗 / PDF / ZIP 解压 / console）');
    md.push('');
    md.push('| 结果 | 校验 | 详情 |');
    md.push('| --- | --- | --- |');
    for (const c of report.extraChecks) {
      md.push(`| ${c.ok ? 'PASS' : 'FAIL'} | ${c.name.replace(/\|/g, '\\|')} | ${String(c.detail).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')} |`);
    }
    md.push('');
    md.push('## 产物');
    md.push('');
    md.push('- `out/png/`：card-scale-1/2/3.png、font-proof-noto/simsun/yahei.png、real-sample-2x.png、`real/<卡>.png`（真实 render.js 2x 导出，含上传图版本）');
    md.push('- `out/zips/`：牌匠-星陨纪元.zip、中文目录测试.zip、牌匠-星陨纪元-真实.zip；`out/unzipped/`：Expand-Archive 解压结果；`out/expected*/`：期望内容');
    md.push('- `out/prints/`：print-sheet.html（10 张 2 页）、print-sheet-9.html（9 张 1 页）、print-sheet-real.html（真实 SAMPLE_DECK 8 张 1 页）');
    md.push('- `out/pdf/`：print-sheet-10.pdf、print-sheet-9.pdf、print-sheet-real.pdf');
    md.push('- `out/screens/`：print-preview-screen.png、print-preview-print.png、print-preview-real-screen.png');
    if (report.downloads && report.downloads.dir) md.push('- 真实下载文件（JSON/TXT）位于 Chrome 下载目录：`' + report.downloads.dir + '`（Chrome 会给下载目录加防删除 ACL，故不放入工作区）');
    else md.push('- 真实下载文件位于 Chrome 下载目录（临时目录）');
    md.push('- `out/report.json`：完整结果（含堆栈、文件清单）');
    if (report.consoleErrors.length) {
      md.push('');
      md.push('## console error');
      md.push('');
      for (const e of report.consoleErrors) md.push('- ' + e);
    }
    if (report.error) {
      md.push('');
      md.push('## 运行错误');
      md.push('');
      md.push('```');
      md.push(report.error);
      md.push('```');
    }
    await writeFile(path.join(OUT, 'report.md'), md.join('\n') + '\n');
    console.log(`\n[run] 报告：${path.join(OUT, 'report.md')} / report.json`);
    console.log(`[run] 结论：${report.ok ? '全部通过' : '存在失败项'}`);
  } catch (err) {
    console.error('[run] 写报告失败：', err);
  }
  process.exitCode = report.ok ? 0 : 1;
}

main().catch((err) => {
  console.error('[run] 未捕获错误：', err);
  process.exitCode = 1;
});
