// 咖啡馆室内场景：街角小咖啡馆（暖色木质 + 奶油色墙 + 珊瑚红/奶油条纹遮阳篷）。
// 剖面盒景：地板 7×6，后墙 z=-3，左右墙 x=±3.5，墙高 2.6；朝镜头一侧敞开。
// 静态部分按等级合并为少量网格（setLevel 时整体重建并释放旧几何体）；会动/会变的部件单独建网格并按状态缓存。
import * as THREE from 'three';
import {
  Kit, box, sph, cyl, tor, lathe, rcyl, disc, tube,
  type V3, type Col, type AddOpts, type Xf, type ItemGeo,
} from '../gfx/geo';
import { C, shade } from '../gfx/palette';
import { softMat, glowMat, glassMat, makeItemMesh } from '../gfx/mat';
import type { CafeRoom } from './types';

// ---------------------------------------------------------------- 尺寸与布局常量（房间局部坐标）
const WH = 2.6;                               // 墙高
const SEAT_Y = 0.36;                          // 座位坐面高度（动物脚底）
const TABLE_Y = 0.70;                         // 桌面高度
const BAR_Y = 0.92;                           // 吧台台面高度
const TABLE: Array<[number, number]> = [[-1.95, -0.25], [1.30, 0.10]];
/** 4 个客座：两张圆桌各配 2 个坐墩，动物面向桌子 */
const SEATS: Array<{ pos: V3; rotY: number }> = [
  { pos: [-2.95, SEAT_Y, -0.25], rotY: Math.PI / 2 },
  { pos: [-0.95, SEAT_Y, -0.25], rotY: -Math.PI / 2 },
  { pos: [0.30, SEAT_Y, 0.10], rotY: Math.PI / 2 },
  { pos: [2.30, SEAT_Y, 0.10], rotY: -Math.PI / 2 },
];
/** 每份餐点在桌面的位置（x, z），y 取 TABLE_Y */
const MEAL_SLOTS: Array<[number, number]> = [[-2.165, -0.22], [-1.735, -0.28], [1.075, 0.13], [1.525, 0.07]];
const JAR: [number, number] = [-0.72, -1.64];   // 小费罐（吧台面上）
const MACHINE: [number, number] = [-2.72, -2.86]; // 咖啡机（后操作台上）
const BARISTA: V3 = [-1.70, 0, -2.36];          // 咖啡师站位（吧台内空地约 0.9 深）
const BOARD: [number, number] = [-2.24, 1.94];  // 菜单黑板中心（x, y）
const PENDANT_Y = 2.18;                         // 吊灯灯罩底沿高度

// ---------------------------------------------------------------- 轻量建模小工具
/** 圆角盒（1 段倒角，324 顶点）：用于有厚度的主体件 */
const bx = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}, r = 0.035) =>
  k.add(box(w, h, d, r, 1), c, xf, o);
/** 普通盒（36 顶点）：用于薄条、饰面、书脊、板条等小件，省顶点 */
const pb = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}) =>
  k.add(new THREE.BoxGeometry(w, h, d), c, xf, o);
/** 球（默认 8×6 = 240 顶点） */
const sp = (k: Kit, r: number, c: Col, xf: Xf = {}, o: AddOpts = {}, ws = 8, hs = 6) => k.add(sph(r, ws, hs), c, xf, o);
/** 极小圆点（5×4 = 90 顶点；浆果、纽扣、灯珠） */
const dot = (k: Kit, r: number, c: Col, xf: Xf = {}, o: AddOpts = {}) => k.add(sph(r, 5, 4), c, xf, o);
/** 圆柱（8 段 96 / 10 段 120 / 12 段 144 顶点） */
const cy = (k: Kit, rt: number, rb: number, h: number, c: Col, xf: Xf = {}, o: AddOpts = {}, seg = 8) =>
  k.add(cyl(rt, rb, h, seg), c, xf, o);
/** 低面数叶片：从原点沿 +Z 伸出的扁椭球（72 顶点） */
function leafGeo(len: number, wid: number, thick: number) {
  const g = sph(1, 6, 4);
  g.scale(wid / 2, thick, len / 2);
  g.translate(0, 0, len / 2);
  return g;
}

interface Pane { w: number; h: number; p: V3; r: [number, number, number]; }

// ================================================================ 静态场景：外壳（地板、墙、窗、梁）
function wainscotX(k: Kit, x0: number, x1: number, gap: number) {
  const len = x1 - x0, cx = (x0 + x1) / 2;
  pb(k, len, 0.94, 0.04, C.wood, { p: [cx, 0.47, -2.98] }, { top: C.woodLight, ao: 0.16 });
  pb(k, len, 0.06, 0.085, C.woodLight, { p: [cx, 0.97, -2.965] }, { top: C.woodPale, ao: 0.08 });
  pb(k, len, 0.1, 0.07, C.woodDark, { p: [cx, 0.05, -2.972] }, { top: C.wood, ao: 0.2 });
  const n = Math.max(1, Math.round(len / gap));
  for (let i = 1; i < n; i++) pb(k, 0.022, 0.8, 0.022, shade(C.wood, -0.16), { p: [x0 + (len * i) / n, 0.5, -2.958] });
}
/** 侧墙护墙板：side = -1 左墙 / +1 右墙 */
function wainscotZ(k: Kit, side: number, z0: number, z1: number, gap: number) {
  const len = z1 - z0, cz = (z0 + z1) / 2, x = side * 3.5;
  pb(k, 0.04, 0.94, len, C.wood, { p: [x - side * 0.02, 0.47, cz] }, { top: C.woodLight, ao: 0.16 });
  pb(k, 0.085, 0.06, len, C.woodLight, { p: [x - side * 0.035, 0.97, cz] }, { top: C.woodPale, ao: 0.08 });
  pb(k, 0.07, 0.1, len, C.woodDark, { p: [x - side * 0.028, 0.05, cz] }, { top: C.wood, ao: 0.2 });
  const n = Math.max(1, Math.round(len / gap));
  for (let i = 1; i < n; i++) pb(k, 0.022, 0.8, 0.022, shade(C.wood, -0.16), { p: [x - side * 0.042, 0.5, z0 + (len * i) / n] });
}

/** 室内窗（木框、窗台、条纹遮阳篷、窗帘、小盆栽）；place.p 为窗中心（贴墙），ry 绕 Y 朝向室内 */
function windowAssembly(k: Kit, panes: Pane[], place: { p: V3; ry: number }, w: number, h: number, o: { stripes: number; curtains?: boolean; pots?: boolean }) {
  const { p, ry } = place;
  // 玻璃窗格（动态天色）的世界位置：沿局部 z 前移 0.06
  panes.push({ w: w + 0.02, h: h + 0.02, p: [p[0] + 0.06 * Math.sin(ry), p[1], p[2] + 0.06 * Math.cos(ry)], r: [0, ry, 0] });
  k.group({ p, r: [0, ry, 0] }, () => {
    // 背板 + 内层木压条（四边）+ 十字窗棂
    pb(k, w + 0.22, h + 0.22, 0.07, C.woodWhite, { p: [0, 0, 0.03] }, { top: C.white, ao: 0.1 });
    const e = 0.07, hw = w / 2 + 0.11, hh = h / 2 + 0.11;
    pb(k, hw * 2, e, 0.055, C.woodLight, { p: [0, hh - e / 2, 0.09] }, { top: C.woodPale });
    pb(k, hw * 2, e, 0.055, C.woodLight, { p: [0, -hh + e / 2, 0.09] }, { top: C.woodPale });
    pb(k, e, hh * 2, 0.055, C.woodLight, { p: [-hw + e / 2, 0, 0.09] }, { top: C.woodPale });
    pb(k, e, hh * 2, 0.055, C.woodLight, { p: [hw - e / 2, 0, 0.09] }, { top: C.woodPale });
    pb(k, 0.045, h, 0.035, C.woodWhite, { p: [0, 0, 0.105] }, { top: C.white });
    pb(k, w, 0.04, 0.035, C.woodWhite, { p: [0, 0, 0.105] }, { top: C.white });
    // 窗台 + 托架
    pb(k, w + 0.36, 0.07, 0.22, C.woodLight, { p: [0, -hh - 0.035, 0.085] }, { top: C.woodPale, ao: 0.1 });
    for (const s of [-1, 1]) pb(k, 0.07, 0.13, 0.1, C.wood, { p: [s * (w / 2 + 0.05), -hh - 0.13, 0.045] }, { ao: 0.2 });
    // 窗台小盆栽
    if (o.pots) {
      for (const s of [-1, 1]) {
        const px = s * w * 0.28, py = -hh, pz = 0.13;
        cy(k, 0.055, 0.042, 0.085, s > 0 ? C.coral : C.cream, { p: [px, py + 0.042, pz] }, { top: s > 0 ? C.clothPink : C.white, ao: 0.15 }, 8);
        sp(k, 0.06, C.leaf, { p: [px, py + 0.125, pz], s: [1, 0.9, 1] }, { top: C.leafLight }, 6, 5);
        dot(k, 0.025, s > 0 ? C.yellow : C.sakura, { p: [px + 0.028, py + 0.165, pz + 0.02] }, { top: C.cream });
      }
    }
    // 窗帘杆 + 两侧束起的窗帘
    if (o.curtains) {
      cy(k, 0.02, 0.02, w + 0.6, C.gold, { p: [0, hh + 0.1, 0.115], r: [0, 0, Math.PI / 2] }, { top: C.lemon }, 8);
      for (const s of [-1, 1]) {
        dot(k, 0.042, C.gold, { p: [s * (w / 2 + 0.32), hh + 0.1, 0.115] }, { top: C.lemon });
        pb(k, 0.17, h + 0.26, 0.055, C.clothRed, { p: [s * (w / 2 + 0.012), -0.04, 0.115] }, { top: C.coral, ao: 0.15 });
        pb(k, 0.2, 0.06, 0.08, C.gold, { p: [s * (w / 2 + 0.012), -h * 0.14, 0.12] }, { top: C.lemon });
      }
    }
    // 条纹遮阳篷（珊瑚红 / 奶油交替 + 扇贝形垂边）
    const n = o.stripes, sw = (w + 0.34) / n, tilt = 0.52, proj = 0.32;
    const half = proj / 2, yFront = hh + 0.2;
    for (let i = 0; i < n; i++) {
      const x = -(w + 0.34) / 2 + sw * (i + 0.5);
      const c1: Col = i % 2 ? C.cream : C.clothRed, c2: Col = i % 2 ? C.white : C.coral;
      pb(k, sw - 0.008, 0.03, proj, c1, { p: [x, yFront + half * Math.sin(tilt), half * Math.cos(tilt)], r: [tilt, 0, 0] }, { top: c2, ao: 0.1 });
      cy(k, sw * 0.5 - 0.006, sw * 0.5 - 0.006, 0.03, c1, { p: [x, yFront - 0.006, proj * Math.cos(tilt)], r: [Math.PI / 2, 0, 0] }, { top: c2 }, 8);
    }
  });
}

/** 后墙上的条纹遮阳篷（面向 +Z），yFront 为前沿高度，z 为贴墙处 */
function awningZ(k: Kit, cx: number, yFront: number, z: number, width: number, n: number, proj: number) {
  const sw = width / n, tilt = 0.46, half = proj / 2;
  for (let i = 0; i < n; i++) {
    const x = cx - width / 2 + sw * (i + 0.5);
    const c1: Col = i % 2 ? C.cream : C.clothRed, c2: Col = i % 2 ? C.white : C.coral;
    pb(k, sw - 0.008, 0.03, proj, c1, { p: [x, yFront + half * Math.sin(tilt), z + half * Math.cos(tilt)], r: [tilt, 0, 0] }, { top: c2, ao: 0.1 });
    cy(k, sw * 0.5 - 0.005, sw * 0.5 - 0.005, 0.03, c1, { p: [x, yFront - 0.004, z + proj * Math.cos(tilt)], r: [Math.PI / 2, 0, 0] }, { top: c2 }, 8);
  }
}

