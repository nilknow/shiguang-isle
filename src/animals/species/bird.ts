// 鸟：圆润的小肥啾（山雀配色：黑头顶、白脸颊、橘黄小肚子、橄榄绿背），系红领结、翘尾、头顶呆毛。
// 空中飞行物种：以身体中心为原点；停栖时翅膀收拢贴体，飞行时展开扇动。
import { sph, cap, cone, type Kit } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { TAU, sm, type Pose } from '../anim';

const capBlack = C.furBlack;
const wingCol = C.furDark;
const wingTip = shade(C.furDark, -0.15);

/** 左翅（向 +X 展开）：主羽 + 白色翼带 + 深色翼尖 */
function wing(k: Kit) {
  k.add(sph(1, 14, 10), wingCol, { s: [0.085, 0.022, 0.06], p: [0.062, 0, -0.018] }, { top: shade(wingCol, 0.18) });
  k.add(sph(1, 10, 8), C.furWhite, { s: [0.04, 0.0235, 0.018], p: [0.07, 0.0005, 0.02] });
  k.add(sph(1, 10, 8), wingTip, { s: [0.042, 0.016, 0.032], p: [0.122, 0, -0.04], r: [0, 0.35, 0] });
}

/** 双翅展开并扇动：k=0 完全收拢贴体，k=1 完全展开；a∈[-1,1] 为扇动相位（1 上扬，-1 下压） */
function flap(p: Pose, k: number, a: number) {
  p.r('wingL', 0, -0.55 * k, 1.35 * k + 0.8 * a * k);
  p.r('wingR', 0, 0.55 * k, -1.35 * k - 0.8 * a * k);
}

