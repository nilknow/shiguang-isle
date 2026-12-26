// 岛屿定义与地形函数：形状（多个圆的平滑并集）、河流、池塘、山丘、区域划分、主题配色
import type { IslandId, Price } from '../items/types';

export const GRID_N = 44;          // 网格边长（格）
export const HALF = GRID_N / 2;    // 世界坐标半宽
export const SEA = -0.28;          // 水面高度（海、河、池塘共用一张水面）

export const Cell = { None: 0, Land: 1, Beach: 2, Water: 3, Sea: 4, Rock: 5 } as const;
export type CellT = (typeof Cell)[keyof typeof Cell];

export interface IslandTheme {
  grass: number; grass2: number; grass3: number;
  sand: number; cliff: number; cliffDark: number; soil: number;
  seabed: number; waterShallow: number; waterDeep: number; foam: number;
}

export interface IslandDef {
  id: IslandId;
  name: string;
  tagline: string;
  desc: string;
  /** 陆地由若干圆 [x, z, r] 平滑并集而成 */
  shape: Array<[number, number, number]>;
  rivers: Array<{ pts: Array<[number, number]>; w: number }>;
  /** 池塘 [x, z, r] */
  ponds: Array<[number, number, number]>;
  /** 山丘 [x, z, r, 高] */
  hills: Array<[number, number, number, number]>;
  /** 海岸类型：0 = 陡崖，1 = 宽沙滩。参数为从岛心指向该点的单位方向 */
  beach: (ax: number, az: number) => number;
  /** 初始空地中心（世界坐标） */
  start: [number, number];
  /** 起始一侧由内到外的区域半径；最后一圈之外为“其余”区域 */
  rings: number[];
  /** 河对岸：近处 / 远处 的分界半径（无河则忽略） */
  farRing?: number;
  /** 区域总数（初始 + 扩建） */
  regions: number;
  unlock: { level: number; price: Price };
  theme: IslandTheme;
  wild: { tree: string[]; plant: string[]; rock: string[]; flower: string[] };
  ambient: { petals?: boolean; leaves?: boolean; snow?: boolean; fireflies?: boolean; butterflies?: boolean };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const smoothstep = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a: number, b: number, k: number) => { const h = clamp01(0.5 + (0.5 * (b - a)) / k); return b + (a - b) * h - k * h * (1 - h); };