function buildShell(k: Kit, level: number, panes: Pane[]) {
  // 底座与木地板（10 条沿 X 的长板）
  pb(k, 7.44, 0.26, 6.44, C.woodDark, { p: [0, -0.18, 0] }, { top: C.wood, ao: 0.25 });
  const rows = 10, dz = 6 / rows;
  for (let i = 0; i < rows; i++) {
    pb(k, 7.0, 0.05, dz - 0.012, i % 2 ? C.wood : shade(C.wood, -0.045), { p: [0, -0.025, -3 + dz * (i + 0.5)] }, { top: C.woodLight, jit: 0.08 });
  }
  // 三面墙（奶油色）
  const wallTop = shade(C.wall, 0.05);
  pb(k, 7.44, WH, 0.18, C.wall, { p: [0, WH / 2, -3.09] }, { top: wallTop, ao: 0.1 });
  pb(k, 0.18, WH, 6.0, C.wall, { p: [-3.59, WH / 2, 0] }, { top: wallTop, ao: 0.1 });
  pb(k, 0.18, WH, 6.0, C.wall, { p: [3.59, WH / 2, 0] }, { top: wallTop, ao: 0.1 });
  // 护墙板
  wainscotX(k, -3.5, 3.5, 0.8);
  wainscotZ(k, -1, -3.0, 3.0, 0.85);
  wainscotZ(k, 1, -3.0, 3.0, 0.75);
  // 顶角线 + 墙顶压条 + 墙角立柱
  pb(k, 7.0, 0.085, 0.09, C.woodLight, { p: [0, 2.56, -2.97] }, { top: C.woodPale, ao: 0.1 });
  for (const s of [-1, 1]) pb(k, 0.09, 0.085, 6.0, C.woodLight, { p: [s * 3.47, 2.56, 0] }, { top: C.woodPale, ao: 0.1 });
  pb(k, 7.44, 0.07, 0.24, C.woodLight, { p: [0, 2.635, -3.09] }, { top: C.woodPale, ao: 0.1 });
  for (const s of [-1, 1]) pb(k, 0.24, 0.07, 6.06, C.woodLight, { p: [s * 3.59, 2.635, 0] }, { top: C.woodPale, ao: 0.1 });
  for (const s of [-1, 1]) pb(k, 0.13, WH, 0.13, C.woodLight, { p: [s * 3.44, WH / 2, -2.94] }, { top: C.woodPale, ao: 0.12 });
  // 顶部细横梁（吊灯挂在梁下）
  for (const bz of [-1.65, -0.1, 1.15]) pb(k, 7.04, 0.085, 0.1, C.wood, { p: [0, 2.515, bz] }, { top: C.woodLight, ao: 0.2 });
  // 窗：右墙大窗、左墙小窗、后墙窗（1~2 级；3 级换成花园门）
  windowAssembly(k, panes, { p: [3.5, 1.42, 0.05], ry: -Math.PI / 2 }, 1.5, 0.92, { stripes: 7, curtains: true, pots: true });
  windowAssembly(k, panes, { p: [-3.5, 1.42, -0.85], ry: Math.PI / 2 }, 1.0, 0.8, { stripes: 5, curtains: false, pots: true });
  if (level < 3) windowAssembly(k, panes, { p: [1.55, 1.56, -3.0], ry: 0 }, 0.86, 0.78, { stripes: 5, curtains: true, pots: false });
}

// ================================================================ 静态场景：吧台与后操作台
function canister(k: Kit, x: number, z: number, h: number, col: Col, lid: Col) {
  cy(k, 0.05, 0.054, h, col, { p: [x, BAR_Y + h / 2, z] }, { top: shade(col as number, 0.2), ao: 0.14 }, 10);
  cy(k, 0.052, 0.052, 0.024, lid, { p: [x, BAR_Y + h + 0.012, z] }, { top: C.woodLight }, 8);
  dot(k, 0.02, lid, { p: [x, BAR_Y + h + 0.036, z] }, { top: C.woodLight });
  pb(k, 0.055, 0.04, 0.012, C.cream, { p: [x, BAR_Y + h * 0.52, z + 0.052] }, { top: C.white });
  dot(k, 0.012, C.coral, { p: [x, BAR_Y + h * 0.52, z + 0.06] });
}

/** 菜单黑板：木框 + 深绿板面 + 粉笔色块（两列菜单 + 咖啡杯涂鸦） */
function menuBoard(k: Kit) {
  const cx = BOARD[0], cy0 = BOARD[1], z = -2.975;
  pb(k, 1.68, 0.64, 0.06, C.wood, { p: [cx, cy0, z + 0.03] }, { top: C.woodLight, ao: 0.1 });
  pb(k, 1.58, 0.54, 0.03, shade(C.pineDark, -0.52), { p: [cx, cy0, z + 0.065] }, { top: shade(C.pineDark, -0.36) });
  const fz = z + 0.088;
  // 顶部咖啡杯涂鸦 + 热气
  cy(k, 0.058, 0.058, 0.016, C.cream, { p: [cx, cy0 + 0.15, fz], r: [Math.PI / 2, 0, 0] }, { top: C.white }, 10);
  pb(k, 0.13, 0.028, 0.014, C.cream, { p: [cx, cy0 + 0.085, fz] }, { top: C.white });
  dot(k, 0.024, C.clothPink, { p: [cx + 0.072, cy0 + 0.15, fz] });
  for (const s of [-1, 1]) cy(k, 0.011, 0.011, 0.065, C.sky, { p: [cx + s * 0.03, cy0 + 0.222, fz], r: [0, 0, s * 0.35] }, { top: C.white }, 6);
  // 两列菜单：圆点 + 名称粉笔条 + 价格粉笔条
  const dots: Col[] = [C.coral, C.lemon, C.clothPink];
  for (const side of [-1, 1]) {
    const x0 = cx + side * 0.4;
    for (let r = 0; r < 3; r++) {
      const yy = cy0 + 0.005 - r * 0.1;
      cy(k, 0.024, 0.024, 0.014, dots[(r + (side > 0 ? 1 : 0)) % 3], { p: [x0 - 0.285, yy, fz], r: [Math.PI / 2, 0, 0] }, {}, 8);
      cy(k, 0.019, 0.019, 0.29 - r * 0.035 - (side > 0 ? 0.03 : 0), C.cream, { p: [x0 - 0.075 + r * 0.017, yy, fz], r: [0, 0, Math.PI / 2] }, { top: C.white }, 8);
      cy(k, 0.019, 0.019, 0.08, C.lemon, { p: [x0 + 0.275, yy, fz], r: [0, 0, Math.PI / 2] }, {}, 8);
    }
  }
  // 板槽粉笔 + 板擦
  pb(k, 0.1, 0.028, 0.035, C.cream, { p: [cx - 0.35, cy0 - 0.29, z + 0.1] }, { top: C.white });
  pb(k, 0.09, 0.032, 0.04, C.clothPink, { p: [cx + 0.3, cy0 - 0.29, z + 0.1] }, { top: C.sakuraLight });
}

/** 玻璃展示柜：底座 + 铜柱 + 层板 + 透明玻璃罩（kg）；返回每层搁板上表面高度 */
function glassCase(k: Kit, kg: Kit, cx: number, baseY: number, cz: number, w: number, h: number, d: number, rows: number): number[] {
  const y0 = baseY + 0.05;
  pb(k, w, 0.05, d, C.woodDark, { p: [cx, baseY + 0.025, cz] }, { top: C.wood, ao: 0.2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    pb(k, 0.034, h + 0.05, 0.034, C.gold, { p: [cx + sx * (w / 2 - 0.022), y0 + h / 2 + 0.02, cz + sz * (d / 2 - 0.022)] }, { top: C.lemon, ao: 0.1 });
  }
  pb(k, w + 0.04, 0.05, d + 0.04, C.wood, { p: [cx, y0 + h + 0.025, cz] }, { top: C.woodLight, ao: 0.1 });
  pb(k, w - 0.05, h - 0.02, 0.02, C.cream, { p: [cx, y0 + h / 2, cz - d / 2 + 0.02] }, { top: C.white, ao: 0.12 });
  const H = h - 0.03, rowH = H / rows, tops: number[] = [];
  for (let r = 0; r < rows; r++) {
    const sy = y0 + r * rowH + 0.022;
    pb(k, w - 0.06, 0.022, d - 0.07, r % 2 ? C.cream : C.white, { p: [cx, sy - 0.011, cz + 0.005] }, { top: C.white, ao: 0.05 });
    tops.push(sy);
  }
  // 透明玻璃罩（单独合并到 kg → 玻璃材质）
  pb(kg, w - 0.03, h - 0.02, 0.012, C.glass, { p: [cx, y0 + h / 2, cz + d / 2 - 0.008] }, { top: C.white });
  for (const sx of [-1, 1]) pb(kg, 0.012, h - 0.02, d - 0.03, C.glass, { p: [cx + sx * (w / 2 - 0.014), y0 + h / 2, cz] }, { top: C.white });
  pb(kg, w - 0.03, 0.012, d - 0.03, C.glass, { p: [cx, y0 + h - 0.02, cz] }, { top: C.white });
  return tops;
}

// ---- 甜点小件
function cakeRound(k: Kit, x: number, y: number, z: number, r: number, h: number, c: Col, top: Col, berry: Col) {
  k.add(rcyl(r, r, h, 0.018, 10), c, { p: [x, y, z] }, { top, ao: 0.15 });
  cy(k, r * 0.96, r * 0.96, 0.016, top, { p: [x, y + h - 0.004, z] }, {}, 8);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.5;
    dot(k, r * 0.21, berry, { p: [x + Math.cos(a) * r * 0.55, y + h + 0.014, z + Math.sin(a) * r * 0.55] }, { top: C.white });
  }
  dot(k, r * 0.24, berry, { p: [x, y + h + 0.03, z] }, { top: C.white });
}
function cupcake(k: Kit, x: number, y: number, z: number, cup: Col, frost: Col, br = 0.04) {
  cy(k, br, br * 0.8, br * 1.3, cup, { p: [x, y + br * 0.65, z] }, { top: shade(cup as number, 0.2), ao: 0.15 }, 8);
  sp(k, br * 1.15, frost, { p: [x, y + br * 1.48, z], s: [1, 0.8, 1] }, { top: C.white }, 6, 5);
  dot(k, br * 0.42, C.red, { p: [x, y + br * 2.4, z] }, { top: C.coral });
}
function tart(k: Kit, x: number, y: number, z: number, r: number) {
  k.add(rcyl(r, r * 1.06, 0.034, 0.012, 8), C.woodLight, { p: [x, y, z] }, { top: C.woodPale, ao: 0.15 });
  const cols: Col[] = [C.red, C.orange, C.leafLight, C.yellow, C.clothPink];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.5708 + 0.5;
    dot(k, r * 0.29, cols[i], { p: [x + Math.cos(a) * r * 0.52, y + 0.046, z + Math.sin(a) * r * 0.52] }, { top: C.cream });
  }
}

