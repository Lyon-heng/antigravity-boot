/* 用 CDP 批量截图：一个浏览器实例跑完所有帧，避免每帧重启 Chrome */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
const PROFILE = path.join(os.tmpdir(), 'ag-promo-profile');
const W = 1920, H = 1080;

/* stills.json 里写相对路径即可，这里统一转成 file:// URL */
const toUrl = u => /^[a-z][a-z0-9+.-]*:/i.test(u) ? u : pathToFileURL(path.resolve(u)).href;

const sleep = ms => new Promise(r => setTimeout(r, ms));

function launch() {
  return spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--disable-lcd-text',
    `--window-size=${W},${H}`, `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`, '--allow-file-access-from-files', 'about:blank',
  ], { stdio: 'ignore' });
}

async function waitDevtools() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) return await r.json();
    } catch (_) {}
    await sleep(150);
  }
  throw new Error('DevTools 端口没起来');
}

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map();
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id);
        this.pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      }
    });
  }
  send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }
}

async function connect() {
  const info = await waitDevtools();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  return new CDP(ws);
}

async function openPage(cdp, url, vw = W, vh = H, dsf = 1) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride',
    { width: vw, height: vh, deviceScaleFactor: dsf, mobile: false }, sessionId);
  await cdp.send('Page.navigate', { url }, sessionId);
  return sessionId;
}

async function evalIn(cdp, sessionId, expression) {
  const r = await cdp.send('Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.result && r.result.description || ''));
  return r.result.value;
}

async function waitReady(cdp, sessionId, timeout = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await evalIn(cdp, sessionId, '!!window.__ready')) return; } catch (_) {}
    await sleep(100);
  }
  throw new Error('页面 __ready 超时');
}

async function waitLoad(cdp, sessionId, timeout = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try {
      if (await evalIn(cdp, sessionId, "document.readyState === 'complete'")) return;
    } catch (_) {}
    await sleep(80);
  }
  throw new Error('页面加载超时');
}

async function shot(cdp, sessionId, out) {
  const { data } = await cdp.send('Page.captureScreenshot',
    { format: 'png', fromSurface: true, captureBeyondViewport: false }, sessionId);
  fs.writeFileSync(out, Buffer.from(data, 'base64'));
}

async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  const chrome = launch();
  const cdp = await connect();
  try {
    if (mode === 'stills') {
      const list = JSON.parse(fs.readFileSync(path.resolve('promo/stills.json'), 'utf8'));
      const sessionId = await openPage(cdp, 'about:blank');
      for (const item of list) {
        await cdp.send('Page.navigate', { url: toUrl(item.url) }, sessionId);
        await waitLoad(cdp, sessionId);
        await sleep(item.delay ?? 400);
        /* 去掉模板自带的调试控制条，宣传片里不能出现 */
        await evalIn(cdp, sessionId, "(function(){var b=document.querySelector('.bootctl');if(b)b.remove();return 1})()");
        await shot(cdp, sessionId, item.out);
        console.log('shot', path.basename(item.out));
      }
    } else if (mode === 'frames') {
      const [url, fps, seconds, outDir] = rest;
      fs.mkdirSync(outDir, { recursive: true });
      const sessionId = await openPage(cdp, url);
      await waitReady(cdp, sessionId);
      const total = Math.round(parseFloat(seconds) * parseFloat(fps));
      for (let i = 0; i < total; i++) {
        const t = i / parseFloat(fps);
        await evalIn(cdp, sessionId, `window.renderAt(${t.toFixed(4)})`);
        await shot(cdp, sessionId, path.join(outDir, 'f' + String(i).padStart(4, '0') + '.png'));
        if (i % 30 === 0) console.log('frame', i, '/', total);
      }
      console.log('done', total, 'frames');
    } else if (mode === 'seq') {
      /* 驱动模板的 B.t 逐帧截图：一次加载，等价于原速播放 */
      const [url, fps, seconds, outDir] = rest;
      fs.mkdirSync(outDir, { recursive: true });
      const sessionId = await openPage(cdp, url);
      await waitLoad(cdp, sessionId);
      await sleep(500);
      await evalIn(cdp, sessionId, "(function(){var b=document.querySelector('.bootctl');if(b)b.remove();return 1})()");
      const total = Math.round(parseFloat(seconds) * parseFloat(fps));
      for (let i = 0; i < total; i++) {
        const t = i / parseFloat(fps);
        await evalIn(cdp, sessionId,
          `B.t=${t.toFixed(4)};new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
        await shot(cdp, sessionId, path.join(outDir, 's' + String(i).padStart(4, '0') + '.png'));
        if (i % 24 === 0) console.log('seq', i, '/', total);
      }
      console.log('seq done', total);
    } else if (mode === 'panels') {
      /* 切换面板两态：t3 选中 / t11 选中 */
      const sessionId = await openPage(cdp, 'about:blank', 820, 610, 2);
      const jobs = [
        ['?tpl=t3', 'promo/assets/panel-a.png'],
        ['?tpl=t11', 'promo/assets/panel-b.png'],
        ['?tab=scene&scene=sc4_moon', 'promo/assets/panel-d.png'],
      ];
      for (const [qs, out] of jobs) {
        const url = pathToFileURL(path.resolve('switcher.html')).href + qs;
        await cdp.send('Page.navigate', { url }, sessionId);
        await waitLoad(cdp, sessionId);
        await sleep(4600);
        await shot(cdp, sessionId, out);
        console.log('panel', qs);
      }
    } else {
      throw new Error('用法: shoot.cjs stills | seq <url> <fps> <seconds> <dir> | panels | frames ...');
    }
  } finally {
    try { chrome.kill(); } catch (_) {}
  }
}

main().catch(e => { console.error('FAIL', e.message); process.exit(1); });
