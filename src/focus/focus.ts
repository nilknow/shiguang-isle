// 专注引擎：番茄钟 / 自定义倒计时 / 正计时。基于时间戳计时（不受标签页节流影响），可暂停、可跨刷新恢复。
import { S, markDirty, saveNow } from '../core/store';
import { bus, EV } from '../core/events';
import { dateKey, fmtClock } from '../core/date';
import { uid } from '../core/save';
import type { FocusRun, FocusLog, FocusMode, Price } from '../core/save';
import { gain, addXp } from '../core/economy';
import { grantLoot } from '../world/inventory';
import { getItem } from '../items/catalog';
import { mulberry32 } from '../gfx/geo';
import { checkIn, getHabit } from '../habits/habits';
import { report, bump } from '../growth/progress';

export const FOCUS_MAX_MIN = 180;
export const FOCUS_DAILY_FULL_MIN = 360;
const EARLY_OK = 0.8; // 倒计时进行到 80% 后提前结束也算完成

// 专注收获的植物池（按专注时长档位）
const POOL_SHORT = ['flower_tulip', 'flower_daisy', 'flower_poppy', 'flower_marigold', 'flower_bluebell', 'plant_bush', 'plant_fern', 'flower_sunflower'];
const POOL_MID = ['flower_rose', 'flower_hydrangea', 'flower_lily', 'plant_reed', 'plant_bamboo', 'tree_round', 'tree_birch', 'flower_chrysanthemum', 'flower_snowdrop'];
const POOL_LONG = ['flower_peony', 'flower_dahlia', 'flower_moonlight', 'tree_apple', 'tree_sakura', 'tree_maple', 'tree_ginkgo', 'rare_magic_tree'];

/** 书房里的专注盆栽：累计专注分钟 → 成长阶段 */
export const STUDY_STAGES = [0, 60, 180, 420, 900, 1500, 2400, 3600, 5400, 8000];
export function studyStage() {
  const m = S.study.minutes;
  let stage = 1;
  while (stage < STUDY_STAGES.length && m >= STUDY_STAGES[stage]) stage++;
  const lo = STUDY_STAGES[stage - 1], hi = STUDY_STAGES[stage] ?? lo;
  return { stage, max: stage >= STUDY_STAGES.length, cur: m - lo, need: hi - lo, progress: stage >= STUDY_STAGES.length ? 1 : (m - lo) / (hi - lo) };
}

let ticker: ReturnType<typeof setInterval> | null = null;
function startTicker() {
  if (ticker) return;
  ticker = setInterval(tick, 250);
}
function stopTicker() {
  if (ticker) { clearInterval(ticker); ticker = null; }
}

/** 当前阶段已进行的秒数 */
export function focusElapsed(now = Date.now()): number {
  const r = S.focusRun;
  if (!r) return 0;
  const end = r.paused ? r.pausedAt : now;
  return Math.max(0, (end - r.phaseStart - r.pausedMs) / 1000);
}
export function focusRemaining(): number {
  const r = S.focusRun;
  return r ? Math.max(0, r.phaseDur - focusElapsed()) : 0;
}
/** 本次会话累计专注秒数（已完成阶段 + 当前阶段已进行部分） */
export function focusTotalSec(): number {
  const r = S.focusRun;
  if (!r) return 0;
  return r.focusSec + (r.phase === 'focus' ? Math.min(focusElapsed(), r.phaseDur || Infinity) : 0);
}
/** 整场专注的进度 0~1（用于幼苗生长） */
export function focusProgress(): number {
  const r = S.focusRun;
  if (!r) return 0;
  if (r.mode === 'stopwatch') return Math.min(1, focusElapsed() / 1500);
  const total = r.focusDur * r.rounds;
  return Math.min(1, focusTotalSec() / total);
}
/** 当前阶段进度 0~1 */
export function phaseProgress(): number {
  const r = S.focusRun;
  if (!r || !r.phaseDur) return 0;
  return Math.min(1, focusElapsed() / r.phaseDur);
}

export function startFocus(opts: { mode?: FocusMode; focusMin?: number; breakMin?: number; rounds?: number; linkId?: string } = {}): boolean {
  if (S.focusRun) return false;
  const cfg = { ...S.focusCfg, ...opts };
  cfg.focusMin = Math.max(1, Math.min(FOCUS_MAX_MIN, Math.round(cfg.focusMin)));
  cfg.breakMin = Math.max(1, Math.min(60, Math.round(cfg.breakMin)));
  cfg.rounds = Math.max(1, Math.min(8, Math.round(cfg.rounds)));
  S.focusCfg = { mode: cfg.mode, focusMin: cfg.focusMin, breakMin: cfg.breakMin, rounds: cfg.rounds };
  const dur = cfg.mode === 'stopwatch' ? 0 : cfg.focusMin * 60;
  const now = Date.now();
  S.focusRun = {
    mode: cfg.mode, phase: 'focus', round: 1, rounds: cfg.mode === 'pomodoro' ? cfg.rounds : 1,
    focusSec: 0, focusDur: dur, breakDur: cfg.breakMin * 60,
    phaseStart: now, phaseDur: dur, paused: false, pausedAt: 0, pausedMs: 0,
    linkId: cfg.linkId || undefined, startedAt: now, seed: (Math.random() * 1e9) | 0,
  };
  saveNow();
  startTicker();
  bus.emit(EV.focus, 'start');
  return true;
}

