// 放置控制器：在 3D 场景里直接拖拽放置 / 移动物品，幽灵预览 + 合法性检查 + 选中工具条。
import * as THREE from 'three';
import { bus, EV } from '../core/events';
import { getItem, itemGeo } from '../items/catalog';
import type { ItemDef } from '../items/types';
import type { Placement } from '../core/save';
import { HALF } from './islands';
import { Grid } from './grid';
import { canPlace, placeItem, movePlacement, rotatePlacement, storePlacement, findPlacement } from './state';
import { invCount } from './inventory';
import { glowMat } from '../gfx/mat';
import type { World } from './scene';

export interface PlacementHooks {
  /** 选中变化（null = 取消选中） */
  onSelect?: (id: string | null, def: ItemDef | null, p: Placement | null) => void;
  /** 提示文字（放置失败原因等）；bad=true 用警示样式 */
  onHint?: (text: string | null, bad?: boolean) => void;
  /** 进入功能建筑 */
  onEnter?: (item: string) => void;
  /** 升级功能建筑 */
  onUpgrade?: (item: string) => void;
}

interface Drag {
  id: string;
  item: string;
  r: number;
  x: number;
  z: number;
  ok: boolean;
  reason?: string;
  moved: boolean;
  /** 已“拿起”：幽灵跟随鼠标，点击放下 */
  picked: boolean;
  sx: number;
  sy: number;
}

const GHOST_OK = 0x6fbf5a, GHOST_BAD = 0xe8685a;

