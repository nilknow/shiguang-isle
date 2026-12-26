// 花房室内场景（greenhouse）：白色木框玻璃花房 + 中央长桌三盆可生长植物 + 蝴蝶 + 陈设。
// 静态结构按等级合并为 1 个主网格（含发光通道网格）+ 1 个玻璃网格；植物 / 浇水壶 / 水珠 / 闪光 / 蝴蝶按状态单独建网格。
// 顶点说明：蝴蝶由 AnimalModel('butterfly') 提供，同一份几何体（12,420 顶点）被每只实例重复计入预览统计，
// 因此场景本体刻意使用低面数零件（平直木盒 36 顶点、八面体 24 顶点、低分段旋转体），保证 3 级 + 6 只蝴蝶 ≤ 90,000。
import * as THREE from 'three';
import {
  Kit, box, sph, cyl, cone, lathe, tube, lump,
  type V3, type Col, type Xf, type AddOpts, type ItemGeo,
} from '../gfx/geo';
import { C, shade } from '../gfx/palette';
import { glassMat, glowMat, makeItemMesh } from '../gfx/mat';
import type { GreenhouseRoom, SeedKind } from './types';
import { AnimalModel } from '../animals/rig';
import { Animator, sm, lerp, pulse } from '../animals/anim';
import { getSpecies } from '../animals/species/index';

// ---------------------------------------------------------------- 常量
const POTS_X = [-1.4, 0, 1.4] as const;
const POT_Z = -0.25;
const TOP_Y = 0.70;      // 桌面高
const SOIL_Y = 0.97;     // 盆土表面（植株原点）
const CAN_REST: V3 = [1.99, TOP_Y, -0.16];
const CAN_REST_RY = -0.38;
const POUR_RZ = 1.0;     // 倾倒时绕 Z 转过的角度
const WATER_T = 1.6;     // 浇水总时长（约 1.5 秒）
const POT_COLORS: Col[] = [C.coral, C.brick, C.copper];
// 三种种子的花色（盆 0 红 / 1 黄 / 2 紫）
const FLOWER: Array<{ main: Col; top: Col; center: Col }> = [
  { main: C.red, top: C.coral, center: C.yellow },
  { main: C.yellow, top: C.lemon, center: C.orange },
  { main: C.purple, top: C.lavender, center: C.lemon },
];
// 各阶段株高（用于浇水壶悬停高度与蝴蝶落点）
const PLANT_TOP: Record<SeedKind, number[]> = {
  flower: [0.16, 0.22, 0.32, 0.44, 0.56],
  tree: [0.16, 0.3, 0.52, 0.68, 0.84],
  rare: [0.16, 0.3, 0.42, 0.56, 0.74],
};

// ---------------------------------------------------------------- 低面数零件小工具
const fbox = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d); // 36 顶点
const OCT = (r: number) => new THREE.OctahedronGeometry(r, 0);                     // 24 顶点
/** 平直木盒（36 顶点）：地板、白框、玻璃等不需要倒角的直条 */
const FB = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}) => k.add(fbox(w, h, d), c, xf, o);
/** 圆角盒（1 段倒角，324 顶点）：只用在最显眼的桌面 */
const RB = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}) => k.add(box(w, h, d, 0.03, 1), c, xf, o);

/** 两点之间的细杆（吊绳、支杆、灯线） */
function rod(k: Kit, a: V3, b: V3, w: number, c: Col, o: AddOpts = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const uy = Math.max(-1, Math.min(1, dy / len));
  k.add(fbox(w, len, w), c, {
    p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    r: [Math.acos(uy), Math.atan2(dx, dz), 0],
  }, o);
}

/** 软叶（sph 5×3，60 顶点）：从 p 出发，朝 yaw、上抬 pitch */
function leafM(k: Kit, p: V3, yaw: number, pitch: number, len: number, wid: number, c: Col, top: Col) {
  const cp = Math.cos(pitch);
  k.add(sph(1, 5, 3), c, {
    p: [p[0] + cp * Math.sin(yaw) * len * 0.42, p[1] + Math.sin(pitch) * len * 0.42, p[2] + cp * Math.cos(yaw) * len * 0.42],
    r: [-pitch, yaw, 0], s: [wid * 0.5, 0.02, len * 0.5],
  }, { top });
}
/** 菱形叶（八面体，24 顶点）：小盆栽 / 藤蔓的叶子 */
function leafO(k: Kit, p: V3, yaw: number, pitch: number, len: number, wid: number, c: Col, top: Col, thick = 0.022) {
  const cp = Math.cos(pitch);
  k.add(OCT(1), c, {
    p: [p[0] + cp * Math.sin(yaw) * len * 0.42, p[1] + Math.sin(pitch) * len * 0.42, p[2] + cp * Math.cos(yaw) * len * 0.42],
    r: [-pitch, yaw, 0], s: [wid * 0.5, thick, len * 0.5],
  }, { top });
}
/** 花瓣（sph 5×3，60 顶点）：从 p 放射，tilt 为向上抬起的角度 */
function petalM(k: Kit, p: V3, yaw: number, tilt: number, len: number, wid: number, thick: number, c: Col, top: Col) {
  const ct = Math.cos(tilt);
  k.add(sph(1, 5, 3), c, {
    p: [p[0] + ct * Math.sin(yaw) * len * 0.42, p[1] + Math.sin(tilt) * len * 0.42, p[2] + ct * Math.cos(yaw) * len * 0.42],
    r: [-tilt, yaw, 0], s: [wid * 0.5, thick, len * 0.5],
  }, { top });
}
/** 晶叶（flat 锥体，30 顶点）：从 p 朝外上方斜着长出 */
function crystalLeaf(k: Kit, p: V3, yaw: number, tilt: number, len: number, r: number, c: Col) {
  k.group({ p, r: [tilt, yaw, 0] }, () => {
    k.add(cone(r, len, 5), c, { p: [0, len / 2, 0] }, { top: C.white, flat: true });
  });
}
/** 发光晶瓣（flat 锥体进入 glow 通道，30 顶点）：沿 +Z 伸出后抬起 tilt 并偏航 */
function conePetal(k: Kit, p: V3, yaw: number, tilt: number, len: number, r: number, c: Col, top: Col) {
  k.group({ p, r: [-tilt, yaw, 0] }, () => {
    k.add(cone(r, len, 5), c, { p: [0, 0, len / 2], r: [Math.PI / 2, 0, 0] }, { top, glow: true, flat: true });
  });
}

// ---------------------------------------------------------------- 植株几何体（按 种子+阶段+盆号 缓存）
// 阶段（grow 0~1 按 0.2 分段）：
//   flower：0 破土 → 1 发芽 → 2 长叶 → 3 花苞 → 4 盛开
//   tree  ：0 嫩芽 → 1 小树苗 → 2 小树 → 3 茂盛小树 → 4 挂果的小树
//   rare  ：0 晶芽 → 1 发光芽 → 2 晶叶 → 3 星苞 → 4 盛开星光（发光）
function flowerPlant(k: Kit, stage: number, pot: number) {
  const fc = FLOWER[pot % 3];
  const SC = C.leafDark, LC = C.leaf, LT = C.leafLight;
  if (stage === 0) {
    // 破土：小土包 + 蜷着的嫩芽
    k.add(sph(0.075, 6, 4), C.soilDark, { p: [0, 0.012, 0], s: [1.25, 0.5, 1.25] }, { top: C.soil });
    k.add(cyl(0.013, 0.02, 0.075, 5), SC, { p: [0, 0.048, 0], b: true }, { top: C.leaf });
    leafO(k, [0, 0.118, 0], 0.4, 0.85, 0.13, 0.075, LC, LT);
    leafO(k, [0, 0.118, 0], 0.4 + Math.PI, 0.85, 0.13, 0.075, LC, LT);
  } else if (stage === 1) {
    // 发芽：细茎 + 两片子叶 + 一片小叶
    k.add(tube([[0, 0, 0], [0.012, 0.08, 0], [0.022, 0.17, 0]], 0.017, 4, 3), SC, {}, { top: C.leaf });
    leafM(k, [0.022, 0.17, 0], 0.35, 0.55, 0.22, 0.14, LC, LT);
    leafM(k, [0.022, 0.17, 0], 0.35 + Math.PI, 0.55, 0.22, 0.14, LC, LT);
    leafM(k, [0.012, 0.09, 0], 2.2, 0.8, 0.15, 0.08, LC, LT);
  } else if (stage === 2) {
    // 长叶：茎 + 5 片叶
    k.add(tube([[0, 0, 0], [0.015, 0.12, 0], [0.03, 0.25, 0]], 0.02, 5, 3), SC, {}, { top: C.leaf });
    leafM(k, [0.008, 0.08, 0], 0.4, 0.5, 0.23, 0.115, LC, LT);
    leafM(k, [0.008, 0.08, 0], 0.4 + Math.PI, 0.5, 0.23, 0.115, LC, LT);
    leafM(k, [0.018, 0.16, 0], 0.4 + Math.PI / 2, 0.62, 0.21, 0.105, LC, LT);
    leafM(k, [0.018, 0.16, 0], 0.4 + Math.PI * 1.5, 0.62, 0.21, 0.105, LC, LT);
    leafM(k, [0.028, 0.24, 0], 0.4, 0.95, 0.15, 0.075, LC, LT);
  } else if (stage === 3) {
    // 花苞：茎顶鼓起饱满的花苞，花萼托着
    k.add(tube([[0, 0, 0], [0.015, 0.14, 0], [0.025, 0.3, 0], [0.02, 0.41, 0]], 0.022, 5, 3), SC, {}, { top: C.leaf });
    leafM(k, [0.012, 0.1, 0], 0.4, 0.5, 0.25, 0.125, LC, LT);
    leafM(k, [0.012, 0.1, 0], 0.4 + Math.PI, 0.5, 0.25, 0.125, LC, LT);
    leafM(k, [0.02, 0.22, 0], 0.4 + Math.PI / 2, 0.66, 0.22, 0.105, LC, LT);
    leafM(k, [0.02, 0.22, 0], 0.4 + Math.PI * 1.5, 0.66, 0.22, 0.105, LC, LT);
    k.add(lathe([[0.015, 0], [0.062, 0.045], [0.08, 0.105], [0.058, 0.165], [0, 0.19]], 7, 0), fc.main, { p: [0.02, 0.42, 0] }, { top: fc.top });
    for (let j = 0; j < 3; j++) leafO(k, [0.02, 0.42, 0], 0.3 + j * 2.094, 1.1, 0.15, 0.08, C.leafDark, C.leaf);
  } else {
    // 盛开：主茎 + 4 片叶 + 六瓣大花（3 片内瓣 + 花心）
    const top: V3 = [0.02, 0.5, 0];
    k.add(tube([[0, 0, 0], [0.018, 0.16, 0], [0.032, 0.36, 0], top], 0.023, 5, 3), SC, {}, { top: C.leaf });
    leafM(k, [0.01, 0.1, 0], 0.4, 0.45, 0.29, 0.14, LC, LT);
    leafM(k, [0.01, 0.1, 0], 0.4 + Math.PI, 0.45, 0.29, 0.14, LC, LT);
    leafM(k, [0.022, 0.22, 0], 0.4 + Math.PI / 2, 0.6, 0.27, 0.13, LC, LT);
    leafM(k, [0.022, 0.22, 0], 0.4 + Math.PI * 1.5, 0.6, 0.27, 0.13, LC, LT);
    for (let j = 0; j < 6; j++) petalM(k, top, j * Math.PI / 3 + 0.26, 0.36, 0.33, 0.18, 0.027, fc.main, fc.top);
    for (let j = 0; j < 3; j++) petalM(k, [top[0], top[1] + 0.03, top[2]], j * Math.PI * 2 / 3 + 0.26, 0.9, 0.19, 0.115, 0.024, fc.top, C.white);
    k.add(sph(0.075, 5, 3), fc.center, { p: [top[0], top[1] + 0.045, top[2]], s: [1.05, 0.82, 1.05] }, { top: C.lemon, ao: 0.05 });
  }
}

