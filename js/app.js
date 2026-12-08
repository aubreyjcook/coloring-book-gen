/* ============================================================
   Coloring Page Studio — app logic
   ============================================================ */
(function () {
  'use strict';

  var DESIGNS = window.CBG_DESIGNS;
  var Painter = window.CBG_Painter;
  var makeRng = window.CBG_makeRng;

  var PREVIEW = 900;   /* on-screen canvas */
  var HIRES = 2048;    /* print / download canvas (~300 DPI on A4) */
  var THUMB = 180;     /* favorites thumbnails */

  var LEVEL_NAMES = ['Simple', 'Medium', 'Detailed'];
  var CATEGORIES = [
    ['all', 'All'],
    ['mandalas', 'Mandalas'],
    ['nature', 'Nature'],
    ['animals', 'Animals'],
    ['adventure', 'Adventure']
  ];

  var state = { key: 'mandala', seed: 0, level: 2, lw: 4 };

  function rand32() {
    return (Math.random() * 4294967296) >>> 0;
  }

  /* ---------- Rendering ---------- */

  function render(canvas, size, key, seed, level, lw) {
    var d = DESIGNS[key];
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#1f1f23';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var P = new Painter(ctx, size, lw / 1000, makeRng(seed));
    d.draw(P, level);
  }

  /* ---------- DOM ---------- */

  function $(id) { return document.getElementById(id); }

  var preview = $('preview-canvas');
  var designName = $('design-name');
  var designSeed = $('design-seed');
  var designGrid = $('design-grid');
  var categoryChips = $('category-chips');
  var levelSlider = $('level-slider');
  var lwSlider = $('lw-slider');
  var levelOutput = $('level-output');
  var lwOutput = $('lw-output');
  var favGrid = $('favorites-grid');
  var favEmpty = $('favorites-empty');
  var clearFav = $('clear-favorites');
  var toastEl = $('toast');
  var printImage = $('print-image');

  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2200);
  }

  /* ---------- State & UI ---------- */

  function persist() {
    try { localStorage.setItem('cbg_state_v1', JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function updateOutputs() {
    levelOutput.textContent = LEVEL_NAMES[state.level - 1];
    lwOutput.textContent = String(state.lw);
  }

  function syncControls() {
    levelSlider.value = String(state.level);
    lwSlider.value = String(state.lw);
    updateOutputs();
  }

  function refresh() {
    render(preview, PREVIEW, state.key, state.seed, state.level, state.lw);
    var d = DESIGNS[state.key];
    designName.textContent = d.emoji + ' ' + d.name;
    designSeed.textContent = state.seed.toString(16).toUpperCase().padStart(8, '0');
    preview.setAttribute('aria-label', d.name + ' coloring page preview');
    var btns = designGrid.querySelectorAll('.design-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].dataset.key === state.key);
    }
    persist();
  }

  function newSeed() {
    state.seed = rand32();
    refresh();
  }

  function buildDesignButtons(cat) {
    designGrid.innerHTML = '';
    Object.keys(DESIGNS).forEach(function (key) {
      var d = DESIGNS[key];
      if (cat !== 'all' && d.category !== cat) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'design-btn';
      b.dataset.key = key;
      b.innerHTML = '<span class="design-emoji">' + d.emoji + '</span><span class="design-label">' + d.name + '</span>';
      b.addEventListener('click', function () {
        state.key = key;
        state.seed = rand32();
        syncControls();
        refresh();
      });
      designGrid.appendChild(b);
    });
  }

  function buildCategoryChips() {
    categoryChips.innerHTML = '';
    CATEGORIES.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (c[0] === 'all' ? ' active' : '');
      b.textContent = c[1];
      b.dataset.cat = c[0];
      b.addEventListener('click', function () {
        var chips = categoryChips.querySelectorAll('.chip');
        for (var i = 0; i < chips.length; i++) chips[i].classList.toggle('active', chips[i] === b);
        buildDesignButtons(c[0]);
      });
      categoryChips.appendChild(b);
    });
  }

  /* ---------- Favorites ---------- */

  function getFavs() {
    try { return JSON.parse(localStorage.getItem('cbg_favs_v1') || '[]'); }
    catch (e) { return []; }
  }

  function setFavs(f) {
    try { localStorage.setItem('cbg_favs_v1', JSON.stringify(f)); } catch (e) { /* ignore */ }
  }

  function saveFavorite() {
    var favs = getFavs();
    if (favs.length >= 60) { toast('Favorite list is full (60 pages).'); return; }
    var t = document.createElement('canvas');
    render(t, THUMB, state.key, state.seed, state.level, state.lw);
    favs.unshift({
      id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      key: state.key,
      seed: state.seed,
      level: state.level,
      lw: state.lw,
      thumb: t.toDataURL('image/png')
    });
    setFavs(favs);
    renderFavorites();
    toast('Saved to favorites ❤️');
  }

  function loadFavorite(f) {
    state.key = f.key;
    state.seed = f.seed;
    state.level = f.level;
    state.lw = f.lw;
    syncControls();
    refresh();
    $('generator').scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast('Favorite loaded ✏️');
  }

  function renderFavorites() {
    var favs = getFavs();
    favGrid.innerHTML = '';
    favEmpty.hidden = favs.length > 0;
    clearFav.hidden = favs.length === 0;
    favs.forEach(function (f) {
      var d = DESIGNS[f.key];
      var card = document.createElement('div');
      card.className = 'fav-card';

      var img = document.createElement('img');
      img.src = f.thumb;
      img.alt = d.name + ' coloring page';
      img.loading = 'lazy';
      img.title = 'Open this page';
      img.addEventListener('click', function () { loadFavorite(f); });
      card.appendChild(img);

      var meta = document.createElement('div');
      meta.className = 'fav-meta';
      var name = document.createElement('span');
      name.textContent = d.emoji + ' ' + d.name;
      var printB = document.createElement('button');
      printB.type = 'button';
      printB.className = 'btn btn-mini';
      printB.textContent = 'Print';
      printB.addEventListener('click', function (ev) {
        ev.stopPropagation();
        loadFavorite(f);
        printCurrent();
      });
      var delB = document.createElement('button');
      delB.type = 'button';
      delB.className = 'btn btn-mini btn-danger';
      delB.textContent = '✕';
      delB.setAttribute('aria-label', 'Remove favorite');
      delB.addEventListener('click', function (ev) {
        ev.stopPropagation();
        setFavs(getFavs().filter(function (x) { return x.id !== f.id; }));
        renderFavorites();
      });
      meta.appendChild(name);
      meta.appendChild(printB);
      meta.appendChild(delB);
      card.appendChild(meta);
      favGrid.appendChild(card);
    });
  }

  /* ---------- Print & download ---------- */

  function printCurrent() {
    var hi = document.createElement('canvas');
    render(hi, HIRES, state.key, state.seed, state.level, state.lw);
    printImage.src = hi.toDataURL('image/png');
    var d = DESIGNS[state.key];
    $('print-title').textContent = d.emoji + ' ' + d.name + ' Coloring Page';
    $('print-sub').textContent = 'Variation ' + state.seed.toString(16).toUpperCase() + ' · ' + LEVEL_NAMES[state.level - 1];
    window.print();
  }

  function downloadPng() {
    var hi = document.createElement('canvas');
    render(hi, HIRES, state.key, state.seed, state.level, state.lw);
    var a = document.createElement('a');
    a.href = hi.toDataURL('image/png');
    a.download = 'coloring-page-' + state.key + '-' + state.seed.toString(16) + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('Downloading PNG ⬇️');
  }

  /* ---------- Init ---------- */

  function init() {
    var restored = false;
    try {
      var s = JSON.parse(localStorage.getItem('cbg_state_v1') || 'null');
      if (s && DESIGNS[s.key] && typeof s.seed === 'number' &&
          s.level >= 1 && s.level <= 3 && s.lw >= 2 && s.lw <= 6) {
        state = { key: s.key, seed: s.seed >>> 0, level: s.level, lw: s.lw };
        restored = true;
      }
    } catch (e) { /* ignore */ }
    if (!restored) state.seed = rand32();

    buildCategoryChips();
    buildDesignButtons('all');
    syncControls();
    refresh();
    renderFavorites();

    $('variation-btn').addEventListener('click', newSeed);
    $('random-btn').addEventListener('click', function () {
      var keys = Object.keys(DESIGNS);
      state.key = keys[Math.floor(Math.random() * keys.length)];
      state.seed = rand32();
      syncControls();
      refresh();
      toast('Surprise! ✨');
    });
    $('save-btn').addEventListener('click', saveFavorite);
    $('print-btn').addEventListener('click', printCurrent);
    $('download-btn').addEventListener('click', downloadPng);
    clearFav.addEventListener('click', function () {
      if (window.confirm('Remove all saved favorites?')) {
        setFavs([]);
        renderFavorites();
      }
    });
    levelSlider.addEventListener('input', function () {
      state.level = Number(levelSlider.value);
      updateOutputs();
      refresh();
    });
    lwSlider.addEventListener('input', function () {
      state.lw = Number(lwSlider.value);
      updateOutputs();
      refresh();
    });

    var yearEl = $('footer-year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    /* Dev hook: index.html#printtest populates the print sheet (no
       window.print(), which headless Chrome's --print-to-pdf replaces
       with its own print action). Lets QA verify the print path. */
    if (location.hash === '#printtest') {
      setTimeout(function () {
        var hi = document.createElement('canvas');
        render(hi, HIRES, state.key, state.seed, state.level, state.lw);
        printImage.src = hi.toDataURL('image/png');
        var d = DESIGNS[state.key];
        $('print-title').textContent = d.emoji + ' ' + d.name + ' Coloring Page';
        $('print-sub').textContent = 'Variation ' + state.seed.toString(16).toUpperCase();
      }, 300);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
