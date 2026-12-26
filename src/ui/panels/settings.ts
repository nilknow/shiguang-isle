// 设置面板：测试模式、声音、画面与提醒、数据备份与恢复、关于
import { h, mount, fmtInt } from '../dom';
import { icon } from '../icons';
import { btn, chip, empty, panelFrame, sline, switchEl, seg, pick, confirm } from '../kit';
import {
  S, markDirty, refillTestWallet, exportSave, importSave, resetSave, listBackups, restoreBackup, storageOk,
} from '../../core/store';
import type { BackupInfo } from '../../core/store';
import type { Settings } from '../../core/save';
import { bus, EV } from '../../core/events';
import { setVolume } from '../sound';
import type { AppCtx, Panel } from './index';

type ToastKind = 'info' | 'good' | 'warn' | 'error' | 'ach';
const toast = (text: string, kind: ToastKind = 'good', ico = 'check') => bus.emit(EV.toast, { text, icon: ico, kind });

const TIME_OPTS: Array<{ id: Settings['timeMode']; label: string; icon: string }> = [
  { id: 'auto', label: '跟随现实时间', icon: 'clock' },
  { id: 'day', label: '白天', icon: 'sun' },
  { id: 'dusk', label: '黄昏', icon: 'dusk' },
  { id: 'night', label: '夜晚', icon: 'moon' },
];
const REMIND_OPTS: Array<{ id: number; label: string }> = [
  { id: 0, label: '关闭' },
  { id: 15, label: '15 分钟' },
  { id: 20, label: '20 分钟' },
  { id: 30, label: '30 分钟' },
  { id: 45, label: '45 分钟' },
];

