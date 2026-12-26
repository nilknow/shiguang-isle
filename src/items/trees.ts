// 树木（15 件，多为 2×2）
// 约定：Y 轴向上，地面 y=0，模型正面朝 +Z；底部落在 y=0，树冠外探 ≤0.15。
// 顶点预算：2×2 ≤ 12000，1×1 ≤ 6000（预览页按非索引顶点计数）。
// 默认细分的 k.sph(20×14)=1560、k.lump(detail4)=1500、grassTuft=2100 都偏贵，
// 所以树冠/草丛统一走下面这些低一档细分的 helper，把顶点留给造型和细节。
import type { ItemDef } from './types';
import type { Kit, V3, Col } from '../gfx/geo';
import { sph, cyl, tor, lathe, tube, lump } from '../gfx/geo';
import { C, shade } from '../gfx/palette';
import { trunk, crown, grassTuft } from './parts';

// ---------------------------------------------------------------- 小工具
/** 一团树叶/花团：独立 top 渐变 + 底部压暗 + 明度抖动（seg 12 ≈ 504 顶点，seg 14 ≈ 756） */
function puff(k: Kit, p: V3, r: number, col: Col, top: Col, o: { s?: number | V3; seg?: number; jit?: number; ao?: number } = {}) {
  const seg = o.seg ?? 12;
  k.add(sph(r, seg, Math.max(8, seg - 4)), col, { p, s: o.s }, { top, ao: o.ao ?? 0.3, jit: o.jit ?? 0.1 });
}

/** 一根圆头细枝（tube + 末端小球）：能弯、顶点少（约 300~400） */
function limb(k: Kit, pts: V3[], r: number, col: Col, top: Col, o: { radial?: number; tubular?: number; tip?: boolean } = {}) {
  k.add(tube(pts, r, o.tubular ?? 8, o.radial ?? 6), col, {}, { top, ao: 0.22 });
  if (o.tip !== false) { const e = pts[pts.length - 1]; k.add(sph(r, 6, 4), top, { p: e }); }
}

/** 一片小扁叶（6×4 球 = 108 顶点）：p 中心，r 欧拉角，len/wid 为半长/半宽 */
function blade(k: Kit, p: V3, r: V3, len: number, wid: number, col: Col, top: Col, thick = 0.014) {
  k.add(sph(1, 6, 4), col, { p, r, s: [wid, thick, len] }, { top, ao: 0.12, jit: 0.08 });
}

/** 一小丛草：n 片弯叶（8×6 球 ≈ 240/片，比 grassTuft 的 420/片省很多） */
function sprig(k: Kit, p: V3, n = 4, h = 0.16, col: Col = C.grassDark, top: Col = C.grassLight) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + 0.5 + k.rnd() * 0.7;
    const hl = h * (0.75 + k.rnd() * 0.5) * 0.5;
    const tilt = 0.42 + k.rnd() * 0.35;
    const c = Math.cos(tilt), s = Math.sin(tilt);
    k.add(sph(1, 8, 6), col, { p: [p[0] + c * Math.sin(a) * hl, p[1] + s * hl, p[2] + c * Math.cos(a) * hl], r: [-tilt, a, 0], s: [0.03, 0.012, hl] }, { top, ao: 0.16, jit: 0.06 });
  }
}

/** 竖直晶柱朝 φ 方向倾斜 t 弧度的欧拉角 */
const tiltRot = (t: number, phi: number): V3 => [t * Math.sin(phi), 0, -t * Math.cos(phi)];

/** 六棱晶体（flat）：底部在 pos，沿 +Y 生长（约 144 顶点） */
function shard(k: Kit, pos: V3, t: number, phi: number, rad: number, h: number, col: Col, top: Col, o: { glow?: boolean } = {}) {
  k.group({ p: pos, r: tiltRot(t, phi) }, () => {
    k.add(lathe([[rad * 0.74, 0], [rad, h * 0.1], [rad * 0.9, h * 0.68], [rad * 0.5, h * 0.9], [0.004, h]], 6), col, {}, { top, ao: 0.18, glow: o.glow, flat: true, jit: 0.05 });
  });
}

/** 倾斜主干顶端的坐标 */
const topOf = (x: number, z: number, h: number, lean: number, yaw: number): V3 => [x - Math.sin(lean) * h * Math.cos(yaw), h * Math.cos(lean) - 0.05, z + Math.sin(lean) * h * Math.sin(yaw)];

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

