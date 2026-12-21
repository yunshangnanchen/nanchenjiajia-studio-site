/* ============================================================
   全站漂浮粒子：白色微光点从下往上缓缓浮起
   · 固定在窗口上（不随页面滚动），黑底处最清晰，不拦截点击
   · 纯环境动效：只按自身速度自然上浮，不响应鼠标、不跟随页面滚动
   · 开场界面（#introParticles）与全站背景（#bgParticles）共用同一批粒子
     （同一份数据、同一帧绘制），开场淡出时上下两层完全重合 → 无缝衔接
   · 首次进入站点时整批粒子藏在底边以下，整体缓缓升入画面（同一次浏览会话只放一次）；
     之后进入 / 切换页面直接稳态铺满，只有从底边重生的粒子向上升起
   · 遵循 prefers-reduced-motion，标签页切到后台自动停帧省电
   ============================================================ */
(function () {
  function initParticles(ctx) {
  const cvs = document.getElementById('bgParticles');
  if (!cvs || !cvs.getContext) return null;

  const signal = ctx && ctx.signal;
  const sigOpt = signal ? { signal: signal } : undefined;
  const ctxCanvas = cvs.getContext('2d');
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let W = 0, H = 0, dpr = 1, dots = [], raf = null;

  // 开场粒子画布（仅首页首次进入时存在；随 #intro 一起被移除）
  let introCvs = null, introCtx = null;
  function introTarget() {
    if (!introCvs || !introCvs.isConnected) {
      introCvs = document.getElementById('introParticles');
      introCtx = (introCvs && introCvs.getContext) ? introCvs.getContext('2d') : null;
    }
    if (introCvs && (introCvs.width !== W || introCvs.height !== H)) {
      introCvs.width  = W;
      introCvs.height = H;
    }
    return introCtx;
  }

  // —— 可调参数 ——
  const DENSITY = 11000;   // 越小粒子越密（每颗平均占多少 CSS 像素）
  const MIN_N   = 60;      // 最少粒子数
  const MAX_N   = 190;     // 最多粒子数
  const SPEED   = 0.80;    // 上浮速度倍率
  const ENTER_T = 5.5;     // 首次进入：整批粒子从底边下方缓缓升满全屏所需时间（秒）

  // 入场状态：初始整批粒子藏在底边以下，用一段总位移 H 把它们整体托进画面。
  // 起点均匀分布在 [H, 2H] → 终点均匀落在 [0, H]，升满后正好是稳态分布，不会凭空出现。
  let entering = false, enterElapsed = 0, enterLast = 0, enterApplied = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cvs.width  = Math.floor(window.innerWidth  * dpr);
    H = cvs.height = Math.floor(window.innerHeight * dpr);
    introTarget();   // 同步开场画布尺寸
  }

  function makeDot(atBottom) {
    return {
      x: Math.random() * W,
      y: atBottom ? H + Math.random() * 60 * dpr : Math.random() * H,
      r: (Math.random() * 1.65 + 0.75) * dpr,
      vx: (Math.random() - 0.5) * 0.14 * dpr,
      vy: -(Math.random() * 0.30 + 0.10) * dpr * SPEED,
      a: Math.random() * 0.40 + 0.12,
      pa: Math.random() * Math.PI * 2,
      ps: Math.random() * 0.012 + 0.004
    };
  }

  function seed(fromBelow) {
    const n = Math.max(MIN_N, Math.min(MAX_N, Math.round(W * H / (DENSITY * dpr))));
    dots = [];
    for (let i = 0; i < n; i++) {
      const p = makeDot(false);
      if (fromBelow) p.y = H + Math.random() * H;   // 先藏在底边以下，等整体托升入场
      dots.push(p);
    }
  }

  function beginEnter() {
    if (reduce) return;
    entering = true;
    enterElapsed = 0;
    enterApplied = 0;
    enterLast = performance.now();
  }

  // 整体托升：smoothstep 曲线——底部先缓缓冒出，中段匀速上行，末尾减速正好落位到稳态分布
  function stepEnter(now) {
    if (!entering) return;
    enterElapsed += Math.min(now - enterLast, 64);   // 标签页切后台回来不跳进度
    enterLast = now;
    const u = Math.min(1, enterElapsed / (ENTER_T * 1000));
    const s = u * u * (3 - 2 * u);
    const target = H * s;
    const dy = target - enterApplied;
    if (dy > 0) {
      for (let i = 0; i < dots.length; i++) dots[i].y -= dy;
      enterApplied = target;
    }
    if (u >= 1) entering = false;
  }

  // 把当前这批粒子画到某块画布上（两层画的是完全相同的坐标 / 半径 / 透明度）
  function render(c) {
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < dots.length; i++) {
      const p = dots[i];
      c.globalAlpha = Math.min(0.88, Math.max(0.03, p.a + Math.sin(p.pa) * 0.12));
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  function tick(ts) {
    const now = typeof ts === 'number' ? ts : performance.now();
    stepEnter(now);

    for (let i = 0; i < dots.length; i++) {
      const p = dots[i];

      p.x += p.vx;
      p.y += p.vy;
      p.pa += p.ps;

      // 只有从顶边飘出去的才在底边以下重生，再从下方升起（底边以下的粒子不瞬移）
      if (p.y < -18 * dpr) { dots[i] = makeDot(true); continue; }
      if (p.x < -12 * dpr) p.x = W + 12 * dpr;
      if (p.x >  W + 12 * dpr) p.x = -12 * dpr;
    }

    render(ctxCanvas);
    const ic = introTarget();
    if (ic) render(ic);          // 开场界面：同一帧、同一批粒子

    raf = requestAnimationFrame(tick);
  }

  function start() {
    if (reduce) {
      render(ctxCanvas);
      const ic = introTarget();
      if (ic) render(ic);
      return;
    }
    if (!raf) tick();
  }
  function stop()  { if (raf) { cancelAnimationFrame(raf); raf = null; } }

  resize();
  // 粒子入场（自底边整体升入）与开场动画一样，同一次浏览会话内只在首次进入时放一次；
  // 之后 PJAX 切页 / 回到 HOME 直接稳态铺满，不再重播
  const ENTERED_KEY = 'ncj:particlesEntered';
  let entered = false;
  try { entered = sessionStorage.getItem(ENTERED_KEY) === '1'; } catch (e) {}
  const shouldEnter = !reduce && !entered;
  if (shouldEnter) {
    try { sessionStorage.setItem(ENTERED_KEY, '1'); } catch (e) {}
    seed(true);        // 首次进入：整批粒子先藏在底边以下，由 beginEnter 整体托升
    beginEnter();
  } else {
    seed(false);       // 已播过 / 减弱动态效果：直接稳态铺满，绝不进入 entering 状态
  }
  start();

  let resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      resize();
      if (entering) { seed(true); enterElapsed = 0; enterApplied = 0; enterLast = performance.now(); }
      else seed(false);
      if (reduce) start();
    }, 150);
  }, sigOpt);
  document.addEventListener('visibilitychange', function () {
    if (reduce) return;
    if (document.hidden) stop(); else start();
  }, sigOpt);

  return function cleanup() {
    stop();
    clearTimeout(resizeTimer);
  };
  }

  if (window.NCJPage && window.NCJPage.define) {
    window.NCJPage.define('particles', initParticles);
  } else {
    initParticles({});
  }
})();
