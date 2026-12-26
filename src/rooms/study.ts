// 书房（study）：温暖安静的书房室内场景（程序化建模）。
// 剖面盒景：地板 7×6（x∈[-3.5,3.5]，z∈[-3,3]，y=0 为地板表面），后墙 z=-3，左右墙 x=±3.5，墙高 2.6，不建前墙与天花板。
// 静态部分用 Kit 合并成 1 个网格（按等级缓存）；会变的部分（幼苗、盆栽、书、钟表指针、窗外天色）单独建网格。
import * as THREE from 'three';
import {
  Kit, box, sph, cyl, cone, tor, lathe, rcyl, disc, tube, cluster, mulberry32,
  type V3, type Col, type Xf, type AddOpts, type ItemGeo,
} from '../gfx/geo';
import { C, shade } from '../gfx/palette';
import { softMat, glowMat } from '../gfx/mat';
import type { StudyRoom } from './types';

// ================================================================ 尺寸与位置常量
const WALL_H = 2.6;
const WT = 0.14;

/** 后墙窗洞：x∈[x0,x1]，y∈[y0,y1] */
const WIN = { x0: -1.8, x1: 0.2, y0: 0.95, y1: 2.4 };

/** 书桌（桌面高 0.7，宽 1.9，深 0.76） */
const DESK = { x: -0.8, z: -2.3, w: 1.9, d: 0.76, h: 0.7 };
/** 桌面“专注幼苗”花盆位置（spots.seed） */
const SEED: V3 = [-0.78, 0.7, -2.04];
/** 幼苗花盆内土面高度（相对花盆底部） */
const SEED_SOIL = 0.135;
/** 专注幼苗生长进度量化份数（几何体按量化后的状态缓存） */
const GROW_STEPS = 60;

/** 桌面小闹钟（表盘朝 +Z） */
const CLOCK = { x: -0.05, y: 0.82, z: -2.1 };
/** 后墙挂钟（小黑板上方） */
const WCLOCK = { x: 1.0, y: 2.16 };

/** 专注盆栽：花架位置、花架高度、大盆土面高度（相对花架顶面） */
const STAND: V3 = [-2.55, 0, 1.35];
const STAND_H = 0.52;
const PLANT: V3 = [STAND[0], STAND_H, STAND[2]];
const PLANT_SOIL = 0.345;

/** 悬臂位置：吊灯挂在右墙悬臂下；3 级左吊篮挂在左墙短悬臂下、右吊篮与吊灯同臂 */
const PENDANT_X = 1.98, PENDANT_Z = 1.45;
const BASKET_L_Z = 0.55;

// ================================================================ 轻量建模助手
/** 斜切盒：6 面 + 12 条斜棱 + 8 个角，共 44 个三角形（132 顶点），比圆角盒省 2.4 倍顶点，硬边仍带倒角 */
function chamferBox(w: number, h: number, d: number, b = 0.02): THREE.BufferGeometry {
  const hx = w / 2, hy = h / 2, hz = d / 2;
  const t = Math.min(b, hx * 0.85, hy * 0.85, hz * 0.85);
  // 每个角上落在 X / Y / Z 三个面上的切角点
  const P = (a: number, sx: number, sy: number, sz: number): V3 => [
    sx * (a === 0 ? hx : hx - t),
    sy * (a === 1 ? hy : hy - t),
    sz * (a === 2 ? hz : hz - t),
  ];
  const tris: V3[][] = [];
  const quad = (p0: V3, p1: V3, p2: V3, p3: V3) => { tris.push([p0, p1, p2], [p0, p2, p3]); };
  const S = [-1, 1];
  for (const s of S) quad(P(0, s, -1, -1), P(0, s, 1, -1), P(0, s, 1, 1), P(0, s, -1, 1));
  for (const s of S) quad(P(1, -1, s, -1), P(1, -1, s, 1), P(1, 1, s, 1), P(1, 1, s, -1));
  for (const s of S) quad(P(2, -1, -1, s), P(2, 1, -1, s), P(2, 1, 1, s), P(2, -1, 1, s));
  for (const sx of S) for (const sy of S) quad(P(0, sx, sy, -1), P(1, sx, sy, -1), P(1, sx, sy, 1), P(0, sx, sy, 1));
  for (const sx of S) for (const sz of S) quad(P(0, sx, -1, sz), P(0, sx, 1, sz), P(2, sx, 1, sz), P(2, sx, -1, sz));
  for (const sy of S) for (const sz of S) quad(P(1, -1, sy, sz), P(2, -1, sy, sz), P(2, 1, sy, sz), P(1, 1, sy, sz));
  for (const sx of S) for (const sy of S) for (const sz of S) tris.push([P(0, sx, sy, sz), P(1, sx, sy, sz), P(2, sx, sy, sz)]);
  const pos = new Float32Array(tris.length * 9);
  tris.forEach((tr, i) => {
    const [a, b2, c] = tr;
    const ux = b2[0] - a[0], uy = b2[1] - a[1], uz = b2[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const cx = (a[0] + b2[0] + c[0]) / 3, cy = (a[1] + b2[1] + c[1]) / 3, cz = (a[2] + b2[2] + c[2]) / 3;
    const ord = nx * cx + ny * cy + nz * cz < 0 ? [a, c, b2] : [a, b2, c];
    ord.forEach((p, j) => pos.set(p, i * 9 + j * 3));
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** 圆角盒（1 段倒角，324 顶点）——用在需要柔软圆润轮廓的主体上 */
const W = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}, r = 0.035) =>
  k.add(box(w, h, d, r, 1), c, xf, o);
/** 斜切盒（132 顶点）——用在墙板、层板、相框、书本等大量重复件上 */
const B = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}, b = 0.02) =>
  k.add(chamferBox(w, h, d, b), c, xf, o);
/** 球（默认 8×6，240 顶点；小零件用 5×3=60 或 6×4=108） */
const sp = (k: Kit, r: number, c: Col, xf: Xf = {}, o: AddOpts = {}, ws = 8, hs = 6) => k.add(sph(r, ws, hs), c, xf, o);
/** 圆柱（默认 10 段，120 顶点） */
const cy = (k: Kit, rt: number, rb: number, h: number, c: Col, xf: Xf = {}, o: AddOpts = {}, seg = 10) => k.add(cyl(rt, rb, h, seg), c, xf, o);

/** 给颜色加白/加暗（通用版 shade，支持 Col） */
function tint(c: Col, amt: number): THREE.Color {
  const col = new THREE.Color(c);
  if (amt >= 0) col.lerp(new THREE.Color(0xffffff), amt);
  else col.lerp(new THREE.Color(0x3a2f45), -amt);
  return col;
}

/** 两点之间的圆木棍（茎、枝条、三脚架腿等） */
function stick(k: Kit, a: V3, b: V3, r0: number, r1: number, c: Col, top?: Col, seg = 6) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  const th = Math.acos(Math.max(-1, Math.min(1, dy / len)));
  const ph = Math.atan2(dx, dz);
  const o: AddOpts = { ao: 0.12 };
  if (top !== undefined) o.top = top;
  k.add(cyl(r1, r0, len, seg), c, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [th, ph, 0] }, o);
}

/** 轻量叶片：从原点沿 +Z 伸出的扁椭球（ws×hs 控制面数） */
function leafGeo(len: number, wid: number, thick: number, ws = 6, hs = 4): THREE.BufferGeometry {
  const g = sph(1, ws, hs);
  g.scale(wid / 2, thick, len / 2);
  g.translate(0, 0, len / 2);
  return g;
}
/** 放一片叶子：p 为叶柄位置，yaw 为朝向，pitch 为向上抬起角度 */
function lf(k: Kit, p: V3, yaw: number, pitch: number, len: number, wid: number, color: Col, top: Col, glow = false, ws = 6, hs = 4) {
  const o: AddOpts = { top };
  if (glow) o.glow = true;
  k.add(leafGeo(len, wid, Math.min(0.018, len * 0.14), ws, hs), color, { p, r: [-pitch, yaw, 0] }, o);
}

/** 小花：5 片花瓣 + 花心（每朵约 300 顶点）；glow 时进入发光通道（夜晚发亮） */
function bloom(k: Kit, p: V3, size: number, color: Col, glow = false, tilt = 0.55, yaw0 = 0) {
  const o: AddOpts = { top: tint(color, 0.35) };
  if (glow) o.glow = true;
  for (let i = 0; i < 5; i++) {
    const a = yaw0 + (i / 5) * Math.PI * 2 + 0.31;
    k.add(leafGeo(size, size * 0.86, size * 0.17, 4, 3), color, { p, r: [-tilt, a, 0] }, o);
  }
  const co: AddOpts = { top: C.lemon };
  if (glow) co.glow = true;
  k.add(sph(size * 0.27, 5, 3), glow ? C.lemon : C.yellow, { p: [p[0], p[1] + size * 0.2, p[2]] }, co);
}

/** 花苞：椭球 + 两片萼 */
function bud(k: Kit, p: V3, size: number, color: Col, glow = false) {
  const o: AddOpts = { top: tint(color, 0.35), ao: 0.1 };
  if (glow) o.glow = true;
  k.add(sph(1, 6, 4), color, { p, s: [size, size * 1.45, size] }, o);
  lf(k, [p[0], p[1] - size * 0.95, p[2]], 0.4, 0.5, size * 2.3, size * 1.25, C.leaf, C.leafLight, false, 5, 3);
  lf(k, [p[0], p[1] - size * 0.95, p[2]], 0.4 + Math.PI, 0.5, size * 2.3, size * 1.25, C.leaf, C.leafLight, false, 5, 3);
}

/** 在树冠各团块表面按黄金角取 n 个点（用于花、花苞的分布）；front=true 时只取朝向镜头（+Z）的前半圈，避免花朵落在背面被挡住 */
function lobePoints(lobes: Array<[number, number, number, number]>, n: number, seed: number, front = false): Array<{ p: V3; r: number }> {
  const out: Array<{ p: V3; r: number }> = [];
  for (let i = 0; i < n; i++) {
    const lb = lobes[i % lobes.length];
    const rnd = mulberry32(seed + i * 197);
    const raw = i * 2.39996 + rnd() * 0.9;
    const yaw = front ? (raw % Math.PI) - Math.PI / 2 : raw;
    const pol = 0.45 + rnd() * 1.2;
    const R = lb[3] * 0.97;
    out.push({
      p: [lb[0] + Math.sin(pol) * Math.sin(yaw) * R, lb[1] + Math.cos(pol) * R * 0.95, lb[2] + Math.sin(pol) * Math.cos(yaw) * R],
      r: rnd(),
    });
  }
  return out;
}

// ================================================================ 书架规格
interface ShelfSpec { cx: number; cz: number; rotY: number; L: number; D: number; shelves: number; slots: number; }
const PITCH = 0.39, BOARD = 0.045, PLINTH = 0.1;
/**
 * 右后角的大书架：从后墙（x≈1.86）斜向延伸到右墙（x≈3.42），正面朝房间中心与镜头，书脊清晰可见。
 * 5 层 × 8 本 = 40 本（局部 +Z 朝室内，+X 沿书架宽度方向）。
 */
const MAIN_SHELF: ShelfSpec = { cx: 2.64, cz: -1.98, rotY: -0.846, L: 2.35, D: 0.36, shelves: 5, slots: 8 };
/** 左墙矮书柜（2 级起）：4 层 × 5 本 = 20 本；与主书架合计容量 60 本 */
const SIDE_SHELF: ShelfSpec = { cx: -3.5, cz: -1.6, rotY: Math.PI / 2, L: 1.7, D: 0.32, shelves: 4, slots: 5 };
const shelfTop = (s: ShelfSpec) => PLINTH + s.shelves * PITCH + BOARD;
const slotFloorY = (i: number) => PLINTH + i * PITCH + BOARD;

// ================================================================ 房间外壳：地板、墙、护墙板、横梁、吊灯
function buildShell(k: Kit) {
  // 地板：9 条原木板（沿 Z 向）
  const pw = 7 / 9;
  for (let i = 0; i < 9; i++) {
    const x = -3.5 + pw * (i + 0.5);
    B(k, pw - 0.012, 0.1, 5.97, C.wood, { p: [x, -0.05, 0] }, { top: shade(C.woodLight, 0.25), jit: 0.07 }, 0.02);
  }
  // 底座（略宽于地板，形成剖面前沿与地基）
  B(k, 7.26, 0.18, 6.26, C.woodDark, { p: [0, -0.19, 0] }, { top: shade(C.woodDark, 0.15), ao: 0.3 }, 0.04);

  // 后墙（留出窗洞）
  const wc = C.wall, wt = shade(C.wall, 0.2);
  const zb = -3 - WT / 2;
  B(k, 1.85, WALL_H, WT, wc, { p: [-2.725, WALL_H / 2, zb] }, { top: wt, ao: 0.12 }, 0.02);
  B(k, 3.45, WALL_H, WT, wc, { p: [1.925, WALL_H / 2, zb] }, { top: wt, ao: 0.12 }, 0.02);
  B(k, 2.0, 0.96, WT, wc, { p: [-0.8, 0.475, zb] }, { ao: 0.14 }, 0.02);
  B(k, 2.0, 0.22, WT, wc, { p: [-0.8, 2.49, zb] }, { top: wt }, 0.02);
  // 左右侧墙
  B(k, WT, WALL_H, 6.0, wc, { p: [-3.5 - WT / 2, WALL_H / 2, 0] }, { top: wt, ao: 0.12 }, 0.02);
  B(k, WT, WALL_H, 6.0, wc, { p: [3.5 + WT / 2, WALL_H / 2, 0] }, { top: wt, ao: 0.12 }, 0.02);

  // 蓝绿护墙板 + 原木腰线（呼应蓝色屋顶）
  const wcLo = shade(C.doorTeal, 0.42), wcHi = shade(C.doorTeal, 0.58), rail = C.woodPale;
  const railTop = shade(C.woodPale, 0.3);
  B(k, 1.72, 0.84, 0.03, wcLo, { p: [-2.66, 0.42, -2.985] }, { top: wcHi, ao: 0.15 }, 0.012);
  B(k, 3.32, 0.84, 0.03, wcLo, { p: [1.84, 0.42, -2.985] }, { top: wcHi, ao: 0.15 }, 0.012);
  B(k, 2.0, 0.84, 0.03, wcLo, { p: [-0.8, 0.42, -2.985] }, { top: wcHi, ao: 0.15 }, 0.012);
  B(k, 7.0, 0.055, 0.07, rail, { p: [0, 0.868, -2.97] }, { top: railTop, ao: 0.12 }, 0.02);
  B(k, 0.03, 0.84, 6.0, wcLo, { p: [-3.485, 0.42, 0] }, { top: wcHi, ao: 0.15 }, 0.012);
  B(k, 0.03, 0.84, 6.0, wcLo, { p: [3.485, 0.42, 0] }, { top: wcHi, ao: 0.15 }, 0.012);
  B(k, 0.07, 0.055, 6.0, rail, { p: [-3.47, 0.868, 0] }, { top: railTop, ao: 0.12 }, 0.02);
  B(k, 0.07, 0.055, 6.0, rail, { p: [3.47, 0.868, 0] }, { top: railTop, ao: 0.12 }, 0.02);

  // 顶部：两侧墙帽 + 两根从侧墙伸出的悬臂（右：吊灯；左：3 级挂吊篮）
  B(k, 0.24, 0.12, 6.04, C.wood, { p: [-3.54, WALL_H + 0.06, 0] }, { top: C.woodLight, ao: 0.2 }, 0.03);
  B(k, 0.24, 0.12, 6.04, C.wood, { p: [3.54, WALL_H + 0.06, 0] }, { top: C.woodLight, ao: 0.2 }, 0.03);
  // 右墙悬臂 + 斜撑
  B(k, 1.62, 0.13, 0.16, C.wood, { p: [2.66, WALL_H + 0.07, PENDANT_Z] }, { top: C.woodLight, ao: 0.2 }, 0.03);
  stick(k, [3.42, 2.34, PENDANT_Z], [2.12, 2.62, PENDANT_Z], 0.04, 0.036, C.wood, C.woodLight, 6);
  sp(k, 0.055, C.wood, { p: [3.47, 2.34, PENDANT_Z] }, { top: C.woodLight }, 6, 4);
  // 吊灯（奶油色灯罩走发光通道，夜晚亮起）
  const px = PENDANT_X, pz = PENDANT_Z;
  cy(k, 0.05, 0.065, 0.04, C.gold, { p: [px, WALL_H - 0.005, pz] }, { top: C.lemon, ao: 0.15 }, 8);
  cy(k, 0.012, 0.012, 0.28, C.iron, { p: [px, WALL_H - 0.145, pz] }, {}, 5);
  k.add(lathe([[0.265, 0], [0.255, 0.04], [0.2, 0.135], [0.11, 0.23], [0.04, 0.27]], 16), C.lantern,
    { p: [px, 2.07, pz] }, { glow: true, top: C.white });
  k.add(tor(0.262, 0.022, 6, 16), C.gold, { p: [px, 2.075, pz], r: [Math.PI / 2, 0, 0] }, { top: C.lemon, ao: 0.1 });
  sp(k, 0.075, C.lantern, { p: [px, 2.17, pz] }, { glow: true, top: C.white }, 8, 6);
}

