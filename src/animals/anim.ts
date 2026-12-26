// 动物动画：过程式动作片段（clip）+ 交叉淡入 + 自动眨眼 + 头部注视。
// 片段是纯函数：给定姿势对象 p、片段内时间 t（秒）、移动相位 ph（已走过的步数/跳数），写入各关节的旋转偏移。
import type { AnimalModel } from './rig';

export type Clip = (p: Pose, t: number, ph: number) => void;

export const TAU = Math.PI * 2;
export const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** 平滑阶跃：x 从 a 到 b 时结果从 0 平滑变到 1 */
export const sm = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 0→1→0 的平滑脉冲：x 在 [a,b] 内为 1，两端各用 w 的宽度淡入淡出 */
export const pulse = (a: number, b: number, x: number, w = 0.1) => sm(a, a + w, x) * (1 - sm(b - w, b, x));
/** 周期的脉冲：u 为 0~1 的周期相位，在 [a,b] 内为 1 */
export const cpulse = (a: number, b: number, u: number, w = 0.08) => pulse(a, b, u, w);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** 一个姿势：各关节相对静止姿态的旋转/位移偏移 + 整体通道 */
export class Pose {
  readonly rot: Float32Array;
  readonly pos: Float32Array;
  /** 整体抬起高度（跳起、飞行起伏） */
  lift = 0;
  /** 整体俯仰（负值 = 抬头/前身上扬） */
  pitch = 0;
  /** 整体侧倾 */
  roll = 0;
  /** 纵向挤压（-0.2 = 压扁 20%，0 = 不变；横向会等体积补偿） */
  squash = 0;
  /** 闭眼程度 0~1 */
  blink = 0;
  private readonly index: Map<string, number>;
  private warned = new Set<string>();

  constructor(index: Map<string, number>, n: number) {
    this.index = index;
    this.rot = new Float32Array(n * 3);
    this.pos = new Float32Array(n * 3);
  }

  /** 设置某关节的旋转偏移（欧拉角，弧度） */
  r(name: string, x = 0, y = 0, z = 0): this {
    const o = this.slot(name);
    if (o < 0) return this;
    this.rot[o] = x; this.rot[o + 1] = y; this.rot[o + 2] = z;
    return this;
  }
  /** 在已有旋转偏移上叠加 */
  add(name: string, x = 0, y = 0, z = 0): this {
    const o = this.slot(name);
    if (o < 0) return this;
    this.rot[o] += x; this.rot[o + 1] += y; this.rot[o + 2] += z;
    return this;
  }
  /** 设置某关节的位移偏移 */
  m(name: string, x = 0, y = 0, z = 0): this {
    const o = this.slot(name);
    if (o < 0) return this;
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
    return this;
  }
  private slot(name: string): number {
    const i = this.index.get(name);
    if (i === undefined) {
      if (!this.warned.has(name)) { this.warned.add(name); console.warn('[anim] 动作引用了不存在的关节:', name); }
      return -1;
    }
    return i * 3;
  }
  clear(): this {
    this.rot.fill(0); this.pos.fill(0);
    this.lift = 0; this.pitch = 0; this.roll = 0; this.squash = 0; this.blink = 0;
    return this;
  }
  copy(o: Pose): this {
    this.rot.set(o.rot); this.pos.set(o.pos);
    this.lift = o.lift; this.pitch = o.pitch; this.roll = o.roll; this.squash = o.squash; this.blink = o.blink;
    return this;
  }
  /** this = a 与 b 按 k 混合 */
  mix(a: Pose, b: Pose, k: number): this {
    const kr = 1 - k;
    for (let i = 0; i < this.rot.length; i++) { this.rot[i] = a.rot[i] * kr + b.rot[i] * k; this.pos[i] = a.pos[i] * kr + b.pos[i] * k; }
    this.lift = a.lift * kr + b.lift * k;
    this.pitch = a.pitch * kr + b.pitch * k;
    this.roll = a.roll * kr + b.roll * k;
    this.squash = a.squash * kr + b.squash * k;
    this.blink = a.blink * kr + b.blink * k;
    return this;
  }
}

