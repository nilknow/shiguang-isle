// 咖啡馆玩法：动物客人来访、煮咖啡、小费罐与称号成长
import { S, markDirty } from '../core/store';
import { bus, EV } from '../core/events';
import { dateKey } from '../core/date';
import { pay, gain } from '../core/economy';
import { mulberry32, hashStr } from '../gfx/geo';
import { getSpecies } from '../animals/species/index';
import type { AnimalState } from '../core/save';
import type { IslandId } from '../items/types';

// ---------------------------------------------------------------- 存档扩展字段
export interface CafeExt {
  level: number;
  tip: number;
  served: number;
  tipDate: string;
  /** 当天日期与已煮次数 */
  brewDate?: string;
  brewed?: number;
  /** 当天已端上桌的餐点数（0~4，用于房间表现） */
  servedDate?: string;
  servedToday?: number;
}
const cs = () => S.cafe as unknown as CafeExt;

// ---------------------------------------------------------------- 数值
export const MAX_BREW_PER_DAY = 3;
/** 煮咖啡动画时长（毫秒），与房间 brew() 的 3 秒一致 */
export const BREW_MS = 3000;
/** 每位客人基础小费 */
export const BASE_TIP = 15;
/** 每 1 颗亲密度心提高的小费比例 */
export const HEART_TIP_BONUS = 0.2;
/** 建筑等级 1 / 2 / 3 的小费倍率 */
export const LEVEL_TIP_MULT = [1, 1.25, 1.5] as const;
/** 建筑等级 1 / 2 / 3 每天最多来访的客人数（下标 = 等级） */
export const MAX_GUESTS_BY_LEVEL = [0, 2, 3, 4] as const;
/** 客人抽选权重 = 1 + 亲密度 × 0.8（亲密度越高越常来） */
export const GUEST_HEARTS_WEIGHT = 0.8;
export const MAX_SEATS = 4;

export function levelTipMult(level = S.cafe.level || 1): number {
  const lv = Math.max(1, Math.min(3, Math.round(level) || 1));
  return LEVEL_TIP_MULT[lv - 1];
}
export function maxGuests(level = S.cafe.level || 1): number {
  const lv = Math.max(1, Math.min(3, Math.round(level) || 1));
  return MAX_GUESTS_BY_LEVEL[lv];
}
/** 一位客人（亲密度 hearts 颗心）留下的小费 */
export function tipPerGuest(hearts: number, level = S.cafe.level || 1): number {
  return Math.max(1, Math.round(BASE_TIP * (1 + Math.max(0, hearts) * HEART_TIP_BONUS) * levelTipMult(level)));
}

// ---------------------------------------------------------------- 称号
export const TITLE_STEP = 10;
export const CAFE_TITLES: Array<{ need: number; name: string }> = [
  { need: 0, name: '新开张的小摊' },
  { need: 10, name: '街角小店' },
  { need: 20, name: '人气咖啡馆' },
  { need: 30, name: '口碑名店' },
  { need: 40, name: '小岛招牌' },
  { need: 50, name: '传奇咖啡馆' },
];
export interface TitleInfo { index: number; name: string; next: { need: number; name: string } | null; remain: number }
export function titleInfo(served = S.cafe.served): TitleInfo {
  let i = 0;
  for (let k = 0; k < CAFE_TITLES.length; k++) if (served >= CAFE_TITLES[k].need) i = k;
  const next = CAFE_TITLES[i + 1] ?? null;
  return { index: i, name: CAFE_TITLES[i].name, next, remain: next ? next.need - served : 0 };
}

// ---------------------------------------------------------------- 客人
export interface CafeGuest { id: string; name: string; species: string; speciesName: string; hearts: number; island: IslandId }

function knownOn(island: IslandId = S.current): AnimalState[] {
  return Object.values(S.animals).filter((a) => a.met !== false && a.island === island && !!getSpecies(a.species));
}

