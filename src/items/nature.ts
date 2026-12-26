// 自然景观（12 件）
// 约定：Y 轴向上，地面 y=0，模型正面朝 +Z；底部落在 y=0，不超出占地。
// 顶点预算：2×2 ≤ 12000，1×1 ≤ 6000（预览页按非索引顶点计数）。
// 默认细分的 k.sph(20×14)=1560、k.lump(detail4)=1500、grassTuft=2100、flowerHead≈2400 都偏贵，
// 下面用一组同风格但低一档细分的 helper（lump det 1/2/3、8×6 球、6×4 花瓣）。
import type { ItemDef } from './types';
import type { Kit, V3, Col } from '../gfx/geo';
import { sph, cyl, tor, lathe, disc, tube, lump, cone, extrude, starPts } from '../gfx/geo';
import { C, shade } from '../gfx/palette';

// ---------------------------------------------------------------- 小工具
/** 竖直晶柱朝 φ 方向倾斜 t 弧度的欧拉角 */
const tiltRot = (t: number, phi: number): V3 => [t * Math.sin(phi), 0, -t * Math.cos(phi)];

/** 六棱晶体（flat）：底部在 pos，沿 +Y 生长（约 108 顶点） */
function shard(k: Kit, pos: V3, t: number, phi: number, rad: number, h: number, col: Col, top: Col, o: { glow?: boolean } = {}) {
  k.group({ p: pos, r: tiltRot(t, phi) }, () => {
    k.add(lathe([[rad * 0.84, 0], [rad, h * 0.07], [rad * 0.88, h * 0.72], [0.004, h]], 6), col, {}, { top, ao: 0.2, glow: o.glow, flat: true, jit: 0.05 });
  });
}

/** 一小丛草：n 片弯叶（8×6 球 ≈ 240/片） */
function sprig(k: Kit, p: V3, n = 4, h = 0.16, col: Col = C.grassDark, top: Col = C.grassLight) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + 0.5 + k.rnd() * 0.7;
    const hl = h * (0.75 + k.rnd() * 0.5) * 0.5;
    const tilt = 0.42 + k.rnd() * 0.35;
    const c = Math.cos(tilt), s = Math.sin(tilt);
    k.add(sph(1, 8, 6), col, { p: [p[0] + c * Math.sin(a) * hl, p[1] + s * hl, p[2] + c * Math.cos(a) * hl], r: [-tilt, a, 0], s: [0.03, 0.012, hl] }, { top, ao: 0.16, jit: 0.06 });
  }
}

/** 一小片扁叶/花瓣/落叶（6×4 球 = 108 顶点）：p 中心，r 欧拉角，len/wid 为半长/半宽 */
function blade(k: Kit, p: V3, r: V3, len: number, wid: number, col: Col, top: Col, thick = 0.012) {
  k.add(sph(1, 6, 4), col, { p, r, s: [wid, thick, len] }, { top, ao: 0.14, jit: 0.1 });
}

/** 迷你花：细茎 + 5 片小花瓣 + 花心（约 700 顶点，比 flowerHead 省 3 倍多） */
function mini(k: Kit, p: V3, h: number, col: Col, center: Col = C.yellow, n = 5) {
  k.add(cyl(0.011, 0.015, h, 5), C.grassDark, { p: [p[0], p[1] + h / 2, p[2]] }, { top: C.grass });
  const y = p[1] + h;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + 0.3;
    k.add(sph(1, 6, 4), col, { p: [p[0] + Math.cos(a) * 0.048, y + 0.008, p[2] + Math.sin(a) * 0.048], r: [-0.6, Math.PI / 2 - a, 0], s: [0.036, 0.013, 0.054] }, { top: C.white, ao: 0.1, jit: 0.05 });
  }
  k.add(sph(0.028, 6, 4), center, { p: [p[0], y + 0.026, p[2]] });
}

/** 局部兼容垫片：src/gfx/geo.ts 的 Kit.build() 在合并发光通道之前就把 this.glow 清空（geo.ts:317），
 *  导致所有 glow 部件丢失。这里在 Kit 实例上拦一下那次清空，让 build() 正常合并发光网格。
 *  geo.ts 修复后删掉调用即可；不调用时保持原样。 */
function keepGlow(k: Kit) {
  const raw = k as unknown as { glow: unknown[] };
  const saved = raw.glow;
  Object.defineProperty(raw, 'glow', {
    configurable: true,
    get: () => saved,
    set: (v: unknown[]) => { if (Array.isArray(v) && v.length) saved.push(...v); },
  });
}

