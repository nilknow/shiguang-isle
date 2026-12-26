// 界面组件库：按钮、卡片、进度条、表单、弹窗等。所有面板都用这些组件搭建，保证全应用视觉统一。
import { h, type Child } from './dom';
import { icon } from './icons';
import { RES_LIST, RES_NAMES } from '../core/save';
import type { Price, Res } from '../core/save';
import { S } from '../core/store';
import { itemThumb } from '../items/catalog';
import { RARITY_COLORS, RARITY_NAMES } from '../items/types';
import type { ItemDef } from '../items/types';

export type BtnKind = 'soft' | 'primary' | 'warn' | 'danger' | 'ghost';

export function btn(o: {
  label?: string; icon?: string; kind?: BtnKind; size?: 'sm' | 'lg'; onClick?: (e: MouseEvent) => void;
  disabled?: boolean; title?: string; full?: boolean; cls?: string;
}): HTMLButtonElement {
  return h('button', {
    type: 'button',
    class: 'btn ' + (o.kind ?? 'soft') + (o.size ? ' ' + o.size : '') + (o.full ? ' full' : '') + (o.icon && !o.label ? ' icon-only' : '') + (o.cls ? ' ' + o.cls : ''),
    title: o.title, disabled: o.disabled, onclick: o.onClick,
  }, o.icon ? icon(o.icon, o.size === 'lg' ? 22 : o.size === 'sm' ? 16 : 18) : null, o.label ? h('span', null, o.label) : null);
}

export const xbtn = (onClick: () => void, title = '关闭') => h('button', { class: 'xbtn', title, onclick: onClick, type: 'button' }, icon('close', 16));

/** 资源徽标：图标 + 数量 */
export function resChip(res: Res, n: number, o: { lack?: boolean; plus?: boolean } = {}): HTMLElement {
  return h('span', { class: 'res res-' + res + (o.lack ? ' lack' : ''), title: RES_NAMES[res] }, icon(res, 22), h('span', null, (o.plus && n > 0 ? '+' : '') + n.toLocaleString('zh-CN')));
}

/** 价格：资源图标 + 数量；check=true 时与钱包比对，不足的资源标红 */
export function priceEl(p: Price, o: { check?: boolean; free?: string } = {}): HTMLElement {
  const list = RES_LIST.filter((r) => (p[r] ?? 0) > 0);
  const el = h('span', { class: 'row', style: { gap: '4px', flexWrap: 'wrap' } });
  if (!list.length) { el.append(h('span', { class: 'chip green' }, o.free ?? '免费')); return el; }
  for (const r of list) el.append(resChip(r, p[r] as number, { lack: o.check && S.wallet[r] < (p[r] as number) }));
  return el;
}

/** 进度条（0~1） */
export function bar(v: number, color: 'green' | 'orange' | 'blue' | 'purple' = 'green', thin = false): HTMLElement {
  const el = h('div', { class: 'bar ' + (color === 'green' ? '' : color) + (thin ? ' thin' : '') }, h('i', { style: { width: Math.max(0, Math.min(1, v)) * 100 + '%' } }));
  return el;
}

/** 环形进度 */
export function ringBar(v: number, size: number, stroke: number, color: string, center?: Child): HTMLElement {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', String(size)); svg.setAttribute('height', String(size)); svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
  svg.innerHTML =
    '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="#f3e6cc" stroke-width="' + stroke + '"/>' +
    '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + stroke + '" stroke-linecap="round" stroke-dasharray="' + c + '" stroke-dashoffset="' + c * (1 - Math.max(0, Math.min(1, v))) + '"/>';
  return h('div', { class: 'ringbar', style: { width: size + 'px', height: size + 'px' } }, svg, h('span', { class: 'val' }, center));
}

export function chip(label: string, color = '', ico?: string): HTMLElement {
  return h('span', { class: 'chip ' + color }, ico ? icon(ico, 14) : null, label);
}

