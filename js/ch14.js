/* =========================================================
   ch14.js — 第 14 章 消費者剩餘
   圖 14-1 從階梯到面積／14-2 漲價讓你損失多少？
   圖 14-3 補償變量 vs 對等變量（旗艦）／14-4 政策的帳本
   ========================================================= */
(function () {
  'use strict';
  const C = CORE, fmt = C.fmt;
  const $ = (root, s) => root.querySelector(s);
  const centroid = pts => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

  /* 圖 14-1  從階梯到面積：第 q 公升鮮奶的保留價格 r(q) = 80 − 10q */
  function figStairs() {
    const root = document.getElementById('fig-14-1');
    if (!root) return;
    const r = q => 80 - 10 * q, QMAX = 8;
    const INIT = { du: 1, p: 35 };
    const S = Object.assign({}, INIT);
    const seen = new Set([1]);
    const T = C.task(root);
    const UNIT = { 1: '1 公升', 0.5: '½ 公升', 0.25: '¼ 公升', 0: '連續' };
    function calc(du) {
      if (du === 0) { const q = Math.max(0, (80 - S.p) / 10); const wtp = 80 * q - 5 * q * q; return { q, wtp, paid: S.p * q, cs: wtp - S.p * q }; }
      let q = 0, wtp = 0;
      for (let k = 0; k * du < QMAX - 1e-9; k++) { const a = k * du, rv = r(a); if (rv >= S.p - 1e-9) { q = a + du; wtp += rv * du; } else break; }
      return { q, wtp, paid: S.p * q, cs: wtp - S.p * q };
    }
    C.legend($(root, '.fig__legend'), [
      { label: '保留價格（階梯）', cls: 'curve--demand' },
      { label: '切到無限細的極限', cls: 'curve--demand curve--thin curve--faint' },
      { label: '消費者剩餘', kind: 'area', cls: 'area--cs' }
    ]);
    const P = C.plot($(root, '.fig__plot'), { label: '保留價格階梯與消費者剩餘' }, api => {
      api.frame({ x: [0, 8.6], y: [0, 88], xLabel: '購買量（公升）', yLabel: '每公升價格（元）', xTickValues: [0, 2, 4, 6, 8], yTickValues: [0, 20, 40, 60, 80] });
      const c = calc(S.du);
      const tip = () => ({ title: '消費者剩餘', rows: [{ label: '願付總額', value: fmt.n(c.wtp, 1) }, { label: '實付總額', value: fmt.n(c.paid, 1) }, { label: '剩餘', value: fmt.n(c.cs, 1) }] });
      if (S.du === 0) { if (c.q > 0) api.poly([[0, 80], [c.q, S.p], [0, S.p]], { cls: 'area--cs', tip }); }
      else if (c.q > 0) {
        const pts = [[0, S.p]];
        for (let k = 0; k * S.du < c.q - 1e-9; k++) { const a = k * S.du; pts.push([a, r(a)], [a + S.du, r(a)]); }
        pts.push([c.q, S.p]);
        api.poly(pts, { cls: 'area--cs', tip });
      }
      api.fn(r, { cls: 'curve--demand curve--thin curve--faint', x0: 0, x1: QMAX });
      if (S.du > 0) {
        const st = [];
        for (let k = 0; k * S.du < QMAX - 1e-9; k++) { const a = k * S.du; st.push([a, r(a)], [a + S.du, r(a)]); }
        api.path(st, { cls: 'curve--demand' });
      } else api.fn(r, { cls: 'curve--demand', x0: 0, x1: QMAX });
      api.hline(S.p, { cls: 'curve curve--budget curve--thin', layer: 'curves', x1: 8.6 });
      if (c.cs > 25) api.lbl(c.q * 0.3, S.p + (80 - S.p) * 0.28, '消費者剩餘', { anchor: 'middle', cls: 'lbl--area lbl--cs' });
      api.axisTag('y', S.p, 'p ' + fmt.t(S.p, 0));
      if (c.q > 0) api.guide(c.q, S.p, { toY: false, xTag: fmt.t(c.q, 2) });
      api.handle('p', 8.3, S.p, {
        label: '每公升價格（上下拖曳）', valueText: `價格 ${fmt.t(S.p, 0)} 元`, now: S.p, min: 5, max: 80, dir: 'y',
        keyMap: (k, mul) => { S.p = M.clamp(S.p + (k === 'ArrowUp' || k === 'ArrowRight' ? 1 : -1) * mul, 5, 80); sync(); },
        onDrag: (xv, yv) => { S.p = M.clamp(Math.round(yv), 5, 80); sync(); }
      });
      api.desc(`價格 ${S.p} 元，單位 ${UNIT[S.du]}：買 ${fmt.t(c.q, 2)} 公升，消費者剩餘 ${fmt.t(c.cs, 1)} 元。`);
    });
    const ctl = $(root, '.fig__controls');
    const sU = C.seg(ctl, { title: '一單位切多大？', value: 1, options: [1, 0.5, 0.25, 0].map(v => ({ value: v, label: UNIT[v] })),
      onChange: v => { S.du = +v; seen.add(S.du); sync(); } });
    const A = C.actions(ctl);
    C.btn(A, { label: '重設', onClick: () => { Object.assign(S, INIT); sU.set(1); sync(); } });
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'q', label: '購買量' }, { key: 'wtp', label: '願付總額' }, { key: 'paid', label: '實付總額' }, { key: 'cs', label: '消費者剩餘', hl: true }
    ]);
    const note = $(root, '.fig__note');
    function sync() {
      const c = calc(S.du), cont = calc(0);
      R.set('q', fmt.t(c.q, 2), '公升');
      R.set('wtp', fmt.n(c.wtp, 1), '元');
      R.set('paid', fmt.n(c.paid, 1), '元');
      R.set('cs', fmt.n(c.cs, 1), '元');
      if (note) note.textContent = S.du === 0
        ? `連續的極限：剩餘就是需求線下、價格線上的三角形 = ½ × ${fmt.t(cont.q, 2)} × (80 − ${S.p}) = ${fmt.n(cont.cs, 1)} 元。`
        : `一單位 ${UNIT[S.du]}：剩餘 ${fmt.n(c.cs, 1)} 元，比連續的 ${fmt.n(cont.cs, 1)} 元多 ${fmt.n(c.cs - cont.cs, 1)}。階梯越細，多出來的小三角形越少。`;
      T.check(seen.has(1) && S.du === 0);
      P.render();
    }
    sync();
  }

  /* 圖 14-2  漲價讓你損失多少？ΔCS = 長方形 R + 三角形 T；需求 p = 60 − 2x */
  function figPriceRise() {
    const root = document.getElementById('fig-14-2');
    if (!root) return;
    const a = 60, b = 2;
    const xOf = p => Math.max(0, (a - p) / b);
    const INIT = { p1: 20, p2: 30 };
    const S = Object.assign({}, INIT);
    const T = C.task(root);
    function calc() {
      const up = S.p2 >= S.p1, hi = Math.max(S.p1, S.p2), lo = Math.min(S.p1, S.p2);
      const xh = xOf(hi), xl = xOf(lo);
      const Rr = (hi - lo) * xh, Tt = 0.5 * (hi - lo) * (xl - xh);
      return { up, hi, lo, xh, xl, R: Rr, T: Tt, d: (up ? -1 : 1) * (Rr + Tt) };
    }
    C.legend($(root, '.fig__legend'), [
      { label: '需求', cls: 'curve--demand' },
      { label: '長方形 R', kind: 'area', cls: 'area--lost' },
      { label: '三角形 T（斜線）', kind: 'area', cls: 'area--lost', pat: 'dwl' },
      { label: '剩下的消費者剩餘', kind: 'area', cls: 'area--cs' }
    ]);
    const P = C.plot($(root, '.fig__plot'), { label: '價格變動造成的消費者剩餘變化' }, api => {
      api.frame({ x: [0, 31], y: [0, 64], xLabel: '數量 x', yLabel: '價格 p', xTickValues: [0, 10, 20, 30], yTickValues: [0, 20, 40, 60] });
      const c = calc();
      const cls = c.up ? 'area--lost' : 'area--gain';
      api.poly([[0, a], [c.xh, c.hi], [0, c.hi]], { cls: 'area--cs', tip: { title: '剩下的消費者剩餘', rows: [{ label: '面積', value: fmt.n(0.5 * (a - c.hi) * c.xh, 1) }] } });
      if (c.hi > c.lo) {
        api.rect(0, c.lo, c.xh, c.hi, { cls, tip: () => ({ title: c.up ? 'R：繼續買的，每單位多付' : 'R：原本就買的，每單位省下', rows: [{ label: '面積', value: fmt.n(c.R, 1) }] }) });
        api.poly([[c.xh, c.hi], [c.xl, c.lo], [c.xh, c.lo]], { cls, pat: 'dwl', tip: () => ({ title: c.up ? 'T：因為貴而不買的' : 'T：因為便宜而多買的', rows: [{ label: '面積', value: fmt.n(c.T, 1) }] }) });
        const lc = 'lbl--area ' + (c.up ? 'lbl--lost' : 'lbl--gain');
        if (c.xh > 3 && c.hi - c.lo > 3) api.lbl(c.xh / 2, (c.hi + c.lo) / 2, 'R', { anchor: 'middle', cls: lc, clash: 'hide' });
        if (c.xl - c.xh > 0.3) {
          // 三角形夠大、離兩個黃點都夠遠：T 寫在裡面；否則寫在三角形右邊，用細線指回去
          const ct = centroid([[c.xh, c.hi], [c.xl, c.lo], [c.xh, c.lo]]);
          const cx = api.X(ct[0]), cy = api.Y(ct[1]);
          const far = [[c.xh, c.hi], [c.xl, c.lo]].every(([hx, hy]) => Math.hypot(api.X(hx) - cx, api.Y(hy) - cy) > 22);
          if (far && api.X(c.xl) - api.X(c.xh) > 30 && api.Y(c.lo) - api.Y(c.hi) > 22) api.lbl(ct[0], ct[1], 'T', { anchor: 'middle', cls: lc });
          else {
            const tx = api.X(c.xl) + 22, ty = (api.Y(c.hi) + api.Y(c.lo)) / 2 - 8;
            api.L.labels.append('path').attr('class', 'leader').attr('d', `M${cx.toFixed(1)},${cy.toFixed(1)}L${(tx - 4).toFixed(1)},${ty.toFixed(1)}`);
            api.lbl(api.x.invert(tx), api.y.invert(ty), 'T', { cls: lc, avoid: false });
          }
        }
      }
      api.fn(x => a - b * x, { cls: 'curve--demand', x0: 0, x1: 30 });
      api.tag(27, a - b * 27, '需求', 'curve--demand', { dx: 6, dy: -14 });
      api.hline(S.p1, { cls: 'guide', x1: xOf(S.p1) });
      api.hline(S.p2, { cls: 'guide', x1: xOf(S.p2) });
      api.axisTag('y', S.p1, 'p′ ' + S.p1);
      api.axisTag('y', S.p2, 'p″ ' + S.p2);
      api.guide(xOf(S.p1), S.p1, { toY: false, xTag: fmt.t(xOf(S.p1), 1) });
      api.guide(xOf(S.p2), S.p2, { toY: false, xTag: fmt.t(xOf(S.p2), 1) });
      const mk = (key, name) => api.handle(key, xOf(S[key]), S[key], {
        label: `${name}（上下拖曳）`, valueText: `${name} ${S[key]} 元`, now: S[key], min: 2, max: 58, dir: 'y',
        keyMap: (k, mul) => { S[key] = M.clamp(S[key] + (k === 'ArrowUp' || k === 'ArrowRight' ? 1 : -1) * mul, 2, 58); sync(); },
        onDrag: (xv, yv) => { S[key] = M.clamp(Math.round(yv), 2, 58); sync(); }
      });
      mk('p1', '原價 p′');
      mk('p2', '新價 p″');
      api.desc(`原價 ${S.p1}、新價 ${S.p2}：長方形 ${fmt.n(c.R, 1)}、三角形 ${fmt.n(c.T, 1)}，消費者剩餘變化 ${fmt.n(c.d, 1)}。`);
    });
    const ctl = $(root, '.fig__controls');
    const A = C.actions(ctl);
    C.btn(A, { label: '重設', onClick: () => { Object.assign(S, INIT); sync(); } });
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'R', label: '長方形 R' }, { key: 'T', label: '三角形 T' }, { key: 'd', label: '剩餘的變化 ΔCS', hl: true }, { key: 'dx', label: '數量變化' }
    ]);
    const note = $(root, '.fig__note');
    function sync() {
      const c = calc();
      R.set('R', fmt.n(c.R, 1)); R.set('T', fmt.n(c.T, 1)); R.set('d', (c.d > 0 ? '+' : '') + fmt.n(c.d, 1));
      R.set('dx', fmt.sgn(xOf(S.p2) - xOf(S.p1), 1));
      if (note) note.textContent = S.p1 === S.p2 ? '兩個價格一樣：剩餘沒有變。'
        : c.up ? `漲價：R 是「還繼續買的 ${fmt.t(c.xh, 1)} 單位，每單位多付 ${c.hi - c.lo} 元」；T 是「因為變貴乾脆不買的那些，原本賺到的剩餘」。合計損失 ${fmt.n(-c.d, 1)}。`
          : `降價：R 變成「原本就買的 ${fmt.t(c.xh, 1)} 單位，每單位省下 ${c.hi - c.lo} 元」；T 變成「因為便宜而多買的那些，帶來的新剩餘」。合計多賺 ${fmt.n(c.d, 1)}。`;
      T.check(S.p2 < S.p1);
      P.render();
    }
    sync();
  }

  /* 圖 14-3  補償變量 vs 對等變量（旗艦）；m = 100、p₂ = 1、原價 1；CD α = 0.5 或準線性 β = 30 */
  function figCVEV() {
    const root = document.getElementById('fig-14-3');
    if (!root) return;
    const m = 100, P0 = 1, AL = 0.5, BE = 30;
    const INIT = { mode: 'cv', util: 'cd', p: 2 };
    const S = Object.assign({}, INIT);
    const T = C.task(root);
    const XD = [0, 130], YD = [0, 200];
    function model() {
      const cd = S.util === 'cd';
      const dem = p => (cd ? M.CD.demand(AL, p, m) : M.QL.demand(BE, p, m));
      const Uf = (x1, x2) => (cd ? M.CD.U(AL, x1, x2) : M.QL.U(BE, x1, x2));
      const ic = (u, x1) => (cd ? M.CD.indiff(AL, u, x1) : M.QL.indiff(BE, u, x1));
      const meas = cd ? M.CD.measures(AL, m, P0, S.p) : M.QL.measures(BE, m, P0, S.p);
      const A = dem(P0), B = dem(S.p);
      const u0 = Uf(A.x1, A.x2), u1 = Uf(B.x1, B.x2);
      const mc = m + meas.CV, me = m - meas.EV;
      const Cpt = cd ? { x1: AL * mc / S.p, x2: (1 - AL) * mc } : { x1: BE / S.p, x2: mc - BE };
      const Ept = cd ? { x1: AL * me / P0, x2: (1 - AL) * me } : { x1: BE / P0, x2: me - BE };
      return { A, B, u0, u1, ic, mc, me, Cpt, Ept, meas };
    }
    C.legend($(root, '.fig__legend'), [
      { label: '原預算線（p₁′ = 1）', cls: 'curve--budget curve--faint' },
      { label: '新預算線（p₁″）', cls: 'curve--budget' },
      { label: '補償／對等預算線', cls: 'curve--budget curve--dashed' },
      { label: '原、新無異曲線', cls: 'curve--indiff' }
    ]);
    const P = C.plot($(root, '.fig__plot'), { label: '補償變量與對等變量：兩財貨平面', aspect: 0.62, aspectNarrow: 0.95, maxH: 520 }, api => {
      api.frame({ x: XD, y: YD, xLabel: '財貨 1 的數量 x₁', yLabel: '財貨 2（＝錢）x₂', xTickValues: [0, 25, 50, 75, 100, 125], yTickValues: [0, 50, 100, 150, 200] });
      const k = model();
      const line = (inc, p, cls) => api.fn(x => inc - p * x, { cls, x0: 0, x1: Math.min(XD[1], inc / p) });
      line(m, P0, 'curve--budget curve--faint');
      line(m, S.p, 'curve--budget');
      api.fn(x => k.ic(k.u0, x), { cls: 'curve--indiff curve--faint', x0: 3, x1: XD[1], n: 220 });
      api.fn(x => k.ic(k.u1, x), { cls: 'curve--indiff', x0: 3, x1: XD[1], n: 220 });
      // u″ 標在橫軸約 85% 處、曲線上方（右端太貼近橫軸）；u′ 在最右端
      api.tag(XD[1], k.ic(k.u0, XD[1]), 'u′', 'curve--indiff curve--faint', { anchor: 'end', dy: -12 });
      api.tag(110, k.ic(k.u1, 110), 'u″', 'curve--indiff', { anchor: 'end', dy: -12 });
      // CV／EV 的括號標籤放在括號頂端的上方：中段會被虛線預算線穿過
      const vbr = (lo, hi, text) => api.bracket(0, Math.min(lo, hi), 0, Math.max(lo, hi), {
        label: text, side: 'right', shift: [12, 0], at: 1, ldy: -16, lcls: 'lbl--area', alt: [{ at: 0, ldy: 16 }, { at: 0.5, ldy: 0 }] });
      if (Math.abs(S.p - P0) > 1e-9) {
        if (S.mode === 'cv') {
          line(k.mc, S.p, 'curve--budget curve--dashed');
          vbr(m, k.mc, `CV ${fmt.t(Math.abs(k.meas.CV), 1)}`);
          api.pt(k.Cpt.x1, k.Cpt.x2, { tip: { title: 'C：新價格下回到 u′', rows: [{ label: '所需所得', value: fmt.n(k.mc, 1) }] } });
          api.lbl(k.Cpt.x1, k.Cpt.x2, 'C', { dx: 10, dy: -12, cls: 'lbl--area' });
        } else {
          line(k.me, P0, 'curve--budget curve--dashed');
          vbr(k.me, m, `EV ${fmt.t(Math.abs(k.meas.EV), 1)}`);
          api.pt(k.Ept.x1, k.Ept.x2, { tip: { title: 'E：舊價格下掉到 u″', rows: [{ label: '所需所得', value: fmt.n(k.me, 1) }] } });
          api.lbl(k.Ept.x1, k.Ept.x2, 'E', { dx: 10, dy: -12, cls: 'lbl--area' });
        }
      }
      api.pt(k.A.x1, k.A.x2, { cls: 'pt--ghost', tip: { title: 'A：原本的選擇', rows: [{ label: 'x₁', value: fmt.t(k.A.x1, 1) }, { label: 'x₂', value: fmt.t(k.A.x2, 1) }] } });
      api.lbl(k.A.x1, k.A.x2, 'A', { dx: -12, dy: -14, anchor: 'end', cls: 'lbl--area' });
      api.pt(k.B.x1, k.B.x2, { cls: 'pt--eq', tip: { title: 'B：新價格下的選擇', rows: [{ label: 'x₁', value: fmt.t(k.B.x1, 1) }, { label: 'x₂', value: fmt.t(k.B.x2, 1) }] } });
      api.lbl(k.B.x1, k.B.x2, 'B', { dx: 18, dy: 18, cls: 'lbl--area' });   // 一般效用時黃點就在 B 上：離開黃點半徑 + 8
      api.axisTag('y', m, 'm 100');
      const ang = Math.atan2(api.Y(0) - api.Y(m), api.X(m / S.p) - api.X(0)) * 180 / Math.PI;
      api.handle('p', 50 / S.p, 50, {
        label: '新預算線（左右拖曳改變 p₁″）', valueText: `p₁″ = ${fmt.f(S.p, 2)}`, now: S.p, min: 0.5, max: 3, dir: ang,
        keyMap: (key, mul) => { S.p = M.clamp(+(S.p + (key === 'ArrowLeft' || key === 'ArrowUp' ? 0.05 : -0.05) * mul).toFixed(2), 0.5, 3); sync(); },
        onDrag: xv => { S.p = M.clamp(Math.round(50 / Math.max(xv, 1) / 0.05) * 0.05, 0.5, 3); sync(); }
      });
      api.desc(`p₁ 從 1 變成 ${fmt.f(S.p, 2)}。CV ${fmt.t(Math.abs(k.meas.CV), 1)}、EV ${fmt.t(Math.abs(k.meas.EV), 1)}、ΔCS ${fmt.t(Math.abs(k.meas.dCS), 1)}。`);
    });
    const P2 = C.plot($(root, '.fig__plot--sub'), { label: '三種福利衡量的長度比較', aspect: 0.26, aspectNarrow: 0.45, minH: 150, maxH: 210, margin: { t: 14, r: 56, b: 46, l: 60 }, marginNarrow: { t: 12, r: 50, b: 44, l: 56 } }, api => {
      const k = model();
      const vals = [['EV', Math.abs(k.meas.EV)], ['ΔCS', Math.abs(k.meas.dCS)], ['CV', Math.abs(k.meas.CV)]];
      api.frame({ x: [0, 80], y: [0, 3], grid: false, xLabel: S.p >= P0 ? '漲價的損失（元）' : '降價的好處（元）',
        xTickValues: [0, 20, 40, 60, 80], yTickValues: [0.5, 1.5, 2.5], yFormat: v => ({ 0.5: 'CV', 1.5: 'ΔCS', 2.5: 'EV' }[v]) });
      vals.forEach(([nm, v], i) => {
        const yc = 2.5 - i;
        api.rect(0, yc - 0.3, Math.min(v, 80), yc + 0.3, { cls: 'bar', tip: { title: nm, rows: [{ label: '金額', value: fmt.f(v, 2) }] } });
        api.lbl(Math.min(v, 80), yc, fmt.t(v, 1), { dx: 6, cls: 'bar-val' });
      });
    });
    const ctl = $(root, '.fig__controls');
    const sM = C.seg(ctl, { title: '圖上顯示', value: S.mode, options: [{ value: 'cv', label: '補償變量 CV' }, { value: 'ev', label: '對等變量 EV' }], onChange: v => { S.mode = v; sync(); } });
    const sUt = C.seg(ctl, { title: '效用型態', value: S.util, options: [{ value: 'cd', label: '一般（Cobb-Douglas）' }, { value: 'ql', label: '準線性' }], onChange: v => { S.util = v; sync(); } });
    const sp = C.slider(ctl, { html: '財貨 1 的新價格 p₁″（原價 1）', min: 0.5, max: 3, step: 0.05, value: S.p, snap: [1], snapTol: 0.04, fmt: v => fmt.f(v, 2), onInput: v => { S.p = v; sync(); } });
    const A = C.actions(ctl);
    C.btn(A, { label: '重設', onClick: () => { Object.assign(S, INIT); sM.set(S.mode); sUt.set(S.util); sync(); } });
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'cv', label: '補償變量 CV' }, { key: 'ev', label: '對等變量 EV' }, { key: 'cs', label: '消費者剩餘變化 ΔCS' }, { key: 'ord', label: '大小關係', hl: true }
    ]);
    const note = $(root, '.fig__note [data-dyn]');
    function sync() {
      sp.set(S.p);
      const k = model();
      R.set('cv', fmt.f(Math.abs(k.meas.CV), 1)); R.set('ev', fmt.f(Math.abs(k.meas.EV), 1)); R.set('cs', fmt.f(Math.abs(k.meas.dCS), 1));
      const same = Math.abs(S.p - P0) < 1e-9;
      R.badge('ord', same ? '價格沒變' : S.util === 'ql' ? '三者相等' : S.p > P0 ? 'EV < ΔCS < CV' : 'CV < ΔCS < EV', same ? '' : S.util === 'ql' ? 'good' : 'info');
      if (note) note.textContent = S.mode === 'cv'
        ? ' 現在顯示 CV：在新價格下，要給你多少錢，才能回到原來的無異曲線 u′？虛線就是那條「補償預算線」。'
        : ' 現在顯示 EV：在舊價格下，要拿走你多少錢，才會跟價格變動後一樣（掉到 u″）？虛線就是那條「對等預算線」。';
      T.check(S.util === 'ql' && !same);
      P.render(); P2.render();
    }
    sync();
  }

  /* 圖 14-4  政策的帳本；需求 p = 30 − q、供給 p = 3 + 0.5q（q₀ = 18、p₀ = 12、總剩餘 243） */
  function figPolicy() {
    const root = document.getElementById('fig-14-4');
    if (!root) return;
    const A = 30, B = 1, Cc = 3, D = 0.5;
    const PD = q => A - B * q, PSf = q => Cc + D * q;
    const base = M.policy(A, B, Cc, D, 'free', 0);
    const TOTAL = base.total;
    const SPEC = {
      free: { short: '自由市場' },
      tax: { short: '從量稅', label: '每單位稅額 t', min: 0, max: 12, step: 0.5 },
      floor: { short: '價格下限', label: '價格下限（元）', min: base.p0, max: 26, step: 0.5 },
      ceiling: { short: '價格上限', label: '價格上限（元）', min: 4, max: base.p0, step: 0.5 },
      ration: { short: '數量管制', label: '配額數量', min: 2, max: base.q0, step: 0.5 }
    };
    const DEF = { tax: 3, floor: 16, ceiling: 9, ration: 12 };
    const S = { kind: 'free', v: Object.assign({}, DEF) };
    const T = C.task(root);
    const res = () => M.policy(A, B, Cc, D, S.kind, S.kind === 'free' ? 0 : S.v[S.kind]);
    const polyArea = pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
    C.legend($(root, '.fig__legend'), [
      { label: '消費者剩餘', kind: 'area', cls: 'area--cs' },
      { label: '生產者剩餘', kind: 'area', cls: 'area--ps' },
      { label: '稅收／配額租（點狀）', kind: 'area', cls: 'area--tax', pat: 'tax' },
      { label: '無謂損失（斜線）', kind: 'area', cls: 'area--dwl', pat: 'dwl' }
    ]);
    const P = C.plot($(root, '.fig__plot'), { label: '政策干預下的剩餘分配' }, api => {
      api.frame({ x: [0, 31], y: [0, 32], xLabel: '數量 q', yLabel: '價格 p', xTickValues: [0, 10, 20, 30], yTickValues: [0, 10, 20, 30], yPad: '買 28.5' });
      const r = res(), q = r.q, q0 = r.q0, p0 = r.p0;
      const lab = (pts, text, cls, min) => { if (Math.abs(polyArea(pts)) < (min || 6)) return; const c = centroid(pts); api.lbl(c[0], c[1], text, { anchor: 'middle', cls: 'lbl--area ' + cls }); };
      const tipOf = (t, v) => ({ title: t, rows: [{ label: '面積', value: fmt.n(v, 1) }] });
      let cs, ps, mid = null, dwl = null;
      if (S.kind === 'free' || !r.binding) { cs = [[0, A], [q0, p0], [0, p0]]; ps = [[0, p0], [q0, p0], [0, Cc]]; }
      else if (S.kind === 'tax' || S.kind === 'ration') {
        cs = [[0, A], [q, r.pb], [0, r.pb]]; ps = [[0, r.ps], [q, r.ps], [0, Cc]];
        mid = [[0, r.ps], [q, r.ps], [q, r.pb], [0, r.pb]]; dwl = [[q, r.pb], [q0, p0], [q, r.ps]];
      } else if (S.kind === 'floor') {
        const v = S.v.floor;
        cs = [[0, A], [q, v], [0, v]]; ps = [[0, v], [q, v], [q, PSf(q)], [0, Cc]]; dwl = [[q, v], [q0, p0], [q, PSf(q)]];
      } else {
        const v = S.v.ceiling;
        ps = [[0, v], [q, v], [0, Cc]]; cs = [[0, A], [q, PD(q)], [q, v], [0, v]]; dwl = [[q, PD(q)], [q0, p0], [q, v]];
      }
      api.poly(cs, { cls: 'area--cs', tip: tipOf('消費者剩餘', r.CS) });
      api.poly(ps, { cls: 'area--ps', tip: tipOf('生產者剩餘', r.PS) });
      if (mid) api.poly(mid, { cls: 'area--tax', pat: 'tax', tip: tipOf(S.kind === 'tax' ? '稅收' : '配額租（拿到配額的人賺走）', S.kind === 'tax' ? r.gov : r.coupon) });
      if (dwl) api.poly(dwl, { cls: 'area--dwl', pat: 'dwl', tip: tipOf('無謂損失', r.DWL) });
      lab(cs, 'CS', 'lbl--cs'); lab(ps, 'PS', 'lbl--ps');
      if (mid) lab(mid, S.kind === 'tax' ? '稅收' : '配額租', 'lbl--tax', 8);
      if (dwl && r.DWL > 0.2) {
        // DWL 的字放在均衡點右邊、供需兩線之間的空地（上方會有「賣不掉」括號與供給線標籤），細線指回斜線三角形
        const c = centroid(dwl), lx = q0 + 3.5, ly = p0 - 1.2;
        api.L.labels.append('path').attr('class', 'leader').attr('d', `M${api.X(c[0])},${api.Y(c[1])}L${api.X(lx)},${api.Y(ly)}`);
        api.lbl(lx, ly, 'DWL', { dx: 3, cls: 'lbl--area lbl--dwl', avoid: false });
      }
      api.fn(PD, { cls: 'curve--demand', x0: 0, x1: 30 });
      api.fn(PSf, { cls: 'curve--supply', x0: 0, x1: 30 });
      const lineY = (S.kind === 'floor' || S.kind === 'ceiling') && r.binding ? [S.v[S.kind]] : [];   // 價格上下限的線：曲線名稱不要壓在上面
      api.tag(10, PD(10), '需求 D', 'curve--demand', { dx: 8, dy: -12, avoidY: lineY });       // 需求線中段的右上方（右下端貼著橫軸）
      api.tag(4, PSf(4), '供給 S', 'curve--supply', { dx: 8, dy: 14, avoidY: lineY });      // 供給線起點的右下方（右端上方留給「賣不掉」括號、價格下限線）
      api.pt(q0, p0, { cls: S.kind === 'free' || !r.binding ? 'pt--eq' : 'pt--ghost' });
      if (S.kind === 'floor' && r.binding) {
        const v = S.v.floor, qs = (v - Cc) / D;
        api.hline(v, { cls: 'curve curve--budget curve--thin', layer: 'curves' });
        api.bracket(q, v, Math.min(qs, 31), v, { label: `賣不掉 ${fmt.t(qs - q, 1)}`, side: 'above', shift: [0, -10],
          alt: [{ at: 0.75 }, { at: 0.75, ldy: -14 }, { side: 'below', ldy: 20 }] });
      }
      if (S.kind === 'ceiling' && r.binding) {
        const v = S.v.ceiling, qd = (A - v) / B;
        api.hline(v, { cls: 'curve curve--budget curve--thin', layer: 'curves' });
        api.bracket(q, v, qd, v, { label: `買不到 ${fmt.t(qd - q, 1)}`, side: 'below', shift: [0, 10],
          alt: [{ at: 0.75 }, { at: 0.75, ldy: 14 }, { side: 'above', ldy: -20 }] });
      }
      if (S.kind !== 'free') api.guide(q, S.kind === 'ceiling' ? S.v.ceiling : r.pb, { toY: false, xTag: 'q ' + fmt.t(q, 1) });
      if (S.kind === 'tax' || S.kind === 'ration') { api.axisTag('y', r.pb, '買 ' + fmt.t(r.pb, 1)); api.axisTag('y', r.ps, '賣 ' + fmt.t(r.ps, 1)); }
      if (S.kind === 'floor' || S.kind === 'ceiling') api.axisTag('y', S.v[S.kind], fmt.t(S.v[S.kind], 1));
      if (S.kind === 'tax') {
        api.handle('t', q, r.pb, { label: '稅額（上下拖曳楔子上端）', valueText: `稅額 ${fmt.t(S.v.tax, 1)} 元`, now: S.v.tax, min: 0, max: 12, dir: 'y',
          keyMap: (k, mul) => setV(S.v.tax + (k === 'ArrowUp' || k === 'ArrowRight' ? 0.5 : -0.5) * mul),
          onDrag: (xv, yv) => setV((yv - p0) * (B + D) / B) });
      } else if (S.kind === 'floor' || S.kind === 'ceiling') {
        const v = S.v[S.kind];
        api.handle('v', q, v, { label: SPEC[S.kind].short + '（上下拖曳）', valueText: `${fmt.t(v, 1)} 元`, now: v, min: SPEC[S.kind].min, max: SPEC[S.kind].max, dir: 'y',
          keyMap: (k, mul) => setV(v + (k === 'ArrowUp' || k === 'ArrowRight' ? 0.5 : -0.5) * mul),
          onDrag: (xv, yv) => setV(yv) });
      } else if (S.kind === 'ration') {
        api.handle('q', q, r.ps, { label: '配額數量（左右拖曳）', valueText: `配額 ${fmt.t(S.v.ration, 1)}`, now: S.v.ration, min: 2, max: base.q0, dir: 'x',
          keyMap: (k, mul) => setV(S.v.ration + (k === 'ArrowRight' || k === 'ArrowUp' ? 0.5 : -0.5) * mul),
          onDrag: xv => setV(xv) });
      }
      api.desc(`${SPEC[S.kind].short}：消費者剩餘 ${fmt.n(r.CS, 1)}、生產者剩餘 ${fmt.n(r.PS, 1)}、稅收或配額租 ${fmt.n(r.gov + r.coupon, 1)}、無謂損失 ${fmt.n(r.DWL, 1)}。`);
    });
    function setV(v) {
      const sp = SPEC[S.kind];
      S.v[S.kind] = M.clamp(Math.round(v / sp.step) * sp.step, sp.min, sp.max);
      if (slot.ctl) slot.ctl.set(S.v[S.kind]);
      sync();
    }
    const ctl = $(root, '.fig__controls');
    C.seg(ctl, { title: '選一種政策', value: S.kind, options: Object.keys(SPEC).map(k => ({ value: k, label: SPEC[k].short })), onChange: v => { S.kind = v; buildSlot(); sync(); } });
    const slot = { el: C.h('div', 'fig__slot'), ctl: null };
    ctl.appendChild(slot.el);
    function buildSlot() {
      slot.el.textContent = '';
      slot.ctl = null;
      if (S.kind === 'free') {
        const sl = C.slider(slot.el, { label: '政策工具', min: 0, max: 1, step: 1, value: 0, fmt: () => '—' });
        sl.disable(true);
        slot.el.appendChild(C.h('p', 'control__hint', '自由市場：沒有政策可以調。選上面任何一種干預試試。'));
        return;
      }
      const sp = SPEC[S.kind];
      slot.ctl = C.slider(slot.el, { label: sp.label, min: sp.min, max: sp.max, step: sp.step, value: S.v[S.kind], fmt: v => fmt.t(v, 1), onInput: v => { S.v[S.kind] = v; sync(); } });
    }
    buildSlot();
    const Aa = C.actions(ctl);
    C.btn(Aa, { label: '重設', onClick: () => { S.v = Object.assign({}, DEF); buildSlot(); sync(); } });
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'cs', label: '消費者剩餘' }, { key: 'ps', label: '生產者剩餘' }, { key: 'gov', label: '稅收' },
      { key: 'dwl', label: '無謂損失', hl: true }, { key: 'q', label: '成交量' }
    ]);
    const bar = $(root, '.sharebar');
    const barNum = $(root, '.sharebar-wrap__label .num');
    const note = $(root, '.fig__note');
    function sync() {
      const r = res();
      R.set('cs', fmt.n(r.CS, 1)); R.set('ps', fmt.n(r.PS, 1));
      R.label('gov', S.kind === 'ration' ? '配額租' : '稅收');
      R.set('gov', fmt.n(S.kind === 'ration' ? r.coupon : r.gov, 1));
      R.set('dwl', fmt.n(r.DWL, 1)); R.set('q', fmt.t(r.q, 1));
      if (bar) {
        const segs = [['cs', 'CS', r.CS], ['ps', 'PS', r.PS], ['tax', S.kind === 'ration' ? '租' : '稅', r.gov + r.coupon], ['dwl', 'DWL', r.DWL]];
        bar.innerHTML = segs.filter(s => s[2] > 0.01).map(([k, nm, v]) => {
          const w = v / TOTAL * 100;
          return `<span class="sharebar__seg sharebar__seg--${k}" style="--w:${w.toFixed(2)}" title="${nm} ${fmt.n(v, 1)}">${w >= 11 ? nm + ' ' + fmt.n(v, 0) : ''}</span>`;
        }).join('');
        bar.setAttribute('aria-label', segs.map(s => `${s[1]} ${fmt.n(s[2], 1)}`).join('，') + `，合計 ${fmt.n(TOTAL, 0)}`);
      }
      if (barNum) barNum.textContent = '總長 = ' + fmt.n(TOTAL, 0);
      if (note) note.textContent = S.kind === 'free'
        ? `自由市場：成交 ${base.q0}、價格 ${base.p0}。消費者剩餘 ${fmt.n(base.CS, 0)}＋生產者剩餘 ${fmt.n(base.PS, 0)} = ${fmt.n(TOTAL, 0)}，這是能分的最大一塊餅。生產者剩餘就是價格線和供給線之間的面積。`
        : !r.binding ? `${SPEC[S.kind].short}現在「沒有綁住」：設在市場自己會到的地方之外，所以跟自由市場一樣。`
          : S.kind === 'tax' ? `從量稅 ${fmt.t(S.v.tax, 1)}：買方付 ${fmt.t(r.pb, 1)}、賣方收 ${fmt.t(r.ps, 1)}。政府拿走中間那條，但兩邊合計少了 ${fmt.n(r.DWL, 1)}，誰都沒拿到。`
            : S.kind === 'floor' ? `價格下限 ${fmt.t(S.v.floor, 1)}：買的人變少，只成交 ${fmt.t(r.q, 1)}，還有一堆賣不掉。這裡假設成本最低的廠商先賣到。`
              : S.kind === 'ceiling' ? `價格上限 ${fmt.t(S.v.ceiling, 1)}：賣的人變少，只成交 ${fmt.t(r.q, 1)}，很多人買不到。這裡假設最想買的人先買到。`
                : `配額 ${fmt.t(S.v.ration, 1)}：數量被卡住，買賣價差變成「配額租」，由拿到配額的人賺走。`;
      T.check(S.kind === 'tax' && Math.abs(S.v.tax - 6) < 1e-9);
      P.render();
    }
    sync();
  }

  function quizzes() {
    C.predict('#predict-14', {
      q: '價格上漲時，「補你多少錢才回到原本的滿足」（CV）和「現在拿走你多少錢，等於漲價那麼慘」（EV），哪個比較大？',
      opts: ['CV 比較大', 'EV 比較大', '一定一樣大', '看漲多少，沒有規律'], a: 0,
      why: '一般的正常財，漲價時 CV > EV，需求曲線下的 ΔCS 夾在兩者中間。只有<strong>準線性效用</strong>（沒有所得效果）時，三者才會完全相同。',
      see: 'fig-14-3'
    });
    C.quiz('#quiz-14', [
      { q: '小明對第 1、2、3、4 杯飲料的保留價格是 70、55、40、30 元。一杯賣 30 元，他的消費者剩餘是多少？',
        opts: ['75 元', '85 元', '195 元', '120 元'], a: 0,
        why: '每一杯的剩餘 = 保留價格 − 價格：$40 + 25 + 10 + 0 = 75$。第 4 杯剛好沒賺也沒賠。' },
      { q: '價格從 20 漲到 30，需求量從 20 降到 15。消費者剩餘損失中的「長方形」代表？',
        opts: ['還繼續買的 15 單位，每單位多付 10 元', '不再買的 5 單位，原本賺到的剩餘', '政府收到的稅', '廠商多賺的利潤'], a: 0,
        why: '長方形 $= (30-20)\\times 15 = 150$：繼續買的人每單位多付的錢。三角形 $= \\tfrac12 \\times 10 \\times 5 = 25$，才是不再買的那些損失的剩餘。' },
      { q: '補償變量 CV 是用哪一組價格來量的？',
        opts: ['新價格：在新價格下要補多少錢，才回到原本的效用', '舊價格：在舊價格下要拿走多少錢', '新舊價格的平均', '跟價格無關，只看所得'], a: 0,
        why: 'CV 用<strong>新</strong>價格、以<strong>舊</strong>效用為目標；EV 反過來，用<strong>舊</strong>價格、以<strong>新</strong>效用為目標。' },
      { q: '什麼情況下，CV、EV 和 ΔCS 三者剛好相等？',
        opts: ['效用是準線性的（沒有所得效果）', '只要價格是上漲的', '只要需求曲線是直線', '任何情況都相等'], a: 0,
        why: '準線性效用 $u = v(x_1) + x_2$ 讓 $x_1$ 的需求不受所得影響，補多少錢都不會改變選擇，所以三種量法完全一致。' },
      { q: '供需都是直線。從量稅由 $t$ 加倍到 $2t$，無謂損失變成原來的幾倍？',
        opts: ['2 倍', '4 倍', '不變', '一半'], a: 1,
        why: '無謂損失是三角形 $\\tfrac12 \\times t \\times \\Delta q$，而 $\\Delta q$ 也跟 $t$ 成正比。高和底都加倍，面積變 4 倍。' }
    ]);
  }

  C.ready(() => {
    figStairs();
    figPriceRise();
    figCVEV();
    figPolicy();
    quizzes();
  });
})();
