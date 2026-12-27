# 牌匠 CARDWRIGHT · 浏览器端到端验收报告（verifier）

> 验收对象：**牌匠 CARDWRIGHT** 工作台 `http://127.0.0.1:4173`（`node server.mjs`）
> 验收方式：真实 Chrome（CDP）+ 真实鼠标/键盘/滚轮事件 + DOM/样式断言 + `read_image` 人工查看截图
> **当前最终轮（task-5 自定义模板增量）**：**2026-12-26 00:13:12（Asia/Shanghai）**，**59 / 59 通过，0 失败**（原 44 条回归 + 新增 15 条 T45–T59）
> 前一轮（task-4 基础功能）：2026-12-24 23:10:46，44 / 44 通过（结论保留）
> 结论：**通过验收**。无 P0、无未关闭 P1、无未关闭 P2；BRIEF「验收清单」与「自定义模板」新增需求全部覆盖，无 console error、无资源 404、无失败请求。

| 项目 | 值 |
| --- | --- |
| 最终源码快照 | `app.js` 146,056B / 2026-12-26 00:06:53；`render.js` 62,659B / 2026-12-26 00:06:50；`styles.css` 71,529B / 2026-12-25 23:54:44；`art.js` 150,282B / 2026-12-24 22:45:00（artisan 终版，Lead 确认）；`export.js` 31,994B / 22:33:14；`presets.js` 16,989B / 22:22:54；`icons.js` 11,245B / 2026-12-25 23:49:33；`zip.js` 10,065B / 22:20:40；`README.md` 27,277B / 2026-12-26 00:13:21（文档，不参与运行；完整清单见 `app-snapshot.txt`） |
| 运行环境 | Windows；Node **v26.13.0**；Chrome **159.0.8154.113** headless（由 Lead 在 DSH 沙箱外启动，CDP `127.0.0.1:9222`，本轮 profile `qa/.chrome-templates`）；应用零 npm 依赖、零外部请求 |
| 测试脚本 | `tools/qa.mjs`（**59 条**端到端用例：原 44 + 自定义模板 15 条 T45–T59）+ `tools/cdp.mjs`（零依赖 CDP 驱动）；`tools/smoke.mjs` / `shot.mjs` / `inspect.mjs` / `selftest.mjs` 为辅助工具 |
| 隔离方式 | 每次运行创建**独立 browser context**（独立 localStorage / target），不触碰 Lead 默认上下文与下载目录设置；结束时只关闭自己的 target/context，不关闭外部 Chrome |
| 最终轮耗时 | 59 条用例合计约 264.5s（4.4 分钟；`results.json` 含每条耗时） |
| 最终结果 | `results.json`（59 条全部 pass，无 fail/fatal，`observations=[]`）；`qa-run.log`；`final-errors.json` 中 console/page/injected/log/http/failed/warning 均为 **0** |

---

## 1. 覆盖范围与结果

| 领域 | 用例 | 通过 | 关键断言/证据 |
| --- | --- | --- | --- |
| 首屏 / 示例牌组 / 布局 | T01–T05 | 5/5 | 首屏无 console error/404；8 张示例卡 id/标题/顺序；`svg[data-layout]` ≥ 9；默认 c-astral；1440×900、1920×1080、1024×768 三栏无重叠/无溢出/卡面完整；左栏标题与复制删除按钮不重叠；8 卡逐一切换并截图 |
| 内容 tab 编辑 | T06–T21 | 16/16 | 参考字段核对；标题/类型/费用/攻击/生命/风味 → 画布 + 列表 + 缩略图 + 顶栏；清空费用隐藏徽章与恢复；特性回车添加/重复拦截/按钮添加/5 个上限/删除/撤销重做；能力添加/改名/描述/图标选择器（24 图标）/上移下移/删除/撤销；自由文字添加-自动滚动-输入-拖拽-拉宽-字体/字重/字号/颜色/对齐/斜体-方向键/Shift 微移-Delete-撤销-按钮删除-再撤销-Esc 取消选中；图层 tab 定位/显隐；P2 回归（行标签/meta 实时同步） |
| 卡面 tab | T22–T28 | 7/7 | 5 主题逐一切换；满幅→典藏→圆章→满幅 + 画框形状（arch/rounded/circle）；内置卡图 frost/sakura/ember 切换与 chips/缩略图；纹样 waves/none/stars + 浓度滑杆 + 无纹样禁用；滚轮缩放 1→1.08、焦点滑杆启用/禁用、重置；**卡图拖拽**（满幅 + 典藏 + 圆章：1x 自动放大到 1.14、x/y 变化、再次拖拽、重置）；PNG 上传（画布 `<image href="data:image/…">`、缩略图、上传条、chips、清除后恢复 ember） |
| 卡牌管理 | T29–T30、T43 | 3/3 | 模板画廊 5 套模板、Esc 关闭、法术模板新建（9 张）；复制→副本标题、删除→撤销→重做；删除模板卡回 8 张；删空 7 张→空态（三入口、空画布、0 张）；载入示例牌组→恢复 8 张；撤销→空态、重做→8 张 |
| 刷新持久化 / 快捷键 | T31、T32 | 2/2 | 编辑后刷新：标题/类型/数值/风味/特性/能力/自由文字（样式+位置）/主题/版式/纹样/浓度/上传卡图/activeId 全部恢复；localStorage 内容逐字段核对；Ctrl+E 导出、Ctrl+S 提示、Esc 关闭、Ctrl+Z/Ctrl+Shift+Z、P 预览、? 帮助、←/→ 预览切换、方向键微移、Delete；T44：撤销/重做时 deck-name/subtitle 输入框在保持焦点时跟随恢复 |
| 导出 / 导入 | T33–T37 | 5/5 | PNG 2x/3x：1500×2100 / 2250×3150、PNG 签名/IHDR、文件大小、图片方差（非空白）、中文渲染人工检查；ZIP：`Expand-Archive` 解压成功、8 张 PNG + deck.json + README、1500×2100、标题改名同步、包含自由文字/上传卡图/纹样数据；JSON 源文件字段核对；点击「导入牌组」+ 文件选择 → 牌组替换为 7 张（回归牌组 / QA · 回归 / 导入验证·星穹），自由文字与上传卡图往返保留；清除上传卡图回 ember |
| 预览 / 帮助 / 打印 / 异常导入 | T38–T42 | 5/5 | 预览：P 打开、标题/计数/圆点、←/→、上一张/下一张按钮、圆点跳转、Esc 关闭；帮助弹窗快捷键 7 行与内容、Esc 关闭；打印拼版：toast 提示、新 target 标题「拼版打印 · 回归牌组」、7 张卡 SVG、`@page` A4、60/84mm、第 1/1 页、截图、弹窗关闭；非法 JSON 导入报错且不破坏当前 7 张牌组；最终态 1440/1920/1024 截图与布局复检 |
| **自定义模板（task-5 新增）** | T45–T59 | 15/15 | 顶栏书签入口（有卡启用/无卡禁用/title）；画廊 tabs/计数/空态/保存磁贴/保存按钮；存为模板弹窗（默认名、说明计数、名称 12 字截断、空格名、内置重名、自定义重名、错误即时清除、完整↔占位预览与标签实时切换、Esc 取消、Enter 保存、初始焦点）；完整模板克隆（标题/类型/费用/攻防/稀有度/系列/页脚/特性/能力/风味/自由文字/上传卡图/外观）；仅外观模板（未命名卡牌、新能力 1/2、清空特性/风味/自由文字、保留外观+上传卡图+费用攻防，另以 c-frost 验证圆章/霜境/单能力）；从模板新建（完整/占位/不同来源）；删除模板（悬停显示）+ toast 撤销；刷新持久化（payload 顶层 customTemplates）；JSON 导出含 customTemplates、删除后导入恢复缺失且保留现有、合并（同 id 覆盖/新名字追加/重名跳过/内置名跳过）、旧版 JSON 无 customTemplates 兼容；6 模板与 20 模板滚动/删除/撤销；20 上限（导入封顶、顶栏+画廊保存入口禁用、删 1 恢复、撤销回 20 再禁用、禁用态点击不开弹窗）；1024 顶栏/存为模板弹窗/画廊/20 模板画廊；焦点行为（打开画廊→关闭按钮、切 tab/保存→当前 tab）；终态 1024/1440 布局 |

