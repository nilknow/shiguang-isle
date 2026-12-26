// 应用外壳：顶栏（岛屿 / 等级 / 资源）、左侧导航、面板宿主、选中工具条、房间模式
import { h, mount, fmtInt } from './dom';
import { icon } from './icons';
import { btn, modal, confirm, resChip } from './kit';
import { initFx, toast } from './fx';
import { play, unlockAudio, startMusic, stopMusic } from './sound';
import { bus, EV } from '../core/events';
import { S, setTestMode } from '../core/store';
import { levelInfo } from '../core/economy';
import { dateKey } from '../core/date';
import { ISLANDS, ISLAND_ORDER } from '../world/islands';
import type { IslandId } from '../items/types';
import { getItem } from '../items/catalog';
import { setCurrentIsland, unlockIsland, expansionInfo } from '../world/state';
import { PlacementController } from '../world/placement';
import type { World } from '../world/scene';
import type { RoomId } from '../rooms/types';
import { isDueToday, isDoneOn } from '../habits/habits';
import { WEEKLY_TIERS } from '../growth/progress';
import { PANELS, type AppCtx, type Panel, type PanelId } from './panels/index';

const ROOM_NAMES: Record<RoomId, string> = { study: '书房', greenhouse: '花房', cafe: '咖啡馆', observatory: '观星室' };
const ROOM_PANEL: Record<RoomId, PanelId> = { study: 'focus', greenhouse: 'buildings', cafe: 'buildings', observatory: 'buildings' };
const TIME_MODES = ['auto', 'day', 'dusk', 'night'] as const;
const TIME_LABEL: Record<string, string> = { auto: '跟随现实时间', day: '白天', dusk: '黄昏', night: '夜晚' };
const DEFAULT_HINT = '左键拖动 平移 · 右键拖动 旋转 · 滚轮 缩放 · WASD 移动 · Q/E 转向';
const RES_NAME: Record<string, string> = { coin: '金币', wood: '木材', stone: '石材', food: '果蔬', star: '星光' };
const priceText = (p: object) => Object.entries(p).map(([r, n]) => (RES_NAME[r] ?? r) + ' ' + String(n)).join(' · ');

export class App implements AppCtx {
  readonly placement: PlacementController;
  private readonly ui: HTMLElement;
  private current: PanelId | null = null;
  private panel: Panel | null = null;
  private room: RoomId | null = null;
  private readonly walletEl = h('div', { class: 'pill wallet' });
  private readonly levelEl = h('div', { class: 'pill levelbox' });
  private readonly brandSub = h('div', { class: 'sub' });
  private readonly testEl = h('div', { class: 'pill testbadge', title: '测试模式：点击打开设置' });
  private readonly timeBtn = h('button', { class: 'xbtn', title: '切换昼夜' });
  private readonly railEl = h('nav', { class: 'rail' });
  private readonly hintEl = h('div', { class: 'hint' });
  private readonly roomBar = h('div', { class: 'tl-hint', style: { display: 'none' } });
  private readonly focusHost = h('div');
  private selbar: HTMLElement | null = null;
  private selKey = '';
  private walletVals: Record<string, number> = {};
  private playT = 0;
  private reminded = false;

  constructor(readonly world: World) {
    this.ui = document.getElementById('ui') as HTMLElement;
    this.placement = new PlacementController(world, {
      onHint: (t, bad) => this.setHint(t, bad),
      onEnter: (item) => this.openRoom(item as RoomId),
      onUpgrade: () => this.openPanel('buildings'),
    });
    this.build();
    bus.on(EV.wallet, () => this.refreshWallet());
    bus.on(EV.xp, () => this.refreshLevel());
    bus.on(EV.island, () => { this.refreshBrand(); this.refreshRail(); });
    bus.on(EV.habits, () => this.refreshRail());
    bus.on(EV.growth, () => this.refreshRail());
    bus.on(EV.testMode, () => this.refreshWallet());
    bus.on(EV.settings, () => this.refreshTime());
    bus.on(EV.sound, (name) => play(name as never));
    bus.on(EV.nav, (p) => { const o = p as { tab?: PanelId }; if (o?.tab) this.openPanel(o.tab); });
    world.onFrame.push((dt) => this.frame(dt));
    this.refreshBrand(); this.refreshLevel(); this.refreshWallet(); this.refreshRail(); this.refreshTime(); this.setHint(null);
  }

