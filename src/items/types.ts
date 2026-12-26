import type { Kit } from '../gfx/geo';

/** 资源种类：金币、木材、石材、果蔬、星光 */
export type Res = 'coin' | 'wood' | 'stone' | 'food' | 'star';
export type Price = Partial<Record<Res, number>>;

export type ItemCat = 'flower' | 'plant' | 'tree' | 'path' | 'building' | 'water' | 'furniture' | 'decor' | 'nature' | 'habitat' | 'rare';
export type IslandId = 'meadow' | 'maple' | 'frost';
/** 可放置的地块类型：陆地 / 沙滩 / 水面（桥）/ 地面层（道路、水池等贴地物） */
export type PlaceOn = 'land' | 'beach' | 'water' | 'ground';
/** 获取途径 */
export type ItemSource = 'shop' | 'focus' | 'greenhouse' | 'expedition' | 'achievement' | 'animal' | 'event' | 'codex';

export interface ItemDef {
  id: string;
  /** 中文名 */
  name: string;
  cat: ItemCat;
  /** 一句话描述，带点生活气息 */
  desc: string;
  /** 占地 [宽(x), 深(z)]，单位：格 */
  size: [number, number];
  /** 商店价格；非卖品留空 */
  price?: Price;
  /** 稀有度 1 普通 / 2 优良 / 3 稀有 / 4 传说 */
  rarity: 1 | 2 | 3 | 4;
  /** 专属岛屿（缺省 = 通用） */
  island?: IslandId;
  /** 正常模式下需要的岛屿等级 */
  level?: number;
  /** 主要获取途径（默认 shop） */
  source?: ItemSource;
  /** 放置类型（默认 land） */
  place?: PlaceOn;
  /** 模型拼装函数 */
  build: (k: Kit) => void;
  /** 功能建筑 id（如 study / greenhouse / cafe / observatory）：可进入、有等级 */
  functional?: string;
  /** 升级外观（功能建筑 2、3 级） */
  buildLevel?: (k: Kit, level: number) => void;
}

export const CAT_NAMES: Record<ItemCat, string> = {
  flower: '花卉', plant: '绿植', tree: '树木', path: '道路铺装', building: '房屋建筑', water: '桥梁水景',
  furniture: '户外家具', decor: '庭院装饰', nature: '自然景观', habitat: '动物栖息地', rare: '稀有珍藏',
};
export const RARITY_NAMES = ['', '普通', '优良', '稀有', '传说'];
export const RARITY_COLORS = ['', '#8a9a8a', '#4f9fd8', '#a678e8', '#f0a63a'];
