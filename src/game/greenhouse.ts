// 花房玩法：3 个花盆、种子购买、种植 / 浇水 / 收获，以及打卡 / 专注带来的生长值
import { S, markDirty } from '../core/store';
import { bus, EV } from '../core/events';
import { dateKey } from '../core/date';
import { pay } from '../core/economy';
import type { PotState, Price } from '../core/save';
import { addInventory, removeInventory, invCount, grantLoot, SEED_NAMES } from '../world/inventory';
import { getItem } from '../items/catalog';
import type { SeedKind } from '../rooms/types';

// ---------------------------------------------------------------- 种子定义
export interface SeedDef {
  kind: SeedKind;
  /** 仓库里的物品 id */
  item: string;
  name: string;
  /** 成熟需要的生长值 */
  need: number;
  price: Price;
  summary: string;
}
export const SEEDS: Record<SeedKind, SeedDef> = {
  flower: { kind: 'flower', item: 'seed_flower', name: '花种', need: 6, price: { coin: 60 }, summary: '成熟收获：随机花卉 + 果蔬' },
  tree: { kind: 'tree', item: 'seed_tree', name: '树苗', need: 12, price: { coin: 150 }, summary: '成熟收获：随机树木 + 木材' },
  rare: { kind: 'rare', item: 'seed_rare', name: '稀有种子', need: 20, price: { coin: 400 }, summary: '成熟收获：稀有收藏或装饰 + 星光' },
};
export const SEED_LIST: SeedKind[] = ['flower', 'tree', 'rare'];
export const POT_COUNT = 3;
export const WATER_GAIN = 1;
export const FOCUS_MIN_PER_GROW = 10;
/** 每日从打卡 / 专注获得的生长值上限（每个来源分别计） */
export const DAILY_GROW_CAP = { checkin: 12, focus: 12 } as const;

// 收获池：权重越高越常见（只收物品目录里存在的 id）
const FLOWER_POOL: Array<[string, number]> = [
  ['flower_tulip', 2], ['flower_daisy', 2], ['flower_lavender', 2], ['flower_sunflower', 2],
  ['flower_poppy', 2], ['flower_marigold', 2], ['flower_rose', 2], ['flower_bluebell', 2],
  ['flower_hydrangea', 1], ['flower_lily', 1], ['flower_peony', 1], ['flower_dahlia', 1],
];
const TREE_POOL: Array<[string, number]> = [
  ['tree_round', 2], ['tree_pine', 2], ['tree_dead', 2], ['tree_oak', 2], ['tree_birch', 2],
  ['tree_apple', 1], ['tree_bamboo_grove', 1], ['tree_peach', 1], ['tree_willow', 1], ['tree_sakura', 1],
];
const RARE_POOL: Array<[string, number]> = [
  ['decor_lantern', 5], ['decor_gnome', 5], ['decor_wheelbarrow', 4], ['decor_arch', 4], ['decor_trellis', 4],
  ['decor_telescope', 4], ['decor_paper_lantern', 4], ['decor_scarecrow', 4], ['decor_snowman', 3], ['decor_ice_sculpture', 3],
  ['flower_orchid', 6], ['flower_rainbow', 2],
  ['rare_moon_statue', 2], ['rare_time_capsule', 2], ['rare_magic_tree', 2],
  ['rare_torii', 1], ['rare_crystal_tree', 1], ['rare_aurora_lamp', 1], ['rare_goldtree', 1], ['rare_hotair', 1],
  ['rare_rainbow_arch', 0.5], ['rare_star_fountain', 0.5],
];

// ---------------------------------------------------------------- 存档扩展字段
// 存档类型里 PotState / greenhouse 没有“浇水日期 / 今日生长计数”，这里用可选字段挂在同一对象上（会随存档一起序列化）
export interface PotExt extends PotState { watered?: string }
interface GreenhouseExt {
  pots: PotExt[];
  level: number;
  /** 上次统计过的累计打卡数 */
  lastCheckins?: number;
  /** 专注分钟折算后的余数（不足 10 分钟的部分） */
  focusAcc?: number;
  growDate?: string;
  growCheckin?: number;
  growFocus?: number;
}
const gh = () => S.greenhouse as unknown as GreenhouseExt;
const pots = () => gh().pots as PotExt[];