function treePlant(k: Kit, stage: number) {
  const TC = C.trunkDark, TT = C.trunk, CC = C.leafDark, CT = C.leafLight, LC = C.leaf;
  if (stage === 0) {
    // 嫩芽
    k.add(sph(0.075, 6, 4), C.soilDark, { p: [0, 0.012, 0], s: [1.25, 0.5, 1.25] }, { top: C.soil });
    k.add(cyl(0.014, 0.022, 0.09, 5), TC, { p: [0, 0.055, 0], b: true }, { top: TT });
    leafO(k, [0, 0.14, 0], 0.4, 0.6, 0.16, 0.085, LC, CT);
    leafO(k, [0, 0.14, 0], 0.4 + 2.1, 0.6, 0.14, 0.08, LC, CT);
    leafO(k, [0, 0.14, 0], 0.4 + 4.2, 0.7, 0.15, 0.08, LC, CT);
  } else if (stage === 1) {
    // 小树苗：细干 + 一簇菱形叶
    k.add(tube([[0, 0, 0], [0.012, 0.1, 0], [0, 0.25, 0]], 0.024, 4, 3), TC, {}, { top: TT });
    leafO(k, [0, 0.25, 0], 0.3, 0.25, 0.22, 0.115, CC, CT);
    leafO(k, [0, 0.25, 0], 0.3 + 1.9, 0.35, 0.21, 0.11, LC, CT);
    leafO(k, [0, 0.25, 0], 0.3 + 3.6, 0.45, 0.2, 0.105, CC, CT);
    leafO(k, [0, 0.21, 0], 0.3 + 5.0, 0.1, 0.18, 0.095, LC, CT);
    leafO(k, [0, 0.3, 0], 0.3 + 1.0, 0.9, 0.18, 0.095, LC, CT);
  } else if (stage === 2) {
    // 小树：细干 + 分叉 + 3 团树冠
    k.add(tube([[0, 0, 0], [0.025, 0.15, 0], [0.0, 0.38, 0]], 0.04, 4, 4), TC, {}, { top: TT });
    k.add(tube([[0.01, 0.27, 0], [0.11, 0.35, 0.02]], 0.024, 2, 3), TC, {}, { top: TT });
    k.add(sph(0.22, 6, 4), CC, { p: [0.02, 0.52, 0], s: [1.08, 0.88, 1.02] }, { top: CT, ao: 0.22 });
    k.add(sph(0.155, 5, 3), LC, { p: [0.18, 0.45, 0.04] }, { top: CT, ao: 0.14 });
    k.add(sph(0.145, 5, 3), C.leafDark, { p: [-0.14, 0.45, -0.03] }, { top: LC });
  } else if (stage === 3) {
    // 茂盛小树：分叉 + 4 团树冠
    k.add(tube([[0, 0, 0], [0.03, 0.16, 0], [0.0, 0.44, 0]], 0.048, 4, 4), TC, {}, { top: TT });
    k.add(tube([[0.015, 0.29, 0], [0.14, 0.41, 0.03]], 0.026, 2, 3), TC, {}, { top: TT });
    k.add(tube([[0.0, 0.33, 0], [-0.13, 0.43, -0.02]], 0.026, 2, 3), TC, {}, { top: TT });
    k.add(sph(0.25, 6, 4), CC, { p: [0.0, 0.6, 0], s: [1.08, 0.9, 1.02] }, { top: CT, ao: 0.22 });
    k.add(sph(0.185, 5, 3), LC, { p: [0.21, 0.52, 0.05] }, { top: CT, ao: 0.12 });
    k.add(sph(0.175, 5, 3), LC, { p: [-0.2, 0.52, -0.03] }, { top: CT, ao: 0.12 });
    k.add(sph(0.155, 5, 3), CC, { p: [0.0, 0.76, -0.02] }, { top: CT });
  } else {
    // 挂果的小树：树冠上挂满小橘子
    k.add(tube([[0, 0, 0], [0.03, 0.17, 0], [-0.01, 0.44, 0]], 0.055, 5, 4), TC, {}, { top: TT });
    k.add(tube([[0.02, 0.31, 0], [0.2, 0.45, 0.04]], 0.03, 3, 3), TC, {}, { top: TT });
    k.add(tube([[-0.005, 0.35, 0], [-0.19, 0.47, -0.03]], 0.03, 3, 3), TC, {}, { top: TT });
    k.add(sph(0.26, 6, 4), CC, { p: [0.0, 0.64, 0], s: [1.12, 0.9, 1.05] }, { top: CT, ao: 0.22 });
    k.add(sph(0.195, 5, 3), LC, { p: [0.24, 0.54, 0.06] }, { top: CT, ao: 0.12 });
    k.add(sph(0.185, 5, 3), LC, { p: [-0.23, 0.54, -0.04] }, { top: CT, ao: 0.12 });
    k.add(sph(0.175, 5, 3), CC, { p: [0.04, 0.84, 0.0] }, { top: CT });
    k.add(sph(0.125, 5, 3), LC, { p: [-0.06, 0.62, 0.18] }, { top: CT });
    const fr: V3[] = [[0.31, 0.46, 0.12], [-0.3, 0.44, 0.07], [0.13, 0.72, 0.21], [-0.17, 0.7, 0.17]];
    fr.forEach((p, j) => k.add(sph(0.056 + (j % 2) * 0.008, 5, 3), C.orange, { p }, { top: C.yellow, ao: 0.12 }));
  }
}