export const nature: ItemDef[] = [
  {
    id: 'nature_rock', name: '苔石', cat: 'nature', size: [1, 1], price: { coin: 20, stone: 2 }, rarity: 1, level: 1,
    desc: '长着青苔的石头，安静地待在角落。',
    build: (k) => {
      // 主石：圆钝的大石头
      k.add(lump(0.4, 5, 0.18, 2.0, 3), C.rock, { p: [-0.06, 0, 0], s: [1.08, 0.86, 0.98], b: true }, { top: C.stoneLight, ao: 0.34 });
      k.add(lump(0.22, 8, 0.18, 2.0, 2), C.stone, { p: [0.25, 0, 0.18], s: [1.0, 0.86, 1.0], b: true }, { top: C.stoneLight, ao: 0.32, jit: 0.06 });
      k.add(lump(0.11, 12, 0.16, 2.4, 1), C.stoneDark, { p: [-0.34, 0, 0.28], s: [1.05, 0.8, 1.0], b: true }, { top: C.stone, ao: 0.3 });
      // 苔藓：薄薄一层贴在大石顶，顺着石肩披下来一点，颜色更柔和
      k.add(lump(0.29, 11, 0.14, 2.4, 2), C.moss, { p: [-0.1, 0.33, 0], s: [1.06, 0.22, 0.9] }, { top: shade(C.moss, 0.16), ao: 0.16, jit: 0.07 });
      k.add(lump(0.12, 13, 0.16, 2.4, 1), C.moss, { p: [0.27, 0.17, 0.24], s: [1.15, 0.32, 0.9] }, { top: shade(C.moss, 0.16), ao: 0.16 });
      // 草与小花
      sprig(k, [0.36, 0, -0.24], 3, 0.15);
      sprig(k, [-0.3, 0, -0.32], 3, 0.13);
      mini(k, [-0.28, 0.05, 0.3], 0.12, C.white, C.yellow);
      mini(k, [0.08, 0.03, -0.36], 0.1, C.lemon, C.orange, 5);
    },
  },
  {
    id: 'nature_stump', name: '老树桩', cat: 'nature', size: [1, 1], price: { coin: 25, wood: 3 }, rarity: 1, level: 1,
    desc: '年轮一圈一圈，记录着它站过的日子。',
    build: (k) => {
      const bark = C.trunk, barkD = C.trunkDark;
      // 树桩主体（根部外扩）
      k.add(lathe([[0.47, 0], [0.38, 0.04], [0.31, 0.15], [0.29, 0.33], [0.32, 0.36], [0, 0.36]], 16), bark, {}, { top: barkD, ao: 0.32 });
      // 根部两只树瘤
      k.add(lump(0.15, 131, 0.16, 2.0, 1), barkD, { p: [0.29, 0.085, 0.1], s: [1.25, 0.55, 0.85], r: [0, -0.3, 0] }, { top: bark, ao: 0.3 });
      k.add(lump(0.15, 132, 0.16, 2.0, 1), barkD, { p: [-0.28, 0.085, -0.14], s: [1.25, 0.55, 0.85], r: [0, 0.5, 0] }, { top: bark, ao: 0.3 });
      // 年轮切面
      k.add(disc(0.28, 0.016, 0.005, 14), C.woodPale, { p: [0, 0.35, 0] }, { top: C.woodLight });
      k.add(tor(0.18, 0.011, 4, 14), C.woodLight, { p: [0, 0.37, 0], r: [Math.PI / 2, 0, 0] }, {});
      k.add(tor(0.09, 0.011, 4, 12), C.woodLight, { p: [0, 0.37, 0], r: [Math.PI / 2, 0, 0] }, {});
      // 侧面的树皮沟纹
      k.add(sph(1, 6, 4), shade(C.trunkDark, -0.18), { p: [0.2, 0.2, 0.205], r: [0, 0.8, 0.12], s: [0.03, 0.13, 0.03] }, {});
      k.add(sph(1, 6, 4), shade(C.trunkDark, -0.18), { p: [-0.1, 0.19, 0.27], r: [0, -0.3, -0.08], s: [0.03, 0.12, 0.03] }, {});
      // 树脚的一朵小红蘑菇
      k.add(cyl(0.03, 0.038, 0.1, 8), C.cream, { p: [0.34, 0.05, 0.16] }, { top: C.white });
      k.add(sph(0.085, 10, 6), C.red, { p: [0.34, 0.145, 0.16], s: [1, 0.62, 1] }, { top: C.coral, ao: 0.15 });
      k.add(sph(0.016, 6, 4), C.white, { p: [0.38, 0.185, 0.18] });
      k.add(sph(0.014, 6, 4), C.white, { p: [0.31, 0.19, 0.13] });
      k.add(sph(0.013, 6, 4), C.white, { p: [0.33, 0.176, 0.21] });
      // 侧面的小褐蘑菇
      k.add(cyl(0.02, 0.026, 0.07, 6), C.woodPale, { p: [-0.38, 0.035, 0.18] }, { top: C.white });
      k.add(sph(0.06, 8, 6), C.wood, { p: [-0.38, 0.09, 0.18], s: [1, 0.6, 1] }, { top: C.woodLight });
      // 青苔、草和一朵小花
      k.add(lump(0.12, 136, 0.16, 2.4, 1), C.moss, { p: [-0.26, 0.04, 0.28], s: [1.3, 0.4, 0.9] }, { top: shade(C.moss, 0.16), ao: 0.2 });
      sprig(k, [-0.32, 0, 0.14], 3, 0.15);
      mini(k, [-0.34, 0.02, -0.26], 0.13, C.white, C.yellow);
    },
  },
  {
    id: 'nature_log', name: '倒木', cat: 'nature', size: [2, 1], price: { coin: 35, wood: 4 }, rarity: 1, level: 2,
    desc: '倒下的木头长出蘑菇，换了一种方式活着。',
    build: (k) => {
      const bark = shade(C.trunk, -0.04), barkD = shade(C.trunkDark, -0.1), barkL = shade(C.trunk, 0.14);
      const len = 1.62, rad = 0.235, cy = rad + 0.005;
      // 横卧的原木（旋转体躺倒，两端倒圆）
      k.group({ p: [len / 2, cy, 0], r: [0, 0, Math.PI / 2] }, () => {
        k.add(lathe([[0.02, 0], [rad * 0.9, 0.006], [rad, 0.05], [rad * 0.97, len * 0.5], [rad, len - 0.05], [rad * 0.9, len - 0.006], [0.02, len]], 14), bark, {}, { top: barkL, ao: 0.34 });
      });
      // 右端的年轮切面 + 两圈年轮线
      k.add(disc(0.205, 0.03, 0.008, 12), C.woodPale, { p: [len / 2 - 0.014, cy, 0], r: [0, 0, -Math.PI / 2] }, { top: C.woodLight });
      k.add(tor(0.125, 0.011, 4, 12), C.woodLight, { p: [len / 2 + 0.02, cy, 0], r: [0, Math.PI / 2, 0] }, {});
      k.add(tor(0.062, 0.01, 4, 10), C.woodLight, { p: [len / 2 + 0.02, cy, 0], r: [0, Math.PI / 2, 0] }, {});
      // 树皮纹：三条顺着木头走的沟
      for (const a0 of [0.2, 0.85, 1.5]) {
        const pts: V3[] = [];
        for (const x of [-0.62, -0.3, 0.04, 0.38, 0.66]) pts.push([x, cy + Math.sin(a0) * rad * 0.97, Math.cos(a0) * rad * 0.97]);
        k.add(tube(pts, 0.026, 6, 5), barkD, {}, { top: shade(C.trunk, -0.06), ao: 0.2, jit: 0.05 });
      }
      // 树节
      k.add(lump(0.12, 141, 0.2, 2.4, 1), bark, { p: [-0.36, cy + 0.13, 0.1], s: [1.2, 1.0, 0.95] }, { top: barkL, ao: 0.25 });
      // 左端折断的枝桩
      k.add(tube([[-0.7, cy, 0], [-0.82, cy + 0.07, -0.03], [-0.88, cy + 0.2, -0.06]], 0.08, 6, 6), bark, { p: [0, 0, 0] }, { top: barkL, ao: 0.25 });
      k.add(sph(0.06, 6, 4), C.woodPale, { p: [-0.885, cy + 0.24, -0.065] });
      // 背上的青苔（薄）
      k.add(lump(0.25, 143, 0.3, 2.8, 1), C.moss, { p: [-0.3, cy + rad - 0.045, 0], s: [1.25, 0.3, 0.95] }, { top: shade(C.moss, 0.16), ao: 0.16, jit: 0.08 });
      k.add(lump(0.19, 145, 0.3, 2.8, 1), C.moss, { p: [0.34, cy + rad - 0.045, 0.03], s: [1.2, 0.3, 0.9] }, { top: shade(C.moss, 0.16), ao: 0.16, jit: 0.08 });
      // 木头上的小蘑菇（两朵胖的、一朵小的）
      const shroom = (x: number, y: number, z: number, s: number, cap: Col, top: Col) => {
        k.add(cyl(0.02 * s, 0.027 * s, 0.07 * s, 6), C.cream, { p: [x, y + 0.035 * s, z] }, { top: C.white });
        k.add(sph(0.07 * s, 8, 6), cap, { p: [x, y + 0.09 * s, z], s: [1, 0.62, 1] }, { top, ao: 0.15 });
      };
      shroom(0.14, cy + rad - 0.06, -0.1, 0.95, C.coral, C.red);
      shroom(-0.06, cy + rad - 0.07, -0.14, 0.7, C.wood, C.woodLight);
      shroom(0.62, 0.0, 0.3, 0.8, C.coral, C.red);
      shroom(-0.52, 0.0, 0.3, 0.62, C.cream, C.white);
      // 两端的小草、小花和一片叶子
      sprig(k, [-0.74, 0, 0.18], 3, 0.16);
      sprig(k, [0.74, 0, -0.16], 3, 0.14);
      mini(k, [-0.78, 0.02, -0.1], 0.14, C.white, C.yellow);
      mini(k, [0.36, 0.02, 0.32], 0.12, C.lemon, C.orange, 5);
      blade(k, [-0.2, cy + rad + 0.02, 0.11], [0.3, 0.6, 0.25], 0.07, 0.045, C.leaf, C.leafLight);
      k.add(lump(0.09, 147, 0.2, 2.4, 1), C.stone, { p: [0.56, 0, -0.32], s: [1.1, 0.75, 1.0], b: true }, { top: C.stoneLight, ao: 0.3 });
    },
  },
  {
    id: 'nature_boulder', name: '巨石', cat: 'nature', size: [2, 2], price: { coin: 60, stone: 8 }, rarity: 1, level: 2,
    desc: '几块大石头挤在一起晒了半下午太阳。',
    build: (k) => {
      const rock = C.rock, lit = C.stoneLight, mid = C.stone, dark = C.stoneDark;
      // 主巨石 + 顶上叠着的一块小石头
      k.add(lump(0.72, 3, 0.18, 1.8, 4), rock, { p: [0.04, 0, -0.08], s: [1.04, 0.86, 0.96], b: true }, { top: lit, ao: 0.38, jit: 0.06 });
      k.add(lump(0.27, 17, 0.2, 2.2, 2), mid, { p: [0.14, 1.03, -0.08], s: [1.05, 0.78, 0.95] }, { top: lit, ao: 0.3, jit: 0.07 });
      // 右前、左前的大石与后侧的伴石
      k.add(lump(0.5, 7, 0.2, 2.0, 3), mid, { p: [0.44, 0, 0.36], s: [1.0, 0.9, 0.95], b: true }, { top: lit, ao: 0.36, jit: 0.07 });
      k.add(lump(0.42, 11, 0.2, 2.1, 3), dark, { p: [-0.5, 0, 0.28], s: [1.05, 0.82, 1.0], b: true }, { top: mid, ao: 0.36, jit: 0.07 });
      k.add(lump(0.3, 15, 0.2, 2.2, 2), mid, { p: [-0.36, 0, -0.44], s: [1.05, 0.85, 1.0], b: true }, { top: lit, ao: 0.34, jit: 0.07 });
      k.add(lump(0.17, 21, 0.18, 2.4, 1), dark, { p: [0.36, 0, -0.5], s: [1.1, 0.8, 1.0], b: true }, { top: mid, ao: 0.32 });
      // 石缝里薄薄的青苔
      k.add(lump(0.3, 23, 0.14, 2.2, 1), C.moss, { p: [-0.36, 1.0, 0.16], s: [1.15, 0.24, 0.95] }, { top: shade(C.moss, 0.16), ao: 0.16, jit: 0.07 });
      k.add(lump(0.2, 25, 0.14, 2.2, 1), C.moss, { p: [0.42, 0.81, 0.32], s: [1.1, 0.26, 0.9] }, { top: shade(C.moss, 0.16), ao: 0.16 });
      // 主石正面的两道裂缝
      k.add(sph(1, 6, 4), shade(C.slate, -0.05), { p: [0.24, 0.62, 0.6], r: [0.1, 0.3, 0.42], s: [0.022, 0.15, 0.034] }, {});
      k.add(sph(1, 6, 4), shade(C.slate, -0.05), { p: [-0.2, 0.42, 0.62], r: [-0.2, -0.4, -0.3], s: [0.02, 0.12, 0.03] }, {});
      // 石脚的草、小花与碎石
      sprig(k, [-0.02, 0, 0.44], 3, 0.16);
      sprig(k, [0.74, 0, -0.14], 3, 0.14);
      mini(k, [-0.04, 0.02, 0.4], 0.13, C.white, C.yellow);
      mini(k, [-0.66, 0.02, 0.36], 0.12, C.pink, C.yellow);
      k.add(lump(0.1, 27, 0.2, 2.4, 1), mid, { p: [0.72, 0, 0.32], s: [1.1, 0.8, 1.0], b: true }, { top: lit, ao: 0.3 });
    },
  },
  {
    id: 'nature_hill', name: '小土丘', cat: 'nature', size: [2, 2], price: { coin: 45, wood: 4 }, rarity: 1, level: 3,
    desc: '一座软乎乎的小草坡，适合躺着数云。',
    build: (k) => {
      // 平缓的圆顶草坡（底部贴合 y=0，半径 1 刚好铺满 2×2）
      const prof: Array<[number, number]> = [[0.99, 0], [0.98, 0.04], [0.92, 0.13], [0.81, 0.23], [0.65, 0.34], [0.48, 0.43], [0.28, 0.5], [0.08, 0.535], [0, 0.54]];
      k.add(lathe(prof, 18), C.grassDark, {}, { top: C.grassLight, ao: 0.3, jit: 0.03 });
      const hy = (rr: number) => {
        for (let i = 0; i < prof.length; i++) if (rr >= prof[i][0]) { const a = prof[i], b = prof[Math.max(0, i - 1)]; return a[1] + (b[1] - a[1]) * ((rr - a[0]) / Math.max(1e-4, b[0] - a[0])); }
        return 0;
      };
      // 一侧的小肩坡（叠在主坡上，打破正圆的单调）
      k.add(lump(0.42, 6, 0.1, 2.0, 2), C.grassDark, { p: [-0.46, 0, 0.26], s: [1.0, 0.62, 1.05], b: true }, { top: C.grassLight, ao: 0.24, jit: 0.05 });
      // 坡上的小花（白、粉、黄、紫）
      const flowers: Array<[number, number, number, Col, Col]> = [
        [0.1, 0.08, 0.14, C.white, C.yellow], [-0.3, 0.12, 0.15, C.pink, C.yellow], [0.16, 0.44, 0.14, C.lemon, C.orange],
        [-0.36, -0.26, 0.14, C.white, C.yellow], [0.54, 0.1, 0.13, C.lavender, C.white], [-0.12, -0.52, 0.13, C.pink, C.yellow],
        [0.34, 0.3, 0.13, C.white, C.yellow],
      ];
      for (const [x, z, h, col, ce] of flowers) mini(k, [x, hy(Math.hypot(x, z)) - 0.03, z], h, col, ce);
      // 三丛草与一株小灌木
      for (const [x, z, n] of [[0.36, 0.42, 4], [-0.58, -0.12, 3], [-0.12, -0.6, 3], [0.64, -0.3, 3], [0.62, -0.34, 4]] as Array<[number, number, number]>) sprig(k, [x, hy(Math.hypot(x, z)) - 0.02, z], n, 0.17);
      k.add(lump(0.22, 9, 0.16, 2.2, 2), C.leafDark, { p: [-0.46, 0.44, 0.28], s: [1.12, 0.86, 1.02] }, { top: C.leafLight, ao: 0.26, jit: 0.08 });
      k.add(lump(0.12, 10, 0.16, 2.4, 1), C.leaf, { p: [-0.26, 0.5, 0.34], s: [1.1, 0.86, 1.0] }, { top: C.lime, ao: 0.2 });
      // 坡脚的几块小石头
      k.add(lump(0.13, 12, 0.18, 2.4, 1), C.stone, { p: [0.22, 0, 0.8], s: [1.2, 0.6, 0.95], b: true }, { top: C.stoneLight, ao: 0.3 });
      k.add(lump(0.09, 14, 0.18, 2.4, 1), C.stoneDark, { p: [-0.32, 0, 0.74], s: [1.1, 0.65, 1.0], b: true }, { top: C.stone, ao: 0.3 });
    },
  },
  {
    id: 'nature_cliff', name: '岩壁', cat: 'nature', size: [2, 2], price: { coin: 120, stone: 16 }, rarity: 2, level: 5,
    desc: '层层叠叠的岩壁上，风带来了草籽。',
    build: (k) => {
      const rock = C.rock, rockD = shade(C.rock, -0.1), rockL = C.stoneLight, mid = C.stone;
      // 四层逐渐收窄的岩层（压扁的团块，jit 让明暗错落）
      k.add(lump(0.95, 3, 0.14, 1.9, 3), rockD, { p: [0, 0.345, -0.04], s: [1.02, 0.34, 0.95] }, { top: rock, ao: 0.36, jit: 0.08 });
      k.add(lump(0.8, 5, 0.16, 2.0, 3), rock, { p: [0.06, 0.7, -0.12], s: [1.0, 0.4, 0.86] }, { top: rockL, ao: 0.34, jit: 0.08 });
      k.add(lump(0.62, 8, 0.18, 2.2, 3), mid, { p: [-0.1, 1.0, -0.18], s: [1.02, 0.5, 0.85] }, { top: rockL, ao: 0.32, jit: 0.08 });
      k.add(lump(0.44, 11, 0.18, 2.4, 2), rock, { p: [0.2, 1.2, -0.22], s: [1.0, 0.62, 0.9] }, { top: rockL, ao: 0.3, jit: 0.08 });
      // 前面的扶壁岩
      k.add(lump(0.36, 21, 0.18, 2.2, 2), mid, { p: [-0.54, 0.33, 0.44], s: [0.95, 0.88, 0.95] }, { top: rockL, ao: 0.36, jit: 0.08 });
      k.add(lump(0.32, 24, 0.18, 2.2, 2), rockD, { p: [0.52, 0.3, 0.5], s: [0.95, 0.9, 0.88] }, { top: rock, ao: 0.36, jit: 0.08 });
      // 岩层顶上的草皮（顺坡披下来）
      k.add(lump(0.42, 14, 0.12, 2.2, 2), C.grassDark, { p: [-0.12, 1.22, -0.16], s: [1.1, 0.38, 0.98] }, { top: C.grassLight, ao: 0.24, jit: 0.07 });
      k.add(lump(0.28, 16, 0.12, 2.2, 2), C.grass, { p: [0.24, 1.4, -0.2], s: [1.12, 0.42, 1.0] }, { top: C.grassLight, ao: 0.2, jit: 0.07 });
      // 岩缝里的青苔
      k.add(lump(0.14, 31, 0.18, 2.4, 1), C.moss, { p: [-0.74, 0.6, 0.3], s: [1.0, 0.62, 0.9] }, { top: shade(C.moss, 0.16), ao: 0.2 });
      k.add(lump(0.12, 33, 0.18, 2.4, 1), C.moss, { p: [0.62, 0.5, 0.5], s: [1.15, 0.55, 0.85] }, { top: shade(C.moss, 0.16), ao: 0.2 });
      k.add(lump(0.11, 35, 0.18, 2.4, 1), C.moss, { p: [-0.2, 0.86, 0.38], s: [1.2, 0.5, 0.8] }, { top: shade(C.moss, 0.16), ao: 0.2 });
      // 顶上的小灌木、草丛与小花
      k.add(lump(0.22, 41, 0.16, 2.2, 2), C.leafDark, { p: [0.26, 1.34, -0.28], s: [1.1, 0.86, 1.0] }, { top: C.leafLight, ao: 0.24, jit: 0.08 });
      sprig(k, [-0.2, 1.36, -0.16], 4, 0.17);
      sprig(k, [0.16, 1.46, -0.18], 3, 0.15);
      sprig(k, [-0.68, 0.56, 0.42], 3, 0.15);
      mini(k, [-0.34, 1.34, -0.26], 0.13, C.white, C.yellow);
      mini(k, [-0.04, 1.31, 0.0], 0.12, C.pink, C.yellow);
      // 正面垂下的两条藤蔓
      k.add(tube([[0.12, 1.38, 0.06], [0.16, 1.16, 0.26], [0.1, 0.94, 0.33]], 0.022, 6, 5), C.leafDark, {}, { top: C.leaf, ao: 0.2 });
      k.add(tube([[-0.34, 1.14, 0.06], [-0.36, 0.94, 0.26], [-0.3, 0.76, 0.33]], 0.02, 6, 5), C.leafDark, {}, { top: C.leaf, ao: 0.2 });
      for (const [x, y, z] of [[0.15, 1.14, 0.3], [0.1, 0.92, 0.35], [-0.36, 0.92, 0.3], [-0.3, 0.74, 0.35]] as Array<[number, number, number]>) blade(k, [x, y, z], [0.9, 0.4, -0.3], 0.06, 0.04, C.leaf, C.leafLight);
      // 岩脚碎石
      k.add(lump(0.14, 45, 0.2, 2.4, 1), rock, { p: [0.22, 0, 0.66], s: [1.2, 0.7, 1.0], b: true }, { top: rockL, ao: 0.34 });
      k.add(lump(0.1, 47, 0.2, 2.4, 1), mid, { p: [-0.28, 0, 0.6], s: [1.1, 0.7, 1.0], b: true }, { top: rockL, ao: 0.32 });
    },
  },
  {
    id: 'nature_autumn_leaves', name: '落叶堆', cat: 'nature', size: [1, 1], price: { coin: 20 }, rarity: 1, level: 2, island: 'maple',
    desc: '踩上去沙沙响，是秋天收藏的小声音。',
    build: (k) => {
      const cols: Col[] = [C.autumnRed, C.autumn, C.autumnGold, C.yellow, C.orange, C.autumnLight];
      const tops: Col[] = [C.autumn, C.autumnLight, C.yellow, C.lemon, C.autumnGold, C.yellow];
      // 叶堆的小土包
      k.add(lump(0.42, 4, 0.14, 2.1, 2), C.autumnBrown, { p: [0, 0, 0], s: [1.1, 0.52, 1.04], b: true }, { top: C.autumn, ao: 0.32, jit: 0.05 });
      // 贴在堆上的落叶（沿坡面倾斜）
      const N = 16;
      for (let i = 0; i < N; i++) {
        const phi = i * 2.4 + 0.4, rr = 0.04 + ((i * 7) % 10) * 0.04;
        const x = Math.cos(phi) * rr, z = Math.sin(phi) * rr;
        const y = 0.43 * Math.sqrt(Math.max(0, 1 - (rr / 0.47) ** 2)) + 0.025;
        const s = 0.18 + rr * 1.0;
        const yaw = (i * 1.9) % 6.28;
        blade(k, [x, y + (i % 3) * 0.012, z], [s * Math.sin(phi), yaw, -s * Math.cos(phi)], 0.095 + (i % 3) * 0.012, 0.07, cols[i % 6], tops[i % 6], 0.013);
      }
      // 几片翘起来的卷叶
      for (const [x, y, z, a, c] of [[0.08, 0.46, 0.06, 0.5, 0], [-0.14, 0.4, 0.12, 2.2, 2], [0.2, 0.32, -0.18, 3.9, 4]] as Array<[number, number, number, number, number]>) {
        blade(k, [x + 0.04 * Math.cos(a), y + 0.05, z + 0.04 * Math.sin(a)], [-0.95, Math.PI / 2 - a, 0.25], 0.085, 0.06, cols[c], tops[c], 0.016);
      }
      // 散落在旁边的叶子
      for (const [x, z, a, c] of [[0.36, 0.3, 0.5, 0], [-0.4, 0.24, 1.8, 2], [0.3, -0.36, 3.1, 4], [-0.32, -0.3, 4.4, 3]] as Array<[number, number, number, number]>) {
        blade(k, [x, 0.02, z], [0.12, a, 0.08], 0.09, 0.065, cols[c], tops[c], 0.012);
      }
      // 藏不住的一只小蘑菇和一颗橡果
      k.add(cyl(0.022, 0.028, 0.07, 6), C.cream, { p: [0.3, 0.06, 0.06] }, { top: C.white });
      k.add(sph(0.06, 8, 6), C.coral, { p: [0.3, 0.11, 0.06], s: [1, 0.6, 1] }, { top: C.red, ao: 0.12 });
      k.add(sph(0.05, 8, 6), C.woodLight, { p: [-0.2, 0.09, 0.34], s: [1, 1.2, 1] }, { top: C.woodPale, ao: 0.2 });
      k.add(sph(0.052, 6, 4), C.woodDark, { p: [-0.2, 0.135, 0.34], s: [1.05, 0.5, 1.05] }, { top: C.wood });
      // 一小截枯枝
      k.add(tube([[0.34, 0.03, -0.14], [0.24, 0.06, -0.34], [0.1, 0.07, -0.44]], 0.022, 5, 5), C.woodDark, {}, { top: C.wood, ao: 0.2 });
    },
  },
  {
    id: 'nature_mushroom_big', name: '巨型蘑菇', cat: 'nature', size: [2, 2], price: { coin: 110, wood: 6 }, rarity: 2, level: 5, island: 'maple',
    desc: '夜里的白点会亮，像给蚂蚁点了一盏灯。',
    build: (k) => {
      keepGlow(k);
      // 湿润的土丘
      k.add(lump(0.52, 4, 0.1, 2.0, 2), C.soilDark, { p: [0, 0, 0.05], s: [1.52, 0.24, 1.18], b: true }, { top: C.soil, ao: 0.28 });
      // 大蘑菇：粗胖的菌柄 + 菌环 + 红色菌盖 + 奶白菌褶
      k.add(lathe([[0.34, 0], [0.25, 0.07], [0.19, 0.3], [0.14, 0.62], [0.13, 0.88], [0.17, 1.0], [0.12, 1.06], [0.0, 1.08]], 14), C.cream, {}, { top: C.white, ao: 0.28 });
      k.add(tor(0.17, 0.042, 4, 12), C.white, { p: [0, 0.8, 0], r: [Math.PI / 2, 0, 0] }, { top: C.cream, ao: 0.1 });
      k.add(lathe([[0.69, 0], [0.52, 0.045], [0.24, 0.11], [0.0, 0.14]], 14), shade(C.cream, -0.08), { p: [0, 0.88, 0] }, { top: C.cream, ao: 0.25 });
      k.add(lathe([[0.7, 0], [0.75, 0.06], [0.7, 0.2], [0.52, 0.4], [0.26, 0.54], [0.0, 0.6]], 16), C.red, { p: [0, 0.96, 0] }, { top: C.coral, ao: 0.3 });
      // 菌盖上的发光斑点（glow）
      const spot = (phi: number, rr: number, dy: number, t: number, sr: number) => {
        k.add(sph(1, 8, 6), C.cream, { p: [Math.cos(phi) * rr, 0.96 + dy, Math.sin(phi) * rr], r: tiltRot(t, phi), s: [sr, sr * 0.44, sr] }, { top: C.white, glow: true, ao: 0.04, jit: 0.04 });
      };
      for (let i = 0; i < 6; i++) spot((i / 6) * 6.283 + 0.3, 0.64, 0.18, 0.42, 0.115);
      for (let i = 0; i < 4; i++) spot((i / 4) * 6.283 + 0.95, 0.43, 0.38, 0.82, 0.085);
      for (let i = 0; i < 2; i++) spot(i * 3.14 + 0.5, 0.57, 0.29, 0.62, 0.06);
      spot(0, 0.03, 0.595, 0.05, 0.075);
      // 中蘑菇（从左侧歪出来）
      k.group({ p: [-0.5, 0, 0.26], r: [0.05, 0.4, -0.16] }, () => {
        k.add(lathe([[0.17, 0], [0.125, 0.04], [0.095, 0.16], [0.075, 0.36], [0.09, 0.46], [0.0, 0.48]], 10), C.cream, {}, { top: C.white, ao: 0.28 });
        k.add(lathe([[0.39, 0], [0.41, 0.035], [0.37, 0.12], [0.27, 0.24], [0.13, 0.32], [0.0, 0.35]], 12), C.coral, { p: [0, 0.42, 0] }, { top: C.autumnLight, ao: 0.26 });
        k.add(lathe([[0.34, 0], [0.2, 0.03], [0.0, 0.06]], 10), shade(C.cream, -0.06), { p: [0, 0.385, 0] }, { top: C.cream, ao: 0.2 });
        for (let i = 0; i < 3; i++) {
          const phi = i * 2.1 + 0.4;
          k.add(sph(1, 8, 6), C.cream, { p: [Math.cos(phi) * 0.33, 0.42 + 0.15, Math.sin(phi) * 0.33], r: tiltRot(0.5, phi), s: [0.075, 0.032, 0.075] }, { top: C.white, glow: true, ao: 0.04 });
        }
        k.add(sph(1, 8, 6), C.cream, { p: [0, 0.42 + 0.32, 0], r: [0, 0, 0], s: [0.06, 0.026, 0.06] }, { top: C.white, glow: true, ao: 0.04 });
      });
      // 小蘑菇（右侧）
      k.group({ p: [0.5, 0, 0.32], r: [0.04, 0.2, 0.14] }, () => {
        k.add(lathe([[0.1, 0], [0.075, 0.03], [0.055, 0.12], [0.06, 0.24], [0.0, 0.26]], 8), C.cream, {}, { top: C.white, ao: 0.28 });
        k.add(lathe([[0.23, 0], [0.245, 0.025], [0.2, 0.1], [0.11, 0.18], [0.0, 0.21]], 10), C.red, { p: [0, 0.22, 0] }, { top: C.coral, ao: 0.26 });
        k.add(sph(1, 6, 4), C.cream, { p: [0.1, 0.36, 0.08], r: tiltRot(0.5, 0.7), s: [0.05, 0.022, 0.05] }, { top: C.white, glow: true, ao: 0.04 });
        k.add(sph(1, 6, 4), C.cream, { p: [-0.08, 0.37, -0.06], r: tiltRot(0.5, 3.5), s: [0.045, 0.02, 0.045] }, { top: C.white, glow: true, ao: 0.04 });
      });
      // 土丘上的苔藓、草和小花
      k.add(lump(0.2, 21, 0.14, 2.4, 1), C.moss, { p: [-0.34, 0.1, -0.28], s: [1.25, 0.34, 1.0] }, { top: shade(C.moss, 0.16), ao: 0.2 });
      k.add(lump(0.16, 23, 0.14, 2.4, 1), C.moss, { p: [0.42, 0.08, -0.2], s: [1.2, 0.34, 1.0] }, { top: shade(C.moss, 0.16), ao: 0.2 });
      sprig(k, [-0.6, 0.06, 0.02], 3, 0.17);
      sprig(k, [0.62, 0.05, -0.04], 3, 0.15);
      mini(k, [-0.26, 0.14, 0.5], 0.13, C.white, C.yellow);
      mini(k, [0.26, 0.14, 0.52], 0.12, C.lemon, C.orange, 5);
    },
  },
  {
    id: 'nature_snowpile', name: '雪堆', cat: 'nature', size: [1, 1], price: { coin: 20 }, rarity: 1, level: 2, island: 'frost',
    desc: '堆积了一整夜的雪，松松软软像棉花糖。',
    build: (k) => {
      // 主雪堆 + 两侧的小雪包
      k.add(lump(0.42, 6, 0.1, 1.8, 3), C.snowShade, { p: [0.0, 0, -0.02], s: [1.08, 0.64, 1.04], b: true }, { top: C.snow, ao: 0.22 });
      k.add(lump(0.28, 9, 0.12, 2.0, 2), C.snowShade, { p: [-0.2, 0, 0.2], s: [1.05, 0.66, 1.0], b: true }, { top: C.snow, ao: 0.2, jit: 0.03 });
      k.add(lump(0.24, 13, 0.12, 2.2, 2), C.snow, { p: [0.22, 0, 0.24], s: [1.05, 0.62, 1.0], b: true }, { top: C.white, ao: 0.16, jit: 0.03 });
      // 顶上蓬起的一小团
      k.add(lump(0.21, 15, 0.12, 2.2, 1), C.snowShade, { p: [0.05, 0.3, -0.12], s: [1.1, 0.7, 1.0] }, { top: C.snow, ao: 0.1 });
      // 探出雪面的小石子
      k.add(lump(0.11, 19, 0.18, 2.4, 1), C.stone, { p: [-0.3, 0, 0.28], s: [1.1, 0.62, 1.0], b: true }, { top: C.stoneLight, ao: 0.3 });
      // 一根顶着雪的小枯枝 + 三颗红豆果
      k.add(tube([[0.18, 0.28, -0.18], [0.26, 0.46, -0.28], [0.28, 0.6, -0.3]], 0.016, 6, 5), C.woodDark, {}, { top: C.trunk, ao: 0.1 });
      k.add(tube([[0.24, 0.43, -0.26], [0.36, 0.51, -0.22], [0.42, 0.56, -0.2]], 0.013, 5, 4), C.woodDark, {}, { top: C.trunk, ao: 0.1 });
      for (const [x, y, z] of [[0.29, 0.64, -0.3], [0.43, 0.59, -0.2], [0.36, 0.53, -0.22]] as Array<[number, number, number]>) {
        k.add(sph(0.038, 6, 4), C.red, { p: [x, y, z] }, { top: C.coral });
      }
      // 枝上的一小撮雪 + 散落的小雪球
      for (const [x, y, z, r] of [[0.27, 0.58, -0.3, 0.05], [0.36, 0.52, -0.23, 0.042], [-0.06, 0.1, 0.4, 0.075], [0.36, 0.04, 0.2, 0.07]] as Array<[number, number, number, number]>) {
        k.add(sph(r, 6, 4), C.snow, { p: [x, y, z], s: [1, 0.7, 1] }, { top: C.white, ao: 0.08 });
      }
      // 雪里闪光的冰晶小碎片
      for (const [x, y, z, a] of [[0.3, 0.06, -0.04, 0.5], [-0.04, 0.42, -0.06, 2.0], [-0.34, 0.04, -0.08, 4.0]] as Array<[number, number, number, number]>) {
        k.add(lump(0.06, 30 + Math.round(a * 10), 0.2, 3, 0), C.iceLight, { p: [x, y, z], s: [1, 0.55, 1], r: [0.2, a, 0.2] }, { top: C.white, flat: true, jit: 0.05 });
      }
    },
  },
  {
    id: 'nature_ice_spire', name: '冰柱', cat: 'nature', size: [2, 2], price: { coin: 130, stone: 12 }, rarity: 2, level: 5, island: 'frost',
    desc: '冰柱从地里冒出来，清晨闪着淡蓝的光。',
    build: (k) => {
      // 冰雪基座 + 侧边小雪包
      k.add(lump(0.6, 4, 0.1, 2.0, 2), C.snowShade, { p: [0, 0, 0], s: [1.16, 0.3, 1.12], b: true }, { top: C.snow, ao: 0.2 });
      k.add(lump(0.26, 7, 0.12, 2.2, 2), C.snow, { p: [-0.48, 0, 0.4], s: [1.1, 0.5, 1.0], b: true }, { top: C.white, ao: 0.16 });
      // 中央主冰柱（六棱，flat）
      shard(k, [0.0, 0.06, -0.06], 0.05, 0.5, 0.27, 1.96, C.ice, C.iceLight);
      shard(k, [0.16, 0.04, -0.02], 0.17, 0.35, 0.19, 1.48, C.iceDark, C.ice);
      shard(k, [-0.18, 0.04, 0.02], 0.21, 2.6, 0.17, 1.28, C.ice, C.iceLight);
      // 外圈六根斜插的冰柱
      const ring: Array<[number, number, number, number, Col, Col]> = [
        [0.3, 0.34, 1.28, 0.19, C.iceDark, C.ice], [1.45, 0.32, 1.02, 0.17, C.ice, C.iceLight],
        [2.5, 0.37, 1.2, 0.18, C.sky, C.iceLight], [3.5, 0.31, 0.94, 0.16, C.iceDark, C.ice],
        [4.55, 0.36, 1.12, 0.17, C.ice, C.iceLight], [5.55, 0.33, 0.86, 0.15, C.ice, C.sky],
      ];
      for (const [phi, t, len, rad, col, top] of ring) shard(k, [Math.cos(phi) * 0.36, 0.04, Math.sin(phi) * 0.36], t, phi, rad, len, col, top);
      // 内圈四根中等冰柱
      for (let i = 0; i < 4; i++) {
        const phi = (i / 4) * 6.283 + 0.9;
        shard(k, [Math.cos(phi) * 0.2, 0.12, Math.sin(phi) * 0.2], 0.12 + (i % 2) * 0.14, phi, 0.11, 0.6 + (i % 2) * 0.22, i % 2 ? C.iceLight : C.ice, i % 2 ? C.white : C.iceLight);
      }
      // 贴地的小晶簇
      for (let i = 0; i < 7; i++) {
        const phi = (i / 7) * 6.283 + 0.2, rr = 0.52 + (i % 2) * 0.06;
        shard(k, [Math.cos(phi) * rr, 0.08, Math.sin(phi) * rr], 0.85 + (i % 2) * 0.25, phi, 0.055 + (i % 2) * 0.015, 0.22 + (i % 3) * 0.08, i % 2 ? C.ice : C.iceDark, C.iceLight);
      }
      // 基座上的雪团与碎冰
      for (const [x, y, z, r] of [[-0.3, 0.1, 0.34, 0.16], [0.34, 0.1, 0.32, 0.14], [-0.08, 0.12, -0.42, 0.15], [0.46, 0.08, -0.2, 0.12]] as Array<[number, number, number, number]>) {
        k.add(sph(r, 8, 6), C.snowShade, { p: [x, y, z], s: [1.1, 0.66, 1.05] }, { top: C.snow, ao: 0.14, jit: 0.04 });
      }
      for (const [x, z, a, s] of [[0.2, 0.5, 0.6, 0.1], [-0.5, -0.3, 2.2, 0.09], [0.52, 0.16, 4.0, 0.08], [-0.36, -0.5, 1.1, 0.08]] as Array<[number, number, number, number]>) {
        k.add(lump(s, 50 + Math.round(a * 10), 0.25, 3, 0), C.ice, { p: [x, 0.07, z], s: [1, 0.55, 1], r: [0.2, a, 0.15] }, { top: C.iceLight, flat: true, jit: 0.06 });
      }
    },
  },
  {
    id: 'nature_crystal', name: '水晶簇', cat: 'nature', size: [1, 1], rarity: 3, source: 'expedition',
    desc: '地底下睡醒的紫色水晶，夜里会发光。',
    build: (k) => {
      keepGlow(k);
      // 深色母岩（矮一些，让晶簇唱主角）
      k.add(lump(0.32, 7, 0.16, 2.2, 2), shade(C.slate, -0.12), { p: [0, 0, -0.02], s: [1.1, 0.52, 1.0], b: true }, { top: C.slate, ao: 0.34, jit: 0.06 });
      k.add(lump(0.14, 9, 0.18, 2.4, 1), shade(C.slate, -0.02), { p: [0.27, 0, 0.2], s: [1.1, 0.66, 1.0], b: true }, { top: C.slate, ao: 0.3 });
      k.add(lump(0.1, 11, 0.18, 2.4, 1), shade(C.slate, -0.2), { p: [-0.28, 0, 0.16], s: [1.1, 0.7, 1.0], b: true }, { top: C.slate, ao: 0.3 });
      // 中央两根主晶柱
      shard(k, [0.0, 0.1, -0.04], 0.05, 0.4, 0.115, 0.64, C.violet, C.lavender);
      shard(k, [0.03, 0.12, 0.0], 0.24, 2.2, 0.088, 0.5, C.lavender, C.white, { glow: true });
      // 外圈 6 根斜生的大晶体（3 根带 glow）
      const main: Array<[number, number, number, number, number, Col, Col, boolean]> = [
        [0.45, 0.4, 0.17, 0.5, 0.095, C.purple, C.lavender, true],
        [1.55, 0.44, 0.17, 0.42, 0.085, C.violet, C.lavender, false],
        [2.65, 0.38, 0.18, 0.52, 0.092, C.lavender, C.iceLight, true],
        [3.75, 0.46, 0.17, 0.38, 0.082, C.purple, C.lavender, false],
        [4.85, 0.4, 0.17, 0.46, 0.088, C.lavender, C.white, true],
        [5.85, 0.34, 0.15, 0.36, 0.078, C.purple, C.lavender, false],
      ];
      for (const [phi, t, rr, len, rad, col, top, gl] of main) shard(k, [Math.cos(phi) * rr, 0.11, Math.sin(phi) * rr], t, phi, rad, len, col, top, { glow: gl });
      // 后侧两根稍矮的晶体
      shard(k, [-0.12, 0.14, -0.12], 0.5, 3.5, 0.075, 0.36, C.violet, C.lavender);
      shard(k, [0.11, 0.14, -0.15], 0.42, 1.1, 0.07, 0.34, C.purple, C.lavender);
      // 贴地的小晶芽
      for (let i = 0; i < 6; i++) {
        const phi = (i / 6) * 6.283 + 0.4, rr = 0.22 + (i % 2) * 0.03;
        shard(k, [Math.cos(phi) * rr, 0.08, Math.sin(phi) * rr], 0.78 + (i % 2) * 0.2, phi, 0.045 + (i % 2) * 0.01, 0.12 + (i % 3) * 0.05, i % 2 ? C.purple : C.violet, C.lavender);
      }
      // 中心的发光核心 + 飘起的小光点
      k.add(sph(0.07, 6, 4), C.iceLight, { p: [0.0, 0.42, 0.0] }, { top: C.white, glow: true });
      for (const [x, y, z, r] of [[-0.2, 0.52, 0.12, 0.022], [0.24, 0.6, 0.1, 0.02], [0.04, 0.82, -0.06, 0.026], [-0.1, 0.66, -0.16, 0.018]] as Array<[number, number, number, number]>) {
        k.add(sph(r, 6, 4), C.lavender, { p: [x, y, z] }, { top: C.white, glow: true });
      }
    },
  },
  {
    id: 'nature_star_rock', name: '星陨石', cat: 'nature', size: [1, 1], rarity: 3, source: 'achievement',
    desc: '天上掉下来的小星星，还带着暖融融的光。',
    build: (k) => {
      keepGlow(k);
      const dark = shade(C.slate, -0.3), mid = shade(C.slate, -0.08);
      // 陨石本体：深色圆钝的石头 + 几块碎块 + 一圈焦土
      k.add(lump(0.42, 3, 0.1, 2.0, 2), shade(C.slate, -0.22), { p: [0, 0, 0], s: [1.14, 0.16, 1.1], b: true }, { top: mid, ao: 0.3 });
      k.add(lump(0.36, 5, 0.2, 2.2, 3), dark, { p: [0, 0, 0], s: [1.12, 0.84, 1.02], b: true }, { top: mid, ao: 0.4, jit: 0.06 });
      k.add(lump(0.18, 9, 0.2, 2.2, 2), shade(C.slate, -0.2), { p: [0.28, 0, 0.24], s: [1.0, 0.85, 1.0], b: true }, { top: mid, ao: 0.34, jit: 0.06 });
      k.add(lump(0.12, 12, 0.2, 2.4, 1), dark, { p: [-0.32, 0, 0.24], s: [1.05, 0.8, 1.0], b: true }, { top: mid, ao: 0.34 });
      // 陨石表面的小陨坑（深色凹点）
      for (const [x, y, z, s] of [[-0.18, 0.26, 0.33, 0.07], [0.2, 0.44, 0.27, 0.06], [-0.06, 0.5, 0.22, 0.05]] as Array<[number, number, number, number]>) {
        k.add(lump(s, 20 + Math.round(x * 100), 0.15, 3, 0), shade(C.slate, -0.46), { p: [x, y, z], s: [1, 0.55, 1] }, { top: shade(C.slate, -0.36), jit: 0.05 });
      }
      // 嵌在石头里的发光星星（星形挤出 + glow）
      const star = (R: number, p: V3, r: V3, col: Col, top: Col) => {
        k.add(extrude(starPts(5, R, R * 0.46), 0.07, 0.022), col, { p, r }, { top, glow: true, ao: 0.05 });
      };
      star(0.17, [-0.02, 0.36, 0.35], [0.08, 0, 0.12], C.gold, C.lemon);
      star(0.115, [0.08, 0.632, 0.02], [-1.45, 0.3, 0], C.gold, C.lemon);
      star(0.1, [0.35, 0.3, 0.14], [0, 0.95, 0.1], C.yellow, C.lemon);
      star(0.08, [-0.3, 0.28, 0.1], [0, -1.1, -0.1], C.gold, C.yellow);
      // 发光的熔岩纹
      for (const [x, y, z, r] of [[0.17, 0.2, 0.36, [0.2, 0.4, 0.7]], [-0.22, 0.42, 0.28, [0.3, -0.5, 0.4]], [0.05, 0.56, -0.24, [-0.8, 0.2, 0.2]]] as Array<[number, number, number, V3]>) {
        k.add(sph(1, 6, 4), C.gold, { p: [x, y, z], r, s: [0.02, 0.1, 0.026] }, { top: C.lemon, glow: true, ao: 0.03 });
      }
      // 星光碎屑（飘在石头周围）
      for (const [x, y, z, r] of [[0.16, 0.72, 0.2, 0.028], [-0.2, 0.62, 0.24, 0.022], [0.34, 0.56, -0.12, 0.02], [-0.12, 0.78, -0.12, 0.024], [0.02, 0.86, 0.06, 0.03]] as Array<[number, number, number, number]>) {
        k.add(sph(r, 6, 4), C.lemon, { p: [x, y, z] }, { top: C.white, glow: true });
      }
      // 脚边的两块小碎石
      k.add(lump(0.09, 31, 0.2, 2.4, 1), mid, { p: [0.34, 0, -0.34], s: [1.1, 0.75, 1.0], b: true }, { top: C.stoneDark, ao: 0.32 });
      k.add(lump(0.07, 33, 0.2, 2.4, 1), dark, { p: [-0.36, 0, -0.26], s: [1.1, 0.75, 1.0], b: true }, { top: C.slate, ao: 0.32 });
    },
  },
];
