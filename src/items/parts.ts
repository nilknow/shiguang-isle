// 可复用的子部件：茎、叶、花头、草丛、花盆、树干、树冠、篱笆、门窗、屋顶……
// 约定：Y 轴向上，地面 y=0，模型正面朝 +Z，1 格 = 1 个单位。
import type { Kit, V3, Col, Xf } from '../gfx/geo';
import { box, sph, cap, lathe, capsuleTube, cluster, petal, extrude, archPts, roundPolyPts, disc } from '../gfx/geo';
import { C, shade } from '../gfx/palette';

/** 弯曲的茎，返回顶端坐标 */
export function stem(k: Kit, h: number, color: Col = C.leaf, lean = 0.04, r = 0.022): V3 {
  k.add(capsuleTube([[0, 0, 0], [lean * 0.4, h * 0.55, 0], [lean, h, 0]], r, 8, 6), color, {}, { top: C.leafLight });
  return [lean, h, 0];
}

/** 一片叶子：从 p 出发，朝 yaw 方向、向上抬 pitch */
export function leaf(k: Kit, p: V3, yaw: number, pitch = 0.5, len = 0.2, wid = 0.09, color: Col = C.leaf, top: Col = C.leafLight) {
  k.add(petal(len, wid, 0.016), color, { p, r: [-pitch, yaw, 0] }, { top });
}

/** 花头：n 片花瓣 + 花心。tilt 越大花越“打开” */
export function flowerHead(k: Kit, p: V3, o: { n?: number; len?: number; wid?: number; color: Col; top?: Col; center?: Col; centerR?: number; tilt?: number; double?: boolean }) {
  const n = o.n ?? 6, len = o.len ?? 0.14, wid = o.wid ?? 0.1, tilt = o.tilt ?? 0.45;
  const center = o.center ?? C.yellow, cr = o.centerR ?? len * 0.36, top = o.top ?? o.color;
  k.radial(n, (_i, a) => k.add(petal(len, wid, 0.022), o.color, { p, r: [-tilt, a, 0] }, { top }));
  if (o.double) k.radial(n, (_i, a) => k.add(petal(len * 0.72, wid * 0.85, 0.02), top, { p: [p[0], p[1] + 0.012, p[2]], r: [-tilt - 0.4, a + Math.PI / n, 0] }));
  k.add(sph(cr, 12, 8), center, { p: [p[0], p[1] + cr * 0.35, p[2]], s: [1, 0.75, 1] });
}

/** 一丛草 */
export function grassTuft(k: Kit, p: V3, n = 5, h = 0.18, color: Col = C.grassDark, top: Col = C.grassLight) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + k.rnd() * 0.8;
    k.add(petal(h * (0.7 + k.rnd() * 0.5), 0.035, 0.012), color, { p, r: [-1.25 + k.rnd() * 0.3, a, 0] }, { top });
  }
}

/** 陶土花盆（底部 y=0），带盆沿和土面 */
export function pot(k: Kit, r = 0.2, h = 0.28, color: Col = C.coral, soil: Col = C.soilDark, xf: Xf = {}) {
  k.group(xf, () => {
    k.add(lathe([[r * 0.62, 0], [r * 0.7, 0.02], [r * 0.95, h * 0.85], [r * 1.08, h * 0.86], [r * 1.1, h], [r * 0.9, h], [r * 0.86, h * 0.9], [0, h * 0.9]], 20), color, {}, { top: shade(color as number, 0.18), ao: 0.25 });
    k.add(disc(r * 0.88, 0.02), soil, { p: [0, h * 0.88, 0] });
  });
}

/** 树干：带根部外扩的锥形柱（底部 y=0） */
export function trunk(k: Kit, h: number, r0 = 0.2, r1 = 0.13, color: Col = C.trunk, xf: Xf = {}) {
  k.add(lathe([[r0 * 1.6, 0], [r0 * 1.2, h * 0.06], [r0, h * 0.22], [r1, h]], 14), color, xf, { top: shade(color as number, 0.12), ao: 0.3 });
}

/** 树冠：由若干球组成的团簇，底部压暗、顶部提亮 */
export function crown(k: Kit, lobes: Array<[number, number, number, number]>, color: Col, top: Col, xf: Xf = {}) {
  k.add(cluster(lobes), color, xf, { top, ao: 0.3 });
}

/** 一段篱笆（沿 X 轴，中心在原点） */
export function fence(k: Kit, len: number, color: Col = C.woodWhite, h = 0.5, xf: Xf = {}) {
  k.group(xf, () => {
    const n = Math.max(2, Math.round(len / 0.5) + 1);
    const hi = shade(color as number, 0.1);
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (len * i) / (n - 1);
      k.add(box(0.09, h, 0.09, 0.03), color, { p: [x, 0, 0], b: true }, { top: hi, ao: 0.15 });
      k.add(sph(0.06, 10, 8), hi, { p: [x, h + 0.02, 0] });
    }
    k.add(box(len, 0.07, 0.05, 0.02), color, { p: [0, h * 0.72, 0] });
    k.add(box(len, 0.07, 0.05, 0.02), color, { p: [0, h * 0.36, 0] });
  });
}