function buildBar(k: Kit, kg: Kit) {
  // -------------------------------- 前吧台（x -3.36..-0.34；台面顶 y=0.92，z -1.99..-1.33）
  const cx = -1.85;
  bx(k, 2.9, 0.14, 0.5, C.woodDark, { p: [cx, 0.07, -1.67] }, { top: C.wood, ao: 0.3 }, 0.03);
  bx(k, 2.84, 0.68, 0.48, C.wood, { p: [cx, 0.48, -1.67] }, { top: C.woodLight, ao: 0.15 }, 0.04);
  // 正面 6 块木饰面板
  for (let i = 0; i < 6; i++) {
    const px = cx - 1.385 + 0.235 + i * 0.47;
    pb(k, 0.42, 0.56, 0.035, i % 2 ? shade(C.wood, 0.04) : shade(C.wood, 0.1), { p: [px, 0.48, -1.425] }, { top: shade(C.wood, 0.16), ao: 0.12 });
  }
  // 青绿腰线
  pb(k, 2.9, 0.05, 0.045, C.roofTeal, { p: [cx, 0.845, -1.42] }, { top: shade(C.roofTeal, 0.22), ao: 0.1 });
  // 台面（圆角厚板）
  k.add(box(3.12, 0.085, 0.66, 0.035, 2), C.woodPale, { p: [cx, 0.878, -1.66] }, { top: C.woodWhite, ao: 0.1 });
  // 黄铜脚踏杆
  cy(k, 0.022, 0.022, 2.7, C.gold, { p: [cx, 0.2, -1.345], r: [0, 0, Math.PI / 2] }, { top: C.lemon, ao: 0.1 }, 8);
  for (const s of [-1, 1]) cy(k, 0.018, 0.018, 0.12, C.gold, { p: [cx + s * 1.1, 0.2, -1.4], r: [Math.PI / 2, 0, 0] }, {}, 6);

  // -------------------------------- 吧台上的小物
  cy(k, 0.105, 0.11, 0.03, C.woodLight, { p: [JAR[0], BAR_Y + 0.015, JAR[1]] }, { top: C.woodPale, ao: 0.2 }, 12);
  // 立牌（今日推荐）
  pb(k, 0.22, 0.02, 0.1, C.woodDark, { p: [-2.78, BAR_Y + 0.01, -1.62] }, { top: C.wood });
  pb(k, 0.21, 0.16, 0.025, C.wood, { p: [-2.78, BAR_Y + 0.1, -1.63], r: [-0.2, 0, 0] }, { top: C.woodLight });
  pb(k, 0.18, 0.13, 0.02, shade(C.pineDark, -0.5), { p: [-2.78, BAR_Y + 0.1, -1.617], r: [-0.2, 0, 0] });
  cy(k, 0.015, 0.015, 0.12, C.cream, { p: [-2.78, BAR_Y + 0.115, -1.607], r: [-0.2, 0, Math.PI / 2] }, {}, 6);
  cy(k, 0.015, 0.015, 0.08, C.lemon, { p: [-2.78, BAR_Y + 0.07, -1.598], r: [-0.2, 0, Math.PI / 2] }, {}, 6);
  // 杯塔（碟 + 杯）
  for (let i = 0; i < 3; i++) cy(k, 0.07, 0.058, 0.026, C.white, { p: [-1.32, BAR_Y + 0.013 + i * 0.075, -1.76] }, { top: C.cream, ao: 0.12 }, 10);
  cy(k, 0.048, 0.036, 0.075, C.white, { p: [-1.32, BAR_Y + 0.255, -1.76] }, { top: C.cream, ao: 0.1 }, 10);
  // 吧台左端小盆栽
  cy(k, 0.07, 0.055, 0.1, C.cream, { p: [-3.13, BAR_Y + 0.05, -1.66] }, { top: C.white, ao: 0.15 }, 8);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.4;
    k.add(leafGeo(0.17, 0.085, 0.022), C.leaf, { p: [-3.13, BAR_Y + 0.1, -1.66], r: [-0.75, Math.PI / 2 - a, 0] }, { top: C.leafLight });
  }

  // 小费罐玻璃外壳（透明材质）
  kg.add(lathe([[0.066, 0.0], [0.088, 0.022], [0.09, 0.165], [0.08, 0.2], [0.074, 0.2]], 12), C.sky, { p: [JAR[0], BAR_Y + 0.03, JAR[1]] }, { top: C.glass });
  kg.add(disc(0.066, 0.012, 0.004, 10), C.glass, { p: [JAR[0], BAR_Y + 0.03, JAR[1]] }, { top: C.white });
  // 罐身标签（正面朝外，带心形）
  pb(k, 0.095, 0.058, 0.012, C.cream, { p: [JAR[0] + 0.018, BAR_Y + 0.125, JAR[1] + 0.078], r: [0, 0.22, 0] }, { top: C.white });
  dot(k, 0.011, C.coral, { p: [JAR[0] + 0.003, BAR_Y + 0.132, JAR[1] + 0.095] });
  dot(k, 0.011, C.coral, { p: [JAR[0] + 0.033, BAR_Y + 0.132, JAR[1] + 0.088] });
  dot(k, 0.014, C.coral, { p: [JAR[0] + 0.018, BAR_Y + 0.12, JAR[1] + 0.093] });

  // -------------------------------- 后操作台（贴后墙，顶 y=0.92，z -3.0..-2.78）
  pb(k, 2.96, 0.86, 0.2, C.wood, { p: [-1.86, 0.43, -2.9] }, { top: C.woodLight, ao: 0.2 });
  bx(k, 3.06, 0.06, 0.25, C.woodPale, { p: [-1.86, 0.89, -2.885] }, { top: C.woodWhite, ao: 0.1 }, 0.025);

  // 磨豆机
  pb(k, 0.13, 0.15, 0.15, C.ironLight, { p: [-2.2, BAR_Y + 0.075, -2.87] }, { top: C.silver, ao: 0.15 });
  cy(k, 0.032, 0.052, 0.1, C.woodDark, { p: [-2.2, BAR_Y + 0.2, -2.87] }, { top: C.wood }, 8);
  dot(k, 0.03, C.woodDark, { p: [-2.2, BAR_Y + 0.26, -2.87] }, { top: C.wood });
  pb(k, 0.05, 0.03, 0.02, C.gold, { p: [-2.2, BAR_Y + 0.06, -2.79] }, { top: C.lemon });

  // 甜点柜（后操作台上，x -1.90..-1.22）
  const dcx = -1.56, dcz = -2.86;
  const tops = glassCase(k, kg, dcx, BAR_Y, dcz, 0.68, 0.56, 0.25, 2);
  cakeRound(k, dcx - 0.21, tops[0], dcz + 0.01, 0.082, 0.085, C.clothPink, C.white, C.red);
  cakeRound(k, dcx + 0.02, tops[0], dcz + 0.01, 0.078, 0.08, C.woodDark, C.cream, C.orange);
  tart(k, dcx + 0.22, tops[0], dcz + 0.01, 0.066);
  cupcake(k, dcx - 0.2, tops[1], dcz + 0.01, C.clothYellow, C.clothPink);
  cupcake(k, dcx - 0.06, tops[1], dcz + 0.01, C.clothPink, C.cream);
  cupcake(k, dcx + 0.09, tops[1], dcz + 0.01, C.clothGreen, C.clothPink);
  cupcake(k, dcx + 0.22, tops[1], dcz + 0.01, C.clothBlue, C.lemon);
  for (const s of [-1, 1]) pb(k, 0.07, 0.035, 0.012, C.cream, { p: [dcx + s * 0.2, BAR_Y + 0.1, dcz + 0.128] }, { top: C.white });

  // 调料罐（陶瓷罐 ×3 + 咖啡豆玻璃罐）
  canister(k, -1.06, -2.87, 0.125, C.cream, C.woodDark);
  canister(k, -0.93, -2.87, 0.105, C.clothYellow, C.wood);
  canister(k, -0.81, -2.87, 0.12, C.clothPink, C.woodDark);
  kg.add(lathe([[0.056, 0], [0.064, 0.015], [0.064, 0.14], [0.056, 0.155]], 10), C.sky, { p: [-0.66, BAR_Y, -2.87] }, { top: C.glass });
  cy(k, 0.06, 0.06, 0.028, C.wood, { p: [-0.66, BAR_Y + 0.168, -2.87] }, { top: C.woodLight }, 10);
  dot(k, 0.02, C.wood, { p: [-0.66, BAR_Y + 0.194, -2.87] }, { top: C.woodLight });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57;
    dot(k, 0.027, C.trunkDark, { p: [-0.66 + Math.cos(a) * 0.026, BAR_Y + 0.06 + (i % 2) * 0.035, -2.87 + Math.sin(a) * 0.026] }, { top: C.woodDark });
  }
  // 叠放的小碟（后操作台右端）
  for (let i = 0; i < 3; i++) cy(k, 0.06, 0.052, 0.02, C.white, { p: [-0.48, BAR_Y + 0.012 + i * 0.022, -2.86] }, { top: C.cream, ao: 0.1 }, 8);

  // -------------------------------- 菜单黑板 + 上方条纹檐篷
  menuBoard(k);
  awningZ(k, cx, 2.52, -2.99, 3.1, 12, 0.22);

  // -------------------------------- 墙面杯架（两层木搁板：杯、碟、茶壶、垂吊绿植）
  for (const sy of [1.5, 1.92]) {
    pb(k, 0.9, 0.035, 0.17, C.woodLight, { p: [-0.87, sy, -2.915] }, { top: C.woodPale, ao: 0.1 });
    for (const s of [-1, 1]) pb(k, 0.04, 0.1, 0.12, C.wood, { p: [-0.87 + s * 0.36, sy - 0.065, -2.93] }, { ao: 0.2 });
  }
  const mugCols: Array<[Col, Col]> = [[C.clothRed, C.coral], [C.roofTeal, shade(C.roofTeal, 0.25)], [C.clothYellow, C.lemon]];
  mugCols.forEach(([c, t], i) => {
    const mx = -1.2 + i * 0.14;
    cy(k, 0.045, 0.037, 0.075, c, { p: [mx, 1.518 + 0.038, -2.9] }, { top: t, ao: 0.12 }, 8);
    dot(k, 0.017, c, { p: [mx + 0.05, 1.553, -2.9] }, { top: t });
  });
  for (let i = 0; i < 3; i++) cy(k, 0.065, 0.058, 0.018, C.white, { p: [-0.74, 1.517 + 0.009 + i * 0.02, -2.9] }, { top: C.cream }, 8);
  // 上层：垂吊绿植 + 茶壶 + 小罐
  cy(k, 0.06, 0.048, 0.09, C.clothBlue, { p: [-1.2, 1.938 + 0.045, -2.9] }, { top: C.sky, ao: 0.15 }, 8);
  sp(k, 0.06, C.leaf, { p: [-1.2, 2.04, -2.9], s: [1.15, 0.85, 1] }, { top: C.leafLight }, 6, 5);
  for (let i = 0; i < 2; i++) dot(k, 0.042, C.leaf, { p: [-1.27 - i * 0.03, 1.945 - i * 0.06, -2.85] }, { top: C.leafLight });
  sp(k, 0.075, C.white, { p: [-0.92, 2.0, -2.9], s: [1, 0.82, 1] }, { top: C.cream, ao: 0.12 }, 8, 6);
  cy(k, 0.03, 0.038, 0.03, C.cream, { p: [-0.92, 2.065, -2.9] }, {}, 8);
  dot(k, 0.02, C.gold, { p: [-0.92, 2.09, -2.9] }, { top: C.lemon });
  cy(k, 0.016, 0.024, 0.1, C.white, { p: [-0.83, 2.02, -2.9], r: [0, 0, -0.9] }, { top: C.cream }, 6);
  cy(k, 0.042, 0.045, 0.1, C.clothPink, { p: [-0.62, 1.938 + 0.05, -2.9] }, { top: C.sakuraLight, ao: 0.14 }, 8);
  cy(k, 0.044, 0.044, 0.02, C.woodDark, { p: [-0.62, 2.05, -2.9] }, { top: C.woodLight }, 8);
}

