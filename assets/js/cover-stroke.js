/* 封面标题：关键帧描边动画（原生 canvas）
   主标题先沿轮廓描边成型，停顿一下再填充；随后轮到副标题。
   描边阶段带金色外发光，填充成型后光晕归零。
   「有人看」三字改用重墨粗书字体（InkBrush 子集，向右微倾），重墨飞白质感；
   出场是它自己的：执笔落墨、墨迹自左向右写出（与旁边文字同一时刻开始、同一时刻写满），
   写完像被风横着吹：从每个笔画右缘持续拉出水平墨丝、长墨痕、
   细尘与碎屑（带横向拖影），平行向右飘散渐隐。 */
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

  /* 墨色（浅底上的"墨"：赭墨） */
  var INK = {
    deep: '110,48,6',
    main: '150,72,10',
    warm: '186,100,18',
    light: '216,142,52',
    pale: '226,168,92'
  };

  /* 毛笔字形微调：略向右倾、稍收窄拉高，贴近参考图的重墨斜书外形 */
  var BTX = { sx: 0.93, sy: 1.06, skew: -7 };
  var BTK = Math.tan(BTX.skew * Math.PI / 180);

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

  /* ---------- 建一个覆盖层：覆盖标题块并向四周留出飞墨空间 ---------- */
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
      padY: 0, padL: 0, padR: 0, dpr: 1, brushItems: [], hasMotes: false, cacheOK: false, cache: null,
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
          return (p.brush && brushSpec ? measureFont(brushSpec.bfont, '0px', p.t) : measure(cs, p.t)) * (p.brush ? BTX.sx : 1);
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

  function setT(ctx, g) {
    ctx.setTransform(g.dpr, 0, 0, g.dpr, g.padL * g.dpr, g.padY * g.dpr);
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
      it.w = it.brush ? measureFont(it.bfont, '0px', it.text) * BTX.sx : measureFont(g.font, g.ls, it.text);
    });
    // 画布四周留白：上下防裁笔画，右侧留给飘散的墨尘，左、上、下少量余量
    g.padY = Math.ceil(g.fs * 0.34);
    g.padL = Math.ceil(g.fs * 0.22);
    g.padR = Math.ceil(g.fs * 2.75);
    var vw = W + g.padL + g.padR, vh = H + g.padY * 2;
    var cv = g.canvas;
    cv.style.position = 'absolute';
    cv.style.left = (-g.padL) + 'px';
    cv.style.top = (-g.padY) + 'px';
    cv.style.width = vw + 'px';
    cv.style.height = vh + 'px';
    cv.width = Math.round(vw * dpr);
    cv.height = Math.round(vh * dpr);
    var ctx = g.ctx;
    setT(ctx, g);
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

  /* ---------- 毛笔字：枯笔纹理层 + 飞散墨尘 ---------- */
  function prepBrush(g, it) {
    var dpr = g.dpr;
    var lay = it.layer || (it.layer = document.createElement('canvas'));
    lay.width = g.canvas.width;
    lay.height = g.canvas.height;
    var c = lay.getContext('2d');
    setT(c, g);
    c.clearRect(-g.padL, -g.padY, g.W + g.padL + g.padR, g.H + g.padY * 2);
    paintInk(c, g, it);
    it.edges = inkEdges(g, it);
    it.motes = makeMotes(it);
    // 落墨前沿的毛边抖动（按行固定，逐帧只随进度平移）
    it.edgeStep = Math.max(3, it.bfs * .11);
    var rj = rng(517);
    it.edgeJit = [];
    for (var jj = 0; jj < 48; jj++) it.edgeJit.push(rj() * 2 - 1);
  }

  /* 沿每一行扫描笔画最右缘：风从这些边上吹出去，墨迹自然成横向的带 */
  function inkEdges(g, it) {
    var lay = it.layer, dpr = g.dpr, out = [];
    var c = lay.getContext('2d');
    var x0 = Math.max(0, Math.floor((it.x - g.padL) * dpr));
    var x1 = Math.min(lay.width, Math.ceil((it.x + it.w + it.bfs * .24 + g.padL) * dpr));
    var y0 = Math.max(0, Math.floor((it.y - it.bfs * .72 + g.padY) * dpr));
    var y1 = Math.min(lay.height, Math.ceil((it.y + it.bfs * .66 + g.padY) * dpr));
    if (x1 - x0 < 2 || y1 - y0 < 2) return out;
    var data;
    try { data = c.getImageData(x0, y0, x1 - x0, y1 - y0).data; } catch (e) { return out; }
    var w = x1 - x0, h = y1 - y0;
    var stepY = Math.max(2, Math.round(it.bfs * .026 * dpr));
    for (var yy = 0; yy < h; yy += stepY) {
      var row = yy * w * 4, found = -1;
      for (var xx = w - 1; xx >= 0; xx--) {
        if (data[row + xx * 4 + 3] > 96) { found = xx; break; }
      }
      if (found >= 0 && found < w - 1) {
        out.push({
          x: (x0 + found) / dpr - g.padL,
          y: (y0 + yy) / dpr - g.padY
        });
      }
    }
    return out;
  }

  function paintInk(c, g, it) {
    var fs = it.bfs, x = it.x, y = it.y;
    c.font = it.bfont;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    var wl = measureFont(it.bfont, '0px', it.text);      // 变换前的字形推进宽度

    c.save();
    c.translate(x, y);
    c.transform(BTX.sx, 0, BTK, BTX.sy, 0, 0);            // 收窄、略拉高、向右倾

    // 墨色：浓墨为主，上缘略亮、下缘略沉
    var grd = c.createLinearGradient(0, -fs * .62, 0, fs * .56);
    grd.addColorStop(0, '#d47f17');
    grd.addColorStop(.30, '#b25c0d');
    grd.addColorStop(.72, '#93470a');
    grd.addColorStop(1, '#703207');

    c.fillStyle = grd; c.strokeStyle = grd;
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.lineWidth = fs * 0.014;                            // 字体本身已是粗笔，只补一点点厚度
    c.shadowColor = 'rgba(114,58,10,.30)';
    c.shadowBlur = fs * .06;
    c.shadowOffsetY = fs * .024;
    c.strokeText(it.text, 0, 0);
    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
    c.fillText(it.text, 0, 0);

    // 枯笔飞白：在笔画内刮出细丝与碎点（destination-out 让底色透出来）
    var r = rng(4711);
    var x0 = -fs * .06, x1 = wl + fs * .06;
    var y0 = -fs * .68, y1 = fs * .62;
    c.globalCompositeOperation = 'destination-out';
    c.strokeStyle = '#000'; c.fillStyle = '#000'; c.lineCap = 'round';
    var n = Math.round(46 + wl / fs * 26);
    for (var i = 0; i < n; i++) {
      var sx = x0 + r() * (x1 - x0), sy = y0 + r() * (y1 - y0);
      var len = fs * (.12 + r() * r() * .55);
      var ang = (-.40 + r() * .80) + (r() < .22 ? (r() - .5) * 1.5 : 0);
      var ox = Math.cos(ang) * len, oy = Math.sin(ang) * len * .62;
      c.globalAlpha = .05 + r() * .19;
      c.lineWidth = .5 + r() * r() * 2.4;
      c.beginPath();
      c.moveTo(sx, sy);
      c.quadraticCurveTo(sx + ox * .5 + (r() - .5) * fs * .05, sy + oy * .5 + (r() - .5) * fs * .04, sx + ox, sy + oy);
      c.stroke();
    }
    for (var j = 0; j < 66; j++) {
      c.globalAlpha = .10 + r() * .44;
      c.beginPath();
      c.arc(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), .4 + r() * r() * 1.7, 0, 6.2832);
      c.fill();
    }
    c.restore();
  }

  /* 飞墨：像参考图那样被风横向吹散 —— 墨丝 / 长墨痕 / 细尘 / 碎屑 / 淡墨雾 */
  function makeMotes(it) {
    var r = rng(8821), fs = it.bfs, m = { dust: [], streaks: [], smears: [], smudges: [], puffs: [], specks: [] };
    var i, o;
    // 墨粒粗细随字号缩放，小屏上不至于糊住笔画
    var sz = Math.max(.58, Math.min(1.12, fs / 122));
    var edges = it.edges && it.edges.length ? it.edges : null;

    // 起点：贴在笔画右缘（或极靠近），纵向只在边缘那一行上下轻微散开
    function start(inset) {
      var e = edges ? edges[Math.min(edges.length - 1, Math.floor(r() * edges.length))]
        : { x: it.x + it.w * (.35 + r() * .65), y: it.y + (r() + r() - 1) * fs * .34 };
      return {
        x: e.x - (inset == null ? r() * r() * .10 : inset) * fs + (r() - .5) * fs * .04,
        y: e.y + (r() + r() - 1) * fs * .032
      };
    }

    // 1) 墨丝：贴着字边拉出细短/细长的横丝，头部亮、向后渐隐
    for (i = 0; i < 158; i++) {
      var s2 = start(), shortS = r() < .40;
      var reach2 = fs * (shortS ? (.22 + r() * .56) : (.55 + Math.pow(r(), 1.45) * 2.6));
      o = {
        bx: s2.x, by: s2.y,
        vx: reach2 * (.92 + r() * .16),
        vy: (r() + r() - 1) * fs * (shortS ? .04 : .085),
        len: fs * (shortS ? (.20 + r() * .36) : (.46 + Math.pow(r(), 1.45) * 2.0)),
        w: (.55 + r() * r() * 2.1) * sz,
        a: shortS ? (.34 + r() * .36) : (.18 + r() * .28),
        p: r(), s: .15 + r() * .23,
        c: r() < .14 ? INK.pale : (r() < .46 ? INK.light : (r() < .80 ? INK.warm : INK.main))
      };
      m.streaks.push(o);
    }
    // 2) 长墨痕：极细极淡的横向长丝，拉出"风的线条"
    for (i = 0; i < 52; i++) {
      var s4 = start();
      o = {
        bx: s4.x, by: s4.y,
        vx: fs * (.9 + Math.pow(r(), 1.2) * 2.55),
        vy: (r() + r() - 1) * fs * .04,
        len: fs * (1.15 + Math.pow(r(), 1.3) * 2.35),
        w: (.5 + r() * .85) * sz,
        a: .085 + r() * .105,
        p: r(), s: .07 + r() * .10,
        c: r() < .34 ? INK.light : (r() < .72 ? INK.warm : INK.main)
      };
      m.smears.push(o);
    }
    // 3) 细尘：小而亮的颗粒，越向右越被拉成短横点
    for (i = 0; i < 430; i++) {
      var s0 = start(), reach = fs * (.22 + Math.pow(r(), 1.7) * 2.65);
      o = {
        bx: s0.x, by: s0.y,
        vx: reach * (.9 + r() * .2),
        vy: (r() + r() - 1) * fs * (.028 + .08 * r()),
        r: (.34 + Math.pow(r(), 2.2) * 1.4) * sz,
        a: .42 + r() * .54,
        p: r(), s: .13 + r() * .26,
        c: r() < .16 ? INK.pale : (r() < .46 ? INK.light : (r() < .80 ? INK.warm : INK.main))
      };
      m.dust.push(o);
    }
    // 4) 碎屑：被撕下来的小墨片，不翻滚，略横向拉长
    for (i = 0; i < 22; i++) {
      var s1 = start(), reach1 = fs * (.4 + Math.pow(r(), 1.3) * 2.15);
      o = {
        bx: s1.x, by: s1.y, vx: reach1, vy: (r() + r() - 1) * fs * .085,
        r: (1.0 + r() * 1.9) * sz,
        a: .30 + r() * .38,
        p: r(), s: .12 + r() * .17,
        rot: (r() - .5) * .85,
        c: r() < .34 ? INK.deep : (r() < .64 ? INK.main : INK.warm)
      };
      m.specks.push(o);
    }
    // 4b) 拖痕：较粗的软墨拖抹，像笔锋被风扯开的一道道抹痕
    for (i = 0; i < 34; i++) {
      var s5 = start();
      o = {
        bx: s5.x, by: s5.y,
        vx: fs * (.42 + Math.pow(r(), 1.3) * 1.95),
        vy: (r() + r() - 1) * fs * .05,
        len: fs * (.34 + Math.pow(r(), 1.4) * 1.35),
        w: (1.5 + r() * 2.3) * sz,
        a: .10 + r() * .15,
        p: r(), s: .12 + r() * .16,
        c: r() < .26 ? INK.pale : (r() < .58 ? INK.light : (r() < .84 ? INK.warm : INK.main))
      };
      m.smudges.push(o);
    }
    // 5) 淡墨雾：横向拉长的薄雾，垫在最后面
    for (i = 0; i < 18; i++) {
      var s3 = start(), reach3 = fs * (.5 + Math.pow(r(), 1.2) * 2.0);
      o = {
        bx: s3.x, by: s3.y, vx: reach3, vy: (r() + r() - 1) * fs * .07,
        r: fs * (.09 + r() * .18),
        a: .06 + r() * .06,
        p: r(), s: .06 + r() * .07
      };
      m.puffs.push(o);
    }
    return m;
  }

  /* 淡墨雾：预渲染一枚柔边圆斑，按需缩放绘制 */
  var puffCache = {};
  function puffSprite(color) {
    if (puffCache[color]) return puffCache[color];
    var c = document.createElement('canvas');
    c.width = c.height = 64;
    var x = c.getContext('2d');
    var gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(' + color + ',.9)');
    gr.addColorStop(.42, 'rgba(' + color + ',.42)');
    gr.addColorStop(1, 'rgba(' + color + ',0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    puffCache[color] = c;
    return c;
  }

  function drawMotes(g, ctx, now, k) {
    if (k <= 0 || !g.hasMotes) return;
    var t = now / 1000;
    ctx.save();
    ctx.lineCap = 'round';
    var puff = puffSprite('208,138,52');
    for (var b = 0; b < g.brushItems.length; b++) {
      var it = g.brushItems[b], m = it.motes;
      if (!m) continue;
      var i, o, ph, ease, x, y, al;

      // 1) 淡墨雾（横向椭圆薄雾）
      for (i = 0; i < m.puffs.length; i++) {
        o = m.puffs[i];
        ph = (o.p + t * o.s) % 1;
        ease = Math.sin(Math.PI * ph);
        al = o.a * ease * k;
        if (al <= .004) continue;
        x = o.bx + o.vx * ph;
        y = o.by + o.vy * ph;
        var R = o.r * (.8 + 1.25 * ph);
        ctx.globalAlpha = al;
        ctx.drawImage(puff, x - R * 2.05, y - R * .62, R * 4.1, R * 1.24);
      }

      // 2) 长墨痕（极细横向长丝，头亮尾隐）
      ctx.globalAlpha = 1;
      for (i = 0; i < m.smears.length; i++) {
        o = m.smears[i];
        ph = (o.p + t * o.s) % 1;
        ease = Math.pow(1 - ph, .55) * Math.min(1, ph / .10);
        al = o.a * ease * k;
        if (al <= .004) continue;
        var shx = o.bx + o.vx * ph;
        var sy = o.by + o.vy * ph;
        var stl = o.len * (.40 + .95 * ph);
        var stx = shx - stl;
        var sg = ctx.createLinearGradient(stx, 0, shx, 0);
        sg.addColorStop(0, 'rgba(' + o.c + ',0)');
        sg.addColorStop(.62, 'rgba(' + o.c + ',' + (al * .5).toFixed(3) + ')');
        sg.addColorStop(1, 'rgba(' + o.c + ',' + al.toFixed(3) + ')');
        ctx.strokeStyle = sg;
        ctx.lineWidth = o.w * (1 - .3 * ph);
        ctx.beginPath();
        ctx.moveTo(stx, sy);
        ctx.lineTo(shx, sy);
        ctx.stroke();
      }

      // 2b) 拖痕（较粗的软抹痕）
      for (i = 0; i < m.smudges.length; i++) {
        o = m.smudges[i];
        ph = (o.p + t * o.s) % 1;
        ease = Math.pow(1 - ph, .75) * Math.min(1, ph / .12);
        al = o.a * ease * k;
        if (al <= .006) continue;
        var mhx = o.bx + o.vx * ph;
        var mhy = o.by + o.vy * ph;
        var mtl = o.len * (.5 + .8 * ph);
        var mtx = mhx - mtl;
        var mg = ctx.createLinearGradient(mtx, 0, mhx, 0);
        mg.addColorStop(0, 'rgba(' + o.c + ',0)');
        mg.addColorStop(.45, 'rgba(' + o.c + ',' + (al * .42).toFixed(3) + ')');
        mg.addColorStop(.82, 'rgba(' + o.c + ',' + (al * .9).toFixed(3) + ')');
        mg.addColorStop(1, 'rgba(' + o.c + ',0)');
        ctx.strokeStyle = mg;
        ctx.lineWidth = Math.max(.8, o.w * (1 - .25 * ph));
        ctx.beginPath();
        ctx.moveTo(mtx, mhy);
        ctx.lineTo(mhx, mhy);
        ctx.stroke();
      }

      // 3) 墨丝（主线：头在右、尾拖向左，随时间拉长变淡）
      for (i = 0; i < m.streaks.length; i++) {
        o = m.streaks[i];
        ph = (o.p + t * o.s) % 1;
        ease = Math.pow(1 - ph, .62) * Math.min(1, ph / .09);
        al = o.a * ease * k;
        if (al <= .006) continue;
        var hx = o.bx + o.vx * ph;
        var hy = o.by + o.vy * ph;
        var tl = o.len * (.36 + 1.0 * ph);
        var tx0 = hx - tl;
        var gr = ctx.createLinearGradient(tx0, 0, hx, 0);
        gr.addColorStop(0, 'rgba(' + o.c + ',0)');
        gr.addColorStop(.5, 'rgba(' + o.c + ',' + (al * .48).toFixed(3) + ')');
        gr.addColorStop(.86, 'rgba(' + o.c + ',' + (al * .9).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(' + o.c + ',' + al.toFixed(3) + ')');
        ctx.strokeStyle = gr;
        ctx.lineWidth = Math.max(.45, o.w * (1 - .34 * ph));
        ctx.beginPath();
        ctx.moveTo(tx0, hy);
        ctx.lineTo(hx, hy);
        ctx.stroke();
      }

      // 4) 细尘（亮点，横向拉成短横）
      for (i = 0; i < m.dust.length; i++) {
        o = m.dust[i];
        ph = (o.p + t * o.s) % 1;
        ease = Math.pow(1 - ph, .85) * Math.min(1, ph / .08);
        al = o.a * ease * k;
        if (al <= .008) continue;
        x = o.bx + o.vx * ph;
        y = o.by + o.vy * ph;
        var rr = o.r * (1 - .2 * ph);
        ctx.globalAlpha = al;
        ctx.fillStyle = 'rgb(' + o.c + ')';
        ctx.beginPath();
        ctx.ellipse(x, y, rr * (1.25 + 2.35 * ph), rr * .58, 0, 0, 6.2832);
        ctx.fill();
      }

      // 5) 碎屑（小墨片，略朝水平方向拉长，不旋转翻飞）
      for (i = 0; i < m.specks.length; i++) {
        o = m.specks[i];
        ph = (o.p + t * o.s) % 1;
        ease = Math.pow(1 - ph, .55) * Math.min(1, ph / .08);
        al = o.a * ease * k;
        if (al <= .008) continue;
        x = o.bx + o.vx * ph;
        y = o.by + o.vy * ph;
        var fr = o.r * (1 - .28 * ph);
        ctx.globalAlpha = al;
        ctx.fillStyle = 'rgb(' + o.c + ')';
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(o.rot);
        ctx.beginPath();
        ctx.moveTo(-fr * 1.5, 0);
        ctx.lineTo(-fr * .25, -fr * .58);
        ctx.lineTo(fr * 1.6, -fr * .14);
        ctx.lineTo(fr * .6, fr * .66);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /* 毛笔出场：执笔落墨 —— 墨迹自左向右写出，笔锋前沿带毛边与湿墨光晕；
     起笔与收笔时刻和旁边文字的描边→填充完全同步（p: 0 → 1） */
  function drawBrushItem(ctx, g, it, p, final) {
    if (!it.layer) return;
    var pp = final ? 1 : Math.max(0, Math.min(1, p));
    if (pp <= 0) return;
    var fs = it.bfs;
    var xa = it.x - fs * .46, xb = it.x + it.w + fs * .30;
    var yTop = it.y - fs * 1.05, yBot = it.y + fs * 1.05;
    var rv = 1 - Math.pow(1 - pp, 1.55);          // 起笔快、收笔缓，正中 p=1 收满
    var cut = xa + (xb - xa) * rv;
    var full = rv >= .9995;

    ctx.save();
    ctx.shadowBlur = 0;
    if (!full) {
      var step = it.edgeStep || fs * .11, jit = it.edgeJit || [0];
      ctx.beginPath();
      ctx.moveTo(xa - 2, yTop);
      ctx.lineTo(cut, yTop);
      var k = 0;
      for (var yy = yTop; yy < yBot; yy += step, k++) {
        var j = jit[k % jit.length] * fs * .17;
        var wob = Math.sin(k * 1.9 + pp * 17) * fs * .045;
        ctx.lineTo(cut + j + wob, Math.min(yBot, yy + step));
      }
      ctx.lineTo(cut, yBot);
      ctx.lineTo(xa - 2, yBot);
      ctx.closePath();
      ctx.clip();
    }
    ctx.drawImage(it.layer, -g.padL, -g.padY, g.W + g.padL + g.padR, g.H + g.padY * 2);
    ctx.restore();

    // 笔锋处湿墨光晕：随写出方向移动，收笔前淡出
    if (!full && pp > .015) {
      var gw = fs * .34;
      var ga = .46 * Math.min(1, pp / .10) * (1 - Math.pow(pp, 6));
      if (ga > .004) {
        var gr = ctx.createRadialGradient(0, 0, 0, 0, 0, gw);
        gr.addColorStop(0, 'rgba(233,170,86,' + (ga * .85).toFixed(3) + ')');
        gr.addColorStop(.45, 'rgba(214,140,52,' + (ga * .36).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(200,120,36,0)');
        ctx.save();
        ctx.translate(cut, it.y - fs * .02);
        ctx.scale(.62, 1.5);
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(0, 0, gw, 0, 6.2832);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  /* ---------- 画一帧：p 为该组进度 0~1 ---------- */
  function render(g, p, final, now) {
    var ctx = g.ctx;
    if (final && g.cacheOK) {
      if (!g.hasMotes) return;                 // 无飞墨的组：最后一帧已留在画布上
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, g.canvas.width, g.canvas.height);
      ctx.drawImage(g.cache, 0, 0);
      setT(ctx, g);
      drawMotes(g, ctx, now, 1);
      return;
    }

    ctx.clearRect(-g.padL, -g.padY, g.W + g.padL + g.padR, g.H + g.padY * 2);
    if (p <= 0 && !final) return;

    ctx.font = g.font;
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = g.ls;

    var draw = final ? 1 : Math.max(0, Math.min(1, p / DRAW_END));
    var fillK = final ? 1 : (p > HOLD_END ? Math.min(1, (p - HOLD_END) / (1 - HOLD_END)) : 0);
    var glowK = final ? 0 : (p < HOLD_END ? 1 : Math.max(0, 1 - (p - HOLD_END) / (1 - HOLD_END)));

    for (var i = 0; i < g.items.length; i++) {
      var it = g.items[i];
      // 毛笔字保留自己的落墨写出动效，但按同一时间轴（同起同收）
      if (it.brush) { drawBrushItem(ctx, g, it, final ? 1 : p, final); continue; }
      ctx.font = g.font;
      if ('letterSpacing' in ctx) ctx.letterSpacing = g.ls;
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

    if (g.hasMotes) drawMotes(g, ctx, now || 0, final ? 1 : clamp01(fillK * 1.35 - .1));

    if (final) {
      // 留存最终帧，后续只需叠加飞墨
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
      // 副标题完成后仍保留循环：主标题上的飞墨需要持续飘动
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
