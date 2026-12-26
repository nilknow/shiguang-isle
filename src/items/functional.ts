// 功能建筑（书房 / 花房 / 咖啡馆 / 观星室）：可以“进入”的建筑外观，每座 3 个升级外观（level 1 / 2 / 3）。
// 约定：正面（门）朝 +Z，占地 3×3（X/Z 都不超出 ±1.5，屋檐/招牌外探 ≤0.15），底部落在 y=0，每级 ≤ 28,000 顶点。
// 说明：共享的 doorUnit / windowUnit / gableRoof 每个约 8,076 / 7,056 / 12,060 顶点，为了让 3 级外观也留在预算内，
// 这里沿用 buildings.ts 的思路，用同造型、低分段的本地轻量门窗/屋顶实现（圆角盒 seg=1 为 324 顶点，球 10×8 为 420 顶点）。
import type { ItemDef } from './types';
import type { Kit, V3, Col, Xf, AddOpts } from '../gfx/geo';
import { box, sph, cyl, cone, tor, lathe, extrude, archPts, starPts, tube } from '../gfx/geo';
import { C, shade } from '../gfx/palette';

// ================================================================ 本地建模小工具
/** 圆角盒（1 段倒角：324 顶点） */
const bx = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}, r = 0.05, seg = 1) =>
  k.add(box(w, h, d, r, seg), c, xf, o);
/** 球 10×8（420 顶点） */
const sp = (k: Kit, r: number, c: Col, xf: Xf = {}, o: AddOpts = {}, ws = 10, hs = 8) => k.add(sph(r, ws, hs), c, xf, o);
/** 小球 6×4（108 顶点）：花苞、灯泡、小装饰 */
const dot = (k: Kit, r: number, c: Col, xf: Xf = {}, o: AddOpts = {}) => k.add(sph(r, 6, 4), c, xf, o);
/** 圆柱（默认 12 段：144 顶点） */
const cy = (k: Kit, rt: number, rb: number, h: number, c: Col, xf: Xf = {}, o: AddOpts = {}, seg = 12) =>
  k.add(cyl(rt, rb, h, seg), c, xf, o);
/** 圆锥 */
const cn = (k: Kit, r: number, h: number, c: Col, xf: Xf = {}, o: AddOpts = {}, seg = 10) => k.add(cone(r, h, seg), c, xf, o);
/** 圆环 */
const ring = (k: Kit, R: number, r: number, c: Col, xf: Xf = {}, o: AddOpts = {}, rs = 4, ts = 12, arc = Math.PI * 2) =>
  k.add(tor(R, r, rs, ts, arc), c, xf, o);

/** 两点之间的水平圆杆（栏杆、扶手） */
function rail(k: Kit, a: [number, number], b: [number, number], y: number, r: number, c: Col, o: AddOpts = {}, seg = 8) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  cy(k, r, r, Math.hypot(dx, dz), c, { p: [(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2], r: [0, Math.atan2(-dz, dx), Math.PI / 2] }, o, seg);
}
/** 竖直小柱（6 段，72 顶点） */
const post = (k: Kit, x: number, y: number, z: number, h: number, r: number, c: Col, o: AddOpts = {}) =>
  cy(k, r, r * 1.15, h, c, { p: [x, y, z], b: true }, o, 6);

/** 一排高矮不一的书脊（阶梯轮廓一次挤出，约 580 顶点） */
function bookSpines(k: Kit, x: number, y: number, z: number, w: number, h: number, c: Col, hs: number[]) {
  const n = hs.length, bw = w / n;
  const pts: Array<[number, number]> = [[-w / 2, 0], [w / 2, 0]];
  for (let i = n - 1; i >= 0; i--) {
    const xr = -w / 2 + (i + 1) * bw, xl = -w / 2 + i * bw, t = h * hs[i];
    pts.push([xr, t], [xl, t]);
  }
  k.add(extrude(pts, 0.06, 0.012), c, { p: [x, y, z] }, { top: shade(c as number, 0.2) });
}

/** 轻量窗（与共享 windowUnit 同比例），p 为窗中心（贴墙），朝 +Z。books：窗内透出书架；box：窗台花箱 */
function win(k: Kit, p: V3, w = 0.5, h = 0.52, o: { frame?: Col; box?: boolean; flowers?: Col; books?: boolean; sill?: boolean; bar?: boolean; vbar?: boolean; hbar?: boolean } = {}) {
  const frame = o.frame ?? C.woodWhite;
  k.group({ p }, () => {
    bx(k, w + 0.1, h + 0.1, 0.08, frame, {}, { top: shade(frame as number, 0.16) }, 0.03);
    bx(k, w, h, 0.05, C.lantern, { p: [0, 0, 0.03] }, { glow: 'glass' }, 0.02);
    if (o.books) {
      // 隔着玻璃看到的书架：中间一块隔板 + 上下两排高矮不一的书脊
      bx(k, w - 0.02, 0.045, 0.05, frame, { p: [0, 0.01, 0.06] }, {}, 0.012);
      bookSpines(k, -w * 0.02, 0.035, 0.064, w * 0.86, h * 0.36, C.coral, [0.82, 0.58, 0.95, 0.66, 0.78]);
      bookSpines(k, w * 0.02, -h * 0.44, 0.064, w * 0.84, h * 0.36, C.doorBlue, [0.6, 0.88, 0.7, 0.84, 0.56]);
    } else if (o.bar !== false) {
      if (o.vbar !== false) bx(k, 0.035, h, 0.03, frame, { p: [0, 0, 0.06] }, {}, 0.012);
      if (o.hbar !== false) bx(k, w, 0.035, 0.03, frame, { p: [0, 0, 0.06] }, {}, 0.012);
    }
    if (o.sill !== false) bx(k, w + 0.2, 0.06, 0.16, frame, { p: [0, -h / 2 - 0.05, 0.05] }, { top: shade(frame as number, 0.12) }, 0.025);
    if (o.box) {
      // 窗台花箱
      bx(k, w + 0.02, 0.13, 0.16, C.wood, { p: [0, -h / 2 - 0.16, 0.1] }, { top: C.woodLight, ao: 0.2 }, 0.03);
      const fc = o.flowers ?? C.pink;
      for (let i = 0; i < 3; i++) {
        const x = -w / 2 + 0.09 + (i * (w - 0.16)) / 2;
        dot(k, 0.062, C.leaf, { p: [x - 0.03, -h / 2 - 0.07, 0.12], s: [1.1, 0.85, 0.8] }, { top: C.leafLight });
        dot(k, 0.052, i % 2 ? fc : C.yellow, { p: [x + 0.03, -h / 2 - 0.045 + (i % 2) * 0.02, 0.14] }, { top: C.lemon });
      }
    }
  });
}

/** 圆窗（圆环 + 发光玻璃），朝 +Z，可用 rot 转向 */
function roundWin(k: Kit, p: V3, r = 0.12, frame: Col = C.woodWhite, rot: V3 = [0, 0, 0]) {
  k.group({ p, r: rot }, () => {
    ring(k, r + 0.015, 0.032, frame, {}, { top: shade(frame as number, 0.18) }, 4, 10);
    sp(k, r, C.lantern, { s: [1, 1, 0.34] }, { glow: 'glass' }, 8, 6);
  });
}

/** 轻量拱门（深色门板 + 浅色门框 + 木纹 + 把手），p 为门的底部中心（贴墙），朝 +Z */
function archDoor(k: Kit, p: V3, w = 0.55, h = 0.95, color: Col = C.door, o: { frame?: Col; knob?: Col } = {}) {
  const frame = o.frame ?? C.woodWhite;
  k.group({ p }, () => {
    k.add(extrude(archPts(w + 0.13, h + 0.08), 0.09, 0.024), frame, {}, { top: shade(frame as number, 0.18) });
    k.add(extrude(archPts(w, h), 0.06, 0.016), color, { p: [0, 0, 0.036] }, { top: shade(color as number, 0.14), ao: 0.22 });
    const gr = shade(color as number, -0.24);
    bx(k, 0.016, h * 0.82, 0.02, gr, { p: [-w * 0.17, h * 0.45, 0.07] }, {}, 0.007);
    bx(k, 0.016, h * 0.82, 0.02, gr, { p: [w * 0.17, h * 0.45, 0.07] }, {}, 0.007);
    dot(k, 0.042, o.knob ?? C.gold, { p: [w * 0.31, h * 0.44, 0.082] });
  });
}

/** 方门：圆角矩形门框 + 深色门板 + 把手，p 为门的底部中心（贴墙），朝 +Z；o.win 时门上半部分嵌发光玻璃 */
function flatDoor(k: Kit, p: V3, w = 0.52, h = 0.9, color: Col = C.door, o: { frame?: Col; knob?: Col; win?: boolean } = {}) {
  const frame = o.frame ?? C.woodWhite;
  k.group({ p }, () => {
    bx(k, w + 0.14, h + 0.1, 0.09, frame, { p: [0, h / 2, 0] }, { top: shade(frame as number, 0.2) }, 0.035);
    bx(k, w, h, 0.06, color, { p: [0, h / 2, 0.035] }, { top: shade(color as number, 0.14), ao: 0.22 }, 0.025);
    if (o.win) {
      bx(k, w * 0.62, h * 0.34, 0.045, C.lantern, { p: [0, h * 0.68, 0.06] }, { glow: 'glass' }, 0.015);
      bx(k, 0.028, h * 0.34, 0.025, frame, { p: [0, h * 0.68, 0.078] }, {}, 0.01);
    }
    bx(k, 0.03, h * 0.46, 0.025, shade(color as number, -0.2), { p: [0, h * 0.37, 0.068] }, {}, 0.01);
    dot(k, 0.038, o.knob ?? C.gold, { p: [w * 0.33, h * 0.46, 0.08] });
  });
}

/** 玻璃门（白框 + 大玻璃），p 为底部中心 */
function glassDoor(k: Kit, p: V3, w = 0.42, h = 0.68, frame: Col = C.woodWhite) {
  k.group({ p }, () => {
    bx(k, w + 0.12, h + 0.08, 0.07, frame, { p: [0, h / 2, 0] }, { top: shade(frame as number, 0.2) }, 0.03);
    bx(k, w, h, 0.05, C.lantern, { p: [0, h / 2, 0.03] }, { glow: 'glass' }, 0.02);
    dot(k, 0.03, C.gold, { p: [w * 0.34, h * 0.46, 0.07] });
  });
}

