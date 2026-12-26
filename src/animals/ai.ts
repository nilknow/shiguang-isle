// 小动物 AI 的纯逻辑：可行走网格、落脚点判断、随机选点与转向（不碰渲染与 DOM）
import type { IslandId } from '../items/types';
import { S } from '../core/store';
import { getItem } from '../items/catalog';
import { mapOf } from '../world/state';
import { Grid } from '../world/grid';
import { GRID_N, HALF, Cell, cellIndex, inGrid, islandHeight, SEA } from '../world/islands';
import type { IslandMap } from '../world/islands';
import type { SpeciesDef } from './types';

/** 水生物种在水面时的根节点高度（脚底在 y=0，身体埋进水里一半） */
export const WATER_Y = SEA - 0.1;
/** 水生动物在水里游动时的速度倍率 */
export const SWIM_SPEED = 0.8;

export interface WalkMap {
  island: IslandId;
  map: IslandMap;
  /** 地面可行走：Land 且 region <= expansion 且没有建筑占位 */
  walk: Uint8Array;
  /** 可游泳：Water（河、池塘） */
  swim: Uint8Array;
  /** 空中可飞越：不是 None / Sea */
  air: Uint8Array;
  /** 建筑占位（对象层的已放置物品） */
  block: Uint8Array;
}

/** 从存档数据生成某座岛的可行走网格（只在岛屿布局变化时重建） */
export function buildWalkMap(island: IslandId): WalkMap {
  const map = mapOf(island);
  const st = S.islands[island];
  const n = GRID_N * GRID_N;
  const walk = new Uint8Array(n), swim = new Uint8Array(n), air = new Uint8Array(n), block = new Uint8Array(n);
  const exp = st.expansion;
  for (let idx = 0; idx < n; idx++) {
    const t = map.type[idx];
    if (t === Cell.Land && map.region[idx] <= exp) walk[idx] = 1;
    if (t === Cell.Water) swim[idx] = 1;
    if (t !== Cell.None && t !== Cell.Sea) air[idx] = 1;
  }
  for (const p of st.objects) {
    const def = getItem(p.item);
    if (!def || def.place === 'ground') continue;
    const [w, d] = Grid.footprint(def, p.r);
    for (let j = p.z; j < p.z + d; j++) for (let i = p.x; i < p.x + w; i++) {
      if (!inGrid(i, j)) continue;
      const idx = cellIndex(i, j);
      block[idx] = 1;
      if (map.type[idx] === Cell.Land) walk[idx] = 0;
    }
  }
  return { island, map, walk, swim, air, block };
}

/** 世界坐标所在格子的下标；越界返回 -1 */
export function cellAt(x: number, z: number): number {
  const i = Math.floor(x + HALF), j = Math.floor(z + HALF);
  return inGrid(i, j) ? cellIndex(i, j) : -1;
}
/** 能站在这里（陆地、已开发、无建筑） */
export function canStand(w: WalkMap, x: number, z: number): boolean {
  const idx = cellAt(x, z);
  return idx >= 0 && w.walk[idx] === 1;
}
/** 这里是可游的水面（河、池塘） */
export function inWaterAt(w: WalkMap, x: number, z: number): boolean {
  const idx = cellAt(x, z);
  return idx >= 0 && w.swim[idx] === 1;
}
/** 空中可飞到（岛屿范围内，不在外海） */
export function canFlyAt(w: WalkMap, x: number, z: number): boolean {
  const idx = cellAt(x, z);
  return idx >= 0 && w.air[idx] === 1;
}

export type MoveKind = SpeciesDef['kind'];

/** 某点对这类动物是否可落脚：地面→陆地；水生→陆地或水面；飞行→岛内任意格上空 */
export function canBeAt(w: WalkMap, kind: MoveKind, x: number, z: number): boolean {
  if (kind === 'air') return canFlyAt(w, x, z);
  if (kind === 'water') return canStand(w, x, z) || inWaterAt(w, x, z);
  return canStand(w, x, z);
}

/** 动物脚下的地面高度：水面返回 SEA，其余用与地形网格相同的 islandHeight */
export function surfaceY(w: WalkMap, kind: MoveKind, x: number, z: number): number {
  if (kind !== 'air' && inWaterAt(w, x, z)) return SEA;
  return islandHeight(w.map.def, x, z);
}

/** 在 (cx, cz) 附近随机找一个能落脚的点；找不到返回 null */
export function pickTarget(w: WalkMap, kind: MoveKind, cx: number, cz: number, radius: number, preferWater = false): [number, number] | null {
  for (let k = 0; k < 30; k++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radius;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (!canBeAt(w, kind, x, z)) continue;
    if (preferWater && kind === 'water' && !inWaterAt(w, x, z)) continue;
    return [x, z];
  }
  return null;
}

/** 从 (cx, cz) 向外一圈圈找最近的可落脚点（出生 / 被建筑压住时重新安置） */
export function findSpotNear(w: WalkMap, kind: MoveKind, cx: number, cz: number, preferLand = true): [number, number] | null {
  const ok = (x: number, z: number) => {
    if (!canBeAt(w, kind, x, z)) return false;
    if (kind === 'water' && preferLand && inWaterAt(w, x, z)) return false;
    return true;
  };
  for (let r = 0; r <= 12; r += 0.55) {
    const steps = Math.max(1, Math.round(r * 7));
    const off = r === 0 ? 0 : r;
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2 + r;
      const x = cx + Math.cos(a) * off, z = cz + Math.sin(a) * off;
      if (ok(x, z)) return [x, z];
    }
  }
  return null;
}

/** 最短角度差（b - a），范围 (-π, π] */
export function angleDiff(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
/** 朝目标角度平滑转向，每帧最多转 maxStep 弧度 */
export function turnToward(a: number, b: number, maxStep: number): number {
  const d = angleDiff(a, b);
  if (Math.abs(d) <= maxStep) return b;
  return a + Math.sign(d) * maxStep;
}
