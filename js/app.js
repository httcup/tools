/* 小胡的工具箱 · 首页交互
   搜索过滤、分类筛选、收藏、主题切换。无第三方请求。 */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var STORE = 'localtools:stars';
  var state = { q: '', cat: 'all' };

  /* ---------- 后台排序：/admin/ 发布的配置，或本机未发布的草稿 ---------- */
  function orderCats() {
    try {
      var raw = localStorage.getItem('toolkit:order-draft');
      if (raw) {
        var d = JSON.parse(raw);
        if (Array.isArray(d) && d.length && d[0].tools) return d;
      }
    } catch (e) { /* 坏草稿不影响首页 */ }
    /* 只有 /admin/ 发布过配置才接管首页顺序；否则沿用 index.html 原有顺序 */
    return window.TOOLKIT_ORDER_V1 ? (window.SIDEBAR_CATS || []) : [];
  }

  function applyOrder() {
    var data = orderCats();
    if (!data.length) return;
    var chips = document.querySelector('.chips');
    var secs = $$('section.cat[data-cat]');
    var container = secs.length ? secs[0].parentNode : null;
    /* 按 slug 建池再依次取用：同一个 slug 可能在两个分类里各有一张卡片 */
    var pool = {};
    $$('li[data-slug]').forEach(function (li) {
      (pool[li.dataset.slug] = pool[li.dataset.slug] || []).push(li);
    });

    data.forEach(function (c) {
      var list = c.tools || [];
      var sec = document.querySelector('section.cat[data-cat="' + c.cat + '"]');
      var grid = sec && sec.querySelector('ul.grid');
      list.forEach(function (t) {
        var li = (pool[t.slug] || []).shift();
        if (!li) return;
        li.dataset.cat = c.cat;
        if (grid) grid.appendChild(li);
      });
      if (sec) {
        var num = sec.querySelector('.num');
        if (num) num.textContent = list.length + ' 个';
        if (container) container.appendChild(sec);
      }
      var chip = chips && chips.querySelector('.chip[data-cat="' + c.cat + '"]');
      if (chip) {
        var b = chip.querySelector('b');
        if (b) b.textContent = String(list.length);
        chips.appendChild(chip);
      }
    });

    var all = chips && chips.querySelector('.chip[data-cat="all"]');
    if (all && chips.firstChild) chips.insertBefore(all, chips.firstChild);
    var fav = document.getElementById('favs');
    if (fav && container && container.firstChild) container.insertBefore(fav, container.firstChild);
  }
  applyOrder();

  var items = $$('li[data-slug]');
  var sections = $$('section.cat[data-cat]');
  var countEl = $('#count');
  var emptyEl = $('#empty');
  var searchEl = $('#q');

  /* ---------- 收藏 ---------- */
  function readStars() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORE) || '[]');
      return Array.isArray(raw) ? raw.filter(function (s) { return typeof s === 'string'; }) : [];
    } catch (e) { return []; }
  }
  function writeStars(list) {
    try { localStorage.setItem(STORE, JSON.stringify(list)); } catch (e) { /* 隐私模式下忽略 */ }
  }

  var stars = readStars();
  var favSection = $('#favs');
  var favGrid = $('#fav-grid');

  function syncStars() {
    $$('.star').forEach(function (btn) {
      var on = stars.indexOf(btn.dataset.star) !== -1;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderFavs();
  }

  function renderFavs() {
    if (!favSection || !favGrid) return;
    favGrid.innerHTML = '';
    var list = stars.map(function (slug) {
      return $('li[data-slug="' + slug + '"]');
    }).filter(Boolean);

    list.forEach(function (li) {
      var clone = li.cloneNode(true);
      clone.classList.remove('is-hidden');
      favGrid.appendChild(clone);
    });
    bindStars(favGrid);

    favSection.hidden = list.length === 0;
    var label = $('#fav-count');
    if (label) label.textContent = list.length ? list.length + ' 个' : '';
  }

  function bindStars(scope) {
    $$('.star', scope).forEach(function (btn) {
      if (btn.dataset.bound === '1') return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var slug = btn.dataset.star;
        var i = stars.indexOf(slug);
        if (i === -1) stars.push(slug); else stars.splice(i, 1);
        writeStars(stars);
        syncStars();
      });
    });
  }

  /* ---------- 过滤 ---------- */
  /* 搜索始终在全站范围内进行，不受当前分类筛选影响 */

  function apply() {
    var terms = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var shown = 0;

    items.forEach(function (li) {
      /* 有搜索词时全站搜索；无搜索词时按分类筛选 */
      var byCat = terms.length || state.cat === 'all' || li.dataset.cat === state.cat;
      var key = li.dataset.key || '';
      var byText = terms.every(function (t) { return key.indexOf(t) !== -1; });
      var ok = byCat && byText;
      li.classList.toggle('is-hidden', !ok);
      if (ok) shown += 1;
    });

    sections.forEach(function (sec) {
      var any = $$('li[data-slug]', sec).some(function (li) {
        return !li.classList.contains('is-hidden');
      });
      sec.classList.toggle('is-hidden', !any);
    });

    if (countEl) countEl.textContent = String(shown);
    if (emptyEl) emptyEl.classList.toggle('show', shown === 0);
  }

  $$('.chip[data-cat]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      state.cat = chip.dataset.cat;
      $$('.chip[data-cat]').forEach(function (c) {
        c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
      });
      apply();
      chip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      if (window.scrollY > 260) window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  /* ---------- 分类 chips 滚动箭头 ---------- */
  (function () {
    var wrap = document.querySelector('.chips-wrap');
    var box = document.querySelector('.chips');
    if (!wrap || !box) return;
    var prev = wrap.querySelector('.chip-nav.prev');
    var next = wrap.querySelector('.chip-nav.next');
    function sync() {
      var max = box.scrollWidth - box.clientWidth;
      var left = box.scrollLeft;
      wrap.classList.toggle('can-left', left > 2);
      wrap.classList.toggle('can-right', left < max - 2);
      if (prev) prev.hidden = left <= 2;
      if (next) next.hidden = left >= max - 2;
    }
    function page(dir) {
      box.scrollBy({ left: dir * Math.max(240, box.clientWidth * 0.7), behavior: 'smooth' });
    }
    if (prev) prev.addEventListener('click', function () { page(-1); });
    if (next) next.addEventListener('click', function () { page(1); });
    box.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    sync();
  })();

  if (searchEl) {
    searchEl.addEventListener('input', function () {
      state.q = searchEl.value;
      apply();
    });
    searchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        searchEl.value = '';
        state.q = '';
        apply();
        searchEl.blur();
      }
    });
  }

  var resetBtn = $('#reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      state.q = '';
      state.cat = 'all';
      if (searchEl) searchEl.value = '';
      $$('.chip[data-cat]').forEach(function (c) {
        c.setAttribute('aria-pressed', c.dataset.cat === 'all' ? 'true' : 'false');
      });
      apply();
    });
  }

  /* / 聚焦搜索框 */
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || !searchEl || document.activeElement === searchEl) return;
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    e.preventDefault();
    searchEl.focus();
    searchEl.select();
  });

  /* ---------- 主题 ---------- */
  var themeBtn = $('#theme');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) { /* 忽略 */ }
    });
  }

  bindStars(document);
  syncStars();
  apply();
})();