// ================================================================ 静态场景：客区（圆桌、坐墩、地毯）
function roundTable(k: Kit, x: number, z: number, deco: 'flower' | 'succulent') {
  k.add(rcyl(0.19, 0.25, 0.07, 0.025, 12), C.wood, { p: [x, 0, z] }, { top: C.woodLight, ao: 0.28 });
  cy(k, 0.05, 0.068, 0.58, C.wood, { p: [x, 0.36, z] }, { top: C.woodLight, ao: 0.15 }, 8);
  cy(k, 0.078, 0.078, 0.04, C.gold, { p: [x, 0.24, z] }, { top: C.lemon, ao: 0.1 }, 8);
  cy(k, 0.43, 0.43, 0.03, C.wood, { p: [x, 0.652, z] }, { top: C.woodLight }, 12);
  k.add(disc(0.42, 0.06, 0.026, 14), C.woodLight, { p: [x, 0.64, z] }, { top: C.woodPale, ao: 0.08 });
  if (deco === 'flower') {
    // 小瓷瓶 + 小花
    cy(k, 0.034, 0.046, 0.09, C.roofTeal, { p: [x, TABLE_Y + 0.045, z] }, { top: shade(C.roofTeal, 0.25), ao: 0.15 }, 8);
    cy(k, 0.01, 0.012, 0.11, C.leaf, { p: [x + 0.008, TABLE_Y + 0.13, z], r: [0, 0, -0.15] }, { top: C.leafLight }, 6);
    k.add(leafGeo(0.09, 0.05, 0.016), C.leaf, { p: [x + 0.01, TABLE_Y + 0.1, z], r: [-0.5, 0.4, 0] }, { top: C.leafLight });
    sp(k, 0.036, C.clothPink, { p: [x + 0.02, TABLE_Y + 0.195, z] }, { top: C.sakuraLight, ao: 0.1 }, 6, 5);
    dot(k, 0.018, C.yellow, { p: [x + 0.02, TABLE_Y + 0.195, z + 0.032] });
    dot(k, 0.028, C.white, { p: [x - 0.04, TABLE_Y + 0.165, z + 0.01] }, { top: C.cream });
  } else {
    // 小陶盆多肉
    cy(k, 0.04, 0.05, 0.06, C.coral, { p: [x, TABLE_Y + 0.03, z] }, { top: C.clothPink, ao: 0.15 }, 8);
    sp(k, 0.058, C.leaf, { p: [x, TABLE_Y + 0.09, z], s: [1, 0.8, 1] }, { top: C.leafLight }, 6, 5);
    dot(k, 0.022, C.clothPink, { p: [x + 0.02, TABLE_Y + 0.128, z + 0.015] }, { top: C.sakuraLight });
  }
}

function pouf(k: Kit, x: number, z: number, col: Col, top: Col) {
  // 木底座 + 布艺坐墩 + 滚边 + 软坐垫（顶面正好在 y=0.36）+ 中心扣
  k.add(rcyl(0.25, 0.29, 0.085, 0.03, 8), C.wood, { p: [x, 0, z] }, { top: C.woodLight, ao: 0.3 });
  k.add(rcyl(0.285, 0.3, 0.245, 0.08, 10), shade(col as number, -0.05), { p: [x, 0.06, z] }, { top: col, ao: 0.16 });
  cy(k, 0.3, 0.3, 0.03, C.cream, { p: [x, 0.292, z] }, { top: C.white }, 10);
  k.add(rcyl(0.292, 0.296, 0.064, 0.03, 10), col, { p: [x, 0.296, z] }, { top, ao: 0.1 });
  dot(k, 0.03, shade(col as number, -0.24), { p: [x, 0.352, z] });
}

function buildSeating(k: Kit) {
  // 长条地毯（珊瑚红边 + 奶油底 + 菱形点缀）
  pb(k, 5.78, 0.022, 1.86, C.clothRed, { p: [-0.25, 0.011, -0.06] }, { top: C.coral, ao: 0.1 });
  pb(k, 5.5, 0.022, 1.58, C.cream, { p: [-0.25, 0.013, -0.06] }, { top: C.white, ao: 0.04 });
  for (const s of [-1, 1]) pb(k, 5.3, 0.008, 0.035, C.roofTeal, { p: [-0.25, 0.026, -0.06 + s * 0.42] }, { top: shade(C.roofTeal, 0.25) });
  for (let i = 0; i < 8; i++) {
    pb(k, 0.11, 0.01, 0.11, i % 2 ? C.clothYellow : C.clothPink, { p: [-2.55 + i * 0.66, 0.027, -0.06], r: [0, Math.PI / 4, 0] }, { top: i % 2 ? C.lemon : C.sakuraLight });
  }
  // 两张圆桌
  roundTable(k, TABLE[0][0], TABLE[0][1], 'flower');
  roundTable(k, TABLE[1][0], TABLE[1][1], 'succulent');
  // 4 个坐墩（颜色各不相同）
  const cols: Array<[Col, Col]> = [[C.clothRed, C.coral], [C.roofTeal, shade(C.roofTeal, 0.26)], [C.clothYellow, C.lemon], [C.clothBlue, C.sky]];
  SEATS.forEach((s, i) => pouf(k, s.pos[0], s.pos[2], cols[i][0], cols[i][1]));
}

// ================================================================ 静态场景：吊灯
function pendant(k: Kit, x: number, z: number, col: Col, top: Col) {
  const yb = PENDANT_Y, yTop = 2.47;
  cy(k, 0.014, 0.014, yTop - (yb + 0.185), C.iron, { p: [x, (yTop + yb + 0.185) / 2, z] }, {}, 6);
  cy(k, 0.06, 0.05, 0.04, C.woodDark, { p: [x, yTop - 0.01, z] }, { top: C.wood }, 6);
  // 灯罩（发光通道）
  k.add(lathe([[0.185, 0], [0.172, 0.04], [0.125, 0.1], [0.062, 0.16], [0.028, 0.185], [0.001, 0.19]], 9), col, { p: [x, yb, z] }, { top, glow: true });
  cy(k, 0.19, 0.19, 0.024, C.gold, { p: [x, yb + 0.014, z] }, { top: C.lemon }, 8);
  // 灯泡
  dot(k, 0.05, C.lantern, { p: [x, yb + 0.04, z] }, { top: C.lemon, glow: true });
}

// ================================================================ 静态场景：墙面装饰、植物、衣帽架、边柜
function picture(k: Kit, p: V3, ry: number, w: number, h: number, kind: number) {
  k.group({ p, r: [0, ry, 0] }, () => {
    pb(k, w + 0.09, h + 0.09, 0.05, C.wood, { p: [0, 0, 0.025] }, { top: C.woodLight, ao: 0.12 });
    pb(k, w, h, 0.03, C.cream, { p: [0, 0, 0.048] }, { top: C.white });
    if (kind === 0) {
      // 风景：草地、远山、太阳
      pb(k, w, h * 0.3, 0.02, C.grass, { p: [0, -h * 0.35, 0.06] }, { top: C.leafLight });
      dot(k, h * 0.24, C.leaf, { p: [-w * 0.15, -h * 0.06, 0.058], s: [1.6, 1, 0.14] }, { top: C.leafLight });
      dot(k, h * 0.2, C.pine, { p: [w * 0.18, -h * 0.08, 0.06], s: [1.5, 1, 0.14] }, { top: C.pineLight });
      cy(k, h * 0.13, h * 0.13, 0.014, C.yellow, { p: [w * 0.25, h * 0.2, 0.062], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 10);
    } else if (kind === 1) {
      // 咖啡杯
      pb(k, w * 0.52, h * 0.06, 0.02, C.clothRed, { p: [0, -h * 0.27, 0.06] }, { top: C.coral });
      cy(k, w * 0.2, w * 0.15, 0.02, C.coral, { p: [-w * 0.04, -h * 0.06, 0.062], r: [Math.PI / 2, 0, 0] }, { top: C.white }, 12);
      dot(k, w * 0.085, C.white, { p: [w * 0.21, -h * 0.06, 0.06], s: [1, 1.1, 0.25] });
      for (const s of [-1, 1]) cy(k, 0.009, 0.009, h * 0.2, C.sky, { p: [-w * 0.04 + s * w * 0.075, h * 0.2, 0.06], r: [0, 0, s * 0.35] }, {}, 6);
      dot(k, w * 0.05, C.clothPink, { p: [w * 0.24, h * 0.25, 0.06] });
    } else {
      // 爱心挂画
      for (const s of [-1, 1]) dot(k, w * 0.16, C.coral, { p: [s * w * 0.105, h * 0.07, 0.06], s: [1, 1, 0.28] }, { top: C.pink });
      dot(k, w * 0.2, C.coral, { p: [0, -h * 0.08, 0.06], s: [1.05, 1.05, 0.22] }, { top: C.pink });
    }
  });
}

function wallClock(k: Kit, p: V3, ry: number) {
  k.group({ p, r: [0, ry, 0] }, () => {
    cy(k, 0.21, 0.21, 0.055, C.wood, { p: [0, 0, 0.03], r: [Math.PI / 2, 0, 0] }, { top: C.woodLight, ao: 0.1 }, 14);
    cy(k, 0.17, 0.17, 0.03, C.cream, { p: [0, 0, 0.06], r: [Math.PI / 2, 0, 0] }, { top: C.white }, 12);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      pb(k, 0.026, 0.026, 0.014, C.woodDark, { p: [Math.sin(a) * 0.13, Math.cos(a) * 0.13, 0.08] });
    }
    pb(k, 0.03, 0.1, 0.016, C.charcoal, { p: [-0.035, 0.035, 0.085], r: [0, 0, 0.75] }, { top: C.slate });
    pb(k, 0.024, 0.13, 0.016, C.charcoal, { p: [0.045, 0.035, 0.088], r: [0, 0, -0.6] }, { top: C.slate });
    dot(k, 0.026, C.gold, { p: [0, 0, 0.092], s: [1, 1, 0.6] }, { top: C.lemon });
  });
}

function plantTall(k: Kit, x: number, z: number, s = 1, potCol: Col = C.cream) {
  k.add(rcyl(0.17 * s, 0.125 * s, 0.32 * s, 0.04, 10), potCol, { p: [x, 0, z] }, { top: shade(potCol as number, 0.18), ao: 0.25 });
  cy(k, 0.18 * s, 0.18 * s, 0.05 * s, shade(potCol as number, -0.1), { p: [x, 0.3 * s, z] }, { top: potCol }, 10);
  cy(k, 0.075 * s, 0.075 * s, 0.02 * s, C.soilDark, { p: [x, 0.325 * s, z] }, {}, 8);
  cy(k, 0.026 * s, 0.034 * s, 0.5 * s, C.leafDark, { p: [x, 0.56 * s, z] }, { top: C.leaf }, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + 0.35;
    const len = (0.5 + (i % 2) * 0.1) * s;
    const pitch = -(0.5 + (i % 3) * 0.18);
    k.add(leafGeo(len, len * 0.48, 0.05 * s), C.leaf, { p: [x, (0.6 + (i % 2) * 0.08) * s, z], r: [pitch, Math.PI / 2 - a, 0] }, { top: C.leafLight, ao: 0.12 });
  }
  sp(k, 0.1 * s, C.leafLight, { p: [x, 0.86 * s, z], s: [1, 1.25, 1] }, { top: C.lime }, 8, 6);
}

function coatRack(k: Kit, x: number, z: number) {
  k.add(rcyl(0.2, 0.23, 0.06, 0.025, 12), C.woodDark, { p: [x, 0, z] }, { top: C.wood, ao: 0.3 });
  cy(k, 0.028, 0.038, 1.45, C.wood, { p: [x, 0.76, z] }, { top: C.woodLight, ao: 0.15 }, 8);
  sp(k, 0.06, C.woodLight, { p: [x, 1.52, z] }, { top: C.woodPale }, 8, 6);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.5;
    cy(k, 0.018, 0.022, 0.18, C.gold, { p: [x + Math.cos(a) * 0.09, 1.36, z + Math.sin(a) * 0.09], r: [0, -a, Math.PI / 2 - 0.55] }, { top: C.lemon }, 6);
  }
  // 珊瑚红小帽（挂在朝 +X/+Z 的钩上）
  cy(k, 0.15, 0.155, 0.026, C.clothRed, { p: [x + 0.2, 1.3, z + 0.11], r: [0.35, 0, 0.25] }, { top: C.coral, ao: 0.12 }, 12);
  cy(k, 0.085, 0.1, 0.1, C.clothRed, { p: [x + 0.2, 1.315, z + 0.11], r: [0.35, 0, 0.25] }, { top: C.coral, ao: 0.12 }, 10);
  // 黄色围巾（两条垂带）
  pb(k, 0.1, 0.44, 0.035, C.clothYellow, { p: [x - 0.16, 1.12, z + 0.2], r: [0.05, 0, 0.07] }, { top: C.lemon, ao: 0.16 });
  pb(k, 0.085, 0.34, 0.035, C.clothYellow, { p: [x - 0.07, 1.17, z + 0.22], r: [0.05, 0, -0.05] }, { top: C.lemon, ao: 0.16 });
  pb(k, 0.1, 0.06, 0.04, C.clothRed, { p: [x - 0.155, 1.0, z + 0.212], r: [0.05, 0, 0.07] }, { top: C.coral });
  // 绿色帆布包
  bx(k, 0.2, 0.24, 0.07, C.clothGreen, { p: [x - 0.19, 1.08, z - 0.11], r: [0, 1.0, 0] }, { top: C.leafLight, ao: 0.16 }, 0.03);
  pb(k, 0.21, 0.05, 0.08, C.cream, { p: [x - 0.19, 1.17, z - 0.11], r: [0, 1.0, 0] }, { top: C.white });
}

