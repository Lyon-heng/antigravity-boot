'use strict';

/* ============================================================
   Antigravity Boot Plugin — 启动动画插件安装器
   参考 haoranyuan73-cell/antigravity-boot-animation 的 asar 补丁方案
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { execFileSync, spawn } = require('node:child_process');

const BLOCK_SIZE = 4 * 1024 * 1024;
const LOADING_START = '/* --- AG BOOT PLUGIN START --- */';
const LOADING_END   = '/* --- AG BOOT PLUGIN END --- */';
const LOADING_VERSION = '/* AG_BOOT_PLUGIN_V1 */';
const BACKUP_SUFFIX = '.bak-before-ag-boot-plugin';
const TARGET_FILE = 'dist/loadingOverlay.js';

function printHelp() {
  console.log([
    'Antigravity 启动动画插件',
    '',
    '用法:',
    '  node install.cjs [选项]',
    '',
    '选项:',
    '  --tpl <t1..t11>           选择模板（默认读 plugin.config.json）',
    '  --char <名称>             角色代号，如 b1_jiki / o5_armor',
    '  --scene <名称>            场景代号，如 sc2_roof',
    '  --config <json路径>       指定配置文件（默认 plugin.config.json）',
    '  --status                  查看当前安装状态',
    '  --uninstall               卸载补丁（保留备份）',
    '  --restore                 从 .bak 备份强制还原',
    '  --preview                 在浏览器里预览覆盖层',
    '  --asar <app.asar路径>     手动指定 asar 路径',
    '  --force-skip-running-check  跳过进程检查（仅离线测试）',
    '  -h, --help                本帮助',
  ].join('\n'));
}

function parseArgs(argv) {
  const opts = {
    tpl: '', char: '', scene: '', config: '', asar: '',
    uninstall: false, restore: false, status: false, preview: false,
    forceSkipRunningCheck: false, help: false,
  };
  const vals = { '--tpl': 'tpl', '--char': 'char', '--scene': 'scene', '--config': 'config', '--asar': 'asar' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--uninstall') opts.uninstall = true;
    else if (a === '--restore') opts.restore = true;
    else if (a === '--status') opts.status = true;
    else if (a === '--preview') opts.preview = true;
    else if (a === '--force-skip-running-check') opts.forceSkipRunningCheck = true;
    else if (vals[a] && argv[i + 1]) opts[vals[a]] = argv[++i];
    else if (a.startsWith('--') && a.includes('=')) {
      const eq = a.indexOf('=');
      const k = a.slice(0, eq), v = a.slice(eq + 1);
      if (vals[k]) opts[vals[k]] = v;
      else throw new Error('未知参数: ' + k);
    } else throw new Error('未知参数: ' + a + '（--help 查看用法）');
  }
  for (const k of ['tpl', 'char', 'scene']) {
    if (opts[k] && !/^[a-zA-Z0-9_-]+$/.test(opts[k])) throw new Error('--' + k + ' 只能用字母数字下划线横线');
  }
  return opts;
}

const stripExistingPatch = code =>
  code.replace(/\r?\n?\/\* --- AG BOOT PLUGIN START --- \*\/[\s\S]*?\/\* --- AG BOOT PLUGIN END --- \*\/\s*/g, '').trimEnd();

function getDefaultAsarPaths() {
  if (process.platform === 'win32') {
    const localApp = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    return [
      path.join(localApp, 'Programs', 'antigravity', 'resources', 'app.asar'),
      path.join(localApp, 'Programs', 'Antigravity', 'resources', 'app.asar'),
    ];
  }
  if (process.platform === 'darwin') {
    return ['/Applications/Antigravity.app/Contents/Resources/app.asar'];
  }
  return [
    '/opt/Antigravity/resources/app.asar',
    '/usr/lib/antigravity/resources/app.asar',
    path.join(os.homedir(), '.local', 'share', 'antigravity', 'resources', 'app.asar'),
  ];
}

function resolveAsarPath(explicitPath) {
  if (explicitPath) {
    const resolved = path.resolve(explicitPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`找不到指定的 app.asar: ${resolved}`);
    }
    return { asarPath: resolved, isCustomPath: true };
  }
  const candidates = getDefaultAsarPaths();
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return { asarPath: p, isCustomPath: false };
    }
  }
  throw new Error(
    `未在默认路径找到 app.asar，请使用 --asar <路径> 手动指定。\n尝试过的路径:\n  ${candidates.join('\n  ')}`
  );
}