  // ---------------------------------------------------------------- 骨架
  private build() {
    const logo = h('div', { class: 'logo', html: '<svg viewBox="0 0 48 48" width="34" height="34"><ellipse cx="24" cy="33" rx="17" ry="7" fill="#8fcf63"/><ellipse cx="24" cy="31" rx="13" ry="4.5" fill="#a9e07a"/><rect x="22" y="18" width="4" height="13" rx="2" fill="#9b6b47"/><circle cx="24" cy="16" r="9" fill="#62b84a"/><circle cx="18" cy="19" r="6" fill="#7cc65a"/><circle cx="30" cy="19" r="6" fill="#6db653"/></svg>' });
    const brand = h('div', { class: 'pill brand', style: { cursor: 'pointer' }, title: '切换岛屿', onclick: () => this.openIslandMenu() }, logo, h('div', null, h('div', { class: 'name' }, '拾光屿'), this.brandSub));
    this.timeBtn.addEventListener('click', () => {
      const i = TIME_MODES.indexOf(S.settings.timeMode);
      S.settings.timeMode = TIME_MODES[(i + 1) % TIME_MODES.length];
      bus.emit(EV.settings); bus.emit(EV.toast, { text: '昼夜：' + TIME_LABEL[S.settings.timeMode], icon: S.settings.timeMode === 'night' ? 'moon' : S.settings.timeMode === 'dusk' ? 'dusk' : 'sun' });
      play('click');
    });
    this.testEl.addEventListener('click', () => this.openPanel('settings'));
    const toasts = h('div', { class: 'toasts' });
    const floaters = h('div', { class: 'floaters' });
    this.ui.append(
      h('header', { class: 'topbar' }, brand, this.levelEl, h('div', { class: 'pill row', style: { padding: '6px 8px', gap: '6px' } }, this.timeBtn, this.testEl), this.walletEl),
      this.railEl, this.roomBar, this.hintEl, this.focusHost, toasts, floaters,
    );
    initFx(toasts, floaters);
    unlockAudio();
  }

  private refreshBrand() {
    const d = ISLANDS[S.current];
    this.brandSub.textContent = d.name + ' · ' + d.tagline;
  }

  private refreshLevel() {
    const li = levelInfo();
    mount(this.levelEl,
      h('div', { class: 'lvbadge', title: '岛屿等级' }, String(li.level)),
      h('div', { class: 'info' },
        h('div', { class: 't' }, h('span', null, '岛屿等级'), h('span', null, li.max ? '已满级' : li.cur + ' / ' + li.need + ' 经验')),
        h('div', { class: 'bar orange thin' }, h('i', { style: { width: (li.max ? 1 : li.cur / li.need) * 100 + '%' } })),
      ),
    );
  }

