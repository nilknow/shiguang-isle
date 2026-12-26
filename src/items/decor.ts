// 庭院装饰
import type { ItemDef } from './types';
import type { AddOpts, Col, Kit, V3, Xf } from '../gfx/geo';
import { box, sph, cyl, cone, tor, lathe, rcyl, tube, lump, extrude, archPts, starPts } from '../gfx/geo';
import { C, shade } from '../gfx/palette';

// ---------- 本文件专用的小工具：用低细分基本体把 1×1 顶点压在 6000 以内 ----------
/** 圆角盒（默认 1 段倒角，324 顶点；主体用 seg=2） */
const rb = (k: Kit, w: number, h: number, d: number, color: Col, xf: Xf = {}, o: AddOpts = {}, r = 0.04, seg = 1) =>
  k.add(box(w, h, d, r, seg), color, xf, o);
/** 低面数球 */
const ball = (k: Kit, r: number, color: Col, xf: Xf = {}, o: AddOpts = {}, ws = 10, hs = 8) =>
  k.add(sph(r, ws, hs), color, xf, o);
/** 轻量花瓣/叶片：从原点沿 +Z 伸出（6×4 球，108 顶点） */
const petalLo = (len: number, wid: number, thick = 0.02) => {
  const g = sph(1, 6, 4);
  g.scale(wid / 2, thick, len / 2);
  g.translate(0, 0, len / 2);
  return g;
};
/** 叶片：从 p 朝 yaw 方向平伸，pitch>0 时向上抬 */
const leafLo = (k: Kit, p: V3, yaw: number, pitch: number, len: number, wid: number, color: Col = C.leaf, top: Col = C.leafLight) =>
  k.add(petalLo(len, wid, 0.016), color, { p, r: [-pitch, yaw, 0] }, { top });
/** 朝向 +Z（略仰）的小花：n 片低面数花瓣 + 花心 */
const bloom = (k: Kit, p: V3, o: { color: Col; top?: Col; center?: Col; n?: number; len?: number; wid?: number; tilt?: number; rx?: number; ry?: number; cr?: number }) => {
  const n = o.n ?? 5, len = o.len ?? 0.13, wid = o.wid ?? 0.085, tilt = o.tilt ?? 0.55, cr = o.cr ?? len * 0.3;
  k.group({ p, r: [o.rx ?? Math.PI / 2 - 0.22, o.ry ?? 0, 0] }, () => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.25;
      k.add(petalLo(len, wid, 0.018), o.color, { r: [-tilt, a, 0] }, { top: o.top ?? o.color });
    }
    k.add(sph(cr, 6, 4), o.center ?? C.yellow, { p: [0, cr * 0.3, 0] }, {});
  });
};
/** 两点之间的圆杆（a 端半径 ra，b 端半径 rb2） */
const rod = (k: Kit, a: V3, b: V3, ra: number, rb2: number, color: Col, o: AddOpts = {}, seg = 7) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const L = Math.hypot(dx, dy, dz);
  const rx = Math.acos(Math.max(-1, Math.min(1, dy / L)));
  const ry = Math.hypot(dx, dz) < 1e-6 ? 0 : Math.atan2(dx, dz);
  k.add(cyl(rb2, ra, L, seg), color, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [rx, ry, 0] }, o);
};
/** 低面数雪堆 / 沙堆 */
const drift = (k: Kit, r: number, seed: number, xf: Xf, color: Col = C.snowShade, top: Col = C.white) =>
  k.add(lump(r, seed, 0.1, 2.3, 1), color, xf, { top, ao: 0.18 });
