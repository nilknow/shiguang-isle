// 轻量粒子：放置物品、收获、互动时的“噗噗”小圆球
import * as THREE from 'three';

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; g: number }

export class Fx {
  readonly mesh: THREE.InstancedMesh;
  private ps: P[] = [];
  private max = 500;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();

  constructor(scene: THREE.Object3D) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), this.max);
    for (let i = 0; i < this.max; i++) this.mesh.setColorAt(i, this.c.set(0xffffff));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }

  burst(p: { x: number; y: number; z: number }, o: { n?: number; colors?: number[]; speed?: number; up?: number; life?: number; size?: number; gravity?: number; spread?: number } = {}) {
    const n = o.n ?? 10, colors = o.colors ?? [0xffffff], speed = o.speed ?? 1.4, up = o.up ?? 1.6, life = o.life ?? 0.6, size = o.size ?? 0.07, g = o.gravity ?? 3.5, spread = o.spread ?? 0.15;
    for (let i = 0; i < n && this.ps.length < this.max; i++) {
      const a = Math.random() * Math.PI * 2, r = speed * (0.4 + Math.random() * 0.6);
      this.ps.push({
        x: p.x + (Math.random() - 0.5) * spread, y: p.y + Math.random() * spread * 0.5, z: p.z + (Math.random() - 0.5) * spread,
        vx: Math.cos(a) * r, vy: up * (0.5 + Math.random() * 0.7), vz: Math.sin(a) * r,
        life: 0, max: life * (0.7 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8), g,
      });
      this.mesh.setColorAt(this.ps.length - 1, this.c.set(colors[Math.floor(Math.random() * colors.length)]));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number) {
    const ps = this.ps;
    let w = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.life += dt;
      if (p.life >= p.max) continue;
      p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const t = p.life / p.max;
      const sc = p.size * (1 - t * t) * Math.min(1, t * 8 + 0.3);
      this.m.compose(this.v.set(p.x, p.y, p.z), this.q, this.s.set(sc, sc, sc));
      this.mesh.setMatrixAt(w, this.m);
      if (w !== i && this.mesh.instanceColor) {
        this.mesh.getColorAt(i, this.c);
        this.mesh.setColorAt(w, this.c);
      }
      ps[w++] = p;
    }
    ps.length = w;
    this.mesh.count = w;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
