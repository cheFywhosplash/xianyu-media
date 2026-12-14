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

  // ---- 滚动显现：滚到该段时，整段从左往右弹射渐显 ----
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revEls = document.querySelectorAll('.reveal');
  if (reduceMotion) {
    revEls.forEach((el) => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver((es) => {
      let k = 0;
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.style.setProperty('--rev-delay', Math.min(k++, 4) * 110 + 'ms');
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

  // ---- 页脚：38 个账号徽章（水平缓慢漂移 + 相互碰撞 + 悬停说明） ----
  (function () {
    var SELF = document.currentScript ? document.currentScript.src : '';
    var BASE = SELF.replace(/assets\/js\/common\.js.*$/, '');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var band = null, rows = [], raf = null, last = 0, visible = false, list0 = [];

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
      el.classList.add('hot');
      placeTip();
    }
    function hideTip() {
      if (tip) tip.classList.remove('on');
      if (tipEl) tipEl.classList.remove('hot');
      tipEl = null;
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
            v: (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 11)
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
          bs[i].el.style.transform = 'translate3d(' + bs[i].x.toFixed(2) + 'px,0,0)';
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
