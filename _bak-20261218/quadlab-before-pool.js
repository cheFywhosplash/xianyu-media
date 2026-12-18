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
    lh: { k: '低发高效', title: '一束 11 只气球' },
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

  var state = { q: null, acc: null };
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

  /* ---------- 气球场景 ---------- */
  function lhHTML() {
    var list = Q.lh.accounts;
    var tight = root.classList.contains('is-tight');
    var POS = tight
      ? [[17, 15], [42, 13], [66, 17], [89, 14], [13, 48], [38, 52], [63, 48], [88, 51], [20, 84], [45, 81], [70, 84]]
      : [[44, 15], [58, 20], [24, 31], [47, 36], [73, 32], [32, 54], [55, 57], [80, 52], [20, 73], [44, 78], [67, 76]];
    var paths = '', els = '';
    for (var i = 0; i < list.length; i++) {
      var a = list[i], p = POS[i], alt = (i % 3 === 1) ? ' alt' : '';
      var dl = (i * 0.23).toFixed(2), sd = (4.2 + (i % 5) * 0.36).toFixed(2);
      var sx = ((i % 2 ? 1 : -1) * (1.6 + (i % 3) * 1.3)).toFixed(1);
      paths += '<path d="M' + p[0] + ' ' + (p[1] + 10) + ' Q' + (p[0] * 0.55 + 20) + ' ' + (p[1] + 22) + ' 50 101"/>';
      els += '<button class="qbal' + alt + '" type="button" data-acc="' + esc(a.name) + '" aria-label="查看 ' + esc(a.name) + ' 的数据" style="--x:' + p[0] + '%;--y:' + p[1] + '%;--z:' + (i + 1) + ';--dl:' + dl + 's;--sd:' + sd + 's;--sx:' + sx + '">' +
        '<span class="bf"><span class="bb"></span><span class="bico"><img src="' + avOf(a) + '" alt="" loading="lazy" decoding="async" draggable="false"></span><span class="bk"></span></span></button>';
    }
    return '<div class="qscene sc-lh">' +
      '<svg class="bal-strings" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + paths + '</svg>' +
      '<div class="balloons">' + els + '</div>' +
    '</div>';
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

  /* ---------- 台球场景 ---------- */
  function llHTML() {
    var list = Q.ll.accounts;
    var rows = [1, 2, 3, 2, 1], idx = 0, out = '';
    rows.forEach(function (n) {
      out += '<div class="prow">';
      for (var j = 0; j < n; j++) {
        var a = list[idx], c = POOL[idx % POOL.length];
        out += '<button class="pball" type="button" data-acc="' + esc(a.name) + '" aria-label="查看 ' + esc(a.name) + ' 的数据" ' +
          'style="--c1:' + c[0] + ';--c2:' + c[1] + ';--dl:' + (150 + idx * 65) + 'ms">' +
          '<span class="pface"><img src="' + avOf(a) + '" alt="" loading="lazy" decoding="async" draggable="false"></span></button>';
        idx++;
      }
      out += '</div>';
    });
    return '<div class="qscene sc-ll"><div class="pool">' +
      '<span class="pocket tl"></span><span class="pocket tr"></span><span class="pocket bl"></span><span class="pocket br"></span><span class="pocket ml"></span><span class="pocket mr"></span>' +
      '<span class="cue" aria-hidden="true"></span><span class="chalk" aria-hidden="true"></span>' +
      '<div class="rack">' + out + '</div>' +
    '</div></div>';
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
      '<p class="qi-desc">左边四个按键，对应四个象限。<br>按一下，右边画面闪出一组号；再点任意头像，这里就换成它的数据。</p>' +
      '<div class="qi-steps"><span><i>1</i>选象限</span><span><i>2</i>等画面亮起</span><span><i>3</i>点头像看明细</span></div>' +
    '</div>';
  }

  function renderSummary(id) {
    var g = Q[id];
    infoEl.innerHTML = '<div class="qi-body">' +
      '<div class="qi-ghead"><span class="qi-kicker">' + g.k + ' · ' + g.count + ' 个号</span>' +
      '<span class="qi-tag">推文 ' + pct(g.nShare) + ' → 阅读 ' + pct(g.tShare) + '</span></div>' +
      '<p class="qi-desc">' + g.desc + '</p>' +
      '<div class="qi-grid">' +
        '<div><b>' + g.count + '</b><span>个账号</span></div>' +
        '<div><b>' + pct(g.nShare) + '</b><span>占全部推文</span></div>' +
        '<div><b>' + pct(g.tShare) + '</b><span>占全部阅读</span></div>' +
        '<div><b>' + fmtFull(Math.round(g.mean)) + '</b><span>组内篇均阅读</span></div>' +
      '</div>' +
      '<p class="qi-hint">点一下上面任意头像，看单个号的明细 <span>→</span></p>' +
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
    lh: ['低发高效 · 一束 11 只气球', '低发高效 · 一束气球'],
    hl: ['高发低效 · 十根细线，十颗小球', '高发低效 · 手指垂线'],
    ll: ['低发低效 · 一桌 9 颗台球', '低发低效 · 一桌台球']
  };

  function setCap(key) {
    var t = CAPS[key];
    capT.textContent = root.clientWidth < 560 ? t[1] : t[0];
  }

  function showScene(id) {
    clearTimers();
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
  }

  function selectQ(id) {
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
    if (e.target.closest && e.target.closest('[data-back]')) {
      state.acc = null;
      markPicked(null);
      if (state.q) renderSummary(state.q);
    }
  });

  /* 窄屏：气球排得更开、个头更小 */
  function syncTight() {
    var t = stageEl.clientWidth < 360;
    var had = root.classList.contains('is-tight');
    root.classList.toggle('is-tight', t);
    return t !== had;
  }
  syncTight();

  /* 尺寸变化时重排手与小球；跨过窄屏阈值时重排气球 */
  var lastResize = null;
  function onResize() {
    clearTimeout(lastResize);
    lastResize = setTimeout(function () {
      var changed = syncTight();
      if (state.q === 'hl') layoutHands();
      else if (state.q === 'hh') layoutHh(true);
      else if (state.q === 'lh' && changed) { showScene('lh'); markPicked(state.acc); }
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
