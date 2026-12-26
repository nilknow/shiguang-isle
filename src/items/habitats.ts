// 动物栖息地：放置后会吸引对应的小动物来岛上安家
import type { ItemDef } from './types';
import type { AddOpts, Col, Kit, V3, Xf } from '../gfx/geo';
import { box, sph, cyl, cone, tor, lathe, rcyl, tube, lump, extrude, archPts, roundPolyPts } from '../gfx/geo';
import { C, shade } from '../gfx/palette';

// ---------- 本文件专用的小工具：低细分基本体，1×1 总顶点（含发光）控制在 6000 以内 ----------
const rb = (k: Kit, w: number, h: number, d: number, color: Col, xf: Xf = {}, o: AddOpts = {}, r = 0.04, seg = 1) =>
  k.add(box(w, h, d, r, seg), color, xf, o);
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
/** 低面数雪堆 */
const drift = (k: Kit, r: number, seed: number, xf: Xf, color: Col = C.snowShade, top: Col = C.white) =>
  k.add(lump(r, seed, 0.1, 2.3, 1), color, xf, { top, ao: 0.18 });
export const habitats: ItemDef[] = [
  // ------------------------------------------------------------------ 已有示范：鸟屋（保留造型，压缩顶点 + 细节补强）
  {
    id: 'hab_birdhouse', name: '鸟屋', cat: 'habitat', size: [1, 1], price: { coin: 90, wood: 10 }, rarity: 1, level: 1,
    desc: '挂在木桩上的小屋，春天会有小鸟来敲门。',
    build: (k) => {
      // 木桩与托盘
      k.add(cyl(0.045, 0.06, 1.02, 8), C.wood, { p: [0, 0.51, -0.02] }, { top: C.woodLight, ao: 0.24 });
      rb(k, 0.3, 0.045, 0.3, C.woodDark, { p: [0, 1.0, 0] }, { top: C.wood }, 0.02, 1);
      // 蓝色小屋身
      rb(k, 0.4, 0.36, 0.34, C.wallBlue, { p: [0, 1.015, 0], b: true }, { top: C.white, ao: 0.16 }, 0.05, 2);
      // 圆门洞 + 木圈 + 小站杆
      ball(k, 0.078, C.charcoal, { p: [0, 1.24, 0.17], s: [1, 1, 0.35] }, { top: C.shadow }, 10, 8);
      k.add(tor(0.08, 0.022, 5, 12), C.wood, { p: [0, 1.24, 0.178] }, { top: C.woodLight });
      rod(k, [0, 1.16, 0.15], [0, 1.16, 0.31], 0.02, 0.018, C.woodDark, { top: C.wood }, 6);
      ball(k, 0.022, C.woodLight, { p: [0, 1.16, 0.31] }, { top: C.woodPale }, 6, 4);
      // 蓝色人字屋顶
      k.add(extrude(roundPolyPts([[-0.28, 0], [0.28, 0], [0, 0.22]], 0.045, 2), 0.46, 0.025), C.roofBlue, { p: [0, 1.35, 0] }, { top: C.sky, ao: 0.12 });
      // 屋脊上的小黄鸟
      ball(k, 0.066, C.yellow, { p: [0.05, 1.64, 0.03], s: [1, 0.9, 1.15] }, { top: C.lemon, ao: 0.08 }, 10, 8);
      ball(k, 0.05, C.yellow, { p: [0.05, 1.73, 0.085] }, { top: C.lemon }, 8, 6);
      k.add(cone(0.02, 0.055, 6), C.orange, { p: [0.05, 1.73, 0.145], r: [Math.PI / 2, 0, 0] }, { top: C.autumnLight });
      for (const sx of [-1, 1]) ball(k, 0.011, C.eye, { p: [0.05 + sx * 0.03, 1.738, 0.128] }, {}, 6, 4);
      ball(k, 0.038, C.autumnGold, { p: [0.05, 1.62, -0.075], s: [0.7, 0.45, 1.1] }, { top: C.lemon }, 6, 4);
      ball(k, 0.034, C.autumnGold, { p: [0.1, 1.635, 0.045], r: [0, 0.3, -0.3], s: [0.55, 0.8, 1.05] }, { top: C.lemon }, 6, 4);
      // 脚下的草丘、草叶与一朵小花
      k.add(lump(0.17, 15, 0.1, 2.2, 1), C.grassDark, { p: [-0.02, 0.06, 0.02], s: [1.5, 0.4, 1.2] }, { top: C.grass, ao: 0.2 });
      leafLo(k, [-0.16, 0.08, 0.1], -0.5, 0.4, 0.15, 0.055, C.grassDark, C.grassLight);
      leafLo(k, [-0.1, 0.08, 0.12], -1.2, 0.3, 0.12, 0.05, C.grass, C.grassLight);
      leafLo(k, [0.14, 0.08, 0.1], 0.7, 0.4, 0.14, 0.055, C.grassDark, C.grassLight);
      rod(k, [0.17, 0.07, 0.08], [0.19, 0.25, 0.1], 0.012, 0.011, C.leaf, { top: C.leafLight }, 5);
      bloom(k, [0.19, 0.27, 0.1], { color: C.white, top: C.cream, center: C.yellow, n: 4, len: 0.085, wid: 0.06, rx: 0.9, ry: 0.3 });
    },
  },
  // ------------------------------------------------------------------ 兔子窝
  {
    id: 'hab_bunny_hutch', name: '兔子窝', cat: 'habitat', size: [1, 1], price: { coin: 150, wood: 14 }, rarity: 1, level: 2,
    desc: '门口总放着两根脆胡萝卜，等长耳朵来敲门。',
    build: (k) => {
      // 木底台与奶油色小屋身
      rb(k, 0.84, 0.1, 0.78, C.wood, { p: [0, 0, 0], b: true }, { top: C.woodLight, ao: 0.22 }, 0.045, 1);
      rb(k, 0.74, 0.56, 0.6, C.wallWarm, { p: [0, 0.1, -0.03], b: true }, { top: C.cream, ao: 0.18 }, 0.065, 2);
      // 山墙体 + 两片绿色屋顶 + 屋脊
      k.add(extrude([[-0.3, 0], [0.3, 0], [0, 0.22]], 0.76, 0.02), C.wallWarm, { p: [0, 0.655, -0.03], r: [0, Math.PI / 2, 0] }, { top: C.cream, ao: 0.12 });
      rb(k, 0.92, 0.065, 0.52, C.roofGreen, { p: [0, 0.78, 0.2], r: [0.5, 0, 0] }, { top: C.grassLight, ao: 0.14, jit: 0.04 }, 0.03, 1);
      rb(k, 0.92, 0.065, 0.52, C.roofGreen, { p: [0, 0.78, -0.26], r: [-0.5, 0, 0] }, { top: C.grassLight, ao: 0.14, jit: 0.04 }, 0.03, 1);
      rb(k, 0.95, 0.06, 0.13, shade(C.roofGreen, -0.08), { p: [0, 0.9, -0.03] }, { top: C.grassLight, ao: 0.1 }, 0.025, 1);
      // 拱形门框 + 深色门洞 + 门口的干草
      k.add(extrude(archPts(0.48, 0.52, 5), 0.03, 0.015), C.woodLight, { p: [0, 0.1, 0.268] }, { top: C.woodPale, ao: 0.1 });
      k.add(extrude(archPts(0.4, 0.44, 5), 0.025, 0.012), C.charcoal, { p: [0, 0.1, 0.297] }, { top: C.shadow });
      ball(k, 1, C.autumnGold, { p: [0, 0.118, 0.27], s: [0.16, 0.035, 0.06] }, { top: C.lemon, ao: 0.08 }, 8, 6);
      // 屋顶正面的兔耳小门牌（两只长耳朵 + 小脸）
      ball(k, 0.098, C.cream, { p: [0, 0.79, 0.26], s: [1.08, 0.95, 0.36] }, { top: C.white, ao: 0.06 }, 8, 6);
      for (const sx of [-1, 1]) {
        ball(k, 1, C.cream, { p: [sx * 0.055, 0.895, 0.235], r: [0, 0, -sx * 0.16], s: [0.038, 0.11, 0.028] }, { top: C.white, ao: 0.04 }, 8, 6);
        ball(k, 1, C.pink, { p: [sx * 0.057, 0.897, 0.258], r: [0, 0, -sx * 0.16], s: [0.02, 0.07, 0.014] }, { top: C.sakuraLight }, 6, 4);
        ball(k, 0.016, C.eye, { p: [sx * 0.042, 0.8, 0.295] }, {}, 6, 4);
      }
      ball(k, 0.018, C.pink, { p: [0, 0.765, 0.3], s: [1.2, 0.8, 0.6] }, { top: C.sakuraLight }, 6, 4);
      // 门右边的两根胡萝卜（橙色锥体 + 绿叶）
      const carrot = (p: V3, rz: number, len: number) => {
        k.add(cone(0.044, len, 6), C.orange, { p, r: [0.15, 0, rz] }, { top: C.autumnLight, ao: 0.1 });
        const bx = p[0] - Math.sin(rz) * len * 0.5, by = p[1] + Math.cos(rz) * len * 0.5, bz = p[2];
        for (const [dx, rr] of [[-0.02, 0.45], [0.01, 0.0], [0.035, -0.45]] as Array<[number, number]>) {
          k.add(cone(0.02, 0.12, 5), C.leaf, { p: [bx + dx * (p[0] > -0.5 ? -1 : 1) * 0.6, by + 0.045, bz], r: [0.15, 0, rr] }, { top: C.leafLight });
        }
      };
      carrot([0.3, 0.13, 0.36], Math.PI - 0.35, 0.22);
      carrot([0.34, 0.1, 0.3], Math.PI + 0.18, 0.18);
      // 踏脚石与草叶
      rb(k, 0.42, 0.06, 0.2, C.stoneLight, { p: [0, 0, 0.39], b: true }, { top: C.white, ao: 0.16 }, 0.025, 1);
      leafLo(k, [-0.29, 0.12, 0.24], -0.6, 0.35, 0.15, 0.055, C.grassDark, C.grassLight);
      leafLo(k, [-0.25, 0.12, 0.3], -1.3, 0.3, 0.12, 0.05, C.grass, C.grassLight);
      ball(k, 0.036, C.woodPale, { p: [-0.33, 0.11, 0.31] }, { top: C.cream }, 6, 4);
    },
  },
  // ------------------------------------------------------------------ 狗屋
  {
    id: 'hab_doghouse', name: '狗屋', cat: 'habitat', size: [1, 1], price: { coin: 200, wood: 18 }, rarity: 2, level: 3,
    desc: '红屋顶下铺着软干草，骨头门牌等小狗来认领。',
    build: (k) => {
      // 木底台与蜂蜜色木屋身
      rb(k, 0.86, 0.08, 0.8, C.woodDark, { p: [0, 0, 0.02], b: true }, { top: C.wood, ao: 0.25 }, 0.035, 1);
      rb(k, 0.72, 0.56, 0.64, C.wood, { p: [0, 0.08, -0.02], b: true }, { top: C.woodLight, ao: 0.18 }, 0.06, 2);
      // 木板缝（正面与右侧）
      for (const y of [0.29, 0.49]) k.add(cyl(0.014, 0.014, 0.66, 6), C.woodDark, { p: [0, y, 0.3], r: [0, 0, Math.PI / 2] }, { top: C.wood });
      for (const y of [0.29, 0.49]) k.add(cyl(0.014, 0.014, 0.57, 6), C.woodDark, { p: [0.36, y, -0.02], r: [Math.PI / 2, 0, 0] }, { top: C.wood });
      // 山墙 + 红屋顶 + 屋脊
      k.add(extrude([[-0.36, 0], [0.36, 0], [0, 0.3]], 0.66, 0.02), C.wood, { p: [0, 0.64, -0.02], r: [0, Math.PI / 2, 0] }, { top: C.woodLight, ao: 0.12 });
      rb(k, 0.94, 0.075, 0.58, C.roofRed, { p: [0, 0.8, 0.21], r: [0.65, 0, 0] }, { top: C.coral, ao: 0.14, jit: 0.05 }, 0.035, 1);
      rb(k, 0.94, 0.075, 0.58, C.roofRed, { p: [0, 0.8, -0.25], r: [-0.65, 0, 0] }, { top: C.coral, ao: 0.14, jit: 0.05 }, 0.035, 1);
      rb(k, 0.96, 0.07, 0.15, C.roofRed, { p: [0, 0.985, -0.02] }, { top: C.coral, ao: 0.1 }, 0.03, 1);
      // 拱形门框 + 深色门洞
      k.add(extrude(archPts(0.48, 0.5, 5), 0.03, 0.015), C.woodWhite, { p: [0, 0.08, 0.288] }, { top: C.white, ao: 0.1 });
      k.add(extrude(archPts(0.4, 0.44, 5), 0.025, 0.012), C.charcoal, { p: [0, 0.08, 0.317] }, { top: C.shadow });
      // 山墙上的骨头门牌（一根横骨 + 四个圆骨节）
      rb(k, 0.23, 0.07, 0.045, C.cream, { p: [0, 0.745, 0.352] }, { top: C.white, ao: 0.06 }, 0.035, 1);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) ball(k, 0.048, C.white, { p: [sx * 0.125, 0.745 + sy * 0.048, 0.356] }, { top: C.cream }, 6, 4);
      // 门边的蓝色狗碗与狗粮
      k.add(lathe([[0, 0], [0.07, 0], [0.11, 0.03], [0.13, 0.085], [0.1, 0.085], [0.08, 0.04], [0, 0.035]], 10), C.doorBlue, { p: [-0.26, 0.08, 0.35] }, { top: C.sky, ao: 0.12 });
      ball(k, 0.032, C.autumnBrown, { p: [-0.29, 0.125, 0.36] }, { top: C.wood }, 6, 4);
      ball(k, 0.028, C.woodDark, { p: [-0.235, 0.122, 0.4] }, { top: C.wood }, 6, 4);
      ball(k, 0.026, C.autumnGold, { p: [-0.25, 0.125, 0.31] }, { top: C.woodLight }, 6, 4);
      // 门前石阶与草花
      rb(k, 0.44, 0.06, 0.18, C.stoneLight, { p: [0, 0, 0.4], b: true }, { top: C.white, ao: 0.16 }, 0.025, 1);
      leafLo(k, [0.3, 0.07, 0.3], 0.6, 0.4, 0.14, 0.055, C.grassDark, C.grassLight);
      leafLo(k, [0.33, 0.07, 0.24], 1.3, 0.3, 0.12, 0.05, C.grass, C.grassLight);
      rod(k, [0.3, 0.07, 0.37], [0.31, 0.25, 0.36], 0.012, 0.011, C.leaf, { top: C.leafLight }, 5);
      bloom(k, [0.31, 0.27, 0.36], { color: C.yellow, top: C.lemon, center: C.orange, n: 4, len: 0.09, wid: 0.062, rx: 0.9, ry: 0.25 });
    },
  },
  // ------------------------------------------------------------------ 猫窝
  {
    id: 'hab_cat_basket', name: '猫窝', cat: 'habitat', size: [1, 1], price: { coin: 180, wood: 12 }, rarity: 2, level: 4,
    desc: '藤篮里垫着软垫子，小鱼挂件一晃，就有猫来打盹。',
    build: (k) => {
      // 藤编圆篮（起伏的编圈）+ 两道深色编箍
      k.add(lathe([[0, 0], [0.22, 0], [0.3, 0.05], [0.33, 0.095], [0.36, 0.125], [0.36, 0.17], [0.385, 0.21], [0.39, 0.255], [0.405, 0.3], [0.385, 0.325], [0.34, 0.32]], 16), C.wood, {}, { top: C.woodLight, ao: 0.25 });
      k.add(tor(0.355, 0.02, 5, 16), C.woodDark, { p: [0, 0.17, 0], r: [Math.PI / 2, 0, 0] }, { top: C.wood, ao: 0.08 });
      k.add(tor(0.39, 0.02, 5, 16), C.woodPale, { p: [0, 0.272, 0], r: [Math.PI / 2, 0, 0] }, { top: C.cream });
      // 粉色软垫 + 中心小扣
      ball(k, 0.31, C.pink, { p: [0, 0.31, 0], s: [1, 0.42, 1] }, { top: C.sakuraLight, ao: 0.12 }, 12, 8);
      ball(k, 0.032, C.cream, { p: [0, 0.443, 0], s: [1, 0.6, 1] }, { top: C.white }, 6, 4);
      // 提篮拱柄 + 红色握把
      k.add(tube([[-0.33, 0.29, 0], [-0.29, 0.54, 0], [-0.12, 0.71, 0], [0.12, 0.71, 0], [0.29, 0.54, 0], [0.33, 0.29, 0]], 0.028, 16, 5), C.woodLight, {}, { top: C.woodPale, ao: 0.1 });
      k.add(cyl(0.036, 0.036, 0.18, 10), C.clothRed, { p: [0, 0.71, 0], r: [0, 0, Math.PI / 2] }, { top: C.coral });
      // 挂在提柄上的小鱼挂件（细绳 + 蓝色小鱼）
      rod(k, [0, 0.7, 0.026], [0, 0.565, 0.085], 0.008, 0.008, C.woodDark, {}, 5);
      ball(k, 1, C.clothBlue, { p: [0, 0.515, 0.09], s: [0.09, 0.045, 0.032] }, { top: C.sky, ao: 0.08 }, 10, 8);
      k.add(cone(0.045, 0.075, 5), C.clothBlue, { p: [-0.112, 0.515, 0.09], r: [0, 0, Math.PI / 2] }, { top: C.sky });
      ball(k, 1, C.white, { p: [0, 0.5, 0.112], s: [0.052, 0.022, 0.02] }, { top: C.cream }, 6, 4);
      ball(k, 0.013, C.eye, { p: [0.052, 0.525, 0.118] }, {}, 6, 4);
      // 脚边的粉色毛线球与拖出的线头
      ball(k, 0.09, C.clothPink, { p: [-0.27, 0.09, 0.24], r: [0.2, 0, 0.2] }, { top: C.sakuraLight, ao: 0.16 }, 10, 8);
      k.add(tube([[-0.2, 0.065, 0.31], [-0.07, 0.032, 0.37], [0.08, 0.026, 0.35]], 0.012, 10, 4), C.clothPink, {}, { top: C.pink });
      leafLo(k, [0.24, 0.02, 0.24], 0.6, 0.35, 0.13, 0.05, C.grassDark, C.grassLight);
      leafLo(k, [0.3, 0.02, 0.16], 1.2, 0.3, 0.11, 0.045, C.grass, C.grassLight);
    },
  },
  // ------------------------------------------------------------------ 蝴蝶花园（2×2）
  {
    id: 'hab_butterfly_garden', name: '蝴蝶花园', cat: 'habitat', size: [2, 2], price: { coin: 200, wood: 10 }, rarity: 2, level: 4,
    desc: '石碗里盛着甜糖水，蝴蝶循着花香在花丛间打转。',
    build: (k) => {
      // 草地基底
      k.add(lump(0.9, 21, 0.1, 2.2, 1), C.grassDark, { p: [0, 0.13, 0], s: [1.0, 0.17, 1.0] }, { top: C.grass, ao: 0.2 });
      // 中央石墩 + 浅碗 + 糖水 + 拌糖木棒
      k.add(cyl(0.17, 0.21, 0.17, 8), C.stone, { p: [0, 0.275, 0.02] }, { top: C.stoneLight, ao: 0.2 });
      k.add(cyl(0.24, 0.18, 0.11, 10), C.stoneLight, { p: [0, 0.41, 0.02] }, { top: C.white, ao: 0.12 });
      k.add(cyl(0.205, 0.205, 0.024, 10), C.autumnGold, { p: [0, 0.468, 0.02] }, { top: C.lemon, ao: 0.06 });
      rod(k, [0.17, 0.452, 0.02], [0.33, 0.56, 0.0], 0.016, 0.013, C.woodLight, { top: C.woodPale }, 5);
      // 围座石头
      const rocks: Array<[number, number, number, number]> = [
        [0.66, 0.17, -0.48, 0.1], [-0.68, 0.17, -0.42, 0.11], [0.74, 0.15, 0.14, 0.09], [-0.74, 0.15, 0.2, 0.1],
        [0.44, 0.19, 0.66, 0.09], [-0.5, 0.19, 0.64, 0.1], [0.1, 0.18, 0.8, 0.085], [-0.18, 0.18, -0.76, 0.09],
      ];
      rocks.forEach(([x, y, z, rr], i) => ball(k, rr, i % 2 ? C.stone : C.stoneLight, { p: [x, y, z], r: [0, i * 0.7, 0], s: [1.2, 0.72, 1.0] }, { top: C.white, ao: 0.16 }, 6, 4));
      // 每簇花的叶丛
      const leaves: Array<[number, number, number]> = [
        [0.44, -0.36, 1.2], [0.72, -0.18, 0.4], [-0.42, -0.34, 1.9], [-0.74, -0.16, 2.7],
        [0.44, 0.36, 1.0], [0.76, 0.2, 0.5], [-0.44, 0.36, 2.1], [-0.76, 0.2, 2.6],
      ];
      leaves.forEach(([x, z, yaw], i) => leafLo(k, [x, 0.17, z], yaw, 0.38, 0.24, 0.1, i % 2 ? C.grass : C.leaf, C.leafLight));
      // 9 朵花（花茎 + 花冠）
      const flower = (x: number, z: number, y0: number, h: number, dx: number, col: Col, top: Col, n: number, len: number, wid: number, ry: number) => {
        const H = h + 0.06, L = len * 1.12;
        rod(k, [x, y0, z], [x + dx, y0 + H, z + dx * 0.4], 0.018, 0.015, C.grass, { top: C.grassLight }, 5);
        bloom(k, [x + dx, y0 + H, z + dx * 0.4], { color: col, top, n, len: L, wid, ry });
      };
      flower(0.5, -0.5, 0.2, 0.31, 0.05, C.pink, C.sakuraLight, 4, 0.17, 0.12, 0.5);
      flower(0.68, -0.28, 0.18, 0.25, 0.04, C.lavender, C.white, 4, 0.15, 0.11, 0.9);
      flower(-0.54, -0.48, 0.2, 0.33, -0.04, C.clothBlue, C.sky, 4, 0.17, 0.12, -0.5);
      flower(-0.7, -0.26, 0.18, 0.24, -0.03, C.white, C.cream, 5, 0.14, 0.1, -0.9);
      flower(0.56, 0.5, 0.2, 0.32, 0.04, C.lemon, C.cream, 4, 0.16, 0.115, 0.4);
      flower(0.74, 0.28, 0.18, 0.23, 0.03, C.coral, C.sakuraLight, 4, 0.14, 0.1, 0.8);
      flower(-0.54, 0.5, 0.2, 0.31, -0.05, C.pink, C.sakuraLight, 5, 0.15, 0.11, -0.45);
      flower(-0.72, 0.28, 0.18, 0.25, -0.03, C.purple, C.lavender, 4, 0.15, 0.105, -0.8);
      flower(-0.3, 0.68, 0.19, 0.22, 0.0, C.yellow, C.lemon, 4, 0.13, 0.1, -0.1);
      flower(-0.22, -0.66, 0.2, 0.3, -0.02, C.white, C.cream, 5, 0.14, 0.1, -0.2);
      flower(0.24, 0.64, 0.2, 0.27, 0.02, C.clothBlue, C.sky, 4, 0.15, 0.11, 0.2);
      // 悬停的两只蝴蝶
      const butterfly = (p: V3, yaw: number, col: Col, top: Col, col2: Col) => {
        k.group({ p, r: [0.2, yaw, 0.1] }, () => {
          for (const sx of [-1, 1]) {
            k.add(petalLo(0.185, 0.175, 0.012), col, { p: [sx * 0.01, 0.005, 0], r: [-1.15, sx * 0.75, 0] }, { top });
            k.add(petalLo(0.12, 0.105, 0.012), col2, { p: [sx * 0.01, 0.0, -0.02], r: [-1.95, sx * 1.05, 0] }, { top: col2 });
          }
          ball(k, 1, C.furDark, { s: [0.022, 0.024, 0.068] }, { top: C.trunk }, 6, 4);
          for (const sx of [-1, 1]) rod(k, [sx * 0.01, 0.02, 0.05], [sx * 0.04, 0.1, 0.1], 0.006, 0.005, C.furDark, {}, 4);
        });
      };
      butterfly([-0.26, 0.72, 0.3], 0.45, C.orange, C.autumnGold, C.lemon);
      butterfly([0.36, 0.66, -0.22], -0.4, C.clothBlue, C.sky, C.white);
    },
  },
  // ------------------------------------------------------------------ 鸭子小池（2×2）
  {
    id: 'hab_duck_pond', name: '鸭子小池', cat: 'habitat', size: [2, 2], price: { coin: 220, wood: 10 }, rarity: 2, level: 5,
    desc: '清浅的小池塘浮着木雕小鸭，岸边草窝里藏着几颗蛋。',
    build: (k) => {
      // 草地池岸
      k.add(lump(0.98, 33, 0.1, 2.2, 1), C.grassDark, { p: [0, 0.06, 0], s: [1.0, 0.13, 1.0] }, { top: C.grass, ao: 0.22 });
      // 椭圆水面 + 水波
      k.add(cyl(1, 1, 0.03, 16), C.water, { p: [0, 0.2, 0.0], s: [0.73, 1, 0.56] }, { top: C.sky, ao: 0.06 });
      k.add(tor(0.4, 0.012, 4, 12), C.sky, { p: [-0.16, 0.222, 0.05], r: [Math.PI / 2, 0, 0], s: [1.1, 1, 0.82] }, { top: C.white });
      k.add(tor(0.24, 0.01, 4, 12), C.sky, { p: [0.18, 0.222, -0.08], r: [Math.PI / 2, 0, 0], s: [1.15, 1, 0.82] }, { top: C.white });
      // 围岸石头（前右留缺口放草窝）
      const rocks: Array<[number, number, number, number]> = [
        [0.78, 0.16, 0.02, 0.1], [0.58, 0.16, -0.38, 0.1], [0.22, 0.17, -0.58, 0.09], [-0.2, 0.17, -0.6, 0.1],
        [-0.52, 0.16, -0.46, 0.095], [-0.74, 0.16, -0.2, 0.1], [-0.78, 0.16, 0.14, 0.09], [-0.58, 0.16, 0.46, 0.1],
        [-0.22, 0.17, 0.62, 0.09], [0.14, 0.17, 0.64, 0.085],
      ];
      rocks.forEach(([x, y, z, rr], i) => ball(k, rr, i % 2 ? C.stone : C.stoneLight, { p: [x, y, z], r: [0, i * 0.6, 0], s: [1.2, 0.72, 1.0] }, { top: C.white, ao: 0.16 }, 6, 4));
      // 前右草窝（草垫 + 藤圈 + 三颗蛋）
      ball(k, 0.18, C.autumnGold, { p: [0.64, 0.11, 0.48], s: [1.15, 0.3, 1.05] }, { top: C.lemon, ao: 0.14 }, 8, 6);
      k.add(tor(0.165, 0.06, 5, 12), C.autumnGold, { p: [0.64, 0.155, 0.48], r: [Math.PI / 2, 0, 0], s: [1.12, 1, 1.02] }, { top: C.lemon, ao: 0.1 });
      for (const [dx, dz, ry] of [[-0.075, 0.02, 0.3], [0.07, 0.03, -0.2], [0.0, -0.07, 0.1]] as Array<[number, number, number]>) {
        ball(k, 0.052, C.cream, { p: [0.64 + dx, 0.21, 0.48 + dz], r: [0.1, ry, 0], s: [0.9, 1.15, 0.9] }, { top: C.white, ao: 0.06 }, 6, 4);
      }
      // 浮水木雕小鸭（黄身、橙喙、侧翅；整体转向镜头右前方）
      k.group({ r: [0, 2.35, 0] }, () => {
        ball(k, 0.15, C.yellow, { p: [0, 0.33, 0], s: [1.35, 0.82, 1.0] }, { top: C.lemon, ao: 0.14 }, 10, 8);
        ball(k, 0.085, C.yellow, { p: [-0.16, 0.46, 0] }, { top: C.lemon, ao: 0.1 }, 8, 6);
        k.add(cone(0.034, 0.085, 6), C.orange, { p: [-0.255, 0.455, 0], r: [0, 0, Math.PI / 2] }, { top: C.autumnLight });
        for (const sz of [-1, 1]) {
          ball(k, 0.016, C.eye, { p: [-0.175, 0.475, sz * 0.062] }, {}, 6, 4);
          ball(k, 0.075, C.lemon, { p: [0.05, 0.36, sz * 0.115], r: [0, 0, -0.25], s: [1.3, 0.62, 0.3] }, { top: C.cream, ao: 0.1 }, 6, 4);
        }
        ball(k, 0.05, C.yellow, { p: [0.17, 0.4, 0], r: [0, 0, -0.5], s: [1.3, 0.5, 0.7] }, { top: C.lemon }, 6, 4);
      });
      // 草窝旁的小雏鸭
      ball(k, 0.075, C.yellow, { p: [0.38, 0.235, 0.56], s: [1.05, 0.95, 1.05] }, { top: C.lemon, ao: 0.1 }, 8, 6);
      k.add(cone(0.024, 0.055, 5), C.orange, { p: [0.38, 0.24, 0.64], r: [Math.PI / 2, 0, 0] }, { top: C.autumnLight });
      for (const sx of [-1, 1]) ball(k, 0.016, C.eye, { p: [0.38 + sx * 0.032, 0.265, 0.622] }, {}, 6, 4);
      // 睡莲叶 + 莲花
      ball(k, 0.15, C.leaf, { p: [0.32, 0.216, -0.22], s: [1.1, 0.065, 1.0] }, { top: C.leafLight, ao: 0.1 }, 8, 6);
      ball(k, 0.115, C.leaf, { p: [0.52, 0.214, -0.08], s: [1.1, 0.065, 1.0] }, { top: C.leafLight, ao: 0.1 }, 6, 4);
      bloom(k, [0.32, 0.24, -0.22], { color: C.sakuraLight, top: C.white, center: C.yellow, n: 5, len: 0.12, wid: 0.085, rx: 0.18, ry: 0.4, cr: 0.032 });
      // 后左三根香蒲
      const cattail = (x: number, z: number, h: number) => {
        rod(k, [x, 0.15, z], [x + 0.025, 0.15 + h, z], 0.016, 0.014, C.grass, { top: C.grassLight }, 5);
        k.add(cyl(0.03, 0.03, 0.14, 6), C.autumnBrown, { p: [x + 0.025, 0.15 + h + 0.01, z] }, { top: C.woodDark, ao: 0.1 });
      };
      cattail(-0.62, -0.42, 0.4);
      cattail(-0.52, -0.54, 0.34);
      cattail(-0.7, -0.28, 0.3);
      leafLo(k, [-0.66, 0.15, -0.38], 2.4, 0.85, 0.34, 0.06, C.grass, C.grassLight);
      leafLo(k, [-0.56, 0.15, -0.5], 2.0, 0.75, 0.3, 0.055, C.grassDark, C.grassLight);
      // 池边草叶
      leafLo(k, [0.78, 0.17, 0.14], 0.9, 0.4, 0.16, 0.055, C.grassDark, C.grassLight);
      leafLo(k, [-0.78, 0.17, 0.3], 2.3, 0.4, 0.15, 0.05, C.grass, C.grassLight);
      leafLo(k, [0.2, 0.18, -0.62], -1.7, 0.4, 0.15, 0.055, C.grass, C.grassLight);
      leafLo(k, [-0.24, 0.18, 0.66], 0.3, 0.4, 0.14, 0.05, C.grassDark, C.grassLight);
    },
  },
  // ------------------------------------------------------------------ 蜂箱
  {
    id: 'hab_hive', name: '蜂箱', cat: 'habitat', size: [1, 1], price: { coin: 240, wood: 16 }, rarity: 2, level: 6,
    desc: '叠放的金黄蜂箱，小蜜蜂进进出出，空气里都是蜜的甜味。',
    build: (k) => {
      // 木底座 + 三层木箱（深浅色阶分层）
      rb(k, 0.7, 0.08, 0.62, C.woodDark, { p: [0, 0, 0], b: true }, { top: C.wood, ao: 0.25 }, 0.035, 1);
      rb(k, 0.58, 0.185, 0.52, C.wood, { p: [0, 0.08, 0], b: true }, { top: C.woodLight, ao: 0.18 }, 0.05, 1);
      rb(k, 0.58, 0.185, 0.52, C.woodLight, { p: [0, 0.265, 0], b: true }, { top: C.woodPale, ao: 0.14 }, 0.05, 1);
      rb(k, 0.58, 0.185, 0.52, C.wood, { p: [0, 0.45, 0], b: true }, { top: C.woodLight, ao: 0.18 }, 0.05, 1);
      // 金黄人字屋顶：山墙 + 两片斜板 + 屋脊
      k.add(extrude([[-0.26, 0], [0.26, 0], [0, 0.17]], 0.58, 0.02), C.roofYellow, { p: [0, 0.635, 0], r: [0, Math.PI / 2, 0] }, { top: C.lemon, ao: 0.14 });
      rb(k, 0.64, 0.06, 0.42, C.autumnGold, { p: [0, 0.72, 0.155], r: [0.62, 0, 0] }, { top: C.yellow, ao: 0.16, jit: 0.05 }, 0.03, 1);
      rb(k, 0.64, 0.06, 0.42, C.autumnGold, { p: [0, 0.72, -0.155], r: [-0.62, 0, 0] }, { top: C.yellow, ao: 0.16, jit: 0.05 }, 0.03, 1);
      rb(k, 0.64, 0.055, 0.13, C.autumn, { p: [0, 0.838, 0] }, { top: C.autumnGold, ao: 0.12 }, 0.026, 1);
      // 入口缝 + 落板 + 蜜滴
      k.add(cyl(0.028, 0.028, 0.3, 6), C.charcoal, { p: [0, 0.12, 0.258], r: [0, 0, Math.PI / 2] }, { top: C.shadow });
      rb(k, 0.36, 0.03, 0.12, C.woodLight, { p: [0, 0.05, 0.3] }, { top: C.woodPale, ao: 0.1 }, 0.015, 1);
      ball(k, 0.03, C.autumnGold, { p: [0.1, 0.045, 0.362] }, { top: C.lemon, ao: 0.06 }, 6, 4);
      // 三层箱面的六边形蜂巢徽
      for (const [x, y] of [[-0.13, 0.36], [0.13, 0.36], [0, 0.54]] as Array<[number, number]>) {
        k.add(cyl(0.075, 0.075, 0.03, 6), C.autumnGold, { p: [x, y, 0.262], r: [Math.PI / 2, 0, 0] }, { top: C.lemon, ao: 0.08 });
        ball(k, 0.03, C.woodDark, { p: [x, y, 0.282] }, { top: C.wood }, 6, 4);
      }
      // 两侧小花 + 草叶
      rod(k, [-0.34, 0.1, 0.28], [-0.36, 0.3, 0.3], 0.016, 0.014, C.grass, { top: C.grassLight }, 5);
      bloom(k, [-0.36, 0.31, 0.3], { color: C.pink, top: C.sakuraLight, n: 5, len: 0.115, wid: 0.08, ry: -0.5 });
      rod(k, [0.35, 0.1, 0.26], [0.37, 0.26, 0.28], 0.016, 0.014, C.grass, { top: C.grassLight }, 5);
      bloom(k, [0.37, 0.27, 0.28], { color: C.white, top: C.cream, n: 4, len: 0.105, wid: 0.075, ry: 0.5 });
      leafLo(k, [-0.42, 0.12, 0.2], 2.2, 0.5, 0.14, 0.05, C.grass, C.grassLight);
      leafLo(k, [0.42, 0.12, 0.16], 0.9, 0.5, 0.14, 0.05, C.grassDark, C.grassLight);
      // 两只小蜜蜂
      const bee = (p: V3, yaw: number) => {
        k.group({ p, r: [0, yaw, 0] }, () => {
          ball(k, 1, C.yellow, { s: [0.04, 0.036, 0.05] }, { top: C.lemon, ao: 0.08 }, 6, 4);
          ball(k, 1, C.furDark, { p: [0, 0, 0.02], s: [0.038, 0.034, 0.022] }, { top: C.charcoal }, 6, 4);
          for (const sx of [-1, 1]) ball(k, 1, C.white, { p: [sx * 0.035, 0.04, 0.0], r: [0.4, 0, sx * -0.5], s: [0.045, 0.012, 0.03] }, { top: C.iceLight }, 6, 4);
        });
      };
      bee([-0.34, 0.8, 0.2], 0.6);
      bee([0.36, 0.98, 0.1], -0.7);
    },
  },
  // ------------------------------------------------------------------ 狐狸洞（2×2，枫树岛）
  {
    id: 'hab_fox_den', name: '狐狸洞', cat: 'habitat', size: [2, 2], price: { coin: 260, wood: 20 }, rarity: 2, level: 5, island: 'maple',
    desc: '老树根盘成的洞口藏在秋叶下，狐狸一家最爱这里。',
    build: (k) => {
      // 草地基底
      k.add(lump(0.95, 41, 0.1, 2.2, 1), C.grassDark, { p: [0, 0.1, 0], s: [1.0, 0.14, 1.0] }, { top: C.grass, ao: 0.22 });
      // 洞口前的裸土
      ball(k, 0.28, C.soil, { p: [0, 0.16, 0.44], s: [1.55, 0.24, 1.05] }, { top: C.sand, ao: 0.16 }, 8, 6);
      // 老树桩（粗短）+ 上部较细树干
      k.add(lathe([[0.5, 0], [0.46, 0.16], [0.4, 0.4], [0.34, 0.62], [0.3, 0.95], [0.26, 1.25], [0.23, 1.5]], 10), C.trunkDark, { p: [0, 0.08, -0.1] }, { top: C.trunk, ao: 0.22 });
      // 树根拱门（围住洞口）
      k.add(tube([[-0.42, 0.16, 0.16], [-0.35, 0.46, 0.42], [-0.17, 0.64, 0.47], [0.17, 0.64, 0.47], [0.35, 0.46, 0.42], [0.42, 0.16, 0.16]], 0.075, 14, 5), C.trunkDark, {}, { top: C.trunk, ao: 0.15 });
      // 四条侧根
      const root = (pts: V3[]) => k.add(tube(pts, 0.06, 8, 5), C.trunkDark, {}, { top: C.trunk, ao: 0.16 });
      root([[-0.36, 0.16, -0.02], [-0.55, 0.12, 0.24], [-0.66, 0.08, 0.48]]);
      root([[0.38, 0.16, -0.04], [0.58, 0.12, 0.2], [0.7, 0.08, 0.42]]);
      root([[-0.3, 0.16, -0.5], [-0.48, 0.1, -0.66], [-0.6, 0.07, -0.78]]);
      root([[0.3, 0.16, -0.52], [0.5, 0.1, -0.62], [0.66, 0.07, -0.7]]);
      // 拱形洞口（深色）
      k.add(extrude(archPts(0.4, 0.4, 4), 0.16, 0.015), C.charcoal, { p: [0, 0.2, 0.34] }, { top: C.shadow });
      // 秋色树冠（5 团）
      ball(k, 0.4, C.autumn, { p: [-0.28, 1.62, -0.24], s: [1.15, 0.85, 1.05] }, { top: C.autumnLight, ao: 0.16 }, 10, 8);
      ball(k, 0.36, C.autumnRed, { p: [0.3, 1.56, -0.12] }, { top: C.coral, ao: 0.16 }, 10, 8);
      ball(k, 0.34, C.autumnGold, { p: [0.04, 1.5, 0.24] }, { top: C.lemon, ao: 0.14 }, 10, 8);
      ball(k, 0.34, C.orange, { p: [-0.04, 1.86, -0.1] }, { top: C.autumnLight, ao: 0.12 }, 10, 8);
      ball(k, 0.26, C.autumnBrown, { p: [0.3, 1.82, -0.34] }, { top: C.woodLight, ao: 0.16 }, 8, 6);
      ball(k, 0.22, C.autumnGold, { p: [0.26, 1.72, 0.16] }, { top: C.lemon, ao: 0.14 }, 8, 6);
      // 地面落叶
      for (const [x, z, yaw, col, top] of [
        [0.56, 0.4, 1.2, C.autumn, C.autumnLight], [-0.5, 0.55, 2.4, C.autumnRed, C.coral], [0.12, 0.72, 0.4, C.autumnGold, C.lemon],
        [-0.7, 0.1, 1.8, C.orange, C.autumnLight], [0.74, -0.2, 0.8, C.autumnRed, C.coral], [-0.12, -0.74, 2.0, C.autumn, C.autumnLight],
      ] as Array<[number, number, number, Col, Col]>) {
        leafLo(k, [x, 0.2, z], yaw, -0.02, 0.15, 0.09, col, top);
      }
      // 右前方狐狸脸木牌
      rod(k, [0.62, 0.05, 0.56], [0.62, 0.52, 0.56], 0.035, 0.03, C.woodDark, { top: C.wood }, 6);
      rb(k, 0.36, 0.32, 0.07, C.woodLight, { p: [0.62, 0.52, 0.57] }, { top: C.woodPale, ao: 0.12 }, 0.04, 1);
      ball(k, 0.13, C.furOrange, { p: [0.62, 0.53, 0.62], s: [1.12, 0.95, 0.4] }, { top: C.orange, ao: 0.08 }, 8, 6);
      for (const sx of [-1, 1]) k.add(cone(0.06, 0.14, 4), C.furOrange, { p: [0.62 + sx * 0.09, 0.66, 0.61], r: [0, 0, -sx * 0.3] }, { top: C.orange });
      ball(k, 0.07, C.white, { p: [0.62, 0.485, 0.645], s: [1.2, 0.85, 0.5] }, { top: C.cream }, 6, 4);
      ball(k, 0.028, C.nose, { p: [0.62, 0.5, 0.685] }, {}, 6, 4);
      for (const sx of [-1, 1]) ball(k, 0.026, C.eye, { p: [0.62 + sx * 0.055, 0.575, 0.672] }, {}, 6, 4);
      // 左前方蘑菇
      const mushroom = (x: number, z: number, s: number) => {
        k.add(cyl(0.03 * s, 0.042 * s, 0.13 * s, 6), C.cream, { p: [x, 0.17 + 0.065 * s, z] }, { top: C.white, ao: 0.14 });
        ball(k, 0.085 * s, C.coral, { p: [x, 0.17 + 0.14 * s, z], s: [1, 0.62, 1] }, { top: C.sakuraLight, ao: 0.1 }, 6, 4);
        ball(k, 0.022 * s, C.white, { p: [x + 0.04 * s, 0.17 + 0.185 * s, z + 0.03 * s] }, {}, 6, 4);
      };
      mushroom(-0.56, 0.54, 1.35);
      mushroom(-0.68, 0.42, 0.95);
      leafLo(k, [-0.58, 0.16, 0.3], 2.0, 0.4, 0.16, 0.055, C.grass, C.grassLight);
      leafLo(k, [0.5, 0.16, 0.3], 1.0, 0.45, 0.15, 0.055, C.grassDark, C.grassLight);
      leafLo(k, [0.2, 0.17, -0.78], -1.6, 0.4, 0.15, 0.055, C.grass, C.grassLight);
      leafLo(k, [-0.76, 0.16, -0.3], 2.8, 0.4, 0.15, 0.055, C.grassDark, C.grassLight);
    },
  },
  // ------------------------------------------------------------------ 松鼠树洞（枫树岛）
  {
    id: 'hab_squirrel_tree', name: '松鼠树洞', cat: 'habitat', size: [1, 1], price: { coin: 240, wood: 20 }, rarity: 2, level: 6, island: 'maple',
    desc: '粗树干上的树洞里，小松鼠探出头等着橡果。',
    build: (k) => {
      // 草丘
      k.add(lump(0.36, 61, 0.1, 2.2, 1), C.grassDark, { p: [0, 0.1, 0], s: [1.05, 0.32, 1.05] }, { top: C.grass, ao: 0.22 });
      // 粗树干
      k.add(lathe([[0.3, 0], [0.27, 0.25], [0.24, 0.65], [0.22, 1.0], [0.2, 1.28]], 12), C.trunkDark, { p: [0, 0.12, 0] }, { top: C.trunk, ao: 0.22 });
      // 正面树洞（暗底 + 木圈）
      ball(k, 0.13, C.charcoal, { p: [0, 0.78, 0.21], s: [1.0, 1.25, 0.45] }, { top: C.shadow }, 10, 8);
      k.add(tor(0.145, 0.035, 5, 12), C.trunk, { p: [0, 0.78, 0.225], s: [1.0, 1.22, 1.0] }, { top: C.wood, ao: 0.14 });
      // 探头的小松鼠
      ball(k, 0.115, C.furOrange, { p: [0, 0.82, 0.19], s: [1.0, 0.96, 0.95] }, { top: C.orange, ao: 0.08 }, 8, 6);
      for (const sx of [-1, 1]) {
        k.add(cone(0.042, 0.095, 4), C.furOrange, { p: [sx * 0.075, 0.93, 0.17], r: [0, 0, -sx * 0.18] }, { top: C.orange });
        ball(k, 0.022, C.eye, { p: [sx * 0.048, 0.848, 0.288] }, {}, 6, 4);
      }
      ball(k, 0.06, C.furWhite, { p: [0, 0.792, 0.268], s: [1.05, 0.9, 0.72] }, { top: C.white, ao: 0.06 }, 6, 4);
      ball(k, 0.02, C.nose, { p: [0, 0.802, 0.318] }, {}, 6, 4);
      ball(k, 0.12, C.furOrange, { p: [0.19, 0.9, 0.13], r: [0, 0, -0.5], s: [1.35, 0.55, 0.8] }, { top: C.autumnLight, ao: 0.14 }, 8, 6);
      // 秋叶树冠（4 团）
      ball(k, 0.3, C.autumn, { p: [-0.02, 1.56, 0.0], s: [1.12, 0.9, 1.12] }, { top: C.autumnLight, ao: 0.15 }, 12, 8);
      ball(k, 0.26, C.autumnRed, { p: [0.2, 1.42, 0.08] }, { top: C.coral, ao: 0.14 }, 10, 8);
      ball(k, 0.25, C.autumnGold, { p: [-0.19, 1.42, -0.06] }, { top: C.lemon, ao: 0.14 }, 10, 8);
      ball(k, 0.24, C.orange, { p: [0.02, 1.36, -0.2] }, { top: C.autumnLight, ao: 0.14 }, 10, 8);
      ball(k, 0.22, C.autumnGold, { p: [0.16, 1.66, 0.04] }, { top: C.lemon, ao: 0.14 }, 8, 6);
      // 两颗橡果
      const acorn = (x: number, z: number, yaw: number) => {
        k.group({ p: [x, 0.13, z], r: [0, yaw, 0.35] }, () => {
          ball(k, 0.048, C.autumnBrown, { p: [0, 0.05, 0], s: [1.0, 1.2, 1.0] }, { top: C.woodLight, ao: 0.1 }, 6, 4);
          ball(k, 0.052, C.woodDark, { p: [0, 0.1, 0], s: [1.0, 0.52, 1.0] }, { top: C.wood, ao: 0.12 }, 6, 4);
          k.add(cyl(0.012, 0.012, 0.045, 5), C.woodDark, { p: [0, 0.135, 0] }, { top: C.wood });
        });
      };
      acorn(0.24, 0.26, 0.4);
      acorn(0.3, 0.14, -0.8);
      // 落叶、草叶与小蘑菇
      leafLo(k, [-0.3, 0.16, 0.2], 2.2, -0.02, 0.14, 0.085, C.autumnRed, C.coral);
      leafLo(k, [-0.26, 0.15, -0.24], 1.2, -0.02, 0.13, 0.08, C.autumnGold, C.lemon);
      leafLo(k, [0.22, 0.16, -0.3], 0.5, -0.02, 0.13, 0.08, C.orange, C.autumnLight);
      leafLo(k, [0.34, 0.14, 0.1], 0.0, 0.3, 0.12, 0.075, C.autumn, C.autumnLight);
      leafLo(k, [-0.3, 0.14, -0.1], 2.6, 0.4, 0.15, 0.055, C.grass, C.grassLight);
      leafLo(k, [0.3, 0.14, -0.16], 0.6, 0.4, 0.15, 0.055, C.grassDark, C.grassLight);
      leafLo(k, [0.12, 0.14, 0.32], 0.2, 0.4, 0.13, 0.05, C.grass, C.grassLight);
      k.add(cyl(0.028, 0.04, 0.11, 6), C.cream, { p: [-0.27, 0.19, -0.02] }, { top: C.white, ao: 0.14 });
      ball(k, 0.08, C.coral, { p: [-0.27, 0.27, -0.02], s: [1, 0.62, 1] }, { top: C.sakuraLight, ao: 0.1 }, 6, 4);
    },
  },
  // ------------------------------------------------------------------ 猫头鹰栖木（枫树岛）
  {
    id: 'hab_owl_perch', name: '猫头鹰栖木', cat: 'habitat', size: [1, 1], price: { coin: 320, wood: 24 }, rarity: 3, level: 8, island: 'maple',
    desc: '高杆上的小木屋亮着暖灯，猫头鹰立在枝头守夜。',
    build: (k) => {
      // 草丘
      k.add(lump(0.36, 71, 0.1, 2.2, 1), C.grassDark, { p: [0, 0.1, 0], s: [1.05, 0.3, 1.05] }, { top: C.grass, ao: 0.22 });
      // 高木桩
      k.add(lathe([[0.115, 0], [0.095, 0.4], [0.09, 0.9], [0.105, 1.3], [0.12, 1.56]], 10), C.woodDark, { p: [0, 0.12, 0] }, { top: C.wood, ao: 0.22 });
      // 木屋身
      rb(k, 0.36, 0.34, 0.32, C.wood, { p: [0, 1.62, 0], b: true }, { top: C.woodLight, ao: 0.18 }, 0.04, 1);
      // 山墙 + 红橙人字屋顶 + 屋脊
      k.add(extrude([[-0.16, 0], [0.16, 0], [0, 0.15]], 0.34, 0.02), C.woodLight, { p: [0, 1.96, 0], r: [0, Math.PI / 2, 0] }, { top: C.woodPale, ao: 0.12 });
      rb(k, 0.42, 0.055, 0.27, C.roofRed, { p: [0, 2.0, 0.095], r: [0.62, 0, 0] }, { top: C.coral, ao: 0.14, jit: 0.04 }, 0.028, 1);
      rb(k, 0.42, 0.055, 0.27, C.roofRed, { p: [0, 2.0, -0.095], r: [-0.62, 0, 0] }, { top: C.coral, ao: 0.14, jit: 0.04 }, 0.028, 1);
      rb(k, 0.44, 0.055, 0.1, C.roofRed, { p: [0, 2.09, 0] }, { top: C.coral, ao: 0.1 }, 0.025, 1);
      // 发光拱窗：木框 + 发光玻璃
      k.add(extrude(archPts(0.28, 0.3, 4), 0.04, 0.01), C.woodDark, { p: [0, 1.66, 0.17] }, { top: C.wood });
      k.add(extrude(archPts(0.22, 0.24, 4), 0.03, 0.008), C.lantern, { p: [0, 1.68, 0.185] }, { top: C.flame, glow: true });
      // 右侧斜枝 + 小分叉 + 枫叶
      k.add(tube([[-0.04, 1.3, 0.0], [0.14, 1.44, 0.03], [0.3, 1.56, 0.06], [0.4, 1.66, 0.08]], 0.042, 12, 5), C.woodDark, {}, { top: C.wood, ao: 0.15 });
      rod(k, [0.2, 1.5, 0.04], [0.26, 1.42, 0.12], 0.022, 0.014, C.woodDark, { top: C.wood }, 5);
      leafLo(k, [0.08, 1.42, 0.06], 0.8, 0.35, 0.16, 0.075, C.autumnRed, C.coral);
      leafLo(k, [0.3, 1.58, 0.08], -0.5, 0.4, 0.15, 0.07, C.autumnGold, C.lemon);
      // 枝头的猫头鹰
      const ox = 0.3, oz = 0.07, oy = 1.59;
      ball(k, 0.115, C.furBrown, { p: [ox, oy + 0.115, oz], s: [0.92, 1.28, 0.9] }, { top: C.autumnBrown, ao: 0.12 }, 10, 8);
      ball(k, 0.088, C.cream, { p: [ox, oy + 0.085, oz + 0.078], s: [0.82, 1.05, 0.62] }, { top: C.white, ao: 0.06 }, 8, 6);
      for (const sx of [-1, 1]) {
        ball(k, 0.056, C.white, { p: [ox + sx * 0.048, oy + 0.19, oz + 0.072], s: [1, 1, 0.55] }, { top: C.snow, ao: 0.04 }, 8, 6);
        ball(k, 0.028, C.eye, { p: [ox + sx * 0.048, oy + 0.19, oz + 0.1] }, {}, 6, 4);
        k.add(cone(0.03, 0.07, 4), C.furBrown, { p: [ox + sx * 0.075, oy + 0.285, oz + 0.01], r: [0, 0, -sx * 0.35] }, { top: C.autumnBrown });
        ball(k, 0.03, C.orange, { p: [ox + sx * 0.042, oy + 0.015, oz + 0.075], s: [1, 0.55, 1.3] }, { top: C.autumnLight }, 6, 4);
      }
      k.add(cone(0.032, 0.065, 5), C.orange, { p: [ox, oy + 0.15, oz + 0.115], r: [Math.PI / 2, 0, 0] }, { top: C.autumnLight });
      // 脚下落叶与草叶
      leafLo(k, [-0.26, 0.17, 0.2], 2.2, -0.02, 0.14, 0.085, C.autumn, C.autumnLight);
      leafLo(k, [-0.2, 0.16, -0.26], 1.0, -0.02, 0.13, 0.08, C.autumnRed, C.coral);
      leafLo(k, [0.28, 0.16, -0.2], 0.6, 0.4, 0.15, 0.055, C.grass, C.grassLight);
      leafLo(k, [-0.3, 0.15, -0.08], 2.6, 0.4, 0.14, 0.05, C.grassDark, C.grassLight);
      ball(k, 0.06, C.stoneLight, { p: [0.28, 0.17, 0.26], s: [1.2, 0.7, 1.0] }, { top: C.white, ao: 0.16 }, 6, 4);
    },
  },
  // ------------------------------------------------------------------ 萤火虫灯（枫树岛，玻璃灯罩发光）
  {
    id: 'hab_firefly_lamp', name: '萤火虫灯', cat: 'habitat', size: [1, 1], price: { coin: 300, wood: 10 }, rarity: 3, level: 7, island: 'maple',
    desc: '弯枝上挂着的玻璃罐灯里，萤火虫一闪一闪守到天明。',
    build: (k) => {
      // 苔石底座
      ball(k, 0.26, C.stone, { p: [0, 0.1, 0], s: [1.0, 0.5, 0.9] }, { top: C.stoneLight, ao: 0.22 }, 10, 8);
      ball(k, 0.12, C.stoneDark, { p: [0.2, 0.08, 0.1], s: [1.1, 0.8, 1.0] }, { top: C.stone, ao: 0.18 }, 6, 4);
      ball(k, 0.16, C.moss, { p: [-0.14, 0.19, 0.05], s: [1.0, 0.3, 0.9] }, { top: C.lime, ao: 0.1 }, 6, 4);
      // 弯曲灯杆（木枝从石座里长出，向右上弯出小钩）
      k.add(tube([[-0.2, 0.1, 0], [-0.17, 0.56, 0], [-0.02, 1.04, 0.01], [0.14, 1.3, 0.02], [0.2, 1.34, 0.02]], 0.05, 14, 5), C.woodDark, {}, { top: C.wood, ao: 0.18 });
      leafLo(k, [-0.04, 1.02, 0.03], 0.8, 0.35, 0.17, 0.08, C.autumnRed, C.coral);
      leafLo(k, [0.04, 1.16, 0.03], -0.6, 0.4, 0.15, 0.075, C.autumnGold, C.lemon);
      // 吊绳 + 灯帽 + 金珠
      rod(k, [0.2, 1.33, 0.03], [0.17, 1.2, 0.03], 0.014, 0.012, C.woodDark, {}, 5);
      k.add(lathe([[0.06, 0], [0.1, 0.02], [0.13, 0.06], [0.145, 0.09], [0.02, 0.115]], 12), C.bronze, { p: [0.17, 1.09, 0.03] }, { top: C.gold, ao: 0.14 });
      ball(k, 0.032, C.gold, { p: [0.17, 1.205, 0.03] }, { top: C.lemon }, 6, 4);
      // 发光玻璃罐罩（暖黄绿）
      k.add(lathe([[0.17, 0], [0.19, 0.06], [0.2, 0.2], [0.18, 0.32], [0.12, 0.385], [0.06, 0.4]], 12), C.lime, { p: [0.17, 0.695, 0.03] }, { top: C.lemon, glow: true });
      // 铜底箍 + 玻璃高光
      k.add(cyl(0.195, 0.18, 0.055, 12), C.bronze, { p: [0.17, 0.69, 0.03] }, { top: C.gold, ao: 0.16 });
      ball(k, 0.022, C.white, { p: [0.08, 0.88, 0.19], s: [0.5, 2.0, 0.5] }, { top: C.iceLight }, 6, 4);
      // 三只萤火虫（两只在罐里、一只在罐外）
      const firefly = (p: V3, yaw: number) => {
        k.group({ p, r: [0, yaw, 0] }, () => {
          ball(k, 0.03, C.lemon, {}, { top: C.white, glow: true }, 6, 4);
          for (const sx of [-1, 1]) k.add(petalLo(0.055, 0.036, 0.008), C.white, { p: [sx * 0.012, 0.022, 0], r: [-0.85, sx * 0.85, 0] }, { top: C.iceLight, glow: true });
        });
      };
      firefly([0.4, 1.0, 0.14], 0.5);
      firefly([0.06, 0.58, 0.3], 0.9);
      firefly([0.38, 1.24, 0.04], -0.4);
      // 底座旁的草叶与落叶
      leafLo(k, [-0.3, 0.1, 0.14], 2.2, 0.4, 0.15, 0.05, C.grass, C.grassLight);
      leafLo(k, [0.3, 0.09, -0.14], 0.8, 0.4, 0.14, 0.05, C.grassDark, C.grassLight);
      leafLo(k, [-0.04, 0.1, -0.26], -1.4, 0.4, 0.14, 0.05, C.grass, C.grassLight);
      leafLo(k, [-0.26, 0.08, 0.22], 2.6, -0.02, 0.13, 0.08, C.autumnGold, C.lemon);
      leafLo(k, [0.24, 0.08, 0.24], 0.4, -0.02, 0.12, 0.075, C.autumnRed, C.coral);
    },
  },
  // ------------------------------------------------------------------ 企鹅冰巢（2×2，霜雪岛）
  {
    id: 'hab_penguin_nest', name: '企鹅冰巢', cat: 'habitat', size: [2, 2], price: { coin: 260, wood: 20 }, rarity: 2, level: 5, island: 'frost',
    desc: '冰块围成的圆巢里，企鹅带着毛茸茸的雏鸟等鱼吃。',
    build: (k) => {
      // 雪地基底 + 两处雪堆
      k.add(lump(0.88, 51, 0.1, 2.2, 1), C.snowShade, { p: [0, 0.11, 0], s: [1.02, 0.17, 1.02] }, { top: C.white, ao: 0.18 });
      drift(k, 0.2, 52, { p: [0.72, 0.1, 0.5], s: [1.2, 0.5, 1.0] });
      drift(k, 0.2, 53, { p: [-0.74, 0.1, -0.4], s: [1.1, 0.5, 1.0] });
      // 巢床圆盘
      k.add(cyl(0.36, 0.36, 0.06, 14), C.snowShade, { p: [0, 0.25, 0] }, { top: C.white, ao: 0.12 });
      // 7 块冰砖围成开口朝镜头的圆巢（缺口在 0.63 rad 方向）
      const iceCols: Col[] = [C.iceDark, C.ice, C.iceDark, C.ice, C.iceDark, C.ice, C.iceDark];
      for (let i = 0; i < 7; i++) {
        const th = 0.63 + (i + 1) * (Math.PI / 4);
        const x = Math.cos(th) * 0.5, z = Math.sin(th) * 0.5;
        const h = i % 2 ? 0.24 : 0.21;
        rb(k, 0.3, h, 0.19, iceCols[i], { p: [x, 0.17, z], b: true, r: [0, -th - Math.PI / 2, 0] }, { top: C.iceLight, ao: 0.2, flat: true }, 0.03, 1);
        if (i === 0 || i === 2 || i === 4) ball(k, 0.085, C.snow, { p: [x, 0.17 + h + 0.02, z], s: [1.1, 0.5, 1.0] }, { top: C.white, ao: 0.06 }, 6, 4);
        if (i === 1 || i === 3 || i === 5) k.add(cone(0.035, 0.13, 5), C.ice, { p: [x, 0.17 + h + 0.06, z] }, { top: C.iceLight, flat: true });
      }
      // 巢内小石子
      for (const [x, z, rr] of [[0.14, -0.2, 0.06], [-0.24, -0.14, 0.055], [0.24, 0.1, 0.05], [-0.06, -0.28, 0.05]] as Array<[number, number, number]>) {
        ball(k, rr, C.pebble, { p: [x, 0.3, z], s: [1.2, 0.65, 1.0] }, { top: C.stoneLight, ao: 0.14 }, 6, 4);
      }
      // 成年企鹅（面向镜头）
      k.group({ p: [-0.1, 0.28, 0.0], r: [0, 0.22, 0] }, () => {
        ball(k, 0.15, C.furBlack, { p: [0, 0.19, 0], s: [1.0, 1.32, 0.95] }, { top: C.slate, ao: 0.14 }, 12, 8);
        ball(k, 0.115, C.white, { p: [0, 0.16, 0.095], s: [0.82, 1.15, 0.62] }, { top: C.snow, ao: 0.06 }, 10, 8);
        ball(k, 0.1, C.furBlack, { p: [0, 0.41, 0.015] }, { top: C.slate, ao: 0.12 }, 10, 8);
        ball(k, 0.07, C.white, { p: [0, 0.39, 0.085], s: [1.15, 0.95, 0.55] }, { top: C.snow, ao: 0.04 }, 8, 6);
        for (const sx of [-1, 1]) {
          ball(k, 0.022, C.eye, { p: [sx * 0.045, 0.43, 0.135] }, {}, 6, 4);
          ball(k, 0.09, C.furBlack, { p: [sx * 0.15, 0.19, 0.01], r: [0, 0, -sx * 0.22], s: [0.42, 1.25, 0.7] }, { top: C.slate, ao: 0.12 }, 8, 6);
          ball(k, 0.045, C.orange, { p: [sx * 0.06, 0.015, 0.09], s: [1.1, 0.45, 1.5] }, { top: C.autumnLight }, 6, 4);
        }
        k.add(cone(0.03, 0.075, 5), C.orange, { p: [0, 0.39, 0.145], r: [Math.PI / 2, 0, 0] }, { top: C.autumnLight });
      });
      // 小企鹅雏鸟
      k.group({ p: [0.28, 0.28, 0.22], r: [0, -0.3, 0] }, () => {
        ball(k, 0.105, C.furGray, { p: [0, 0.115, 0], s: [1.0, 1.1, 0.95] }, { top: C.stoneLight, ao: 0.12 }, 10, 8);
        ball(k, 0.07, C.white, { p: [0, 0.105, 0.08], s: [1.0, 1.0, 0.55] }, { top: C.snow, ao: 0.04 }, 8, 6);
        for (const sx of [-1, 1]) ball(k, 0.018, C.eye, { p: [sx * 0.035, 0.14, 0.128] }, {}, 6, 4);
        k.add(cone(0.02, 0.05, 5), C.orange, { p: [0, 0.115, 0.14], r: [Math.PI / 2, 0, 0] }, { top: C.autumnLight });
      });
      // 脚边的小鱼
      ball(k, 1, C.blue, { p: [0.04, 0.25, 0.48], r: [0, 1.1, 0.1], s: [0.11, 0.03, 0.052] }, { top: C.sky, ao: 0.06 }, 6, 4);
      k.add(cone(0.04, 0.06, 4), C.blue, { p: [-0.075, 0.25, 0.51], r: [0.2, 0.2, Math.PI / 2] }, { top: C.sky });
    },
  },
  // ------------------------------------------------------------------ 海豹礁石（2×2，霜雪岛）
  {
    id: 'hab_seal_rock', name: '海豹礁石', cat: 'habitat', size: [2, 2], price: { coin: 260, wood: 24 }, rarity: 2, level: 6, island: 'frost',
    desc: '平坦的礁石盖着厚雪，小海豹趴在上面晒太阳。',
    build: (k) => {
      // 浮冰雪底
      k.add(lump(0.92, 81, 0.1, 2.3, 1), C.snowShade, { p: [0, 0.08, 0], s: [1.02, 0.13, 1.02] }, { top: C.white, ao: 0.18 });
      // 主礁石 + 三块次礁
      k.add(lump(0.68, 82, 0.12, 2.4, 2), C.slate, { p: [0.05, 0.14, -0.05], s: [1.05, 0.46, 0.92] }, { top: C.stoneLight, ao: 0.26 });
      k.add(lump(0.28, 83, 0.12, 2.4, 1), C.slate, { p: [-0.52, 0.1, 0.4], s: [1.2, 0.7, 1.0] }, { top: C.stoneLight, ao: 0.22 });
      k.add(lump(0.3, 84, 0.12, 2.4, 1), C.slate, { p: [0.6, 0.1, -0.44], s: [1.1, 0.6, 1.1] }, { top: C.stoneLight, ao: 0.22 });
      k.add(lump(0.24, 85, 0.12, 2.4, 1), C.slate, { p: [0.56, 0.08, 0.5], s: [1.2, 0.75, 1.0] }, { top: C.stoneLight, ao: 0.22 });
      // 礁顶厚雪
      ball(k, 0.37, C.snow, { p: [0.05, 0.41, -0.03], s: [1.05, 0.34, 0.85] }, { top: C.white, ao: 0.1 }, 12, 8);
      ball(k, 0.16, C.snow, { p: [-0.58, 0.32, 0.26], s: [1, 0.6, 1] }, { top: C.white, ao: 0.08 }, 8, 6);
      ball(k, 0.14, C.snow, { p: [0.56, 0.3, -0.32], s: [1, 0.6, 1] }, { top: C.white, ao: 0.08 }, 8, 6);
      ball(k, 0.1, C.snow, { p: [-0.2, 0.38, -0.46] }, { top: C.white, ao: 0.08 }, 6, 4);
      ball(k, 0.1, C.snow, { p: [0.36, 0.32, 0.5] }, { top: C.white, ao: 0.08 }, 6, 4);
      // 趴卧的小海豹（组内局部坐标，面朝 +Z 偏右）
      k.group({ p: [0.02, 0.58, 0.12], r: [0, 0.3, 0] }, () => {
        ball(k, 0.3, C.furGray, { p: [0, 0.1, -0.22], s: [0.95, 0.62, 1.5] }, { top: C.stoneLight, ao: 0.12 }, 14, 10);
        ball(k, 0.24, C.cream, { p: [0, 0.08, 0.02], s: [0.8, 0.8, 1.2] }, { top: C.white, ao: 0.08 }, 10, 8);
        ball(k, 0.16, C.furGray, { p: [0, 0.22, 0.34] }, { top: C.stoneLight, ao: 0.1 }, 12, 8);
        ball(k, 0.1, C.cream, { p: [0, 0.19, 0.46], s: [1.15, 0.85, 0.8] }, { top: C.white, ao: 0.06 }, 8, 6);
        ball(k, 0.038, C.nose, { p: [0, 0.21, 0.55] }, {}, 6, 4);
        for (const sx of [-1, 1]) {
          ball(k, 0.05, C.eye, { p: [sx * 0.088, 0.26, 0.44], s: [1, 1, 0.7] }, {}, 8, 6);
          ball(k, 0.018, C.white, { p: [sx * 0.1, 0.278, 0.468] }, {}, 6, 4);
          ball(k, 0.03, C.blush, { p: [sx * 0.125, 0.19, 0.42], s: [1, 0.7, 0.5] }, {}, 6, 4);
          ball(k, 0.12, C.furGray, { p: [sx * 0.21, 0.01, 0.2], r: [0, sx * 0.25, -sx * 0.5], s: [0.46, 0.22, 1.3] }, { top: C.stoneLight, ao: 0.1 }, 8, 6);
          ball(k, 0.09, C.furGray, { p: [sx * 0.12, 0.04, -0.56], r: [0, sx * 0.5, 0], s: [0.9, 0.3, 1.3] }, { top: C.stoneLight, ao: 0.1 }, 6, 4);
        }
      });
      // 脚边小鱼
      ball(k, 1, C.blue, { p: [-0.08, 0.19, 0.68], r: [0, 1.2, 0.1], s: [0.11, 0.03, 0.05] }, { top: C.sky, ao: 0.06 }, 6, 4);
      k.add(cone(0.038, 0.06, 4), C.blue, { p: [-0.18, 0.19, 0.7], r: [0.2, 0.2, Math.PI / 2] }, { top: C.sky });
      // 四根冰晶 + 三颗小石子
      for (const [x, y, z, h] of [[-0.68, 0.12, 0.24, 0.2], [-0.62, 0.12, -0.36, 0.17], [0.68, 0.12, 0.34, 0.19], [0.34, 0.1, 0.68, 0.16]] as Array<[number, number, number, number]>) {
        k.add(cone(0.05, h, 5), C.ice, { p: [x, y + h / 2, z], r: [0.06, 0, 0.04] }, { top: C.iceLight, flat: true });
      }
      for (const [x, z, rr] of [[-0.3, 0.6, 0.06], [0.44, -0.6, 0.055], [-0.66, 0.06, 0.05]] as Array<[number, number, number]>) {
        ball(k, rr, C.pebble, { p: [x, 0.14, z], s: [1.2, 0.65, 1.0] }, { top: C.stoneLight, ao: 0.14 }, 6, 4);
      }
    },
  },
  // ------------------------------------------------------------------ 驯鹿铃铛桩（霜雪岛）
  {
    id: 'hab_reindeer_bell', name: '驯鹿铃铛桩', cat: 'habitat', size: [1, 1], price: { coin: 340, wood: 20 }, rarity: 3, level: 8, island: 'frost',
    desc: '挂着金铃与鹿角的木桩，铃声一响就有驯鹿踏雪而来。',
    build: (k) => {
      // 雪堆
      drift(k, 0.34, 91, { p: [0, 0.02, 0], s: [1.1, 0.26, 1.05] });
      // 粗木桩 + 浅色切面顶
      k.add(lathe([[0.13, 0], [0.12, 0.3], [0.11, 0.7], [0.12, 1.05], [0.125, 1.24]], 12), C.woodDark, { p: [0, 0.08, 0] }, { top: C.wood, ao: 0.24 });
      k.add(cyl(0.125, 0.135, 0.05, 12), C.woodPale, { p: [0, 1.33, 0] }, { top: C.cream, ao: 0.1 });
      // 红色丝带 + 蝴蝶结
      for (const y of [0.92, 0.82]) k.add(cyl(0.134, 0.134, 0.05, 10), C.clothRed, { p: [0, y, 0] }, { top: C.coral, ao: 0.1 });
      for (const sx of [-1, 1]) ball(k, 1, C.clothRed, { p: [sx * 0.105, 0.87, 0.135], r: [0, 0, sx * 0.35], s: [0.125, 0.075, 0.035] }, { top: C.coral }, 6, 4);
      ball(k, 0.045, C.clothRed, { p: [0, 0.87, 0.145] }, { top: C.coral }, 6, 4);
      // 左右鹿角（主枝 + 两个分叉 + 尖球 + 雪帽）
      for (const sx of [-1, 1]) {
        k.add(tube([[sx * 0.08, 1.22, 0], [sx * 0.2, 1.38, 0.0], [sx * 0.32, 1.52, 0.02], [sx * 0.4, 1.62, 0.04]], 0.035, 12, 5), C.woodPale, {}, { top: C.cream, ao: 0.12 });
        k.add(tube([[sx * 0.2, 1.38, 0.0], [sx * 0.14, 1.52, 0.03], [sx * 0.1, 1.62, 0.05]], 0.025, 8, 4), C.woodPale, {}, { top: C.cream, ao: 0.12 });
        k.add(tube([[sx * 0.32, 1.52, 0.02], [sx * 0.34, 1.66, 0.06], [sx * 0.28, 1.74, 0.08]], 0.025, 8, 4), C.woodPale, {}, { top: C.cream, ao: 0.12 });
        ball(k, 0.03, C.cream, { p: [sx * 0.4, 1.64, 0.04] }, { top: C.white }, 6, 4);
        ball(k, 0.045, C.snow, { p: [sx * 0.32, 1.555, 0.02], s: [1.1, 0.55, 1.0] }, { top: C.white, ao: 0.06 }, 6, 4);
      }
      // 木钉 + 红绳 + 金铃铛
      rod(k, [0, 1.04, 0.08], [0, 1.04, 0.25], 0.022, 0.02, C.woodDark, { top: C.wood }, 6);
      rod(k, [0, 1.04, 0.24], [0.02, 0.94, 0.25], 0.014, 0.012, C.clothRed, {}, 5);
      k.add(lathe([[0.055, 0], [0.075, 0.02], [0.085, 0.06], [0.08, 0.12], [0.055, 0.17], [0.04, 0.19], [0.015, 0.2]], 12), C.goldDark, { p: [0.02, 0.73, 0.25] }, { top: C.gold, ao: 0.1, jit: 0.04 });
      ball(k, 0.035, C.gold, { p: [0.03, 0.94, 0.25] }, { top: C.lemon }, 6, 4);
      k.add(cyl(0.09, 0.09, 0.035, 12), C.gold, { p: [0.02, 0.735, 0.25] }, { top: C.lemon, ao: 0.08 });
      ball(k, 0.03, C.goldDark, { p: [0.02, 0.7, 0.25] }, { top: C.gold }, 6, 4);
      // 干草束（扇形草杆 + 红绳 + 散落稻草）
      for (let i = 0; i < 7; i++) {
        const a = ((i - 3) / 3) * 0.5;
        k.add(cone(0.02, 0.36, 5), i % 2 ? C.autumnGold : C.lemon, { p: [0.25 + Math.sin(a) * 0.06, 0.26, 0.14 + (i % 2 ? 0.05 : -0.03)], r: [i % 2 ? 0.22 : -0.18, 0, -a * 0.85] }, { top: C.lemon, ao: 0.1 });
      }
      k.add(cyl(0.05, 0.055, 0.045, 8), C.clothRed, { p: [0.25, 0.19, 0.14], r: [0, 0, 0.15] }, { top: C.coral });
      for (const [x, z, yaw] of [[0.36, 0.34, 0.6], [0.12, 0.4, -0.4], [0.44, 0.12, 1.2]] as Array<[number, number, number]>) {
        k.add(cone(0.018, 0.24, 5), C.autumnGold, { p: [x, 0.08, z], r: [0, yaw, 1.35] }, { top: C.lemon });
      }
      // 三根冰晶
      for (const [x, z, h] of [[-0.3, 0.22, 0.16], [0.3, -0.26, 0.14], [-0.34, -0.18, 0.13]] as Array<[number, number, number]>) {
        k.add(cone(0.045, h, 5), C.ice, { p: [x, 0.07 + h / 2, z] }, { top: C.iceLight, flat: true });
      }
    },
  },
];
