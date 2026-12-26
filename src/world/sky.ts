// 天空与光照：渐变天穹、太阳/月亮、星星、云朵，以及随时间变化的灯光（昼夜系统）
import * as THREE from 'three';
import { cluster, mulberry32 } from '../gfx/geo';
import { softMat, gfxUniforms, setNight } from '../gfx/mat';

interface Key { h: number; top: number; horizon: number; bottom: number; sun: number; sunI: number; hemiSky: number; hemiGround: number; hemiI: number; night: number; fog: number }
const NIGHT: Omit<Key, 'h'> = { top: 0x1b2a57, horizon: 0x3a4a86, bottom: 0x26335f, sun: 0x9fb8ff, sunI: 0.6, hemiSky: 0x6078c8, hemiGround: 0x2e3560, hemiI: 1.0, night: 1, fog: 0x34427a };
const KEYS: Key[] = [
  { h: 0, ...NIGHT },
  { h: 4.6, ...NIGHT },
  { h: 6.2, top: 0x6f8fd6, horizon: 0xffc9a0, bottom: 0xf3b79a, sun: 0xffc9a0, sunI: 1.25, hemiSky: 0xb9c8f0, hemiGround: 0xc9a58a, hemiI: 1.35, night: 0.35, fog: 0xf2c4a6 },
  { h: 8.5, top: 0x62b0f0, horizon: 0xcfe9fb, bottom: 0xbfe0f7, sun: 0xfff0d6, sunI: 2.0, hemiSky: 0xdff0ff, hemiGround: 0xc8cfa0, hemiI: 1.6, night: 0, fog: 0xcfe6f7 },
  { h: 12.5, top: 0x4fa6ee, horizon: 0xcdeafc, bottom: 0xbfe0f7, sun: 0xfff6e6, sunI: 2.25, hemiSky: 0xe6f4ff, hemiGround: 0xcfd6a8, hemiI: 1.7, night: 0, fog: 0xcfe6f7 },
  { h: 16.2, top: 0x5aa8ea, horizon: 0xe6e6d8, bottom: 0xd6dccb, sun: 0xffe6bf, sunI: 2.05, hemiSky: 0xe6eefc, hemiGround: 0xd4c79c, hemiI: 1.6, night: 0, fog: 0xe0e2d4 },
  { h: 18.1, top: 0x6a78c9, horizon: 0xffb27a, bottom: 0xf5a57a, sun: 0xffa86b, sunI: 1.5, hemiSky: 0xc8b8e8, hemiGround: 0xd09a7a, hemiI: 1.3, night: 0.25, fog: 0xf5b58a },
  { h: 19.6, top: 0x33407f, horizon: 0xc77f8f, bottom: 0x8a5f8f, sun: 0xc9a0d8, sunI: 0.75, hemiSky: 0x8a86c8, hemiGround: 0x5a4a78, hemiI: 1.05, night: 0.75, fog: 0x7a5f8f },
  { h: 21, ...NIGHT },
  { h: 24, ...NIGHT },
];

