// 程序化建模工具箱。
// 所有模型都由下面这些“圆润基本体”拼装而成：圆角盒、球、胶囊、带倒角的旋转体、管道、团块……
// Kit.add() 负责烘焙变换、顶点色（纵向渐变 + 底部压暗）、镜像，最后合并成 1~2 个网格（主网格 + 夜间发光网格），
// 因此一个物品通常只占 1~2 次 draw call。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
export type Col = number | THREE.Color;

export interface Xf {
  /** 位置（中心点）。配合 b:true 时 y 表示底部高度 */
  p?: V3;
  /** 欧拉角 [x, y, z]（弧度），按 Z → X → Y 的顺序生效（先滚转、再俯仰、最后偏航） */
  r?: V3;
  /** 缩放：统一数值或逐轴 */
  s?: number | V3;
  /** 底部对齐：把零件的最低点放到 p.y */
  b?: boolean;
  /** 额外生成一个关于 YZ 平面镜像（x → -x）的副本，用于对称结构 */
  mirror?: boolean;
}

export interface AddOpts {
  /** 顶部颜色：与底色形成纵向渐变（底部=底色，顶部=此色） */
  top?: Col;
  /** 底部压暗强度 0~1（模拟环境光遮蔽，让物体“坐”在地上） */
  ao?: number;
  /** 进入发光通道（灯罩、灯芯、窗户玻璃），夜间会变亮。'glass' 表示白天呈淡蓝玻璃色、夜晚透出暖光 */
  glow?: boolean | 'glass';
  /** 平面着色（用于晶体等需要硬边的物体） */
  flat?: boolean;
  /** 每个零件的随机明度抖动 0~1，让大色块不呆板 */
  jit?: number;
}

export interface ItemGeo {
  main: THREE.BufferGeometry;
  glow: THREE.BufferGeometry | null;
}

// ---------------------------------------------------------------- 随机与哈希
export function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hashStr = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

// ---------------------------------------------------------------- 基本体（每次返回全新几何体）
/** 圆角盒（中心在原点） */
export const box = (w: number, h: number, d: number, r = 0.06, seg = 3) =>
  new RoundedBoxGeometry(w, h, d, seg, Math.max(0.001, Math.min(r, Math.min(w, h, d) / 2 - 0.0005)));
/** 球 */
export const sph = (r = 1, ws = 20, hs = 14) => new THREE.SphereGeometry(r, ws, hs);
/** 圆柱/圆台（中心在原点） */
export const cyl = (rt: number, rb: number, h: number, seg = 20, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
/** 圆锥（中心在原点） */
export const cone = (r: number, h: number, seg = 20) => new THREE.ConeGeometry(r, h, seg);
/** 胶囊（沿 Y 轴，中心在原点，总高 len + 2r） */
export const cap = (r: number, len: number, seg = 14) => new THREE.CapsuleGeometry(r, len, 6, seg);
/** 圆环（躺在 XY 平面，绕 Z 轴） */
export const tor = (R: number, r: number, rs = 10, ts = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, rs, ts, arc);

/** 旋转体。pts 为 [半径, 高度] 轮廓，**必须自下而上**排列（外表面朝外）；smooth>0 时用样条细分轮廓 */
export function lathe(pts: Array<[number, number]>, seg = 24, smooth = 0): THREE.BufferGeometry {
  let v = pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y));
  if (smooth > 0) {
    v = new THREE.SplineCurve(v).getPoints(smooth).map((p) => new THREE.Vector2(Math.max(p.x, 1e-4), p.y));
  }
  return new THREE.LatheGeometry(v, seg);
}
/** 带倒角的圆柱/圆台（底部在 y=0） */
export const rcyl = (rt: number, rb: number, h: number, bevel = 0.04, seg = 24) =>
  lathe([[0, 0], [Math.max(rb - bevel, 0.001), 0], [rb, bevel], [rt, h - bevel], [Math.max(rt - bevel, 0.001), h], [0, h]], seg);
