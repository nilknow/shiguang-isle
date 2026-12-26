// 建筑与岛屿面板：岛外 = 岛屿管理 + 四座功能建筑；进入房间后 = 该房间的专属操作区
import { h, mount, fmtMinutes, fmtClock } from '../dom';
import { icon } from '../icons';
import { btn, chip, bar, panelFrame, priceEl, ringBar, sect } from '../kit';
import { S, unlocked } from '../../core/store';
import { bus, EV } from '../../core/events';
import { dateKey } from '../../core/date';
import { levelOf } from '../../core/economy';
import { ISLANDS, ISLAND_ORDER, REGION_NAMES } from '../../world/islands';
import { expansionInfo, expandIsland, unlockIsland, setCurrentIsland, UPGRADE_COST, UPGRADE_LEVEL } from '../../world/state';
import { invCount } from '../../world/inventory';
import { getItem, itemThumb } from '../../items/catalog';
import type { IslandId } from '../../items/types';
import type { RoomId, SeedKind } from '../../rooms/types';
import * as greenhouse from '../../game/greenhouse';
import * as cafe from '../../game/cafe';
import * as observatory from '../../game/observatory';
import * as rooms from '../../game/rooms';
import { studyStage, focusProgress, focusElapsed } from '../../focus/focus';
import type { AppCtx, Panel } from './index';

const ROOM_NAMES: Record<RoomId, string> = { study: '书房', greenhouse: '花房', cafe: '咖啡馆', observatory: '观星室' };
const ROOM_ICONS: Record<RoomId, string> = { study: 'codex', greenhouse: 'leaf', cafe: 'cup', observatory: 'sparkle' };

function failToast(reason?: string) {
  bus.emit(EV.toast, { text: reason ?? '现在还不能这样做', kind: 'warn', icon: 'info' });
  bus.emit(EV.sound, 'error');
}

