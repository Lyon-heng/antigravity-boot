'use strict';

const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const os = require('os');

const TEMPLATES = [
  ['t1', '星辉序曲'], ['t2', '失重'], ['t3', '双剑开刃'], ['t4', '夜风'], ['t5', '星门'],
  ['t6', '裂隙'], ['t7', '虹膜'], ['t8', '弹幕'], ['t9', '桌宠'], ['t10', '请选择哈基米'],
  ['t11', '接入核验'],
];
const CHARACTERS = [
  ['b1_jiki', '极其猫基础款'], ['b2_hao', '豪猫风衣'], ['b3_neon', '哈基氖'],
  ['b4_bday', '三岁生日'], ['b5_work', '工位摸鱼'], ['b6_yukata', '夏日祭浴衣'],
  ['o1_white', '星夜礼服'], ['o2_tech', '倒挂机能'], ['o3_astro', '星环占星'],
  ['o4_qipao', '黑金旗袍'], ['o5_armor', '银白骑士'], ['o6_gothic', '暗紫哥特'],
  ['o7_casual', '日常卫衣'], ['o8_coat', '白大衣回眸'], ['o9_dive', '俯冲忍者'],
  ['o10_sleep', '蜷缩安眠'], ['o11_hanfu', '引星汉服'], ['o12_military', '军装女王'],
  ['o13_katana', '和风斩击'],
];
const SCENES = [
  ['sc1_steps', '夜巷石阶'], ['sc2_roof', '天台星坠'],
  ['sc3_rain', '雨夜逆雨'], ['sc4_moon', '月街花上'],
];

function pluginDir() {
  const cfg = vscode.workspace.getConfiguration('agBoot').get('pluginDirectory');
  if (cfg) return cfg;
  const home = os.homedir();
  /* 按顺序探测常见的解压位置 */
  const candidates = [
    path.join(home, 'AG-Boot'),
    path.join(home, 'Desktop', 'AG-Boot'),
    path.join(home, 'Documents', 'AG-Boot'),
    path.join(home, 'Downloads', 'AG-Boot'),
  ];
  const hit = candidates.find(p => {
    try { return fs.existsSync(path.join(p, 't1.html')); } catch (_) { return false; }
  });
  return hit || candidates[0];
}

function configPath() { return path.join(pluginDir(), 'plugin.config.json'); }

function targetPath() {
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const candidates = [
    path.join(local, 'Programs', 'antigravity', 'resources', 'app', 'dist', 'loadingOverlay.js'),
    path.join(local, 'Programs', 'Antigravity', 'resources', 'app', 'dist', 'loadingOverlay.js'),
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return null;
}

function readState() {
  try {
    const raw = JSON.parse(fs.readFileSync(configPath(), 'utf8'));
    return { tpl: raw.tpl || 't1', char: raw.char || '', scene: raw.scene || '' };
  } catch (_) {
    return { tpl: 't1', char: 'b1_jiki', scene: '' };
  }
}

function saveState(state) {
  const dir = pluginDir();
  if (!fs.existsSync(dir)) throw new Error('找不到插件目录: ' + dir);
  const cfg = { tpl: state.tpl || 't1', char: state.char || '', scene: state.scene || '' };
  fs.writeFileSync(configPath(), JSON.stringify(cfg, null, 2) + '\n');

  const target = targetPath();
  let patched = false;
  if (target) {
    let code = fs.readFileSync(target, 'utf8');
    const next = code.replace(/const __agBootQuery = \{[^}]*\};/,
      'const __agBootQuery = ' + JSON.stringify(cfg) + ';');
    if (next !== code) {
      fs.writeFileSync(target, next);
      patched = true;
    }
  }
  return patched;
}

function thumb(code) {
  const p = path.join(__dirname, 'media', 'thumbs', code + '.jpg');
  if (!fs.existsSync(p)) return '';
  return 'data:image/jpeg;base64,' + fs.readFileSync(p).toString('base64');
}