/** 1~2 级：后墙窗下的边柜 + 台灯 */
function consoleTable(k: Kit, cx: number, cz: number) {
  pb(k, 0.86, 0.62, 0.28, C.wood, { p: [cx, 0.43, cz] }, { top: C.woodLight, ao: 0.2 });
  pb(k, 0.98, 0.055, 0.34, C.woodLight, { p: [cx, 0.75, cz] }, { top: C.woodPale, ao: 0.1 });
  for (const s of [-1, 1]) {
    pb(k, 0.34, 0.44, 0.03, C.cream, { p: [cx + s * 0.2, 0.42, cz + 0.145] }, { top: C.white, ao: 0.1 });
    dot(k, 0.026, C.gold, { p: [cx + s * 0.07, 0.44, cz + 0.17] }, { top: C.lemon });
    cy(k, 0.03, 0.025, 0.12, C.woodDark, { p: [cx + s * 0.36, 0.06, cz + 0.09] }, { top: C.wood, ao: 0.25 }, 6);
  }
  // 台灯（发光灯罩）
  const lx = cx + 0.3, lz = cz + 0.01, ly = 0.7775;
  cy(k, 0.055, 0.07, 0.03, C.gold, { p: [lx, ly + 0.015, lz] }, { top: C.lemon, ao: 0.1 }, 8);
  cy(k, 0.018, 0.024, 0.13, C.gold, { p: [lx, ly + 0.09, lz] }, { top: C.lemon }, 6);
  k.add(lathe([[0.125, 0], [0.12, 0.012], [0.075, 0.13], [0.066, 0.135]], 10), C.lantern, { p: [lx, ly + 0.14, lz] }, { top: C.cream, glow: true });
  dot(k, 0.045, C.lantern, { p: [lx, ly + 0.2, lz] }, { top: C.lemon, glow: true });
  // 两本叠放的书 + 小杯子
  pb(k, 0.24, 0.045, 0.17, C.clothBlue, { p: [cx - 0.24, ly + 0.022, lz] }, { top: C.sky, ao: 0.15 });
  pb(k, 0.2, 0.04, 0.15, C.clothPink, { p: [cx - 0.23, ly + 0.064, lz], r: [0, 0.25, 0] }, { top: C.sakuraLight, ao: 0.15 });
  cy(k, 0.045, 0.037, 0.07, C.white, { p: [cx - 0.02, ly + 0.035, lz + 0.04] }, { top: C.cream, ao: 0.12 }, 8);
  dot(k, 0.017, C.white, { p: [cx + 0.03, ly + 0.055, lz + 0.04] });
}

function buildDecor(k: Kit, level: number) {
  // 衣帽架（右前角）
  coatRack(k, 2.96, 2.56);
  // 右后高盆栽
  plantTall(k, 3.02, -1.22, 0.92, C.brick);
  // 后墙右侧挂画（书架/盆栽上方）、左墙咖啡杯画、右墙挂钟 + 爱心画
  picture(k, [2.72, 2.08, -2.995], 0, 0.56, 0.44, 0);
  picture(k, [-3.495, 1.68, 0.5], Math.PI / 2, 0.5, 0.62, 1);
  wallClock(k, [3.495, 2.06, -1.66], -Math.PI / 2);
  picture(k, [3.495, 1.3, -1.68], -Math.PI / 2, 0.34, 0.34, 2);
  // 1~2 级：后墙右区是边柜 + 台灯；1 级另有高盆栽（2 级起换成书架）
  if (level < 3) consoleTable(k, 1.55, -2.82);
  if (level < 2) plantTall(k, 2.7, -2.48, 1.02, C.cream);
  // 吊灯：吧台 3 盏 + 两桌各 1 盏
  pendant(k, -2.7, -1.65, C.clothRed, C.coral);
  pendant(k, -1.7, -1.65, C.cream, C.white);
  pendant(k, -0.7, -1.65, C.roofTeal, shade(C.roofTeal, 0.28));
  pendant(k, TABLE[0][0], -0.1, C.clothYellow, C.lemon);
  pendant(k, TABLE[1][0], -0.1, C.clothRed, C.coral);
}

// ================================================================ 静态场景：2 级（沙发卡座 + 书架 + 更多吊灯）
function buildLounge(k: Kit) {
  const sx = -3.08, sz = 1.56;
  // 小地毯（黄 + 奶油 + 青绿细线）
  pb(k, 1.56, 0.02, 1.66, C.clothYellow, { p: [-2.2, 0.01, 1.58] }, { top: C.lemon, ao: 0.08 });
  pb(k, 1.3, 0.022, 1.4, C.cream, { p: [-2.2, 0.012, 1.58] }, { top: C.white });
  for (const s of [-1, 1]) pb(k, 1.16, 0.008, 0.035, C.roofTeal, { p: [-2.2, 0.026, 1.58 + s * 0.38] }, { top: shade(C.roofTeal, 0.25) });
  // 沙发：木底座 + 短脚 + 座垫 ×2 + 靠背 + 靠垫 + 扶手 + 抱枕
  pb(k, 0.66, 0.2, 1.4, C.woodDark, { p: [sx, 0.14, sz] }, { top: C.wood, ao: 0.25 });
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) cy(k, 0.036, 0.03, 0.08, C.woodDark, { p: [sx + dx * 0.26, 0.04, sz + dz * 0.6] }, { top: C.wood }, 6);
  for (const dz of [-0.34, 0.34]) {
    bx(k, 0.56, 0.2, 0.65, C.clothRed, { p: [sx + 0.03, 0.35, sz + dz] }, { top: C.coral, ao: 0.15 }, 0.07);
    bx(k, 0.13, 0.44, 0.62, C.clothRed, { p: [-3.25, 0.67, sz + dz], r: [0, 0, -0.1] }, { top: C.coral, ao: 0.1 }, 0.055);
  }
  bx(k, 0.16, 0.66, 1.42, C.clothRed, { p: [-3.36, 0.7, sz], r: [0, 0, -0.07] }, { top: C.coral, ao: 0.15 }, 0.06);
  for (const e of [-1, 1]) pb(k, 0.66, 0.42, 0.14, C.clothRed, { p: [sx, 0.45, sz + e * 0.73] }, { top: C.coral, ao: 0.12 });
  pb(k, 0.13, 0.3, 0.3, C.clothYellow, { p: [-3.12, 0.62, sz - 0.18], r: [0.15, 0, -0.4] }, { top: C.lemon, ao: 0.12 });
  pb(k, 0.13, 0.28, 0.28, C.roofTeal, { p: [-3.12, 0.61, sz + 0.2], r: [-0.12, 0, -0.38] }, { top: shade(C.roofTeal, 0.26), ao: 0.12 });
  // 矮茶几
  const tx = -2.22, tz = 1.58;
  pb(k, 0.62, 0.055, 0.5, C.woodLight, { p: [tx, 0.41, tz] }, { top: C.woodPale, ao: 0.1 });
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) pb(k, 0.05, 0.4, 0.05, C.wood, { p: [tx + dx * 0.24, 0.2, tz + dz * 0.18] }, { top: C.woodLight, ao: 0.2 });
  pb(k, 0.5, 0.03, 0.38, C.wood, { p: [tx, 0.15, tz] }, { top: C.woodLight, ao: 0.1 });
  // 茶几上：两杯咖啡 + 小蛋糕 + 杂志
  for (const dz of [-0.11, 0.1]) {
    cy(k, 0.045, 0.036, 0.065, C.white, { p: [tx - 0.12 + dz * 0.5, 0.47, tz + dz] }, { top: C.cream, ao: 0.12 }, 8);
    cy(k, 0.038, 0.038, 0.008, C.trunkDark, { p: [tx - 0.12 + dz * 0.5, 0.5, tz + dz] }, { top: C.wood }, 8);
  }
  pb(k, 0.2, 0.03, 0.26, C.clothBlue, { p: [tx + 0.14, 0.447, tz - 0.02], r: [0, 0.2, 0] }, { top: C.sky, ao: 0.12 });
  cy(k, 0.052, 0.052, 0.03, C.woodLight, { p: [tx + 0.13, 0.475, tz + 0.08] }, { top: C.woodPale }, 8);
  sp(k, 0.048, C.clothPink, { p: [tx + 0.13, 0.515, tz + 0.08], s: [1, 0.8, 1] }, { top: C.white }, 6, 5);
  dot(k, 0.017, C.red, { p: [tx + 0.13, 0.555, tz + 0.08] });

  // 书架（靠后墙右侧，x 2.2..3.24）
  const cx = 2.72, cz = -2.80;
  pb(k, 1.06, 0.12, 0.34, C.woodDark, { p: [cx, 0.06, cz] }, { top: C.wood, ao: 0.28 });
  for (const s of [-1, 1]) pb(k, 0.06, 1.4, 0.32, C.wood, { p: [cx + s * 0.49, 0.82, cz] }, { top: C.woodLight, ao: 0.14 });
  pb(k, 1.0, 1.36, 0.03, C.woodPale, { p: [cx, 0.82, cz - 0.155] }, { top: C.woodWhite, ao: 0.1 });
  for (const sy of [0.44, 0.8, 1.16]) pb(k, 0.98, 0.045, 0.28, C.wood, { p: [cx, sy, cz] }, { top: C.woodLight, ao: 0.08 });
  pb(k, 1.12, 0.07, 0.36, C.wood, { p: [cx, 1.555, cz] }, { top: C.woodLight, ao: 0.1 });
  // 彩色书（3 层，每层 7 本，个别斜放）
  const bookCols: Col[] = [C.clothRed, C.clothBlue, C.clothYellow, C.leaf, C.purple, C.orange, C.cyan, C.coral, C.violet, C.clothGreen, C.roofRed, C.blue, C.pink, C.clothPurple, C.clothPink, C.gold];
  const shelfY = [0.4625, 0.8225, 1.1825];
  for (let s = 0; s < 3; s++) {
    let x = cx - 0.43 + (s % 2) * 0.035;
    for (let b = 0; b < 7; b++) {
      const w = 0.056 + ((b * 7 + s * 3) % 4) * 0.011;
      const h = 0.2 + ((b * 5 + s * 2) % 4) * 0.022;
      const tilt = b === 5 ? (s % 2 ? 0.15 : -0.13) : 0;
      const c = bookCols[(b * 3 + s * 5) % bookCols.length];
      pb(k, w, h, 0.2, c, { p: [x + w / 2, shelfY[s] + h / 2, cz], r: [0, 0, tilt] }, { top: shade(c as number, 0.16), ao: 0.15, jit: 0.05 });
      x += w + 0.013;
    }
  }
  // 书架上的小物：小盆栽、横放的两本书、相框
  cy(k, 0.055, 0.042, 0.08, C.coral, { p: [cx + 0.3, 0.8225 + 0.04, cz + 0.02] }, { top: C.clothPink, ao: 0.15 }, 8);
  sp(k, 0.065, C.leaf, { p: [cx + 0.3, 0.925, cz + 0.02], s: [1, 0.9, 1] }, { top: C.leafLight }, 6, 5);
  dot(k, 0.024, C.yellow, { p: [cx + 0.32, 0.975, cz + 0.04] }, { top: C.cream });
  pb(k, 0.22, 0.04, 0.16, C.clothGreen, { p: [cx + 0.33, 0.485, cz + 0.01] }, { top: C.leafLight });
  pb(k, 0.2, 0.035, 0.15, C.clothPink, { p: [cx + 0.32, 0.523, cz + 0.01] }, { top: C.sakuraLight });
  pb(k, 0.22, 0.26, 0.035, C.woodLight, { p: [cx + 0.36, 1.34, cz], r: [-0.12, 0, 0] }, { top: C.woodPale });
  pb(k, 0.16, 0.2, 0.02, C.wallBlue, { p: [cx + 0.36, 1.34, cz + 0.022], r: [-0.12, 0, 0] });
  // 书架顶：小垂藤盆栽
  cy(k, 0.07, 0.055, 0.1, C.cream, { p: [cx - 0.25, 1.59 + 0.05, cz] }, { top: C.white, ao: 0.15 }, 8);
  sp(k, 0.075, C.leaf, { p: [cx - 0.25, 1.72, cz], s: [1.2, 0.8, 1] }, { top: C.leafLight }, 6, 5);
  for (let i = 0; i < 2; i++) dot(k, 0.046, C.leaf, { p: [cx - 0.37 - i * 0.03, 1.66 - i * 0.07, cz + 0.08] }, { top: C.leafLight });

  // 2 级新增 2 盏吊灯：沙发角 + 右前区
  pendant(k, -2.2, 1.15, C.roofTeal, shade(C.roofTeal, 0.3));
  pendant(k, 2.35, 1.15, C.clothYellow, C.lemon);
}

