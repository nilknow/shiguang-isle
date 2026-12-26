// 统计与回顾：数据聚合（打卡 / 专注按日汇总）+ 纯 SVG 趋势图，不依赖任何图表库
import { h, mount } from '../dom';
import { S } from '../../core/store';
import { addDays, dateKey, weekKey, weekday, WEEKDAY_NAMES, pad2, parseKey } from '../../core/date';
import { HABIT_CATS } from '../../core/save';

export type Gran = 'day' | 'week' | 'month';

export interface Bucket {
  key: string;
  /** 横轴短标签（空字符串 = 该位置不显示文字） */
  short: string;
  /** 悬停提示里的完整说明 */
  full: string;
  checkins: number;
  focus: number;
}

export interface DayMaps { checkins: Map<string, number>; focus: Map<string, number> }

/** 每日打卡次数（含 180 天前的压缩存档）与每日完成专注分钟 */
export function dailyMaps(): DayMaps {
  const checkins = new Map<string, number>();
  const focus = new Map<string, number>();
  for (const l of S.logs) checkins.set(l.date, (checkins.get(l.date) ?? 0) + l.n);
  for (const a of Object.values(S.archive)) {
    for (const [d, n] of Object.entries(a)) checkins.set(d, (checkins.get(d) ?? 0) + n);
  }
  for (const l of S.focusLogs) if (l.result === 'done') focus.set(l.date, (focus.get(l.date) ?? 0) + l.minutes);
  return { checkins, focus };
}

const md = (k: string) => { const d = parseKey(k); return (d.getMonth() + 1) + '/' + d.getDate(); };

/** 生成柱状图分桶：日 = 近 7 / 30 天，周 = 近 12 周，月 = 近 12 个月（都包含今天所在的桶） */
export function buildBuckets(gran: Gran, days = 7): Bucket[] {
  const today = dateKey();
  const maps = dailyMaps();
  const out: Bucket[] = [];
  if (gran === 'day') {
    const n = days;
    for (let i = n - 1; i >= 0; i--) {
      const k = addDays(today, -i);
      const wd = WEEKDAY_NAMES[weekday(k)];
      let short = '';
      if (n <= 7) short = '周' + wd;
      else if ((n - 1 - i) % 5 === 0) short = md(k);
      out.push({ key: k, short, full: k + ' 周' + wd + (i === 0 ? '（今天）' : ''), checkins: maps.checkins.get(k) ?? 0, focus: maps.focus.get(k) ?? 0 });
    }
  } else if (gran === 'week') {
    const thisWk = weekKey(today);
    for (let i = 11; i >= 0; i--) {
      const wk = addDays(thisWk, -7 * i);
      let c = 0, f = 0;
      for (let d = 0; d < 7; d++) {
        const k = addDays(wk, d);
        c += maps.checkins.get(k) ?? 0;
        f += maps.focus.get(k) ?? 0;
      }
      out.push({ key: wk, short: i % 3 === 0 || i === 0 ? md(wk) : '', full: md(wk) + ' – ' + md(addDays(wk, 6)) + (i === 0 ? '（本周）' : ''), checkins: c, focus: f });
    }
  } else {
    const t = parseKey(today);
    for (let i = 11; i >= 0; i--) {
      const first = new Date(t.getFullYear(), t.getMonth() - i, 1);
      const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
      const key = first.getFullYear() + '-' + pad2(first.getMonth() + 1);
      let c = 0, f = 0;
      for (let d = 1; d <= daysIn; d++) {
        const k = key + '-' + pad2(d);
        c += maps.checkins.get(k) ?? 0;
        f += maps.focus.get(k) ?? 0;
      }
      out.push({ key, short: (first.getMonth() + 1) + '月', full: first.getFullYear() + '年' + (first.getMonth() + 1) + '月', checkins: c, focus: f });
    }
  }
  return out;
}

// ---------------------------------------------------------------- 专注汇总
export interface HabitShare { id: string; name: string; color: string; iconChar: string | null; minutes: number; sessions: number; pct: number }
export interface FocusSummary {
  todayMin: number; todaySessions: number;
  weekMin: number; weekSessions: number;
  totalMin: number; sessions: number; avg: number;
  abandoned: number;
  byHabit: HabitShare[];
}

