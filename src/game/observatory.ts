// 观星室玩法：8 个星座（由 growth/progress 的指标点亮）、每晚观星奖励与望远镜指向
import { S, markDirty } from '../core/store';
import { bus, EV } from '../core/events';
import { dateKey } from '../core/date';
import { gain } from '../core/economy';
import { CONSTELLATIONS, constellationLit, updateConstellations } from '../growth/progress';
import type { Price } from '../core/save';

// ---------------------------------------------------------------- 存档扩展字段
export interface ObsExt {
  level: number;
  lit: Record<string, number>;
  done: Record<string, boolean>;
  /** 最近一次观星的日期、当天的星座与星光数 */
  watchDate?: string;
  watchId?: string;
  watchStar?: number;
}
const os = () => S.observatory as unknown as ObsExt;

/** 房间转向某个星座的事件（rooms.ts 订阅后驱动天文望远镜） */
export const LOOK_EVENT = 'observatory:look';
/** 让房间里的望远镜看向某个星座（id 为 null 时回正） */
export function lookAt(id: string | null) {
  bus.emit(LOOK_EVENT, id);
}

// ---------------------------------------------------------------- 星座
export interface ConstellationInfo {
  id: string;
  name: string;
  desc: string;
  metric: string;
  lit: number;
  total: number;
  ratio: number;
  done: boolean;
}
export function constellations(): ConstellationInfo[] {
  return CONSTELLATIONS.map((c) => {
    const total = c.thresholds.length;
    const lit = Math.max(0, Math.min(total, constellationLit(c)));
    return { id: c.id, name: c.name, desc: c.desc, metric: c.metric, lit, total, ratio: total ? lit / total : 0, done: !!S.observatory.done[c.id] || lit >= total };
  });
}
export const litStars = () => constellations().reduce((s, c) => s + c.lit, 0);
export const totalStars = () => CONSTELLATIONS.reduce((s, c) => s + c.thresholds.length, 0);
export const doneCount = () => constellations().filter((c) => c.done).length;

/** 按当前指标刷新各星座点亮数（report 只更新成就，点亮数要由 updateConstellations 写入存档；全部点亮的奖励只在这里发一次） */
export function refresh() {
  updateConstellations();
}

// ---------------------------------------------------------------- 每晚观星
/** 基础星光与“每多少颗点亮星 +1 星光” */
export const STAR_BASE = 1;
export const STARS_PER_BONUS = 4;
/** 今晚观星可得的星光：1 + floor(已点亮星数 / 4) */
export function stargazeReward(lit = litStars()): number {
  return STAR_BASE + Math.floor(Math.max(0, lit) / STARS_PER_BONUS);
}
export function watchedToday(): boolean { return os().watchDate === dateKey(); }

/** 今晚的“主角星座”：优先还没点亮完、进度最接近完成的那个（进度相同取点亮星数多的） */
export function pickFeatured(): ConstellationInfo {
  const list = constellations();
  const open = list.filter((c) => !c.done);
  if (open.length) {
    return open.slice().sort((a, b) => (b.ratio - a.ratio) || (b.lit - a.lit))[0];
  }
  return list.find((c) => c.id === 'full') ?? list[list.length - 1];
}

export interface StargazeResult {
  ok: boolean;
  reason?: string;
  star?: number;
  constellation?: ConstellationInfo;
  text?: string;
  watchedToday?: boolean;
}
/** 今晚观星：每天一次，按已点亮星数奖励星光，并展示一句星座文案 */
export function stargaze(): StargazeResult {
  const o = os();
  const today = dateKey();
  if (o.watchDate === today) {
    const c = constellations().find((x) => x.id === o.watchId);
    return { ok: false, reason: '今晚已经观过星了，明天再来吧', constellation: c, text: c ? c.name + '：' + c.desc : undefined, watchedToday: true };
  }
  // 先把指标同步为最新的点亮数（全部点亮的奖励由 updateConstellations 发放，这里不会重复发）
  refresh();
  const lit = litStars();
  const star = stargazeReward(lit);
  const c = pickFeatured();
  o.watchDate = today;
  o.watchId = c.id;
  o.watchStar = star;
  gain({ star } satisfies Price, '观星');
  const text = c.name + '：' + c.desc;
  bus.emit(EV.toast, { text: '仰望星空 · ' + text + ' 星光 +' + star, icon: 'star', kind: 'loot' });
  bus.emit(EV.sound, 'star');
  lookAt(c.id);
  markDirty();
  return { ok: true, star, constellation: c, text };
}

export interface WatchLine { constellation: ConstellationInfo | null; text: string; star: number }
/** 今晚已经观过星时的星座文案（未观星返回 null） */
export function todayLine(): WatchLine | null {
  const o = os();
  if (o.watchDate !== dateKey()) return null;
  const c = constellations().find((x) => x.id === o.watchId) ?? null;
  return { constellation: c, text: c ? c.name + '：' + c.desc : '', star: o.watchStar ?? stargazeReward() };
}