/** 3 级：左墙短悬臂（吊篮绿植挂在这里） */
function buildLeftArm(k: Kit) {
  B(k, 1.0, 0.13, 0.16, C.wood, { p: [-2.98, WALL_H + 0.07, BASKET_L_Z] }, { top: C.woodLight, ao: 0.2 }, 0.03);
  stick(k, [-3.42, 2.36, BASKET_L_Z], [-2.72, 2.62, BASKET_L_Z], 0.038, 0.034, C.wood, C.woodLight, 6);
  sp(k, 0.05, C.wood, { p: [-3.47, 2.36, BASKET_L_Z] }, { top: C.woodLight }, 6, 4);
}

// ================================================================ 后墙大窗、窗帘
function curtainPanel(k: Kit, cx: number) {
  const c1 = C.doorTeal, c2 = shade(C.doorTeal, 0.22), c3 = shade(C.doorTeal, -0.1);
  // 上半段：4 道竖向褶皱
  for (let i = 0; i < 4; i++) {
    const x = cx + (i - 1.5) * 0.082;
    cy(k, 0.066, 0.07, 1.5, i % 2 ? c2 : c1, { p: [x, 1.76, -2.82 + (i % 2) * 0.035] }, { top: c2, ao: 0.22 }, 8);
  }
  // 下半段：在束带处收拢、下摆散开
  for (let i = 0; i < 4; i++) {
    const x = cx + (i - 1.5) * 0.095;
    cy(k, 0.03, 0.082, 0.72, i % 2 ? c3 : c1, { p: [x, 0.67, -2.81 + (i % 2) * 0.04] }, { top: c2, ao: 0.22 }, 8);
  }
  // 束带 + 挂钩
  B(k, 0.44, 0.075, 0.19, C.gold, { p: [cx, 1.02, -2.8] }, { top: C.lemon, ao: 0.18 }, 0.03);
  sp(k, 0.035, C.goldDark, { p: [cx + 0.22, 1.02, -2.86] }, { top: C.gold }, 5, 3);
}

function buildWindow(k: Kit) {
  const fx = (WIN.x0 + WIN.x1) / 2, w = WIN.x1 - WIN.x0, h = WIN.y1 - WIN.y0, ymid = (WIN.y0 + WIN.y1) / 2;
  const frame = C.woodPale, frameTop = shade(C.woodPale, 0.35);
  // 窗套
  B(k, 0.11, h + 0.22, 0.1, frame, { p: [WIN.x0 - 0.045, ymid, -2.95] }, { top: frameTop, ao: 0.15 }, 0.025);
  B(k, 0.11, h + 0.22, 0.1, frame, { p: [WIN.x1 + 0.045, ymid, -2.95] }, { top: frameTop, ao: 0.15 }, 0.025);
  B(k, w + 0.22, 0.11, 0.1, frame, { p: [fx, WIN.y1 + 0.045, -2.95] }, { top: frameTop, ao: 0.15 }, 0.025);
  // 窗台板（向室内探出）
  W(k, w + 0.38, 0.075, 0.28, C.wood, { p: [fx, WIN.y0 - 0.037, -2.875] }, { top: C.woodLight, ao: 0.2 }, 0.03);
  // 窗棂（两横一竖，2×3 格）
  B(k, 0.05, h, 0.05, frame, { p: [fx, ymid, -2.965] }, { top: frameTop, ao: 0.1 }, 0.016);
  B(k, w, 0.05, 0.05, frame, { p: [fx, WIN.y0 + h * 0.42, -2.965] }, { top: frameTop, ao: 0.1 }, 0.016);
  B(k, w, 0.05, 0.05, frame, { p: [fx, WIN.y0 + h * 0.68, -2.965] }, { top: frameTop, ao: 0.1 }, 0.016);

  // 窗台小物：一盆薰衣草 + 两本小书
  const sx = -1.52, sy = WIN.y0 + 0.002, sz = -2.92;
  k.add(rcyl(0.05, 0.064, 0.09, 0.012, 12), C.coral, { p: [sx, sy, sz] }, { top: shade(C.coral, 0.25), ao: 0.22 });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.5 + 0.2;
    lf(k, [sx + Math.cos(a) * 0.018, sy + 0.085, sz + Math.sin(a) * 0.018], a, 0.55 + (i % 3) * 0.3, 0.14 + (i % 2) * 0.04, 0.042, C.leaf, C.leafLight, false, 5, 3);
  }
  for (let i = 0; i < 2; i++) {
    const a = i * 2.6 + 0.5;
    sp(k, 0.026, C.lavender, { p: [sx + Math.cos(a) * 0.035, sy + 0.235 + i * 0.03, sz + Math.sin(a) * 0.035] }, { top: shade(C.lavender, 0.35) }, 6, 4);
  }
  B(k, 0.2, 0.035, 0.15, C.blue, { p: [0.02, sy + 0.018, -2.92], r: [0, 0.2, 0] }, { top: shade(C.blue, 0.25), ao: 0.15 }, 0.012);
  B(k, 0.17, 0.03, 0.13, C.clothYellow, { p: [0.03, sy + 0.05, -2.92], r: [0, -0.15, 0] }, { top: shade(C.clothYellow, 0.3), ao: 0.12 }, 0.012);

  // 窗帘杆 + 支架 + 球头
  cy(k, 0.024, 0.024, 2.98, C.gold, { p: [-0.8, 2.55, -2.8], r: [0, 0, Math.PI / 2] }, { top: C.lemon, ao: 0.1 }, 8);
  sp(k, 0.052, C.gold, { p: [-2.32, 2.55, -2.8] }, { top: C.lemon, ao: 0.1 }, 6, 4);
  sp(k, 0.052, C.gold, { p: [0.72, 2.55, -2.8] }, { top: C.lemon, ao: 0.1 }, 6, 4);
  for (const bx of [-2.05, 0.45]) {
    B(k, 0.04, 0.04, 0.17, C.goldDark, { p: [bx, 2.57, -2.9] }, { top: C.gold }, 0.012);
    cy(k, 0.035, 0.035, 0.03, C.goldDark, { p: [bx, 2.55, -2.8], r: [0, 0, Math.PI / 2] }, { top: C.gold }, 6);
  }
  curtainPanel(k, -1.9);
  curtainPanel(k, 0.3);
}

// ================================================================ 书桌 + 椅子 + 桌面陈设
function buildChair(k: Kit) {
  k.group({ p: [-0.72, 0, -1.52], r: [0, Math.PI, 0] }, () => {
    const SH = 0.42;
    // 前腿 + 后腿（后腿直通靠背）
    for (const sx of [-1, 1]) {
      B(k, 0.055, SH, 0.055, C.wood, { p: [sx * 0.2, 0, 0.18], b: true }, { ao: 0.25, top: C.woodLight }, 0.016);
      B(k, 0.055, 0.9, 0.055, C.wood, { p: [sx * 0.2, 0, -0.19], b: true }, { ao: 0.2, top: C.woodLight }, 0.016);
    }
    // 座板 + 蓝绿坐垫
    W(k, 0.48, 0.055, 0.46, C.wood, { p: [0, SH, 0.01] }, { top: C.woodLight, ao: 0.15 }, 0.025);
    W(k, 0.42, 0.06, 0.4, shade(C.doorTeal, 0.1), { p: [0, 0.47, 0.02] }, { top: shade(C.doorTeal, 0.38), ao: 0.1 }, 0.028);
    // 靠背：弧顶横木 + 中横档 + 3 根细竖条
    W(k, 0.46, 0.13, 0.055, C.wood, { p: [0, 0.85, -0.19] }, { top: C.woodLight, ao: 0.1 }, 0.03);
    B(k, 0.4, 0.06, 0.04, C.wood, { p: [0, 0.6, -0.19] }, { top: C.woodLight }, 0.012);
    for (const x of [-0.12, 0, 0.12]) cy(k, 0.017, 0.017, 0.21, C.wood, { p: [x, 0.705, -0.19] }, {}, 6);
    // 腿间横撑
    cy(k, 0.016, 0.016, 0.36, C.wood, { p: [0, 0.14, 0.18], r: [0, 0, Math.PI / 2] }, {}, 5);
    for (const sx of [-1, 1]) cy(k, 0.016, 0.016, 0.34, C.wood, { p: [sx * 0.2, 0.14, -0.005], r: [Math.PI / 2, 0, 0] }, {}, 5);
    // 坐垫上一只小靠枕（珊瑚色，带滚边感）
    W(k, 0.3, 0.055, 0.26, C.clothRed, { p: [0, 0.53, -0.07], r: [-0.28, 0, 0] }, { top: C.coral, ao: 0.12 }, 0.026);
  });
}

function buildDeskLamp(k: Kit) {
  const x = -1.52, z = -2.48, y = 0.7;
  k.add(rcyl(0.085, 0.115, 0.04, 0.015, 14), shade(C.doorTeal, -0.05), { p: [x, y, z] }, { top: shade(C.doorTeal, 0.25), ao: 0.25 });
  // 关节灯颈：底座 → 肘部 → 灯罩顶
  stick(k, [x, y + 0.035, z], [-1.555, 1.04, -2.5], 0.02, 0.018, C.goldDark, C.gold, 6);
  stick(k, [-1.555, 1.04, -2.5], [-1.47, 1.275, -2.4], 0.018, 0.016, C.goldDark, C.gold, 6);
  sp(k, 0.032, C.gold, { p: [-1.555, 1.04, -2.5] }, { top: C.lemon }, 5, 3);
  // 灯罩（发光通道）朝桌面中心倾斜
  const sr: V3 = [-0.32, 0, 0.8], sp0: V3 = [-1.35, 1.17, -2.36];
  k.add(lathe([[0.03, 0.2], [0.08, 0.185], [0.15, 0.025], [0.152, 0]], 14), C.lantern, { p: sp0, r: sr }, { glow: true, top: C.white });
  k.add(tor(0.15, 0.017, 5, 12), C.gold, { p: sp0, r: sr }, { top: C.lemon });
  sp(k, 0.05, C.lantern, { p: [-1.392, 1.208, -2.372] }, { glow: true, top: C.white }, 6, 4);
}

function buildAlarmClock(k: Kit) {
  const { x, y, z } = CLOCK;
  // 圆筒机身（轴向 Z）
  k.add(cyl(0.1, 0.1, 0.075, 16), C.red, { p: [x, y, z], r: [Math.PI / 2, 0, 0] }, { top: shade(C.coral, 0.15), ao: 0.22 });
  // 表盘（玻璃通道：白天淡蓝、夜晚透出暖光）
  k.add(cyl(0.084, 0.084, 0.016, 16), C.cream, { p: [x, y, z + 0.041], r: [Math.PI / 2, 0, 0] }, { glow: 'glass' });
  k.add(tor(0.091, 0.013, 5, 12), C.gold, { p: [x, y, z + 0.048] }, { top: C.lemon, ao: 0.1 });
  // 刻度点（12 个）
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    sp(k, i % 3 === 0 ? 0.0085 : 0.005, i % 3 === 0 ? C.woodDark : C.slate, { p: [x + Math.sin(a) * 0.066, y + Math.cos(a) * 0.066, z + 0.054], s: [1, 1, 0.3] }, {}, 5, 3);
  }
  // 双铃 + 提手 + 小锤 + 两只脚
  for (const s of [-1, 1]) {
    sp(k, 0.048, C.gold, { p: [x + s * 0.072, y + 0.112, z], r: [0, 0, -s * 0.5] }, { top: C.lemon, ao: 0.15 }, 8, 6);
    sp(k, 0.03, C.goldDark, { p: [x + s * 0.066, y - 0.108, z + 0.01] }, { top: C.gold }, 5, 3);
  }
  k.add(tor(0.04, 0.011, 4, 8, Math.PI), C.goldDark, { p: [x, y + 0.15, z] }, { top: C.gold });
  cy(k, 0.01, 0.01, 0.05, C.goldDark, { p: [x, y + 0.125, z + 0.01] }, {}, 5);
  // 表盘中心轴帽
  sp(k, 0.014, C.gold, { p: [x, y, z + 0.076] }, { top: C.lemon }, 6, 4);
}

/** 桌面“专注幼苗”的花盆（只有盆和土；幼苗是动态网格） */
function buildSeedPot(k: Kit) {
  const [x, y, z] = SEED;
  k.add(lathe([
    [0.066, 0], [0.078, 0.014], [0.1, 0.108], [0.112, 0.12], [0.115, 0.15],
    [0.092, 0.15], [0.088, 0.134], [0, 0.128],
  ], 14), C.coral, { p: [x, y, z] }, { top: shade(C.coral, 0.28), ao: 0.22 });
  // 盆沿蓝绿釉带
  cy(k, 0.114, 0.105, 0.026, C.doorTeal, { p: [x, y + 0.085, z] }, { top: shade(C.doorTeal, 0.3) }, 14);
  // 盆土
  cy(k, 0.089, 0.089, 0.024, C.soilDark, { p: [x, y + 0.128, z] }, { top: C.soil }, 12);
}