/** 人字屋顶（山墙朝 ±Z，屋脊沿 Z）的轻量版 */
function roofGable(k: Kit, w: number, d: number, h: number, color: Col, o: { y?: number; overhang?: number; rows?: number } = {}) {
  const ov = o.overhang ?? 0.18, rows = o.rows ?? 3;
  const W = w + ov * 2, D = d + ov * 2;
  const slope = Math.atan2(h, W / 2), len = Math.hypot(h, W / 2);
  const dark = shade(color as number, -0.14), hi = shade(color as number, 0.14);
  k.group({ p: [0, o.y ?? 0, 0] }, () => {
    k.add(extrude([[-W / 2, 0], [W / 2, 0], [0, h]], D, 0.045), color, {}, { top: hi, ao: 0.24 });
    for (let i = 0; i < rows; i++) {
      const t = (i + 0.5) / rows;
      bx(k, (len / rows) * 1.28, 0.07, D + 0.07, color, { p: [(W / 2) * (1 - t) + 0.02, h * t + 0.035, 0], r: [0, 0, -slope], mirror: true }, { jit: 0.1, top: hi }, 0.03);
    }
    cy(k, 0.085, 0.085, D - 0.05, dark, { p: [0, h + 0.025, 0], r: [Math.PI / 2, 0, 0] }, {}, 10);
    for (const sz of [-1, 1]) sp(k, 0.085, dark, { p: [0, h + 0.025, (sz * (D + 0.02)) / 2] }, {}, 8, 6);
  });
}

/** 小花：短茎 + 叶 + 花头（约 410 顶点） */
function bloom(k: Kit, p: V3, c: Col, top: Col, h = 0.2, r = 0.06) {
  cy(k, 0.016, 0.024, h, C.leafDark, { p, b: true }, {}, 5);
  dot(k, 0.045, C.leafLight, { p: [p[0] + 0.04, p[1] + h * 0.42, p[2] + 0.015], s: [1.1, 0.45, 0.8] });
  sp(k, r, c, { p: [p[0], p[1] + h + r * 0.45, p[2]] }, { top }, 8, 6);
}
/** 草丛（几根小锥叶，很便宜） */
function grass(k: Kit, p: V3, n = 4, h = 0.14, c: Col = C.grassDark, top: Col = C.grassLight) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + k.rnd() * 0.9, d = 0.025 + (i % 2) * 0.03;
    cn(k, 0.026, h * (0.7 + k.rnd() * 0.5), c, { p: [p[0] + Math.cos(a) * d, p[1], p[2] + Math.sin(a) * d], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], b: true }, { top }, 5);
  }
}
/** 小灌木 */
function bush(k: Kit, p: V3, r = 0.2, c: Col = C.leafDark, top: Col = C.leafLight) {
  sp(k, r, c, { p: [p[0], p[1] + r * 0.68, p[2]], s: [1.15, 0.85, 1.05] }, { top, ao: 0.25 }, 8, 6);
  dot(k, r * 0.68, c, { p: [p[0] + r * 0.55, p[1] + r * 0.5, p[2] + r * 0.3] }, { top });
}
/** 陶盆 + 盆沿（约 240 顶点）；p 为盆底中心 */
function pot(k: Kit, p: V3, r = 0.12, h = 0.18, c: Col = C.coral) {
  cy(k, r, r * 0.74, h, c, { p, b: true }, { top: shade(c as number, 0.18), ao: 0.25 }, 10);
  cy(k, r * 1.14, r * 1.08, h * 0.22, c, { p: [p[0], p[1] + h * 0.9, p[2]] }, { top: shade(c as number, 0.3) }, 10);
}
/** 盆栽：陶盆 + 绿叶球 + 花点 */
function potPlant(k: Kit, p: V3, r = 0.1, h = 0.15, fc: Col = C.pink, n = 2) {
  pot(k, p, r, h, C.coral);
  const y = p[1] + h * 1.0;
  sp(k, r * 1.25, C.leaf, { p: [p[0], y + r * 0.7, p[2]], s: [1, 0.9, 1] }, { top: C.leafLight, ao: 0.15 }, 8, 6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + 0.6;
    dot(k, r * 0.5, i % 2 ? fc : C.yellow, { p: [p[0] + Math.cos(a) * r * 0.7, y + r * 1.25 + (i % 2) * 0.03, p[2] + Math.sin(a) * r * 0.7] }, { top: C.lemon });
  }
}
/** 常春藤：沿一串控制点贴墙铺小叶片 */
function ivy(k: Kit, pts: V3[], n = 7, leaf = 0.08, c: Col = C.leafDark, top: Col = C.leafLight) {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), f = t * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(f)), u = f - j;
    const x = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, y = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u, z = pts[j][2] + (pts[j + 1][2] - pts[j][2]) * u;
    const r = leaf * (0.8 + (i % 3) * 0.22);
    dot(k, r, i % 2 ? c : C.leaf, { p: [x + Math.sin(i * 2.1) * 0.05, y, z], s: [1.15, 0.95, 0.42], r: [0, 0, (i % 3 - 1) * 0.5] }, { top });
  }
}
/** 一串悬挂的灯泡（串灯）：沿两点间的下垂曲线排布发光小球 */
function stringLights(k: Kit, a: V3, b: V3, sag = 0.16, n = 5, bulbR = 0.036, bulbC: Col = C.lemon) {
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = Math.sin(t * Math.PI);
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * s, a[2] + (b[2] - a[2]) * t]);
  }
  k.add(tube(pts, 0.012, n * 2, 4), C.iron, {});
  for (let i = 1; i < n; i++) { const q = pts[i]; dot(k, bulbR, bulbC, { p: [q[0], q[1] - bulbR * 0.9, q[2]] }, { glow: true }); }
}
/** 一团团的蒸汽（由下而上渐大、左右轻摆） */
function puffs(k: Kit, x: number, y: number, z: number, n = 4, s = 1, c: Col = C.white) {
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1);
    sp(k, (0.055 + 0.075 * t) * s, c, { p: [x + Math.sin(i * 1.7 + x) * 0.075 * s, y + (0.13 + i * 0.16) * s, z + Math.cos(i * 1.3) * 0.04 * s] }, { top: C.snow, ao: 0.08 }, 8, 6);
  }
}
/** 发光五角星（星形挤出片），p 为星心 */
function star(k: Kit, p: V3, R = 0.1, c: Col = C.lemon, o: AddOpts = { glow: true, top: C.white }, yaw = 0, tilt = 0) {
  k.add(extrude(starPts(5, R, R * 0.46), 0.05, 0.014), c, { p, r: [tilt, yaw, 0] }, o);
}

