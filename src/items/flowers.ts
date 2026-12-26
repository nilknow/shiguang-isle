// 花卉（1×1）。全部为程序化拼装：下方先放本文件用的小工具（低面数花瓣、朝向、土丘、茎、叶、草），再逐件建模。
import type { ItemDef } from './types';
import { sph, cyl, tor, lathe, tube, lump, type Kit, type V3, type Col, type Xf } from '../gfx/geo';
import { C, shade } from '../gfx/palette';

// ---------------------------------------------------------------- 本地小工具
// 花瓣/叶片：从原点沿 +Z 伸出。tip>0 时向叶尖收窄成尖瓣；bend 让叶尖上翘（正）或下垂（负）
const pet = (len: number, wid: number, thick = 0.018, ws = 6, hs = 4, o: { tip?: number; bend?: number } = {}) => {
  const g = sph(1, ws, hs);
  g.scale(wid / 2, thick, len / 2);
  g.translate(0, 0, len / 2);
  const tip = o.tip ?? 0, bend = o.bend ?? 0;
  if (tip || bend) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, Math.min(1, p.getZ(i) / len));
      if (tip) p.setX(i, p.getX(i) * (1 - tip * t * Math.sqrt(t)));
      if (bend) p.setY(i, p.getY(i) + bend * len * t * t);
    }
    p.needsUpdate = true;
  }
  return g;
};

// 把“朝 +Y 生长/开放”的部件转到法线方向 n
const faceOf = (p: V3, n: V3): Xf => {
  const l = Math.hypot(n[0], n[1], n[2]);
  const x = n[0] / l, y = Math.max(-1, Math.min(1, n[1] / l)), z = n[2] / l;
  return { p, r: [Math.acos(y), Math.atan2(x, z), 0] };
};

// 地面土丘/雪堆/苔丘（底部贴 y=0）
const mound = (k: Kit, r: number, detail: number, color: Col, top: Col, ao = 0.22, sy = 0.2, seed = 5, x = 0, z = 0) =>
  k.add(lump(r, seed, 0.18, 2.2, detail), color, { p: [x, 0, z], s: [1, sy, 1], b: true }, { top, ao });

// 一根细茎（开口圆台，上细下粗，顶端藏在花头里）
const stalk = (k: Kit, x: number, z: number, h: number, r: number, color: Col, top?: Col, seg = 6) =>
  k.add(cyl(r * 0.72, r, h, seg, true), color, { p: [x, 0, z], b: true }, { top: top ?? color });

// 弯曲的茎/藤（无盖细管）
const vine = (k: Kit, pts: V3[], r: number, color: Col, top?: Col, tubular = 6, radial = 4) =>
  k.add(tube(pts, r, tubular, radial), color, {}, { top: top ?? color });

// 叶片：从 p 出发，朝 yaw 方向、向上抬 pitch
const lf = (k: Kit, p: V3, yaw: number, pitch: number, len: number, wid: number, color: Col, top: Col, ws = 6, hs = 4, o: { tip?: number; bend?: number } = {}) =>
  k.add(pet(len, wid, 0.016, ws, hs, o), color, { p, r: [-pitch, yaw, 0] }, { top });

// 一簇草叶
const tuft = (k: Kit, p: V3, n: number, h: number, color: Col = C.grassDark, top: Col = C.grassLight, rad = 0.025) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + k.rnd() * 0.9, hh = h * (0.75 + k.rnd() * 0.5);
    k.add(pet(hh, 0.032, 0.012, 5, 3, { tip: 0.45, bend: 0.22 }), color, { p: [p[0] + Math.cos(a) * rad, p[1], p[2] + Math.sin(a) * rad], r: [-1.1 - k.rnd() * 0.3, a, 0] }, { top });
  }
};

// 一层层放射花瓣（用于牡丹、大丽花、菊花、彩虹花等层叠花冠）
type Ring = { n: number; len: number; wid: number; tilt: number; y: number; col: Col; top: Col; ws?: number; hs?: number; tip?: number; bend?: number; a0?: number; thick?: number };
const ringsOnY = (k: Kit, rings: Ring[]) => {
  for (const r of rings) {
    k.radial(r.n, (_i, a) => k.add(pet(r.len, r.wid, r.thick ?? 0.02, r.ws ?? 6, r.hs ?? 4, { tip: r.tip, bend: r.bend }), r.col, { p: [0, r.y, 0], r: [-r.tilt, a + (r.a0 ?? 0), 0] }, { top: r.top }));
  }
};
const layered = (k: Kit, p: V3, n: V3, s: number, rings: Ring[], core: { r: number; ws: number; hs: number; col: Col; top: Col; y: number }) => {
  k.group({ ...faceOf(p, n), s }, () => {
    ringsOnY(k, rings);
    k.add(sph(core.r, core.ws, core.hs), core.col, { p: [0, core.y, 0], s: [1, 0.72, 1] }, { top: core.top, ao: 0.1 });
  });
};