/** 圆盘（底部在 y=0） */
export const disc = (r: number, h: number, bevel = 0.03, seg = 24) => rcyl(r, r, h, Math.min(bevel, h / 2 - 0.001), seg);

/** 沿样条弯曲的圆管 */
export function tube(pts: V3[], r: number, tubular = 0, radial = 8, closed = false): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), closed, 'catmullrom', 0.5);
  return new THREE.TubeGeometry(curve, tubular || Math.max(8, pts.length * 6), r, radial, closed);
}
/** 两端带圆头的弯管 */
export function capsuleTube(pts: V3[], r: number, tubular = 0, radial = 8): THREE.BufferGeometry {
  const g = tube(pts, r, tubular, radial);
  const a = sph(r, radial + 2, 8), b = sph(r, radial + 2, 8);
  a.translate(pts[0][0], pts[0][1], pts[0][2]);
  const e = pts[pts.length - 1];
  b.translate(e[0], e[1], e[2]);
  const m = mergeGeometries([g, a, b], false);
  g.dispose(); a.dispose(); b.dispose();
  return m;
}

/** 表面起伏的团块（岩石、灌木、云朵、树冠）。amp 起伏幅度，freq 起伏频率 */
export function lump(r = 1, seed = 1, amp = 0.14, freq = 2.3, detail = 4): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const rnd = mulberry32(seed * 7919 + 13);
  const ph = [rnd() * 6.283, rnd() * 6.283, rnd() * 6.283, rnd() * 6.283];
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = Math.sin(x * freq + ph[0]) * Math.sin(y * freq * 1.13 + ph[1]) + Math.sin(z * freq * 0.93 + ph[2]) * Math.sin((x + y) * freq * 0.71 + ph[3]);
    const k = r * (1 + amp * n * 0.5);
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** 多个球合并成的团簇（树冠、灌木丛） */
export function cluster(lobes: Array<[number, number, number, number]>, seg = 16): THREE.BufferGeometry {
  const gs = lobes.map(([x, y, z, r]) => { const g = sph(r, seg, Math.max(8, Math.round(seg * 0.7))); g.translate(x, y, z); return g; });
  const m = mergeGeometries(gs, false);
  gs.forEach((g) => g.dispose());
  return m;
}

/** 把二维轮廓挤出成带倒角的厚片（轮廓在 XY 平面，厚度沿 Z，中心在 z=0） */
export function extrude(pts: Array<[number, number]>, depth: number, bevel = 0.02): THREE.BufferGeometry {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 10,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}
/** 圆角矩形轮廓点 */
export function rrectPts(w: number, h: number, r: number, seg = 5): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const rr = Math.min(r, w / 2, h / 2);
  const corners = [[w / 2 - rr, h / 2 - rr, 0], [-w / 2 + rr, h / 2 - rr, 1], [-w / 2 + rr, -h / 2 + rr, 2], [w / 2 - rr, -h / 2 + rr, 3]];
  for (const [cx, cy, q] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = (q + i / seg) * Math.PI / 2;
      out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  }
  return out;
}
/** 正多边形轮廓点 */
export function ngonPts(n: number, R: number, rot = 0): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; out.push([Math.cos(a) * R, Math.sin(a) * R]); }
  return out;
}
/** 星形轮廓点 */
export function starPts(n: number, R: number, r: number, rot = Math.PI / 2): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * Math.PI * 2; const rr = i % 2 ? r : R; out.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  return out;
}
/** 圆弧轮廓点（拱形门窗等）：底边 + 半圆顶 */
export function archPts(w: number, h: number, seg = 10): Array<[number, number]> {
  const out: Array<[number, number]> = [[-w / 2, 0], [w / 2, 0]];
  const r = w / 2, y0 = Math.max(0, h - r);
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI; out.push([Math.cos(a) * r, y0 + Math.sin(a) * r]); }
  return out;
}

