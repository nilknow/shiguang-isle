// 成长激励：成就、每日委托、每周挑战、星座
import { S, markDirty } from '../core/store';
import { bus, EV } from '../core/events';
import { dateKey, weekKey } from '../core/date';
import { uid } from '../core/save';
import type { Commission, Price } from '../core/save';
import { levelOf } from '../core/economy';
import { grantLoot } from '../world/inventory';
import { getItem } from '../items/catalog';
import { mulberry32, hashStr } from '../gfx/geo';

// ================================================================ 成就
export interface AchDef { id: string; name: string; desc: string; icon: string; metric: string; goal: number; reward: Price; item?: [string, number] }
const A = (id: string, name: string, desc: string, icon: string, metric: string, goal: number, coin: number, star = 0, item?: [string, number]): AchDef =>
  ({ id, name, desc, icon, metric, goal, reward: star ? { coin, star } : { coin }, item });

export const ACHS: AchDef[] = [
  A('checkin_1', '第一次打卡', '完成第 1 次习惯打卡', '🌱', 'checkins', 1, 20),
  A('checkin_10', '小小坚持', '累计打卡 10 次', '🌿', 'checkins', 10, 60),
  A('checkin_50', '习惯萌芽', '累计打卡 50 次', '🍀', 'checkins', 50, 150, 1),
  A('checkin_100', '百日之约', '累计打卡 100 次', '🌳', 'checkins', 100, 300, 2),
  A('checkin_300', '风雨无阻', '累计打卡 300 次', '🏔️', 'checkins', 300, 600, 3, ['path_star', 6]),
  A('checkin_1000', '千次印记', '累计打卡 1000 次', '👑', 'checkins', 1000, 2000, 10),
  A('streak_3', '三天热度？', '任意习惯连续 3 天', '🔥', 'streak', 3, 50),
  A('streak_7', '一周不断', '任意习惯连续 7 天', '📅', 'streak', 7, 120, 1),
  A('streak_14', '两周坚持', '任意习惯连续 14 天', '🎯', 'streak', 14, 250, 2),
  A('streak_30', '满月坚持', '任意习惯连续 30 天', '🌕', 'streak', 30, 500, 3),
  A('streak_60', '两月如一', '任意习惯连续 60 天', '🌟', 'streak', 60, 1000, 6, ['rare_goldtree', 1]),
  A('streak_100', '百日坚持', '任意习惯连续 100 天', '🏆', 'streak', 100, 2000, 10),
  A('focus_1', '第一次专注', '完成 1 次专注', '⏳', 'focusSessions', 1, 30),
  A('focus_10', '渐入佳境', '完成 10 次专注', '🕯️', 'focusSessions', 10, 120),
  A('focus_50', '心无旁骛', '完成 50 次专注', '🧠', 'focusSessions', 50, 400, 2),
  A('focus_200', '专注大师', '完成 200 次专注', '💎', 'focusSessions', 200, 1500, 8),
  A('focusmin_60', '专注一小时', '累计专注 60 分钟', '⌛', 'focusMin', 60, 80),
  A('focusmin_600', '专注十小时', '累计专注 10 小时', '🌙', 'focusMin', 600, 300, 1, ['nature_star_rock', 1]),
  A('focusmin_3000', '专注五十小时', '累计专注 50 小时', '🌌', 'focusMin', 3000, 1000, 5),
  A('focusmin_10000', '万分钟长跑', '累计专注 10000 分钟', '🚀', 'focusMin', 10000, 3000, 12),
  A('place_1', '第一件摆设', '在岛上放置 1 件物品', '🏡', 'placed', 1, 30),
  A('place_10', '初具规模', '累计放置 10 件物品', '🧱', 'placed', 10, 100),
  A('place_50', '小有章法', '累计放置 50 件物品', '🏘️', 'placed', 50, 300, 2),
  A('place_150', '岛屿设计师', '累计放置 150 件物品', '🎨', 'placed', 150, 1200, 6, ['rare_star_fountain', 1]),
  A('level_3', '三级岛主', '岛屿等级达到 3 级', '⭐', 'level', 3, 50),
  A('level_5', '五级岛主', '岛屿等级达到 5 级', '⭐', 'level', 5, 150, 1),
  A('level_10', '十级岛主', '岛屿等级达到 10 级', '🌟', 'level', 10, 400, 3),
  A('level_20', '二十级岛主', '岛屿等级达到 20 级', '💫', 'level', 20, 1000, 6, ['rare_rainbow_arch', 1]),
  A('level_30', '三十级岛主', '岛屿等级达到 30 级', '✨', 'level', 30, 2500, 10),
  A('level_40', '满级岛主', '岛屿等级达到 40 级', '👑', 'level', 40, 5000, 20),
  A('animal_1', '第一个伙伴', '结识 1 只小动物', '🐾', 'animals', 1, 50),
  A('animal_5', '动物之友', '结识 5 只小动物', '🐰', 'animals', 5, 200, 2),
  A('animal_10', '热闹小岛', '结识 10 只小动物', '🦊', 'animals', 10, 600, 4),
  A('animal_14', '全员到齐', '结识全部 14 种小动物', '🎉', 'animals', 14, 1500, 8),
  A('heart_1', '第一颗心', '与动物累计获得 1 颗心', '❤️', 'hearts', 1, 60),
  A('heart_5', '亲近', '与动物累计获得 5 颗心', '💕', 'hearts', 5, 250, 2),
  A('heart_15', '挚友', '与动物累计获得 15 颗心', '💖', 'hearts', 15, 700, 5),
  A('heart_30', '心连心', '与动物累计获得 30 颗心', '💝', 'hearts', 30, 1500, 10),
  A('codex_25', '收藏新手', '图鉴收录 25 种物品', '📗', 'codex', 25, 150, 1),
  A('codex_50', '收藏家', '图鉴收录 50 种物品', '📘', 'codex', 50, 400, 3),
  A('codex_100', '百物收藏', '图鉴收录 100 种物品', '📙', 'codex', 100, 1000, 6, ['rare_moon_statue', 1]),
  A('codex_150', '全图鉴', '图鉴收录 150 种物品', '📚', 'codex', 150, 2500, 12),
  A('island_2', '新的航线', '解锁第二座岛屿', '⛵', 'islands', 2, 500, 3),
  A('island_3', '三岛之主', '解锁全部三座岛屿', '🗺️', 'islands', 3, 1500, 8),
  A('expand_1', '第一次扩建', '扩建岛屿 1 次', '🔨', 'expansions', 1, 80),
  A('expand_5', '开疆拓土', '累计扩建 5 次', '🚜', 'expansions', 5, 400, 2),
  A('expand_10', '大岛主', '累计扩建 10 次', '🏝️', 'expansions', 10, 900, 5),
  A('expand_15', '全岛开发', '三座岛全部扩建完成', '🌍', 'expansions', 15, 2000, 10),
  A('build_1', '第一座建筑', '建成 1 座功能建筑', '🏠', 'buildings', 1, 100),
  A('build_4', '功能齐全', '建成全部 4 座功能建筑', '🏛️', 'buildings', 4, 800, 5),
  A('task_1', '第一件任务', '完成 1 个一次性任务', '📌', 'tasks', 1, 30),
  A('task_10', '行动派', '完成 10 个一次性任务', '✅', 'tasks', 10, 200, 1),
  A('task_50', '任务达人', '完成 50 个一次性任务', '🎖️', 'tasks', 50, 800, 4),
];

