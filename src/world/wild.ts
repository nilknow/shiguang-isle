// 荒野装饰：未开发区域里自然生长着树木、灌木、岩石和野花（实例化渲染，区域解锁后清除）
import * as THREE from 'three';
import { mulberry32, hashStr } from '../gfx/geo';
import { softMat } from '../gfx/mat';
import { itemGeo, getItem } from '../items/catalog';
import { Cell, cellIndex, cellCenter, islandHeight, type IslandMap } from './islands';

export function buildWild(map: IslandMap, expansion: number): THREE.Group {
  const root = new THREE.Group();
  root.name = 'wild';
  const def = map.def;
  const ok = (ids: string[]) => ids.filter((id) => getItem(id));
  const pools = { tree: ok(def.wild.tree), plant: ok(def.wild.plant), rock: ok(def.wild.rock), flower: ok(def.wild.flower) };
  const dens = { tree: 1 / 13, plant: 1 / 9, rock: 1 / 24, flower: 1 / 8 };
  const inst = new Map<string, THREE.Matrix4[]>();
  const put = (id: string, x: number, y: number, z: number, yaw: number, s: number) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(s, s, s));
    let arr = inst.get(id);
    if (!arr) { arr = []; inst.set(id, arr); }
    arr.push(m);
  };

  for (let region = expansion + 1; region < def.regions; region++) {
    const cells: Array<[number, number]> = [];
    for (let j = 0; j < map.type.length; j++) if (map.type[j] === Cell.Land && map.region[j] === region) cells.push([j % 44, Math.floor(j / 44)]);
    if (!cells.length) continue;
    const rnd = mulberry32(hashStr(def.id) + region * 977);
    const occupied = new Set<number>();
    const scatter = (kind: keyof typeof pools, minGap: number) => {
      const pool = pools[kind];
      if (!pool.length) return;
      const n = Math.round(cells.length * dens[kind]);
      for (let t = 0; t < n; t++) {
        let pick = -1;
        for (let tries = 0; tries < 6 && pick < 0; tries++) {
          const idx = Math.floor(rnd() * cells.length);
          const [i, j] = cells[idx];
          let free = true;
          for (let dj = -minGap; dj <= minGap && free; dj++) for (let di = -minGap; di <= minGap; di++) if (occupied.has(cellIndex(i + di, j + dj))) { free = false; break; }
          if (free) pick = idx;
        }
        if (pick < 0) continue;
        const [i, j] = cells[pick];
        occupied.add(cellIndex(i, j));
        const [x, z] = cellCenter(i, j);
        const px = x + (rnd() - 0.5) * 0.4, pz = z + (rnd() - 0.5) * 0.4;
        put(pool[Math.floor(rnd() * pool.length)], px, islandHeight(def, px, pz), pz, rnd() * 6.283, 0.85 + rnd() * 0.3);
      }
    };
    scatter('tree', 1); scatter('rock', 1); scatter('plant', 0); scatter('flower', 0);
  }
  // 山丘上点缀几棵树和岩石
  const rnd = mulberry32(hashStr(def.id) + 31);
  for (const [hx, hz, hr] of def.hills) {
    for (let t = 0; t < 4; t++) {
      const a = rnd() * 6.283, r = rnd() * hr * 0.45;
      const x = hx + Math.cos(a) * r, z = hz + Math.sin(a) * r;
      const pool = t < 3 ? pools.tree : pools.rock;
      if (pool.length) put(pool[Math.floor(rnd() * pool.length)], x, islandHeight(def, x, z) - 0.03, z, rnd() * 6.283, 0.9 + rnd() * 0.25);
    }
  }
  for (const [id, mats] of inst) {
    const im = new THREE.InstancedMesh(itemGeo(id).main, softMat, mats.length);
    mats.forEach((m, k) => im.setMatrixAt(k, m));
    im.castShadow = true; im.receiveShadow = true;
    im.userData.item = id;
    root.add(im);
  }
  return root;
}

export function disposeWild(root: THREE.Group | null) {
  if (!root) return;
  root.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
}
