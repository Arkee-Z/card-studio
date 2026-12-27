// 牌匠 CARDWRIGHT — 零依赖 CDP 驱动（Node 内置 WebSocket + 本机 Chrome）
// 用法：
//   import { createDriver } from './cdp.mjs';
//   const d = await createDriver({ width: 1440, height: 900 });
//   await d.goto('http://127.0.0.1:4173');
//   await d.click('button.primary'); await d.type('#title', '星穹织梦者');
//   await d.screenshot('home.png'); await d.close();
// 不依赖任何 npm 包，不访问外网。
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CARD_STUDIO_ROOT = path.resolve(__dirname, '..');
export const QA_DIR = path.join(CARD_STUDIO_ROOT, 'qa');
export const SHOTS_DIR = path.join(QA_DIR, 'shots');
export const DOWNLOADS_DIR = path.join(QA_DIR, 'downloads');
export const CHROME_PATH =
  process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
export const APP_URL = process.env.APP_URL || 'http://127.0.0.1:4173';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

const KEYMAP = {
  Escape: { key: 'Escape', code: 'Escape', vk: 27 },
  Enter: { key: 'Enter', code: 'Enter', vk: 13, text: '\r' },
  NumpadEnter: { key: 'Enter', code: 'NumpadEnter', vk: 13, text: '\r' },
  Tab: { key: 'Tab', code: 'Tab', vk: 9 },
  Backspace: { key: 'Backspace', code: 'Backspace', vk: 8 },
  Delete: { key: 'Delete', code: 'Delete', vk: 46 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', vk: 38 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', vk: 40 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', vk: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', vk: 39 },
  Home: { key: 'Home', code: 'Home', vk: 36 },
  End: { key: 'End', code: 'End', vk: 35 },
  PageUp: { key: 'PageUp', code: 'PageUp', vk: 33 },
  PageDown: { key: 'PageDown', code: 'PageDown', vk: 34 },
  Space: { key: ' ', code: 'Space', vk: 32, text: ' ' },
  ' ': { key: ' ', code: 'Space', vk: 32, text: ' ' },
};

const MOD_BITS = { Alt: 1, Control: 2, Ctrl: 2, Meta: 4, Shift: 8 };
const MOD_NAMES = ['Alt', 'Control', 'Meta', 'Shift'];

function parseChord(chord) {
  const parts = String(chord).split('+');
  let key = parts.pop();
  // 允许 'Control+Shift+z'；末尾为 '+' 的情况忽略
  if (key === '' && parts.length) key = parts.pop();
  let modifiers = 0;
  for (const p of parts) {
    const name = p === 'Ctrl' ? 'Control' : p === 'Cmd' || p === 'Command' ? 'Meta' : p;
    if (MOD_NAMES.includes(name)) modifiers |= MOD_BITS[name];
  }
  return { key, modifiers };
}

function keyDef(key, modifiers) {
  if (KEYMAP[key]) return { ...KEYMAP[key], modifiers };
  if (key.length === 1) {
    const upper = key.toUpperCase();
    const code = /[A-Z]/.test(upper)
      ? `Key${upper}`
      : /[0-9]/.test(upper)
        ? `Digit${upper}`
        : key === ' ' ? 'Space' : key;
    const vk = upper.charCodeAt(0);
    return { key, code, vk, modifiers, text: modifiers & (2 | 4) ? undefined : key };
  }
  return { key, code: key, vk: 0, modifiers };
}