// ================================================================ 1 书房 study
function buildStudy(k: Kit, level: number) {
  const L = Math.max(1, Math.min(3, level));
  const Y0 = 0.14, W = 1.9, D = 1.7, H = 1.36, RH = 0.92;
  const H2 = L >= 3 ? 0.56 : 0;      // 3 级：加出来的阁楼层层高
  const YT = Y0 + H + H2;             // 山墙底 / 屋檐高
  const ZF = D / 2;                   // 前墙 z = 0.85
  const roofC: Col = C.roofBlue, roofHi = shade(C.roofBlue, 0.16);

  // ---- 石基 + 暖色墙体 + 木构架
  bx(k, W + 0.2, Y0, D + 0.2, C.stone, { b: true }, { top: C.stoneLight, ao: 0.22, jit: 0.05 }, 0.055);
  bx(k, W, H, D, C.wallWarm, { p: [0, Y0, 0], b: true }, { top: C.wall, ao: 0.14 }, 0.055);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    bx(k, 0.1, H, 0.1, C.woodDark, { p: [sx * (W / 2), Y0, sz * (D / 2)], b: true }, { top: C.wood, ao: 0.2 }, 0.035);
  bx(k, W + 0.06, 0.085, D + 0.06, C.woodDark, { p: [0, Y0 + H - 0.045, 0] }, { top: C.wood }, 0.03);

  // ---- 3 级：二层小阁楼（木板墙 + 白木阳台 + 串灯）
  if (H2 > 0) {
    const W2 = W - 0.14, D2 = D - 0.14, YL = Y0 + H;
    bx(k, W2, H2, D2, C.woodLight, { p: [0, YL, 0], b: true }, { top: C.woodPale, ao: 0.16 }, 0.05);
    bx(k, W2 + 0.04, 0.035, D2 + 0.04, C.wood, { p: [0, YL + H2 * 0.56, 0] }, { top: C.woodLight }, 0.016);
    // 阁楼正面玻璃门（发光）
    const z2 = D2 / 2 + 0.01;
    bx(k, 0.48, 0.44, 0.07, C.woodWhite, { p: [0.12, YL + 0.27, z2] }, { top: C.white }, 0.03);
    bx(k, 0.34, 0.3, 0.05, C.lantern, { p: [0.12, YL + 0.27, z2 + 0.03] }, { glow: 'glass' }, 0.02);
    // 阳台
    const YB = YL + 0.09, zf = ZF + 0.02, zo = ZF + 0.44;
    bx(k, 1.3, 0.075, zo - zf, C.wood, { p: [0, YB, (zf + zo) / 2] }, { top: C.woodLight, ao: 0.2 }, 0.03);
    rail(k, [-0.6, zo], [0.6, zo], YB + 0.34, 0.028, C.woodWhite, { top: C.white }, 8);
    rail(k, [-0.6, zo], [-0.6, zf], YB + 0.34, 0.028, C.woodWhite, { top: C.white }, 8);
    rail(k, [0.6, zo], [0.6, zf], YB + 0.34, 0.028, C.woodWhite, { top: C.white }, 8);
    for (let i = 0; i < 5; i++) post(k, -0.52 + i * 0.26, YB + 0.035, zo, 0.33, 0.022, C.woodWhite, { top: C.white });
    // 阳台小盆栽（盆 + 叶团 + 一朵花）
    for (const [px, fc] of [[-0.44, C.pink], [0.44, C.yellow]] as Array<[number, Col]>) {
      pot(k, [px, YB + 0.04, zo - 0.13], 0.075, 0.11, C.coral);
      dot(k, 0.085, C.leaf, { p: [px, YB + 0.18, zo - 0.13], s: [1.3, 0.9, 1.15] }, { top: C.leafLight });
      dot(k, 0.045, fc, { p: [px + 0.05, YB + 0.24, zo - 0.13] }, { top: C.lemon });
    }
    // 阁楼侧小圆窗
    roundWin(k, [W2 / 2, YL + 0.27, -0.12], 0.095, C.woodWhite, [0, Math.PI / 2, 0]);
    // 串灯：阳台两角 → 山墙尖
    const pk: V3 = [0, YT + RH - 0.18, ZF + 0.2];
    stringLights(k, [-0.58, YB + 0.4, zo], pk, 0.1, 4);
    stringLights(k, [0.58, YB + 0.4, zo], pk, 0.1, 4);
  }

  // ---- 蓝色人字屋顶（实心三角坡体，正面山墙面在 z = Dt/2 + 0.18）
  const Wt = H2 > 0 ? W - 0.14 : W, Dt = H2 > 0 ? D - 0.14 : D;
  roofGable(k, Wt, Dt, RH, roofC, { y: YT, overhang: 0.18, rows: L >= 3 ? 2 : 3 });

  // ---- 正面山墙上的“打开的书”招牌（书封 + 两页书页 + 书脊 + 书签带，挂在屋顶正面之外）
  const bY = YT + 0.37, bZ = Dt / 2 + 0.18 + 0.05;
  bx(k, 0.58, 0.25, 0.05, C.red, { p: [0, bY, bZ - 0.01] }, { top: C.coral, ao: 0.15 }, 0.035);
  bx(k, 0.25, 0.215, 0.055, C.white, { p: [-0.125, bY + 0.005, bZ + 0.03], r: [0, 0, -0.2] }, { top: C.snow }, 0.028);
  bx(k, 0.25, 0.215, 0.055, C.white, { p: [0.125, bY + 0.005, bZ + 0.03], r: [0, 0, 0.2] }, { top: C.snow }, 0.028);
  cy(k, 0.022, 0.03, 0.25, C.goldDark, { p: [0, bY, bZ + 0.05] }, { top: C.gold }, 8);
  bx(k, 0.032, 0.1, 0.02, C.gold, { p: [0.035, bY - 0.135, bZ + 0.055] }, { top: C.lemon }, 0.01);

  // ---- 拱门 + 台阶
  archDoor(k, [-0.46, Y0, ZF], 0.52, 0.9, C.doorTeal, { frame: C.woodWhite });
  if (L >= 2) {
    bx(k, 0.9, 0.15, 0.2, C.stoneLight, { p: [-0.46, 0.075, ZF + 0.17] }, { top: C.white, ao: 0.12 }, 0.035);
    bx(k, 0.76, 0.075, 0.22, C.stoneLight, { p: [-0.46, 0.0375, ZF + 0.38] }, { top: C.white, ao: 0.12 }, 0.035);
  } else {
    bx(k, 0.86, 0.09, 0.34, C.stoneLight, { p: [-0.46, 0.045, ZF + 0.22] }, { top: C.white, ao: 0.12 }, 0.035);
  }

  // ---- 门口的阅读灯（小灯柱 + 发光灯罩 + 蓝顶帽）
  const lx = -0.95, lz = 1.08;
  cy(k, 0.075, 0.1, 0.07, C.iron, { p: [lx, 0, lz], b: true }, {}, 10);
  cy(k, 0.024, 0.03, 0.66, C.iron, { p: [lx, 0.05, lz], b: true }, { top: C.ironLight }, 8);
  sp(k, 0.095, C.lantern, { p: [lx, 0.8, lz], s: [1, 1.15, 1] }, { glow: true }, 10, 8);
  cn(k, 0.12, 0.1, roofC, { p: [lx, 0.95, lz] }, { top: roofHi }, 10);
  dot(k, 0.032, C.gold, { p: [lx, 1.02, lz] });

  // ---- 大书房窗（窗内透出书架）
  win(k, [0.48, Y0 + 0.74, ZF], 0.68, 0.62, { books: true, box: L >= 2, flowers: C.pink });
  // 窗台小盆栽
  potPlant(k, [0.78, Y0 + 0.41, ZF + 0.12], 0.06, 0.09, C.yellow, 2);
  // 右侧窗（朝 +X）
  k.group({ p: [W / 2, Y0 + 0.74, -0.2], r: [0, Math.PI / 2, 0] }, () => win(k, [0, 0, 0], 0.44, 0.46, { vbar: false }));

  // ---- 砖烟囱 + 炊烟
  const chX = 0.58, chZ = -0.42, chY = YT + 0.24;
  bx(k, 0.3, 0.74, 0.3, C.brick, { p: [chX, chY, chZ], b: true }, { top: shade(C.brick, -0.1), ao: 0.15, jit: 0.05 }, 0.04);
  bx(k, 0.38, 0.09, 0.38, C.stoneLight, { p: [chX, chY + 0.74, chZ], b: true }, { top: C.white }, 0.03);
  cy(k, 0.08, 0.095, 0.1, C.charcoal, { p: [chX, chY + 0.82, chZ], b: true }, {}, 10);
  dot(k, 0.07, C.white, { p: [chX + 0.02, chY + 1.05, chZ] }, { top: C.snow });
  dot(k, 0.1, C.white, { p: [chX + 0.11, chY + 1.22, chZ - 0.03] }, { top: C.snow });

  // ---- 左前墙角的常春藤
  const iz = ZF + 0.065;
  const ivyPts: V3[] = [[-0.86, 0.08, iz], [-0.8, 0.5, iz], [-0.87, 0.92, iz], [-0.76, 1.26, iz], [-0.6, 1.44, iz]];
  ivy(k, ivyPts, 7, 0.09);

  // ---- 墙脚的小花与草
  grass(k, [-0.2, 0, ZF + 0.2], 3, 0.13);
  grass(k, [0.28, 0, ZF + 0.16], 3, 0.12);
  bloom(k, [0.88, 0, ZF + 0.26], C.pink, C.sakuraLight, 0.17, 0.06);
  bloom(k, [0.96, 0, ZF + 0.13], C.yellow, C.lemon, 0.13, 0.05);

  // ---- 2 级：侧翼阅览角 + 老虎窗 + 门口花箱 + 屋脊风向标
  if (L >= 2) {
    bx(k, 0.5, 0.98, 1.08, C.wallWarm, { p: [1.19, 0.1, 0.3], b: true }, { top: C.wall, ao: 0.18 }, 0.05);
    bx(k, 0.56, 0.08, 1.16, C.woodDark, { p: [1.19, 1.01, 0.3] }, { top: C.wood }, 0.03);
    bx(k, 0.6, 0.08, 1.28, roofC, { p: [1.16, 1.1, 0.3], r: [0, 0, -0.34] }, { top: roofHi, ao: 0.15, jit: 0.03 }, 0.035);
    win(k, [1.19, 0.66, 0.84], 0.28, 0.34, { frame: C.woodWhite, sill: true, vbar: false });

    // 窗下地面花箱
    bx(k, 0.52, 0.16, 0.17, C.wood, { p: [0.52, 0.08, ZF + 0.24] }, { top: C.woodLight, ao: 0.2 }, 0.035);
    for (let i = 0; i < 3; i++) {
      if (i !== 1) dot(k, 0.06, C.leaf, { p: [0.37 + i * 0.15, 0.2, ZF + 0.25], s: [1.1, 0.9, 0.85] }, { top: C.leafLight });
      dot(k, 0.056, [C.pink, C.yellow, C.coral][i], { p: [0.4 + i * 0.15, 0.25 + (i % 2) * 0.02, ZF + 0.27] }, { top: C.lemon });
    }

    // 老虎窗（右侧屋面，朝 +X）
    k.group({ p: [0.68, YT + 0.03, -0.18], r: [0, Math.PI / 2, 0] }, () => {
      bx(k, 0.46, 0.6, 0.56, C.wall, { p: [0, 0.32, 0] }, { top: C.white, ao: 0.15 }, 0.04);
      roundWin(k, [0, 0.38, 0.29], 0.09);
      bx(k, 0.36, 0.07, 0.64, roofC, { p: [-0.13, 0.65, 0.02], r: [0, 0, 0.72] }, { top: roofHi }, 0.03);
      bx(k, 0.36, 0.07, 0.64, roofC, { p: [0.13, 0.65, 0.02], r: [0, 0, -0.72] }, { top: roofHi }, 0.03);
      dot(k, 0.05, C.gold, { p: [0, 0.8, 0.02] });
    });

    // 屋脊风向标（箭头 + 十字杆）
    const vy = YT + RH + 0.02, vz = ZF - 0.22;
    cy(k, 0.018, 0.026, 0.32, C.iron, { p: [0, vy, vz], b: true }, {}, 6);
    bx(k, 0.36, 0.026, 0.026, C.gold, { p: [0.02, vy + 0.27, vz] }, { top: C.lemon }, 0.01);
    cn(k, 0.05, 0.11, C.gold, { p: [0.25, vy + 0.27, vz], r: [0, 0, -Math.PI / 2] }, { top: C.lemon }, 6);
    bx(k, 0.026, 0.02, 0.2, C.gold, { p: [0, vy + 0.2, vz] }, {}, 0.008);
    dot(k, 0.032, C.gold, { p: [0, vy + 0.36, vz] });
  }

}

