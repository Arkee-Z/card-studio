/**
 * 牌匠 CARDWRIGHT · 预设内容
 * 牌组：《星陨纪元》 MYRIA · 第一幕
 *
 * ── 世界观速写 ──────────────────────────────────────────────
 * 星辰坠落的那个夜晚，天穹被撕开八道裂口，星核散落弥利亚大陆。
 * 观星塔的织梦者以星线缝补夜空；赤烬王庭在余烬里加冕新王；
 * 苍森的古树记下每一颗坠星；潮汐把溺亡者的名字唱成挽歌；
 * 霜境孤塔守着北方最后一盏灯；齿轮城替整片大陆计时；
 * 深渊的低语自裂谷深处传来；绯樱只在一夜之间开尽。
 * 八张卡牌各属一个阵营篇章，合起来是弥利亚第一幕的八幅剪影。
 * 卡牌之间共享少量关键词：星图、赤烬牌、苍森随从、潮汐随从、
 * 齿轮随从、绯樱随从、新芽（1/1 衍生物）、离场、登场、重置。
 *
 * ── 文本约定 ────────────────────────────────────────────────
 * · 风味文字 ≤ 24 字（含标点也不超过 24 字），一行放得下。
 * · 能力描述 25–48 字；每张 1–2 条能力；特性 2–4 个。
 * · 卡图 key 只用 BRIEF 的 8 个内置卡图，能力图标只用 24 个固定 id。
 * · 纯数据模块：不 import 其它文件，不访问 DOM。
 */

/** 稀有度（由低到高） */
export const RARITY_OPTIONS = [
  { id: 'common', name: '普通' },
  { id: 'uncommon', name: '精良' },
  { id: 'rare', name: '稀有' },
  { id: 'epic', name: '史诗' },
  { id: 'legendary', name: '传说' },
];

/** 特性候选：按阵营分组，恰好覆盖模板与八张卡牌用到的全部标签（29 个） */
export const TRAIT_SUGGESTIONS = [
  '星界', '星穹', '预言', '织梦', '引路', '长夜',
  '赤烬', '王庭', '誓约',
  '苍森', '自然', '生息', '灵巧', '回响',
  '霜境', '孤塔', '守护',
  '潮汐', '潮信', '挽歌',
  '齿轮', '机关', '守时', '星历',
  '深渊', '低语', '眷属',
  '绯樱', '花见',
];

/** 牌组默认元信息 */
export const DEFAULT_DECK_META = {
  name: '星陨纪元',
  subtitle: 'MYRIA · 第一幕',
  author: '弥夜工坊',
};

/**
 * 五套版式模板。
 * defaults 为「除 id 外」的完整 Card 字段：新建卡牌时直接展开并补上 id 即可。
 * 模板页脚暂用 081–085 编号，与八张初始卡牌（001–097 中挑选的八个号码）不冲突。
 */
