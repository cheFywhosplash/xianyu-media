/* 公共交互：纸张底纹、滚动显现、进度条、数字滚动、图表主题、页脚徽章 */
(function () {
  // ---- 政务草稿纸：底纹 / 颗粒 / 泛黄晕影（三张固定层，位于所有内容之下） ----
  (function () {
    ['paper-bg', 'paper-grain', 'paper-vignette'].forEach(function (c) {
      var d = document.createElement('div');
      d.className = c;
      d.setAttribute('aria-hidden', 'true');
      document.body.insertBefore(d, document.body.firstChild);
    });
    // 彩铅质感用的扰动滤镜
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    svg.innerHTML = '<defs><filter id="pencil" x="-12%" y="-12%" width="124%" height="124%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="11" result="t"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="t" scale="4.5" xChannelSelector="R" yChannelSelector="G"/>' +
      '</filter></defs>';
    document.body.insertBefore(svg, document.body.firstChild);
  })();

  // ---- 滚动显现：正文「逐行弹射 / 渐显 / 整段弹射」三种交替，其余元素整块弹射 ----
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 把段落按实测折行拆成 .ln 块，保留原有行内标记（.hl / .num 等）
  function splitParagraph(p) {
    const html0 = p.innerHTML;
    const cs = getComputedStyle(p);
    let lh = parseFloat(cs.lineHeight);
    if (!lh || isNaN(lh)) lh = parseFloat(cs.fontSize) * 1.8;
    if (!p.getBoundingClientRect().width) return false;

    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, null, false);
    const nodes = [];
    let nd;
    while ((nd = walker.nextNode())) nodes.push(nd);
    if (!nodes.length) return false;

    const TOKEN = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]|[A-Za-z0-9%$#@&+.,:;'"!?()\-\u2212\u2014\u2013/]+|\s+|[\s\S]/g;
    const range = document.createRange();
    const lines = [];
    let cur = null;
    const TOL = lh * 0.5;

    for (let ni = 0; ni < nodes.length; ni++) {
      const node = nodes[ni];
      const t = node.nodeValue;
      if (!t) continue;
      TOKEN.lastIndex = 0;
      let m;
      while ((m = TOKEN.exec(t))) {
        const s = m.index, e = s + m[0].length;
        range.setStart(node, s);
        range.setEnd(node, e);
        const r = range.getBoundingClientRect();
        const top = r.height ? r.top : (cur ? cur.top : 0);
        if (!cur || Math.abs(top - cur.top) > TOL) {
          cur = { top: top, items: [] };
          lines.push(cur);
        }
        cur.items.push({ ni: ni, s: s, e: e });
      }
    }
    if (lines.length < 2) return false;

    const frag = document.createDocumentFragment();
    lines.forEach((ln) => {
      const cuts = {};
      ln.items.forEach((it) => { (cuts[it.ni] = cuts[it.ni] || []).push(it); });
      const clone = p.cloneNode(true);
      const ctns = [];
      const w2 = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT, null, false);
      let x;
      while ((x = w2.nextNode())) ctns.push(x);
      for (let i = 0; i < ctns.length; i++) {
        const list = cuts[i];
        ctns[i].nodeValue = list
          ? list.map((it) => nodes[i].nodeValue.slice(it.s, it.e)).join('')
          : '';
      }
      const ld = document.createElement('div');
      ld.className = 'ln';
      while (clone.firstChild) ld.appendChild(clone.firstChild);
      frag.appendChild(ld);
    });

    p.innerHTML = '';
    p.appendChild(frag);
    p._html0 = html0;
    const lns = p.querySelectorAll('.ln');
    for (let i = 0; i < lns.length; i++) lns[i].style.setProperty('--li', i);
    return true;
  }

  // 只挑正文里的大段文字（不含图注、案例卡、数字块）
  const bodyPs = [];
  document.querySelectorAll('main p.reveal').forEach((p) => {
    if (p.closest('figcaption,.case,.stat,figure,.quote')) return;
    bodyPs.push(p);
  });
  const MODES = ['line', 'fade', 'block'];
  let gi = 0, pi = 0;
  while (pi < bodyPs.length) {
    const mode = MODES[gi % 3];
    const cnt = 2 + (gi % 2);          // 每项覆盖 2~3 段，然后换下一种
    for (let k = 0; k < cnt && pi < bodyPs.length; k++, pi++) {
      bodyPs[pi].classList.add('rv-' + mode);
    }
    gi++;
  }

  function splitAll() {
    bodyPs.forEach((p) => {
      if (!p.classList.contains('rv-line')) return;
      // 只有一行的话拆不开，退回「整段弹出」，避免文字直接裸露
      if (!splitParagraph(p)) {
        p.classList.remove('rv-line');
        p.classList.add('rv-block');
        p.classList.remove('in');
      }
    });
  }

  function resplit(p) {
    if (!p._html0) return;
    const wasIn = p.classList.contains('in');
    // 正在播的时候别打断，等下一轮（尺寸/字体变化）再说
    if (wasIn && performance.now() - (p._inAt || 0) < 1500) return;
    if (wasIn) p.classList.add('split-static');
    p.innerHTML = p._html0;
    p._html0 = '';
    splitParagraph(p);
    if (!wasIn) p.classList.remove('split-static');
  }

  if (!reduceMotion) {
    splitAll();
    // 字体落位后折行可能变化：重新拆一次
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        bodyPs.forEach((p) => {
          if (p.classList.contains('rv-line')) resplit(p);
        });
      });
    }
    let rzt = null;
    addEventListener('resize', () => {
      clearTimeout(rzt);
      rzt = setTimeout(() => {
        bodyPs.forEach((p) => {
          if (p.classList.contains('rv-line')) resplit(p);
        });
      }, 260);
    });
  }

  const revEls = document.querySelectorAll('.reveal');
  if (reduceMotion) {
    revEls.forEach((el) => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver((es) => {
      let k = 0;
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.style.setProperty('--rev-delay', Math.min(k++, 4) * 110 + 'ms');
        e.target._inAt = performance.now();
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revEls.forEach((el) => io.observe(el));
  }

  // ---- 阅读进度 ----
  const bar = document.querySelector('.progress i');
  if (bar) {
    const upd = () => {
      const h = document.documentElement;
      const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
      bar.style.width = (p * 100).toFixed(2) + '%';
    };
    addEventListener('scroll', upd, { passive: true });
    upd();
  }

  // ---- 数字滚动 ----
  const nums = document.querySelectorAll('[data-count]');
  const io2 = new IntersectionObserver((es) => {
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      io2.unobserve(el);
      const target = parseFloat(el.dataset.count);
      const dec = (el.dataset.dec | 0);
      const dur = 1200; const t0 = performance.now();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        const e2 = 1 - Math.pow(1 - k, 3);
        const v = target * e2;
        el.textContent = dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-US');
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: 0.4 });
  nums.forEach((n) => io2.observe(n));

  // ---- 工具 ----
  window.fmt = (n) => (n >= 10000 ? (n / 10000).toFixed(1).replace('.0', '') + '万' : Math.round(n).toLocaleString('en-US'));
  window.fmtFull = (n) => Math.round(n).toLocaleString('en-US');

  // ---- ECharts 统一风格（纸上深墨） ----
  window.C = {
    accent: '#dd8a0c',
    deep: '#a8630a',
    red: '#b23a2c',
    ink: '#241e16',
    muted: '#6f6757',
    line: 'rgba(90,72,44,.30)',
    grid: 'rgba(90,72,44,.11)',
    font: '"Microsoft YaHei","PingFang SC",sans-serif'
  };
  window.baseOpt = function () {
    return {
      textStyle: { fontFamily: C.font, color: C.ink },
      tooltip: {
        backgroundColor: 'rgba(253,247,233,.98)', borderWidth: 1,
        borderColor: 'rgba(120,94,52,.42)',
        textStyle: { color: '#241e16', fontSize: 13, fontFamily: C.font },
        padding: [10, 14], extraCssText: 'border-radius:2px;box-shadow:0 10px 24px rgba(88,62,26,.22);'
      },
      animationDuration: 900,
      animationEasing: 'cubicOut'
    };
  };
  window.onResize = function (list) {
    addEventListener('resize', () => list.forEach((c) => c && c.resize()));
  };

  // ---- 图表入场：全部图表滚入视口才首次绘制，统一 900ms / cubicOut / 逐项错峰划入 ----
  (function () {
    var ec = window.echarts;
    if (!ec || typeof ec.init !== 'function' || ec.__xEnter) return;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var rawInit = ec.init;
    var ANIM = {
      animation: true,
      animationDuration: 900,
      animationEasing: 'cubicOut',
      animationDelay: function (idx) { return Math.min(idx * 26, 470); }
    };
    var io = (!reduce && 'IntersectionObserver' in window) ? new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var node = e.target;
        io.unobserve(node);
        var fn = node.__xEnterFlush;
        node.__xEnterFlush = null;
        if (fn) fn();
      });
    }, { threshold: 0.22, rootMargin: '0px 0px -6% 0px' }) : null;

    ec.init = function (dom) {
      var inst = rawInit.apply(ec, arguments);
      var node = (typeof dom === 'string') ? document.getElementById(dom) : dom;
      var rawSet = inst.setOption;
      var queue = [];
      var live = false;

      function paintFirst(args) {
        var first = args[0];
        if (first && typeof first === 'object' && !Array.isArray(first)) {
          var copy = {};
          for (var k in first) copy[k] = first[k];
          if (reduce) {
            copy.animation = false;
          } else {
            for (var a in ANIM) copy[a] = ANIM[a];
          }
          args = Array.prototype.slice.call(args);
          args[0] = copy;
        }
        return rawSet.apply(inst, args);
      }

      function flush() {
        if (live) return;
        live = true;
        for (var i = 0; i < queue.length; i++) {
          if (i === 0) paintFirst(queue[i]);
          else rawSet.apply(inst, queue[i]);
        }
        queue = null;
      }

      inst.setOption = function () {
        var args = Array.prototype.slice.call(arguments);
        if (!live) { queue.push(args); return; }
        return rawSet.apply(inst, args);
      };

      if (!io || !node) { flush(); return inst; }
      node.__xEnterFlush = flush;
      io.observe(node);
      return inst;
    };
    ec.__xEnter = true;
  })();

  // ---- 页脚：38 个账号徽章（水平缓慢漂移 + 相互碰撞 + 悬停说明） ----
  (function () {
    var SELF = document.currentScript ? document.currentScript.src : '';
    var BASE = SELF.replace(/assets\/js\/common\.js.*$/, '');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var band = null, rows = [], raf = null, last = 0, visible = false, list0 = [];
    var hoverEl = null;   // 当前被指到的徽章：它放大，其余略缩

    // -- 悬停便签 --
    var tip = null, tipEl = null;
    function ensureTip() {
      if (tip) return tip;
      tip = document.createElement('div');
      tip.className = 'badge-tip';
      document.body.appendChild(tip);
      return tip;
    }
    function introHTML(name) {
      var list = (window.DATA && window.DATA.accounts) || [];
      var a = null;
      for (var i = 0; i < list.length; i++) if (list[i].name === name) { a = list[i]; break; }
      if (!a) return '<span>县级融媒体微信公众号</span>';
      var types = a.types || {}, top = '', tv = -1;
      for (var k in types) {
        if (k === '商业推广' || k === '其他') continue;
        if (types[k] > tv) { tv = types[k]; top = k; }
      }
      var s = '<span>' + (a.prov || '—') + ' · 样本 ' + a.n + ' 篇 · 篇均 ' + window.fmtFull(a.mean) + ' 阅读</span>';
      if (top) s += '<span>内容以「' + top + '」为主 · 本地信息 <em>' + Math.round(a.localShare) + '%</em></span>';
      return s;
    }
    function showTip(acc, el) {
      var t = ensureTip();
      t.innerHTML = '<b>' + acc.n + '</b>' + introHTML(acc.n);
      t.classList.add('on');
      tipEl = el;
      hoverEl = el;
      el.classList.add('hot');
      placeTip();
    }
    function hideTip() {
      if (tip) tip.classList.remove('on');
      if (tipEl) tipEl.classList.remove('hot');
      tipEl = null;
      hoverEl = null;
    }
    function placeTip() {
      if (!tipEl || !tip) return;
      var r = tipEl.getBoundingClientRect();
      tip.style.left = (r.left + r.width / 2) + 'px';
      tip.style.top = r.top + 'px';
    }
    addEventListener('scroll', function () { if (tipEl) placeTip(); }, { passive: true });

    function build(list) {
      var foot = document.querySelector('footer');
      if (!foot || !list || !list.length) return;
      list0 = list;
      band = document.createElement('div');
      band.className = 'badge-band';
      var cap = document.createElement('div');
      cap.className = 'band-cap';
      cap.innerHTML = '<span>样本 · ' + list.length + ' 个县级融媒体公众号</span><i></i>';
      band.appendChild(cap);
      foot.appendChild(band);

      layout();
      addEventListener('resize', function () {
        clearTimeout(band._t);
        band._t = setTimeout(function () { stop(); layout(); if (visible) start(); }, 220);
      });
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) stop(); else if (visible) start();
      });
      if (reduce) return;
      var io = new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0.04 });
      io.observe(band);
    }

    function fit(rowsN, w) {
      var gap = w < 520 ? 2 : 5;
      var per = Math.ceil(list0.length / rowsN);
      return (w - (per - 1) * gap) / per;
    }

    function layout() {
      if (!band || !list0.length) return;
      var cs = getComputedStyle(band);
      var w = band.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      if (w < 80) return;
      var rowsN = fit(1, w) >= 26 ? 1 : 2;
      var gap = w < 520 ? 2 : 5;
      var per = Math.ceil(list0.length / rowsN);
      var size = Math.floor(fit(rowsN, w));
      size = Math.max(13, Math.min(26, size));

      band.querySelectorAll('.badge-row').forEach(function (r) { r.remove(); });
      rows = [];
      var idx = 0;
      for (var r = 0; r < rowsN; r++) {
        var rowEl = document.createElement('div');
        rowEl.className = 'badge-row';
        rowEl.style.height = size + 'px';
        band.appendChild(rowEl);
        var cnt = Math.min(per, list0.length - idx);
        var maxX = Math.max(0, w - size);
        var inx = Math.min(size * 0.9, cnt > 1 ? maxX / (cnt - 1) / 2 : 0);
        var bodies = [];
        for (var i = 0; i < cnt; i++, idx++) {
          var a = list0[idx];
          var el = document.createElement('div');
          el.className = 'badge-pill';
          el.style.width = size + 'px';
          el.style.height = size + 'px';
          el.setAttribute('aria-label', a.n);
          var img = new Image();
          img.src = /^https?:/.test(a.s) ? a.s : BASE + a.s;
          img.alt = a.n;
          el.appendChild(img);
          (function (acc, node) {
            node.addEventListener('mouseenter', function () { showTip(acc, node); });
            node.addEventListener('mouseleave', hideTip);
          })(a, el);
          rowEl.appendChild(el);
          bodies.push({
            el: el,
            x: cnt > 1 ? inx + (maxX - 2 * inx) * (i / (cnt - 1)) : maxX / 2,
            v: (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 11),
            sc: 1, sv: 0
          });
        }
        rows.push({ bodies: bodies, size: size, maxX: maxX });
      }
      render();
    }

    function render() {
      for (var r = 0; r < rows.length; r++) {
        var bs = rows[r].bodies;
        for (var i = 0; i < bs.length; i++) {
          bs[i].el.style.transform =
            'translate3d(' + bs[i].x.toFixed(2) + 'px,0,0) scale(' + bs[i].sc.toFixed(3) + ')';
        }
      }
      if (tipEl) placeTip();
    }

    function step(dt) {
      for (var r = 0; r < rows.length; r++) {
        var row = rows[r], bs = row.bodies, s = row.size, mx = row.maxX, i, pass;
        var gapMin = Math.max(4, Math.round(s * 0.24));
        for (i = 0; i < bs.length; i++) {
          var b = bs[i];
          b.x += b.v * dt;
          if (b.x < 0) { b.x = 0; b.v = Math.abs(b.v) * 0.96; }
          else if (b.x > mx) { b.x = mx; b.v = -Math.abs(b.v) * 0.96; }
        }
        bs.sort(function (p, q) { return p.x - q.x; });
        for (pass = 0; pass < 3; pass++) {
          for (i = 0; i < bs.length - 1; i++) {
            var a = bs[i], c = bs[i + 1];
            // 间距恒定按原始尺寸算：悬停放大时不去推挤旁边的徽章
            var need = s + gapMin;
            var dx = c.x - a.x;
            if (dx < need) {
              var push = (need - dx) / 2 + 0.01;
              a.x -= push; c.x += push;
              if (pass === 0) { var tv = a.v; a.v = c.v; c.v = tv; }
            }
          }
        }
        for (i = 0; i < bs.length; i++) {
          var d = bs[i];
          if (d.x < 0) { d.x = 0; if (d.v < 6) d.v = 6 + Math.random() * 4; }
          else if (d.x > mx) { d.x = mx; if (d.v > -6) d.v = -6 - Math.random() * 4; }
          d.t = (d.t || 0) - dt;
          if (d.t <= 0) {
            d.t = 1.6 + Math.random() * 2.8;
            d.v += (Math.random() - 0.5) * 7;
          }
          if (d.v > 22) d.v = 22;
          if (d.v < -22) d.v = -22;
          if (Math.abs(d.v) < 6) d.v = (d.v < 0 ? -1 : 1) * (6 + Math.random() * 2);

          // 悬停：只有被指到的一枚放大，其余保持原样不动；欠阻尼弹簧做出 Q 弹过冲
          var tgt = (hoverEl && d.el === hoverEl) ? 1.36 : 1;
          d.sv += ((tgt - d.sc) * 150 - d.sv * 10) * dt;
          d.sc += d.sv * dt;
        }
      }
      render();
    }

    function tick(t) {
      if (!last) last = t;
      var dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (dt > 0) step(dt);
      raf = requestAnimationFrame(tick);
    }
    function start() { if (raf == null && !reduce) { last = 0; raf = requestAnimationFrame(tick); } }
    function stop() { if (raf != null) { cancelAnimationFrame(raf); raf = null; last = 0; } }

    function boot() {
      if (window.BADGES && window.BADGES.length) { build(window.BADGES); return; }
      var s = document.createElement('script');
      s.src = BASE + 'assets/js/badges.js?v=20261215';
      s.onload = function () { build(window.BADGES || []); };
      document.body.appendChild(s);
    }
    if (document.readyState === 'complete') boot();
    else addEventListener('load', boot);
    addEventListener('pagehide', hideTip);
  })();
})();

