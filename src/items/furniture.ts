// 户外家具（13 件）。正面朝 +Z，底部落在 y=0，占地 [w, d] 内。
// 预算：1×1 ≤ 6,000 / 2×1、2×2 ≤ 12,000 顶点。所有硬边使用 1 段倒角的轻量圆角盒（box seg=1），
// 球体默认 10×8、小零件用 8×6。发光件（火焰、灯笼）采用「亮色内芯 + glow 外壳」双通道写法。
import type { ItemDef } from './types';
import type { Kit, V3, Col, Xf, AddOpts } from '../gfx/geo';
import { box, sph, cyl, cone, lathe, extrude, tor, petal } from '../gfx/geo';
import { C, shade } from '../gfx/palette';

// ---------------------------------------------------------------- 本地建模小工具
/** 轻量圆角盒：1 段倒角（324 顶点，默认 3 段为 1764） */
const bx = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}, r = 0.05) =>
  k.add(box(w, h, d, r, 1), c, xf, o);
/** 轻量球：默认 10×8（420 顶点） */
const sp = (k: Kit, r: number, c: Col, xf: Xf = {}, o: AddOpts = {}, ws = 10, hs = 8) => k.add(sph(r, ws, hs), c, xf, o);
/** 圆柱 */
const cy = (k: Kit, rt: number, rb: number, h: number, c: Col, xf: Xf = {}, o: AddOpts = {}, seg = 12) =>
  k.add(cyl(rt, rb, h, seg), c, xf, o);

/** 小草丛 */
function grass(k: Kit, p: V3, n = 3, h = 0.14) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + k.rnd() * 0.8, d = 0.025 + (i % 2) * 0.025;
    k.add(box(0.022, h * (0.7 + k.rnd() * 0.4), 0.022, 0.008, 1), C.grassDark, { p: [p[0] + Math.cos(a) * d, p[1] + h * 0.46, p[2] + Math.sin(a) * d], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35] }, { top: C.grassLight });
  }
}
/** 小花：茎 + 叶 + 花头 */
function bloom(k: Kit, p: V3, c: Col, top: Col, h = 0.18, r = 0.06) {
  cy(k, 0.016, 0.022, h, C.leafDark, { p, b: true }, {}, 6);
  sp(k, r * 0.9, C.leafLight, { p: [p[0] + 0.04, p[1] + h * 0.42, p[2] + 0.015], s: [1, 0.45, 0.75] }, {}, 8, 6);
  sp(k, r, c, { p: [p[0], p[1] + h + r * 0.45, p[2]] }, { top }, 8, 6);
  sp(k, r * 0.35, C.yellow, { p: [p[0], p[1] + h + r * 0.55, p[2] + r * 0.62] }, {}, 6, 4);
}
/** 火焰：圆底 + 尖锥 + 亮黄焰心（进入 glow 通道；p 为火焰底部中心，r 为底半径，H 为总高） */
function flame(k: Kit, p: V3, r: number, H: number, small = false) {
  const ws = small ? 6 : 8, hs = small ? 4 : 6;
  const cH = H * 0.74;
  k.add(cone(r, cH, ws), C.orange, { p: [p[0], p[1] + H - cH, p[2]], b: true }, { top: C.flame, glow: true });
  sp(k, r * 0.97, C.orange, { p: [p[0], p[1] + r * 0.4, p[2]], s: [1, 0.86, 1] }, { top: C.flame, glow: true }, ws, hs);
  k.add(cone(r * 0.42, cH * 0.62, 6), C.lemon, { p: [p[0], p[1] + H * 0.62, p[2]], b: true }, { top: C.white, glow: true });
}