function buildDeskSet(k: Kit) {
  // ---- 书桌 ----
  const { x: dx, z: dz } = DESK;
  W(k, 2.0, 0.07, 0.82, C.woodLight, { p: [dx, 0.665, dz] }, { top: shade(C.woodLight, 0.3), ao: 0.12 }, 0.03);
  B(k, 1.76, 0.1, 0.05, C.wood, { p: [dx, 0.58, dz + 0.35] }, { top: C.woodLight, ao: 0.2 }, 0.015);
  B(k, 1.76, 0.1, 0.05, C.wood, { p: [dx, 0.58, dz - 0.35] }, { top: C.woodLight, ao: 0.2 }, 0.015);
  for (const sx of [-1, 1]) {
    B(k, 0.05, 0.1, 0.66, C.wood, { p: [dx + sx * 0.88, 0.58, dz] }, { top: C.woodLight, ao: 0.2 }, 0.015);
    for (const sz of [-1, 1]) {
      cy(k, 0.046, 0.032, 0.64, C.wood, { p: [dx + sx * 0.88, 0, dz + sz * 0.34], b: true }, { top: C.woodLight, ao: 0.25 }, 8);
    }
  }
  // 右侧抽屉
  B(k, 0.48, 0.14, 0.58, C.wood, { p: [-0.14, 0.575, dz + 0.02] }, { ao: 0.22, top: C.woodLight }, 0.015);
  W(k, 0.5, 0.13, 0.035, C.woodLight, { p: [-0.14, 0.578, dz + 0.33] }, { top: shade(C.woodLight, 0.25), ao: 0.1 }, 0.025);
  sp(k, 0.028, C.gold, { p: [-0.14, 0.578, dz + 0.355] }, { top: C.lemon }, 6, 4);

  // ---- 桌面蓝绿垫板 ----
  B(k, 0.74, 0.014, 0.4, shade(C.doorTeal, 0.2), { p: [-0.95, 0.706, -2.11] }, { top: shade(C.doorTeal, 0.4), ao: 0.1 }, 0.005);

  // ---- 摊开的书（放在垫板左侧） ----
  k.group({ p: [-1.155, 0.713, -2.08], r: [0, 0.1, 0] }, () => {
    B(k, 0.44, 0.022, 0.32, shade(C.doorTeal, -0.05), { p: [0, 0.011, 0] }, { top: C.doorTeal, ao: 0.2 }, 0.01);
    for (const s of [-1, 1]) {
      W(k, 0.205, 0.034, 0.29, C.cream, { p: [s * 0.108, 0.04, 0] }, { top: C.white, ao: 0.08 }, 0.014);
      // 文字用细线示意（每页 3 行）
      for (let i = 0; i < 3; i++) {
        const lw = i === 2 ? 0.075 : 0.14;
        cy(k, 0.0045, 0.0045, lw, shade(C.slate, 0.45), { p: [s * (i === 2 ? 0.1525 : 0.12), 0.06, -0.075 + i * 0.072], r: [0, 0, Math.PI / 2] }, {}, 5);
      }
    }
    cy(k, 0.019, 0.019, 0.3, shade(C.doorTeal, -0.18), { p: [0, 0.022, 0], r: [Math.PI / 2, 0, 0] }, {}, 6);
    // 红色书签带
    B(k, 0.03, 0.008, 0.15, C.red, { p: [0.025, 0.061, 0.05] }, { top: C.coral }, 0.004);
    B(k, 0.03, 0.11, 0.008, C.red, { p: [0.025, 0.01, 0.165] }, { top: C.coral }, 0.004);
  });

  // ---- 笔筒 + 四支笔 ----
  const px = -0.27, pz = -2.5;
  k.add(rcyl(0.055, 0.048, 0.11, 0.012, 12), shade(C.doorTeal, -0.05), { p: [px, 0.7, pz] }, { top: shade(C.doorTeal, 0.3), ao: 0.22 });
  cy(k, 0.057, 0.05, 0.022, C.cream, { p: [px, 0.735, pz] }, { top: C.white }, 10);
  stick(k, [px, 0.72, pz], [px + 0.035, 0.9, pz + 0.02], 0.009, 0.007, C.red, C.coral, 5);
  stick(k, [px, 0.72, pz], [px - 0.045, 0.88, pz - 0.02], 0.009, 0.007, C.yellow, C.lemon, 5);
  stick(k, [px, 0.72, pz], [px - 0.005, 0.92, pz + 0.045], 0.009, 0.007, C.blue, C.sky, 5);
  stick(k, [px, 0.72, pz], [px + 0.02, 0.86, pz - 0.04], 0.009, 0.007, C.leaf, C.leafLight, 5);
  sp(k, 0.014, C.gold, { p: [px + 0.035, 0.9, pz + 0.02] }, { top: C.lemon }, 5, 3);

  // ---- 左侧一摞精装书 ----
  k.group({ p: [-1.6, 0.7, -2.16], r: [0, 0.2, 0] }, () => {
    W(k, 0.3, 0.045, 0.22, shade(C.doorTeal, -0.08), { p: [0, 0.0225, 0] }, { top: C.doorTeal, ao: 0.16 }, 0.012);
    W(k, 0.26, 0.04, 0.2, C.clothYellow, { p: [0.012, 0.065, 0.006], r: [0, 0.22, 0] }, { top: C.lemon, ao: 0.12 }, 0.012);
    W(k, 0.22, 0.036, 0.17, C.clothRed, { p: [-0.01, 0.104, -0.004], r: [0, -0.12, 0] }, { top: C.coral, ao: 0.1 }, 0.012);
    // 书顶上的小叶片书签
    lf(k, [0.06, 0.13, 0.04], 0.6, 0.3, 0.11, 0.05, C.leaf, C.leafLight, false, 5, 3);
  });

  buildChair(k);
  buildDeskLamp(k);
  buildAlarmClock(k);
  buildSeedPot(k);
}

// ================================================================ 书架、阁楼、地球仪
function shelfCarcass(k: Kit, s: ShelfSpec) {
  const top = shelfTop(s), L = s.L, D = s.D;
  const body = C.wood, bodyTop = C.woodLight, dark = shade(C.woodDark, -0.16);
  // 踢脚
  B(k, L, PLINTH, D - 0.04, shade(C.woodDark, -0.03), { p: [0, PLINTH / 2, (D - 0.04) / 2] }, { ao: 0.3, top: C.wood }, 0.02);
  // 背板
  B(k, L - 0.04, top - PLINTH, 0.03, dark, { p: [0, PLINTH + (top - PLINTH) / 2, 0.02] }, { top: shade(C.woodDark, 0.08), ao: 0.25 }, 0.01);
  // 侧板
  for (const sx of [-1, 1]) {
    B(k, 0.055, top - PLINTH, D, body, { p: [sx * (L / 2 - 0.0275), PLINTH + (top - PLINTH) / 2, D / 2] }, { top: bodyTop, ao: 0.15 }, 0.022);
  }
  // 层板
  for (let i = 0; i <= s.shelves; i++) {
    B(k, L - 0.09, BOARD, D - 0.03, body, { p: [0, PLINTH + i * PITCH + BOARD / 2, (D - 0.03) / 2 + 0.015] }, { top: bodyTop, jit: 0.05, ao: 0.12 }, 0.022);
  }
  // 顶冠
  W(k, L + 0.1, 0.07, D + 0.07, C.woodLight, { p: [0, top + 0.035, (D + 0.07) / 2 - 0.02] }, { top: shade(C.woodLight, 0.3), ao: 0.1 }, 0.024);
}

/** 书架顶上的陈设（1~2 级；3 级顶上换成了阁楼平台）。局部坐标：+Z 朝室内，+X 沿墙 */
function buildShelfTopDecor(k: Kit, s: ShelfSpec) {
  const y0 = shelfTop(s) + 0.07, z0 = s.D / 2 + 0.01;
  if (s.shelves === 5) {
    // 一摞书
    k.group({ p: [-0.84, y0, z0], r: [0, 0.15, 0] }, () => {
      B(k, 0.32, 0.05, 0.24, C.doorTeal, { p: [0, 0.025, 0] }, { top: shade(C.doorTeal, 0.3), ao: 0.15 }, 0.014);
      B(k, 0.28, 0.045, 0.21, C.clothYellow, { p: [0.01, 0.073, 0.005], r: [0, 0.3, 0] }, { top: C.lemon, ao: 0.12 }, 0.014);
      B(k, 0.24, 0.04, 0.19, C.rose, { p: [-0.01, 0.116, -0.005], r: [0, -0.2, 0] }, { top: shade(C.rose, 0.3), ao: 0.1 }, 0.014);
    });
    // 藤编收纳筐（带把手）
    k.group({ p: [-0.22, y0, z0 + 0.02] }, () => {
      W(k, 0.44, 0.28, 0.28, C.woodPale, { p: [0, 0.14, 0] }, { top: C.white, ao: 0.22 }, 0.045);
      for (let i = 0; i < 2; i++) cy(k, 0.014, 0.014, 0.46, C.wood, { p: [0, 0.08 + i * 0.1, 0.145] }, { top: C.woodLight }, 5);
      B(k, 0.2, 0.035, 0.06, C.wood, { p: [0, 0.2, 0.155] }, { top: C.woodLight }, 0.014);
      // 筐里露出的小毯子
      W(k, 0.16, 0.08, 0.12, C.coral, { p: [0.1, 0.3, 0.02], r: [0, 0.2, 0.1] }, { top: shade(C.coral, 0.35) }, 0.03);
    });
    // 小盆栽
    k.group({ p: [0.38, y0, z0 + 0.02] }, () => {
      k.add(rcyl(0.075, 0.058, 0.11, 0.014, 12), C.coral, {}, { top: shade(C.coral, 0.28), ao: 0.22 });
      sp(k, 0.11, C.leaf, { p: [0, 0.2, 0] }, { top: C.leafLight, ao: 0.2 }, 8, 6);
      sp(k, 0.07, C.leafLight, { p: [-0.08, 0.18, 0.03] }, { top: C.lime }, 6, 4);
      sp(k, 0.07, C.leaf, { p: [0.075, 0.19, -0.03] }, { top: C.leafLight }, 6, 4);
      for (let i = 0; i < 2; i++) sp(k, 0.024, i % 2 ? C.rose : C.lemon, { p: [Math.cos(i * 2.6) * 0.06, 0.29 + i * 0.02, Math.sin(i * 2.6) * 0.06] }, {}, 5, 3);
    });
    // 相框
    k.group({ p: [0.86, y0, z0], r: [0, -0.25, 0] }, () => {
      B(k, 0.26, 0.32, 0.035, C.woodLight, { p: [0, 0.16, 0], r: [-0.12, 0, 0] }, { top: C.white, ao: 0.15 }, 0.016);
      B(k, 0.2, 0.26, 0.02, C.blue, { p: [0, 0.165, 0.022], r: [-0.12, 0, 0] }, { top: C.sky }, 0.008);
    });
  } else {
    // 矮书柜顶：一摞书 + 小花瓶
    k.group({ p: [0.42, y0, z0] }, () => {
      B(k, 0.28, 0.045, 0.21, C.blue, { p: [0, 0.023, 0] }, { top: shade(C.blue, 0.3), ao: 0.15 }, 0.014);
      B(k, 0.24, 0.04, 0.18, C.sakura, { p: [0.01, 0.065, 0.0], r: [0, 0.25, 0] }, { top: C.sakuraLight, ao: 0.12 }, 0.014);
      k.add(rcyl(0.04, 0.055, 0.14, 0.016, 12), C.doorTeal, { p: [0.08, 0.0 + 0.02, 0.18] }, { top: shade(C.doorTeal, 0.35), ao: 0.2 });
      stick(k, [0.08, 0.15, 0.18], [0.05, 0.3, 0.17], 0.008, 0.006, C.leafDark, C.leaf, 5);
      stick(k, [0.08, 0.15, 0.18], [0.12, 0.28, 0.2], 0.008, 0.006, C.leafDark, C.leaf, 5);
      bloom(k, [0.05, 0.31, 0.17], 0.055, C.coral, false, 0.45, 0.2);
      bloom(k, [0.12, 0.29, 0.2], 0.05, C.lemon, false, 0.5, 1.0);
    });
  }
}

/** 地球仪：p 为底座位置（局部坐标） */
function buildGlobe(k: Kit, p: V3) {
  k.group({ p }, () => {
    k.add(rcyl(0.085, 0.11, 0.035, 0.012, 12), C.woodDark, {}, { top: C.wood, ao: 0.2 });
    cy(k, 0.018, 0.024, 0.085, C.goldDark, { p: [0, 0.078, 0] }, { top: C.gold }, 6);
    k.add(tor(0.185, 0.016, 5, 12, Math.PI * 1.25), C.gold, { p: [0, 0.3, 0], r: [0, 0, -Math.PI * 0.625] }, { top: C.lemon, ao: 0.15 });
    sp(k, 0.165, C.sky, { p: [0, 0.3, 0] }, { top: C.cyan, ao: 0.2 }, 12, 8);
    const blobs: Array<[number, number, number, number]> = [
      [0.05, 0.06, 0.14, 0.075], [-0.09, 0.02, 0.13, 0.065], [0.11, -0.05, 0.08, 0.05], [-0.04, 0.11, 0.06, 0.055],
      [0.02, -0.08, 0.135, 0.05], [-0.13, 0.09, -0.03, 0.05], [0.06, 0.12, -0.1, 0.055], [-0.05, -0.03, -0.15, 0.06],
    ];
    blobs.forEach(([bx, by, bz, r], i) => {
      sp(k, r, i % 2 ? C.leaf : C.grass, { p: [bx, 0.3 + by, bz], s: [1, 1, 0.5] }, { top: C.grassLight }, 5, 3);
    });
    sp(k, 0.025, C.gold, { p: [0, 0.47, 0] }, { top: C.lemon }, 6, 4);
  });
}

/** 3 级：书架上方的阁楼小平台（局部坐标：+Z 朝室内，+X 沿墙） */
function buildLoft(k: Kit, s: ShelfSpec) {
  const L = s.L;
  const yb = shelfTop(s) + 0.085; // 平台底面 2.18
  const yt = yb + 0.08;           // 平台顶面 2.26
  const deckD = 1.02;
  // 平台板 + 前沿封板
  W(k, L + 0.16, 0.08, deckD, C.wood, { p: [0, yb + 0.04, deckD / 2] }, { top: C.woodLight, ao: 0.25, jit: 0.04 }, 0.025);
  B(k, L + 0.18, 0.1, 0.05, C.woodDark, { p: [0, yb + 0.03, deckD + 0.005] }, { top: C.wood, ao: 0.2 }, 0.015);
  // 斜撑（托在平台前缘下）
  for (const sx of [-0.9, 0.9]) {
    stick(k, [sx, yb - 0.42, 0.06], [sx, yb - 0.02, 0.6], 0.038, 0.034, C.wood, C.woodLight, 6);
  }
  // 栏杆：前缘 + 两端
  const zr = deckD - 0.04, topY = yt + 0.3;
  B(k, L + 0.16, 0.06, 0.075, C.woodLight, { p: [0, topY, zr] }, { top: shade(C.woodLight, 0.3), ao: 0.1 }, 0.02);
  B(k, L + 0.14, 0.045, 0.05, C.wood, { p: [0, yt + 0.15, zr] }, { top: C.woodLight }, 0.015);
  for (const x of [-L / 2, -L / 6, L / 6, L / 2]) {
    cy(k, 0.03, 0.034, 0.3, C.wood, { p: [x, yt + 0.15, zr] }, { top: C.woodLight, ao: 0.12 }, 6);
  }
  for (const sx of [-1, 1]) {
    const ex = sx * (L / 2 + 0.05);
    B(k, 0.07, 0.06, deckD - 0.06, C.woodLight, { p: [ex, topY, deckD / 2 - 0.02] }, { top: shade(C.woodLight, 0.3), ao: 0.1 }, 0.02);
    B(k, 0.05, 0.045, deckD - 0.1, C.wood, { p: [ex, yt + 0.15, deckD / 2 - 0.02] }, { top: C.woodLight }, 0.015);
    cy(k, 0.03, 0.034, 0.3, C.wood, { p: [ex, yt + 0.15, 0.08] }, { top: C.woodLight, ao: 0.12 }, 6);
  }
  // 阁楼上的小天地：懒人坐垫 + 靠枕 + 一摞书 + 小灯笼（发光） + 小盆栽
  W(k, 0.58, 0.13, 0.48, C.clothYellow, { p: [-0.74, yt + 0.065, 0.52] }, { top: shade(C.clothYellow, 0.38), ao: 0.18 }, 0.055);
  W(k, 0.3, 0.28, 0.1, C.coral, { p: [-0.8, yt + 0.21, 0.3], r: [-0.42, 0.15, 0.12] }, { top: shade(C.coral, 0.35), ao: 0.12 }, 0.04);
  k.group({ p: [0.04, yt, 0.52], r: [0, 0.2, 0] }, () => {
    B(k, 0.32, 0.05, 0.23, C.doorTeal, { p: [0, 0.025, 0] }, { top: shade(C.doorTeal, 0.3), ao: 0.15 }, 0.014);
    B(k, 0.28, 0.045, 0.21, C.rose, { p: [0.01, 0.072, 0.0], r: [0, 0.28, 0] }, { top: shade(C.rose, 0.3), ao: 0.12 }, 0.014);
    B(k, 0.25, 0.04, 0.19, C.clothYellow, { p: [-0.01, 0.114, 0.005], r: [0, -0.18, 0] }, { top: C.lemon, ao: 0.1 }, 0.014);
  });
  // 小灯笼
  k.group({ p: [0.72, yt, 0.44] }, () => {
    k.add(rcyl(0.07, 0.082, 0.035, 0.01, 12), C.iron, {}, { top: C.ironLight, ao: 0.2 });
    sp(k, 0.078, C.lantern, { p: [0, 0.12, 0], s: [1, 1.15, 1] }, { glow: true, top: C.white }, 10, 8);
    cy(k, 0.038, 0.062, 0.035, C.iron, { p: [0, 0.22, 0] }, { top: C.ironLight }, 8);
    k.add(tor(0.04, 0.01, 4, 8, Math.PI), C.iron, { p: [0, 0.24, 0] }, {});
  });
  // 小盆栽
  k.group({ p: [0.42, yt, 0.8] }, () => {
    k.add(rcyl(0.07, 0.055, 0.1, 0.012, 10), shade(C.cream, -0.04), {}, { top: C.white, ao: 0.22 });
    cy(k, 0.064, 0.062, 0.022, C.doorTeal, { p: [0, 0.075, 0] }, { top: shade(C.doorTeal, 0.3) }, 10);
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.2; lf(k, [0, 0.1, 0], a, 0.5 + (i % 2) * 0.3, 0.13, 0.07, C.leaf, C.leafLight); }
    bloom(k, [0.0, 0.25, 0.0], 0.05, C.sakura, false, 0.45, 0.4);
  });
  buildLadder(k);
}