export const TEMPLATES = [
  {
    id: 'hero',
    name: '英雄',
    en: 'HERO',
    icon: 'crown',
    blurb: '以满幅卡图压阵的主角，攻守兼备、能力成对，是整套牌组的叙事核心。',
    defaults: {
      title: '引星者',
      typeLine: '英雄 · 星界',
      rarity: 'legendary',
      cost: 4,
      attack: 4,
      health: 6,
      layout: 'fullart',
      theme: 'midnight',
      collection: '星陨纪元 · 星穹篇',
      footer: 'MYRIA · 081/120 · 绘：砚青',
      flavor: '他不问星要去哪里，只负责把路照亮。',
      art: { asset: 'astral', upload: null, shape: 'arch', zoom: 1, x: 0, y: 0 },
      pattern: 'constellation',
      patternOpacity: 0.22,
      traits: ['星界', '引路', '预言'],
      abilities: [
        {
          icon: 'compass',
          name: '引星为灯',
          text: '登场时，从牌库中检索一张费用不高于3的牌，置于星图，然后洗牌。',
        },
        {
          icon: 'moon',
          name: '长夜引路',
          text: '你的回合开始时，若星图中有牌，你可以令一个友方随从获得+1/+1，直到回合结束。',
        },
      ],
      customTexts: [],
      hidden: [],
    },
  },
  {
    id: 'follower',
    name: '随从',
    en: 'FOLLOWER',
    icon: 'sword',
    blurb: '战场上的伙伴与棋子。费用、攻击、生命三项俱全，适合用能力串起攻防节奏。',
    defaults: {
      title: '巡林客',
      typeLine: '随从 · 苍森',
      rarity: 'common',
      cost: 2,
      attack: 2,
      health: 3,
      layout: 'fullart',
      theme: 'verdant',
      collection: '星陨纪元 · 苍森篇',
      footer: 'MYRIA · 082/120 · 绘：鹿野',
      flavor: '他认识每一棵树的名字，树也认得他的脚步。',
      art: { asset: 'verdant', upload: null, shape: 'arch', zoom: 1, x: 0, y: 0 },
      pattern: 'clouds',
      patternOpacity: 0.2,
      traits: ['苍森', '灵巧', '生息'],
      abilities: [
        {
          icon: 'leaf',
          name: '林间步履',
          text: '登场时，若你控制其他苍森随从，则使此卡获得+1/+1，然后你抽一张牌并回复1点生命。',
        },
        {
          icon: 'root',
          name: '归根',
          text: '离场时，若此卡本回合登场，则召唤两株1/1的「新芽」，并使它们获得+1/+1。',
        },
      ],
      customTexts: [],
      hidden: [],
    },
  },
  {
    id: 'spell',
    name: '法术',
    en: 'SPELL',
    icon: 'book',
    blurb: '一次性的战术与奇迹。拱窗典藏版式只留费用，把攻防留给更持久的伙伴。',
    defaults: {
      title: '唤潮',
      typeLine: '法术 · 潮汐',
      rarity: 'common',
      cost: 2,
      attack: null,
      health: null,
      layout: 'archive',
      theme: 'frost',
      collection: '星陨纪元 · 潮汐篇',
      footer: 'MYRIA · 083/120 · 绘：南烛',
      flavor: '浪退下去的地方，总有东西被留下来。',
      art: { asset: 'tide', upload: null, shape: 'arch', zoom: 1, x: 0, y: 0 },
      pattern: 'waves',
      patternOpacity: 0.24,
      traits: ['潮汐', '回响'],
      abilities: [
        {
          icon: 'wave',
          name: '潮生',
          text: '使一个友方随从获得+1/+2；若你控制潮汐随从，则改为使其获得+2/+2，并抽一张牌。',
        },
      ],
      customTexts: [],
      hidden: [],
    },
  },
  {
    id: 'relic',
    name: '装备',
    en: 'RELIC',
    icon: 'key',
    blurb: '随身或传世的器物。圆章藏品版式把旧物供在中央，以持续效果改写战场规则。',
    defaults: {
      title: '星历怀表',
      typeLine: '装备 · 齿轮',
      rarity: 'rare',
      cost: 2,
      attack: null,
      health: null,
      layout: 'relic',
      theme: 'ivory',
      collection: '星陨纪元 · 齿轮篇',
      footer: 'MYRIA · 084/120 · 绘：白榆',
      flavor: '它走过的时间，总比别人多一圈。',
      art: { asset: 'clockwork', upload: null, shape: 'circle', zoom: 1, x: 0, y: 0 },
      pattern: 'circuit',
      patternOpacity: 0.2,
      traits: ['齿轮', '守时', '星历'],
      abilities: [
        {
          icon: 'clock',
          name: '回拨',
          text: '装备者获得+0/+1；每回合一次，你可以支付2点生命，重置装备者并抽一张牌。',
        },
      ],
      customTexts: [],
      hidden: [],
    },
  },
  {
    id: 'event',
    name: '事件',
    en: 'EVENT',
    icon: 'compass',
    blurb: '忽然降临的变故与际遇。圆角典藏版式收拢画面，用一次性效果推动剧情。',
    defaults: {
      title: '长夜将至',
      typeLine: '事件 · 星穹',
      rarity: 'rare',
      cost: 3,
      attack: null,
      health: null,
      layout: 'archive',
      theme: 'midnight',
      collection: '星陨纪元 · 星穹篇',
      footer: 'MYRIA · 085/120 · 绘：青栊',
      flavor: '第一颗星熄灭时，没有人相信长夜真的会来。',
      art: { asset: 'void', upload: null, shape: 'rounded', zoom: 1, x: 0, y: 0 },
      pattern: 'stars',
      patternOpacity: 0.2,
      traits: ['星穹', '长夜', '预言'],
      abilities: [
        {
          icon: 'moon',
          name: '夜幕',
          text: '所有随从获得-1/-1，直到回合结束；然后你抽一张牌并回复1点生命。',
        },
      ],
      customTexts: [],
      hidden: [],
    },
  },
];

/**
 * 八张初始卡牌。
 * 每张取用不同内置卡图，覆盖 fullart / archive / relic 三种版式与全部五种主题；
 * 稀有度自普通至传说俱全；编号 001–097 互不相同。
 * 排列顺序即牌组展示顺序，第一张《星穹织梦者》是整套牌的门面。
 */