// ================================================================ 2 花房 greenhouse
function buildGreenhouse(k: Kit, level: number) {
  const L = Math.max(1, Math.min(3, level));
  const Y0 = 0.12, W = 2.04, D = 1.64, H = 1.06, RH = 0.84;
  const YG = Y0 + H;                 // 玻璃墙顶 = 1.18
  const ZF = D / 2;                  // 前墙 z = 0.82
  const WH: Col = C.woodWhite, WHi: Col = C.white;
  const slope = Math.atan2(RH, W / 2), slen = Math.hypot(RH, W / 2);
  const glassC: Col = C.lantern;

  // ---- 石基 + 白色矮墙
  bx(k, W + 0.24, Y0, D + 0.24, C.stone, { b: true }, { top: C.stoneLight, ao: 0.2 }, 0.05);
  bx(k, W, 0.36, D, WH, { p: [0, Y0, 0], b: true }, { top: WHi, ao: 0.18 }, 0.05);
  bx(k, W + 0.07, 0.055, D + 0.07, C.woodPale, { p: [0, Y0 + 0.36, 0] }, { top: WHi }, 0.025);

  // ---- 白色立柱 + 顶梁
  const PY = Y0 + 0.36, PH = H - 0.36 - 0.02;
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    bx(k, 0.1, PH, 0.1, WH, { p: [sx * (W / 2 - 0.04), PY, sz * (ZF - 0.04)], b: true }, { top: WHi, ao: 0.12 }, 0.035);
  for (const sx of [-1, 1]) bx(k, 0.1, PH, 0.1, WH, { p: [sx * (W / 2 - 0.04), PY, 0], b: true }, { top: WHi, ao: 0.12 }, 0.035);
  bx(k, W + 0.12, 0.085, 0.12, WH, { p: [0, YG, ZF] }, { top: WHi }, 0.035);
  bx(k, W + 0.12, 0.085, 0.12, WH, { p: [0, YG, -ZF] }, { top: WHi }, 0.035);
  for (const sx of [-1, 1]) bx(k, 0.12, 0.085, D + 0.12, WH, { p: [sx * (W / 2), YG, 0] }, { top: WHi }, 0.035);

  // ---- 大面积玻璃墙（发光玻璃：白天淡蓝、夜晚暖光）
  const GY = Y0 + 0.36 + PH / 2, GH = PH - 0.04;
  bx(k, 1.07, GH, 0.05, glassC, { p: [0.435, GY, ZF] }, { glow: 'glass' }, 0.02);
  bx(k, 0.25, GH, 0.05, glassC, { p: [-0.83, GY, ZF] }, { glow: 'glass' }, 0.02);
  for (const sx of [-1, 1]) bx(k, 0.05, GH, D - 0.12, glassC, { p: [sx * W / 2, GY, 0] }, { glow: 'glass' }, 0.02);
  bx(k, W - 0.12, GH, 0.05, glassC, { p: [0, GY, -ZF] }, { glow: 'glass' }, 0.02);

  // ---- 玻璃人字屋顶：玻璃坡面 + 白色椽条 + 屋脊
  for (const sx of [-1, 1]) {
    const ang = -sx * slope, nx = sx * Math.sin(slope), ny = Math.cos(slope);
    bx(k, slen + 0.08, 0.05, D + 0.2, glassC, { p: [sx * 0.56, YG + RH / 2 - 0.035, 0], r: [0, 0, ang] }, { glow: 'glass' }, 0.02);
    for (const rz of [-0.62, 0.62])
      bx(k, slen + 0.1, 0.075, 0.075, WH, { p: [sx * 0.56 + nx * 0.055, YG + RH / 2 - 0.035 + ny * 0.055, rz], r: [0, 0, ang] }, { top: WHi }, 0.03);
  }
  cy(k, 0.065, 0.065, D + 0.26, WH, { p: [0, YG + RH + 0.05, 0], r: [Math.PI / 2, 0, 0] }, { top: WHi }, 10);
  for (const sz of [-1, 1]) dot(k, 0.075, WH, { p: [0, YG + RH + 0.05, sz * (D / 2 + 0.14)] }, { top: WHi });

  // ---- 前后玻璃山墙 + 白色封檐板 + 山墙圆花饰
  const gtri: Array<[number, number]> = [[-W / 2 + 0.05, 0], [W / 2 - 0.05, 0], [0, RH - 0.06]];
  k.add(extrude(gtri, 0.05, 0.015), glassC, { p: [0, YG, ZF - 0.01] }, { glow: 'glass' });
  k.add(extrude(gtri, 0.05, 0.015), glassC, { p: [0, YG, -ZF + 0.01] }, { glow: 'glass' });
  for (const sx of [-1, 1]) bx(k, slen + 0.06, 0.075, 0.08, WH, { p: [sx * 0.55, YG + RH / 2 + 0.03, ZF + 0.03], r: [0, 0, -sx * slope] }, { top: WHi }, 0.03);
  ring(k, 0.135, 0.03, WH, { p: [0, YG + 0.3, ZF + 0.045] }, { top: WHi }, 5, 12);
  sp(k, 0.115, glassC, { p: [0, YG + 0.3, ZF + 0.04], s: [1, 1, 0.32] }, { glow: 'glass' }, 10, 8);
  dot(k, 0.03, WH, { p: [0, YG + 0.3, ZF + 0.08] });

  // ---- 屋顶通风天窗（两侧坡面，微微掀开的玻璃窗扇）
  for (const sx of [-1, 1]) k.group({ p: [sx * 0.56, YG + RH / 2 - 0.035, 0], r: [0, 0, -sx * slope] }, () => {
    bx(k, 0.46, 0.05, 0.46, WH, { p: [0.04, 0.1, 0.34], r: [0, 0, 0.24] }, { top: WHi }, 0.03);
    bx(k, 0.34, 0.05, 0.34, glassC, { p: [0.04, 0.12, 0.34], r: [0, 0, 0.24] }, { glow: 'glass' }, 0.02);
  });

  // ---- 玻璃门（深青色）+ 石台阶
  flatDoor(k, [-0.42, Y0, ZF], 0.46, 0.86, C.doorTeal, { frame: WH, win: true });
  bx(k, 0.78, 0.1, 0.32, C.stoneLight, { p: [-0.42, 0.05, ZF + 0.2] }, { top: C.white, ao: 0.12 }, 0.035);

  // ---- 玻璃后的花架暗示（前排两层木隔板 + 小盆栽）
  const fz = ZF + 0.045;
  const shelfPot = (x: number, y: number, z: number, fc: Col) => {
    cy(k, 0.07, 0.052, 0.1, C.coral, { p: [x, y, z], b: true }, { top: shade(C.coral, 0.2) }, 8);
    dot(k, 0.085, C.leaf, { p: [x, y + 0.14, z], s: [1, 0.95, 0.8] }, { top: C.leafLight });
    dot(k, 0.048, fc, { p: [x + 0.03, y + 0.2, z + 0.02] }, { top: C.lemon });
  };
  for (const sy of [0.62, 0.9]) bx(k, 0.96, 0.035, 0.1, C.wood, { p: [0.44, sy, fz] }, { top: C.woodLight, ao: 0.15 }, 0.02);
  shelfPot(0.22, 0.64, fz + 0.02, C.pink);
  shelfPot(0.64, 0.64, fz + 0.02, C.yellow);
  shelfPot(0.44, 0.92, fz + 0.02, C.purple);
  // 侧面花架（1 级在右侧；2、3 级右侧让给玻璃回廊，花架移到左侧）
  const sside = L === 1 ? 1 : -1, ssx = sside * (W / 2 + 0.045);
  bx(k, 0.08, 0.035, 1.0, C.wood, { p: [ssx, 0.68, 0] }, { top: C.woodLight, ao: 0.15 }, 0.02);
  for (const sz of [-0.24, 0.22]) {
    cy(k, 0.065, 0.05, 0.1, C.coral, { p: [ssx + sside * 0.02, 0.7, sz], b: true }, { top: shade(C.coral, 0.2) }, 8);
    dot(k, 0.08, C.leaf, { p: [ssx + sside * 0.02, 0.84, sz], s: [0.8, 0.95, 1] }, { top: C.leafLight });
    dot(k, 0.045, sz < 0 ? C.pink : C.yellow, { p: [ssx + sside * 0.045, 0.9, sz + 0.02] }, { top: C.lemon });
  }

  // ---- 门口：喷壶 + 花盆堆
  const cxp = 0.1, czp = ZF + 0.26;
  cy(k, 0.072, 0.082, 0.13, C.cyan, { p: [cxp, 0, czp], b: true }, { top: C.sky, ao: 0.15 }, 10);
  cy(k, 0.02, 0.028, 0.2, C.cyan, { p: [cxp + 0.11, 0.11, czp], r: [0, 0, -0.95] }, { top: C.sky }, 6);
  dot(k, 0.036, C.sky, { p: [cxp + 0.19, 0.17, czp] });
  ring(k, 0.062, 0.016, C.cyan, { p: [cxp - 0.075, 0.105, czp], r: [0, 0, 0.45] }, { top: C.sky }, 4, 8, Math.PI * 1.2);
  potPlant(k, [0.56, 0, ZF + 0.32], 0.13, 0.19, C.pink, 3);
  pot(k, [0.84, 0, ZF + 0.22], 0.1, 0.15, C.coral);
  pot(k, [-0.92, 0, ZF + 0.2], 0.11, 0.17, C.coral);
  bloom(k, [-0.92, 0.2, ZF + 0.2], C.pink, C.sakuraLight, 0.15, 0.06);
  grass(k, [0.36, 0, ZF + 0.42], 3, 0.12);
  grass(k, [-0.2, 0, ZF + 0.2], 3, 0.11);

  // ---- 2 级：侧边玻璃回廊 + 屋顶小尖顶 + 更多花架
  if (L >= 2) {
    // 右侧玻璃回廊（白色矮墙 + 外玻璃 + 斜玻璃顶 + 椽条）
    bx(k, 0.36, 0.32, 1.32, WH, { p: [1.2, Y0, 0], b: true }, { top: WHi, ao: 0.18 }, 0.045);
    bx(k, 0.05, 0.62, 1.24, glassC, { p: [1.37, 0.84, 0] }, { glow: 'glass' }, 0.02);
    bx(k, 0.52, 0.05, 1.46, glassC, { p: [1.19, 1.22, 0], r: [0, 0, -0.34] }, { glow: 'glass' }, 0.02);
    for (const rz of [-0.5, 0.5]) bx(k, 0.54, 0.07, 0.07, WH, { p: [1.19 + 0.02, 1.27, rz], r: [0, 0, -0.34] }, { top: WHi }, 0.028);
    for (const rz of [-0.62, 0.62]) bx(k, 0.09, 0.76, 0.09, WH, { p: [1.37, 0.42, rz], b: true }, { top: WHi }, 0.035);
    for (const rz of [-0.26, 0.24]) {
      cy(k, 0.065, 0.05, 0.1, C.coral, { p: [1.41, 0.95, rz], b: true }, { top: shade(C.coral, 0.2) }, 8);
      dot(k, 0.08, C.leaf, { p: [1.41, 1.09, rz], s: [0.7, 0.95, 1] }, { top: C.leafLight });
      dot(k, 0.045, rz < 0 ? C.yellow : C.pink, { p: [1.44, 1.15, rz + 0.02] }, { top: C.lemon });
    }
    // 屋顶小尖顶（通风塔）
    bx(k, 0.26, 0.2, 0.26, WH, { p: [0, YG + RH + 0.13, 0] }, { top: WHi }, 0.035);
    dot(k, 0.045, C.lantern, { p: [0, YG + RH + 0.15, 0.13] }, { glow: true });
    cn(k, 0.25, 0.26, C.roofTeal, { p: [0, YG + RH + 0.36, 0], r: [0, Math.PI / 4, 0] }, { top: shade(C.roofTeal, 0.25) }, 4);
    dot(k, 0.045, C.gold, { p: [0, YG + RH + 0.52, 0] });
    // 左前玻璃后再加一层花架
    bx(k, 0.24, 0.035, 0.1, C.wood, { p: [-0.83, 0.7, fz] }, { top: C.woodLight }, 0.02);
    cy(k, 0.06, 0.05, 0.09, C.coral, { p: [-0.83, 0.72, fz + 0.02], b: true }, { top: shade(C.coral, 0.2) }, 8);
    dot(k, 0.07, C.leaf, { p: [-0.83, 0.85, fz + 0.02], s: [0.9, 0.95, 0.8] }, { top: C.leafLight });
  }

  // ---- 3 级：圆顶玻璃塔 + 藤蔓拱门 + 爬满屋架的开花植物
  if (L >= 3) {
    const tx = -0.82, tz = -0.5, tr = 0.4;
    const YT = Y0 + 0.44;
    cy(k, tr + 0.03, tr + 0.06, 0.44, WH, { p: [tx, Y0, tz], b: true }, { top: WHi, ao: 0.2 }, 16);
    cy(k, tr + 0.06, tr + 0.06, 0.05, C.woodPale, { p: [tx, Y0 + 0.43, tz] }, { top: WHi }, 16);
    cy(k, tr, tr, 1.2, glassC, { p: [tx, YT, tz], b: true }, { glow: 'glass' }, 16);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.35;
      cy(k, 0.026, 0.026, 1.2, WH, { p: [tx + Math.cos(a) * (tr + 0.02), YT, tz + Math.sin(a) * (tr + 0.02)], b: true }, { top: WHi }, 5);
    }
    const YTT = YT + 1.2;
    cy(k, tr + 0.04, tr + 0.04, 0.07, WH, { p: [tx, YTT - 0.02, tz] }, { top: WHi }, 16);
    sp(k, tr + 0.02, C.roofTeal, { p: [tx, YTT + 0.03, tz], s: [1, 0.82, 1] }, { top: shade(C.roofTeal, 0.3), ao: 0.1 }, 12, 8);
    cy(k, 0.014, 0.022, 0.1, C.gold, { p: [tx, YTT + 0.34, tz], b: true }, {}, 6);
    dot(k, 0.05, C.gold, { p: [tx, YTT + 0.48, tz] }, { top: C.lemon });
    // 塔里透出的花枝（贴着玻璃的两团绿叶 + 花点）
    dot(k, 0.1, C.leaf, { p: [tx + 0.25, 1.05, tz + 0.3], s: [0.8, 1.2, 0.5] }, { top: C.leafLight });
    dot(k, 0.05, C.pink, { p: [tx + 0.29, 1.22, tz + 0.32] }, { top: C.sakuraLight });
    dot(k, 0.045, C.yellow, { p: [tx + 0.2, 0.92, tz + 0.35] }, { top: C.lemon });

    // 藤蔓拱门（跨在玻璃门前的绿色拱 + 叶片 + 小花）
    const az = ZF + 0.17;
    const archPtsV: V3[] = [[-0.84, 0, az], [-0.86, 0.7, az + 0.02], [-0.74, 1.22, az + 0.04], [-0.42, 1.5, az + 0.06], [-0.1, 1.22, az + 0.04], [0.0, 0.7, az + 0.02], [0.02, 0, az]];
    k.add(tube(archPtsV, 0.03, 16, 5), C.leafDeep, {}, { top: C.leaf });
    const av: Array<[number, number]> = [[-0.84, 0.5], [-0.78, 1.05], [-0.42, 1.47], [-0.06, 1.05], [0.0, 0.5]];
    av.forEach(([x, y], i) => {
      dot(k, 0.085, i % 2 ? C.leaf : C.leafLight, { p: [x + (i % 2 ? 0.07 : -0.07), y, az + 0.06], s: [1.1, 0.9, 0.5] }, { top: C.leafLight });
      if (i % 2 === 1) dot(k, 0.055, i % 4 === 1 ? C.pink : C.yellow, { p: [x + 0.02, y + 0.06, az + 0.1] }, { top: C.sakuraLight });
    });

    // 爬满屋架的开花植物（沿前山墙封檐板与屋脊）
    const fv: Array<[number, number, number]> = [[-0.82, YG + 0.22, ZF + 0.07], [-0.5, YG + 0.5, ZF + 0.07], [-0.1, YG + 0.72, ZF + 0.07], [0.42, YG + 0.6, ZF + 0.07], [0.88, YG + 0.2, ZF + 0.07]];
    fv.forEach(([x, y, z], i) => {
      dot(k, 0.09, i % 2 ? C.leaf : C.leafDark, { p: [x, y, z], s: [1.2, 0.95, 0.5] }, { top: C.leafLight });
      dot(k, 0.052, [C.pink, C.yellow, C.coral][i % 3], { p: [x + 0.07, y + 0.05, z + 0.04] }, { top: C.sakuraLight });
    });
    for (const [x, y, z] of [[0.42, YG + RH + 0.1, 0.5], [0.78, YG + 0.62, -0.3]] as Array<[number, number, number]>) {
      dot(k, 0.085, C.leaf, { p: [x, y, z], s: [1.2, 0.9, 0.7] }, { top: C.leafLight });
      dot(k, 0.05, C.pink, { p: [x + 0.06, y + 0.05, z + 0.05] }, { top: C.sakuraLight });
    }
  }
}

