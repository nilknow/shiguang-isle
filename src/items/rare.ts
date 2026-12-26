// 稀有及特殊主题物品（10 件）。正面朝 +Z，底部落在 y=0，占地 [w, d] 内。
// 预算：1×1 ≤ 6,000 / 2×1、2×2 ≤ 12,000 / 3×2、3×3 ≤ 28,000 顶点。
// 发光件用 glow 通道（发光材质：白天略暗、夜晚提亮）；关键发光体同时留亮色内芯，避免通道缺失时不可见。
import type { ItemDef } from './types';
import type { Kit, V3, Col, Xf, AddOpts } from '../gfx/geo';
import { box, sph, cyl, cone, tor, lathe, extrude, tube, starPts } from '../gfx/geo';
import { C, shade } from '../gfx/palette';
import { trunk, crown, grassTuft } from './parts';

// ---------------------------------------------------------------- 本地建模小工具
/** 轻量圆角盒：1 段倒角（324 顶点，默认 3 段为 1764） */
const bx = (k: Kit, w: number, h: number, d: number, c: Col, xf: Xf = {}, o: AddOpts = {}, r = 0.05) =>
  k.add(box(w, h, d, r, 1), c, xf, o);
/** 轻量球：默认 10×8（420 顶点） */
const sp = (k: Kit, r: number, c: Col, xf: Xf = {}, o: AddOpts = {}, ws = 10, hs = 8) => k.add(sph(r, ws, hs), c, xf, o);
/** 圆柱 */
const cy = (k: Kit, rt: number, rb: number, h: number, c: Col, xf: Xf = {}, o: AddOpts = {}, seg = 12) =>
  k.add(cyl(rt, rb, h, seg), c, xf, o);

/** 小草丛（低顶点：5 段小锥） */
function grass(k: Kit, p: V3, n = 4, h = 0.14) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + k.rnd() * 0.8, d = 0.03 + (i % 2) * 0.025;
    k.add(cone(0.024, h * (0.75 + k.rnd() * 0.4), 5), C.grassDark, { p: [p[0] + Math.cos(a) * d, p[1] + 0.02, p[2] + Math.sin(a) * d], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], b: true }, { top: C.grassLight });
  }
}
/** 小花：茎 + 叶 + 花头 */
function bloom(k: Kit, p: V3, c: Col, top: Col, h = 0.18, r = 0.06) {
  cy(k, 0.016, 0.022, h, C.leafDark, { p, b: true }, {}, 6);
  sp(k, r * 0.9, C.leafLight, { p: [p[0] + 0.04, p[1] + h * 0.42, p[2] + 0.015], s: [1, 0.45, 0.75] }, {}, 8, 6);
  sp(k, r, c, { p: [p[0], p[1] + h + r * 0.45, p[2]] }, { top }, 8, 6);
  sp(k, r * 0.35, C.yellow, { p: [p[0], p[1] + h + r * 0.55, p[2] + r * 0.62] }, {}, 6, 4);
}
/** 发光小光点（glow 通道） */
function spark(k: Kit, p: V3, r: number, c: Col = C.lemon) {
  sp(k, r, c, { p }, { glow: true, top: C.white }, 6, 4);
}
/** 星形片：沿 Z 挤出，默认进入 glow 通道（金色渐变） */
function star(k: Kit, p: V3, R: number, depth: number, glow = true, rot: V3 = [0, 0, 0]) {
  k.add(extrude(starPts(5, R, R * 0.44), depth, 0.025), C.gold, { p, r: rot }, { top: C.lemon, ao: 0.1, glow });
}
/** 冰晶柱：六棱柱身 + 锥形晶顶（p 为柱身中心，总长 1.42h） */
function crystal(k: Kit, p: V3, r: number, h: number, rot: V3, c: Col, glow = false) {
  k.group({ p, r: rot }, () => {
    k.add(cyl(r * 0.8, r, h, 6), c, {}, { top: C.white, flat: true, ao: 0.18, glow });
    k.add(cone(r, h * 0.42, 6), c, { p: [0, h / 2, 0], b: true }, { top: C.white, flat: true, glow });
  });
}

