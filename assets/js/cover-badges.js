/* 封面：账号头像勋章重力下落 + 相互碰撞，最终堆满整个背景 */
(function () {
  var cover = document.querySelector('.cover');
  var field = document.getElementById('badgeField');
  if (!cover || !field || !window.BADGES || !window.BADGES.length) return;

  var REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var G = 1500;        // 重力加速度 px/s²（比原来柔和）
  var AIR = 0.12;      // 水平阻尼
  var PAIR_E = 0.22;   // 勋章互撞的弹性
  var FLOOR_E = 0.33;  // 触地弹性
  var WALL_E = 0.40;   // 侧壁弹性
  var FRIC = 0.34;     // 切向摩擦
  var SLOP = 0.35;     // 允许的微量重叠
  var MAX_BOUNCE = 2;  // 触地最多弹两下
  var SLEEP_V = 16;    // 静止判定速度
  var SLEEP_T = 0.30;  // 静止判定时长
  var SLEEP_OV = 1.2;  // 还有明显重叠时不许睡，避免把嵌在一起的状态冻住
  var SLEEP_LONG = 1.0;// 长期低速也不再等重叠消失（堆太满时互相压着是常态）

  var bodies = [], raf = null, lastT = 0, acc = 0, wd = null;
  var W = 0, H = 0, size = 100, floorY = 0;
  var frames = 0, usingTimer = false, animT = 0, TREL = 0, running = false;
  var LEAD = 260;      // 开场短暂留白，之后才开始往下掉
  var SPAN = 2600;     // 全部勋章落完的释放窗口
  var FREEZE_T = 6.4;  // 到点强制收尾，避免残余微动

  function rand(a, b) { return a + Math.random() * (b - a); }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = (Math.random() * (i + 1)) | 0;
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function layout() {
    W = cover.clientWidth;
    H = cover.clientHeight;
    // 勋章明显放大；手机上按宽度再放大一些，保证堆叠后能铺满
    size = Math.round(Math.max(54, Math.min(150, Math.min(W, H) * 0.15)));
    if (W < 640) size = Math.max(size, Math.round(W * 0.162));
    floorY = H - Math.max(4, H * 0.006);
    field.style.setProperty('--bd', size + 'px');
  }

  // 按面积估算需要多少枚才能把整块背景铺满
  function quota() {
    var r = size / 2;
    var n = Math.ceil((W * H * 1.18) / (Math.PI * r * r));
    return Math.max(24, Math.min(260, n));
  }

  function place(b) {
    var half = size / 2;
    var sq = b.squash || 0;
    var sy = 1 - 0.12 * sq;
    var sx = 1 + 0.07 * sq;
    b.el.style.transform =
      'translate3d(' + (b.x - half).toFixed(1) + 'px,' + (b.y - half).toFixed(1) + 'px,0)' +
      ' rotate(' + b.rot.toFixed(1) + 'deg) scale(' + (b.s * sx).toFixed(3) + ',' + (b.s * sy).toFixed(3) + ')';
  }

  function build() {
    stop();
    if (wd) { clearTimeout(wd); wd = null; }
    field.innerHTML = '';
    bodies = [];
    frames = 0;
    acc = 0;
    lastT = 0;
    layout();
    animT = 0;

    var total = REDUCE ? Math.min(quota(), (Math.ceil(W / (size * 0.96)) + 1) * (Math.ceil(H / (size * 0.92)) + 1))
                       : quota();
    var pool = [];

    // 释放顺序打乱，避免从左到右整排同时出现，落成一道“帘子”
    var rank = [];
    for (var q = 0; q < total; q++) rank.push(q);
    shuffle(rank);

    for (var i = 0; i < total; i++) {
      if (!pool.length) pool = shuffle(window.BADGES.slice());
      var item = pool.pop();

      var el = document.createElement('span');
      el.className = 'badge';
      var img = document.createElement('img');
      img.src = item.s;
      img.alt = item.n;
      img.loading = 'eager';
      img.draggable = false;
      el.appendChild(img);
      el.style.opacity = (rand(0.60, 0.84) * (innerWidth < 820 ? 0.55 : 1)).toFixed(2);
      field.appendChild(el);

      var s = rand(0.94, 1.06);
      var pad = size * 0.62;
      // 黄金比序列撒点：看起来随机，但横向覆盖均匀，堆起来不会偏向一侧
      var x = pad + ((i * 0.6180339887) % 1) * Math.max(1, W - pad * 2) + rand(-size * 0.24, size * 0.24);
      x = Math.max(pad, Math.min(W - pad, x));

      // 起点全在画面之上，并在垂直方向错开成几层，落下来才像“从天上掉”
      var lane = rank[i] % 5;
      var startY = -size * (1.12 + lane * 0.95) - rand(0, size * 0.4);

      var b = {
        el: el,
        s: s,
        r: (size * s) / 2 * 0.94,
        x: x,
        y: startY,
        vx: rand(-14, 14),
        vy: rand(20, 70),
        rot: rand(-28, 28),
        vr: rand(-48, 48),
        squash: 0,
        bounces: 0,
        still: 0,
        ov: 0,
        sleep: false,
        // 全部释放均匀铺满 SPAN 毫秒，并且错开排队，前 0.5 秒画面保持干净
        startAt: (LEAD + (rank[i] / Math.max(1, total - 1)) * SPAN + rand(0, 240)) / 1000
      };
      bodies.push(b);
    }

    if (REDUCE) {
      packStill();
      return;
    }

    for (var j = 0; j < bodies.length; j++) place(bodies[j]);
    drive();
    // 兜底：后台标签页 / 无头渲染不派发 rAF 时，改用定时器驱动
    wd = setTimeout(function () {
      if (frames === 0) {
        stop();
        usingTimer = true;
        drive();
      }
    }, 900);
  }

  // 减少动态效果时：直接铺成一张错位网格
  function packStill() {
    var step = size * 0.94;
    var cols = Math.ceil(W / step) + 1;
    var idx = 0;
    for (var row = 0; row < Math.ceil(H / (step * 0.9)) + 2 && idx < bodies.length; row++) {
      for (var c = 0; c < cols && idx < bodies.length; c++) {
        var b = bodies[idx++];
        b.x = c * step + (row % 2 ? step * 0.5 : 0) + rand(-4, 4);
        b.y = H - size * 0.45 - row * step * 0.9;
        b.rot = rand(-16, 16);
        b.sleep = true;
        place(b);
      }
    }
    raf = null;
  }

  function stop() {
    if (raf) {
      if (usingTimer) clearTimeout(raf);
      else cancelAnimationFrame(raf);
    }
    raf = null;
    running = false;
  }

  function drive() {
    if (running) return;            // 只允许一条驱动链，避免 rAF 与定时器叠加把动画加速
    running = true;
    if (usingTimer) {
      raf = setTimeout(function () { running = false; step(performance.now()); }, 16);
    } else {
      raf = requestAnimationFrame(function (ts) { running = false; step(ts); });
    }
  }

  function integrate(b, h) {
    b.vy += G * h;
    b.vx -= b.vx * AIR * h;
    b.x += b.vx * h;
    b.y += b.vy * h;
    b.rot += b.vr * h;

    // 慢速时加大滚动阻尼：圆勋章在堆里会一直滚，不压住就永远静不下来
    if (Math.abs(b.vx) < 55) { b.vx *= 0.90; b.vr *= 0.93; }

    if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx) * WALL_E; }
    else if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * WALL_E; }

    if (b.y + b.r > floorY) {
      b.y = floorY - b.r;
      if (b.vy > 30) {
        if (b.bounces < MAX_BOUNCE) {
          b.vy = -b.vy * FLOOR_E;
          b.bounces++;
          b.squash = 1;
        } else {
          b.vy = 0;
          b.squash = Math.max(b.squash, 0.7);
        }
      } else if (b.vy > 0) {
        b.vy = 0;
      }
      b.vx *= 0.84;
      b.vr *= 0.7;
    }

    if (b.squash > 0) b.squash = Math.max(0, b.squash - h * 7);
  }

  function collide() {
    for (var i = 0; i < bodies.length; i++) {
      var a = bodies[i];
      if (TREL < a.startAt) continue;   // 还没开始下落的，不参与碰撞（否则会变成空中的“平台”）
      for (var j = i + 1; j < bodies.length; j++) {
        var b = bodies[j];
        if (TREL < b.startAt) continue;
        if (a.sleep && b.sleep) continue;
        var dx = b.x - a.x, dy = b.y - a.y;
        var minD = a.r + b.r;
        if (dx > minD || dx < -minD || dy > minD || dy < -minD) continue;
        var d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD) continue;

        var d = Math.sqrt(d2);
        var nx, ny;
        if (d < 0.01) { d = 0.01; nx = 0; ny = -1; }
        else { nx = dx / d; ny = dy / d; }

        var overlap = minD - d;
        if (overlap > a.ov) a.ov = overlap;
        if (overlap > b.ov) b.ov = overlap;
        var aw = a.sleep ? 0 : 1, bw = b.sleep ? 0 : 1;

        // 沉睡的勋章被撞到时醒来
        if (aw + bw === 1) {
          var mover = a.sleep ? b : a;
          if (overlap > 1.4 || Math.abs(mover.vx) + Math.abs(mover.vy) > 28) {
            a.sleep = false; b.sleep = false;
            a.still = 0; b.still = 0;
            aw = 1; bw = 1;
          }
        }
        if (aw + bw === 0) continue;

        var tw = aw + bw;
        var corr = Math.max(0, overlap - SLOP) * 0.75;
        if (corr > 0) {
          a.x -= nx * corr * (aw / tw);
          a.y -= ny * corr * (aw / tw);
          b.x += nx * corr * (bw / tw);
          b.y += ny * corr * (bw / tw);
        }

        var rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rvn < 0) {
          var jn = -(1 + PAIR_E) * rvn / tw;
          a.vx -= jn * nx * aw; a.vy -= jn * ny * aw;
          b.vx += jn * nx * bw; b.vy += jn * ny * bw;

          var tx = -ny, ty = nx;
          var rvt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
          var jt = -rvt * FRIC / tw;
          a.vx -= jt * tx * aw; a.vy -= jt * ty * aw;
          b.vx += jt * tx * bw; b.vy += jt * ty * bw;

          if (rvn < -320) {
            a.squash = Math.max(a.squash, 0.55);
            b.squash = Math.max(b.squash, 0.55);
          }
        }
      }
    }
  }

  function physics(t, h) {
    var i, b;
    TREL = t;
    for (i = 0; i < bodies.length; i++) {
      b = bodies[i];
      b.ov = 0;
      if (b.sleep || TREL < b.startAt) continue;
      integrate(b, h);
    }
    // 多迭代几轮，密集堆叠时才不会被上面的重量压出重叠
    for (var k = 0; k < 6; k++) collide();

    for (i = 0; i < bodies.length; i++) {
      b = bodies[i];
      if (b.sleep || TREL < b.startAt) continue;
      var sp = Math.abs(b.vx) + Math.abs(b.vy);
      b.still = sp < SLEEP_V ? b.still + h : 0;
      var need = b.ov < SLEEP_OV ? SLEEP_T : SLEEP_LONG;
      if (b.still > need) {
        b.sleep = true;
        b.vx = 0; b.vy = 0; b.vr = 0;
        b.squash = 0;
        place(b);
      }
    }
  }

  function step(t) {
    frames++;
    if (!lastT) lastT = t;
    var dt = Math.min((t - lastT) / 1000, 0.05);
    lastT = t;
    animT += dt;

    acc += dt;
    var h = 1 / 120, guard = 0;
    while (acc >= h && guard < 6) {
      physics(animT, h);
      acc -= h;
      guard++;
    }
    if (guard >= 6) acc = 0;

    // 到点强制收尾：堆得太满时个别勋章会一直微动，统一锁死，省电也避免画面发颤
    if (animT > FREEZE_T) {
      for (var k = 0; k < bodies.length; k++) {
        var fb = bodies[k];
        fb.sleep = true; fb.vx = 0; fb.vy = 0; fb.vr = 0; fb.squash = 0;
        place(fb);
      }
      raf = null;
      return;
    }

    var alive = false;
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (b.sleep) continue;
      alive = true;
      place(b);
    }

    if (alive) drive();
    else raf = null;
  }


  build();

  var rt = null;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (Math.abs(cover.clientWidth - W) < 60) return;
      stop();
      build();
    }, 220);
  });
})();
