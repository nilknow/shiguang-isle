// 存档数据结构与默认值
import type { IslandId, Price } from '../items/types';
import { dateKey, weekKey } from './date';

export type { Res, Price } from '../items/types';
export const RES_LIST = ['coin', 'wood', 'stone', 'food', 'star'] as const;
export const RES_NAMES: Record<string, string> = { coin: '金币', wood: '木材', stone: '石材', food: '果蔬', star: '星光' };
export const STARTER_WALLET = { coin: 120, wood: 10, stone: 10, food: 5, star: 0 };
export const TEST_AMOUNT = 9999;
export const SAVE_VERSION = 1;

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

// ---------------------------------------------------------------- 习惯与任务
export type HabitKind = 'daily' | 'weekly' | 'task';
export type HabitCat = 'sport' | 'study' | 'work' | 'health' | 'life' | 'mind' | 'social';
export type Difficulty = 1 | 2 | 3;

export const HABIT_CATS: Record<HabitCat, { name: string; icon: string; mat: 'wood' | 'stone' | 'food'; color: string }> = {
  sport: { name: '运动', icon: '🏃', mat: 'wood', color: '#f08a4b' },
  study: { name: '学习', icon: '📖', mat: 'stone', color: '#6b9bd8' },
  work: { name: '工作', icon: '💼', mat: 'stone', color: '#8d86c9' },
  health: { name: '健康', icon: '🥗', mat: 'food', color: '#6fc27a' },
  life: { name: '生活', icon: '🏠', mat: 'wood', color: '#e0a94f' },
  mind: { name: '静心', icon: '🧘', mat: 'food', color: '#5fc0b8' },
  social: { name: '社交', icon: '💬', mat: 'food', color: '#f08fa8' },
};
export const DIFF_NAMES: Record<Difficulty, string> = { 1: '轻松', 2: '普通', 3: '困难' };
export const KIND_NAMES: Record<HabitKind, string> = { daily: '每日习惯', weekly: '每周习惯', task: '一次性任务' };

export interface Habit {
  id: string;
  name: string;
  icon: string;
  cat: HabitCat;
  kind: HabitKind;
  difficulty: Difficulty;
  /** 每日次数目标（daily）/ 每周次数目标（weekly）；任务恒为 1 */
  target: number;
  unit: string;
  /** 每周习惯：允许打卡的星期（0=周日 … 6=周六），空或 7 个 = 不限 */
  weekdays?: number[];
  /** 任务截止日期 YYYY-MM-DD */
  due?: string;
  /** 提醒时间 HH:mm */
  reminder?: string;
  note?: string;
  createdAt: string;
  archived?: boolean;
  /** 任务：完成时间戳；非空表示已完成 */
  doneAt?: number;
  order: number;
}

export interface CheckLog {
  id: string;
  habitId: string;
  date: string;
  ts: number;
  n: number;
  reward: Price;
  xp: number;
  /** 由专注结算自动打卡时，记录专注会话 id */
  focusId?: string;
}

// ---------------------------------------------------------------- 专注
export type FocusMode = 'pomodoro' | 'countdown' | 'stopwatch';
export interface FocusCfg { mode: FocusMode; focusMin: number; breakMin: number; rounds: number }
export interface FocusRun {
  mode: FocusMode;
  phase: 'focus' | 'break';
  round: number;
  rounds: number;
  /** 已完成专注阶段累计秒数 */
  focusSec: number;
  focusDur: number;
  breakDur: number;
  phaseStart: number;
  phaseDur: number;
  paused: boolean;
  pausedAt: number;
  pausedMs: number;
  linkId?: string;
  startedAt: number;
  /** 预定的幼苗（由本次专注时长档位决定） */
  seed: number;
}
export interface FocusLog {
  id: string;
  date: string;
  ts: number;
  mode: FocusMode;
  minutes: number;
  rounds: number;
  linkId?: string;
  result: 'done' | 'abandoned';
  reward: Price;
  xp: number;
  items: string[];
}

