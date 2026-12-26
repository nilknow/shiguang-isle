// 面板注册表：左侧导航的每一项对应一个面板工厂
import type { World } from '../../world/scene';
import type { PlacementController } from '../../world/placement';
import type { RoomId } from '../../rooms/types';
import { habitsPanel } from './habits';
import { focusPanel } from './focus';
import { buildPanel } from './build';
import { animalsPanel } from './animals';
import { buildingsPanel } from './buildings';
import { growthPanel } from './growth';
import { codexPanel } from './codex';
import { statsPanel } from './stats';
import { settingsPanel } from './settings';

/** 界面上下文：面板通过它与应用的其它部分交互 */
export interface AppCtx {
  world: World;
  placement: PlacementController;
  /** 打开面板（null = 关闭，回到纯岛屿视图） */
  openPanel(id: PanelId | null): void;
  panelId(): PanelId | null;
  /** 进入 / 离开建筑室内 */
  openRoom(id: RoomId): void;
  closeRoom(): void;
  roomId(): RoomId | null;
  /** 打开建造面板并定位到某个物品（商店或仓库） */
  openBuild(item?: string): void;
  /** 切换测试模式（带确认弹窗） */
  toggleTestMode(): Promise<void>;
}

export interface Panel {
  el: HTMLElement;
  /** 数据变化时刷新内容 */
  refresh?(): void;
  /** 关闭时清理（取消事件订阅等） */
  destroy?(): void;
}
export type PanelFactory = (ctx: AppCtx) => Panel;

export type PanelId = 'habits' | 'focus' | 'build' | 'animals' | 'buildings' | 'growth' | 'codex' | 'stats' | 'settings';

export const PANELS: Record<PanelId, { title: string; icon: string; make: PanelFactory }> = {
  habits: { title: '习惯与任务', icon: 'habits', make: habitsPanel },
  focus: { title: '专注', icon: 'focus', make: focusPanel },
  build: { title: '建造与装扮', icon: 'build', make: buildPanel },
  animals: { title: '小动物', icon: 'animals', make: animalsPanel },
  buildings: { title: '建筑与岛屿', icon: 'buildings', make: buildingsPanel },
  growth: { title: '成长与成就', icon: 'growth', make: growthPanel },
  codex: { title: '图鉴', icon: 'codex', make: codexPanel },
  stats: { title: '统计与回顾', icon: 'stats', make: statsPanel },
  settings: { title: '设置', icon: 'settings', make: settingsPanel },
};