// ================================================================ 3 咖啡馆 cafe
function buildCafe(k: Kit, level: number) {
  const L = Math.max(1, Math.min(3, level));
  const Y0 = 0.14, W = 2.0, D = 1.6, H = 1.42;
  const YT = Y0 + H;                      // 1.56 屋顶板底
  const ZF = D / 2;                       // 0.80
  const PT = YT + 0.11;                   // 屋顶板面
  const wallC: Col = C.wallWarm, wallHi = C.wall;
  const redC: Col = C.clothRed, cream: Col = C.white;
  const DX = 0.36;                        // 门中心 x

  // ---- 石基 + 砖砌墙裙 + 奶油色上墙 + 白色腰线
  bx(k, W + 0.22, Y0, D + 0.22, C.stone, { b: true }, { top: C.stoneLight, ao: 0.22 }, 0.05);
  bx(k, W, 0.56, D, C.brick, { p: [0, Y0, 0], b: true }, { top: shade(C.brick, 0.14), ao: 0.18, jit: 0.05 }, 0.05);
  bx(k, W, H - 0.56, D, wallC, { p: [0, Y0 + 0.56, 0], b: true }, { top: wallHi, ao: 0.1 }, 0.05);
  bx(k, W + 0.07, 0.07, D + 0.07, C.woodWhite, { p: [0, Y0 + 0.56, 0] }, { top: C.white }, 0.03);
  for (const sx of [-1, 1]) cy(k, 0.07, 0.08, H, wallC, { p: [sx * (W / 2 - 0.02), Y0, ZF - 0.03], b: true }, { top: wallHi, ao: 0.12 }, 10);

  // ---- 平屋顶 + 女儿墙
  bx(k, W + 0.18, 0.11, D + 0.18, C.stoneLight, { p: [0, YT + 0.05, 0] }, { top: C.white, ao: 0.18 }, 0.035);
  const PP = PT + 0.1;
  bx(k, W + 0.18, 0.2, 0.1, wallC, { p: [0, PP, ZF + 0.04] }, { top: wallHi }, 0.03);
  bx(k, W + 0.18, 0.2, 0.1, wallC, { p: [0, PP, -ZF - 0.04] }, { top: wallHi }, 0.03);

  // ---- 门（深青方门，带发光玻璃窗）+ 台阶
  flatDoor(k, [DX, Y0, ZF], 0.5, 0.92, C.doorTeal, { frame: C.woodWhite, win: true });
  bx(k, 0.86, 0.09, 0.32, C.stoneLight, { p: [DX, 0.045, ZF + 0.2] }, { top: C.white, ao: 0.12 }, 0.035);

  // ---- 大咖啡窗 + 窗里透出的两盏暖灯
  win(k, [-0.52, Y0 + 0.74, ZF], 0.74, 0.56, { frame: C.woodWhite, box: L >= 3, flowers: C.coral });
  for (const sx of [-0.2, 0.16]) {
    cy(k, 0.008, 0.008, 0.1, C.iron, { p: [-0.52 + sx, 1.02, ZF + 0.075] }, {}, 5);
    dot(k, 0.04, C.lantern, { p: [-0.52 + sx, 0.95, ZF + 0.075] }, { glow: true });
  }

  // ---- 条纹遮阳篷（6 条红白相间 + 波浪垂边）+ 两根细支杆
  const aTilt = 0.36, awLen = 0.56, awY = Y0 + 1.14, awZ = ZF + 0.04;
  const awZ2 = awZ + Math.cos(aTilt) * awLen, awY2 = awY - Math.sin(aTilt) * awLen;
  for (let i = 0; i < 5; i++) {
    const sx = -0.8 + i * 0.4, col: Col = i % 2 ? cream : redC;
    bx(k, 0.41, 0.045, awLen, col, { p: [sx, (awY + awY2) / 2, (awZ + awZ2) / 2], r: [aTilt, 0, 0] }, { top: col, ao: 0.1, jit: 0.03 }, 0.02);
    dot(k, 0.095, col, { p: [sx, awY2 - 0.025, awZ2 + 0.01], s: [1.25, 0.8, 0.45] }, { top: col });
  }
  for (const sx of [-1, 1]) cy(k, 0.022, 0.026, awY2 - 0.04, C.ironLight, { p: [sx * 1.0, 0, awZ2 - 0.06], b: true }, { top: C.silver }, 6);

  // ---- 屋顶咖啡杯招牌（立在女儿墙上，正对门口上方）
  const csx = L >= 2 ? -0.04 : DX, csb = PP + 0.2, csz = ZF - 0.02;
  for (const sx of [-0.2, 0.2]) cy(k, 0.022, 0.026, 0.11, C.woodWhite, { p: [csx + sx, PP + 0.09, csz - 0.02], b: true }, { top: C.white }, 6);
  bx(k, 0.58, 0.46, 0.08, C.roofTeal, { p: [csx, csb + 0.23, csz] }, { top: shade(C.roofTeal, 0.2), ao: 0.1 }, 0.05);
  const cyz = csz + 0.085;
  cy(k, 0.17, 0.13, 0.03, C.white, { p: [csx, csb + 0.085, cyz] }, { top: C.snow }, 12);
  cy(k, 0.115, 0.088, 0.15, C.white, { p: [csx, csb + 0.175, cyz] }, { top: C.snow }, 12);
  cy(k, 0.12, 0.12, 0.03, redC, { p: [csx, csb + 0.18, cyz] }, {}, 12);
  cy(k, 0.1, 0.1, 0.012, C.autumnBrown, { p: [csx, csb + 0.25, cyz] }, {}, 10);
  ring(k, 0.05, 0.018, C.white, { p: [csx + 0.125, csb + 0.18, cyz], r: [0, 0, -0.3] }, {}, 4, 8, Math.PI * 1.4);
  dot(k, 0.022, C.lantern, { p: [csx - 0.03, csb + 0.31, cyz] }, { glow: true });
  dot(k, 0.028, C.lantern, { p: [csx + 0.02, csb + 0.36, cyz] }, { glow: true });

  // ---- 屋顶烟囱 + 一团团蒸汽
  const chx = -0.58, chz = -0.42;
  bx(k, 0.26, 0.64, 0.26, C.brick, { p: [chx, PT - 0.05, chz], b: true }, { top: shade(C.brick, -0.1), ao: 0.15, jit: 0.05 }, 0.04);
  bx(k, 0.36, 0.08, 0.36, C.stoneLight, { p: [chx, PT + 0.62, chz] }, { top: C.white }, 0.03);
  cy(k, 0.075, 0.09, 0.09, C.charcoal, { p: [chx, PT + 0.67, chz] }, {}, 10);
  puffs(k, chx, PT + 0.68, chz, 4, 1.05);

  // ---- 门外的小桌 + 两把椅子（桌上摆着咖啡和小蛋糕）
  const tx = -0.78, tz = 1.1;
  cy(k, 0.155, 0.155, 0.035, C.white, { p: [tx, 0.44, tz] }, { top: C.snow }, 12);
  cy(k, 0.022, 0.028, 0.42, C.iron, { p: [tx, 0, tz], b: true }, {}, 6);
  cy(k, 0.09, 0.11, 0.035, C.iron, { p: [tx, 0, tz], b: true }, {}, 8);
  cy(k, 0.032, 0.026, 0.05, C.white, { p: [tx - 0.06, 0.48, tz + 0.04] }, { top: C.snow }, 8);
  dot(k, 0.035, C.sakuraLight, { p: [tx + 0.07, 0.48, tz - 0.03] });
  const chair = (px: number, pz: number, ry: number) => k.group({ p: [px, 0, pz], r: [0, ry, 0] }, () => {
    bx(k, 0.2, 0.045, 0.2, C.wood, { p: [0, 0.25, 0] }, { top: C.woodLight, ao: 0.15 }, 0.03);
    bx(k, 0.2, 0.24, 0.045, C.wood, { p: [0, 0.42, -0.09], r: [-0.1, 0, 0] }, { top: C.woodLight }, 0.03);
    for (const [lx, lz] of [[-0.08, -0.07], [0.08, -0.07], [-0.08, 0.07], [0.08, 0.07]] as Array<[number, number]>)
      cy(k, 0.016, 0.018, 0.25, C.iron, { p: [lx, 0.125, lz] }, {}, 5);
  });
  chair(-1.1, 1.1, Math.PI / 2);
  chair(-0.46, 1.14, -Math.PI / 2);

  // ---- 门口的 A 字手写菜单牌（黑板 + 三行粉笔字 + 小涂鸦）
  const mbx = L >= 3 ? -0.12 : 0.9, mbz = L >= 3 ? 1.24 : 1.04;
  k.group({ p: [mbx, 0, mbz], r: [0, 0.24, 0] }, () => {
    bx(k, 0.3, 0.4, 0.045, C.charcoal, { p: [0, 0.23, 0.065], r: [-0.24, 0, 0] }, { top: shade(C.charcoal, 0.2), ao: 0.1 }, 0.025);
    bx(k, 0.3, 0.4, 0.045, C.woodDark, { p: [0, 0.23, -0.065], r: [0.24, 0, 0] }, { top: C.wood }, 0.025);
    bx(k, 0.36, 0.05, 0.08, C.woodWhite, { p: [0, 0.45, 0] }, { top: C.white }, 0.025);
    for (let i = 0; i < 3; i++) {
      const t = 0.1 - i * 0.085;
      dot(k, 0.03, C.white, { p: [-0.02 * (i % 2), 0.23 + t * 0.971 + 0.034, 0.065 - t * 0.238 + 0.034], r: [-0.24, 0, 0], s: [2.2 - i * 0.4, 0.42, 0.28] });
    }
    dot(k, 0.028, C.yellow, { p: [-0.09, 0.31, 0.085], r: [-0.24, 0, 0], s: [1.3, 1.1, 0.3] });
  });

  // ---- 屋顶女儿墙内的小盆栽（仅 1 级露天屋顶；2 级起这里盖二层）
  if (L === 1) {
    for (const [px, pz, fc] of [[-0.56, 0.5, C.pink], [-0.3, 0.2, C.yellow]] as Array<[number, number, Col]>) {
      pot(k, [px, PT, pz], 0.085, 0.12, C.coral);
      dot(k, 0.095, C.leaf, { p: [px, PT + 0.2, pz], s: [1.25, 0.9, 1.15] }, { top: C.leafLight });
      dot(k, 0.048, fc, { p: [px + 0.04, PT + 0.27, pz + 0.02] }, { top: C.lemon });
    }
  }

  // ---- 门口的小盆栽与草
  potPlant(k, [-0.08, 0, 1.06], 0.085, 0.13, C.yellow, 2);
  grass(k, [0.68, 0, ZF + 0.12], 3, 0.11);
  grass(k, [-0.24, 0, ZF + 0.26], 3, 0.11);

  // ---- 2 级：二层（后退）+ 带栏杆的屋顶露台 + 更多户外座位
  const Y2 = PT, W2 = 1.56, D2 = 1.12, H2 = 0.8, Z2 = -0.14, z2f = Z2 + D2 / 2;   // 二层前墙 z = 0.42
  const ry = PT + 0.2 + 0.36, rz = ZF + 0.02;                                     // 露台栏杆高度 / 位置
  if (L >= 2) {
    bx(k, W2, H2, D2, wallC, { p: [0, Y2, Z2], b: true }, { top: wallHi, ao: 0.14 }, 0.05);
    bx(k, W2 + 0.22, 0.1, D2 + 0.22, C.roofRed, { p: [0, Y2 + H2 + 0.12, Z2] }, { top: shade(C.roofRed, 0.2), ao: 0.15 }, 0.04);
    // 露台木地板
    bx(k, W2 + 0.2, 0.05, 0.44, C.wood, { p: [0, Y2 + 0.035, 0.61] }, { top: C.woodLight, ao: 0.15 }, 0.025);
    // 露台白木栏杆（立在女儿墙顶上）
    rail(k, [-0.86, rz], [0.86, rz], ry, 0.028, C.woodWhite, { top: C.white }, 8);
    for (const sx of [-1, 1]) rail(k, [sx * 0.86, rz], [sx * 0.86, z2f], ry, 0.028, C.woodWhite, { top: C.white }, 8);
    for (let i = 0; i < 6; i++) post(k, -0.72 + i * 0.288, PT + 0.2, rz, 0.39, 0.024, C.woodWhite, { top: C.white });
    // 二层窗 + 露台玻璃门 + 侧面圆窗
    win(k, [-0.52, Y2 + 0.48, z2f], 0.46, 0.44, { frame: C.woodWhite, vbar: false });
    glassDoor(k, [0.5, Y2 + 0.07, z2f], 0.38, 0.62);
    // 露台上的小圆桌 + 两只圆凳 + 盆栽
    const tx2 = -0.18, tz2 = 0.62;
    cy(k, 0.13, 0.13, 0.03, C.white, { p: [tx2, Y2 + 0.37, tz2] }, { top: C.snow }, 10);
    cy(k, 0.02, 0.025, 0.3, C.iron, { p: [tx2, Y2 + 0.065, tz2], b: true }, {}, 6);
    cy(k, 0.07, 0.08, 0.025, C.iron, { p: [tx2, Y2 + 0.065, tz2], b: true }, {}, 8);
    cy(k, 0.07, 0.06, 0.075, C.wood, { p: [tx2 + 0.3, Y2 + 0.065, tz2 + 0.03], b: true }, { top: C.woodLight }, 8);
    cy(k, 0.07, 0.06, 0.075, C.wood, { p: [tx2 - 0.28, Y2 + 0.065, tz2 - 0.01], b: true }, { top: C.woodLight }, 8);
    dot(k, 0.03, C.white, { p: [tx2 + 0.03, Y2 + 0.41, tz2] });
    pot(k, [0.72, Y2 + 0.065, tz2 + 0.06], 0.08, 0.12, C.coral);
    dot(k, 0.09, C.leaf, { p: [0.72, Y2 + 0.2, tz2 + 0.06], s: [1.2, 0.9, 1.1] }, { top: C.leafLight });
    dot(k, 0.045, C.pink, { p: [0.76, Y2 + 0.26, tz2 + 0.07] }, { top: C.sakuraLight });
  }

  // ---- 3 级：转角塔楼 + 钟 + 串灯 + 花箱 + 屋顶花园
  if (L >= 3) {
    const tx3 = 1.06, tz3 = 0.74, tr = 0.32;
    cy(k, tr + 0.05, tr + 0.07, 0.66, C.brick, { p: [tx3, 0, tz3], b: true }, { top: shade(C.brick, 0.14), ao: 0.2 }, 16);
    cy(k, tr, tr + 0.02, 1.86, wallC, { p: [tx3, 0.64, tz3], b: true }, { top: wallHi, ao: 0.12 }, 16);
    cy(k, tr + 0.06, tr + 0.04, 0.08, C.woodWhite, { p: [tx3, 2.5, tz3] }, { top: C.white }, 16);
    cn(k, 0.44, 0.42, C.roofRed, { p: [tx3, 2.99, tz3] }, { top: shade(C.roofRed, 0.24), ao: 0.15 }, 16);
    dot(k, 0.05, C.gold, { p: [tx3, 3.23, tz3] }, { top: C.lemon });
    // 钟面（朝前：白色圆盘 + 金环 + 指针）
    const fz = tz3 + tr + 0.025;
    cy(k, 0.185, 0.185, 0.05, C.white, { p: [tx3, 2.2, fz], r: [Math.PI / 2, 0, 0] }, { top: C.snow }, 14);
    ring(k, 0.195, 0.028, C.gold, { p: [tx3, 2.2, fz + 0.03] }, { top: C.lemon }, 4, 14);
    dot(k, 0.028, C.black, { p: [tx3 - 0.045, 2.225, fz + 0.04], s: [1.9, 0.45, 0.4], r: [0, 0, 0.55] });
    dot(k, 0.028, C.black, { p: [tx3 + 0.03, 2.245, fz + 0.045], s: [0.45, 2.2, 0.4] });
    dot(k, 0.03, C.goldDark, { p: [tx3, 2.2, fz + 0.05] });
    // 塔身发光小圆窗
    roundWin(k, [tx3, 1.5, tz3 + tr + 0.005], 0.085, C.woodWhite);

    // 串灯：塔顶 → 二层屋角；塔身 → 遮阳篷外角
    stringLights(k, [tx3, 2.42, tz3], [-0.8, Y2 + H2 + 0.22, 0.16], 0.2, 5);
    stringLights(k, [tx3 - 0.08, 2.06, tz3 + 0.2], [-0.98, awY2 - 0.14, awZ2 - 0.04], 0.14, 5);

    // 露台栏杆上的花箱（两个）
    for (const sx of [-0.52]) {
      bx(k, 0.42, 0.12, 0.14, C.wood, { p: [sx, ry - 0.09, rz + 0.09] }, { top: C.woodLight, ao: 0.2 }, 0.03);
      for (let i = 0; i < 2; i++) {
        dot(k, 0.06, C.leaf, { p: [sx - 0.09 + i * 0.18, ry, rz + 0.1], s: [1.05, 0.85, 0.8] }, { top: C.leafLight });
        dot(k, 0.055, i % 2 ? C.pink : C.yellow, { p: [sx - 0.06 + i * 0.18, ry + 0.05, rz + 0.12] }, { top: C.lemon });
      }
    }

    // 屋顶花园（二层屋顶上的灌木、盆栽与小草）
    const gy = Y2 + H2 + 0.17, gz = Z2;
    bush(k, [-0.46, gy, gz + 0.1], 0.17);
    bush(k, [0.44, gy, gz - 0.12], 0.15, C.leaf, C.leafLight);
    pot(k, [-0.06, gy, gz + 0.2], 0.09, 0.13, C.coral);
    dot(k, 0.1, C.leaf, { p: [-0.06, gy + 0.22, gz + 0.2], s: [1.25, 0.95, 1.15] }, { top: C.leafLight });
    dot(k, 0.05, C.pink, { p: [0.0, gy + 0.29, gz + 0.21] }, { top: C.sakuraLight });
    grass(k, [-0.2, gy, gz - 0.2], 4, 0.13);
    grass(k, [0.64, gy, gz + 0.14], 3, 0.12);
  }
}