/** 专注统计：今日 / 本周 / 累计 / 平均，以及按关联习惯的分布（只统计正常结算的专注） */
export function focusSummary(): FocusSummary {
  const today = dateKey();
  const wk = weekKey(today);
  let todayMin = 0, todaySessions = 0, weekMin = 0, weekSessions = 0, logMin = 0, logSessions = 0, abandoned = 0;
  const groups = new Map<string, { minutes: number; sessions: number }>();
  for (const l of S.focusLogs) {
    if (l.result !== 'done') { abandoned++; continue; }
    logMin += l.minutes;
    logSessions++;
    if (l.date === today) { todayMin += l.minutes; todaySessions++; }
    if (weekKey(l.date) === wk) { weekMin += l.minutes; weekSessions++; }
    const key = l.linkId ?? '';
    const g = groups.get(key) ?? { minutes: 0, sessions: 0 };
    g.minutes += l.minutes;
    g.sessions++;
    groups.set(key, g);
  }
  // 日志超过 3000 条会被裁剪，累计值取存档累计统计与日志汇总的较大者
  const totalMin = Math.max(logMin, S.stats.focusMinutes);
  const sessions = Math.max(logSessions, S.stats.focusSessions);
  const groupSum = [...groups.values()].reduce((m, g) => m + g.minutes, 0) || 1;
  const byHabit: HabitShare[] = [...groups.entries()].map(([id, g]) => {
    const hb = id ? S.habits.find((x) => x.id === id) : undefined;
    const cat = hb ? HABIT_CATS[hb.cat] : undefined;
    return {
      id,
      name: id ? (hb ? hb.name : '已删除的习惯') : '自由专注',
      color: cat ? cat.color : id ? '#b5a390' : '#6fb7e8',
      iconChar: hb ? hb.icon : null,
      minutes: g.minutes,
      sessions: g.sessions,
      pct: g.minutes / groupSum,
    };
  }).sort((a, b) => b.minutes - a.minutes || b.sessions - a.sessions || a.name.localeCompare(b.name, 'zh-CN'));
  return {
    todayMin, todaySessions, weekMin, weekSessions, totalMin, sessions,
    avg: sessions > 0 ? totalMin / sessions : 0,
    abandoned, byHabit,
  };
}

// ---------------------------------------------------------------- SVG 趋势图
const fx = (v: number) => Math.round(v * 100) / 100;
const fmtNum = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10));
function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return m * p;
}

