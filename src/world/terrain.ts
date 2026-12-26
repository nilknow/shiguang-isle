// 地形网格：按高度函数生成带顶点色的网格（草地/沙滩/河岸/崖壁/海床），草地叠加程序化纹理
import * as THREE from 'three';
import { islandHeight, islandSdf, HALF, SEA, smoothstep, type IslandDef } from './islands';

export const TERRAIN_EXT = HALF + 3;
const STEP = 0.25;

function hash2(x: number, z: number) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x: number, z: number) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

let groundTex: THREE.CanvasTexture | null = null;
function getGroundTexture(): THREE.CanvasTexture {
  if (groundTex) return groundTex;
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, S, S);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // 每个元素画 9 次（平移 ±S），保证贴图四边无缝
  const wrap = (fn: (ox: number, oy: number) => void) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) fn(ox, oy); };
  for (let i = 0; i < 46; i++) {
    const x = rnd() * S, y = rnd() * S, r = 16 + rnd() * 34, dark = rnd() < 0.5;
    wrap((ox, oy) => {
      const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      grd.addColorStop(0, dark ? 'rgba(30,70,50,0.04)' : 'rgba(255,255,255,0.10)');
      grd.addColorStop(1, dark ? 'rgba(30,70,50,0)' : 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    });
  }
  for (let i = 0; i < 90; i++) {
    const x = rnd() * S, y = rnd() * S, s = 2.2 + rnd() * 2.2;
    g.fillStyle = 'rgba(25,75,45,0.085)';
    wrap((ox, oy) => {
      g.beginPath();
      g.moveTo(x + ox - s, y + oy + s * 0.6); g.lineTo(x + ox, y + oy - s * 1.3); g.lineTo(x + ox + s, y + oy + s * 0.6);
      g.fill();
    });
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  groundTex = t;
  return t;
}

function makeTerrainMaterial(): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: getGroundTexture() });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDetail;\nvarying float vDetail;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDetail = aDetail;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vDetail;')
      .replace(
        '#include <map_fragment>',
        '#ifdef USE_MAP\n  vec4 sampledDiffuseColor = texture2D( map, vMapUv );\n  diffuseColor.rgb *= mix(vec3(1.0), sampledDiffuseColor.rgb, vDetail);\n#endif',
      );
  };
  mat.customProgramCacheKey = () => 'terrain-v1';
  return mat;
}
let terrainMat: THREE.MeshLambertMaterial | null = null;

export function buildTerrain(def: IslandDef): THREE.Mesh {
  const size = TERRAIN_EXT * 2;
  const n = Math.round(size / STEP) + 1;
  const geo = new THREE.PlaneGeometry(size, size, n - 1, n - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, islandHeight(def, x, z));
    uv.setXY(i, x / 2, z / 2);
  }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const th = def.theme;
  const cG = new THREE.Color(th.grass), cG2 = new THREE.Color(th.grass2), cG3 = new THREE.Color(th.grass3);
  const cSand = new THREE.Color(th.sand), cCliff = new THREE.Color(th.cliff), cCliffD = new THREE.Color(th.cliffDark);
  const cSoil = new THREE.Color(th.soil), cBed = new THREE.Color(th.seabed);
  const col = new Float32Array(pos.count * 3);
  const detail = new Float32Array(pos.count);
  const c = new THREE.Color(), bank = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ny = nor.getY(i);
    const d = islandSdf(def, x, z);
    const len = Math.hypot(x, z) || 1;
    const bw = 0.45 + 1.5 * def.beach(x / len, z / len);
    const n1 = vnoise(x * 0.17 + 7.3, z * 0.17 + 3.1), n2 = vnoise(x * 0.55 + 1.7, z * 0.55 + 9.2);
    c.copy(cG).lerp(cG2, smoothstep(0.38, 0.72, n1)).lerp(cG3, smoothstep(0.55, 0.85, n2) * 0.55);
    let det = 1;
    if (y < -0.012) {
      const coast = d > -bw - 0.25;
      bank.copy(coast ? cSand : cSoil).lerp(cSand, coast ? 0 : smoothstep(-0.1, -0.24, y) * 0.7);
      c.lerp(bank, smoothstep(-0.012, -0.075, y));
      det = 1 - smoothstep(-0.012, -0.075, y);
    }
    if (y < SEA) {
      c.lerp(cBed, smoothstep(SEA, SEA - 1.1, y));
      det = 0;
    }
    if (y > SEA - 0.12) {
      const steep = smoothstep(0.88, 0.64, ny);
      if (steep > 0) c.lerp(y > 0.04 ? cCliff : cCliffD, steep * 0.92);
      if (steep > 0.5) det = 0;
    }
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    detail[i] = det;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aDetail', new THREE.BufferAttribute(detail, 1));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, (terrainMat ??= makeTerrainMaterial()));
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'terrain';
  return mesh;
}