function htmlFor(state) {
  const build = (title, list, key) => list.map(([code, label]) => {
    const img = thumb(code);
    const active = state[key] === code ? ' on' : '';
    return `<div class="item${active}" data-key="${key}" data-code="${code}" title="${label}">
      ${img ? `<img src="${img}">` : ''}<div class="n">${label}</div><div class="c">${code}</div></div>`;
  }).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  :root{--fg:var(--vscode-foreground);--dim:var(--vscode-descriptionForeground);--line:var(--vscode-panel-border);--acc:var(--vscode-focusBorder)}
  *{box-sizing:border-box}body{color:var(--fg);font-family:var(--vscode-font-family);font-size:12px;padding:14px 16px 80px;margin:0}
  h2{font-size:13px;font-weight:500;letter-spacing:.12em;margin:16px 0 8px}
  h2:first-child{margin-top:0}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}
  .item{position:relative;border:1px solid var(--line);border-radius:7px;overflow:hidden;cursor:pointer;background:rgba(128,128,128,.06)}
  .item:hover{border-color:var(--acc)}
  .item.on{border-color:var(--acc);box-shadow:0 0 0 1px var(--acc)}
  .item img{width:100%;height:88px;object-fit:contain;display:block;background:rgba(0,0,0,.28)}
  .item .n{position:absolute;left:0;right:0;bottom:0;font-size:10px;text-align:center;padding:4px 2px;background:rgba(0,0,0,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .item .c{position:absolute;left:4px;top:4px;font-size:8px;color:#bcd;background:rgba(0,0,0,.55);padding:1px 4px;border-radius:3px}
  .bar{position:fixed;left:0;right:0;bottom:0;padding:10px 16px;background:var(--vscode-editor-background);border-top:1px solid var(--line);display:flex;gap:10px;align-items:center}
  .cur{color:var(--dim)}button{background:var(--vscode-button-background);color:var(--vscode-button-foreground);border:0;padding:7px 16px;border-radius:5px;cursor:pointer}
  .note{color:var(--dim);font-size:11px;line-height:1.7}
  </style></head><body>
  <div class="note">选择后点「应用」，会写入插件配置与加载页补丁。<b>下次启动 Antigravity 生效</b>。</div>
  <h2>模板</h2><div class="grid">${build('模板', TEMPLATES, 'tpl')}</div>
  <h2>角色</h2><div class="grid">${build('角色', CHARACTERS, 'char')}</div>
  <h2>场景（仅 T4 生效）</h2><div class="grid">${build('场景', SCENES, 'scene')}</div>
  <div class="bar"><span class="cur" id="cur"></span><button id="apply">应用</button></div>
  <script>
  const state=${JSON.stringify(state)};
  function refresh(){
    document.querySelectorAll('.item').forEach(e=>e.classList.toggle('on', state[e.dataset.key]===e.dataset.code));
    document.getElementById('cur').textContent='当前 '+state.tpl+(state.char?' · '+state.char:'')+(state.scene?' · '+state.scene:'');
  }
  document.querySelectorAll('.item').forEach(e=>e.addEventListener('click',()=>{
    if(state[e.dataset.key]===e.dataset.code) state[e.dataset.key]=''; else state[e.dataset.key]=e.dataset.code;
    refresh();
  }));
  document.getElementById('apply').addEventListener('click',()=>vscode.postMessage({type:'apply',state}));
  refresh();
  <\/script></body></html>`;
}

let panel = null;

function openPanel(context) {
  if (panel) { panel.reveal(); panel.webview.html = htmlFor(readState()); return; }
  panel = vscode.window.createWebviewPanel(
    'agBootSwitcher', 'AG Boot · 启动动画切换',
    vscode.ViewColumn.One, { enableScripts: true, retainContextWhenHidden: true }
  );
  panel.webview.html = htmlFor(readState());
  panel.onDidDispose(() => { panel = null; }, null, context.subscriptions);
  panel.webview.onDidReceiveMessage(msg => {
    if (msg && msg.type === 'apply') {
      try {
        const patched = saveState(msg.state);
        vscode.window.showInformationMessage(
          patched ? '已保存，下次启动 Antigravity 生效' : '配置已保存，但未找到加载页补丁'
        );
      } catch (e) {
        vscode.window.showErrorMessage('保存失败: ' + e.message);
      }
    }
  }, null, context.subscriptions);
}

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('agBoot.openPanel', () => openPanel(context)),
    vscode.commands.registerCommand('agBoot.status', () => {
      const s = readState();
      vscode.window.showInformationMessage(
        `模板 ${s.tpl} · 角色 ${s.char || '无'} · 场景 ${s.scene || '无'}`
      );
    }),
    vscode.commands.registerCommand('agBoot.nextCharacter', () => {
      const s = readState();
      const i = CHARACTERS.findIndex(c => c[0] === s.char);
      s.char = CHARACTERS[(i + 1 + CHARACTERS.length) % CHARACTERS.length][0];
      try { saveState(s); vscode.window.showInformationMessage('角色已切换为 ' + s.char + '，下次启动生效'); }
      catch (e) { vscode.window.showErrorMessage('保存失败: ' + e.message); }
    })
  );

  const bar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 90);
  bar.text = '$(sparkles) AG Boot';
  bar.tooltip = '切换 Antigravity 启动动画';
  bar.command = 'agBoot.openPanel';
  bar.show();
  context.subscriptions.push(bar);
}

function deactivate() { if (panel) panel.dispose(); }

module.exports = { activate, deactivate };
