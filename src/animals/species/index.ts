// 物种注册表：目录下的每个 *.ts 文件默认导出一个物种定义，自动注册（新增物种只需加文件）
import { defineSpecies } from '../rig';
import type { SpeciesDef } from '../types';

// 排除本文件自身：生产构建会把所有模块内联进同一作用域，自引用会得到 undefined
const mods = import.meta.glob(['./*.ts', '!./index.ts'], { eager: true }) as Record<string, { default?: SpeciesDef } | undefined>;

export const SPECIES: SpeciesDef[] = Object.values(mods)
  .filter((m): m is { default?: SpeciesDef } => !!m)
  .map((m) => m.default)
  .filter((d): d is SpeciesDef => !!d)
  .sort((a, b) => a.id.localeCompare(b.id));

const byId = new Map<string, SpeciesDef>();
for (const s of SPECIES) {
  if (byId.has(s.id)) console.warn('[animals] 重复的物种 id:', s.id);
  byId.set(s.id, s);
  defineSpecies(s.id, s.build);
}

export const getSpecies = (id: string): SpeciesDef | undefined => byId.get(id);
