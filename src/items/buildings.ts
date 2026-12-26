// 房屋与功能性建筑（12 件）。正面（门）朝 +Z，底部落在 y=0。
// 说明：共享的 gableRoof / windowUnit / doorUnit 每个分别约 12,060 / 7,056 / 8,076 个非索引顶点，
// 为保证大型建筑 ≤ 28,000 顶点，这里门用共享 doorUnit，其余窗/屋顶用同参数、低分段的本地轻量实现（box seg=1，外观一致）。
import type { ItemDef } from './types';
import type { Kit, V3, Col, Xf, AddOpts } from '../gfx/geo';
import { box, sph, cyl, cone, tor, lathe, disc, extrude, ngonPts, archPts, lump } from '../gfx/geo';
import { C, shade } from '../gfx/palette';
import { doorUnit } from './parts';

// ---------------------------------------------------------------- 本地建模小工具
/** 轻量圆角盒：默认 1 段倒角（324 顶点，默认 3 段为 1764） */
const bx = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}, r = 0.05, seg = 1) =>
  k.add(box(w, h, d, r, seg), c, xf, o);
/** 轻量球：默认 10×8（420 顶点，默认 20×14 为 1560） */
const sp = (k: Kit, r: number, c: Col, xf: Xf = {}, o: AddOpts = {}, ws = 10, hs = 8) => k.add(sph(r, ws, hs), c, xf, o);
/** 圆柱 */
const cy = (k: Kit, rt: number, rb: number, h: number, c: Col, xf: Xf = {}, o: AddOpts = {}, seg = 12) =>
  k.add(cyl(rt, rb, h, seg), c, xf, o);
/** 两点之间的水平圆杆（栏杆、扶栏） */
function rail(k: Kit, a: [number, number], b: [number, number], y: number, r: number, c: Col, o: AddOpts = {}, seg = 8) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  k.add(cyl(r, r, Math.hypot(dx, dz), seg), c, { p: [(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2], r: [0, Math.atan2(-dz, dx), Math.PI / 2] }, o);
}

/** 轻量窗（与共享 windowUnit 同比例；玻璃进入发光通道） */
function win(k: Kit, p: V3, w = 0.5, h = 0.55, o: { frame?: Col; box?: boolean; flowers?: Col } = {}) {
  const frame = o.frame ?? C.woodWhite;
  k.group({ p }, () => {
    bx(k, w + 0.1, h + 0.1, 0.08, frame, {}, {}, 0.03);
    bx(k, w, h, 0.03, C.glass, { p: [0, 0, 0.032] }, { top: C.iceLight, glow: 'glass' }, 0.015);
    bx(k, 0.035, h, 0.03, frame, { p: [0, 0, 0.052] }, {}, 0.012);
    bx(k, w, 0.035, 0.03, frame, { p: [0, 0, 0.052] }, {}, 0.012);
    bx(k, w + 0.2, 0.06, 0.16, frame, { p: [0, -h / 2 - 0.05, 0.05] }, {}, 0.025);
    if (o.box) {
      bx(k, w + 0.08, 0.13, 0.15, C.wood, { p: [0, -h / 2 - 0.14, 0.09] }, { ao: 0.2 }, 0.03);
      const fc = o.flowers ?? C.pink;
      for (let i = 0; i < 3; i++) {
        const x = -w / 2 + 0.1 + (i * (w - 0.13)) / 2;
        sp(k, 0.055, i % 2 ? fc : C.yellow, { p: [x, -h / 2 - 0.06 + (i % 2) * 0.015, 0.11] }, {}, 8, 6);
        sp(k, 0.045, C.leaf, { p: [x + 0.035, -h / 2 - 0.09, 0.13] }, {}, 8, 6);
      }
    }
  });
}

/** 圆窗（圆环 + 发光玻璃），朝 +Z，可用 rot 转向 */
function roundWin(k: Kit, p: V3, r = 0.13, frame: Col = C.woodWhite, rot: V3 = [0, 0, 0]) {
  k.group({ p, r: rot }, () => {
    k.add(tor(r + 0.015, 0.03, 6, 12), frame, {});
    k.add(cyl(r, r, 0.03, 12), C.glass, { r: [Math.PI / 2, 0, 0] }, { top: C.iceLight, glow: 'glass' });
  });
}

/** 轻量拱门（与共享 doorUnit 同造型） */
function doorLite(k: Kit, p: V3, w = 0.55, h = 0.95, color: Col = C.door, o: { frame?: Col; knob?: Col; step?: boolean } = {}) {
  const frame = o.frame ?? C.woodWhite;
  k.group({ p }, () => {
    k.add(extrude(archPts(w + 0.12, h + 0.06), 0.08, 0.02), frame, {});
    k.add(extrude(archPts(w, h), 0.06, 0.015), color, { p: [0, 0, 0.03] }, { top: shade(color as number, 0.12), ao: 0.2 });
    const groove = shade(color as number, -0.22);
    bx(k, 0.018, h * 0.86, 0.02, groove, { p: [-w * 0.17, h * 0.45, 0.065] }, {}, 0.008);
    bx(k, 0.018, h * 0.86, 0.02, groove, { p: [w * 0.17, h * 0.45, 0.065] }, {}, 0.008);
    sp(k, 0.035, o.knob ?? C.gold, { p: [w * 0.32, h * 0.45, 0.075] }, {}, 8, 6);
    if (o.step !== false) bx(k, w + 0.3, 0.08, 0.3, C.stoneLight, { p: [0, -0.04, 0.18], b: true }, {}, 0.03);
  });
}

/** 木格窗/格子门板（屏风式木格 + 发光纸面），画在局部居中坐标 */
function lattice(k: Kit, w: number, h: number, cols: number, rows: number, frame: Col = C.woodDark, sill = false) {
  bx(k, w, h, 0.05, frame, {}, {}, 0.025);
  bx(k, w - 0.06, h - 0.06, 0.03, C.glass, { p: [0, 0, 0.024] }, { top: C.iceLight, glow: 'glass' }, 0.014);
  for (let i = 1; i < cols; i++) bx(k, 0.018, h - 0.04, 0.02, frame, { p: [-w / 2 + (w * i) / cols, 0, 0.05] }, {}, 0.007);
  for (let i = 1; i < rows; i++) bx(k, w - 0.04, 0.018, 0.02, frame, { p: [0, -h / 2 + (h * i) / rows, 0.05] }, {}, 0.007);
  if (sill) bx(k, w + 0.12, 0.055, 0.14, C.wood, { p: [0, -h / 2 - 0.045, 0.04] }, {}, 0.025);
}

/** 人字屋顶（与共享 gableRoof 同造型的轻量版）：山墙朝 ±Z，屋脊沿 Z */
function roofGable(k: Kit, w: number, d: number, h: number, color: Col, o: { y?: number; overhang?: number; rows?: number } = {}) {
  const ov = o.overhang ?? 0.2, rows = o.rows ?? 3;
  const W = w + ov * 2, D = d + ov * 2;
  const slope = Math.atan2(h, W / 2), len = Math.hypot(h, W / 2);
  const dark = shade(color as number, -0.12);
  k.group({ p: [0, o.y ?? 0, 0] }, () => {
    k.add(extrude([[-W / 2, 0], [W / 2, 0], [0, h]], D, 0.04), color, {}, { ao: 0.2 });
    for (let i = 0; i < rows; i++) {
      const t = (i + 0.5) / rows;
      bx(k, (len / rows) * 1.25, 0.07, D + 0.06, color, { p: [(W / 2) * (1 - t) + 0.02, h * t + 0.035, 0], r: [0, 0, -slope], mirror: true }, { jit: 0.1, top: shade(color as number, 0.1) }, 0.03);
    }
    cy(k, 0.09, 0.09, D - 0.06, dark, { p: [0, h + 0.02, 0], r: [Math.PI / 2, 0, 0] }, {}, 10);
    for (const sz of [-1, 1]) sp(k, 0.085, dark, { p: [0, h + 0.02, (sz * (D - 0.04)) / 2] }, {}, 8, 6);
  });
}

/** 烟囱 + 烟 */
function chimneySmoke(k: Kit, x: number, y: number, z: number, h = 0.72, w = 0.3, c: Col = C.brick) {
  bx(k, w, h, w, c, { p: [x, y, z], b: true }, { top: shade(c as number, -0.14), ao: 0.15, jit: 0.05 }, 0.04);
  bx(k, w + 0.09, 0.09, w + 0.09, C.stoneLight, { p: [x, y + h, z], b: true }, {}, 0.03);
  cy(k, w * 0.26, w * 0.3, 0.1, shade(c as number, -0.28), { p: [x, y + h + 0.08, z], b: true }, {}, 10);
  sp(k, 0.07, C.white, { p: [x + 0.02, y + h + 0.3, z] }, { top: C.snow }, 8, 6);
  sp(k, 0.1, C.white, { p: [x + 0.12, y + h + 0.48, z - 0.03] }, { top: C.snow }, 8, 6);
}

/** 一朵小花：茎 + 叶 + 花头 */
function bloom(k: Kit, p: V3, c: Col, top: Col, h = 0.2, r = 0.062) {
  cy(k, 0.018, 0.026, h, C.leafDark, { p, b: true }, {}, 6);
  sp(k, r * 0.95, C.leafLight, { p: [p[0] + 0.045, p[1] + h * 0.4, p[2] + 0.02], s: [1, 0.45, 0.75] }, {}, 8, 6);
  sp(k, r, c, { p: [p[0], p[1] + h + r * 0.5, p[2]] }, { top }, 8, 6);
}

