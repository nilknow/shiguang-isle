// 观星室：圆形石砌观测室 + 夜空穹顶 + 黄铜望远镜 + 8 个固定造型的星座（可点亮）+ 星图桌 / 书架 / 星象仪 / 极光 / 星星灯。
// 静态部分用 Kit 合并；星座、星象仪、极光、星星灯是动态网格（状态/等级变化时重建并释放旧几何体）。
import * as THREE from 'three';
import { Kit, box, sph, cyl, tor, lathe, rcyl, disc, starPts, extrude, mulberry32 } from '../gfx/geo';
import type { V3, Col, Xf, AddOpts } from '../gfx/geo';
import { C, shade } from '../gfx/palette';
import { softMat, glowMat, makeItemMesh } from '../gfx/mat';
import { itemGeo } from '../items/catalog';
import type { ObservatoryRoom, ConstellationView } from './types';

// ---------------------------------------------------------------- 常量
const DEG = Math.PI / 180;
const R = 3.4;         // 地台 / 墙内半径
const WALL_H = 2.6;    // 墙高
const A_FRONT = 1.22;  // 剖面开口半角：弧墙从 a=A_FRONT 绕到 2π-A_FRONT（a=0 朝向镜头；开口越大，默认俯视镜头下可见的穹顶越宽）
const DOME_R = R;      // 穹顶半球半径（球心 (0, WALL_H, 0)）
const PIVOT_Y = 1.45;  // 望远镜俯仰轴世界高度
const HOME_YAW = -0.55, HOME_ELEV = 0.8; // 望远镜回正朝向（偏左前上方）
const S_CONS = 0.16;   // 星座设计单位 → 穹顶切平面弧度（tan）
const CON_R = DOME_R - 0.065;  // 星座星点所在球面半径
const LINE_R = DOME_R - 0.075; // 连线
const HALO_R = DOME_R - 0.085; // 光晕
const DECO_R = R + 0.045;      // 壁挂装饰基准半径（墙面外一点，刚好贴住石砖）

/** 俯视极坐标：a 从 +Z（镜头）起算，向 +X 为正 */
function pol(r: number, a: number, y = 0): V3 {
  return [r * Math.sin(a), y, r * Math.cos(a)];
}

// ---------------------------------------------------------------- Kit 小工具（轻量圆角盒 324 顶点 / 平板盒 36 顶点）
const bx = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}, r = 0.05) =>
  k.add(box(w, h, d, r, 1), c, xf, o);
/** 平板盒（镶嵌、书脊、书页等小件；无倒角，36 顶点） */
const px = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}) =>
  k.add(new THREE.BoxGeometry(w, h, d), c, xf, o);
const sp = (k: Kit, r: number, c: Col, xf: Xf = {}, o: AddOpts = {}, ws = 10, hs = 8) => k.add(sph(r, ws, hs), c, xf, o);
const cy = (k: Kit, rt: number, rb: number, h: number, c: Col, xf: Xf = {}, o: AddOpts = {}, seg = 12) => k.add(cyl(rt, rb, h, seg), c, xf, o);
const tg = (k: Kit, R0: number, r0: number, c: Col, xf: Xf = {}, o: AddOpts = {}, rs = 5, ts = 18) => k.add(tor(R0, r0, rs, ts), c, xf, o);

/** 弧段旋转体（LatheGeometry 支持局部弧度） */
function latheArc(prof: Array<[number, number]>, seg: number, a0: number, a1: number): THREE.BufferGeometry {
  return new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg, a0, a1 - a0);
}

// ---------------------------------------------------------------- 星座定义
interface ConDef {
  id: string; name: string;
  da: number;   // 穹顶中心方位（度，从正后方起算，+ 为画面右侧）
  e: number;    // 中心仰角（度，从墙顶算起）
  uK: number;   // 横向补偿（抵消默认相机下穹顶的横向压缩）
  xK: number;   // 造型本身的横向比例微调
  stars: Array<[number, number]>;
  edges: Array<[number, number]>;
}
// 设计坐标 u 向右、v 向上（±1 左右）；每颗星按固定顺序点亮
const CONS: ConDef[] = [
  {
    id: 'dawn', name: '晨曦座', da: -52, e: 11.3, uK: 1.17, xK: 1,
    // 地平线上升起的太阳（7 颗）
    stars: [[-1, -0.5], [1, -0.5], [-0.69, -0.16], [-0.4, 0.14], [0, 0.25], [0.4, 0.14], [0.69, -0.16]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]],
  },
  {
    id: 'focus', name: '专注座', da: -33.1, e: 19.1, uK: 1.12, xK: 1,
    // 时钟：五边表盘 + 中心 + 两根指针（6 颗）
    stars: [[0, 1], [-0.95, 0.31], [-0.59, -0.81], [0.59, -0.81], [0.95, 0.31], [0, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [5, 0], [5, 4]],
  },
  {
    id: 'persist', name: '坚持座', da: -13.3, e: 36.1, uK: 0.89, xK: 1,
    // 向上的阶梯（6 颗）
    stars: [[-1, -0.65], [-0.45, -0.65], [-0.45, -0.1], [0.14, -0.1], [0.14, 0.48], [0.85, 0.48]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]],
  },
  {
    id: 'harvest', name: '丰收座', da: 11.3, e: 34.3, uK: 1.55, xK: 1,
    // 饱满的麦粒（6 颗）
    stars: [[0, -1], [-0.48, -0.28], [-0.39, 0.52], [0, 1], [0.39, 0.52], [0.48, -0.28]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 3]],
  },
  {
    id: 'friend', name: '友伴座', da: 12.1, e: 10.6, uK: 0.95, xK: 1,
    // 两颗心牵着手（6 颗）
    stars: [[-1, 0.5], [-0.48, 0.57], [-0.73, -0.6], [0.48, 0.57], [1, 0.5], [0.73, -0.6]],
    edges: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3], [1, 3]],
  },
  {
    id: 'craft', name: '匠心座', da: -12.1, e: 12.6, uK: 1.33, xK: 1,
    // 小房子（6 颗）
    stars: [[-0.68, -0.7], [0.68, -0.7], [0.68, 0.17], [0, 0.9], [-0.68, 0.17], [0, -0.1]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [5, 0], [5, 1]],
  },
  {
    id: 'voyage', name: '远航座', da: 54.6, e: 11.4, uK: 1.11, xK: 1,
    // 扬帆的小船（6 颗）
    stars: [[-1, 0.03], [-0.5, -0.5], [0.5, -0.5], [1, 0.03], [0, 0.05], [0, 1]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 0], [5, 3]],
  },
  {
    id: 'full', name: '圆满座', da: 34.9, e: 21.3, uK: 1.04, xK: 1,
    // 王冠（6 颗）
    stars: [[-0.85, -0.5], [-0.97, 0.59], [-0.35, 0.09], [0.35, 0.09], [0.97, 0.59], [0.85, -0.5]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]],
  },
];

/** 穹顶上某方位/仰角的单位方向：da 从正后方（-Z）起算，+ 向 +X */
function domeDir(daDeg: number, eDeg: number): THREE.Vector3 {
  const a = Math.PI - daDeg * DEG, e = eDeg * DEG;
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
}

/** 星座局部坐标 (u,v) → 穹顶单位方向（切平面投影） */
function conDir(c: ConDef, u: number, v: number): THREE.Vector3 {
  const D = domeDir(c.da, c.e);
  const ad = c.da * DEG, e = c.e * DEG;
  const E = new THREE.Vector3(Math.cos(ad), 0, Math.sin(ad));
  const U = new THREE.Vector3(-Math.sin(e) * Math.sin(ad), Math.cos(e), Math.sin(e) * Math.cos(ad));
  return D.addScaledVector(E, u * S_CONS * c.uK * c.xK).addScaledVector(U, v * S_CONS).normalize();
}

/** 穹顶方向 → 房间世界坐标 */
function onDome(d: THREE.Vector3, radius: number): THREE.Vector3 {
  return new THREE.Vector3(d.x * radius, d.y * radius + WALL_H, d.z * radius);
}

// ---------------------------------------------------------------- 自建无光几何体（星座 / 光晕 / 柔光 / 极光）
/** 把几何体转成纯位置 + 单色属性，并追加到数组 */
function appendSolid(dstP: number[], dstC: number[], g: THREE.BufferGeometry, c: THREE.Color): void {
  const ng = g.index ? g.toNonIndexed() : g;
  if (ng !== g) g.dispose();
  const pa = ng.attributes.position.array as Float32Array;
  for (let i = 0; i < pa.length; i += 3) {
    dstP.push(pa[i], pa[i + 1], pa[i + 2]);
    dstC.push(c.r, c.g, c.b);
  }
  ng.dispose();
}

/** 球面上的细带（星座连线）：沿 a→b 的弧展开一条扁平带 */
function addArcStrip(
  pos: number[], col: number[],
  a: THREE.Vector3, b: THREE.Vector3,
  radius: number, halfW: number, n: number,
  c0: THREE.Color, c1: THREE.Color,
): void {
  const d = new THREE.Vector3(), side = new THREE.Vector3(), dir = new THREE.Vector3(), m = new THREE.Color();
  dir.copy(b).sub(a);
  const L: number[][] = [], Rr: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    d.copy(a).lerp(b, t).normalize();
    side.copy(d).cross(dir);
    if (side.lengthSq() < 1e-10) continue;
    side.normalize().multiplyScalar(halfW);
    L.push([d.x * radius - side.x, d.y * radius - side.y + WALL_H, d.z * radius - side.z]);
    Rr.push([d.x * radius + side.x, d.y * radius + side.y + WALL_H, d.z * radius + side.z]);
  }
  for (let i = 0; i + 1 < L.length; i++) {
    m.copy(c0).lerp(c1, i / n);
    const a0r = m.r, a0g = m.g, a0b = m.b;
    m.copy(c0).lerp(c1, (i + 1) / n);
    const a1r = m.r, a1g = m.g, a1b = m.b;
    const l0 = L[i], r0 = Rr[i], l1 = L[i + 1], r1 = Rr[i + 1];
    pos.push(l0[0], l0[1], l0[2], r0[0], r0[1], r0[2], l1[0], l1[1], l1[2]);
    col.push(a0r, a0g, a0b, a0r, a0g, a0b, a1r, a1g, a1b);
    pos.push(r0[0], r0[1], r0[2], r1[0], r1[1], r1[2], l1[0], l1[1], l1[2]);
    col.push(a0r, a0g, a0b, a1r, a1g, a1b, a1r, a1g, a1b);
  }
}