> 说明：当前最终轮用例合计 **59 条（T01–T59）**：原 44 条（T01–T44）全部回归通过 + 新增 15 条自定义模板用例（T45–T59）。每条用例结束都会自动检查 console error、pageerror、`window.onerror`/unhandledrejection、网络 404/500、资源加载失败、log error；**全部为 0**。`results.json` 的 `observations=[]`（无遗留观察项）。

### 对照 BRIEF 验收清单

- 首屏无 console error / 资源 404 → T01、全轮自动采集（`final-errors.json` 全 0）
- 8 张示例卡全部渲染、切换卡牌 → T01/T02/T05
- 编辑标题/类型/费用/攻击/生命/风味 → 画布与缩略图同步 → T06–T10
- 添加/删除特性 → T11/T12
- 添加/编辑/删除能力（+ 上下移、图标选择器）→ T13–T15
- 添加自由文字、拖拽移动、调宽、字体/字号/颜色/对齐（+ 字重/字距/斜体/方向键/Delete/Esc）→ T16–T20
- 切换主题/版式/卡图/纹样/卡图缩放 → T22–T26
- 卡图拖拽（含三种版式）与上传 → T27/T28
- 模板画廊新建卡牌 → T29；复制、删除、撤销/重做 → T30；空牌组 → T43
- 预览弹窗与 Esc（含 ←/→）→ T38；帮助 → T39
- 导出 PNG（尺寸、非空、中文字体）→ T33 + 人工查看 `exports/current-2x.png`
- 整套 ZIP（可解压、数量）→ T34
- JSON 导出与导入 → T35/T36（+ 非法导入 T41）
- 刷新后 localStorage 恢复 → T31
- 快捷键 → T12/T32/T38/T39/T44
- 1440×900 与 1920×1080 无溢出遮挡 → T03/T04/T42；额外 1024×768 → T42（含新增顶栏书签按钮）、T47/T57/T59（自定义模板状态）
- **自定义模板（task-5 新增需求）** → 详见第 3 节：
  - 顶栏书签按钮/无卡禁用/20 满禁用 → T43/T45/T57
  - 存为模板弹窗（12 字上限、空名/内置重名/自定义重名、完整↔仅外观预览、Enter 保存、Esc 取消）→ T46/T48/T49
  - 完整保存 vs 仅外观结构（标题/能力/特性/风味/自由文字/上传卡图/外观）→ T48–T52
  - 我的模板新建、删除+撤销、刷新持久化 → T50–T54
  - 导出 JSON 含 customTemplates、导入恢复/合并/旧版兼容 → T55/T56/T58
  - 6/20 模板滚动与删除、20 上限入口禁用/恢复/再禁用、1024 画廊与弹窗 → T47/T56/T57/T59
  - 焦点体验（画廊初始焦点关闭按钮；切 tab/保存后焦点当前 tab）→ T45/T48

---

## 2. 关键截图

### 首屏与三档宽度

![首屏 1440×900](shots/qa-home-1440.png)

![首屏 1920×1080](shots/qa-home-1920.png)

![终态 1024×768（最小宽度）](shots/qa-1024x768.png)

### 8 张示例卡 · 纸面版式（Lead 重点关注）

![森语唤春 · 典藏](shots/qa-card-03-verdant.png)

![孤塔霜印 · 圆章](shots/qa-card-04-frost.png)

![潮落挽歌 · 典藏](shots/qa-card-05-tide.png)

- c-verdant / c-frost / c-tide 的纸面版式：标题、类型行、特性、能力、风味、页脚均无溢出、无重叠、无截断；圆章版式画框/圆形裁切正常；缩略图与画布同步。
- 8 张示例卡的逐卡截图见 `shots/qa-card-01-astral.png` … `shots/qa-card-08-sakura.png`。

### 编辑、自由文字、选择器

![自由文字样式与 P2 回归](shots/qa-custom-styled.png)

- 自由文字「限定版」：拖拽到 (400,533)、宽度拉大到 300+、字体现代 800、字号 30、颜色 #ffcc00、右对齐、斜体；选中态有薄荷色虚线框与右下角缩放手柄。
- 该截图中 `.custom-row-meta` 已实时显示 **30px**（此前 P2：显示旧字号 26px，已在 app.js 22:56:42 修复并由 T19 断言）。

![3 条能力与图标选择器](shots/qa-icon-picker.png)