/** 约定：物种至少提供 idle 与 move 两个片段；可选 sit / sleep / eat / happy / talk / special */
export class Animator {
  clip = 'idle';
  /** 当前片段已播放的时间（秒） */
  time = 0;
  /** 移动相位：已走过的步数 / 跳数 / 振翅周期（由位移驱动，脚不打滑） */
  phase = 0;
  /** 头部注视目标（相对身体前方，弧度）：yaw 左右、pitch 上下（负值抬头） */
  lookYaw = 0;
  lookPitch = 0;
  private readonly from: Pose;
  private readonly to: Pose;
  private readonly out: Pose;
  private k = 1;
  private fade = 0.25;
  private blinkAt = 1.5;
  private blinkT = 0;
  private lookY = 0;
  private lookP = 0;

  constructor(readonly model: AnimalModel, readonly clips: Record<string, Clip>) {
    const n = model.joints.length;
    this.from = new Pose(model.index, n);
    this.to = new Pose(model.index, n);
    this.out = new Pose(model.index, n);
  }

  has(name: string) { return !!this.clips[name]; }

  /** 切换动作片段（fade 秒内从上一个姿势平滑过渡） */
  play(name: string, fade = 0.25) {
    if (!this.clips[name]) name = 'idle';
    if (name === this.clip) return;
    this.from.copy(this.out);
    this.k = 0;
    this.fade = Math.max(0.001, fade);
    this.clip = name;
    this.time = 0;
  }

  /** 立即摆出某片段在 t 时刻（相位 ph）的姿势，不做过渡（预览、截图用） */
  sample(name: string, t: number, ph = 0) {
    if (!this.clips[name]) name = 'idle';
    this.clip = name;
    this.time = t;
    this.phase = ph;
    this.k = 1;
    this.out.clear();
    this.clips[name]?.(this.out, t, ph);
    this.apply(this.out, this.out.blink);
  }

  /**
   * @param dt 帧间隔（秒）
   * @param dist 本帧前进的距离（世界单位）；配合 stride 让步伐与位移同步
   * @param stride 一个动作周期前进的距离
   */
  update(dt: number, dist = 0, stride = 1) {
    this.time += dt;
    this.phase += dist / Math.max(1e-3, stride);
    this.to.clear();
    this.clips[this.clip]?.(this.to, this.time, this.phase);
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / this.fade);
      const e = this.k * this.k * (3 - 2 * this.k);
      this.out.mix(this.from, this.to, e);
    } else this.out.copy(this.to);

    this.blinkAt -= dt;
    if (this.blinkAt <= 0) { this.blinkT = 0.13; this.blinkAt = 2 + Math.random() * 3.5; }
    let blink = this.out.blink;
    if (this.blinkT > 0) { this.blinkT -= dt; blink = Math.max(blink, 1); }

    const s = 1 - Math.exp(-dt * 7);
    this.lookY += (this.lookYaw - this.lookY) * s;
    this.lookP += (this.lookPitch - this.lookP) * s;
    this.apply(this.out, blink);
  }

  private apply(p: Pose, blink: number) {
    const m = this.model;
    m.pivot.position.y = p.lift;
    m.pivot.rotation.set(p.pitch, 0, p.roll);
    const sy = Math.max(0.3, 1 + p.squash);
    const sxz = 1 / Math.sqrt(sy);
    m.pivot.scale.set(sxz, sy, sxz);
    const head = m.index.get('head');
    for (let i = 0; i < m.joints.length; i++) {
      const j = m.joints[i], o = i * 3;
      let rx = m.restRot[o] + p.rot[o], ry = m.restRot[o + 1] + p.rot[o + 1];
      const rz = m.restRot[o + 2] + p.rot[o + 2];
      if (i === head) { ry += this.lookY; rx += this.lookP; }
      j.rotation.set(rx, ry, rz);
      j.position.set(m.restPos[o] + p.pos[o], m.restPos[o + 1] + p.pos[o + 1], m.restPos[o + 2] + p.pos[o + 2]);
    }
    const e = m.index.get('eyes');
    if (e !== undefined) m.joints[e].scale.y = 1 - 0.92 * sat(blink);
  }
}
