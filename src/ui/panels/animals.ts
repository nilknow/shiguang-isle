// 小动物面板：居民（互动 / 改名 / 领取礼物）与探险（出发 / 计时 / 立即完成）
import { h, mount, fmtClock } from '../dom';
import { icon } from '../icons';
import { btn, bar, seg, empty, panelFrame, modal, input, chip, stat } from '../kit';
import { S } from '../../core/store';
import { bus, EV } from '../../core/events';
import type { AnimalState, Expedition } from '../../core/save';
import type { IslandId } from '../../items/types';
import { ISLANDS } from '../../world/islands';
import { getSpecies } from '../../animals/species/index';
import { animalsApi, ACTS, ACT_ORDER, leftToday, type ActKind } from '../../animals/manager';
import { animalThumb } from '../../animals/thumb';
import {
  destinations, startExpedition, completeNow, dismissExpedition, activeExpeditions, animalAway,
  remainSec, progressOf, DUR_LABEL, EXP_DURS, MAX_TEAMS, EXP_MIN_HEARTS, expeditionPool, destName,
} from '../../game/expedition';
import type { AppCtx, Panel } from './index';

type Tab = 'residents' | 'expedition';

const trim = (n: number) => n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');

export function animalsPanel(ctx: AppCtx): Panel {
  let tab: Tab = 'residents';
  let selAnimal: string | null = null;
  let selDest = 'local';
  let selDur: number = EXP_DURS[0];

  const frame = panelFrame('小动物', 'animals', () => ctx.openPanel(null));
  const tabsHost = h('div', { style: { padding: '0 16px 8px' } });
  frame.el.insertBefore(tabsHost, frame.body);

  const residents = () => Object.values(S.animals).filter((a) => a.island === S.current).sort((a, b) => b.hearts - a.hearts);

  function render() {
    const n = residents().length;
    const ex = activeExpeditions().length;
    mount(tabsHost, seg<Tab>(
      [
        { id: 'residents', label: '居民' + (n ? ' ' + n : ''), icon: 'animals' },
        { id: 'expedition', label: '探险' + (ex ? ' ' + ex : ''), icon: 'compass' },
      ],
      tab, (t) => { tab = t; render(); },
    ));
    if (tab === 'residents') renderResidents();
    else renderExpedition();
  }

  // ---------------------------------------------------------------- 居民
  function avatar(species: string, size: number): HTMLElement {
    const url = animalThumb(species);
    const st: Partial<CSSStyleDeclaration> = {
      width: size + 'px', height: size + 'px', borderRadius: Math.round(size * 0.3) + 'px', flex: 'none',
      border: '2px solid #fff', boxShadow: '0 2px 0 rgba(120,90,50,.12)',
      background: 'linear-gradient(180deg,#eaf6de,#d3ecc2)', objectFit: 'contain',
    };
    if (url) return h('img', { src: url, alt: '', draggable: 'false', style: st });
    return h('div', { class: 'center', style: { ...st, color: '#6fbf5a' } }, icon('animals', Math.round(size * 0.5)));
  }

  function heartsRow(hearts: number): HTMLElement {
    const row = h('div', { class: 'row', style: { gap: '1px' }, title: '亲密度 ' + trim(hearts) + ' / 5' });
    for (let i = 0; i < 5; i++) {
      const part = Math.max(0, Math.min(1, hearts - i));
      const ic = icon('heart', 19);
      ic.style.color = part > 0 ? '#f58fa8' : '#e2d0b6';
      ic.style.opacity = part > 0 && part < 0.999 ? '0.45' : '1';
      row.append(ic);
    }
    return row;
  }

  function renderResidents() {
    const body = frame.body;
    const list = residents();
    if (!list.length) {
      mount(body, empty('animals', '岛上还没有小动物', '放一个栖息地，就会有小动物来安家', btn({
        label: '去建造', icon: 'build', kind: 'primary', onClick: () => ctx.openBuild(),
      })));
      return;
    }
    mount(body,
      h('div', { class: 'small muted', style: { margin: '2px 2px 8px' } },
        '靠近它们就能互动；每满 1 颗心可领取一次礼物，达到 1 颗心后可以派去探险。'),
      h('div', { class: 'list' }, ...list.map((a) => animalCard(a))),
    );
  }

  function animalCard(a: AnimalState): HTMLElement {
    const def = getSpecies(a.species);
    const away = animalAway(a.id);
    const k = Math.floor(a.hearts);
    const canGift = k > a.gifts;
    const leftTxt = ACT_ORDER.map((kd) => ACTS[kd].label + ' ' + leftToday(a, kd) + '/' + ACTS[kd].limit).join(' · ');

    const acts = h('div', { class: 'row wrap', style: { gap: '5px', marginTop: '8px' } });
    for (const kd of ACT_ORDER) {
      const act = ACTS[kd];
      const left = leftToday(a, kd);
      acts.append(btn({
        label: act.label, icon: act.icon, size: 'sm',
        kind: left > 0 && !away ? 'soft' : 'ghost',
        disabled: left <= 0 || away,
        title: act.label + '（今日还可 ' + left + '/' + act.limit + '）',
        onClick: () => runAct(a.id, kd),
      }));
    }
    acts.append(btn({ icon: 'edit', size: 'sm', title: '改名', onClick: () => openRename(a) }));

    return h('div', { class: 'card', style: { padding: '10px 12px', opacity: away ? '0.72' : '1' } },
      h('div', { class: 'row', style: { gap: '10px', alignItems: 'flex-start' } },
        avatar(a.species, 58),
        h('div', { class: 'grow' },
          h('div', { class: 'row', style: { gap: '6px' } },
            h('div', { class: 'bold ellipsis', style: { fontSize: '15px' } }, a.name),
            chip(def?.name ?? a.species, ''),
            away ? chip('探险中', 'orange', 'compass') : null,
          ),
          h('div', { class: 'small muted', style: { margin: '2px 0 5px' } }, def?.bio ?? ''),
          h('div', { class: 'row', style: { gap: '6px' } }, heartsRow(a.hearts), h('span', { class: 'small muted' }, trim(a.hearts) + ' / 5')),
        ),
      ),
      h('div', { class: 'small muted', style: { marginTop: '6px' } }, '今日还可互动：' + leftTxt),
      acts,
      h('div', { class: 'row wrap', style: { gap: '6px', marginTop: '6px' } },
        btn({
          label: canGift ? '领取礼物' : '礼物 ' + a.gifts + '/' + Math.max(1, k),
          icon: 'gift', size: 'sm', kind: canGift ? 'primary' : 'ghost', disabled: !canGift,
          title: canGift ? '亲密达到 ' + k + ' 颗心，来领取礼物吧' : '每满 1 颗心可领取一次礼物（已领 ' + a.gifts + ' 次）',
          onClick: () => runGift(a.id),
        }),
        btn({
          label: away ? '探险中' : '派去探险', icon: 'compass', size: 'sm', kind: away ? 'ghost' : 'soft',
          disabled: away || a.hearts < EXP_MIN_HEARTS,
          title: a.hearts < EXP_MIN_HEARTS ? '亲密度达到 ' + EXP_MIN_HEARTS + ' 颗心后才能派去探险' : '派 ' + a.name + ' 去探险',
          onClick: () => { tab = 'expedition'; selAnimal = a.id; render(); },
        }),
      ),
    );
  }

  function fail(r: { reason?: string }, fallback: string) {
    bus.emit(EV.toast, { text: r.reason ?? fallback, kind: 'warn', icon: 'info' });
    bus.emit(EV.sound, 'error');
  }

  function runAct(id: string, kind: ActKind) {
    const api = animalsApi();
    if (!api) { fail({ reason: '小动物系统还没准备好' }, '现在不能互动'); return; }
    const r = api.interact(id, kind);
    if (!r.ok) fail(r, '现在不能互动');
  }

  function runGift(id: string) {
    const api = animalsApi();
    if (!api) { fail({ reason: '小动物系统还没准备好' }, '现在不能领取'); return; }
    const r = api.claimGift(id);
    if (!r.ok) fail(r, '现在不能领取礼物');
  }

  function openRename(a: AnimalState) {
    const inp = input({ value: a.name, placeholder: '给它取个名字', maxLength: 12 });
    const doSave = () => {
      const name = inp.value.trim();
      if (!name) { bus.emit(EV.toast, { text: '名字不能为空', kind: 'warn', icon: 'info' }); return; }
      const api = animalsApi();
      if (api && api.rename(a.id, name)) {
        bus.emit(EV.toast, { text: '以后就叫它「' + name + '」了', icon: 'edit', kind: 'good' });
        m.close();
      }
    };
    const m = modal({
      title: '给「' + a.name + '」改名', icon: 'edit',
      body: h('div', { class: 'col', style: { gap: '8px' } },
        h('div', { class: 'small muted' }, '最多 12 个字，随时可以再改。'),
        inp,
      ),
      footer: [
        btn({ label: '取消', kind: 'ghost', onClick: () => m.close() }),
        btn({ label: '保存', kind: 'primary', icon: 'check', onClick: doSave }),
      ],
    });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSave(); });
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  }

  // ---------------------------------------------------------------- 探险
  function renderExpedition() {
    const body = frame.body;
    const island: IslandId = S.current;
    const all = residents();
    if (!all.length) {
      mount(body, empty('animals', '还没有可以出发的伙伴', '先放一个栖息地，让小家伙们来安家吧', btn({
        label: '去建造', icon: 'build', kind: 'primary', onClick: () => ctx.openBuild(),
      })));
      return;
    }
    const dests = destinations(island);
    if (!dests.some((d) => d.id === selDest)) selDest = dests[0].id;
    const dest = dests.find((d) => d.id === selDest) ?? dests[0];
    const active = activeExpeditions();
    const done = S.expeditions.filter((e) => e.done);
    const eligible = all.filter((a) => a.hearts >= EXP_MIN_HEARTS && !animalAway(a.id));
    if (selAnimal && !eligible.some((a) => a.id === selAnimal)) selAnimal = null;
    if (!selAnimal && eligible.length) selAnimal = eligible[0].id;

    mount(body);
    body.append(h('div', { class: 'row', style: { gap: '8px', marginBottom: '8px' } },
      stat(active.length + ' / ' + MAX_TEAMS, '在外探险的队伍'),
      stat(String(eligible.length), '可出发的伙伴'),
      stat(String(done.length), '已归来的队伍'),
    ));

    // ---- 出发表单
    const pool = expeditionPool(dest.island);
    const rareNames = pool.filter((d) => d.rarity >= 2).slice(0, 4).map((d) => d.name).join('、');
    const animalPick = h('div', { class: 'row wrap', style: { gap: '5px' } });
    if (eligible.length) {
      for (const a of eligible) {
        animalPick.append(btn({
          label: a.name, size: 'sm', kind: selAnimal === a.id ? 'primary' : 'soft',
          onClick: () => { selAnimal = a.id; renderExpedition(); },
        }));
      }
    } else {
      animalPick.append(h('div', { class: 'small muted' }, '暂时没有能出发的伙伴：先和多互动，把亲密度养到 1 颗心吧。'));
    }
    const destPick = h('div', { class: 'row wrap', style: { gap: '5px' } });
    for (const d of dests) {
      destPick.append(btn({
        label: d.label, icon: d.local ? 'pin' : 'world', size: 'sm', kind: selDest === d.id ? 'primary' : 'soft',
        title: d.sub, onClick: () => { selDest = d.id; renderExpedition(); },
      }));
    }
    const durPick = h('div', { class: 'row wrap', style: { gap: '5px' } });
    for (const d of EXP_DURS) {
      durPick.append(btn({
        label: DUR_LABEL[d] ?? d + ' 分钟', icon: 'clock', size: 'sm', kind: selDur === d ? 'primary' : 'soft',
        title: '耗时 ' + (DUR_LABEL[d] ?? d + ' 分钟') + '，行程越长带回的东西越多',
        onClick: () => { selDur = d; renderExpedition(); },
      }));
    }
    const full = active.length >= MAX_TEAMS;
    body.append(h('div', { class: 'card', style: { padding: '10px 12px' } },
      h('div', { class: 'bold', style: { marginBottom: '6px' } }, '派出探险队'),
      h('div', { class: 'small muted', style: { marginBottom: '4px' } }, '选择伙伴（亲密度 ≥ ' + EXP_MIN_HEARTS + ' 颗心，且不在探险中）'),
      animalPick,
      h('div', { class: 'small muted', style: { margin: '8px 0 4px' } }, '目的地'),
      destPick,
      h('div', { class: 'small muted', style: { margin: '8px 0 4px' } }, '行程时长'),
      durPick,
      h('div', { class: 'small muted', style: { marginTop: '8px' } },
        '预计带回：金币、木材 / 石材，以及 ' + (rareNames ? rareNames + ' 等 ' : '') + '1~2 件物品（物品池共 ' + pool.length + ' 种，小概率出稀有）。'),
      h('div', { style: { marginTop: '10px' } }, btn({
        label: full ? '已有 ' + MAX_TEAMS + ' 支队伍在外，等它们回来吧' : '出发探险',
        icon: 'compass', kind: 'primary', full: true, disabled: full || !selAnimal,
        onClick: () => {
          if (!selAnimal) return;
          const r = startExpedition(selAnimal, dest.island, selDur);
          if (!r.ok) { fail(r, '暂时不能出发'); return; }
          selAnimal = null;
          render();
        },
      })),
    ));

    // ---- 进行中 / 已归来
    if (active.length) {
      body.append(h('div', { class: 'sect' }, '在外探险 ' + active.length));
      for (const e of active) body.append(expCard(e, true));
    }
    if (done.length) {
      body.append(h('div', { class: 'sect' }, '已归来 ' + done.length));
      for (const e of done.slice().reverse()) body.append(expCard(e, false));
    }
    if (!active.length && !done.length) {
      body.append(h('div', { class: 'small muted', style: { marginTop: '10px', textAlign: 'center' } }, '还没有探险记录。挑一只亲密的伙伴，让它去岛上看看世界吧。'));
    }
  }

  function expCard(e: Expedition, running: boolean): HTMLElement {
    const a = S.animals[e.animal];
    const name = a?.name ?? '小动物';
    const now = Date.now();
    const remain = remainSec(e, now);
    const pr = progressOf(e, now);
    const side = running
      ? (S.testMode ? btn({
          label: '立即完成', icon: 'check', size: 'sm', kind: 'warn', title: '测试模式：马上结束这次探险并结算奖励',
          onClick: () => {
            const r = completeNow(e.id);
            if (!r.ok) fail(r, '还不能完成');
            else render();
          },
        }) : null)
      : btn({ label: '收起', icon: 'down', size: 'sm', kind: 'ghost', title: '收起这条记录', onClick: () => { dismissExpedition(e.id); render(); } });
    return h('div', { class: 'card' + (running ? '' : ' done'), style: { padding: '10px 12px' } },
      h('div', { class: 'row', style: { gap: '10px', alignItems: 'flex-start' } },
        a ? avatar(a.species, 44) : null,
        h('div', { class: 'grow' },
          h('div', { class: 'row wrap', style: { gap: '5px' } },
            h('div', { class: 'bold ellipsis' }, name),
            chip(destName(e), running ? 'orange' : 'green', running ? 'world' : 'check'),
            chip(DUR_LABEL[e.dur] ?? e.dur + ' 分钟', 'blue', 'clock'),
          ),
          running ? h('div', { style: { marginTop: '6px' } }, bar(pr, 'orange', true)) : null,
          h('div', { class: 'small muted', style: { marginTop: '4px' } },
            running ? '正赶往' + destName(e) + ' · 还有 ' + fmtClock(remain) : destName(e) + ' · 已平安归来，奖励已放进仓库'),
        ),
        side,
      ),
    );
  }

  // ---------------------------------------------------------------- 订阅与计时
  const refresh = () => { if (frame.el.isConnected) render(); };
  const offs = [bus.on(EV.animals, refresh), bus.on(EV.island, refresh)];
  const timer = setInterval(() => {
    if (tab === 'expedition' && frame.el.isConnected && activeExpeditions().length) renderExpedition();
  }, 1000);

  render();
  return {
    el: frame.el,
    refresh,
    destroy() {
      clearInterval(timer);
      for (const off of offs) off();
    },
  };
}
