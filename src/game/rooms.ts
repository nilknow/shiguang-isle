// 建筑管理与室内房间桥接：
// 1) 四座功能建筑（书房 / 花房 / 咖啡馆 / 观星室）的建造、升级、等级同步；
// 2) 订阅 EV.room，把存档状态推给房间钩子，并在相关事件时刷新当前房间；
// 3) 咖啡馆的客人动物模型（放在 room.seats / room.counter）与观星室望远镜转向动画。
import { S, markDirty, unlocked } from '../core/store';
import { bus, EV } from '../core/events';
import { dateKey } from '../core/date';
import { pay, refund, canAfford, levelOf } from '../core/economy';
import type { IslandId, Price } from '../items/types';
import { getItem } from '../items/catalog';
import { addInventory, removeInventory } from '../world/inventory';
import { curIsland, gridOf, placeItem, itemUnlocked, upgradeBuilding } from '../world/state';
import { ISLANDS, ISLAND_ORDER, HALF } from '../world/islands';
import { scanAll } from '../growth/progress';
import { focusProgress, studyStage } from '../focus/focus';
import { getSpecies } from '../animals/species/index';
import { AnimalModel } from '../animals/rig';
import { Animator } from '../animals/anim';
import type { Room, RoomId, StudyRoom, GreenhouseRoom, CafeRoom, ObservatoryRoom, ConstellationView } from '../rooms/types';
import * as greenhouse from './greenhouse';
import * as cafe from './cafe';
import * as observatory from './observatory';

// ================================================================ 功能建筑
export type BuildingId = RoomId;
export const BUILD_IDS: BuildingId[] = ['study', 'greenhouse', 'cafe', 'observatory'];
export const BUILDING_NAMES: Record<BuildingId, string> = { study: '书房', greenhouse: '花房', cafe: '咖啡馆', observatory: '观星室' };
/** 建造价格（需同时满足物品定义里的岛屿等级，测试模式不限） */
export const BUILD_COST: Record<BuildingId, Price> = {
  study: { coin: 300, wood: 30, stone: 30 },
  greenhouse: { coin: 500, wood: 40, stone: 40 },
  cafe: { coin: 900, wood: 60, stone: 50 },
  observatory: { coin: 1600, wood: 60, stone: 100, star: 4 },
};

/** 某座岛上的建筑等级（0 = 未建造） */
export function buildingLevel(id: BuildingId, island: IslandId = S.current): number {
  return S.islands[island].buildings[id] ?? 0;
}
/** 其他岛屿是否已经建过这座建筑 */
export function otherIslandHas(id: BuildingId): boolean {
  return ISLAND_ORDER.some((i) => i !== S.current && !!S.islands[i].buildings[id]);
}
/** 把当前岛上的建筑等级同步到花房 / 咖啡馆 / 观星室各自的存档字段（S.greenhouse.level 等） */
export function syncBuildingLevels() {
  const st = curIsland();
  if (st.buildings.greenhouse) S.greenhouse.level = st.buildings.greenhouse;
  if (st.buildings.cafe) S.cafe.level = st.buildings.cafe;
  if (st.buildings.observatory) S.observatory.level = st.buildings.observatory;
}

/** 在当前岛找一块能放下该建筑的空地（从初始空地附近向外找；先试 0°，再试旋转 90°） */
export function findBuildingSpot(id: BuildingId): { x: number; z: number; r: number } | null {
  const def = getItem(id);
  if (!def) return null;
  const st = curIsland();
  const d = ISLANDS[S.current];
  const near: [number, number] = [d.start[0] + HALF - 0.5, d.start[1] + HALF - 0.5];
  const g = gridOf();
  for (const r of [0, 1]) {
    const spot = g.findSpot(def, st.expansion, r, near);
    if (spot) return { x: spot[0], z: spot[1], r };
  }
  return null;
}

