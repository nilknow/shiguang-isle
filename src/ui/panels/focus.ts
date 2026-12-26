// 专注面板：配置（为什么专注 / 能获得什么）→ 进行中（幼苗实时生长）→ 结算（产生了哪些变化）
import { h, mount, fmtClock, fmtMinutes, clamp } from '../dom';
import { icon } from '../icons';
import { btn, chip, bar, seg, pick, stat, priceEl, itemImg, ringBar, panelFrame, modal, confirm, select, sect, field } from '../kit';
import { S, markDirty } from '../../core/store';
import { bus, EV } from '../../core/events';
import { dateKey } from '../../core/date';
import type { FocusMode } from '../../core/save';
import { getItem } from '../../items/catalog';
import { isDueToday, isDoneOn, getHabit } from '../../habits/habits';
import {
  startFocus, pauseFocus, resumeFocus, finishEarly, skipBreak, abandonFocus,
  focusElapsed, focusRemaining, focusProgress, phaseProgress, focusTotalSec,
  studyStage, previewFocusReward, previewFocusPlant, focusMinutesOn,
  FOCUS_DAILY_FULL_MIN, FOCUS_MAX_MIN, type FocusResult,
} from '../../focus/focus';
import type { AppCtx, Panel } from './index';

const MODE_LABEL: Record<FocusMode, string> = { pomodoro: '番茄钟', countdown: '倒计时', stopwatch: '正计时' };
const FOCUS_PRESETS = [15, 25, 45, 60];
const BREAK_PRESETS = [5, 10, 15];
const ROUND_PRESETS = [1, 2, 3, 4, 6];
const EARLY_OK = 0.8;

/** 专注幼苗：随整场专注的进度长大，放弃时枯萎 */
function sproutSvg(p: number, wilted = false): HTMLElement {
  const g = clamp(p, 0, 1);
  const y0 = 76;
  const stemH = 6 + 54 * g;
  const top = y0 - stemH;
  const l1 = clamp((g - 0.2) / 0.25, 0, 1), l2 = clamp((g - 0.5) / 0.25, 0, 1), bud = clamp((g - 0.78) / 0.2, 0, 1);
  const col = wilted ? '#b9a27a' : '#6fbf5a', dark = wilted ? '#9c8763' : '#4f9e45';
  const bend = wilted ? 12 : 2;
  const html =
    '<svg viewBox="0 0 120 120" width="112" height="112">' +
    '<ellipse cx="60" cy="108" rx="34" ry="7" fill="#eadfc6"/>' +
    '<path d="M34 78h52l-6 27a6 6 0 0 1-6 5H46a6 6 0 0 1-6-5z" fill="#d98b5f"/>' +
    '<rect x="30" y="72" width="60" height="11" rx="5" fill="#e8a077"/>' +
    '<ellipse cx="60" cy="74" rx="24" ry="4" fill="#7a5a44"/>' +
    '<path d="M60 ' + y0 + ' C ' + (60 + bend) + ' ' + (y0 - stemH * 0.5) + ', ' + (60 - bend) + ' ' + (y0 - stemH * 0.75) + ', ' + (60 + (wilted ? 14 : 0)) + ' ' + top + '" stroke="' + col + '" stroke-width="5" fill="none" stroke-linecap="round"/>' +
    (l1 > 0 ? '<g transform="translate(60 ' + (y0 - stemH * 0.45) + ') scale(' + l1 + ')"><path d="M0 0C-8-12-24-12-28-2-20 6-8 6 0 0Z" fill="' + col + '"/></g>' : '') +
    (l2 > 0 ? '<g transform="translate(60 ' + (y0 - stemH * 0.7) + ') scale(' + l2 + ')"><path d="M0 0C8-12 24-12 28-2 20 6 8 6 0 0Z" fill="' + dark + '"/></g>' : '') +
    (bud > 0 ? '<g transform="translate(' + (60 + (wilted ? 14 : 0)) + ' ' + top + ') scale(' + bud + ')"><circle r="9" fill="#f58fa8"/><circle cx="-6" cy="-5" r="6" fill="#f9b4c4"/><circle cx="6" cy="-5" r="6" fill="#f9b4c4"/><circle cx="0" cy="-10" r="6" fill="#f7c3cf"/><circle r="4" fill="#f6c544"/></g>' : '') +
    '</svg>';
  return h('div', { html });
}

