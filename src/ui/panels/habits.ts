// 习惯与任务面板：今日打卡、全部习惯、一次性任务、新建/编辑
import { h, mount, fmtDate } from '../dom';
import { icon } from '../icons';
import { btn, chip, bar, seg, empty, panelFrame, modal, field, input, textarea, pick, confirm, resChip, stat, xbtn } from '../kit';
import { S, markDirty } from '../../core/store';
import { bus, EV } from '../../core/events';
import { dateKey, weekday } from '../../core/date';
import { HABIT_CATS, DIFF_NAMES, KIND_NAMES, type Habit, type HabitCat, type HabitKind, type Difficulty } from '../../core/save';
import {
  checkIn, undoCheck, lastLogToday, isDoneOn, isDueToday, currentStreak, habitStats, dayCount, weekCount, totalCount,
  addHabit, updateHabit, deleteHabit, archiveHabit, DIFF_REWARD, DAILY_FULL_REWARDS, maxStreak,
} from '../../habits/habits';
import type { AppCtx, Panel } from './index';

const ICONS = ['⭐', '🌙', '💧', '📖', '🏃', '🥗', '🧘', '💬', '🏠', '🎸', '✍️', '🧹', '🍳', '🛌', '🚴', '🧠', '💻', '🎨', '🌱', '🐕', '🧴', '🎧', '📷', '🍎', '🎹', '🧶', '🪴', '☀️'];
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
type Tab = 'today' | 'all' | 'tasks';

const catList = Object.entries(HABIT_CATS) as Array<[HabitCat, (typeof HABIT_CATS)[HabitCat]]>;
const catColor = (c: HabitCat) => HABIT_CATS[c].color;

