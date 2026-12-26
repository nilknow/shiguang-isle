// 海豹：灰白色的圆胖小海豹，没有外耳、鳍状前肢、扇形尾鳍，腰上套着一个红白小游泳圈。
import { sph, tor, tube, type Kit } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { sm, cpulse, TAU } from '../anim';

const fur = shade(C.furGray, 0.22);
const furLight = C.furWhite;
const spot = shade(C.furGray, -0.15);
const flipperCol = shade(C.furGray, 0.1);

/** 游泳圈上的一圈白色圆点 */
function ringDots(k: Kit) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.26;
    k.add(sph(0.031, 8, 6), C.furWhite, { s: [1, 0.85, 1], p: [Math.cos(a) * 0.227, 0.06, 0.04 + Math.sin(a) * 0.227] });
  }
}

export default {
  id: 'seal',
  name: '海豹',
  bio: '圆滚滚的小海豹，在水里慢悠悠地翻跟头，上岸就喜欢拍鳍。',
  lines: ['水面上的阳光一闪一闪的，像碎掉的星星。', '慢一点也没关系，你看我漂得多自在。', '我用尾巴拍水，是在给你鼓掌哦。', '今天也想和你一起晒晒太阳。'],
  likes: ['小鱼', '磷虾', '冰块'],
  kind: 'water',
  move: 'waddle',
  speed: 0.6,
  stride: 0.4,
  radius: 0.4,
  height: 0.5,
  habitat: 'hab_seal_rock',
  island: 'frost',
  build(r) {
    r.part('body', null, [0, 0.195, 0], (k) => {
      k.add(sph(1, 20, 14), fur, { s: [0.19, 0.19, 0.27], p: [0, 0, -0.02] }, { top: furLight, ao: 0.2 });
      // 白肚皮
      k.add(sph(1, 14, 10), furLight, { s: [0.155, 0.13, 0.2], p: [0, -0.062, 0.07] });
      // 脖子过渡：把圆脑袋和圆身子连得更自然
      k.add(sph(1, 14, 10), fur, { s: [0.13, 0.12, 0.11], p: [0, 0.08, 0.13] }, { top: furLight });
      // 背上的小斑点
      k.add(sph(1, 8, 6), spot, { s: [0.05, 0.014, 0.036], p: [0, 0.172, -0.115] });
      k.add(sph(1, 8, 6), spot, { s: [0.03, 0.012, 0.034], p: [-0.075, 0.151, -0.15], r: [0, 0.4, -0.38] });
      k.add(sph(1, 8, 6), spot, { s: [0.03, 0.012, 0.034], p: [0.07, 0.147, -0.17], r: [0, -0.35, 0.35] });
      k.add(sph(1, 8, 6), spot, { s: [0.036, 0.012, 0.03], p: [0, 0.142, -0.21] });
      // 红白小游泳圈
      k.add(tor(0.205, 0.036, 8, 20), C.clothRed, { p: [0, 0.06, 0.04], r: [Math.PI / 2, 0, 0] }, { top: C.coral });
      ringDots(k);
    });
    r.part('head', 'body', [0, 0.09, 0.15], (k) => {
      k.add(sph(1, 18, 12), fur, { s: [0.155, 0.145, 0.15], p: [0, 0.075, 0.085] }, { top: furLight });
      // 白嘴筒 + 小黑鼻头
      k.add(sph(1, 12, 10), furLight, { s: [0.088, 0.07, 0.075], p: [0, 0.028, 0.185] });
      k.add(sph(1, 8, 8), C.nose, { s: [0.03, 0.022, 0.02], p: [0, 0.066, 0.248] });
      // 腮红
      k.add(sph(1, 8, 6), C.blush, { s: [0.032, 0.019, 0.008], p: [0.118, 0.05, 0.17], r: [0, 0.6, 0], mirror: true });
      // 白胡须（每边两根）
      k.add(tube([[0.05, 0.04, 0.22], [0.11, 0.046, 0.226], [0.155, 0.062, 0.208]], 0.003, 4, 4), spot, { mirror: true });
      k.add(tube([[0.05, 0.03, 0.216], [0.11, 0.024, 0.22], [0.155, 0.016, 0.2]], 0.003, 4, 4), spot, { mirror: true });
    });
    r.part('eyes', 'head', [0, 0.12, 0.2], (k) => {
      k.add(sph(1, 12, 10), C.eye, { s: [0.031, 0.037, 0.018], p: [0.082, 0, 0], mirror: true });
      k.add(sph(0.0105, 8, 6), C.white, { p: [0.072, 0.015, 0.015], mirror: true });
      k.add(sph(0.005, 6, 6), C.white, { p: [0.09, -0.013, 0.015], mirror: true });
    });
    // 鳍状前肢：扁平的小桨，向外撇着撑在地上
    r.part('flipperL', 'body', [0.155, -0.04, 0.1], (k) => {
      k.add(sph(1, 12, 10), fur, { s: [0.045, 0.1, 0.07], p: [0, -0.075, 0.008] }, { top: shade(C.furGray, 0.28) });
      k.add(sph(1, 10, 8), flipperCol, { s: [0.034, 0.055, 0.052], p: [0, -0.165, 0.03] });
    }, [0.15, 0, 0.75]);
    r.part('flipperR', 'body', [-0.155, -0.04, 0.1], (k) => {
      k.add(sph(1, 12, 10), fur, { s: [0.045, 0.1, 0.07], p: [0, -0.075, 0.008] }, { top: shade(C.furGray, 0.28) });
      k.add(sph(1, 10, 8), flipperCol, { s: [0.034, 0.055, 0.052], p: [0, -0.165, 0.03] });
    }, [0.15, 0, -0.75]);
    // 扇形尾鳍（两片）
    r.part('tail', 'body', [0, -0.09, -0.26], (k) => {
      k.add(sph(1, 10, 8), fur, { s: [0.05, 0.032, 0.07], p: [0, -0.03, -0.04] }, { top: furLight });
      k.add(sph(1, 12, 8), flipperCol, { s: [0.075, 0.024, 0.115], p: [0.05, -0.05, -0.085], r: [0.08, -0.32, 0.1], mirror: true });
    }, [-0.05, 0, 0]);
  },
  clips: {
    // 待机（岸上）：趴着呼吸、东张西望，前鳍偶尔拍拍地，尾鳍轻轻扇动
    idle(p, t) {
      p.squash = 0.018 * Math.sin(t * 1.8);
      p.r('head', 0.04 * Math.sin(t * 1.1), 0.3 * Math.sin(t * 0.5) + 0.07 * Math.sin(t * 1.6), 0.05 * Math.sin(t * 0.8));
      p.r('flipperL', 0, 0, 0.14 * Math.max(0, Math.sin(t * 1.3)) ** 4);
      p.r('flipperR', 0, 0, -0.14 * Math.max(0, Math.sin(t * 1.3 + 2.0)) ** 4);
      p.r('tail', 0.12 * Math.sin(t * 2.1), 0.14 * Math.sin(t * 1.4), 0);
    },
    // 岸上挪动（waddle）：身子一拱一拱地左右摇晃，两只前鳍交替撑地往前挪，尾鳍跟着拍
    move(p, t, ph) {
      const u = ph - Math.floor(ph);
      const s = Math.sin(TAU * u);
      const s2 = Math.sin(TAU * u * 2);
      p.lift = 0.03 * (0.5 - 0.5 * Math.cos(TAU * u * 2)) + 0.008;
      p.squash = 0.05 * Math.sin(TAU * u * 2 + 0.6);
      p.pitch = -0.13 * s2 + 0.03;
      p.roll = 0.17 * s;
      p.r('flipperL', 0.35 * s, 0, 0.22 * s + 0.1 * Math.max(0, s));
      p.r('flipperR', -0.35 * s, 0, -0.22 * s - 0.1 * Math.max(0, -s));
      p.r('head', 0.1 * s2 + 0.05, 0.08 * s, -0.1 * s);
      p.r('tail', 0.3 * s2, 0.22 * s, 0);
    },
    // 坐起来：前身撑高，两只前鳍并拢撑在身侧，尾鳍翘起来
    sit(p, t) {
      p.pitch = -0.32; p.lift = 0.045;
      p.squash = 0.03 + 0.018 * Math.sin(t * 1.9);
      p.r('head', 0.44 + 0.04 * Math.sin(t * 1.4), 0.22 * Math.sin(t * 0.55), 0.06 * Math.sin(t * 1.0));
      p.r('flipperL', 0.25, 0, -0.22 + 0.08 * Math.sin(t * 2.2));
      p.r('flipperR', 0.25, 0, 0.22 - 0.08 * Math.sin(t * 2.2 + 1.0));
      p.r('tail', 0.5, 0.2 * Math.sin(t * 2.0), 0);
    },
    // 睡觉：摊平压扁、头歪向一边贴着地，闭眼，前鳍松松垂着
    sleep(p, t) {
      const br = Math.sin(t * 1.3);
      p.squash = -0.1 + 0.03 * br;
      p.pitch = 0.04;
      p.blink = 1;
      p.r('head', 0.42 + 0.03 * br, 0.35, 0.16);
      p.r('flipperL', -0.2, 0, 0.35); p.r('flipperR', -0.2, 0, -0.35);
      p.r('tail', -0.08 + 0.05 * br, 0.12, 0);
    },
    // 吃东西：头一下一下往前探着咬，尾鳍高兴地扇
    eat(p, t) {
      const bite = Math.max(0, Math.sin(t * 8));
      p.pitch = 0.06 + 0.04 * bite;
      p.squash = 0.02 * Math.sin(t * 16) * bite;
      p.r('head', 0.38 + 0.26 * bite, 0.12 * Math.sin(t * 2.2), 0.06 * Math.sin(t * 8));
      p.r('flipperL', 0.1, 0, 0.14 * bite); p.r('flipperR', 0.1, 0, -0.14 * bite);
      p.r('tail', 0.35 * Math.sin(t * 8), 0.15 * Math.sin(t * 4), 0);
    },
    // 拍鳍：撑起上身，两只前鳍高高抬起又噼里啪啦拍下来，身体跟着一蹦一蹦
    happy(p, t) {
      const clap = Math.sin(t * 14);
      const j = Math.abs(Math.sin(t * 7));
      p.lift = 0.045 * j;
      p.pitch = -0.22 + 0.05 * Math.sin(t * 7);
      p.squash = 0.05 * j - 0.08 * (1 - j);
      p.roll = 0.07 * Math.sin(t * 7);
      p.r('head', -0.28 + 0.06 * Math.sin(t * 7), 0, 0.14 * Math.sin(t * 3.5));
      p.r('flipperL', 0.1, 0, 0.5 + 0.45 * clap);
      p.r('flipperR', 0.1, 0, -0.5 - 0.45 * Math.sin(t * 14 + 0.5));
      p.r('tail', 0.45 * Math.sin(t * 7), 0.2 * Math.sin(t * 3.5), 0);
    },
    // 说话：点头、歪头，前鳍比划着，尾鳍轻轻点水
    talk(p, t) {
      const n = Math.sin(t * 9) * sm(0, 0.25, t);
      p.squash = 0.014 * Math.sin(t * 2.2);
      p.r('head', 0.06 + 0.15 * n, 0.14 * Math.sin(t * 2.4), 0.15 * Math.sin(t * 3.1));
      p.r('flipperL', -0.15 + 0.1 * n, 0, 0.2 * n); p.r('flipperR', -0.15 - 0.1 * n, 0, 0.2 * n);
      p.r('tail', 0.12 * Math.sin(t * 3.2), 0.15 * Math.sin(t * 2.4), 0);
    },
    // 水面漂浮：一动不动地随波起伏，身体轻轻俯仰侧倾，前鳍和尾鳍跟着水波慢慢划
    float(p, t) {
      p.lift = 0.035 * Math.sin(t * 1.6) + 0.012 * Math.sin(t * 2.7 + 0.8);
      p.pitch = 0.04 * Math.sin(t * 1.3 + 0.5);
      p.roll = 0.035 * Math.sin(t * 1.1);
      p.squash = 0.015 * Math.sin(t * 1.6 + 1.2);
      p.r('head', 0.08 + 0.06 * Math.sin(t * 1.7 + 0.6), 0.18 * Math.sin(t * 0.5), 0.06 * Math.sin(t * 0.9));
      p.r('flipperL', 0.1 * Math.sin(t * 1.6), 0, 0.18 + 0.14 * Math.sin(t * 1.6 + 0.4));
      p.r('flipperR', 0.1 * Math.sin(t * 1.6), 0, -0.18 - 0.14 * Math.sin(t * 1.6 + 0.4));
      p.r('tail', 0.15 * Math.sin(t * 1.5 + 1.0), 0.14 * Math.sin(t * 0.9), 0);
    },
    // 水面游动：身体像波浪一样一起一伏，前鳍向后收当桨，尾鳍左右摆动推进，头跟着一点一点
    swim(p, t, ph) {
      const w = (ph + t * 1.6) * 4.2;
      const s2 = Math.sin(w + 1.1);
      p.lift = 0.03 + 0.03 * Math.sin(w + 0.8);
      p.pitch = 0.06 + 0.12 * s2;
      p.roll = 0.07 * Math.sin(w * 0.5);
      p.squash = 0.025 * Math.sin(w + 0.3);
      p.r('head', -0.1 + 0.1 * Math.sin(w + 2.0), 0.1 * Math.sin(w * 0.5), -0.06 * s2);
      p.r('flipperL', 0.35 + 0.25 * Math.sin(w + 0.5), 0, 0.15 + 0.2 * Math.sin(w + 0.5));
      p.r('flipperR', 0.35 + 0.25 * Math.sin(w + 0.5), 0, -0.15 - 0.2 * Math.sin(w + 0.5));
      p.r('tail', 0.2 + 0.15 * Math.sin(w * 2 + 1.0), 0.55 * Math.sin(w + 2.4), 0.2 * Math.sin(w + 2.4));
    },
    // 招牌动作：原地咕噜噜翻滚一整圈（绕着圆滚滚的肚子滚），滚完开心地拍两下鳍
    special(p, t) {
      const c = (t / 2.6) % 1;
      const k = sm(0.1, 0.7, c);
      const roll = TAU * k;
      const wob = cpulse(0.7, 1.0, c, 0.08);
      const tuck = Math.sin(Math.PI * k);
      p.roll = roll + 0.07 * wob * Math.sin(c * 42);
      p.lift = 0.195 * (1 - Math.cos(roll)) + wob * 0.03 * Math.abs(Math.sin(c * 42));
      p.pitch = -0.05 * tuck + 0.04 * wob * Math.sin(c * 21);
      p.squash = 0.03 * tuck - 0.06 * wob * (0.5 - 0.5 * Math.cos(c * 42));
      p.r('flipperL', -0.3 * tuck, 0.25 * tuck, -0.45 * tuck + wob * 0.35 * Math.sin(c * 42));
      p.r('flipperR', -0.3 * tuck, -0.25 * tuck, 0.45 * tuck - wob * 0.35 * Math.sin(c * 42));
      p.r('head', 0.35 * tuck, 0, 0.1 * wob * Math.sin(c * 30));
      p.r('tail', 0.25 * tuck + 0.3 * wob * Math.sin(c * 30), 0.15 * wob * Math.sin(c * 30), 0);
    },
  },
} satisfies SpeciesDef;
