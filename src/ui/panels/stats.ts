// 统计与回顾面板：概览、完成情况图表、习惯完成率、专注统计、岛屿建设历程与时光机
import { h, mount, fmtInt, type Child } from '../dom';
import { icon } from '../icons';
import { btn, bar, seg, empty, panelFrame, stat, chip, sect } from '../kit';
import { S } from '../../core/store';
import { bus, EV } from '../../core/events';
import { dateKey, addDays, pad2 } from '../../core/date';
import { HABIT_CATS } from '../../core/save';
import type { Snapshot } from '../../core/save';
import type { IslandId } from '../../items/types';
import { isDueToday, isDoneOn, habitStats, maxStreak } from '../../habits/habits';
import { snapshotNow, unpack, curIsland } from '../../world/state';
import { ISLANDS, ISLAND_ORDER } from '../../world/islands';
import { buildBuckets, trendChart, focusSummary, type FocusSummary, type Gran } from './stats-charts';
import type { AppCtx, Panel } from './index';

/** 紧凑分钟：“45分”“1时25分” */
function minShort(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return m + '分';
  const hh = Math.floor(m / 60), r = m % 60;
  return hh + '时' + (r ? r + '分' : '');
}

/** 统计小块：文字较长时自动缩小字号，避免溢出 */
function statCell(v: string, k: string): HTMLElement {
  const el = stat(v, k);
  const vEl = el.firstElementChild as HTMLElement | null;
  if (vEl) {
    const len = v.length;
    if (len >= 9) vEl.style.fontSize = '13px';
    else if (len >= 7) vEl.style.fontSize = '14px';
    else if (len >= 5) vEl.style.fontSize = '16px';
  }
  return el;
}

const dot = (c: string): Partial<CSSStyleDeclaration> => ({ width: '9px', height: '9px', borderRadius: '50%', background: c, display: 'inline-block', flex: 'none' });

function relativeDay(k: string, today: string): '今天' | '昨天' | null {
  if (k === today) return '今天';
  if (k === addDays(today, -1)) return '昨天';
  return null;
}

