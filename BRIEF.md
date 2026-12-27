# 牌匠 CARDWRIGHT — 团队协作简报

> 桌游卡牌设计工作台。一个可在浏览器中直接使用的卡牌制作工坊：挑选版式与卡图、调整纹样、编辑文字区、添加能力与特性、自由拖拽文字块，并导出 PNG / 整套 ZIP / 可打印拼版。

产品中文名：**牌匠**；英文：**CARDWRIGHT**；默认牌组：**《星陨纪元》**（MYRIA · 第一幕）。
视觉方向：深色工作台（墨蓝黑 + 黄铜金 + 纸感卡面），像一件精致的桌面出版工具，而不是通用后台。
技术约束：**零外部依赖**，原生 ES Modules + SVG + CSS；Node 静态服务器；无需联网，不引用外部字体/图片 URL。
字体：系统已装 `Noto Serif SC`、`Noto Sans SC`、`Palatino Linotype`、`Georgia`、`JetBrains Mono`，直接使用这些字体族并带中文回退。

## 运行

```
cd card-studio
node server.mjs          # http://127.0.0.1:4173
```

Lead 负责 `server.mjs` 与最终集成。

## 文件所有权（严格不要越界写）

| 负责人 | 文件 |
| --- | --- |
| lead | `index.html`、`server.mjs`、`src/app.js`、`src/render.js`、`src/icons.js`、`src/styles.css`、`README.md`、`BRIEF.md` |
| artisan | `src/art.js`；可在 `_art-check/` 下放预览与截图 |
| lorekeeper | `src/presets.js` |
| exporter | `src/export.js`、`src/zip.js`；可建 `_export-check/` 自测 |
| verifier | `tools/**`、`qa/**`（不改应用源码，只报告问题） |

## 数据模型（Card）

```js
{
  id: 'c-...',                     // 唯一 id
  title: '星穹织梦者',
  typeLine: '英雄 · 星界',         // 一行，显示在标题上方/下方
  rarity: 'legendary',             // common | uncommon | rare | epic | legendary
  cost: 4,                         // number | null（null = 不显示费用）
  attack: 5,                       // number | null
  health: 7,                       // number | null
  layout: 'fullart',               // fullart（满幅）| archive（典藏拱窗）| relic（圆章藏品）
  theme: 'midnight',               // midnight 星夜 | ember 赤烬 | verdant 苍森 | frost 霜境 | ivory 古籍
  collection: '星陨纪元 · 星穹篇', // 卡面顶部小字（系列/阵营）
  footer: 'MYRIA · 001/120 · 绘：砚青',
  flavor: '她以群星为线，缝合每一个尚未发生的夜晚。',
  art: {
    asset: 'astral',               // 内置卡图 key；null 时透明/底色
    upload: null,                  // 用户上传的 data URL，优先级高于 asset
    shape: 'arch',                 // arch | rounded | circle（fullart 下忽略）
    zoom: 1,                       // 1 ~ 2
    x: 0, y: 0                     // 焦点偏移 -1 ~ 1
  },
  pattern: 'stars',                // none | stars | constellation | runes | clouds | waves | grid | floral | circuit
  patternOpacity: 0.22,            // 0 ~ 0.6
  traits: ['星界', '预言'],        // 0~5 个短标签
  abilities: [                     // 0~4 条能力
    { icon: 'star', name: '星轨编织', text: '……' }
  ],
  customTexts: [                   // 自由文字层，可拖拽
    { id: 't-...', text: '限定版', x: 560, y: 960, width: 140, fontSize: 20,
      font: 'serif', color: '#f3d79b', weight: 700, italic: false,
      align: 'center', letterSpacing: 1, hidden: false }
  ],
  hidden: []                       // 隐藏的内置图层 id，如 ['cost', 'flavor']；自由文字用 hidden 字段
}
```

内置图层 id：`art`、`pattern`、`cost`、`stats`、`rarity`、`title`、`typeLine`、`traits`、`abilities`、`flavor`、`footer`、`collection`、`custom:<id>`。

## 固定常量

