// 蝴蝶：橙色小蝴蝶。示范物种（空中扑翅）。
import { sph, capsuleTube, type Kit } from '../../gfx/geo';
import { C } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { TAU } from '../anim';

const dark = C.furBlack, wingCol = C.orange, tip = C.furDark;

/** 一侧翅膀（+X 方向）：前翅 + 后翅，深色镶边 + 白点 */
function wing(k: Kit) {
  // 深色底（略大，形成镶边）
  k.add(sph(1, 18, 10), tip, { s: [0.118, 0.005, 0.092], p: [0.108, -0.002, 0.04], r: [0, -0.25, 0] });
  k.add(sph(1, 16, 10), tip, { s: [0.086, 0.005, 0.078], p: [0.082, -0.002, -0.062], r: [0, 0.3, 0] });
  // 橙色翅面
  k.add(sph(1, 18, 10), wingCol, { s: [0.103, 0.006, 0.078], p: [0.104, 0, 0.04], r: [0, -0.25, 0] }, { top: C.yellow });
  k.add(sph(1, 16, 10), wingCol, { s: [0.073, 0.006, 0.064], p: [0.08, 0, -0.06], r: [0, 0.3, 0] });
  // 翅尖白点
  k.add(sph(0.011, 8, 6), C.white, { p: [0.19, 0.006, 0.085] });
  k.add(sph(0.008, 8, 6), C.white, { p: [0.168, 0.006, 0.105] });
  k.add(sph(0.008, 8, 6), C.white, { p: [0.125, 0.006, -0.108] });
}

export default {
  id: 'butterfly',
  name: '蝴蝶',
  bio: '总是落在最香的那朵花上。',
  lines: ['翅膀是晒过太阳的颜色。', '我在花丛里迷路了，不过没关系。', '你专注的时候，时间也会变成花粉。'],
  likes: ['花蜜', '露水'],
  kind: 'air',
  move: 'flutter',
  speed: 0.9,
  stride: 1,
  radius: 0.15,
  height: 0.2,
  habitat: 'hab_butterfly_garden',
  build(r) {
    r.part('body', null, [0, 0, 0], (k) => {
      k.add(sph(1, 10, 8), dark, { s: [0.03, 0.03, 0.055], p: [0, 0, 0.012] });
      k.add(sph(1, 10, 8), dark, { s: [0.022, 0.022, 0.075], p: [0, -0.006, -0.085] });
      k.add(sph(0.03, 10, 8), dark, { p: [0, 0.006, 0.078] });
      k.add(sph(0.011, 6, 6), C.white, { p: [0.02, 0.014, 0.097], mirror: true });
      k.add(capsuleTube([[0.008, 0.016, 0.07], [0.02, 0.05, 0.085], [0.034, 0.07, 0.105]], 0.004, 8, 5), dark, { mirror: true });
      k.add(sph(0.007, 6, 6), C.orange, { p: [0.034, 0.07, 0.105], mirror: true });
    });
    r.part('wingL', 'body', [0.016, 0.016, 0], (k) => k.group({ s: [0.86, 1, 0.86] }, () => wing(k)));
    r.part('wingR', 'body', [-0.016, 0.016, 0], (k) => k.group({ s: [-0.86, 1, 0.86] }, () => wing(k)));
  },
  clips: {
    // 停栖：翅膀慢慢开合
    idle(p, t) {
      const a = 0.75 + 0.5 * Math.sin(t * 1.7);
      p.r('wingL', 0, 0, a); p.r('wingR', 0, 0, -a);
      p.r('body', 0, 0, 0);
    },
    // 飞行：快速振翅，身体随振翅上下起伏
    move(p, t) {
      const f = Math.sin(t * TAU * 8.5);
      const a = 0.25 + 0.95 * f;
      p.r('wingL', 0, 0, a); p.r('wingR', 0, 0, -a);
      p.pitch = -0.22 + 0.06 * Math.sin(t * 3.1);
      p.lift = -0.03 * f;
      p.roll = 0.12 * Math.sin(t * 2.3);
    },
    // 吸食花蜜：翅膀竖起，偶尔扇动
    eat(p, t) {
      const a = 1.15 + 0.15 * Math.sin(t * 2.2);
      p.r('wingL', 0, 0, a); p.r('wingR', 0, 0, -a);
      p.pitch = 0.25;
      p.r('body', 0.05 * Math.sin(t * 6), 0, 0);
    },
    // 开心：转圈扑翅
    happy(p, t) {
      const f = Math.sin(t * TAU * 11);
      const a = 0.3 + 0.9 * f;
      p.r('wingL', 0, 0, a); p.r('wingR', 0, 0, -a);
      p.lift = 0.12 * Math.abs(Math.sin(t * 5)) + 0.02 * f;
      p.roll = 0.3 * Math.sin(t * 5);
    },
    // 睡觉：翅膀合拢
    sleep(p, t) {
      p.r('wingL', 0, 0, 1.3); p.r('wingR', 0, 0, -1.3);
      p.pitch = 0.1;
      p.lift = 0.004 * Math.sin(t * 1.4);
    },
    talk(p, t) {
      const a = 0.9 + 0.35 * Math.sin(t * 5);
      p.r('wingL', 0, 0, a); p.r('wingR', 0, 0, -a);
    },
  },
} satisfies SpeciesDef;
