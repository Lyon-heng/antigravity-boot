/* 宣传片音轨：纯合成，无采样。卡在剪辑点上 */
const fs = require('fs');

const SR = 44100, DUR = 8.0, N = Math.round(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);

let seed = 20261208;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) & 0x7fffffff;
  return seed / 0x7fffffff * 2 - 1;
};

function add(i, v, pan = 0) {
  if (i < 0 || i >= N) return;
  const l = Math.cos((pan + 1) * Math.PI / 4), r = Math.sin((pan + 1) * Math.PI / 4);
  L[i] += v * l; R[i] += v * r;
}

/* 一阶低通 */
function lp(state, x, a) { return state + a * (x - state); }

/* --- 底鼓 --- */
function kick(at, amp = 1) {
  const s0 = Math.round(at * SR);
  let ph = 0;
  for (let k = 0; k < SR * 0.42; k++) {
    const t = k / SR;
    const f = 42 + 120 * Math.exp(-t * 34);
    ph += 2 * Math.PI * f / SR;
    const env = Math.exp(-t * 15) * amp;
    const body = Math.sin(ph) * env;
    const click = k < 90 ? rnd() * (1 - k / 90) * 0.5 * amp : 0;
    add(s0 + k, Math.tanh((body + click) * 1.3));
  }
}

/* --- 超低音 --- */
function sub(at, amp = 1, dur = 1.6) {
  const s0 = Math.round(at * SR);
  let ph = 0;
  for (let k = 0; k < SR * dur; k++) {
    const t = k / SR;
    const f = 36 + 12 * Math.exp(-t * 3);
    ph += 2 * Math.PI * f / SR;
    const env = Math.exp(-t * 1.6) * amp * (1 - Math.exp(-t * 60));
    add(s0 + k, Math.tanh(Math.sin(ph) * env * 1.4));
  }
}

/* --- 闭镲 --- */
function hat(at, amp = .28, pan = .18) {
  const s0 = Math.round(at * SR);
  let prev = 0;
  for (let k = 0; k < SR * 0.06; k++) {
    const t = k / SR;
    const n = rnd();
    const hp = n - prev; prev = n;      // 粗糙高通
    add(s0 + k, hp * Math.exp(-t * 95) * amp, pan);
  }
}

/* --- 军鼓 / 拍手 --- */
function snare(at, amp = .7) {
  const s0 = Math.round(at * SR);
  let st = 0, ph = 0;
  for (let k = 0; k < SR * 0.26; k++) {
    const t = k / SR;
    st = lp(st, rnd(), .55);
    const noise = (rnd() - st) * Math.exp(-t * 22);
    ph += 2 * Math.PI * 186 / SR;
    const tone = Math.sin(ph) * Math.exp(-t * 30) * .45;
    add(s0 + k, Math.tanh((noise * .9 + tone) * amp));
  }
}

/* --- 转场风切 --- */
function whoosh(at, amp = .5, dur = .34, up = true) {
  const s0 = Math.round(at * SR);
  let st = 0;
  for (let k = 0; k < SR * dur; k++) {
    const p = k / (SR * dur);
    const env = up ? Math.pow(p, 2.2) * (1 - p * .15) : Math.pow(1 - p, 2.2);
    const a = .02 + .28 * (up ? p : 1 - p);
    st = lp(st, rnd(), a);
    add(s0 + k, st * env * amp, up ? .35 : -.35);
  }
}

/* --- 上升音（riser） --- */
function riser(from, to, amp = .5) {
  const s0 = Math.round(from * SR), len = Math.round((to - from) * SR);
  let ph = 0, st = 0;
  for (let k = 0; k < len; k++) {
    const p = k / len;
    const f = 160 * Math.pow(9, p);
    ph += 2 * Math.PI * f / SR;
    const saw = ((ph / (2 * Math.PI)) % 1) * 2 - 1;
    st = lp(st, rnd(), .04 + .25 * p);
    const env = Math.pow(p, 1.7);
    add(s0 + k, (saw * .16 + st * .5) * env * amp);
  }
}

/* --- 冲击白噪 --- */
function impact(at, amp = .9) {
  const s0 = Math.round(at * SR);
  let st = 0;
  for (let k = 0; k < SR * 0.9; k++) {
    const t = k / SR;
    st = lp(st, rnd(), .35);
    add(s0 + k, (rnd() - st) * Math.exp(-t * 9) * amp * .5);
  }
}

/* ===== 编排 ===== */
impact(0.60, .55);
sub(0.62, 1.0, 2.0);
kick(0.62, 1.0);

/* 开场心跳 */
for (const t of [0.10, 0.34]) kick(t, .30);

/* 三连快切 */
for (const t of [0.98, 1.28, 1.58]) { whoosh(t, .45, .3); hat(t, .22); }

/* 十一套 */
kick(1.88, .95); snare(1.88, .5); impact(1.86, .35);
for (let t = 1.88; t < 2.48; t += 0.1145) hat(t, .16, (Math.random() - .5) * .6);

/* 四连快切：每刀一记底鼓，撑住节奏 */
for (const t of [2.48, 2.70, 2.92, 3.14]) { whoosh(t, .42, .26); hat(t, .22); kick(t, .62); }

/* 反白两拍 */
kick(3.36, .9); snare(3.36, .6); whoosh(3.36, .5, .3);
kick(3.78, .8); snare(3.78, .55); hat(3.78, .3);

/* 蒙太奇 */
for (const t of [4.18, 4.48, 4.78]) { whoosh(t, .45, .3); hat(t, .22); kick(t, .72); }

/* 反重力 */
riser(4.30, 5.06, .55);
kick(5.08, 1.0); sub(5.08, .9, 1.4); impact(5.06, .6);
for (let t = 5.08; t < 6.08; t += 0.153) hat(t, .18, ((t * 7) % 1 - .5));
snare(5.54, .5);

/* 主标题 */
kick(6.08, 1.0); sub(6.08, .8, 1.2); snare(6.08, .6);
whoosh(6.08, .55, .36);
for (let t = 6.08; t < 7.15; t += 0.153) hat(t, .13, ((t * 11) % 1 - .5));

/* 落版 */
impact(7.16, .8); kick(7.18, 1.0); sub(7.18, 1.0, 2.2);
snare(7.18, .55);

/* 尾巴 */
kick(7.62, .35);

/* ===== 母带：轻微饱和 + 归一化 + 淡出 ===== */
let peak = 0;
for (let i = 0; i < N; i++) {
  L[i] = Math.tanh(L[i] * 1.15);
  R[i] = Math.tanh(R[i] * 1.15);
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const norm = 0.92 / (peak || 1);
const fadeStart = Math.round(SR * 7.85), fadeLen = N - fadeStart;

const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8);
buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);

for (let i = 0; i < N; i++) {
  let f = 1;
  if (i >= fadeStart) f = Math.max(0, 1 - (i - fadeStart) / fadeLen);
  const l = Math.max(-1, Math.min(1, L[i] * norm * f));
  const r = Math.max(-1, Math.min(1, R[i] * norm * f));
  buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
}
fs.writeFileSync('promo/clip1.wav', buf);
console.log('clip1.wav', (buf.length / 1048576).toFixed(2), 'MB', 'peak', peak.toFixed(3));
