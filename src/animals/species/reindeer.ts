// 驯鹿：棕色小驯鹿，奶白胸口和嘴筒、分叉的鹿角、红鼻子，脖子上挂着红项圈和金铃铛。
import { sph, cap, tor, tube, type Kit } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { sm, cpulse, TAU } from '../anim';

const fur = C.furBrown;
const furLight = shade(C.furBrown, 0.22);
const cream = C.furCream;
const white = C.furWhite;
const hoof = C.furDark;
const antler = shade(C.woodLight, 0.1);

/** 鹿角（左右各一根）：一根主干 + 三个分叉，每一件都沿 X 镜像，这样一次就能拼出两边 */
function addAntlers(k: Kit) {
  // 主干：从头顶向外上方弯
  k.add(tube([[0.03, -0.03, 0], [0.068, 0.055, 0], [0.1, 0.13, 0.015], [0.115, 0.205, 0.04]], 0.017, 6, 5), antler, { mirror: true });
  k.add(sph(0.018, 8, 6), antler, { p: [0.115, 0.208, 0.04], mirror: true });
  // 眉叉：往前伸
  k.add(tube([[0.058, 0.04, 0.008], [0.072, 0.062, 0.055], [0.068, 0.09, 0.092]], 0.012, 4, 4), antler, { mirror: true });
  k.add(sph(0.014, 6, 6), antler, { p: [0.068, 0.092, 0.095], mirror: true });
  // 中叉：往外上方
  k.add(tube([[0.095, 0.122, 0.012], [0.13, 0.16, 0], [0.155, 0.208, -0.012]], 0.012, 4, 4), antler, { mirror: true });
  k.add(sph(0.014, 6, 6), antler, { p: [0.156, 0.21, -0.013], mirror: true });
  // 顶叉：往里上方
  k.add(tube([[0.106, 0.175, 0.025], [0.078, 0.208, 0.035], [0.062, 0.255, 0.045]], 0.011, 4, 4), antler, { mirror: true });
  k.add(sph(0.013, 6, 6), antler, { p: [0.061, 0.258, 0.046], mirror: true });
}

