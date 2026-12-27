// 驱动自测：本地临时 HTTP 页，验证 evaluate / click / type / drag / screenshot / download
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createDriver, sleep } from './cdp.mjs';

const HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;background:#10131c;color:#eee8da;font-family:'Noto Sans SC',sans-serif;padding:40px}
button{font-size:16px;padding:10px 20px;margin:8px;background:#c9a45c;border:0;border-radius:6px}
input{font-size:16px;padding:8px;margin:8px;width:260px}
#pad{position:relative;width:500px;height:200px;background:#1d2333;margin-top:20px;border:1px solid #333}
#box{position:absolute;left:20px;top:20px;width:80px;height:80px;background:#e0b96a;border-radius:8px;touch-action:none;cursor:grab}
</style></head><body>
<h1>驱动自测页</h1>
<button id="btn" onclick="document.getElementById('out').textContent='clicked:'+(window.n=(window.n||0)+1)">点击我</button>
<input id="name" placeholder="名字" />
<div id="out">未点击</div>
<div id="pad"><div id="box"></div></div>
<button id="dl">下载</button>
<script>
document.getElementById('dl').addEventListener('click', () => {
  const b = new Blob(['hello cardwright'], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = window.URL.createObjectURL(b);
  a.download = 'selftest-下载.txt';
  document.body.appendChild(a);
  a.click();
  a.remove();
});
let drag=null;
const box=document.getElementById('box');
box.addEventListener('pointerdown',e=>{drag={sx:e.clientX,sy:e.clientY,l:parseFloat(box.style.left)||20,t:parseFloat(box.style.top)||20};box.setPointerCapture(e.pointerId);});
box.addEventListener('pointermove',e=>{if(!drag)return;box.style.left=(drag.l+e.clientX-drag.sx)+'px';box.style.top=(drag.t+e.clientY-drag.sy)+'px';});
box.addEventListener('pointerup',()=>{drag=null;});
window.addEventListener('keydown',e=>{if(e.key==='Escape')window.escPressed=(window.escPressed||0)+1;});
</script></body></html>`;

const server = http.createServer((req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(HTML);
  } else if (req.url === '/favicon.ico') {
    res.writeHead(404);
    res.end();
  } else {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const url = `http://127.0.0.1:${port}/`;

const results = [];
const check = (name, cond, detail = '') => {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

const d = await createDriver({ width: 1000, height: 700, remotePort: process.env.CDP_PORT ? Number(process.env.CDP_PORT) : null });
try {
  await d.goto(url);
  await d.waitFor('#btn');
  check('导航 + evaluate', (await d.evaluate('document.title')) === '', 'title empty');
  check('evaluate 中文', (await d.evaluate('document.querySelector("h1").textContent')) === '驱动自测页');

  await d.click('#btn');
  await d.click('#btn');
  check('click 两次', (await d.evaluate('document.getElementById("out").textContent')) === 'clicked:2');

  await d.type('#name', '星穹织梦者');
  check('type 中文', (await d.evaluate('document.getElementById("name").value')) === '星穹织梦者');

  await d.type('#name', 'ABC');
  check('type 清空后输入', (await d.evaluate('document.getElementById("name").value')) === 'ABC');

  const before = await d.evaluate('({left:document.getElementById("box").offsetLeft,top:document.getElementById("box").offsetTop})');
  await d.drag('#box', { dx: 150, dy: 60 });
  const after = await d.evaluate('({left:document.getElementById("box").offsetLeft,top:document.getElementById("box").offsetTop})');
  check('drag 位移', Math.abs(after.left - before.left - 150) <= 2 && Math.abs(after.top - before.top - 60) <= 2, `${JSON.stringify(before)} -> ${JSON.stringify(after)}`);

  await d.press('Escape');
  check('press Escape', (await d.evaluate('window.escPressed')) === 1);
  await d.press('Control+a');
  check('press Control+a 不报错', true);

  const shot = await d.screenshot('_selftest');
  check('screenshot 落盘', (await readFile(shot)).length > 5000, shot);

  await d.clearDownloads();
  await d.click('#dl');
  const dl = await d.waitForDownload({ match: 'selftest', timeout: 10000 });
  const txt = await readFile(dl.file.path, 'utf8');
  check('download 下载内容', txt === 'hello cardwright', dl.file.name + ' / ' + dl.file.size + 'B');

  const errs = await d.getErrors();
  // 故意访问的 favicon 404 不计入
  check('无 console/page error', errs.consoleErrors.length === 0 && errs.pageErrors.length === 0, JSON.stringify(errs.pageErrors));
  check('404 被捕获', errs.httpErrors.some((e) => e.status === 404 && e.url.includes('favicon')), JSON.stringify(errs.httpErrors));
} catch (err) {
  console.error('SELFTEST ERROR:', err && err.stack ? err.stack : err);
  process.exitCode = 1;
} finally {
  await d.close();
  server.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exitCode = 1;
