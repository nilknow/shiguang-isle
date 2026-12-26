// 水面：一张大平面同时覆盖海洋、河流与池塘。着色器按地形高度图算出水深，
// 呈现浅滩→深水的渐变、岸边的浪花白边、流动的波光线条。
import * as THREE from 'three';
import { islandHeight, SEA, type IslandDef } from './islands';
import { TERRAIN_EXT } from './terrain';

const VS = [
  'varying vec3 vWorld;',
  'void main() {',
  '  vec4 w = modelMatrix * vec4(position, 1.0);',
  '  vWorld = w.xyz;',
  '  gl_Position = projectionMatrix * viewMatrix * w;',
  '}',
].join('\n');

const FS = [
  'uniform float uTime; uniform float uNight; uniform float uExt; uniform float uSea;',
  'uniform vec3 uShallow; uniform vec3 uDeep; uniform vec3 uFoam; uniform vec3 uFog;',
  'uniform sampler2D uHeight;',
  'varying vec3 vWorld;',
  'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'float noise(vec2 p) {',
  '  vec2 i = floor(p), f = fract(p);',
  '  vec2 u = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);',
  '}',
  'void main() {',
  '  vec2 uv = vWorld.xz / (uExt * 2.0) + 0.5;',
  '  float inside = smoothstep(0.0, 0.03, uv.x) * smoothstep(1.0, 0.97, uv.x) * smoothstep(0.0, 0.03, uv.y) * smoothstep(1.0, 0.97, uv.y);',
  '  float h = mix(-3.0, texture2D(uHeight, uv).r, inside);',
  '  float depth = uSea - h;',
  '  float dist = distance(cameraPosition, vWorld);',
  '  vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 1.7, depth));',
  '  vec2 p = vWorld.xz * 0.33;',
  '  float n1 = noise(p + vec2(uTime * 0.05, uTime * 0.035));',
  '  float n2 = noise(p * 1.7 - vec2(uTime * 0.045, -uTime * 0.06));',
  '  float c = abs(sin((p.x + n1 * 1.6) * 3.1 + uTime * 0.55) * sin((p.y + n2 * 1.6) * 3.1 - uTime * 0.45));',
  '  float lines = smoothstep(0.86, 0.98, c) * (1.0 - smoothstep(0.2, 1.5, depth)) * smoothstep(70.0, 25.0, dist);',
  '  col = mix(col, vec3(1.0), lines * 0.32);',
  '  float shore = 1.0 - smoothstep(0.0, 0.13, depth);',
  '  float band = smoothstep(0.55, 0.92, sin(depth * 21.0 - uTime * 1.5 + n1 * 3.0)) * (1.0 - smoothstep(0.08, 0.5, depth));',
  '  float foam = clamp(max(shore * (0.4 + 0.35 * n2), band * 0.5), 0.0, 1.0);',
  '  col = mix(col, uFoam, foam);',
  '  float glint = step(0.992, noise(vWorld.xz * 5.0 + uTime * 0.4)) * smoothstep(60.0, 15.0, dist);',
  '  col += vec3(1.0, 0.97, 0.85) * glint * uNight * 0.9;',
  '  col *= mix(1.0, 0.4, uNight);',
  '  float alpha = max(mix(0.52, 0.94, smoothstep(0.0, 1.2, depth)), foam * 0.95);',
  '  col = mix(col, uFog, smoothstep(60.0, 240.0, dist));',
  '  gl_FragColor = vec4(col, alpha);',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

export class Water {
  mesh: THREE.Mesh;
  private uniforms: Record<string, THREE.IUniform>;
  private heightTex: THREE.DataTexture;

  constructor(def: IslandDef) {
    const N = 256;
    const data = new Uint16Array(N * N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const x = (i / (N - 1) - 0.5) * TERRAIN_EXT * 2, z = (j / (N - 1) - 0.5) * TERRAIN_EXT * 2;
        data[j * N + i] = THREE.DataUtils.toHalfFloat(islandHeight(def, x, z));
      }
    }
    this.heightTex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.HalfFloatType);
    this.heightTex.minFilter = this.heightTex.magFilter = THREE.LinearFilter;
    this.heightTex.needsUpdate = true;
    const th = def.theme;
    this.uniforms = {
      uTime: { value: 0 }, uNight: { value: 0 }, uExt: { value: TERRAIN_EXT }, uSea: { value: SEA },
      uShallow: { value: new THREE.Color(th.waterShallow) }, uDeep: { value: new THREE.Color(th.waterDeep) },
      uFoam: { value: new THREE.Color(th.foam) }, uFog: { value: new THREE.Color(0xcfe6f7) },
      uHeight: { value: this.heightTex },
    };
    const mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false });
    const geo = new THREE.PlaneGeometry(700, 700, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.y = SEA;
    this.mesh.renderOrder = 2;
    this.mesh.name = 'water';
  }

  update(time: number, night: number, fog: THREE.Color) {
    this.uniforms.uTime.value = time;
    this.uniforms.uNight.value = night;
    (this.uniforms.uFog.value as THREE.Color).copy(fog);
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.heightTex.dispose();
  }
}