const pad2 = (n: number) => String(n).padStart(2, '0');
function fileDate(): string {
  const d = new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function fmtBytes(n: number): string {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(2) + ' MB';
}
function fmtTime(ts: number): string {
  if (!ts) return '时间未知';
  const d = new Date(ts);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

export function settingsPanel(ctx: AppCtx): Panel {
  let alive = true;
  const frame = panelFrame('设置', 'settings', () => ctx.openPanel(null), {
    foot: h('div', { class: 'row', style: { flex: '1', justifyContent: 'center', gap: '5px', color: 'var(--ink2)' } },
      icon('shield', 14), h('span', { class: 'small' }, '修改后会自动保存到本机浏览器')),
  });

  // 隐藏的文件选择框：常驻面板根节点，重绘时不会被替换
  const fileInput = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' }, 'aria-hidden': 'true' });
  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    file.text().then((text) => {
      if (!alive) return;
      if (importSave(text)) { bus.emit(EV.settings); toast('存档已导入，界面已按新存档刷新', 'good', 'check'); }
      else toast('导入失败：不是有效的拾光屿存档文件', 'error', 'info');
    }).catch(() => {
      toast('读取文件失败，请重试', 'error', 'info');
    }).finally(() => { fileInput.value = ''; });
  });
  frame.el.append(fileInput);

  /** 写入设置：标记存档已变化，并通知外壳（昼夜 / 音乐）刷新 */
  function commit(playClick = true) {
    markDirty();
    bus.emit(EV.settings);
    if (playClick) bus.emit(EV.sound, 'click');
  }

  function volumeControl(): HTMLElement {
    const pct = Math.round(S.settings.volume * 100);
    const val = h('span', { class: 'bold', style: { width: '32px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' } }, String(pct));
    const apply = (v: number) => {
      S.settings.volume = Math.max(0, Math.min(1, v / 100));
      setVolume(S.settings.volume);
      val.textContent = String(v);
    };
    const range = h('input', {
      type: 'range', min: 0, max: 100, step: 1, value: pct, 'aria-label': '音量',
      style: { width: '132px', margin: '0' },
      // 拖动过程中只更新音量本身，不触发重绘，避免滑块被重建打断
      oninput: (e: Event) => apply(Number((e.target as HTMLInputElement).value) || 0),
      onchange: (e: Event) => { apply(Number((e.target as HTMLInputElement).value) || 0); commit(); },
    });
    return h('div', { class: 'row', style: { gap: '8px', flex: 'none' } }, range, val);
  }

  function exportFile() {
    try {
      const json = exportSave();
      const name = 'shiguang-' + fileDate() + '.json';
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: name, style: { display: 'none' } });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      toast('存档已导出为 ' + name, 'good', 'download');
    } catch (e) {
      console.warn('[settings] 导出失败', e);
      toast('导出失败，请检查浏览器下载权限后重试', 'error', 'info');
    }
  }

  function backupRow(b: BackupInfo): HTMLElement {
    const dm = b.label.match(/\d{4}-\d{2}-\d{2}/);
    const name = b.label.replace(/\s*\d{4}-\d{2}-\d{2}\s*$/, '').trim() || '自动备份';
    const date = dm ? dm[0] : fmtTime(b.ts);
    return h('div', { class: 'row', style: { gap: '8px', padding: '8px 10px', borderRadius: '12px', background: 'var(--cream2)' } },
      h('div', { class: 'center', style: { width: '32px', height: '32px', borderRadius: '10px', background: '#fff', color: 'var(--ink2)', flex: 'none' } }, icon('history', 18)),
      h('div', { class: 'grow' },
        h('div', { class: 'bold ellipsis', style: { fontSize: '13px' } }, name),
        h('div', { class: 'small muted' }, date + ' · ' + fmtBytes(b.bytes)),
      ),
      btn({ label: '恢复', icon: 'rotate', size: 'sm', onClick: async () => {
        const ok = await confirm({
          title: '恢复这份备份？', icon: 'rotate', ok: '恢复',
          text: '「' + name + ' · ' + date + '」会覆盖当前存档，当前进度将被替换（恢复前可以先导出当前存档）。',
        });
        if (!ok) return;
        if (restoreBackup(b.key)) { bus.emit(EV.settings); toast('已恢复 ' + name + '（' + date + '）', 'good', 'check'); }
        else toast('恢复失败：这份备份已损坏或不存在', 'error', 'info');
      } }),
    );
  }

  async function resetConfirm() {
    const ok = await confirm({
      title: '重置存档？', icon: 'trash', ok: '重置存档', danger: true,
      text: '全部习惯、打卡记录、专注记录与岛屿布置都会被清空，回到初始存档。此操作无法撤销，建议先导出备份。',
    });
    if (!ok) return;
    resetSave();
    bus.emit(EV.settings);
    toast('存档已重置', 'warn', 'refresh');
  }

  const aboutRow = (title: string, value: string, chipColor?: string) => h('div', { class: 'sline', style: { padding: '7px 0' } },
    h('div', { class: 't', style: { fontSize: '13px' } }, title),
    chipColor ? chip(value, chipColor) : h('span', { class: 'small muted', style: { textAlign: 'right' } }, value),
  );

  function render() {
    if (!alive) return;
    const st = S.settings;
    const test = S.testMode;
    const saveBytes = JSON.stringify(S).length;
    const backups = listBackups();

    mount(frame.body,
      // ---------------------------------------------------------------- 测试模式
      h('div', { class: 'sect' }, icon('flask', 16), '测试模式'),
      h('div', { class: 'card' + (test ? ' done' : ''), style: { padding: '12px 14px' } },
        h('div', { class: 'row', style: { gap: '10px' } },
          h('div', { class: 'center', style: { width: '40px', height: '40px', borderRadius: '13px', flex: 'none', background: test ? 'var(--orange-l)' : 'var(--cream2)', color: test ? 'var(--orange-d)' : 'var(--ink2)' } }, icon('flask', 22)),
          h('div', { class: 'grow' },
            h('div', { class: 'row wrap', style: { gap: '6px' } },
              h('span', { class: 'bold' }, '测试模式'),
              chip(test ? '当前：已开启' : '当前：未开启', test ? 'orange' : '', 'flask'),
            ),
            h('div', { class: 'small muted', style: { marginTop: '3px' } }, test ? '已补满 9999，解锁限制已解除' : '资源从初始值开始，按正常进度游玩'),
          ),
          switchEl(test, () => { void ctx.toggleTestMode().then(() => { render(); }); }),
        ),
        h('div', { class: 'small muted', style: { marginTop: '8px', lineHeight: '1.7' } },
          '开启后各类资源补满到 9999，并解除等级、岛屿、物品的解锁限制；切回正常模式时，资源会恢复到进入测试模式之前的数量。',
        ),
        test ? h('div', { class: 'row wrap', style: { marginTop: '10px', gap: '8px' } },
          btn({ label: '补满资源', icon: 'refresh', size: 'sm', kind: 'primary', onClick: () => {
            refillTestWallet();
            toast('全部资源已补满到 9,999', 'good', 'coin');
          } }),
          h('span', { class: 'small muted' }, '资源花光了可以随时再补满'),
        ) : null,
      ),

      // ---------------------------------------------------------------- 声音
      h('div', { class: 'sect' }, icon('volume', 16), '声音'),
      h('div', { class: 'card', style: { padding: '4px 14px' } },
        sline('音效', '打卡、购买、放置等操作的提示音', switchEl(st.sound, (on) => {
          S.settings.sound = on;
          commit(on);
        })),
        sline('背景音乐', '轻柔的八音盒旋律，首次点击页面后开始播放', switchEl(st.music, (on) => {
          S.settings.music = on;
          commit();
        })),
        sline('音量', '总音量（0 ~ 100）', volumeControl()),
      ),

      // ---------------------------------------------------------------- 画面与提醒
      h('div', { class: 'sect' }, icon('sun', 16), '画面与提醒'),
      h('div', { class: 'card', style: { padding: '4px 14px' } },
        h('div', { class: 'sline', style: { flexDirection: 'column', alignItems: 'stretch', gap: '8px' } },
          h('div', null,
            h('div', { class: 't' }, '昼夜模式'),
            h('div', { class: 'd', style: { marginTop: '2px' } }, '跟随现实时间自动变化，也可以固定为白天、黄昏或夜晚'),
          ),
          seg<Settings['timeMode']>(TIME_OPTS, st.timeMode, (v) => {
            S.settings.timeMode = v;
            commit();
            const label = TIME_OPTS.find((o) => o.id === v)?.label ?? v;
            toast('昼夜：' + label, 'good', v === 'night' ? 'moon' : v === 'dusk' ? 'dusk' : 'sun');
          }),
        ),
        sline('动态效果', '界面与场景里的过渡动画', switchEl(st.motion, (on) => {
          S.settings.motion = on;
          commit();
        })),
        sline('桌面通知', '专注结束时用系统通知提醒（首次会请求授权）', switchEl(st.reminder, (on) => {
          S.settings.reminder = on;
          commit();
        })),
        h('div', { class: 'sline', style: { flexDirection: 'column', alignItems: 'stretch', gap: '8px' } },
          h('div', null,
            h('div', { class: 't' }, '游戏时间提醒'),
            h('div', { class: 'd', style: { marginTop: '2px' } }, '在建造 / 装扮模式停留超过该时长时，提醒你回到现实'),
          ),
          pick<number>(REMIND_OPTS, st.playReminderMin, (v) => {
            S.settings.playReminderMin = v;
            commit();
          }, true),
        ),
      ),

      // ---------------------------------------------------------------- 数据备份与恢复
      h('div', { class: 'sect' }, icon('shield', 16), '数据备份与恢复'),
      h('div', { class: 'card', style: { padding: '12px 14px' } },
        h('div', { class: 'row', style: { gap: '8px' } },
          h('div', { class: 'grow' }, btn({ label: '导出存档', icon: 'download', full: true, onClick: exportFile })),
          h('div', { class: 'grow' }, btn({ label: '导入存档', icon: 'upload', full: true, onClick: () => { fileInput.value = ''; fileInput.click(); } })),
        ),
        h('div', { class: 'small muted', style: { marginTop: '8px', lineHeight: '1.7' } },
          '导出会把当前存档保存为 JSON 文件（shiguang-日期.json）；导入会用文件内容覆盖当前存档，导入前建议先导出备份。',
        ),
        h('div', { class: 'row', style: { marginTop: '12px', gap: '6px', fontWeight: '700', color: 'var(--ink2)', fontSize: '13px' } },
          icon('history', 16), '自动备份' + (backups.length ? ' · ' + backups.length + ' 份' : ''),
        ),
        backups.length
          ? h('div', { class: 'list', style: { marginTop: '8px' } }, ...backups.map((b) => backupRow(b)))
          : h('div', { style: { marginTop: '6px', border: '1.5px dashed var(--line)', borderRadius: '16px' } },
              empty('history', '暂无自动备份', '自动保存时会滚动保留最近的备份；也可以先手动导出存档', btn({ label: '立即备份', icon: 'download', size: 'sm', onClick: exportFile })),
            ),
        h('div', { class: 'row', style: { marginTop: '12px', gap: '10px', alignItems: 'center', paddingTop: '12px', borderTop: '1.5px dashed var(--line)' } },
          h('div', { class: 'grow' },
            h('div', { class: 'bold', style: { fontSize: '13px', color: '#c9483b' } }, '重置存档'),
            h('div', { class: 'small muted', style: { marginTop: '2px' } }, '清空全部习惯、打卡与岛屿布置，回到初始状态，无法撤销'),
          ),
          btn({ label: '重置', icon: 'trash', size: 'sm', kind: 'danger', onClick: resetConfirm }),
        ),
      ),

      // ---------------------------------------------------------------- 关于
      h('div', { class: 'sect' }, icon('info', 16), '关于'),
      h('div', { class: 'card', style: { padding: '12px 14px' } },
        h('div', { class: 'row', style: { gap: '10px' } },
          h('div', { class: 'center', style: { width: '42px', height: '42px', borderRadius: '14px', background: 'var(--green-l)', color: 'var(--green-d)', flex: 'none' } }, icon('leaf', 24)),
          h('div', { class: 'grow' },
            h('div', { class: 'row wrap', style: { gap: '6px' } },
              h('span', { class: 'bold', style: { fontSize: '16px' } }, '拾光屿'),
              chip('v1.0', 'green', 'sparkle'),
            ),
            h('div', { class: 'small muted', style: { marginTop: '2px' } }, '把每一个小习惯，慢慢种成一座会发光的小岛。'),
          ),
        ),
        h('div', { style: { marginTop: '6px' } },
          aboutRow('存档版本', 'v' + S.v),
          aboutRow('存档大小', fmtInt(saveBytes) + ' 字符（约 ' + fmtBytes(saveBytes) + '）'),
          aboutRow('本地存储', storageOk ? '正常，改动会自动保存' : '不可用，进度无法保存', storageOk ? 'green' : 'red'),
        ),
        h('div', { class: 'small muted', style: { marginTop: '8px', lineHeight: '1.7' } },
          '所有数据只保存在本机浏览器的本地存储中，不会上传到服务器。清除浏览器数据或更换设备会丢失进度，重要进度请及时导出备份。',
        ),
      ),
    );
  }

  const off = [bus.on(EV.settings, render), bus.on(EV.testMode, render), bus.on(EV.save, render)];
  render();
  return {
    el: frame.el,
    refresh: render,
    destroy: () => { alive = false; off.forEach((f) => f()); fileInput.remove(); },
  };
}
