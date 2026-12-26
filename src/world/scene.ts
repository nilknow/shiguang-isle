// 岛屿场景：渲染器、相机、地形/水面/天空、已放置物品的同步、拾取与事件分发
import * as THREE from 'three';
import { S } from '../core/store';
import { bus, EV } from '../core/events';
import { itemGeo, itemGeoLevel, getItem } from '../items/catalog';
import { makeItemMesh } from '../gfx/mat';
import { Fx } from '../gfx/fx';
import type { IslandId } from '../items/types';
import type { Placement } from '../core/save';
import { ISLANDS, HALF, GRID_N, Cell, cellIndex } from './islands';
import { buildTerrain } from './terrain';
import { Water } from './water';
import { Sky, targetHour } from './sky';
import { OrbitCam } from './controls';
import { Grid } from './grid';
import { buildWild, disposeWild } from './wild';
import { mapOf } from './state';
import { RoomView } from '../rooms/view';
import type { RoomId } from '../rooms/types';

export interface PickResult { id: string; point: THREE.Vector3 }
export interface PointerHooks {
  down?: (e: PointerEvent) => boolean;
  move?: (e: PointerEvent) => boolean;
  up?: (e: PointerEvent) => boolean;
  click?: (e: PointerEvent) => void;
  hover?: (e: PointerEvent) => void;
}

