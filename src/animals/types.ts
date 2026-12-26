// 物种定义
import type { IslandId } from '../items/types';
import type { RigBuilder } from './rig';
import type { Clip } from './anim';

/** 移动方式：蹦跳 / 行走 / 摇摆行走 / 飞行 / 扑翅 / 游泳 */
export type MoveStyle = 'hop' | 'walk' | 'waddle' | 'fly' | 'flutter' | 'swim';

export interface SpeciesDef {
  id: string;
  /** 中文名 */
  name: string;
  /** 一句话性格 */
  bio: string;
  /** 喜欢的话题（聊天时随机说） */
  lines: string[];
  /** 喜欢的食物 */
  likes: string[];
  /** 活动空间：地面 / 空中 / 水面 */
  kind: 'ground' | 'air' | 'water';
  move: MoveStyle;
  /** 移动速度（格/秒） */
  speed: number;
  /** 一个动作周期（一步/一跳/一次振翅）前进的距离；原地动作可填 1 */
  stride: number;
  /** 避让半径（格） */
  radius: number;
  /** 身高（格），用于头顶气泡与相机定位 */
  height: number;
  /** 吸引它来安家的栖息地物品 id */
  habitat: string;
  /** 专属岛屿（缺省 = 任意岛） */
  island?: IslandId;
  /** 夜行性（白天睡觉、夜晚活跃） */
  nocturnal?: boolean;
  /** 建模：声明部件树 */
  build: (r: RigBuilder) => void;
  /** 动作片段：必须包含 idle 与 move；可选 sit / sleep / eat / happy / talk / special */
  clips: Record<string, Clip>;
}
