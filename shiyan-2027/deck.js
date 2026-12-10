(function () {
  var deck = document.getElementById('deck');
  var frames = [].slice.call(deck.querySelectorAll('.frame'));
  var total = frames.length;
  var cur = 0;
  var overviewOn = false;
  var hint = document.getElementById('hint');
  var bar = document.getElementById('bar');
  var curEl = document.getElementById('cur');
  var overview = document.getElementById('overview');
  var ovGrid = document.getElementById('ov-grid');
  var built = false;
  var idleTimer = 0;

  function fit() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    document.documentElement.style.setProperty('--s', s);
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- 底图按需加载 ---------- */
  function loadFrame(i) {
    var f = frames[i];
    if (!f || f.getAttribute('data-loaded') === '1') return;
    var src = f.querySelector('source[data-srcset]');
    var img = f.querySelector('img[data-src]');
    if (src) { src.srcset = src.getAttribute('data-srcset'); src.removeAttribute('data-srcset'); }
    if (img) { img.src = img.getAttribute('data-src'); img.removeAttribute('data-src'); }
    f.setAttribute('data-loaded', '1');
  }

  function warm(i) {
    if (i < 0 || i >= total) return;
    var src = frames[i].querySelector('source[data-srcset]');
    if (!src || src.getAttribute('data-warming')) return;
    src.setAttribute('data-warming', '1');
    var l = document.createElement('link');
    l.rel = 'prefetch';
    l.as = 'image';
    l.href = src.getAttribute('data-srcset');
    document.head.appendChild(l);
  }

  function show(i, push) {
    i = Math.max(0, Math.min(total - 1, i));
    if (i === cur && frames[i].classList.contains('on')) return;
    frames[cur].classList.remove('on');
    cur = i;
    loadFrame(cur);
    frames[cur].classList.add('on');
    setTimeout(function () { warm(cur + 1); warm(cur + 2); if (cur > 0) warm(cur - 1); }, 350);
    curEl.textContent = pad(cur + 1);
    bar.style.width = ((cur + 1) / total * 100) + '%';
    if (push !== false && history.replaceState) {
      history.replaceState(null, '', '#' + (cur + 1));
    }
  }

  function next() { show(cur + 1); }
  function prev() { show(cur - 1); }

  /* ---------- 控件自动隐藏 ---------- */
  function wake() {
    document.body.classList.remove('hide-ui');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      if (!overviewOn) document.body.classList.add('hide-ui');
    }, 2600);
  }

  /* ---------- 总览 ---------- */
  function buildOverview() {
    if (built) return;
    frames.forEach(function (f, i) {
      var item = document.createElement('div');
      item.className = 'ov-item';
      var holder = document.createElement('div');
      holder.className = 'holder';
      var clone = f.querySelector('.slide').cloneNode(true);
      [].forEach.call(clone.querySelectorAll('picture[data-thumb]'), function (p) {
        var srcEl = p.querySelector('source');
        if (srcEl) p.removeChild(srcEl);
        var im = p.querySelector('img');
        if (im) im.src = p.getAttribute('data-thumb');
      });
      holder.appendChild(clone);
      var no = document.createElement('span');
      no.className = 'no';
      no.textContent = pad(i + 1);
      item.appendChild(holder);
      item.appendChild(no);
      item.addEventListener('click', function () {
        toggleOverview(false);
        show(i);
      });
      ovGrid.appendChild(item);
    });
    built = true;
  }

  function scaleThumbs() {
    var first = ovGrid.querySelector('.ov-item');
    if (!first) return;
    var k = (first.getBoundingClientRect().width - 1) / 1920;
    [].forEach.call(ovGrid.querySelectorAll('.ov-item'), function (it) {
      it.querySelector('.slide').style.setProperty('--k', k);
    });
  }

  function toggleOverview(force) {
    overviewOn = typeof force === 'boolean' ? force : !overviewOn;
    if (overviewOn) {
      buildOverview();
      overview.classList.add('on');
      overview.setAttribute('aria-hidden', 'false');
      scaleThumbs();
      requestAnimationFrame(scaleThumbs);
      var active = ovGrid.children[cur];
      if (active) active.scrollIntoView({ block: 'center' });
    } else {
      overview.classList.remove('on');
      overview.setAttribute('aria-hidden', 'true');
    }
    wake();
  }

  var fsBtn = document.getElementById('fs');

  function isFull() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function syncFsBtn() {
    fsBtn.classList.toggle('is-fs', isFull());
    fsBtn.setAttribute('aria-label', isFull() ? '退出全屏' : '全屏观看');
    fsBtn.setAttribute('title', isFull() ? '退出全屏（F）' : '全屏观看（F）');
  }

  function fullscreen() {
    var el = document.documentElement;
    if (!isFull()) {
      var req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        var p = req.call(el);
        if (p && p.catch) p.catch(function () {});
      }
    } else {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
    }
    setTimeout(syncFsBtn, 120);
  }

  document.addEventListener('fullscreenchange', syncFsBtn);
  document.addEventListener('webkitfullscreenchange', syncFsBtn);

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    wake();
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': case 'Enter':
        e.preventDefault(); overviewOn ? toggleOverview(false) : next(); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp':
        e.preventDefault(); prev(); break;
      case 'Home': e.preventDefault(); show(0); break;
      case 'End': e.preventDefault(); show(total - 1); break;
      case 'f': case 'F': fullscreen(); break;
      case 'o': case 'O': toggleOverview(); break;
      case 'Escape': if (overviewOn) toggleOverview(false); break;
    }
  });

  document.getElementById('next').addEventListener('click', function (e) { e.stopPropagation(); next(); });
  document.getElementById('prev').addEventListener('click', function (e) { e.stopPropagation(); prev(); });
  document.getElementById('ov-close').addEventListener('click', function () { toggleOverview(false); });
  fsBtn.addEventListener('click', function (e) { e.stopPropagation(); fullscreen(); });

  var wheelLock = 0;
  window.addEventListener('wheel', function (e) {
    wake();
    if (overviewOn) return;
    var now = Date.now();
    if (now - wheelLock < 620) return;
    var d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(d) < 12) return;
    wheelLock = now;
    d > 0 ? next() : prev();
  }, { passive: true });

  var tx = 0, ty = 0;
  window.addEventListener('touchstart', function (e) {
    tx = e.touches[0].clientX; ty = e.touches[0].clientY;
    wake();
  }, { passive: true });
  window.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - tx;
    var dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) { dx < 0 ? next() : prev(); }
  }, { passive: true });

  window.addEventListener('mousemove', wake, { passive: true });

  window.addEventListener('resize', function () {
    fit();
    if (overviewOn) scaleThumbs();
  });

  // 窄屏点左三分之一回退、右三分之二前进
  document.body.addEventListener('click', function (e) {
    if (overviewOn) return;
    if (window.innerWidth < 760) {
      (e.clientX / window.innerWidth < 0.3) ? prev() : next();
    }
  });

  function boot() {
    fit();
    var h = parseInt((location.hash || '').replace('#', ''), 10);
    cur = isNaN(h) ? 0 : Math.max(0, Math.min(total - 1, h - 1));
    loadFrame(cur);
    frames[cur].classList.add('on');
    setTimeout(function () { warm(cur + 1); warm(cur + 2); }, 350);
    curEl.textContent = pad(cur + 1);
    bar.style.width = ((cur + 1) / total * 100) + '%';
    document.body.classList.add('ready');
    welcome();
  }

  // 首屏提示：3 秒后自动消失，之后控件随鼠标出现
  function welcome() {
    setTimeout(function () { hint.classList.add('gone'); wake(); }, 3600);
  }

  window.addEventListener('hashchange', function () {
    var h = parseInt((location.hash || '').replace('#', ''), 10);
    if (!isNaN(h)) show(h - 1);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(boot);
    setTimeout(function () { if (!document.body.classList.contains('ready')) boot(); }, 1500);
  } else {
    boot();
  }
})();
