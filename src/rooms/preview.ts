// 开发用：房间预览。rooms.html?room=study&level=1&night=0&yaw=0.4&elev=0.5&dist=14&zoom=1&focus=0.6&plant=5
//   room   房间 id：study | greenhouse | cafe | observatory
//   level  建筑等级 1~3；night 0~1；zoom 画面缩放
//   yaw / elev / dist  覆盖房间建议的相机（弧度 / 弧度 / 距离）；都不给时使用房间自己的 camera
//   其余参数交给房间的 debug(q)（如 study: focus / paused / plant / books；greenhouse: pot0 / pot1 / pot2 / critters；
//   cafe: served / tips / brew；observatory: lit（每星座点亮星数）/ look）
import * as THREE from 'three';
import { RoomView } from './view';
import { ROOM_IDS, hasRoom } from './index';
import './../items/index';
import './../animals/species/index';
import { getSpecies } from '../animals/species/index';
import { AnimalModel } from '../animals/rig';
import { Animator } from '../animals/anim';

const q = new URLSearchParams(location.search);
const id = q.get('room') ?? 'study';
const bar = document.getElementById('bar') as HTMLDivElement;
if (!hasRoom(id)) {
  bar.textContent = '房间尚未实现：' + id + '（可用：' + ROOM_IDS.join(' / ') + '）';
  (window as unknown as { __ready: boolean }).__ready = true;
} else {
  const canvas = document.getElementById('stage') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const view = new RoomView(renderer);
  const room = view.open(id as never, +(q.get('level') ?? 1));
  room.debug?.(q);
  const night = +(q.get('night') ?? 0);
  if (q.has('yaw')) view.cam.yaw = +q.get('yaw')!;
  if (q.has('elev')) view.cam.pitch = +q.get('elev')!;
  if (q.has('dist')) view.cam.dist = +q.get('dist')!;
  const zoom = +(q.get('zoom') ?? 1);
  view.camera.zoom = zoom;
  view.resize(innerWidth, innerHeight);

  // 咖啡馆：可选在座位上放几只示范动物（?guests=rabbit,butterfly,cat）
  const guests: Array<{ anim: Animator }> = [];
  if (id === 'cafe') {
    const names = (q.get('guests') ?? '').split(',').filter(Boolean);
    const cafe = room as import('./types').CafeRoom;
    names.forEach((sp, i) => {
      const def = getSpecies(sp);
      const seat = cafe.seats[i % cafe.seats.length];
      if (!def || !seat) return;
      const m = new AnimalModel(sp);
      m.root.position.set(seat.pos[0], seat.pos[1], seat.pos[2]);
      m.root.rotation.y = seat.rotY;
      view.scene.add(m.root);
      guests.push({ anim: new Animator(m, def.clips) });
    });
  }

  // 模拟 1.2 秒让动画进入状态，然后渲染一帧
  let t = 0;
  for (let i = 0; i < 72; i++) {
    t += 1 / 60;
    view.update(1 / 60, t, night);
    for (const g of guests) g.anim.update(1 / 60);
  }
  view.render();
  const info: number[] = [];
  room.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry) info.push(m.geometry.attributes.position?.count ?? 0);
  });
  const verts = info.reduce((a, b) => a + b, 0);
  bar.textContent = '拾光屿 · 房间 ' + room.name + ' · 等级 ' + (q.get('level') ?? 1) + ' · 夜晚 ' + night + ' · 网格 ' + info.length + ' · 顶点 ' + verts.toLocaleString() + ' · 热点 ' + Object.keys(room.spots).join(', ');
  (window as unknown as { __ready: boolean }).__ready = true;
}
