/* GPU Traversal v5. No network requests: every asset is local or inlined. */
(function () {
  'use strict';

  var PRISTINE = document.documentElement.outerHTML;   // untouched page, used for "save offline copy"

  var DATA = window.GPU_DATA, STEPS = DATA.steps;
  var LANGS = Object.keys(window.GPU_I18N);
  var BY_ID = {};
  STEPS.forEach(function (s, i) { s.index = i; BY_ID[s.id] = s; });
  var KM_PER_MI = 1.609344;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function load(key) { try { return localStorage.getItem('gpu-' + key); } catch (e) { return null; } }
  function save(key, val) { try { localStorage.setItem('gpu-' + key, val); } catch (e) { /* private mode */ } }
  function asset(path) { return (window.GPU_INLINE && window.GPU_INLINE[path]) || path; }

  var state = { lang: 'en', t: null, index: 0, unit: load('unit') === 'mi' ? 'mi' : 'km',
    sim: null, zoom: 1, rotating: false, touring: false };

  /* ---------- formatting ---------- */
  function num(v) {
    var locale = { fa: 'fa-IR', hi: 'hi-IN', 'pt-BR': 'pt-BR' }[state.lang] || 'en-US';
    return Math.round(v).toLocaleString(locale);
  }
  function stepText(s) { return state.t.sections[s.id]; }
  function shortName(s) { return state.t.nav[s.nav]; }
  function countryNames(s) { return (s.cc || []).map(function (c) { return state.t.countries[c]; }); }

  /* =============================== GLOBE =============================== */
  var view = { w: 800, h: 600, r: 260 };
  var projection = d3.geo.orthographic().clipAngle(90).rotate([0, -20]);
  var path = d3.geo.path().projection(projection);
  var svg = d3.select('#globe').insert('svg', ':first-child').attr('role', 'img');
  var defs = svg.append('defs');
  function gradient(id, stops) {
    var g = defs.append('radialGradient').attr('id', id);
    stops.forEach(function (s) { g.append('stop').attr('offset', s[0]).attr('class', s[1]); });
  }
  gradient('g-ocean', [['0%', 'sea-1'], ['100%', 'sea-2']]);
  gradient('g-halo', [['82%', 'halo-0'], ['87%', 'halo-1'], ['100%', 'halo-0']]);
  var halo = svg.append('circle').attr('fill', 'url(#g-halo)');
  var gBase = svg.append('g'), gArcs = svg.append('g'), gDots = svg.append('g');
  var countries = topojson.feature(window.GPU_WORLD, window.GPU_WORLD.objects.countries).features;

  gBase.append('path').datum({ type: 'Sphere' }).attr('class', 'water').attr('fill', 'url(#g-ocean)');
  gBase.append('path').datum(d3.geo.graticule().step([20, 20])).attr('class', 'graticule');
  var land = gBase.selectAll('.land').data(countries).enter().append('path').attr('class', 'land');
  var comet = gDots.append('circle').attr('class', 'comet').attr('r', 6).style('display', 'none');

  var stops = STEPS.filter(function (s) { return s.cc; });
  stops.forEach(function (s, i) { s.no = i + 1; });
  var dots = gDots.selectAll('g').data(stops).enter().append('g').attr('class', 'dot')
    .on('click', function (s) { stopTour(); goTo(s.index); })
    .on('mousemove', function (s) {
      var tip = $('tooltip'), box = $('globe').getBoundingClientRect();
      tip.textContent = s.no + '. ' + shortName(s) + ' · ' + countryNames(s).join(' + ');
      tip.hidden = false;
      tip.style.left = (d3.event.clientX - box.left + 12) + 'px';
      tip.style.top = (d3.event.clientY - box.top + 12) + 'px';
    })
    .on('mouseout', function () { $('tooltip').hidden = true; });
  dots.append('circle').attr('r', 10);
  dots.append('text').attr('dy', '.35em').text(function (s) { return s.no; });

  /* the ore is mined in Australia and processed in Malaysia: a feeder line joins the two */
  var oreStep = stops.filter(function (s) { return s.mine; })[0];
  var mine = gDots.append('g').attr('class', 'mine').style('display', 'none');
  mine.append('circle').attr('r', 6);
  mine.append('text').attr('y', 20);
  var showMine = false;

  function arc(a, b) {
    var f = d3.geo.interpolate([a.lon, a.lat], [b.lon, b.lat]);
    return d3.range(0, 65).map(function (i) { return f(i / 64); });
  }
  var progress = 1;                      // how much of the current leg has been drawn
  function setArcs(list) {
    var sel = gArcs.selectAll('path').data(list.reduce(function (all, a) {
      var pts = arc(a.from, a.to);
      return all.concat([{ pts: pts, cls: a.cls + ' glow', kind: a.cls }, { pts: pts, cls: a.cls, kind: a.cls }]);
    }, []));
    sel.enter().append('path');
    sel.exit().remove();
    sel.attr('class', function (a) { return 'arc ' + a.cls; });
    redraw();
  }

  function redraw() {
    gBase.selectAll('path').attr('d', path);
    var r = projection.rotate(), centre = [-r[0], -r[1]], tip = null;
    gArcs.selectAll('path').attr('d', function (a) {
      var pts = a.pts;
      if (a.kind === 'active' && progress < 1) {
        pts = pts.slice(0, Math.max(2, Math.ceil(progress * pts.length)));
        tip = pts[pts.length - 1];
      }
      return path({ type: 'LineString', coordinates: pts }) || 'M0 0';
    });
    var show = tip && d3.geo.distance(tip, centre) < Math.PI / 2;
    comet.style('display', show ? null : 'none');
    if (show) comet.attr('cx', projection(tip)[0]).attr('cy', projection(tip)[1]);
    var at = [oreStep.mine.lon, oreStep.mine.lat], near = showMine && d3.geo.distance(at, centre) < Math.PI / 2;
    mine.style('display', near ? null : 'none');
    if (near) mine.attr('transform', 'translate(' + projection(at) + ')');
    dots.each(function (s) {
      var p = [s.lon, s.lat], front = d3.geo.distance(p, centre) < Math.PI / 2, xy = projection(p);
      var node = d3.select(this).style('display', front ? null : 'none');
      if (front) node.attr('transform', 'translate(' + xy[0] + ',' + xy[1] + ')');
    });
  }

  var tween = 0;
  function rotateTo(target) {
    cancelAnimationFrame(tween);
    var from = projection.rotate(), start = null;
    var dLon = ((target[0] - from[0]) % 360 + 540) % 360 - 180;   // shortest way round
    var dLat = target[1] - from[1];
    progress = 0;
    var turn = Math.min(180, Math.hypot(dLon, dLat)), ms = 1500 + turn * 8;   // longer flights turn longer
    if (state.touring) ms = Math.min(ms, delay * 700);   // arrive before the next scene starts
    function frame(ts) {
      if (start === null) start = ts;
      var k = Math.min((ts - start) / ms, 1);
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      progress = e;
      projection.rotate([from[0] + dLon * e, from[1] + dLat * e]);
      redraw();
      tween = k < 1 ? requestAnimationFrame(frame) : 0;
    }
    tween = requestAnimationFrame(frame);
  }
  function stopTween() { cancelAnimationFrame(tween); tween = 0; progress = 1; redraw(); }

  /* the globe takes all the room the text column and the stage bar leave free */
  function layout() {
    var box = $('globe').getBoundingClientRect(), main = $('main');
    var story = $('story').getBoundingClientRect(), dockH = $('dock').offsetHeight + 14;
    var x0 = 0, x1 = box.width, y1 = box.height - dockH * 0.4;
    if (!main.classList.contains('no-text')) {
      if (window.matchMedia('(max-width: 900px)').matches) y1 = story.top - box.top;
      else if (document.documentElement.dir === 'rtl') x1 = story.left - box.left;
      else x0 = story.right - box.left;
    }
    view = { w: box.width, h: box.height, r: Math.max(60, Math.min((x1 - x0) * 0.49, y1 * 0.492)) };
    svg.attr('viewBox', '0 0 ' + view.w + ' ' + view.h);
    projection.translate([(x0 + x1) / 2, y1 / 2 + 2]);
    halo.attr('cx', (x0 + x1) / 2).attr('cy', y1 / 2 + 2);
    main.style.setProperty('--gx', ((x0 + x1) / 2) + 'px');
    setZoom(state.zoom);
  }

  function setZoom(z) {
    state.zoom = Math.max(0.6, Math.min(4, z));
    projection.scale(view.r * state.zoom);
    halo.attr('r', view.r * state.zoom * 1.15);
    redraw();
  }

  var spin = 0;
  function setRotating(on) {
    state.rotating = on;
    $('btn-rotate').setAttribute('aria-pressed', on);
    cancelAnimationFrame(spin);
    if (!on) return;
    stopTween();
    var last = null;
    spin = requestAnimationFrame(function frame(ts) {
      if (last !== null) {
        var r = projection.rotate();
        projection.rotate([(r[0] + (ts - last) * 0.012) % 360, r[1]]);
        redraw();
      }
      last = ts;
      spin = requestAnimationFrame(frame);
    });
  }

  /* drag to rotate (anywhere on the globe, land included) and pinch to zoom */
  (function () {
    var node = svg.node(), pointers = new Map(), pinch = 0;
    function dist() {
      var p = Array.from(pointers.values());
      return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
    }
    node.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.dot')) return;
      try { node.setPointerCapture(e.pointerId); } catch (err) { /* older engines */ }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      stopTween();
      setRotating(false);
      if (pointers.size === 2) pinch = dist() / state.zoom;
    });
    node.addEventListener('pointermove', function (e) {
      var p = pointers.get(e.pointerId);
      if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pointers.size === 1) {
        var r = projection.rotate(), k = 57.3 / (view.r * state.zoom);
        projection.rotate([r[0] + dx * k, Math.max(-89, Math.min(89, r[1] - dy * k))]);
        redraw();
      } else if (pointers.size === 2 && pinch) {
        setZoom(dist() / pinch);
      }
    });
    function end(e) { pointers.delete(e.pointerId); pinch = 0; }
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
    node.addEventListener('wheel', function (e) {
      e.preventDefault();
      setZoom(state.zoom * (e.deltaY > 0 ? 0.92 : 1.08));
    }, { passive: false });
  })();

  /* ---------- what the globe shows ---------- */
  function downstream(id) {
    var seen = {}, queue = [id];
    while (queue.length) {
      (BY_ID[queue.shift()].feeds || []).forEach(function (n) {
        if (!seen[n] && n !== id) { seen[n] = true; queue.push(n); }
      });
    }
    return seen;
  }

  function paintGlobe(move) {
    var s = STEPS[state.index], conclusion = s.id === 'step-conclusion';
    var hit = state.sim ? downstream(state.sim) : {};
    if (state.sim) hit[state.sim] = true;

    var visited = {};
    stops.forEach(function (x) {
      if (x.index <= state.index || state.sim) {
        x.cc.forEach(function (c) {
          visited[DATA.countryIds[c]] = visited[DATA.countryIds[c]] === 'hit' || hit[x.id] ? 'hit' : 'on';
        });
      }
    });
    var current = (s.cc || []).map(function (c) { return DATA.countryIds[c]; });
    land.attr('class', function (f) {
      var id = +f.id;
      var cls = 'land';
      if (visited[id]) cls += visited[id] === 'hit' ? ' hit' : ' visited';
      if (current.indexOf(id) >= 0) cls += ' current';
      return cls;
    });
    dots.attr('class', function (x) {
      var cls = 'dot';
      if (x.id === s.id) cls += ' current';
      else if (x.index > state.index && !state.sim) cls += ' future';
      if (hit[x.id]) cls += ' hit';
      return cls;
    });

    var list = [];
    if (state.sim) {
      stops.forEach(function (x) {
        x.feeds.forEach(function (n) { list.push({ from: x, to: BY_ID[n], cls: hit[x.id] ? 'hit' : 'faded' }); });
      });
    } else {
      // the whole trail: travelled legs stay, the current leg is drawn live, the rest is faint
      stops.slice(1).forEach(function (x, n) {
        var cls = conclusion ? 'done flow' : x.index < state.index ? 'done' : x.index === state.index ? 'active' : 'future';
        list.push({ from: stops[n], to: x, cls: cls });
      });
    }
    showMine = !state.sim && (s.id === oreStep.id || conclusion);
    if (showMine) {
      list.push({ from: oreStep.mine, to: oreStep, cls: 'feeder' });
      mine.select('text').text(countryNames(oreStep)[1]);
    }
    setArcs(list);

    if (move && !state.rotating) rotateTo(s.cc ? [-s.lon, -s.lat] : [-20, -20]);
  }

  /* =============================== STORY =============================== */
  var cards = [];
  function pips(level) {
    var wrap = el('span', 'pips');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', level + '/5');
    for (var i = 1; i <= 5; i++) wrap.appendChild(el('i', i <= level ? 'on' : ''));
    return wrap;
  }

