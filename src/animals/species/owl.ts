// 猫头鹰：圆胖的棕色猫头鹰，奶油色圆脸盘、金棕色大眼睛、钩喙、一对耳羽，胸前系紫色小领结。
// 空中物种（夜行性）：以身体中心为原点；sit 停在枝头，sleep 蓬松缩头并偶尔睁一只眼，special 是招牌歪头。
import { sph, cap, cone, tor, type Kit } from '../../gfx/geo';
import { C, shade } from '../../gfx/palette';
import type { SpeciesDef } from '../types';
import { TAU, sm, cpulse, type Pose } from '../anim';

const brown = C.furBrown, dark = C.furDark, cream = C.furCream, tan = C.furTan;
const wingCol = C.furDark, wingTip = shade(C.furDark, -0.12);

/** 左翅（向 +X 展开）：宽圆主羽 + 浅色翼斑 + 深色翼尖 */
function wing(k: Kit) {
  k.add(sph(1, 10, 8), wingCol, { s: [0.1, 0.024, 0.085], p: [0.068, 0, -0.02] }, { top: shade(wingCol, 0.16) });
  k.add(sph(1, 10, 8), tan, { s: [0.052, 0.0255, 0.024], p: [0.074, 0, 0.016] });
  k.add(sph(1, 10, 8), wingTip, { s: [0.05, 0.018, 0.045], p: [0.138, 0, -0.055], r: [0, 0.4, 0] });
}

/** 左耳羽：深棕外羽 + 浅色内羽 */
function tuft(k: Kit) {
  k.add(sph(1, 10, 6), dark, { s: [0.032, 0.062, 0.022], p: [0.012, 0.045, 0] }, { top: shade(dark, 0.12) });
  k.add(sph(1, 8, 6), tan, { s: [0.015, 0.038, 0.011], p: [0.013, 0.04, 0.014] });
}

/** 双翅展开并扇动：k=0 收拢贴体，k=1 完全展开；a∈[-1,1]（1 上扬，-1 下压） */
function flap(p: Pose, k: number, a: number) {
  p.r('wingL', 0, -0.45 * k, 1.5 * k + 0.85 * a * k);
  p.r('wingR', 0, 0.45 * k, -1.5 * k - 0.85 * a * k);
}