function isAntigravityRunning() {
  if (process.platform === 'win32') {
    const script =
      "$ErrorActionPreference = 'Stop'; " +
      "[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false); " +
      "$items = @(Get-CimInstance Win32_Process -Filter \"Name = 'Antigravity.exe'\" -ErrorAction Stop | " +
      "Select-Object Name,CommandLine); ConvertTo-Json -InputObject $items -Compress";
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const out = execFileSync(ps, ['-NoProfile', '-NonInteractive', '-Command', script], {
      encoding: 'utf8',
      timeout: 10000,
      windowsHide: true,
    });
    const items = JSON.parse(out.replace(/^\uFEFF/, ''));
    return Array.isArray(items) && items.some(p => p && String(p.Name || '').toLowerCase() === 'antigravity.exe');
  }
  if (process.platform === 'darwin' || process.platform === 'linux') {
    try {
      execFileSync('pgrep', ['-f', 'Antigravity'], { stdio: 'ignore' });
      return true;
    } catch (_) {
      return false;
    }
  }
  return false;
}

function computeIntegrity(buf) {
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  const blocks = [];
  if (buf.length === 0) {
    blocks.push(crypto.createHash('sha256').update(Buffer.alloc(0)).digest('hex'));
  } else {
    for (let i = 0; i < buf.length; i += BLOCK_SIZE) {
      blocks.push(crypto.createHash('sha256').update(buf.subarray(i, i + BLOCK_SIZE)).digest('hex'));
    }
  }
  return { algorithm: 'SHA256', hash, blockSize: BLOCK_SIZE, blocks };
}

function patchAsarFile(sourceAsarPath, destAsarPath, targetRelPath, transformFn) {
  const data = fs.readFileSync(sourceAsarPath);
  if (data.length < 16 || data.readUInt32LE(0) !== 4) {
    throw new Error('无效的 ASAR 文件头');
  }
  const headerSize = data.readUInt32LE(4);
  const jsonSize = data.readUInt32LE(12);
  if (headerSize < 8 || jsonSize > headerSize - 8 || 8 + headerSize > data.length) {
    throw new Error('ASAR 文件头已损坏或截断');
  }
  const payloadStart = 8 + headerSize;
  const header = JSON.parse(data.subarray(16, 16 + jsonSize).toString('utf8'));

  const bodyChunks = [];
  let currentOffset = 0;
  let foundTarget = false;

  function processNode(node, prefix, inheritedUnpacked) {
    if (!node.files || typeof node.files !== 'object') {
      throw new Error('无效的 ASAR 目录结构');
    }
    for (const [name, entry] of Object.entries(node.files)) {
      if (!name || name === '.' || name === '..' || /[\\/]/.test(name)) {
        throw new Error(`不安全的 ASAR 路径: ${name}`);
      }
      const relPath = prefix ? `${prefix}/${name}` : name;
      const unpacked = Boolean(inheritedUnpacked || entry.unpacked);
      if (entry.files) {
        processNode(entry, relPath, unpacked);
      } else if (entry.link !== undefined || unpacked) {
        continue;
      } else {
        if (!Number.isSafeInteger(entry.size) || entry.size < 0) {
          throw new Error(`无效的文件大小: ${relPath}`);
        }
        const origOffset = Number(entry.offset);
        if (!/^\d+$/.test(String(entry.offset)) || !Number.isSafeInteger(origOffset) || origOffset + entry.size > data.length - payloadStart) {
          throw new Error(`无效的文件偏移: ${relPath}`);
        }
        let fileBuf = data.subarray(payloadStart + origOffset, payloadStart + origOffset + entry.size);
        if (relPath === targetRelPath) {
          foundTarget = true;
          const nextText = transformFn(fileBuf.toString('utf8'));
          new Function(nextText);
          fileBuf = Buffer.from(nextText, 'utf8');
          entry.size = fileBuf.length;
          entry.integrity = computeIntegrity(fileBuf);
        }
        entry.offset = String(currentOffset);
        bodyChunks.push(fileBuf);
        currentOffset += fileBuf.length;
      }
    }
  }

  processNode(header, '', false);
  if (!foundTarget) {
    throw new Error(`ASAR 中未找到目标文件: ${targetRelPath}`);
  }

  const newJsonBuf = Buffer.from(JSON.stringify(header), 'utf8');
  const newJsonSize = newJsonBuf.length;
  const alignedJsonSize = Math.ceil(newJsonSize / 4) * 4;
  const newHeaderSize2 = 4 + alignedJsonSize;
  const newHeaderSize = 4 + newHeaderSize2;

  const headerPre = Buffer.alloc(16 + alignedJsonSize);
  headerPre.writeUInt32LE(4, 0);
  headerPre.writeUInt32LE(newHeaderSize, 4);
  headerPre.writeUInt32LE(newHeaderSize2, 8);
  headerPre.writeUInt32LE(newJsonSize, 12);
  newJsonBuf.copy(headerPre, 16);

  fs.writeFileSync(destAsarPath, Buffer.concat([headerPre, ...bodyChunks]));
}