export const ISLANDS: Record<IslandId, IslandDef> = {
  meadow: {
    id: 'meadow', name: '晨露岛', tagline: '春风与草叶上的露水',
    desc: '一切开始的地方。温和的草地、蜿蜒的小河，适合安放每天的小习惯。',
    shape: [[0, 1, 13], [9.5, -4, 7.5], [-9.5, -3, 8], [1, 9, 6.5]],
    rivers: [{ pts: [[-21, -7.5], [-11, -6], [-4, -7.2], [3, -5.8], [9, -7], [14, -9.5], [21, -11]], w: 0.75 }],
    ponds: [[-6.5, 7.5, 1.5]],
    hills: [],
    beach: (_ax, az) => clamp01(az * 0.8 + 0.5),
    start: [0, 3], rings: [5.5, 10], farRing: 11, regions: 5,
    unlock: { level: 1, price: {} },
    theme: { grass: 0x8fcf63, grass2: 0xa6de78, grass3: 0x7cc25a, sand: 0xf5e4b5, cliff: 0xc4ad8c, cliffDark: 0x9d876b, soil: 0xb98a5e, seabed: 0xe6d6a4, waterShallow: 0x8fe3ea, waterDeep: 0x3fa7d8, foam: 0xffffff },
    wild: { tree: ['tree_round', 'tree_oak', 'tree_birch', 'tree_apple', 'tree_sakura'], plant: ['plant_bush', 'plant_fern'], rock: ['nature_rock', 'nature_stump'], flower: ['flower_daisy', 'flower_tulip', 'flower_poppy'] },
    ambient: { petals: true, butterflies: true },
  },
  maple: {
    id: 'maple', name: '枫染岛', tagline: '秋光把山林染成暖色',
    desc: '层林尽染的秋日小岛。适合沉下心专注，等一片叶子落下来。',
    shape: [[0, 0, 12.5], [10, -2, 8], [-10.5, 1, 7.5], [2, 9.5, 6], [-3, -9, 7]],
    rivers: [{ pts: [[-22, 4.5], [-12, 3.5], [-5, 5.2], [2, 4.2], [8, 5.8], [14, 4.5], [22, 6]], w: 0.8 }],
    ponds: [[5.5, -7.5, 1.7]],
    hills: [[-6, -10, 5.5, 2.6], [10.5, -9, 4, 1.8]],
    beach: (_ax, az) => clamp01(0.5 + 0.3 * az),
    start: [0, -2.5], rings: [5.5, 10], farRing: 11, regions: 5,
    unlock: { level: 5, price: { coin: 1500, wood: 60, stone: 60 } },
    theme: { grass: 0xdcb65c, grass2: 0xe9c970, grass3: 0xc9a04e, sand: 0xf0d9a8, cliff: 0xa88a72, cliffDark: 0x86695a, soil: 0xa9714a, seabed: 0xdcc594, waterShallow: 0x8fd6d6, waterDeep: 0x3b93c4, foam: 0xfff8e8 },
    wild: { tree: ['tree_maple', 'tree_ginkgo', 'tree_pine', 'tree_oak'], plant: ['plant_bush', 'plant_mushrooms', 'plant_fern'], rock: ['nature_rock', 'nature_stump', 'nature_log'], flower: ['flower_chrysanthemum'] },
    ambient: { leaves: true, fireflies: true },
  },
  frost: {
    id: 'frost', name: '霜星岛', tagline: '极光下的雪与冰',
    desc: '安静的雪国。适合安放长期目标与远大计划，夜里常有极光。',
    shape: [[0, 1, 11.5], [10, 3, 7.5], [-10, 3, 7.5], [0, 10, 5]],
    rivers: [{ pts: [[0.5, -1.5], [3, 3], [2, 8], [4.5, 12], [6, 18]], w: 0.6 }],
    ponds: [[0, -4, 3.6]],
    hills: [[-8, -7, 4.5, 2.2], [8.5, -6.5, 4.5, 2.8]],
    beach: (_ax, az) => clamp01(0.25 + 0.35 * az),
    start: [-6, 3], rings: [5.5, 10], farRing: 11, regions: 5,
    unlock: { level: 12, price: { coin: 4000, wood: 150, stone: 150, star: 20 } },
    theme: { grass: 0xf2f7fc, grass2: 0xffffff, grass3: 0xdde9f6, sand: 0xdcebf7, cliff: 0x9fb4cc, cliffDark: 0x7c93b0, soil: 0xc9d8e8, seabed: 0x9fc6e0, waterShallow: 0x9fdcf5, waterDeep: 0x3d7fc4, foam: 0xffffff },
    wild: { tree: ['tree_cedar', 'tree_pine'], plant: ['plant_snowpine', 'plant_bush'], rock: ['nature_snowpile', 'nature_rock', 'nature_ice_spire'], flower: ['flower_snowdrop'] },
    ambient: { snow: true },
  },
};
export const ISLAND_ORDER: IslandId[] = ['meadow', 'maple', 'frost'];

// ---------------------------------------------------------------- 预计算：把河流控制点加密成平滑折线
const dense = new WeakMap<IslandDef, Array<Array<[number, number]>>>();
function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
function denseRivers(def: IslandDef): Array<Array<[number, number]>> {
  let d = dense.get(def);
  if (d) return d;
  d = def.rivers.map((rv) => {
    const p = rv.pts, out: Array<[number, number]> = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)];
      for (let s = 0; s < 8; s++) { const t = s / 8; out.push([catmull(a[0], b[0], c[0], e[0], t), catmull(a[1], b[1], c[1], e[1], t)]); }
    }
    out.push(p[p.length - 1]);
    return out;
  });
  dense.set(def, d);
  return d;
}
/** 到折线的最近距离，以及位于折线哪一侧（>0 / <0） */
function polyDist(pts: Array<[number, number]>, x: number, z: number): { d: number; side: number } {
  let best = 1e9, side = 1;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    const dx = bx - ax, dz = bz - az;
    const t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
    const px = ax + dx * t, pz = az + dz * t;
    const dd = Math.hypot(x - px, z - pz);
    if (dd < best) { best = dd; side = dx * (z - az) - dz * (x - ax) >= 0 ? 1 : -1; }
  }
  return { d: best, side };
}

/** 陆地有符号距离：陆内为负，海里为正 */
export function islandSdf(def: IslandDef, x: number, z: number): number {
  let d = 1e9;
  for (const [cx, cz, r] of def.shape) d = smin(d, Math.hypot(x - cx, z - cz) - r, 2.5);
  return d;
}