function rarePlant(k: Kit, stage: number) {
  const VC = C.violet, VT = C.lavender, PC = C.purple, GC = C.cyan, GL = C.iceLight;
  const gO = { top: C.white, glow: true, flat: true } as const;
  if (stage === 0) {
    // 晶芽：矮茎 + 两片小晶叶 + 一点微光
    k.add(cyl(0.014, 0.022, 0.08, 5), PC, { p: [0, 0.05, 0], b: true }, { top: VT });
    k.add(OCT(1), VC, { p: [0.07, 0.11, 0], r: [0, 0, -0.9], s: [0.055, 0.022, 0.06] }, { top: VT, flat: true });
    k.add(OCT(1), PC, { p: [-0.065, 0.1, 0.02], r: [0.2, 0, 0.9], s: [0.05, 0.02, 0.055] }, { top: VT, flat: true });
    k.add(OCT(0.036), GC, { p: [0, 0.155, 0], s: [1, 1.3, 1] }, gO);
  } else if (stage === 1) {
    // 发光芽：三片晶叶 + 浮空光点
    k.add(tube([[0, 0, 0], [0.02, 0.09, 0], [0.01, 0.19, 0]], 0.018, 4, 3), PC, {}, { top: VT });
    crystalLeaf(k, [0.02, 0.12, 0], 0.2, 0.5, 0.24, 0.07, VC);
    crystalLeaf(k, [-0.03, 0.1, 0.02], 3.3, 0.45, 0.2, 0.06, PC);
    crystalLeaf(k, [0.02, 0.16, -0.02], 1.6, 0.3, 0.16, 0.05, VC);
    k.add(OCT(0.05), GL, { p: [0.01, 0.27, 0], s: [1, 1.35, 1] }, gO);
    k.add(OCT(0.026), GC, { p: [0.12, 0.3, 0.05] }, gO);
    k.add(OCT(0.022), GC, { p: [-0.1, 0.27, 0.04] }, gO);
  } else if (stage === 2) {
    // 晶叶：弯茎 + 五片晶叶 + 环绕光点
    k.add(tube([[0, 0, 0], [0.035, 0.1, 0.01], [-0.02, 0.22, 0], [0.015, 0.33, 0]], 0.022, 5, 4), PC, {}, { top: VT });
    crystalLeaf(k, [0.03, 0.1, 0.01], 0.3, 0.65, 0.27, 0.075, VC);
    crystalLeaf(k, [-0.02, 0.18, 0], 0.3 + 2.1, 0.6, 0.25, 0.07, PC);
    crystalLeaf(k, [0.0, 0.22, 0], 0.3 + 4.2, 0.7, 0.24, 0.07, VC);
    crystalLeaf(k, [0.02, 0.3, 0], 0.3 + 1.0, 0.3, 0.19, 0.055, PC);
    crystalLeaf(k, [0.0, 0.3, 0], 0.3 + 5.2, 0.4, 0.18, 0.055, VC);
    k.add(OCT(0.032), GL, { p: [0.02, 0.42, 0] }, gO);
    k.add(OCT(0.025), GC, { p: [0.16, 0.38, 0.08] }, gO);
    k.add(OCT(0.023), GC, { p: [-0.14, 0.4, 0.05] }, gO);
    k.add(OCT(0.021), GL, { p: [0.04, 0.54, -0.04] }, gO);
  } else if (stage === 3) {
    // 星苞：半合拢的发光星苞
    k.add(tube([[0, 0, 0], [0.04, 0.12, 0.01], [-0.025, 0.28, 0], [0.01, 0.42, 0]], 0.024, 6, 4), PC, {}, { top: VT });
    crystalLeaf(k, [0.035, 0.12, 0.01], 0.3, 0.6, 0.26, 0.075, VC);
    crystalLeaf(k, [-0.02, 0.2, 0], 0.3 + 2.1, 0.62, 0.24, 0.07, PC);
    crystalLeaf(k, [0.0, 0.26, 0], 0.3 + 4.2, 0.58, 0.24, 0.07, VC);
    crystalLeaf(k, [0.01, 0.36, 0], 0.3 + 1.0, 0.35, 0.19, 0.055, PC);
    k.add(OCT(0.088), GL, { p: [0.01, 0.54, 0], s: [1, 1.35, 1] }, gO);
    k.add(OCT(0.03), GC, { p: [0.17, 0.52, 0.05] }, gO);
    k.add(OCT(0.026), GC, { p: [-0.15, 0.5, 0.06] }, gO);
    k.add(OCT(0.024), GL, { p: [0.03, 0.74, -0.04] }, gO);
  } else {
    // 盛开星光：弯茎 + 晶叶 + 六芒发光花 + 漂浮碎晶
    k.add(tube([[0, 0, 0], [0.04, 0.13, 0.01], [-0.035, 0.28, 0.0], [0.01, 0.44, 0.01]], 0.026, 6, 4), PC, {}, { top: VT });
    const by: V3[] = [[0.04, 0.13, 0.01], [-0.03, 0.22, 0.0], [-0.01, 0.3, 0.0], [0.02, 0.4, 0.01]];
    for (let j = 0; j < 6; j++) {
      const b = by[j % 4];
      crystalLeaf(k, b, j * 1.047 + 0.35, 0.5 + (j % 2) * 0.18, 0.27 - (j % 3) * 0.02, 0.075, j % 2 ? PC : VC);
    }
    const fp: V3 = [0.01, 0.52, 0.01];
    for (let j = 0; j < 6; j++) conePetal(k, fp, j * Math.PI / 3 + 0.2, 0.3, 0.25, 0.075, GC, C.white);
    k.add(OCT(0.082), C.lemon, { p: fp, s: [1, 1.25, 1] }, gO);
    k.add(OCT(0.038), GL, { p: [0.21, 0.64, 0.06], s: [1, 1.3, 1] }, gO);
    k.add(OCT(0.032), GC, { p: [-0.2, 0.58, 0.08], s: [1, 1.3, 1] }, gO);
    k.add(OCT(0.027), GL, { p: [0.05, 0.82, -0.05] }, gO);
    k.add(OCT(0.025), GC, { p: [-0.13, 0.8, 0.04] }, gO);
  }
}

function buildPlant(seed: SeedKind, stage: number, pot: number): ItemGeo {
  const k = new Kit(900 + pot * 37 + stage * 7 + (seed === 'flower' ? 1 : seed === 'tree' ? 2 : 3));
  if (seed === 'flower') flowerPlant(k, stage, pot);
  else if (seed === 'tree') treePlant(k, stage);
  else rarePlant(k, stage);
  return k.build();
}

// ---------------------------------------------------------------- 静态陈设小部件
/** 小盆栽：无盖小陶盆 + 菱形叶 / 小花（132~204 顶点） */
function miniPot(k: Kit, x: number, y: number, z: number, kind: number, s: number, pc: Col, fc: Col) {
  k.add(cyl(0.088 * s, 0.06 * s, 0.16 * s, 6, true), pc, { p: [x, y + 0.08 * s, z] }, { top: shade(pc as number, 0.2), ao: 0.22 });
  const p: V3 = [x, y + 0.125 * s, z];
  if (kind === 0) {
    // 观叶
    leafO(k, p, 0.4, 0.9, 0.28 * s, 0.11 * s, C.leaf, C.leafLight);
    leafO(k, p, 0.4 + 2.1, 0.95, 0.26 * s, 0.105 * s, C.leafDark, C.leaf);
    leafO(k, p, 0.4 + 4.2, 0.85, 0.27 * s, 0.105 * s, C.leaf, C.leafLight);
  } else if (kind === 1) {
    // 一朵小花
    leafO(k, p, 0.4, 0.85, 0.24 * s, 0.1 * s, C.leaf, C.leafLight);
    leafO(k, p, 0.4 + 2.4, 0.85, 0.22 * s, 0.095 * s, C.leafDark, C.leaf);
    const f: V3 = [x, y + 0.31 * s, z];
    for (let j = 0; j < 4; j++) leafO(k, f, j * 1.571 + 0.4, 0.12 - j * 0.03, 0.17 * s, 0.1 * s, fc, shade(fc as number, 0.25), 0.026);
    k.add(OCT(1), C.lemon, { p: f, s: [0.052 * s, 0.042 * s, 0.052 * s] }, { top: C.white });
  } else {
    // 小灌木 + 两朵小花
    k.add(sph(0.135 * s, 5, 3), C.leaf, { p: [x, y + 0.23 * s, z], s: [1.1, 0.9, 1.05] }, { top: C.leafLight, ao: 0.16 });
    leafO(k, p, 0.8, 1.2, 0.21 * s, 0.085 * s, C.leafDark, C.leaf);
    leafO(k, p, 2.8, 1.15, 0.21 * s, 0.085 * s, C.leaf, C.leafLight);
    k.add(OCT(0.052 * s), fc, { p: [x - 0.08 * s, y + 0.31 * s, z + 0.08 * s], s: [1, 0.8, 1] }, { top: shade(fc as number, 0.3) });
    k.add(OCT(0.044 * s), C.yellow, { p: [x + 0.11 * s, y + 0.2 * s, z + 0.1 * s], s: [1, 0.8, 1] }, { top: C.lemon });
  }
}

/** 陶盆（大盆，含土面）：300 顶点 */
function bigPot(k: Kit, x: number, z: number, pc: Col) {
  k.add(lathe([[0.18, 0], [0.285, 0.36], [0.3, 0.43], [0.245, 0.43], [0.235, 0.38], [0, 0.38]], 8), pc, { p: [x, 0, z] }, { top: shade(pc as number, 0.16), ao: 0.24 });
  k.add(cyl(0.24, 0.24, 0.016, 5), C.soilDark, { p: [x, 0.375, z] }, { top: C.soil });
}

/** 角落大盆栽（陶盆 + 茎 + 2 片软叶 + 3 片菱形叶，546 顶点） */
function bigPlant(k: Kit, x: number, z: number, pc: Col, s = 1) {
  k.group({ s }, () => {
    bigPot(k, x, z, pc);
    k.add(tube([[x, 0.38, z], [x + 0.05, 0.64, z + 0.02], [x + 0.02, 0.92, z - 0.01]], 0.036, 3, 3), C.trunkDark, {}, { top: C.trunk });
    const t: V3 = [x + 0.02, 0.9, z];
    leafM(k, t, 0.3, 0.72, 0.54, 0.26, C.leafDark, C.leafDeep);
    leafM(k, t, 0.3 + 2.2, 0.8, 0.5, 0.24, C.leaf, C.leafLight);
    leafO(k, t, 0.3 + 4.2, 0.55, 0.52, 0.21, C.leafDark, C.leaf, 0.03);
    leafO(k, t, 0.3 + 1.1, 0.55, 0.5, 0.2, C.leaf, C.leafLight, 0.03);
    leafO(k, [x + 0.02, 1.0, z], 0.3 + 3.2, 1.2, 0.4, 0.17, C.leaf, C.leafLight, 0.03);
  });
}

