// 原创线性图标集（24×24，圆头圆角）。描边跟随 currentColor，部分带浅色填充增加层次。
import { h } from './dom';

const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

const P: Record<string, string> = {
  // ---- 导航
  habits: '<circle cx="12" cy="12" r="9" ' + F + '/><path d="M8 12.5l2.7 2.7L16 9.5" ' + S + '/>',
  focus: '<circle cx="12" cy="13.5" r="7.5" ' + F + '/><path d="M12 9.5v4l2.5 2M9.5 3h5" ' + S + '/>',
  build: '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" ' + F + '/><rect x="13" y="3.5" width="7.5" height="7.5" rx="2" ' + S + '/><rect x="3.5" y="13" width="7.5" height="7.5" rx="2" ' + S + '/><path d="M16.75 14v6M13.75 17h6" ' + S + '/>',
  animals: '<ellipse cx="12" cy="15.5" rx="4.6" ry="3.8" ' + F + '/><circle cx="6.3" cy="10.6" r="1.7" ' + S + '/><circle cx="9.8" cy="6.9" r="1.7" ' + S + '/><circle cx="14.2" cy="6.9" r="1.7" ' + S + '/><circle cx="17.7" cy="10.6" r="1.7" ' + S + '/>',
  buildings: '<path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-3v-5.5h-7v5.5h-3A1.5 1.5 0 0 1 4 19z" ' + F + '/>',
  growth: '<path d="M7 4h10v4a5 5 0 0 1-10 0z" ' + F + '/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 13v4M8.5 20h7M9.5 17h5v3h-5z" ' + S + '/>',
  codex: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z" ' + F + '/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3M9 7.5h6M9 11h4" ' + S + '/>',
  stats: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8" ' + S + '/>',
  settings: '<circle cx="12" cy="12" r="3.2" ' + F + '/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" ' + S + '/>',
  // ---- 资源
  coin: '<circle cx="12" cy="12" r="8.5" ' + F + '/><path d="M12 7.5v9M14.5 9.8c0-1-1-1.8-2.5-1.8s-2.5.8-2.5 1.8 1 1.6 2.5 2 2.5 1 2.5 2-1 1.8-2.5 1.8-2.5-.8-2.5-1.8" ' + S + '/>',
  wood: '<path d="M4.5 9h12a4 4 0 0 1 0 8h-12a4 4 0 0 1 0-8z" ' + F + '/><ellipse cx="16.5" cy="13" rx="3" ry="4" ' + S + '/><circle cx="16.5" cy="13" r=".8" ' + S + '/><path d="M7 11.8h5M7 14.4h3.5" ' + S + '/>',
  stone: '<path d="M5 17l-1.5-5L8 6.5l6.5-1 5 4.5 1 6-4 4H8z" ' + F + '/><path d="M8 6.5l3 5 6.5-1.5M11 11.5L8.5 19" ' + S + '/>',
  food: '<path d="M12 8c-3-2-7-.5-7 4.5 0 4 3 7.5 5 7.5 1 0 1.2-.5 2-.5s1 .5 2 .5c2 0 5-3.5 5-7.5 0-5-4-6.5-7-4.5z" ' + F + '/><path d="M12 8c0-2 .8-3.5 2.5-4" ' + S + '/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.8 6.8 19.5l1-5.8L3.5 9.6l5.9-.8z" ' + F + '/>',
  // ---- 操作
  plus: '<path d="M12 5v14M5 12h14" ' + S + '/>',
  minus: '<path d="M5 12h14" ' + S + '/>',
  edit: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" ' + S + '/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10 11v5M14 11v5" ' + S + '/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" ' + S + '/>',
  close: '<path d="M6 6l12 12M18 6L6 18" ' + S + '/>',
  rotate: '<path d="M19 12a7 7 0 1 1-2.2-5.1M19 4.5V8h-3.5" ' + S + '/>',
  move: '<path d="M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5" ' + S + '/>',
  store: '<path d="M4 13l2-7h12l2 7M4 13v5a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 18v-5M4 13h4.5a3.5 3.5 0 0 0 7 0H20" ' + S + '/>',
  search: '<circle cx="11" cy="11" r="6.5" ' + S + '/><path d="M16 16l4.5 4.5" ' + S + '/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" ' + F + '/>',
  pause: '<path d="M8.5 5v14M15.5 5v14" ' + S + '/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2" ' + F + '/>',
  lock: '<rect x="5" y="11" width="14" height="9.5" rx="2" ' + F + '/><path d="M8 11V8a4 4 0 0 1 8 0v3" ' + S + '/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" ' + F + '/>',
  gift: '<rect x="4" y="9" width="16" height="4" rx="1" ' + F + '/><path d="M5.5 13v6.5h13V13M12 9v10.5M12 9c-1.5-3.5-5-3.5-5-1.5S10 9 12 9zM12 9c1.5-3.5 5-3.5 5-1.5S14 9 12 9z" ' + S + '/>',
  clock: '<circle cx="12" cy="12" r="8.5" ' + S + '/><path d="M12 7.5V12l3 2" ' + S + '/>',
  calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2" ' + S + '/><path d="M4 10h16M8 3.5v4M16 3.5v4" ' + S + '/>',
  right: '<path d="M9 6l6 6-6 6" ' + S + '/>',
  down: '<path d="M6 9l6 6 6-6" ' + S + '/>',
  left: '<path d="M19 12H5M11 6l-6 6 6 6" ' + S + '/>',
  enter: '<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M4 21h16M14.5 12.5h.01" ' + S + '/>',
  upgrade: '<path d="M12 20V5M6 11l6-6 6 6" ' + S + '/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" ' + S + '/>',
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.5-2.5h5L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5z" ' + S + '/><circle cx="12" cy="12.5" r="3.5" ' + S + '/>',
  sun: '<circle cx="12" cy="12" r="4" ' + F + '/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" ' + S + '/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" ' + F + '/>',
  dusk: '<path d="M4 17h16M7 17a5 5 0 0 1 10 0M12 6v3M5.5 9.5l2 2M18.5 9.5l-2 2M3 20.5h18" ' + S + '/>',
  flask: '<path d="M9.5 3h5M10.5 3v6L5 18.5A1.5 1.5 0 0 0 6.3 21h11.4a1.5 1.5 0 0 0 1.3-2.5L13.5 9V3M7.5 14.5h9" ' + S + '/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14" ' + S + '/>',
  upload: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14" ' + S + '/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5" ' + S + '/>',
  info: '<circle cx="12" cy="12" r="8.5" ' + S + '/><path d="M12 11v5.5M12 7.5h.01" ' + S + '/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" ' + F + '/><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" ' + S + '/>',
  leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15M5 19c2-5 5-8 9-10" ' + S + '/>',
  drop: '<path d="M12 3.5c3.5 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 2.5-6.5 6-11z" ' + F + '/>',
  chat: '<path d="M5 5.5h14A1.5 1.5 0 0 1 20.5 7v8a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 4v-4H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5z" ' + F + '/>',
  hand: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-.5V5a1.5 1.5 0 0 1 3 0v5.5m0-.5V6.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6.5 7S5 18.5 4.5 16L3 12.5a1.4 1.4 0 0 1 2.5-1.2L8 14" ' + S + '/>',
  bowl: '<path d="M4 11h16a8 8 0 0 1-16 0z" ' + F + '/><path d="M9 7c0-1 1-1.5 1-2.5M13 7c0-1 1-1.5 1-2.5M8 20h8" ' + S + '/>',
  eye: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" ' + S + '/><circle cx="12" cy="12" r="2.8" ' + F + '/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5" ' + S + '/><rect x="13" y="4" width="7" height="7" rx="1.5" ' + S + '/><rect x="4" y="13" width="7" height="7" rx="1.5" ' + S + '/><rect x="13" y="13" width="7" height="7" rx="1.5" ' + S + '/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" ' + S + '/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" ' + F + '/><path d="M10 20.5a2 2 0 0 0 4 0" ' + S + '/>',
  volume: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" ' + F + '/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" ' + S + '/>',
  mute: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" ' + F + '/><path d="M16 9.5l5 5M21 9.5l-5 5" ' + S + '/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.5-3 8-7.5 9.5-4.5-1.5-7.5-5-7.5-9.5V6z" ' + F + '/>',
  flame: '<path d="M12 21c-4 0-6.5-2.8-6.5-6 0-3.5 3-5 3.5-8.5 2.5 1 3.5 3 3.5 5 1-.5 1.5-1.5 1.5-3 2.5 2 4.5 4.5 4.5 7 0 3-2.5 5.5-6.5 5.5z" ' + F + '/>',
  target: '<circle cx="12" cy="12" r="8.5" ' + S + '/><circle cx="12" cy="12" r="4.5" ' + S + '/><circle cx="12" cy="12" r=".8" ' + S + '/>',
  compass: '<circle cx="12" cy="12" r="8.5" ' + S + '/><path d="M15.5 8.5l-2 5-5 2 2-5z" ' + F + '/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" ' + F + '/><circle cx="12" cy="10" r="2.3" ' + S + '/>',
  undo: '<path d="M8 6L3.5 10.5 8 15M4 10.5h10.5a5.5 5.5 0 0 1 0 11H11" ' + S + '/>',
  history: '<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4.5V8h3.5M12 8v4.5l3 1.5" ' + S + '/>',
  filter: '<path d="M4 5h16l-6.5 7.5V19l-3 1.5v-8z" ' + S + '/>',
  more: '<circle cx="5.5" cy="12" r="1.2" ' + F + '/><circle cx="12" cy="12" r="1.2" ' + F + '/><circle cx="18.5" cy="12" r="1.2" ' + F + '/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2" ' + S + '/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" ' + S + '/>',
  world: '<circle cx="12" cy="12" r="8.5" ' + S + '/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z" ' + S + '/>',
  seed: '<path d="M12 21v-8M12 13c-4 0-6.5-2.5-6.5-6.5 4 0 6.5 2.5 6.5 6.5zM12 13c0-3.5 2-6 6-6 0 3.5-2 6-6 6z" ' + F + '/>',
  cart: '<path d="M4 5h2.5l2 10h9.5l2-7H7.5M9.5 19.5h.01M17 19.5h.01" ' + S + '/>',
  flag: '<path d="M6 21V4M6 5h11l-2 4 2 4H6" ' + S + '/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" ' + S + '/>',
  cup: '<path d="M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z" ' + F + '/><path d="M17 9.5h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5c0 1 1 1.5 1 2.5M12 3.5c0 1 1 1.5 1 2.5" ' + S + '/>',
};

export type IconName = keyof typeof P;

/** 生成图标 SVG 元素 */
export function icon(name: string, size = 20): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('class', 'ico ico-' + name);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = P[name] ?? P.info;
  return svg;
}

/** 判断图标是否存在 */
export const hasIcon = (name: string) => name in P;
void h;
