/* =========================================================
   ch15.js — 第 15 章 市場需求
   圖 15-1 把大家的需求橫著加起來／15-2 單位陷阱（迷你）
   圖 15-3 一條直線上的彈性之旅（旗艦）／15-4 彈性固定的需求
   ========================================================= */
(function () {
  'use strict';
  const C = CORE, fmt = C.fmt;
  const $ = (root, s) => root.querySelector(s);
  const upKey = k => (k === 'ArrowUp' || k === 'ArrowRight' ? 1 : -1);
  const noteOf = root => $(root, '.fig__note [data-dyn]') || $(root, '.fig__note');
  // 把指標投影到線段 a→b 上（像素空間，拖起來才順手），回傳 0–1
  function proj(api, a, b, xv, yv) {
    const ax = api.X(a[0]), ay = api.Y(a[1]), bx = api.X(b[0]), by = api.Y(b[1]);
    const mx = api.X(xv), my = api.Y(yv), dx = bx - ax, dy = by - ay;
    return C.clamp(((mx - ax) * dx + (my - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  }
  const angle = (api, a, b) => Math.atan2(api.Y(b[1]) - api.Y(a[1]), api.X(b[0]) - api.X(a[0])) * 180 / Math.PI;

  /* 圖 15-1  把大家的需求橫著加起來：xA = 20 − p/3（最多付 60）、xB = 30(1 − p/cB) */
  function figSum() {
    const root = document.getElementById('fig-15-1');
    if (!root) return;
    const PA = 60, PMAX = 66;
    const INIT = { p: 30, cB: 40 };
    const S = Object.assign({}, INIT);
    const T = C.task(root);
    const xA = p => Math.max(0, 20 - p / 3);
    const xB = p => Math.max(0, 30 * (1 - p / S.cB));
    const xM = p => xA(p) + xB(p);
    const multi = $(root, '.fig__multi');
    const box = { a: $(root, '[data-panel="a"]'), b: $(root, '[data-panel="b"]'), m: $(root, '[data-panel="m"]') };
    let overlay = true;
    const PM_ = { t: 30, r: 12, b: 44, l: 42 };
    const base = { minW: 150, margin: PM_, marginNarrow: PM_ };
    C.legend($(root, '.fig__legend'), [
      { label: 'A 的需求', cls: 'curve--a' },
      { label: 'B 的需求', cls: 'curve--b' },
      { label: '市場需求 = A + B', cls: 'curve--market' },
      { label: '價格線', cls: 'curve--budget curve--thin' }
    ]);
    const priceLine = api => api.hline(S.p, { cls: 'curve curve--budget curve--thin', layer: 'curves' });
    const title = (api, text) => api.L.labels.append('text').attr('class', 'panel-title').attr('x', api.w).attr('y', -14).attr('text-anchor', 'end').text(text);

    function panel(el, who) {
      const f = who === 'a' ? xA : xB, cls = who === 'a' ? 'curve--a' : 'curve--b', name = who === 'a' ? 'A' : 'B';
      const xmax = who === 'a' ? 22 : 32;
      return C.plot(el, Object.assign({ label: `${name} 的需求` }, base), api => {
        api.frame({ x: [0, xmax], y: [0, PMAX], xLabel: `${name} 買幾杯`, yLabel: '價格',
          xTickValues: who === 'a' ? [0, 10, 20] : [0, 10, 20, 30], yTickValues: [0, 20, 40, 60] });
        api.fnY(f, { cls, y0: 0, y1: who === 'a' ? PA : S.cB, n: 2 });
        priceLine(api);
        const q = f(S.p);
        if (q > 0) { api.pt(q, S.p); api.guide(q, S.p, { toY: false, xTag: fmt.t(q, 1) }); }
        else api.lbl(xmax * 0.5, S.p, `${name} 不買了`, { dy: -12, anchor: 'middle', cls: 'lbl--annot' });
        title(api, name);
        api.desc(`價格 ${S.p} 元時，${name} 每月買 ${fmt.t(q, 1)} 杯。`);
      });
    }
    const PAp = panel(box.a, 'a'), PBp = panel(box.b, 'b');
    const PM = C.plot(box.m, Object.assign({ label: '市場需求：同一個價格下，把 A、B 的數量加起來' }, base), api => {
      const kink = Math.min(S.cB, PA), hi = Math.max(S.cB, PA);
      api.frame({ x: [0, 52], y: [0, PMAX], xLabel: overlay ? '每月買幾杯' : '合計 X', yLabel: '價格',
        xTickValues: overlay ? [0, 10, 20, 30, 40, 50] : [0, 25, 50], yTickValues: [0, 20, 40, 60] });
      if (overlay) {
        api.fnY(xA, { cls: 'curve--a', y0: 0, y1: PA, n: 2 });
        api.fnY(xB, { cls: 'curve--b', y0: 0, y1: S.cB, n: 2 });
      }
      api.path([[xM(0), 0], [xM(kink), kink], [0, hi]], { cls: 'curve--market' });
      priceLine(api);
      // 同一條價格線上：A 的量接上 B 的量，剛好走到市場需求線
      const qa = xA(S.p), qb = xB(S.p), yy = api.Y(S.p) + 8;
      const bar = (x0, x1, cls) => { if (x1 - x0 > 1e-6) api.L.curves.append('line').attr('class', 'curve stack-seg ' + cls).attr('x1', api.X(x0)).attr('x2', api.X(x1)).attr('y1', yy).attr('y2', yy); };
      bar(0, qa, 'curve--a');
      bar(qa, qa + qb, 'curve--b');
      if (api.X(qa) - api.X(0) > 24) api.lbl(qa / 2, S.p, 'A', { dy: 22, anchor: 'middle', cls: 'lbl--area', avoidY: [S.p] });
      if (api.X(qa + qb) - api.X(qa) > 24) api.lbl(qa + qb / 2, S.p, 'B', { dy: 22, anchor: 'middle', cls: 'lbl--area', avoidY: [S.p] });
      if (S.cB < PA) {
        api.pt(xM(S.cB), S.cB, { cls: 'pt--ghost', tip: { title: '折點：B 在這個價格退出', rows: [{ label: '價格', value: fmt.t(S.cB, 0) }, { label: '市場需求', value: fmt.t(xM(S.cB), 1) }] } });
        // 折點常常貼近縱軸：右上、右下、再高一點的右上都試過，才放到左邊
        api.lbl(xM(S.cB), S.cB, '折點', { dx: 10, dy: -10, cls: 'lbl--annot', avoidY: [S.p],
          alt: [{ dy: 10 }, { dy: -26 }, { dx: -10, anchor: 'end' }, { dx: -10, dy: 10, anchor: 'end' }] });
      }
      // 疊在一起看時，A、B 兩條線交給圖例辨認（線上的小標籤會壓到 B 的點劃線），只標市場需求
      if (overlay) api.tag(xM(12), 12, '市場', 'curve--market', { dx: 6, dy: -14, avoidY: [S.p] });
      else title(api, '市場 = A + B');
      const X = xM(S.p);
      api.guide(X, S.p, { toY: false, xTag: 'X ' + fmt.t(X, 1) });
      api.axisTag('y', S.p, String(S.p));
      api.handle('p', X, S.p, {
        label: '價格線（上下拖曳）', valueText: `價格 ${S.p} 元`, now: S.p, min: 1, max: 64, dir: 'y',
        keyMap: (k, mul) => setP(S.p + upKey(k) * mul),
        onDrag: (xv, yv) => setP(Math.round(yv))
      });
      api.desc(`價格 ${S.p} 元：A 買 ${fmt.t(qa, 1)}、B 買 ${fmt.t(qb, 1)}，市場合計 ${fmt.t(X, 1)} 杯。B 最多願付 ${S.cB} 元，市場需求線在那裡轉折。`);
    });

    function renderAll() {
      if (overlay) Object.assign(PM.o, { aspect: 0.74, aspectNarrow: 0.95, minH: 240, maxH: 520 });
      else {
        const H = C.clamp(Math.round(multi.clientWidth * 0.36), 240, 330);
        [PAp, PBp, PM].forEach(P => Object.assign(P.o, { minH: H, maxH: H }));
        PAp.render(); PBp.render();
      }
      PM.render();
    }
    function layout() {
      overlay = multi.clientWidth < 700;
      box.a.hidden = box.b.hidden = overlay;
      multi.classList.toggle('is-overlay', overlay);
    }
    if ('ResizeObserver' in window) {
      let lastW = -1, raf = 0;
      new ResizeObserver(() => {
        const w = multi.clientWidth;
        if (Math.abs(w - lastW) < 3) return;
        lastW = w; cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => { layout(); renderAll(); });
      }).observe(multi);
    }

    const ctl = $(root, '.fig__controls');
    const sB = C.slider(ctl, { html: '<i class="swatch swatch--dashed" style="--sw:var(--c-b)"></i>B 最多願意付', min: 20, max: 60, step: 1, value: S.cB,
      fmt: v => fmt.t(v, 0) + ' 元', onInput: v => { S.cB = v; sync(); } });
    const A = C.actions(ctl);
    C.btn(A, { label: '重設', onClick: () => { Object.assign(S, INIT); sB.set(S.cB); sync(); } });
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'a', label: 'A 買' }, { key: 'b', label: 'B 買' }, { key: 'm', label: '市場 X = A + B', hl: true }
    ]);
    const note = noteOf(root);
    function setP(v) { S.p = C.clamp(v, 1, 64); sync(); }
    function sync() {
      const qa = xA(S.p), qb = xB(S.p);
      R.set('a', fmt.t(qa, 1), '杯'); R.set('b', fmt.t(qb, 1), '杯'); R.set('m', fmt.t(qa + qb, 1), '杯');
      if (note) note.textContent = S.p >= PA ? `價格 ${S.p} 元：A、B 都不買了，市場需求是 0。`
        : S.p >= S.cB ? `價格 ${S.p} 元：B 已經退出（他最多只願付 ${S.cB} 元），市場需求就只剩 A 的 ${fmt.t(qa, 1)} 杯。市場線在 ${S.cB} 元那裡折了一下，往上只剩 A 一個人。`
          : `價格 ${S.p} 元：A 買 ${fmt.t(qa, 1)}、B 買 ${fmt.t(qb, 1)}，市場合計 ${fmt.t(qa + qb, 1)} 杯。價格線下面那條彩色長條就是「A 的量接上 B 的量」，剛好走到市場需求線。`;
      T.check(S.p >= S.cB);
      renderAll();
    }
    layout();
    sync();
  }

  /* 圖 15-2  單位陷阱（迷你）：雞蛋 X = 100 − 10p（顆），改成十入盒來數 */
  function figUnits() {
    const root = document.getElementById('fig-15-2');
    if (!root) return;
    const INIT = { unit: 'egg', p: 4 };
    const S = Object.assign({}, INIT);
    const T = C.task(root);
    const per = () => (S.unit === 'egg' ? 1 : 10);
    const eggs = p => 100 - 10 * p;
    const eps = p => -10 * p / eggs(p);
    const A0 = [0, 10], B0 = [100, 0];
    C.legend($(root, '.fig__legend'), [
      { label: '雞蛋的需求（同一條線）', cls: 'curve--demand' },
      { label: '價格降 1 元，多買多少', cls: 'curve--budget curve--thin' }
    ]);
    const P = C.plot($(root, '.fig__plot'), { label: '同一條雞蛋需求，換一種數法', aspect: 0.62, aspectNarrow: 0.85 }, api => {
      const egg = S.unit === 'egg';
      api.frame({ x: [0, 106], y: [0, 11], xLabel: egg ? '每週買幾顆' : '每週買幾盒（10 顆一盒）', yLabel: '每顆價格（元）',
        xTickValues: [0, 20, 40, 60, 80, 100], xFormat: v => fmt.t(v / per(), 1), yTickValues: [0, 2, 4, 6, 8, 10] });
      api.fn(q => 10 - q / 10, { cls: 'curve--demand', x0: 0, x1: 100, n: 2 });
      const q = eggs(S.p);
      // 需求線的名稱：約 70% 處的右上方；黃點靠近時換到 30% 處
      api.tag(Math.abs(q - 70) < 16 ? 30 : 70, Math.abs(q - 70) < 16 ? 7 : 3, '需求', 'curve--demand', { dx: 8, dy: -14 });
      if (S.p >= 1.5 && q <= 88) {   // 斜率三角形：價格降 1 元 → 多買 10 顆 = 1 盒
        api.seg(q, S.p, q, S.p - 1, { cls: 'curve curve--budget curve--thin' });
        api.seg(q, S.p - 1, q + 10, S.p - 1, { cls: 'curve curve--budget curve--thin' });
        // 「−1 元」離黃點半徑 + 6；左邊放不下（靠近縱軸）就只寫「−1」，還是放不下就不寫（讀數有斜率）
        const lt = api.lbl(q, S.p - 0.5, '−1 元', { dx: -16, anchor: 'end', cls: 'lbl--annot', avoid: false });
        if (lt && api.X(q) - 16 - lt.node().getComputedTextLength() < 4) {
          lt.text('−1').attr('x', api.X(q) - 16);
          if (api.X(q) - 16 - lt.node().getComputedTextLength() < 4) lt.remove();
        }
        api.lbl(q + 5, S.p - 1, egg ? '+10 顆' : '+1 盒', { dy: 16, anchor: 'middle', cls: 'lbl--annot' });
      }
      api.guide(q, S.p, { xTag: fmt.t(q / per(), 1), yTag: fmt.t(S.p, 1) });
      api.handle('p', q, S.p, {
        label: '沿需求線拖曳', valueText: `每顆 ${fmt.t(S.p, 1)} 元，買 ${fmt.t(q / per(), 1)} ${egg ? '顆' : '盒'}`, now: S.p, min: 1, max: 9, dir: angle(api, A0, B0),
        keyMap: (k, mul) => setP(S.p + upKey(k) * 0.5 * mul),
        onDrag: (xv, yv) => setP(10 - 10 * proj(api, A0, B0, xv, yv))
      });
      api.desc(`每顆 ${fmt.t(S.p, 1)} 元時買 ${fmt.t(q, 0)} 顆（${fmt.t(q / 10, 1)} 盒）。用${egg ? '顆' : '盒'}來數，斜率是 ${fmt.t(-10 / per(), 0)}，彈性是 ${fmt.f(eps(S.p), 2)}。`);
    });
    const ctl = $(root, '.fig__controls');
    const sU = C.seg(ctl, { title: '用什麼單位數？', value: S.unit, options: [{ value: 'egg', label: '一顆一顆數' }, { value: 'box', label: '十顆一盒數' }],
      onChange: v => { S.unit = v; sync(); } });
    const A = C.actions(ctl);
    C.btn(A, { label: '重設', onClick: () => { Object.assign(S, INIT); sU.set(S.unit); sync(); } });
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 's', label: '斜率 ΔX/Δp' }, { key: 'e', label: '價格彈性 ε', hl: true }
    ]);
    const note = noteOf(root);
    function setP(v) { S.p = C.clamp(Math.round(v * 2) / 2, 1, 9); sync(); }
    function sync() {
      const egg = S.unit === 'egg', q = eggs(S.p);
      R.set('s', fmt.t(-10 / per(), 0), egg ? '顆/元' : '盒/元');
      R.set('e', fmt.f(eps(S.p), 2));
      if (note) note.textContent = `每顆 ${fmt.t(S.p, 1)} 元時買 ${fmt.t(q, 0)} 顆，也就是 ${fmt.t(q / 10, 1)} 盒。價格漲 1%，買的量少 ${fmt.f(-eps(S.p), 2)}%：不管用顆還是用盒來數，這個百分比都一樣。`;
      T.check(S.unit === 'box', `完成：斜率從 −10 變成 −1，差了 10 倍；彈性還是 ${fmt.f(eps(S.p), 2)}。彈性是「百分比 ÷ 百分比」，單位在相除時約掉了。`);
      P.render();
    }
    sync();
  }

  /* 圖 15-3  一條直線上的彈性之旅（旗艦）：p = 100 − q，下方 R(q) = q(100 − q) */
  function figLinear() {
    const root = document.getElementById('fig-15-3');
    if (!root) return;
    const QMAX = 105;
    const INIT = { q: 25, mr: true };
    const S = Object.assign({}, INIT);
    const T = C.task(root);
    const pOf = q => 100 - q, eOf = q => -(100 - q) / q, mrOf = q => 100 - 2 * q, rev = q => q * (100 - q);
    const zone = q => { const e = eOf(q); return Math.abs(e + 1) < 0.03 ? 'unit' : e < -1 ? 'elastic' : 'inelastic'; };
    const MT = { t: 30, r: 24, b: 46, l: 60 }, MTn = { t: 28, r: 14, b: 44, l: 52 };   // 下緣留 44px 以上，「數量 q」才不會壓到刻度 100
    const A0 = [0, 100], B0 = [100, 0];
    C.legend($(root, '.fig__legend'), [
      { label: '需求 p = 100 − q', cls: 'curve--demand' },
      { label: '邊際收益 MR = 100 − 2q', cls: 'curve--mr' },
      { label: '收益 R = p × q（長方形）', kind: 'area', cls: 'area--gain' },
      { label: '收益曲線 R(q)', cls: 'curve--utility' }
    ]);
    const P = C.plot($(root, '.fig__plot:not(.fig__plot--sub)'), { label: '直線需求上的彈性與收益', aspect: 0.6, aspectNarrow: 0.9, maxH: 480, margin: MT, marginNarrow: MTn }, api => {
      api.frame({ x: [0, QMAX], y: [0, 108], xLabel: '數量 q', yLabel: '價格 p', xTickValues: [0, 25, 50, 75, 100], yTickValues: [0, 25, 50, 75, 100] });
      const q = S.q, p = pOf(q), Rv = rev(q);
      api.rect(0, 0, q, p, { cls: 'area--gain', tip: () => ({ title: '收益 R = p × q', rows: [{ label: '價格', value: fmt.f(p, 1) }, { label: '數量', value: fmt.f(q, 1) }, { label: '收益', value: fmt.n(Rv, 0) }] }) });
      if (api.X(q) > 96 && api.Y(0) - api.Y(p) > 44) api.lbl(q / 2, p / 2, '收益 ' + fmt.n(Rv, 0), { anchor: 'middle', cls: 'lbl--area lbl--gain' });
      if (S.mr) { api.fn(mrOf, { cls: 'curve--mr', x0: 0, x1: 50, n: 2 }); api.tag(38, mrOf(38), 'MR', 'curve--mr', { dx: 10, dy: 4 }); }   // 標在下段，避開起始位置的黃點
      api.fn(pOf, { cls: 'curve--demand', x0: 0, x1: 100, n: 2 });
      // 需求線的名稱：約 70% 處、線的左下方（右上方是彈性括號）；黃點靠近時換到 85% 處
      { const qt = Math.abs(q - 70) < 14 ? 85 : 70; api.tag(qt, pOf(qt), '需求', 'curve--demand', { anchor: 'end', dx: -10, dy: 14, avoid: false }); }
      // 沿線標出三段：往右上外移的括號
      const dx = api.X(100) - api.X(0), dy = api.Y(0) - api.Y(100), L = Math.hypot(dx, dy) || 1;
      const nx = dy / L, ny = -dx / L, off = 15, lo = off + 16;
      api.bracket(1, pOf(1), 48.5, pOf(48.5), { shift: [nx * off, ny * off] });
      api.bracket(51.5, pOf(51.5), 99, pOf(99), { shift: [nx * off, ny * off] });
      // 兩段說明字在括號外側；右緣放不下就縮成「缺乏彈性」，不讓字被推回去壓到括號
      const room = api.w + api.m.r - 4;
      const el = api.lbl(22, pOf(22), '富有彈性 |ε| > 1', { dx: nx * (lo + 6), dy: ny * (lo + 6), cls: 'lbl--annot', avoid: false });
      if (el && api.X(22) + nx * (lo + 6) + el.node().getComputedTextLength() > room) el.text('富有彈性').attr('x', api.X(22) + nx * (lo + 6));
      const il = api.lbl(66, pOf(66), '缺乏彈性 |ε| < 1', { dx: nx * lo, dy: ny * lo, cls: 'lbl--annot', avoid: false });
      if (il && api.X(66) + nx * lo + il.node().getComputedTextLength() > room) il.text('缺乏彈性').attr('x', api.X(66) + nx * lo);
      api.pt(50, 50, { cls: 'pt--ghost', tip: { title: '中點：單一彈性', rows: [{ label: 'ε', value: fmt.f(-1, 2) }, { label: '收益', value: '2,500（最大）' }] } });
      api.lbl(50, 50, '單一彈性', { dx: nx * lo, dy: ny * lo, cls: 'lbl--annot' });
      api.guide(q, p, { xTag: fmt.t(q, 1), yTag: fmt.t(p, 1) });
      api.handle('q', q, p, {
        label: '沿需求線拖曳（改變價格與數量）', valueText: `數量 ${fmt.t(q, 1)}，價格 ${fmt.t(p, 1)}，彈性 ${fmt.f(eOf(q), 2)}`, now: q, min: 2, max: 98, dir: angle(api, A0, B0),
        keyMap: (k, mul) => setQ(S.q + (k === 'ArrowRight' || k === 'ArrowDown' ? 0.5 : -0.5) * mul),
        onDrag: (xv, yv) => setQ(100 * proj(api, A0, B0, xv, yv))
      });
      api.desc(`在需求線上 q = ${fmt.t(q, 1)}、p = ${fmt.t(p, 1)}：彈性 ${fmt.f(eOf(q), 2)}，收益 ${fmt.n(Rv, 0)}，邊際收益 ${fmt.f(mrOf(q), 1)}。`);
    });
    const P2 = C.plot($(root, '.fig__plot--sub'), { label: '收益曲線 R(q)', aspect: 0.3, aspectNarrow: 0.5, minH: 150, maxH: 230,
      margin: { t: 26, r: MT.r, b: 46, l: MT.l }, marginNarrow: { t: 26, r: MTn.r, b: 44, l: MTn.l } }, api => {
      api.frame({ x: [0, QMAX], y: [0, 2900], xLabel: '數量 q', yLabel: '收益 R', xTickValues: [0, 25, 50, 75, 100], yTickValues: [0, 1000, 2000], yFormat: v => fmt.n(v, 0) });
      api.fn(rev, { cls: 'curve--utility', x0: 0, x1: 100 });
      api.pt(50, 2500, { cls: 'pt--ghost' });
      api.lbl(50, 2500, '最高 2,500', { dx: 10, dy: -8, cls: 'lbl--annot' });
      api.vline(S.q, { y1: rev(S.q) });
      api.pt(S.q, rev(S.q));
      api.axisTag('y', rev(S.q), fmt.n(rev(S.q), 0));
    });
    const ctl = $(root, '.fig__controls');
    const ck = C.check(ctl, { label: '顯示邊際收益 MR', value: S.mr, onChange: v => { S.mr = v; P.render(); } });
    const A = C.actions(ctl);
    C.btn(A, { label: '重設', onClick: () => { Object.assign(S, INIT); ck.set(S.mr); sync(); } });
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'p', label: '價格 p' }, { key: 'q', label: '數量 q' }, { key: 'e', label: '彈性 ε', hl: true },
      { key: 'r', label: '收益 R' }, { key: 'mr', label: '邊際收益 MR' }, { key: 'z', label: '這一段怎麼調價' }
    ]);
    const note = noteOf(root);
    function setQ(v) { S.q = C.clamp(Math.round(v * 2) / 2, 2, 98); sync(); }
    function sync() {
      const q = S.q, e = eOf(q), z = zone(q);
      R.set('p', fmt.f(pOf(q), 1)); R.set('q', fmt.f(q, 1)); R.set('e', fmt.f(e, 2));
      R.set('r', fmt.n(rev(q), 0)); R.set('mr', fmt.f(mrOf(q), 1));
      R.badge('z', z === 'unit' ? ['單一彈性：收益最大', 'good'] : z === 'elastic' ? ['富有彈性：降價增收', 'info'] : ['缺乏彈性：漲價增收', 'warn']);
      if (note) note.textContent = z === 'unit'
        ? '你在中點：ε = −1。價格變動 1%，數量反向變動 1%，兩者剛好抵銷，收益已經是最大的 2,500，MR = 0。'
        : z === 'elastic'
          ? `你在上半段：ε = ${fmt.f(e, 2)}。價格降 1%，數量多 ${fmt.f(-e, 2)}%，收益會增加，所以這一段降價比較划算（MR = ${fmt.f(mrOf(q), 1)} > 0）。`
          : `你在下半段：ε = ${fmt.f(e, 2)}。價格漲 1%，數量只少 ${fmt.f(-e, 2)}%，收益反而增加。MR = ${fmt.f(mrOf(q), 1)} < 0：多賣一單位反而少收錢。`;
      T.check(z === 'unit');
      P.render(); P2.render();
    }
    sync();
  }

  /* 圖 15-4  彈性固定的需求：X = 100·p^ε，收益 R = 100·p^(1+ε) */
  function figConstant() {
    const root = document.getElementById('fig-15-4');
    if (!root) return;
    const K = 100;
    const INIT = { e: -2, log: false, p: 1.5 };
    const S = Object.assign({}, INIT);
    const T = C.task(root);
    const Xof = p => K * Math.pow(p, S.e), Rof = p => K * Math.pow(p, 1 + S.e);
    const LIN = { X: [0, 420], P: [0, 4.2], R: [0, 420] }, LOG = { X: [1, 10000], P: [0.25, 4], R: [1, 10000] };
    const kfmt = v => (v >= 1000 ? fmt.t(v / 1000, 0) + 'k' : fmt.t(v, 2));
    const pLo = () => (S.log ? 0.3 : Math.max(0.3, Math.pow(400 / K, 1 / S.e)));
    const box = { minW: 150, aspect: 0.95, aspectNarrow: 0.8, margin: { t: 28, r: 16, b: 44, l: 50 }, marginNarrow: { t: 28, r: 14, b: 44, l: 48 } };
    C.legend($(root, '.fig__legend'), [
      { label: '需求 X = 100·p^ε', cls: 'curve--demand' },
      { label: '收益 R = p × X', cls: 'curve--utility' },
      { label: '收益長方形（一般座標）', kind: 'area', cls: 'area--gain' },
      { label: 'p = 1、p = 2 的收益', kind: 'pt', cls: 'pt--ghost' }
    ]);
    const axes = (api, xD, yD, xl, yl, xt, yt) => api.frame({ x: xD, y: yD, xType: S.log ? 'log' : undefined, yType: S.log ? 'log' : undefined,
      xLabel: xl, yLabel: yl, xTickValues: xt, yTickValues: yt, xFormat: kfmt, yFormat: kfmt, gridY: S.log ? [] : undefined });
    const PD = C.plot($(root, '[data-panel="d"]'), Object.assign({ label: '固定彈性需求 X = 100·p^ε' }, box), api => {
      const D = S.log ? LOG : LIN;
      axes(api, D.X, D.P, '數量 X', '價格 p', S.log ? [1, 10, 100, 1000, 10000] : [0, 100, 200, 300, 400], S.log ? [0.25, 0.5, 1, 2, 4] : [0, 1, 2, 3, 4]);
      const lo = S.log ? 0.25 : Math.max(0.05, Math.pow(D.X[1] * 1.3 / K, 1 / S.e));
      const p = S.p, x = Xof(p);
      if (!S.log) api.rect(0, 0, x, p, { cls: 'area--gain', tip: () => ({ title: '收益 = p × X', rows: [{ label: '價格', value: fmt.f(p, 2) }, { label: '數量', value: fmt.f(x, 1) }, { label: '收益', value: fmt.n(p * x, 0) }] }) });
      api.fnY(Xof, { cls: 'curve--demand', y0: lo, y1: 4, logY: S.log, n: 160 });
      api.tag(Xof(3.4), 3.4, '需求', 'curve--demand', { dx: 10 });
      api.guide(x, p, { xTag: fmt.t(x, 0), yTag: fmt.t(p, 2) });
      api.handle('p', x, p, {
        label: '沿需求線拖曳（改變價格）', valueText: `價格 ${fmt.f(p, 2)}，數量 ${fmt.f(x, 1)}`, now: p, min: pLo(), max: 4, dir: 'y',
        keyMap: (k, mul) => setP(S.p + upKey(k) * 0.05 * mul),
        onDrag: (xv, yv) => setP(yv)
      });
      api.desc(`ε = ${fmt.f(S.e, 1)}，價格 ${fmt.f(p, 2)} 時數量 ${fmt.f(x, 1)}，收益 ${fmt.n(p * x, 0)}。${S.log ? '對數座標。' : ''}`);
    });
    const PR = C.plot($(root, '[data-panel="r"]'), Object.assign({ label: '收益對價格' }, box), api => {
      const D = S.log ? LOG : LIN;
      axes(api, D.P, D.R, '價格 p', '收益 R', S.log ? [0.25, 0.5, 1, 2, 4] : [0, 1, 2, 3, 4], S.log ? [1, 10, 100, 1000, 10000] : [0, 100, 200, 300, 400]);
      const g = 1 + S.e;
      const lo = S.log ? 0.25 : g < 0 ? Math.max(0.05, Math.pow(D.R[1] * 1.3 / K, 1 / g)) : 0.01;
      api.fn(Rof, { cls: 'curve--utility', x0: lo, x1: 4, logX: S.log, n: 160 });
      [1, 2].forEach(pp => {
        api.pt(pp, Rof(pp), { cls: 'pt--ghost', tip: { title: `價格 ${pp} 時`, rows: [{ label: '數量', value: fmt.f(Xof(pp), 1) }, { label: '收益', value: fmt.n(Rof(pp), 0) }] } });
        api.lbl(pp, Rof(pp), fmt.n(Rof(pp), 0), { dy: -14, anchor: 'middle', cls: 'lbl--annot' });
      });
      api.tag(3.4, Rof(3.4), '收益', 'curve--utility', { anchor: 'end', dy: Rof(3.4) > (S.log ? 2000 : 300) ? 16 : -16 });
      api.pt(S.p, Rof(S.p));
      api.guide(S.p, Rof(S.p), { toY: false });
    });
    const ctl = $(root, '.fig__controls');
    const sE = C.slider(ctl, { html: '需求彈性 ε', min: -3, max: -0.2, step: 0.1, value: S.e, snap: [-1], snapTol: 0.051,
      fmt: v => fmt.f(v, 1), onInput: v => { S.e = Math.round(v * 10) / 10; setP(S.p); } });
    const sL = C.seg(ctl, { title: '座標', value: 'lin', options: [{ value: 'lin', label: '一般座標' }, { value: 'log', label: '對數座標' }],
      onChange: v => { S.log = v === 'log'; setP(S.p); } });
    const A = C.actions(ctl);
    C.btn(A, { label: '重設', onClick: () => { Object.assign(S, INIT); sE.set(S.e); sL.set('lin'); sync(); } });
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'e', label: '彈性 ε', hl: true }, { key: 'r1', label: 'p = 1 時收益' }, { key: 'r2', label: 'p = 2 時收益' }, { key: 'tr', label: '漲價時收益' }
    ]);
    const note = noteOf(root);
    function setP(v) { S.p = C.clamp(Math.round(v * 20) / 20, pLo(), 4); sync(); }
    function sync() {
      const e = S.e, r2 = Rof(2), unit = Math.abs(e + 1) < 1e-9;
      R.set('e', fmt.f(e, 1)); R.set('r1', fmt.n(Rof(1), 0)); R.set('r2', fmt.n(r2, 0));
      R.badge('tr', unit ? ['不變', 'good'] : e > -1 ? ['跟著上升', 'warn'] : ['反而下降', 'info']);
      if (note) note.textContent = (unit
        ? 'ε = −1：價格變 2 倍，數量剛好變一半，收益永遠是 100。收益線躺平了，怎麼訂價收入都一樣。'
        : e > -1
          ? `ε = ${fmt.f(e, 1)}（缺乏彈性）：價格從 1 漲到 2，數量只剩原來的 ${fmt.f(Math.pow(2, e), 2)} 倍，收益從 100 漲到 ${fmt.n(r2, 0)}。漲價會多收錢。`
          : `ε = ${fmt.f(e, 1)}（富有彈性）：價格從 1 漲到 2，數量只剩原來的 ${fmt.f(Math.pow(2, e), 2)} 倍，收益從 100 掉到 ${fmt.n(r2, 0)}。漲價反而少收錢。`)
        + (S.log ? ' 對數座標下需求是一條直線：價格每變 1%，數量就反向變 |ε|%，處處一樣。' : '');
      T.check(unit);
      PD.render(); PR.render();
    }
    sync();
  }

  function quizzes() {
    C.predict('#predict-15', {
      q: '需求是一條直線。沿著它從左上往右下走，價格彈性的絕對值 $|\\varepsilon|$ 會怎麼變？',
      opts: ['不變，直線的斜率處處一樣', '越來越大', '越來越小'], a: 2,
      why: '直線的斜率固定，但彈性是 $\\dfrac{dq}{dp}\\cdot\\dfrac{p}{q}$。往右下走，$p$ 變小、$q$ 變大，$p/q$ 一路下降，所以 $|\\varepsilon|$ 從很大一路降到 0，中點剛好是 1。',
      see: 'fig-15-3'
    });
    C.quiz('#quiz-15', [
      { q: '價格 30 元時，小芸買 4 杯、阿哲買 6 杯。市場需求在 30 元時是多少？',
        opts: ['5 杯', '6 杯', '10 杯', '24 杯'], a: 2,
        why: '市場需求是「同一個價格下」把每個人的數量加起來（水平加總）：4 + 6 = 10。' },
      { q: '為什麼經濟學家用彈性、不用斜率來衡量需求的敏感度？',
        opts: ['斜率永遠是負的', '彈性沒有單位，不會因為改用「盒」或「顆」而改變', '彈性比較好算', '斜率只適用直線需求'], a: 1,
        why: '斜率的數值會跟著計量單位變；彈性是百分比除以百分比，換單位也不變。' },
      { q: '需求 $p = 120 - 3q$。價格 30 時，價格彈性是多少？',
        opts: ['$-3$', '$-1$', '$-\\tfrac{1}{3}$', '$-\\tfrac{1}{9}$'], a: 2,
        why: '直線需求 $\\varepsilon = -\\dfrac{p}{a-p} = -\\dfrac{30}{90} = -\\tfrac13$，缺乏彈性。所以這時漲價，收入會增加。' },
      { q: '價格 10、彈性 $-2$ 時，邊際收入 MR 是多少？',
        opts: ['5', '10', '20', '$-5$'], a: 0,
        why: '$MR = p\\left(1 + \\dfrac{1}{\\varepsilon}\\right) = 10\\left(1 - \\tfrac12\\right) = 5$。' },
      { q: '需求是 $X = k\\,p^{-1}$。價格加倍時，賣方收入會：',
        opts: ['加倍', '減半', '不變', '變成四倍'], a: 2,
        why: '收入 $pX = k$ 是常數，這是單位彈性需求（$\\varepsilon = -1$）。' },
      { q: '所得增加 10% 時，泡麵的需求量減少 4%。泡麵的所得彈性是多少？它是哪一種財貨？',
        opts: ['$0.4$，正常財', '$-0.4$，劣等財', '$-2.5$，劣等財', '$0.4$，奢侈品'], a: 1,
        why: '所得彈性 $= \\dfrac{-4\\%}{10\\%} = -0.4$。小於 0 代表所得增加時反而買得更少，是劣等財。' },
      { q: '咖啡漲價 10% 時，茶的需求量增加 5%。茶對咖啡價格的交叉彈性是多少？兩者是什麼關係？',
        opts: ['$0.5$，替代品', '$-0.5$，互補品', '$2$，替代品', '$0.5$，互補品'], a: 0,
        why: '交叉價格彈性 $= \\dfrac{5\\%}{10\\%} = 0.5$。大於 0 代表別人漲價、自己賣得更多，兩者可以互相替代。' }
    ]);
  }

  C.ready(() => {
    figSum();
    figUnits();
    figLinear();
    figConstant();
    quizzes();
  });
})();
