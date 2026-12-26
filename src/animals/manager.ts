// 小动物系统：入住规则、自主行为状态机、互动与亲密度、名字牌与气泡、探险联动
import * as THREE from 'three';
import { S, markDirty } from '../core/store';
import { bus, EV } from '../core/events';
import { uid, type AnimalState, type Placement, type Price } from '../core/save';
import { dateKey } from '../core/date';
import { bump, report, metAnimals, totalHearts } from '../growth/progress';
import { grantLoot, SEED_NAMES } from '../world/inventory';
import { pay } from '../core/economy';
import { getItem, allItems } from '../items/catalog';
import type { IslandId, ItemDef } from '../items/types';
import { ISLANDS, ISLAND_ORDER, HALF } from '../world/islands';
import { Grid } from '../world/grid';
import { addMilestone } from '../world/state';
import type { World } from '../world/scene';
import { SPECIES, getSpecies } from './species/index';
import { AnimalModel } from './rig';
import { Animator } from './anim';
import type { SpeciesDef } from './types';
import { h, mount } from '../ui/dom';
import { icon } from '../ui/icons';
import { pickName, speakLine, ACT_LINES, pickFrom } from './speech';
import {
  buildWalkMap, canBeAt, inWaterAt, surfaceY, pickTarget, findSpotNear, angleDiff, turnToward,
  WATER_Y, SWIM_SPEED, type WalkMap,
} from './ai';
import { animalAway, tickExpeditions } from '../game/expedition';

// ================================================================ 互动定义
export type ActKind = 'pet' | 'feed' | 'talk' | 'play';
export interface ActDef {
  kind: ActKind; label: string; icon: string; clip: string;
  /** 每天上限 */
  limit: number; hearts: number;
  stat: 'pettings' | 'feedings'; bumpKind: 'pet' | 'feed';
}
export const ACT_ORDER: ActKind[] = ['pet', 'feed', 'talk', 'play'];
export const ACTS: Record<ActKind, ActDef> = {
  pet: { kind: 'pet', label: '抚摸', icon: 'hand', clip: 'happy', limit: 5, hearts: 0.15, stat: 'pettings', bumpKind: 'pet' },
  feed: { kind: 'feed', label: '喂食', icon: 'bowl', clip: 'eat', limit: 3, hearts: 0.3, stat: 'feedings', bumpKind: 'feed' },
  talk: { kind: 'talk', label: '聊天', icon: 'chat', clip: 'talk', limit: 5, hearts: 0.1, stat: 'pettings', bumpKind: 'pet' },
  play: { kind: 'play', label: '玩耍', icon: 'sparkle', clip: 'special', limit: 2, hearts: 0.25, stat: 'pettings', bumpKind: 'pet' },
};

/** 当日互动计数（存在动物存档对象的附加字段里，随存档一起持久化） */
export type ActDay = { date: string; pet?: number; feed?: number; talk?: number; play?: number };
type AnimalEx = AnimalState & { acts?: ActDay };

export function actsToday(a: AnimalState): ActDay | null {
  const d = (a as AnimalEx).acts;
  return d && d.date === dateKey() ? d : null;
}
export function usedToday(a: AnimalState, kind: ActKind): number {
  const d = actsToday(a);
  return d ? d[kind] ?? 0 : 0;
}
export function leftToday(a: AnimalState, kind: ActKind): number {
  return Math.max(0, ACTS[kind].limit - usedToday(a, kind));
}

export interface ActResult {
  ok: boolean; reason?: string; hearts?: number; gain?: number; liked?: boolean; fav?: string; line?: string; gift?: string;
}
export interface GiftResult { ok: boolean; reason?: string; reward?: string; k?: number }
export interface AnimalInfo {
  id: string; species: string; name: string; speciesName: string; bio: string;
  hearts: number; gifts: number; canGift: boolean; away: boolean; left: Record<ActKind, number>;
}
export interface AnimalRuntime { x: number; y: number; z: number; yaw: number; mode: string; clip: string; hidden: boolean; homeX: number; homeZ: number }

export interface AnimalSystem {
  destroy(): void;
  /** 某座岛上的动物列表（含今日剩余互动次数，供面板显示） */
  list(island?: IslandId): AnimalInfo[];
  /** 互动：抚摸 / 喂食 / 聊天 / 玩耍（面板按钮与点击菜单共用） */
  interact(id: string, kind: ActKind): ActResult;
  /** 领取满 1 颗心的礼物 */
  claimGift(id: string): GiftResult;
  /** 改名（最多 12 个字） */
  rename(id: string, name: string): boolean;
  /** 让动物说一句话（默认随机物种台词） */
  say(id: string, text?: string): void;
  /** 是否正在外探险 */
  isAway(id: string): boolean;
  /** 打开 / 关闭点击动物时的互动菜单 */
  openMenu(id: string): void;
  closeMenu(): void;
  /** 外部数据变化后同步（如导入存档） */
  refresh(): void;
  /** 调试 / 自动化测试用 */
  runtime(id: string): AnimalRuntime | null;
}

// ================================================================ 常量与样式
const NATURAL = ['butterfly', 'bee', 'firefly'];
const TEST_MIN_SPECIES = 6;
const MAX_PER_SPECIES = 3;

const WRAP_CSS = 'position:absolute;left:0;top:0;display:none;flex-direction:column;align-items:center;gap:3px;pointer-events:none;will-change:transform;white-space:nowrap;';
const BUBBLE_CSS = 'display:none;max-width:230px;padding:5px 11px;border-radius:14px;background:#fff8ea;border:2px solid #fff;box-shadow:0 2px 0 rgba(120,90,50,.14),0 8px 18px rgba(90,60,30,.16);color:#5b4636;font-size:12.5px;font-weight:700;line-height:1.4;text-align:center;white-space:normal;word-break:break-word;';
const NAME_CSS = 'display:none;padding:1px 8px;border-radius:999px;background:rgba(255,248,234,.92);border:1.5px solid #fff;box-shadow:0 1px 0 rgba(120,90,50,.12);color:#5b4636;font-size:12px;font-weight:800;line-height:1.5;white-space:nowrap;';
const MENU_CSS = 'position:absolute;left:0;top:0;display:none;flex-direction:column;gap:3px;padding:6px;border-radius:18px;background:#fff8ea;border:2px solid #fff;box-shadow:0 3px 0 rgba(120,90,50,.16),0 16px 36px rgba(90,60,30,.22);pointer-events:auto;transform:translate(-50%,-100%);white-space:nowrap;';
const MBTN_CSS = 'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:46px;padding:5px 7px 4px;border-radius:12px;background:#fdeed3;color:#5b4636;font-size:11px;font-weight:800;line-height:1.2;';
const MBTN_OFF = 'opacity:.42;';

