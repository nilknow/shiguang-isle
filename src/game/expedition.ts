// 动物探险：派出、计时、归来结算与奖励（探险面板与动物系统共用）
import { S, markDirty } from '../core/store';
import { bus, EV } from '../core/events';
import { uid, type Expedition, type Price } from '../core/save';
import { grantLoot } from '../world/inventory';
import { getItem, itemsForIsland } from '../items/catalog';
import type { IslandId, ItemDef } from '../items/types';
import { ISLANDS, ISLAND_ORDER } from '../world/islands';
import { addMilestone } from '../world/state';

/** 可选的行程时长（分钟） */
export const EXP_DURS = [30, 60, 120] as const;
export const DUR_LABEL: Record<number, string> = { 30: '30 分钟', 60: '1 小时', 120: '2 小时' };
/** 同一时间最多几支队伍在外 */
export const MAX_TEAMS = 2;
/** 派去远征需要的最低亲密度（颗心） */
export const EXP_MIN_HEARTS = 1;

export interface Dest { id: string; island: IslandId; label: string; sub: string; local: boolean }

/** 可选目的地：本岛远方 + 已解锁的其它岛屿 */
export function destinations(from: IslandId = S.current): Dest[] {
  const out: Dest[] = [{ id: 'local', island: from, label: ISLANDS[from].name + '深处', sub: '本岛远行', local: true }];
  for (const id of ISLAND_ORDER) {
    if (id === from || !S.islands[id].unlocked) continue;
    out.push({ id: 'island:' + id, island: id, label: ISLANDS[id].name, sub: '跨岛远征', local: false });
  }
  return out;
}

export const destName = (e: Pick<Expedition, 'island'>): string => ISLANDS[e.island]?.name ?? '远方';

// ---------------------------------------------------------------- 物品池
const poolCache = new Map<IslandId, ItemDef[]>();

/** 目的地岛的探险物品池：该岛可用的、稀有度 ≤ 3 的非建筑物品（不含栖息地、成就 / 活动专属） */
export function expeditionPool(island: IslandId): ItemDef[] {
  let p = poolCache.get(island);
  if (!p) {
    p = itemsForIsland(island).filter((d) =>
      d.rarity <= 3 && d.cat !== 'building' && d.cat !== 'habitat' && d.source !== 'achievement' && d.source !== 'event');
    poolCache.set(island, p);
  }
  return p;
}

export interface Loot { price: Price; items: Record<string, number> }
interface Weighted { w: number; def: ItemDef }
function pickWeighted(list: ItemDef[], weight: (d: ItemDef) => number, avoid?: string): ItemDef | null {
  const arr: Weighted[] = [];
  let total = 0;
  for (const d of list) {
    if (d.id === avoid) continue;
    const w = weight(d);
    if (w <= 0) continue;
    arr.push({ w, def: d });
    total += w;
  }
  if (!arr.length || total <= 0) return null;
  let r = Math.random() * total;
  for (const e of arr) { r -= e.w; if (r <= 0) return e.def; }
  return arr[arr.length - 1].def;
}

/** 按目的地与行程时长掷奖励：金币 + 木材 / 石材 + 1~2 件物品（小概率稀有） */
export function rollLoot(island: IslandId, durMin: number): Loot {
  const mult = durMin >= 120 ? 4 : durMin >= 60 ? 2 : 1;
  const price: Price = {
    coin: Math.round((35 + Math.random() * 25) * mult),
    wood: Math.round((3 + Math.random() * 3) * mult),
    stone: Math.round((2 + Math.random() * 3) * mult),
  };
  const pool = expeditionPool(island);
  // 稀有度权重：普通 6 / 优良 3 / 稀有 1（2 小时行程提高到 2）
  const weight = (d: ItemDef) => (d.rarity === 1 ? 6 : d.rarity === 2 ? 3 : durMin >= 120 ? 2 : 1);
  const n = durMin >= 120 ? 2 : Math.random() < 0.55 ? 2 : 1;
  const items: Record<string, number> = {};
  let last = '';
  for (let k = 0; k < n; k++) {
    const d = pickWeighted(pool, weight, last);
    if (!d) break;
    items[d.id] = (items[d.id] ?? 0) + 1;
    last = d.id;
  }
  return { price, items };
}

export function lootText(l: Loot): string {
  const parts: string[] = [];
  if (l.price.coin) parts.push('金币 ×' + Math.round(l.price.coin));
  if (l.price.wood) parts.push('木材 ×' + Math.round(l.price.wood));
  if (l.price.stone) parts.push('石材 ×' + Math.round(l.price.stone));
  for (const [id, n] of Object.entries(l.items)) parts.push((getItem(id)?.name ?? id) + ' ×' + n);
  return parts.join('、');
}