/** 圆角多边形轮廓点：把多边形每个角用半径 r 圆滑（屋顶山墙、招牌等） */
export function roundPolyPts(pts: Array<[number, number]>, r: number, seg = 4): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const v1x = p0[0] - p1[0], v1y = p0[1] - p1[1], v2x = p2[0] - p1[0], v2y = p2[1] - p1[1];
    const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const a = [p1[0] + (v1x / l1) * rr, p1[1] + (v1y / l1) * rr];
    const b = [p1[0] + (v2x / l2) * rr, p1[1] + (v2y / l2) * rr];
    for (let j = 0; j <= seg; j++) {
      const t = j / seg;
      out.push([
        (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * p1[0] + t * t * b[0],
        (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * p1[1] + t * t * b[1],
      ]);
    }
  }
  return out;
}

/** 花瓣/叶片：从原点沿 +Z 伸出的扁椭球 */
export function petal(len: number, wid: number, thick = 0.03): THREE.BufferGeometry {
  const g = sph(1, 10, 8);
  g.scale(wid / 2, thick, len / 2);
  g.translate(0, 0, len / 2);
  return g;
}

// ---------------------------------------------------------------- 内部工具
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);

function prep(geo: THREE.BufferGeometry, flat: boolean): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.attributes.normal || flat) g.computeVertexNormals();
  return g;
}
function flipWinding(g: THREE.BufferGeometry) {
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name] as THREE.BufferAttribute;
    const n = a.itemSize, arr = a.array as Float32Array;
    for (let i = 0; i < a.count; i += 3) {
      for (let k = 0; k < n; k++) {
        const i1 = (i + 1) * n + k, i2 = (i + 2) * n + k;
        const t = arr[i1]; arr[i1] = arr[i2]; arr[i2] = t;
      }
    }
  }
}
function applyXf(g: THREE.BufferGeometry, xf: Xf, withBottom: boolean) {
  const s = xf.s ?? 1;
  if (typeof s === 'number') { if (s !== 1) g.scale(s, s, s); } else g.scale(s[0], s[1], s[2]);
  const det = typeof s === 'number' ? s * s * s : s[0] * s[1] * s[2];
  if (withBottom && xf.b) { g.computeBoundingBox(); g.translate(0, -(g.boundingBox as THREE.Box3).min.y, 0); }
  const r = xf.r;
  if (r && (r[0] || r[1] || r[2])) {
    _e.set(r[0], r[1], r[2], 'YXZ');
    _q.setFromEuler(_e);
    _v.set(xf.p?.[0] ?? 0, xf.p?.[1] ?? 0, xf.p?.[2] ?? 0);
    _s.set(1, 1, 1);
    g.applyMatrix4(new THREE.Matrix4().compose(_v, _q, _s));
  } else if (xf.p) g.translate(xf.p[0], xf.p[1], xf.p[2]);
  if (det < 0) flipWinding(g);
}
function mirrored(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const m = g.clone();
  m.applyMatrix4(MIRROR);
  flipWinding(m);
  return m;
}

// ---------------------------------------------------------------- Kit：模型拼装器
export class Kit {
  private main: THREE.BufferGeometry[] = [];
  private glow: THREE.BufferGeometry[] = [];
  readonly rnd: () => number;

  constructor(seed = 1) { this.rnd = mulberry32(seed); }

