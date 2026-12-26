// 经济：钱包、支付、经验与等级
import { bus, EV } from './events';
import { S, markDirty } from './store';
import { RES_LIST } from './save';
import type { Price } from './save';

export const MAX_LEVEL = 40;

export function canAfford(p: Price): boolean {
  return RES_LIST.every((r) => (p[r] ?? 0) <= S.wallet[r]);
}
export function pay(p: Price): boolean {
  if (!canAfford(p)) return false;
  for (const r of RES_LIST) S.wallet[r] -= p[r] ?? 0;
  bus.emit(EV.wallet);
  markDirty();
  return true;
}
/** 获得资源（会触发奖励飘字） */
export function gain(p: Price, reason?: string) {
  let any = false;
  for (const r of RES_LIST) {
    const n = Math.round(p[r] ?? 0);
    if (n > 0) { S.wallet[r] += n; any = true; }
  }
  if (!any) return;
  S.stats.coinsEarned += Math.round(p.coin ?? 0);
  bus.emit(EV.wallet);
  bus.emit(EV.reward, { ...p, reason });
  markDirty();
}
/** 扣除资源（撤销打卡等），不足时扣到 0 */
export function refund(p: Price) {
  for (const r of RES_LIST) S.wallet[r] = Math.max(0, S.wallet[r] - Math.round(p[r] ?? 0));
  bus.emit(EV.wallet);
  markDirty();
}

// ---------------------------------------------------------------- 等级
export const xpNeed = (level: number) => 100 + 50 * (level - 1);
/** 达到某等级所需累计经验 */
export function totalXp(level: number): number {
  let t = 0;
  for (let l = 1; l < level; l++) t += xpNeed(l);
  return t;
}
export function levelOf(xp: number): number {
  let l = 1;
  while (l < MAX_LEVEL && xp >= totalXp(l + 1)) l++;
  return l;
}
export function levelInfo() {
  const level = levelOf(S.xp);
  const base = totalXp(level);
  const need = level >= MAX_LEVEL ? 0 : xpNeed(level);
  return { level, cur: S.xp - base, need, max: level >= MAX_LEVEL };
}
export function addXp(n: number) {
  if (n <= 0) return;
  const before = levelOf(S.xp);
  S.xp += Math.round(n);
  const after = levelOf(S.xp);
  bus.emit(EV.xp);
  if (after > before) bus.emit(EV.levelUp, { level: after });
  markDirty();
}
export function priceText(p: Price): string {
  return RES_LIST.filter((r) => (p[r] ?? 0) > 0).map((r) => ({ coin: '金币', wood: '木材', stone: '石材', food: '果蔬', star: '星光' }[r]) + ' ' + p[r]).join(' · ');
}