- 布局：`fullart` 满幅、`archive` 典藏拱窗、`relic` 圆章藏品。
- 主题：`midnight`、`ember`、`verdant`、`frost`、`ivory`。
- 卡图 key（8 个，固定）：`astral` 星穹回响、`ember` 赤烬王座、`verdant` 苍森低语、`tide` 潮汐挽歌、`frost` 霜境孤塔、`clockwork` 齿轮之心、`void` 深渊回响、`sakura` 绯樱秘境。
- 能力图标 id（24 个，固定）：`spark`、`flame`、`leaf`、`star`、`moon`、`sword`、`shield`、`heart`、`eye`、`skull`、`bolt`、`compass`、`key`、`crown`、`feather`、`drop`、`book`、`coin`、`wind`、`sun`、`wave`、`clock`、`root`、`claw`。
- 稀有度：`common` 普通、`uncommon` 精良、`rare` 稀有、`epic` 史诗、`legendary` 传说。
- 纹样：`none`、`stars`、`constellation`、`runes`、`clouds`、`waves`、`grid`、`floral`、`circuit`。

## 模块接口

### `src/art.js`（artisan）

```js
export const ART_ORDER = ['astral', 'ember', 'verdant', 'tide', 'frost', 'clockwork', 'void', 'sakura'];
export const ART = {
  astral: {
    id: 'astral', name: '星穹回响', en: 'ASTRAL ECHO', mood: '星夜 / 观星 / 命运',
    body: `<defs>…</defs>…`   // 600×800 坐标系内的 SVG 片段；不要带外层 <svg>
  },
  // …
};
```

要求：

- `body` 会被塞进 `<svg viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice">`，填满 750×1050 满幅卡，以及典藏版的拱形窗（约裁中间 630×500 的区域）。
- 所有 defs id 必须带唯一前缀 `a-<key>-`（例如 `a-astral-sky`），避免不同卡图/缩略图同屏冲突；不要用 `<style>`、脚本、外链、`<foreignObject>`、文本。
- 用渐变、模糊、噪声（feTurbulence）、分层剪影、光晕等做出有氛围的原创插画。主体落在中间安全区（x 70–530、y 180–650）。
- 整体偏中深色调，让卡面浅色标题和正文可读；避免大面积刺眼纯白。单张卡图建议 60–150 行，但质量优先。
- 自测：写一个 `_art-check/preview.html` 同时展示 8 张卡图（600×800 与 630×500 裁切），用 Chrome 无头截图检查后迭代。Chrome 路径：`C:\Program Files\Google\Chrome\Application\chrome.exe`（`--headless=new --screenshot=... --window-size=...`）。
- 卡片要求：每个 key 都要有独特、可辨认的构图和色彩，不要 8 张只是换色。不可用文字。

### `src/presets.js`（lorekeeper）

```js
export const RARITY_OPTIONS = [{ id, name }, ...];
export const TRAIT_SUGGESTIONS = ['星界', '预言', ...];
export const DEFAULT_DECK_META = { name: '星陨纪元', subtitle: 'MYRIA · 第一幕', author: '弥夜工坊' };
export const TEMPLATES = [
  {
    id: 'hero', name: '英雄', en: 'HERO', icon: 'crown', blurb: '……',
    defaults: { /* 除 id 外的完整 Card 字段 */ }
  },
  // follower 随从, spell 法术, relic 装备, event 事件
];
export const SAMPLE_DECK = [ /* 8 张完整 Card，含 id */ ];
```

要求：

- 5 个模板 `hero` / `follower` / `spell` / `relic` / `event`，推荐版式：英雄、随从 = `fullart`；法术 = `archive` + arch；装备 = `relic` + circle；事件 = `archive` + rounded。每个模板的 `defaults` 必须字段齐全（无自定义时 `customTexts: []`、`hidden: []`、`art.upload: null` 等）。
- 8 张示例卡，每张使用不同的内置卡图；至少覆盖 3 种版式、4 种主题；第一张必须是 `id: 'c-astral'` 的《星穹织梦者》（英雄、fullart、midnight、astral，费用 4、攻击 5、生命 7），它在首屏展示，必须最出彩。
- 示例卡文案：中文，有世界观和诗意，能力名 + 描述清楚，像真实桌游；每张 1–2 个能力，特性 2–4 个，风味文字 ≤ 24 个汉字（一行放得下）；能力描述每条约 25–48 字，确保在卡面文本框可读。避免任何“测试”“示例”“Lorem”字样。
- 页脚用 `MYRIA · 001/120 · 绘：砚青` 这样的编号格式，8 张编号不同。
- 稀有度合理分布（普通～传说都有），不要全是传说。
- 纯数据模块，不 import 其它文件、不访问 DOM。
- 注意：内容不依赖主题/版式细节，Lead 的渲染器会适配。卡图 key 只能用上述 8 个；能力 icon 只能用上述 24 个。