export const SAMPLE_DECK = [
  // ── 001 · 星穹篇 ─ 英雄 / 满幅 / 星夜 ─────────────────────────
  {
    id: 'c-astral',
    title: '星穹织梦者',
    typeLine: '英雄 · 星界',
    rarity: 'legendary',
    cost: 4,
    attack: 5,
    health: 7,
    layout: 'fullart',
    theme: 'midnight',
    collection: '星陨纪元 · 星穹篇',
    footer: 'MYRIA · 001/120 · 绘：砚青',
    flavor: '她以群星为线，缝合每一个尚未发生的夜晚。',
    art: { asset: 'astral', upload: null, shape: 'arch', zoom: 1, x: 0, y: 0 },
    pattern: 'constellation',
    patternOpacity: 0.24,
    traits: ['星界', '预言', '织梦'],
    abilities: [
      {
        icon: 'star',
        name: '星轨引线',
        text: '登场时，检视牌库顶的三张牌，将其中一张置于星图，其余以任意顺序置于牌库底。',
      },
      {
        icon: 'moon',
        name: '未竟之夜',
        text: '回合结束时，若本回合有牌被置于星图，则缝合一道裂隙：你回复3点生命并抽一张牌。',
      },
    ],
    customTexts: [],
    hidden: [],
  },

  // ── 014 · 赤烬篇 ─ 随从 / 满幅 / 赤烬 ─────────────────────────
  {
    id: 'c-ember',
    title: '焚誓者',
    typeLine: '随从 · 赤烬',
    rarity: 'epic',
    cost: 5,
    attack: 6,
    health: 5,
    layout: 'fullart',
    theme: 'ember',
    collection: '星陨纪元 · 赤烬篇',
    footer: 'MYRIA · 014/120 · 绘：白榆',
    flavor: '誓言烧尽之后，灰烬里还站着一个不肯跪下的人。',
    art: { asset: 'ember', upload: null, shape: 'arch', zoom: 1, x: 0, y: 0 },
    pattern: 'runes',
    patternOpacity: 0.2,
    traits: ['赤烬', '王庭', '誓约'],
    abilities: [
      {
        icon: 'flame',
        name: '焚誓',
        text: '登场时，你可弃一张手牌，使此卡永久获得+2攻击；若弃的是赤烬牌，则改为永久获得+3攻击。',
      },
      {
        icon: 'heart',
        name: '余烬不熄',
        text: '离场时，对敌方英雄造成2点伤害；若此卡在本回合登场，则改为造成3点伤害。',
      },
    ],
    customTexts: [],
    hidden: [],
  },

  // ── 027 · 苍森篇 ─ 法术 / 拱窗 / 苍森 ─────────────────────────
  {
    id: 'c-verdant',
    title: '森语唤春',
    typeLine: '法术 · 苍森',
    rarity: 'rare',
    cost: 3,
    attack: null,
    health: null,
    layout: 'archive',
    theme: 'verdant',
    collection: '星陨纪元 · 苍森篇',
    footer: 'MYRIA · 027/120 · 绘：鹿野',
    flavor: '古树不发一言，却把整个春天递到你掌心。',
    art: { asset: 'verdant', upload: null, shape: 'arch', zoom: 1, x: 0, y: 0 },
    pattern: 'clouds',
    patternOpacity: 0.22,
    traits: ['苍森', '自然', '回响'],
    abilities: [
      {
        icon: 'leaf',
        name: '万木回春',
        text: '使所有友方随从各回复3点生命；若你控制苍森随从，则改为回复4点。',
      },
      {
        icon: 'root',
        name: '新芽破土',
        text: '召唤一株1/1的「新芽」；若本回合有友方随从离场，则改为召唤两株。',
      },
    ],
    customTexts: [],
    hidden: [],
  },

  // ── 041 · 霜境篇 ─ 装备 / 圆章 / 霜境 ─────────────────────────
  {
    id: 'c-frost',
    title: '孤塔霜印',
    typeLine: '装备 · 霜境',
    rarity: 'uncommon',
    cost: 2,
    attack: null,
    health: null,
    layout: 'relic',
    theme: 'frost',
    collection: '星陨纪元 · 霜境篇',
    footer: 'MYRIA · 041/120 · 绘：青栊',
    flavor: '塔里只亮一盏灯，替所有迷路的人守着北方。',
    art: { asset: 'frost', upload: null, shape: 'circle', zoom: 1, x: 0, y: 0 },
    pattern: 'stars',
    patternOpacity: 0.2,
    traits: ['霜境', '孤塔', '守护'],
    abilities: [
      {
        icon: 'shield',
        name: '霜印',
        text: '装备者获得+0/+2；每当敌方随从攻击你的英雄时，使其攻击力-1，直到回合结束。',
      },
    ],
    customTexts: [],
    hidden: [],
  },

  // ── 055 · 潮汐篇 ─ 事件 / 圆角拱窗 / 霜境 ─────────────────────
  {
    id: 'c-tide',
    title: '潮落挽歌',
    typeLine: '事件 · 潮汐',
    rarity: 'common',
    cost: 1,
    attack: null,
    health: null,
    layout: 'archive',
    theme: 'frost',
    collection: '星陨纪元 · 潮汐篇',
    footer: 'MYRIA · 055/120 · 绘：南烛',
    flavor: '潮水退去时，会把没说完的告别唱成歌。',
    art: { asset: 'tide', upload: null, shape: 'rounded', zoom: 1, x: 0, y: 0 },
    pattern: 'waves',
    patternOpacity: 0.24,
    traits: ['潮汐', '挽歌', '潮信'],
    abilities: [
      {
        icon: 'wave',
        name: '潮信',
        text: '抽一张牌；若本回合有随从离场，则改为抽两张牌，并回复1点生命。',
      },
    ],
    customTexts: [],
    hidden: [],
  },

  // ── 066 · 齿轮篇 ─ 随从 / 满幅 / 古籍 ─────────────────────────
  {
    id: 'c-clockwork',
    title: '守钟人',
    typeLine: '随从 · 齿轮',
    rarity: 'rare',
    cost: 3,
    attack: 2,
    health: 5,
    layout: 'fullart',
    theme: 'ivory',
    collection: '星陨纪元 · 齿轮篇',
    footer: 'MYRIA · 066/120 · 绘：白榆',
    flavor: '城池睡了，只有齿轮还在替它数着心跳。',
    art: { asset: 'clockwork', upload: null, shape: 'arch', zoom: 1, x: 0, y: 0 },
    pattern: 'circuit',
    patternOpacity: 0.18,
    traits: ['齿轮', '机关', '守时'],
    abilities: [
      {
        icon: 'clock',
        name: '齿轮心跳',
        text: '回合结束时，若此卡本回合未攻击，则使一个友方随从获得+1/+1，并令你的英雄回复1点生命。',
      },
      {
        icon: 'key',
        name: '上弦',
        text: '登场时，重置一个友方随从；若其为齿轮随从，则再抽一张牌，并令其获得+1/+1。',
      },
    ],
    customTexts: [],
    hidden: [],
  },

  // ── 079 · 深渊篇 ─ 随从 / 满幅 / 星夜 ─────────────────────────
  {
    id: 'c-void',
    title: '渊语者',
    typeLine: '随从 · 深渊',
    rarity: 'epic',
    cost: 5,
    attack: 5,
    health: 6,
    layout: 'fullart',
    theme: 'midnight',
    collection: '星陨纪元 · 深渊篇',
    footer: 'MYRIA · 079/120 · 绘：鹿野',
    flavor: '你听见的不是低语，是你自己不敢说出口的名字。',
    art: { asset: 'void', upload: null, shape: 'arch', zoom: 1, x: 0, y: 0 },
    pattern: 'grid',
    patternOpacity: 0.15,
    traits: ['深渊', '低语', '眷属'],
    abilities: [
      {
        icon: 'eye',
        name: '深渊凝视',
        text: '登场时，选择一个敌方随从：其攻击力-2，且直到你的下个回合开始不能攻击。',
      },
      {
        icon: 'skull',
        name: '回响低语',
        text: '离场时，对所有敌方随从造成1点伤害；每有一个随从因此离场，你便抽一张牌。',
      },
    ],
    customTexts: [],
    hidden: [],
  },

  // ── 097 · 绯樱篇 ─ 事件 / 圆角拱窗 / 赤烬 ─────────────────────
  {
    id: 'c-sakura',
    title: '花见之夜',
    typeLine: '事件 · 绯樱',
    rarity: 'uncommon',
    cost: 2,
    attack: null,
    health: null,
    layout: 'archive',
    theme: 'ember',
    collection: '星陨纪元 · 绯樱篇',
    footer: 'MYRIA · 097/120 · 绘：南烛',
    flavor: '花只开一夜，约却要守一整年。',
    art: { asset: 'sakura', upload: null, shape: 'rounded', zoom: 1, x: 0, y: 0 },
    pattern: 'floral',
    patternOpacity: 0.26,
    traits: ['绯樱', '花见', '誓约'],
    abilities: [
      {
        icon: 'heart',
        name: '花见之约',
        text: '将你弃牌堆中的一张绯樱随从牌置回手牌，使其获得+1/+1，然后抽一张牌。',
      },
      {
        icon: 'feather',
        name: '落樱成刃',
        text: '对一名敌方随从造成2点伤害；若其本回合攻击过，则改为造成4点伤害。',
      },
    ],
    customTexts: [],
    hidden: [],
  },
];
