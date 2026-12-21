/* 第一章 图 2｜四象限互动终端
   左栏四个象限按键 → 右上台面闪烁一幕场景 → 右下信息框；
   点场景里的任意头像，右下信息框换成该公众号的明细。 */
(function () {
  var root = document.getElementById('quadlab');
  if (!root || !window.DATA) return;
  var A = window.DATA.accounts;
  var mqReduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(mqReduce && mqReduce.matches);

  var fmt = window.fmt || function (n) { return n >= 10000 ? (n / 10000).toFixed(1).replace('.0', '') + '万' : Math.round(n).toLocaleString('en-US'); };
  var fmtFull = window.fmtFull || function (n) { return Math.round(n).toLocaleString('en-US'); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function pct(x) { return x.toFixed(1) + '%'; }
  function rateStr(x) { return x.toFixed(x % 1 === 0 ? 1 : 2); }

  /* 头像：badges.js 的路径相对站点根，子页补 '../' */
  var BADGE = {};
  (window.BADGES || []).forEach(function (b) { BADGE[b.n] = '../' + b.s; });
  function avOf(a) { return BADGE[a.name] || '../assets/avatars/av01.jpg'; }

  /* 与图 1 相同的中位线划分象限 */
  function med(arr) {
    var s = arr.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  var mx = med(A.map(function (d) { return d.rate; }));
  var my = med(A.map(function (d) { return d.mean; }));

  var TOTN = A.reduce(function (s, a) { return s + a.n; }, 0);
  var TOTT = A.reduce(function (s, a) { return s + a.total; }, 0);
  var BYNAME = {};
  A.forEach(function (a) { BYNAME[a.name] = a; });

  var Q = {
    hh: { k: '高发高效', title: '三轮车上的糖葫芦' },
    lh: { k: '低发高效', title: 'logo 三消' },
    hl: { k: '高发低效', title: '十根细线，十颗小球' },
    ll: { k: '低发低效', title: '一桌 9 颗台球' }
  };
  Object.keys(Q).forEach(function (id) {
    var g = Q[id];
    g.accounts = A.filter(function (a) {
      var hiRate = a.rate > mx, hiMean = a.mean > my;
      return hiRate ? (hiMean ? 'hh' : 'hl') === id : (hiMean ? 'lh' : 'll') === id;
    }).sort(function (a, b) { return b.total - a.total; });
    g.count = g.accounts.length;
    g.n = g.accounts.reduce(function (s, a) { return s + a.n; }, 0);
    g.total = g.accounts.reduce(function (s, a) { return s + a.total; }, 0);
    g.nShare = g.n / TOTN * 100;
    g.tShare = g.total / TOTT * 100;
    g.mean = g.total / g.n;
    g.rateSum = g.accounts.reduce(function (s, a) { return s + a.rate; }, 0);
  });

  Q.hh.desc = '发得多，也真有人看。' + Q.hh.count + ' 个号用 ' + pct(Q.hh.nShare) + ' 的推文拿走 ' + pct(Q.hh.tShare) + ' 的阅读，是四个象限里唯一两头都占的。';
  Q.lh.desc = '发得不算勤，阅读却很实在。' + Q.lh.count + ' 个号贡献 ' + pct(Q.lh.nShare) + ' 的推文，拿到 ' + pct(Q.lh.tShare) + ' 的阅读；桐乡发布篇均 16,970，全样本第二。';
  Q.hl.desc = '最用力，却最少被看见。' + Q.hl.count + ' 个号合计每天推送约 ' + Math.round(Q.hl.rateSum) + ' 条，占 ' + pct(Q.hl.nShare) + ' 的推文，只换回 ' + pct(Q.hl.tShare) + ' 的阅读。';
  Q.ll.desc = '发得少，看得也少。' + Q.ll.count + ' 个号占 ' + pct(Q.ll.nShare) + ' 的推文、' + pct(Q.ll.tShare) + ' 的阅读，组内篇均 ' + fmtFull(Math.round(Q.ll.mean)) + '；今日逊克只有 664。';

  /* ---------- DOM ---------- */
  var keysEl = root.querySelectorAll('.qkey');
  var scenesEl = root.querySelector('#qScenes');
  var stageEl = root.querySelector('#qStage');
  var capT = root.querySelector('#qCapT');
  var capH = root.querySelector('#qCapH');
  var infoEl = root.querySelector('#qInfo');

  var state = { q: null, acc: null, poolPot: null };
  var timers = [];
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  /* ---------- 颜色 ---------- */
  var HPAL = [
    ['#f7cf7c', '#c9861a'], ['#f2ab92', '#b03f28'], ['#aecde8', '#48789e'], ['#c2e2c5', '#4f8a5e'],
    ['#e9c6e2', '#94558a'], ['#f3de9c', '#b8912c'], ['#bcd6dd', '#3f7483'], ['#f3b99e', '#b45a35'],
    ['#cdd2ef', '#5a64a0'], ['#f1c3b6', '#9c4030']
  ];
  var POOL = [
    ['#e46a55', '#9c2b1e'], ['#f3bd61', '#c47a12'], ['#7fbb90', '#2f6b4a'], ['#93b8dd', '#2f5f8f'],
    ['#bd97da', '#653d8e'], ['#958f82', '#2b2822'], ['#dc8074', '#7f2420'], ['#f4d471', '#c29a1c'],
    ['#93a5e3', '#3c4f9e'], ['#e8a37c', '#a8552a']
  ];

  /* ---------- 糖葫芦场景：三轮车，两根挂着头像的糖葫芦插在车上的红筒里 ---------- */
  var HH_YS = [57, 79, 101, 123];              /* 四颗头像球的纵向位置（viewBox 640×300） */
  var HH_XS = [[200, 202, 204, 206], [244, 242, 240, 238]];  /* 左串、右串略呈 V 形插进筒里 */
  var HH_BB = { x: 146, y: 38, w: 152, h: 126, fx: 222, fy: 101 }; /* 镜头推近的对焦框与中心 */

  function triSvg() {
    var cx = 222, cy = 131;
    var fan = [-66, -52, -38, 38, 52, 66];
    var lens = [62, 72, 78, 78, 72, 62];
    var deco = '';
    for (var i = 0; i < fan.length; i++) {
      var rad = fan[i] * Math.PI / 180, ux = Math.sin(rad), uy = -Math.cos(rad), len = lens[i];
      deco += '<line x1="' + cx + '" y1="' + cy + '" x2="' + (cx + ux * len).toFixed(1) + '" y2="' + (cy + uy * len).toFixed(1) + '" stroke="#8a5a2b" stroke-width="3" stroke-linecap="round"/>';
      for (var j = 0; j < 3; j++) {
        var f = 0.52 + j * 0.21;
        var x = cx + ux * len * f, y = cy + uy * len * f;
        var r = j === 2 ? 6.4 : 7.4;
        var fill = (i + j) % 2 ? '#d94b2e' : '#ee8a2c';
        deco += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="' + fill + '" stroke="#241e16" stroke-width="2"/>' +
          '<ellipse cx="' + (x - r * 0.28).toFixed(1) + '" cy="' + (y - r * 0.32).toFixed(1) + '" rx="' + (r * 0.26).toFixed(1) + '" ry="' + (r * 0.17).toFixed(1) + '" fill="rgba(255,255,255,.55)" transform="rotate(-28 ' + (x - r * 0.28).toFixed(1) + ' ' + (y - r * 0.32).toFixed(1) + ')"/>';
      }
    }
    /* 两根主角竹签：从筒口向上略分开，头像球由 HTML 叠在签上 */
    var sticks =
      '<line x1="198" y1="46" x2="208" y2="148" stroke="#8a5a2b" stroke-width="3.8" stroke-linecap="round"/>' +
      '<line x1="246" y1="46" x2="236" y2="148" stroke="#8a5a2b" stroke-width="3.8" stroke-linecap="round"/>';
    return '<svg class="tri-svg" viewBox="0 0 640 300" aria-hidden="true">' +
      '<ellipse cx="336" cy="304" rx="236" ry="7" fill="rgba(70,50,25,.10)"/>' +
      '<path d="M44 304H608" stroke="#c3b49b" stroke-width="3" stroke-linecap="round" fill="none"/>' +
      '<path d="M72 288h24M52 274h20M500 290h34M568 283h16" stroke="#d3c5ad" stroke-width="2.4" stroke-linecap="round" fill="none"/>' +
      '<path d="M36 226h28M40 244h20M24 208h22" stroke="rgba(36,30,22,.30)" stroke-width="3.4" stroke-linecap="round" fill="none"/>' +
      /* 远侧后轮 */
      '<circle cx="207" cy="242" r="42" fill="#efe2ca" stroke="#241e16" stroke-width="4"/>' +
      '<circle cx="207" cy="242" r="8" fill="#c5b497" stroke="#241e16" stroke-width="2.4"/>' +
      /* 车架 */
      '<g fill="none" stroke="#b23a2c" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M176 250L352 236L338 160L448 152"/>' +
        '<path d="M352 236L448 168"/>' +
        '<path d="M448 152L504 264"/>' +
      '</g>' +
      '<path d="M186 240L346 225M186 260L354 246" stroke="#6f6757" stroke-width="2" fill="none" stroke-dasharray="5 3"/>' +
      /* 近侧后轮 */
      '<circle cx="176" cy="250" r="46" fill="#fdf7e9" stroke="#241e16" stroke-width="5"/>' +
      '<circle cx="176" cy="250" r="36" fill="none" stroke="rgba(120,94,58,.26)" stroke-width="2"/>' +
      '<path d="M176 204V296M130 250H222M143 217L209 283M209 217L143 283" stroke="#d3c3a8" stroke-width="2.4" fill="none"/>' +
      '<circle cx="176" cy="250" r="8" fill="#fdf7e9" stroke="#241e16" stroke-width="3.4"/>' +
      /* 前轮 */
      '<circle cx="504" cy="264" r="38" fill="#fdf7e9" stroke="#241e16" stroke-width="5"/>' +
      '<circle cx="504" cy="264" r="29" fill="none" stroke="rgba(120,94,58,.26)" stroke-width="2"/>' +
      '<path d="M504 226V302M466 264H542M477 237L531 291M531 237L477 291" stroke="#d3c3a8" stroke-width="2.2" fill="none"/>' +
      '<circle cx="504" cy="264" r="7" fill="#fdf7e9" stroke="#241e16" stroke-width="3.4"/>' +
      /* 曲柄、链条齿盘 */
      '<circle cx="352" cy="236" r="13" fill="#fdf7e9" stroke="#241e16" stroke-width="4"/>' +
      '<path d="M352 236L366 250" stroke="#241e16" stroke-width="4" stroke-linecap="round"/>' +
      '<rect x="357" y="247" width="18" height="6" rx="2" fill="#241e16"/>' +
      /* 车座 */
      '<path d="M318 158Q334 146 364 150L366 160Q342 164 320 166Z" fill="#6b4a2c" stroke="#241e16" stroke-width="4" stroke-linejoin="round"/>' +
      /* 车把 */
      '<path d="M448 152L446 130Q446 120 460 116L480 112" fill="none" stroke="#241e16" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M472 114L487 111" stroke="#b23a2c" stroke-width="9" stroke-linecap="round"/>' +
      /* 车斗 */
      '<rect x="104" y="156" width="228" height="68" rx="9" fill="#e3b878" stroke="#241e16" stroke-width="4.4"/>' +
      '<path d="M104 172H332M104 188H332M104 204H332" stroke="rgba(92,62,28,.30)" stroke-width="2"/>' +
      '<path d="M144 158V222M180 158V222M216 158V222M252 158V222M288 158V222M324 158V222" stroke="rgba(92,62,28,.24)" stroke-width="2"/>' +
      '<rect x="104" y="156" width="228" height="13" rx="6" fill="#cf9a58" stroke="#241e16" stroke-width="4"/>' +
      /* 绿垫 + 后排装饰糖葫芦 + 红插筒 */
      '<ellipse cx="222" cy="153" rx="42" ry="7" fill="#6f9a7a" stroke="#241e16" stroke-width="3.6"/>' +
      '<g class="tri-deco">' + deco + '</g>' + sticks +
      '<path d="M188 131Q192 154 222 155Q252 154 256 131Z" fill="#b23a2c" stroke="#241e16" stroke-width="4" stroke-linejoin="round"/>' +
      '<ellipse cx="222" cy="131" rx="34" ry="8" fill="#8f2d22" stroke="#241e16" stroke-width="4"/>' +
      '<path d="M200 147Q204 138 214 133" fill="none" stroke="rgba(255,255,255,.38)" stroke-width="3" stroke-linecap="round"/>' +
    '</svg>';
  }

  function hhHTML() {
    var list = Q.hh.accounts, avs = '';
    for (var s = 0; s < 2; s++) {
      for (var i = 0; i < 4; i++) {
        var a = list[s * 4 + i];
        var x = HH_XS[s][i], y = HH_YS[i];
        avs += '<button class="haw ' + (s ? 'r' : 'l') + '" type="button" data-acc="' + esc(a.name) + '" aria-label="查看 ' + esc(a.name) + ' 的数据" ' +
          'style="left:' + (x / 640 * 100).toFixed(3) + '%;top:' + (y / 300 * 100).toFixed(3) + '%">' +
          '<span class="haw-in"><img src="' + avOf(a) + '" alt="" loading="lazy" decoding="async" draggable="false"></span>' +
          '<span class="sk-nm">' + esc(a.name) + '</span></button>';
      }
    }
    return '<div class="qscene sc-hh">' +
      '<div class="hh-stage"><div class="hh-cam">' +
        '<div class="hh-svg">' + triSvg() + '</div>' +
        '<div class="hh-avs">' + avs + '</div>' +
      '</div></div>' +
    '</div>';
  }

  /* ---------- logo 三消：整屏 logo 格子，交换上下左右相邻两格，3 个相同连成一线即消除并解锁该号内容分析 ---------- */
  /* 每个号一种格子色（上亮 / 本色 / 暗面） */
  var LH_TONES = [
    ['#ff9a80', '#e25a3d', '#a8321f'], ['#ffc06b', '#ef9026', '#b4610d'], ['#ffe07a', '#eebc2c', '#b98a0e'],
    ['#bfe37b', '#83b534', '#537f15'], ['#8fdcad', '#35a86f', '#1a7950'], ['#84dcd7', '#26a6a1', '#117075'],
    ['#93c8f3', '#438fda', '#215e9f'], ['#aeb8f6', '#6874d6', '#3d49a2'], ['#cba2f1', '#9157d0', '#5e2f96'],
    ['#f4a1ce', '#d3579f', '#96326c'], ['#e3b684', '#b77b39', '#7c4c1e']
  ];
  var lhGame = null, lhSave = null, lhHintShown = false;

  /* 桌面 7×7（49 格）、窄屏 6×6（36 格） */
  function lhDims() { return root.clientWidth >= 600 ? 7 : 6; }

  function lhHTML() {
    var list = Q.lh.accounts, n = lhDims(), dots = '';
    list.forEach(function (a) { dots += '<i class="lh-dot" data-dot="' + esc(a.name) + '"></i>'; });
    return '<div class="qscene sc-lh">' +
      '<div class="lh-hud">' +
        '<span class="lh-dots" aria-hidden="true">' + dots + '</span>' +
        '<span class="lh-stat"><b data-lh-done>0</b> / ' + list.length + ' 个<i>·</i>步数 <b data-lh-step>0</b><i>·</i><span data-lh-time>00:00</span></span>' +
      '</div>' +
      '<div class="lh-board">' +
        '<div class="lh-grid" style="--cols:' + n + ';--rows:' + n + '" role="group" aria-label="低发高效 ' + list.length + ' 个号，' + (n * n) + ' 格 logo 三消"></div>' +
      '</div>' +
      '<div class="lh-toast" role="status" aria-live="polite"></div>' +
      '<div class="lh-clear" role="status">' +
        '<b>' + list.length + ' 个号的内容分析全部解锁</b>' +
        '<span data-lh-sum>' + list.length + ' 个号的内容分析已全部解锁</span>' +
        '<button class="lh-again" type="button">再来一局</button>' +
      '</div>' +
    '</div>';
  }

  function lhShuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /* 找出所有横 / 竖三连及以上的格子 */
  function lhFindMatches(g) {
    var R = g.length, C = g[0].length, out = [], seen = {}, r, c, e, t, k;
    function add(r, c) { var key = r * C + c; if (!seen[key]) { seen[key] = 1; out.push([r, c]); } }
    for (r = 0; r < R; r++) {
      c = 0;
      while (c < C) {
        t = g[r][c]; e = c + 1;
        while (e < C && g[r][e] === t) e++;
        if (e - c >= 3) for (k = c; k < e; k++) add(r, k);
        c = e;
      }
    }
    for (c = 0; c < C; c++) {
      r = 0;
      while (r < R) {
        t = g[r][c]; e = r + 1;
        while (e < R && g[e][c] === t) e++;
        if (e - r >= 3) for (k = r; k < e; k++) add(k, c);
        r = e;
      }
    }
    return out;
  }
  /* 是否还有一步能消的相邻交换 */
  function lhHasMove(g) {
    var R = g.length, C = g[0].length, r, c, t, ok;
    for (r = 0; r < R; r++) for (c = 0; c < C; c++) {
      if (c + 1 < C) {
        t = g[r][c]; g[r][c] = g[r][c + 1]; g[r][c + 1] = t;
        ok = lhFindMatches(g).length > 0;
        t = g[r][c]; g[r][c] = g[r][c + 1]; g[r][c + 1] = t;
        if (ok) return true;
      }
      if (r + 1 < R) {
        t = g[r][c]; g[r][c] = g[r + 1][c]; g[r + 1][c] = t;
        ok = lhFindMatches(g).length > 0;
        t = g[r][c]; g[r][c] = g[r + 1][c]; g[r + 1][c] = t;
        if (ok) return true;
      }
    }
    return false;
  }
  /* 首次进入的提示：找一组能被消掉的三个同款方块（返回交换前它们所在的格子） */
  function lhFindHint(g) {
    var R = g.length, C = g[0].length, r, c, m, i, p, src, seen, cells, h;
    function trySwap(r1, c1, r2, c2) {
      if (r2 >= R || c2 >= C) return null;
      if (g[r1][c1] === g[r2][c2]) return null;
      var t = g[r1][c1]; g[r1][c1] = g[r2][c2]; g[r2][c2] = t;
      m = lhFindMatches(g);
      t = g[r1][c1]; g[r1][c1] = g[r2][c2]; g[r2][c2] = t;
      if (!m.length) return null;
      cells = []; seen = {};
      for (i = 0; i < m.length && cells.length < 3; i++) {
        p = m[i];
        /* 交换后匹配格里的方块，交换前在另一格（被换进来的那一块） */
        src = (p[0] === r1 && p[1] === c1) ? [r2, c2] : (p[0] === r2 && p[1] === c2) ? [r1, c1] : [p[0], p[1]];
        var key = src[0] * C + src[1];
        if (!seen[key]) { seen[key] = 1; cells.push(src); }
      }
      return cells.length === 3 ? cells : null;
    }
    for (r = 0; r < R; r++) for (c = 0; c < C; c++) {
      h = trySwap(r, c, r, c + 1) || trySwap(r, c, r + 1, c);
      if (h) return h;
    }
    return null;
  }
  /* 发牌：每个号至少 3 个，初始无三连，且一定有可消的一步 */
  function lhGenBoard(cols, rows, total) {
    var n = cols * rows, tries, t, pool, r, g, r2, c2, row;
    for (tries = 0; tries < 500; tries++) {
      pool = [];
      for (t = 0; t < total; t++) pool.push(t, t, t);
      while (pool.length < n) pool.push(Math.floor(Math.random() * total));
      pool.length = n;
      lhShuffle(pool);
      g = [];
      for (r = 0; r < rows; r++) g.push(pool.slice(r * cols, (r + 1) * cols));
      if (lhFindMatches(g).length) continue;
      if (!lhHasMove(g)) continue;
      return g;
    }
    /* 兜底：错位铺满，保证无三连 */
    g = [];
    for (r2 = 0; r2 < rows; r2++) {
      row = [];
      for (c2 = 0; c2 < cols; c2++) row.push((r2 * 2 + c2) % total);
      g.push(row);
    }
    return g;
  }

  function lhFmtTime(ms) {
    var s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60); s = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function lhCapText(done, total, cleared, n) {
    if (root.clientWidth < 560) {
      return cleared ? ('低发高效 · ' + total + ' 个号全部解锁') : ('低发高效 · logo 三消 ' + done + '/' + total);
    }
    return cleared
      ? ('低发高效 · ' + n + ' 格 logo 三消 · ' + total + ' 个号全部解锁')
      : ('低发高效 · ' + n + ' 格 logo 三消 · 已解锁 ' + done + ' / ' + total);
  }
  function stopLh() {
    if (lhGame && lhGame.stop) { try { lhGame.stop(); } catch (_) {} }
    lhGame = null;
  }
  function restartLh() {
    if (state.q !== 'lh') return;
    stopLh(); lhSave = null; state.acc = null;
    markPicked(null);
    renderSummary('lh');
    showScene('lh', true);
  }

  function startLhGame() {
    var sc = scenesEl.querySelector('.sc-lh'); if (!sc) return;
    var list = Q.lh.accounts, total = list.length;
    var sv = lhSave; lhSave = null;
    var cols = lhDims(), rows = cols, n = cols * rows;
    var gridEl = sc.querySelector('.lh-grid'), board = sc.querySelector('.lh-board');
    var dots = [].slice.call(sc.querySelectorAll('.lh-dot'));
    var elDone = sc.querySelector('[data-lh-done]'), elStep = sc.querySelector('[data-lh-step]'), elTime = sc.querySelector('[data-lh-time]');
    var elSum = sc.querySelector('[data-lh-sum]'), again = sc.querySelector('.lh-again'), toastEl = sc.querySelector('.lh-toast');
    var G = { sc: sc, cols: cols, rows: rows, grid: null, order: [], moves: 0, misses: 0, ms: 0, started: false, cleared: false,
      t0: 0, pick: null, lock: false, timerId: 0, timers: [], toastId: 0, swiped: false, layout: null };
    lhGame = G;

    var btns = [];
    for (var bi = 0; bi < n; bi++) {
      var bb = document.createElement('button');
      bb.type = 'button'; bb.className = 'lh-tile';
      bb.innerHTML = '<span class="lh-in"><span class="lh-face"><img alt="" decoding="async" draggable="false"></span></span>';
      bb.style.setProperty('--i', bi);
      gridEl.appendChild(bb); btns.push(bb);
    }

    function after(ms, fn) { var id = setTimeout(fn, ms); G.timers.push(id); return id; }
    function curMs() { return G.ms + (G.t0 ? Date.now() - G.t0 : 0); }
    function tileAt(r, c) { return btns[r * cols + c]; }
    function rndType() { return Math.floor(Math.random() * total); }
    function layoutGrid() {
      var cs = getComputedStyle(board);
      var w = board.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      var h = board.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      var s = Math.max(90, Math.floor(Math.min(w, h)));
      gridEl.style.width = s + 'px'; gridEl.style.height = s + 'px';
    }
    G.layout = layoutGrid;

    function paintTile(r, c) {
      var b = btns[r * cols + c], t = G.grid[r][c], a = list[t], tn = LH_TONES[t % LH_TONES.length];
      b.style.setProperty('--c1', tn[0]); b.style.setProperty('--c2', tn[1]); b.style.setProperty('--c3', tn[2]);
      b.setAttribute('data-r', r); b.setAttribute('data-c', c);
      b.setAttribute('data-ti', t); b.setAttribute('data-acc', a.name);
      var img = b.querySelector('img'), src = avOf(a);
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      b.setAttribute('aria-label', a.name + ' 的 logo，点选后可与上下左右相邻的一格交换');
      b.setAttribute('aria-pressed', 'false');
      b.classList.remove('is-pick', 'is-pop', 'is-wrong', 'is-swap', 'is-drop', 'is-reshuffle');
    }

    function paintHud() {
      elDone.textContent = G.order.length;
      elStep.textContent = G.moves;
      elTime.textContent = lhFmtTime(G.cleared ? G.ms : (G.started ? curMs() : 0));
      dots.forEach(function (d) { d.classList.toggle('is-on', G.order.indexOf(d.getAttribute('data-dot')) >= 0); });
      capT.textContent = lhCapText(G.order.length, total, G.cleared, cols * rows);
    }
    function startClock() { if (G.started || G.cleared || G.t0) return; G.started = true; G.t0 = Date.now(); }
    function lhToast(txt) {
      if (!toastEl) return;
      toastEl.textContent = txt;
      toastEl.classList.add('on');
      clearTimeout(G.toastId);
      G.toastId = setTimeout(function () { toastEl.classList.remove('on'); }, 1900);
    }
    function showClear() {
      if (elSum) elSum.textContent = '用时 ' + lhFmtTime(G.ms) + ' · 步数 ' + G.moves + ' 次 · ' + total + ' 个号的内容分析已全部解锁';
      clearTimeout(G.toastId);
      if (toastEl) toastEl.classList.remove('on');
      G.lock = true;
      sc.classList.add('is-cleared');
      paintHud();
      after(60, function () { try { again.focus({ preventScroll: true }); } catch (_) {} });
    }
    /* 消除时的彩色小碎屑 */
    function burst(b) {
      if (reduce) return;
      var br = board.getBoundingClientRect(), r = b.getBoundingClientRect();
      var d = b.offsetWidth;
      var sp = document.createElement('span');
      sp.className = 'lh-burst';
      sp.style.left = (r.left - br.left + r.width / 2).toFixed(1) + 'px';
      sp.style.top = (r.top - br.top + r.height / 2).toFixed(1) + 'px';
      var cols2 = ['#f8c45e', '#e46a55', '#79b4e8', '#fff6dd', '#dd8a0c', '#b23a2c'];
      var h = '';
      for (var i = 0; i < 12; i++) {
        var ang = Math.round(i * 30 + (i % 2 ? 12 : -8));
        var dist = Math.round(d * (0.66 + (i % 3) * 0.17));
        h += '<i style="--a:' + ang + 'deg;--d:' + dist + 'px;--c:' + cols2[i % cols2.length] + ';--sz:' + (4 + (i % 3) * 1.6).toFixed(1) + 'px"></i>';
      }
      sp.innerHTML = h;
      board.appendChild(sp);
      setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 760);
    }
    function select(r, c) {
      var b = tileAt(r, c); if (!b) return;
      b.classList.add('is-pick'); b.setAttribute('aria-pressed', 'true');
      G.pick = { r: r, c: c };
    }
    function deselect() {
      if (G.pick) {
        var b = tileAt(G.pick.r, G.pick.c);
        if (b) { b.classList.remove('is-pick'); b.setAttribute('aria-pressed', 'false'); }
      }
      G.pick = null;
    }

    /* 消除一组三连：弹出、解锁、落子、连锁 */
    function resolve(m) {
      var names = [], newly = [], seen = {}, cells = [];
      m.forEach(function (p) {
        var t = G.grid[p[0]][p[1]]; if (t == null) return;
        cells.push(p);
        if (!seen[t]) { seen[t] = 1; names.push(list[t].name); }
      });
      if (!cells.length) { G.lock = false; return; }
      cells.forEach(function (p) {
        var b = tileAt(p[0], p[1]); if (!b) return;
        b.classList.remove('is-pick', 'is-drop', 'is-swap', 'is-reshuffle');
        b.classList.add('is-pop'); burst(b);
      });
      deselect();
      names.forEach(function (nm) { if (G.order.indexOf(nm) < 0) { G.order.push(nm); newly.push(nm); } });
      var focus = newly[0] || names[0];
      state.acc = focus;
      paintHud();
      lhToast(newly.length
        ? '连成三个「' + focus + '」· 已解锁内容分析 ↓'
        : '消除「' + focus + '」· 回看它的内容分析 ↓');
      after(reduce ? 40 : 160, function () {
        if (focus && BYNAME[focus]) { renderLhUnlocked(focus); flashInfo(); }
      });
      after(reduce ? 130 : 430, function () {
        cells.forEach(function (p) { G.grid[p[0]][p[1]] = null; });
        dropAndFill();
      });
    }

    function dropAndFill() {
      var old = G.grid.map(function (row) { return row.slice(); });
      var c, r, write, r2;
      for (c = 0; c < cols; c++) {
        write = rows - 1;
        for (r = rows - 1; r >= 0; r--) {
          if (G.grid[r][c] != null) {
            if (write !== r) { G.grid[write][c] = G.grid[r][c]; G.grid[r][c] = null; }
            write--;
          }
        }
        for (r2 = write; r2 >= 0; r2--) G.grid[r2][c] = rndType();
      }
      var changed = [];
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        if (G.grid[r][c] !== old[r][c]) {
          paintTile(r, c);
          tileAt(r, c).classList.add('is-drop');
          changed.push([r, c]);
        }
      }
      after(reduce ? 70 : 270, function () {
        changed.forEach(function (p) { tileAt(p[0], p[1]).classList.remove('is-drop'); });
        var nm = lhFindMatches(G.grid);
        if (nm.length) { resolve(nm); return; }
        if (!lhHasMove(G.grid)) { reshuffle(); return; }
        finishTurn();
      });
    }

    function finishTurn() {
      if (G.order.length >= total && !G.cleared) {
        G.cleared = true; G.ms = curMs(); G.t0 = 0;
        paintHud();
        after(reduce ? 60 : 260, showClear);
        return;
      }
      G.lock = false;
    }

    function reshuffle() {
      lhToast('没有能消除的组合了，自动重排');
      G.grid = lhGenBoard(cols, rows, total);
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        paintTile(r, c);
        tileAt(r, c).classList.add('is-reshuffle');
      }
      after(reduce ? 90 : 440, function () {
        for (var i = 0; i < n; i++) btns[i].classList.remove('is-reshuffle');
        var nm = lhFindMatches(G.grid);
        if (nm.length) { resolve(nm); return; }
        finishTurn();
      });
    }

    function trySwap(r1, c1, r2, c2) {
      if (G.lock || G.cleared) return;
      if (r2 < 0 || r2 >= rows || c2 < 0 || c2 >= cols) return;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
      var a = G.grid[r1][c1], b = G.grid[r2][c2];
      if (a === b) { lhToast('这两格是同一个号，换个方向试试'); return; }
      startClock();
      G.lock = true; G.moves++;
      deselect();
      G.grid[r1][c1] = b; G.grid[r2][c2] = a;
      var b1 = tileAt(r1, c1), b2 = tileAt(r2, c2);
      paintTile(r1, c1); paintTile(r2, c2);
      b1.classList.add('is-swap'); b2.classList.add('is-swap');
      paintHud();
      after(reduce ? 30 : 200, function () {
        b1.classList.remove('is-swap'); b2.classList.remove('is-swap');
        var m = lhFindMatches(G.grid);
        if (m.length) { resolve(m); return; }
        /* 连不成三个：换回去 */
        G.misses++;
        G.grid[r1][c1] = a; G.grid[r2][c2] = b;
        paintTile(r1, c1); paintTile(r2, c2);
        b1.classList.add('is-wrong'); b2.classList.add('is-wrong');
        lhToast('这一步连不成三个，换一格试试');
        after(reduce ? 70 : 400, function () {
          b1.classList.remove('is-wrong'); b2.classList.remove('is-wrong');
          G.lock = false;
        });
      });
    }

    function onClick(e) {
      if (e.target.closest && e.target.closest('.lh-again')) { if (e.preventDefault) e.preventDefault(); restartLh(); return; }
      if (G.cancelHint) G.cancelHint();
      if (G.cleared || G.lock) return;
      if (G.swiped) { G.swiped = false; return; }
      var b = e.target.closest ? e.target.closest('.lh-tile') : null;
      if (!b) return;
      var r = +b.getAttribute('data-r'), c = +b.getAttribute('data-c');
      if (!G.pick) { startClock(); select(r, c); return; }
      if (G.pick.r === r && G.pick.c === c) { deselect(); return; }
      if (Math.abs(G.pick.r - r) + Math.abs(G.pick.c - c) !== 1) {
        deselect(); startClock(); select(r, c);
        lhToast('只能和上下左右相邻的一格交换');
        return;
      }
      var p = G.pick;
      trySwap(p.r, p.c, r, c);
    }

    /* 手势：按住一格往上下左右一划，也能交换 */
    var swipe = null;
    function onDown(e) {
      if (G.cancelHint) G.cancelHint();
      if (G.cleared || G.lock) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var b = e.target.closest ? e.target.closest('.lh-tile') : null;
      if (!b) return;
      swipe = { b: b, x: e.clientX, y: e.clientY };
    }
    function onMove(e) {
      if (!swipe) return;
      var dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;
      var s = swipe; swipe = null;
      if (G.lock || G.cleared) return;
      var r0 = +s.b.getAttribute('data-r'), c0 = +s.b.getAttribute('data-c'), r = r0, c = c0;
      if (Math.abs(dx) > Math.abs(dy)) c += dx > 0 ? 1 : -1; else r += dy > 0 ? 1 : -1;
      if (r < 0 || r >= rows || c < 0 || c >= cols) return;
      G.swiped = true;
      setTimeout(function () { G.swiped = false; }, 320);
      deselect(); startClock(); trySwap(r0, c0, r, c);
    }
    function onCancel() { swipe = null; }
    function onUp() { swipe = null; }

    G.snapshot = function () {
      if (G.t0) { G.ms += Date.now() - G.t0; G.t0 = 0; }
      return { order: G.order.slice(), moves: G.moves, misses: G.misses, ms: G.ms, started: G.started, cleared: G.cleared,
        cols: cols, rows: rows, grid: G.grid.map(function (row) { return row.slice(); }) };
    };
    G.stop = function () {
      if (G.t0) { G.ms += Date.now() - G.t0; G.t0 = 0; }
      if (G.timerId) { clearInterval(G.timerId); G.timerId = 0; }
      G.timers.forEach(clearTimeout); G.timers = [];
      clearTimeout(G.toastId); G.toastId = 0;
      sc.removeEventListener('click', onClick);
      sc.removeEventListener('pointerdown', onDown);
      sc.removeEventListener('pointermove', onMove);
      sc.removeEventListener('pointerup', onUp);
      sc.removeEventListener('pointercancel', onCancel);
      if (G.cancelHint) G.cancelHint();
      swipe = null; G.pick = null; G.lock = false;
    };

    layoutGrid();

    /* 还原：切象限回来 / 窄屏重排，棋盘尺寸没变就沿用盘面；变了则重发牌但保留已解锁清单 */
    var restored = !!(sv && sv.cols === cols && sv.rows === rows && sv.grid && sv.grid.length === rows);
    if (restored) G.grid = sv.grid.map(function (row) { return row.slice(); });
    else G.grid = lhGenBoard(cols, rows, total);
    for (var r0 = 0; r0 < rows; r0++) for (var c0 = 0; c0 < cols; c0++) paintTile(r0, c0);
    if (sv) {
      G.order = (sv.order || []).filter(function (nm) { return !!BYNAME[nm]; });
      G.moves = sv.moves || 0; G.misses = sv.misses || 0; G.ms = sv.ms || 0;
      G.started = !!sv.started; G.cleared = !!sv.cleared;
      if (G.cleared) { G.t0 = 0; sc.classList.add('is-cleared'); }
      else if (G.started) G.t0 = Date.now();
    }
    paintHud();
    if (G.cleared) showClear();
    else if (restored) {
      /* 中途切走时可能停在消除 / 落下之间，回来补做 */
      var rm = lhFindMatches(G.grid);
      if (rm.length) { G.lock = true; after(reduce ? 40 : 140, function () { resolve(rm); }); }
      else if (!lhHasMove(G.grid)) { G.lock = true; after(reduce ? 40 : 140, reshuffle); }
    }
    G.timerId = setInterval(function () { if (!G.cleared) elTime.textContent = lhFmtTime(G.started ? curMs() : 0); }, 250);
    sc.addEventListener('click', onClick);
    sc.addEventListener('pointerdown', onDown);
    sc.addEventListener('pointermove', onMove);
    sc.addEventListener('pointerup', onUp);
    sc.addEventListener('pointercancel', onCancel);
    /* 第一次点开：在一组能被消掉的三个方块上做很浅的荧光闪烁（仅首次、仅全新开局） */
    if (!lhHintShown && !restored && !G.cleared) {
      lhHintShown = true;
      var hm = lhFindHint(G.grid);
      if (hm) {
        var hintBtns = hm.map(function (p) { return tileAt(p[0], p[1]); });
        var hintT = 0;
        var hintClear = function () {
          if (!hintBtns) return;
          hintBtns.forEach(function (b) { if (b) b.classList.remove('is-hint'); });
          hintBtns = null;
          clearTimeout(hintT); hintT = 0;
        };
        G.cancelHint = hintClear;
        after(reduce ? 0 : 760, function () {
          if (!hintBtns || G.cleared || G.lock || G.moves) return;
          hintBtns.forEach(function (b) { if (b) b.classList.add('is-hint'); });
          hintT = setTimeout(hintClear, reduce ? 3200 : 5200);
          G.timers.push(hintT);
        });
      }
    }
    if (G.order.length) {
      var cur = (state.acc && G.order.indexOf(state.acc) >= 0) ? state.acc : G.order[G.order.length - 1];
      state.acc = cur;
      renderLhUnlocked(cur);
    }
  }

  /* ---------- 两只手 + 十颗垂线小球 ---------- */
  function handsSvg() {
    var tips = [[102, 101], [160, 48], [192.5, 30], [225, 42], [255, 62], [465, 62], [495, 42], [527.5, 30], [560, 48], [618, 101]];
    var knots = tips.map(function (t) {
      return '<circle cx="' + t[0] + '" cy="' + t[1] + '" r="3" fill="#b23a2c" stroke="#241e16" stroke-width="1.5"/>';
    }).join('');
    return '<svg viewBox="0 0 720 250" class="hands-svg" aria-hidden="true">' +
      '<defs><g id="qHandDraw">' +
        '<rect x="142" y="176" width="118" height="74" rx="18" fill="#8aa6bd" stroke="#241e16" stroke-width="5"/>' +
        '<path d="M150 196H252" stroke="rgba(36,30,22,.28)" stroke-width="2" stroke-dasharray="5 5" fill="none"/>' +
        '<rect x="148" y="48" width="24" height="126" rx="12" fill="#f3caa1" stroke="#241e16" stroke-width="5"/>' +
        '<rect x="180" y="30" width="25" height="144" rx="12.5" fill="#f3caa1" stroke="#241e16" stroke-width="5"/>' +
        '<rect x="213" y="42" width="24" height="132" rx="12" fill="#f3caa1" stroke="#241e16" stroke-width="5"/>' +
        '<rect x="244" y="62" width="22" height="112" rx="11" fill="#f3caa1" stroke="#241e16" stroke-width="5"/>' +
        '<rect x="130" y="92" width="24" height="86" rx="12" transform="rotate(-28 142 178)" fill="#f3caa1" stroke="#241e16" stroke-width="5"/>' +
        '<rect x="140" y="94" width="126" height="100" rx="46" fill="#f3caa1" stroke="#241e16" stroke-width="5"/>' +
        '<path d="M176 128Q198 140 228 131" fill="none" stroke="#d9a678" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M190 152Q210 158 234 150" fill="none" stroke="#d9a678" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M156 108Q164 102 174 103" fill="none" stroke="#d9a678" stroke-width="3" stroke-linecap="round"/>' +
      '</g></defs>' +
      '<use href="#qHandDraw"/>' +
      '<use href="#qHandDraw" transform="translate(720 0) scale(-1 1)"/>' +
      knots +
    '</svg>';
  }

  function hlHTML() {
    return '<div class="qscene sc-hl">' +
      '<div class="hands-wrap">' + handsSvg() + '</div>' +
      '<svg class="threads" aria-hidden="true"></svg>' +
      '<div class="hb-wrap"></div>' +
    '</div>';
  }

  function layoutHands() {
    var sc = scenesEl.querySelector('.sc-hl');
    if (!sc) return;
    var sr = sc.getBoundingClientRect();
    if (!sr.width || !sr.height) return;
    var wrap = sc.querySelector('.hands-wrap');
    var wr = wrap.getBoundingClientRect();
    var W = sr.width, H = sr.height;
    var sx = wr.width / 720, sy = wr.height / 250;
    var ox = wr.left - sr.left, oy = wr.top - sr.top;
    var tips = [[102, 101], [160, 48], [192.5, 30], [225, 42], [255, 62], [465, 62], [495, 42], [527.5, 30], [560, 48], [618, 101]];
    var fracs = [0.58, 0.83, 0.64, 0.87, 0.60, 0.85, 0.62, 0.81, 0.69, 0.87];
    var list = Q.hl.accounts;
    var lines = '', balls = '';
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      var tx = ox + tips[i][0] * sx, ty = oy + tips[i][1] * sy;
      var bx = W * (0.085 + 0.83 * i / (list.length - 1));
      var by = H * fracs[i];
      var col = HPAL[i % HPAL.length];
      var dl = 140 + i * 70;
      var swx = (2.2 + (i % 3) * 1.1).toFixed(1), swr = ((i % 2 ? -1 : 1) * (1.15 + (i % 4) * 0.22)).toFixed(2), sw = (3.4 + (i % 5) * 0.42).toFixed(2);
      lines += '<line x1="' + tx.toFixed(1) + '" y1="' + ty.toFixed(1) + '" x2="' + bx.toFixed(1) + '" y2="' + by.toFixed(1) + '" pathLength="1" style="--dl:' + dl + 'ms"/>' +
        '<circle cx="' + tx.toFixed(1) + '" cy="' + ty.toFixed(1) + '" r="2.4" style="--dl:' + dl + 'ms"/>';
      balls += '<button class="hball' + (state.acc === a.name ? ' is-on' : '') + '" type="button" data-acc="' + esc(a.name) + '" aria-label="查看 ' + esc(a.name) + ' 的数据" ' +
        'style="left:' + bx.toFixed(1) + 'px;top:' + by.toFixed(1) + 'px;--dx:' + (tx - bx).toFixed(1) + 'px;--dy:' + (ty - by).toFixed(1) + 'px;--dl:' + dl + 'ms;--sw:' + sw + 's;--swx:' + swx + 'px;--swr:' + swr + 'deg;--bc:' + col[0] + ';--bc2:' + col[1] + '">' +
        '<span class="hface"><img src="' + avOf(a) + '" alt="" loading="lazy" decoding="async" draggable="false"></span></button>';
    }
    var th = sc.querySelector('.threads');
    th.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    th.innerHTML = lines;
    sc.querySelector('.hb-wrap').innerHTML = balls;
  }

  /* ---------- 台球场景：9 颗 logo 球 + 白球，一局真能打的台球 ---------- */
  var pool = null, llSave = null;

  function stopPool() {
    if (pool && pool.stop) { try { pool.stop(); } catch (_) {} }
    pool = null;
  }

  /* 进球信息框：把该号的样本数据展开成 主要内容 / 运营特征 / 典型样本 / 案例 */
  var LOW_CASES = (window.DATA && window.DATA.cases) || [];
  var LOW_NOTES = {
    '今日逊克': '“早安逊克”一天一张图，构成了日更，却几乎不产生阅读；服务类内容占 32%，篇均 664 为全样本最低。'
  };
  function oneDp(x) { return (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, ''); }
  function lowCasesOf(name) {
    for (var i = 0; i < LOW_CASES.length; i++) if (LOW_CASES[i].name === name) return LOW_CASES[i];
    return null;
  }
  function typeRank(a) {
    var arr = [], k;
    for (k in a.types) if (a.types[k] > 0) arr.push({ t: k, n: a.types[k] });
    arr.sort(function (x, y) { return y.n - x.n; });
    return arr;
  }
  function lowExtra(a) {
    var n = a.n, types = typeRank(a), top4 = types.slice(0, 4);
    var maxT = top4.length ? top4[0].n : 1;
    var top4Sum = top4.reduce(function (s, t) { return s + t.n; }, 0);
    /* 主要内容：前四类做成占比条 */
    var bars = '';
    top4.forEach(function (t, i) {
      var w = t.n / maxT * 100;
      bars += '<span class="qtype' + (i === 0 ? ' is-top' : '') + '">' +
        '<em>' + esc(t.t) + '</em>' +
        '<i><s style="--w:' + Math.max(8, w).toFixed(1) + '%;--i:' + i + '"></s></i>' +
        '<b><strong>' + t.n + '</strong> 篇 · ' + pct(t.n / n * 100) + '</b></span>';
    });
    var mainText = '样本 ' + n + ' 篇，排在最前的是' + top4.slice(0, 3).map(function (t) { return t.t; }).join('、') +
      '；前四类合计 ' + top4Sum + ' 篇，占 ' + pct(top4Sum / n * 100) + '。';

    /* 运营特征：节奏 / 取向 / 分布 */
    var sr = a.spanRatio == null ? (a.span ? a.days / a.span : 1) : a.spanRatio;
    var pace;
    if (sr >= 0.85) {
      pace = '<em>连续推送</em>样本期内 ' + a.span + ' 天有 ' + a.days + ' 天在更新，日均 ' + rateStr(a.rate) + ' 条。';
    } else if (sr >= 0.5) {
      pace = '<em>间歇推送</em>跨度 ' + a.span + ' 天，只在 ' + a.days + ' 天发了推文，日均 ' + rateStr(a.rate) + ' 条。';
    } else {
      pace = '<em>阵发式</em>跨度 ' + a.span + ' 天，仅 ' + a.days + ' 天有推送，发稿时一天 ' + rateStr(a.rate) + ' 条。';
    }
    var localTag = a.localShare >= 65 ? '本地指向强' : (a.localShare >= 45 ? '本地指向中等' : '本地指向偏弱');
    var svcTag = a.svcShare >= 25 ? '重服务' : (a.svcShare >= 18 ? '有服务' : '轻服务');
    var origTag = a.orig >= 10 ? '原创标注多' : (a.orig >= 2 ? '有原创标注' : '少原创标注');
    var concTag = a.top10 >= 33 ? '依赖头部' : (a.top10 >= 28 ? '头部集中中等' : '阅读较均衡');
    var tilt = '<em>' + localTag + ' · ' + svcTag + ' · ' + origTag + '</em>本地议题占 ' + pct(a.localShare) +
      '、服务类占 ' + pct(a.svcShare) + '、原创标注 ' + oneDp(a.orig) + '%、点赞率 ' + oneDp(a.likeRate) + '%。';
    var dist = '<em>' + concTag + '</em>前 10% 的推文拿走 ' + pct(a.top10) + ' 的阅读，其余 ' + pct(100 - a.top10) + ' 由长尾分走。';

    /* 典型样本：中位、均值 */
    var mm = a.mean / a.median;
    var typ1 = '<b>典型一篇</b>中位阅读 ' + fmtFull(a.median) + '。';
    typ1 += mm >= 1.3
      ? '均值 ' + fmtFull(a.mean) + ' 比中位高 ' + pct((mm - 1) * 100) + '，是被少数爆款抬起来的。'
      : '均值 ' + fmtFull(a.mean) + ' 与中位接近（' + oneDp(mm) + ' 倍），阅读分布相对均匀。';

    /* 案例：有原文标题就上标题，没有就做头部 / 长尾对照 */
    var cs = lowCasesOf(a.name), caseHtml = '';
    if (cs && cs.top && cs.top.length) {
      var tp = cs.top.slice().sort(function (x, y) { return y.r - x.r; })[0];
      var lows = (cs.bottom || []).slice().sort(function (x, y) { return x.r - y.r; });
      var lo = lows.length ? lows[0] : null;
      caseHtml = '<div class="qcase">' +
        '<div class="qcase-row"><i>爆款</i><span>《' + esc(tp.t) + '》</span><em>' + fmtFull(tp.r) + '</em></div>' +
        (lo ? '<div class="qcase-row is-low"><i>低谷</i><span>《' + esc(lo.t) + '》</span><em>' + fmtFull(lo.r) + '</em></div>' : '') +
        '</div>' +
        (lo ? '<p class="qi-note">同一样本里最高与最低相差 ' + oneDp(tp.r / lo.r) + ' 倍。' + (LOW_NOTES[a.name] || '') + '</p>'
            : (LOW_NOTES[a.name] ? '<p class="qi-note">' + LOW_NOTES[a.name] + '</p>' : ''));
    } else {
      var headN = Math.max(1, Math.round(n * 0.1)), tailN = n - headN;
      var hAvg = a.total * a.top10 / 100 / headN;
      var tAvg = tailN > 0 ? a.total * (1 - a.top10 / 100) / tailN : 0;
      caseHtml = '<div class="qcase-2">' +
        '<div class="qcase-box"><span>头部 · 前 10% 的 ' + headN + ' 篇</span><b>' + fmtFull(Math.round(hAvg)) + '</b><small>篇均阅读 · 拿走 ' + pct(a.top10) + ' 的阅读</small></div>' +
        '<div class="qcase-box"><span>长尾 · 其余 ' + tailN + ' 篇</span><b>' + fmtFull(Math.round(tAvg)) + '</b><small>篇均阅读 · 分走 ' + pct(100 - a.top10) + ' 的阅读</small></div>' +
        '</div>' +
        '<p class="qi-note">最高单篇 ' + fmtFull(a.max) + '，约为长尾篇均的 ' + oneDp(a.max / tAvg) + ' 倍；该号样本未收录原文标题，案例以头部与长尾对照呈现。</p>';
    }

    return '<div class="pool-extra">' +
      '<div class="qi-sec"><h4>主要内容</h4><div class="qtype-list">' + bars + '</div><p class="qi-note">' + mainText + '</p></div>' +
      '<div class="qi-cols">' +
        '<div class="qi-sec"><h4>运营特征</h4><ul class="qfeat">' +
          '<li><b>节奏</b>' + pace + '</li>' +
          '<li><b>取向</b>' + tilt + '</li>' +
          '<li><b>分布</b>' + dist + '</li>' +
        '</ul></div>' +
        '<div class="qi-sec"><h4>典型样本</h4><ul class="qfeat">' +
          '<li>' + typ1 + '</li>' +
          '<li><b>最高单篇</b>' + fmtFull(a.max) + ' 阅读，约为中位一篇的 ' + oneDp(a.max / a.median) + ' 倍。</li>' +
          '<li><b>样本量</b>抓取 ' + n + ' 篇，中位 ' + fmtFull(a.median) + '、均值 ' + fmtFull(a.mean) + '。</li>' +
        '</ul></div>' +
      '</div>' +
      '<div class="qi-sec"><h4>案例' + (cs ? '' : ' · 头部与长尾') + '</h4>' + caseHtml + '</div>' +
    '</div>';
  }

  function renderPoolPots() {
    var pot = state.poolPot;
    if (!pot || !pot.names.length) return;
    var n = pot.names.length;
    if (pot.i < 0) pot.i = n - 1;
    if (pot.i >= n) pot.i = 0;
    var a = BYNAME[pot.names[pot.i]]; if (!a) return;
    var g = Q.ll, rank = g.accounts.indexOf(a) + 1;
    var multi = n > 1;
    var right = multi
      ? '<span class="qpager">' +
          '<button class="qp-btn" type="button" data-pg="-1" aria-label="上一个进球">‹</button>' +
          '<span class="qp-n"><b>' + (pot.i + 1) + '</b> / ' + n + '</span>' +
          '<button class="qp-btn" type="button" data-pg="1" aria-label="下一个进球">›</button>' +
        '</span>'
      : '<span class="qi-tag">本杆进球</span>';
    var hint;
    if (pool && pool.cleared) hint = '9 颗全部打进。点台面上的“重新摆球”再来一局。';
    else if (multi) hint = '这一杆进了 ' + n + ' 颗，点 ‹ › 翻页逐个看。';
    else hint = '这一杆打进的球。回到台面，继续拖住向后拉、松手出杆。';
    infoEl.innerHTML = '<div class="qi-body">' +
      '<div class="qi-ghead pool-head"><span class="qi-kicker">低发低效 · 已进 ' + (pool ? pool.potted : 0) + ' / ' + g.count + '</span>' + right + '</div>' +
      '<div class="qi-acchead pool-acc">' +
        '<img class="qi-face" src="' + avOf(a) + '" alt="">' +
        '<div class="qi-who"><div class="qi-name">' + esc(a.name) + '</div>' +
        '<div class="qi-sub">' + esc(a.prov) + ' · ' + g.k + ' · 组内第 ' + rank + ' 位</div></div>' +
      '</div>' +
      '<div class="qi-grid">' +
        '<div><b>' + rateStr(a.rate) + '</b><span>条 / 活跃日</span></div>' +
        '<div><b>' + fmtFull(a.mean) + '</b><span>篇均阅读</span></div>' +
        '<div><b>' + fmt(a.total) + '</b><span>样本总阅读</span></div>' +
        '<div><b>' + pct(a.total / g.total * 100) + '</b><span>占本组阅读</span></div>' +
      '</div>' +
      lowExtra(a) +
      '<p class="qi-hint">' + hint + '</p>' +
    '</div>';
  }

  function llHTML() {
    var list = Q.ll.accounts;
    var rows = [1, 2, 3, 2, 1], idx = 0, out = '';
    rows.forEach(function (n) {
      for (var j = 0; j < n; j++) {
        var a = list[idx], c = POOL[idx % POOL.length];
        out += '<span class="pball2" data-acc="' + esc(a.name) + '" style="--c1:' + c[0] + ';--c2:' + c[1] + '">' +
          '<span class="pface2"><img src="' + avOf(a) + '" alt="" loading="lazy" decoding="async" draggable="false"></span></span>';
        idx++;
      }
    });
    return '<div class="qscene sc-ll">' +
      '<div class="ptable"><div class="pfelt">' +
        '<i class="ppk p-tl"></i><i class="ppk p-tr"></i><i class="ppk p-ml"></i><i class="ppk p-mr"></i><i class="ppk p-bl"></i><i class="ppk p-br"></i>' +
        '<span class="pball2 is-cue" aria-hidden="true"></span>' + out +
        '<div class="paim" aria-hidden="true"></div><div class="paim2" aria-hidden="true"></div><div class="paim3" aria-hidden="true"></div><span class="pghost" aria-hidden="true"></span>' +
        '<div class="pcue" aria-hidden="true"></div>' +
      '</div></div>' +
      '<div class="pclear">' +
        '<b>9 颗全部打进</b>' +
        '<span>这一桌清台了，再来一局？</span>' +
        '<button class="prs" type="button">重新摆球</button>' +
      '</div>' +
    '</div>';
  }

  function clampNum(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function startPool() {
    var sc = scenesEl.querySelector('.sc-ll'); if (!sc) return;
    var felt = sc.querySelector('.pfelt');
    var cueEl = sc.querySelector('.pball2.is-cue');
    var aimEl = sc.querySelector('.paim'), ghostEl = sc.querySelector('.pghost'), stickEl = sc.querySelector('.pcue');
    var aim2El = sc.querySelector('.paim2'), aim3El = sc.querySelector('.paim3');
    var pkEls = sc.querySelectorAll('.ppk');
    var resetEl = sc.querySelector('.prs');
    var EW = 0.84, EB = 0.95, SUB = 1 / 240;

    var S = {
      sc: sc, felt: felt, phase: 'aim', cleared: false,
      W: 0, H: 0, R: 16, pd: 32, capR: 23, scale: 1, decel: 560, vMin: 250, vMax: 1320,
      home: { x: 0, y: 0 }, pockets: [], balls: [], cue: null,
      potted: 0, total: Q.ll.accounts.length, shotId: 0, shotPots: [], pops: [],
      raf: 0, last: 0, acc: 0, timers: [],
      drag: null, aim: null, lastDir: { ux: 0, uy: -1 },
      maxDrag: 120, maxPull: 46, stickL: 160, stickH: 6
    };
    pool = S;

    S.cue = { el: cueEl, isCue: true, name: '', x: 0, y: 0, vx: 0, vy: 0, alive: true };
    S.balls.push(S.cue);
    [].forEach.call(sc.querySelectorAll('.pball2[data-acc]'), function (el) {
      S.balls.push({ el: el, name: el.getAttribute('data-acc'), x: 0, y: 0, vx: 0, vy: 0, alive: true });
    });

    function after(ms, fn) { var id = setTimeout(fn, ms); S.timers.push(id); return id; }

    function setDims(W, H) {
      S.W = W; S.H = H;
      S.R = Math.round(clampNum(Math.min(W, H) * 0.057, 12.5, 19) * 10) / 10;
      S.pd = S.R * 2;
      S.capR = S.R * 1.8; /* 进洞判定比袋口视觉半径（1.45R）再宽一点，边缘擦袋也能落袋 */
      S.scale = Math.min(W, H) / 335;
      S.decel = 560 * S.scale;
      S.vMin = 250 * S.scale; S.vMax = 1320 * S.scale;
      S.maxDrag = Math.min(150, Math.max(70, H * 0.42));
      S.maxPull = Math.min(56, Math.max(28, Math.min(W, H) * 0.13));
      S.home = { x: W * 0.5, y: H * 0.765 };
      S.pockets = [
        { x: 0, y: 0 }, { x: W, y: 0 }, { x: 0, y: H * 0.5 },
        { x: W, y: H * 0.5 }, { x: 0, y: H }, { x: W, y: H }
      ];
      felt.style.setProperty('--pr', S.R.toFixed(1) + 'px');
      felt.style.setProperty('--pd', S.pd.toFixed(1) + 'px');
      S.stickL = Math.round(clampNum(W * 0.30, 96, 140));
      S.stickH = Math.round(clampNum(S.R * 0.52, 5, 9) * 10) / 10;
      stickEl.style.width = S.stickL + 'px';
      stickEl.style.height = S.stickH + 'px';
    }

    function tf(x, y) {
      return 'translate3d(' + (x - S.R).toFixed(1) + 'px,' + (y - S.R).toFixed(1) + 'px,0)';
    }
    function draw(b) { b.el.style.transform = tf(b.x, b.y); }
    function drawAll() { for (var i = 0; i < S.balls.length; i++) if (S.balls[i].alive) draw(S.balls[i]); }

    /* 9 颗球摆成菱形，白球停在最下方 */
    function rack() {
      var d = 2 * S.R, hs = d * 1.012, vs = d * 0.866 * 1.012;
      var cx = S.W * 0.5, cy = S.H * 0.365;
      var rows = [1, 2, 3, 2, 1], k = 0;
      rows.forEach(function (n, r) {
        for (var j = 0; j < n; j++) {
          var b = S.balls[k + 1];
          b.x = cx + (j - (n - 1) / 2) * hs;
          b.y = cy + (r - 2) * vs;
          b.vx = 0; b.vy = 0; b.alive = true;
          k++;
        }
      });
      var c = S.cue;
      c.x = S.home.x; c.y = S.home.y; c.vx = 0; c.vy = 0; c.alive = true;
    }

    function capText() {
      var mob = root.clientWidth < 560, n = S.total;
      if (S.phase === 'rolling') return mob ? '低发低效 · 球在滚动…' : '低发低效 · 球在台上滚动…';
      if (S.cleared) return mob ? '低发低效 · 9/9 全部打进' : '低发低效 · 9 颗全部打进，可以重新摆球';
      if (S.phase === 'settle') return S.cue.alive
        ? (mob ? ('低发低效 · 已进 ' + S.potted + '/' + n + ' · 球停稳…') : ('低发低效 · 已进 ' + S.potted + ' / ' + n + ' · 球停稳，白球留在原地…'))
        : (mob ? ('低发低效 · 白球落袋 · 回到发球位…') : ('低发低效 · 已进 ' + S.potted + ' / ' + n + ' · 白球落袋，回到发球位…'));
      if (S.potted > 0) return mob ? ('低发低效 · 已进 ' + S.potted + '/' + n + ' · 再拖一次出杆') : ('低发低效 · 已进 ' + S.potted + ' / ' + n + ' · 拖住向后拉，松手出杆');
      return mob ? '低发低效 · 按住后拉，松手出杆' : '低发低效 · 按住台面向后拉，松手出杆';
    }

    function setPhase(p) {
      S.phase = p;
      sc.classList.toggle('is-aim', p === 'aim');
      sc.classList.toggle('is-rolling', p === 'rolling');
      sc.classList.toggle('is-cleared', p === 'cleared');
      capT.textContent = capText();
    }

    /* 球杆：停在白球后方，拉得越远退得越多 */
    function updateStick() {
      var c = S.cue, R = S.R;
      var ux = S.aim ? S.aim.ux : S.lastDir.ux, uy = S.aim ? S.aim.uy : S.lastDir.uy;
      var pull = S.aim ? S.aim.power * S.maxPull : 0;
      var dist = R + R * 0.34 + pull;
      var tx = c.x - ux * dist, ty = c.y - uy * dist;
      var ang = Math.atan2(-uy, -ux);
      stickEl.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + (ty - S.stickH / 2).toFixed(1) + 'px,0) rotate(' + ang.toFixed(4) + 'rad)';
    }

    /* 瞄准线：白球打到最近一颗球或库边为止 */
    function rayHit(ux, uy) {
      var c = S.cue, R = S.R, W = S.W, H = S.H, t = Infinity, hit = null;
      if (ux > 1e-6) t = Math.min(t, (W - R - c.x) / ux);
      else if (ux < -1e-6) t = Math.min(t, (R - c.x) / ux);
      if (uy > 1e-6) t = Math.min(t, (H - R - c.y) / uy);
      else if (uy < -1e-6) t = Math.min(t, (R - c.y) / uy);
      var lim = 2 * R;
      for (var i = 1; i < S.balls.length; i++) {
        var b = S.balls[i]; if (!b.alive) continue;
        var dx = b.x - c.x, dy = b.y - c.y, proj = dx * ux + dy * uy;
        if (proj <= 0) continue;
        var p2 = dx * dx + dy * dy - proj * proj;
        if (p2 >= lim * lim) continue;
        var tb = proj - Math.sqrt(lim * lim - p2);
        if (tb >= 0 && tb < t) { t = tb; hit = b; }
      }
      if (!isFinite(t) || t < 0) t = 0;
      return { t: t, ball: hit };
    }

    /* 辅助线：从某点沿方向追一条射线，碰库边 / 其他球 / 进袋为止 */
    function trace(ox, oy, ux, uy, skip, skipCue) {
      var R = S.R, W = S.W, H = S.H, t = Infinity, hit = null, pot = -1, i, j;
      if (ux > 1e-6) t = Math.min(t, (W - R - ox) / ux);
      else if (ux < -1e-6) t = Math.min(t, (R - ox) / ux);
      if (uy > 1e-6) t = Math.min(t, (H - R - oy) / uy);
      else if (uy < -1e-6) t = Math.min(t, (R - oy) / uy);
      var lim = 2 * R, lim2 = lim * lim;
      for (i = 0; i < S.balls.length; i++) {
        var b = S.balls[i];
        if (!b.alive || b === skip || (skipCue && b.isCue)) continue;
        var dx = b.x - ox, dy = b.y - oy, proj = dx * ux + dy * uy;
        if (proj <= 0) continue;
        var p2 = dx * dx + dy * dy - proj * proj;
        if (p2 >= lim2) continue;
        var tb = proj - Math.sqrt(lim2 - p2);
        if (tb >= 0 && tb < t) { t = tb; hit = b; pot = -1; }
      }
      var cr2 = S.capR * S.capR;
      for (j = 0; j < S.pockets.length; j++) {
        var pk = S.pockets[j], pdx = pk.x - ox, pdy = pk.y - oy, pp = pdx * ux + pdy * uy;
        if (pp <= 0) continue;
        var q2 = pdx * pdx + pdy * pdy - pp * pp;
        if (q2 >= cr2) continue;
        var tp = pp - Math.sqrt(cr2 - q2);
        if (tp >= 0 && tp < t) { t = tp; hit = null; pot = j; }
      }
      if (!isFinite(t) || t < 0) t = 0;
      return { t: t, ball: hit, pot: pot };
    }

    function setAimLine(el, x, y, ux, uy, len) {
      el.style.width = Math.max(0, len).toFixed(1) + 'px';
      el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + Math.atan2(uy, ux).toFixed(4) + 'rad)';
    }

    function clearAimFx() {
      aim2El.classList.remove('on', 'is-pot');
      aim3El.classList.remove('on', 'is-pot');
      for (var i = 0; i < pkEls.length; i++) pkEls[i].classList.remove('is-hint');
    }

    function showAim() {
      clearAimFx();
      if (!S.aim) { aimEl.classList.remove('on'); ghostEl.classList.remove('on'); return; }
      var a = S.aim, c = S.cue, hit = rayHit(a.ux, a.uy);
      setAimLine(aimEl, c.x, c.y, a.ux, a.uy, hit.t);
      aimEl.classList.add('on');
      if (hit.ball) {
        /* 白球碰到目标球时球心的位置（幽灵圈） */
        var hx = c.x + a.ux * hit.t, hy = c.y + a.uy * hit.t;
        ghostEl.style.transform = 'translate3d(' + hx.toFixed(1) + 'px,' + hy.toFixed(1) + 'px,0)';
        ghostEl.classList.add('on');
        /* 被撞球的去向：沿两球心连线，追到库边 / 下一颗球 / 袋口 */
        var nx = hit.ball.x - hx, ny = hit.ball.y - hy, nl = Math.sqrt(nx * nx + ny * ny) || 1;
        nx /= nl; ny /= nl;
        var tr = trace(hit.ball.x, hit.ball.y, nx, ny, hit.ball, true);
        if (tr.t > 2) {
          setAimLine(aim2El, hit.ball.x, hit.ball.y, nx, ny, tr.t);
          aim2El.classList.add('on');
          if (tr.pot >= 0) {
            aim2El.classList.add('is-pot');
            if (pkEls[tr.pot]) pkEls[tr.pot].classList.add('is-hint');
          }
        }
        /* 白球撞后的切线方向（薄擦时几乎沿切线滑走） */
        var dot = a.ux * nx + a.uy * ny;
        var tx = a.ux - dot * nx, ty = a.uy - dot * ny, tl = Math.sqrt(tx * tx + ty * ty);
        if (tl > 0.02) {
          tx /= tl; ty /= tl;
          var tr2 = trace(hx, hy, tx, ty, hit.ball, true);
          var l2 = Math.min(tr2.t, Math.min(S.W, S.H) * 0.55);
          if (l2 > 3) { setAimLine(aim3El, hx, hy, tx, ty, l2); aim3El.classList.add('on'); if (tr2.pot >= 0) aim3El.classList.add('is-pot'); }
        }
      } else ghostEl.classList.remove('on');
      updateStick();
    }

    /* ---------- 出杆与物理 ---------- */
    function shoot(a) {
      S.lastDir = { ux: a.ux, uy: a.uy };
      S.shotId++;
      S.shotPots = [];
      var v = S.vMin + (S.vMax - S.vMin) * Math.pow(a.power, 1.08);
      S.cue.vx = a.ux * v; S.cue.vy = a.uy * v;
      updateStick();
      S.last = 0; S.acc = 0;
      setPhase('rolling');
      if (!S.raf) S.raf = requestAnimationFrame(tick);
    }

    function anyMoving() {
      for (var i = 0; i < S.balls.length; i++) {
        var b = S.balls[i];
        if (b.alive && (b.vx !== 0 || b.vy !== 0)) return true;
      }
      return false;
    }

    /* 进球名牌：在袋口内侧蹦出一个写着公众号名的牌子，闪两下后渐隐 */
    function showPotPop(b, pk) {
      var R = S.R, W = S.W, H = S.H, feltEl = S.felt;
      if (!feltEl) return;
      var ox = pk.x <= 0.5 ? 1 : (pk.x >= W - 0.5 ? -1 : 0);
      var oy = pk.y <= 0.5 ? 1 : (pk.y >= H - 0.5 ? -1 : 0);
      var px, py;
      if (oy === 0) { px = pk.x + ox * (R * 7.4); py = pk.y; }
      else { px = pk.x + ox * (R * 5.2); py = pk.y + oy * (R * 5.2); }
      var mx = Math.min(74, W * 0.3), my = 26;
      px = clampNum(px, mx, W - mx);
      py = clampNum(py, my, H - my);
      var pop = document.createElement('div');
      pop.className = 'ppotpop';
      pop.style.left = px.toFixed(1) + 'px';
      pop.style.top = py.toFixed(1) + 'px';
      pop.innerHTML = '<i>进球</i><b>' + esc(b.name) + '</b>';
      feltEl.appendChild(pop);
      var gone = false;
      function rm() { if (gone) return; gone = true; if (pop.parentNode) pop.parentNode.removeChild(pop); }
      S.pops.push(rm);
      after(reduce ? 1000 : 1650, rm);
    }

    function potBall(b, pk) {
      b.alive = false; b.vx = 0; b.vy = 0;
      var el = b.el;
      if (!b.isCue) {
        S.potted++;
        S.shotPots.push(b.name);
        var keep = state.poolPot && state.poolPot.shot === S.shotId ? state.poolPot.i : 0;
        state.poolPot = { shot: S.shotId, names: S.shotPots.slice(), i: Math.min(keep, S.shotPots.length - 1) };
        renderPoolPots();
        showPotPop(b, pk);
      }
      capT.textContent = capText();
      if (reduce) { el.style.display = 'none'; return; }
      try {
        var R = S.R, x0 = b.x - R, y0 = b.y - R, x1 = pk.x - R, y1 = pk.y - R;
        el.style.pointerEvents = 'none';
        var an = el.animate([
          { transform: 'translate3d(' + x0.toFixed(1) + 'px,' + y0.toFixed(1) + 'px,0) scale(1)', opacity: 1 },
          { transform: 'translate3d(' + (x0 * .45 + x1 * .55).toFixed(1) + 'px,' + (y0 * .45 + y1 * .55).toFixed(1) + 'px,0) scale(.68)', opacity: 1, offset: .55 },
          { transform: 'translate3d(' + x1.toFixed(1) + 'px,' + y1.toFixed(1) + 'px,0) scale(.26)', opacity: 0 }
        ], { duration: 330, easing: 'cubic-bezier(.5,.05,.72,.55)', fill: 'forwards' });
        an.onfinish = function () {
          if (!b.alive) el.style.display = 'none';
          try { an.cancel(); } catch (_) {}
        };
      } catch (_) { el.style.display = 'none'; }
    }

    function step(dt) {
      var R = S.R, W = S.W, H = S.H, dec = S.decel * dt, act = [], i, j;
      for (i = 0; i < S.balls.length; i++) {
        var b = S.balls[i]; if (!b.alive) continue;
        if (b.vx !== 0 || b.vy !== 0) {
          var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
          if (sp <= dec) { b.vx = 0; b.vy = 0; }
          else { var k = (sp - dec) / sp; b.vx *= k; b.vy *= k; }
          b.x += b.vx * dt; b.y += b.vy * dt;
        }
        act.push(b);
      }
      /* 库边反弹 */
      for (i = 0; i < act.length; i++) {
        var b1 = act[i];
        if (b1.x < R) { b1.x = R; if (b1.vx < 0) b1.vx = -b1.vx * EW; }
        else if (b1.x > W - R) { b1.x = W - R; if (b1.vx > 0) b1.vx = -b1.vx * EW; }
        if (b1.y < R) { b1.y = R; if (b1.vy < 0) b1.vy = -b1.vy * EW; }
        else if (b1.y > H - R) { b1.y = H - R; if (b1.vy > 0) b1.vy = -b1.vy * EW; }
      }
      /* 球与球的弹性碰撞（等质量，法向交换速度） */
      var dmin = 2 * R, dmin2 = dmin * dmin;
      for (var it = 0; it < 2; it++) {
        for (i = 0; i < act.length; i++) {
          var a = act[i];
          for (j = i + 1; j < act.length; j++) {
            var b2 = act[j];
            var dx = b2.x - a.x, dy = b2.y - a.y, d2 = dx * dx + dy * dy;
            if (d2 >= dmin2 || d2 < 1e-8) continue;
            var d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
            var ov = (dmin - d) / 2;
            a.x -= nx * ov; a.y -= ny * ov; b2.x += nx * ov; b2.y += ny * ov;
            var rvn = (b2.vx - a.vx) * nx + (b2.vy - a.vy) * ny;
            if (rvn < 0) {
              var jm = -(1 + EB) * rvn / 2;
              a.vx -= jm * nx; a.vy -= jm * ny; b2.vx += jm * nx; b2.vy += jm * ny;
            }
          }
        }
      }
      /* 袋口：球心进入袋口半径就算落袋 */
      var cr2 = S.capR * S.capR;
      for (i = 0; i < act.length; i++) {
        var b3 = act[i]; if (!b3.alive) continue;
        for (j = 0; j < S.pockets.length; j++) {
          var pk = S.pockets[j], pdx = b3.x - pk.x, pdy = b3.y - pk.y;
          if (pdx * pdx + pdy * pdy < cr2) { potBall(b3, pk); break; }
        }
      }
    }

    function tick(t) {
      S.raf = 0;
      if (S.phase !== 'rolling') return;
      if (!S.last) S.last = t;
      var dt = (t - S.last) / 1000; S.last = t;
      if (dt < 0) dt = 0;
      if (dt > 0.06) dt = 0.06;
      S.acc += dt;
      var steps = 0;
      while (S.acc >= SUB && steps < 14) { S.acc -= SUB; step(SUB); steps++; }
      if (S.acc > SUB) S.acc = 0;
      drawAll();
      if (!anyMoving()) { endShot(); return; }
      S.raf = requestAnimationFrame(tick);
    }

    /* 白球只有落袋才回到最下方发球位 */
    function placeCueHome() {
      var c = S.cue, el = c.el;
      try { el.getAnimations().forEach(function (a) { a.cancel(); }); } catch (_) {}
      c.x = S.home.x; c.y = S.home.y; c.vx = 0; c.vy = 0; c.alive = true;
      el.style.display = '';
      el.style.pointerEvents = '';
      draw(c);
    }
    function popCue() {
      if (reduce) return;
      var c = S.cue, t0 = tf(c.x, c.y);
      try {
        c.el.animate([
          { transform: t0 + ' scale(.5)', opacity: .1 },
          { transform: t0 + ' scale(1.08)', opacity: 1, offset: .7 },
          { transform: t0 + ' scale(1)', opacity: 1 }
        ], { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1)' });
      } catch (_) {}
    }
    function finishReturn() {
      if (S.potted >= S.total) {
        S.cleared = true;
        setPhase('cleared');
        if (state.poolPot) renderPoolPots();
        after(140, function () { try { resetEl.focus({ preventScroll: true }); } catch (_) {} });
        return;
      }
      setPhase('aim');
      updateStick();
      if (state.poolPot) renderPoolPots();
    }
    function endShot() {
      S.raf = 0;
      drawAll();
      setPhase('settle');
      after(240, function () {
        var c = S.cue;
        /* 白球没落袋：停在停稳的位置，不归位，直接准备下一杆 */
        if (c.alive) {
          c.vx = 0; c.vy = 0;
          if (reduce) { finishReturn(); return; }
          popCue();
          after(130, finishReturn);
          return;
        }
        /* 白球落袋：才回到初始发球位 */
        if (reduce) { placeCueHome(); finishReturn(); return; }
        placeCueHome(); popCue(); after(220, finishReturn);
      });
    }

    /* ---------- 指针：按住向后拉瞄准，松手出杆 ---------- */
    function onDown(e) {
      if (S.phase !== 'aim' || S.drag) return;
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('.prs')) return;
      S.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY };
      try { sc.setPointerCapture(e.pointerId); } catch (_) {}
      sc.classList.add('is-drag');
      if (e.preventDefault) e.preventDefault();
    }
    function onMove(e) {
      if (!S.drag || e.pointerId !== S.drag.id) return;
      var dx = S.drag.x0 - e.clientX, dy = S.drag.y0 - e.clientY;
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len < 8) { if (S.aim) { S.aim = null; showAim(); } return; }
      S.aim = { ux: dx / len, uy: dy / len, power: Math.min(1, len / S.maxDrag) };
      showAim();
    }
    function onUp(e) {
      if (!S.drag || e.pointerId !== S.drag.id) return;
      S.drag = null;
      sc.classList.remove('is-drag');
      try { sc.releasePointerCapture(e.pointerId); } catch (_) {}
      var a = S.aim; S.aim = null;
      aimEl.classList.remove('on'); ghostEl.classList.remove('on');
      clearAimFx();
      if (a && a.power >= 0.055 && S.phase === 'aim') shoot(a);
      else updateStick();
    }
    function onCancel(e) {
      if (!S.drag || e.pointerId !== S.drag.id) return;
      S.drag = null; S.aim = null;
      sc.classList.remove('is-drag');
      aimEl.classList.remove('on'); ghostEl.classList.remove('on');
      clearAimFx();
      updateStick();
    }

    function relayout() {
      var W = felt.clientWidth, H = felt.clientHeight;
      if (!W || !H || (W === S.W && H === S.H)) return;
      var fx = S.W ? W / S.W : 1, fy = S.H ? H / S.H : 1;
      setDims(W, H);
      var R = S.R;
      for (var i = 0; i < S.balls.length; i++) {
        var b = S.balls[i]; if (!b.alive) continue;
        b.x = clampNum(b.x * fx, R, W - R); b.y = clampNum(b.y * fy, R, H - R);
        if (b.vx || b.vy) { var f = (fx + fy) / 2; b.vx *= f; b.vy *= f; }
        draw(b);
      }
      if (S.drag || S.aim) {
        S.drag = null; S.aim = null;
        sc.classList.remove('is-drag');
        aimEl.classList.remove('on'); ghostEl.classList.remove('on');
        clearAimFx();
      }
      updateStick();
      capT.textContent = capText();
    }

    /* 球局存档：切去别的象限再回来，球还在原位；只有清台后的“重新摆球”才重开 */
    S.snapshot = function () {
      var arr = [];
      for (var i = 0; i < S.balls.length; i++) {
        var b = S.balls[i];
        arr.push({ alive: b.alive, fx: S.W ? b.x / S.W : 0.5, fy: S.H ? b.y / S.H : 0.5 });
      }
      return {
        balls: arr, potted: S.potted, shotId: S.shotId, cleared: S.cleared,
        pot: state.poolPot ? { shot: state.poolPot.shot, names: state.poolPot.names.slice(), i: state.poolPot.i } : null,
        lastDir: { ux: S.lastDir.ux, uy: S.lastDir.uy }
      };
    };
    S.relayout = relayout;
    S.stop = function () {
      if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0;
      S.timers.forEach(clearTimeout); S.timers = [];
      S.drag = null; S.aim = null;
      clearAimFx();
      S.pops.forEach(function (rm) { try { rm(); } catch (_) {} });
      S.pops = [];
    };

    var W0 = felt.clientWidth, H0 = felt.clientHeight;
    if (!W0 || !H0) { pool = null; return; }
    setDims(W0, H0);
    if (llSave) {
      var sv = llSave;
      S.potted = sv.potted; S.shotId = sv.shotId; S.shotPots = []; S.cleared = !!sv.cleared;
      if (sv.lastDir) S.lastDir = { ux: sv.lastDir.ux, uy: sv.lastDir.uy };
      for (var si = 0; si < S.balls.length; si++) {
        var sb = S.balls[si], sd = sv.balls[si] || { alive: false, fx: 0.5, fy: 0.5 };
        sb.vx = 0; sb.vy = 0;
        if (sb.isCue) {
          sb.alive = true;
          sb.x = clampNum((sd.fx || 0.5) * S.W, S.R, S.W - S.R);
          sb.y = clampNum((sd.fy || 0.5) * S.H, S.R, S.H - S.R);
          sb.el.style.display = ''; sb.el.style.pointerEvents = '';
          continue;
        }
        sb.alive = !!sd.alive;
        sb.x = clampNum((sd.fx || 0.5) * S.W, S.R, S.W - S.R);
        sb.y = clampNum((sd.fy || 0.5) * S.H, S.R, S.H - S.R);
        sb.el.style.display = sb.alive ? '' : 'none';
        sb.el.style.pointerEvents = sb.alive ? '' : 'none';
      }
      drawAll();
      updateStick();
      setPhase(S.cleared ? 'cleared' : 'aim');
      if (sv.pot && sv.pot.names.length) {
        state.poolPot = { shot: sv.pot.shot, names: sv.pot.names.slice(), i: clampNum(sv.pot.i || 0, 0, sv.pot.names.length - 1) };
        renderPoolPots();
      }
    } else {
      rack();
      drawAll();
      updateStick();
      setPhase('aim');
    }

    sc.addEventListener('pointerdown', onDown);
    sc.addEventListener('pointermove', onMove);
    sc.addEventListener('pointerup', onUp);
    sc.addEventListener('pointercancel', onCancel);
    resetEl.addEventListener('click', function (e) {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      if (S.phase !== 'cleared') return;
      restartPool();
    });
  }

  function restartPool() {
    if (state.q !== 'll') return;
    llSave = null;
    showScene('ll', true);
    renderSummary('ll');
  }

  function sceneHTML(id) {
    if (id === 'hh') return hhHTML();
    if (id === 'lh') return lhHTML();
    if (id === 'hl') return hlHTML();
    return llHTML();
  }

  /* ---------- 信息框 ---------- */
  function renderIdle() {
    infoEl.innerHTML = '<div class="qi-body qi-idle">' +
      '<span class="qi-kicker">怎么玩</span>' +
      '<p class="qi-desc">左边四个按键，对应四个象限。<br>按一下，右边画面闪出一组号；点任意头像、把台球打进洞、或把三个相同的 logo 连成一线消除，这里就换成它的数据。</p>' +
      '<div class="qi-steps"><span><i>1</i>选象限</span><span><i>2</i>等画面亮起</span><span><i>3</i>点头像 / 清台 / 三消看明细</span></div>' +
    '</div>';
  }

  function lhOrderNow() {
    if (lhGame && lhGame.order) return lhGame.order;
    if (lhSave && lhSave.order) return lhSave.order;
    return [];
  }
  function lhChipsHtml(cur) {
    var order = lhOrderNow();
    if (!order.length) return '';
    var s = '<div class="lh-chips" role="group" aria-label="已解锁的内容分析"><span class="lh-chips-t">已解锁内容分析</span>';
    order.forEach(function (nm) {
      var a = BYNAME[nm]; if (!a) return;
      s += '<button type="button" class="lh-chip' + (nm === cur ? ' is-on' : '') + '" data-lh-acc="' + esc(nm) + '" aria-label="查看 ' + esc(nm) + ' 的内容分析">' +
        '<img src="' + avOf(a) + '" alt=""><span>' + esc(nm) + '</span></button>';
    });
    return s + '</div>';
  }
  function flashInfo() {
    if (!infoEl) return;
    infoEl.classList.remove('is-unlock');
    void infoEl.offsetWidth;
    infoEl.classList.add('is-unlock');
    clearTimeout(flashInfo._t);
    flashInfo._t = setTimeout(function () { infoEl.classList.remove('is-unlock'); }, 950);
  }
  /* logo 三消：连成三个相同 logo，下方解锁该号的完整内容分析 */
  function renderLhUnlocked(name) {
    var a = BYNAME[name]; if (!a) return;
    var g = Q.lh, rank = g.accounts.indexOf(a) + 1;
    var order = lhOrderNow(), n = order.length, all = n >= g.count;
    infoEl.innerHTML = '<div class="qi-body">' +
      '<div class="qi-ghead pool-head"><span class="qi-kicker">低发高效 · 已解锁 <b>' + n + '</b> / ' + g.count + '</span>' +
        '<span class="qi-tag">' + (all ? g.count + ' 个号全部解锁' : '三消解锁') + '</span></div>' +
      lhChipsHtml(name) +
      '<div class="qi-acchead pool-acc">' +
        '<img class="qi-face" src="' + avOf(a) + '" alt="">' +
        '<div class="qi-who"><div class="qi-name">' + esc(a.name) + '</div>' +
        '<div class="qi-sub">' + esc(a.prov) + ' · ' + g.k + ' · 组内第 ' + rank + ' 位</div></div>' +
      '</div>' +
      '<div class="qi-grid">' +
        '<div><b>' + rateStr(a.rate) + '</b><span>条 / 活跃日</span></div>' +
        '<div><b>' + fmtFull(a.mean) + '</b><span>篇均阅读</span></div>' +
        '<div><b>' + fmt(a.total) + '</b><span>样本总阅读</span></div>' +
        '<div><b>' + pct(a.total / g.total * 100) + '</b><span>占本组阅读</span></div>' +
      '</div>' +
      lowExtra(a) +
      '<p class="qi-hint">' + (all
        ? g.count + ' 个号的内容分析都已解锁；点上面任意已解锁头像回看，或在台面点「再来一局」重新开始。'
        : '点上面其他已解锁头像切换，或回到台面继续交换，连成三个相同 logo 解锁下一个 <span>→</span>') + '</p>' +
    '</div>';
  }

  function renderSummary(id) {
    var g = Q[id];
    var lhN = id === 'lh' ? lhOrderNow().length : 0;
    var lhCols = id === 'lh' ? (lhGame && lhGame.cols ? lhGame.cols : lhDims()) : 0;
    var hint = id === 'll'
      ? '按住台面向后拉，辅助线会标出白球与被撞球的去向；进球后这里换成对应公众号的画像 <span>→</span>'
      : (id === 'lh'
        ? '台面是 ' + lhCols * lhCols + ' 格 logo：先点一格，再点它上下左右相邻的一格交换；三个相同的 logo 连成一线就能消除，并在这里解锁该号的内容分析 <span>→</span>'
        : '点一下上面任意头像，看单个号的明细 <span>→</span>');
    infoEl.innerHTML = '<div class="qi-body">' +
      '<div class="qi-ghead"><span class="qi-kicker">' + g.k + ' · ' + g.count + ' 个号' + (id === 'lh' ? ' · 已解锁 ' + lhN + ' / ' + g.count : '') + '</span>' +
      '<span class="qi-tag">推文 ' + pct(g.nShare) + ' → 阅读 ' + pct(g.tShare) + '</span></div>' +
      '<p class="qi-desc">' + g.desc + '</p>' +
      '<div class="qi-grid">' +
        '<div><b>' + g.count + '</b><span>个账号</span></div>' +
        '<div><b>' + pct(g.nShare) + '</b><span>占全部推文</span></div>' +
        '<div><b>' + pct(g.tShare) + '</b><span>占全部阅读</span></div>' +
        '<div><b>' + fmtFull(Math.round(g.mean)) + '</b><span>组内篇均阅读</span></div>' +
      '</div>' +
      (id === 'lh' ? lhChipsHtml('') : '') +
      '<p class="qi-hint">' + hint + '</p>' +
    '</div>';
  }

  function renderAccount(name) {
    var a = BYNAME[name]; if (!a) return;
    var id = state.q, g = Q[id];
    var rank = g.accounts.indexOf(a) + 1;
    infoEl.innerHTML = '<div class="qi-body">' +
      '<div class="qi-acchead">' +
        '<img class="qi-face" src="' + avOf(a) + '" alt="">' +
        '<div class="qi-who"><div class="qi-name">' + esc(a.name) + '</div>' +
        '<div class="qi-sub">' + esc(a.prov) + ' · ' + g.k + ' · 组内第 ' + rank + ' 位</div></div>' +
        '<button class="qi-back" type="button" data-back>← 回到这组</button>' +
      '</div>' +
      '<div class="qi-grid">' +
        '<div><b>' + rateStr(a.rate) + '</b><span>条 / 活跃日</span></div>' +
        '<div><b>' + fmtFull(a.mean) + '</b><span>篇均阅读</span></div>' +
        '<div><b>' + fmt(a.total) + '</b><span>样本总阅读</span></div>' +
        '<div><b>' + pct(a.total / g.total * 100) + '</b><span>占本组阅读</span></div>' +
      '</div>' +
      '<p class="qi-hint">样本 ' + a.n + ' 篇 · 占全样本阅读 ' + pct(a.total / TOTT * 100) + ' · 点其他头像继续看</p>' +
    '</div>';
  }

  /* ---------- 场景与交互 ---------- */
  function clearHover() { capH.textContent = ''; }
  function setHover(name) {
    var a = BYNAME[name];
    capH.textContent = a ? a.name + ' · ' + a.prov : '';
  }
  function markPicked(name) {
    [].forEach.call(scenesEl.querySelectorAll('[data-acc]'), function (el) {
      el.classList.toggle('is-on', !!name && el.getAttribute('data-acc') === name);
    });
  }

  /* 三轮车镜头：先按台面大小等比铺好 640×300 的舞台，再推近对焦框 */
  function layoutHh(instant) {
    var sc = scenesEl.querySelector('.sc-hh'); if (!sc) return;
    var cam = sc.querySelector('.hh-cam'); if (!cam) return;
    var stW = sc.clientWidth, stH = sc.clientHeight;
    if (!stW || !stH) return;
    var k = Math.min(stW / 640, stH / 300);
    if (instant) cam.style.transition = 'none';
    cam.style.width = (640 * k).toFixed(2) + 'px';
    cam.style.height = (300 * k).toFixed(2) + 'px';
    cam.style.setProperty('--u', k.toFixed(3) + 'px');
    if (sc.classList.contains('is-zoom')) {
      var s = Math.min(stW * 0.92 / (HH_BB.w * k), stH * 0.9 / (HH_BB.h * k));
      s = Math.max(1.5, Math.min(4.0, s));
      var tx = stW / 2 - HH_BB.fx * k * s, ty = stH / 2 - HH_BB.fy * k * s;
      cam.style.transform = 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px) scale(' + s.toFixed(4) + ')';
    } else {
      cam.style.transform = 'translate(0,0) scale(1)';
    }
    if (instant) {
      void cam.offsetWidth;
      cam.style.transition = '';
    }
  }

  var CAPS = {
    hh: ['高发高效 · 三轮车上的糖葫芦', '高发高效 · 三轮车'],
    hh2: ['高发高效 · 两根糖葫芦，串起 8 个号', '高发高效 · 两串糖葫芦'],
    lh: ['低发高效 · logo 三消', '低发高效 · logo 三消'],
    hl: ['高发低效 · 十根细线，十颗小球', '高发低效 · 手指垂线'],
    ll: ['低发低效 · 一桌 9 颗台球', '低发低效 · 一桌台球']
  };

  function setCap(key) {
    var t = CAPS[key];
    capT.textContent = root.clientWidth < 560 ? t[1] : t[0];
  }

  function showScene(id, fresh) {
    clearTimers();
    if (!fresh && pool && pool.snapshot) {
      try { llSave = pool.snapshot(); } catch (_) {}
    }
    if (!fresh && lhGame && lhGame.snapshot) {
      try { lhSave = lhGame.snapshot(); } catch (_) {}
    }
    stopPool();
    stopLh();
    state.poolPot = null;
    capH.textContent = '';
    setCap(id);
    scenesEl.innerHTML = sceneHTML(id);
    if (id === 'hh') {
      layoutHh(true);
      var sc = scenesEl.querySelector('.sc-hh');
      if (reduce) {
        sc.classList.add('is-zoom');
        layoutHh(true);
        setCap('hh2');
      } else {
        timers.push(setTimeout(function () {
          var el = scenesEl.querySelector('.sc-hh');
          if (!el) return;
          el.classList.add('is-zoom');
          layoutHh();
          timers.push(setTimeout(function () { setCap('hh2'); }, 760));
        }, 1350));
      }
    }
    if (id === 'hl') requestAnimationFrame(function () { requestAnimationFrame(layoutHands); });
    if (id === 'll') startPool();
    if (id === 'lh') startLhGame();
  }

  function selectQ(id) {
    if (id === 'll' && state.q === 'll') return; /* 球局进行中：再点“低发低效”不重置，清台后才有“重新摆球” */
    if (id === 'lh' && state.q === 'lh') return; /* logo 三消进行中：再点“低发高效”不重置，全部解锁后才有“再来一局” */
    state.q = id; state.acc = null;
    clearHover();
    [].forEach.call(keysEl, function (k) {
      var on = k.getAttribute('data-q') === id;
      k.classList.toggle('is-on', on);
      k.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    [].forEach.call(root.querySelectorAll('.qk-map i'), function (el) {
      el.classList.toggle('is-on', el.getAttribute('data-map') === id);
    });
    renderSummary(id);
    showScene(id);
  }

  [].forEach.call(keysEl, function (k) {
    k.setAttribute('aria-pressed', k.classList.contains('is-on') ? 'true' : 'false');
    k.addEventListener('click', function () { selectQ(k.getAttribute('data-q')); });
  });

  scenesEl.addEventListener('click', function (e) {
    if (state.q === 'll' || state.q === 'lh') return; /* 台球靠打进洞、logo 靠三消解锁，都不靠单击头像看明细 */
    var el = e.target.closest ? e.target.closest('[data-acc]') : null;
    if (!el || !state.q) return;
    var name = el.getAttribute('data-acc');
    state.acc = name;
    markPicked(name);
    setHover(name);
    renderAccount(name);
  });
  scenesEl.addEventListener('pointerover', function (e) {
    var el = e.target.closest ? e.target.closest('[data-acc]') : null;
    if (el) setHover(el.getAttribute('data-acc'));
  });
  scenesEl.addEventListener('pointerout', function (e) {
    var el = e.target.closest ? e.target.closest('[data-acc]') : null;
    if (!el) return;
    var to = e.relatedTarget;
    if (to && el.contains(to)) return;
    if (!to || !(to.closest && to.closest('[data-acc]'))) clearHover();
  });
  scenesEl.addEventListener('focusin', function (e) {
    var el = e.target.closest ? e.target.closest('[data-acc]') : null;
    if (el) setHover(el.getAttribute('data-acc'));
  });
  scenesEl.addEventListener('focusout', function () { clearHover(); });

  infoEl.addEventListener('click', function (e) {
    var pg = e.target.closest ? e.target.closest('[data-pg]') : null;
    if (pg && state.q === 'll' && state.poolPot) {
      var dir = +pg.getAttribute('data-pg');
      state.poolPot.i += dir;
      renderPoolPots();
      var again = infoEl.querySelector('[data-pg="' + dir + '"]');
      if (again) { try { again.focus({ preventScroll: true }); } catch (_) {} }
      return;
    }
    var chip = e.target.closest ? e.target.closest('[data-lh-acc]') : null;
    if (chip && state.q === 'lh') {
      var cname = chip.getAttribute('data-lh-acc');
      var ord = lhOrderNow();
      if (ord.indexOf(cname) >= 0) {
        state.acc = cname;
        renderLhUnlocked(cname);
      }
      return;
    }
    if (e.target.closest && e.target.closest('[data-back]')) {
      state.acc = null;
      markPicked(null);
      if (state.q) renderSummary(state.q);
    }
  });

  /* 窄屏：台面更窄，格子由容器宽度自动收缩 */
  function syncTight() {
    var t = stageEl.clientWidth < 360;
    var had = root.classList.contains('is-tight');
    root.classList.toggle('is-tight', t);
    return t !== had;
  }
  syncTight();

  /* 尺寸变化时重排手与小球；跨过窄屏阈值或棋盘规格变化时重排 logo 格子 */
  var lastResize = null;
  function onResize() {
    clearTimeout(lastResize);
    lastResize = setTimeout(function () {
      var changed = syncTight();
      if (state.q === 'hl') layoutHands();
      else if (state.q === 'hh') layoutHh(true);
      else if (state.q === 'lh') {
        if (changed || (lhGame && lhGame.cols !== lhDims())) { showScene('lh'); markPicked(state.acc); }
        else if (lhGame && lhGame.layout) lhGame.layout();
      }
      else if (state.q === 'll' && pool) pool.relayout();
    }, 160);
  }
  if (window.ResizeObserver) {
    new ResizeObserver(onResize).observe(stageEl);
  } else {
    window.addEventListener('resize', onResize);
  }

  /* 初始：待机 */
  capT.textContent = '四象限终端 · 待机';
  scenesEl.innerHTML = '<div class="qidle"><span class="qidle-ico">▶</span><p>按一下左边的象限键<br><b>台面会闪出一组号</b>，点任意头像看明细</p></div>';
  renderIdle();
  root.classList.add('is-ready');
})();