/** 各指标的当前值（由 report 维护，星座与成就共用） */
const metrics: Record<string, number> = {};

function grantAch(a: AchDef) {
  S.achievements[a.id] = a.goal;
  const items = a.item && getItem(a.item[0]) ? { [a.item[0]]: a.item[1] } : undefined;
  grantLoot({ price: a.reward, items, reason: '成就' });
  S.history.unshift({ ts: Date.now(), date: dateKey(), icon: a.icon, text: '达成成就「' + a.name + '」' });
  bus.emit(EV.toast, { text: '成就达成：' + a.name, icon: a.icon, kind: 'ach' });
  bus.emit(EV.growth, { ach: a.id });
}

/** 上报指标进度。additive=true 表示累加，否则取历史最大值 */
export function report(metric: string, value: number, additive = false) {
  if (additive) metrics[metric] = (metrics[metric] ?? 0) + value;
  else metrics[metric] = Math.max(metrics[metric] ?? 0, value);
  let changed = false;
  for (const a of ACHS) {
    if (a.metric !== metric) continue;
    const cur = S.achievements[a.id] ?? 0;
    if (cur >= a.goal) continue;
    const next = additive ? Math.min(a.goal, cur + value) : Math.min(a.goal, Math.max(cur, value));
    if (next !== cur) {
      S.achievements[a.id] = next;
      changed = true;
      if (next >= a.goal) grantAch(a);
    }
  }
  if (changed) { bus.emit(EV.growth); markDirty(); }
}
export const achProgress = (a: AchDef) => Math.min(a.goal, S.achievements[a.id] ?? 0);
export const achDone = (a: AchDef) => achProgress(a) >= a.goal;