### `src/export.js` + `src/zip.js`（exporter）

`src/export.js` 导出：

```js
export async function svgMarkupToPng(svgMarkup, { scale = 2, width = 750, height = 1050 } = {}) // -> Promise<Blob>
export function downloadBlob(blob, filename)
export function downloadText(text, filename, mime = 'application/json')
export async function createZip(entries)  // entries: [{ name, data: Uint8Array|string }]，store 模式 ZIP，UTF-8 文件名
export function buildPrintSheetHtml({ cards, deckName, subtitle }) // cards: [{ title, svgMarkup }]，A4 3×3 拼版 HTML
export function openPrintSheet(html) // window.open + document.write + 等待加载后 window.print()；被拦截返回 false 或抛错由 Lead 处理
export function sanitizeFilename(name)
```

要求：

- `svgMarkupToPng`：接收渲染器产出的完整 SVG 字符串（含 xmlns/viewBox、系统字体 font-family、内联卡图、data URL 图片）；用 `<img>` + canvas 光栅化，不依赖 html2canvas 或网络。返回 PNG Blob；尺寸 = width*scale × height*scale。需处理跨源污染、图片加载失败、超时。可在 SVG 中注入导出用 `<style>`（如 `text-rendering`），但不能改变视觉。
- `createZip`：自实现 store-only ZIP（CRC32、local file header、central directory、EOCD、UTF-8 flag 0x0800），带文件夹项可选；Blob 类型 `application/zip`。要在 Windows 资源管理器 / PowerShell `Expand-Archive` 可正常解压。
- `buildPrintSheetHtml`：A4 竖版，3 列 × 3 行，卡面 60×84mm 左右，保留 5:7 比例、裁切线/虚线边、页眉（牌组名、页码）、`@media print` 隐藏非必要内容、`@page { size: A4; margin: 8mm }`；卡面复用内联 SVG 字符串。
- 自测：在 `_export-check/` 写测试页，用 Chrome 无头模式或 CDP 验证 PNG 尺寸/非空白、ZIP 可解压、打印 HTML 结构；把验证结果汇报 Lead。
- 不要修改 `app.js`/`render.js`；Lead 会把模块接进导出弹窗和工具条。接口如需调整请消息 Lead。

### `tools/**` + `qa/**`（verifier）

- 用 Node 内置 WebSocket 写轻量 CDP 驱动 `tools/cdp.mjs`（启动本机 Chrome 无头、连接、导航、执行 JS、点击、输入、拖拽、截图、下载验证），以及端到端脚本（可叫 `tools/smoke.mjs` / `tools/qa.mjs`）。不安装 npm 包、不联网。
- 应用地址：`http://127.0.0.1:4173`（Lead 启动）。一开始可能还是占位页，先搭好驱动；应用可用后全面验收。
- 验收清单：首屏无 console error / 资源 404；8 张示例卡全部渲染；切换卡牌；编辑标题/类型/费用/攻击/生命/风味 → 画布与缩略图同步；添加/删除特性；添加/编辑/删除能力；添加自由文字、拖拽移动、改字体/字号/颜色/对齐；切换主题/版式/卡图/纹样/卡图缩放；模板画廊新建卡牌；复制、删除、撤销/重做；预览弹窗与 Esc；导出 PNG（尺寸、非空、中文字体正常）、整套 ZIP（可解压、数量）、JSON 导出与导入；刷新后 localStorage 恢复；快捷键；1440×900 与 1920×1080 布局无溢出遮挡。
- 截图存 `qa/shots/`，问题写 `qa/report.md`（按严重级别、复现步骤、截图），并用消息把 P0/P1 问题发给 Lead；不要直接改应用源码。
- 视觉检查用 `read_image` 查看截图，关注错位、文字截断、对比度、卡片是否精致。

## 协作约定

- 先看 `BRIEF.md`，按所有权写文件；需要修改他人文件时先消息对方或 Lead。
- 共享任务板：领取分配给自己的任务（`team_task_list` / `team_task_get` / `team_task_update`）。
- 有接口疑问或发现阻塞，立刻用 `send_message` 通知 lead，不要等全部做完。
- 完成后汇报：做了什么、验证结果/截图路径、遗留问题。