/** 草丛：几根小锥叶 */
function grass(k: Kit, p: V3, n = 4, h = 0.15, c: Col = C.grassDark, top: Col = C.grassLight) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + k.rnd() * 0.9, d = 0.03 + (i % 2) * 0.03;
    k.add(cone(0.028, h * (0.7 + k.rnd() * 0.5), 6), c, { p: [p[0] + Math.cos(a) * d, p[1] + 0.02, p[2] + Math.sin(a) * d], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], b: true }, { top });
  }
}

/** 小灌木 */
function bush(k: Kit, p: V3, r = 0.2, c: Col = C.leafDark, top: Col = C.leafLight) {
  sp(k, r, c, { p: [p[0], p[1] + r * 0.7, p[2]], s: [1.2, 0.85, 1.1] }, { top, ao: 0.25 }, 10, 8);
  sp(k, r * 0.68, c, { p: [p[0] + r * 0.6, p[1] + r * 0.52, p[2] + r * 0.3], s: [1, 0.9, 1] }, { top }, 8, 6);
}

/** 吊着的纸灯笼（日式） */
function paperLantern(k: Kit, p: V3, s = 1, c: Col = C.red) {
  cy(k, 0.012, 0.012, 0.2 * s, C.woodDark, { p: [p[0], p[1] + 0.28 * s, p[2]] }, {}, 6);
  sp(k, 0.105 * s, c, { p: [p[0], p[1] + 0.1 * s, p[2]], s: [1, 1.18, 1] }, { top: C.lemon, glow: true }, 10, 8);
  cy(k, 0.055 * s, 0.065 * s, 0.03 * s, C.charcoal, { p: [p[0], p[1] + 0.235 * s, p[2]] }, {}, 8);
  cy(k, 0.065 * s, 0.055 * s, 0.03 * s, C.charcoal, { p: [p[0], p[1] - 0.03 * s, p[2]] }, {}, 8);
}

/** 灯箱（发光通道） */
function lampBox(k: Kit, w: number, h: number, d: number, c: Col = C.lantern, xf: Xf = {}, r = 0.03) {
  bx(k, w, h, d, c, xf, { top: C.lemon, glow: true }, r);
}

/** 六边形顶点（平边朝 +Z） */
const hexV = (R: number, i: number): [number, number] => { const a = (i * Math.PI) / 3; return [R * Math.cos(a), -R * Math.sin(a)]; };