### 弹窗

| 模板画廊 | 预览 |
| --- | --- |
| ![模板画廊](shots/qa-modal-templates.png) | ![预览](shots/qa-modal-preview.png) |
| **导出** | **帮助** |
| ![导出](shots/qa-modal-export.png) | ![帮助](shots/qa-modal-help.png) |

### 导出物与打印拼版

![打印拼版（7 张，A4 3×3，裁切标记）](shots/qa-print-sheet.png)

- 打印拼版：标题、牌组名/副标题、页码、裁切线、`@page A4`、每张卡 5:7 比例完整；`qa-print-sheet.png` 为 CDP 截取的弹窗内容。
- 实际导出的 PNG：`exports/current-2x.png`（1500×2100）、`exports/current-3x.png`（2250×3150）。中文字体（Noto Serif SC / Noto Sans SC）渲染正常，星形为上传卡图（data URL），3 条能力/4 个特性/自定义文字均完整。
- ZIP 解压产物：`exports/zip-extract/`（`cards/01-星穹织梦者.png` … `cards/08-花见之夜.png`、`deck.json`、`README.txt`）；清单 `exports/zip-extract-listing.txt`。
- 源文件：`exports/deck-export.json`（8 卡，含自定义文字、上传卡图 data URL、隐藏图层字段）。

### 导入 / 持久化 / 空牌组 / 撤销细节

| 导入牌组（7 张） | 刷新后恢复 | 空牌组 |
| --- | --- | --- |
| ![导入](shots/qa-imported-deck.png) | ![刷新后](shots/qa-after-reload.png) | ![空牌组](shots/qa-empty-deck.png) |

- `qa-imported-deck.png`：导入后 7 张、牌组名「回归牌组」、副标题「QA · 回归」、首卡「导入验证·星穹」；c-ember 自定义文字、上传卡图、3 条能力/4 个特性往返保留。
- `qa-empty-deck.png`：删空后左栏空态 + 舞台空态 + 三个入口（新建第一张卡牌 / 导入牌组 / 载入示例牌组）；`qa-empty-restored.png` 为载入示例牌组后恢复 8 张。
- `qa-meta-undo.png`：撤销/重做时牌组名/副标题输入框跟随恢复（含焦点仍在输入框的场景）。

### 自定义模板（task-5 新增）

| 画廊 · 我的模板空态 | 存为模板 · 完整文案 |
| --- | --- |
| ![模板画廊空态](shots/qa-tpl-gallery-empty.png) | ![存为模板完整](shots/qa-tpl-save-modal-1440.png) |
| **存为模板 · 仅外观（占位预览）** | **保存后 · 我的模板（悬停删除按钮）** |
| ![存为模板占位](shots/qa-tpl-save-modal-blank.png) | ![我的模板](shots/qa-tpl-gallery-custom.png) |

- 空态：保存磁贴 + 「还没有自定义模板」说明；tabs 计数 `内置模板 5 / 我的模板 0`。保存弹窗默认名「星穹织梦者·模板」、说明 19/48、完整/占位预览随单选项实时切换；仅外观预览显示「未命名卡牌」「新能力 1/2」、清空特性/风味/自由文字，保留费用/攻防与外观。
- `qa-tpl-gallery-custom.png`：完整模板「星穹模板A」已保存（含上传星图与「模板样张」自由文字），悬停时右上角显示删除按钮；`qa-tpl-gallery-two.png` 为完整+占位两个模板。

| 从完整模板新建 | 从仅外观模板新建（c-astral） |
| --- | --- |
| ![完整模板新建](shots/qa-tpl-created-full.png) | ![占位模板新建](shots/qa-tpl-created-blank.png) |
| **仅外观模板保留不同来源外观（c-frost）** | **6 模板合并画廊（覆盖/追加）** |
| ![c-frost 占位模板新建](shots/qa-tpl-created-blank-frost.png) | ![6 模板画廊](shots/qa-tpl-gallery-merged.png) |

- 完整模板新建：标题/类型/费用/攻防/稀有度/特性/能力/风味/自由文字/上传卡图全部克隆，源卡不变；仅外观新建：标题「未命名卡牌」、能力「新能力 1/2」、特性/风味/自由文字清空，外观与上传卡图保留。
- c-frost 仅外观模板验证「保留来源外观」而非硬编码：圆章版式、霜境主题、霜境孤塔、星星纹样、费用 2、空攻防、单能力「新能力 1」。
- 6 模板合并：同 id 覆盖（星穹模板A→A改/覆盖后的标题）、新名字追加 3 个、重名与内置名跳过；6 模板画廊可滚动，最后一个删除/撤销可点。

| 20 模板 · 我的模板（1440） | 20 模板 · 1024 画廊（滚动/删除/撤销） |
| --- | --- |
| ![20 模板画廊](shots/qa-tpl-gallery-20.png) | ![1024 20 模板画廊](shots/qa-tpl-gallery-20-1024.png) |

- 20 上限：导入后封顶 20；顶栏 `#btn-save-template` disabled + title「最多保存 20 个自定义模板，请先删除不用的模板」；画廊保存磁贴/保存按钮 disabled；删除 1 个 → 19：顶栏/磁贴/按钮恢复可用；toast「撤销」→ 20：再次禁用。`qa-tpl-gallery-20-1024-undo.png` 为撤销回 20 后。
- 其它：`qa-tpl-1024-topbar.png`（1024 顶栏 5 个操作按钮无重叠，最右导出 1008px）、`qa-tpl-save-modal-1024.png`、`qa-tpl-gallery-1024-empty.png`、`qa-tpl-delete-undo.png`、`qa-tpl-after-reload.png`、`qa-tpl-final-1024.png`、`qa-tpl-final-1440.png`、`qa-tpl-final-gallery-1440.png`。

### 完整截图索引（68 张 `qa-*`，`qa/shots/`）

