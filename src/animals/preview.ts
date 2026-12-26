// 开发用：动物预览联系表。
// animals.html?sp=rabbit,butterfly&clip=idle&frames=4&period=0.5&yaw=0.6&elev=0.3&zoom=1
//   sp      物种 id（逗号分隔；缺省 = 全部）
//   clip    动作片段名（逗号分隔多个，各占一行）；* = 每个物种的所有片段各占一行
//   frames  每行帧数（move 片段按相位等分，其余按 period 秒等间隔）
//   period  非 move 片段相邻两帧的时间间隔（秒）
//   cols    每行最多几帧（缺省 = frames）
import * as THREE from 'three';
import { SPECIES, getSpecies } from './species/index';
import { AnimalModel } from './rig';
import { Animator } from './anim';

const q = new URLSearchParams(location.search);
const ids = q.get('sp')?.split(',').filter(Boolean) ?? SPECIES.map((s) => s.id);
const clipQ = q.get('clip') ?? 'idle';
const period = +(q.get('period') ?? 0.5);
const yaw = +(q.get('yaw') ?? 0.6);
const elev = +(q.get('elev') ?? 0.3);
const zoom = +(q.get('zoom') ?? 1);
const cols = Math.max(1, +(q.get('cols') ?? +(q.get('frames') ?? 4)));

const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;
renderer.setClearColor(0xf6efe0, 1);

const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight(0xffffff, 0xd9c9a8, 1.9);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
sun.position.set(4, 8, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(512, 512);
sun.shadow.camera.left = -3; sun.shadow.camera.right = 3; sun.shadow.camera.top = 3; sun.shadow.camera.bottom = -3;
sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.03;
const ground = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.MeshLambertMaterial({ color: 0xa9de78 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(hemi, sun, sun.target, ground);
const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);

interface Row { id: string; clip: string; frames: number; model: AnimalModel; anim: Animator }
const rows: Row[] = [];
let stats = '';
for (const id of ids) {
  const def = getSpecies(id);
  if (!def) { console.error('未知物种', id); continue; }
  const model = new AnimalModel(id);
  const anim = new Animator(model, def.clips);
  const st = model.stats;
  stats += def.name + '(' + id + ') 部件 ' + st.parts + ' · 网格 ' + st.meshes + ' · 顶点 ' + st.verts + '　';
  const clips = clipQ === '*' ? Object.keys(def.clips) : clipQ.split(',').filter(Boolean);
  for (const clip of clips) rows.push({ id, clip, frames: Math.max(1, +(q.get('frames') ?? 4)), model, anim });
}

const tw = innerWidth / cols;
const th = Math.min(tw * 0.95, innerHeight / Math.max(1, rows.length));
const total = Math.ceil(rows.length * th);
renderer.setSize(innerWidth, total);
canvas.style.height = total + 'px';

const label = (x: number, y: number, html: string) => {
  const d = document.createElement('div');
  d.className = 'lb';
  d.style.left = x + 6 + 'px';
  d.style.top = y + 6 + 'px';
  d.innerHTML = html;
  document.body.appendChild(d);
};

let y = 0;
for (const row of rows) {
  const def = getSpecies(row.id)!;
  const fly = def.kind === 'air' ? 0.3 : 0;
  for (let c = 0; c < row.frames; c++) {
    const u = row.frames > 1 ? c / (row.frames - 1) : 0;
    const ph = row.clip === 'move' ? c / row.frames : 0;
    const t = row.clip === 'move' ? (ph * def.stride) / Math.max(0.01, def.speed) : c * period;
    row.model.root.position.set(0, fly, 0);
    scene.add(row.model.root);
    row.anim.sample(row.clip, t, ph);
    const size = Math.max(def.height * 1.45, 0.42) / zoom;
    const dist = size / (2 * Math.tan((camera.fov * Math.PI) / 360)) * Math.max(1, 1 / (tw / th));
    const ty = fly + def.height * 0.45;
    camera.aspect = tw / th;
    camera.position.set(Math.sin(yaw) * Math.cos(elev) * dist, ty + Math.sin(elev) * dist, Math.cos(yaw) * Math.cos(elev) * dist);
    camera.lookAt(0, ty, 0);
    camera.updateProjectionMatrix();
    const x = c * tw;
    renderer.setViewport(x, total - y - th, tw, th);
    renderer.setScissor(x, total - y - th, tw, th);
    renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(scene, camera);
    scene.remove(row.model.root);
    if (c === 0) label(x, y, '<b>' + def.name + '</b> · ' + row.clip + (row.clip === 'move' ? ' · 相位 ' + ph.toFixed(2) : ' · t=' + t.toFixed(2)));
    else label(x, y, row.clip === 'move' ? '相位 ' + ph.toFixed(2) : 't=' + t.toFixed(2));
    void u;
  }
  y += th;
}
console.log('[animals] ' + stats);
(window as unknown as { __ready: boolean }).__ready = true;
