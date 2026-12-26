// 物品 3D 预览弹窗：模块级单例渲染器（整个应用只创建一个 WebGL 上下文）+ openItemView。
// 图鉴面板与建造面板共用；材质 / 灯光 / 色调与 gfx/thumb.ts、preview.ts 保持一致。
import * as THREE from 'three';
import { h, clamp, type Child } from './dom';
import { icon } from './icons';
import { btn, chip, itemImg, modal, priceEl, stars } from './kit';
import { getItem, itemGeo, itemGeoLevel } from '../items/catalog';
import { CAT_NAMES, RARITY_NAMES, type ItemSource } from '../items/types';
import { softMat, glowMat, gfxUniforms } from '../gfx/mat';
import { ownedItems } from '../growth/progress';
import { itemPurchasable, itemUnlocked, priceOf } from '../world/state';
import { ISLANDS } from '../world/islands';
import { S } from '../core/store';
import { levelOf } from '../core/economy';

const FOV = 26;
const HOME = { az: Math.PI * 0.2, el: 0.5, zoom: 1 };
const ZOOM_MIN = 0.55, ZOOM_MAX = 2.4;
const EL_MIN = 0.08, EL_MAX = 1.35;

const SOURCE_NAMES: Record<ItemSource, string> = { shop: '商店', focus: '专注收获', greenhouse: '花房培育', expedition: '动物探险', achievement: '成就奖励', animal: '动物赠礼', event: '节日活动', codex: '图鉴奖励' };
const SOURCE_HINTS: Record<ItemSource, string> = {
  shop: '在「建造与装扮 → 商店」里用资源购买',
  focus: '完成专注、结算收获时有机会得到',
  greenhouse: '在花房的培养盆里培育获得',
  expedition: '派小动物出门探险，有机会带回来',
  achievement: '达成「成长与成就」里的对应成就后领取',
  animal: '和小动物互动，它会作为礼物送给你',
  event: '参与节日活动获得',
  codex: '图鉴收录进度达到要求后领取',
};
const RARITY_CHIP = ['', '', 'blue', 'purple', 'gold'];

const kv = (k: string, v: Child): HTMLElement => h('div', { class: 'kv' }, h('span', { class: 'k' }, k), h('span', { class: 'v' }, v));

// ================================================================ 模块级单例渲染器
class PreviewRenderer {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  readonly holder = new THREE.Group();
  private gl: THREE.WebGLRenderer | null = null;
  private w = 0;
  private h = 0;

  constructor() {
    // 与 gfx/thumb.ts 完全相同的灯光、阴影与地面配置，保证预览与岛屿、缩略图同一套观感
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd9c9a8, 1.9);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
    sun.position.set(4, 8, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    sun.shadow.camera.left = -6; sun.shadow.camera.right = 6; sun.shadow.camera.top = 6; sun.shadow.camera.bottom = -6;
    sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.03;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.16 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    this.scene.add(hemi, sun, sun.target, ground, this.holder);
    try {
      const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      gl.setClearColor(0x000000, 0);
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = THREE.PCFShadowMap;
      this.gl = gl;
    } catch (e) {
      console.warn('[itemview] 无法创建 WebGL 渲染器，将退回缩略图', e);
      this.gl = null;
    }
  }

  get ok() { return !!this.gl; }
  get canvas(): HTMLCanvasElement | null { return this.gl?.domElement ?? null; }

