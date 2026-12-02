/* =========================================================
   core.js — 「拉拉看」互動圖的共用骨架
   - plot()：以容器真實像素寬度畫 SVG（手機上字不會縮小）、座標框、曲線、面積、圖樣、可拖曳黃點
   - slider / seg / btn / readouts / legend / task：圖卡控制區（class 對應 design/DESIGN.md §7）
   - quiz() / predict()：章末小測驗、先猜再玩
   顏色全部來自 css/style.css 的 class 與 CSS 變數，深淺色自動切換
   ========================================================= */
window.CORE = (function () {
  'use strict';
  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(mq && mq.matches);
  let uid = 0;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const noScroll = e => { if (e.cancelable) e.preventDefault(); };
  const MINUS = '−';

  /* ---------- 數字格式（負號一律 U+2212） ---------- */
  const fixMinus = s => String(s).replace(/-/g, MINUS);
  const fmt = {
    f(v, d = 2) {
      if (v === Infinity) return '∞';
      if (v === -Infinity) return MINUS + '∞';
      if (!isFinite(v)) return '—';
      return fixMinus((Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v).toFixed(d));
    },
    t(v, d = 2) {
      if (!isFinite(v)) return fmt.f(v, d);
      let s = (+v).toFixed(d);
      if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
      if (s === '-0') s = '0';
      return fixMinus(s);
    },
    n(v, d = 0) {                 // 千分位
      if (!isFinite(v)) return fmt.f(v, d);
      const r = Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v;
      const parts = Math.abs(r).toFixed(d).split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return (r < 0 ? MINUS : '') + parts.join('.');
    },
    pct(v, d = 0) { return isFinite(v) ? fixMinus((v * 100).toFixed(d)) + '%' : '—'; },
    sgn(v, d = 1) { return isFinite(v) ? (v > 0 ? '+' : v < 0 ? MINUS : '±') + Math.abs(v).toFixed(d) : '—'; }
  };

  /* ---------- DOM 小工具 ---------- */
  function h(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }

  /* ---------- KaTeX ---------- */
  function tex(el, src, display) {
    if (!el) return;
    if (window.katex) { try { window.katex.render(src, el, { throwOnError: false, displayMode: !!display }); return; } catch (e) { /* fall through */ } }
    el.textContent = src;
  }
  function renderMath(root) {
    if (!window.renderMathInElement || !root) return;
    window.renderMathInElement(root, {
      delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }, { left: '$', right: '$', display: false }],
      throwOnError: false, ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'svg']
    });
  }

  /* ---------- 工具提示（全頁共用一個；只是加分，資訊都另有讀數） ---------- */
  let tipEl = null;
  function tipNode() {
    if (!tipEl) { tipEl = h('div', 'tooltip'); tipEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(tipEl); }
    return tipEl;
  }
  function showTip(evt, title, rows) {
    const el = tipNode();
    el.textContent = '';
    if (title) el.appendChild(h('div', 'tooltip__title', title));
    (rows || []).forEach(r => {
      const row = h('div', 'tooltip__row');
      row.append(h('span', 'tooltip__label', r.label || ''), h('span', 'tooltip__value', r.value));
      el.appendChild(row);
    });
    el.classList.add('is-visible');
    let x = evt.clientX, y = evt.clientY;
    if (x == null && evt.target && evt.target.getBoundingClientRect) { const b = evt.target.getBoundingClientRect(); x = b.left + b.width / 2; y = b.top; }
    const w = el.offsetWidth, hh = el.offsetHeight;
    let left = x + 14, top = y - hh - 14;
    if (left + w > window.innerWidth - 8) left = x - w - 14;
    if (left < 8) left = 8;
    if (top < 8) top = y + 22;
    el.style.left = left + 'px'; el.style.top = top + 'px';
  }
  function hideTip() { if (tipEl) tipEl.classList.remove('is-visible'); }
  document.addEventListener('pointerdown', e => { if (!e.target.closest || !e.target.closest('.has-tip')) hideTip(); }, { passive: true });
  window.addEventListener('scroll', hideTip, { passive: true });

  /* ---------- 使用者碰過這張圖：呼吸圈與「拖曳黃點」提示淡出 ---------- */
  function touch(node) {
    const fig = node && node.closest ? node.closest('.fig') : null;
    if (!fig || fig.dataset.touched) return;
    fig.dataset.touched = '1';
    fig.querySelectorAll('svg.econ').forEach(s => s.classList.add('is-touched'));
    const hint = fig.querySelector('.fig__hint');
    if (hint) hint.classList.add('is-done');
  }
  function busy(node, on) {
    const fig = node && node.closest ? node.closest('.fig') : null;
    const r = fig && fig.querySelector('.fig__readouts');
    if (r) r.setAttribute('aria-busy', on ? 'true' : 'false');
  }

  /* =========================================================
     plot(el, opts, draw)
     opts: { label, aspect(高/寬), aspectNarrow, minH, maxH, minW, margin, marginNarrow }
     draw(api) 每次重畫都會呼叫；先 api.frame({...}) 建座標
     ========================================================= */
  function plot(el, opts, draw) {
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) { console.warn('missing plot container', opts && opts.label); return { render() {}, desc() {} }; }
    const o = Object.assign({ aspect: 0.7, aspectNarrow: 0.92, minH: 200, maxH: 540,
      margin: { t: 30, r: 24, b: 48, l: 56 }, marginNarrow: { t: 28, r: 14, b: 44, l: 46 } }, opts);
    const id = ++uid;
    const svg = d3.select(el).append('svg').attr('class', 'econ').attr('role', 'img').attr('focusable', 'false');
    if (o.label) svg.attr('aria-label', o.label);
    const descEl = svg.append('desc').attr('id', 'svgd' + id);
    svg.attr('aria-describedby', 'svgd' + id);
    const defs = svg.append('defs');
    const g = svg.append('g');
    const api = { el, svg, g, defs, o, id, handles: new Map(), drag: null, L: {}, tags: [] };
    const patId = k => `pat-${k}-${id}`;
    api.patUrl = k => `url(#${patId(k)})`;
    api.desc = text => { descEl.text(text); };

    function addPatterns() {
      const lines = (k, rot, cls) => {
        const p = defs.append('pattern').attr('id', patId(k)).attr('width', 8).attr('height', 8)
          .attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', `rotate(${rot})`);
        p.append('line').attr('class', 'pat-line ' + cls).attr('x1', 0).attr('y1', 0).attr('x2', 0).attr('y2', 8);
      };
      lines('dwl', 45, 'pat-line--dwl');
      lines('lost', -45, 'pat-line--lost');
      lines('cost', 45, 'pat-line--cost');
      const t = defs.append('pattern').attr('id', patId('tax')).attr('width', 9).attr('height', 9).attr('patternUnits', 'userSpaceOnUse');
      t.append('circle').attr('class', 'pat-dot--tax').attr('cx', 2).attr('cy', 2).attr('r', 1.2);
      t.append('circle').attr('class', 'pat-dot--tax').attr('cx', 6.5).attr('cy', 6.5).attr('r', 1.2);
    }

    api.render = function () {
      const cs = getComputedStyle(el);
      const inner = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      const W = Math.max(o.minW || 240, Math.round(inner > 0 ? inner : 560));
      const narrow = W < 480;
      const asp = narrow ? Math.max(o.aspect, o.aspectNarrow) : o.aspect;
      const H = clamp(Math.round(W * asp), o.minH, o.maxH);
      const m = Object.assign({}, o.margin, W < 520 ? o.marginNarrow : {});
      const act = document.activeElement;
      const hid = act && el.contains(act) && act.getAttribute ? act.getAttribute('data-hid') : null;
      svg.attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H);
      g.selectAll('*').remove();
      defs.selectAll('*').remove();
      addPatterns();
      g.attr('transform', `translate(${m.l},${m.t})`);
      Object.assign(api, { W, H, m, narrow, mobile: W < 520, w: W - m.l - m.r, h: H - m.t - m.b });
      api.handles.clear();
      api.tags = [];
      api.items = [];
      api.x = api.y = null;
      draw(api);
      knockTicks();
      declutter();
      if (hid) { const n = el.querySelector(`[data-hid="${hid}"]`); if (n) n.focus({ preventScroll: true }); }
    };

    // 縱軸刻度（或 f.yPad 指定的最寬軸上標籤）放不下時，把左邊距加大，字才不會被切掉
    function fitLeft(f) {
      const ky = api.narrow ? Math.max(2, Math.ceil((f.yTicks || 5) / 2)) : (f.yTicks || 5);
      const yt = f.hideYTicks ? [] : f.yTickValues || (f.yType === 'log' ? [] : d3.scaleLinear().domain(f.y).ticks(ky));
      const yf = f.yFormat || (v => fmt.t(v, 2));
      let need = 0;
      if (yt.length) {
        const probe = g.append('g').attr('class', 'axis axis--y').append('g').attr('class', 'tick');
        yt.forEach(v => { need = Math.max(need, probe.append('text').text(yf(v)).node().getComputedTextLength() + 11); });
        probe.node().parentNode.remove();
      }
      if (f.yPad) {
        const t = g.append('text').attr('class', 'lbl lbl--tag').text(f.yPad);
        need = Math.max(need, t.node().getComputedTextLength() + 9);
        t.remove();
      }
      need = Math.ceil(need + 4);
      if (need > api.m.l) {
        api.w -= need - api.m.l;
        api.m.l = need;
        g.attr('transform', `translate(${api.m.l},${api.m.t})`);
      }
    }

    /* ----- 座標框 ----- */
    api.frame = function (f) {
      fitLeft(f);
      const { w, h } = api;
      const x = (f.xType === 'log' ? d3.scaleLog() : d3.scaleLinear()).domain(f.x).range([0, w]);
      const y = (f.yType === 'log' ? d3.scaleLog() : d3.scaleLinear()).domain(f.y).range([h, 0]);
      api.x = x; api.y = y;
      const cid = 'clip' + id;
      defs.append('clipPath').attr('id', cid).append('rect').attr('x', -3).attr('y', -3).attr('width', w + 6).attr('height', h + 6);
      const L = api.L = {};
      ['grid', 'areas', 'guides', 'curves', 'axes', 'points', 'labels', 'handles'].forEach(k => { L[k] = g.append('g').attr('class', 'layer-' + k); });
      ['areas', 'guides', 'curves'].forEach(k => L[k].attr('clip-path', `url(#${cid})`));
      const half = n => (api.narrow ? Math.max(2, Math.ceil(n / 2)) : n);
      const kx = half(f.xTicks || 5), ky = half(f.yTicks || 5);
      const gy = f.gridY || (f.yType === 'log' ? [] : y.ticks(ky));
      if (f.grid !== false) {
        L.grid.selectAll('line').data(gy.filter(v => Math.abs(y(v) - h) > 1)).join('line')
          .attr('class', 'gridline').attr('x1', 0).attr('x2', w).attr('y1', d => y(d)).attr('y2', d => y(d));
        if (f.gridX) L.grid.selectAll('line.gx').data(f.gridX).join('line')
          .attr('class', 'gridline gx').attr('y1', 0).attr('y2', h).attr('x1', d => x(d)).attr('x2', d => x(d));
      }
      const xt = f.xTickValues || (f.xType === 'log' ? [] : x.ticks(kx));
      const yt = f.yTickValues || (f.yType === 'log' ? [] : y.ticks(ky));
      const xf = f.xFormat || (v => fmt.t(v, 2)), yf = f.yFormat || (v => fmt.t(v, 2));
      L.axes.append('g').attr('class', 'axis axis--x').attr('transform', `translate(0,${h})`)
        .call(d3.axisBottom(x).tickValues(f.hideXTicks ? [] : xt).tickFormat(xf).tickSizeOuter(0).tickSize(5).tickPadding(6));
      L.axes.append('g').attr('class', 'axis axis--y')
        .call(d3.axisLeft(y).tickValues(f.hideYTicks ? [] : yt).tickFormat(yf).tickSizeOuter(0).tickSize(5).tickPadding(6));
      if (f.xLabel) L.axes.append('text').attr('class', 'lbl lbl--axis').attr('x', w + Math.min(api.m.r, 8)).attr('y', h + api.m.b - 6)
        .attr('text-anchor', 'end').text(f.xLabel);
      if (f.yLabel) L.axes.append('text').attr('class', 'lbl lbl--axis').attr('x', 6).attr('y', -12)
        .attr('text-anchor', 'start').text(f.yLabel);
      return { x, y };
    };

    const X = v => api.x(v), Y = v => api.y(v);
    const ok = p => p && isFinite(p[0]) && isFinite(p[1]);
    const lineGen = () => d3.line().defined(ok).x(d => X(d[0])).y(d => Y(d[1]));
    api.X = X; api.Y = Y;

    /* ----- 曲線 ----- */
    api.path = (pts, op = {}) => api.L[op.layer || 'curves'].append('path').attr('class', 'curve ' + (op.cls || '')).attr('d', lineGen()(pts));
    api.fn = function (f, op = {}) {     // y = f(x)
      const d = api.x.domain(), x0 = op.x0 != null ? op.x0 : d[0], x1 = op.x1 != null ? op.x1 : d[1], n = op.n || 200;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const xv = op.logX ? x0 * Math.pow(x1 / x0, t) : x0 + (x1 - x0) * t;
        pts.push([xv, f(xv)]);
      }
      return api.path(pts, op);
    };
    api.fnY = function (f, op = {}) {    // x = f(y)
      const d = api.y.domain(), y0 = op.y0 != null ? op.y0 : d[0], y1 = op.y1 != null ? op.y1 : d[1], n = op.n || 200;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const yv = op.logY ? y0 * Math.pow(y1 / y0, t) : y0 + (y1 - y0) * t;
        pts.push([f(yv), yv]);
      }
      return api.path(pts, op);
    };
    api.seg = (x1, y1, x2, y2, op = {}) => api.L[op.layer || 'curves'].append('line').attr('class', op.raw ? op.cls : 'curve ' + (op.cls || ''))
      .attr('x1', X(x1)).attr('y1', Y(y1)).attr('x2', X(x2)).attr('y2', Y(y2));
    api.hline = (yv, op = {}) => api.L[op.layer || 'guides'].append('line').attr('class', op.cls || 'guide')
      .attr('x1', X(op.x0 != null ? op.x0 : api.x.domain()[0])).attr('x2', X(op.x1 != null ? op.x1 : api.x.domain()[1])).attr('y1', Y(yv)).attr('y2', Y(yv));
    api.vline = (xv, op = {}) => api.L[op.layer || 'guides'].append('line').attr('class', op.cls || 'guide')
      .attr('x1', X(xv)).attr('x2', X(xv)).attr('y1', Y(op.y0 != null ? op.y0 : api.y.domain()[0])).attr('y2', Y(op.y1 != null ? op.y1 : api.y.domain()[1]));

    /* ----- 面積（可加圖樣 pat: 'dwl' | 'tax' | 'lost' | 'cost'） ----- */
    function attachTip(sel, tip) {
      if (!tip) return sel;
      sel.classed('has-tip', true)
        .on('pointerenter pointermove', evt => { if (api.drag) return; const t = typeof tip === 'function' ? tip() : tip; showTip(evt, t.title, t.rows); })
        .on('pointerleave', evt => { if (evt.pointerType !== 'touch') hideTip(); });
      return sel;
    }
    api.poly = function (pts, op = {}) {
      const good = pts.filter(ok);
      if (good.length < 3) return null;
      const d = 'M' + good.map(p => X(p[0]).toFixed(2) + ',' + Y(p[1]).toFixed(2)).join('L') + 'Z';
      const layer = api.L[op.layer || 'areas'];
      const sel = layer.append('path').attr('class', 'area ' + (op.cls || '')).attr('d', d);
      if (op.pat) layer.append('path').attr('class', 'area-pat').attr('d', d).attr('style', `fill:${api.patUrl(op.pat)}`);
      return attachTip(sel, op.tip);
    };
    api.between = function (top, bot, x0, x1, op = {}) {
      if (!(x1 > x0)) return null;
      const n = op.n || 120, a = [], b = [];
      for (let i = 0; i < n; i++) { const xv = x0 + (x1 - x0) * i / (n - 1); a.push([xv, top(xv)]); b.push([xv, bot(xv)]); }
      return api.poly(a.concat(b.reverse()), op);
    };
    api.rect = (x0, y0, x1, y1, op = {}) => api.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], op);

    /* ----- 點、標籤 ----- */
    api.pt = function (xv, yv, op = {}) {
      if (!isFinite(xv) || !isFinite(yv)) return null;
      const r = op.r || (/pt--eq/.test(op.cls || '') ? 6.5 : 5);
      const c = api.L.points.append('circle').attr('class', 'pt ' + (op.cls || '')).attr('cx', X(xv)).attr('cy', Y(yv)).attr('r', r);
      if (op.tip) attachTip(api.L.points.append('circle').attr('class', 'hit').attr('cx', X(xv)).attr('cy', Y(yv)).attr('r', 16), op.tip);
      return c;
    };
    function keepInside(sel) {           // 不要讓字跑出 SVG
      const bb = sel.node().getBBox();
      const minX = -api.m.l + 2, maxX = api.w + api.m.r - 2, minY = -api.m.t + 2, maxY = api.h + api.m.b - 2;
      let dx = 0, dy = 0;
      if (bb.x + bb.width > maxX) dx = maxX - (bb.x + bb.width);
      if (bb.x + dx < minX) dx = minX - bb.x;
      if (bb.y + bb.height > maxY) dy = maxY - (bb.y + bb.height);
      if (bb.y + dy < minY) dy = minY - bb.y;
      return [dx, dy];
    }
    /* 標籤避讓：每個標籤記下幾個備選位置（預設是原位置、上下鏡射、左右鏡射；也可用 op.alt 指定），
       整張圖畫完後由 declutter() 挑第一個不壓到黃點、資料點、刻度、軸上標籤或前面標籤的位置。
       op.avoid = false：固定不動；op.clash = 'hide'：每個位置都會撞到時乾脆不顯示；
       op.short：每個位置都會撞到時，改用這段短字再找一次（例如「壞結果 W₁」→「W₁」）；
       op.avoidY：[縱軸值…]，這個標籤也不要壓在這幾條水平線上（例如可以拖的價格線） */
    const flipA = a => (a === 'start' ? 'end' : a === 'end' ? 'start' : a);
    const aShift = (a, w) => (a === 'end' ? w : a === 'middle' ? w / 2 : 0);
    function candidates(op, base) {
      if (op.alt) return [base].concat(op.alt.map(c => Object.assign({}, base, c)));
      const { dx, dy, anchor } = base, c = [base];
      if (dy) c.push({ dx, dy: -dy, anchor });
      if (dx) c.push({ dx: -dx, dy, anchor: flipA(anchor) });
      if (dx && dy) c.push({ dx: -dx, dy: -dy, anchor: flipA(anchor) });
      return c;
    }
    function register(node, kind, cands, op, recand) {
      if (op.avoid === false || !node) return;
      api.items.push({ node, kind, cands, hide: op.clash === 'hide', short: op.short, recand, avoidY: op.avoidY });
    }
    api.lbl = function (xv, yv, text, op = {}) {
      if (!isFinite(xv) || !isFinite(yv)) return null;
      const t = api.L.labels.append('text').attr('class', 'lbl ' + (op.cls || ''))
        .attr('x', X(xv) + (op.dx || 0)).attr('y', Y(yv) + (op.dy || 0))
        .attr('text-anchor', op.anchor || 'start').attr('dominant-baseline', op.baseline || 'middle').text(text);
      if (op.clamp !== false) { const [dx, dy] = keepInside(t); if (dx || dy) t.attr('x', +t.attr('x') + dx).attr('y', +t.attr('y') + dy); }
      const base = { dx: op.dx || 0, dy: op.dy || 0, anchor: op.anchor || 'start' };
      register(t.node(), 'text', candidates(op, base).map(c => ({
        x: (c.xv != null ? X(c.xv) : X(xv)) + c.dx, y: (c.yv != null ? Y(c.yv) : Y(yv)) + c.dy, anchor: c.anchor })), op);
      return t;
    };
    // 曲線名稱：墨色字＋前面一小段同樣式的線（顏色只在線上，不在字上）
    api.tag = function (xv, yv, text, ccls, op = {}) {
      if (!isFinite(xv) || !isFinite(yv)) return null;
      const gg = api.L.labels.append('g').attr('class', 'ctag');
      gg.append('line').attr('class', 'curve ctag__key ' + ccls).attr('x1', 0).attr('x2', 14).attr('y1', 0).attr('y2', 0);
      const t = gg.append('text').attr('class', 'lbl lbl--curve').attr('x', 19).attr('y', 0).attr('dominant-baseline', 'middle').text(text);
      const tw0 = 19 + t.node().getComputedTextLength();
      const place = (c, tw = tw0) => {
        let px = (c.xv != null ? X(c.xv) : X(xv)) + (c.dx || 0), py = (c.yv != null ? Y(c.yv) : Y(yv)) + (c.dy || 0);
        if (c.anchor === 'end') px -= tw; else if (c.anchor === 'middle') px -= tw / 2;
        return { x: clamp(px, -api.m.l + 2, api.w + api.m.r - tw - 2), y: clamp(py, -api.m.t + 9, api.h + api.m.b - 9) };
      };
      const base = { dx: op.dx || 0, dy: op.dy || 0, anchor: op.anchor || 'start' };
      const p0 = place(base);
      gg.attr('transform', `translate(${p0.x.toFixed(1)},${p0.y.toFixed(1)})`);
      // 換成短字時字寬變了，靠右對齊的位置要用新字寬重算
      register(gg.node(), 'tag', candidates(op, base).map(c => place(c)), op, tw => candidates(op, base).map(c => place(c, tw)));
      return gg;
    };
    // 從點畫點線到兩軸
    api.guide = function (xv, yv, op = {}) {
      if (!isFinite(xv) || !isFinite(yv)) return;
      const y0 = api.y.domain()[0], x0 = api.x.domain()[0];
      if (op.toX !== false) api.L.guides.append('line').attr('class', 'guide').attr('x1', X(xv)).attr('x2', X(xv)).attr('y1', Y(yv)).attr('y2', Y(y0));
      if (op.toY !== false) api.L.guides.append('line').attr('class', 'guide').attr('x1', X(x0)).attr('x2', X(xv)).attr('y1', Y(yv)).attr('y2', Y(yv));
      if (op.xTag) api.axisTag('x', xv, op.xTag);
      if (op.yTag) api.axisTag('y', yv, op.yTag);
    };
    // 軸上的動態關鍵值（跟著拖曳移動；會把撞到的一般刻度藏起來）
    api.axisTag = function (axis, v, text) {
      if (!isFinite(v)) return;
      const t = api.L.labels.append('text').attr('class', 'lbl lbl--tag').text(text);
      const tw = t.node().getComputedTextLength();
      if (axis === 'x') {
        t.attr('y', api.h + 8).attr('text-anchor', 'middle').attr('dominant-baseline', 'hanging');
        api.L.labels.append('line').attr('class', 'tag-tick').attr('x1', X(v)).attr('x2', X(v)).attr('y1', api.h).attr('y2', api.h + 5);
        api.tags.push({ axis, at: X(v), px: X(v), w: tw, node: t });
      } else {
        t.attr('x', -9).attr('text-anchor', 'end').attr('dominant-baseline', 'middle');
        api.L.labels.append('line').attr('class', 'tag-tick').attr('x1', -5).attr('x2', 0).attr('y1', Y(v)).attr('y2', Y(v));
        api.tags.push({ axis, at: Y(v), px: Y(v), w: tw, node: t });
      }
      layoutTags(axis);
    };
    // 同一軸上的動態標籤依數值順序排開（橫軸字與字至少隔 8px、縱軸中心至少隔 17px），而且整段留在 SVG 裡
    function layoutTags(axis) {
      const list = api.tags.filter(a => a.axis === axis).sort((a, b) => a.at - b.at);
      const gap = (a, b) => (axis === 'x' ? (a.w + b.w) / 2 + 8 : 17);
      const lo = a => (axis === 'x' ? -api.m.l + 2 + a.w / 2 : -api.m.t + 8);
      const hi = a => (axis === 'x' ? api.w + api.m.r - 2 - a.w / 2 : api.h + api.m.b - 8);
      list.forEach(a => { a.px = clamp(a.at, lo(a), hi(a)); });
      for (let i = 1; i < list.length; i++) list[i].px = Math.max(list[i].px, list[i - 1].px + gap(list[i - 1], list[i]));
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].px = Math.min(list[i].px, i === list.length - 1 ? hi(list[i]) : list[i + 1].px - gap(list[i], list[i + 1]));
      }
      list.forEach(a => a.node.attr(axis === 'x' ? 'x' : 'y', a.px.toFixed(1)));
    }
    // 動態標籤附近的一般刻度藏起來：橫軸兩段文字之間不到 12px、縱軸中心相距不到 17px；
    // 黃點剛好停在刻度字上（例如拖到原點）時，那個刻度字也藏起來，免得只露出半個
    function knockTicks() {
      if (!api.x) return;
      const xs = api.tags.filter(t => t.axis === 'x'), ys = api.tags.filter(t => t.axis === 'y');
      const hs = [];
      api.handles.forEach(s => {
        const r = (s.r || 10) + 3, px = X(s.x), py = Y(s.y);
        if (isFinite(px) && isFinite(py)) hs.push({ l: px - r, r: px + r, t: py - r, b: py + r });
      });
      const under = (l, t, w, hh) => hs.some(o => Math.min(o.r, l + w) > Math.max(o.l, l) && Math.min(o.b, t + hh) > Math.max(o.t, t));
      const box = n => { try { return n ? n.getBBox() : null; } catch (e) { return null; } };
      api.g.selectAll('.axis--x .tick').each(function (d) {
        const px = api.x(d), tx = this.querySelector('text'), tw = tx ? tx.getComputedTextLength() : 0;
        const r = hs.length && box(tx);
        if (xs.some(t => Math.abs(t.px - px) < (t.w + tw) / 2 + 12) || (r && under(px + r.x, api.h + r.y, r.width, r.height))) d3.select(this).classed('is-knocked', true);
      });
      api.g.selectAll('.axis--y .tick').each(function (d) {
        const py = api.y(d), r = hs.length && box(this.querySelector('text'));
        if (ys.some(t => Math.abs(t.px - py) < 17) || (r && under(r.x, py + r.y, r.width, r.height))) d3.select(this).classed('is-knocked', true);
      });
    }
    function declutter() {
      const items = api.items;
      if (!items.length || !api.x) return;
      const { w, h, m } = api;
      const bound = { l: -m.l + 2, r: w + m.r - 2, t: -m.t + 2, b: h + m.b - 2 };
      const bx = (x, y, bw, bh) => ({ l: x, t: y, r: x + bw, b: y + bh });
      const bb = n => { try { const r = n.getBBox(); return r && r.width ? r : null; } catch (e) { return null; } };
      const shiftOf = n => { const mm = /translate\(\s*([-\d.e]+)[ ,]+([-\d.e]+)/.exec(n.getAttribute('transform') || ''); return mm ? [+mm[1], +mm[2]] : [0, 0]; };
      const mine = new Set(items.map(it => it.node));
      const obs = [];
      // 先把所有東西量一次（之後只做算術，最後才一起改位置）
      api.handles.forEach(s => {
        const r = (s.r || 10) + 3, px = X(s.x), py = Y(s.y);
        if (isFinite(px) && isFinite(py)) obs.push(bx(px - r, py - r, 2 * r, 2 * r));
      });
      api.L.points.selectAll('circle.pt').each(function () {
        const r = +this.getAttribute('r') + 2, cx = +this.getAttribute('cx'), cy = +this.getAttribute('cy');
        obs.push(bx(cx - r, cy - r, 2 * r, 2 * r));
      });
      g.selectAll('.axis--x .tick:not(.is-knocked) text').each(function (d) { const r = bb(this); if (r) obs.push(bx(api.x(d) + r.x, h + r.y, r.width, r.height)); });
      g.selectAll('.axis--y .tick:not(.is-knocked) text').each(function (d) { const r = bb(this); if (r) obs.push(bx(r.x, api.y(d) + r.y, r.width, r.height)); });
      g.selectAll('.lbl--axis').each(function () { const r = bb(this); if (r) obs.push(bx(r.x, r.y, r.width, r.height)); });
      obs.push(bx(0, h - 1, w, 2), bx(-1, 0, 2, h));      // 兩條軸線：字壓在軸線上很難讀
      api.L.labels.selectAll(':scope > text, :scope > g.ctag').each(function () {
        if (mine.has(this)) return;
        const r = bb(this);
        if (!r) return;
        const [sx, sy] = this.tagName.toLowerCase() === 'g' ? shiftOf(this) : [0, 0];
        obs.push(bx(r.x + sx, r.y + sy, r.width, r.height));
      });
      const measure = it => {
        const r = bb(it.node);
        if (!r) return null;
        if (it.kind === 'tag') return { lx: r.x, ty: r.y, w: r.width, h: r.height };
        const x0 = +it.node.getAttribute('x'), y0 = +it.node.getAttribute('y');
        return { lx: r.x - (x0 - aShift(it.node.getAttribute('text-anchor') || 'start', r.width)), ty: r.y - y0, w: r.width, h: r.height };
      };
      const meas = items.map(measure);
      // 不到半個像素的擦邊不算撞到（框本身已經多留了 1px）
      const over = (a, b) => {
        const ww = Math.min(a.r, b.r) - Math.max(a.l, b.l), hh = Math.min(a.b, b.b) - Math.max(a.t, b.t);
        return ww > 0.5 && hh > 0.5 ? ww * hh : 0;
      };
      const placed = [];
      const moves = [];
      // 依序試每個備選位置，回傳第一個完全不撞的（都會撞就回傳撞得最少的）
      const tryAll = (it, M, cands) => {
        let best = null, bestS = Infinity;
        const lines = (it.avoidY || []).map(v => Y(v)).filter(isFinite).map(py => bx(0, py - 1.5, w, 3));
        const score = box => {
          let s = 0;
          obs.forEach(o => { s += over(box, o); });
          placed.forEach(o => { s += over(box, o); });
          lines.forEach(o => { s += over(box, o); });
          return s;
        };
        for (const c of cands) {
          const x = it.kind === 'tag' ? c.x + M.lx : c.x - aShift(c.anchor, M.w) + M.lx, y = c.y + M.ty;
          let sx = 0, sy = 0;
          if (it.kind !== 'tag') {                        // 和 keepInside 一樣：整段字留在 SVG 裡
            if (x + M.w > bound.r) sx = bound.r - (x + M.w);
            if (x + sx < bound.l) sx = bound.l - x;
            if (y + M.h > bound.b) sy = bound.b - (y + M.h);
            if (y + sy < bound.t) sy = bound.t - y;
          }
          // 這個位置跨在軸線上：順便試試整段挪進圖內一點（貼著軸線內側）
          const tries = [[sx, sy]];
          const l = x + sx - 1, r = l + M.w + 2, t = y + sy - 1, b = t + M.h + 2;
          if (l < 1 && r > -1 && b > 0 && t < h) tries.push([sx + (2 - l), sy]);
          if (t < h + 1 && b > h - 1 && (t + b) / 2 < h && r > 0 && l < w) tries.push([sx, sy - (b - (h - 2))]);   // 橫軸：只挪字大半在圖內的
          for (const [ux, uy] of tries) {
            const box = bx(x + ux - 1, y + uy - 1, M.w + 2, M.h + 2);
            const s = score(box);
            if (s < bestS - 0.5) { bestS = s; best = { c, sx: ux, sy: uy, box }; }
            if (s === 0) break;
          }
          if (bestS === 0) break;
        }
        return { best, bestS };
      };
      items.forEach((it, i) => {
        const M = meas[i];
        if (!M) return;
        let { best, bestS } = tryAll(it, M, it.cands);
        if (bestS > 0 && it.short) {                      // 長字放哪都會撞：換短字再試一次，比較好才留下
          const tn = it.kind === 'tag' ? it.node.querySelector('text') : it.node;
          const long = tn.textContent;
          tn.textContent = it.short;
          const M2 = measure(it);
          const cands2 = it.kind === 'tag' && it.recand ? it.recand(19 + tn.getComputedTextLength()) : it.cands;
          const r2 = M2 ? tryAll(it, M2, cands2) : { best: null, bestS: Infinity };
          if (r2.best && r2.bestS < bestS) ({ best, bestS } = r2);
          else tn.textContent = long;
        }
        if (!best) return;
        if (it.hide && bestS > 0) { moves.push([it, null]); return; }
        moves.push([it, best]);
        placed.push(best.box);
      });
      moves.forEach(([it, b]) => {
        if (!b) { it.node.setAttribute('display', 'none'); return; }
        if (it.kind === 'tag') { it.node.setAttribute('transform', `translate(${(b.c.x + b.sx).toFixed(1)},${(b.c.y + b.sy).toFixed(1)})`); return; }
        it.node.setAttribute('x', (b.c.x + b.sx).toFixed(1));
        it.node.setAttribute('y', (b.c.y + b.sy).toFixed(1));
        it.node.setAttribute('text-anchor', b.c.anchor);
      });
    }
    // 量距離的括號（例如風險貼水、稅額）；端點加短橫
    api.bracket = function (x1, y1, x2, y2, op = {}) {
      const sh = op.shift || [0, 0];
      const a = [X(x1) + sh[0], Y(y1) + sh[1]], b = [X(x2) + sh[0], Y(y2) + sh[1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!(len > 1)) return null;
      const nx = -(b[1] - a[1]) / len * 5, ny = (b[0] - a[0]) / len * 5;
      const d = `M${a[0] + nx},${a[1] + ny}L${a[0] - nx},${a[1] - ny}M${a[0]},${a[1]}L${b[0]},${b[1]}M${b[0] + nx},${b[1] + ny}L${b[0] - nx},${b[1] - ny}`;
      const p = api.L.labels.append('path').attr('class', 'bracket ' + (op.cls || '')).attr('d', d);
      if (op.label) {
        // at：標籤放在括號的哪裡（0 = 起點、0.5 = 中點、1 = 終點）；ldy：再往下（正）或往上（負）挪幾個像素
        // alt：撞到東西時的備選 [{side, at, ldy}]，預設是括號的另一側
        const OFF = { right: [10, 0, 'start'], left: [-10, 0, 'end'], above: [0, -12, 'middle'], below: [0, 14, 'middle'] };
        const OPP = { right: 'left', left: 'right', above: 'below', below: 'above' };
        const side = op.side || 'right', k0 = op.at != null ? op.at : 0.5;
        const pos = (s, k, ldy) => {
          const o = OFF[s];
          return { x: a[0] + (b[0] - a[0]) * k + o[0], y: a[1] + (b[1] - a[1]) * k + (ldy || 0) + o[1], anchor: o[2] };
        };
        const p0 = pos(side, k0, op.ldy);
        const t = api.L.labels.append('text').attr('class', 'lbl ' + (op.lcls || 'lbl--annot'))
          .attr('x', p0.x).attr('y', p0.y).attr('text-anchor', p0.anchor).attr('dominant-baseline', 'middle').text(op.label);
        const [dx, dy] = keepInside(t); if (dx || dy) t.attr('x', +t.attr('x') + dx).attr('y', +t.attr('y') + dy);
        const alt = op.alt || [{ side: OPP[side] }];
        register(t.node(), 'text', [p0].concat(alt.map(c => pos(c.side || side, c.at != null ? c.at : k0, c.ldy != null ? c.ldy : op.ldy))), op);
      }
      return p;
    };

    /* ----- 黃點把手：svg 根節點 capture pointer，所以重畫中拖曳不會斷 ----- */
    api.handle = function (hid, xv, yv, op = {}) {
      if (!isFinite(xv) || !isFinite(yv)) return null;
      const spec = Object.assign({ id: hid, x: xv, y: yv }, op);
      api.handles.set(hid, spec);
      const px = X(xv), py = Y(yv);
      const wrap = api.L.handles.append('g').attr('class', 'handle-wrap' + (api.drag && api.drag.id === hid ? ' is-active' : ''))
        .attr('data-hid', hid).attr('tabindex', 0).attr('role', 'slider')
        .attr('aria-label', op.label || '拖曳調整').attr('transform', `translate(${px.toFixed(1)},${py.toFixed(1)})`);
      const now = op.now != null ? op.now : yv;
      wrap.attr('aria-valuenow', +(+now).toFixed(3));
      if (op.min != null) wrap.attr('aria-valuemin', op.min);
      if (op.max != null) wrap.attr('aria-valuemax', op.max);
      if (op.valueText) wrap.attr('aria-valuetext', op.valueText);
      if (!svg.classed('is-touched')) wrap.append('circle').attr('class', 'handle-ring').attr('r', 10);
      if (op.dir != null) {
        const deg = op.dir === 'x' ? 0 : op.dir === 'y' ? 90 : op.dir;
        wrap.append('path').attr('class', 'handle-arrows').attr('transform', `rotate(${deg})`)
          .attr('d', 'M-16,0 l-7,0 m3,-4 l-4,4 l4,4 M16,0 l7,0 m-3,-4 l4,4 l-4,4');
      }
      wrap.append('circle').attr('class', 'handle-hit').attr('r', 24);
      wrap.append('circle').attr('class', 'handle' + (api.drag && api.drag.id === hid ? ' is-dragging' : '')).attr('r', op.r || 10);
      // 手指按下黃點後圖會立刻重畫，原本被按到的圓點已經離開 DOM，觸控事件不會再冒泡到 svg；
      // 所以把「不要捲動頁面」直接掛在黃點的每個節點上（Android Chrome 與 iOS Safari 都需要）
      [wrap.node()].concat(wrap.selectAll('*').nodes()).forEach(n => {
        n.addEventListener('touchstart', noScroll, { passive: false });
        n.addEventListener('touchmove', noScroll, { passive: false });
      });
      wrap.on('keydown', evt => {
        const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
        if (keys.indexOf(evt.key) < 0) return;
        evt.preventDefault();
        touch(el);
        const mul = evt.shiftKey ? 10 : 1;
        if (op.keyMap) { op.keyMap(evt.key, mul); return; }
        const step = op.step || [(api.x.domain()[1] - api.x.domain()[0]) / 100, (api.y.domain()[1] - api.y.domain()[0]) / 100];
        let dx = 0, dy = 0;
        if (evt.key === 'ArrowLeft') dx = -step[0]; else if (evt.key === 'ArrowRight') dx = step[0];
        else if (evt.key === 'ArrowUp') dy = step[1]; else dy = -step[1];
        op.onDrag(spec.x + dx * mul, spec.y + dy * mul, evt);
        if (op.onEnd) op.onEnd();
      });
      return wrap;
    };
    svg.on('pointerdown.h', evt => {
      const t = evt.target.closest && evt.target.closest('[data-hid]');
      if (!t) return;
      const spec = api.handles.get(t.getAttribute('data-hid'));
      if (!spec) return;
      evt.preventDefault();
      hideTip();
      touch(el);
      busy(el, true);
      api.drag = { id: spec.id, pid: evt.pointerId };
      try { svg.node().setPointerCapture(evt.pointerId); } catch (e) { /* ignore */ }
      svg.classed('is-dragging', true);
      t.focus({ preventScroll: true });
      dragMove(evt);
    });
    // touch-action 對 SVG 子元素不一定有效：手指從黃點開始的觸控一律不讓頁面捲動
    svg.node().addEventListener('touchstart', evt => {
      if (evt.target.closest && evt.target.closest('[data-hid]')) noScroll(evt);
    }, { passive: false });
    svg.node().addEventListener('touchmove', evt => { if (api.drag) noScroll(evt); }, { passive: false });
    svg.on('pointermove.h', evt => { if (api.drag && evt.pointerId === api.drag.pid) dragMove(evt); });
    svg.on('pointerup.h pointercancel.h lostpointercapture.h', () => {
      if (!api.drag) return;
      const spec = api.handles.get(api.drag.id);
      api.drag = null;
      svg.classed('is-dragging', false);
      busy(el, false);
      if (spec && spec.onEnd) spec.onEnd();
      api.render();
    });
    function dragMove(evt) {
      const spec = api.handles.get(api.drag.id);
      if (!spec || !api.x) return;
      const [mx, my] = d3.pointer(evt, g.node());
      spec.onDrag(api.x.invert(mx), api.y.invert(my), evt);
    }

    let lastW = -1;
    if ('ResizeObserver' in window) {
      let raf = 0;
      new ResizeObserver(() => {
        const cw = el.clientWidth;
        if (Math.abs(cw - lastW) > 2) { lastW = cw; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { hideTip(); api.render(); }); }
      }).observe(el);
    }
    lastW = el.clientWidth;
    api.render();
    return api;
  }

  /* =========================================================
     控制項（DESIGN.md §7）
     ========================================================= */
  // 滑桿：{label|html, min, max, step, value, fmt, onInput, snap:[值], snapTol, full}
  function slider(parent, o) {
    const row = h('div', 'control' + (o.full ? ' control--full' : ''));
    const id = 'ctl' + (++uid);
    const lab = h('label', 'control__label');
    lab.htmlFor = id;
    if (o.html) lab.innerHTML = o.html; else lab.textContent = o.label;
    const out = h('output', 'control__value');
    out.htmlFor = id;
    const input = document.createElement('input');
    input.type = 'range'; input.id = id;
    input.min = o.min; input.max = o.max; input.step = o.step || 1; input.value = o.value;
    const show = v => {
      const s = o.fmt ? o.fmt(v) : fmt.t(v, 2);
      out.textContent = s;
      input.setAttribute('aria-valuetext', s);
      const lo = +input.min, hi = +input.max;
      input.style.setProperty('--pct', (hi > lo ? (v - lo) / (hi - lo) * 100 : 0).toFixed(1) + '%');
    };
    show(+input.value);
    input.addEventListener('input', () => {
      let v = +input.value;
      if (o.snap) o.snap.forEach(s => { if (Math.abs(v - s) <= (o.snapTol || 0)) { v = s; input.value = s; } });
      show(v);
      touch(row);
      if (o.onInput) o.onInput(v);
    });
    row.append(lab, out, input);
    parent.appendChild(row);
    return {
      row, input,
      get: () => +input.value,
      set(v, fire) { input.value = v; show(+input.value); if (fire && o.onInput) o.onInput(+input.value); },
      setRange(min, max) { input.min = min; input.max = max; show(+input.value); },
      setLabel(html) { lab.innerHTML = html; },
      disable(b) { input.disabled = !!b; row.classList.toggle('is-disabled', !!b); }
    };
  }
  // 分段切換：{title, label, options:[{value,label|html}], value, onChange, block}
  function seg(parent, o) {
    const wrap = h('div', 'seg' + (o.title || o.block ? ' seg--block' : ''));
    wrap.setAttribute('role', 'group');
    let cur = o.value;
    const btns = o.options.map(opt => {
      const b = h('button', 'seg__btn');
      b.type = 'button';
      if (opt.html) b.innerHTML = opt.html; else b.textContent = opt.label;
      b.dataset.value = opt.value;
      b.setAttribute('aria-pressed', String(String(opt.value) === String(cur)));
      b.addEventListener('click', () => { touch(wrap); api.set(opt.value, true); });
      wrap.appendChild(b);
      return b;
    });
    const api = {
      el: wrap, btns,
      get: () => cur,
      set(v, fire) {
        cur = v;
        btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === String(v))));
        if (fire && o.onChange) o.onChange(v);
      }
    };
    if (o.title) {
      const box = h('div', 'seg-row');
      const lid = 'segl' + (++uid);
      const lab = h('span', 'seg-row__label', o.title);
      lab.id = lid;
      wrap.setAttribute('aria-labelledby', lid);
      box.append(lab, wrap);
      parent.appendChild(box);
      api.row = box;
    } else {
      if (o.label) wrap.setAttribute('aria-label', o.label);
      parent.appendChild(wrap);
    }
    return api;
  }
  function btn(parent, o) {
    const b = h('button', 'btn ' + (o.cls || 'btn--ghost') + (o.sm === false ? '' : ' btn--sm'));
    b.type = 'button';
    if (o.html) b.innerHTML = o.html; else b.textContent = o.label;
    b.addEventListener('click', e => { touch(b); o.onClick(e); });
    parent.appendChild(b);
    return b;
  }
  function actions(parent) { const r = h('div', 'fig__actions'); parent.appendChild(r); return r; }
  function check(parent, o) {
    const lab = h('label', 'check');
    const input = document.createElement('input');
    input.type = 'checkbox'; input.checked = !!o.value;
    input.addEventListener('change', () => { touch(lab); o.onChange(input.checked); });
    lab.append(input, document.createTextNode(' ' + o.label));
    parent.appendChild(lab);
    return { el: lab, input, get: () => input.checked, set(v) { input.checked = !!v; } };
  }

  // 讀數：items [{key, label|html, hl}]
  function readouts(parent, items) {
    parent.setAttribute('aria-live', 'polite');
    const map = {};
    items.forEach(it => {
      const box = h('div', 'readout' + (it.hl ? ' readout--hl' : ''));
      const lab = h('span', 'readout__label');
      if (it.html) lab.innerHTML = it.html; else lab.textContent = it.label;
      const val = h('span', 'readout__value', '—');
      box.append(lab, val);
      parent.appendChild(box);
      map[it.key] = { box, val, delta: null };
    });
    return {
      set(key, text, unit) {
        const m = map[key]; if (!m) return;
        m.val.textContent = text;
        if (unit) m.val.appendChild(h('span', 'readout__unit', unit));
      },
      badge(key, text, kind) {        // text 可以是「文字」、[文字, 種類] 或 [[文字, 種類], ...]
        const m = map[key]; if (!m) return;
        const list = !Array.isArray(text) ? [[text, kind]] : Array.isArray(text[0]) ? text : [text];
        m.val.innerHTML = list.map(([tx, kd]) => {
          const icon = { good: '✓ ', bad: '✕ ', warn: '△ ' }[kd] || '';
          return `<span class="badge${kd ? ' badge--' + kd : ''}">${esc(icon + tx)}</span>`;
        }).join(' ');
        m.val.classList.add('readout__value--badge');
      },
      delta(key, text, dir) {
        const m = map[key]; if (!m) return;
        if (!m.delta) { m.delta = h('span', 'readout__delta'); m.box.appendChild(m.delta); }
        m.delta.textContent = text || '';
        m.delta.className = 'readout__delta' + (dir ? ' is-' + dir : '');
      },
      flash(key) {
        const m = map[key]; if (!m) return;
        m.box.classList.remove('is-flash'); void m.box.offsetWidth; m.box.classList.add('is-flash');
      },
      label(key, html) { const m = map[key]; if (m) m.box.querySelector('.readout__label').innerHTML = html; },
      hide(key, b) { const m = map[key]; if (m) m.box.hidden = !!b; },
      el: key => map[key] && map[key].box
    };
  }

  // 圖例（補充用；主要靠直接標籤）：items [{label, kind:'line'|'area'|'pt', cls, pat}]
  function legend(ul, items) {
    if (!ul) return null;
    ul.textContent = '';
    const NS = 'http://www.w3.org/2000/svg';
    items.forEach(it => {
      const li = h('li');
      const k = document.createElementNS(NS, 'svg');
      k.setAttribute('class', 'legend__key'); k.setAttribute('viewBox', '0 0 24 14');
      k.setAttribute('width', '24'); k.setAttribute('height', '14'); k.setAttribute('aria-hidden', 'true');
      const add = (tag, attrs) => { const n = document.createElementNS(NS, tag); Object.keys(attrs).forEach(a => n.setAttribute(a, attrs[a])); k.appendChild(n); return n; };
      if (it.kind === 'area') {
        add('rect', { x: 1, y: 1, width: 22, height: 12, rx: 2, class: 'area ' + it.cls });
        if (it.pat) {
          const pid = 'lgp' + (++uid);
          const defs = add('defs', {});
          const p = document.createElementNS(NS, 'pattern');
          p.setAttribute('id', pid); p.setAttribute('patternUnits', 'userSpaceOnUse');
          if (it.pat === 'tax') {
            p.setAttribute('width', 9); p.setAttribute('height', 9);
            [[2, 2], [6.5, 6.5]].forEach(c => { const n = document.createElementNS(NS, 'circle'); n.setAttribute('cx', c[0]); n.setAttribute('cy', c[1]); n.setAttribute('r', 1.2); n.setAttribute('class', 'pat-dot--tax'); p.appendChild(n); });
          } else {
            p.setAttribute('width', 8); p.setAttribute('height', 8); p.setAttribute('patternTransform', `rotate(${it.pat === 'lost' ? -45 : 45})`);
            const n = document.createElementNS(NS, 'line'); n.setAttribute('x1', 0); n.setAttribute('y1', 0); n.setAttribute('x2', 0); n.setAttribute('y2', 8); n.setAttribute('class', 'pat-line pat-line--' + it.pat); p.appendChild(n);
          }
          defs.appendChild(p);
          add('rect', { x: 1, y: 1, width: 22, height: 12, rx: 2, class: 'area-pat', style: `fill:url(#${pid})` });
        }
      } else if (it.kind === 'pt') {
        add('circle', { cx: 12, cy: 7, r: it.r || 4.5, class: 'pt ' + (it.cls || '') });
      } else if (it.kind === 'handle') {
        add('circle', { cx: 12, cy: 7, r: 5.5, class: 'handle' });
      } else {
        add('line', { x1: 1, x2: 23, y1: 7, y2: 7, class: 'curve ' + it.cls });
      }
      li.append(k, document.createTextNode(it.label));
      ul.appendChild(li);
    });
    return ul;
  }

  // 任務列：HTML 寫好題目，data-done 放完成後的文字；check(條件) 成立一次就打勾
  function task(root) {
    const el = root && root.querySelector('.fig__task');
    let done = false;
    if (el) el.setAttribute('aria-live', 'polite');
    return {
      check(cond, html) {
        if (done || !cond || !el) return;
        done = true;
        el.classList.add('is-done');
        if (html || el.dataset.done) el.innerHTML = html || el.dataset.done;
      },
      get done() { return done; }
    };
  }

  /* ---------- 動畫 ---------- */
  function tween(from, to, ms, onStep, onDone) {
    if (reduced() || ms <= 0) { onStep(to, 1); if (onDone) onDone(); return () => {}; }
    let raf = 0, t0 = 0, stop = false;
    const ease = t => 1 - Math.pow(1 - t, 3);
    const tick = ts => {
      if (stop) return;
      if (!t0) t0 = ts;
      const k = Math.min(1, (ts - t0) / ms);
      onStep(from + (to - from) * ease(k), k);
      if (k < 1) raf = requestAnimationFrame(tick); else if (onDone) onDone();
    };
    raf = requestAnimationFrame(tick);
    return () => { stop = true; cancelAnimationFrame(raf); };
  }

  /* =========================================================
     測驗：每題一張 .quiz 卡（字串可含 $...$）
     ========================================================= */
  function quiz(el, qs) {
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) return;
    el.classList.add('quiz-list');
    el.textContent = '';
    let score = 0, answered = 0;
    const foot = h('div', 'quiz__score');
    const scoreText = h('span', null, `共 ${qs.length} 題。選一個答案，馬上看到解析。`);
    const again = h('button', 'btn btn--ghost btn--sm', '重新作答');
    again.type = 'button'; again.hidden = true;
    again.addEventListener('click', () => { quiz(el, qs); el.querySelector('.quiz__opt').focus(); });
    foot.append(scoreText, again);
    foot.setAttribute('aria-live', 'polite');
    qs.forEach((item, qi) => {
      const box = h('div', 'quiz');
      const meta = h('div', 'quiz__meta');
      const state = h('span', 'badge', '未作答');
      meta.append(h('span', null, `第 ${qi + 1} 題 / 共 ${qs.length} 題`), state);
      const q = h('p', 'quiz__q'); q.innerHTML = item.q;
      const ul = h('ul', 'quiz__opts');
      const why = h('div', 'quiz__explain'); why.hidden = true;
      const btns = item.opts.map((txt, oi) => {
        const li = h('li');
        const b = h('button', 'quiz__opt'); b.type = 'button'; b.innerHTML = txt;
        b.addEventListener('click', () => {
          if (box.dataset.done) return;
          box.dataset.done = '1';
          answered++;
          const right = oi === item.a;
          if (right) score++;
          btns.forEach((x, k) => {
            x.disabled = true;
            if (k === item.a) { x.classList.add('is-correct'); x.setAttribute('aria-label', '正確答案：' + x.textContent); }
            if (k === oi && !right) { x.classList.add('is-wrong'); x.setAttribute('aria-label', '你的答案，錯誤：' + x.textContent); }
          });
          state.className = 'badge ' + (right ? 'badge--good' : 'badge--bad');
          state.textContent = right ? '✓ 答對' : '✕ 再想想';
          why.innerHTML = `<p>${item.why}</p>`;
          why.hidden = false;
          renderMath(why);
          scoreText.textContent = `已作答 ${answered} / ${qs.length}，答對 ${score} 題` +
            (answered === qs.length ? (score === qs.length ? '。全對！' : '。看完解析，再試一次？') : '。');
          if (answered === qs.length) again.hidden = false;
        });
        li.appendChild(b); ul.appendChild(li);
        return b;
      });
      box.append(meta, q, ul, why);
      el.appendChild(box);
    });
    el.appendChild(foot);
    renderMath(el);
  }
  // 先猜再玩：{q, opts, a, why, see}
  function predict(el, item) {
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) return;
    el.className = 'quiz quiz--predict';
    el.textContent = '';
    const meta = h('div', 'quiz__meta');
    const state = h('span', 'badge badge--play', '預測題');
    meta.append(h('span', null, '先猜再玩'), state);
    const q = h('p', 'quiz__q'); q.innerHTML = item.q;
    const ul = h('ul', 'quiz__opts');
    const why = h('div', 'quiz__explain'); why.hidden = true; why.setAttribute('aria-live', 'polite');
    const btns = item.opts.map((txt, oi) => {
      const li = h('li');
      const b = h('button', 'quiz__opt'); b.type = 'button'; b.innerHTML = txt;
      b.addEventListener('click', () => {
        if (el.dataset.done) return;
        el.dataset.done = '1';
        const right = oi === item.a;
        btns.forEach((x, k) => {
          x.disabled = true;
          if (k === item.a) { x.classList.add('is-correct'); x.setAttribute('aria-label', '正確答案：' + x.textContent); }
          if (k === oi && !right) { x.classList.add('is-wrong'); x.setAttribute('aria-label', '你的猜測：' + x.textContent); }
        });
        state.className = 'badge ' + (right ? 'badge--good' : 'badge--warn');
        state.textContent = right ? '✓ 猜對了' : '△ 跟你想的不一樣';
        why.innerHTML = `<p>${item.why}</p>` + (item.see ? `<p><a href="#${item.see}">到圖上自己拉拉看 →</a></p>` : '');
        why.hidden = false;
        renderMath(why);
      });
      li.appendChild(b); ul.appendChild(li);
      return b;
    });
    el.append(meta, q, ul, why);
    renderMath(el);
  }

  return { fmt, h, $, esc, ready, tex, renderMath, showTip, hideTip, touch, plot, slider, seg, btn, actions, check,
    readouts, legend, task, tween, quiz, predict, clamp, reduced };
})();
