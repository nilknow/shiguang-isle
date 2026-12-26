// 绿植（1×1）。全部为程序化拼装：下方先放本文件用的小工具（低面数叶片、花盆、法线朝向、草叶、南瓜等），再逐件建模。
import type { ItemDef } from './types';
import { sph, cyl, cone, lathe, tube, lump, box, type Kit, type V3, type Col, type Xf } from '../gfx/geo';
import { C, shade } from '../gfx/palette';

// ---------------------------------------------------------------- 本地小工具
// 叶片/花瓣：从原点沿 +Z 伸出。tip>0 时向尖端收窄；bend 让尖端上翘（正）或下垂（负）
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

// 把“朝 +Y 开放”的部件转到法线方向 n
const faceOf = (p: V3, n: V3): Xf => {
  const l = Math.hypot(n[0], n[1], n[2]);
  const x = n[0] / l, y = Math.max(-1, Math.min(1, n[1] / l)), z = n[2] / l;
  return { p, r: [Math.acos(y), Math.atan2(x, z), 0] };
};

// 地面土丘/苔丘/雪堆（底部贴 y=0）
const mound = (k: Kit, r: number, detail: number, color: Col, top: Col, ao = 0.24, sy = 0.2, seed = 5, x = 0, z = 0) =>
  k.add(lump(r, seed, 0.18, 2.2, detail), color, { p: [x, 0, z], s: [1, sy, 1], b: true }, { top, ao });

// 弯曲的茎/藤/细根（无盖细管）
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

// 陶土花盆（底部 y=0）：外翻盆沿 + 土面
const potLow = (k: Kit, r: number, h: number, color: number, soilTop: Col = C.soil) => {
  k.add(lathe([[0, 0], [r * 0.64, 0], [r * 0.7, 0.025], [r * 0.94, h * 0.82], [r * 1.06, h * 0.84], [r * 1.08, h * 0.97], [r * 0.92, h], [r * 0.86, h * 0.86]], 14), color, {}, { top: shade(color, 0.18), ao: 0.28 });
  k.add(lathe([[0, 0], [r * 0.86, 0], [r * 0.86, 0.02], [0, 0.02]], 10), C.soilDark, { p: [0, h * 0.835, 0] }, { top: soilTop });
};
// 盆身一圈釉带
const band = (k: Kit, r: number, y: number, h: number, color: Col) => k.add(cyl(r, r, h, 14, true), color, { p: [0, y, 0] }, {});

// 四瓣小白花（灌木/树篱上的点缀）
const blossom = (k: Kit, p: V3, n: V3, s: number, col: Col, top: Col) => {
  k.group({ ...faceOf(p, n), s }, () => {
    k.radial(4, (_i, a) => k.add(pet(0.042, 0.038, 0.014, 4, 3, { tip: 0.15 }), col, { p: [0, 0.003, 0], r: [-0.25, a + Math.PI / 4, 0] }, { top }));
    k.add(sph(0.018, 4, 3), C.yellow, { p: [0, 0.012, 0] }, { top: C.lemon });
  });
};