// ================================================================ 统计（不依赖其它模块，可安全被 habits / focus 引用）
export const unlockedIslands = () => (['meadow', 'maple', 'frost'] as const).filter((i) => S.islands[i].unlocked).length;
export const totalExpansions = () => (['meadow', 'maple', 'frost'] as const).reduce((n, i) => n + (S.islands[i].unlocked ? S.islands[i].expansion : 0), 0);
export const totalBuildings = () => (['meadow', 'maple', 'frost'] as const).reduce((n, i) => n + Object.keys(S.islands[i].buildings).length, 0);
export const metAnimals = () => Object.values(S.animals).filter((a) => a.met).length;
export const totalHearts = () => Object.values(S.animals).reduce((n, a) => n + Math.floor(a.hearts), 0);
/** 图鉴已收录：仓库里拥有过，或曾放置在任意岛上 */
export function ownedItems(): Set<string> {
  const set = new Set<string>();
  for (const [id, n] of Object.entries(S.inventory)) if (n > 0 && getItem(id)) set.add(id);
  for (const isl of Object.values(S.islands)) {
    for (const p of isl.objects) if (getItem(p.item)) set.add(p.item);
    for (const p of isl.ground) if (getItem(p.item)) set.add(p.item);
  }
  return set;
}
export const codexCount = () => ownedItems().size;

/** 重新扫描所有“绝对指标”（等级、收藏、岛屿等），并刷新星座 */
export function scanAll() {
  report('level', levelOf(S.xp));
  report('placed', S.stats.placed);
  report('checkins', S.stats.checkins);
  report('focusSessions', S.stats.focusSessions);
  report('focusMin', S.stats.focusMinutes);
  report('coins', S.stats.coinsEarned);
  report('islands', unlockedIslands());
  report('expansions', totalExpansions());
  report('buildings', totalBuildings());
  report('animals', metAnimals());
  report('hearts', totalHearts());
  report('codex', codexCount());
  report('tasks', S.habits.filter((h) => h.kind === 'task' && h.doneAt).length);
  updateConstellations();
}

