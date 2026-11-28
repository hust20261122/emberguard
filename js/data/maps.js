// 关卡定义（世界坐标 720 x 1280，竖屏）
import { Path } from '../game/path.js';

export const WORLD_W = 720;
export const WORLD_H = 1280;

export const THEMES = {
  forest: {
    ground: '#4f7d3a', grounds: ['#5d8f42', '#46723a', '#6a9c4a', '#3d6532', '#577f3c'],
    path: '#b48a58', pathEdge: '#6e4f30', pathDetail: '#9a734a', bg: '#132416',
    deco: 'forest', pool: 'water', ambient: 'fireflies', accent: '#9be36a',
    music: { root: 57, mode: 'dorian', bpm: 84, lead: 'flute', prog: [0, 3, 6, 4] },
  },
  desert: {
    ground: '#d4a15e', grounds: ['#dfb06c', '#c78f50', '#e8bd7c', '#bb8448', '#d9a865'],
    path: '#efd6a4', pathEdge: '#a07444', pathDetail: '#d9bb86', bg: '#3a2412',
    deco: 'desert', pool: 'oasis', ambient: 'sand', accent: '#ffcf6a',
    music: { root: 52, mode: 'phrygian', bpm: 92, lead: 'pluck', prog: [0, 1, 0, 6] },
  },
  frost: {
    ground: '#dae7f0', grounds: ['#edf4fa', '#cbdbe7', '#c0d3e2', '#f6fbff', '#d3e2ee'],
    path: '#a3b6c6', pathEdge: '#5f7689', pathDetail: '#8ea3b5', bg: '#1a2733',
    deco: 'frost', pool: 'ice', ambient: 'snow', accent: '#8fe3ff',
    music: { root: 55, mode: 'aeolian', bpm: 76, lead: 'bell', prog: [0, 5, 2, 6] },
  },
  lava: {
    ground: '#3a2a2a', grounds: ['#45302c', '#2e2222', '#523530', '#3d2626', '#4a2c26'],
    path: '#6a5148', pathEdge: '#1e1414', pathDetail: '#574038', bg: '#120a0a',
    deco: 'lava', pool: 'lava', ambient: 'embers', accent: '#ff7a3d',
    music: { root: 50, mode: 'harmonic', bpm: 100, lead: 'pluck', prog: [0, 5, 3, 4] },
  },
};

export const MENU_MUSIC = { root: 60, mode: 'lydian', bpm: 70, lead: 'bell', prog: [0, 4, 5, 3] };

