// 狐：橙色小狐狸，白胸口、黑袜子、尖耳朵带深色耳尖，绿色围巾上别着一片小枫叶，还有一条蓬松的大尾巴。
import { sph, cap, tor, cone } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { sm, sat, cpulse, TAU } from '../anim';

const fur = shade(C.furOrange, -0.05);
const furLight = shade(C.furOrange, 0.24);
const white = C.furWhite;
const socks = C.furBlack;
const scarf = C.clothGreen;

export default {
  id: 'fox',
  name: '狐',
  bio: '机灵又温柔的小狐狸，大尾巴总是藏不住心事。',
  lines: ['别看我这样，其实我一直在等你来。', '枫叶落下来的时候，我会帮你接住一片。', '大尾巴借你靠一靠，只许靠一会儿哦。', '今天的风里有烤栗子的味道，你闻到了吗？'],
  likes: ['烤栗子', '浆果', '鸡腿'],
  kind: 'ground',
  move: 'walk',
  speed: 1.4,
  stride: 0.5,
  radius: 0.3,
  height: 0.72,
  habitat: 'hab_fox_den',
  island: 'maple',
  build(r) {
    r.part('body', null, [0, 0.215, 0], (k) => {
      k.add(sph(1, 18, 12), fur, { s: [0.135, 0.125, 0.2], p: [0, 0, -0.015] }, { top: furLight, ao: 0.2 });
      // 白色胸腹
      k.add(sph(1, 12, 8), white, { s: [0.105, 0.11, 0.115], p: [0, -0.02, 0.09] });
      // 森林绿围巾：一圈 + 结 + 两条垂下的带子
      k.add(tor(0.1, 0.028, 8, 20), scarf, { p: [0, 0.112, 0.115], r: [-0.88, 0, 0] });
      k.add(sph(1, 8, 6), scarf, { s: [0.032, 0.03, 0.03], p: [0.062, 0.074, 0.178] }, { top: shade(scarf, 0.25) });
      k.add(sph(1, 8, 6), scarf, { s: [0.022, 0.04, 0.015], p: [0.088, 0.03, 0.185], r: [0.25, 0, -0.35] }, { top: shade(scarf, 0.2) });
      k.add(sph(1, 8, 6), scarf, { s: [0.02, 0.032, 0.014], p: [0.052, 0.034, 0.196], r: [0.3, 0, 0.15] }, { top: shade(scarf, 0.2) });
      // 胸前别着的小枫叶
      k.add(sph(1, 8, 6), C.autumnRed, { s: [0.03, 0.022, 0.01], p: [-0.01, 0.04, 0.196], r: [0.3, 0, 0.6] });
      k.add(sph(1, 8, 6), C.autumnGold, { s: [0.022, 0.016, 0.008], p: [0.014, 0.034, 0.2], r: [0.3, 0, -0.5] });
    });
    r.part('head', 'body', [0, 0.11, 0.15], (k) => {
      k.add(sph(1, 18, 12), fur, { s: [0.148, 0.13, 0.138], p: [0, 0.085, 0.05] }, { top: furLight });
      // 白脸颊 + 细长的白嘴筒
      k.add(sph(1, 12, 8), white, { s: [0.072, 0.055, 0.06], p: [0.088, 0.03, 0.09], r: [0, 0.55, -0.2], mirror: true });
      k.add(sph(1, 12, 8), white, { s: [0.044, 0.038, 0.08], p: [0, 0.04, 0.19] });
      // 小黑鼻头（在长长的鼻尖上）
      k.add(sph(1, 8, 8), C.nose, { s: [0.024, 0.018, 0.018], p: [0, 0.055, 0.272] });
      // 腮红
      k.add(sph(1, 8, 6), C.blush, { s: [0.028, 0.016, 0.008], p: [0.112, 0.05, 0.14], r: [0, 0.65, 0], mirror: true });
    });
    r.part('eyes', 'head', [0, 0.105, 0.17], (k) => {
      k.add(sph(1, 12, 10), C.eye, { s: [0.029, 0.035, 0.018], p: [0.075, 0, 0], mirror: true });
      k.add(sph(0.0095, 8, 6), C.white, { p: [0.066, 0.014, 0.015], mirror: true });
    });
    r.part('earL', 'head', [0.082, 0.185, 0.025], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.056, 0.036, 0.036], p: [0, 0.004, 0] }, { top: furLight });
      k.add(cone(0.058, 0.15, 12), fur, { p: [0, 0.072, 0] }, { top: C.furDark });
      k.add(cone(0.032, 0.09, 10), C.pinkEar, { p: [0, 0.055, 0.022] });
    }, [-0.05, 0, -0.22]);
    r.part('earR', 'head', [-0.082, 0.185, 0.025], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.056, 0.036, 0.036], p: [0, 0.004, 0] }, { top: furLight });
      k.add(cone(0.058, 0.15, 12), fur, { p: [0, 0.072, 0] }, { top: C.furDark });
      k.add(cone(0.032, 0.09, 10), C.pinkEar, { p: [0, 0.055, 0.022] });
    }, [-0.05, 0, 0.22]);
    // 大尾巴分两段：tail 是尾根，tailTip 是蓬松的尾身 + 白色尾尖
    r.part('tail', 'body', [0, 0.07, -0.19], (k) => {
      k.add(sph(1, 14, 10), fur, { s: [0.07, 0.072, 0.115], p: [0, 0.01, -0.065] }, { top: furLight });
    }, [0.35, 0, 0]);
    r.part('tailTip', 'tail', [0, 0.03, -0.145], (k) => {
      k.add(sph(1, 16, 12), fur, { s: [0.088, 0.09, 0.135], p: [0, 0.01, -0.075] }, { top: furLight });
      k.add(sph(1, 12, 10), white, { s: [0.064, 0.066, 0.09], p: [0, 0.022, -0.17] });
    }, [0.35, 0, 0]);
    r.part('legFL', 'body', [0.075, -0.1, 0.115], (k) => {
      k.add(cap(0.036, 0.04, 8), fur, { p: [0, -0.03, 0] });
      k.add(sph(1, 8, 6), socks, { s: [0.034, 0.056, 0.038], p: [0, -0.062, 0.004] });
      k.add(sph(1, 8, 6), socks, { s: [0.033, 0.026, 0.045], p: [0, -0.088, 0.014] });
    });
    r.part('legFR', 'body', [-0.075, -0.1, 0.115], (k) => {
      k.add(cap(0.036, 0.04, 8), fur, { p: [0, -0.03, 0] });
      k.add(sph(1, 8, 6), socks, { s: [0.034, 0.056, 0.038], p: [0, -0.062, 0.004] });
      k.add(sph(1, 8, 6), socks, { s: [0.033, 0.026, 0.045], p: [0, -0.088, 0.014] });
    });
    r.part('legBL', 'body', [0.085, -0.095, -0.115], (k) => {
      k.add(cap(0.04, 0.04, 8), fur, { p: [0, -0.032, 0] });
      k.add(sph(1, 8, 6), socks, { s: [0.037, 0.058, 0.042], p: [0, -0.062, 0.008] });
      k.add(sph(1, 8, 6), socks, { s: [0.036, 0.026, 0.05], p: [0, -0.092, 0.018] });
    });
    r.part('legBR', 'body', [-0.085, -0.095, -0.115], (k) => {
      k.add(cap(0.04, 0.04, 8), fur, { p: [0, -0.032, 0] });
      k.add(sph(1, 8, 6), socks, { s: [0.037, 0.058, 0.042], p: [0, -0.062, 0.008] });
      k.add(sph(1, 8, 6), socks, { s: [0.036, 0.026, 0.05], p: [0, -0.092, 0.018] });
    });
  },
  clips: {
    // 待机：呼吸、张望、抖耳朵，大尾巴和尾尖错开半拍慢慢摆
    idle(p, t) {
      p.squash = 0.018 * Math.sin(t * 2.2);
      const sway = Math.sin(t * 1.4);
      p.r('head', 0.04 * Math.sin(t * 1.15), 0.32 * Math.sin(t * 0.5) + 0.07 * Math.sin(t * 1.7), 0.06 * Math.sin(t * 0.8));
      const tw = Math.max(0, Math.sin(t * 0.9)) ** 8;
      const tw2 = Math.max(0, Math.sin(t * 0.9 + 2.3)) ** 8;
      p.r('earL', -0.05 * Math.sin(t * 2.0), 0, -0.14 * tw);
      p.r('earR', -0.05 * Math.sin(t * 2.0 + 1), 0, 0.14 * tw2);
      p.r('tail', 0.05 * sway, 0.3 * Math.sin(t * 1.6), 0);
      p.r('tailTip', 0.06 * sway, 0.38 * Math.sin(t * 1.6 - 0.7), 0);
    },
    // 小跑：轻快的对角步，大尾巴在身后飘起来、尾尖跟着晃
    move(p, t, ph) {
      const u = ph - Math.floor(ph);
      const s = Math.sin(TAU * u);
      p.lift = 0.016 * (0.5 - 0.5 * Math.cos(TAU * u * 2));
      p.squash = 0.025 * Math.sin(TAU * u * 2 + 0.8) - 0.015;
      p.pitch = -0.04 + 0.025 * Math.sin(TAU * u * 2 + 0.5);
      p.roll = 0.03 * s;
      const sw = 0.62 * s;
      p.r('legFL', sw, 0, 0); p.r('legBR', sw * 0.9, 0, 0);
      p.r('legFR', -sw, 0, 0); p.r('legBL', -sw * 0.9, 0, 0);
      p.r('head', -0.05 + 0.04 * Math.sin(TAU * u * 2), 0.05 * s, 0);
      p.r('earL', -0.08 + 0.06 * Math.sin(TAU * u * 2 + 1), 0, -0.06);
      p.r('earR', -0.08 + 0.06 * Math.sin(TAU * u * 2 + 1), 0, 0.06);
      p.r('tail', 0.22 + 0.08 * Math.sin(TAU * u * 2 + 0.6), 0.12 * Math.sin(TAU * u), 0);
      p.r('tailTip', -0.12 + 0.1 * Math.sin(TAU * u * 2 + 1.4), 0.2 * Math.sin(TAU * u - 0.8), 0);
    },
    // 坐下：后腿收起、前腿撑直，大尾巴弯到身侧
    sit(p, t) {
      p.pitch = -0.42; p.lift = -0.06;
      p.squash = 0.03 + 0.02 * Math.sin(t * 2.2);
      p.r('head', 0.42 + 0.04 * Math.sin(t * 1.5), 0.26 * Math.sin(t * 0.55), 0.06 * Math.sin(t * 1.0));
      p.r('legBL', -0.95, 0.3, 0); p.r('legBR', -0.95, -0.3, 0);
      p.r('legFL', 0.28 + 0.05 * Math.sin(t * 2.8), 0, 0); p.r('legFR', 0.28 + 0.05 * Math.sin(t * 2.8 + 1.7), 0, 0);
      p.r('earL', 0.06, 0, 0); p.r('earR', 0.06, 0, 0);
      p.r('tail', -0.1, -0.75, 0.05);
      p.r('tailTip', 0.12, -0.5 + 0.1 * Math.sin(t * 2.2), 0);
    },
    // 蜷成一团睡：身体压扁、头贴着身子，大尾巴从左侧绕到前面，白色尾尖正好盖住鼻子
    sleep(p, t) {
      const br = Math.sin(t * 1.35);
      p.squash = -0.26 + 0.035 * br;
      p.pitch = 0.05;
      p.blink = 1;
      p.roll = -0.06;
      p.r('head', 0.42 + 0.03 * br, 0.72, -0.3);
      p.r('earL', -0.35, 0, -0.45); p.r('earR', -0.35, 0, 0.45);
      p.r('legFL', -0.5, 0.3, 0); p.r('legFR', -0.5, -0.3, 0);
      p.r('legBL', -0.45, 0.55, 0); p.r('legBR', -0.45, -0.55, 0);
      p.r('tail', -0.1, -2.0, 0.15);
      p.m('tail', 0.06, 0.06, 0.34);
      p.r('tailTip', 0.15, -1.13, 0);
    },
    // 吃东西：低头到地面，小口啃，耳朵一抖一抖，尾巴慢悠悠地摆
    eat(p, t) {
      const nib = Math.sin(t * 14);
      p.pitch = 0.15;
      p.squash = 0.018 * nib;
      p.r('legFL', 0.15, 0, 0); p.r('legFR', 0.15, 0, 0);
      p.r('head', 0.68 + 0.04 * Math.sin(t * 7), 0.06 * Math.sin(t * 2.2), 0.05 * nib);
      p.r('earL', 0.15 + 0.04 * nib, 0, -0.1); p.r('earR', 0.15 - 0.04 * nib, 0, 0.1);
      p.r('tail', 0.15, 0.28 * Math.sin(t * 3.4), 0);
      p.r('tailTip', 0.05, 0.34 * Math.sin(t * 3.4 - 0.7), 0);
    },
    // 开心：原地蹦跳，尾巴快活地左右甩
    happy(p, t) {
      const j = Math.abs(Math.sin(t * 5.8));
      p.lift = 0.12 * j;
      p.squash = 0.06 * j - 0.09 * (1 - j);
      p.pitch = -0.18 * j;
      p.roll = 0.06 * Math.sin(t * 2.9);
      p.r('head', 0.05 - 0.16 * j, 0, 0.2 * Math.sin(t * 4.2));
      p.r('earL', 0.1 - 0.22 * j, 0, -0.1 * j); p.r('earR', 0.1 - 0.22 * j, 0, 0.1 * j);
      p.r('legFL', -0.6 * j, 0, 0); p.r('legFR', -0.6 * j, 0, 0);
      p.r('legBL', 0.5 * j, 0, 0); p.r('legBR', 0.5 * j, 0, 0);
      p.r('tail', 0.15 * j, 0.55 * Math.sin(t * 15) * (0.5 + 0.5 * j), 0);
      p.r('tailTip', 0.05 * j, 0.5 * Math.sin(t * 15 - 0.8), 0);
    },
    // 说话：点头、歪头，尾巴尖轻轻勾
    talk(p, t) {
      const n = Math.sin(t * 9) * sm(0, 0.25, t);
      p.squash = 0.014 * Math.sin(t * 2.4);
      p.r('head', 0.05 + 0.16 * n, 0.14 * Math.sin(t * 2.5), 0.16 * Math.sin(t * 3.2));
      p.r('earL', 0.06 * n, 0, -0.08 * Math.max(0, Math.sin(t * 3.0)) ** 6);
      p.r('earR', 0.06 * n, 0, 0.08 * Math.max(0, Math.sin(t * 3.0 + 1.5)) ** 6);
      p.r('tail', 0, 0.3 * Math.sin(t * 2.6), 0);
      p.r('tailTip', 0, 0.4 * Math.sin(t * 2.6 - 0.7), 0);
    },
    // 招牌动作：扑跃——先压低身子、屁股左右晃蓄力，然后蹬地腾空扑出去，前爪前伸、后腿蹬直，落地再压低缓冲
    special(p, t) {
      const c = (t / 1.2) % 1;
      const crouch = cpulse(-0.1, 0.28, c, 0.14);
      const air = c > 0.24 && c < 0.64 ? Math.sin(Math.PI * sat((c - 0.24) / 0.4)) : 0;
      const land = cpulse(0.62, 0.86, c, 0.1);
      p.lift = 0.18 * air;
      p.squash = -0.2 * crouch - 0.15 * land + 0.08 * air;
      p.pitch = 0.1 * crouch - 0.45 * air + 0.08 * land;
      p.roll = 0.06 * Math.sin(c * 38) * crouch;
      p.r('legFL', -0.9 * air - 0.5 * crouch + 0.35 * land, 0, 0.1 * crouch);
      p.r('legFR', -0.9 * air - 0.5 * crouch + 0.35 * land, 0, -0.1 * crouch);
      p.r('legBL', 0.85 * air - 0.5 * crouch + 0.3 * land, 0, 0);
      p.r('legBR', 0.85 * air - 0.5 * crouch + 0.3 * land, 0, 0);
      p.r('head', -0.2 * air + 0.05 * crouch + 0.18 * land, 0.06 * Math.sin(c * 20) * crouch, 0);
      p.r('earL', -0.4 * air - 0.12 * crouch, 0, -0.1 * air); p.r('earR', -0.4 * air - 0.12 * crouch, 0, 0.1 * air);
      p.r('tail', -0.35 * crouch + 0.45 * air + 0.1 * land, 0.45 * Math.sin(c * 50) * crouch, 0);
      p.r('tailTip', -0.2 * crouch - 0.1 * air + 0.1 * land, 0.4 * Math.sin(c * 50 - 0.8) * crouch + 0.15 * air, 0);
    },
  },
} satisfies SpeciesDef;