function buildLoadingPatchSnippet({ htmlPath, tpl, char, scene }) {
  const pluginDir = JSON.stringify(path.resolve(__dirname));
  const configPath = JSON.stringify(path.resolve(__dirname, 'plugin.config.json'));
  const query = { tpl: tpl || 't1' };
  if (char) query.char = char;
  if (scene) query.scene = scene;
  return `
${LOADING_START}
${LOADING_VERSION}
const __agBootFs = require('node:fs');
const __agBootHtml = ${JSON.stringify(htmlPath)};
const __agBootQuery = ${JSON.stringify(query)};
const __agBootPluginDir = ${pluginDir};
const __agBootConfigPath = ${configPath};
const __agBootPath = require('node:path');
let __agBootVideoPlayed = false;
let __agSwitcherRegistered = false;
let __agSwitcherWin = null;

/* 写回选择：改自身文件里的 __agBootQuery + 配置文件 */
function __agApplySwitch(tpl, char, scene) {
  try {
    const self = __filename;
    let code = __agBootFs.readFileSync(self, 'utf8');
    const q = { tpl: tpl || 't1' };
    if (char) q.char = char;
    if (scene) q.scene = scene;
    const next = code.replace(/const __agBootQuery = \\{[^}]*\\};/,
      'const __agBootQuery = ' + JSON.stringify(q) + ';');
    if (next === code) throw new Error('未找到 __agBootQuery');
    __agBootFs.writeFileSync(self, next);
    __agBootFs.writeFileSync(__agBootConfigPath, JSON.stringify(q, null, 2) + '\\n');
    return true;
  } catch (_) { return false; }
}

function __agOpenSwitcher(parent) {
  const BW = electron_1.BrowserWindow || (electron_1.default && electron_1.default.BrowserWindow);
  if (!BW) return;
  try {
    if (__agSwitcherWin && !__agSwitcherWin.isDestroyed()) { __agSwitcherWin.focus(); return; }
    const win = new BW({
      width: 820, height: 610, frame: false, resizable: false,
      parent: parent, show: true, title: 'AG Boot Switcher', backgroundColor: '#0a0e18',
      webPreferences: { nodeIntegration: false, contextIsolation: true }
    });
    __agSwitcherWin = win;
    win.webContents.on('page-title-updated', (_e, title) => {
      if (title === 'AG_SWITCH_CLOSE') { try { win.close(); } catch (_) {} return; }
      if (String(title).indexOf('AG_SWITCH|') === 0) {
        const parts = String(title).split('|');
        __agApplySwitch(parts[1] || '', parts[2] || '', parts[3] || '');
        setTimeout(() => { try { win.close(); } catch (_) {} }, 900);
      }
    });
    const q = {};
    Object.keys(__agBootQuery).forEach(k => { q[k] = __agBootQuery[k]; });
    win.loadFile(__agBootPath.join(__agBootPluginDir, 'switcher.html'), { query: q }).catch?.(() => {
      try { win.close(); } catch (_) {}
    });
  } catch (_) {}
}

const __agBoundWindows = new WeakSet();
function __agBindShortcut(win) {
  if (!win || __agBoundWindows.has(win)) return;
  __agBoundWindows.add(win);
  try {
    const wc = win.webContents;
    if (!wc || typeof wc.on !== 'function') return;
    wc.on('before-input-event', (_event, input) => {
      if (!input || input.type !== 'keyDown') return;
      if ((input.control || input.meta) && input.alt && input.shift &&
          String(input.key || '').toUpperCase() === 'B') {
        try { _event.preventDefault?.(); } catch (_) {}
        __agOpenSwitcher(win);
      }
    });
    win.once?.('closed', () => {
      try {
        if (__agSwitcherWin && !__agSwitcherWin.isDestroyed()) __agSwitcherWin.close();
      } catch (_) {}
    });
  } catch (_) {}
}
const __agOrigAttachLoadingOverlay = attachLoadingOverlay;

function __agAttachBootOverlay(win, foregroundColor, backgroundColor) {
  /* 原生标题栏与窗口底色在内容加载前先压暗，避免白色闪一下 */
  try { win.setBackgroundColor('#070a12'); } catch (_) {}
  try { win.setTitleBarOverlay?.({ color: '#070a12', symbolColor: '#cfe0ff', height: 32 }); } catch (_) {}
  /* 启动期间藏掉系统画的标题栏按钮（那块白底 DWM 画在子视图之上） */
  try { win.setWindowButtonVisibility?.(false); } catch (_) {}

  const view = new electron_1.WebContentsView({
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
      transparent: true,
    },
  });
  try { view.setBackgroundColor('#00000000'); } catch (_) {}
  win.contentView.addChildView(view);

  const updateBounds = () => {
    if (win.isDestroyed?.() || view.webContents?.isDestroyed?.()) return;
    const [cw, ch] = win.getContentSize();
    const [fw, fh] = win.getSize();
    const barH = Math.max(0, fh - ch);
    /* 向上延伸盖住原生标题栏，避免启动瞬间露出白条 */
    try {
      view.setBounds({ x: 0, y: -barH, width: cw, height: ch + barH });
    } catch (_) {
      view.setBounds({ x: 0, y: 0, width: cw, height: ch });
    }
  };
  updateBounds();
  win.on('resize', updateBounds);

  const hubContents = (0, utils_1.getHubWebContents)(win) ?? win.webContents;
  let cleanedUp = false;
  let hubLoaded = Boolean(
    hubContents &&
    typeof hubContents.isLoadingMainFrame === 'function' &&
    !hubContents.isLoadingMainFrame() &&
    typeof hubContents.getURL === 'function' &&
    hubContents.getURL()
  );
  let animDone = false;
  let hardTimer = null;

  const notifyHubReady = () => {
    if (cleanedUp || !hubLoaded || view.webContents?.isDestroyed?.()) return;
    try {
      view.webContents.executeJavaScript('window.__agHubReady && window.__agHubReady()')?.catch?.(() => {});
    } catch (_) {}
  };

  const cleanupOverlay = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    try { win.setWindowButtonVisibility?.(true); } catch (_) {}
    if (hardTimer) { clearTimeout(hardTimer); hardTimer = null; }
    try {
      hubContents?.off?.('did-finish-load', onHubFinishLoad);
      view.webContents?.off?.('did-finish-load', notifyHubReady);
      view.webContents?.off?.('page-title-updated', onTitleUpdated);
      view.webContents?.off?.('did-fail-load', onDidFailLoad);
    } catch (_) {}
    try {
      if (!win.isDestroyed?.()) {
        win.off?.('resize', updateBounds);
        win.contentView.removeChildView(view);
      }
    } catch (_) {}
    try { if (!view.webContents?.isDestroyed?.()) view.webContents.close?.(); } catch (_) {}
  };

  const fallbackToOriginal = () => {
    if (cleanedUp) return;
    const shouldFallback = !hubLoaded && !win.isDestroyed?.();
    cleanupOverlay();
    if (shouldFallback) {
      try { __agOrigAttachLoadingOverlay(win, foregroundColor, backgroundColor); } catch (_) {}
    }
  };

  const onHubFinishLoad = () => {
    hubLoaded = true;
    notifyHubReady();
    if (animDone) cleanupOverlay();
  };

  const onDidFailLoad = (_e, _c, _d, _u, isMainFrame) => {
    if (isMainFrame === false) return;
    if (hubLoaded) cleanupOverlay();
    else fallbackToOriginal();
  };

  const onTitleUpdated = (_e, title) => {
    if (title === '__AG_BOOT_SKIP__' || title === '__AG_BOOT_FAIL__') {
      animDone = true;
      if (hubLoaded) cleanupOverlay();
    }
  };

  hardTimer = setTimeout(() => {
    if (hubLoaded) cleanupOverlay();
    else fallbackToOriginal();
  }, 20000);
  if (!hubLoaded) hubContents?.once?.('did-finish-load', onHubFinishLoad);

  try {
    view.webContents.on('did-finish-load', notifyHubReady);
    view.webContents.on('page-title-updated', onTitleUpdated);
    view.webContents.on('did-fail-load', onDidFailLoad);
  } catch (_) {}
  win.once?.('closed', cleanupOverlay);

  try {
    const loadPromise = view.webContents.loadFile(__agBootHtml, { query: __agBootQuery });
    if (loadPromise && typeof loadPromise.catch === 'function') {
      loadPromise.catch(() => {
        if (cleanedUp) return;
        if (hubLoaded) cleanupOverlay();
        else fallbackToOriginal();
      });
    }
  } catch (_) { fallbackToOriginal(); }
}

function __agPatchedAttachLoadingOverlay(win, foregroundColor, backgroundColor) {
  try { __agBindShortcut(win); } catch (_) {}
  try {
    if (!__agBootVideoPlayed && __agBootFs.existsSync(__agBootHtml)) {
      __agBootVideoPlayed = true;
      return __agAttachBootOverlay(win, foregroundColor, backgroundColor);
    }
  } catch (_) {}
  return __agOrigAttachLoadingOverlay(win, foregroundColor, backgroundColor);
}

exports.attachLoadingOverlay = __agPatchedAttachLoadingOverlay;
${LOADING_END}
`;
}