export const MAPS = [
  {
    id: 'glade', name: '翠语林地', sub: '新手村外的林间古道', theme: 'forest', seed: 11,
    startGold: 300, lives: 20,
    paths: [
      [[590, -50], [590, 140], [520, 215], [220, 230], [130, 320], [160, 440], [470, 480], [590, 580], [560, 710], [250, 740], [140, 840], [180, 970], [360, 1040], [360, 1165]],
    ],
    spotCount: 12,
    pools: [{ x: 640, y: 1000, rx: 70, ry: 46 }, { x: 70, y: 600, rx: 50, ry: 34 }],
    waves: {
      count: 12, b0: 8, lin: 0.3, quad: 0.032, hpGrow: 0.045, hpMul: 1.0,
      pool: [
        { type: 'imp', from: 0, w: 3 }, { type: 'wolf', from: 2, w: 2 }, { type: 'brute', from: 4, w: 1.4 },
        { type: 'bat', from: 6, w: 1.5 }, { type: 'shaman', from: 8, w: 1 },
      ],
      bosses: { 11: 'chief' },
    },
  },
  {
    id: 'dunes', name: '赤砂古道', sub: '烈日下蜿蜒的商队古路', theme: 'desert', seed: 23,
    startGold: 360, lives: 20,
    paths: [
      [[-50, 150], [170, 150], [320, 110], [560, 125], [630, 250], [520, 360], [210, 380], [110, 500], [200, 610], [530, 625], [625, 745], [540, 860], [200, 865], [110, 985], [220, 1080], [360, 1085], [360, 1165]],
    ],
    spotCount: 13,
    pools: [{ x: 380, y: 245, rx: 72, ry: 40 }, { x: 370, y: 745, rx: 64, ry: 36 }],
    waves: {
      count: 15, b0: 9, lin: 0.3, quad: 0.03, hpGrow: 0.05, hpMul: 1.1, goldMul: 1.08,
      pool: [
        { type: 'imp', from: 0, w: 2.5 }, { type: 'wolf', from: 1, w: 2 }, { type: 'shell', from: 2, w: 1.5 },
        { type: 'bat', from: 3, w: 1.3 }, { type: 'slime', from: 4, w: 1.3 }, { type: 'brute', from: 5, w: 1.2 },
        { type: 'wraith', from: 6, w: 1.4 }, { type: 'shaman', from: 9, w: 1 },
      ],
      bosses: { 7: 'chief', 14: 'colossus' },
    },
  },
  {
    id: 'tundra', name: '霜语冰原', sub: '两路敌军在冰湖旁汇合', theme: 'frost', seed: 37,
    startGold: 500, lives: 20,
    paths: [
      [[130, -50], [130, 150], [210, 290], [360, 400], [230, 500], [150, 650], [300, 760], [560, 790], [610, 930], [470, 1040], [360, 1075], [360, 1165]],
      [[590, -50], [590, 150], [510, 290], [360, 400], [230, 500], [150, 650], [300, 760], [560, 790], [610, 930], [470, 1040], [360, 1075], [360, 1165]],
    ],
    spotCount: 13,
    pools: [{ x: 360, y: 180, rx: 95, ry: 60 }, { x: 600, y: 590, rx: 60, ry: 42 }],
    waves: {
      count: 18, b0: 7.6, lin: 0.3, quad: 0.026, hpGrow: 0.04, hpMul: 1.12, goldMul: 1.38,
      pool: [
        { type: 'imp', from: 0, w: 2 }, { type: 'wolf', from: 0, w: 2 }, { type: 'wraith', from: 1, w: 1.4 },
        { type: 'shell', from: 2, w: 1.3 }, { type: 'shield', from: 3, w: 1.2 }, { type: 'bat', from: 4, w: 1.2 },
        { type: 'stalker', from: 5, w: 1.3 }, { type: 'slime', from: 6, w: 1 }, { type: 'brute', from: 7, w: 1 },
        { type: 'wyvern', from: 10, w: 1 }, { type: 'shaman', from: 11, w: 1 },
      ],
      bosses: { 8: 'colossus', 17: 'warlock' },
    },
  },
  {
    id: 'throne', name: '熔火王座', sub: '深渊魔龙盘踞的最终战场', theme: 'lava', seed: 53,
    startGold: 600, lives: 20,
    paths: [
      [[-50, 170], [150, 170], [265, 250], [205, 365], [85, 445], [105, 570], [255, 625], [275, 745], [140, 825], [125, 945], [245, 1015], [360, 1058], [360, 1165]],
      [[770, 290], [580, 290], [465, 370], [525, 480], [635, 560], [610, 690], [470, 745], [455, 860], [600, 935], [565, 1030], [445, 1062], [360, 1066], [360, 1165]],
    ],
    spotCount: 16,
    pools: [{ x: 365, y: 520, rx: 62, ry: 42 }, { x: 600, y: 110, rx: 80, ry: 50 }, { x: 110, y: 1140, rx: 60, ry: 40 }, { x: 365, y: 880, rx: 46, ry: 32 }],
    waves: {
      count: 20, b0: 7, lin: 0.3, quad: 0.026, hpGrow: 0.04, hpMul: 1.15, goldMul: 1.7,
      pool: [
        { type: 'imp', from: 0, w: 2 }, { type: 'wolf', from: 1, w: 1.6 }, { type: 'shell', from: 2, w: 1.2 },
        { type: 'brute', from: 3, w: 1.1 }, { type: 'bat', from: 4, w: 1.1 }, { type: 'wraith', from: 5, w: 1.2 },
        { type: 'slime', from: 6, w: 1 }, { type: 'stalker', from: 7, w: 1.1 }, { type: 'shield', from: 8, w: 1.1 },
        { type: 'shaman', from: 10, w: 1 }, { type: 'wyvern', from: 11, w: 1 },
      ],
      bosses: { 9: 'warlock', 14: 'colossus', 19: 'dragon' },
    },
  },
];

// 构建关卡运行时数据：路径对象 + 自动计算的建塔位
const _cache = new Map();
export function buildMap(index) {
  if (_cache.has(index)) return _cache.get(index);
  const def = MAPS[index];
  const paths = def.paths.map((p) => new Path(p));
  const core = { x: def.paths[0][def.paths[0].length - 1][0], y: def.paths[0][def.paths[0].length - 1][1] };
  const spots = def.spots || autoSpots(paths, def.spotCount, core, def.pools);
  const m = { index, def, theme: THEMES[def.theme], paths, core, spots };
  _cache.set(index, m);
  return m;
}

function autoSpots(paths, count, core, pools) {
  const cands = [];
  for (let y = 70; y <= 1150; y += 14) {
    for (let x = 60; x <= 660; x += 14) {
      let dmin = Infinity;
      for (const p of paths) dmin = Math.min(dmin, p.distTo(x, y));
      if (dmin < 66 || dmin > 112) continue;
      if (Math.hypot(x - core.x, y - core.y) < 100) continue;
      if (pools && pools.some((o) => ((x - o.x) / (o.rx + 40)) ** 2 + ((y - o.y) / (o.ry + 40)) ** 2 < 1)) continue;
      let cov = 0;
      for (const p of paths) cov += p.coverage(x, y, 150);
      cands.push({ x, y, cov });
    }
  }
  cands.sort((a, b) => b.cov - a.cov);
  const chosen = [];
  // 第一轮：高覆盖位置，间距较大
  for (const c of cands) {
    if (chosen.length >= count) break;
    if (chosen.every((s) => Math.hypot(s.x - c.x, s.y - c.y) >= 118)) chosen.push(c);
  }
  // 第二轮：补齐
  for (const c of cands) {
    if (chosen.length >= count) break;
    if (chosen.every((s) => Math.hypot(s.x - c.x, s.y - c.y) >= 96)) chosen.push(c);
  }
  return chosen.map((c, i) => ({ id: i, x: c.x, y: c.y }));
}