export const decor: ItemDef[] = [
  // ------------------------------------------------------------------ 已有示范：石灯笼（保留造型，压缩顶点）
  {
    id: 'decor_lantern', name: '石灯笼', cat: 'decor', size: [1, 1], price: { coin: 150, stone: 10 }, rarity: 1, level: 2,
    desc: '天黑以后，它会替你点亮回家的路。',
    build: (k) => {
      // 底座与柱身
      k.add(lathe([[0, 0], [0.3, 0], [0.32, 0.035], [0.28, 0.09], [0.2, 0.13], [0, 0.13]], 14), C.stone, {}, { top: C.stoneLight, ao: 0.25 });
      k.add(rcyl(0.1, 0.135, 0.46, 0.035, 12), C.stone, { p: [0, 0.12, 0] }, { top: C.stoneLight, ao: 0.15 });
      // 灯箱下的托盘
      k.add(lathe([[0, 0], [0.17, 0], [0.23, 0.035], [0.24, 0.07], [0.2, 0.1], [0, 0.1]], 14), C.stone, { p: [0, 0.57, 0] }, { top: C.stoneLight, ao: 0.1 });
      // 发光灯箱 + 四根小石柱与木格
      k.add(box(0.23, 0.25, 0.23, 0.035, 1), C.lantern, { p: [0, 0.67, 0], b: true }, { glow: true, top: C.white });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.add(cyl(0.026, 0.03, 0.27, 6), C.stoneDark, { p: [sx * 0.12, 0.795, sz * 0.12] }, { top: C.stone });
      k.add(box(0.16, 0.024, 0.03, 0.008, 1), C.stoneDark, { p: [0, 0.795, 0.125] });
      k.add(box(0.024, 0.19, 0.03, 0.008, 1), C.stoneDark, { p: [0, 0.795, 0.125] });
      k.add(box(0.16, 0.024, 0.03, 0.008, 1), C.stoneDark, { p: [0, 0.795, -0.125] });
      // 宝顶石帽
      k.add(lathe([[0, 0], [0.37, 0], [0.36, 0.035], [0.29, 0.08], [0.15, 0.17], [0.07, 0.23], [0.08, 0.28], [0.055, 0.33], [0, 0.35]], 14), C.stone, { p: [0, 0.92, 0] }, { top: C.stoneLight, ao: 0.12 });
      ball(k, 0.048, C.stoneLight, { p: [0, 1.3, 0] }, { top: C.white }, 8, 6);
      // 踏石与青苔
      rb(k, 0.46, 0.06, 0.28, C.stoneLight, { p: [0, 0, 0.28], b: true }, { top: C.white, ao: 0.15 }, 0.03, 1);
      ball(k, 0.085, C.moss, { p: [-0.22, 0.06, 0.13], s: [1.25, 0.42, 1] }, { top: C.grassLight }, 8, 6);
      ball(k, 0.065, C.moss, { p: [0.22, 0.05, -0.12], s: [1.2, 0.42, 1] }, { top: C.grassLight }, 8, 6);
      ball(k, 0.045, C.grass, { p: [-0.27, 0.055, 0.25], s: [1.2, 0.6, 1] }, { top: C.grassLight }, 6, 4);
    },
  },
  // ------------------------------------------------------------------ 已有示范：小邮筒（压缩顶点 + 信封细节）
  {
    id: 'decor_mailbox', name: '小邮筒', cat: 'decor', size: [1, 1], price: { coin: 60, wood: 3 }, rarity: 1, level: 1,
    desc: '虽然岛上只有你一个人，信箱还是每天开一次。',
    build: (k) => {
      // 石墩、木桩与托板
      rb(k, 0.3, 0.07, 0.3, C.stoneLight, { b: true }, { top: C.white, ao: 0.2 }, 0.03, 1);
      rb(k, 0.1, 0.62, 0.1, C.woodWhite, { p: [0, 0.06, 0], b: true }, { top: C.white, ao: 0.2 }, 0.035, 1);
      rb(k, 0.3, 0.045, 0.3, C.wood, { p: [0, 0.655, 0] }, { top: C.woodLight }, 0.02, 1);
      // 圆顶红邮筒身 + 盖子
      rb(k, 0.36, 0.27, 0.48, C.red, { p: [0, 0.67, 0], b: true }, { top: C.coral, ao: 0.12 }, 0.11, 2);
      rb(k, 0.32, 0.055, 0.44, C.coral, { p: [0, 0.925, -0.005] }, { top: shade(C.coral, 0.2) }, 0.027, 1);
      ball(k, 0.032, C.gold, { p: [0, 0.962, -0.05] }, { top: C.lemon }, 6, 4);
      // 投信口
      rb(k, 0.25, 0.035, 0.028, C.charcoal, { p: [0, 0.872, 0.242] }, { top: C.slate }, 0.012, 1);
      // 贴着信封的小装饰
      rb(k, 0.2, 0.12, 0.024, C.cream, { p: [0, 0.762, 0.245] }, { top: C.white }, 0.012, 1);
      ball(k, 0.028, C.pink, { p: [0, 0.768, 0.26], s: [1, 0.85, 0.35] }, { top: C.sakuraLight }, 6, 4);
      // 小旗
      rb(k, 0.03, 0.24, 0.035, C.woodWhite, { p: [0.2, 0.845, 0.06] }, { top: C.white }, 0.012, 1);
      rb(k, 0.032, 0.085, 0.15, C.yellow, { p: [0.2, 0.915, 0.125] }, { top: C.lemon }, 0.012, 1);
      // 脚边的小草
      leafLo(k, [-0.18, 0.02, 0.06], -0.7, 0.35, 0.14, 0.055, C.grassDark, C.grassLight);
      leafLo(k, [-0.14, 0.02, 0.1], -1.5, 0.3, 0.12, 0.05, C.grass, C.grassLight);
      leafLo(k, [0.16, 0.02, -0.1], 2.4, 0.35, 0.13, 0.05, C.grass, C.grassLight);
    },
  },
  // ------------------------------------------------------------------ 白篱笆
  {
    id: 'decor_fence', name: '白篱笆', cat: 'decor', size: [1, 1], price: { coin: 20, wood: 2 }, rarity: 1, level: 1,
    desc: '刷得雪白的小栅栏，替花园挡住冒失的风。',
    build: (k) => {
      const white = shade(C.woodWhite, -0.05), dim = shade(C.woodWhite, -0.1);
      // 两道横档贯通 ±0.5，相邻格能直接连成一排
      for (const y of [0.155, 0.315]) rb(k, 1.0, 0.065, 0.055, dim, { p: [0, y, -0.032] }, { top: C.white, ao: 0.1 }, 0.025, 1);
      // 两端立柱正好落在 x=±0.5 内沿，加圆球柱头
      for (const sx of [-1, 1]) {
        rb(k, 0.095, 0.445, 0.09, white, { p: [sx * 0.452, 0, 0], b: true }, { top: C.white, jit: 0.03 }, 0.035, 1);
        ball(k, 0.052, C.white, { p: [sx * 0.452, 0.462, 0] }, { top: C.white }, 8, 6);
      }
      // 五根竖栅条
      for (let i = 0; i < 5; i++) {
        const x = -0.28 + i * 0.14, h = 0.36 + (i % 2 ? 0.022 : 0);
        rb(k, 0.086, h, 0.055, white, { p: [x, 0, 0.022], b: true }, { top: C.white, jit: 0.035 }, 0.03, 1);
      }
      // 栅条上的小瓢虫
      ball(k, 0.034, C.red, { p: [0.14, 0.255, 0.064], s: [1, 0.85, 0.55] }, { top: C.coral }, 6, 4);
      ball(k, 0.017, C.charcoal, { p: [0.14, 0.283, 0.062], s: [1, 1, 0.6] }, {}, 6, 4);
      // 柱脚的草叶
      leafLo(k, [-0.44, 0.02, 0.06], -0.5, 0.35, 0.15, 0.055, C.grassDark, C.grassLight);
      leafLo(k, [-0.4, 0.02, 0.09], -1.4, 0.28, 0.12, 0.05, C.grass, C.grassLight);
    },
  },
  // ------------------------------------------------------------------ 竹篱笆
  {
    id: 'decor_bamboo_fence', name: '竹篱笆', cat: 'decor', size: [1, 1], price: { coin: 22, wood: 2 }, rarity: 1, level: 2, island: 'maple',
    desc: '青竹用麻绳一捆，风一吹就咯吱作响。',
    build: (k) => {
      const xs = [-0.445, -0.222, 0, 0.222, 0.445], hs = [0.54, 0.47, 0.52, 0.48, 0.55];
      // 斜撑（在后侧，不挡正面的绑绳）
      k.add(cyl(0.03, 0.03, 0.72, 8), C.bambooDark, { p: [-0.02, 0.27, -0.055], r: [0, 0, -0.95] }, { top: C.bamboo, ao: 0.15 });
      // 两道横向竹竿：长 1.0，正好落在 x=±0.5
      for (const y of [0.17, 0.37]) {
        k.add(cyl(0.036, 0.036, 1.0, 8), C.olive, { p: [0, y, 0.058], r: [0, 0, Math.PI / 2] }, { top: C.autumnGold, ao: 0.1 });
        for (const x of [-0.32, 0.3]) k.add(cyl(0.044, 0.044, 0.028, 8), C.bambooDark, { p: [x, y, 0.058], r: [0, 0, Math.PI / 2] }, { top: C.bamboo });
      }
      // 竖竹、竹节与封顶
      for (let i = 0; i < xs.length; i++) {
        const x = xs[i], h = hs[i];
        k.add(cyl(0.048, 0.052, h, 10), C.bambooDark, { p: [x, h / 2, 0] }, { top: C.bamboo, ao: 0.18 });
        for (const f of [0.36, 0.7]) k.add(cyl(0.058, 0.058, 0.026, 8), C.olive, { p: [x, h * f, 0] }, { top: C.lime });
        k.add(cyl(0.043, 0.047, 0.024, 10), C.woodPale, { p: [x, h + 0.006, 0] }, { top: C.cream });
      }
      // 麻绳捆扎与绳结
      for (const x of xs) for (const y of [0.17, 0.37]) {
        k.add(cyl(0.06, 0.06, 0.055, 8), C.woodPale, { p: [x, y, 0.012] }, { top: C.cream });
      }
      for (const [x, y] of [[-0.445, 0.17], [-0.445, 0.37], [0.445, 0.17], [0.445, 0.37]] as Array<[number, number]>) {
        ball(k, 0.036, C.woodPale, { p: [x, y, 0.098] }, { top: C.cream, ao: 0.08 }, 6, 4);
      }
      // 顶上的几片竹叶
      leafLo(k, [0.445, 0.55, 0.0], 0.5, 0.55, 0.19, 0.055, C.leaf, C.leafLight);
      leafLo(k, [0.45, 0.56, -0.02], 2.2, 0.7, 0.16, 0.05, C.leafDark, C.leaf);
      leafLo(k, [-0.445, 0.54, 0.02], -0.9, 0.5, 0.16, 0.05, C.leaf, C.leafLight);
    },
  },
  // ------------------------------------------------------------------ 冰栏杆
  {
    id: 'decor_ice_fence', name: '冰栏杆', cat: 'decor', size: [1, 1], price: { coin: 26, stone: 2 }, rarity: 2, level: 3, island: 'frost',
    desc: '指尖一碰就发凉，雪地里却亮得像一排小灯。',
    build: (k) => {
      // 地面积雪
      drift(k, 0.19, 7, { p: [-0.23, 0.055, 0.01], s: [1.6, 0.5, 0.95] });
      drift(k, 0.16, 11, { p: [0.24, 0.05, 0.0], s: [1.55, 0.45, 0.9] });
      // 贯通 ±0.5 的冰质上下横梁
      rb(k, 1.0, 0.075, 0.085, C.ice, { p: [0, 0.4, 0] }, { top: C.iceLight, flat: true, ao: 0.05 }, 0.025, 1);
      rb(k, 1.0, 0.055, 0.07, C.iceDark, { p: [0, 0.145, 0] }, { top: C.ice, flat: true, ao: 0.1 }, 0.02, 1);
      // 两端冰柱 + 发光冰晶顶
      for (const sx of [-1, 1]) {
        k.add(cyl(0.055, 0.082, 0.46, 6), C.iceDark, { p: [sx * 0.42, 0.23, 0] }, { top: C.ice, flat: true, ao: 0.15 });
        k.add(cyl(0.07, 0.07, 0.03, 6), C.ice, { p: [sx * 0.42, 0.455, 0] }, { top: C.iceLight, flat: true });
        k.add(sph(0.072, 6, 4), C.iceLight, { p: [sx * 0.42, 0.535, 0], s: [1, 1.35, 1] }, { top: C.white, flat: true, glow: true });
      }
      // 五根菱形冰晶栏杆
      const bal: Array<[number, number]> = [[-0.28, 0], [-0.14, 1], [0, 0], [0.14, 1], [0.28, 0]];
      for (const [x, k2] of bal) {
        k.add(lathe([[0, 0], [0.038, 0], [0.054, 0.075], [0.036, 0.16], [0.02, 0.21], [0, 0.22]], 6), k2 ? C.ice : C.iceLight, { p: [x, 0.155, 0] }, { top: k2 ? C.iceLight : C.white, flat: true });
      }
      // 横梁下的小冰凌
      for (const [x, h] of [[-0.36, 0.12], [-0.2, 0.085], [0, 0.14], [0.17, 0.09], [0.34, 0.115]] as Array<[number, number]>) {
        k.add(cone(0.025, h, 5), C.iceLight, { p: [x, 0.348 - h / 2, 0.03], r: [Math.PI, 0, 0] }, { top: C.white, flat: true });
      }
      // 横梁上的一小撮积雪
      drift(k, 0.085, 15, { p: [-0.08, 0.445, 0], s: [1.5, 0.35, 0.7] }, C.snowShade, C.white);
    },
  },
  // ------------------------------------------------------------------ 木路牌
  {
    id: 'decor_signpost', name: '木路牌', cat: 'decor', size: [1, 1], price: { coin: 50, wood: 4 }, rarity: 1, level: 1,
    desc: '左边是花园，右边是海，其实哪边都不赶时间。',
    build: (k) => {
      // 土石小堆与木桩
      k.add(lump(0.2, 21, 0.1, 2.2, 1), C.stone, { p: [0, 0.09, 0], s: [1.5, 0.48, 1.3] }, { top: C.stoneLight, ao: 0.2 });
      rb(k, 0.11, 1.28, 0.11, C.wood, { p: [0, 0.05, -0.02], b: true }, { top: C.woodLight, ao: 0.25 }, 0.04, 1);
      ball(k, 0.072, C.woodDark, { p: [0, 1.36, -0.02] }, { top: C.wood }, 8, 6);
      k.add(cone(0.034, 0.1, 8), C.woodLight, { p: [0, 1.46, -0.02] }, { top: C.woodPale });
      // 两块指向相反的箭头木牌
      const arrow = (len: number, h: number, dir: number, tip: number): Array<[number, number]> => {
        const pts: Array<[number, number]> = [[-dir * len / 2, -h / 2], [dir * (len / 2 - tip), -h / 2], [dir * len / 2, 0], [dir * (len / 2 - tip), h / 2], [-dir * len / 2, h / 2]];
        return dir < 0 ? pts.reverse() : pts;
      };
      const board = (p: V3, yaw: number, dir: number, color: Col, top: Col) => {
        k.group({ p, r: [0, yaw, 0] }, () => {
          k.add(extrude(arrow(0.68, 0.2, dir, 0.16), 0.05, 0.018), color, {}, { top, ao: 0.14 });
          // 木牌上的刻字
          rb(k, 0.24, 0.026, 0.02, C.woodDark, { p: [-dir * 0.1, 0.034, 0.048] }, {}, 0.008, 1);
          rb(k, 0.16, 0.022, 0.02, C.woodDark, { p: [-dir * 0.06, -0.034, 0.048] }, {}, 0.008, 1);
          ball(k, 0.022, C.goldDark, { p: [dir * 0.27, 0, 0.05] }, { top: C.gold }, 6, 4);
        });
      };
      board([0.08, 0.99, 0.055], 0.21, 1, C.woodLight, C.woodPale);
      board([-0.07, 0.67, 0.07], -0.23, -1, C.wood, C.woodLight);
      // 脚下草叶与小花
      leafLo(k, [-0.16, 0.09, 0.1], -0.4, 0.35, 0.17, 0.06, C.grassDark, C.grassLight);
      leafLo(k, [-0.1, 0.09, 0.13], -1.3, 0.3, 0.14, 0.055, C.grass, C.grassLight);
      leafLo(k, [0.14, 0.09, 0.08], 0.7, 0.4, 0.15, 0.055, C.grassDark, C.grassLight);
      leafLo(k, [0.08, 0.09, 0.12], 1.6, 0.28, 0.13, 0.05, C.grass, C.grassLight);
      bloom(k, [0.14, 0.25, 0.13], { color: C.white, top: C.cream, center: C.yellow, n: 4, len: 0.085, wid: 0.062, rx: 0.9, ry: 0.3 });
      rod(k, [0.13, 0.07, 0.11], [0.14, 0.26, 0.12], 0.012, 0.011, C.leaf, { top: C.leafLight }, 5);
    },
  },
  // ------------------------------------------------------------------ 花园小矮人
  {
    id: 'decor_gnome', name: '花园小矮人', cat: 'decor', size: [1, 1], price: { coin: 90 }, rarity: 1, level: 2,
    desc: '戴着尖尖红帽守花圃，谁路过都要被它逗笑。',
    build: (k) => {
      // 圆头小靴子
      for (const sx of [-1, 1]) rb(k, 0.16, 0.13, 0.24, C.furDark, { p: [sx * 0.1, 0, 0.03], b: true }, { top: C.trunk, ao: 0.22 }, 0.055, 1);
      // 蓝色束腰上衣
      k.add(lathe([[0, 0], [0.2, 0], [0.24, 0.03], [0.23, 0.12], [0.185, 0.26], [0.15, 0.36], [0.12, 0.4], [0, 0.4]], 12), C.doorBlue, { p: [0, 0.09, 0] }, { top: C.blue, ao: 0.2 });
      // 腰带与金扣
      k.add(cyl(0.212, 0.222, 0.052, 12), C.furDark, { p: [0, 0.3, 0] }, { top: C.trunk });
      ball(k, 0.036, C.gold, { p: [0, 0.3, 0.21], s: [1.25, 1, 0.4] }, { top: C.lemon }, 6, 4);
      // 手臂与小手
      for (const sx of [-1, 1]) {
        ball(k, 1, C.doorBlue, { p: [sx * 0.205, 0.365, 0.04], r: [0.12, 0, sx * 0.62], s: [0.062, 0.145, 0.07] }, { top: C.blue, ao: 0.1 }, 8, 6);
        ball(k, 0.055, C.furCream, { p: [sx * 0.275, 0.292, 0.065] }, { top: C.cream, ao: 0.05 }, 6, 4);
      }
      // 圆脑袋、红鼻头、腮红与豆豆眼
      ball(k, 0.15, C.furCream, { p: [0, 0.6, 0.02] }, { top: C.cream, ao: 0.08 }, 12, 8);
      ball(k, 0.056, C.blush, { p: [0, 0.595, 0.16] }, { top: shade(C.blush, 0.28) }, 8, 6);
      for (const sx of [-1, 1]) {
        ball(k, 0.02, C.eye, { p: [sx * 0.056, 0.636, 0.14] }, {}, 6, 4);
        ball(k, 0.034, C.pink, { p: [sx * 0.088, 0.573, 0.128], s: [1, 0.8, 0.55] }, { top: C.sakuraLight }, 6, 4);
      }
      // 蓬松白胡子
      ball(k, 0.14, C.furWhite, { p: [0, 0.52, 0.115], s: [1.08, 1.12, 0.62] }, { top: C.white, ao: 0.08 }, 12, 8);
      ball(k, 0.075, C.furWhite, { p: [0, 0.408, 0.142] }, { top: C.white }, 8, 6);
      for (const sx of [-1, 1]) ball(k, 0.07, C.furWhite, { p: [sx * 0.09, 0.545, 0.13] }, { top: C.white }, 6, 4);
      // 歪歪的尖红帽 + 小圆球
      k.group({ p: [0, 0.7, 0.01], r: [0.07, 0, -0.17] }, () => {
        k.add(lathe([[0, 0], [0.03, 0], [0.205, 0.012], [0.21, 0.052], [0.185, 0.09], [0.11, 0.22], [0.048, 0.35], [0.008, 0.455], [0, 0.46]], 12), C.red, {}, { top: C.coral, ao: 0.12 });
        ball(k, 0.033, C.cream, { p: [0, 0.468, 0] }, { top: C.white }, 6, 4);
      });
      // 脚边的小红蘑菇
      k.add(cyl(0.028, 0.036, 0.09, 6), C.cream, { p: [-0.25, 0, 0.14], b: true }, { top: C.white, ao: 0.15 });
      ball(k, 1, C.red, { p: [-0.25, 0.105, 0.14], s: [0.085, 0.058, 0.085] }, { top: C.coral, ao: 0.1 }, 8, 6);
      ball(k, 0.018, C.white, { p: [-0.215, 0.118, 0.2] }, {}, 6, 4);
      ball(k, 0.014, C.white, { p: [-0.29, 0.125, 0.17] }, {}, 6, 4);
      // 草叶
      leafLo(k, [0.2, 0.015, 0.07], 0.35, 0.45, 0.15, 0.055, C.grassDark, C.grassLight);
      leafLo(k, [0.24, 0.015, 0.02], 1.1, 0.3, 0.12, 0.05, C.grass, C.grassLight);
    },
  },
  // ------------------------------------------------------------------ 沙堡
  {
    id: 'decor_sandcastle', name: '沙堡', cat: 'decor', size: [1, 1], price: { coin: 50 }, rarity: 1, level: 2, place: 'beach',
    desc: '潮水还没舍得带走它，小旗子先替城堡站岗。',
    build: (k) => {
      // 沙堆
      k.add(lump(0.44, 31, 0.1, 2.0, 2), C.sandDark, { p: [0, 0.1, 0.02], s: [1.02, 0.24, 0.98] }, { top: C.sand, ao: 0.22 });
      // 主塔
      k.add(lathe([[0, 0], [0.18, 0], [0.168, 0.06], [0.158, 0.4], [0.172, 0.44], [0.172, 0.48], [0, 0.48]], 12), C.sand, { p: [0, 0.14, -0.06] }, { top: C.cream, ao: 0.16 });
      for (const [mx, mz] of [[-0.12, -0.06], [0.12, -0.06], [0, 0.06], [0, -0.18]] as Array<[number, number]>) {
        rb(k, 0.078, 0.085, 0.078, C.sand, { p: [mx, 0.615, mz], b: true }, { top: C.cream }, 0.028, 1);
      }
      // 前墙
      rb(k, 0.62, 0.23, 0.22, C.sand, { p: [0, 0.135, 0.075], b: true }, { top: C.cream, ao: 0.14 }, 0.07, 1);
      for (const x of [-0.235, -0.078, 0.078, 0.235]) {
        rb(k, 0.086, 0.085, 0.2, C.sand, { p: [x, 0.36, 0.075], b: true }, { top: C.cream }, 0.028, 1);
      }
      // 拱形城门洞
      k.add(extrude(archPts(0.25, 0.25, 5), 0.03, 0.012), C.soilDark, { p: [0, 0.14, 0.198] }, { ao: 0.1 });
      // 塔顶小旗
      k.add(cyl(0.018, 0.023, 0.46, 6), C.woodLight, { p: [0, 0.9, -0.06] }, { top: C.woodPale, ao: 0.1 });
      k.add(extrude([[0, 0], [0, -0.11], [0.22, -0.055]], 0.018, 0.008), C.red, { p: [0.012, 1.025, -0.06] }, { top: C.coral, ao: 0.08 });
      ball(k, 0.028, C.gold, { p: [0, 1.14, -0.06] }, { top: C.lemon }, 6, 4);
      // 沙堆上的小海星与贝壳
      k.add(extrude(starPts(5, 0.085, 0.036, Math.PI / 2), 0.025, 0.01), C.coral, { p: [-0.27, 0.17, 0.34], r: [-Math.PI / 2 + 0.12, 0.35, 0] }, { top: C.orange, ao: 0.06 });
      ball(k, 0.05, C.pink, { p: [0.27, 0.17, 0.31], s: [1, 0.5, 1] }, { top: C.sakuraLight, ao: 0.08 }, 6, 4);
      ball(k, 0.036, C.cream, { p: [0.35, 0.165, 0.22], s: [1, 0.55, 1] }, { top: C.white, ao: 0.08 }, 6, 4);
      ball(k, 0.03, C.stoneLight, { p: [-0.35, 0.14, 0.2] }, { top: C.white }, 6, 4);
    },
  },
  // ------------------------------------------------------------------ 独轮车
  {
    id: 'decor_wheelbarrow', name: '独轮车', cat: 'decor', size: [1, 1], price: { coin: 150, wood: 12 }, rarity: 2, level: 3,
    desc: '一车刚剪下的花，正要晃晃悠悠运去花圃。',
    build: (k) => {
      const wx = 0.285, wy = 0.185;
      // 车轮：轮胎 + 轮毂 + 木辐条 + 轮轴
      k.add(tor(0.135, 0.045, 6, 14), C.rubber, { p: [wx, wy, 0] }, { top: C.ironLight, ao: 0.12 });
      for (const a of [0.55, -0.55, 1.6]) k.add(cyl(0.015, 0.015, 0.25, 5), C.woodPale, { p: [wx, wy, 0], r: [0, 0, a] }, { top: C.cream, ao: 0.05 });
      ball(k, 0.05, C.woodLight, { p: [wx, wy, 0], s: [1, 1, 0.75] }, { top: C.gold, ao: 0.1 }, 6, 4);
      k.add(cyl(0.028, 0.028, 0.34, 8), C.iron, { p: [wx, wy, 0], r: [Math.PI / 2, 0, 0] }, { top: C.ironLight });
      // 青色车斗 + 卷边
      rb(k, 0.52, 0.23, 0.42, C.doorTeal, { p: [-0.05, 0.355, 0], b: true }, { top: C.cyan, ao: 0.22 }, 0.09, 2);
      rb(k, 0.57, 0.06, 0.47, C.doorTeal, { p: [-0.05, 0.565, 0] }, { top: C.cyan, ao: 0.05 }, 0.028, 1);
      for (const x of [-0.25, 0.15]) ball(k, 0.022, C.cream, { p: [x, 0.45, 0.212] }, { top: C.white }, 6, 4);
      // 土堆与三朵小花
      ball(k, 1, C.soilDark, { p: [-0.05, 0.595, 0], s: [0.23, 0.065, 0.18] }, { top: C.soil, ao: 0.1 }, 8, 6);
      const flowers: Array<{ x: number; z: number; h: number; dx: number; color: Col; top: Col; center?: Col; ry: number }> = [
        { x: -0.2, z: -0.03, h: 0.2, dx: -0.03, color: C.pink, top: C.sakuraLight, ry: -0.15 },
        { x: -0.05, z: 0.02, h: 0.27, dx: 0.0, color: C.yellow, top: C.lemon, center: C.orange, ry: 0.12 },
        { x: 0.11, z: -0.02, h: 0.18, dx: 0.03, color: C.lavender, top: C.white, ry: 0.28 },
      ];
      for (const f of flowers) {
        rod(k, [f.x, 0.63, f.z], [f.x + f.dx, 0.63 + f.h, f.z + 0.015], 0.013, 0.011, C.leaf, { top: C.leafLight }, 5);
        bloom(k, [f.x + f.dx, 0.63 + f.h, f.z + 0.02], { color: f.color, top: f.top, center: f.center, n: 4, len: 0.115, wid: 0.08, ry: f.ry });
      }
      leafLo(k, [-0.16, 0.62, -0.02], 2.6, 0.5, 0.14, 0.06, C.leafDark, C.leaf);
      leafLo(k, [-0.02, 0.63, 0.03], 0.4, 0.55, 0.13, 0.055, C.leaf, C.leafLight);
      leafLo(k, [0.09, 0.62, 0.0], -0.7, 0.5, 0.12, 0.05, C.leaf, C.leafLight);
      // 后车把、红握套与支腿
      for (const sz of [-1, 1]) {
        const z = sz * 0.15;
        rod(k, [-0.24, 0.4, z], [-0.47, 0.52, z], 0.028, 0.028, C.wood, { top: C.woodLight, ao: 0.18 }, 6);
        rod(k, [-0.455, 0.515, z], [-0.405, 0.496, z], 0.037, 0.037, C.clothRed, { top: C.coral }, 6);
        ball(k, 0.03, C.woodDark, { p: [-0.475, 0.522, z] }, { top: C.wood }, 6, 4);
        rod(k, [-0.26, 0.335, sz * 0.14], [0.27, 0.185, sz * 0.12], 0.026, 0.024, C.wood, { top: C.woodLight, ao: 0.2 }, 6);
        rod(k, [-0.22, 0.36, sz * 0.15], [-0.27, 0.045, sz * 0.17], 0.026, 0.022, C.wood, { top: C.woodLight, ao: 0.2 }, 6);
        ball(k, 0.04, C.woodDark, { p: [-0.27, 0.04, sz * 0.17], s: [1, 0.5, 1] }, { top: C.wood }, 6, 4);
      }
    },
  },
  // ------------------------------------------------------------------ 冲浪板
  {
    id: 'decor_surfboard', name: '冲浪板', cat: 'decor', size: [1, 1], price: { coin: 140 }, rarity: 2, level: 4, place: 'beach',
    desc: '把海浪的声音留在板面上，等下一次涨潮。',
    build: (k) => {
      // 沙堆
      k.add(lump(0.36, 17, 0.1, 2.2, 2), C.sandDark, { p: [0, 0.1, 0.02], s: [1.04, 0.27, 1.0] }, { top: C.sand, ao: 0.2 });
      // 斜插在沙里的冲浪板（正面朝向镜头）
      k.group({ p: [-0.03, 0.1, 0], r: [0.06, 0.26, -0.34] }, () => {
        const cy = 0.74;
        // 天蓝色板身
        k.add(sph(1, 16, 12), C.sky, { p: [0, cy, 0], s: [0.185, 0.74, 0.042] }, { top: C.iceLight, ao: 0.1 });
        // 三条饱满的奶油 / 珊瑚 / 明黄横纹
        k.add(sph(1, 12, 8), C.cream, { p: [0, 0.94, 0], s: [0.178, 0.095, 0.048] }, { top: C.white });
        k.add(sph(1, 12, 8), C.coral, { p: [0, 0.74, 0], s: [0.185, 0.09, 0.049] }, { top: C.red });
        k.add(sph(1, 12, 8), C.roofYellow, { p: [0, 0.54, 0], s: [0.179, 0.085, 0.048] }, { top: C.lemon });
        // 纵向奶油色中线条
        k.add(sph(1, 12, 8), C.cream, { p: [0, cy, 0], s: [0.042, 0.7, 0.052] }, { top: C.white });
        // 板尾小鳍
        k.add(sph(1, 8, 6), C.roofTeal, { p: [0, 0.17, -0.1], r: [0.5, 0, 0.3], s: [0.022, 0.1, 0.1] }, { top: C.cyan });
      });
      // 沙堆上的贝壳与小石头
      ball(k, 0.05, C.pink, { p: [-0.24, 0.175, 0.26], s: [1, 0.5, 1] }, { top: C.sakuraLight, ao: 0.08 }, 6, 4);
      ball(k, 0.04, C.cream, { p: [0.26, 0.175, 0.24], s: [1, 0.55, 1] }, { top: C.white, ao: 0.08 }, 6, 4);
      ball(k, 0.034, C.stoneLight, { p: [-0.14, 0.16, 0.32] }, { top: C.white }, 6, 4);
    },
  },
  // ------------------------------------------------------------------ 花拱门
  {
    id: 'decor_arch', name: '花拱门', cat: 'decor', size: [2, 1], price: { coin: 280, wood: 30 }, rarity: 2, level: 4,
    desc: '从花藤下走过，衣角也会沾上一缕香气。',
    build: (k) => {
      // 两根木柱（内净宽约 1.1、净高约 1.5，可以从中间穿过）
      for (const sx of [-1, 1]) {
        rb(k, 0.13, 1.02, 0.13, C.wood, { p: [sx * 0.62, 0, 0], b: true }, { top: C.woodLight, ao: 0.25 }, 0.045, 2);
        k.add(lump(0.15, 20 + sx, 0.1, 2.2, 1), C.stone, { p: [sx * 0.62, 0.035, 0.05], s: [1.2, 0.55, 1.05] }, { top: C.stoneLight, ao: 0.2 });
      }
      // 前后两根拱梁 + 中间的短横档
      for (const z of [-0.11, 0.11]) {
        const pts: V3[] = [[-0.63, 0.9, z]];
        for (let i = 0; i <= 8; i++) { const a = Math.PI - (i / 8) * Math.PI; pts.push([0.62 * Math.cos(a), 1.06 + 0.62 * Math.sin(a), z]); }
        pts.push([0.63, 0.9, z]);
        k.add(tube(pts, 0.072, 16, 6), C.wood, {}, { top: C.woodLight, ao: 0.12 });
      }
      for (const a of [0.32, 0.72, 1.12, 1.57, 2.02, 2.42, 2.82]) {
        k.add(cyl(0.024, 0.024, 0.22, 6), C.woodDark, { p: [0.62 * Math.cos(a), 1.06 + 0.62 * Math.sin(a), 0], r: [Math.PI / 2, 0, 0] }, { top: C.wood });
      }
      // 爬藤叶片（18 片）
      const leaves: Array<[number, number, number, number, number, number, boolean]> = [
        [0.56, 1.02, 0.07, -0.5, 0.4, 0.15, true], [0.7, 0.86, 0.07, 1.25, 0.3, 0.15, false],
        [0.57, 0.62, 0.075, -0.8, 0.3, 0.14, true], [0.68, 0.4, 0.07, 0.5, 0.5, 0.15, false],
        [0.53, 1.22, 0.06, -0.9, 0.35, 0.15, true], [0.38, 1.47, 0.06, -0.6, 0.3, 0.16, false],
        [0.18, 1.65, 0.06, -0.9, 0.25, 0.15, true], [-0.02, 1.76, 0.05, 0.2, 0.15, 0.16, false],
        [-0.22, 1.67, 0.06, 0.8, 0.3, 0.15, true], [-0.42, 1.47, 0.06, 0.7, 0.35, 0.16, false],
        [-0.58, 1.17, 0.06, 0.9, 0.4, 0.15, true], [-0.56, 0.95, 0.07, -1.25, 0.3, 0.15, false],
        [-0.68, 0.68, 0.07, 0.7, 0.3, 0.14, true], [-0.56, 0.42, 0.07, -0.5, 0.45, 0.15, false],
        [-0.7, 0.28, 0.06, 0.6, 0.35, 0.14, false], [0.25, 1.73, 0.04, 2.5, 0.2, 0.15, true],
        [-0.28, 1.68, 0.04, -2.5, 0.2, 0.15, false], [0.6, 0.2, 0.07, 0.9, 0.55, 0.14, true],
        [0.3, 1.36, 0.06, 1.15, 0.3, 0.15, true],
      ];
      for (const [x, y, z, yaw, pitch, len, dark] of leaves) {
        leafLo(k, [x, y, z], yaw, pitch, len, 0.06, dark ? C.leafDark : C.leaf, dark ? C.leaf : C.leafLight);
      }
      // 花团（9 朵，颜色错落）
      const flowers: Array<{ p: V3; c: Col; t: Col; ce?: Col; n: number; len: number; ry?: number; rx?: number }> = [
        { p: [-0.18, 1.64, 0.16], c: C.pink, t: C.sakuraLight, n: 5, len: 0.155, ry: -0.2 },
        { p: [0.06, 1.74, 0.15], c: C.rose, t: C.sakuraLight, n: 5, len: 0.155, ry: 0.1 },
        { p: [0.34, 1.54, 0.15], c: C.white, t: C.cream, n: 4, len: 0.15, ry: 0.25 },
        { p: [0.58, 1.2, 0.15], c: C.yellow, t: C.lemon, ce: C.orange, n: 4, len: 0.145, ry: 0.1 },
        { p: [0.64, 0.78, 0.15], c: C.coral, t: C.orange, ce: C.lemon, n: 5, len: 0.145 },
        { p: [0.6, 0.46, 0.15], c: C.lavender, t: C.white, n: 4, len: 0.14 },
        { p: [-0.56, 1.2, 0.15], c: C.violet, t: C.lavender, ce: C.lemon, n: 4, len: 0.145, ry: -0.1 },
        { p: [-0.64, 0.82, 0.15], c: C.white, t: C.cream, n: 5, len: 0.145 },
        { p: [-0.6, 0.48, 0.15], c: C.pink, t: C.clothPink, n: 4, len: 0.14 },
        { p: [0.24, 1.7, 0.12], c: C.cream, t: C.white, ce: C.yellow, n: 4, len: 0.14, ry: 0.2 },
      ];
      for (const f of flowers) bloom(k, f.p, { color: f.c, top: f.t, center: f.ce, n: f.n, len: f.len, wid: f.len * 0.66, ry: f.ry ?? 0, rx: f.rx });
    },
  },
  // ------------------------------------------------------------------ 花架
  {
    id: 'decor_trellis', name: '花架', cat: 'decor', size: [2, 1], price: { coin: 220, wood: 26 }, rarity: 2, level: 4,
    desc: '木格上爬满花藤，风一过就抖落几片花瓣。',
    build: (k) => {
      // 柱脚石、立柱与圆木柱头
      for (const sx of [-1, 1]) {
        rb(k, 0.22, 0.085, 0.38, C.stoneLight, { p: [sx * 0.82, 0, 0], b: true }, { top: C.white, ao: 0.2 }, 0.03, 1);
        rb(k, 0.11, 1.46, 0.11, C.wood, { p: [sx * 0.82, 0.06, 0], b: true }, { top: C.woodLight, ao: 0.22 }, 0.038, 1);
        ball(k, 0.064, C.woodDark, { p: [sx * 0.82, 1.575, 0] }, { top: C.wood }, 8, 6);
      }
      // 上下横梁
      rb(k, 1.78, 0.09, 0.09, C.wood, { p: [0, 1.38, 0] }, { top: C.woodLight, ao: 0.12 }, 0.035, 1);
      rb(k, 1.6, 0.075, 0.075, C.wood, { p: [0, 0.2, 0] }, { top: C.woodLight, ao: 0.15 }, 0.03, 1);
      // 木格条
      for (const x of [-0.45, -0.15, 0.15, 0.45]) rb(k, 0.05, 1.12, 0.045, C.woodLight, { p: [x, 0.79, -0.005] }, { top: C.woodPale, ao: 0.08, jit: 0.04 }, 0.02, 1);
      for (const y of [0.47, 0.78, 1.09]) rb(k, 1.58, 0.048, 0.048, C.woodLight, { p: [0, y, 0.018] }, { top: C.woodPale, ao: 0.08, jit: 0.04 }, 0.02, 1);
      // 攀爬的藤茎
      k.add(tube([[-0.72, 0.1, 0.055], [-0.82, 0.42, 0.06], [-0.7, 0.72, 0.065], [-0.86, 1.0, 0.06], [-0.68, 1.27, 0.065], [-0.34, 1.41, 0.065], [0.06, 1.36, 0.065]], 0.022, 14, 5), C.leafDark, {}, { top: C.leafLight, ao: 0.1 });
      k.add(tube([[0.72, 0.1, 0.055], [0.82, 0.46, 0.06], [0.68, 0.72, 0.065], [0.6, 0.98, 0.07]], 0.02, 10, 5), C.leafDark, {}, { top: C.leafLight, ao: 0.1 });
      k.add(tube([[0.02, 0.16, 0.06], [0.1, 0.5, 0.065], [-0.04, 0.86, 0.065], [0.1, 1.2, 0.065]], 0.018, 10, 5), C.leaf, {}, { top: C.leafLight, ao: 0.08 });
      // 叶片
      const leaves: Array<[number, number, number, number, number, boolean]> = [
        [-0.72, 0.3, 0.08, 0.4, 0.35, true], [-0.86, 0.62, 0.07, 0.9, 0.4, false],
        [-0.7, 0.98, 0.08, -0.5, 0.35, true], [-0.46, 1.43, 0.05, 0.3, 0.25, false],
        [-0.08, 1.44, 0.04, -0.4, 0.3, true], [0.28, 1.42, 0.05, 0.6, 0.25, false],
        [0.66, 0.84, 0.08, 1.0, 0.35, true], [0.86, 0.42, 0.07, 0.5, 0.4, false],
        [0.62, 0.32, 0.08, -0.7, 0.4, true], [-0.18, 0.62, 0.06, 0.8, 0.2, true],
        [0.3, 0.88, 0.06, -0.5, 0.2, false], [0.02, 1.12, 0.08, 0.2, 0.3, true],
        [-0.42, 1.16, 0.07, 0.5, 0.25, false], [0.5, 0.45, 0.07, -0.4, 0.3, true],
        [-0.74, 0.1, 0.05, -0.7, 0.55, false], [0.74, 0.11, 0.06, 0.8, 0.5, true],
        [-0.72, 1.1, 0.06, -1.2, 0.3, true], [0.72, 1.12, 0.06, 1.2, 0.3, false],
      ];
      for (const [x, y, z, yaw, pitch, dark] of leaves) leafLo(k, [x, y, z], yaw, pitch, 0.14, 0.06, dark ? C.leafDark : C.leaf, dark ? C.leaf : C.leafLight);
      // 花团
      const flowers: Array<{ p: V3; c: Col; t: Col; ce?: Col; n: number; len: number; ry?: number }> = [
        { p: [-0.8, 0.5, 0.12], c: C.pink, t: C.sakuraLight, n: 5, len: 0.14, ry: -0.25 },
        { p: [-0.62, 0.87, 0.13], c: C.rose, t: C.sakuraLight, n: 5, len: 0.135, ry: 0.1 },
        { p: [-0.3, 1.28, 0.12], c: C.white, t: C.cream, n: 4, len: 0.13, ry: -0.1 },
        { p: [0.2, 1.29, 0.12], c: C.yellow, t: C.lemon, ce: C.orange, n: 4, len: 0.135, ry: 0.1 },
        { p: [0.6, 0.98, 0.13], c: C.coral, t: C.orange, ce: C.lemon, n: 4, len: 0.135, ry: 0.2 },
        { p: [0.76, 0.64, 0.13], c: C.lavender, t: C.white, n: 4, len: 0.13, ry: 0 },
        { p: [-0.06, 0.93, 0.1], c: C.pink, t: C.clothPink, n: 4, len: 0.12, ry: 0.15 },
      ];
      for (const f of flowers) bloom(k, f.p, { color: f.c, top: f.t, center: f.ce, n: f.n, len: f.len, wid: f.len * 0.66, ry: f.ry ?? 0 });
    },
  },
  // ------------------------------------------------------------------ 望远镜
  {
    id: 'decor_telescope', name: '望远镜', cat: 'decor', size: [1, 1], price: { coin: 260, wood: 10 }, rarity: 2, level: 6,
    desc: '天气好的晚上，把整片星空拉到眼前。',
    build: (k) => {
      const hubY = 0.95;
      // 三脚架与铜脚箍
      k.radial(3, (_i, a) => {
        const fx = Math.sin(a) * 0.34, fz = Math.cos(a) * 0.34;
        rod(k, [Math.sin(a) * 0.03, hubY - 0.04, Math.cos(a) * 0.03], [fx, 0.04, fz], 0.036, 0.024, C.woodDark, { top: C.wood, ao: 0.24 }, 8);
        ball(k, 0.046, C.woodDark, { p: [fx, 0.022, fz], s: [1, 0.45, 1] }, { top: C.wood }, 6, 4);
        ball(k, 0.036, C.gold, { p: [fx, 0.048, fz] }, { top: C.lemon }, 6, 4);
      }, 0.4);
      // 中心木柱、黄铜箍与托盘
      k.add(cyl(0.046, 0.056, 0.16, 10), C.woodDark, { p: [0, hubY - 0.11, 0] }, { top: C.wood, ao: 0.15 });
      k.add(cyl(0.062, 0.05, 0.07, 10), C.goldDark, { p: [0, hubY - 0.015, 0] }, { top: C.gold });
      rb(k, 0.16, 0.1, 0.16, C.woodLight, { p: [0, hubY + 0.07, 0] }, { top: C.woodPale, ao: 0.12 }, 0.035, 1);
      // 黄铜支架臂与转轴旋钮
      for (const sx of [-1, 1]) {
        rod(k, [sx * 0.085, 1.055, 0], [sx * 0.1, 1.15, 0], 0.022, 0.018, C.goldDark, { top: C.gold }, 6);
        k.add(cyl(0.042, 0.042, 0.045, 8), C.gold, { p: [sx * 0.115, 1.15, 0], r: [0, 0, Math.PI / 2] }, { top: C.lemon });
      }
      // 黄铜镜筒（朝上并偏向镜头）
      k.group({ p: [0, 1.15, 0], r: [0.68, 0.42, 0] }, () => {
        k.add(rcyl(0.062, 0.078, 0.44, 0.02, 12), C.goldDark, { p: [0, 0.02, 0] }, { top: C.gold, ao: 0.08 });
        k.add(rcyl(0.105, 0.066, 0.2, 0.03, 12), C.goldDark, { p: [0, 0.42, 0] }, { top: C.gold, ao: 0.06 });
        k.add(cyl(0.113, 0.113, 0.035, 12), C.bronze, { p: [0, 0.625, 0] }, { top: C.goldDark });
        k.add(cyl(0.088, 0.088, 0.02, 12), C.glassDark, { p: [0, 0.648, 0] }, { top: C.sky, ao: 0.05 });
        for (const y of [0.14, 0.33]) k.add(cyl(0.083, 0.086, 0.035, 12), C.goldDark, { p: [0, y, 0] }, { top: C.gold, ao: 0.05 });
        // 调焦筒与眼罩
        k.add(cyl(0.064, 0.036, 0.14, 10), C.goldDark, { p: [0, -0.03, 0] }, { top: C.gold });
        k.add(cyl(0.048, 0.04, 0.06, 10), C.charcoal, { p: [0, -0.13, 0] }, { top: C.woodDark });
        // 小寻星镜
        k.add(cyl(0.03, 0.036, 0.24, 8), C.goldDark, { p: [0.105, 0.27, 0] }, { top: C.gold });
        k.add(cyl(0.04, 0.04, 0.03, 8), C.bronze, { p: [0.105, 0.395, 0] }, { top: C.goldDark });
        for (const y of [0.2, 0.34]) k.add(cyl(0.016, 0.016, 0.09, 6), C.goldDark, { p: [0.065, y, 0], r: [0, 0, Math.PI / 2] }, { top: C.gold });
      });
      // 脚边的星图卷轴
      rod(k, [-0.3, 0.045, 0.16], [0.02, 0.05, 0.27], 0.04, 0.04, C.woodPale, { top: C.white, ao: 0.12 }, 8);
      rod(k, [-0.16, 0.047, 0.205], [-0.12, 0.048, 0.22], 0.045, 0.045, C.clothRed, { top: C.coral }, 8);
      // 草叶
      leafLo(k, [-0.12, 0.02, 0.26], -0.5, 0.35, 0.13, 0.05, C.grassDark, C.grassLight);
      leafLo(k, [-0.04, 0.02, 0.3], 0.4, 0.3, 0.11, 0.045, C.grass, C.grassLight);
    },
  },
  // ------------------------------------------------------------------ 纸灯笼
  {
    id: 'decor_paper_lantern', name: '纸灯笼', cat: 'decor', size: [1, 1], price: { coin: 120, wood: 6 }, rarity: 2, level: 4, island: 'maple',
    desc: '纸罩里裹着一小团暖光，晚归的人远远就能看见。',
    build: (k) => {
      // 木底座与黑漆托盘
      k.add(lathe([[0, 0], [0.25, 0], [0.27, 0.035], [0.25, 0.075], [0.19, 0.11], [0, 0.11]], 14), C.woodDark, {}, { top: C.wood, ao: 0.25 });
      k.add(cyl(0.15, 0.165, 0.05, 12), C.charcoal, { p: [0, 0.135, 0] }, { top: C.slate, ao: 0.1 });
      // 发光纸罩（glow）
      k.add(lathe([[0, 0], [0.125, 0], [0.2, 0.07], [0.235, 0.2], [0.225, 0.32], [0.17, 0.43], [0.12, 0.47], [0, 0.47]], 14), C.orange, { p: [0, 0.16, 0] }, { top: C.lantern, glow: true });
      // 纸罩上的三道竹骨横箍
      const ribs: Array<[number, number, Col]> = [[0.28, 0.223, C.autumnRed], [0.4, 0.242, C.autumnRed], [0.52, 0.214, C.autumn]];
      for (const [y, r, c] of ribs) k.add(cyl(r, r + 0.002, 0.022, 14), c, { p: [0, y, 0] }, { glow: true });
      // 黑漆顶盖、金箍与金顶珠
      k.add(lathe([[0, 0], [0.15, 0], [0.165, 0.025], [0.15, 0.06], [0.11, 0.078], [0, 0.078]], 12), C.charcoal, { p: [0, 0.625, 0] }, { top: C.woodDark, ao: 0.1 });
      k.add(tor(0.155, 0.013, 5, 14), C.gold, { p: [0, 0.635, 0], r: [Math.PI / 2, 0, 0] }, { top: C.lemon });
      ball(k, 0.038, C.gold, { p: [0, 0.714, 0] }, { top: C.lemon }, 6, 4);
      // 提梁与金顶珠
      k.add(tube([[-0.135, 0.69, 0], [-0.14, 0.82, 0], [-0.075, 0.94, 0], [0, 0.975, 0], [0.075, 0.94, 0], [0.14, 0.82, 0], [0.135, 0.69, 0]], 0.022, 16, 5), C.wood, {}, { top: C.woodLight, ao: 0.1 });
      ball(k, 0.034, C.gold, { p: [0, 0.99, 0] }, { top: C.lemon }, 6, 4);
      // 正面金色星形徽记
      k.add(extrude(starPts(5, 0.075, 0.034, Math.PI / 2), 0.018, 0.006), C.gold, { p: [0, 0.42, 0.238] }, { top: C.lemon });
      // 底座上的两片枫叶
      leafLo(k, [-0.15, 0.114, 0.09], 0.45, 0.08, 0.13, 0.065, C.autumn, C.autumnGold);
      leafLo(k, [0.14, 0.114, 0.1], -0.6, 0.08, 0.12, 0.06, C.autumnRed, C.orange);
    },
  },
  // ------------------------------------------------------------------ 稻草人
  {
    id: 'decor_scarecrow', name: '稻草人', cat: 'decor', size: [1, 1], price: { coin: 130, wood: 10 }, rarity: 2, level: 4, island: 'maple',
    desc: '袖子灌满秋风，笑眯眯地替你看守一整片田。',
    build: (k) => {
      // 泥土小丘与主木桩、横臂
      k.add(lump(0.22, 27, 0.1, 2.2, 1), C.soilDark, { p: [0, 0.07, 0.04], s: [1.35, 0.42, 1.2] }, { top: C.soil, ao: 0.2 });
      k.add(cyl(0.042, 0.05, 1.24, 8), C.woodDark, { p: [0, 0.62, -0.02] }, { top: C.wood, ao: 0.25 });
      k.add(cyl(0.035, 0.038, 0.96, 8), C.wood, { p: [0, 0.93, -0.02], r: [0, 0, Math.PI / 2] }, { top: C.woodLight });
      // 红衬衫身体与两只袖子
      rb(k, 0.44, 0.42, 0.22, C.clothRed, { p: [0, 0.62, -0.02], b: true }, { top: C.coral, ao: 0.2 }, 0.075, 2);
      for (const sx of [-1, 1]) ball(k, 1, C.clothRed, { p: [sx * 0.31, 0.93, -0.02], r: [0, 0, sx * 0.06], s: [0.135, 0.078, 0.088] }, { top: C.coral, ao: 0.12 }, 8, 6);
      // 补丁、纽扣与麻绳腰带
      rb(k, 0.1, 0.1, 0.022, C.clothYellow, { p: [-0.11, 0.86, 0.095], r: [0, 0, 0.14] }, { top: C.lemon, ao: 0.05 }, 0.022, 1);
      for (const y of [0.82, 0.74]) ball(k, 0.022, C.cream, { p: [0, y, 0.098] }, { top: C.white }, 6, 4);
      rb(k, 0.462, 0.05, 0.24, C.woodPale, { p: [0, 0.735, -0.02] }, { top: C.cream, ao: 0.12 }, 0.02, 1);
      // 袖口探出的稻草
      for (const sx of [-1, 1]) for (const k2 of [-1, 0, 1]) {
        k.add(cone(0.028, 0.16, 5), C.autumnGold, { p: [sx * 0.455, 0.93 + 0.018 * k2, -0.02 + 0.035 * k2], r: [0.25 * k2 * sx, 0, -sx * (Math.PI / 2 + 0.14 * k2)] }, { top: C.yellow });
      }
      // 草领子与麻布脑袋
      k.add(cyl(0.14, 0.19, 0.065, 10), C.autumnGold, { p: [0, 1.045, -0.02] }, { top: C.yellow, ao: 0.1 });
      ball(k, 0.17, C.woodPale, { p: [0, 1.2, -0.02] }, { top: C.cream, ao: 0.1 }, 12, 8);
      // 豆豆眼、胡萝卜鼻子、缝线笑嘴与腮红
      for (const sx of [-1, 1]) ball(k, 0.02, C.eye, { p: [sx * 0.06, 1.245, 0.14] }, {}, 6, 4);
      k.add(cone(0.034, 0.14, 6), C.orange, { p: [0, 1.2, 0.2], r: [Math.PI / 2, 0, 0] }, { top: C.coral });
      for (const [x, y, z] of [[-0.058, 1.135, 0.132], [0, 1.108, 0.126], [0.058, 1.135, 0.132]] as Array<[number, number, number]>) ball(k, 0.015, C.eye, { p: [x, y, z] }, {}, 6, 4);
      for (const sx of [-1, 1]) ball(k, 0.03, C.pink, { p: [sx * 0.103, 1.17, 0.115], s: [1, 0.75, 0.45] }, { top: C.sakuraLight }, 6, 4);
      // 歪戴的草帽 + 帽带 + 小黄花
      k.group({ p: [0, 1.335, -0.02], r: [0.05, 0, 0.13] }, () => {
        k.add(lathe([[0, 0], [0.3, 0], [0.33, 0.02], [0.3, 0.05], [0.2, 0.075], [0.175, 0.2], [0.105, 0.27], [0, 0.29]], 12), C.autumnGold, {}, { top: C.lemon, ao: 0.12 });
        k.add(cyl(0.188, 0.192, 0.055, 12), C.autumnRed, { p: [0, 0.12, 0] }, { top: C.coral });
        bloom(k, [0.14, 0.15, 0.15], { color: C.yellow, top: C.lemon, center: C.autumnBrown, n: 4, len: 0.075, wid: 0.05, rx: 0.7, ry: 0.65 });
      });
      // 脚边的小南瓜、稻草与落叶
      ball(k, 1, C.orange, { p: [-0.26, 0.075, 0.16], s: [0.1, 0.085, 0.1] }, { top: C.autumnLight, ao: 0.15 }, 8, 6);
      k.add(cyl(0.016, 0.026, 0.065, 6), C.olive, { p: [-0.26, 0.155, 0.16] }, { top: C.leafDark });
      k.add(cone(0.03, 0.16, 5), C.autumnGold, { p: [0.22, 0.06, 0.13], r: [0, 0, -1.05] }, { top: C.yellow });
      k.add(cone(0.028, 0.14, 5), C.autumnGold, { p: [0.28, 0.055, 0.07], r: [0, 0, -1.45] }, { top: C.yellow });
      leafLo(k, [-0.16, 0.085, 0.18], -0.5, 0.25, 0.15, 0.06, C.autumn, C.autumnGold);
    },
  },
  // ------------------------------------------------------------------ 雪人
  {
    id: 'decor_snowman', name: '雪人', cat: 'decor', size: [1, 1], price: { coin: 90 }, rarity: 2, level: 3, island: 'frost',
    desc: '胡萝卜鼻子冻得通红，还是固执地朝你笑。',
    build: (k) => {
      // 雪地
      drift(k, 0.25, 3, { p: [-0.12, 0.09, 0.03], s: [1.45, 0.4, 1.2] });
      drift(k, 0.2, 9, { p: [0.2, 0.075, -0.02], s: [1.3, 0.38, 1.05] });
      // 三个大雪球
      ball(k, 0.3, C.snowShade, { p: [0, 0.29, 0] }, { top: C.snow, ao: 0.22 }, 14, 10);
      ball(k, 0.22, C.snow, { p: [0, 0.65, 0] }, { top: C.white, ao: 0.14 }, 12, 8);
      ball(k, 0.16, C.snow, { p: [0, 0.93, 0.01] }, { top: C.white, ao: 0.08 }, 10, 8);
      // 红围巾（一圈 + 垂下来的一截与奶油色横条）
      k.add(tor(0.168, 0.052, 6, 14), C.clothRed, { p: [0, 0.825, 0.005], r: [Math.PI / 2, 0, 0.06] }, { top: C.coral, ao: 0.1 });
      rb(k, 0.1, 0.33, 0.045, C.clothRed, { p: [0.13, 0.64, 0.165], r: [0.12, 0, 0.12] }, { top: C.coral, ao: 0.12 }, 0.025, 1);
      rb(k, 0.105, 0.045, 0.05, C.cream, { p: [0.143, 0.535, 0.176], r: [0.12, 0, 0.12] }, { top: C.white }, 0.022, 1);
      // 眼睛、胡萝卜鼻子与煤球笑嘴、腮红
      for (const sx of [-1, 1]) {
        ball(k, 0.022, C.eye, { p: [sx * 0.055, 0.985, 0.145] }, {}, 6, 4);
        ball(k, 0.032, C.pink, { p: [sx * 0.095, 0.925, 0.127], s: [1, 0.8, 0.45] }, { top: C.sakuraLight }, 6, 4);
      }
      k.add(cone(0.038, 0.15, 8), C.coral, { p: [0, 0.945, 0.215], r: [Math.PI / 2, 0, 0] }, { top: C.orange });
      for (const [x, y, z] of [[-0.06, 0.887, 0.155], [-0.02, 0.868, 0.158], [0.02, 0.868, 0.158], [0.06, 0.887, 0.155]] as Array<[number, number, number]>) ball(k, 0.014, C.charcoal, { p: [x, y, z] }, {}, 6, 4);
      // 三颗煤球纽扣
      for (const [y, z] of [[0.76, 0.195], [0.66, 0.23], [0.56, 0.205]] as Array<[number, number]>) ball(k, 0.022, C.charcoal, { p: [0, y, z] }, { top: C.slate }, 6, 4);
      // 树枝手臂
      const arms: Array<[V3, V3]> = [
        [[-0.18, 0.73, 0.02], [-0.39, 0.86, 0.035]], [[0.18, 0.73, 0.02], [0.39, 0.86, 0.035]],
        [[-0.33, 0.815, 0.03], [-0.35, 0.95, 0.03]], [[0.33, 0.815, 0.03], [0.35, 0.95, 0.03]],
        [[-0.36, 0.84, 0.035], [-0.455, 0.81, 0.04]], [[0.36, 0.84, 0.035], [0.455, 0.81, 0.04]],
      ];
      for (const [a, b] of arms) rod(k, a, b, 0.022, 0.015, C.woodDark, { top: C.wood, ao: 0.1 }, 6);
      // 歪戴的黑色礼帽、红帽带与冬青枝
      k.group({ p: [0, 1.045, 0], r: [0.04, 0, -0.11] }, () => {
        k.add(lathe([[0, 0], [0.25, 0], [0.255, 0.026], [0.2, 0.044], [0.155, 0.055], [0.15, 0.245], [0.13, 0.282], [0, 0.288]], 12), C.charcoal, {}, { top: C.slate, ao: 0.15 });
        k.add(cyl(0.162, 0.158, 0.055, 12), C.clothRed, { p: [0, 0.09, 0] }, { top: C.coral });
        leafLo(k, [0.12, 0.1, 0.12], 0.5, 0.3, 0.12, 0.055, C.leafDark, C.leafLight);
        ball(k, 0.026, C.red, { p: [0.135, 0.1, 0.155] }, { top: C.coral }, 6, 4);
        ball(k, 0.022, C.red, { p: [0.1, 0.085, 0.16] }, { top: C.coral }, 6, 4);
      });
    },
  },
  // ------------------------------------------------------------------ 冰雕（冰天鹅）
  {
    id: 'decor_ice_sculpture', name: '冰雕', cat: 'decor', size: [2, 2], price: { coin: 380, stone: 20 }, rarity: 3, level: 8, island: 'frost',
    desc: '一整块寒冰凿成的天鹅，月光下像随时会展翅飞走。',
    build: (k) => {
      // 雪地（放在基座两侧，不遮住正面的发光冰星）
      drift(k, 0.28, 5, { p: [0.62, 0.055, 0.08], s: [1.15, 0.32, 1.1] });
      drift(k, 0.26, 12, { p: [-0.58, 0.055, -0.12], s: [1.2, 0.34, 1.05] });
      // 八角冰晶基座（正面朝向镜头方向）
      k.add(cyl(0.68, 0.75, 0.2, 8), C.iceDark, { p: [0, 0.1, 0.03], r: [0, Math.PI / 8, 0] }, { top: C.ice, flat: true, ao: 0.15, jit: 0.04 });
      k.add(cyl(0.52, 0.64, 0.13, 8), C.ice, { p: [0, 0.26, 0.03], r: [0, Math.PI / 8, 0] }, { top: C.white, flat: true, ao: 0.08, jit: 0.04 });
      // 基座正面的发光冰星
      k.add(extrude(starPts(8, 0.095, 0.045, Math.PI / 2), 0.032, 0.008), C.gold, { p: [0.275, 0.1, 0.662], r: [0, Math.PI / 8, 0] }, { top: C.lemon, flat: true, glow: true });
      // 基座四角的冰晶簇
      for (const [a, h, glow] of [[0.39, 0.24, true], [1.96, 0.19, false], [3.53, 0.26, true], [5.11, 0.2, false]] as Array<[number, number, boolean]>) {
        const R = 0.76;
        k.add(cone(0.06, h, 5), glow ? C.iceLight : C.ice, { p: [R * Math.sin(a) + 0.03, 0.075 + h * 0.32, 0.03 + R * Math.cos(a)], r: [0.24 * Math.cos(a), 0, -0.24 * Math.sin(a)] }, { top: C.white, flat: true, glow });
      }
      // 基座上的冰面涟漪
      k.add(tor(0.34, 0.024, 4, 14), C.iceLight, { p: [0, 0.335, -0.04], r: [Math.PI / 2, 0, 0], s: [1, 0.82, 1] }, { top: C.white, flat: true });
      // 天鹅身体、胸脯
      k.add(sph(1, 12, 8), C.ice, { p: [0, 0.67, -0.05], s: [0.4, 0.35, 0.6] }, { top: C.iceLight, ao: 0.16, flat: true, jit: 0.05 });
      k.add(sph(1, 10, 8), C.iceLight, { p: [0, 0.8, 0.31], s: [0.3, 0.32, 0.3] }, { top: C.white, ao: 0.08, flat: true });
      // 三层冰晶翅膀
      for (const sx of [-1, 1]) {
        k.add(sph(1, 8, 6), C.iceLight, { p: [sx * 0.33, 0.99, -0.08], r: [-0.35, 0, -sx * 0.55], s: [0.078, 0.3, 0.48] }, { top: C.white, flat: true, jit: 0.04 });
        k.add(sph(1, 8, 6), C.ice, { p: [sx * 0.41, 0.88, -0.22], r: [-0.55, 0, -sx * 0.72], s: [0.064, 0.22, 0.39] }, { top: C.iceLight, flat: true });
        k.add(sph(1, 8, 6), C.ice, { p: [sx * 0.46, 0.76, -0.34], r: [-0.72, 0, -sx * 0.9], s: [0.052, 0.16, 0.31] }, { top: C.iceLight, flat: true });
      }
      // 翘起的冰晶尾羽
      k.add(cone(0.09, 0.46, 5), C.iceLight, { p: [0, 1.13, -0.68], r: [-0.95, 0, 0] }, { top: C.white, flat: true });
      k.add(cone(0.075, 0.38, 5), C.ice, { p: [-0.12, 1.1, -0.66], r: [-1.0, 0, 0.28] }, { top: C.iceLight, flat: true });
      k.add(cone(0.075, 0.38, 5), C.ice, { p: [0.12, 1.1, -0.66], r: [-1.0, 0, -0.28] }, { top: C.iceLight, flat: true });
      // 弯弯的长颈、脑袋、金喙与眼睛
      k.add(tube([[0, 0.92, 0.37], [0, 1.12, 0.49], [0, 1.34, 0.51], [0, 1.52, 0.54], [0, 1.62, 0.62], [0, 1.63, 0.72]], 0.085, 18, 6), C.iceLight, {}, { top: C.white, flat: true, ao: 0.05 });
      k.add(sph(1, 8, 6), C.ice, { p: [0, 0.94, 0.39], s: [0.145, 0.165, 0.145] }, { top: C.iceLight, flat: true });
      k.add(sph(1, 10, 8), C.iceLight, { p: [0, 1.63, 0.72], s: [0.125, 0.118, 0.16] }, { top: C.white, flat: true });
      k.add(cone(0.062, 0.18, 6), C.goldDark, { p: [0, 1.6, 0.89], r: [Math.PI / 2, 0, 0] }, { top: C.gold, flat: true });
      for (const sx of [-1, 1]) ball(k, 0.024, C.slate, { p: [sx * 0.1, 1.655, 0.74] }, { top: C.eye }, 6, 4);
    },
  },
];