function readConfig(file) {
  if (!fs.existsSync(file)) return {};
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { throw new Error('配置文件解析失败 ' + file + ': ' + e.message); }
}

function getUnpackedCandidates() {
  if (process.platform === 'win32') {
    const localApp = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    return [
      path.join(localApp, 'Programs', 'antigravity', 'resources', 'app', TARGET_FILE),
      path.join(localApp, 'Programs', 'Antigravity', 'resources', 'app', TARGET_FILE),
    ];
  }
  if (process.platform === 'darwin') {
    return ['/Applications/Antigravity.app/Contents/Resources/app/' + TARGET_FILE];
  }
  return [
    '/opt/Antigravity/resources/app/' + TARGET_FILE,
    '/usr/lib/antigravity/resources/app/' + TARGET_FILE,
    path.join(os.homedir(), '.local', 'share', 'antigravity', 'resources', 'app', TARGET_FILE),
  ];
}

function resolveTarget(explicitAsar) {
  if (explicitAsar) {
    const p = path.resolve(explicitAsar);
    if (!fs.existsSync(p)) throw new Error('找不到指定的 app.asar: ' + p);
    return { mode: 'asar', path: p, backup: p + BACKUP_SUFFIX, custom: true };
  }
  for (const p of getDefaultAsarPaths()) {
    if (fs.existsSync(p)) return { mode: 'asar', path: p, backup: p + BACKUP_SUFFIX, custom: false };
  }
  for (const p of getUnpackedCandidates()) {
    if (fs.existsSync(p)) return { mode: 'dir', path: p, backup: p + BACKUP_SUFFIX, custom: false };
  }
  throw new Error(
    '找不到 Antigravity 的 app.asar 或解包目录，请用 --asar 手动指定。\n' +
    '也检查过这些解包路径:\n  ' + getUnpackedCandidates().join('\n  ')
  );
}

