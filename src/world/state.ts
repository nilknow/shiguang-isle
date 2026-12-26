// 岛屿状态操作：放置/移动/收回、购买、扩建、解锁新岛、快照与历程
import { S, markDirty, unlocked } from '../core/store';
import { bus, EV } from '../core/events';
import { dateKey } from '../core/date';
import { uid } from '../core/save';
import type { IslandId, Price } from '../items/types';
import type { IslandState, Placement, Snapshot } from '../core/save';
import { canAfford, pay, levelOf } from '../core/economy';
import { addInventory, removeInventory, invCount } from './inventory';
import { getItem, allItems } from '../items/catalog';
import { Grid } from './grid';
import { ISLANDS, EXPANSIONS, buildMap, type IslandMap } from './islands';
import { bump } from '../growth/progress';

const maps = new Map<IslandId, IslandMap>();
const grids = new Map<IslandId, Grid>();
let defs: Map<string, ItemDefLike> | null = null;
type ItemDefLike = NonNullable<ReturnType<typeof getItem>>;

export const mapOf = (id: IslandId = S.current): IslandMap => {
  let m = maps.get(id);
  if (!m) { m = buildMap(ISLANDS[id]); maps.set(id, m); }
  return m;
};
export const gridOf = (id: IslandId = S.current): Grid => {
  let g = grids.get(id);
  if (!g) {
    if (!defs) { defs = new Map(); for (const d of allItems()) defs.set(d.id, d); }
    g = new Grid(mapOf(id), S.islands[id]);
    g.defs = defs as unknown as Map<string, ItemDefLike>;
    grids.set(id, g);
  }
  return g;
};
/** 物品目录变化（子模块热更新）后刷新定义表 */
export function refreshItemDefs() {
  defs = null;
  grids.clear();
}
export const curIsland = (): IslandState => S.islands[S.current];

function changed(what: string) {
  gridOf().rebuild(curIsland());
  bus.emit(EV.island, what);
  markDirty();
}

export function addMilestone(icon: string, text: string) {
  S.history.unshift({ ts: Date.now(), date: dateKey(), icon, text });
  if (S.history.length > 300) S.history.length = 300;
  markDirty();
}

// ---------------------------------------------------------------- 物品解锁与价格
export const itemUnlocked = (def: ItemDefLike): boolean => unlocked() || (def.level ?? 1) <= levelOf(S.xp);
/** 非卖品在测试模式下按稀有度定价，方便直接体验 */
export function priceOf(def: ItemDefLike): Price {
  if (def.price) return def.price;
  const fallback = [0, 100, 400, 1200, 3000][def.rarity];
  return { coin: fallback };
}
export const itemPurchasable = (def: ItemDefLike): boolean => unlocked() || !def.source || def.source === 'shop';
export const itemIslandOk = (def: ItemDefLike): boolean => unlocked() || !def.island || def.island === S.current;

export function buyItem(id: string): { ok: boolean; reason?: string } {
  const def = getItem(id);
  if (!def) return { ok: false, reason: '物品不存在' };
  if (!itemUnlocked(def)) return { ok: false, reason: '等级不足' };
  if (!itemPurchasable(def)) return { ok: false, reason: '非卖品' };
  if (!itemIslandOk(def)) return { ok: false, reason: '其它岛屿的专属物品' };
  if (def.functional && curIsland().buildings[def.id]) return { ok: false, reason: '这座岛上已经建过了' };
  if (!pay(priceOf(def))) return { ok: false, reason: '资源不足' };
  addInventory(id, 1);
  S.stats.bought++;
  return { ok: true };
}

// ---------------------------------------------------------------- 放置 / 移动 / 收回
function layerOf(def: ItemDefLike): 'ground' | 'objects' {
  return def.place === 'ground' ? 'ground' : 'objects';
}

export function canPlace(item: string, x: number, z: number, r: number, ignore?: Placement | null): { ok: boolean; reason?: string } {
  const def = getItem(item);
  if (!def) return { ok: false, reason: '物品不存在' };
  return gridOf().check(def, x, z, r, curIsland().expansion, ignore);
}

