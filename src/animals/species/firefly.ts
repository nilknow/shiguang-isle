// 萤火虫：深色小甲虫，橙黄色前胸背板、大眼睛、短触角、合拢的鞘翅，头戴紫色小睡帽。
// 尾部灯笼是独立发光部件（glow）：idle 悬停时灯芯一伸一缩，尾灯一亮一暗；special 是“两短一长”的信号灯。
// 空中物种（夜行性）：以身体中心为原点。
import { sph, cone, tor, capsuleTube, type Kit } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { TAU, sm, sat, pulse, cpulse } from '../anim';

const shell = C.furBlack, wingCol = C.iceLight;
/** 尾灯最大伸出量：灯芯从深色尾壳里探出越多，看起来越亮 */
const LAMP = 0.022;

/** 左侧翅：外层硬鞘翅 + 内层薄翅（合拢时贴在腹背上） */
function wing(k: Kit) {
  k.add(sph(1, 12, 8), shell, { s: [0.082, 0.012, 0.038], p: [0.058, 0.006, -0.028], r: [0, 0.32, 0] }, { top: shade(shell, 0.24) });
  k.add(sph(1, 12, 8), wingCol, { s: [0.07, 0.004, 0.028], p: [0.066, -0.003, -0.034], r: [0, 0.42, 0] }, { top: C.white });
}

/** 左侧触角：短弯杆 + 小球 */
function antenna(k: Kit) {
  k.add(capsuleTube([[0, 0, 0], [0.01, 0.022, 0.01], [0.024, 0.034, 0.022]], 0.004, 4, 4), shell);
  k.add(sph(0.007, 6, 4), C.furDark, { p: [0.024, 0.034, 0.022] });
}

