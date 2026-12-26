// 本地日期工具：所有“每天”的概念都按用户本地时区的自然日计算
export const pad2 = (n: number) => (n < 10 ? '0' + n : '' + n);

/** YYYY-MM-DD（本地时区） */
export function dateKey(d: Date | number = new Date()): string {
  const x = typeof d === 'number' ? new Date(d) : d;
  return x.getFullYear() + '-' + pad2(x.getMonth() + 1) + '-' + pad2(x.getDate());
}
export function parseKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export function addDays(k: string, n: number): string {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
/** b - a，单位：天 */
export function diffDays(a: string, b: string): number {
  return Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86400000);
}
/** 所在周的周一（周一为一周之始） */
export function weekKey(k: string): string {
  const d = parseKey(k);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return dateKey(d);
}
export const weekday = (k: string) => parseKey(k).getDay();
export const monthKey = (k: string) => k.slice(0, 7);
export const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h > 0 ? h + ':' + pad2(m) + ':' + pad2(r) : pad2(m) + ':' + pad2(r);
}
export function fmtDuration(min: number): string {
  const m = Math.round(min);
  if (m < 60) return m + ' 分钟';
  const h = Math.floor(m / 60), r = m % 60;
  return r ? h + ' 小时 ' + r + ' 分' : h + ' 小时';
}
export function fmtDate(k: string): string {
  const d = parseKey(k);
  return d.getMonth() + 1 + '月' + d.getDate() + '日';
}
export function fmtRelative(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return '刚刚';
  if (s < 3600) return Math.floor(s / 60) + ' 分钟前';
  if (s < 86400) return Math.floor(s / 3600) + ' 小时前';
  return Math.floor(s / 86400) + ' 天前';
}