/**
 * 今日来访的客人：按“日期 + 岛屿”做确定性抽取，同一天内稳定；亲密度越高权重越大。
 * 伙伴（S.companion）不进客座，而是站到吧台后当咖啡师。
 */
export function todayGuests(date = dateKey(), island: IslandId = S.current): CafeGuest[] {
  const pool = knownOn(island).filter((a) => a.id !== S.companion);
  if (!pool.length) return [];
  const want = Math.min(pool.length, maxGuests(), MAX_SEATS);
  const rnd = mulberry32(hashStr(date + '|cafe|' + island));
  const left = [...pool];
  const out: CafeGuest[] = [];
  while (out.length < want && left.length) {
    const weights = left.map((a) => 1 + Math.max(0, a.hearts) * GUEST_HEARTS_WEIGHT);
    const total = weights.reduce((s, w) => s + w, 0);
    let r = rnd() * total;
    let pick = left.length - 1;
    for (let i = 0; i < left.length; i++) { r -= weights[i]; if (r <= 0) { pick = i; break; } }
    const a = left.splice(pick, 1)[0];
    const sp = getSpecies(a.species);
    out.push({ id: a.id, name: a.name || sp?.name || '客人', species: a.species, speciesName: sp?.name ?? a.species, hearts: Math.max(0, a.hearts), island: a.island });
  }
  return out;
}

/** 吧台后的咖啡师：优先玩家的伙伴（S.companion），否则从当前岛已认识、又没坐在客座上的动物里选一位 */
export function counterAnimal(guests: CafeGuest[] = todayGuests()): { id: string; name: string; species: string } | null {
  const all = Object.values(S.animals).filter((a) => a.met !== false && !!getSpecies(a.species));
  const comp = S.companion ? all.find((a) => a.id === S.companion) : undefined;
  if (comp) return { id: comp.id, name: comp.name || getSpecies(comp.species)?.name || '咖啡师', species: comp.species };
  const seatIds = new Set(guests.map((g) => g.id));
  // 优先会走路的地面动物当咖啡师（蝴蝶 / 蜜蜂之类留给客座或花房）
  const others = all.filter((a) => a.island === S.current && !seatIds.has(a.id));
  const other = others.find((a) => getSpecies(a.species)?.kind === 'ground') ?? others[0];
  return other ? { id: other.id, name: other.name || getSpecies(other.species)?.name || '咖啡师', species: other.species } : null;
}

export interface BrewPreview { guests: number; tip: number; level: number; mult: number }
export function previewBrew(guests: CafeGuest[] = todayGuests()): BrewPreview {
  const lv = Math.max(1, Math.min(3, S.cafe.level || 1));
  return { guests: guests.length, tip: guests.reduce((s, g) => s + tipPerGuest(g.hearts, lv), 0), level: lv, mult: levelTipMult(lv) };
}

// ---------------------------------------------------------------- 每日状态
function resetDaily() {
  const c = cs();
  const today = dateKey();
  if (c.brewDate !== today) { c.brewDate = today; c.brewed = 0; }
  if (c.servedDate !== today) { c.servedDate = today; c.servedToday = 0; }
}
export function brewsToday(): number { resetDaily(); return cs().brewed ?? 0; }
export function brewsLeft(): number { return Math.max(0, MAX_BREW_PER_DAY - brewsToday()); }
export function servedToday(): number { resetDaily(); return Math.max(0, Math.min(MAX_SEATS, cs().servedToday ?? 0)); }
export function claimedToday(): boolean { return cs().tipDate === dateKey(); }

// ---------------------------------------------------------------- 煮咖啡
export interface BrewResult { guests: number; tip: number; served: number }
let brewing: Promise<BrewResult> | null = null;
let brewTimer: ReturnType<typeof setTimeout> | null = null;
let brewFinish: (() => void) | null = null;
let brewStartedAt = 0;