export interface BuildResult { ok: boolean; reason?: string; x?: number; z?: number; r?: number }
/** 建造：扣资源 → 自动找一块合法空地放置；放不下会完整退还资源 */
export function buildBuilding(id: BuildingId): BuildResult {
  const def = getItem(id);
  if (!def || def.functional !== id) return { ok: false, reason: '未知的建筑' };
  const st = curIsland();
  if (st.buildings[id]) return { ok: false, reason: '这座岛上已经建过' + def.name + '了' };
  if (!itemUnlocked(def)) return { ok: false, reason: '需要岛屿等级 ' + (def.level ?? 1) };
  const cost = BUILD_COST[id];
  if (!canAfford(cost)) return { ok: false, reason: '资源不足' };
  // 先找位置再扣款：找不到位置时不会动到钱包
  const spot = findBuildingSpot(id);
  if (!spot) return { ok: false, reason: '岛上没有足够的空地放置' + def.name + '，先扩建岛屿或收回一些物品吧' };
  if (!pay(cost)) return { ok: false, reason: '资源不足' };
  addInventory(id, 1);
  S.stats.bought++;
  const p = placeItem(id, spot.x, spot.z, spot.r);
  if (!p) {
    // 极少见的并发失败：退钱退货
    removeInventory(id, 1);
    S.stats.bought = Math.max(0, S.stats.bought - 1);
    refund(cost);
    return { ok: false, reason: '放置失败，已退还资源' };
  }
  syncBuildingLevels();
  scanAll();
  markDirty();
  bus.emit(EV.toast, { text: '在' + ISLANDS[S.current].name + '建成了「' + def.name + '」，点击「进入」看看吧', icon: 'buildings', kind: 'good' });
  bus.emit(EV.sound, 'buy');
  return { ok: true, x: p.x, z: p.z, r: p.r };
}

/** 升级当前岛上的功能建筑（消耗与等级门槛见 world/state.ts 的 UPGRADE_COST / UPGRADE_LEVEL） */
export function upgradeBuildingAt(id: BuildingId): { ok: boolean; reason?: string; level?: number } {
  const def = getItem(id);
  const lv = buildingLevel(id);
  if (!lv) return { ok: false, reason: '还没有建造' + (def?.name ?? '这座建筑') };
  const r = upgradeBuilding(id);
  if (!r.ok) return r;
  syncBuildingLevels();
  markDirty();
  bus.emit(EV.toast, { text: '「' + (def?.name ?? id) + '」升到 ' + (lv + 1) + ' 级', icon: 'upgrade', kind: 'good' });
  bus.emit(EV.sound, 'buy');
  return { ok: true, level: lv + 1 };
}

// ================================================================ 房间桥接
const LOOK_ANIM_SEC = 0.9;

interface GuestInst { model: AnimalModel; anim: Animator; rest: string }
interface ActiveRoom {
  id: RoomId;
  room: Room;
  origUpdate: Room['update'];
  guests: GuestInst[];
  barista: GuestInst | null;
  guestSig: string;
  cheerT: number;
  lookTarget: string | null;
  lookT: number;
}

let active: ActiveRoom | null = null;
let started = false;

export const currentRoomId = (): RoomId | null => active?.id ?? null;
export const isRoomOpen = () => !!active;

function makeGuest(species: string, pos: readonly number[], rotY: number, prefer: string): GuestInst | null {
  const def = getSpecies(species);
  if (!def) return null;
  try {
    const model = new AnimalModel(species);
    model.root.position.set(Number(pos[0]) || 0, Number(pos[1]) || 0, Number(pos[2]) || 0);
    model.root.rotation.y = rotY || 0;
    const anim = new Animator(model, def.clips);
    const rest = anim.has(prefer) ? prefer : 'idle';
    anim.sample(rest, 0, 0);
    return { model, anim, rest };
  } catch (e) {
    console.warn('[rooms] 客人模型创建失败：' + species, e);
    return null;
  }
}

function clearGuests(a: ActiveRoom) {
  for (const g of a.guests) a.room.group.remove(g.model.root);
  if (a.barista) a.room.group.remove(a.barista.model.root);
  a.guests = [];
  a.barista = null;
  a.guestSig = '';
  a.cheerT = 0;
}

function syncGuests(a: ActiveRoom) {
  const r = a.room as CafeRoom;
  const guests = cafe.todayGuests();
  const bar = cafe.counterAnimal(guests);
  const sig = dateKey() + '|' + S.current + '|' + guests.map((g) => g.id + ':' + g.species).join(',') + '|' + (bar ? bar.id + ':' + bar.species : '');
  if (sig === a.guestSig) return;
  clearGuests(a);
  a.guestSig = sig;
  const seats = r.seats ?? [];
  guests.slice(0, seats.length).forEach((g, i) => {
    const seat = seats[i];
    if (!seat) return;
    const inst = makeGuest(g.species, seat.pos, seat.rotY, 'sit');
    if (!inst) return;
    r.group.add(inst.model.root);
    a.guests.push(inst);
  });
  if (bar && r.counter) {
    const inst = makeGuest(bar.species, r.counter.pos, r.counter.rotY, 'idle');
    if (inst) { r.group.add(inst.model.root); a.barista = inst; }
  }
}

