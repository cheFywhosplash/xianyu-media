/* 封面标题：关键帧描边动画（原生 canvas）
   主标题先沿轮廓描边成型，停顿一下再填充；随后轮到副标题。
   描边阶段带金色外发光，填充成型后光晕归零。
   「有人看」三字改用毛笔字体（InkBrush 子集），填充时带枯笔飞白，
   成型后从笔画间持续散出细碎墨点（向右上方飘散、渐隐、循环）。 */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  var h1 = document.querySelector('.cover h1');
  var sub = document.querySelector('.cover .sub');
  if (!h1 || !sub) return;

  var mctx = document.createElement('canvas').getContext('2d');

  var MARKS = ['#ffffff', '#ffd77a']; // 描边色 / 白色描边
  var TITLE_GLOW = 30;
  var SUB_GLOW = 15;
  var TITLE_MS = 2600;
  var SUB_MS = 1900;
  var LEAD = 150;             // 开场稍等，先看勋章落下
  var GAP = 150;               // 两行之间的停顿
  var DRAW_END = 0.78;         // 0 → 78% 的时间画完轮廓
  var HOLD_END = 0.90;         // 78% → 90% 保持轮廓与光晕
  var DASH_SLACK = 2.5;        // 字形轮廓总长 ≈ 行宽 × 2.5

  function fontOf(cs) {
    return cs.fontStyle + ' ' + cs.fontWeight + ' ' + parseFloat(cs.fontSize) + 'px ' + cs.fontFamily;
  }
  function measureFont(font, ls, t) {
    mctx.font = font;
    if ('letterSpacing' in mctx) mctx.letterSpacing = ls || '0px';
    return mctx.measureText(t).width;
  }
  function measure(cs, t) {
    return measureFont(fontOf(cs), cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing, t);
  }
  function rgba(hex, a) {
    if (hex.charAt(0) !== '#') return hex;
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a.toFixed(3) + ')';
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* 判定一个字是"白字"还是"黄字"：黄暖色 r-b 差距大 */
  function isWarm(color) {
    var r, g, b;
    if (color.charAt(0) === '#') {
      var n = parseInt(color.slice(1), 16);
      r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255;
    } else {
      var m = color.match(/[\d.]+/g);
      if (!m || m.length < 3) return false;
      r = +m[0]; g = +m[1]; b = +m[2];
    }
    return (r - b) > 55 && r > 140;
  }

  /* 描边色与光晕色：白字 → 淡白，黄字 → 淡黄 */
  var TONE = {
    cool: { stroke: '38,30,20', glow: 'rgba(92,70,38,.34)' },
    warm: { stroke: '150,88,18', glow: 'rgba(198,128,36,.46)' }
  };

  /* 毛笔字参数：从 DOM 的 .brush 元素取字体与字号，保证 canvas 与 DOM 一致 */
  var brushSpan = h1.querySelector('.hl.brush');
  var brushSpec = null;
  if (brushSpan) {
    var bcs = getComputedStyle(brushSpan);
    var bfs = parseFloat(bcs.fontSize) || 0;
    if (bfs > 0) brushSpec = { bfs: bfs, bfont: '400 ' + bfs + 'px ' + bcs.fontFamily };
  }

  var groups = [];

  /* ---------- 建一个覆盖层：尺寸与标题块完全一致 ---------- */
  function build(host, spec) {
    host.style.position = 'relative';
    var layer = document.createElement('div');
    layer.className = 'stroke-layer';
    layer.setAttribute('aria-hidden', 'true');
    var cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block';
    layer.appendChild(cv);
    host.appendChild(layer);

    var cs = getComputedStyle(host);
    var fs = parseFloat(cs.fontSize);
    var lh = parseFloat(cs.lineHeight) || fs * 1.14;
    var W = layer.clientWidth || host.clientWidth;
    var H = layer.clientHeight || host.clientHeight;

    var g = {
      host: host, layer: layer, canvas: cv, ctx: cv.getContext('2d'),
      W: W, H: H, fs: fs, lh: lh, font: fontOf(cs), glow: spec.glow,
      ls: cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing,
      padY: 0, dpr: 1, brushItems: [], hasMotes: false, cacheOK: false, cache: null,
      items: [], spec: spec
    };

    var rows = spec.rows;
    var startY = Math.max(0, (H - lh * rows.length) / 2);

    rows.forEach(function (row, ri) {
      var y = startY + lh * ri + lh / 2;
      if (row.center) {
        g.items.push({ text: row.center, color: row.color, tone: isWarm(row.color) ? TONE.warm : TONE.cool, align: 'center', x: W / 2, y: y, w: measure(cs, row.center) });
      } else {
        var ws = row.parts.map(function (p) {
          return p.brush && brushSpec ? measureFont(brushSpec.bfont, '0px', p.t) : measure(cs, p.t);
        });
        var total = ws.reduce(function (a, b) { return a + b; }, 0);
        var x = Math.max(0, (W - total) / 2);
        row.parts.forEach(function (p, i) {
          var it = { text: p.t, color: p.c, tone: isWarm(p.c) ? TONE.warm : TONE.cool, align: 'left', x: x, y: y, w: ws[i] };
          if (p.brush && brushSpec) {
            it.brush = true;
            it.bfs = brushSpec.bfs;
            it.bfont = brushSpec.bfont;
            g.brushItems.push(it);
          }
          g.items.push(it);
          x += ws[i];
        });
      }
    });

    size(g);
    groups.push(g);
    return g;
  }

  function refreshMetrics(g) {
    var cs = getComputedStyle(g.host);
    g.fs = parseFloat(cs.fontSize) || g.fs;
    g.lh = parseFloat(cs.lineHeight) || g.fs * 1.14;
    g.font = fontOf(cs);
    g.ls = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    if (brushSpan) {
      var bcs2 = getComputedStyle(brushSpan);
      var b2 = parseFloat(bcs2.fontSize) || 0;
      if (b2 > 0) { brushSpec.bfs = b2; brushSpec.bfont = '400 ' + b2 + 'px ' + bcs2.fontFamily; }
    }
  }

  function size(g) {
    var dpr = Math.min(2.5, window.devicePixelRatio || 1);
    var W = g.layer.clientWidth || g.host.clientWidth;
    var H = g.layer.clientHeight || g.host.clientHeight;
    if (!W || !H) return false;
    g.W = W; g.H = H; g.dpr = dpr;
    refreshMetrics(g);
    // 视口变化后字号、字宽都要按新样式重算
    g.items.forEach(function (it) {
      if (it.brush && brushSpec) { it.bfs = brushSpec.bfs; it.bfont = brushSpec.bfont; }
      it.w = it.brush ? measureFont(it.bfont, '0px', it.text) : measureFont(g.font, g.ls, it.text);
    });
    g.padY = Math.ceil(g.fs * 0.34);           // 上下留白，避免毛笔字笔画超出标题盒被裁掉
    var cv = g.canvas, vh = H + g.padY * 2;
    g.canvas.style.position = 'absolute';
    g.canvas.style.left = '0';
    g.canvas.style.top = (-g.padY) + 'px';
    g.canvas.style.width = W + 'px';
    g.canvas.style.height = vh + 'px';
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(vh * dpr);
    var ctx = g.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, g.padY * dpr);
    // 重新摆位置（宽度变化时居中会变）
    var rows = g.spec.rows;
    var startY = Math.max(0, (H - g.lh * rows.length) / 2);
    var k = 0;
    rows.forEach(function (row, ri) {
      var y = startY + g.lh * ri + g.lh / 2;
      if (row.center) {
        g.items[k].x = W / 2; g.items[k].y = y; k++;
      } else {
        var total = row.parts.reduce(function (a, p, i) { return a + g.items[k + i].w; }, 0);
        var x = Math.max(0, (W - total) / 2);
        row.parts.forEach(function (p, i) {
          g.items[k].x = x; g.items[k].y = y;
          x += g.items[k].w;
          k++;
        });
      }
    });
    g.hasMotes = g.brushItems.length > 0;
    g.cacheOK = false;
    g.brushItems.forEach(function (it) { prepBrush(g, it); });
    return true;
  }

  /* ---------- 毛笔字：枯笔纹理层 + 墨点粒子 ---------- */
  function prepBrush(g, it) {
    var dpr = g.dpr;
    var lay = it.layer || (it.layer = document.createElement('canvas'));
    lay.width = g.canvas.width;
    lay.height = g.canvas.height;
    var c = lay.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, g.padY * dpr);
    c.clearRect(0, -g.padY, g.W, g.H + g.padY * 2);
    paintInk(c, g, it);
    it.motes = makeMotes(it);
  }

  function paintInk(c, g, it) {
    var fs = it.bfs, x = it.x, y = it.y;
    c.font = it.bfont;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    if ('letterSpacing' in c) c.letterSpacing = '0px';

    // 墨色：上浅下深，像浓墨在笔画里沉积
    var grd = c.createLinearGradient(0, y - fs * .62, 0, y + fs * .56);
    grd.addColorStop(0, '#e3941f');
    grd.addColorStop(.34, '#c86a10');
    grd.addColorStop(.72, '#a5530b');
    grd.addColorStop(1, '#813e09');

    c.save();
    c.fillStyle = grd; c.strokeStyle = grd;
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.lineWidth = fs * 0.048;                    // 加粗笔画，贴近重墨
    c.shadowColor = 'rgba(116,62,12,.30)';
    c.shadowBlur = fs * .055;
    c.shadowOffsetY = fs * .022;
    c.strokeText(it.text, x, y);
    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
    c.fillText(it.text, x, y);
    c.restore();

    // 枯笔飞白：在笔画内刮出细丝与碎点（destination-out 让底色透出来）
    var r = rng(4711);
    var x0 = x - fs * .06, x1 = x + it.w + fs * .06;
    var y0 = y - fs * .68, y1 = y + fs * .62;
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.strokeStyle = '#000'; c.fillStyle = '#000'; c.lineCap = 'round';
    var n = Math.round(40 + it.w / fs * 24);
    for (var i = 0; i < n; i++) {
      var sx = x0 + r() * (x1 - x0), sy = y0 + r() * (y1 - y0);
      var len = fs * (.10 + r() * r() * .52);
      var ang = (-.40 + r() * .80) + (r() < .22 ? (r() - .5) * 1.5 : 0);
      var ox = Math.cos(ang) * len, oy = Math.sin(ang) * len * .62;
      c.globalAlpha = .04 + r() * .16;
      c.lineWidth = .5 + r() * r() * 2.2;
      c.beginPath();
      c.moveTo(sx, sy);
      c.quadraticCurveTo(sx + ox * .5 + (r() - .5) * fs * .05, sy + oy * .5 + (r() - .5) * fs * .04, sx + ox, sy + oy);
      c.stroke();
    }
    for (var j = 0; j < 64; j++) {
      c.globalAlpha = .10 + r() * .46;
      c.beginPath();
      c.arc(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), .4 + r() * r() * 1.7, 0, 6.2832);
      c.fill();
    }
    c.restore();
  }

  /* 墨点：从「有人看」笔画间散出，向右上方飘散、渐隐，循环 */
  function makeMotes(it) {
    var r = rng(8821), fs = it.bfs, arr = [];
    for (var i = 0; i < 150; i++) {
      var tx = Math.pow(r(), .58);                 // 偏向文字右半
      var bx = it.x + it.w * (.06 + tx * .98);
      var by = it.y + (r() - .5) * fs * .92;
      var ang = (-1.15 + r() * 1.22);              // 约 -66° ~ +4°，多数朝右上
      var reach = fs * (.16 + Math.pow(r(), 1.7) * .95);
      arr.push({
        bx: bx, by: by,
        vx: Math.cos(ang) * reach, vy: Math.sin(ang) * reach,
        r: .55 + Math.pow(r(), 2.1) * 2.2,
        a: .20 + r() * .62,
        p: r(),
        s: .10 + r() * .24,                        // 每秒生命进度
        wob: r() * 6.283, ws: .5 + r() * 1.2, wa: 1.0 + r() * 2.6,
        warm: r() < .3
      });
    }
    return arr;
  }

  function drawMotes(g, ctx, now, k) {
    if (k <= 0 || !g.hasMotes) return;
    var t = now / 1000;
    ctx.save();
    for (var b = 0; b < g.brushItems.length; b++) {
      var it = g.brushItems[b], ms = it.motes;
      if (!ms) continue;
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        var ph = (m.p + t * m.s) % 1;
        var ea = Math.sin(Math.PI * ph);
        var al = m.a * Math.pow(ea, .8) * k;
        if (al <= .012) continue;
        var x = m.bx + m.vx * ph + Math.sin(t * m.ws + m.wob) * m.wa * ph;
        var y = m.by + m.vy * ph + Math.cos(t * m.ws * .8 + m.wob) * m.wa * .8 * ph - ph * ph * 5;
        ctx.globalAlpha = al;
        ctx.fillStyle = m.warm ? '#8d4208' : '#c4640e';
        var rr = m.r * (.72 + .55 * ph);
        // 沿漂移方向拉长成细小拖尾
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(m.vy, m.vx));
        ctx.beginPath();
        ctx.ellipse(0, 0, rr * (1 + 1.5 * ph * (m.r > 1.2 ? 1 : .3)), rr * .58, 0, 0, 6.2832);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawBrushItem(ctx, g, it, fillK, final) {
    if (!it.layer) return;
    var p = final ? 1 : fillK;
    if (p <= 0) return;
    ctx.save();
    if (p < 1) {
      // 落墨：从左往右扫出
      var xa = it.x - g.fs * .08, xb = it.x + it.w + g.fs * .08;
      var cut = xa + (xb - xa) * (1 - Math.pow(1 - p, 2));
      ctx.beginPath();
      ctx.rect(xa - 4, it.y - it.bfs * .9, cut - xa + 4, it.bfs * 1.8);
      ctx.clip();
    }
    ctx.drawImage(it.layer, 0, -g.padY, g.W, g.H + g.padY * 2);
    ctx.restore();
  }

  /* ---------- 画一帧：p 为该组进度 0~1 ---------- */
  function render(g, p, final, now) {
    var ctx = g.ctx;
    if (final && g.cacheOK) {
      if (!g.hasMotes) return;                 // 无墨点的组：最后一帧已留在画布上
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, g.canvas.width, g.canvas.height);
      ctx.drawImage(g.cache, 0, 0);
      ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, g.padY * g.dpr);
      drawMotes(g, ctx, now, 1);
      return;
    }

    ctx.clearRect(0, -g.padY, g.W, g.H + g.padY * 2);
    if (p <= 0 && !final) return;

    ctx.font = g.font;
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = g.ls;

    var draw = final ? 1 : Math.max(0, Math.min(1, p / DRAW_END));
    var fillK = final ? 1 : (p > HOLD_END ? Math.min(1, (p - HOLD_END) / (1 - HOLD_END)) : 0);
    var glowK = final ? 0 : (p < HOLD_END ? 1 : Math.max(0, 1 - (p - HOLD_END) / (1 - HOLD_END)));

    for (var i = 0; i < g.items.length; i++) {
      var it = g.items[i];
      if (it.brush) { drawBrushItem(ctx, g, it, fillK, final); continue; }
      var L = Math.max(240, Math.round(it.w * DASH_SLACK));
      ctx.textAlign = it.align;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([L, L]);
      ctx.lineDashOffset = L * (1 - draw);
      ctx.strokeStyle = 'rgba(' + it.tone.stroke + ',' + (0.62 + 0.3 * glowK).toFixed(3) + ')';
      ctx.shadowColor = it.tone.glow;
      ctx.shadowBlur = g.glow * glowK * (it.tone === TONE.cool ? 0.95 : 1);
      if (draw > 0) ctx.strokeText(it.text, it.x, it.y);

      if (fillK > 0) {
        ctx.shadowBlur = g.glow * glowK * 0.55;
        ctx.fillStyle = rgba(it.color, fillK);
        ctx.fillText(it.text, it.x, it.y);
      }
    }
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;

    if (g.hasMotes) drawMotes(g, ctx, now || 0, final ? 1 : clamp01(fillK * 1.25));

    if (final) {
      // 留存最终帧，后续只需叠加墨点
      var c = g.cache || (g.cache = document.createElement('canvas'));
      c.width = g.canvas.width; c.height = g.canvas.height;
      c.getContext('2d').drawImage(g.canvas, 0, 0);
      g.cacheOK = true;
    }
  }

  function run() {
    /* ---------- 时间轴：主标题先，副标题后 ---------- */
    var titleG = build(h1, {
      glow: TITLE_GLOW,
      rows: [
        { center: '发得多，', color: '#241e16' },
        { parts: [{ t: '是否等于', c: '#241e16' }, { t: '有人看', c: '#b05c0d', brush: true }, { t: '？', c: '#241e16' }] }
      ]
    });
    var subG = build(sub, {
      glow: SUB_GLOW,
      rows: [
        { center: '38 个县级融媒体微信公众号　·　4,668 篇推文', color: 'rgba(50,41,28,.80)' },
        { center: '一次关于"活跃"的核对', color: 'rgba(50,41,28,.80)' }
      ]
    });

    if (!size(titleG) || !size(subG)) return;

    h1.classList.add('stroking');
    sub.classList.add('stroking');

    var t0 = performance.now();
    var SUB_START = LEAD + TITLE_MS + GAP;
    var raf = null;

    function tick(now) {
      var t = now - t0;

      if (t < LEAD) {
        render(titleG, 0, false, now);
        render(subG, 0, false, now);
        raf = requestAnimationFrame(tick);
        return;
      }

      var pt = Math.min(1, (t - LEAD) / TITLE_MS);
      render(titleG, pt, pt >= 1, now);

      if (t < SUB_START) {
        raf = requestAnimationFrame(tick);
        return;
      }

      var ps = Math.min(1, (t - SUB_START) / SUB_MS);
      render(subG, ps, ps >= 1, now);
      // 副标题完成后仍保留循环：主标题上的墨点需要持续飘动
      raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);

    /* ---------- 尺寸变化：按新尺寸重绘静态结果 ---------- */
    var rz = null;
    addEventListener('resize', function () {
      clearTimeout(rz);
      rz = setTimeout(function () {
        if (!size(titleG) || !size(subG)) return;
        render(titleG, 1, true, performance.now());
        render(subG, 1, true, performance.now());
      }, 220);
    });
  }

  /* 等毛笔字体就绪后再排版，避免宽度先按回退字体算一遍 */
  if (document.fonts && document.fonts.load && brushSpec) {
    var ready = document.fonts.load('400 100px "InkBrush"', '有人看');
    var wait = new Promise(function (res) { setTimeout(res, 1200); });
    Promise.race([ready, wait]).then(run, run);
  } else {
    run();
  }
})();
