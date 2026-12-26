// 房间注册表：目录下的每个 <id>.ts 默认导出一个房间工厂，自动注册（新增房间只需加文件）
import type { Room, RoomId } from './types';

export type RoomFactory = () => Room;
export const ROOM_IDS: RoomId[] = ['study', 'greenhouse', 'cafe', 'observatory'];

// 只收房间模块：排除预览入口（它在模块顶层直接操作 DOM，不能被主应用加载）
const mods = import.meta.glob(['./*.ts', '!./preview.ts', '!./index.ts'], { eager: true }) as Record<string, { default?: RoomFactory } | undefined>;
const factories = new Map<string, RoomFactory>();
for (const [path, m] of Object.entries(mods)) {
  const id = path.replace('./', '').replace('.ts', '');
  if (m?.default && (ROOM_IDS as string[]).includes(id)) factories.set(id, m.default);
}
export const hasRoom = (id: string): id is RoomId => factories.has(id);
export function createRoom(id: RoomId): Room {
  const f = factories.get(id);
  if (!f) throw new Error('房间尚未实现: ' + id);
  return f();
}