/** 星点光晕：朝向穹顶圆心的圆片，中心亮、边缘渐隐（配合加色混合） */
function addHalo(pos: number[], col: number[], d: THREE.Vector3, radius: number, c0: THREE.Color, c1: THREE.Color, seg: number): void {
  const cx = d.x * HALO_R, cyy = d.y * HALO_R + WALL_H, cz = d.z * HALO_R;
  const t1 = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0));
  if (t1.lengthSq() < 1e-8) t1.set(1, 0, 0);
  t1.normalize();
  const t2 = new THREE.Vector3().crossVectors(d, t1).normalize();
  const rim = (ang: number): number[] => {
    const x = Math.cos(ang) * radius, y = Math.sin(ang) * radius;
    return [cx + t1.x * x + t2.x * y, cyy + t1.y * x + t2.y * y, cz + t1.z * x + t2.z * y];
  };
  for (let i = 0; i < seg; i++) {
    const p0 = rim((i / seg) * Math.PI * 2), p1 = rim(((i + 1) / seg) * Math.PI * 2);
    pos.push(cx, cyy, cz, p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
    col.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c1.r, c1.g, c1.b);
  }
}

/** 完整星座的一圈柔光环（贴着穹顶表面） */
function buildAuraGeo(c: ConDef): THREE.BufferGeometry {
  const D = domeDir(c.da, c.e);
  const ad = c.da * DEG, e = c.e * DEG;
  const E = new THREE.Vector3(Math.cos(ad), 0, Math.sin(ad));
  const U = new THREE.Vector3(-Math.sin(e) * Math.sin(ad), Math.cos(e), Math.sin(e) * Math.cos(ad));
  let umax = 0, vmax = 0;
  for (const [u, v] of c.stars) { umax = Math.max(umax, Math.abs(u)); vmax = Math.max(vmax, Math.abs(v)); }
  const rx = S_CONS * c.uK * c.xK * umax * DOME_R * 1.5 + 0.2;
  const ry = S_CONS * vmax * DOME_R * 1.5 + 0.22;
  const fracs = [0.55, 0.8, 1.04];
  const gains = [0, 1, 0];
  const seg = 16, RR = DOME_R - 0.12;
  const gold = new THREE.Color(C.gold);
  const pos: number[] = [], col: number[] = [];
  const pt = (f: number, ang: number): number[] => {
    const dd = D.clone().addScaledVector(E, Math.cos(ang) * rx * f).addScaledVector(U, Math.sin(ang) * ry * f).normalize();
    return [dd.x * RR, dd.y * RR + WALL_H, dd.z * RR];
  };
  for (let ring = 0; ring < 2; ring++) {
    const c0 = gold.clone().multiplyScalar(gains[ring] * 0.4), c1 = gold.clone().multiplyScalar(gains[ring + 1] * 0.4);
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p00 = pt(fracs[ring], a0), p01 = pt(fracs[ring], a1), p10 = pt(fracs[ring + 1], a0), p11 = pt(fracs[ring + 1], a1);
      pos.push(p00[0], p00[1], p00[2], p10[0], p10[1], p10[2], p11[0], p11[1], p11[2]);
      pos.push(p00[0], p00[1], p00[2], p11[0], p11[1], p11[2], p01[0], p01[1], p01[2]);
      col.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c1.r, c1.g, c1.b, c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c0.r, c0.g, c0.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** 极光带：贴着穹顶的一条竖向光幕（下亮上淡、中间褶皱起伏） */
function buildAuroraGeo(da0: number, da1: number, e0: number, amp: number, half: number, cLow: THREE.Color, cHigh: THREE.Color, ph: number, n = 20): THREE.BufferGeometry {
  const RR = DOME_R - 0.115;
  const rows = [-0.5, 0.3, 1.4];
  const pos: number[] = [], col: number[] = [];
  const grid: number[][][] = [], cols: number[][][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const da = da0 + (da1 - da0) * t;
    const eC = e0 + amp * Math.sin(t * 4.2 + ph);
    const streak = 0.5 + 0.5 * Math.pow(Math.sin(t * 15 + ph * 2.3), 2);
    const gp: number[][] = [], gc: number[][] = [];
    for (let r = 0; r < rows.length; r++) {
      const d = domeDir(da, eC + rows[r] * half);
      gp.push([d.x * RR, d.y * RR + WALL_H, d.z * RR]);
      const c = r === 1 ? new THREE.Color().copy(cLow).lerp(cHigh, 0.35) : new THREE.Color().copy(cHigh);
      const gain = r === 1 ? streak : 0;
      c.multiplyScalar(gain);
      gc.push([c.r, c.g, c.b]);
    }
    grid.push(gp); cols.push(gc);
  }
  for (let i = 0; i < n; i++) {
    for (let r = 0; r < rows.length - 1; r++) {
      const a = grid[i][r], b = grid[i + 1][r], d = grid[i][r + 1], f = grid[i + 1][r + 1];
      const ca = cols[i][r], cb = cols[i + 1][r], cd = cols[i][r + 1], cf = cols[i + 1][r + 1];
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], f[0], f[1], f[2]);
      pos.push(a[0], a[1], a[2], f[0], f[1], f[2], d[0], d[1], d[2]);
      col.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cf[0], cf[1], cf[2]);
      col.push(ca[0], ca[1], ca[2], cf[0], cf[1], cf[2], cd[0], cd[1], cd[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// ---------------------------------------------------------------- 陈设部件（各自以自身中心为原点、正面朝 +Z 建模）
/** 星图上的小圆点 */
function chartDot(k: Kit, x: number, y: number, z: number, r: number, c: number): void {
  if (r >= 0.03) cy(k, r, r, 0.012, c, { p: [x, y, z], r: [Math.PI / 2, 0, 0] }, { top: shade(c, 0.25) }, 10);
  else px(k, r * 2.1, 0.012, r * 2.1, c, { p: [x, y, z] }, { top: shade(c, 0.25) });
}
/** 星图上的连线（水平面内） */
function chartLine(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, w: number, c: Col): void {
  const dx = x1 - x0, dz = z1 - z0;
  px(k, w, 0.012, Math.hypot(dx, dz), c, { p: [(x0 + x1) / 2, y, (z0 + z1) / 2], r: [0, Math.atan2(dx, dz), 0] });
}
/** 四角星芒（贴在竖直面上） */
function sparkle(k: Kit, x: number, y: number, z: number, s: number, c: number): void {
  px(k, s * 2, s * 0.55, 0.016, c, { p: [x, y, z] }, { top: shade(c, 0.3) });
  px(k, s * 0.55, s * 2, 0.016, c, { p: [x, y, z] }, { top: shade(c, 0.3) });
}

/** 星图桌（桌面高 0.74）：摊开的星图册、放大镜、卷轴、墨水瓶、羽毛笔、黄铜台灯（发光） */
function addChartTable(k: Kit): void {
  const TY = 0.74, W = 1.22, D = 0.72;
  // 桌面 + 围板 + 抽屉
  bx(k, W, 0.07, D, C.woodDark, { p: [0, TY - 0.035, 0] }, { top: C.wood, ao: 0.12 }, 0.03);
  bx(k, W - 0.18, 0.12, D - 0.16, C.wood, { p: [0, TY - 0.125, 0] }, { top: C.woodLight, ao: 0.18 }, 0.028);
  bx(k, 0.46, 0.1, 0.035, C.woodLight, { p: [0.12, TY - 0.125, D / 2 - 0.075] }, { top: C.woodPale }, 0.02);
  sp(k, 0.032, C.gold, { p: [0.12, TY - 0.125, D / 2 - 0.05] }, { top: C.lemon }, 8, 6);
  // 四条车削桌腿
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const lx = sx * (W / 2 - 0.1), lz = sz * (D / 2 - 0.09);
    cy(k, 0.055, 0.034, 0.62, C.wood, { p: [lx, 0.31, lz] }, { top: C.woodLight, ao: 0.26 }, 10);
    sp(k, 0.06, C.woodDark, { p: [lx, 0.5, lz] }, { top: C.wood }, 8, 6);
    sp(k, 0.056, C.woodDark, { p: [lx, 0.05, lz], s: [1, 0.55, 1] }, { top: C.wood }, 8, 6);
  }
  // ---- 摊开的星图册
  k.group({ p: [-0.12, TY, 0.0], r: [0, 0.12, 0] }, () => {
    px(k, 0.94, 0.024, 0.56, C.clothRed, { p: [0, 0.012, 0] }, { top: C.coral });
    px(k, 0.43, 0.022, 0.52, C.woodPale, { p: [-0.224, 0.033, 0] }, { top: C.white });
    px(k, 0.43, 0.022, 0.52, C.woodPale, { p: [0.224, 0.033, 0] }, { top: C.white });
    cy(k, 0.028, 0.028, 0.53, C.woodDark, { p: [0, 0.031, 0], r: [Math.PI / 2, 0, 0] }, { top: C.wood }, 8);
    const y = 0.052;
    // 左页：星轨圆环 + 行星
    tg(k, 0.115, 0.009, C.doorBlue, { p: [-0.224, y, 0.02], r: [Math.PI / 2, 0, 0] }, { top: C.blue }, 4, 18);
    tg(k, 0.065, 0.007, C.goldDark, { p: [-0.224, y, 0.02], r: [Math.PI / 2, 0, 0] }, { top: C.gold }, 4, 14);
    chartDot(k, -0.224 + 0.115, y + 0.008, 0.02, 0.03, C.gold);
    chartDot(k, -0.224 - 0.065, y + 0.008, 0.02, 0.024, C.red);
    chartDot(k, -0.34, y, 0.17, 0.016, C.violet);
    chartDot(k, -0.11, y, -0.16, 0.016, C.violet);
    chartDot(k, -0.36, y, -0.17, 0.016, C.violet);
    chartDot(k, -0.13, y, 0.19, 0.014, C.blue);
    // 右页：星座草图 + 新月
    const pts: Array<[number, number]> = [[-0.1, 0.14], [0.0, 0.04], [-0.09, -0.05], [0.08, -0.11], [0.145, 0.02], [0.2, 0.15]];
    const ln: Array<[number, number]> = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 4]];
    for (const [ia, ib] of ln) chartLine(k, 0.22 + pts[ia][0], pts[ia][1], 0.22 + pts[ib][0], pts[ib][1], y, 0.013, C.doorBlue);
    for (const [u, w] of pts) chartDot(k, 0.22 + u, y + 0.008, w, 0.024, C.autumnGold);
    chartDot(k, 0.38, y + 0.008, -0.2, 0.044, C.gold);
    cy(k, 0.035, 0.035, 0.012, C.white, { p: [0.402, y + 0.011, -0.188], r: [Math.PI / 2, 0, 0] }, {}, 10);
  });
  // ---- 卷起的星图
  k.group({ p: [0.47, TY + 0.04, -0.02], r: [0, 0.12, 0] }, () => {
    cy(k, 0.036, 0.036, 0.25, C.woodPale, { r: [Math.PI / 2, 0, 0] }, { top: C.white, ao: 0.22 }, 10);
    cy(k, 0.041, 0.041, 0.05, C.clothRed, { p: [0, 0, 0.045], r: [Math.PI / 2, 0, 0] }, { top: C.coral }, 10);
    cy(k, 0.041, 0.041, 0.05, C.clothBlue, { p: [0, 0, -0.06], r: [Math.PI / 2, 0, 0] }, { top: C.sky }, 10);
  });
  // ---- 放大镜
  k.group({ p: [0.43, TY, 0.2], r: [0, 1.3, 0] }, () => {
    tg(k, 0.085, 0.018, C.gold, { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 5, 18);
    cy(k, 0.076, 0.076, 0.014, C.glassDark, { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0] }, { top: C.sky }, 14);
    cy(k, 0.024, 0.03, 0.22, C.woodDark, { p: [0.19, 0.032, 0], r: [0, 0, Math.PI / 2] }, { top: C.wood }, 8);
    sp(k, 0.032, C.goldDark, { p: [0.1, 0.032, 0] }, { top: C.gold }, 8, 6);
  });
  // ---- 墨水瓶 + 羽毛笔
  cy(k, 0.034, 0.045, 0.075, C.doorBlue, { p: [0.3, TY + 0.038, 0.28] }, { top: C.blue }, 8);
  cy(k, 0.028, 0.03, 0.03, C.woodDark, { p: [0.3, TY + 0.09, 0.28] }, { top: C.wood }, 8);
  px(k, 0.02, 0.24, 0.016, C.woodWhite, { p: [0.33, TY + 0.19, 0.27], r: [0.15, 0, -0.45] }, { top: C.white, ao: 0.15 });
  // ---- 黄铜台灯（灯罩与灯泡走发光通道）
  k.group({ p: [0.46, TY, -0.22], r: [0, -0.5, 0] }, () => {
    k.add(rcyl(0.06, 0.085, 0.035, 0.012, 14), C.goldDark, {}, { top: C.gold });
    cy(k, 0.02, 0.026, 0.3, C.goldDark, { p: [0, 0.185, 0] }, { top: C.gold }, 8);
    sp(k, 0.036, C.gold, { p: [0, 0.335, 0] }, { top: C.lemon }, 8, 6);
    k.add(lathe([[0.145, 0], [0.15, 0.025], [0.102, 0.14], [0.055, 0.17], [0.036, 0.17]], 16), C.orange, { p: [0, 0.33, 0] }, { top: C.lantern, glow: true });
    sp(k, 0.05, C.lemon, { p: [0, 0.375, 0] }, { glow: true }, 8, 6);
  });
}

/** 坐垫 */
function addCushion(k: Kit, c: number, top: number): void {
  bx(k, 0.5, 0.13, 0.5, c, { p: [0, 0.065, 0] }, { top, ao: 0.24 }, 0.06);
  sp(k, 0.032, shade(c, -0.28), { p: [0, 0.134, 0] }, { top: c }, 8, 6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) sp(k, 0.024, shade(c, -0.22), { p: [sx * 0.17, 0.13, sz * 0.17], s: [1, 0.6, 1] }, {}, 6, 4);
}

/** 书架（原点在底部中心、正面朝 +Z）：木框 + 四层彩色书（平板盒，省顶点） */
function addBookshelf(k: Kit, W: number, H: number, seed: number, ornament: boolean): void {
  const rnd = mulberry32(seed);
  const D = 0.36;
  bx(k, W + 0.06, 0.16, D + 0.04, C.woodDark, { p: [0, 0.08, 0] }, { top: C.wood, ao: 0.26 }, 0.035);
  for (const sx of [-1, 1]) bx(k, 0.075, H, D, C.wood, { p: [sx * (W / 2 - 0.037), 0.14 + H / 2, 0] }, { top: C.woodLight, ao: 0.16 }, 0.03);
  px(k, W - 0.08, H - 0.04, 0.045, C.woodPale, { p: [0, 0.14 + H / 2, -D / 2 + 0.03] }, { top: C.woodWhite, ao: 0.14 });
  bx(k, W + 0.12, 0.085, D + 0.07, C.wood, { p: [0, 0.14 + H + 0.04, 0] }, { top: C.woodLight, ao: 0.1 }, 0.035);
  const y0 = 0.16, y1 = 0.14 + H, rows = 4, rowH = (y1 - y0) / rows;
  for (let r = 1; r < rows; r++) px(k, W - 0.1, 0.05, D - 0.04, C.wood, { p: [0, y0 + r * rowH, 0] }, { top: C.woodLight });
  // 书
  const cols = [C.clothRed, C.clothBlue, C.clothYellow, C.clothGreen, C.clothPurple, C.clothPink, C.leaf, C.purple, C.orange, C.cyan, C.roofRed, C.blue, C.coral, C.violet, C.doorTeal, C.sakuraDark, C.pine, C.autumnGold];
  for (let r = 0; r < rows; r++) {
    const baseY = y0 + r * rowH + 0.025;
    let x = -W / 2 + 0.115;
    const xEnd = W / 2 - 0.1;
    let guard = 0;
    while (x < xEnd - 0.05 && guard++ < 40) {
      if (rnd() < 0.15) { x += 0.08 + rnd() * 0.1; continue; }
      const bw = 0.06 + rnd() * 0.05, bh = Math.min(rowH - 0.1, 0.2 + rnd() * 0.13), bd = 0.2;
      if (x + bw > xEnd) break;
      const c = cols[Math.floor(rnd() * cols.length)];
      const tilt = (x + bw > xEnd - 0.1 || rnd() < 0.07) ? 0.12 + rnd() * 0.1 : 0;
      k.group({ p: [x + bw / 2, baseY, 0.03], r: [0, 0, -tilt] }, () => {
        px(k, bw, bh, bd, c, { p: [0, bh / 2, 0] }, { top: shade(c, 0.2), ao: 0.18 });
        if (rnd() < 0.45) px(k, bw * 0.84, 0.02, 0.014, C.goldDark, { p: [0, bh * 0.74, bd / 2 + 0.002] }, { top: C.gold });
        if (rnd() < 0.2) px(k, bw * 0.84, 0.02, 0.014, C.goldDark, { p: [0, bh * 0.86, bd / 2 + 0.002] }, { top: C.gold });
      });
      x += bw + 0.012;
    }
  }
  // 顶上的小摆件：叠放的书 +（可选）黄铜小天球
  const topY = 0.14 + H + 0.085;
  px(k, 0.3, 0.045, 0.2, C.clothBlue, { p: [-0.28, topY + 0.022, 0], r: [0, 0.2, 0] }, { top: C.sky });
  px(k, 0.26, 0.04, 0.18, C.clothYellow, { p: [-0.27, topY + 0.062, 0.01], r: [0, -0.15, 0] }, { top: C.lemon });
  if (ornament) {
    sp(k, 0.12, C.goldDark, { p: [0.34, topY + 0.17, 0] }, { top: C.gold }, 12, 9);
    tg(k, 0.165, 0.016, C.bronze, { p: [0.34, topY + 0.17, 0], r: [0.4, 0.3, 0] }, { top: C.gold }, 5, 20);
    tg(k, 0.15, 0.014, C.bronze, { p: [0.34, topY + 0.17, 0], r: [1.2, -0.5, 0.3] }, { top: C.gold }, 5, 18);
    cy(k, 0.05, 0.07, 0.04, C.goldDark, { p: [0.34, topY + 0.02, 0] }, { top: C.gold }, 10);
  }
}

/** 靠在书架上的木梯（脚在原点，向上延伸） */
function addLadder(k: Kit): void {
  const H = 1.7, half = 0.19;
  for (const sx of [-1, 1]) {
    px(k, 0.055, H, 0.07, C.wood, { p: [sx * half, H / 2, 0] }, { top: C.woodLight, ao: 0.22 });
    sp(k, 0.046, C.woodDark, { p: [sx * half, 0.03, 0], s: [1, 0.5, 1] }, { top: C.wood }, 8, 6);
  }
  for (let i = 0; i < 5; i++) {
    cy(k, 0.026, 0.026, half * 2 + 0.04, C.woodLight, { p: [0, 0.27 + i * 0.31, 0], r: [0, 0, Math.PI / 2] }, { top: C.woodPale, ao: 0.12 }, 8);
  }
  cy(k, 0.032, 0.032, half * 2 + 0.1, C.woodDark, { p: [0, H - 0.02, 0], r: [0, 0, Math.PI / 2] }, { top: C.wood }, 8);
}

/** 挂毯：木杆 + 布面 + 新月徽记 + 星星 + 流苏（原点在墙面基准点，+Z 朝向室内） */
function addTapestry(k: Kit): void {
  cy(k, 0.038, 0.038, 1.16, C.woodDark, { p: [0, 2.36, 0.11], r: [0, 0, Math.PI / 2] }, { top: C.wood }, 10);
  for (const sx of [-1, 1]) sp(k, 0.056, C.goldDark, { p: [sx * 0.6, 2.36, 0.11] }, { top: C.gold }, 8, 6);
  px(k, 1.0, 1.34, 0.035, C.clothPurple, { p: [0, 1.68, 0.1] }, { top: shade(C.clothPurple, 0.18), ao: 0.22 });
  px(k, 1.0, 0.075, 0.05, C.goldDark, { p: [0, 2.28, 0.1] }, { top: C.gold });
  px(k, 1.0, 0.05, 0.05, C.goldDark, { p: [0, 1.045, 0.1] }, { top: C.gold });
  // 新月徽记
  tg(k, 0.26, 0.022, C.goldDark, { p: [-0.04, 1.8, 0.125] }, { top: C.gold }, 5, 22);
  cy(k, 0.185, 0.185, 0.03, C.autumnGold, { p: [-0.04, 1.8, 0.128], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 18);
  cy(k, 0.155, 0.155, 0.03, shade(C.clothPurple, 0.12), { p: [0.045, 1.822, 0.135], r: [Math.PI / 2, 0, 0] }, {}, 18);
  // 周围的小星
  const stars: Array<[number, number, number]> = [[-0.34, 2.04, 0.05], [-0.38, 1.56, 0.036], [0.34, 1.96, 0.042], [0.3, 2.06, 0.03], [0.34, 1.5, 0.04], [0.02, 1.34, 0.036], [-0.22, 1.22, 0.028], [0.22, 1.22, 0.026]];
  for (const [x, y, s] of stars) sparkle(k, x, y, 0.125, s, C.lemon);
  // 底部流苏
  for (let i = 0; i < 9; i++) px(k, 0.036, 0.12, 0.03, C.lemon, { p: [-0.44 + i * 0.11, 0.955, 0.1] }, { top: C.white, ao: 0.25 });
}

/** 月相装饰板：7 个月相（新月 → 满月 → 残月），满月走发光通道 */
function addMoonPlaque(k: Kit): void {
  bx(k, 1.44, 0.5, 0.06, C.woodDark, { p: [0, 0, 0.085] }, { top: C.wood, ao: 0.15 }, 0.03);
  bx(k, 1.52, 0.055, 0.1, C.wood, { p: [0, 0.255, 0.1] }, { top: C.woodLight }, 0.025);
  bx(k, 1.52, 0.055, 0.1, C.wood, { p: [0, -0.255, 0.1] }, { top: C.woodLight }, 0.025);
  const dark = new THREE.Color(C.doorBlue).lerp(new THREE.Color(C.black), 0.82);
  const xs = [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6];
  const RR = 0.085, zB = 0.124;
  const lit = (x: number, th0: number, thLen: number, z: number, c: Col, glow = false): void => {
    k.add(new THREE.CircleGeometry(RR, 16, th0, thLen), c, { p: [x, 0, z] }, glow ? { glow: true } : {});
  };
  const cover = (x: number, dx: number, z: number): void => {
    k.add(new THREE.CircleGeometry(RR, 16), dark.clone(), { p: [x + dx, 0, z] });
  };
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    // 暗面圆盘
    k.add(cyl(RR + 0.007, RR + 0.007, 0.024, 18), dark.clone(), { p: [x, 0, zB], r: [Math.PI / 2, 0, 0] });
    const zL = zB + 0.016, zD = zB + 0.02;
    if (i === 1) { lit(x, 0, Math.PI * 2, zL, C.white); cover(x, -0.062, zD); }        // 右侧月牙
    else if (i === 2) { lit(x, -Math.PI / 2, Math.PI, zL, C.white); }                    // 右半
    else if (i === 3) { lit(x, 0, Math.PI * 2, zL, C.white); cover(x, -0.14, zD); }      // 凸月
    else if (i === 4) { lit(x, 0, Math.PI * 2, zL, C.lantern, true); }                   // 满月（发光）
    else if (i === 5) { lit(x, 0, Math.PI * 2, zL, C.white); cover(x, 0.14, zD); }       // 残凸月
    else if (i === 6) { lit(x, Math.PI / 2, Math.PI, zL, C.white); }                     // 左半
  }
}

/** 后墙上的圆形星象窗：青铜环 + 深蓝夜空 + 几颗发光小星 */
function addPorthole(k: Kit): void {
  const sky = new THREE.Color(C.doorBlue).lerp(new THREE.Color(C.black), 0.88);
  const skyTop = new THREE.Color(C.doorBlue).lerp(new THREE.Color(C.violet), 0.3).lerp(new THREE.Color(C.black), 0.74);
  k.add(cyl(0.38, 0.38, 0.07, 26), sky, { p: [0, 0, 0.075], r: [Math.PI / 2, 0, 0] }, { top: skyTop });
  k.add(tor(0.39, 0.055, 6, 26), C.bronze, { p: [0, 0, 0.08] }, { top: C.gold });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    sp(k, 0.028, C.goldDark, { p: [Math.sin(a) * 0.39, Math.cos(a) * 0.39, 0.135] }, { top: C.gold }, 6, 4);
  }
  const stars: Array<[number, number, number]> = [[-0.12, 0.1, 0.034], [0.14, 0.16, 0.026], [0.05, -0.12, 0.03], [-0.18, -0.14, 0.02], [0.2, -0.04, 0.018]];
  for (const [x, y, r] of stars) sp(k, r, C.lemon, { p: [x, y, 0.092] }, { glow: true }, 6, 4);
}