export const isBrewing = () => brewing !== null;
export function brewProgress(): number {
  return brewing ? Math.max(0, Math.min(1, (Date.now() - brewStartedAt) / BREW_MS)) : 0;
}
/** 测试/调试用：立刻结算正在进行的煮咖啡（正常玩法不需要） */
export function finishBrewNow() {
  if (!brewFinish) return;
  if (brewTimer) { clearTimeout(brewTimer); brewTimer = null; }
  const f = brewFinish;
  brewFinish = null;
  f();
}

function completeBrew(guests: CafeGuest[]): BrewResult {
  const c = cs();
  const today = dateKey();
  const n = guests.length;
  const tip = guests.reduce((s, g) => s + tipPerGuest(g.hearts), 0);
  c.tip += tip;
  c.served += n;
  if (c.servedDate !== today) { c.servedDate = today; c.servedToday = 0; }
  c.servedToday = Math.min(MAX_SEATS, (c.servedToday ?? 0) + n);
  markDirty();
  bus.emit('cafe:brew', { phase: 'done', guests: n, tip });
  bus.emit(EV.toast, { text: '服务了 ' + n + ' 位客人，小费罐 +' + tip + ' 金币', icon: 'cup', kind: 'good' });
  bus.emit(EV.sound, 'coin');
  return { guests: n, tip, served: n };
}

/**
 * 煮咖啡：消耗 1 果蔬 → 房间播放约 3 秒的 brew() 动画 → 服务今日来访的客人 → 小费累计到 S.cafe.tip。
 * 返回的 result 在动画结束、结算完成后 resolve。
 */
export function brewCoffee(): { ok: boolean; reason?: string; result?: Promise<BrewResult> } {
  if (brewing) return { ok: false, reason: '正在煮咖啡，稍等一下' };
  resetDaily();
  const c = cs();
  if ((c.brewed ?? 0) >= MAX_BREW_PER_DAY) return { ok: false, reason: '今天已经煮了 ' + MAX_BREW_PER_DAY + ' 次咖啡，明天再来吧' };
  const guests = todayGuests();
  if (!guests.length) return { ok: false, reason: '今天没有动物客人来访，先去岛上认识一些小动物吧' };
  if (!pay({ food: 1 })) return { ok: false, reason: '果蔬不足，煮咖啡需要 1 份果蔬' };
  c.brewed = (c.brewed ?? 0) + 1;
  c.brewDate = dateKey();
  brewStartedAt = Date.now();
  let resolveFn: (r: BrewResult) => void = () => { /* 占位，下面同步赋值 */ };
  const result = new Promise<BrewResult>((resolve) => { resolveFn = resolve; });
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    brewTimer = null;
    brewFinish = null;
    brewing = null;
    resolveFn(completeBrew(guests));
  };
  brewing = result;
  brewFinish = finish;
  brewTimer = setTimeout(finish, BREW_MS);
  bus.emit('cafe:brew', { phase: 'start', guests: guests.length });
  markDirty();
  return { ok: true, result };
}

/** 领取小费：每天一次，把 S.cafe.tip 全部转入钱包并记录 S.cafe.tipDate */
export function claimTip(): { ok: boolean; reason?: string; amount?: number } {
  const c = cs();
  const today = dateKey();
  if (c.tipDate === today) return { ok: false, reason: '今天已经领过小费了，明天再来吧' };
  if (c.tip <= 0) return { ok: false, reason: '小费罐还是空的，先煮一壶咖啡招待客人吧' };
  const amount = Math.round(c.tip);
  c.tip = 0;
  c.tipDate = today;
  gain({ coin: amount }, '咖啡馆小费');
  bus.emit(EV.toast, { text: '领取了小费 ' + amount + ' 金币', icon: 'coin', kind: 'loot' });
  bus.emit(EV.sound, 'coin');
  markDirty();
  return { ok: true, amount };
}