export function habitsPanel(ctx: AppCtx): Panel {
  let tab: Tab = 'today';
  const frame = panelFrame('习惯与任务', 'habits', () => ctx.openPanel(null), {
    foot: btn({ label: '新建习惯 / 任务', icon: 'plus', kind: 'primary', full: true, onClick: () => openEditor() }),
  });
  const tabsHost = h('div', { style: { padding: '0 16px 8px' } });
  frame.el.insertBefore(tabsHost, frame.body);

  function render() {
    mount(tabsHost, seg<Tab>([{ id: 'today', label: '今日' }, { id: 'all', label: '全部' }, { id: 'tasks', label: '任务' }], tab, (t) => { tab = t; render(); }));
    if (tab === 'today') renderToday();
    else if (tab === 'all') renderAll();
    else renderTasks();
  }

  // ---------------------------------------------------------------- 今日
  function renderToday() {
    const today = dateKey();
    const active = S.habits.filter((x) => !x.archived);
    const due = active.filter((x) => isDueToday(x, today));
    const done = due.filter((x) => isDoneOn(x, today));
    const rewarded = S.logs.filter((l) => l.date === today && (l.reward.coin ?? 0) > 0).length;
    const left = Math.max(0, DAILY_FULL_REWARDS - rewarded);
    const body = frame.body;
    mount(body,
      h('div', { class: 'row', style: { gap: '8px' } },
        stat(done.length + '/' + due.length, '今日完成'),
        stat(String(maxStreak()), '最长连续（天）'),
        stat('×' + S.shields, '护盾'),
      ),
      h('div', { class: 'small muted', style: { margin: '8px 2px 2px' } }, left > 0 ? '今日还有 ' + left + ' 次全额奖励，之后的奖励减半（防止刷量）' : '今日全额奖励已用完，接下来的打卡奖励减半'),
    );
    const groups: Array<[string, Habit[]]> = [
      ['每日习惯', due.filter((x) => x.kind === 'daily')],
      ['每周习惯', due.filter((x) => x.kind === 'weekly')],
      ['待办任务', due.filter((x) => x.kind === 'task')],
    ];
    let any = false;
    for (const [title, list] of groups) {
      if (!list.length) continue;
      any = true;
      body.append(h('div', { class: 'sect' }, title));
      const wrap = h('div', { class: 'list' });
      for (const x of list) wrap.append(habitCard(x, today));
      body.append(wrap);
    }
    if (!any) body.append(empty('habits', '今天没有待办', '新建一个习惯，或者去专注一会儿吧'));
    const notDue = active.filter((x) => !isDueToday(x, today) && x.kind !== 'task');
    if (notDue.length) {
      body.append(h('div', { class: 'sect' }, '今天不在计划内'));
      const wrap = h('div', { class: 'list' });
      for (const x of notDue) wrap.append(habitCard(x, today));
      body.append(wrap);
    }
  }

  function habitCard(x: Habit, today: string): HTMLElement {
    const done = isDoneOn(x, today);
    const due = isDueToday(x, today);
    const cat = HABIT_CATS[x.cat];
    const streak = currentStreak(x);
    const last = lastLogToday(x);
    let progressText = '';
    let progress = 0;
    if (x.kind === 'daily') { const n = dayCount(x, today); progress = Math.min(1, n / x.target); progressText = n + ' / ' + x.target + ' ' + x.unit; }
    else if (x.kind === 'weekly') { const n = weekCount(x, today); progress = Math.min(1, n / x.target); progressText = '本周 ' + n + ' / ' + x.target + ' ' + x.unit; }
    else progressText = x.due ? '截止 ' + fmtDate(x.due) + (x.due < today ? ' · 已逾期' : '') : '一次性任务';

    const doCheck = (n = 1) => {
      const r = checkIn(x, { n });
      if (!r.ok) { bus.emit(EV.toast, { text: r.reason ?? '现在不能打卡', kind: 'warn', icon: 'info' }); bus.emit(EV.sound, 'error'); return; }
      bus.emit(EV.sound, 'check');
      if (r.done && x.kind !== 'task') bus.emit(EV.toast, { text: '「' + x.name + '」完成！' + (r.streak > 1 ? ' 连续 ' + r.streak + (x.kind === 'weekly' ? ' 周' : ' 天') : ''), icon: 'check', kind: 'good' });
      if (r.milestone) bus.emit(EV.toast, { text: '达成连续 ' + r.milestone + (x.kind === 'weekly' ? ' 周' : ' 天') + ' 里程碑！', icon: 'flame', kind: 'ach' });
      if (!r.done && x.kind === 'daily' && x.target > 1) bus.emit(EV.toast, { text: '进度 ' + r.progress + ' / ' + r.target + '，完成全部目标才有全额奖励', icon: 'info' });
    };

    const checkBtn = h('button', {
      class: 'btn ' + (done ? 'primary' : due ? 'soft' : 'ghost') + ' icon-only', title: done ? '今天已完成' : due ? '打卡' : '今天不在计划内',
      style: { width: '44px', height: '44px', borderRadius: '50%' }, disabled: !due, onclick: () => doCheck(1),
    }, icon('check', 22));

    const remain = x.kind === 'daily' ? x.target - dayCount(x, today) : 0;
    return h('div', { class: 'card' + (done ? ' done' : ''), style: { padding: '10px 12px' } },
      h('div', { class: 'row', style: { gap: '10px', alignItems: 'flex-start' } },
        h('div', { class: 'center', style: { width: '44px', height: '44px', borderRadius: '14px', fontSize: '22px', background: cat.color + '33', flex: 'none' } }, x.icon),
        h('div', { class: 'grow' },
          h('div', { class: 'bold ellipsis', title: x.name }, x.name),
          h('div', { class: 'row wrap', style: { gap: '4px', marginTop: '3px' } },
            chip(cat.name, '', cat.icon),
            chip(DIFF_NAMES[x.difficulty], x.difficulty === 3 ? 'red' : x.difficulty === 2 ? 'orange' : 'green'),
            x.kind !== 'task' && streak > 0 ? chip('连续 ' + streak + (x.kind === 'weekly' ? ' 周' : ' 天'), 'gold', 'flame') : null,
            x.kind === 'weekly' && x.weekdays?.length ? chip('周' + x.weekdays.map((d) => WEEK[d]).join('、'), 'blue') : null,
            !due ? chip(x.kind === 'task' ? '已完成' : '今天不在计划内', 'purple') : null,
          ),
        ),
        h('div', { class: 'col', style: { gap: '4px', alignItems: 'center' } }, checkBtn),
      ),
      h('div', { class: 'row', style: { marginTop: '8px', gap: '8px' } },
        h('div', { class: 'grow' }, h('div', { class: 'small muted', style: { marginBottom: '3px' } }, progressText), bar(progress, done ? 'green' : 'orange', true)),
        remain > 1 && due ? btn({ label: '全部完成', size: 'sm', kind: 'primary', onClick: () => doCheck(remain) }) : null,
        last && !done ? btn({ icon: 'undo', size: 'sm', title: '撤销上一次打卡', onClick: () => { if (undoCheck(last.id)) bus.emit(EV.sound, 'undo'); } }) : null,
        last && done ? btn({ icon: 'undo', size: 'sm', title: '撤销今天的打卡', onClick: () => { if (undoCheck(last.id)) bus.emit(EV.sound, 'undo'); } }) : null,
        btn({ icon: 'edit', size: 'sm', title: '编辑', onClick: () => openEditor(x) }),
      ),
    );
  }

  // ---------------------------------------------------------------- 全部
  function renderAll() {
    const body = frame.body;
    const list = S.habits.filter((x) => x.kind !== 'task').sort((a, b) => a.order - b.order);
    if (!list.length) { mount(body, empty('habits', '还没有习惯', '点击下方按钮新建第一个习惯')); return; }
    mount(body, h('div', { class: 'list' }, ...list.map((x) => {
      const st = habitStats(x, 30);
      return h('div', { class: 'card', style: { opacity: x.archived ? '0.6' : '1' } },
        h('div', { class: 'row', style: { gap: '10px' } },
          h('div', { class: 'center', style: { width: '40px', height: '40px', borderRadius: '12px', fontSize: '20px', background: catColor(x.cat) + '33', flex: 'none' } }, x.icon),
          h('div', { class: 'grow' },
            h('div', { class: 'bold ellipsis' }, x.name, x.archived ? h('span', { class: 'chip', style: { marginLeft: '6px' } }, '已归档') : null),
            h('div', { class: 'small muted' }, KIND_NAMES[x.kind] + ' · ' + HABIT_CATS[x.cat].name + ' · ' + DIFF_NAMES[x.difficulty] + (x.kind === 'daily' ? ' · 每天 ' + x.target + ' ' + x.unit : ' · 每周 ' + x.target + ' ' + x.unit)),
          ),
          btn({ icon: 'edit', size: 'sm', title: '编辑', onClick: () => openEditor(x) }),
        ),
        h('div', { class: 'row', style: { marginTop: '8px', gap: '6px' } },
          stat(Math.round(st.rate * 100) + '%', '近 30 天完成率'),
          stat(String(st.streak), '当前连续'),
          stat(String(st.best), '最长连续'),
          stat(String(st.total), '累计次数'),
        ),
        h('div', { class: 'row', style: { marginTop: '8px', justifyContent: 'flex-end' } },
          btn({ label: x.archived ? '恢复' : '归档', size: 'sm', onClick: () => archiveHabit(x.id, !x.archived) }),
          btn({ label: '删除', size: 'sm', kind: 'danger', icon: 'trash', onClick: async () => {
            if (await confirm({ title: '删除「' + x.name + '」？', text: '打卡记录会一并删除，无法恢复。如果只是暂时不想做，建议用“归档”。', ok: '删除', danger: true, icon: 'trash' })) deleteHabit(x.id);
          } }),
        ),
      );
    })));
  }

  // ---------------------------------------------------------------- 任务
  function renderTasks() {
    const body = frame.body;
    const today = dateKey();
    const tasks = S.habits.filter((x) => x.kind === 'task');
    const open = tasks.filter((x) => !x.doneAt).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'));
    const done = tasks.filter((x) => x.doneAt).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
    if (!tasks.length) { mount(body, empty('flag', '还没有任务', '一次性任务适合“读完一本书”“整理房间”这样的待办')); return; }
    mount(body);
    if (open.length) {
      body.append(h('div', { class: 'sect' }, '待办 ' + open.length));
      body.append(h('div', { class: 'list' }, ...open.map((x) => taskCard(x, today))));
    }
    if (done.length) {
      body.append(h('div', { class: 'sect' }, '已完成 ' + done.length));
      body.append(h('div', { class: 'list' }, ...done.slice(0, 30).map((x) => taskCard(x, today))));
    }
  }

  function taskCard(x: Habit, today: string): HTMLElement {
    const done = !!x.doneAt;
    const overdue = !done && !!x.due && x.due < today;
    return h('div', { class: 'card' + (done ? ' done' : ''), style: { padding: '10px 12px', opacity: done ? '0.75' : '1' } },
      h('div', { class: 'row', style: { gap: '10px' } },
        h('div', { class: 'center', style: { width: '40px', height: '40px', borderRadius: '12px', fontSize: '20px', background: catColor(x.cat) + '33', flex: 'none' } }, x.icon),
        h('div', { class: 'grow' },
          h('div', { class: 'bold ellipsis', style: done ? { textDecoration: 'line-through' } : undefined }, x.name),
          h('div', { class: 'row wrap', style: { gap: '4px', marginTop: '3px' } },
            chip(HABIT_CATS[x.cat].name, '', HABIT_CATS[x.cat].icon),
            chip(DIFF_NAMES[x.difficulty], x.difficulty === 3 ? 'red' : x.difficulty === 2 ? 'orange' : 'green'),
            x.due ? chip(done ? '完成于 ' + fmtDate(dateKey(x.doneAt as number)) : '截止 ' + fmtDate(x.due), overdue ? 'red' : 'blue', 'calendar') : null,
          ),
        ),
        done ? null : h('button', { class: 'btn primary icon-only', style: { width: '44px', height: '44px', borderRadius: '50%' }, title: '完成任务', onclick: () => {
          const r = checkIn(x);
          if (r.ok) { bus.emit(EV.sound, 'check'); bus.emit(EV.toast, { text: '任务「' + x.name + '」完成！', icon: 'check', kind: 'good' }); }
        } }, icon('check', 22)),
        btn({ icon: 'edit', size: 'sm', title: '编辑', onClick: () => openEditor(x) }),
      ),
      x.note ? h('div', { class: 'small muted', style: { marginTop: '6px' } }, x.note) : null,
    );
  }

  // ---------------------------------------------------------------- 新建 / 编辑
  function openEditor(src?: Habit) {
    const st = {
      name: src?.name ?? '', icon: src?.icon ?? '⭐', cat: src?.cat ?? 'life' as HabitCat, kind: src?.kind ?? 'daily' as HabitKind,
      difficulty: src?.difficulty ?? 2 as Difficulty, target: src?.target ?? 1, unit: src?.unit ?? '次',
      weekdays: src?.weekdays ?? [], due: src?.due ?? '', note: src?.note ?? '',
    };
    const body = h('div', { class: 'col', style: { gap: '12px' } });
    const reward = h('div', { class: 'card flat', style: { background: 'var(--cream2)' } });
    const redraw = () => {
      const base = DIFF_REWARD[st.difficulty];
      const mat = HABIT_CATS[st.cat].mat;
      const mult = st.kind === 'task' ? 1.5 : 1;
      mount(body,
        field('名称', input({ value: st.name, placeholder: '例如：阅读 20 分钟', maxLength: 24, onInput: (v) => { st.name = v; } })),
        field('图标', pick(ICONS.map((e) => ({ id: e, label: e })), st.icon, (v) => { st.icon = v; redraw(); })),
        field('类型', pick<HabitKind>([{ id: 'daily', label: '每日习惯' }, { id: 'weekly', label: '每周习惯' }, { id: 'task', label: '一次性任务' }], st.kind, (v) => { st.kind = v; redraw(); }, true)),
        field('分类（决定获得的材料）', pick<HabitCat>(catList.map(([id, c]) => ({ id, label: c.icon + ' ' + c.name })), st.cat, (v) => { st.cat = v; redraw(); }, true)),
        field('难度（决定奖励多少）', pick<Difficulty>([{ id: 1, label: '轻松' }, { id: 2, label: '普通' }, { id: 3, label: '困难' }], st.difficulty, (v) => { st.difficulty = v; redraw(); }, true)),
        st.kind === 'task' ? field('截止日期（可选，按时完成金币 +20%）', input({ type: 'date', value: st.due, onInput: (v) => { st.due = v; } }))
          : h('div', { class: 'row', style: { gap: '10px', alignItems: 'flex-end' } },
            h('div', { style: { width: '110px' } }, field(st.kind === 'weekly' ? '每周次数' : '每日次数', input({ type: 'number', value: st.target, min: 1, max: st.kind === 'weekly' ? 7 : 99, onInput: (v) => { st.target = Math.max(1, Math.round(+v || 1)); redraw(); } }))),
            h('div', { class: 'grow' }, field('单位', input({ value: st.unit, placeholder: '次 / 杯 / 页', maxLength: 4, onInput: (v) => { st.unit = v; } }))),
          ),
        st.kind === 'weekly' ? field('限定星期（都不选 = 任意一天）', pick<number>(WEEK.map((w, i) => ({ id: i, label: '周' + w })), -1, () => { /* 占位，下面单独渲染 */ }, true)) : null,
        field('备注（可选）', textarea({ value: st.note, placeholder: '写点提醒自己的话', maxLength: 120, onInput: (v) => { st.note = v; } })),
        reward,
      );
      if (st.kind === 'weekly') {
        const holder = body.children[body.children.length - 3] as HTMLElement;
        const row = h('div', { class: 'pick text' });
        WEEK.forEach((w, i) => row.append(h('button', { type: 'button', class: st.weekdays.includes(i) ? 'on' : '', onclick: () => {
          st.weekdays = st.weekdays.includes(i) ? st.weekdays.filter((d) => d !== i) : [...st.weekdays, i].sort();
          redraw();
        } }, '周' + w)));
        holder.replaceChildren(row);
      }
      mount(reward,
        h('div', { class: 'small muted', style: { marginBottom: '4px' } }, st.kind === 'daily' ? '完成当天全部目标可获得' : st.kind === 'weekly' ? '每完成一次可获得' : '完成可获得'),
        h('div', { class: 'row wrap', style: { gap: '6px' } },
          resChip('coin', Math.round(base.coin * mult), { plus: true }),
          resChip(mat, Math.round(base.mat * mult), { plus: true }),
          h('span', { class: 'chip gold' }, '经验 +' + Math.round(base.xp * mult)),
        ),
      );
    };
    redraw();
    const save = () => {
      if (!st.name.trim()) { bus.emit(EV.toast, { text: '先给习惯起个名字吧', kind: 'warn', icon: 'info' }); return; }
      const data = { name: st.name, icon: st.icon, cat: st.cat, kind: st.kind, difficulty: st.difficulty, target: st.target, unit: st.unit || '次', weekdays: st.weekdays, due: st.due || undefined, note: st.note };
      const ok = src ? updateHabit(src.id, data) : !!addHabit(data);
      if (ok) { bus.emit(EV.sound, 'buy'); m.close(); }
    };
    const m = modal({
      title: src ? '编辑' + (src.kind === 'task' ? '任务' : '习惯') : '新建习惯 / 任务', icon: src ? 'edit' : 'plus', body, wide: true,
      footer: [
        src ? btn({ label: '删除', kind: 'danger', icon: 'trash', onClick: async () => {
          if (await confirm({ title: '删除「' + src.name + '」？', text: '打卡记录会一并删除，无法恢复。', ok: '删除', danger: true, icon: 'trash' })) { deleteHabit(src.id); m.close(); }
        } }) : h('span', { class: 'grow' }),
        btn({ label: '取消', kind: 'ghost', onClick: () => m.close() }),
        btn({ label: '保存', kind: 'primary', icon: 'check', onClick: save }),
      ],
    });
    void weekday; void markDirty; void xbtn; void totalCount;
  }

  const off = [bus.on(EV.habits, render), bus.on(EV.growth, render), bus.on(EV.save, render)];
  render();
  return { el: frame.el, refresh: render, destroy: () => off.forEach((f) => f()) };
}
