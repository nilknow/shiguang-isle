// 桥梁、水景与公共设施
import type { ItemDef } from './types';
import {
  box, sph, cyl, cone, tor, lathe, rcyl, disc, tube, capsuleTube, lump, extrude, starPts,
  type V3, type Col, type Xf, type AddOpts,
} from '../gfx/geo';
import { C, shade } from '../gfx/palette';

// ---- 本文件内的小工具 ----
/** 起伏的岩石：sx/sy/sz 为半轴（含 ±amp 起伏），y 为中心高度（让底部落在 y=0 时取 y = sy*(1+amp)） */
const rock = (k: { add: (g: ReturnType<typeof lump>, c: Col, xf?: Xf, o?: AddOpts) => unknown }, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: Col, top: Col, seed: number, d = 1, ry = 0, amp = 0.16, ao = 0.25) =>
  k.add(lump(1, seed, amp, 2.2, d), color, { p: [x, y, z], s: [sx, sy, sz] as V3, r: [0, ry, 0] }, { top, ao, jit: 0.05 });
/** 一朵贴地小花（4 瓣 + 花心，540 顶点） */
const miniFlower = (k: { add: (g: ReturnType<typeof sph>, c: Col, xf?: Xf, o?: AddOpts) => unknown }, x: number, y: number, z: number, r: number, color: number, center: number = C.yellow, petals = 4) => {
  for (let i = 0; i < petals; i++) {
    const a = 0.4 + (i / petals) * Math.PI * 2;
    k.add(sph(1, 6, 4), color, { p: [x + Math.cos(a) * r * 0.7, y, z + Math.sin(a) * r * 0.7], r: [0, -a, 0], s: [r * 1.1, r * 0.36, r * 0.68] as V3 }, { top: shade(color, 0.16) });
  }
  k.add(sph(1, 6, 4), center, { p: [x, y + r * 0.08, z], s: [r * 0.5, r * 0.34, r * 0.5] as V3 }, { top: shade(center, 0.2) });
};
/** 一片平贴的小枫叶（薄挤出五角星，108 顶点） */
const flatLeaf = (k: { add: (g: ReturnType<typeof extrude>, c: Col, xf?: Xf, o?: AddOpts) => unknown }, x: number, y: number, z: number, R: number, yaw: number, color: number) =>
  k.add(extrude(starPts(5, R, R * 0.46, 0), 0.018, 0), color, { p: [x, y, z], r: [-Math.PI / 2, yaw, 0] }, { flat: true, jit: 0.08, top: shade(color, 0.12) });