/** 分段选择器 */
export function seg<T extends string>(items: Array<{ id: T; label: string; icon?: string }>, active: T, onChange: (id: T) => void): HTMLElement {
  const el = h('div', { class: 'seg' });
  for (const it of items) {
    el.append(h('button', { type: 'button', class: it.id === active ? 'on' : '', onclick: () => { if (it.id !== active) onChange(it.id); } }, it.icon ? icon(it.icon, 15) : null, it.label));
  }
  return el;
}

export function empty(ico: string, title: string, hint?: string, action?: Node): HTMLElement {
  return h('div', { class: 'empty' }, icon(ico, 44), h('div', { class: 't' }, title), hint ? h('div', { class: 'small' }, hint) : null, action ? h('div', { style: { marginTop: '12px' } }, action) : null);
}

export function sect(title: string, extra?: Child): HTMLElement {
  return h('div', { class: 'sect' }, title, extra ?? null);
}

export function field(label: string, ...children: Child[]): HTMLElement {
  return h('div', { class: 'field' }, h('label', null, label), ...children);
}

export function input(props: { value?: string | number; placeholder?: string; type?: string; min?: number; max?: number; step?: number; maxLength?: number; onInput?: (v: string, el: HTMLInputElement) => void }): HTMLInputElement {
  const el = h('input', { class: 'input', type: props.type ?? 'text', value: props.value ?? '', placeholder: props.placeholder, min: props.min, max: props.max, step: props.step, maxlength: props.maxLength });
  if (props.onInput) el.addEventListener('input', () => props.onInput?.(el.value, el));
  return el;
}

export function textarea(props: { value?: string; placeholder?: string; maxLength?: number; onInput?: (v: string) => void }): HTMLTextAreaElement {
  const el = h('textarea', { class: 'textarea', placeholder: props.placeholder, maxlength: props.maxLength }, props.value ?? '');
  if (props.onInput) el.addEventListener('input', () => props.onInput?.(el.value));
  return el;
}

export function select(props: { value: string; options: Array<{ value: string; label: string }>; onChange?: (v: string) => void }): HTMLSelectElement {
  const el = h('select', { class: 'select' }, ...props.options.map((o) => h('option', { value: o.value }, o.label)));
  el.value = props.value;
  if (props.onChange) el.addEventListener('change', () => props.onChange?.(el.value));
  return el;
}

/** 一组互斥选项（文字或表情） */
export function pick<T extends string | number>(items: Array<{ id: T; label: string }>, active: T, onChange: (id: T) => void, text = false): HTMLElement {
  const el = h('div', { class: 'pick' + (text ? ' text' : '') });
  for (const it of items) el.append(h('button', { type: 'button', class: it.id === active ? 'on' : '', onclick: () => onChange(it.id) }, it.label));
  return el;
}

export function switchEl(on: boolean, onChange: (on: boolean) => void): HTMLButtonElement {
  const el = h('button', { type: 'button', class: 'switch' + (on ? ' on' : ''), role: 'switch', 'aria-checked': on ? 'true' : 'false' });
  el.addEventListener('click', () => {
    const next = !el.classList.contains('on');
    el.classList.toggle('on', next);
    el.setAttribute('aria-checked', next ? 'true' : 'false');
    onChange(next);
  });
  return el;
}

/** 设置行：标题 + 说明 + 右侧控件 */
export function sline(title: string, desc: string | null, control: Node): HTMLElement {
  return h('div', { class: 'sline' }, h('div', { class: 'grow' }, h('div', { class: 't' }, title), desc ? h('div', { class: 'd' }, desc) : null), control);
}

export function stars(n: number): HTMLElement {
  return h('span', { class: 'stars', style: { color: RARITY_COLORS[n] ?? '#ccc' }, title: RARITY_NAMES[n] ?? '' }, '★'.repeat(n));
}

export function itemImg(id: string): HTMLImageElement {
  const img = new Image();
  img.src = itemThumb(id);
  img.alt = '';
  img.draggable = false;
  return img;
}

