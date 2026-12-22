/* ============================================================
   GSAP（本地 vendor，离线可用）
   ============================================================ */
(function () {
const HAS_GSAP = typeof window.gsap !== 'undefined';
if (HAS_GSAP && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

function initHome(pageCtx) {
if (!document.getElementById('heroFrame')) return null;
const signal = pageCtx && pageCtx.signal;
const sigOpt = signal ? { signal: signal } : undefined;
const sigPassive = signal ? { passive: true, signal: signal } : { passive: true };
const homeCleanups = [];

/* ============================================================
   开场动画：黑底 + 漂浮粒子 +「21 PRISM」缩小入场
   文字为双层海浪遮罩：正弦波水位线自下而上扫过，浅色层先露出，白色层随后覆盖（两层同时在画面里）
   ============================================================ */
(function () {
  const intro   = document.getElementById('intro');
  if (!intro) return;

  const root    = document.documentElement;
  const title   = document.getElementById('introTitle');
  const ghostRow = intro.querySelector('.intro-row--ghost');
  const mainRow  = intro.querySelector('.intro-row--main');

  const heroImg = document.getElementById('heroImg');
  const navbar  = document.getElementById('navbar');
  // 入场动画作用于 <img>：这样 <a> 上不会留下 inline transform，
  // CSS 的 :hover 位移 / 缩放才能正常生效
  const logo    = document.querySelector('.logo img');
  const caption = document.querySelector('.hero-caption');
  const hint    = document.getElementById('scrollHint');

  /* ============================================================
     欢迎动画只在“进入站点”时放一次（同一次浏览会话内不再重复）
     从 GitHub 页点 HOME 回来时走轻量入场，不再重复欢迎语
     ============================================================ */
  const PLAYED_KEY = 'ncj:introPlayed';
  function introPlayed() {
    try { return sessionStorage.getItem(PLAYED_KEY) === '1'; } catch (e) { return false; }
  }

  if (introPlayed()) {
    // 黑幕 / 文字层直接撤掉，换一套短入场，页面不会卡在锁滚动状态
    if (intro.parentNode) intro.remove();

    if (HAS_GSAP) {
      // is-entering 期间，滚动接管逻辑不碰这几个元素的 opacity（否则会跟动画抢）
      root.classList.add('is-entering');
      gsap.set(heroImg, { scale: 1.07, autoAlpha: 0.4 });
      gsap.set(caption, { y: 16, autoAlpha: 0 });
      gsap.set(hint,    { autoAlpha: 0 });

      const shortTL = gsap.timeline({
        defaults: { ease: 'power2.out' },
        onComplete: function () {
          root.classList.remove('is-entering');
          if (window.ScrollTrigger) ScrollTrigger.refresh();
          window.dispatchEvent(new Event('scroll'));
        }
      })
        .to(heroImg, { scale: 1, autoAlpha: 1, duration: 1.1, ease: 'expo.out' }, 0.06)
        .to(caption, { y: 0, autoAlpha: 1, duration: 0.75 }, 0.45)
        .to(hint,    { autoAlpha: 1, duration: 0.55 }, 0.68);
      homeCleanups.push(function () { shortTL.kill(); });
    }
    return;
  }

  try { sessionStorage.setItem(PLAYED_KEY, '1'); } catch (e) {}

  root.classList.add('is-intro');                 // 锁滚动
  if ('scrollBehavior' in root.style) root.style.scrollBehavior = 'auto';
  window.scrollTo(0, 0);

  /* ---------- 标题字号：按「宽度不超过 18.7% 视口、高度不超过 7%」自动测算（约为原版三分之一） ---------- */
  const MAX_TEXT_RATIO = 0.1867;
  const MAX_HEIGHT_RATIO = 0.07;

  function fitText() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    title.style.fontSize = '100px';
    const w100 = title.getBoundingClientRect().width || 1;
    title.style.fontSize = '';
    const size = Math.max(24, Math.min(vw * MAX_TEXT_RATIO / w100 * 100, vh * MAX_HEIGHT_RATIO));
    title.style.fontSize = size.toFixed(2) + 'px';
  }

  fitText();
  window.addEventListener('resize', fitText, sigOpt);

  /* ---------- 全屏漂浮粒子 ----------
     不再单独模拟：开场画布 #introParticles 由 js/particles.js 与全站背景
     #bgParticles 共用同一批粒子绘制（同一份数据、同一帧），淡出时无缝衔接 */

  /* ---------- 海浪遮罩：正弦波边界的 SVG 贴图，由 mask-position 推动水位线 ----------
     贴图纵向 2.4 倍行高，波面位于贴图中线（= 1.2 倍行高）；
     mask-position-y 0% → 100% 时，水位线从文字下方扫到上方，波峰先露出 */
  function waveMask(o) {
    const W = 1000, H = 1000, pts = [];
    for (let x = 0; x <= W; x += 8) {
      const y = H / 2
        + o.a1 * Math.sin((x / W) * Math.PI * 2 * o.k1 + o.p1)
        + o.a2 * Math.sin((x / W) * Math.PI * 2 * o.k2 + o.p2);
      pts.push(x + ',' + y.toFixed(1));
    }
    // 波面以下为不透明（可见）；波面本身是双频正弦叠加，起伏更自然
    const d = 'M' + pts.join(' L') + ' L' + W + ',' + H + ' L0,' + H + ' Z';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">'
      + '<path fill="#fff" d="' + d + '"/></svg>';
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  }
  ghostRow.style.webkitMaskImage = ghostRow.style.maskImage =
    waveMask({ a1: 46, a2: 15, k1: 2, k2: 3, p1: 0.35, p2: 1.15 });
  mainRow.style.webkitMaskImage  = mainRow.style.maskImage  =
    waveMask({ a1: 48, a2: 13, k1: 2, k2: 3, p1: 2.55, p2: 0.25 });

  function setMask(el, x, y) {
    const v = x.toFixed(2) + '% ' + y.toFixed(2) + '%';
    el.style.webkitMaskPosition = v;
    el.style.maskPosition = v;
  }
  setMask(ghostRow, 0, 0);
  setMask(mainRow, 0, 0);

  /* ---------- 无 GSAP 时的兜底（正常不会走到） ---------- */
  if (!HAS_GSAP) {
    setMask(ghostRow, 0, 100);
    setMask(mainRow, 0, 100);
    title.style.visibility = 'visible';
    setTimeout(endIntro, 2400);
    return;
  }

  /* ============================================================
     GSAP 主时间轴
       0.00s  「21 PRISM」淡入；整个开场界面（粒子 + 文字）从 1.06 倍缓缓缩回 1 倍（持续到停留结束再晚 0.1s）
       0.16s  浅色层：波浪遮罩自下而上扫过（起伏水位线推进）
       0.44s  白色层：紧贴浅色层的另一道波浪遮罩跟上覆盖，两层同框
       ~2.7s  完全显现 → 停留 HOLD 秒（见下方常量）
       → 整块直接淡化消失（不回落）
       → 主图 scale + opacity 出现
       → 顶部状态栏滑出 → 其他元素淡入
     ============================================================ */
  gsap.set(title, { autoAlpha: 0 });
  gsap.set(intro, { scale: 1.06 });
  gsap.set(heroImg, { scale: 1.14, autoAlpha: 0 });
  gsap.set(navbar,  { yPercent: -100 });
  gsap.set(logo,    { autoAlpha: 0, scale: 0.92 });
  gsap.set(caption, { y: 26, autoAlpha: 0 });
  gsap.set(hint,    { autoAlpha: 0 });

  let finished = false;
  function unlock() {
    if (finished) return;
    finished = true;
    root.classList.remove('is-intro');
    root.style.scrollBehavior = '';
    // 锁滚动期间文档高度只有 100vh，ScrollTrigger 量到的位置是错的，解锁后重新量一次
    if (window.ScrollTrigger) ScrollTrigger.refresh();
    // 让滚动逻辑立刻接管（比如刷新后浏览器恢复到页面中部的情况）
    window.dispatchEvent(new Event('scroll'));
  }
  function endIntro() {
    if (intro && intro.parentNode) intro.remove();
  }

  const IN_AT     = 0.08;    // 入场起帧
  const GHOST_AT  = 0.16;    // 浅色层波浪起扫（整体放慢）
  const GHOST_DUR = 2.30;
  const MAIN_AT   = 0.44;    // 白色层紧随其后（两层间距更小、速度几乎一致）
  const MAIN_DUR  = 2.26;
  const HOLD      = 1.85;    // ★ 完全显现后停留多久（秒）——改这里即可
  const REVEAL_END = Math.max(GHOST_AT + GHOST_DUR, MAIN_AT + MAIN_DUR);
  const OUT       = REVEAL_END + HOLD;   // 开始退场的时刻（= 完全显现后的停留结束）
  const SCALE_END = OUT + 0.1;           // 整体缩小动画结束时刻：比停留结束再晚 0.1s
  const SCALE_DUR = SCALE_END - IN_AT;   // 跟着 HOLD 自动变长/变短

  const tl = gsap.timeline();

  // 推动某层的波浪遮罩：y 0→100 为上涨显现，x 轻微平移让波面像在流动
  function sweepMask(el, at, dur, ease, yFrom, yTo, xFrom, xTo) {
    const st = { t: 0 };
    tl.to(st, {
      t: 1, duration: dur, ease: ease,
      onUpdate: function () {
        setMask(el, xFrom + (xTo - xFrom) * st.t, yFrom + (yTo - yFrom) * st.t);
      }
    }, at);
  }

  // 入场：整个开场界面缓缓缩小（一直持续到停留结束 + 0.1s）+ 浅色波面先涨 → 白色波面随后覆盖
  tl.to(title, { autoAlpha: 1, duration: 0.7, ease: 'power2.out' }, IN_AT)
    .to(intro, { scale: 1, duration: SCALE_DUR, ease: 'power1.inOut' }, IN_AT);
  sweepMask(ghostRow, GHOST_AT, GHOST_DUR, 'power1.inOut', 0, 100, 0, 36);
  sweepMask(mainRow,  MAIN_AT,  MAIN_DUR,  'power1.inOut', 0, 100, 6, 42);
  tl.addLabel('out', OUT);

  // 退场：整块黑幕 + 文字直接淡化消失（不做波浪回落）
  tl.set(intro, { pointerEvents: 'none' }, 'out')
    .to(intro,  { opacity: 0, duration: 1.0, ease: 'power1.inOut' }, 'out')
    .call(unlock, null, 'out+=0.35')

  // 主图：缩放 + 不透明度出现（淡出时同步透出）
    .to(heroImg, { scale: 1, autoAlpha: 1, duration: 1.8, ease: 'expo.out' }, 'out+=0.28')
  // 顶部状态栏滑出 + 居中 logo 轻轻浮现
    .to(navbar,  { yPercent: 0, duration: 1.0, ease: 'expo.out' }, 'out+=0.78')
    .to(logo,    { autoAlpha: 1, scale: 1, duration: 0.8, ease: 'power2.out' }, 'out+=1.18')
  // 其他元素
    .to(caption, { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power2.out' }, 'out+=1.14')
    .to(hint,    { autoAlpha: 1, duration: 0.8, ease: 'power2.out' }, 'out+=1.34')
    .call(endIntro, null, 'out+=1.08');

  window.__introTL = tl;          // 调试用：可在控制台暂停 / 跳转时间轴

  // 跳过：直接跳到“开始退场”，后面的入场动画照常播放
  let skipped = false;
  function skip() {
    if (skipped) return;
    skipped = true;
    if (tl.time() < OUT) tl.seek('out');
  }
  intro.addEventListener('click', skip);
  window.addEventListener('wheel', skip, signal ? { once: true, passive: true, signal: signal } : { once: true, passive: true });
  window.addEventListener('touchstart', skip, signal ? { once: true, passive: true, signal: signal } : { once: true, passive: true });
  window.addEventListener('keydown', skip, signal ? { once: true, signal: signal } : { once: true });
  homeCleanups.push(function () {
    tl.kill();
    root.classList.remove('is-intro');
    if (navbar) gsap.set(navbar, { yPercent: 0 });
    if (logo) gsap.set(logo, { autoAlpha: 1, scale: 1 });
  });
})();

/* ============================================================
   下滑时：可视区（hero-frame）上下收窄（宽度恒 100%）；
   图片铺满可视区并居中裁切 → 图片中间那一条始终留在可视区中央
   ============================================================ */
(function () {
  const frame   = document.getElementById('heroFrame');
  const picture = frame ? frame.querySelector('picture') : null;
  const edge    = document.getElementById('cropEdge');
  const hint    = document.getElementById('scrollHint');
  const caption = document.querySelector('.hero-caption');
  const sticky  = document.querySelector('.hero-sticky');
  const heroImg = document.getElementById('heroImg');
  const root    = document.documentElement;
  const reduce  = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const KEEP = 0;   // 可视区最终保留高度（vh）
  const HERO_RATIO = 2880 / 2160;           // 原画宽高比
  const CROP_SAFE_X = 1100;                 // 原画左侧署名（YANO YUNA）的右边界，单位：原图像素
  let lastHeroKey = '';

  // 视口高度以 sticky 容器（100svh）为准：手机浏览器地址栏收放时不会跳动，
  // 显示尺寸与滚动裁切动画共用同一基准
  function viewportH() {
    const h = sticky ? sticky.clientHeight : 0;
    return h || window.innerHeight || document.documentElement.clientHeight || 1;
  }

  // 把 picture 做成“整屏 cover 尺寸”的定尺图层：
  // 竖屏时按整屏高度算出图片实际大小并水平偏移到署名右侧；
  // 之后可视区（hero-frame）收窄只负责上下裁切，图片不再重新缩放，画面不漂移、署名也不会滑进来
  function syncHeroCrop() {
    if (!heroImg || !frame || !picture) return;
    const vw = frame.clientWidth;
    const vh = viewportH();
    if (!vw || !vh) return;
    const scale = Math.max(vw / 2880, vh / 2160);
    const imgW  = 2880 * scale;
    const imgH  = 2160 * scale;
    const slack = imgW - vw;                // 横向可裁切的余量
    let left = 0;                           // picture 相对可视区左边缘的位置（px）
    let cropTight = false;
    if (slack > 0 && vh >= vw) {
      const safe = CROP_SAFE_X * scale;     // 让开原画左侧署名所需的偏移
      if (safe >= slack) {
        left = -slack;
        cropTight = true;                   // 余量不够时用一角柔和暗部接住原画署名
      } else {
        left = -safe;
      }
    }
    const key = imgW.toFixed(1) + 'x' + imgH.toFixed(1) + '@' + left.toFixed(1) + (cropTight ? 'T' : '');
    if (key !== lastHeroKey) {
      picture.style.width  = imgW.toFixed(2) + 'px';
      picture.style.height = imgH.toFixed(2) + 'px';
      picture.style.setProperty('--hero-x', left.toFixed(2) + 'px');
      frame.classList.toggle('is-crop-tight', cropTight);
      lastHeroKey = key;
    }
  }

  let ticking = false;
  let scrollEased = 0;

  // 大图只跟随滚动做景深（缩小 + 上移），不再跟随鼠标位置位移
  function applyHeroDepth() {
    if (!picture || reduce) return;
    const sc = 1 + scrollEased * 0.055;
    const sy = -scrollEased * 22;
    picture.style.transform =
      'translate3d(0px,' + sy.toFixed(2) + 'px,0) scale(' + sc.toFixed(4) + ')';
  }

  function update() {
    const vh = viewportH();
    const raw = Math.min(Math.max(-sticky.getBoundingClientRect().top / vh, 0), 1);
    const eased = raw * raw * (3 - 2 * raw);   // smoothstep
    scrollEased = eased;

    // 用 px 驱动高度（基准 = 真实可见视口 100svh），避免移动端地址栏伸缩导致 vh 误差
    frame.style.height = (vh * (1 - eased * (1 - KEEP / 100))).toFixed(2) + 'px';
    syncHeroCrop();
    applyHeroDepth();

    // 开场 / 轻量入场动画期间不参与（交给 GSAP 控制），结束后才接管
    if (!root.classList.contains('is-intro') && !root.classList.contains('is-entering')) {
      if (edge) edge.style.opacity = raw > 0.04 ? '1' : '0';
      if (hint) hint.style.opacity = raw > 0.05 ? '0' : '1';
      if (caption) {
        caption.style.opacity = raw > 0.3 ? '0' : '1';
        if (!reduce) {
          caption.style.transform = 'translate3d(0,' + (-raw * 28).toFixed(1) + 'px,0)';
        }
      }
    }

    ticking = false;
  }

  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, sigPassive);

  window.addEventListener('resize', update, sigOpt);
  update();
})();

/* ============================================================
   下方内容：滚动进入视口时浮现；
   「关于我」代码块用打字机逐字呈现（保留 C 语法色，静音）
   ============================================================ */
(function () {
  if (!HAS_GSAP || !window.ScrollTrigger) return;   // 无 GSAP：HTML 原样显示，不动

  const doc       = document;
  const avatar    = doc.querySelector('.about-avatar');
  const codeBlock = doc.querySelector('.code-block');
  const codeBodyEl = doc.getElementById('codeBody');
  let currentLines = [];          // 当前渲染成员的行数据（打字机消费）

  /* ---------- 工具：语法着色（逐字打字时也保留颜色） ---------- */
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  /* C 代码着色（// 注释、字符串、预处理、关键字、函数名）
     用占位符保护已着色的 token，避免注释/关键字正则误匹配 span 标签 */
  function highlightC(raw) {
    if (!raw) return '';
    let s = escapeHtml(raw);
    const store = [];

    function stash(match, cls) {
      const key = '\u0001A' + store.length + '\u0001';
      store.push('<span class="' + cls + '">' + match + '</span>');
      return key;
    }

    // 1) 字符串（先着色，这样字符串里的 // 不会被子注释误匹配）
    s = s.replace(/"(?:[^"\\]|\\.)*"/g, function (m) { return stash(m, 'tk-str'); });
    // 2) // 行注释（含行首缩进，到行尾）
    s = s.replace(/^(\s*)(\/\/[^\n]*)$/gm, function (_, ind, body) {
      return ind + stash(body, 'tk-cmt');
    });
    // 3) 预处理 #include
    s = s.replace(/#include/g, function (m) { return stash(m, 'tk-pre'); });
    // 4) 关键字
    s = s.replace(/\b(int|return)\b/g, function (m) { return stash(m, 'tk-kw'); });
    // 5) 函数名
    s = s.replace(/\b(main|printf)\b/g, function (m) { return stash(m, 'tk-fn'); });

    // 还原占位符
    store.forEach(function (html, i) {
      s = s.replace('\u0001A' + i + '\u0001', html);
    });
    return s;
  }
  /* Python 代码着色（# 注释、关键字、函数名、字符串、数字）
     用占位符保护已着色的 token，避免后续正则误匹配 span 标签里的 class="..." 等属性 */
  function highlightPy(raw) {
    if (!raw) return '';
    let s = escapeHtml(raw);
    const store = [];

    function stash(match, cls) {
      // 占位符用 \u0001 A<n> \u0001：字母 A 让后面的数字不再单独成词，
      // 避免被数字正则 \b\d+\b 误匹配，也避开关键字/字符串正则。
      const key = '\u0001A' + store.length + '\u0001';
      store.push('<span class="' + cls + '">' + match + '</span>');
      return key;
    }

    // 1) 整行 # 注释（含行首缩进）
    s = s.replace(/^(\s*)#([^\n]*)$/gm, function (_, ind, body) {
      return ind + stash('#' + body, 'tk-cmt');
    });
    // 2) 字符串（双引号、单引号）
    s = s.replace(/"(?:[^"\\]|\\.)*"/g, function (m) { return stash(m, 'tk-str'); });
    s = s.replace(/'(?:[^'\\]|\\.)*'/g, function (m) { return stash(m, 'tk-str'); });
    // 3) 数字
    s = s.replace(/\b(\d+)\b/g, function (m) { return stash(m, 'tk-num'); });
    // 4) 异常/内置类名
    s = s.replace(/\b(SystemExit|Exception|ValueError|TypeError|RuntimeError)\b/g,
      function (m) { return stash(m, 'tk-cls'); });
    // 5) 关键字
    s = s.replace(/\b(def|return|if|else|elif|import|from|raise|as|for|while|in|and|or|not|class|None|True|False|with|lambda|pass|try|except|finally)\b/g,
      function (m) { return stash(m, 'tk-kw'); });
    // 6) 函数名（名后跟左括号）
    s = s.replace(/\b([a-zA-Z_]\w*)(?=\()/g, function (m) { return stash(m, 'tk-fn'); });
    // 7) 类型注解箭头
    s = s.replace(/->/g, function (m) { return stash('-&gt;', 'tk-op'); });

    // 还原占位符
    store.forEach(function (html, i) {
      s = s.replace('\u0001A' + i + '\u0001', html);
    });
    return s;
  }

  /* Kotlin 代码着色（// 注释、关键字、函数名、字符串、类型）
     同样用占位符保护已着色 token，避免后续正则误匹配 span 属性 */
  function highlightKt(raw) {
    if (!raw) return '';
    let s = escapeHtml(raw);
    const store = [];

    function stash(match, cls) {
      const key = '\u0001A' + store.length + '\u0001';
      store.push('<span class="' + cls + '">' + match + '</span>');
      return key;
    }

    // 1) 字符串（含 Kotlin 模板 ${}），先着色避免 // 误匹配
    s = s.replace(/"(?:[^"\\]|\\.)*"/g, function (m) { return stash(m, 'tk-str'); });
    // 2) // 行注释（含行首缩进，到行尾）
    s = s.replace(/^(\s*)(\/\/[^\n]*)$/gm, function (_, ind, body) {
      return ind + stash(body, 'tk-cmt');
    });
    // 3) 关键字
    s = s.replace(/\b(data|class|fun|val|var|return|if|else|for|while|when|in|object|interface|override|package|import)\b/g,
      function (m) { return stash(m, 'tk-kw'); });
    // 4) 内置类型
    s = s.replace(/\b(String|Int|Boolean|Double|Float|Long|Unit|Any)\b/g,
      function (m) { return stash(m, 'tk-cls'); });
    // 5) 函数名（名后跟左括号）
    s = s.replace(/\b([a-zA-Z_]\w*)(?=\()/g, function (m) { return stash(m, 'tk-fn'); });

    // 还原占位符
    store.forEach(function (html, i) {
      s = s.replace('\u0001A' + i + '\u0001', html);
    });
    return s;
  }

  /* ---------- 三位成员：头像 + 代码介绍，轮流展示 ----------
     用斜杠 // 区分成员；每位打完停留 1.5 秒，再自动切到下一位重新打印。
     代码行用 \t 表示缩进（渲染成 4 个空格），保证缩进对齐。 */
  function rootAsset(file) {
    return window.ncjAsset ? window.ncjAsset('root', file) : ('assets/' + file);
  }
  const PEOPLE = [
    {
      name: 'YUNSHANGNANCHEN',
      file: 'yunshangnanchen.c',
      langLabel: 'C',
      avatar: rootAsset('avatar-yunshangnanchen.webp'),
      url: 'https://github.com/yunshangnanchen',
      lang: 'c',
      lines: [
        '// YUNSHANGNANCHEN',
        '// Core team members of DEVCL studio.',
        '// Currently learning Rust to complete low-level development transition from C to Rust.',
        '#include <stdio.h>',
        'int main() {',
        '\tprintf("Hello, World!\\n");',
        '\treturn 0;',
        '}'
      ]
    },
    {
      name: 'YUNSHANG · FENG',
      file: 'feng.py',
      langLabel: 'PYTHON',
      avatar: rootAsset('avatar-canfengplaeir.webp'),
      url: 'https://github.com/canfengplaeir',
      lang: 'py',
      lines: [
        '# YUNSHANG · FENG',
        '# Core team members of DEVCL studio.',
        '# Currently learning Rust to complete low-level development transition from C to Rust.',
        'def main() -> int:',
        '\tprint("Hello, World!")',
        '\treturn 0',
        'if __name__ == "__main__":',
        '\traise SystemExit(main())'
      ]
    },
    {
      name: 'YUNSHANG · ZEIONL',
      file: 'zeionl.kt',
      langLabel: 'KOTLIN',
      avatar: rootAsset('avatar-zeionl.webp'),
      url: 'https://github.com/zeionl84',
      lang: 'kt',
      lines: [
        '// YUNSHANGZEIONL',
        '// Core team members of DEVCL studio.',
        '// Currently learning Kotlin to complete Android app development.',
        '// "Starting late doesn\'t mean it\'s too late."',
        'data class Me(val name: String, val stack: String)',
        'fun main() {',
        '\tval me = Me("Zeionl", "Kotlin")',
        '\tprintln("Hi, I\'m ${me.name} — I build with ${me.stack}.")',
        '}'
      ]
    }
  ];

  function highlightFor(lang, raw) {
    if (lang === 'py') return highlightPy(raw);
    if (lang === 'kt') return highlightKt(raw);
    return highlightC(raw);
  }

  /* 首行（注释行）里的名字部分包成可点击链接，跳到对应 GitHub；
     注释前缀（// / #）保持绿色注释高亮，名字本身用链接色区分 */
  function nameLinkHTML(person) {
    const raw = person.lines[0] || '';
    const text = raw.replace(/\t/g, '    ');
    if (!person.url) return highlightFor(person.lang, text);
    const m = text.match(/^(\s*)(\/\/\s*|#\s*)(.+)$/);
    if (!m) return highlightFor(person.lang, text);
    const prefix = m[1] + m[2];                       // 缩进 + 注释标记
    const name   = m[3];                              // 名字文本
    return highlightFor(person.lang, prefix) +
           '<a class="name-link" href="' + person.url + '" target="_blank" rel="noopener">' +
           escapeHtml(name) + '</a>';
  }

  /* ---------- 头像 DOM 引用 + 切换头像（换 src 后重画像素层） ---------- */
  const avBox   = doc.querySelector('.about-avatar');
  const avImg   = doc.getElementById('aboutAvatar');
  const avMono  = doc.getElementById('avMono');
  const avColor = doc.getElementById('avColor');
  const avScan  = doc.getElementById('avScan');
  const AV_GRID = 48;
  let pixelReady = false;
  let printing = false;
  let aboutOpen = false;
  let currentAvatar = '';
  let avatarGen = 0;        // 头像切换代际：快速连切时作废旧的退出/淡入回调
  let printTl = null;       // 像素打印动画 timeline 引用，切换时 kill 掉旧的

  function setAvatar(src) {
    if (!avImg || !src) return;
    if (src === currentAvatar) return;
    currentAvatar = src;

    // 清理上一次可能还在跑的头像补间，避免新旧动画叠加
    if (avBox) gsap.killTweensOf(avBox);
    if (printTl) { printTl.kill(); printTl = null; }   // 停掉进行中的像素打印动画

    // 用一个自增代际，避免快速连切时旧回调抢跑新头像
    const avatarToken = ++avatarGen;

    // 1. 旧头像缩小 + 淡化消失（保持当前像素打印态，不提前移除 is-pixel，
    //    否则会瞬间跳回清晰图闪一下）
    gsap.to(avBox, {
      autoAlpha: 0, scale: 0.9, y: 10,
      duration: 0.3, ease: 'power2.in',
      onComplete: function () {
        if (avatarToken !== avatarGen) return;   // 已被更新的切换取代
        if (!avImg) return;

        // 退出完成，此刻才重置头像的像素/打印态，准备接新图
        avBox.classList.remove('is-pixel', 'is-printing', 'is-fallback');
        printing = false;
        pixelReady = false;
        avImg.style.display = '';   // 退化成首字母后（error 触发）会隐藏 img，这里恢复

        // 2. 换 src，新图加载完画像素层后，直接复位头像框到可见态
        //    （新头像的「入场」就是像素打印动画本身，不再额外做平滑淡入）
        avImg.onload = function () {
          if (avatarToken !== avatarGen) return;
          drawPixels();
          gsap.set(avBox, { autoAlpha: 1, scale: 1, y: 0 });   // 立即复位，不渐变
          if (aboutOpen) startPrint();                          // 直接进入像素打印入场
        };
        avImg.onerror = function () {
          if (avatarToken !== avatarGen) return;
          gsap.set(avBox, { autoAlpha: 1, scale: 1, y: 0 });    // 加载失败也复位，交给 is-fallback 兜底
        };
        if (window.ncjIsRemoteUrl && window.ncjIsRemoteUrl(src)) avImg.crossOrigin = 'anonymous';
        else avImg.removeAttribute('crossorigin');
        avImg.src = src;
      }
    });
  }

  function drawPixels() {
    if (!avImg || !avMono || !avColor) return;
    const nw = avImg.naturalWidth, nh = avImg.naturalHeight;
    if (!nw || !nh) return;
    const side = Math.min(nw, nh);
    const sx = (nw - side) / 2, sy = (nh - side) / 2;
    [avMono, avColor].forEach(function (cv) {
      cv.width = AV_GRID;
      cv.height = AV_GRID;
      const c = cv.getContext('2d');
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      c.drawImage(avImg, sx, sy, side, side, 0, 0, AV_GRID, AV_GRID);
    });
    pixelReady = true;
    // 打印动画由调用方统一触发：初始滚动进入视口，或 setAvatar 淡入完成后
  }

  function startPrint() {
    if (printing || !pixelReady || !avBox) return;
    if (!doc.body.contains(avMono)) return;
    printing = true;
    avBox.classList.add('is-pixel', 'is-printing');
    gsap.set([avMono, avColor], { clipPath: 'inset(0% 0% 100% 0%)' });
    gsap.set(avScan, { top: '0%', opacity: 1 });
    const TOTAL = 1.5;
    const LEAD  = 0.32;
    if (printTl) { printTl.kill(); printTl = null; }
    printTl = gsap.timeline()
      .to(avMono,  { clipPath: 'inset(0% 0% 0% 0%)', duration: TOTAL, ease: 'none' }, 0)
      .to(avColor, { clipPath: 'inset(0% 0% 0% 0%)', duration: TOTAL, ease: 'none' }, LEAD)
      .to(avScan,  { top: '100%', duration: TOTAL, ease: 'none' }, 0)
      .to(avScan,  { opacity: 0, duration: 0.4 }, TOTAL - 0.2);
  }

  /* 渲染某位成员的完整代码块（.code-body 清空重建） */
  function renderPerson(person) {
    if (!codeBodyEl) return;
    codeBodyEl.innerHTML = '';
    const lines = [];
    person.lines.forEach(function (raw, i) {
      const line = doc.createElement('div');
      line.className = 'code-line';
      const text = raw.replace(/\t/g, '    ');   // tab → 4 空格缩进

      const ln = doc.createElement('span');
      ln.className = 'ln';
      ln.textContent = String(i + 1);

      const sep = doc.createElement('span');
      sep.className = 'sep';
      sep.textContent = '|';

      const lc = doc.createElement('span');
      lc.className = 'lc';
      lc.innerHTML = '';                         // 打字前清空

      line.appendChild(ln);
      line.appendChild(sep);
      line.appendChild(lc);
      codeBodyEl.appendChild(line);

      lines.push({ line: line, lc: lc, text: text });
    });
    currentLines = lines;
  }

  /* ---------- 尊重「减少动态效果」：直接显示第一位终态，不打字、不轮播 ---------- */
  const reduce = window.matchMedia &&
                 window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) {
    renderPerson(PEOPLE[0]);
    currentLines.forEach(function (d, i) {
      d.lc.innerHTML = (i === 0) ? nameLinkHTML(PEOPLE[0]) : highlightFor(PEOPLE[0].lang, d.text);
      gsap.set(d.line, { autoAlpha: 1 });
    });
    if (avatar)   gsap.set(avatar,   { autoAlpha: 1, y: 0, scale: 1 });
    if (codeBlock) gsap.set(codeBlock, { autoAlpha: 1 });
    if (avImg) setAvatar(PEOPLE[0].avatar);
    return;
  }

  if (avatar)    gsap.set(avatar,    { y: 26, autoAlpha: 0, scale: 0.96 });
  // 注意：打字本身用普通 setTimeout 驱动，不依赖 GSAP 补间完成，
  // 这样即便 GSAP 的 ticker 在某些环境（如 headless 虚拟时间）下推进缓慢，
  // 文字仍会逐字出现。codeBlock 在打字开始时立即显现。
  gsap.set('.code-body .code-line', { autoAlpha: 0 });

  let typed = false;
  let personIdx = 0;
  let timer = null;
  let autoAdvance = true;   // 自动轮播开关：用户点过切换器后置 false，不再自动切
  let typeToken = 0;        // 打印代际：切换成员时递增，用来终止上一段还在跑的打字链

  /* 打字当前成员；全部打完 → 若仍允许自动轮播，停留 1.5 秒后切下一位 */
  function typePerson() {
    const token = ++typeToken;
    const person = PEOPLE[personIdx];
    renderPerson(person);
    setAvatar(person.avatar);
    if (codeBlock) gsap.set(codeBlock, { autoAlpha: 1 });

    const lines = currentLines;
    let li = 0;
    function typeLine() {
      if (token !== typeToken) return;      // 已被新的打印取代，立刻停
      if (li >= lines.length) {
        timer = setTimeout(function () {
          if (token !== typeToken) return;
          if (!autoAdvance) return;          // 用户手动切过 → 停在这位，不再自动轮播
          personIdx = (personIdx + 1) % PEOPLE.length;
          typePerson();
        }, 1500);
        return;
      }
      const cur = lines[li];
      gsap.set(cur.line, { autoAlpha: 1 });   // 立即可见，无需等待补间
      let ci = 0;
      const text = cur.text;
      (function step() {
        if (token !== typeToken) return;     // 已被取代
        if (ci <= text.length) {
          cur.lc.innerHTML = highlightFor(person.lang, text.slice(0, ci)) + '<span class="tk-caret"></span>';
          ci++;
          setTimeout(step, 14 + Math.random() * 16);
        } else {
          // 首行是名字注释行：收尾时把名字部分换成可点击的 GitHub 链接
          cur.lc.innerHTML = (li === 0) ? nameLinkHTML(person) : highlightFor(person.lang, text);
          li++;
          typeLine();
        }
      })();
    }
    typeLine();
  }

  /* 成员切换器（横杠）已移除：三位成员按打字完成后的节奏自动轮播 */

  function runTypewriter() {
    if (typed) return;
    typed = true;
    typePerson();
  }

  /* ---------- 初始头像：HTML 里已写好第一位的 src，这里补一次像素绘制 ---------- */
  if (avImg) {
    currentAvatar = avImg.getAttribute('src') || avImg.src;
    if (avImg.complete && avImg.naturalWidth) drawPixels();
    else avImg.addEventListener('load', drawPixels, { once: true });
  }

  // 调试用：控制台 NCJAvatar.print() 可手动触发一次打印（不影响自动流程）
  window.NCJAvatar = { draw: drawPixels, print: startPrint };

  /* ---------- 滚动进入「关于我」视口时触发打字 + 头像打印 ---------- */
  let aboutSeen = false;

  // 打字 + 像素打印 + 头像入场：只在首次进入视口时触发一次
  const aboutTL = gsap.timeline({
    scrollTrigger: {
      trigger: '.about', start: 'top 78%', once: true,
      onEnter: function () {
        aboutSeen = true;
        aboutOpen = true;                     // 头像图片晚到也能补打
        runTypewriter();
        gsap.delayedCall(0.45, startPrint);   // 等头像框淡入站稳，再开始打印
      }
    }
  })
    .to(avatar, { y: 0, autoAlpha: 1, scale: 1, duration: 0.9, ease: 'power3.out' });

  homeCleanups.push(function () {
    typeToken++;
    avatarGen++;
    if (timer) { clearTimeout(timer); timer = null; }
    if (printTl) { printTl.kill(); printTl = null; }
    aboutTL.kill();
  });

})();

/* ============================================================
   「关于我」头像：拿不到 GitHub 头像时退化成首字母方块，避免破图
   ============================================================ */
(function () {
  const img = document.getElementById('aboutAvatar');
  if (!img) return;
  img.addEventListener('error', function () {
    const box = img.parentNode;
    img.style.display = 'none';
    if (!box) return;
    box.classList.add('is-fallback');
    box.textContent = 'N';          // 改成你名字的首字母
  }, { once: true });
})();

return function cleanupHome() {
  while (homeCleanups.length) {
    try { homeCleanups.pop()(); } catch (e) {}
  }
};
}

if (window.NCJPage && window.NCJPage.define) {
  window.NCJPage.define('home', initHome);
} else {
  initHome({});
}
})();
