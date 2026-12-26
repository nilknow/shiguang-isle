// 蜜蜂：毛茸茸的黄黑条纹小蜜蜂，大眼睛、一对触角、两对薄翅、小刺，头上别着一朵小花。
// 空中物种：以身体中心为原点；idle 是悬停，special 是蜜蜂的摇摆舞（尾巴左右快速摆、身体转小圈）。
import { sph, cone, lump, capsuleTube, type Kit } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { TAU, sm } from '../anim';

const gold = C.gold, yellow = C.yellow, stripe = C.furBlack, fuzz = C.lemon, wingCol = C.iceLight;

/** 左侧两片薄翅（前翅大、后翅小，向 +X 伸出，后翅略向后掠） */
function wing(k: Kit) {
  k.add(sph(1, 14, 8), wingCol, { s: [0.086, 0.004, 0.034], p: [0.075, 0, 0.022], r: [0, -0.28, 0] }, { top: C.white });
  k.add(sph(1, 10, 6), wingCol, { s: [0.062, 0.004, 0.028], p: [0.058, 0, -0.042], r: [0, 0.32, 0] }, { top: C.white });
}

/** 腹部的三条黑环带：z 位置与略大于腹部的截面 */
function stripes(k: Kit) {
  k.add(sph(1, 12, 8), stripe, { s: [0.057, 0.061, 0.018], p: [0, -0.004, -0.03] });
  k.add(sph(1, 12, 8), stripe, { s: [0.06, 0.064, 0.018], p: [0, -0.004, -0.068] });
  k.add(sph(1, 12, 8), stripe, { s: [0.051, 0.054, 0.016], p: [0, -0.004, -0.105] });
}