/** 物品卡片（商店 / 仓库 / 图鉴通用） */
export function itemCard(def: ItemDef, o: {
  count?: number; locked?: boolean; on?: boolean; fav?: boolean; noThumb?: boolean;
  onDown?: (e: PointerEvent) => void; onClick?: (e: MouseEvent) => void;
} = {}): HTMLElement {
  const el = h('div', { class: 'icard' + (o.on ? ' on' : '') + (o.locked ? ' locked' : ''), 'data-id': def.id, title: def.name + '：' + def.desc },
    o.noThumb ? h('div', { style: { aspectRatio: '1', display: 'grid', placeItems: 'center', color: 'var(--ink3)' } }, icon('lock', 28)) : itemImg(def.id),
    h('div', { class: 'n' }, def.name),
    o.count !== undefined && o.count > 0 ? h('span', { class: 'cnt' }, '×' + o.count) : null,
    o.locked ? h('span', { class: 'lock' }, icon('lock', 15)) : o.fav ? h('span', { class: 'fav' }, icon('star', 15)) : null,
  );
  if (o.onDown) el.addEventListener('pointerdown', o.onDown);
  if (o.onClick) el.addEventListener('click', o.onClick);
  return el;
}

// ---------------------------------------------------------------- 弹窗
let host: HTMLElement | null = null;
/** 弹窗挂载点（#ui 末尾） */
export function modalHost(): HTMLElement {
  if (host && host.isConnected) return host;
  const ui = document.getElementById('ui');
  host = h('div', { class: 'modals' });
  (ui ?? document.body).appendChild(host);
  return host;
}

export interface ModalHandle { el: HTMLElement; body: HTMLElement; close: () => void }

export function modal(o: { title: string; icon?: string; body: Child; footer?: Child[]; wide?: boolean; onClose?: () => void; dismiss?: boolean }): ModalHandle {
  const body = h('div', { class: 'modal-body' }, o.body);
  const close = () => {
    if (!wrap.isConnected) return;
    wrap.remove();
    document.removeEventListener('keydown', onKey, true);
    o.onClose?.();
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const wrap = h('div', { class: 'modal-wrap', onpointerdown: (e: PointerEvent) => { if (e.target === wrap && o.dismiss !== false) close(); } },
    h('div', { class: 'modal' + (o.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'modal-head' }, h('div', { class: 'ttl' }, o.icon ? icon(o.icon, 22) : null, o.title), xbtn(close)),
      body,
      o.footer && o.footer.length ? h('div', { class: 'modal-foot' }, ...o.footer) : null,
    ));
  document.addEventListener('keydown', onKey, true);
  modalHost().appendChild(wrap);
  return { el: wrap, body, close };
}

export function confirm(o: { title: string; text: string; ok?: string; cancel?: string; danger?: boolean; icon?: string }): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v: boolean) => { if (done) return; done = true; m.close(); resolve(v); };
    const m = modal({
      title: o.title, icon: o.icon,
      body: h('div', { class: 'muted' }, o.text),
      footer: [btn({ label: o.cancel ?? '取消', kind: 'ghost', onClick: () => finish(false) }), btn({ label: o.ok ?? '确定', kind: o.danger ? 'danger' : 'primary', onClick: () => finish(true) })],
      onClose: () => { if (!done) { done = true; resolve(false); } },
    });
  });
}

/** 面板外框：标题栏 + 可滚动内容区 */
export function panelFrame(title: string, ico: string, onClose: () => void, o: { wide?: boolean; foot?: Child } = {}) {
  const body = h('div', { class: 'panel-body' });
  const el = h('aside', { class: 'panel' + (o.wide ? ' wide' : '') },
    h('div', { class: 'panel-head' }, h('div', { class: 'ttl' }, icon(ico, 22), title), xbtn(onClose)),
    body,
    o.foot ? h('div', { class: 'panel-foot' }, o.foot) : null);
  return { el, body };
}

/** 统计小块 */
export function stat(v: string, k: string): HTMLElement {
  return h('div', { class: 'stat' }, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k));
}