  setSize(w: number, h: number) {
    const gl = this.gl;
    if (!gl) return;
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    gl.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** 挂上本次要预览的几何体（调用方负责在关闭时 dispose），返回用于相机取景的包围球 */
  attach(main: THREE.BufferGeometry, glow: THREE.BufferGeometry | null) {
    this.holder.clear();
    const m = new THREE.Mesh(main, softMat);
    m.castShadow = true; m.receiveShadow = true;
    this.holder.add(m);
    if (glow) this.holder.add(new THREE.Mesh(glow, glowMat));
    const bb = new THREE.Box3().setFromObject(this.holder);
    const sp = bb.getBoundingSphere(new THREE.Sphere());
    return { center: bb.getCenter(new THREE.Vector3()), radius: Math.max(0.35, sp.radius) };
  }

  clear() { this.holder.clear(); }

  /** az 水平角 / el 俯角 / zoom 缩放倍数；取景公式与 ThumbRenderer.render 相同 */
  render(az: number, el: number, zoom: number, center: THREE.Vector3, radius: number) {
    const gl = this.gl;
    if (!gl) return;
    const dist = Math.max(radius * 1.25, (radius / Math.sin((this.camera.fov * Math.PI) / 360)) * 1.02) * zoom;
    const ce = Math.cos(el), se = Math.sin(el);
    this.camera.position.set(center.x + Math.sin(az) * ce * dist, center.y + se * dist, center.z + Math.cos(az) * ce * dist);
    this.camera.lookAt(center);
    this.camera.near = Math.max(0.05, dist - radius * 3);
    this.camera.far = dist + radius * 6;
    this.camera.updateProjectionMatrix();
    // 预览固定用白天色调（与缩略图一致），渲染完立刻恢复全局昼夜值，避免影响岛屿
    const prevNight = gfxUniforms.uNight.value;
    gfxUniforms.uNight.value = 0;
    gl.render(this.scene, this.camera);
    gfxUniforms.uNight.value = prevNight;
  }
}

let preview: PreviewRenderer | null = null;
const getPreview = () => (preview ??= new PreviewRenderer());

// ================================================================ 弹窗
interface ItemViewDebug {
  id: string;
  level: number;
  view(): { az: number; el: number; zoom: number };
  set(az: number, el?: number, zoom?: number): void;
  rotate(dx: number, dy?: number): void;
  zoom(f: number): void;
  reset(): void;
  close(): void;
}
let active: { close(): void } | null = null;

export function openItemView(id: string, opts: { level?: number; extra?: HTMLElement } = {}): { close(): void } {
  const def = getItem(id);
  active?.close();

  if (!def) {
    const m = modal({ title: '物品预览', icon: 'eye', body: h('div', { class: 'muted' }, '没有找到这件物品：' + id), footer: [btn({ label: '关闭', kind: 'ghost', onClick: () => m.close() })] });
    return { close: () => m.close() };
  }

  const lvl = clamp(Math.round(opts.level ?? 1), 1, 3);
  const rv = getPreview();
  const owned = ownedItems().has(id);
  const src = (def.source ?? 'shop') as ItemSource;
  const island = def.island ? ISLANDS[def.island] : null;
  const unlockedOk = itemUnlocked(def);
  const needLv = def.level ?? 1;
  const curLv = levelOf(S.xp);

  // ---- 几何体：复制一份缓存几何，关闭弹窗时单独释放，不动 catalog 里的缓存
  let mainGeo: THREE.BufferGeometry | null = null;
  let glowGeo: THREE.BufferGeometry | null = null;
  let frameInfo: { center: THREE.Vector3; radius: number } | null = null;
  let has3d = false;
  if (rv.ok) {
    try {
      const base = lvl > 1 ? itemGeoLevel(id, lvl) : itemGeo(id);
      mainGeo = base.main.clone();
      glowGeo = base.glow ? base.glow.clone() : null;
      frameInfo = rv.attach(mainGeo, glowGeo);
      has3d = true;
    } catch (e) {
      console.warn('[itemview] 模型构建失败', id, e);
      mainGeo?.dispose(); glowGeo?.dispose();
      mainGeo = null; glowGeo = null; frameInfo = null;
      rv.clear();
    }
  }

  // ---- 旋转状态
  const view = { ...HOME };
  const resetView = () => { view.az = HOME.az; view.el = HOME.el; view.zoom = HOME.zoom; };

  // ---- 上半部分：3D 舞台
  const stage = h('div', {
    onpointerdown: (e: PointerEvent) => {
      if (!has3d || e.button !== 0 || (e.target as Element).closest('button')) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { stage.setPointerCapture(e.pointerId); } catch { /* 合成事件没有活动指针 */ }
      stage.style.cursor = 'grabbing';
      e.preventDefault();
    },
    onpointermove: (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      view.az -= dx * 0.01;
      view.el = clamp(view.el + dy * 0.008, EL_MIN, EL_MAX);
    },
    onpointerup: (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      try { stage.releasePointerCapture(e.pointerId); } catch { /* 同上 */ }
      stage.style.cursor = has3d ? 'grab' : 'default';
    },
    onpointercancel: (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      stage.style.cursor = has3d ? 'grab' : 'default';
    },
    ondblclick: () => resetView(),
    style: {
      position: 'relative', width: '100%', height: '300px', flex: 'none', borderRadius: '20px', overflow: 'hidden',
      border: '2px solid #fff', boxShadow: 'inset 0 2px 0 rgba(120, 90, 50, .05), 0 2px 0 var(--line)',
      background: 'radial-gradient(120% 95% at 50% 16%, #ffffff 0%, #e9f5fc 44%, #f8edd9 100%)',
      touchAction: 'none', cursor: has3d ? 'grab' : 'default',
    },
  });
  const hint = h('div', {
    style: {
      position: 'absolute', left: '12px', bottom: '10px', display: 'inline-flex', alignItems: 'center', gap: '4px',
      fontSize: '12px', fontWeight: '700', color: 'var(--ink2)', background: 'rgba(255, 253, 247, .84)',
      padding: '3px 10px 3px 6px', borderRadius: '999px', pointerEvents: 'none',
    },
  }, icon(has3d ? 'rotate' : 'info', 13), has3d ? '拖动旋转 · 滚轮缩放 · 双击复位' : '当前环境无法显示 3D 预览');
  const resetBtn = h('button', {
    type: 'button', class: 'xbtn', title: '重置视角',
    style: { position: 'absolute', right: '10px', top: '10px', width: '30px', height: '30px', background: 'rgba(255, 253, 247, .9)' },
    onclick: resetView,
  }, icon('rotate', 15));

  // ---- 下半部分：信息区
  const priceNode: Child = itemPurchasable(def) ? priceEl(priceOf(def)) : chip('非卖品', 'orange');
  const lvText = '岛屿等级 ' + needLv + ' 级' + (!unlockedOk && curLv < needLv ? '（当前 ' + curLv + ' 级）' : '');
  const info = h('div', { class: 'col', style: { gap: '8px' } },
    h('div', { class: 'row wrap', style: { gap: '6px', alignItems: 'center' } },
      h('div', { class: 'bold', style: { fontSize: '18px', marginRight: '2px' } }, def.name),
      stars(def.rarity),
      chip(RARITY_NAMES[def.rarity] ?? '', RARITY_CHIP[def.rarity] ?? ''),
      chip(CAT_NAMES[def.cat] ?? ''),
      owned ? chip('已拥有', 'green', 'check') : chip('未拥有', 'orange', 'lock'),
      def.functional && lvl > 1 ? chip(lvl + ' 级外观', 'gold', 'upgrade') : null,
      def.functional ? chip('功能建筑', 'gold', 'buildings') : null,
    ),
    h('div', { class: 'muted', style: { lineHeight: '1.6' } }, def.desc),
    h('div', { class: 'card flat', style: { padding: '2px 14px' } },
      kv('占地尺寸', def.size[0] + ' × ' + def.size[1] + ' 格'),
      kv('获取来源', SOURCE_NAMES[src] + (island ? ' · ' + island.name + '专属' : '')),
      kv('价格', priceNode),
      kv('解锁等级', lvText),
    ),
    !owned ? h('div', {
      class: 'row',
      style: { gap: '6px', alignItems: 'flex-start', padding: '8px 12px', borderRadius: '14px', background: 'var(--orange-l)', color: 'var(--orange-d)', fontSize: '13px', fontWeight: '700', lineHeight: '1.5' },
    }, icon('info', 16), h('span', null, '尚未拥有 · ' + (unlockedOk ? '' : '岛屿等级达到 ' + needLv + ' 级后解锁；') + '获取方式：' + SOURCE_HINTS[src] + '。')) : null,
    opts.extra instanceof HTMLElement ? opts.extra : null,
  );

  // ---- 动画循环 / 清理
  let raf = 0;
  let last = 0;
  let drag: { id: number; x: number; y: number } | null = null;
  let closed = false;
  let ro: ResizeObserver | null = null;
  let handle: { close(): void } | null = null;
  const canvas = rv.canvas;

  const onWheel = (e: WheelEvent) => {
    if (!has3d) return;
    e.preventDefault();
    view.zoom = clamp(view.zoom * Math.exp(e.deltaY * 0.0012), ZOOM_MIN, ZOOM_MAX);
  };

  const loop = (now: number) => {
    if (closed) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!drag) view.az += dt * 0.35; // 自动缓慢旋转
    const w = stage.clientWidth, hgt = stage.clientHeight;
    if (w > 0 && hgt > 0) rv.setSize(w, hgt);
    if (frameInfo) rv.render(view.az, view.el, view.zoom, frameInfo.center, frameInfo.radius);
  };