export const rare: ItemDef[] = [
  // ------------------------------------------------------------ 1 金叶树（示范）
  {
    id: 'rare_goldtree', name: '金叶树', cat: 'rare', size: [2, 2], rarity: 4, source: 'achievement',
    desc: '传说中由一千次坚持浇灌长成的树，叶片在夜里也会发光。',
    build: (k) => {
      trunk(k, 1.5, 0.24, 0.15, C.woodPale);
      crown(k, [[0, 2.05, 0, 0.85], [0.5, 1.75, 0.12, 0.55], [-0.48, 1.8, -0.1, 0.56], [0.08, 1.7, -0.5, 0.52], [-0.1, 1.72, 0.5, 0.53], [0.04, 2.6, 0.02, 0.5]], C.goldDark, C.lemon);
      for (let i = 0; i < 10; i++) {
        const a = k.rnd() * 6.28, y = 1.5 + k.rnd() * 1.3, r = 0.75 + k.rnd() * 0.2;
        k.add(sph(0.04, 6, 4), C.lemon, { p: [Math.cos(a) * r, y, Math.sin(a) * r], s: [1, 1.6, 1] }, { glow: true });
      }
      grassTuft(k, [0.3, 0, 0.25], 5, 0.14, C.goldDark, C.gold);
      grassTuft(k, [-0.28, 0, -0.2], 5, 0.12, C.goldDark, C.gold);
    },
  },

  // ------------------------------------------------------------ 2 月亮雕像
  {
    id: 'rare_moon_statue', name: '月亮雕像', cat: 'rare', size: [1, 1], rarity: 3, source: 'achievement',
    desc: '闭眼打盹的弯月，石座上嵌着一颗小星星。',
    build: (k) => {
      // 石座两级 + 石托
      cy(k, 0.35, 0.42, 0.1, C.stone, { b: true }, { top: C.stoneLight, ao: 0.28, jit: 0.04 }, 12);
      cy(k, 0.25, 0.31, 0.1, C.stoneLight, { p: [0, 0.1, 0], b: true }, { top: C.white, ao: 0.15 }, 12);
      bx(k, 0.36, 0.07, 0.24, C.stoneLight, { p: [0, 0.235, 0] }, { top: C.white }, 0.03);
      bx(k, 0.2, 0.05, 0.18, C.stone, { p: [0, 0.285, 0] }, { top: C.stoneLight }, 0.025);
      // 弯月轮廓：外弧 + 内弧（细月牙，开口朝 +X；a0/ai 为两圆交点角度）
      const R = 0.28, rIn = 0.26, d = 0.14, a0 = 1.17, ai = 1.69;
      const moon: Array<[number, number]> = [];
      for (let i = 0; i <= 11; i++) { const a = a0 + (i / 11) * (Math.PI * 2 - 2 * a0); moon.push([R * Math.cos(a), R * Math.sin(a)]); }
      for (let i = 1; i < 9; i++) { const a = (Math.PI * 2 - ai) - (i / 9) * (Math.PI * 2 - 2 * ai); moon.push([d + rIn * Math.cos(a), rIn * Math.sin(a)]); }
      k.add(extrude(moon, 0.17, 0.03), C.lemon, { p: [0.03, 0.58, 0] }, { top: C.white, glow: true });
      // 打盹的脸（贴在月牙正面，中厚处 x≈-0.17）
      for (const sx of [-1, 1]) {
        sp(k, 0.022, C.charcoal, { p: [-0.17 + sx * 0.035, 0.615, 0.124], s: [1.6, 0.55, 0.3] }, {}, 6, 4);
        sp(k, 0.024, C.blush, { p: [-0.17 + sx * 0.058, 0.552, 0.12], s: [1, 0.6, 0.3] }, {}, 6, 4);
      }
      sp(k, 0.016, C.charcoal, { p: [-0.17, 0.548, 0.126], s: [1.3, 0.9, 0.3], r: [0, 0, 0.5] }, {}, 6, 4);
      // 底座正面嵌星（金 + glow）
      star(k, [0, 0.06, 0.375], 0.085, 0.06);
      // 底座旁的小云朵
      for (const sx of [-1, 1]) {
        sp(k, 0.085, C.white, { p: [sx * 0.33, 0.075, 0.07], s: [1.35, 0.55, 0.95] }, { top: C.snow, ao: 0.1 }, 8, 6);
        sp(k, 0.055, C.white, { p: [sx * 0.26, 0.115, 0.1], s: [1.2, 0.6, 0.9] }, { top: C.snow }, 6, 4);
      }
      // 小星点与草
      spark(k, [0.25, 0.32, 0.3], 0.04);
      spark(k, [-0.3, 0.24, 0.26], 0.032);
      grass(k, [-0.38, 0, -0.3], 3, 0.11);
      grass(k, [0.4, 0, 0.12], 2, 0.09);
    },
  },

  // ------------------------------------------------------------ 3 时光胶囊
  {
    id: 'rare_time_capsule', name: '时光胶囊', cat: 'rare', size: [1, 1], rarity: 3, source: 'event',
    desc: '埋下今天的愿望，等未来的自己来拆开。',
    build: (k) => {
      // 铜金底座 + 小台阶
      cy(k, 0.3, 0.35, 0.1, C.bronze, { b: true }, { top: C.gold, ao: 0.28 }, 14);
      cy(k, 0.26, 0.3, 0.055, C.gold, { p: [0, 0.095, 0], b: true }, { top: C.lemon, ao: 0.12 }, 12);
      // 蛋形舱体（奶油白，样条光滑）
      k.add(lathe([[0.001, 0], [0.19, 0.02], [0.265, 0.15], [0.285, 0.4], [0.25, 0.64], [0.16, 0.82], [0.07, 0.9], [0.001, 0.92]], 14, 8), C.wall, { p: [0, 0.14, 0] }, { top: C.white, ao: 0.18 });
      // 金色环带 ×2
      cy(k, 0.288, 0.288, 0.05, C.gold, { p: [0, 0.55, 0] }, { top: C.lemon }, 14);
      cy(k, 0.245, 0.255, 0.04, C.gold, { p: [0, 0.79, 0] }, { top: C.lemon }, 14);
      // 舷窗（金环 + 玻璃双通道 + 十字窗棂）
      cy(k, 0.125, 0.125, 0.05, C.gold, { p: [0, 0.56, 0.25], r: [Math.PI / 2, 0, 0] }, { top: C.lemon }, 12);
      cy(k, 0.1, 0.1, 0.035, C.glass, { p: [0, 0.56, 0.27], r: [Math.PI / 2, 0, 0] }, { top: C.iceLight, glow: 'glass' }, 12);
      bx(k, 0.02, 0.2, 0.02, C.gold, { p: [0, 0.56, 0.292] }, {}, 0.007);
      bx(k, 0.2, 0.02, 0.02, C.gold, { p: [0, 0.56, 0.292] }, {}, 0.007);
      // 铆钉与小贴纸
      for (let i = 0; i < 4; i++) {
        const a = 0.6 + (i * Math.PI) / 2;
        sp(k, 0.022, C.gold, { p: [Math.cos(a) * 0.27, 0.42, Math.sin(a) * 0.27] }, { top: C.lemon }, 6, 4);
      }
      sp(k, 0.05, C.yellow, { p: [0.2, 0.36, 0.17], s: [1, 0.9, 0.5] }, { top: C.lemon }, 6, 4);
      sp(k, 0.032, C.pink, { p: [-0.2, 0.68, 0.15], s: [1, 1, 0.5] }, { top: C.sakuraLight }, 6, 4);
      // 顶部天线 + 发光信号灯
      cy(k, 0.075, 0.095, 0.035, C.silver, { p: [0, 1.05, 0] }, { top: C.white }, 8);
      cy(k, 0.013, 0.017, 0.24, C.silver, { p: [0, 1.05, 0], b: true }, { top: C.white }, 6);
      sp(k, 0.052, C.coral, { p: [0, 1.32, 0] }, { top: C.lemon, glow: true }, 8, 6);
      // 地上的小细节：石头、草、一朵小花
      sp(k, 0.07, C.stoneDark, { p: [-0.34, 0.045, 0.28], s: [1.2, 0.6, 1] }, { top: C.stone }, 8, 6);
      sp(k, 0.05, C.stone, { p: [-0.24, 0.035, 0.38], s: [1.2, 0.6, 1] }, { top: C.stoneLight }, 6, 4);
      grass(k, [0.36, 0, 0.3], 3, 0.12);
      bloom(k, [0.3, 0, 0.34], C.pink, C.sakuraLight, 0.16, 0.052);
    },
  },

  // ------------------------------------------------------------ 4 魔法树
  {
    id: 'rare_magic_tree', name: '魔法树', cat: 'rare', size: [2, 2], rarity: 3, source: 'focus',
    desc: '每次专注都让它多亮一分，果实里藏着星星。',
    build: (k) => {
      // 树干（共享 trunk）+ 紫粉树冠（5 球，控预算）
      trunk(k, 1.5, 0.26, 0.15, C.trunkDark);
      crown(k, [[0, 2.02, 0, 0.82], [0.5, 1.76, 0.12, 0.56], [-0.48, 1.8, -0.1, 0.56], [0.08, 1.7, -0.5, 0.52], [-0.1, 1.72, 0.5, 0.53]], C.violet, C.sakura);
      // 发光果实（6 颗）+ 树冠光点（3 个）
      const fruits: V3[] = [[0.66, 2.32, 0.45], [-0.62, 2.26, 0.52], [0.2, 2.64, 0.5], [0.3, 1.72, 0.7], [1.0, 1.96, 0.32], [-0.7, 1.95, -0.52]];
      for (const p of fruits) spark(k, p, 0.085, C.lemon);
      spark(k, [0.05, 2.82, 0.3], 0.05, C.sakuraLight);
      spark(k, [0.72, 2.42, -0.2], 0.045, C.lemon);
      spark(k, [-0.66, 2.44, -0.22], 0.04, C.sakuraLight);
      // 树干上的魔法光斑
      spark(k, [0.19, 0.95, 0.16], 0.05, C.lavender);
      spark(k, [-0.14, 0.6, 0.2], 0.042, C.lemon);
      // 树根处的魔法光环 + 发光小蘑菇 + 飘落花瓣
      k.add(tor(0.56, 0.028, 4, 12), C.lavender, { p: [0, 0.035, 0], r: [Math.PI / 2, 0, 0] }, { glow: true, top: C.sakuraLight });
      for (const [mx, mz, ms] of [[0.42, 0.34, 1], [-0.4, 0.36, 0.8]] as Array<[number, number, number]>) {
        cy(k, 0.025 * ms, 0.034 * ms, 0.11 * ms, C.cream, { p: [mx, 0, mz], b: true }, {}, 6);
        sp(k, 0.085 * ms, C.pink, { p: [mx, 0.13 * ms, mz], s: [1, 0.55, 1] }, { top: C.sakuraLight }, 8, 6);
        sp(k, 0.02 * ms, C.lemon, { p: [mx + 0.03, 0.165 * ms, mz + 0.03] }, { glow: true }, 6, 4);
      }
      sp(k, 0.045, C.sakuraLight, { p: [0.58, 0.03, 0.22], s: [1.3, 0.3, 1], r: [0, 0.7, 0] }, { glow: true }, 6, 4);
      sp(k, 0.04, C.lavender, { p: [-0.6, 0.03, 0.2], s: [1.3, 0.3, 1], r: [0, -0.5, 0] }, { glow: true }, 6, 4);
      grass(k, [-0.56, 0, 0.42], 3, 0.12);
      grass(k, [0.3, 0, -0.5], 3, 0.12);
      grass(k, [-0.34, 0, -0.44], 2, 0.1);
    },
  },

  // ------------------------------------------------------------ 5 朱红鸟居
  {
    id: 'rare_torii', name: '朱红鸟居', cat: 'rare', size: [2, 1], rarity: 3, source: 'expedition', island: 'maple',
    desc: '穿过鸟居，就是枫叶岛安静的午后。',
    build: (k) => {
      // 两根朱红立柱 + 石础 + 黑色柱脚
      for (const sx of [-1, 1]) {
        const x = sx * 0.58;
        cy(k, 0.125, 0.155, 0.1, C.stoneLight, { p: [x, 0, 0], b: true }, { top: C.white, ao: 0.25 }, 10);
        cy(k, 0.1, 0.1, 0.16, C.charcoal, { p: [x, 0.08, 0], b: true }, { top: C.iron }, 10);
        cy(k, 0.078, 0.095, 1.7, C.doorRed, { p: [x, 0.1, 0], b: true }, { top: C.red, ao: 0.12 }, 10);
        bx(k, 0.2, 0.07, 0.18, C.doorRed, { p: [x, 1.78, 0] }, { top: C.red }, 0.025);
      }
      // 笠木（上横梁，朱红）+ 深色压顶 + 两端上翘
      bx(k, 1.66, 0.12, 0.19, C.doorRed, { p: [0, 1.87, 0] }, { top: C.red, ao: 0.1 }, 0.04);
      bx(k, 1.76, 0.075, 0.23, C.charcoal, { p: [0, 1.975, 0] }, { top: C.iron }, 0.035);
      for (const sx of [-1, 1]) {
        bx(k, 0.3, 0.08, 0.21, C.charcoal, { p: [sx * 0.8, 2.03, 0], r: [0, 0, sx * 0.3] }, { top: C.iron }, 0.032);
      }
      // 島木（第二横梁）
      bx(k, 1.44, 0.09, 0.15, C.doorRed, { p: [0, 1.7, 0] }, { top: C.red }, 0.03);
      // 貫（下横梁）+ 楔子
      bx(k, 1.52, 0.1, 0.1, C.doorRed, { p: [0, 1.36, 0] }, { top: C.red }, 0.03);
      for (const sx of [-1, 1]) bx(k, 0.055, 0.135, 0.125, C.woodDark, { p: [sx * 0.67, 1.36, 0] }, {}, 0.02);
      // 额束（中央匾额：木框 + 金菱）
      bx(k, 0.2, 0.32, 0.055, C.woodDark, { p: [0, 1.53, 0.02] }, { top: C.wood }, 0.02);
      bx(k, 0.15, 0.26, 0.03, C.wall, { p: [0, 1.53, 0.05] }, { top: C.white }, 0.012);
      bx(k, 0.085, 0.085, 0.025, C.gold, { p: [0, 1.53, 0.068], r: [0, 0, Math.PI / 4] }, { top: C.lemon }, 0.012);
      // 注連縄（下垂草绳 5 段）+ 两端绳穗
      const rope: Array<[number, number]> = [[-0.52, 1.275], [-0.26, 1.25], [0, 1.24], [0.26, 1.25], [0.52, 1.275]];
      for (const [rx, ry] of rope) cy(k, 0.032, 0.036, 0.3, C.woodPale, { p: [rx, ry, 0.03], r: [0, 0, Math.PI / 2] }, { top: C.cream, ao: 0.15 }, 6);
      for (const sx of [-1, 1]) cy(k, 0.045, 0.02, 0.11, C.woodPale, { p: [sx * 0.69, 1.21, 0.03] }, { top: C.cream }, 6);
      // 纸垂（白色折纸 ×3）
      for (const [fx, fr] of [[-0.34, 0.12], [0, 0], [0.34, -0.12]] as Array<[number, number]>) {
        bx(k, 0.075, 0.17, 0.028, C.white, { p: [fx, 1.1, 0.04], r: [0, 0, fr] }, { top: C.snow, ao: 0.08 }, 0.012);
        sp(k, 0.03, C.white, { p: [fx + fr * 0.3, 1.2, 0.04] }, { top: C.snow }, 6, 4);
      }
      // 柱前石板 + 草 + 枫叶
      bx(k, 0.5, 0.045, 0.26, C.stone, { p: [0, 0.022, 0.32] }, { top: C.stoneLight, ao: 0.15 }, 0.03);
      for (const sx of [-1, 1]) bx(k, 0.36, 0.045, 0.24, C.stoneLight, { p: [sx * 0.58, 0.022, 0.28] }, { top: C.white, ao: 0.15 }, 0.03);
      grass(k, [-0.86, 0, 0.36], 3, 0.12);
      grass(k, [0.86, 0, -0.3], 3, 0.12);
      sp(k, 0.06, C.autumnRed, { p: [0.4, 0.03, 0.3], s: [1.3, 0.25, 1.05], r: [0, 0.5, 0] }, { top: C.autumn }, 6, 4);
      sp(k, 0.05, C.autumnGold, { p: [-0.34, 0.03, 0.34], s: [1.3, 0.25, 1.05], r: [0, 1.1, 0] }, { top: C.lemon }, 6, 4);
    },
  },

  // ------------------------------------------------------------ 6 水晶树
  {
    id: 'rare_crystal_tree', name: '水晶树', cat: 'rare', size: [2, 2], rarity: 3, source: 'expedition', island: 'frost',
    desc: '冰晶长成的树，风一吹就叮叮作响。',
    build: (k) => {
      // 雪地底座
      sp(k, 0.4, C.snow, { p: [0, 0.115, 0], s: [1.6, 0.28, 1.45] }, { top: C.white, ao: 0.12 }, 10, 8);
      // 主干（发光冰晶，底 0.07、尖顶 2.20）
      crystal(k, [0, 0.82, 0], 0.21, 1.5, [0, 0, 0], C.iceLight, true);
      // 四根从主干中上部斜出的分枝
      crystal(k, [0.36, 1.2, 0.02], 0.115, 1.0, [0, 0, -0.52], C.ice, false);
      crystal(k, [-0.36, 1.26, -0.04], 0.11, 0.96, [0, 0, 0.5], C.iceLight, true);
      crystal(k, [0.06, 1.46, -0.32], 0.1, 0.86, [-0.5, 0, 0.04], C.ice, false);
      crystal(k, [-0.04, 1.34, 0.36], 0.1, 0.82, [0.52, 0, -0.04], C.iceLight, true);
      // 树顶晶（接在主干尖顶上）
      crystal(k, [0.03, 2.2, 0], 0.085, 0.42, [0.06, 0, 0.12], C.iceDark, true);
      // 根部的冰晶簇
      crystal(k, [0.44, 0.3, 0.22], 0.07, 0.32, [0.28, 0, -0.48], C.iceDark, false);
      crystal(k, [-0.46, 0.28, 0.12], 0.07, 0.3, [0.2, 0, 0.52], C.iceDark, false);
      crystal(k, [-0.12, 0.26, -0.46], 0.065, 0.28, [-0.52, 0, 0.15], C.ice, false);
      crystal(k, [0.5, 0.26, -0.3], 0.06, 0.24, [-0.35, 0, -0.45], C.ice, false);
      // 枝上积雪 + 枝头光点
      sp(k, 0.1, C.snow, { p: [0.62, 1.68, 0.02], s: [1.25, 0.42, 1.0] }, { top: C.white }, 6, 4);
      sp(k, 0.09, C.snow, { p: [-0.58, 1.72, -0.06], s: [1.25, 0.42, 1.0] }, { top: C.white }, 6, 4);
      spark(k, [0.86, 2.06, 0.06], 0.045, C.iceLight);
      spark(k, [-0.82, 2.1, -0.08], 0.042, C.white);
      spark(k, [0.06, 2.56, 0], 0.05, C.iceLight);
      // 地上的雪花星（平放）与小光点
      star(k, [0.56, 0.05, 0.56], 0.11, 0.035, true, [-Math.PI / 2, 0, 0.4]);
      spark(k, [0.32, 0.4, 0.42], 0.04, C.iceLight);
      spark(k, [-0.44, 0.34, 0.36], 0.035, C.white);
      // 小雪堆
      sp(k, 0.18, C.snow, { p: [-0.5, 0.04, -0.38], s: [1.35, 0.42, 1.1] }, { top: C.white, ao: 0.1 }, 8, 6);
      sp(k, 0.14, C.snow, { p: [0.44, 0.035, -0.46], s: [1.35, 0.42, 1.1] }, { top: C.white, ao: 0.1 }, 8, 6);
    },
  },

  // ------------------------------------------------------------ 7 极光灯
  {
    id: 'rare_aurora_lamp', name: '极光灯', cat: 'rare', size: [2, 2], rarity: 3, source: 'expedition', island: 'frost',
    desc: '夜里会亮起流动的极光，是霜雪岛的小小夜空。',
    build: (k) => {
      // 三层六角冰台（flat）
      k.add(cyl(0.72, 0.84, 0.14, 6), C.ice, { p: [0, 0.07, 0] }, { top: C.iceLight, flat: true, ao: 0.22 });
      k.add(cyl(0.5, 0.6, 0.13, 6), C.iceLight, { p: [0, 0.2, 0], r: [0, 0.26, 0] }, { top: C.white, flat: true, ao: 0.12 });
      k.add(cyl(0.28, 0.36, 0.12, 6), C.iceLight, { p: [0, 0.32, 0] }, { top: C.white, flat: true, ao: 0.1 });
      // 冰台边的六根小冰柱
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + 0.52;
        crystal(k, [Math.cos(a) * 0.66, 0.2, Math.sin(a) * 0.66], 0.045, 0.28, [(i % 2 ? 0.2 : -0.2), 0, (i % 2 ? -0.25 : 0.25)], C.ice, true);
      }
      // 发光光柱（glow）+ 两道冰环
      k.add(cyl(0.17, 0.24, 1.72, 8), C.cyan, { p: [0, 0.38, 0], b: true }, { top: C.iceLight, glow: true });
      cy(k, 0.21, 0.23, 0.05, C.iceDark, { p: [0, 0.8, 0] }, { top: C.iceLight }, 8);
      cy(k, 0.19, 0.21, 0.05, C.iceDark, { p: [0, 1.4, 0] }, { top: C.iceLight }, 8);
      // 顶部发光光球
      sp(k, 0.13, C.cyan, { p: [0, 2.16, 0] }, { top: C.iceLight, glow: true }, 8, 6);
      // 三条极光光带（贝塞尔曲线挤出带，glow）
      const band = (x0: number, y0: number, x1: number, y1: number, w: number): Array<[number, number]> => {
        const P: Array<[number, number]> = [[x0, y0], [x0 + 0.32, y0 + 0.55], [x1 - 0.34, y1 - 0.12], [x1, y1]];
        const L: Array<[number, number]> = [], R2: Array<[number, number]> = [];
        for (let i = 0; i <= 7; i++) {
          const t = i / 7, u = 1 - t;
          const cx = u * u * u * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t * t * t * P[3][0];
          const cy2 = u * u * u * P[0][1] + 3 * u * u * t * P[1][1] + 3 * u * t * t * P[2][1] + t * t * t * P[3][1];
          const dx = 3 * u * u * (P[1][0] - P[0][0]) + 6 * u * t * (P[2][0] - P[1][0]) + 3 * t * t * (P[3][0] - P[2][0]);
          const dy = 3 * u * u * (P[1][1] - P[0][1]) + 6 * u * t * (P[2][1] - P[1][1]) + 3 * t * t * (P[3][1] - P[2][1]);
          const l = Math.hypot(dx, dy) || 1;
          const nx = -dy / l, ny = dx / l;
          const ww = w * (0.5 + 0.5 * Math.sin(t * Math.PI));
          L.push([cx + nx * ww, cy2 + ny * ww]);
          R2.push([cx - nx * ww, cy2 - ny * ww]);
        }
        return [...L, ...R2.reverse()];
      };
      const bands: Array<[number, Col, number]> = [[0, C.cyan, 0], [(Math.PI * 2) / 3, C.violet, 1], [(Math.PI * 4) / 3, C.sakura, 2]];
      for (const [ry, bc, bi] of bands) {
        k.group({ r: [0, ry + 0.4, 0] }, () => {
          const pts = band(0.2 + bi * 0.03, 0.48, 0.72 + bi * 0.06, 1.72 - bi * 0.08, 0.1);
          k.add(extrude(pts, 0.07, 0.02), bc, { p: [0, 0, 0] }, { top: C.white, glow: true });
        });
      }
      // 光带周围的小光点
      spark(k, [0.36, 1.2, 0.44], 0.042, C.cyan);
      spark(k, [-0.5, 1.56, 0.2], 0.036, C.lavender);
      spark(k, [0.12, 1.92, -0.46], 0.04, C.sakuraLight);
      // 冰台旁雪堆
      sp(k, 0.16, C.snow, { p: [-0.62, 0.075, -0.5], s: [1.3, 0.4, 1.1] }, { top: C.white, ao: 0.1 }, 8, 6);
      sp(k, 0.14, C.snow, { p: [0.58, 0.07, -0.56], s: [1.3, 0.4, 1.1] }, { top: C.white, ao: 0.1 }, 8, 6);
    },
  },

  // ------------------------------------------------------------ 8 彩虹拱门
  {
    id: 'rare_rainbow_arch', name: '彩虹拱门', cat: 'rare', size: [3, 2], rarity: 4, source: 'achievement',
    desc: '从红走到紫，一步一种好心情。',
    build: (k) => {
      // 七色半圆管（由外到内：红橙黄绿青蓝紫）
      const cols: Col[] = [C.red, C.orange, C.yellow, C.leaf, C.cyan, C.blue, C.purple];
      const AY = 0.3;
      for (let i = 0; i < 7; i++) {
        const R = 1.22 - i * 0.132;
        k.add(tor(R, 0.074, 6, 12, Math.PI), cols[i], { p: [0, AY, 0] }, { top: shade(cols[i] as number, 0.22), ao: 0.12 });
      }
      // 两端云朵（4 球拼成，包住拱脚）
      for (const sx of [-1, 1]) {
        const x = sx;
        sp(k, 0.27, C.white, { p: [x * 0.82, 0.23, 0], s: [1.32, 0.82, 1.05] }, { top: C.snow, ao: 0.15 }, 10, 8);
        sp(k, 0.21, C.white, { p: [x * 0.46, 0.19, 0.02], s: [1.25, 0.88, 1.0] }, { top: C.snow, ao: 0.15 }, 8, 6);
        sp(k, 0.2, C.white, { p: [x * 1.16, 0.18, -0.02], s: [1.15, 0.86, 1.0] }, { top: C.snow, ao: 0.15 }, 8, 6);
        sp(k, 0.17, C.white, { p: [x * 0.86, 0.34, 0.06], s: [1.2, 0.75, 0.95] }, { top: C.white }, 8, 6);
        // 云上的小星
        spark(k, [x * 0.62, 0.44, 0.2], 0.05, C.lemon);
        spark(k, [x * 1.06, 0.36, 0.16], 0.038, C.lemon);
      }
      // 拱顶大金星（金 + glow）
      star(k, [0, 1.86, 0], 0.2, 0.13);
      // 拱内侧挂的小星灯
      spark(k, [-0.44, 1.28, 0.1], 0.04, C.lemon);
      spark(k, [0.44, 1.28, 0.1], 0.04, C.lemon);
      spark(k, [0, 1.06, 0.1], 0.045, C.sakuraLight);
      // 地面草
      grass(k, [-1.24, 0, 0.42], 3, 0.12);
      grass(k, [1.26, 0, 0.38], 3, 0.12);
      grass(k, [0.5, 0, -0.42], 2, 0.1);
      grass(k, [-0.56, 0, -0.4], 2, 0.1);
    },
  },

  // ------------------------------------------------------------ 9 星光喷泉
  {
    id: 'rare_star_fountain', name: '星光喷泉', cat: 'rare', size: [3, 3], rarity: 4, source: 'achievement',
    desc: '水花里盛着星光，在这里许愿很灵验。',
    build: (k) => {
      // 大水池：池体 + 池沿 + 水面
      cy(k, 1.2, 1.28, 0.3, C.stone, { p: [0, 0.15, 0] }, { top: C.stoneLight, ao: 0.28, jit: 0.04 }, 18);
      cy(k, 1.26, 1.26, 0.1, C.stoneLight, { p: [0, 0.31, 0] }, { top: C.white, ao: 0.1 }, 18);
      cy(k, 1.14, 1.14, 0.05, C.water, { p: [0, 0.3, 0] }, { top: C.cyan }, 16);
      // 中柱 + 中盆 + 水面
      cy(k, 0.16, 0.24, 0.56, C.stoneLight, { p: [0, 0.3, 0], b: true }, { top: C.white, ao: 0.2 }, 12);
      cy(k, 0.58, 0.46, 0.13, C.stoneLight, { p: [0, 0.9, 0] }, { top: C.white, ao: 0.15 }, 14);
      cy(k, 0.46, 0.46, 0.035, C.water, { p: [0, 0.955, 0] }, { top: C.cyan }, 12);
      // 上柱 + 上盆 + 水面
      cy(k, 0.085, 0.13, 0.32, C.stone, { p: [0, 0.96, 0], b: true }, { top: C.stoneLight }, 8);
      cy(k, 0.3, 0.24, 0.11, C.stoneLight, { p: [0, 1.34, 0] }, { top: C.white, ao: 0.12 }, 12);
      cy(k, 0.23, 0.23, 0.03, C.water, { p: [0, 1.39, 0] }, { top: C.cyan }, 10);
      // 中央大金星（gold 渐变 + glow，正面中心一颗光珠）
      star(k, [0, 1.78, 0], 0.42, 0.19);
      sp(k, 0.09, C.lemon, { p: [0, 1.78, 0.11] }, { top: C.white, glow: true }, 8, 6);
      // 两层水弧（上盆→中盆、中盆→大池，各 4 条）
      for (let i = 0; i < 4; i++) {
        k.group({ r: [0, i * (Math.PI / 2) + 0.4, 0] }, () => {
          k.add(tube([[0.26, 1.36, 0], [0.4, 1.36, 0], [0.5, 1.16, 0], [0.52, 0.96, 0]], 0.028, 6, 4), C.water, {}, { top: C.iceLight });
          k.add(tube([[0.52, 0.96, 0], [0.74, 0.96, 0], [0.92, 0.72, 0], [1.0, 0.34, 0]], 0.03, 6, 4), C.water, {}, { top: C.iceLight });
        });
      }
      // 四角星灯柱（池沿对角）
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const x = sx * 0.88, z = sz * 0.88;
        cy(k, 0.06, 0.075, 0.34, C.stoneLight, { p: [x, 0.34, z], b: true }, { top: C.white, ao: 0.2 }, 8);
        sp(k, 0.088, C.gold, { p: [x, 0.75, z] }, { top: C.lemon, glow: true }, 8, 6);
      }
      // 池面星点光
      for (const [px, pz, pr] of [[0.66, 0.42, 0.05], [-0.6, 0.5, 0.045], [0.24, -0.76, 0.048], [-0.62, -0.5, 0.04], [0.8, -0.3, 0.036]] as Array<[number, number, number]>) {
        sp(k, pr, C.lemon, { p: [px, 0.345, pz], s: [1, 0.6, 1] }, { glow: true, top: C.white }, 6, 4);
      }
      // 池边莲花 + 小荷叶
      for (const [lx, lz, lc] of [[-0.98, 0.44, C.pink], [0.98, -0.42, C.sakura]] as Array<[number, number, Col]>) {
        cy(k, 0.13, 0.13, 0.025, C.leaf, { p: [lx, 0.36, lz] }, { top: C.leafLight }, 8);
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5;
          sp(k, 0.05, lc, { p: [lx + Math.cos(a) * 0.055, 0.4, lz + Math.sin(a) * 0.055], s: [1, 0.7, 1] }, { top: C.white }, 6, 4);
        }
        sp(k, 0.035, C.yellow, { p: [lx, 0.42, lz] }, { top: C.lemon }, 6, 4);
      }
      // 正前方台阶石 + 草
      bx(k, 0.56, 0.1, 0.2, C.stoneLight, { p: [0, 0.05, 1.38] }, { top: C.white, ao: 0.2 }, 0.035);
      grass(k, [-1.18, 0, 1.02], 3, 0.12);
      grass(k, [1.16, 0, 1.04], 3, 0.12);
      grass(k, [-1.28, 0, -0.5], 2, 0.1);
    },
  },

  // ------------------------------------------------------------ 10 热气球
  {
    id: 'rare_hotair', name: '热气球', cat: 'rare', size: [2, 2], rarity: 4, source: 'event',
    desc: '系在岛边的彩色气球，黄昏时最好看。',
    build: (k) => {
      const CY = 1.78;
      // 8 瓣红白相间的气囊 + 白色中心球
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        sp(k, 0.4, i % 2 ? C.cloth : C.red, { p: [Math.cos(a) * 0.34, CY, Math.sin(a) * 0.34], s: [0.64, 1.62, 0.64] }, { top: i % 2 ? C.white : C.coral, ao: 0.12 }, 8, 6);
      }
      sp(k, 0.46, C.cloth, { p: [0, CY, 0], s: [0.94, 1.4, 0.94] }, { top: C.white, ao: 0.1 }, 8, 6);
      // 气囊顶部收口 + 底部收口
      sp(k, 0.18, C.red, { p: [0, CY + 0.62, 0], s: [1, 0.55, 1] }, { top: C.coral }, 8, 6);
      cy(k, 0.34, 0.22, 0.16, C.red, { p: [0, CY - 0.72, 0] }, { top: C.coral, ao: 0.12 }, 10);
      // 金色腰带
      cy(k, 0.6, 0.6, 0.055, C.gold, { p: [0, CY - 0.04, 0] }, { top: C.lemon }, 16);
      // 吊绳 ×4
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        cy(k, 0.012, 0.012, 0.24, C.cream, { p: [sx * 0.2, 1.03, sz * 0.2], r: [sz * 0.22, 0, -sx * 0.22] }, {}, 4);
      }
      // 吊篮（底部离地 0.6）：篮底 + 篮身 + 编织带 + 篮沿
      cy(k, 0.185, 0.185, 0.035, C.woodDark, { p: [0, 0.6, 0] }, {}, 10);
      cy(k, 0.225, 0.185, 0.3, C.woodLight, { p: [0, 0.77, 0] }, { top: C.woodPale, ao: 0.2 }, 10);
      cy(k, 0.222, 0.204, 0.03, C.woodDark, { p: [0, 0.72, 0] }, {}, 10);
      cy(k, 0.248, 0.248, 0.06, C.wood, { p: [0, 0.94, 0] }, { top: C.woodLight }, 10);
      // 篮里的沙袋 + 小花束
      sp(k, 0.075, C.sandDark, { p: [0.1, 0.97, 0.04], s: [1, 0.85, 1] }, { top: C.sand, ao: 0.15 }, 8, 6);
      sp(k, 0.065, C.furTan, { p: [-0.11, 0.96, -0.03], s: [1, 0.85, 1] }, { top: C.sand, ao: 0.15 }, 6, 4);
      bloom(k, [-0.02, 0.9, 0.1], C.pink, C.sakuraLight, 0.12, 0.045);
      bloom(k, [0.05, 0.9, 0.08], C.yellow, C.lemon, 0.1, 0.042);
      // 篮边小彩旗
      cy(k, 0.01, 0.01, 0.26, C.wood, { p: [0.23, 0.95, 0], b: true }, {}, 4);
      k.add(extrude([[0, 0], [0.15, 0.05], [0, 0.1]], 0.026, 0.01), C.coral, { p: [0.23, 1.1, 0] }, { top: C.orange });
      // 篮边挂的小灯笼（glow）+ 吊杆
      cy(k, 0.008, 0.008, 0.1, C.iron, { p: [-0.19, 1.0, 0.16], r: [0.55, 0, 0] }, {}, 4);
      sp(k, 0.05, C.lantern, { p: [-0.19, 0.93, 0.21] }, { top: C.lemon, glow: true }, 8, 6);
      // 地上的草与小石头（提示它悬在空中）
      grass(k, [-0.5, 0, 0.46], 3, 0.12);
      grass(k, [0.52, 0, 0.4], 3, 0.11);
      sp(k, 0.06, C.stone, { p: [0.36, 0.035, 0.48], s: [1.2, 0.6, 1] }, { top: C.stoneLight }, 6, 4);
    },
  },
];
