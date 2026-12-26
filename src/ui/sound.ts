// 音效与背景音乐：全部用 WebAudio 现场合成，不依赖任何音频文件
import { S } from '../core/store';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicTimer: ReturnType<typeof setInterval> | null = null;

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); master = ctx.createGain(); master.gain.value = S.settings.volume; master.connect(ctx.destination); } catch { return null; }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** 一个带包络的音符。slide>0 时音高在时长内上滑 */
function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.1, when = 0, slide = 0, attack = 0.008) {
  const c = ac();
  if (!c || !master) return;
  const t0 = c.currentTime + when;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

const sfx = {
  click() { tone(720, 0.05, 'triangle', 0.05); },
  open() { tone(520, 0.07, 'sine', 0.06); tone(780, 0.09, 'sine', 0.05, 0.05); },
  check() { tone(660, 0.09, 'sine', 0.12); tone(990, 0.16, 'sine', 0.12, 0.07); },
  undo() { tone(520, 0.08, 'sine', 0.08); tone(390, 0.12, 'sine', 0.08, 0.06); },
  coin() { tone(1047, 0.07, 'square', 0.03); tone(1568, 0.16, 'square', 0.03, 0.06); },
  buy() { tone(784, 0.08, 'triangle', 0.09); tone(1047, 0.1, 'triangle', 0.09, 0.07); tone(1319, 0.18, 'triangle', 0.09, 0.14); },
  place() { tone(196, 0.09, 'triangle', 0.14); tone(294, 0.12, 'triangle', 0.1, 0.05); },
  rotate() { tone(440, 0.05, 'triangle', 0.07); tone(554, 0.06, 'triangle', 0.06, 0.04); },
  store() { tone(392, 0.08, 'triangle', 0.09); tone(262, 0.12, 'triangle', 0.09, 0.06); },
  error() { tone(196, 0.16, 'sawtooth', 0.05, 0, 0.8); },
  levelUp() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.26, 'triangle', 0.11, i * 0.09)); },
  ach() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.22, 'sine', 0.1, i * 0.08)); },
  start() { tone(440, 0.16, 'sine', 0.1); tone(660, 0.3, 'sine', 0.1, 0.13); },
  pause() { tone(520, 0.1, 'sine', 0.08); tone(392, 0.16, 'sine', 0.08, 0.08); },
  done() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.5, 'sine', 0.1, i * 0.12)); },
  wilt() { tone(392, 0.2, 'triangle', 0.09); tone(330, 0.3, 'triangle', 0.09, 0.16); },
  pet() { tone(880, 0.06, 'sine', 0.08); tone(1175, 0.09, 'sine', 0.08, 0.06); },
  eat() { tone(520, 0.05, 'square', 0.03); tone(620, 0.05, 'square', 0.03, 0.08); tone(520, 0.05, 'square', 0.03, 0.16); },
  talk() { tone(620, 0.07, 'sine', 0.07); tone(740, 0.07, 'sine', 0.07, 0.08); tone(680, 0.09, 'sine', 0.07, 0.16); },
  water() { tone(1200, 0.12, 'sine', 0.05, 0, 0.5); tone(900, 0.14, 'sine', 0.05, 0.1, 0.6); },
  harvest() { [659, 880, 1109].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.07)); },
  star() { [1319, 1568, 2093].forEach((f, i) => tone(f, 0.3, 'sine', 0.07, i * 0.1)); },
};

export type SfxName = keyof typeof sfx;

/** 播放音效（受设置里的“音效”开关与音量控制） */
export function play(name: SfxName) {
  if (!S.settings.sound) return;
  try { sfx[name](); } catch { /* 音频不可用时静默 */ }
}

export function setVolume(v: number) { if (master) master.gain.value = Math.max(0, Math.min(1, v)); }

// ---------------------------------------------------------------- 背景音乐：五声音阶上的随机漫步，像一只很轻的八音盒
const SCALE = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3];
let step = 3, beat = 0;
function musicTick() {
  if (!S.settings.music || !S.settings.sound) return;
  beat++;
  step = Math.max(0, Math.min(SCALE.length - 1, step + Math.round((Math.random() - 0.5) * 4)));
  if (beat % 2 === 0 || Math.random() < 0.55) tone(SCALE[step], 1.9, 'sine', 0.028, 0, 0, 0.25);
  if (beat % 4 === 0) { tone(SCALE[0] / 2, 3.6, 'sine', 0.02, 0, 0, 0.8); tone(SCALE[3] / 2, 3.6, 'sine', 0.014, 0, 0, 0.8); }
  if (Math.random() < 0.18) tone(SCALE[Math.min(SCALE.length - 1, step + 2)] * 2, 1.2, 'triangle', 0.01, 0.4, 0, 0.2);
}

export function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(musicTick, 1300);
}
export function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }
/** 浏览器要求用户先有一次交互才能出声：在第一次点击/按键时启动音乐 */
export function unlockAudio() {
  const go = () => { ac(); if (S.settings.music) startMusic(); };
  window.addEventListener('pointerdown', go, { once: true });
  window.addEventListener('keydown', go, { once: true });
}