export function placeItem(item: string, x: number, z: number, r: number): Placement | null {
  const def = getItem(item);
  if (!def) return null;
  const st = curIsland();
  if (!gridOf().check(def, x, z, r, st.expansion).ok) return null;
  if (!removeInventory(item, 1)) return null;
  const p: Placement = { id: uid(), item, x, z, r: ((r % 4) + 4) % 4 };
  if (def.functional) {
    if (st.buildings[def.id]) { addInventory(item, 1); return null; }
    st.buildings[def.id] = 1; p.lv = 1;
  }
  st[layerOf(def)].push(p);
  S.stats.placed++;
  bump('place');
  addMilestone('🏡', '在' + ISLANDS[S.current].name + '放置了「' + def.name + '」');
  changed('place');
  return p;
}

export function movePlacement(id: string, x: number, z: number, r: number): boolean {
  const st = curIsland();
  const p = st.objects.find((o) => o.id === id) ?? st.ground.find((o) => o.id === id);
  if (!p) return false;
  const def = getItem(p.item);
  if (!def) return false;
  if (!gridOf().check(def, x, z, r, st.expansion, p).ok) return false;
  p.x = x; p.z = z; p.r = ((r % 4) + 4) % 4;
  changed('move');
  return true;
}

/** 原地旋转 90°；若旋转后占地不合法，尝试微调位置 */
export function rotatePlacement(id: string, dir = 1): boolean {
  const st = curIsland();
  const p = st.objects.find((o) => o.id === id) ?? st.ground.find((o) => o.id === id);
  if (!p) return false;
  const def = getItem(p.item);
  if (!def) return false;
  const g = gridOf();
  const r = (((p.r + dir) % 4) + 4) % 4;
  const [ow, od] = Grid.footprint(def, p.r), [nw, nd] = Grid.footprint(def, r);
  // 以中心为轴换算新左上角
  const cx = p.x + ow / 2, cz = p.z + od / 2;
  const tries: Array<[number, number]> = [[Math.round(cx - nw / 2), Math.round(cz - nd / 2)], [p.x, p.z], [p.x - 1, p.z], [p.x, p.z - 1], [p.x + 1, p.z], [p.x, p.z + 1]];
  for (const [x, z] of tries) {
    if (g.check(def, x, z, r, st.expansion, p).ok) { p.x = x; p.z = z; p.r = r; changed('rotate'); return true; }
  }
  return false;
}

export function storePlacement(id: string): boolean {
  const st = curIsland();
  for (const layer of ['objects', 'ground'] as const) {
    const i = st[layer].findIndex((o) => o.id === id);
    if (i < 0) continue;
    const p = st[layer][i];
    const def = getItem(p.item);
    st[layer].splice(i, 1);
    if (def?.functional) delete st.buildings[p.item];
    addInventory(p.item, 1);
    changed('store');
    return true;
  }
  return false;
}

export function findPlacement(id: string): Placement | null {
  const st = curIsland();
  return st.objects.find((o) => o.id === id) ?? st.ground.find((o) => o.id === id) ?? null;
}

/** 建筑升级（功能建筑 1→3 级） */
export const UPGRADE_COST: Record<number, Price> = { 2: { coin: 800, wood: 60, stone: 60 }, 3: { coin: 2000, wood: 120, stone: 120, star: 6 } };
export const UPGRADE_LEVEL: Record<number, number> = { 2: 5, 3: 10 };
export function upgradeBuilding(id: string): { ok: boolean; reason?: string } {
  const st = curIsland();
  const lv = st.buildings[id];
  const p = st.objects.find((o) => o.item === id);
  if (!lv || !p) return { ok: false, reason: '建筑不存在' };
  if (lv >= 3) return { ok: false, reason: '已是最高等级' };
  if (!unlocked() && levelOf(S.xp) < UPGRADE_LEVEL[lv + 1]) return { ok: false, reason: '需要岛屿等级 ' + UPGRADE_LEVEL[lv + 1] };
  if (!pay(UPGRADE_COST[lv + 1])) return { ok: false, reason: '资源不足' };
  st.buildings[id] = lv + 1;
  p.lv = lv + 1;
  const def = getItem(id);
  addMilestone('🏛️', '「' + (def?.name ?? id) + '」升到 ' + (lv + 1) + ' 级');
  changed('upgrade');
  return { ok: true };
}

