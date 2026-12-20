/* 空白处：彩铅风公众号头像小插画（歪斜手绘感，低透明度，不抢正文） */
(function () {
  var MIN_W = 1180;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SELF = document.currentScript ? document.currentScript.src : '';
  var BASE = SELF.replace(/assets\/js\/doodles\.js.*$/, '');

  // 每个页面挑选的账号（第一个固定出现一次「厚街发布」以外的特色位）
  var PICK = {
    'index.html': ['厚街发布', '大潮网', '最红安', '昆山发布', '微浏阳', '西昌发布', '张家港发布', '桐乡发布'],
    'one/index.html': ['江阴发布', '看巴南', '伊川新闻', '永川发布', '晋江经济报', '太仓发布'],
    'two/index.html': ['微万州', '寿光融媒', '抚松发布', '云阳微发布', '岳西网', '石狮融媒'],
    'three/index.html': ['大余宣传', '枝江发布', '龙南发布', '敦化新闻', '惠安速报', '美丽开远'],
    'four/index.html': ['微七星关', '枫乡融媒', '金水发布', '靖远电视台', '嘉善发布', '镇赉融媒', '武义发布']
  };
  // 竖直位置（占正文高度百分比）、左右交替
  var SLOTS = [
    [7, 'l'], [16, 'r'], [27, 'l'], [37, 'r'],
    [49, 'l'], [60, 'r'], [71, 'l'], [83, 'r']
  ];

  function pageKey() {    var p = location.pathname.split('/').filter(Boolean);
    if (!/\.html?$/.test(p[p.length - 1] || '')) return 'index.html';
    return p.length > 1 ? p[p.length - 2] + '/index.html' : 'index.html';
  }

  function build() {
    var main = document.querySelector('main');
    if (!main || !window.BADGES || !window.BADGES.length) return;
    if (window.innerWidth < MIN_W) return;
    if (main.querySelector('.deco-layer')) return;

    var key = pageKey();
    var names = PICK[key] || PICK['index.html'];
    var byName = {};
    window.BADGES.forEach(function (b) { byName[b.n] = b.s; });

    var layer = document.createElement('div');
    layer.className = 'deco-layer';
    layer.setAttribute('aria-hidden', 'true');
    main.appendChild(layer);

    var H = main.offsetHeight;
    // 内容区已加宽到 1160：按新内容宽度算两侧留白，空白不够时不画，避免压到正文
    var cw = window.innerWidth >= 821 ? Math.min(1160, window.innerWidth - 160) : Math.min(1160, window.innerWidth - 48);
    var gutter = (window.innerWidth - cw) / 2;
    if (gutter < 120) return;
    // 图表栏已加宽为接近通栏（--figw）：若涂鸦落在某张图的矩形内就跳过，避免压到图表
    // 用 offset 累加取元素未做 reveal 位移前的版面矩形（getBoundingClientRect 会带上 translate）
    var vw = document.documentElement.clientWidth;
    function docBox(el) {
      var x = 0, y = 0, e = el;
      while (e && e !== document.body && e !== document.documentElement) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
      return { top: y, bottom: y + el.offsetHeight, left: x, right: x + el.offsetWidth };
    }
    var figs = Array.prototype.map.call(main.querySelectorAll('figure'), docBox);
    var mBox = docBox(main);
    function hitsFigure(x, y, s) {
      for (var k = 0; k < figs.length; k++) {
        var f = figs[k];
        if (x + s > f.left - 6 && x < f.right + 6 && y + s > f.top - 10 && y < f.bottom + 10) return true;
      }
      return false;
    }
    var seed = 0;
    for (var i = 0; i < key.length; i++) seed += key.charCodeAt(i);

    names.forEach(function (name, i) {
      var src = byName[name];
      if (!src) return;
      var slot = SLOTS[i % SLOTS.length];
      // 大小、歪斜、浓淡、彩铅程度都各不相同，避免排得太整齐（大小时按侧边留白封顶）
      var s = 54 + ((seed * 3 + i * 17) % 7) * 8;            // 54 ~ 102px
      s = Math.max(40, Math.min(s, Math.floor(gutter - 40)));
      // 右侧还要避开竖状进度条（占右边约 68px）；放不下就不画右侧这一枚
      if (slot[1] === 'r' && gutter - s - 42 < 76) return;
      var rot = (((seed + i * 13) % 19) - 9);                // -9° ~ +9°
      var rot2 = (((seed + i * 5) % 9) - 4);
      var dop = (0.22 + ((seed + i * 19) % 5) * 0.062).toFixed(3);   // .22 ~ .47
      var dgra = (0.26 + ((seed + i * 3) % 5) * 0.095).toFixed(2);   // .26 ~ .64
      var dcon = (1.16 + ((seed + i * 5) % 4) * 0.17).toFixed(2);    // 1.16 ~ 1.67
      var dbr = (1.12 + ((seed + i * 11) % 4) * 0.075).toFixed(2);   // 1.12 ~ 1.35
      var dsat = (0.32 + ((seed + i * 17) % 4) * 0.14).toFixed(2);   // .32 ~ .74
      var dring = (0.26 + ((seed + i * 7) % 4) * 0.075).toFixed(2);  // .26 ~ .49
      var off = ((seed + i * 11) % 18);                      // 竖向少量抖动 %
      var top = Math.min(94, Math.max(2, slot[0] + off * 0.35));

      var d = document.createElement('div');
      d.className = 'doodle';
      d.style.setProperty('--dw', s + 'px');
      d.style.setProperty('--rot', rot + 'deg');
      d.style.setProperty('--rot2', rot2 + 'deg');
      d.style.setProperty('--dop', dop);
      d.style.setProperty('--dgra', dgra);
      d.style.setProperty('--dcon', dcon);
      d.style.setProperty('--dbr', dbr);
      d.style.setProperty('--dsat', dsat);
      d.style.setProperty('--dring', dring);
      d.style.setProperty('--dnm', (11 + Math.round((s - 54) / 16)) + 'px');
      var pos = Math.round(gutter * (0.10 + (i % 3) * 0.09));
      var lx, rx;
      if (slot[1] === 'l') { lx = Math.max(6, Math.min(pos, Math.round(gutter - s - 26))); }
      else { rx = Math.min(Math.max(76, pos), Math.round(gutter - s - 42)); lx = vw - rx - s; }
      if (hitsFigure(mBox.left + lx, mBox.top + H * top / 100 + i * 6, s)) return;
      d.style.top = 'calc(' + top + '% + ' + (i * 6) + 'px)';
      if (slot[1] === 'l') d.style.left = lx + 'px';
      else d.style.right = rx + 'px';

      d.innerHTML = '<div class="disc"><img alt="" loading="lazy" src="' + BASE + src + '"><span class="ring"></span></div>' +
        '<div class="nm">' + name + '</div>';
      layer.appendChild(d);
    });

    var els = [].slice.call(layer.children);
    // 版面在加载后可能细微回流：稍后按最终位置复查，压到图表的涂鸦撤掉
    function prune() {
      var fb = Array.prototype.map.call(main.querySelectorAll('figure'), docBox);
      els.forEach(function (e) {
        if (!e.parentNode) return;
        var b = docBox(e);
        for (var k = 0; k < fb.length; k++) {
          var f = fb[k];
          if (b.right > f.left - 6 && b.left < f.right + 6 && b.bottom > f.top - 10 && b.top < f.bottom + 10) { e.parentNode.removeChild(e); break; }
        }
      });
    }
    setTimeout(prune, 900);
    setTimeout(prune, 2200);
    if (reduce) { els.forEach(function (e) { e.classList.add('on'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('on');
        io.unobserve(e.target);
      });
    }, { threshold: 0.01 });
    els.forEach(function (e) { io.observe(e); });

    var t = null;
    addEventListener('resize', function () {
      clearTimeout(t);
      t = setTimeout(function () { if (window.innerWidth < MIN_W) layer.style.display = 'none'; else layer.style.display = ''; }, 200);
    });
  }

  function boot() {
    // 等图表与字体落定后再量版面，避免把涂鸦放进稍后才撑开的图表区域
    function later() { setTimeout(build, 420); }
    if (window.BADGES && window.BADGES.length) { later(); return; }
    // 子页可能未引入 badges.js，这里按 doodles.js 的相对位置补载
    var sc = document.createElement('script');
    sc.src = BASE + 'assets/js/badges.js?v=20261215';
    sc.onload = later;
    document.body.appendChild(sc);
  }

  if (document.readyState === 'complete') boot();
  else addEventListener('load', boot);
})();