/** 3 级：靠在阁楼平台前缘的书架爬梯（局部坐标：+Z 朝室内，+X 沿书架） */
function buildLadder(k: Kit) {
  // 梯脚在地面，梯顶搭在平台前缘（z≈1.07, y≈2.33）
  k.group({ p: [0.9, 0.0, 1.74], r: [-0.279, 0, 0] }, () => {
    for (const sx of [-1, 1]) {
      cy(k, 0.03, 0.036, 2.44, C.wood, { p: [sx * 0.2, 1.22, 0] }, { top: C.woodLight, ao: 0.15 }, 6);
      // 梯顶小挂钩
      B(k, 0.06, 0.09, 0.09, C.woodDark, { p: [sx * 0.2, 2.44, -0.02] }, { top: C.wood }, 0.02);
    }
    for (let i = 0; i < 7; i++) {
      cy(k, 0.024, 0.024, 0.44, C.wood, { p: [0, 0.3 + i * 0.3, 0], r: [0, 0, Math.PI / 2] }, { top: C.woodLight, ao: 0.12 }, 6);
    }
  });
}

// ================================================================ 墙面装饰：挂画、小黑板、挂钟、串灯
function picture(k: Kit, cx: number, cy: number, w: number, h: number, kind: number) {
  const z = -3.0;
  B(k, w, h, 0.05, C.wood, { p: [cx, cy, z + 0.025] }, { top: C.woodLight, ao: 0.2 }, 0.02);
  B(k, w - 0.09, h - 0.09, 0.02, C.cream, { p: [cx, cy, z + 0.055] }, { top: C.white }, 0.008);
  const zz = z + 0.068;
  if (kind === 0) {
    // 山与太阳
    k.add(sph(1, 6, 4), C.lemon, { p: [cx + w * 0.17, cy + h * 0.2, zz], s: [w * 0.13, w * 0.13, 0.01] }, { top: C.yellow });
    k.add(sph(1, 8, 6), C.grass, { p: [cx - w * 0.12, cy - h * 0.22, zz], s: [w * 0.34, h * 0.3, 0.012] }, { top: C.grassLight });
    k.add(sph(1, 8, 6), C.leafDark, { p: [cx + w * 0.18, cy - h * 0.24, zz + 0.004], s: [w * 0.3, h * 0.24, 0.012] }, { top: C.leaf });
  } else if (kind === 1) {
    // 花瓶里的花（静物）
    k.add(sph(1, 6, 4), C.doorTeal, { p: [cx - w * 0.06, cy - h * 0.18, zz], s: [w * 0.15, h * 0.2, 0.012] }, { top: shade(C.doorTeal, 0.35) });
    k.add(sph(1, 6, 4), C.rose, { p: [cx - w * 0.1, cy + h * 0.16, zz + 0.004], s: [w * 0.09, w * 0.07, 0.01] }, { top: C.pink });
    k.add(sph(1, 6, 4), C.lemon, { p: [cx + w * 0.06, cy + h * 0.22, zz + 0.004], s: [w * 0.08, w * 0.06, 0.01] }, { top: C.yellow });
    k.add(sph(1, 6, 4), C.lavender, { p: [cx + w * 0.17, cy + h * 0.04, zz + 0.004], s: [w * 0.11, w * 0.08, 0.01] }, { top: C.white });
  } else {
    // 月亮与星星（夜景）
    k.add(sph(1, 6, 4), C.lemon, { p: [cx - w * 0.12, cy + h * 0.16, zz], s: [w * 0.17, w * 0.17, 0.01] }, { top: C.white });
    for (let i = 0; i < 4; i++) sp(k, 0.016, C.lemon, { p: [cx + w * (0.08 + (i % 2) * 0.2), cy + h * (0.24 - i * 0.13), zz + 0.004] }, { top: C.white }, 5, 3);
    k.add(sph(1, 6, 4), C.violet, { p: [cx, cy - h * 0.25, zz], s: [w * 0.42, h * 0.28, 0.012] }, { top: C.purple });
  }
}

/** 小黑板：粉笔画用细圆柱（粉笔线条）示意：一株小芽、太阳、几行“字”和一个对勾 */
function buildBlackboard(k: Kit) {
  const cx = 1.0, oy = 1.5, w = 0.86, h = 0.58, z = -2.97;
  B(k, w, h, 0.035, shade(C.pineDark, -0.32), { p: [cx, oy, z] }, { top: shade(C.pineDark, -0.12), ao: 0.15 }, 0.01);
  B(k, w + 0.1, 0.06, 0.06, C.wood, { p: [cx, oy + h / 2 + 0.02, z + 0.01] }, { top: C.woodLight, ao: 0.15 }, 0.02);
  B(k, w + 0.1, 0.06, 0.06, C.wood, { p: [cx, oy - h / 2 - 0.02, z + 0.01] }, { top: C.woodLight, ao: 0.15 }, 0.02);
  B(k, 0.06, h + 0.08, 0.06, C.wood, { p: [cx - w / 2 - 0.02, oy, z + 0.01] }, { top: C.woodLight, ao: 0.15 }, 0.02);
  B(k, 0.06, h + 0.08, 0.06, C.wood, { p: [cx + w / 2 + 0.02, oy, z + 0.01] }, { top: C.woodLight, ao: 0.15 }, 0.02);
  // 粉笔槽 + 粉笔 + 板擦
  B(k, w + 0.16, 0.035, 0.1, C.wood, { p: [cx, oy - h / 2 - 0.06, z + 0.055] }, { top: C.woodLight, ao: 0.15 }, 0.012);
  const chalks = [C.white, C.pink, C.yellow, C.sky];
  for (let i = 0; i < 4; i++) cy(k, 0.012, 0.012, 0.07, chalks[i], { p: [cx - 0.36 + i * 0.085, oy - h / 2 - 0.032, z + 0.075], r: [0, 0, Math.PI / 2] }, {}, 5);
  B(k, 0.11, 0.035, 0.05, shade(C.slate, -0.15), { p: [cx + 0.3, oy - h / 2 - 0.03, z + 0.075] }, { top: C.ironLight }, 0.01);
  B(k, 0.115, 0.016, 0.052, C.white, { p: [cx + 0.3, oy - h / 2 - 0.008, z + 0.075] }, {}, 0.006);
  // 粉笔画（线条 z 略高于板面）
  const dz = z + 0.032, ch = 0.011, seg = 5;
  const line = (x0: number, y0: number, x1: number, y1: number, c: Col, r = ch) => {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, len = Math.hypot(x1 - x0, y1 - y0);
    const ang = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
    cy(k, r, r, len, c, { p: [mx, my, dz], r: [0, 0, ang] }, {}, seg);
  };
  // 小芽
  line(cx - 0.26, oy - 0.17, cx - 0.26, oy - 0.02, C.white);
  line(cx - 0.26, oy - 0.06, cx - 0.33, oy + 0.02, C.lime);
  line(cx - 0.26, oy - 0.1, cx - 0.18, oy - 0.01, C.lime);
  line(cx - 0.34, oy - 0.18, cx - 0.18, oy - 0.18, C.white, 0.009);
  // 太阳
  k.add(tor(0.05, 0.012, 4, 12), C.yellow, { p: [cx - 0.08, oy + 0.15, dz] }, {});
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    line(cx - 0.08 + Math.cos(a) * 0.07, oy + 0.15 + Math.sin(a) * 0.07, cx - 0.08 + Math.cos(a) * 0.108, oy + 0.15 + Math.sin(a) * 0.108, C.yellow, 0.008);
  }
  // “文字”三行 + 下划线
  line(cx + 0.06, oy + 0.13, cx + 0.36, oy + 0.13, C.white, 0.01);
  line(cx + 0.06, oy + 0.06, cx + 0.3, oy + 0.06, shade(C.white, -0.05), 0.01);
  line(cx + 0.06, oy - 0.01, cx + 0.33, oy - 0.01, C.sky, 0.01);
  // 对勾
  line(cx + 0.2, oy - 0.1, cx + 0.24, oy - 0.15, C.pink, 0.012);
  line(cx + 0.24, oy - 0.15, cx + 0.34, oy - 0.02, C.pink, 0.012);
  // 角落一颗小爱心（两个小圆 + 一个三角感的两条斜线）
  sp(k, 0.022, C.pink, { p: [cx - 0.36, oy + 0.19, dz - 0.004], s: [1, 1, 0.2] }, {}, 5, 3);
  sp(k, 0.022, C.pink, { p: [cx - 0.318, oy + 0.19, dz - 0.004], s: [1, 1, 0.2] }, {}, 5, 3);
  line(cx - 0.38, oy + 0.185, cx - 0.338, oy + 0.13, C.pink, 0.011);
  line(cx - 0.296, oy + 0.185, cx - 0.338, oy + 0.13, C.pink, 0.011);
}

function buildWallDecor(k: Kit, level: number) {
  // 挂画：窗左两幅（山景、静物）；窗右与书架之间的墙面下方放小黑板、上方放挂钟
  picture(k, -2.76, 1.86, 0.54, 0.72, 0);
  picture(k, -2.74, 1.1, 0.46, 0.34, 1);
  buildBlackboard(k);

  // 挂钟（指针是动态网格）
  const wx = WCLOCK.x, wy = WCLOCK.y;
  k.add(cyl(0.225, 0.225, 0.06, 16), C.wood, { p: [wx, wy, -2.975], r: [Math.PI / 2, 0, 0] }, { top: C.woodLight, ao: 0.18 });
  k.add(cyl(0.182, 0.182, 0.03, 16), C.cream, { p: [wx, wy, -2.935], r: [Math.PI / 2, 0, 0] }, { top: C.white, ao: 0.08 });
  k.add(tor(0.198, 0.02, 5, 14), C.woodPale, { p: [wx, wy, -2.928] }, { top: C.white, ao: 0.1 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    sp(k, i % 3 === 0 ? 0.015 : 0.009, i % 3 === 0 ? C.woodDark : C.slate, { p: [wx + Math.sin(a) * 0.142, wy + Math.cos(a) * 0.142, -2.913], s: [1, 1, 0.3] }, {}, 5, 3);
  }
  sp(k, 0.022, C.gold, { p: [wx, wy, -2.882] }, { top: C.lemon }, 5, 3);

  // 右墙（落地灯上方）的编织挂盘两件套，给留白墙面一点蓝绿点缀
  const discs: Array<[number, number, number, number]> = [[0.4, 1.78, 0.23, C.doorTeal], [0.86, 1.96, 0.16, C.coral]];
  for (const [wz, wy, r, col] of discs) {
    k.add(cyl(r, r, 0.04, 14), col, { p: [3.475, wy, wz], r: [0, 0, Math.PI / 2] }, { top: tint(col, 0.3), ao: 0.15 });
    k.add(cyl(r * 0.62, r * 0.62, 0.03, 10), C.cream, { p: [3.462, wy, wz], r: [0, 0, Math.PI / 2] }, { top: C.white });
    sp(k, r * 0.22, col, { p: [3.445, wy, wz], s: [0.5, 1, 1] }, { top: tint(col, 0.3) }, 5, 3);
  }
}

// ================================================================ 地面陈设：地毯、茶具、花架盆栽、阅读角
function buildRug(k: Kit) {
  const rx = -0.15, rz = 0.85;
  cy(k, 1.25, 1.25, 0.024, shade(C.doorTeal, 0.25), { p: [rx, 0.012, rz] }, { top: shade(C.doorTeal, 0.42) }, 24);
  cy(k, 1.02, 1.02, 0.016, C.cream, { p: [rx, 0.03, rz] }, { top: C.white, ao: 0.05 }, 20);
  cy(k, 0.78, 0.78, 0.014, shade(C.coral, 0.12), { p: [rx, 0.042, rz] }, { top: shade(C.coral, 0.35), ao: 0.08 }, 18);
  cy(k, 0.42, 0.42, 0.012, C.cream, { p: [rx, 0.052, rz] }, { top: C.white }, 14);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    sp(k, 0.05, shade(C.cream, 0.18), { p: [rx + Math.cos(a) * 0.9, 0.04, rz + Math.sin(a) * 0.9], s: [1, 0.3, 1] }, { top: C.white }, 5, 3);
  }
}

/** 地毯上的茶盘：蓝绿釉茶壶 + 两只茶杯 + 小碟曲奇 */
function buildTeaTray(k: Kit) {
  k.group({ p: [-0.32, 0.058, 1.22], r: [0, 0.38, 0] }, () => {
    B(k, 0.54, 0.035, 0.36, C.wood, { p: [0, 0.0175, 0] }, { top: C.woodLight, ao: 0.2 }, 0.014);
    for (const s of [-1, 1]) cy(k, 0.016, 0.016, 0.13, C.woodDark, { p: [s * 0.285, 0.03, 0], r: [Math.PI / 2, 0, 0] }, { top: C.wood }, 5);
    // 茶壶
    const tx = -0.11, tz = -0.02, ty = 0.035;
    sp(k, 0.105, shade(C.doorTeal, 0.05), { p: [tx, ty + 0.085, tz], s: [1, 0.85, 1] }, { top: shade(C.doorTeal, 0.42), ao: 0.22 }, 8, 6);
    cy(k, 0.052, 0.068, 0.026, C.cream, { p: [tx, ty + 0.163, tz] }, { top: C.white }, 10);
    sp(k, 0.026, C.gold, { p: [tx, ty + 0.19, tz] }, { top: C.lemon }, 6, 4);
    stick(k, [tx + 0.085, ty + 0.065, tz], [tx + 0.16, ty + 0.135, tz + 0.01], 0.027, 0.016, shade(C.doorTeal, 0.05), shade(C.doorTeal, 0.35), 6);
    k.add(tor(0.062, 0.015, 5, 10, Math.PI * 1.05), shade(C.doorTeal, -0.05), { p: [tx - 0.088, ty + 0.095, tz], r: [0, 0, Math.PI * 0.98] }, { top: shade(C.doorTeal, 0.3) });
    for (let i = 0; i < 3; i++) sp(k, 0.016, C.cream, { p: [tx - 0.035 + i * 0.035, ty + 0.08, tz + 0.1] }, {}, 5, 3);
    // 两只茶杯
    const cup = (x: number, z: number) => {
      cy(k, 0.045, 0.034, 0.058, C.white, { p: [x, 0.035 + 0.029, z] }, { top: C.cream, ao: 0.15 }, 10);
      cy(k, 0.036, 0.036, 0.008, C.autumnBrown, { p: [x, 0.035 + 0.052, z] }, { top: shade(C.autumnBrown, 0.2) }, 10);
      k.add(tor(0.026, 0.009, 4, 8, Math.PI * 1.25), C.white, { p: [x + 0.047, 0.035 + 0.031, z], r: [0, 0, -Math.PI * 0.62] }, {});
    };
    cup(0.155, 0.075);
    cup(0.155, -0.05);
    // 小碟 + 两块曲奇
    cy(k, 0.07, 0.07, 0.012, C.cream, { p: [-0.01, 0.041, 0.105] }, { top: C.white }, 10);
    sp(k, 0.03, C.woodLight, { p: [-0.03, 0.06, 0.1], s: [1, 0.4, 1] }, { top: C.woodPale }, 6, 4);
    sp(k, 0.03, C.woodLight, { p: [0.012, 0.06, 0.112], s: [1, 0.4, 1] }, { top: C.woodPale }, 6, 4);
  });
}

