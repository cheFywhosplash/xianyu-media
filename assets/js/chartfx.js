/* ============================================================
   chartfx.js — 图表动效小引擎
   动效语言借鉴自《下饭的不是菜，是陪伴｜B站「电子榨菜」数据新闻》：
   ① 图表进入视口才播放；
   ② 数值条从 0 长到目标，逐项错峰、带一点回弹；
   ③ 条顶数字从 0 滚动到目标（easeOutCubic）；
   ④ 柱身一道高光扫过（glint）；
   ⑤ 悬停只看这一项，其余淡出；花瓣 / 曲线 / 气泡同一套规则；
   ⑥ 数值条统一带一点立体（顶面高光 + 本色渐变 + 底部暗面 + 落影），由 CSS 负责。
   本文件不画具体图表，只负责“什么时候动、怎么动”。
   ============================================================ */
(function () {
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var FX = { reduce: reduce };
  var NS = 'http://www.w3.org/2000/svg';

  FX.esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  };

  /* 千分位 + 指定小数位 */
  FX.fmt = function (v, dec, sep) {
    dec = dec || 0;
    var s = (+v).toFixed(dec);
    if (sep) { var p = s.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); s = p.join('.'); }
    return s;
  };

  /* 数字滚动：easeOutCubic 收尾（同参考作品 animateNum） */
  FX.countUp = function (el, to, o) {
    if (!el) return;
    o = o || {};
    var dec = o.dec || 0, sep = !!o.sep, pre = o.pre || '', suf = o.suf || '';
    var dur = o.dur == null ? 1100 : o.dur, delay = o.delay || 0;
    var ofmt = o.fmt || function (v) { return FX.fmt(v, dec, sep); };
    function tx(v) { return pre + ofmt(v) + suf; }
    function fin() { el.textContent = tx(to); }
    if (reduce || dur <= 0) { fin(); return; }
    setTimeout(function () {
      var t0 = 0;
      function step(now) {
        if (!t0) t0 = now;
        var p = Math.min(1, (now - t0) / dur);
        var e = 1 - Math.pow(1 - p, 2.8);
        el.textContent = tx(to * e);
        if (p < 1) requestAnimationFrame(step); else fin();
      }
      requestAnimationFrame(step);
    }, delay);
  };

  /* 数值滚动时可选用的格式器（元素上写 data-cuf="wan" 之类） */
  FX.fmts = {
    int: function (v) { return Math.round(v).toLocaleString('en-US'); },
    wan: function (v) {
      return v >= 10000 ? (v / 10000).toFixed(1).replace(/\.0$/, '') + '万' : Math.round(v).toLocaleString('en-US');
    },
    pct: function (v) { return (Math.round(v * 10) / 10) + '%'; }
  };

  /* 进入视口只触发一次 */
  FX.whenVisible = function (el, cb, th) {
    if (!el) return;
    if (reduce || !('IntersectionObserver' in window)) { cb(); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        cb();
      });
    }, { threshold: th == null ? 0.18 : th, rootMargin: '0px 0px -5% 0px' });
    io.observe(el);
  };

  /* 播放一个 .fx 图表：加 .in 触发 CSS 生长 / 扫光，并滚动其中的 [data-cu] 数字 */
  FX.play = function (root) {
    if (!root) return;
    root._fxDone = true;
    root.classList.add('in');
    var list = root.querySelectorAll('[data-cu]');
    [].forEach.call(list, function (n) {
      if (n._fx0 == null) n._fx0 = n.textContent;
      var d = n.getAttribute('data-cud');
      var cf = n.getAttribute('data-cuf');
      FX.countUp(n, parseFloat(n.getAttribute('data-cu')), {
        dec: +(n.getAttribute('data-dec') || 0),
        sep: n.hasAttribute('data-sep'),
        pre: n.getAttribute('data-pre') || '',
        suf: n.getAttribute('data-suf') || '',
        fmt: cf && FX.fmts[cf] ? FX.fmts[cf] : null,
        dur: +(n.getAttribute('data-dur') || 1100),
        delay: d != null ? +d : 0
      });
    });
  };

  /* 把图表复位回播放前（柱子 0 高、数字归零），用于离屏后再次入屏时重播 */
  FX.reset = function (root) {
    if (!root) return;
    var bars = root.querySelectorAll('.fx-vbar,.fx-hbar');
    [].forEach.call(bars, function (b) {
      b._tfx = b.style.transition;
      b.style.transition = 'none';
    });
    root.classList.remove('in');
    void root.offsetWidth;
    [].forEach.call(bars, function (b) {
      b.style.transition = b._tfx || '';
      delete b._tfx;
    });
    [].forEach.call(root.querySelectorAll('[data-cu]'), function (n) {
      if (n._fx0 != null) n.textContent = n._fx0;
    });
  };

  /* 浏览器“后退/前进”走 bfcache 直接还原页面时（不会重新跑入屏观察），
     当前视口里的柱子图表重新拔起一次 */
  var bfBound = false;
  function bindPageshow() {
    if (bfBound) return;
    bfBound = true;
    addEventListener('pageshow', function (ev) {
      if (!ev.persisted) return;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      [].forEach.call(document.querySelectorAll('.fx'), function (r) {
        if (!r._fxManaged || !r.isConnected) return;
        var b = r.getBoundingClientRect();
        if (b.bottom <= vh * 0.05 || b.top >= vh * 0.95) return;
        FX.reset(r);
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { if (r.isConnected) FX.play(r); });
        });
      });
    });
  }

  /* 柱子类图表（竖柱 / 横条）：入屏时从 0 拔起；完全离开视口后复位，再次入屏重新拔起。
     播放前先让“0 值态”实实在在绘出一帧（双 rAF），这样即使图表一开始就在
     视口内（如从别的页面后退回来、滚动位置被浏览器恢复），过渡也一定跑得起来。 */
  FX.replayable = function (root, th) {
    if (!root) return;
    root._fxManaged = true;
    if (reduce || !('IntersectionObserver' in window)) { FX.play(root); return; }
    bindPageshow();
    var seen = false, raf = 0;
    function kick() {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        raf = requestAnimationFrame(function () {
          raf = 0;
          if (root.isConnected) FX.play(root);
        });
      });
    }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!root.isConnected) { io.disconnect(); return; }
        if (e.isIntersecting) {
          seen = true;
          kick();
        } else if (seen) {
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
          FX.reset(root);
        }
      });
    }, { threshold: th == null ? 0.12 : th, rootMargin: '0px 0px -5% 0px' });
    root._fxIO = io;
    io.observe(root);
  };

  /* 重绘一帧后再播放，保证生长过渡真的触发 */
  FX.enter = function (root, delay) {
    if (!root) return;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (delay) setTimeout(function () { FX.play(root); }, delay);
        else FX.play(root);
      });
    });
  };

  /* 页面里所有 [data-fx]：滚入视口后播放 */
  FX.auto = function (scope) {
    var list = (scope || document).querySelectorAll('[data-fx]');
    [].forEach.call(list, function (root) {
      if (root._fxManaged) return;
      FX.whenVisible(root, function () { FX.play(root); }, 0.15);
    });
  };

  /* 图表内的悬浮小卡 */
  FX.tip = function (host) {
    if (host._fxTip && host.contains(host._fxTip.el)) return host._fxTip;
    var t = document.createElement('div');
    t.className = 'fx-tip';
    t.setAttribute('aria-hidden', 'true');
    host.appendChild(t);
    var on = false;
    var api = {
      el: t,
      show: function (html, x, y) {
        if (t._html !== html) { t.innerHTML = html; t._html = html; }
        if (!on) { t.classList.add('on'); on = true; }
        var hw = host.clientWidth, hh = host.clientHeight, tw = t.offsetWidth, th = t.offsetHeight;
        var lx = Math.max(6, Math.min(hw - tw - 6, x - tw / 2));
        var ly = y - th - 10;
        if (ly < 2) { ly = y + 14; if (ly + th > hh - 2) ly = Math.max(2, hh - th - 2); }
        t.style.left = Math.round(lx) + 'px';
        t.style.top = Math.round(ly) + 'px';
      },
      hide: function () { if (!on) return; t.classList.remove('on'); on = false; }
    };
    host._fxTip = api;
    return api;
  };

  /* 给一个容器绑定“悬停/聚焦某一项 → 显示小卡”的快捷方法 */
  FX.tipOn = function (host, selector, htmlOf, anchorOf) {
    var tip = FX.tip(host);
    host.addEventListener('pointerover', function (e) {
      var el = e.target.closest && e.target.closest(selector);
      if (!el || !host.contains(el)) return;
      var h = host.getBoundingClientRect(), a = anchorOf(el), r = el.getBoundingClientRect();
      var x = a ? a.x : (r.left - h.left + r.width / 2);
      var y = a ? a.y : (r.top - h.top);
      tip.show(htmlOf(el), x, y);
    });
    host.addEventListener('pointerout', function (e) {
      var el = e.target.closest && e.target.closest(selector);
      if (!el) return;
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      tip.hide();
    });
    return tip;
  };

  /* ------------------------------------------------------------
     气泡散点图（SVG）：四象限气泡、服务指数散点都用它
     opt = {
       xmax, ymax, xticks, yticks, xfmt, yfmt, xname, yname, aria,
       points: [{x,y,r,fill,stroke,name,label,html,aria}],
       labels: [需要标名字的账号], order: [错峰顺序], stagger: ms,
       layers(ctx): 返回底层 svg 字符串（象限底色、中位线等）
     }
     ------------------------------------------------------------ */
  FX.bubble = function (host, opt) {
    if (!host) return;
    var root = document.createElement('div');
    root.className = 'fx fx-bub' + (opt.cls ? ' ' + opt.cls : '');
    root.setAttribute('data-fx', '');
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'fx-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', opt.aria || '气泡散点图');
    root.appendChild(svg);
    host.innerHTML = '';
    host.appendChild(root);
    var tip = FX.tip(host);
    var state = { on: -1 }, bound = false, rz = 0;

    function draw() {
      var W = host.clientWidth, H = host.clientHeight;
      if (W < 40 || H < 40) return;
      var narrow = W < (opt.narrow || 560);
      var P = {
        l: narrow ? (opt.plN != null ? opt.plN : 42) : (opt.pl != null ? opt.pl : 58),
        r: narrow ? (opt.prN != null ? opt.prN : 14) : (opt.pr != null ? opt.pr : 24),
        t: opt.pt != null ? opt.pt : 36,
        b: narrow ? (opt.pbN != null ? opt.pbN : 42) : (opt.pb != null ? opt.pb : 50)
      };
      var pw = W - P.l - P.r, ph = H - P.t - P.b;
      function X(v) { return P.l + v / opt.xmax * pw; }
      function Y(v) { return P.t + ph - v / opt.ymax * ph; }
      var s = '';
      (opt.yticks || []).forEach(function (t) {
        var yy = Y(t).toFixed(1);
        s += '<line class="fx-grid-line" x1="' + P.l + '" y1="' + yy + '" x2="' + (W - P.r) + '" y2="' + yy + '"' + (t === 0 ? ' stroke="rgba(90,72,44,.34)"' : '') + '/>';
        s += '<text class="fx-tick" x="' + (P.l - 6) + '" y="' + (Y(t) + 3.5).toFixed(1) + '" text-anchor="end">' + FX.esc(opt.yfmt(t)) + '</text>';
      });
      (opt.xticks || []).forEach(function (t) {
        s += '<text class="fx-tick" x="' + X(t).toFixed(1) + '" y="' + (H - P.b + 16) + '" text-anchor="middle">' + FX.esc(opt.xfmt(t)) + '</text>';
      });
      s += '<line class="fx-axis-line" x1="' + P.l + '" y1="' + (H - P.b) + '" x2="' + (W - P.r) + '" y2="' + (H - P.b) + '"/>';
      s += '<text class="fx-axis-name" x="' + (P.l + pw / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + FX.esc(opt.xname) + '</text>';
      s += '<text class="fx-axis-name" x="' + (P.l - (narrow ? 34 : 46)) + '" y="' + (P.t - 20) + '" text-anchor="start">' + FX.esc(opt.yname) + '</text>';
      if (opt.layers) s += opt.layers({ X: X, Y: Y, P: P, W: W, H: H, pw: pw, ph: ph, narrow: narrow });

      var pts = opt.points.slice();
      var order = opt.order ? opt.order.slice() : pts.map(function (p, i) { return i; });
      var rank = {};
      order.forEach(function (i, k) { rank[i] = k; });
      pts.forEach(function (p, i) {
        var x = X(p.x), y = Y(p.y), d = Math.round((rank[i] || 0) * (opt.stagger || 16));
        s += '<g class="fx-dot" data-i="' + i + '" tabindex="0" role="img" aria-label="' + FX.esc(p.aria || p.name) + '" style="--d:' + d + 'ms">' +
          '<circle class="fx-core" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + p.r.toFixed(1) + '" fill="' + p.fill + '" stroke="' + p.stroke + '" stroke-width="' + (p.sw || 0.9) + '"/></g>';
      });
      var labels = typeof opt.labels === 'function' ? (opt.labels(narrow) || []) : (opt.labels || []);
      if (labels.length) {
        var fs = narrow ? 10 : 10.5, placed = [];
        var wmap = {};
        labels.forEach(function (n) { wmap[n] = 1; });
        pts.forEach(function (p, i) {
          if (!wmap[p.name]) return;
          var x = X(p.x), y = Y(p.y), w = 0;
          for (var k = 0; k < p.name.length; k++) w += p.name.charCodeAt(k) > 255 ? fs : fs * 0.6;
          var lx = x + p.r + 4, ly = y;
          if (lx + w > W - P.r + 6 || ly - fs < P.t - 2 || ly + 4 > H - P.b) return;
          var box = { l: lx - 1, r: lx + w + 2, t: ly - fs, b: ly + 3 }, ok = true;
          for (var j = 0; j < placed.length; j++) {
            var b = placed[j];
            if (!(box.r < b.l || box.l > b.r || box.b < b.t || box.t > b.b)) { ok = false; break; }
          }
          if (!ok) return;
          placed.push(box);
          s += '<text class="fx-ptlabel" x="' + lx.toFixed(1) + '" y="' + (ly + 3.5).toFixed(1) + '">' + FX.esc(p.name) + '</text>';
        });
      }
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.innerHTML = s;

      [].forEach.call(svg.querySelectorAll('.fx-dot'), function (g) {
        var i = +g.getAttribute('data-i'), p = pts[i];
        function enter() {
          if (state.on >= 0 && state.on !== i) {
            var old = svg.querySelector('.fx-dot[data-i="' + state.on + '"]');
            if (old) old.classList.remove('on');
          }
          state.on = i;
          g.classList.add('on');
          root.classList.add('focusing');
          tip.show(p.html || ('<b>' + FX.esc(p.name) + '</b>'), X(p.x), Y(p.y) - p.r);
        }
        function leave() {
          g.classList.remove('on');
          if (state.on === i) {
            state.on = -1;
            root.classList.remove('focusing');
            tip.hide();
          }
        }
        g.addEventListener('pointerenter', enter);
        g.addEventListener('pointerleave', leave);
        g.addEventListener('focus', enter);
        g.addEventListener('blur', leave);
        g.addEventListener('click', enter);
      });

      if (!bound) {
        bound = true;
        FX.whenVisible(root, function () { FX.play(root); }, opt.th != null ? opt.th : 0.12);
      }
    }

    draw();
    if (window.ResizeObserver) {
      new ResizeObserver(function () { clearTimeout(rz); rz = setTimeout(draw, 120); }).observe(host);
    } else {
      addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(draw, 160); });
    }
  };

  /* ------------------------------------------------------------
     竖向（分组）柱状：入屏生长、柱底错峰回弹、柱身高光扫下、柱顶数值滚动
     opt = {
       cls, aria, title, legend:[{name,cls,css}], ymax, yticks, yfmt,
       cats:['均值','中位数'],
       series:[{cls, css, values:[...], label:true|false|fn(i), num:true, dec, sep, suf, pre, cuf, text(i)}],
       gap(组间错峰 ms), sgap(组内系列错峰 ms),
       tip(catIndex, sIndex)->html, click(catIndex, sIndex, ev)
     }
     ------------------------------------------------------------ */
  FX.vbars = function (host, opt) {
    if (!host) return null;
    opt = opt || {};
    var sers = opt.series || [], cats = opt.cats || [];
    var ymax = opt.ymax;
    if (!ymax) {
      var mx = 0;
      sers.forEach(function (se) { (se.values || []).forEach(function (v) { if (v > mx) mx = v; }); });
      ymax = mx * 1.1 || 1;
    }
    var gap = opt.gap == null ? 34 : opt.gap, sgap = opt.sgap == null ? 0 : opt.sgap;
    var root = document.createElement('div');
    root.className = 'fx fx-vb' + (opt.cls ? ' ' + opt.cls : '') + (opt.click ? ' fx-clickable' : '');
    root.setAttribute('data-fx', '');
    root.setAttribute('role', 'img');
    if (opt.aria) root.setAttribute('aria-label', opt.aria);
    var s = '';
    if (opt.title || (opt.legend && opt.legend.length)) {
      s += '<div class="fx-vb-head"><span class="fx-vb-title">' + FX.esc(opt.title || '') + '</span>';
      if (opt.legend && opt.legend.length) {
        s += '<div class="fx-lg">';
        opt.legend.forEach(function (l) {
          s += '<span><i class="fx-sw ' + (l.cls || '') + '"' + (l.css ? ' style="' + l.css + '"' : '') + '></i>' + FX.esc(l.name) + '</span>';
        });
        s += '</div>';
      }
      s += '</div>';
    }
    var yf = opt.yfmt || function (v) { return FX.fmt(v, 0, true); };
    var ticks = opt.yticks || [0, ymax / 2, ymax];
    s += '<div class="fx-vb-body"><div class="fx-vb-axis"><div class="fx-vb-ax">';
    ticks.forEach(function (t) {
      s += '<span style="bottom:' + Math.min(100, t / ymax * 100).toFixed(2) + '%">' + FX.esc(yf(t)) + '</span>';
    });
    s += '</div></div><div class="fx-vb-plot"><div class="fx-vb-grid">';
    ticks.forEach(function (t) {
      s += '<i' + (t === 0 ? ' class="zero"' : '') + ' style="bottom:' + (t / ymax * 100).toFixed(2) + '%"></i>';
    });
    s += '</div><div class="fx-vb-groups">';
    cats.forEach(function (c, i) {
      s += '<div class="fx-vg">';
      sers.forEach(function (se, j) {
        var v = (se.values || [])[i] || 0;
        var d = Math.round(i * gap + j * sgap);
        var h = Math.max(0, Math.min(100, v / ymax * 100));
        var lab = typeof se.label === 'function' ? se.label(i) : se.label;
        if (lab == null) lab = true;
        s += '<div class="fx-vcol" data-cat="' + i + '" data-s="' + j + '" style="--h:' + h.toFixed(2) + '%;--d:' + d + 'ms">';
        if (lab) {
          if (se.num === false) {
            s += '<span class="fx-vv">' + FX.esc(typeof se.text === 'function' ? se.text(i) : (se.text != null ? se.text : FX.fmt(v, se.dec || 0, se.sep))) + '</span>';
          } else {
            s += '<span class="fx-vv" data-cu="' + v + '" data-cud="' + (d + 60) + '"' +
              (se.cuf ? ' data-cuf="' + se.cuf + '"' : '') +
              (se.pre ? ' data-pre="' + FX.esc(se.pre) + '"' : '') +
              (se.suf ? ' data-suf="' + FX.esc(se.suf) + '"' : '') +
              (se.sep ? ' data-sep' : '') +
              (se.dec ? ' data-dec="' + se.dec + '"' : '') + '>0</span>';
          }
        }
        var bcss = typeof se.css === 'function' ? se.css(i) : se.css;
        var av = typeof se.avatar === 'function' ? se.avatar(i) : (se.avatar ? se.avatar[i] : '');
        var barStyle = (bcss || '') + (av ? (bcss && bcss.slice(-1) !== ';' ? ';' : '') + "--av:url('" + String(av).replace(/'/g, '%27') + "')" : '');
        if (se.halo) {
          var hc = typeof se.halo === 'function' ? se.halo(i) : '';
          s += '<i class="fx-halo" style="' + (hc ? '--h1:' + hc : '') + '"></i>';
        }
        s += '<div class="fx-vbar fx-bar ' + (se.cls || 'fx-amber') + (se.barCls ? ' ' + se.barCls : '') + (av ? ' fx-av' : '') + '"' + (barStyle ? ' style="' + barStyle + '"' : '') + '></div></div>';
      });
      s += '</div>';
    });
    s += '</div><div class="fx-vb-cats">';
    cats.forEach(function (c, i) {
      s += '<span class="fx-vb-cat" title="' + FX.esc(c) + '"><b>' + (opt.catsHtml && opt.catsHtml[i] != null ? opt.catsHtml[i] : FX.esc(c)) + '</b></span>';
    });
    s += '</div></div></div>';
    root.innerHTML = s;
    if (host._fxRoot && host._fxRoot._fxIO) host._fxRoot._fxIO.disconnect();
    host.innerHTML = '';
    host.appendChild(root);
    host._fxRoot = root;

    var tip = opt.tip ? FX.tip(host) : null;
    function colAt(e) { return e.target.closest && e.target.closest('.fx-vcol'); }
    if (tip) {
      root.addEventListener('pointerover', function (e) {
        var el = colAt(e); if (!el || !root.contains(el)) return;
        var i = +el.getAttribute('data-cat'), j = +el.getAttribute('data-s');
        var h = opt.tip(i, j);
        if (!h) { tip.hide(); return; }
        var hr = host.getBoundingClientRect(), r = el.getBoundingClientRect();
        var v = (sers[j].values || [])[i] || 0;
        tip.show(h, r.left - hr.left + r.width / 2, r.top - hr.top + r.height * (1 - Math.min(1, v / ymax)));
      });
      root.addEventListener('pointerout', function (e) {
        var el = colAt(e); if (!el) return;
        if (e.relatedTarget && el.contains(e.relatedTarget)) return;
        tip.hide();
      });
    }
    if (opt.click) {
      root.addEventListener('click', function (e) {
        var el = e.target.closest && e.target.closest('.fx-vbar');
        if (!el) return;
        var col = el.parentNode;
        opt.click(+col.getAttribute('data-cat'), +col.getAttribute('data-s'), e);
      });
    }
    FX.replayable(root, opt.th != null ? opt.th : 0.12);
    return root;
  };

  /* ------------------------------------------------------------
     横向数值条：从 0 长到目标、逐行错峰、数值滚动、右侧读数、悬停只看这一行
     opt = {
       rows:[{label, value, cls, css, text, html, num, dec, sep, pre, suf, cuf, tip}],
       max, lw, vw, th, dur, gap, cls, aria, tip(i), click(i, ev)
     }
     ------------------------------------------------------------ */
  FX.hbars = function (host, opt) {
    if (!host) return null;
    opt = opt || {};
    var rows = opt.rows || [];
    var max = opt.max;
    if (max == null) { max = 0; rows.forEach(function (r) { if (r.value > max) max = r.value; }); }
    if (!max) max = 1;
    var gap = opt.gap == null ? 70 : opt.gap;
    var root = document.createElement('div');
    root.className = 'fx fx-h' + (opt.cls ? ' ' + opt.cls : '') + (opt.click ? ' fx-clickable' : '');
    root.setAttribute('data-fx', '');
    root.setAttribute('role', 'img');
    if (opt.aria) root.setAttribute('aria-label', opt.aria);
    var css = '';
    if (opt.lw) css += '--lw:' + opt.lw + ';';
    if (opt.vw) css += '--vw:' + opt.vw + ';';
    if (opt.th) css += '--th:' + opt.th + ';';
    if (opt.dur) css += '--dur:' + opt.dur + ';';
    if (css) root.setAttribute('style', css);
    var s = '';
    rows.forEach(function (r, i) {
      if (r.raw) { s += r.raw; return; }
      var w = Math.max(0, Math.min(100, r.value / max * 100));
      var d = Math.round(i * gap);
      s += '<div class="fx-hrow" data-i="' + i + '" style="--d:' + d + 'ms">';
      s += '<span class="fx-hl" title="' + FX.esc(r.label) + '">' + FX.esc(r.label) + '</span>';
      s += '<span class="fx-htrack"><span class="fx-hbar ' + (r.bar === false ? '' : 'fx-bar ') + (r.cls || 'fx-amber') + '" style="--w:' + w.toFixed(2) + '%;--d:' + d + 'ms' + (r.css ? ';' + r.css : '') + '"></span></span>';
      s += '<span class="fx-hv">';
      if (r.html != null) s += r.html;
      else if (r.num != null) {
        s += '<b' + (r.big === false ? '' : '') + ' data-cu="' + r.num + '" data-cud="' + (d + 50) + '"' +
          (r.cuf ? ' data-cuf="' + r.cuf + '"' : '') +
          (r.pre ? ' data-pre="' + FX.esc(r.pre) + '"' : '') +
          (r.suf ? ' data-suf="' + FX.esc(r.suf) + '"' : '') +
          (r.dec ? ' data-dec="' + r.dec + '"' : '') +
          (r.sep ? ' data-sep' : '') + '>' + (r.init != null ? FX.esc(r.init) : ((r.pre || '') + '0' + (r.suf || ''))) + '</b>';
      } else s += FX.esc(r.text == null ? '' : r.text);
      s += '</span></div>';
    });
    root.innerHTML = s;
    if (host._fxRoot && host._fxRoot._fxIO) host._fxRoot._fxIO.disconnect();
    host.innerHTML = '';
    host.appendChild(root);
    host._fxRoot = root;

    var tip = opt.tip ? FX.tip(host) : null;
    function rowAt(e) { return e.target.closest && e.target.closest('.fx-hrow'); }
    root.addEventListener('pointerover', function (e) {
      var el = rowAt(e); if (!el || !root.contains(el)) return;
      var i = +el.getAttribute('data-i');
      root.classList.add('focusing');
      el.classList.add('on');
      if (tip) {
        var h = opt.tip(i);
        if (h) {
          var hr = host.getBoundingClientRect(), r = el.getBoundingClientRect(), bar = el.querySelector('.fx-htrack').getBoundingClientRect();
          var x = Math.min(bar.right - hr.left, Math.max(bar.left - hr.left, r.left - hr.left + r.width * 0.45));
          tip.show(h, x, r.top - hr.top - 2);
        }
      }
    });
    root.addEventListener('pointerout', function (e) {
      var el = rowAt(e); if (!el) return;
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      el.classList.remove('on');
      if (!root.querySelector('.fx-hrow.on')) root.classList.remove('focusing');
      if (tip) tip.hide();
    });
    if (opt.click) {
      root.addEventListener('click', function (e) {
        var el = rowAt(e); if (!el) return;
        opt.click(+el.getAttribute('data-i'), e);
      });
    }
    FX.replayable(root, opt.th != null ? opt.th : 0.12);
    return root;
  };

  /* ------------------------------------------------------------
     南丁格尔玫瑰（SVG）：一片花瓣一种类型，由 12 点方向起按数值从小到大顺时针铺开；
     逐片从中心绽放；悬停/图例聚焦时其余花瓣淡出、中心数字弹一下
     opt = {
       items:[{name, value, color, sub, tip}], sub(d)->中心副标文字, tip(d)->html,
       aria, stagger(ms)
     }
     ------------------------------------------------------------ */
  FX.rose = function (host, opt) {
    if (!host) return null;
    opt = opt || {};
    var items = opt.items || [], N = items.length;
    if (!N) return null;
    var cx = 210, cy = 210, R1 = 188, R0 = 50, HUB = 56;
    var mx = 0; items.forEach(function (d) { if (d.value > mx) mx = d.value; });
    function pt(r, a) { return [(cx + r * Math.cos(a)).toFixed(2), (cy - r * Math.sin(a)).toFixed(2)]; }
    function petal(r0, r1, a0, a1) {
      var A = pt(r1, a0), B = pt(r1, a1), C = pt(r0, a1), D = pt(r0, a0);
      return 'M' + A[0] + ' ' + A[1] + 'A' + r1 + ' ' + r1 + ' 0 0 1 ' + B[0] + ' ' + B[1] +
        'L' + C[0] + ' ' + C[1] + 'A' + r0 + ' ' + r0 + ' 0 0 0 ' + D[0] + ' ' + D[1] + 'Z';
    }
    var step = Math.PI * 2 / N, a0 = Math.PI / 2, pad = step * 0.03;
    var stg = opt.stagger == null ? 58 : opt.stagger;
    var s = '<circle class="fx-rose-deco" cx="' + cx + '" cy="' + cy + '" r="' + (R1 + 5) + '"/>' +
      '<circle class="fx-rose-guide" cx="' + cx + '" cy="' + cy + '" r="' + (R0 + (R1 - R0) * 0.52) + '"/>';
    items.forEach(function (d, i) {
      var r1 = R0 + (R1 - R0) * Math.sqrt(d.value / mx);
      var aa = a0 - i * step, ab = a0 - (i + 1) * step;
      s += '<g class="fx-petal" data-i="' + i + '" tabindex="0" role="img" aria-label="' + FX.esc(d.name + '，' + (opt.sub ? opt.sub(d) : FX.fmt(d.value, 0, true) + ' 篇均阅读')) + '" style="--c:' + d.color + ';--d:' + Math.round(i * stg) + 'ms">' +
        '<path d="' + petal(R0, r1, aa - pad, ab + pad) + '"/></g>';
    });
    function subOf(d) { return d ? (d.sub != null ? d.sub : (opt.sub ? opt.sub(d) : '')) : ''; }
    var d0 = items[0];
    s += '<g class="fx-rose-center"><circle class="fx-rose-hub" cx="' + cx + '" cy="' + cy + '" r="' + HUB + '"/>' +
      '<text class="fx-rose-lab" x="' + cx + '" y="' + (cy - 14) + '" text-anchor="middle">' + FX.esc(d0.name) + '</text>' +
      '<text class="fx-rose-num" x="' + cx + '" y="' + (cy + 11) + '" text-anchor="middle">' + FX.fmt(d0.value, 0, true) + '</text>' +
      '<text class="fx-rose-sub" x="' + cx + '" y="' + (cy + 30) + '" text-anchor="middle">' + FX.esc(subOf(d0)) + '</text></g>';
    var leg = '';
    items.forEach(function (d, i) {
      leg += '<button class="fx-rose-leg" type="button" data-i="' + i + '"><i style="background:' + d.color + '"></i><span>' + FX.esc(d.name) + '</span><b>' + FX.fmt(d.value, 0, true) + '</b></button>';
    });
    host.innerHTML = '<div class="fx fx-rose" data-fx role="img" aria-label="' + FX.esc(opt.aria || '') + '">' +
      '<div class="fx-rose-wrap"><div class="fx-rose-viz"><svg class="fx-rose-svg" viewBox="0 0 420 420" preserveAspectRatio="xMidYMid meet">' + s + '</svg></div>' +
      '<div class="fx-rose-legend">' + leg + '</div></div></div>';
    var root = host.firstChild;
    var center = root.querySelector('.fx-rose-center');
    var numEl = root.querySelector('.fx-rose-num'), labEl = root.querySelector('.fx-rose-lab'), subEl = root.querySelector('.fx-rose-sub');
    var tip = opt.tip ? FX.tip(host) : null;
    var cur = 0;

    function setCenter(i, bump) {
      var d = items[i];
      labEl.textContent = d.name;
      numEl.textContent = FX.fmt(d.value, 0, true);
      subEl.textContent = subOf(d);
      if (bump && !reduce) { center.classList.remove('bump'); void center.getBoundingClientRect(); center.classList.add('bump'); }
    }
    function focus(i) {
      if (i == null || i < 0) return;
      var oldP = root.querySelector('.fx-petal.on'), oldL = root.querySelector('.fx-rose-leg.on');
      if (oldP) oldP.classList.remove('on');
      if (oldL) oldL.classList.remove('on');
      var p = root.querySelector('.fx-petal[data-i="' + i + '"]');
      var l = root.querySelector('.fx-rose-leg[data-i="' + i + '"]');
      if (p) p.classList.add('on');
      if (l) l.classList.add('on');
      root.classList.add('hovering');
      if (cur !== i) { cur = i; setCenter(i, true); }
      if (tip) {
        var d = items[i];
        var hr = host.getBoundingClientRect();
        var pr = (p || l).getBoundingClientRect();
        tip.show(opt.tip(d), pr.left - hr.left + pr.width / 2, pr.top - hr.top + Math.min(pr.height * 0.35, 70));
      }
    }
    function blur(i) {
      if (i != null) {
        var p = root.querySelector('.fx-petal[data-i="' + i + '"]'), l = root.querySelector('.fx-rose-leg[data-i="' + i + '"]');
        if (p) p.classList.remove('on');
        if (l) l.classList.remove('on');
      }
      if (root.querySelector('.fx-petal.on') || root.querySelector('.fx-rose-leg.on')) return;
      root.classList.remove('hovering');
      if (tip) tip.hide();
      if (cur !== 0) { cur = 0; setCenter(0, false); }
    }
    root.addEventListener('pointerover', function (e) {
      var el = e.target.closest && e.target.closest('.fx-petal, .fx-rose-leg');
      if (!el || !root.contains(el)) return;
      focus(+el.getAttribute('data-i'));
    });
    root.addEventListener('pointerout', function (e) {
      var el = e.target.closest && e.target.closest('.fx-petal, .fx-rose-leg');
      if (!el) return;
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      blur(+el.getAttribute('data-i'));
    });
    root.addEventListener('focusin', function (e) {
      var el = e.target.closest && e.target.closest('.fx-petal, .fx-rose-leg');
      if (el) focus(+el.getAttribute('data-i'));
    });
    root.addEventListener('focusout', function (e) {
      var el = e.target.closest && e.target.closest('.fx-petal, .fx-rose-leg');
      if (el) blur(+el.getAttribute('data-i'));
    });
    FX.whenVisible(root, function () { FX.play(root); }, 0.14);
    return root;
  };

  /* ------------------------------------------------------------
     100% 堆叠横条：每条从左整体生长、逐行错峰；悬停只看这一行；
     悬停某段 / 图例只看这一个内容类型
     opt = {
       cls, aria, rows:[{label, segs:[{t, value, color}]}], types:[{name, color}],
       lw, rowH, gap(行间错峰 ms),
       tipRow(i), tipSeg(i, t), tipType(t)
     }
     ------------------------------------------------------------ */
  FX.stack = function (host, opt) {
    if (!host) return null;
    opt = opt || {};
    var rows = opt.rows || [], types = opt.types || [];
    var gap = opt.gap == null ? 28 : opt.gap;
    var root = document.createElement('div');
    root.className = 'fx fx-stack' + (opt.cls ? ' ' + opt.cls : '');
    root.setAttribute('data-fx', '');
    root.setAttribute('role', 'img');
    if (opt.aria) root.setAttribute('aria-label', opt.aria);
    var css = '';
    if (opt.lw) css += '--lw:' + opt.lw + ';';
    if (opt.rowH) css += '--rh:' + opt.rowH + ';';
    if (css) root.setAttribute('style', css);
    var s = '<div class="fx-st-legend">';
    types.forEach(function (ty, j) {
      s += '<span data-t="' + j + '"><i style="background:' + ty.color + '"></i>' + FX.esc(ty.name) + '</span>';
    });
    s += '</div><div class="fx-st-rows">';
    rows.forEach(function (r, i) {
      var d = Math.round(i * gap);
      s += '<div class="fx-st-row" data-i="' + i + '"><span class="fx-st-lab" title="' + FX.esc(r.label) + '">' + FX.esc(r.label) + '</span>' +
        '<span class="fx-st-track"><span class="fx-st-bar" style="--d:' + d + 'ms">';
      (r.segs || []).forEach(function (g) {
        if (!(g.value > 0.02)) return;
        s += '<i class="fx-st-seg" data-t="' + g.t + '" style="width:' + g.value.toFixed(2) + '%;background:' + g.color + '"></i>';
      });
      s += '</span></span></div>';
    });
    s += '</div>';
    root.innerHTML = s;
    host.innerHTML = '';
    host.appendChild(root);

    var tip = opt.tipRow || opt.tipSeg || opt.tipType ? FX.tip(host) : null;
    var cur = { k: '', i: -1, t: -1 };
    function segAt(e) { return e.target.closest && e.target.closest('.fx-st-seg'); }
    function rowAt(e) { return e.target.closest && e.target.closest('.fx-st-row'); }
    function point(e) { var hr = host.getBoundingClientRect(); return { x: e.clientX - hr.left, y: e.clientY - hr.top }; }
    function all(sel) { return [].slice.call(root.querySelectorAll(sel)); }
    function clearState() {
      root.classList.remove('hot', 'focusing');
      all('.on').forEach(function (n) { n.classList.remove('on'); });
      all('.hot').forEach(function (n) { n.classList.remove('hot'); });
    }
    function markType(t) {
      root.classList.add('hot', 'focusing');
      all('.fx-st-seg').forEach(function (n) {
        var hit = +n.getAttribute('data-t') === t;
        n.classList.toggle('hot', hit);
        if (hit) { var rr = n.closest('.fx-st-row'); if (rr) rr.classList.add('on'); }
      });
      all('.fx-st-legend span').forEach(function (n) { n.classList.toggle('on', +n.getAttribute('data-t') === t); });
    }
    function markRow(i) {
      root.classList.add('focusing');
      all('.fx-st-row').forEach(function (n) { n.classList.toggle('on', +n.getAttribute('data-i') === i); });
    }
    root.addEventListener('pointermove', function (e) {
      var p = point(e);
      var lg = e.target.closest && e.target.closest('.fx-st-legend span');
      if (lg) {
        var t = +lg.getAttribute('data-t');
        if (cur.k !== 'lg' || cur.t !== t) { clearState(); cur = { k: 'lg', i: -1, t: t }; markType(t); }
        if (tip) { var h = opt.tipType && opt.tipType(t); if (h) tip.show(h, p.x, p.y - 8); else tip.hide(); }
        return;
      }
      var sg = segAt(e);
      if (sg) {
        var r = rowAt(e), i = +r.getAttribute('data-i'), tt = +sg.getAttribute('data-t');
        if (cur.k !== 'seg' || cur.i !== i || cur.t !== tt) { clearState(); cur = { k: 'seg', i: i, t: tt }; markType(tt); markRow(i); }
        if (tip) { var h2 = opt.tipSeg && opt.tipSeg(i, tt); if (h2) tip.show(h2, p.x, p.y - 8); else tip.hide(); }
        return;
      }
      var rw = rowAt(e);
      if (rw) {
        var ir = +rw.getAttribute('data-i');
        if (cur.k !== 'row' || cur.i !== ir) { clearState(); cur = { k: 'row', i: ir, t: -1 }; markRow(ir); }
        if (tip) { var h3 = opt.tipRow && opt.tipRow(ir); if (h3) tip.show(h3, p.x, p.y - 8); else tip.hide(); }
        return;
      }
      if (cur.k) { cur = { k: '', i: -1, t: -1 }; clearState(); if (tip) tip.hide(); }
    });
    root.addEventListener('pointerleave', function () {
      cur = { k: '', i: -1, t: -1 }; clearState(); if (tip) tip.hide();
    });
    FX.whenVisible(root, function () { FX.play(root); }, opt.th != null ? opt.th : 0.12);
    return root;
  };

  /* ------------------------------------------------------------
     集中度曲线（洛伦兹折线）：曲线从左向右描出、逐条错峰；悬停图例/曲线只看这一条
     opt = { aria, series:[{name, short, color, dash, pts:[[x%,y%]...]}], mark:{x, label},
             xname, yname, tip(series)->html }
     ------------------------------------------------------------ */
  FX.lz = function (host, opt) {
    if (!host) return null;
    opt = opt || {};
    var series = opt.series || [];
    function sm(pts, X, Y) {
      var d = 'M' + X(pts[0][0]).toFixed(1) + ' ' + Y(pts[0][1]).toFixed(1);
      for (var i = 0; i < pts.length - 1; i++) {
        var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        var x1 = X(p1[0]), y1 = Y(p1[1]), x2 = X(p2[0]), y2 = Y(p2[1]);
        var c1x = x1 + (X(p2[0]) - X(p0[0])) / 6, c1y = y1 + (Y(p2[1]) - Y(p0[1])) / 6;
        var c2x = x2 - (X(p3[0]) - X(p1[0])) / 6, c2y = y2 - (Y(p3[1]) - Y(p1[1])) / 6;
        d += 'C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ',' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ',' + x2.toFixed(1) + ' ' + y2.toFixed(1);
      }
      return d;
    }
    var root = document.createElement('div');
    root.className = 'fx fx-lz' + (opt.cls ? ' ' + opt.cls : '');
    root.setAttribute('data-fx', '');
    root.setAttribute('role', 'img');
    if (opt.aria) root.setAttribute('aria-label', opt.aria);
    var plot = document.createElement('div'); plot.className = 'fx-lz-plot';
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'fx-lz-svg');
    plot.appendChild(svg);
    var legend = document.createElement('div'); legend.className = 'fx-lz-legend';
    var ls = '';
    series.forEach(function (se, i) {
      ls += '<button class="fx-lz-leg" type="button" data-i="' + i + '"><i' + (se.dash ? ' class="dash"' : '') + ' style="--c:' + se.color + '"></i>' +
        '<span class="fx-lz-leg-f">' + FX.esc(se.name) + '</span><span class="fx-lz-leg-s">' + FX.esc(se.short || se.name) + '</span></button>';
    });
    legend.innerHTML = ls;
    root.appendChild(plot); root.appendChild(legend);
    host.innerHTML = '';
    host.appendChild(root);
    var tip = opt.tip ? FX.tip(host) : null;
    var cur = -1, rz = 0, bound = false;

    function draw() {
      var W = plot.clientWidth, H = plot.clientHeight;
      if (W < 40 || H < 40) return;
      var narrow = window.innerWidth <= 640;
      var P = { l: narrow ? 38 : 52, r: narrow ? 10 : 216, t: 26, b: narrow ? 44 : 48 };
      var pw = W - P.l - P.r, ph = H - P.t - P.b;
      function X(v) { return P.l + v / 100 * pw; }
      function Y(v) { return P.t + ph - v / 100 * ph; }
      var s = '';
      [0, 20, 40, 60, 80, 100].forEach(function (t) {
        s += '<line class="fx-lz-grid" x1="' + P.l + '" y1="' + Y(t).toFixed(1) + '" x2="' + (W - P.r) + '" y2="' + Y(t).toFixed(1) + '"/>';
        s += '<text class="fx-lz-tick" x="' + (P.l - 6) + '" y="' + (Y(t) + 3.8).toFixed(1) + '" text-anchor="end">' + t + '</text>';
        s += '<text class="fx-lz-tick" x="' + X(t).toFixed(1) + '" y="' + (H - P.b + 17) + '" text-anchor="middle">' + t + '</text>';
      });
      s += '<line class="fx-lz-axis" x1="' + P.l + '" y1="' + P.t + '" x2="' + P.l + '" y2="' + (H - P.b) + '"/>';
      s += '<line class="fx-lz-axis" x1="' + P.l + '" y1="' + (H - P.b) + '" x2="' + (W - P.r) + '" y2="' + (H - P.b) + '"/>';
      s += '<text class="fx-lz-name" x="' + P.l + '" y="' + (P.t - 11) + '">' + FX.esc(opt.yname || '') + '</text>';
      s += '<text class="fx-lz-name" x="' + (P.l + pw / 2).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle">' + FX.esc(opt.xname || '') + '</text>';
      if (opt.mark) {
        var mx = X(opt.mark.x);
        s += '<line class="fx-lz-mark" x1="' + mx.toFixed(1) + '" y1="' + Y(0) + '" x2="' + mx.toFixed(1) + '" y2="' + Y(100) + '"/>';
        s += '<text class="fx-lz-marklab" x="' + (mx + 5).toFixed(1) + '" y="' + (Y(0) - 6) + '">' + FX.esc(opt.mark.label || '') + '</text>';
      }
      series.forEach(function (se, i) {
        s += '<path class="fx-lz-line' + (se.dash ? ' dash' : '') + '" data-i="' + i + '" d="' + sm(se.pts, X, Y) + '" pathLength="1" style="--c:' + se.color + ';--d:' + (i * 130) + 'ms"/>';
      });
      series.forEach(function (se, i) {
        s += '<path class="fx-lz-hit" data-i="' + i + '" d="' + sm(se.pts, X, Y) + '" fill="none" stroke="transparent" stroke-width="14" pointer-events="stroke"/>';
      });
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.innerHTML = s;
    }
    function clearFocus() {
      root.classList.remove('focusing');
      [].forEach.call(svg.querySelectorAll('.fx-lz-line.on'), function (n) { n.classList.remove('on'); });
      [].forEach.call(root.querySelectorAll('.fx-lz-leg.on'), function (n) { n.classList.remove('on'); });
      if (tip) tip.hide();
    }
    function focus(i, cx, cy) {
      root.classList.add('focusing');
      [].forEach.call(svg.querySelectorAll('.fx-lz-line'), function (n) { n.classList.toggle('on', +n.getAttribute('data-i') === i); });
      [].forEach.call(root.querySelectorAll('.fx-lz-leg'), function (n) { n.classList.toggle('on', +n.getAttribute('data-i') === i); });
      if (tip) {
        var hr = host.getBoundingClientRect();
        tip.show(opt.tip(series[i]), cx == null ? hr.width * 0.45 : cx - hr.left, cy == null ? hr.height * 0.45 : cy - hr.top);
      }
    }
    function pick(e) {
      var leg = e.target.closest && e.target.closest('.fx-lz-leg');
      if (leg) return +leg.getAttribute('data-i');
      var hit = e.target.closest && e.target.closest('.fx-lz-hit');
      if (hit) return +hit.getAttribute('data-i');
      return -1;
    }
    // 图例在右侧竖排时把提示框放到图例左边，避免盖住相邻图例；窄屏（图例在下方）浮在图例上方
    function legAnchor(leg) {
      var lr = leg.getBoundingClientRect();
      if (window.innerWidth > 640) return { x: lr.left - 116, y: lr.top + lr.height / 2 };
      var lt = legend.getBoundingClientRect().top;
      return { x: lr.left + lr.width / 2, y: Math.min(lr.top + lr.height / 2, lt + 2) };
    }
    root.addEventListener('pointermove', function (e) {
      var i = pick(e);
      if (i < 0) { if (cur >= 0) { cur = -1; clearFocus(); } return; }
      var leg = e.target.closest && e.target.closest('.fx-lz-leg');
      var a = leg ? legAnchor(leg) : { x: e.clientX, y: e.clientY };
      if (cur !== i) { cur = i; clearFocus(); focus(i, a.x, a.y); }
      else if (tip) { var hr = host.getBoundingClientRect(); tip.show(opt.tip(series[i]), a.x - hr.left, a.y - hr.top); }
    });
    root.addEventListener('pointerleave', function () { cur = -1; clearFocus(); });
    root.addEventListener('focusin', function (e) {
      var el = e.target.closest && e.target.closest('.fx-lz-leg, .fx-lz-hit');
      if (!el) return;
      var i = +el.getAttribute('data-i'), r = el.getBoundingClientRect();
      var a = el.classList.contains('fx-lz-leg') ? legAnchor(el) : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      cur = i; clearFocus(); focus(i, a.x, a.y);
    });
    root.addEventListener('focusout', function (e) {
      var el = e.target.closest && e.target.closest('.fx-lz-leg, .fx-lz-hit');
      if (!el) return;
      cur = -1; clearFocus();
    });

    draw();
    if (!bound) { bound = true; FX.whenVisible(root, function () { FX.play(root); }, opt.th != null ? opt.th : 0.12); }
    if (window.ResizeObserver) {
      new ResizeObserver(function () { clearTimeout(rz); rz = setTimeout(function () { cur = -1; clearFocus(); draw(); }, 150); }).observe(plot);
    }
    return root;
  };

  /* ------------------------------------------------------------
     桑基分流（自绘 SVG）：左组 → 右档，带宽 = 篇数
     带状连线渐显、节点自上长出、标签随后浮现；悬停只看相连的流向
     opt = {
       aria, nodes:[{id, name, short, value, color, side:'l'|'r'}],
       links:[{source, target, value}], lw, rw, gap, gapN, pl, pr, plN, prN, curveness,
       tipNode(node), tipLink(link)
     }
     ------------------------------------------------------------ */
  FX.sankey = function (host, opt) {
    if (!host) return null;
    opt = opt || {};
    var nodes = opt.nodes || [], links = opt.links || [];
    var byId = {};
    nodes.forEach(function (n) { byId[n.id] = n; });
    var root = document.createElement('div');
    root.className = 'fx fx-sk' + (opt.cls ? ' ' + opt.cls : '');
    root.setAttribute('data-fx', '');
    root.setAttribute('role', 'img');
    if (opt.aria) root.setAttribute('aria-label', opt.aria);
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'fx-sk-svg');
    svg.setAttribute('preserveAspectRatio', 'none');
    root.appendChild(svg);
    host.innerHTML = '';
    host.appendChild(root);
    var tip = FX.tip(host);
    var state = { k: '', id: '' }, rz = 0, bound = false, revOn = false, revRaf = 0;

    function clearState() {
      root.classList.remove('focusing');
      [].forEach.call(svg.querySelectorAll('.on'), function (n) { n.classList.remove('on'); });
      tip.hide();
    }
    function focusNode(id) {
      root.classList.add('focusing');
      var nb = {};
      links.forEach(function (l) {
        if (l.source === id) nb[l.target] = 1;
        if (l.target === id) nb[l.source] = 1;
      });
      [].forEach.call(svg.querySelectorAll('.fx-sk-link'), function (n) {
        var s = n.getAttribute('data-s'), t = n.getAttribute('data-t');
        n.classList.toggle('on', s === id || t === id);
      });
      [].forEach.call(svg.querySelectorAll('.fx-sk-node'), function (n) {
        var nid = n.getAttribute('data-id');
        n.classList.toggle('on', nid === id || !!nb[nid]);
      });
    }
    function focusLink(i) {
      root.classList.add('focusing');
      var l = links[i];
      [].forEach.call(svg.querySelectorAll('.fx-sk-link'), function (n) {
        n.classList.toggle('on', +n.getAttribute('data-li') === i);
      });
      [].forEach.call(svg.querySelectorAll('.fx-sk-node'), function (n) {
        var nid = n.getAttribute('data-id');
        n.classList.toggle('on', nid === l.source || nid === l.target);
      });
    }

    function draw() {
      if (revRaf) { cancelAnimationFrame(revRaf); revRaf = 0; }
      var W = host.clientWidth, H = host.clientHeight;
      if (W < 40 || H < 40) return;
      var revFull = revOn || reduce;
      var narrow = W < (opt.narrow || 560);
      root.classList.toggle('narrow', narrow);
      var padT = narrow ? 6 : 10, padB = narrow ? 6 : 10;
      var nl = nodes.filter(function (n) { return n.side !== 'r'; });
      var nr = nodes.filter(function (n) { return n.side === 'r'; });
      var nw = narrow ? (opt.nwN || 8) : (opt.nw || 13);
      var gap = narrow ? (opt.gapN == null ? 14 : opt.gapN) : (opt.gap == null ? 26 : opt.gap);
      var pl = narrow ? (opt.plN == null ? 64 : opt.plN) : (opt.pl == null ? 128 : opt.pl);
      var pr = narrow ? (opt.prN == null ? 60 : opt.prN) : (opt.pr == null ? 108 : opt.pr);
      var xL = pl, xR = W - pr - nw;
      var sumL = 0, sumR = 0;
      nl.forEach(function (n) { sumL += n.value; });
      nr.forEach(function (n) { sumR += n.value; });
      var avail = H - padT - padB;
      var hL = avail - gap * (nl.length - 1), hR = avail - gap * (nr.length - 1);
      var y = padT, yOf = {};
      nl.forEach(function (n, i) {
        n._h = n.value / sumL * hL; n._y = y; n._cy = y + n._h / 2; n._d = i * 56;
        yOf[n.id] = n; y += n._h + gap;
      });
      y = padT;
      nr.forEach(function (n, i) {
        n._h = n.value / sumR * hR; n._y = y; n._cy = y + n._h / 2; n._d = (nl.length + i) * 56 + 110;
        yOf[n.id] = n; y += n._h + gap;
      });
      var out = {}, inc = {};
      nl.forEach(function (n) { out[n.id] = 0; });
      nr.forEach(function (n) { inc[n.id] = 0; });
      links.forEach(function (l) {
        var sN = yOf[l.source], tN = yOf[l.target];
        if (!sN || !tN) return;
        l._hs = l.value / sN.value * sN._h;
        l._ht = l.value / tN.value * tN._h;
        l._ys = sN._y + out[l.source]; out[l.source] += l._hs;
        l._yt = tN._y + inc[l.target]; inc[l.target] += l._ht;
      });
      var dx = xR - (xL + nw), k = dx * (opt.curveness || 0.46);
      var cid = 'fxskc' + (FX._skc = (FX._skc || 0) + 1), defs = '', s = '';
      links.forEach(function (l, i) {
        if (l._hs == null) return;
        var x0 = xL + nw, x1 = xR;
        var ys0 = l._ys, ys1 = l._ys + l._hs, yt0 = l._yt, yt1 = l._yt + l._ht;
        var d = 'M' + x0.toFixed(1) + ' ' + ys0.toFixed(2) +
          'C' + (x0 + k).toFixed(1) + ' ' + ys0.toFixed(2) + ',' + (x1 - k).toFixed(1) + ' ' + yt0.toFixed(2) + ',' + x1.toFixed(1) + ' ' + yt0.toFixed(2) +
          'L' + x1.toFixed(1) + ' ' + yt1.toFixed(2) +
          'C' + (x1 - k).toFixed(1) + ' ' + yt1.toFixed(2) + ',' + (x0 + k).toFixed(1) + ' ' + ys1.toFixed(2) + ',' + x0.toFixed(1) + ' ' + ys1.toFixed(2) + 'Z';
        var col = (byId[l.source] || {}).color || '#c9c2b3';
        var dl = Math.round(i * 20 + 90), fw = Math.max(0, dx);
        defs += '<clipPath id="' + cid + i + '" clipPathUnits="userSpaceOnUse"><rect class="fx-sk-rev" x="' + x0.toFixed(1) + '" y="0" width="' + (revFull ? fw : 0).toFixed(1) + '" height="' + H + '" data-w="' + fw.toFixed(1) + '" data-d="' + dl + '"/></clipPath>';
        s += '<path class="fx-sk-link" clip-path="url(#' + cid + i + ')" data-li="' + i + '" data-s="' + FX.esc(l.source) + '" data-t="' + FX.esc(l.target) + '" d="' + d + '" fill="' + col + '" style="--d:' + dl + 'ms"/>';
      });
      nl.concat(nr).forEach(function (n) {
        var isL = n.side !== 'r';
        var nm = n.name, sub = FX.fmt(n.value, 0, true) + ' 篇';
        if (narrow && isL && nm.indexOf('·') > 0) { var ps = nm.split('·'); nm = ps[0]; sub = ps[1] + ' ' + sub; }
        if (!isL) nm = narrow ? (n.short || n.name) : n.name;
        var tx = isL ? xL - (narrow ? 4 : 9) : xR + nw + (narrow ? 4 : 9);
        s += '<text class="fx-sk-lab" x="' + tx.toFixed(1) + '" y="' + (n._cy - 2).toFixed(1) + '" text-anchor="' + (isL ? 'end' : 'start') + '" style="--d:' + (n._d + 240) + 'ms">' +
          '<tspan class="fx-sk-nm" x="' + tx.toFixed(1) + '">' + FX.esc(nm) + '</tspan>' +
          '<tspan class="fx-sk-v" x="' + tx.toFixed(1) + '" dy="' + (narrow ? 13 : 17) + '">' + FX.esc(sub) + '</tspan></text>';
        s += '<rect class="fx-sk-node" data-id="' + FX.esc(n.id) + '" data-side="' + (isL ? 'l' : 'r') + '" x="' + (isL ? xL : xR) + '" y="' + n._y.toFixed(1) + '" width="' + nw + '" height="' + Math.max(1, n._h).toFixed(1) + '" fill="' + (n.color || '#8d8577') + '" style="--d:' + n._d + 'ms"/>';
      });
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.innerHTML = '<defs>' + defs + '</defs>' + s;
    }

    /* 流带自左向右延伸：逐帧放宽每条流带的裁剪矩形（clipPath 里的 rect 不参与 CSS 过渡，只能用 rAF 驱动） */
    function runReveal() {
      revOn = true;
      if (revRaf) { cancelAnimationFrame(revRaf); revRaf = 0; }
      var rects = [].slice.call(svg.querySelectorAll('.fx-sk-rev'));
      if (!rects.length) return;
      if (reduce) {
        rects.forEach(function (r) { r.setAttribute('width', r.getAttribute('data-w')); });
        return;
      }
      var t0 = 0, dur = 980;
      function step(now) {
        if (!t0) t0 = now;
        var done = true;
        for (var i = 0; i < rects.length; i++) {
          var r = rects[i], d = +r.getAttribute('data-d') || 0, w = +r.getAttribute('data-w') || 0;
          var p = Math.max(0, Math.min(1, (now - t0 - d) / dur));
          if (p < 1) done = false;
          var e = 1 - Math.pow(1 - p, 4);
          r.setAttribute('width', (w * e).toFixed(2));
        }
        revRaf = done ? 0 : requestAnimationFrame(step);
      }
      revRaf = requestAnimationFrame(step);
    }

    function hit(e) {
      var n = e.target.closest && e.target.closest('.fx-sk-node');
      if (n) return { k: 'n', id: n.getAttribute('data-id'), el: n };
      var l = e.target.closest && e.target.closest('.fx-sk-link');
      if (l) return { k: 'l', id: l.getAttribute('data-li'), el: l };
      return null;
    }
    root.addEventListener('pointermove', function (e) {
      var h = hit(e);
      if (!h) {
        if (state.k) { state = { k: '', id: '' }; clearState(); }
        return;
      }
      if (state.k !== h.k || state.id !== h.id) {
        state = { k: h.k, id: h.id };
        clearState();
        if (h.k === 'n') focusNode(h.id); else focusLink(+h.id);
      }
      var hr = host.getBoundingClientRect();
      if (h.k === 'n') {
        var n = byId[h.id], r = h.el.getBoundingClientRect();
        tip.show(opt.tipNode ? opt.tipNode(n) : ('<b>' + FX.esc(n.name) + '</b>'), r.left - hr.left + r.width / 2, r.top - hr.top);
      } else {
        var l = links[+h.id];
        tip.show(opt.tipLink ? opt.tipLink(l) : ('<b>' + FX.esc(l.source + ' → ' + l.target) + '</b>'), e.clientX - hr.left, e.clientY - hr.top);
      }
    });
    root.addEventListener('pointerleave', function () {
      if (state.k) { state = { k: '', id: '' }; clearState(); }
    });

    draw();
    if (!bound) { bound = true; FX.whenVisible(root, function () { FX.play(root); runReveal(); }, opt.th != null ? opt.th : 0.12); }
    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        clearTimeout(rz);
        rz = setTimeout(function () { state = { k: '', id: '' }; clearState(); draw(); }, 140);
      }).observe(host);
    }
    return root;
  };

  window.FX = FX;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { FX.auto(); });
  else FX.auto();
})();