// ================================================================ 静态场景：3 级（钢琴、第二个甜点柜、串灯、花园门）
function uprightPiano(k: Kit, cx: number, cz: number) {
  const body = C.trunk, light = C.wood, dark = C.trunkDark;
  // 小圆毯
  cy(k, 0.68, 0.68, 0.02, C.clothBlue, { p: [cx, 0.01, cz + 0.04] }, { top: C.sky, ao: 0.1 }, 14);
  cy(k, 0.54, 0.54, 0.012, C.cream, { p: [cx, 0.022, cz + 0.04] }, { top: C.white }, 12);
  // 下琴身 + 前面板线脚
  bx(k, 1.14, 0.81, 0.34, body, { p: [cx, 0.455, cz] }, { top: light, ao: 0.2 }, 0.045);
  pb(k, 0.9, 0.52, 0.03, shade(C.trunk, 0.08), { p: [cx, 0.47, cz + 0.17] }, { top: light, ao: 0.1 });
  pb(k, 0.78, 0.4, 0.02, body, { p: [cx, 0.47, cz + 0.185] }, { top: shade(C.trunk, 0.14) });
  // 前脚 + 小铜轮
  for (const s of [-1, 1]) {
    pb(k, 0.08, 0.16, 0.08, dark, { p: [cx + s * 0.5, 0.08, cz + 0.13] }, { top: body, ao: 0.25 });
    dot(k, 0.04, C.gold, { p: [cx + s * 0.5, 0.03, cz + 0.17] }, { top: C.lemon });
  }
  // 键盘托架
  pb(k, 1.2, 0.07, 0.3, shade(C.trunk, -0.06), { p: [cx, 0.83, cz + 0.29] }, { top: body, ao: 0.15 });
  // 白键（14 键各自分开，缝隙露出深色托架）+ 黑键（每八度 2+3 分组）
  const sp1 = 1.04 / 14;
  for (let i = 0; i < 14; i++) pb(k, sp1 - 0.008, 0.032, 0.17, C.white, { p: [cx - 0.52 + (i + 0.5) * sp1, 0.881, cz + 0.3] }, { top: C.cream, ao: 0.06 });
  const bpos = [0, 1, 3, 4, 5];
  for (let o = 0; o < 2; o++) for (const b of bpos) {
    pb(k, 0.036, 0.036, 0.1, C.charcoal, { p: [cx - 0.52 + (o * 7 + b + 1) * sp1, 0.912, cz + 0.265] }, { top: C.black });
  }
  // 琴键后立板 + 上琴身 + 顶盖
  pb(k, 1.14, 0.09, 0.07, shade(C.trunk, -0.08), { p: [cx, 0.915, cz + 0.165] }, { top: body });
  bx(k, 1.12, 0.36, 0.28, body, { p: [cx, 1.12, cz - 0.02] }, { top: light, ao: 0.15 }, 0.045);
  pb(k, 1.18, 0.06, 0.4, body, { p: [cx, 1.33, cz - 0.02] }, { top: light, ao: 0.1 });
  // 谱架 + 摊开的乐谱
  pb(k, 0.58, 0.28, 0.03, shade(C.trunk, -0.1), { p: [cx, 1.14, cz + 0.14], r: [-0.2, 0, 0] }, { top: body });
  for (const s of [-1, 1]) {
    pb(k, 0.22, 0.24, 0.014, C.white, { p: [cx + s * 0.115, 1.15, cz + 0.162], r: [-0.2, 0, 0] }, { top: C.cream });
    dot(k, 0.016, C.charcoal, { p: [cx + s * 0.115 - 0.03, 1.18, cz + 0.172] });
    dot(k, 0.016, C.charcoal, { p: [cx + s * 0.115 + 0.04, 1.13, cz + 0.162] });
  }
  // 顶盖两端的烛台（烛火发光）
  for (const s of [-1, 1]) {
    const lx = cx + s * 0.47;
    cy(k, 0.045, 0.058, 0.025, C.gold, { p: [lx, 1.372, cz + 0.06] }, { top: C.lemon }, 8);
    cy(k, 0.02, 0.023, 0.1, C.candle, { p: [lx, 1.435, cz + 0.06] }, { top: C.cream }, 8);
    sp(k, 0.028, C.flame, { p: [lx, 1.51, cz + 0.06], s: [1, 1.5, 1] }, { top: C.lemon, glow: true }, 6, 5);
  }
  // 琴凳（红色软垫）
  const stz = cz + 0.56;
  cy(k, 0.17, 0.15, 0.07, C.clothRed, { p: [cx, 0.385, stz] }, { top: C.coral, ao: 0.15 }, 12);
  cy(k, 0.09, 0.11, 0.33, C.wood, { p: [cx, 0.185, stz] }, { top: C.woodLight, ao: 0.2 }, 8);
  cy(k, 0.15, 0.17, 0.04, C.woodDark, { p: [cx, 0.02, stz] }, { top: C.wood, ao: 0.25 }, 10);
}

function stringLights(k: Kit, a: V3, b: V3, sag: number, bulbs: number) {
  const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2];
  k.add(tube([a, mid, b], 0.012, 5, 3), C.charcoal, {}, {});
  const cols: Col[] = [C.lantern, C.flame, C.clothPink, C.lemon];
  for (let i = 0; i < bulbs; i++) {
    const u = (i + 0.5) / bulbs;
    const x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u;
    const y = a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u);
    cy(k, 0.013, 0.016, 0.03, C.iron, { p: [x, y - 0.018, z] }, {}, 6);
    dot(k, 0.04, cols[i % cols.length], { p: [x, y - 0.06, z] }, { top: C.lemon, glow: true });
  }
}