/** 3 级角落小树（陶盆 + 弯曲树干 + 蓬松树冠 + 小橘子，约 780 顶点） */
function cornerTree(k: Kit, x: number, z: number) {
  bigPot(k, x, z, C.coral);
  k.add(tube([[x, 0.38, z], [x + 0.06, 0.72, z + 0.03], [x - 0.04, 1.0, z], [x + 0.04, 1.28, z - 0.02]], 0.062, 4, 3), C.trunkDark, {}, { top: C.trunk, ao: 0.15 });
  k.add(tube([[x + 0.01, 0.95, z], [x + 0.3, 1.3, z + 0.04]], 0.036, 2, 3), C.trunkDark, {}, { top: C.trunk });
  k.add(sph(0.44, 6, 4), C.leafDark, { p: [x + 0.02, 1.66, z], s: [1.12, 0.86, 1.05] }, { top: C.leafLight, ao: 0.24 });
  k.add(sph(0.32, 5, 3), C.leaf, { p: [x - 0.36, 1.5, z + 0.06] }, { top: C.leafLight, ao: 0.16 });
  k.add(sph(0.31, 5, 3), C.leaf, { p: [x + 0.38, 1.48, z - 0.04] }, { top: C.leafLight, ao: 0.16 });
  k.add(sph(0.27, 5, 3), C.leafDark, { p: [x + 0.06, 2.0, z - 0.02] }, { top: C.leafLight });
  const fr: V3[] = [[x + 0.32, 1.48, z + 0.34], [x - 0.44, 1.42, z + 0.28], [x + 0.04, 1.8, z + 0.46], [x + 0.52, 1.64, z + 0.1]];
  fr.forEach((p) => k.add(sph(0.062, 4, 3), C.orange, { p }, { top: C.yellow, ao: 0.12 }));
}

/** 吊篮：两根吊绳 + 藤篮 + 绿植 + 三朵小花（360 顶点） */
function basket(k: Kit, x: number, topY: number, z: number, fc: Col) {
  const rimY = topY - 0.42;
  for (let j = 0; j < 2; j++) {
    const a = 0.7 + j * Math.PI;
    rod(k, [x, topY, z], [x + Math.cos(a) * 0.2, rimY, z + Math.sin(a) * 0.2], 0.02, C.cream, { top: C.sand });
  }
  k.add(lathe([[0.03, 0], [0.13, 0.03], [0.2, 0.15], [0.225, 0.2]], 6), C.woodDark, { p: [x, rimY - 0.2, z] }, { top: C.wood, ao: 0.2 });
  k.add(sph(0.2, 5, 3), C.leaf, { p: [x, rimY + 0.03, z], s: [1.15, 0.82, 1.15] }, { top: C.leafLight, ao: 0.18 });
  leafO(k, [x + 0.16, rimY - 0.02, z + 0.08], 0.6, -0.5, 0.27, 0.1, C.leafDark, C.leaf);
  leafO(k, [x - 0.08, rimY - 0.02, z + 0.17], 2.2, -0.55, 0.25, 0.095, C.leaf, C.leafLight);
  const fl: V3[] = [[x + 0.1, rimY + 0.14, z + 0.1], [x - 0.12, rimY + 0.12, z + 0.08], [x + 0.02, rimY + 0.2, z - 0.1]];
  fl.forEach((p, j) => k.add(OCT(j === 2 ? 0.04 : 0.052), j === 1 ? fc : (j === 0 ? C.yellow : C.white), { p, s: [1, 0.85, 1] }, { top: j === 1 ? shade(fc as number, 0.3) : C.white }));
}

