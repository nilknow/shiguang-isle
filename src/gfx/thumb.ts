// 缩略图渲染器：用与岛屿完全相同的材质和灯光，把物品模型渲染成小图（商店、仓库、图鉴共用，保证视觉统一）。
import * as THREE from 'three';
import { softMat, glowMat, setNight } from './mat';
import type { ItemGeo } from './geo';

export class ThumbRenderer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  private holder = new THREE.Group();
  private size: number;
  private failed = false;

  constructor(size = 192) {
    this.size = size;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
    setNight(0);
  }

  get ok() { return !this.failed; }

  /** 渲染并返回 PNG dataURL。angle 为水平视角（弧度），elev 为俯角 */
  render(geo: ItemGeo, angle = Math.PI * 0.2, elev = 0.5, plate?: [number, number]): string {
    if (this.failed) return '';
    try {
      this.holder.clear();
      const m = new THREE.Mesh(geo.main, softMat);
      m.castShadow = true; m.receiveShadow = true;
      this.holder.add(m);
      if (geo.glow) this.holder.add(new THREE.Mesh(geo.glow, glowMat));
      if (plate) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(plate[0], 0.04, plate[1]), new THREE.MeshLambertMaterial({ color: 0x9bd77a }));
        p.position.y = -0.02; p.receiveShadow = true;
        this.holder.add(p);
      }
      const bb = new THREE.Box3().setFromObject(this.holder);
      const c = bb.getCenter(new THREE.Vector3());
      const sp = bb.getBoundingSphere(new THREE.Sphere());
      const r = Math.max(0.35, sp.radius);
      const dist = (r / Math.sin((this.camera.fov * Math.PI) / 360)) * 1.02;
      const ce = Math.cos(elev), se = Math.sin(elev);
      this.camera.position.set(c.x + Math.sin(angle) * ce * dist, c.y + se * dist, c.z + Math.cos(angle) * ce * dist);
      this.camera.lookAt(c);
      this.camera.near = Math.max(0.05, dist - r * 3); this.camera.far = dist + r * 6;
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement.toDataURL('image/png');
    } catch (e) {
      console.warn('thumb render failed', e);
      this.failed = true;
      return '';
    }
  }

  dispose() { this.renderer.dispose(); }
}

let _thumb: ThumbRenderer | null = null;
export const getThumbRenderer = () => (_thumb ??= new ThumbRenderer(192));