export const plants: ItemDef[] = [
  {
    id: 'plant_fern', name: '蕨类丛', cat: 'plant', size: [1, 1], price: { coin: 35 }, rarity: 1, level: 1,
    desc: '喜欢阴凉的小家伙，叶子一层层舒展开。',
    build: (k) => {
      // 一片羽状复叶：弧形叶轴 + 两侧成排的小羽片（越靠叶尖越小）
      const frond = (yaw: number, len: number, up: number, pairs: number, scl: number) => {
        const yAt = (t: number) => up * (2.0 * t - 1.12 * t * t);
        k.group({ r: [0, yaw, 0] }, () => {
          const ts = [0, 0.26, 0.5, 0.72, 0.88, 1];
          k.add(tube(ts.map((t) => [0, yAt(t), len * t] as V3), 0.011, 6, 4), C.leafDark, {}, { top: C.leaf });
          for (let j = 0; j < pairs; j++) {
            const t = 0.22 + (j * 0.62) / Math.max(1, pairs - 1);
            const L = (0.15 * (1 - 0.4 * t) + 0.018) * scl;
            const p: V3 = [0, yAt(t), len * t];
            k.add(pet(L, L * 0.62, 0.013, 5, 3, { tip: 0.3, bend: 0.12 }), C.leaf, { p, r: [-0.2, Math.PI / 2 - 0.28, 0] }, { top: C.leafLight });
            k.add(pet(L, L * 0.62, 0.013, 5, 3, { tip: 0.3, bend: 0.12 }), C.leaf, { p, r: [-0.2, -Math.PI / 2 + 0.28, 0] }, { top: C.leafLight });
          }
        });
      };
      // 外圈 5 片拱成伞形，内圈 3 片更挺拔，宽大的羽片层层叠开
      for (let i = 0; i < 5; i++) frond(i * 1.2566 + 0.25, 0.31 + k.rnd() * 0.035, 0.44 + k.rnd() * 0.03, 4, 1);
      for (let i = 0; i < 3; i++) frond(i * 2.094 + 0.9, 0.23 + k.rnd() * 0.02, 0.46, 3, 0.9);
      // 中间一卷拳卷嫩芽
      k.add(tube([[0.06, 0.02, 0.09], [0.065, 0.11, 0.115], [0.06, 0.19, 0.13], [0.035, 0.225, 0.12], [0.012, 0.215, 0.092], [0.018, 0.183, 0.083], [0.04, 0.19, 0.092]], 0.011, 7, 4), C.leafLight, {}, { top: C.lime });
      mound(k, 0.22, 2, C.soil, C.soilDark, 0.22, 0.2, 53);
      tuft(k, [0.17, 0.02, 0.16], 2, 0.1);
    },
  },
  {
    id: 'plant_cactus', name: '盆栽仙人掌', cat: 'plant', size: [1, 1], price: { coin: 45 }, rarity: 1, level: 2,
    desc: '不用怎么浇水，偶尔晒晒太阳就很开心。',
    build: (k) => {
      potLow(k, 0.22, 0.26, C.coral, C.soilDark);
      band(k, 0.193, 0.145, 0.028, C.cream);
      // 带竖棱的仙人掌主柱（半径按 8 条棱起伏）
      const g = lathe([[0.085, 0], [0.125, 0.045], [0.135, 0.14], [0.13, 0.25], [0.105, 0.33], [0.06, 0.37], [0, 0.375]], 16);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), pz = pos.getZ(i), a = Math.atan2(pz, px), kk = 1 + 0.055 * Math.cos(8 * a);
        pos.setX(i, px * kk); pos.setZ(i, pz * kk);
      }
      g.computeVertexNormals();
      k.add(g, C.pine, { p: [0, 0.21, 0] }, { top: C.pineLight, ao: 0.2 });
      // 两条弯臂，顶端圆头
      k.add(tube([[0.11, 0.44, 0], [0.2, 0.45, 0.0], [0.22, 0.55, 0.01], [0.215, 0.62, 0.01]], 0.048, 5, 6), C.pine, {}, { top: C.pineLight });
      k.add(sph(0.048, 7, 4), C.pine, { p: [0.215, 0.625, 0.01] }, { top: C.pineLight });
      k.add(tube([[-0.11, 0.5, 0.0], [-0.19, 0.51, 0.01], [-0.205, 0.59, 0.01], [-0.195, 0.65, 0.01]], 0.045, 5, 6), C.pine, {}, { top: C.pineLight });
      k.add(sph(0.045, 7, 4), C.pine, { p: [-0.195, 0.655, 0.01] }, { top: C.pineLight });
      // 刺点
      const spots: V3[] = [[0.13, 0.34, 0.04], [-0.12, 0.37, 0.06], [0.06, 0.42, 0.12], [-0.05, 0.3, 0.14], [0.14, 0.3, -0.06], [0.225, 0.53, 0.045], [-0.21, 0.57, 0.045], [0.02, 0.5, -0.13]];
      for (const s of spots) k.add(sph(0.014, 4, 3), C.cream, { p: s }, { top: C.white });
      // 侧身小花苞 + 顶花
      k.add(sph(0.024, 5, 3), C.rose, { p: [0.08, 0.535, 0.1], s: [1, 1.2, 1] }, { top: C.sakura });
      k.radial(6, (_i, a) => k.add(pet(0.07, 0.05, 0.016, 5, 3, { tip: 0.14 }), C.pink, { p: [0, 0.585, 0.01], r: [-0.45, a, 0] }, { top: C.sakura }));
      k.add(sph(0.026, 5, 3), C.yellow, { p: [0, 0.605, 0.01] }, { top: C.lemon });
    },
  },
  {
    id: 'plant_bush', name: '圆灌木', cat: 'plant', size: [1, 1], price: { coin: 30 }, rarity: 1, level: 1,
    desc: '圆滚滚的一团绿意，排成排就是篱笆。',
    build: (k) => {
      // 一小截主干 + 圆滚滚的灌木团（中间大团、四周小团、顶上再补一团）
      k.add(cyl(0.045, 0.065, 0.16, 6, true), C.trunkDark, { b: true }, { top: C.trunk });
      k.add(lump(0.27, 31, 0.17, 2.3, 2), C.leaf, { s: [1.12, 0.95, 1.1], b: true }, { top: C.leafLight, ao: 0.3, jit: 0.05 });
      k.add(lump(0.175, 32, 0.17, 2.5, 1), C.leaf, { p: [-0.185, 0, 0.04], s: [1, 0.92, 1], b: true }, { top: C.leafLight, ao: 0.28, jit: 0.05 });
      k.add(lump(0.175, 33, 0.17, 2.5, 1), C.leaf, { p: [0.185, 0, -0.03], s: [1, 0.92, 1], b: true }, { top: C.leafLight, ao: 0.28, jit: 0.05 });
      k.add(lump(0.16, 34, 0.17, 2.6, 1), C.leaf, { p: [0.01, 0, 0.12], s: [1, 0.85, 1], b: true }, { top: C.grassLight, ao: 0.28, jit: 0.05 });
      k.add(lump(0.16, 35, 0.17, 2.4, 1), C.leaf, { p: [0.03, 0.4, 0.0], s: [1, 0.85, 1] }, { top: C.leafLight, jit: 0.05 });
      // 外缘几簇翘起的嫩叶
      for (let i = 0; i < 7; i++) {
        const a = i * 0.898 + 0.4;
        lf(k, [Math.cos(a) * 0.19, 0.27 + (i % 2) * 0.11 + (i % 3) * 0.03, Math.sin(a) * 0.19], a + 0.3, 0.45, 0.105, 0.062, C.leafLight, C.lime, 5, 3, { tip: 0.25 });
      }
      // 三朵小白花 + 两颗小浆果
      blossom(k, [0.2, 0.42, 0.2], [0.5, 0.6, 0.6], 1.25, C.white, C.cream);
      blossom(k, [-0.22, 0.36, 0.16], [-0.6, 0.55, 0.58], 1.1, C.white, C.cream);
      blossom(k, [0.03, 0.545, 0.14], [0.1, 0.8, 0.6], 1.15, C.white, C.cream);
      const berries: V3[] = [[-0.1, 0.35, 0.25], [0.27, 0.3, 0.12], [-0.28, 0.28, -0.02]];
      for (const b of berries) k.add(sph(0.028, 5, 3), C.red, { p: b }, { top: C.coral });
      tuft(k, [0.22, 0, 0.2], 3, 0.12);
      tuft(k, [-0.22, 0, 0.18], 2, 0.1);
    },
  },
  {
    id: 'plant_hedge', name: '树篱', cat: 'plant', size: [1, 1], price: { coin: 25 }, rarity: 1, level: 1,
    desc: '剪刀咔嚓几下，站成整整齐齐的一排队。',
    build: (k) => {
      // 主体与顶层：宽深恰好 1.0（与格子齐平），侧面平直，相邻可无缝连成一排
      k.add(box(1.0, 0.46, 1.0, 0.05, 2), C.leaf, { b: true }, { top: C.leafLight, ao: 0.34, jit: 0.03 });
      k.add(box(0.94, 0.1, 0.94, 0.045, 2), C.leaf, { p: [0, 0.44, 0], b: true }, { top: C.grassLight, jit: 0.03 });
      // 顶部修剪后冒出的五团嫩叶：四角 + 中心对称排布，每格重复也整齐
      const tops: Array<[number, number, number, number]> = [[-0.25, -0.25, 0.115, 41], [0.25, -0.25, 0.115, 42], [-0.25, 0.25, 0.115, 43], [0.25, 0.25, 0.115, 44], [0, 0, 0.12, 45]];
      for (const [x, z, r, seed] of tops) k.add(lump(r, seed, 0.2, 2.6, 1), C.leaf, { p: [x, 0.52, z], s: [1.1, 0.5, 1.1] }, { top: C.grassLight, jit: 0.08 });
      // 顶上的嫩芽与两朵小白花
      for (let i = 0; i < 4; i++) {
        const p: V3 = [tops[i][0] + (i % 2 ? -0.02 : 0.02), 0.558, tops[i][1] + (i < 2 ? 0.02 : -0.02)];
        lf(k, p, i * 1.6 + 0.3, 0.75, 0.085, 0.04, C.leafLight, C.lime, 5, 3, { tip: 0.3 });
        lf(k, p, i * 1.6 + 1.2, 0.65, 0.07, 0.035, C.leafLight, C.lime, 5, 3, { tip: 0.3 });
      }
      blossom(k, [0.0, 0.598, 0.0], [0.05, 0.95, 0.3], 1.25, C.white, C.cream);
      blossom(k, [-0.25, 0.588, 0.25], [-0.3, 0.9, 0.3], 1.15, C.white, C.cream);
    },
  },
  {
    id: 'plant_flowerpot', name: '陶盆三色花', cat: 'plant', size: [1, 1], price: { coin: 40 }, rarity: 1, level: 1,
    desc: '红黄紫挤在一只陶盆里，热闹得像早市。',
    build: (k) => {
      potLow(k, 0.2, 0.26, C.brick, C.soilDark);
      k.add(cyl(0.172, 0.172, 0.026, 14, true), C.cream, { p: [0, 0.132, 0] }, {});   // 盆身一道奶白釉带
      // 盆里冒出的绿叶
      for (let i = 0; i < 6; i++) lf(k, [0, 0.2, 0], i * 1.05 + 0.3, 0.5 + (i % 2) * 0.35, 0.12, 0.075, C.leaf, C.leafLight, 6, 4, { tip: 0.25 });
      // 三色小花：红、黄、紫各两朵
      const bs: Array<{ x: number; z: number; h: number; col: Col; top: Col; n: V3 }> = [
        { x: 0.06, z: 0.03, h: 0.2, col: C.red, top: C.coral, n: [0.2, 0.9, 0.4] },
        { x: -0.09, z: -0.03, h: 0.16, col: C.violet, top: C.lavender, n: [-0.45, 0.8, 0.4] },
        { x: 0.0, z: -0.07, h: 0.24, col: C.yellow, top: C.lemon, n: [0.05, 0.95, 0.15] },
        { x: 0.12, z: -0.05, h: 0.17, col: C.violet, top: C.lavender, n: [0.5, 0.78, 0.35] },
        { x: -0.09, z: 0.08, h: 0.2, col: C.red, top: C.coral, n: [-0.35, 0.85, 0.4] },
        { x: 0.02, z: 0.11, h: 0.14, col: C.yellow, top: C.lemon, n: [0.1, 0.85, 0.5] },
      ];
      for (const b of bs) {
        k.add(cyl(0.007, 0.011, b.h, 5, true), C.leafDark, { p: [b.x, 0.2, b.z], b: true }, { top: C.leaf });
        k.group({ ...faceOf([b.x, 0.2 + b.h, b.z], b.n) }, () => {
          k.radial(5, (_i, a) => k.add(pet(0.066, 0.052, 0.016, 5, 3, { tip: 0.14 }), b.col, { p: [0, 0.004, 0], r: [-0.32, a, 0] }, { top: b.top }));
          k.add(sph(0.023, 5, 3), C.yellow, { p: [0, 0.018, 0] }, { top: C.lemon });
        });
      }
      // 盆沿垂下的小叶与两枚花苞
      for (let i = 0; i < 2; i++) {
        const a = 0.8 + i * 3.1;
        lf(k, [Math.sin(a) * 0.17, 0.215, Math.cos(a) * 0.17], a, 0.1, 0.1, 0.06, C.leaf, C.leafLight, 5, 4, { tip: 0.25 });
      }
      k.add(sph(0.024, 5, 3), C.red, { p: [-0.15, 0.4, 0.02] }, { top: C.coral });
      k.add(sph(0.022, 5, 3), C.yellow, { p: [0.14, 0.36, 0.08] }, { top: C.lemon });
    },
  },
  {
    id: 'plant_reed', name: '芦苇丛', cat: 'plant', size: [1, 1], price: { coin: 30 }, rarity: 1, level: 2,
    desc: '高高细细，风一过就沙沙地唱歌。',
    build: (k) => {
      mound(k, 0.22, 2, C.grassDark, C.grass, 0.25, 0.2, 61);
      // 一根高茎：kind 0 = 蓬松芦花，kind 1 = 香蒲棒
      const stalkAt = (x: number, z: number, h: number, lean: number, kind: number) => {
        const a = Math.atan2(x, z);
        k.group({ p: [x, 0, z], r: [lean, a, 0] }, () => {
          k.add(cyl(0.007, 0.012, h, 5, true), C.moss, { b: true }, { top: C.olive });
          if (kind === 0) {
            k.add(pet(0.18, 0.06, 0.03, 6, 4, { tip: 0.5, bend: 0.05 }), shade(C.sand, -0.04), { p: [0, h - 0.05, 0], r: [-Math.PI / 2 + 0.04, 0, 0] }, { top: C.woodPale });
            k.add(pet(0.12, 0.05, 0.026, 5, 3, { tip: 0.5 }), C.sand, { p: [0, h - 0.07, 0], r: [-1.24, 0.65, 0] }, { top: C.cream });
            k.add(pet(0.12, 0.05, 0.026, 5, 3, { tip: 0.5 }), C.sand, { p: [0, h - 0.07, 0], r: [-1.24, -0.65, 0] }, { top: C.cream });
          } else {
            k.add(cyl(0.024, 0.026, 0.11, 6), C.trunk, { p: [0, h - 0.13, 0] }, { top: C.autumnBrown });
            k.add(cyl(0.004, 0.012, 0.075, 4), C.woodRed, { p: [0, h - 0.04, 0] }, { top: C.autumnBrown });
          }
        });
      };
      const plumes: Array<[number, number, number, number]> = [[0.0, 0.0, 0.62, 0.02], [0.08, 0.05, 0.56, 0.07], [-0.09, 0.04, 0.58, 0.07], [0.04, -0.09, 0.54, 0.07], [-0.05, -0.08, 0.5, 0.07], [0.11, -0.03, 0.48, 0.1], [-0.09, -0.04, 0.46, 0.1], [0.0, 0.11, 0.45, 0.1]];
      for (const [x, z, h, lean] of plumes) stalkAt(x, z, h, lean, 0);
      stalkAt(0.06, 0.1, 0.7, 0.04, 1);
      stalkAt(-0.06, -0.11, 0.66, 0.06, 1);
      // 基部细长弯叶
      for (let i = 0; i < 6; i++) lf(k, [0, 0.02, 0], i * 1.05 + 0.2, 0.95 + k.rnd() * 0.18, 0.34 + k.rnd() * 0.05, 0.045, C.leaf, C.grassLight, 6, 4, { tip: 0.3, bend: 0.35 });
      tuft(k, [0.18, 0.01, 0.15], 3, 0.12, C.leaf, C.grassLight);
    },
  },
  {
    id: 'plant_bamboo', name: '竹丛', cat: 'plant', size: [1, 1], price: { coin: 45 }, rarity: 1, level: 3,
    desc: '节节向上，风来就沙沙地打拍子。',
    build: (k) => {
      // 一根竹竿：分节圆筒 + 深色竹节环 + 顶端嫩尖 + 几簇竹叶
      const culm = (x: number, z: number, h: number, r: number, segs: number, sprigs: number[]) => {
        const a = Math.atan2(x, z), lean = 0.07;
        k.group({ p: [x, 0, z], r: [lean * Math.cos(a), 0, -lean * Math.sin(a)] }, () => {
          const sh = h / segs;
          for (let i = 0; i < segs; i++) {
            const r0 = r * (1 - i * 0.07), r1 = r * (1 - (i + 1) * 0.07);
            k.add(cyl(r1 * 0.9, r0, sh + 0.004, 6, true), C.bamboo, { p: [0, i * sh, 0], b: true }, { top: C.lime, jit: 0.05 });
            k.add(cyl(r0 * 1.15, r0 * 1.15, 0.02, 6, true), C.bambooDark, { p: [0, (i + 1) * sh - 0.022, 0], b: true }, {});
          }
          k.add(sph(r * 0.52, 5, 3), C.lime, { p: [0, h, 0] }, { top: C.leafLight });
          for (let si = 0; si < sprigs.length; si++) {
            const y = sprigs[si], yaw0 = si * 2.1 + 0.6;
            for (let li = 0; li < 3; li++) {
              k.add(pet(0.15, 0.044, 0.014, 5, 3, { tip: 0.4, bend: -0.12 }), li % 2 ? C.leaf : C.bamboo, { p: [0, y, 0], r: [-0.38 - li * 0.12, yaw0 + (li - 1) * 0.75, 0] }, { top: li % 2 ? C.leafLight : C.lime });
            }
          }
        });
      };
      culm(0.0, -0.02, 0.74, 0.03, 5, [0.24, 0.36, 0.48, 0.6, 0.69]);
      culm(0.11, 0.06, 0.62, 0.026, 4, [0.28, 0.4, 0.52]);
      culm(-0.1, 0.08, 0.54, 0.024, 4, [0.28, 0.42, 0.5]);
      culm(-0.04, -0.12, 0.46, 0.022, 3, [0.28, 0.4]);
      // 两棵刚冒头的竹笋 + 苔丘
      k.add(cone(0.04, 0.15, 5), C.leafDark, { p: [0.16, 0.02, -0.08], b: true }, { top: C.moss });
      k.add(cone(0.032, 0.11, 5), C.leafDark, { p: [-0.15, 0.02, -0.04], b: true }, { top: C.moss });
      mound(k, 0.22, 2, C.soilDark, C.moss, 0.26, 0.16, 59);
      tuft(k, [0.2, 0, 0.14], 3, 0.11, C.leaf, C.grassLight);
    },
  },
  {
    id: 'plant_potted_palm', name: '盆栽棕榈', cat: 'plant', size: [1, 1], price: { coin: 80 }, rarity: 2, level: 4,
    desc: '把一小片热带风情，搬进了陶瓷盆里。',
    build: (k) => {
      potLow(k, 0.24, 0.3, C.blue, C.soilDark);
      band(k, 0.226, 0.225, 0.03, C.woodPale);
      // 土面小石子
      const pebbles: V3[] = [[0.1, 0.285, 0.08], [-0.09, 0.28, 0.1]];
      for (const p of pebbles) k.add(sph(0.028, 5, 3), C.pebble, { p }, { top: C.stoneLight });
      // 一片羽状棕榈叶：弧形叶柄 + 两侧成排小叶 + 叶尖
      const frond = (yaw: number, rx: number, sc: number, pairs: number) => {
        k.group({ p: [0, 0.26, 0], r: [rx, yaw, 0], s: sc }, () => {
          const pts: V3[] = [[0, 0.02, 0.0], [0, 0.16, 0.03], [0, 0.32, 0.09], [0, 0.44, 0.17], [0, 0.48, 0.25], [0, 0.44, 0.33]];
          k.add(tube(pts, 0.015, 6, 4), C.leafDark, {}, { top: C.leaf });
          const samples: V3[] = [[0, 0.462, 0.16], [0, 0.48, 0.21], [0, 0.478, 0.265], [0, 0.452, 0.31]];
          for (let j = 0; j < pairs; j++) {
            const p = samples[4 - pairs + j];
            const L = 0.14 + j * 0.02;
            k.add(pet(L, L * 0.42, 0.015, 5, 3, { tip: 0.35, bend: -0.22 }), C.leaf, { p, r: [-0.22, Math.PI / 2 - 0.36, 0] }, { top: C.leafLight });
            k.add(pet(L, L * 0.42, 0.015, 5, 3, { tip: 0.35, bend: -0.22 }), C.leaf, { p, r: [-0.22, -Math.PI / 2 + 0.36, 0] }, { top: C.leafLight });
          }
          k.add(pet(0.14, 0.05, 0.015, 5, 3, { tip: 0.35, bend: -0.3 }), C.leaf, { p: [0, 0.448, 0.32], r: [-0.42, 0, 0] }, { top: C.leafLight });
        });
      };
      // 放射状：外圈 5 片舒展，内圈 2 片更直立
      for (let i = 0; i < 5; i++) frond(i * 1.2566 + 0.3, 0.02 + (i % 2) * 0.08, 0.82 - (i % 2) * 0.05, 4);
      frond(0.5, -0.42, 0.74, 3);
      frond(3.4, -0.38, 0.7, 3);
      tuft(k, [0.13, 0.26, 0.14], 2, 0.1, C.leaf, C.leafLight);
    },
  },
  {
    id: 'plant_monstera', name: '龟背竹', cat: 'plant', size: [1, 1], price: { coin: 85 }, rarity: 2, level: 5,
    desc: '大叶子剪了几道口子，是有意的时髦。',
    build: (k) => {
      // 一片大裂叶：圆心形叶片 + 两侧两对圆裂片（留出深缺口）+ 浅色主脉
      const mleaf = (p: V3, yaw: number, pitch: number, s: number) => {
        k.group({ p, r: [-pitch, yaw, 0], s }, () => {
          k.add(pet(0.31, 0.19, 0.022, 8, 5, { tip: 0.16, bend: 0.1 }), C.leaf, {}, { top: C.leafLight, ao: 0.12 });
          const lobes: Array<[number, number, number]> = [[0.085, 1.36, 0.185], [0.185, 1.16, 0.155]];
          for (const [z, sweep, L] of lobes) {
            k.add(pet(L, L * 0.78, 0.02, 6, 4, { tip: 0.16, bend: 0.12 }), C.leaf, { p: [0, -0.004, z], r: [-0.1, sweep, 0] }, { top: C.leafLight });
            k.add(pet(L, L * 0.78, 0.02, 6, 4, { tip: 0.16, bend: 0.12 }), C.leaf, { p: [0, -0.004, z], r: [-0.1, -sweep, 0] }, { top: C.leafLight });
          }
          k.add(pet(0.27, 0.03, 0.024, 5, 3, { tip: 0.3, bend: 0.1 }), C.leafLight, { p: [0, 0.016, 0.02], r: [-0.04, 0, 0] }, { top: C.lime });
        });
      };
      const petiole = (pts: V3[]) => k.add(tube(pts, 0.014, 8, 4), C.leafDark, {}, { top: C.leaf });
      // 四片叶子高低错落，叶面立起来把深裂的轮廓朝向正面
      petiole([[0, 0, 0], [0.0, 0.16, 0.04], [0.01, 0.3, 0.09]]);
      mleaf([0.01, 0.3, 0.09], 0.25, 1.02, 1.0);
      petiole([[0, 0, 0], [0.02, 0.22, 0.0], [0.05, 0.38, -0.02]]);
      mleaf([0.05, 0.38, -0.02], -0.62, 1.05, 0.95);
      petiole([[0, 0, 0], [0.06, 0.14, 0.0], [0.13, 0.26, 0.02]]);
      mleaf([0.13, 0.26, 0.02], 1.15, 0.95, 0.84);
      petiole([[0, 0, 0], [0.06, 0.08, 0.04], [0.12, 0.13, 0.08]]);
      mleaf([0.12, 0.13, 0.08], 0.85, 0.72, 0.6);
      // 卷着还没展开的新叶
      petiole([[0.02, 0, 0.0], [0.035, 0.15, 0.02], [0.025, 0.26, 0.04]]);
      k.add(pet(0.17, 0.05, 0.035, 6, 4, { tip: 0.45 }), C.leafLight, { p: [0.025, 0.26, 0.04], r: [-1.15, -0.35, 0] }, { top: C.lime });
      // 苔藓土丘
      mound(k, 0.23, 2, C.soilDark, C.moss, 0.28, 0.2, 67);
      k.add(lump(0.12, 68, 0.18, 2.6, 1), C.moss, { p: [-0.15, 0, 0.1], s: [1, 0.6, 1], b: true }, { top: C.grass, ao: 0.25 });
      tuft(k, [0.17, 0.03, 0.16], 3, 0.12);
    },
  },
  {
    id: 'plant_mushrooms', name: '蘑菇丛', cat: 'plant', size: [1, 1], price: { coin: 60 }, rarity: 2, level: 3, island: 'maple',
    desc: '秋雨过后，从苔藓里冒出来的小伞。',
    build: (k) => {
      // 一朵小蘑菇：菌柄 + 菌环 + 伞底 + 伞盖 + 奶油色斑点
      const shroom = (x: number, z: number, h: number, r: number, ws: number, hs: number, col: Col, top: Col, nSpots: number, seed: number) => {
        const base = 0.05, topY = base + h, cy = topY + 0.008;
        k.add(cyl(r * 0.34, r * 0.44, h, 7, true), C.cream, { p: [x, base, z], b: true }, { top: C.white, ao: 0.2 });
        k.add(cyl(r * 0.56, r * 0.34, 0.032, 7, true), C.cream, { p: [x, base + h * 0.5, z], b: true }, { top: C.white });
        k.add(cone(r * 0.84, 0.045, 8), C.cream, { p: [x, cy - r * 0.5, z], r: [Math.PI, 0, 0] }, { top: C.white });
        k.add(sph(1, ws, hs), col, { p: [x, cy, z], s: [r, r * 0.68, r] }, { top, ao: 0.16 });
        for (let j = 0; j < nSpots; j++) {
          const ang = 0.95 + (j - (nSpots - 1) / 2) * (5.0 / Math.max(1, nSpots)) + seed * 0.6;
          const ph = 0.42 + (j % 3) * 0.32;
          const sx = Math.sin(ph) * Math.cos(ang), sz = Math.sin(ph) * Math.sin(ang), sy = Math.cos(ph);
          const rs = Math.max(0.014, r * (0.15 - (j % 2) * 0.035));
          k.add(sph(rs, 4, 3), C.cream, { p: [x + sx * r * 0.97, cy + sy * r * 0.68 * 0.97, z + sz * r * 0.97], s: [1, 0.7, 1] }, { top: C.white });
        }
      };
      shroom(-0.04, 0.03, 0.2, 0.135, 12, 8, C.autumnRed, C.orange, 6, 1);
      shroom(0.16, 0.06, 0.14, 0.1, 10, 7, C.autumn, C.autumnLight, 4, 2);
      shroom(-0.17, 0.1, 0.085, 0.075, 8, 6, C.autumnRed, C.red, 3, 3);
      shroom(0.05, -0.15, 0.07, 0.058, 6, 4, C.orange, C.autumnGold, 2, 4);
      shroom(0.09, 0.2, 0.05, 0.046, 6, 4, C.autumnLight, C.yellow, 2, 5);
      // 苔藓土丘 + 几片落叶
      mound(k, 0.26, 2, C.moss, C.grass, 0.3, 0.18, 73);
      k.add(lump(0.13, 74, 0.18, 2.6, 1), C.moss, { p: [-0.2, 0, 0.14], s: [1, 0.55, 1], b: true }, { top: C.grass, ao: 0.25 });
      lf(k, [-0.12, 0.07, 0.2], 2.1, 0.12, 0.1, 0.055, C.autumn, C.autumnGold, 5, 3, { tip: 0.25 });
      lf(k, [0.19, 0.06, 0.17], -0.4, 0.12, 0.09, 0.05, C.autumnRed, C.autumnLight, 5, 3, { tip: 0.25 });
      tuft(k, [0.0, 0.05, 0.2], 3, 0.1, C.leaf, C.grassLight);
    },
  },
  {
    id: 'plant_pumpkin', name: '南瓜藤', cat: 'plant', size: [1, 1], price: { coin: 65 }, rarity: 2, level: 4, island: 'maple',
    desc: '藤蔓下藏着圆滚滚的秋日惊喜。',
    build: (k) => {
      // 带竖棱的南瓜：球体半径按肋数起伏（保持平滑法线）
      const pumpkin = (x: number, y: number, z: number, r: number, sy: number, ws: number, hs: number, ribs: number, col: number, top: Col) => {
        const g = sph(1, ws, hs);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const px = pos.getX(i), pz = pos.getZ(i), a = Math.atan2(pz, px), kk = 1 + 0.1 * Math.cos(ribs * a);
          pos.setX(i, px * kk); pos.setZ(i, pz * kk);
        }
        g.computeVertexNormals();
        k.add(g, col, { p: [x, y, z], s: [r, r * sy, r] }, { top, ao: 0.18 });
      };
      // 三个大小不一的南瓜，前后错开更圆更分明
      pumpkin(-0.1, 0.127, 0.1, 0.155, 0.82, 16, 8, 6, C.autumn, C.autumnLight);
      pumpkin(0.19, 0.088, 0.03, 0.105, 0.84, 12, 7, 6, C.autumn, C.autumnLight);
      pumpkin(0.02, 0.07, -0.17, 0.082, 0.86, 10, 6, 5, C.orange, C.autumnGold);
      // 南瓜蒂
      vine(k, [[-0.1, 0.24, 0.1], [-0.09, 0.29, 0.105], [-0.055, 0.325, 0.115]], 0.018, C.moss, C.olive, 5, 4);
      vine(k, [[0.19, 0.165, 0.03], [0.205, 0.205, 0.035], [0.23, 0.24, 0.045]], 0.015, C.moss, C.olive, 5, 4);
      vine(k, [[0.02, 0.125, -0.17], [0.025, 0.165, -0.175], [0.045, 0.2, -0.185]], 0.013, C.moss, C.olive, 5, 4);
      // 爬在地上的藤蔓与分枝
      vine(k, [[-0.27, 0.025, 0.06], [-0.2, 0.04, 0.03], [-0.1, 0.13, 0.0], [-0.02, 0.16, -0.05], [0.07, 0.11, -0.11], [0.14, 0.09, -0.14]], 0.013, C.leafDark, C.leaf, 10, 4);
      vine(k, [[0.06, 0.1, -0.09], [0.04, 0.09, -0.13], [0.03, 0.085, -0.155]], 0.011, C.leafDark, C.leaf, 6, 4);
      vine(k, [[-0.13, 0.05, 0.1], [-0.03, 0.1, 0.16], [0.07, 0.2, 0.17]], 0.011, C.leafDark, C.leaf, 6, 4);
      // 两卷卷须
      vine(k, [[0.25, 0.03, 0.14], [0.28, 0.07, 0.17], [0.26, 0.11, 0.2], [0.22, 0.1, 0.21], [0.2, 0.07, 0.18]], 0.008, C.moss, C.grass, 6, 3);
      vine(k, [[-0.23, 0.03, 0.19], [-0.27, 0.08, 0.21], [-0.25, 0.12, 0.24], [-0.21, 0.11, 0.24]], 0.008, C.moss, C.grass, 6, 3);
      // 四片大圆叶，前后左右把南瓜围起来
      lf(k, [-0.17, 0.05, -0.1], -0.3, 0.3, 0.23, 0.215, C.leaf, C.leafLight, 7, 5, { tip: 0.2, bend: 0.1 });
      lf(k, [0.13, 0.05, 0.19], 2.55, 0.32, 0.22, 0.21, C.leaf, C.leafLight, 7, 5, { tip: 0.2, bend: 0.1 });
      lf(k, [0.05, 0.04, -0.19], 3.25, 0.28, 0.21, 0.2, C.leaf, C.leafLight, 7, 5, { tip: 0.2, bend: 0.1 });
      lf(k, [0.02, 0.05, 0.235], -1.0, 0.4, 0.17, 0.16, C.leafLight, C.lime, 7, 5, { tip: 0.2, bend: 0.1 });
      // 一朵南瓜花
      k.group({ ...faceOf([0.07, 0.215, 0.175], [0.15, 0.85, 0.5]) }, () => {
        k.radial(5, (_i, a) => k.add(pet(0.072, 0.062, 0.016, 5, 3, { tip: 0.14 }), C.yellow, { p: [0, 0.004, 0], r: [-0.35, a, 0] }, { top: C.lemon }));
        k.add(sph(0.026, 5, 3), C.orange, { p: [0, 0.02, 0] }, { top: C.gold });
      });
      mound(k, 0.29, 2, C.soilDark, C.moss, 0.26, 0.13, 71);
      tuft(k, [0.25, 0, 0.16], 3, 0.11);
    },
  },
  {
    id: 'plant_snowpine', name: '雪松盆景', cat: 'plant', size: [1, 1], price: { coin: 80 }, rarity: 2, level: 4, island: 'frost',
    desc: '一盆安静的松，落满了霜岛的雪。',
    build: (k) => {
      // 浅口石盆 + 盆里积雪
      k.add(lathe([[0, 0], [0.19, 0], [0.225, 0.025], [0.252, 0.1], [0.274, 0.135], [0.27, 0.145], [0.24, 0.125], [0.235, 0.1]], 14), C.slate, {}, { top: shade(C.slate, 0.35), ao: 0.3 });
      k.add(lathe([[0, 0], [0.24, 0], [0.24, 0.03], [0.12, 0.045], [0, 0.05]], 12), C.snow, { p: [0, 0.085, 0] }, { top: C.white });
      band(k, 0.25, 0.075, 0.022, C.woodPale);
      // 盘曲的树干与三根横枝
      k.add(tube([[0.06, 0.11, 0.01], [-0.02, 0.22, 0.035], [-0.1, 0.3, 0.01], [-0.06, 0.39, -0.02], [0.03, 0.45, 0.01], [0.1, 0.5, 0.03]], 0.042, 10, 5), C.trunkDark, {}, { top: C.trunk });
      k.add(tube([[-0.09, 0.31, 0.015], [-0.15, 0.38, 0.03], [-0.17, 0.44, 0.04]], 0.022, 5, 4), C.trunkDark, {}, { top: C.trunk });
      k.add(tube([[0.06, 0.46, 0.015], [0.14, 0.43, 0.0], [0.19, 0.41, -0.01]], 0.02, 5, 4), C.trunkDark, {}, { top: C.trunk });
      k.add(tube([[-0.04, 0.36, -0.02], [-0.04, 0.38, -0.1], [-0.03, 0.4, -0.14]], 0.018, 5, 4), C.trunkDark, {}, { top: C.trunk });
      // 四层云片状松针叶团，每层顶上都压着一小团雪
      const pads: Array<[number, number, number, number, number]> = [[0.09, 0.55, 0.03, 0.185, 71], [-0.155, 0.455, 0.04, 0.16, 72], [0.2, 0.415, -0.02, 0.13, 73], [-0.02, 0.395, -0.14, 0.13, 74]];
      for (const [x, y, z, r, seed] of pads) {
        k.add(lump(r, seed, 0.2, 2.6, 2), C.pineDark, { p: [x, y, z], s: [1, 0.42, 0.95] }, { top: C.pine, ao: 0.25, jit: 0.05 });
        k.add(lump(r * 0.8, seed + 20, 0.18, 2.9, 1), C.snow, { p: [x + 0.005, y + r * 0.42 * 0.62, z + 0.005], s: [1, 0.34, 0.95] }, { top: C.white, ao: 0.1 });
      }
      // 雪间露出的几颗红果
      const berries: V3[] = [[0.26, 0.52, 0.09], [-0.25, 0.42, 0.0], [0.17, 0.37, 0.05], [-0.07, 0.33, -0.03], [0.03, 0.595, 0.12], [0.07, 0.585, 0.2]];
      for (const b of berries) k.add(sph(0.022, 5, 3), C.red, { p: b }, { top: C.coral });
    },
  },
];