export const seedKindOf = (seed: string | null | undefined): SeedKind | null =>
  seed === 'seed_flower' ? 'flower' : seed === 'seed_tree' ? 'tree' : seed === 'seed_rare' ? 'rare' : null;
export const seedNameOf = (seed: string | null | undefined): string => {
  const k = seedKindOf(seed);
  return k ? SEEDS[k].name : '';
};

export interface PotInfo {
  index: number;
  kind: SeedKind | null;
  seedName: string;
  grow: number;
  need: number;
  /** 生长进度 0~1 */
  frac: number;
  ready: boolean;
  wateredToday: boolean;
}
export function potInfo(i: number): PotInfo {
  const p = pots()[i];
  const kind = seedKindOf(p?.seed);
  const need = kind ? Math.max(1, p.need || SEEDS[kind].need) : 0;
  const grow = kind ? Math.max(0, Math.min(need, p.grow || 0)) : 0;
  return {
    index: i, kind, seedName: kind ? SEEDS[kind].name : '', grow, need,
    frac: need ? grow / need : 0, ready: !!kind && grow >= need, wateredToday: !!kind && p.watered === dateKey(),
  };
}
export const potsInfo = (): PotInfo[] => Array.from({ length: POT_COUNT }, (_, i) => potInfo(i));

/** 花房里飞舞的蝴蝶数量（0~6）：种植 +1，成熟再 +1 */
export function critterCount(): number {
  let n = 0;
  for (const p of pots()) {
    const k = seedKindOf(p?.seed);
    if (!k) continue;
    const need = p.need || SEEDS[k].need;
    n += 1 + (p.grow >= need ? 1 : 0);
  }
  return Math.max(0, Math.min(6, n));
}

// ---------------------------------------------------------------- 随机与产量
function weightedPick(pool: Array<[string, number]>, rnd: () => number = Math.random): string {
  const list = pool.filter(([id]) => !!getItem(id));
  if (!list.length) return '';
  const total = list.reduce((s, [, w]) => s + w, 0);
  let r = rnd() * total;
  for (const [id, w] of list) { r -= w; if (r <= 0) return id; }
  return list[list.length - 1][0];
}

export interface HarvestYield { items: Record<string, number>; price: Price }

/**
 * 收获产量（随花房等级变化）：
 * - 花种：随机花卉 ×(2+bonus) + 果蔬 (2+bonus)
 * - 树苗：随机树木 ×(1+bonus) + 木材 (4 + bonus×2)
 * - 稀有种子：稀有/装饰 ×(3 级双倍，否则 1) + 星光 (1+bonus)
 * bonus = 2 级起 +1；3 级稀有种子双倍。
 */
export function harvestYield(kind: SeedKind, rnd: () => number = Math.random, level = S.greenhouse.level || 1): HarvestYield {
  const lv = Math.max(1, Math.min(3, Math.round(level) || 1));
  const bonus = lv >= 2 ? 1 : 0;
  if (kind === 'flower') {
    const id = weightedPick(FLOWER_POOL, rnd);
    return { items: id ? { [id]: 2 + bonus } : {}, price: { food: 2 + bonus } };
  }
  if (kind === 'tree') {
    const id = weightedPick(TREE_POOL, rnd);
    return { items: id ? { [id]: 1 + bonus } : {}, price: { wood: 4 + bonus * 2 } };
  }
  const mult = lv >= 3 ? 2 : 1;
  const items: Record<string, number> = {};
  for (let i = 0; i < mult; i++) {
    const id = weightedPick(RARE_POOL, rnd);
    if (id) items[id] = (items[id] ?? 0) + 1;
  }
  return { items, price: { star: 1 + bonus } };
}