export default {
  id: 'bird',
  name: '鸟',
  bio: '小小一只，却总爱第一个开口唱歌。',
  lines: ['今天风很轻，适合去屋顶坐一会儿。', '我给你唱一段吧，只唱给你听。', '早起的时候，露水和阳光都是新的。', '飞得慢一点，才看得清树梢上的花。'],
  likes: ['小米', '面包屑', '浆果'],
  kind: 'air',
  move: 'fly',
  speed: 1.6,
  stride: 1,
  radius: 0.2,
  height: 0.35,
  habitat: 'hab_birdhouse',
  build(r) {
    r.part('body', null, [0, 0, 0], (k) => {
      // 橘黄小肚子（顶部提亮到柠檬黄）+ 橄榄绿后背
      k.add(sph(1, 18, 12), C.furOrange, { s: [0.115, 0.12, 0.145], p: [0, 0, 0] }, { top: C.yellow, ao: 0.16 });
      k.add(sph(1, 14, 10), C.olive, { s: [0.106, 0.114, 0.128], p: [0, 0.012, -0.026] }, { top: shade(C.olive, 0.18) });
      // 红领结：结 + 两片蝴蝶结
      k.add(sph(0.02, 8, 6), C.clothRed, { p: [0, 0.072, 0.112] });
      k.add(sph(1, 10, 6), C.clothRed, { s: [0.032, 0.021, 0.013], p: [0.031, 0.073, 0.107], r: [0, -0.42, 0.12], mirror: true });
    });
    r.part('head', 'body', [0, 0.062, 0.058], (k) => {
      // 黑色小脑袋（顶部略提亮）
      k.add(sph(1, 18, 12), capBlack, { s: [0.098, 0.093, 0.093], p: [0, 0.06, 0.035] }, { top: shade(capBlack, 0.16) });
      // 白脸颊 + 白下巴
      k.add(sph(1, 12, 10), C.furWhite, { s: [0.048, 0.042, 0.04], p: [0.056, 0.04, 0.088], mirror: true });
      k.add(sph(1, 10, 8), C.furWhite, { s: [0.04, 0.036, 0.036], p: [0, 0.026, 0.108] });
      // 腮红
      k.add(sph(1, 8, 6), C.blush, { s: [0.016, 0.011, 0.007], p: [0.086, 0.036, 0.116], r: [0, 0.6, 0], mirror: true });
    });
    r.part('eyes', 'head', [0, 0.064, 0.122], (k) => {
      k.add(sph(1, 12, 10), C.eye, { s: [0.022, 0.026, 0.014], p: [0.048, 0, 0], mirror: true });
      k.add(sph(0.0075, 8, 6), C.white, { p: [0.042, 0.01, 0.012], mirror: true });
    });
    r.part('beak', 'head', [0, 0.04, 0.122], (k) => {
      // 短喙：小圆锥略向下倾（张嘴时绕 X 转，喙尖下压）
      k.add(cone(0.021, 0.052, 10), C.beak, { p: [0, -0.004, 0.03], r: [Math.PI / 2 + 0.14, 0, 0] }, { top: C.orange });
    });
    r.part('crest', 'head', [0, 0.143, 0.028], (k) => {
      // 头顶两撮呆毛
      k.add(sph(1, 10, 8), capBlack, { s: [0.015, 0.048, 0.017], p: [0.006, 0.036, 0.004], r: [0.35, 0, -0.25] }, { top: shade(capBlack, 0.22) });
      k.add(sph(1, 10, 8), capBlack, { s: [0.012, 0.036, 0.014], p: [-0.016, 0.03, 0], r: [0.3, 0, 0.4] }, { top: shade(capBlack, 0.22) });
    }, [0.25, 0, 0.15]);
    r.part('wingL', 'body', [0.095, 0.035, 0], (k) => wing(k), [0, 0.55, -1.35]);
    r.part('wingR', 'body', [-0.095, 0.035, 0], (k) => k.group({ s: [-1, 1, 1] }, () => wing(k)), [0, -0.55, 1.35]);
    r.part('tail', 'body', [0, -0.015, -0.125], (k) => {
      // 高高翘起的小尾羽
      k.add(sph(1, 14, 8), capBlack, { s: [0.052, 0.014, 0.095], p: [0, 0, -0.07] }, { top: shade(capBlack, 0.14) });
      k.add(sph(1, 10, 6), shade(capBlack, 0.22), { s: [0.036, 0.011, 0.032], p: [0, 0, -0.14] });
    }, [0.78, 0, 0]);
    r.part('legL', 'body', [0.042, -0.088, 0.005], (k) => {
      k.add(cap(0.011, 0.04, 8), C.beak, { p: [0, -0.03, 0] });
      k.add(sph(1, 8, 6), C.orange, { s: [0.024, 0.008, 0.032], p: [0, -0.062, 0.014] });
    });
    r.part('legR', 'body', [-0.042, -0.088, 0.005], (k) => {
      k.add(cap(0.011, 0.04, 8), C.beak, { p: [0, -0.03, 0] });
      k.add(sph(1, 8, 6), C.orange, { s: [0.024, 0.008, 0.032], p: [0, -0.062, 0.014] });
    });
  },
  clips: {
    // 停栖：呼吸、左右张望、呆毛轻颤、偶尔松开翅膀、尾巴上翘
    idle(p, t) {
      const br = Math.sin(t * 2.6);
      p.squash = 0.02 * br;
      p.lift = 0.006 * br;
      p.r('head', 0.05 * Math.sin(t * 1.6), 0.34 * Math.sin(t * 0.7) + 0.1 * Math.sin(t * 1.9), 0.12 * Math.sin(t * 0.9 + 0.5));
      p.r('crest', 0.12 * Math.sin(t * 3.1), 0, 0.1 * Math.sin(t * 2.2));
      const fl = Math.max(0, Math.sin(t * 0.9)) ** 10;
      p.r('wingL', 0, 0, -0.25 * fl); p.r('wingR', 0, 0, 0.25 * fl);
      p.r('tail', 0.12 * Math.sin(t * 2.2) + 0.32 * Math.max(0, Math.sin(t * 1.3)) ** 12, 0, 0);
      p.r('legL', 0.04 * Math.sin(t * 1.3), 0, 0); p.r('legR', 0.04 * Math.sin(t * 1.3), 0, 0);
    },
    // 飞行：双翅按相位 ph 展开扇动，身体随下压上扬，小脚收起，尾巴上下压
    move(p, t, ph) {
      const u = ph - Math.floor(ph);
      const a = Math.sin(TAU * ph);
      flap(p, 1, a);
      p.pitch = -0.24 + 0.09 * Math.sin(TAU * ph + 0.9);
      p.lift = -0.035 * a;
      p.roll = 0.07 * Math.sin(TAU * u);
      p.r('head', 0.18 - 0.05 * a, 0.06 * Math.sin(TAU * u), 0);
      p.r('tail', -0.3 + 0.22 * a, 0.1 * Math.sin(TAU * u), 0);
      p.r('crest', -0.32 - 0.15 * a, 0, 0.1 * Math.sin(TAU * u));
      p.r('legL', 0.9, 0, 0); p.r('legR', 0.9, 0, 0);
    },
    // 蹲坐：羽毛蓬松，一只脚缩进肚子，慢慢张望
    sit(p, t) {
      p.squash = 0.055 + 0.02 * Math.sin(t * 2.2);
      p.lift = -0.008;
      p.r('head', 0.14, 0.28 * Math.sin(t * 0.6), 0.1 + 0.05 * Math.sin(t * 1.1));
      p.r('legL', -1.1, 0, 0.22);
      p.r('legR', 0.05, 0, 0);
      p.r('wingL', 0, 0, 0.1 + 0.05 * Math.sin(t * 2.2)); p.r('wingR', 0, 0, -0.1 - 0.05 * Math.sin(t * 2.2));
      p.r('tail', 0.2 + 0.1 * Math.sin(t * 1.4), 0, 0);
      p.r('crest', 0.15, 0, 0.15 + 0.1 * Math.sin(t * 2.2));
    },
    // 睡觉：缩头缩脖、闭眼、呆毛贴下、脚收起
    sleep(p, t) {
      const br = Math.sin(t * 1.6);
      p.squash = -0.07 + 0.025 * br;
      p.lift = -0.012 + 0.004 * br;
      p.r('head', 0.45 + 0.03 * br, -0.28, 0.12);
      p.m('head', 0, -0.032, -0.03);
      p.blink = 1;
      p.r('crest', -0.55, 0, 0.4);
      p.r('tail', -0.12, 0, 0);
      p.r('legL', 0.95, 0, 0); p.r('legR', 0.95, 0, 0);
    },
    // 啄食：一下一下点头啄米，尾巴翘起配重，翅膀微张
    eat(p, t) {
      const peck = Math.max(0, Math.sin(t * 8.5)) ** 3;
      p.pitch = 0.2 + 0.1 * peck;
      p.lift = -0.025 * peck;
      p.r('head', 0.34 + 0.42 * peck, 0.1 * Math.sin(t * 1.7), 0.05 * Math.sin(t * 5.3));
      p.r('beak', 0.14 * peck, 0, 0);
      p.r('crest', 0.45 * peck, 0, -0.2 * peck);
      p.r('tail', 0.35 + 0.25 * peck, 0, 0);
      p.r('wingL', 0, 0, -0.3 * peck); p.r('wingR', 0, 0, 0.3 * peck);
      p.r('legL', 0.15 * peck, 0, 0); p.r('legR', 0.15 * peck, 0, 0);
    },
    // 开心：半展翅膀原地蹦跳，尾巴上下拍
    happy(p, t) {
      const hop = Math.abs(Math.sin(t * 7));
      const a = Math.sin(t * TAU * 3.2);
      flap(p, 0.85, a);
      p.lift = 0.09 * hop;
      p.squash = 0.05 * hop - 0.05 * (1 - hop);
      p.pitch = -0.26 * hop;
      p.roll = 0.2 * Math.sin(t * 7);
      p.r('head', -0.16 + 0.1 * Math.sin(t * 14), 0, 0.24 * Math.sin(t * 7));
      p.r('tail', 0.35 * Math.sin(t * 14), 0, 0);
      p.r('crest', 0.3 * Math.sin(t * 14), 0, 0);
      p.r('legL', 0.5 * hop, 0, 0); p.r('legR', 0.5 * hop, 0, 0);
    },
    // 说话：点头 + 张嘴啾啾 + 歪头 + 翅膀轻抖
    talk(p, t) {
      const nod = Math.sin(t * 8) * sm(0, 0.3, t);
      const chirp = Math.max(0, Math.sin(t * 13));
      p.r('head', 0.12 * nod - 0.08, 0.14 * Math.sin(t * 2.4), 0.16 * Math.sin(t * 3.4));
      p.r('beak', 0.42 * chirp, 0, 0);
      p.r('crest', 0.25 * nod, 0, 0.15 * Math.sin(t * 6));
      p.r('wingL', 0, 0, -0.3 * chirp); p.r('wingR', 0, 0, 0.3 * chirp);
      p.r('tail', 0.18 * nod, 0, 0);
      p.squash = 0.02 * Math.sin(t * 2.6);
    },
    // 招牌动作：悬停唱歌——双翅快扇停在半空，歪着头张嘴连唱
    special(p, t) {
      const a = Math.sin(t * TAU * 4.2);
      flap(p, 1, a);
      p.lift = 0.09 + 0.03 * Math.sin(t * 2.4) - 0.03 * a;
      p.pitch = -0.34 + 0.06 * Math.sin(t * 2.4);
      p.roll = 0.12 * Math.sin(t * 2.4);
      const sing = Math.max(0, Math.sin(t * 9));
      p.r('head', 0.08, 0.2 * Math.sin(t * 2.4), 0.36 * Math.sin(t * 2.4 + 0.6));
      p.r('beak', 0.5 * sing, 0, 0);
      p.r('crest', -0.28 + 0.25 * sing, 0, 0.2 * Math.sin(t * 4.8));
      p.r('tail', 0.3 + 0.15 * a, 0, 0.15 * Math.sin(t * 2.4));
      p.r('legL', 0.95, 0, 0); p.r('legR', 0.95, 0, 0);
    },
  },
} satisfies SpeciesDef;