type Mode = 'idle' | 'wander' | 'sit' | 'sleep' | 'eat' | 'special' | 'perch' | ActKind;

interface Rt {
  id: string; def: SpeciesDef; model: AnimalModel; anim: Animator;
  x: number; y: number; z: number; yaw: number;
  homeX: number; homeZ: number;
  hasTarget: boolean; tx: number; tz: number;
  targetPerch: boolean; perchX: number; perchZ: number; perchY: number;
  /** 飞行动物停栖 / 睡觉时的高度；null = 在空中 */
  restY: number | null;
  sleepAfter: boolean;
  mode: Mode; t: number; dur: number; stuck: number;
  cruise: number; air: boolean; water: boolean; phase: number;
  hidden: boolean;
  dom: HTMLElement; bubbleEl: HTMLElement; nameEl: HTMLElement;
  bubbleText: string; bubbleUntil: number; nameUntil: number;
  bubbleShown: boolean; nameShown: boolean; domShown: boolean; hover: boolean;
}

interface Perch { x: number; y: number; z: number }

const fmtGain = (n: number) => n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');

// ================================================================ 系统
let current: AnimalSystem | null = null;
/** 供面板 / 其它模块拿到运行中的动物系统 */
export const animalsApi = (): AnimalSystem | null => current;