- 首屏/布局：`qa-home-1440.png`、`qa-home-1440-full.png`、`qa-home-1920.png`、`qa-content-1920.png`、`qa-final-1440.png`、`qa-final-1920.png`、`qa-1024x768.png`
- 8 卡：`qa-card-01-astral.png`、`qa-card-02-ember.png`、`qa-card-03-verdant.png`、`qa-card-04-frost.png`、`qa-card-05-tide.png`、`qa-card-06-clockwork.png`、`qa-card-07-void.png`、`qa-card-08-sakura.png`
- 内容编辑：`qa-content-tab-1440.png`、`qa-inspector-bottom-1440.png`、`qa-edit-title.png`、`qa-traits-5.png`、`qa-abilities-3.png`、`qa-custom-added.png`、`qa-custom-dragged.png`、`qa-custom-styled.png`、`qa-custom-final.png`、`qa-layers-tab-1440.png`、`qa-icon-picker.png`
- 卡面：`qa-theme-ivory.png`、`qa-layout-archive.png`、`qa-layout-archive-circle.png`、`qa-layout-relic.png`、`qa-art-sakura.png`、`qa-art-zoomed.png`、`qa-art-dragged.png`、`qa-art-upload.png`
- 管理/持久化：`qa-modal-templates.png`、`qa-template-new.png`、`qa-after-reload.png`、`qa-after-reload-content.png`、`qa-imported-deck.png`
- 预览/帮助/导出/打印：`qa-modal-preview.png`、`qa-modal-preview-last.png`、`qa-modal-help.png`、`qa-modal-export.png`、`qa-print-sheet.png`
- 终态/空态：`qa-empty-deck.png`、`qa-empty-restored.png`、`qa-empty-restored-1440.png`、`qa-meta-undo.png`
- **自定义模板（task-5，20 张）**：`qa-tpl-gallery-empty.png`、`qa-tpl-save-modal-1440.png`、`qa-tpl-save-modal-blank.png`、`qa-tpl-save-modal-1024.png`、`qa-tpl-gallery-custom.png`、`qa-tpl-gallery-two.png`、`qa-tpl-created-full.png`、`qa-tpl-created-blank.png`、`qa-tpl-created-blank-frost.png`、`qa-tpl-delete-undo.png`、`qa-tpl-after-reload.png`、`qa-tpl-gallery-merged.png`、`qa-tpl-gallery-20.png`、`qa-tpl-gallery-20-1024.png`、`qa-tpl-gallery-20-1024-undo.png`、`qa-tpl-1024-topbar.png`、`qa-tpl-gallery-1024-empty.png`、`qa-tpl-final-1440.png`、`qa-tpl-final-1024.png`、`qa-tpl-final-gallery-1440.png`
- QA 辅助预览（非应用）：`preview-overview.png`、`preview-astral.png`、`preview-matrix-theme.png`、`preview-matrix-layout.png`、`preview-templates.png`（由 `qa/preview/render-preview.html` 独立渲染，仅用于提前检查字体/版式/裁切）
- Lead / artisan 截图：`lead-*.png` 等保留，未改动。

---

## 3. 自定义模板（task-5 增量验收）

**验收结论：新增 15 条用例全部通过（15/15）；原 44 条全部回归通过；原 44 + 新增 15 = 59/59；无未关闭 P0/P1/P2。**

| 验收点 | 结果与证据 |
| --- | --- |
| 顶栏书签按钮 `#btn-save-template`；无卡禁用 | ✅ T45（有卡启用、可点、位于视口内、title/aria-label）；T43（删空→`disabled=true` + title「先选中一张卡牌，再存为模板」；载入示例牌组/重做→恢复可用） |
| 模板画廊 tabs / 计数 / 空态 | ✅ T45：默认内置 tab 5 个 `.tpl-card`（原 T29 仍过）；切「我的模板」→ 空态 `.gallery-empty-note` + 保存磁贴 + 计数 `5 / 0`；T47 1024 空态；T56 6 个；T57 20 个 |
| 存为模板弹窗：默认名/说明/焦点/12 字上限/空名/重名/预览切换/Enter | ✅ T46（默认名「星穹织梦者·模板」、说明 19/48、聚焦 `#template-name`；完整↔占位预览/标签/单选卡片实时变化；Esc 取消；1024 布局）；T48（仅空格名→「请先给模板起一个名字」；内置「英雄」→重名错误；输入清除错误；`maxlength=12` 截断 `abcdefghijkl`；Enter 保存）；T49（自定义同名→重名错误） |
| 完整保存内容克隆 | ✅ T48 + T50：来源卡额外加了自由文字「模板样张」与上传星图；模板 defaults 与新建卡均完整保留 标题/类型/稀有度/费用 4/攻 5/血 7/特性 3/能力 2/风味/系列/页脚/自由文字/上传卡图/fullart+midnight+astral+constellation；源卡 c-astral 不受影响 |
| 仅外观结构（完整 vs 占位） | ✅ T49：标题「未命名卡牌」、能力「新能力 1/2」（保留源图标 star/moon、描述为空）、特性/风味/自由文字清空、页脚「MYRIA · 000/120」、保留 typeLine/系列/稀有度/4-5-7/fullart-midnight-astral-constellation/上传卡图；T51 用其新建后逐项验证；T52 换 c-frost 来源验证保留 圆章/霜境/霜境孤塔/stars/费用 2/空攻防/单能力「新能力 1」/角色信息，新建后同样保留 |
| 从模板新建卡牌 | ✅ T50（完整→9 张、独立 id、内容 tab、克隆全部字段）；T51（占位→10 张、占位标题/能力/空文案、外观与上传卡图保留）；T52（c-frost 占位→11 张、relic/frost 外观、费用 2、空攻防）；T29 原内置模板新建仍正常 |
| 删除 + 撤销 | ✅ T53：悬停前 `.tpl-delete` opacity 0、悬停后 1；删除后计数 2、toast「已删除模板《霜印外观模板》」、点 toast「撤销」恢复原序并提示「已恢复模板《霜印外观模板》」；T56 6 模板删除/撤销；T57 20 模板删除/撤销 |
| 刷新持久化 | ✅ T54：`localStorage` payload 顶层含 `customTemplates`；刷新后模板 3 个、名称/顺序/画廊内容恢复、当前卡与 11 张卡保持；有模板时画廊初始进入「我的模板」 |
| 导出 JSON / 导入恢复 | ✅ T55：JSON 顶层 `customTemplates` 3 个（含占位/圆章模板 defaults）；删除霜印模板后导入原 JSON → toast「恢复 1 个自定义模板」，恢复缺失模板并保留现有；`exports/templates-export.json` 与下载文件 SHA-256 一致 |
| 导入合并规则 | ✅ T56：同 id 覆盖（`星穹模板A`→`星穹模板A改`、说明与 defaults.title 均覆盖）；新名字追加 3 个（追加模板甲/乙/丙）；新 id 但重名「霜印外观模板」跳过；内置名「英雄」跳过；结果 6 个、顺序「覆盖/保留/追加」、toast「恢复 4 个自定义模板」（1 覆盖 + 3 追加） |
| 20 上限 | ✅ T57：用导入 JSON 达到 20 个（见下方方法说明）；顶栏 `disabled=true` + title「最多保存 20 个自定义模板，请先删除不用的模板」；画廊保存磁贴/`gallery-save-btn` 禁用且磁贴显示「模板数量已达上限」；删除 1 个→19：顶栏恢复可用 + title 恢复、磁贴/按钮恢复；toast「撤销」→20：再次禁用；禁用态点击顶栏按钮不打开弹窗、不产生错误 toast |
| 多模板滚动与删除可点 | ✅ T56 6 模板（+保存磁贴）画廊可滚动、滚到底最后一项可见、悬停删除可点；T57 20 模板在 1440 与 1024 均可滚动、滚到底可删「容量模板14」并撤销回 20；T53 3 模板删除/撤销 |
| 1024×768 布局 | ✅ T47：顶栏 5 个操作按钮均在视口内、无重叠（帮助 769–803 / 书签 809–843 / 预览 849–926 / 导出 932–1008，导出右缘 1008）；页面无横/纵向溢出；画廊 1024 适配（`95vw` 收缩）且空态/内置 tab 正常；T46 存为模板弹窗 1024 适配（矩形 [82,123,942,645] 内无溢出、body 无需滚动）；T57 20 模板画廊 1024 适配；T59 终态 1024 与 1440 布局复检；T42/T43 回归 1024/空态 |
| 焦点行为（Lead 收尾微调） | ✅ T45：打开画廊初始焦点在关闭按钮（`aria-label="关闭新建卡牌"`），切「我的模板」后焦点在当前 tab；T48：保存模板后焦点落在「我的模板」tab；T46：存为模板弹窗初始焦点在名称输入框；独立探针确认同上 |
| 旧版 JSON 兼容 | ✅ T58：去掉 `customTemplates` 的 JSON 导入后牌组替换、现有 20 个模板保留、toast 不提示恢复；T35/T36 旧流程的 fixture 仍含 `customTemplates: []` 并可导入 |
| 标题图层语义（Lead 修复） | ✅ `render.js` 修复后 `[data-layer="title"]` 仅含一个主标题 text（独立探针：`textCount=1, texts=["星穹织梦者"]`，投影 text 移出 layer 且 `pointer-events="none" aria-hidden="true"`）；T50/T51/T52 在当前版本通过 |

