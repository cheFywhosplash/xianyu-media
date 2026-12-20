/* 图 10 本地信息服务指数 · 互动组件
   左：38 个账号按指数分三层（头像小球，滚入时从左侧虚化闪入）
   右：点击小球 → 头像 + 名称虚化闪出 / 三项得分 / 指数圆环（满圈 100，不足 100 留白）/ 真实推文例子 */
(function () {
  'use strict';

  var DIMS = [
    { n: '本地指向率', color: '#9e4c0c', vc: '#9e4c0c', weight: 40, tip: '标题含本县地名、乡镇，或“我县/我市/全镇”等本地指代；直接按比例计入，封顶 100 分' },
    { n: '服务类内容占比', color: '#e0911f', vc: '#b56a0c', weight: 35, tip: '民生服务（招聘、停水停电、医保社保、办事）与预警应急（天气、灾害）；按 25% 记满分 100 分' },
    { n: '原创声明率', color: '#edbd58', vc: '#9c7618', weight: 25, tip: '带微信原创标识的推文比例；按 40% 记满分 100 分' }
  ];
  var TIERS = [
    { key: 'top', label: '优秀', range: '≥ 60 分' },
    { key: 'mid', label: '普通', range: '40–60 分' },
    { key: 'low', label: '不足', range: '< 40 分' }
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
    });
  }
  function tierOf(v) { return v >= 60 ? TIERS[0] : (v >= 40 ? TIERS[1] : TIERS[2]); }

  // 三项贡献按 0.1 分做“最大余数”取整，保证三个数的和与指数（一位小数）严格相等
  function partsOf(a) {
    var raw = [
      a.localShare * 0.40,
      Math.min(a.svcShare * 4, 100) * 0.35,
      Math.min(a.orig * 2.5, 100) * 0.25
    ];
    var total = Math.round(a.index * 10);
    var fl = raw.map(function (v) { return Math.max(0, Math.floor(v * 10 + 1e-6)); });
    var diff = total - fl.reduce(function (s, v) { return s + v; }, 0);
    var ord = raw.map(function (v, i) { return { i: i, r: v * 10 - fl[i] }; })
      .sort(function (x, y) { return y.r - x.r; });
    for (var k = 0; k < diff; k++) fl[ord[k % 3].i]++;
    return fl.map(function (v) { return v / 10; });
  }

  window.LSVC = function (charts) {
    var root = document.getElementById('lsvc');
    var D = window.DATA, A = (D && D.accounts) || [];
    if (!root || !A.length) return;

    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var box = document.getElementById('lsvcBox');
    var tiersEl = document.getElementById('lsvcTiers');
    var tipEl = document.getElementById('lsvcTip');
    var panel = document.getElementById('lsvcPanel');

    var AV = {};
    (window.BADGES || []).forEach(function (b) { AV[b.n] = '../' + b.s; });
    var EX = window.LSVC_EX || {};
    var IDX = A.slice().sort(function (a, b) { return b.index - a.index; });
    var byName = {}, rank = {};
    IDX.forEach(function (a, i) { byName[a.name] = a; rank[a.name] = i + 1; });

    /* ---------- 左：38 个小球 ---------- */
    var order = 0;
    tiersEl.innerHTML = TIERS.map(function (t) {
      var list = IDX.filter(function (a) { return tierOf(a.index) === t; });
      var bs = list.map(function (a) {
        var i = order++;
        return '<button type="button" class="lsvc-ball" data-name="' + esc(a.name) + '" style="--i:' + i + '" aria-pressed="false" aria-label="' +
          esc(a.name) + '，指数 ' + a.index + ' 分，' + t.label + '">' +
          '<span class="lsvc-ball-in"><img src="' + esc(AV[a.name] || '../assets/avatars/av01.jpg') + '" alt="" loading="lazy" decoding="async" draggable="false"></span></button>';
      }).join('');
      return '<div class="lsvc-tier" data-tier="' + t.key + '">' +
        '<div class="lsvc-tier-h"><b>' + t.label + '</b><span>' + list.length + ' 个</span><em>' + t.range + '</em></div>' +
        '<div class="lsvc-balls">' + bs + '</div></div>';
    }).join('');
    var ballEls = [].slice.call(tiersEl.querySelectorAll('.lsvc-ball'));

    // 每层按可用宽度均衡分行（9 → 5+4，21 → 7+7+7，8 → 8），避免最后一行只剩一个孤球
    function balanceRows() {
      var area0 = tiersEl.querySelector('.lsvc-balls');
      if (!area0 || !ballEls.length) return;
      var gap = parseFloat(getComputedStyle(area0).columnGap) || 6;
      var bs = ballEls[0].offsetWidth || 34;
      [].forEach.call(tiersEl.querySelectorAll('.lsvc-tier'), function (tier) {
        var area = tier.querySelector('.lsvc-balls');
        var n = area.children.length;
        if (!n) return;
        var maxPer = Math.max(1, Math.floor((area.clientWidth + gap) / (bs + gap)));
        var rows = Math.ceil(n / maxPer);
        var cols = Math.ceil(n / rows);
        area.style.gridTemplateColumns = 'repeat(' + cols + ',' + bs + 'px)';
      });
    }
    balanceRows();
    var rzT = 0;
    addEventListener('resize', function () {
      clearTimeout(rzT);
      rzT = setTimeout(balanceRows, 120);
    });

    function tipShow(btn) {
      var a = byName[btn.getAttribute('data-name')];
      if (!a || !tipEl) return;
      tipEl.innerHTML = '<b>' + esc(a.name) + '</b><span>指数 ' + a.index + '</span>';
      var br = btn.getBoundingClientRect(), pr = box.getBoundingClientRect();
      tipEl.style.left = (br.left - pr.left + br.width / 2).toFixed(1) + 'px';
      tipEl.style.top = (br.top - pr.top - 5).toFixed(1) + 'px';
      tipEl.classList.add('on');
    }
    function tipHide() { if (tipEl) tipEl.classList.remove('on'); }

    var fine = window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches;
    if (fine) {
      tiersEl.addEventListener('mouseover', function (e) {
        var b = e.target.closest && e.target.closest('.lsvc-ball');
        if (b) tipShow(b);
      });
      tiersEl.addEventListener('mouseout', function (e) {
        var b = e.target.closest && e.target.closest('.lsvc-ball');
        if (b && !(e.relatedTarget && b.contains(e.relatedTarget))) tipHide();
      });
    }
    tiersEl.addEventListener('focusin', function (e) {
      var b = e.target.closest && e.target.closest('.lsvc-ball');
      if (b) tipShow(b);
    });
    tiersEl.addEventListener('focusout', tipHide);
    tiersEl.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.lsvc-ball');
      if (!b) return;
      tipHide();
      select(b.getAttribute('data-name'));
    });

    /* ---------- 右：账号面板 ---------- */
    var shell = false, headEl, metEl, legEl, exEl, pieC, chart = null;
    var cur = null, live = false;

    function buildShell() {
      panel.innerHTML =
        '<div class="lsvc-head" id="lsvcHead"></div>' +
        '<div class="lsvc-metrics" id="lsvcMetrics"></div>' +
        '<div class="lsvc-mid">' +
          '<div class="lsvc-piewrap"><div id="lsvcPie" class="lsvc-pie"></div><div class="lsvc-pie-c" id="lsvcPieC"></div></div>' +
          '<div class="lsvc-legend" id="lsvcLegend"></div>' +
        '</div>' +
        '<div class="lsvc-ex" id="lsvcEx"></div>';
      headEl = document.getElementById('lsvcHead');
      metEl = document.getElementById('lsvcMetrics');
      legEl = document.getElementById('lsvcLegend');
      exEl = document.getElementById('lsvcEx');
      pieC = document.getElementById('lsvcPieC');
      shell = true;
    }

    function drawPie() {
      if (!cur || !window.echarts) return;
      if (!chart) {
        var dom = document.getElementById('lsvcPie');
        if (!dom) return;
        chart = echarts.init(dom);
        if (charts && charts.push) charts.push(chart);
      }
      var rates = cur.rates, parts = cur.parts;
      var tip = Object.assign(baseOpt().tooltip, {
        trigger: 'item', confine: true,
        formatter: function (p) {
          var i = p.dataIndex, d = DIMS[i];
          if (!d) return '';
          var raw = [rates[0], rates[1] * 4, rates[2] * 2.5][i];
          var sc = Math.min(raw, 100);
          return '<b>' + d.n + '</b><br>' + rates[i].toFixed(1) + '% → 维度得分 ' + sc.toFixed(1) + (raw > 100.05 ? '（封顶）' : '') +
            '<br>权重 ' + d.weight + '% → 贡献 <b>' + parts[i].toFixed(1) + '</b> 分';
        }
      });
      chart.setOption({
        animation: true,
        animationDuration: 900,
        animationDurationUpdate: 720,
        animationEasingUpdate: 'cubicOut',
        tooltip: tip,
        series: [
          { id: 'lsvcTrack', type: 'pie', radius: ['48%', '76%'], center: ['50%', '50%'],
            silent: true, z: 1, animation: false,
            label: { show: false }, labelLine: { show: false }, tooltip: { show: false },
            emphasis: { disabled: true },
            itemStyle: { color: 'rgba(120,94,58,.13)', borderRadius: 10 },
            data: [{ value: 100, name: '满分' }] },
          { id: 'lsvcParts', type: 'pie', radius: ['48%', '76%'], center: ['50%', '50%'],
            z: 2, startAngle: 90, clockwise: true, avoidLabelOverlap: false,
            padAngle: 5, itemStyle: { borderRadius: 10 },
            label: { show: false }, labelLine: { show: false },
            emphasis: { scale: true, scaleSize: 5, label: { show: false } },
            data: DIMS.map(function (d, i) {
              return { name: d.n, value: parts[i], itemStyle: { color: d.color } };
            }) }
        ]
      });
    }

    function select(name) {
      var a = byName[name];
      if (!a) return;
      if (!shell) buildShell();
      var tier = tierOf(a.index);
      var parts = partsOf(a);
      var total = Math.round(a.index * 10) / 10;
      var rest = Math.round((100 - total) * 10) / 10;
      var rates = [a.localShare, a.svcShare, a.orig];
      var ex = EX[name] || {};
      var exs = ex.ex || [];
      var cnt = [
        ex.nl != null ? ex.nl : Math.round(a.localShare * a.n / 100),
        ex.ns != null ? ex.ns : Math.round(a.svcShare * a.n / 100),
        ex.no != null ? ex.no : Math.round(a.orig * a.n / 100)
      ];
      cur = { a: a, parts: parts, rates: rates, total: total, rest: rest };

      ballEls.forEach(function (b) {
        var on = b.getAttribute('data-name') === name;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      panel.setAttribute('data-tier', tier.key);
      panel.setAttribute('aria-label', a.name + '：' + tier.label + '，指数排名第 ' + rank[name] + '，指数 ' + total.toFixed(1) + ' 分');

      headEl.innerHTML =
        '<span class="lsvc-av"><img src="' + esc(AV[name] || '') + '" alt="' + esc(name) + ' 头像" draggable="false"></span>' +
        '<div class="lsvc-hid">' +
          '<div class="lsvc-tier-tag"><i></i>' + tier.label + '</div>' +
          '<h3>' + esc(name) + '</h3>' +
          '<p>' + esc(a.prov) + ' · 样本推文 ' + a.n + ' 篇 · 篇均阅读 ' + fmtFull(a.mean) + '</p>' +
        '</div>' +
        '<div class="lsvc-rank" aria-hidden="true"><span>指数排名</span><div><b>' + rank[name] + '</b><em>/ ' + A.length + '</em></div></div>';

      metEl.innerHTML = DIMS.map(function (d, i) {
        return '<div class="lsvc-m" style="--d:' + i + ';--dc:' + d.color + ';--dv:' + d.vc + '" title="' + esc(d.n + '：' + d.tip) + '">' +
          '<div class="lsvc-m-n">' + d.n + '</div>' +
          '<div class="lsvc-m-v">' + rates[i].toFixed(1) + '<i>%</i></div>' +
          '<div class="lsvc-m-s"><span>' + cnt[i] + ' / ' + a.n + ' 篇</span><span>权重 ' + d.weight + '%</span></div>' +
        '</div>';
      }).join('');

      legEl.innerHTML = '<h4>指数怎么构成 <i>满圈 = 100 分</i></h4>' +
        DIMS.map(function (d, i) {
          return '<div class="lsvc-lg" style="--d:' + i + '"><i style="background:' + d.color + '"></i><span>' + d.n + '</span><em>' + rates[i].toFixed(1) + '%</em><b>' + parts[i].toFixed(1) + ' 分</b></div>';
        }).join('') +
        '<div class="lsvc-lg-total"><span>合计</span><b>' + total.toFixed(1) + ' / 100</b><em>' + (rest > 0.05 ? '还差 ' + rest.toFixed(1) + ' 分' : '已满分') + '</em></div>' +
        '<p class="lsvc-lg-note">服务类占比按 25%、原创声明率按 40% 记满分；整圈 100 分，圆环留白就是没拿到的分数。</p>';

      pieC.innerHTML = '<b>' + total.toFixed(1) + '</b><span>指数 / 100</span>';

      if (exs.length) {
        exEl.innerHTML = '<h4>举几个例子 <i>均取自该账号的真实推文，点击可看原文</i></h4><ul>' + exs.map(function (e, ei) {
          var chips = '<span class="lsvc-chip' + ((e.ty === '民生服务' || e.ty === '预警应急') ? ' svc' : '') + '">' + esc(e.ty) + '</span>' +
            (e.og ? '<span class="lsvc-chip og">原创</span>' : '') + (e.lo ? '<span class="lsvc-chip lo">本地</span>' : '');
          var inner = '<span class="lsvc-ex-body"><span class="lsvc-ex-t">' + esc(e.t) + '</span>' +
            '<span class="lsvc-ex-m">' + chips + '<span>阅读 ' + fmt(e.r) + '</span><span>·</span><span>' + esc(e.d) + '</span></span></span>' +
            (e.u ? '<span class="lsvc-ex-go" aria-hidden="true">↗</span>' : '');
          if (e.u) return '<li style="--d:' + ei + '"><a class="lsvc-ex-row" href="' + esc(e.u) + '" target="_blank" rel="noopener">' + inner + '</a></li>';
          return '<li style="--d:' + ei + '"><div class="lsvc-ex-row">' + inner + '</div></li>';
        }).join('') + '</ul>';
      } else {
        exEl.innerHTML = '<h4>举几个例子</h4><p class="lsvc-lg-note">暂无可展示的推文例子。</p>';
      }

      if (live) drawPie();
    }

    /* ---------- 入场：滚到此处小球全部从左侧虚化闪入，随后右侧面板亮起 ---------- */
    var entered = false, liveTimer = 0;
    function goLive() {
      if (live) return;
      live = true;
      root.classList.add('is-live');
      drawPie();
    }
    function enter() {
      if (entered) return;
      entered = true;
      root.classList.add('is-in');
      if (reduce) { goLive(); return; }
      liveTimer = setTimeout(goLive, 430);
    }

    // 先把右上角填成指数第一的账号，组件高度在进入视口前就固定，避免页面跳动；动画统一由 .is-in / .is-live 触发
    select(IDX[0].name);

    if (reduce) {
      enter();
    } else if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) { io.disconnect(); enter(); }
        });
      }, { threshold: 0.16, rootMargin: '0px 0px -4% 0px' });
      io.observe(root);
    } else {
      enter();
    }
  };
})();