function isPatched(target) {
  if (target.mode === 'dir') {
    return fs.readFileSync(target.path, 'utf8').includes('AG_BOOT_PLUGIN_V1');
  }
  const data = fs.readFileSync(target.path);
  const headerSize = data.readUInt32LE(4);
  const jsonSize = data.readUInt32LE(12);
  const header = JSON.parse(data.subarray(16, 16 + jsonSize).toString('utf8'));
  const payloadStart = 8 + headerSize;
  let found = false;
  function walk(node) {
    for (const entry of Object.values(node.files || {})) {
      if (entry.files) walk(entry);
      else if (!entry.unpacked && entry.link === undefined && Number.isSafeInteger(entry.size)) {
        const buf = data.subarray(payloadStart + Number(entry.offset), payloadStart + Number(entry.offset) + entry.size);
        if (buf.includes(Buffer.from('AG_BOOT_PLUGIN_V1'))) found = true;
      }
    }
  }
  walk(header);
  return found;
}

function applyPatch(target, transform) {
  const tempPath = target.path + '.tmp-' + process.pid + '-' + Date.now();
  try {
    if (target.mode === 'asar') {
      patchAsarFile(target.path, tempPath, TARGET_FILE, transform);
    } else {
      const next = transform(fs.readFileSync(target.path, 'utf8'));
      new Function(next);              // 写盘前做语法校验
      fs.writeFileSync(tempPath, next, 'utf8');
    }
    fs.renameSync(tempPath, target.path);
  } finally {
    if (fs.existsSync(tempPath)) { try { fs.unlinkSync(tempPath); } catch (_) {} }
  }
}

