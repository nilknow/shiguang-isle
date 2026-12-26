// 道路与地面铺装（贴地层 place:'ground'，可与其它物品叠放；全部铺满整格、四边无缝）
import type { ItemDef } from './types';
import {
  box, sph, cyl, cone, tor, rcyl, disc, tube, lump, extrude, starPts,
  type V3, type Col, type Xf, type AddOpts,
} from '../gfx/geo';
import { C, shade } from '../gfx/palette';

// ---- 本文件内的小工具 ----
const PB = 0.32; // 圆角方坯的标准厚度：先做厚圆角盒，再沿 Y 压扁，平面圆角就不会被厚度限制
/** 圆角石板/砖块：w×d 为平面尺寸，h 为最终厚度，r 为平面圆角半径 */
const slab = (k: { add: (g: ReturnType<typeof box>, c: Col, xf?: Xf, o?: AddOpts) => unknown }, w: number, d: number, h: number, r: number, color: Col, xf: Xf = {}, o: AddOpts = {}, seg = 1) =>
  k.add(box(w, PB, d, r, seg), color, { ...xf, s: [1, h / PB, 1] as V3 }, o);
/** 铺满整格 1×1 的底垫（±0.5 顶边，与相邻格无缝相接） */
const pad = (k: { add: (g: ReturnType<typeof box>, c: Col, xf?: Xf, o?: AddOpts) => unknown }, h: number, color: Col, top: Col, ao = 0.12) =>
  k.add(box(1.0, h, 1.0, 0.004, 1), color, { b: true }, { top, ao });
/** 贴地小花（低矮，总高不超过 0.07）：r 为花瓣半径 */
const tinyFlower = (k: { add: (g: ReturnType<typeof sph>, c: Col, xf?: Xf, o?: AddOpts) => unknown }, x: number, z: number, y: number, r: number, color: number, center: number = C.yellow, petals = 5) => {
  for (let i = 0; i < petals; i++) {
    const a = 0.3 + (i / petals) * Math.PI * 2;
    k.add(sph(1, 6, 4), color, {
      p: [x + Math.cos(a) * r * 0.72, y, z + Math.sin(a) * r * 0.72], r: [0, -a, 0], s: [r * 1.1, r * 0.36, r * 0.68] as V3,
    }, { top: shade(color, 0.16) });
  }
  k.add(sph(1, 6, 4), center, { p: [x, y + r * 0.06, z], s: [r * 0.5, r * 0.34, r * 0.5] as V3 }, { top: shade(center, 0.2) });
};
/** 一片贴地小叶子（低多边形，108 顶点） */
const flatLeaf = (k: { add: (g: ReturnType<typeof extrude>, c: Col, xf?: Xf, o?: AddOpts) => unknown }, x: number, z: number, y: number, R: number, yaw: number, tilt: number, color: Col) =>
  k.add(extrude(starPts(5, R, R * 0.46, 0), 0.02, 0), color,
    { p: [x, y, z], r: [-Math.PI / 2 + tilt, yaw, 0] }, { jit: 0.08, flat: true, top: shade(color as number, 0.12) });
/** 半圆涟漪高光 */
const ripple = (k: { add: (g: ReturnType<typeof tor>, c: Col, xf?: Xf, o?: AddOpts) => unknown }, R: number, y: number, color: Col) =>
  k.add(tor(R, 0.006, 4, 14), color, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }, { top: shade(0xe6f7ff, 0.2) });

