# 牌匠 CARDWRIGHT · 导出模块自测报告

- 时间：2026-12-24T15:02:01.681Z → 2026-12-24T15:02:29.062Z
- 环境：Node v26.13.0；Chrome/159.0.8154.113
- 浏览器端测试：**31 / 31** 通过
- 额外校验：**11 / 11** 通过
- 结论：✅ 全部通过

## 浏览器端测试

| 结果 | 测试 | 详情 |
| --- | --- | --- |
| PASS | crc32 标准向量 | 123456789 → 0xCBF43926；牌匠 CARDWRIGHT → 0x6A437420 |
| PASS | sanitizeFilename 非法字符 / 中文 / 保留名 / 长度 | 9 组用例 + 超长名截断通过 |
| PASS | downloadBlob / downloadText 触发下载并清理文件名 | 锚点 download/href/rel、MIME、UTF-8 内容、文件名清理均正确 |
| PASS | PNG scale=1：750×1050、image/png、非空 | 750×1050，754.8 KB |
| PASS | PNG scale=2：1500×2100、非空、色彩与透明通道正常 | 1500×2100，2741.4 KB，不透明 100.0%，色阶 238，浅色像素 47739 |
| PASS | PNG scale=3：2250×3150、非空、内容非空白 | 2250×3150，5754.6 KB，色阶 167 |
| PASS | 并发导出队列：Promise.all 同时调用仍全部正确，且前一个失败不阻塞后续 | 750×1050 / 1500×2100 / 2250×3150；失败任务后队列继续执行 |
| PASS | 内联 dataURL 上传图：四象限颜色正确渲染 | 左上 品红=rgb(255,45,149)；右上 蓝=rgb(30,144,255)；左下 绿=rgb(46,204,113)；右下 青=rgb(0,213,255) |
| PASS | 系统字体可用性：document.fonts.check + 实际渲染差异（Noto Serif SC vs SimSun） | 首行差异像素 33227（Noto Serif SC vs SimSun），中文标题墨迹 42223px；fonts.check={"Noto Serif SC":true,"Noto Sans SC":true,"Palatino Linotype":true,"Georgia":true,"JetBrains Mono":true,"SimSun":true,"Microsoft YaHei":true} |
| PASS | 中文字体：Noto Sans SC vs Microsoft YaHei 实际渲染不同 | 第二行差异像素 20532，maxDelta 238 → Noto Sans SC 生效（与雅黑不同） |
| PASS | 透明底与自定义背景 | 默认透明底 + background:#102030 填充正确 |
| PASS | 错误处理：空输入 / 非法 SVG / 外部资源 / 超时 | 空输入→SVG_INVALID；坏 SVG→SVG_LOAD_FAILED；外链→EXTERNAL_RESOURCE；超时→SVG_TIMEOUT |
| PASS | 保存 PNG 产物与字体证明图 | out/png/*.png |
| PASS | ZIP：folders:true 自动补目录、UTF-8 文件名、store 头字段正确 | 5 项；773942 字节；deck.json / README.txt / cards/ / cards/01-星穹织梦者.png / cards/02-赤烬王座.svg |
| PASS | ZIP：显式文件夹项 + 根级中文文件名 + Blob 数据 + 空格/间隔号 | 4 项；613 字节 |
| PASS | ZIP：显式目录 + folders:true 不重复；空归档合法；错误输入被拒 | 目录自动补齐正确（cards/\|cards/a.txt\|cards/sub/\|cards/sub/b.txt）；空归档 22B；重名/../空名/非法数据均被拒绝 |
| PASS | 拼版：10 张 → 2 页；每页页眉牌组名/副标题/页码；3×3 网格与裁切标记 | 2 页（9+1），页眉/页码/内联 SVG/36 个角标/@page/@media print 规则齐全 |
| PASS | 拼版：分页边界（0/9/18 张）与空状态 | 0 张→1 页空状态；9 张→1 页；18 张→2 页×9 |
| PASS | 拼版：HTML 转义、XML 声明剥离、缺卡面占位 | HTML 转义、XML 声明剥离、缺卡面占位均正确 |
| PASS | 拼版：屏幕几何 = A4 3×3、卡面 60×84mm（5:7） | 纸 210.0×297.0mm；卡面 60.00×84.00mm；列距 5.62mm；行距 4.90mm |
| PASS | 保存拼版 HTML（9 张 / 10 张）供打印与 PDF 验证 | out/prints/print-sheet.html（10 张→2 页）、out/prints/print-sheet-9.html（9 张→1 页） |
| PASS | 真实样例 real-sample.svg：PNG 2x（1500×2100）、圆角外透明、内容非空白 | 1500×2100，3757 KB；不透明 99.9%；色阶 286；浅色像素 15896；四角 alpha=0/0/0/0 |
| PASS | 真实 render.js：SAMPLE_DECK 可用卡图逐张导出 2x PNG | 8 张：星穹织梦者(fullart/midnight) 3805KB/347色；焚誓者(fullart/ember) 3732KB/282色；森语唤春(archive/verdant) 2744KB/229色；孤塔霜印(relic/frost) 2151KB/197色；潮落挽歌(archive/frost) 2982KB/258色；守钟人(fullart/ivory) 3836KB/241色；渊语者(fullart/midnight) 4021KB/310色；花见之夜(arc… |
| PASS | 真实 render.js：c-astral 3x（2250×3150）导出耗时与内容 | 2250×3150，7.7 MB，耗时 1363 ms，色阶 336 |
| PASS | 真实 render.js：上传图 dataURL 优先于内置卡图并正常光栅化 | 上传图 2x 导出正常；与内置 astral 卡图差异像素 1969935（maxDelta 226） |
| PASS | 真实拼版：SAMPLE_DECK 8 张（fullart/archive/relic）→ 1 页、内联 id 不重复 | 1 页 8 张（3 种版式）；唯一 id 190 个；renderer uid 重复 0；a-* 重复 0 个 |
| PASS | 真实 ZIP：真实卡 PNG/SVG + deck.json + README（folders:true） | 11 项；12.4 MB；deck.json / README.txt / cards/ / cards/01-星穹织梦者.png / cards/01-星穹织梦者.svg / cards/02-焚誓者.png / cards/02-焚誓者.svg / cards/03-森语唤春.png / cards/03-森语唤春.svg / cards/04-孤塔霜印.png / cards/04-孤塔霜印.svg |
| PASS | openPrintSheet：弹窗被拦截 → 返回 false | window.open 返回 null → false；空/空白 HTML → false |
| PASS | openPrintSheet：写入新窗口 → 返回 true，等渲染后调用 print（顺序正确） | 事件顺序：doc.open → doc.write → doc.close → focus → print |
| PASS | openPrintSheet：写入异常 → 返回 false 并关闭窗口；readyState=loading 时等待 load | 写入异常→false+close；loading 态等 load 后再 print；事件：doc.open → doc.write → doc.close → addEventListener:load → focus → print |
| PASS | 真实下载（供 run.mjs 检查文件落盘） | 已触发 2 个真实下载，等待 run.mjs 校验 |

## 额外校验（下载 / 弹窗 / PDF / ZIP 解压 / console）

| 结果 | 校验 | 详情 |
| --- | --- | --- |
| PASS | 真实下载 牌匠-下载测试.json | 文件存在且内容一致 |
| PASS | 真实下载 牌匠-下载测试.txt | 文件存在且内容一致 |
| PASS | openPrintSheet 真实弹窗 + print 调用 | {"opened":true,"info":{"title":"printed","href":"http://127.0.0.1:64547/_export-check/test.html","events":["load","print"],"text":"牌匠打印弹窗测试"}} |
| PASS | Print to PDF：10 张拼版应恰好 2 页（无溢出空白页） | 实际 2 页，443772 字节 |
| PASS | Print to PDF：9 张拼版应恰好 1 页 | 实际 1 页，421401 字节 |
| PASS | Print to PDF：真实 8 张拼版应恰好 1 页 | 实际 1 页，17037975 字节 |
| PASS | Expand-Archive 解压 ZIP A（牌匠-星陨纪元.zip） | 使用 powershell.exe；4 个文件逐字节一致：README.txt / cards/01-星穹织梦者.png / cards/02-赤烬王座.svg / deck.json |
| PASS | Expand-Archive 解压 ZIP B（中文目录测试.zip） | 使用 powershell.exe；3 个文件逐字节一致：blob-entry.txt / 星陨纪元 · 卡表.json / 牌组附件/说明.txt |
| PASS | Expand-Archive 解压 ZIP Real（真实牌组导出包） | 使用 powershell.exe；10 个文件逐字节一致：README.txt / cards/01-星穹织梦者.png / cards/01-星穹织梦者.svg / cards/02-焚誓者.png / cards/02-焚誓者.svg / cards/03-森语唤春.png / cards/03-森语唤春.svg / cards/04-孤塔霜印.png / cards/04-孤塔霜印.svg / deck.json |
| PASS | CRC32 与 Node zlib.crc32 交叉校验 | 浏览器 0x6A437420 / Node 0x6A437420 |
| PASS | 测试期间无 console error / 未捕获异常 | 0 条 |

## 产物

- `out/png/`：card-scale-1/2/3.png、font-proof-noto/simsun/yahei.png、real-sample-2x.png、`real/<卡>.png`（真实 render.js 2x 导出，含上传图版本）
- `out/zips/`：牌匠-星陨纪元.zip、中文目录测试.zip、牌匠-星陨纪元-真实.zip；`out/unzipped/`：Expand-Archive 解压结果；`out/expected*/`：期望内容
- `out/prints/`：print-sheet.html（10 张 2 页）、print-sheet-9.html（9 张 1 页）、print-sheet-real.html（真实 SAMPLE_DECK 8 张 1 页）
- `out/pdf/`：print-sheet-10.pdf、print-sheet-9.pdf、print-sheet-real.pdf
- `out/screens/`：print-preview-screen.png、print-preview-print.png、print-preview-real-screen.png
- 真实下载文件（JSON/TXT）位于 Chrome 的临时下载目录（Chrome 会给下载目录加防删除 ACL，故不放入工作区）
- `out/report.json`：完整结果（含堆栈、文件清单）
