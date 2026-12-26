// 轨道相机：左键拖动平移、右键/中键拖动旋转、滚轮缩放、键盘 WASD 平移 / QE 旋转，带阻尼
import * as THREE from 'three';

export class OrbitCam {
  target = new THREE.Vector3(0, 0, 2);
  yaw = 0;
  pitch = 0.62;
  dist = 30;
  enabled = true;
  minDist = 7; maxDist = 64; minPitch = 0.26; maxPitch = 1.38;
  bounds = 21;
  private gTarget = new THREE.Vector3(0, 0, 2);
  private gYaw = 0; private gPitch = 0.62; private gDist = 30;
  private keys = new Set<string>();
  private drag: 'pan' | 'rotate' | null = null;
  private lx = 0; private ly = 0;

  constructor(readonly camera: THREE.PerspectiveCamera) {}

  update(dt: number) {
    if (this.enabled && this.keys.size) {
      const sp = this.gDist * 0.85 * dt;
      let fx = 0, fz = 0, rot = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fz += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fz -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) fx += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) fx -= 1;
      if (this.keys.has('KeyQ')) rot += 1;
      if (this.keys.has('KeyE')) rot -= 1;
      const s = Math.sin(this.gYaw), c = Math.cos(this.gYaw);
      this.gTarget.x += (fx * c - fz * s) * sp;
      this.gTarget.z += (-fx * s - fz * c) * sp;
      this.gYaw += rot * dt * 1.4;
    }
    this.gTarget.x = Math.max(-this.bounds, Math.min(this.bounds, this.gTarget.x));
    this.gTarget.z = Math.max(-this.bounds, Math.min(this.bounds, this.gTarget.z));
    const k = 1 - Math.exp(-dt * 11);
    this.target.lerp(this.gTarget, k);
    this.yaw += (this.gYaw - this.yaw) * k;
    this.pitch += (this.gPitch - this.pitch) * k;
    this.dist += (this.gDist - this.dist) * k;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.camera.position.set(this.target.x + Math.sin(this.yaw) * cp * this.dist, this.target.y + sp * this.dist, this.target.z + Math.cos(this.yaw) * cp * this.dist);
    this.camera.lookAt(this.target);
  }

  pan(dx: number, dy: number) {
    const s = this.gDist * 0.0017;
    const fx = -Math.sin(this.gYaw), fz = -Math.cos(this.gYaw);
    const rx = Math.cos(this.gYaw), rz = -Math.sin(this.gYaw);
    this.gTarget.x += (-dx * rx + dy * fx * 1.5) * s;
    this.gTarget.z += (-dx * rz + dy * fz * 1.5) * s;
  }
  rotate(dx: number, dy: number) {
    this.gYaw -= dx * 0.006;
    this.gPitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.gPitch + dy * 0.005));
  }
  zoom(delta: number) {
    this.gDist = Math.max(this.minDist, Math.min(this.maxDist, this.gDist * Math.exp(delta * 0.0012)));
  }
  focus(x: number, z: number, dist?: number, instant = false, y = 0) {
    this.gTarget.set(x, y, z);
    if (dist) this.gDist = dist;
    if (instant) { this.target.copy(this.gTarget); this.dist = this.gDist; }
  }

  pointerDown(e: PointerEvent) {
    this.drag = e.button === 0 ? 'pan' : 'rotate';
    this.lx = e.clientX; this.ly = e.clientY;
  }
  pointerMove(e: PointerEvent) {
    if (!this.drag) return;
    const dx = e.clientX - this.lx, dy = e.clientY - this.ly;
    this.lx = e.clientX; this.ly = e.clientY;
    if (this.drag === 'pan') this.pan(dx, dy); else this.rotate(dx, dy);
  }
  pointerUp() { this.drag = null; }
  get dragging() { return this.drag !== null; }
  keyDown(code: string) { if (this.enabled) this.keys.add(code); }
  keyUp(code: string) { this.keys.delete(code); }
  clearKeys() { this.keys.clear(); this.drag = null; }
}