/** 专注盆栽的花架、大花盆、水尺底板与浇水壶（植物本身是动态网格） */
function buildPlantStand(k: Kit) {
  const x = STAND[0], z = STAND[2];
  // 三腿花架
  k.add(rcyl(0.34, 0.34, 0.05, 0.016, 16), C.wood, { p: [x, STAND_H - 0.05, z] }, { top: C.woodLight, ao: 0.15 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const lx = x + Math.cos(a) * 0.22, lz = z + Math.sin(a) * 0.22;
    stick(k, [x + Math.cos(a) * 0.3, 0, z + Math.sin(a) * 0.3], [lx, STAND_H - 0.04, lz], 0.026, 0.032, C.wood, C.woodLight, 6);
  }
  cy(k, 0.2, 0.2, 0.03, C.woodDark, { p: [x, 0.185, z] }, { top: C.wood, ao: 0.2 }, 12);
  // 大花盆
  k.add(rcyl(0.27, 0.2, 0.36, 0.03, 16), shade(C.cream, -0.04), { p: [x, STAND_H, z] }, { top: C.white, ao: 0.22 });
  cy(k, 0.253, 0.246, 0.04, C.doorTeal, { p: [x, STAND_H + 0.215, z] }, { top: shade(C.doorTeal, 0.35) }, 16);
  cy(k, 0.287, 0.281, 0.03, C.doorTeal, { p: [x, STAND_H + 0.34, z] }, { top: shade(C.doorTeal, 0.4) }, 16);
  cy(k, 0.238, 0.238, 0.03, C.soilDark, { p: [x, STAND_H + 0.336, z] }, { top: C.soil }, 14);
  for (let i = 0; i < 3; i++) {
    const a = -0.55 + i * 0.55;
    sp(k, 0.026, C.sky, { p: [x + Math.sin(a) * 0.262, STAND_H + 0.27, z + Math.cos(a) * 0.262], s: [1, 1.25, 0.45] }, { top: shade(C.sky, 0.3) }, 5, 3);
  }
  // 水尺（小木板 + 刻度 + 顶部水滴；水位柱是动态网格，随 progress 升降）
  const gx = x + 0.335, gz = z + 0.1;
  B(k, 0.075, 0.42, 0.035, C.woodPale, { p: [gx, STAND_H + 0.21, gz] }, { top: C.white, ao: 0.15 }, 0.012);
  for (let i = 0; i < 4; i++) {
    cy(k, 0.006, 0.006, i % 2 ? 0.018 : 0.028, C.woodDark, { p: [gx + 0.018, STAND_H + 0.07 + i * 0.08, gz + 0.024], r: [0, 0, Math.PI / 2] }, {}, 4);
  }
  sp(k, 0.032, C.sky, { p: [gx, STAND_H + 0.475, gz] }, { top: shade(C.sky, 0.45), ao: 0.1 }, 6, 4);
  k.add(cone(0.022, 0.05, 6), C.sky, { p: [gx, STAND_H + 0.515, gz] }, { top: shade(C.sky, 0.4) });
  // 花架旁的小浇水壶
  k.group({ p: [-1.98, 0, 1.72], r: [0, -0.55, 0] }, () => {
    k.add(rcyl(0.085, 0.1, 0.16, 0.025, 12), shade(C.doorTeal, 0.12), {}, { top: shade(C.doorTeal, 0.42), ao: 0.25 });
    cy(k, 0.056, 0.056, 0.014, shade(C.doorTeal, -0.1), { p: [0, 0.162, 0] }, { top: C.doorTeal }, 10);
    stick(k, [0.07, 0.055, 0], [0.2, 0.17, 0], 0.022, 0.016, shade(C.doorTeal, 0.12), shade(C.doorTeal, 0.42), 6);
    cy(k, 0.04, 0.04, 0.02, C.gold, { p: [0.2, 0.168, 0], r: [0, 0, -0.85] }, { top: C.lemon }, 8);
    k.add(tor(0.07, 0.015, 4, 8, Math.PI * 1.1), shade(C.doorTeal, 0.0), { p: [-0.085, 0.09, 0], r: [0, 0, Math.PI * 0.95] }, { top: shade(C.doorTeal, 0.32) });
  });
}

/** 1 级：地毯上的圆坐墩 */
function buildPouf(k: Kit) {
  k.add(rcyl(0.3, 0.33, 0.27, 0.06, 16), shade(C.clothYellow, 0.05), { p: [0.55, 0.05, 1.02] }, { top: shade(C.clothYellow, 0.42), ao: 0.2 });
  cy(k, 0.312, 0.322, 0.06, C.doorTeal, { p: [0.55, 0.185, 1.02] }, { top: shade(C.doorTeal, 0.35) }, 14);
  sp(k, 0.055, C.coral, { p: [0.55, 0.335, 1.02], s: [1, 0.42, 1] }, { top: C.lemon }, 6, 4);
}

/** 2 级：阅读角扶手椅（蓝绿布面 + 珊瑚色小毯子） */
function buildArmchair(k: Kit) {
  const teal = shade(C.doorTeal, 0.06), tealHi = shade(C.doorTeal, 0.3), tealTop = shade(C.doorTeal, 0.44);
  k.group({ p: [0.5, 0.045, 0.98], r: [0, 1.05, 0] }, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(k, 0.036, 0.028, 0.11, C.woodDark, { p: [sx * 0.33, 0, sz * 0.28], b: true }, { top: C.wood }, 5);
    W(k, 0.86, 0.26, 0.8, teal, { p: [0, 0.23, 0] }, { top: tealHi, ao: 0.25 }, 0.07);
    W(k, 0.62, 0.15, 0.58, tealHi, { p: [0, 0.42, 0.08] }, { top: tealTop, ao: 0.12 }, 0.06);
    W(k, 0.84, 0.66, 0.2, teal, { p: [0, 0.66, -0.31], r: [-0.14, 0, 0] }, { top: tealHi, ao: 0.2 }, 0.085);
    W(k, 0.56, 0.42, 0.1, tealHi, { p: [0, 0.63, -0.19], r: [-0.16, 0, 0] }, { top: tealTop, ao: 0.1 }, 0.05);
    for (const sx of [-1, 1]) W(k, 0.16, 0.36, 0.74, teal, { p: [sx * 0.43, 0.48, 0.0] }, { top: tealHi, ao: 0.18 }, 0.07);
    // 靠枕 + 搭在扶手上的小毯子
    W(k, 0.3, 0.28, 0.1, C.clothYellow, { p: [-0.14, 0.58, -0.11], r: [-0.3, 0.12, 0.18] }, { top: shade(C.clothYellow, 0.4), ao: 0.12 }, 0.045);
    B(k, 0.22, 0.05, 0.42, C.coral, { p: [0.43, 0.675, 0.06] }, { top: shade(C.coral, 0.35), ao: 0.1 }, 0.02);
    B(k, 0.05, 0.32, 0.36, C.coral, { p: [0.54, 0.52, 0.06] }, { top: shade(C.coral, 0.3), ao: 0.12 }, 0.018);
  });
}

/** 2 级：边几（小花瓶 + 小书） */
function buildSideTable(k: Kit) {
  const x = 1.86, z = 1.55;
  k.add(rcyl(0.17, 0.2, 0.045, 0.015, 12), C.woodDark, { p: [x, 0, z] }, { top: C.wood, ao: 0.25 });
  cy(k, 0.038, 0.048, 0.44, C.wood, { p: [x, 0.265, z] }, { top: C.woodLight }, 6);
  k.add(rcyl(0.28, 0.28, 0.05, 0.018, 16), C.wood, { p: [x, 0.485, z] }, { top: C.woodLight, ao: 0.12 });
  k.add(rcyl(0.035, 0.05, 0.12, 0.015, 10), C.cream, { p: [x - 0.07, 0.535, z - 0.02] }, { top: C.white, ao: 0.2 });
  stick(k, [x - 0.07, 0.63, z - 0.02], [x - 0.12, 0.8, z], 0.008, 0.006, C.leafDark, C.leaf, 5);
  stick(k, [x - 0.07, 0.63, z - 0.02], [x - 0.02, 0.78, z - 0.07], 0.008, 0.006, C.leafDark, C.leaf, 5);
  bloom(k, [x - 0.12, 0.81, z], 0.062, C.sakura, false, 0.45, 0.3);
  bloom(k, [x - 0.02, 0.79, z - 0.07], 0.052, C.lemon, false, 0.5, 1.1);
  B(k, 0.2, 0.035, 0.15, C.doorTeal, { p: [x + 0.1, 0.537, z - 0.06], r: [0, 0.5, 0] }, { top: shade(C.doorTeal, 0.3), ao: 0.15 }, 0.012);
  B(k, 0.17, 0.03, 0.13, C.rose, { p: [x + 0.1, 0.57, z - 0.05], r: [0, 0.2, 0] }, { top: shade(C.rose, 0.3), ao: 0.12 }, 0.012);
}

/** 2 级：落地灯（发光灯罩） */
function buildFloorLamp(k: Kit) {
  const x = 2.62, z = 0.96;
  k.add(rcyl(0.17, 0.2, 0.04, 0.014, 14), C.woodDark, { p: [x, 0, z] }, { top: C.wood, ao: 0.25 });
  cy(k, 0.02, 0.024, 1.32, C.goldDark, { p: [x, 0.04, z], b: true }, { top: C.gold }, 6);
  cy(k, 0.042, 0.042, 0.05, C.gold, { p: [x, 0.62, z] }, { top: C.lemon }, 6);
  k.add(lathe([[0.225, 0], [0.22, 0.03], [0.18, 0.2], [0.13, 0.32], [0.05, 0.34]], 16), C.lantern, { p: [x, 1.36, z] }, { glow: true, top: C.white });
  k.add(tor(0.222, 0.02, 5, 12), C.gold, { p: [x, 1.365, z], r: [Math.PI / 2, 0, 0] }, { top: C.lemon, ao: 0.1 });
  sp(k, 0.06, C.lantern, { p: [x, 1.46, z] }, { glow: true, top: C.white }, 6, 4);
}

/** 右墙前的落地绿植（棕榈风大叶，给右墙留白添一点绿意） */
function buildFloorPlant(k: Kit) {
  const x = 3.06, z = 0.12;
  k.add(rcyl(0.17, 0.21, 0.34, 0.04, 12), shade(C.cream, -0.02), { p: [x, 0, z] }, { top: C.white, ao: 0.24 });
  cy(k, 0.185, 0.19, 0.055, C.doorTeal, { p: [x, 0.29, z] }, { top: shade(C.doorTeal, 0.35) }, 14);
  cy(k, 0.145, 0.145, 0.03, C.soilDark, { p: [x, 0.33, z] }, { top: C.soil }, 10);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3, len = 0.62 + (i % 3) * 0.12, tilt = 0.55 + (i % 2) * 0.25;
    const bx = x + Math.cos(a) * 0.05, bz = z + Math.sin(a) * 0.05;
    stick(k, [bx, 0.34, bz], [bx + Math.sin(a) * len * 0.35, 0.34 + len * 0.72, bz + Math.cos(a) * len * 0.35], 0.016, 0.01, C.leafDark, C.leaf, 5);
    lf(k, [bx + Math.sin(a) * len * 0.3, 0.34 + len * 0.62, bz + Math.cos(a) * len * 0.3], a, tilt, len * 0.72, len * 0.34, i % 2 ? C.leaf : C.leafDark, i % 2 ? C.leafLight : C.leaf, false, 6, 4);
  }
  for (let i = 0; i < 2; i++) { const a = i * 2.4 + 0.9; lf(k, [x + Math.cos(a) * 0.06, 0.35, z + Math.sin(a) * 0.06], a, 0.9, 0.3, 0.14, C.leaf, C.leafLight); }
}

function buildFloorDecor(k: Kit, level: number) {
  buildRug(k);
  buildTeaTray(k);
  buildPlantStand(k);
  buildFloorPlant(k);
  if (level === 1) buildPouf(k);
  if (level >= 2) {
    buildArmchair(k);
    buildSideTable(k);
    buildFloorLamp(k);
  }
}

// ================================================================ 3 级专属：串灯、望远镜、吊篮绿植
function buildStringLights(k: Kit) {
  const yAt = (x: number) => {
    const t = ((((x + 3.4) % 6.8) + 6.8) % 6.8 % 1.7) / 1.7;
    return 2.55 - 0.16 * 4 * t * (1 - t);
  };
  const pts: V3[] = [];
  for (let i = 0; i <= 24; i++) {
    const x = -3.4 + (6.8 * i) / 24;
    pts.push([x, yAt(x), -2.88]);
  }
  k.add(tube(pts, 0.011, 24, 3), C.iron, {}, {});
  const cols = [C.lantern, C.coral, C.lemon, C.sky, C.pink, C.lime];
  for (let i = 0; i < 14; i++) {
    const x = -3.19 + i * 0.49;
    const y = yAt(x) - 0.035;
    sp(k, 0.036, cols[i % cols.length], { p: [x, y, -2.87], s: [1, 1.25, 1] }, { glow: true, top: C.white }, 5, 3);
  }
}

function buildTelescope(k: Kit) {
  const hx = 0.78, hy = 0.86, hz = -2.28;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.6;
    stick(k, [hx + Math.cos(a) * 0.25, 0, hz + Math.sin(a) * 0.25], [hx, hy - 0.02, hz], 0.022, 0.028, C.wood, C.woodLight, 6);
  }
  k.add(rcyl(0.07, 0.085, 0.035, 0.012, 10), C.wood, { p: [hx, 0.3, hz] }, { top: C.woodLight });
  sp(k, 0.065, C.goldDark, { p: [hx, hy, hz] }, { top: C.gold }, 6, 4);
  const dir: V3 = [-0.86, 0.36, -0.2];
  const dl = Math.hypot(dir[0], dir[1], dir[2]);
  const d: V3 = [dir[0] / dl, dir[1] / dl, dir[2] / dl];
  const c: V3 = [hx + d[0] * 0.14, hy + d[1] * 0.14, hz + d[2] * 0.14];
  const at = (t: number): V3 => [c[0] + d[0] * t, c[1] + d[1] * t, c[2] + d[2] * t];
  stick(k, at(-0.26), at(0.27), 0.04, 0.06, C.goldDark, C.gold, 10);
  stick(k, at(0.265), at(0.305), 0.07, 0.07, C.gold, C.lemon, 10);
  stick(k, at(0.302), at(0.312), 0.054, 0.054, C.sky, C.cyan, 8);
  stick(k, at(-0.33), at(-0.255), 0.028, 0.038, C.iron, C.ironLight, 6);
  stick(k, at(0.02), at(0.02), 0.064, 0.064, C.doorTeal, shade(C.doorTeal, 0.35), 8);
}

/** 吊篮绿植：挂在横梁下（x 为水平位置，z 为横梁中心） */
function buildHangingBasket(k: Kit, x: number, z: number) {
  const py = 2.14; // 盆口高度
  cy(k, 0.03, 0.03, 0.035, C.goldDark, { p: [x, 2.6, z] }, { top: C.gold }, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    stick(k, [x, 2.59, z], [x + Math.cos(a) * 0.165, py + 0.02, z + Math.sin(a) * 0.165], 0.008, 0.008, C.woodPale, C.white, 5);
  }
  sp(k, 0.036, C.woodPale, { p: [x, 2.5, z] }, { top: C.white }, 6, 4);
  // 编织吊盆
  k.add(lathe([[0.06, 0], [0.13, 0.05], [0.17, 0.14], [0.175, 0.16], [0.14, 0.16], [0.12, 0.1]], 10), C.wood, { p: [x, py - 0.13, z] }, { top: C.woodLight, ao: 0.25 });
  cy(k, 0.178, 0.17, 0.03, C.woodPale, { p: [x, py, z] }, { top: C.white }, 10);
  cy(k, 0.15, 0.15, 0.02, C.soilDark, { p: [x, py + 0.012, z] }, { top: C.soil }, 10);
  // 垂吊藤蔓 + 叶子 + 小花
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const len = 0.3 + (i % 3) * 0.1;
    const sx = x + Math.cos(a) * 0.12, sz = z + Math.sin(a) * 0.12;
    const ex = x + Math.cos(a) * (0.21 + (i % 2) * 0.05), ez = z + Math.sin(a) * (0.21 + (i % 2) * 0.05);
    const ey = py - len;
    stick(k, [sx, py + 0.02, sz], [ex, ey, ez], 0.008, 0.006, C.leafDark, C.leaf, 5);
    for (let j = 0; j < 2; j++) {
      const t = 0.34 + j * 0.42;
      lf(k, [sx + (ex - sx) * t, py + 0.02 + (ey - py - 0.02) * t, sz + (ez - sz) * t], a + j * 1.7, 0.85 - j * 0.4, 0.1, 0.06, j % 2 ? C.leaf : C.leafLight, C.lime, false, 5, 3);
    }
    if (i === 0 || i === 3) bloom(k, [ex, ey - 0.012, ez], 0.05, i === 0 ? C.rose : C.sakura, false, 0.4, a);
  }
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; lf(k, [x + Math.cos(a) * 0.05, py + 0.03, z + Math.sin(a) * 0.05], a, 0.5, 0.14, 0.075, C.leaf, C.leafLight); }
  bloom(k, [x + 0.02, py + 0.13, z - 0.02], 0.06, C.lemon, false, 0.45, 0.2);
}

