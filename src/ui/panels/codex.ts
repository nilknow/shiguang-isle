// 图鉴面板：收集进度、分类标签、搜索与筛选、收藏、物品 3D 预览
import { h, mount } from '../dom';
import { icon } from '../icons';
import { bar, empty, input, itemCard, panelFrame, ringBar, seg } from '../kit';
import { S, markDirty } from '../../core/store';
import { bus, EV } from '../../core/events';
import { allItems, getItem } from '../../items/catalog';
import { CAT_NAMES, RARITY_COLORS, RARITY_NAMES, type ItemCat, type ItemDef } from '../../items/types';
import { itemUnlocked } from '../../world/state';
import { ownedItems } from '../../growth/progress';
import { openItemView } from '../itemview';
import type { AppCtx, Panel } from './index';

type Filter = 'all' | 'owned' | 'missing' | 'fav';
const CAT_ORDER = Object.keys(CAT_NAMES) as ItemCat[];
const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: '全部' }, { id: 'owned', label: '已拥有' }, { id: 'missing', label: '未拥有' }, { id: 'fav', label: '收藏' },
];

/** 收藏星标（右上角圆形小徽章）：同时用于 itemCard 自带的 .fav 与未收藏时补的空心星标 */
const STAR_STYLE: Partial<CSSStyleDeclaration> = {
  position: 'absolute', top: '4px', right: '4px', left: 'auto', width: '24px', height: '24px', borderRadius: '50%',
  display: 'grid', placeItems: 'center', cursor: 'pointer', boxShadow: '0 1px 0 rgba(120, 90, 50, .16)',
};