  private refreshWallet() {
    const prev = this.walletVals;
    mount(this.walletEl);
    for (const r of ['coin', 'wood', 'stone', 'food', 'star'] as const) {
      const el = resChip(r, S.wallet[r]);
      if (prev[r] !== undefined && prev[r] !== S.wallet[r]) { el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 500); }
      prev[r] = S.wallet[r];
      this.walletEl.append(el);
    }
    mount(this.testEl, icon('flask', 16), S.testMode ? '测试模式' : '正常模式');
    this.testEl.style.display = S.testMode ? '' : 'none';
  }

  private refreshTime() {
    const m = S.settings.timeMode;
    mount(this.timeBtn, icon(m === 'night' ? 'moon' : m === 'dusk' ? 'dusk' : 'sun', 18));
    this.timeBtn.title = '昼夜：' + TIME_LABEL[m] + '（点击切换）';
    if (S.settings.music && S.settings.sound) startMusic(); else stopMusic();
    // 「动态效果」开关：关闭时给根节点加 no-motion，界面过渡与循环动画全部停住
    document.documentElement.classList.toggle('no-motion', !S.settings.motion);
  }

  private refreshRail() {
    const today = dateKey();
    const pending = S.habits.filter((x) => !x.archived && isDueToday(x, today) && !isDoneOn(x, today)).length;
    const claim = S.commissions.items.filter((c) => !c.claimed && c.progress >= c.need).length + WEEKLY_TIERS.filter((t, i) => S.weekly.count >= t.need && !S.weekly.claimed.includes(i)).length;
    const badges: Partial<Record<PanelId, number>> = { habits: pending, growth: claim };
    mount(this.railEl);
    for (const id of Object.keys(PANELS) as PanelId[]) {
      const def = PANELS[id];
      const b = badges[id] ?? 0;
      this.railEl.append(h('button', {
        type: 'button', class: this.current === id ? 'on' : '', title: def.title,
        onclick: () => { play('open'); this.openPanel(this.current === id ? null : id); },
      }, icon(def.icon, 24), h('span', null, def.title.slice(0, 2)), b > 0 ? h('span', { class: 'dot' }, String(b)) : null));
    }
  }

  // ---------------------------------------------------------------- 面板
  openPanel(id: PanelId | null) {
    if (id === this.current) return;
    this.panel?.destroy?.();
    this.panel?.el.remove();
    this.panel = null;
    this.current = null;
    if (id) {
      const p = PANELS[id].make(this);
      this.panel = p;
      this.current = id;
      this.ui.appendChild(p.el);
      this.world.setPanelShift((p.el.offsetWidth + 14) / 2);
    }
    if (!id) { this.placement.select(null); this.world.setPanelShift(0); }
    this.refreshRail();
  }
  panelId() { return this.current; }

  openBuild(item?: string) {
    this.openPanel('build');
    if (item) bus.emit(EV.nav, { tab: 'build', item });
  }

  // ---------------------------------------------------------------- 房间
  openRoom(id: RoomId) {
    if (!this.roomViewOk(id)) return;
    this.placement.cancel();
    this.placement.select(null);
    const lv = S.islands[S.current].buildings[id] ?? 1;
    this.world.openRoom(id, lv);
    this.room = id;
    mount(this.roomBar, btn({ icon: 'left', label: '返回岛屿', size: 'sm', onClick: () => this.closeRoom() }), h('span', null, ROOM_NAMES[id] + ' · ' + lv + ' 级'));
    this.roomBar.style.display = '';
    this.hintEl.style.display = 'none';
    if (this.current !== ROOM_PANEL[id]) this.openPanel(ROOM_PANEL[id]);
    play('open');
  }
  private roomViewOk(id: RoomId) {
    if (!S.islands[S.current].buildings[id]) { toast('这座岛上还没有建造' + ROOM_NAMES[id], { kind: 'warn', icon: 'info' }); return false; }
    return true;
  }
  closeRoom() {
    if (!this.room) return;
    this.world.closeRoom();
    this.room = null;
    this.roomBar.style.display = 'none';
    this.hintEl.style.display = '';
    this.setHint(null);
  }
  roomId() { return this.room; }

  // ---------------------------------------------------------------- 岛屿菜单
  private openIslandMenu() {
    const body = h('div', { class: 'col', style: { gap: '10px' } });
    const m = modal({ title: '岛屿', icon: 'world', body });
    const draw = () => {
      mount(body, ...ISLAND_ORDER.map((id: IslandId) => {
        const d = ISLANDS[id], st = S.islands[id];
        const cur = id === S.current;
        const ex = expansionInfo(id);
        return h('div', { class: 'card' + (cur ? ' done' : ''), style: { cursor: st.unlocked ? 'pointer' : 'default' }, onclick: () => { if (st.unlocked && !cur) { setCurrentIsland(id); play('open'); m.close(); } } },
          h('div', { class: 'row' },
            h('div', { class: 'grow' },
              h('div', { class: 'bold' }, d.name, cur ? h('span', { class: 'chip green', style: { marginLeft: '8px' } }, '当前') : null),
              h('div', { class: 'small muted' }, d.tagline + ' · ' + d.desc),
              h('div', { class: 'small muted', style: { marginTop: '4px' } }, st.unlocked ? '已开发 ' + (st.expansion + 1) + ' / ' + d.regions + ' 片区域 · 放置 ' + (st.objects.length + st.ground.length) + ' 件' : '解锁条件：岛屿等级 ' + d.unlock.level + ' · ' + priceText(d.unlock.price)),
            ),
            st.unlocked ? null : btn({ label: '解锁', kind: 'warn', size: 'sm', onClick: (e) => {
              e.stopPropagation();
              const r = unlockIsland(id);
              if (!r.ok) { toast(r.reason ?? '暂时无法解锁', { kind: 'warn', icon: 'lock' }); play('error'); } else { play('buy'); draw(); }
            } }),
          ),
          st.unlocked && !ex.done ? h('div', { class: 'small muted', style: { marginTop: '6px' } }, '下次扩建需要：等级 ' + ex.level + ' · ' + priceText(ex.price)) : null,
        );
      }));
    };
    draw();
  }

  // ---------------------------------------------------------------- 提示与选中工具条
  setHint(text: string | null, bad = false) {
    if (this.room) return;
    if (!text) { mount(this.hintEl, h('span', null, h('kbd', null, '左键'), '拖动平移'), h('span', null, h('kbd', null, '右键'), '旋转'), h('span', null, h('kbd', null, '滚轮'), '缩放'), h('span', null, h('kbd', null, 'WASD'), '移动')); this.hintEl.style.color = ''; return; }
    mount(this.hintEl, h('span', { class: 'bold' }, text));
    this.hintEl.style.color = bad ? 'var(--red)' : 'var(--green-d)';
  }

  private syncSelbar() {
    const info = this.placement.selectedInfo();
    if (!info || this.room || this.placement.busy) {
      if (this.selbar) { this.selbar.remove(); this.selbar = null; this.selKey = ''; }
      return;
    }
    const key = info.p.id + ':' + (info.def.functional ?? '');
    if (!this.selbar || key !== this.selKey) {
      this.selbar?.remove();
      const p = this.placement;
      this.selbar = h('div', { class: 'selbar' },
        h('span', { class: 'name' }, info.def.name),
        info.def.functional ? btn({ icon: 'enter', label: '进入', size: 'sm', kind: 'primary', onClick: () => this.openRoom(info.def.functional as RoomId) }) : null,
        info.def.functional ? btn({ icon: 'upgrade', label: '升级', size: 'sm', onClick: () => this.openPanel('buildings') }) : null,
        btn({ icon: 'move', label: '移动', size: 'sm', onClick: () => p.pickUp() }),
        btn({ icon: 'rotate', label: '旋转', size: 'sm', onClick: () => { p.rotate(1); play('rotate'); } }),
        btn({ icon: 'store', label: '收回', size: 'sm', kind: 'danger', onClick: () => p.storeSelected() }),
      );
      this.selKey = key;
      this.ui.appendChild(this.selbar);
    }
    const r = this.ui.getBoundingClientRect();
    this.selbar.style.left = Math.max(120, Math.min(r.width - 120, info.x)) + 'px';
    this.selbar.style.top = Math.max(120, info.y - 10) + 'px';
  }

  private frame(dt: number) {
    this.syncSelbar();
    // 游戏时间提醒：建造 / 装扮停留过久时提醒回到现实
    S.stats.playSeconds += dt;
    if (!this.room && (this.current === 'build' || this.placement.busy)) {
      this.playT += dt;
      const lim = S.settings.playReminderMin * 60;
      if (lim > 0 && this.playT > lim && !this.reminded) {
        this.reminded = true;
        toast('已经在岛上布置了 ' + S.settings.playReminderMin + ' 分钟啦，别忘了回到现实中的目标', { kind: 'warn', icon: 'clock', ms: 6000 });
      }
    } else if (this.playT > 0) { this.playT = 0; this.reminded = false; }
  }

  /** 顶栏“测试模式”徽标的快捷切换（设置面板里也有） */
  async toggleTestMode() {
    const on = !S.testMode;
    const ok = await confirm({
      title: on ? '开启测试模式？' : '切回正常模式？',
      text: on ? '各类资源会补满到 9999，并解除等级、岛屿、物品的解锁限制。切回正常模式时会恢复进入前的资源。' : '资源会恢复到进入测试模式之前的数量，未解锁的内容会重新锁定。',
      ok: on ? '开启' : '切回',
    });
    if (!ok) return;
    setTestMode(on);
    toast(on ? '测试模式已开启' : '已切回正常模式', { icon: 'flask' });
  }
}
void fmtInt; void getItem;