// ---------------------------------------------------------------- 静态场景（按等级一次合并）
function buildStatic(level: number): { group: THREE.Group; geos: THREE.BufferGeometry[] } {
  const k = new Kit(101);
  const kg = new Kit(102);
  const WH = C.woodWhite, WHT = C.white;
  const glass = (w: number, h: number, d: number, xf: Xf) => kg.add(fbox(w, h, d), C.glass, xf, { top: C.iceLight });

  // ---------- 地板：底板 + 10 条木地板 + 前侧踢脚 ----------
  FB(k, 7.04, 0.16, 6.04, C.woodDark, { p: [0, -0.09, 0] }, { ao: 0.25 });
  for (let i = 0; i < 10; i++) {
    FB(k, 0.693, 0.034, 5.98, C.wood, { p: [-3.5 + 0.35 + i * 0.7, -0.017, 0] }, { top: C.woodLight, jit: 0.07 });
  }
  FB(k, 7.06, 0.13, 0.09, C.woodDark, { p: [0, -0.07, 3.0] }, { top: C.wood });

  // ---------- 后墙（z = -3.05）：白色木框 + 整面玻璃 ----------
  FB(k, 7.0, 0.40, 0.14, WH, { p: [0, 0.20, -3.05] }, { top: WHT, ao: 0.15 });
  FB(k, 7.14, 0.05, 0.26, WHT, { p: [0, 0.425, -3.03] }, { top: C.white });
  FB(k, 7.34, 0.16, 0.20, WH, { p: [0, 2.62, -3.05] }, { top: WHT });
  FB(k, 7.0, 0.05, 0.07, WH, { p: [0, 1.50, -3.06] }, { top: WHT });
  for (const x of [-1.75, 0, 1.75]) FB(k, 0.1, 2.10, 0.12, WH, { p: [x, 1.45, -3.05] }, { top: WHT });
  glass(6.9, 2.10, 0.025, { p: [0, 1.45, -3.05] });

  // ---------- 左右侧墙（x = ±3.55） ----------
  for (const sx of [-1, 1]) {
    const x = sx * 3.55;
    FB(k, 0.14, 0.40, 6.0, WH, { p: [x, 0.20, 0] }, { top: WHT, ao: 0.15 });
    FB(k, 0.26, 0.05, 6.1, WHT, { p: [sx * 3.53, 0.425, 0] }, { top: C.white });
    FB(k, 0.20, 0.16, 6.34, WH, { p: [x, 2.62, 0] }, { top: WHT });
    FB(k, 0.07, 0.05, 6.0, WH, { p: [x, 1.50, 0] }, { top: WHT });
    for (const z of [-1.5, 0, 1.5]) FB(k, 0.12, 2.10, 0.1, WH, { p: [x, 1.45, z] }, { top: WHT });
    glass(0.025, 2.10, 5.9, { p: [x, 1.45, 0] });
  }
  // 四角立柱 + 锥形柱帽
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 3.55, z = sz * 3.04;
    FB(k, 0.19, 2.74, 0.19, WH, { p: [x, 1.37, z] }, { top: WHT, ao: 0.12 });
    k.add(cone(0.13, 0.17, 6), WHT, { p: [x, 2.82, z] }, { top: C.white, ao: 0.1 });
  }
  // 侧墙墙顶压条
  FB(k, 0.27, 0.06, 6.46, WH, { p: [-3.55, 2.72, 0] }, { top: WHT });
  FB(k, 0.27, 0.06, 6.46, WH, { p: [3.55, 2.72, 0] }, { top: WHT });

  // ---------- 顶部人字桁架（不封顶）：后墙一榀 + 前移一榀 + 脊梁 ----------
  const APEX = 3.82, EAVE = 2.70;
  const rLen = Math.hypot(3.55, APEX - EAVE);
  const rAng = Math.atan2(APEX - EAVE, 3.55);
  for (const z of [-3.05, -2.2]) {
    FB(k, rLen + 0.08, 0.10, 0.12, WH, { p: [1.775, (APEX + EAVE) / 2, z], r: [0, 0, -rAng], mirror: true }, { top: WHT });
    FB(k, 0.08, APEX - EAVE - 0.08, 0.09, WH, { p: [0, (APEX + EAVE) / 2, z] }, { top: WHT });
  }
  FB(k, 7.1, 0.10, 0.11, WH, { p: [0, 2.63, -2.2] }, { top: WHT });
  FB(k, 0.1, 0.1, 1.02, WH, { p: [0, APEX - 0.01, -2.625] }, { top: WHT });

  // ---------- 吊灯（1~2 级挂在第二榀拉梁下，3 级换成串灯） ----------
  if (level < 3) {
    FB(k, 0.014, 0.2, 0.014, C.woodDark, { p: [1.35, 2.52, -2.2] }, { top: C.wood });
    k.add(cone(0.088, 0.07, 6), C.gold, { p: [1.35, 2.45, -2.2] }, { top: C.lemon });
    k.add(cyl(0.052, 0.068, 0.14, 6), C.lemon, { p: [1.35, 2.345, -2.2] }, { top: C.lantern, glow: true });
  }

  // ---------- 中央长木桌（桌面 y = 0.70，x ∈ [-2.35, 2.35]，z ∈ [-0.77, 0.27]） ----------
  k.add(box(4.7, 0.09, 1.04, 0.035, 1), C.wood, { p: [0, TOP_Y - 0.045, POT_Z] }, { top: C.woodLight, ao: 0.08 });
  for (const dz of [-0.18, 0.18]) FB(k, 4.56, 0.006, 0.012, shade(C.woodDark, -0.08), { p: [0, TOP_Y + 0.001, POT_Z + dz] });
  for (const sz of [-1, 1]) FB(k, 4.16, 0.12, 0.06, C.woodDark, { p: [0, TOP_Y - 0.14, POT_Z + sz * 0.42] }, { top: C.wood });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.add(lathe([[0.09, 0], [0.072, 0.32], [0.086, 0.61]], 5), C.woodDark, { p: [sx * 2.06, 0, POT_Z + sz * 0.38] }, { top: C.wood, ao: 0.2 });
  }
  FB(k, 4.0, 0.05, 0.08, C.woodDark, { p: [0, 0.17, POT_Z] }, { top: C.wood });
  for (const sx of [-1, 1]) FB(k, 0.07, 0.05, 0.84, C.woodDark, { p: [sx * 2.06, 0.17, POT_Z] }, { top: C.wood });

  // ---------- 三只陶盆（静态；植株与闪光单独成网格） ----------
  for (let i = 0; i < 3; i++) {
    const pc = POT_COLORS[i];
    k.add(lathe([[0.155, 0], [0.19, 0.06], [0.24, 0.30], [0.19, 0.30], [0, 0.268]], 8), pc, { p: [POTS_X[i], TOP_Y, POT_Z] }, { top: shade(pc as number, 0.18), ao: 0.22 });
    k.add(cyl(0.19, 0.19, 0.016, 5), C.soilDark, { p: [POTS_X[i], TOP_Y + 0.262, POT_Z] }, { top: C.soil });
  }

  // ---------- 后墙三层花架 + 6 盆小盆栽（3 / 2 / 1） ----------
  const SHZ = -2.79;
  for (const sx of [-1, 1]) FB(k, 0.06, 1.80, 0.42, WH, { p: [sx * 1.22, 0.90, SHZ] }, { top: WHT, ao: 0.15 });
  const tierY = [0.365, 0.945, 1.525];
  for (const y of tierY) FB(k, 2.50, 0.05, 0.42, C.wood, { p: [0, y - 0.025, SHZ] }, { top: C.woodLight, ao: 0.12 });
  const miniSpec: Array<[number, number, number, number, Col, Col]> = [
    // [层, x, kind, 缩放, 盆色, 花色]
    [0, -0.82, 1, 1.25, C.coral, C.pink], [0, 0.0, 0, 1.35, C.brick, C.yellow], [0, 0.82, 2, 1.25, C.copper, C.rose],
    [1, -0.56, 0, 1.05, C.copper, C.yellow], [1, 0.56, 1, 1.05, C.coral, C.yellow],
    [2, 0.0, 0, 0.95, C.brick, C.yellow],
  ];
  for (const [t, x, kind, s, pc, fc] of miniSpec) miniPot(k, x, tierY[t], SHZ, kind, s, pc, fc);
  // 顶层垂蔓
  leafO(k, [0.1, tierY[2] + 0.08, SHZ + 0.2], 0.25, -0.55, 0.3, 0.11, C.leaf, C.leafLight);
  leafO(k, [-0.09, tierY[2] - 0.12, SHZ + 0.21], 0.4, -1.1, 0.26, 0.1, C.leafDark, C.leaf);

  // ---------- 角落大盆栽（左后角；右后角 1~2 级另一盆，3 级换成小树） ----------
  bigPlant(k, -2.92, -2.28, C.copper);
  if (level >= 3) cornerTree(k, 2.84, -2.22);
  else bigPlant(k, 2.9, -2.26, C.brick, 0.92);

  // ---------- 吊篮（1 级 1 个，2 级 2 个，3 级 3 个） ----------
  basket(k, 1.55, 2.63, -2.2, C.yellow);
  if (level >= 2) basket(k, -1.55, 2.63, -2.2, C.pink);
  if (level >= 3) {
    // 右侧墙面的吊篮托架 + 第三个吊篮
    FB(k, 0.56, 0.05, 0.05, C.woodDark, { p: [3.22, 2.5, 1.95] }, { top: C.wood });
    rod(k, [3.5, 2.14, 1.95], [3.08, 2.47, 1.95], 0.04, C.woodDark, { top: C.wood });
    basket(k, 2.98, 2.5, 1.95, C.rose);
  }

  // ---------- 工具挂板（右侧墙）+ 小水缸 ----------
  {
    const bx = 3.465, by = 1.55, bz = -0.95;
    FB(k, 0.05, 0.86, 1.16, C.wood, { p: [bx, by, bz] }, { top: C.woodLight, ao: 0.12 });
    FB(k, 0.07, 0.07, 1.26, C.woodDark, { p: [bx - 0.01, by + 0.45, bz] }, { top: C.wood });
    FB(k, 0.07, 0.07, 1.26, C.woodDark, { p: [bx - 0.01, by - 0.45, bz] }, { top: C.wood });
    const tx = 3.415;
    // 小铲子
    FB(k, 0.032, 0.16, 0.04, C.woodRed, { p: [tx, 1.76, bz - 0.35] }, { top: C.coral });
    k.add(OCT(1), C.silver, { p: [tx, 1.58, bz - 0.35], s: [0.014, 0.135, 0.085] }, { top: C.white });
    // 枝剪（两片交叉的刀片 + 两只握把）
    FB(k, 0.024, 0.26, 0.032, C.iron, { p: [tx, 1.7, bz - 0.08], r: [0.24, 0, 0] }, { top: C.ironLight });
    FB(k, 0.024, 0.26, 0.032, C.iron, { p: [tx, 1.7, bz - 0.08], r: [-0.24, 0, 0] }, { top: C.ironLight });
    FB(k, 0.026, 0.13, 0.034, C.red, { p: [tx, 1.52, bz - 0.13], r: [0.3, 0, 0] }, { top: C.coral });
    FB(k, 0.026, 0.13, 0.034, C.red, { p: [tx, 1.52, bz - 0.03], r: [-0.3, 0, 0] }, { top: C.coral });
    // 小耙子
    FB(k, 0.028, 0.38, 0.03, C.wood, { p: [tx, 1.74, bz + 0.22] }, { top: C.woodLight });
    FB(k, 0.03, 0.05, 0.22, C.woodDark, { p: [tx, 1.54, bz + 0.22] }, { top: C.wood });
    FB(k, 0.026, 0.1, 0.024, C.woodDark, { p: [tx, 1.48, bz + 0.13] }, { top: C.wood });
    FB(k, 0.026, 0.1, 0.024, C.woodDark, { p: [tx, 1.48, bz + 0.31] }, { top: C.wood });
    // 挂在洞洞板上的小盆栽
    k.add(cyl(0.08, 0.055, 0.14, 6, true), C.coral, { p: [tx, 1.27, bz + 0.44] }, { top: C.coral });
    leafO(k, [tx, 1.32, bz + 0.44], 0.5, 0.8, 0.23, 0.095, C.leaf, C.leafLight);
    leafO(k, [tx, 1.32, bz + 0.44], 0.5 + 2.2, 0.85, 0.21, 0.09, C.leafDark, C.leaf);
    leafO(k, [tx, 1.32, bz + 0.44], 0.5 + 4.3, 0.75, 0.21, 0.09, C.leaf, C.leafLight);
  }
  {
    // 小水缸（工具板下方）
    const vx = 3.12, vz = -0.9;
    k.add(lathe([[0.19, 0], [0.25, 0.07], [0.26, 0.34], [0.235, 0.39], [0.2, 0.39], [0, 0.33]], 6), C.wood, { p: [vx, 0, vz] }, { top: C.woodLight, ao: 0.26 });
    k.add(cyl(0.2, 0.2, 0.02, 5), C.waterDeep, { p: [vx, 0.33, vz] }, { top: C.water });
  }

  // ---------- 桌下的种子箱与种子袋 ----------
  FB(k, 0.5, 0.24, 0.36, C.wood, { p: [-1.25, 0.12, -0.2] }, { top: C.woodLight, ao: 0.22 });
  FB(k, 0.22, 0.27, 0.12, C.cream, { p: [-1.35, 0.375, -0.17], r: [0, 0.18, -0.08] }, { top: C.white, ao: 0.1 });
  FB(k, 0.225, 0.08, 0.125, C.leaf, { p: [-1.352, 0.41, -0.167], r: [0, 0.18, -0.08] });
  FB(k, 0.21, 0.23, 0.12, C.sand, { p: [-1.08, 0.36, -0.15], r: [0, -0.25, 0.1] }, { top: C.cream, ao: 0.1 });
  FB(k, 0.215, 0.075, 0.125, C.coral, { p: [-1.076, 0.4, -0.148], r: [0, -0.25, 0.1] });

  // ---------- 石板小径（从镜头一侧蜿蜒通向长桌） + 草簇 ----------
  const stones: Array<[number, number, number, number]> = [[0.08, 2.82, 0.33, 0.21], [-0.13, 2.2, 0.3, 0.21], [0.13, 1.58, 0.34, 0.21], [-0.06, 0.98, 0.3, 0.19], [0.04, 0.46, 0.28, 0.17]];
  stones.forEach(([x, z, sx, sz], i) => {
    k.add(lump(1, 20 + i, 0.16, 2.2, 0), i % 2 ? C.stoneLight : C.stone, { p: [x, 0.018, z], s: [sx, 0.05, sz], r: [0, i * 0.7, 0] }, { top: C.cream, ao: 0.28, jit: 0.05 });
  });
  for (let j = 0; j < 3; j++) {
    const a = 0.5 + j * 2.1;
    k.add(cone(0.024, 0.12, 4), C.grassDark, { p: [-0.62 + Math.cos(a) * 0.035, 0.01, 1.5 + Math.sin(a) * 0.035], b: true, r: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3] }, { top: C.grassLight });
  }

  // ---------- 2 级：左侧墙花架（3 盆 + 小木桶）+ 喷泉小景 ----------
  if (level >= 2) {
    const sx = -3.27;
    for (const z of [-0.25, 2.05]) FB(k, 0.42, 1.45, 0.05, WH, { p: [sx, 0.725, z] }, { top: WHT, ao: 0.15 });
    const sy = [0.345, 0.865, 1.385];
    for (const y of sy) FB(k, 0.44, 0.05, 2.3, C.wood, { p: [sx, y - 0.025, 0.9] }, { top: C.woodLight, ao: 0.12 });
    miniPot(k, -3.21, sy[0], 0.3, 1, 1.2, C.copper, C.pink);
    miniPot(k, -3.21, sy[0], 1.5, 2, 1.2, C.coral, C.yellow);
    miniPot(k, -3.21, sy[2], 0.9, 0, 0.95, C.brick, C.yellow);
    // 中层的小木桶
    k.add(cyl(0.085, 0.065, 0.17, 6, true), C.wood, { p: [-3.21, sy[1] + 0.085, 0.9] }, { top: C.woodLight, ao: 0.2 });
    // 顶层垂蔓
    leafO(k, [-3.21, sy[2] + 0.06, 1.04], 1.4, -0.5, 0.27, 0.1, C.leaf, C.leafLight);

    // 小喷泉（左前方）：石盆 + 池水 + 立柱水盘 + 水柱与水珠
    const fx = -2.15, fz = 1.3;
    k.add(lathe([[0.38, 0], [0.47, 0.04], [0.5, 0.23], [0.43, 0.25], [0.4, 0.18], [0, 0.1]], 6), C.stone, { p: [fx, 0, fz] }, { top: C.stoneLight, ao: 0.24 });
    k.add(cyl(0.41, 0.41, 0.02, 6), C.waterDeep, { p: [fx, 0.228, fz] }, { top: C.water });
    k.add(lathe([[0.09, 0], [0.125, 0.05], [0.055, 0.3], [0.21, 0.5], [0, 0.56]], 6), C.stoneLight, { p: [fx, 0.18, fz] }, { top: C.cream, ao: 0.12 });
    k.add(cyl(0.17, 0.17, 0.014, 5), C.water, { p: [fx, 0.735, fz] }, { top: C.sky });
    k.add(tube([[fx, 0.745, fz], [fx, 0.88, fz], [fx, 0.97, fz]], 0.03, 4, 3), C.sky, {}, { top: C.iceLight });
    k.add(sph(0.075, 5, 3), C.iceLight, { p: [fx, 0.99, fz], s: [1.55, 0.7, 1.55] }, { top: C.white });
    for (const [dx, dy, dz] of [[0.17, 0.76, 0.05], [-0.15, 0.7, -0.07]] as Array<[number, number, number]>) {
      k.add(OCT(1), C.sky, { p: [fx + dx, dy, fz + dz], s: [0.024, 0.04, 0.024] }, { top: C.white });
    }
  }

  // ---------- 3 级：小池塘 + 玻璃圆顶小塔 + 串灯 ----------
  if (level >= 3) {
    // 小池塘（右前方）
    const px = 2.15, pz = 1.8;
    k.add(cyl(0.46, 0.46, 0.025, 6), C.waterDeep, { p: [px, 0.03, pz] }, { top: C.water });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.3;
      k.add(lump(1, 30 + i, 0.16, 2.2, 0), i % 2 ? C.stone : C.stoneLight, {
        p: [px + Math.cos(a) * 0.58, 0.04, pz + Math.sin(a) * 0.54], s: [0.23, 0.08, 0.19], r: [0, a * 1.7, 0],
      }, { top: C.cream, ao: 0.26, jit: 0.05 });
    }
    k.add(cyl(0.105, 0.105, 0.014, 5), C.moss, { p: [px - 0.15, 0.05, pz - 0.08] }, { top: C.grassLight });
    k.add(cyl(0.088, 0.088, 0.014, 5), C.moss, { p: [px + 0.17, 0.05, pz + 0.15] }, { top: C.grassLight });
    for (let j = 0; j < 3; j++) leafO(k, [px - 0.15, 0.09, pz - 0.08], j * 2.094 + 0.4, 0.35, 0.16, 0.095, C.pink, C.sakuraLight, 0.024);
    k.add(OCT(0.034), C.lemon, { p: [px - 0.15, 0.115, pz - 0.08] }, { top: C.white });

    // 玻璃圆顶小塔（左前角）：白色底座 + 玻璃钟罩 + 罩内发光晶花
    const cx = -2.95, cz = 2.42;
    k.add(lathe([[0.2, 0], [0.32, 0.04], [0.22, 0.23], [0.33, 0.42], [0, 0.42]], 8), WH, { p: [cx, 0, cz] }, { top: WHT, ao: 0.2 });
    k.add(cyl(0.05, 0.075, 0.07, 6), WH, { p: [cx, 1.435, cz] }, { top: WHT });
    k.add(cone(0.075, 0.11, 6), C.gold, { p: [cx, 1.52, cz] }, { top: C.lemon });
    for (let j = 0; j < 2; j++) crystalLeaf(k, [cx, 0.46, cz], j * 3.14 + 0.4, 0.7, 0.3, 0.07, j ? C.purple : C.violet);
    for (let j = 0; j < 3; j++) conePetal(k, [cx, 0.83, cz], j * 2.094, 0.5, 0.21, 0.065, C.cyan, C.white);
    k.add(OCT(0.062), C.lemon, { p: [cx, 0.86, cz], s: [1, 1.3, 1] }, { top: C.white, glow: true, flat: true });
    kg.add(lathe([[0.235, 0], [0.235, 0.6], [0.19, 0.82], [0.1, 0.95], [0, 0.985]], 6), C.glass, { p: [cx, 0.44, cz] }, { top: C.iceLight });

    // 串灯：后墙前一道（7 颗）+ 左侧墙一道（3 颗）
    const p1: V3[] = [];
    for (let i = 0; i <= 6; i++) { const u = i / 6; p1.push([-3.4 + u * 6.8, 2.44 - Math.sin(u * Math.PI) * 0.36, -2.52]); }
    k.add(tube(p1, 0.012, 6, 3), C.iron, {}, { top: C.ironLight });
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.5) / 7;
      k.add(OCT(1), i % 3 === 1 ? C.lemon : C.lantern, { p: [-3.4 + u * 6.8, 2.44 - Math.sin(u * Math.PI) * 0.36 - 0.06, -2.52], s: [0.05, 0.068, 0.05] }, { top: C.white, glow: true, flat: true });
    }
    const p2: V3[] = [];
    for (let i = 0; i <= 4; i++) { const u = i / 4; p2.push([-3.44, 2.46 - Math.sin(u * Math.PI) * 0.3, -2.3 + u * 4.8]); }
    k.add(tube(p2, 0.012, 3, 3), C.iron, {}, { top: C.ironLight });
    for (let i = 0; i < 3; i++) {
      const u = (i + 0.5) / 3;
      k.add(OCT(1), i % 2 ? C.lantern : C.lemon, { p: [-3.44, 2.46 - Math.sin(u * Math.PI) * 0.3 - 0.055, -2.3 + u * 4.8], s: [0.046, 0.064, 0.046] }, { top: C.white, glow: true, flat: true });
    }
  }

  const geo = k.build();
  const ggeo = kg.build();
  const item = makeItemMesh(geo);
  const group = new THREE.Group();
  group.add(item);
  const gm = new THREE.Mesh(ggeo.main, glassMat);
  gm.castShadow = false; gm.receiveShadow = false; gm.renderOrder = 2;
  group.add(gm);
  const geos: THREE.BufferGeometry[] = [geo.main, ggeo.main];
  if (geo.glow) geos.push(geo.glow);
  return { group, geos };
}