const SKY_VS = [
  'varying vec3 vDir;',
  'void main() {',
  '  vDir = position;',
  '  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '  gl_Position = p.xyww;',
  '}',
].join('\n');
const SKY_FS = [
  'uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom; uniform vec3 uSunDir; uniform vec3 uSunColor;',
  'uniform float uNight; uniform float uTime; uniform float uMoon;',
  'varying vec3 vDir;',
  'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'void main() {',
  '  vec3 d = normalize(vDir);',
  '  float h = d.y;',
  '  vec3 col = mix(uHorizon, uTop, pow(smoothstep(0.0, 0.8, h), 0.65));',
  '  col = mix(col, uBottom, smoothstep(0.0, -0.3, h));',
  '  float s = max(dot(d, uSunDir), 0.0);',
  '  col += uSunColor * (pow(s, 420.0) * 0.9 + pow(s, 10.0) * 0.16);',
  '  col = mix(col, mix(vec3(1.0, 0.98, 0.9), vec3(0.95, 0.97, 1.0), uMoon), smoothstep(0.99925, 0.9996, s));',
  '  if (uNight > 0.01 && h > 0.0) {',
  '    vec2 g = d.xz / (h + 0.4) * 46.0;',
  '    vec2 id = floor(g);',
  '    float r = hash(id);',
  '    vec2 o = (vec2(hash(id + 1.3), hash(id + 7.1)) - 0.5) * 0.6;',
  '    float star = step(0.982, r) * smoothstep(0.2, 0.0, length(fract(g) - 0.5 - o));',
  '    float tw = 0.65 + 0.35 * sin(uTime * (1.0 + r * 3.0) + r * 40.0);',
  '    col += vec3(1.0, 0.97, 0.9) * star * tw * uNight * smoothstep(0.02, 0.3, h);',
  '  }',
  '  gl_FragColor = vec4(col, 1.0);',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

export class Sky {
  group = new THREE.Group();
  sun = new THREE.DirectionalLight(0xffffff, 2);
  hemi = new THREE.HemisphereLight(0xffffff, 0xcccccc, 1.6);
  fog = new THREE.Color(0xcfe6f7);
  night = 0;
  hour = 12;
  private uniforms: Record<string, THREE.IUniform>;
  private clouds = new THREE.Group();
  private sunDir = new THREE.Vector3(0, 1, 0);
  private c1 = new THREE.Color(); private c2 = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.uniforms = {
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() },
      uSunDir: { value: this.sunDir }, uSunColor: { value: new THREE.Color() },
      uNight: { value: 0 }, uTime: { value: 0 }, uMoon: { value: 0 },
    };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(300, 32, 20),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }),
    );
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.group.add(dome);

    // 云朵：圆球团簇，绕岛缓慢漂移
    const rnd = mulberry32(42);
    for (let i = 0; i < 13; i++) {
      const lobes: Array<[number, number, number, number]> = [];
      const n = 4 + Math.floor(rnd() * 4);
      for (let j = 0; j < n; j++) lobes.push([(j - n / 2) * 3.2 + rnd() * 1.5, rnd() * 1.6, (rnd() - 0.5) * 3, 2.6 + rnd() * 2.2]);
      const g = cluster(lobes, 12);
      const col = new Float32Array(g.attributes.position.count * 3);
      g.computeBoundingBox();
      const bb = g.boundingBox!;
      for (let v = 0; v < g.attributes.position.count; v++) {
        const t = (g.attributes.position.getY(v) - bb.min.y) / Math.max(0.001, bb.max.y - bb.min.y);
        const k = 0.86 + 0.14 * t;
        col[v * 3] = k; col[v * 3 + 1] = k; col[v * 3 + 2] = Math.min(1, k + 0.02);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, softMat);
      m.castShadow = false; m.receiveShadow = false;
      const a = rnd() * Math.PI * 2, r = 55 + rnd() * 95;
      m.position.set(Math.cos(a) * r, 24 + rnd() * 26, Math.sin(a) * r);
      m.scale.setScalar(0.9 + rnd() * 1.3);
      m.rotation.y = rnd() * Math.PI;
      this.clouds.add(m);
    }
    this.group.add(this.clouds);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera;
    sc.left = -27; sc.right = 27; sc.top = 27; sc.bottom = -27; sc.near = 5; sc.far = 150;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.045;
    this.sun.shadow.radius = 2.5;
    scene.add(this.group, this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.Fog(this.fog.getHex(), 70, 290);
  }

  /** hour: 0~24。平滑过渡由调用方完成 */
  update(time: number, dt: number, hour: number) {
    this.hour = hour;
    const h = ((hour % 24) + 24) % 24;
    let a = KEYS[0], b = KEYS[1];
    for (let i = 0; i < KEYS.length - 1; i++) {
      if (h >= KEYS[i].h && h <= KEYS[i + 1].h) { a = KEYS[i]; b = KEYS[i + 1]; break; }
    }
    const t = b.h > a.h ? (h - a.h) / (b.h - a.h) : 0;
    const lerpC = (x: number, y: number, out: THREE.Color) => out.copy(this.c1.setHex(x)).lerp(this.c2.setHex(y), t);
    const u = this.uniforms;
    lerpC(a.top, b.top, u.uTop.value as THREE.Color);
    lerpC(a.horizon, b.horizon, u.uHorizon.value as THREE.Color);
    lerpC(a.bottom, b.bottom, u.uBottom.value as THREE.Color);
    lerpC(a.sun, b.sun, u.uSunColor.value as THREE.Color);
    lerpC(a.fog, b.fog, this.fog);
    this.sun.color.copy(u.uSunColor.value as THREE.Color);
    this.sun.intensity = a.sunI + (b.sunI - a.sunI) * t;
    lerpC(a.hemiSky, b.hemiSky, this.hemi.color);
    lerpC(a.hemiGround, b.hemiGround, this.hemi.groundColor);
    this.hemi.intensity = a.hemiI + (b.hemiI - a.hemiI) * t;
    this.night = a.night + (b.night - a.night) * t;
    u.uNight.value = this.night;
    u.uTime.value = time;
    setNight(this.night);

    // 太阳：5.5 点东升、19 点西落；夜间换月光
    const day = h > 5.3 && h < 19.3;
    const k = (h - 5.3) / 14;
    const arc = Math.sin(Math.max(0, Math.min(1, k)) * Math.PI);
    if (day) this.sunDir.set(Math.cos(k * Math.PI) * 0.85, 0.16 + arc * 0.85, 0.42 + arc * 0.2).normalize();
    else this.sunDir.set(0.45, 0.78, 0.5).normalize();
    u.uMoon.value = day ? 0 : 1;
    this.sun.position.copy(this.sunDir).multiplyScalar(70);
    this.sun.target.position.set(0, 0, 0);
    gfxUniforms.uRimColor.value.copy(this.hemi.color).lerp(this.c1.setHex(0xffffff), 0.5);
    gfxUniforms.uRimStrength.value = 0.16 * (1 - this.night * 0.6);
    this.clouds.rotation.y += dt * 0.004;
  }
}

/** 根据设置返回目标小时数 */
export function targetHour(mode: 'auto' | 'day' | 'dusk' | 'night'): number {
  if (mode === 'day') return 10.5;
  if (mode === 'dusk') return 18.2;
  if (mode === 'night') return 22.5;
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
}