// ================================================================ 每日委托
interface Tpl { kind: Commission['kind']; text: (n: number) => string; icon: string; needs: number[]; coin: number }
const TPLS: Tpl[] = [
  { kind: 'focus', text: (n) => '专注 ' + n + ' 分钟', icon: '⏳', needs: [25, 45, 60], coin: 80 },
  { kind: 'checkin', text: (n) => '完成 ' + n + ' 次习惯打卡', icon: '✅', needs: [2, 3, 5], coin: 60 },
  { kind: 'feed', text: (n) => '给动物喂食 ' + n + ' 次', icon: '🥕', needs: [1, 2], coin: 50 },
  { kind: 'pet', text: (n) => '抚摸动物 ' + n + ' 次', icon: '🤚', needs: [2, 3], coin: 40 },
  { kind: 'hard', text: (n) => '完成 ' + n + ' 个困难习惯', icon: '🔥', needs: [1], coin: 70 },
  { kind: 'task', text: (n) => '完成 ' + n + ' 个一次性任务', icon: '📌', needs: [1], coin: 60 },
  { kind: 'place', text: (n) => '在岛上放置 ' + n + ' 件物品', icon: '🏡', needs: [1, 2], coin: 50 },
];

function todayBaseline(kind: Commission['kind']): number {
  const today = dateKey();
  if (kind === 'focus') return S.focusLogs.reduce((m, l) => m + (l.date === today && l.result === 'done' ? l.minutes : 0), 0);
  if (kind === 'checkin') return S.logs.reduce((c, l) => c + (l.date === today && (l.reward.coin ?? 0) > 0 ? 1 : 0), 0);
  if (kind === 'hard' || kind === 'task') return S.logs.reduce((c, l) => {
    if (l.date !== today || !l.reward.coin) return c;
    const h = S.habits.find((x) => x.id === l.habitId);
    if (!h) return c;
    if (kind === 'task' && h.kind === 'task') return c + 1;
    if (kind === 'hard' && h.difficulty === 3) return c + 1;
    return c;
  }, 0);
  if (kind === 'feed') return S.stats.feedings;
  if (kind === 'pet') return S.stats.pettings;
  return 0;
}

export function generateCommissions(force = false) {
  const today = dateKey();
  if (!force && S.commissions.date === today && S.commissions.items.length) return;
  const rnd = mulberry32(hashStr(today) + (force ? Date.now() & 0xffff : 0));
  const k = 1 + levelOf(S.xp) * 0.05;
  const first = TPLS[0], second = TPLS[1];
  const rest = TPLS.slice(2);
  const third = rest[Math.floor(rnd() * rest.length)];
  const items: Commission[] = [first, second, third].map((t, i) => {
    const need = t.needs[Math.floor(rnd() * t.needs.length)];
    return {
      id: uid(), kind: t.kind, need, progress: 0, reward: { coin: Math.round(t.coin * k) }, star: i === 2 ? 1 : 0,
      claimed: false, text: t.text(need), icon: t.icon,
    };
  });
  for (const c of items) if (c.kind !== 'place') c.progress = Math.min(c.need, todayBaseline(c.kind));
  S.commissions = { date: today, items };
  bus.emit(EV.growth); markDirty();
}

/** 推进委托进度 */
export function bump(kind: Commission['kind'], n = 1) {
  let changed = false;
  for (const c of S.commissions.items) {
    if (c.kind === kind && !c.claimed && c.progress < c.need) { c.progress = Math.min(c.need, c.progress + n); changed = true; }
  }
  if (changed) { bus.emit(EV.growth); markDirty(); }
}
export function claimCommission(id: string): boolean {
  const c = S.commissions.items.find((x) => x.id === id);
  if (!c || c.claimed || c.progress < c.need) return false;
  c.claimed = true;
  grantLoot({ price: { ...c.reward, star: c.star }, reason: '委托' });
  bus.emit(EV.growth); markDirty();
  return true;
}