export default {
  id: 'owl',
  name: '猫头鹰',
  bio: '白天犯困，夜里精神，什么都看得明白。',
  lines: ['嘘——白天小声一点，我刚睡着。', '夜里我替你守着灯。', '这个问题嘛，让我歪头想一想。', '月亮升起来的时候，世界才真正安静。'],
  likes: ['小老鼠', '浆果', '坚果'],
  kind: 'air',
  move: 'fly',
  speed: 1.2,
  stride: 1,
  radius: 0.28,
  height: 0.52,
  habitat: 'hab_owl_perch',
  nocturnal: true,
  build(r) {
    r.part('body', null, [0, 0, 0], (k) => {
      // 棕色身体 + 奶油色肚皮（带几粒羽斑）+ 紫色小领结
      k.add(sph(1, 16, 12), brown, { s: [0.15, 0.175, 0.14], p: [0, 0, 0] }, { top: shade(brown, 0.2), ao: 0.16 });
      k.add(sph(1, 12, 10), cream, { s: [0.122, 0.145, 0.11], p: [0, -0.02, 0.048] }, { top: C.white });
      k.add(sph(1, 8, 6), tan, { s: [0.024, 0.012, 0.009], p: [0.045, -0.015, 0.15], r: [0, -0.3, 0.2], mirror: true });
      k.add(sph(1, 8, 6), tan, { s: [0.02, 0.011, 0.009], p: [0.028, -0.078, 0.143], r: [0, -0.2, 0.2], mirror: true });
      k.add(sph(0.02, 8, 6), C.clothPurple, { p: [0, 0.086, 0.12] });
      k.add(sph(1, 10, 6), C.clothPurple, { s: [0.032, 0.022, 0.014], p: [0.031, 0.087, 0.115], r: [0, -0.45, 0.12], mirror: true });
    });
    r.part('head', 'body', [0, 0.1, 0.012], (k) => {
      k.add(sph(1, 16, 12), brown, { s: [0.13, 0.12, 0.12], p: [0, 0.06, 0.02] }, { top: shade(brown, 0.2) });
      // 奶油色面盘（左右两片）+ 浅棕眼圈
      k.add(sph(1, 10, 8), cream, { s: [0.068, 0.07, 0.032], p: [0.055, 0.058, 0.114], mirror: true });
      k.add(tor(0.052, 0.011, 6, 12), tan, { p: [0.055, 0.058, 0.133], mirror: true });
      // 腮红
      k.add(sph(1, 8, 6), C.blush, { s: [0.017, 0.011, 0.008], p: [0.098, 0.028, 0.094], r: [0, 0.7, 0], mirror: true });
    });
    r.part('eyes', 'head', [0, 0.062, 0.14], (k) => {
      // 金棕色大虹膜 + 深色瞳孔 + 白色高光
      k.add(sph(1, 10, 8), C.gold, { s: [0.04, 0.042, 0.018], p: [0.055, 0, 0], mirror: true }, { top: C.yellow });
      k.add(sph(1, 8, 6), C.eye, { s: [0.026, 0.03, 0.014], p: [0.055, 0, 0.012], mirror: true });
      k.add(sph(0.009, 6, 6), C.white, { p: [0.045, 0.014, 0.022], mirror: true });
    });
    r.part('beak', 'head', [0, 0.044, 0.132], (k) => {
      // 钩喙：向前下方伸出的橙色圆锥 + 圆钩尖
      k.add(cone(0.028, 0.07, 10), C.orange, { p: [0, -0.014, 0.03], r: [Math.PI - 0.7, 0, 0] }, { top: C.yellow });
      k.add(sph(0.013, 8, 6), C.beak, { p: [0, -0.048, 0.048] });
    });
    r.part('earL', 'head', [0.085, 0.15, 0.015], (k) => tuft(k), [0, 0, -0.35]);
    r.part('earR', 'head', [-0.085, 0.15, 0.015], (k) => k.group({ s: [-1, 1, 1] }, () => tuft(k)), [0, 0, 0.35]);
    r.part('wingL', 'body', [0.13, 0.035, 0.005], (k) => wing(k), [0, 0.45, -1.5]);
    r.part('wingR', 'body', [-0.13, 0.035, 0.005], (k) => k.group({ s: [-1, 1, 1] }, () => wing(k)), [0, -0.45, 1.5]);
    r.part('tail', 'body', [0, -0.06, -0.11], (k) => {
      k.add(sph(1, 12, 8), dark, { s: [0.065, 0.016, 0.08], p: [0, 0, -0.055] }, { top: shade(dark, 0.15) });
      k.add(sph(1, 10, 6), shade(dark, 0.2), { s: [0.048, 0.014, 0.03], p: [0, 0, -0.115] });
    }, [0.55, 0, 0]);
    r.part('legL', 'body', [0.055, -0.125, 0.02], (k) => {
      // 毛茸茸的大腿 + 橙色爪子（两枚小钩爪）
      k.add(sph(1, 10, 8), cream, { s: [0.04, 0.035, 0.04], p: [0, -0.008, 0.004] });
      k.add(cap(0.014, 0.03, 8), C.beak, { p: [0, -0.04, 0.006] });
      k.add(sph(1, 8, 6), C.orange, { s: [0.03, 0.012, 0.036], p: [0, -0.058, 0.022] });
      k.add(cone(0.01, 0.036, 6), C.orange, { p: [0.016, -0.058, 0.052], r: [1.95, 0.25, 0] });
      k.add(cone(0.01, 0.036, 6), C.orange, { p: [-0.016, -0.058, 0.052], r: [1.95, -0.25, 0] });
      k.add(cone(0.01, 0.032, 6), C.orange, { p: [0, -0.058, 0.06], r: [1.95, 0, 0] });
    });
    r.part('legR', 'body', [-0.055, -0.125, 0.02], (k) => {
      k.add(sph(1, 10, 8), cream, { s: [0.04, 0.035, 0.04], p: [0, -0.008, 0.004] });
      k.add(cap(0.014, 0.03, 8), C.beak, { p: [0, -0.04, 0.006] });
      k.add(sph(1, 8, 6), C.orange, { s: [0.03, 0.012, 0.036], p: [0, -0.058, 0.022] });
      k.add(cone(0.01, 0.036, 6), C.orange, { p: [0.016, -0.058, 0.052], r: [1.95, 0.25, 0] });
      k.add(cone(0.01, 0.036, 6), C.orange, { p: [-0.016, -0.058, 0.052], r: [1.95, -0.25, 0] });
      k.add(cone(0.01, 0.032, 6), C.orange, { p: [0, -0.058, 0.06], r: [1.95, 0, 0] });
    });
  },
  clips: {
    // 停栖待机：呼吸、脑袋慢慢左右扫视、耳羽轻晃、尾巴偶尔点一下
    idle(p, t) {
      const br = Math.sin(t * 1.9);
      p.squash = 0.02 * br;
      const scan = 0.5 * Math.sin(t * 0.75) + 0.12 * Math.sin(t * 1.9);
      p.r('head', 0.04 * Math.sin(t * 1.3), scan, 0.08 * Math.sin(t * 0.75 + 0.4));
      const tw = Math.max(0, Math.sin(t * 0.9)) ** 10;
      p.r('earL', 0.08 * tw, 0, 0.12 * tw); p.r('earR', 0.08 * tw, 0, -0.12 * tw);
      p.r('tail', 0.15 * Math.sin(t * 1.9) + 0.22 * Math.max(0, Math.sin(t * 0.6)) ** 10, 0, 0);
      p.r('wingL', 0, 0, -0.05 * tw); p.r('wingR', 0, 0, 0.05 * tw);
    },
    // 飞行：大翅膀按相位 ph 缓慢有力地扇动，身体随下压起伏，头保持平稳，小脚收起
    move(p, t, ph) {
      const u = ph - Math.floor(ph);
      const a = Math.sin(TAU * ph);
      flap(p, 1, a);
      p.pitch = -0.18 + 0.1 * Math.sin(TAU * ph + 1);
      p.lift = -0.04 * a;
      p.roll = 0.06 * Math.sin(TAU * u);
      p.r('head', 0.14 - 0.04 * a, 0.05 * Math.sin(TAU * u), 0);
      p.r('tail', -0.22 + 0.18 * a, 0.1 * Math.sin(TAU * u), 0);
      p.r('earL', -0.25 - 0.1 * a, 0, 0); p.r('earR', -0.25 - 0.1 * a, 0, 0);
      p.r('legL', 0.95, 0, 0); p.r('legR', 0.95, 0, 0);
    },
    // 枝头蹲坐：羽毛蓬松一点，一只脚缩进肚子，悠闲地转头
    sit(p, t) {
      p.squash = 0.045 + 0.02 * Math.sin(t * 1.9);
      p.lift = -0.006;
      p.r('head', 0.06, 0.45 * Math.sin(t * 0.6), 0.12 * Math.sin(t * 0.9));
      p.r('earL', 0.1, 0, 0.05); p.r('earR', 0.1, 0, -0.05);
      p.r('wingL', 0, 0, 0.06); p.r('wingR', 0, 0, -0.06);
      p.r('tail', 0.18 + 0.1 * Math.sin(t * 1.6), 0, 0);
      p.r('legL', 0.8, 0, 0);
    },
    // 睡觉：缩头闭眼、耳羽耷拉；每隔几秒偷偷睁开一只眼瞄一下
    sleep(p, t) {
      const br = Math.sin(t * 1.4);
      const peek = cpulse(0.6, 0.74, (t * 0.35) % 1, 0.04);
      p.squash = -0.07 + 0.03 * br;
      p.lift = -0.012 + 0.005 * br;
      p.r('head', 0.32 + 0.03 * br, -0.2, 0.14);
      p.m('head', 0, -0.035, -0.02);
      p.blink = 1 - 0.8 * peek;
      p.r('earL', 0.35, 0, -0.15); p.r('earR', 0.35, 0, 0.15);
      p.r('wingL', 0, 0, 0.08); p.r('wingR', 0, 0, -0.08);
      p.r('tail', -0.1, 0, 0);
      p.r('legL', 1.0, 0, 0); p.r('legR', 1.0, 0, 0);
    },
    // 吃东西：低头用钩喙又撕又拧，翅膀微张保持平衡，尾巴翘起
    eat(p, t) {
      const tear = Math.max(0, Math.sin(t * 5.5)) ** 2;
      const twist = Math.sin(t * 11) * tear;
      p.pitch = 0.16 + 0.1 * tear;
      p.lift = -0.02 * tear;
      p.r('head', 0.24 + 0.34 * tear, 0.28 * twist, 0.22 * twist);
      p.r('beak', 0.25 * twist, 0, 0);
      p.r('tail', 0.3 + 0.25 * tear, 0, 0);
      p.r('earL', 0.3 * tear, 0, 0.1); p.r('earR', 0.3 * tear, 0, -0.1);
      p.r('wingL', 0, -0.25 * tear, 0.4 * tear); p.r('wingR', 0, 0.25 * tear, -0.4 * tear);
      p.r('legL', 0.12 * tear, 0, 0); p.r('legR', 0.12 * tear, 0, 0);
    },
    // 开心：半展翅膀原地蹦跳，耳羽竖起，脑袋跟着左右歪
    happy(p, t) {
      const hop = Math.abs(Math.sin(t * 6.4));
      const a = Math.sin(t * TAU * 3.3);
      flap(p, 0.85, a);
      p.lift = 0.09 * hop;
      p.squash = 0.05 * hop - 0.06 * (1 - hop);
      p.pitch = -0.2 * hop;
      p.roll = 0.18 * Math.sin(t * 6.4);
      p.r('head', -0.12 + 0.08 * Math.sin(t * 12.8), 0, 0.3 * Math.sin(t * 6.4));
      p.r('earL', 0.25 + 0.1 * Math.sin(t * 12.8), 0, 0.12); p.r('earR', 0.25 - 0.1 * Math.sin(t * 12.8), 0, -0.12);
      p.r('tail', 0.3 * Math.sin(t * 12.8), 0, 0);
      p.r('legL', 0.5 * hop, 0, 0); p.r('legR', 0.5 * hop, 0, 0);
    },
    // 说话：咕咕地点头、张嘴、歪头，耳羽跟着一翘一翘
    talk(p, t) {
      const nod = Math.sin(t * 6.8) * sm(0, 0.3, t);
      const hoot = Math.max(0, Math.sin(t * 8.5));
      p.lift = 0.012 * hoot;
      p.r('head', 0.2 * nod - 0.08, 0.18 * Math.sin(t * 2.6), 0.3 * Math.sin(t * 3.4));
      p.r('beak', 0.55 * hoot, 0, 0);
      p.r('earL', 0.14 * nod, 0, 0.1 * hoot); p.r('earR', 0.14 * nod, 0, -0.1 * hoot);
      p.r('wingL', 0, 0, 0.2 * hoot); p.r('wingR', 0, 0, -0.2 * hoot);
      p.r('tail', 0.15 * nod, 0, 0);
      p.squash = 0.02 * Math.sin(t * 2) + 0.025 * hoot;
    },
    // 招牌动作：猫头鹰歪头——脑袋先向一侧歪到快水平，停住，再“咔”地甩到另一侧；
    // 耳朵一高一低，身体也跟着左右探看
    special(p, t) {
      const c = t * 3.4;
      const seg = Math.floor(c / 2.2);
      const x = (c % 2.2) / 2.2;
      const k = sm(0, 0.55, x) * (1 - sm(0.86, 1, x));
      const tilt = (seg % 2 === 0 ? 1 : -1) * k;
      p.roll = 0.05 * tilt;
      p.squash = 0.015 * k;
      p.r('body', 0, 0.2 * tilt, 0);
      p.r('head', 0.04, 0.38 * tilt + 0.08 * Math.sin(t * 1.9), 0.62 * tilt);
      p.r('earL', 0.06 * k, 0, 0.24 * tilt); p.r('earR', 0.06 * k, 0, 0.24 * tilt);
      p.r('tail', 0.1 * tilt, 0.2 * tilt, 0);
      p.r('wingL', 0, 0, 0.12 * k); p.r('wingR', 0, 0, -0.12 * k);
    },
  },
} satisfies SpeciesDef;