export const trees: ItemDef[] = [
  {
    id: 'tree_round', name: '圆冠树', cat: 'tree', size: [2, 2], price: { coin: 80, wood: 4 }, rarity: 1, level: 1,
    desc: '树冠圆滚滚的，像一团绿色的云。',
    build: (k) => {
      trunk(k, 1.5, 0.24, 0.15);
      crown(k, [[0, 2.05, 0, 0.85], [0.5, 1.75, 0.12, 0.55], [-0.48, 1.8, -0.1, 0.56], [0.08, 1.7, -0.5, 0.52], [-0.1, 1.72, 0.5, 0.53], [0.04, 2.6, 0.02, 0.5]], C.leaf, C.leafLight);
      grassTuft(k, [0.3, 0, 0.2], 5, 0.16);
      grassTuft(k, [-0.25, 0, -0.2], 5, 0.14);
    },
  },
  {
    id: 'tree_pine', name: '松树', cat: 'tree', size: [2, 2], price: { coin: 90, wood: 6 }, rarity: 1, level: 2,
    desc: '一年四季都穿着深绿的外套。',
    build: (k) => {
      trunk(k, 0.9, 0.2, 0.14, C.trunkDark);
      // 根部三只小树瘤
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + 0.4;
        k.add(lump(0.14, 30 + i, 0.18, 2.2, 1), C.trunkDark, { p: [Math.cos(a) * 0.24, 0.085, Math.sin(a) * 0.24], s: [1.25, 0.6, 0.9], r: [0, -a, 0] }, { top: C.trunk, ao: 0.3 });
      }
      // 三层伞状针叶，层边缀一圈小针叶团（比原来少一档细分，省下 5000+ 顶点）
      const layers: Array<[number, number, number]> = [[0.95, 1.0, 0.7], [0.76, 0.95, 1.35], [0.55, 0.9, 2.0]];
      for (const [r, h, y] of layers) {
        k.add(lathe([[0.02, 0], [r * 0.9, 0.02], [r, 0.12], [r * 0.55, h * 0.6], [0.03, h]], 16), C.pineDark, { p: [0, y, 0] }, { top: C.pineLight, ao: 0.25 });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * 6.283 + y;
          k.add(sph(r * 0.24, 9, 7), C.pine, { p: [Math.cos(a) * r * 0.82, y + 0.14, Math.sin(a) * r * 0.82], s: [1, 0.7, 1] }, { top: C.pineLight, jit: 0.08 });
        }
      }
      grassTuft(k, [0.25, 0, 0.25], 4, 0.14, C.pineDark, C.pineLight);
    },
  },
  {
    id: 'tree_dead', name: '枯树', cat: 'tree', size: [1, 1], price: { coin: 60, wood: 4 }, rarity: 1, level: 2,
    desc: '光秃秃的枝桠上，悄悄冒出了一点新芽。',
    build: (k) => {
      const bark = C.trunk, barkD = C.trunkDark, barkL = shade(C.trunk, 0.14);
      // 树根：三只圆钝的根瘤
      for (const [a, rr, sd] of [[0.35, 0.2, 21], [2.3, 0.19, 22], [4.4, 0.19, 23]] as Array<[number, number, number]>) {
        k.add(lump(rr, sd, 0.16, 2.0, 1), barkD, { p: [Math.cos(a) * 0.24, 0.1, Math.sin(a) * 0.24], s: [1.3, 0.5, 0.85], r: [0, -a, 0] }, { top: bark, ao: 0.3 });
      }
      // 微微弯曲的主干（下粗上细）
      limb(k, [[0, 0, 0], [0.06, 0.45, 0.02], [-0.02, 0.95, 0.0]], 0.155, bark, barkL, { radial: 8, tubular: 8, tip: false });
      limb(k, [[-0.02, 0.9, 0.0], [0.05, 1.25, 0.0], [0.0, 1.6, 0.01]], 0.115, bark, barkL, { radial: 7, tubular: 7, tip: true });
      // 树洞：一圈凸起的树皮 + 深色椭圆（正面 +Z）
      k.add(lump(0.155, 31, 0.14, 2.4, 1), bark, { p: [0.0, 0.62, 0.085], s: [0.98, 1.38, 0.5] }, { top: barkL, jit: 0.05 });
      k.add(sph(0.1, 8, 6), shade(C.trunkDark, -0.56), { p: [0.0, 0.62, 0.136], s: [0.86, 1.36, 0.42] }, {});
      // 主枝：左右各一、前伸一枝、顶上两歧
      limb(k, [[-0.03, 1.02, 0], [-0.24, 1.22, 0.04], [-0.4, 1.52, 0.08]], 0.075, bark, barkL, { tubular: 6 });
      limb(k, [[-0.24, 1.22, 0.04], [-0.37, 1.38, 0.12], [-0.41, 1.6, 0.16]], 0.045, bark, barkL, { tubular: 6, radial: 5 });
      limb(k, [[0.03, 1.12, 0], [0.25, 1.33, -0.05], [0.42, 1.65, -0.1]], 0.075, bark, barkL, { tubular: 6 });
      limb(k, [[0.25, 1.33, -0.05], [0.34, 1.56, -0.03], [0.3, 1.82, -0.02]], 0.045, bark, barkL, { tubular: 6, radial: 5 });
      limb(k, [[0.0, 1.55, 0.01], [0.03, 1.95, 0.0], [-0.05, 2.3, 0.04]], 0.085, bark, barkL, { tubular: 7, radial: 6 });
      limb(k, [[0.02, 1.9, 0.0], [0.17, 2.1, 0.06], [0.19, 2.32, 0.07]], 0.046, bark, barkL, { tubular: 6, radial: 5 });
      limb(k, [[0.0, 1.24, 0.05], [0.1, 1.42, 0.22], [0.07, 1.66, 0.32]], 0.052, bark, barkL, { tubular: 6, radial: 5 });
      // 树瘤小结
      k.add(sph(0.055, 6, 4), bark, { p: [0.1, 0.95, 0.11], s: [1.1, 1.3, 0.8] }, { top: barkL });
      // 枯木逢春：顶端一点新芽
      blade(k, [0.075, 2.42, 0.02], [0.3, 0.7, 0.5], 0.055, 0.035, C.leaf, C.leafLight);
      blade(k, [0.03, 2.4, 0.03], [-0.25, -0.6, -0.5], 0.05, 0.03, C.leaf, C.leafLight);
      // 树脚的小蘑菇与草丛
      k.add(cyl(0.026, 0.034, 0.09, 6), C.cream, { p: [0.28, 0.045, 0.24] }, { top: C.white });
      k.add(sph(0.08, 8, 6), C.coral, { p: [0.28, 0.11, 0.24], s: [1, 0.6, 1] }, { top: C.red });
      sprig(k, [-0.3, 0, 0.26], 3, 0.14);
      sprig(k, [0.34, 0, -0.2], 2, 0.12);
    },
  },
  {
    id: 'tree_oak', name: '橡树', cat: 'tree', size: [2, 2], price: { coin: 140, wood: 8 }, rarity: 1, level: 3,
    desc: '风一吹，橡果就在枝头轻轻打转儿。',
    build: (k) => {
      const bark = shade(C.trunkDark, 0.06), barkL = C.trunk;
      // 粗壮的主干 + 板根
      k.add(lathe([[0.5, 0], [0.36, 0.07], [0.28, 0.28], [0.25, 0.95], [0.21, 1.75]], 16), bark, {}, { top: barkL, ao: 0.32 });
      for (const [a, rr, sd] of [[0.5, 0.26, 41], [2.3, 0.25, 42], [4.2, 0.25, 43]] as Array<[number, number, number]>) {
        k.add(lump(rr, sd, 0.16, 2.0, 1), bark, { p: [Math.cos(a) * 0.38, 0.14, Math.sin(a) * 0.38], s: [1.35, 0.52, 0.85], r: [0, -a, 0] }, { top: barkL, ao: 0.3 });
      }
      // 主干分出的三根大枝
      limb(k, [[-0.02, 1.22, 0.02], [-0.34, 1.8, 0.1], [-0.56, 2.2, 0.14]], 0.115, bark, barkL, { tip: false });
      limb(k, [[0.04, 1.28, -0.02], [0.38, 1.85, -0.08], [0.6, 2.25, -0.12]], 0.115, bark, barkL, { tip: false });
      limb(k, [[0, 1.42, 0.06], [0.06, 1.85, 0.3], [0.1, 2.08, 0.44]], 0.085, bark, barkL, { tip: false });
      // 树干正面的两道树皮沟
      k.add(tube([[-0.1, 0.3, 0.255], [-0.06, 0.72, 0.24], [-0.1, 1.15, 0.215]], 0.022, 5, 5), shade(C.trunkDark, -0.14), {}, {});
      k.add(tube([[0.12, 0.35, 0.245], [0.09, 0.7, 0.235], [0.13, 1.02, 0.21]], 0.02, 5, 5), shade(C.trunkDark, -0.14), {}, {});
      // 宽大的树冠（每团独立明暗，顶部提亮）
      puff(k, [0, 2.6, 0], 0.8, C.leafDark, C.leaf, { seg: 14 });
      puff(k, [-0.54, 2.42, 0.1], 0.58, C.leafDark, C.leaf, { seg: 12 });
      puff(k, [0.54, 2.45, -0.08], 0.57, C.leaf, C.leafLight, { seg: 12 });
      puff(k, [0.08, 2.4, 0.56], 0.53, C.leaf, C.leafLight, { seg: 12 });
      puff(k, [-0.1, 2.4, -0.56], 0.54, C.leafDark, C.leaf, { seg: 12 });
      puff(k, [-0.3, 2.86, 0.14], 0.48, C.leaf, C.leafLight, { seg: 12 });
      puff(k, [0.32, 2.84, -0.14], 0.46, C.leaf, C.leafLight, { seg: 12 });
      puff(k, [0.02, 2.98, 0.04], 0.42, C.leaf, C.leafLight, { seg: 10 });
      puff(k, [-0.36, 2.08, 0.3], 0.42, C.leafDark, C.leaf, { seg: 10 });
      puff(k, [0.36, 2.1, -0.3], 0.42, C.leafDark, C.leaf, { seg: 10 });
      // 挂在树冠下的橡果
      const acorn = (x: number, y: number, z: number) => {
        k.add(sph(0.085, 8, 6), C.woodLight, { p: [x, y, z], s: [1, 1.2, 1] }, { top: C.woodPale, ao: 0.22 });
        k.add(sph(0.085, 6, 4), C.woodDark, { p: [x, y + 0.075, z], s: [1.06, 0.5, 1.06] }, { top: C.wood });
      };
      acorn(-0.66, 1.94, 0.3); acorn(0.62, 1.96, 0.32); acorn(-0.18, 1.86, 0.62); acorn(0.3, 1.88, 0.58); acorn(-0.78, 2.16, 0.06);
      k.add(sph(0.07, 8, 6), C.woodLight, { p: [0.46, 0.06, 0.34], s: [1, 1.15, 1] }, { top: C.woodPale, ao: 0.28 });
      // 树脚的苔藓与小草
      k.add(lump(0.16, 47, 0.16, 2.2, 1), C.moss, { p: [0.2, 0.1, 0.26], s: [1.0, 0.55, 0.8] }, { top: shade(C.moss, 0.16), ao: 0.2 });
      sprig(k, [0.42, 0, 0.3], 4, 0.17);
      sprig(k, [-0.42, 0, 0.26], 3, 0.14);
    },
  },
  {
    id: 'tree_birch', name: '白桦', cat: 'tree', size: [2, 2], price: { coin: 120, wood: 6 }, rarity: 1, level: 3,
    desc: '白色树皮上爬满横纹，像谁写的悄悄话。',
    build: (k) => {
      const white = C.woodWhite, mark = shade(C.trunkDark, -0.2);
      // 三根微微外倾的白主干；每根带一圈深色横斑
      const stems: Array<{ x: number; z: number; h: number; r: number; lean: number; yaw: number; marks: Array<[number, number]> }> = [
        { x: 0.08, z: -0.04, h: 2.75, r: 0.105, lean: 0.075, yaw: 0.2, marks: [[0.34, 0.5], [0.62, 2.3], [0.95, -0.4], [1.28, 1.1], [1.58, 0.2], [1.85, 2.7]] },
        { x: -0.24, z: 0.14, h: 2.1, r: 0.085, lean: 0.2, yaw: 0.0, marks: [[0.3, 1.2], [0.7, -0.6], [1.1, 2.1], [1.45, 0.4], [1.7, 1.6]] },
        { x: 0.34, z: -0.14, h: 1.85, r: 0.075, lean: 0.22, yaw: Math.PI, marks: [[0.28, -0.9], [0.66, 0.9], [1.05, 2.6], [1.3, 0.1]] },
      ];
      for (const s of stems) {
        const prof: Array<[number, number]> = [[s.r * 1.5, 0], [s.r * 1.02, s.h * 0.05], [s.r * 0.86, s.h * 0.42], [s.r * 0.64, s.h * 0.8], [s.r * 0.4, s.h]];
        k.group({ p: [s.x, 0, s.z], r: [0, s.yaw, s.lean] }, () => {
          k.add(lathe(prof, 10), white, {}, { top: C.white, ao: 0.24, jit: 0.03 });
          for (const [yy, a] of s.marks) {
            const t = Math.min(1, yy / s.h);
            const rr = s.r * (1 - 0.45 * t) * 0.88;
            const w = 0.05 + k.rnd() * 0.045;
            k.add(sph(1, 6, 4), mark, { p: [Math.cos(a) * rr, yy, Math.sin(a) * rr], r: [0, a + Math.PI / 2, 0], s: [w, 0.021, 0.036] }, { jit: 0.2 });
          }
        });
      }
      const tA = topOf(0.08, -0.04, 2.75, 0.075, 0.2), tB = topOf(-0.24, 0.14, 2.1, 0.2, 0.0), tC = topOf(0.34, -0.14, 1.85, 0.22, Math.PI);
      // 几根探出树冠的细枝
      limb(k, [tA, [tA[0] - 0.2, tA[1] + 0.1, tA[2] + 0.14], [tA[0] - 0.32, tA[1] + 0.24, tA[2] + 0.2]], 0.022, mark, C.trunkDark, { tubular: 4, radial: 4, tip: false });
      limb(k, [tA, [tA[0] + 0.22, tA[1] + 0.04, tA[2] - 0.12], [tA[0] + 0.36, tA[1] + 0.14, tA[2] - 0.2]], 0.02, mark, C.trunkDark, { tubular: 4, radial: 4, tip: false });
      limb(k, [tB, [tB[0] - 0.14, tB[1] + 0.14, tB[2] + 0.1], [tB[0] - 0.22, tB[1] + 0.3, tB[2] + 0.16]], 0.02, mark, C.trunkDark, { tubular: 4, radial: 4, tip: false });
      limb(k, [tC, [tC[0] + 0.1, tC[1] + 0.12, tC[2] - 0.08], [tC[0] + 0.18, tC[1] + 0.28, tC[2] - 0.14]], 0.02, mark, C.trunkDark, { tubular: 4, radial: 4, tip: false });
      // 轻盈的浅绿树冠：三根主干顶端各顶一簇
      const lobes: Array<[number, number, number, number, Col, Col]> = [
        [tA[0], 2.98, 0.02, 0.5, C.leafLight, C.lime],
        [tA[0] - 0.26, 2.74, 0.16, 0.36, C.leafLight, C.lime],
        [tA[0] + 0.26, 2.76, 0.1, 0.34, C.leaf, C.leafLight],
        [tA[0] - 0.06, 2.56, -0.28, 0.34, C.leaf, C.leafLight],
        [tB[0], 2.16, 0.14, 0.42, C.leafLight, C.lime],
        [tB[0] + 0.2, 2.04, -0.16, 0.32, C.leaf, C.leafLight],
        [tB[0] - 0.06, 1.92, -0.06, 0.3, C.leaf, C.leafLight],
        [tC[0], 1.9, -0.12, 0.4, C.leafLight, C.lime],
        [tC[0] - 0.18, 1.82, 0.16, 0.3, C.leaf, C.leafLight],
      ];
      for (const [x, y, z, r, col, top] of lobes) puff(k, [x, y, z], r, col, top, { seg: r > 0.38 ? 12 : 10, jit: 0.11 });
      // 地上：草丛与两片落叶
      sprig(k, [-0.2, 0, 0.3], 4, 0.16);
      blade(k, [0.3, 0.015, 0.34], [0, 0.6, 0], 0.06, 0.04, C.autumnGold, C.yellow);
      blade(k, [0.4, 0.015, 0.26], [0, 2.1, 0], 0.055, 0.036, C.autumnGold, C.yellow);
      blade(k, [0.1, 0.015, 0.42], [0, -0.9, 0], 0.05, 0.034, C.lime, C.yellow);
    },
  },
  {
    id: 'tree_apple', name: '苹果树', cat: 'tree', size: [2, 2], price: { coin: 160, wood: 8 }, rarity: 2, level: 4,
    desc: '红彤彤的苹果压弯了枝，秋天来得正好。',
    build: (k) => {
      const bark = shade(C.trunk, -0.08), barkL = shade(C.trunk, 0.1);
      // 矮壮的主干 + 根瘤
      k.add(lathe([[0.42, 0], [0.3, 0.07], [0.22, 0.26], [0.2, 0.7], [0.17, 1.12]], 14), bark, {}, { top: barkL, ao: 0.32 });
      k.add(lump(0.22, 51, 0.16, 2.1, 1), bark, { p: [-0.28, 0.115, 0.16], s: [1.25, 0.5, 0.85], r: [0, 0.5, 0] }, { top: barkL, ao: 0.3 });
      k.add(lump(0.22, 52, 0.16, 2.1, 1), bark, { p: [0.3, 0.115, -0.12], s: [1.25, 0.5, 0.85], r: [0, -0.4, 0] }, { top: barkL, ao: 0.3 });
      // 分叉的两根主枝
      limb(k, [[-0.03, 0.98, 0], [-0.26, 1.42, 0.04], [-0.4, 1.82, 0.08]], 0.115, bark, barkL, { tubular: 6, tip: false });
      limb(k, [[0.03, 1.0, 0], [0.28, 1.45, -0.04], [0.42, 1.86, -0.08]], 0.115, bark, barkL, { tubular: 6, tip: false });
      // 树干上的树皮纹
      k.add(tube([[-0.08, 0.3, 0.21], [-0.04, 0.62, 0.2], [-0.07, 0.95, 0.175]], 0.02, 4, 5), shade(C.trunk, -0.24), {}, {});
      // 圆润饱满的树冠
      puff(k, [0, 2.32, 0.02], 0.72, C.leafDark, C.leaf, { seg: 14 });
      puff(k, [-0.5, 2.14, 0.14], 0.52, C.leaf, C.leafLight, { seg: 12 });
      puff(k, [0.5, 2.18, -0.1], 0.52, C.leaf, C.leafLight, { seg: 12 });
      puff(k, [0.08, 2.04, 0.5], 0.5, C.leafDark, C.leaf, { seg: 12 });
      puff(k, [-0.04, 2.06, -0.52], 0.5, C.leafDark, C.leaf, { seg: 12 });
      puff(k, [-0.27, 2.72, 0.1], 0.46, C.leaf, C.leafLight, { seg: 12 });
      puff(k, [0.3, 2.7, -0.1], 0.45, C.leaf, C.leafLight, { seg: 12 });
      puff(k, [0.0, 2.86, 0.02], 0.4, C.leaf, C.leafLight, { seg: 10 });
      // 挂满枝头的红苹果
      const apple = (x: number, y: number, z: number, hang = true) => {
        k.add(sph(0.1, 8, 6), C.red, { p: [x, y, z], s: [1, 0.94, 1] }, { top: C.coral, ao: 0.24, jit: 0.05 });
        if (hang) {
          k.add(cyl(0.008, 0.012, 0.08, 5), C.woodDark, { p: [x, y + 0.12, z] }, {});
          blade(k, [x + 0.05, y + 0.13, z + 0.01], [0.35, 0.7, 0.4], 0.048, 0.042, C.leaf, C.leafLight);
        }
      };
      apple(-0.91, 1.96, 0.44); apple(0.91, 2.05, 0.19); apple(0.43, 1.94, 0.84); apple(0.08, 1.8, 0.96);
      apple(0.16, 2.68, 0.64); apple(-0.44, 2.78, 0.55); apple(0.5, 2.8, 0.3); apple(-0.68, 1.8, 0.54); apple(0.66, 1.84, 0.26);
      // 地上的落果 + 草丛
      apple(0.44, 0.09, 0.38, false); apple(-0.34, 0.09, 0.42, false);
      sprig(k, [-0.12, 0, 0.38], 3, 0.15);
    },
  },
  {
    id: 'tree_palm', name: '椰子树', cat: 'tree', size: [2, 2], price: { coin: 150, wood: 6 }, rarity: 2, level: 4, place: 'beach',
    desc: '海风一吹，椰叶就开始沙沙地打拍子。',
    build: (k) => {
      // 沙滩小土包 + 两颗小石子
      k.add(lump(0.56, 5, 0.1, 1.8, 2), C.sandDark, { p: [-0.1, 0, 0.02], s: [1.22, 0.24, 1.1], b: true }, { top: C.sand, ao: 0.2 });
      k.add(lump(0.1, 8, 0.2, 2.4, 1), C.stone, { p: [0.4, 0.06, 0.3], s: [1.1, 0.7, 1.0] }, { top: C.stoneLight, ao: 0.25 });
      k.add(lump(0.07, 9, 0.2, 2.4, 1), C.stoneDark, { p: [0.5, 0.06, 0.14], s: [1.1, 0.7, 1.0] }, { top: C.stone, ao: 0.25 });
      // 弯曲的树干
      const trunkPts: V3[] = [[-0.34, 0, 0], [-0.33, 0.42, 0.03], [-0.26, 0.9, 0.05], [-0.12, 1.42, 0.04], [0.02, 1.92, 0.01], [0.09, 2.42, -0.03], [0.05, 2.86, -0.04]];
      k.add(tube(trunkPts, 0.135, 16, 7), C.trunk, {}, { top: shade(C.trunk, 0.18), ao: 0.3, jit: 0.03 });
      // 树干上的环状叶痕
      const rings: Array<[number, number, number]> = [[-0.328, 0.46, 0.03], [-0.25, 0.96, 0.05], [-0.105, 1.46, 0.04], [0.035, 1.96, 0.01], [0.088, 2.42, -0.03]];
      for (const [x, y, z] of rings) k.add(tor(0.15, 0.034, 4, 10), C.trunkDark, { p: [x, y, z], r: [Math.PI / 2, 0, 0] }, { top: shade(C.trunk, 0.04) });
      // 叶冠基座
      k.add(sph(0.21, 10, 8), C.leafDark, { p: [0.05, 2.9, -0.04], s: [1, 0.86, 1] }, { top: C.leaf, ao: 0.2 });
      // 椰叶：沿下垂的弧线分三段（每段一片扁椭球叶片）
      const top: V3 = [0.05, 2.9, -0.04];
      const frond = (yaw: number, len: number, lift: number) => {
        let x = top[0], y = top[1], z = top[2], p = lift;
        for (let j = 0; j < 3; j++) {
          const sl = len * (j === 0 ? 0.36 : j === 1 ? 0.36 : 0.3);
          const c = Math.cos(p), sn = Math.sin(p);
          const nx = x + Math.sin(yaw) * c * sl, ny = y + sn * sl, nz = z + Math.cos(yaw) * c * sl;
          k.add(sph(1, j === 2 ? 7 : 8, j === 2 ? 5 : 6), j === 0 ? C.leafDark : C.leaf, { p: [(x + nx) / 2, (y + ny) / 2, (z + nz) / 2], r: [-p, yaw, 0], s: [0.2 - j * 0.045, 0.03, sl * 0.66] }, { top: C.leafLight, ao: 0.14, jit: 0.08 });
          x = nx; y = ny; z = nz;
          p -= 0.52 + j * 0.1;
        }
      };
      // 下圈 5 片下垂的大叶 + 上圈 4 片挺立的叶
      for (let i = 0; i < 5; i++) frond((i / 5) * 6.283 + 0.35, 0.98, 0.3);
      for (let i = 0; i < 4; i++) frond((i / 4) * 6.283 + 1.05, 0.86, 0.86);
      // 树冠下的椰子（正面一颗带三个小眼）
      k.add(sph(0.115, 8, 6), C.woodDark, { p: [0.22, 2.68, 0.08], s: [1, 1.05, 1] }, { top: C.wood, ao: 0.2, jit: 0.05 });
      k.add(sph(0.115, 8, 6), C.woodDark, { p: [0.01, 2.64, 0.19], s: [1, 1.05, 1] }, { top: C.wood, ao: 0.2 });
      k.add(sph(0.11, 8, 6), C.woodDark, { p: [-0.1, 2.7, 0.05], s: [1, 1.05, 1] }, { top: C.wood, ao: 0.2 });
      for (const [dx, dy] of [[-0.035, 0.02], [0.03, 0.035], [0.0, -0.035]] as Array<[number, number]>) k.add(sph(0.018, 6, 4), shade(C.woodDark, -0.35), { p: [0.01 + dx, 2.64 + dy, 0.29] });
      // 树下的一簇小草
      sprig(k, [-0.3, 0.06, 0.28], 3, 0.15, C.grassDark, C.grassLight);
    },
  },
  {
    id: 'tree_bamboo_grove', name: '竹林', cat: 'tree', size: [2, 2], price: { coin: 160, wood: 10 }, rarity: 2, level: 5,
    desc: '风穿过竹林，沙沙声比闹钟温柔多了。',
    build: (k) => {
      // 土丘
      k.add(lump(0.62, 3, 0.1, 2.0, 2), C.soilDark, { p: [0, 0, 0], s: [1.1, 0.2, 1.05], b: true }, { top: C.soil, ao: 0.28 });
      // 竹竿：逐节略鼓的旋转体；叶簇长在竿顶
      const culm = (x: number, z: number, h: number, r: number, lean: number, yaw: number, col: Col, top: Col, leafN: number) => {
        const nodes = Math.max(4, Math.round(h / 0.95));
        const pts: Array<[number, number]> = [[r * 1.3, 0], [r * 1.05, 0.07]];
        for (let i = 0; i < nodes; i++) {
          const y0 = 0.07 + (i * (h - 0.1)) / nodes, seg = (h - 0.1) / nodes;
          pts.push([r * 0.97, y0 + seg * 0.5], [r * 1.3, y0 + seg - 0.05], [r * 1.02, y0 + seg - 0.02]);
        }
        pts.push([r * 0.8, h], [0.004, h]);
        k.group({ p: [x, 0, z], r: [0, yaw, lean] }, () => {
          k.add(lathe(pts, 7), col, {}, { top, ao: 0.28, jit: 0.05 });
          // 竿顶的叶簇：hl 为半长，叶根贴着竹竿、叶尖朝外斜伸
          for (let j = 0; j < leafN; j++) {
            const a = j * 2.05 + 0.5, yy = h - 0.05 - j * 0.15;
            const hl = 0.19 + k.rnd() * 0.045, tilt = -0.02 + (j % 4) * 0.2;
            const c = Math.cos(tilt), sn = Math.sin(tilt), rr = r * 1.05;
            const dirx = Math.cos(a), dirz = Math.sin(a);
            k.add(sph(1, 8, 5), col, { p: [dirx * (rr + c * hl), yy + sn * hl, dirz * (rr + c * hl)], r: [-tilt, Math.PI / 2 - a, 0], s: [0.082, 0.015, hl] }, { top, ao: 0.12, jit: 0.1 });
          }
        });
      };
      const out = (x: number, z: number) => Math.PI - Math.atan2(z, x);
      culm(-0.34, 0.08, 3.55, 0.068, 0.055, out(-0.34, 0.08), C.bambooDark, C.bamboo, 5);
      culm(0.02, -0.2, 3.3, 0.062, 0.05, out(0.02, -0.2), C.bamboo, C.lime, 4);
      culm(0.3, 0.24, 3.1, 0.06, 0.09, out(0.3, 0.24), C.bamboo, C.lime, 4);
      culm(0.42, -0.12, 2.75, 0.056, 0.08, out(0.42, -0.12), C.bambooDark, C.bamboo, 4);
      culm(-0.16, 0.36, 2.6, 0.055, 0.06, out(-0.16, 0.36), C.bamboo, C.lime, 3);
      culm(0.12, 0.04, 3.45, 0.066, 0.03, 2.6, C.bamboo, C.lime, 5);
      culm(-0.46, -0.2, 2.45, 0.054, 0.06, out(-0.46, -0.2), C.bambooDark, C.bamboo, 3);
      // 雨后春笋：一只尖尖的小竹笋 + 两片笋壳叶
      k.add(lathe([[0.11, 0], [0.1, 0.06], [0.07, 0.18], [0.03, 0.28], [0.004, 0.34]], 9), C.bambooDark, { p: [-0.02, 0.06, 0.42] }, { top: C.olive, ao: 0.25, jit: 0.05 });
      blade(k, [-0.04, 0.16, 0.5], [0.9, 0.3, 0.2], 0.09, 0.05, C.woodDark, C.autumnBrown);
      blade(k, [0.06, 0.2, 0.46], [0.7, 2.4, 0.5], 0.08, 0.045, C.wood, C.woodLight);
      // 土丘上的落叶
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.3, rr = 0.3 + (i % 3) * 0.1;
        blade(k, [Math.cos(a) * rr, 0.065, Math.sin(a) * rr], [0.15, a, 0.1], 0.07, 0.036, C.bambooDark, C.bamboo);
      }
    },
  },
  {
    id: 'tree_peach', name: '桃树', cat: 'tree', size: [2, 2], price: { coin: 170, wood: 8 }, rarity: 2, level: 6,
    desc: '枝头挂着粉嫩的桃子，连风都变甜了。',
    build: (k) => {
      const bark = shade(C.trunk, -0.04), barkL = shade(C.trunk, 0.12);
      // 矮主干 + 根瘤
      k.add(lathe([[0.36, 0], [0.26, 0.07], [0.19, 0.24], [0.17, 0.55], [0.16, 0.82]], 14), bark, {}, { top: barkL, ao: 0.3 });
      k.add(lump(0.2, 61, 0.16, 2.0, 1), bark, { p: [-0.25, 0.095, 0.14], s: [1.2, 0.5, 0.85], r: [0, 0.4, 0] }, { top: barkL, ao: 0.3 });
      k.add(lump(0.2, 62, 0.16, 2.0, 1), bark, { p: [0.26, 0.095, -0.12], s: [1.2, 0.5, 0.85], r: [0, -0.5, 0] }, { top: barkL, ao: 0.3 });
      // 四根张开的主枝（形成杯状树形，枝干可见）
      limb(k, [[-0.02, 0.72, 0], [-0.28, 1.15, 0.05], [-0.46, 1.68, 0.1], [-0.52, 2.05, 0.12]], 0.095, bark, barkL, { tubular: 8, tip: false });
      limb(k, [[0.02, 0.74, 0], [0.3, 1.18, -0.04], [0.48, 1.7, -0.08], [0.54, 2.08, -0.1]], 0.095, bark, barkL, { tubular: 8, tip: false });
      limb(k, [[0, 0.78, 0.04], [0.04, 1.25, 0.28], [0.0, 1.75, 0.44]], 0.08, bark, barkL, { tubular: 8, tip: false });
      limb(k, [[0, 0.8, -0.04], [-0.02, 1.3, -0.3], [0.02, 1.72, -0.42]], 0.075, bark, barkL, { tubular: 8, tip: false });
      // 桃花团（粉白）与新叶团（嫩绿）穿插
      puff(k, [-0.46, 2.26, 0.1], 0.5, C.pink, C.sakuraLight, { seg: 12 });
      puff(k, [0.48, 2.28, -0.06], 0.48, C.pink, C.sakuraLight, { seg: 12 });
      puff(k, [0.02, 2.2, 0.42], 0.44, C.leaf, C.leafLight, { seg: 12 });
      puff(k, [0.0, 2.22, -0.42], 0.44, C.sakura, C.sakuraLight, { seg: 12 });
      puff(k, [0.02, 2.62, 0.02], 0.44, C.pink, C.sakuraLight, { seg: 12 });
      puff(k, [-0.26, 2.5, 0.26], 0.36, C.leaf, C.leafLight, { seg: 10 });
      puff(k, [0.28, 2.46, -0.2], 0.36, C.sakura, C.sakuraLight, { seg: 10 });
      puff(k, [0.16, 2.44, 0.36], 0.32, C.leaf, C.leafLight, { seg: 10 });
      puff(k, [-0.28, 2.46, -0.26], 0.34, C.sakuraDark, C.sakura, { seg: 10 });
      // 水蜜桃：粉橙渐变 + 一片小绿叶
      const peach = (x: number, y: number, z: number, leaf = true) => {
        k.add(sph(0.105, 8, 6), C.coral, { p: [x, y, z], s: [1, 1.06, 1] }, { top: C.sakuraLight, ao: 0.2, jit: 0.05 });
        if (leaf) blade(k, [x + 0.055, y + 0.11, z - 0.01], [0.25, 0.7, 0.5], 0.07, 0.04, C.leaf, C.leafLight);
      };
      peach(-0.73, 2.03, 0.45); peach(0.77, 2.09, 0.27); peach(0.09, 2.05, 0.82); peach(0.31, 1.98, 0.67);
      peach(-0.58, 1.98, 0.5); peach(0.6, 1.99, 0.3); peach(0.1, 2.66, 0.45);
      peach(0.36, 0.1, 0.42, false); peach(-0.3, 0.1, 0.44, false);
      // 枝头的小花点 + 地上的落瓣与小草
      for (const [x, y, z] of [[-0.2, 2.78, 0.32], [0.36, 2.62, 0.2], [-0.62, 2.5, 0.3], [0.68, 2.5, 0.05], [-0.05, 3.0, 0.1]] as Array<[number, number, number]>) {
        k.add(sph(0.065, 6, 4), C.sakuraLight, { p: [x, y, z], s: [1, 0.75, 1] }, { top: C.white, jit: 0.05 });
      }
      sprig(k, [-0.12, 0, 0.38], 4, 0.16);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.25 + 0.4;
        blade(k, [Math.cos(a) * 0.36, 0.015, Math.sin(a) * 0.38], [0, a, 0], 0.05, 0.034, C.sakura, C.sakuraLight);
      }
    },
  },
  {
    id: 'tree_willow', name: '垂柳', cat: 'tree', size: [2, 2], price: { coin: 180, wood: 10 }, rarity: 2, level: 6,
    desc: '柳条垂在水边，慢慢梳着长长的绿发。',
    build: (k) => {
      const bark = shade(C.trunkDark, 0.04), barkL = shade(C.trunk, 0.05);
      const tilt = 0.05;
      // 微微倾斜的粗树干
      k.group({ r: [0, 0, tilt] }, () => {
        k.add(lathe([[0.46, 0], [0.32, 0.07], [0.24, 0.28], [0.2, 0.9], [0.19, 1.65], [0.16, 2.05]], 14), bark, {}, { top: barkL, ao: 0.32 });
      });
      k.add(lump(0.19, 121, 0.16, 2.0, 1), bark, { p: [0.3, 0.1, 0.16], s: [1.25, 0.5, 0.85], r: [0, 0.5, 0] }, { top: barkL, ao: 0.3 });
      k.add(lump(0.18, 122, 0.16, 2.0, 1), bark, { p: [-0.08, 0.1, 0.26], s: [1.2, 0.5, 0.85], r: [0, -0.9, 0] }, { top: barkL, ao: 0.3 });
      const cx = -Math.sin(tilt) * 2.0;
      // 四根拱出的主枝
      limb(k, [[cx, 1.72, 0], [cx - 0.34, 2.1, 0.08], [cx - 0.56, 2.3, 0.12]], 0.085, bark, barkL, { tubular: 6, tip: false });
      limb(k, [[cx, 1.76, 0], [cx + 0.34, 2.12, -0.08], [cx + 0.56, 2.32, -0.12]], 0.085, bark, barkL, { tubular: 6, tip: false });
      limb(k, [[cx, 1.8, 0.02], [cx + 0.04, 2.12, 0.34], [cx + 0.06, 2.3, 0.54]], 0.075, bark, barkL, { tubular: 6, tip: false });
      limb(k, [[cx, 1.8, -0.02], [cx - 0.04, 2.14, -0.34], [cx - 0.06, 2.3, -0.54]], 0.075, bark, barkL, { tubular: 6, tip: false });
      // 树干正面的两道树皮沟 + 一块青苔
      k.add(tube([[-0.09 + cx * 0.4, 0.3, 0.225], [-0.08 + cx * 0.4, 0.8, 0.2], [-0.1 + cx * 0.4, 1.3, 0.175]], 0.02, 5, 5), shade(C.trunkDark, -0.16), {}, {});
      k.add(lump(0.15, 125, 0.16, 2.2, 1), C.moss, { p: [0.22, 0.1, 0.26], s: [1.0, 0.55, 0.8] }, { top: shade(C.moss, 0.16), ao: 0.2 });
      // 圆顶树冠
      const tx = -0.06;
      const lobes: Array<[number, number, number, number]> = [
        [tx, 2.56, 0, 0.62], [tx - 0.46, 2.36, 0.08, 0.5], [tx + 0.5, 2.38, -0.08, 0.5],
        [tx + 0.06, 2.32, 0.48, 0.47], [tx - 0.06, 2.34, -0.48, 0.47], [tx + 0.02, 2.9, 0.02, 0.42],
      ];
      for (const [x, y, z, r] of lobes) puff(k, [x, y, z], r, C.grass, C.lime, { seg: r > 0.45 ? 12 : 10, ao: 0.26, jit: 0.09 });
      // 垂下的柳条：外圈长、内圈短，长短错落，几乎垂到地面
      const strand = (x: number, z: number, yTop: number, yBot: number, rad: number, col: Col, seg = 8) => {
        const hl = (yTop - yBot) / 2;
        const dx = x - tx, dz = z;
        k.add(sph(1, seg, 6), col, { p: [x, yBot + hl, z], r: [-0.07 * Math.sign(dz) * Math.min(1, Math.abs(dz) * 2), 0, 0.07 * Math.sign(dx) * Math.min(1, Math.abs(dx) * 2)], s: [rad, hl, rad] }, { top: C.lime, ao: 0.26, jit: 0.12 });
      };
      // 外圈 10 根
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.283 + 0.2;
        const rr = 0.68 + (i % 2) * 0.06;
        const len = 1.42 + ((i * 37) % 5) * 0.07;
        strand(tx + Math.cos(a) * rr, Math.sin(a) * rr, 2.16, Math.max(0.36, 2.16 - len), 0.085 + (i % 3) * 0.01, i % 2 ? C.grass : shade(C.grass, -0.06));
      }
      // 内圈 6 根（略短）
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.283 + 0.75;
        const rr = 0.42;
        const len = 1.25 + (i % 3) * 0.1;
        strand(tx + Math.cos(a) * rr, Math.sin(a) * rr, 2.26, Math.max(0.5, 2.26 - len), 0.08, i % 2 ? shade(C.grass, 0.08) : C.grass);
      }
      sprig(k, [0.42, 0, 0.3], 4, 0.16);
      sprig(k, [-0.36, 0, 0.34], 3, 0.14);
    },
  },
  {
    id: 'tree_sakura', name: '樱花树', cat: 'tree', size: [2, 2], price: { coin: 200, wood: 10 }, rarity: 2, level: 7,
    desc: '风过的时候，粉色花瓣落在肩头。',
    build: (k) => {
      const bark = shade(C.trunkDark, -0.08), barkL = shade(C.trunk, -0.06);
      // 深色树干，微倾 + 板根
      k.group({ r: [0, 0, 0.05] }, () => {
        k.add(lathe([[0.44, 0], [0.3, 0.07], [0.23, 0.28], [0.19, 0.95], [0.17, 1.7], [0.14, 2.02]], 14), bark, {}, { top: barkL, ao: 0.32 });
      });
      k.add(lump(0.2, 71, 0.16, 2.0, 1), bark, { p: [0.24, 0.1, 0.16], s: [1.3, 0.5, 0.8], r: [0, 0.6, 0] }, { top: barkL, ao: 0.3 });
      k.add(lump(0.2, 72, 0.16, 2.0, 1), bark, { p: [-0.26, 0.1, -0.14], s: [1.3, 0.5, 0.8], r: [0, -0.5, 0] }, { top: barkL, ao: 0.3 });
      // 斜伸的枝
      limb(k, [[-0.04, 1.35, 0.02], [-0.36, 1.82, 0.1], [-0.56, 2.14, 0.14]], 0.09, bark, barkL, { tubular: 6, tip: false });
      limb(k, [[0.0, 1.4, -0.02], [0.36, 1.86, -0.1], [0.56, 2.18, -0.14]], 0.09, bark, barkL, { tubular: 6, tip: false });
      // 大树冠：粉色云朵
      puff(k, [0, 2.5, 0], 0.82, C.sakuraDark, C.sakura, { seg: 14 });
      puff(k, [-0.52, 2.34, 0.14], 0.6, C.sakura, C.sakuraLight, { seg: 12 });
      puff(k, [0.5, 2.38, -0.12], 0.58, C.sakura, C.sakuraLight, { seg: 12 });
      puff(k, [0.08, 2.3, 0.54], 0.55, C.sakuraDark, C.sakura, { seg: 12 });
      puff(k, [-0.08, 2.32, -0.55], 0.55, C.sakura, C.sakuraLight, { seg: 12 });
      puff(k, [-0.3, 2.9, 0.12], 0.48, C.sakura, C.sakuraLight, { seg: 12 });
      puff(k, [0.3, 2.88, -0.1], 0.46, C.sakura, C.sakuraLight, { seg: 12 });
      puff(k, [0.02, 3.0, 0.04], 0.38, C.pink, C.sakuraLight, { seg: 10 });
      // 花团：更浅的粉白小簇嵌在树冠表面
      const blossoms: Array<[number, number, number, number]> = [
        [-0.44, 2.76, 0.64, 0.24], [0.42, 2.62, 0.52, 0.22], [0.74, 2.52, 0.18, 0.21], [-0.76, 2.48, 0.38, 0.21],
        [0.14, 2.72, 0.74, 0.2], [-0.06, 3.02, 0.52, 0.2], [0.4, 3.06, 0.1, 0.19], [-0.5, 2.98, -0.08, 0.19],
      ];
      for (const [x, y, z, r] of blossoms) k.add(sph(r, 8, 6), C.sakuraLight, { p: [x, y, z], s: [1, 0.82, 1] }, { top: C.white, ao: 0.16, jit: 0.07 });
      // 地面铺一层粉白花瓣
      k.add(lump(0.5, 77, 0.3, 2.7, 2), C.sakuraLight, { p: [0.05, 0.015, 0.06], s: [1.48, 0.055, 1.36] }, { top: C.pink, ao: 0.08, jit: 0.05 });
      // 飘落的花瓣：空中 + 地上
      const petals: Array<[number, number, number]> = [
        [-0.86, 2.0, 0.42], [0.9, 1.72, 0.2], [0.5, 1.3, 0.7], [-0.32, 1.05, 0.78], [0.1, 1.55, 0.9],
        [-0.7, 1.2, -0.3], [0.74, 0.86, -0.42], [-0.5, 0.62, 0.56], [0.3, 0.42, 0.52], [-0.2, 0.36, -0.42],
        [0.52, 0.2, -0.1], [-0.62, 0.2, 0.12],
      ];
      for (const [x, y, z] of petals) blade(k, [x, y, z], [0.6 + k.rnd() * 0.9, k.rnd() * 6.28, 0.3 * (k.rnd() - 0.5)], 0.05, 0.035, C.sakura, C.sakuraLight, 0.01);
      sprig(k, [-0.44, 0, -0.3], 3, 0.14);
    },
  },
  {
    id: 'tree_maple', name: '枫树', cat: 'tree', size: [2, 2], price: { coin: 180, wood: 10 }, rarity: 2, level: 4, island: 'maple',
    desc: '捡一片枫叶夹进书里，留住整个秋天。',
    build: (k) => {
      const bark = shade(C.trunkDark, 0.02), barkL = shade(C.trunk, -0.02);
      // 细长的深色主干，微微弯曲
      k.group({ r: [0, 0, -0.05] }, () => {
        k.add(lathe([[0.3, 0], [0.2, 0.06], [0.14, 0.3], [0.12, 0.9], [0.1, 1.55]], 12), bark, {}, { top: barkL, ao: 0.32 });
      });
      k.add(lump(0.17, 81, 0.16, 2.0, 1), bark, { p: [0.16, 0.085, 0.12], s: [1.3, 0.5, 0.8], r: [0, 0.6, 0] }, { top: barkL, ao: 0.3 });
      k.add(lump(0.17, 82, 0.16, 2.0, 1), bark, { p: [-0.18, 0.085, -0.12], s: [1.3, 0.5, 0.8], r: [0, -0.5, 0] }, { top: barkL, ao: 0.3 });
      // 横向展开的枝，托起三层树冠
      limb(k, [[0, 1.15, 0], [-0.34, 1.42, 0.08], [-0.58, 1.72, 0.12]], 0.07, bark, barkL, { tubular: 6, tip: false });
      limb(k, [[0, 1.15, 0], [0.36, 1.44, -0.08], [0.58, 1.74, -0.1]], 0.07, bark, barkL, { tubular: 6, tip: false });
      limb(k, [[0, 1.42, 0], [0.03, 1.8, 0.02], [0.03, 2.14, 0.02]], 0.065, bark, barkL, { tubular: 6, tip: false });
      limb(k, [[0.02, 2.05, 0.01], [-0.24, 2.3, 0.04], [-0.38, 2.52, 0.06]], 0.052, bark, barkL, { tubular: 6, tip: false });
      limb(k, [[0.02, 2.05, 0.01], [0.24, 2.32, -0.04], [0.4, 2.54, -0.06]], 0.052, bark, barkL, { tubular: 6, tip: false });
      // 三层伞状红叶：下宽上窄，层与层之间露出枝干
      const tier = (lobes: Array<[number, number, number, number]>, col: Col, top: Col) => {
        for (const [x, y, z, r] of lobes) puff(k, [x, y, z], r, col, top, { seg: r > 0.42 ? 12 : 10, s: [1.12, 0.6, 1.12], jit: 0.11, ao: 0.26 });
      };
      tier([[0, 1.78, 0, 0.46], [-0.5, 1.72, 0.1, 0.48], [0.5, 1.74, -0.1, 0.48], [0.06, 1.7, 0.48, 0.43], [-0.06, 1.72, -0.48, 0.43]], C.autumnRed, C.autumn);
      tier([[0, 2.32, 0.01, 0.4], [-0.4, 2.3, 0.1, 0.42], [0.42, 2.32, -0.08, 0.42], [0.03, 2.28, 0.4, 0.35], [-0.02, 2.3, -0.4, 0.35]], C.autumnRed, C.autumnLight);
      tier([[0, 2.82, 0, 0.38], [-0.26, 2.84, 0.08, 0.34], [0.28, 2.86, -0.06, 0.32], [0.02, 2.98, 0.04, 0.3]], C.autumn, C.autumnGold);
      // 地面：薄薄一层落叶毯 + 散落的枫叶
      k.add(lump(0.46, 85, 0.3, 2.6, 1), C.autumnBrown, { p: [0.02, 0.055, 0.04], s: [1.5, 0.14, 1.35] }, { top: C.autumn, ao: 0.15, jit: 0.06 });
      const leafCols: Col[] = [C.autumnRed, C.autumn, C.autumnGold, C.yellow, C.autumnLight, C.orange];
      for (let i = 0; i < 12; i++) {
        const a = i * 1.15 + 0.3, rr = 0.14 + (i % 5) * 0.12;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        const tilt = 0.2 + rr * 0.55;
        const yy = 0.066 + 0.058 * Math.sqrt(Math.max(0, 1 - (rr / 0.62) ** 2)) + (i % 3) * 0.006;
        blade(k, [x, yy, z], [tilt * Math.sin(a), 0.4 * (i % 3), -tilt * Math.cos(a)], 0.075 + (i % 3) * 0.012, 0.055, leafCols[i % 6], leafCols[(i + 2) % 6]);
      }
      sprig(k, [-0.4, 0, -0.32], 3, 0.14);
      sprig(k, [0.44, 0, 0.28], 3, 0.13);
    },
  },
  {
    id: 'tree_ginkgo', name: '银杏', cat: 'tree', size: [2, 2], price: { coin: 190, wood: 10 }, rarity: 2, level: 5, island: 'maple',
    desc: '金黄的叶子落了一地，像铺了张软毯子。',
    build: (k) => {
      const bark = shade(C.trunkDark, 0.1), barkL = C.trunk;
      // 笔直的树干 + 根瘤
      k.add(lathe([[0.3, 0], [0.2, 0.07], [0.145, 0.3], [0.12, 1.0], [0.1, 1.75]], 14), bark, {}, { top: barkL, ao: 0.32 });
      k.add(lump(0.16, 91, 0.16, 2.0, 1), bark, { p: [0.16, 0.08, 0.1], s: [1.3, 0.5, 0.8], r: [0, 0.5, 0] }, { top: barkL, ao: 0.3 });
      k.add(lump(0.16, 92, 0.16, 2.0, 1), bark, { p: [-0.16, 0.08, -0.1], s: [1.3, 0.5, 0.8], r: [0, -0.5, 0] }, { top: barkL, ao: 0.3 });
      k.add(tube([[-0.05, 0.3, 0.15], [-0.02, 0.75, 0.13], [-0.05, 1.2, 0.11]], 0.02, 5, 5), shade(C.trunkDark, -0.16), {}, {});
      limb(k, [[0, 1.45, 0], [-0.2, 1.8, 0.06], [-0.3, 2.0, 0.08]], 0.06, bark, barkL, { tubular: 6, tip: false });
      limb(k, [[0, 1.5, 0], [0.2, 1.84, -0.06], [0.3, 2.04, -0.08]], 0.06, bark, barkL, { tubular: 6, tip: false });
      // 塔形椭圆树冠：自下而上收窄，通体金黄（上浅下深）
      const lobes: Array<[number, number, number, number, number]> = [
        [-0.26, 1.98, 0.08, 0.48, 12], [0.28, 2.0, -0.06, 0.46, 12], [0.02, 1.86, 0.3, 0.44, 10], [0.0, 1.9, -0.3, 0.44, 10],
        [0.0, 2.42, 0.02, 0.58, 12],
        [-0.3, 2.84, 0.08, 0.44, 10], [0.32, 2.82, -0.06, 0.42, 10], [0.02, 2.8, 0.26, 0.38, 10], [0.0, 2.78, -0.28, 0.38, 10],
        [0.02, 3.18, 0.0, 0.4, 12],
      ];
      for (const [x, y, z, r, seg] of lobes) {
        const low = y < 2.2;
        puff(k, [x, y, z], r, low ? C.autumnGold : C.yellow, low ? C.yellow : C.lemon, { seg, jit: 0.09, ao: 0.28 });
      }
      // 探出树冠的小扇叶
      for (let i = 0; i < 8; i++) {
        const a = i * 0.82 + 0.3, yy = 1.75 + i * 0.2, rr = 0.62 - (i % 3) * 0.08;
        blade(k, [Math.cos(a) * rr, yy, Math.sin(a) * rr], [-0.5 - k.rnd() * 0.5, Math.PI / 2 - a, 0], 0.075, 0.06, i % 2 ? C.yellow : C.autumnGold, C.lemon);
      }
      // 地上：金黄的落叶毯 + 散落的扇叶
      k.add(lump(0.46, 95, 0.3, 2.6, 1), C.autumnGold, { p: [0.02, 0.055, 0.04], s: [1.5, 0.14, 1.35] }, { top: C.yellow, ao: 0.16, jit: 0.06 });
      for (let i = 0; i < 9; i++) {
        const a = i * 1.05 + 0.5, rr = 0.16 + (i % 4) * 0.13;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr, tilt = 0.2 + rr * 0.55;
        const yy = 0.066 + 0.058 * Math.sqrt(Math.max(0, 1 - (rr / 0.62) ** 2)) + (i % 3) * 0.006;
        blade(k, [x, yy, z], [tilt * Math.sin(a), 0.5 * (i % 3), -tilt * Math.cos(a)], 0.07, 0.056, i % 2 ? C.autumnGold : C.yellow, C.lemon);
      }
      sprig(k, [-0.42, 0, -0.3], 3, 0.13);
    },
  },
  {
    id: 'tree_cedar', name: '雪松', cat: 'tree', size: [2, 2], price: { coin: 180, wood: 10 }, rarity: 2, level: 4, island: 'frost',
    desc: '厚厚的雪盖在枝头，它一动也不动。',
    build: (k) => {
      const bark = shade(C.trunkDark, 0.04), barkL = shade(C.trunk, -0.04);
      // 主干 + 根瘤
      k.add(lathe([[0.32, 0], [0.21, 0.07], [0.155, 0.35], [0.13, 0.95], [0.1, 1.55]], 14), bark, {}, { top: barkL, ao: 0.32 });
      k.add(lump(0.16, 101, 0.16, 2.0, 1), bark, { p: [0.17, 0.08, 0.12], s: [1.3, 0.5, 0.8], r: [0, 0.5, 0] }, { top: barkL, ao: 0.3 });
      k.add(lump(0.16, 102, 0.16, 2.0, 1), bark, { p: [-0.17, 0.08, -0.1], s: [1.3, 0.5, 0.8], r: [0, -0.5, 0] }, { top: barkL, ao: 0.3 });
      // 五层下披的树冠（塔形，上小下大），每层盖一层积雪
      const tiers: Array<[number, number]> = [[0.95, 0.88], [0.8, 1.42], [0.64, 1.92], [0.47, 2.38], [0.31, 2.82]];
      tiers.forEach(([r, y], i) => {
        const h = r * 0.92;
        k.add(lathe([[r * 0.82, 0], [r, h * 0.1], [r * 0.92, h * 0.3], [r * 0.6, h * 0.62], [r * 0.27, h * 0.86], [0.02, h]], 14), i % 2 ? C.pine : C.pineDark, { p: [0, y, 0] }, { top: C.pineLight, ao: 0.3, jit: 0.06 });
        const sr = r * 0.98, sy = y + r * 0.12, sh = r * 0.72;
        k.add(lathe([[sr, 0], [sr, sh * 0.16], [sr * 0.8, sh * 0.45], [sr * 0.48, sh * 0.78], [0.02, sh]], 12), C.snowShade, { p: [0, sy, 0] }, { top: C.snow, ao: 0.1, jit: 0.04 });
      });
      // 塔尖的雪帽
      k.add(lathe([[0.24, 0], [0.2, 0.08], [0.11, 0.2], [0.02, 0.27]], 10), C.snow, { p: [0, 3.05, 0] }, { top: C.white, ao: 0.06 });
      // 枝头鼓起的积雪团
      const puffs: Array<[number, number, number, number]> = [
        [0.62, 1.24, 0.36, 0.15], [-0.6, 1.26, -0.42, 0.15], [0.42, 1.76, 0.3, 0.14], [-0.36, 1.8, -0.36, 0.14],
        [0.28, 2.26, 0.14, 0.12], [-0.2, 2.3, -0.22, 0.12], [0.12, 2.66, 0.1, 0.1], [-0.52, 1.3, 0.16, 0.13],
      ];
      for (const [x, y, z, r] of puffs) k.add(sph(r, 8, 6), C.snowShade, { p: [x, y, z], s: [1.1, 0.68, 1.05] }, { top: C.snow, ao: 0.12, jit: 0.05 });
      // 树脚雪堆
      k.add(lump(0.5, 105, 0.1, 2.0, 2), C.snowShade, { p: [0, 0, 0], s: [1.5, 0.3, 1.35], b: true }, { top: C.snow, ao: 0.18 });
      // 两颗挂在枝下的小松果
      k.add(sph(0.075, 6, 4), C.woodDark, { p: [0.54, 1.02, 0.48], s: [1, 1.35, 1] }, { top: C.wood });
      k.add(sph(0.065, 6, 4), C.woodDark, { p: [-0.4, 1.56, 0.5], s: [1, 1.35, 1] }, { top: C.wood });
    },
  },
  {
    id: 'tree_ice', name: '冰晶树', cat: 'tree', size: [2, 2], rarity: 3, source: 'expedition', island: 'frost',
    desc: '呼出的白气结了霜，它却在夜里亮晶晶。',
    build: (k) => {
      keepGlow(k);
      // 雪地基座
      k.add(lump(0.56, 5, 0.1, 2.0, 2), C.snowShade, { p: [0, 0, 0], s: [1.3, 0.26, 1.2], b: true }, { top: C.snow, ao: 0.16 });
      // 六棱冰晶树干（flat）
      k.add(lathe([[0.44, 0], [0.27, 0.12], [0.16, 0.5], [0.135, 1.2], [0.17, 1.82], [0.07, 2.02]], 6), C.iceDark, {}, { top: C.ice, ao: 0.24, flat: true });
      // 树根的冰凌
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.283 + 0.45;
        shard(k, [Math.cos(a) * 0.25, 0.03, Math.sin(a) * 0.25], 0.8 + (i % 2) * 0.15, a, 0.085, 0.44 + (i % 2) * 0.14, i % 2 ? C.ice : C.iceDark, C.iceLight);
      }
      // 树干上斜生的小晶簇
      shard(k, [0.1, 0.72, 0.04], 0.75, 0.3, 0.07, 0.36, C.ice, C.iceLight);
      shard(k, [-0.11, 1.02, 0.02], 0.8, 2.9, 0.065, 0.34, C.iceLight, C.white, { glow: true });
      shard(k, [0.03, 1.3, -0.11], 0.7, 4.6, 0.06, 0.3, C.ice, C.iceLight);
      // 树冠：从树干顶端向外放射的晶枝
      const top: V3 = [0.02, 1.92, -0.02];
      shard(k, top, 0.06, 0.5, 0.17, 1.3, C.ice, C.iceLight);
      shard(k, [top[0] + 0.08, top[1] - 0.08, top[2] + 0.04], 0.3, 2.2, 0.12, 0.95, C.ice, C.iceLight, { glow: true });
      shard(k, [top[0] - 0.08, top[1] - 0.1, top[2] - 0.03], 0.32, 0.9, 0.11, 0.86, C.iceLight, C.white, { glow: true });
      for (let i = 0; i < 7; i++) {
        const phi = (i / 7) * 6.283 + 0.3, t = 0.62 + (i % 2) * 0.2, len = 0.82 + (i % 3) * 0.1, rad = 0.12 - (i % 2) * 0.015;
        shard(k, [top[0] + Math.cos(phi) * 0.1, top[1] - 0.12 - (i % 2) * 0.1, top[2] + Math.sin(phi) * 0.1], t, phi, rad, len, i % 3 === 0 ? C.iceLight : C.ice, i % 3 === 0 ? C.white : C.iceLight, { glow: i % 3 === 0 });
      }
      for (let i = 0; i < 6; i++) {
        const phi = (i / 6) * 6.283 + 0.85, t = 1.0 + (i % 2) * 0.16, len = 0.62 + (i % 2) * 0.14;
        shard(k, [top[0] + Math.cos(phi) * 0.12, top[1] - 0.36 - (i % 2) * 0.08, top[2] + Math.sin(phi) * 0.12], t, phi, 0.095, len, C.iceDark, C.ice, { glow: i % 3 === 1 });
      }
      // 树冠中心发光的心
      k.add(sph(0.24, 12, 8), C.iceLight, { p: [top[0], top[1] - 0.1, top[2]] }, { top: C.white, glow: true });
      // 垂下的发光冰凌
      for (let i = 0; i < 5; i++) {
        const phi = (i / 5) * 6.283 + 1.1, rr = 0.34 + (i % 2) * 0.1;
        shard(k, [top[0] + Math.cos(phi) * rr, top[1] - 0.16, top[2] + Math.sin(phi) * rr], Math.PI - 0.2, phi, 0.055, 0.32 + (i % 2) * 0.16, C.iceLight, C.white, { glow: true });
      }
      // 地面上的小冰晶与发光小点
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + 0.4;
        shard(k, [Math.cos(a) * 0.58, 0.05, Math.sin(a) * 0.52], 0.5 + (i % 2) * 0.5, a, 0.06, 0.2 + (i % 2) * 0.12, C.ice, C.iceLight);
      }
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.9;
        k.add(sph(0.04, 6, 4), C.iceLight, { p: [Math.cos(a) * 0.72, 0.09, Math.sin(a) * 0.68] }, { top: C.white, glow: true });
      }
    },
  },
];
