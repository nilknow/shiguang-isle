// 建筑玩法（花房 / 咖啡馆 / 观星室）与室内房间桥接的注册入口。
// main.ts 已 import 本文件：这里完成订阅初始化，并暴露调试入口 window.__sgGame。
import * as greenhouse from './greenhouse';
import * as cafe from './cafe';
import * as observatory from './observatory';
import * as rooms from './rooms';

greenhouse.startGreenhouse();
rooms.startRooms();

export { greenhouse, cafe, observatory, rooms };

export const game = { greenhouse, cafe, observatory, rooms };

if (typeof window !== 'undefined') {
  (window as unknown as { __sgGame?: typeof game }).__sgGame = game;
}