export default {
  id: 'reindeer',
  name: '驯鹿',
  bio: '温柔稳重的小驯鹿，脖子上的铃铛会替你报平安。',
  lines: ['叮铃——听见铃声，就知道我在想你。', '雪落下来的时候，我的角上会开出一小朵白花。', '走慢一点，我陪你一起看路边的风景。', '红鼻子？那是因为我总想着温暖的事。'],
  likes: ['苔藓', '浆果', '胡萝卜'],
  kind: 'ground',
  move: 'walk',
  speed: 1.3,
  stride: 0.6,
  radius: 0.4,
  height: 0.95,
  habitat: 'hab_reindeer_bell',
  island: 'frost',
  build(r) {
    r.part('body', null, [0, 0.42, 0], (k) => {
      k.add(sph(1, 18, 12), fur, { s: [0.155, 0.15, 0.24], p: [0, 0, -0.01] }, { top: furLight, ao: 0.2 });
      // 奶白胸口
      k.add(sph(1, 12, 8), cream, { s: [0.115, 0.125, 0.13], p: [0, -0.035, 0.1] });
      // 脖子
      k.add(sph(1, 12, 8), fur, { s: [0.095, 0.115, 0.1], p: [0, 0.09, 0.15] }, { top: furLight });
      // 红项圈 + 金铃铛
      k.add(tor(0.098, 0.024, 8, 16), C.clothRed, { p: [0, 0.128, 0.185], r: [-0.8, 0, 0] });
      k.add(sph(0.045, 10, 8), C.gold, { p: [0, 0.035, 0.275] }, { top: C.clothYellow });
      k.add(sph(1, 8, 6), C.goldDark, { s: [0.016, 0.016, 0.012], p: [0, 0.078, 0.268] });
      k.add(sph(1, 8, 6), C.goldDark, { s: [0.026, 0.008, 0.012], p: [0, 0.006, 0.312] });
    });
    r.part('head', 'body', [0, 0.11, 0.2], (k) => {
      k.add(sph(1, 16, 12), fur, { s: [0.125, 0.12, 0.13], p: [0, 0.07, 0.055] }, { top: furLight });
      // 奶白脸颊 + 嘴筒
      k.add(sph(1, 10, 8), cream, { s: [0.052, 0.046, 0.05], p: [0.075, 0.032, 0.105], r: [0, 0.42, 0], mirror: true });
      k.add(sph(1, 10, 8), cream, { s: [0.062, 0.052, 0.068], p: [0, 0.026, 0.15] });
      // 红鼻子 + 一点高光
      k.add(sph(1, 10, 8), C.red, { s: [0.038, 0.032, 0.03], p: [0, 0.05, 0.208] }, { top: C.coral });
      k.add(sph(0.009, 8, 6), white, { p: [0.013, 0.068, 0.232] });
      // 腮红
      k.add(sph(1, 8, 6), C.blush, { s: [0.03, 0.018, 0.008], p: [0.102, 0.05, 0.13], r: [0, 0.62, 0], mirror: true });
    });
    r.part('eyes', 'head', [0, 0.09, 0.16], (k) => {
      k.add(sph(1, 10, 8), C.eye, { s: [0.027, 0.034, 0.017], p: [0.068, 0, 0], mirror: true });
      k.add(sph(0.0095, 8, 6), white, { p: [0.06, 0.013, 0.014], mirror: true });
    });
    // 叶子形的大耳朵，长在脑袋两侧
    r.part('earL', 'head', [0.105, 0.125, 0.02], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.052, 0.03, 0.032], p: [0.045, 0.018, 0] }, { top: furLight });
      k.add(sph(1, 8, 6), C.pinkEar, { s: [0.032, 0.017, 0.014], p: [0.05, 0.02, 0.02] });
    }, [0, -0.15, 0.28]);
    r.part('earR', 'head', [-0.105, 0.125, 0.02], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.052, 0.03, 0.032], p: [-0.045, 0.018, 0] }, { top: furLight });
      k.add(sph(1, 8, 6), C.pinkEar, { s: [0.032, 0.017, 0.014], p: [-0.05, 0.02, 0.02] });
    }, [0, 0.15, -0.28]);
    // 分叉的鹿角（两边在同一部件里）
    r.part('antlers', 'head', [0, 0.155, 0.03], (k) => {
      addAntlers(k);
    }, [-0.06, 0, 0]);
    // 小尾巴
    r.part('tail', 'body', [0, 0.06, -0.235], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.042, 0.055, 0.035], p: [0, 0.025, -0.02] }, { top: furLight });
      k.add(sph(1, 8, 6), cream, { s: [0.03, 0.038, 0.024], p: [0, 0.005, -0.04] });
    }, [0.35, 0, 0]);
    r.part('legFL', 'body', [0.08, -0.115, 0.13], (k) => {
      k.add(cap(0.036, 0.2, 8), fur, { p: [0, -0.145, 0] }, { top: furLight });
      k.add(sph(1, 8, 6), hoof, { s: [0.04, 0.03, 0.048], p: [0, -0.278, 0.008] });
    });
    r.part('legFR', 'body', [-0.08, -0.115, 0.13], (k) => {
      k.add(cap(0.036, 0.2, 8), fur, { p: [0, -0.145, 0] }, { top: furLight });
      k.add(sph(1, 8, 6), hoof, { s: [0.04, 0.03, 0.048], p: [0, -0.278, 0.008] });
    });
    r.part('legBL', 'body', [0.088, -0.11, -0.12], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.066, 0.09, 0.095], p: [0, -0.025, -0.005] }, { top: furLight });
      k.add(cap(0.032, 0.19, 8), fur, { p: [0, -0.16, 0] }, { top: furLight });
      k.add(sph(1, 8, 6), hoof, { s: [0.038, 0.03, 0.046], p: [0, -0.28, 0.008] });
    });
    r.part('legBR', 'body', [-0.088, -0.11, -0.12], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.066, 0.09, 0.095], p: [0, -0.025, -0.005] }, { top: furLight });
      k.add(cap(0.032, 0.19, 8), fur, { p: [0, -0.16, 0] }, { top: furLight });
      k.add(sph(1, 8, 6), hoof, { s: [0.038, 0.03, 0.046], p: [0, -0.28, 0.008] });
    });
  },
  clips: {
    // 待机：呼吸、张望、扇扇大耳朵，尾巴偶尔甩一下，铃铛跟着轻轻晃
    idle(p, t) {
      p.squash = 0.016 * Math.sin(t * 1.8);
      p.roll = 0.012 * Math.sin(t * 0.9);
      p.r('head', 0.04 * Math.sin(t * 1.1), 0.26 * Math.sin(t * 0.5) + 0.06 * Math.sin(t * 1.5), 0.05 * Math.sin(t * 0.8));
      const tw = Math.max(0, Math.sin(t * 0.9)) ** 8;
      const tw2 = Math.max(0, Math.sin(t * 0.9 + 2.2)) ** 8;
      p.r('earL', 0.1 * Math.sin(t * 1.9), 0.15 * tw, 0.16 * tw - 0.06 * Math.sin(t * 1.9));
      p.r('earR', 0.1 * Math.sin(t * 1.9 + 0.8), -0.15 * tw2, -0.16 * tw2 + 0.06 * Math.sin(t * 1.9 + 0.8));
      p.r('tail', 0.1 * Math.sin(t * 2.2), 0.5 * Math.max(0, Math.sin(t * 0.7)) ** 6, 0);
    },
    // 小跑：对角腿同相，脖子一点一点，鹿角和大耳朵跟着颠，铃铛在胸前跳
    move(p, t, ph) {
      const u = ph - Math.floor(ph);
      const s = Math.sin(TAU * u);
      const s2 = Math.sin(TAU * u * 2);
      p.lift = 0.02 * (0.5 - 0.5 * Math.cos(TAU * u * 2));
      p.squash = 0.025 * Math.sin(TAU * u * 2 + 0.8) - 0.012;
      p.pitch = -0.03 + 0.03 * Math.sin(TAU * u * 2 + 0.5);
      p.roll = 0.03 * s;
      const sw = 0.5 * s;
      p.r('legFL', sw, 0, 0); p.r('legBR', sw * 0.9, 0, 0);
      p.r('legFR', -sw, 0, 0); p.r('legBL', -sw * 0.9, 0, 0);
      p.r('head', -0.05 + 0.07 * s2, 0.05 * s, 0);
      p.r('earL', 0, 0, 0.12 * s2 + 0.08); p.r('earR', 0, 0, -0.12 * s2 - 0.08);
      p.r('tail', 0.15 + 0.2 * s2, 0.2 * s, 0);
    },
    // 坐下：前腿往前撑直、后腿折起来坐在身下，抬头看你，耳朵一扇一扇
    sit(p, t) {
      p.pitch = -0.28; p.lift = -0.13;
      p.squash = 0.03 + 0.018 * Math.sin(t * 2.0);
      p.r('head', 0.48 + 0.04 * Math.sin(t * 1.5), 0.22 * Math.sin(t * 0.55), 0.05 * Math.sin(t * 1.0));
      p.r('legBL', -0.77, 0.3, 0); p.r('legBR', -0.77, -0.3, 0);
      p.r('legFL', -0.51, 0.08, 0); p.r('legFR', -0.51, -0.08, 0);
      p.r('earL', 0, 0, 0.08 + 0.06 * Math.sin(t * 2.4)); p.r('earR', 0, 0, -0.08 - 0.06 * Math.sin(t * 2.4 + 1));
      p.r('tail', 0.15, 0.45 * Math.max(0, Math.sin(t * 1.6)) ** 4, 0);
    },
    // 睡觉：卧下来，腿折到身下，头垂向一侧，眼睛闭上，耳朵耷拉，鹿角跟着脑袋往前倾
    sleep(p, t) {
      const br = Math.sin(t * 1.3);
      p.squash = -0.26 + 0.035 * br;
      p.pitch = 0.05;
      p.blink = 1;
      p.r('head', 0.55 + 0.03 * br, 0.22, 0.12);
      p.r('earL', 0, -0.1, -0.32); p.r('earR', 0, 0.1, 0.32);
      p.r('legFL', -0.75, 0.12, 0); p.r('legFR', -0.75, -0.12, 0);
      p.m('legFL', 0, -0.045, 0); p.m('legFR', 0, -0.045, 0);
      p.r('legBL', -0.5, 0.4, 0); p.r('legBR', -0.5, -0.4, 0);
      p.m('legBL', 0, -0.04, 0); p.m('legBR', 0, -0.04, 0);
      p.r('tail', 0.2, 0.8, 0);
    },
    // 低头吃草：前腿往前迈开、身子前倾、整体矮下去，长脖子带着脑袋探到草地上，一边啃一边左右扫着找嫩草
    eat(p, t) {
      const ramp = sm(0, 0.4, t);
      const nib = Math.sin(t * 9);
      const sweep = Math.sin(t * 2.0);
      p.pitch = 0.36 * ramp;
      p.lift = -0.09 * ramp;
      p.roll = 0.03 * sweep * ramp;
      p.squash = 0.015 * nib * ramp;
      p.r('legFL', -1.33 * ramp, 0.1 * ramp, 0);
      p.r('legFR', -1.33 * ramp, -0.1 * ramp, 0);
      p.r('legBL', -0.05 * ramp, 0.06 * ramp, 0);
      p.r('legBR', -0.05 * ramp, -0.06 * ramp, 0);
      p.r('head', (1.02 + 0.06 * nib) * ramp, 0.18 * sweep * ramp, 0.05 * nib * ramp);
      p.r('earL', 0, 0.2 * sweep * ramp, 0.14 * ramp); p.r('earR', 0, 0.2 * sweep * ramp, -0.14 * ramp);
      p.r('tail', 0.35 * ramp, 0.4 * Math.sin(t * 5.5) * ramp, 0);
    },
    // 开心：撒欢儿腾跃——四条腿一蹬蹦起来，前腿往前踢、后腿往后蹬，鹿角一扬一扬
    happy(p, t) {
      const j = Math.abs(Math.sin(t * 5.2));
      p.lift = 0.13 * j;
      p.squash = 0.07 * j - 0.1 * (1 - j);
      p.pitch = -0.3 * j;
      p.roll = 0.07 * Math.sin(t * 2.6);
      p.r('head', 0.05 - 0.14 * j, 0, 0.1 * Math.sin(t * 2.6));
      p.r('earL', 0, 0, 0.1 + 0.25 * j); p.r('earR', 0, 0, -0.1 - 0.25 * j);
      p.r('legFL', -0.8 * j, 0.1 * j, 0); p.r('legFR', -0.8 * j, -0.1 * j, 0);
      p.r('legBL', 0.65 * j, 0, 0); p.r('legBR', 0.65 * j, 0, 0);
      p.r('tail', 0.5 * j, 0.5 * Math.sin(t * 12), 0);
    },
    // 说话：点头、歪头，一只前蹄轻轻刨地，耳朵一抖一抖，尾巴跟着甩
    talk(p, t) {
      const n = Math.sin(t * 8) * sm(0, 0.25, t);
      p.squash = 0.014 * Math.sin(t * 2.0);
      p.r('head', 0.06 + 0.17 * n, 0.14 * Math.sin(t * 2.3), 0.13 * Math.sin(t * 3.0));
      p.r('earL', 0, 0, 0.08 * Math.max(0, Math.sin(t * 3.0)) ** 6);
      p.r('earR', 0, 0, -0.08 * Math.max(0, Math.sin(t * 3.0 + 1.5)) ** 6);
      p.r('legFL', -0.32 * Math.max(0, Math.sin(t * 3.4)), 0, 0);
      p.r('tail', 0.1, 0.45 * Math.sin(t * 4.5), 0);
    },
    // 招牌动作：摇铃行礼——先低头凑近铃铛晃脑袋，让铃铛叮铃铃地响，两只前蹄交替轻点地面，最后骄傲地抬起头
    special(p, t) {
      const c = (t / 1.8) % 1;
      const dip = cpulse(-0.08, 0.52, c, 0.12);
      const proud = cpulse(0.56, 0.95, c, 0.1);
      const wob = Math.sin(t * 11);
      p.pitch = 0.08 * dip - 0.08 * proud;
      p.squash = -0.04 * dip + 0.05 * proud;
      p.roll = 0.07 * wob * dip;
      p.lift = 0.025 * proud;
      p.r('head', (0.62 + 0.05 * Math.sin(t * 14)) * dip - 0.3 * proud, 0.16 * Math.sin(t * 9) * dip, 0.1 * Math.sin(t * 7) * dip);
      p.r('earL', 0, 0, 0.1 + 0.2 * dip + 0.12 * wob * dip);
      p.r('earR', 0, 0, -0.1 - 0.2 * dip - 0.12 * wob * dip);
      p.r('legFL', -0.42 * dip * (0.5 + 0.5 * Math.sin(t * 16)), 0.05 * dip, 0);
      p.r('legFR', -0.42 * dip * (0.5 + 0.5 * Math.sin(t * 16 + Math.PI)), -0.05 * dip, 0);
      p.r('tail', 0.2 * dip + 0.3 * proud, 0.55 * wob * (dip + proud), 0);
    },
  },
} satisfies SpeciesDef;
