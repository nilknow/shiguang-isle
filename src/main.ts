// 拾光屿 · 应用入口
import './ui/style.css';
import './items/index';
import './animals/species/index';
import { initStore, resetSave, S, storageOk } from './core/store';
import { bus, EV } from './core/events';
import { rollover } from './habits/habits';
import { resumeFocusOnLoad } from './focus/focus';
import { weeklyCheck, generateCommissions, scanAll } from './growth/progress';
import { placeItem, snapshotNow } from './world/state';
import { addInventory } from './world/inventory';
import { World } from './world/scene';
import { App } from './ui/app';
import { startAnimals } from './animals/manager';
import './game/index';
import { h } from './ui/dom';
import { showOnboarding } from './ui/onboarding';
import type { PanelId } from './ui/panels/index';
import type { RoomId } from './rooms/types';

function fatal(msg: string) {
  const ui = document.getElementById('ui');
  if (!ui) return;
  ui.append(
    h('div', { style: { position: 'fixed', inset: '0', display: 'grid', placeItems: 'center', background: '#fbf3e4', color: '#5b4636', zIndex: '99' } },
      h('div', { style: { textAlign: 'center', maxWidth: '460px', lineHeight: '1.8' } },
        h('div', { style: { fontSize: '22px', fontWeight: '700', marginBottom: '8px' } }, '拾光屿暂时无法启动'),
        h('div', null, msg),
      ),
    ),
  );
}

/** 调试用：?demo=1 摆一个示例庭院（仅测试模式下有意义） */
function demoScene() {
  const put = (item: string, x: number, z: number, r = 0) => { addInventory(item, 1); return placeItem(item, x, z, r); };
  const st = S.islands[S.current];
  st.expansion = Math.max(st.expansion, 4);
  put('house_cabin', 20, 21);
  put('tree_round', 17, 21); put('tree_pine', 25, 20); put('tree_round', 26, 23);
  put('flower_tulip', 19, 25); put('flower_daisy', 20, 25); put('flower_lavender', 21, 25);
  put('furn_bench', 23, 25); put('decor_lantern', 22, 26); put('decor_mailbox', 18, 24);
  put('nature_rock', 26, 26); put('nature_stump', 27, 25); put('hab_birdhouse', 17, 24);
  for (let i = 0; i < 4; i++) put('path_stone', 21 + i, 26 + i);
  put('bridge_wood', 21, 14);
  put('plant_cactus', 24, 26); put('plant_fern', 25, 27); put('rare_goldtree', 16, 19);
}

function boot() {
  const canvas = document.getElementById('stage') as HTMLCanvasElement;
  const q = new URLSearchParams(location.search);

  // 1. 读档 + 跨天结算
  const info = q.has('fresh') ? (resetSave(), { fresh: true, recovered: false }) : initStore();
  if (q.has('fresh')) S.tutorial.done = true; // 调试用的重置入口不弹新手引导
  rollover();
  weeklyCheck();
  generateCommissions();
  resumeFocusOnLoad();

  // 2. 世界与界面
  let world: World;
  try {
    world = new World(canvas);
  } catch (e) {
    console.error(e);
    fatal('浏览器无法创建 WebGL 画面。请开启硬件加速，或换用新版 Chrome / Edge 再试。');
    return;
  }
  world.loadIsland(S.current);
  const animals = startAnimals(world);
  const app = new App(world);
  world.start();
  scanAll();

  // 时光机数据：布局变化后稍等片刻记录一帧（每天保留一帧，当天有变化时覆盖）；切换岛屿时立即记录
  let snapTimer: ReturnType<typeof setTimeout> | null = null;
  bus.on(EV.island, (what) => {
    if (what === 'switch') { if (snapTimer) { clearTimeout(snapTimer); snapTimer = null; } snapshotNow(); return; }
    if (snapTimer) clearTimeout(snapTimer);
    snapTimer = setTimeout(() => { snapTimer = null; snapshotNow(); }, 4000);
  });
  window.addEventListener('pagehide', () => { if (snapTimer) { clearTimeout(snapTimer); snapTimer = null; snapshotNow(); } });
  snapshotNow();

  if (!S.tutorial.done || q.has('intro')) showOnboarding();

  if (q.has('demo')) demoScene();
  const panel = q.get('panel');
  if (panel) app.openPanel(panel as PanelId);
  const room = q.get('room');
  if (room) app.openRoom(room as RoomId);

  if (info.recovered) bus.emit(EV.toast, { text: '主存档读取失败，已从自动备份恢复', kind: 'warn', icon: 'info', ms: 7000 });
  if (!storageOk) bus.emit(EV.toast, { text: '当前浏览器禁止本地存储，进度将无法保存', kind: 'error', ms: 8000 });

  // 3. 页面一直开着时跨过午夜：定时检查日期
  setInterval(() => {
    if (!rollover()) return;
    weeklyCheck();
    generateCommissions();
    scanAll();
    bus.emit(EV.toast, { text: '新的一天开始了，今日委托已刷新', icon: 'sun' });
  }, 30_000);

  // 调试 / 自动化测试入口
  const dbg = { world, app, animals, S, bus, EV };
  (window as unknown as { __sg: typeof dbg; __ready: boolean }).__sg = dbg;
  setTimeout(() => { (window as unknown as { __ready: boolean }).__ready = true; }, 700);
}

boot();
