// 物品目录：注册表 + 几何缓存 + 缩略图缓存。
import { Kit, hashStr } from '../gfx/geo';
import type { ItemGeo } from '../gfx/geo';
import { getThumbRenderer } from '../gfx/thumb';
import type { ItemDef, ItemCat, IslandId } from './types';

const map = new Map<string, ItemDef>();
const geoCache = new Map<string, ItemGeo>();
const thumbCache = new Map<string, string>();

export function registerItems(defs: ItemDef[]) {
  for (const d of defs) {
    if (map.has(d.id)) console.warn('[catalog] 重复的物品 id:', d.id);
    map.set(d.id, d);
  }
}

export const getItem = (id: string): ItemDef | undefined => map.get(id);
export const allItems = (): ItemDef[] => [...map.values()];
export const itemsByCat = (cat: ItemCat): ItemDef[] => allItems().filter((d) => d.cat === cat);
export const itemsForIsland = (island: IslandId): ItemDef[] => allItems().filter((d) => !d.island || d.island === island);

/** 构建（或取缓存）物品几何体 */
export function itemGeo(id: string): ItemGeo {
  let g = geoCache.get(id);
  if (!g) {
    const def = map.get(id);
    if (!def) throw new Error('未知物品: ' + id);
    const k = new Kit(hashStr(id));
    def.build(k);
    g = k.build();
    geoCache.set(id, g);
  }
  return g;
}

/** 功能建筑的升级外观（level>0 时优先使用 buildLevel） */
export function itemGeoLevel(id: string, level = 0): ItemGeo {
  if (!level) return itemGeo(id);
  const key = id + '@' + level;
  let g = geoCache.get(key);
  if (!g) {
    const def = map.get(id);
    if (!def) throw new Error('未知物品: ' + id);
    const k = new Kit(hashStr(id) + level * 131);
    (def.buildLevel ?? def.build)(k, level);
    g = k.build();
    geoCache.set(key, g);
  }
  return g;
}

/** 物品缩略图（PNG dataURL，带缓存） */
export function itemThumb(id: string): string {
  let t = thumbCache.get(id);
  if (t === undefined) {
    const def = map.get(id);
    t = '';
    if (def) {
      try { t = getThumbRenderer().render(itemGeo(id)); } catch (e) { console.warn('[thumb] 渲染失败', id, e); }
    }
    thumbCache.set(id, t);
  }
  return t;
}

/** 统计模型复杂度（调试用） */
export function geoStats(id: string) {
  const g = itemGeo(id);
  return { verts: g.main.attributes.position.count, glow: g.glow ? g.glow.attributes.position.count : 0 };
}