export class CdpDriver {
  constructor({ width = 1440, height = 900, deviceScaleFactor = 1, headless = true, chromePath = CHROME_PATH, profileDir = null, remotePort = null, isolated = false } = {}) {
    this.width = width;
    this.height = height;
    this.deviceScaleFactor = deviceScaleFactor;
    this.headless = headless;
    this.chromePath = chromePath;
    this.profileDir = profileDir;
    // remotePort: 连接一个已在沙箱外启动的 Chrome（--remote-debugging-port），不自行 spawn
    this.remotePort = remotePort;
    this.ownsBrowser = !remotePort;
    this.remoteWsUrl = null;
    // isolated: 在独立 browser context 中运行（localStorage / 下载 / target 与其它 agent 隔离）
    this.isolated = isolated;
    this.browserContextId = null;
    this.nextId = 1;
    this.pending = new Map();
    this.ws = null;
    this.sessionId = null;
    this.targetId = null;
    this.proc = null;
    this.port = null;
    this.consoleMessages = [];
    this.pageErrors = [];
    this.logErrors = [];
    this.failedRequests = [];
    this.httpErrors = [];
    this.dialogs = [];
    this.completedDownloads = [];
    this.downloadStateById = new Map();
    this._eventWaiters = [];
    this._closed = false;
    this._stderrTail = '';
  }