export const waters: ItemDef[] = [
  {
    id: 'bridge_wood', name: '木拱桥', cat: 'water', size: [3, 1], place: 'water', price: { coin: 220, wood: 30 }, rarity: 2, level: 2,
    desc: '小河上的木桥，走过去就是另一片天地。',
    build: (k) => {
      const L = 3, n = 10;
      const yAt = (x: number) => 0.06 + 0.24 * (1 - (x / (L / 2)) ** 2);
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + (i + 0.5) * (L / n);
        const slope = Math.atan2(yAt(x + 0.02) - yAt(x - 0.02), 0.04);
        k.add(box(L / n - 0.016, 0.055, 0.9, 0.02, 1), i % 3 === 2 ? shade(C.wood, -0.04) : C.wood, { p: [x, yAt(x) - 0.022, 0], r: [0, 0, slope] }, { top: C.woodLight, jit: 0.1 });
      }
      for (const z of [-0.38, 0.38]) {
        const low: V3[] = [], top: V3[] = [];
        for (let i = 0; i <= 8; i++) { const x = -1.46 + (2.92 * i) / 8; low.push([x, yAt(x) - 0.055, z]); top.push([x, yAt(x) + 0.43, z]); }
        k.add(capsuleTube(low, 0.042, 12, 4), C.woodDark, {}, { top: C.wood, ao: 0.2 });
        k.add(capsuleTube(top, 0.038, 12, 4), C.woodLight, {}, { top: C.woodPale });
        for (const x of [-1.42, 0, 1.42]) {
          k.add(box(0.085, 0.58, 0.085, 0.025, 1), C.woodDark, { p: [x, yAt(x) - 0.085, z], b: true }, { top: C.wood });
          k.add(sph(0.062, 7, 5), C.woodLight, { p: [x, yAt(x) + 0.515, z] }, { top: C.woodPale });
        }
      }
      // 桥墩伸到水面以下
      for (const x of [-0.85, 0.85]) for (const z of [-0.34, 0.34]) k.add(cyl(0.06, 0.075, 0.9, 8), C.trunkDark, { p: [x, -0.25, z] }, { top: C.woodDark, ao: 0.3 });
    },
  },
  {
    id: 'bridge_long', name: '长木桥', cat: 'water', size: [5, 1], place: 'water', price: { coin: 380, wood: 50 }, rarity: 2, level: 5,
    desc: '慢悠悠走过长桥，把风景看个够。',
    build: (k) => {
      // 16 块桥面板
      for (let i = 0; i < 16; i++) {
        const x = -2.5 + (i + 0.5) * 0.3125;
        k.add(box(0.295, 0.055, 0.9, 0.02, 1), i % 4 === 1 ? shade(C.wood, 0.06) : C.wood, { p: [x, 0.046, 0] }, { top: C.woodLight, jit: 0.1 });
      }
      // 两根纵梁
      for (const z of [-0.3, 0.3]) k.add(box(4.94, 0.08, 0.1, 0.02, 1), C.woodDark, { p: [0, 0.04, z] }, { top: C.wood, ao: 0.2 });
      // 栏杆：立柱 + 上下横梁
      for (const z of [-0.42, 0.42]) {
        for (const x of [-2.32, -0.78, 0.78, 2.32]) {
          k.add(cyl(0.048, 0.06, 0.5, 7), C.woodDark, { p: [x, 0.07, z], b: true }, { top: C.wood });
          k.add(sph(0.068, 7, 5), C.woodLight, { p: [x, 0.585, z] }, { top: C.woodPale });
        }
        k.add(box(4.8, 0.065, 0.085, 0.025, 1), C.wood, { p: [0, 0.5, z] }, { top: C.woodLight });
        k.add(box(4.8, 0.045, 0.055, 0.02, 1), C.woodDark, { p: [0, 0.3, z] }, { top: C.wood });
      }
      // 中段的垂挂缆绳
      k.add(tube([[-0.78, 0.46, 0.42], [-0.4, 0.36, 0.42], [0, 0.33, 0.42], [0.4, 0.36, 0.42], [0.78, 0.46, 0.42]], 0.024, 12, 4), C.woodPale, {}, { top: C.sand });
      // 三组桥墩：伸到 y=-0.7
      for (const x of [-1.6, 0, 1.6]) {
        for (const z of [-0.32, 0.32]) k.add(cyl(0.08, 0.1, 0.84, 8), C.trunkDark, { p: [x, -0.28, z] }, { top: C.woodDark, ao: 0.3 });
        k.add(box(0.12, 0.11, 0.88, 0.03, 1), C.woodDark, { p: [x, 0.02, 0] }, { top: C.wood, ao: 0.2 });
      }
    },
  },
  {
    id: 'bridge_stone', name: '石拱桥', cat: 'water', size: [3, 2], place: 'water', price: { coin: 420, stone: 60 }, rarity: 2, level: 6,
    desc: '桥洞里藏着回声，桥上看夕阳最美。',
    build: (k) => {
      const L = 3;
      const yAt = (x: number) => 0.06 + 0.46 * Math.max(0, 1 - (x / (L / 2)) ** 2);
      // 拱形桥面石板
      for (let i = 0; i < 8; i++) {
        const x = -L / 2 + (i + 0.5) * 0.375;
        const slope = Math.atan2(yAt(x + 0.02) - yAt(x - 0.02), 0.04);
        k.add(box(0.368, 0.085, 1.46, 0.03, 1), i % 2 ? C.stone : shade(C.stone, 0.08), { p: [x, yAt(x) - 0.0425, 0], r: [0, 0, slope] }, { top: C.stoneLight, jit: 0.05 });
      }
      // 两侧带拱洞的桥身墙（挤出成型）
      const yTop = (x: number) => yAt(x) - 0.045;
      const wallPts: Array<[number, number]> = [[-1.5, 0], [-1.0, 0]];
      for (let i = 1; i <= 8; i++) { const t = Math.PI - (i / 9) * Math.PI; wallPts.push([Math.cos(t) * 1.0, Math.sin(t) * 0.27]); }
      wallPts.push([1.0, 0], [1.5, 0], [1.5, yTop(1.5)]);
      for (let i = 1; i <= 8; i++) { const x = 1.5 - i * 0.1875; wallPts.push([x, Math.max(0.02, yTop(x))]); }
      for (const z of [-0.86, 0.86]) {
        k.add(extrude(wallPts, 0.14, 0.03), C.rock, { p: [0, 0, z] }, { top: C.stoneLight, ao: 0.22 });
      }
      // 拱洞里的石肋
      for (let i = 0; i < 5; i++) {
        const t = ((i + 0.5) / 5) * Math.PI;
        const x = Math.cos(t) * 0.93, y = Math.sin(t) * 0.25;
        k.add(box(0.12, 0.12, 1.72, 0.03, 1), C.stone, { p: [x, y, 0], r: [0, 0, t - Math.PI / 2] }, { top: C.stoneLight, ao: 0.25, jit: 0.04 });
      }
      // 拱券描边
      for (const z of [-0.94, 0.94]) {
        const pts: V3[] = [];
        for (let i = 0; i <= 8; i++) { const t = (i / 8) * Math.PI; pts.push([Math.cos(t) * 1.03, Math.sin(t) * 0.28 - 0.01, z]); }
        k.add(capsuleTube(pts, 0.052, 10, 4), C.stoneLight, {}, { top: C.cream });
      }
      // 栏杆：圆石柱 + 石球 + 弧形扶手
      for (const z of [-0.86, 0.86]) {
        for (const x of [-1.36, -0.46, 0.46, 1.36]) {
          k.add(cyl(0.066, 0.078, 0.33, 7), C.stoneLight, { p: [x, yAt(x) - 0.03, z], b: true }, { top: C.cream, ao: 0.15 });
          k.add(sph(0.076, 6, 5), C.cream, { p: [x, yAt(x) + 0.31, z] }, { top: C.white });
        }
        const pts: V3[] = [];
        for (let i = 0; i <= 6; i++) { const x = -1.4 + (2.8 * i) / 6; pts.push([x, yAt(x) + 0.315, z]); }
        k.add(capsuleTube(pts, 0.045, 12, 4), C.stoneLight, {}, { top: C.cream });
      }
      // 两端的石桥台（伸到 y=-0.7）
      for (const x of [-1.34, 1.34]) k.add(box(0.3, 0.78, 1.92, 0.06, 1), C.stone, { p: [x, -0.7, 0], b: true }, { top: C.stoneLight, ao: 0.3, jit: 0.04 });
    },
  },
  {
    id: 'bridge_red', name: '红栏桥', cat: 'water', size: [3, 1], place: 'water', island: 'maple', price: { coin: 480, wood: 50 }, rarity: 3, level: 7,
    desc: '朱红栏杆映着水，像走进一幅画。',
    build: (k) => {
      const yAt = (x: number) => 0.06 + 0.16 * (1 - (x / 1.5) ** 2);
      // 微微拱起的木桥面
      for (let i = 0; i < 10; i++) {
        const x = -1.35 + i * 0.3;
        const slope = Math.atan2(yAt(x + 0.02) - yAt(x - 0.02), 0.04);
        k.add(box(0.292, 0.055, 0.9, 0.02, 1), i % 2 ? shade(C.wood, 0.05) : C.wood, { p: [x, yAt(x) - 0.022, 0], r: [0, 0, slope] }, { top: C.woodLight, jit: 0.08 });
      }
      // 桥面两侧的弧形边梁
      for (const z of [-0.42, 0.42]) {
        const pts: V3[] = [];
        for (let i = 0; i <= 8; i++) { const x = -1.41 + (2.82 * i) / 8; pts.push([x, yAt(x) - 0.045, z]); }
        k.add(capsuleTube(pts, 0.05, 10, 4), C.woodDark, {}, { top: C.wood, ao: 0.2 });
      }
      // 朱红立柱 + 金色拟宝珠
      for (const z of [-0.38, 0.38]) {
        for (const x of [-1.42, -0.47, 0.47, 1.42]) {
          k.add(box(0.09, 0.56, 0.09, 0.025, 1), C.doorRed, { p: [x, yAt(x) - 0.08, z], b: true }, { top: shade(C.doorRed, 0.14) });
          k.add(lathe([[0.05, 0], [0.076, 0.025], [0.07, 0.055], [0.04, 0.085], [0.018, 0.11], [0, 0.13]], 7), C.gold, { p: [x, yAt(x) + 0.47, z] }, { top: shade(C.gold, 0.25), ao: 0.15 });
        }
        const pts: V3[] = [];
        for (let i = 0; i <= 6; i++) { const x = -1.4 + (2.8 * i) / 6; pts.push([x, yAt(x) + 0.4, z]); }
        k.add(capsuleTube(pts, 0.042, 12, 4), C.doorRed, {}, { top: shade(C.doorRed, 0.2) });
        // 立柱之间的矮横档
        const low: V3[] = [];
        for (let i = 0; i <= 4; i++) { const x = -1.32 + (2.64 * i) / 4; low.push([x, yAt(x) + 0.15, z]); }
        k.add(tube(low, 0.026, 6, 4), shade(C.doorRed, -0.08), {}, { top: C.doorRed });
      }
      // 两组桥墩：伸到 y=-0.7
      for (const x of [-0.85, 0.85]) {
        for (const z of [-0.3, 0.3]) k.add(cyl(0.07, 0.085, 0.84, 8), C.trunkDark, { p: [x, -0.28, z] }, { top: C.woodDark, ao: 0.3 });
        k.add(box(0.12, 0.1, 0.9, 0.03, 1), C.woodDark, { p: [x, 0.03, 0] }, { top: C.wood, ao: 0.2 });
      }
    },
  },
  {
    id: 'bridge_ice', name: '冰桥', cat: 'water', size: [3, 1], place: 'water', island: 'frost', price: { coin: 460, wood: 40 }, rarity: 3, level: 6,
    desc: '踩着清透的冰桥过河，咯吱咯吱响。',
    build: (k) => {
      const yAt = (x: number) => 0.06 + 0.26 * (1 - (x / 1.5) ** 2);
      // 分段的冰晶桥面（平面着色）
      for (let i = 0; i < 8; i++) {
        const x = -1.5 + (i + 0.5) * 0.375;
        const slope = Math.atan2(yAt(x + 0.02) - yAt(x - 0.02), 0.04);
        k.add(box(0.36, 0.12, 0.88, 0.05, 1), i % 2 ? shade(C.ice, 0.08) : C.ice, { p: [x, yAt(x) - 0.06, 0], r: [0, 0, slope] }, { top: C.iceLight, flat: true, jit: 0.05 });
      }
      // 桥身下层的厚冰块
      for (let i = 1; i <= 6; i++) {
        const x = -1.5 + (i + 0.5) * 0.375;
        const slope = Math.atan2(yAt(x + 0.02) - yAt(x - 0.02), 0.04);
        k.add(box(0.42, 0.19, 0.9, 0.06, 1), C.iceDark, { p: [x, yAt(x) - 0.17, 0], r: [0, 0, slope] }, { top: C.ice, flat: true, jit: 0.04 });
      }
      // 两端的冰柱桥墩：伸到 y=-0.7
      for (const x of [-1.3, 1.3]) for (const z of [-0.3, 0.3]) {
        k.add(box(0.26, 0.76, 0.26, 0.04, 1), C.iceDark, { p: [x, -0.73, z], b: true }, { top: C.ice, flat: true, jit: 0.04 });
        k.add(lump(1, 81 + Math.round(x * 7 + z * 3), 0.16, 2.2, 1), C.ice, { p: [x, 0.045, z * 1.15], s: [0.13, 0.07, 0.11] as V3 }, { top: C.iceLight, flat: true });
      }
      // 桥头冰晶簇（两颗带微光）
      for (const x of [-1.35, 1.35]) for (const z of [-0.34, 0.34]) {
        k.add(cone(0.1, 0.42, 5), C.iceLight, { p: [x, 0.07, z], b: true, r: [z * 0.45, 0, -x * 0.16] }, { top: C.white, flat: true });
        k.add(cone(0.06, 0.24, 5), C.ice, { p: [x * 0.95, 0.065, z * 0.66], b: true, r: [-z * 0.4, 0, x * 0.2] }, { top: C.iceLight, flat: true });
      }
      // 桥面上的积雪（压扁的雪片）
      for (const [x, z, sx, sz] of [[-0.54, 0.04, 0.17, 0.33], [0.0, -0.03, 0.155, 0.35], [0.56, 0.03, 0.165, 0.32]] as Array<[number, number, number, number]>) {
        k.add(lump(1, 91 + Math.round(x * 10), 0.3, 2.3, 1), C.snow, { p: [x, yAt(x) + 0.008, z], s: [sx, 0.016, sz] as V3, r: [0, 0.25, 0] }, { top: C.white, jit: 0.02 });
      }
      // 桥洞下的冰凌
      for (const z of [-0.34, 0.34]) for (const x of [-0.75, 0.0, 0.72]) {
        k.add(cone(0.032, 0.15, 5), C.white, { p: [x, yAt(x) - 0.21, z], r: [Math.PI, 0, 0] }, { top: C.iceLight, flat: true });
      }
      // 冰面闪光点
      for (const [x, z] of [[-0.86, -0.28], [0.3, 0.3], [0.86, -0.26], [-0.2, -0.3]] as Array<[number, number]>) {
        k.add(sph(1, 6, 4), C.iceLight, { p: [x, yAt(x) + 0.016, z], s: [0.028, 0.016, 0.028] as V3 }, { top: C.white, glow: true });
      }
    },
  },
  {
    id: 'water_pond', name: '小池塘', cat: 'water', size: [2, 2], place: 'ground', price: { coin: 120, wood: 10 }, rarity: 1, level: 2,
    desc: '锦鲤绕着荷叶，偷听岸边悄悄话。',
    build: (k) => {
      // 草地底座
      k.add(box(1.98, 0.05, 1.98, 0.2, 1), C.grassDark, { b: true }, { top: C.grass, ao: 0.2 });
      // 水面（深→浅两层）
      k.add(rcyl(0.8, 0.86, 0.075, 0.03, 20), C.waterDeep, { p: [0, 0.055, 0], s: [1, 1, 0.82] as V3 }, { top: C.water });
      k.add(rcyl(0.5, 0.55, 0.072, 0.03, 16), C.water, { p: [0.04, 0.059, 0.02], s: [1, 1, 0.8] as V3 }, { top: C.sky });
      // 水面高光
      for (const pts of [
        [[-0.45, 0.133, -0.12], [-0.52, 0.133, -0.04], [-0.5, 0.133, 0.06]],
        [[0.3, 0.133, 0.3], [0.4, 0.133, 0.32], [0.48, 0.133, 0.27]],
        [[-0.05, 0.133, 0.2], [0.02, 0.133, 0.24], [0.1, 0.133, 0.22]],
      ] as V3[][]) k.add(tube(pts, 0.013, 8, 4), C.white, {}, { top: C.iceLight });
      // 锦鲤涟漪
      k.add(tor(0.14, 0.013, 4, 12), C.iceLight, { p: [0.26, 0.135, -0.15], r: [Math.PI / 2, 0, 0], s: [1, 0.8, 1] as V3 }, { top: C.white });
      k.add(tor(0.085, 0.011, 4, 12), C.iceLight, { p: [0.26, 0.135, -0.15], r: [Math.PI / 2, 0, 0], s: [1, 0.8, 1] as V3 }, { top: C.white });
      // 围边石（椭圆石圈）
      const cols = [C.stone, C.rock, C.stoneLight, C.stoneDark, C.pebble];
      for (let i = 0; i < 13; i++) {
        const a = 0.22 + (i / 13) * Math.PI * 2;
        const sx = 0.155 + k.rnd() * 0.03, sy = 0.085 + k.rnd() * 0.028, sz = 0.15 + k.rnd() * 0.025;
        const col = cols[i % cols.length];
        const base = col === C.stoneDark ? shade(col, 0.08) : col;
        k.add(lump(1, 101 + i, 0.16, 2.3, 1), base, { p: [Math.cos(a) * 0.78, 0.035, Math.sin(a) * 0.66], b: true, s: [sx, sy, sz] as V3, r: [0, -a, 0] }, { top: shade(col, 0.24), ao: 0.22, jit: 0.07 });
      }
      // 石圈上叠放的 3 块小石
      for (const [a, s] of [[0.75, 0.72], [2.75, 0.62], [4.6, 0.68]] as Array<[number, number]>) {
        k.add(lump(1, 131 + Math.round(a * 10), 0.16, 2.3, 1), C.stoneLight, { p: [Math.cos(a) * 0.76, 0.165, Math.sin(a) * 0.64], b: true, s: [0.13 * s, 0.075 * s, 0.12 * s] as V3, r: [0, -a, 0] }, { top: C.cream, ao: 0.15, jit: 0.06 });
      }
      // 石缝青苔 + 岸边小草与小花
      for (const [a, s] of [[0.3, 1], [1.6, 0.85], [3.4, 0.95]] as Array<[number, number]>) {
        k.add(lump(1, 141 + Math.round(a * 10), 0.2, 2.4, 1), C.moss, { p: [Math.cos(a) * 0.83, 0.17, Math.sin(a) * 0.7], s: [0.085 * s, 0.028, 0.075 * s] as V3, r: [0, -a, 0] }, { top: C.grassLight });
      }
      for (const [a, h] of [[0.55, 0.24], [0.72, 0.18], [2.2, 0.22], [2.36, 0.17], [3.72, 0.2], [5.2, 0.2]] as Array<[number, number]>) {
        k.add(cone(0.026, h, 5), C.grassDark, { p: [Math.cos(a) * 0.8, 0.16, Math.sin(a) * 0.68], b: true, r: [0.18, a, 0] }, { top: C.grassLight });
      }
      miniFlower(k, -0.76, 0.255, 0.26, 0.04, C.sakura, C.yellow);
      miniFlower(k, -0.82, 0.25, 0.12, 0.032, C.white, C.yellow);
      // 荷叶（4 片）+ 荷花 + 花苞
      const pads: Array<[number, number, number, number]> = [[0.3, 0.17, 0.16, 0.3], [0.48, -0.1, 0.115, 1.4], [-0.3, 0.22, 0.14, 2.1], [-0.14, -0.3, 0.13, 0.7], [-0.46, -0.06, 0.1, 2.8]];
      for (const [x, z, r, yaw] of pads) k.add(cyl(r, r, 0.016, 10), C.leaf, { p: [x, 0.133, z], r: [0, yaw, 0] }, { top: C.leafLight, jit: 0.06 });
      // 荷花
      k.radial(6, (i, a) => k.add(sph(1, 6, 4), C.pink, { p: [0.3 + Math.cos(a) * 0.055, 0.16, 0.17 + Math.sin(a) * 0.055], r: [-0.55, -a, 0], s: [0.034, 0.018, 0.058] as V3 }, { top: C.sakuraLight }));
      k.add(sph(1, 6, 4), C.yellow, { p: [0.3, 0.168, 0.17], s: [0.032, 0.026, 0.032] as V3 }, { top: C.lemon });
      k.add(sph(1, 7, 5), C.sakuraDark, { p: [-0.14, 0.172, -0.3], s: [0.045, 0.062, 0.045] as V3 }, { top: C.pink });
      // 两条锦鲤（半浮在水面）
      const koi = (x: number, z: number, yaw: number, scale: number, col: number, patch: number) => {
        k.group({ p: [x, 0.137, z], r: [0, yaw, 0], s: scale }, () => {
          k.add(sph(1, 8, 6), col, { s: [0.1, 0.034, 0.046] as V3 }, { top: shade(col, 0.16) });
          k.add(cone(0.05, 0.085, 5), col, { p: [-0.115, 0, 0], r: [0, 0, Math.PI / 2] }, { top: shade(col, 0.2), flat: true });
          k.add(sph(1, 6, 4), patch, { p: [0.02, 0.02, 0], s: [0.045, 0.018, 0.032] as V3 }, { top: shade(patch, 0.2) });
          k.add(sph(1, 5, 4), shade(col, -0.06), { p: [-0.01, 0.034, 0], s: [0.036, 0.022, 0.008] as V3 }, {});
        });
      };
      koi(0.27, -0.16, 0.5, 1.0, C.coral, C.white);
      koi(-0.33, 0.02, -0.95, 0.82, C.white, C.red);
    },
  },
  {
    id: 'water_well', name: '水井', cat: 'water', size: [1, 1], price: { coin: 180, wood: 24 }, rarity: 1, level: 3,
    desc: '摇一摇辘轳，打上来一桶清凉。',
    build: (k) => {
      // 石砌井壁 + 井水
      k.add(lathe([[0.34, 0], [0.41, 0.03], [0.41, 0.43], [0.375, 0.50], [0.31, 0.50], [0.29, 0.42], [0, 0.42]], 14), C.stone, {}, { top: C.stoneLight, ao: 0.25, jit: 0.04 });
      k.add(disc(0.295, 0.02, 0.008, 12), C.waterDeep, { p: [0, 0.405, 0] }, { top: C.water });
      k.add(tor(0.34, 0.06, 5, 14), C.stoneLight, { p: [0, 0.50, 0], r: [Math.PI / 2, 0, 0] }, { top: C.cream, ao: 0.15 });
      // 井壁外侧的凸石
      const stones: Array<[number, number, number]> = [[0.55, 0.2, C.stone], [1.65, 0.35, C.stoneLight], [2.7, 0.16, C.rock], [3.75, 0.32, C.stone], [4.85, 0.22, C.stoneLight]];
      let si = 0;
      for (const [a, y, col] of stones) {
        const base = col === C.rock ? shade(C.rock, 0.1) : col;
        k.add(lump(1, 151 + si++, 0.16, 2.4, 1), base, { p: [Math.cos(a) * 0.43, y, Math.sin(a) * 0.43], r: [0, -a, 0], s: [0.05, 0.075, 0.095] as V3 }, { top: shade(col, 0.2), ao: 0.15, jit: 0.08 });
      }
      // 井脚的青苔
      k.add(lump(1, 161, 0.2, 2.4, 1), C.moss, { p: [-0.36, 0.1, 0.22], r: [0, 2.6, 0], s: [0.05, 0.085, 0.085] as V3 }, { top: C.grassLight });
      // 两根木柱 + 横梁 + 人字小顶
      for (const x of [-0.37, 0.37]) k.add(box(0.075, 1.0, 0.075, 0.02, 1), C.woodDark, { p: [x, 0, 0], b: true }, { top: C.wood });
      k.add(box(0.86, 0.07, 0.07, 0.02, 1), C.woodDark, { p: [0, 0.965, 0] }, { top: C.wood });
      for (const s of [-1, 1]) k.add(box(0.98, 0.055, 0.42, 0.03, 1), C.roofRed, { p: [0, 1.11, s * 0.175], r: [s * 0.5, 0, 0] }, { top: shade(C.roofRed, 0.15), jit: 0.06 });
      k.add(cyl(0.05, 0.05, 0.86, 8), shade(C.roofRed, -0.12), { p: [0, 1.24, 0], r: [0, 0, Math.PI / 2] }, { top: C.roofRed });
      for (const x of [-0.43, 0.43]) k.add(sph(0.058, 7, 5), C.roofRed, { p: [x, 1.24, 0] }, { top: shade(C.roofRed, 0.2) });
      // 辘轳（卷筒 + 绳索 + 摇柄）
      k.add(cyl(0.065, 0.065, 0.72, 10), C.wood, { p: [0, 0.74, 0], r: [0, 0, Math.PI / 2] }, { top: C.woodLight });
      k.add(tor(0.068, 0.018, 4, 10), C.cream, { p: [-0.06, 0.74, 0], r: [0, Math.PI / 2, 0] }, { top: C.sand });
      k.add(tube([[0.35, 0.74, 0], [0.44, 0.74, 0], [0.44, 0.64, 0.04]], 0.02, 10, 4), C.iron, {}, { top: C.ironLight });
      k.add(cyl(0.028, 0.028, 0.13, 7), C.woodLight, { p: [0.44, 0.63, 0.09], r: [Math.PI / 2, 0, 0] }, { top: C.woodPale });
      // 绳 + 打水的小木桶
      k.add(cyl(0.013, 0.013, 0.12, 5), C.cream, { p: [0.1, 0.69, 0] }, { top: C.sand });
      k.add(lathe([[0.05, 0], [0.072, 0.10], [0.06, 0.10], [0.042, 0.018], [0, 0.018]], 10), C.wood, { p: [0.1, 0.535, 0] }, { top: C.woodLight });
      k.add(tube([[0.02, 0.628, 0], [0.05, 0.665, 0], [0.1, 0.678, 0], [0.15, 0.665, 0], [0.18, 0.628, 0]], 0.011, 8, 4), C.woodDark, {}, { top: C.wood });
      // 井脚小草
      k.add(cone(0.024, 0.1, 5), C.grassDark, { p: [0.31, 0, 0.3], b: true, r: [0.15, 2.8, 0] }, { top: C.grassLight });
    },
  },
  {
    id: 'water_streetlamp', name: '路灯', cat: 'water', size: [1, 1], price: { coin: 160, wood: 8 }, rarity: 1, level: 3,
    desc: '天黑时亮起暖黄的光，照着回家的路。',
    build: (k) => {
      // 铸铁底座 + 螺栓
      k.add(disc(0.17, 0.07, 0.025, 14), C.iron, {}, { top: C.ironLight, ao: 0.2 });
      for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; k.add(sph(1, 6, 4), C.ironLight, { p: [Math.cos(a) * 0.125, 0.068, Math.sin(a) * 0.125], s: [0.022, 0.014, 0.022] as V3 }, { top: C.silver }); }
      k.add(rcyl(0.105, 0.145, 0.08, 0.025, 14), C.iron, { p: [0, 0.07, 0] }, { top: C.ironLight });
      // 灯柱 + 两道箍环
      k.add(rcyl(0.036, 0.052, 1.02, 0.012, 10), C.iron, { p: [0, 0.145, 0] }, { top: C.ironLight });
      k.add(tor(0.052, 0.018, 4, 10), C.iron, { p: [0, 0.62, 0], r: [Math.PI / 2, 0, 0] }, { top: C.ironLight });
      k.add(tor(0.056, 0.02, 4, 10), C.iron, { p: [0, 1.14, 0], r: [Math.PI / 2, 0, 0] }, { top: C.ironLight });
      // 铁艺卷草托架
      for (const s of [-1, 1]) {
        k.add(capsuleTube([[s * 0.03, 1.12, 0], [s * 0.11, 1.17, 0], [s * 0.18, 1.29, 0], [s * 0.14, 1.41, 0], [s * 0.06, 1.44, 0]], 0.022, 10, 4), C.iron, {}, { top: C.ironLight });
        k.add(tor(0.036, 0.014, 4, 8), C.iron, { p: [s * 0.17, 1.35, 0], r: [0, 0, s * 0.5] }, { top: C.ironLight });
      }
      // 灯托杯
      k.add(lathe([[0.05, 0], [0.10, 0.015], [0.12, 0.05], [0.10, 0.062], [0.075, 0.045], [0, 0.03]], 10), C.iron, { p: [0, 1.405, 0] }, { top: C.ironLight });
      // 灯罩（发光）+ 灯芯
      k.add(lathe([[0.07, 0], [0.112, 0.04], [0.125, 0.16], [0.10, 0.245], [0.075, 0.26], [0, 0.26]], 10), C.lemon, { p: [0, 1.46, 0] }, { top: C.lantern, glow: true });
      k.add(sph(0.055, 8, 6), C.flame, { p: [0, 1.56, 0] }, { top: C.lemon, glow: true });
      // 灯罩 / 灯芯的主网格内胆：白天可见暖黄灯罩，发光通道开启时由外层发光罩接管
      k.add(lathe([[0.063, 0.004], [0.104, 0.04], [0.116, 0.16], [0.092, 0.24], [0.068, 0.254], [0, 0.254]], 8), C.lantern, { p: [0, 1.46, 0] }, { top: C.lemon });
      k.add(sph(0.05, 7, 5), C.flame, { p: [0, 1.56, 0] }, { top: C.lemon });
      // 笼骨 + 灯顶 + 顶珠
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; k.add(cyl(0.011, 0.011, 0.25, 5), C.iron, { p: [Math.cos(a) * 0.122, 1.59, Math.sin(a) * 0.122] }, { top: C.ironLight }); }
      k.add(tor(0.122, 0.012, 4, 12), C.iron, { p: [0, 1.62, 0], r: [Math.PI / 2, 0, 0] }, { top: C.ironLight });
      k.add(lathe([[0.17, 0], [0.14, 0.03], [0.075, 0.10], [0.032, 0.14], [0, 0.15]], 10), C.iron, { p: [0, 1.70, 0] }, { top: C.ironLight });
      k.add(sph(0.042, 7, 5), C.ironLight, { p: [0, 1.87, 0] }, { top: C.silver });
    },
  },
  {
    id: 'water_dock', name: '码头', cat: 'water', size: [2, 2], place: 'beach', price: { coin: 300, wood: 40 }, rarity: 2, level: 5,
    desc: '把缆绳系好，小船靠岸啦。',
    build: (k) => {
      // 8 块栈桥面板（沿 Z 伸向水面）
      for (let i = 0; i < 8; i++) {
        const z = -0.86 + i * 0.24;
        k.add(box(0.96, 0.055, 0.225, 0.02, 1), i % 3 === 2 ? shade(C.wood, -0.05) : C.wood, { p: [0, 0.24, z] }, { top: C.woodPale, jit: 0.08 });
      }
      // 两根纵梁
      for (const x of [-0.32, 0.32]) k.add(box(0.1, 0.09, 1.9, 0.02, 1), C.woodDark, { p: [x, 0.17, -0.04] }, { top: C.wood, ao: 0.25 });
      // 6 根木桩 + 桩顶 + 缆绳缠绕
      for (const z of [-0.85, 0.0, 0.85]) for (const x of [-0.4, 0.4]) {
        k.add(cyl(0.07, 0.085, 0.62, 10), C.trunkDark, { p: [x, 0.31, z] }, { top: C.woodDark, ao: 0.3 });
        k.add(cyl(0.074, 0.074, 0.03, 8), C.wood, { p: [x, 0.63, z] }, { top: C.woodLight });
      }
      for (const [x, z] of [[-0.4, -0.85], [0.4, -0.85], [-0.4, 0.85], [0.4, 0.85]] as Array<[number, number]>) {
        k.add(tor(0.082, 0.022, 4, 10), C.cream, { p: [x, 0.5, z], r: [Math.PI / 2, 0, 0] }, { top: C.sand });
      }
      // 左侧垂挂的缆绳栏杆
      k.add(tube([[-0.4, 0.52, -0.85], [-0.4, 0.42, -0.43], [-0.4, 0.45, 0.0], [-0.4, 0.42, 0.43], [-0.4, 0.52, 0.85]], 0.024, 14, 4), C.cream, {}, { top: C.sand });
      // 右后角的灯柱 + 小灯笼（发光）
      k.add(box(0.07, 0.94, 0.07, 0.02, 1), C.woodDark, { p: [0.39, 0.265, 0.8], b: true }, { top: C.wood });
      k.add(sph(0.062, 7, 5), C.woodDark, { p: [0.39, 1.22, 0.8] }, { top: C.woodLight });
      k.add(box(0.26, 0.05, 0.05, 0.02, 1), C.woodDark, { p: [0.29, 1.15, 0.8] }, { top: C.wood });
      k.add(tube([[0.4, 1.12, 0.8], [0.36, 1.08, 0.8], [0.3, 1.09, 0.8]], 0.018, 6, 4), C.woodDark, {}, { top: C.wood });
      k.add(cyl(0.012, 0.012, 0.06, 5), C.woodDark, { p: [0.2, 1.09, 0.8] });
      k.add(lathe([[0.05, 0], [0.085, 0.03], [0.098, 0.11], [0.072, 0.17], [0.044, 0.185], [0, 0.185]], 8), C.lemon, { p: [0.2, 0.9, 0.8] }, { top: C.lantern, glow: true });
      k.add(sph(0.036, 6, 5), C.orange, { p: [0.2, 0.99, 0.8] }, { top: C.flame, glow: true });
      k.add(lathe([[0.044, 0], [0.078, 0.03], [0.09, 0.11], [0.066, 0.17], [0.04, 0.18], [0, 0.18]], 8), C.lemon, { p: [0.2, 0.9, 0.8] }, { top: C.lantern });
      k.add(sph(0.03, 6, 4), C.orange, { p: [0.2, 0.99, 0.8] }, { top: C.flame });
      k.add(cone(0.108, 0.06, 8), C.woodDark, { p: [0.2, 1.115, 0.8] }, { top: C.wood });
      k.add(cyl(0.06, 0.06, 0.025, 8), C.woodDark, { p: [0.2, 0.895, 0.8] }, { top: C.wood });
      // 甲板上的绳圈
      for (let i = 0; i < 2; i++) k.add(tor(0.11 - i * 0.022, 0.03, 5, 12), i ? C.woodPale : C.cream, { p: [-0.2, 0.297 + i * 0.046, 0.52], r: [Math.PI / 2, 0, 0] }, { top: C.sand, jit: 0.04 });
      // 木箱
      k.add(box(0.24, 0.2, 0.24, 0.03, 1), C.wood, { p: [-0.26, 0.3675, -0.2] }, { top: C.woodLight, jit: 0.06 });
      k.add(box(0.25, 0.032, 0.25, 0.015, 1), C.woodDark, { p: [-0.26, 0.375, -0.2] });
      k.add(box(0.25, 0.032, 0.25, 0.015, 1), C.woodDark, { p: [-0.26, 0.445, -0.2] });
    },
  },
  {
    id: 'water_fountain', name: '喷泉', cat: 'water', size: [2, 2], price: { coin: 450, wood: 50 }, rarity: 2, level: 6,
    desc: '叮咚作响的水花，把夏日浇得凉凉的。',
    build: (k) => {
      // 外石盆 + 厚盆沿 + 池水
      k.add(lathe([[0.8, 0], [0.9, 0.03], [0.9, 0.24], [0.86, 0.30], [0.78, 0.30], [0.74, 0.24], [0.74, 0.12], [0, 0.12]], 20), C.stone, {}, { top: C.stoneLight, ao: 0.22, jit: 0.03 });
      k.add(tor(0.84, 0.07, 5, 20), C.stoneLight, { p: [0, 0.30, 0], r: [Math.PI / 2, 0, 0] }, { top: C.cream });
      k.add(disc(0.76, 0.04, 0.012, 16), C.waterDeep, { p: [0, 0.20, 0] }, { top: C.water });
      k.add(tor(0.52, 0.016, 4, 16), C.iceLight, { p: [0, 0.246, 0], r: [Math.PI / 2, 0, 0] }, { top: C.white });
      // 立柱 + 中层石盆
      k.add(rcyl(0.2, 0.3, 0.42, 0.04, 12), C.stoneLight, { p: [0, 0.19, 0] }, { top: C.cream, ao: 0.15 });
      k.add(lathe([[0.09, 0], [0.32, 0.05], [0.46, 0.15], [0.5, 0.22], [0.45, 0.22], [0.4, 0.15], [0.09, 0.08]], 16), C.stoneLight, { p: [0, 0.58, 0] }, { top: C.cream, ao: 0.15 });
      k.add(tor(0.475, 0.04, 4, 16), C.stoneLight, { p: [0, 0.80, 0], r: [Math.PI / 2, 0, 0] }, { top: C.white });
      k.add(disc(0.43, 0.028, 0.01, 14), C.waterDeep, { p: [0, 0.745, 0] }, { top: C.water });
      // 上层小盆 + 顶饰喷嘴
      k.add(rcyl(0.085, 0.13, 0.3, 0.03, 10), C.stoneLight, { p: [0, 0.77, 0] }, { top: C.cream });
      k.add(lathe([[0.05, 0], [0.18, 0.03], [0.27, 0.09], [0.29, 0.14], [0.25, 0.14], [0.22, 0.09], [0.05, 0.05]], 12), C.stoneLight, { p: [0, 1.03, 0] }, { top: C.cream });
      k.add(disc(0.23, 0.022, 0.008, 10), C.water, { p: [0, 1.14, 0] }, { top: C.sky });
      k.add(lathe([[0.05, 0], [0.07, 0.035], [0.048, 0.075], [0.032, 0.11], [0, 0.125]], 8), C.stoneLight, { p: [0, 1.16, 0] }, { top: C.white });
      // 中央水柱 + 顶部水花
      k.add(tube([[0, 1.25, 0], [0, 1.35, 0], [0, 1.45, 0]], 0.038, 6, 5), C.sky, {}, { top: C.iceLight });
      k.add(sph(1, 8, 6), C.iceLight, { p: [0, 1.47, 0], s: [0.13, 0.07, 0.13] as V3 }, { top: C.white });
      k.add(sph(1, 6, 4), C.white, { p: [0.1, 1.44, 0.04], s: [0.03, 0.025, 0.03] as V3 }, { top: C.white });
      k.add(sph(1, 6, 4), C.white, { p: [-0.07, 1.45, -0.07], s: [0.026, 0.024, 0.026] as V3 }, { top: C.white });
      // 上盆 → 中盆的 4 股水帘
      k.radial(4, (_i, a) => k.group({ r: [0, a, 0] }, () => {
        k.add(tube([[0.25, 1.145, 0], [0.35, 1.10, 0], [0.40, 0.96, 0], [0.37, 0.80, 0]], 0.026, 8, 4), C.sky, {}, { top: C.iceLight });
        k.add(sph(1, 6, 4), C.iceLight, { p: [0.37, 0.80, 0], s: [0.055, 0.03, 0.055] as V3 }, { top: C.white });
      }), Math.PI / 4);
      // 中盆 → 外盆的 4 股水帘
      k.radial(4, (_i, a) => k.group({ r: [0, a, 0] }, () => {
        k.add(tube([[0.44, 0.795, 0], [0.56, 0.77, 0], [0.64, 0.60, 0], [0.68, 0.40, 0], [0.66, 0.25, 0]], 0.024, 10, 4), C.sky, {}, { top: C.iceLight });
        k.add(sph(1, 6, 4), C.iceLight, { p: [0.66, 0.25, 0], s: [0.06, 0.03, 0.06] as V3 }, { top: C.white });
      }), 0);
      // 盆脚青苔、小草与石缝
      for (const [a, s] of [[0.4, 1], [2.2, 0.85], [4.3, 0.95]] as Array<[number, number]>) {
        k.add(lump(1, 171 + Math.round(a * 10), 0.2, 2.4, 1), C.moss, { p: [Math.cos(a) * 0.9, 0.035, Math.sin(a) * 0.9], s: [0.07 * s, 0.035, 0.1 * s] as V3, r: [0, -a, 0] }, { top: C.grassLight });
      }
      k.add(cone(0.026, 0.12, 5), C.grassDark, { p: [0.78, 0.02, 0.42], b: true, r: [0.1, 1, 0.2] }, { top: C.grassLight });
    },
  },
  {
    id: 'water_wheel', name: '水车', cat: 'water', size: [2, 2], island: 'maple', price: { coin: 380, wood: 50 }, rarity: 2, level: 6,
    desc: '吱呀吱呀转着，把溪水舀给稻田。',
    build: (k) => {
      const CY = 0.84;
      // 石水槽 + 水面 + 压边石
      k.add(box(1.9, 0.18, 0.52, 0.05, 1), C.stoneDark, { p: [0, 0.09, 0] }, { top: C.stone, ao: 0.25, jit: 0.04 });
      k.add(box(1.84, 0.05, 0.42, 0.02, 1), C.waterDeep, { p: [0, 0.185, 0] }, { top: C.water });
      for (const z of [-0.23, 0.23]) k.add(box(1.86, 0.05, 0.09, 0.02, 1), C.stone, { p: [0, 0.195, z] }, { top: C.stoneLight, jit: 0.04 });
      // 木轮：两道轮缘 + 8 辐条 + 8 桨板
      for (const z of [-0.1, 0.1]) k.add(tor(0.52, 0.045, 5, 18), C.woodDark, { p: [0, CY, z] }, { top: C.wood });
      k.radial(8, (_i, a) => {
        k.add(cyl(0.03, 0.036, 0.47, 6), C.wood, { p: [Math.sin(a) * 0.26, CY + Math.cos(a) * 0.26, 0], r: [0, 0, -a] }, { top: C.woodLight });
        k.add(box(0.3, 0.05, 0.32, 0.02, 1), Math.round(a * 10) % 2 ? C.wood : shade(C.wood, 0.06), { p: [Math.sin(a) * 0.605, CY + Math.cos(a) * 0.605, 0], r: [0, 0, -a] }, { top: C.woodLight, jit: 0.08 });
      }, 0);
      // 轮毂 + 轮轴
      k.add(cyl(0.13, 0.13, 0.4, 12), C.woodDark, { p: [0, CY, 0], r: [Math.PI / 2, 0, 0] }, { top: C.trunk });
      k.add(cyl(0.042, 0.042, 1.48, 8), C.woodDark, { p: [0, CY, 0], r: [Math.PI / 2, 0, 0] }, { top: C.wood });
      // 两组木支架
      for (const z of [-0.6, 0.6]) {
        for (const x of [-0.68, 0.68]) k.add(box(0.11, 0.88, 0.11, 0.025, 1), C.woodDark, { p: [x, 0, z], b: true }, { top: C.wood });
        k.add(box(1.62, 0.11, 0.13, 0.03, 1), C.wood, { p: [0, 0.855, z] }, { top: C.woodLight });
      }
      // 轮子入水处的白沫与水面高光
      for (const [x, z, s] of [[-0.16, 0.1, 0.9], [0.04, -0.1, 1.0], [0.22, 0.09, 0.8], [-0.02, 0.02, 1.1]] as Array<[number, number, number]>) {
        k.add(sph(1, 6, 4), C.white, { p: [x, 0.218, z], s: [0.09 * s, 0.03, 0.055 * s] as V3 }, { top: C.iceLight });
      }
      k.add(tube([[-0.85, 0.213, 0.08], [-0.4, 0.216, 0.05], [0.1, 0.215, 0.08], [0.6, 0.216, 0.05], [0.85, 0.213, 0.08]], 0.013, 14, 4), C.iceLight, {}, { top: C.white });
      // 水槽边的枫叶、青苔与小水桶
      flatLeaf(k, -0.55, 0.218, 0.12, 0.07, 0.5, C.autumn);
      flatLeaf(k, 0.6, 0.218, -0.08, 0.062, 1.8, C.autumnGold);
      for (const [x, z, sx, sz, ry] of [[-0.86, 0.2, 0.09, 0.06, 0], [0.82, -0.2, 0.085, 0.06, 0]] as Array<[number, number, number, number, number]>) {
        k.add(lump(1, 181 + Math.round(x * 10), 0.2, 2.4, 1), C.moss, { p: [x, 0.21, z], s: [sx, 0.04, sz] as V3, r: [0, ry, 0] }, { top: C.grassLight });
      }
      k.add(lathe([[0.07, 0], [0.095, 0.14], [0.082, 0.14], [0.06, 0.02], [0, 0.02]], 10), C.woodLight, { p: [0.44, 0, 0.52] }, { top: C.woodPale, ao: 0.2 });
      k.add(tor(0.09, 0.013, 4, 10), C.woodDark, { p: [0.44, 0.085, 0.52], r: [Math.PI / 2, 0, 0] });
    },
  },
  {
    id: 'water_onsen', name: '温泉池', cat: 'water', size: [3, 3], island: 'maple', price: { coin: 620, wood: 70 }, rarity: 3, level: 8,
    desc: '泡进热乎乎的泉水，把疲惫都蒸走。',
    build: (k) => {
      // 石铺台面
      k.add(box(2.96, 0.07, 2.96, 0.07, 1), C.stoneDark, { b: true }, { top: C.stone, ao: 0.18, jit: 0.03 });
      // 奶蓝色的温泉水 + 浅色中心
      k.add(rcyl(1.0, 1.07, 0.23, 0.04, 20), C.waterDeep, { p: [0, 0.1, 0.04], s: [1, 1, 0.9] as V3 }, { top: C.water });
      k.add(rcyl(0.58, 0.66, 0.022, 0.008, 16), C.water, { p: [-0.08, 0.314, 0.02], s: [1, 1, 0.9] as V3 }, { top: C.sky });
      // 水面涟漪与高光
      k.add(tor(0.46, 0.016, 4, 16), C.iceLight, { p: [0.15, 0.338, 0.1], r: [Math.PI / 2, 0, 0], s: [1, 0.9, 1] as V3 }, { top: C.white });
      for (const pts of [[[-0.55, 0.336, -0.25], [-0.45, 0.336, -0.12], [-0.38, 0.336, 0.02]], [[0.25, 0.336, 0.42], [0.38, 0.336, 0.36], [0.48, 0.336, 0.26]]] as V3[][]) {
        k.add(tube(pts, 0.014, 8, 4), C.white, {}, { top: C.iceLight });
      }
      // 围池的 13 块大石
      const cols = [C.rock, C.stone, C.stoneDark, C.stoneLight, C.rock, C.stone];
      let ri = 0;
      for (let i = 0; i < 13; i++) {
        const a = 0.2 + (i / 13) * Math.PI * 2;
        const sx = 0.24 + k.rnd() * 0.035, sy = 0.2 + k.rnd() * 0.05, sz = 0.2 + k.rnd() * 0.035;
        const col = cols[i % cols.length];
        rock(k, Math.cos(a) * 1.15, 0.04, Math.sin(a) * 1.03 + 0.04, sx, sy, sz, col === C.stoneDark ? shade(col, 0.06) : col, shade(col, 0.22), 191 + ri++, 1, -a, 0.16, 0.28);
      }
      // 后排叠高的 3 块石头
      for (const [a, s] of [[0.7, 1], [1.55, 0.9], [4.9, 0.85]] as Array<[number, number]>) {
        rock(k, Math.cos(a) * 1.12, 0.42, Math.sin(a) * 1.0 + 0.04, 0.16 * s, 0.12 * s, 0.14 * s, C.stoneLight, C.cream, 211 + Math.round(a * 10), 1, -a, 0.16, 0.18);
      }
      // 石头上的青苔
      for (const [a, y, s] of [[0.25, 0.47, 1], [2.15, 0.45, 0.9], [4.05, 0.44, 0.95]] as Array<[number, number, number]>) {
        k.add(lump(1, 221 + Math.round(a * 10), 0.2, 2.4, 1), C.moss, { p: [Math.cos(a) * 1.16, y, Math.sin(a) * 1.04 + 0.04], s: [0.15 * s, 0.045, 0.13 * s] as V3, r: [0, -a, 0] }, { top: C.grassLight });
      }
      // 竹制引水槽：竹柱 + 斜槽 + 落入池中的水流
      k.add(cyl(0.06, 0.07, 0.95, 8), C.bamboo, { p: [-1.18, 0.07, -1.12], b: true }, { top: C.lime, ao: 0.2 });
      for (const y of [0.42, 0.78]) k.add(tor(0.065, 0.016, 4, 8), C.bambooDark, { p: [-1.18, y, -1.12], r: [Math.PI / 2, 0, 0] }, { top: C.bamboo });
      k.add(capsuleTube([[-1.18, 0.93, -1.12], [-0.95, 0.97, -0.9], [-0.62, 0.9, -0.58], [-0.42, 0.84, -0.4]], 0.055, 8, 5), C.bamboo, {}, { top: C.lime });
      k.add(tube([[-0.4, 0.82, -0.38], [-0.36, 0.66, -0.34], [-0.33, 0.5, -0.31], [-0.31, 0.34, -0.3]], 0.035, 8, 5), C.water, {}, { top: C.iceLight });
      k.add(sph(1, 6, 4), C.iceLight, { p: [-0.31, 0.345, -0.3], s: [0.075, 0.035, 0.075] as V3 }, { top: C.white });
      k.add(sph(1, 6, 4), C.white, { p: [-0.25, 0.342, -0.25], s: [0.05, 0.026, 0.05] as V3 }, { top: C.white });
      k.add(tor(0.17, 0.015, 4, 12), C.iceLight, { p: [-0.31, 0.339, -0.3], r: [Math.PI / 2, 0, 0] }, { top: C.white });
      // 右前角的木桶与叠好的白毛巾
      k.add(lathe([[0.09, 0], [0.115, 0.16], [0.10, 0.16], [0.08, 0.02], [0, 0.02]], 10), C.woodLight, { p: [1.16, 0.07, 0.86] }, { top: C.woodPale, ao: 0.2 });
      k.add(tor(0.108, 0.014, 4, 10), C.woodDark, { p: [1.16, 0.155, 0.86], r: [Math.PI / 2, 0, 0] });
      k.add(box(0.16, 0.04, 0.12, 0.02, 1), C.white, { p: [1.16, 0.252, 0.86] }, { top: C.snow, jit: 0.02 });
      // 漂在水面的枫叶
      for (const [x, z, R, yaw, col] of [[-0.35, 0.35, 0.085, 0.4, C.autumn], [0.42, -0.15, 0.08, 1.7, C.autumnGold], [0.06, -0.45, 0.075, 2.6, C.autumnRed], [0.55, 0.35, 0.07, 0.9, C.autumnLight]] as Array<[number, number, number, number, number]>) {
        flatLeaf(k, x, 0.34, z, R, yaw, col);
      }
      // 6 团袅袅升起的蒸汽
      const puffs: Array<[number, number, number, number, number, number]> = [[-0.42, 0.56, 0.16, 0.34, 0.15, 0.28], [-0.3, 0.82, 0.22, 0.28, 0.15, 0.24], [-0.16, 1.08, 0.14, 0.22, 0.13, 0.2], [0.4, 0.58, -0.18, 0.34, 0.15, 0.28], [0.3, 0.86, -0.12, 0.27, 0.145, 0.23], [0.1, 1.14, -0.04, 0.2, 0.12, 0.18]];
      let pi = 0;
      for (const [x, y, z, sx, sy, sz] of puffs) {
        k.add(lump(1, 231 + pi++, 0.26, 2.2, 1), C.snowShade, { p: [x, y, z], s: [sx, sy, sz] as V3, r: [0, pi * 0.9, 0] }, { top: C.white, jit: 0.02 });
      }
      // 入口的踏石
      k.add(box(0.52, 0.035, 0.32, 0.08, 1), C.stoneLight, { p: [0, 0.07, 1.26] }, { top: C.stone, jit: 0.04 });
    },
  },
  {
    id: 'water_icepond', name: '冰池', cat: 'water', size: [2, 2], place: 'ground', island: 'frost', price: { coin: 160, wood: 10 }, rarity: 2, level: 4,
    desc: '池面冻得结实，能看见冰下的小气泡。',
    build: (k) => {
      // 雪地基座
      k.add(box(1.94, 0.07, 1.94, 0.14, 1), C.snowShade, { b: true }, { top: shade(C.iceLight, 0.45), ao: 0.15 });
      // 多边形冰面
      k.add(rcyl(0.78, 0.84, 0.075, 0.03, 12), C.iceDark, { p: [0, 0.06, 0], s: [1, 1, 0.88] as V3 }, { top: shade(C.ice, -0.06), flat: true, jit: 0.03 });
      // 冰面上的碎冰晶片
      const plates: Array<[number, number, number, number, number, Col]> = [[-0.28, 0.15, 0.23, 0.018, 0.17, C.iceLight], [0.26, -0.2, 0.19, 0.016, 0.15, shade(C.ice, 0.2)], [0.05, 0.31, 0.15, 0.014, 0.115, C.iceLight], [-0.1, -0.31, 0.16, 0.014, 0.12, shade(C.ice, 0.12)], [0.43, 0.14, 0.115, 0.012, 0.1, C.iceLight]];
      let pi = 0;
      for (const [x, z, sx, sy, sz, col] of plates) {
        k.add(lump(1, 241 + pi, 0.22, 2.5, 1), col, { p: [x, 0.142, z], s: [sx, sy, sz] as V3, r: [0, pi * 0.8, 0] }, { top: shade(C.iceLight, 0.45), flat: true, jit: 0.03 });
        pi++;
      }
      // 冰裂纹（深色主裂 + 白色霜线）
      const cracks: Array<[Array<[number, number]>, boolean]> = [
        [[[0.0, 0.0], [0.18, 0.08], [0.34, 0.02], [0.56, -0.08]], false],
        [[[0.0, 0.0], [-0.16, 0.14], [-0.3, 0.12], [-0.5, 0.22]], false],
        [[[0.0, 0.0], [-0.06, -0.2], [-0.2, -0.3], [-0.3, -0.48]], false],
        [[[0.0, 0.0], [0.14, -0.14], [0.3, -0.2], [0.44, -0.34]], false],
        [[[0.1, 0.28], [0.0, 0.4], [-0.14, 0.46]], true],
        [[[-0.4, -0.1], [-0.56, -0.02]], true],
      ];
      for (const [line, frost] of cracks) {
        k.add(tube(line.map(([x, z]) => [x, 0.155, z] as V3), frost ? 0.011 : 0.014, 8, 4), frost ? C.white : shade(C.iceDark, -0.3), {}, { top: frost ? C.white : shade(C.iceDark, -0.08) });
      }
      // 环池的雪堤（更扁更宽的雪包，间或露出灰蓝阴影）
      for (let i = 0; i < 12; i++) {
        const a = 0.22 + (i / 12) * Math.PI * 2;
        const sx = 0.175 + k.rnd() * 0.035, sy = 0.06 + k.rnd() * 0.025, sz = 0.155 + k.rnd() * 0.035;
        const col = i % 3 === 0 ? C.snow : C.snowShade;
        k.add(lump(1, 251 + i, 0.2, 2.2, 1), col, { p: [Math.cos(a) * 0.77, 0.05, Math.sin(a) * 0.7], b: true, s: [sx, sy, sz] as V3, r: [0, -a, 0] }, { top: C.white, jit: 0.02, ao: 0.16 });
      }
      // 雪堆里探出的石头（戴雪帽）
      for (const [a, s] of [[0.95, 1], [3.7, 0.9]] as Array<[number, number]>) {
        const x = Math.cos(a) * 0.68, z = Math.sin(a) * 0.62;
        k.add(lump(1, 271 + Math.round(a * 10), 0.16, 2.3, 1), C.rock, { p: [x, 0.13, z], s: [0.13 * s, 0.085 * s, 0.11 * s] as V3, r: [0, -a, 0] }, { top: C.stoneLight, ao: 0.2 });
        k.add(sph(1, 6, 4), C.snow, { p: [x, 0.205 * s + 0.02, z], s: [0.105 * s, 0.03, 0.085 * s] as V3, r: [0, -a, 0] }, { top: C.white });
      }
      // 高耸的冰晶簇 + 两点微光
      k.add(cone(0.115, 0.56, 5), C.iceLight, { p: [-0.6, 0.13, -0.55], b: true, r: [0.08, 0.3, 0.14] }, { top: C.white, flat: true });
      k.add(sph(1, 6, 4), C.iceLight, { p: [-0.52, 0.44, -0.56], s: [0.026, 0.032, 0.026] as V3 }, { top: C.white, glow: true });
      k.add(cone(0.08, 0.38, 5), C.ice, { p: [-0.45, 0.13, -0.6], b: true, r: [-0.12, 0.8, -0.16] }, { top: C.iceLight, flat: true });
      k.add(cone(0.065, 0.28, 5), C.iceLight, { p: [-0.7, 0.13, -0.42], b: true, r: [0.2, 1.4, 0.22] }, { top: C.white, flat: true });
      k.add(sph(1, 6, 4), C.iceLight, { p: [0.52, 0.3, 0.44], s: [0.026, 0.032, 0.026] as V3 }, { top: C.white, glow: true });
      // 冰下气泡
      for (const [x, z] of [[0.2, 0.04], [-0.14, 0.08], [0.06, -0.26], [0.34, 0.3]] as Array<[number, number]>) {
        k.add(sph(1, 6, 4), C.white, { p: [x, 0.154, z], s: [0.03, 0.011, 0.03] as V3 }, { top: C.iceLight });
      }
      // 冰钓洞口 + 凑到洞口的小锦鲤
      k.add(disc(0.095, 0.014, 0.006, 10), C.waterDeep, { p: [0.42, 0.133, 0.34] }, { top: C.water });
      k.add(tor(0.105, 0.022, 4, 10), C.snow, { p: [0.42, 0.142, 0.34], r: [Math.PI / 2, 0, 0] }, { top: C.white });
      k.group({ p: [0.24, 0.152, 0.2], r: [0, 0.75, 0] }, () => {
        k.add(sph(1, 7, 5), C.coral, { s: [0.085, 0.022, 0.036] as V3 }, { top: C.orange });
        k.add(cone(0.04, 0.07, 5), C.coral, { p: [-0.095, 0, 0], r: [0, 0, Math.PI / 2] }, { top: C.orange, flat: true });
        k.add(sph(1, 5, 4), C.white, { p: [0.015, 0.012, 0], s: [0.04, 0.012, 0.024] as V3 }, { top: C.white });
      });
      // 雪边的两根小芦苇
      for (const [x, z, h] of [[0.83, 0.3, 0.3], [0.86, 0.22, 0.22], [-0.8, 0.24, 0.26]] as Array<[number, number, number]>) {
        k.add(cone(0.024, h, 5), C.grassDark, { p: [x, 0.08, z], b: true, r: [0.12, x * 5, 0.1] }, { top: C.olive });
      }
    },
  },
  {
    id: 'water_waterfall', name: '叠石瀑布', cat: 'water', size: [2, 2], price: { coin: 520, wood: 60 }, rarity: 3, level: 9,
    desc: '石头缝里淌下的清泉，哗啦啦唱个不停。',
    build: (k) => {
      // 池水（下层）
      k.add(rcyl(0.6, 0.66, 0.12, 0.04, 16), C.waterDeep, { p: [0.02, 0.055, 0.44], s: [1, 1, 0.62] as V3 }, { top: C.water });
      k.add(rcyl(0.34, 0.38, 0.02, 0.008, 12), C.water, { p: [0.02, 0.165, 0.46], s: [1, 1, 0.62] as V3 }, { top: C.sky });
      // 叠石：左右两块巨石 + 顶部压石 + 中层平台 + 两侧护石
      rock(k, -0.42, 0.56, -0.5, 0.46, 0.48, 0.4, C.rock, C.stoneLight, 301, 2, 0.2);
      rock(k, 0.44, 0.54, -0.52, 0.44, 0.46, 0.4, C.slate, C.stone, 302, 2, -0.3);
      rock(k, 0.02, 1.08, -0.52, 0.36, 0.24, 0.34, C.stone, C.cream, 303, 1, 0.4);
      rock(k, 0.04, 0.46, -0.2, 0.28, 0.14, 0.2, C.slate, C.stoneLight, 304, 1, 0);
      rock(k, -0.62, 0.24, -0.08, 0.25, 0.2, 0.23, C.stone, C.stoneLight, 305, 1, 0.5);
      rock(k, 0.66, 0.22, -0.1, 0.23, 0.19, 0.23, C.rock, C.cream, 306, 1, -0.4);
      // 青苔与山顶小灌木
      for (const [x, y, z, sx, sy, sz] of [[-0.68, 0.62, -0.2, 0.2, 0.06, 0.15], [0.66, 0.5, -0.22, 0.18, 0.06, 0.15], [-0.32, 0.95, -0.22, 0.14, 0.05, 0.11], [0.64, 0.28, 0.1, 0.12, 0.045, 0.1]] as Array<[number, number, number, number, number, number]>) {
        k.add(lump(1, 311 + Math.round(x * 10), 0.2, 2.4, 1), C.moss, { p: [x, y, z], s: [sx, sy, sz] as V3 }, { top: C.grassLight, jit: 0.06 });
      }
      k.add(lump(1, 321, 0.2, 2.3, 1), C.leaf, { p: [-0.72, 1.02, -0.5], s: [0.15, 0.11, 0.14] as V3 }, { top: C.leafLight, ao: 0.2 });
      for (const [x, z] of [[-0.5, -0.42], [-0.62, -0.32], [-0.36, -0.34]] as Array<[number, number]>) {
        k.add(cone(0.028, 0.2, 5), C.grassDark, { p: [x, 1.06, z], b: true, r: [0.15, x * 9, 0.12] }, { top: C.grassLight });
      }
      // 上层瀑布 + 平台水花
      k.add(box(0.26, 0.44, 0.07, 0.03, 1), C.water, { p: [0.03, 0.78, -0.085], r: [-0.06, 0, 0] }, { top: C.iceLight });
      k.add(sph(1, 8, 6), C.iceLight, { p: [0.03, 0.64, -0.05], s: [0.15, 0.055, 0.1] as V3 }, { top: C.white });
      k.add(sph(1, 6, 4), C.white, { p: [0.14, 0.63, -0.02], s: [0.055, 0.035, 0.05] as V3 }, { top: C.white });
      k.add(sph(1, 6, 4), C.white, { p: [-0.08, 0.61, -0.01], s: [0.05, 0.032, 0.045] as V3 }, { top: C.white });
      // 下层瀑布
      k.add(box(0.34, 0.44, 0.07, 0.03, 1), C.water, { p: [0.03, 0.40, -0.02], r: [0.05, 0, 0] }, { top: C.iceLight });
      // 白色水纹
      for (const pts of [[[0.0, 0.95, -0.035], [0.0, 0.75, -0.03], [0.01, 0.6, -0.03]], [[-0.07, 0.58, 0.035], [-0.07, 0.4, 0.055], [-0.06, 0.24, 0.07]], [[0.1, 0.58, 0.035], [0.1, 0.4, 0.055], [0.12, 0.26, 0.07]]] as V3[][]) {
        k.add(tube(pts, 0.018, 6, 4), C.white, {}, { top: C.iceLight });
      }
      // 飞溅的水珠
      for (const [x, y, z] of [[-0.12, 0.5, 0.06], [0.17, 0.42, 0.07], [0.16, 0.3, 0.08]] as V3[]) {
        k.add(sph(1, 6, 4), C.iceLight, { p: [x, y, z], s: [0.028, 0.034, 0.028] as V3 }, { top: C.white });
      }
      // 池边 7 块圆石
      for (let i = 0; i < 7; i++) {
        const a = (20 + i * 51) * Math.PI / 180;
        const sx = 0.15 + k.rnd() * 0.04, sy = 0.085 + k.rnd() * 0.02, sz = 0.13 + k.rnd() * 0.03;
        const col = i % 3 === 0 ? C.stoneDark : i % 3 === 1 ? C.stone : C.rock;
        k.add(lump(1, 331 + i, 0.16, 2.3, 1), col, { p: [0.02 + Math.cos(a) * 0.66, 0.122, 0.46 + Math.sin(a) * 0.36], s: [sx, sy, sz] as V3, r: [0, -a, 0] }, { top: shade(col, 0.24), ao: 0.22, jit: 0.06 });
      }
      // 落水口白沫、涟漪、池边青苔与小草
      for (const [x, y, z, sx, sz] of [[0.03, 0.195, 0.1, 0.12, 0.07], [0.15, 0.19, 0.13, 0.085, 0.06], [-0.1, 0.19, 0.12, 0.08, 0.055]] as Array<[number, number, number, number, number]>) {
        k.add(sph(1, 6, 4), C.white, { p: [x, y, z], s: [sx, 0.035, sz] as V3 }, { top: C.iceLight });
      }
      k.add(tor(0.2, 0.016, 4, 14), C.iceLight, { p: [0.02, 0.192, 0.27], r: [Math.PI / 2, 0, 0], s: [1, 0.62, 1] as V3 }, { top: C.white });
      for (const [x, z, sx, sz] of [[-0.52, 0.62, 0.09, 0.07], [0.46, 0.74, 0.08, 0.065]] as Array<[number, number, number, number]>) {
        k.add(lump(1, 341 + Math.round(x * 10), 0.2, 2.4, 1), C.moss, { p: [x, 0.25, z], s: [sx, 0.03, sz] as V3 }, { top: C.grassLight });
      }
      miniFlower(k, -0.66, 0.36, 0.44, 0.034, C.lemon, C.orange);
      // 池前两枚小卵石
      for (const [x, z, s] of [[-0.56, 0.88, 1], [0.64, 0.84, 0.85]] as Array<[number, number, number]>) {
        k.add(lump(1, 351 + Math.round(x * 10), 0.16, 2.3, 1), C.pebble, { p: [x, 0.075 * s, z], s: [0.11 * s, 0.07 * s, 0.1 * s] as V3 }, { top: C.stoneLight, ao: 0.2, jit: 0.06 });
      }
      for (const [x, z] of [[-0.7, 0.38], [0.52, 0.8], [0.4, 0.86]] as Array<[number, number]>) {
        k.add(cone(0.022, 0.14, 5), C.grassDark, { p: [x, 0.22, z], b: true, r: [0.15, x * 8, 0.1] }, { top: C.grassLight });
      }
    },
  },
];