/** 星象仪底座 + 固定外圈（地平环与竖直子午环）：环心在局部 y=1.2 */
function addArmillaryStand(k: Kit): void {
  k.add(rcyl(0.3, 0.38, 0.09, 0.035, 14), shade(C.slate, -0.22), {}, { top: shade(C.stone, 0.05), ao: 0.2 });
  k.add(disc(0.24, 0.05, 0.02, 14), C.bronze, { p: [0, 0.085, 0] }, { top: C.gold });
  k.add(lathe([[0.1, 0], [0.13, 0.04], [0.06, 0.1], [0.05, 0.22], [0.085, 0.3], [0.055, 0.38], [0.045, 0.48], [0.09, 0.54], [0.07, 0.58], [0.05, 0.6], [0, 0.6]], 12, 14), C.bronze, { p: [0, 0.13, 0] }, { top: C.gold, ao: 0.12 });
  k.add(disc(0.075, 0.04, 0.015, 12), C.goldDark, { p: [0, 0.72, 0] }, { top: C.gold });
  // 固定外圈：地平环 + 竖直子午环
  tg(k, 0.5, 0.028, C.goldDark, { p: [0, 1.2, 0], r: [Math.PI / 2, 0, 0] }, { top: C.gold }, 5, 18);
  tg(k, 0.5, 0.028, C.goldDark, { p: [0, 1.2, 0], r: [0, 0.5, 0] }, { top: C.gold }, 5, 18);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    sp(k, 0.036, C.gold, { p: [Math.sin(a) * 0.5, 1.2, Math.cos(a) * 0.5] }, { top: C.lemon }, 6, 4);
  }
}

