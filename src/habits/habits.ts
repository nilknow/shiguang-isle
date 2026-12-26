// 习惯与任务：增删改查、打卡、撤销、连续天数、奖励结算
import { S, markDirty } from '../core/store';
import { bus, EV } from '../core/events';
import { dateKey, addDays, weekKey, weekday } from '../core/date';
import { uid, HABIT_CATS } from '../core/save';
import type { Habit, CheckLog, Price, Difficulty, HabitKind, HabitCat } from '../core/save';
import { gain, refund, addXp } from '../core/economy';
import { grantLoot } from '../world/inventory';
import { report, bump } from '../growth/progress';

export const DIFF_REWARD: Record<Difficulty, { coin: number; mat: number; xp: number }> = {
  1: { coin: 20, mat: 1, xp: 10 },
  2: { coin: 40, mat: 2, xp: 20 },
  3: { coin: 70, mat: 3, xp: 35 },
};
/** 每天前 12 次打卡拿全额奖励，之后减半（防止无意义刷量） */
export const DAILY_FULL_REWARDS = 12;
export const STREAK_MILESTONES = [3, 7, 14, 21, 30, 60, 100, 365];
const STREAK_REWARD: Record<number, Price> = {
  3: { coin: 30 }, 7: { coin: 80, star: 1 }, 14: { coin: 150, star: 2 }, 21: { coin: 220, star: 3 },
  30: { coin: 400, star: 5 }, 60: { coin: 700, star: 8 }, 100: { coin: 1200, star: 12 }, 365: { coin: 5000, star: 30 },
};
const STREAK_SEED: Record<number, Record<string, number>> = { 7: { seed_flower: 1 }, 21: { seed_tree: 1 }, 30: { seed_rare: 1 } };

// ---------------------------------------------------------------- 索引
interface HIdx { days: Map<string, number>; weeks: Map<string, number>; total: number }
let idx: Map<string, HIdx> | null = null;
export function invalidateHabitIndex() { idx = null; }
function index(): Map<string, HIdx> {
  if (idx) return idx;
  idx = new Map();
  for (const l of S.logs) {
    let e = idx.get(l.habitId);
    if (!e) { e = { days: new Map(), weeks: new Map(), total: 0 }; idx.set(l.habitId, e); }
    e.days.set(l.date, (e.days.get(l.date) ?? 0) + l.n);
    const w = weekKey(l.date);
    e.weeks.set(w, (e.weeks.get(w) ?? 0) + l.n);
    e.total += l.n;
  }
  return idx;
}
export const dayCount = (h: Habit, d: string) => index().get(h.id)?.days.get(d) ?? 0;
export const weekCount = (h: Habit, d: string) => index().get(h.id)?.weeks.get(weekKey(d)) ?? 0;
export const totalCount = (h: Habit) => index().get(h.id)?.total ?? 0;

export const getHabit = (id: string) => S.habits.find((h) => h.id === id);

/** 当天是否已完成目标 */
export function isDoneOn(h: Habit, d: string): boolean {
  if (h.kind === 'task') return !!h.doneAt && dateKey(h.doneAt) === d;
  if (h.kind === 'weekly') return weekCount(h, d) >= h.target;
  return dayCount(h, d) >= h.target;
}
/** 今天是否允许打卡（每周习惯可限定星期） */
export function isDueToday(h: Habit, d = dateKey()): boolean {
  if (h.archived) return false;
  if (h.kind === 'task') return !h.doneAt;
  if (h.kind === 'weekly' && h.weekdays && h.weekdays.length > 0 && h.weekdays.length < 7) return h.weekdays.includes(weekday(d));
  return true;
}

/** 当前连续天数（每周习惯按“连续达标周数”计） */
export function currentStreak(h: Habit, today = dateKey()): number {
  if (h.kind === 'task') return 0;
  if (h.kind === 'weekly') {
    let wk = weekKey(today), n = 0;
    if (weekCount(h, today) >= h.target) n++;
    wk = addDays(wk, -7);
    for (let i = 0; i < 520; i++) {
      if (wk < weekKey(h.createdAt) || weekCount(h, wk) < h.target) break;
      n++; wk = addDays(wk, -7);
    }
    return n;
  }
  let d = today, n = 0;
  if (!isDoneOn(h, d)) d = addDays(d, -1);
  for (let i = 0; i < 3000; i++) {
    if (d < h.createdAt) break;
    if (!(isDoneOn(h, d) || S.shieldDays.includes(d))) break;
    n++; d = addDays(d, -1);
  }
  return n;
}
export function bestStreak(h: Habit): number { return Math.max(S.best[h.id] ?? 0, currentStreak(h)); }

