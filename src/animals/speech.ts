// 小动物的名字池、台词与互动短句（纯数据 + 小工具）
import type { SpeciesDef } from './types';

/** 每个物种的可爱名字池（随机取一个，可在面板里改名） */
export const NAME_POOL: Record<string, string[]> = {
  rabbit: ['团团', '糯米', '雪球', '跳跳', '奶糖'],
  butterfly: ['小橙', '翩翩', '花间', '点点', '彩彩'],
  bird: ['啾啾', '豆豆', '小蓝', '啁啁', '风铃'],
  duck: ['嘎嘎', '小黄', '悠悠', '扁扁', '水手'],
  penguin: ['摇摇', '雪团', '小企', '冰棍', '咕噜'],
  owl: ['咕咕', '夜眼', '阿木', '圆圆', '守夜'],
  bee: ['嗡嗡', '小蜜', '花匠', '琥珀', '糖糖'],
  firefly: ['灯灯', '微光', '小星', '萤萤', '夜灯'],
  dog: ['柴柴', '阿旺', '土豆', '豆包', '小忠'],
  cat: ['橘子', '年糕', '喵喵', '团子', '懒懒'],
  fox: ['阿栗', '枫枫', '火尾', '小狐', '红叶'],
  squirrel: ['果果', '松松', '橡子', '蹦蹦', '栗子'],
  seal: ['团雪', '拍拍', '圆滚', '小海', '泡泡'],
  reindeer: ['铃铛', '阿角', '雪铃', '苔苔', '温温'],
};
const FALLBACK = ['小家伙', '毛球', '豆豆', '团子', '小可爱'];

const lastPick = new Map<string, string>();

/** 从物种的名字池里随机取一个不和 taken 冲突的名字；池子用完就加数字后缀 */
export function pickName(species: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const pool = NAME_POOL[species] ?? FALLBACK;
  const free = pool.filter((n) => !used.has(n) && n !== lastPick.get(species));
  if (free.length) {
    const n = free[Math.floor(Math.random() * free.length)];
    lastPick.set(species, n);
    return n;
  }
  const alt = pool.filter((n) => !used.has(n));
  if (alt.length) return alt[0];
  const base = pool[Math.floor(Math.random() * pool.length)];
  for (let i = 2; i < 100; i++) if (!used.has(base + i)) return base + i;
  return base + Math.floor(Math.random() * 1000);
}

/** 聊天时随机说一句物种台词 */
export function speakLine(def: SpeciesDef): string {
  const lines = def.lines;
  if (!lines.length) return '今天也很开心。';
  return lines[Math.floor(Math.random() * lines.length)];
}

/** 互动时的短句（不是聊天时用的随机台词） */
export const ACT_LINES = {
  pet: ['好舒服呀……', '再摸摸这里嘛。', '嘿嘿，好痒。', '就这样待一会儿吧。'],
  feed: ['啊呜啊呜，好好吃！', '谢谢你，我吃得饱饱的。', '这个味道真不错！'],
  feedLiked: (fav: string) => '是' + fav + '！我最喜欢了！',
  play: ['再来一次！', '今天玩得真开心！', '和你一起玩最棒了。'],
  morning: ['早安！今天也要开心哦。', '新的一天，从打个招呼开始。'],
};

export const pickFrom = (arr: string[]): string => arr[Math.floor(Math.random() * arr.length)];

/** 面板和提示里用的物种图标 */
export const SPECIES_ICON = 'animals';