**关键事实与取舍**

- **数据**：自定义模板保存于 `customTemplates`（`{id,name,blurb,custom,icon,createdAt,defaults}`），localStorage payload 顶层、导出 JSON 顶层；`defaults` 为完整 `normalizeCard` 结构。导入时 `sanitizeCustomTemplates` 过滤内置重名/重复名并封顶 20；`mergeCustomTemplates` 再按「同 id 覆盖、同名跳过、未满 20 追加」合并，toast 的「恢复 N 个」= 覆盖数 + 追加数（跳过不计）。
- **仅外观的精确变换**（验证）：`title='未命名卡牌'`；`typeLine` 保留（空则 `'新卡牌 · 类型'`）；`flavor=''`；`traits=[]`；`footer='MYRIA · 000/120'`；`customTexts=[]`；`abilities` 按源能力数量生成 `新能力 1..N`（保留图标、描述清空）；外观/上传卡图/纹样/费用/攻防/稀有度/系列/隐藏图层保留。
- **默认名**：`<标题去副本后缀前 8 字>·模板`，并与已有内置/自定义名称自动加序号避让；说明默认「版式 · 主题 [· 含自定义卡图] [· N 个特性]」；名称上限 12、说明上限 48。
- **画廊初始 tab**：当前版本每次打开按当前状态决定（无自定义模板 → 内置，有 → 我的模板）；保存模板后直接进入「我的模板」；刷新后 boot 按 `customTemplates` 决定；T45/T47/T50/T54 覆盖。`openModal` 的 tab 记忆改动与 `render.js` 标题投影移出均发生在 T45–T59 首轮失败后的 Lead 修复中，最终轮已复验。
- **20 上限的测试方法（如实说明）**：没有通过 UI 逐个保存 20 次。先由 UI 真实保存 3 个模板（完整/仅外观/c-frost 仅外观），再导出 JSON；用导出的合法 `customTemplates`（含 defaults、上传卡图）克隆 14 个唯一名称模板，构造 `qa/fixtures/tpl-cap20.json`，通过真实「导入牌组」路径合并到 20 个；随后顶栏/画廊/删除/撤销/1024 检查均走真实 UI。**没有直接改 localStorage**。`tpl-merge.json`、`tpl-import-legacy.json` 同理由导出 JSON 派生；`tpl-export.json`、`templates-export.json` 为真实导出文件。
- 证据：`qa/results.json`（T45–T59 逐条）、`qa/qa-run.log`、`qa/shots/qa-tpl-*.png`（20 张）、`qa/exports/templates-export.json`、`qa/fixtures/tpl-*.json`、`qa/app-snapshot.txt`。

---

## 4. 问题与处置

### P1（已修复并回归）— 画布拖拽卡图无效

- **现象**：卡图在画布上无法拖拽平移；1x 下拖拽也不会自动放大到 1.14；点击卡图区域不会选中 art；滚轮缩放正常。
- **根因**：`render.js` 中 art `<g data-art-drag>` 之后的 pattern / vig / scrim / top / 边框 / 角花等带 fill 的覆盖层拦截了 pointerdown；`onCanvasPointerDown` 只有命中 `closest('[data-art-drag]')` 才进入卡图拖拽分支。命中测试：50%/30%、50%/50%、25%/35% 的 `elementFromPoint` 均返回无 layer 的 `<rect>`。
- **修复**：Lead 给 art 之上的装饰覆盖层加 `pointer-events="none"`（并保留可点击图层命中）。
- **回归**：T27 现覆盖 **fullart / archive / relic** 三种版式：命中 `data-layer="art"`、拖拽后 zoom 1→1.14、x/y 变化、已有缩放再次拖拽、重置；`qa-art-dragged.png`。最终轮通过。