// ================================================================ 每周挑战
export const WEEKLY_TIERS: Array<{ need: number; name: string; reward: Price; items?: Record<string, number> }> = [
  { need: 10, name: '木宝箱', reward: { coin: 200, wood: 15 } },
  { need: 20, name: '银宝箱', reward: { coin: 400, stone: 20, star: 1 } },
  { need: 35, name: '金宝箱', reward: { coin: 700, wood: 30, stone: 30, star: 2 }, items: { seed_tree: 1 } },
  { need: 50, name: '星光宝箱', reward: { coin: 1200, star: 4 }, items: { seed_rare: 1 } },
];
export function weeklyCheck() {
  const wk = weekKey(dateKey());
  if (S.weekly.week !== wk) {
    S.weekly = { week: wk, count: 0, claimed: [] };
    bus.emit(EV.growth); markDirty();
  }
}
export function claimWeekly(i: number): boolean {
  const t = WEEKLY_TIERS[i];
  if (!t || S.weekly.claimed.includes(i) || S.weekly.count < t.need) return false;
  S.weekly.claimed.push(i);
  grantLoot({ price: t.reward, items: t.items, reason: t.name });
  bus.emit(EV.growth); markDirty();
  return true;
}

// ================================================================ 星座（观星室）
export interface Constellation { id: string; name: string; metric: string; thresholds: number[]; desc: string; reward: Price; item?: string }
export const CONSTELLATIONS: Constellation[] = [
  { id: 'dawn', name: '晨曦座', metric: 'checkins', thresholds: [10, 30, 60, 100, 200, 400, 800], desc: '每一次打卡，都是一次日出。', reward: { coin: 500, star: 3 } },
  { id: 'focus', name: '专注座', metric: 'focusMin', thresholds: [60, 300, 900, 1800, 3600, 7200], desc: '沉静下来的时间，会变成星星。', reward: { coin: 600, star: 4 } },
  { id: 'persist', name: '坚持座', metric: 'streak', thresholds: [3, 7, 14, 30, 60, 100], desc: '连成线的星，叫作坚持。', reward: { coin: 600, star: 4 } },
  { id: 'harvest', name: '丰收座', metric: 'coins', thresholds: [500, 2000, 5000, 15000, 40000, 100000], desc: '一分耕耘，一分星光。', reward: { coin: 800, star: 4 } },
  { id: 'friend', name: '友伴座', metric: 'hearts', thresholds: [1, 3, 6, 10, 15, 20], desc: '陪伴是最亮的星。', reward: { coin: 600, star: 4 } },
  { id: 'craft', name: '匠心座', metric: 'placed', thresholds: [5, 20, 50, 100, 150, 250], desc: '一砖一瓦，都是心意。', reward: { coin: 600, star: 4 } },
  { id: 'voyage', name: '远航座', metric: 'expansions', thresholds: [1, 3, 6, 9, 12, 15], desc: '把目光投向更远的海。', reward: { coin: 800, star: 5 } },
  { id: 'full', name: '圆满座', metric: 'level', thresholds: [5, 10, 15, 20, 30, 40], desc: '走过的每一步，都算数。', reward: { coin: 1500, star: 8 } },
];
export function updateConstellations() {
  let changed = false;
  for (const c of CONSTELLATIONS) {
    const v = metrics[c.metric] ?? 0;
    const lit = c.thresholds.filter((t) => v >= t).length;
    if ((S.observatory.lit[c.id] ?? 0) !== lit) { S.observatory.lit[c.id] = lit; changed = true; }
    if (lit >= c.thresholds.length && !S.observatory.done[c.id]) {
      S.observatory.done[c.id] = true;
      changed = true;
      const item = c.item && getItem(c.item) ? { [c.item]: 1 } : undefined;
      grantLoot({ price: c.reward, items: item, reason: c.name });
      S.history.unshift({ ts: Date.now(), date: dateKey(), icon: '✨', text: '点亮了整个「' + c.name + '」' });
      bus.emit(EV.toast, { text: '星座点亮：' + c.name, icon: '🌟', kind: 'ach' });
    }
  }
  if (changed) { bus.emit(EV.growth); markDirty(); }
}
export const constellationLit = (c: Constellation) => S.observatory.lit[c.id] ?? 0;
