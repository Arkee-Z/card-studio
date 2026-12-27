# 牌匠 CARDWRIGHT · 卡图库自测（_art-check）

`src/art.js` 的 8 张原创 SVG 场景插画（600×800，`a-<key>-` defs 前缀）自测与验收素材。

## 快速查看

- 总览页：`http://127.0.0.1:4173/_art-check/preview.html`（`node server.mjs` 启动后访问）
  - 四段：满幅 600×800 / 中央裁切 630×500（viewBox y 162–638）/ 典藏拱窗示意 / 缩略图 60×80 与 120×160。
  - 单图页 `single-<key>.html`（600×800 原尺寸）、裁切页 `crop-<key>.html`（630×500 原尺寸）。
- 总览截图：`shots/chrome-full.png`、`shots/chrome-crop.png`、`shots/chrome-arch.png`、`shots/chrome-thumb.png`、`shots/chrome-preview.png`（整页）。
- 真实工作台示例卡：`shots/app-<key>.png`（`c_astral → astral` 等；用 `app-shots.mjs` 逐张点击截取，0 console/page error）。
- 原尺寸卡图：`art/full-<key>.png`（600×800）、`art/crop-<key>.png`（630×500）、`art/thumb-<key>.png`（120×160）、`art/thumb60-<key>.png`（60×80）。

## 复跑检查

```powershell
# 1. 静态检查：约束、重复 id、跨卡冲突、悬空引用、前缀
node _art-check/lint.mjs

# 2. 重新生成预览页与单图/裁切页
node _art-check/build-preview.mjs

# 3. Chrome 截图（需要 Lead 在沙箱外启动的 headless Chrome，CDP 9223；profile 在 _art-check/.chrome，勿删）
node _art-check/chrome-shot.mjs --page preview.html --section "#sec-full" --out shots/chrome-full.png --width 1540 --height 1000
node _art-check/chrome-shot.mjs --page single-astral.html --out shots/chrome-single-astral.png --width 700 --height 900
node _art-check/chrome-shot.mjs --page single-astral.html --section ".frame" --pad 0 --out art/full-astral.png --width 700 --height 900
node _art-check/chrome-shot.mjs --url "http://127.0.0.1:4173/" --out shots/app-home.png --width 1440 --height 900

# 4. 真实工作台逐张卡截图
node _art-check/app-shots.mjs
```

> 本会话的 DSH Windows 沙箱无法直接启动 Chrome/Edge/Firefox（crashpad / mojo 命名管道被拒绝），
> 所以截图统一走 Lead 提供的 CDP 9223 接口；`chrome-shot.mjs` 复用 `tools/cdp.mjs` 的 `remotePort`。
> `render.mjs` / `thumbs.mjs` 用 DSH 自带的 sharp（librsvg）做快速离屏渲染/缩略图，仅作备选，
> 最终以 Chrome 截图为准（渐变、滤镜、mix-blend-mode、裁切均已核对）。

## 当前结果（终版）

- `lint.mjs`：**全部通过**。8 个 key 完整；无脚本 / 文本 / 外链 / `foreignObject` / `href` / `use`；
  所有 id 以 `a-<key>-` 开头且卡内唯一、跨卡不冲突；无悬空 `url(#…)`；标签配对正常。
- `src/art.js`：约 150 KB（含生成式叶簇/花瓣/星野/齿轮元素），`ART_ORDER` 与 `ART` 8 key 齐全。
- Chrome 真实工作台：8 张示例卡逐张截图通过，页面 console / page error 均为 0。

## 8 张图的设计要点

| key | 名称 | 构图与主体 | 光影/色 | 关键细节 |
| --- | --- | --- | --- | --- |
| astral | 星穹回响 | 中央星核（金橙光球 + 四芒星焰）在星环法阵与倾斜轨道中，下方浮岛上的观星者举水晶杖，两侧远景观星台与星座 | 深靛蓝 / 紫青星云 / 暖金 | 双层轨道、星盘刻度、星座连线、星核高光与回响光晕、流尘 |
| ember | 赤烬王座 | 哥特拱门内悬浮燃烧王冠、黑曜王座上的君王执剑，两侧玄武岩柱与悬链火盆，熔岩帘与熔岩海 | 暗红 / 橙金 | 王冠光环刻度、双角头盔与发光眼、王座侧翼雕线、火盆径向暖光、余烬 |
| verdant | 苍森低语 | 石拱门内发光灵鹿（大鹿角）立于苔阶，两株巨树合抱成穹，垂藤与光柱 | 墨绿 / 黄绿荧光 | 鹿角“柔光底 + 清晰金线”、拱内暗部衬托、蘑菇/流萤、符文 |
| tide | 潮汐挽歌 | 左侧卷浪、满月与月光列、帆船、跃水的发光巨鲸；前景浪带 | 深海青 / 月金 / 生物荧光 | 重画卷浪暗腔与浪脊亮面、浪尖白沫与飞沫、月光倒影碎光、鲸身荧光斑点 |
| frost | 霜境孤塔 | 针刺状孤塔刺入寒月，极光横空，冰岩、冰晶、冰湖倒影与提灯旅人 | 冰蓝 / 青绿极光 / 暖窗 | 多层极光带、孤塔暖窗、提灯人与脚印、浮冰与倒影、前景雪松 |
| clockwork | 齿轮之心 | 钟面与黄铜齿轮群中央的发光机械心脏，导管接至钟圈，钟顶机械鸮 | 墨绿 / 黄铜 / 琥珀 | 心脏内齿轮、柔光+金属双描边、齿轮辐条与高光、导管接口、铁栏前景 |
| void | 深渊回响 | 紫黑裂隙中巨眼（竖瞳），上下回响残眼、黑曜碑与符文，石桥上的提灯旅人 | 深紫 / 品红 / 黑 | 上下残眼、触须状眼睑、双描符文、桥/旅人、浮空碑与碎屑、深渊雾 |
| sakura | 绯樱秘境 | 朱红鸟居框住绯月，石阶、石灯笼、合抱樱枝与飘落花瓣，远景塔 | 深梅紫 / 绯红 / 暖金灯 | 花簇铺陈（非大色块）、金线花徽、远桥与月影、飘散花瓣、前景灯火 |

## 兼容性约定

- `body` 为不含外层 `<svg>` 的片段；使用 `<defs>` 内 `a-<key>-` 前缀 id；同卡图定义完全一致，可安全重复出现。
- 不使用 `<style>` / `<script>` / `<text>` / `<foreignObject>` / `<image>` / `<use href>` / 外链 / `data:`。
- 只用 SVG 1.1 常用特性 + `feTurbulence` 颗粒 + 一处 `style="mix-blend-mode:overlay"` 颗粒叠加（Chrome 与 librsvg 均正常）。
- 主体集中在 viewBox 中间安全区；满幅卡被文案覆盖的下半部只放氛围，不放必须信息。
