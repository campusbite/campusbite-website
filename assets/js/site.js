/* CampusBite website behaviour. No dependencies.
   Everything here is progressive: without JS the page reads top to bottom with
   every section in its finished state. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };

  /* Tween a number in an element. */
  function tween(el, to, ms, suffix) {
    if (!el) return;
    var from = parseFloat(String(el.getAttribute('data-v') || el.textContent).replace(/[^0-9.\-]/g, '')) || 0;
    el.setAttribute('data-v', to);
    suffix = suffix || '';
    if (reduce || ms === 0) { el.textContent = fmt(to) + suffix; return; }
    var t0 = performance.now();
    (function step(now) {
      var t = clamp((now - t0) / ms, 0, 1);
      el.textContent = fmt(from + (to - from) * easeOut(t)) + suffix;
      if (t < 1) requestAnimationFrame(step);
    })(t0);
  }

  /* Run fn while el is on screen; stop() when it leaves. */
  function whileVisible(el, start, stop, margin) {
    if (!el) return;
    if (!('IntersectionObserver' in window)) { start(); return; }
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) start(); else if (stop) stop(); });
    }, { rootMargin: margin || '0px' }).observe(el);
  }

  /* ---------- nav ---------- */
  var nav = $('#nav');
  function onScrollNav() { nav.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScrollNav, { passive: true });
  onScrollNav();

  var toggle = $('#navToggle'), links = $('#navLinks');
  function closeMenu() { links.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open menu'); }
  toggle.addEventListener('click', function () {
    var open = !links.classList.contains('open');
    links.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  links.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
  document.addEventListener('click', function (e) { if (links.classList.contains('open') && !links.contains(e.target) && !toggle.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  window.addEventListener('resize', function () { if (window.innerWidth > 880) closeMenu(); });

  /* ---------- reveal on scroll ---------- */
  var revealEls = $$('[data-reveal]');
  revealEls.forEach(function (el) {
    var sibs = $$('[data-reveal]', el.parentNode).filter(function (s) { return s.parentNode === el.parentNode; });
    el.style.setProperty('--i', sibs.indexOf(el) % 2);
  });
  if ('IntersectionObserver' in window && !reduce) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } });
    }, { threshold: .12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(function (el) { ro.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- count-up ---------- */
  $$('[data-count]').forEach(function (el) {
    var to = +el.getAttribute('data-count');
    if (reduce) return;
    el.textContent = '0';
    el.setAttribute('data-v', 0);
    var done = false;
    whileVisible(el, function () { if (!done) { done = true; tween(el, to, 1400); } });
  });

  /* ---------- hero: a day coming together ----------
     A screen recording of the app's Home screen (assets/img/hero/eating.mp4):
     breakfast, lunch and dinner are swiped "Ate it" and the ring fills until
     the day's 2,616 is met. It plays only while on screen. The status bar is
     drawn over it, so it goes dark while the screen is green, as iOS did; the
     protein card beside the phone counts along with the meals. */
  (function hero() {
    var root = $('#heroPhone'); if (!root) return;
    var video = $('#heroVideo', root), bar = $('#heroStatus', root);
    var fP = $('#fP'), fPb = $('#fPb');
    var TARGET = 164;                                   // the day's protein in the recording
    var CUES = [[2.35, 41], [5.65, 100], [8.85, 164]];  // [seconds, protein eaten so far]
    var DARK = [9.05, 11.3];                            // green screen, before the loop's crossfade
    var shown = 0;
    function sync() {
      var t = video.currentTime, n = 0;
      while (n < CUES.length && t >= CUES[n][0]) n++;
      if (n !== shown) {
        shown = n;
        var g = n ? CUES[n - 1][1] : 0;
        tween(fP, g, 900);
        fPb.style.width = (g / TARGET * 100) + '%';
      }
      bar.classList.toggle('dark', t >= DARK[0] && t < DARK[1]);
    }
    if (reduce) return; // the poster stays: the day before the first meal

    video.addEventListener('timeupdate', sync);
    function start() { var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); } // refused (Low Power Mode): the poster stays
    function stop() { video.pause(); }
    whileVisible(root, start, stop);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (root.getBoundingClientRect().bottom > 0) start(); });
  })();

  /* ---------- marquee: duplicate each track for a seamless loop ---------- */
  $$('.marquee .track').forEach(function (t) {
    var kids = Array.prototype.slice.call(t.children);
    kids.forEach(function (k) { var c = k.cloneNode(true); c.setAttribute('aria-hidden', 'true'); t.appendChild(c); });
  });

  /* ---------- statement: words light up as you read down ---------- */
  (function statement() {
    var p = $('#say'); if (!p || reduce) return;
    var words = [];
    (function split(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.appendChild(s); words.push(s);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) split(n);
      });
    })(p);
    var raf = 0, active = false;
    function update() {
      raf = 0;
      var r = p.getBoundingClientRect(), vh = window.innerHeight;
      var t = clamp((vh * .82 - r.top) / (r.height + vh * .32), 0, 1);
      var n = words.length;
      for (var k = 0; k < n; k++) words[k].style.setProperty('--o', (.14 + .86 * clamp(t * (n + 4) - k, 0, 4) / 4).toFixed(3));
    }
    function onScroll() { if (active && !raf) raf = requestAnimationFrame(update); }
    window.addEventListener('scroll', onScroll, { passive: true });
    whileVisible(p, function () { active = true; update(); }, function () { active = false; update(); }, '200px 0px');
  })();

  /* ---------- how it works: the phone follows the step being read ---------- */
  (function how() {
    var steps = $$('.step'), screens = $$('.scr'), fill = $('#railFill');
    if (!steps.length) return;
    var cur = -1, raf = 0, bar = $('#howStatus');

    function setActive(n) {
      if (n === cur) return;
      cur = n;
      steps.forEach(function (s, k) { s.classList.toggle('active', k === n); });
      screens.forEach(function (s, k) { s.classList.toggle('on', k === n); });
      if (fill) fill.style.height = ((n + 1) / steps.length * 100) + '%';
      bar.classList.toggle('dark', screens[n].getAttribute('data-sb') === 'dark');
    }
    function measure() {
      raf = 0;
      var vh = window.innerHeight;
      var line = window.innerWidth <= 900 ? vh * .78 : vh * .52;
      var best = 0;
      steps.forEach(function (s, k) { if (s.getBoundingClientRect().top < line) best = k; });
      setActive(best);
    }
    window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(measure); }, { passive: true });
    window.addEventListener('resize', measure);
    measure();
  })();

  /* ---------- features: diet filter ---------- */
  (function diet() {
    var chips = $$('.dchip'), items = $$('#dlist li'), count = $('#dcount');
    if (!chips.length) return;
    var on = {};
    var list = $('#dlist');
    function render() {
      var fit = 0;
      list.classList.toggle('filtering', Object.keys(on).some(function (f) { return on[f]; }));
      items.forEach(function (li) {
        var bad = (li.getAttribute('data-bad') || '').split(' ');
        var hit = null;
        Object.keys(on).forEach(function (f) { if (on[f] && !hit && bad.indexOf(f) > -1) hit = f; });
        li.classList.toggle('out', !!hit);
        li.querySelector('.why').textContent = hit ? li.getAttribute('data-why-' + hit) : '';
        if (!hit) fit++;
      });
      count.innerHTML = '<b>' + fit + '</b> of ' + items.length + ' dishes fit' + (fit < items.length ? ', the rest are left out of your plans' : '');
    }
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        var f = c.getAttribute('data-f');
        on[f] = !on[f];
        c.setAttribute('aria-pressed', String(!!on[f]));
        render();
      });
    });
    render();
  })();

  /* ---------- features: reshuffle stack ---------- */
  (function shuffle() {
    var stack = $('#stack'), btn = $('#shuffleBtn'); if (!stack) return;
    var order = $$('.scard', stack), busy = false, auto = 0, all = order.slice(), num = $('#stackN');
    function layout() { order.forEach(function (c, k) { c.style.setProperty('--n', k); c.classList.toggle('back', k > 0); }); }
    function go() {
      if (busy) return; busy = true;
      var top = order.shift();
      top.classList.add('leave');
      layout();
      if (num) num.textContent = all.indexOf(order[0]) + 1;
      btn.classList.add('spin');
      setTimeout(function () {
        top.style.transition = 'none';
        top.classList.remove('leave');
        order.push(top);
        layout();
        void top.offsetWidth;
        top.style.transition = '';
        btn.classList.remove('spin');
        busy = false;
      }, 520);
    }
    layout();
    btn.addEventListener('click', function () { go(); restart(); });
    function restart() { clearInterval(auto); if (!reduce) auto = setInterval(go, 3400); }
    whileVisible(stack, restart, function () { clearInterval(auto); });
  })();

  /* ---------- features: photo estimate loop ---------- */
  (function snap() {
    var el = $('#snap'); if (!el) return;
    if (reduce) { el.classList.add('run'); return; }
    var t = 0;
    function cycle() {
      el.classList.add('reset'); el.classList.remove('run');
      void el.offsetWidth;
      el.classList.remove('reset');
      el.classList.add('run');
      t = setTimeout(cycle, 7600);
    }
    whileVisible(el, function () { clearTimeout(t); cycle(); }, function () { clearTimeout(t); });
  })();

  /* ---------- features: the Log calendar (November 2026) ---------- */
  (function calendar() {
    var grid = $('#calGrid'); if (!grid) return;
    var html = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(function (d) { return '<span class="dow">' + d + '</span>'; }).join('');
    var lead = 6; // Nov 1 2026 is a Sunday; the week starts on Monday, as the app's day strip does.
    for (var b = 0; b < lead; b++) html += '<span></span>';
    var none = [2, 9], logged = [4, 7, 13, 15, 21, 26], today = 28;
    for (var d = 1; d <= 30; d++) {
      var cls = 'd';
      if (d === today) cls += ' today';
      else if (d > today) cls += ' future';
      else if (none.indexOf(d) > -1) cls += '';
      else if (logged.indexOf(d) > -1) cls += ' logged';
      else cls += ' hit';
      html += '<span class="' + cls + '" style="--k:' + d + '">' + d + '</span>';
    }
    grid.innerHTML = html;
  })();

  /* ---------- goals: Cut / Maintain / Bulk ----------
     Numbers come from the API's own formulas (app/pipeline/macros.py) for a
     20-year-old man, 5'10", 170 lb, moderately active. */
  (function goals() {
    var seg = $('#seg'); if (!seg) return;
    var D = {
      cut: { cal: 2216, p: 170, c: 173, f: 94 },
      maintain: { cal: 2770, p: 136, c: 306, f: 111 },
      bulk: { cal: 3186, p: 153, c: 386, f: 114 }
    };
    var btns = $$('button', seg);
    function show(key, instant) {
      var g = D[key], ms = instant ? 0 : 700;
      var b = Math.round(g.cal * .25), l = Math.round(g.cal * .35);
      tween($('#gCal'), g.cal, ms);
      tween($('#gP'), g.p, ms); tween($('#gC'), g.c, ms); tween($('#gF'), g.f, ms);
      tween($('#gB'), b, ms); tween($('#gL'), l, ms); tween($('#gD'), g.cal - b - l, ms);
      $('#gPb').style.width = (g.p / 200 * 100) + '%';
      $('#gCb').style.width = (g.c / 420 * 100) + '%';
      $('#gFb').style.width = (g.f / 130 * 100) + '%';
    }
    btns.forEach(function (bt, k) {
      bt.addEventListener('click', function () {
        btns.forEach(function (o) { o.setAttribute('aria-pressed', String(o === bt)); });
        seg.style.setProperty('--i', k);
        show(bt.getAttribute('data-g'));
      });
    });
    seg.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var k = btns.findIndex(function (b) { return b.getAttribute('aria-pressed') === 'true'; });
      k = (k + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length;
      btns[k].click(); btns[k].focus();
    });
    show('cut', true);
  })();

  /* ---------- campus finder ---------- */
  (function finder() {
    var input = $('#campusQ'), out = $('#campusResults'), clear = $('#campusClear'), help = $('#finderHelp');
    if (!input) return;
    var empty = out.innerHTML;
    var SMALL = { of: 1, the: 1, and: 1, at: 1, '&': 1, de: 1, a: 1 };
    function norm(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim(); }
    function esc(s) { return s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    var list = (window.CB_CAMPUSES || []).map(function (r) {
      var n = norm(r[0]), w = n.split(' ');
      var sig = w.filter(function (x) { return !SMALL[x]; });
      return { name: r[0], country: r[1], n: n, words: w, initials: sig.map(function (x) { return x[0]; }).join(''), ini: (sig[0] || 'x')[0].toUpperCase() + ((sig[1] || '')[0] || '').toUpperCase() };
    });

    function score(c, q, toks) {
      if (c.n.indexOf(q) === 0) return 4;
      if (toks.every(function (t) { return c.words.some(function (w) { return w.indexOf(t) === 0; }); })) return 3;
      if (q.length >= 3 && q.indexOf(' ') < 0 && c.initials.indexOf(q) === 0) return 2;
      if (c.n.indexOf(q) > -1) return 1;
      return 0;
    }
    function highlight(name, q) {
      var toks = q.split(' ').filter(Boolean);
      var safe = esc(name);
      toks.sort(function (a, b) { return b.length - a.length; });
      toks.forEach(function (t) {
        safe = safe.replace(new RegExp('(^|[\\s(\\-/])(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'i'), '$1<mark>$2</mark>');
      });
      return safe;
    }
    function render() {
      var raw = input.value, q = norm(raw);
      clear.hidden = !raw;
      help.hidden = q.length >= 2;
      if (q.length < 2) { out.innerHTML = empty; bindTry(); return; }
      var toks = q.split(' ');
      var hits = list.map(function (c) { return { c: c, s: score(c, q, toks) }; })
        .filter(function (x) { return x.s > 0; })
        .sort(function (a, b) { return b.s - a.s || a.c.name.localeCompare(b.c.name); });
      if (!hits.length) {
        var subject = encodeURIComponent('Please add ' + raw.trim() + ' to CampusBite');
        out.innerHTML = '<div class="nomatch"><b>We’re not at “' + esc(raw.trim()) + '” yet.</b><p>New campuses are being added across the US and Canada. Tell us yours and it moves up the list.</p><a class="btn btn-forest" href="mailto:hello@getcampusbite.com?subject=' + subject + '" data-copy-email title="Copy hello@getcampusbite.com"><svg aria-hidden="true"><use href="#i-mail"/></svg><span>Ask us to add it</span></a></div>';
        return;
      }
      var shown = hits.slice(0, 6);
      var head = hits.length === 1 ? 'Good news: it’s on CampusBite.' : hits.length + ' campuses match' + (hits.length > 6 ? ', showing the closest 6' : '');
      out.innerHTML = '<p class="res-count">' + head + '</p><ul class="res">' + shown.map(function (x, k) {
        return '<li style="--k:' + k + '"><span class="ini" aria-hidden="true">' + esc(x.c.ini) + '</span><span><b>' + highlight(x.c.name, q) + '</b><small>' + (x.c.country === 'CA' ? 'Canada' : 'United States') + '</small></span><span class="ready-chip"><svg aria-hidden="true"><use href="#i-check"/></svg>Menus ready</span></li>';
      }).join('') + '</ul>';
    }
    function bindTry() {
      $$('[data-q]', out).forEach(function (b) {
        b.addEventListener('click', function () { input.value = b.getAttribute('data-q'); render(); input.focus(); });
      });
    }
    input.addEventListener('input', render);
    clear.addEventListener('click', function () { input.value = ''; render(); input.focus(); });
    bindTry();
  })();

  /* ---------- faq ---------- */
  $$('#faqList .qa').forEach(function (qa) {
    var b = $('button', qa);
    b.addEventListener('click', function () {
      var open = !qa.classList.contains('open');
      qa.classList.toggle('open', open);
      b.setAttribute('aria-expanded', String(open));
    });
  });

  /* ---------- copy email ----------
     A [data-copy-email] link copies the address in its mailto instead of opening a
     mail app, which many students don't have set up. Without JS, or if copying is
     refused, the mailto opens as usual. Delegated, because the finder's
     "Ask us to add it" is rendered on the fly. */
  (function copyEmail() {
    var status = $('#copyStatus');
    function copy(text) {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).catch(function () { return legacy(text); });
      }
      return legacy(text);
    }
    function legacy(text) {
      return new Promise(function (ok, fail) {
        var had = document.activeElement, ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
        document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
        var done = false;
        try { done = document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        if (had && had.focus) had.focus();
        if (done) ok(); else fail();
      });
    }
    function copied(a, addr) {
      var label = $('span', a), use = $('use', a);
      if (!a.hasAttribute('data-label')) {
        a.setAttribute('data-label', label.textContent);
        a.setAttribute('data-icon', use.getAttribute('href'));
        a.style.minWidth = a.offsetWidth + 'px';
      }
      clearTimeout(a._copyT);
      label.textContent = 'Email copied';
      use.setAttribute('href', '#i-check');
      a.classList.add('copied');
      if (status) {
        status.textContent = '';
        setTimeout(function () { status.textContent = addr + ' copied to clipboard'; }, 30);
      }
      a._copyT = setTimeout(function () {
        label.textContent = a.getAttribute('data-label');
        use.setAttribute('href', a.getAttribute('data-icon'));
        a.removeAttribute('data-label'); a.removeAttribute('data-icon');
        a.classList.remove('copied'); a.style.minWidth = '';
      }, 2400);
    }
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('[data-copy-email]') : null;
      if (!a) return;
      var addr = decodeURIComponent(a.getAttribute('href').replace(/^mailto:/, '').split('?')[0]);
      e.preventDefault();
      copy(addr).then(function () { copied(a, addr); }, function () { location.href = a.href; });
    });
  })();

  /* ---------- legal pages: the contents follow the reader ----------
     Beside the text on a wide screen (always open); folded above it on a
     phone, closing again once a section is picked. */
  (function legal() {
    var toc = $('.legal-toc details'); if (!toc) return;
    var narrow = window.matchMedia('(max-width: 900px)');
    function fit() { toc.open = !narrow.matches; }
    fit();
    if (narrow.addEventListener) narrow.addEventListener('change', fit);
    toc.addEventListener('click', function (e) { if (narrow.matches && e.target.closest('a')) toc.open = false; });

    if (!('IntersectionObserver' in window)) return;
    var byId = {}, current = null;
    $$('a', toc).forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    function mark(id) {
      if (current) current.classList.remove('on');
      current = byId[id] || null;
      if (current) current.classList.add('on');
    }
    var so = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) mark(e.target.id); });
    }, { rootMargin: '-20% 0px -70% 0px' });
    $$('.legal-doc section').forEach(function (s) { so.observe(s); });
  })();

  var y = $('#year'); if (y) y.textContent = new Date().getFullYear();
})();