/** 立式星图架（原点在地面中心、图纸朝 +Z）：三脚木架 + 后仰图纸 + 星图（黄道环、星座折线、星点、月牙） */
function addChartEasel(k: Kit): void {
  // 前腿（略外撇）+ 后支腿 + 横撑
  for (const sx of [-1, 1]) {
    px(k, 0.05, 1.44, 0.05, C.wood, { p: [sx * 0.29, 0.72, 0.04], r: [0, 0, sx * -0.045] }, { top: C.woodLight, ao: 0.2 });
    sp(k, 0.042, C.woodDark, { p: [sx * 0.32, 0.026, 0.04], s: [1, 0.5, 1] }, { top: C.wood }, 6, 4);
  }
  px(k, 0.05, 1.38, 0.05, C.wood, { p: [0, 0.69, -0.3], r: [0.21, 0, 0] }, { top: C.woodLight, ao: 0.2 });
  px(k, 0.66, 0.055, 0.045, C.wood, { p: [0, 0.5, 0.01] }, { top: C.woodLight, ao: 0.15 });
  // 图纸托板（略微后仰）
  k.group({ p: [0, 1.06, 0.07], r: [-0.15, 0, 0] }, () => {
    px(k, 0.68, 0.84, 0.035, C.wood, {}, { top: C.woodLight, ao: 0.18 });
    px(k, 0.58, 0.74, 0.02, C.woodPale, { p: [0, 0, 0.026] }, { top: C.white });
    // 黄道圆环
    k.add(tor(0.1, 0.009, 4, 14), C.doorBlue, { p: [-0.13, 0.13, 0.042] }, { top: C.blue });
    k.add(tor(0.06, 0.007, 4, 12), C.goldDark, { p: [-0.13, 0.13, 0.042] }, { top: C.gold });
    px(k, 0.04, 0.04, 0.014, C.autumnGold, { p: [-0.02, 0.11, 0.044], r: [0, 0, Math.PI / 4] }, {});
    // 星座折线 + 星点
    const pts: Array<[number, number]> = [[0.06, 0.16], [0.17, 0.08], [0.09, -0.02], [0.21, -0.06], [0.18, -0.2], [0.04, -0.22]];
    const ln: Array<[number, number]> = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 2]];
    for (const [ia, ib] of ln) {
      const dx = pts[ib][0] - pts[ia][0], dy = pts[ib][1] - pts[ia][1];
      px(k, 0.016, Math.hypot(dx, dy), 0.012, C.doorBlue, { p: [(pts[ia][0] + pts[ib][0]) / 2, (pts[ia][1] + pts[ib][1]) / 2, 0.04], r: [0, 0, Math.atan2(dy, dx) - Math.PI / 2] }, {});
    }
    for (const [x, y] of pts) px(k, 0.04, 0.04, 0.014, C.autumnGold, { p: [x, y, 0.042], r: [0, 0, Math.PI / 4] }, {});
    sparkle(k, -0.2, -0.16, 0.04, 0.032, C.gold);
    sparkle(k, 0.2, 0.22, 0.04, 0.028, C.gold);
    // 托条 + 墨水瓶 + 卷起的图角
    px(k, 0.6, 0.05, 0.09, C.wood, { p: [0, -0.43, 0.05] }, { top: C.woodLight });
    cy(k, 0.03, 0.04, 0.07, C.doorBlue, { p: [0.2, -0.37, 0.07] }, { top: C.blue }, 8);
    px(k, 0.014, 0.2, 0.014, C.woodWhite, { p: [0.23, -0.29, 0.07], r: [0, 0, -0.4] }, { top: C.white });
  });
}

