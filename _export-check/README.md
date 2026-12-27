# 导出模块自测（exporter）

对应源码：`src/export.js`、`src/zip.js`。本目录只做自测，不参与应用运行。

## 运行

本机 DSH 沙箱禁止 Chrome/Edge/Firefox 创建命名管道，沙箱内无法启动浏览器，因此 `run.mjs` 默认连接**已在沙箱外启动**的 headless Chrome（Lead 为导出测试单独分配 **CDP 9224**；`9222` 是 verifier 的，`9223` 是 artisan 的，勿占用）。

```powershell
cd card-studio
node _export-check/run.mjs                 # 默认连接 127.0.0.1:9224
$env:CDP_PORT=9224; node _export-check/run.mjs   # 或显式指定端口
```

- 每次运行会创建一个**独立 browser context + 新 tab**，只关闭自己的 target/context，不触碰别人页面；外部 Chrome 保持运行。
- 连不上外部端口时，脚本会尝试本地启动 Chrome（`--single-process` 兜底；仅普通本机环境可用）。
- 依赖：Node 22+（内置 `WebSocket`/`fetch`/`zlib.crc32`）、本机 Chrome 159、Windows PowerShell `Expand-Archive`。

产物在 `out/`，汇总在 `out/report.md` / `out/report.json`（含每项详情、堆栈、文件清单）。

## 覆盖范围（当前 31 项浏览器测试 + 11 项额外校验，全部通过）

| 范围 | 验证内容 |
| --- | --- |
| PNG 导出 | `scale=1/2/3` → 750×1050 / 1500×2100 / 2250×3150；PNG 签名/IHDR/IEND；非空白、不透明、色阶；透明底 + `background`；并发队列；错误路径（空输入/坏 SVG/外部资源/超时） |
| 中文字体 | `document.fonts.check` 系统字体可用；Noto Serif SC vs SimSun、Noto Sans SC vs Microsoft YaHei 实际像素差异（证明 Noto 真正生效）；`out/png/font-proof-*.png` |
| 内联上传图 | `<image href="data:image/png;base64,…">` 四象限颜色逐点校验（SVG 自造样例 + 真实 render.js `art.upload`） |
| 真实 render.js | `_export-check/real-sample.svg` PNG 2x（圆角外透明 alpha=0）；`SAMPLE_DECK` 8 张卡逐张 2x 导出（fullart/archive/relic 三种版式）；c-astral 3x 耗时；8 张真实拼版 1 页；真实 ZIP（4 卡 PNG+SVG + deck.json + README） |
| ZIP | store-only 头字段（method 0、UTF-8 flag 0x0800、本地头/中央目录 CRC 一致、DOS 目录属性）；`folders:true` 自动补父目录且不重复；显式文件夹项；Blob 条目；空归档；重名/`..`/空名/非法数据拒绝；**PowerShell `Expand-Archive` 实测解压**，中英文/空格/`·`/嵌套目录逐字节一致 |
| 拼版 HTML | 10 张=2 页(9+1)、9 张=1 页、18 张=2 页、0 张空状态；页眉牌组名/副标题/「第 x / y 页」；`@page { size: A4; margin: 8mm; }` / `@media print`；HTML 转义；XML 声明剥离；缺卡面占位；iframe 几何 = A4 210×297mm、卡面 60×84mm（5:7）、3×3 布局 |
| 打印/PDF | `Page.printToPDF`（preferCSSPageSize）：10 张=2 页、9 张=1 页、真实 8 张=1 页，无溢出空白页；`out/pdf/*.pdf`；`out/screens/print-preview-*.png`（屏幕+打印媒体仿真） |
| openPrintSheet | 弹窗被拦截→false；空 HTML→false；写入异常→false 并 close；`readyState=loading` 等 load 后再 print；fake 事件顺序 write→close→focus→print；**真实弹窗**（CDP userGesture）内脚本覆盖 `print` 记录调用，标题变 `printed`、events `["load","print"]` |
| 下载 | 锚点 `download`/`href`/`rel`、MIME、UTF-8 内容；**真实下载** JSON/TXT 落盘并逐字节比对（下载目录在系统临时目录） |
| sanitizeFilename | Windows 非法字符、全角标点/中文/`·`保留、CON/AUX/LPT1 保留名、首尾点/空格、超长截断保留扩展名 |

## 说明 / 注意

- **下载目录**：Chrome 会给下载目录加「Everyone 拒绝删除」ACL（实测），所以 `run.mjs` 把下载目录放在系统临时目录 `%TEMP%/cardwright-export-downloads-<ts>`；`out/downloads/` 是早期实验残留（被 ACL 锁定，可忽略/由有权限者清理）。
- **`real-sample.svg` 是 Lead 生成的静态样例**（其能力描述是基于近似宽度换行的早期版本，长行末尾有裁切）；当前 `render.js` 重新渲染的 `c-astral` 文本完整。回归同时覆盖静态样例与当前 render.js 实渲染。
- **拼版重复 id**：`a-<artKey>-` 是 art.js 跨卡共享卡图 defs（Lead 约定允许；同一卡图多卡时定义相同）；`test.js` 只强制 render.js 的 uid 前缀 id 不重复，`a-*` 重复单独记录（当前为 0）。artisan 已修复此前 `a-ember-glow`/`a-clock-glow`/`a-void-glow` 的 gradient/filter 重名。
- **openPrintSheet 必须在用户点击的同步调用栈里调用**（中间不能 `await`），否则可能被弹窗拦截而返回 `false`。
- 拼版同页多卡请给 `renderCardSvg` 传按卡唯一的 `uid`（如 `print-card-01`），否则 pattern/clip 等 id 会冲突。

## 文件

- `test.html` / `test.js`：浏览器端测试页（结果渲染在页面 + `window.__EXPORT_CHECK__`）。
- `serve.mjs`：零依赖静态服务器 + `POST /__save?path=…` 落盘（仅测试用，默认端口 4174）。
- `run.mjs`：CDP 驱动（外部 Chrome 9224 / 独立 context）+ 截图 + PDF + Expand-Archive + 报告。
- `out/`：产物（PNG/ZIP/HTML/PDF/截图/解压结果/报告）。
- `check-ids.mjs`：不依赖浏览器的 SVG id 体检（`node _export-check/check-ids.mjs`）——单卡 id 唯一、`url(#id)` 引用有定义、8 张示例卡同页拼版跨卡无重复、8 个卡图 key 齐全。
- `real-sample.svg`：Lead 提供的真实样例（勿改）。