  // ---------- lifecycle ----------
  async launch() {
    await mkdir(SHOTS_DIR, { recursive: true });
    await mkdir(DOWNLOADS_DIR, { recursive: true });
    if (this.remotePort) {
      this.port = this.remotePort;
      let version = null;
      const deadline = Date.now() + 10000;
      while (Date.now() < deadline) {
        try {
          const res = await fetch(`http://127.0.0.1:${this.port}/json/version`);
          if (res.ok) {
            version = await res.json();
            break;
          }
        } catch {
          /* not ready */
        }
        await sleep(150);
      }
      if (!version) throw new Error(`无法连接外部 Chrome CDP (127.0.0.1:${this.port})`);
      this.version = version;
      this.remoteWsUrl = version.webSocketDebuggerUrl;
      return this._connectBrowser();
    }
    if (!this.profileDir) {
      this.profileDir = path.join(os.tmpdir(), `cardwright-cdp-${process.pid}-${Date.now()}`);
    }
    await mkdir(this.profileDir, { recursive: true });
    this.port = await freePort();
    const args = [
      `--remote-debugging-port=${this.port}`,
      `--user-data-dir=${this.profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-sync',
      '--disable-default-apps',
      '--disable-features=Translate,MediaRouter,OptimizationHints',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-service-autorun',
      '--password-store=basic',
      '--use-mock-keychain',
      '--force-color-profile=srgb',
      `--window-size=${this.width},${this.height}`,
      '--disable-popup-blocking',
      this.headless ? '--headless=new' : '--start-maximized',
      'about:blank',
    ];
    this.proc = spawn(this.chromePath, args, { stdio: 'ignore', windowsHide: true });
    this.proc.on('error', (err) => {
      this._stderrTail = String(err && err.message ? err.message : err);
    });
    // 等 DevTools 端点就绪
    let version = null;
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      if (this.proc.exitCode !== null && this.proc.exitCode !== undefined) {
        throw new Error(`Chrome 提前退出 (code ${this.proc.exitCode})${this._stderrTail ? ': ' + this._stderrTail : ''}`);
      }
      try {
        const res = await fetch(`http://127.0.0.1:${this.port}/json/version`);
        if (res.ok) {
          version = await res.json();
          break;
        }
      } catch {
        /* not ready */
      }
      await sleep(100);
    }
    if (!version) throw new Error('DevTools 端点未就绪（20s 超时）');
    this.version = version;
    return this._connectBrowser();
  }

  async _connectBrowser() {
    this.ws = new WebSocket(this.version.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('CDP WebSocket 连接超时')), 10000);
      this.ws.addEventListener('open', () => {
        clearTimeout(t);
        resolve();
      });
      this.ws.addEventListener('error', (ev) => {
        clearTimeout(t);
        reject(new Error(`CDP WebSocket 连接失败: ${ev && ev.message ? ev.message : 'error'}`));
      });
    });
    this.ws.addEventListener('message', (ev) => this._onMessage(ev));
    this.ws.addEventListener('close', () => {
      for (const { reject } of this.pending.values()) reject(new Error('CDP 连接已关闭'));
      this.pending.clear();
    });

    if (this.isolated) {
      const ctx = await this.send('Target.createBrowserContext', { disposeOnDetach: false }, null);
      this.browserContextId = ctx.browserContextId;
    }
    const targetParams = { url: 'about:blank' };
    if (this.browserContextId) targetParams.browserContextId = this.browserContextId;
    const { targetId } = await this.send('Target.createTarget', targetParams, null);
    this.targetId = targetId;
    const attached = await this.send('Target.attachToTarget', { targetId, flatten: true });
    this.sessionId = attached.sessionId;

    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Log.enable');
    await this.send('Network.enable');
    await this.send('Inspector.enable').catch(() => {});
    await this.send('Emulation.setDeviceMetricsOverride', {
      width: this.width,
      height: this.height,
      deviceScaleFactor: this.deviceScaleFactor,
      mobile: false,
      screenWidth: this.width,
      screenHeight: this.height,
    });
    // 记录页面最早期的错误（脚本执行前注入）
    await this.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `window.__qaErrors=[];(function(){
        window.addEventListener('error',function(e){try{window.__qaErrors.push({type:'error',message:String(e.message||e.error||''),source:String(e.filename||''),line:e.lineno||0});}catch(_){}});
        window.addEventListener('unhandledrejection',function(e){try{var r=e.reason;window.__qaErrors.push({type:'rejection',message:String(r&&r.stack||r||'')});}catch(_){}});
      })();`,
    });
    // 允许下载
    try {
      // 浏览器级命令，不带 sessionId；独立 context 时只作用于该 context
      const dlParams = { behavior: 'allow', downloadPath: DOWNLOADS_DIR, eventsEnabled: true };
      if (this.browserContextId) dlParams.browserContextId = this.browserContextId;
      await this.send('Browser.setDownloadBehavior', dlParams, null);
    } catch {
      await this.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DOWNLOADS_DIR }).catch(() => {});
    }
    return this;
  }

  async _onMessage(ev) {
    let msg;
    try {
      msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8'));
    } catch {
      return;
    }
    if (msg.id && this.pending.has(msg.id)) {
      const { resolve, reject } = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.message || 'CDP error'}${msg.error.data ? ' — ' + msg.error.data : ''}`));
      else resolve(msg.result);
      return;
    }
    if (msg.method) this._handleEvent(msg);
  }

  _handleEvent(msg) {
    const { method, params = {} } = msg;
    if (method === 'Runtime.consoleAPICalled') {
      const type = params.type;
      const text = (params.args || [])
        .map((a) => {
          if (a.value !== undefined) return typeof a.value === 'string' ? a.value : JSON.stringify(a.value);
          if (a.description !== undefined) return a.description;
          if (a.unserializableValue !== undefined) return String(a.unserializableValue);
          return '';
        })
        .join(' ');
      const rec = { type, text, url: params.stackTrace && params.stackTrace.callFrames && params.stackTrace.callFrames[0] ? params.stackTrace.callFrames[0].url : '' };
      this.consoleMessages.push(rec);
    } else if (method === 'Runtime.exceptionThrown') {
      const d = params.exceptionDetails || {};
      this.pageErrors.push({
        message: d.exception && (d.exception.description || d.exception.value) ? d.exception.description || String(d.exception.value) : d.text || 'Unknown exception',
        url: d.url || '',
        line: d.lineNumber,
        column: d.columnNumber,
      });
    } else if (method === 'Log.entryAdded') {
      const e = params.entry || {};
      if (e.level === 'error' || e.level === 'warning') {
        this.logErrors.push({ level: e.level, text: e.text || '', url: e.url || '', source: e.source || '' });
      }
    } else if (method === 'Network.responseReceived') {
      const r = params.response || {};
      if (r.status >= 400) {
        this.httpErrors.push({ status: r.status, url: r.url, type: params.type || '' });
      }
    } else if (method === 'Network.loadingFailed') {
      if (!params.canceled) {
        this.failedRequests.push({ errorText: params.errorText || '', requestId: params.requestId || '', type: params.type || '' });
      }
    } else if (method === 'Page.javascriptDialogOpening') {
      this.dialogs.push({ type: params.type, message: params.message });
      // 自动接受 confirm/alert，避免阻塞
      this.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    } else if (method === 'Browser.downloadWillBegin') {
      this.downloadStateById.set(params.guid, {
        guid: params.guid,
        suggestedFilename: params.suggestedFilename,
        state: 'inProgress',
        receivedBytes: 0,
        totalBytes: 0,
      });
    } else if (method === 'Browser.downloadProgress') {
      const cur = this.downloadStateById.get(params.guid) || { guid: params.guid };
      Object.assign(cur, params);
      this.downloadStateById.set(params.guid, cur);
      if (params.state === 'completed') {
        this.completedDownloads.push({ ...cur });
      }
    }
    // 事件等待器
    for (const w of this._eventWaiters.slice()) {
      if (w.method === method) {
        this._eventWaiters.splice(this._eventWaiters.indexOf(w), 1);
        w.resolve(params);
      }
    }
  }

  send(method, params = {}, sessionId = this.sessionId, timeoutMs = 45000) {
    if (this._closed) return Promise.reject(new Error('驱动已关闭'));
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP 命令超时 (${timeoutMs}ms): ${method}`));
        }
      }, timeoutMs);
      const settle = (fn) => (v) => {
        clearTimeout(timer);
        fn(v);
      };
      this.pending.set(id, { resolve: settle(resolve), reject: settle(reject) });
      try {
        this.ws.send(JSON.stringify(payload));
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err);
      }
    });
  }

  // ---------- navigation ----------
  async goto(url, { timeout = 20000, settle = 200 } = {}) {
    let loadResolve;
    const loadPromise = new Promise((resolve) => (loadResolve = resolve));
    const waiter = { method: 'Page.loadEventFired', resolve: loadResolve };
    this._eventWaiters.push(waiter);
    const nav = await this.send('Page.navigate', { url });
    if (nav.errorText) throw new Error(`导航失败: ${nav.errorText}`);
    await Promise.race([loadPromise, sleep(timeout)]);
    const idx = this._eventWaiters.indexOf(waiter);
    if (idx >= 0) this._eventWaiters.splice(idx, 1);
    // 等 readyState 完成（SPA 可能晚一点）
    const start = Date.now();
    while (Date.now() - start < 8000) {
      try {
        const state = await this.evaluate('document.readyState');
        if (state === 'complete') break;
      } catch {
        /* context swapping */
      }
      await sleep(50);
    }
    await sleep(settle);
  }

  async reload({ settle = 500 } = {}) {
    await this.send('Page.reload', { ignoreCache: true });
    const start = Date.now();
    while (Date.now() - start < 10000) {
      try {
        const state = await this.evaluate('document.readyState');
        if (state === 'complete') break;
      } catch {
        /* swapping */
      }
      await sleep(100);
    }
    await sleep(settle);
  }

  async setViewport(width, height, { deviceScaleFactor = this.deviceScaleFactor } = {}) {
    this.width = width;
    this.height = height;
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor,
      mobile: false,
      screenWidth: width,
      screenHeight: height,
    });
    await sleep(200);
  }

  // ---------- evaluate ----------
  async evaluate(expression, { awaitPromise = true, timeout = 30000 } = {}) {
    const isFn = typeof expression === 'function';
    const expr = isFn ? `(${expression.toString()})()` : String(expression);
    const res = await Promise.race([
      this.send('Runtime.evaluate', {
        expression: expr,
        awaitPromise,
        returnByValue: true,
        userGesture: true,
        timeout,
      }),
      sleep(timeout + 2000).then(() => ({ __timeout: true })),
    ]);
    if (res.__timeout) throw new Error('evaluate 超时');
    if (res.exceptionDetails) {
      const d = res.exceptionDetails;
      const desc =
        (d.exception && (d.exception.description || d.exception.value)) || d.text || 'evaluate 异常';
      throw new Error(`evaluate 异常: ${desc}`);
    }
    return res.result ? res.result.value : undefined;
  }

  async evalJSON(expression) {
    const v = await this.evaluate(expression);
    return v;
  }

  async call(fn, ...args) {
    return this.evaluate(`(${fn.toString()})(${args.map((a) => JSON.stringify(a)).join(',')})`);
  }

  // ---------- element targeting ----------
  async _resolveRect(target, { index = 0, scroll = true } = {}) {
    const targetJson = JSON.stringify(target);
    return this.evaluate(`(() => {
      const target = ${targetJson};
      const index = ${Number(index) || 0};
      let els = [];
      if (typeof target === 'string') {
        els = Array.from(document.querySelectorAll(target));
      } else if (target && typeof target === 'object') {
        const sel = target.selector || 'button, a, [role="button"], label, [role="tab"], [role="menuitem"], li, [data-action], summary';
        els = Array.from(document.querySelectorAll(sel));
        const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim();
        const want = norm(target.text);
        els = els.filter((el) => {
          const t = norm(el.textContent);
          const aria = norm(el.getAttribute('aria-label'));
          const title = norm(el.getAttribute('title'));
          if (target.exact) return t === want || aria === want || title === want;
          return t.includes(want) || aria.includes(want) || title.includes(want);
        });
      }
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
      };
      const shown = els.filter(visible);
      const el = shown[index] || els[index];
      if (!el) return { ok: false, count: els.length, visible: shown.length, sample: els.slice(0, 8).map((e) => (e.textContent || e.getAttribute('aria-label') || e.id || e.className || '').toString().replace(/\\s+/g, ' ').trim().slice(0, 40)) };
      if (${scroll ? 'true' : 'false'}) el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      const r = el.getBoundingClientRect();
      return { ok: true, x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, top: r.top, width: r.width, height: r.height, tag: el.tagName, text: (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 60) };
    })()`);
  }

  async _rect(target, opts = {}) {
    const r = await this._resolveRect(target, opts);
    if (!r || !r.ok) {
      const label = typeof target === 'string' ? target : `text "${target && target.text}"`;
      const extra = r && r.sample && r.sample.length ? `；可见候选: ${JSON.stringify(r.sample)}` : '';
      throw new Error(`找不到可点击元素: ${label} (匹配数 ${r ? r.count : 0}, 可见 ${r ? r.visible : 0})${extra}`);
    }
    return r;
  }

  // ---------- mouse ----------
  async mouseMove(x, y, { buttons = 0, button = 'none' } = {}) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button, buttons, pointerType: 'mouse' });
  }

  async mouseDown(x, y, { button = 'left', clickCount = 1 } = {}) {
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, buttons: button === 'left' ? 1 : 0, clickCount, pointerType: 'mouse' });
  }

  async mouseUp(x, y, { button = 'left', clickCount = 1 } = {}) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, buttons: 0, clickCount, pointerType: 'mouse' });
  }

  async clickAt(x, y, { button = 'left', clickCount = 1 } = {}) {
    await this.mouseMove(x, y);
    await this.mouseDown(x, y, { button, clickCount });
    await this.mouseUp(x, y, { button, clickCount });
    await sleep(60);
  }

  async click(target, { index = 0, timeout = 6000, scroll = true, button = 'left', clickCount = 1, waitApply = 80 } = {}) {
    // 若目标尚未出现，先等待
    const start = Date.now();
    let r;
    for (;;) {
      r = await this._resolveRect(target, { index, scroll });
      if (r && r.ok) break;
      if (Date.now() - start > timeout) {
        await this._rect(target, { index, scroll }); // 抛出带候选的详细错误
      }
      await sleep(100);
    }
    await this.mouseMove(r.x, r.y);
    await sleep(30);
    await this.mouseDown(r.x, r.y, { button, clickCount });
    await this.mouseUp(r.x, r.y, { button, clickCount });
    await sleep(waitApply);
    return r;
  }

  async doubleClick(target, opts = {}) {
    await this.click(target, { ...opts, clickCount: 1 });
    await sleep(60);
    const r = await this._resolveRect(target, { index: opts.index || 0, scroll: opts.scroll !== false });
    await this.clickAt(r.x, r.y, { clickCount: 2 });
    await sleep(120);
  }

  async hover(target, { index = 0 } = {}) {
    const r = await this._rect(target, { index });
    await this.mouseMove(r.x, r.y);
    await sleep(120);
    return r;
  }

  async wheel(target, { deltaY = -120, deltaX = 0, index = 0 } = {}) {
    const r = await this._rect(target, { index });
    await this.mouseMove(r.x, r.y);
    await sleep(40);
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: r.x,
      y: r.y,
      deltaX,
      deltaY,
      modifiers: 0,
      pointerType: 'mouse',
    });
    await sleep(150);
    return r;
  }

  async drag(target, { dx = 0, dy = 0, to = null, steps = 12, index = 0, holdMs = 120, settle = 150 } = {}) {
    const r = await this._rect(target, { index });
    const sx = r.x;
    const sy = r.y;
    let ex = sx + dx;
    let ey = sy + dy;
    if (to) {
      if (typeof to === 'string' || (to && !('x' in to))) {
        const tr = await this._rect(to, { index: 0 });
        ex = tr.x + (to.offsetX || 0);
        ey = tr.y + (to.offsetY || 0);
      } else {
        ex = to.x;
        ey = to.y;
      }
    }
    await this.mouseMove(sx, sy);
    await sleep(40);
    await this.mouseDown(sx, sy);
    await sleep(holdMs);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      await this.mouseMove(sx + (ex - sx) * t, sy + (ey - sy) * t, { buttons: 1, button: 'left' });
      await sleep(16);
    }
    await sleep(60);
    await this.mouseUp(ex, ey);
    await sleep(settle);
    return { from: { x: sx, y: sy }, to: { x: ex, y: ey } };
  }

  // ---------- keyboard ----------
  async press(chord) {
    const { key, modifiers } = parseChord(chord);
    const def = keyDef(key, modifiers);
    const base = {
      key: def.key,
      code: def.code,
      windowsVirtualKeyCode: def.vk,
      nativeVirtualKeyCode: def.vk,
      modifiers: def.modifiers,
    };
    await this.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
    if (def.text) {
      await this.send('Input.dispatchKeyEvent', {
        type: 'char',
        ...base,
        text: def.text,
        unmodifiedText: def.text,
      });
    }
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    await sleep(60);
  }

  async type(target, text, { clear = true, index = 0, delay = 25, timeout = 6000 } = {}) {
    if (target) await this.click(target, { index, timeout, waitApply: 100 });
    if (clear) {
      await this.press('Control+a');
      await this.press('Backspace');
    }
    // 用 insertText，支持中文
    if (text) {
      await this.send('Input.insertText', { text: String(text) });
      await sleep(delay);
    }
    await sleep(80);
  }

  async focus(target, { index = 0 } = {}) {
    const r = await this._rect(target, { index });
    await this.clickAt(r.x, r.y);
    await sleep(80);
  }

  // 给 <input type="file"> 直接设置本地文件（用于导入 JSON / 上传卡图）
  async setFileInput(selector, files) {
    const list = (Array.isArray(files) ? files : [files]).map((f) => path.resolve(f));
    await this.send('DOM.enable');
    const { root } = await this.send('DOM.getDocument', { depth: 1 });
    const { nodeId } = await this.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    if (!nodeId) throw new Error(`setFileInput: 找不到 ${selector}`);
    await this.send('DOM.setFileInputFiles', { files: list, nodeId });
    await sleep(300);
  }

  // ---------- waits ----------
  async waitFor(selector, { timeout = 8000, visible = false, interval = 80 } = {}) {
    const start = Date.now();
    for (;;) {
      let ok = false;
      try {
        ok = await this.evaluate(`(() => {
          const el = document.querySelector(${JSON.stringify(selector)});
          if (!el) return false;
          if (!${visible}) return true;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
        })()`);
      } catch {
        /* context swap */
      }
      if (ok) return true;
      if (Date.now() - start > timeout) throw new Error(`waitFor 超时: ${selector}${visible ? ' (visible)' : ''}`);
      await sleep(interval);
    }
  }

  async waitForFunction(expression, { timeout = 8000, interval = 80, label = '' } = {}) {
    const start = Date.now();
    const isFn = typeof expression === 'function';
    const expr = isFn ? `(${expression.toString()})()` : String(expression);
    for (;;) {
      try {
        const ok = await this.evaluate(`(() => { try { return !!(${expr}); } catch (e) { return false; } })()`);
        if (ok) return true;
      } catch {
        /* context swap */
      }
      if (Date.now() - start > timeout) throw new Error(`waitForFunction 超时${label ? ': ' + label : ''}`);
      await sleep(interval);
    }
  }

  async waitForText(text, { selector = 'body', timeout = 6000 } = {}) {
    return this.waitForFunction(
      `(document.querySelector(${JSON.stringify(selector)}) || document.body).innerText.includes(${JSON.stringify(text)})`,
      { timeout, label: `text "${text}"` },
    );
  }

  async waitForGone(selector, { timeout = 6000 } = {}) {
    return this.waitForFunction(`!document.querySelector(${JSON.stringify(selector)})`, { timeout, label: `gone ${selector}` });
  }

  // ---------- screenshots ----------
  async screenshot(name, { fullPage = false, clip = null, dir = SHOTS_DIR } = {}) {
    await mkdir(dir, { recursive: true });
    const file = path.isAbsolute(name) ? name : path.join(dir, name.endsWith('.png') ? name : `${name}.png`);
    const params = { format: 'png', fromSurface: true, captureBeyondViewport: Boolean(fullPage || clip) };
    if (clip) params.clip = { ...clip, scale: 1 };
    else if (fullPage) {
      const metrics = await this.send('Page.getLayoutMetrics');
      const size = metrics.cssContentSize || metrics.contentSize;
      params.clip = { x: 0, y: 0, width: Math.ceil(size.width), height: Math.ceil(size.height), scale: 1 };
    }
    const { data } = await this.send('Page.captureScreenshot', params);
    await writeFile(file, Buffer.from(data, 'base64'));
    return file;
  }

  // ---------- downloads ----------
  async clearDownloads() {
    await mkdir(DOWNLOADS_DIR, { recursive: true });
    const files = await readdir(DOWNLOADS_DIR).catch(() => []);
    for (const f of files) {
      await rm(path.join(DOWNLOADS_DIR, f), { force: true, recursive: true }).catch(() => {});
    }
    this.completedDownloads = [];
    this.downloadStateById.clear();
  }

  async listDownloads() {
    await mkdir(DOWNLOADS_DIR, { recursive: true });
    const files = await readdir(DOWNLOADS_DIR).catch(() => []);
    const out = [];
    for (const f of files) {
      const st = await stat(path.join(DOWNLOADS_DIR, f)).catch(() => null);
      if (st && st.isFile()) out.push({ name: f, path: path.join(DOWNLOADS_DIR, f), size: st.size, mtimeMs: st.mtimeMs });
    }
    return out.sort((a, b) => a.mtimeMs - b.mtimeMs);
  }

  async waitForDownload({ timeout = 25000, match = null, settle = 400 } = {}) {
    const start = Date.now();
    for (;;) {
      const done = this.completedDownloads.filter((d) => d.state === 'completed' && (!match || (d.suggestedFilename || '').includes(match)));
      if (done.length) {
        // 等文件落地（防止 .crdownload）
        const name = done[0].suggestedFilename;
        for (let i = 0; i < 40; i++) {
          const files = await this.listDownloads();
          // 只接受本次调用之后写入的文件：沙箱内无法清理上一轮由 Chrome 创建的下载（EPERM），
          // 否则同名旧文件会让兜底扫描误判“下载已完成”并取到旧产物。
          const f = files.find((x) => x.name === name && !x.name.endsWith('.crdownload') && x.mtimeMs >= start - 3000);
          if (f) return { ...done[0], file: f };
          await sleep(100);
        }
        return done[0];
      }
      // 兜底：有些 Chrome 版本/浏览器上下文不派发 downloads 事件，直接看目录（仅本次新写入的文件）
      const files = await this.listDownloads();
      const ready = files.filter((f) => !f.name.endsWith('.crdownload') && (!match || f.name.includes(match)) && f.mtimeMs >= start - 3000);
      if (ready.length) {
        const f = ready[ready.length - 1];
        await sleep(150);
        const st = await stat(f.path).catch(() => null);
        if (st && st.size === f.size && st.size > 0) {
          return { state: 'completed', suggestedFilename: f.name, file: { ...f, size: st.size }, viaFs: true };
        }
      }
      if (Date.now() - start > timeout) {
        throw new Error(`下载超时 (${timeout}ms, match=${match})；目录现有: ${files.map((f) => f.name).join(', ') || '(空)'}`);
      }
      await sleep(120);
    }
  }

  // ---------- diagnostics ----------
  async getErrors() {
    let injected = [];
    try {
      injected = await this.evaluate('window.__qaErrors || []');
    } catch {
      /* ignore */
    }
    return {
      consoleErrors: this.consoleMessages.filter((m) => m.type === 'error'),
      consoleWarnings: this.consoleMessages.filter((m) => m.type === 'warning'),
      pageErrors: this.pageErrors,
      injectedErrors: injected,
      logErrors: this.logErrors.filter((l) => l.level === 'error'),
      httpErrors: this.httpErrors,
      failedRequests: this.failedRequests,
    };
  }

  clearErrors() {
    this.consoleMessages = [];
    this.pageErrors = [];
    this.logErrors = [];
    this.failedRequests = [];
    this.httpErrors = [];
    this.evaluate('window.__qaErrors = []').catch(() => {});
  }

  async close() {
    if (this._closed) return;
    this._closed = true;
    if (this.ownsBrowser) {
      try {
        await Promise.race([this.send('Browser.close', {}, null), sleep(1500)]);
      } catch {
        /* ignore */
      }
    } else if (this.targetId) {
      // 外部 Chrome：只关闭本次创建的目标，保留浏览器进程供复用
      this._closed = false;
      try {
        await Promise.race([this.send('Target.closeTarget', { targetId: this.targetId }, null), sleep(1000)]);
      } catch {
        /* ignore */
      }
      if (this.browserContextId) {
        try {
          await Promise.race([this.send('Target.disposeBrowserContext', { browserContextId: this.browserContextId }, null), sleep(1000)]);
        } catch {
          /* ignore */
        }
      }
      this._closed = true;
    }
    try {
      this.ws && this.ws.close();
    } catch {
      /* ignore */
    }
    if (this.ownsBrowser && this.proc && this.proc.exitCode === null) {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(this.proc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
      } else {
        try {
          this.proc.kill('SIGKILL');
        } catch {
          /* ignore */
        }
      }
    }
    await sleep(200);
    if (this.ownsBrowser && this.profileDir) {
      for (let i = 0; i < 4; i++) {
        try {
          await rm(this.profileDir, { recursive: true, force: true });
          break;
        } catch {
          await sleep(250);
        }
      }
    }
  }
}

export async function createDriver(options = {}) {
  const d = new CdpDriver(options);
  await d.launch();
  return d;
}

export default createDriver;