/** 可收获闪光：4 颗小菱形光点（glow 通道，96 顶点） */
function buildSparkles(): THREE.BufferGeometry {
  const k = new Kit(4242);
  const spec: Array<[number, number, number, number, Col]> = [
    [0.21, 0.7, 0.05, 0.045, C.lemon], [-0.2, 0.82, 0.02, 0.038, C.white], [0.04, 1.0, -0.1, 0.05, C.lemon], [-0.07, 0.62, 0.17, 0.034, C.gold],
  ];
  for (const [x, y, z, r, c] of spec) k.add(OCT(1), c, { p: [x, y, z], s: [r, r * 1.35, r] }, { top: C.white, glow: true, flat: true });
  const g = k.build();
  g.main.dispose();
  return g.glow as THREE.BufferGeometry;
}

/** 浇水壶（壶底在原点，壶嘴朝 +X，提手朝 -X；约 468 顶点） */
function buildCan(): ItemGeo {
  const k = new Kit(501);
  k.add(lathe([[0.095, 0], [0.132, 0.03], [0.135, 0.16], [0.112, 0.245], [0.098, 0.25]], 8), C.cyan, {}, { top: C.iceLight, ao: 0.22 });
  k.add(cyl(0.092, 0.092, 0.012, 5), C.water, { p: [0, 0.246, 0] }, { top: C.sky });
  k.add(tube([[0.11, 0.07, 0], [0.22, 0.1, 0], [0.33, 0.21, 0], [0.375, 0.265, 0]], 0.03, 5, 3), C.cyan, {}, { top: C.iceLight });
  k.add(cone(0.062, 0.07, 6), C.sky, { p: [0.402, 0.294, 0], r: [0, 0, -0.85] }, { top: C.iceLight });
  k.add(tube([[-0.1, 0.22, 0], [-0.2, 0.238, 0], [-0.27, 0.17, 0], [-0.25, 0.09, 0], [-0.15, 0.055, 0], [-0.112, 0.075, 0]], 0.022, 5, 3), C.cyan, {}, { top: C.iceLight });
  return k.build();
}

