// 室内视图：与岛屿共用同一个渲染器，但使用独立的场景、灯光与相机。
import * as THREE from 'three';
import { OrbitCam } from '../world/controls';
import { setNight } from '../gfx/mat';
import { createRoom } from './index';
import type { Room, RoomId } from './types';

const DAY_BG = new THREE.Color(0xf4ead6), NIGHT_BG = new THREE.Color(0x2a2947);
const DAY_SKY = new THREE.Color(0xffffff), NIGHT_SKY = new THREE.Color(0x8f9fe0);
const DAY_SUN = new THREE.Color(0xfff1dc), NIGHT_SUN = new THREE.Color(0x9fb4ff);

export class RoomView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  readonly cam: OrbitCam;
  room: Room | null = null;
  night = 0;
  private hemi = new THREE.HemisphereLight(0xffffff, 0xd9c9a8, 1.9);
  private sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
  private bg = new THREE.Color();
  private tmp = new THREE.Vector3();

  constructor(readonly renderer: THREE.WebGLRenderer) {
    this.scene.background = this.bg;
    this.sun.position.set(5, 10, 7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera;
    c.left = -9; c.right = 9; c.top = 9; c.bottom = -9; c.near = 1; c.far = 40;
    this.sun.shadow.bias = -0.0015; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.cam = new OrbitCam(this.camera);
    this.cam.minDist = 5; this.cam.maxDist = 24; this.cam.minPitch = 0.2; this.cam.maxPitch = 1.25; this.cam.bounds = 5;
  }

  /** 载入房间（会先释放上一个） */
  open(id: RoomId, level = 1): Room {
    this.close();
    const room = createRoom(id);
    this.room = room;
    this.scene.add(room.group);
    room.setLevel(level);
    this.camera.fov = room.camera.fov;
    const p = room.camera.pos, t = room.camera.target;
    const dx = p[0] - t[0], dy = p[1] - t[1], dz = p[2] - t[2];
    const dist = Math.hypot(dx, dy, dz);
    this.cam.focus(t[0], t[2], dist, true, t[1]);
    this.cam.yaw = Math.atan2(dx, dz);
    this.cam.pitch = Math.asin(dy / dist);
    return room;
  }

  close() {
    if (!this.room) return;
    this.scene.remove(this.room.group);
    this.room.dispose?.();
    this.room = null;
  }

  resize(w: number, h: number) {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  update(dt: number, t: number, night: number) {
    this.night = night;
    setNight(night);
    this.bg.lerpColors(DAY_BG, NIGHT_BG, night);
    this.hemi.color.lerpColors(DAY_SKY, NIGHT_SKY, night);
    this.hemi.intensity = 1.9 - 1.05 * night;
    this.sun.color.lerpColors(DAY_SUN, NIGHT_SUN, night);
    this.sun.intensity = 2.1 - 1.5 * night;
    this.cam.update(dt);
    this.room?.update(dt, t, night);
  }

  render() { this.renderer.render(this.scene, this.camera); }

  /** 房间局部坐标 → 画布内的 CSS 像素坐标 */
  project(v: { x: number; y: number; z: number }, rect: DOMRect) {
    const p = this.tmp.set(v.x, v.y, v.z).project(this.camera);
    return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height, visible: p.z < 1 && p.z > -1 };
  }
}
