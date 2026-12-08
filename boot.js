/* ==========================================================
   ANTIGRAVITY BOOT — 共用动效引擎
   canvas 粒子 + 时间轴 + 四芒星绘制 + 播放控制
   ========================================================== */
(function () {
  const B = {
    w: 0, h: 0, dpr: 1, t: 0, playing: true, speed: 1,
    loop: !location.search.includes('once=1'),
    onFrame: null, duration: 6.4, holdEnd: 1.2,
    canvas: null, ctx: null,
  };

  B.ease = {
    out: t => 1 - Math.pow(1 - t, 3),
    inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    outQuint: t => 1 - Math.pow(1 - t, 5),
    outExpo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
    inOutExpo: t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5
      ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
  };
  B.clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  B.map = (v, a, b, c = 0, d = 1) => B.clamp((v - a) / (b - a)) * (d - c) + c;
  B.seg = (t, a, b, ease) => {
    const x = B.clamp((t - a) / (b - a));
    return ease ? ease(x) : x;
  };
  B.lerp = (a, b, k) => a + (b - a) * k;

  /* ---- 四芒星 (Gemini spark) ---- */
  B.starPath = (ctx, cx, cy, r, spin = 0, squash = 1) => {
    const k = r * 0.16;
    ctx.save();
    ctx.translate(cx, cy);
    if (spin) ctx.rotate(spin);
    if (squash !== 1) ctx.scale(1, squash);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.bezierCurveTo(k, -k, k, -k, r, 0);
    ctx.bezierCurveTo(k, k, k, k, 0, r);
    ctx.bezierCurveTo(-k, k, -k, k, -r, 0);
    ctx.bezierCurveTo(-k, -k, -k, -k, 0, -r);
    ctx.closePath();
    ctx.restore();
  };

  /* ---- 粒子场 ---- */
  B.Stars = function (n, opt = {}) {
    const o = Object.assign({ up: false, minR: .4, maxR: 1.7, speed: 6, alpha: .9 }, opt);
    const arr = [];
    for (let i = 0; i < n; i++) arr.push(B.mkStar(o, true));
    return {
      list: arr,
      update(dt, t) {
        for (const s of arr) {
          s.y += (o.up ? -1 : 1) * s.v * dt * (o.up ? 1 : 1);
          s.x += s.dx * dt;
          if (s.y < -20) { s.y = B.h + 20; s.x = Math.random() * B.w; }
          if (s.y > B.h + 20) { s.y = -20; s.x = Math.random() * B.w; }
          if (s.x < -20) s.x = B.w + 20;
          if (s.x > B.w + 20) s.x = -20;
        }
      },
      draw(ctx, t, mult = 1) {
        for (const s of arr) {
          const tw = 0.55 + 0.45 * Math.sin(t * s.f + s.p);
          ctx.globalAlpha = s.a * tw * mult;
          ctx.fillStyle = s.c;
          if (s.r > 1.2) {
            ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
          } else {
            ctx.fillRect(s.x, s.y, s.r, s.r);
          }
        }
        ctx.globalAlpha = 1;
      },
    };
  };
  B.mkStar = (o, rand) => ({
    x: rand ? Math.random() * B.w : 0,
    y: rand ? Math.random() * B.h : 0,
    r: B.lerp(o.minR, o.maxR, Math.random()),
    v: B.lerp(o.speed * .3, o.speed, Math.random()),
    dx: (Math.random() - .5) * 4,
    a: B.lerp(.25, o.alpha, Math.random()),
    f: B.lerp(.6, 2.4, Math.random()),
    p: Math.random() * 7,
    c: Math.random() < .2 ? '#a9c8ff' : (Math.random() < .35 ? '#d9c4ff' : '#ffffff'),
  });

  /* ---- 火花爆发 ---- */
  B.Sparks = function (x, y, n = 40, opt = {}) {
    const o = Object.assign({ spd: 260, life: 1.1, size: 1.6, color: '#cfe3ff' }, opt);
    const ps = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = o.spd * (.25 + Math.random() * .75);
      ps.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: o.life * (.5 + Math.random() * .7), age: 0, s: o.size * (.4 + Math.random()) });
    }
    return {
      ps,
      update(dt) {
        for (const p of ps) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .975; p.vy *= .975; p.vy += 12 * dt; }
        return ps.some(p => p.age < p.l);
      },
      draw(ctx) {
        for (const p of ps) {
          const k = 1 - p.age / p.l;
          if (k <= 0) continue;
          ctx.globalAlpha = k * .95;
          ctx.fillStyle = o.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.s * k, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
      },
    };
  };

  /* ---- 光环 ---- */
  B.ring = (ctx, cx, cy, r, alpha, color = '#9ec5ff', w = 1.2) => {
    if (alpha <= 0 || r <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    ctx.restore();
  };

  /* ---- 舞台 ---- */
  B.init = function (opts = {}) {
    B.duration = opts.duration || 6.4;
    const fp = new URLSearchParams(location.search);
    B.plugin = fp.get('plugin') === '1';
    if (B.plugin) {
      B.loop = false;
      document.body.classList.add('plugin');
    }
    if (fp.has('freeze')) { B.t = parseFloat(fp.get('freeze')) || 0; B.playing = false; B.loop = false; }
    const cv = document.createElement('canvas');
    cv.id = 'bgfx';
    document.body.insertBefore(cv, document.body.firstChild);
    B.canvas = cv; B.ctx = cv.getContext('2d');
    B.resize();
    addEventListener('resize', B.resize);
    let last = performance.now(), acc = 0;
    const tick = now => {
      const raw = Math.min(.05, (now - last) / 1000); last = now;
      if (B.playing) B.t += raw * B.speed;
      if (B.t > B.duration + B.holdEnd) {
        if (B.loop) B.t = 0;
        else {
          B.playing = false; B.t = B.duration + B.holdEnd;
          if (B.plugin && !B._signalled) {
            B._signalled = true;
            try { parent.postMessage({ type: 'ag-boot-done' }, '*'); } catch (_) {}
          }
        }
      }
      B.ctx.setTransform(B.dpr, 0, 0, B.dpr, 0, 0);
      B.ctx.clearRect(0, 0, B.w, B.h);
      if (B.onFrame) B.onFrame(B.t, B.ctx, B.w, B.h, raw);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    if (!B.plugin) B.controls();
    return B;
  };
  B.resize = () => {
    B.dpr = Math.min(2, devicePixelRatio || 1);
    B.w = innerWidth; B.h = innerHeight;
    B.canvas.width = B.w * B.dpr; B.canvas.height = B.h * B.dpr;
    B.canvas.style.width = B.w + 'px'; B.canvas.style.height = B.h + 'px';
  };
  B.replay = () => { B.t = 0; B.playing = true; };

  /* ---- 控制条 ---- */
  B.controls = function () {
    const bar = document.createElement('div');
    bar.className = 'bootctl';
    bar.innerHTML = `<button data-a="replay">重播</button>
      <button data-a="pause">暂停</button>
      <span class="hint">按 ESC 跳过</span>`;
    document.body.appendChild(bar);
    bar.addEventListener('click', e => {
      const a = e.target.dataset.a;
      if (a === 'replay') B.replay();
      if (a === 'pause') { B.playing = !B.playing; e.target.textContent = B.playing ? '暂停' : '播放'; }
    });
    addEventListener('keydown', e => { if (e.key === 'Escape') B.finish(); });
    let hide;
    const show = () => { bar.classList.add('on'); clearTimeout(hide); hide = setTimeout(() => bar.classList.remove('on'), 2200); };
    addEventListener('mousemove', show); show();
  };
  B.finish = function () {
    B.playing = false;
    document.body.classList.add('skipped');
    if (window.__onBootFinish) window.__onBootFinish();
  };

  /* ---- 角色变体：?char=o5_armor ---- */
  B.charInfo = function () {
    const c = new URLSearchParams(location.search).get('char');
    if (!c) return null;
    return { color: `assets/outfits/${c}.png`, name: c };
  };

  window.B = B;
})();