export function pauseFocus() {
  const r = S.focusRun;
  if (!r || r.paused) return;
  r.paused = true; r.pausedAt = Date.now();
  document.title = '已暂停 · 拾光屿';
  saveNow();
  bus.emit(EV.focus, 'pause');
}
export function resumeFocus() {
  const r = S.focusRun;
  if (!r || !r.paused) return;
  r.pausedMs += Date.now() - r.pausedAt;
  r.paused = false;
  saveNow();
  bus.emit(EV.focus, 'resume');
}

const BASE_TITLE = '拾光屿 · 把努力种成一座岛';
function tick() {
  const r = S.focusRun;
  if (!r) { stopTicker(); document.title = BASE_TITLE; return; }
  if (r.paused) return;
  if (r.phaseDur > 0 && focusElapsed() >= r.phaseDur) completePhase();
  else {
    bus.emit(EV.focusTick);
    // 标签页标题显示倒计时，切到别的标签页也能看见进度
    document.title = (r.phase === 'break' ? '休息 ' : '专注 ') + (r.mode === 'stopwatch' ? fmtClock(focusElapsed()) : fmtClock(focusRemaining())) + ' · 拾光屿';
  }
}

function completePhase() {
  const r = S.focusRun;
  if (!r) return;
  if (r.phase === 'focus') {
    r.focusSec += r.phaseDur;
    if (r.round >= r.rounds) { settle('done'); return; }
    r.phase = 'break'; r.phaseStart = Date.now(); r.phaseDur = r.breakDur; r.pausedMs = 0;
    saveNow();
    bus.emit(EV.toast, { text: '第 ' + r.round + ' 轮专注完成，休息一下吧', icon: '☕' });
    bus.emit(EV.focus, 'break');
  } else {
    r.round++;
    r.phase = 'focus'; r.phaseStart = Date.now(); r.phaseDur = r.focusDur; r.pausedMs = 0;
    saveNow();
    bus.emit(EV.toast, { text: '第 ' + r.round + ' 轮专注开始', icon: '🌱' });
    bus.emit(EV.focus, 'focus');
  }
}

/** 提前结束：倒计时进行到 80% 以上算完成；正计时直接结算；否则视为放弃 */
export function finishEarly() {
  const r = S.focusRun;
  if (!r) return;
  if (r.mode === 'stopwatch') { settle('done'); return; }
  if (r.phase === 'focus' && focusElapsed() >= r.phaseDur * EARLY_OK) completePhase();
  else settle('abandoned');
}
export function skipBreak() {
  const r = S.focusRun;
  if (r && r.phase === 'break') completePhase();
}
export function abandonFocus() {
  if (S.focusRun) settle('abandoned');
}

export interface FocusResult {
  log: FocusLog;
  minutes: number;
  complete: boolean;
  wilted: boolean;
  price: Price;
  xp: number;
  items: string[];
  notes: string[];
  linkedName?: string;
  linkedDone?: boolean;
  stageUp?: number;
}

function pickPlant(minutes: number, seed: number, exclude: string[] = []): string | null {
  const pool = (minutes >= 60 ? POOL_LONG : minutes >= 30 ? POOL_MID : POOL_SHORT).filter((id) => getItem(id) && !exclude.includes(id));
  if (!pool.length) return null;
  return pool[Math.floor(mulberry32(seed)() * pool.length)];
}