/** 文字版产量说明（面板用） */
export function yieldText(kind: SeedKind, level = S.greenhouse.level || 1): string {
  const lv = Math.max(1, Math.min(3, Math.round(level) || 1));
  const bonus = lv >= 2 ? 1 : 0;
  if (kind === 'flower') return '随机花卉 ×' + (2 + bonus) + ' + 果蔬 ' + (2 + bonus);
  if (kind === 'tree') return '随机树木 ×' + (1 + bonus) + ' + 木材 ' + (4 + bonus * 2);
  return '稀有/装饰 ×' + (lv >= 3 ? 2 : 1) + ' + 星光 ' + (1 + bonus);
}

// ---------------------------------------------------------------- 操作
export function buySeed(kind: SeedKind, n = 1): { ok: boolean; reason?: string } {
  const def = SEEDS[kind];
  if (!def) return { ok: false, reason: '未知的种子' };
  const count = Math.max(1, Math.round(n));
  const price: Price = { coin: (def.price.coin ?? 0) * count };
  if (!pay(price)) return { ok: false, reason: '金币不足（' + def.name + ' 需要 ' + (def.price.coin ?? 0) + ' 金币）' };
  addInventory(def.item, count);
  bus.emit(EV.toast, { text: '购买了' + def.name + ' ×' + count, icon: 'seed', kind: 'loot' });
  bus.emit(EV.sound, 'buy');
  return { ok: true };
}

export function plantSeed(i: number, kind: SeedKind): { ok: boolean; reason?: string } {
  const p = pots()[i];
  const def = SEEDS[kind];
  if (!p || i < 0 || i >= POT_COUNT) return { ok: false, reason: '没有这个花盆' };
  if (!def) return { ok: false, reason: '未知的种子' };
  if (p.seed) return { ok: false, reason: '这个花盆已经种了' + seedNameOf(p.seed) };
  if (invCount(def.item) < 1) return { ok: false, reason: '仓库里没有' + def.name + '，先购买一颗吧' };
  if (!removeInventory(def.item, 1)) return { ok: false, reason: '仓库里没有' + def.name };
  p.seed = def.item; p.grow = 0; p.need = def.need; delete p.watered;
  bus.emit(EV.toast, { text: '在花盆 ' + (i + 1) + ' 种下了' + def.name + '（需 ' + def.need + ' 点生长值）', icon: 'seed', kind: 'good' });
  bus.emit(EV.sound, 'check');
  markDirty();
  return { ok: true };
}

export function waterPot(i: number): { ok: boolean; reason?: string; ready?: boolean } {
  const p = pots()[i];
  if (!p) return { ok: false, reason: '没有这个花盆' };
  const kind = seedKindOf(p.seed);
  if (!kind) return { ok: false, reason: '花盆里还没有种东西' };
  const today = dateKey();
  if (p.watered === today) return { ok: false, reason: '今天已经浇过水了，明天再来' };
  p.need = p.need || SEEDS[kind].need;
  if (p.grow >= p.need) return { ok: false, reason: '已经成熟了，直接收获吧' };
  const before = p.grow;
  p.grow = Math.min(p.need, p.grow + WATER_GAIN);
  p.watered = today;
  const ready = p.grow >= p.need && before < p.need;
  // 通知房间播放浇水动画
  bus.emit('greenhouse:water', i);
  bus.emit(EV.sound, 'water');
  if (ready) bus.emit(EV.toast, { text: '花盆 ' + (i + 1) + ' 的' + SEEDS[kind].name + '成熟了，可以收获啦', icon: 'leaf', kind: 'good' });
  markDirty();
  return { ok: true, ready };
}

/** 给所有正在生长的花盆增加生长值（新成熟的花盆会提示） */
export function addGrow(n: number, _source: 'checkin' | 'focus' | 'other' = 'other'): number {
  if (!(n > 0)) return 0;
  let changed = 0, matured = 0;
  for (let i = 0; i < POT_COUNT; i++) {
    const p = pots()[i];
    if (!p?.seed) continue;
    const kind = seedKindOf(p.seed);
    if (!kind) continue;
    const need = p.need || SEEDS[kind].need;
    p.need = need;
    if (p.grow >= need) continue;
    p.grow = Math.min(need, p.grow + n);
    changed++;
    if (p.grow >= need) matured++;
  }
  if (changed) {
    if (matured > 0) bus.emit(EV.toast, { text: '花房里有 ' + matured + ' 盆作物成熟了，去花房收获吧', icon: 'leaf', kind: 'good' });
    markDirty();
  }
  return changed;
}