/** 柱状图（打卡次数，左轴）+ 折线（专注分钟，右轴）。每个桶有整列透明热区，悬停 / 点按显示具体数值 */
export function trendChart(buckets: Bucket[]): HTMLElement {
  const W = 400, H = 176, padL = 30, padR = 30, padT = 14, padB = 24;
  const plotW = W - padL - padR, plotH = H - padT - padB, baseY = padT + plotH;
  const n = Math.max(1, buckets.length);
  const slotW = plotW / n;
  const maxC = niceMax(Math.max(0, ...buckets.map((b) => b.checkins)));
  const maxF = niceMax(Math.max(0, ...buckets.map((b) => b.focus)));
  const hasCheck = buckets.some((b) => b.checkins > 0);
  const hasFocus = buckets.some((b) => b.focus > 0);
  const barW = Math.max(3, Math.min(20, slotW * 0.5));

  const parts: string[] = [];
  parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="display:block;height:auto" font-family="inherit" aria-label="打卡次数与专注分钟趋势图">');
  parts.push('<defs>' +
    '<linearGradient id="sgBarG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ade84"/><stop offset="1" stop-color="#6fbf5a"/></linearGradient>' +
    '<linearGradient id="sgAreaG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2a23c" stop-opacity=".3"/><stop offset="1" stop-color="#f2a23c" stop-opacity=".02"/></linearGradient>' +
    '</defs>');
  // 网格
  for (const t of [0, 0.5, 1]) {
    const y = fx(padT + plotH * t);
    parts.push('<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="' + (t === 1 ? '#e0cba6' : '#ecdcc0') + '" stroke-width="1"' + (t === 1 ? '' : ' stroke-dasharray="3 4"') + '/>');
  }
  // 左右两侧刻度
  parts.push('<text x="' + (padL - 6) + '" y="' + (padT + 4) + '" text-anchor="end" font-size="10" fill="#4f9e3f">' + fmtNum(maxC) + '</text>');
  parts.push('<text x="' + (padL - 6) + '" y="' + (baseY + 3) + '" text-anchor="end" font-size="10" fill="#b5a390">0</text>');
  parts.push('<text x="' + (W - padR + 6) + '" y="' + (padT + 4) + '" text-anchor="start" font-size="10" fill="#d9821f">' + fmtNum(maxF) + '</text>');
  parts.push('<text x="' + (W - padR + 6) + '" y="' + (baseY + 3) + '" text-anchor="start" font-size="10" fill="#b5a390">0</text>');
  // 悬停高亮带
  parts.push('<rect class="sg-band" x="0" y="' + padT + '" width="' + fx(slotW) + '" height="' + plotH + '" rx="6" fill="#5b4636" opacity="0"/>');

  // 打卡柱
  if (hasCheck) {
    buckets.forEach((b, i) => {
      if (b.checkins <= 0 || !isFinite(b.checkins)) return;
      const cx = padL + slotW * (i + 0.5);
      const bh = Math.max(2, (b.checkins / maxC) * plotH);
      const x = cx - barW / 2, y = baseY - bh, r = Math.min(4, barW / 2, bh);
      parts.push('<path d="M' + fx(x) + ' ' + fx(baseY) + ' V' + fx(y + r) + ' Q' + fx(x) + ' ' + fx(y) + ' ' + fx(x + r) + ' ' + fx(y) + ' H' + fx(x + barW - r) + ' Q' + fx(x + barW) + ' ' + fx(y) + ' ' + fx(x + barW) + ' ' + fx(y + r) + ' V' + fx(baseY) + ' Z" fill="url(#sgBarG)"/>');
    });
  }

  // 专注折线 + 面积
  if (hasFocus) {
    const pts: string[] = [];
    const dots: string[] = [];
    buckets.forEach((b, i) => {
      const cx = padL + slotW * (i + 0.5);
      const cy = baseY - (Math.max(0, b.focus) / maxF) * plotH;
      pts.push(fx(cx) + ',' + fx(cy));
      if (b.focus > 0) dots.push('<circle cx="' + fx(cx) + '" cy="' + fx(cy) + '" r="' + (n > 16 ? 2.6 : 3.2) + '" fill="#fffdf7" stroke="#f2a23c" stroke-width="2"/>');
    });
    const area = 'M' + fx(padL + slotW * 0.5) + ',' + fx(baseY) + ' L' + pts.join(' L') + ' L' + fx(padL + slotW * (n - 0.5)) + ',' + fx(baseY) + ' Z';
    parts.push('<path d="' + area + '" fill="url(#sgAreaG)"/>');
    parts.push('<polyline points="' + pts.join(' ') + '" fill="none" stroke="#f2a23c" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>');
    parts.push(dots.join(''));
  }

  // 横轴标签
  buckets.forEach((b, i) => {
    if (!b.short) return;
    const cx = padL + slotW * (i + 0.5);
    parts.push('<text x="' + fx(cx) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="10" fill="#8a7462">' + b.short + '</text>');
  });

  if (!hasCheck && !hasFocus) {
    parts.push('<text x="' + fx(padL + plotW / 2) + '" y="' + fx(padT + plotH / 2 + 4) + '" text-anchor="middle" font-size="12" fill="#b5a390">这段时间还没有打卡或专注记录</text>');
  }

  // 每个桶一整列透明热区（放在最上层）
  buckets.forEach((b, i) => {
    parts.push('<rect class="sg-hit" data-i="' + i + '" x="' + fx(padL + slotW * i) + '" y="' + padT + '" width="' + fx(slotW) + '" height="' + plotH + '" fill="transparent" style="cursor:crosshair"/>');
  });
  parts.push('</svg>');

  const host = h('div', { style: { position: 'relative', width: '100%' } });
  const svgWrap = h('div', { style: { width: '100%' } });
  svgWrap.innerHTML = parts.join('');
  const tip = h('div', {
    style: {
      position: 'absolute', top: '0', left: '0', transform: 'translateX(-50%)', pointerEvents: 'none',
      background: 'var(--paper)', border: '2px solid var(--line)', borderRadius: '12px', boxShadow: 'var(--sh-1)',
      padding: '5px 10px', fontSize: '12px', lineHeight: '1.5', whiteSpace: 'nowrap', opacity: '0', transition: 'opacity .12s', zIndex: '5',
    },
  });
  host.append(svgWrap, tip);

  const band = svgWrap.querySelector('.sg-band') as SVGRectElement | null;
  const dot = (c: string) => h('i', { style: { width: '8px', height: '8px', borderRadius: '50%', background: c, display: 'inline-block', flex: 'none' } });
  const show = (i: number, ev?: PointerEvent) => {
    const b = buckets[i];
    if (!b) return;
    if (band) { band.setAttribute('x', String(fx(padL + slotW * i))); band.setAttribute('opacity', '0.06'); }
    mount(tip,
      h('div', { class: 'bold', style: { marginBottom: '1px' } }, b.full),
      h('div', { class: 'row', style: { gap: '6px' } }, dot('#6fbf5a'), h('span', null, '打卡 ', h('b', null, String(b.checkins)), ' 次')),
      h('div', { class: 'row', style: { gap: '6px' } }, dot('#f2a23c'), h('span', null, '专注 ', h('b', null, String(b.focus)), ' 分钟')),
    );
    tip.style.opacity = '1';
    const rect = host.getBoundingClientRect();
    const w = rect.width || W;
    const px = ((padL + slotW * (i + 0.5)) / W) * w;
    const tw = tip.offsetWidth || 120;
    const th = tip.offsetHeight || 62;
    tip.style.left = Math.max(tw / 2 + 2, Math.min(w - tw / 2 - 2, px)) + 'px';
    const py = ev ? ev.clientY - rect.top : 0;
    const top = py > rect.height / 2 ? py - th - 12 : py + 14;
    tip.style.top = Math.max(0, Math.min(Math.max(0, rect.height - th), top)) + 'px';
  };
  const hide = () => {
    if (band) band.setAttribute('opacity', '0');
    tip.style.opacity = '0';
  };
  svgWrap.querySelectorAll('.sg-hit').forEach((el) => {
    const i = Number(el.getAttribute('data-i'));
    el.addEventListener('pointerenter', (e) => show(i, e as PointerEvent));
    el.addEventListener('pointermove', (e) => show(i, e as PointerEvent));
    el.addEventListener('pointerdown', (e) => show(i, e as PointerEvent));
  });
  const svg = svgWrap.querySelector('svg');
  if (svg) svg.addEventListener('pointerleave', hide);
  host.addEventListener('pointerleave', hide);
  return host;
}
