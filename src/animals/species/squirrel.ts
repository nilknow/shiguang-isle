// 松鼠：红棕色的小松鼠，圆耳朵、小门牙、黄色围巾，身后翘着一条大蓬尾，手里总想捧点什么（比如一颗橡果）。
import { sph, cap, tor } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { sm, sat, cpulse } from '../anim';

const fur = shade(C.autumnBrown, -0.05);
const furLight = shade(C.autumnBrown, 0.2);
const cream = C.furCream;
const white = C.furWhite;
const scarf = C.clothYellow;

export default {
  id: 'squirrel',
  name: '松鼠',
  bio: '忙忙碌碌的小松鼠，把每一颗橡果都当成宝贝藏好。',
  lines: ['嘘——我在埋宝贝，你别告诉别人哦。', '这颗橡果是最大的一颗，先分你一半。', '尾巴蓬松的时候，说明今天心情很好。', '小事也要认真做，比如晒一颗橡果。'],
  likes: ['橡果', '松子', '枫糖'],
  kind: 'ground',
  move: 'hop',
  speed: 1.3,
  stride: 0.5,
  radius: 0.2,
  height: 0.4,
  habitat: 'hab_squirrel_tree',
  island: 'maple',
  build(r) {
    r.part('body', null, [0, 0.145, 0], (k) => {
      k.add(sph(1, 16, 12), fur, { s: [0.115, 0.108, 0.135], p: [0, 0.005, 0] }, { top: furLight, ao: 0.2 });
      // 奶白色的小肚皮
      k.add(sph(1, 12, 8), cream, { s: [0.085, 0.088, 0.085], p: [0, -0.012, 0.07] });
      // 黄色小围巾：一圈 + 结 + 两条垂下的带子
      k.add(tor(0.075, 0.022, 8, 18), scarf, { p: [0, 0.085, 0.08], r: [-0.86, 0, 0] });
      k.add(sph(1, 8, 6), scarf, { s: [0.026, 0.024, 0.024], p: [0.05, 0.058, 0.13] }, { top: shade(scarf, 0.3) });
      k.add(sph(1, 8, 6), scarf, { s: [0.018, 0.032, 0.012], p: [0.07, 0.024, 0.138], r: [0.25, 0, -0.35] }, { top: shade(scarf, 0.3) });
      k.add(sph(1, 8, 6), scarf, { s: [0.016, 0.026, 0.012], p: [0.04, 0.028, 0.145], r: [0.3, 0, 0.15] }, { top: shade(scarf, 0.3) });
    });
    r.part('head', 'body', [0, 0.078, 0.105], (k) => {
      k.add(sph(1, 16, 12), fur, { s: [0.105, 0.1, 0.1], p: [0, 0.065, 0.04] }, { top: furLight });
      // 鼓鼓的奶白脸颊 + 嘴筒
      k.add(sph(1, 10, 8), cream, { s: [0.05, 0.044, 0.046], p: [0.055, 0.03, 0.085], r: [0, 0.45, 0], mirror: true });
      k.add(sph(1, 10, 8), cream, { s: [0.04, 0.033, 0.038], p: [0, 0.034, 0.125] });
      // 小黑鼻头 + 两颗小门牙
      k.add(sph(1, 8, 6), C.nose, { s: [0.018, 0.013, 0.012], p: [0, 0.05, 0.16] });
      k.add(sph(1, 6, 6), white, { s: [0.0075, 0.011, 0.006], p: [0.0078, 0.012, 0.153], mirror: true });
      // 腮红
      k.add(sph(1, 8, 6), C.blush, { s: [0.022, 0.014, 0.007], p: [0.082, 0.04, 0.1], r: [0, 0.65, 0], mirror: true });
    });
    r.part('eyes', 'head', [0, 0.08, 0.125], (k) => {
      k.add(sph(1, 10, 8), C.eye, { s: [0.022, 0.028, 0.014], p: [0.054, 0, 0], mirror: true });
      k.add(sph(0.0075, 8, 6), C.white, { p: [0.047, 0.011, 0.012], mirror: true });
    });
    r.part('earL', 'head', [0.066, 0.142, 0.03], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.034, 0.042, 0.02], p: [0, 0.02, 0] }, { top: C.furBrown });
      k.add(sph(1, 8, 6), C.pinkEar, { s: [0.02, 0.028, 0.01], p: [0, 0.018, 0.014] });
    }, [-0.04, 0, -0.22]);
    r.part('earR', 'head', [-0.066, 0.142, 0.03], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.034, 0.042, 0.02], p: [0, 0.02, 0] }, { top: C.furBrown });
      k.add(sph(1, 8, 6), C.pinkEar, { s: [0.02, 0.028, 0.01], p: [0, 0.018, 0.014] });
    }, [-0.04, 0, 0.22]);
    // 大蓬尾分两段：尾根向后翘，尾身再向前卷成一个问号
    r.part('tail', 'body', [0, 0.02, -0.12], (k) => {
      k.add(sph(1, 12, 10), fur, { s: [0.05, 0.07, 0.065], p: [0, 0.045, -0.03] }, { top: furLight });
    }, [-0.5, 0, 0]);
    r.part('tailTip', 'tail', [0, 0.105, -0.045], (k) => {
      k.add(sph(1, 16, 12), fur, { s: [0.075, 0.105, 0.068], p: [0, 0.075, 0] }, { top: furLight });
      k.add(sph(1, 12, 10), fur, { s: [0.055, 0.058, 0.052], p: [0, 0.145, 0.02] }, { top: shade(C.autumnBrown, 0.32) });
    }, [0.95, 0, 0]);
    r.part('legBL', 'body', [0.072, -0.06, -0.035], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.058, 0.07, 0.085], p: [0, 0, -0.005] }, { top: furLight });
      k.add(sph(1, 10, 8), cream, { s: [0.04, 0.026, 0.066], p: [0, -0.059, 0.03] });
    });
    r.part('legBR', 'body', [-0.072, -0.06, -0.035], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.058, 0.07, 0.085], p: [0, 0, -0.005] }, { top: furLight });
      k.add(sph(1, 10, 8), cream, { s: [0.04, 0.026, 0.066], p: [0, -0.059, 0.03] });
    });
    r.part('armL', 'body', [0.082, 0.005, 0.055], (k) => {
      k.add(cap(0.026, 0.028, 8), fur, { p: [0, -0.03, 0.006], r: [-0.25, 0, 0] }, { top: furLight });
      k.add(sph(1, 8, 6), cream, { s: [0.027, 0.022, 0.03], p: [0, -0.058, 0.02] });
    }, [-0.1, 0, -0.25]);
    r.part('armR', 'body', [-0.082, 0.005, 0.055], (k) => {
      k.add(cap(0.026, 0.028, 8), fur, { p: [0, -0.03, 0.006], r: [-0.25, 0, 0] }, { top: furLight });
      k.add(sph(1, 8, 6), cream, { s: [0.027, 0.022, 0.03], p: [0, -0.058, 0.02] });
    }, [-0.1, 0, 0.25]);
    // 一颗橡果：平时藏在肚子里，坐/吃/埋果时移到爪子上
    r.part('acorn', 'body', [0, -0.02, 0.05], (k) => {
      k.add(sph(1, 10, 8), C.autumnBrown, { s: [0.03, 0.036, 0.03], p: [0, 0, 0] }, { top: shade(C.autumnBrown, 0.25) });
      k.add(sph(1, 8, 6), C.trunk, { s: [0.035, 0.02, 0.035], p: [0, 0.027, 0] });
      k.add(sph(1, 6, 6), C.trunk, { s: [0.007, 0.015, 0.007], p: [0, 0.048, 0.004], r: [0.3, 0, 0] });
    });
  },
  clips: {
    // 待机：呼吸、张望、抖圆耳朵，大尾巴像小旗子一样慢慢晃
    idle(p, t) {
      p.squash = 0.02 * Math.sin(t * 2.6);
      p.r('head', 0.04 * Math.sin(t * 1.3), 0.34 * Math.sin(t * 0.55) + 0.08 * Math.sin(t * 1.9), 0.07 * Math.sin(t * 0.9));
      const tw = Math.max(0, Math.sin(t * 1.0)) ** 8;
      const tw2 = Math.max(0, Math.sin(t * 1.0 + 2.5)) ** 8;
      p.r('earL', -0.06 * Math.sin(t * 2.3), 0, -0.18 * tw);
      p.r('earR', -0.06 * Math.sin(t * 2.3 + 1), 0, 0.18 * tw2);
      p.r('tail', 0.06 * Math.sin(t * 1.7), 0.22 * Math.sin(t * 1.5), 0.06 * Math.sin(t * 1.5 - 0.5));
      p.r('tailTip', -0.12 + 0.08 * Math.sin(t * 1.7 + 0.8), 0.28 * Math.sin(t * 1.5 - 0.7), 0.1 * Math.sin(t * 1.5 - 1.0));
      p.r('armL', 0.1 * Math.sin(t * 2.6), 0, 0); p.r('armR', 0.1 * Math.sin(t * 2.6 + 0.6), 0, 0);
    },
    // 蹦跳：后腿一蹬腾空，前爪往前收，大尾巴在腾空时被风压得往后倒、落地又弹回来
    move(p, t, ph) {
      const u = ph - Math.floor(ph);
      const air = sm(0.06, 0.2, u) * (1 - sm(0.52, 0.66, u));
      const arc = Math.sin(Math.PI * sat((u - 0.06) / 0.6));
      p.lift = 0.07 * arc;
      p.squash = -0.14 * cpulse(0.82, 1.0, u, 0.1) - 0.1 * cpulse(0.64, 0.8, u, 0.08) + 0.08 * air;
      p.pitch = -0.22 * cpulse(0.04, 0.3, u, 0.12) + 0.18 * cpulse(0.36, 0.66, u, 0.12);
      const hind = 0.8 * cpulse(0.0, 0.26, u, 0.1) - 0.45 * cpulse(0.42, 0.72, u, 0.1);
      p.r('legBL', hind, 0, 0); p.r('legBR', hind, 0, 0);
      const fore = -0.9 * cpulse(0.06, 0.4, u, 0.12) - 0.3 * cpulse(0.5, 0.76, u, 0.1);
      p.r('armL', fore, 0, 0); p.r('armR', fore, 0, 0);
      p.r('tail', -0.22 * air + 0.1 * cpulse(0.6, 0.86, u, 0.1), 0, 0);
      p.r('tailTip', -0.45 * air + 0.25 * cpulse(0.6, 0.86, u, 0.1), 0, 0);
      p.r('head', -0.08 * air, 0, 0);
      p.r('earL', -0.3 * air, 0, 0); p.r('earR', -0.3 * air, 0, 0);
    },
    // 坐着捧橡果：身体立起来，两只前爪把橡果捧在胸前，大尾巴稳稳地立在身后
    sit(p, t) {
      const br = Math.sin(t * 2.2);
      p.pitch = -0.36; p.lift = -0.045;
      p.squash = 0.03 + 0.02 * br;
      p.r('head', 0.36 + 0.04 * Math.sin(t * 1.6), 0.16 * Math.sin(t * 0.6), 0.05 * Math.sin(t * 1.1));
      p.r('legBL', -0.7, 0.45, 0); p.r('legBR', -0.7, -0.45, 0);
      p.r('armL', -1.2, 0, -0.75); p.m('armL', -0.01, 0.015, 0.075);
      p.r('armR', -1.2, 0, 0.75); p.m('armR', 0.01, 0.015, 0.075);
      p.m('acorn', 0, 0.035, 0.16);
      p.r('earL', 0.05, 0, 0); p.r('earR', 0.05, 0, 0);
      p.r('tail', 0.06 * br, 0.12 * Math.sin(t * 1.8), 0);
      p.r('tailTip', -0.05 + 0.06 * br, 0.22 * Math.sin(t * 1.8 - 0.6), 0);
    },
    // 打盹：压扁趴下、闭眼垂耳，大尾巴卷下来盖在身上当被子
    sleep(p, t) {
      const br = Math.sin(t * 1.6);
      p.squash = -0.24 + 0.035 * br;
      p.pitch = 0.06;
      p.blink = 1;
      p.r('head', 0.5 + 0.03 * br, 0.3, 0.14);
      p.r('earL', -0.4, 0, -0.4); p.r('earR', -0.4, 0, 0.4);
      p.r('legBL', -0.5, 0.45, 0); p.r('legBR', -0.5, -0.45, 0);
      p.r('armL', -0.6, 0, -0.3); p.r('armR', -0.6, 0, 0.3);
      p.r('tail', -0.35, 0, 0.2);
      p.m('tail', 0, 0, 0.06);
      p.r('tailTip', 0.75, 0, 0.25);
    },
    // 快速啃食：两手把橡果举到嘴边，脑袋一耸一耸地小口猛啃，腮帮子都在动
    eat(p, t) {
      const nib = Math.sin(t * 22);
      const bob = 0.012 * nib;
      p.pitch = -0.04;
      p.squash = 0.03 + 0.02 * nib;
      p.r('head', 0.75 + 0.05 * nib, 0.05 * Math.sin(t * 3.1), 0.05 * nib);
      p.r('earL', 0.12 + 0.05 * nib, 0, -0.1); p.r('earR', 0.12 - 0.05 * nib, 0, 0.1);
      p.r('legBL', -0.35, 0.35, 0); p.r('legBR', -0.35, -0.35, 0);
      p.r('armL', -1.35 + 0.04 * nib, 0, -0.8); p.m('armL', -0.01, 0.0 + bob, 0.09);
      p.r('armR', -1.35 - 0.04 * nib, 0, 0.8); p.m('armR', 0.01, 0.0 - bob, 0.09);
      p.m('acorn', 0, 0.0 + bob, 0.175);
      p.r('tail', 0.04 * nib, 0.16 * Math.sin(t * 3.6), 0);
      p.r('tailTip', -0.06 + 0.06 * nib, 0.24 * Math.sin(t * 3.6 - 0.6), 0);
    },
    // 开心：原地小跳 + 挥前爪 + 大尾巴左右猛甩
    happy(p, t) {
      const j = Math.abs(Math.sin(t * 7));
      p.lift = 0.075 * j;
      p.squash = 0.05 * j - 0.08 * (1 - j);
      p.pitch = -0.14 * j;
      p.roll = 0.08 * Math.sin(t * 3.5);
      p.r('head', 0.04 - 0.12 * j, 0, 0.2 * Math.sin(t * 4.6));
      p.r('earL', 0.1 - 0.15 * j, 0, -0.1 * j); p.r('earR', 0.1 - 0.15 * j, 0, 0.1 * j);
      p.r('armL', -1.6 * j - 0.2, 0, 0.2 - 0.3 * j); p.r('armR', -1.6 * j - 0.2, 0, -0.2 + 0.3 * j);
      p.r('legBL', 0.5 * j, 0, 0); p.r('legBR', 0.5 * j, 0, 0);
      p.r('tail', -0.15 * j, 0.45 * Math.sin(t * 16), 0);
      p.r('tailTip', 0.1 * j, 0.5 * Math.sin(t * 16 - 0.7), 0.1 * Math.sin(t * 8));
    },
    // 说话：点头、歪头，两只小前爪比划着，尾巴尖跟着晃
    talk(p, t) {
      const n = Math.sin(t * 10) * sm(0, 0.25, t);
      p.squash = 0.014 * Math.sin(t * 2.6);
      p.r('head', 0.05 + 0.16 * n, 0.14 * Math.sin(t * 2.8), 0.16 * Math.sin(t * 3.5));
      p.r('earL', 0.06 * n, 0, -0.08 * Math.max(0, Math.sin(t * 3.2)) ** 6);
      p.r('earR', 0.06 * n, 0, 0.08 * Math.max(0, Math.sin(t * 3.2 + 1.5)) ** 6);
      p.r('armL', -0.5 - 0.3 * n, 0, -0.25); p.r('armR', -0.5 + 0.3 * n, 0, 0.25);
      p.r('tail', 0, 0.2 * Math.sin(t * 3), 0); p.r('tailTip', 0, 0.3 * Math.sin(t * 3 - 0.6), 0);
    },
    // 招牌动作：刨土埋果——前爪交替飞快刨坑 → 把橡果放进坑里 → 再把土拨回去盖好，尾巴高高翘着
    special(p, t) {
      const c = (t / 2.4) % 1;
      const dig = cpulse(-0.06, 0.46, c, 0.08);
      const place = cpulse(0.44, 0.66, c, 0.06);
      const cover = cpulse(0.64, 1.0, c, 0.08);
      const scratch = Math.sin(t * 22);
      const down = dig + place + cover;
      const dg = dig + cover * 0.8;
      p.pitch = 0.2 * dig + 0.2 * place + 0.2 * cover;
      p.lift = -0.03 * down;
      p.squash = -0.04 * down + 0.025 * scratch * (dig + cover);
      p.roll = 0.06 * scratch * (dig + cover);
      // 两只前爪交替刨土 / 一起把橡果放进坑里
      p.r('armL', (-0.9 + 0.65 * scratch) * dg - 1.25 * place, 0, -0.3 * dg - 0.7 * place);
      p.m('armL', -0.03 * place, -0.03 * place, 0.06 * place);
      p.r('armR', (-0.9 - 0.65 * scratch) * dg - 1.25 * place, 0, 0.3 * dg + 0.7 * place);
      p.m('armR', 0.03 * place, -0.03 * place, 0.06 * place);
      p.r('head', 0.45 * dig + 0.4 * place + 0.45 * cover + 0.04 * scratch * dg, 0.1 * scratch * (dig + cover), 0.08 * scratch * dg);
      p.r('earL', 0.15, 0, -0.1); p.r('earR', 0.15, 0, 0.1);
      p.r('legBL', -0.2 * down, 0.2, 0); p.r('legBR', -0.2 * down, -0.2, 0);
      p.r('tail', -0.15 * (dig + cover), 0.35 * Math.sin(t * 7), 0);
      p.r('tailTip', 0.1 * place, 0.45 * Math.sin(t * 7 - 0.6), 0.15 * Math.sin(t * 7));
      // 橡果：刨土时藏在身上；埋的时候放到面前的土坑里；盖上土之后再藏回去
      const show = c > 0.44 && c < 0.84 ? 1 : 0;
      p.m('acorn', 0, show * (-0.012 - 0.014 * cover), show * 0.19);
    },
  },
} satisfies SpeciesDef;
