// 建造与装扮面板：仓库（放置 / 收回）+ 商店（购买）
import { h, mount } from '../dom';
import { icon } from '../icons';
import { btn, chip, seg, panelFrame, modal, input, itemCard, priceEl, empty, stars } from '../kit';
import { toast } from '../fx';
import { S, markDirty } from '../../core/store';
import { bus, EV } from '../../core/events';
import { allItems, getItem } from '../../items/catalog';
import { CAT_NAMES, type ItemCat, type ItemDef, type ItemSource, type Price, type Res } from '../../items/types';
import { buyItem, itemUnlocked, itemPurchasable, itemIslandOk, priceOf } from '../../world/state';
import { invCount } from '../../world/inventory';
import { levelOf, canAfford } from '../../core/economy';
import { ISLANDS } from '../../world/islands';
import type { AppCtx, Panel } from './index';

type Tab = 'store' | 'shop';
const CAT_ORDER: ItemCat[] = ['flower', 'plant', 'tree', 'path', 'building', 'water', 'furniture', 'decor', 'nature', 'habitat', 'rare'];
const SOURCE_NAMES: Record<ItemSource, string> = { shop: '商店', focus: '专注收获', greenhouse: '花房培育', expedition: '动物探险', achievement: '成就奖励', animal: '动物赠礼', event: '节日活动', codex: '图鉴奖励' };

// 物品 3D 预览弹窗由图鉴模块提供；用 glob 探测，模块缺席时退回普通详情弹窗
const ITEM_VIEW = import.meta.glob('../itemview.ts') as Record<string, (() => Promise<unknown>) | undefined>;
interface ItemViewModule { openItemView(id: string, opts?: { level?: number; extra?: HTMLElement }): { close(): void } }

function miniPrice(p: Price, lack: boolean): HTMLElement {
  const parts = (Object.keys(p) as Res[]).filter((r) => (p[r] ?? 0) > 0);
  return h('div', { class: 'row', style: { justifyContent: 'center', gap: '6px', fontSize: '12px', fontWeight: '700', color: lack ? 'var(--red)' : 'var(--ink2)', marginTop: '2px' } },
    ...parts.map((r) => h('span', { class: 'row', style: { gap: '2px' } }, icon(r, 13), String(p[r]))));
}