export const furniture: ItemDef[] = [
  // ------------------------------------------------------------ 1 公园长椅（示范，已按预算优化）
  {
    id: 'furn_bench', name: '公园长椅', cat: 'furniture', size: [2, 1], price: { coin: 120, wood: 12 }, rarity: 1, level: 1,
    desc: '坐下歇一会儿，看云慢慢走过。',
    build: (k) => {
      // 两侧铁艺架：前腿 + 靠背柱 + 座撑 + 扶手
      for (const sx of [-1, 1]) {
        const x = sx * 0.74;
        bx(k, 0.07, 0.44, 0.07, C.iron, { p: [x, 0, 0.19], b: true }, { ao: 0.2 }, 0.025);
        bx(k, 0.07, 0.98, 0.07, C.iron, { p: [x, 0, -0.2], b: true }, { ao: 0.2 }, 0.025);
        bx(k, 0.09, 0.06, 0.46, C.iron, { p: [x, 0.43, 0] }, { top: C.ironLight }, 0.02);
        bx(k, 0.055, 0.21, 0.055, C.iron, { p: [x, 0.47, 0.19], b: true }, { top: C.ironLight }, 0.02);
        bx(k, 0.07, 0.05, 0.48, C.iron, { p: [x, 0.67, -0.01] }, { top: C.ironLight }, 0.022);
      }
      // 座板 3 条 + 靠背 2 条 + 圆木顶栏杆
      for (let i = 0; i < 3; i++) bx(k, 1.64, 0.055, 0.145, C.wood, { p: [0, 0.475, -0.155 + i * 0.16] }, { top: C.woodLight, ao: 0.12, jit: 0.08 }, 0.025);
      for (let i = 0; i < 2; i++) bx(k, 1.64, 0.15, 0.05, C.wood, { p: [0, 0.63 + i * 0.2, -0.15] }, { top: C.woodLight, ao: 0.1, jit: 0.08 }, 0.022);
      cy(k, 0.048, 0.048, 1.66, C.wood, { p: [0, 0.94, -0.15], r: [0, 0, Math.PI / 2] }, { top: C.woodPale }, 8);
      // 生活细节：搭在靠背上的红围巾
      bx(k, 0.19, 0.04, 0.08, C.clothRed, { p: [0.42, 0.985, -0.15] }, { top: C.coral }, 0.03);
      bx(k, 0.19, 0.17, 0.03, C.clothRed, { p: [0.42, 0.905, -0.112] }, { top: C.coral }, 0.02);
      bx(k, 0.19, 0.045, 0.03, C.clothYellow, { p: [0.42, 0.835, -0.112] }, { top: C.lemon }, 0.02);
    },
  },

  // ------------------------------------------------------------ 2 木椅
  {
    id: 'furn_chair', name: '木椅', cat: 'furniture', size: [1, 1], price: { coin: 60, wood: 6 }, rarity: 1, level: 1,
    desc: '往窗边一放，就成了最抢手的位置。',
    build: (k) => {
      const SH = 0.42;
      // 座板 + 圆润坐垫
      bx(k, 0.46, 0.05, 0.44, C.wood, { p: [0, SH, 0] }, { top: C.woodLight, ao: 0.15 }, 0.028);
      bx(k, 0.42, 0.06, 0.40, C.clothRed, { p: [0, SH + 0.05, 0.012] }, { top: C.coral, ao: 0.1 }, 0.028);
      // 前腿 + 后排靠背柱（在座板下方向上延伸）
      for (const sx of [-1, 1]) {
        bx(k, 0.06, SH, 0.06, C.wood, { p: [sx * 0.185, 0, 0.175], b: true }, { ao: 0.2 }, 0.022);
        bx(k, 0.06, 0.96, 0.06, C.wood, { p: [sx * 0.185, 0, -0.19], b: true }, { top: C.woodLight, ao: 0.2 }, 0.022);
      }
      // 靠背：弧顶横木 + 中横档 + 3 根细竖条
      bx(k, 0.45, 0.14, 0.05, C.wood, { p: [0, 0.88, -0.19] }, { top: C.woodLight }, 0.03);
      bx(k, 0.41, 0.075, 0.04, C.wood, { p: [0, 0.68, -0.19] }, { top: C.woodLight }, 0.024);
      for (const x of [-0.115, 0, 0.115]) cy(k, 0.017, 0.017, 0.16, C.wood, { p: [x, 0.77, -0.19] }, {}, 6);
      // 腿间横撑
      cy(k, 0.016, 0.016, 0.35, C.wood, { p: [0, 0.15, 0.175], r: [0, 0, Math.PI / 2] }, {}, 6);
      for (const sx of [-1, 1]) cy(k, 0.016, 0.016, 0.33, C.wood, { p: [sx * 0.185, 0.15, -0.01], r: [Math.PI / 2, 0, 0] }, {}, 6);
      // 生活细节：搭在靠背上的小布巾
      bx(k, 0.15, 0.032, 0.07, C.clothBlue, { p: [0.1, 0.955, -0.19] }, { top: C.sky }, 0.028);
      bx(k, 0.15, 0.14, 0.024, C.clothBlue, { p: [0.1, 0.885, -0.158] }, { top: C.sky }, 0.02);
    },
  },

  // ------------------------------------------------------------ 3 柴堆
  {
    id: 'furn_firewood', name: '柴堆', cat: 'furniture', size: [1, 1], price: { coin: 40, wood: 6 }, rarity: 1, level: 1,
    desc: '码得整整齐齐，斧头还插在木墩上。',
    build: (k) => {
      // 码好的原木：底层 3、中层 2、顶层 1，截面朝 ±X
      const logs: Array<[number, number]> = [[-0.175, 0.084], [0, 0.084], [0.175, 0.084], [-0.088, 0.226], [0.088, 0.226], [0, 0.368]];
      for (const [z, y] of logs) {
        cy(k, 0.082, 0.082, 0.56, C.trunk, { p: [0, y, z], r: [0, 0, Math.PI / 2] }, { ao: 0.25, jit: 0.08 }, 8);
        cy(k, 0.063, 0.063, 0.59, C.woodLight, { p: [0, y, z], r: [0, 0, Math.PI / 2] }, { top: C.woodPale, jit: 0.06 }, 8);
      }
      // 劈柴墩 + 年轮
      cy(k, 0.115, 0.135, 0.2, C.trunk, { p: [-0.2, 0, 0.34], b: true }, { ao: 0.25, top: C.wood }, 10);
      cy(k, 0.112, 0.112, 0.022, C.woodLight, { p: [-0.2, 0.205, 0.34] }, { top: C.woodPale }, 10);
      cy(k, 0.06, 0.06, 0.012, C.wood, { p: [-0.2, 0.218, 0.34] }, {}, 8);
      // 插在墩上的小斧头
      k.group({ p: [-0.2, 0.2, 0.34], r: [0.22, 0.35, -0.42] }, () => {
        cy(k, 0.017, 0.022, 0.42, C.wood, { p: [0, 0.02, 0], b: true }, { top: C.woodLight }, 6);
        k.add(extrude([[-0.035, 0], [0.1, 0.015], [0.125, 0.115], [-0.035, 0.095]], 0.032, 0.012), C.ironLight, { p: [0, 0.315, -0.016] }, { top: C.silver });
        k.add(extrude([[0.1, 0.015], [0.13, 0.065], [0.125, 0.115], [0.1, 0.065]], 0.036, 0.008), C.silver, { p: [0, 0.315, -0.018] });
      });
      // 散落的劈柴 + 草
      bx(k, 0.17, 0.07, 0.08, C.woodLight, { p: [0.3, 0.036, 0.28], r: [0, 0.5, 0] }, { top: C.woodPale, ao: 0.2 }, 0.025);
      bx(k, 0.15, 0.06, 0.075, C.woodPale, { p: [0.33, 0.032, 0.12], r: [0, -0.4, 0] }, { top: C.white, ao: 0.2 }, 0.022);
      grass(k, [-0.36, 0, -0.1], 3, 0.12);
      grass(k, [0.1, 0, 0.42], 3, 0.1);
    },
  },

  // ------------------------------------------------------------ 4 篝火
  {
    id: 'furn_campfire', name: '篝火', cat: 'furniture', size: [1, 1], price: { coin: 100, wood: 10 }, rarity: 1, level: 2,
    desc: '柴火噼啪响，棉花糖正烤得刚刚好。',
    build: (k) => {
      // 石头围圈（8 块，大小/朝向略有变化）
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283 + 0.2, r = 0.34 + (i % 2) * 0.025;
        sp(k, 0.085 + (i % 3) * 0.012, i % 2 ? C.stone : C.stoneDark, { p: [Math.cos(a) * r, 0.058, Math.sin(a) * r], r: [0, a + 0.6, 0], s: [1.15, 0.74, 1.02] }, { top: C.stoneLight, ao: 0.28 }, 8, 6);
      }
      // 炭床
      cy(k, 0.28, 0.3, 0.055, C.charcoal, { p: [0, 0.03, 0] }, {}, 12);
      cy(k, 0.13, 0.15, 0.025, C.stoneDark, { p: [0, 0.065, 0] }, { top: C.stone }, 8);
      // 搭成十字的柴火（4 根向外斜靠）
      for (let i = 0; i < 4; i++) {
        const a = 0.4 + (i * Math.PI) / 2;
        cy(k, 0.04, 0.046, 0.44, C.trunkDark, { p: [Math.cos(a) * 0.1, 0.14, -Math.sin(a) * 0.1], r: [0, a, Math.PI / 2 - 0.36] }, { top: C.trunk, ao: 0.2 }, 8);
      }
      // 火焰（双通道）
      flame(k, [0, 0.32, 0], 0.165, 0.5);
      flame(k, [0.115, 0.26, 0.07], 0.085, 0.26, true);
      flame(k, [-0.1, 0.26, -0.06], 0.075, 0.23, true);
      // 火星
      sp(k, 0.022, C.lemon, { p: [0.05, 0.68, 0.03] }, { glow: true }, 6, 4);
      sp(k, 0.018, C.lemon, { p: [-0.1, 0.8, -0.04] }, { glow: true }, 6, 4);
      sp(k, 0.016, C.flame, { p: [0.13, 0.9, 0.02] }, { glow: true }, 6, 4);
      // 细节：一根树枝串着两颗烤棉花糖
      cy(k, 0.008, 0.008, 0.56, C.wood, { p: [0.27, 0.27, 0.22], r: [0.32, -0.75, 0.95] }, {}, 4);
      sp(k, 0.044, C.white, { p: [0.15, 0.295, 0.12] }, { top: C.cream, ao: 0.15 }, 8, 6);
      sp(k, 0.04, C.white, { p: [0.085, 0.275, 0.06] }, { top: C.sandDark, ao: 0.15 }, 8, 6);
      // 一撮草
      grass(k, [-0.4, 0, -0.22], 3, 0.11);
      grass(k, [0.36, 0, -0.3], 2, 0.1);
    },
  },

  // ------------------------------------------------------------ 5 沙滩躺椅
  {
    id: 'furn_lounger', name: '沙滩躺椅', cat: 'furniture', size: [2, 1], price: { coin: 140, wood: 12 }, rarity: 1, level: 3, place: 'beach',
    desc: '躺下来，让海浪替你数时间。',
    build: (k) => {
      // 平躺段木框 + 前腿 + 中撑
      for (const sz of [-1, 1]) {
        bx(k, 1.04, 0.065, 0.065, C.woodWhite, { p: [-0.24, 0.265, sz * 0.26] }, { top: C.white, ao: 0.12 }, 0.03);
        bx(k, 0.07, 0.24, 0.07, C.woodWhite, { p: [-0.72, 0, sz * 0.26], b: true }, { ao: 0.2 }, 0.025);
        bx(k, 0.07, 0.24, 0.07, C.woodWhite, { p: [0.2, 0, sz * 0.26], b: true }, { ao: 0.2 }, 0.025);
      }
      cy(k, 0.022, 0.022, 0.46, C.woodWhite, { p: [-0.72, 0.11, 0], r: [Math.PI / 2, 0, 0] }, {}, 6);
      cy(k, 0.022, 0.022, 0.46, C.woodWhite, { p: [0.2, 0.11, 0], r: [Math.PI / 2, 0, 0] }, {}, 6);
      // 平躺段条纹布面（5 条）
      for (let i = 0; i < 5; i++) {
        bx(k, 0.2, 0.05, 0.46, i % 2 ? C.cloth : C.clothBlue, { p: [-0.7 + i * 0.2, 0.31, 0] }, { top: i % 2 ? C.white : C.sky }, 0.024);
      }
      // 抬起的靠背（局部坐标系内 3 条布面 + 木框 + 枕头）
      k.group({ p: [0.52, 0.45, 0], r: [0, 0, 0.62] }, () => {
        for (let i = 0; i < 3; i++) {
          bx(k, 0.22, 0.05, 0.46, i % 2 ? C.clothBlue : C.cloth, { p: [-0.22 + i * 0.22, 0, 0] }, { top: i % 2 ? C.sky : C.white }, 0.024);
        }
        for (const sz of [-1, 1]) bx(k, 0.68, 0.06, 0.06, C.woodWhite, { p: [0, 0.02, sz * 0.26] }, { top: C.white }, 0.028);
        sp(k, 0.14, C.white, { p: [0.2, 0.085, 0], s: [1.15, 0.46, 0.92] }, { top: C.cream }, 8, 6);
      });
      // 细节：地上的草帽
      cy(k, 0.125, 0.135, 0.022, C.sand, { p: [-0.55, 0.022, 0.34] }, { top: C.lemon }, 10);
      cy(k, 0.075, 0.085, 0.06, C.sand, { p: [-0.55, 0.055, 0.34] }, { top: C.lemon }, 10);
      cy(k, 0.088, 0.088, 0.022, C.red, { p: [-0.55, 0.055, 0.34] }, {}, 10);
      // 细节：书 + 冷饮（放在布面旁）
      bx(k, 0.17, 0.035, 0.13, C.clothRed, { p: [0.28, 0.02, 0.34], r: [0, 0.3, 0] }, { top: C.coral }, 0.016);
      bx(k, 0.15, 0.02, 0.11, C.white, { p: [0.28, 0.038, 0.34], r: [0, 0.3, 0] }, {}, 0.01);
      cy(k, 0.034, 0.027, 0.1, C.coral, { p: [-0.48, 0.385, 0.1] }, { top: C.orange }, 8);
      cy(k, 0.028, 0.028, 0.012, C.orange, { p: [-0.48, 0.434, 0.1] }, { top: C.lemon }, 8);
      cy(k, 0.007, 0.007, 0.15, C.white, { p: [-0.455, 0.47, 0.1], r: [0.15, 0, -0.3] }, {}, 4);
      // 沙上的小贝壳
      sp(k, 0.045, C.sakuraLight, { p: [0.52, 0.022, 0.32], s: [1.1, 0.45, 1] }, { top: C.white }, 8, 6);
      sp(k, 0.038, C.cream, { p: [-0.88, 0.02, 0.34], s: [1.1, 0.45, 1] }, { top: C.white }, 8, 6);
    },
  },

  // ------------------------------------------------------------ 6 遮阳伞
  {
    id: 'furn_parasol', name: '遮阳伞', cat: 'furniture', size: [2, 2], price: { coin: 120, wood: 6 }, rarity: 1, level: 3, place: 'beach',
    desc: '伞下摆着小桌和冷饮，海风刚好路过。',
    build: (k) => {
      // 伞杆 + 沙色底座
      cy(k, 0.032, 0.042, 1.86, C.woodWhite, { p: [0, 0, 0], b: true }, { top: C.white, ao: 0.15 }, 8);
      cy(k, 0.2, 0.25, 0.1, C.sandDark, { p: [0, 0, 0], b: true }, { top: C.sand, ao: 0.2 }, 12);
      sp(k, 0.1, C.stone, { p: [0.12, 0.1, 0.1], s: [1.1, 0.6, 1] }, { top: C.stoneLight }, 8, 6);
      // 8 片条纹花瓣伞面（coral / 白交替），外沿略下垂
      for (let i = 0; i < 8; i++) {
        k.group({ p: [0, 1.72, 0], r: [0, (i * Math.PI) / 4 + 0.39, 0] }, () => {
          k.add(petal(0.94, 0.54, 0.055), i % 2 ? C.cloth : C.coral, { r: [0.47, 0, 0] }, { top: i % 2 ? C.white : C.clothRed, jit: 0.03 });
        });
      }
      // 伞顶帽 + 小尖
      sp(k, 0.072, C.coral, { p: [0, 1.735, 0], s: [1, 0.62, 1] }, { top: C.orange }, 8, 6);
      sp(k, 0.036, C.gold, { p: [0, 1.8, 0] }, { top: C.lemon }, 8, 6);
      // 伞下小圆桌
      const tx = 0.56, tz = 0.46;
      cy(k, 0.15, 0.18, 0.05, C.wood, { p: [tx, 0, tz], b: true }, { top: C.woodLight, ao: 0.2 }, 10);
      cy(k, 0.04, 0.05, 0.6, C.wood, { p: [tx, 0.05, tz], b: true }, { top: C.woodLight }, 8);
      cy(k, 0.33, 0.33, 0.055, C.woodLight, { p: [tx, 0.65, tz] }, { top: C.woodPale }, 14);
      // 桌上的两杯冷饮 + 柠檬 + 吸管
      cy(k, 0.036, 0.028, 0.1, C.glass, { p: [tx - 0.12, 0.728, tz + 0.06] }, { top: C.iceLight }, 8);
      cy(k, 0.03, 0.03, 0.05, C.orange, { p: [tx - 0.12, 0.71, tz + 0.06] }, { top: C.yellow }, 8);
      cy(k, 0.007, 0.007, 0.16, C.red, { p: [tx - 0.1, 0.79, tz + 0.06], r: [0.15, 0, -0.32] }, {}, 4);
      cy(k, 0.036, 0.028, 0.1, C.glass, { p: [tx + 0.1, 0.728, tz - 0.08] }, { top: C.iceLight }, 8);
      cy(k, 0.03, 0.03, 0.05, C.pink, { p: [tx + 0.1, 0.71, tz - 0.08] }, { top: C.sakura }, 8);
      cy(k, 0.007, 0.007, 0.16, C.white, { p: [tx + 0.085, 0.79, tz - 0.08], r: [-0.2, 0, 0.3] }, {}, 4);
      cy(k, 0.04, 0.04, 0.012, C.yellow, { p: [tx - 0.12, 0.74, tz + 0.06], r: [Math.PI / 2, 0, 0.4] }, { top: C.lemon }, 8);
      // 沙滩球（彩色 + 白色环带）
      sp(k, 0.13, C.clothYellow, { p: [-0.66, 0.13, 0.58] }, { top: C.lemon, ao: 0.2 }, 10, 8);
      cy(k, 0.133, 0.133, 0.055, C.white, { p: [-0.66, 0.13, 0.58] }, {}, 10);
      cy(k, 0.133, 0.133, 0.055, C.coral, { p: [-0.66, 0.13, 0.58], r: [Math.PI / 2, 0, 0] }, {}, 10);
      // 沙滩巾 + 条纹
      bx(k, 0.46, 0.035, 0.66, C.clothBlue, { p: [-0.56, 0.018, -0.56] }, { top: C.sky }, 0.02);
      bx(k, 0.46, 0.04, 0.08, C.white, { p: [-0.56, 0.02, -0.72] }, { top: C.white }, 0.02);
      bx(k, 0.46, 0.04, 0.08, C.white, { p: [-0.56, 0.02, -0.44] }, { top: C.white }, 0.02);
      // 小贝壳
      sp(k, 0.045, C.sakuraLight, { p: [0.78, 0.022, -0.7], s: [1.1, 0.45, 1] }, { top: C.white }, 8, 6);
    },
  },

  // ------------------------------------------------------------ 7 野餐桌
  {
    id: 'furn_picnic', name: '野餐桌', cat: 'furniture', size: [2, 2], price: { coin: 260, wood: 26 }, rarity: 2, level: 3,
    desc: '篮子里还有面包，坐下来一起吃吧。',
    build: (k) => {
      const TY = 0.72, SY = 0.44;
      // 三块桌面板
      for (let i = -1; i <= 1; i++) bx(k, 1.56, 0.075, 0.225, C.wood, { p: [0, TY, i * 0.245] }, { top: C.woodLight, ao: 0.1, jit: 0.08 }, 0.035);
      // 两条长凳板
      for (const sz of [-1, 1]) bx(k, 1.56, 0.07, 0.27, C.wood, { p: [0, SY, sz * 0.64] }, { top: C.woodLight, ao: 0.15, jit: 0.08 }, 0.032);
      // A 字斜腿 + 凳板托梁
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          bx(k, 0.08, 0.84, 0.08, C.woodDark, { p: [sx * 0.58, 0.37, sz * 0.42], r: [sz * 0.46, 0, 0] }, { top: C.wood, ao: 0.22 }, 0.03);
        }
        bx(k, 0.075, 0.075, 1.42, C.woodDark, { p: [sx * 0.58, 0.37, 0] }, { top: C.wood, ao: 0.2 }, 0.03);
      }
      // 桌面装饰：野餐篮（提手 + 法棍）
      k.add(lathe([[0.001, 0], [0.16, 0], [0.18, 0.04], [0.2, 0.17], [0.19, 0.24], [0.17, 0.24]], 10), C.woodLight, { p: [0.44, TY + 0.04, -0.02] }, { top: C.woodPale, ao: 0.18 });
      k.add(tor(0.17, 0.02, 4, 8, Math.PI), C.wood, { p: [0.44, TY + 0.28, -0.02] }, { top: C.woodLight });
      sp(k, 0.052, C.sand, { p: [0.4, TY + 0.3, -0.03], r: [0, 0.35, 0.35], s: [1, 0.72, 2.4] }, { top: C.woodPale }, 8, 6);
      sp(k, 0.048, C.autumnGold, { p: [0.5, TY + 0.29, 0.02], r: [0.3, -0.5, 0.2], s: [1, 0.72, 2.2] }, { top: C.lemon }, 8, 6);
      sp(k, 0.055, C.leaf, { p: [0.45, TY + 0.29, 0.05], s: [1.2, 0.5, 0.9] }, { top: C.leafLight }, 8, 6);
      // 三明治/奶酪块
      bx(k, 0.15, 0.055, 0.11, C.yellow, { p: [-0.09, TY + 0.07, -0.2], r: [0, 0.3, 0] }, { top: C.lemon }, 0.02);
      bx(k, 0.16, 0.035, 0.12, C.sand, { p: [-0.09, TY + 0.115, -0.2], r: [0, 0.3, 0] }, { top: C.woodPale }, 0.016);
      // 两个盘子 + 西瓜片
      cy(k, 0.125, 0.135, 0.02, C.white, { p: [-0.42, TY + 0.048, 0.18] }, { top: C.cream }, 10);
      cy(k, 0.125, 0.135, 0.02, C.white, { p: [0.08, TY + 0.048, 0.2] }, { top: C.cream }, 10);
      for (const [px, pz, rx] of [[-0.44, 0.16, 0.16], [-0.36, 0.2, -0.12]] as Array<[number, number, number]>) {
        k.add(extrude([[-0.09, 0], [0.09, 0], [0, 0.15]], 0.04, 0.014), C.red, { p: [px, TY + 0.075, pz], r: [rx, 0, 0] }, { top: C.coral });
        bx(k, 0.19, 0.028, 0.045, C.leafDark, { p: [px, TY + 0.072, pz], r: [rx, 0, 0] }, { top: C.grassLight }, 0.012);
        sp(k, 0.014, C.charcoal, { p: [px - 0.03, TY + 0.115, pz + 0.03] }, {}, 6, 4);
        sp(k, 0.014, C.charcoal, { p: [px + 0.03, TY + 0.115, pz + 0.03] }, {}, 6, 4);
      }
      // 苹果 + 杯子
      sp(k, 0.052, C.red, { p: [0.04, TY + 0.1, 0.16] }, { top: C.coral, ao: 0.15 }, 8, 6);
      cy(k, 0.008, 0.008, 0.03, C.trunkDark, { p: [0.04, TY + 0.16, 0.16] }, {}, 4);
      sp(k, 0.048, C.autumnRed, { p: [0.15, TY + 0.095, 0.24] }, { top: C.coral, ao: 0.15 }, 8, 6);
      cy(k, 0.04, 0.032, 0.105, C.clothYellow, { p: [-0.2, TY + 0.09, 0.24] }, { top: C.lemon }, 8);
      cy(k, 0.034, 0.034, 0.012, C.orange, { p: [-0.2, TY + 0.14, 0.24] }, { top: C.lemon }, 8);
      cy(k, 0.04, 0.032, 0.105, C.clothBlue, { p: [-0.26, TY + 0.09, -0.24] }, { top: C.sky }, 8);
      cy(k, 0.034, 0.034, 0.012, C.white, { p: [-0.26, TY + 0.14, -0.24] }, {}, 8);
      // 桌角的小花 + 草
      bloom(k, [-0.78, 0, 0.3], C.pink, C.sakuraLight, 0.17, 0.058);
      bloom(k, [-0.84, 0, 0.16], C.yellow, C.lemon, 0.13, 0.05);
      grass(k, [0.8, 0, -0.26], 3, 0.13);
      grass(k, [-0.86, 0, -0.12], 3, 0.12);
    },
  },

  // ------------------------------------------------------------ 8 秋千
  {
    id: 'furn_swing', name: '秋千', cat: 'furniture', size: [2, 2], price: { coin: 300, wood: 30 }, rarity: 2, level: 4,
    desc: '荡到最高处，好像能碰到云。',
    build: (k) => {
      // A 字木架：顶梁 + 四根斜腿 + 横撑 + 端帽
      bx(k, 1.9, 0.1, 0.1, C.wood, { p: [0, 1.72, 0] }, { top: C.woodLight, ao: 0.1 }, 0.04);
      for (const sx of [-1, 1]) {
        const x = sx * 0.8;
        for (const sz of [-1, 1]) {
          bx(k, 0.085, 1.78, 0.085, C.wood, { p: [x, 0.86, sz * 0.225], r: [-sz * 0.26, 0, 0] }, { top: C.woodLight, ao: 0.2 }, 0.03);
        }
        cy(k, 0.03, 0.03, 0.46, C.woodDark, { p: [x, 0.85, 0], r: [Math.PI / 2, 0, 0] }, { top: C.wood }, 6);
        sp(k, 0.075, C.woodDark, { p: [sx * 0.9, 1.72, 0] }, { top: C.wood }, 8, 6);
        bx(k, 0.1, 0.07, 0.1, C.woodDark, { p: [x, 0.035, 0] }, { ao: 0.2 }, 0.03);
      }
      // 两根绳索 + 绳结
      for (const sx of [-1, 1]) {
        cy(k, 0.016, 0.016, 1.16, C.cream, { p: [sx * 0.42, 1.1, 0] }, {}, 6);
        sp(k, 0.038, C.cream, { p: [sx * 0.42, 0.6, 0] }, { top: C.white }, 6, 4);
      }
      // 座板 + 坐垫 + 靠枕
      bx(k, 0.96, 0.06, 0.36, C.woodLight, { p: [0, 0.52, 0] }, { top: C.woodPale, ao: 0.15 }, 0.03);
      bx(k, 0.92, 0.04, 0.32, C.clothRed, { p: [0, 0.565, 0] }, { top: C.coral }, 0.02);
      sp(k, 0.125, C.white, { p: [0.27, 0.65, -0.09], r: [0.2, 0, 0], s: [1.15, 0.62, 0.66] }, { top: C.cream }, 8, 6);
      // 花藤缠在右侧顶梁上（3 朵花 + 叶 + 藤条）
      cy(k, 0.02, 0.02, 0.72, C.leafDark, { p: [0.52, 1.72, 0.06], r: [0, 0, Math.PI / 2 - 0.2] }, { top: C.leaf }, 6);
      const fl: Array<[number, number, Col, Col]> = [[0.28, 0.1, C.pink, C.sakuraLight], [0.54, 0.12, C.yellow, C.lemon], [0.8, 0.09, C.sakura, C.sakuraLight]];
      for (const [fx, fz, fc, ft] of fl) {
        sp(k, 0.078, fc, { p: [fx, 1.79, fz], s: [1, 0.72, 1] }, { top: ft }, 8, 6);
        sp(k, 0.028, C.yellow, { p: [fx, 1.82, fz + 0.06] }, {}, 6, 4);
        sp(k, 0.05, C.leaf, { p: [fx + 0.11, 1.73, fz + 0.02], s: [1.25, 0.4, 0.8] }, { top: C.leafLight }, 8, 6);
      }
      // 草
      grass(k, [-0.62, 0, 0.34], 3, 0.13);
      grass(k, [0.6, 0, -0.32], 3, 0.12);
    },
  },

  // ------------------------------------------------------------ 9 吊床
  {
    id: 'furn_hammock', name: '吊床', cat: 'furniture', size: [2, 1], price: { coin: 240, wood: 20 }, rarity: 2, level: 5,
    desc: '风一吹就轻轻摇，午觉总是格外香。',
    build: (k) => {
      // 两棵树桩（树皮 + 年轮 + 小枝）
      for (const sx of [-1, 1]) {
        const x = sx * 0.78;
        cy(k, 0.105, 0.135, 0.95, C.trunk, { p: [x, 0, 0], b: true }, { ao: 0.28, top: C.trunk, jit: 0.04 }, 10);
        cy(k, 0.1, 0.1, 0.026, C.woodLight, { p: [x, 0.955, 0] }, { top: C.woodPale }, 10);
        cy(k, 0.05, 0.05, 0.012, C.wood, { p: [x, 0.975, 0] }, {}, 8);
        cy(k, 0.022, 0.028, 0.24, C.trunk, { p: [x + sx * 0.05, 0.73, 0.03], r: [0.2, 0, -sx * 0.65] }, { top: C.trunk }, 6);
        sp(k, 0.062, C.leaf, { p: [x + sx * 0.12, 0.86, 0.05], s: [1.15, 0.5, 0.85] }, { top: C.leafLight }, 8, 6);
        sp(k, 0.05, C.leafLight, { p: [x + sx * 0.09, 0.92, -0.03], s: [1.05, 0.5, 0.8] }, { top: C.leaf }, 8, 6);
      }
      // 两端绳索
      for (const sx of [-1, 1]) {
        cy(k, 0.017, 0.017, 0.24, C.cream, { p: [sx * 0.69, 0.85, 0], r: [0, 0, Math.PI / 2 + sx * 0.1] }, {}, 6);
        sp(k, 0.04, C.cream, { p: [sx * 0.79, 0.86, 0] }, { top: C.white }, 6, 4);
      }
      // 下垂的布吊床（侧面弧带挤出）
      const hx = 0.6, yTop = (x: number) => 0.44 + 0.38 * (x / hx) * (x / hx);
      const top: Array<[number, number]> = [], bot: Array<[number, number]> = [];
      for (let i = 0; i <= 8; i++) {
        const x = -hx + (2 * hx * i) / 8;
        top.push([x, yTop(x)]);
        bot.push([x, yTop(x) - 0.055]);
      }
      const pts = [...top, ...bot.reverse()];
      k.add(extrude(pts, 0.56, 0.03), C.clothYellow, {}, { top: C.lemon, ao: 0.08 });
      // 枕卷 / 薄毯
      sp(k, 0.115, C.white, { p: [-0.34, 0.63, 0], s: [1.0, 0.44, 1.85] }, { top: C.cream }, 8, 6);
      bx(k, 0.3, 0.04, 0.34, C.clothBlue, { p: [0.18, 0.53, 0.05], r: [0, 0.1, -0.22] }, { top: C.sky }, 0.022);
      // 搭在布边的书
      bx(k, 0.17, 0.036, 0.13, C.clothRed, { p: [0.36, 0.56, 0.2], r: [0.2, 0.4, -0.3] }, { top: C.coral }, 0.016);
      // 地上的小花与草
      bloom(k, [-0.58, 0, 0.28], C.pink, C.sakuraLight, 0.17, 0.058);
      bloom(k, [0.56, 0, 0.3], C.yellow, C.lemon, 0.14, 0.052);
      grass(k, [-0.66, 0, 0.36], 3, 0.12);
      grass(k, [0.64, 0, 0.36], 3, 0.11);
      grass(k, [0.04, 0, 0.42], 2, 0.1);
    },
  },

  // ------------------------------------------------------------ 10 下午茶桌
  {
    id: 'furn_tea_table', name: '下午茶桌', cat: 'furniture', size: [2, 2], price: { coin: 320, wood: 24 }, rarity: 2, level: 5,
    desc: '茶刚泡好，蛋糕上的草莓还带着露水。',
    build: (k) => {
      const TY = 0.72;
      // 圆桌：桌面 + 桌沿 + 中柱 + 底盘
      cy(k, 0.52, 0.52, 0.06, C.woodLight, { p: [0, TY, 0] }, { top: C.woodPale, ao: 0.1 }, 16);
      cy(k, 0.535, 0.535, 0.028, C.wood, { p: [0, TY - 0.036, 0] }, {}, 16);
      cy(k, 0.06, 0.1, 0.65, C.wood, { p: [0, 0.04, 0], b: true }, { top: C.woodLight, ao: 0.2 }, 10);
      cy(k, 0.2, 0.26, 0.08, C.wood, { p: [0, 0, 0], b: true }, { top: C.woodLight, ao: 0.2 }, 12);
      cy(k, 0.42, 0.42, 0.016, C.white, { p: [0, TY + 0.036, 0] }, { top: C.cream }, 16);
      // 两把椅子（面向圆桌）
      for (const sx of [-1, 1]) {
        k.group({ p: [sx * 0.68, 0, 0], r: [0, -sx * Math.PI / 2, 0] }, () => {
          bx(k, 0.42, 0.05, 0.4, C.wood, { p: [0, 0.42, 0] }, { top: C.woodLight, ao: 0.12 }, 0.026);
          bx(k, 0.38, 0.055, 0.36, C.clothPink, { p: [0, 0.468, 0.012] }, { top: C.sakuraLight, ao: 0.1 }, 0.026);
          for (const fx of [-1, 1]) {
            cy(k, 0.028, 0.026, 0.42, C.wood, { p: [fx * 0.16, 0, 0.16], b: true }, { ao: 0.2 }, 8);
            cy(k, 0.03, 0.034, 0.86, C.wood, { p: [fx * 0.16, 0, -0.17], b: true }, { top: C.woodLight, ao: 0.2 }, 8);
          }
          bx(k, 0.4, 0.11, 0.045, C.wood, { p: [0, 0.79, -0.17] }, { top: C.woodLight }, 0.028);
          bx(k, 0.36, 0.06, 0.04, C.wood, { p: [0, 0.61, -0.17] }, { top: C.woodLight }, 0.022);
          cy(k, 0.014, 0.014, 0.32, C.wood, { p: [0, 0.15, 0.16], r: [0, 0, Math.PI / 2] }, {}, 6);
        });
      }
      // 茶壶（壶身 lathe + 壶盖 + 壶嘴 + 把手 + 描金腰线），放在桌面中间偏后
      const px = -0.02, pz = -0.16, py = TY + 0.045;
      k.add(lathe([[0.001, 0], [0.1, 0.004], [0.14, 0.06], [0.128, 0.145], [0.08, 0.18], [0.06, 0.19], [0.001, 0.19]], 12), C.white, { p: [px, py, pz] }, { top: C.cream, ao: 0.12 });
      cy(k, 0.062, 0.075, 0.028, C.cream, { p: [px, py + 0.2, pz] }, {}, 10);
      sp(k, 0.03, C.gold, { p: [px, py + 0.232, pz] }, { top: C.lemon }, 8, 6);
      cy(k, 0.022, 0.03, 0.15, C.white, { p: [px + 0.155, py + 0.11, pz], r: [0, 0, -0.92] }, { top: C.cream }, 8);
      k.add(tor(0.07, 0.018, 4, 8, Math.PI), C.white, { p: [px - 0.125, py + 0.12, pz], r: [0, 0, -Math.PI / 2] }, { top: C.cream });
      cy(k, 0.143, 0.143, 0.022, C.gold, { p: [px, py + 0.1, pz] }, {}, 12);
      // 两套茶杯 + 碟 + 茶匙
      for (const [cx2, cz2] of [[0.28, 0.18], [-0.3, 0.2]] as Array<[number, number]>) {
        cy(k, 0.088, 0.095, 0.018, C.white, { p: [cx2, TY + 0.055, cz2] }, { top: C.cream }, 10);
        cy(k, 0.052, 0.04, 0.07, C.white, { p: [cx2, TY + 0.098, cz2] }, { top: C.cream }, 10);
        cy(k, 0.044, 0.044, 0.012, C.orange, { p: [cx2, TY + 0.126, cz2] }, { top: C.yellow }, 8);
        cy(k, 0.008, 0.008, 0.09, C.silver, { p: [cx2 + 0.085, TY + 0.07, cz2 + 0.035], r: [0, 0.5, 1.2] }, {}, 4);
      }
      // 草莓奶油蛋糕（盘 + 蛋糕体 + 奶油层 + 草莓）
      cy(k, 0.145, 0.155, 0.02, C.white, { p: [-0.06, TY + 0.056, 0.26] }, { top: C.cream }, 12);
      cy(k, 0.095, 0.1, 0.035, C.sand, { p: [-0.06, TY + 0.084, 0.26] }, {}, 12);
      cy(k, 0.09, 0.092, 0.085, C.clothPink, { p: [-0.06, TY + 0.143, 0.26] }, { top: C.sakura }, 12);
      cy(k, 0.094, 0.094, 0.022, C.white, { p: [-0.06, TY + 0.19, 0.26] }, { top: C.cream }, 12);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * 6.283 + 0.5;
        sp(k, 0.026, C.red, { p: [-0.06 + Math.cos(a) * 0.045, TY + 0.225, 0.26 + Math.sin(a) * 0.045] }, { top: C.coral }, 8, 6);
      }
      sp(k, 0.03, C.white, { p: [-0.06, TY + 0.235, 0.26] }, { top: C.cream }, 8, 6);
      // 小奶罐 + 桌上小花瓶
      k.add(lathe([[0.001, 0], [0.045, 0], [0.055, 0.05], [0.04, 0.09], [0.05, 0.1], [0.001, 0.1]], 10), C.white, { p: [0.32, TY + 0.045, -0.2] }, { top: C.cream });
      cy(k, 0.03, 0.04, 0.11, C.wallBlue, { p: [-0.32, TY + 0.1, -0.22] }, { top: C.iceLight }, 8);
      bloom(k, [-0.32, TY + 0.14, -0.22], C.pink, C.sakuraLight, 0.13, 0.05);
      grass(k, [0.86, 0, 0.52], 3, 0.11);
      grass(k, [-0.86, 0, -0.42], 3, 0.1);
    },
  },

  // ------------------------------------------------------------ 11 漂流书架
  {
    id: 'furn_bookshelf', name: '漂流书架', cat: 'furniture', size: [2, 1], price: { coin: 260, wood: 30 }, rarity: 2, level: 6,
    desc: '走累了就抽一本，读完记得放回去。',
    build: (k) => {
      // 柜体：底箱 + 两侧板 + 背板 + 两层隔板 + 顶板
      bx(k, 1.32, 0.1, 0.42, C.woodDark, { p: [0, 0.05, 0] }, { top: C.wood, ao: 0.22 }, 0.035);
      for (const sx of [-1, 1]) bx(k, 0.07, 1.04, 0.37, C.wood, { p: [sx * 0.61, 0.62, 0] }, { top: C.woodLight, ao: 0.12 }, 0.03);
      bx(k, 1.15, 1.0, 0.05, C.woodPale, { p: [0, 0.62, -0.155] }, { top: C.woodWhite, ao: 0.1 }, 0.022);
      for (const y of [0.4, 0.74]) bx(k, 1.16, 0.055, 0.36, C.wood, { p: [0, y, 0] }, { top: C.woodLight }, 0.025);
      bx(k, 1.36, 0.07, 0.43, C.wood, { p: [0, 1.15, 0] }, { top: C.woodLight }, 0.03);
      // 小屋顶（两片斜板 + 屋脊）
      bx(k, 1.44, 0.055, 0.38, C.roofTeal, { p: [0, 1.27, 0.145], r: [0.56, 0, 0] }, { top: shade(C.roofTeal, 0.14), ao: 0.12, jit: 0.06 }, 0.028);
      bx(k, 1.44, 0.055, 0.38, C.roofTeal, { p: [0, 1.27, -0.145], r: [-0.56, 0, 0] }, { top: shade(C.roofTeal, 0.14), ao: 0.12, jit: 0.06 }, 0.028);
      cy(k, 0.05, 0.05, 1.46, C.roofTeal, { p: [0, 1.375, 0], r: [0, 0, Math.PI / 2] }, { top: shade(C.roofTeal, 0.18) }, 8);
      // 彩色书（下 / 中 / 上三格，高度、倾斜略有变化）
      const bk: Array<[number, number, number, Col, number]> = [
        // x, 底 y, 宽, 颜色, 倾角
        [-0.46, 0.128, 0.085, C.clothRed, 0], [-0.36, 0.128, 0.075, C.clothBlue, 0], [-0.265, 0.128, 0.095, C.clothYellow, 0],
        [-0.155, 0.128, 0.08, C.leaf, 0], [-0.06, 0.128, 0.085, C.purple, 0.1], [0.045, 0.128, 0.095, C.orange, 0.1],
        [-0.44, 0.468, 0.08, C.cyan, 0], [-0.345, 0.468, 0.09, C.coral, 0], [-0.24, 0.468, 0.075, C.violet, 0], [-0.15, 0.468, 0.085, C.clothGreen, 0],
        [-0.05, 0.468, 0.08, C.roofRed, 0], [0.045, 0.468, 0.09, C.blue, 0], [0.15, 0.468, 0.08, C.clothYellow, 0],
        [-0.42, 0.808, 0.085, C.pink, 0], [-0.32, 0.808, 0.08, C.leafDark, 0], [-0.22, 0.808, 0.09, C.clothPurple, 0.1],
      ];
      for (const [x, y, w, c, tilt] of bk) {
        const h = 0.21 + ((Math.abs(x * 97 + y * 31) % 1) * 0.055);
        bx(k, w, h, 0.2, c, { p: [x, y, 0.02], b: true, r: [0, 0, tilt] }, { top: shade(c as number, 0.14), ao: 0.15, jit: 0.05 }, 0.016);
      }
      // 侧挂小灯（双通道） + 垂吊小盆栽
      bx(k, 0.06, 0.04, 0.16, C.iron, { p: [0.655, 1.06, 0.12] }, {}, 0.02);
      bx(k, 0.125, 0.165, 0.125, C.lantern, { p: [0.72, 0.955, 0.14] }, { top: C.lemon, glow: true }, 0.03);
      cy(k, 0.075, 0.085, 0.03, C.iron, { p: [0.72, 1.055, 0.14] }, {}, 8);
      cy(k, 0.062, 0.07, 0.09, C.coral, { p: [-0.72, 0.78, 0.06], b: true }, { top: C.coral, ao: 0.15 }, 8);
      sp(k, 0.07, C.leaf, { p: [-0.72, 0.9, 0.06], s: [1.1, 0.8, 1] }, { top: C.leafLight }, 8, 6);
      cy(k, 0.016, 0.016, 0.26, C.leafDark, { p: [-0.76, 0.72, 0.1], r: [0.3, 0, 0.25] }, { top: C.leaf }, 6);
      sp(k, 0.05, C.leafLight, { p: [-0.79, 0.6, 0.14], s: [1.2, 0.45, 0.8] }, { top: C.grassLight }, 8, 6);
      // 顶上小书 + 草
      bx(k, 0.085, 0.24, 0.19, C.clothBlue, { p: [0.46, 1.285, -0.02], r: [0, 0.3, 0.12] }, { top: C.sky, ao: 0.1 }, 0.016);
      grass(k, [-0.86, 0, 0.34], 3, 0.12);
      grass(k, [0.88, 0, 0.3], 2, 0.1);
    },
  },

  // ------------------------------------------------------------ 12 矮茶桌（枫叶岛）
  {
    id: 'furn_tea_low', name: '矮茶桌', cat: 'furniture', size: [2, 1], price: { coin: 200, wood: 18 }, rarity: 2, level: 4, island: 'maple',
    desc: '跪坐在坐垫上，一壶热茶暖到心里。',
    build: (k) => {
      const TY = 0.3;
      // 桌面 + 裙板 + 四腿
      bx(k, 1.26, 0.065, 0.62, C.woodDark, { p: [0, TY, 0] }, { top: C.wood, ao: 0.12 }, 0.035);
      for (const sz of [-1, 1]) bx(k, 1.08, 0.05, 0.05, C.wood, { p: [0, 0.245, sz * 0.24] }, { top: C.woodLight }, 0.022);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        bx(k, 0.08, 0.27, 0.08, C.wood, { p: [sx * 0.5, 0, sz * 0.22], b: true }, { top: C.woodLight, ao: 0.22 }, 0.03);
      }
      // 两个坐垫（红 / 靛蓝）+ 中心纽扣
      for (const [sx, c, t] of [[-1, C.clothRed, C.coral], [1, C.clothBlue, C.sky]] as Array<[number, Col, Col]>) {
        bx(k, 0.42, 0.095, 0.44, c, { p: [sx * 0.78, 0.048, 0], r: [0, 0, 0] }, { top: t, ao: 0.2 }, 0.044);
        sp(k, 0.026, shade(c as number, -0.25), { p: [sx * 0.78, 0.098, 0] }, {}, 6, 4);
        sp(k, 0.02, shade(c as number, -0.2), { p: [sx * 0.78, 0.096, 0.13] }, {}, 6, 4);
        sp(k, 0.02, shade(c as number, -0.2), { p: [sx * 0.78, 0.096, -0.13] }, {}, 6, 4);
      }
      // 急须茶壶（圆身 + 盖 + 侧把 + 短嘴）、小垫
      const px = -0.3, pz = -0.1, py = TY + 0.035;
      cy(k, 0.115, 0.115, 0.018, C.woodLight, { p: [px, py + 0.008, pz] }, { top: C.woodPale }, 10);
      sp(k, 0.112, C.woodRed, { p: [px, py + 0.095, pz], s: [1, 0.84, 1] }, { top: C.autumnBrown, ao: 0.15 }, 10, 8);
      cy(k, 0.058, 0.07, 0.026, C.woodDark, { p: [px, py + 0.185, pz] }, { top: C.wood }, 10);
      sp(k, 0.024, C.gold, { p: [px, py + 0.21, pz] }, { top: C.lemon }, 8, 6);
      cy(k, 0.024, 0.032, 0.13, C.woodRed, { p: [px + 0.14, py + 0.115, pz], r: [0, 0, -0.9] }, { top: C.autumnBrown }, 8);
      cy(k, 0.022, 0.026, 0.13, C.woodDark, { p: [px, py + 0.09, pz + 0.15], r: [Math.PI / 2, 0, 0] }, { top: C.wood }, 8);
      // 两只茶杯
      for (const [cx2, cz2] of [[0.1, 0.16], [0.17, -0.17]] as Array<[number, number]>) {
        cy(k, 0.05, 0.038, 0.075, C.white, { p: [cx2, TY + 0.07, cz2] }, { top: C.cream, ao: 0.12 }, 10);
        cy(k, 0.042, 0.042, 0.012, C.leafLight, { p: [cx2, TY + 0.1, cz2] }, { top: C.lime }, 8);
      }
      // 三色团子串（碟 + 竹签 + 3 颗团子）
      cy(k, 0.105, 0.115, 0.018, C.woodLight, { p: [-0.3, TY + 0.042, 0.19] }, { top: C.woodPale }, 10);
      cy(k, 0.007, 0.007, 0.26, C.woodPale, { p: [-0.3, TY + 0.095, 0.19], r: [0, 0, Math.PI / 2] }, {}, 4);
      for (const [i, c] of [[0, C.sakura], [1, C.white], [2, C.leafLight]] as Array<[number, Col]>) {
        sp(k, 0.036, c, { p: [-0.375 + i * 0.075, TY + 0.095, 0.19], s: [0.94, 1, 1] }, { top: C.white }, 8, 6);
      }
      // 和果子小碟 + 枫叶 + 茶罐
      cy(k, 0.085, 0.093, 0.016, C.woodLight, { p: [0.42, TY + 0.04, 0.16] }, { top: C.woodPale }, 10);
      sp(k, 0.04, C.pink, { p: [0.39, TY + 0.072, 0.16], s: [1.15, 0.7, 1.15] }, { top: C.sakuraLight }, 8, 6);
      sp(k, 0.036, C.clothGreen, { p: [0.46, TY + 0.068, 0.16], s: [1.15, 0.7, 1.15] }, { top: C.grassLight }, 8, 6);
      sp(k, 0.05, C.autumnRed, { p: [0.3, TY + 0.04, -0.18], s: [1.25, 0.2, 1.05], r: [0, 0, 0.4] }, { top: C.autumn }, 8, 6);
      sp(k, 0.042, C.autumnGold, { p: [0.45, TY + 0.04, -0.14], s: [1.25, 0.2, 1.0], r: [0, 1.2, 0] }, { top: C.lemon }, 8, 6);
      cy(k, 0.055, 0.062, 0.12, C.woodRed, { p: [0.5, TY + 0.09, -0.02] }, { top: C.autumnBrown, ao: 0.15 }, 10);
      cy(k, 0.06, 0.06, 0.024, C.woodDark, { p: [0.5, TY + 0.16, -0.02] }, {}, 10);
      // 地上的落叶 + 草
      sp(k, 0.045, C.autumnRed, { p: [0.26, 0.012, 0.42], s: [1.2, 0.18, 1.0], r: [0, 0.6, 0] }, { top: C.autumn }, 8, 6);
      grass(k, [-0.9, 0, 0.36], 3, 0.11);
      grass(k, [0.88, 0, -0.32], 2, 0.1);
    },
  },

  // ------------------------------------------------------------ 13 雪橇（霜雪岛）
  {
    id: 'furn_sled', name: '雪橇', cat: 'furniture', size: [2, 1], price: { coin: 200, wood: 20 }, rarity: 2, level: 4, island: 'frost',
    desc: '绑好礼物，明天一早就去滑雪坡。',
    build: (k) => {
      // 两条弯头滑板（侧面轮廓挤出）
      const runner: Array<[number, number]> = [
        [-0.82, 0], [0.46, 0], [0.62, 0.022], [0.75, 0.08], [0.84, 0.17], [0.87, 0.27],
        [0.82, 0.295], [0.78, 0.22], [0.71, 0.135], [0.61, 0.082], [0.48, 0.068], [-0.82, 0.068],
      ];
      for (const sz of [-1, 1]) {
        k.add(extrude(runner, 0.075, 0.02), C.woodRed, { p: [0, 0, sz * 0.23] }, { top: C.autumnBrown, ao: 0.22 });
      }
      // 支撑柱 4 根 + 横向撑杆
      for (const sx of [-0.48, 0.44]) for (const sz of [-1, 1]) bx(k, 0.07, 0.17, 0.07, C.wood, { p: [sx, 0.065, sz * 0.23], b: true }, { ao: 0.18 }, 0.026);
      for (const sx of [-0.48, 0.44]) cy(k, 0.022, 0.022, 0.46, C.wood, { p: [sx, 0.13, 0], r: [Math.PI / 2, 0, 0] }, {}, 6);
      // 三块座板
      for (let i = -1; i <= 1; i++) bx(k, 1.14, 0.06, 0.175, C.woodLight, { p: [0, 0.26, i * 0.18] }, { top: C.woodPale, ao: 0.12, jit: 0.06 }, 0.028);
      // 红色绑带（十字）
      bx(k, 1.17, 0.03, 0.075, C.red, { p: [0, 0.293, 0] }, { top: C.coral }, 0.015);
      bx(k, 0.075, 0.03, 0.56, C.red, { p: [-0.04, 0.295, 0] }, { top: C.coral }, 0.015);
      // 礼盒（大绿盒 + 红丝带蝴蝶结，小黄盒）
      const gy = 0.292;
      bx(k, 0.32, 0.24, 0.32, C.clothGreen, { p: [-0.3, gy + 0.12, 0] }, { top: C.leafLight, ao: 0.15 }, 0.04);
      bx(k, 0.33, 0.25, 0.08, C.red, { p: [-0.3, gy + 0.12, 0] }, { top: C.coral }, 0.02);
      bx(k, 0.08, 0.25, 0.33, C.red, { p: [-0.3, gy + 0.12, 0] }, { top: C.coral }, 0.02);
      sp(k, 0.06, C.red, { p: [-0.36, gy + 0.28, 0], r: [0, 0, 0.5], s: [1.2, 0.62, 0.85] }, { top: C.coral }, 8, 6);
      sp(k, 0.06, C.red, { p: [-0.24, gy + 0.28, 0], r: [0, 0, -0.5], s: [1.2, 0.62, 0.85] }, { top: C.coral }, 8, 6);
      sp(k, 0.032, C.gold, { p: [-0.3, gy + 0.275, 0] }, { top: C.lemon }, 6, 4);
      bx(k, 0.19, 0.15, 0.19, C.clothYellow, { p: [0.28, gy + 0.075, 0.04] }, { top: C.lemon, ao: 0.15 }, 0.035);
      bx(k, 0.2, 0.16, 0.06, C.clothBlue, { p: [0.28, gy + 0.075, 0.04] }, { top: C.sky }, 0.016);
      bx(k, 0.06, 0.16, 0.2, C.clothBlue, { p: [0.28, gy + 0.075, 0.04] }, { top: C.sky }, 0.016);
      sp(k, 0.04, C.clothBlue, { p: [0.28, gy + 0.17, 0.04], s: [1.3, 0.7, 0.8] }, { top: C.sky }, 6, 4);
      // 雪堆 + 拉绳
      sp(k, 0.085, C.snow, { p: [0.5, 0.3, -0.14], s: [1.5, 0.48, 1.0] }, { top: C.white, ao: 0.08 }, 8, 6);
      sp(k, 0.075, C.snow, { p: [0.55, 0.295, 0.15], s: [1.4, 0.5, 0.95] }, { top: C.white }, 8, 6);
      sp(k, 0.13, C.snow, { p: [-0.78, 0.03, 0.05], s: [1.3, 0.3, 1.1] }, { top: C.white, ao: 0.1 }, 8, 6);
      cy(k, 0.014, 0.014, 0.3, C.cream, { p: [0.9, 0.33, 0], r: [0, 0, 0.42] }, {}, 6);
      cy(k, 0.014, 0.014, 0.26, C.cream, { p: [0.82, 0.3, 0], r: [0, 0, -0.5] }, {}, 6);
      // 草
      grass(k, [-0.92, 0, -0.28], 2, 0.1);
    },
  },
];
