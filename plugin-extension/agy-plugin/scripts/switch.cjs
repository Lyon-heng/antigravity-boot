'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const PLUGIN_DIR = path.resolve(__dirname, '..', '..', '..'); // antigravity-boot
const CONFIG = path.join(PLUGIN_DIR, 'plugin.config.json');

const TEMPLATES = [
  ['t1','星辉序曲'],['t2','失重'],['t3','双剑开刃'],['t4','夜风'],['t5','星门'],
  ['t6','裂隙'],['t7','虹膜'],['t8','弹幕'],['t9','桌宠'],['t10','请选择你的哈基米'],
  ['t11','接入核验'],
];
const CHARACTERS = [
  ['b1_jiki','极其猫基础款'],['b2_hao','豪猫风衣'],['b3_neon','哈基氖'],
  ['b4_bday','三岁生日'],['b5_work','工位摸鱼'],['b6_yukata','夏日祭浴衣'],
  ['o1_white','星夜礼服'],['o2_tech','倒挂机能'],['o3_astro','星环占星'],
  ['o4_qipao','黑金旗袍'],['o5_armor','银白骑士'],['o6_gothic','暗紫哥特'],
  ['o7_casual','日常卫衣'],['o8_coat','白大衣回眸'],['o9_dive','俯冲忍者'],
  ['o10_sleep','蜷缩安眠'],['o11_hanfu','引星汉服'],['o12_military','军装女王'],
  ['o13_katana','和风斩击'],
];
const SCENES = [
  ['sc1_steps','夜巷石阶'],['sc2_roof','天台星坠'],['sc3_rain','雨夜逆雨'],['sc4_moon','月街花上'],
];

function targetPath() {
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const list = [
    path.join(local, 'Programs', 'antigravity', 'resources', 'app', 'dist', 'loadingOverlay.js'),
    path.join(local, 'Programs', 'Antigravity', 'resources', 'app', 'dist', 'loadingOverlay.js'),
  ];
  return list.find(p => fs.existsSync(p)) || null;
}

function readState() {
  try {
    const s = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
    return { tpl: s.tpl || 't1', char: s.char || '', scene: s.scene || '' };
  } catch (_) { return { tpl: 't1', char: 'b1_jiki', scene: '' }; }
}

function saveState(patch) {
  const cfg = {
    tpl: patch.tpl || 't1',
    char: patch.char || '',
    scene: patch.scene || '',
  };
  fs.writeFileSync(CONFIG, JSON.stringify(cfg, null, 2) + '\n');

  const target = targetPath();
  let rewired = false;
  if (target) {
    const code = fs.readFileSync(target, 'utf8');
    const next = code.replace(/const __agBootQuery = \{[^}]*\};/,
      'const __agBootQuery = ' + JSON.stringify(cfg) + ';');
    if (next !== code) { fs.writeFileSync(target, next); rewired = true; }
  }
  return { ...cfg, rewired };
}

function listAll() {
  return { templates: TEMPLATES, characters: CHARACTERS, scenes: SCENES };
}

function openPanel() {
  const html = path.join(PLUGIN_DIR, 'switcher.html');
  const url = 'file:///' + html.replace(/\\/g, '/') + '?demo=1&tpl=' +
    encodeURIComponent(readState().tpl);
  try {
    if (process.platform === 'win32') require('child_process').spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' });
    else if (process.platform === 'darwin') require('child_process').spawn('open', [url], { stdio: 'ignore' });
    else require('child_process').spawn('xdg-open', [url], { stdio: 'ignore' });
  } catch (_) {}
  return url;
}

module.exports = { readState, saveState, listAll, openPanel, PLUGIN_DIR };

if (require.main === module) {
  const a = process.argv.slice(2);
  if (a.includes('--status')) {
    console.log(JSON.stringify(readState(), null, 2));
  } else if (a.includes('--list')) {
    console.log(JSON.stringify(listAll(), null, 2));
  } else if (a.includes('--open')) {
    console.log(openPanel());
  } else {
    const get = k => {
      const i = a.indexOf('--' + k);
      return i >= 0 ? a[i + 1] : undefined;
    };
    const cur = readState();
    const out = saveState({
      tpl: get('tpl') || cur.tpl,
      char: get('char') !== undefined ? get('char') : cur.char,
      scene: get('scene') !== undefined ? get('scene') : cur.scene,
    });
    console.log('已切换：' + JSON.stringify(out) + '（下次启动生效）');
  }
}