/** 窗：p 为窗中心（贴在墙面上），朝 +Z。玻璃白天是淡蓝、夜晚亮起暖光 */
export function windowUnit(k: Kit, p: V3, w = 0.5, h = 0.55, o: { frame?: Col; box?: boolean; flowers?: Col } = {}) {
  const frame = o.frame ?? C.woodWhite;
  k.group({ p }, () => {
    k.add(box(w + 0.1, h + 0.1, 0.08, 0.03), frame, {});
    k.add(box(w, h, 0.05, 0.02), C.lantern, { p: [0, 0, 0.03] }, { glow: 'glass' });
    k.add(box(0.035, h, 0.03, 0.012), frame, { p: [0, 0, 0.06] });
    k.add(box(w, 0.035, 0.03, 0.012), frame, { p: [0, 0, 0.06] });
    k.add(box(w + 0.2, 0.06, 0.16, 0.025), frame, { p: [0, -h / 2 - 0.05, 0.05] });
    if (o.box) {
      k.add(box(w + 0.08, 0.13, 0.15, 0.03), C.wood, { p: [0, -h / 2 - 0.14, 0.09] }, { ao: 0.2 });
      const fc = o.flowers ?? C.pink;
      for (let i = 0; i < 4; i++) {
        const x = -w / 2 + 0.06 + (i * (w - 0.12)) / 3;
        k.add(sph(0.05, 8, 6), i % 2 ? fc : C.yellow, { p: [x, -h / 2 - 0.05 + (i % 2) * 0.02, 0.11] });
        k.add(sph(0.045, 8, 6), C.leaf, { p: [x + 0.03, -h / 2 - 0.08, 0.13] });
      }
    }
  });
}

/** 拱形门：p 为门的底部中心（贴在墙面上），朝 +Z */
export function doorUnit(k: Kit, p: V3, w = 0.55, h = 0.95, color: Col = C.door, o: { frame?: Col; knob?: Col; step?: boolean } = {}) {
  const frame = o.frame ?? C.woodWhite;
  k.group({ p }, () => {
    k.add(extrude(archPts(w + 0.12, h + 0.06), 0.08, 0.02), frame, {});
    k.add(extrude(archPts(w, h), 0.06, 0.015), color, { p: [0, 0, 0.03] }, { top: shade(color as number, 0.12), ao: 0.2 });
    const groove = shade(color as number, -0.22);
    k.add(box(0.018, h * 0.86, 0.02, 0.008), groove, { p: [-w * 0.17, h * 0.45, 0.065] });
    k.add(box(0.018, h * 0.86, 0.02, 0.008), groove, { p: [w * 0.17, h * 0.45, 0.065] });
    k.sph(0.035, o.knob ?? C.gold, { p: [w * 0.32, h * 0.45, 0.075] });
    if (o.step !== false) k.add(box(w + 0.3, 0.08, 0.3, 0.03), C.stoneLight, { p: [0, -0.04, 0.18], b: true });
  });
}

/** 人字屋顶：山墙朝 ±Z，屋脊沿 Z。w/d 为房屋墙体的宽深，h 为屋顶高度，y 为屋顶底面高度 */
export function gableRoof(k: Kit, w: number, d: number, h: number, color: Col, o: { y?: number; overhang?: number; rows?: number } = {}) {
  const ov = o.overhang ?? 0.2, rows = o.rows ?? 3;
  const W = w + ov * 2, D = d + ov * 2;
  const slope = Math.atan2(h, W / 2), len = Math.hypot(h, W / 2);
  k.group({ p: [0, o.y ?? 0, 0] }, () => {
    k.add(extrude(roundPolyPts([[-W / 2, 0], [W / 2, 0], [0, h]], 0.1), D, 0.04), color, {}, { ao: 0.2 });
    for (let i = 0; i < rows; i++) {
      const t = (i + 0.5) / rows;
      k.add(box((len / rows) * 1.25, 0.07, D + 0.06, 0.03), color, { p: [(W / 2) * (1 - t) + 0.02, h * t + 0.035, 0], r: [0, 0, -slope], mirror: true }, { jit: 0.1, top: shade(color as number, 0.1) });
    }
    k.add(cap(0.09, D - 0.1, 10), shade(color as number, -0.1), { p: [0, h + 0.02, 0], r: [Math.PI / 2, 0, 0] });
  });
}