### P2（已修复并回归）— 自由文字列表 meta 字号滞后

- **现象**：内容 tab 添加文字块并把字号 26→30，编辑器与画布已是 30，但上方 `.custom-row-meta` 仍显示「26px」，直到 inspector 重渲染才变 30；行标签 `.custom-row-label` 实时更新。
- **修复**：Lead 在 `onInspectorInput` 中同步 `.custom-row-meta` / `.custom-row-label`（app.js 22:56:42）。
- **回归**：T16 断言输入后行标签实时更新；T19 断言改字号后行 meta 立即为 30px。截图 `qa-custom-styled.png`。

### P2（已修复并回归）— 20 模板上限时顶栏书签保存入口未禁用

- **现象**（task-5 复验发现）：`customTemplates=20` 时，画廊内 `.tpl-save-tile` 与 `.gallery-save-btn` 已禁用，但顶栏 `#btn-save-template` 仍为启用态、title 仍为「将当前卡牌存为自定义模板」；点击不会打开弹窗，只弹错误 toast（「最多保存 20 个自定义模板…」）——安全但入口未禁用，与「上限 20 时保存入口禁用」不一致。
- **根因**：`updateTopbar()` 当时只写 `saveTplBtn.disabled = !card`，未包含 20 上限判断。
- **修复**：Lead 改为 `!card || customTemplates.length >= 20` 并按 无卡/满 20/正常 三种 title；删除、撤销、保存、导入、启动均刷新。最终验证：20 → 禁用 + 满额 title；删 1 → 可用 + 正常 title；toast 撤销回 20 → 再禁用；禁用态点击不开弹窗、无错误 toast。
- **回归**：T57 严格断言（含 `#btn-save-template.disabled`、title、删除/撤销状态、禁用态点击）；`qa-tpl-gallery-20.png`、`qa-tpl-gallery-20-1024-undo.png`。

### P2（已修复并回归）— 满幅标题图层 `textContent` 重复两份（投影 text）

- **现象**（task-5 复验发现）：从模板新建后读取画布 `[data-layer="title"].textContent` 得到「星穹织梦者 星穹织梦者」；视觉正常，原因是主标题的黑色投影 `<text>` 与主标题同在该 layer 内。影响图层语义/自动化定位。
- **修复**：Lead 将投影 text 移出 `[data-layer="title"]`（`pointer-events="none" aria-hidden="true"`），视觉不变；`render.js` 00:06:50。
- **回归**：T50/T51/T52 最终轮通过；独立探针读取默认 c-astral：`layerTitle="星穹织梦者"`、`textCount=1`、`texts=["星穹织梦者"]`。T50/T51 断言使用「包含」；精确单值由该探针验证。

### 焦点体验（已处理并回归，非缺陷）

- 打开模板画廊：初始焦点在关闭按钮；切「内置/我的模板」tab、保存模板后：焦点落在当前激活 tab（`aria-selected=true`）；存为模板弹窗：初始焦点在 `#template-name` 并全选。
- 验证：T45（打开→关闭按钮；切 custom→`gallery-tab is-active`）、T48（保存→`gallery-tab is-active`）、T46（名称聚焦）；独立探针同样确认（`gallery initial focus: 关闭新建卡牌 / builtin`；`after tab click: gallery-tab is-active / custom`）。

### 视觉建议（已处理/接受）

- 早期在 1440 屏上 collection / footer / rarity 等卡面微文字约 9–10px，偏小偏淡；Lead 在 22:56–22:57 将 header/footer/rarity 字号 +1 并加深灰墨，最终截图可读性改善；`qa-card-03/04/05` 的 2x 放大检查清晰可读。作为卡面微排版的设计取舍接受，不列缺陷。

### 测试工具侧的修正（非应用缺陷，记录以免误判）

1. **T04** 早期失败：T04 在 face tab 下查找 `#sec-custom`（不存在）。已改为先 `tab('content')` + `waitFor('#sec-custom')`。
2. **T09**：费用图层文本是「6 费用」（数字+小字标签），断言改为包含数字。
3. **T11/T13/T15**：测试最初把 c-astral 的「星界/星轨引线」误当成 c-ember 的初始数据；c-ember 是「赤烬/王庭/誓约」与「焚誓/余烬不熄」。已按真实示例数据修正。
4. **T36**：导入后测试又切到 c-ember 再刷新；应用**有意**同时持久化 activeId，刷新后应为 c-ember（不是 c-astral）。已改断言。
5. **T40/T42**：T40 早期断言失败后 `window.print()` 打开的弹窗未关闭，会导致后续截图/点击挂起；这不是应用缺陷，但说明 headless 下打印弹窗必须被关闭。测试现于 finally 中先 `window.close()` 再 `Target.closeTarget` 并等待 target 消失；T40/T41/T42 稳定通过，T41 恢复约 2.3s。
6. **下载兜底**：DSH 沙箱内 Node 无法删除 Chrome 创建的下载文件（EPERM），旧同名文件会被目录扫描误当成本次下载。`waitForDownload` 已改为只接受本次调用后 mtime 的新文件；最终轮 `qa/exports` 的 ZIP/PNG/JSON 与 `qa/downloads` 当前下载的 SHA-256 一致。`qa/downloads` 中仍留有旧测试文件/Chrome 下载，如需清理请由有权限的宿主 shell 处理（`qa/exports` 已保留最终产物）。
7. **T47（task-5 首轮）**：1024 画廊初始 tab 期望 builtin 实为 custom——因 T45 手动切过 custom 且旧版 `openModal` 沿用上次 tab。Lead 随后改为每次打开按当前状态定初始 tab（无自定义模板→builtin，有→custom；保存后仍直接进 custom）；测试也改为显式切 tab 验证两态。T45/T47/T50/T54/T56/T57 覆盖。
8. **T50/T51/T52（task-5 首轮）**：T50/T51 读取 `[data-layer="title"].textContent` 因投影重复（应用侧修复见 P2）；T52 `art` 断言误取 `data-action`（内建图应取 `data-value`，仅上传图是 `data-action="upload-art"`）——已改为 `data-value || data-action`，应用无 bug。
9. **20 上限的 fixture**：`tpl-cap20.json` 由导出模板克隆（非直接改 localStorage）；T56/T57 的 merge/cap fixture 均经导出 JSON 派生，导入路径真实；`qa/fixtures/tpl-export.json` 与 `qa/exports/templates-export.json` 为真实导出副本（SHA-256 一致）。

