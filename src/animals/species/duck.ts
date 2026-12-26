// 鸭：奶油黄的小鸭，扁扁的橙色嘴巴、蹼足、翘尾，头戴蓝白水手小帽。
// 水生物种：脚底在 y=0；除 move（岸上摇摆走）外，额外提供 float（浮在水面静止）与 swim（水面游动）。
import { sph, cap, cyl, cone, tor, type Kit } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { TAU, sm, cpulse } from '../anim';

const bodyCol = C.yellow, lightCol = C.lemon, beakCol = C.beak, footCol = C.orange;

/** 左翅（向 +X 伸出并略向后掠）：浅色主羽 + 黄色翼尖 */
function wing(k: Kit) {
  k.add(sph(1, 14, 10), C.cream, { s: [0.085, 0.028, 0.098], p: [0.03, 0, -0.03] }, { top: C.furWhite });
  k.add(sph(1, 10, 8), bodyCol, { s: [0.05, 0.02, 0.055], p: [0.048, -0.004, -0.108], r: [0, -0.3, 0] }, { top: lightCol });
}

export default {
  id: 'duck',
  name: '鸭',
  bio: '慢悠悠的小水手，哪儿有水就往哪儿去。',
  lines: ['水里凉凉的，你要不要也来踩一脚？', '我游得不快，但从来不会迷路。', '下雨天最好了，到处都是小池塘。', '嘎——今天也要好好吃饭呀。'],
  likes: ['小虾', '浮萍', '玉米粒'],
  kind: 'water',
  move: 'waddle',
  speed: 0.8,
  stride: 0.3,
  radius: 0.28,
  height: 0.48,
  habitat: 'hab_duck_pond',
  build(r) {
    r.part('body', null, [0, 0.19, 0], (k) => {
      // 圆滚滚的黄色身体 + 浅色小肚皮
      k.add(sph(1, 18, 12), bodyCol, { s: [0.15, 0.145, 0.19], p: [0, 0, -0.01] }, { top: lightCol, ao: 0.18 });
      k.add(sph(1, 12, 10), C.cream, { s: [0.108, 0.098, 0.115], p: [0, -0.035, 0.078] });
      // 蓝色小水手领
      k.add(tor(0.098, 0.022, 8, 20), C.clothBlue, { p: [0, 0.112, 0.06], r: [-0.5, 0, 0] });
      k.add(sph(0.024, 8, 6), C.clothBlue, { p: [0, 0.072, 0.118] });
    });
    r.part('head', 'body', [0, 0.1, 0.105], (k) => {
      k.add(sph(1, 18, 12), bodyCol, { s: [0.108, 0.1, 0.1], p: [0, 0.06, 0.03] }, { top: lightCol });
      // 浅色小脸
      k.add(sph(1, 12, 10), C.cream, { s: [0.075, 0.06, 0.055], p: [0, 0.045, 0.085] });
      // 腮红
      k.add(sph(1, 8, 6), C.blush, { s: [0.02, 0.013, 0.008], p: [0.088, 0.042, 0.088], r: [0, 0.65, 0], mirror: true });
    });
    r.part('eyes', 'head', [0, 0.068, 0.118], (k) => {
      k.add(sph(1, 12, 10), C.eye, { s: [0.024, 0.029, 0.014], p: [0.058, 0, 0], mirror: true });
      k.add(sph(0.008, 8, 6), C.white, { p: [0.052, 0.012, 0.012], mirror: true });
    });
    r.part('beak', 'head', [0, 0.035, 0.12], (k) => {
      // 扁扁的鸭嘴：宽而扁的下半 + 略深的上喙脊
      k.add(sph(1, 14, 10), beakCol, { s: [0.062, 0.02, 0.052], p: [0, -0.004, 0.036] }, { top: footCol });
      k.add(sph(1, 10, 8), footCol, { s: [0.04, 0.016, 0.032], p: [0, 0.012, 0.03] });
    });
    r.part('hat', 'head', [0, 0.143, 0.03], (k) => {
      // 水手小帽：蓝色帽圈 + 白色帽顶 + 小帽檐 + 黄色小扣
      k.add(cyl(0.074, 0.08, 0.03, 16), C.clothBlue, { p: [0, 0.006, 0] });
      k.add(sph(1, 14, 10), C.furWhite, { s: [0.086, 0.044, 0.084], p: [0, 0.02, 0] }, { top: C.white });
      k.add(sph(1, 12, 8), C.furWhite, { s: [0.052, 0.014, 0.04], p: [0, -0.008, 0.072], r: [0.22, 0, 0] });
      k.add(sph(0.017, 8, 6), C.yellow, { p: [0, 0.06, 0] });
    }, [-0.08, 0, 0.08]);
    r.part('wingL', 'body', [0.125, 0.028, 0.005], (k) => wing(k), [0, 0.55, -0.6]);
    r.part('wingR', 'body', [-0.125, 0.028, 0.005], (k) => k.group({ s: [-1, 1, 1] }, () => wing(k)), [0, -0.55, 0.6]);
    r.part('tail', 'body', [0, 0.03, -0.185], (k) => {
      // 翘起的小尾羽
      k.add(sph(1, 12, 8), bodyCol, { s: [0.055, 0.03, 0.07], p: [0, 0, -0.045] }, { top: lightCol });
      k.add(sph(1, 10, 6), C.cream, { s: [0.034, 0.02, 0.034], p: [0, 0.012, -0.098], r: [-0.3, 0, 0] });
    }, [0.6, 0, 0]);
    r.part('legL', 'body', [0.062, -0.105, 0.03], (k) => {
      // 橙色小短腿 + 蹼足（脚掌扁而宽，前端两瓣脚趾）
      k.add(cap(0.016, 0.035, 8), footCol, { p: [0, -0.035, 0] });
      k.add(sph(1, 10, 8), beakCol, { s: [0.048, 0.012, 0.062], p: [0, -0.072, 0.026] }, { top: footCol });
      k.add(sph(0.019, 8, 6), footCol, { s: [1, 0.62, 1.2], p: [0.026, -0.07, 0.072], mirror: true });
    });
    r.part('legR', 'body', [-0.062, -0.105, 0.03], (k) => {
      k.add(cap(0.016, 0.035, 8), footCol, { p: [0, -0.035, 0] });
      k.add(sph(1, 10, 8), beakCol, { s: [0.048, 0.012, 0.062], p: [0, -0.072, 0.026] }, { top: footCol });
      k.add(sph(0.019, 8, 6), footCol, { s: [1, 0.62, 1.2], p: [0.026, -0.07, 0.072], mirror: true });
    });
  },
  clips: {
    // 站立待机：呼吸、左右张望、偶尔扇一下翅膀、尾巴轻摆
    idle(p, t) {
      const br = Math.sin(t * 2.4);
      p.squash = 0.02 * br;
      p.r('head', 0.04 * Math.sin(t * 1.5), 0.32 * Math.sin(t * 0.65) + 0.08 * Math.sin(t * 1.8), 0.1 * Math.sin(t * 0.9));
      const fl = Math.max(0, Math.sin(t * 0.8)) ** 8;
      p.r('wingL', 0, -0.35 * fl, 0.65 * fl); p.r('wingR', 0, 0.35 * fl, -0.65 * fl);
      const tw = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.1)) ** 4;
      p.r('tail', 0.15 * Math.sin(t * 3.1) * tw, 0.3 * Math.sin(t * 2.3), 0);
      p.r('hat', 0.02 * br, 0, 0.03 * br);
    },
    // 摇摆走（waddle）：左右交替抬脚、身体大幅侧倾、头和尾巴反向配平，翅膀微张
    move(p, t, ph) {
      const s = Math.sin(TAU * ph);
      p.roll = 0.2 * s;
      p.lift = 0.012 + 0.016 * Math.abs(s);
      p.pitch = -0.06 + 0.05 * Math.sin(TAU * ph * 2);
      p.squash = 0.03 * Math.sin(TAU * ph * 2);
      const stepL = Math.max(0, s), stepR = Math.max(0, -s);
      p.r('legL', -0.55 * stepL, 0, 0.12 * stepL);
      p.r('legR', -0.55 * stepR, 0, -0.12 * stepR);
      p.r('head', 0.07 * Math.sin(TAU * ph * 2), 0.1 * s, -0.15 * s + 0.05 * Math.sin(t * 2.2));
      p.r('tail', 0.12 * Math.sin(TAU * ph * 2), 0.3 * s, 0);
      p.r('wingL', 0, -0.3, 0.32 + 0.12 * s); p.r('wingR', 0, 0.3, -0.32 + 0.12 * s);
      p.r('hat', -0.04, 0, -0.09 * s);
    },
    // 浮在水面静止：随波慢悠悠起伏、横摇，偶尔甩尾、偶尔抖翅
    float(p, t) {
      p.lift = 0.012 + 0.014 * Math.sin(t * 1.7) + 0.006 * Math.sin(t * 2.9 + 1);
      p.roll = 0.07 * Math.sin(t * 1.3 + 0.4);
      p.pitch = -0.05 + 0.05 * Math.sin(t * 1.1);
      p.r('head', 0.06 * Math.sin(t * 1.5 + 0.8), 0.3 * Math.sin(t * 0.55) + 0.06 * Math.sin(t * 1.7), -0.06 * Math.sin(t * 1.3 + 0.4));
      // 偶尔甩尾：周期性地快速摆尾
      const flick = cpulse(0.6, 0.8, (t * 0.45) % 1, 0.05);
      p.r('tail', 0.15 + 0.35 * flick, 0.75 * Math.sin(t * 22) * flick, 0);
      // 偶尔抖一下翅膀
      const shake = cpulse(0.18, 0.32, (t * 0.3 + 0.1) % 1, 0.04);
      p.r('wingL', 0, 0, 0.45 * shake + 0.06); p.r('wingR', 0, 0, -0.45 * shake - 0.06);
      // 水下小脚轻轻踩水
      p.r('legL', 0.3 * Math.sin(t * 2.2), 0, 0); p.r('legR', 0.3 * Math.sin(t * 2.2 + 2.4), 0, 0);
      p.r('hat', 0.04 * Math.sin(t * 1.7), 0, -0.05 * Math.sin(t * 1.3 + 0.4));
    },
    // 水面游动：双脚在水下交替向后划水，尾巴左右摆，身体随波起伏，脖子一伸一缩
    swim(p, t) {
      const c = t * 9.5;
      const s = Math.sin(c);
      p.lift = 0.014 + 0.012 * Math.sin(c * 2 + 0.6);
      p.pitch = -0.12 + 0.06 * Math.sin(c * 2);
      p.roll = 0.09 * s;
      p.m('head', 0, 0, 0.024 * Math.sin(c * 2 + 1.2));
      p.r('head', -0.08 + 0.1 * Math.sin(c * 2 + 2.2), 0.09 * s, -0.07 * s);
      p.r('legL', 0.8 * s, 0, 0);
      p.r('legR', -0.8 * s, 0, 0);
      p.r('tail', 0.12 + 0.12 * Math.sin(c * 2), 0.55 * s, 0);
      p.r('wingL', 0, 0, 0.4 + 0.22 * s); p.r('wingR', 0, 0, -0.4 + 0.22 * s);
      p.r('hat', -0.05, 0, -0.05 * s);
    },
    // 蹲下歇息：身体压低压圆、腿收起、翅膀贴着
    sit(p, t) {
      p.squash = -0.11 + 0.02 * Math.sin(t * 2.2);
      p.pitch = 0.05;
      p.r('legL', -0.35, 0, 0.3); p.r('legR', -0.35, 0, -0.3);
      p.r('head', 0.08, 0.25 * Math.sin(t * 0.6), 0.08);
      p.r('wingL', 0, 0, -0.08); p.r('wingR', 0, 0, 0.08);
      p.r('tail', 0.15 + 0.1 * Math.sin(t * 2.4), 0.22 * Math.sin(t * 1.7), 0);
      p.r('hat', 0.03, 0, 0.04);
    },
    // 睡觉：蹲着缩脖子，头歪向一边埋进羽毛，闭眼
    sleep(p, t) {
      const br = Math.sin(t * 1.5);
      p.squash = -0.13 + 0.025 * br;
      p.pitch = 0.08;
      p.r('head', 0.2 + 0.03 * br, 0.42, 0.24);
      p.m('head', 0, -0.028, -0.012);
      p.blink = 1;
      p.r('legL', -0.25, 0, 0.32); p.r('legR', -0.25, 0, -0.32);
      p.r('wingL', 0, 0, -0.06); p.r('wingR', 0, 0, 0.06);
      p.r('tail', 0.05, 0, 0);
      p.r('hat', 0.1, 0, 0.08);
    },
    // 吃东西：低头用扁嘴铲食，吧唧吧唧咀嚼，尾巴跟着一翘一翘
    eat(p, t) {
      const peck = Math.max(0, Math.sin(t * 6)) ** 2;
      const chew = Math.sin(t * 18);
      p.pitch = 0.18 + 0.12 * peck;
      p.lift = -0.015 * peck;
      p.r('head', 0.3 + 0.42 * peck + 0.05 * chew, 0.12 * Math.sin(t * 2.1), 0.06 * Math.sin(t * 3.3));
      p.r('beak', 0.24 * Math.max(0, chew) + 0.12 * peck, 0, 0);
      p.r('tail', 0.3 + 0.25 * peck, 0.25 * Math.sin(t * 9) * peck, 0);
      p.r('wingL', 0, 0, -0.25 * peck); p.r('wingR', 0, 0, 0.25 * peck);
      p.r('hat', 0.12 * peck, 0, 0);
    },
    // 开心：张开翅膀原地蹦跳，脑袋左右晃，尾巴摇个不停
    happy(p, t) {
      const hop = Math.abs(Math.sin(t * 6.5));
      const f = Math.sin(t * TAU * 3.5);
      p.lift = 0.1 * hop;
      p.squash = 0.05 * hop - 0.06 * (1 - hop);
      p.pitch = -0.2 * hop;
      p.roll = 0.14 * Math.sin(t * 6.5);
      p.r('wingL', 0, -0.35, 0.75 + 0.65 * f); p.r('wingR', 0, 0.35, -0.75 - 0.65 * f);
      p.r('head', -0.14 + 0.12 * Math.sin(t * 13), 0, 0.2 * Math.sin(t * 6.5));
      p.r('tail', 0.35 * Math.sin(t * 13), 0.4 * Math.sin(t * 6.5), 0);
      p.r('legL', 0.45 * hop, 0, 0); p.r('legR', 0.45 * hop, 0, 0);
      p.r('hat', -0.12 * hop, 0, 0.1 * Math.sin(t * 6.5));
    },
    // 说话：伸长脖子张嘴“嘎嘎”，跟着点头、歪头
    talk(p, t) {
      const q = Math.max(0, Math.sin(t * 11));
      const nod = Math.sin(t * 6.5) * sm(0, 0.3, t);
      p.r('head', 0.1 * nod - 0.1, 0.12 * Math.sin(t * 2.4), 0.16 * Math.sin(t * 3.3));
      p.m('head', 0, 0.008 * q, 0.02 * q);
      p.r('beak', 0.36 * q, 0, 0);
      p.r('wingL', 0, 0, 0.22 * q); p.r('wingR', 0, 0, -0.22 * q);
      p.r('tail', 0.15 * nod, 0, 0);
      p.squash = 0.02 * Math.sin(t * 2.4) + 0.02 * q;
    },
    // 招牌动作：甩水——张开翅膀从脑袋开始全身快速抖，水珠四溅
    special(p, t) {
      const env = 0.6 + 0.4 * Math.sin(t * 3.2);
      const sh = Math.sin(t * 34);
      p.roll = 0.22 * sh * env;
      p.lift = 0.012 + 0.008 * Math.abs(sh);
      p.squash = 0.03 * sh * env;
      p.r('head', -0.05, 0.5 * Math.sin(t * 30) * env, 0.25 * sh * env);
      p.r('wingL', 0, -0.45, 0.7 + 0.3 * sh); p.r('wingR', 0, 0.45, -0.7 + 0.3 * sh);
      p.r('tail', 0.2, 0.8 * Math.sin(t * 26) * env, 0);
      p.r('legL', 0.1 * sh, 0, 0); p.r('legR', 0.1 * sh, 0, 0);
      p.r('hat', 0.1 * sh, 0, 0.25 * sh * env);
    },
  },
} satisfies SpeciesDef;