export class PlacementController {
  /** 正在放置的物品（仓库里已有的） */
  placing: string | null = null;
  rot = 0;
  selected: string | null = null;
  private drag: Drag | null = null;
  /** 从建造坞拖出来的：松开鼠标即放置 */
  private armed = false;
  private lastPaint = '';
  private readonly ghost = new THREE.Group();
  private ghostKey = '';
  private ghostMesh: THREE.Group | null = null;
  private readonly foot: THREE.Mesh;
  private readonly ghostMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide });
  private readonly ring = new THREE.Group();
  private readonly ringFill: THREE.Mesh;
  private readonly ringLine: THREE.LineLoop;
  private hoverT = 0;

  constructor(private readonly world: World, private readonly hooks: PlacementHooks = {}) {
    this.foot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: GHOST_OK, transparent: true, opacity: 0.5, depthWrite: false }));
    this.foot.position.y = 0.03;
    this.foot.renderOrder = 3;
    this.ghost.add(this.foot);
    this.ghost.visible = false;
    world.root.add(this.ghost);

    this.ringFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false }));
    this.ringFill.position.y = 0.035;
    this.ringFill.renderOrder = 2;
    this.ringLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]].map((p) => new THREE.Vector3(p[0], 0, p[2]))), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }));
    this.ringLine.position.y = 0.045;
    this.ring.add(this.ringFill, this.ringLine);
    this.ring.visible = false;
    world.root.add(this.ring);

    const prev = { ...world.hooks };
    world.hooks.down = (e) => (prev.down?.(e) ?? false) || this.down(e);
    world.hooks.move = (e) => (prev.move?.(e) ?? false) || this.move(e);
    world.hooks.up = (e) => (prev.up?.(e) ?? false) || this.up(e);
    // 前面的钩子（例如小动物）已经处理了这次点击时，不再继续选中背后的物品
    world.hooks.click = (e) => { if (prev.click?.(e)) return; this.click(e); };
    world.hooks.hover = (e) => { prev.hover?.(e); this.hover(e); };
    world.onFrame.push((dt, t) => this.update(dt, t));

    window.addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (document.querySelector('.modal-wrap')) return;
      if (e.key === 'r' || e.key === 'R') this.rotate(1);
      else if (e.key === 'Escape') { if (this.placing || this.drag) this.cancel(); else this.select(null); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && this.selected) this.storeSelected();
      else if (e.key === 'Enter' && this.selected) { const p = findPlacement(this.selected); if (p && getItem(p.item)?.functional) this.hooks.onEnter?.(p.item); }
    });
    bus.on(EV.island, (what) => {
      if (what === 'switch' || what === 'unlock') { this.cancel(); this.select(null); }
      if (what === 'store' && this.selected && !findPlacement(this.selected)) this.select(null);
    });
  }

  // ---------------------------------------------------------------- 状态查询
  get busy() { return !!this.placing || !!this.drag; }
  selectedInfo(): { def: ItemDef; p: Placement; x: number; y: number } | null {
    if (!this.selected) return null;
    const p = findPlacement(this.selected);
    const def = p ? getItem(p.item) : undefined;
    if (!p || !def) return null;
    const top = this.world.itemTop(p.id);
    const s = top ? this.world.project(top) : null;
    return { def, p, x: s?.x ?? 0, y: s?.y ?? 0 };
  }

  // ---------------------------------------------------------------- 操作
  /** 开始放置仓库里的物品。drag=true 表示来自拖拽：松开鼠标即放置 */
  startPlacing(item: string, drag = false): boolean {
    const def = getItem(item);
    if (!def) return false;
    if (invCount(item) <= 0) { this.hooks.onHint?.('仓库里没有「' + def.name + '」了', true); return false; }
    this.select(null);
    this.cancelDrag();
    this.placing = item;
    this.rot = 0;
    this.armed = drag;
    this.ghost.visible = false;
    this.world.setBuildMode(true);
    this.world.canvas.style.cursor = 'grabbing';
    this.hooks.onHint?.('点击岛屿放置「' + def.name + '」 · R 旋转 · Esc 取消');
    return true;
  }

  /** 取消放置 / 移动 */
  cancel() {
    if (this.drag) this.cancelDrag();
    if (this.placing) {
      this.placing = null;
      this.armed = false;
      this.ghost.visible = false;
      this.world.setBuildMode(!!this.selected);
      this.world.canvas.style.cursor = '';
      this.hooks.onHint?.(null);
    }
  }

  /** 旋转：放置中转幽灵，选中时原地旋转 */
  rotate(dir = 1) {
    if (this.drag) {
      this.drag.r = (((this.drag.r + dir) % 4) + 4) % 4;
      this.refreshDrag();
      return;
    }
    if (this.placing) {
      this.rot = (((this.rot + dir) % 4) + 4) % 4;
      const g = this.ghost.position;
      this.showGhost(this.placing, 0, 0, this.rot, true);
      this.ghost.position.copy(g);
      return;
    }
    if (this.selected) {
      if (rotatePlacement(this.selected, dir)) { this.world.pop(this.selected); bus.emit(EV.sound, 'rotate'); this.syncRing(); }
      else this.hooks.onHint?.('这里转不开', true);
    }
  }

  /** 把选中的物品“拿起来”：幽灵跟随鼠标，点击放下 */
  pickUp(id = this.selected) {
    const p = id ? findPlacement(id) : null;
    if (!p) return;
    this.placing = null;
    this.drag = { id: p.id, item: p.item, r: p.r, x: p.x, z: p.z, ok: true, moved: true, picked: true, sx: 0, sy: 0 };
    this.world.setItemVisible(p.id, false);
    this.world.setBuildMode(true);
    this.world.canvas.style.cursor = 'grabbing';
    this.hooks.onHint?.('点击放下 · R 旋转 · Esc 取消');
  }

  storeSelected() {
    if (!this.selected) return;
    const p = findPlacement(this.selected);
    const name = p ? getItem(p.item)?.name : '';
    if (storePlacement(this.selected)) { bus.emit(EV.sound, 'store'); bus.emit(EV.toast, { text: '「' + name + '」已收回仓库', icon: 'store' }); }
  }

  select(id: string | null) {
    if (id === this.selected) return;
    this.selected = id;
    const p = id ? findPlacement(id) : null;
    this.hooks.onSelect?.(p ? id : null, p ? getItem(p.item) ?? null : null, p);
    this.syncRing();
    if (!this.placing && !this.drag) this.world.setBuildMode(!!p);
  }

  // ---------------------------------------------------------------- 指针
  private cellAt(cx: number, cy: number, def: ItemDef, r: number): [number, number] | null {
    const p = this.world.groundPoint(cx, cy);
    if (!p) return null;
    const [w, d] = Grid.footprint(def, r);
    return [Math.round(p.x - w / 2 + HALF), Math.round(p.z - d / 2 + HALF)];
  }

  private down(e: PointerEvent): boolean {
    if (e.button !== 0) return false;
    // 已拿起：点击放下
    if (this.drag?.picked) { this.moveGhostTo(e.clientX, e.clientY); this.commitDrag(); return true; }
    if (this.placing) {
      this.armed = false;
      this.moveGhostTo(e.clientX, e.clientY);
      this.tryPlace();
      return true;
    }
    if (this.drag) return true;
    const hit = this.world.pick(e.clientX, e.clientY);
    if (hit && hit.id === this.selected) {
      const p = findPlacement(hit.id);
      if (p) {
        this.drag = { id: p.id, item: p.item, r: p.r, x: p.x, z: p.z, ok: true, moved: false, picked: false, sx: e.clientX, sy: e.clientY };
        return true;
      }
    }
    return false;
  }

  private move(e: PointerEvent): boolean {
    if (this.placing) {
      if (e.buttons & 1 && !this.armed) {
        // 按住拖动：贴地类物品连续铺设
        this.moveGhostTo(e.clientX, e.clientY);
        const def = getItem(this.placing);
        if (def?.place === 'ground') this.tryPlace(true);
        return true;
      }
      if (e.buttons === 0 || this.armed) { this.moveGhostTo(e.clientX, e.clientY); return true; }
      return false;
    }
    const d = this.drag;
    if (!d) return false;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) {
      d.moved = true;
      this.world.setItemVisible(d.id, false);
      this.world.setBuildMode(true);
      this.world.canvas.style.cursor = 'grabbing';
      this.hooks.onHint?.('松开鼠标放下 · R 旋转 · Esc 取消');
    }
    if (d.moved) this.moveGhostTo(e.clientX, e.clientY);
    return true;
  }

  private up(e: PointerEvent): boolean {
    if (this.placing) {
      if (this.armed) {
        this.armed = false;
        this.moveGhostTo(e.clientX, e.clientY);
        this.tryPlace();
      }
      return true;
    }
    const d = this.drag;
    if (!d) return false;
    if (d.picked) return true;
    this.drag = null;
    if (d.moved) this.commitDrag();
    return true;
  }

  private click(e: PointerEvent) {
    if (this.placing || this.drag) return;
    const hit = this.world.pick(e.clientX, e.clientY);
    this.select(hit ? hit.id : null);
    if (hit) bus.emit(EV.sound, 'click');
  }

  private hover(e: PointerEvent) {
    const now = performance.now();
    if (now - this.hoverT < 60) return;
    this.hoverT = now;
    if (this.placing || this.drag) return;
    this.world.canvas.style.cursor = this.world.pick(e.clientX, e.clientY) ? 'pointer' : '';
  }

  // ---------------------------------------------------------------- 幽灵与提交
  private showGhost(item: string, x: number, z: number, r: number, ok: boolean) {
    const def = getItem(item);
    if (!def) return;
    const key = item + '@' + r;
    if (key !== this.ghostKey) {
      if (this.ghostMesh) this.ghost.remove(this.ghostMesh);
      const geo = itemGeo(item);
      const g = new THREE.Group();
      const main = new THREE.Mesh(geo.main, this.ghostMat);
      main.castShadow = true;
      g.add(main);
      if (geo.glow) g.add(new THREE.Mesh(geo.glow, glowMat));
      g.rotation.y = (r * Math.PI) / 2;
      this.ghostMesh = g;
      this.ghostKey = key;
      this.ghost.add(g);
    }
    const [w, d] = Grid.footprint(def, r);
    this.ghost.position.set(x + w / 2 - HALF, 0, z + d / 2 - HALF);
    this.foot.scale.set(w * 0.98, 1, d * 0.98);
    (this.foot.material as THREE.MeshBasicMaterial).color.setHex(ok ? GHOST_OK : GHOST_BAD);
    this.ghostMat.color.setHex(ok ? 0xffffff : 0xffb3a8);
    this.ghost.visible = true;
  }

  private moveGhostTo(cx: number, cy: number) {
    if (this.drag?.moved || this.drag?.picked) { this.refreshDrag(cx, cy); return; }
    if (!this.placing) return;
    const def = getItem(this.placing);
    if (!def) return;
    const c = this.cellAt(cx, cy, def, this.rot);
    if (!c) { this.ghost.visible = false; return; }
    const res = canPlace(this.placing, c[0], c[1], this.rot);
    this.showGhost(this.placing, c[0], c[1], this.rot, res.ok);
    this.hooks.onHint?.(res.ok ? '点击岛屿放置「' + def.name + '」 · R 旋转 · Esc 取消' : res.reason ?? '这里不能放', !res.ok);
  }

  private tryPlace(paint = false) {
    if (!this.placing) return;
    const def = getItem(this.placing);
    if (!def) return;
    const [w, d] = Grid.footprint(def, this.rot);
    const x = Math.round(this.ghost.position.x + HALF - w / 2), z = Math.round(this.ghost.position.z + HALF - d / 2);
    const key = x + ',' + z;
    if (paint && key === this.lastPaint) return;
    const res = canPlace(this.placing, x, z, this.rot);
    if (!res.ok) {
      if (!paint) { this.hooks.onHint?.(res.reason ?? '这里不能放', true); bus.emit(EV.sound, 'error'); }
      return;
    }
    const p = placeItem(this.placing, x, z, this.rot);
    if (!p) { this.hooks.onHint?.('仓库里没有「' + def.name + '」了', true); return; }
    this.lastPaint = key;
    this.world.pop(p.id);
    bus.emit(EV.sound, 'place');
    this.world.fx.burst({ x: this.ghost.position.x, y: 0.2, z: this.ghost.position.z }, { n: 8, colors: [0xffffff, 0xfff0c0, 0xcfeabf], speed: 1.2, up: 1.2, life: 0.5, size: 0.06 });
    if (invCount(this.placing) <= 0) {
      bus.emit(EV.toast, { text: '「' + def.name + '」放完了', icon: 'check' });
      this.cancel();
    }
  }

  private refreshDrag(cx?: number, cy?: number) {
    const d = this.drag;
    if (!d) return;
    const def = getItem(d.item);
    if (!def) return;
    if (cx !== undefined && cy !== undefined) {
      const c = this.cellAt(cx, cy, def, d.r);
      if (c) { d.x = c[0]; d.z = c[1]; }
    }
    const p = findPlacement(d.id);
    const res = canPlace(d.item, d.x, d.z, d.r, p);
    d.ok = res.ok; d.reason = res.reason;
    this.showGhost(d.item, d.x, d.z, d.r, res.ok);
    this.hooks.onHint?.(res.ok ? '松开鼠标放下 · R 旋转 · Esc 取消' : res.reason ?? '这里不能放', !res.ok);
  }

  private commitDrag() {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.ghost.visible = false;
    this.world.setItemVisible(d.id, true);
    this.world.canvas.style.cursor = '';
    if (d.ok && movePlacement(d.id, d.x, d.z, d.r)) {
      this.world.pop(d.id);
      bus.emit(EV.sound, 'place');
      this.hooks.onHint?.(null);
    } else {
      if (!d.ok) { this.hooks.onHint?.(d.reason ?? '这里不能放', true); bus.emit(EV.sound, 'error'); }
      else this.hooks.onHint?.(null);
      this.syncRing();
    }
    this.world.setBuildMode(!!this.selected);
  }

  private cancelDrag() {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.ghost.visible = false;
    this.world.setItemVisible(d.id, true);
    this.world.canvas.style.cursor = '';
    this.hooks.onHint?.(null);
    this.world.setBuildMode(!!this.selected);
  }

  // ---------------------------------------------------------------- 选中框
  private syncRing() {
    const p = this.selected ? findPlacement(this.selected) : null;
    const def = p ? getItem(p.item) : undefined;
    if (!p || !def || this.drag) { this.ring.visible = false; return; }
    const [w, d] = Grid.footprint(def, p.r);
    this.ring.position.set(p.x + w / 2 - HALF, 0, p.z + d / 2 - HALF);
    this.ring.scale.set(w + 0.12, 1, d + 0.12);
    this.ring.visible = true;
  }

  private update(_dt: number, t: number) {
    if (this.ring.visible) {
      (this.ringFill.material as THREE.MeshBasicMaterial).opacity = 0.24 + 0.1 * Math.sin(t * 4);
      (this.ringLine.material as THREE.LineBasicMaterial).opacity = 0.75 + 0.25 * Math.sin(t * 4);
    }
    if (this.ghost.visible) this.ghost.position.y = 0.03 + 0.03 * Math.abs(Math.sin(t * 3.2));
    else this.ghost.position.y = 0;
  }
}