// ---------------------------------------------------------------- 扩建与解锁
export function expansionInfo(id: IslandId = S.current) {
  const st = S.islands[id];
  const next = EXPANSIONS[st.expansion];
  return next ? { done: false as const, level: next.level, price: next.price as Price, index: st.expansion + 1, total: EXPANSIONS.length } : { done: true as const };
}
export function expandIsland(): { ok: boolean; reason?: string } {
  const st = curIsland();
  const info = expansionInfo();
  if (info.done) return { ok: false, reason: '已经全部开发' };
  if (!unlocked() && levelOf(S.xp) < info.level) return { ok: false, reason: '需要岛屿等级 ' + info.level };
  if (!pay(info.price)) return { ok: false, reason: '资源不足' };
  st.expansion++;
  addMilestone('🔨', ISLANDS[S.current].name + '扩建到第 ' + (st.expansion + 1) + ' 片区域');
  changed('expand');
  return { ok: true };
}

export function unlockIsland(id: IslandId): { ok: boolean; reason?: string } {
  const def = ISLANDS[id];
  if (S.islands[id].unlocked) return { ok: true };
  if (!unlocked() && levelOf(S.xp) < def.unlock.level) return { ok: false, reason: '需要岛屿等级 ' + def.unlock.level };
  if (!pay(def.unlock.price)) return { ok: false, reason: '资源不足' };
  S.islands[id].unlocked = true;
  addMilestone('⛵', '解锁了新岛屿「' + def.name + '」');
  bus.emit(EV.island, 'unlock');
  markDirty();
  return { ok: true };
}
export function setCurrentIsland(id: IslandId): boolean {
  if (!S.islands[id].unlocked || S.current === id) return false;
  S.current = id;
  bus.emit(EV.island, 'switch');
  markDirty();
  return true;
}

// ---------------------------------------------------------------- 快照（时光机）
function tableIndex(item: string): number {
  let i = S.itemTable.indexOf(item);
  if (i < 0) { S.itemTable.push(item); i = S.itemTable.length - 1; }
  return i;
}
function pack(list: Placement[]): Array<[number, number, number, number]> {
  return list.filter((p) => getItem(p.item)).map((p) => [tableIndex(p.item), p.x, p.z, p.r]);
}
export function unpack(arr: Array<[number, number, number, number]>): Placement[] {
  return arr.map(([t, x, z, r], i) => ({ id: 'snap_' + i, item: S.itemTable[t] ?? '', x, z, r }));
}
/** 记录当前岛屿布局（每天保留一帧，当天再次变化时覆盖当天那一帧） */
export function snapshotNow(force = false) {
  const today = dateKey();
  const st = curIsland();
  const list = S.snapshots[S.current];
  const last = list[list.length - 1];
  const snap: Snapshot = { date: today, ts: Date.now(), level: levelOf(S.xp), objects: pack(st.objects), ground: pack(st.ground) };
  if (!force && last && last.date === today) { list[list.length - 1] = snap; }
  else {
    list.push(snap);
    if (list.length > 90) {
      // 保留最近 45 帧；更早的每月保留一帧
      const recent = list.slice(-45);
      const older = list.slice(0, -45);
      const byMonth = new Map<string, Snapshot>();
      for (const s of older) if (!byMonth.has(s.date.slice(0, 7))) byMonth.set(s.date.slice(0, 7), s);
      S.snapshots[S.current] = [...byMonth.values(), ...recent];
    }
  }
  markDirty();
}
export const inv = { count: invCount };