export const flowers: ItemDef[] = [
  {
    id: 'flower_tulip', name: '红郁金香', cat: 'flower', size: [1, 1], price: { coin: 30 }, rarity: 1, level: 1,
    desc: '清晨的第一抹红，含着露水。',
    build: (k) => {
      mound(k, 0.25, 2, C.soil, C.soilDark, 0.22, 0.2, 3);
      const spots: Array<[number, number, number]> = [[0.02, 0.02, 0.36], [-0.17, 0.1, 0.27], [0.16, -0.1, 0.31]];
      for (const [x, z, h] of spots) {
        k.group({ p: [x, 0, z], r: [0, k.rnd() * 6.28, 0] }, () => {
          k.add(cyl(0.016, 0.022, h, 6, true), C.leaf, { b: true }, { top: C.leafLight });
          // 花苞主体：椭圆杯 + 三片包裹花瓣
          k.add(sph(1, 8, 6), C.red, { p: [0, h + 0.07, 0], s: [0.068, 0.1, 0.068] }, { top: C.coral, ao: 0.16 });
          k.radial(3, (_i, a) => k.add(pet(0.135, 0.095, 0.02, 6, 4, { tip: 0.22 }), C.red, { p: [0, h + 0.02, 0], r: [-1.32, a, 0] }, { top: C.coral }));
        });
      }
      for (let i = 0; i < 5; i++) lf(k, [0, 0.02, 0], i * 1.3 + 0.4, 1.0 + k.rnd() * 0.2, 0.3 + k.rnd() * 0.08, 0.075, C.leafDark, C.leaf, 6, 4, { tip: 0.3, bend: 0.15 });
      tuft(k, [0.2, 0, 0.16], 3, 0.13);
    },
  },
  {
    id: 'flower_daisy', name: '小雏菊', cat: 'flower', size: [1, 1], price: { coin: 25 }, rarity: 1, level: 1,
    desc: '一丛白白的小太阳，风一吹就点头。',
    build: (k) => {
      const spots: Array<[number, number, number]> = [[0, 0, 0.3], [0.18, 0.12, 0.22], [-0.16, 0.1, 0.25], [-0.05, -0.18, 0.2], [0.14, -0.14, 0.27]];
      for (const [x, z, h] of spots) {
        k.group({ p: [x, 0, z] }, () => {
          const lean = (k.rnd() - 0.5) * 0.07;
          k.add(cyl(0.012, 0.017, h, 6, true), C.leaf, { r: [0, 0, -lean / h], b: true }, { top: C.leafLight });
          k.group({ p: [lean, h, 0.005], r: [0.28, k.rnd() * 1.5, 0] }, () => {
            k.radial(9, (_i, a) => k.add(pet(0.105, 0.05, 0.017, 5, 4, { tip: 0.15 }), C.white, { p: [0, 0.006, 0], r: [-0.16, a, 0] }, { top: C.cream }));
            k.add(sph(0.042, 7, 4), C.yellow, { p: [0, 0.02, 0] }, { top: C.lemon });
          });
        });
      }
      for (let i = 0; i < 6; i++) lf(k, [0, 0.01, 0], i * 1.05, 0.35, 0.16, 0.07, C.leaf, C.leafLight, 5, 4, { tip: 0.2 });
      tuft(k, [0, 0, 0], 4, 0.13, C.grassDark, C.grassLight, 0.06);
    },
  },
  {
    id: 'flower_lavender', name: '薰衣草', cat: 'flower', size: [1, 1], price: { coin: 40 }, rarity: 1, level: 2,
    desc: '把紫色的香气种在院子里。',
    build: (k) => {
      mound(k, 0.21, 1, C.soil, C.soilDark, 0.22, 0.16, 9);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.283, rr = i === 0 ? 0 : 0.15;
        const h = 0.34 + k.rnd() * 0.12;
        // 每根花穗略朝外倾（+Y 朝外倾，yaw = 方位角）
        k.group({ p: [Math.cos(a) * rr, 0, Math.sin(a) * rr], r: [0.13, Math.PI / 2 - a, 0] }, () => {
          k.add(cyl(0.009, 0.014, h, 5, true), C.moss, { b: true }, { top: C.olive });
          for (let j = 0; j < 6; j++) {
            const y = h * (0.58 + j * 0.088), r = 0.037 - j * 0.0036;
            k.add(sph(r, 6, 4), j % 2 ? C.purple : C.violet, { p: [j % 2 ? 0.011 : -0.011, y, 0] }, { top: C.lavender });
          }
          k.add(sph(0.02, 5, 3), C.lavender, { p: [0, h + 0.022, 0] }, { top: C.sakuraLight });
        });
      }
      for (let i = 0; i < 6; i++) lf(k, [0, 0.01, 0], i * 1.05 + 0.3, 0.9, 0.2, 0.055, C.moss, C.olive, 5, 3, { tip: 0.35 });
    },
  },
  {
    id: 'flower_sunflower', name: '向日葵', cat: 'flower', size: [1, 1], price: { coin: 35 }, rarity: 1, level: 1,
    desc: '个子高高的，整天追着太阳跑。',
    build: (k) => {
      mound(k, 0.26, 2, C.soil, C.soilDark, 0.22, 0.2, 11);
      // 微弯的主茎
      k.add(tube([[0, 0, 0], [0.025, 0.3, 0.0], [0.0, 0.52, 0.02], [-0.01, 0.61, 0.03]], 0.027, 8, 5), C.leafDark, {}, { top: C.leaf });
      // 茎生三片大叶
      lf(k, [0.02, 0.19, 0.0], 0.5, 0.14, 0.3, 0.2, C.leaf, C.leafLight, 8, 5, { tip: 0.25, bend: 0.08 });
      lf(k, [0.02, 0.28, 0.0], Math.PI + 0.45, 0.25, 0.26, 0.18, C.leaf, C.leafLight, 7, 4, { tip: 0.25, bend: 0.08 });
      lf(k, [0.0, 0.38, 0.01], -1.1, 0.36, 0.22, 0.15, C.leaf, C.leafLight, 7, 4, { tip: 0.25, bend: 0.08 });
      // 大花盘：朝前上方，略偏向镜头一侧
      k.group({ p: [-0.01, 0.615, 0.02], r: [1.02, 0.3, 0] }, () => {
        k.add(sph(0.125, 10, 6), C.leafDark, { p: [0, -0.034, 0], s: [1, 0.5, 1] }, { top: C.leaf });
        k.radial(14, (_i, a) => k.add(pet(0.215, 0.08, 0.014, 6, 4, { tip: 0.12 }), C.yellow, { p: [0, -0.012, 0], r: [-0.03, a, 0] }, { top: C.lemon }));
        k.radial(10, (_i, a) => k.add(pet(0.165, 0.075, 0.014, 5, 4, { tip: 0.12 }), C.yellow, { p: [0, 0.0, 0], r: [-0.16, a + 0.31, 0] }, { top: C.lemon }));
        // 深棕大花盘 + 中间一圈花粉 + 葵花籽
        k.add(sph(0.126, 12, 8), C.trunkDark, { p: [0, 0.012, 0], s: [1, 0.42, 1] }, { top: shade(C.trunkDark, 0.24), ao: 0.2 });
        k.add(sph(0.082, 10, 5), C.autumnBrown, { p: [0, 0.062, 0], s: [1, 0.28, 1] }, { top: C.autumnGold });
        k.radial(10, (_i, a) => k.add(sph(0.016, 4, 3), shade(C.trunkDark, -0.25), { p: [Math.cos(a) * 0.103, 0.058, Math.sin(a) * 0.103] }, {}));
      });
      tuft(k, [0.21, 0, 0.16], 4, 0.14);
    },
  },
  {
    id: 'flower_poppy', name: '虞美人', cat: 'flower', size: [1, 1], price: { coin: 30 }, rarity: 1, level: 1,
    desc: '薄薄的红裙摆，风一吹就起舞。',
    build: (k) => {
      mound(k, 0.24, 2, C.soil, C.soilDark, 0.22, 0.2, 13);
      const budAt = (p: V3, yaw: number, col: Col) => {
        const dir: V3 = [0.54 * Math.sin(yaw), 0.84, 0.54 * Math.cos(yaw)];
        k.add(pet(0.11, 0.072, 0.034, 6, 4, { tip: 0.3 }), C.leaf, { p, r: [-1.0, yaw, 0] }, { top: C.leafLight });
        k.add(sph(0.03, 6, 4), col, { p: [p[0] + dir[0] * 0.1, p[1] + dir[1] * 0.1, p[2] + dir[2] * 0.1], s: [1, 1.25, 1] }, { top: C.coral });
      };
      // 三根纤细的弯茎，各顶一朵四瓣薄花
      vine(k, [[0, 0, 0], [0.02, 0.26, 0.0], [0.03, 0.44, 0.01], [0.0, 0.54, 0.0]], 0.012, C.leaf, C.leafLight, 6, 4);
      k.group({ ...faceOf([0.0, 0.55, 0.0], [0.25, 0.9, 0.35]), s: 1.05 }, () => {
        k.radial(4, (i, a) => k.add(pet(0.19, 0.185, 0.014, 8, 5, { bend: 0.28 }), C.red, { p: [0, 0.004, 0], r: [-0.62, a + (i % 2) * 0.16, 0] }, { top: C.coral }));
        k.add(sph(0.036, 6, 4), C.leafDeep, { p: [0, 0.03, 0], s: [1, 0.9, 1] }, { top: C.leaf });
        k.add(tor(0.047, 0.014, 4, 7), shade(C.violet, -0.45), { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0] }, {});
      });
      vine(k, [[-0.02, 0, 0.03], [-0.09, 0.2, 0.05], [-0.15, 0.32, 0.07], [-0.175, 0.39, 0.08]], 0.011, C.leaf, C.leafLight, 6, 4);
      k.group({ ...faceOf([-0.18, 0.4, 0.08], [-0.45, 0.82, 0.36]), s: 0.92 }, () => {
        k.radial(4, (i, a) => k.add(pet(0.19, 0.185, 0.014, 8, 5, { bend: 0.28 }), C.orange, { p: [0, 0.004, 0], r: [-0.62, a + (i % 2) * 0.16, 0] }, { top: C.yellow }));
        k.add(sph(0.036, 6, 4), C.leafDeep, { p: [0, 0.03, 0], s: [1, 0.9, 1] }, { top: C.leaf });
        k.add(tor(0.047, 0.014, 4, 7), shade(C.violet, -0.45), { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0] }, {});
      });
      vine(k, [[0.03, 0, 0.02], [0.1, 0.18, 0.04], [0.16, 0.27, 0.05], [0.175, 0.33, 0.06]], 0.011, C.leaf, C.leafLight, 6, 4);
      k.group({ ...faceOf([0.18, 0.34, 0.06], [0.5, 0.8, 0.35]), s: 0.9 }, () => {
        k.radial(4, (i, a) => k.add(pet(0.19, 0.185, 0.014, 8, 5, { bend: 0.28 }), C.rose, { p: [0, 0.004, 0], r: [-0.62, a + (i % 2) * 0.16, 0] }, { top: C.sakura }));
        k.add(sph(0.036, 6, 4), C.leafDeep, { p: [0, 0.03, 0], s: [1, 0.9, 1] }, { top: C.leaf });
        k.add(tor(0.047, 0.014, 4, 7), shade(C.violet, -0.45), { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0] }, {});
      });
      // 两枚待放的小花苞
      vine(k, [[0.02, 0, -0.03], [0.06, 0.24, -0.04], [0.1, 0.4, -0.07], [0.12, 0.45, -0.08]], 0.01, C.leaf, C.leafLight, 6, 4);
      budAt([0.12, 0.45, -0.08], 0.5, C.red);
      vine(k, [[-0.03, 0, -0.02], [-0.05, 0.18, -0.04], [-0.07, 0.28, -0.07]], 0.01, C.leaf, C.leafLight, 6, 4);
      budAt([-0.07, 0.28, -0.07], -0.5, C.orange);
      // 基生羽状叶
      for (let i = 0; i < 5; i++) lf(k, [0, 0.015, 0], i * 1.26 + 0.35, 0.3 + k.rnd() * 0.2, 0.22, 0.075, C.leaf, C.leafLight, 6, 4, { tip: 0.45, bend: 0.15 });
      tuft(k, [0.19, 0, 0.14], 3, 0.11);
    },
  },
  {
    id: 'flower_marigold', name: '万寿菊', cat: 'flower', size: [1, 1], price: { coin: 30 }, rarity: 1, level: 1,
    desc: '橙灿灿的小绒球，秋天的小太阳。',
    build: (k) => {
      mound(k, 0.24, 2, C.soil, C.soilDark, 0.22, 0.2, 17);
      const pom = (p: V3, n: V3, rings: number[], r: number, col: Col, top: Col) => {
        k.group({ ...faceOf(p, n) }, () => {
          const tilts = [0.64, 1.02, 1.32, 1.52], lens = [1.95, 1.68, 1.36, 1.1], widf = [0.95, 0.92, 0.86, 0.8];
          rings.forEach((cnt, ri) => {
            const L = r * lens[ri];
            k.radial(cnt, (_i, a) => k.add(pet(L, L * widf[ri], 0.022, 5, ri === 0 ? 4 : 3, { bend: 0.16 }), col, { p: [0, 0.008 + ri * 0.012, 0], r: [-tilts[ri], a + ri * 0.34, 0] }, { top }));
          });
          k.add(sph(r * 0.72, 8, 5), col, { p: [0, r * 0.44, 0], s: [1, 0.86, 1] }, { top });
        });
      };
      // 三朵绒球花：一大两小
      stalk(k, 0.02, 0.02, 0.41, 0.02, C.leafDark, C.leaf, 6);
      pom([0.02, 0.42, 0.02], [0.15, 0.95, 0.28], [9, 8, 6], 0.068, C.orange, C.yellow);
      stalk(k, -0.155, 0.08, 0.29, 0.016, C.leafDark, C.leaf, 6);
      pom([-0.16, 0.3, 0.08], [-0.42, 0.85, 0.32], [7, 6, 4], 0.052, C.autumn, C.autumnLight);
      stalk(k, 0.175, 0.02, 0.255, 0.016, C.leafDark, C.leaf, 6);
      pom([0.18, 0.265, 0.02], [0.45, 0.82, 0.34], [6, 5, 4], 0.046, C.orange, C.yellow);
      // 后侧一枚小花苞
      k.add(sph(0.034, 6, 4), C.orange, { p: [-0.06, 0.36, -0.13], s: [1, 1.1, 1] }, { top: C.yellow });
      for (let i = 0; i < 5; i++) lf(k, [0, 0.015, 0], i * 1.26 + 0.3, 0.35 + k.rnd() * 0.2, 0.18, 0.075, C.leaf, C.leafLight, 6, 4, { tip: 0.45, bend: 0.1 });
      tuft(k, [0.2, 0, 0.15], 2, 0.11);
    },
  },
  {
    id: 'flower_rose', name: '玫瑰丛', cat: 'flower', size: [1, 1], price: { coin: 50 }, rarity: 1, level: 2,
    desc: '带点小刺，也藏着一整丛浪漫。',
    build: (k) => {
      // 灌木团：中间大团 + 左右后几团
      k.add(lump(0.27, 21, 0.17, 2.4, 2), C.leafDark, { s: [1.1, 0.92, 1.05], b: true }, { top: C.leaf, ao: 0.3, jit: 0.04 });
      k.add(lump(0.175, 22, 0.17, 2.5, 1), C.leafDark, { p: [-0.19, 0, 0.05], s: [1, 0.9, 1], b: true }, { top: C.leaf, ao: 0.28, jit: 0.04 });
      k.add(lump(0.175, 23, 0.17, 2.5, 1), C.leafDark, { p: [0.19, 0, -0.04], s: [1, 0.9, 1], b: true }, { top: C.leaf, ao: 0.28, jit: 0.04 });
      k.add(lump(0.17, 24, 0.17, 2.4, 1), C.leaf, { p: [0.02, 0.41, 0.02], s: [1, 0.82, 1] }, { top: C.leafLight, jit: 0.04 });
      // 叶簇
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.5, yy = 0.2 + (i % 2) * 0.12;
        lf(k, [Math.sin(a) * 0.21, yy, Math.cos(a) * 0.21], a + 0.35, 0.45, 0.12, 0.065, C.leaf, C.leafLight, 5, 3, { tip: 0.25 });
        lf(k, [Math.sin(a) * 0.21, yy, Math.cos(a) * 0.21], a - 0.35, 0.5, 0.11, 0.06, C.leaf, C.leafLight, 5, 3, { tip: 0.25 });
      }
      const rose = (p: V3, n: V3, s: number) => {
        k.group({ ...faceOf(p, n), s }, () => {
          k.add(sph(0.048, 6, 4), shade(C.red, -0.3), { p: [0, 0.032, 0], s: [1, 1.2, 1] }, { top: C.red });
          k.radial(3, (_i, a) => k.add(pet(0.09, 0.088, 0.02, 5, 4, { bend: 0.3 }), C.red, { p: [0, 0.012, 0], r: [-1.15, a, 0] }, { top: C.coral }));
          k.radial(5, (_i, a) => k.add(pet(0.125, 0.115, 0.02, 6, 4, { bend: 0.24 }), C.red, { p: [0, 0.0, 0], r: [-0.64, a + 0.32, 0] }, { top: C.coral }));
        });
      };
      // 四朵红玫瑰朝不同方向绽放
      rose([0.04, 0.51, 0.05], [0.1, 0.92, 0.38], 1.12);
      rose([-0.2, 0.35, 0.16], [-0.55, 0.55, 0.63], 1.0);
      rose([0.235, 0.32, 0.11], [0.62, 0.55, 0.56], 1.0);
      rose([-0.08, 0.44, -0.19], [-0.2, 0.72, -0.66], 0.92);
      // 枝头一枚小花苞
      vine(k, [[0.1, 0.38, 0.14], [0.13, 0.46, 0.18], [0.15, 0.5, 0.2]], 0.011, C.leaf, C.leafLight, 5, 4);
      k.add(sph(0.05, 6, 4), C.red, { p: [0.16, 0.53, 0.2], s: [1, 1.25, 1] }, { top: C.coral });
      k.radial(2, (_i, a) => k.add(pet(0.085, 0.075, 0.02, 5, 3, { bend: 0.25 }), C.red, { p: [0.16, 0.492, 0.2], r: [-1.1, a + 0.4, 0] }, { top: C.coral }));
      tuft(k, [0.24, 0, 0.18], 2, 0.1);
    },
  },
  {
    id: 'flower_bluebell', name: '风铃草', cat: 'flower', size: [1, 1], price: { coin: 40 }, rarity: 1, level: 3,
    desc: '风路过时，会听见一串轻轻的风铃声。',
    build: (k) => {
      mound(k, 0.23, 2, C.soil, C.soilDark, 0.22, 0.18, 27);
      // 垂铃：从挂点垂下的钟形花，铃口朝下略向外张（out 为张开的水平方向）
      const bell = (at: V3, r: number, h: number, out: [number, number], tilt: number, col: Col, topCol: Col) => {
        k.group({ p: at, r: [tilt, Math.atan2(-out[0], -out[1]), 0] }, () => {
          k.add(lathe([[r, 0], [r * 0.96, h * 0.16], [r * 0.68, h * 0.5], [r * 0.36, h * 0.82], [r * 0.16, h], [0, h]], 6), col, { p: [0, -h, 0] }, { top: topCol, ao: 0.18 });
          k.add(sph(r * 0.27, 5, 3), C.yellow, { p: [0, -h + r * 0.28, 0] }, {});
        });
      };
      // 主花茎：高高拱起再垂下
      vine(k, [[0, 0, 0], [0.02, 0.26, 0.0], [0.05, 0.44, 0.02], [0.13, 0.56, 0.05], [0.22, 0.56, 0.08], [0.285, 0.49, 0.1]], 0.013, C.leafDark, C.leaf, 10, 4);
      bell([0.13, 0.555, 0.05], 0.054, 0.115, [0.3, 0.12], 0.28, C.sky, C.blue);
      bell([0.2, 0.56, 0.072], 0.05, 0.108, [0.5, 0.25], 0.3, C.lavender, C.purple);
      bell([0.255, 0.53, 0.09], 0.046, 0.1, [0.6, 0.35], 0.3, C.sky, C.blue);
      bell([0.287, 0.487, 0.101], 0.04, 0.09, [0.5, 0.45], 0.3, C.lavender, C.violet);
      // 左侧第二根花茎
      vine(k, [[-0.01, 0, 0.01], [-0.06, 0.2, 0.03], [-0.13, 0.35, 0.06], [-0.215, 0.41, 0.1], [-0.265, 0.37, 0.125]], 0.012, C.leafDark, C.leaf, 8, 4);
      bell([-0.155, 0.365, 0.075], 0.05, 0.108, [-0.4, 0.2], 0.28, C.lavender, C.purple);
      bell([-0.22, 0.408, 0.103], 0.046, 0.1, [-0.6, 0.3], 0.3, C.sky, C.violet);
      bell([-0.268, 0.378, 0.127], 0.04, 0.09, [-0.5, 0.4], 0.3, C.lavender, C.violet);
      // 右后一根矮茎
      vine(k, [[0.01, 0, 0.0], [0.04, 0.15, 0.0], [0.1, 0.25, 0.0], [0.17, 0.285, 0.0]], 0.011, C.leafDark, C.leaf, 6, 4);
      bell([0.105, 0.255, 0.004], 0.044, 0.098, [0.5, 0.1], 0.26, C.sky, C.blue);
      k.add(sph(0.028, 5, 3), C.violet, { p: [0.18, 0.288, 0.004], s: [1, 1.3, 1] }, { top: C.lavender });
      // 基生带状叶
      for (let i = 0; i < 5; i++) lf(k, [0, 0.02, 0], i * 1.26 + 0.4, 0.95 + k.rnd() * 0.2, 0.24 + k.rnd() * 0.04, 0.06, C.leaf, C.leafLight, 6, 4, { tip: 0.35, bend: 0.35 });
      tuft(k, [0.18, 0, 0.16], 3, 0.11);
    },
  },
  {
    id: 'flower_hydrangea', name: '绣球花', cat: 'flower', size: [1, 1], price: { coin: 70 }, rarity: 2, level: 4,
    desc: '雨后的蓝紫色，把整个夏天抱成球。',
    build: (k) => {
      // 底部灌木团与大叶
      k.add(lump(0.25, 51, 0.16, 2.3, 2), C.leafDark, { s: [1.1, 0.72, 1.05], b: true }, { top: C.leaf, ao: 0.3, jit: 0.04 });
      k.add(lump(0.17, 52, 0.17, 2.5, 1), C.leafDark, { p: [-0.19, 0, 0.06], s: [1, 0.8, 1], b: true }, { top: C.leaf, ao: 0.28, jit: 0.04 });
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.45;
        lf(k, [Math.sin(a) * 0.1, 0.05, Math.cos(a) * 0.1], a, 0.35 + (i % 2) * 0.2, 0.22, 0.135, C.leafDark, C.leaf, 7, 4, { tip: 0.3, bend: 0.12 });
      }
      // 大花球：小花心球打底 + 表面一圈圈四瓣小花把球包满
      const c0: V3 = [0.0, 0.45, 0.02], R = 0.23;
      k.add(sph(R * 0.78, 8, 6), C.blue, { p: c0 }, { top: C.lavender, ao: 0.16 });
      const cols: Array<[Col, Col]> = [[C.blue, C.sky], [C.purple, C.lavender], [C.violet, C.lavender], [C.blue, C.iceLight], [C.pink, C.sakura], [C.purple, C.sky], [C.blue, C.lavender]];
      let idx = 0;
      const put = (th: number, az: number, s: number) => {
        const n: V3 = [Math.sin(th) * Math.sin(az), Math.cos(th), Math.sin(th) * Math.cos(az)];
        const d = R * 0.97, [c1, c2] = cols[idx % cols.length]; idx++;
        k.group({ ...faceOf([c0[0] + n[0] * d, c0[1] + n[1] * d, c0[2] + n[2] * d], n), s }, () => {
          k.radial(4, (_i, a) => k.add(pet(0.08, 0.076, 0.016, 5, 3, { tip: 0.12 }), c1, { p: [0, 0.004, 0], r: [-0.3, a + Math.PI / 4, 0] }, { top: c2 }));
          k.add(sph(0.021, 4, 3), C.cream, { p: [0, 0.017, 0] }, {});
        });
      };
      put(0.04, 0.4, 1.0);
      for (let i = 0; i < 5; i++) put(0.58, 0.45 + i * 1.2566, 1.0);
      for (let i = 0; i < 8; i++) put(1.2, 0.18 + i * 0.785, 0.98);
      tuft(k, [0.22, 0, 0.17], 2, 0.11);
    },
  },
  {
    id: 'flower_lily', name: '百合', cat: 'flower', size: [1, 1], price: { coin: 70 }, rarity: 2, level: 5,
    desc: '挺拔又端庄，路过都忍不住深吸一口气。',
    build: (k) => {
      mound(k, 0.24, 2, C.soil, C.soilDark, 0.22, 0.2, 33);
      // 喇叭花：花筒 + 6 片反卷的瓣尖 + 伸出花口的雄蕊
      const trumpet = (p: V3, n: V3, s: number) => {
        k.group({ ...faceOf(p, n), s }, () => {
          k.add(lathe([[0.014, 0], [0.024, 0.03], [0.042, 0.08], [0.068, 0.13], [0.09, 0.165]], 10), C.cream, {}, { top: C.sakura, ao: 0.12 });
          k.radial(6, (_i, a) => k.add(pet(0.12, 0.082, 0.014, 6, 4, { tip: 0.3, bend: -0.8 }), C.sakura, { p: [Math.sin(a) * 0.07, 0.152, Math.cos(a) * 0.07], r: [-0.15, a, 0] }, { top: C.white }));
          k.add(sph(0.026, 6, 4), C.yellow, { p: [0, 0.03, 0] }, { top: C.lemon });
          k.radial(5, (_i, a) => k.group({ p: [0, 0.02, 0], r: [0.55, a + 0.3, 0] }, () => {
            k.add(cyl(0.0035, 0.005, 0.2, 4, true), C.cream, { p: [0, 0.1, 0] }, {});
            k.add(sph(0.017, 5, 3), C.autumnBrown, { p: [0.006, 0.205, 0], s: [1, 0.8, 1.5] }, { top: C.autumnLight });
          }));
        });
      };
      // 主茎
      k.add(tube([[0, 0, 0], [0.018, 0.3, 0.0], [0.0, 0.585, 0.01]], 0.024, 8, 5), C.leafDark, {}, { top: C.leaf });
      // 茎上一圈圈窄叶
      for (let tier = 0; tier < 3; tier++) {
        const y = 0.13 + tier * 0.13;
        for (let i = 0; i < 4; i++) lf(k, [0.008, y, 0], tier * 0.9 + i * 1.571 + 0.3, 0.5 + k.rnd() * 0.2, 0.19, 0.052, C.leaf, C.leafLight, 5, 3, { tip: 0.35, bend: 0.15 });
      }
      trumpet([0.0, 0.585, 0.01], [0.28, 0.86, 0.42], 1.0);
      // 侧枝小喇叭花
      vine(k, [[0.01, 0.3, 0.0], [0.08, 0.38, 0.03], [0.15, 0.44, 0.06]], 0.015, C.leaf, C.leafLight, 6, 4);
      trumpet([0.155, 0.44, 0.06], [0.72, 0.58, 0.38], 0.84);
      // 一枚含苞待放的花苞
      vine(k, [[0.0, 0.37, 0.0], [-0.05, 0.45, 0.01], [-0.085, 0.49, 0.02]], 0.013, C.leaf, C.leafLight, 5, 4);
      k.add(pet(0.15, 0.065, 0.03, 6, 4, { tip: 0.4, bend: 0.1 }), C.leafLight, { p: [-0.085, 0.49, 0.02], r: [-0.95, -1.35, 0] }, { top: C.sakura });
      tuft(k, [0.2, 0, 0.16], 3, 0.11);
    },
  },
  {
    id: 'flower_peony', name: '牡丹', cat: 'flower', size: [1, 1], price: { coin: 90 }, rarity: 2, level: 6,
    desc: '层层叠叠的花瓣，像刚熨好的绸裙。',
    build: (k) => {
      k.add(lump(0.24, 61, 0.16, 2.3, 2), C.leafDark, { s: [1.14, 0.6, 1.06], b: true }, { top: C.leaf, ao: 0.3, jit: 0.04 });
      k.add(lump(0.16, 62, 0.17, 2.5, 1), C.leafDark, { p: [0.21, 0, 0.03], s: [1, 0.72, 1], b: true }, { top: C.leaf, ao: 0.28, jit: 0.04 });
      for (let i = 0; i < 4; i++) lf(k, [0, 0.03, 0], i * 1.57 + 0.5, 0.45, 0.22, 0.12, C.leafDark, C.leaf, 7, 4, { tip: 0.3, bend: 0.1 });
      // 主花：三层重瓣，越往里越紧
      layered(k, [0.02, 0.4, 0.05], [0.2, 0.9, 0.4], 1.0, [
        { n: 8, len: 0.21, wid: 0.185, tilt: 0.46, y: 0.0, col: C.rose, top: C.sakura, ws: 6, hs: 4, bend: 0.24, thick: 0.022 },
        { n: 8, len: 0.16, wid: 0.155, tilt: 0.9, y: 0.022, col: C.pink, top: C.sakura, ws: 6, hs: 4, bend: 0.24, thick: 0.022, a0: 0.39 },
        { n: 7, len: 0.115, wid: 0.115, tilt: 1.25, y: 0.045, col: C.sakuraLight, top: C.white, ws: 5, hs: 3, bend: 0.2, thick: 0.02, a0: 0.2 },
      ], { r: 0.052, ws: 8, hs: 5, col: C.yellow, top: C.lemon, y: 0.062 });
      // 侧花：小一号
      layered(k, [-0.215, 0.31, 0.13], [-0.5, 0.62, 0.6], 0.72, [
        { n: 6, len: 0.2, wid: 0.18, tilt: 0.52, y: 0.0, col: C.rose, top: C.sakura, ws: 6, hs: 4, bend: 0.24, thick: 0.022 },
        { n: 5, len: 0.155, wid: 0.15, tilt: 0.95, y: 0.022, col: C.pink, top: C.sakura, ws: 5, hs: 3, bend: 0.24, thick: 0.022, a0: 0.3 },
        { n: 3, len: 0.11, wid: 0.11, tilt: 1.25, y: 0.042, col: C.sakuraLight, top: C.white, ws: 5, hs: 3, bend: 0.2, thick: 0.02 },
      ], { r: 0.048, ws: 6, hs: 4, col: C.yellow, top: C.lemon, y: 0.05 });
      // 花茎与一枚圆鼓鼓的花苞
      stalk(k, -0.01, 0.03, 0.39, 0.02, C.leafDark, C.leaf, 6);
      stalk(k, -0.175, 0.12, 0.3, 0.016, C.leafDark, C.leaf, 6);
      stalk(k, 0.2, 0.08, 0.28, 0.014, C.leafDark, C.leaf, 6);
      k.add(sph(0.052, 6, 4), C.rose, { p: [0.2, 0.32, 0.09], s: [1, 1.18, 1] }, { top: C.pink });
      k.radial(3, (_i, a) => k.add(pet(0.095, 0.09, 0.02, 5, 3, { bend: 0.25 }), C.rose, { p: [0.2, 0.282, 0.09], r: [-1.15, a, 0] }, { top: C.sakura }));
      mound(k, 0.27, 1, C.soil, C.soilDark, 0.22, 0.14, 63);
      tuft(k, [0.23, 0, 0.15], 2, 0.11);
    },
  },
  {
    id: 'flower_dahlia', name: '大丽花', cat: 'flower', size: [1, 1], price: { coin: 85 }, rarity: 2, level: 6,
    desc: '花瓣一层压一层，开到秋天也不肯停。',
    build: (k) => {
      mound(k, 0.25, 1, C.soil, C.soilDark, 0.22, 0.16, 73);
      // 主花：四层尖瓣，由外向内收拢
      layered(k, [0.0, 0.525, 0.01], [0.16, 0.94, 0.3], 1.0, [
        { n: 12, len: 0.2, wid: 0.072, tilt: 0.62, y: 0.0, col: C.autumn, top: C.autumnLight, ws: 6, hs: 4, tip: 0.8, bend: 0.12, thick: 0.02 },
        { n: 10, len: 0.155, wid: 0.066, tilt: 0.98, y: 0.015, col: C.autumnLight, top: C.autumnGold, ws: 5, hs: 4, tip: 0.85, bend: 0.12, thick: 0.018, a0: 0.3 },
        { n: 8, len: 0.11, wid: 0.058, tilt: 1.28, y: 0.03, col: C.autumnGold, top: C.yellow, ws: 5, hs: 3, tip: 0.85, bend: 0.1, thick: 0.016, a0: 0.15 },
        { n: 5, len: 0.075, wid: 0.05, tilt: 1.5, y: 0.04, col: C.yellow, top: C.lemon, ws: 5, hs: 3, tip: 0.85, thick: 0.014 },
      ], { r: 0.036, ws: 7, hs: 4, col: C.autumnGold, top: C.yellow, y: 0.045 });
      // 侧花：小一号，朝向右侧
      layered(k, [0.17, 0.365, 0.055], [0.68, 0.62, 0.4], 0.66, [
        { n: 7, len: 0.2, wid: 0.072, tilt: 0.62, y: 0.0, col: C.autumn, top: C.autumnLight, ws: 5, hs: 4, tip: 0.8, bend: 0.12, thick: 0.02 },
        { n: 5, len: 0.155, wid: 0.066, tilt: 0.98, y: 0.015, col: C.autumnLight, top: C.autumnGold, ws: 5, hs: 3, tip: 0.85, bend: 0.12, thick: 0.018, a0: 0.3 },
        { n: 3, len: 0.11, wid: 0.058, tilt: 1.28, y: 0.03, col: C.autumnGold, top: C.yellow, ws: 5, hs: 3, tip: 0.85, bend: 0.1, thick: 0.016 },
      ], { r: 0.038, ws: 6, hs: 4, col: C.autumnGold, top: C.yellow, y: 0.04 });
      stalk(k, 0.0, 0.01, 0.51, 0.022, C.leafDark, C.leaf, 6);
      stalk(k, 0.165, 0.05, 0.35, 0.016, C.leafDark, C.leaf, 6);
      // 左侧花苞
      vine(k, [[-0.02, 0, 0.0], [-0.07, 0.2, 0.02], [-0.115, 0.34, 0.04]], 0.011, C.leafDark, C.leaf, 6, 4);
      k.add(sph(0.03, 5, 3), C.leaf, { p: [-0.115, 0.342, 0.04] }, { top: C.leafLight });
      k.add(pet(0.1, 0.055, 0.025, 5, 4, { tip: 0.45 }), C.autumn, { p: [-0.115, 0.34, 0.04], r: [-1.05, -1.05, 0] }, { top: C.autumnGold });
      // 基部复叶
      for (let i = 0; i < 4; i++) lf(k, [0, 0.02, 0], i * 1.57 + 0.5, 0.45 + (i % 2) * 0.15, 0.22, 0.11, C.leafDark, C.leaf, 7, 4, { tip: 0.45, bend: 0.1 });
      tuft(k, [0.2, 0, 0.16], 3, 0.11);
    },
  },
  {
    id: 'flower_chrysanthemum', name: '菊花', cat: 'flower', size: [1, 1], price: { coin: 70 }, rarity: 2, level: 4, island: 'maple',
    desc: '枫叶岛入秋的信使，满院都是暖金色。',
    build: (k) => {
      mound(k, 0.25, 1, C.soil, C.soilDark, 0.22, 0.16, 79);
      // 主花：细长花瓣层层放射，外圈微微下垂
      layered(k, [0.01, 0.48, 0.01], [0.18, 0.93, 0.32], 1.0, [
        { n: 16, len: 0.19, wid: 0.052, tilt: 0.46, y: 0.0, col: C.autumnGold, top: C.lemon, ws: 5, hs: 4, tip: 0.25, bend: 0.18, thick: 0.016 },
        { n: 12, len: 0.16, wid: 0.05, tilt: 0.88, y: 0.012, col: C.autumnGold, top: C.yellow, ws: 5, hs: 3, tip: 0.25, bend: 0.16, thick: 0.014, a0: 0.2 },
        { n: 10, len: 0.12, wid: 0.048, tilt: 1.18, y: 0.024, col: C.yellow, top: C.lemon, ws: 5, hs: 3, tip: 0.25, bend: 0.14, thick: 0.014, a0: 0.1 },
        { n: 7, len: 0.085, wid: 0.045, tilt: 1.42, y: 0.034, col: C.yellow, top: C.lemon, ws: 5, hs: 3, tip: 0.25, bend: 0.12, thick: 0.014 },
      ], { r: 0.04, ws: 7, hs: 4, col: C.autumn, top: C.autumnGold, y: 0.04 });
      // 侧花：橙金小一号
      layered(k, [-0.165, 0.315, 0.08], [-0.58, 0.68, 0.45], 0.66, [
        { n: 8, len: 0.19, wid: 0.052, tilt: 0.48, y: 0.0, col: C.orange, top: C.autumnLight, ws: 5, hs: 3, tip: 0.25, bend: 0.18, thick: 0.016 },
        { n: 6, len: 0.15, wid: 0.05, tilt: 0.9, y: 0.012, col: C.autumnLight, top: C.autumnGold, ws: 5, hs: 3, tip: 0.25, bend: 0.16, thick: 0.014, a0: 0.25 },
        { n: 4, len: 0.105, wid: 0.048, tilt: 1.2, y: 0.024, col: C.autumnGold, top: C.yellow, ws: 5, hs: 3, tip: 0.25, bend: 0.14, thick: 0.014 },
      ], { r: 0.04, ws: 6, hs: 4, col: C.autumn, top: C.autumnGold, y: 0.035 });
      stalk(k, 0.0, 0.01, 0.465, 0.02, C.leafDark, C.leaf, 6);
      stalk(k, -0.15, 0.07, 0.3, 0.016, C.leafDark, C.leaf, 6);
      // 掌状裂叶
      for (let i = 0; i < 4; i++) lf(k, [0, 0.02, 0], i * 1.55 + 0.35, 0.42 + (i % 2) * 0.16, 0.18, 0.105, C.leafDark, C.leaf, 6, 4, { tip: 0.45, bend: 0.1 });
      tuft(k, [0.21, 0, 0.15], 3, 0.11);
    },
  },
  {
    id: 'flower_snowdrop', name: '雪滴花', cat: 'flower', size: [1, 1], price: { coin: 70 }, rarity: 2, level: 4, island: 'frost',
    desc: '雪还没化，它就探头报春了。',
    build: (k) => {
      mound(k, 0.2, 2, C.snowShade, C.white, 0.14, 0.32, 41);
      k.add(sph(0.065, 6, 4), C.snowShade, { p: [0.13, 0, 0.12], s: [1, 0.6, 1], b: true }, { top: C.snow });
      k.add(sph(0.05, 6, 4), C.snowShade, { p: [-0.14, 0, 0.1], s: [1, 0.6, 1], b: true }, { top: C.snow });
      k.add(sph(0.04, 6, 4), C.snowShade, { p: [0.02, 0, -0.13], s: [1, 0.6, 1], b: true }, { top: C.snow });
      // 垂滴小花：花托 + 三片白瓣垂成小灯笼 + 带绿晕的内杯
      const drop = (at: V3, s: number, yaw: number) => {
        k.group({ p: at, r: [0.2, yaw, 0], s }, () => {
          k.add(sph(0.026, 6, 4), C.moss, {}, { top: C.grass });
          k.radial(3, (_i, a) => k.add(pet(0.115, 0.064, 0.018, 6, 4, { tip: 0.3, bend: 0.15 }), C.white, { p: [0, -0.004, 0], r: [1.25, a, 0] }, { top: C.snow }));
          k.add(lathe([[0.03, 0], [0.034, 0.02], [0.024, 0.05], [0.012, 0.072], [0, 0.076]], 6), C.leafLight, { p: [0, -0.06, 0] }, { top: C.white });
        });
      };
      // 四根拱形细茎，末端下垂
      vine(k, [[0.02, 0.02, 0.01], [0.04, 0.2, 0.02], [0.1, 0.33, 0.05], [0.2, 0.385, 0.09], [0.26, 0.345, 0.115]], 0.011, C.leafDeep, C.leaf, 8, 4);
      drop([0.252, 0.35, 0.112], 1.12, 0.3);
      vine(k, [[-0.02, 0.02, 0.0], [-0.06, 0.18, 0.0], [-0.14, 0.28, 0.02], [-0.22, 0.31, 0.05], [-0.285, 0.265, 0.075]], 0.011, C.leafDeep, C.leaf, 8, 4);
      drop([-0.275, 0.27, 0.072], 1.06, -0.4);
      vine(k, [[0, 0.02, 0.03], [0.01, 0.16, 0.06], [0.04, 0.24, 0.11], [0.09, 0.27, 0.17], [0.14, 0.24, 0.215]], 0.011, C.leafDeep, C.leaf, 8, 4);
      drop([0.133, 0.245, 0.21], 1.0, 0.6);
      vine(k, [[0.03, 0.02, 0.0], [0.07, 0.16, -0.01], [0.13, 0.245, -0.03], [0.2, 0.265, -0.05], [0.25, 0.225, -0.06]], 0.011, C.leafDeep, C.leaf, 8, 4);
      drop([0.242, 0.23, -0.058], 0.96, 1.0);
      // 基生带状叶
      for (let i = 0; i < 4; i++) lf(k, [0, 0.03, 0], i * 1.35 + 0.5, 1.0 + k.rnd() * 0.15, 0.3 + k.rnd() * 0.05, 0.05, C.leafDeep, C.bamboo, 6, 4, { tip: 0.3, bend: 0.4 });
      tuft(k, [0.18, 0.02, 0.17], 2, 0.1);
    },
  },
  {
    id: 'flower_orchid', name: '兰花', cat: 'flower', size: [1, 1], rarity: 3, source: 'greenhouse',
    desc: '温室里的清雅君子，不争春却难忘。',
    build: (k) => {
      mound(k, 0.22, 2, C.soilDark, C.moss, 0.28, 0.26, 83);
      // 蝴蝶兰式花冠：三萼两瓣舒展，下方一片肥厚唇瓣，中间一粒黄蕊
      const bloom = (p: V3, n: V3, s: number, pale: boolean) => {
        const c1 = pale ? C.lavender : C.purple, c2 = pale ? C.white : C.lavender;
        k.group({ ...faceOf(p, n), s }, () => {
          k.add(pet(0.09, 0.058, 0.016, 6, 4, { tip: 0.2 }), c1, { p: [0, 0.004, 0], r: [-0.32, 0, 0] }, { top: c2 });
          k.add(pet(0.085, 0.052, 0.016, 5, 4, { tip: 0.2 }), c1, { p: [0, 0.004, 0], r: [-0.22, Math.PI * 0.72, 0] }, { top: c2 });
          k.add(pet(0.085, 0.052, 0.016, 5, 4, { tip: 0.2 }), c1, { p: [0, 0.004, 0], r: [-0.22, -Math.PI * 0.72, 0] }, { top: c2 });
          k.add(pet(0.092, 0.08, 0.016, 6, 4, { tip: 0.15 }), pale ? C.white : C.lavender, { p: [0, 0.012, 0], r: [-0.18, Math.PI * 0.36, 0] }, { top: C.white });
          k.add(pet(0.092, 0.08, 0.016, 6, 4, { tip: 0.15 }), pale ? C.white : C.lavender, { p: [0, 0.012, 0], r: [-0.18, -Math.PI * 0.36, 0] }, { top: C.white });
          k.add(pet(0.075, 0.085, 0.03, 6, 4, { tip: 0.3, bend: 0.5 }), C.rose, { p: [0, 0.018, 0], r: [-0.5, Math.PI, 0] }, { top: C.pink });
          k.add(sph(0.02, 5, 3), C.yellow, { p: [0, 0.03, 0] }, { top: C.lemon });
        });
      };
      // 宽厚的基生叶
      for (let i = 0; i < 4; i++) lf(k, [0, 0.02, 0], i * 1.35 + 0.4, 0.82 + k.rnd() * 0.15, 0.3, 0.085, C.leafDark, C.leaf, 7, 4, { tip: 0.25, bend: 0.45 });
      // 主花梗 + 五朵依次开放的花 + 一枚花苞
      vine(k, [[0.02, 0.02, 0.0], [0.03, 0.22, 0.0], [0.08, 0.38, 0.03], [0.17, 0.47, 0.07], [0.25, 0.455, 0.1]], 0.012, C.leafDark, C.leaf, 10, 4);
      bloom([0.105, 0.4, 0.04], [0.25, 0.72, 0.65], 1.15, false);
      bloom([0.175, 0.468, 0.073], [0.55, 0.55, 0.62], 1.04, true);
      bloom([0.255, 0.46, 0.102], [0.72, 0.45, 0.52], 0.92, false);
      vine(k, [[-0.02, 0.02, 0.02], [-0.05, 0.2, 0.03], [-0.11, 0.32, 0.06], [-0.19, 0.38, 0.09], [-0.26, 0.355, 0.11]], 0.011, C.leafDark, C.leaf, 8, 4);
      bloom([-0.125, 0.335, 0.068], [-0.35, 0.68, 0.64], 1.04, false);
      bloom([-0.205, 0.378, 0.096], [-0.62, 0.52, 0.59], 0.92, true);
      k.add(sph(0.022, 4, 3), C.leaf, { p: [-0.272, 0.352, 0.112] }, { top: C.leafLight });
      k.add(pet(0.08, 0.04, 0.022, 5, 4, { tip: 0.35 }), C.purple, { p: [-0.272, 0.352, 0.112], r: [-0.55, -1.15, 0] }, { top: C.lavender });
      // 匍匐在苔面上的气生根
      vine(k, [[0.04, 0.05, 0.05], [0.1, 0.07, 0.12], [0.17, 0.04, 0.13], [0.21, 0.01, 0.1]], 0.012, C.woodPale, C.cream, 5, 3);
      vine(k, [[-0.03, 0.05, 0.06], [-0.09, 0.07, 0.13], [-0.15, 0.04, 0.15]], 0.011, C.woodPale, C.cream, 5, 3);
      tuft(k, [0.2, 0.02, 0.18], 2, 0.1);
    },
  },
  {
    id: 'flower_moonlight', name: '月光花', cat: 'flower', size: [1, 1], rarity: 3, source: 'focus',
    desc: '只在夜里发光，为晚归的人留一盏灯。',
    build: (k) => {
      mound(k, 0.24, 1, C.soil, C.soilDark, 0.22, 0.16, 89);
      // 月光喇叭：花筒 + 5 片外瓣 + 花心构成完整可见的主花；内层叠一圈发光小瓣、夜明珠花心与星点花蕊（走 glow 通道，夜里亮起）
      const moonBloom = (p: V3, n: V3, s: number) => {
        k.group({ ...faceOf(p, n), s }, () => {
          k.add(lathe([[0.016, 0], [0.026, 0.035], [0.045, 0.08], [0.07, 0.112], [0.095, 0.13]], 10), C.sky, {}, { top: C.iceLight, ao: 0.12 });
          k.radial(5, (_i, a) => k.add(pet(0.12, 0.108, 0.016, 6, 4, { tip: 0.2, bend: 0.15 }), C.iceLight, { p: [Math.sin(a) * 0.05, 0.128, Math.cos(a) * 0.05], r: [-0.05, a, 0] }, { top: C.white }));
          k.add(sph(0.03, 6, 4), C.lemon, { p: [0, 0.094, 0], s: [1, 0.85, 1] }, { top: C.white });
          k.radial(5, (_i, a) => k.add(pet(0.085, 0.07, 0.014, 5, 3, { tip: 0.2, bend: 0.1 }), C.white, { p: [Math.sin(a + 0.63) * 0.042, 0.142, Math.cos(a + 0.63) * 0.042], r: [-0.3, a + 0.63, 0] }, { top: C.lemon, glow: true }));
          k.add(sph(0.026, 6, 4), C.lemon, { p: [0, 0.122, 0] }, { top: C.white, glow: true });
          k.radial(5, (_i, a) => k.add(sph(0.012, 4, 3), C.lemon, { p: [Math.cos(a) * 0.062, 0.14, Math.sin(a) * 0.062] }, { glow: true }));
        });
      };
      // 三根弯茎
      vine(k, [[0, 0, 0], [0.03, 0.22, 0.02], [0.09, 0.4, 0.04], [0.15, 0.52, 0.06], [0.17, 0.575, 0.07]], 0.02, C.leafDeep, C.leaf, 8, 5);
      vine(k, [[-0.02, 0, 0.01], [-0.07, 0.17, 0.03], [-0.14, 0.31, 0.06], [-0.195, 0.4, 0.08], [-0.21, 0.435, 0.085]], 0.018, C.leafDeep, C.leaf, 8, 4);
      vine(k, [[0.04, 0, 0.01], [0.1, 0.13, 0.04], [0.18, 0.23, 0.085], [0.225, 0.275, 0.115], [0.225, 0.295, 0.12]], 0.014, C.leafDeep, C.leaf, 6, 4);
      moonBloom([0.17, 0.575, 0.07], [0.3, 0.78, 0.55], 1.05);
      moonBloom([-0.21, 0.44, 0.085], [-0.42, 0.72, 0.55], 0.95);
      moonBloom([0.225, 0.3, 0.12], [0.48, 0.72, 0.5], 0.8);
      // 两枚花苞：绿托 + 浅蓝花苞 + 发光苞尖
      vine(k, [[-0.03, 0, 0.02], [-0.07, 0.16, 0.07], [-0.09, 0.25, 0.11]], 0.012, C.leafDeep, C.leaf, 4, 4);
      k.add(sph(0.024, 5, 3), C.leaf, { p: [-0.088, 0.25, 0.108] }, { top: C.leafLight });
      k.add(pet(0.13, 0.06, 0.03, 6, 4, { tip: 0.45 }), C.sky, { p: [-0.09, 0.25, 0.11], r: [-1.0, -0.5, 0] }, { top: C.iceLight });
      k.add(sph(0.016, 4, 3), C.lemon, { p: [-0.12, 0.355, 0.166] }, { top: C.white, glow: true });
      vine(k, [[0.05, 0, 0.0], [0.12, 0.15, -0.02], [0.17, 0.235, -0.03]], 0.012, C.leafDeep, C.leaf, 4, 4);
      k.add(sph(0.024, 5, 3), C.leaf, { p: [0.168, 0.235, -0.03] }, { top: C.leafLight });
      k.add(pet(0.125, 0.058, 0.03, 6, 4, { tip: 0.45 }), C.sky, { p: [0.17, 0.235, -0.03], r: [-1.1, 0.5, 0] }, { top: C.iceLight });
      // 心形大叶
      for (let i = 0; i < 5; i++) lf(k, [Math.sin(i * 1.26 + 0.3) * 0.07, 0.03, Math.cos(i * 1.26 + 0.3) * 0.07], i * 1.26 + 0.3, 0.35 + (i % 2) * 0.25, 0.19, 0.165, C.leafDeep, C.leaf, 7, 5, { tip: 0.28, bend: 0.12 });
      // 卷须
      vine(k, [[0.12, 0.03, 0.1], [0.17, 0.08, 0.14], [0.2, 0.14, 0.13], [0.18, 0.18, 0.1], [0.15, 0.16, 0.09]], 0.009, C.moss, C.grass, 5, 3);
      // 空气里飘着的几粒发光花粉
      const motes: V3[] = [[0.3, 0.66, 0.14], [0.02, 0.7, 0.08], [-0.1, 0.58, 0.17], [0.3, 0.44, 0.2], [-0.3, 0.5, 0.12], [0.12, 0.42, 0.26]];
      for (const m of motes) k.add(sph(0.012, 4, 3), C.lemon, { p: m }, { top: C.white, glow: true });
      tuft(k, [0.2, 0, 0.15], 2, 0.11, C.leafDeep, C.grass);
    },
  },
  {
    id: 'flower_iceflower', name: '冰晶花', cat: 'flower', size: [1, 1], rarity: 3, source: 'expedition', island: 'frost',
    desc: '霜冻中凝结的冰晶，握着一捧微光。',
    build: (k) => {
      mound(k, 0.21, 2, C.snowShade, C.snow, 0.15, 0.28, 43);
      k.add(sph(0.065, 6, 4), C.snowShade, { p: [0.13, 0, 0.12], s: [1, 0.55, 1], b: true }, { top: C.snow });
      k.add(sph(0.05, 6, 4), C.snowShade, { p: [-0.14, 0, 0.09], s: [1, 0.55, 1], b: true }, { top: C.snow });
      // 冰晶柱：多面体（flat 着色出硬朗切面）
      const shard = (len: number, r: number, sides = 6) => lathe([[0, 0], [r, len * 0.1], [r * 0.8, len * 0.6], [0, len]], sides);
      // 中央冰柱
      k.add(shard(0.4, 0.05, 6), C.iceDark, { b: true }, { top: C.ice, flat: true });
      // 四周的冰晶叶
      const leaves: Array<[number, number, number, number, number]> = [[0.08, 0.06, 0.7, 0.8, 0.22], [-0.09, 0.04, -1.0, 0.85, 0.22], [0.03, -0.1, 3.0, 0.7, 0.2], [0.11, -0.04, 1.9, 0.95, 0.18]];
      for (const [x, z, yaw, tilt, len] of leaves) k.add(shard(len, 0.045, 5), C.iceDark, { p: [x, 0.02, z], r: [tilt, yaw, 0] }, { top: C.iceLight, flat: true });
      // 地面伴生的晶簇：实体冰晶 + 两枚发光晶尖
      k.add(shard(0.22, 0.04, 5), C.ice, { p: [0.16, 0.02, 0.1], r: [0.35, 0.55, 0] }, { top: C.iceLight, flat: true });
      k.add(shard(0.16, 0.035, 5), C.ice, { p: [0.14, 0.02, 0.15], r: [0.5, 1.2, 0] }, { top: C.iceLight, flat: true });
      k.add(shard(0.15, 0.032, 5), C.iceLight, { p: [-0.15, 0.02, 0.12], r: [0.42, -0.6, 0] }, { top: C.white, flat: true });
      k.add(shard(0.11, 0.028, 5), C.ice, { p: [-0.17, 0.02, 0.06], r: [0.6, -1.3, 0] }, { top: C.iceLight, flat: true });
      k.add(shard(0.13, 0.03, 5), C.iceLight, { p: [0.19, 0.02, 0.06], r: [0.55, 0.2, 0] }, { top: C.white, flat: true, glow: true });
      k.add(shard(0.12, 0.028, 5), C.iceLight, { p: [-0.12, 0.02, 0.17], r: [0.62, -0.2, 0] }, { top: C.white, flat: true, glow: true });
      // 主花：外圈 7 片 + 中圈 7 片冰晶花瓣（flat）；内圈 6 片小晶瓣、晶核与花心珠走 glow 通道，夜里亮起
      k.group({ p: [0.0, 0.355, 0.0], r: [0.3, 0.35, 0] }, () => {
        k.radial(7, (_i, a) => k.add(shard(0.23, 0.052, 6), C.ice, { r: [1.12, a, 0] }, { top: C.iceLight, flat: true }));
        k.radial(7, (_i, a) => k.add(shard(0.165, 0.042, 5), C.iceLight, { r: [0.76, a + 0.45, 0] }, { top: C.white, flat: true }));
        k.add(shard(0.13, 0.062, 6), C.white, { p: [0, 0.01, 0] }, { top: C.iceLight, flat: true });
        k.radial(6, (_i, a) => k.add(shard(0.115, 0.035, 5), C.white, { r: [0.42, a + 0.2, 0] }, { top: C.lemon, flat: true, glow: true }));
        k.add(sph(0.03, 8, 4), C.white, { p: [0, 0.09, 0] }, { top: C.lemon, glow: true });
      });
      // 漂浮的小冰晶（发光）
      const bits: Array<[number, number, number, number, number]> = [[0.27, 0.55, 0.1, 0.5, 0.3], [-0.25, 0.5, 0.08, -0.4, 0.25], [0.2, 0.28, 0.24, 0.8, 0.9]];
      for (const [x, y, z, tilt, yaw] of bits) k.add(shard(0.055, 0.018, 4), C.iceLight, { p: [x, y, z], r: [tilt, yaw, 0] }, { top: C.white, flat: true, glow: true });
    },
  },
  {
    id: 'flower_rainbow', name: '彩虹花', cat: 'flower', size: [1, 1], rarity: 4, source: 'greenhouse',
    desc: '雨停后的第一朵彩虹，落在了花圃里。',
    build: (k) => {
      mound(k, 0.25, 2, C.soil, C.soilDark, 0.22, 0.2, 47);
      // 从红到玫红的 12 色环
      const RAIN: number[] = [C.red, C.orange, C.yellow, C.lime, C.grass, C.cyan, C.sky, C.blue, C.violet, C.purple, C.pink, C.rose];
      k.add(tube([[0, 0, 0], [0.015, 0.26, 0.0], [0.0, 0.43, 0.01], [0.0, 0.485, 0.02]], 0.026, 8, 5), C.leafDark, {}, { top: C.leaf });
      for (let i = 0; i < 3; i++) lf(k, [0, 0.02, 0], i * 2.09 + 0.4, 0.35 + (i % 2) * 0.15, 0.22, 0.11, C.leaf, C.leafLight, 7, 4, { tip: 0.25, bend: 0.1 });
      // 大花盘：外圈 12 片彩虹渐变花瓣，内圈 9 片浅一档的同色系
      k.group({ ...faceOf([0.0, 0.515, 0.02], [0.22, 0.9, 0.38]), s: 1.0 }, () => {
        k.radial(12, (i, a) => k.add(pet(0.24, 0.105, 0.016, 7, 5, { tip: 0.18, bend: 0.15 }), RAIN[i], { p: [0, 0, 0], r: [-0.38, a, 0] }, { top: shade(RAIN[i], 0.2) }));
        k.radial(9, (i, a) => {
          const h = RAIN[((i * 4 + 2) * 3) % 12];
          return k.add(pet(0.165, 0.09, 0.014, 6, 4, { tip: 0.15, bend: 0.2 }), shade(h, 0.16), { p: [0, 0.02, 0], r: [-0.85, a + 0.35, 0] }, { top: shade(h, 0.46) });
        });
        k.add(sph(0.075, 10, 6), C.lemon, { p: [0, 0.035, 0], s: [1, 0.85, 1] }, { top: C.white });
        k.radial(8, (_i, a) => k.add(sph(0.015, 4, 3), C.gold, { p: [Math.cos(a) * 0.055, 0.09, Math.sin(a) * 0.055] }, { top: C.lemon }));
      });
      // 四颗小星星点缀
      const star = (len: number, r: number) => lathe([[0, 0], [r, len * 0.15], [r * 0.75, len * 0.6], [0, len]], 4);
      const stars: Array<[number, number, number, number, number]> = [[0.27, 0.62, 0.1, 0.4, 0.3], [-0.25, 0.57, 0.1, -0.3, 1.2], [0.21, 0.36, 0.22, 0.9, 0.6], [-0.16, 0.69, 0.02, 0.2, 2.1]];
      for (const [x, y, z, tilt, yaw] of stars) k.add(star(0.06, 0.02), C.white, { p: [x, y, z], r: [tilt, yaw, 0] }, { top: C.lemon });
      tuft(k, [0.2, 0, 0.16], 4, 0.13);
    },
  },
];