export interface HabitStats { total: number; streak: number; best: number; rate: number; doneDays: number }
export function habitStats(h: Habit, days = 30): HabitStats {
  const today = dateKey();
  let done = 0, span = 0;
  if (h.kind === 'daily') {
    for (let i = 0; i < days; i++) {
      const d = addDays(today, -i);
      if (d < h.createdAt) break;
      span++;
      if (isDoneOn(h, d) || S.shieldDays.includes(d)) done++;
    }
  } else if (h.kind === 'weekly') {
    for (let i = 0; i < Math.ceil(days / 7); i++) {
      const wk = addDays(weekKey(today), -7 * i);
      if (wk < weekKey(h.createdAt)) break;
      span++;
      if (weekCount(h, wk) >= h.target) done++;
    }
  }
  return { total: totalCount(h), streak: currentStreak(h), best: bestStreak(h), rate: span ? done / span : 0, doneDays: done };
}

// ---------------------------------------------------------------- 增删改
export interface HabitInput {
  name: string; icon?: string; cat?: HabitCat; kind?: HabitKind; difficulty?: Difficulty;
  target?: number; unit?: string; weekdays?: number[]; due?: string; reminder?: string; note?: string;
}
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(n) || a));

export function addHabit(input: HabitInput): Habit | null {
  const name = (input.name ?? '').trim().slice(0, 24);
  if (!name) return null;
  const kind = input.kind ?? 'daily';
  const h: Habit = {
    id: uid(), name, icon: input.icon || '⭐', cat: input.cat ?? 'life', kind, difficulty: input.difficulty ?? 2,
    target: kind === 'task' ? 1 : clamp(input.target ?? 1, 1, kind === 'weekly' ? 7 : 99),
    unit: (input.unit ?? '次').slice(0, 4) || '次',
    weekdays: kind === 'weekly' && input.weekdays?.length ? [...new Set(input.weekdays)].sort() : undefined,
    due: kind === 'task' && input.due ? input.due : undefined,
    reminder: input.reminder || undefined,
    note: input.note?.slice(0, 120) || undefined,
    createdAt: dateKey(),
    order: S.habits.length,
  };
  S.habits.push(h);
  bus.emit(EV.habits); markDirty();
  return h;
}
export function updateHabit(id: string, patch: Partial<Habit>): boolean {
  const h = getHabit(id);
  if (!h) return false;
  if (patch.name !== undefined) {
    const name = patch.name.trim().slice(0, 24);
    if (!name) return false;
    patch.name = name;
  }
  if (patch.target !== undefined) patch.target = clamp(patch.target, 1, h.kind === 'weekly' ? 7 : 99);
  Object.assign(h, patch);
  if (h.kind === 'task') { h.target = 1; h.weekdays = undefined; } else h.due = undefined;
  if (h.kind !== 'weekly') h.weekdays = undefined;
  bus.emit(EV.habits); markDirty();
  return true;
}
export function deleteHabit(id: string): boolean {
  const i = S.habits.findIndex((h) => h.id === id);
  if (i < 0) return false;
  S.habits.splice(i, 1);
  S.logs = S.logs.filter((l) => l.habitId !== id);
  delete S.archive[id]; delete S.best[id]; delete S.milestones[id];
  invalidateHabitIndex();
  bus.emit(EV.habits); markDirty();
  return true;
}
export function archiveHabit(id: string, on: boolean) {
  const h = getHabit(id);
  if (!h) return;
  h.archived = on;
  bus.emit(EV.habits); markDirty();
}
export function reorderHabits(ids: string[]) {
  ids.forEach((id, i) => { const h = getHabit(id); if (h) h.order = i; });
  S.habits.sort((a, b) => a.order - b.order);
  bus.emit(EV.habits); markDirty();
}