// ---------------------------------------------------------------- 查询
export const activeExpeditions = (): Expedition[] => S.expeditions.filter((e) => !e.done);
export const animalAway = (id: string): boolean => S.expeditions.some((e) => !e.done && e.animal === id);
export const elapsedSec = (e: Expedition, now = Date.now()): number => Math.max(0, (now - e.start) / 1000);
export const remainSec = (e: Expedition, now = Date.now()): number => (e.done ? 0 : Math.max(0, e.need - elapsedSec(e, now)));
export const progressOf = (e: Expedition, now = Date.now()): number => (e.done ? 1 : Math.min(1, elapsedSec(e, now) / Math.max(1, e.need)));

// ---------------------------------------------------------------- 派出 / 结算
export function startExpedition(animalId: string, island: IslandId, durMin: number): { ok: boolean; reason?: string; exp?: Expedition } {
  const a = S.animals[animalId];
  if (!a) return { ok: false, reason: '没有这只小动物' };
  if (animalAway(animalId)) return { ok: false, reason: a.name + ' 已经在探险途中了' };
  if (a.hearts < EXP_MIN_HEARTS) return { ok: false, reason: '亲密度达到 ' + EXP_MIN_HEARTS + ' 颗心后才能派去探险' };
  if (activeExpeditions().length >= MAX_TEAMS) return { ok: false, reason: '同一时间最多派出 ' + MAX_TEAMS + ' 支探险队' };
  if (!S.islands[island]?.unlocked) return { ok: false, reason: '目的地还没解锁' };
  if (!(EXP_DURS as readonly number[]).includes(durMin)) return { ok: false, reason: '不支持的行程时长' };

  const exp: Expedition = { id: uid(), animal: animalId, island, start: Date.now(), dur: durMin, progress: 0, need: durMin * 60, done: false };
  // 清掉太旧的已归来记录，只保留最近 8 条
  const done = S.expeditions.filter((e) => e.done);
  if (done.length >= 8) {
    const drop = new Set(done.slice(0, done.length - 7).map((e) => e.id));
    S.expeditions = S.expeditions.filter((e) => !drop.has(e.id));
  }
  S.expeditions.push(exp);
  addMilestone('⛵', a.name + ' 出发去' + destName(exp) + '探险了（' + (DUR_LABEL[durMin] ?? durMin + ' 分钟') + '）');
  bus.emit(EV.toast, { text: a.name + ' 出发去' + destName(exp) + '探险了，' + (DUR_LABEL[durMin] ?? durMin + ' 分钟') + '后回来', icon: 'compass', kind: 'good' });
  bus.emit(EV.animals);
  markDirty();
  return { ok: true, exp };
}

function finish(e: Expedition): string {
  const a = S.animals[e.animal];
  const name = a?.name ?? '小动物';
  const loot = rollLoot(e.island, e.dur);
  e.done = true;
  e.progress = e.need;
  grantLoot({ price: loot.price, items: loot.items, quiet: true });
  const txt = lootText(loot);
  bus.emit(EV.toast, { text: name + ' 从' + destName(e) + '探险回来了！带回 ' + txt, icon: 'gift', kind: 'loot', ms: 5600 });
  addMilestone('🎒', name + ' 从' + destName(e) + '探险归来，带回 ' + txt);
  bus.emit(EV.animals);
  markDirty();
  return txt;
}

/** 推进计时：到点的队伍自动归来并结算。返回本次刚完成的队伍 */
export function tickExpeditions(now = Date.now()): Expedition[] {
  const out: Expedition[] = [];
  for (const e of S.expeditions) {
    if (e.done) continue;
    const el = (now - e.start) / 1000;
    e.progress = Math.min(e.need, Math.floor(el));
    if (el >= e.need) { finish(e); out.push(e); }
  }
  return out;
}

/** 测试模式：立即完成 */
export function completeNow(id: string): { ok: boolean; reason?: string; text?: string } {
  const e = S.expeditions.find((x) => x.id === id);
  if (!e) return { ok: false, reason: '这支探险队不存在' };
  if (e.done) return { ok: false, reason: '已经回来了' };
  if (!S.testMode) return { ok: false, reason: '只有测试模式可以立即完成' };
  const text = finish(e);
  return { ok: true, text };
}

/** 收起一条已归来的记录 */
export function dismissExpedition(id: string): boolean {
  const i = S.expeditions.findIndex((x) => x.id === id && x.done);
  if (i < 0) return false;
  S.expeditions.splice(i, 1);
  bus.emit(EV.animals);
  markDirty();
  return true;
}