// ---------------------------------------------------------------- 岛屿与动物
export interface Placement { id: string; item: string; x: number; z: number; r: number; lv?: number }
export interface IslandState {
  unlocked: boolean;
  /** 已开发的区域数（0 = 初始空地） */
  expansion: number;
  ground: Placement[];
  objects: Placement[];
  /** 功能建筑 id → 等级 */
  buildings: Record<string, number>;
}
export interface AnimalState {
  id: string;
  species: string;
  name: string;
  island: IslandId;
  /** 0~5 颗心（浮点） */
  hearts: number;
  met: boolean;
  lastPet?: number;
  lastFeed?: number;
  lastPlay?: number;
  lastTalk?: number;
  /** 已领取的亲密等级奖励数 */
  gifts: number;
  /** 今天是否已送过礼物 */
  giftedDate?: string;
}
export interface Snapshot { date: string; ts: number; level: number; objects: Array<[number, number, number, number]>; ground: Array<[number, number, number, number]> }
export interface Milestone { ts: number; date: string; icon: string; text: string }

// ---------------------------------------------------------------- 成长
export interface Commission { id: string; kind: 'checkin' | 'focus' | 'feed' | 'pet' | 'hard' | 'task' | 'place'; need: number; progress: number; reward: Price; star: number; claimed: boolean; text: string; icon: string }
export interface PotState { seed: string | null; grow: number; need: number }
export interface Expedition { id: string; animal: string; island: IslandId; start: number; dur: number; progress: number; need: number; done: boolean }

export interface Settings {
  sound: boolean;
  music: boolean;
  volume: number;
  /** 昼夜：auto 跟随真实时间 / day 白天 / dusk 黄昏 / night 夜晚 */
  timeMode: 'auto' | 'day' | 'dusk' | 'night';
  reminder: boolean;
  /** 游戏时间提醒（分钟）：在建造模式停留超过该时长就提醒回到现实，0 = 关闭 */
  playReminderMin: number;
  motion: boolean;
}

export interface Save {
  v: number;
  createdAt: number;
  testMode: boolean;
  /** 进入测试模式前的钱包快照 */
  preTest: Record<string, number> | null;
  wallet: Record<string, number>;
  xp: number;
  habits: Habit[];
  logs: CheckLog[];
  /** 超过 180 天的打卡记录压缩存档：习惯 id → 日期 → 次数 */
  archive: Record<string, Record<string, number>>;
  /** 习惯 id → 历史最长连续 */
  best: Record<string, number>;
  focusLogs: FocusLog[];
  focusRun: FocusRun | null;
  focusCfg: FocusCfg;
  inventory: Record<string, number>;
  favorites: string[];
  islands: Record<IslandId, IslandState>;
  current: IslandId;
  animals: Record<string, AnimalState>;
  companion: string | null;
  shields: number;
  /** 被护盾保护过的日期（视为完成） */
  shieldDays: string[];
  /** 习惯 id → 已领取的连续里程碑 */
  milestones: Record<string, number[]>;
  /** 成就 id → 进度 */
  achievements: Record<string, number>;
  commissions: { date: string; items: Commission[] };
  weekly: { week: string; count: number; claimed: number[] };
  study: { minutes: number; sessions: number };
  greenhouse: { pots: PotState[]; level: number };
  cafe: { level: number; tip: number; served: number; tipDate: string };
  observatory: { level: number; lit: Record<string, number>; done: Record<string, boolean> };
  expeditions: Expedition[];
  snapshots: Record<IslandId, Snapshot[]>;
  /** 快照用的物品 id 表（只增不减） */
  itemTable: string[];
  history: Milestone[];
  settings: Settings;
  stats: { placed: number; bought: number; coinsEarned: number; focusSessions: number; focusMinutes: number; checkins: number; playSeconds: number; feedings: number; pettings: number };
  tutorial: { done: boolean };
  lastSeen: string;
}

function defaultHabits() {
  const t = dateKey();
  const mk = (name: string, icon: string, cat: HabitCat, kind: HabitKind, difficulty: Difficulty, target: number, unit: string, order: number): Habit =>
    ({ id: uid(), name, icon, cat, kind, difficulty, target, unit, createdAt: t, order });
  return [
    mk('早睡早起', '🌙', 'health', 'daily', 2, 1, '次', 0),
    mk('阅读 20 分钟', '📖', 'study', 'daily', 2, 1, '次', 1),
    mk('喝八杯水', '💧', 'health', 'daily', 1, 8, '杯', 2),
    mk('运动 30 分钟', '🏃', 'sport', 'weekly', 3, 3, '次', 3),
  ];
}

const emptyIsland = (unlocked: boolean): IslandState => ({ unlocked, expansion: 0, ground: [], objects: [], buildings: {} });
const emptyPot = (): PotState => ({ seed: null, grow: 0, need: 0 });

