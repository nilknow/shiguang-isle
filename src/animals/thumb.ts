// 小动物头像：用独立离屏渲染器把物种模型渲染成 dataURL 并缓存（面板头像用）
import * as THREE from 'three';
import { AnimalModel } from './rig';
import { Animator } from './anim';
import { getSpecies } from './species/index';
import { setNight } from '../gfx/mat';

const cache = new Map<string, string>();
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let holder: THREE.Group | null = null;
let plate: THREE.Mesh | null = null;
let failed = false;

function ensure(): boolean {
  if (renderer) return true;
  if (failed) return false;
  try {
    const size = 160;
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(size, size);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd9c9a8, 1.9);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
    sun.position.set(4, 8, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(256, 256);
    sun.shadow.camera.left = -1.6; sun.shadow.camera.right = 1.6; sun.shadow.camera.top = 1.6; sun.shadow.camera.bottom = -1.6;
    sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.02;
    plate = new THREE.Mesh(new THREE.CircleGeometry(1, 36), new THREE.MeshLambertMaterial({ color: 0xc4e6a3 }));
    plate.rotation.x = -Math.PI / 2;
    plate.position.y = -0.012;
    plate.receiveShadow = true;
    holder = new THREE.Group();
    scene.add(hemi, sun, sun.target, plate, holder);
    camera = new THREE.PerspectiveCamera(26, 1, 0.05, 60);
    return true;
  } catch (e) {
    console.warn('[animals] 头像渲染器不可用', e);
    failed = true; renderer = null; scene = null; camera = null; holder = null; plate = null;
    return false;
  }
}

/** 某物种的头像（PNG dataURL）；渲染失败返回空字符串 */
export function animalThumb(species: string): string {
  const hit = cache.get(species);
  if (hit !== undefined) return hit;
  const def = getSpecies(species);
  if (!def || !ensure() || !renderer || !scene || !camera || !holder || !plate) return '';
  let url = '';
  try {
    setNight(0);
    const model = new AnimalModel(species);
    const anim = new Animator(model, def.clips);
    holder.clear();
    holder.add(model.root);
    anim.sample('idle', 0.9, 0.25);
    const cy = def.height * 0.5;
    const r = Math.max(0.3, def.height * 0.72, def.radius * 1.9);
    const fov = (camera.fov * Math.PI) / 180;
    const dist = (r / Math.sin(fov / 2)) * 1.04;
    const elev = 0.34;
    plate.visible = def.kind !== 'air';
    plate.scale.setScalar(Math.max(0.32, r * 0.92));
    camera.position.set(0, cy + Math.sin(elev) * dist, Math.cos(elev) * dist);
    camera.lookAt(0, cy, 0);
    camera.near = Math.max(0.02, dist - r * 4);
    camera.far = dist + r * 8;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    url = renderer.domElement.toDataURL('image/png');
    holder.clear();
  } catch (e) {
    console.warn('[animals] 头像渲染失败', species, e);
    url = '';
  }
  cache.set(species, url);
  return url;
}