// ---------------------------------------------------------------- 打卡
export interface CheckResult {
  ok: boolean;
  reason?: string;
  /** 本次打卡后是否达成目标 */
  done: boolean;
  /** 今天累计进度（每日/每周） */
  progress: number;
  target: number;
  reward: Price;
  xp: number;
  streak: number;
  milestone?: number;
  log?: CheckLog;
}

export function previewReward(h: Habit): Price {
  const base = DIFF_REWARD[h.difficulty];
  const mat = HABIT_CATS[h.cat].mat;
  if (h.kind === 'task') return { coin: Math.round(base.coin * 1.5), [mat]: base.mat + 1 };
  if (h.kind === 'weekly') return { coin: base.coin, [mat]: base.mat };
  const per = Math.floor((base.coin * 0.4) / h.target);
  const rest = base.coin - per * h.target;
  const done = dayCount(h, dateKey()) >= h.target;
  return done ? {} : { coin: per, [mat]: 0 };
}

/** 打卡。n 为本次增加次数（计数型习惯可一次加多杯）；focusId 表示由专注结算自动打卡 */
export function checkIn(h: Habit, opts: { n?: number; focusId?: string } = {}): CheckResult {
  const today = dateKey();
  const fail = (reason: string): CheckResult => ({ ok: false, reason, done: false, progress: 0, target: h.target, reward: {}, xp: 0, streak: currentStreak(h) });
  if (h.archived) return fail('已归档');
  if (!isDueToday(h, today)) return fail(h.kind === 'task' ? '任务已完成' : '今天不在计划内');

  const base = DIFF_REWARD[h.difficulty];
  const mat = HABIT_CATS[h.cat].mat;
  let n = Math.max(1, Math.round(opts.n ?? 1));
  let reward: Price = {};
  let xp = 0;
  let done = false;
  let progress = 0;

  if (h.kind === 'task') {
    reward = { coin: Math.round(base.coin * 1.5), [mat]: base.mat + 1 };
    if (h.due && today <= h.due) reward.coin = Math.round((reward.coin ?? 0) * 1.2);
    xp = Math.round(base.xp * 1.5);
    done = true; progress = 1;
  } else if (h.kind === 'weekly') {
    const before = weekCount(h, today);
    if (before >= h.target) { reward = {}; xp = 0; } else { reward = { coin: base.coin, [mat]: base.mat }; xp = base.xp; }
    progress = Math.min(h.target, before + 1);
    done = before + 1 >= h.target;
  } else {
    const before = dayCount(h, today);
    const per = Math.floor((base.coin * 0.4) / h.target);
    const rest = base.coin - per * h.target;
    if (before >= h.target) { reward = {}; xp = 0; n = Math.min(n, 99); }
    else {
      const eff = Math.min(n, h.target - before);
      const coins = eff * per + (before + eff >= h.target ? rest : 0);
      reward = { coin: coins };
      if (before + eff >= h.target) { reward[mat] = base.mat; xp = base.xp; }
    }
    progress = Math.min(h.target, before + n);
    done = before + n >= h.target;
  }

  // 每日奖励上限：超过 12 次后减半
  const rewardedToday = S.logs.reduce((c, l) => c + (l.date === today && (l.reward.coin ?? 0) > 0 ? 1 : 0), 0);
  if (rewardedToday >= DAILY_FULL_REWARDS && (reward.coin ?? 0) > 0) {
    reward.coin = Math.floor((reward.coin ?? 0) * 0.5);
    xp = Math.floor(xp * 0.5);
  }

  const log: CheckLog = { id: uid(), habitId: h.id, date: today, ts: Date.now(), n, reward, xp, focusId: opts.focusId };
  S.logs.push(log);
  invalidateHabitIndex();
  if (h.kind === 'task') h.doneAt = Date.now();
  S.stats.checkins++;
  if ((reward.coin ?? 0) > 0) { S.weekly.count++; bump('checkin'); }
  if (h.difficulty === 3 && done) bump('hard');
  if (h.kind === 'task') { bump('task'); report('tasks', S.habits.filter((x) => x.kind === 'task' && x.doneAt).length); }

  const streak = currentStreak(h);
  if (streak > (S.best[h.id] ?? 0)) S.best[h.id] = streak;
  report('checkins', S.stats.checkins);
  report('streak', maxStreak());

  let milestone: number | undefined;
  if (done && h.kind !== 'task' && STREAK_MILESTONES.includes(streak)) {
    const claimed = S.milestones[h.id] ?? [];
    if (!claimed.includes(streak)) {
      S.milestones[h.id] = [...claimed, streak];
      milestone = streak;
      grantLoot({ price: STREAK_REWARD[streak], items: STREAK_SEED[streak], reason: '连续 ' + streak + (h.kind === 'weekly' ? ' 周' : ' 天') });
      S.history.unshift({ ts: Date.now(), date: today, icon: '🔥', text: '「' + h.name + '」连续 ' + streak + (h.kind === 'weekly' ? ' 周' : ' 天') });
    }
  }

  if ((reward.coin ?? 0) > 0 || (reward[mat] ?? 0) > 0) gain(reward, h.name);
  if (xp > 0) addXp(xp);
  bus.emit(EV.habits);
  markDirty();
  return { ok: true, done, progress, target: h.target, reward, xp, streak, milestone, log };
}