export function startAnimals(world: World): AnimalSystem {
  const root = new THREE.Group();
  root.name = 'animals';
  world.scene.add(root);

  const layer = h('div', { style: 'position:absolute;inset:0;overflow:hidden;pointer-events:none;' });
  const ui = document.getElementById('ui');
  if (ui) ui.prepend(layer); else document.body.append(layer);

  // 互动菜单（挂在动物层里 → 层级在右侧面板之下）
  const menuName = h('span', { style: 'font-weight:800;font-size:13px;flex:1;padding-left:4px;color:#5b4636;' });
  const menuClose = h('button', {
    type: 'button', title: '关闭',
    style: 'width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:#fdeed3;color:#8a7462;',
    onclick: (e: MouseEvent) => { e.stopPropagation(); closeMenu(); },
  }, icon('close', 13));
  const menuRow = h('div', { style: 'display:flex;gap:4px;' });
  const menuEl = h('div', { style: MENU_CSS }, h('div', { style: 'display:flex;align-items:center;gap:6px;padding:0 2px 1px 4px;' }, menuName, menuClose), menuRow);
  layer.append(menuEl);

  let walk: WalkMap = buildWalkMap(S.current);
  let perches: Perch[] = collectPerches();
  let rtList: Rt[] = [];
  let rtMap = new Map<string, Rt>();
  let menuFor: string | null = null;
  let hoverId: string | null = null;
  let cursorOwned = false;
  let lastPx = -1, lastPy = -1;
  let lastSus = false;
  let expAcc = 0;
  let syncTimer: ReturnType<typeof setTimeout> | null = null;
  let rarePool: ItemDef[] | null = null;
  let destroyed = false;

  // ---------------------------------------------------------------- 小工具
  const suspended = () => !!world.roomView || !!world.timeTravel;

  function centerOf(p: Placement): [number, number] {
    const d = getItem(p.item);
    if (!d) return [p.x - HALF + 0.5, p.z - HALF + 0.5];
    const [w, dp] = Grid.footprint(d, p.r);
    return [p.x + w / 2 - HALF, p.z + dp / 2 - HALF];
  }

  function collectPerches(): Perch[] {
    const out: Perch[] = [];
    for (const p of S.islands[S.current].objects) {
      const d = getItem(p.item);
      if (!d || (d.cat !== 'flower' && d.cat !== 'tree')) continue;
      const top = world.itemTop(p.id);
      if (top) out.push({ x: top.x, y: top.y, z: top.z });
      else { const [cx, cz] = centerOf(p); out.push({ x: cx, y: 0.6, z: cz }); }
    }
    return out;
  }

  function homeOf(id: string): [number, number] {
    const start = ISLANDS[S.current].start;
    const a = S.animals[id];
    const def = a && getSpecies(a.species);
    if (!def) return [start[0], start[1]];
    const habs = S.islands[S.current].objects.filter((p) => p.item === def.habitat);
    if (!habs.length) return [start[0], start[1]];
    let idx = 0;
    for (const o of rtList) { if (o.id === id) break; if (o.def.id === def.id) idx++; }
    return centerOf(habs[idx % habs.length]);
  }

  function targetY(rt: Rt): number {
    if (rt.air) {
      if (rt.restY !== null) return rt.restY;
      return surfaceY(walk, 'air', rt.x, rt.z) + rt.cruise;
    }
    if (rt.water && inWaterAt(walk, rt.x, rt.z)) return WATER_Y;
    return surfaceY(walk, rt.def.kind, rt.x, rt.z);
  }

  // ---------------------------------------------------------------- 创建运行时
  function createRt(id: string): Rt | null {
    const a = S.animals[id];
    if (!a) return null;
    const def = getSpecies(a.species);
    if (!def) return null;
    const model = new AnimalModel(def.id);
    const anim = new Animator(model, def.clips);
    root.add(model.root);
    const [hx, hz] = homeOf(id);
    const air = def.kind === 'air';
    const water = def.kind === 'water';
    const cruise = air ? (def.move === 'fly' ? 1.25 : 0.62 + def.height) : 0;
    let sx = hx + (Math.random() - 0.5) * 1.4, sz = hz + (Math.random() - 0.5) * 1.4;
    const spot = findSpotNear(walk, def.kind, sx, sz, !air);
    if (spot) { sx = spot[0]; sz = spot[1]; }
    const bubbleEl = h('div', { style: BUBBLE_CSS });
    const nameEl = h('div', { style: NAME_CSS }, a.name);
    const dom = h('div', { style: WRAP_CSS }, bubbleEl, nameEl);
    layer.append(dom);
    const rt: Rt = {
      id, def, model, anim,
      x: sx, y: 0, z: sz, yaw: Math.random() * Math.PI * 2,
      homeX: hx, homeZ: hz,
      hasTarget: false, tx: sx, tz: sz,
      targetPerch: false, perchX: 0, perchZ: 0, perchY: 0,
      restY: air ? null : null, sleepAfter: false,
      mode: 'idle', t: 0, dur: 0.3 + Math.random() * 1.5, stuck: 0,
      cruise, air, water, phase: Math.random() * 6.28,
      hidden: false,
      dom, bubbleEl, nameEl,
      bubbleText: '', bubbleUntil: 0, nameUntil: 0,
      bubbleShown: false, nameShown: false, domShown: false, hover: false,
    };
    rt.y = targetY(rt);
    model.root.position.set(rt.x, rt.y, rt.z);
    model.root.rotation.y = rt.yaw;
    anim.play('idle', 0.2);
    rtList.push(rt);
    rtMap.set(id, rt);
    return rt;
  }

  function removeRt(rt: Rt) {
    root.remove(rt.model.root);
    rt.dom.remove();
    rtMap.delete(rt.id);
    const i = rtList.indexOf(rt);
    if (i >= 0) rtList.splice(i, 1);
    if (menuFor === rt.id) closeMenu();
    if (hoverId === rt.id) hoverId = null;
  }

  function ensureRts() {
    const island = S.current;
    const want = new Set<string>();
    for (const id of Object.keys(S.animals)) if (S.animals[id].island === island) want.add(id);
    for (const rt of [...rtList]) if (!want.has(rt.id)) removeRt(rt);
    for (const id of want) {
      if (rtMap.has(id)) continue;
      const rt = createRt(id);
      if (!rt) continue;
      rt.hidden = animalAway(id);
      rt.model.root.visible = !rt.hidden;
    }
  }

  function respawn(rt: Rt) {
    const spot = findSpotNear(walk, rt.def.kind, rt.homeX, rt.homeZ, !rt.air) ?? findSpotNear(walk, rt.def.kind, rt.x, rt.z, !rt.air);
    if (spot) { rt.x = spot[0]; rt.z = spot[1]; }
    rt.restY = null; rt.hasTarget = false; rt.targetPerch = false; rt.sleepAfter = false; rt.stuck = 0;
    rt.mode = 'idle'; rt.t = 0; rt.dur = 0.8 + Math.random() * 1.2;
    rt.yaw = Math.random() * Math.PI * 2;
    rt.y = targetY(rt);
    rt.model.root.position.set(rt.x, rt.y, rt.z);
    rt.model.root.rotation.y = rt.yaw;
    rt.anim.play('idle', 0.2);
    rt.nameUntil = Date.now() + 5000;
    showBubble(rt, '我回来啦！', 3000);
  }

  function syncAway() {
    for (const rt of rtList) {
      const away = animalAway(rt.id);
      if (away && !rt.hidden) {
        rt.hidden = true; rt.model.root.visible = false;
        rt.dom.style.display = 'none'; rt.domShown = false;
        rt.hasTarget = false;
        if (menuFor === rt.id) closeMenu();
        if (hoverId === rt.id) hoverId = null;
      } else if (!away && rt.hidden) {
        rt.hidden = false; rt.model.root.visible = true;
        respawn(rt);
      }
    }
  }

  function rebuildAll() {
    for (const rt of [...rtList]) removeRt(rt);
    closeMenu(); hoverId = null;
    walk = buildWalkMap(S.current);
    perches = collectPerches();
    ensureRts();
    syncAway();
  }

  // ---------------------------------------------------------------- 入住规则
  function newAnimal(def: SpeciesDef, island: IslandId): AnimalState {
    const same = Object.values(S.animals).filter((a) => a.species === def.id);
    const name = pickName(def.id, same.map((a) => a.name));
    const a: AnimalState = { id: uid(), species: def.id, name, island, hearts: 0, met: true, gifts: 0 };
    S.animals[a.id] = a;
    return a;
  }

  function syncPopulation() {
    let added = false;
    for (const island of ISLAND_ORDER) {
      const st = S.islands[island];
      if (!st.unlocked) continue;
      const placed: Record<string, number> = {};
      let flora = 0;
      for (const p of st.objects) {
        placed[p.item] = (placed[p.item] ?? 0) + 1;
        const d = getItem(p.item);
        if (d && (d.cat === 'flower' || d.cat === 'tree')) flora++;
      }
      const bySpecies: Record<string, number> = {};
      for (const a of Object.values(S.animals)) if (a.island === island) bySpecies[a.species] = (bySpecies[a.species] ?? 0) + 1;
      let kinds = 0;
      for (const d of SPECIES) if ((!d.island || d.island === island) && (bySpecies[d.id] ?? 0) > 0) kinds++;
      let testNeed = S.testMode ? Math.max(0, TEST_MIN_SPECIES - kinds) : 0;

      for (const def of SPECIES) {
        if (def.island && def.island !== island) continue;
        const have = bySpecies[def.id] ?? 0;
        const habs = placed[def.habitat] ?? 0;
        let want = Math.min(MAX_PER_SPECIES, habs);
        // 没有栖息地时：蝴蝶 / 蜜蜂 / 萤火虫在有花或树时自然出现 1~2 只
        if (want === 0 && have === 0 && NATURAL.includes(def.id) && flora > 0) want = 1 + (Math.random() < 0.5 ? 1 : 0);
        // 测试模式：每座已解锁的岛至少保证 6 种动物可直接体验
        if (want === 0 && have === 0 && testNeed > 0) want = 1;
        if (have >= want) continue;
        const wasMet = Object.values(S.animals).some((a) => a.species === def.id && a.met);
        const a = newAnimal(def, island);
        added = true;
        if (!wasMet) {
          addMilestone('🐾', a.name + '（' + def.name + '）来到了你的小岛！');
          bus.emit(EV.toast, { text: a.name + '（' + def.name + '）来到了你的小岛！', icon: 'animals', kind: 'ach', ms: 4600 });
        }
        if (testNeed > 0 && have === 0) testNeed--;
        break; // 每次只来一只，错开到达
      }
      if (added) break;
    }
    if (added) {
      markDirty();
      report('animals', metAnimals());
      bus.emit(EV.animals);
      scheduleSync(700);
    }
  }

  function scheduleSync(delay = 650) {
    if (syncTimer || destroyed) return;
    syncTimer = setTimeout(() => { syncTimer = null; if (!destroyed) syncPopulation(); }, delay);
  }

  // ---------------------------------------------------------------- 行为状态机
  function showBubble(rt: Rt, text: string, ms: number) {
    // 同一时间只留一个气泡，避免重叠看不清
    for (const o of rtList) if (o !== rt) o.bubbleUntil = 0;
    rt.bubbleText = text;
    rt.bubbleUntil = Date.now() + ms;
  }

  function goIdle(rt: Rt, dur?: number) {
    rt.mode = 'idle'; rt.t = 0; rt.dur = dur ?? 1.2 + Math.random() * 2.4;
    rt.hasTarget = false; rt.targetPerch = false; rt.sleepAfter = false; rt.stuck = 0;
    const float = rt.water && inWaterAt(walk, rt.x, rt.z) && rt.anim.has('float');
    rt.anim.play(float ? 'float' : 'idle', 0.3);
  }

  function enterTimed(rt: Rt, mode: Mode, clip: string, dur: number) {
    rt.mode = mode; rt.t = 0; rt.dur = dur;
    rt.hasTarget = false; rt.targetPerch = false; rt.sleepAfter = false;
    rt.anim.play(clip, 0.3);
  }

  function enterSleep(rt: Rt) {
    if (rt.air && rt.restY === null) {
      // 飞到家的位置落地再睡（不要睡在半空）
      rt.sleepAfter = true;
      startWander(rt);
      return;
    }
    rt.mode = 'sleep'; rt.t = 0; rt.dur = 22 + Math.random() * 22;
    rt.hasTarget = false; rt.targetPerch = false;
    rt.anim.play(rt.anim.has('sleep') ? 'sleep' : 'idle', 0.5);
  }

  function startWander(rt: Rt) {
    const def = rt.def;
    if (rt.air) {
      rt.restY = null;
      let tx = rt.homeX, tz = rt.homeZ, ok = false;
      const dHome = Math.hypot(rt.x - rt.homeX, rt.z - rt.homeZ);
      if (dHome > 9) ok = true;
      else {
        const p = pickTarget(walk, 'air', rt.homeX, rt.homeZ, 6.5);
        if (p) { tx = p[0]; tz = p[1]; ok = true; }
      }
      if (!ok) { goIdle(rt, 1 + Math.random() * 2); return; }
      rt.hasTarget = true; rt.tx = tx; rt.tz = tz; rt.targetPerch = false; rt.sleepAfter = false;
      rt.mode = 'wander'; rt.t = 0; rt.stuck = 0;
      rt.anim.play('move', 0.25);
      return;
    }
    const inW = rt.water && inWaterAt(walk, rt.x, rt.z);
    const preferWater = rt.water && !inW && Math.random() < 0.6;
    let p = pickTarget(walk, def.kind, rt.homeX, rt.homeZ, 4.6, preferWater);
    if (!p) p = pickTarget(walk, def.kind, rt.x, rt.z, 4.0, false);
    if (!p) { goIdle(rt, 1 + Math.random() * 2); return; }
    rt.hasTarget = true; rt.tx = p[0]; rt.tz = p[1]; rt.targetPerch = false; rt.sleepAfter = false;
    rt.mode = 'wander'; rt.t = 0; rt.stuck = 0;
    rt.anim.play('move', 0.25);
  }

  function startFlyToPerch(rt: Rt): boolean {
    if (!perches.length) return false;
    let target = perches[Math.floor(Math.random() * perches.length)];
    if (Math.hypot(target.x - rt.x, target.z - rt.z) > 11) {
      let bd = Infinity, cand = target;
      for (const p of perches) { const dd = Math.hypot(p.x - rt.x, p.z - rt.z); if (dd < bd) { bd = dd; cand = p; } }
      if (bd > 12) return false;
      target = cand;
    }
    rt.hasTarget = true;
    rt.tx = target.x + (Math.random() - 0.5) * 0.18;
    rt.tz = target.z + (Math.random() - 0.5) * 0.18;
    rt.targetPerch = true; rt.perchX = rt.tx; rt.perchZ = rt.tz; rt.perchY = target.y - 0.01;
    rt.restY = null; rt.sleepAfter = false;
    rt.mode = 'wander'; rt.t = 0; rt.stuck = 0;
    rt.anim.play('move', 0.25);
    return true;
  }

  function decide(rt: Rt) {
    const anim = rt.anim;
    const r = Math.random();
    if (rt.air) {
      if (r < 0.40 && perches.length && startFlyToPerch(rt)) return;
      if (r < 0.84) { startWander(rt); return; }
      if (r < 0.93 && anim.has('eat')) { enterTimed(rt, 'eat', 'eat', 2.4 + Math.random() * 1.2); return; }
      goIdle(rt, 1.6 + Math.random() * 2.2);
      return;
    }
    if (r < 0.56) { startWander(rt); return; }
    if (r < 0.70 && anim.has('sit')) { enterTimed(rt, 'sit', 'sit', 6 + Math.random() * 8); return; }
    if (r < 0.82 && anim.has('eat')) { enterTimed(rt, 'eat', 'eat', 2.8 + Math.random() * 1.6); return; }
    if (r < 0.93) {
      const c = anim.has('special') ? 'special' : 'happy';
      if (anim.has(c)) { enterTimed(rt, 'special', c, 2.4 + Math.random() * 1.2); return; }
    }
    goIdle(rt, 1.5 + Math.random() * 2.4);
  }

  /** 朝目标走一步。返回 0 = 继续移动，1 = 到达，2 = 被挡住放弃 */
  function stepMove(rt: Rt, dt: number): number {
    const def = rt.def;
    if (!rt.hasTarget) return 2;
    const dx = rt.tx - rt.x, dz = rt.tz - rt.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.08) return 1;
    const want = Math.atan2(dx, dz);
    rt.yaw = turnToward(rt.yaw, want, dt * (rt.air ? 4.2 : 6.5));
    const inW = rt.water && inWaterAt(walk, rt.x, rt.z);
    const speed = def.speed * (inW ? SWIM_SPEED : 1);
    const diff = Math.abs(angleDiff(rt.yaw, want));
    let step = Math.min(d, speed * dt);
    if (diff > 1.3) step *= 0.3; else if (diff > 0.55) step *= 0.65;
    let moved = 0;
    const nx = rt.x + Math.sin(rt.yaw) * step, nz = rt.z + Math.cos(rt.yaw) * step;
    if (canBeAt(walk, def.kind, nx, nz)) { rt.x = nx; rt.z = nz; moved = step; }
    else {
      // 贴边滑动：只沿 x 或只沿 z 挪一点
      const sx = rt.x + Math.sign(dx) * step * 0.85, sz = rt.z + Math.sign(dz) * step * 0.85;
      if (Math.abs(dx) > 0.02 && canBeAt(walk, def.kind, sx, rt.z)) { rt.x = sx; moved = step * 0.6; }
      else if (Math.abs(dz) > 0.02 && canBeAt(walk, def.kind, rt.x, sz)) { rt.z = sz; moved = step * 0.6; }
    }
    if (moved > 0) rt.stuck = 0;
    else { rt.stuck += dt; if (rt.stuck > 0.45) { rt.stuck = 0; return 2; } }
    // 水生：入水 / 上岸时切换动作
    if (rt.water) {
      const c = inWaterAt(walk, rt.x, rt.z) ? (rt.anim.has('swim') ? 'swim' : 'idle') : 'move';
      if (rt.anim.clip !== c) rt.anim.play(c, 0.3);
    }
    rt.anim.update(dt, moved, def.stride);
    return 0;
  }

  function faceCamera(rt: Rt, dt: number) {
    const c = world.camera.position;
    rt.yaw = turnToward(rt.yaw, Math.atan2(c.x - rt.x, c.z - rt.z), dt * 8);
    rt.anim.lookYaw = 0;
    rt.anim.lookPitch = -0.22;
  }

  function updateRt(rt: Rt, dt: number, night: boolean) {
    const def = rt.def, anim = rt.anim;
    const shouldSleep = def.nocturnal ? !night : night;
    rt.t += dt;

    // ---------- 移动中
    if (rt.mode === 'wander') {
      const res = stepMove(rt, dt);
      if (res === 0) return;
      if (res === 1 && rt.targetPerch) {
        rt.x = rt.perchX; rt.z = rt.perchZ;
        rt.restY = rt.perchY;
        rt.targetPerch = false; rt.hasTarget = false;
        rt.mode = 'perch'; rt.t = 0; rt.dur = 6 + Math.random() * 8;
        anim.play(anim.has('sit') ? 'sit' : 'idle', 0.35);
        return;
      }
      if (res === 1 && rt.sleepAfter && rt.air) {
        rt.x = rt.tx; rt.z = rt.tz;
        rt.restY = surfaceY(walk, 'air', rt.x, rt.z) + 0.02;
        rt.sleepAfter = false; rt.hasTarget = false; rt.targetPerch = false;
        enterSleep(rt);
        return;
      }
      rt.targetPerch = false; rt.sleepAfter = false; rt.hasTarget = false;
      goIdle(rt, 0.5 + Math.random() * 1.3);
      return;
    }

    // ---------- 互动表演（面向相机、原地不动）
    if (rt.mode === 'pet' || rt.mode === 'feed' || rt.mode === 'talk' || rt.mode === 'play') {
      faceCamera(rt, dt);
      anim.update(dt, 0, def.stride);
      if (rt.t >= rt.dur) goIdle(rt, 1.0);
      return;
    }

    // ---------- 静止类
    if (rt.mode === 'idle' && rt.water && inWaterAt(walk, rt.x, rt.z)) {
      const fc = anim.has('float') ? 'float' : 'idle';
      if (anim.clip !== fc) anim.play(fc, 0.35);
    }
    anim.update(dt, 0, def.stride);

    if (rt.mode === 'sleep') {
      if (rt.t >= rt.dur) {
        if (shouldSleep) { rt.t = 0; rt.dur = 18 + Math.random() * 20; }
        else goIdle(rt, 0.8);
      }
      return;
    }
    if (rt.mode === 'perch') {
      if (rt.t >= rt.dur) {
        if (shouldSleep) enterSleep(rt);
        else startWander(rt);
      }
      return;
    }
    if (rt.t < rt.dur) return;

    if (rt.mode === 'idle') {
      if (shouldSleep) { enterSleep(rt); return; }
      decide(rt);
      return;
    }
    // sit / eat / special 结束
    goIdle(rt, 0.6 + Math.random() * 1.4);
  }

  function applyPose(rt: Rt, dt: number, t: number) {
    let yT: number;
    if (rt.air) {
      const base = surfaceY(walk, 'air', rt.x, rt.z);
      yT = rt.restY !== null ? rt.restY : base + rt.cruise + Math.sin(t * 1.6 + rt.phase) * 0.05;
    } else {
      yT = rt.water && inWaterAt(walk, rt.x, rt.z) ? WATER_Y : surfaceY(walk, rt.def.kind, rt.x, rt.z);
    }
    rt.y += (yT - rt.y) * (1 - Math.exp(-dt * 6));
    rt.model.root.position.set(rt.x, rt.y, rt.z);
    rt.model.root.rotation.y = rt.yaw;
  }

  function separate() {
    const n = rtList.length;
    for (let i = 0; i < n; i++) {
      const a = rtList[i];
      if (a.hidden) continue;
      for (let j = i + 1; j < n; j++) {
        const b = rtList[j];
        if (b.hidden || a.def.kind !== b.def.kind || a.mode === 'sleep' || b.mode === 'sleep') continue;
        const min = (a.def.radius + b.def.radius) * 1.12;
        const dx = b.x - a.x, dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const push = Math.min(0.035, (min - d) * 0.5);
        if (push <= 0) continue;
        const nx = dx / d, nz = dz / d;
        const ax = a.x - nx * push, az = a.z - nz * push;
        const bx = b.x + nx * push, bz = b.z + nz * push;
        if (canBeAt(walk, a.def.kind, ax, az)) { a.x = ax; a.z = az; }
        if (canBeAt(walk, b.def.kind, bx, bz)) { b.x = bx; b.z = bz; }
      }
    }
  }

  // ---------------------------------------------------------------- 名字牌 / 气泡 / 飘心
  function updateDom(now: number) {
    const iw = window.innerWidth, ih = window.innerHeight;
    for (const rt of rtList) {
      if (rt.hidden) {
        if (rt.domShown) { rt.dom.style.display = 'none'; rt.domShown = false; }
        continue;
      }
      const p = world.project({ x: rt.x, y: rt.y + rt.def.height + 0.16, z: rt.z });
      const on = p.visible && p.x > -60 && p.x < iw + 60 && p.y > -20 && p.y < ih + 100;
      if (!on) {
        if (rt.domShown) { rt.dom.style.display = 'none'; rt.domShown = false; }
        continue;
      }
      if (!rt.domShown) { rt.dom.style.display = 'flex'; rt.domShown = true; }
      rt.dom.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) translate(-50%,-100%)';
      const bub = rt.bubbleUntil > now;
      if (bub && rt.bubbleEl.textContent !== rt.bubbleText) rt.bubbleEl.textContent = rt.bubbleText;
      if (bub !== rt.bubbleShown) { rt.bubbleShown = bub; rt.bubbleEl.style.display = bub ? '' : 'none'; }
      const a = S.animals[rt.id];
      const nameOn = !!a && (a.hearts >= 1 || rt.nameUntil > now || rt.hover || bub);
      if (nameOn !== rt.nameShown) { rt.nameShown = nameOn; rt.nameEl.style.display = nameOn ? '' : 'none'; }
    }
  }

  function floatHeart(rt: Rt, text: string, color: string) {
    const p = world.project({ x: rt.x, y: rt.y + rt.def.height + 0.3, z: rt.z });
    if (!p.visible) return;
    const x0 = p.x.toFixed(0), y0 = p.y.toFixed(0), y1 = (p.y - 48).toFixed(0);
    const t0 = 'translate3d(' + x0 + 'px,' + y0 + 'px,0) translate(-50%,-100%)';
    const t1 = 'translate3d(' + x0 + 'px,' + y1 + 'px,0) translate(-50%,-100%)';
    const el = h('div', {
      style: 'position:absolute;left:0;top:0;display:flex;align-items:center;gap:2px;pointer-events:none;font-size:13px;font-weight:800;color:' + color + ';text-shadow:0 1px 0 #fff,0 0 4px #fff;transform:' + t0 + ';',
    }, icon('heart', 16), h('span', null, text));
    layer.append(el);
    try {
      const an = el.animate([{ transform: t0, opacity: 1 }, { transform: t1, opacity: 0 }], { duration: 1200, easing: 'cubic-bezier(.2,.8,.3,1)' });
      an.onfinish = () => el.remove();
    } catch { /* 老浏览器：交给超时移除 */ }
    setTimeout(() => el.remove(), 1500);
  }

  // ---------------------------------------------------------------- 互动菜单
  function refreshMenu() {
    if (!menuFor) return;
    const a = S.animals[menuFor];
    if (!a) { closeMenu(); return; }
    menuName.textContent = a.name + ' · ' + (getSpecies(a.species)?.name ?? '');
    const away = animalAway(a.id);
    const btns: HTMLElement[] = [];
    for (const k of ACT_ORDER) {
      const act = ACTS[k];
      const left = leftToday(a, k);
      const off = left <= 0 || away;
      btns.push(h('button', {
        type: 'button',
        title: act.label + '（今日还可 ' + left + '/' + act.limit + '）',
        style: MBTN_CSS + (off ? MBTN_OFF : ''),
        onclick: (e: MouseEvent) => {
          e.stopPropagation();
          const r = doAct(a.id, k);
          if (!r.ok) {
            bus.emit(EV.toast, { text: r.reason ?? '现在不行', kind: 'warn', icon: 'info' });
            bus.emit(EV.sound, 'error');
          }
          refreshMenu();
        },
      }, icon(act.icon, 18), h('span', null, act.label), h('span', { style: 'font-size:10px;font-weight:700;color:#8a7462;' }, left + '/' + act.limit)));
    }
    mount(menuRow, ...btns);
  }

  function openMenu(id: string) {
    const rt = rtMap.get(id);
    if (!rt || rt.hidden) return;
    if (menuFor !== id) bus.emit(EV.sound, 'click');
    menuFor = id;
    refreshMenu();
    menuEl.style.display = '';
    positionMenu();
  }

  function closeMenu() {
    if (!menuFor && menuEl.style.display === 'none') return;
    menuFor = null;
    menuEl.style.display = 'none';
  }

  function positionMenu() {
    if (!menuFor) return;
    const rt = rtMap.get(menuFor);
    if (!rt || rt.hidden) { closeMenu(); return; }
    const p = world.project({ x: rt.x, y: rt.y + rt.def.height + 0.95, z: rt.z });
    if (!p.visible) { menuEl.style.visibility = 'hidden'; return; }
    menuEl.style.visibility = '';
    const w = menuEl.offsetWidth || 220, hh = menuEl.offsetHeight || 86;
    const x = Math.max(w / 2 + 8, Math.min(window.innerWidth - w / 2 - 8, p.x));
    const y = Math.max(hh + 74, Math.min(window.innerHeight - 6, p.y));
    menuEl.style.transform = 'translate3d(' + x.toFixed(0) + 'px,' + y.toFixed(0) + 'px,0) translate(-50%,-100%)';
  }

  function pickAnimalAt(cx: number, cy: number): string | null {
    let best: string | null = null, bestD = Infinity;
    const H = world.canvas.clientHeight || window.innerHeight;
    const scaleBase = H / 2 / Math.tan((world.camera.fov * Math.PI) / 360);
    const cam = world.camera.position;
    for (const rt of rtList) {
      if (rt.hidden) continue;
      const p = world.project({ x: rt.x, y: rt.y + rt.def.height * 0.45, z: rt.z });
      if (!p.visible) continue;
      const d = cam.distanceTo(rt.model.root.position);
      const unit = scaleBase / Math.max(1, d);
      const rad = Math.max(20, Math.max(rt.def.radius * 1.5, rt.def.height * 0.55, 0.32) * unit);
      const dist = Math.hypot(cx - p.x, cy - p.y);
      if (dist <= rad && dist < bestD) { bestD = dist; best = rt.id; }
    }
    return best;
  }

  function updateCursor() {
    const wantPointer = !!hoverId && !world.buildMode && !suspended();
    if (wantPointer) {
      if (cursorOwned && world.canvas.style.cursor === 'pointer') return;
      world.canvas.style.cursor = 'pointer';
      cursorOwned = true;
    } else if (cursorOwned) {
      // 鼠标可能正悬停在物品上（放置控制器会设置 pointer），只在自己还占着 cursor 时清理
      const overItem = lastPx >= 0 && !world.buildMode && world.pick(lastPx, lastPy) !== null;
      world.canvas.style.cursor = overItem ? 'pointer' : '';
      cursorOwned = false;
    }
  }

  // ---------------------------------------------------------------- 互动逻辑
  function clipFor(def: SpeciesDef, kind: ActKind): string {
    const base = ACTS[kind].clip;
    if (def.clips[base]) return base;
    if ((kind === 'play' || kind === 'feed' || kind === 'pet') && def.clips.happy) return 'happy';
    return 'idle';
  }

  function beginAct(rt: Rt, kind: ActKind) {
    rt.mode = kind; rt.t = 0;
    rt.dur = kind === 'pet' ? 2.0 : kind === 'feed' ? 2.6 : kind === 'talk' ? 2.6 : 2.4;
    rt.hasTarget = false; rt.targetPerch = false; rt.sleepAfter = false; rt.stuck = 0;
    rt.anim.play(clipFor(rt.def, kind), 0.2);
    rt.nameUntil = Date.now() + 6000;
  }

  function doAct(id: string, kind: ActKind): ActResult {
    const a = S.animals[id];
    const def = a && getSpecies(a.species);
    if (!a || !def) return { ok: false, reason: '没有这只小动物' };
    if (animalAway(id)) return { ok: false, reason: a.name + '正在外面探险，等它回来再玩吧' };
    const act = ACTS[kind];
    if (usedToday(a, kind) >= act.limit) return { ok: false, reason: a.name + '今天已经' + act.label + '够啦，明天再来吧' };
    if (kind === 'feed' && !pay({ food: 1 })) return { ok: false, reason: '果蔬不够了，完成习惯或收获一些再来喂它吧' };

    const today = dateKey();
    let gain = act.hearts;
    let fav = '';
    let liked = false;
    if (kind === 'feed' && def.likes.length) {
      fav = def.likes[Math.floor(Math.random() * def.likes.length)];
      liked = Math.random() < 0.5;
      if (liked) gain += 0.1;
    }
    a.hearts = Math.min(5, Math.round((a.hearts + gain) * 1000) / 1000);
    const ex = a as AnimalEx;
    if (!ex.acts || ex.acts.date !== today) ex.acts = { date: today };
    ex.acts[kind] = (ex.acts[kind] ?? 0) + 1;
    const ts = Date.now();
    if (kind === 'pet') a.lastPet = ts;
    else if (kind === 'feed') a.lastFeed = ts;
    else if (kind === 'talk') a.lastTalk = ts;
    else a.lastPlay = ts;
    S.stats[act.stat]++;
    bump(act.bumpKind);

    let line: string;
    if (kind === 'talk') line = speakLine(def);
    else if (kind === 'pet') line = pickFrom(ACT_LINES.pet);
    else if (kind === 'feed') line = liked && fav ? ACT_LINES.feedLiked(fav) : pickFrom(ACT_LINES.feed);
    else line = pickFrom(ACT_LINES.play);

    // 每天第一次互动：动物送一份小礼物
    let giftText = '';
    if (a.giftedDate !== today) {
      a.giftedDate = today;
      const coin = 12 + Math.floor(Math.random() * 9);
      const items: Record<string, number> = Math.random() < 0.35 ? { seed_flower: 1 } : { food: 1 };
      grantLoot({ price: { coin }, items, quiet: true });
      giftText = '金币 ×' + coin + '、' + (items.seed_flower ? SEED_NAMES.seed_flower : '果蔬') + ' ×1';
    }

    report('hearts', totalHearts());
    bus.emit(EV.animals);
    markDirty();

    const rt = rtMap.get(id);
    if (rt && !rt.hidden) {
      showBubble(rt, line, 3300);
      beginAct(rt, kind);
      bus.emit(EV.sound, kind === 'feed' ? 'eat' : kind === 'talk' ? 'talk' : 'pet');
      floatHeart(rt, '+' + fmtGain(gain), kind === 'feed' ? '#f2a23c' : '#f58fa8');
    }

    const g = fmtGain(gain);
    let toastTxt: string;
    if (kind === 'pet') toastTxt = a.name + ' 被摸得很舒服，亲密度 +' + g;
    else if (kind === 'feed') toastTxt = (liked && fav ? a.name + ' 吃到了最喜欢的' + fav : a.name + ' 吃得很香') + '，亲密度 +' + g;
    else if (kind === 'talk') toastTxt = '和 ' + a.name + ' 聊了聊天，亲密度 +' + g;
    else toastTxt = '和 ' + a.name + ' 玩得很开心，亲密度 +' + g;
    bus.emit(EV.toast, { text: toastTxt, icon: 'heart', kind: 'good' });
    if (giftText) bus.emit(EV.toast, { text: a.name + ' 送了你今天的见面礼：' + giftText, icon: 'gift', kind: 'loot', ms: 4600 });
    return { ok: true, hearts: a.hearts, gain, liked, fav, line, gift: giftText || undefined };
  }

  function giftRarePool(): ItemDef[] {
    if (!rarePool) {
      rarePool = allItems().filter((d) =>
        d.rarity === 3 && d.cat !== 'building' && d.cat !== 'habitat' && d.source !== 'achievement' && d.source !== 'event');
    }
    return rarePool;
  }

  function claimGift(id: string): GiftResult {
    const a = S.animals[id];
    if (!a) return { ok: false, reason: '没有这只小动物' };
    const k = Math.floor(a.hearts);
    if (k <= a.gifts) return { ok: false, reason: '再亲密一点就能领取下一份礼物了' };
    a.gifts = k;
    const coin = 40 + k * 20;
    const food = 1 + (k >= 3 ? 1 : 0);
    const price: Price = { coin, food };
    const items: Record<string, number> = {};
    const r = Math.random();
    let extra = '';
    if (r < 0.14) {
      const pool = giftRarePool();
      if (pool.length) {
        const d = pool[Math.floor(Math.random() * pool.length)];
        items[d.id] = 1; extra = d.name;
      }
    }
    if (!extra && r < 0.55) {
      const seed = Math.random() < 0.22 ? 'seed_rare' : Math.random() < 0.5 ? 'seed_flower' : 'seed_tree';
      items[seed] = 1; extra = SEED_NAMES[seed] ?? seed;
    }
    grantLoot({ price, items, quiet: true });
    const txt = '金币 ×' + coin + '、果蔬 ×' + food + (extra ? '、' + extra + ' ×1' : '');
    bus.emit(EV.toast, { text: '收到 ' + a.name + ' 的礼物：' + txt, icon: 'gift', kind: 'loot', ms: 5200 });
    addMilestone('🎁', '和「' + a.name + '」的亲密达到了 ' + k + ' 颗心，收到礼物：' + txt);
    bus.emit(EV.sound, 'coin');
    bus.emit(EV.animals);
    markDirty();
    return { ok: true, reward: txt, k };
  }

  function rename(id: string, raw: string): boolean {
    const a = S.animals[id];
    if (!a) return false;
    const name = String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 12);
    if (!name) return false;
    a.name = name;
    const rt = rtMap.get(id);
    if (rt) {
      rt.nameEl.textContent = name;
      rt.nameUntil = Date.now() + 5000;
      showBubble(rt, '以后就叫我' + name + '吧！', 3200);
    }
    bus.emit(EV.animals);
    markDirty();
    return true;
  }

  function say(id: string, text?: string) {
    const a = S.animals[id];
    const def = a && getSpecies(a.species);
    if (!def) return;
    const rt = rtMap.get(id);
    if (!rt || rt.hidden) return;
    const line = text ?? speakLine(def);
    showBubble(rt, line, 3400);
    rt.nameUntil = Date.now() + 4200;
    rt.mode = 'talk'; rt.t = 0; rt.dur = 2.2; rt.hasTarget = false; rt.targetPerch = false; rt.sleepAfter = false;
    rt.anim.play('talk', 0.25);
  }

  function list(island: IslandId = S.current): AnimalInfo[] {
    const out: AnimalInfo[] = [];
    for (const a of Object.values(S.animals)) {
      if (a.island !== island) continue;
      const def = getSpecies(a.species);
      out.push({
        id: a.id, species: a.species, name: a.name, speciesName: def?.name ?? a.species, bio: def?.bio ?? '',
        hearts: a.hearts, gifts: a.gifts, canGift: Math.floor(a.hearts) > a.gifts, away: animalAway(a.id),
        left: { pet: leftToday(a, 'pet'), feed: leftToday(a, 'feed'), talk: leftToday(a, 'talk'), play: leftToday(a, 'play') },
      });
    }
    return out;
  }

  // ---------------------------------------------------------------- 岛屿事件 / 帧循环
  function onIslandEvent(what?: unknown) {
    if (destroyed) return;
    const w = typeof what === 'string' ? what : 'sync';
    if (w === 'switch' || w === 'sync') { rebuildAll(); syncPopulation(); return; }
    if (w === 'place' || w === 'store' || w === 'move' || w === 'rotate' || w === 'upgrade' || w === 'expand' || w === 'unlock') {
      walk = buildWalkMap(S.current);
      perches = collectPerches();
      for (const rt of rtList) {
        const [hx, hz] = homeOf(rt.id);
        rt.homeX = hx; rt.homeZ = hz;
        // 被新放的建筑压住了：挪到附近能落脚的地方
        if (rt.def.kind !== 'air' && !canBeAt(walk, rt.def.kind, rt.x, rt.z)) {
          const spot = findSpotNear(walk, rt.def.kind, rt.homeX, rt.homeZ, true);
          if (spot) {
            rt.x = spot[0]; rt.z = spot[1];
            rt.hasTarget = false; rt.mode = 'idle'; rt.t = 0; rt.dur = 0.6;
            rt.anim.play('idle', 0.2);
          }
        }
      }
      if (w === 'place' || w === 'unlock') syncPopulation();
    }
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && menuFor) closeMenu();
  };

  const offs: Array<() => void> = [];
  offs.push(bus.on(EV.island, (p) => onIslandEvent(p)));
  offs.push(bus.on(EV.animals, () => { if (destroyed) return; ensureRts(); syncAway(); }));
  window.addEventListener('keydown', onKey);

  world.hooks.click = (e) => {
    if (suspended() || world.buildMode) return false;
    const id = pickAnimalAt(e.clientX, e.clientY);
    if (id) { openMenu(id); return true; }
    if (menuFor) closeMenu();
    return false;
  };
  world.hooks.hover = (e) => {
    lastPx = e.clientX; lastPy = e.clientY;
    if (suspended() || world.buildMode) { hoverId = null; return false; }
    const id = pickAnimalAt(e.clientX, e.clientY);
    if (id !== hoverId) {
      hoverId = id;
      for (const rt of rtList) rt.hover = rt.id === hoverId;
    }
    return id !== null;
  };

  const frameCb = (dt: number, t: number) => {
    if (destroyed) return;
    const sus = suspended();
    if (sus !== lastSus) {
      lastSus = sus;
      root.visible = !sus;
      layer.style.display = sus ? 'none' : '';
      if (sus) { closeMenu(); hoverId = null; }
    }
    if (sus) return;
    const d = Math.min(0.1, dt);
    expAcc += d;
    if (expAcc >= 1) { expAcc = 0; tickExpeditions(); }
    const night = world.sky.night > 0.5;
    const now = Date.now();
    for (let i = 0; i < rtList.length; i++) {
      const rt = rtList[i];
      if (rt.hidden) continue;
      rt.hover = rt.id === hoverId;
      updateRt(rt, d, night);
      // 看向镜头：被悬停 / 互动 / 聊天时；其余时候缓慢回正
      if (rt.mode === 'pet' || rt.mode === 'feed' || rt.mode === 'talk' || rt.mode === 'play') { /* faceCamera 已处理 */ }
      else if (rt.hover && rt.mode !== 'sleep') {
        const c = world.camera.position;
        const local = Math.max(-1, Math.min(1, angleDiff(rt.yaw, Math.atan2(c.x - rt.x, c.z - rt.z))));
        rt.anim.lookYaw += (local * 0.85 - rt.anim.lookYaw) * Math.min(1, d * 6);
        rt.anim.lookPitch += (-0.2 - rt.anim.lookPitch) * Math.min(1, d * 6);
      } else {
        rt.anim.lookYaw *= Math.max(0, 1 - d * 6);
        rt.anim.lookPitch *= Math.max(0, 1 - d * 6);
      }
      applyPose(rt, d, t);
    }
    separate();
    updateDom(now);
    positionMenu();
    updateCursor();
  };
  world.onFrame.push(frameCb);

  // ---------------------------------------------------------------- 启动
  rebuildAll();
  syncPopulation();

  const api: AnimalSystem = {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
      const i = world.onFrame.indexOf(frameCb);
      if (i >= 0) world.onFrame.splice(i, 1);
      for (const off of offs) off();
      window.removeEventListener('keydown', onKey);
      for (const rt of [...rtList]) removeRt(rt);
      world.scene.remove(root);
      layer.remove();
      if (current === api) current = null;
    },
    list,
    interact: doAct,
    claimGift,
    rename,
    say,
    isAway: animalAway,
    openMenu,
    closeMenu,
    refresh() { ensureRts(); syncAway(); },
    runtime(id: string): AnimalRuntime | null {
      const rt = rtMap.get(id);
      if (!rt) return null;
      return { x: rt.x, y: rt.y, z: rt.z, yaw: rt.yaw, mode: rt.mode, clip: rt.anim.clip, hidden: rt.hidden, homeX: rt.homeX, homeZ: rt.homeZ };
    },
  };
  current = api;
  return api;
}