// ================================================================ 动态内容 1：书桌上的“专注幼苗”
/** 花色随进度连续渐变：每次专注的进度不同 → 花色不同 */
const FLOWER_PAL: number[] = [C.rose, C.coral, C.orange, C.yellow, C.lemon, C.lavender, C.violet, C.blue, C.cyan, C.pink, C.sakura];
function focusFlowerColor(p: number): THREE.Color {
  const pos = Math.max(0, Math.min(1, p)) * (FLOWER_PAL.length - 1);
  const i = Math.min(FLOWER_PAL.length - 2, Math.floor(pos));
  return new THREE.Color(FLOWER_PAL[i]).lerp(new THREE.Color(FLOWER_PAL[i + 1]), pos - i);
}

/** 幼苗顶端的花：pitch 大 = 合拢的花苞，小 = 盛开；size 为花瓣长度 */
function seedBloom(k: Kit, p: V3, size: number, pitch: number, color: THREE.Color, glow: boolean, yaw0: number) {
  const o: AddOpts = { top: tint(color, 0.35) };
  if (glow) o.glow = true;
  for (let i = 0; i < 5; i++) {
    const a = yaw0 + (i / 5) * Math.PI * 2 + 0.25;
    k.add(leafGeo(size, size * 0.86, size * 0.2, 5, 3), color, { p, r: [-pitch, a, 0] }, o);
  }
  const cy0 = p[1] + size * (0.18 + 0.34 * Math.sin(Math.max(0, pitch)));
  const co: AddOpts = { top: C.lemon };
  if (glow) co.glow = true;
  k.add(sph(size * 0.3, 6, 4), C.yellow, { p: [p[0], cy0, p[2]] }, co);
}

/** 幼苗几何体：p∈[0,1] 为生长进度（0 只有土；1 完全盛开）。局部原点在花盆底部 */
function buildSeedGeo(p: number): ItemGeo {
  const k = new Kit(9001);
  const fcol = focusFlowerColor(p);
  k.group({ p: [0, SEED_SOIL, 0] }, () => {
    // 土面小土丘 + 碎土粒
    k.add(sph(1, 8, 4), C.soilDark, { p: [0, 0, 0], s: [0.075, 0.02, 0.075] }, { top: C.soil });
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + 0.4;
      sp(k, 0.017, i % 2 ? C.soil : C.soilDark, { p: [Math.cos(a) * 0.056, 0.012, Math.sin(a) * 0.056] }, {}, 5, 3);
    }
    if (p <= 0.0005) return;
    const lowH = 0.17;
    if (p < 0.1) {
      // 破土：小芽尖钻出土面
      const t = p / 0.1, H = 0.025 + 0.075 * t;
      stick(k, [0, 0.005, 0], [0, H, 0], 0.02, 0.014, C.leafDark, C.leafLight, 6);
      lf(k, [0, H, 0], 0.4, 1.15 - 0.55 * t, 0.05 + 0.025 * t, 0.036, C.leafLight, C.lime, false, 5, 3);
      lf(k, [0, H * 0.85, 0], Math.PI + 0.2, 1.25 - 0.5 * t, 0.035 + 0.015 * t, 0.028, C.leaf, C.leafLight, false, 5, 3);
      return;
    }
    if (p < 0.3) {
      // 两片子叶展开
      const t = (p - 0.1) / 0.2, H = 0.1 + 0.07 * t;
      stick(k, [0, 0, 0], [0, H, 0], 0.022, 0.016, C.leafDark, C.leaf, 6);
      const pitch = 1.2 - 0.95 * t, len = 0.06 + 0.055 * t;
      lf(k, [0, H, 0], 0.3, pitch, len, len * 0.62, C.leaf, C.leafLight);
      lf(k, [0, H, 0], Math.PI + 0.3, pitch, len, len * 0.62, C.leaf, C.leafLight);
      return;
    }
    if (p < 0.62) {
      // 茎叶长高：两对真叶陆续展开
      const t = (p - 0.3) / 0.32, H = 0.17 + 0.21 * t;
      stick(k, [0, 0, 0], [0, lowH, 0], 0.022, 0.019, C.leafDark, C.leaf, 6);
      stick(k, [0, lowH, 0], [0.012 * t, H, 0], 0.019, 0.014, C.leafDark, C.leaf, 6);
      lf(k, [0, lowH, 0], 0.3, 0.26, 0.115, 0.072, C.leaf, C.leafLight);
      lf(k, [0, lowH, 0], Math.PI + 0.3, 0.26, 0.115, 0.072, C.leaf, C.leafLight);
      const t1 = Math.min(1, t / 0.6), y1 = lowH + (H - lowH) * 0.5, l1 = 0.07 + 0.07 * t1;
      lf(k, [0.006 * t, y1, 0], 1.85, 0.35, l1, l1 * 0.56, C.leaf, C.leafLight);
      lf(k, [0.006 * t, y1, 0], 1.85 + Math.PI, 0.35, l1, l1 * 0.56, C.leaf, C.leafLight);
      if (t > 0.45) {
        const t2 = (t - 0.45) / 0.55, l2 = 0.05 + 0.06 * t2;
        lf(k, [0.012 * t, H, 0], 0.6, 0.72, l2, l2 * 0.58, C.leafLight, C.lime);
        lf(k, [0.012 * t, H, 0], 0.6 + Math.PI, 0.72, l2, l2 * 0.58, C.leafLight, C.lime);
      }
      return;
    }
    if (p < 0.8) {
      // 打花苞：花苞由绿渐变为花色并膨大
      const t = (p - 0.62) / 0.18, H = 0.38 + 0.04 * t;
      stick(k, [0, 0, 0], [0, lowH, 0], 0.022, 0.019, C.leafDark, C.leaf, 6);
      stick(k, [0, lowH, 0], [0.012, H, 0], 0.019, 0.015, C.leafDark, C.leaf, 6);
      lf(k, [0, lowH, 0], 0.3, 0.28, 0.115, 0.072, C.leaf, C.leafLight);
      lf(k, [0, lowH, 0], Math.PI + 0.3, 0.28, 0.115, 0.072, C.leaf, C.leafLight);
      const y1 = lowH + (H - lowH) * 0.5;
      lf(k, [0.006, y1, 0], 1.85, 0.3, 0.14, 0.08, C.leaf, C.leafLight);
      lf(k, [0.006, y1, 0], 1.85 + Math.PI, 0.3, 0.14, 0.08, C.leaf, C.leafLight);
      const br = 0.024 + 0.036 * t;
      const bc = new THREE.Color(C.leafLight).lerp(fcol, 0.25 + 0.7 * t);
      k.add(sph(1, 8, 6), bc, { p: [0.012, H + br * 1.3, 0], s: [br, br * 1.5, br] }, { top: tint(bc, 0.3), ao: 0.12 });
      for (let i = 0; i < 3; i++) lf(k, [0.012, H + 0.004, 0], i * 2.094 + 0.5, 0.95, 0.085, 0.05, C.leaf, C.leafLight);
      return;
    }
    // 开花：花瓣由合拢到绽放；接近完成时花瓣微微发光
    const t = (p - 0.8) / 0.2, H = 0.42, glow = t > 0.82;
    stick(k, [0, 0, 0], [0, lowH, 0], 0.022, 0.019, C.leafDark, C.leaf, 6);
    stick(k, [0, lowH, 0], [0.012, H, 0], 0.019, 0.015, C.leafDark, C.leaf, 6);
    lf(k, [0, lowH, 0], 0.3, 0.28, 0.115, 0.072, C.leaf, C.leafLight);
    lf(k, [0, lowH, 0], Math.PI + 0.3, 0.28, 0.115, 0.072, C.leaf, C.leafLight);
    const y1 = lowH + (H - lowH) * 0.5;
    lf(k, [0.006, y1, 0], 1.85, 0.3, 0.14, 0.08, C.leaf, C.leafLight);
    lf(k, [0.006, y1, 0], 1.85 + Math.PI, 0.3, 0.14, 0.08, C.leaf, C.leafLight);
    lf(k, [0.01, H - 0.06, 0], -1.25, 0.55, 0.1, 0.058, C.leafLight, C.lime, false, 5, 3);
    lf(k, [0.012, H, 0], 0.9, 0.85, 0.075, 0.045, C.leaf, C.leafLight, false, 5, 3);
    seedBloom(k, [0.012, H + 0.012, 0], 0.062 + 0.04 * t, 1.32 - 1.02 * t, fcol, glow, 0);
    // 侧枝 + 第二朵小花（进度过 0.89 后长出）
    if (t > 0.45) {
      const t2 = (t - 0.45) / 0.55;
      const b: V3 = [-0.115 - 0.02 * t2, H - 0.16 + 0.07 * t2, 0.025];
      stick(k, [0.006, y1, 0], b, 0.013, 0.009, C.leafDark, C.leaf, 6);
      seedBloom(k, [b[0], b[1] + 0.012, b[2]], 0.05 + 0.022 * t2, 1.25 - 0.9 * t2, fcol, glow, 0.7);
    }
  });
  return k.build();
}

// ================================================================ 动态内容 2：专注盆栽（花架大盆里）
function buildPlantGeo(stage: number, q: number): ItemGeo {
  const k = new Kit(5200 + stage * 37);
  // 整体随到下一阶段的进度 q 从 0.9 长到 1.0
  k.group({ p: [0, PLANT_SOIL, 0], s: 0.9 + 0.1 * q }, () => plantBody(k, stage, q));
  return k.build();
}

