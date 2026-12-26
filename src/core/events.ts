// 极简事件总线：逻辑层通过它通知 UI / 3D 场景
type Handler = (p: unknown) => void;

class Bus {
  private m = new Map<string, Set<Handler>>();
  on(ev: string, fn: Handler): () => void {
    let set = this.m.get(ev);
    if (!set) { set = new Set(); this.m.set(ev, set); }
    set.add(fn);
    return () => { set?.delete(fn); };
  }
  emit(ev: string, p?: unknown) {
    const set = this.m.get(ev);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(p); } catch (e) { console.error('[bus]', ev, e); }
    }
  }
}

export const bus = new Bus();

export const EV = {
  save: 'save',               // 存档内容变化（任何）
  wallet: 'wallet',           // 资源变化
  xp: 'xp',                   // 经验/等级变化
  levelUp: 'levelUp',         // 升级 {level}
  reward: 'reward',           // 获得奖励 {coin,wood,... , reason}
  toast: 'toast',             // 提示 {text, icon, kind}
  habits: 'habits',           // 习惯/任务/打卡记录变化
  focus: 'focus',             // 专注状态变化（开始/暂停/阶段切换/结束）
  focusTick: 'focusTick',     // 专注计时刷新（每 ~250ms）
  focusDone: 'focusDone',     // 专注结算 {result}
  inventory: 'inventory',     // 仓库变化
  island: 'island',           // 当前岛屿/布局变化
  animals: 'animals',         // 动物状态变化
  growth: 'growth',           // 成就/委托/周挑战/星座等变化
  settings: 'settings',       // 设置变化
  testMode: 'testMode',       // 测试模式切换
  nav: 'nav',                 // 界面导航请求 {tab, ...}
  sound: 'sound',             // 播放音效 {name}（逻辑层不直接依赖音频模块）
  room: 'room',               // 进入 / 离开建筑室内：{id, room, level} | null
} as const;
