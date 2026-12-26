// 存档读写：localStorage 持久化 + 防抖自动保存 + 滚动备份 + 导入导出 + 测试模式
import { bus, EV } from './events';
import { dateKey } from './date';
import { newSave, withDefaults, SAVE_VERSION, RES_LIST, STARTER_WALLET, TEST_AMOUNT } from './save';
import type { Save } from './save';

const KEY = 'shiguang-isle-save-v1';
const BACKUP_KEYS = ['shiguang-isle-backup-1', 'shiguang-isle-backup-2', 'shiguang-isle-backup-3'];
const DAY_BACKUP = 'shiguang-isle-backup-day';

/** 全局存档对象（可变单例）。逻辑层直接读写它，改完调用 markDirty() */
export let S: Save = newSave(true);
export let storageOk = true;

let timer: ReturnType<typeof setTimeout> | null = null;
let lastBackup = 0;

function readRaw(key: string): string | null {
  try { return localStorage.getItem(key); } catch { storageOk = false; return null; }
}
function writeRaw(key: string, val: string): boolean {
  try { localStorage.setItem(key, val); return true; } catch (e) { storageOk = false; console.warn('[store] 写入失败', e); return false; }
}

export function saveNow() {
  if (timer) { clearTimeout(timer); timer = null; }
  S.lastSeen = dateKey();
  const json = JSON.stringify(S);
  const ok = writeRaw(KEY, json);
  if (!ok) bus.emit(EV.toast, { text: '本地存储写入失败，请检查浏览器存储空间或隐私模式设置', kind: 'error' });
  // 滚动备份：每小时最多一次，保留 3 份；每天保留 1 份
  const now = Date.now();
  if (ok && now - lastBackup > 3600_000) {
    lastBackup = now;
    const t = new Date(now);
    const slot = BACKUP_KEYS[t.getHours() % BACKUP_KEYS.length];
    writeRaw(slot, json);
    const day = dateKey(now);
    const prev = readRaw(DAY_BACKUP);
    if (!prev || (JSON.parse(prev) as { lastSeen?: string }).lastSeen !== day) writeRaw(DAY_BACKUP, json);
  }
}

/** 标记存档已变化：防抖写盘并通知界面 */
export function markDirty() {
  bus.emit(EV.save);
  if (timer) return;
  timer = setTimeout(() => { timer = null; saveNow(); }, 600);
}

export interface LoadInfo { fresh: boolean; recovered: boolean }
export function initStore(): LoadInfo {
  const raw = readRaw(KEY);
  if (raw) {
    try {
      S = withDefaults(JSON.parse(raw));
      if (S.v !== SAVE_VERSION) S.v = SAVE_VERSION;
      return { fresh: false, recovered: false };
    } catch (e) {
      console.warn('[store] 主存档损坏，尝试备份', e);
      for (const k of [...BACKUP_KEYS, DAY_BACKUP]) {
        const b = readRaw(k);
        if (!b) continue;
        try { S = withDefaults(JSON.parse(b)); return { fresh: false, recovered: true }; } catch { /* 继续尝试 */ }
      }
    }
  }
  S = newSave(true);
  saveNow();
  return { fresh: true, recovered: false };
}

export function exportSave(): string {
  return JSON.stringify({ app: 'shiguang-isle', exportedAt: Date.now(), save: S }, null, 1);
}

export function importSave(json: string): boolean {
  try {
    const o = JSON.parse(json) as { app?: string; save?: unknown };
    const raw = o && o.app === 'shiguang-isle' && o.save ? o.save : o;
    if (!raw || typeof raw !== 'object' || !('wallet' in (raw as object))) return false;
    S = withDefaults(raw);
    saveNow();
    bus.emit(EV.save);
    bus.emit(EV.wallet); bus.emit(EV.xp); bus.emit(EV.habits); bus.emit(EV.inventory); bus.emit(EV.island); bus.emit(EV.growth);
    return true;
  } catch (e) {
    console.warn('[store] 导入失败', e);
    return false;
  }
}

export function resetSave() {
  S = newSave(true);
  saveNow();
  bus.emit(EV.save);
  bus.emit(EV.wallet); bus.emit(EV.xp); bus.emit(EV.habits); bus.emit(EV.inventory); bus.emit(EV.island); bus.emit(EV.growth);
}

export interface BackupInfo { key: string; label: string; ts: number; bytes: number }
export function listBackups(): BackupInfo[] {
  const out: BackupInfo[] = [];
  for (const k of [...BACKUP_KEYS, DAY_BACKUP]) {
    const raw = readRaw(k);
    if (!raw) continue;
    try {
      const o = JSON.parse(raw) as { lastSeen?: string };
      out.push({ key: k, label: (k === DAY_BACKUP ? '每日备份 ' : '自动备份 ') + (o.lastSeen ?? ''), ts: Date.parse(o.lastSeen ?? '') || 0, bytes: raw.length });
    } catch { /* 忽略损坏备份 */ }
  }
  return out.sort((a, b) => b.ts - a.ts);
}
export function restoreBackup(key: string): boolean {
  const raw = readRaw(key);
  if (!raw) return false;
  return importSave(raw);
}

// ---------------------------------------------------------------- 测试模式
/** 测试模式：钱包补满 9999、解除解锁限制；切回正常模式时恢复进入前的钱包 */
export function setTestMode(on: boolean) {
  if (on === S.testMode) return;
  if (on) {
    S.preTest = { ...S.wallet };
    for (const r of RES_LIST) S.wallet[r] = TEST_AMOUNT;
    S.testMode = true;
  } else {
    S.wallet = S.preTest ? { ...STARTER_WALLET, ...S.preTest } : { ...STARTER_WALLET };
    S.preTest = null;
    S.testMode = false;
  }
  saveNow();
  bus.emit(EV.testMode, on);
  bus.emit(EV.wallet);
  bus.emit(EV.island);
}
export function refillTestWallet() {
  if (!S.testMode) return;
  for (const r of RES_LIST) S.wallet[r] = TEST_AMOUNT;
  saveNow();
  bus.emit(EV.wallet);
}

/** 测试模式下视为“已解锁” */
export const unlocked = () => S.testMode;

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => saveNow());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
}
