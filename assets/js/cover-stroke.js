/* 封面标题：关键帧描边动画（原生 canvas）
   主标题先沿轮廓描边成型，停顿一下再填充；随后轮到副标题。
   描边阶段带金色外发光，填充成型后光晕归零。 */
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
  function measure(cs, t) {
    mctx.font = fontOf(cs);
    if ('letterSpacing' in mctx) mctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    return mctx.measureText(t).width;
  }
  function rgba(hex, a) {
    if (hex.charAt(0) !== '#') return hex;
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a.toFixed(3) + ')';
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
    return (r - b) > 60 && r > 180;
  }

  /* 描边色与光晕色：白字 → 淡白，黄字 → 淡黄 */
  var TONE = {
    cool: { stroke: '255,255,255', glow: 'rgba(230,240,255,.78)' },
    warm: { stroke: '255,214,120', glow: 'rgba(255,198,74,.70)' }
  };

  var groups = [];

  /* ---------- 建一个覆盖层：尺寸与标题块完全一致 ---------- */
  function build(host, spec) {
    host.style.position = 'relative';
    var layer = document.createElement('div');
    layer.className = 'stroke-layer';
    layer.setAttribute('aria-hidden', 'true');
    var cv = document.createElement('canvas');
    cv.style.cssText = 'width:100%;height:100%;display:block';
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
      items: [], spec: spec
    };

    var rows = spec.rows;
    var startY = Math.max(0, (H - lh * rows.length) / 2);

    rows.forEach(function (row, ri) {
      var y = startY + lh * ri + lh / 2;
      if (row.center) {
        g.items.push({ text: row.center, color: row.color, tone: isWarm(row.color) ? TONE.warm : TONE.cool, align: 'center', x: W / 2, y: y, w: measure(cs, row.center) });
      } else {
        var ws = row.parts.map(function (p) { return measure(cs, p.t); });
        var total = ws.reduce(function (a, b) { return a + b; }, 0);
        var x = Math.max(0, (W - total) / 2);
        row.parts.forEach(function (p, i) {
          g.items.push({ text: p.t, color: p.c, tone: isWarm(p.c) ? TONE.warm : TONE.cool, align: 'left', x: x, y: y, w: ws[i] });
          x += ws[i];
        });
      }
    });

    size(g);
    groups.push(g);
    return g;
  }

  function size(g) {
    var dpr = Math.min(2.5, window.devicePixelRatio || 1);
    var W = g.layer.clientWidth || g.host.clientWidth;
    var H = g.layer.clientHeight || g.host.clientHeight;
    if (!W || !H) return false;
    g.W = W; g.H = H;
    g.canvas.width = Math.round(W * dpr);
    g.canvas.height = Math.round(H * dpr);
    g.canvas.style.width = W + 'px';
    g.canvas.style.height = H + 'px';
    var ctx = g.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    return true;
  }

  /* ---------- 画一帧：p 为该组进度 0~1 ---------- */
  function render(g, p, final) {
    var ctx = g.ctx;
    ctx.clearRect(0, 0, g.W, g.H);
    if (p <= 0 && !final) return;

    ctx.font = g.font;
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = g.ls;

    var draw = final ? 1 : Math.max(0, Math.min(1, p / DRAW_END));
    var fillK = final ? 1 : (p > HOLD_END ? Math.min(1, (p - HOLD_END) / (1 - HOLD_END)) : 0);
    var glowK = final ? 0 : (p < HOLD_END ? 1 : Math.max(0, 1 - (p - HOLD_END) / (1 - HOLD_END)));

    for (var i = 0; i < g.items.length; i++) {
      var it = g.items[i];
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
  }

  /* ---------- 时间轴：主标题先，副标题后 ---------- */
  var titleG = build(h1, {
    glow: TITLE_GLOW,
    rows: [
      { center: '发得多，', color: '#ffffff' },
      { parts: [{ t: '是否等于', c: '#ffffff' }, { t: '有人看', c: '#f8a602' }, { t: '？', c: '#ffffff' }] }
    ]
  });
  var subG = build(sub, {
    glow: SUB_GLOW,
    rows: [
      { center: '38 个县级融媒体微信公众号　·　4,668 篇推文', color: 'rgba(255,255,255,.72)' },
      { center: '一次关于"活跃"的核对', color: 'rgba(255,255,255,.72)' }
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
      render(titleG, 0, false);
      render(subG, 0, false);
      raf = requestAnimationFrame(tick);
      return;
    }

    var pt = Math.min(1, (t - LEAD) / TITLE_MS);
    render(titleG, pt, pt >= 1);

    if (t < SUB_START) {
      raf = requestAnimationFrame(tick);
      return;
    }

    var ps = Math.min(1, (t - SUB_START) / SUB_MS);
    render(subG, ps, ps >= 1);
    if (ps >= 1) { raf = null; return; }
    raf = requestAnimationFrame(tick);
  }

  raf = requestAnimationFrame(tick);

  /* ---------- 尺寸变化：按新尺寸重绘静态结果 ---------- */
  var rz = null;
  addEventListener('resize', function () {
    clearTimeout(rz);
    rz = setTimeout(function () {
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      if (!size(titleG) || !size(subG)) return;
      render(titleG, 1, true);
      render(subG, 1, true);
    }, 220);
  });
})();
