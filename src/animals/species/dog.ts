// 狗：暖黄色的柴犬宝宝，白脸颊、卷尾巴、红项圈金铃铛，爱吐舌头。
import { sph, cap, tor, capsuleTube } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { sm, TAU } from '../anim';

const fur = shade(C.furOrange, -0.1);
const furLight = shade(C.furOrange, 0.22);
const white = C.furWhite;
const tipDark = shade(C.furBrown, -0.05);

export default {
  id: 'dog',
  name: '狗',
  bio: '热情的小柴犬，听见你的脚步声尾巴就先摇起来了。',
  lines: ['你回来啦！我今天一直守在门口哦。', '陪我走一小段路吧，就一小段。', '不管今天过得怎么样，先摸摸我的头。', '我把最喜欢的球藏在树下了，只告诉你。'],
  likes: ['骨头饼干', '肉球', '苹果'],
  kind: 'ground',
  move: 'walk',
  speed: 1.5,
  stride: 0.45,
  radius: 0.3,
  height: 0.68,
  habitat: 'hab_doghouse',
  build(r) {
    r.part('body', null, [0, 0.235, 0], (k) => {
      k.add(sph(1, 20, 14), fur, { s: [0.155, 0.14, 0.21], p: [0, 0, -0.015] }, { top: furLight, ao: 0.2 });
      // 白色胸腹（柴犬的“里白”）
      k.add(sph(1, 12, 10), white, { s: [0.12, 0.115, 0.125], p: [0, -0.03, 0.095] });
      // 红项圈 + 金铃铛
      k.add(tor(0.098, 0.027, 8, 18), C.clothRed, { p: [0, 0.115, 0.12], r: [-0.9, 0, 0] });
      k.add(sph(0.04, 10, 8), C.gold, { p: [0, 0.07, 0.212] }, { top: C.clothYellow });
      k.add(sph(1, 8, 6), C.goldDark, { s: [0.014, 0.014, 0.012], p: [0, 0.112, 0.224] });
      k.add(sph(1, 8, 6), C.furDark, { s: [0.022, 0.007, 0.01], p: [0, 0.05, 0.248], r: [0.5, 0, 0] });
    });
    r.part('head', 'body', [0, 0.11, 0.165], (k) => {
      k.add(sph(1, 18, 12), fur, { s: [0.155, 0.14, 0.145], p: [0, 0.085, 0.055] }, { top: furLight });
      // 白脸颊 + 白嘴筒（里白）
      k.add(sph(1, 12, 8), white, { s: [0.068, 0.058, 0.062], p: [0.085, 0.035, 0.115], r: [0, 0.45, 0], mirror: true });
      k.add(sph(1, 12, 8), white, { s: [0.058, 0.047, 0.052], p: [0, 0.04, 0.185] });
      // 小黑鼻头
      k.add(sph(1, 8, 8), C.nose, { s: [0.026, 0.019, 0.017], p: [0, 0.064, 0.232] });
      // 腮红
      k.add(sph(1, 8, 6), C.blush, { s: [0.03, 0.018, 0.008], p: [0.115, 0.052, 0.155], r: [0, 0.6, 0], mirror: true });
      // 柴犬的豆豆眉
      k.add(sph(1, 6, 6), C.furCream, { s: [0.02, 0.013, 0.012], p: [0.062, 0.172, 0.135], r: [-0.5, 0.25, 0], mirror: true });
    });
    r.part('eyes', 'head', [0, 0.115, 0.18], (k) => {
      k.add(sph(1, 12, 10), C.eye, { s: [0.028, 0.036, 0.018], p: [0.078, 0, 0], mirror: true });
      k.add(sph(0.0095, 8, 6), C.white, { p: [0.069, 0.014, 0.015], mirror: true });
    });
    r.part('earL', 'head', [0.072, 0.195, 0.03], (k) => {
      k.add(sph(1, 12, 10), fur, { s: [0.05, 0.088, 0.032], p: [0, 0.07, 0] }, { top: tipDark });
      k.add(sph(1, 10, 8), C.pinkEar, { s: [0.028, 0.058, 0.016], p: [0, 0.066, 0.022] });
    }, [-0.06, 0, -0.16]);
    r.part('earR', 'head', [-0.072, 0.195, 0.03], (k) => {
      k.add(sph(1, 12, 10), fur, { s: [0.05, 0.088, 0.032], p: [0, 0.07, 0] }, { top: tipDark });
      k.add(sph(1, 10, 8), C.pinkEar, { s: [0.028, 0.058, 0.016], p: [0, 0.066, 0.022] });
    }, [-0.06, 0, 0.16]);
    // 下巴：吐出来的小舌头
    r.part('jaw', 'head', [0, 0.028, 0.17], (k) => {
      k.add(sph(1, 8, 6), white, { s: [0.03, 0.018, 0.026], p: [0, -0.012, 0.03] });
      k.add(sph(1, 10, 8), C.rose, { s: [0.021, 0.03, 0.016], p: [0, -0.024, 0.045], r: [0.35, 0, 0] });
    });
    // 卷在背上的尾巴
    r.part('tail', 'body', [0, 0.105, -0.2], (k) => {
      k.add(capsuleTube([[0, -0.01, 0.0], [0, 0.035, -0.055], [0, 0.085, -0.05], [0, 0.1, 0.005], [0, 0.075, 0.05]], 0.042, 12, 8), fur, {}, { top: furLight });
    });
    r.part('legFL', 'body', [0.085, -0.1, 0.115], (k) => {
      k.add(cap(0.04, 0.055, 8), fur, { p: [0, -0.0675, 0] });
      k.add(sph(1, 8, 8), white, { s: [0.045, 0.03, 0.056], p: [0, -0.105, 0.014] });
    });
    r.part('legFR', 'body', [-0.085, -0.1, 0.115], (k) => {
      k.add(cap(0.04, 0.055, 8), fur, { p: [0, -0.0675, 0] });
      k.add(sph(1, 8, 8), white, { s: [0.045, 0.03, 0.056], p: [0, -0.105, 0.014] });
    });
    r.part('legBL', 'body', [0.095, -0.095, -0.12], (k) => {
      k.add(cap(0.043, 0.055, 8), fur, { p: [0, -0.07, 0] });
      k.add(sph(1, 8, 8), white, { s: [0.048, 0.031, 0.06], p: [0, -0.107, 0.016] });
    });
    r.part('legBR', 'body', [-0.095, -0.095, -0.12], (k) => {
      k.add(cap(0.043, 0.055, 8), fur, { p: [0, -0.07, 0] });
      k.add(sph(1, 8, 8), white, { s: [0.048, 0.031, 0.06], p: [0, -0.107, 0.016] });
    });
  },
  clips: {
    // 待机：呼吸、张望、抖耳朵、吐舌头喘气、慢慢摇尾巴
    idle(p, t) {
      p.squash = 0.02 * Math.sin(t * 2.3);
      p.r('head', 0.04 * Math.sin(t * 1.2), 0.3 * Math.sin(t * 0.5) + 0.08 * Math.sin(t * 1.6), 0.06 * Math.sin(t * 0.8));
      const tw = Math.max(0, Math.sin(t * 0.9)) ** 8;
      const tw2 = Math.max(0, Math.sin(t * 0.9 + 2.4)) ** 8;
      p.r('earL', -0.06 * Math.sin(t * 2.0), 0, -0.14 * tw);
      p.r('earR', -0.06 * Math.sin(t * 2.0 + 1), 0, 0.14 * tw2);
      p.r('jaw', 0.1 + 0.06 * Math.sin(t * 5));
      p.r('tail', 0.05, 0.45 * Math.sin(t * 4.2) * (0.45 + 0.55 * Math.max(0, Math.sin(t * 0.8)) ** 2), 0.05 * Math.sin(t * 2.3));
    },
    // 小跑：对角腿同相（FL+BR / FR+BL），身体两拍起伏，尾巴和舌头一起晃
    move(p, t, ph) {
      const u = ph - Math.floor(ph);
      const s = Math.sin(TAU * u);
      const c2 = Math.cos(TAU * u * 2);
      p.lift = 0.016 * (0.5 - 0.5 * c2);
      p.squash = 0.025 * Math.sin(TAU * u * 2 + 0.8) - 0.015;
      p.pitch = 0.02 * Math.sin(TAU * u * 2 + 0.5);
      p.roll = 0.035 * s;
      const sw = 0.6 * s;
      p.r('legFL', sw, 0, 0); p.r('legBR', sw * 0.85, 0, 0);
      p.r('legFR', -sw, 0, 0); p.r('legBL', -sw * 0.85, 0, 0);
      p.r('head', -0.05 + 0.05 * Math.sin(TAU * u * 2), 0.06 * s, 0);
      p.r('earL', 0.1 * Math.sin(TAU * u * 2 + 1.0), 0, 0);
      p.r('earR', 0.1 * Math.sin(TAU * u * 2 + 1.0), 0, 0);
      p.r('jaw', 0.14 + 0.07 * Math.sin(t * 12));
      p.r('tail', 0.1, 0.55 * Math.sin(t * 13), 0);
    },
    // 坐下：后腿收到身下，前腿撑直，抬头看你，吐舌头
    sit(p, t) {
      p.pitch = -0.42; p.lift = -0.07;
      p.squash = 0.03 + 0.02 * Math.sin(t * 2.2);
      p.r('head', 0.42 + 0.04 * Math.sin(t * 1.6), 0.22 * Math.sin(t * 0.6), 0.05 * Math.sin(t * 1.1));
      p.r('legBL', -0.95, 0.3, 0); p.r('legBR', -0.95, -0.3, 0);
      p.r('legFL', 0.3 + 0.05 * Math.sin(t * 3), 0, 0); p.r('legFR', 0.3 + 0.05 * Math.sin(t * 3 + 1.6), 0, 0);
      p.r('earL', 0.08, 0, 0); p.r('earR', 0.08, 0, 0);
      p.r('jaw', 0.16 + 0.08 * Math.sin(t * 7));
      p.r('tail', 0.15, 0.5 * Math.sin(t * 5.5), 0);
    },
    // 趴睡：压扁、垂耳、闭眼，头枕在前爪上
    sleep(p, t) {
      const br = Math.sin(t * 1.4);
      p.squash = -0.22 + 0.035 * br;
      p.pitch = 0.07;
      p.blink = 1;
      p.r('head', 0.5 + 0.03 * br, 0.2, 0.12);
      p.r('earL', -0.45, 0, -0.45); p.r('earR', -0.45, 0, 0.45);
      p.r('legFL', -0.55, 0.15, 0); p.r('legFR', -0.55, -0.15, 0);
      p.r('legBL', -0.45, 0.45, 0); p.r('legBR', -0.45, -0.45, 0);
      p.r('jaw', 0.06 + 0.03 * br);
      p.r('tail', 0.25, 0.9, 0);
    },
    // 吃东西：低头到碗边，小口咀嚼，尾巴开心地摇
    eat(p, t) {
      const chew = Math.sin(t * 14);
      p.pitch = 0.16;
      p.squash = 0.02 * chew;
      p.r('legFL', 0.16, 0, 0); p.r('legFR', 0.16, 0, 0);
      p.r('head', 0.72 + 0.04 * Math.sin(t * 7), 0.06 * Math.sin(t * 2.1), 0.05 * chew);
      p.r('earL', 0.18 + 0.05 * chew, 0, -0.08); p.r('earR', 0.18 - 0.05 * chew, 0, 0.08);
      p.r('jaw', 0.16 + 0.18 * Math.max(0, Math.sin(t * 11)));
      p.r('tail', 0.1, 0.5 * Math.sin(t * 6.5), 0);
    },
    // 开心：原地蹦跳 + 快速摇尾 + 吐舌头
    happy(p, t) {
      const j = Math.abs(Math.sin(t * 5.5));
      p.lift = 0.11 * j;
      p.squash = 0.06 * j - 0.09 * (1 - j);
      p.pitch = -0.16 * j;
      p.roll = 0.06 * Math.sin(t * 3);
      p.r('head', 0.04 - 0.14 * j, 0, 0.2 * Math.sin(t * 4.2));
      p.r('earL', 0.12 - 0.2 * j, 0, -0.1 * j); p.r('earR', 0.12 - 0.2 * j, 0, 0.1 * j);
      p.r('legFL', -0.55 * j, 0, 0.08 * j); p.r('legFR', -0.55 * j, 0, -0.08 * j);
      p.r('legBL', 0.45 * j, 0, 0); p.r('legBR', 0.45 * j, 0, 0);
      p.r('jaw', 0.22 + 0.1 * Math.sin(t * 12));
      p.r('tail', -0.1, 0.85 * Math.sin(t * 17), 0);
    },
    // 说话：点头、歪头、张嘴汪一声
    talk(p, t) {
      const n = Math.sin(t * 9) * sm(0, 0.25, t);
      p.squash = 0.015 * Math.sin(t * 2.4);
      p.r('head', 0.06 + 0.18 * n, 0.12 * Math.sin(t * 2.6), 0.16 * Math.sin(t * 3.4));
      p.r('earL', 0.06 * n, 0, -0.06 * Math.max(0, Math.sin(t * 3.2)) ** 6);
      p.r('earR', 0.06 * n, 0, 0.06 * Math.max(0, Math.sin(t * 3.2 + 1.4)) ** 6);
      p.r('jaw', 0.14 + 0.2 * Math.max(0, Math.sin(t * 9)));
      p.r('tail', 0, 0.5 * Math.sin(t * 6) * (0.5 + 0.5 * Math.sin(t * 1.5)), 0);
    },
    // 邀玩：压低前半身、前爪往前伸，鼻子贴地嗅来嗅去，屁股翘高尾巴猛摇
    special(p, t) {
      const bow = sm(-0.15, 0.35, t);
      const sniff = Math.sin(t * 13);
      p.pitch = 0.36 * bow;
      p.lift = -0.048 * bow;
      p.squash = -0.04 * bow + 0.02 * bow * Math.sin(t * 6.5);
      p.roll = 0.05 * bow * Math.sin(t * 6.5);
      p.r('legFL', -1.53 * bow, 0.2 * bow, 0.12 * bow);
      p.r('legFR', -1.53 * bow, -0.2 * bow, -0.12 * bow);
      p.r('legBL', -0.3 * bow, 0.12 * bow, 0); p.r('legBR', -0.3 * bow, -0.12 * bow, 0);
      p.r('head', 0.24 * bow + 0.07 * bow * sniff, 0.18 * bow * Math.sin(t * 2.6), 0.08 * bow * Math.sin(t * 6.5 + 0.7));
      p.r('earL', -0.15 * bow, 0, -0.2 * bow); p.r('earR', -0.15 * bow, 0, 0.2 * bow);
      p.r('jaw', 0.1 + 0.12 * bow + 0.05 * bow * sniff);
      p.r('tail', 0.2 * bow, (0.25 + 0.65 * bow) * Math.sin(t * 15), 0);
    },
  },
} satisfies SpeciesDef;
