// 猫：橘白虎斑猫，尖耳朵、长尾巴、白胡须，胸前系着蓝色小领结。
import { sph, cap, cone, tube, capsuleTube } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { sm, TAU } from '../anim';

const fur = C.furOrange;
const furLight = shade(C.furOrange, 0.26);
const stripe = shade(C.furOrange, -0.32);
const white = C.furWhite;

export default {
  id: 'cat',
  name: '猫',
  bio: '安静的橘猫，喜欢趴在有阳光的窗台上看你。',
  lines: ['喵。……我在这里陪你，不用说话也可以。', '今天的阳光刚刚好，适合打一个长长的盹。', '你忙你的，我就在旁边洗洗脸。', '尾巴甩来甩去，是在想你呢。'],
  likes: ['小鱼干', '猫薄荷', '牛奶'],
  kind: 'ground',
  move: 'walk',
  speed: 1.2,
  stride: 0.4,
  radius: 0.26,
  height: 0.6,
  habitat: 'hab_cat_basket',
  build(r) {
    r.part('body', null, [0, 0.205, 0], (k) => {
      k.add(sph(1, 20, 14), fur, { s: [0.14, 0.135, 0.2], p: [0, 0, -0.015] }, { top: furLight, ao: 0.2 });
      // 白色胸腹
      k.add(sph(1, 12, 10), white, { s: [0.108, 0.12, 0.12], p: [0, -0.01, 0.085] });
      // 背上的虎斑纹
      k.add(sph(1, 8, 6), stripe, { s: [0.095, 0.022, 0.02], p: [0, 0.117, -0.105] });
      k.add(sph(1, 8, 6), stripe, { s: [0.105, 0.022, 0.02], p: [0, 0.128, -0.02] });
      k.add(sph(1, 8, 6), stripe, { s: [0.098, 0.022, 0.02], p: [0, 0.114, 0.065] });
      // 蓝色小领结：两片蝴蝶结 + 中间的结
      k.add(sph(1, 10, 8), C.clothBlue, { s: [0.06, 0.038, 0.022], p: [0.05, 0.098, 0.146], r: [0, 0.7, 0.18], mirror: true }, { top: C.sky });
      k.add(sph(1, 8, 6), C.clothBlue, { s: [0.025, 0.027, 0.024], p: [0, 0.098, 0.166] }, { top: C.sky });
    });
    r.part('head', 'body', [0, 0.105, 0.15], (k) => {
      k.add(sph(1, 18, 12), fur, { s: [0.15, 0.135, 0.14], p: [0, 0.08, 0.055] }, { top: furLight });
      // 白脸颊 + 白嘴筒
      k.add(sph(1, 12, 8), white, { s: [0.062, 0.052, 0.058], p: [0.07, 0.032, 0.105], r: [0, 0.4, 0], mirror: true });
      k.add(sph(1, 12, 8), white, { s: [0.05, 0.04, 0.045], p: [0, 0.036, 0.172] });
      // 粉色小鼻子
      k.add(sph(1, 8, 8), C.rose, { s: [0.02, 0.014, 0.012], p: [0, 0.058, 0.214] });
      // 腮红
      k.add(sph(1, 8, 6), C.blush, { s: [0.028, 0.017, 0.008], p: [0.108, 0.05, 0.148], r: [0, 0.6, 0], mirror: true });
      // 额头上的三道虎斑
      k.add(sph(1, 8, 6), stripe, { s: [0.016, 0.022, 0.05], p: [0, 0.198, 0.07], r: [-0.45, 0, 0] });
      k.add(sph(1, 8, 6), stripe, { s: [0.013, 0.018, 0.042], p: [0.045, 0.186, 0.078], r: [-0.45, 0.3, -0.2], mirror: true });
      // 白胡须（每边两根细细的弯管）
      k.add(tube([[0.04, 0.04, 0.19], [0.1, 0.05, 0.195], [0.15, 0.066, 0.178]], 0.0035, 5, 4), white, { mirror: true });
      k.add(tube([[0.04, 0.03, 0.188], [0.1, 0.027, 0.19], [0.152, 0.02, 0.168]], 0.0035, 5, 4), white, { mirror: true });
    });
    r.part('eyes', 'head', [0, 0.105, 0.175], (k) => {
      k.add(sph(1, 12, 10), C.eye, { s: [0.029, 0.037, 0.018], p: [0.074, 0, 0], mirror: true });
      k.add(sph(0.0095, 8, 6), C.white, { p: [0.065, 0.014, 0.015], mirror: true });
    });
    r.part('earL', 'head', [0.085, 0.18, 0.04], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.052, 0.032, 0.032], p: [0, 0.004, 0] }, { top: furLight });
      k.add(cone(0.052, 0.115, 12), fur, { p: [0, 0.05, 0] }, { top: stripe });
      k.add(cone(0.03, 0.075, 10), C.pinkEar, { p: [0, 0.042, 0.018] });
    }, [-0.06, 0, -0.2]);
    r.part('earR', 'head', [-0.085, 0.18, 0.04], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.052, 0.032, 0.032], p: [0, 0.004, 0] }, { top: furLight });
      k.add(cone(0.052, 0.115, 12), fur, { p: [0, 0.05, 0] }, { top: stripe });
      k.add(cone(0.03, 0.075, 10), C.pinkEar, { p: [0, 0.042, 0.018] });
    }, [-0.06, 0, 0.2]);
    // 长长的尾巴：向上弯成问号，带虎斑环和白尾尖
    r.part('tail', 'body', [0, 0.07, -0.195], (k) => {
      k.add(capsuleTube([[0, 0.0, 0.0], [0, 0.02, -0.06], [0, 0.085, -0.085], [0, 0.155, -0.07], [0, 0.205, -0.035]], 0.032, 14, 8), fur, {}, { top: furLight });
      k.add(sph(1, 8, 6), stripe, { s: [0.036, 0.026, 0.036], p: [0, 0.098, -0.085], r: [-0.15, 0, 0] });
      k.add(sph(1, 8, 6), stripe, { s: [0.035, 0.024, 0.035], p: [0, 0.15, -0.071], r: [0.25, 0, 0] });
      k.add(sph(1, 8, 8), white, { s: [0.038, 0.05, 0.038], p: [0, 0.218, -0.03] });
    });
    r.part('legFL', 'body', [0.075, -0.095, 0.115], (k) => {
      k.add(cap(0.036, 0.045, 8), fur, { p: [0, -0.0525, 0] });
      k.add(sph(1, 8, 6), white, { s: [0.04, 0.028, 0.05], p: [0, -0.08, 0.012] });
    });
    r.part('legFR', 'body', [-0.075, -0.095, 0.115], (k) => {
      k.add(cap(0.036, 0.045, 8), fur, { p: [0, -0.0525, 0] });
      k.add(sph(1, 8, 6), white, { s: [0.04, 0.028, 0.05], p: [0, -0.08, 0.012] });
    });
    r.part('legBL', 'body', [0.088, -0.09, -0.11], (k) => {
      k.add(cap(0.04, 0.045, 8), fur, { p: [0, -0.055, 0] });
      k.add(sph(1, 8, 6), white, { s: [0.045, 0.03, 0.056], p: [0, -0.085, 0.016] });
    });
    r.part('legBR', 'body', [-0.088, -0.09, -0.11], (k) => {
      k.add(cap(0.04, 0.045, 8), fur, { p: [0, -0.055, 0] });
      k.add(sph(1, 8, 6), white, { s: [0.045, 0.03, 0.056], p: [0, -0.085, 0.016] });
    });
  },
  clips: {
    // 待机：轻轻呼吸、张望、抖耳朵，长尾巴慢悠悠地甩
    idle(p, t) {
      p.squash = 0.016 * Math.sin(t * 2.2);
      p.r('head', 0.03 * Math.sin(t * 1.1), 0.3 * Math.sin(t * 0.45) + 0.06 * Math.sin(t * 1.9), 0.05 * Math.sin(t * 0.7));
      const tw = Math.max(0, Math.sin(t * 0.85)) ** 8;
      const tw2 = Math.max(0, Math.sin(t * 0.85 + 2.6)) ** 8;
      p.r('earL', -0.04 * Math.sin(t * 2.0), 0, -0.12 * tw);
      p.r('earR', -0.04 * Math.sin(t * 2.0 + 1), 0, 0.12 * tw2);
      p.r('tail', 0.08 * Math.sin(t * 1.5), 0.48 * Math.sin(t * 1.5) + 0.18 * Math.sin(t * 3.0 - 0.6), 0.08 * Math.sin(t * 1.5 - 0.8));
    },
    // 走路：轻巧的对角步，尾巴翘起来跟着步子摆
    move(p, t, ph) {
      const u = ph - Math.floor(ph);
      const s = Math.sin(TAU * u);
      p.lift = 0.012 * (0.5 - 0.5 * Math.cos(TAU * u * 2));
      p.squash = 0.02 * Math.sin(TAU * u * 2 + 0.9) - 0.01;
      p.roll = 0.045 * s;
      p.pitch = -0.03;
      const sw = 0.55 * s;
      p.r('legFL', sw, 0, 0); p.r('legBR', sw * 0.9, 0, 0);
      p.r('legFR', -sw, 0, 0); p.r('legBL', -sw * 0.9, 0, 0);
      p.r('head', -0.06 + 0.04 * Math.sin(TAU * u * 2), 0.05 * s, 0);
      p.r('earL', 0.08 * Math.sin(TAU * u * 2 + 1), 0, 0); p.r('earR', 0.08 * Math.sin(TAU * u * 2 + 1), 0, 0);
      p.r('tail', 0.12 + 0.06 * Math.sin(TAU * u * 2), 0.35 * Math.sin(TAU * u - 0.5), 0.15 * Math.sin(TAU * u - 1.0));
    },
    // 坐下：后腿收起、前腿撑直，尾巴绕到身侧
    sit(p, t) {
      p.pitch = -0.5; p.lift = -0.06;
      p.squash = 0.03 + 0.02 * Math.sin(t * 2.2);
      p.r('head', 0.48 + 0.04 * Math.sin(t * 1.5), 0.28 * Math.sin(t * 0.55), 0.06 * Math.sin(t * 1.0));
      p.r('legBL', -0.9, 0.3, 0); p.r('legBR', -0.9, -0.3, 0);
      p.r('legFL', 0.5 + 0.05 * Math.sin(t * 2.8), 0, 0); p.r('legFR', 0.5 + 0.05 * Math.sin(t * 2.8 + 1.7), 0, 0);
      p.r('earL', 0.06, 0, 0); p.r('earR', 0.06, 0, 0);
      p.r('tail', -0.15, 0.9 + 0.12 * Math.sin(t * 1.8), 0.1);
    },
    // 蜷着睡：身体压扁，头埋向一侧，长尾巴绕过来当被子
    sleep(p, t) {
      const br = Math.sin(t * 1.3);
      p.squash = -0.24 + 0.035 * br;
      p.pitch = 0.05;
      p.blink = 1;
      p.r('head', 0.45 + 0.03 * br, -0.4, 0.16);
      p.r('earL', -0.3, 0, -0.35); p.r('earR', -0.3, 0, 0.35);
      p.r('legFL', -0.6, 0.15, 0); p.r('legFR', -0.6, -0.15, 0);
      p.r('legBL', -0.45, 0.45, 0); p.r('legBR', -0.45, -0.45, 0);
      p.r('tail', -0.15, 1.45 + 0.06 * br, 0.2);
    },
    // 吃小鱼干：低头小口啃，尾巴尖轻轻勾
    eat(p, t) {
      const chew = Math.sin(t * 15);
      p.pitch = 0.13;
      p.squash = 0.02 * chew;
      p.r('legFL', 0.13, 0, 0); p.r('legFR', 0.13, 0, 0);
      p.r('head', 0.66 + 0.05 * Math.max(0, chew), 0.06 * Math.sin(t * 2.2), 0.04 * chew);
      p.r('earL', 0.12, 0, -0.1); p.r('earR', 0.12, 0, 0.1);
      p.r('tail', 0.05, 0.4 * Math.sin(t * 3.2), 0.1);
    },
    // 开心：先伸一个长长的懒腰，然后在地上打滚滚、蹭来蹭去
    happy(p, t) {
      const st = 1 - sm(0.75, 1.15, t);
      const rg = sm(0.95, 1.3, t);
      const w = Math.sin(t * 6.5);
      const w2 = Math.sin(t * 6.5 + 2.4);
      p.pitch = 0.38 * st;
      p.lift = -0.05 * st + 0.05 * rg * Math.abs(w);
      p.squash = -0.05 * st + rg * (0.05 * Math.abs(w) - 0.06 * (1 - Math.abs(w)));
      p.roll = rg * 0.4 * Math.sin(t * 5.0);
      p.r('head', (0.25 + 0.06 * Math.sin(t * 13)) * st - 0.14 * rg, 0.2 * rg * Math.sin(t * 5.0 + 0.6), rg * 0.3 * Math.sin(t * 5.2) + 0.06 * st);
      p.r('earL', -0.18 * st, 0, -0.3 * st - 0.12 * rg); p.r('earR', -0.18 * st, 0, 0.3 * st + 0.12 * rg);
      p.r('legFL', -1.74 * st - 0.5 * rg * (0.5 + 0.5 * w), 0.12 * st, 0);
      p.r('legFR', -1.74 * st - 0.5 * rg * (0.5 + 0.5 * w2), -0.12 * st, 0);
      p.r('legBL', -0.3 * st - 0.35 * rg * (0.5 + 0.5 * w2), 0.1 * st, 0);
      p.r('legBR', -0.3 * st - 0.35 * rg * (0.5 + 0.5 * w), -0.1 * st, 0);
      p.r('tail', -0.35 * st + 0.1 * rg, 0.3 * st * Math.sin(t * 3) + 0.7 * rg * Math.sin(t * 8.5), 0);
    },
    // 说话：点头、歪头，耳朵跟着一抖一抖
    talk(p, t) {
      const n = Math.sin(t * 9) * sm(0, 0.25, t);
      p.squash = 0.012 * Math.sin(t * 2.4);
      p.r('head', 0.05 + 0.16 * n, 0.12 * Math.sin(t * 2.5), 0.14 * Math.sin(t * 3.3));
      p.r('earL', 0.05 * n, 0, -0.08 * Math.max(0, Math.sin(t * 3.0)) ** 6);
      p.r('earR', 0.05 * n, 0, 0.08 * Math.max(0, Math.sin(t * 3.0 + 1.5)) ** 6);
      p.r('tail', 0, 0.45 * Math.sin(t * 3.4) + 0.15 * Math.sin(t * 6.8), 0.1 * Math.sin(t * 3.4));
    },
    // 招牌动作：抬起左前爪凑到脸前，低着头一下一下地舔爪洗脸
    special(p, t) {
      const up = sm(0, 0.4, t);
      const rub = Math.sin(t * 9);
      p.squash = 0.03 * up;
      p.pitch = -0.08 * up;
      p.r('legFL', -2.7 * up + 0.1 * up * rub, -0.25 * up, -0.35 * up - 0.08 * up * rub);
      p.m('legFL', -0.04 * up, 0.085 * up, 0.155 * up);
      p.r('head', 0.42 * up + 0.05 * up * rub, -0.1 * up, -0.22 * up - 0.1 * up * Math.sin(t * 4.5));
      p.r('earL', 0.08 * up, 0, -0.1 * up); p.r('earR', 0.08 * up, 0, 0.1 * up);
      p.r('legFR', 0.1 * up, 0, 0);
      p.r('legBL', -0.25 * up, 0.35 * up, 0); p.r('legBR', -0.25 * up, -0.35 * up, 0);
      p.r('tail', -0.1 * up, 0.35 * Math.sin(t * 1.7) + 0.1, 0.12);
    },
  },
} satisfies SpeciesDef;