function settle(result: 'done' | 'abandoned') {
  const r = S.focusRun;
  if (!r) return;
  const el = focusElapsed();
  let sec = r.focusSec;
  if (r.phase === 'focus') sec += result === 'done' ? (r.phaseDur > 0 ? r.phaseDur : el) : el;
  stopTicker();
  document.title = BASE_TITLE;
  S.focusRun = null;

  const minutes = Math.floor(sec / 60);
  const rewarded = Math.min(minutes, FOCUS_MAX_MIN);
  const todayMin = S.focusLogs.reduce((m, l) => m + (l.date === dateKey() ? l.minutes : 0), 0);
  const k = todayMin > FOCUS_DAILY_FULL_MIN ? 0.5 : 1;
  const notes: string[] = [];
  let coin = rewarded * 2.2 * k;
  let xp = rewarded * k;
  if (r.linkId) { coin *= 1.2; notes.push('关联习惯 +20%'); }
  const allRounds = result === 'done' && r.rounds > 1;
  if (allRounds) { coin *= 1.25; xp *= 1.25; notes.push('完成全部 ' + r.rounds + ' 轮 +25%'); }
  if (k < 1) notes.push('今日专注已超过 6 小时，奖励减半');
  const wilted = result === 'abandoned';
  if (wilted) { coin *= 0.3; xp *= 0.3; notes.push('中途放弃：幼苗枯萎，奖励仅剩 30%'); }
  const price: Price = { coin: Math.round(coin), wood: Math.floor(rewarded / 15), stone: Math.floor(rewarded / 20), star: Math.floor(rewarded / 60) };
  const items: string[] = [];
  if (!wilted && minutes >= 15) {
    const p = pickPlant(minutes, r.seed);
    if (p) items.push(p);
    if (allRounds) { const p2 = pickPlant(minutes, r.seed + 7, items); if (p2) items.push(p2); }
  }

  const log: FocusLog = { id: uid(), date: dateKey(), ts: Date.now(), mode: r.mode, minutes, rounds: r.rounds, linkId: r.linkId, result, reward: price, xp: Math.round(xp), items };
  S.focusLogs.push(log);
  if (S.focusLogs.length > 3000) S.focusLogs.splice(0, S.focusLogs.length - 3000);
  if (!wilted) { S.stats.focusSessions++; S.stats.focusMinutes += minutes; report('focusSessions', S.stats.focusSessions); report('focusMin', S.stats.focusMinutes); bump('focus', minutes); }

  // 书房：盆栽成长 + 书架
  const before = studyStage().stage;
  S.study.minutes += minutes;
  S.study.sessions++;
  const after = studyStage().stage;
  let stageUp: number | undefined;
  if (after > before) {
    stageUp = after;
    grantLoot({ price: { coin: 50 * after, star: after >= 5 ? 2 : 1 }, reason: '专注盆栽成长' });
  }

  // 关联习惯自动打卡
  let linkedName: string | undefined, linkedDone: boolean | undefined;
  const h = r.linkId ? getHabit(r.linkId) : undefined;
  if (h && !wilted && minutes >= 5 && !h.archived) {
    const cr = checkIn(h, { focusId: log.id });
    if (cr.ok) { linkedName = h.name; linkedDone = cr.done; }
  }

  if ((price.coin ?? 0) > 0) gain(price, '专注');
  if (xp >= 1) addXp(xp);
  if (items.length) grantLoot({ items: Object.fromEntries(items.map((i) => [i, 1])), quiet: true });
  saveNow();
  bus.emit(EV.focus, 'end');
  bus.emit(EV.focusDone, { log, minutes, complete: !wilted, wilted, price, xp: Math.round(xp), items, notes, linkedName, linkedDone, stageUp } satisfies FocusResult);
}

/** 启动时恢复未结束的专注；若已严重超时则按规则结算 */
export function resumeFocusOnLoad() {
  const r = S.focusRun;
  if (!r) return;
  if (r.paused) return;
  const el = focusElapsed();
  if (r.phaseDur > 0 && el > r.phaseDur + 180) {
    if (r.phase === 'focus' && el >= r.phaseDur * EARLY_OK) completePhase();
    else settle('abandoned');
    return;
  }
  startTicker();
  bus.emit(EV.focus, 'resume');
}

export function focusMinutesOn(d: string): number {
  return S.focusLogs.reduce((m, l) => m + (l.date === d && l.result === 'done' ? l.minutes : 0), 0);
}
export const totalFocusMinutes = () => S.focusLogs.reduce((m, l) => m + (l.result === 'done' ? l.minutes : 0), 0);

/** 预计奖励（开始前展示“本次专注可以获得什么”） */
export function previewFocusReward(mode: FocusMode, focusMin: number, rounds: number, linked: boolean): Price {
  const min = mode === 'stopwatch' ? 25 : mode === 'pomodoro' ? focusMin * rounds : focusMin;
  const m = Math.min(min, FOCUS_MAX_MIN);
  let coin = m * 2.2;
  if (linked) coin *= 1.2;
  if (mode === 'pomodoro' && rounds > 1) coin *= 1.25;
  return { coin: Math.round(coin), wood: Math.floor(m / 15), stone: Math.floor(m / 20), star: Math.floor(m / 60) };
}
export function previewFocusPlant(mode: FocusMode, focusMin: number, rounds: number): string {
  const min = mode === 'stopwatch' ? 25 : mode === 'pomodoro' ? focusMin * rounds : focusMin;
  if (min < 15) return '不足 15 分钟，不会长出植物';
  if (min >= 60) return '一株稀有花木';
  if (min >= 30) return '一株花或小树';
  return '一株常见花草';
}
