/* =========================================================
   ch16.js — 第 16 章 均衡
   圖 16-1 市場怎麼找到價格／16-2 稅單寄給誰，有差嗎？
   圖 16-3 誰跑不掉，誰買單（旗艦，楔子畫法）
   ========================================================= */
(function () {
  'use strict';
  const C = CORE, fmt = C.fmt;
  const $ = (root, s) => root.querySelector(s);
  const upKey = k => (k === 'ArrowUp' || k === 'ArrowRight' ? 1 : -1);
  const noteOf = root => $(root, '.fig__note [data-dyn]') || $(root, '.fig__note');
  const centroid = pts => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  const polyArea = pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };

  /* 圖 16-1  市場怎麼找到價格：需求 p = A − q、供給 p = C + q（另有垂直、水平兩種供給） */
  function figMarket() {
    const root = document.getElementById('fig-16-1');
    if (!root) return;
    const A0 = 100, C0 = 20, QB = 40, PB = 60, LBL = '讓市場自己調整';
    const INIT = { p: 72, A: A0, C: C0, qbar: QB, pbar: PB, shape: 'normal' };
    const S = Object.assign({}, INIT);
    const T = C.task(root);
    const did = { normal: false, vertical: false };
    let playing = false, stopFn = null;
    const Qd = p => Math.max(0, S.A - p);
    function Qs(p) {
      if (S.shape === 'vertical') return S.qbar;
      if (S.shape === 'flat') return p > S.pbar + 1e-9 ? Infinity : p < S.pbar - 1e-9 ? 0 : NaN;
      return Math.max(0, p - S.C);
    }
    function eq() {
      if (S.shape === 'vertical') return { q: S.qbar, p: S.A - S.qbar };
      if (S.shape === 'flat') return { q: S.A - S.pbar, p: S.pbar };
      return { q: (S.A - S.C) / 2, p: (S.A + S.C) / 2 };
    }
    function excess() {                  // > 0 超額供給；< 0 超額需求
      if (Math.abs(S.p - eq().p) < 1e-6) return 0;
      const s = Qs(S.p);
      return s === Infinity ? Infinity : s - Qd(S.p);
    }
    const lowA = () => Math.max(60, S.shape === 'normal' ? S.C + 10 : S.shape === 'vertical' ? S.qbar + 5 : S.pbar + 5);
    C.legend($(root, '.fig__legend'), [
      { label: '需求 D', cls: 'curve--demand' },
      { label: '供給 S', cls: 'curve--supply' },
      { label: '移動前的位置', cls: 'curve--budget curve--faint' },
      { label: '均衡點', kind: 'pt', cls: 'pt--eq' }
    ]);
    const P = C.plot($(root, '.fig__plot'), { label: '供需、價格線與超額供需', aspect: 0.74 }, api => {
      api.frame({ x: [0, 105], y: [0, 140], xLabel: '數量 q', yLabel: '價格 p', xTickValues: [0, 25, 50, 75, 100], yTickValues: [0, 40, 80, 120] });
      const e = eq();
      if (S.A !== A0) api.fn(q => A0 - q, { cls: 'curve--demand curve--faint', x0: 0, x1: Math.min(105, A0), n: 2 });
      if (S.shape === 'normal' && S.C !== C0) api.fn(q => C0 + q, { cls: 'curve--supply curve--faint', x0: 0, x1: 105, n: 2 });
      if (S.shape === 'vertical' && S.qbar !== QB) api.seg(QB, 0, QB, 140, { cls: 'curve--supply curve--faint' });
      if (S.shape === 'flat' && S.pbar !== PB) api.seg(0, PB, 105, PB, { cls: 'curve--supply curve--faint' });
      api.fn(q => S.A - q, { cls: 'curve--demand', x0: 0, x1: Math.min(105, S.A), n: 2 });
      if (S.shape === 'normal') api.fn(q => S.C + q, { cls: 'curve--supply', x0: 0, x1: 105, n: 2 });
      else if (S.shape === 'vertical') api.seg(S.qbar, 0, S.qbar, 140, { cls: 'curve--supply' });
      else api.seg(0, S.pbar, 105, S.pbar, { cls: 'curve--supply' });
      api.hline(S.p, { cls: 'curve curve--budget curve--thin', layer: 'curves' });
      // 價格線上：需求量、供給量與兩者的差
      const d = Qd(S.p), s = Qs(S.p), ex = excess();
      if (d > 0) api.pt(d, S.p);
      if (isFinite(s)) api.pt(s, S.p);
      if (ex === Infinity) api.bracket(d, S.p, 103, S.p, { label: '超額供給：想賣多少都有', side: 'above', shift: [0, -12], alt: [{ side: 'below', ldy: 14 }] });
      else if (Math.abs(ex) > 0.5) {
        const lo = Math.min(d, s), hi = Math.max(d, s);
        api.bracket(lo, S.p, hi, S.p, ex > 0 ? { label: `超額供給 ${fmt.t(ex, 1)}`, side: 'above', shift: [0, -12], alt: [{ side: 'below', ldy: 14 }] }
          : { label: `超額需求 ${fmt.t(-ex, 1)}`, side: 'below', shift: [0, 12], alt: [{ side: 'above', ldy: -14 }] });
      }
      api.pt(e.q, e.p, { cls: 'pt--eq', tip: { title: '均衡', rows: [{ label: '價格 p*', value: fmt.t(e.p, 1) }, { label: '數量 q*', value: fmt.t(e.q, 1) }] } });
      api.guide(e.q, e.p, { xTag: 'q* ' + fmt.t(e.q, 1), yTag: 'p* ' + fmt.t(e.p, 1) });
      api.axisTag('y', S.p, 'p ' + fmt.t(S.p, 1));
      // 三個把手：價格線、需求線、供給線
      api.handle('p', 101, S.p, {
        label: '價格線（上下拖曳）', valueText: `價格 ${fmt.t(S.p, 1)}`, now: S.p, min: 2, max: 135, dir: 'y',
        keyMap: (k, mul) => setP(S.p + upKey(k) * mul), onDrag: (xv, yv) => setP(Math.round(yv))
      });
      api.handle('d', 12, S.A - 12, {
        r: 8, label: '需求線（上下拖曳：需求增加或減少）', valueText: `需求線縱軸截距 ${S.A}`, now: S.A, min: 60, max: 130, dir: 'y',
        keyMap: (k, mul) => setA(S.A + upKey(k) * mul), onDrag: (xv, yv) => setA(Math.round(yv + 12))
      });
      { const qd = Math.min(S.A - 18, 92);   // 需求線的標籤放在右下段，避開左上的黃點與超額供需括號
        api.tag(qd, S.A - qd, '需求 D', 'curve--demand', { dx: 10, dy: -10, avoidY: [S.p] }); }
      if (S.shape === 'normal') {
        api.handle('s', 78, S.C + 78, {
          r: 8, label: '供給線（上下拖曳：供給減少或增加）', valueText: `供給線縱軸截距 ${S.C}`, now: S.C, min: 0, max: 50, dir: 'y',
          keyMap: (k, mul) => setC(S.C + upKey(k) * mul), onDrag: (xv, yv) => setC(yv - 78)
        });
        api.tag(78, S.C + 78, '供給 S', 'curve--supply', { anchor: 'end', dx: -16, dy: -12, avoidY: [S.p] });
      } else if (S.shape === 'vertical') {
        api.handle('s', S.qbar, 118, {
          r: 8, label: '垂直供給（左右拖曳：固定數量）', valueText: `固定數量 ${S.qbar}`, now: S.qbar, min: 10, max: 90, dir: 'x',
          keyMap: (k, mul) => setQbar(S.qbar + upKey(k) * mul), onDrag: xv => setQbar(xv)
        });
        api.tag(S.qbar, 118, '供給 S（數量固定）', 'curve--supply', { dx: 16, short: '供給 S', avoidY: [S.p] });
      } else {
        api.handle('s', 86, S.pbar, {
          r: 8, label: '水平供給（上下拖曳：固定價格）', valueText: `固定價格 ${S.pbar}`, now: S.pbar, min: 10, max: 110, dir: 'y',
          keyMap: (k, mul) => setPbar(S.pbar + upKey(k) * mul), onDrag: (xv, yv) => setPbar(yv)
        });
        // 這段名稱很長：離線 20px，才不會碰到線上的均衡點；放不下就只寫「供給 S」
        api.tag(86, S.pbar, '供給 S（價格固定）', 'curve--supply', { anchor: 'end', dx: -16, dy: -20, short: '供給 S', avoidY: [S.p],
          alt: [{ dy: 20 }, { xv: 2, anchor: 'start', dx: 0 }, { xv: 2, anchor: 'start', dx: 0, dy: 20 }] });
      }
      api.desc(`價格 ${fmt.t(S.p, 1)}：需求量 ${fmt.t(d, 1)}、供給量 ${isFinite(s) ? fmt.t(s, 1) : '不定'}。均衡價格 ${fmt.t(e.p, 1)}、數量 ${fmt.t(e.q, 1)}。`);
    });

    function setP(v) { halt(); S.p = C.clamp(v, 2, 135); sync(); }
    function setA(v) {
      halt();
      const prev = S.A;
      S.A = C.clamp(Math.round(v), lowA(), 130);
      if (S.A > prev && did[S.shape] === false) did[S.shape] = true;
      sync();
    }
    function setC(v) { halt(); S.C = C.clamp(Math.round(v), 0, Math.min(50, S.A - 10)); sync(); }
    function setQbar(v) { halt(); S.qbar = C.clamp(Math.round(v), 10, Math.min(90, S.A - 5)); sync(); }
    function setPbar(v) { halt(); S.pbar = C.clamp(Math.round(v), 10, Math.min(110, S.A - 5)); sync(); }

    const ctl = $(root, '.fig__controls');
    const sShape = C.seg(ctl, { title: '供給的形狀', value: S.shape, options: [
      { value: 'normal', label: '一般' }, { value: 'vertical', label: '垂直（數量固定）' }, { value: 'flat', label: '水平（價格固定）' }],
      onChange: v => { halt(); S.shape = v; S.A = Math.max(S.A, lowA()); sync(); } });
    const A = C.actions(ctl);
    const bPlay = C.btn(A, { label: LBL, cls: 'btn--primary', onClick: () => { if (playing) halt(); else play(); } });
    C.btn(A, { label: '重設', onClick: () => { halt(); Object.assign(S, INIT); sShape.set(S.shape); sync(); } });
    function play() {
      const target = eq().p;
      if (Math.abs(S.p - target) < 0.05) return;
      playing = true; bPlay.textContent = '停止';
      const ms = Math.min(2200, 700 + Math.abs(S.p - target) * 22);
      stopFn = C.tween(S.p, target, ms, v => { S.p = v; sync(); }, () => { playing = false; bPlay.textContent = LBL; S.p = target; sync(); });
    }
    function halt() { if (!playing) return; playing = false; if (stopFn) stopFn(); bPlay.textContent = LBL; }

    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'p', label: '價格' }, { key: 'qd', label: '需求量' }, { key: 'qs', label: '供給量' },
      { key: 'ex', label: '市場狀態' }, { key: 'eq', html: '均衡 (p*, q*)', hl: true }
    ]);
    const note = noteOf(root);
    function sync() {
      const e = eq(), d = Qd(S.p), s = Qs(S.p), ex = excess();
      R.set('p', fmt.t(S.p, 1));
      R.set('qd', fmt.t(d, 1));
      R.set('qs', s === Infinity ? '無限多' : isNaN(s) ? '都可以' : fmt.t(s, 1));
      R.badge('ex', ex === 0 ? ['剛好出清', 'good'] : ex > 0 ? ['超額供給 ' + (ex === Infinity ? '∞' : fmt.t(ex, 1)), 'bad'] : ['超額需求 ' + fmt.t(-ex, 1), 'warn']);
      R.set('eq', `(${fmt.t(e.p, 1)}, ${fmt.t(e.q, 1)})`);
      const tail = S.shape === 'vertical' ? ` 供給固定在 ${S.qbar}：需求變動只會改變價格，數量動不了。`
        : S.shape === 'flat' ? ` 供給在 ${S.pbar} 元要多少有多少：需求變動只會改變數量，價格動不了。` : '';
      if (note) note.textContent = (ex === 0
        ? `價格 ${fmt.t(S.p, 1)}：想買的和想賣的剛好一樣多，沒有人想改價格。這就是均衡。`
        : ex > 0
          ? `價格 ${fmt.t(S.p, 1)} 比均衡高：賣方想賣的比買方想買的多，貨賣不掉，賣方會降價求售，價格往下走。`
          : `價格 ${fmt.t(S.p, 1)} 比均衡低：買方想買的比賣方肯賣的多，有人買不到，大家會出高價搶，價格往上走。`) + tail;
      T.check(did.normal && did.vertical);
      P.render();
    }
    sync();
  }

  /* 圖 16-2  稅單寄給誰，有差嗎？需求 p = 100 − q、供給 p = 10 + 0.5q */
  function figWho() {
    const root = document.getElementById('fig-16-2');
    if (!root) return;
    const A = 100, B = 1, Cc = 10, D = 0.5, HS = 85, HD = 15;
    const INIT = { t: 15, mode: 'seller' };
    const S = Object.assign({}, INIT);
    const at30 = new Set();
    const T = C.task(root);
    const calc = () => M.taxInverse({ A, B, C: Cc, D }, S.t);
    C.legend($(root, '.fig__legend'), [
      { label: '需求 D', cls: 'curve--demand' },
      { label: '供給 S', cls: 'curve--supply' },
      { label: '移動前的位置', cls: 'curve--budget curve--faint' },
      { label: '稅收（點狀）', kind: 'area', cls: 'area--tax', pat: 'tax' }
    ]);
    const P = C.plot($(root, '.fig__plot'), { label: '對賣方課、對買方課、只看價差三種畫法' }, api => {
      api.frame({ x: [0, 105], y: [0, 110], xLabel: '數量 q', yLabel: '價格 p', xTickValues: [0, 25, 50, 75, 100], yTickValues: [0, 25, 50, 75, 100] });
      const r = calc(), q = r.qt;
      if (S.t > 0) api.rect(0, r.ps, q, r.pb, { cls: 'area--tax', pat: 'tax', tip: () => ({ title: '稅收 = t × q', rows: [{ label: '稅額 t', value: fmt.t(S.t, 0) }, { label: '數量 q', value: fmt.f(q, 1) }, { label: '稅收', value: fmt.n(r.T, 0) }] }) });
      if (S.t >= 8 && api.X(q) > 90) api.lbl(q / 2, (r.pb + r.ps) / 2, '稅收', { anchor: 'middle', cls: 'lbl--area lbl--tax' });
      const dem = (sh, cls) => api.fn(x => A - sh - B * x, { cls, x0: 0, x1: Math.min(105, (A - sh) / B), n: 2 });
      const sup = (sh, cls) => api.fn(x => Cc + sh + D * x, { cls, x0: 0, x1: 105, n: 2 });
      if (S.mode === 'seller') {
        dem(0, 'curve--demand'); sup(0, 'curve--supply curve--faint'); sup(S.t, 'curve--supply');
        api.tag(100, Cc + D * 100, 'S', 'curve--supply curve--faint', { anchor: 'end', dy: 16 });
        api.tag(100, Cc + S.t + D * 100, 'S + t（賣方要多收 t 才肯賣）', 'curve--supply', { anchor: 'end', dy: -16 });
      } else if (S.mode === 'buyer') {
        dem(0, 'curve--demand curve--faint'); dem(S.t, 'curve--demand'); sup(0, 'curve--supply');
        api.tag(100, Cc + D * 100, '供給 S', 'curve--supply', { anchor: 'end', dy: 16 });
        api.tag(4, A - 4, 'D', 'curve--demand curve--faint', { dx: 12, dy: -4 });
      } else {
        dem(0, 'curve--demand'); sup(0, 'curve--supply');
        api.tag(100, Cc + D * 100, '供給 S', 'curve--supply', { anchor: 'end', dy: 16 });
      }
      if (S.mode !== 'buyer') api.tag(4, A - 4, '需求 D', 'curve--demand', { dx: 12, dy: -4 });
      else api.tag(Math.min(70, A - S.t - 8), A - S.t - Math.min(70, A - S.t - 8), 'D − t（買方要扣掉 t）', 'curve--demand', { anchor: 'end', dx: -10, dy: 16 });
      api.pt(r.q0, r.p0, { cls: 'pt--ghost', tip: { title: '課稅前的均衡', rows: [{ label: '價格', value: fmt.t(r.p0, 1) }, { label: '數量', value: fmt.t(r.q0, 1) }] } });
      api.pt(q, r.pb); api.pt(q, r.ps);
      if (S.t > 0) {   // 稅額標在楔子下端的右下方（那裡在供給線下面，是空的）；太貼近橫軸就改標在上端的右上方
        const low = api.Y(0) - api.Y(r.ps) > 34;
        api.bracket(q, r.ps, q, r.pb, { label: 't = ' + fmt.t(S.t, 0), side: 'right', shift: [10, 0], at: low ? 0 : 1, ldy: low ? 14 : -14 });
      }
      api.guide(q, r.ps, { xTag: fmt.t(q, 1), yTag: '賣 ' + fmt.t(r.ps, 1) });
      api.guide(q, r.pb, { toX: false, yTag: '買 ' + fmt.t(r.pb, 1) });
      const key = (dirSign) => (k, mul) => setT(S.t + dirSign * upKey(k) * mul);
      if (S.mode === 'seller') api.handle('t', HS, Cc + S.t + D * HS, {
        label: '移動後的供給線（往上拖＝稅額變大）', valueText: `稅額 ${S.t} 元`, now: S.t, min: 0, max: 45, dir: 'y',
        keyMap: key(1), onDrag: (xv, yv) => setT(yv - Cc - D * HS) });
      else if (S.mode === 'buyer') api.handle('t', HD, A - S.t - B * HD, {
        label: '移動後的需求線（往下拖＝稅額變大）', valueText: `稅額 ${S.t} 元`, now: S.t, min: 0, max: 45, dir: 'y',
        keyMap: key(-1), onDrag: (xv, yv) => setT(A - B * HD - yv) });
      else api.handle('t', q, r.pb, {
        label: '楔子上端（往上拖＝稅額變大）', valueText: `稅額 ${S.t} 元`, now: S.t, min: 0, max: 45, dir: 'y',
        keyMap: key(1), onDrag: (xv, yv) => setT((yv - r.p0) * (B + D) / B) });
      api.desc(`${({ seller: '對賣方課', buyer: '對買方課', wedge: '只看價差' })[S.mode]}，稅額 ${S.t}：買方付 ${fmt.t(r.pb, 1)}、賣方收 ${fmt.t(r.ps, 1)}、成交量 ${fmt.t(q, 1)}、稅收 ${fmt.n(r.T, 0)}。`);
    });
    function setT(v) { S.t = C.clamp(Math.round(v), 0, 45); sT.set(S.t); sync(); }
    const ctl = $(root, '.fig__controls');
    const sM = C.seg(ctl, { title: '稅單寄給誰', value: S.mode, options: [{ value: 'seller', label: '對賣方課' }, { value: 'buyer', label: '對買方課' }, { value: 'wedge', label: '只看價差' }],
      onChange: v => { S.mode = v; ['pb', 'ps', 'q', 'T'].forEach(k => R.flash(k)); sync(); } });
    const sT = C.slider(ctl, { label: '稅額 t（每單位，元）', min: 0, max: 45, step: 1, value: S.t, fmt: v => fmt.t(v, 0), onInput: v => { S.t = v; sync(); } });
    const A2 = C.actions(ctl);
    C.btn(A2, { label: '重設', onClick: () => { Object.assign(S, INIT); sM.set(S.mode); sT.set(S.t); sync(); } });
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'pb', html: '買方付 p<sub>b</sub>' }, { key: 'ps', html: '賣方收 p<sub>s</sub>' }, { key: 'q', label: '成交量 q' }, { key: 'T', label: '稅收' }
    ]);
    const note = noteOf(root);
    function sync() {
      const r = calc();
      R.set('pb', fmt.f(r.pb, 1), '元'); R.set('ps', fmt.f(r.ps, 1), '元'); R.set('q', fmt.f(r.qt, 1)); R.set('T', fmt.n(r.T, 0), '元');
      if (S.t === 30) at30.add(S.mode);
      if (note) note.textContent = S.mode === 'seller'
        ? `對賣方課：賣方每賣一單位要繳 ${S.t} 元，所以要多收 ${S.t} 元才肯賣同樣的量，供給線整條往上移 ${S.t}。新交點的高度是買方付的 ${fmt.t(r.pb, 1)}，扣掉稅剩下 ${fmt.t(r.ps, 1)} 才是賣方的。`
        : S.mode === 'buyer'
          ? `對買方課：買方每買一單位還要另繳 ${S.t} 元，所以願意付給賣方的價格少了 ${S.t}，需求線整條往下移。新交點是賣方實收的 ${fmt.t(r.ps, 1)}，加上稅才是買方真正付出的 ${fmt.t(r.pb, 1)}。`
          : `只看價差：兩條線都不動。往右找，找到需求線比供給線剛好高出 ${S.t} 的那個數量（${fmt.t(r.qt, 1)}），上端是買方價格、下端是賣方價格。`;
      T.check(at30.size === 3);
      P.render();
    }
    sync();
  }

  /* 圖 16-3  誰跑不掉，誰買單（旗艦）：繞稅前均衡 (50, 50) 旋轉需求與供給 */
  function figIncidence() {
    const root = document.getElementById('fig-16-3');
    if (!root) return;
    const Q0 = 50, P0 = 50, TMAX = 40;
    const slope = s => Math.tan((82 - 74 * s / 10) * Math.PI / 180);
    const INIT = { t: 20, sd: 5, ss: 5, dV: false, sH: false, sV: false };
    const S = Object.assign({}, INIT);
    const T = C.task(root);
    function spec() {
      const B = S.dV ? Infinity : slope(S.sd);
      const D = S.sV ? Infinity : S.sH ? 0 : slope(S.ss);
      return { A: S.dV ? NaN : P0 + B * Q0, B, C: S.sV ? NaN : P0 - D * Q0, D, qBarD: Q0, qBarS: Q0 };
    }
    function share() {                   // 買方負擔比例（和稅額無關）
      if (S.dV || S.sH) return 1;
      if (S.sV) return 0;
      const B = slope(S.sd), D = slope(S.ss);
      return B / (B + D);
    }
    const words = s => (s <= 1 ? '幾乎跑不掉' : s <= 3 ? '不太會跑' : s <= 6 ? '普通' : s <= 8 ? '滿會跑' : '很會跑');
    C.legend($(root, '.fig__legend'), [
      { label: '消費者剩餘', kind: 'area', cls: 'area--cs' },
      { label: '生產者剩餘', kind: 'area', cls: 'area--ps' },
      { label: '稅收（點狀；虛線上方買方出、下方賣方出）', kind: 'area', cls: 'area--tax', pat: 'tax' },
      { label: '無謂損失（斜線）', kind: 'area', cls: 'area--dwl', pat: 'dwl' }
    ]);
    const P = C.plot($(root, '.fig__plot'), { label: '租稅歸宿：稅的楔子與四塊面積', aspect: 0.68, maxH: 520 }, api => {
      api.frame({ x: [0, 105], y: [0, 110], xLabel: '數量 q', yLabel: '價格 p', xTickValues: [0, 25, 50, 75, 100], yTickValues: [0, 25, 75, 100], yPad: '買 88.8' });
      const sp = spec(), r = M.taxInverse(sp, S.t), q = r.qt, bs = share();
      const tip = (t, v) => ({ title: t, rows: [{ label: '面積', value: fmt.n(v, 1) }] });
      if (!S.dV) {
        const cs = [[0, sp.A], [q, r.pb], [0, r.pb]];
        api.poly(cs, { cls: 'area--cs', tip: tip('消費者剩餘', polyArea(cs)) });
        if (Math.min(sp.A, 108) - r.pb > 14 && q > 12) api.lbl(q * 0.24, r.pb + Math.min(10, (Math.min(sp.A, 108) - r.pb) * 0.3), 'CS', { anchor: 'middle', cls: 'lbl--area lbl--cs' });
      }
      let ps = null;
      if (S.sV) ps = [[0, r.ps], [q, r.ps], [q, 0], [0, 0]];
      else if (!S.sH) ps = sp.C >= 0 ? [[0, r.ps], [q, r.ps], [0, sp.C]] : [[0, r.ps], [q, r.ps], [-sp.C / sp.D, 0], [0, 0]];
      if (ps) {
        api.poly(ps, { cls: 'area--ps', tip: tip('生產者剩餘', polyArea(ps)) });
        if (r.ps > 14 && q > 12) api.lbl(q * 0.24, r.ps - Math.min(10, r.ps * 0.3), 'PS', { anchor: 'middle', cls: 'lbl--area lbl--ps' });
      }
      if (S.t > 0 && q > 0) {
        if (r.pb - r.p0 > 1e-6) api.rect(0, r.p0, q, r.pb, { cls: 'area--tax', pat: 'tax', tip: () => ({ title: '稅收裡由買方出的部分', rows: [{ label: '每單位', value: fmt.f(r.pb - r.p0, 1) }, { label: '合計', value: fmt.n((r.pb - r.p0) * q, 0) }] }) });
        if (r.p0 - r.ps > 1e-6) api.rect(0, r.ps, q, r.p0, { cls: 'area--tax', pat: 'tax', tip: () => ({ title: '稅收裡由賣方出的部分', rows: [{ label: '每單位', value: fmt.f(r.p0 - r.ps, 1) }, { label: '合計', value: fmt.n((r.p0 - r.ps) * q, 0) }] }) });
        // 寫在稅收長方形的左半邊正中（右邊緣有黃點）；左半邊放不下就不寫，交給圖例與下方的比例條
        const wide = api.X(q / 2) - api.X(0) > 62;
        if (wide && api.Y(r.p0) - api.Y(r.pb) > 20) api.lbl(q / 4, (r.pb + r.p0) / 2, '買方負擔', { anchor: 'middle', cls: 'lbl--area lbl--tax', clash: 'hide' });
        if (wide && api.Y(r.ps) - api.Y(r.p0) > 20) api.lbl(q / 4, (r.p0 + r.ps) / 2, '賣方負擔', { anchor: 'middle', cls: 'lbl--area lbl--tax', clash: 'hide' });
        api.seg(0, r.p0, q, r.p0, { cls: 'curve curve--budget curve--thin curve--dashed', raw: true });
      }
      if (r.q0 - q > 1e-6) {
        const dwl = [[q, r.pb], [r.q0, r.p0], [q, r.ps]];
        api.poly(dwl, { cls: 'area--dwl', pat: 'dwl', tip: tip('無謂損失', r.DWL) });
        // 三角形夠大：DWL 寫在裡面；不夠大：寫在稅前均衡點右下方（需求線下面是空的），細線指回三角形
        const c = centroid(dwl), wpx = api.X(r.q0) - api.X(q), hpx = api.Y(r.ps) - api.Y(r.pb);
        if (wpx >= 90 && hpx * (2 / 3 - 15 / wpx) > 16) api.lbl(c[0], c[1], 'DWL', { anchor: 'middle', cls: 'lbl--area lbl--dwl', avoid: false });
        else if (wpx > 12) {
          const lx = api.X(r.q0) + 12, ly = api.Y(r.p0) + 20;
          api.L.labels.append('path').attr('class', 'leader').attr('d', `M${api.X(c[0]).toFixed(1)},${api.Y(c[1]).toFixed(1)}L${(lx - 2).toFixed(1)},${(ly - 5).toFixed(1)}`);
          api.lbl(api.x.invert(lx), api.y.invert(ly), 'DWL', { cls: 'lbl--area lbl--dwl', avoid: false });
        }
      }
      if (S.dV) api.seg(Q0, 0, Q0, 110, { cls: 'curve--demand' }); else api.fn(x => sp.A - sp.B * x, { cls: 'curve--demand', x0: 0, x1: 105, n: 2 });
      if (S.sV) api.seg(Q0, 0, Q0, 110, { cls: 'curve--supply' }); else api.fn(x => sp.C + sp.D * x, { cls: 'curve--supply', x0: 0, x1: 105, n: 2 });
      // 曲線名稱放在上方不擠的地方
      const qd = S.dV ? Q0 : C.clamp((sp.A - 100) / sp.B, 0, 100), qs = S.sV ? Q0 : S.sH ? 100 : C.clamp((86 - sp.C) / sp.D, 4, 103);
      api.tag(qd, S.dV ? 100 : sp.A - sp.B * qd, '需求 D', 'curve--demand', { dx: 12 });
      api.tag(qs, S.sV ? 86 : sp.C + sp.D * qs, '供給 S', 'curve--supply', { anchor: 'end', dx: -12, dy: S.sH ? -14 : 0 });
      api.pt(r.q0, r.p0, { cls: 'pt--ghost', tip: { title: '課稅前的均衡（旋轉的軸心）', rows: [{ label: '價格', value: '50' }, { label: '數量', value: '50' }] } });
      api.pt(q, r.pb); api.pt(q, r.ps);
      if (S.t > 0) {   // 稅額標在楔子下端的右下方（那裡在供給線下面，是空的）；太貼近橫軸就改標在上端的右上方
        const low = api.Y(0) - api.Y(r.ps) > 34;
        api.bracket(q, r.ps, q, r.pb, { label: 't = ' + fmt.t(S.t, 0), side: 'right', shift: [10, 0], at: low ? 0 : 1, ldy: low ? 14 : -14 });
      }
      api.axisTag('y', r.pb, '買 ' + fmt.t(r.pb, 1));
      api.axisTag('y', r.p0, '50');
      api.axisTag('y', r.ps, '賣 ' + fmt.t(r.ps, 1));
      api.guide(q, r.ps, { toY: false, xTag: fmt.t(q, 1) });
      const top = bs >= 0.25;
      api.handle('t', q, top ? r.pb : r.ps, {
        label: `稅額（上下拖曳楔子${top ? '上端' : '下端'}）`, valueText: `稅額 ${S.t} 元`, now: S.t, min: 0, max: TMAX, dir: 'y',
        keyMap: (k, mul) => setT(S.t + (top ? 1 : -1) * upKey(k) * mul),
        onDrag: (xv, yv) => setT(top ? (yv - P0) / bs : (P0 - yv) / (1 - bs))
      });
      api.desc(`稅額 ${S.t}：買方付 ${fmt.t(r.pb, 1)}、賣方收 ${fmt.t(r.ps, 1)}，買方負擔 ${fmt.pct(bs, 0)}、賣方負擔 ${fmt.pct(1 - bs, 0)}，無謂損失 ${fmt.n(r.DWL, 1)}。`);
    });
    function setT(v) { S.t = C.clamp(Math.round(v), 0, TMAX); sync(); }
    const ctl = $(root, '.fig__controls');
    const sPre = C.seg(ctl, { title: '預設組合', value: 'normal', options: [
      { value: 'normal', label: '一般' }, { value: 'dvert', label: '需求垂直' }, { value: 'sflat', label: '供給水平' }, { value: 'svert', label: '供給垂直' }],
      onChange: v => applyPreset(v) });
    function sens(html, key, onSet) {
      const s = C.slider(ctl, { html, min: 0, max: 10, step: 1, value: S[key], fmt: words, onInput: v => { S[key] = v; onSet(); sync(); } });
      const ends = C.h('div', 'control__ends');
      ends.append(C.h('span', null, '← 跑不掉'), C.h('span', null, '很會跑 →'));
      s.row.appendChild(ends);
      return s;
    }
    const sD = sens('<i class="swatch" style="--sw:var(--c-demand)"></i>需求：價格一漲，買方多會跑？', 'sd', () => { S.dV = false; });
    const sS = sens('<i class="swatch" style="--sw:var(--c-supply)"></i>供給：價格一跌，賣方多會跑？', 'ss', () => { S.sH = S.sV = false; });
    const A = C.actions(ctl);
    C.btn(A, { label: '重設', onClick: () => { Object.assign(S, INIT); sD.set(S.sd); sS.set(S.ss); sync(); } });
    function applyPreset(v) {
      Object.assign(S, { sd: 5, ss: 5, dV: false, sH: false, sV: false });
      if (v === 'dvert') { S.dV = true; S.sd = 0; }
      if (v === 'sflat') { S.sH = true; S.ss = 10; }
      if (v === 'svert') { S.sV = true; S.ss = 0; }
      sD.set(S.sd); sS.set(S.ss);
      sync();
    }
    function presetNow() {
      if (S.dV && !S.sH && !S.sV && S.ss === 5) return 'dvert';
      if (S.sH && !S.dV && S.sd === 5) return 'sflat';
      if (S.sV && !S.dV && S.sd === 5) return 'svert';
      if (!S.dV && !S.sH && !S.sV && S.sd === 5 && S.ss === 5) return 'normal';
      return 'custom';
    }
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'pb', html: '買方付 p<sub>b</sub>' }, { key: 'ps', html: '賣方收 p<sub>s</sub>' },
      { key: 'bs', label: '買方負擔' }, { key: 'ss', label: '賣方負擔' },
      { key: 'T', label: '稅收' }, { key: 'dwl', label: '無謂損失', hl: true }
    ]);
    const bar = $(root, '.sharebar'), barNum = $(root, '.sharebar-wrap__label .num');
    const note = noteOf(root);
    function sync() {
      const r = M.taxInverse(spec(), S.t), bs = share(), b = Math.round(bs * 100);
      R.set('pb', fmt.f(r.pb, 1), '元'); R.set('ps', fmt.f(r.ps, 1), '元');
      R.set('bs', b + '%'); R.set('ss', (100 - b) + '%');
      R.set('T', fmt.n(r.T, 0), '元'); R.set('dwl', fmt.n(r.DWL, 1), '元');
      sPre.set(presetNow());
      if (bar) {
        const seg = (k, w, nm) => (w > 0 ? `<span class="sharebar__seg sharebar__seg--${k}" style="--w:${w}">${w >= 16 ? nm + ' ' + w + '%' : ''}</span>` : '');
        bar.innerHTML = seg('buyer', b, '買方') + seg('seller', 100 - b, '賣方');
        bar.setAttribute('aria-label', `每 1 元稅，買方出 ${b}%，賣方出 ${100 - b}%`);
      }
      if (barNum) barNum.textContent = 't = ' + S.t;
      if (note) note.textContent = S.dV
        ? '需求垂直：買方完全跑不掉，稅一塊不少全部轉到買方身上。數量沒變，所以沒有無謂損失。'
        : S.sV
          ? '供給垂直：賣方完全跑不掉（貨已經在那裡了），稅全部由賣方吸收，買方價格一動也不動，也沒有無謂損失。'
          : S.sH
            ? '供給水平：價格只要低於 50，賣方就全部不賣了。賣方一點都不肯讓，所以稅全部落在買方，數量也縮得比較多。'
            : `買方負擔 ${b}%、賣方負擔 ${100 - b}%。比較跑不掉的是${b > 50 ? '買方' : b < 50 ? '賣方' : '……兩邊一樣'}，所以${b === 50 ? '兩邊各出一半' : (b > 50 ? '買方' : '賣方') + '扛得比較多'}。兩邊都越會跑，數量縮得越多，無謂損失 ${fmt.n(r.DWL, 1)} 也越大。`;
      T.check(!S.dV && !S.sH && !S.sV && bs < 0.2, `完成：賣方負擔 ${100 - b}%。你讓供給變得比較「跑不掉」，或讓需求比較「很會跑」，稅就黏到賣方身上。`);
      P.render();
    }
    sync();
  }

  function quizzes() {
    C.predict('#predict-16', {
      q: '同一筆從量稅，原本向賣方收，改成向買方收（每單位金額不變）。成交量會怎麼變？',
      opts: ['比向賣方收時更少', '完全一樣', '比向賣方收時更多'], a: 1,
      why: '不管向誰收，市場最後都要滿足兩件事：買方價格比賣方價格高 $t$，而且買的量等於賣的量。條件一模一樣，答案也就一模一樣。',
      see: 'fig-16-2'
    });
    C.quiz('#quiz-16', [
      { q: '市場價格高於均衡價格時，會出現什麼情況？價格接著會往哪走？',
        opts: ['超額供給，價格往下', '超額需求，價格往上', '超額供給，價格往上', '什麼都不會發生'], a: 0,
        why: '價格太高，想賣的比想買的多，貨賣不掉。賣方為了出清存貨會降價，價格往均衡靠近。' },
      { q: '某城市的房間數量短期內固定（供給垂直）。觀光客變多、需求增加時：',
        opts: ['價格上升、數量不變', '價格和數量都上升', '數量增加、價格不變', '價格下降'], a: 0,
        why: '數量動不了，需求增加只能反映在價格上。垂直供給下，均衡數量永遠等於那個固定量。' },
      { q: '政府把每單位 8 元的從量稅，從「向賣方收」改成「向買方收」。下列何者正確？',
        opts: ['買方實付、賣方實收、成交量全都不變', '買方的負擔變重', '賣方的負擔變重', '成交量會增加'], a: 0,
        why: '均衡只看兩個條件：$p_b - p_s = t$ 與 $D(p_b) = S(p_s)$。誰去繳稅不在式子裡，所以結果完全一樣。' },
      { q: '需求完全無彈性（垂直），政府向賣方課每單位 10 元的稅，買方付的價格會上漲多少？',
        opts: ['0 元，全部由賣方吸收', '5 元，兩邊各分一半', '10 元，全部轉給買方', '無法判斷'], a: 2,
        why: '買方不管多貴都買一樣多，等於完全跑不掉，所以整筆稅落在買方身上。數量沒變，因此也沒有無謂損失。' },
      { q: '在什麼情況下，從量稅<strong>不會</strong>造成無謂損失？',
        opts: ['需求或供給有一邊完全無彈性（垂直）時', '稅額很小的時候', '向買方課稅的時候', '需求和供給都很平的時候'], a: 0,
        why: '無謂損失來自「因為課稅而少成交的那些交易」。只要有一邊是垂直的，數量就不會減少，那個三角形的底是 0。' }
    ]);
  }

  C.ready(() => {
    figMarket();
    figWho();
    figIncidence();
    quizzes();
  });
})();