  /** 添加一个零件。color 为底色，可用 o.top 做纵向渐变 */
  add(geo: THREE.BufferGeometry, color: Col, xf: Xf = {}, o: AddOpts = {}): this {
    const g = prep(geo, !!o.flat);
    geo.dispose();
    applyXf(g, xf, true);
    const c1 = new THREE.Color(color);
    if (o.jit) c1.multiplyScalar(1 + (this.rnd() - 0.5) * 2 * o.jit);
    const c2 = o.top !== undefined ? new THREE.Color(o.top) : null;
    const ao = o.ao ?? 0;
    g.computeBoundingBox();
    const bb = g.boundingBox as THREE.Box3;
    const y0 = bb.min.y, dy = Math.max(1e-6, bb.max.y - bb.min.y);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) - y0) / dy;
      let r = c1.r, gg = c1.g, b = c1.b;
      if (c2) { r += (c2.r - r) * t; gg += (c2.g - gg) * t; b += (c2.b - b) * t; }
      if (ao) { const k = 1 - ao * (1 - t) * (1 - t); r *= k; gg *= k; b *= k; }
      col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (o.glow) g.setAttribute('aGlass', new THREE.BufferAttribute(new Float32Array(pos.count).fill(o.glow === 'glass' ? 1 : 0), 1));
    const list = o.glow ? this.glow : this.main;
    list.push(g);
    if (xf.mirror) list.push(mirrored(g));
    return this;
  }

  /** 组：把 fn 内添加的所有零件整体变换（可嵌套、可镜像），用于重复的子结构 */
  group(xf: Xf, fn: () => void): this {
    const n = this.main.length, ng = this.glow.length;
    fn();
    const apply = (list: THREE.BufferGeometry[], from: number) => {
      const end = list.length; // 镜像副本会追加到末尾：只遍历 fn() 里新增的原件，避免边遍历边追加造成死循环
      for (let i = from; i < end; i++) {
        const g = list[i];
        applyXf(g, xf, false);
        if (xf.mirror) list.push(mirrored(g));
      }
    };
    apply(this.main, n); apply(this.glow, ng);
    return this;
  }

  /** 围绕 Y 轴均匀排列 n 份（angle0 为起始角），fn(i, angle) 负责添加单份 */
  radial(n: number, fn: (i: number, a: number) => void, angle0 = 0): this {
    for (let i = 0; i < n; i++) fn(i, angle0 + (i / n) * Math.PI * 2);
    return this;
  }

  build(): ItemGeo {
    const merge = (list: THREE.BufferGeometry[]) => {
      if (!list.length) return null;
      const m = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!m) throw new Error('Kit.build: merge failed');
      m.computeBoundingBox(); m.computeBoundingSphere();
      return m;
    };
    const main = merge(this.main) ?? new THREE.BufferGeometry();
    const glow = merge(this.glow);
    this.main = []; this.glow = [];
    return { main, glow };
  }

  // ---- 常用零件的简写 ----
  box(w: number, h: number, d: number, color: Col, xf: Xf = {}, o: AddOpts = {}, r = 0.06) { return this.add(box(w, h, d, r), color, xf, o); }
  sph(r: number, color: Col, xf: Xf = {}, o: AddOpts = {}) { return this.add(sph(r), color, xf, o); }
  cyl(rt: number, rb: number, h: number, color: Col, xf: Xf = {}, o: AddOpts = {}, seg = 20) { return this.add(cyl(rt, rb, h, seg), color, xf, o); }
  rcyl(rt: number, rb: number, h: number, color: Col, xf: Xf = {}, o: AddOpts = {}, bevel = 0.04) { return this.add(rcyl(rt, rb, h, bevel), color, xf, o); }
  cone(r: number, h: number, color: Col, xf: Xf = {}, o: AddOpts = {}, seg = 20) { return this.add(cone(r, h, seg), color, xf, o); }
  cap(r: number, len: number, color: Col, xf: Xf = {}, o: AddOpts = {}) { return this.add(cap(r, len), color, xf, o); }
  tor(R: number, r: number, color: Col, xf: Xf = {}, o: AddOpts = {}) { return this.add(tor(R, r), color, xf, o); }
  lump(r: number, seed: number, color: Col, xf: Xf = {}, o: AddOpts = {}, amp = 0.14, freq = 2.3) { return this.add(lump(r, seed, amp, freq), color, xf, o); }
}