export function newSave(testMode = true): Save {
  const today = dateKey();
  const all = { coin: TEST_AMOUNT, wood: TEST_AMOUNT, stone: TEST_AMOUNT, food: TEST_AMOUNT, star: TEST_AMOUNT };
  return {
    v: SAVE_VERSION,
    createdAt: Date.now(),
    testMode,
    preTest: null,
    wallet: testMode ? { ...all } : { ...STARTER_WALLET },
    xp: 0,
    habits: defaultHabits(),
    logs: [],
    archive: {},
    best: {},
    focusLogs: [],
    focusRun: null,
    focusCfg: { mode: 'pomodoro', focusMin: 25, breakMin: 5, rounds: 4 },
    inventory: { path_stone: 6, flower_daisy: 2, tree_round: 1, decor_fence: 4, furn_bench: 1 },
    favorites: [],
    islands: { meadow: emptyIsland(true), maple: emptyIsland(false), frost: emptyIsland(false) },
    current: 'meadow',
    animals: {},
    companion: null,
    shields: 1,
    shieldDays: [],
    milestones: {},
    achievements: {},
    commissions: { date: today, items: [] },
    weekly: { week: weekKey(today), count: 0, claimed: [] },
    study: { minutes: 0, sessions: 0 },
    greenhouse: { pots: [emptyPot(), emptyPot(), emptyPot()], level: 1 },
    cafe: { level: 1, tip: 0, served: 0, tipDate: '' },
    observatory: { level: 1, lit: {}, done: {} },
    expeditions: [],
    snapshots: { meadow: [], maple: [], frost: [] },
    itemTable: [],
    history: [],
    settings: { sound: true, music: true, volume: 0.6, timeMode: 'auto', reminder: true, playReminderMin: 20, motion: true },
    stats: { placed: 0, bought: 0, coinsEarned: 0, focusSessions: 0, focusMinutes: 0, checkins: 0, playSeconds: 0, feedings: 0, pettings: 0 },
    tutorial: { done: false },
    lastSeen: today,
  };
}

/** 用默认值补齐缺失字段（兼容旧存档 / 导入的不完整数据） */
export function withDefaults(raw: unknown): Save {
  const def = newSave(false);
  if (!raw || typeof raw !== 'object') return newSave(true);
  const src = raw as Record<string, unknown>;
  const out = { ...def, ...src } as Save;
  const merge = (d: Record<string, unknown>, s: unknown) => {
    if (!s || typeof s !== 'object') return d;
    const o = { ...d, ...(s as Record<string, unknown>) };
    for (const k of Object.keys(d)) {
      const dv = d[k], sv = (s as Record<string, unknown>)[k];
      if (dv && typeof dv === 'object' && !Array.isArray(dv) && sv && typeof sv === 'object' && !Array.isArray(sv)) o[k] = merge(dv as Record<string, unknown>, sv);
    }
    return o;
  };
  for (const k of Object.keys(def)) {
    const dv = (def as unknown as Record<string, unknown>)[k], sv = src[k];
    if (dv && typeof dv === 'object' && !Array.isArray(dv) && sv && typeof sv === 'object' && !Array.isArray(sv)) {
      (out as unknown as Record<string, unknown>)[k] = merge(dv as Record<string, unknown>, sv);
    }
  }
  for (const isl of ['meadow', 'maple', 'frost'] as IslandId[]) {
    const s = (src.islands as Record<string, IslandState> | undefined)?.[isl];
    out.islands[isl] = { ...emptyIsland(isl === 'meadow'), ...(s ?? {}) };
  }
  out.wallet = { ...STARTER_WALLET, ...(src.wallet as Record<string, number> | undefined) };
  if (!Array.isArray(out.habits)) out.habits = def.habits;
  if (!Array.isArray(out.logs)) out.logs = [];
  if (!Array.isArray(out.focusLogs)) out.focusLogs = [];
  if (!Array.isArray(out.history)) out.history = [];
  if (!Array.isArray(out.shieldDays)) out.shieldDays = [];
  if (!Array.isArray(out.expeditions)) out.expeditions = [];
  if (!out.greenhouse || !Array.isArray(out.greenhouse.pots)) out.greenhouse = def.greenhouse;
  if (!out.snapshots || typeof out.snapshots !== 'object') out.snapshots = def.snapshots;
  out.v = SAVE_VERSION;
  return out;
}
