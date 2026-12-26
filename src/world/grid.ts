// 放置网格：占位表与放置合法性检查（占地、地块类型、区域是否已开发、是否与其它物品重叠、桥两端是否接陆地）
import type { ItemDef } from '../items/types';
import { GRID_N, Cell, cellIndex, inGrid, type IslandMap } from './islands';
import type { IslandState, Placement } from '../core/save';

export interface CheckResult { ok: boolean; reason?: string }
const OK: CheckResult = { ok: true };
const fail = (reason: string): CheckResult => ({ ok: false, reason });

export class Grid {
  readonly map: IslandMap;
  private obj = new Int32Array(GRID_N * GRID_N);
  private ground = new Int32Array(GRID_N * GRID_N);
  private objList: Placement[] = [];
  private groundList: Placement[] = [];

  constructor(map: IslandMap, state: IslandState) {
    this.map = map;
    this.rebuild(state);
  }

  rebuild(state: IslandState) {
    this.obj.fill(0); this.ground.fill(0);
    this.objList = state.objects; this.groundList = state.ground;
    state.objects.forEach((p, i) => this.stamp(this.obj, i + 1, p));
    state.ground.forEach((p, i) => this.stamp(this.ground, i + 1, p));
  }

  private stamp(arr: Int32Array, v: number, p: Placement) {
    const def = this.defOf(p);
    if (!def) return;
    const [w, d] = Grid.footprint(def, p.r);
    for (let j = p.z; j < p.z + d; j++) for (let i = p.x; i < p.x + w; i++) if (inGrid(i, j)) arr[cellIndex(i, j)] = v;
  }
  private defOf(p: Placement): ItemDef | undefined {
    return this.map.def && this.defs ? this.defs.get(p.item) : undefined;
  }
  /** 由外部注入的物品定义表（避免循环依赖） */
  defs: Map<string, ItemDef> | null = null;

  /** 旋转后的占地 [宽, 深] */
  static footprint(def: ItemDef, r: number): [number, number] {
    const [w, d] = def.size;
    return ((r % 2) + 2) % 2 ? [d, w] : [w, d];
  }

  /** 某格上的物品（物件层优先） */
  at(i: number, j: number): Placement | null {
    if (!inGrid(i, j)) return null;
    const idx = cellIndex(i, j);
    return this.obj[idx] ? this.objList[this.obj[idx] - 1] : this.ground[idx] ? this.groundList[this.ground[idx] - 1] : null;
  }

  check(item: ItemDef, x: number, z: number, r: number, expansion: number, ignore?: Placement | null): CheckResult {
    const [w, d] = Grid.footprint(item, r);
    const place = item.place ?? 'land';
    const need = place === 'beach' ? Cell.Beach : place === 'water' ? Cell.Water : Cell.Land;
    for (let j = z; j < z + d; j++) {
      for (let i = x; i < x + w; i++) {
        if (!inGrid(i, j)) return fail('超出岛屿范围');
        const idx = cellIndex(i, j);
        const t = this.map.type[idx];
        if (t !== need) {
          if (place === 'water') return fail(t === Cell.Land || t === Cell.Beach ? '桥要架在河水上' : '这里不能架桥');
          if (place === 'beach') return fail('只能放在沙滩上');
          if (t === Cell.Water || t === Cell.Sea) return fail('不能放在水里');
          if (t === Cell.Beach) return fail('太靠近水边了');
          if (t === Cell.Rock) return fail('这里是山坡');
          return fail('这里不能放置');
        }
        if (need === Cell.Land && this.map.region[idx] > expansion) return fail('这片区域还没开发');
        const o = this.obj[idx];
        if (o && !(ignore && this.objList[o - 1].id === ignore.id)) return fail('这里已经有东西了');
        if (place === 'ground') {
          const g = this.ground[idx];
          if (g && !(ignore && this.groundList[g - 1].id === ignore.id)) return fail('这里已经铺了东西');
        }
      }
    }
    if (place === 'water') {
      const alongX = w >= d;
      const landish = (i: number, j: number) => !inGrid(i, j) ? false : (this.map.type[cellIndex(i, j)] === Cell.Land || this.map.type[cellIndex(i, j)] === Cell.Beach);
      if (alongX) {
        for (let j = z; j < z + d; j++) if (!landish(x - 1, j) || !landish(x + w, j)) return fail('桥的两端要接到岸上');
      } else {
        for (let i = x; i < x + w; i++) if (!landish(i, z - 1) || !landish(i, z + d)) return fail('桥的两端要接到岸上');
      }
    }
    return OK;
  }

  /** 找一个能放下的位置（用于“自动摆放”）；找不到返回 null */
  findSpot(item: ItemDef, expansion: number, r = 0, near?: [number, number]): [number, number] | null {
    const [w, d] = Grid.footprint(item, r);
    const cands: Array<[number, number]> = [];
    for (let j = 0; j <= GRID_N - d; j++) for (let i = 0; i <= GRID_N - w; i++) if (this.check(item, i, j, r, expansion).ok) cands.push([i, j]);
    if (!cands.length) return null;
    const cx = near ? near[0] : GRID_N / 2, cz = near ? near[1] : GRID_N / 2;
    cands.sort((a, b) => Math.hypot(a[0] + w / 2 - cx, a[1] + d / 2 - cz) - Math.hypot(b[0] + w / 2 - cx, b[1] + d / 2 - cz));
    return cands[0];
  }
}