export function maxStreak(): number {
  let m = 0;
  for (const h of S.habits) if (!h.archived) m = Math.max(m, currentStreak(h));
  return m;
}

/** 撤销今天的某次打卡（仅限当天），同时收回奖励 */
export function undoCheck(logId: string): boolean {
  const i = S.logs.findIndex((l) => l.id === logId);
  if (i < 0) return false;
  const log = S.logs[i];
  if (log.date !== dateKey()) return false;
  const h = getHabit(log.habitId);
  S.logs.splice(i, 1);
  invalidateHabitIndex();
  if ((log.reward.coin ?? 0) > 0) S.weekly.count = Math.max(0, S.weekly.count - 1);
  if (h && h.kind === 'task') h.doneAt = undefined;
  refund(log.reward);
  if (log.xp > 0) { S.xp = Math.max(0, S.xp - log.xp); bus.emit(EV.xp); }
  S.stats.checkins = Math.max(0, S.stats.checkins - 1);
  bus.emit(EV.habits);
  markDirty();
  return true;
}
/** 今天某习惯最近一次的打卡记录（用于撤销） */
export function lastLogToday(h: Habit): CheckLog | undefined {
  const today = dateKey();
  for (let i = S.logs.length - 1; i >= 0; i--) { const l = S.logs[i]; if (l.habitId === h.id && l.date === today) return l; }
  return undefined;
}

// ---------------------------------------------------------------- 跨天处理
/** 压缩超过 180 天的打卡记录为“习惯 → 日期 → 次数”，控制存档体积 */
function compactLogs() {
  const cutoff = addDays(dateKey(), -180);
  if (!S.logs.some((l) => l.date < cutoff)) return;
  const keep: CheckLog[] = [];
  for (const l of S.logs) {
    if (l.date >= cutoff) { keep.push(l); continue; }
    const a = (S.archive[l.habitId] ??= {});
    a[l.date] = (a[l.date] ?? 0) + l.n;
  }
  S.logs = keep;
  invalidateHabitIndex();
}

/** 新的一天：压缩旧记录、护盾守护、刷新委托与周挑战 */
export function rollover(): boolean {
  const today = dateKey();
  if (S.lastSeen === today && S.commissions.date === today) return false;
  compactLogs();
  const yesterday = addDays(today, -1);
  if (S.lastSeen !== today) {
    for (const h of S.habits) {
      if (h.kind !== 'daily' || h.archived || S.shieldDays.includes(yesterday)) continue;
      if (isDoneOn(h, yesterday) || yesterday < h.createdAt) continue;
      const before = currentStreak(h, addDays(yesterday, -1));
      if (before >= 3 && S.shields > 0) {
        S.shields--;
        S.shieldDays.push(yesterday);
        if (S.shieldDays.length > 400) S.shieldDays.splice(0, S.shieldDays.length - 400);
        bus.emit(EV.toast, { text: '护盾守护了「' + h.name + '」的连续记录', icon: '🛡️' });
      }
    }
    S.lastSeen = today;
    bus.emit(EV.habits);
    bus.emit(EV.growth);
    markDirty();
  }
  return true;
}

/** 某天所有习惯的打卡次数（统计用） */
export function checkinsOn(d: string): number {
  let n = 0;
  for (const l of S.logs) if (l.date === d) n += l.n;
  for (const a of Object.values(S.archive)) n += a[d] ?? 0;
  return n;
}