/** 水珠链：6 颗沿 -Y 等距排列的小水珠（0.07 间距，循环下移即可形成连续落水；144 顶点） */
function buildDrops(): ItemGeo {
  const k = new Kit(909);
  const jx = [0.012, -0.016, 0.01, -0.01, 0.014, -0.008];
  const jz = [-0.01, 0.012, 0.006, -0.012, 0.004, 0.008];
  for (let i = 0; i < 6; i++) {
    k.add(OCT(1), C.sky, { p: [jx[i], -i * 0.07, jz[i]], s: [0.023 - i * 0.001, 0.037, 0.023 - i * 0.001] }, { top: C.white });
  }
  return k.build();
}

// ---------------------------------------------------------------- 蝴蝶飞行路线
interface Lane { cx: number; cy: number; cz: number; rx: number; rz: number; fig8: boolean; sp: number; ph: number }
const LANES: Lane[] = [
  { cx: -1.6, cy: 1.78, cz: 0.75, rx: 0.95, rz: 0.6, fig8: false, sp: 0.62, ph: 0.0 },
  { cx: 1.45, cy: 1.82, cz: 0.45, rx: 0.8, rz: 0.62, fig8: true, sp: 0.7, ph: 1.1 },
  { cx: 0.05, cy: 2.02, cz: 1.3, rx: 1.05, rz: 0.52, fig8: false, sp: 0.5, ph: 2.2 },
  { cx: 2.3, cy: 1.66, cz: -0.55, rx: 0.4, rz: 0.5, fig8: false, sp: 0.72, ph: 0.6 },
  { cx: -2.0, cy: 1.56, cz: 1.2, rx: 0.58, rz: 0.55, fig8: true, sp: 0.66, ph: 3.1 },
  { cx: 0.3, cy: 2.06, cz: -1.55, rx: 0.65, rz: 0.45, fig8: false, sp: 0.58, ph: 4.0 },
];

interface Critter { model: AnimalModel; anim: Animator; lane: Lane; yaw: number; px: number; pz: number; init: boolean }
interface PotState { seed: SeedKind | null; grow: number; ready: boolean; stage: number; scale: number; key: string; group: THREE.Group | null }

// ---------------------------------------------------------------- 房间实现
class Greenhouse implements GreenhouseRoom {
  readonly id = 'greenhouse' as const;
  readonly name = '花房';
  readonly group = new THREE.Group();
  readonly camera = { pos: [0, 7.5, 9.5] as V3, target: [0, 0.9, -0.3] as V3, fov: 32 };
  readonly spots: Record<string, V3> = {
    pot0: [POTS_X[0], SOIL_Y, POT_Z],
    pot1: [POTS_X[1], SOIL_Y, POT_Z],
    pot2: [POTS_X[2], SOIL_Y, POT_Z],
    shelf: [0, 0.95, -2.45],
    can: [CAN_REST[0], TOP_Y + 0.16, CAN_REST[2]],
  };

  private level = 1;
  private staticGroup: THREE.Group | null = null;
  private staticGeos: THREE.BufferGeometry[] = [];
  private readonly ownGeos = new Set<THREE.BufferGeometry>();
  private readonly plantCache = new Map<string, ItemGeo>();
  private readonly pots: PotState[] = [
    { seed: 'flower', grow: 0.92, ready: true, stage: -1, scale: 1, key: '', group: null },
    { seed: 'tree', grow: 0.55, ready: false, stage: -1, scale: 1, key: '', group: null },
    { seed: 'rare', grow: 1, ready: true, stage: -1, scale: 1, key: '', group: null },
  ];
  private readonly spark: THREE.Mesh[] = [];
  private readonly sparkGeo: THREE.BufferGeometry;
  private readonly can: THREE.Group;
  private readonly drops: THREE.Group;
  private readonly light: THREE.PointLight;
  private readonly lightBack: THREE.PointLight;
  private readonly waterState = { active: false, i: 0, t: 0 };
  private readonly critters: Critter[] = [];
  private critterCount = 0;
  private disposed = false;

  constructor() {
    // 静态结构（1 级先建一次，open 时 setLevel 会按需重建）
    this.rebuildStatic();

    // 浇水壶与水珠
    const canGeo = buildCan();
    this.own(canGeo);
    this.can = makeItemMesh(canGeo);
    this.can.position.set(CAN_REST[0], CAN_REST[1], CAN_REST[2]);
    this.can.rotation.y = CAN_REST_RY;
    this.group.add(this.can);
    const dropGeo = buildDrops();
    this.own(dropGeo);
    this.drops = makeItemMesh(dropGeo);
    this.drops.visible = false;
    this.group.add(this.drops);

    // 可收获闪光（三盆共享同一份发光几何体）
    this.sparkGeo = buildSparkles();
    this.ownGeos.add(this.sparkGeo);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(this.sparkGeo, glowMat);
      m.position.set(POTS_X[i], SOIL_Y, POT_Z);
      m.visible = false;
      this.group.add(m);
      this.spark.push(m);
    }

    // 夜间暖光：房间中央一盏 + 后墙花架前补一盏
    this.light = new THREE.PointLight(0xffd49a, 0, 11, 1.5);
    this.light.position.set(0, 2.25, 0.3);
    this.lightBack = new THREE.PointLight(0xffd9a6, 0, 8, 1.5);
    this.lightBack.position.set(0, 2.3, -1.9);
    this.group.add(this.light, this.lightBack);

