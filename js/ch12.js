/* =========================================================
   ch12.js — 第 12 章 不確定性
   圖 12-1 你有多怕輸？／12-2 買多少保險才剛好？（旗艦）
   圖 12-3 兩支股票（迷你）／12-4 一百個人湊一份保險
   ========================================================= */
(function () {
  'use strict';
  const C = CORE, fmt = C.fmt, U = M.UTIL;
  const $ = (root, s) => root.querySelector(s);

  /* ---------------------------------------------------------
     圖 12-1  你有多怕輸？效用曲線、弦、確定等值、風險貼水
     --------------------------------------------------------- */
  function figLottery() {
    const root = document.getElementById('fig-12-1');
    if (!root) return;
    const INIT = { u: 'sqrt', w1: 16, w2: 100, p: 0.5 };      // p = 拿到好結果 W₂ 的機率
    const S = Object.assign({}, INIT);
    const seen = new Set();
    const T = C.task(root);
    const NAME = { sqrt: 'U = √W', lin: 'U = W', sq: 'U = W²' };
    const ATT = { averse: ['風險趨避', 'good'], neutral: ['風險中立', 'info'], loving: ['風險愛好', 'warn'] };
    C.legend($(root, '.fig__legend'), [
      { label: '效用曲線', cls: 'curve--utility' },
      { label: '兩個結果的連線（弦）', cls: 'curve--thin curve--dashed' },
      { label: '可拖曳：壞結果 W₁、好結果 W₂', kind: 'handle' }
    ]);
    const lot = () => M.lottery(S.u, S.w2, S.w1, S.p);   // lottery(u, 結果1, 結果2, 結果1 的機率)

    const P = C.plot($(root, '.fig__plot'), { label: '效用曲線與彩券的確定等值' }, api => {
      const f = U[S.u];
      const top = f.U(100);
      api.frame({ x: [0, 100], y: [0, top * 1.12], xLabel: '財富 W（元）', yLabel: '效用 U(W)',
        yFormat: v => fmt.n(v, 0), xTickValues: [0, 25, 50, 75, 100] });
      const L = lot();
      api.fn(f.U, { cls: 'curve--utility', x0: 0, x1: 100, n: 240 });
      api.tag(2, top * 1.07, NAME[S.u], 'curve--utility');
      api.seg(S.w1, f.U(S.w1), S.w2, f.U(S.w2), { cls: 'curve--thin curve--dashed' });
      api.guide(L.EV, L.EU, { toY: false, xTag: 'EV ' + fmt.t(L.EV, 1) });
      api.guide(L.CE, L.EU, { xTag: 'CE ' + fmt.t(L.CE, 1), yTag: 'EU' });
      // 先放兩個黃點的名稱（它們只能待在黃點旁邊），風險貼水的標籤再去避開它們
      const mk = (key, name) => {
        const yv = f.U(S[key]);
        // W₁ 在左邊：標在黃點右下（避開縱軸刻度）；W₂ 在右邊：標在左上
        // 擠到放不下（例如 W₁ 拖到原點、旁邊又有彩券的點）時只寫「W₁」「W₂」
        if (key === 'w1') api.lbl(S[key], yv, name, { dx: 14, dy: 18, anchor: 'start', cls: 'lbl--annot', short: 'W₁',
          alt: [{ dy: -18 }, { dy: -34 }, { dx: -14, dy: -18, anchor: 'end' }, { dx: -14, anchor: 'end' }] });
        else api.lbl(S[key], yv, name, { dx: -14, dy: -16, anchor: 'end', cls: 'lbl--annot', short: 'W₂' });
        api.handle(key, S[key], yv, {
          label: `${name}（左右拖曳）`, valueText: `${name} = ${fmt.t(S[key], 0)} 元`, now: S[key], min: 0, max: 100, dir: 'x',
          keyMap: (k, mul) => { S[key] += (k === 'ArrowLeft' || k === 'ArrowDown' ? -1 : 1) * mul; order(key); sync(); },
          onDrag: xv => { S[key] = Math.round(xv); order(key); sync(); }
        });
      };
      mk('w1', '壞結果 W₁');
      mk('w2', '好結果 W₂');
      if (Math.abs(L.premium) > 0.4) {
        // 標籤放在不會壓到「U(EV)」空心點的那一側：趨避時空心點在弦上方，所以標在括號下方；
        // 極端情況（例如好結果機率 0.95）撞到黃點時，依序改放另一側、再遠一點、括號右端、括號左端
        const below = L.UEV > L.EU, s0 = below ? 'below' : 'above', s1 = below ? 'above' : 'below';
        api.bracket(Math.min(L.CE, L.EV), L.EU, Math.max(L.CE, L.EV), L.EU, {
          label: '風險貼水 ' + fmt.t(L.premium, 1), side: s0, shift: [0, below ? 11 : -11], lcls: 'lbl--area lbl--gain',
          alt: [{ side: s1 }, { side: s0, ldy: below ? 16 : -16 }, { side: 'right', at: 1, ldy: below ? -10 : 10 },
            { side: 'right', at: 1 }, { side: 'left', at: 0 }, { side: 'left', at: 0, ldy: below ? -12 : 12 }] });
      }
      api.pt(L.EV, L.UEV, { cls: 'pt--ghost', tip: { title: '確定拿到 EV 的效用', rows: [{ label: 'U(EV)', value: fmt.n(L.UEV, 2) }] } });
      api.pt(L.EV, L.EU, { tip: { title: '彩券（弦上的點）', rows: [{ label: '期望值 EV', value: fmt.f(L.EV, 1) }, { label: '期望效用 EU', value: fmt.n(L.EU, 2) }] } });
      api.pt(L.CE, L.EU, { tip: { title: '確定等值 CE', rows: [{ label: 'CE', value: fmt.f(L.CE, 1) }, { label: 'U(CE) = EU', value: fmt.n(L.EU, 2) }] } });
      api.desc(`效用 ${NAME[S.u]}。機率 ${fmt.t(S.p, 2)} 得 ${S.w2} 元，否則 ${S.w1} 元。期望值 ${fmt.t(L.EV, 1)}，確定等值 ${fmt.t(L.CE, 1)}，風險貼水 ${fmt.t(L.premium, 1)}。`);
    });
    function order(key) {
      S[key] = M.clamp(S[key], 0, 100);
      if (key === 'w1') S.w1 = Math.min(S.w1, S.w2); else S.w2 = Math.max(S.w2, S.w1);
    }

    const ctl = $(root, '.fig__controls');
    const sU = C.seg(ctl, {
      title: '換一種人來看', value: S.u,
      options: [{ value: 'sqrt', label: '風險趨避 √W' }, { value: 'lin', label: '風險中立 W' }, { value: 'sq', label: '風險愛好 W²' }],
      onChange: v => { S.u = v; seen.add(v); sync(); }
    });
    const sp = C.slider(ctl, { html: '拿到好結果 W₂ 的機率 π', min: 0.05, max: 0.95, step: 0.05, value: S.p, fmt: v => fmt.f(v, 2), onInput: v => { S.p = v; sync(); } });
    const A = C.actions(ctl);
    C.btn(A, { label: '重設', onClick: () => { Object.assign(S, INIT); sU.set(S.u); sp.set(S.p); sync(); } });

    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'ev', label: '期望值 EV' }, { key: 'eu', label: '期望效用 EU' }, { key: 'ce', label: '確定等值 CE' },
      { key: 'rp', label: '風險貼水 EV − CE', hl: true }, { key: 'att', label: '這個人是' }
    ]);
    const note = $(root, '.fig__note');
    function sync() {
      const L = lot();
      R.set('ev', fmt.f(L.EV, 1), '元');
      R.set('eu', fmt.n(L.EU, S.u === 'sqrt' ? 2 : 0));
      R.set('ce', fmt.f(L.CE, 1), '元');
      R.set('rp', fmt.f(L.premium, 1), '元');
      const att = ATT[U[S.u].attitude];
      R.badge('att', att[0], att[1]);
      if (note) {
        note.textContent = S.w1 === S.w2 ? '兩個結果一樣，沒有風險可言：CE = EV，風險貼水是 0。'
          : S.u === 'sqrt' ? `效用往下彎：弦在曲線下方，所以 CE（${fmt.t(L.CE, 1)}）< EV（${fmt.t(L.EV, 1)}）。他願意少拿 ${fmt.t(L.premium, 1)} 元，換一個確定的結果。`
            : S.u === 'lin' ? '效用是直線：弦就貼在曲線上，CE = EV，風險貼水是 0。他只看期望值，不在乎風險。'
              : `效用往上彎：弦在曲線上方，CE > EV，風險貼水是負的（${fmt.t(L.premium, 1)}）：他寧可倒貼，也要留著這張彩券。`;
      }
      T.check(seen.has('lin') && seen.has('sq'));
      P.render();
    }
    sync();
  }

  /* ---------------------------------------------------------
     圖 12-2  買多少保險才剛好？（旗艦）
     固定 m = 40,000、L = 30,000、U = ln c；控制：沿預算線拖 K、γ、π
     --------------------------------------------------------- */
  function figInsurance() {
    const root = document.getElementById('fig-12-2');
    if (!root) return;
    const m = 40000, L = 30000;
    const INIT = { g: 0.15, pa: 0.10, K: 0 };
    const S = Object.assign({}, INIT);
    const XD = [5000, 50000], YD = [20000, 45000];
    let showOpt = false, byHand = false, stop = () => {};
    const T = C.task(root);
    C.legend($(root, '.fig__legend'), [
      { label: '預算線（淡的那段＝超額投保）', cls: 'curve--budget' },
      { label: '45° 確定線', cls: 'curve--certainty' },
      { label: '通過你目前選擇的無異曲線', cls: 'curve--indiff' },
      { label: '最適點（按鈕顯示）', kind: 'pt', cls: 'pt--eq' }
    ]);
    const kWin = () => Math.min((XD[1] - (m - L)) / (1 - S.g), (m - YD[0]) / S.g);
    const st = K => M.insState(m, L, S.g, K);
    const opt = () => M.insOptimum('ln', m, L, S.pa, S.g);
    const wan = v => fmt.t(v / 10000, 1) + '萬';

    const P = C.plot($(root, '.fig__plot'), { label: '保險：狀態依存的預算線與無異曲線', aspect: 0.58, aspectNarrow: 0.95, maxH: 560 }, api => {
      api.frame({ x: XD, y: YD, xLabel: '出事時的消費 Ca', yLabel: '沒出事時的消費 Cna',
        xTickValues: [10000, 20000, 30000, 40000, 50000], yTickValues: [20000, 30000, 40000], xFormat: wan, yFormat: wan });
      const kw = kWin();
      S.K = M.clamp(S.K, 0, kw);
      const e = st(0), full = st(Math.min(L, kw)), end = st(kw), cur = st(S.K);
      // 45° 線
      api.fn(c => c, { cls: 'curve--certainty', x0: YD[0], x1: YD[1] });
      api.tag(YD[1], YD[1], '45° 確定線', 'curve--certainty', { anchor: 'end', dx: -18, dy: 4 });
      // 預算線：K ∈ [0, L] 實線；超過 L 淡線
      api.seg(e.Ca, e.Cna, full.Ca, full.Cna, { cls: 'curve--budget' });
      if (kw > L) api.seg(full.Ca, full.Cna, end.Ca, end.Cna, { cls: 'curve--budget curve--faint' });
      // 無異曲線
      const eu = M.insEU('ln', m, L, S.pa, S.g, S.K);
      api.fn(c => M.indiffCna('ln', S.pa, eu, c), { cls: 'curve--indiff', x0: XD[0], x1: XD[1], n: 180 });
      const o = opt();
      const oIn = o.K <= kw + 1e-6;
      if (showOpt && oIn) {
        api.fn(c => M.indiffCna('ln', S.pa, o.EU, c), { cls: 'curve--indiff curve--faint', x0: XD[0], x1: XD[1], n: 180 });
        api.pt(o.Ca, o.Cna, { cls: 'pt--eq', tip: { title: '最適點', rows: [{ label: 'K*', value: fmt.n(o.K, 0) }, { label: 'Ca', value: fmt.n(o.Ca, 0) }, { label: 'Cna', value: fmt.n(o.Cna, 0) }] } });
        api.lbl(o.Ca, o.Cna, '最適點', { dx: 12, dy: 16, cls: 'lbl--area' });
      }
      if (showOpt && !oIn) api.lbl(XD[1], YD[0], '最適點在圖外（想超額投保很多）→', { dx: -6, dy: -14, anchor: 'end', cls: 'lbl--annot' });
      api.pt(e.Ca, e.Cna, { tip: { title: '不買保險', rows: [{ label: 'Ca = m − L', value: fmt.n(e.Ca, 0) }, { label: 'Cna = m', value: fmt.n(e.Cna, 0) }] } });
      // 黃點的呼吸圈半徑約 24px：標在左下方再離遠一點；手機上左邊放不下時，declutter 會換到右下或左上
      api.lbl(e.Ca, e.Cna, '不保險', { dx: -14, dy: 22, anchor: 'end', cls: 'lbl--annot',
        alt: [{ dx: 14, dy: 24, anchor: 'start' }, { dx: -14, dy: -20 }] });
      api.tag(e.Ca, e.Cna, '預算線', 'curve--budget', { dx: 14, dy: -18 });
      const tagF = v => (api.narrow ? wan(v) : fmt.n(v, 0));   // 手機上縱軸很窄：用「萬」才放得下
      api.guide(cur.Ca, cur.Cna, { xTag: tagF(cur.Ca), yTag: tagF(cur.Cna) });
      // 把手：在像素空間投影到預算線上
      const p0 = [api.X(e.Ca), api.Y(e.Cna)], p1 = [api.X(end.Ca), api.Y(end.Cna)];
      const d = [(p1[0] - p0[0]) / kw, (p1[1] - p0[1]) / kw];
      const ang = Math.atan2(d[1], d[0]) * 180 / Math.PI;
      api.handle('K', cur.Ca, cur.Cna, {
        label: '保額 K（沿預算線拖曳）', valueText: `保額 ${fmt.n(S.K, 0)} 元`, now: Math.round(S.K), min: 0, max: Math.round(kw), dir: ang,
        keyMap: (k, mul) => { byHand = true; S.K = M.clamp(S.K + (k === 'ArrowRight' || k === 'ArrowDown' ? 100 : -100) * mul, 0, kw); sync(); },
        onDrag: (xv, yv) => {
          byHand = true;
          const px = api.X(xv) - p0[0], py = api.Y(yv) - p0[1];
          S.K = M.clamp(Math.round((px * d[0] + py * d[1]) / (d[0] * d[0] + d[1] * d[1]) / 10) * 10, 0, kw);
          sync();
        }
      });
      api.desc(`保費率 ${fmt.f(S.g, 2)}、出事機率 ${fmt.f(S.pa, 2)}。目前保額 ${fmt.n(S.K, 0)} 元：出事時消費 ${fmt.n(cur.Ca, 0)}、沒出事 ${fmt.n(cur.Cna, 0)}。`);
    });

    const ctl = $(root, '.fig__controls');
    const sg = C.slider(ctl, { html: '保費率 γ（每 1 元保額的保費）', min: 0.01, max: 0.5, step: 0.01, value: S.g, fmt: v => fmt.f(v, 2), onInput: v => { stop(); S.g = v; sync(); } });
    const sp = C.slider(ctl, { html: '出事機率 π', min: 0.01, max: 0.5, step: 0.01, value: S.pa, fmt: v => fmt.f(v, 2), onInput: v => { S.pa = v; sync(); } });
    const A = C.actions(ctl);
    const bOpt = C.btn(A, { label: '顯示最適點', cls: 'btn--primary', onClick: () => { showOpt = !showOpt; bOpt.textContent = showOpt ? '隱藏最適點' : '顯示最適點'; sync(); } });
    C.btn(A, { label: '設成公平保費', cls: 'btn--default', onClick: () => { stop(); const to = S.pa; stop = C.tween(S.g, to, 450, v => { S.g = v; sync(); }, () => { S.g = to; sync(); }); } });
    C.btn(A, { label: '重設', onClick: () => { stop(); Object.assign(S, INIT); showOpt = false; byHand = false; bOpt.textContent = '顯示最適點'; sync(); } });

    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'K', label: '保額 K' }, { key: 'eu', label: '期望效用 EU', hl: true },
      { key: 'ca', label: '出事時 Ca' }, { key: 'cna', label: '沒出事 Cna' },
      { key: 'profit', label: '保險公司期望利潤 (γ − π)K' }, { key: 'state', label: '狀態' }
    ]);
    const dyn = $(root, '.fig__note [data-dyn]');
    function doneMsg(o) {
      if (o.K < 1) return '找到了：保費實在太貴，最好是<b>一點都不買</b>（角解）。按「顯示最適點」對答案。';
      if (Math.abs(S.g - S.pa) < 0.005) return '找到了！保費公平（γ = π），最高點<b>剛好在 45° 線上</b>：買足額，出不出事都一樣有錢。';
      return S.g > S.pa
        ? '找到了！保費比公平價貴（γ &gt; π），最高點落在 45° 線<b>左上方</b>：買不足額，自己留一點風險。按「顯示最適點」對答案。'
        : '找到了！保費比公平價便宜（γ &lt; π），最高點在 45° 線<b>右下方</b>：連超過損失的部分都想買。';
    }
    function sync() {
      sg.set(S.g); sp.set(S.pa);
      const kw = kWin();
      S.K = M.clamp(S.K, 0, kw);
      const cur = st(S.K), o = opt();
      R.set('K', fmt.n(S.K, 0), '元');
      R.set('eu', fmt.f(M.insEU('ln', m, L, S.pa, S.g, S.K), 4));
      R.set('ca', fmt.n(cur.Ca, 0), '元');
      R.set('cna', fmt.n(cur.Cna, 0), '元');
      R.set('profit', fmt.n((S.g - S.pa) * S.K, 0), '元');
      const fair = Math.abs(S.g - S.pa) < 0.005;
      const cov = Math.abs(S.K - L) <= 0.01 * L ? ['足額', 'good'] : S.K < L ? ['不足額', 'warn'] : ['超額', 'bad'];
      R.badge('state', [[fair ? '公平保費' : S.g > S.pa ? '保費偏貴' : '保費偏便宜', fair ? 'good' : 'info'], cov]);
      if (dyn) {
        dyn.textContent = fair ? ' 現在 γ = π：最適點在 45° 線上，K* = L。'
          : o.K < 1 ? ` 現在 γ 比 π 高太多：最適是完全不買。`
            : S.g > S.pa ? ` 現在 γ > π：最適保額 K* 約 ${fmt.n(o.K, 0)}，少於 L。` : ` 現在 γ < π：最適保額超過 L（超額投保）。`;
      }
      if (byHand && o.K <= kw && Math.abs(S.K - o.K) <= 0.03 * L) T.check(true, doneMsg(o));
      P.render();
    }
    sync();
  }

  /* ---------------------------------------------------------
     圖 12-3  兩支股票，一顆安心（迷你）
     --------------------------------------------------------- */
  function figDiversify() {
    const root = document.getElementById('fig-12-3');
    if (!root) return;
    const S = { x: 10 };
    const T = C.task(root);
    const ret = x => ({ sun: 15 * x + 5 * (10 - x), rain: 5 * x + 15 * (10 - x) });
    const P = C.plot($(root, '.fig__plot'), { label: '兩種天氣下的投資組合報酬', aspect: 0.6, aspectNarrow: 0.78, minH: 200, maxH: 330, margin: { t: 30, r: 20, b: 40, l: 52 } }, api => {
      const r = ret(S.x);
      api.frame({ x: [0, 2], y: [0, 170], yLabel: '報酬（元）', hideXTicks: true, yTickValues: [0, 50, 100, 150] });
      api.hline(100, { cls: 'curve curve--market curve--thin curve--dashed', layer: 'curves' });
      // 「期望值 100」寫在圖框上方右側那一列（和縱軸標題同一列），前面配一小段同樣的虛線；
      // 寫在虛線旁邊的話，兩根長條接近 100 時一定會撞到長條或長條上的金額
      api.tag(2, 170, '期望值 100', 'curve--market curve--thin curve--dashed', { anchor: 'end', dy: -api.m.t + 12, avoid: false });
      [['sun', 0.5, '晴天時'], ['rain', 1.5, '雨天時']].forEach(([k, cx, name]) => {
        api.rect(cx - 0.27, 0, cx + 0.27, r[k], { cls: 'bar', tip: { title: name + '的報酬', rows: [{ label: '金額', value: r[k] + ' 元' }] } });
        api.lbl(cx, r[k], r[k] + ' 元', { dy: -12, anchor: 'middle', cls: 'bar-val' });
        api.lbl(cx, 0, name, { dy: 16, anchor: 'middle', cls: 'lbl--axis', avoid: false });
      });
      api.desc(`冰品股 ${S.x} 股、雨具股 ${10 - S.x} 股：晴天拿 ${r.sun} 元，雨天拿 ${r.rain} 元。`);
    });
    const ctl = $(root, '.fig__controls');
    C.slider(ctl, { label: '冰品股買幾股（其餘買雨具股）', min: 0, max: 10, step: 1, value: S.x, full: true, fmt: v => `${v}／${10 - v}`, onInput: v => { S.x = v; sync(); } });
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'sun', label: '晴天報酬' }, { key: 'rain', label: '雨天報酬' }, { key: 'gap', label: '兩者差距', hl: true }
    ]);
    const note = $(root, '.fig__note');
    function sync() {
      const r = ret(S.x);
      R.set('sun', String(r.sun), '元'); R.set('rain', String(r.rain), '元'); R.set('gap', String(Math.abs(r.sun - r.rain)), '元');
      if (note) note.textContent = S.x === 5
        ? '各買 5 股：晴天 100、雨天也 100。不管天氣怎樣都拿 100，兩支股票的漲跌互相抵銷，風險消失了。'
        : `差距 ${Math.abs(r.sun - r.rain)} 元：${S.x > 5 ? '冰品股買太多，只有晴天賺得多' : '雨具股買太多，只有雨天賺得多'}。不管怎麼配，期望值都是 100（晴雨各半）。`;
      T.check(S.x === 5);
      P.render();
    }
    sync();
  }

  /* ---------------------------------------------------------
     圖 12-4  一百個人湊一份保險（風險分攤模擬）
     每人每年有 1% 機率損失 10,000 元，N 個人平均分攤
     --------------------------------------------------------- */
  function figPooling() {
    const root = document.getElementById('fig-12-4');
    if (!root) return;
    const PI = 0.01, LOSS = 10000, YEARS = 200, BIN = 25, XMAX = 500, NB = XMAX / BIN, OVX = 535;
    const S = { N: 1, data: [], ghost: null, ghostN: null, playing: false };
    const ran = {};
    const T = C.task(root);
    const counts = arr => { const c = new Array(NB + 1).fill(0); arr.forEach(v => { c[v >= XMAX ? NB : Math.floor(v / BIN)]++; }); return c; };
    C.legend($(root, '.fig__legend'), [
      { label: '每人每年分攤金額（模擬）', kind: 'area', cls: 'bar' },
      { label: '換人數之前的那一輪', kind: 'area', cls: 'bar--ghost' },
      { label: '期望損失 πL = 100 元', cls: 'curve--market curve--thin curve--dashed' }
    ]);
    const P = C.plot($(root, '.fig__plot'), { label: '互助保險模擬：每人每年分攤金額的分布', aspect: 0.62, aspectNarrow: 0.85 }, api => {
      const c = counts(S.data), gc = S.ghost ? counts(S.ghost) : null;
      const ymax = Math.max(10, ...c, ...(gc || [0]));
      const top = Math.ceil(ymax * 1.15 / 10) * 10;
      api.frame({ x: [0, 560], y: [0, top], xLabel: '每人當年分攤（元）', yLabel: '年數',
        xTickValues: [0, 100, 200, 300, 400, OVX], xFormat: v => (v === OVX ? '≥500' : fmt.n(v, 0)), yTicks: 4 });
      const gap = (api.x.domain()[1] - api.x.domain()[0]) / api.w * 2;
      const span = i => (i === NB ? [OVX - 20, OVX + 20] : [i * BIN, (i + 1) * BIN]);
      c.forEach((n, i) => {
        if (!n) return;
        const [x0, x1] = span(i);
        api.rect(x0 + gap / 2, 0, x1 - gap / 2, n, { cls: 'bar', tip: {
          title: i === NB ? '500 元以上（包括自己扛的 10,000）' : `${i * BIN}–${(i + 1) * BIN} 元`,
          rows: [{ label: '年數', value: String(n) }, { label: '占比', value: fmt.pct(n / S.data.length, 1) }] } });
      });
      if (gc) gc.forEach((n, i) => { if (!n) return; const [x0, x1] = span(i); api.rect(x0 + gap / 2, 0, x1 - gap / 2, n, { cls: 'bar--ghost' }); });
      api.vline(100, { cls: 'curve curve--market curve--thin curve--dashed', layer: 'curves' });
      api.lbl(100, top, 'πL = 100', { dx: 6, dy: 10, cls: 'lbl--annot' });
      if (gc) api.lbl(560, top, `虛線框：N = ${fmt.n(S.ghostN, 0)} 那一輪`, { dy: 30, anchor: 'end', cls: 'lbl--annot' });
      if (!S.data.length) api.lbl(280, top * 0.55, '按「連續模擬 200 年」開始', { anchor: 'middle', cls: 'lbl--area' });
      api.desc(`參加人數 ${S.N}，已模擬 ${S.data.length} 年。` + (S.data.length ? `平均每人每年分攤 ${fmt.n(mean(), 0)} 元，最慘的一年 ${fmt.n(Math.max(...S.data), 0)} 元。` : ''));
    });
    const mean = () => S.data.reduce((a, b) => a + b, 0) / S.data.length;

    const ctl = $(root, '.fig__controls');
    C.seg(ctl, { title: '一起分攤的人數 N', value: 1, options: [1, 10, 100, 1000].map(v => ({ value: v, label: fmt.n(v, 0) + ' 人' })),
      onChange: v => { stopPlay(true); if (S.data.length) { S.ghost = S.data; S.ghostN = S.N; } S.N = +v; S.data = []; sync(); } });
    const A = C.actions(ctl);
    C.btn(A, { label: '模擬一年', cls: 'btn--default', onClick: () => { stopPlay(true); addYears(1); } });
    const bRun = C.btn(A, { label: '連續模擬 200 年', cls: 'btn--primary', onClick: () => { if (S.playing) stopPlay(); else play(); } });
    C.btn(A, { label: '清空', onClick: () => { stopPlay(true); S.data = []; S.ghost = null; sync(); } });

    let raf = 0;
    function play() {
      if (C.reduced()) { addYears(YEARS); return; }
      S.playing = true; bRun.textContent = '停止';
      let t0 = 0, done = 0;
      const tick = ts => {
        if (!S.playing) return;
        if (!t0) t0 = ts;
        const want = Math.min(YEARS, Math.round((ts - t0) / 2000 * YEARS));
        if (want > done) { addYears(want - done); done = want; }
        if (done < YEARS) raf = requestAnimationFrame(tick); else stopPlay();
      };
      raf = requestAnimationFrame(tick);
    }
    function stopPlay(silent) {
      cancelAnimationFrame(raf);
      if (!S.playing) return;
      S.playing = false; bRun.textContent = '連續模擬 200 年';
      if (!silent) sync();
    }
    function addYears(n) {
      for (let i = 0; i < n; i++) S.data.push(M.binomial(S.N, PI) * LOSS / S.N);
      ran[S.N] = (ran[S.N] || 0) + n;
      sync();
    }
    const R = C.readouts($(root, '.fig__readouts'), [
      { key: 'yrs', label: '已模擬年數' }, { key: 'mean', label: '平均每人分攤' },
      { key: 'worst', label: '最慘的一年' }, { key: 'mid', label: '落在 50–150 元的年份', hl: true }
    ]);
    const note = $(root, '.fig__note');
    function sync() {
      const n = S.data.length;
      R.set('yrs', String(n), '年');
      R.set('mean', n ? fmt.n(mean(), 0) : '—', n ? '元' : '');
      R.set('worst', n ? fmt.n(Math.max(...S.data), 0) : '—', n ? '元' : '');
      R.set('mid', n ? fmt.pct(S.data.filter(v => v >= 50 && v <= 150).length / n, 0) : '—');
      const sd = LOSS * Math.sqrt(PI * (1 - PI) / S.N);
      if (note) note.textContent = S.N === 1
        ? '自己扛：絕大多數年份一毛都不用付，但碰上一次就是 10,000 元。平均是 100，可是幾乎沒有一年剛好是 100。'
        : `${fmt.n(S.N, 0)} 人一起分攤：每人每年分攤額的標準差約 ${fmt.n(sd, 0)} 元（自己扛時約 995 元）。期望值還是 100，波動卻小了 ${fmt.n(Math.sqrt(S.N), 0)} 倍。`;
      T.check((ran[1] || 0) >= YEARS && (ran[1000] || 0) >= YEARS);
      P.render();
    }
    sync();
  }

  /* ---------------------------------------------------------
     預測題與小測驗
     --------------------------------------------------------- */
  function quizzes() {
    C.predict('#predict-12', {
      q: '保費剛好等於出事機率（公平保費），一個怕風險的人會買多少保險？',
      opts: ['一點都不買', '買一部分', '剛好買滿損失', '買得比損失還多'], a: 2,
      why: '公平保費下，多買 1 元保額要付的錢，剛好等於它的期望理賠。怕風險的人既然不用為了穩定多付錢，就會把出事、沒出事兩種狀態的消費拉到一樣高，也就是<strong>足額投保</strong>。',
      see: 'fig-12-2'
    });
    C.quiz('#quiz-12', [
      { q: '小安的效用是 $U(W)=\\sqrt{W}$。一張彩券一半機率得 64 元、一半機率得 0 元。他的確定等值是多少？',
        opts: ['32 元', '16 元', '8 元', '4 元'], a: 1,
        why: '期望效用 $EU = 0.5\\sqrt{64} + 0.5\\sqrt{0} = 4$。確定等值要滿足 $\\sqrt{CE} = 4$，所以 $CE = 16$，遠低於期望值 32：他很怕風險。' },
      { q: '保費率 $\\gamma$ 剛好等於出事機率 $\\pi$，風險趨避的人會怎麼買？',
        opts: ['完全不買', '買少於損失的保額', '剛好買滿損失 $L$', '買超過損失'], a: 2,
        why: '最適條件化簡成 $MU(C_a) = MU(C_{na})$。邊際效用遞減，所以 $C_a = C_{na}$，也就是足額投保 $K^* = L$。' },
      { q: '以 $C_a$ 為橫軸、$C_{na}$ 為縱軸，保險的預算線斜率是？',
        opts: ['$-\\gamma$', '$-\\dfrac{\\gamma}{1-\\gamma}$', '$-\\dfrac{1-\\gamma}{\\gamma}$', '$-\\dfrac{\\pi}{1-\\pi}$'], a: 1,
        why: '多買 1 元保額：出事時多拿 $1-\\gamma$（理賠扣掉保費），沒出事時少 $\\gamma$（白付的保費）。斜率 $= -\\gamma/(1-\\gamma)$。' },
      { q: '保險公司把保費率訂得比出事機率高（$\\gamma > \\pi$），風險趨避的人會：',
        opts: ['仍然買足額', '買一些，但少於足額', '一定完全不買', '買超過足額'], a: 1,
        why: '這時 $\\dfrac{\\gamma}{1-\\gamma} > \\dfrac{\\pi}{1-\\pi}$，最適點要求 $MU(C_a) > MU(C_{na})$，也就是 $C_a < C_{na}$：只買部分保險。貴太多的話可能一點都不買（角解），但「不會買足額」一定成立。' },
      { q: '「分散投資」和「風險分攤」最根本的差別是？',
        opts: ['分散靠報酬方向相反的資產互相抵銷；分攤靠很多人各自獨立的風險平均掉', '兩者是同一件事的不同說法', '分散能提高期望報酬，分攤不能', '分攤只在保費公平時才有效'], a: 0,
        why: '分散投資需要「此消彼長」的資產（負相關）；風險分攤不需要負相關，只要每個人的風險彼此獨立、人數夠多，平均下來就很穩定（大數法則）。兩者都不改變期望值。' }
    ]);
  }

  C.ready(() => {
    figLottery();
    figInsurance();
    figDiversify();
    figPooling();
    quizzes();
  });
})();
