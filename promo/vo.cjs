/* 旁白：edge-tts 生成 → 裁静音 → 按时间点铺轨 → 闪避 BGM → 混流 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const VOICE = process.env.VO_VOICE || 'zh-CN-XiaoyiNeural';
const RATE = 15;
const DIR = 'promo/vo';
fs.mkdirSync(DIR, { recursive: true });

/* 每句：起始时间、文本、可用时长上限 */
const LINES = [
  { t: 0.45,  text: '开机，一片黑。',            max: 1.35 },
  { t: 2.10,  text: '我换了个开机动画。',        max: 1.85 },
  { t: 4.15,  text: '十一套。',                  max: 1.30 },
  { t: 5.55,  text: '星门、虹膜、双剑。',        max: 1.60 },
  { t: 8.92,  text: '没有一帧素材。',            max: 1.05 },
  { t: 9.70,  text: '全是代码画的。',            max: 1.10 },
  { t: 12.15, text: '看一遍。',                  max: 1.00 },
  { t: 17.30, text: '想换？一个快捷键的事。',    max: 2.20 },
  { t: 23.05, text: '下次开机，就是新的。',      max: 1.95 },
  { t: 29.95, text: '十一套模板，二十套角色。',  max: 2.60 },
  { t: 40.15, text: '开机第一秒，先赢一次。',    max: 1.90 },
];

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(cmd + ' 失败: ' + (r.stderr || '').slice(0, 300));
  return r.stdout;
};
const dur = f => parseFloat(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]));

const REUSE = process.env.REUSE === '1';
function synth(line, i, rate) {
  const mp3 = path.join(DIR, `l${i}.mp3`);
  const wav = path.join(DIR, `l${i}.wav`);
  if (REUSE && fs.existsSync(wav)) return { wav, d: dur(wav) };
  run('python', ['-m', 'edge_tts', '--voice', VOICE, `--rate=+${rate}%`,
    '--text', line.text, '--write-media', mp3]);
  /* 裁掉首尾静音，并做一点广播感处理 */
  run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', mp3,
    '-af', 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,' +
           'areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse,' +
           'highpass=f=95,lowpass=f=12500,acompressor=threshold=0.09:ratio=3:attack=5:release=120,volume=2.7',
    '-ar', '44100', '-ac', '2', wav]);
  return { wav, d: dur(wav) };
}

const built = [];
for (let i = 0; i < LINES.length; i++) {
  const line = LINES[i];
  let s = synth(line, i, RATE);
  let tempo = 1;
  if (s.d > line.max) {
    /* 超时先提速重录，仍超就用 atempo 压 */
    s = synth(line, i, RATE + 15);
    if (s.d > line.max) tempo = Math.min(1.3, s.d / line.max);
  }
  built.push({ ...line, ...s, tempo });
  console.log(`${String(i + 1).padStart(2)}  ${s.d.toFixed(2)}s  tempo=${tempo.toFixed(2)}  ${line.text}`);
}

/* ---- 铺成一条 45s 旁白轨 ---- */
const inputs = [];
built.forEach(b => inputs.push('-i', b.wav));
const filters = built.map((b, i) => {
  const chain = (b.tempo > 1 ? `atempo=${b.tempo.toFixed(3)},` : '') + 'volume=2.8,';
  return `[${i}:a]${chain}adelay=${Math.round(b.t * 1000)}|${Math.round(b.t * 1000)}[a${i}]`;
}).join(';');
const mixIn = built.map((_, i) => `[a${i}]`).join('');
const graph = `${filters};${mixIn}amix=inputs=${built.length}:normalize=0,apad=whole_dur=45,alimiter=limit=0.9[vo]`;
run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...inputs,
  '-filter_complex', graph, '-map', '[vo]', '-ar', '44100', '-ac', '2', 'promo/vo-track.wav']);
console.log('vo-track.wav', dur('promo/vo-track.wav').toFixed(2) + 's');

/* ---- 用旁白做 key 压 BGM，再合并 ---- */
run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error',
  '-i', 'promo/bgm-v2.wav', '-i', 'promo/vo-track.wav',
  '-filter_complex',
  '[1:a]asplit=2[key][vo];' +
  '[0:a][key]sidechaincompress=threshold=0.07:ratio=4:attack=8:release=280:makeup=1[duck];' +
  '[duck][vo]amix=inputs=2:normalize=0,apad=whole_dur=45,volume=0.8,alimiter=limit=0.92[mix]',
  '-map', '[mix]', '-ar', '44100', '-ac', '2', 'promo/mix-with-vo.wav']);
console.log('mix-with-vo.wav', dur('promo/mix-with-vo.wav').toFixed(2) + 's');

/* ---- 换进成片（画面直接复制，不重压） ---- */
run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error',
  '-i', 'promo/ag-boot-45s.mp4', '-i', 'promo/mix-with-vo.wav',
  '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
  '-shortest', '-movflags', '+faststart', 'promo/ag-boot-45s-vo.mp4']);
console.log('done -> promo/ag-boot-45s-vo.mp4');
