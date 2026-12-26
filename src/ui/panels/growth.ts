// 成长与成就面板：岛屿等级、今日委托、每周挑战、成就、成长足迹
import { h, mount, fmtDate, fmtAgo, fmtInt, type Child } from '../dom';
import { icon } from '../icons';
import { btn, chip, bar, seg, empty, panelFrame, sect, priceEl } from '../kit';
import { S } from '../../core/store';
import { bus, EV } from '../../core/events';
import { levelInfo } from '../../core/economy';
import { ISLANDS } from '../../world/islands';
import { SEED_NAMES } from '../../world/inventory';
import { allItems, getItem } from '../../items/catalog';
import {
  ACHS, achProgress, achDone, generateCommissions, claimCommission,
  WEEKLY_TIERS, claimWeekly, weeklyCheck,
} from '../../growth/progress';
import type { AchDef } from '../../growth/progress';
import type { Commission } from '../../core/save';
import type { AppCtx, Panel } from './index';

type AchFilter = 'all' | 'todo' | 'done';

/** 成就按主题分组（按 metric 归类） */
const GROUPS: Array<{ name: string; metrics: string[] }> = [
  { name: '打卡习惯', metrics: ['checkins', 'tasks'] },
  { name: '专注时光', metrics: ['focusSessions', 'focusMin'] },
  { name: '坚持不懈', metrics: ['streak'] },
  { name: '岛屿建设', metrics: ['level', 'islands', 'expansions', 'buildings', 'placed'] },
  { name: '动物伙伴', metrics: ['animals', 'hearts'] },
  { name: '物品收藏', metrics: ['codex'] },
];

const TIER_BG = ['#f5e8d2', '#e6edf7', '#ffeec2', '#ede4ff'];