export const buildings: ItemDef[] = [
  // ------------------------------------------------------------ 1 林间小木屋（示范）
  {
    id: 'house_cabin', name: '林间小木屋', cat: 'building', size: [3, 3], price: { coin: 600, wood: 40, stone: 20 }, rarity: 2, level: 2,
    desc: '推开门是松木的香气，窗台上摆着刚摘的小花。',
    build: (k) => {
      const W = 2.3, D = 2.0, H = 1.35, Y0 = 0.16, RH = 1.0;
      bx(k, W + 0.25, Y0, D + 0.25, C.stone, { b: true }, { top: C.stoneLight, ao: 0.2 }, 0.06, 2);
      bx(k, W, H, D, C.wallWarm, { p: [0, Y0, 0], b: true }, { top: C.wall, ao: 0.12 }, 0.05, 2);
      for (let i = 1; i <= 4; i++) bx(k, W + 0.05, 0.045, D + 0.05, C.woodLight, { p: [0, Y0 + (H * i) / 5, 0] }, { top: C.woodPale }, 0.02);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(k, 0.15, H + 0.02, 0.15, C.woodDark, { p: [(sx * W) / 2, Y0, (sz * D) / 2], b: true }, { ao: 0.2 }, 0.04);
      // 正面：门 + 带花箱的窗
      doorUnit(k, [-0.4, Y0, D / 2], 0.55, 0.95, C.doorTeal);
      win(k, [0.55, Y0 + 0.78, D / 2], 0.52, 0.5, { box: true, flowers: C.pink });
      // 侧面与背面
      k.group({ p: [W / 2, Y0 + 0.78, 0], r: [0, Math.PI / 2, 0] }, () => win(k, [0, 0, 0], 0.5, 0.5));
      k.group({ p: [0, Y0 + 0.78, -D / 2], r: [0, Math.PI, 0] }, () => win(k, [0, 0, 0], 0.58, 0.5));
      // 屋顶 + 山墙 + 阁楼圆窗
      roofGable(k, W, D, RH, C.roofRed, { y: Y0 + H });
      const gable: Array<[number, number]> = [[-W / 2 + 0.03, 0], [W / 2 - 0.03, 0], [0, RH - 0.16]];
      k.add(extrude(gable, 0.05, 0.01), C.wall, { p: [0, Y0 + H, D / 2 + 0.035] });
      k.add(extrude(gable, 0.05, 0.01), C.wall, { p: [0, Y0 + H, -D / 2 - 0.035] });
      roundWin(k, [0, Y0 + H + 0.36, D / 2 + 0.08], 0.125);
      // 烟囱
      chimneySmoke(k, 0.62, Y0 + H + 0.28, -0.35, 0.78, 0.3);
      // 门灯
      bx(k, 0.05, 0.05, 0.14, C.iron, { p: [0.02, Y0 + 1.02, D / 2 + 0.07] }, {}, 0.02);
      lampBox(k, 0.13, 0.17, 0.13, C.lantern, { p: [0.02, Y0 + 0.9, D / 2 + 0.14] }, 0.035);
      bx(k, 0.16, 0.04, 0.16, C.iron, { p: [0.02, Y0 + 1.0, D / 2 + 0.14] }, {}, 0.02);
      // 门口的小花
      bloom(k, [0.98, 0, D / 2 + 0.3], C.yellow, C.lemon, 0.2, 0.068);
      bloom(k, [0.88, 0, D / 2 + 0.42], C.pink, C.sakuraLight, 0.15, 0.06);
      grass(k, [1.08, 0, D / 2 + 0.18], 3, 0.14);
      grass(k, [-0.98, 0, D / 2 + 0.26], 3, 0.12);
    },
  },

  // ------------------------------------------------------------ 2 露营帐篷
  {
    id: 'house_tent', name: '露营帐篷', cat: 'building', size: [2, 2], price: { coin: 220, wood: 20 }, rarity: 1, level: 2,
    desc: '帐篷口漏出一盏小灯，野外的夜晚一点也不冷。',
    build: (k) => {
      // A 字帐篷主体
      const tri: Array<[number, number]> = [[-0.74, 0], [0.74, 0], [0, 1.24]];
      k.add(extrude(tri, 1.3, 0.05), C.coral, { p: [0, 0, -0.08] }, { top: C.orange, ao: 0.25 });
      // 帆布色带
      k.add(extrude([[-0.69, 0.12], [0.69, 0.12], [0.6, 0.27], [-0.6, 0.27]], 1.34, 0.02), C.cream, { p: [0, 0, -0.08] });
      // 正面开口 + 卷起的门帘
      k.add(extrude([[-0.46, 0.0], [0.46, 0.0], [0, 0.9]], 0.05, 0), shade(C.trunk, -0.45), { p: [0, 0.02, 0.63] });
      cy(k, 0.062, 0.062, 0.92, C.cream, { p: [-0.23, 0.45, 0.66], r: [0, 0, -0.47] }, { top: C.white }, 10);
      cy(k, 0.062, 0.062, 0.92, C.cream, { p: [0.23, 0.45, 0.66], r: [0, 0, 0.47] }, { top: C.white }, 10);
      // 帐内小灯
      sp(k, 0.075, C.lantern, { p: [0, 0.34, 0.5] }, { top: C.lemon, glow: true }, 8, 6);
      // 脊杆 + 小旗
      cy(k, 0.03, 0.03, 1.56, C.wood, { p: [0, 1.24, -0.09], r: [Math.PI / 2, 0, 0] }, { top: C.woodLight }, 8);
      cy(k, 0.022, 0.026, 0.56, C.wood, { p: [0, 1.44, -0.54], b: true }, {}, 6);
      k.add(extrude([[0, 0], [0.34, 0.11], [0, 0.22]], 0.028, 0.01), C.yellow, { p: [0, 1.76, -0.54] }, { top: C.lemon });
      sp(k, 0.035, C.gold, { p: [0, 2.0, -0.54] }, {}, 8, 6);
      // 门口踏石
      sp(k, 0.17, C.stoneLight, { p: [0, 0.025, 0.76], s: [1.25, 0.2, 0.8] }, {}, 10, 8);
      // 篝火余烬（石头围火 + 交叉木柴 + 发光炭火）
      const fx = 0.42, fz = 0.7;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.283 + 0.3;
        sp(k, 0.075 + (i % 2) * 0.015, C.stoneDark, { p: [fx + Math.cos(a) * 0.19, 0.062, fz + Math.sin(a) * 0.19], s: [1, 0.72, 1] }, { top: C.stone, ao: 0.25 }, 8, 6);
      }
      cy(k, 0.19, 0.2, 0.05, C.charcoal, { p: [fx, 0.03, fz] }, {}, 10);
      cy(k, 0.038, 0.038, 0.3, C.trunkDark, { p: [fx - 0.03, 0.07, fz], r: [0, 0.6, Math.PI / 2 - 0.25] }, {}, 8);
      cy(k, 0.038, 0.038, 0.3, C.trunkDark, { p: [fx + 0.03, 0.07, fz], r: [0, -0.6, Math.PI / 2 - 0.25] }, {}, 8);
      sp(k, 0.055, C.orange, { p: [fx, 0.1, fz], s: [1, 0.8, 1] }, { top: C.lemon, glow: true }, 8, 6);
      sp(k, 0.04, C.flame, { p: [fx + 0.08, 0.09, fz + 0.04] }, { top: C.lemon, glow: true }, 8, 6);
      // 小木墩座位
      cy(k, 0.085, 0.095, 0.42, C.trunk, { p: [-0.52, 0.085, 0.8], r: [0, 0.3, Math.PI / 2] }, { top: C.woodLight, ao: 0.2 }, 10);
      // 草
      grass(k, [0.86, 0, 0.74], 4, 0.14);
      grass(k, [-0.88, 0, 0.6], 3, 0.12);
    },
  },

  // ------------------------------------------------------------ 3 凉亭
  {
    id: 'house_gazebo', name: '凉亭', cat: 'building', size: [2, 2], price: { coin: 380, stone: 50 }, rarity: 2, level: 4,
    desc: '风从六面穿堂而过，檐下的小灯笼跟着打盹。',
    build: (k) => {
      const YD = 0.22, RP = 0.68;
      // 六角木台 + 台阶
      k.add(extrude(ngonPts(6, 0.86), 0.16, 0.03), C.wood, { p: [0, 0.11, 0], r: [-Math.PI / 2, 0, 0] }, { top: C.woodLight, ao: 0.25 });
      bx(k, 0.44, 0.1, 0.22, C.stoneLight, { p: [0, 0, 0.86], b: true }, { top: C.white }, 0.03);
      // 六根立柱
      for (let i = 0; i < 6; i++) {
        const [px, pz] = hexV(RP, i);
        cy(k, 0.042, 0.052, 1.38, C.woodWhite, { p: [px, YD - 0.02, pz], b: true }, { top: C.white, ao: 0.15 }, 10);
      }
      // 柱顶连梁
      for (let i = 0; i < 6; i++) rail(k, hexV(RP, i), hexV(RP, i + 1), YD + 1.36, 0.04, C.wood, { top: C.woodLight }, 8);
      // 美人靠：五面（正面留作出入口）
      for (let i = 0; i < 6; i++) {
        if (i === 4) continue; // 正面（z = +0.866R）敞开
        const a = hexV(RP, i), b = hexV(RP, i + 1);
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ml = Math.hypot(mx, mz);
        const nx = mx / ml, nz = mz / ml; // 外法线
        const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
        // 靠背斜栏
        rail(k, [a[0] + nx * 0.09, a[1] + nz * 0.09], [b[0] + nx * 0.09, b[1] + nz * 0.09], YD + 0.8, 0.028, C.wood, { top: C.woodLight }, 8);
        // 座板
        bx(k, len * 0.94, 0.05, 0.18, C.woodLight, { p: [mx - nx * 0.07, YD + 0.36, mz - nz * 0.07], r: [0, yaw, 0] }, { top: C.woodPale, ao: 0.2 }, 0.025);
        // 小栏柱
        for (const s of [-1, 1]) {
          cy(k, 0.018, 0.02, 0.44, C.wood, { p: [mx + (dx / len) * 0.2 * s + nx * 0.06, YD + 0.38, mz + (dz / len) * 0.2 * s + nz * 0.06], b: true }, {}, 6);
        }
      }
      // 六角攒尖顶
      const YR = YD + 1.34;
      k.add(lathe([[1.08, 0], [0.98, 0.08], [0.78, 0.27], [0.48, 0.55], [0.18, 0.8], [0, 0.9]], 6), C.roofGreen, { p: [0, YR, 0], r: [0, Math.PI / 2, 0] }, { top: C.grassLight, ao: 0.15 });
      for (let i = 0; i < 6; i++) {
        const [tx, tz] = hexV(1.05, i);
        k.add(cone(0.05, 0.15, 6), shade(C.roofGreen, -0.12), { p: [tx, YR, tz], r: [Math.sin(i * 1.047) * -0.35, 0, Math.cos(i * 1.047) * 0.35], b: true }, { top: C.roofGreen });
      }
      // 宝顶
      cy(k, 0.035, 0.055, 0.14, C.goldDark, { p: [0, YR + 0.87, 0] }, {}, 8);
      sp(k, 0.075, C.gold, { p: [0, YR + 1.07, 0], s: [1, 1.15, 1] }, { top: C.lemon }, 10, 8);
      // 前檐吊灯笼 + 角落盆栽
      paperLantern(k, [0, YR - 0.36, 0.84], 1.3, C.orange);
      cy(k, 0.1, 0.13, 0.16, C.coral, { p: [0.3, YD, -0.42], b: true }, { top: C.clothPink, ao: 0.2 }, 10);
      cy(k, 0.09, 0.09, 0.02, C.soilDark, { p: [0.3, YD + 0.155, -0.42] }, {}, 8);
      bloom(k, [0.3, YD + 0.15, -0.42], C.pink, C.sakuraLight, 0.17, 0.065);
    },
  },

  // ------------------------------------------------------------ 4 花园小屋
  {
    id: 'house_cottage', name: '花园小屋', cat: 'building', size: [3, 3], price: { coin: 700, wood: 40, stone: 40 }, rarity: 2, level: 3,
    desc: '石墙上爬着青苔，茅草屋檐下总飘出烤面包的味道。',
    build: (k) => {
      const W = 2.2, D = 1.8, H = 1.12, Y0 = 0.12, RH = 0.95, YT = Y0 + H;
      // 石基 + 石墙 + 角石
      bx(k, W + 0.14, Y0, D + 0.14, C.stoneDark, { b: true }, { top: C.stone, ao: 0.2 }, 0.05);
      bx(k, W, H, D, C.stone, { p: [0, Y0, 0], b: true }, { top: C.stoneLight, ao: 0.22 }, 0.06, 2);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(k, 0.2, H + 0.03, 0.2, C.stoneLight, { p: [(sx * W) / 2, Y0, (sz * D) / 2], b: true }, { top: C.white, ao: 0.15, jit: 0.05 }, 0.05);
      // 墙上凸出的几块石头
      bx(k, 0.3, 0.17, 0.07, C.stoneLight, { p: [-0.1, Y0 + 0.3, D / 2 + 0.02] }, { top: C.white, jit: 0.06 }, 0.035);
      bx(k, 0.22, 0.15, 0.07, C.stone, { p: [0.05, Y0 + 0.82, D / 2 + 0.02] }, { top: C.stoneLight, jit: 0.06 }, 0.035);
      bx(k, 0.26, 0.16, 0.07, C.stoneLight, { p: [W / 2 + 0.02, Y0 + 0.3, 0.45] }, { top: C.white, jit: 0.06 }, 0.035);
      // 门（共享 doorUnit）+ 带花箱的窗 + 侧窗
      doorUnit(k, [-0.52, Y0, D / 2], 0.52, 0.9, C.doorRed);
      win(k, [0.56, Y0 + 0.68, D / 2], 0.52, 0.48, { box: true, flowers: C.pink });
      k.group({ p: [W / 2, Y0 + 0.68, -0.1], r: [0, Math.PI / 2, 0] }, () => win(k, [0, 0, 0], 0.46, 0.46));
      // 茅草屋顶：厚实的圆弧坡面 + 三层草捆
      const W2 = W / 2 + 0.22, H2 = RH + 0.04, D2 = D + 0.36;
      k.add(extrude([[-W2, 0], [W2, 0], [0, H2]], D2, 0.07), C.sandDark, { p: [0, YT, 0] }, { top: C.sand, ao: 0.25 });
      const slen = Math.hypot(W2, H2), sdx = -W2 / slen, sdy = H2 / slen, snx = sdy, sny = -sdx;
      for (const s of [0.3, 0.78, 1.26]) {
        // 每侧三道圆滚茅草，随坡度排布
        k.add(cyl(0.075, 0.085, D2 + 0.06, 10), C.sand, { p: [W2 + sdx * s + snx * 0.045, YT + sdy * s + sny * 0.045, 0], r: [Math.PI / 2, 0, 0], mirror: true }, { top: C.lemon, jit: 0.08 });
      }
      cy(k, 0.11, 0.11, D2 + 0.1, C.sand, { p: [0, YT + H2 + 0.03, 0], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 10);
      for (const sz of [-1, 1]) sp(k, 0.105, C.sandDark, { p: [0, YT + H2 + 0.03, (sz * (D2 + 0.1)) / 2] }, { top: C.sand }, 8, 6);
      // 山墙 + 阁楼圆窗
      const gable: Array<[number, number]> = [[-W / 2 + 0.02, 0], [W / 2 - 0.02, 0], [0, RH - 0.22]];
      k.add(extrude(gable, 0.06, 0.01), C.stone, { p: [0, YT, D / 2 + 0.215] }, { top: C.stoneLight });
      roundWin(k, [0, YT + 0.32, D / 2 + 0.265], 0.12);
      // 石烟囱 + 炊烟
      chimneySmoke(k, 0.6, YT + 0.3, -0.4, 0.8, 0.3, C.brick);
      // 门灯
      bx(k, 0.05, 0.05, 0.14, C.iron, { p: [-0.12, Y0 + 1.0, D / 2 + 0.07] }, {}, 0.02);
      lampBox(k, 0.13, 0.17, 0.13, C.lantern, { p: [-0.12, Y0 + 0.88, D / 2 + 0.14] }, 0.035);
      bx(k, 0.16, 0.04, 0.16, C.iron, { p: [-0.12, Y0 + 0.98, D / 2 + 0.14] }, {}, 0.02);
      // 小花园：白篱笆 + 花丛 + 灌木 + 踏石
      bx(k, 0.07, 0.3, 0.05, C.woodWhite, { p: [0.78, 0, 1.32], b: true }, { top: C.white, ao: 0.15 }, 0.02);
      bx(k, 0.07, 0.3, 0.05, C.woodWhite, { p: [0.96, 0, 1.32], b: true }, { top: C.white, ao: 0.15 }, 0.02);
      bx(k, 0.07, 0.3, 0.05, C.woodWhite, { p: [1.14, 0, 1.32], b: true }, { top: C.white, ao: 0.15 }, 0.02);
      bx(k, 0.07, 0.3, 0.05, C.woodWhite, { p: [1.32, 0, 1.32], b: true }, { top: C.white, ao: 0.15 }, 0.02);
      bx(k, 0.64, 0.055, 0.04, C.woodWhite, { p: [1.05, 0.19, 1.32], b: true }, { top: C.white }, 0.02);
      bloom(k, [-1.16, 0, 1.12], C.pink, C.sakuraLight, 0.24, 0.075);
      bloom(k, [-0.98, 0, 1.28], C.yellow, C.lemon, 0.19, 0.065);
      bloom(k, [-1.28, 0, 1.3], C.coral, C.orange, 0.16, 0.06);
      bush(k, [1.2, 0, 0.98], 0.2);
      grass(k, [-0.86, 0, 1.05], 4, 0.15);
      grass(k, [0.2, 0, 1.28], 3, 0.12);
      sp(k, 0.16, C.stoneLight, { p: [-0.5, 0.025, 1.12], s: [1.25, 0.2, 0.8] }, { top: C.white }, 10, 8);
      sp(k, 0.14, C.stoneLight, { p: [-0.24, 0.025, 1.34], s: [1.25, 0.2, 0.8] }, { top: C.white }, 10, 8);
    },
  },

  // ------------------------------------------------------------ 5 联排小屋
  {
    id: 'house_townhouse', name: '联排小屋', cat: 'building', size: [3, 3], price: { coin: 820, wood: 50, stone: 50 }, rarity: 2, level: 5,
    desc: '二楼的小阳台对着街角，信箱里躺着一封远方的信。',
    build: (k) => {
      const W = 1.9, D = 1.7, Y0 = 0.14, H1 = 1.1, H2 = 1.0, YT = Y0 + H1 + H2, GH = 0.68;
      // 石基 + 一层红砖 + 二层暖白墙 + 腰线
      bx(k, W + 0.14, Y0, D + 0.14, C.stone, { b: true }, { top: C.stoneLight, ao: 0.2 }, 0.04);
      bx(k, W, H1, D, C.brick, { p: [0, Y0, 0], b: true }, { top: shade(C.brick, 0.12), ao: 0.18 }, 0.04, 2);
      bx(k, W, H2, D, C.wallWarm, { p: [0, Y0 + H1, 0], b: true }, { top: C.wall }, 0.04, 2);
      bx(k, W + 0.1, 0.1, D + 0.1, C.woodWhite, { p: [0, Y0 + H1, 0] }, { top: C.white }, 0.03);
      // 一层：门 + 花箱窗
      doorUnit(k, [-0.45, Y0, D / 2], 0.5, 0.88, C.doorBlue);
      win(k, [0.46, Y0 + 0.64, D / 2], 0.5, 0.46, { box: true, flowers: C.yellow });
      // 二层：阳台玻璃门 + 花箱窗
      bx(k, 0.56, 0.82, 0.07, C.woodWhite, { p: [-0.45, Y0 + H1 + 0.47, D / 2] }, {}, 0.03);
      bx(k, 0.4, 0.68, 0.03, C.glass, { p: [-0.45, Y0 + H1 + 0.46, D / 2 + 0.024] }, { top: C.iceLight, glow: 'glass' }, 0.015);
      bx(k, 0.03, 0.68, 0.03, C.woodWhite, { p: [-0.45, Y0 + H1 + 0.46, D / 2 + 0.05] }, {}, 0.012);
      win(k, [0.46, Y0 + H1 + 0.5, D / 2], 0.46, 0.46, { box: true, flowers: C.pink });
      // 阳台：石板 + 栏杆
      const YB = Y0 + H1 + 0.04;
      bx(k, 1.06, 0.08, 0.5, C.stoneLight, { p: [-0.45, YB, D / 2 + 0.22] }, { top: C.white, ao: 0.2 }, 0.03);
      const zf = D / 2 + 0.43, zb = D / 2 + 0.02, xl = -0.94, xr = 0.04, YR = YB + 0.36;
      rail(k, [xl, zf], [xr, zf], YR, 0.026, C.ironLight, { top: C.silver }, 8);
      rail(k, [xr, zb], [xr, zf], YR, 0.024, C.ironLight, { top: C.silver }, 8);
      rail(k, [xl, zb], [xl, zf], YR, 0.024, C.ironLight, { top: C.silver }, 8);
      for (let i = 0; i < 4; i++) cy(k, 0.016, 0.016, 0.34, C.ironLight, { p: [xl + 0.14 + i * 0.24, YB + 0.04, zf], b: true }, {}, 6);
      cy(k, 0.026, 0.028, 0.44, C.ironLight, { p: [xr, YB + 0.04, zf], b: true }, {}, 8);
      cy(k, 0.026, 0.028, 0.44, C.ironLight, { p: [xl, YB + 0.04, zf], b: true }, {}, 8);
      // 阳台上的小盆栽
      cy(k, 0.07, 0.09, 0.11, C.coral, { p: [-0.78, YB + 0.04, zf - 0.12], b: true }, { top: C.clothPink }, 8);
      bloom(k, [-0.78, YB + 0.15, zf - 0.12], C.pink, C.sakuraLight, 0.14, 0.055);
      // 屋顶（山墙朝前）+ 行瓦 + 屋脊
      const rl = Math.hypot(GH, 1.02), slope = Math.atan2(GH, 1.02);
      k.add(extrude([[-1.02, 0], [1.02, 0], [0, GH]], 1.86, 0.04), C.roofGray, { p: [0, YT, -0.09] }, { top: shade(C.roofGray, 0.22), ao: 0.18 });
      for (let i = 0; i < 2; i++) {
        const t = (i + 0.5) / 2;
        bx(k, (rl / 2) * 1.3, 0.06, 1.86, shade(C.roofGray, 0.1), { p: [1.02 * (1 - t) + 0.02, YT + GH * t + 0.03, -0.15], r: [0, 0, -slope], mirror: true }, { jit: 0.08, top: shade(C.roofGray, 0.3) }, 0.025);
      }
      cy(k, 0.07, 0.07, 2.0, shade(C.roofGray, -0.12), { p: [0, YT + GH + 0.02, -0.12], r: [Math.PI / 2, 0, 0] }, {}, 8);
      // 前山墙 + 白色檐口 + 阁楼圆窗 + 顶饰
      k.add(extrude([[-1.05, 0], [1.05, 0], [0, GH + 0.02]], 0.1, 0.03), C.wall, { p: [0, YT, 0.86] }, { top: C.white, ao: 0.1 });
      bx(k, W + 0.2, 0.1, 0.1, C.woodWhite, { p: [0, YT + 0.03, 0.9] }, { top: C.white }, 0.03);
      roundWin(k, [0, YT + 0.31, 0.935], 0.115);
      sp(k, 0.06, C.gold, { p: [0, YT + GH + 0.03, 0.88] }, { top: C.lemon }, 8, 6);
      // 烟囱 + 炊烟
      chimneySmoke(k, 0.5, YT + 0.26, -0.55, 0.66, 0.26);
      // 门口台阶 + 门灯
      bx(k, 0.8, 0.06, 0.26, C.stoneLight, { p: [-0.45, 0, 1.28], b: true }, { top: C.white }, 0.03);
      bx(k, 0.05, 0.05, 0.14, C.iron, { p: [-0.08, Y0 + 0.98, D / 2 + 0.07] }, {}, 0.02);
      lampBox(k, 0.12, 0.16, 0.12, C.lantern, { p: [-0.08, Y0 + 0.86, D / 2 + 0.14] }, 0.035);
      bx(k, 0.15, 0.04, 0.15, C.iron, { p: [-0.08, Y0 + 0.95, D / 2 + 0.14] }, {}, 0.02);
      // 小信箱
      cy(k, 0.028, 0.034, 0.5, C.woodWhite, { p: [-0.88, 0, 1.16], b: true }, { top: C.white, ao: 0.2 }, 8);
      bx(k, 0.2, 0.17, 0.3, C.red, { p: [-0.88, 0.57, 1.16] }, { top: C.coral, ao: 0.15 }, 0.06);
      bx(k, 0.14, 0.025, 0.02, C.charcoal, { p: [-0.88, 0.59, 1.318] }, {}, 0.008);
      bx(k, 0.022, 0.11, 0.06, C.yellow, { p: [-0.77, 0.68, 1.18] }, {}, 0.01);
    },
  },

  // ------------------------------------------------------------ 6 海边小屋
  {
    id: 'house_beach_hut', name: '海边小屋', cat: 'building', size: [3, 3], price: { coin: 760, wood: 60 }, rarity: 2, level: 5, place: 'beach',
    desc: '踩着木头台阶上去，条纹遮阳篷下永远有海风。',
    build: (k) => {
      const YD = 0.66; // 甲板面高度
      // 甲板 + 六根高脚桩 + 甲板梁
      bx(k, 2.2, 0.1, 2.25, C.woodLight, { p: [0, YD - 0.1, 0.05], b: true }, { top: C.wood, ao: 0.2 }, 0.03, 2);
      for (const [sx, sz] of [[-0.92, -0.85], [0.92, -0.85], [-0.78, 0.25], [0.78, 0.25], [-0.7, 1.02], [0.7, 1.02]]) {
        cy(k, 0.055, 0.065, YD - 0.06, C.trunkDark, { p: [sx, 0, sz], b: true }, { top: C.trunk, ao: 0.25 }, 10);
      }
      bx(k, 2.22, 0.07, 0.08, C.woodDark, { p: [0, 0.52, 0.25] }, {}, 0.02);
      // 屋身（浅蓝木墙）
      const H = 0.98, ZC = -0.3, W = 1.6, D = 1.25;
      bx(k, W, H, D, C.wallBlue, { p: [0, YD, ZC], b: true }, { top: shade(C.wallBlue, 0.45), ao: 0.12 }, 0.04, 2);
      for (let i = 1; i <= 3; i++) bx(k, W + 0.03, 0.032, D + 0.03, C.woodWhite, { p: [0, YD + (H * i) / 4, ZC] }, {}, 0.012);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(k, 0.09, H + 0.02, 0.09, C.woodWhite, { p: [(sx * W) / 2, YD, ZC + (sz * D) / 2], b: true }, { top: C.white }, 0.025);
      const ZF = ZC + D / 2; // 前墙 z = 0.325
      // 门（共享）+ 前窗 + 侧面圆舷窗
      doorUnit(k, [-0.35, YD, ZF], 0.5, 0.86, C.doorTeal);
      win(k, [0.45, YD + 0.56, ZF], 0.46, 0.42, { box: true, flowers: C.pink });
      k.group({ p: [W / 2, YD + 0.52, ZC], r: [0, Math.PI / 2, 0] }, () => roundWin(k, [0, 0, 0], 0.13));
      // 单坡铁皮屋顶（前高后低）+ 瓦楞棱 + 封檐板 + 前楣
      const rTilt = 0.161, YR = 1.68, ZR = -0.27;
      bx(k, 1.96, 0.06, 1.74, C.roofTeal, { p: [0, YR, ZR], r: [-rTilt, 0, 0] }, { top: shade(C.roofTeal, 0.2), ao: 0.15, jit: 0.03 }, 0.03);
      for (let i = 0; i < 5; i++) cy(k, 0.03, 0.03, 1.72, shade(C.roofTeal, 0.1), { p: [-0.72 + i * 0.36, YR + 0.045, ZR + 0.008], r: [Math.PI / 2 - rTilt, 0, 0] }, {}, 6);
      bx(k, 1.96, 0.08, 0.06, C.woodWhite, { p: [0, YR + 0.13, 0.58], r: [-rTilt, 0, 0] }, { top: C.white }, 0.025);
      bx(k, 1.64, 0.14, 0.09, C.woodWhite, { p: [0, YD + H + 0.02, ZF + 0.03] }, { top: C.white }, 0.03);
      // 条纹遮阳篷（4 条）+ 波浪边 + 两根支杆
      const aTilt = 0.367;
      for (let i = 0; i < 4; i++) {
        const sx = -0.6 + i * 0.4, col = i % 2 ? C.white : C.clothRed;
        bx(k, 0.42, 0.045, 0.9, col, { p: [sx, 1.4, 0.76], r: [aTilt, 0, 0] }, { top: col, ao: 0.1, jit: 0.03 }, 0.02);
        sp(k, 0.085, col, { p: [sx, 1.26, 1.16], s: [1.15, 0.8, 0.5] }, { top: col }, 8, 6);
      }
      for (const sx of [-0.82, 0.82]) cy(k, 0.024, 0.028, 0.66, C.woodWhite, { p: [sx, YD, 1.12], b: true }, { top: C.white }, 8);
      // 台阶（两级）
      bx(k, 0.46, 0.44, 0.24, C.woodLight, { p: [0.7, 0, 1.12], b: true }, { top: C.wood, ao: 0.2 }, 0.03);
      bx(k, 0.46, 0.22, 0.24, C.woodLight, { p: [0.7, 0, 1.34], b: true }, { top: C.wood, ao: 0.2 }, 0.03);
      // 甲板护栏
      for (const sx of [-1.05, 0.4]) cy(k, 0.03, 0.035, 0.42, C.woodWhite, { p: [sx, YD, 1.11], b: true }, { top: C.white }, 8);
      rail(k, [-1.05, 1.11], [0.4, 1.11], YD + 0.4, 0.028, C.woodWhite, { top: C.white }, 8);
      for (let i = 0; i < 5; i++) cy(k, 0.016, 0.016, 0.36, C.woodWhite, { p: [-0.92 + i * 0.3, YD, 1.11], b: true }, {}, 6);
      rail(k, [-1.05, -0.9], [-1.05, 1.11], YD + 0.4, 0.028, C.woodWhite, { top: C.white }, 8);
      // 甲板上的沙滩球 + 屋顶小旗
      sp(k, 0.12, C.coral, { p: [-0.74, YD + 0.12, 0.86] }, { top: C.orange }, 10, 8);
      cy(k, 0.018, 0.018, 0.44, C.woodWhite, { p: [0.86, YD + H + 0.32, ZF - 0.12], b: true }, {}, 6);
      k.add(extrude([[0, 0], [0.26, 0.09], [0, 0.18]], 0.026, 0.008), C.clothYellow, { p: [0.86, YD + H + 0.58, ZF - 0.12] }, { top: C.lemon });
      grass(k, [-1.0, 0, 0.72], 3, 0.13, C.grassDark, C.grassLight);
    },
  },

  // ------------------------------------------------------------ 7 风车
  {
    id: 'house_windmill', name: '风车', cat: 'building', size: [3, 3], price: { coin: 900, wood: 60, stone: 60 }, rarity: 2, level: 6, island: 'maple',
    desc: '风叶慢慢转着，把整座枫岛的风都磨成麦香。',
    build: (k) => {
      const ZC = -0.35, HY = 2.0, HZ = 0.62; // 塔心 z、风叶轴心
      // 石基座
      k.add(lathe([[0.01, 0], [1.0, 0], [1.04, 0.05], [0.98, 0.13], [0, 0.13]], 16), C.stone, {}, { top: C.stoneLight, ao: 0.25 });
      // 圆锥塔身（下宽上窄）
      k.add(lathe([[0.88, 0], [0.87, 0.25], [0.8, 0.9], [0.72, 1.6], [0.67, 2.12], [0.66, 2.24]], 18, 2), C.stoneLight, { p: [0, 0.12, ZC] }, { top: C.white, ao: 0.22 });
      // 腰部木环 + 石砌门框
      cy(k, 0.815, 0.83, 0.09, C.woodDark, { p: [0, 1.32, ZC] }, { top: C.wood }, 18);
      cy(k, 0.7, 0.715, 0.08, C.woodDark, { p: [0, 1.86, ZC] }, { top: C.wood }, 18);
      doorUnit(k, [0, 0.13, ZC + 0.84], 0.5, 0.86, C.doorRed);
      // 塔身小圆窗
      roundWin(k, [0, 1.24, ZC + 0.775], 0.105);
      k.group({ p: [0.6, 1.72, ZC + 0.34], r: [0, 1.05, 0] }, () => roundWin(k, [0, 0, 0], 0.09));
      // 观景木廊 + 栏杆
      const YG = 1.56;
      k.add(lathe([[0.62, 0], [0.88, 0], [0.9, 0.05], [0.88, 0.08], [0.62, 0.08]], 16), C.wood, { p: [0, YG, ZC] }, { top: C.woodLight, ao: 0.2 });
      k.add(tor(0.86, 0.022, 6, 16), C.wood, { p: [0, YG + 0.34, ZC], r: [Math.PI / 2, 0, 0] }, { top: C.woodLight });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283 + 0.39;
        cy(k, 0.016, 0.016, 0.3, C.wood, { p: [Math.cos(a) * 0.86, YG + 0.08, ZC - Math.sin(a) * 0.86], b: true }, {}, 6);
      }
      // 红色尖顶 + 金顶球
      k.add(lathe([[0.76, 0], [0.74, 0.07], [0.56, 0.3], [0.3, 0.52], [0.1, 0.64], [0.0, 0.66]], 16, 2), C.roofRed, { p: [0, 2.34, ZC] }, { top: C.coral, ao: 0.15 });
      cy(k, 0.02, 0.025, 0.16, C.goldDark, { p: [0, 3.0, ZC] }, {}, 6);
      sp(k, 0.06, C.gold, { p: [0, 3.18, ZC] }, { top: C.lemon }, 8, 6);
      // 轮毂
      cy(k, 0.15, 0.17, 0.09, C.woodDark, { p: [0, HY, HZ - 0.02], r: [Math.PI / 2, 0, 0] }, { top: C.wood }, 12);
      sp(k, 0.09, C.gold, { p: [0, HY, HZ + 0.07] }, { top: C.lemon }, 10, 8);
      // 四片风叶（X 形）
      k.radial(4, (_i, a) => {
        k.group({ p: [0, HY, HZ + 0.06], r: [0, 0, a] }, () => {
          bx(k, 0.07, 1.22, 0.055, C.wood, { p: [0, 0.08, 0], b: true }, { top: C.woodLight, ao: 0.15 }, 0.025);
          bx(k, 0.26, 0.88, 0.04, C.woodPale, { p: [0.2, 0.84, 0.016] }, { top: C.white, jit: 0.04 }, 0.018);
          for (const yy of [0.46, 0.84, 1.22]) cy(k, 0.018, 0.018, 0.34, C.wood, { p: [0.2, yy, 0.045], r: [0, 0, Math.PI / 2] }, {}, 6);
          cy(k, 0.02, 0.02, 0.88, C.wood, { p: [0.35, 0.84, 0.045] }, { top: C.woodLight }, 6);
        });
      }, Math.PI / 4);
      // 塔脚：南瓜 + 草丛 + 小木桶
      for (const [px, pz, r] of [[-0.86, 0.48, 0.15], [-0.62, 0.76, 0.11]] as Array<[number, number, number]>) {
        sp(k, r, C.orange, { p: [px, r * 0.78, pz], s: [1.1, 0.8, 1.1] }, { top: C.autumnGold, ao: 0.2 }, 10, 8);
        cy(k, 0.018, 0.026, 0.07, C.leafDark, { p: [px, r * 1.38, pz], b: true }, {}, 6);
      }
      grass(k, [0.9, 0, 0.5], 4, 0.15);
      grass(k, [-0.96, 0, 0.1], 3, 0.13);
      grass(k, [0.5, 0, 0.78], 3, 0.12);
    },
  },

  // ------------------------------------------------------------ 8 谷仓
  {
    id: 'house_barn', name: '谷仓', cat: 'building', size: [3, 3], price: { coin: 860, wood: 70, stone: 40 }, rarity: 2, level: 6, island: 'maple',
    desc: '干草卷晒得暖烘烘的，阁楼小门里还探出几根稻草。',
    build: (k) => {
      const W = 2.1, D = 2.0, H = 1.4, Y0 = 0.12, YT = Y0 + H; // 墙顶 1.52
      const red = C.doorRed, redLight = shade(C.doorRed, 0.12);
      // 石基 + 红墙 + 白色角板
      bx(k, W + 0.12, Y0, D + 0.12, C.stone, { b: true }, { top: C.stoneLight, ao: 0.2 }, 0.04);
      bx(k, W, H, D, red, { p: [0, Y0, 0], b: true }, { top: redLight, ao: 0.2 }, 0.05, 2);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(k, 0.13, H, 0.13, C.woodWhite, { p: [(sx * W) / 2, Y0, (sz * D) / 2], b: true }, { top: C.white }, 0.03);
      // 折线（孟莎）屋顶：下陡上缓
      const prof: Array<[number, number]> = [[-1.08, 0], [-0.66, 0.52], [0, 0.94], [0.66, 0.52], [1.08, 0]];
      k.add(extrude(prof, 2.1, 0.04), C.roofGray, { p: [0, YT, -0.05] }, { top: shade(C.roofGray, 0.25), ao: 0.2 });
      const rows: Array<[number, number, number, number]> = [[0.893, 0.28, 0.74, 2.25], [0.47, 0.67, 0.46, 2.575], [0.2, 0.85, 0.46, 2.575]];
      for (const [rx, ry, len, rz] of rows) {
        bx(k, len, 0.06, 2.0, shade(C.roofGray, 0.12), { p: [rx, YT + ry, -0.1], r: [0, 0, rz], mirror: true }, { jit: 0.08, top: shade(C.roofGray, 0.32) }, 0.025);
      }
      cy(k, 0.06, 0.06, 2.02, C.woodWhite, { p: [0, YT + 0.96, -0.08], r: [Math.PI / 2, 0, 0] }, { top: C.white }, 8);
      // 前山墙（红）+ 白色封檐
      const gable: Array<[number, number]> = [[-1.04, 0], [-0.63, 0.5], [0, 0.9], [0.63, 0.5], [1.04, 0]];
      k.add(extrude(gable, 0.1, 0.03), red, { p: [0, YT, 1.07] }, { top: redLight, ao: 0.1 });
      // 前双开谷仓门：白框 + 深红门板 + 白色 X 撑 + 铰链
      bx(k, 1.08, 1.08, 0.06, C.woodWhite, { p: [0, Y0 + 0.54, D / 2 + 0.03] }, { top: C.white }, 0.03);
      for (const sx of [-1, 1]) {
        bx(k, 0.42, 0.94, 0.07, shade(red, -0.2), { p: [sx * 0.23, Y0 + 0.53, D / 2 + 0.06] }, { top: shade(red, -0.08), ao: 0.15 }, 0.03);
        for (const s of [-1, 1]) bx(k, 0.62, 0.055, 0.025, C.woodWhite, { p: [sx * 0.23, Y0 + 0.53, D / 2 + 0.105], r: [0, 0, s * 1.15] }, {}, 0.014);
        bx(k, 0.05, 0.09, 0.03, C.iron, { p: [sx * 0.39, Y0 + 0.36, D / 2 + 0.105] }, {}, 0.012);
        bx(k, 0.05, 0.09, 0.03, C.iron, { p: [sx * 0.39, Y0 + 0.72, D / 2 + 0.105] }, {}, 0.012);
      }
      // 阁楼小门 + 干草 + 吊梁
      bx(k, 0.44, 0.44, 0.06, C.woodWhite, { p: [0, YT + 0.4, 1.15] }, { top: C.white }, 0.03);
      bx(k, 0.34, 0.34, 0.06, shade(red, -0.35), { p: [0, YT + 0.4, 1.17] }, {}, 0.02);
      sp(k, 0.08, C.autumnGold, { p: [-0.06, YT + 0.24, 1.19], s: [1.3, 0.6, 0.6] }, { top: C.lemon }, 8, 6);
      sp(k, 0.06, C.lemon, { p: [0.08, YT + 0.22, 1.2], s: [1.2, 0.55, 0.6] }, { top: C.lemon }, 8, 6);
      bx(k, 0.07, 0.07, 0.36, C.woodDark, { p: [0, YT + 0.72, 1.24] }, {}, 0.025);
      cy(k, 0.012, 0.012, 0.2, C.woodPale, { p: [0, YT + 0.59, 1.38] }, {}, 6);
      // 侧窗（右）+ 背窗
      k.group({ p: [W / 2, Y0 + 0.82, -0.32], r: [0, Math.PI / 2, 0] }, () => win(k, [0, 0, 0], 0.44, 0.44));
      k.group({ p: [0, Y0 + 0.82, -D / 2], r: [0, Math.PI, 0] }, () => win(k, [0, 0, 0], 0.5, 0.44));
      // 干草卷（一上一下）+ 草垛
      for (const [hx, hy, hz, hr, hl] of [[0.94, 0.25, 0.8, 0.25, 0.44], [0.74, 0.72, 0.74, 0.23, 0.42]] as Array<[number, number, number, number, number]>) {
        cy(k, hr, hr, hl, C.autumnGold, { p: [hx, hy, hz], r: [Math.PI / 2, 0.25, 0] }, { top: C.lemon, ao: 0.2, jit: 0.05 }, 14);
        cy(k, hr * 0.72, hr * 0.72, hl + 0.02, C.woodPale, { p: [hx + 0.02, hy, hz + 0.01], r: [Math.PI / 2, 0.25, 0] }, {}, 10);
      }
      // 屋顶风向标（箭头 + 四向杆）
      const VY = YT + 0.96;
      cy(k, 0.018, 0.022, 0.42, C.iron, { p: [0, VY + 0.2, -0.08], b: true }, { top: C.ironLight }, 6);
      bx(k, 0.42, 0.035, 0.03, C.iron, { p: [0, VY + 0.42, -0.08] }, { top: C.ironLight }, 0.012);
      k.add(extrude([[0, 0], [0.16, 0.07], [0, 0.14]], 0.028, 0.008), C.gold, { p: [0.2, VY + 0.35, -0.08] }, { top: C.lemon });
      bx(k, 0.2, 0.03, 0.03, C.iron, { p: [-0.14, VY + 0.42, -0.08] }, {}, 0.012);
      // 门口草丛 + 小南瓜
      grass(k, [-0.95, 0, 0.86], 4, 0.15);
      grass(k, [-0.8, 0, 1.05], 3, 0.12);
      sp(k, 0.13, C.orange, { p: [-1.05, 0.095, 0.58], s: [1.1, 0.8, 1.1] }, { top: C.autumnGold }, 10, 8);
      cy(k, 0.016, 0.024, 0.06, C.leafDark, { p: [-1.05, 0.19, 0.58], b: true }, {}, 6);
    },
  },

  // ------------------------------------------------------------ 9 茶室
  {
    id: 'house_teahouse', name: '茶室', cat: 'building', size: [3, 3], price: { coin: 1100, wood: 80, stone: 60 }, rarity: 3, level: 8, island: 'maple',
    desc: '木格窗透出暖光，红灯笼下飘着抹茶和枫糖的香气。',
    build: (k) => {
      const YD = 0.14, ZC = -0.25, W = 1.8, D = 1.5, H = 1.0, YT = YD + H; // 墙顶 1.14；前墙 z = 0.5
      const ZF = ZC + D / 2; // 0.5
      const timber = C.woodDark, tile = C.roofTeal;
      // 木平台（缘侧）+ 前沿踏条 + 踏石
      bx(k, 2.3, 0.14, 2.2, C.wood, { p: [0, 0.07, -0.05] }, { top: C.woodLight, ao: 0.22 }, 0.03, 2);
      bx(k, 2.3, 0.07, 0.2, C.woodDark, { p: [0, 0.035, 1.1] }, { top: C.wood, ao: 0.2 }, 0.025);
      bx(k, 0.56, 0.06, 0.3, C.stoneLight, { p: [0, 0, 1.32], b: true }, { top: C.white }, 0.03);
      // 抹灰墙 + 木构架
      bx(k, W, H, D, C.wall, { p: [0, YD, ZC], b: true }, { top: shade(C.wall, 0.35), ao: 0.14 }, 0.04, 2);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(k, 0.1, H + 0.02, 0.1, timber, { p: [(sx * W) / 2, YD, ZC + (sz * D) / 2], b: true }, { top: C.trunk, ao: 0.1 }, 0.03);
      bx(k, W + 0.1, 0.1, D + 0.1, timber, { p: [0, YD + H + 0.03, ZC] }, { top: C.trunk }, 0.03);
      bx(k, W + 0.06, 0.1, D + 0.06, C.woodRed, { p: [0, YD + 0.05, ZC] }, { top: C.wood, ao: 0.15 }, 0.03);
      // 正面中央格子拉门（两扇）
      for (const sx of [-1, 1]) k.group({ p: [sx * 0.15, YD + 0.44, ZF + 0.015] }, () => lattice(k, 0.29, 0.76, 2, 3, timber));
      // 正面两侧格子窗 + 侧面窗 + 背面窗
      k.group({ p: [-0.59, YD + 0.58, ZF] }, () => lattice(k, 0.38, 0.44, 3, 2, timber, true));
      k.group({ p: [0.59, YD + 0.58, ZF] }, () => lattice(k, 0.38, 0.44, 3, 2, timber, true));
      k.group({ p: [W / 2, YD + 0.58, ZC - 0.1], r: [0, Math.PI / 2, 0] }, () => lattice(k, 0.62, 0.5, 4, 2, timber, true));
      k.group({ p: [0, YD + 0.58, ZC - D / 2], r: [0, Math.PI, 0] }, () => lattice(k, 0.7, 0.48, 4, 2, timber, true));
      // 曲坡瓦顶：外弧轮廓挤出 + 三道瓦棱 + 屋脊 + 翘角
      const ZR = -0.16, DR = 1.95;
      k.add(extrude([[-1.24, 0], [-1.02, 0.22], [-0.6, 0.5], [0, 0.78], [0.6, 0.5], [1.02, 0.22], [1.24, 0]], DR, 0.04), tile, { p: [0, YT + 0.05, ZR] }, { top: shade(tile, 0.25), ao: 0.16 });
      const segs: Array<[number, number, number, number, number]> = [[1.12, 0.11, 0.326, 0.34, 2.398], [0.8, 0.36, 0.493, 0.5, 2.531], [0.3, 0.64, 0.663, 0.66, 2.705]];
      for (const [mx, my, len, rl2, rz] of segs) {
        bx(k, len + 0.12, 0.075, DR + 0.05, shade(tile, -0.12), { p: [mx + 0.03, YT + 0.05 + my + 0.035, ZR], r: [0, 0, rz], mirror: true }, { jit: 0.07, top: shade(tile, 0.12) }, 0.03);
      }
      cy(k, 0.085, 0.085, DR + 0.12, shade(tile, -0.3), { p: [0, YT + 0.05 + 0.81, ZR], r: [Math.PI / 2, 0, 0] }, {}, 10);
      for (const sz of [-1, 1]) sp(k, 0.09, shade(tile, -0.3), { p: [0, YT + 0.05 + 0.81, ZR + (sz * (DR + 0.12)) / 2], s: [1, 1.1, 0.8] }, { top: shade(tile, -0.1) }, 8, 6);
      for (const sx of [-1, 1]) sp(k, 0.07, shade(tile, -0.2), { p: [sx * 1.25, YT + 0.11, ZR + 0.9], s: [1.15, 0.8, 1] }, { top: shade(tile, 0) }, 8, 6);
      // 檐下红灯笼 ×2
      for (const sx of [-1, 1]) {
        bx(k, 0.045, 0.045, 0.34, C.woodDark, { p: [sx * 0.76, YT + 0.07, ZF + 0.36] }, {}, 0.018);
        paperLantern(k, [sx * 0.74, YT - 0.36, ZF + 0.44], 1.4, C.orange);
      }
      // 右前角小枫树 + 落叶
      cy(k, 0.05, 0.07, 0.44, C.trunkDark, { p: [1.26, 0, 0.42], b: true }, { top: C.trunk, ao: 0.2 }, 8);
      sp(k, 0.18, C.autumnRed, { p: [1.26, 0.58, 0.42], s: [1.05, 0.9, 1] }, { top: C.autumn, ao: 0.15 }, 10, 8);
      sp(k, 0.13, C.autumnRed, { p: [1.14, 0.7, 0.52], s: [1, 0.88, 1] }, { top: C.autumn }, 8, 6);
      sp(k, 0.12, C.autumn, { p: [1.32, 0.74, 0.34], s: [1, 0.88, 1] }, { top: C.autumnGold }, 8, 6);
      sp(k, 0.06, C.autumnRed, { p: [1.22, 0.03, 0.92], s: [1.3, 0.25, 0.9] }, {}, 8, 6);
      sp(k, 0.05, C.autumnGold, { p: [0.98, 0.03, 1.12], s: [1.3, 0.25, 0.9] }, {}, 8, 6);
      grass(k, [-1.28, 0, 0.8], 3, 0.13);
    },
  },

  // ------------------------------------------------------------ 10 蘑菇屋
  {
    id: 'house_mushroom', name: '蘑菇屋', cat: 'building', size: [2, 2], price: { coin: 980, wood: 60 }, rarity: 3, level: 8, island: 'maple',
    desc: '红伞盖上的白点点是窗，烟囱里冒出圈圈蘑菇味儿的烟。',
    build: (k) => {
      // 圆滚滚的奶白菌柄屋身
      k.add(lathe([[0.76, 0], [0.78, 0.1], [0.72, 0.45], [0.64, 0.78], [0.54, 0.9]], 20, 4), C.wallWarm, { p: [0, 0.05, 0] }, { top: C.wall, ao: 0.25 });
      // 红伞盖
      k.add(lathe([[0.98, 0], [0.97, 0.08], [0.88, 0.3], [0.68, 0.56], [0.4, 0.74], [0.14, 0.82], [0, 0.84]], 20, 4), C.red, { p: [0, 0.84, 0] }, { top: C.coral, ao: 0.15 });
      // 伞底奶白菌褶
      k.add(lathe([[0.97, 0], [0.9, 0.06], [0.54, 0.06], [0.54, 0]], 16), C.cream, { p: [0, 0.78, 0] });
      // 白点点
      const spots: Array<[number, number, number]> = [[24, 0.4, 0.15], [100, 0.52, 0.13], [160, 0.34, 0.14], [215, 0.48, 0.12], [275, 0.4, 0.14], [332, 0.55, 0.12], [58, 0.72, 0.09], [130, 0.76, 0.08], [300, 0.74, 0.09]];
      for (const [deg, h, r] of spots) {
        const a = (deg * Math.PI) / 180, rr = 0.98 * Math.sqrt(Math.max(0, 1 - (h / 0.86) ** 2)) * 0.985;
        sp(k, r, C.white, { p: [Math.sin(a) * rr, 0.84 + h, Math.cos(a) * rr], s: [1, 0.45, 1] }, { top: C.snow }, 8, 6);
      }
      // 拱门 + 台阶
      doorLite(k, [0, 0.04, 0.66], 0.5, 0.82, C.doorTeal, { frame: C.cream });
      // 两扇圆窗
      k.group({ p: [0.44, 0.5, 0.6], r: [0.06, 0.62, 0] }, () => roundWin(k, [0, 0, 0], 0.1, C.cream));
      k.group({ p: [0.72, 0.5, 0.08], r: [0.06, 1.47, 0] }, () => roundWin(k, [0, 0, 0], 0.09, C.cream));
      // 弯烟囱 + 圈圈烟
      cy(k, 0.065, 0.075, 0.34, C.brickDark, { p: [0.44, 1.42, -0.22], r: [0, 0, -0.22] }, { top: C.brick }, 10);
      cy(k, 0.1, 0.09, 0.05, C.stoneLight, { p: [0.5, 1.59, -0.22], r: [0, 0, -0.22] }, {}, 10);
      sp(k, 0.075, C.white, { p: [0.56, 1.74, -0.22] }, { top: C.snow }, 8, 6);
      sp(k, 0.1, C.white, { p: [0.66, 1.92, -0.22] }, { top: C.snow }, 8, 6);
      // 地面：小蘑菇 ×2 + 草 + 踏石 + 小花
      for (const [mx, mz, mr] of [[-0.64, 0.52, 0.11], [-0.82, 0.26, 0.08]] as Array<[number, number, number]>) {
        cy(k, 0.03, 0.042, 0.12, C.cream, { p: [mx, 0, mz], b: true }, { top: C.white, ao: 0.2 }, 8);
        sp(k, mr, C.red, { p: [mx, 0.15, mz], s: [1.15, 0.6, 1.15] }, { top: C.coral }, 8, 6);
        sp(k, mr * 0.28, C.white, { p: [mx + 0.02, 0.2, mz + 0.02] }, {}, 8, 6);
      }
      sp(k, 0.14, C.stoneLight, { p: [0.42, 0.025, 0.74], s: [1.25, 0.2, 0.8] }, { top: C.white }, 10, 8);
      sp(k, 0.12, C.stoneLight, { p: [-0.46, 0.025, 0.76], s: [1.25, 0.2, 0.8] }, { top: C.white }, 10, 8);
      grass(k, [-0.36, 0, 0.86], 4, 0.15);
      grass(k, [0.82, 0, 0.6], 3, 0.13);
      bloom(k, [-0.5, 0, 0.82], C.yellow, C.lemon, 0.16, 0.055);
    },
  },

  // ------------------------------------------------------------ 11 灯塔
  {
    id: 'house_lighthouse', name: '灯塔', cat: 'building', size: [2, 2], price: { coin: 1200, wood: 30, stone: 90 }, rarity: 3, level: 10,
    desc: '夜里灯室亮起来，给远航的小船指一条回家的路。',
    build: (k) => {
      const Y0 = 0.2, BH = 0.4;
      // 岩石基座
      k.add(lathe([[0.01, 0], [0.62, 0], [0.72, 0.04], [0.72, 0.16], [0.62, 0.22], [0.55, 0.22], [0.55, 0]], 16), C.stone, {}, { top: C.stoneLight, ao: 0.25 });
      // 红白相间的塔身（五段，向上收分）
      for (let i = 0; i < 5; i++) {
        const y0 = Y0 + i * BH, rb = 0.56 - 0.034 * i, rt = rb - 0.036;
        const col = i % 2 ? C.red : C.white;
        cy(k, rt, rb, BH, col, { p: [0, y0 + BH / 2, 0] }, { top: shade(col as number, 0.1), ao: i === 0 ? 0.15 : 0, jit: 0.02 }, 20);
      }
      // 拱门 + 圆窗 ×2
      doorLite(k, [0, Y0, 0.56], 0.38, 0.62, C.doorRed);
      k.group({ p: [0.27, 1.06, 0.4], r: [0, 0.6, 0] }, () => roundWin(k, [0, 0, 0], 0.085));
      k.group({ p: [-0.3, 1.64, 0.26], r: [0, -0.85, 0] }, () => roundWin(k, [0, 0, 0], 0.075));
      // 观景回廊 + 栏杆
      const YG = Y0 + 5 * BH; // 2.2
      k.add(lathe([[0.36, 0], [0.62, 0], [0.64, 0.03], [0.62, 0.07], [0.36, 0.07]], 16), C.stoneLight, { p: [0, YG, 0] }, { top: C.white, ao: 0.15 });
      k.add(tor(0.58, 0.022, 6, 16), C.iron, { p: [0, YG + 0.28, 0], r: [Math.PI / 2, 0, 0] }, { top: C.ironLight });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283;
        cy(k, 0.016, 0.016, 0.24, C.iron, { p: [Math.cos(a) * 0.58, YG + 0.07, -Math.sin(a) * 0.58], b: true }, {}, 6);
      }
      // 灯室：玻璃鼓 + 铁框 + 底座
      cy(k, 0.36, 0.38, 0.08, C.iron, { p: [0, YG + 0.09, 0] }, { top: C.ironLight }, 12);
      cy(k, 0.275, 0.3, 0.45, C.lantern, { p: [0, YG + 0.36, 0] }, { top: C.lemon, glow: 'glass' }, 12);
      for (const [mx, mz] of [[0, 0.315], [0, -0.315], [0.315, 0], [-0.315, 0]]) cy(k, 0.02, 0.022, 0.46, C.iron, { p: [mx, YG + 0.36, mz] }, { top: C.ironLight }, 6);
      cy(k, 0.32, 0.32, 0.03, C.iron, { p: [0, YG + 0.36, 0] }, {}, 12);
      // 红色穹顶 + 金顶珠
      const YR = YG + 0.61;
      k.add(lathe([[0.42, 0], [0.4, 0.06], [0.28, 0.22], [0.12, 0.34], [0.03, 0.4], [0, 0.42]], 16), C.doorRed, { p: [0, YR, 0] }, { top: C.coral, ao: 0.1 });
      cy(k, 0.015, 0.018, 0.14, C.gold, { p: [0, YR + 0.48, 0] }, {}, 6);
      sp(k, 0.055, C.gold, { p: [0, YR + 0.58, 0] }, { top: C.lemon }, 8, 6);
      // 塔脚礁石 + 草
      k.add(lump(0.24, 3, 0.16, 2.3, 2), C.rock, { p: [0.6, 0.03, 0.56], s: [1.2, 0.7, 1], b: true }, { top: C.stoneLight, ao: 0.25, jit: 0.04 });
      k.add(lump(0.22, 7, 0.16, 2.3, 2), C.rock, { p: [-0.58, 0.03, 0.5], s: [1.2, 0.65, 1], b: true }, { top: C.stoneLight, ao: 0.25, jit: 0.04 });
      sp(k, 0.2, C.rock, { p: [0.64, 0.13, -0.42], s: [1.15, 0.62, 1] }, { top: C.stone, ao: 0.25 }, 10, 8);
      sp(k, 0.18, C.rock, { p: [-0.52, 0.105, -0.58], s: [1.15, 0.62, 1] }, { top: C.stone, ao: 0.25 }, 10, 8);
      grass(k, [-0.78, 0, 0.24], 3, 0.14);
      grass(k, [0.32, 0, 0.8], 3, 0.12);
    },
  },

  // ------------------------------------------------------------ 12 冰屋
  {
    id: 'house_igloo', name: '冰屋', cat: 'building', size: [3, 3], price: { coin: 800, wood: 20, stone: 80 }, rarity: 2, level: 5, island: 'frost',
    desc: '冰砖缝里透着蓝光，里面比壁炉边还要暖和。',
    build: (k) => {
      const R = 0.98, HH = 1.12;
      // 半球底衬
      k.add(lathe([[R, 0], [R * 0.98, 0.2], [R * 0.9, 0.45], [R * 0.74, 0.72], [R * 0.5, 0.95], [R * 0.25, 1.08], [0, HH]], 20, 4), C.ice, { p: [0, 0.02, 0] }, { top: C.snowShade, ao: 0.28 });
      // 一圈圈冰砖（略凸出 dome 表面）
      const rings: Array<[number, number, number, number, number]> = [[14, 14, 0.43, 0.3, 24], [35, 12, 0.43, 0.28, 20], [55, 9, 0.38, 0.24, 18], [72, 6, 0.3, 0.2, 0]];
      for (const [elDeg, n, bw, bh, skip] of rings) {
        const el = (elDeg * Math.PI) / 180;
        const rr = R * Math.cos(el) * 0.985, yy = 0.02 + HH * Math.sin(el);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283 + el * 0.9;
          const deg = (((a * 180) / Math.PI) % 360 + 360) % 360;
          const dfront = Math.min(deg, 360 - deg);
          if (skip && dfront < skip) continue; // 给门洞让位
          const col = (i % 2 ? C.snow : C.iceLight);
          bx(k, bw, bh, 0.13, col, { p: [Math.sin(a) * rr, yy, Math.cos(a) * rr], r: [el, a, 0] }, { top: C.white, ao: 0.12, jit: 0.07 }, 0.045);
        }
      }
      sp(k, 0.15, C.iceLight, { p: [0, 0.02 + HH + 0.02, 0], s: [1.25, 0.5, 1.25] }, { top: C.white }, 10, 8);
      // 拱形冰砖门廊（沿 Z 伸出）
      k.add(extrude(archPts(0.62, 0.86), 0.55, 0.04), C.iceLight, { p: [0, 0, 1.12] }, { top: C.snow, ao: 0.15 });
      k.add(extrude(archPts(0.44, 0.7), 0.05, 0), shade(C.iceDark, -0.22), { p: [0, 0, 1.395] });
      // 门廊上的冰砖缝 + 冰凌
      for (const [bx0, by0, rz] of [[-0.31, 0.62, 0.95], [0.0, 0.86, 0], [0.31, 0.62, -0.95]] as Array<[number, number, number]>) {
        bx(k, 0.2, 0.085, 0.58, C.snow, { p: [bx0, by0, 1.12], r: [0, 0, rz] }, { top: C.white, jit: 0.05 }, 0.035);
      }
      for (const [ix, iy, il] of [[-0.2, 0.72, 0.15], [0.08, 0.84, 0.19], [0.27, 0.66, 0.13], [-0.42, 0.6, 0.12]] as Array<[number, number, number]>) {
        k.add(cone(0.027, il * 0.86, 6), C.iceLight, { p: [ix, iy, 1.41], r: [Math.PI, 0, 0], b: true }, { top: C.white });
        k.add(cone(0.033, il, 6), C.iceLight, { p: [ix, iy, 1.41], r: [Math.PI, 0, 0], b: true }, { top: C.white, glow: true });
      }
      // 冰窗 ×2（发光）
      k.group({ p: [0.46, 0.48, 0.755], r: [0.34, 0.55, 0] }, () => roundWin(k, [0, 0, 0], 0.1, C.iceLight));
      k.group({ p: [0.82, 0.46, 0.36], r: [0.3, 1.15, 0] }, () => roundWin(k, [0, 0, 0], 0.09, C.iceLight));
      // 雪堆 + 冰踏石 + 冰晶草
      for (const [sx, sz, sr] of [[0.82, -0.48, 0.26], [-0.74, 0.5, 0.24], [-0.6, -0.66, 0.24], [0.52, 0.86, 0.2]] as Array<[number, number, number]>) {
        sp(k, sr, C.snow, { p: [sx, 0, sz], s: [1.25, 0.45, 0.9], b: true }, { top: C.white, ao: 0.2 }, 10, 8);
      }
      sp(k, 0.15, C.iceLight, { p: [0.1, 0.02, 1.16], s: [1.3, 0.22, 0.8] }, { top: C.white }, 10, 8);
      sp(k, 0.13, C.iceLight, { p: [0.22, 0.02, 1.36], s: [1.3, 0.22, 0.8] }, { top: C.white }, 10, 8);
      for (const [gx, gz] of [[-0.86, 0.18], [0.9, 0.1], [-0.2, -0.92]]) {
        for (let i = 0; i < 3; i++) k.add(cone(0.03, 0.14 + (i % 2) * 0.06, 6), C.iceLight, { p: [gx + (i - 1) * 0.05, 0.04, gz + (i % 2) * 0.04], r: [0.2 * (i - 1), 0, 0.25 * (i - 1)], b: true }, { top: C.white });
      }
    },
  },
];