function plantBody(k: Kit, stage: number, q: number) {
  // 土面小土丘 + 石子
  k.add(sph(1, 8, 4), C.soilDark, { p: [0, 0.006, 0], s: [0.17, 0.032, 0.17] }, { top: C.soil });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.7;
    sp(k, 0.022, C.pebble, { p: [Math.cos(a) * 0.125, 0.026, Math.sin(a) * 0.125] }, { top: C.stoneLight }, 5, 3);
  }
  const canopy = (lobes: Array<[number, number, number, number]>, color: Col = C.leaf, top: Col = C.leafLight) =>
    k.add(cluster(lobes, 7), color, {}, { top, ao: 0.3 });
  const scatterBlooms = (lobes: Array<[number, number, number, number]>, n: number, seed: number, size: number, cols: number[], glowEvery: number) => {
    lobePoints(lobes, n, seed, true).forEach(({ p, r }, i) => {
      const c = cols[Math.floor(r * cols.length) % cols.length];
      bloom(k, p, size * (0.85 + r * 0.35), c, glowEvery > 0 && i % glowEvery === 0, 0.4 + r * 0.3, r * 6.28);
    });
  };
  const scatterBuds = (lobes: Array<[number, number, number, number]>, n: number, seed: number, cols: number[]) => {
    lobePoints(lobes, n, seed).forEach(({ p, r }) => {
      bud(k, [p[0] * 1.02, p[1] + 0.025, p[2] * 1.02], 0.03 + r * 0.014, cols[Math.floor(r * cols.length) % cols.length]);
    });
  };

  // ---------- 阶段 1：小芽 ----------
  if (stage <= 1) {
    stick(k, [0, 0, 0], [0.01, 0.15, 0], 0.024, 0.015, C.leafDark, C.leaf, 6);
    lf(k, [0.008, 0.13, 0], 0.2, 0.5, 0.16, 0.085, C.leaf, C.leafLight);
    lf(k, [0.008, 0.13, 0], Math.PI + 0.35, 0.38, 0.14, 0.078, C.leaf, C.leafLight);
    lf(k, [0.004, 0.06, 0], 1.5, 1.05, 0.075, 0.045, C.leafLight, C.lime, false, 5, 3);
    lf(k, [0.004, 0.05, 0], -1.4, 1.0, 0.065, 0.04, C.leafLight, C.lime, false, 5, 3);
    return;
  }
  // ---------- 阶段 2：幼苗 ----------
  if (stage === 2) {
    stick(k, [0, 0, 0], [0.015, 0.28, 0.01], 0.028, 0.018, C.leafDark, C.leaf, 6);
    lf(k, [0.008, 0.15, 0.004], 0.45, 0.3, 0.2, 0.105, C.leaf, C.leafLight);
    lf(k, [0.008, 0.15, 0.004], Math.PI + 0.3, 0.26, 0.188, 0.1, C.leaf, C.leafLight);
    lf(k, [0.012, 0.245, 0.008], 1.75, 0.55, 0.15, 0.085, C.leafLight, C.lime);
    lf(k, [0.012, 0.245, 0.008], -1.15, 0.5, 0.14, 0.08, C.leaf, C.leafLight);
    lf(k, [0.015, 0.28, 0.01], 0.2, 1.0, 0.085, 0.05, C.leafLight, C.lime, false, 5, 3);
    return;
  }
  // ---------- 阶段 3：双茎幼苗 ----------
  if (stage === 3) {
    stick(k, [0, 0, 0], [0.015, 0.15, 0], 0.032, 0.026, C.trunk, C.wood, 8);
    stick(k, [0, 0.12, 0], [0.03, 0.46, 0.01], 0.024, 0.016, C.leafDark, C.leaf, 6);
    stick(k, [0, 0.02, 0], [-0.11, 0.13, 0.025], 0.02, 0.016, C.leafDark, C.leaf, 6);
    stick(k, [-0.11, 0.13, 0.025], [-0.2, 0.3, 0.06], 0.016, 0.012, C.leafDark, C.leaf, 6);
    lf(k, [0.022, 0.28, 0.006], 0.5, 0.28, 0.2, 0.105, C.leaf, C.leafLight);
    lf(k, [0.022, 0.28, 0.006], Math.PI + 0.35, 0.25, 0.19, 0.1, C.leaf, C.leafLight);
    lf(k, [0.03, 0.42, 0.01], 1.7, 0.5, 0.16, 0.088, C.leafLight, C.lime);
    lf(k, [0.03, 0.42, 0.01], -0.85, 0.5, 0.15, 0.085, C.leaf, C.leafLight);
    lf(k, [-0.13, 0.17, 0.03], 2.4, 0.3, 0.165, 0.09, C.leaf, C.leafLight);
    lf(k, [-0.2, 0.3, 0.06], -2.0, 0.5, 0.13, 0.072, C.leafLight, C.lime);
    lf(k, [-0.2, 0.3, 0.06], 0.9, 0.6, 0.115, 0.065, C.leaf, C.leafLight);
    return;
  }
  // ---------- 阶段 4：分叉小丛 ----------
  if (stage === 4) {
    stick(k, [0, 0, 0], [0.02, 0.26, 0], 0.042, 0.034, C.trunk, C.wood, 8);
    stick(k, [0, 0.22, 0], [0.04, 0.62, 0.01], 0.03, 0.018, C.leafDark, C.leaf, 6);
    stick(k, [0, 0.24, 0], [-0.19, 0.42, 0.04], 0.024, 0.014, C.leafDark, C.leaf, 6);
    stick(k, [0, 0.26, 0], [0.19, 0.46, -0.04], 0.024, 0.014, C.leafDark, C.leaf, 6);
    lf(k, [0.02, 0.34, 0], 0.4, 0.25, 0.22, 0.115, C.leaf, C.leafLight);
    lf(k, [0.02, 0.34, 0], Math.PI + 0.3, 0.22, 0.2, 0.105, C.leaf, C.leafLight);
    lf(k, [0.03, 0.48, 0.006], 1.6, 0.5, 0.19, 0.1, C.leafLight, C.lime);
    lf(k, [0.03, 0.48, 0.006], -0.9, 0.45, 0.18, 0.095, C.leaf, C.leafLight);
    lf(k, [0.04, 0.6, 0.01], 0.3, 0.85, 0.13, 0.07, C.leafLight, C.lime);
    lf(k, [0.04, 0.6, 0.01], Math.PI - 0.5, 0.8, 0.12, 0.065, C.leaf, C.leafLight);
    lf(k, [-0.17, 0.4, 0.036], 2.36, 0.3, 0.19, 0.1, C.leaf, C.leafLight);
    lf(k, [-0.19, 0.42, 0.04], -2.2, 0.55, 0.14, 0.075, C.leafLight, C.lime);
    lf(k, [0.19, 0.45, -0.04], -0.7, 0.3, 0.18, 0.095, C.leaf, C.leafLight);
    lf(k, [0.19, 0.46, -0.04], 0.6, 0.6, 0.13, 0.07, C.leafLight, C.lime);
    bud(k, [0.04, 0.66, 0.01], 0.03 + 0.012 * q, C.sakura);
    return;
  }
  // ---------- 阶段 5：小灌木 ----------
  const leafCols = [C.leaf, C.leafLight, C.leafDark];
  if (stage === 5) {
    stick(k, [0, 0, 0], [0.01, 0.26, 0], 0.058, 0.042, C.trunk, C.wood, 8);
    const lobes: Array<[number, number, number, number]> = [
      [-0.1, 0.36, 0.03, 0.135], [0.11, 0.38, -0.02, 0.14], [0, 0.46, 0.02, 0.15],
      [-0.02, 0.38, 0.12, 0.11], [0.02, 0.39, -0.12, 0.11],
    ];
    canopy(lobes);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.15 + 0.3;
      lf(k, [Math.cos(a) * 0.12, 0.35 + (i % 3) * 0.07, Math.sin(a) * 0.12], a, 0.35, 0.14, 0.075, leafCols[i % 3], C.leafLight);
    }
    scatterBuds(lobes, 2 + Math.round(q), 52, [C.lime, C.sakura]);
    return;
  }
  // ---------- 阶段 6：圆冠小灌木 + 花苞 ----------
  if (stage === 6) {
    stick(k, [0, 0, 0], [0.01, 0.34, 0], 0.064, 0.046, C.trunk, C.wood, 8);
    stick(k, [0, 0.28, 0], [-0.14, 0.46, 0.03], 0.03, 0.02, C.trunk, C.wood, 6);
    stick(k, [0, 0.3, 0], [0.15, 0.48, -0.03], 0.03, 0.02, C.trunk, C.wood, 6);
    const lobes: Array<[number, number, number, number]> = [
      [-0.16, 0.54, 0.04, 0.15], [0.17, 0.56, -0.03, 0.155], [0.0, 0.57, 0.03, 0.175],
      [0.02, 0.7, 0.0, 0.15], [-0.04, 0.52, 0.16, 0.115], [0.04, 0.54, -0.16, 0.115],
    ];
    canopy(lobes);
    canopy([[0.02, 0.76, 0.0, 0.115], [-0.09, 0.72, 0.05, 0.1]], C.leafLight, C.lime);
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.4; lf(k, [Math.cos(a) * 0.16, 0.5 + (i % 2) * 0.08, Math.sin(a) * 0.16], a, 0.3, 0.15, 0.08, leafCols[i % 2], C.leafLight); }
    scatterBuds(lobes, 5 + Math.round(q * 2), 62, [C.sakura, C.pink, C.rose, C.sakuraLight]);
    return;
  }
  // ---------- 阶段 7：开花的树形盆栽 ----------
  const bloomCols = [C.sakura, C.pink, C.rose, C.white, C.sakuraLight];
  if (stage === 7) {
    stick(k, [0, 0, 0], [0.015, 0.34, 0], 0.078, 0.058, C.trunk, C.wood, 8);
    stick(k, [0.01, 0.3, 0], [0.03, 0.66, 0.02], 0.052, 0.036, C.trunk, C.wood, 8);
    stick(k, [0.02, 0.56, 0.01], [-0.24, 0.8, 0.04], 0.03, 0.02, C.trunk, C.wood, 6);
    stick(k, [0.025, 0.6, 0.01], [0.26, 0.84, -0.04], 0.03, 0.02, C.trunk, C.wood, 6);
    const low: Array<[number, number, number, number]> = [[-0.25, 0.88, 0.04, 0.17], [0.27, 0.92, -0.04, 0.17], [0.02, 0.9, 0.16, 0.15], [0.03, 0.92, -0.17, 0.145]];
    const top: Array<[number, number, number, number]> = [[-0.1, 1.1, 0.03, 0.165], [0.13, 1.12, -0.03, 0.17], [0.01, 1.22, 0.0, 0.15]];
    canopy(low);
    canopy(top, C.leafLight, C.lime);
    scatterBlooms(low.concat(top), 8 + Math.round(q * 2), 71, 0.064, bloomCols, 0);
    return;
  }
  // ---------- 阶段 8：枝繁叶茂 ----------
  if (stage === 8) {
    stick(k, [0, 0, 0], [0.015, 0.36, 0], 0.084, 0.062, C.trunk, C.wood, 8);
    stick(k, [0.01, 0.32, 0], [0.035, 0.72, 0.02], 0.056, 0.04, C.trunk, C.wood, 8);
    stick(k, [0.025, 0.6, 0.01], [-0.3, 0.86, 0.05], 0.032, 0.02, C.trunk, C.wood, 6);
    stick(k, [0.03, 0.64, 0.01], [0.32, 0.9, -0.05], 0.032, 0.02, C.trunk, C.wood, 6);
    stick(k, [0.03, 0.62, 0.01], [0.04, 0.9, 0.2], 0.026, 0.018, C.trunk, C.wood, 6);
    stick(k, [0.03, 0.62, 0.01], [-0.02, 0.92, -0.18], 0.026, 0.018, C.trunk, C.wood, 6);
    const low: Array<[number, number, number, number]> = [[-0.31, 0.95, 0.05, 0.185], [0.33, 0.99, -0.05, 0.185], [0.04, 0.96, 0.21, 0.165], [0.02, 0.97, -0.22, 0.16]];
    const mid: Array<[number, number, number, number]> = [[-0.16, 1.19, 0.03, 0.185], [0.19, 1.21, -0.03, 0.185], [0.02, 1.2, 0.1, 0.15]];
    const top: Array<[number, number, number, number]> = [[0.02, 1.38, 0.0, 0.17], [-0.09, 1.34, 0.04, 0.13]];
    canopy(low);
    canopy(mid, C.leaf, C.leafLight);
    canopy(top, C.leafLight, C.lime);
    const all = low.concat(mid, top);
    scatterBlooms(all, 13 + Math.round(q * 2), 81, 0.066, bloomCols, 0);
    scatterBuds(top, 2, 82, [C.rose, C.pink]);
    return;
  }
  // ---------- 阶段 9：繁花初盛（少量发光花） ----------
  if (stage === 9) {
    stick(k, [0, 0, 0], [0.02, 0.4, 0], 0.09, 0.066, C.trunk, C.wood, 8);
    stick(k, [0.015, 0.36, 0], [0.0, 0.78, 0.015], 0.06, 0.042, C.trunk, C.wood, 8);
    stick(k, [0.005, 0.68, 0.01], [-0.33, 0.94, 0.05], 0.034, 0.022, C.trunk, C.wood, 6);
    stick(k, [0.005, 0.72, 0.01], [0.35, 0.98, -0.05], 0.034, 0.022, C.trunk, C.wood, 6);
    stick(k, [0.005, 0.7, 0.01], [0.05, 0.98, 0.22], 0.028, 0.019, C.trunk, C.wood, 6);
    stick(k, [0.005, 0.7, 0.01], [-0.03, 1.0, -0.2], 0.028, 0.019, C.trunk, C.wood, 6);
    const low: Array<[number, number, number, number]> = [
      [-0.34, 1.03, 0.05, 0.185], [0.36, 1.07, -0.05, 0.185], [0.05, 1.05, 0.23, 0.165],
      [-0.03, 1.06, -0.24, 0.16], [0.0, 1.04, 0.02, 0.18],
    ];
    const mid: Array<[number, number, number, number]> = [
      [-0.22, 1.28, 0.05, 0.185], [0.24, 1.3, -0.05, 0.185], [0.03, 1.3, 0.16, 0.16], [-0.02, 1.3, -0.18, 0.16],
    ];
    const top: Array<[number, number, number, number]> = [[0.01, 1.46, 0.02, 0.165], [-0.08, 1.42, -0.06, 0.13]];
    canopy(low);
    canopy(mid, C.leaf, C.leafLight);
    canopy(top, C.leafLight, C.lime);
    const all = low.concat(mid, top);
    scatterBlooms(all, 19 + Math.round(q * 3), 91, 0.068, bloomCols, 6);
    scatterBuds(top, 3, 92, [C.rose, C.sakura, C.pink]);
    return;
  }
  // ---------- 阶段 10：繁花满枝 + 发光花朵 ----------
  stick(k, [0, 0, 0], [0.025, 0.42, 0], 0.096, 0.07, C.trunk, C.wood, 8);
  stick(k, [0.02, 0.38, 0], [0.0, 0.84, 0.015], 0.064, 0.045, C.trunk, C.wood, 8);
  stick(k, [0.005, 0.72, 0.01], [-0.36, 0.98, 0.06], 0.036, 0.022, C.trunk, C.wood, 6);
  stick(k, [0.0, 0.76, 0.005], [0.38, 1.02, -0.05], 0.036, 0.022, C.trunk, C.wood, 6);
  stick(k, [0.005, 0.74, 0.01], [0.06, 1.0, 0.25], 0.03, 0.02, C.trunk, C.wood, 6);
  stick(k, [0.0, 0.74, 0.005], [-0.04, 1.04, -0.23], 0.03, 0.02, C.trunk, C.wood, 6);
  stick(k, [0.0, 0.8, 0.01], [0.0, 1.12, 0.02], 0.04, 0.03, C.trunk, C.wood, 6);
  const low10: Array<[number, number, number, number]> = [
    [-0.37, 1.06, 0.06, 0.195], [0.39, 1.1, -0.05, 0.195], [0.06, 1.08, 0.26, 0.175], [-0.04, 1.09, -0.26, 0.17],
    [0.02, 1.08, 0.02, 0.19], [-0.2, 1.04, -0.16, 0.16],
  ];
  const mid10: Array<[number, number, number, number]> = [
    [-0.25, 1.32, 0.06, 0.19], [0.27, 1.34, -0.05, 0.19], [0.04, 1.33, 0.19, 0.17], [-0.03, 1.34, -0.2, 0.165], [0.0, 1.3, 0.0, 0.17],
  ];
  const top10: Array<[number, number, number, number]> = [[0.01, 1.5, 0.02, 0.16], [-0.09, 1.46, -0.06, 0.125]];
  canopy(low10);
  canopy(mid10, C.leaf, C.leafLight);
  canopy(top10, C.leafLight, C.lime);
  const all10 = low10.concat(mid10, top10);
  const richCols = [C.sakura, C.pink, C.rose, C.white, C.lemon, C.lavender];
  scatterBlooms(all10, 19 + Math.round(q * 3), 101, 0.072, richCols, 2);
  scatterBuds(top10, 3, 102, [C.rose, C.sakura, C.pink]);
  // 下垂的花串
  const hang: Array<[V3, number]> = [
    [[-0.4, 0.9, 0.12], C.pink], [[0.42, 0.92, -0.08], C.sakura], [[-0.1, 0.91, -0.34], C.white],
  ];
  for (const [hp, hc] of hang) bloom(k, hp, 0.06, hc, true, 1.15, hp[0] * 3);
  // 围绕树冠的发光小光点
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39996 + 0.4, rr = 0.36 + (i % 3) * 0.06, yy = 1.08 + (i % 3) * 0.2;
    sp(k, 0.018 + (i % 2) * 0.008, C.lemon, { p: [Math.cos(a) * rr, yy, Math.sin(a) * rr] }, { glow: true, top: C.white }, 5, 3);
  }
}

// ================================================================ 动态内容 3：书架上的书
const BOOK_COLORS: number[] = [
  C.red, C.coral, C.orange, C.gold, C.lemon, C.grass, C.leaf, C.pine, C.pineDark, C.cyan, C.doorTeal,
  C.sky, C.blue, C.roofBlue, C.violet, C.purple, C.lavender, C.rose, C.pink, C.sakura, C.woodRed, C.brick,
  C.cream, C.white, C.copper, C.olive, C.roofGreen, C.roofRed,
];

/** 把 total 本书尽量均匀地分到各层（轮转，每层最多 caps[i] 本） */
function distribute(total: number, caps: number[]): number[] {
  const out = caps.map(() => 0);
  let left = total, guard = 0;
  while (left > 0 && guard++ < 400) {
    let any = false;
    for (let i = 0; i < out.length && left > 0; i++) {
      if (out[i] < caps[i]) { out[i]++; left--; any = true; }
    }
    if (!any) break;
  }
  return out;
}