// ---------------------------------------------------------------- 房间
class Observatory implements ObservatoryRoom {
  readonly id = 'observatory' as const;
  readonly name = '观星室';
  readonly group = new THREE.Group();
  readonly camera = { pos: [0, 9.23, 9.16] as V3, target: [0, 2.4, -0.4] as V3, fov: 36 };
  readonly spots: Record<string, V3> = {
    telescope: [0, 1.55, 0],
    globe: [-1.98, 1.2, 1.3],
    chart: [1.95, 0.92, 1.15],
  };

  private level = 0;
  private lit: Record<string, number> = {};

  // 穹顶 / 背景星
  private domeMat!: THREE.MeshBasicMaterial;
  private bgMat!: THREE.ShaderMaterial;
  private bgGeo!: THREE.BufferGeometry;
  private bgPoints!: THREE.Points;
  // 星座
  private cStars!: THREE.Mesh;
  private cLine!: THREE.Mesh;
  private cHalo!: THREE.Mesh;
  private cFlash!: THREE.Mesh;
  private cHaloMat!: THREE.MeshBasicMaterial;
  private cFlashMat!: THREE.MeshBasicMaterial;
  private auras: Array<{ id: string; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number; built: boolean }> = [];
  // 望远镜
  private yawGroup!: THREE.Group;
  private pivot!: THREE.Group;
  private gearMesh!: THREE.Group;
  // 灯光
  private lampLight!: THREE.PointLight;
  // 等级内容
  private lvlGroup = new THREE.Group();
  private armRings: THREE.Group | null = null;
  private starLight: THREE.PointLight | null = null;
  private aurora: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; sway: number; phase: number; base: number; pulse: number }> = [];

  constructor() {
    const k0 = new Kit(11);
    this.addShell(k0);
    this.group.add(makeItemMesh(k0.build(), { receiveShadow: true }));
    const bricks = new THREE.Mesh(this.buildBricksGeo(), softMat);
    bricks.receiveShadow = true;
    this.group.add(bricks);
    this.group.add(this.buildDome());
    this.buildBgStars();

    const kf = new Kit(53);
    this.addFurniture(kf);
    this.group.add(makeItemMesh(kf.build(), { receiveShadow: true }));

    this.buildTelescope();
    this.initConstellations();
    this.rebuildConstellations();
    this.group.add(this.lvlGroup);

    this.lampLight = new THREE.PointLight(C.flame, 1, 6, 2);
    this.lampLight.position.set(2.2, 1.35, 1.2);
    this.group.add(this.lampLight);
  }

  // ------------------------------------------------------------ 外壳：地板 / 弧墙 / 圆台 / 立柱 / 星象窗
  private addShell(k: Kit): void {
    // 地板：外圈石沿 + 主地面 + 中央星盘
    k.add(disc(R + 0.06, 0.2, 0.03, 40), shade(C.slate, -0.32), { p: [0, -0.22, 0] }, { top: shade(C.slate, -0.02), ao: 0.12 });
    k.add(disc(R - 0.36, 0.06, 0.02, 40), shade(C.slate, -0.05), { p: [0, -0.06, 0] }, { top: shade(C.slate, 0.2) });
    k.add(disc(1.24, 0.05, 0.02, 28), shade(C.slate, -0.2), { p: [0, -0.04, 0] }, { top: shade(C.stone, 0.02), ao: 0.08 });
    // 黄铜镶嵌圆环 + 罗盘光芒（呼应观星主题）
    tg(k, 1.26, 0.02, C.bronze, { p: [0, 0.014, 0], r: [Math.PI / 2, 0, 0] }, { top: C.gold }, 5, 36);
    tg(k, 1.86, 0.018, C.bronze, { p: [0, 0.008, 0], r: [Math.PI / 2, 0, 0] }, { top: C.gold }, 5, 40);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
      const long = i % 2 === 0;
      const r0 = 1.3, r1 = long ? 3.0 : 2.25, rm = (r0 + r1) / 2, len = r1 - r0;
      px(k, 0.042, 0.014, len, i % 4 === 0 ? C.goldDark : C.bronze, { p: [Math.sin(a) * rm, 0.004, Math.cos(a) * rm], r: [0, a, 0] }, { top: C.goldDark });
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      px(k, 0.07, 0.014, 0.07, C.goldDark, { p: [Math.sin(a) * 1.56, 0.004, Math.cos(a) * 1.56], r: [0, a + Math.PI / 4, 0] }, { top: C.gold });
    }
    // 弧墙壳（灰泥缝色，前面再贴石砖）
    const a1 = Math.PI * 2 - A_FRONT;
    k.add(latheArc([[R + 0.02, 0], [R + 0.02, WALL_H], [R + 0.38, WALL_H], [R + 0.38, 0]], 36, A_FRONT, a1), shade(C.slate, -0.5), {}, { top: shade(C.slate, -0.36) });
    // 踢脚线
    k.add(latheArc([[R - 0.08, 0], [R - 0.08, 0.17], [R - 0.02, 0.23], [R + 0.08, 0.23]], 36, A_FRONT, a1), shade(C.slate, -0.46), {}, { top: shade(C.slate, -0.16) });
    // 檐口（穹顶落在檐口顶面上）
    k.add(latheArc([[R + 0.02, WALL_H - 0.2], [R - 0.13, WALL_H - 0.1], [R - 0.13, WALL_H], [R + 0.44, WALL_H], [R + 0.44, WALL_H - 0.22]], 36, A_FRONT, a1), shade(C.slate, -0.1), {}, { top: shade(C.slate, 0.24) });
    // 剖面两端收口的石垛
    for (const aEnd of [A_FRONT, a1]) {
      const p = pol(R + 0.17, aEnd);
      k.group({ p: [p[0], 0, p[2]], r: [0, aEnd, 0] }, () => {
        bx(k, 0.44, WALL_H, 0.42, shade(C.slate, -0.22), { p: [0, WALL_H / 2, 0] }, { top: shade(C.slate, 0.0), ao: 0.2 }, 0.035);
        bx(k, 0.54, 0.12, 0.52, shade(C.slate, -0.04), { p: [0, WALL_H + 0.02, 0] }, { top: shade(C.slate, 0.22) }, 0.03);
        bx(k, 0.54, 0.26, 0.52, shade(C.slate, -0.3), { p: [0, 0.13, 0] }, { top: shade(C.slate, -0.1) }, 0.03);
      });
    }
    // 穹顶剖面边缘的黄铜弧肋（沿两条经线从墙顶收至顶心）
    for (const aEnd of [A_FRONT, a1]) {
      k.add(tor(DOME_R, 0.06, 5, 26, Math.PI / 2), C.goldDark, { p: [0, WALL_H, 0], r: [0, aEnd - Math.PI / 2, 0] }, { top: C.gold });
    }
    // 望远镜圆台 + 车削立柱 + 立柱上的大齿轮环
    k.add(disc(1.06, 0.1, 0.035, 36), shade(C.slate, -0.22), {}, { top: shade(C.stone, 0.06), ao: 0.15 });
    tg(k, 0.98, 0.022, C.bronze, { p: [0, 0.108, 0], r: [Math.PI / 2, 0, 0] }, { top: C.gold }, 5, 40);
    k.add(lathe([[0.44, 0], [0.44, 0.07], [0.36, 0.13], [0.26, 0.16], [0.15, 0.22], [0.11, 0.34], [0.15, 0.44], [0.2, 0.5], [0.2, 0.56], [0.13, 0.62], [0.1, 0.74], [0.14, 0.82], [0.19, 0.88], [0.19, 0.93], [0.13, 0.96], [0.08, 0.97], [0, 0.97]], 16, 16), C.bronze, { p: [0, 0.1, 0] }, { top: C.gold, ao: 0.15 });
    tg(k, 0.335, 0.036, C.goldDark, { p: [0, 0.62, 0], r: [Math.PI / 2, 0, 0] }, { top: C.gold }, 5, 24);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      px(k, 0.06, 0.034, 0.06, C.bronze, { p: [Math.sin(a) * 0.38, 0.62, Math.cos(a) * 0.38], r: [0, a, 0] }, { top: C.goldDark });
    }
    // 星象窗（后墙正中偏左）
    k.group({ p: pol(DECO_R, Math.PI + 0.09, 2.12), r: [0, 0.09, 0] }, () => addPorthole(k));
  }

  /** 弧墙上的石砖（自建软材质网格：每块砖微微凸出墙面，砖缝露出深色墙壳） */
  private buildBricksGeo(): THREE.BufferGeometry {
    const pos: number[] = [], col: number[] = [];
    const rnd = mulberry32(77);
    const rows = 5, y0 = 0.27, y1 = WALL_H - 0.24;
    const rowH = (y1 - y0) / rows;
    const rB = R + 0.02 - 0.05;
    const spanAll = Math.PI * 2 - A_FRONT * 2;
    const per = 19;
    const span = spanAll / per;
    const gapA = 0.018, gapY = 0.032;
    for (let r = 0; r < rows; r++) {
      const ya = y0 + r * rowH + gapY / 2, yb = y0 + (r + 1) * rowH - gapY / 2;
      for (let i = 0; i < per; i++) {
        const a0 = A_FRONT + (i + (r % 2 ? 0.5 : 0)) * span + gapA / 2, a1 = a0 + span - gapA;
        const base = new THREE.Color(C.slate).lerp(new THREE.Color(C.stone), rnd() * 0.2).multiplyScalar(0.66 + rnd() * 0.2);
        const cT = base.clone().multiplyScalar(1.22), cB = base.clone().multiplyScalar(0.84);
        const cols = 2;
        for (let s = 0; s < cols; s++) {
          const aa = a0 + (a1 - a0) * s / cols, ab = a0 + (a1 - a0) * (s + 1) / cols;
          const pA = pol(rB, aa), pB = pol(rB, ab);
          pos.push(pA[0], ya, pA[2], pA[0], yb, pA[2], pB[0], yb, pB[2]);
          pos.push(pA[0], ya, pA[2], pB[0], yb, pB[2], pB[0], ya, pB[2]);
          col.push(cB.r, cB.g, cB.b, cT.r, cT.g, cT.b, cT.r, cT.g, cT.b);
          col.push(cB.r, cB.g, cB.b, cT.r, cT.g, cT.b, cB.r, cB.g, cB.b);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }

  /** 穹顶：深蓝夜空渐变（无光材质，白天也保持偏暗） */
  private buildDome(): THREE.Mesh {
    const prof: THREE.Vector2[] = [];
    const N = 13;
    for (let i = 0; i <= N; i++) {
      const t = i / N, e = t * Math.PI / 2;
      prof.push(new THREE.Vector2(Math.max(0.002, DOME_R * Math.cos(e)), WALL_H + DOME_R * Math.sin(e)));
    }
    const g = new THREE.LatheGeometry(prof, 40, A_FRONT, Math.PI * 2 - 2 * A_FRONT);
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    const pa = g.attributes.position;
    const colArr = new Float32Array(pa.count * 3);
    const rim = new THREE.Color(C.blue).lerp(new THREE.Color(C.violet), 0.22).lerp(new THREE.Color(C.black), 0.88);
    const top = new THREE.Color(C.doorBlue).lerp(new THREE.Color(C.black), 0.95);
    const tmp = new THREE.Color();
    for (let i = 0; i < pa.count; i++) {
      const h = Math.min(1, Math.max(0, (pa.getY(i) - WALL_H) / DOME_R));
      tmp.copy(rim).lerp(top, Math.pow(h, 0.55)).multiplyScalar(0.82);
      colArr[i * 3] = tmp.r; colArr[i * 3 + 1] = tmp.g; colArr[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    this.domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const m = new THREE.Mesh(g, this.domeMat);
    m.renderOrder = -1;
    return m;
  }

  /** 背景小星星：Points + 闪烁着色器（缓慢明暗变化） */
  private buildBgStars(): void {
    const rnd = mulberry32(2024);
    const N = 340;
    const pos = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N), col = new Float32Array(N * 3);
    const RR = DOME_R - 0.09;
    const white = new THREE.Color(C.white), sky = new THREE.Color(C.sky), lemon = new THREE.Color(C.lemon), pink = new THREE.Color(C.sakuraLight);
    const avoid: THREE.Vector3[] = [];
    for (const c of CONS) for (const [u, v] of c.stars) avoid.push(conDir(c, u, v));
    let i = 0, guard = 0;
    while (i < N && guard < N * 16) {
      guard++;
      const da = (rnd() * 2 - 1) * 112;
      const e = 1 + Math.pow(rnd(), 0.85) * 86;
      const d = domeDir(da, e);
      let near = false;
      for (const s of avoid) if (d.dot(s) > 0.995) { near = true; break; }
      if (near) continue;
      pos[i * 3] = d.x * RR; pos[i * 3 + 1] = d.y * RR + WALL_H; pos[i * 3 + 2] = d.z * RR;
      const big = rnd() < 0.12;
      size[i] = big ? 0.13 + rnd() * 0.07 : 0.045 + rnd() * 0.055;
      phase[i] = rnd() * 6.283;
      const pick = rnd();
      const c = pick < 0.5 ? white : pick < 0.72 ? sky : pick < 0.86 ? lemon : pink;
      const br = big ? 0.95 : 0.5 + rnd() * 0.4;
      col[i * 3] = c.r * br; col[i * 3 + 1] = c.g * br; col[i * 3 + 2] = c.b * br;
      i++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    this.bgGeo = g;
    this.bgMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPx: { value: 1420 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: [
        'attribute float aPhase;',
        'attribute float aSize;',
        'attribute vec3 aColor;',
        'uniform float uTime;',
        'uniform float uPx;',
        'varying vec3 vColor;',
        'varying float vAlpha;',
        'void main() {',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  gl_Position = projectionMatrix * mv;',
        '  float tw = 0.58 + 0.42 * sin(uTime * (0.6 + aPhase * 0.5) + aPhase * 7.0);',
        '  gl_PointSize = aSize * uPx / max(0.5, -mv.z);',
        '  vColor = aColor;',
        '  vAlpha = tw;',
        '}',
      ].join('\n'),
      fragmentShader: [
        'varying vec3 vColor;',
        'varying float vAlpha;',
        'void main() {',
        '  float r = length(gl_PointCoord - vec2(0.5));',
        '  float a = smoothstep(0.5, 0.08, r);',
        '  gl_FragColor = vec4(vColor * vAlpha, a * vAlpha);',
        '  #include <colorspace_fragment>',
        '}',
      ].join('\n'),
    });
    this.bgPoints = new THREE.Points(g, this.bgMat);
    this.bgPoints.frustumCulled = false;
    this.bgPoints.renderOrder = 1;
    this.group.add(this.bgPoints);
  }

  // ------------------------------------------------------------ 基础陈设
  private addFurniture(k: Kit): void {
    // 星图桌（右前）
    k.group({ p: [1.95, 0, 1.15], r: [0, -0.55, 0] }, () => addChartTable(k));
    // 坐垫
    k.group({ p: [1.4, 0, 1.95], r: [0, -0.55, 0] }, () => addCushion(k, C.clothBlue, C.sky));
    k.group({ p: [-1.02, 0, 1.8], r: [0, 0.5, 0] }, () => addCushion(k, C.clothRed, C.coral));
    // 书架 1（左后贴墙）
    k.group({ p: pol(2.98, Math.PI + 0.95), r: [0, 0.95, 0] }, () => addBookshelf(k, 1.5, 1.82, 5, true));
    // 木梯（靠在书架右端）
    k.group({ p: [-1.46, 0, -1.7], r: [-0.35, 0.7, 0] }, () => addLadder(k));
    // 挂毯（后墙偏左）
    k.group({ p: pol(DECO_R, Math.PI + 0.4), r: [0, 0.4, 0] }, () => addTapestry(k));
    // 月相板（后墙偏右）
    k.group({ p: pol(DECO_R, Math.PI - 0.42, 2.02), r: [0, -0.42, 0] }, () => addMoonPlaque(k));
  }

  // ------------------------------------------------------------ 望远镜（主角）
  private buildTelescope(): void {
    // 叉臂与水平齿轮（随偏航旋转）
    const yk = new Kit(31);
    yk.add(disc(0.22, 0.06, 0.02, 20), C.goldDark, {}, { top: C.gold });
    tg(yk, 0.27, 0.036, C.goldDark, { p: [0, 0.055, 0], r: [Math.PI / 2, 0, 0] }, { top: C.gold }, 5, 22);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      px(yk, 0.065, 0.036, 0.07, C.bronze, { p: [Math.sin(a) * 0.315, 0.055, Math.cos(a) * 0.315], r: [0, a, 0] }, { top: C.goldDark });
    }
    for (const sx of [-1, 1]) {
      bx(yk, 0.08, 0.46, 0.17, C.goldDark, { p: [sx * 0.255, 0.25, 0], r: [0, 0, sx * -0.26] }, { top: C.gold, ao: 0.12 });
      cy(yk, 0.078, 0.078, 0.08, C.gold, { p: [sx * 0.305, 0.38, 0], r: [0, 0, Math.PI / 2] }, { top: C.lemon }, 12);
      sp(yk, 0.036, C.bronze, { p: [sx * 0.35, 0.38, 0] }, { top: C.gold }, 8, 6);
    }
    this.yawGroup = new THREE.Group();
    this.yawGroup.position.set(0, 1.07, 0);
    this.yawGroup.add(makeItemMesh(yk.build(), { receiveShadow: false }));

    // 侧面齿轮（俯仰时转动）
    const gk = new Kit(33);
    tg(gk, 0.125, 0.032, C.goldDark, { r: [0, Math.PI / 2, 0] }, { top: C.gold }, 5, 18);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      px(gk, 0.05, 0.034, 0.06, C.bronze, { p: [0, Math.sin(a) * 0.152, Math.cos(a) * 0.152], r: [-a, 0, 0] }, { top: C.goldDark });
    }
    cy(gk, 0.05, 0.05, 0.1, C.gold, { r: [0, 0, Math.PI / 2] }, { top: C.lemon }, 10);
    this.gearMesh = makeItemMesh(gk.build(), { receiveShadow: false });
    this.gearMesh.position.set(0.375, 0.38, 0);
    this.yawGroup.add(this.gearMesh);

    // 镜筒（随俯仰旋转）：+Z 是粗的物镜端，-Z 是细的目镜端
    const tk = new Kit(37);
    const az: V3 = [Math.PI / 2, 0, 0];
    cy(tk, 0.205, 0.15, 1.2, C.goldDark, { p: [0, 0, 0.05], r: az }, { top: C.gold, ao: 0.1 }, 18);
    tg(tk, 0.207, 0.026, C.goldDark, { p: [0, 0, 0.6] }, { top: C.gold }, 5, 22);
    tg(tk, 0.192, 0.022, C.goldDark, { p: [0, 0, 0.27] }, { top: C.gold }, 5, 20);
    tg(tk, 0.171, 0.02, C.goldDark, { p: [0, 0, -0.18] }, { top: C.gold }, 5, 20);
    cy(tk, 0.159, 0.159, 0.16, C.charcoal, { p: [0, 0, -0.43], r: az }, { top: C.slate, ao: 0.15 }, 16);
    cy(tk, 0.172, 0.172, 0.022, C.glassDark, { p: [0, 0, 0.645], r: az }, { top: C.sky }, 18);
    cy(tk, 0.058, 0.078, 0.14, C.goldDark, { p: [0, 0, -0.625], r: az }, { top: C.gold }, 12);
    cy(tk, 0.085, 0.06, 0.06, C.charcoal, { p: [0, 0, -0.725], r: az }, { top: C.slate }, 12);
    // 寻星镜
    cy(tk, 0.058, 0.05, 0.46, C.goldDark, { p: [0.15, 0.265, 0.08], r: az }, { top: C.gold }, 12);
    cy(tk, 0.064, 0.064, 0.04, C.bronze, { p: [0.15, 0.265, 0.3], r: az }, { top: C.gold }, 12);
    cy(tk, 0.036, 0.04, 0.07, C.charcoal, { p: [0.15, 0.265, -0.175], r: az }, { top: C.slate }, 10);
    bx(tk, 0.05, 0.14, 0.05, C.goldDark, { p: [0.135, 0.165, -0.05] }, { top: C.gold }, 0.02);
    bx(tk, 0.05, 0.12, 0.05, C.goldDark, { p: [0.135, 0.18, 0.21] }, { top: C.gold }, 0.02);
    // 调焦旋钮 + 镜筒上的金色装饰球
    cy(tk, 0.05, 0.05, 0.05, C.gold, { p: [0.175, -0.02, -0.36], r: [0, 0, Math.PI / 2] }, { top: C.lemon }, 10);
    sp(tk, 0.04, C.gold, { p: [0, 0.215, 0.56] }, { top: C.lemon }, 8, 6);

    this.pivot = new THREE.Group();
    this.pivot.position.set(0, 0.38, 0);
    this.pivot.add(makeItemMesh(tk.build(), { receiveShadow: false }));
    this.yawGroup.add(this.pivot);
    this.group.add(this.yawGroup);
    this.setAim(HOME_YAW, HOME_ELEV);
  }

  private setAim(yaw: number, elev: number): void {
    this.yawGroup.rotation.y = yaw;
    this.pivot.rotation.x = -elev;
    this.gearMesh.rotation.x = -(elev - HOME_ELEV) * 2.6;
  }

  private aimFor(c: ConDef): { yaw: number; elev: number } {
    const p = onDome(domeDir(c.da, c.e), DOME_R);
    const dx = p.x, dy = p.y - PIVOT_Y, dz = p.z;
    return { yaw: Math.atan2(dx, dz), elev: Math.atan2(dy, Math.hypot(dx, dz)) };
  }

  // ------------------------------------------------------------ 星座
  private initConstellations(): void {
    const mat = (o: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ vertexColors: true, ...o });
    const starMat = mat({});
    const lineMat = mat({ transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    this.cHaloMat = mat({ transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.cFlashMat = mat({ transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.cStars = new THREE.Mesh(new THREE.BufferGeometry(), starMat);
    this.cLine = new THREE.Mesh(new THREE.BufferGeometry(), lineMat);
    this.cHalo = new THREE.Mesh(new THREE.BufferGeometry(), this.cHaloMat);
    this.cFlash = new THREE.Mesh(new THREE.BufferGeometry(), this.cFlashMat);
    for (const m of [this.cLine, this.cStars, this.cFlash, this.cHalo]) {
      m.frustumCulled = false;
      this.group.add(m);
    }
    // 每个星座的一圈柔光（完整点亮时显示）
    for (let i = 0; i < CONS.length; i++) {
      const c = CONS[i];
      const am = mat({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), am);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.auras.push({ id: c.id, mesh, mat: am, phase: i * 1.37, built: false });
    }
  }

  private rebuildConstellations(): void {
    const sp: number[] = [], sc: number[] = [];
    const lp: number[] = [], lc: number[] = [];
    const hp: number[] = [], hc: number[] = [];
    const fp: number[] = [], fc: number[] = [];
    const litStar = new THREE.Color(C.lemon).lerp(new THREE.Color(C.gold), 0.3);
    const litGold = new THREE.Color(C.gold);
    const dimStar = new THREE.Color(C.slate).lerp(new THREE.Color(C.blue), 0.45).multiplyScalar(0.62);
    const hotLine = new THREE.Color(C.lemon).multiplyScalar(0.88);
    const dimLine = new THREE.Color(C.slate).lerp(new THREE.Color(C.blue), 0.5).multiplyScalar(0.55);
    const black = new THREE.Color(0x000000);
    for (const c of CONS) {
      const n = c.stars.length;
      const k = Math.max(0, Math.min(n, Math.round(this.lit[c.id] ?? 0)));
      const full = k >= n;
      for (let i = 0; i < n; i++) {
        const on = i < k;
        const [u, v] = c.stars[i];
        const d = conDir(c, u, v);
        const p = onDome(d, CON_R);
        // 二十面体（20 面 / 60 顶点）在星点尺寸下足够圆，比经纬球省 3/4 顶点
        const sg = new THREE.IcosahedronGeometry(on ? 0.048 : 0.028, 0);
        sg.translate(p.x, p.y, p.z);
        appendSolid(sp, sc, sg, on ? litStar : dimStar);
        if (on) {
          addHalo(hp, hc, d, 0.17, litGold.clone().multiplyScalar(0.24), black, 10);
          addHalo(hp, hc, d, 0.075, litStar.clone().multiplyScalar(0.85), new THREE.Color(0.1, 0.07, 0.02), 6);
          if (full) addHalo(fp, fc, d, 0.3, litGold.clone().multiplyScalar(0.2), black, 8);
        }
      }
      for (const [ia, ib] of c.edges) {
        const both = ia < k && ib < k;
        const a = conDir(c, c.stars[ia][0], c.stars[ia][1]);
        const b = conDir(c, c.stars[ib][0], c.stars[ib][1]);
        addArcStrip(lp, lc, a, b, LINE_R, both ? 0.012 : 0.0075, 5, both ? hotLine : dimLine, both ? hotLine : dimLine);
        if (full) {
          const g2 = litGold.clone().multiplyScalar(0.18);
          addArcStrip(fp, fc, a, b, LINE_R - 0.004, 0.022, 4, g2, g2);
        }
      }
      const au = this.auras.find((q) => q.id === c.id);
      if (au) {
        au.mesh.visible = full;
        // 柔光几何体按需生成：未点亮的星座不占顶点
        if (full && !au.built) { au.mesh.geometry.dispose(); au.mesh.geometry = buildAuraGeo(c); au.built = true; }
      }
    }
    const mk = (p: number[], cc: number[]): THREE.BufferGeometry => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
      return g;
    };
    this.cStars.geometry.dispose(); this.cStars.geometry = mk(sp, sc);
    this.cLine.geometry.dispose(); this.cLine.geometry = mk(lp, lc);
    this.cHalo.geometry.dispose(); this.cHalo.geometry = mk(hp, hc);
    this.cFlash.geometry.dispose(); this.cFlash.geometry = mk(fp, fc);
  }

  // ------------------------------------------------------------ 等级内容
  setLevel(level: number): void {
    const lv = Math.max(1, Math.min(3, Math.round(level || 1)));
    if (lv === this.level) return;
    this.level = lv;
    this.clearLevel();
    if (lv >= 2) this.buildLevel2();
    if (lv >= 3) this.buildLevel3();
  }

  private clearLevel(): void {
    this.lvlGroup.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        if (!m.userData.shared) m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const x of mats) if (x && x !== softMat && x !== glowMat) x.dispose();
      }
    });
    this.lvlGroup.clear();
    this.armRings = null;
    this.starLight = null;
    this.aurora = [];
  }

  /** 2 级：星象仪（缓慢转动）、第二座书架、墙上星图挂轴、更多星图与坐垫 */
  private buildLevel2(): void {
    const k = new Kit(71);
    // 星象仪底座 + 固定外圈（左前）
    k.group({ p: [-1.98, 0, 1.3], r: [0, 0.35, 0] }, () => addArmillaryStand(k));
    // 书架 2（右后贴墙）
    k.group({ p: pol(2.98, Math.PI - 1.02), r: [0, -1.02, 0] }, () => addBookshelf(k, 1.25, 1.72, 9, false));
    // 立式星图架（右后空地，朝向室内）
    k.group({ p: [1.22, 0, -1.38], r: [0, 0.42, 0] }, () => addChartEasel(k));
    // 靠在星图桌旁的卷轴
    k.group({ p: [1.3, 0, 1.38], r: [0, 0.5, 0] }, () => {
      cy(k, 0.04, 0.04, 0.66, C.woodPale, { p: [0, 0.33, 0], r: [0.3, 0, 0.12] }, { top: C.white, ao: 0.25 }, 10);
      cy(k, 0.045, 0.045, 0.06, C.clothYellow, { p: [0.02, 0.39, 0.055], r: [0.3, 0, 0.12] }, { top: C.lemon }, 10);
      cy(k, 0.045, 0.045, 0.06, C.clothRed, { p: [-0.01, 0.12, 0.02], r: [0.3, 0, 0.12] }, { top: C.coral }, 10);
    });
    // 坐垫（星象仪旁）
    k.group({ p: [-1.05, 0, 0.5], r: [0, 0.25, 0] }, () => addCushion(k, C.clothGreen, C.leafLight));
    this.lvlGroup.add(makeItemMesh(k.build(), { receiveShadow: false }));

    // 转动部分：浑天仪内圈 + 中心天球
    const rk = new Kit(73);
    tg(rk, 0.41, 0.024, C.gold, { r: [0.42, 0, 0] }, { top: C.lemon }, 5, 18);
    tg(rk, 0.37, 0.022, C.goldDark, { r: [-0.62, 0.3, 0.35] }, { top: C.gold }, 5, 18);
    tg(rk, 0.3, 0.02, C.bronze, { r: [1.25, 0.6, 0.1] }, { top: C.gold }, 5, 14);
    sp(rk, 0.085, C.goldDark, {}, { top: C.gold }, 8, 6);
    cy(rk, 0.014, 0.014, 0.86, C.bronze, { r: [0.42, 0, 0] }, { top: C.gold }, 6);
    this.armRings = new THREE.Group();
    this.armRings.position.set(-1.98, 1.2, 1.3);
    this.armRings.add(makeItemMesh(rk.build(), { receiveShadow: false }));
    this.lvlGroup.add(this.armRings);
  }

  /** 3 级：流动的极光、吊挂的星星灯、第二台小望远镜 */
  private buildLevel3(): void {
    // ---------- 极光（三条贴穹顶的光幕，缓慢摆动 + 明暗呼吸）
    // 范围收在默认镜头可见的穹顶窗口内（约 da ±55°），颜色走青绿/蓝紫，低亮度叠加
    const defs: Array<[number, number, number, number, number, number, number, number, number]> = [
      // da0, da1, e0, amp, half, low, high, sway, phase
      [-54, 4, 15, 3.5, 4.5, C.leafLight, C.cyan, 0.085, 0.3],
      [-14, 42, 21, 4.5, 4.5, C.cyan, C.violet, 0.075, 1.9],
      [-28, 34, 28, 3, 4, C.leafLight, C.cyan, 0.07, 3.4],
    ];
    for (const [a0, a1, e0, amp, half, cl, ch, sway, ph] of defs) {
      const g = buildAuroraGeo(a0, a1, e0, amp, half, new THREE.Color(cl), new THREE.Color(ch), ph);
      const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      this.lvlGroup.add(mesh);
      this.aurora.push({ mesh, mat: m, sway, phase: ph, base: 0.26, pulse: 0.08 });
    }

    // ---------- 吊挂的星星灯（细线从穹顶垂下）
    const k = new Kit(91);
    const lamps: Array<[number, number, number, number]> = [
      [-1.78, 2.62, -1.84, 1.0], [-1.02, 2.9, -2.32, 0.86], [1.14, 2.78, -2.3, 0.86], [1.86, 2.62, -1.72, 1.0],
    ];
    for (const [x, y, z, s] of lamps) {
      const rxz = Math.hypot(x, z);
      const anchorY = WALL_H + Math.sqrt(Math.max(0.01, DOME_R * DOME_R - rxz * rxz)) - 0.03;
      const topY = y + 0.2 * s;
      cy(k, 0.012, 0.012, Math.max(0.05, anchorY - topY), C.woodDark, { p: [x, (anchorY + topY) / 2, z] }, {}, 5);
      sp(k, 0.04, C.gold, { p: [x, anchorY - 0.03, z] }, { top: C.lemon }, 6, 4);
      cy(k, 0.04, 0.055, 0.05, C.goldDark, { p: [x, y + 0.185 * s, z] }, { top: C.gold }, 8);
      k.add(extrude(starPts(5, 0.155 * s, 0.07 * s), 0.055, 0.014), C.lantern, { p: [x, y, z] }, { glow: true, top: C.lemon });
      sp(k, 0.055 * s, C.lemon, { p: [x, y, z] }, { glow: true }, 6, 4);
    }
    this.lvlGroup.add(makeItemMesh(k.build(), { receiveShadow: false }));
    this.starLight = new THREE.PointLight(C.lantern, 1, 7, 2);
    this.starLight.position.set(0.1, 2.3, -1.5);
    this.lvlGroup.add(this.starLight);

    // ---------- 第二台小望远镜（复用已有物品几何体，共享资源不释放）
    const g = itemGeo('decor_telescope');
    const t = new THREE.Group();
    const tm = new THREE.Mesh(g.main, softMat);
    tm.castShadow = true; tm.receiveShadow = true; tm.userData.shared = true;
    t.add(tm);
    if (g.glow) { const gm = new THREE.Mesh(g.glow, glowMat); gm.userData.shared = true; t.add(gm); }
    t.position.set(2.62, 0, -0.12);
    t.rotation.y = 3.35;
    t.scale.setScalar(0.95);
    this.lvlGroup.add(t);
  }

  // ------------------------------------------------------------ 动态接口
  setConstellations(list: ConstellationView[]): void {
    const next: Record<string, number> = {};
    for (const item of list) {
      const def = CONS.find((c) => c.id === item.id);
      if (!def) continue;
      next[item.id] = Math.max(0, Math.min(def.stars.length, Math.round(item.lit)));
    }
    let changed = false;
    for (const c of CONS) if ((this.lit[c.id] ?? 0) !== (next[c.id] ?? 0)) changed = true;
    this.lit = next;
    if (changed) this.rebuildConstellations();
  }

  lookAt(id: string | null, progress = 1): void {
    const def = id ? CONS.find((c) => c.id === id) : undefined;
    if (!def) { this.setAim(HOME_YAW, HOME_ELEV); return; }
    const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 1));
    const e = p * p * (3 - 2 * p);
    const tgt = this.aimFor(def);
    let dy = tgt.yaw - HOME_YAW;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.setAim(HOME_YAW + dy * e, HOME_ELEV + (tgt.elev - HOME_ELEV) * e);
  }

  debug(q: URLSearchParams): void {
    const raw = q.get('lit');
    const n = raw === null || raw === '' ? 0 : Math.max(0, Math.min(7, Math.round(Number(raw)) || 0));
    this.setConstellations(CONS.map((c) => ({ id: c.id, name: c.name, lit: n, total: c.stars.length })));
    const look = q.get('look');
    if (look) this.lookAt(look, 1);
  }

  update(_dt: number, t: number, night: number): void {
    // 穹顶始终是夜空：白天略亮、夜晚更深
    this.domeMat.color.setScalar(1.04 - 0.24 * night);
    this.bgMat.uniforms.uTime.value = t;
    // 点亮星的光晕与完成星座的柔光呼吸
    this.cHaloMat.opacity = 0.52 + 0.08 * Math.sin(t * 1.1);
    this.cFlashMat.opacity = 0.1 + 0.06 * Math.sin(t * 1.4);
    for (const a of this.auras) if (a.mesh.visible) a.mat.opacity = 0.2 + 0.08 * Math.sin(t * 1.25 + a.phase);
    // 台灯 / 星星灯随夜晚变亮
    this.lampLight.intensity = 0.25 + 5.2 * night;
    if (this.starLight) this.starLight.intensity = 0.15 + 3.2 * night;
    // 星象仪缓慢转动
    if (this.armRings) this.armRings.rotation.y = t * 0.28;
    // 极光缓慢流动
    for (const au of this.aurora) {
      au.mesh.rotation.y = au.sway * Math.sin(t * 0.12 + au.phase);
      au.mat.opacity = au.base + au.pulse * Math.sin(t * 0.38 + au.phase * 1.7);
    }
  }

  dispose(): void {
    this.clearLevel();
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        if (!m.userData.shared) m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const x of mats) if (x && x !== softMat && x !== glowMat) x.dispose();
      }
    });
    this.bgGeo.dispose();
    this.bgMat.dispose();
    this.group.clear();
  }
}

export default function create(): ObservatoryRoom {
  return new Observatory();
}
