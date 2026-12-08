/* 45s 宣传片 BGM v2 · 完全重写
   调性：A 大调（旧版是 A 小调）
   走向：D – E – C#m – F#m（王道进行 IV–V–iii–vi，旧版是 Am–F–C–G）
   速度：124 BPM（旧版 128）
   音色：拨弦和弦 + 马林巴主音 + 锯齿贝斯（旧版是 supersaw + 锯齿 lead）
   与旧音轨没有任何共用素材、和弦或旋律。
*/
const fs = require('fs');

const SR = 44100, DUR = 45.0, N = Math.round(SR * DUR);
const ML = new Float32Array(N), MR = new Float32Array(N);
const DL = new Float32Array(N), DR = new Float32Array(N);

let seed = 424242;
const rnd = () => { seed = (seed * 1664525 + 1013904223) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
const lp = (s, x, a) => s + a * (x - s);
const note = m => 440 * Math.pow(2, (m - 69) / 12);

function add(bus, i, v, pan = 0) {
  if (i < 0 || i >= N) return;
  const l = Math.cos((pan + 1) * Math.PI / 4), r = Math.sin((pan + 1) * Math.PI / 4);
  if (bus === 'm') { ML[i] += v * l; MR[i] += v * r; }
  else { DL[i] += v * l; DR[i] += v * r; }
}

const BEAT = 60 / 124, BAR = BEAT * 2;

/* ================= 乐器 ================= */
/* 拨弦和弦：快起快落，靠滤波扫出亮度（区别于旧版的 supersaw stab） */
function strum(t0, dur, freqs, amp = .11, spread = .012) {
  freqs.forEach((f, idx) => {
    const s0 = Math.round((t0 + idx * spread) * SR);
    const len = Math.round((dur + .12) * SR);
    let ph = 0, st = 0;
    for (let k = 0; k < len; k++) {
      const t = k / SR;
      const env = Math.min(1, t / .003) * Math.exp(-t * (1 / Math.max(.05, dur)) * .9) *
        (t > dur ? Math.max(0, 1 - (t - dur) / .12) : 1);
      ph += 2 * Math.PI * f / SR;
      const saw = ((ph / (2 * Math.PI)) % 1) * 2 - 1;
      const sq = saw > 0 ? .55 : -.55;
      const a = 1 - Math.exp(-2 * Math.PI * (900 + 4200 * Math.exp(-t * 22)) / SR);
      st = lp(st, saw * .7 + sq * .3, a);
      add('m', s0 + k, st * env * amp, (idx - 1.5) * .12);
    }
  });
}

/* 马林巴 / 木琴：主音音色 */
function marimba(t0, freq, amp = .16, pan = 0, decay = 6) {
  const s0 = Math.round(t0 * SR), len = Math.round(1.1 * SR);
  let p1 = 0, p2 = 0, p3 = 0;
  for (let k = 0; k < len; k++) {
    const t = k / SR;
    const env = Math.exp(-t * decay) * (1 - Math.exp(-t * 900));
    p1 += 2 * Math.PI * freq / SR;
    p2 += 2 * Math.PI * freq * 3.98 / SR;
    p3 += 2 * Math.PI * freq * 9.1 / SR;
    const v = Math.sin(p1) * .8 + Math.sin(p2) * .16 + Math.sin(p3) * .05;
    add('m', s0 + k, v * env * amp, pan);
  }
}

/* 锯齿贝斯：低音 + 轻微滤波运动 */
function bassSaw(t0, dur, freq, amp = .3) {
  const s0 = Math.round(t0 * SR), len = Math.round((dur + .05) * SR);
  let ph = 0, st = 0;
  for (let k = 0; k < len; k++) {
    const t = k / SR;
    const env = Math.min(1, t / .008) * (t > dur ? Math.max(0, 1 - (t - dur) / .05) : 1);
    ph += 2 * Math.PI * freq / SR;
    const saw = ((ph / (2 * Math.PI)) % 1) * 2 - 1;
    const a = 1 - Math.exp(-2 * Math.PI * (260 + 300 * Math.exp(-t * 8)) / SR);
    st = lp(st, saw, a);
    add('m', s0 + k, Math.tanh(st * 1.6) * env * amp);
  }
}

/* 低音正弦 */
function sineSub(t0, dur, freq, amp = .42) {
  const s0 = Math.round(t0 * SR), len = Math.round((dur + .05) * SR);
  let ph = 0;
  for (let k = 0; k < len; k++) {
    const t = k / SR;
    const env = Math.min(1, t / .01) * (t > dur ? Math.max(0, 1 - (t - dur) / .05) : 1) * Math.exp(-t * .35);
    ph += 2 * Math.PI * freq / SR;
    add('m', s0 + k, Math.tanh(Math.sin(ph) * 1.35) * env * amp);
  }
}

/* 暖 pad（慢段 / 尾巴） */
function warmPad(t0, dur, freqs, amp = .07, cutoff = 1400) {
  const s0 = Math.round(t0 * SR), len = Math.round((dur + 1.0) * SR);
  const ph = freqs.map(() => [0, 0, 0]);
  let st = 0, st2 = 0;
  const a = 1 - Math.exp(-2 * Math.PI * cutoff / SR);
  for (let k = 0; k < len; k++) {
    const t = k / SR;
    const env = Math.min(1, t / .45) * (t > dur ? Math.max(0, 1 - (t - dur) / 1.0) : 1);
    let v = 0;
    for (let n = 0; n < freqs.length; n++) {
      for (let d = 0; d < 3; d++) {
        ph[n][d] += 2 * Math.PI * freqs[n] * (1 + (d - 1) * .005) / SR;
        v += (((ph[n][d] / (2 * Math.PI)) % 1) * 2 - 1) * .3;
      }
    }
    st = lp(st, v, a);
    st2 = lp(st2, st, .35);
    add('m', s0 + k, st2 * env * amp);
  }
}

/* 方波铃（新旋律用，音色跟旧版的正弦铃不同） */
function chime(t0, freq, amp = .1, pan = 0) {
  const s0 = Math.round(t0 * SR), len = Math.round(1.6 * SR);
  let p1 = 0, p2 = 0, st = 0;
  for (let k = 0; k < len; k++) {
    const t = k / SR;
    const env = Math.exp(-t * 2.6) * (1 - Math.exp(-t * 300));
    p1 += 2 * Math.PI * freq / SR;
    p2 += 2 * Math.PI * freq * 2 / SR;
    const sq = Math.sin(p1) > 0 ? .6 : -.6;
    st = lp(st, sq + Math.sin(p2) * .25, .5);
    add('m', s0 + k, st * env * amp, pan);
  }
}

/* ================= 鼓 ================= */
function kick(at, amp = 1) {
  const s0 = Math.round(at * SR);
  let ph = 0;
  for (let k = 0; k < SR * .45; k++) {
    const t = k / SR;
    ph += 2 * Math.PI * (48 + 150 * Math.exp(-t * 42)) / SR;
    const body = Math.sin(ph) * Math.exp(-t * 9) * amp;
    const click = k < 100 ? rnd() * (1 - k / 100) * .5 * amp : 0;
    add('d', s0 + k, Math.tanh((body + click) * 1.4));
  }
}

function rim(at, amp = .45) {
  const s0 = Math.round(at * SR);
  let st = 0;
  for (let k = 0; k < SR * .12; k++) {
    const t = k / SR;
    st = lp(st, rnd(), .7);
    add('d', s0 + k, (rnd() - st) * Math.exp(-t * 55) * amp, -.1);
  }
}

function snare(at, amp = .5) {
  const s0 = Math.round(at * SR);
  let st = 0, ph = 0;
  for (let k = 0; k < SR * .24; k++) {
    const t = k / SR;
    st = lp(st, rnd(), .5);
    ph += 2 * Math.PI * 210 / SR;
    add('d', s0 + k,
      ((rnd() - st) * Math.exp(-t * 24) * .9 + Math.sin(ph) * Math.exp(-t * 34) * .4) * amp);
  }
}

function hat(at, amp = .2, open = false, pan = .24) {
  const s0 = Math.round(at * SR);
  let prev = 0;
  const len = open ? .2 : .045;
  for (let k = 0; k < SR * len; k++) {
    const t = k / SR;
    const n = rnd();
    const hp = n - prev; prev = n;
    add('d', s0 + k, hp * Math.exp(-t * (open ? 30 : 130)) * amp, pan);
  }
}

function shaker(at, amp = .09, pan = -.3) {
  const s0 = Math.round(at * SR);
  let st = 0;
  for (let k = 0; k < SR * .08; k++) {
    const t = k / SR;
    st = lp(st, rnd(), .55);
    add('d', s0 + k, (rnd() - st) * Math.exp(-t * 60) * amp, pan);
  }
}

function riser(from, to, amp = .4) {
  const s0 = Math.round(from * SR), len = Math.round((to - from) * SR);
  let st = 0, ph = 0;
  for (let k = 0; k < len; k++) {
    const p = k / len;
    st = lp(st, rnd(), .03 + .32 * p);
    ph += 2 * Math.PI * (180 * Math.pow(12, p)) / SR;
    const tone = Math.sin(ph);
    add('m', s0 + k, (st * .5 + tone * .12) * Math.pow(p, 1.7) * amp);
  }
}

function impact(at, amp = .7) {
  const s0 = Math.round(at * SR);
  let st = 0, ph = 0;
  for (let k = 0; k < SR * 1.0; k++) {
    const t = k / SR;
    st = lp(st, rnd(), .28);
    ph += 2 * Math.PI * (64 * Math.exp(-t * 4.5) + 36) / SR;
    add('d', s0 + k, ((rnd() - st) * Math.exp(-t * 12) * .45 + Math.sin(ph) * Math.exp(-t * 3.4) * .85) * amp);
  }
}

function roll(from, to, amp = .35) {
  let t = from, gap = .1;
  while (t < to) {
    const p = (t - from) / (to - from);
    snare(t, amp * (.3 + p * .8));
    gap = .1 * (1 - p * .6);
    t += gap;
  }
}

/* ================= 和声：D – E – C#m – F#m ================= */
const CH = [
  { root: 38, notes: [50, 54, 57, 62] },   // D
  { root: 40, notes: [52, 56, 59, 64] },   // E
  { root: 37, notes: [49, 52, 56, 61] },   // C#m
  { root: 42, notes: [54, 57, 61, 66] },   // F#m
];
const chordAt = t => CH[Math.floor(t / BAR) % 4];

const T = {
  hook: 1.40, drop1: 1.90, wall: 5.20, cuts2: 7.20, light: 8.90, joke: 10.30,
  slow: 12.00, slowEnd: 17.00, ui: 17.00, uiEnd: 25.40,
  build2: 25.40, drop2: 27.60, title: 29.80, list: 33.60, outro: 39.60,
};

const kicks = [];
const K = (t, a = 1) => { kick(t, a); kicks.push(t); };

/* ---- 开场：只留一点马林巴与 pad ---- */
warmPad(0, 1.3, [note(50), note(54), note(57)], .06, 900);
marimba(0.06, note(74), .07, -.2, 4);
marimba(0.52, note(69), .06, .2, 4);
K(0.05, .3); K(0.66, .34);

/* ---- 冲击 ---- */
impact(T.hook - .02, .55); K(T.hook, .9); sineSub(T.hook, .45, note(26), .5);

/* ---- 主歌：底鼓 1 & 3&，镲片 16 分，沙锤反拍 ---- */
for (let t = T.drop1; t < T.light; t += BAR) {
  K(t, .92);
  K(t + BEAT * 1.5, .55);
  rim(t + BEAT, .4);
  snare(t + BEAT * 1.5, .3);
}
for (let t = T.drop1; t < T.light; t += BEAT / 4) {
  hat(t, t % BEAT < .01 ? .17 : .08, false, .26);
  if (Math.abs((t % BEAT) - BEAT * .5) < .01) shaker(t, .1, -.3);
}
for (let t = T.drop1; t < T.light; t += BAR) {
  const c = chordAt(t);
  sineSub(t, BAR * .9, note(c.root - 12), .4);
  bassSaw(t, BAR * .45, note(c.root), .16);
  bassSaw(t + BEAT, BAR * .4, note(c.root), .12);
  strum(t + BEAT * .5, .13, c.notes.map(note), .085);
  strum(t + BEAT * 1.5, .13, c.notes.map(note), .075);
}
/* 16 分马林巴琶音 */
for (let t = T.drop1; t < T.light; t += BEAT / 4) {
  const c = chordAt(t);
  const i = Math.round((t % BAR) / (BEAT / 4)) % 4;
  marimba(t, note(c.notes[i] + 12), .055, i % 2 ? .3 : -.3, 11);
}

/* ---- 模板墙：加高音层 ---- */
for (let t = T.wall; t < T.cuts2; t += BEAT / 4) {
  const c = chordAt(t);
  const i = Math.round((t % BAR) / (BEAT / 4)) % 4;
  marimba(t, note(c.notes[i] + 24), .035, i % 2 ? -.35 : .35, 14);
}

/* ---- 反白：抽鼓，留 pad + 马林巴 ---- */
warmPad(T.light, T.joke - T.light, [note(54), note(57), note(61)], .075, 1300);
for (let t = T.light; t < T.joke; t += BEAT / 2) {
  const c = chordAt(t);
  marimba(t, note(c.notes[Math.round((t % BAR) / (BEAT / 2)) % 4] + 12), .05, 0, 8);
}
riser(10.62, 11.98, .42);

/* ---- 慢段：暖 pad + 新旋律（方波铃） ---- */
for (let t = T.slow; t < T.slowEnd; t += BAR) {
  const c = chordAt(t);
  warmPad(t, BAR * .98, c.notes.map(note), .085, 1500);
  sineSub(t, BAR * .95, note(c.root - 12), .28);
}
/* 新旋律：A 大调五声（73 76 78 81 78 76 73 71），与旧版完全不同 */
[[0, 73], [0.6, 76], [1.2, 78], [1.85, 81], [2.5, 78], [3.1, 76], [3.7, 73], [4.3, 71]]
  .forEach(([d, n]) => chime(T.slow + d, note(n), .085, (d % 2 ? .2 : -.2)));

/* ---- 操作实录：半速律动 ---- */
for (let t = T.ui; t < T.uiEnd; t += BAR) {
  const c = chordAt(t);
  K(t, .6);
  rim(t + BEAT * 1.5, .3);
  strum(t, .28, c.notes.map(note), .055);
  sineSub(t, BAR * .9, note(c.root - 12), .28);
  bassSaw(t, BAR * .9, note(c.root), .08);
}
for (let t = T.ui; t < T.uiEnd; t += BEAT / 2) {
  hat(t, .07, false, ((t * 7) % 1 - .5) * .7);
  const c = chordAt(t);
  marimba(t, note(c.notes[Math.round((t % BAR) / (BEAT / 2)) % 4] + 12), .04, 0, 10);
}

/* ---- build 2 ---- */
roll(T.build2, T.drop2, .34);
riser(T.build2, T.drop2 - .04, .48);
for (let t = T.build2; t < T.drop2; t += BEAT) K(t, .45 + .55 * ((t - T.build2) / (T.drop2 - T.build2)));

/* ---- DROP ---- */
for (let t = T.drop2; t < T.outro; t += BAR) {
  K(t, 1.0);
  K(t + BEAT * 1.5, .6);
  snare(t + BEAT, .42);
}
for (let t = T.drop2; t < T.outro; t += BEAT / 4) {
  hat(t, t % BEAT < .01 ? .19 : .09, false, .28);
  if (Math.abs((t % BEAT) - BEAT * .5) < .01) shaker(t, .1, -.32);
}
for (let t = T.drop2; t < T.outro; t += BAR) {
  const c = chordAt(t);
  sineSub(t, BAR * .95, note(c.root - 12), .52);
  bassSaw(t, BAR * .48, note(c.root), .2);
  strum(t, .2, c.notes.map(note), .1);
  strum(t + BEAT * .75, .12, c.notes.map(note), .07);
  strum(t + BEAT * 1.5, .12, c.notes.map(note), .075);
}
/* 主旋律：新的 8 分 hook（E F# A F# | E C# B C#） */
const HOOK = [76, 78, 81, 78, 76, 73, 71, 73];
for (let t = T.drop2, i = 0; t < T.title + 3.2; t += BEAT / 2, i++) {
  marimba(t, note(HOOK[i % HOOK.length]), .105, i % 2 ? .18 : -.18, 7);
  if (i % 4 === 0) chime(t, note(HOOK[i % HOOK.length] - 12), .04, 0);
}
for (let t = T.drop2; t < T.outro; t += BEAT / 4) {
  const c = chordAt(t);
  const i = Math.round((t % BAR) / (BEAT / 4)) % 4;
  marimba(t, note(c.notes[i] + 24), .03, i % 2 ? .35 : -.35, 16);
}

/* ---- 清单段 ---- */
for (let t = T.list; t < T.outro; t += BAR * 2) {
  const c = chordAt(t);
  warmPad(t, BAR * 1.9, c.notes.map(note), .075, 1500);
  sineSub(t, BAR * 1.9, note(c.root - 12), .3);
  strum(t + BEAT, .16, c.notes.map(note), .06);
  K(t, .65);
  rim(t + BEAT * 2, .28);
}
[0, 1.2, 2.4, 3.6].forEach((d, i) => chime(T.list + d, note([73, 76, 81, 78][i]), .06, .18));

/* ---- 落版 ---- */
impact(T.outro, .8); K(T.outro, 1.0); sineSub(T.outro, 1.1, note(26), .55);
warmPad(T.outro, 4.0, [note(50), note(54), note(57), note(62)], .1, 1500);
chime(T.outro, note(81), .11, 0);
chime(T.outro + 1.0, note(78), .08, .12);
chime(T.outro + 2.0, note(73), .07, -.12);
for (let t = T.outro; t < 43.4; t += BEAT / 2) {
  const c = chordAt(t);
  marimba(t, note(c.notes[Math.round((t % BAR) / (BEAT / 2)) % 4] + 12), .035, 0, 12);
}

/* ================= sidechain（轻一些，0.62） ================= */
const env = new Float32Array(N).fill(1);
for (const k of kicks) {
  const s0 = Math.round(k * SR);
  for (let i = 0; i < SR * .24 && s0 + i < N; i++) {
    const g = 1 - .62 * Math.exp(-(i / SR) / .05);
    if (g < env[s0 + i]) env[s0 + i] = g;
  }
}

/* ================= 混音 ================= */
let peak = 0;
for (let i = 0; i < N; i++) {
  const sc = env[i];
  ML[i] = Math.tanh(ML[i] * sc * 1.12);
  MR[i] = Math.tanh(MR[i] * sc * 1.12);
  DL[i] = Math.tanh(DL[i] * 1.05);
  DR[i] = Math.tanh(DR[i] * 1.05);
  peak = Math.max(peak, Math.abs(ML[i] + DL[i]), Math.abs(MR[i] + DR[i]));
}
const norm = 0.92 / (peak || 1);
const fs0 = Math.round(SR * 44.1), fl = N - fs0;

const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8);
buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);

for (let i = 0; i < N; i++) {
  let f = 1;
  if (i >= fs0) f = Math.max(0, 1 - (i - fs0) / fl);
  const l = Math.max(-1, Math.min(1, (ML[i] + DL[i]) * norm * f));
  const r = Math.max(-1, Math.min(1, (MR[i] + DR[i]) * norm * f));
  buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
}
fs.writeFileSync('promo/bgm-v2.wav', buf);
console.log('bgm-v2.wav', (buf.length / 1048576).toFixed(1), 'MB  peak', peak.toFixed(3));
