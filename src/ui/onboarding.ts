// 首次进入的新手引导：三步讲清核心闭环（现实行为 → 资源 → 建设 → 成就感）
import { h, mount } from './dom';
import { icon } from './icons';
import { btn, modal, chip } from './kit';
import { S, markDirty } from '../core/store';

const STEPS = [
  { icon: 'habits', title: '把现实里的努力，变成小岛上的资源', text: '每完成一次习惯或任务打卡，都会获得金币、木材、石材和经验。连续打卡有里程碑奖励；每天前 12 次打卡奖励全额，之后减半。' },
  { icon: 'focus', title: '专注的时候，幼苗会长大', text: '开始专注后，一株幼苗随时间生长，专注满 15 分钟就能收获一株植物。关联习惯有 +20% 奖励，并会自动打卡。书房里的盆栽也会随累计专注长大。' },
  { icon: 'build', title: '亲手建设你的岛', text: '在「建造」里购买物品，拖到岛上摆放。放上栖息地会有小动物来安家；等级越高，能解锁的岛屿和建筑越多。' },
];

export function showOnboarding(onDone?: () => void) {
  let i = 0;
  let closed = false;
  const body = h('div');
  const foot = h('div', { class: 'row', style: { gap: '8px', justifyContent: 'flex-end', width: '100%' } });
  const finish = () => {
    if (closed) return;
    closed = true;
    if (!S.tutorial.done) { S.tutorial.done = true; markDirty(); }
    onDone?.();
  };
  const m = modal({ title: '欢迎来到拾光屿', icon: 'sparkle', body, footer: [foot], onClose: finish });

  function draw() {
    const s = STEPS[i];
    mount(body,
      h('div', { class: 'col', style: { gap: '12px', alignItems: 'center', textAlign: 'center', padding: '6px 4px' } },
        h('div', { style: { width: '76px', height: '76px', borderRadius: '26px', background: 'var(--green-l)', color: 'var(--green-d)', display: 'grid', placeItems: 'center' } }, icon(s.icon, 42)),
        h('div', { class: 'bold', style: { fontSize: '18px' } }, s.title),
        h('div', { class: 'muted' }, s.text),
        h('div', { class: 'row', style: { gap: '6px' } }, ...STEPS.map((_, k) => h('i', { style: { width: k === i ? '20px' : '8px', height: '8px', borderRadius: '4px', background: k === i ? 'var(--green)' : 'var(--line2)', transition: 'all .2s' } }))),
        S.testMode ? chip('测试模式已开启：资源 9999、内容全部解锁，可在设置里切回正常模式', 'gold', 'flask') : null,
      ),
    );
    mount(foot,
      i < STEPS.length - 1 ? btn({ label: '跳过', kind: 'ghost', onClick: () => m.close() }) : null,
      i > 0 ? btn({ label: '上一步', kind: 'soft', onClick: () => { i--; draw(); } }) : null,
      btn({ label: i < STEPS.length - 1 ? '下一步' : '开始建设', kind: 'primary', onClick: () => { if (i < STEPS.length - 1) { i++; draw(); } else m.close(); } }),
    );
  }
  draw();
}
