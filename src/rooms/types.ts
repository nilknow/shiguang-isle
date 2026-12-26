// 室内场景（可进入的功能建筑内部）接口。
// 每个房间是一个独立的 3D 小场景：剖面视角（不建朝向镜头的墙和天花板），与岛屿共用同一套材质、调色板与 Kit 工具。
import type * as THREE from 'three';
import type { V3 } from '../gfx/geo';

export type RoomId = 'study' | 'greenhouse' | 'cafe' | 'observatory';

export interface Room {
  id: RoomId;
  /** 中文名 */
  name: string;
  /**
   * 房间整体。原点 = 地板中心，y=0 是地板表面。
   * 相机默认从 +Z 方向斜向下看：后墙在 -Z，两侧墙在 ±X，朝镜头一侧敞开。
   */
  group: THREE.Group;
  /** 室内相机建议（房间局部坐标） */
  camera: { pos: V3; target: V3; fov: number };
  /** 命名位置（房间局部坐标）：交互热点、动物站位等 */
  spots: Record<string, V3>;
  /** 每帧调用。night：0 白天 ~ 1 夜晚（房间据此调灯光；发光材质由全局 setNight 驱动） */
  update(dt: number, t: number, night: number): void;
  /** 建筑等级 1~3（等级越高，装饰越多） */
  setLevel(level: number): void;
  /** 预览页用：从 URL 参数设置状态（?focus=0.6&plant=5 …） */
  debug?(q: URLSearchParams): void;
  /** 释放几何体等资源（切换房间时调用） */
  dispose?(): void;
}

// ---------------------------------------------------------------- 书房
export interface StudyRoom extends Room {
  /** 正在专注：progress 0~1（桌上的“专注幼苗”实时生长）；null = 没有专注，盆里只有土。paused 时生长暂停并轻轻摇晃 */
  setFocus(progress: number | null, paused: boolean): void;
  /** 书房里的“专注盆栽”：stage 1~10（累计专注分钟决定的成长阶段），progress 0~1（到下一阶段的进度） */
  setPlant(stage: number, progress: number): void;
  /** 书架：累计完成的专注次数（决定书的数量与配色丰富度） */
  setBooks(sessions: number): void;
}

// ---------------------------------------------------------------- 花房
export type SeedKind = 'flower' | 'tree' | 'rare';
export interface GreenhouseRoom extends Room {
  /** 花盆 i（0~2）：seed 为 null 表示空盆；grow 0~1 生长进度；ready 表示成熟可收获（会发光/摇摆提示） */
  setPot(i: number, seed: SeedKind | null, grow: number, ready: boolean): void;
  /** 浇水动画（约 1.5 秒） */
  water(i: number): void;
  /** 温室里飞舞的蝴蝶/蜜蜂数量 0~6 */
  setCritters(n: number): void;
}

// ---------------------------------------------------------------- 咖啡馆
export interface CafeRoom extends Room {
  /** 客人的座位（4 个）：动物模型由外部放在这里，房间只提供位置 */
  seats: Array<{ pos: V3; rotY: number }>;
  /** 吧台后的咖啡师站位 */
  counter: { pos: V3; rotY: number };
  /** 煮咖啡动画（蒸汽、咖啡机抖动，约 3 秒） */
  brew(): void;
  /** 桌上已端上的餐点数量 0~4 */
  setServed(n: number): void;
  /** 小费罐里的金币数（影响罐里金币的多少） */
  setTips(coins: number): void;
}

// ---------------------------------------------------------------- 观星室
export interface ConstellationView { id: string; name: string; lit: number; total: number }
export interface ObservatoryRoom extends Room {
  /** 星座列表：lit 已点亮的星数，total 总星数。星的位置由房间按 id 用固定造型决定 */
  setConstellations(list: ConstellationView[]): void;
  /** 望远镜转向某个星座（id 为 null 时回正）；progress 0~1 是转向动画进度 */
  lookAt(id: string | null, progress?: number): void;
}