export function codexPanel(ctx: AppCtx): Panel {
  const frame = panelFrame('图鉴', 'codex', () => ctx.openPanel(null), { wide: true });
  let cat: ItemCat | 'all' = 'all';
  let filter: Filter = 'all';
  let q = '';
  let owned = ownedItems();

  // ---------------------------------------------------------------- 骨架：固定的顶部控制区 + 可滚动的网格区
  const progressHost = h('div');
  const catHost = h('div', { class: 'row wrap', style: { gap: '6px', marginTop: '10px' } });
  const filterHost = h('div');
  const countEl = h('div', { class: 'small muted', style: { fontVariantNumeric: 'tabular-nums' } });
  const searchEl = input({ value: '', placeholder: '搜索名称或描述…', onInput: (v) => { q = v.trim().toLowerCase(); renderGrid(); } });
  const headHost = h('div', { style: { padding: '0 16px 10px', flex: 'none' } },
    progressHost,
    catHost,
    h('div', { class: 'row wrap', style: { gap: '8px', marginTop: '10px', alignItems: 'center' } },
      h('div', { class: 'grow', style: { minWidth: '150px' } }, searchEl),
      filterHost,
    ),
    h('div', { class: 'row', style: { marginTop: '8px', justifyContent: 'space-between', gap: '8px' } },
      countEl,
      h('span', { class: 'small muted', style: { display: 'inline-flex', alignItems: 'center', gap: '4px', flex: 'none' } }, icon('eye', 13), '点卡片看 3D 预览'),
    ),
  );
  frame.el.insertBefore(headHost, frame.body);
  frame.body.style.padding = '0 16px 16px';

  // ---------------------------------------------------------------- 排序与筛选
  const catIndex = (d: ItemDef) => { const i = CAT_ORDER.indexOf(d.cat); return i < 0 ? 99 : i; };
  const sortItems = (a: ItemDef, b: ItemDef) => catIndex(a) - catIndex(b) || b.rarity - a.rarity || a.name.localeCompare(b.name, 'zh-CN');

  function filtered(): ItemDef[] {
    const list = allItems().filter((d) => {
      if (cat !== 'all' && d.cat !== cat) return false;
      if (q && !d.name.toLowerCase().includes(q) && !d.desc.toLowerCase().includes(q)) return false;
      if (filter === 'owned') return owned.has(d.id);
      if (filter === 'missing') return !owned.has(d.id);
      if (filter === 'fav') return S.favorites.includes(d.id);
      return true;
    });
    return list.sort(sortItems);
  }

  // ---------------------------------------------------------------- 顶部收集进度
  function renderProgress() {
    const all = allItems();
    const total = all.length;
    const got = all.filter((d) => owned.has(d.id)).length;
    const pct = total ? got / total : 0;
    const rarityStats = ([1, 2, 3, 4] as const).map((r) => {
      const rs = all.filter((d) => d.rarity === r);
      const ro = rs.filter((d) => owned.has(d.id)).length;
      return h('div', {
        class: 'row', style: { gap: '5px', fontSize: '12px', fontWeight: '700', color: 'var(--ink2)', flex: 'none' },
        title: RARITY_NAMES[r] + '：已拥有 ' + ro + ' / ' + rs.length,
      },
        h('span', { style: { color: RARITY_COLORS[r], letterSpacing: '1px', fontSize: '13px' } }, '★'.repeat(r)),
        h('span', null, RARITY_NAMES[r]),
        h('span', { style: { color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' } }, ro + '/' + rs.length),
      );
    });
    mount(progressHost, h('div', { class: 'card flat', style: { padding: '10px 14px' } },
      h('div', { class: 'row', style: { gap: '14px' } },
        ringBar(pct, 58, 7, 'var(--green)', h('span', { style: { fontSize: '12px', fontWeight: '800' } }, Math.round(pct * 100) + '%')),
        h('div', { class: 'grow', style: { minWidth: '0' } },
          h('div', { class: 'row', style: { justifyContent: 'space-between', gap: '8px' } },
            h('div', { class: 'bold' }, '已拥有 ' + got + ' / ' + total + ' 件'),
            h('div', { class: 'small muted' }, '收藏率 ' + Math.round(pct * 100) + '%'),
          ),
          h('div', { style: { margin: '6px 0 8px' } }, bar(pct, 'green', true)),
          h('div', { class: 'row wrap', style: { gap: '4px 14px' } }, ...rarityStats),
        ),
      ),
    ));
  }

  // ---------------------------------------------------------------- 分类标签
  function catChip(id: ItemCat | 'all', label: string, count: string, on: boolean): HTMLElement {
    return h('button', {
      type: 'button',
      style: {
        display: 'inline-flex', alignItems: 'center', gap: '5px', height: '30px', padding: '0 11px', borderRadius: '999px',
        fontSize: '12px', fontWeight: '700', whiteSpace: 'nowrap', cursor: 'pointer',
        background: on ? 'var(--green)' : 'var(--paper)', color: on ? '#fff' : 'var(--ink2)',
        border: '2px solid ' + (on ? 'var(--green-d)' : 'var(--line)'),
        boxShadow: on ? '0 2px 0 var(--green-d)' : '0 2px 0 var(--line)',
        transition: 'background .15s, color .15s, box-shadow .15s',
      },
      onclick: () => {
        if (cat === id) return;
        cat = id;
        renderCats();
        renderGrid();
      },
    }, label, h('span', { style: { fontWeight: '800', fontVariantNumeric: 'tabular-nums', opacity: on ? '0.95' : '0.7' } }, count));
  }

  function renderCats() {
    const all = allItems();
    const chipFor = (id: ItemCat | 'all', label: string) => {
      const pool = id === 'all' ? all : all.filter((d) => d.cat === id);
      const got = pool.filter((d) => owned.has(d.id)).length;
      return catChip(id, label, got + '/' + pool.length, cat === id);
    };
    mount(catHost, chipFor('all', '全部'), ...CAT_ORDER.map((c) => chipFor(c, CAT_NAMES[c])));
  }

  // ---------------------------------------------------------------- 筛选
  function renderFilters() {
    mount(filterHost, seg<Filter>(FILTERS, filter, (f) => {
      filter = f;
      renderFilters();
      renderGrid();
    }));
  }

  // ---------------------------------------------------------------- 物品卡片
  function starStyle(star: HTMLElement, fav: boolean) {
    Object.assign(star.style, STAR_STYLE);
    star.style.color = fav ? 'var(--gold)' : 'var(--ink3)';
    star.style.background = fav ? '#fff3cf' : 'rgba(255, 253, 247, .9)';
    star.title = fav ? '取消收藏' : '加入收藏';
  }

  function cardFor(d: ItemDef): HTMLElement {
    const isOwned = owned.has(d.id);
    const ok = itemUnlocked(d);
    const fav = S.favorites.includes(d.id);
    // 未解锁：locked + noThumb 显示锁；已解锁未拥有：缩略图 + 「未拥有」角标
    const card = itemCard(d, { locked: !ok, fav: fav && ok, noThumb: !ok });
    card.style.cursor = 'pointer';
    if (ok && !isOwned) {
      card.append(h('span', {
        title: '还没有拥有，点开看看怎么获得',
        style: {
          position: 'absolute', top: '4px', right: '4px', height: '19px', padding: '0 6px', borderRadius: '10px',
          background: 'var(--orange-l)', color: 'var(--orange-d)', fontSize: '10px', fontWeight: '800',
          display: 'grid', placeItems: 'center', border: '1.5px solid #fff', boxShadow: '0 1px 0 rgba(120, 90, 50, .16)', whiteSpace: 'nowrap',
        },
      }, '未拥有'));
    }
    // 收藏星标：已收藏复用 itemCard 的 .fav，未收藏（或未解锁时）补一个空心星标，统一由事件委托处理点击
    let star = card.querySelector('.fav') as HTMLElement | null;
    if (!star) {
      star = h('span', { class: 'fav' }, icon('star', 15));
      card.append(star);
    }
    starStyle(star, fav);
    if (!isOwned) {
      // 未拥有的卡片把星标稍稍下移，避免与右上角「未拥有」角标重叠
      star.style.top = ok ? '26px' : '4px';
    }
    return card;
  }

  function renderCount(list: ItemDef[]) {
    const favTotal = S.favorites.filter((id) => !!getItem(id)).length;
    countEl.textContent = '当前 ' + list.length + ' 件 · 已拥有 ' + list.filter((d) => owned.has(d.id)).length + ' 件 · 收藏 ' + favTotal + ' 件';
  }

  function renderGrid(keepScroll = false) {
    const top = frame.body.scrollTop;
    const list = filtered();
    renderCount(list);
    if (!list.length) {
      const hint = filter === 'fav' ? '还没有收藏：点卡片右上角的星标就能收藏'
        : filter === 'missing' ? '这个范围里的物品都已经拥有了'
        : '换个关键词、分类或筛选条件试试';
      mount(frame.body, empty(filter === 'all' && cat === 'all' && !q ? 'codex' : 'search', '没有符合条件的物品', hint));
      frame.body.scrollTop = 0;
      return;
    }
    const grid = h('div', { class: 'grid-cards' }, ...list.map(cardFor));
    mount(frame.body, grid);
    frame.body.scrollTop = keepScroll ? top : 0;
  }

  // ---------------------------------------------------------------- 收藏（事件委托，不给每张卡单独绑监听）
  function toggleFav(id: string) {
    const i = S.favorites.indexOf(id);
    if (i >= 0) S.favorites.splice(i, 1); else S.favorites.push(id);
    markDirty(); // 同步触发 EV.save → refresh(true)，保留滚动位置
  }

  frame.body.addEventListener('click', (e: MouseEvent) => {
    const t = e.target as Element | null;
    const cardEl = t?.closest?.('.icard') as HTMLElement | null;
    if (!cardEl || !frame.body.contains(cardEl)) return;
    const id = cardEl.dataset.id;
    if (!id) return;
    if (t && t.closest('.fav')) { toggleFav(id); return; }
    const d = getItem(id);
    if (!d) return;
    // 功能建筑展示当前岛上的等级外观（没建过则按 1 级）
    const level = d.functional ? (S.islands[S.current].buildings[d.id] ?? 1) : 1;
    openItemView(id, { level });
  });

  // ---------------------------------------------------------------- 刷新
  function refresh(keepScroll = true) {
    owned = ownedItems();
    renderProgress();
    renderCats();
    renderFilters();
    renderGrid(keepScroll);
  }

  const off = [EV.inventory, EV.growth, EV.save, EV.testMode, EV.xp].map((ev) => bus.on(ev, () => refresh(true)));

  refresh(false);
  return { el: frame.el, refresh: () => refresh(true), destroy: () => off.forEach((f) => f()) };
}
