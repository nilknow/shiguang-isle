// 极简 DOM 工具：h() 声明式创建元素 + 常用格式化
export type Child = Node | string | number | null | undefined | false | Child[];

export interface Props {
  class?: string;
  style?: string | Partial<CSSStyleDeclaration>;
  /** 仅用于可信的静态内容 */
  html?: string;
  [key: string]: unknown;
}

function append(el: Element, children: Child[]) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** 创建元素。props 里 on* 是事件监听器，style 可传字符串或对象 */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = String(v);
      else if (k === 'style') { if (typeof v === 'string') el.style.cssText = v; else Object.assign(el.style, v); }
      else if (k === 'html') el.innerHTML = String(v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
      else if (k === 'value' && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) el.value = String(v);
      else if (k === 'checked' && el instanceof HTMLInputElement) el.checked = !!v;
      else if (k === 'disabled') (el as HTMLButtonElement).disabled = !!v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  append(el, children);
  return el;
}

export function clear(el: Element) { while (el.firstChild) el.removeChild(el.firstChild); }
export function mount(el: Element, ...children: Child[]) { clear(el); append(el, children); }

// ---------------------------------------------------------------- 格式化
export const fmtInt = (n: number) => Math.round(n).toLocaleString('zh-CN');
/** 秒 → mm:ss */
export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
/** 分钟 → “1 小时 25 分” */
export function fmtMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return m + ' 分钟';
  const h = Math.floor(m / 60), r = m % 60;
  return h + ' 小时' + (r ? ' ' + r + ' 分' : '');
}
/** YYYY-MM-DD → “12月26日” */
export function fmtDate(d: string): string {
  const [, m, day] = d.split('-');
  return Number(m) + '月' + Number(day) + '日';
}
export const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];
/** 相对时间：“刚刚 / 5 分钟前 / 3 小时前 / 12月20日” */
export function fmtAgo(ts: number): string {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return '刚刚';
  if (s < 3600) return Math.floor(s / 60) + ' 分钟前';
  if (s < 86400) return Math.floor(s / 3600) + ' 小时前';
  const d = new Date(ts);
  return d.getMonth() + 1 + '月' + d.getDate() + '日';
}
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