/** 地形高度 */
export function islandHeight(def: IslandDef, x: number, z: number): number {
  const d = islandSdf(def, x, z);
  const len = Math.hypot(x, z) || 1;
  const bw = 0.45 + 1.5 * def.beach(x / len, z / len);
  let h: number;
  if (d <= -bw) h = 0;
  else if (d < 0) h = SEA * smoothstep(0, 1, (d + bw) / bw);
  else h = SEA - Math.min(d * 0.42, 2.4);
  const rivers = denseRivers(def);
  for (let i = 0; i < def.rivers.length; i++) {
    const rv = def.rivers[i];
    const rd = polyDist(rivers[i], x, z).d;
    const rp = -0.85 * (1 - smoothstep(rv.w * 0.35, rv.w + 0.6, rd));
    if (rp < h) h = rp;
  }
  for (const [px, pz, pr] of def.ponds) {
    const pd = Math.hypot(x - px, z - pz);
    const pp = -0.8 * (1 - smoothstep(pr * 0.8, pr + 0.3, pd));
    if (pp < h) h = pp;
  }
  for (const [hx, hz, hr, hh] of def.hills) {
    const hd = Math.hypot(x - hx, z - hz) / hr;
    // 平顶山丘：四周是陡坡（崖壁），顶部平坦
    if (hd < 1 && h > -0.05) h = Math.max(h, hh * smoothstep(1.0, 0.62, hd));
  }
  return h;
}

export interface IslandMap {
  def: IslandDef;
  type: Uint8Array;
  /** 陆地格所属区域（0 = 初始空地）；非陆地为 -1 */
  region: Int8Array;
  landCells: number;
}
export const cellIndex = (i: number, j: number) => j * GRID_N + i;
export const inGrid = (i: number, j: number) => i >= 0 && j >= 0 && i < GRID_N && j < GRID_N;
export const cellCenter = (i: number, j: number): [number, number] => [i - HALF + 0.5, j - HALF + 0.5];
export const worldToCell = (x: number, z: number): [number, number] => [Math.floor(x + HALF), Math.floor(z + HALF)];

function regionOf(def: IslandDef, x: number, z: number): number {
  const [sx, sz] = def.start;
  const dist = Math.hypot(x - sx, z - sz) + 0.9 * Math.sin(Math.atan2(z - sz, x - sx) * 3 + 1.3);
  let far = false;
  if (def.rivers.length) {
    const pts = denseRivers(def)[0];
    far = polyDist(pts, x, z).side !== polyDist(pts, sx, sz).side;
  }
  const R = def.rings;
  if (!far) {
    for (let k = 0; k < R.length; k++) if (dist < R[k]) return k;
    return R.length;
  }
  return R.length + (dist < (def.farRing ?? 11) ? 1 : 2);
}

export function buildMap(def: IslandDef): IslandMap {
  const type = new Uint8Array(GRID_N * GRID_N);
  const region = new Int8Array(GRID_N * GRID_N).fill(-1);
  let landCells = 0;
  for (let j = 0; j < GRID_N; j++) {
    for (let i = 0; i < GRID_N; i++) {
      const [x, z] = cellCenter(i, j);
      const hc = islandHeight(def, x, z);
      const d = islandSdf(def, x, z);
      const e = 0.36;
      const lo = Math.min(hc, islandHeight(def, x - e, z - e), islandHeight(def, x + e, z - e), islandHeight(def, x - e, z + e), islandHeight(def, x + e, z + e));
      const hi = Math.max(hc, islandHeight(def, x - e, z - e), islandHeight(def, x + e, z - e), islandHeight(def, x - e, z + e), islandHeight(def, x + e, z + e));
      let t: CellT = Cell.None;
      if (hc < SEA + 0.07) t = d < -0.3 ? Cell.Water : Cell.Sea;
      else if (hi > 0.1) t = Cell.Rock;
      else if (lo < -0.04) t = Cell.Beach;
      else t = Cell.Land;
      type[cellIndex(i, j)] = t;
      if (t === Cell.Land) { region[cellIndex(i, j)] = Math.min(def.regions - 1, regionOf(def, x, z)); landCells++; }
    }
  }
  return { def, type, region, landCells };
}

/** 扩建价格（第 n 次扩建，n 从 1 开始） */
export const EXPANSIONS = [
  { level: 2, price: { coin: 300, wood: 20 } },
  { level: 4, price: { coin: 700, wood: 40, stone: 40 } },
  { level: 6, price: { coin: 1200, wood: 60, stone: 60, star: 2 } },
  { level: 9, price: { coin: 2000, wood: 80, stone: 80, star: 4 } },
] as const;
export const REGION_NAMES = ['初始空地', '东侧草甸', '南岸', '河对岸', '远岸'];