export default {
  id: 'firefly',
  name: '萤火虫',
  bio: '安安静静的小灯，总在别人需要的时候亮起来。',
  lines: ['天黑了别怕，我提着小灯陪你。', '我的光很小，但只为你一个人亮。', '慢一点也没关系，夜里路还长。', '你看，草丛里还有好多我的小伙伴。'],
  likes: ['露水', '夜来香', '月光'],
  kind: 'air',
  move: 'flutter',
  speed: 0.6,
  stride: 1,
  radius: 0.1,
  height: 0.15,
  habitat: 'hab_firefly_lamp',
  nocturnal: true,
  build(r) {
    r.part('body', null, [0, 0, 0], (k) => {
      // 深色胸部 + 橙黄色前胸背板（中间一块深色小斑）
      k.add(sph(1, 14, 10), shell, { s: [0.048, 0.046, 0.05], p: [0, 0, 0.02] }, { top: shade(shell, 0.18) });
      k.add(sph(1, 12, 8), C.gold, { s: [0.044, 0.038, 0.042], p: [0, 0.004, 0.04] }, { top: C.yellow });
      k.add(sph(1, 10, 6), shell, { s: [0.024, 0.026, 0.03], p: [0, 0.006, 0.052] }, { top: shade(shell, 0.15) });
    });
    r.part('tail', 'body', [0, -0.002, -0.025], (k) => {
      // 深色腹部 + 发暗的尾端套筒（用来遮住一部分灯笼）
      k.add(sph(1, 14, 10), shell, { s: [0.05, 0.044, 0.055], p: [0, -0.002, -0.035] }, { top: shade(shell, 0.15) });
      k.add(sph(1, 10, 6), shade(shell, -0.12), { s: [0.052, 0.046, 0.01], p: [0, -0.002, -0.052] });
      k.add(sph(1, 12, 8), shell, { s: [0.034, 0.031, 0.022], p: [0, -0.002, -0.078] }, { top: shade(shell, 0.1) });
    });
    r.part('lamp', 'tail', [0, -0.002, -0.088], (k) => {
      // 灯座（非发光，深色小环，跟着灯芯一起动）
      k.add(sph(1, 8, 6), shade(shell, -0.1), { s: [0.04, 0.036, 0.009], p: [0, 0, -0.004] });
      // 发光尾灯：饱满的外圈柔光 + 内芯亮黄（glow 通道，夜晚提亮）
      k.add(sph(1, 14, 10), C.candle, { s: [0.043, 0.039, 0.032], p: [0, 0, -0.022] }, { glow: true });
      k.add(sph(1, 12, 8), C.flame, { s: [0.03, 0.027, 0.024], p: [0, 0, -0.03] }, { glow: true, top: C.lantern });
    });
    r.part('head', 'body', [0, 0.004, 0.056], (k) => {
      // 深色小脑袋 + 奶油色小脸
      k.add(sph(1, 14, 10), shell, { s: [0.046, 0.044, 0.04], p: [0, 0.004, 0.024] }, { top: shade(shell, 0.2) });
      k.add(sph(1, 10, 8), C.furCream, { s: [0.032, 0.026, 0.022], p: [0, -0.004, 0.048] }, { top: C.white });
      k.add(sph(1, 8, 6), C.blush, { s: [0.013, 0.009, 0.006], p: [0.036, -0.004, 0.044], r: [0, 0.6, 0], mirror: true });
    });
    r.part('eyes', 'head', [0, 0.012, 0.056], (k) => {
      // 奶油色眼圈 + 黑亮眼珠 + 高光（深色脑袋上也能看清眼睛）
      k.add(sph(1, 12, 8), C.furCream, { s: [0.026, 0.032, 0.01], p: [0.027, 0, -0.004], mirror: true });
      k.add(sph(1, 12, 10), C.eye, { s: [0.02, 0.026, 0.014], p: [0.027, 0, 0.002], mirror: true });
      k.add(sph(0.007, 8, 6), C.white, { p: [0.021, 0.01, 0.014], mirror: true });
    });
    r.part('antL', 'head', [0.018, 0.034, 0.038], (k) => antenna(k), [-0.1, 0, -0.3]);
    r.part('antR', 'head', [-0.018, 0.034, 0.038], (k) => k.group({ s: [-1, 1, 1] }, () => antenna(k)), [-0.1, 0, 0.3]);
    r.part('hat', 'head', [0, 0.038, 0.016], (k) => {
      // 紫色尖顶小睡帽：卷边帽檐 + 帽筒 + 弯下的帽尖 + 黄色小绒球
      k.add(tor(0.03, 0.009, 6, 14), C.clothPurple, { p: [0, 0.002, 0], r: [Math.PI / 2 + 0.12, 0, 0] });
      k.add(cone(0.03, 0.052, 10), C.clothPurple, { p: [0, 0.028, 0] }, { top: shade(C.clothPurple, 0.25) });
      k.add(sph(1, 10, 6), C.clothPurple, { s: [0.015, 0.014, 0.03], p: [0, 0.052, -0.02], r: [0.5, 0, 0] }, { top: shade(C.clothPurple, 0.25) });
      k.add(sph(0.011, 8, 6), C.yellow, { p: [0, 0.06, -0.046] }, { top: C.lemon });
    }, [-0.16, 0, 0.08]);
    r.part('wingL', 'body', [0.028, 0.034, 0.012], (k) => wing(k), [0, 1.35, -0.15]);
    r.part('wingR', 'body', [-0.028, 0.034, 0.012], (k) => k.group({ s: [-1, 1, 1] }, () => wing(k)), [0, -1.35, 0.15]);
    r.part('legs', 'body', [0, -0.036, 0.02], (k) => {
      // 两对悬空的小细腿
      for (const z of [0.015, -0.02]) {
        k.add(capsuleTube([[0.02, 0, z], [0.03, -0.02, z + 0.004], [0.026, -0.034, z + 0.012]], 0.004, 4, 4), shell, { mirror: true });
        k.add(sph(0.006, 6, 4), C.furDark, { p: [0.026, -0.034, z + 0.014], mirror: true });
      }
    });
  },
  clips: {
    // 悬停待机：高频振翅，尾灯一呼一吸——灯芯从尾壳里探出就亮，缩回去就暗，尾巴跟着轻轻翘动
    idle(p, t) {
      const f = Math.sin(t * TAU * 8);
      const glow = sm(0, 1, 0.5 + 0.5 * Math.sin(t * 2.4 - 1.2));
      p.lift = 0.012 * Math.sin(t * 2.4) - 0.004 * f;
      p.pitch = -0.06 + 0.05 * Math.sin(t * 1.9 + 0.6);
      p.roll = 0.06 * Math.sin(t * 1.3);
      p.r('wingL', 0, -0.1, 0.45 + 0.55 * f); p.r('wingR', 0, 0.1, -0.45 - 0.55 * f);
      p.m('lamp', 0, 0, -LAMP * glow);
      p.r('tail', 0.16 * glow + 0.04 * Math.sin(t * 1.9), 0.1 * Math.sin(t * 1.6), 0);
      p.r('head', 0.04 * Math.sin(t * 2.1), 0.2 * Math.sin(t * 1.1), 0.08 * Math.sin(t * 2.6));
      p.r('antL', 0.1 * Math.sin(t * 4.6), 0, 0.1 * Math.sin(t * 2.7)); p.r('antR', 0.1 * Math.sin(t * 4.6 + 1), 0, -0.1 * Math.sin(t * 2.7));
      p.r('legs', 0.2 * Math.sin(t * 2.4 + 1), 0, 0.08 * Math.sin(t * 1.3));
    },
    // 飞行：身体前倾，鞘翅张开、薄翅按相位 ph 快速扇动（每步 3 次），尾灯随呼吸明灭
    move(p, t, ph) {
      const u = ph - Math.floor(ph);
      const f = Math.sin(TAU * ph * 3);
      const g = 0.55 + 0.45 * Math.sin(TAU * ph * 2);
      p.lift = 0.012 * Math.sin(TAU * ph * 2) - 0.005 * f;
      p.pitch = -0.22 + 0.06 * Math.sin(TAU * ph * 2);
      p.roll = 0.08 * Math.sin(TAU * u);
      p.r('wingL', 0, -0.9, 0.15 + 0.85 * f); p.r('wingR', 0, 0.9, -0.15 - 0.85 * f);
      p.m('lamp', 0, 0, -LAMP * g);
      p.r('tail', 0.1, 0.1 * Math.sin(TAU * u), 0);
      p.r('head', 0.12, 0.05 * Math.sin(TAU * u), 0);
      p.r('antL', -0.25, 0, 0.08 * f); p.r('antR', -0.25, 0, -0.08 * f);
      p.r('legs', 0.45 + 0.12 * f, 0, 0);
    },
    // 停在叶尖歇脚：鞘翅微张、薄翅半收慢慢扇，尾灯平稳地亮着，触角轻轻晃
    sit(p, t) {
      const br = Math.sin(t * 2);
      const f = Math.sin(t * TAU * 1.6);
      p.squash = 0.025 * br;
      p.lift = -0.018 + 0.004 * br;
      p.pitch = 0.02;
      p.r('wingL', 0, -0.45, 0.1 + 0.25 * f); p.r('wingR', 0, 0.45, -0.1 - 0.25 * f);
      p.m('lamp', 0, 0, -LAMP * (0.55 + 0.12 * Math.sin(t * 1.8)));
      p.r('head', 0.05 * br, 0.26 * Math.sin(t * 0.85), 0.08 * Math.sin(t * 1.4));
      p.r('antL', 0.12 * Math.sin(t * 3.2), 0, 0.12 * Math.sin(t * 2)); p.r('antR', 0.12 * Math.sin(t * 3.2 + 1), 0, -0.12 * Math.sin(t * 2));
      p.r('tail', 0.1, 0.14 * Math.sin(t * 1.6), 0);
      p.r('legs', 0.5, 0, 0);
    },
    // 停在叶子上睡觉：鞘翅合拢、闭眼、触角耷拉，尾灯熄到只剩一点微光，偶尔有气无力地闪一下
    sleep(p, t) {
      const br = Math.sin(t * 1.5);
      const flick = 0.06 + 0.3 * Math.max(0, Math.sin(t * 1.1)) ** 8;
      p.squash = -0.04 + 0.03 * br;
      p.pitch = 0.14;
      p.lift = -0.01 + 0.004 * br;
      p.blink = 1;
      p.m('lamp', 0, 0, -LAMP * flick);
      p.r('head', 0.32 + 0.03 * br, 0.14, 0.2);
      p.r('antL', 0.5, 0, -0.3); p.r('antR', 0.5, 0, 0.3);
      p.r('wingL', 0, 0.05, -0.06); p.r('wingR', 0, -0.05, 0.06);
      p.r('tail', -0.04, 0, 0);
      p.r('legs', 0.6, 0, 0);
    },
    // 吃东西：低头凑近露水，灯亮起来照着，翅膀半张慢慢扇，小脚轻踩
    eat(p, t) {
      const s = Math.sin(t * 5.5);
      p.pitch = 0.26 + 0.05 * s;
      p.lift = 0.008 * Math.sin(t * 5.5 + 0.5);
      p.m('lamp', 0, 0, -LAMP * (0.72 + 0.28 * Math.sin(t * 3.6)));
      p.r('wingL', 0, -0.7, 0.2 + 0.18 * Math.sin(t * 6.5)); p.r('wingR', 0, 0.7, -0.2 - 0.18 * Math.sin(t * 6.5));
      p.r('head', 0.42 + 0.12 * s, 0.1 * Math.sin(t * 2.2), 0.08 * Math.sin(t * 3.1));
      p.r('antL', 0.25 * Math.sin(t * 11), 0, 0.15 * Math.sin(t * 8)); p.r('antR', 0.25 * Math.sin(t * 11 + 1.2), 0, -0.15 * Math.sin(t * 8));
      p.r('tail', 0.06 + 0.1 * s, 0.12 * Math.sin(t * 5.5), 0);
      p.r('legs', 0.5 + 0.15 * s, 0, 0);
    },
    // 开心：尾灯开到最亮，张翅绕圈飞舞、上下雀跃
    happy(p, t) {
      const f = Math.sin(t * TAU * 10);
      p.lift = 0.03 + 0.028 * Math.abs(Math.sin(t * 5)) + 0.004 * f;
      p.roll = 0.3 * Math.sin(t * 5);
      p.pitch = -0.1 + 0.12 * Math.sin(t * 5 + 1);
      p.m('lamp', 0, 0, -LAMP * (0.88 + 0.12 * Math.sin(t * 14)));
      p.r('wingL', 0, -0.9, 0.15 + 0.85 * f); p.r('wingR', 0, 0.9, -0.15 - 0.85 * f);
      p.r('head', -0.06, 0, 0.24 * Math.sin(t * 5));
      p.r('antL', 0.3 * f, 0, 0.2 * Math.sin(t * 10)); p.r('antR', 0.3 * f, 0, -0.2 * Math.sin(t * 10));
      p.r('tail', 0.2 + 0.12 * Math.sin(t * 10), 0.3 * Math.sin(t * 5), 0);
      p.r('legs', 0.2 * Math.sin(t * 10), 0, 0.2 * Math.sin(t * 5));
    },
    // 说话：一边悬停一边点动，尾灯跟着语调一闪一闪，脑袋歪来歪去
    talk(p, t) {
      const f = Math.sin(t * TAU * 8);
      const nod = Math.sin(t * 9) * sm(0, 0.3, t);
      p.lift = 0.01 * Math.sin(t * 3) + 0.004 * f;
      p.pitch = -0.05 + 0.08 * nod;
      p.m('lamp', 0, 0, -LAMP * (0.5 + 0.5 * Math.sin(t * 6)));
      p.r('wingL', 0, -0.1, 0.45 + 0.55 * f); p.r('wingR', 0, 0.1, -0.45 - 0.55 * f);
      p.r('head', 0.12 * nod, 0.15 * Math.sin(t *2.6), 0.2 * Math.sin(t * 3.6));
      p.r('antL', 0.2 * nod, 0, 0.2 * Math.sin(t * 7)); p.r('antR', 0.2 * nod, 0, -0.2 * Math.sin(t * 7 + 1));
      p.r('tail', 0.06 * nod, 0.2 * Math.sin(t * 4.5), 0);
      p.r('legs', 0.25 * Math.sin(t * 4.5), 0, 0);
    },
    // 招牌动作：信号灯——悬停在空中，尾灯按“两短一长”的节奏明灭，每次亮起身体轻轻上扬、尾巴翘起，像在打暗号
    special(p, t) {
      const f = Math.sin(t * TAU * 7);
      const cyc = (t * 0.55) % 1;
      const b = sat(cpulse(0.04, 0.16, cyc, 0.03) + cpulse(0.24, 0.36, cyc, 0.03) + pulse(0.5, 0.9, cyc, 0.05));
      p.lift = 0.016 + 0.012 * b + 0.004 * f;
      p.pitch = -0.1 - 0.1 * b;
      p.roll = 0.06 * Math.sin(t * 1.7);
      p.m('lamp', 0, 0, -LAMP * b);
      p.r('tail', 0.06 + 0.22 * b, 0, 0);
      p.r('wingL', 0, -0.15, 0.5 + 0.55 * f); p.r('wingR', 0, 0.15, -0.5 - 0.55 * f);
      p.r('head', 0.08 * b, 0.12 * Math.sin(t * 1.3), 0.1 * Math.sin(t * 1.7));
      p.r('antL', -0.2 * b, 0, 0.15 * Math.sin(t * 5)); p.r('antR', -0.2 * b, 0, -0.15 * Math.sin(t * 5));
      p.r('legs', 0.35 + 0.15 * b, 0, 0);
    },
  },
} satisfies SpeciesDef;