// ================================================================ 4 观星室 observatory
function buildObservatory(k: Kit, level: number) {
  const L = Math.max(1, Math.min(3, level));
  const CX = 0.14, CZ = -0.06;
  const YB = 0.14, R0 = 0.84, R1 = 0.74;
  const H = L === 1 ? 1.72 : L === 2 ? 2.18 : 2.22;   // 塔身高（2 级起加高）
  const YT = YB + H;
  const DH = 0.78, DR = 0.86;
  const rAt = (y: number) => R0 + (R1 - R0) * Math.min(1, Math.max(0, (y - YB) / H));
  const domeC: Col = C.roofBlue, domeHi = shade(C.roofBlue, 0.24);

  // ---- 圆形石基 + 收分石塔
  cy(k, 0.98, 1.04, YB, C.stoneDark, { p: [CX, 0, CZ], b: true }, { top: C.stone, ao: 0.22 }, 20);
  k.add(lathe([[R0, 0], [R0, 0.18], [R0 - 0.04, H * 0.5], [R1, H - 0.1], [R1, H]], 20), C.stone, { p: [CX, YB, CZ] }, { top: C.stoneLight, ao: 0.26, jit: 0.05 });
  cy(k, R0 + 0.02, R0 + 0.04, 0.09, C.stoneLight, { p: [CX, YB + 0.01, CZ], b: true }, { top: C.white }, 20);
  const BY2 = YB + H * 0.54;
  cy(k, rAt(BY2) + 0.025, rAt(BY2) + 0.04, 0.07, C.stoneLight, { p: [CX, BY2, CZ] }, { top: C.white }, 20);
  // 几块凸出的圆角石块
  for (const [a, yy, rr] of [[-0.78, 0.6, 0.085], [1.05, 0.9, 0.09], [1.45, 1.34, 0.08], [-1.15, 1.44, 0.085], [0.66, 1.56, 0.07], [1.2, 1.84, 0.08]] as Array<[number, number, number]>) {
    if (yy > H - 0.12) continue;
    const r = rAt(YB + yy) + 0.005;
    dot(k, rr, C.stoneLight, { p: [CX + Math.sin(a) * r, YB + yy, CZ + Math.cos(a) * r], r: [0, a, 0], s: [1.25, 0.85, 0.55] }, { top: C.white });
  }

  // ---- 穹顶（椭球 + 石质底环）
  cy(k, DR + 0.02, DR + 0.05, 0.12, C.stoneLight, { p: [CX, YT - 0.05, CZ], b: true }, { top: C.white, ao: 0.1 }, 20);
  sp(k, DR, domeC, { p: [CX, YT + 0.02, CZ], s: [1, DH / DR, 1] }, { top: domeHi, ao: 0.12 }, 14, 8);
  // 观测缝（深色缝槽沿穹顶子午线，朝前偏右）
  const slitYaw = 0.85;
  k.group({ p: [CX, YT + 0.02, CZ], r: [0, slitYaw, 0] }, () => {
    for (const deg of [10, 38, 66]) {
      const th = (deg * Math.PI) / 180;
      bx(k, 0.18, 0.055, 0.42, C.charcoal, { p: [0, DH * Math.cos(th), DR * Math.sin(th)], r: [th, 0, 0] }, { top: C.black }, 0.03);
    }
  });
  // 望远镜（从观测缝里伸出，指向斜前上方）
  // 方向：朝右上偏后（与常见 3/4 视角近乎垂直，伸出穹顶的镜筒最长最醒目）
  k.group({ p: [CX, YT + 0.05, CZ], r: [0.9, 2.36, 0] }, () => {
    cy(k, 0.105, 0.135, 1.9, C.gold, { p: [0, 0.55, 0] }, { top: C.lemon, ao: 0.18 }, 12);
    cy(k, 0.16, 0.15, 0.1, C.goldDark, { p: [0, 0.98, 0] }, { top: C.gold }, 12);
    cy(k, 0.165, 0.14, 0.12, C.goldDark, { p: [0, 1.38, 0] }, { top: C.lemon }, 12);
    cy(k, 0.13, 0.13, 0.03, C.lantern, { p: [0, 1.48, 0] }, { glow: 'glass' }, 12);
  });

  // ---- 拱门 + 台阶
  const dz = CZ + R0 - 0.02;
  archDoor(k, [CX, YB, dz], 0.54, 0.9, C.doorBlue, { frame: C.stoneLight });
  bx(k, 0.9, 0.09, 0.34, C.stoneLight, { p: [CX, 0.045, dz + 0.22] }, { top: C.white, ao: 0.12 }, 0.035);
  if (L >= 2) bx(k, 0.74, 0.075, 0.2, C.stoneLight, { p: [CX, 0.0375, dz + 0.45] }, { top: C.white, ao: 0.12 }, 0.035);

  // ---- 门边星形灯（灯柱 + 发光五角星）
  const lx = CX - 0.62, lz = CZ + 0.78;
  cy(k, 0.08, 0.11, 0.07, C.iron, { p: [lx, 0, lz], b: true }, {}, 10);
  cy(k, 0.022, 0.03, 0.74, C.iron, { p: [lx, 0.05, lz], b: true }, { top: C.ironLight }, 8);
  dot(k, 0.032, C.goldDark, { p: [lx, 0.76, lz] });
  star(k, [lx, 0.94, lz + 0.02], 0.17, C.gold, { top: C.lemon, glow: true });

  // ---- 月相装饰（门楣上方三枚：新月 / 半月 / 满月）
  [-0.3, 0, 0.3].forEach((a, i) => {
    const yy = 1.36, r = rAt(yy) + 0.012;
    k.group({ p: [CX + Math.sin(a) * r, yy, CZ + Math.cos(a) * r], r: [0, a, 0] }, () => {
      cy(k, 0.09, 0.09, 0.05, C.charcoal, { r: [Math.PI / 2, 0, 0] }, { top: shade(C.charcoal, 0.28) }, 10);
      if (i === 0) {
        cy(k, 0.062, 0.062, 0.02, C.gold, { p: [-0.008, 0, 0.03], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 10);
        cy(k, 0.053, 0.053, 0.02, C.charcoal, { p: [0.03, 0.008, 0.036], r: [Math.PI / 2, 0, 0] }, {}, 10);
      } else if (i === 1) {
        cy(k, 0.062, 0.062, 0.02, C.gold, { p: [0, 0, 0.03], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 10);
        cy(k, 0.064, 0.064, 0.02, C.charcoal, { p: [0.064, 0, 0.036], r: [Math.PI / 2, 0, 0] }, {}, 10);
      } else {
        cy(k, 0.062, 0.062, 0.02, C.gold, { p: [0, 0, 0.03], r: [Math.PI / 2, 0, 0] }, { top: C.lemon, glow: true }, 10);
      }
    });
  });

  // ---- 墙上嵌着的发光小星星
  const stars: Array<[number, number, number]> = [[-0.62, 1.0, 0.1], [0.52, 0.82, 0.095], [0.95, 1.6, 0.105], [0.84, 0.66, 0.078]];
  if (L >= 2) stars.push([-0.88, 1.62, 0.09], [0.98, 1.16, 0.08]);
  if (L >= 3) stars.push([-0.98, 1.18, 0.09], [0.64, 1.94, 0.085], [1.05, 1.96, 0.085]);
  for (const [a, yy, R] of stars) {
    if (yy > H - 0.1) continue;
    const r = rAt(YB + yy) + 0.02;
    star(k, [CX + Math.sin(a) * r, YB + yy, CZ + Math.cos(a) * r], R, C.lemon, { glow: true, top: C.white }, a);
  }

  // ---- 塔脚的石头、灌木、草与小花
  sp(k, 0.16, C.stoneDark, { p: [CX + 0.86, 0.05, CZ + 0.2], s: [1.2, 0.55, 1.0] }, { top: C.stone, ao: 0.25 }, 8, 6);
  dot(k, 0.11, C.stone, { p: [CX + 1.02, 0.035, CZ - 0.08], s: [1.1, 0.6, 1.0] }, { top: C.stoneLight });
  bush(k, [CX - 1.0, 0, CZ - 0.14], 0.16);
  grass(k, [CX + 0.72, 0, CZ + 0.5], 4, 0.13);
  grass(k, [CX - 0.95, 0, CZ - 0.32], 3, 0.12);
  bloom(k, [CX - 0.52, 0, CZ + 0.86], C.lavender, C.violet, 0.15, 0.055);

  // ---- 2 级：加高塔身 + 穹顶观景栏杆 + 入口浑天仪
  if (L >= 2) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      post(k, CX + Math.cos(a) * (R1 + 0.08), YT - 0.04, CZ + Math.sin(a) * (R1 + 0.08), 0.3, 0.022, C.stoneLight, { top: C.white });
    }
    ring(k, R1 + 0.08, 0.032, C.stoneLight, { p: [CX, YT + 0.26, CZ], r: [Math.PI / 2, 0, 0] }, { top: C.white }, 4, 16);
    // 浑天仪（入口右侧的石基座 + 三个金环 + 中心星球）
    const ax = CX + 0.92, az = CZ + 0.5, ay = 0.86;
    cy(k, 0.11, 0.15, 0.5, C.stoneLight, { p: [ax, 0, az], b: true }, { top: C.white, ao: 0.2 }, 10);
    cy(k, 0.15, 0.15, 0.045, C.stone, { p: [ax, 0.5, az] }, { top: C.stoneLight }, 10);
    ring(k, 0.17, 0.02, C.gold, { p: [ax, ay, az] }, { top: C.lemon }, 4, 12);
    ring(k, 0.17, 0.02, C.gold, { p: [ax, ay, az], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 4, 12);
    ring(k, 0.17, 0.02, C.gold, { p: [ax, ay, az], r: [0.6, 0, 0.5] }, { top: C.lemon }, 4, 12);
    cy(k, 0.016, 0.016, 0.44, C.goldDark, { p: [ax, ay, az], r: [0, 0, 0.7] }, { top: C.lemon }, 6);
    sp(k, 0.055, C.sky, { p: [ax, ay, az] }, { top: C.white }, 8, 6);
  }

  // ---- 3 级：副塔 + 连廊 + 穹顶金色镶边 + 极光灯饰 + 更多发光星
  if (L >= 3) {
    const SX = -1.04, SZ = 0.44, SR0 = 0.34, SR1 = 0.28, SH = 1.5, SYT = YB + SH;
    cy(k, SR0 + 0.05, SR0 + 0.09, YB, C.stoneDark, { p: [SX, 0, SZ], b: true }, { top: C.stone, ao: 0.22 }, 16);
    k.add(lathe([[SR0, 0], [SR0 - 0.02, SH * 0.5], [SR1, SH]], 16), C.stone, { p: [SX, YB, SZ] }, { top: C.stoneLight, ao: 0.26 });
    cy(k, SR1 + 0.03, SR1 + 0.05, 0.09, C.stoneLight, { p: [SX, SYT - 0.05, SZ], b: true }, { top: C.white }, 16);
    sp(k, SR0 + 0.03, domeC, { p: [SX, SYT + 0.04, SZ], s: [1, 0.82, 1] }, { top: domeHi, ao: 0.1 }, 12, 8);
    cy(k, 0.012, 0.02, 0.1, C.gold, { p: [SX, SYT + 0.3, SZ], b: true }, {}, 6);
    star(k, [SX, SYT + 0.47, SZ], 0.085, C.lemon, { glow: true, top: C.white });
    // 副塔小拱窗（发光）
    const sa = 0.38;
    bx(k, 0.2, 0.28, 0.05, C.stoneLight, { p: [SX + Math.sin(sa) * (SR0 - 0.01), YB + 0.86, SZ + Math.cos(sa) * (SR0 - 0.01)], r: [0, sa, 0] }, { top: C.white }, 0.03);
    bx(k, 0.13, 0.2, 0.05, C.lantern, { p: [SX + Math.sin(sa) * (SR0 + 0.015), YB + 0.86, SZ + Math.cos(sa) * (SR0 + 0.015)], r: [0, sa, 0] }, { glow: 'glass' }, 0.02);
    // 连廊（副塔 ↔ 主塔的高架小走廊）
    const mx = (SX + CX) / 2, mz = (SZ + CZ) / 2, dx = CX - SX, dz2 = CZ - SZ, len = Math.hypot(dx, dz2), yawC = Math.atan2(dx, dz2);
    k.group({ p: [mx, 1.36, mz], r: [0, yawC, 0] }, () => {
      bx(k, 0.36, 0.46, len + 0.1, C.stone, {}, { top: C.stoneLight, ao: 0.2 }, 0.04);
      bx(k, 0.48, 0.08, len + 0.2, domeC, { p: [0, 0.27, 0] }, { top: domeHi }, 0.035);
      bx(k, 0.42, 0.06, len + 0.14, C.stoneLight, { p: [0, -0.25, 0] }, {}, 0.025);
      for (const zw of [-0.16, 0.16]) bx(k, 0.04, 0.17, 0.2, C.lantern, { p: [-0.185, 0, zw] }, { glow: 'glass' }, 0.018);
    });
    // 穹顶金色镶边（底环 + 两条经线金肋）
    ring(k, DR - 0.005, 0.044, C.gold, { p: [CX, YT + 0.04, CZ], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 5, 16);
    for (const yw of [Math.PI / 2, Math.PI / 2 - slitYaw]) {
      ring(k, DR - 0.015, 0.026, C.gold, { p: [CX, YT + 0.02, CZ], r: [0, yw, 0], s: [1, (DH / DR) * 0.985, 1] }, { top: C.lemon }, 4, 10, Math.PI);
    }
    // 极光灯饰（穹顶后上方三道发光波纹 + 星点）
    const aurora: Array<[V3[], Col]> = [
      [[[-0.98, YT + 0.52, -0.5], [-0.5, YT + 0.84, -0.56], [0.1, YT + 0.95, -0.5], [0.66, YT + 0.8, -0.4], [1.02, YT + 0.48, -0.3]], C.cyan],
      [[[-0.9, YT + 0.7, -0.34], [-0.4, YT + 1.0, -0.4], [0.16, YT + 1.06, -0.34], [0.72, YT + 0.9, -0.26], [1.06, YT + 0.62, -0.18]], C.lavender],
      [[[-0.7, YT + 0.86, -0.2], [-0.26, YT + 1.1, -0.24], [0.2, YT + 1.12, -0.2], [0.62, YT + 0.96, -0.14]], C.leafLight],
    ];
    for (const [pts, c] of aurora) k.add(tube(pts, 0.036, 12, 4), c, {}, { glow: true, top: C.white });
    for (const [x, y, z] of [[-0.62, YT + 0.7, -0.1], [0.86, YT + 0.86, -0.06], [0.36, YT + 1.24, -0.08], [-0.92, YT + 0.92, -0.2], [0.06, YT + 1.08, 0.5], [-0.5, YT + 1.06, 0.32]] as Array<[number, number, number]>) {
      dot(k, 0.032, C.lemon, { p: [x, y, z] }, { glow: true });
    }
  }
}

// ================================================================ 导出
export const functionalBuildings: ItemDef[] = [
  {
    id: 'study', name: '书房', cat: 'building', size: [3, 3], price: { coin: 100, wood: 10 }, rarity: 2, level: 1,
    desc: '推门就是纸墨香，窗边永远留着一盏读书灯。',
    functional: 'study', build: (k) => buildStudy(k, 1), buildLevel: buildStudy,
  },
  {
    id: 'greenhouse', name: '花房', cat: 'building', size: [3, 3], price: { coin: 400, wood: 30, stone: 20 }, rarity: 2, level: 3,
    desc: '玻璃上凝着水汽，四季的花都在这里慢慢开。',
    functional: 'greenhouse', build: (k) => buildGreenhouse(k, 1), buildLevel: buildGreenhouse,
  },
  {
    id: 'cafe', name: '咖啡馆', cat: 'building', size: [3, 3], price: { coin: 800, wood: 50, stone: 40 }, rarity: 3, level: 5,
    desc: '遮阳篷下飘着咖啡香，路过就想坐一会儿。',
    functional: 'cafe', build: (k) => buildCafe(k, 1), buildLevel: buildCafe,
  },
  {
    id: 'observatory', name: '观星室', cat: 'building', size: [3, 3], price: { coin: 1500, wood: 40, stone: 100, star: 5 }, rarity: 3, level: 8,
    desc: '穹顶一开，今晚的星星都凑到望远镜前。',
    functional: 'observatory', build: (k) => buildObservatory(k, 1), buildLevel: buildObservatory,
  },
];
