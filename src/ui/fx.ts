// 全局反馈：提示条、奖励飘字、升级庆祝
import { h } from './dom';
import { icon } from './icons';
import { bus, EV } from '../core/events';
import { RES_LIST, RES_NAMES } from '../core/save';
import type { Price } from '../core/save';
import { allItems } from '../items/catalog';
import { btn, modal, resChip } from './kit';
import { play } from './sound';

export interface ToastOpts { icon?: string; kind?: 'info' | 'good' | 'loot' | 'ach' | 'error' | 'warn'; ms?: number }

let toastHost: HTMLElement | null = null;
let floatHost: HTMLElement | null = null;

export function toast(text: string, o: ToastOpts = {}) {
  if (!toastHost) return;
  const el = h('div', { class: 'toast ' + (o.kind ?? 'info') }, icon(o.icon ?? (o.kind === 'error' ? 'info' : o.kind === 'ach' ? 'growth' : o.kind === 'loot' ? 'gift' : 'sparkle'), 18), h('span', null, text));
  toastHost.appendChild(el);
  while (toastHost.children.length > 4) toastHost.firstElementChild?.remove();
  setTimeout(() => el.remove(), (o.ms ?? 3800) + 300);
}

/** 在某个元素上方飘出奖励 */
export function floatAt(target: Element | null, p: Price) {
  if (!floatHost) return;
  const list = RES_LIST.filter((r) => (p[r] ?? 0) > 0);
  if (!list.length) return;
  const r = target?.getBoundingClientRect();
  const x = r ? r.left + r.width / 2 : window.innerWidth / 2;
  const y = r ? r.bottom + 8 : 90;
  const el = h('div', { class: 'floater', style: { left: x + 'px', top: y + 'px', transform: 'translateX(-50%)' } },
    ...list.map((res) => resChip(res, p[res] as number, { plus: true })));
  floatHost.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}

function levelUp(level: number) {
  play('levelUp');
  const unlocked = allItems().filter((d) => d.level === level && (!d.source || d.source === 'shop') && d.cat !== 'path');
  const conf = h('div', { class: 'confetti' });
  const colors = ['#f6c544', '#6fbf5a', '#6fb7e8', '#f58fa8', '#a98be8', '#f2a23c'];
  for (let i = 0; i < 46; i++) {
    conf.append(h('i', { style: { left: Math.random() * 100 + '%', background: colors[i % colors.length], animationDelay: Math.random() * 0.6 + 's', animationDuration: 1.2 + Math.random() * 0.9 + 's' } }));
  }
  const m = modal({
    title: '岛屿升级', icon: 'upgrade',
    body: [
      conf,
      h('div', { class: 'levelup' }, h('div', { class: 'burst' }, '🎉'), h('div', { class: 'big' }, 'Lv.' + level), h('div', { class: 'muted' }, '你的努力让小岛又长大了一点')),
      unlocked.length ? h('div', null,
        h('div', { class: 'sect' }, '新解锁的物品'),
        h('div', { class: 'row wrap', style: { gap: '6px' } }, ...unlocked.slice(0, 12).map((d) => h('span', { class: 'chip gold' }, d.name))),
      ) : null,
    ],
    footer: [btn({ label: '太棒了', kind: 'primary', onClick: () => m.close() })],
  });
}

/** 初始化全局反馈（需要在界面骨架建好后调用一次） */
export function initFx(toasts: HTMLElement, floaters: HTMLElement) {
  toastHost = toasts;
  floatHost = floaters;
  bus.on(EV.toast, (p) => { const o = p as { text?: string } & ToastOpts; if (o?.text) toast(o.text, o); });
  bus.on(EV.reward, (p) => {
    const o = p as Price & { reason?: string };
    floatAt(document.querySelector('.wallet'), o);
    if ((o.coin ?? 0) > 0) play('coin');
  });
  bus.on(EV.levelUp, (p) => levelUp((p as { level: number }).level));
}