### 未发现的问题

- 无 P0；无未关闭 P1/P2（P1-1、P2-1、P2-2、P2-3 均已修复并有回归/探针证据）。
- 全轮 console error / pageerror / 未捕获 rejection / 404 / 500 / 加载失败 = 0。
- 无横向/纵向页面溢出；无遮挡（三档宽度 + 弹窗视口内）。
- 无文字溢出/截断：3 条能力 + 4 个特性 + 自定义文字 + 上传卡图的状态仍完整显示；圆章/典藏版式下正文无裁切。

---

## 5. 与 exporter 报告的关系

- exporter 的模块级自测在 `_export-check/README.md`，覆盖 PNG 光栅化（scale 1/2/3、字体证明、透明底、错误路径）、ZIP 头/CRC/UTF-8/Expand-Archive、拼版 HTML 几何/分页/`printToPDF`、`openPrintSheet` 返回值与事件顺序、下载与 `sanitizeFilename` 等；其 README 记录为 **31 项浏览器测试 + 11 项额外校验，全部通过**（以其最新报告/`out/report.*` 为准）。
- 本报告是**应用级端到端验收**：从真实 UI 点击导出/导入/打印，验证文件名、下载落地、PNG 尺寸与非空/方差、ZIP 经 Windows `Expand-Archive` 解压后的数量/结构/内容、JSON 往返（自由文字/上传卡图/隐藏图层）、导入后 localStorage 持久化、打印弹窗 target 内容与 A4 结构。
- 两者**无冲突**：exporter 覆盖模块边界与内部不变量；本报告覆盖 UI 集成与用户路径。本次端到端发现的导出相关问题均已在测试侧修正或由 Lead 修复，导出模块本身未出现失败。

---

## 6. 运行方式

前置：`cd card-studio && node server.mjs`（默认 4173）；一个可连接的 Chrome（`--remote-debugging-port=9222`）。本机因 DSH Windows 受限令牌沙箱无法在命令内启动 Chrome（Mojo 命名管道被拒），故 9222 由 Lead 在沙箱外启动；`tools/cdp.mjs` 正常本机环境也会自动启动 Chrome。

```powershell
cd card-studio
node tools/qa.mjs              # 59 条（T01–T59）；连接 127.0.0.1:9222；独立 browser context；结果写 qa/results.json
node tools/qa.mjs --port 9222 --out qa/results.json
node tools/smoke.mjs --shots   # 快速就绪/首屏冒烟（非完整验收）
node tools/selftest.mjs        # CDP 驱动自测（导航/click/type/drag/滚轮/截图/下载）
node tools/shot.mjs 'http://127.0.0.1:4173/' qa-manual.png 1440 900
node tools/inspect.mjs --shot inspect.png --out inspect.json
```

- 依赖：Node 22+（内置 `WebSocket`/`fetch`/`node:fs`）；Chrome/Chromium；Windows PowerShell 的 `Expand-Archive`；`sharp` 仅用于 PNG 方差检查（不可用时自动跳过方差，仅保留签名/IHDR/尺寸/大小校验）。不使用任何 npm 包。
- 测试数据完全隔离：本地编辑、7 张导入牌组、上传卡图、自定义文字、自定义模板（3 个 UI 保存 + 导入合并/上限 fixture）等仅存在于独立 context；运行结束自动释放，不影响默认牌组。`qa/fixtures/` 中为本次测试数据：`import-deck.json`、`bad-import.json`、`upload-test.png`（600×800 测试图，由 `make-fixtures.mjs` 用 DSH 自带 sharp 生成，非应用资源）；`tpl-export.json`（T55 真实导出）、`tpl-merge.json`（T56 合并 fixture）、`tpl-cap20.json`（T57 20 模板 fixture）、`tpl-import-legacy.json`（T58 旧版无 customTemplates）均由导出 JSON 派生，经真实导入路径使用（未直接改 localStorage）。
- 复跑请先确认 9222 存在；若 `qa/downloads` 中旧文件干扰观察，可用有权限的 shell 清空（不影响脚本正确性，脚本已只认本次新文件 mtime）。

### 产物清单

| 路径 | 说明 |
| --- | --- |
| `qa/results.json` | 最终轮 **59 条**用例逐项结果（id/名称/状态/耗时/错误；`observations=[]`） |
| `qa/qa-run.log` | 最终轮完整控制台日志（59/59） |
| `qa/final-errors.json` | 结束时错误采集（console/page/injected/log/http/failed/warning 全部 0） |
| `qa/app-snapshot.txt` | 最终源码/README 字节数与 mtime；最终轮完成时间；art.js 终版确认 |
| `qa/exports/current-2x.png` / `current-3x.png` | 当前卡 2x/3x 导出（1500×2100 / 2250×3150；与下载 SHA-256 一致） |
| `qa/exports/deck-2x.zip` | 整套牌组 ZIP（8 卡 + deck.json + README；与下载 SHA-256 一致） |
| `qa/exports/zip-extract/` | ZIP 经 `Expand-Archive` 解压结果（8 张 PNG + deck.json + README.txt） |
| `qa/exports/deck-export.json` | T35 导出的源文件 JSON（8 卡，`customTemplates: []`） |
| `qa/exports/templates-export.json` | T55 导出的源文件 JSON（11 卡 + 3 个自定义模板；含上传卡图/自由文字；与下载 SHA-256 一致） |
| `qa/exports/zip-extract-listing.txt` | 解压文件清单 |
| `qa/shots/qa-*.png` | **68 张**验收截图（其中 `qa-tpl-*` 20 张为自定义模板；另含 Lead/artisan 的 `lead-*` 等） |
| `qa/fixtures/tpl-*.json` | 自定义模板导入/合并/上限/旧版兼容 fixture（见上） |
| `qa/preview/render-preview.html` | QA 专用 render.js 独立预览（非应用页面，不参与运行） |
| `tools/qa.mjs` / `tools/cdp.mjs` | 端到端套件（59 条）/ CDP 驱动 |

---

## 7. 已知限制与未覆盖（如实说明）