/* 光标拖曳态：按住鼠标时切为握笔书写 / 选区高亮样式（仅样式，不拦截任何默认行为） */
(function(){
  var root = document.documentElement, on = false;
  function set(v){ if (v === on) return; on = v; root.classList.toggle('cur-drag', v); }
  addEventListener('pointerdown', function(e){ if ((e.button === 0 || e.button === undefined) && e.pointerType !== 'touch') set(true); }, true);
  addEventListener('pointerup', function(){ set(false); }, true);
  addEventListener('pointercancel', function(){ set(false); }, true);
  addEventListener('pointerout', function(e){ if (!e.relatedTarget && !e.toElement) set(false); }, true);
  addEventListener('blur', function(){ set(false); });
  document.addEventListener('visibilitychange', function(){ if (document.hidden) set(false); });
})();

/* 右侧竖状阅读进度：全篇 5 页连成一条，翻页点可点击跳转，厚街发布 logo 随滚动移动并旋转 */
(function(){
  if (document.querySelector('.vpit')) return;
  var SELF = document.currentScript ? document.currentScript.src : '';
  var BASE = SELF.replace(/assets\/js\/common\.js.*$/, '');
  var N = 5;
  // i=0 为进度起点；i=1..4 是第 i 页的起点（也是上一页的翻页点）；i=5 为尾声
  var TICKS = [
    null,
    { file: 'one/index.html', tip: '第一章 · “虚火”' },
    { file: 'two/index.html', tip: '第二章 · “同质”' },
    { file: 'three/index.html', tip: '第三章 · “错位”' },
    { file: 'four/index.html', tip: '第四章 · “回声”' },
    { file: 'four/index.html#method', tip: '尾声 · 方法、口径与局限' }
  ];
  var path = location.pathname.replace(/\\/g, '/');
  var idx = 0;
  if (/\/one\/index\.html$/.test(path)) idx = 1;
  else if (/\/two\/index\.html$/.test(path)) idx = 2;
  else if (/\/three\/index\.html$/.test(path)) idx = 3;
  else if (/\/four\/index\.html$/.test(path)) idx = 4;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var aside = document.createElement('aside');
  aside.className = 'vpit';
  aside.setAttribute('aria-label', '全篇阅读进度');
  var html = '<div class="vpit-in">' +
    '<span class="vpit-track" aria-hidden="true"></span>' +
    '<span class="vpit-base" aria-hidden="true"></span>' +
    '<span class="vpit-done" aria-hidden="true"></span>';
  for (var i = 1; i <= N; i++) {
    var tk = TICKS[i];
    var at = i / N;
    html += '<a class="vpit-tick' + (i === idx ? ' is-here' : '') + '" href="' + BASE + tk.file + '"' +
      ' style="top:' + (at * 100).toFixed(1) + '%" data-at="' + at + '"' +
      ' data-tip="' + tk.tip + '" aria-label="前往 ' + tk.tip + '"></a>';
  }
  html += '<div class="vpit-run" aria-hidden="true"><span class="vpit-badge">' +
    '<img src="' + BASE + 'assets/avatars/av19.jpg" alt="" draggable="false"></span></div>' +
    '</div>';
  aside.innerHTML = html;
  document.body.appendChild(aside);

  var done = aside.querySelector('.vpit-done');
  var run = aside.querySelector('.vpit-run');
  var logo = aside.querySelector('.vpit-badge img');
  var ticks = Array.prototype.slice.call(aside.querySelectorAll('.vpit-tick'));
  var cur = null, target = 0, raf = 0, inited = false;

  function calc() {
    var h = document.documentElement;
    var max = Math.max(1, h.scrollHeight - h.clientHeight);
    var y = window.pageYOffset || h.scrollTop || 0;
    var local = Math.min(1, Math.max(0, y / max));
    return (idx + local) / N;
  }
  function paint(p) {
    p = Math.min(1, Math.max(0, p));
    run.style.top = (p * 100).toFixed(3) + '%';
    var cut = 'inset(0 0 ' + ((1 - p) * 100).toFixed(3) + '% 0)';
    done.style.clipPath = cut;
    done.style.webkitClipPath = cut;
    logo.style.transform = 'rotate(' + (p * 720).toFixed(2) + 'deg)';
    for (var k = 0; k < ticks.length; k++) {
      var a = parseFloat(ticks[k].getAttribute('data-at'));
      ticks[k].classList.toggle('past', p >= a - 0.0008);
    }
  }
  function tick() {
    raf = 0;
    if (!inited) { inited = true; cur = target; paint(cur); return; }
    if (reduce) { cur = target; paint(cur); return; }
    cur += (target - cur) * 0.16;
    if (Math.abs(target - cur) > 0.0004) {
      paint(cur);
      raf = requestAnimationFrame(tick);
    } else {
      cur = target;
      paint(cur);
    }
  }
  function schedule() {
    target = calc();
    if (!raf) raf = requestAnimationFrame(tick);
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  addEventListener('load', schedule);
  addEventListener('pageshow', schedule);
  if (window.ResizeObserver) {
    try { new ResizeObserver(schedule).observe(document.body); } catch (e) {}
  }
  schedule();
})();
