// 企鹅：圆滚滚的黑白企鹅，白肚皮、白脸颊、橙色小嘴和脚掌，鳍状肢，头戴蓝白毛线帽。
// 地面物种（霜雪岛专属）：脚底在 y=0；happy 是拍翅蹦跳，special 是肚皮滑行。
import { sph, cap, cone, tor, type Kit } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { TAU, sm } from '../anim';

const black = C.furBlack, white = C.furWhite, orange = C.orange, foot = C.beak;

/** 左侧鳍状肢：从肩关节沿 -Y 垂下的一片扁椭圆，末端略向外弯 */
function flipper(k: Kit) {
  k.add(sph(1, 14, 10), black, { s: [0.032, 0.125, 0.062], p: [0.012, -0.1, -0.005] }, { top: shade(black, 0.26) });
  // 白色翼根环带：让黑色鳍状肢在黑色身体上也能一眼认出
  k.add(sph(1, 8, 6), white, { s: [0.035, 0.02, 0.066], p: [0.009, -0.048, -0.005] });
  k.add(sph(1, 10, 8), black, { s: [0.022, 0.048, 0.04], p: [0.03, -0.185, -0.01], r: [0, 0, 0.22] });
}

export default {
  id: 'penguin',
  name: '企鹅',
  bio: '走路一摇一摆，认定了朋友就再也不撒手。',
  lines: ['雪地上每一个脚印，我都数过了。', '冷的时候，就靠得近一点吧。', '我走得慢，但会一直陪着你走。', '今天的风是甜的，你闻到了吗？'],
  likes: ['小鱼', '磷虾', '刨冰'],
  kind: 'ground',
  move: 'waddle',
  speed: 0.7,
  stride: 0.3,
  radius: 0.3,
  height: 0.64,
  habitat: 'hab_penguin_nest',
  island: 'frost',
  build(r) {
    r.part('body', null, [0, 0.23, 0], (k) => {
      // 黑色蛋形身体 + 白肚皮
      k.add(sph(1, 18, 12), black, { s: [0.165, 0.185, 0.155], p: [0, 0, -0.005] }, { top: shade(black, 0.14), ao: 0.15 });
      k.add(sph(1, 14, 10), white, { s: [0.125, 0.16, 0.112], p: [0, -0.015, 0.07] }, { top: white, ao: 0.1 });
    });
    r.part('head', 'body', [0, 0.165, 0.015], (k) => {
      k.add(sph(1, 18, 12), black, { s: [0.118, 0.112, 0.112], p: [0, 0.068, 0.02] }, { top: shade(black, 0.14) });
      // 白色脸颊块（左右各一块，围成心形白脸）+ 白下巴
      k.add(sph(1, 12, 10), white, { s: [0.06, 0.068, 0.048], p: [0.044, 0.052, 0.08], mirror: true });
      k.add(sph(1, 10, 8), white, { s: [0.066, 0.048, 0.044], p: [0, 0.022, 0.085] });
      // 腮红
      k.add(sph(1, 8, 6), C.blush, { s: [0.018, 0.012, 0.007], p: [0.084, 0.032, 0.117], r: [0, 0.55, 0], mirror: true });
    });
    r.part('eyes', 'head', [0, 0.078, 0.122], (k) => {
      k.add(sph(1, 12, 10), C.eye, { s: [0.025, 0.03, 0.015], p: [0.05, 0, 0], mirror: true });
      k.add(sph(0.0085, 8, 6), C.white, { p: [0.044, 0.012, 0.013], mirror: true });
    });
    r.part('beak', 'head', [0, 0.048, 0.118], (k) => {
      // 橙色小尖嘴，略向下
      k.add(cone(0.027, 0.064, 10), foot, { p: [0, -0.004, 0.032], r: [Math.PI / 2 + 0.35, 0, 0] }, { top: orange });
    });
    r.part('hat', 'head', [0, 0.148, 0.018], (k) => {
      // 蓝色毛线帽：圆帽顶 + 白色翻边帽檐 + 奶油色绒球
      k.add(sph(1, 14, 10), C.clothBlue, { s: [0.094, 0.06, 0.094], p: [0, 0.015, 0] }, { top: shade(C.clothBlue, 0.22) });
      k.add(tor(0.086, 0.022, 8, 18), white, { p: [0, 0.002, 0], r: [Math.PI / 2, 0, 0] });
      k.add(sph(0.03, 10, 8), C.cream, { p: [0, 0.085, 0] }, { top: white });
    }, [0.1, 0, -0.07]);
    r.part('wingL', 'body', [0.15, 0.055, -0.005], (k) => flipper(k), [0, 0.28, -0.62]);
    r.part('wingR', 'body', [-0.15, 0.055, -0.005], (k) => k.group({ s: [-1, 1, 1] }, () => flipper(k)), [0, -0.28, 0.62]);
    r.part('tail', 'body', [0, -0.14, -0.13], (k) => {
      k.add(sph(1, 10, 8), black, { s: [0.05, 0.028, 0.05], p: [0, 0, -0.03] }, { top: shade(black, 0.12) });
    }, [0.5, 0, 0]);
    r.part('legL', 'body', [0.068, -0.185, 0.01], (k) => {
      // 橙色脚掌：扁扁的脚面 + 前伸的两瓣脚趾
      k.add(sph(1, 12, 8), foot, { s: [0.058, 0.022, 0.075], p: [0, -0.022, 0.03] }, { top: orange });
      k.add(sph(0.022, 8, 6), orange, { s: [1, 0.72, 1.3], p: [0.034, -0.024, 0.09], r: [0, 0.3, 0] });
      k.add(sph(0.022, 8, 6), orange, { s: [1, 0.72, 1.3], p: [-0.034, -0.024, 0.09], r: [0, -0.3, 0] });
    });
    r.part('legR', 'body', [-0.068, -0.185, 0.01], (k) => {
      k.add(sph(1, 12, 8), foot, { s: [0.058, 0.022, 0.075], p: [0, -0.022, 0.03] }, { top: orange });
      k.add(sph(0.022, 8, 6), orange, { s: [1, 0.72, 1.3], p: [0.034, -0.024, 0.09], r: [0, 0.3, 0] });
      k.add(sph(0.022, 8, 6), orange, { s: [1, 0.72, 1.3], p: [-0.034, -0.024, 0.09], r: [0, -0.3, 0] });
    });
  },
  clips: {
    // 待机：呼吸、重心左右轻晃、转头张望、鳍状肢小幅摆动
    idle(p, t) {
      const br = Math.sin(t * 2.1);
      p.squash = 0.02 * br;
      p.roll = 0.035 * Math.sin(t * 0.9);
      p.r('head', 0.05 * Math.sin(t * 1.4), 0.32 * Math.sin(t * 0.6) + 0.08 * Math.sin(t * 1.7), 0.1 * Math.sin(t * 0.8));
      p.r('wingL', 0, 0, 0.1 + 0.08 * Math.sin(t * 2.1)); p.r('wingR', 0, 0, -0.1 - 0.08 * Math.sin(t * 2.1));
      p.r('tail', 0.18 * Math.sin(t * 2.6), 0.25 * Math.sin(t * 1.4), 0);
      p.r('hat', 0.03 * br, 0, -0.05 * Math.sin(t * 0.9));
    },
    // 摇摆走：大幅左右侧倾、交替抬脚，鳍状肢张开当“手”保持平衡
    move(p, t, ph) {
      const s = Math.sin(TAU * ph);
      p.roll = 0.22 * s;
      p.lift = 0.014 + 0.018 * Math.abs(s);
      p.pitch = -0.05 + 0.04 * Math.sin(TAU * ph * 2);
      const stepL = Math.max(0, s), stepR = Math.max(0, -s);
      p.r('legL', -0.6 * stepL, 0, 0.15 * stepL);
      p.r('legR', -0.6 * stepR, 0, -0.15 * stepR);
      p.r('wingL', 0, -0.1, 0.55 + 0.22 * s); p.r('wingR', 0, 0.1, -0.55 + 0.22 * s);
      p.r('head', 0.06 * Math.sin(TAU * ph * 2), 0.08 * s, -0.18 * s);
      p.r('tail', 0.1 * Math.sin(TAU * ph * 2), 0.3 * s, 0);
      p.r('hat', -0.03, 0, -0.1 * s);
    },
    // 蹲下休息：身体压圆、双脚前收，鳍状肢垂在身侧，慢慢张望
    sit(p, t) {
      p.squash = -0.12 + 0.02 * Math.sin(t * 2.1);
      p.pitch = 0.06;
      p.r('legL', -0.35, 0, 0.2); p.r('legR', -0.35, 0, -0.2);
      p.r('head', 0.1, 0.3 * Math.sin(t * 0.55), 0.08);
      p.r('wingL', 0, 0, 0.18); p.r('wingR', 0, 0, -0.18);
      p.r('tail', 0.12 + 0.08 * Math.sin(t * 2.2), 0, 0);
      p.r('hat', 0.06, 0, 0.05);
    },
    // 站着睡觉：脑袋慢慢垂下来、闭眼，身体随呼吸轻晃
    sleep(p, t) {
      const br = Math.sin(t * 1.4);
      p.squash = -0.05 + 0.025 * br;
      p.pitch = 0.06 + 0.025 * Math.sin(t * 0.7);
      p.roll = 0.04 * Math.sin(t * 0.7 + 0.6);
      p.r('head', 0.5 + 0.04 * br, 0.18, 0.3);
      p.blink = 1;
      p.r('wingL', 0, 0, -0.25); p.r('wingR', 0, 0, 0.25);
      p.r('legL', -0.3, 0, 0.15); p.r('legR', -0.3, 0, -0.15);
      p.r('hat', 0.16, 0, 0.12);
    },
    // 吃东西：俯身低头啄食、吧唧嘴，鳍状肢高兴地一开一合
    eat(p, t) {
      const peck = Math.max(0, Math.sin(t * 6.5)) ** 2;
      const chew = Math.sin(t * 17);
      p.pitch = 0.3 + 0.22 * peck;
      p.lift = -0.02 * peck;
      p.r('head', 0.35 + 0.6 * peck + 0.05 * chew, 0.1 * Math.sin(t * 2.1), 0.06 * Math.sin(t * 3.2));
      p.r('beak', 0.32 * Math.max(0, chew) + 0.1 * peck, 0, 0);
      p.r('wingL', 0, -0.15, 0.35 + 0.3 * peck); p.r('wingR', 0, 0.15, -0.35 - 0.3 * peck);
      p.r('tail', 0.25 * Math.sin(t * 13), 0, 0);
      p.r('hat', 0.14 * peck, 0, 0);
    },
    // 开心：张开鳍状肢用力拍打、原地蹦跳，脑袋左右晃
    happy(p, t) {
      const hop = Math.abs(Math.sin(t * 6.2));
      const f = Math.sin(t * TAU * 3.4);
      p.lift = 0.11 * hop;
      p.squash = 0.05 * hop - 0.07 * (1 - hop);
      p.pitch = -0.18 * hop;
      p.roll = 0.16 * Math.sin(t * 6.2);
      p.r('wingL', 0, -0.15, 0.95 + 0.55 * f); p.r('wingR', 0, 0.15, -0.95 - 0.55 * f);
      p.r('head', -0.16 + 0.1 * Math.sin(t * 12.4), 0, 0.2 * Math.sin(t * 6.2));
      p.r('tail', 0.3 * Math.sin(t * 12.4), 0.3 * Math.sin(t * 6.2), 0);
      p.r('legL', 0.4 * hop, 0, 0); p.r('legR', 0.4 * hop, 0, 0);
      p.r('hat', -0.14 * hop, 0, 0.1 * Math.sin(t * 6.2));
    },
    // 说话：点头、张嘴、歪头，鳍状肢跟着轻轻拍
    talk(p, t) {
      const q = Math.max(0, Math.sin(t * 10));
      const nod = Math.sin(t * 7) * sm(0, 0.3, t);
      p.r('head', 0.12 * nod - 0.06, 0.12 * Math.sin(t * 2.3), 0.16 * Math.sin(t * 3.2));
      p.r('beak', 0.55 * q, 0, 0);
      p.r('wingL', 0, -0.1, 0.3 + 0.2 * q); p.r('wingR', 0, 0.1, -0.3 - 0.2 * q);
      p.r('tail', 0.15 * nod, 0, 0);
      p.squash = 0.02 * Math.sin(t * 2.1) + 0.02 * q;
    },
    // 招牌动作：肚皮滑行——整个人趴平，鳍状肢像船桨一样交替划，小脚在后面蹬，头抬起来看前方
    special(p, t) {
      const c = t * 11;
      const s = Math.sin(c);
      p.pitch = 1.12 + 0.06 * Math.sin(c * 2);
      p.lift = 0.085 + 0.012 * Math.sin(c * 2 + 0.5);
      p.roll = 0.08 * s;
      p.r('head', -1.2 + 0.08 * Math.sin(c * 2), 0.08 * s, 0);
      p.r('hat', -0.3, 0, 0.05 * s);
      p.r('wingL', 0, 0.25, -0.25 + 0.55 * s); p.r('wingR', 0, -0.25, 0.25 + 0.55 * s);
      p.r('legL', 0.15 + 0.5 * s, 0, 0); p.r('legR', 0.15 - 0.5 * s, 0, 0);
      p.r('tail', 0.15 * Math.sin(c * 2), 0.3 * s, 0);
    },
  },
} satisfies SpeciesDef;