1. **浏览器范围**：仅 Chrome 159 headless（BRIEF 目标浏览器）；未测 Firefox/Safari/Edge。
2. **原生控件**：`<select>`（字体/字重/稀有度）与 `<input type="color">` 以「设置 value + 派发 input/change」驱动，未操作操作系统原生下拉/取色器；数字/文本输入、按钮、拖拽、滚轮、键盘均走真实 CDP 事件。纹样浓度/焦点参数使用程序化 input 事件；卡图缩放主路径用真实滚轮。
3. **打印**：验证了弹窗 target 内容（标题、7 张卡、`@page A4`、60/84mm、页数）、截图与关闭；未在原生打印对话框里实际点「打印」；多页（>9 张）拼版由 exporter 的 `printToPDF` 模块测试覆盖（10/18 张），本轮 E2E 为 7 张 1 页。
4. **边界未穷举**：能力上限 4、自由文字上限 8、上传 15MB 限制、GIF/WebP/AVIF 上传、历史 60 步上限、localStorage 配额失败路径、极端超长文案自动缩放边界未逐一验证（已测：特性 5 上限、不同长度文案、3 条能力、自定义文字各样式、非法 JSON）。
5. **可访问性**：检查了关闭按钮/图标按钮 aria-label、弹窗 `role=dialog`/`aria-modal`、tabs `aria-selected`、按钮 `aria-pressed` 与焦点回归；未做完整 WCAG/键盘全流程审计。
6. **视口**：1440×900、1920×1080、1024×768；未做 <1024 的响应式（应用声明 min-width 1024）。浏览器缩放/高 DPI 未单独测试。
7. **art.js 版本**：最终轮基于 Lead 确认的终版 `art.js`（22:45:00 / 150,282B）；若之后 art.js 再变，需以新版本重跑（首屏/8 卡截图与导出 PNG 会随之变化）。
8. **测试数据**：`qa-imported-deck.png`、`qa-final-*.png`、`qa-print-sheet.png`、导出 PNG、`qa-tpl-*.png` 展示的是测试过程中编辑后的状态（c-ember 标题「焚誓者·改写」、c-astral 被加「模板样张」+上传 QA 星图、限定版文字、7 张导入牌组、自定义模板与 20 模板容量 fixture 等），不是默认牌组的最终视觉；默认牌组纯净视图见 `qa-home-*.png` 与 `qa-card-01..08.png`（注意最终轮的 `qa-home-*`/`qa-card-*` 在自定义模板测试之前拍摄，仍为纯净示例卡）。
9. **自定义模板边界**：20 上限通过「导出 JSON 克隆模板 → 真实导入」达到（非 UI 逐个保存 20 次；非直接改 localStorage）；6 模板 = 3 个 UI 保存 + 3 个导入追加；未专项测量「UI 连续保存 20 个」的耗时与极端名称（emoji/组合字符/大小写拉丁名等，已测空格名/内置重名/自定义重名/12 字截断/48 字计数）。删除撤销基于 toast 的 4.8s「撤销」按钮（应用设计，不是历史栈）；未测试 toast 消失后的恢复路径。模板上传卡图覆盖了单张 QA 星图（full/blank 均保留，JSON 往返保留）；未测多张/大图导致的模板体积与 localStorage 配额边界。
10. **自定义模板视口**：默认流程在 1440×900 与 1024×768 验证（含画廊/存为模板弹窗/20 模板/顶栏），未在 1920×1080 专门重跑自定义模板全流程（1920 基础布局由 T03 覆盖）；<1024 未测（应用声明 min-width 1024）。

---

## 8. 签收

- **验收结论：通过（59/59）**——原 44 条回归 + 自定义模板 15 条新增全部通过，0 失败。
- **task-4（2026-12-24）**：44/44 通过；**task-5（2026-12-26）**：新增 15/15 通过、原 44 条全部回归通过。无 P0 / P1 / 未关闭 P2；P1-1（卡图拖拽）、P2-1（自由文字行 meta）、P2-2（20 上限顶栏入口禁用）、P2-3（标题图层重复文本）均已修复并有回归断言/探针证据。
- 自定义模板需求点：入口/画廊 tabs、存为模板弹窗（含校验、预览、Enter/Esc）、完整 vs 仅外观、新建、删除撤销、刷新持久化、JSON 导出/导入恢复/合并/旧版兼容、20 上限禁用/恢复/再禁用、6/20 模板滚动删除、1024 布局、焦点行为——全部通过；证据见第 3 节与 `qa/shots/qa-tpl-*.png`、`qa/exports/templates-export.json`、`qa/fixtures/tpl-*.json`。
- 建议：以本报告 `qa/results.json` + `qa/shots/` + `qa/exports/` 作为交付验收证据；`_export-check/README.md` 作为导出模块的补充证据。
- 交付后清理：本轮使用 Lead 启动的 headless Chrome（CDP 9222，profile `qa/.chrome-templates`）；QA 完成后由 Lead 关闭并清理该 profile 与 9223/9224 等测试实例。`qa/downloads` 中的 Chrome 下载在沙箱内无法删除（EPERM），需由有权限的宿主 shell 清理；`qa/exports` 已保留最终产物副本（SHA-256 与下载一致）。`qa/exports/zip-extract/` 为最终轮解压结果，可保留或删除后用 `deck-2x.zip` 复原。

*报告生成：verifier · 2026-12-26 · 当前最终轮 59/59（task-5 自定义模板增量）；前一轮 44/44（task-4 基础功能）*

---

### 归档说明

- **task-4 历史归档**（2026-12-24）：Lead 已关闭当时的 headless Chrome 与挂起 Firefox、清理各 profile、`qa/downloads` 与 `_export-check/out` 中间产物；第一轮报告 44/44 的结论保持有效，后由本轮 task-5 在新增自定义模板后重新验收。
- **task-5 当前状态**（2026-12-26）：最终轮 59/59。Lead 已在 QA 确认后关闭 9222 的 headless Chrome，并清理 `qa/.chrome-templates`、`qa/downloads`、`_tpl-check` 与 `qa/exports/zip-extract/`；`qa/exports` 保留 `current-2x/3x.png`、`deck-2x.zip`、`deck-export.json`、`templates-export.json`、`zip-extract-listing.txt` 作为证据（`zip-extract/` 可由 `deck-2x.zip` 原样解压复原）。
- 最终轮之后应用源码未再改动（app.js 00:06:53 / render.js 00:06:50 / styles.css 23:54:44 / art.js 22:45:00）；`README.md` 为 Lead 文档更新（含自定义模板说明），不参与运行。
