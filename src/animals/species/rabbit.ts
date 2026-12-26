// 兔子：圆滚滚的奶油色小兔，系着红围巾。示范物种（地面蹦跳）。
import { sph, cap, tor } from '../../gfx/geo';
import { C } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { sm, sat, cpulse } from '../anim';

const fur = C.furCream, white = C.furWhite, tan = C.furTan, pink = C.pinkEar;

export default {
  id: 'rabbit',
  name: '兔子',
  bio: '好奇心旺盛，一有动静就竖起耳朵。',
  lines: ['今天的草叶上有露水吗？', '我刚才数了数，一共有七朵云。', '慢慢来，蹦得再远也是一步一步。', '你专注的时候，我在旁边啃胡萝卜。'],
  likes: ['胡萝卜', '蒲公英', '苹果'],
  kind: 'ground',
  move: 'hop',
  speed: 1.15,
  stride: 0.55,
  radius: 0.26,
  height: 0.8,
  habitat: 'hab_bunny_hutch',
  build(r) {
    r.part('body', null, [0, 0.21, 0], (k) => {
      k.add(sph(1, 24, 16), fur, { s: [0.17, 0.165, 0.235], p: [0, 0, -0.02] }, { top: white, ao: 0.2 });
      k.add(sph(1, 16, 12), white, { s: [0.125, 0.125, 0.12], p: [0, -0.04, 0.115] });
      // 红围巾：一圈 + 结 + 两条垂下的带子
      k.add(tor(0.108, 0.03, 10, 22), C.clothRed, { p: [0, 0.128, 0.118], r: [-0.86, 0, 0] });
      k.add(sph(0.032, 10, 8), C.clothRed, { p: [0.075, 0.1, 0.2] });
      k.add(cap(0.02, 0.05, 8), C.clothRed, { p: [0.092, 0.05, 0.215], r: [0.25, 0, -0.35] });
      k.add(cap(0.018, 0.035, 8), C.clothRed, { p: [0.062, 0.055, 0.225], r: [0.3, 0, 0.15] });
    });
    r.part('head', 'body', [0, 0.13, 0.14], (k) => {
      k.add(sph(1, 24, 16), fur, { s: [0.165, 0.15, 0.155], p: [0, 0.1, 0.06] }, { top: white });
      k.add(sph(1, 14, 10), white, { s: [0.075, 0.062, 0.07], p: [0.078, 0.045, 0.118], mirror: true });
      k.add(sph(1, 12, 8), white, { s: [0.06, 0.045, 0.05], p: [0, 0.05, 0.19] });
      k.add(sph(1, 10, 8), pink, { s: [0.024, 0.017, 0.014], p: [0, 0.073, 0.238] });
      k.add(sph(1, 10, 6), C.blush, { s: [0.032, 0.019, 0.008], p: [0.118, 0.056, 0.165], r: [0, 0.55, 0], mirror: true });
      k.add(sph(0.04, 10, 8), white, { p: [0, 0.243, 0.035], s: [1.2, 0.8, 1.1] });
    });
    r.part('eyes', 'head', [0, 0.125, 0.19], (k) => {
      k.add(sph(1, 12, 10), C.eye, { s: [0.027, 0.035, 0.017], p: [0.076, 0, 0], mirror: true });
      k.add(sph(0.0095, 8, 6), C.white, { p: [0.068, 0.014, 0.014], mirror: true });
    });
    r.part('earL', 'head', [0.065, 0.225, 0.02], (k) => {
      k.add(sph(1, 14, 12), fur, { s: [0.043, 0.125, 0.027], p: [0, 0.12, 0] }, { top: tan });
      k.add(sph(1, 12, 10), pink, { s: [0.026, 0.095, 0.012], p: [0, 0.115, 0.02] });
    }, [-0.12, 0, -0.18]);
    r.part('earR', 'head', [-0.065, 0.225, 0.02], (k) => {
      k.add(sph(1, 14, 12), fur, { s: [0.043, 0.125, 0.027], p: [0, 0.12, 0] }, { top: tan });
      k.add(sph(1, 12, 10), pink, { s: [0.026, 0.095, 0.012], p: [0, 0.115, 0.02] });
    }, [-0.12, 0, 0.18]);
    r.part('tail', 'body', [0, 0.03, -0.25], (k) => {
      k.add(sph(0.068, 14, 10), white, { p: [0, 0, -0.03] });
    });
    r.part('legFL', 'body', [0.085, -0.09, 0.12], (k) => {
      k.add(cap(0.04, 0.05, 10), fur, { p: [0, -0.045, 0] });
      k.add(sph(1, 12, 8), white, { s: [0.045, 0.03, 0.056], p: [0, -0.095, 0.012] });
    });
    r.part('legFR', 'body', [-0.085, -0.09, 0.12], (k) => {
      k.add(cap(0.04, 0.05, 10), fur, { p: [0, -0.045, 0] });
      k.add(sph(1, 12, 8), white, { s: [0.045, 0.03, 0.056], p: [0, -0.095, 0.012] });
    });
    r.part('legBL', 'body', [0.115, -0.06, -0.1], (k) => {
      k.add(sph(1, 14, 10), fur, { s: [0.07, 0.095, 0.115], p: [0, -0.03, 0] }, { top: white });
      k.add(sph(1, 12, 8), white, { s: [0.05, 0.035, 0.1], p: [0, -0.115, 0.06] });
    });
    r.part('legBR', 'body', [-0.115, -0.06, -0.1], (k) => {
      k.add(sph(1, 14, 10), fur, { s: [0.07, 0.095, 0.115], p: [0, -0.03, 0] }, { top: white });
      k.add(sph(1, 12, 8), white, { s: [0.05, 0.035, 0.1], p: [0, -0.115, 0.06] });
    });
  },
  clips: {
    // 待机：呼吸、耳朵偶尔抖动、左右张望、尾巴轻摆
    idle(p, t) {
      p.squash = 0.018 * Math.sin(t * 2.4);
      p.r('head', 0.03 * Math.sin(t * 1.3), 0.28 * Math.sin(t * 0.55) + 0.08 * Math.sin(t * 1.7), 0.04 * Math.sin(t * 0.9));
      const tw = Math.max(0, Math.sin(t * 0.8)) ** 8;
      p.r('earL', -0.05 * Math.sin(t * 2.1), 0, -0.12 * tw);
      p.r('earR', -0.05 * Math.sin(t * 2.1 + 1), 0, 0.1 * Math.max(0, Math.sin(t * 0.8 + 2.2)) ** 8);
      p.r('tail', 0, 0.35 * Math.sin(t * 5) * Math.max(0, Math.sin(t * 0.7)) ** 4, 0);
    },
    // 蹦跳：u=0 蹬地 → 腾空 → 落地 → 蓄力
    move(p, t, ph) {
      const u = ph - Math.floor(ph);
      const air = sm(0.06, 0.2, u) * (1 - sm(0.52, 0.66, u));
      const arc = Math.sin(Math.PI * sat((u - 0.06) / 0.6));
      p.lift = 0.17 * arc;
      p.squash = -0.13 * cpulse(0.82, 1.0, u, 0.1) - 0.1 * cpulse(0.64, 0.8, u, 0.08) + 0.07 * air;
      p.pitch = -0.38 * cpulse(0.04, 0.3, u, 0.12) + 0.3 * cpulse(0.36, 0.66, u, 0.12);
      const hind = 0.85 * cpulse(0.0, 0.26, u, 0.1) - 0.4 * cpulse(0.42, 0.72, u, 0.1);
      p.r('legBL', hind, 0, 0); p.r('legBR', hind, 0, 0);
      const fore = -0.95 * cpulse(0.06, 0.4, u, 0.12) - 0.35 * cpulse(0.5, 0.76, u, 0.1);
      p.r('legFL', fore, 0, 0); p.r('legFR', fore, 0, 0);
      const ear = -0.55 * cpulse(0.08, 0.42, u, 0.14) + 0.3 * cpulse(0.5, 0.76, u, 0.1);
      p.r('earL', ear, 0, 0); p.r('earR', ear, 0, 0);
      p.r('head', -0.1 * air, 0, 0);
      p.r('tail', 0.4 * arc, 0, 0);
    },
    // 坐直：前身立起，后腿收拢
    sit(p, t) {
      p.pitch = -0.62; p.lift = 0.045;
      p.squash = 0.02 * Math.sin(t * 2.2);
      p.r('head', 0.5, 0.2 * Math.sin(t * 0.6), 0.05 * Math.sin(t * 1.1));
      p.r('legBL', -0.75, 0, 0); p.r('legBR', -0.75, 0, 0);
      p.r('legFL', 0.45 + 0.06 * Math.sin(t * 3), 0, 0); p.r('legFR', 0.45 + 0.06 * Math.sin(t * 3 + 1.5), 0, 0);
      p.r('earL', 0.1, 0, 0); p.r('earR', 0.1, 0, 0);
      p.r('tail', 0.5, 0.3 * Math.sin(t * 2), 0);
    },
    // 趴着睡觉：身体压扁、耳朵垂下、闭眼
    sleep(p, t) {
      const br = Math.sin(t * 1.5);
      p.squash = -0.2 + 0.03 * br;
      p.pitch = 0.07;
      p.r('head', 0.32 + 0.02 * br, 0.18, 0.1);
      p.blink = 1;
      p.r('earL', -0.5, 0, -0.5); p.r('earR', -0.5, 0, 0.5);
      p.r('legFL', -0.9, 0, 0); p.r('legFR', -0.9, 0, 0);
      p.r('legBL', -0.3, 0, 0); p.r('legBR', -0.3, 0, 0);
      p.r('tail', 0.3, 0, 0);
    },
    // 吃东西：低头小口啃
    eat(p, t) {
      const nib = Math.sin(t * 15);
      p.pitch = 0.14;
      p.r('head', 0.6 + 0.045 * nib, 0.05 * Math.sin(t * 2.3), 0);
      p.r('earL', 0.25, 0, -0.1); p.r('earR', 0.25, 0, 0.1);
      p.squash = 0.015 * nib;
      p.r('tail', 0, 0.4 * Math.sin(t * 7), 0);
    },
    // 开心：原地小跳 + 歪头 + 耳朵竖起
    happy(p, t) {
      const j = Math.abs(Math.sin(t * 6.5));
      p.lift = 0.1 * j;
      p.squash = 0.05 * j - 0.06 * (1 - j);
      p.pitch = -0.18 * j;
      p.r('head', -0.12, 0, 0.22 * Math.sin(t * 4.2));
      p.r('earL', 0.18, 0, 0.12 * Math.sin(t * 13)); p.r('earR', 0.18, 0, -0.12 * Math.sin(t * 13));
      p.r('legFL', -0.5 * j, 0, 0); p.r('legFR', -0.5 * j, 0, 0);
      p.r('legBL', 0.5 * j, 0, 0); p.r('legBR', 0.5 * j, 0, 0);
      p.r('tail', 0, 0.7 * Math.sin(t * 16), 0);
    },
    // 说话：点头
    talk(p, t) {
      const n = Math.sin(t * 9) * sm(0, 0.3, t);
      p.r('head', 0.1 * n, 0.1 * Math.sin(t * 2.2), 0.1 * Math.sin(t * 3.1));
      p.r('earL', 0.08 * n, 0, 0); p.r('earR', 0.08 * n, 0, 0);
      p.squash = 0.015 * Math.sin(t * 2.4);
    },
    // 好奇：人立起来张望
    special(p, t) {
      p.pitch = -0.95; p.lift = 0.1;
      p.r('head', 0.8, 0.5 * Math.sin(t * 1.6), 0.12 * Math.sin(t * 2.4));
      p.r('legBL', -0.9, 0, 0); p.r('legBR', -0.9, 0, 0);
      p.r('legFL', 0.2, 0, 0); p.r('legFR', 0.2, 0, 0);
      p.r('earL', 0.2, 0, 0.05 * Math.sin(t * 6)); p.r('earR', 0.2, 0, -0.05 * Math.sin(t * 6));
      p.r('tail', 0.8, 0.3 * Math.sin(t * 5), 0);
    },
  },
} satisfies SpeciesDef;