export const paths: ItemDef[] = [
  {
    id: 'path_stone', name: '石板路', cat: 'path', size: [1, 1], place: 'ground', price: { coin: 12, stone: 1 }, rarity: 1, level: 1,
    desc: '一块块青石板，踩上去踏实。',
    build: (k) => {
      pad(k, 0.036, C.sandDark, C.sand, 0.15);
      const stones: Array<[number, number, number, number]> = [[-0.25, -0.25, 0.45, 0.43], [0.245, -0.26, 0.46, 0.41], [-0.24, 0.25, 0.43, 0.44], [0.255, 0.245, 0.43, 0.44]];
      for (const [x, z, w, d] of stones) {
        slab(k, w, d, 0.036, 0.085, C.stone, { p: [x, 0.032, z], b: true, r: [0, (k.rnd() - 0.5) * 0.1, 0] }, { top: C.stoneLight, jit: 0.08 }, 2);
      }
      // 石缝里的青苔与探头的小草
      for (const [x, z, s] of [[0.0, 0.0, 0.055], [-0.01, 0.33, 0.045], [0.31, -0.02, 0.04]] as Array<[number, number, number]>) {
        k.add(lump(1, 11 + Math.round(x * 100), 0.2, 2.2, 1), C.moss, { p: [x, 0.04, z], s: [s, 0.022, s * 0.9] }, { top: C.grassLight });
      }
      k.add(cone(0.02, 0.03, 5), C.grassDark, { p: [0.015, 0.038, 0.01], b: true, r: [0.2, 0.4, 0] }, { top: C.grassLight });
      k.add(cone(0.018, 0.028, 5), C.grass, { p: [-0.02, 0.038, 0.03], b: true, r: [-0.25, 2.1, 0] }, { top: C.grassLight });
    },
  },
  {
    id: 'path_plank', name: '木栈道', cat: 'path', size: [1, 1], place: 'ground', price: { coin: 10, wood: 1 }, rarity: 1, level: 1,
    desc: '原木铺成的小路，走起来哒哒响。',
    build: (k) => {
      pad(k, 0.03, C.woodDark, C.wood, 0.25);
      for (let i = 0; i < 4; i++) {
        slab(k, 0.992, 0.222, 0.036, 0.028, C.wood, { p: [0, 0.026, -0.375 + i * 0.25], b: true }, { top: C.woodLight, jit: 0.1 }, 2);
      }
      // 两端钉帽 + 木节
      for (let i = 0; i < 4; i++) {
        const z = -0.375 + i * 0.25;
        for (const x of [-0.4, 0.4]) k.add(sph(1, 6, 4), C.iron, { p: [x, 0.062, z], s: [0.02, 0.007, 0.02] }, { top: C.ironLight });
      }
      for (const [x, z] of [[0.22, -0.125], [-0.18, 0.125], [0.05, 0.375]] as Array<[number, number]>) {
        k.add(sph(1, 6, 4), C.woodDark, { p: [x, 0.062, z], s: [0.04, 0.006, 0.022], r: [0, 0.5, 0] });
      }
    },
  },
  {
    id: 'path_grass', name: '草径', cat: 'path', size: [1, 1], place: 'ground', price: { coin: 6 }, rarity: 1, level: 1,
    desc: '踩上去软软的，带着青草香。',
    build: (k) => {
      pad(k, 0.038, C.grassDark, C.grass, 0.15);
      // 修剪出的深浅草带（沿 X 周期排列，跨格接缝无缝）
      for (let i = 0; i < 4; i++) {
        const col = i % 2 === 0 ? C.grass : shade(C.grass, 0.1);
        slab(k, 0.988, 0.232, 0.014, 0.02, col, { p: [0, 0.036, -0.375 + i * 0.25], b: true }, { top: shade(C.grassLight, i % 2 === 0 ? 0.0 : 0.14), jit: 0.03 }, 1);
      }
      // 修剪后留下的绒绒草团
      const mounds: Array<[number, number, number, number]> = [[-0.3, 0.2, 0.085, 0.075], [0.26, -0.2, 0.075, 0.085], [0.05, 0.3, 0.08, 0.07], [0.32, 0.33, 0.07, 0.065], [-0.36, -0.3, 0.07, 0.075], [-0.05, -0.08, 0.07, 0.075]];
      for (const [x, z, sx, sz] of mounds) {
        k.add(sph(1, 8, 6), C.grass, { p: [x, 0.044, z], s: [sx, 0.022, sz] as V3 }, { top: C.grassLight, jit: 0.06 });
      }
      // 草叶小尖（很矮，不超过 0.068）
      const tufts: Array<[number, number]> = [[0.26, 0.1], [0.1, -0.3], [-0.38, 0.0], [-0.2, -0.12], [0.4, 0.36], [-0.08, 0.42], [0.36, -0.36]];
      for (const [x, z] of tufts) {
        for (let j = 0; j < 3; j++) {
          const a = j * 2.1 + x * 7;
          k.add(cone(0.02, 0.03, 5), C.grassDark, { p: [x + Math.cos(a) * 0.018, 0.04, z + Math.sin(a) * 0.018], b: true, r: [0.28 * Math.cos(a), a, 0.28 * Math.sin(a)] }, { top: C.grassLight });
        }
      }
      // 三朵小野花
      tinyFlower(k, 0.3, 0.2, 0.054, 0.034, C.white, C.yellow);
      tinyFlower(k, -0.28, -0.26, 0.054, 0.032, C.lemon, C.orange, 5);
      tinyFlower(k, -0.1, 0.1, 0.054, 0.03, C.sakura, C.yellow, 5);
    },
  },
  {
    id: 'path_sand', name: '沙地', cat: 'path', size: [1, 1], place: 'ground', price: { coin: 8 }, rarity: 1, level: 1,
    desc: '潮潮的细沙，留下脚印一串。',
    build: (k) => {
      pad(k, 0.04, C.sandDark, C.sand, 0.12);
      // 波纹：周期 0.5 的正弦沙脊，跨格首尾相连
      for (let row = 0; row < 4; row++) {
        const zr = -0.375 + row * 0.25;
        const ph = (row % 2) * 1.4;
        const pts: V3[] = [];
        for (let i = 0; i <= 8; i++) {
          const x = -0.5 + i * 0.125;
          pts.push([x, 0.041, zr + 0.05 * Math.sin((x / 0.5) * Math.PI * 2 + ph)]);
        }
        const col = row % 2 === 0 ? shade(C.sand, 0.3) : shade(C.sandDark, 0.2);
        const colTop = row % 2 === 0 ? shade(C.sand, 0.5) : shade(C.sandDark, 0.38);
        k.add(tube(pts, 0.024, 14, 5), col, {}, { top: colTop, jit: 0.04 });
        // 波谷暗线
        const pts2: V3[] = pts.map(([x, y, z]) => [x, 0.033, z + 0.125]);
        k.add(tube(pts2, 0.013, 10, 4), shade(C.sandDark, 0.02), {}, { top: C.sandDark });
      }
      // 小石子与贝壳
      const pebbles: Array<[number, number, number, number]> = [[0.31, -0.3, 0.032, 0.022], [-0.34, 0.1, 0.026, 0.02], [0.12, 0.32, 0.028, 0.02]];
      for (const [x, z, r, ry] of pebbles) k.add(sph(1, 7, 5), C.pebble, { p: [x, 0.042, z], s: [r, ry, r * 0.85] as V3 }, { top: C.stoneLight, jit: 0.08 });
      // 小扇贝
      for (let i = -1; i <= 1; i++) {
        k.add(cone(0.032, 0.075, 5), C.wallPink, { p: [-0.24 + i * 0.026, 0.044, -0.16 + Math.abs(i) * 0.012], r: [Math.PI / 2, 0.5 + i * 0.45, 0] }, { top: C.white, flat: true });
      }
      k.add(sph(1, 6, 4), C.cream, { p: [-0.24, 0.044, -0.19], s: [0.02, 0.012, 0.02] }, { top: C.white });
    },
  },
  {
    id: 'path_brick', name: '红砖路', cat: 'path', size: [1, 1], place: 'ground', price: { coin: 14, wood: 1 }, rarity: 1, level: 2,
    desc: '红砖缝里藏着雨后的泥土香。',
    build: (k) => {
      pad(k, 0.03, C.stoneDark, C.stone, 0.2);
      // 4 行错缝砌砖：奇数行两端为半砖，跨格拼回整砖
      for (let row = 0; row < 4; row++) {
        const z = -0.375 + row * 0.25;
        const xs: Array<[number, number]> = row % 2 === 0 ? [[-0.25, 0.47], [0.25, 0.47]] : [[-0.3775, 0.245], [0, 0.47], [0.3775, 0.245]];
        for (const [x, w] of xs) {
          const r = k.rnd();
          const base = r < 0.26 ? C.brickDark : r < 0.5 ? shade(C.brick, 0.1) : C.brick;
          const col = typeof base === 'number' ? base : C.brick;
          slab(k, w, 0.214, 0.036, 0.03, typeof base === 'number' ? base : C.brick, { p: [x, 0.03, z], b: true }, { top: shade(r < 0.26 ? C.brickDark : C.brick, 0.16), jit: 0.06, ao: 0.12 }, 1);
          void col;
        }
      }
      // 砖面上的小裂纹与青苔点
      for (const [x, z] of [[-0.27, -0.38], [0.22, 0.12], [0.0, 0.37]] as Array<[number, number]>) {
        k.add(sph(1, 6, 4), shade(C.brickDark, -0.12), { p: [x, 0.066, z], s: [0.055, 0.004, 0.012], r: [0, 0.4 + x, 0] });
      }
      k.add(lump(1, 5, 0.2, 2.2, 1), C.moss, { p: [0.01, 0.036, -0.125], s: [0.05, 0.02, 0.042] }, { top: C.grassLight });
    },
  },
  {
    id: 'path_cobble', name: '鹅卵石路', cat: 'path', size: [1, 1], place: 'ground', price: { coin: 14, wood: 1 }, rarity: 1, level: 2,
    desc: '圆滚滚的鹅卵石，光脚走最舒服。',
    build: (k) => {
      pad(k, 0.03, C.soilDark, shade(C.soilDark, 0.18), 0.2);
      const cols = [C.pebble, C.stoneLight, C.stone, shade(C.pebble, -0.1), C.stoneLight, C.pebble, C.rock, C.stone, C.pebble, C.stoneLight, C.stone, C.stoneLight, C.rock, C.pebble, C.stoneLight, C.pebble];
      let n = 0;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const edgeX = i === 0 || i === 3, edgeZ = j === 0 || j === 3;
        const x = -0.375 + i * 0.25 + (k.rnd() - 0.5) * 0.014;
        const z = -0.375 + j * 0.25 + (k.rnd() - 0.5) * 0.014;
        const rx = (edgeX ? 0.119 : 0.132) + (k.rnd() - 0.5) * 0.008;
        const rz = (edgeZ ? 0.119 : 0.132) + (k.rnd() - 0.5) * 0.008;
        const ry = 0.034 + k.rnd() * 0.004 - 0.001;
        const col = cols[n++ % cols.length];
        k.add(sph(1, 8, 6), col, { p: [Math.max(-0.5 + rx, Math.min(0.5 - rx, x)), ry, Math.max(-0.5 + rz, Math.min(0.5 - rz, z))], s: [rx, ry, rz] as V3, r: [0, k.rnd() * 3, 0] }, { top: typeof col === 'number' ? shade(col, 0.2) : col, ao: 0.2, jit: 0.05 });
      }
      // 菱形空隙里塞着小碎石，铺得密不透风
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const x = -0.25 + i * 0.25, z = -0.25 + j * 0.25;
        const s = 0.052 + k.rnd() * 0.012;
        k.add(sph(1, 6, 4), C.stoneDark, { p: [x, 0.03, z], s: [s, 0.026, s * 0.9] as V3, r: [0, k.rnd() * 3, 0] }, { top: shade(C.pebble, 0.05), jit: 0.08 });
      }
    },
  },
  {
    id: 'path_log', name: '圆木桩路', cat: 'path', size: [1, 1], place: 'ground', price: { coin: 14, wood: 1 }, rarity: 1, level: 3,
    desc: '年轮一圈圈，像小路的指纹。',
    build: (k) => {
      pad(k, 0.022, C.soilDark, shade(C.soilDark, 0.18), 0.2);
      // 7 段高低错落的木桩截面：中间一列 3 段 + 两侧各 2 段
      const slices: Array<[number, number, number]> = [[0, -0.332, 0.164], [0, 0, 0.168], [0, 0.332, 0.164], [-0.336, -0.166, 0.16], [-0.336, 0.166, 0.16], [0.336, -0.166, 0.16], [0.336, 0.166, 0.16]];
      let idx = 0;
      for (const [x, z, r] of slices) {
        const h = 0.05 + (idx % 3) * 0.006;
        k.add(rcyl(r, Math.min(r + 0.002, 0.5 - Math.abs(x)), h, 0.02, 8), C.trunkDark, { p: [x, 0, z] }, { top: C.trunk, ao: 0.25, jit: 0.06 });
        const wood = idx % 2 === 0 ? C.woodLight : shade(C.woodLight, -0.07);
        k.add(disc(r - 0.024, h + 0.008, 0.012, 10), wood, { p: [x, 0, z] }, { top: C.woodPale, jit: 0.04 });
        if (idx % 2 === 0) {
          // 年轮
          k.add(tor(r * 0.42, 0.0065, 4, 10), shade(C.wood, -0.14), { p: [x, h + 0.0065, z], r: [Math.PI / 2, 0, 0] });
          k.add(tor(r * 0.22, 0.0055, 4, 8), shade(C.wood, -0.08), { p: [x, h + 0.0055, z], r: [Math.PI / 2, 0, 0] });
        }
        idx++;
      }
    },
  },
  {
    id: 'path_flower', name: '花径', cat: 'path', size: [1, 1], place: 'ground', price: { coin: 20 }, rarity: 2, level: 3,
    desc: '石板缝里探出脑袋的小野花。',
    build: (k) => {
      pad(k, 0.032, C.soilDark, C.grass, 0.15);
      // 四块圆角石板，中缝与边缝等宽（0.05），跨格拼成连续的草缝
      const slabs: Array<[number, number, number, number]> = [[-0.25, -0.25, C.stone, 0.03], [0.25, -0.25, C.stoneLight, -0.04], [-0.25, 0.25, C.stoneLight, -0.03], [0.25, 0.25, C.stone, 0.05]];
      for (const [x, z, col, rot] of slabs) {
        slab(k, 0.45, 0.45, 0.032, 0.085, col, { p: [x, 0.03, z], b: true, r: [0, rot, 0] }, { top: shade(col, 0.14), jit: 0.05, ao: 0.15 }, 1);
      }
      // 草缝里的小草
      for (const [x, z] of [[0, 0.44], [0.05, -0.42], [0.44, 0.08], [-0.44, -0.06], [0.02, 0.1], [-0.03, -0.12]] as Array<[number, number]>) {
        for (let j = 0; j < 2; j++) {
          const a = j * 1.7 + x * 5 + z * 3;
          k.add(cone(0.017, 0.03, 5), C.grassDark, { p: [x + Math.cos(a) * 0.016, 0.032, z + Math.sin(a) * 0.016], b: true, r: [0.25 * Math.cos(a), a, 0.25 * Math.sin(a)] }, { top: C.grassLight });
        }
      }
      // 从石缝里探出来的小野花：四瓣 + 一片托叶
      const flowers: Array<[number, number, number, number, number]> = [[0.13, 0.02, 0.04, C.yellow, C.orange], [-0.13, -0.01, 0.044, C.lavender, C.yellow], [0.0, 0.13, 0.042, C.pink, C.yellow], [0.02, -0.14, 0.042, C.white, C.yellow], [0.0, 0.4, 0.042, C.coral, C.yellow]];
      for (const [x, z, r, col, cen] of flowers) {
        k.add(sph(1, 6, 4), C.leaf, { p: [x + 0.036, 0.047, z - 0.03], s: [0.052, 0.013, 0.028] as V3, r: [0, 0.7, 0] }, { top: C.leafLight });
        tinyFlower(k, x, z, 0.056, r, col, cen, 4);
      }
    },
  },
  {
    id: 'path_plaza', name: '广场砖', cat: 'path', size: [2, 2], place: 'ground', price: { coin: 60, wood: 6 }, rarity: 2, level: 5,
    desc: '广场中央的拼花，转个圈刚刚好。',
    build: (k) => {
      k.add(box(2.0, 0.026, 2.0, 0.004, 1), C.stoneDark, { b: true }, { top: C.stone, ao: 0.12 });
      // 4×4 方砖底（0.5 模数，沿整块 2×2 重复）
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        if ((i === 1 || i === 2) && (j === 1 || j === 2)) continue; // 中央 4 块被拼花盖住，省掉
        const x = -0.75 + i * 0.5, z = -0.75 + j * 0.5;
        const base = (i + j) % 2 === 0 ? C.stoneLight : C.stone;
        slab(k, 0.46, 0.46, 0.03, 0.04, base, { p: [x, 0.022, z], b: true }, { top: shade(base, 0.1), jit: 0.04 }, 1);
      }
      // 四角四分之一圆拼花：四块相接拼成完整圆
      const sector = (R: number): Array<[number, number]> => {
        const pts: Array<[number, number]> = [[0, 0], [R, 0]];
        for (let i = 1; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push([Math.cos(a) * R, Math.sin(a) * R]); }
        return pts;
      };
      const corners: Array<[number, number, number]> = [[1, 1, Math.PI / 2], [-1, 1, 0], [-1, -1, -Math.PI / 2], [1, -1, Math.PI]];
      for (const [cx, cz, yaw] of corners) {
        k.add(extrude(sector(0.47), 0.024, 0.008), C.brick, { p: [cx, 0.046, cz], r: [-Math.PI / 2, yaw, 0] }, { top: shade(C.brick, 0.14), ao: 0.12 });
        k.add(extrude(sector(0.31), 0.03, 0.008), C.woodPale, { p: [cx, 0.046, cz], r: [-Math.PI / 2, yaw, 0] }, { top: C.cream, ao: 0.06 });
      }
      // 中央圆形拼花：陶红环 + 奶油环 + 蓝心 + 金色八角星
      k.add(rcyl(0.64, 0.64, 0.056, 0.03, 18), C.brick, { p: [0, 0.008, 0] }, { top: shade(C.brick, 0.12), ao: 0.12 });
      k.add(rcyl(0.47, 0.47, 0.052, 0.02, 16), C.woodPale, { p: [0, 0.008, 0] }, { top: C.cream, ao: 0.08 });
      k.add(rcyl(0.25, 0.25, 0.052, 0.02, 14), C.roofBlue, { p: [0, 0.009, 0] }, { top: shade(C.roofBlue, 0.28) });
      k.add(extrude(starPts(8, 0.21, 0.115, 0), 0.02, 0.006), C.gold, { p: [0, 0.051, 0], r: [-Math.PI / 2, 0, 0] }, { top: shade(C.gold, 0.25), flat: true });
      // 蓝心外的 8 颗小圆钉
      k.radial(8, (i, a) => k.add(sph(1, 5, 4), C.gold, { p: [Math.cos(a) * 0.19, 0.064, Math.sin(a) * 0.19], s: [0.032, 0.012, 0.032] }, { top: shade(C.gold, 0.3) }), Math.PI / 8);
      // 外环上的 8 枚小菱形镶片（薄挤出，省顶点）
      k.radial(8, (i, a) => k.add(extrude(starPts(4, 0.066, 0.066, 0), 0.012, 0), C.cream, { p: [Math.cos(a) * 0.555, 0.064, Math.sin(a) * 0.555], r: [-Math.PI / 2, a + Math.PI / 4, 0] }, { flat: true, top: C.white }));
    },
  },
  {
    id: 'path_moss', name: '苔藓石径', cat: 'path', size: [1, 1], place: 'ground', island: 'maple', price: { coin: 16, wood: 1 }, rarity: 2, level: 3,
    desc: '老石头披上了软软的绿绒毯。',
    build: (k) => {
      pad(k, 0.04, shade(C.moss, -0.12), C.moss, 0.2);
      // 软乎乎的苔藓垫
      const cushions: Array<[number, number, number, number, number]> = [[0.0, 0.03, 0.11, 0.09, C.moss], [-0.36, 0.28, 0.08, 0.075, C.grass], [0.1, -0.38, 0.09, 0.07, C.leaf], [0.24, 0.16, 0.08, 0.08, C.moss], [0.0, 0.4, 0.085, 0.06, C.grass]];
      for (const [x, z, sx, sz, col] of cushions) {
        k.add(sph(1, 8, 6), col, { p: [x, 0.042, z], s: [sx, 0.022, sz] as V3 }, { top: shade(col, 0.28), jit: 0.06 });
      }
      // 五块踏脚石（圆角圆盘）
      const stones: Array<[number, number, number, number]> = [[-0.16, 0.25, 0.24, C.stone], [0.22, -0.03, 0.25, C.rock], [-0.18, -0.27, 0.21, C.stone], [0.33, 0.35, 0.14, C.slate], [0.36, -0.36, 0.13, C.stone]];
      for (const [x, z, r, col] of stones) {
        const base = col === C.slate ? shade(C.slate, 0.25) : col;
        const b2 = typeof base === 'number' ? base : C.stone;
        k.add(rcyl(r, Math.min(r + 0.02, 0.5 - Math.max(Math.abs(x), Math.abs(z)) - 0.005), 0.058 + k.rnd() * 0.006, 0.026, 12), base, { p: [x, 0.008, z] }, { top: shade(b2, 0.3), ao: 0.22, jit: 0.05 });
      }
      // 石头边缘的苔藓团
      const tufts: Array<[number, number, number, number, number]> = [[-0.36, 0.02, 0.075, 0.055, 0.02], [0.04, 0.28, 0.06, 0.05, 0.02], [0.08, -0.24, 0.07, 0.05, 0.02], [0.3, -0.1, 0.06, 0.045, 0.02]];
      let ti = 0;
      for (const [x, z, sx, sz, sy] of tufts) {
        k.add(lump(1, 31 + ti++, 0.22, 2.4, 1), C.moss, { p: [x, 0.046, z], s: [sx, sy, sz] as V3 }, { top: C.grassLight, jit: 0.08 });
      }
      // 两朵小红菇（枫叶岛的小惊喜）
      for (const [x, z, s] of [[-0.35, 0.05, 1], [-0.395, 0.1, 0.72]] as Array<[number, number, number]>) {
        k.add(cyl(0.014 * s, 0.018 * s, 0.026, 6), C.cream, { p: [x, 0.04, z], b: true });
        k.add(sph(1, 7, 5), C.red, { p: [x, 0.058, z], s: [0.042 * s, 0.014 * s, 0.042 * s] as V3 }, { top: shade(C.red, 0.2) });
        k.add(sph(1, 5, 4), C.white, { p: [x + 0.014 * s, 0.068 * s, z + 0.008], s: [0.008 * s, 0.004, 0.008 * s] as V3 });
      }
      for (const [x, z] of [[0.1, 0.1], [-0.38, -0.1], [0.42, 0.12]] as Array<[number, number]>) {
        k.add(cone(0.018, 0.026, 5), C.grassDark, { p: [x, 0.04, z], b: true, r: [0.2, x * 9, 0] }, { top: C.grassLight });
      }
    },
  },
  {
    id: 'path_leaf', name: '落叶小径', cat: 'path', size: [1, 1], place: 'ground', island: 'maple', price: { coin: 16 }, rarity: 2, level: 3,
    desc: '踩过落叶，沙沙响了一路。',
    build: (k) => {
      pad(k, 0.04, C.soilDark, C.soil, 0.2);
      // 松软的泥土小丘
      const clods: Array<[number, number, number, number, number]> = [[0.26, 0.26, 0.1, 0.085, C.soil], [-0.28, -0.16, 0.09, 0.09, C.mud], [0.12, -0.32, 0.085, 0.08, C.soil], [-0.22, 0.28, 0.08, 0.075, C.mud]];
      let ci = 0;
      for (const [x, z, sx, sz, col] of clods) {
        k.add(lump(1, 41 + ci++, 0.2, 2.3, 1), col, { p: [x, 0.045, z], s: [sx, 0.02, sz] as V3 }, { top: shade(col, 0.18), jit: 0.05 });
      }
      // 枯枝
      for (const [x, z, yaw, len] of [[-0.22, -0.3, 0.5, 0.28], [0.3, -0.02, -0.9, 0.22], [0.06, 0.36, 1.3, 0.2]] as Array<[number, number, number, number]>) {
        k.add(cyl(0.012, 0.018, len, 5), C.trunkDark, { p: [x, 0.043, z], r: [Math.PI / 2, yaw, 0] }, { top: C.trunk });
      }
      // 铺一地的枫叶（颜色 / 角度 / 大小随机但每次一致）
      const leafCols = [C.autumn, C.autumnRed, C.autumnGold, C.autumnLight, C.autumnBrown, C.orange, C.autumnRed, C.autumnGold];
      for (let i = 0; i < 24; i++) {
        const x = (k.rnd() - 0.5) * 0.82;
        const z = (k.rnd() - 0.5) * 0.82;
        const R = 0.065 + k.rnd() * 0.042;
        const yaw = k.rnd() * Math.PI * 2;
        const tilt = (k.rnd() - 0.5) * 0.22;
        const col = leafCols[i % leafCols.length];
        flatLeaf(k, x, z, 0.05 + (k.rnd() - 0.5) * 0.004, R, yaw, tilt, col);
      }
      // 两颗橡果
      for (const [x, z] of [[0.33, 0.3], [0.28, -0.36]] as Array<[number, number]>) {
        k.add(sph(1, 6, 4), C.woodLight, { p: [x, 0.038, z], s: [0.032, 0.03, 0.032] as V3, r: [0.3, 0.5, 0.3] }, { top: C.woodPale });
        k.add(sph(1, 6, 4), C.trunkDark, { p: [x + 0.006, 0.058, z - 0.004], s: [0.037, 0.016, 0.037] as V3, r: [0.3, 0.5, 0.3] }, { top: C.trunk });
      }
    },
  },
  {
    id: 'path_snow', name: '雪地小径', cat: 'path', size: [1, 1], place: 'ground', island: 'frost', price: { coin: 10 }, rarity: 1, level: 2,
    desc: '一串小脚印通向冒着热气的家。',
    build: (k) => {
      pad(k, 0.045, shade(C.snowShade, -0.08), shade(C.iceLight, 0.2), 0.12);
      // 松软的雪堆（比雪面更白，带蓝调阴影）
      const drifts: Array<[number, number, number, number]> = [[-0.35, 0.35, 0.115, 0.09], [0.34, -0.34, 0.12, 0.095], [0.33, 0.37, 0.085, 0.075], [-0.37, -0.2, 0.095, 0.085], [-0.1, -0.4, 0.1, 0.065], [0.1, 0.4, 0.1, 0.065]];
      let di = 0;
      for (const [x, z, sx, sz] of drifts) {
        // 蓝调底影 + 白色雪包
        k.add(lump(1, 51 + di, 0.14, 2.0, 1), C.snowShade, { p: [x, 0.04, z + 0.012], s: [sx * 1.05, 0.016, sz * 1.05] as V3 }, { top: shade(C.snowShade, -0.08) });
        k.add(lump(1, 51 + di++, 0.16, 2.0, 1), C.snow, { p: [x, 0.04, z], s: [sx, 0.024, sz] as V3 }, { top: C.white });
      }
      // 一串清晰的小脚印（外圈浅、内圈深，看出是踩出来的坑）
      for (let i = 0; i < 5; i++) {
        const x = (i % 2 === 0 ? -0.09 : 0.09) + (i === 2 ? 0.025 : 0);
        const z = -0.36 + i * 0.175;
        const yaw = (i % 2 === 0 ? 0.16 : -0.16);
        k.add(sph(1, 8, 6), shade(C.snowShade, -0.12), { p: [x, 0.046, z], s: [0.074, 0.011, 0.108] as V3, r: [0, yaw, 0] }, { top: shade(C.snowShade, -0.3) });
        k.add(sph(1, 6, 4), shade(C.iceDark, -0.05), { p: [x, 0.052, z], s: [0.045, 0.008, 0.072] as V3, r: [0, yaw, 0] }, { top: shade(C.iceDark, -0.22) });
      }
      // 雪地里的碎冰晶与露出头的石子和枯枝
      for (const [x, z] of [[0.24, 0.16], [-0.25, 0.12], [0.3, 0.26], [-0.28, 0.04], [0.12, 0.28]] as Array<[number, number]>) {
        k.add(cone(0.026, 0.036, 5), C.iceLight, { p: [x, 0.045, z], b: true, r: [0.25, x * 9, 0.15] }, { top: C.white, flat: true });
      }
      for (const [x, z, s] of [[-0.34, 0.08, 1], [0.25, -0.08, 0.85]] as Array<[number, number, number]>) {
        k.add(sph(1, 7, 5), C.stone, { p: [x, 0.05, z], s: [0.052 * s, 0.022, 0.04 * s] as V3, r: [0, 0.6, 0] }, { top: C.stoneLight });
        k.add(sph(1, 6, 4), C.snow, { p: [x - 0.01, 0.066, z - 0.01], s: [0.04 * s, 0.01, 0.03 * s] as V3, r: [0, 0.6, 0] }, { top: C.white });
      }
      k.add(cyl(0.011, 0.016, 0.2, 5), C.trunk, { p: [0.14, 0.052, -0.16], r: [Math.PI / 2, 0.9, 0] }, { top: C.wood });
    },
  },
  {
    id: 'path_ice', name: '冰面', cat: 'path', size: [1, 1], place: 'ground', island: 'frost', price: { coin: 20 }, rarity: 2, level: 4,
    desc: '结冰的水洼映着蓝蓝的天。',
    build: (k) => {
      pad(k, 0.042, C.iceDark, C.ice, 0.08);
      // 大块的冰晶切面（平面着色，带硬朗棱角）
      const plates: Array<[number, number, number, number, number, Col]> = [[-0.2, -0.16, 0.27, 0.016, 0.22, C.iceLight], [0.2, 0.17, 0.24, 0.015, 0.22, shade(C.ice, 0.22)], [-0.06, 0.31, 0.17, 0.013, 0.13, C.iceLight], [0.29, -0.26, 0.16, 0.013, 0.14, shade(C.ice, 0.1)], [-0.3, 0.22, 0.14, 0.012, 0.13, C.iceLight]];
      let pi = 0;
      for (const [x, z, sx, sy, sz, col] of plates) {
        k.add(lump(1, 61 + pi, 0.24, 2.5, 1), col, { p: [x, 0.048, z], s: [sx, sy, sz] as V3, r: [0, pi * 0.7, 0] }, { top: shade(C.iceLight, 0.45), flat: true, jit: 0.03 });
        pi++;
      }
      // 冰裂纹（深色主裂纹 + 白色霜纹）
      const cracks: Array<[Array<[number, number]>, boolean]> = [
        [[[-0.45, -0.2], [-0.28, -0.12], [-0.08, -0.17], [0.04, -0.05], [0.26, -0.12], [0.45, 0.0]], false],
        [[[0.04, -0.05], [0.12, 0.12], [0.02, 0.28], [0.12, 0.45]], false],
        [[[-0.28, -0.12], [-0.33, 0.08], [-0.2, 0.25], [-0.24, 0.42]], false],
        [[[0.26, -0.12], [0.33, -0.28], [0.42, -0.36]], false],
        [[[-0.08, -0.17], [-0.02, -0.3], [-0.12, -0.42]], true],
        [[[0.12, 0.12], [0.28, 0.2], [0.38, 0.18]], true],
      ];
      for (const [line, frost] of cracks) {
        const pts: V3[] = line.map(([x, z]): V3 => [x, 0.06, z]);
        k.add(tube(pts, frost ? 0.007 : 0.0085, 12, 4), frost ? C.white : shade(C.iceDark, -0.16), {}, { top: frost ? shade(C.iceLight, 0.5) : shade(C.iceDark, 0.05) });
      }
      // 冻在冰里的小气泡
      for (const [x, z] of [[0.2, 0.02], [-0.12, 0.08], [0.02, -0.28]] as Array<[number, number]>) {
        k.add(sph(1, 6, 4), C.white, { p: [x, 0.052, z], s: [0.03, 0.011, 0.03] as V3 }, { top: C.iceLight });
      }
      // 角落的积雪和碎冰尖
      for (const [x, z, sx, sz] of [[-0.37, 0.37, 0.09, 0.085], [0.36, 0.37, 0.085, 0.075]] as Array<[number, number, number, number]>) {
        k.add(lump(1, 71 + Math.round(x * 10), 0.16, 2.1, 1), C.snowShade, { p: [x, 0.046, z], s: [sx, 0.018, sz] as V3 }, { top: C.snow });
      }
      for (const [x, z, s] of [[0.16, -0.39, 1], [-0.4, -0.14, 0.85], [0.4, 0.08, 0.7]] as Array<[number, number, number]>) {
        k.add(cone(0.024 * s, 0.042, 5), C.iceLight, { p: [x, 0.04, z], b: true, r: [0.2, x * 7, 0.15] }, { top: C.white, flat: true });
      }
    },
  },
  {
    id: 'path_star', name: '星辉地砖', cat: 'path', size: [1, 1], place: 'ground', source: 'achievement', rarity: 3,
    desc: '夜里会发光的星砖，许愿很灵。',
    build: (k) => {
      pad(k, 0.038, shade(C.slate, -0.5), shade(C.slate, -0.12), 0.15);
      // 四角深蓝石砖（中缝组成十字嵌槽，跨格相接成网格）
      for (const [x, z] of [[-0.255, -0.255], [0.255, -0.255], [-0.255, 0.255], [0.255, 0.255]] as Array<[number, number]>) {
        slab(k, 0.46, 0.46, 0.028, 0.045, shade(C.slate, -0.22), { p: [x, 0.036, z], b: true }, { top: shade(C.slate, 0.04), jit: 0.05 }, 1);
        // 每块砖心嵌一枚金菱 + 一颗金星（金色主星打底，略小的发光星叠在上面）
        k.add(box(0.105, 0.008, 0.105, 0.02, 1), C.gold, { p: [x, 0.063, z], r: [0, Math.PI / 4, 0] }, { top: shade(C.gold, 0.2) });
        k.add(extrude(starPts(5, 0.064, 0.028, Math.PI / 2), 0.006, 0), C.gold, { p: [x, 0.065, z], r: [-Math.PI / 2, 0, 0] }, { top: C.lemon, flat: true });
        k.add(extrude(starPts(5, 0.05, 0.022, Math.PI / 2), 0.006, 0), C.gold, { p: [x, 0.067, z], r: [-Math.PI / 2, 0, 0] }, { top: C.lemon, glow: true, flat: true });
      }
      // 中央凹盘 + 金环 + 发光大星
      k.add(rcyl(0.27, 0.27, 0.02, 0.01, 16), shade(C.slate, -0.45), { p: [0, 0.036, 0] }, { top: shade(C.slate, -0.06) });
      k.add(tor(0.262, 0.016, 4, 16), C.gold, { p: [0, 0.054, 0], r: [Math.PI / 2, 0, 0] }, { top: shade(C.gold, 0.25) });
      k.add(extrude(starPts(5, 0.19, 0.082, Math.PI / 2), 0.014, 0.003), C.gold, { p: [0, 0.056, 0], r: [-Math.PI / 2, 0, 0] }, { top: C.lemon });
      k.add(extrude(starPts(5, 0.145, 0.062, Math.PI / 2), 0.008, 0), C.lemon, { p: [0, 0.064, 0], r: [-Math.PI / 2, 0, 0] }, { top: C.white, glow: true, flat: true });
      k.add(sph(1, 5, 4), C.lemon, { p: [0, 0.064, 0], s: [0.03, 0.005, 0.03] as V3 }, { top: C.white });
      k.add(sph(1, 5, 4), C.lemon, { p: [0, 0.0645, 0], s: [0.036, 0.0055, 0.036] as V3 }, { top: C.white, glow: true });
      // 嵌槽里的几粒金色星尘
      for (const [x, z] of [[0.02, 0.24], [-0.02, -0.24], [0.24, 0.0], [-0.24, 0.02]] as Array<[number, number]>) {
        k.add(sph(1, 5, 4), C.gold, { p: [x, 0.044, z], s: [0.018, 0.008, 0.018] as V3 }, { top: shade(C.gold, 0.3) });
      }
    },
  },
];