export default {
  id: 'bee',
  name: '蜜蜂',
  bio: '小小的身体里装着停不下来的干劲。',
  lines: ['嗡嗡嗡——我今天采了满满一篮子花蜜！', '别看我小，我认得每一朵花的名字。', '忙的时候也要记得停下来闻闻花香哦。', '一朵一朵来，花蜜总会攒够的。'],
  likes: ['花蜜', '花粉', '甜果'],
  kind: 'air',
  move: 'flutter',
  speed: 0.9,
  stride: 1,
  radius: 0.14,
  height: 0.16,
  habitat: 'hab_hive',
  build(r) {
    r.part('body', null, [0, 0, 0], (k) => {
      // 金黄色胸部 + 一圈毛茸茸的绒毛（低细分团块）
      k.add(sph(1, 14, 10), gold, { s: [0.06, 0.064, 0.066], p: [0, 0, 0.012] }, { top: yellow });
      k.add(lump(0.048, 7, 0.11, 3.2, 2), fuzz, { s: [1.12, 0.78, 1.05], p: [0, 0.034, 0.008] }, { top: C.cream });
      k.add(lump(0.04, 11, 0.1, 3.4, 2), fuzz, { s: [1.15, 0.85, 0.6], p: [0, 0.01, 0.056] }, { top: C.cream });
    });
    r.part('tail', 'body', [0, 0, -0.035], (k) => {
      // 条纹腹部 + 三条黑环带 + 小刺
      k.add(sph(1, 14, 10), gold, { s: [0.056, 0.06, 0.085], p: [0, -0.004, -0.06] }, { top: yellow });
      stripes(k);
      k.add(cone(0.014, 0.04, 8), C.furDark, { p: [0, -0.008, -0.155], r: [-Math.PI / 2, 0, 0] }, { top: C.furBlack });
    });
    r.part('head', 'body', [0, 0.008, 0.075], (k) => {
      // 深棕色小脑袋 + 小口鼻
      k.add(sph(1, 14, 10), C.furDark, { s: [0.058, 0.058, 0.052], p: [0, 0.006, 0.03] }, { top: shade(C.furDark, 0.18) });
      k.add(sph(1, 8, 6), C.furTan, { s: [0.026, 0.02, 0.018], p: [0, -0.014, 0.07] });
      // 腮红
      k.add(sph(1, 8, 6), C.blush, { s: [0.014, 0.009, 0.006], p: [0.043, 0, 0.064], r: [0, 0.5, 0], mirror: true });
      // 头侧的小花（五片粉白花瓣 + 黄花心 + 一片绿叶）
      k.group({ p: [0.044, 0.048, 0.032], r: [0.2, 1.0, 0.45] }, () => {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU;
          k.add(sph(1, 8, 6), C.clothPink, { s: [0.012, 0.017, 0.006], p: [Math.sin(a) * 0.017, Math.cos(a) * 0.017, 0.004], r: [0, 0, -a] }, { top: C.white });
        }
        k.add(sph(0.012, 8, 6), yellow, { p: [0, 0, 0.009] });
        k.add(sph(1, 8, 6), C.leaf, { s: [0.015, 0.007, 0.024], p: [0.024, -0.02, -0.008], r: [0.3, 0.4, 0.5] });
      });
    });
    r.part('eyes', 'head', [0, 0.014, 0.07], (k) => {
      k.add(sph(1, 12, 10), C.eye, { s: [0.024, 0.03, 0.016], p: [0.031, 0, 0], mirror: true });
      k.add(sph(0.0075, 8, 6), C.white, { p: [0.025, 0.011, 0.014], mirror: true });
      k.add(sph(0.004, 6, 4), C.white, { p: [0.038, -0.009, 0.013], mirror: true });
    });
    r.part('antL', 'head', [0.02, 0.052, 0.04], (k) => {
      // 触角：弯弯的细杆 + 黄色小球
      k.add(capsuleTube([[0, 0, 0], [0.012, 0.034, 0.012], [0.03, 0.06, 0.022]], 0.005, 6, 4), C.furBlack);
      k.add(sph(0.011, 8, 6), yellow, { p: [0.03, 0.06, 0.022] }, { top: C.lemon });
    }, [-0.1, 0, -0.25]);
    r.part('antR', 'head', [-0.02, 0.052, 0.04], (k) => k.group({ s: [-1, 1, 1] }, () => {
      k.add(capsuleTube([[0, 0, 0], [0.012, 0.034, 0.012], [0.03, 0.06, 0.022]], 0.005, 6, 4), C.furBlack);
      k.add(sph(0.011, 8, 6), yellow, { p: [0.03, 0.06, 0.022] }, { top: C.lemon });
    }), [-0.1, 0, 0.25]);
    r.part('wingL', 'body', [0.028, 0.058, 0.005], (k) => wing(k), [0, 0.45, 0.25]);
    r.part('wingR', 'body', [-0.028, 0.058, 0.005], (k) => k.group({ s: [-1, 1, 1] }, () => wing(k)), [0, -0.45, -0.25]);
    r.part('legs', 'body', [0, -0.05, 0.02], (k) => {
      // 两对悬空的小细腿（沿 +X 建一条再镜像）
      for (const z of [0.022, -0.018]) {
        k.add(capsuleTube([[0.03, 0, z], [0.038, -0.022, z + 0.004], [0.032, -0.04, z + 0.012]], 0.0045, 4, 4), C.furBlack, { mirror: true });
        k.add(sph(0.007, 6, 4), C.furDark, { p: [0.032, -0.041, z + 0.014], mirror: true });
      }
    });
  },
  clips: {
    // 悬停待机：高频振翅（模糊成小残影）、身体上下轻浮、小脚垂着晃、触角摆动
    idle(p, t) {
      const f = Math.sin(t * TAU * 9.5);
      p.lift = 0.012 * Math.sin(t * 2.6) + 0.004 * f;
      p.pitch = -0.08 + 0.05 * Math.sin(t * 2.6 + 0.8);
      p.roll = 0.05 * Math.sin(t * 1.7);
      p.r('wingL', 0, -0.1, 0.45 + 0.55 * f); p.r('wingR', 0, 0.1, -0.45 - 0.55 * f);
      p.r('head', 0.05 * Math.sin(t * 2.6), 0.22 * Math.sin(t * 1.3), 0.08 * Math.sin(t * 2.1));
      p.r('antL', 0.12 * Math.sin(t * 5.2), 0, 0.1 * Math.sin(t * 3.1)); p.r('antR', 0.12 * Math.sin(t * 5.2 + 1), 0, -0.1 * Math.sin(t * 3.1));
      p.r('tail', 0.08 * Math.sin(t * 2.6 + 0.5), 0.12 * Math.sin(t * 3.4), 0);
      p.r('legs', 0.2 * Math.sin(t * 2.6 + 1), 0, 0.08 * Math.sin(t * 1.7));
    },
    // 飞行：身体前倾，翅膀按相位 ph 快速振翅（每步 3 次），小脚向后收，尾巴微调方向
    move(p, t, ph) {
      const u = ph - Math.floor(ph);
      const f = Math.sin(TAU * ph * 3);
      p.lift = 0.012 * Math.sin(TAU * ph * 2) - 0.006 * f;
      p.pitch = -0.26 + 0.06 * Math.sin(TAU * ph * 2);
      p.roll = 0.08 * Math.sin(TAU * u);
      p.r('wingL', 0, -0.15, 0.5 + 0.6 * f); p.r('wingR', 0, 0.15, -0.5 - 0.6 * f);
      p.r('head', 0.14, 0.06 * Math.sin(TAU * u), 0);
      p.r('antL', -0.25, 0, 0.06 * f); p.r('antR', -0.25, 0, -0.06 * f);
      p.r('tail', 0.12 * f, 0.1 * Math.sin(TAU * u), 0);
      p.r('legs', 0.45 + 0.12 * f, 0, 0);
    },
    // 停在花瓣上歇脚：翅膀半拢轻轻扇，身体落下来一点，小脚踩稳，触角慢悠悠地晃
    sit(p, t) {
      const br = Math.sin(t * 2.2);
      const f = Math.sin(t * TAU * 1.4);
      p.squash = 0.025 * br;
      p.lift = -0.02 + 0.004 * br;
      p.pitch = -0.04;
      p.r('wingL', 0, 0.25, -0.45 + 0.28 * f); p.r('wingR', 0, -0.25, 0.45 - 0.28 * f);
      p.r('head', 0.06 * br, 0.28 * Math.sin(t * 0.9), 0.1 * Math.sin(t * 1.3));
      p.r('antL', 0.15 * Math.sin(t * 3.6), 0, 0.12 * Math.sin(t * 2.1)); p.r('antR', 0.15 * Math.sin(t * 3.6 + 1), 0, -0.12 * Math.sin(t * 2.1));
      p.r('tail', 0.12 + 0.08 * Math.sin(t * 2.2), 0.15 * Math.sin(t * 1.7), 0);
      p.r('legs', 0.5, 0, 0);
    },
    // 停在花上打盹：翅膀合拢垂下、小脚收起、闭眼，触角耷拉
    sleep(p, t) {
      const br = Math.sin(t * 1.8);
      p.squash = -0.04 + 0.03 * br;
      p.pitch = 0.16;
      p.lift = -0.028 + 0.004 * br;
      p.blink = 1;
      p.r('wingL', 0, 0.45, -1.15); p.r('wingR', 0, -0.45, 1.15);
      p.r('head', 0.32 + 0.03 * br, 0.15, 0.22);
      p.r('antL', 0.5, 0, -0.3); p.r('antR', 0.5, 0, 0.3);
      p.r('tail', -0.05, 0, 0);
      p.r('legs', 0.6, 0, 0);
    },
    // 吸花蜜：低头凑近花朵，翅膀慢扇保持平衡，触角快速抖动，小脚轻踩
    eat(p, t) {
      const s = Math.sin(t * 5.5);
      p.pitch = 0.34 + 0.06 * s;
      p.lift = -0.012 + 0.01 * Math.sin(t * 5.5 + 0.5);
      p.r('wingL', 0, -0.05, 0.3 + 0.16 * Math.sin(t * 6.5)); p.r('wingR', 0, 0.05, -0.3 - 0.16 * Math.sin(t * 6.5));
      p.r('head', 0.45 + 0.12 * s, 0.1 * Math.sin(t * 2.2), 0.08 * Math.sin(t * 3.1));
      p.r('antL', 0.25 * Math.sin(t * 12), 0, 0.15 * Math.sin(t * 9)); p.r('antR', 0.25 * Math.sin(t * 12 + 1.2), 0, -0.15 * Math.sin(t * 9));
      p.r('tail', 0.1 + 0.12 * s, 0.15 * Math.sin(t * 5.5), 0);
      p.r('legs', 0.5 + 0.15 * s, 0, 0);
    },
    // 开心：绕圈飞舞——翅膀飞快，身体侧倾打转、上下雀跃
    happy(p, t) {
      const f = Math.sin(t * TAU * 11);
      p.lift = 0.035 + 0.03 * Math.abs(Math.sin(t * 5.2)) + 0.004 * f;
      p.roll = 0.32 * Math.sin(t * 5.2);
      p.pitch = -0.12 + 0.12 * Math.sin(t * 5.2 + 1);
      p.squash = 0.04 * Math.sin(t * 10.4);
      p.r('wingL', 0, -0.15, 0.55 + 0.6 * f); p.r('wingR', 0, 0.15, -0.55 - 0.6 * f);
      p.r('head', -0.08, 0, 0.25 * Math.sin(t * 5.2));
      p.r('antL', 0.3 * f, 0, 0.2 * Math.sin(t * 10.4)); p.r('antR', 0.3 * f, 0, -0.2 * Math.sin(t * 10.4));
      p.r('tail', 0.15 * Math.sin(t * 10.4), 0.3 * Math.sin(t * 5.2), 0);
      p.r('legs', 0.2 * Math.sin(t * 10.4), 0, 0.2 * Math.sin(t * 5.2));
    },
    // 说话：一边悬停一边上下点动，触角快速摆动，脑袋歪来歪去
    talk(p, t) {
      const f = Math.sin(t * TAU * 9);
      const nod = Math.sin(t * 9) * sm(0, 0.3, t);
      p.lift = 0.012 * Math.sin(t * 3) + 0.004 * f;
      p.pitch = -0.06 + 0.08 * nod;
      p.r('wingL', 0, -0.1, 0.45 + 0.55 * f); p.r('wingR', 0, 0.1, -0.45 - 0.55 * f);
      p.r('head', 0.12 * nod, 0.15 * Math.sin(t * 2.6), 0.2 * Math.sin(t * 3.6));
      p.r('antL', 0.2 * nod, 0, 0.2 * Math.sin(t * 7)); p.r('antR', 0.2 * nod, 0, -0.2 * Math.sin(t * 7 + 1));
      p.r('tail', 0.08 * nod, 0.2 * Math.sin(t * 4.5), 0);
      p.r('legs', 0.25 * Math.sin(t * 4.5), 0, 0);
    },
    // 招牌动作：蜜蜂摇摆舞——翘起腹部左右快速摆，身体跟着转小圈、前后探步，翅膀嗡嗡不停
    special(p, t) {
      const c = t * 10;
      const w = Math.sin(c);
      const f = Math.sin(t * TAU * 10.5);
      p.lift = 0.018 + 0.008 * Math.sin(c * 2);
      p.roll = 0.2 * w;
      p.pitch = -0.08 + 0.12 * Math.sin(c * 0.5);
      p.squash = 0.03 * Math.sin(c * 2);
      p.r('body', 0, 0.35 * Math.sin(c * 0.5), 0);
      p.r('tail', 0.1, 0.85 * w, 0.25 * w);
      p.r('wingL', 0, -0.12, 0.5 + 0.6 * f); p.r('wingR', 0, 0.12, -0.5 - 0.6 * f);
      p.r('head', 0.06, -0.2 * w, 0.15 * w);
      p.r('antL', 0.25 * f, 0, 0.25 * w); p.r('antR', 0.25 * f, 0, 0.25 * w);
      p.r('legs', 0.35 + 0.25 * w, 0, 0.2 * w);
    },
  },
} satisfies SpeciesDef;