export function statsPanel(ctx: AppCtx): Panel {
  const frame = panelFrame('统计与回顾', 'stats', () => ctx.openPanel(null));
  const body = frame.body;
  // 回顾提示条：放在标题栏与滚动内容之间，滚动时始终可见
  const bannerHost = h('div', { style: { padding: '0 16px' } });
  frame.el.insertBefore(bannerHost, body);

  let gran: Gran = 'day';
  let dayRange: 7 | 30 = 7;
  let review: { island: IslandId; ts: number; idx: number } | null = null;

  const snaps = (id: IslandId = S.current): Snapshot[] => {
    if (!Array.isArray(S.snapshots[id])) S.snapshots[id] = [];
    return S.snapshots[id];
  };

  // ---------------------------------------------------------------- 时光机状态
  /** 当前回顾的快照在列表中的下标；-1 = 不在回顾或快照已失效 */
  function reviewIndex(): number {
    if (!review) return -1;
    const { island, idx, ts } = review;
    const list = snaps(island);
    if (list[idx] && list[idx].ts === ts) return idx;
    return list.findIndex((s) => s.ts === ts);
  }

  function ensureSnapshot() {
    const list = snaps();
    const last = list[list.length - 1];
    if (!last || last.date !== dateKey()) { snapshotNow(); return; }
    // 启动时首帧可能早于示例场景摆放：今天这一帧还是空的而岛上已有物品时，立即补全（同日会覆盖这一帧）
    const st = curIsland();
    if (st.objects.length + st.ground.length > 0 && last.objects.length + last.ground.length === 0) snapshotNow();
  }

  function enterReview(snap: Snapshot, idx: number) {
    // 回顾期间不允许摆放 / 建造：进入前先确认没有打开建造面板，并结束放置与选中状态
    if (ctx.panelId() === 'build') {
      bus.emit(EV.toast, { text: '请先关闭建造面板，再使用时光机回顾', kind: 'warn', icon: 'info' });
      return;
    }
    if (ctx.roomId()) {
      bus.emit(EV.toast, { text: '请先回到岛屿，再回顾历史布局', kind: 'warn', icon: 'info' });
      return;
    }
    ctx.placement.cancel();
    ctx.placement.select(null);
    review = { island: S.current, ts: snap.ts, idx };
    ctx.world.timeTravel = [...unpack(snap.ground), ...unpack(snap.objects)];
    ctx.world.syncItems();
    bus.emit(EV.sound, 'open');
    bus.emit(EV.toast, { text: '正在回顾 ' + snap.date + ' 的岛屿（只读预览，不改存档）', icon: 'history' });
    render();
  }

  function exitReview(update = true) {
    if (!review) return;
    review = null;
    ctx.world.timeTravel = null;
    ctx.world.syncItems();
    if (update) { bus.emit(EV.sound, 'undo'); render(); }
  }

  // ---------------------------------------------------------------- 刷新
  function render() {
    // 存档切岛或快照失效时自动退出回顾
    if (review && (S.current !== review.island || reviewIndex() < 0)) exitReview(false);
    const scroll = body.scrollTop;
    renderBanner();
    const fs = focusSummary();
    mount(body,
      overviewSection(fs),
      trendSection(),
      rateSection(),
      focusSection(fs),
      islandSection(),
      timeMachineSection(),
    );
    body.scrollTop = scroll;
  }

  function renderBanner() {
    const i = reviewIndex();
    const snap = review && i >= 0 ? snaps(review.island)[i] : null;
    if (!review || !snap) { mount(bannerHost); return; }
    const total = snap.objects.length + snap.ground.length;
    mount(bannerHost, h('div', {
      style: {
        display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px 8px 14px', borderRadius: '18px',
        background: 'linear-gradient(180deg, #f4edff, #e6dbfb)', border: '2px solid #fff', boxShadow: 'var(--sh-1)', color: '#6b4fc8',
      },
    },
      icon('history', 22),
      h('div', { class: 'grow', style: { minWidth: '0' } },
        h('div', { class: 'bold ellipsis', style: { fontSize: '15px', lineHeight: '1.25' } }, '正在回顾 ' + snap.date + ' 的岛屿'),
        h('div', { class: 'small ellipsis', style: { opacity: '0.85' } }, '当时 Lv.' + snap.level + ' · ' + total + ' 件物品 · 只读预览'),
      ),
      btn({ label: '返回现在', icon: 'undo', size: 'sm', kind: 'primary', onClick: () => exitReview() }),
    ));
  }

  // ---------------------------------------------------------------- 1. 概览
  function overviewSection(fs: FocusSummary): Child {
    const today = dateKey();
    const active = S.habits.filter((x) => !x.archived);
    const due = active.filter((x) => isDueToday(x, today));
    const done = due.filter((x) => isDoneOn(x, today));
    return [
      sect('概览'),
      h('div', { class: 'row', style: { gap: '8px' } },
        statCell(done.length + '/' + due.length, '今日完成'),
        statCell(minShort(fs.todayMin), '今日专注'),
        statCell(maxStreak() + ' 天', '当前最长连续'),
      ),
      h('div', { class: 'row', style: { gap: '8px', marginTop: '8px' } },
        statCell(fmtInt(S.stats.checkins), '累计打卡 · 次'),
        statCell(minShort(fs.totalMin), '累计专注'),
        statCell(fmtInt(S.stats.coinsEarned), '累计获得金币'),
      ),
    ];
  }

  // ---------------------------------------------------------------- 2. 完成情况图表
  function trendSection(): Child {
    const buckets = buildBuckets(gran, dayRange);
    const totalC = buckets.reduce((s, b) => s + b.checkins, 0);
    const totalF = buckets.reduce((s, b) => s + b.focus, 0);
    const rangeText = gran === 'day' ? (dayRange === 7 ? '近 7 天' : '近 30 天') : gran === 'week' ? '近 12 周' : '近 12 个月';
    const controls = h('div', { class: 'row wrap', style: { gap: '8px', marginBottom: '8px' } },
      seg<Gran>([{ id: 'day', label: '日' }, { id: 'week', label: '周' }, { id: 'month', label: '月' }], gran, (g) => { gran = g; render(); }),
      gran === 'day' ? seg<'7' | '30'>([{ id: '7', label: '近 7 天' }, { id: '30', label: '近 30 天' }], dayRange === 7 ? '7' : '30', (v) => { dayRange = v === '7' ? 7 : 30; render(); }) : null,
    );
    const legend = h('div', { class: 'row', style: { gap: '12px', marginBottom: '2px' } },
      h('span', { class: 'row', style: { gap: '5px', fontSize: '12px', color: 'var(--ink2)' } }, h('i', { style: dot('#6fbf5a') }), '打卡次数'),
      h('span', { class: 'row', style: { gap: '5px', fontSize: '12px', color: 'var(--ink2)' } }, h('i', { style: dot('#f2a23c') }), '专注分钟'),
      h('span', { class: 'grow' }),
      h('span', { class: 'small muted', style: { whiteSpace: 'nowrap' } }, '合计 ' + totalC + ' 次 · ' + totalF + ' 分'),
    );
    return [
      sect('完成情况', h('span', { class: 'small muted nowrap', style: { fontWeight: '400' } }, rangeText)),
      controls,
      h('div', { class: 'card', style: { padding: '10px 10px 6px' } }, legend, trendChart(buckets)),
    ];
  }

  // ---------------------------------------------------------------- 3. 习惯完成率
  function rateSection(): Child {
    const list = S.habits
      .filter((x) => x.kind !== 'task')
      .map((x) => ({ x, st: habitStats(x, 30) }))
      .sort((a, b) => b.st.rate - a.st.rate || b.st.streak - a.st.streak || b.st.total - a.st.total || a.x.order - b.x.order);
    if (!list.length) return [sect('习惯完成率'), empty('habits', '还没有习惯', '去「习惯与任务」里新建一个习惯吧')];
    const wrap = h('div');
    for (const { x, st } of list) {
      const weekly = x.kind === 'weekly';
      const unit = weekly ? '周' : '天';
      const cat = HABIT_CATS[x.cat];
      const pct = Math.round(st.rate * 100);
      wrap.append(h('div', { class: 'card', style: { padding: '10px 12px', opacity: x.archived ? '0.65' : '1' } },
        h('div', { class: 'row', style: { gap: '8px' } },
          h('div', { class: 'center', style: { width: '32px', height: '32px', borderRadius: '10px', fontSize: '17px', background: cat.color + '33', flex: 'none' } }, x.icon),
          h('div', { class: 'grow' },
            h('div', { class: 'row', style: { gap: '5px' } },
              h('span', { class: 'bold ellipsis' }, x.name),
              x.archived ? chip('已归档', 'purple') : null,
            ),
            h('div', { class: 'small muted' }, (weekly ? '每周 ' + x.target + ' ' + x.unit : '每天 ' + x.target + ' ' + x.unit) + ' · 累计 ' + st.total + ' 次'),
          ),
          h('div', { style: { textAlign: 'right', flex: 'none' } },
            h('div', { class: 'bold', style: { fontSize: '17px', lineHeight: '1.1', fontVariantNumeric: 'tabular-nums' } }, pct + '%'),
            h('div', { class: 'small muted' }, weekly ? '近 5 周' : '近 30 天'),
          ),
        ),
        h('div', { class: 'row', style: { marginTop: '7px', gap: '8px' } },
          h('div', { class: 'grow' }, bar(st.rate, pct >= 80 ? 'green' : pct >= 50 ? 'orange' : 'blue', true)),
          st.streak > 0 ? chip('连续 ' + st.streak + ' ' + unit, 'gold', 'flame') : h('span', { class: 'chip' }, icon('flame', 14), '连续 0 ' + unit),
          h('span', { class: 'small muted nowrap', title: '历史最长连续' }, '最长 ' + st.best + ' ' + unit),
        ),
      ));
    }
    return [sect('习惯完成率', h('span', { class: 'small muted nowrap', style: { fontWeight: '400' } }, '按完成率排序 · 近 30 天')), wrap];
  }

  // ---------------------------------------------------------------- 4. 专注统计
  function focusSection(fs: FocusSummary): Child {
    const grid = h('div', null,
      h('div', { class: 'row', style: { gap: '8px' } },
        statCell(minShort(fs.todayMin), '今日专注 · ' + fs.todaySessions + ' 次'),
        statCell(minShort(fs.weekMin), '本周专注 · ' + fs.weekSessions + ' 次'),
      ),
      h('div', { class: 'row', style: { gap: '8px', marginTop: '8px' } },
        statCell(minShort(fs.totalMin), '累计专注 · ' + fs.sessions + ' 次'),
        statCell(fs.sessions > 0 ? String(Math.round(fs.avg * 10) / 10) + ' 分' : '—', '平均每次时长'),
      ),
    );
    const rows = h('div');
    for (const it of fs.byHabit) {
      rows.append(h('div', { class: 'card', style: { padding: '9px 12px' } },
        h('div', { class: 'row', style: { gap: '8px' } },
          h('div', { class: 'center', style: { width: '30px', height: '30px', borderRadius: '10px', background: it.color + '33', color: it.color, fontSize: '16px', flex: 'none' } }, it.iconChar ?? icon(it.id ? 'info' : 'focus', 17)),
          h('div', { class: 'grow' },
            h('div', { class: 'bold ellipsis' }, it.name),
            h('div', { style: { marginTop: '4px' } }, bar(it.pct, it.id ? 'orange' : 'blue', true)),
          ),
          h('div', { style: { textAlign: 'right', flex: 'none' } },
            h('div', { class: 'bold nowrap', style: { fontVariantNumeric: 'tabular-nums' } }, it.minutes + ' 分钟'),
            h('div', { class: 'small muted nowrap' }, it.sessions + ' 次 · ' + Math.round(it.pct * 100) + '%'),
          ),
        ),
      ));
    }
    return [
      sect('专注统计'),
      grid,
      fs.byHabit.length
        ? [h('div', { class: 'small muted', style: { margin: '12px 2px 6px' } }, '按关联习惯的分布'), rows]
        : h('div', { class: 'card flat', style: { marginTop: '8px', background: 'var(--cream2)', color: 'var(--ink2)', fontSize: '12px', boxShadow: 'none' } }, '完成一次专注后，这里会显示专注时间花在了哪些习惯上。关联习惯后，专注还能自动打卡。'),
      fs.abandoned > 0 ? h('div', { class: 'small muted', style: { margin: '6px 2px 0' } }, '另有 ' + fs.abandoned + ' 次中途放弃的专注，不计入以上统计。') : null,
    ];
  }

  // ---------------------------------------------------------------- 5. 岛屿建设历程
  function islandSection(): Child {
    const st = curIsland();
    const placed = st.objects.length + st.ground.length;
    const unlockedIds = ISLAND_ORDER.filter((id) => S.islands[id].unlocked);
    const regionsTotal = ISLAND_ORDER.reduce((n, id) => n + ISLANDS[id].regions, 0);
    const regionsOpen = unlockedIds.reduce((n, id) => n + Math.min(ISLANDS[id].regions, S.islands[id].expansion + 1), 0);
    const perIsland = h('div', { class: 'row wrap', style: { gap: '6px', marginTop: '10px' } });
    for (const id of ISLAND_ORDER) {
      const isl = S.islands[id];
      const def = ISLANDS[id];
      if (!isl.unlocked) { perIsland.append(chip(def.name + ' · 未解锁', '', 'lock')); continue; }
      const cnt = isl.objects.length + isl.ground.length;
      const open = Math.min(def.regions, isl.expansion + 1);
      perIsland.append(chip(def.name + (id === S.current ? '（当前）' : '') + ' · ' + cnt + ' 件 · ' + open + '/' + def.regions + ' 区', id === S.current ? 'green' : 'blue', 'world'));
    }
    const hist = S.history.slice(0, 30);
    const tl = h('div', { class: 'timeline' });
    for (const m of hist) {
      const d = new Date(m.ts);
      tl.append(h('div', { class: 'ti' },
        h('div', null, m.icon ? h('span', { style: { marginRight: '6px' } }, m.icon) : null, m.text),
        h('div', { class: 'd' }, m.date + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + (m.date === dateKey() ? ' · 今天' : '')),
      ));
    }
    return [
      sect('岛屿建设历程'),
      h('div', { class: 'row', style: { gap: '8px' } },
        statCell(placed + ' 件', '当前岛放置物品'),
        statCell(unlockedIds.length + ' / ' + ISLAND_ORDER.length, '已解锁岛屿'),
        statCell(regionsOpen + ' / ' + regionsTotal, '已开发区域'),
      ),
      perIsland,
      h('div', { class: 'small muted', style: { margin: '12px 2px 6px' } }, hist.length ? '里程碑时间线（最新在前）' : ''),
      hist.length
        ? tl
        : h('div', { class: 'card flat', style: { background: 'var(--cream2)', color: 'var(--ink2)', fontSize: '12px', boxShadow: 'none' } }, '放置物品、升级建筑、解锁新岛后，这里会记下你的建设历程。'),
      S.history.length > hist.length ? h('div', { class: 'small muted', style: { margin: '6px 2px 0' } }, '仅显示最近 ' + hist.length + ' 条，共 ' + S.history.length + ' 条里程碑') : null,
    ];
  }

  // ---------------------------------------------------------------- 6. 时光机
  function timeMachineSection(): Child {
    const today = dateKey();
    const list = snaps();
    const ri = reviewIndex();
    const rows = h('div');
    for (let i = list.length - 1; i >= 0; i--) {
      const snap = list[i];
      const idx = i;
      const active = ri === i;
      const count = snap.objects.length + snap.ground.length;
      const rel = relativeDay(snap.date, today);
      rows.append(h('div', {
        class: 'card click' + (active ? ' done' : ''),
        style: { padding: '9px 12px', ...(active ? { borderColor: 'var(--purple)', background: 'var(--purple-l)', boxShadow: '0 2px 0 #d5c6f5' } : {}) },
        title: active ? '正在回顾这一天' : '点击回顾这一天的岛屿布局',
        onclick: () => enterReview(snap, idx),
      },
        h('div', { class: 'row', style: { gap: '10px' } },
          h('div', { class: 'center', style: { width: '36px', height: '36px', borderRadius: '12px', flex: 'none', background: active ? '#fff' : 'var(--cream2)', color: '#7d5fd0' } }, icon('history', 20)),
          h('div', { class: 'grow' },
            h('div', { class: 'row wrap', style: { gap: '4px' } },
              h('span', { class: 'bold' }, snap.date),
              rel === '今天' ? chip('今天', 'green') : rel === '昨天' ? chip('昨天', 'blue') : null,
              active ? chip('回顾中', 'purple', 'eye') : null,
            ),
            h('div', { class: 'small muted', style: { marginTop: '2px' } }, '当时等级 Lv.' + snap.level + ' · ' + count + ' 件物品（地面 ' + snap.ground.length + ' · 摆件 ' + snap.objects.length + '）'),
          ),
          icon('right', 18),
        ),
      ));
    }
    return [
      sect('时光机', chip('每日一帧', 'purple', 'camera')),
      h('div', { class: 'small muted', style: { margin: '0 2px 8px' } }, '每天自动记录一帧岛屿布局。点击某一天，岛屿就会变回当时的样子；只影响画面，不会改动存档。'),
      list.length ? rows : empty('history', '还没有岛屿快照', '摆好庭院后回到这里，就能看到今天的记录'),
    ];
  }

  // ---------------------------------------------------------------- 订阅与生命周期
  const off = [
    bus.on(EV.habits, render),
    bus.on(EV.focus, render),
    bus.on(EV.focusDone, render),
    bus.on(EV.island, (what) => {
      // 切换岛屿时退出回顾，避免把旧岛的布局显示在新岛上
      if (review && what === 'switch') exitReview(false);
      render();
    }),
    bus.on(EV.save, render),
    bus.on(EV.growth, render),
  ];
  // 打开面板时：快照列表为空或最后一帧不是今天，就补一帧（当天已有则覆盖当天那一帧）
  ensureSnapshot();
  render();

  return {
    el: frame.el,
    refresh: render,
    destroy: () => {
      off.forEach((f) => f());
      // 关闭面板时若仍在回顾，自动回到现在
      if (review) exitReview(false);
    },
  };
}