function preview(htmlPath, tpl, char, scene) {
  const q = ['demo=1', 'tpl=' + encodeURIComponent(tpl || 't1')];
  if (char) q.push('char=' + encodeURIComponent(char));
  if (scene) q.push('scene=' + encodeURIComponent(scene));
  const url = 'file:///' + htmlPath.replace(/\\/g, '/') + '?' + q.join('&');
  console.log('预览地址:', url);
  try {
    if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' });
    else if (process.platform === 'darwin') spawn('open', [url], { stdio: 'ignore' });
    else spawn('xdg-open', [url], { stdio: 'ignore' });
  } catch (_) { console.log('请手动复制到浏览器打开。'); }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) { printHelp(); return; }

  const htmlPath = path.resolve(__dirname, 'boot-overlay.html');
  const cfgPath = path.resolve(__dirname, opts.config || 'plugin.config.json');
  const cfg = readConfig(cfgPath);
  const tpl = opts.tpl || cfg.tpl || 't1';
  const char = opts.char || cfg.char || '';
  const scene = opts.scene || cfg.scene || '';

  if (opts.preview) { preview(htmlPath, tpl, char, scene); return; }

  const target = resolveTarget(opts.asar);

  if (opts.status) {
    console.log('目标:', target.path);
    console.log('模式:', target.mode === 'asar' ? 'asar 补丁' : '解包目录');
    console.log('补丁状态:', isPatched(target) ? '已安装' : '未安装');
    console.log('备份存在:', fs.existsSync(target.backup) ? '是' : '否');
    console.log('当前配置:', JSON.stringify({ tpl, char, scene }));
    return;
  }

  if (!target.custom && !opts.forceSkipRunningCheck && isAntigravityRunning()) {
    throw new Error('检测到 Antigravity 正在运行，请先彻底退出（Ctrl+Q）后再安装/卸载。');
  }

  if (opts.restore) {
    if (!fs.existsSync(target.backup)) throw new Error('找不到备份: ' + target.backup);
    fs.copyFileSync(target.backup, target.path);
    console.log('已从备份还原原始文件');
    return;
  }

  if (opts.uninstall) {
    applyPatch(target, raw => stripExistingPatch(raw) + '\n');
    console.log('已卸载启动动画补丁，下次启动恢复原版加载界面。');
    return;
  }

  if (!fs.existsSync(htmlPath)) throw new Error('缺少文件: ' + htmlPath);
  const tplFile = path.resolve(__dirname, tpl + '.html');
  if (!fs.existsSync(tplFile)) throw new Error('找不到模板: ' + tplFile);
  if (char && !fs.existsSync(path.resolve(__dirname, 'assets', 'outfits', char + '.png'))) {
    throw new Error('找不到角色素材: ' + char);
  }
  if (scene && !fs.existsSync(path.resolve(__dirname, 'assets', 'scenes', scene + '.png'))) {
    throw new Error('找不到场景素材: ' + scene);
  }

  if (!fs.existsSync(target.backup)) {
    fs.copyFileSync(target.path, target.backup);
    console.log('已创建原始备份:', target.backup);
  } else {
    console.log('使用已有备份:', target.backup);
  }

  applyPatch(target, raw => {
    const cleaned = stripExistingPatch(raw);
    if (!cleaned.includes('attachLoadingOverlay')) {
      throw new Error(TARGET_FILE + ' 中未找到 attachLoadingOverlay，当前客户端版本可能不兼容。');
    }
    return cleaned + buildLoadingPatchSnippet({ htmlPath, tpl, char, scene });
  });

  fs.writeFileSync(cfgPath, JSON.stringify({ tpl, char, scene }, null, 2) + '\n');
  console.log('安装成功！模板:', tpl, char ? '| 角色: ' + char : '', scene ? '| 场景: ' + scene : '');
  console.log('请彻底退出 Antigravity 后重新启动。');
  console.log('还原命令: node install.cjs --restore');
}

try { main(); } catch (err) { console.error('[错误] ' + err.message); process.exitCode = 1; }
