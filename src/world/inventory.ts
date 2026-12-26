// 仓库：物品数量增减与战利品发放
import { bus, EV } from '../core/events';
import { S, markDirty } from '../core/store';
import type { Price } from '../core/save';
import { gain } from '../core/economy';
import { getItem } from '../items/catalog';

export const invCount = (item: string) => S.inventory[item] ?? 0;

export function addInventory(item: string, n = 1) {
  if (n <= 0) return;
  S.inventory[item] = invCount(item) + n;
  bus.emit(EV.inventory);
  markDirty();
}
export function removeInventory(item: string, n = 1): boolean {
  if (invCount(item) < n) return false;
  S.inventory[item] -= n;
  if (S.inventory[item] <= 0) delete S.inventory[item];
  bus.emit(EV.inventory);
  markDirty();
  return true;
}

export interface Loot { price?: Price; items?: Record<string, number>; reason?: string; quiet?: boolean }
/** 发放奖励：资源 + 物品。物品会弹出“获得 xxx ×n”提示 */
export function grantLoot(loot: Loot) {
  if (loot.price) gain(loot.price, loot.reason);
  if (loot.items) {
    const names: string[] = [];
    for (const [id, n] of Object.entries(loot.items)) {
      if (n <= 0) continue;
      addInventory(id, n);
      names.push((getItem(id)?.name ?? SEED_NAMES[id] ?? id) + (n > 1 ? ' ×' + n : ''));
    }
    if (names.length && !loot.quiet) bus.emit(EV.toast, { text: '获得 ' + names.join('、'), icon: '🎁', kind: 'loot' });
  }
}
export const SEED_NAMES: Record<string, string> = { seed_flower: '花种', seed_tree: '树苗', seed_rare: '稀有种子' };