function notify(text: string) {
  if (!S.settings.reminder || !('Notification' in window) || Notification.permission !== 'granted') return;
  try { new Notification('拾光屿', { body: text }); } catch { /* 浏览器不支持时忽略 */ }
}

export function focusPanel(ctx: AppCtx): Panel {
  const frame = panelFrame('专注', 'focus', () => ctx.openPanel(null));
  const body = frame.body;
  let mode: FocusMode = S.focusCfg.mode;
  let focusMin = S.focusCfg.focusMin, breakMin = S.focusCfg.breakMin, rounds = S.focusCfg.rounds;
  let linkId = '';
  let tick: (() => void) | null = null;

  const saveCfg = () => { S.focusCfg = { mode, focusMin, breakMin, rounds }; markDirty(); };
  const totalMin = () => (mode === 'stopwatch' ? 25 : mode === 'pomodoro' ? focusMin * rounds : focusMin);

  function render() {
    tick = null;
    const scroll = body.scrollTop;
    if (S.focusRun) renderRun(); else renderIdle();
    body.scrollTop = scroll;
  }

  // ---------------------------------------------------------------- 开始前
  function renderIdle() {
    const today = dateKey();
    const list = S.habits.filter((x) => !x.archived)
      .map((x) => ({ x, due: isDueToday(x, today) && !isDoneOn(x, today) }))
      .sort((a, b) => Number(b.due) - Number(a.due) || a.x.order - b.x.order);
    if (linkId && !S.habits.some((x) => x.id === linkId && !x.archived)) linkId = '';
    const reward = previewFocusReward(mode, focusMin, rounds, !!linkId);
    const xp = Math.round(Math.min(totalMin(), FOCUS_MAX_MIN) * (mode === 'pomodoro' && rounds > 1 ? 1.25 : 1));
    const st = studyStage();
    const todayMin = focusMinutesOn(today);
    const hasStudy = !!S.islands[S.current].buildings.study;
    const stepper = (v: number, set: (n: number) => void, min: number, max: number, step: number) =>
      h('div', { class: 'row', style: { gap: '6px' } },
        btn({ icon: 'minus', size: 'sm', title: '减少', onClick: () => { set(clamp(v - step, min, max)); saveCfg(); render(); } }),
        h('div', { class: 'bold', style: { minWidth: '66px', textAlign: 'center' } }, v + ' 分钟'),
        btn({ icon: 'plus', size: 'sm', title: '增加', onClick: () => { set(clamp(v + step, min, max)); saveCfg(); render(); } }),
      );
    mount(body,
      h('div', { class: 'row', style: { justifyContent: 'center', margin: '2px 0 10px' } },
        seg<FocusMode>([{ id: 'pomodoro', label: '番茄钟' }, { id: 'countdown', label: '倒计时' }, { id: 'stopwatch', label: '正计时' }], mode, (m) => { mode = m; saveCfg(); render(); })),
      mode === 'stopwatch'
        ? h('div', { class: 'card' }, h('div', { class: 'small muted' }, '不设上限，随时可以结束并结算。奖励按实际专注时长计算，单次最多计 ' + FOCUS_MAX_MIN + ' 分钟。'))
        : h('div', { class: 'card' },
          field('专注时长', pick(FOCUS_PRESETS.map((n) => ({ id: n, label: String(n) })), focusMin, (n) => { focusMin = n; saveCfg(); render(); }), stepper(focusMin, (n) => { focusMin = n; }, 5, FOCUS_MAX_MIN, 5)),
          mode === 'pomodoro' ? field('休息时长', pick(BREAK_PRESETS.map((n) => ({ id: n, label: String(n) })), breakMin, (n) => { breakMin = n; saveCfg(); render(); })) : null,
          mode === 'pomodoro' ? field('轮数', pick(ROUND_PRESETS.map((n) => ({ id: n, label: n + ' 轮' })), rounds, (n) => { rounds = n; saveCfg(); render(); }), h('div', { class: 'small muted' }, '完成全部轮数，奖励 +25%')) : null,
        ),
      field('关联习惯 / 任务',
        select({ value: linkId, options: [{ value: '', label: '不关联（自由专注）' }, ...list.map((o) => ({ value: o.x.id, label: (o.due ? '今日待办 · ' : '') + o.x.name }))], onChange: (v) => { linkId = v; render(); } }),
        h('div', { class: 'small muted' }, '关联后奖励 +20%，专注满 5 分钟会自动为它打卡'),
      ),
      sect('本次专注可以获得什么'),
      h('div', { class: 'card' },
        h('div', { class: 'row', style: { gap: '12px', alignItems: 'center' } },
          sproutSvg(0),
          h('div', { class: 'col grow', style: { gap: '6px' } },
            h('div', { class: 'bold' }, '预计收获：' + previewFocusPlant(mode, focusMin, rounds)),
            priceEl(reward),
            h('div', { class: 'row wrap', style: { gap: '4px' } },
              chip('经验 +' + xp, '', 'star'),
              linkId ? chip('关联 +20%', 'gold', 'link') : null,
              mode === 'pomodoro' && rounds > 1 ? chip('多轮 +25%', 'gold', 'flame') : null,
              chip('书房盆栽 +' + Math.min(totalMin(), FOCUS_MAX_MIN) + ' 分钟', 'green', 'leaf'),
            ),
          ),
        ),
        todayMin >= FOCUS_DAILY_FULL_MIN ? h('div', { class: 'small', style: { color: 'var(--red)', marginTop: '6px' } }, '今日专注已超过 6 小时，之后的奖励减半——去休息一下吧') : null,
      ),
      h('div', { class: 'col', style: { gap: '8px', marginTop: '12px' } },
        btn({ label: '开始专注', icon: 'play', kind: 'primary', size: 'lg', full: true, onClick: start }),
        hasStudy ? btn({ label: '进入书房，看着幼苗生长', icon: 'enter', full: true, onClick: () => ctx.openRoom('study') }) : null,
      ),
      sect('今日'),
      h('div', { class: 'row', style: { gap: '8px' } },
        stat(fmtMinutes(todayMin), '今日专注'),
        stat(String(S.focusLogs.filter((l) => l.date === today && l.result === 'done').length), '完成次数'),
        stat(st.max ? '已长成' : '第 ' + st.stage + ' 阶', '书房盆栽'),
      ),
      st.max ? null : h('div', { class: 'small muted', style: { marginTop: '6px' } }, '书房盆栽再专注 ' + fmtMinutes(st.need - st.cur) + ' 升到下一阶，每次进阶都有奖励'),
    );
  }

  function start() {
    if (!startFocus({ mode, focusMin, breakMin, rounds, linkId })) return;
    bus.emit(EV.sound, 'click');
    if (S.settings.reminder && 'Notification' in window && Notification.permission === 'default') {
      try { void Notification.requestPermission(); } catch { /* 忽略 */ }
    }
  }

  async function abandon() {
    const ok = await confirm({ title: '放弃这次专注？', text: '幼苗会枯萎，奖励只剩 30%，也不会为关联的习惯打卡。', ok: '放弃', danger: true });
    if (ok) abandonFocus();
  }

  // ---------------------------------------------------------------- 进行中
  function renderRun() {
    const r = S.focusRun;
    if (!r) { renderIdle(); return; }
    const linked = r.linkId ? getHabit(r.linkId) : undefined;
    const ringHost = h('div', { style: { display: 'grid', placeItems: 'center' } });
    const sproutHost = h('div', { style: { display: 'grid', placeItems: 'center' } });
    const phaseEl = h('div', { class: 'bold', style: { textAlign: 'center', marginTop: '2px' } });
    const growEl = h('div', { class: 'small muted' });
    const growBar = h('div');
    const earlyBtn = btn({ icon: 'check', label: '提前完成', onClick: () => { if (S.focusRun?.phase === 'break') skipBreak(); else finishEarly(); } });
    const earlyLabel = earlyBtn.querySelector('span') as HTMLSpanElement;
    const pauseBtn = btn({ icon: r.paused ? 'play' : 'pause', label: r.paused ? '继续' : '暂停', onClick: () => { if (S.focusRun?.paused) resumeFocus(); else pauseFocus(); } });
    const hasStudy = !!S.islands[S.current].buildings.study;
    const focusTotal = Math.max(1, Math.round(r.focusDur / 60));
    mount(body,
      h('div', { class: 'row', style: { justifyContent: 'center', gap: '6px', marginBottom: '6px' } },
        chip(MODE_LABEL[r.mode], 'green', 'focus'),
        r.rounds > 1 ? chip('第 ' + r.round + ' / ' + r.rounds + ' 轮') : null,
        linked ? chip(linked.name, 'gold', 'link') : null,
      ),
      ringHost,
      phaseEl,
      h('div', { class: 'card', style: { marginTop: '10px' } },
        h('div', { class: 'row', style: { gap: '12px', alignItems: 'center' } },
          sproutHost,
          h('div', { class: 'col grow', style: { gap: '6px' } },
            h('div', { class: 'bold' }, '专注幼苗正在生长'),
            growEl,
            growBar,
            linked ? h('div', { class: 'small' }, '完成后自动打卡「' + linked.name + '」') : null,
          ),
        ),
      ),
      h('div', { class: 'row', style: { gap: '8px', marginTop: '10px' } },
        pauseBtn,
        earlyBtn,
        btn({ icon: 'stop', label: '放弃', kind: 'danger', onClick: abandon }),
      ),
      hasStudy && ctx.roomId() !== 'study' ? btn({ label: '进入书房', icon: 'enter', full: true, cls: 'mt8', onClick: () => ctx.openRoom('study') }) : null,
      sect('完成后的收获'),
      h('div', { class: 'card' },
        priceEl(previewFocusReward(r.mode, focusTotal, r.rounds, !!r.linkId)),
        h('div', { class: 'small muted', style: { marginTop: '6px' } }, '坚持到底就能拿到；中途放弃只剩 30%'),
      ),
    );
    tick = () => {
      const cur = S.focusRun;
      if (!cur) return;
      const inBreak = cur.phase === 'break';
      const secs = cur.mode === 'stopwatch' && !inBreak ? focusElapsed() : focusRemaining();
      mount(ringHost, ringBar(cur.mode === 'stopwatch' && !inBreak ? Math.min(1, focusElapsed() / 1500) : phaseProgress(), 172, 14, inBreak ? '#6fb7e8' : '#6fbf5a',
        h('div', { class: 'col', style: { alignItems: 'center', gap: '2px' } },
          h('div', { style: { fontSize: '34px', fontWeight: '800', lineHeight: '1' } }, fmtClock(secs)),
          h('div', { class: 'small muted' }, cur.paused ? '已暂停' : inBreak ? '休息中' : '专注中'),
        )));
      mount(phaseEl, cur.paused ? '暂停中，幼苗在等你' : inBreak ? '休息一下，起来走走' : linked ? '为了「' + linked.name + '」，把注意力交给眼前的事' : '把注意力交给眼前的事');
      const p = focusProgress();
      mount(sproutHost, sproutSvg(p));
      const min = focusTotalSec() / 60;
      growEl.textContent = '已专注 ' + fmtMinutes(min) + ' · ' + Math.round(p * 100) + '%';
      mount(growBar, bar(p, 'green', true));
      const canEarly = inBreak || cur.mode === 'stopwatch' || (cur.phase === 'focus' && focusElapsed() >= cur.phaseDur * EARLY_OK);
      earlyBtn.disabled = !canEarly;
      earlyLabel.textContent = inBreak ? '跳过休息' : cur.mode === 'stopwatch' ? '结束并结算' : canEarly ? '提前完成' : '完成 80% 后可结算';
    };
    tick();
  }

  // ---------------------------------------------------------------- 结算
  function showResult(res: FocusResult) {
    const st = studyStage();
    const items = res.items.map((id) => getItem(id)).filter((d): d is NonNullable<typeof d> => !!d);
    const m = modal({
      title: res.complete ? '专注完成' : '幼苗枯萎了',
      icon: res.complete ? 'growth' : 'info',
      body: [
        h('div', { class: 'row', style: { justifyContent: 'center', gap: '20px', alignItems: 'center', margin: '2px 0 12px' } },
          sproutSvg(res.complete ? 1 : 0.3, res.wilted),
          h('div', { class: 'col', style: { gap: '8px' } }, stat(fmtMinutes(res.minutes), '专注时长'), stat('+' + res.xp, '经验')),
        ),
        sect('本次收获'),
        h('div', { class: 'card' },
          priceEl(res.price),
          items.length
            ? h('div', { class: 'row wrap', style: { gap: '12px', marginTop: '8px' } }, ...items.map((d) => {
              const img = itemImg(d.id);
              img.style.width = '46px'; img.style.height = '46px';
              return h('div', { class: 'row', style: { gap: '6px' } }, img, h('span', { class: 'bold' }, d.name));
            }))
            : res.complete && res.minutes < 15 ? h('div', { class: 'small muted', style: { marginTop: '6px' } }, '不足 15 分钟，没有长出植物') : null,
          res.notes.length ? h('div', { class: 'row wrap', style: { gap: '4px', marginTop: '8px' } }, ...res.notes.map((n) => chip(n, 'gold'))) : null,
        ),
        res.linkedName ? h('div', { class: 'card', style: { marginTop: '8px' } }, h('div', { class: 'row', style: { gap: '8px' } }, icon('check', 18), h('span', null, '已自动打卡「' + res.linkedName + '」' + (res.linkedDone ? '，今天的目标完成了' : '')))) : null,
        sect('书房的变化'),
        h('div', { class: 'card' },
          h('div', { class: 'row', style: { gap: '8px', alignItems: 'center' } },
            icon('leaf', 20),
            h('div', { class: 'grow' },
              h('div', { class: 'bold' }, '专注盆栽 · 第 ' + st.stage + ' 阶' + (res.stageUp ? '（长大了！）' : '')),
              bar(st.progress, 'green', true),
            ),
          ),
          h('div', { class: 'small muted', style: { marginTop: '6px' } }, st.max ? '已经长成参天大树' : '再专注 ' + fmtMinutes(st.need - st.cur) + ' 升到下一阶'),
        ),
      ],
      footer: [
        btn({ label: '去仓库看看', kind: 'ghost', onClick: () => { m.close(); ctx.openBuild(); } }),
        btn({ label: '好的', kind: 'primary', onClick: () => m.close() }),
      ],
    });
  }

  const off = [
    bus.on(EV.focus, (what) => {
      render();
      if (what === 'break') notify('这一轮专注完成了，休息一下吧');
    }),
    bus.on(EV.focusTick, () => tick?.()),
    bus.on(EV.focusDone, (p) => {
      const res = p as FocusResult;
      render();
      showResult(res);
      notify(res.complete ? '专注完成，去看看收获吧' : '专注已结束');
    }),
    bus.on(EV.habits, () => { if (!S.focusRun) render(); }),
    bus.on(EV.island, () => { if (!S.focusRun) render(); }),
  ];
  render();
  return { el: frame.el, refresh: render, destroy: () => off.forEach((f) => f()) };
}