/** 轻量书本几何体：带四个竖向倒角的矩形截面沿 Y 拉高（28 个三角形 / 84 顶点），竖放在层板上 */
function bookGeo(w: number, h: number, d: number, ch = 0.011): THREE.BufferGeometry {
  const hx = w / 2, hz = d / 2, c = Math.min(ch, hx * 0.8, hz * 0.8);
  // 截面 8 个角点（XZ 平面，绕一圈）
  const ring: Array<[number, number]> = [
    [hx - c, hz], [hx, hz - c], [hx, -hz + c], [hx - c, -hz],
    [-hx + c, -hz], [-hx, -hz + c], [-hx, hz - c], [-hx + c, hz],
  ];
  const tris: V3[][] = [];
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % n];
    // 侧面 + 顶面 / 底面扇形
    tris.push([[x0, 0, z0], [x1, 0, z1], [x1, h, z1]], [[x0, 0, z0], [x1, h, z1], [x0, h, z0]]);
    tris.push([[0, h, 0], [x0, h, z0], [x1, h, z1]]);
    tris.push([[0, 0, 0], [x1, 0, z1], [x0, 0, z0]]);
  }
  const pos = new Float32Array(tris.length * 9);
  tris.forEach((tr, i) => { tr.forEach((q, j) => pos.set(q, i * 9 + j * 3)); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** 在书架局部坐标里摆一层书（书脊朝 +Z，立在层板上） */
function shelfBooks(k: Kit, s: ShelfSpec, counts: number[], poolSize: number, seedBase: number) {
  for (let i = 0; i < s.shelves; i++) {
    const n = Math.min(counts[i] ?? 0, s.slots);
    if (n <= 0) continue;
    const y = slotFloorY(i);
    // 书本按固定格位从左往右依次落位（书脊厚薄/位置固定，已有书不随数量挪位），沿书架宽度均匀铺开
    const usable = s.L - 0.36;
    const pitch = usable / s.slots;
    const zc = s.D - 0.13;
    for (let j = 0; j < n; j++) {
      const w = 0.082 + mulberry32(seedBase * 1009 + i * 131 + j * 37 + 5)() * 0.044;
      const rh = mulberry32(seedBase * 777 + i * 53 + j * 19 + 3)();
      const rc = mulberry32(seedBase * 313 + i * 97 + j * 41 + 11)();
      const h = 0.2 + Math.round(rh * 5) * 0.016; // 高 0.20 ~ 0.28
      const c = BOOK_COLORS[Math.floor(rc * poolSize) % BOOK_COLORS.length];
      const x = -usable / 2 + pitch * (j + 0.5);
      k.add(bookGeo(w, h, 0.19, 0.011), c, { p: [x, y, zc], b: true }, { top: tint(c, 0.16), ao: 0.16 });
    }
  }
}

/** 依据等级与累计专注次数生成书（约每 3 次 1 本，上限 60 本；1 级只有主书架 40 本容量，2 级起加矮书柜共 60） */
function buildBooksGeo(level: number, sessions: number): ItemGeo | null {
  const want = Math.max(0, Math.min(60, Math.floor(sessions / 3)));
  if (want <= 0) return null;
  const caps: number[] = [];
  for (let i = 0; i < MAIN_SHELF.shelves; i++) caps.push(MAIN_SHELF.slots);
  if (level >= 2) for (let i = 0; i < SIDE_SHELF.shelves; i++) caps.push(SIDE_SHELF.slots);
  const total = Math.min(want, caps.reduce((a, b) => a + b, 0));
  const counts = distribute(total, caps);
  const poolSize = total < 6 ? 5 : total < 15 ? 10 : total < 30 ? 16 : total < 45 ? 22 : 28;
  const k = new Kit(4242);
  k.group({ p: [MAIN_SHELF.cx, 0, MAIN_SHELF.cz], r: [0, MAIN_SHELF.rotY, 0] }, () => shelfBooks(k, MAIN_SHELF, counts.slice(0, 5), poolSize, 1));
  if (level >= 2) k.group({ p: [SIDE_SHELF.cx, 0, SIDE_SHELF.cz], r: [0, SIDE_SHELF.rotY, 0] }, () => shelfBooks(k, SIDE_SHELF, counts.slice(5), poolSize, 2));
  return k.build();
}

/** 钟表指针（原点在转轴，指向 +Y，长度 len） */
function handGeo(len: number, wid: number, c: Col): ItemGeo {
  const k = new Kit(77);
  B(k, wid, len, 0.008, c, { p: [0, len / 2, 0] }, {}, 0.003);
  return k.build();
}

// ================================================================ 静态场景总装
function buildStaticGeo(level: number): ItemGeo {
  const k = new Kit(101 + level * 17);
  buildShell(k);
  buildWindow(k);
  buildDeskSet(k);
  // 右墙大书架（3 级时顶上是阁楼平台）
  k.group({ p: [MAIN_SHELF.cx, 0, MAIN_SHELF.cz], r: [0, MAIN_SHELF.rotY, 0] }, () => {
    shelfCarcass(k, MAIN_SHELF);
    if (level >= 3) buildLoft(k, MAIN_SHELF);
    else buildShelfTopDecor(k, MAIN_SHELF);
  });
  // 2 级起：左墙矮书柜 + 地球仪
  if (level >= 2) {
    k.group({ p: [SIDE_SHELF.cx, 0, SIDE_SHELF.cz], r: [0, SIDE_SHELF.rotY, 0] }, () => {
      shelfCarcass(k, SIDE_SHELF);
      buildGlobe(k, [-0.28, shelfTop(SIDE_SHELF) + 0.07, 0.17]);
      buildShelfTopDecor(k, SIDE_SHELF);
    });
  }
  buildWallDecor(k, level);
  buildFloorDecor(k, level);
  if (level >= 3) {
    buildStringLights(k);
    buildTelescope(k);
    buildLeftArm(k);
    buildHangingBasket(k, -2.93, BASKET_L_Z);
    buildHangingBasket(k, 3.02, PENDANT_Z);
  }
  return k.build();
}

// ================================================================ 颜色常量（窗外天色）
const SKY_DAY = new THREE.Color(0xffffff), SKY_NIGHT = new THREE.Color(0x1f2b60);
const HILL_DAY = new THREE.Color(0xffffff), HILL_NIGHT = new THREE.Color(0x2a3358);
const smooth01 = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ================================================================ 工厂：create()
export default function create(): StudyRoom {
  const group = new THREE.Group();

  // ---------------- 状态
  let level = 1;
  let focusProgress: number | null = null;
  let focusPaused = false;
  let plantStage = 1;
  let plantProgress = 0;
  let booksSessions = 0;
  let sway = 0;

  // ---------------- 几何缓存（状态变化才重建；dispose 时统一释放）
  const staticCache = new Map<number, ItemGeo>();
  const seedCache = new Map<number, ItemGeo>();
  const plantCache = new Map<string, ItemGeo>();
  const bookCache = new Map<string, ItemGeo>();
  const owned: ItemGeo[] = [];
  const ownMats: THREE.Material[] = [];
  const EMPTY = new THREE.BufferGeometry();

  // 动态网格：主通道 + 发光通道（几何体可替换）
  interface Dyn { root: THREE.Group; main: THREE.Mesh; glow: THREE.Mesh; }
  const makeDyn = (): Dyn => {
    const root = new THREE.Group();
    const main = new THREE.Mesh(EMPTY, softMat);
    main.castShadow = true; main.receiveShadow = true;
    const glow = new THREE.Mesh(EMPTY, glowMat);
    glow.visible = false;
    root.add(main, glow);
    return { root, main, glow };
  };
  const setDyn = (d: Dyn, geo: ItemGeo | null) => {
    const hasMain = !!geo && (geo.main.attributes.position?.count ?? 0) > 0;
    d.main.geometry = hasMain && geo ? geo.main : EMPTY;
    d.main.visible = hasMain;
    const gg = geo?.glow ?? null;
    const hasGlow = !!gg && (gg.attributes.position?.count ?? 0) > 0;
    d.glow.geometry = hasGlow && gg ? gg : EMPTY;
    d.glow.visible = hasGlow;
  };

  // ---------------- 静态场景（按等级缓存）
  const staticDyn = makeDyn();
  group.add(staticDyn.root);
  const applyStatic = () => {
    let g = staticCache.get(level);
    if (!g) { g = buildStaticGeo(level); staticCache.set(level, g); }
    setDyn(staticDyn, g);
  };

  // ---------------- 专注幼苗（桌上花盆）
  const seedDyn = makeDyn();
  seedDyn.root.position.set(SEED[0], SEED[1], SEED[2]);
  group.add(seedDyn.root);
  let seedKey = -2; // -2 未初始化，-1 = null（只有土）
  const applyFocus = (progress: number | null, paused: boolean) => {
    focusProgress = progress === null || !Number.isFinite(progress) ? null : Math.max(0, Math.min(1, progress));
    focusPaused = !!paused;
    if (focusProgress === null) {
      if (seedKey !== -1) { setDyn(seedDyn, null); seedKey = -1; }
      return;
    }
    const step = Math.max(0, Math.min(GROW_STEPS, Math.round(focusProgress * GROW_STEPS)));
    if (step === seedKey) return;
    let g = seedCache.get(step);
    if (!g) { g = buildSeedGeo(step / GROW_STEPS); seedCache.set(step, g); }
    setDyn(seedDyn, g);
    seedKey = step;
  };

  // ---------------- 专注盆栽（左前花架大盆）
  const plantDyn = makeDyn();
  plantDyn.root.position.set(PLANT[0], PLANT[1], PLANT[2]);
  group.add(plantDyn.root);
  // 水尺水位柱：底部对齐，随 progress 沿 Y 缩放
  const gaugeKit = new Kit(31);
  gaugeKit.add(chamferBox(0.028, 0.34, 0.014, 0.004), C.sky, { p: [0, 0.17, 0] }, { top: shade(C.sky, 0.4), ao: 0.1 });
  const gaugeGeo = gaugeKit.build();
  const gaugeMesh = new THREE.Mesh(gaugeGeo.main, softMat);
  gaugeMesh.position.set(STAND[0] + 0.335 - 0.012, STAND_H + 0.035, STAND[2] + 0.1 + 0.027);
  group.add(gaugeMesh);
  const applyPlant = (stage: number, progress: number) => {
    plantStage = Math.max(1, Math.min(10, Math.round(Number.isFinite(stage) ? stage : 1)));
    plantProgress = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
    const q = Math.round(plantProgress * 20) / 20; // 进度量化到 5%，避免每帧重建
    const key = plantStage + ':' + q;
    let g = plantCache.get(key);
    if (!g) { g = buildPlantGeo(plantStage, q); plantCache.set(key, g); }
    setDyn(plantDyn, g);
    gaugeMesh.scale.y = 0.08 + 0.92 * plantProgress;
  };

  // ---------------- 书架上的书
  const booksDyn = makeDyn();
  group.add(booksDyn.root);
  let bookKey = '';
  const applyBooks = (sessions: number) => {
    booksSessions = Math.max(0, Number.isFinite(sessions) ? sessions : 0);
    const want = Math.max(0, Math.min(60, Math.floor(booksSessions / 3)));
    const key = level + ':' + want;
    if (key === bookKey) return;
    bookKey = key;
    const g = buildBooksGeo(level, booksSessions);
    if (g && !bookCache.has(key)) bookCache.set(key, g);
    setDyn(booksDyn, g);
  };

  // ---------------- 指针（桌面闹钟 + 后墙挂钟，按真实时间走）
  const mkHand = (geo: ItemGeo, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo.main, softMat);
    m.position.set(x, y, z);
    m.castShadow = false; m.receiveShadow = false;
    group.add(m);
    return m;
  };
  const mkClock = (cx: number, cy: number, zs: V3, lens: V3, wids: V3): [THREE.Mesh, THREE.Mesh, THREE.Mesh] => {
    const gH = handGeo(lens[0], wids[0], C.black); owned.push(gH);
    const gM = handGeo(lens[1], wids[1], C.black); owned.push(gM);
    const gS = handGeo(lens[2], wids[2], C.red); owned.push(gS);
    return [mkHand(gH, cx, cy, zs[0]), mkHand(gM, cx, cy, zs[1]), mkHand(gS, cx, cy, zs[2])];
  };
  const alarmHands = mkClock(CLOCK.x, CLOCK.y, [CLOCK.z + 0.058, CLOCK.z + 0.064, CLOCK.z + 0.07], [0.05, 0.078, 0.088], [0.014, 0.01, 0.005]);
  const wallHands = mkClock(WCLOCK.x, WCLOCK.y, [-2.902, -2.895, -2.888], [0.098, 0.148, 0.164], [0.02, 0.013, 0.006]);

  // ---------------- 窗外：天空、远山、月亮、星星（不随等级变化）
  const skyKit = new Kit(1);
  skyKit.add(chamferBox(2.6, 2.0, 0.02, 0.004), 0xe2f4ff, { p: [-0.8, 1.42, -3.2] }, { top: 0x8ec9f5 });
  const skyGeo = skyKit.build(); owned.push(skyGeo);
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
  ownMats.push(skyMat);
  group.add(new THREE.Mesh(skyGeo.main, skyMat));

  const hillKit = new Kit(2);
  hillKit.add(sph(1, 10, 6), C.grassDark, { p: [-0.35, 0.92, -3.188], s: [1.05, 0.42, 0.03] }, { top: C.grass });
  hillKit.add(sph(1, 10, 6), C.leafDark, { p: [-1.45, 0.9, -3.182], s: [0.8, 0.34, 0.03] }, { top: C.grassDark });
  hillKit.add(cone(0.075, 0.22, 6), C.pineDark, { p: [-1.5, 1.16, -3.172] }, {});
  hillKit.add(cone(0.055, 0.16, 6), C.pine, { p: [-1.33, 1.14, -3.172] }, {});
  hillKit.add(cone(0.06, 0.18, 6), C.pineDark, { p: [-0.62, 1.25, -3.172] }, {});
  const hillGeo = hillKit.build(); owned.push(hillGeo);
  const hillMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
  ownMats.push(hillMat);
  const hillMesh = new THREE.Mesh(hillGeo.main, hillMat);
  group.add(hillMesh);

  const moonKit = new Kit(3);
  moonKit.add(cyl(0.155, 0.155, 0.02, 24), C.lemon, { p: [-0.3, 2.14, -3.166], r: [Math.PI / 2, 0, 0] }, {});
  const moonGeo = moonKit.build(); owned.push(moonGeo);
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xfff4cc, transparent: true, opacity: 0, depthWrite: false });
  ownMats.push(moonMat);
  const moonMesh = new THREE.Mesh(moonGeo.main, moonMat);
  group.add(moonMesh);

  const starKit = new Kit(4);
  const srnd = mulberry32(2024);
  let starN = 0;
  for (let i = 0; i < 40 && starN < 16; i++) {
    const x = -1.72 + srnd() * 1.82, y = 1.06 + srnd() * 1.27, r = 0.009 + srnd() * 0.012;
    if (Math.hypot(x + 0.3, y - 2.14) < 0.24) continue; // 避开月亮
    starKit.add(sph(r, 4, 3), C.lemon, { p: [x, y, -3.172], s: [1, 1, 0.3] }, {});
    starN++;
  }
  const starGeo = starKit.build(); owned.push(starGeo);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0, depthWrite: false });
  ownMats.push(starMat);
  const starMesh = new THREE.Mesh(starGeo.main, starMat);
  group.add(starMesh);

  // ---------------- 暖色点光源：桌面台灯 + 吊灯（夜晚更亮）
  const deskLight = new THREE.PointLight(0xffc98a, 0, 3.4, 1.7);
  deskLight.position.set(-1.16, 1.08, -2.16);
  const pendantLight = new THREE.PointLight(0xffc27a, 0.2, 7.5, 1.5);
  pendantLight.position.set(PENDANT_X, 1.86, PENDANT_Z);
  group.add(deskLight, pendantLight);

  // ---------------- 每帧更新
  const update = (_dt: number, t: number, night: number) => {
    const n = Math.max(0, Math.min(1, night));
    // 暖光随夜晚增强
    deskLight.intensity = 0.3 + 5.5 * n;
    pendantLight.intensity = 0.25 + 6.5 * n;
    // 窗外天色、月亮、星星
    skyMat.color.lerpColors(SKY_DAY, SKY_NIGHT, n);
    hillMat.color.lerpColors(HILL_DAY, HILL_NIGHT, n);
    moonMat.opacity = smooth01(0.12, 0.45, n);
    starMat.opacity = smooth01(0.25, 0.7, n);
    moonMesh.visible = n > 0.1;
    starMesh.visible = n > 0.22;
    // 幼苗暂停时轻轻左右摇晃（恢复后平滑回正）
    const active = focusProgress !== null;
    const target = active && focusPaused ? Math.sin(t * 3.1) * 0.085 : 0;
    sway += (target - sway) * Math.min(1, Math.max(0, _dt) * 9);
    seedDyn.root.rotation.z = sway;
    seedDyn.root.rotation.x = active && focusPaused ? Math.sin(t * 2.2) * 0.022 : 0;
    // 指针按真实时间走
    const now = new Date();
    const secs = now.getSeconds() + now.getMilliseconds() / 1000;
    const mins = now.getMinutes() + secs / 60;
    const hrs = (now.getHours() % 12) + mins / 60;
    const aS = (secs / 60) * Math.PI * 2, aM = (mins / 60) * Math.PI * 2, aH = (hrs / 12) * Math.PI * 2;
    alarmHands[0].rotation.z = -aH; alarmHands[1].rotation.z = -aM; alarmHands[2].rotation.z = -aS;
    wallHands[0].rotation.z = -aH; wallHands[1].rotation.z = -aM; wallHands[2].rotation.z = -aS;
  };

  const room: StudyRoom = {
    id: 'study',
    name: '书房',
    group,
    camera: { pos: [0, 7.5, 9.5], target: [0, 0.9, -0.3], fov: 32 },
    spots: {
      seed: [SEED[0], SEED[1] + SEED_SOIL, SEED[2]],
      plant: [PLANT[0], PLANT[1] + PLANT_SOIL, PLANT[2]],
      books: [3.05, 1.05, MAIN_SHELF.cz],
      desk: [DESK.x, DESK.h, DESK.z + 0.16],
      clock: [CLOCK.x, CLOCK.y, CLOCK.z + 0.06],
    },
    update,
    setLevel(lv: number) {
      level = Math.max(1, Math.min(3, Math.round(Number.isFinite(lv) ? lv : 1)));
      applyStatic();
      bookKey = '';
      applyBooks(booksSessions);
    },
    setFocus(progress: number | null, paused: boolean) {
      applyFocus(progress, paused);
    },
    setPlant(stage: number, progress: number) {
      applyPlant(stage, progress);
    },
    setBooks(sessions: number) {
      applyBooks(sessions);
    },
    debug(q: URLSearchParams) {
      if (q.has('focus')) {
        const v = (q.get('focus') ?? '').trim();
        const f = parseFloat(v);
        if (v === '' || v === 'none' || v === 'null' || !Number.isFinite(f)) applyFocus(null, focusPaused);
        else applyFocus(f, focusPaused);
      }
      if (q.has('paused')) {
        const p = parseFloat(q.get('paused') ?? '0');
        applyFocus(focusProgress, Number.isFinite(p) && p >= 0.5);
      }
      if (q.has('plant')) {
        const s = parseFloat(q.get('plant') ?? '1');
        const pr = q.has('pprog') ? parseFloat(q.get('pprog') ?? '0.6') : 0.6;
        applyPlant(Number.isFinite(s) ? s : 1, Number.isFinite(pr) ? pr : 0.6);
      }
      if (q.has('books')) {
        const b = parseFloat(q.get('books') ?? '0');
        applyBooks(Number.isFinite(b) ? b : 0);
      }
    },
    dispose() {
      const seen = new Set<THREE.BufferGeometry>();
      const killGeo = (g: THREE.BufferGeometry | null | undefined) => {
        if (!g || seen.has(g)) return;
        seen.add(g);
        g.dispose();
      };
      const killItem = (g: ItemGeo | null | undefined) => {
        if (!g) return;
        killGeo(g.main);
        if (g.glow) killGeo(g.glow);
      };
      staticCache.forEach(killItem);
      seedCache.forEach(killItem);
      plantCache.forEach(killItem);
      bookCache.forEach(killItem);
      owned.forEach(killItem);
      killItem(gaugeGeo);
      killGeo(EMPTY);
      ownMats.forEach((m) => m.dispose());
      staticCache.clear(); seedCache.clear(); plantCache.clear(); bookCache.clear(); owned.length = 0; ownMats.length = 0;
    },
  };

  // 初始状态：1 级、盆栽第 1 阶段、没有专注幼苗、书架为空
  applyStatic();
  applyPlant(1, 0);
  applyFocus(null, false);
  return room;
}