function refreshActive() {
  const a = active;
  if (!a) return;
  if (a.id === 'study') {
    const r = a.room as StudyRoom;
    const run = S.focusRun;
    const prog = run ? Math.max(0, Math.min(1, focusProgress())) : null;
    r.setFocus(prog, !!run?.paused);
    const st = studyStage();
    r.setPlant(st.stage, st.progress);
    r.setBooks(S.study.sessions);
  } else if (a.id === 'greenhouse') {
    const r = a.room as GreenhouseRoom;
    const list = greenhouse.potsInfo();
    for (let i = 0; i < greenhouse.POT_COUNT; i++) {
      const p = list[i];
      r.setPot(i, p.kind, p.frac, p.ready);
    }
    r.setCritters(greenhouse.critterCount());
  } else if (a.id === 'cafe') {
    const r = a.room as CafeRoom;
    r.setTips(S.cafe.tip);
    r.setServed(cafe.servedToday());
    syncGuests(a);
  } else if (a.id === 'observatory') {
    // 先按最新指标刷新点亮数（report 不会自己刷新星座）
    observatory.refresh();
    const r = a.room as ObservatoryRoom;
    const list: ConstellationView[] = observatory.constellations().map((c) => ({ id: c.id, name: c.name, lit: c.lit, total: c.total }));
    r.setConstellations(list);
  }
}

function frameHook(a: ActiveRoom, dt: number) {
  const d = Math.max(0, Math.min(0.1, dt));
  if (a.id === 'cafe') {
    for (const g of a.guests) g.anim.update(d);
    if (a.barista) a.barista.anim.update(d);
    if (a.cheerT > 0) {
      a.cheerT = Math.max(0, a.cheerT - d);
      if (a.cheerT === 0) for (const g of a.guests) g.anim.play(g.rest, 0.35);
    }
  } else if (a.id === 'observatory') {
    if (a.lookT < 1) {
      a.lookT = Math.min(1, a.lookT + d / LOOK_ANIM_SEC);
      (a.room as ObservatoryRoom).lookAt(a.lookTarget, a.lookT);
    }
  }
}

function onRoom(p: unknown) {
  const payload = p as { id: RoomId; room: Room; level: number } | null;
  if (!payload || !payload.room) {
    if (active) {
      clearGuests(active);
      active.room.update = active.origUpdate;
    }
    active = null;
    return;
  }
  if (active) {
    clearGuests(active);
    active.room.update = active.origUpdate;
  }
  const { id, room, level } = payload;
  syncBuildingLevels();
  const a: ActiveRoom = {
    id, room, origUpdate: room.update.bind(room),
    guests: [], barista: null, guestSig: '', cheerT: 0,
    lookTarget: null, lookT: 1,
  };
  active = a;
  room.update = (dt: number, t: number, night: number) => {
    a.origUpdate(dt, t, night);
    frameHook(a, dt);
  };
  if (id === 'cafe') (room as CafeRoom).setLevel?.(level || buildingLevel('cafe') || 1);
  refreshActive();
}

/** 让观星室的望远镜转向某个星座（id 为 null 时回正），带约 0.9 秒的转向动画 */
export function lookAtConstellation(id: string | null): boolean {
  const a = active;
  if (!a || a.id !== 'observatory') return false;
  a.lookTarget = id;
  a.lookT = 0;
  (a.room as ObservatoryRoom).lookAt(id, 0);
  return true;
}

export function startRooms() {
  if (started) return;
  started = true;
  bus.on(EV.room, onRoom);
  bus.on(observatory.LOOK_EVENT, (id) => { lookAtConstellation(typeof id === 'string' ? id : null); });
  bus.on('greenhouse:water', (i) => {
    if (active?.id === 'greenhouse' && typeof i === 'number') (active.room as GreenhouseRoom).water(i);
  });
  bus.on('cafe:brew', (p) => {
    if (!active || active.id !== 'cafe') return;
    const phase = (p as { phase?: string } | null)?.phase;
    const r = active.room as CafeRoom;
    if (phase === 'start') {
      r.brew();
    } else if (phase === 'done') {
      r.setTips(S.cafe.tip);
      r.setServed(cafe.servedToday());
      let any = false;
      for (const g of active.guests) {
        if (g.anim.has('happy')) { g.anim.play('happy', 0.2); any = true; }
      }
      if (any) active.cheerT = 1.8;
    }
  });
  const refreshEvents = [EV.focus, EV.focusTick, EV.habits, EV.growth, EV.wallet, EV.save, EV.animals, EV.island, EV.inventory];
  for (const ev of refreshEvents) bus.on(ev, () => refreshActive());
  // 切换 / 解锁岛屿后，把花房 / 咖啡馆 / 观星室的等级同步为当前岛上的建筑等级
  bus.on(EV.island, () => syncBuildingLevels());
}

void unlocked; void levelOf;
