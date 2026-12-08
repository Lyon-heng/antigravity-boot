/* ==========================================================
   PORTAL — 星门过渡：遮罩内露出"真实界面"，再扩张全屏
   共用：模拟界面 MockUI + 各类门的形状计算
   ========================================================== */
(function () {
  const P = {};

  /* ---------- 模拟的 Antigravity 界面 ---------- */
  const CODE = [
    ['.kw', 'import', '.pl', ' { ast }', '.pl', ' from ', '.st', "'./core'"],
    ['.kw', 'export', '.kw', ' function', '.fn', ' boot', '.pl', '() {'],
    ['.pl', '  const', '.va', ' g', '.pl', ' = ', '.fn', 'gravity', '.pl', '('],
    ['.pl', '    ', '.va', 'inertia', '.pl', ': ', '.nu', '0', '.pl', ','],
    ['.pl', '    ', '.va', 'drag', '.pl', ': ', '.st', "'none'"],
    ['.pl', '  )'],
    ['.pl', '  ', '.kw', 'return', '.pl', ' ', '.fn', 'launch', '.pl', '('],
    ['.pl', '    ', '.st', "'antigravity'", '.pl', ', ', '.va', 'g'],
    ['.pl', '  )'],
    ['.pl', '}'],
    [],
    ['.cm', '// where gravity loses its argument'],
    ['.kw', 'export', '.kw', ' const', '.va', ' horizon', '.pl', ' ='],
    ['.pl', '  ', '.fn', 'rewrite', '.pl', '({'],
    ['.pl', '    ', '.va', 'up', '.pl', ': ', '.st', "'relative'", '.pl', ','],
    ['.pl', '    ', '.va', 'down', '.pl', ': ', '.st', "'optional'"],
    ['.pl', '  })'],
    [],
    ['.kw', 'function', '.fn', ' rewrite', '.pl', '('],
    ['.pl', '  ', '.va', 'frame', '.pl', ': ', '.fn', 'Frame'],
    ['.pl', ') {'],
    ['.pl', '  ', '.kw', 'if', '.pl', ' (', '.va', 'frame', '.pl', '.', '.va', 'g', '.pl', ' > ', '.nu', '0', '.pl', ')'],
    ['.pl', '    ', '.kw', 'return', '.pl', ' ', '.fn', 'float', '.pl', '(', '.va', 'frame', '.pl', ')'],
    ['.pl', '  ', '.kw', 'return', '.pl', ' ', '.va', 'frame'],
    ['.pl', '}'],
  ];
  const CW = [.5, .34, .44, .28, .36, .12, .38, .46, .16, .1, 0, .62, .34, .22, .3, .26, .14, 0, .26, .28, .1, .44, .32, .12, .08].map(v => v * .5);

  P.MockUI = function (host) {
    const files = ['src', 'core', 'index.ts', 'portal.tsx', 'README.md'];
    const lines = CODE.map((seg, i) => {
      let inner = '';
      for (let s = 0; s < seg.length; s += 2) {
        const w = (CW[i] || .3) * (0.6 + ((i * 7 + s) % 5) * .22);
        inner += `<i class="${seg[s].slice(1)}" style="width:${(w * 100).toFixed(1)}%"></i>`;
      }
      return `<div class="mu-ln"><b>${i + 1}</b><span>${inner}</span></div>`;
    }).join('');

    host.innerHTML = `
      <div class="mu">
        <div class="mu-top">
          <div class="mu-dots"><i></i><i></i><i></i></div>
          <div class="mu-tab">core.ts — antigravity</div>
          <div class="mu-tab dim">portal.tsx</div>
        </div>
        <div class="mu-main">
          <div class="mu-act"><i class="on"></i><i></i><i></i><i></i><i></i></div>
          <div class="mu-side">
            <div class="mu-cap">EXPLORER</div>
            ${files.map((f, i) => `<div class="mu-fi" style="--i:${i}"><em></em>${f}</div>`).join('')}
            <div class="mu-cap" style="margin-top:2.2vmin">AGENT</div>
            <div class="mu-fi dim"><em></em>workspace scan</div>
            <div class="mu-fi dim"><em></em>context ready</div>
          </div>
          <div class="mu-ed">
            <div class="mu-tabs"><span class="on">core.ts</span><span>portal.tsx</span></div>
            <div class="mu-code">${lines}</div>
          </div>
          <div class="mu-chat">
            <div class="mu-cap">AGENT</div>
            <div class="mu-bub">Gravity is optional.<br>Shall we rewrite the horizon?</div>
            <div class="mu-bub me">yes.</div>
            <div class="mu-bub typing"><i></i><i></i><i></i></div>
            <div class="mu-input"><span>Ask anything…</span></div>
          </div>
        </div>
        <div class="mu-status"><span>◈ antigravity</span><span>main</span><span style="margin-left:auto">UTF-8 · TS · ⌘</span></div>
      </div>`;
  };

  P.CSS = `
  .portal{position:fixed;inset:0;z-index:5;will-change:clip-path;overflow:hidden}
  body.plugin .mu{visibility:hidden}
  body.plugin .win{box-shadow:none;border-color:transparent}
  .mu{position:absolute;inset:0;display:flex;flex-direction:column;
    background:#0a0d13;color:#c6d2e6;font:400 1.05vmin/1.5 "Inter",system-ui,sans-serif;
    letter-spacing:.01em}
  .mu-top{display:flex;align-items:center;gap:1.2vmin;padding:0 1.6vmin;height:4.4vmin;
    background:#0e1219;border-bottom:1px solid #1a2130}
  .mu-dots{display:flex;gap:.7vmin}
  .mu-dots i{width:1.1vmin;height:1.1vmin;border-radius:50%;background:#2c3446}
  .mu-dots i:nth-child(1){background:#3a4457}
  .mu-tab{font-size:1.05vmin;color:#8fa0bb;padding:.5vmin 1.2vmin;border-radius:.5vmin;background:#131822}
  .mu-tab.dim{background:transparent;color:#4e5a70}
  .mu-main{flex:1;display:flex;min-height:0}
  .mu-act{width:4.2vmin;background:#0c1017;border-right:1px solid #171d29;
    display:flex;flex-direction:column;align-items:center;gap:1.6vmin;padding:1.6vmin 0}
  .mu-act i{width:1.5vmin;height:1.5vmin;border-radius:.35vmin;background:#242c3c}
  .mu-act i.on{background:#5b7cff;box-shadow:0 0 1.4vmin rgba(91,124,255,.8)}
  .mu-side{width:22vmin;background:#0c1017;border-right:1px solid #171d29;padding:1.6vmin 0;overflow:hidden}
  .mu-cap{font-size:.92vmin;letter-spacing:.18em;color:#48536a;padding:0 1.6vmin;margin-bottom:1vmin}
  .mu-fi{display:flex;align-items:center;gap:.8vmin;font-size:1.02vmin;color:#8c9ab3;
    padding:.55vmin 1.6vmin;opacity:.95}
  .mu-fi.dim{color:#4e5a70}
  .mu-fi em{width:.85vmin;height:.85vmin;border-radius:.15vmin;background:#38445c;display:block}
  .mu-ed{flex:1;display:flex;flex-direction:column;min-width:0;background:#0a0d13}
  .mu-tabs{display:flex;gap:.2vmin;background:#0c1017;border-bottom:1px solid #171d29;height:3.4vmin;align-items:stretch}
  .mu-tabs span{display:flex;align-items:center;padding:0 1.6vmin;font-size:1vmin;color:#4e5a70}
  .mu-tabs span.on{background:#0a0d13;color:#a8b8d2;border-top:1px solid #5b7cff}
  .mu-code{padding:1.4vmin 0;flex:1;overflow:hidden}
  .mu-ln{display:flex;align-items:center;height:1.85vmin;font-family:ui-monospace,"SF Mono",Consolas,monospace}
  .mu-ln b{width:4.2vmin;text-align:right;padding-right:1.6vmin;font-size:.95vmin;color:#333c4e;font-weight:400}
  .mu-ln span{display:flex;gap:.55vmin;flex:1}
  .mu-ln i{height:.95vmin;border-radius:.2vmin;display:block;background:#39445a}
  .mu-ln i.kw{background:#c792ea}.mu-ln i.fn{background:#82aaff}
  .mu-ln i.va{background:#a8c7ff}.mu-ln i.st{background:#c3e88d}
  .mu-ln i.nu{background:#f78c6c}.mu-ln i.pl{background:#55607a}
  .mu-ln i.cm{background:#3d4759}
  .mu-chat{width:26vmin;background:#0c1017;border-left:1px solid #171d29;padding:1.6vmin;display:flex;flex-direction:column;gap:1.2vmin}
  .mu-bub{background:#131a26;border:1px solid #1c2536;border-radius:.8vmin;padding:1vmin 1.2vmin;
    font-size:1.02vmin;line-height:1.65;color:#9fb0ca}
  .mu-bub.me{background:#1a2a4d;border-color:#26407a;color:#cfe0ff;align-self:flex-end}
  .mu-bub.typing{display:flex;gap:.5vmin;width:7vmin}
  .mu-bub.typing i{width:.8vmin;height:.8vmin;border-radius:50%;background:#4a6bb5;animation:mu-t 1.1s infinite}
  .mu-bub.typing i:nth-child(2){animation-delay:.15s}
  .mu-bub.typing i:nth-child(3){animation-delay:.3s}
  @keyframes mu-t{0%,60%,100%{opacity:.25}30%{opacity:1}}
  .mu-input{margin-top:auto;border:1px solid #1c2536;border-radius:.8vmin;padding:1vmin 1.2vmin;
    font-size:1vmin;color:#3f4a5e;background:#0e131c}
  .mu-status{height:3vmin;display:flex;align-items:center;gap:2vmin;padding:0 1.6vmin;
    background:#0e1219;border-top:1px solid #171d29;font-size:.92vmin;color:#48536a}
  `;

  /* ---------- 形状 ---------- */
  // 圆形
  P.circle = (k, w, h, o = {}) => {
    const cx = o.cx ?? .5, cy = o.cy ?? .5;
    const maxR = Math.hypot(Math.max(cx, 1 - cx) * w, Math.max(cy, 1 - cy) * h) * 1.02;
    return `circle(${(k * maxR).toFixed(1)}px at ${(cx * 100).toFixed(2)}% ${(cy * 100).toFixed(2)}%)`;
  };

  // 竖向裂隙 → 圆角矩形
  P.slit = (k, w, h, o = {}) => {
    const cx = o.cx ?? .5, cy = o.cy ?? .5;
    const wid = (o.minW ?? .004) + k * k * 1.15;
    const hei = (o.minH ?? .28) + Math.min(1, k * 2.4) * 1.6;
    const l = cx - wid / 2, r = cx + wid / 2;
    const t = Math.max(-.4, cy - hei / 2), b = cy + hei / 2;
    const inset = `inset(${(t * 100).toFixed(2)}% ${((1 - r) * 100).toFixed(2)}% ${((1 - b) * 100).toFixed(2)}% ${(l * 100).toFixed(2)}% round ${(k * 3).toFixed(1)}vmin)`;
    return inset;
  };

  // 光圈：n 边多边形，随 k 放大并旋转
  P.iris = (k, w, h, o = {}) => {
    const cx = o.cx ?? .5, cy = o.cy ?? .5, n = o.n ?? 8;
    const R = (o.minR ?? 0) + k * 1.9;
    const rot = (o.rot ?? .18) * (1 - k);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = rot + i / n * Math.PI * 2;
      const rr = R * (i % 2 ? (o.jag ?? 1) : 1);
      pts.push(`${((cx + Math.cos(a) * rr * 1.1) * 100).toFixed(2)}% ${((cy + Math.sin(a) * rr * 1.1) * 100).toFixed(2)}%`);
    }
    return `polygon(${pts.join(',')})`;
  };

  // 四芒星
  P.star = (k, w, h, o = {}) => {
    const cx = o.cx ?? .5, cy = o.cy ?? .5;
    const R = (o.minR ?? .02) + k * 1.7;
    const pts = [];
    const N = 4;
    for (let i = 0; i < N * 2; i++) {
      const a = i / (N * 2) * Math.PI * 2 - Math.PI / 2;
      const rr = (i % 2 === 0 ? R : R * .22);
      pts.push(`${((cx + Math.cos(a) * rr) * 100).toFixed(2)}% ${((cy + Math.sin(a) * rr * (o.squash ?? 1)) * 100).toFixed(2)}%`);
    }
    return `polygon(${pts.join(',')})`;
  };

  /* 门的边缘辉光：按形状画一圈 */
  P.rim = (ctx, shape, k, w, h, color = '#a8ccff', alpha = 1) => {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * .8;
    ctx.shadowBlur = 26;
    ctx.shadowColor = color;
    ctx.lineWidth = 2;
    if (shape === 'circle') {
      const cx = w * .5, cy = h * .5;
      const maxR = Math.hypot(w * .5, h * .5) * 1.02;
      ctx.beginPath(); ctx.arc(cx, cy, k * maxR, 0, 7); ctx.stroke();
    }
    ctx.restore();
  };

  window.P = P;
})();