const OVERLAY_VS = ['varying vec2 vW;', 'void main() {', '  vec4 w = modelMatrix * vec4(position, 1.0);', '  vW = w.xz;', '  gl_Position = projectionMatrix * viewMatrix * w;', '}'].join('\n');
const OVERLAY_FS = [
  'uniform sampler2D uCell; uniform float uN; uniform float uHalf;',
  'varying vec2 vW;',
  'void main() {',
  '  vec2 g = vW + uHalf;',
  '  vec2 c = floor(g); vec2 f = fract(g);',
  '  float ok = texture2D(uCell, (c + 0.5) / uN).r;',
  '  if (ok < 0.5) discard;',
  '  float lw = 0.03;',
  '  float line = max(max(smoothstep(1.0 - lw, 1.0, f.x), smoothstep(lw, 0.0, f.x)), max(smoothstep(1.0 - lw, 1.0, f.y), smoothstep(lw, 0.0, f.y)));',
  '  float dist = distance(cameraPosition.xz, vW);',
  '  float a = line * 0.34 * smoothstep(90.0, 30.0, dist);',
  '  if (a < 0.01) discard;',
  '  gl_FragColor = vec4(1.0, 1.0, 1.0, a);',
  '}',
].join('\n');

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.5, 800);
  readonly cam: OrbitCam;
  readonly sky: Sky;
  readonly fx: Fx;
  readonly root = new THREE.Group();
  readonly itemsRoot = new THREE.Group();
  water: Water | null = null;
  terrain: THREE.Mesh | null = null;
  wild: THREE.Group | null = null;
  map!: ReturnType<typeof mapOf>;
  island: IslandId = 'meadow';
  buildMode = false;
  /** 室内视图（非空时渲染房间而不是岛屿） */
  roomView: RoomView | null = null;
  /** 时光机：非空时显示历史布局（只读） */
  timeTravel: Placement[] | null = null;
  time = 0;
  paused = false;
  /** 右侧面板占位：把画面中心向左平移的像素数（帧循环里平滑过渡） */
  panelShift = 0;
  private shiftCur = 0;
  hooks: PointerHooks = {};
  onFrame: Array<(dt: number, t: number) => void> = [];
  private itemMeshes = new Map<string, { group: THREE.Group; key: string }>();
  private pickBoxes = new Map<string, THREE.Box3>();
  private pops = new Map<string, number>();
  private overlay: THREE.Mesh;
  private cellTex: THREE.DataTexture;
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private tmpV = new THREE.Vector3();
  private hour = 10.5;
  private last = 0;
  private downPos = { x: 0, y: 0, button: 0 };
  private raf = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.scene.add(this.root, this.itemsRoot);
    this.root.add(this.itemsRoot);
    this.sky = new Sky(this.scene);
    this.cam = new OrbitCam(this.camera);
    this.fx = new Fx(this.scene);
    this.hour = targetHour(S.settings.timeMode);

    // 建造模式网格
    this.cellTex = new THREE.DataTexture(new Uint8Array(GRID_N * GRID_N * 4), GRID_N, GRID_N, THREE.RGBAFormat);
    this.cellTex.minFilter = this.cellTex.magFilter = THREE.NearestFilter;
    const og = new THREE.PlaneGeometry(GRID_N, GRID_N);
    og.rotateX(-Math.PI / 2);
    this.overlay = new THREE.Mesh(og, new THREE.ShaderMaterial({
      uniforms: { uCell: { value: this.cellTex }, uN: { value: GRID_N }, uHalf: { value: HALF } },
      vertexShader: OVERLAY_VS, fragmentShader: OVERLAY_FS, transparent: true, depthWrite: false,
    }));
    this.overlay.position.y = 0.015;
    this.overlay.renderOrder = 1;
    this.overlay.visible = false;
    this.root.add(this.overlay);

    this.bindEvents();
    bus.on(EV.island, (what) => this.onIslandEvent(what as string));
    bus.on(EV.settings, () => { /* 昼夜目标在帧循环里读取 */ });
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement ?? canvas);
  }

  // ---------------------------------------------------------------- 岛屿
  loadIsland(id: IslandId) {
    this.island = id;
    if (this.terrain) { this.root.remove(this.terrain); this.terrain.geometry.dispose(); }
    if (this.water) { this.root.remove(this.water.mesh); this.water.dispose(); }
    this.map = mapOf(id);
    const def = ISLANDS[id];
    this.terrain = buildTerrain(def);
    this.water = new Water(def);
    this.root.add(this.terrain, this.water.mesh);
    this.refreshWild();
    this.refreshOverlay();
    this.syncItems();
    this.cam.focus(def.start[0], def.start[1] + 1, 27, true);
  }

  private onIslandEvent(what: string) {
    if (what === 'switch') { this.loadIsland(S.current); return; }
    if (what === 'expand' || what === 'unlock') { this.refreshWild(); this.refreshOverlay(); this.syncItems(); return; }
    if (what === 'place' || what === 'move' || what === 'rotate' || what === 'store' || what === 'upgrade') this.syncItems();
  }

  refreshWild() {
    if (this.wild) { this.root.remove(this.wild); disposeWild(this.wild); }
    this.wild = buildWild(this.map, S.islands[this.island].expansion);
    this.root.add(this.wild);
  }

  refreshOverlay() {
    const d = this.cellTex.image.data as Uint8Array;
    const exp = S.islands[this.island].expansion;
    for (let i = 0; i < GRID_N * GRID_N; i++) {
      const ok = this.map.type[i] === Cell.Land && this.map.region[i] <= exp;
      d[i * 4] = ok ? 255 : 0; d[i * 4 + 3] = 255;
    }
    this.cellTex.needsUpdate = true;
  }

  /** 把存档里的布局同步成 3D 物体（增量更新） */
  syncItems() {
    const st = S.islands[this.island];
    const lists = this.timeTravel ? [this.timeTravel] : [st.ground, st.objects];
    const seen = new Set<string>();
    const g = new Grid(this.map, st);
    g.defs = new Map(Object.entries(Object.fromEntries([...lists.flat().map((p) => [p.item, getItem(p.item)])].filter(([, v]) => v) as Array<[string, NonNullable<ReturnType<typeof getItem>>]>)));
    for (const list of lists) {
      for (const p of list) {
        const def = getItem(p.item);
        if (!def) continue;
        seen.add(p.id);
        const key = p.item + '@' + (p.lv ?? 0);
        let e = this.itemMeshes.get(p.id);
        if (!e || e.key !== key) {
          if (e) this.dropMesh(e.group);
          const group = makeItemMesh(itemGeoLevel(p.item, p.lv ?? 0), { castShadow: def.place !== 'ground' });
          e = { group, key };
          this.itemMeshes.set(p.id, e);
          this.itemsRoot.add(group);
          if (!this.timeTravel) this.pops.set(p.id, 0);
        }
        const [w, d] = Grid.footprint(def, p.r);
        const cx = p.x + w / 2 - HALF, cz = p.z + d / 2 - HALF;
        e.group.position.set(cx, 0, cz);
        e.group.rotation.y = (p.r * Math.PI) / 2;
        // 拾取包围盒
        const bb = itemGeoLevel(p.item, p.lv ?? 0).main.boundingBox!;
        const box = new THREE.Box3();
        if (p.r % 2) box.set(new THREE.Vector3(bb.min.z, bb.min.y, bb.min.x), new THREE.Vector3(bb.max.z, bb.max.y, bb.max.x));
        else box.copy(bb);
        box.min.add(e.group.position); box.max.add(e.group.position);
        this.pickBoxes.set(p.id, box);
      }
    }
    for (const [id, e] of this.itemMeshes) {
      if (!seen.has(id)) { this.dropMesh(e.group); this.itemMeshes.delete(id); this.pickBoxes.delete(id); this.pops.delete(id); }
    }
  }
  private dropMesh(group: THREE.Group) { this.itemsRoot.remove(group); }

  /** 临时隐藏 / 显示某个已放置物品（拖动移动时用） */
  setItemVisible(id: string, v: boolean) { const e = this.itemMeshes.get(id); if (e) e.group.visible = v; }
  /** 某个已放置物品顶部中心的世界坐标（用于定位悬浮工具条） */
  itemTop(id: string): THREE.Vector3 | null {
    const b = this.pickBoxes.get(id);
    if (!b) return null;
    return new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2);
  }

  /** 让某个已放置物品“弹”一下（交互反馈） */
  pop(id: string) { if (this.itemMeshes.has(id)) this.pops.set(id, 0); }

  // ---------------------------------------------------------------- 室内
  openRoom(id: RoomId, level = 1) {
    if (!this.roomView) this.roomView = new RoomView(this.renderer);
    const room = this.roomView.open(id, level);
    bus.emit(EV.room, { id, room, level });
  }
  closeRoom() {
    if (!this.roomView) return;
    this.roomView.close();
    this.roomView = null;
    bus.emit(EV.room, null);
  }

  /** 右侧面板打开时把岛屿 / 房间的画面中心左移，避免被面板挡住 */
  setPanelShift(px: number) { this.panelShift = Math.max(0, px); }

  setBuildMode(on: boolean) {
    this.buildMode = on;
    this.overlay.visible = on;
  }

  // ---------------------------------------------------------------- 拾取
  private setRay(cx: number, cy: number) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
  }
  /** 屏幕坐标对应的地面点（y=0 平面） */
  groundPoint(cx: number, cy: number): THREE.Vector3 | null {
    this.setRay(cx, cy);
    return this.ray.ray.intersectPlane(this.groundPlane, this.tmpV.clone());
  }
  /** 拾取已放置物品（按包围盒，就近优先） */
  pick(cx: number, cy: number, filter?: (id: string) => boolean): PickResult | null {
    this.setRay(cx, cy);
    let best: PickResult | null = null, bestD = Infinity;
    for (const [id, box] of this.pickBoxes) {
      if (filter && !filter(id)) continue;
      const hit = this.ray.ray.intersectBox(box, this.tmpV);
      if (!hit) continue;
      const d = hit.distanceToSquared(this.ray.ray.origin);
      if (d < bestD) { bestD = d; best = { id, point: hit.clone() }; }
    }
    return best;
  }
  /** 世界坐标 → 画布内的 CSS 像素坐标 */
  project(v: { x: number; y: number; z: number }): { x: number; y: number; visible: boolean } {
    const p = this.tmpV.set(v.x, v.y, v.z).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height, visible: p.z < 1 && p.z > -1 };
  }

  // ---------------------------------------------------------------- 事件
  private bindEvents() {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      this.downPos = { x: e.clientX, y: e.clientY, button: e.button };
      if (this.roomView) { this.roomView.cam.pointerDown(e); c.setPointerCapture(e.pointerId); return; }
      if (this.hooks.down?.(e)) { c.setPointerCapture(e.pointerId); return; }
      if (this.cam.enabled) { this.cam.pointerDown(e); c.setPointerCapture(e.pointerId); }
    });
    c.addEventListener('pointermove', (e) => {
      if (this.roomView) { if (this.roomView.cam.dragging) this.roomView.cam.pointerMove(e); return; }
      if (this.hooks.move?.(e)) return;
      if (this.cam.dragging) this.cam.pointerMove(e);
      else if (e.buttons === 0) this.hooks.hover?.(e);
    });
    const up = (e: PointerEvent) => {
      if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
      if (this.roomView) { this.roomView.cam.pointerUp(); return; }
      if (this.hooks.up?.(e)) return;
      const wasDrag = this.cam.dragging;
      this.cam.pointerUp();
      if (e.type === 'pointerup' && e.button === this.downPos.button && wasDrag && Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y) < 5) this.hooks.click?.(e);
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); if (this.roomView) this.roomView.cam.zoom(e.deltaY); else if (this.cam.enabled) this.cam.zoom(e.deltaY); }, { passive: false });
    window.addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      (this.roomView ?? this).cam.keyDown(e.code);
    });
    window.addEventListener('keyup', (e) => { this.cam.keyUp(e.code); this.roomView?.cam.keyUp(e.code); });
    window.addEventListener('blur', () => { this.cam.clearKeys(); this.roomView?.cam.clearKeys(); });
  }

  resize() {
    const el = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(64, el.clientWidth), h = Math.max(64, el.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- 帧循环
  start() {
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const raw = (now - this.last) / 1000;
      // rAF 时间戳可能早于 start() 里记下的 performance.now()（首帧被延迟时），负的 dt 会让动画倒退甚至卡住，必须丢弃
      const dt = raw > 0 ? Math.min(0.1, raw) : 0.016;
      this.last = now;
      if (this.paused) return;
      this.frame(dt);
    };
    this.last = performance.now();
    this.raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.raf); }

  frame(dt: number) {
    // 「动态效果」关闭时环境动画（云、水波、粒子、物品弹出）停住；镜头、小动物与昼夜切换照常
    const adt = S.settings.motion ? dt : 0;
    this.time += adt;
    // 昼夜：朝目标小时平滑过渡
    const goal = targetHour(S.settings.timeMode);
    let diff = ((goal - this.hour + 36) % 24) - 12;
    this.hour = (this.hour + Math.sign(diff) * Math.min(Math.abs(diff), dt * 5) + 24) % 24;
    this.sky.update(this.time, adt, this.hour);
    // 面板占位：画面中心平滑左移
    const c = this.canvas;
    this.shiftCur += (this.panelShift - this.shiftCur) * Math.min(1, dt * 7);
    if (Math.abs(this.shiftCur) < 0.5) this.shiftCur = 0;
    const cw = c.clientWidth, ch = c.clientHeight;
    if (this.roomView) {
      this.roomView.resize(cw, ch);
      this.roomView.camera.setViewOffset(cw, ch, this.shiftCur, 0, cw, ch);
      this.roomView.update(dt, this.time, this.sky.night);
      this.roomView.render();
      return;
    }
    if (this.shiftCur > 0) this.camera.setViewOffset(cw, ch, this.shiftCur, 0, cw, ch);
    else if (this.camera.view) this.camera.clearViewOffset();
    this.cam.update(dt);
    this.water?.update(this.time, this.sky.night, this.sky.fog);
    (this.scene.fog as THREE.Fog).color.copy(this.sky.fog);
    for (const [id, t0] of this.pops) {
      const t = t0 + adt / 0.38;
      const e = this.itemMeshes.get(id);
      if (!e || t >= 1) { if (e) e.group.scale.setScalar(1); this.pops.delete(id); continue; }
      const s = 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
      e.group.scale.setScalar(Math.max(0.05, s));
      this.pops.set(id, t);
    }
    this.fx.update(adt);
    for (const cb of this.onFrame) cb(dt, this.time);
    this.renderer.render(this.scene, this.camera);
  }

  /** 立即渲染一帧（截图/测试用） */
  renderNow() { this.frame(0.016); }
}