    // 初始盆栽状态
    for (let i = 0; i < 3; i++) this.applyPot(i);
    this.setCritters(3);
  }

  private own(geo: ItemGeo) {
    this.ownGeos.add(geo.main);
    if (geo.glow) this.ownGeos.add(geo.glow);
  }

  private rebuildStatic() {
    if (this.staticGroup) {
      this.group.remove(this.staticGroup);
      for (const g of this.staticGeos) { g.dispose(); this.ownGeos.delete(g); }
      this.staticGeos = [];
    }
    const st = buildStatic(this.level);
    this.staticGroup = st.group;
    this.staticGeos = st.geos;
    for (const g of st.geos) this.ownGeos.add(g);
    this.group.add(st.group);
  }

  // ------------------------------------------------------------ 花盆与植株
  setPot(i: number, seed: SeedKind | null, grow: number, ready: boolean) {
    if (i < 0 || i > 2 || !Number.isInteger(i)) return;
    const g = Number.isFinite(grow) ? Math.max(0, Math.min(1, grow)) : 0;
    this.pots[i].seed = seed;
    this.pots[i].grow = g;
    this.pots[i].ready = !!ready;
    this.applyPot(i);
  }

  private applyPot(i: number) {
    const st = this.pots[i];
    const stage = st.seed ? Math.min(4, Math.floor(st.grow * 5 + 1e-6)) : -1;
    const frac = st.seed ? Math.max(0, Math.min(1, st.grow * 5 - stage)) : 0;
    const scale = 0.82 + 0.34 * frac; // 同一阶段内用缩放表现连续生长
    const key = st.seed ? st.seed + ':' + stage + ':' + i : 'empty';
    if (key !== st.key) {
      st.key = key;
      if (st.group) { this.group.remove(st.group); st.group = null; }
      if (st.seed) {
        let geo = this.plantCache.get(key);
        if (!geo) {
          geo = buildPlant(st.seed, stage, i);
          this.plantCache.set(key, geo);
          this.own(geo);
        }
        const grp = makeItemMesh(geo);
        grp.position.set(POTS_X[i], SOIL_Y, POT_Z);
        this.group.add(grp);
        st.group = grp;
      }
    }
    st.stage = stage;
    st.scale = scale;
    if (st.group) st.group.scale.setScalar(scale);
    const sp = this.spark[i];
    sp.visible = !!st.seed && st.ready;
    sp.scale.setScalar(1);
  }

  // ------------------------------------------------------------ 浇水
  water(i: number) {
    if (i < 0 || i > 2 || !Number.isInteger(i)) return;
    this.waterState.active = true;
    this.waterState.i = i;
    this.waterState.t = 0;
  }

  // ------------------------------------------------------------ 蝴蝶
  setCritters(n: number) {
    const count = Math.max(0, Math.min(6, Math.round(Number.isFinite(n) ? n : 0)));
    this.critterCount = count;
    for (let i = 0; i < count; i++) {
      const c = this.ensureCritter(i);
      if (!c) break;
      if (c.model.root.parent !== this.group) this.group.add(c.model.root);
    }
    for (let i = count; i < this.critters.length; i++) {
      const c = this.critters[i];
      if (c.model.root.parent === this.group) this.group.remove(c.model.root);
    }
  }

  private ensureCritter(i: number): Critter | null {
    while (this.critters.length <= i) {
      const def = getSpecies('butterfly');
      if (!def) return null;
      const model = new AnimalModel('butterfly');
      model.root.scale.setScalar(1.18);
      const anim = new Animator(model, def.clips);
      anim.play('move', 0.01);
      const lane = LANES[this.critters.length % LANES.length];
      this.critters.push({ model, anim, lane, yaw: this.critters.length * 1.1, px: 0, pz: 0, init: false });
    }
    return this.critters[i];
  }

  /** 可停靠的花位：当前已长到一定阶段的盆栽 + 固定花位（随等级增加） */
  private perches(): V3[] {
    const out: V3[] = [];
    for (let i = 0; i < 3; i++) {
      const st = this.pots[i];
      if (st.seed && st.stage >= 2) out.push([POTS_X[i], SOIL_Y + PLANT_TOP[st.seed][st.stage] * st.scale + 0.01, POT_Z + 0.02]);
    }
    out.push([0, 1.86, -2.72], [-0.82, 0.74, -2.76], [-2.88, 1.32, -2.26], [1.55, 2.36, -2.2]);
    if (this.level >= 3) out.push([2.86, 2.28, -2.22]);
    else out.push([2.88, 1.3, -2.24]);
    if (this.level >= 2) out.push([-1.55, 2.36, -2.2], [-3.2, 1.7, 0.9], [-2.46, 0.34, 1.5]);
    if (this.level >= 3) out.push([2.98, 2.24, 1.95], [2.0, 0.16, 1.72]);
    return out;
  }

  private updateCritters(dt: number, t: number) {
    const perches = this.perches();
    for (let i = 0; i < this.critterCount && i < this.critters.length; i++) {
      const c = this.critters[i];
      const l = c.lane;
      const P = 12 + (i % 3) * 1.8;
      const tau = t + i * 3.05;
      const landStart = 2.6 + i * 0.25;
      const tt = tau % P;
      const k = perches.length ? pulse(landStart, landStart + 3.2, tt, 1.0) : 0;
      // 路线飞行位置（圆形 / 8 字）
      const a = t * l.sp + l.ph;
      const fx = l.fig8 ? Math.sin(a) * l.rx : Math.cos(a) * l.rx;
      const fz = l.fig8 ? Math.sin(a * 2) * 0.5 * l.rz : Math.sin(a) * l.rz;
      const fy = l.cy + Math.sin(a * 2 + l.ph) * 0.16;
      let x = l.cx + fx, y = fy, z = l.cz + fz;
      if (k > 0) {
        const cycle = Math.floor(tau / P);
        const p = perches[(i * 3 + cycle) % perches.length];
        x = lerp(x, p[0], k);
        y = lerp(y, p[1], k) + 0.016 * Math.sin(t * 9 + i) * k;
        z = lerp(z, p[2], k);
      }
      // 朝向：沿飞行方向平滑转向
      if (dt > 1e-4 && c.init) {
        const vx = (x - c.px) / dt, vz = (z - c.pz) / dt;
        if (Math.hypot(vx, vz) > 0.06) {
          let d = Math.atan2(vx, vz) - c.yaw;
          while (d > Math.PI) d -= Math.PI * 2;
          while (d < -Math.PI) d += Math.PI * 2;
          c.yaw += d * Math.min(1, dt * 7);
        }
      }
      c.px = x; c.pz = z; c.init = true;
      c.model.root.position.set(x, y, z);
      c.model.root.rotation.y = c.yaw;
      c.anim.play(k > 0.62 ? 'eat' : 'move', 0.28);
      c.anim.update(dt, 0.02, 1);
    }
  }

  /** 浇水时壶的悬停位置：壶嘴略高于当前植株顶端（空盆则贴近土面） */
  private hoverOf(i: number): V3 {
    const st = this.pots[i];
    const top = st.seed && st.stage >= 0 ? PLANT_TOP[st.seed][st.stage] * st.scale : 0;
    return [POTS_X[i] - 0.47, Math.max(1.55, SOIL_Y + top + 0.26), POT_Z + 0.01];
  }

  // ------------------------------------------------------------ 浇水动画
  private updateWater(dt: number, t: number) {
    const w = this.waterState;
    if (w.active) {
      w.t += dt;
      if (w.t >= WATER_T) { w.active = false; w.t = 0; }
    }
    if (!w.active) {
      this.can.position.set(CAN_REST[0], CAN_REST[1], CAN_REST[2]);
      this.can.rotation.set(0, CAN_REST_RY, 0);
      this.drops.visible = false;
      return;
    }
    const i = w.i;
    const hover = this.hoverOf(i);
    const u = w.t;
    const T1 = 0.32, T2 = 1.2; // 飞去 0→T1，倾倒 T1→T2，飞回 T2→WATER_T
    let px = CAN_REST[0], py = CAN_REST[1], pz = CAN_REST[2], rz = 0, ry = CAN_REST_RY;
    let pouring = 0;
    if (u < T1) {
      const e = sm(0, 1, u / T1);
      px = lerp(CAN_REST[0], hover[0], e); pz = lerp(CAN_REST[2], hover[2], e);
      py = lerp(CAN_REST[1], hover[1], e) + Math.sin(Math.PI * e) * 0.35;
      rz = -POUR_RZ * sm(0.45, 1, e);
      ry = lerp(CAN_REST_RY, 0, e);
    } else if (u < T2) {
      const kk = sm(T1, T1 + 0.16, u) * (1 - sm(T2 - 0.1, T2, u));
      px = hover[0]; pz = hover[2]; py = hover[1] + 0.012 * Math.sin(t * 16);
      rz = -POUR_RZ * kk + 0.025 * Math.sin(t * 24) * kk;
      ry = 0.05 * Math.sin(t * 3.2) * kk;
      pouring = kk;
    } else {
      const e = sm(0, 1, (u - T2) / Math.max(1e-3, WATER_T - T2));
      px = lerp(hover[0], CAN_REST[0], e); pz = lerp(hover[2], CAN_REST[2], e);
      py = lerp(hover[1], CAN_REST[1], e) + Math.sin(Math.PI * e) * 0.3;
      rz = -POUR_RZ * (1 - sm(0, 0.55, e));
      ry = lerp(0, CAN_REST_RY, e);
    }
    this.can.position.set(px, py, pz);
    this.can.rotation.set(0, ry, rz);
    // 水珠：从壶嘴落向盆里
    const show = pouring > 0.82;
    this.drops.visible = show;
    if (show) {
      const lx = 0.43, ly = 0.28;
      const x1 = lx * Math.cos(rz) - ly * Math.sin(rz);
      const y1 = lx * Math.sin(rz) + ly * Math.cos(rz);
      const tipX = px + x1 * Math.cos(ry);
      const tipY = py + y1;
      const tipZ = pz - x1 * Math.sin(ry);
      this.drops.position.set(tipX, tipY - ((t * 1.9) % 0.07), tipZ);
    }
  }

  // ------------------------------------------------------------ 等级
  setLevel(level: number) {
    const lv = Math.max(1, Math.min(3, Math.round(level)));
    if (lv === this.level && this.staticGroup) return;
    this.level = lv;
    this.rebuildStatic();
  }

  // ------------------------------------------------------------ 每帧
  update(dt: number, t: number, night: number) {
    if (this.disposed) return;
    this.light.intensity = night * 7;
    this.lightBack.intensity = night * 3.2;
    // 盆栽：成熟时整株轻摇并点亮闪光，平时微微呼吸
    for (let i = 0; i < 3; i++) {
      const st = this.pots[i];
      if (st.group) {
        const amp = st.ready ? 0.065 : 0.011;
        st.group.rotation.z = Math.sin(t * 2.4 + i * 1.9) * amp;
        st.group.rotation.x = Math.cos(t * 1.9 + i * 1.3) * amp * 0.6;
      }
      const sp = this.spark[i];
      if (sp.visible) {
        sp.rotation.y = t * 1.5 + i * 2.1;
        const sc = 1 + 0.1 * Math.sin(t * 4.2 + i * 1.3);
        sp.scale.setScalar(sc);
        sp.position.y = SOIL_Y + 0.025 * Math.sin(t * 3.1 + i);
      }
    }
    this.updateWater(dt, t);
    this.updateCritters(dt, t);
  }

  // ------------------------------------------------------------ 预览参数
  debug(q: URLSearchParams) {
    for (let i = 0; i < 3; i++) {
      const pk = q.get('pot' + i), gk = q.get('grow' + i), rk = q.get('ready' + i);
      if (pk === null && gk === null && rk === null) continue;
      const cur = this.pots[i];
      let seed: SeedKind | null = cur.seed;
      if (pk !== null) seed = pk === 'flower' || pk === 'tree' || pk === 'rare' ? pk : null;
      const gv = gk !== null ? Number(gk) : NaN;
      const grow = Number.isFinite(gv) ? gv : cur.grow;
      const ready = rk !== null ? rk === '1' || rk === 'true' : cur.ready;
      this.setPot(i, seed, grow, ready);
    }
    const ck = q.get('critters');
    if (ck !== null) { const n = parseInt(ck, 10); if (Number.isFinite(n)) this.setCritters(n); }
    const wk = q.get('water');
    if (wk !== null) { const n = parseInt(wk, 10); if (Number.isFinite(n)) this.water(n); }
  }

  // ------------------------------------------------------------ 释放
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const c of this.critters) {
      if (c.model.root.parent === this.group) this.group.remove(c.model.root);
    }
    this.group.clear();
    for (const g of this.ownGeos) g.dispose();
    this.ownGeos.clear();
    this.plantCache.clear();
    this.staticGeos = [];
    this.staticGroup = null;
  }
}

export default function create(): GreenhouseRoom {
  return new Greenhouse();
}
