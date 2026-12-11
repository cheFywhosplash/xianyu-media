/* 公共交互：滚动显现、进度条、数字滚动、图表主题 */
(function () {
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
    deep: '#d98600',
    red: '#c0392b',
    ink: '#17171a',
    muted: '#7b7469',
    line: '#e7e2d7',
    grid: '#efeadf',
    font: '"Microsoft YaHei","PingFang SC",sans-serif'
  };
  window.baseOpt = function () {
    return {
      textStyle: { fontFamily: C.font, color: C.ink },
      tooltip: {
        backgroundColor: 'rgba(23,23,26,.92)', borderWidth: 0,
        textStyle: { color: '#fff', fontSize: 13, fontFamily: C.font },
        padding: [10, 14], extraCssText: 'border-radius:2px;'
      },
      animationDuration: 900,
      animationEasing: 'cubicOut'
    };
  };
  window.onResize = function (list) {
    addEventListener('resize', () => list.forEach((c) => c && c.resize()));
  };
})();
