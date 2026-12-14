/* 公共交互：滚动显现、进度条、数字滚动、图表主题 */
(function () {
  // ---- 深色主题：极光丝带底纹 ----
  (function () {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'aurora');
    svg.setAttribute('viewBox', '0 0 1600 900');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.setAttribute('aria-hidden', 'true');
    function grad(id, main, edge) {
      return '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="0">' +
        '<stop offset="0" stop-color="' + edge + '" stop-opacity="0"/>' +
        '<stop offset=".26" stop-color="' + edge + '" stop-opacity=".48"/>' +
        '<stop offset=".5" stop-color="' + main + '" stop-opacity=".72"/>' +
        '<stop offset=".76" stop-color="' + edge + '" stop-opacity=".4"/>' +
        '<stop offset="1" stop-color="' + edge + '" stop-opacity="0"/></linearGradient>';
    }
    var bands = [
      { cls: '', d: 'M -200 118 C 210 20 470 246 800 138 C 1060 54 1210 202 1420 126 C 1570 70 1700 116 1830 80', w: [72, 54, 40, 28, 16, 8], o: .33, g: 'au1' },
      { cls: 'b2', d: 'M -200 560 C 170 452 430 690 740 566 C 1000 462 1180 640 1400 546 C 1580 470 1710 540 1830 492', w: [58, 44, 32, 22, 13, 6], o: .42, g: 'au2' },
      { cls: 'b3', d: 'M -200 812 C 90 718 300 886 520 806 C 690 744 830 812 980 764', w: [64, 48, 34, 22, 12, 6], o: .4, g: 'au1' }
    ];
    var op = [.16, .2, .24, .28, .34, .42];
    var html = '<defs>' + grad('au1', '#ffe6b4', '#f7cd82') + grad('au2', '#ffecc8', '#e8b866') + '</defs>';
    bands.forEach(function (b) {
      html += '<g class="veil ' + (b.cls ? 'v' + b.cls.slice(1) : '') + '"><g class="band ' + b.cls +
        '" opacity="' + b.o + '" fill="none" stroke="url(#' + b.g + ')" stroke-linecap="round">';
      for (var i = 0; i < b.w.length; i++) {
        html += '<path d="' + b.d + '" stroke-width="' + b.w[i] + '" stroke-opacity="' + op[i] + '"/>';
      }
      html += '</g></g>';
    });
    svg.innerHTML = html;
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

  // ---- ECharts 统一风格 ----
  window.C = {
    accent: '#f8a602',
    deep: '#f0c47d',
    red: '#e2685a',
    ink: '#f3f0e7',
    muted: '#a29a8d',
    line: 'rgba(255,255,255,.16)',
    grid: 'rgba(255,255,255,.075)',
    font: '"Microsoft YaHei","PingFang SC",sans-serif'
  };
  window.baseOpt = function () {
    return {
      textStyle: { fontFamily: C.font, color: C.ink },
      tooltip: {
        backgroundColor: 'rgba(18,17,15,.96)', borderWidth: 1,
        borderColor: 'rgba(255,255,255,.12)',
        textStyle: { color: '#f3f0e7', fontSize: 13, fontFamily: C.font },
        padding: [10, 14], extraCssText: 'border-radius:2px;box-shadow:0 8px 26px rgba(0,0,0,.55);'
      },
      animationDuration: 900,
      animationEasing: 'cubicOut'
    };
  };
  window.onResize = function (list) {
    addEventListener('resize', () => list.forEach((c) => c && c.resize()));
  };

  // ---- 页脚：38 个账号徽章（水平缓慢漂移 + 相互碰撞） ----
  (function () {
    var SELF = document.currentScript ? document.currentScript.src : '';
    var BASE = SELF.replace(/assets\/js\/common\.js.*$/, '');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var band = null, rows = [], raf = null, last = 0, visible = false, list0 = [];

    function build(list) {
      var foot = document.querySelector('footer');
      if (!foot || !list || !list.length) return;
      list0 = list;
      band = document.createElement('div');
      band.className = 'badge-band';
      var cap = document.createElement('div');
      cap.className = 'band-cap';
      cap.innerHTML = '<span>样本 · ' + list.length + ' 个县级融媒体公众号</span>';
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
          el.title = a.n;
          var img = new Image();
          img.src = /^https?:/.test(a.s) ? a.s : BASE + a.s;
          img.alt = a.n;
          el.appendChild(img);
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
      s.src = BASE + 'assets/js/badges.js?v=20261214';
      s.onload = function () { build(window.BADGES || []); };
      document.body.appendChild(s);
    }
    if (document.readyState === 'complete') boot();
    else addEventListener('load', boot);
  })();
})();