export interface HarvestResult { ok: boolean; reason?: string; yield?: HarvestYield; summary?: string }
export function harvestPot(i: number): HarvestResult {
  const p = pots()[i];
  if (!p) return { ok: false, reason: '没有这个花盆' };
  const kind = seedKindOf(p.seed);
  if (!kind) return { ok: false, reason: '花盆里还没有种东西' };
  const need = p.need || SEEDS[kind].need;
  if (p.grow < need) return { ok: false, reason: '还没成熟（' + p.grow + ' / ' + need + '）' };
  const y = harvestYield(kind);
  p.seed = null; p.grow = 0; p.need = 0; delete p.watered;
  const RES: Record<string, string> = { coin: '金币', wood: '木材', stone: '石材', food: '果蔬', star: '星光' };
  const names = Object.entries(y.items).map(([id, n]) => (getItem(id)?.name ?? SEED_NAMES[id] ?? id) + (n > 1 ? ' ×' + n : ''));
  const resText = (Object.entries(y.price) as Array<[string, number]>).filter(([, n]) => n > 0).map(([r, n]) => (RES[r] ?? r) + ' +' + n);
  grantLoot({ price: y.price, items: y.items, reason: '花房收获' });
  const summary = names.concat(resText).join('、');
  bus.emit(EV.toast, { text: '花房收获：' + summary, icon: 'gift', kind: 'loot' });
  bus.emit(EV.sound, 'harvest');
  markDirty();
  return { ok: true, yield: y, summary };
}

// ---------------------------------------------------------------- 生长值来源：打卡 / 专注
function dailyCap(source: 'checkin' | 'focus'): number {
  const g = gh();
  const today = dateKey();
  if (g.growDate !== today) { g.growDate = today; g.growCheckin = 0; g.growFocus = 0; }
  const key = source === 'checkin' ? 'growCheckin' : 'growFocus';
  return Math.max(0, (g[key] ?? 0));
}
function consumeCap(source: 'checkin' | 'focus', want: number): number {
  const used = dailyCap(source);
  const allow = Math.max(0, Math.min(want, DAILY_GROW_CAP[source] - used));
  if (allow <= 0) return 0;
  const g = gh();
  if (source === 'checkin') g.growCheckin = used + allow; else g.growFocus = used + allow;
  return allow;
}

function onHabits() {
  const g = gh();
  const cur = S.stats.checkins;
  if (g.lastCheckins === undefined || cur < g.lastCheckins) { g.lastCheckins = cur; return; }
  const d = cur - g.lastCheckins;
  if (d <= 0) return;
  g.lastCheckins = cur;
  const add = consumeCap('checkin', d);
  if (add > 0) addGrow(add, 'checkin');
  else markDirty();
}

function onFocusDone(p: unknown) {
  const o = p as { minutes?: number } | null;
  const min = Math.max(0, Math.floor(o?.minutes ?? 0));
  if (min <= 0) return;
  const g = gh();
  g.focusAcc = (g.focusAcc ?? 0) + min;
  const gains = Math.floor(g.focusAcc / FOCUS_MIN_PER_GROW);
  g.focusAcc -= gains * FOCUS_MIN_PER_GROW;
  if (gains > 0) {
    const add = consumeCap('focus', gains);
    if (add > 0) addGrow(add, 'focus');
    else markDirty();
  } else markDirty();
}

let started = false;
export function startGreenhouse() {
  if (started) return;
  started = true;
  bus.on(EV.habits, onHabits);
  bus.on(EV.focusDone, onFocusDone);
  // 读档完成后记录打卡数基线（启动过程是同步的，setTimeout(0) 在 boot 之后执行）：
  // 这样已有存档的“读档后第一次打卡”也能正常 +1 生长值，而不会把历史打卡一次性算进来。
  setTimeout(() => {
    const g = gh();
    if (g.lastCheckins === undefined) g.lastCheckins = S.stats.checkins;
  }, 0);
}