export function buildingsPanel(ctx: AppCtx): Panel {
  const frame = panelFrame('建筑与岛屿', 'buildings', () => ctx.openPanel(null));
  // 注意：App.openRoom 先 world.openRoom（发 EV.room）再更新 roomId()，所以用事件负载跟踪当前房间
  let viewRoom: RoomId | null = ctx.roomId();
  let studyLive: (() => void) | null = null;

  function render(resetScroll = false) {
    const body = frame.body;
    const top = body.scrollTop;
    studyLive = null;
    if (viewRoom) renderRoom(body, viewRoom);
    else renderIslandView(body);
    body.scrollTop = resetScroll ? 0 : top;
  }

  // ================================================================ 岛外：岛屿 + 建筑
  function renderIslandView(body: HTMLElement) {
    mount(body,
      sect('岛屿', chip('当前：' + ISLANDS[S.current].name, 'green', 'pin')),
      h('div', { class: 'list' }, ...ISLAND_ORDER.map((id) => islandCard(id))),
      sect('功能建筑', chip(ISLANDS[S.current].name + ' · 每岛各一座', '', 'buildings')),
      h('div', { class: 'list' }, ...rooms.BUILD_IDS.map((id) => buildingCard(id))),
      h('div', { class: 'small muted', style: { marginTop: '10px', lineHeight: '1.7' } },
        '升级到 2 级需要岛屿等级 ' + UPGRADE_LEVEL[2] + '，3 级需要岛屿等级 ' + UPGRADE_LEVEL[3] + '。建造时会自动在' + ISLANDS[S.current].name + '找一块空地放下；没有空地会提示并保留资源。'),
    );
  }

  function islandCard(id: IslandId): HTMLElement {
    const d = ISLANDS[id], st = S.islands[id];
    const cur = S.current === id;
    const ex = expansionInfo(id);
    const placed = st.objects.length + st.ground.length;
    const card = h('div', { class: 'card' + (cur ? ' done' : '') },
      h('div', { class: 'row wrap', style: { gap: '6px' } },
        h('span', { class: 'bold', style: { fontSize: '15px' } }, d.name),
        cur ? chip('当前', 'green', 'pin') : st.unlocked ? chip('已解锁', 'blue', 'check') : chip('未解锁', '', 'lock'),
        h('span', { class: 'small muted' }, d.tagline),
      ),
      h('div', { class: 'small muted', style: { marginTop: '3px' } }, d.desc),
    );
    if (st.unlocked) {
      card.append(h('div', { class: 'row wrap', style: { gap: '6px', marginTop: '8px' } },
        chip('已开发 ' + (st.expansion + 1) + ' / ' + d.regions + ' 片区域', 'green', 'grid'),
        chip('放置 ' + placed + ' 件', '', 'build'),
        cur ? null : btn({ label: '切换到这座岛', icon: 'right', size: 'sm', onClick: () => {
          if (setCurrentIsland(id)) {
            bus.emit(EV.sound, 'open');
            bus.emit(EV.toast, { text: '来到了' + d.name, icon: 'world' });
          }
        } }),
      ));
      if (!ex.done) {
        const regionName = REGION_NAMES[ex.index] ?? '新区域';
        card.append(h('div', { class: 'card flat', style: { background: 'var(--cream2)', marginTop: '8px', padding: '8px 10px', boxShadow: 'none' } },
          h('div', { class: 'row wrap', style: { gap: '8px' } },
            h('div', { class: 'grow' },
              h('div', { class: 'small bold' }, '下次扩建：第 ' + ex.index + ' / ' + ex.total + ' 片区域 · ' + regionName + '（需岛屿等级 ' + ex.level + '）'),
              h('div', { style: { marginTop: '4px' } }, priceEl(ex.price, { check: true })),
            ),
            cur ? btn({ label: '扩建', icon: 'expand', size: 'sm', kind: 'warn', onClick: () => {
              const r = expandIsland();
              if (!r.ok) failToast(r.reason);
              else { bus.emit(EV.sound, 'buy'); bus.emit(EV.toast, { text: d.name + '扩建成功，新区域可以布置啦', icon: 'expand', kind: 'good' }); }
            } }) : null,
          ),
        ));
      } else {
        card.append(h('div', { class: 'small muted', style: { marginTop: '6px' } }, '已全部开发（' + d.regions + ' / ' + d.regions + ' 片区域）'));
      }
    } else {
      card.append(h('div', { class: 'row wrap', style: { gap: '8px', marginTop: '8px' } },
        h('div', { class: 'grow' },
          h('div', { class: 'small muted' }, '解锁条件：岛屿等级 ' + d.unlock.level),
          h('div', { style: { marginTop: '4px' } }, priceEl(d.unlock.price, { check: true })),
        ),
        btn({ label: '解锁', icon: 'lock', size: 'sm', kind: 'warn', onClick: () => {
          const r = unlockIsland(id);
          if (!r.ok) failToast(r.reason);
          else { bus.emit(EV.sound, 'buy'); bus.emit(EV.toast, { text: '解锁了新岛屿「' + d.name + '」', icon: 'world', kind: 'good' }); }
        } }),
      ));
    }
    return card;
  }

  function effectsOf(id: rooms.BuildingId, lv: number): { now: string; next: string } {
    const nextLv = lv + 1;
    const nextReq = nextLv <= 3 ? UPGRADE_LEVEL[nextLv] : 0;
    if (id === 'greenhouse') {
      if (lv <= 0) return { now: '3 个花盆：花种 6 / 树苗 12 / 稀有 20 点生长值成熟。打卡 +1、每专注 10 分钟 +1、每盆每天浇水 +1。', next: 'Lv.2：收获数量 +1；Lv.3：稀有种子收获双倍。' };
      if (lv === 1) return {
        now: '花种 → 随机花卉 ×2 + 果蔬 2；树苗 → 随机树木 ×1 + 木材 4；稀有种子 → 稀有/装饰 ×1 + 星光 1。',
        next: 'Lv.2：收获数量 +1（花种 ×3 + 果蔬 3、树苗 ×2 + 木材 6、稀有种子 +1 星光），需岛屿等级 ' + nextReq + '。',
      };
      if (lv === 2) return {
        now: '产量 +1：花种 → 随机花卉 ×3 + 果蔬 3；树苗 → 随机树木 ×2 + 木材 6；稀有种子 → 稀有/装饰 ×1 + 星光 2。',
        next: 'Lv.3：稀有种子收获双倍（稀有/装饰 ×2 + 星光 2），需岛屿等级 ' + nextReq + '。',
      };
      return { now: '产量 +1，稀有种子收获双倍（稀有/装饰 ×2 + 星光 2）。', next: '已达最高等级。' };
    }
    if (id === 'cafe') {
      const lvNow = Math.max(1, lv);
      const mult = cafe.levelTipMult(lvNow);
      const guests = cafe.maxGuests(lvNow);
      const now = '每日可煮 ' + cafe.MAX_BREW_PER_DAY + ' 次咖啡（每次 1 果蔬）；招待 ' + guests + ' 位客人，小费 ×' + mult + '（每位 ' + cafe.BASE_TIP + ' × (1 + 亲密度 × 0.2)）。当前称号：' + cafe.titleInfo().name + '。';
      if (lv <= 0) return { now: '消耗 1 果蔬煮咖啡，服务来访的动物客人，小费每天可领取一次到钱包。', next: 'Lv.2：客人 3 位、小费 ×1.25；Lv.3：客人 4 位、小费 ×1.5。' };
      if (lv === 1) return { now, next: 'Lv.2：招待 3 位客人、小费 ×1.25，需岛屿等级 ' + nextReq + '。' };
      if (lv === 2) return { now, next: 'Lv.3：招待 4 位客人、小费 ×1.5，需岛屿等级 ' + nextReq + '。' };
      return { now, next: '已达最高等级。' };
    }
    if (id === 'observatory') {
      const lit = observatory.litStars(), total = observatory.totalStars();
      const now = '每晚观星 1 次：星光 +' + observatory.stargazeReward(lit) + '（1 + floor(已点亮星数 / ' + observatory.STARS_PER_BONUS + ')，当前 ' + lit + ' / ' + total + ' 颗星、' + observatory.doneCount() + ' / ' + observatory.constellations().length + ' 个星座）。';
      if (lv <= 0) return { now: '穹顶上有 8 个星座，随打卡、专注、收藏与布置逐颗点亮；全部点亮还有额外奖励。', next: 'Lv.2 / Lv.3：穹顶、望远镜与陈设更丰富。' };
      if (lv === 1) return { now, next: 'Lv.2：穹顶与望远镜陈设更丰富，需岛屿等级 ' + nextReq + '。' };
      if (lv === 2) return { now, next: 'Lv.3：穹顶与望远镜陈设更丰富，需岛屿等级 ' + nextReq + '。' };
      return { now, next: '已达最高等级。' };
    }
    const st = studyStage();
    const now = '专注时桌上的幼苗实时生长；累计专注 ' + fmtMinutes(S.study.minutes) + '，盆栽第 ' + st.stage + ' / 10 阶段，书架藏书随专注次数（' + S.study.sessions + ' 次）增加。';
    if (lv <= 0) return { now: '专注时桌上的幼苗随进度生长；累计专注解锁盆栽阶段与书架藏书。', next: 'Lv.2 / Lv.3：书房陈设更丰富。' };
    if (lv < 3) return { now, next: 'Lv.' + nextLv + '：书房陈设更丰富，需岛屿等级 ' + nextReq + '。' };
    return { now, next: '已达最高等级。' };
  }

  function buildingCard(id: rooms.BuildingId): HTMLElement {
    const def = getItem(id);
    if (!def) return h('div');
    const lv = rooms.buildingLevel(id);
    const built = lv > 0;
    const fx = effectsOf(id, lv);
    const imgBox = h('div', { class: 'center', style: { width: '84px', height: '84px', borderRadius: '16px', background: 'var(--cream2)', border: '2px solid var(--line)', flex: 'none', overflow: 'hidden' } });
    const img = itemThumb(id);
    if (img) {
      const im = h('img', { src: img, alt: def.name, draggable: false, style: { width: '78px', height: '78px', objectFit: 'contain' } });
      imgBox.append(im);
    } else imgBox.append(icon('buildings', 36));

    const body = h('div', { class: 'grow' },
      h('div', { class: 'row wrap', style: { gap: '6px' } },
        h('span', { class: 'bold', style: { fontSize: '15px' } }, def.name),
        built ? chip('Lv.' + lv, 'green', 'upgrade') : chip('未建造', '', 'lock'),
        built && lv >= 3 ? chip('已满级', 'gold', 'star') : null,
      ),
      h('div', { class: 'small muted', style: { marginTop: '2px' } }, def.desc),
      h('div', { class: 'small', style: { marginTop: '6px', lineHeight: '1.65' } }, h('span', { class: 'bold' }, built ? '当前效果：' : '玩法：'), fx.now),
      h('div', { class: 'small muted', style: { marginTop: '3px', lineHeight: '1.65' } }, h('span', { class: 'bold' }, '下一级：'), fx.next),
    );

    const foot = h('div', { class: 'row wrap', style: { gap: '6px', marginTop: '8px', alignItems: 'center' } });
    if (!built) {
      const needLv = def.level ?? 1;
      const lvOk = unlocked() || levelOf(S.xp) >= needLv;
      foot.append(
        h('div', { class: 'col', style: { gap: '3px' } },
          h('div', { class: 'row wrap', style: { gap: '4px' } },
            chip('需岛屿等级 ' + needLv, lvOk ? '' : 'red', lvOk ? undefined : 'lock'),
            rooms.otherIslandHas(id) ? chip('其他岛屿已建', '', 'world') : null,
          ),
          priceEl(rooms.BUILD_COST[id], { check: true }),
        ),
        h('span', { class: 'grow' }),
        btn({ label: '建造', icon: 'plus', kind: 'primary', size: 'sm', onClick: () => {
          const r = rooms.buildBuilding(id);
          if (!r.ok) failToast(r.reason);
        } }),
      );
    } else {
      const actions: HTMLElement[] = [];
      if (lv < 3) {
        const nextLv = lv + 1;
        const needLv = UPGRADE_LEVEL[nextLv];
        const lvOk = unlocked() || levelOf(S.xp) >= needLv;
        foot.append(
          h('div', { class: 'col', style: { gap: '3px' } },
            h('div', { class: 'row wrap', style: { gap: '4px' } }, chip('升级需岛屿等级 ' + needLv, lvOk ? '' : 'red', lvOk ? undefined : 'lock')),
            priceEl(UPGRADE_COST[nextLv], { check: true }),
          ),
        );
        actions.push(btn({ label: '升级', icon: 'upgrade', kind: 'warn', size: 'sm', onClick: () => {
          const r = rooms.upgradeBuildingAt(id);
          if (!r.ok) failToast(r.reason);
        } }));
      }
      actions.push(btn({ label: '进入', icon: 'enter', kind: 'primary', size: 'sm', onClick: () => ctx.openRoom(id as RoomId) }));
      foot.append(h('div', { class: 'row', style: { gap: '6px', marginLeft: 'auto' } }, ...actions));
    }

    return h('div', { class: 'card' + (built ? ' done' : ''), style: { padding: '12px' } },
      h('div', { class: 'row', style: { gap: '10px', alignItems: 'flex-start' } }, imgBox, body),
      foot,
    );
  }

  // ================================================================ 房内：通用头部
  function roomHeader(rid: RoomId, sub: string): HTMLElement {
    const lv = rooms.buildingLevel(rid) || 1;
    return h('div', { class: 'row', style: { gap: '8px', margin: '2px 0 6px', alignItems: 'center' } },
      h('div', { class: 'center', style: { width: '44px', height: '44px', borderRadius: '14px', background: 'var(--green-l)', color: 'var(--green-d)', flex: 'none' } }, icon(ROOM_ICONS[rid], 24)),
      h('div', { class: 'grow' },
        h('div', { class: 'row wrap', style: { gap: '6px' } },
          h('span', { class: 'bold', style: { fontSize: '16px' } }, ROOM_NAMES[rid]),
          chip('Lv.' + lv, 'green', 'upgrade'),
        ),
        h('div', { class: 'small muted', style: { marginTop: '2px' } }, sub),
      ),
      btn({ label: '返回岛屿', icon: 'left', size: 'sm', onClick: () => ctx.closeRoom() }),
    );
  }

  function renderRoom(body: HTMLElement, rid: RoomId) {
    if (rid === 'study') renderStudy(body);
    else if (rid === 'greenhouse') renderGreenhouse(body);
    else if (rid === 'cafe') renderCafe(body);
    else renderObservatory(body);
  }

  // ================================================================ 书房
  function studyLiveNodes(): Node[] {
    const run = S.focusRun;
    if (!run) {
      return [h('div', { class: 'card flat', style: { background: 'var(--cream2)' } },
        h('div', { class: 'row', style: { gap: '8px' } },
          h('div', { class: 'center', style: { width: '36px', height: '36px', borderRadius: '12px', background: 'var(--cream)', flex: 'none' } }, icon('moon', 20)),
          h('div', { class: 'grow' },
            h('div', { class: 'bold' }, '现在没有在专注'),
            h('div', { class: 'small muted' }, '开始一次专注，桌上的幼苗就会发芽；每次专注完成还会给花房 +1 生长值 / 每 10 分钟'),
          ),
        ),
      )];
    }
    const paused = !!run.paused;
    const inBreak = run.phase === 'break';
    const label = inBreak ? '休息中' : paused ? '已暂停' : '专注中';
    const p = Math.max(0, Math.min(1, focusProgress()));
    const el = Math.max(0, focusElapsed());
    const timeTxt = run.phaseDur > 0 ? (inBreak ? '休息还剩 ' : paused ? '本阶段暂停于 ' : '本阶段还剩 ') + fmtClock(Math.max(0, run.phaseDur - el)) : '已进行 ' + fmtClock(el);
    return [h('div', { class: 'card' + (!paused && !inBreak ? ' done' : '') },
      h('div', { class: 'row', style: { gap: '8px' } },
        h('div', { class: 'grow' },
          h('div', { class: 'bold' }, label + ' · 第 ' + run.round + ' / ' + run.rounds + ' 轮'),
          h('div', { class: 'small muted', style: { marginTop: '2px' } }, '幼苗成长 ' + Math.round(p * 100) + '% · ' + timeTxt),
        ),
        chip(label, paused ? 'orange' : inBreak ? 'blue' : 'green', paused ? 'pause' : inBreak ? 'cup' : 'play'),
      ),
      h('div', { style: { marginTop: '8px' } }, bar(p, paused ? 'orange' : inBreak ? 'blue' : 'green')),
    )];
  }

  function renderStudy(body: HTMLElement) {
    const live = h('div', { class: 'col', style: { gap: '8px' } });
    const updateLive = () => { mount(live, ...studyLiveNodes()); };
    updateLive();
    studyLive = updateLive;
    const st = studyStage();
    mount(body,
      roomHeader('study', '专注时桌上的幼苗会长大，累计专注让窗边盆栽升级、书架添书'),
      live,
      sect('专注盆栽'),
      h('div', { class: 'card' },
        h('div', { class: 'row', style: { gap: '10px' } },
          h('div', { class: 'grow' },
            h('div', { class: 'row wrap', style: { gap: '6px' } },
              h('span', { class: 'bold' }, '第 ' + st.stage + ' / 10 阶段'),
              st.max ? chip('已长成', 'gold', 'star') : chip('还需 ' + fmtMinutes(Math.max(0, Math.ceil(st.need - st.cur))), 'orange', 'clock'),
            ),
            h('div', { class: 'small muted', style: { marginTop: '4px' } }, st.max ? '盆栽已经长成，继续专注会继续积累书架藏书' : '本阶段进度 ' + fmtMinutes(st.cur) + ' / ' + fmtMinutes(st.need) + '（累计专注 ' + fmtMinutes(S.study.minutes) + '）'),
            h('div', { style: { marginTop: '8px' } }, bar(st.progress, st.max ? 'green' : 'orange')),
          ),
          ringBar(st.progress, 56, 7, st.max ? '#6dbb55' : '#f2a23c', Math.round(st.progress * 100) + '%'),
        ),
      ),
      sect('书架'),
      h('div', { class: 'card' },
        h('div', { class: 'row wrap', style: { gap: '6px' } },
          chip('累计专注 ' + fmtMinutes(S.study.minutes), 'blue', 'clock'),
          chip('完成专注 ' + S.study.sessions + ' 次', 'gold', 'focus'),
          chip('藏书随专注次数增加', '', 'codex'),
        ),
        h('div', { class: 'small muted', style: { marginTop: '6px' } }, '每完成一次专注，书架上的书就会多一点；盆栽共 10 个阶段，从幼苗一路长成小树。'),
      ),
      h('div', { class: 'row', style: { marginTop: '12px', gap: '8px' } },
        btn({ label: '去专注', icon: 'focus', kind: 'primary', full: true, onClick: () => ctx.openPanel('focus') }),
      ),
    );
  }

  // ================================================================ 花房
  function potCard(info: greenhouse.PotInfo): HTMLElement {
    const heads = h('div', { class: 'row wrap', style: { gap: '6px' } },
      h('span', { class: 'bold' }, '花盆 ' + (info.index + 1)),
      info.kind ? chip(info.seedName, 'green', 'seed') : chip('空花盆', '', 'seed'),
      info.ready ? chip('已成熟，可收获', 'gold', 'sparkle') : null,
      info.kind && !info.ready && info.wateredToday ? chip('今日已浇水', 'blue', 'drop') : null,
    );
    if (!info.kind) {
      const anySeed = greenhouse.SEED_LIST.some((k) => invCount(greenhouse.SEEDS[k].item) > 0);
      const seedBtns = greenhouse.SEED_LIST.map((k) => {
        const def = greenhouse.SEEDS[k];
        const n = invCount(def.item);
        return btn({ label: '种' + def.name + '（库存 ' + n + '）', icon: 'seed', size: 'sm', disabled: n <= 0, title: n > 0 ? '种下' + def.name + '：需要 ' + def.need + ' 点生长值' : '仓库里没有' + def.name + '，先到下方购买', onClick: () => {
          const r = greenhouse.plantSeed(info.index, k);
          if (!r.ok) failToast(r.reason);
        } });
      });
      return h('div', { class: 'card', style: { padding: '10px 12px' } },
        heads,
        h('div', { class: 'small muted', style: { margin: '6px 0' } }, anySeed ? '选择一颗种子种下：' : '仓库里还没有种子：可以在下方购买，或完成连续打卡里程碑获得。'),
        anySeed ? h('div', { class: 'row wrap', style: { gap: '6px' } }, ...seedBtns) : null,
      );
    }
    const kind = info.kind;
    const def = greenhouse.SEEDS[kind];
    const actions: HTMLElement[] = [];
    if (info.ready) {
      actions.push(btn({ label: '收获', icon: 'gift', size: 'sm', kind: 'primary', onClick: () => {
        const r = greenhouse.harvestPot(info.index);
        if (!r.ok) failToast(r.reason);
      } }));
    } else {
      actions.push(btn({
        label: info.wateredToday ? '已浇水' : '浇水', icon: 'drop', size: 'sm', kind: info.wateredToday ? 'soft' : 'primary',
        disabled: info.wateredToday, title: info.wateredToday ? '每盆每天只能浇一次水，明天再来' : '浇水：生长值 +1（每天一次）',
        onClick: () => {
          const r = greenhouse.waterPot(info.index);
          if (!r.ok) failToast(r.reason);
        },
      }));
    }
    return h('div', { class: 'card' + (info.ready ? ' done' : ''), style: { padding: '10px 12px' } },
      heads,
      h('div', { class: 'small muted', style: { marginTop: '4px' } }, '收获：' + greenhouse.yieldText(kind) + ' · 生长值 ' + info.grow + ' / ' + info.need),
      h('div', { style: { marginTop: '6px' } }, bar(info.frac, info.ready ? 'green' : 'orange')),
      h('div', { class: 'row wrap', style: { gap: '6px', marginTop: '8px', alignItems: 'center' } },
        h('span', { class: 'small muted grow' }, info.ready ? '成熟啦，点击收获' : '还有 ' + (info.need - info.grow) + ' 点生长值成熟'),
        ...actions,
      ),
    );
  }

  function seedBuyCard(kind: SeedKind): HTMLElement {
    const def = greenhouse.SEEDS[kind];
    const have = invCount(def.item);
    return h('div', { class: 'card', style: { padding: '10px 12px' } },
      h('div', { class: 'row', style: { gap: '8px' } },
        h('div', { class: 'grow' },
          h('div', { class: 'row wrap', style: { gap: '6px' } },
            h('span', { class: 'bold' }, def.name),
            chip('需 ' + def.need + ' 生长值', '', 'leaf'),
            chip('库存 ×' + have, have > 0 ? 'green' : '', 'seed'),
          ),
          h('div', { class: 'small muted', style: { marginTop: '3px' } }, def.summary),
          h('div', { style: { marginTop: '5px' } }, priceEl(def.price, { check: true })),
        ),
        btn({ label: '购买', icon: 'cart', size: 'sm', kind: 'warn', onClick: () => {
          const r = greenhouse.buySeed(kind);
          if (!r.ok) failToast(r.reason);
        } }),
      ),
    );
  }

  function renderGreenhouse(body: HTMLElement) {
    const lv = S.greenhouse.level || 1;
    const infos = greenhouse.potsInfo();
    const crit = greenhouse.critterCount();
    mount(body,
      roomHeader('greenhouse', '生长值：每次打卡 +1 · 每专注 10 分钟 +1 · 每盆每天浇水 +1'),
      h('div', { class: 'row wrap', style: { gap: '6px', margin: '2px 0' } },
        chip('3 个花盆', 'green', 'seed'),
        chip('Lv.' + lv + ' · ' + (lv >= 3 ? '稀有种子双倍' : lv === 2 ? '产量 +1' : '基础产量'), 'gold', 'upgrade'),
        chip('蝴蝶 ' + crit + ' 只', 'purple', 'sparkle'),
      ),
      sect('花盆'),
      h('div', { class: 'list' }, ...infos.map((info) => potCard(info))),
      sect('购买种子'),
      h('div', { class: 'list' }, ...greenhouse.SEED_LIST.map((k) => seedBuyCard(k))),
      h('div', { class: 'small muted', style: { marginTop: '10px', lineHeight: '1.7' } },
        '生长值每日上限：打卡 +' + greenhouse.DAILY_GROW_CAP.checkin + '、专注 +' + greenhouse.DAILY_GROW_CAP.focus + '（超出后不再增加）。稀有种子有概率长出稀有花卉「兰花 / 彩虹花」、稀有收藏或庭院装饰。'),
    );
  }

  // ================================================================ 咖啡馆
  function renderCafe(body: HTMLElement) {
    const guests = cafe.todayGuests();
    const lv = S.cafe.level || 1;
    const ti = cafe.titleInfo();
    const brewed = cafe.brewsToday();
    const left = Math.max(0, cafe.MAX_BREW_PER_DAY - brewed);
    const brewing = cafe.isBrewing();
    const res = cafe.previewBrew(guests);
    const tip = Math.round(S.cafe.tip);
    const claimed = cafe.claimedToday();
    const barista = cafe.counterAnimal(guests);
    const canBrew = !brewing && left > 0 && guests.length > 0 && S.wallet.food >= 1;

    mount(body,
      roomHeader('cafe', '称号：' + ti.name + (ti.next ? '（再服务 ' + ti.remain + ' 位晋升「' + ti.next.name + '」）' : '（已达最高称号）')),
      h('div', { class: 'row wrap', style: { gap: '6px', margin: '2px 0' } },
        chip('累计服务 ' + S.cafe.served + ' 位', 'green', 'cup'),
        chip('Lv.' + lv + ' · 小费 ×' + cafe.levelTipMult(lv), 'gold', 'upgrade'),
        chip('每日客人上限 ' + cafe.maxGuests(lv) + ' 位', '', 'hand'),
        barista ? chip('咖啡师：' + barista.name, 'blue', 'animals') : null,
      ),
      sect('今日客人'),
      guests.length
        ? h('div', { class: 'list' }, ...guests.map((g) => h('div', { class: 'card', style: { padding: '8px 12px' } },
            h('div', { class: 'row', style: { gap: '8px' } },
              h('div', { class: 'grow' },
                h('div', { class: 'bold' }, g.name, h('span', { class: 'small muted', style: { marginLeft: '6px', fontWeight: '400' } }, g.speciesName)),
                h('div', { class: 'small muted' }, '亲密度 ' + g.hearts.toFixed(1) + ' 颗心 · 每位小费 ' + cafe.tipPerGuest(g.hearts) + ' 金币'),
              ),
              chip(g.hearts.toFixed(1) + ' 颗心', 'pink', 'heart'),
            ),
          )))
        : h('div', { class: 'card flat', style: { background: 'var(--cream2)' } },
            h('div', { class: 'row', style: { gap: '8px', alignItems: 'flex-start' } },
              h('div', { class: 'center', style: { width: '36px', height: '36px', borderRadius: '12px', background: 'var(--cream)', flex: 'none' } }, icon('animals', 20)),
              h('div', { class: 'grow' },
                h('div', { class: 'bold' }, '今天还没有动物客人来访'),
                h('div', { class: 'small muted', style: { marginTop: '2px' } }, '在' + ISLANDS[S.current].name + '结识小动物后，亲密度越高它们越常来坐坐；伙伴会到吧台后当咖啡师。'),
              ),
            ),
          ),
      sect('煮咖啡'),
      h('div', { class: 'card' },
        h('div', { class: 'row wrap', style: { gap: '8px' } },
          h('div', { class: 'grow' },
            h('div', { class: 'bold' }, '今日已煮 ' + brewed + ' / ' + cafe.MAX_BREW_PER_DAY + ' 次'),
            h('div', { class: 'small muted', style: { marginTop: '3px' } }, guests.length
              ? '本次可服务 ' + res.guests + ' 位客人，预计小费 +' + res.tip + ' 金币（先存进小费罐）'
              : '需要有动物客人来访才能煮咖啡'),
          ),
          h('div', { class: 'col', style: { gap: '2px', alignItems: 'flex-end' } },
            h('span', { class: 'small muted' }, '每次消耗'),
            priceEl({ food: 1 }, { check: true }),
          ),
        ),
        h('div', { class: 'row', style: { gap: '8px', marginTop: '8px' } },
          btn({ label: brewing ? '正在煮咖啡…' : left <= 0 ? '今日次数已用完' : '煮咖啡', icon: 'cup', kind: 'primary', full: true, disabled: !canBrew, onClick: () => {
            const r = cafe.brewCoffee();
            if (!r.ok) failToast(r.reason);
            else bus.emit(EV.sound, 'open');
          } }),
        ),
        brewing
          ? h('div', { class: 'small muted', style: { marginTop: '6px', textAlign: 'center' } }, '咖啡机正在咕嘟咕嘟…（约 3 秒，完成后自动端给客人）')
          : left <= 0
            ? h('div', { class: 'small muted', style: { marginTop: '6px', textAlign: 'center' } }, '今天的咖啡已经煮完啦，明天再来')
            : guests.length === 0
              ? h('div', { class: 'small muted', style: { marginTop: '6px', textAlign: 'center' } }, '等待动物客人来访中…')
              : null,
      ),
      sect('小费罐'),
      h('div', { class: 'card' + (tip > 0 && !claimed ? ' done' : '') },
        h('div', { class: 'row', style: { gap: '8px' } },
          h('div', { class: 'center', style: { width: '44px', height: '44px', borderRadius: '14px', background: '#fff3cf', color: '#b7791f', flex: 'none' } }, icon('coin', 24)),
          h('div', { class: 'grow' },
            h('div', { class: 'bold' }, '小费罐：' + tip + ' 金币'),
            h('div', { class: 'small muted', style: { marginTop: '2px' } }, claimed ? '今天已经领过小费了，明天再来（新赚的小费会留到明天一起领）' : tip > 0 ? '每天可以领取一次到钱包' : '煮咖啡招待客人，小费会存进这里'),
          ),
          btn({ label: claimed ? '今日已领' : '领取小费', icon: 'coin', size: 'sm', kind: 'primary', disabled: claimed || tip <= 0, onClick: () => {
            const r = cafe.claimTip();
            if (!r.ok) failToast(r.reason);
          } }),
        ),
      ),
      h('div', { class: 'small muted', style: { marginTop: '10px', lineHeight: '1.7' } },
        '小费公式：每位 ' + cafe.BASE_TIP + ' × (1 + 亲密度 × ' + cafe.HEART_TIP_BONUS + ') × 等级倍率（1 / 1.25 / 1.5）；每累计服务 ' + cafe.TITLE_STEP + ' 位客人晋升一档称号。'),
    );
  }

  // ================================================================ 观星室
  function constellationRow(c: observatory.ConstellationInfo): HTMLElement {
    return h('div', { class: 'card' + (c.done ? ' done' : ''), style: { padding: '10px 12px' } },
      h('div', { class: 'row', style: { gap: '8px', alignItems: 'flex-start' } },
        h('div', { class: 'grow' },
          h('div', { class: 'row wrap', style: { gap: '6px' } },
            h('span', { class: 'bold' }, c.name),
            chip(c.lit + ' / ' + c.total + ' 颗星', c.done ? 'gold' : c.lit > 0 ? 'purple' : '', 'star'),
            c.done ? chip('已点亮', 'green', 'check') : c.lit > 0 ? chip('点亮中', 'orange', 'sparkle') : chip('未点亮', '', 'lock'),
          ),
          h('div', { class: 'small muted', style: { marginTop: '3px' } }, c.desc),
          h('div', { style: { marginTop: '6px' } }, bar(c.ratio, c.done ? 'green' : 'purple', true)),
        ),
        btn({ icon: 'eye', size: 'sm', title: '用望远镜看看' + c.name, onClick: () => { bus.emit(EV.sound, 'click'); observatory.lookAt(c.id); } }),
      ),
    );
  }

  function renderObservatory(body: HTMLElement) {
    // 先按最新指标刷新点亮数（report 只更新成就，点亮数需要 updateConstellations 写入）
    observatory.refresh();
    const list = observatory.constellations();
    const lit = observatory.litStars();
    const total = observatory.totalStars();
    const done = list.filter((c) => c.done).length;
    const watched = observatory.watchedToday();
    const reward = observatory.stargazeReward(lit);
    const today = observatory.todayLine();
    const tc = today?.constellation ?? null;
    mount(body,
      roomHeader('observatory', '已点亮 ' + done + ' / ' + list.length + ' 个星座 · ' + lit + ' / ' + total + ' 颗星'),
      h('div', { class: 'row wrap', style: { gap: '6px', margin: '2px 0' } },
        chip('已点亮星座 ' + done + ' / ' + list.length, 'purple', 'sparkle'),
        chip('星星 ' + lit + ' / ' + total, 'gold', 'star'),
        chip('今晚星光 +' + reward, 'blue', 'star'),
      ),
      sect('今晚观星'),
      h('div', { class: 'card' + (watched ? ' done' : '') },
        h('div', { class: 'row', style: { gap: '8px' } },
          h('div', { class: 'grow' },
            h('div', { class: 'bold' }, watched ? '今晚已经观过星了' : '今晚的星空很清澈'),
            h('div', { class: 'small muted', style: { marginTop: '3px' } }, watched ? '每天可以观星一次，明天再来；星座全部点亮还有额外奖励' : '观星可得星光 = 1 + floor(已点亮星数 / ' + observatory.STARS_PER_BONUS + ') = ' + reward + ' 颗，每天一次'),
          ),
          btn({ label: watched ? '明日再来' : '今晚观星', icon: 'sparkle', kind: 'primary', disabled: watched, onClick: () => {
            const r = observatory.stargaze();
            if (!r.ok) failToast(r.reason);
            else { const c = r.constellation; if (c) observatory.lookAt(c.id); }
          } }),
        ),
        watched && tc ? h('div', { class: 'card flat', style: { background: 'var(--cream2)', marginTop: '8px', padding: '8px 10px', boxShadow: 'none' } },
          h('div', { class: 'small', style: { color: '#7d5fd0', fontWeight: '700' } }, '「' + tc.name + '」' + '　星光 +' + (today?.star ?? reward)),
          h('div', { class: 'small', style: { marginTop: '2px' } }, tc.desc),
        ) : null,
      ),
      sect('星座图鉴', chip('全部点亮有额外奖励（已自动发放）', '', 'gift')),
      h('div', { class: 'list' }, ...list.map((c) => constellationRow(c))),
    );
  }

  // ================================================================ 事件
  const onRoomEvent = (p: unknown) => {
    const payload = p as { id?: RoomId } | null;
    const next: RoomId | null = payload && payload.id ? payload.id : null;
    if (next !== viewRoom) { viewRoom = next; render(true); }
    else render();
  };
  const refresh = () => render();
  const offs: Array<() => void> = [
    bus.on(EV.room, onRoomEvent),
    bus.on(EV.island, refresh),
    bus.on(EV.wallet, refresh),
    bus.on(EV.growth, refresh),
    bus.on(EV.habits, refresh),
    bus.on(EV.focus, refresh),
    bus.on(EV.inventory, refresh),
    bus.on(EV.save, refresh),
    bus.on(EV.animals, refresh),
    bus.on(EV.focusTick, () => studyLive?.()),
    bus.on('cafe:brew', refresh),
  ];
  render(true);
  return { el: frame.el, refresh, destroy: () => offs.forEach((f) => f()) };
}
