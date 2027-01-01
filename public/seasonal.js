(function () {
  'use strict';

  var STORAGE_KEY = 'coveset_seasonal_vibe';

  // Verified Bangladesh / South Asia aligned Islamic dates (YYYY-MM-DD)
  // Fallback uses Intl islamic-umalqura +1 day for future years automatically.
  var ISLAMIC_DATES = {
    2026: { ramadan: '2026-02-19', eidFitr: '2026-03-21', eidAdha: '2026-05-28' },
    2027: { ramadan: '2027-02-09', eidFitr: '2027-03-10', eidAdha: '2027-05-17' },
    2028: { ramadan: '2028-01-29', eidFitr: '2028-02-28', eidAdha: '2028-05-06' }
  };

  var VALID_SEASONS = ['winter', 'halloween', 'ramadan', 'eid', 'christmas', 'newyear', 'boishakh', 'spring'];

  function toUtcMs(y, m, d) {
    return Date.UTC(y, m - 1, d);
  }

  function parseIsoUtcMs(iso) {
    var parts = iso.split('-').map(Number);
    return toUtcMs(parts[0], parts[1], parts[2]);
  }

  var _hijriFmt = null;
  var _islamicCache = {};

  function getHijriParts(utcDate) {
    try {
      if (!_hijriFmt) {
        _hijriFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
          year: 'numeric',
          month: 'numeric',
          day: 'numeric',
          timeZone: 'UTC'
        });
      }
      var out = {};
      _hijriFmt.formatToParts(utcDate).forEach(function (p) {
        if (p.type === 'year' || p.type === 'month' || p.type === 'day') {
          out[p.type] = parseInt(p.value, 10);
        }
      });
      return out;
    } catch (e) {
      return null;
    }
  }

  function findIslamicDatesForYear(year) {
    if (_islamicCache[year]) return _islamicCache[year];
    if (ISLAMIC_DATES[year]) {
      _islamicCache[year] = {
        ramadan: parseIsoUtcMs(ISLAMIC_DATES[year].ramadan),
        eidFitr: parseIsoUtcMs(ISLAMIC_DATES[year].eidFitr),
        eidAdha: parseIsoUtcMs(ISLAMIC_DATES[year].eidAdha)
      };
      return _islamicCache[year];
    }
    var found = { ramadan: null, eidFitr: null, eidAdha: null };
    var start = toUtcMs(year, 1, 1);
    var dayMs = 86400000;
    for (var i = 0; i < 366; i++) {
      var t = start + i * dayMs;
      var h = getHijriParts(new Date(t));
      if (!h) break;
      // +1 day moon-sighting alignment for South Asia
      if (h.month === 9 && h.day === 1 && found.ramadan === null) found.ramadan = t + dayMs;
      if (h.month === 10 && h.day === 1 && found.eidFitr === null) found.eidFitr = t + dayMs;
      if (h.month === 12 && h.day === 10 && found.eidAdha === null) found.eidAdha = t + dayMs;
      if (found.ramadan !== null && found.eidFitr !== null && found.eidAdha !== null) break;
    }
    _islamicCache[year] = found;
    return found;
  }

  function isBetween(ms, startMs, endMs) {
    return ms >= startMs && ms <= endMs;
  }

  function detectActiveSeason(now) {
    var d = now || new Date();
    var y = d.getFullYear();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    var todayMs = toUtcMs(y, m, day);
    var dayMs = 86400000;

    // 1. Eid al-Fitr & Eid al-Adha: 7 days before through 7 days after Eid
    var yearsToCheck = [y - 1, y, y + 1];
    for (var i = 0; i < yearsToCheck.length; i++) {
      var isl = findIslamicDatesForYear(yearsToCheck[i]);
      if (isl.eidFitr && isBetween(todayMs, isl.eidFitr - 7 * dayMs, isl.eidFitr + 7 * dayMs)) return 'eid';
      if (isl.eidAdha && isBetween(todayMs, isl.eidAdha - 7 * dayMs, isl.eidAdha + 7 * dayMs)) return 'eid';
    }

    // 2. Ramadan: 1 day before Ramadan through day before Eid window
    for (var j = 0; j < yearsToCheck.length; j++) {
      var r = findIslamicDatesForYear(yearsToCheck[j]);
      if (r.ramadan && r.eidFitr && isBetween(todayMs, r.ramadan - dayMs, r.eidFitr - 8 * dayMs)) {
        return 'ramadan';
      }
    }

    // 3. Halloween: 2 full months leading up to Oct 31 (Sep 1 - Oct 31)
    if (m === 9 || m === 10) return 'halloween';

    // 4. Pohela Boishakh (Bengali New Year): Apr 12 - Apr 16
    if (m === 4 && day >= 12 && day <= 16) return 'boishakh';

    // 5. Christmas: Dec 20 - Dec 26
    if (m === 12 && day >= 20 && day <= 26) return 'christmas';

    // 6. New Year (with Winter snowfall + gold sparkles): Dec 31 - Jan 2
    if ((m === 12 && day === 31) || (m === 1 && day <= 2)) return 'newyear';

    // 7. Spring Bloom: Mar 18 - Mar 24
    if (m === 3 && day >= 18 && day <= 24) return 'spring';

    // 8. Winter: Nov 1 through next year Feb 1
    if (m === 11 || m === 12 || m === 1 || (m === 2 && day === 1)) return 'winter';

    return null;
  }

  function getSeasonMeta(id) {
    var year = new Date().getFullYear();
    var map = {
      winter: {
        label: 'Winter',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/></svg>'
      },
      newyear: {
        label: 'Happy ' + year,
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7L12 3z"/></svg>'
      },
      christmas: {
        label: 'Christmas',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 3l-5 7h3l-4 7h12l-4-7h3l-5-7zM12 17v4"/></svg>'
      },
      halloween: {
        label: 'Halloween',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 6c-4 0-7 2.8-7 6.5S8 19 12 19s7-2.8 7-6.5S16 6 12 6z"/><path d="M12 6V3.5M9 11l1.5 1.5M15 11l-1.5 1.5M9 15.5c1.5 1 4.5 1 6 0"/></svg>'
      },
      ramadan: {
        label: 'Ramadan',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/></svg>'
      },
      eid: {
        label: 'Eid Mubarak',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.4 6.4 0 0 0 10.5 10.5z"/><path d="M17.5 4.5v3M16 6h3"/></svg>'
      },
      boishakh: {
        label: 'Boishakh',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="3"/><path d="M12 3a3 3 0 0 1 3 3c0 1.7-3 3-3 3s-3-1.3-3-3a3 3 0 0 1 3-3zm0 18a3 3 0 0 1-3-3c0-1.7 3-3 3-3s3 1.3 3 3a3 3 0 0 1-3 3zM3 12a3 3 0 0 1 3-3c1.7 0 3 3 3 3s-1.3 3-3 3a3 3 0 0 1-3-3zm18 0a3 3 0 0 1-3 3c-1.7 0-3-3-3-3s1.3-3 3-3a3 3 0 0 1 3 3z"/></svg>'
      },
      spring: {
        label: 'Spring',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="2.5"/><path d="M12 4.5c2 0 3.2 2.2 2 4.5-1.2-2.3-4.8-2.3-4 0-1.2-2.3 0-4.5 2-4.5zM19.5 12c0 2-2.2 3.2-4.5 2 2.3-1.2 2.3-4.8 0-4 2.3-1.2 4.5 0 4.5 2z"/></svg>'
      }
    };
    return map[id] || null;
  }

  function isEnabledByUser() {
    try {
      return localStorage.getItem(STORAGE_KEY) !== '0';
    } catch (e) {
      return true;
    }
  }

  function resolveSeasonFromEnv() {
    var params = new URLSearchParams(window.location.search || '');
    var forced = (params.get('season') || '').trim().toLowerCase();
    if (forced === 'none' || forced === 'off') return null;
    if (VALID_SEASONS.indexOf(forced) !== -1) return forced;
    if (!isEnabledByUser()) return null;
    return detectActiveSeason(new Date());
  }

  var activeRaf = null;
  var activeSeason = null;
  var resizeHandler = null;
  var visHandler = null;

  function clearSeasonal() {
    if (activeRaf) {
      cancelAnimationFrame(activeRaf);
      activeRaf = null;
    }
    if (resizeHandler) {
      window.removeEventListener('resize', resizeHandler);
      resizeHandler = null;
    }
    if (visHandler) {
      document.removeEventListener('visibilitychange', visHandler);
      visHandler = null;
    }
    ['covesetSeasonCanvas', 'covesetSeasonDecor', 'covesetSeasonLights'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.remove();
    });
    document.querySelectorAll('.s-motif, .coveset-season-pill').forEach(function (el) { el.remove(); });
    delete document.documentElement.dataset.season;
    activeSeason = null;
  }

  function appendBrandPill(seasonId) {
    var meta = getSeasonMeta(seasonId);
    if (!meta) return;
    var targets = document.querySelectorAll('.mf-nav-brand, .mf-header .mf-brand');
    targets.forEach(function (host) {
      if (host.querySelector('.coveset-season-pill')) return;
      var pill = document.createElement('span');
      pill.className = 'coveset-season-pill';
      pill.setAttribute('aria-label', meta.label + ' season');
      pill.innerHTML = meta.icon + '<span>' + meta.label + '</span>';
      host.appendChild(pill);
    });
  }

  function createDecor(seasonId) {
    var decor = document.createElement('div');
    decor.id = 'covesetSeasonDecor';
    decor.setAttribute('aria-hidden', 'true');
    document.body.appendChild(decor);

    if (seasonId === 'christmas') {
      var bar = document.createElement('div');
      bar.id = 'covesetSeasonLights';
      bar.className = 's-lights-bar';
      bar.setAttribute('aria-hidden', 'true');
      var bulbCount = Math.max(10, Math.min(26, Math.floor(window.innerWidth / 64)));
      for (var i = 0; i < bulbCount; i++) {
        var b = document.createElement('span');
        b.className = 's-bulb';
        bar.appendChild(b);
      }
      document.body.appendChild(bar);
    }

    if (seasonId === 'halloween') {
      var web = document.createElement('div');
      web.className = 's-motif s-motif-top-right';
      web.setAttribute('aria-hidden', 'true');
      web.innerHTML =
        '<svg width="110" height="110" viewBox="0 0 110 110" fill="none" stroke="currentColor" stroke-width="1" opacity="0.5">' +
        '<path d="M110 0 L10 0 M110 0 L28 48 M110 0 L58 80 M110 0 L92 104 M110 0 L110 108"/>' +
        '<path d="M84 0 Q82 14 73 22 Q86 30 93 42 Q102 44 110 46"/>' +
        '<path d="M56 0 Q55 24 44 38 Q63 50 78 68 Q94 71 110 74"/>' +
        '<path d="M28 0 Q27 34 14 54"/>' +
        '</svg>';
      document.body.appendChild(web);
    }

    if (seasonId === 'ramadan' || seasonId === 'eid') {
      var lanterns = document.createElement('div');
      lanterns.className = 's-motif s-motif-top-right';
      lanterns.setAttribute('aria-hidden', 'true');
      var secondLantern = seasonId === 'eid'
        ? '<g class="s-lantern-sway-delay">' +
          '<line x1="28" y1="0" x2="28" y2="30" stroke="currentColor" stroke-width="1.1"/>' +
          '<polygon points="21,36 28,30 35,36 33,52 28,58 23,52" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.2"/>' +
          '<circle cx="28" cy="43" r="3.2" fill="currentColor" fill-opacity="0.65"/>' +
          '</g>'
        : '<g class="s-lantern-sway-delay">' +
          '<path d="M35 28 A11 11 0 1 1 22 42 A8.5 8.5 0 0 0 35 28 Z" fill="currentColor" fill-opacity="0.72"/>' +
          '<circle cx="40" cy="24" r="1.6" fill="currentColor"/>' +
          '</g>';
      lanterns.innerHTML =
        '<svg width="96" height="106" viewBox="0 0 96 106" fill="none">' +
        secondLantern +
        '<g class="s-lantern-sway">' +
        '<line x1="68" y1="0" x2="68" y2="42" stroke="currentColor" stroke-width="1.15"/>' +
        '<path d="M62 46 Q68 38 74 46" stroke="currentColor" stroke-width="1.2" fill="none"/>' +
        '<polygon points="58,48 78,48 75,72 68,80 61,72" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.3"/>' +
        '<circle cx="68" cy="60" r="4.2" fill="currentColor" fill-opacity="0.75"/>' +
        '<line x1="68" y1="80" x2="68" y2="90" stroke="currentColor" stroke-width="1"/>' +
        '<circle cx="68" cy="92" r="2" fill="currentColor" fill-opacity="0.6"/>' +
        '</g></svg>';
      document.body.appendChild(lanterns);
    }

    if (seasonId === 'boishakh') {
      var alpona = document.createElement('div');
      alpona.className = 's-motif s-motif-top-right';
      alpona.setAttribute('aria-hidden', 'true');
      alpona.innerHTML =
        '<svg width="108" height="108" viewBox="0 0 108 108" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.55">' +
        '<circle cx="108" cy="0" r="34"/><circle cx="108" cy="0" r="52" stroke-dasharray="4 5"/>' +
        '<circle cx="108" cy="0" r="70" stroke-dasharray="2 7"/>' +
        '<circle cx="64" cy="18" r="2.2" fill="currentColor"/><circle cx="76" cy="40" r="2.2" fill="currentColor"/>' +
        '<circle cx="94" cy="58" r="2.2" fill="currentColor"/></svg>';
      document.body.appendChild(alpona);
    }
  }

  function startCanvas(seasonId) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var canvas = document.createElement('canvas');
    canvas.id = 'covesetSeasonCanvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var w = 0, h = 0, dpr = 1;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    resizeHandler = resize;
    window.addEventListener('resize', resize);

    var isMobile = w <= 768;
    var count = isMobile ? 20 : (seasonId === 'winter' || seasonId === 'newyear' || seasonId === 'christmas' ? 42 : 28);
    var particles = [];
    for (var i = 0; i < count; i++) {
      particles.push(makeParticle(seasonId, w, h, true, i));
    }

    var bats = [];
    if (seasonId === 'halloween') {
      var batCount = isMobile ? 2 : 3;
      for (var b = 0; b < batCount; b++) {
        bats.push({
          x: Math.random() * w,
          y: 70 + Math.random() * (h * 0.45),
          vx: 0.45 + Math.random() * 0.55,
          amp: 12 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
          scale: 0.55 + Math.random() * 0.35
        });
      }
    }

    var bursts = [];
    var paused = document.hidden;
    visHandler = function () {
      paused = document.hidden;
      if (!paused && !activeRaf) tick();
    };
    document.addEventListener('visibilitychange', visHandler);

    var frame = 0;
    function tick() {
      if (paused) { activeRaf = null; return; }
      frame++;
      ctx.clearRect(0, 0, w, h);
      var isDark = document.documentElement.dataset.theme === 'dark';

      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.phase += p.wobble;
        p.x += p.vx + Math.sin(p.phase) * p.sway;
        p.y += p.vy;

        if (p.vy > 0 && p.y > h + 16) {
          particles[i] = makeParticle(seasonId, w, h, false, i);
          continue;
        }
        if (p.vy < 0 && p.y < -16) {
          particles[i] = makeParticle(seasonId, w, h, false, i);
          continue;
        }
        if (p.x < -20) p.x = w + 16;
        if (p.x > w + 20) p.x = -16;

        ctx.save();
        ctx.translate(p.x, p.y);
        if (p.kind === 'snow') {
          ctx.fillStyle = isDark
            ? 'rgba(224, 242, 254, ' + p.alpha + ')'
            : 'rgba(110, 158, 194, ' + (p.alpha * 0.85) + ')';
          if (p.r > 2.9) {
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 1;
            ctx.rotate(p.phase * 0.35);
            for (var k = 0; k < 3; k++) {
              ctx.beginPath();
              ctx.moveTo(-p.r, 0);
              ctx.lineTo(p.r, 0);
              ctx.stroke();
              ctx.rotate(Math.PI / 3);
            }
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, p.r, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (p.kind === 'spark' || p.kind === 'star') {
          var pulse = 0.45 + 0.55 * Math.abs(Math.sin(p.phase * 1.4));
          ctx.fillStyle = p.color.replace('ALPHA', (p.alpha * pulse).toFixed(3));
          var sr = p.r;
          ctx.beginPath();
          ctx.moveTo(0, -sr * 1.6);
          ctx.quadraticCurveTo(0, 0, sr * 1.6, 0);
          ctx.quadraticCurveTo(0, 0, 0, sr * 1.6);
          ctx.quadraticCurveTo(0, 0, -sr * 1.6, 0);
          ctx.quadraticCurveTo(0, 0, 0, -sr * 1.6);
          ctx.fill();
        } else if (p.kind === 'petal') {
          ctx.rotate(p.phase * 0.7);
          ctx.fillStyle = p.color.replace('ALPHA', p.alpha.toFixed(3));
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.4, p.r * 0.8, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = p.color.replace('ALPHA', p.alpha.toFixed(3));
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (seasonId === 'halloween') {
        for (var bi = 0; bi < bats.length; bi++) {
          var bt = bats[bi];
          bt.x += bt.vx;
          bt.phase += 0.09;
          var by = bt.y + Math.sin(bt.phase * 0.4) * bt.amp;
          var flap = Math.sin(bt.phase * 2.1) * 5;
          if (bt.x > w + 40) {
            bt.x = -40;
            bt.y = 70 + Math.random() * (h * 0.45);
          }
          ctx.save();
          ctx.translate(bt.x, by);
          ctx.scale(bt.scale, bt.scale);
          ctx.fillStyle = isDark ? 'rgba(240, 136, 62, 0.34)' : 'rgba(62, 42, 72, 0.28)';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(-8, -8 + flap, -18, 2 + flap * 0.5);
          ctx.quadraticCurveTo(-9, 3, -5, 6);
          ctx.lineTo(0, 3);
          ctx.lineTo(5, 6);
          ctx.quadraticCurveTo(9, 3, 18, 2 + flap * 0.5);
          ctx.quadraticCurveTo(8, -8 + flap, 0, 0);
          ctx.fill();
          ctx.restore();
        }
      }

      if (seasonId === 'newyear') {
        if (frame % 110 === 20 && bursts.length < 2) {
          var bx = w * (0.25 + Math.random() * 0.55);
          var by2 = h * (0.18 + Math.random() * 0.32);
          var spokes = [];
          for (var s = 0; s < 14; s++) {
            var ang = (Math.PI * 2 * s) / 14;
            spokes.push({ ang: ang, dist: 0, speed: 0.9 + Math.random() * 0.8 });
          }
          bursts.push({ x: bx, y: by2, life: 1, spokes: spokes });
        }
        for (var fi = bursts.length - 1; fi >= 0; fi--) {
          var br = bursts[fi];
          br.life -= 0.015;
          if (br.life <= 0) { bursts.splice(fi, 1); continue; }
          ctx.fillStyle = isDark
            ? 'rgba(244, 208, 111, ' + (br.life * 0.72).toFixed(3) + ')'
            : 'rgba(184, 134, 30, ' + (br.life * 0.65).toFixed(3) + ')';
          for (var si = 0; si < br.spokes.length; si++) {
            var sp = br.spokes[si];
            sp.dist += sp.speed;
            ctx.beginPath();
            ctx.arc(br.x + Math.cos(sp.ang) * sp.dist, br.y + Math.sin(sp.ang) * sp.dist, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      activeRaf = requestAnimationFrame(tick);
    }
    tick();
  }

  function makeParticle(seasonId, w, h, randomY, idx) {
    var x = Math.random() * w;
    var y = randomY ? Math.random() * h : -12;
    if (seasonId === 'winter' || seasonId === 'christmas') {
      return {
        kind: 'snow',
        x: x, y: y,
        r: 1.4 + Math.random() * 2.8,
        vx: -0.15 + Math.random() * 0.3,
        vy: 0.38 + Math.random() * 0.68,
        sway: 0.32 + Math.random() * 0.35,
        wobble: 0.008 + Math.random() * 0.014,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.32 + Math.random() * 0.45
      };
    }
    if (seasonId === 'newyear') {
      var isGold = idx % 3 === 0;
      return isGold ? {
        kind: 'spark',
        x: x, y: randomY ? Math.random() * h : h + 10,
        r: 1.8 + Math.random() * 2.2,
        vx: -0.1 + Math.random() * 0.2,
        vy: -(0.35 + Math.random() * 0.45),
        sway: 0.22,
        wobble: 0.025,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.55 + Math.random() * 0.3,
        color: 'rgba(235, 194, 92, ALPHA)'
      } : {
        kind: 'snow',
        x: x, y: y,
        r: 1.3 + Math.random() * 2.4,
        vx: -0.12 + Math.random() * 0.24,
        vy: 0.35 + Math.random() * 0.55,
        sway: 0.3,
        wobble: 0.01,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.28 + Math.random() * 0.38
      };
    }
    if (seasonId === 'halloween') {
      return {
        kind: 'ember',
        x: x, y: randomY ? Math.random() * h : h + 10,
        r: 1.4 + Math.random() * 2.4,
        vx: -0.18 + Math.random() * 0.36,
        vy: -(0.28 + Math.random() * 0.48),
        sway: 0.42,
        wobble: 0.015,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.28 + Math.random() * 0.42,
        color: idx % 2 === 0 ? 'rgba(240, 136, 62, ALPHA)' : 'rgba(155, 102, 206, ALPHA)'
      };
    }
    if (seasonId === 'ramadan' || seasonId === 'eid') {
      return {
        kind: 'star',
        x: x, y: Math.random() * h,
        r: 1.6 + Math.random() * 2.2,
        vx: -0.05 + Math.random() * 0.1,
        vy: seasonId === 'eid' ? -(0.18 + Math.random() * 0.28) : (0.04 + Math.random() * 0.1),
        sway: 0.12,
        wobble: 0.02 + Math.random() * 0.02,
        phase: Math.random() * Math.PI * 2,
        alpha: seasonId === 'eid' ? 0.58 : 0.44,
        color: idx % 4 === 0 ? 'rgba(90, 178, 152, ALPHA)' : 'rgba(228, 192, 96, ALPHA)'
      };
    }
    if (seasonId === 'boishakh') {
      return {
        kind: 'petal',
        x: x, y: y,
        r: 2.2 + Math.random() * 2.2,
        vx: 0.25 + Math.random() * 0.35,
        vy: 0.45 + Math.random() * 0.52,
        sway: 0.55,
        wobble: 0.016,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.42 + Math.random() * 0.3,
        color: idx % 2 === 0 ? 'rgba(208, 68, 52, ALPHA)' : 'rgba(235, 174, 52, ALPHA)'
      };
    }
    return {
      kind: 'petal',
      x: x, y: y,
      r: 2.1 + Math.random() * 2.2,
      vx: 0.28 + Math.random() * 0.32,
      vy: 0.4 + Math.random() * 0.46,
      sway: 0.58,
      wobble: 0.015,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.42 + Math.random() * 0.28,
      color: 'rgba(242, 166, 189, ALPHA)'
    };
  }

  function applySeasonal() {
    clearSeasonal();
    var seasonId = resolveSeasonFromEnv();
    if (!seasonId) return;
    activeSeason = seasonId;
    document.documentElement.dataset.season = seasonId;
    createDecor(seasonId);
    appendBrandPill(seasonId);
    startCanvas(seasonId);
  }

  function syncSettingsToggle() {
    var toggle = document.getElementById('toggleSeasonalVibe');
    var desc = document.getElementById('seasonalStatusDesc');
    if (toggle) toggle.checked = isEnabledByUser();
    if (desc) {
      var autoId = detectActiveSeason(new Date());
      var meta = autoId ? getSeasonMeta(autoId) : null;
      desc.textContent = meta
        ? 'Current seasonal vibe: ' + meta.label + ' (switches automatically by calendar).'
        : 'Subtle ambient effects for Winter, Halloween, Ramadan, Eid, and major events.';
    }
  }

  function init() {
    applySeasonal();
    syncSettingsToggle();
    var toggle = document.getElementById('toggleSeasonalVibe');
    if (toggle && !toggle.dataset.boundSeasonal) {
      toggle.dataset.boundSeasonal = '1';
      toggle.addEventListener('change', function () {
        try { localStorage.setItem(STORAGE_KEY, toggle.checked ? '1' : '0'); } catch (e) {}
        applySeasonal();
        syncSettingsToggle();
      });
    }
  }

  window.CovesetSeasonal = {
    apply: applySeasonal,
    detect: detectActiveSeason,
    getActive: function () { return activeSeason; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