export function growthPanel(ctx: AppCtx): Panel {
  let filter: AchFilter = 'all';
  const frame = panelFrame('成长与成就', 'growth', () => ctx.openPanel(null));

  // ---------------------------------------------------------------- 1. 岛屿等级
  function levelCard(): HTMLElement {
    const info = levelInfo();
    const next = info.level + 1;
    const nextItems = info.max ? [] : allItems().filter((d) => d.level === next);
    const nextIslands = info.max ? [] : Object.values(ISLANDS).filter((i) => i.unlock.level === next);
    const pct = info.max ? 1 : info.need > 0 ? info.cur / info.need : 0;
    const remain = Math.max(0, info.need - info.cur);

    const unlocks: Child[] = [h('span', { class: 'small muted' }, info.max ? '满级奖励' : '下一级解锁')];
    if (nextIslands.length) unlocks.push(chip('新岛屿：' + nextIslands.map((i) => i.name).join('、'), 'blue', 'world'));
    if (nextItems.length) {
      const names = nextItems.map((d) => d.name);
      unlocks.push(h('span', { title: names.join('、') },
        chip('新摆设 ×' + nextItems.length + '：' + names.slice(0, 2).join('、') + (names.length > 2 ? '…' : ''), 'green', 'build')));
    }
    if (!nextIslands.length && !nextItems.length) {
      unlocks.push(chip(info.max ? '继续享受岛上的每一天' : '继续积累经验，更多内容在路上', ''));
    }

    return h('div', {
      class: 'card',
      style: { marginTop: '8px', padding: '14px 14px 12px', background: 'linear-gradient(135deg, #fffaf0, #f1f8e7)', borderColor: '#d6e6c3', boxShadow: '0 2px 0 #c9ddb5' },
    },
      h('div', { class: 'row', style: { gap: '12px', alignItems: 'center' } },
        h('div', {
          class: 'center',
          style: { width: '58px', height: '58px', borderRadius: '50%', flex: 'none', flexDirection: 'column', gap: '0', lineHeight: '1', background: 'linear-gradient(180deg,#ffe28a,#ffc857)', boxShadow: 'inset 0 -3px 0 rgba(0,0,0,.08), 0 2px 0 #e0a83a' },
        },
          h('span', { style: { fontSize: '10px', fontWeight: '800', color: '#8a5a12', letterSpacing: '1px' } }, 'LV'),
          h('span', { style: { fontSize: '24px', fontWeight: '900', color: '#6f4508' } }, String(info.level)),
        ),
        h('div', { class: 'grow' },
          h('div', { class: 'row wrap', style: { gap: '6px', alignItems: 'center' } },
            h('span', { class: 'bold', style: { fontSize: '16px' } }, '岛屿等级 ' + info.level),
            info.max ? chip('已满级', 'gold', 'sparkle') : chip('下一级 Lv.' + next, 'green', 'upgrade'),
          ),
          h('div', { class: 'small muted', style: { marginTop: '3px' } },
            info.max ? '你已经是满级岛主啦' : '距离 Lv.' + next + ' 还需 ' + fmtInt(remain) + ' 经验'),
        ),
      ),
      h('div', { class: 'row', style: { gap: '8px', marginTop: '10px', alignItems: 'center' } },
        h('div', { class: 'grow' }, bar(pct, 'green')),
        h('span', { class: 'small muted nowrap', style: { fontVariantNumeric: 'tabular-nums' } },
          info.max ? '经验已满' : fmtInt(info.cur) + ' / ' + fmtInt(info.need) + ' 经验'),
      ),
      h('div', { class: 'row wrap', style: { gap: '6px', marginTop: '10px', alignItems: 'center' } }, ...unlocks),
    );
  }

  // ---------------------------------------------------------------- 2. 今日委托
  function commissionCard(c: Commission): HTMLElement {
    const reached = c.progress >= c.need;
    const pct = Math.min(1, c.progress / c.need);
    let action: HTMLButtonElement;
    if (c.claimed) {
      action = btn({ label: '已领取', icon: 'check', size: 'sm', kind: 'ghost', disabled: true });
    } else if (reached) {
      action = btn({ label: '领取', icon: 'gift', size: 'sm', kind: 'primary', onClick: () => {
        if (claimCommission(c.id)) {
          bus.emit(EV.sound, 'check');
          bus.emit(EV.toast, { text: '委托奖励已领取：' + c.text, icon: 'gift', kind: 'good' });
        }
      } });
      action.dataset.claim = 'commission';
      action.dataset.cid = c.id;
    } else {
      action = btn({ label: '未达成', size: 'sm', kind: 'ghost', disabled: true });
    }
    return h('div', { class: 'card' + (c.claimed ? ' done' : ''), style: { padding: '10px 12px', opacity: c.claimed ? '0.72' : '1' } },
      h('div', { class: 'row', style: { gap: '10px', alignItems: 'center' } },
        h('div', { class: 'center', style: { width: '40px', height: '40px', borderRadius: '13px', fontSize: '20px', flex: 'none', background: c.claimed ? '#fff' : 'var(--cream2)' } }, c.icon),
        h('div', { class: 'grow', style: { minWidth: '0' } },
          h('div', { class: 'row', style: { gap: '6px', alignItems: 'center' } },
            h('span', { class: 'bold ellipsis grow', title: c.text }, c.text),
            h('span', { class: 'small muted nowrap', style: { fontVariantNumeric: 'tabular-nums' } }, Math.min(c.progress, c.need) + ' / ' + c.need),
          ),
          h('div', { style: { marginTop: '5px' } }, bar(pct, c.claimed || reached ? 'green' : 'orange', true)),
          h('div', { class: 'row wrap', style: { gap: '4px', marginTop: '6px', alignItems: 'center' } },
            h('span', { class: 'small muted' }, '奖励'),
            priceEl({ ...c.reward, star: c.star }),
          ),
        ),
        action,
      ),
    );
  }

  function commissionsSection(): Child[] {
    const items = S.commissions.items;
    const claimedN = items.filter((c) => c.claimed).length;
    const out: Child[] = [
      sect('今日委托', chip('每天 0 点刷新', 'blue', 'refresh')),
    ];
    if (!items.length) {
      out.push(empty('flag', '今天的委托还没准备好', '稍后再来看看吧'));
      return out;
    }
    out.push(
      h('div', { class: 'small muted', style: { margin: '-2px 2px 8px' } }, '完成委托领取奖励，今天已领取 ' + claimedN + ' / ' + items.length + ' 份'),
      h('div', { class: 'list' }, ...items.map(commissionCard)),
    );
    return out;
  }

  // ---------------------------------------------------------------- 3. 每周挑战
  function weeklyRow(i: number, t: (typeof WEEKLY_TIERS)[number]): HTMLElement {
    const count = S.weekly.count;
    const claimed = S.weekly.claimed.includes(i);
    const reached = count >= t.need;
    let action: HTMLButtonElement;
    if (claimed) {
      action = btn({ label: '已领取', icon: 'check', size: 'sm', kind: 'ghost', disabled: true });
    } else if (reached) {
      action = btn({ label: '领取', icon: 'gift', size: 'sm', kind: 'primary', onClick: () => {
        if (claimWeekly(i)) {
          bus.emit(EV.sound, 'buy');
          bus.emit(EV.toast, { text: '打开了「' + t.name + '」', icon: 'gift', kind: 'ach' });
        }
      } });
      action.dataset.claim = 'weekly';
      action.dataset.tier = String(i);
    } else {
      action = btn({ label: '未达成', size: 'sm', kind: 'ghost', disabled: true });
    }
    const itemChips: Child[] = t.items
      ? Object.entries(t.items).map(([id, n]) => chip((SEED_NAMES[id] ?? getItem(id)?.name ?? id) + ' ×' + n, 'purple', 'leaf'))
      : [];
    return h('div', { class: 'card' + (claimed ? ' done' : ''), style: { padding: '10px 12px', opacity: claimed ? '0.72' : '1' } },
      h('div', { class: 'row', style: { gap: '10px', alignItems: 'center' } },
        h('div', { class: 'center', style: { width: '40px', height: '40px', borderRadius: '13px', flex: 'none', background: TIER_BG[i] ?? 'var(--cream2)' } }, icon('gift', 21)),
        h('div', { class: 'grow', style: { minWidth: '0' } },
          h('div', { class: 'row wrap', style: { gap: '4px', alignItems: 'center' } },
            h('span', { class: 'bold' }, t.name),
            claimed ? chip('已领取', 'green', 'check') : reached ? chip('可领取', 'gold', 'gift') : chip('还差 ' + (t.need - count) + ' 次', 'purple', 'lock'),
          ),
          h('div', { class: 'small muted', style: { marginTop: '2px' } }, '本周打卡满 ' + t.need + ' 次'),
          h('div', { class: 'row wrap', style: { gap: '4px', marginTop: '6px', alignItems: 'center' } }, priceEl(t.reward), ...itemChips),
        ),
        action,
      ),
    );
  }

  function weeklySection(): Child[] {
    const count = S.weekly.count;
    const top = WEEKLY_TIERS[WEEKLY_TIERS.length - 1].need;
    const claimedN = WEEKLY_TIERS.filter((_, i) => S.weekly.claimed.includes(i)).length;
    const all = claimedN >= WEEKLY_TIERS.length;
    return [
      sect('每周挑战', chip('已领 ' + claimedN + ' / ' + WEEKLY_TIERS.length + ' 档', all ? 'green' : '', all ? 'check' : undefined)),
      h('div', { class: 'card flat', style: { background: 'var(--cream2)', padding: '10px 12px', marginBottom: '8px' } },
        h('div', { class: 'row', style: { gap: '8px', alignItems: 'center' } },
          h('span', { class: 'bold' }, '本周已打卡 ' + count + ' 次'),
          h('span', { class: 'grow' }),
          h('span', { class: 'small muted nowrap' }, '每周一刷新'),
        ),
        h('div', { class: 'row', style: { gap: '8px', marginTop: '6px', alignItems: 'center' } },
          h('div', { class: 'grow' }, bar(count / top, 'orange')),
          h('span', { class: 'small muted nowrap', style: { fontVariantNumeric: 'tabular-nums' } }, Math.min(count, top) + ' / ' + top),
        ),
      ),
      h('div', { class: 'list' }, ...WEEKLY_TIERS.map((t, i) => weeklyRow(i, t))),
    ];
  }

  // ---------------------------------------------------------------- 4. 成就
  function achCard(a: AchDef): HTMLElement {
    const cur = achProgress(a);
    const done = achDone(a);
    const itemDef = a.item ? getItem(a.item[0]) : undefined;
    return h('div', { class: 'card' + (done ? ' done' : ''), style: { padding: '10px 12px' } },
      h('div', { class: 'row', style: { gap: '10px', alignItems: 'flex-start' } },
        h('div', {
          class: 'center',
          style: { width: '42px', height: '42px', borderRadius: '14px', fontSize: '21px', flex: 'none', background: done ? '#fff' : 'var(--cream2)', filter: done ? undefined : 'grayscale(0.35)', opacity: done ? '1' : '0.82' },
        }, a.icon),
        h('div', { class: 'grow', style: { minWidth: '0' } },
          h('div', { class: 'row', style: { gap: '6px', alignItems: 'center' } },
            h('div', { class: 'bold ellipsis grow', title: a.name }, a.name),
            done ? chip('已完成', 'green', 'check') : null,
          ),
          h('div', { class: 'small muted', style: { marginTop: '2px' } }, a.desc),
          h('div', { class: 'row', style: { gap: '8px', marginTop: '6px', alignItems: 'center' } },
            h('div', { class: 'grow' }, bar(cur / a.goal, done ? 'green' : 'orange', true)),
            h('span', { class: 'small muted nowrap', style: { fontVariantNumeric: 'tabular-nums' } }, fmtInt(cur) + ' / ' + fmtInt(a.goal)),
          ),
          h('div', { class: 'row wrap', style: { gap: '4px', marginTop: '6px', alignItems: 'center' } },
            h('span', { class: 'small muted' }, '奖励'),
            priceEl(a.reward),
            a.item ? chip((itemDef?.name ?? a.item[0]) + ' ×' + a.item[1], 'purple', 'gift') : null,
          ),
        ),
      ),
    );
  }

  function achSection(): Child[] {
    const total = ACHS.length;
    const doneN = ACHS.filter(achDone).length;
    const todoN = total - doneN;
    const match = (a: AchDef) => (filter === 'all' ? true : filter === 'done' ? achDone(a) : !achDone(a));
    const out: Child[] = [
      sect('成就', chip(doneN + ' / ' + total, doneN === total ? 'green' : 'gold', doneN === total ? 'check' : 'star')),
      h('div', { style: { margin: '0 0 4px' } },
        seg<AchFilter>([
          { id: 'all', label: '全部 ' + total },
          { id: 'todo', label: '未完成 ' + todoN },
          { id: 'done', label: '已完成 ' + doneN },
        ], filter, (f) => { filter = f; render(); }),
      ),
    ];
    const known = new Set(GROUPS.flatMap((g) => g.metrics));
    const groups = [...GROUPS, { name: '其他', metrics: [...known].filter((m) => !GROUPS.some((g) => g.metrics.includes(m))) }];
    let shown = 0;
    for (const g of groups) {
      const all = ACHS.filter((a) => g.metrics.includes(a.metric));
      if (!all.length) continue;
      const list = all.filter(match);
      if (!list.length) continue;
      shown += list.length;
      const gDone = all.filter(achDone).length;
      out.push(sect(g.name, chip(gDone + ' / ' + all.length, gDone === all.length ? 'green' : '', gDone === all.length ? 'check' : undefined)));
      out.push(h('div', { class: 'list' }, ...list.map(achCard)));
    }
    if (!shown) {
      out.push(filter === 'done'
        ? empty('target', '还没有完成的成就', '去打卡、专注或布置小岛，完成后会出现在这里')
        : empty('gift', '全部成就都已完成', '太厉害了，你就是拾光屿的传奇岛主！'));
    }
    return out;
  }

  // ---------------------------------------------------------------- 5. 成长足迹
  function historySection(): Child[] {
    const hist = [...S.history].sort((a, b) => b.ts - a.ts);
    const out: Child[] = [sect('成长足迹', chip(hist.length + ' 条', 'purple', 'history'))];
    if (!hist.length) {
      out.push(empty('history', '还没有足迹', '完成打卡、达成成就或解锁新内容后，这里会记录你的每一步'));
      return out;
    }
    out.push(h('div', { class: 'timeline', style: { paddingBottom: '4px' } }, ...hist.map((m) => {
      const rel = fmtAgo(m.ts);
      const abs = fmtDate(m.date);
      return h('div', { class: 'ti' },
        h('div', { class: 'row', style: { gap: '6px', alignItems: 'flex-start' } },
          h('span', { style: { fontSize: '16px', lineHeight: '1.35', flex: 'none' } }, m.icon),
          h('span', { class: 'grow', style: { fontSize: '13px', fontWeight: '600', lineHeight: '1.45', overflowWrap: 'anywhere' } }, m.text),
        ),
        h('div', { class: 'd' }, rel === abs ? abs : abs + ' · ' + rel),
      );
    })));
    return out;
  }

  // ---------------------------------------------------------------- 渲染（合并刷新、保留滚动位置）
  let alive = true;
  let queued = false;

  function render() {
    if (!alive) return;
    weeklyCheck();
    generateCommissions();
    const scroll = frame.body.scrollTop;
    mount(frame.body, levelCard(), commissionsSection(), weeklySection(), achSection(), historySection());
    frame.body.scrollTop = scroll;
  }

  const schedule = () => {
    if (queued || !alive) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (alive) render();
    });
  };

  const offs = [
    bus.on(EV.growth, schedule), bus.on(EV.habits, schedule), bus.on(EV.xp, schedule),
    bus.on(EV.wallet, schedule), bus.on(EV.save, schedule),
  ];
  render();
  return { el: frame.el, refresh: render, destroy: () => { alive = false; offs.forEach((f) => f()); } };
}