  // 仅调试 / 自动化验证用
  const debug: ItemViewDebug = {
    id, level: lvl,
    view: () => ({ ...view }),
    set: (az, el, zoom) => {
      view.az = az;
      if (el !== undefined) view.el = clamp(el, EL_MIN, EL_MAX);
      if (zoom !== undefined) view.zoom = clamp(zoom, ZOOM_MIN, ZOOM_MAX);
    },
    rotate: (dx, dy = 0) => { view.az += dx; view.el = clamp(view.el + dy, EL_MIN, EL_MAX); },
    zoom: (f) => { view.zoom = clamp(view.zoom * f, ZOOM_MIN, ZOOM_MAX); },
    reset: resetView,
    close: () => handle?.close(),
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    ro?.disconnect(); ro = null;
    stage.removeEventListener('wheel', onWheel);
    rv.clear();
    mainGeo?.dispose(); glowGeo?.dispose();
    mainGeo = null; glowGeo = null;
    canvas?.remove();
    const w = window as unknown as { __itemView?: ItemViewDebug };
    if (w.__itemView === debug) delete w.__itemView;
    if (active === handle) active = null;
  };

  const m = modal({
    title: def.name, icon: 'eye', wide: true, body: [stage, info], onClose: cleanup,
    footer: [btn({ label: '关闭', kind: 'ghost', onClick: () => m.close() })],
  });
  handle = { close: () => m.close() };

  if (has3d && canvas) {
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    stage.append(canvas, hint, resetBtn);
    stage.addEventListener('wheel', onWheel, { passive: false });
    rv.setSize(stage.clientWidth, stage.clientHeight);
    last = performance.now();
    raf = requestAnimationFrame(loop);
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => rv.setSize(stage.clientWidth, stage.clientHeight));
      ro.observe(stage);
    }
  } else {
    const img = itemImg(def.id);
    img.style.cssText = 'width:190px;aspect-ratio:1;display:block;filter:drop-shadow(0 8px 12px rgba(90, 60, 30, .16));';
    stage.append(h('div', { class: 'center', style: { position: 'absolute', inset: '0', pointerEvents: 'none' } }, img), hint);
  }

  active = handle;
  (window as unknown as { __itemView?: ItemViewDebug }).__itemView = debug;
  return handle;
}
