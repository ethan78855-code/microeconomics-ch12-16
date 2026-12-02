/* =========================================================
   app.js — 全站外殼：主題切換、閱讀進度條、章內目錄跟隨、KaTeX
   ========================================================= */
(function () {
  'use strict';
  const ready = fn => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  ready(() => {
    /* 主題：寫入 html[data-theme] 並記住 */
    const tg = document.getElementById('themeToggle');
    const isDark = () => {
      const r = document.documentElement;
      return r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    };
    if (tg) {
      tg.setAttribute('aria-pressed', String(isDark()));
      tg.addEventListener('click', () => {
        const next = isDark() ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem('theme', next); } catch (e) { /* 無痕模式 */ }
        tg.setAttribute('aria-pressed', String(next === 'dark'));
      });
    }

    /* 閱讀進度＋目錄跟隨 */
    const bar = document.querySelector('.progress__bar'), prog = document.querySelector('.progress');
    const links = Array.from(document.querySelectorAll('.toc a[href^="#"]'));
    const secs = links.map(a => document.getElementById(a.getAttribute('href').slice(1)));
    let cur = null, ticking = false;
    function setCur(i) {
      if (i === cur) return;
      cur = i;
      links.forEach((a, k) => { if (k === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      const a = links[i], ol = a && a.closest('ol');
      if (ol && ol.scrollWidth > ol.clientWidth) ol.scrollTo({ left: Math.max(0, a.parentElement.offsetLeft - 16), behavior: reduced() ? 'auto' : 'smooth' });
    }
    function update() {
      ticking = false;
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
      if (bar) bar.style.setProperty('--p', p.toFixed(4));
      if (prog) prog.setAttribute('aria-valuenow', String(Math.round(p * 100)));
      if (links.length) {
        let k = -1;
        const line = window.innerHeight * 0.32;
        secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= line) k = i; });
        if (k < 0) { links.forEach(a => a.removeAttribute('aria-current')); cur = null; } else setCur(k);
      }
    }
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();

    /* 黏在側欄的圖卡：比可視高度還高就不黏（econ.css .split__fig.is-tall） */
    const stickies = Array.from(document.querySelectorAll('.split__fig'));
    function fitSticky() {
      stickies.forEach(f => {
        const top = parseFloat(getComputedStyle(f).top);
        const room = window.innerHeight - (isFinite(top) ? top : 0) - 12;
        f.classList.toggle('is-tall', f.offsetHeight > room);
      });
    }
    if (stickies.length) {
      fitSticky();
      window.addEventListener('resize', fitSticky);
      if ('ResizeObserver' in window) { const ro = new ResizeObserver(fitSticky); stickies.forEach(f => ro.observe(f)); }
    }

    /* 內文數學式 */
    if (window.CORE) window.CORE.renderMath(document.querySelector('main'));
  });
})();