/* =============================== PHOTOS =============================== */
  var LIST = window.GPU_PHOTO_LIST;                 // stage -> Wikimedia Commons file titles
  var API = 'https://commons.wikimedia.org/w/api.php';
  var stored = {}, db = null, busy = false;         // stored: stage -> { mine: [], web: [] }

  function dbOpen(done) {
    try {
      var req = indexedDB.open('gpu-photos', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('stage'); };
      req.onerror = function () { done(); };
      req.onsuccess = function () {
        db = req.result;
        var cur = db.transaction('stage').objectStore('stage').openCursor();
        cur.onsuccess = function () {
          var c = cur.result;
          if (!c) { done(); return; }
          stored[c.key] = c.value; c.continue();
        };
        cur.onerror = function () { done(); };
      };
    } catch (e) { done(); }
  }
  function dbPut(key) {
    if (!db) return;                                // no storage: photos last until the tab closes
    try { db.transaction('stage', 'readwrite').objectStore('stage').put(stored[key], key); } catch (e) { /* quota */ }
  }
  function record(key) { return stored[key] || (stored[key] = { mine: [], web: [] }); }
  function urlOf(item) {
    if (!item.blob) return asset(item.src);
    return item.objectUrl || Object.defineProperty(item, 'objectUrl', { value: URL.createObjectURL(item.blob), configurable: true }).objectUrl;
  }
  function ownFor(key) {                            // the package's own images/ folder
    return (BY_ID['step-' + key].own || []).map(function (o) { return { src: 'images/' + o[0], width: o[1], height: o[2], own: true }; });
  }
  function photosFor(key) {
    var r = stored[key] || { mine: [], web: [] };
    var bundled = window.GPU_PHOTOS[key] || [];
    return r.mine.concat(ownFor(key), bundled.length ? bundled : r.web);
  }

  function caption(p) {
    if (p.own) return document.createDocumentFragment();
    var cap = el('figcaption', null, state.t.ui.photo + ': ' + p.credit + (p.license ? ' · ' + p.license : ''));
    if (p.url) {
      var a = el('a', null, ' ↗');
      a.href = p.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      cap.appendChild(a);
    }
    return cap;
  }
  function enlarge(p, title) {
    var box = el('figure', 'big'), img = el('img');
    img.src = urlOf(p); img.alt = title;
    box.appendChild(img); box.appendChild(caption(p));
    openDialog(title, box);
  }
  function fillFigure(box, s, title) {
    var key = s.id.replace('step-', ''), list = photosFor(key);
    box.textContent = '';
    box.className = 'gallery' + (list.length ? '' : ' empty');
    function add(p) {
      var fig = el('figure'), b = el('button', 'shot'), img = el('img');
      b.type = 'button';
      img.alt = title; img.src = urlOf(p);
      if (p.own) { fig.className = 'own'; img.width = p.width; img.height = p.height; }   // space is reserved, nothing jumps
      b.appendChild(img);
      b.addEventListener('click', function () { enlarge(p, title); });
      fig.appendChild(b); fig.appendChild(caption(p));
      box.appendChild(fig);
    }
    list.forEach(add);
    if (!list.length) box.appendChild(el('span', 'none', state.t.ui.no_photo));
    (s.cards || []).forEach(function (name) {
      add({ src: 'images/' + name, credit: name });
      box.lastChild.className = 'own-card';
    });
    var more = el('button', 'add-photo', '+ ' + state.t.ui.add_photo);
    more.type = 'button';
    more.addEventListener('click', function () { pickFiles(key); });
    box.appendChild(more);
  }
  function refreshFigures(only) {
    STEPS.forEach(function (s, n) {
      var key = s.id.replace('step-', '');
      if (only && only !== key) return;
      var box = cards[n].querySelector('.gallery');
      if (box) fillFigure(box, s, stepText(s).title);
    });
  }

  function status(text, hideAfter) {
    var n = $('status');
    n.textContent = text; n.hidden = !text;
    clearTimeout(status.timer);
    if (hideAfter) status.timer = setTimeout(function () { n.hidden = true; }, hideAfter);
  }
  function counts() {
    var keys = Object.keys(LIST);
    return { n: keys.filter(function (k) { return photosFor(k).length; }).length, m: keys.length };
  }
  function fill(text, c) { return text.replace('{n}', num(c.n)).replace('{m}', num(c.m)); }
  function plain(html) {
    var d = new DOMParser().parseFromString(html || '', 'text/html');
    return (d.body.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function freeLicence(l) { return /^(public domain|pd\b|cc0|cc[ -]by)/i.test(l) && !/\b(nc|nd)\b/i.test(l); }

  function fetchStage(key) {
    var q = '?action=query&format=json&origin=*&prop=imageinfo&iiprop=url%7Cmime%7Cextmetadata&iiurlwidth=960&titles=' +
      encodeURIComponent(LIST[key].join('|'));
    return fetch(API + q).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (data) {
      var pages = Object.keys(data.query.pages).map(function (id) { return data.query.pages[id]; });
      pages.sort(function (a, b) { return LIST[key].indexOf(a.title) - LIST[key].indexOf(b.title); });
      var out = [];
      return pages.reduce(function (chain, page) {
        var info = (page.imageinfo || [])[0];
        if (!info) return chain;
        var meta = info.extmetadata || {}, lic = plain((meta.LicenseShortName || {}).value);
        if (!freeLicence(lic)) return chain;
        return chain.then(function () {
          return fetch(info.thumburl || info.url).then(function (r) {
            if (!r.ok) throw new Error(r.status);
            return r.blob();
          }).then(function (blob) {
            out.push({ blob: blob, credit: (plain((meta.Artist || {}).value) || 'Wikimedia Commons').slice(0, 80),
              license: lic, url: info.descriptionurl, title: page.title });
          }).catch(function () { /* one missing file must not stop the rest */ });
        });
      }, Promise.resolve()).then(function () { return out; });
    });
  }

  function downloadPhotos(quiet) {
    if (busy) return;
    busy = true;
    save('noauto', '');
    var keys = Object.keys(LIST).filter(function (k) {
      return !ownFor(k).length && !(window.GPU_PHOTOS[k] || []).length && record(k).web.length < LIST[k].length;
    });
    var done = 0, got = 0, fails = 0;
    keys.reduce(function (chain, key) {
      return chain.then(function () {
        if (fails >= 3) return;                     // offline or blocked: stop trying
        status(fill(state.t.ui.downloading, { n: done, m: keys.length }));
        return fetchStage(key).then(function (list) {
          if (list.length >= record(key).web.length) { record(key).web = list; dbPut(key); refreshFigures(key); }
          got += list.length; fails = list.length ? 0 : fails + 1;
        }).catch(function () { fails++; }).then(function () { done++; });
      });
    }, Promise.resolve()).then(function () {
      busy = false;
      if (!got && keys.length) status(quiet ? '' : state.t.ui.photos_fail, 6000);
      else status(fill(state.t.ui.photos_ready, counts()), 6000);
    });
  }

  var pickKey = null;
  function pickFiles(key) { pickKey = key; $('file').value = ''; $('file').click(); }
  function stageForName(name) {
    var base = name.toLowerCase().replace(/\.[a-z0-9]+$/, ''), hit = null;
    STEPS.forEach(function (s) {
      var key = s.id.replace('step-', '');
      var names = (s.own || []).map(function (o) { return o[0].replace(/\.[a-z]+$/, ''); });
      if (names.indexOf(base) >= 0 || base === key || base.indexOf(key + '-') === 0 || base.indexOf(key + '_') === 0) hit = key;
    });
    return hit;
  }
  function shrink(file) {                            // keep stored copies small
    return new Promise(function (resolve) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height));
        if (k === 1) { resolve(file); return; }
        var c = document.createElement('canvas');
        c.width = img.width * k; c.height = img.height * k;
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (b) { resolve(b || file); }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { resolve(null); };
      img.src = url;
    });
  }
  $('file').addEventListener('change', function (e) {
    Array.prototype.slice.call(e.target.files).forEach(function (file) {
      var key = pickKey || stageForName(file.name) || STEPS[state.index].id.replace('step-', '');
      shrink(file).then(function (blob) {
        if (!blob) return;
        record(key).mine.push({ blob: blob, credit: file.name });
        dbPut(key); refreshFigures(key);
      });
    });
  });

  function dataUrl(blob) {
    return new Promise(function (resolve) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.readAsDataURL(blob);
    });
  }
  function saveCopy() {
    var out = {}, jobs = [];
    Object.keys(LIST).forEach(function (key) {
      var list = photosFor(key).filter(function (p) { return !p.own; });   // own images are already inside
      if (!list.length) return;
      out[key] = [];
      list.forEach(function (p, i) {
        var copy = { src: p.src, credit: p.credit, license: p.license, url: p.url };
        out[key][i] = copy;
        if (p.blob) jobs.push(dataUrl(p.blob).then(function (u) { copy.src = u; }));
      });
    });
    Promise.all(jobs).then(function () {
      var mark = '<scr' + 'ipt>\nwindow.GPU_IN' + 'LINE = ', at = PRISTINE.lastIndexOf(mark);
      if (at < 0) return;
      var add = '<scr' + 'ipt>window.GPU_PHOTOS = ' + JSON.stringify(out).replace(/</g, '\\u003c') + ';</scr' + 'ipt>\n';
      var blob = new Blob(['<!DOCTYPE html>\n', PRISTINE.slice(0, at), add, PRISTINE.slice(at)], { type: 'text/html' });
      var a = el('a');
      a.href = URL.createObjectURL(blob); a.download = 'GPU-traversal-with-photos.html';
      document.body.appendChild(a); a.click(); a.remove();
    });
  }

  function showPhotos() {
    var box = el('div', 'photo-menu');
    box.appendChild(el('p', null, fill(state.t.ui.photos_ready, counts())));
    box.appendChild(el('p', 'note', state.t.ui.photos_note));
    function button(text, fn) {
      var b = el('button', 'sim-btn', text);
      b.type = 'button';
      b.addEventListener('click', function () { $('dialog').close(); fn(); });
      box.appendChild(b);
    }
    button(state.t.ui.get_photos, function () { downloadPhotos(false); });
    button(state.t.ui.add_photos, function () { pickFiles(null); });
    if (window.GPU_INLINE) button(state.t.ui.save_copy, saveCopy);
    button(state.t.ui.clear_photos, function () {
      stored = {}; save('noauto', '1');
      if (db) db.transaction('stage', 'readwrite').objectStore('stage').clear();
      refreshFigures();
    });
    openDialog(state.t.ui.photos, box);
  }

  
  function renderStory() {
    var t = state.t, box = $('scroll');
    box.textContent = '';
    cards = STEPS.map(function (s) {
      var d = stepText(s), card = el('article', 'card');
      card.id = s.id;
      if (d.kicker) card.appendChild(el('p', 'kicker', d.kicker));
      card.appendChild(el('h2', null, d.title));
      d.paragraphs.forEach(function (p) { card.appendChild(el('p', null, p)); });
      var gallery = el('div', 'gallery');
      card.appendChild(gallery);
      fillFigure(gallery, s, d.title);
      if (s.risk) {
        var risk = el('div', 'risk level-' + s.risk);
        var head = el('div', 'risk-head');
        head.appendChild(el('strong', null, t.ui.chokepoint + ': ' + t.ui.level[s.risk]));
        head.appendChild(pips(s.risk));
        risk.appendChild(head);
        risk.appendChild(el('p', null, d.risk));
        risk.appendChild(el('div', 'label', t.ui.players));
        var ul = el('ul', 'players');
        s.players.forEach(function (name) {
          var li = el('li');
          var b = el('bdi', null, name);
          li.appendChild(b); ul.appendChild(li);
        });
        risk.appendChild(ul);
        var btn = el('button', 'sim-btn', t.ui.simulate);
        btn.type = 'button';
        btn.addEventListener('click', function () { startSim(s.id); });
        risk.appendChild(btn);
        card.appendChild(risk);
      }
      if (s.id === 'step-conclusion') {
        var open = el('button', 'sim-btn', t.ui.risk_map);
        open.type = 'button';
        open.addEventListener('click', showRisk);
        card.appendChild(open);
      }
      box.appendChild(card);
      return card;
    });

    var dock = $('dock-items');
    dock.textContent = '';
    STEPS.forEach(function (s) {
      var b = el('button', 'stage-btn', shortName(s));
      b.type = 'button';
      b.addEventListener('click', function () { stopTour(); goTo(s.index); });
      dock.appendChild(b);
    });
  }

  /* =============================== PANELS =============================== */
  var counterRun = 0;
  function counters(s) {
    var run = ++counterRun;
    var seen = {};
    stops.forEach(function (x) { if (x.index <= s.index) x.cc.forEach(function (c) { seen[c] = 1; }); });
    var target = {
      'v-borders': s.borders,
      'v-distance': state.unit === 'mi' ? s.km / KM_PER_MI : s.km,
      'v-countries': Object.keys(seen).length
    };
    var from = {};
    Object.keys(target).forEach(function (id) { from[id] = +$(id).dataset.value || 0; });
    var start = null;
    requestAnimationFrame(function frame(ts) {
      if (run !== counterRun) return;                 // superseded by a newer stage
      if (start === null) start = ts;
      var k = reduced ? 1 : Math.min((ts - start) / 700, 1);
      Object.keys(target).forEach(function (id) {
        var v = from[id] + (target[id] - from[id]) * k;
        $(id).dataset.value = v;
        $(id).textContent = num(v);
      });
      if (k < 1) requestAnimationFrame(frame);
    });
    $('v-time').textContent = state.t.step_times[s.id];
    $('v-unit').textContent = state.unit === 'mi' ? state.t.ui.mi_unit : state.t.stats.km_unit;
  }

  function bars() {
    var count = {};
    stops.forEach(function (s) {
      if (s.index <= state.index) s.cc.forEach(function (c) { count[c] = (count[c] || 0) + 1; });
    });
    var codes = Object.keys(count).sort(function (a, b) { return count[b] - count[a]; });
    var max = Math.max.apply(null, [1].concat(codes.map(function (c) { return count[c]; })));
    var ul = $('bars');
    ul.textContent = '';
    if (!codes.length) ul.appendChild(el('li', 'empty', state.t.histogram.empty));
    codes.forEach(function (c) {
      var li = el('li');
      li.appendChild(el('span', 'name', state.t.countries[c]));
      var track = el('span', 'track'), fill = el('i');
      fill.style.width = (count[c] / max * 100) + '%';
      track.appendChild(fill);
      li.appendChild(track);
      li.appendChild(el('b', null, num(count[c])));
      ul.appendChild(li);
    });
  }

  function setActive(i) {
    state.index = i;
    var s = STEPS[i];
    cards.forEach(function (c, n) { c.classList.toggle('active', n === i); });
    var buttons = $('dock-items').children;
    Array.prototype.forEach.call(buttons, function (b, n) {
      b.classList.toggle('active', n === i);
      if (n === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    var strip = $('dock-items'), b = buttons[i];
    var delta = b.getBoundingClientRect().left + b.offsetWidth / 2 -
      (strip.getBoundingClientRect().left + strip.clientWidth / 2);
    strip.scrollLeft += delta;
    var pct = Math.round(i / (STEPS.length - 1) * 100);
    $('progress').firstElementChild.style.width = pct + '%';
    $('progress').setAttribute('aria-valuenow', pct);
    $('location').textContent = s.cc ? shortName(s) + ' · ' + countryNames(s).join(' + ')
      : (i === 0 ? state.t.location.global_overview : shortName(s));
    counters(s);
    bars();
    paintGlobe(true);
    try { history.replaceState(null, '', i ? '#' + s.id : location.pathname + location.search); } catch (e) { /* file:// quirks */ }
  }

  /* ---------- scrolling ---------- */
  var lockUntil = 0, lockTop = null;   // hold the chosen stage until the smooth scroll arrives
  function goTo(i, instant) {
    i = Math.max(0, Math.min(STEPS.length - 1, i));
    var box = $('scroll');
    var top = box.scrollTop + cards[i].getBoundingClientRect().top - box.getBoundingClientRect().top - 16;
    lockTop = Math.max(0, Math.min(top, box.scrollHeight - box.clientHeight));
    lockUntil = Date.now() + 3000;
    box.scrollTo({ top: top, behavior: instant ? 'auto' : 'smooth' });
    setActive(i);
  }

  var pending = false;
  $('scroll').addEventListener('scroll', function () {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      var box = $('scroll');
      if (lockTop !== null && Date.now() < lockUntil) {
        if (Math.abs(box.scrollTop - lockTop) < 3) lockTop = null;
        return;
      }
      lockTop = null;
      var line = box.getBoundingClientRect().top + box.clientHeight * 0.35, found = 0;
      cards.forEach(function (c, n) { if (c.getBoundingClientRect().top <= line) found = n; });
      if (box.scrollTop + box.clientHeight >= box.scrollHeight - 4) found = cards.length - 1;
      if (found !== state.index) setActive(found);
    });
  });
  ['wheel', 'touchstart'].forEach(function (type) {
    $('scroll').addEventListener(type, function () { lockTop = null; stopTour(); }, { passive: true });
  });

  /* =============================== TOUR =============================== */
  var tour = 0;
  var DELAYS = [1, 2, 3, 5, 8, 12, 20];
  var delay = +load('delay');                        // seconds per scene in auto run
  if (DELAYS.indexOf(delay) < 0) delay = 2;
  function startTimer() {
    clearInterval(tour);
    tour = setInterval(function () {
      goTo(state.index + 1);
      if (state.index === STEPS.length - 1) stopTour();
    }, delay * 1000);
  }
  function playIcon() { return document.documentElement.dir === 'rtl' ? '◀' : '▶'; }
  function paintPlay() {
    var b = $('btn-play');
    b.textContent = state.touring ? '❚❚' : playIcon();
    b.title = state.touring ? state.t.controls.pause : state.t.controls.play;
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', state.touring);
  }
  function stopTour() {
    if (!state.touring) return;
    state.touring = false;
    clearInterval(tour);
    paintPlay();
  }
  function toggleTour() {
    if (state.touring) { stopTour(); return; }
    state.touring = true;
    setRotating(false);
    if (state.index === STEPS.length - 1) goTo(0);
    startTimer();
    paintPlay();
  }

  /* =========================== SIMULATION =========================== */
  function paintSim() {
    var hit = state.sim ? downstream(state.sim) : {};
    cards.forEach(function (c, n) {
      var id = STEPS[n].id;
      c.classList.toggle('blocked', !!hit[id]);
      c.classList.toggle('origin', state.sim === id);
      $('dock-items').children[n].classList.toggle('blocked', !!hit[id] || state.sim === id);
    });
    $('banner').hidden = !state.sim;
    if (state.sim) {
      $('banner-text').textContent = shortName(BY_ID[state.sim]) + ' — ' +
        state.t.ui.blocked.replace('{n}', num(Object.keys(hit).length));
      $('btn-stop-sim').textContent = state.t.ui.stop_sim;
    }
  }
  function startSim(id) { stopTour(); setRotating(false); state.sim = id; paintSim(); paintGlobe(true); }
  function stopSim() { state.sim = null; paintSim(); paintGlobe(false); }

  /* ============================= DIALOGS ============================= */
  function openDialog(title, body) {
    stopTour();
    $('dialog-title').textContent = title;
    $('dialog-body').textContent = '';
    $('dialog-body').appendChild(body);
    if (!$('dialog').open) $('dialog').showModal();
  }
  function showRisk() {
    var list = el('ol', 'risk-list');
    stops.slice().sort(function (a, b) { return b.risk - a.risk || a.index - b.index; }).forEach(function (s) {
      var li = el('li'), b = el('button', 'level-' + s.risk);
      b.type = 'button';
      var text = el('span');
      text.appendChild(el('strong', null, shortName(s) + ' · ' + countryNames(s).join(' + ')));
      text.appendChild(el('small', null, stepText(s).risk));
      b.appendChild(text);
      var side = el('span', 'side');
      side.appendChild(pips(s.risk));
      side.appendChild(el('small', null, state.t.ui.level[s.risk]));
      b.appendChild(side);
      b.addEventListener('click', function () { $('dialog').close(); goTo(s.index); });
      li.appendChild(b); list.appendChild(li);
    });
    openDialog(state.t.ui.risk_map, list);
  }
  function showSources() {
    var box = el('div');
    box.appendChild(el('p', 'note', state.t.ui.sources_note));
    box.appendChild(el('p', 'note', state.t.ui.illustrative));
    var ul = el('ul', 'source-list');
    DATA.sources.forEach(function (s) {
      var li = el('li'), a = el('a', null, s[0]);
      a.href = s[1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.dir = 'ltr';
      li.appendChild(a); ul.appendChild(li);
    });
    box.appendChild(ul);
    openDialog(state.t.ui.sources, box);
  }
  var LICENSE = "MIT License\n\nCopyright (c) 2026 M. B. Ghaznavi-Ghoushchi\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the \"Software\"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.\n";
  function showAbout() {
    var box = el('div', 'about');
    box.appendChild(el('p', null, state.t.page.title));
    var who = el('p'), name = el('strong', null, '© 2026 M. B. Ghaznavi-Ghoushchi');
    name.dir = 'ltr'; who.appendChild(name); box.appendChild(who);
    box.appendChild(el('p', 'note', state.t.ui.about_scope));
    var text = el('pre', 'license', LICENSE);
    text.dir = 'ltr'; text.lang = 'en';
    box.appendChild(text);
    openDialog(state.t.ui.about, box);
  }
  function showHelp() {
    var keys = ['← → ↑ ↓', 'Home / End', 'Space', 'R', '+ / −', 'T'], dl = el('dl', 'keys');
    keys.forEach(function (k, i) {
      var row = el('div'), dt = el('dt'), kbd = el('kbd', null, k);
      kbd.dir = 'ltr'; dt.appendChild(kbd);
      row.appendChild(dt); row.appendChild(el('dd', null, state.t.ui.keys[i]));
      dl.appendChild(row);
    });
    openDialog(state.t.ui.help, dl);
  }

  /* ========================= LANGUAGE / THEME ========================= */
  function label(id, text) { var n = $(id); n.title = text; n.setAttribute('aria-label', text); }
  function setLang(code) {
    var t = window.GPU_I18N[code];
    state.lang = code; state.t = t;
    var root = document.documentElement;
    root.lang = code; root.dir = t.meta.dir;
    document.title = t.page.title;
    $('header-title').textContent = t.page.header_title;
    $('header-subtitle').textContent = t.page.header_subtitle;
    $('stats-title').textContent = t.stats.journal_log;
    $('l-borders').textContent = t.stats.borders;
    $('l-distance').textContent = t.stats.distance;
    $('l-countries').textContent = t.stats.countries;
    $('l-timeline').textContent = t.stats.timeline;
    $('stats-note').textContent = t.ui.illustrative;
    $('countries-title').textContent = t.ui.countries_panel;
    $('location-label').textContent = t.location.current;
    label('btn-zoom-in', t.controls.zoom_in);
    label('btn-zoom-out', t.controls.zoom_out);
    label('btn-rotate', t.controls.auto_rotate);
    label('btn-reset', t.controls.reset);
    label('btn-theme', t.controls.theme_toggle);
    label('btn-units', t.ui.units);
    label('btn-risk', t.ui.risk_map);
    label('btn-text', t.ui.toggle_text);
    label('btn-photos', t.ui.photos);
    label('btn-sources', t.ui.sources);
    label('btn-help', t.ui.help);
    label('btn-about', t.ui.about);
    label('tour-delay', t.ui.delay);
    label('btn-full', t.ui.fullscreen);
    label('lang', t.controls.language_label);
    label('btn-prev', t.nav.previous);
    label('btn-next', t.nav.next);
    label('dialog-close', t.ui.close);
    $('dock').setAttribute('aria-label', t.ui.menu);
    svg.attr('aria-label', t.page.title);
    $('btn-units').textContent = state.unit === 'mi' ? t.ui.mi_unit : t.stats.km_unit;
    $('lang').value = code;
    var at = state.index;
    renderStory();
    layout();
    paintPlay();
    paintSim();
    goTo(at, true);
  }

  function setTheme(theme, remember) {
    document.documentElement.dataset.theme = theme;
    $('btn-theme').textContent = theme === 'dark' ? '☀' : '☾';
    if (remember) save('theme', theme);
  }
  function toggleTheme() { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true); }

  function reset() {
    stopTour(); setRotating(false); stopSim(); setZoom(1); goTo(0);
  }

  /* ============================= WIRING ============================= */
  function on(id, fn) { $(id).addEventListener('click', fn); }
  on('btn-zoom-in', function () { setZoom(state.zoom * 1.2); });
  on('btn-zoom-out', function () { setZoom(state.zoom / 1.2); });
  on('btn-rotate', function () { stopTour(); setRotating(!state.rotating); });
  on('btn-play', toggleTour);
  DELAYS.forEach(function (d) { var o = el('option', null, d + ' s'); o.value = d; $('tour-delay').appendChild(o); });
  $('tour-delay').value = delay;
  $('tour-delay').addEventListener('change', function (e) {
    delay = +e.target.value; save('delay', delay);
    if (state.touring) startTimer();
  });
  on('btn-about', showAbout);
  on('btn-reset', reset);
  on('btn-theme', toggleTheme);
  on('btn-units', function () {
    state.unit = state.unit === 'km' ? 'mi' : 'km';
    save('unit', state.unit);
    $('btn-units').textContent = state.unit === 'mi' ? state.t.ui.mi_unit : state.t.stats.km_unit;
    counters(STEPS[state.index]);
  });
  on('btn-risk', showRisk);
  on('btn-photos', showPhotos);
  on('btn-text', function () {
    var off = $('main').classList.toggle('no-text');
    $('btn-text').setAttribute('aria-pressed', off);
    layout();
  });
  window.addEventListener('resize', layout);
  on('btn-sources', showSources);
  on('btn-help', showHelp);
  on('btn-prev', function () { stopTour(); goTo(state.index - 1); });
  on('btn-next', function () { stopTour(); goTo(state.index + 1); });
  on('btn-stop-sim', stopSim);
  on('dialog-close', function () { $('dialog').close(); });
  $('dialog').addEventListener('click', function (e) { if (e.target === $('dialog')) $('dialog').close(); });
  if (document.documentElement.requestFullscreen) {
    on('btn-full', function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    });
  } else {
    $('btn-full').hidden = true;
  }
  $('lang').addEventListener('change', function (e) { save('lang', e.target.value); setLang(e.target.value); });

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || $('dialog').open) return;     // leave browser shortcuts alone
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('button, a, summary')) return;
    var rtl = document.documentElement.dir === 'rtl';
    var next = function () { stopTour(); goTo(state.index + 1); };
    var prev = function () { stopTour(); goTo(state.index - 1); };
    var actions = {
      ArrowRight: rtl ? prev : next, ArrowLeft: rtl ? next : prev,
      ArrowDown: next, PageDown: next, ArrowUp: prev, PageUp: prev,
      Home: function () { stopTour(); goTo(0); }, End: function () { stopTour(); goTo(STEPS.length - 1); },
      ' ': toggleTour, r: reset, R: reset, t: toggleTheme, T: toggleTheme,
      '+': function () { setZoom(state.zoom * 1.2); }, '=': function () { setZoom(state.zoom * 1.2); },
      '-': function () { setZoom(state.zoom / 1.2); }, _: function () { setZoom(state.zoom / 1.2); },
      Escape: stopSim
    };
    if (actions[e.key]) { e.preventDefault(); actions[e.key](); }
  });

  window.addEventListener('hashchange', function () {
    var s = BY_ID[location.hash.slice(1)];
    if (s && s.index !== state.index) goTo(s.index);
  });
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { goTo(state.index, true); }, 200);
  });

  /* ---------- start ---------- */
  var query = /[?&]lang=([\w-]+)/.exec(location.search);
  var wanted = [query && query[1], load('lang'), navigator.language, (navigator.language || '').split('-')[0]];
  if ((navigator.language || '').indexOf('pt') === 0) wanted.push('pt-BR');
  var lang = wanted.filter(function (c) { return c && LANGS.indexOf(c) >= 0; })[0] || 'en';
  setTheme(load('theme') || 'dark');
  if (window.innerWidth <= 900) $('stats').open = false;
  var first = BY_ID[location.hash.slice(1)];
  if (first) state.index = first.index;
  setLang(lang);
  document.body.classList.add('ready');

  // photos saved earlier come from the browser's storage; missing ones download once when online
  function autoPhotos() {
    var c = counts();
    if (!load('noauto') && navigator.onLine !== false && c.n < c.m) downloadPhotos(true);
  }
  dbOpen(function () { refreshFigures(); autoPhotos(); });
  window.addEventListener('online', autoPhotos);

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.GPU_INLINE) {
    var link = el('link'); link.rel = 'manifest'; link.href = 'manifest.webmanifest';
    document.head.appendChild(link);
    navigator.serviceWorker.register('sw.js').catch(function () { /* page still works without it */ });
  }
})();