/** 花园门（后墙，拱形青绿门）：木框 + 圆拱门楣 + 玻璃窗格（动态天色） + 条纹小遮阳篷 + 门垫 */
function gardenDoor(k: Kit, panes: Pane[], cx: number) {
  const w = 0.9, h1 = 1.5, z = -2.95;            // 门扇直边高 h1，半圆拱半径 0.45 → 门高 1.95
  // 门框：拱形门楣（大圆片）+ 两侧门柱 + 门槛
  cy(k, 0.52, 0.52, 0.09, C.woodWhite, { p: [cx, h1, z - 0.01], r: [Math.PI / 2, 0, 0] }, { top: C.white, ao: 0.08 }, 12);
  for (const s of [-1, 1]) pb(k, 0.09, h1 + 0.02, 0.1, C.woodWhite, { p: [cx + s * 0.485, h1 / 2, z - 0.015] }, { top: C.white, ao: 0.12 });
  pb(k, 1.16, 0.05, 0.24, C.stoneLight, { p: [cx, 0.025, z + 0.08] }, { top: C.white, ao: 0.15 });
  // 门扇：矩形门板 + 圆拱顶
  pb(k, w, h1 + 0.02, 0.07, C.doorTeal, { p: [cx, h1 / 2 - 0.01, z + 0.035] }, { top: shade(C.doorTeal, 0.1), ao: 0.2 });
  cy(k, 0.45, 0.45, 0.07, shade(C.doorTeal, 0.1), { p: [cx, h1, z + 0.035], r: [Math.PI / 2, 0, 0] }, {}, 12);
  // 门扇下半部嵌板
  pb(k, 0.54, 0.56, 0.025, shade(C.doorTeal, -0.1), { p: [cx, 0.5, z + 0.08] }, { top: C.doorTeal, ao: 0.12 });
  pb(k, 0.42, 0.44, 0.02, C.doorTeal, { p: [cx, 0.5, z + 0.092] }, { top: shade(C.doorTeal, 0.2) });
  // 玻璃窗格（动态天色）
  panes.push({ w: 0.6, h: 0.88, p: [cx, 1.31, z + 0.068], r: [0, 0, 0] });
  // 窗格木条 + 十字窗棂
  for (const s of [-1, 1]) pb(k, 0.055, 0.96, 0.05, C.woodWhite, { p: [cx + s * 0.322, 1.3, z + 0.092] }, { top: C.white });
  pb(k, 0.7, 0.055, 0.05, C.woodWhite, { p: [cx, 1.755, z + 0.092] }, { top: C.white });
  pb(k, 0.7, 0.06, 0.05, C.woodWhite, { p: [cx, 0.85, z + 0.092] }, { top: C.white });
  pb(k, 0.045, 0.88, 0.045, C.woodWhite, { p: [cx, 1.3, z + 0.115] }, { top: C.white });
  pb(k, 0.6, 0.042, 0.045, C.woodWhite, { p: [cx, 1.3, z + 0.115] }, { top: C.white });
  // 门把手（金色圆球 + 圆底板）
  cy(k, 0.052, 0.052, 0.02, C.gold, { p: [cx + 0.33, 0.86, z + 0.08], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 10);
  dot(k, 0.046, C.gold, { p: [cx + 0.33, 0.86, z + 0.115] }, { top: C.lemon });
  // 门楣条纹遮阳篷 + 门垫
  awningZ(k, cx, 2.22, -2.995, 1.24, 5, 0.28);
  pb(k, 0.74, 0.024, 0.36, C.clothRed, { p: [cx, 0.012, -2.6] }, { top: C.coral, ao: 0.1 });
  pb(k, 0.6, 0.026, 0.22, C.cream, { p: [cx, 0.014, -2.6] }, { top: C.white });
}

function buildStage(k: Kit, kg: Kit, panes: Pane[]) {
  // ---- 钢琴（前区中央，琴键朝镜头）
  uprightPiano(k, 0.35, 2.22);

  // ---- 花园门（后墙，x≈1.55；1~2 级此处是窗）
  gardenDoor(k, panes, 1.55);

  // ---- 第二个甜点柜（后墙前，x 0.16..1.0；落地柜 + 玻璃罩）
  const cx = 0.58, cz = -2.74;
  pb(k, 0.86, 0.1, 0.44, C.woodDark, { p: [cx, 0.05, cz] }, { top: C.wood, ao: 0.28 });
  bx(k, 0.82, 0.66, 0.42, C.wood, { p: [cx, 0.43, cz] }, { top: C.woodLight, ao: 0.15 }, 0.035);
  bx(k, 0.9, 0.06, 0.48, C.woodPale, { p: [cx, 0.79, cz] }, { top: C.woodWhite, ao: 0.1 }, 0.025);
  pb(k, 0.84, 0.05, 0.03, C.roofTeal, { p: [cx, 0.725, cz + 0.215] }, { top: shade(C.roofTeal, 0.22) });
  for (const s of [-1, 1]) {
    pb(k, 0.33, 0.46, 0.03, C.cream, { p: [cx + s * 0.19, 0.42, cz + 0.215] }, { top: C.white, ao: 0.1 });
    dot(k, 0.028, C.gold, { p: [cx + s * 0.06, 0.44, cz + 0.24] }, { top: C.lemon });
  }
  const tops = glassCase(k, kg, cx, 0.82, cz, 0.78, 0.44, 0.42, 2);
  cakeRound(k, cx - 0.22, tops[0], cz + 0.01, 0.082, 0.085, C.clothPink, C.white, C.red);
  tart(k, cx, tops[0], cz + 0.01, 0.07);
  cakeRound(k, cx + 0.22, tops[0], cz + 0.01, 0.082, 0.085, C.woodDark, C.cream, C.orange);
  cupcake(k, cx - 0.26, tops[1], cz + 0.01, C.clothYellow, C.clothPink, 0.036);
  cupcake(k, cx - 0.09, tops[1], cz + 0.01, C.clothBlue, C.cream, 0.036);
  cupcake(k, cx + 0.09, tops[1], cz + 0.01, C.clothPink, C.lemon, 0.036);
  cupcake(k, cx + 0.26, tops[1], cz + 0.01, C.clothGreen, C.clothPink, 0.036);
  // 柜顶：高脚小蛋糕架 + 小盆栽
  const ty = 0.82 + 0.05 + 0.44 + 0.05;
  cy(k, 0.035, 0.06, 0.05, C.white, { p: [cx - 0.08, ty + 0.025, cz] }, { top: C.cream, ao: 0.1 }, 8);
  cy(k, 0.16, 0.14, 0.02, C.white, { p: [cx - 0.08, ty + 0.06, cz] }, { top: C.cream, ao: 0.08 }, 12);
  cakeRound(k, cx - 0.08, ty + 0.08, cz, 0.1, 0.09, C.clothPink, C.white, C.red);
  cy(k, 0.055, 0.042, 0.075, C.cream, { p: [cx + 0.27, ty + 0.038, cz] }, { top: C.white, ao: 0.15 }, 8);
  sp(k, 0.062, C.leaf, { p: [cx + 0.27, ty + 0.1, cz], s: [1, 0.9, 1] }, { top: C.leafLight }, 6, 5);
  dot(k, 0.024, C.clothPink, { p: [cx + 0.29, ty + 0.145, cz + 0.02] }, { top: C.sakuraLight });

  // ---- 串灯（沿后墙右段与两侧墙上缘垂挂，暖色小灯泡夜间发光）
  stringLights(k, [1.06, 2.52, -2.86], [2.2, 2.52, -2.86], 0.14, 3);
  stringLights(k, [2.2, 2.52, -2.86], [3.42, 2.52, -2.86], 0.14, 3);
  stringLights(k, [3.32, 2.5, -2.7], [3.32, 2.5, -1.0], 0.18, 4);
  stringLights(k, [3.32, 2.5, 1.08], [3.32, 2.5, 2.7], 0.15, 3);
  stringLights(k, [-3.32, 2.5, -0.08], [-3.32, 2.5, 1.38], 0.17, 3);
  stringLights(k, [-3.32, 2.5, 1.38], [-3.32, 2.5, 2.78], 0.13, 3);
}

// ================================================================ 动态部件：天色窗格
function buildSky(panes: Pane[], night: number): ItemGeo {
  const k = new Kit(909);
  const n = Math.max(0, Math.min(1, night));
  const nTop = shade(C.roofBlue, -0.52).lerp(shade(C.violet, -0.42), 0.5);
  const dayTop = new THREE.Color(C.sky), dayBot = shade(C.glass, 0.55);
  const nBot = new THREE.Color(C.coral);
  const top = dayTop.clone().lerp(nTop, n);
  const bot = dayBot.clone().lerp(nBot, n);
  const sun = new THREE.Color(C.lemon).lerp(new THREE.Color(C.white), n);
  const cloud = new THREE.Color(C.white).lerp(new THREE.Color(C.clothPink), n * 0.6);
  const ground = new THREE.Color(C.grass).lerp(shade(C.pineDark, -0.45), n);
  const groundTop = new THREE.Color(C.grassLight).lerp(shade(C.pineDark, -0.36), n);
  const hill = new THREE.Color(C.leaf).lerp(shade(C.violet, -0.45), n);
  const hillTop = new THREE.Color(C.leafLight).lerp(shade(C.rose, -0.28), n);
  const treeC = new THREE.Color(C.leaf).lerp(shade(C.pineDark, -0.56), n);
  const starCol = top.clone().lerp(new THREE.Color(C.white), n);
  panes.forEach((pn) => {
    k.group({ p: pn.p, r: pn.r }, () => {
      const w = pn.w, h = pn.h, m = Math.min(w, h);
      // 天空渐变
      pb(k, w, h, 0.016, bot, { p: [0, 0, 0] }, { top, glow: true });
      // 太阳 / 月亮
      const sr = m * 0.13;
      cy(k, sr, sr, 0.02, sun, { p: [w * 0.24, h * 0.2, 0.02], r: [Math.PI / 2, 0, 0] }, { top: C.white, glow: true }, 8);
      // 星星（白天与天空同色，几乎隐形）
      const st: Array<[number, number]> = [[-0.32, 0.34], [-0.13, 0.4], [0.06, 0.3], [-0.24, 0.18]];
      for (const [sx, sy] of st) k.add(sph(0.016, 5, 4), starCol, { p: [sx * w, sy * h, 0.026] }, { glow: true });
      // 云朵（两团）
      k.add(sph(1, 6, 4), cloud, { p: [-w * 0.2, h * 0.12, 0.026], s: [w * 0.1, h * 0.05, 0.012] }, { glow: true });
      k.add(sph(1, 6, 4), cloud, { p: [-w * 0.09, h * 0.155, 0.024], s: [w * 0.07, h * 0.04, 0.012] }, { glow: true });
      // 草地色带 + 两座圆丘（下半被色带遮住）+ 小树
      const bandH = h * 0.17;
      pb(k, w, bandH, 0.02, ground, { p: [0, -h / 2 + bandH / 2, 0.034] }, { top: groundTop, glow: true });
      const gy = -h / 2 + bandH - 0.012;
      cy(k, m * 0.3, m * 0.3, 0.02, hill, { p: [-w * 0.24, gy, 0.024], r: [Math.PI / 2, 0, 0] }, { top: hillTop, glow: true }, 12);
      cy(k, m * 0.21, m * 0.21, 0.02, hill, { p: [w * 0.14, gy, 0.03], r: [Math.PI / 2, 0, 0] }, { top: hillTop, glow: true }, 10);
      const tr = m * 0.16, tx = w * 0.27;
      cy(k, 0.012, 0.017, tr * 0.75, shade(C.trunk, -0.3), { p: [tx, -h / 2 + bandH + tr * 0.25, 0.046] }, { glow: true }, 6);
      k.add(sph(tr * 0.62, 6, 4), treeC, { p: [tx, -h / 2 + bandH + tr * 0.95, 0.048], s: [1, 1.2, 0.2] }, { top: hillTop, glow: true });
    });
  });
  return k.build();
}

// ================================================================ 动态部件：小费罐金币
const TIP_STEPS = 10;
const TIP_COUNTS = [0, 2, 5, 8, 11, 14, 16, 18, 20, 22, 24];
function buildCoins(idx: number): ItemGeo {
  const k = new Kit(77);
  if (idx <= 0) return k.build();
  const n = TIP_COUNTS[Math.min(idx, TIP_COUNTS.length - 1)];
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(i / 4), slot = i % 4;
    const a = slot * 1.5708 + layer * 0.62 + (k.rnd() - 0.5) * 0.55;
    const rad = 0.036 + (k.rnd() - 0.5) * 0.012;
    const x = JAR[0] + Math.cos(a) * rad, z = JAR[1] + Math.sin(a) * rad;
    const y = BAR_Y + 0.03 + 0.012 + layer * 0.019 + (k.rnd() - 0.5) * 0.004;
    cy(k, 0.031, 0.031, 0.013, C.gold, { p: [x, y, z], r: [(k.rnd() - 0.5) * 0.3, a, (k.rnd() - 0.5) * 0.3] }, { top: C.lemon, ao: 0.1, jit: 0.06 }, 8);
  }
  return k.build();
}

// ================================================================ 动态部件：咖啡机
function buildMachine(): ItemGeo {
  const k = new Kit(63);
  // 滴水盘 + 机身
  pb(k, 0.46, 0.035, 0.22, C.ironLight, { p: [0, 0.018, 0.03] }, { top: C.silver, ao: 0.15 });
  bx(k, 0.5, 0.34, 0.22, C.clothRed, { p: [0, 0.24, -0.02] }, { top: C.coral, ao: 0.18 }, 0.045);
  bx(k, 0.53, 0.05, 0.25, C.cream, { p: [0, 0.435, -0.02] }, { top: C.white, ao: 0.1 }, 0.025);
  pb(k, 0.512, 0.02, 0.232, C.gold, { p: [0, 0.402, -0.02] }, { top: C.lemon });
  // 顶部倒扣的小杯 ×3
  for (const x of [-0.13, 0, 0.13]) cy(k, 0.026, 0.033, 0.045, C.white, { p: [x, 0.482, -0.03] }, { top: C.cream, ao: 0.1 }, 8);
  // 正面奶油面板 + 两个压力表 + 指示灯
  pb(k, 0.36, 0.14, 0.03, C.cream, { p: [0, 0.35, 0.085] }, { top: C.white, ao: 0.1 });
  for (const s of [-1, 1]) {
    cy(k, 0.032, 0.032, 0.016, C.gold, { p: [s * 0.085, 0.35, 0.102], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 10);
    cy(k, 0.021, 0.021, 0.014, C.white, { p: [s * 0.085, 0.35, 0.108], r: [Math.PI / 2, 0, 0] }, {}, 8);
    pb(k, 0.007, 0.022, 0.008, C.charcoal, { p: [s * 0.085 + 0.006, 0.356, 0.118], r: [0, 0, -0.6] });
  }
  dot(k, 0.015, C.flame, { p: [0.14, 0.35, 0.1] }, { top: C.lemon, glow: true });
  // 冲煮头 + 手柄 + 接粉杯
  pb(k, 0.11, 0.09, 0.1, C.silver, { p: [-0.06, 0.19, 0.08] }, { top: C.white, ao: 0.15 });
  cy(k, 0.02, 0.022, 0.14, C.woodDark, { p: [-0.06, 0.155, 0.18], r: [Math.PI / 2, 0, 0] }, { top: C.wood }, 8);
  cy(k, 0.014, 0.018, 0.04, C.gold, { p: [-0.06, 0.132, 0.115] }, { top: C.lemon }, 6);
  cy(k, 0.042, 0.033, 0.06, C.white, { p: [-0.06, 0.068, 0.06] }, { top: C.cream, ao: 0.14 }, 10);
  dot(k, 0.016, C.white, { p: [-0.012, 0.075, 0.06] });
  // 右侧蒸汽棒 + 旋钮
  k.add(tube([[0.17, 0.3, 0.06], [0.21, 0.22, 0.13], [0.2, 0.11, 0.17]], 0.013, 5, 3), C.gold, {}, { top: C.lemon });
  cy(k, 0.026, 0.03, 0.03, C.gold, { p: [0.17, 0.31, 0.065], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 8);
  // 侧面装饰条
  for (const s of [-1, 1]) pb(k, 0.02, 0.2, 0.14, shade(C.clothRed, -0.12), { p: [s * 0.252, 0.25, -0.02] }, { top: C.clothRed });
  return k.build();
}

// ================================================================ 动态部件：桌上的餐点（咖啡杯 + 小蛋糕）
function buildMeals(n: number): ItemGeo {
  const k = new Kit(31);
  for (let i = 0; i < n && i < MEAL_SLOTS.length; i++) {
    const [x, z] = MEAL_SLOTS[i];
    const y = TABLE_Y;
    // 餐盘
    k.add(disc(0.112, 0.018, 0.008, 12), C.white, { p: [x, y, z] }, { top: C.cream, ao: 0.14 });
    // 杯碟 + 咖啡杯 + 咖啡液面 + 杯耳
    const cx = x - 0.038, cz = z + 0.03;
    cy(k, 0.06, 0.052, 0.014, C.white, { p: [cx, y + 0.022, cz] }, { top: C.cream, ao: 0.1 }, 10);
    cy(k, 0.047, 0.035, 0.072, C.white, { p: [cx, y + 0.062, cz] }, { top: C.cream, ao: 0.12 }, 10);
    cy(k, 0.041, 0.041, 0.008, C.trunkDark, { p: [cx, y + 0.096, cz] }, { top: C.wood }, 8);
    k.add(tor(0.022, 0.008, 5, 7, Math.PI * 1.35), C.white, { p: [cx + 0.044, y + 0.066, cz], r: [0, 0, -0.7] }, {});
    // 小蛋糕（4 种款式轮换）
    const kx = x + 0.046, kz = z - 0.024, ky = y + 0.016;
    const type = i % 4;
    if (type === 0) {
      k.add(rcyl(0.05, 0.052, 0.06, 0.015, 10), C.clothPink, { p: [kx, ky, kz] }, { top: C.white, ao: 0.12 });
      dot(k, 0.015, C.red, { p: [kx, ky + 0.068, kz] }, { top: C.coral });
      dot(k, 0.013, C.red, { p: [kx + 0.027, ky + 0.062, kz + 0.01] }, { top: C.coral });
    } else if (type === 1) {
      cy(k, 0.036, 0.03, 0.042, C.woodLight, { p: [kx, ky + 0.021, kz] }, { top: C.woodPale, ao: 0.15 }, 8);
      sp(k, 0.042, C.woodDark, { p: [kx, ky + 0.062, kz], s: [1, 0.8, 1] }, { top: C.wood }, 6, 5);
      dot(k, 0.016, C.red, { p: [kx, ky + 0.098, kz] }, { top: C.coral });
    } else if (type === 2) {
      k.add(rcyl(0.055, 0.06, 0.032, 0.012, 10), C.woodLight, { p: [kx, ky, kz] }, { top: C.woodPale, ao: 0.15 });
      const cs: Col[] = [C.red, C.orange, C.leafLight, C.yellow];
      for (let j = 0; j < 4; j++) { const a = j * 1.57 + 0.4; dot(k, 0.018, cs[j], { p: [kx + Math.cos(a) * 0.03, ky + 0.044, kz + Math.sin(a) * 0.03] }, { top: C.cream }); }
    } else {
      k.add(rcyl(0.045, 0.045, 0.068, 0.016, 10), C.clothGreen, { p: [kx, ky, kz] }, { top: C.lime, ao: 0.12 });
      cy(k, 0.036, 0.036, 0.012, C.cream, { p: [kx, ky + 0.068, kz] }, { top: C.white }, 8);
      dot(k, 0.016, C.clothPink, { p: [kx, ky + 0.086, kz] }, { top: C.white });
    }
  }
  return k.build();
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry) m.geometry.dispose();
  });
}