export function buildPanel(ctx: AppCtx): Panel {
  let tab: Tab = 'store';
  let cat: ItemCat | 'all' = 'all';
  let q = '';
  let lastPlacing: string | null = null;
  const frame = panelFrame('建造与装扮', 'build', () => ctx.openPanel(null));
  const tabsHost = h('div', { style: { padding: '0 16px 8px' } });
  const filterHost = h('div', { class: 'row', style: { gap: '8px', padding: '0 16px 10px' } });
  const gridHost = h('div', { style: { padding: '0 16px 16px' } });
  frame.el.insertBefore(tabsHost, frame.body);
  frame.body.append(filterHost, gridHost);
  frame.body.style.padding = '4px 0 0';

  const catIndex = (d: ItemDef) => CAT_ORDER.indexOf(d.cat);
  const matches = (d: ItemDef) => (cat === 'all' || d.cat === cat) && (!q || d.name.toLowerCase().includes(q) || d.desc.toLowerCase().includes(q));

  function renderAll() {
    mount(tabsHost, seg<Tab>([{ id: 'store', label: '仓库' }, { id: 'shop', label: '商店' }], tab, (t) => { tab = t; cat = 'all'; renderAll(); }));
    const pool = tab === 'store' ? allItems().filter((d) => invCount(d.id) > 0) : allItems();
    mount(filterHost,
      h('div', { class: 'grow' }, input({ value: q, placeholder: '搜索物品…', onInput: (v) => { q = v.trim().toLowerCase(); renderGrid(); } })),
      h('select', { class: 'select', style: { width: '148px' }, onchange: (e: Event) => { cat = (e.target as HTMLSelectElement).value as ItemCat | 'all'; renderGrid(); } },
        h('option', { value: 'all' }, '全部分类（' + pool.length + '）'),
        ...CAT_ORDER.map((c) => h('option', { value: c }, CAT_NAMES[c] + '（' + pool.filter((d) => d.cat === c).length + '）')),
      ),
    );
    (filterHost.querySelector('select') as HTMLSelectElement).value = cat;
    renderGrid();
  }

  function renderGrid() {
    if (tab === 'store') mount(gridHost, storeGrid()); else mount(gridHost, shopGrid());
  }

  function toggleFav(id: string) {
    const i = S.favorites.indexOf(id);
    if (i >= 0) S.favorites.splice(i, 1); else S.favorites.push(id);
    markDirty();
    renderGrid();
  }

  // ---------------------------------------------------------------- 仓库
  function storeGrid() {
    const owned = allItems().filter((d) => invCount(d.id) > 0);
    if (!owned.length) {
      return empty('store', '仓库里还没有物品', '去商店逛逛，把小岛装扮起来', btn({ label: '逛逛商店', kind: 'primary', onClick: () => { tab = 'shop'; renderAll(); } }));
    }
    const list = owned.filter(matches).sort((a, b) => Number(S.favorites.includes(b.id)) - Number(S.favorites.includes(a.id)) || catIndex(a) - catIndex(b) || b.rarity - a.rarity || a.name.localeCompare(b.name, 'zh-CN'));
    if (!list.length) return empty('search', '没有找到物品', '换个关键词或分类试试');
    return h('div', { class: 'col', style: { gap: '10px' } },
      h('div', { class: 'small muted' }, '点一下物品，再点岛屿放置；也可以直接把它拖到岛上。R 旋转，Esc 取消。'),
      h('div', { class: 'grid-cards' }, ...list.map((d) => {
        const card = itemCard(d, { count: invCount(d.id), on: ctx.placement.placing === d.id, fav: S.favorites.includes(d.id) });
        card.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          if ((e.target as Element).closest('.fav')) { toggleFav(d.id); return; }
          if (ctx.placement.startPlacing(d.id, true)) { bus.emit(EV.sound, 'click'); renderGrid(); }
        });
        return card;
      })),
    );
  }

  // ---------------------------------------------------------------- 商店
  function shopGrid() {
    const rank = (d: ItemDef) => (itemPurchasable(d) && itemIslandOk(d) ? 0 : 1) + (itemUnlocked(d) ? 0 : 2);
    const list = allItems().filter(matches).sort((a, b) => rank(a) - rank(b) || (a.level ?? 1) - (b.level ?? 1) || (priceOf(a).coin ?? 0) - (priceOf(b).coin ?? 0) || a.name.localeCompare(b.name, 'zh-CN'));
    if (!list.length) return empty('search', '没有找到物品', '换个关键词或分类试试');
    return h('div', { class: 'col', style: { gap: '10px' } },
      h('div', { class: 'small muted' }, '点物品查看详情与 3D 预览，点右下角的 + 直接购买。'),
      h('div', { class: 'grid-cards' }, ...list.map((d) => {
        const unlocked = itemUnlocked(d), canBuy = itemPurchasable(d) && itemIslandOk(d);
        const price = priceOf(d);
        const card = itemCard(d, { locked: !unlocked, fav: S.favorites.includes(d.id), count: invCount(d.id) });
        card.style.cursor = 'pointer';
        if (!unlocked) card.append(h('div', { class: 'small muted' }, (d.level ?? 1) + ' 级解锁'));
        else if (!itemPurchasable(d)) card.append(h('div', { class: 'small muted' }, SOURCE_NAMES[d.source ?? 'shop']));
        else if (!itemIslandOk(d)) card.append(h('div', { class: 'small muted' }, ISLANDS[d.island as keyof typeof ISLANDS].name + '专属'));
        else card.append(miniPrice(price, !canAfford(price)));
        if (canBuy && unlocked) {
          const quick = h('button', {
            type: 'button', class: 'xbtn', title: '购买一个', style: { position: 'absolute', right: '4px', bottom: '4px', width: '24px', height: '24px', background: 'var(--green)', color: '#fff' },
            onclick: (e: MouseEvent) => { e.stopPropagation(); buy(d, 1); },
          }, icon('plus', 14));
          card.append(quick);
        }
        card.addEventListener('click', (e) => {
          if ((e.target as Element).closest('.fav')) { toggleFav(d.id); return; }
          if ((e.target as Element).closest('button')) return;
          detail(d);
        });
        return card;
      })),
    );
  }

  function buy(def: ItemDef, n: number): boolean {
    let ok = 0, reason = '';
    for (let i = 0; i < n; i++) {
      const r = buyItem(def.id);
      if (!r.ok) { reason = r.reason ?? ''; break; }
      ok++;
    }
    if (ok) { bus.emit(EV.sound, 'buy'); toast('买到了「' + def.name + '」×' + ok, { kind: 'loot', icon: 'cart' }); }
    if (reason) { toast(reason, { kind: 'warn', icon: 'info' }); if (!ok) bus.emit(EV.sound, 'error'); }
    return ok > 0;
  }

  // ---------------------------------------------------------------- 物品详情（3D 预览 + 购买）
  function detail(def: ItemDef) {
    let handle: { close(): void } | null = null;
    const info = h('div', { class: 'col', style: { gap: '6px' } },
      h('div', { class: 'row wrap', style: { gap: '6px', alignItems: 'center' } },
        stars(def.rarity),
        chip(CAT_NAMES[def.cat]),
        chip('占地 ' + def.size[0] + '×' + def.size[1]),
        def.functional ? chip('功能建筑', 'gold', 'buildings') : null,
      ),
      h('div', null, def.desc),
      h('div', { class: 'small muted' }, '来源：' + SOURCE_NAMES[def.source ?? 'shop'] + (def.level && def.level > 1 ? ' · 需要岛屿等级 ' + def.level : '') + (def.island ? ' · ' + ISLANDS[def.island].name + '专属' : '')),
      h('div', { class: 'small' }, '仓库里现有 ' + invCount(def.id) + ' 件 · 你的岛屿等级 ' + levelOf(S.xp)),
    );
    const actions = h('div', { class: 'row wrap', style: { gap: '8px', alignItems: 'center', marginTop: '10px' } });
    const fill = () => {
      const price = priceOf(def);
      if (!itemUnlocked(def)) mount(actions, h('div', { class: 'small muted' }, '岛屿等级达到 ' + (def.level ?? 1) + ' 级后解锁'));
      else if (!itemPurchasable(def)) mount(actions, h('div', { class: 'small muted' }, '非卖品：通过「' + SOURCE_NAMES[def.source ?? 'shop'] + '」获得'));
      else if (!itemIslandOk(def)) mount(actions, h('div', { class: 'small muted' }, '这是「' + ISLANDS[def.island as keyof typeof ISLANDS].name + '」的专属物品'));
      else {
        mount(actions,
          priceEl(price, { check: true }),
          btn({ label: '购买', icon: 'cart', kind: 'primary', disabled: !canAfford(price), onClick: () => { buy(def, 1); fill(); } }),
          def.functional ? null : btn({ label: '买 5 个', disabled: !canAfford(price), onClick: () => { buy(def, 5); fill(); } }),
          btn({ label: '购买并放置', icon: 'move', disabled: !canAfford(price), onClick: () => { if (buy(def, 1)) { handle?.close(); ctx.placement.startPlacing(def.id); } } }),
        );
      }
    };
    fill();
    const fallback = () => {
      const m = modal({ title: def.name, icon: 'build', body: [info, actions], footer: [btn({ label: '关闭', kind: 'ghost', onClick: () => m.close() })] });
      handle = m;
    };
    const load = ITEM_VIEW['../itemview.ts'];
    if (!load) { fallback(); return; }
    void load()
      .then((m) => { handle = (m as ItemViewModule).openItemView(def.id, { level: 1, extra: h('div', null, info, actions) }); })
      .catch(fallback);
  }

  // ---------------------------------------------------------------- 订阅
  const off = [
    bus.on(EV.inventory, renderGrid),
    bus.on(EV.island, (what) => { if (what === 'switch') { cat = 'all'; renderAll(); } else renderGrid(); }),
    bus.on(EV.wallet, renderGrid),
    bus.on(EV.testMode, renderAll),
    bus.on(EV.xp, renderGrid),
    bus.on(EV.nav, (p) => {
      const o = p as { tab?: string; item?: string };
      const d = o?.tab === 'build' && o.item ? getItem(o.item) : undefined;
      if (!d) return;
      tab = invCount(d.id) > 0 ? 'store' : 'shop';
      cat = 'all'; q = '';
      renderAll();
      detail(d);
    }),
  ];
  // 放置状态变化时更新卡片高亮
  const poll = () => {
    const p = ctx.placement.placing;
    if (p !== lastPlacing) { lastPlacing = p; renderGrid(); }
  };
  ctx.world.onFrame.push(poll);

  renderAll();
  return {
    el: frame.el,
    refresh: renderAll,
    destroy: () => {
      off.forEach((f) => f());
      const i = ctx.world.onFrame.indexOf(poll);
      if (i >= 0) ctx.world.onFrame.splice(i, 1);
    },
  };
}