// ================================================================ 房间工厂
export default function create(): CafeRoom {
  const group = new THREE.Group();
  const staticRoot = new THREE.Group();
  group.add(staticRoot);

  const BREW_DUR = 3.0;
  const steamMat = new THREE.MeshLambertMaterial({ color: 0xfffaf0, transparent: true, opacity: 0.72, depthWrite: false });
  const puffGeo = sph(1, 6, 4);

  // 暖色点光源（夜晚增强）
  const lamp = new THREE.PointLight(0xffc98a, 0, 16, 1.7);
  lamp.position.set(0, 2.3, -0.5);
  group.add(lamp);

  // ---- 天色窗格（动态网格）
  const skyMesh = new THREE.Mesh(new THREE.BufferGeometry(), glowMat);
  group.add(skyMesh);
  let panes: Pane[] = [];
  let skyKey = '';

  // ---- 咖啡机（含蒸汽团）
  const machineGeo = buildMachine();
  const machineRoot = new THREE.Group();
  machineRoot.position.set(MACHINE[0], BAR_Y, MACHINE[1]);
  machineRoot.add(makeItemMesh(machineGeo));
  const brewPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(puffGeo, steamMat);
    m.visible = false;
    m.renderOrder = 3;
    machineRoot.add(m);
    brewPuffs.push(m);
  }
  group.add(machineRoot);

  // ---- 小费罐金币（动态网格）
  let coinsIdx = -1;
  let coinsMesh: THREE.Mesh | null = null;

  // ---- 餐点 + 热气
  let servedN = -1;
  let mealMesh: THREE.Mesh | null = null;
  const wisps: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(puffGeo, steamMat);
    m.visible = false;
    m.renderOrder = 3;
    group.add(m);
    wisps.push(m);
  }

  let level = 0;
  let nightNow = 0;
  let brewT = 0;

  // ---------------- 静态场景（按等级重建）
  function rebuildStatic() {
    disposeTree(staticRoot);
    staticRoot.clear();
    panes = [];
    const k = new Kit(101 + level * 17);
    const kg = new Kit(55 + level);
    buildShell(k, level, panes);
    buildBar(k, kg);
    buildSeating(k);
    buildDecor(k, level);
    if (level >= 2) buildLounge(k);
    if (level >= 3) buildStage(k, kg, panes);
    const ig = k.build();
    staticRoot.add(makeItemMesh(ig));
    const gg = kg.build();
    if (gg.main.attributes.position) {
      const glass = new THREE.Mesh(gg.main, glassMat);
      glass.castShadow = false;
      glass.receiveShadow = false;
      glass.renderOrder = 2;
      staticRoot.add(glass);
    } else gg.main.dispose();
    if (gg.glow) gg.glow.dispose();
    skyKey = '';
    refreshSky(nightNow, true);
  }

  // ---------------- 窗外天色（按夜晚程度分档重建并释放旧几何体）
  function refreshSky(n: number, force = false) {
    const q = Math.round(Math.max(0, Math.min(1, n)) * 20);
    const key = level + ':' + q;
    if (!force && key === skyKey) return;
    skyKey = key;
    const geo = buildSky(panes, q / 20);
    const old = skyMesh.geometry;
    skyMesh.geometry = geo.glow ?? geo.main;
    old.dispose();
    if (geo.glow) geo.main.dispose();
  }

  // ---------------- 接口实现
  function setLevel(lv: number) {
    const v = Math.max(1, Math.min(3, Math.round(lv || 1)));
    if (v === level) return;
    level = v;
    rebuildStatic();
  }

  function brew() {
    brewT = BREW_DUR;
    machineRoot.position.set(MACHINE[0], BAR_Y, MACHINE[1]);
  }

  function endBrew() {
    machineRoot.position.set(MACHINE[0], BAR_Y, MACHINE[1]);
    machineRoot.rotation.set(0, 0, 0);
    for (const m of brewPuffs) m.visible = false;
  }

  function setTips(coins: number) {
    const c = Number.isFinite(coins) ? Math.max(0, coins) : 0;
    const idx = c <= 0 ? 0 : Math.min(TIP_STEPS, Math.max(1, Math.ceil(Math.sqrt(Math.min(c, 200) / 200) * TIP_STEPS)));
    if (idx === coinsIdx) return;
    coinsIdx = idx;
    const geo = buildCoins(idx).main;
    if (coinsMesh) {
      coinsMesh.geometry.dispose();
      coinsMesh.geometry = geo;
      coinsMesh.visible = idx > 0;
    } else {
      coinsMesh = new THREE.Mesh(geo, softMat);
      coinsMesh.castShadow = true;
      coinsMesh.receiveShadow = true;
      coinsMesh.visible = idx > 0;
      group.add(coinsMesh);
    }
  }

  function setServed(n: number) {
    const v = Math.max(0, Math.min(4, Math.round(Number.isFinite(n) ? n : 0)));
    if (v === servedN) return;
    servedN = v;
    if (v === 0) {
      if (mealMesh) mealMesh.visible = false;
      return;
    }
    const geo = buildMeals(v).main;
    if (mealMesh) {
      mealMesh.geometry.dispose();
      mealMesh.geometry = geo;
      mealMesh.visible = true;
    } else {
      mealMesh = new THREE.Mesh(geo, softMat);
      mealMesh.castShadow = true;
      mealMesh.receiveShadow = true;
      group.add(mealMesh);
    }
  }

  function update(dt: number, t: number, night: number) {
    nightNow = night;
    lamp.intensity = night * 22;
    refreshSky(night);
    // 煮咖啡：抖动 + 蒸汽
    if (brewT > 0) {
      brewT = Math.max(0, brewT - dt);
      const el = BREW_DUR - brewT;
      const env = Math.min(1, el / 0.3) * Math.min(1, brewT / 0.35);
      machineRoot.position.set(MACHINE[0] + Math.sin(t * 53) * 0.008 * env, BAR_Y + Math.abs(Math.sin(t * 41)) * 0.006 * env, MACHINE[1]);
      machineRoot.rotation.z = Math.sin(t * 47) * 0.02 * env;
      machineRoot.rotation.x = Math.sin(t * 39 + 1) * 0.01 * env;
      const live = brewT > 0;
      for (let i = 0; i < brewPuffs.length; i++) {
        const m = brewPuffs[i];
        m.visible = live;
        if (!live) continue;
        const ph = (t * 1.15 + i / brewPuffs.length) % 1;
        const side = i % 2 ? 1 : -1;
        m.position.set(-0.06 + side * (0.015 + ph * 0.08) + Math.sin(t * 5 + i) * 0.02, 0.17 + ph * 0.52, 0.08 + ph * 0.06);
        const sc = Math.sin(ph * Math.PI) * (0.035 + ph * 0.07);
        m.scale.set(sc, sc * 1.15, sc);
      }
      if (brewT <= 0) endBrew();
    }
    // 餐点热气
    for (let i = 0; i < wisps.length; i++) {
      const seat = Math.floor(i / 2);
      const m = wisps[i];
      if (seat >= servedN) { m.visible = false; continue; }
      const [sx, sz] = MEAL_SLOTS[seat];
      const k2 = i % 2;
      const ph = (t * (0.5 + k2 * 0.12) + seat * 0.31 + k2 * 0.5) % 1;
      m.visible = true;
      m.position.set(sx - 0.038 + (k2 ? 0.012 : -0.012) + Math.sin(t * 1.7 + i * 1.3) * 0.014, TABLE_Y + 0.112 + ph * 0.16, sz + 0.03 + Math.cos(t * 1.3 + i) * 0.008);
      const sc = Math.sin(ph * Math.PI) * (0.018 + ph * 0.022);
      m.scale.set(sc, sc * 1.5, sc);
    }
  }

  function debug(q: URLSearchParams) {
    if (q.has('served')) setServed(+(q.get('served') ?? 0));
    if (q.has('tips')) setTips(+(q.get('tips') ?? 0));
    if (+(q.get('brew') ?? 0) > 0) brew();
  }

  function dispose() {
    disposeTree(staticRoot);
    staticRoot.clear();
    if (coinsMesh) { coinsMesh.geometry.dispose(); coinsMesh = null; }
    if (mealMesh) { mealMesh.geometry.dispose(); mealMesh = null; }
    machineGeo.main.dispose();
    machineGeo.glow?.dispose();
    puffGeo.dispose();
    skyMesh.geometry.dispose();
    steamMat.dispose();
    group.clear();
  }

  const spots: Record<string, V3> = {
    counter: [BARISTA[0], 0, BARISTA[2]],
    jar: [JAR[0], BAR_Y + 0.13, JAR[1] + 0.02],
    machine: [MACHINE[0], BAR_Y + 0.28, -2.72],
    board: [BOARD[0], BOARD[1], -2.9],
  };
  SEATS.forEach((s, i) => { spots['seat' + i] = [s.pos[0], s.pos[1], s.pos[2]]; });

  return {
    id: 'cafe',
    name: '咖啡馆',
    group,
    camera: { pos: [0, 7.5, 9.5], target: [0, 0.9, -0.3], fov: 32 },
    spots,
    seats: SEATS.map((s) => ({ pos: [...s.pos] as V3, rotY: s.rotY })),
    counter: { pos: [...BARISTA] as V3, rotY: 0 },
    update,
    setLevel,
    brew,
    setServed,
    setTips,
    debug,
    dispose,
  };
}
