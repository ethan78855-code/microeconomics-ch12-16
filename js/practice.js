/* =========================================================
   practice.js — 練習場
   六種題型，數字由種子現抽（同一個題號一定抽到同一題）。
   先選好「漂亮的答案」再反推題目參數，答案都是整數或一位小數。
   答錯時比對常見錯誤給診斷；打開逐步解答＝放棄這題（不算連續答對）。
   ========================================================= */
(function () {
  'use strict';
  const C = CORE, fmt = C.fmt;
  const card = document.getElementById('practice');
  if (!card) return;

  /* ---------- 亂數與小工具 ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const isTenth = v => Math.abs(v * 10 - Math.round(v * 10)) < 1e-7;
  const kt = v => String(+(+v).toFixed(4));                       // 給 KaTeX 用的數字（ASCII 負號）
  const kn = v => kt(v).replace(/\B(?=(\d{3})+(?!\d))/g, '{,}');  // 千分位
  const tx = s => `$${s}$`;
  const show = v => (Number.isInteger(+(+v).toFixed(6)) ? fmt.n(v, 0) : fmt.t(v, 2));
  function frac(v) {                                              // 1.3333 → \tfrac{4}{3}
    for (const d of [2, 3, 4, 9]) { const n = v * d; if (Math.abs(n - Math.round(n)) < 1e-9 && !Number.isInteger(v)) return `\\tfrac{${Math.round(n)}}{${d}}`; }
    return kt(v);
  }
  function parse(s) {
    if (s == null) return NaN;
    s = String(s).trim().replace(/[−–—－]/g, '-').replace(/[,，\s]/g, '').replace(/[元萬%]$/g, '');
    s = s.replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)).replace(/[．。]/g, '.').replace(/／/g, '/');
    if (!s) return NaN;
    const m = s.match(/^(-?\d*\.?\d+)\/(-?\d*\.?\d+)$/);
    if (m) return +m[1] / +m[2];
    return /^-?\d*\.?\d+$/.test(s) ? +s : NaN;
  }
  function search(r, tries, fn, fallback) { for (let i = 0; i < tries; i++) { const v = fn(); if (v) return v; } return fallback; }

  /* =========================================================
     題型 1：彩券（EV、CE、風險貼水），U = √W
     ========================================================= */
  function genLottery(r) {
    const base = search(r, 600, () => {
      const pi = pick(r, [0.2, 0.25, 0.5, 0.75, 0.8]), a = int(r, 2, 12), b = int(r, a + 4, 30);
      const EU = pi * a + (1 - pi) * b, EV = pi * a * a + (1 - pi) * b * b;
      return Math.abs(EU - Math.round(EU)) < 1e-9 && isTenth(EV) ? { pi, a, b, EU: Math.round(EU), EV } : null;
    }, { pi: 0.5, a: 4, b: 10, EU: 7, EV: 58 });
    const { pi, a, b, EU, EV } = base, q1 = +(1 - pi).toFixed(2), W1 = a * a, W2 = b * b, CE = EU * EU, RP = EV - CE;
    const ask = pick(r, ['CE', 'CE', 'RP', 'RP', 'EV']);
    const NAME = { CE: '確定等值 CE', RP: '風險貼水（EV − CE）', EV: '期望值 EV' };
    const ans = { CE, RP, EV }[ask];
    const s = {
      ev: `期望值：兩個結果按機率加權。${tx(`EV = ${kt(pi)}(${kn(W1)}) + ${kt(q1)}(${kn(W2)}) = ${kn(EV)}`)}`,
      eu: `期望效用：先把每個結果換成效用再平均。${tx(`EU = ${kt(pi)}\\sqrt{${W1}} + ${kt(q1)}\\sqrt{${W2}} = ${kt(pi)}(${a}) + ${kt(q1)}(${b}) = ${EU}`)}`,
      ce: `確定等值：哪一筆確定的錢，效用剛好等於 EU？${tx(`\\sqrt{CE} = ${EU} \\Rightarrow CE = ${EU}^2 = ${kn(CE)}`)}`,
      rp: `風險貼水：${tx(`EV - CE = ${kn(EV)} - ${kn(CE)} = ${kn(RP)}`)}。為了把風險換成確定的錢，他願意少拿這麼多。`
    };
    return {
      q: `一張彩券有兩種結果，機率如下。小安的效用函數是 <span class="mono">U(W) = √W</span>，用期望效用來評價它。請求出這張彩券的<strong>${NAME[ask]}</strong>。`,
      given: ['U(W) = √W', `W₁ = ${fmt.n(W1, 0)}（機率 ${pi}）`, `W₂ = ${fmt.n(W2, 0)}（機率 ${q1}）`],
      label: NAME[ask], unit: '元', ans,
      diag: ask === 'CE' ? [[EV, '這是期望值 EV。確定等值要先算期望效用 EU，再找「效用剛好等於 EU 的那筆確定的錢」。'],
        [EU, '這是期望效用 EU，單位是「效用」不是「元」。還要把它換回錢：√CE = EU，所以 CE = EU²。'],
        [RP, '這是風險貼水 EV − CE，題目問的是 CE 本身。']]
        : ask === 'EV' ? [[CE, '這是確定等值。期望值不必經過效用函數，直接把兩個結果按機率加權平均。'],
          [q1 * W1 + pi * W2, '機率好像配反了：W₁ 的機率是 ' + pi + '，W₂ 的機率是 ' + q1 + '。'],
          [EU, '這是期望效用（單位是效用）。期望值要直接平均「錢」。']]
          : [[CE, '這是確定等值 CE。風險貼水 = 期望值 − 確定等值。'], [-RP, '正負號反了：怕風險的人 CE 比 EV 小，所以風險貼水是正的。'], [EV, '這是期望值，還要減掉確定等值。']],
      hint: ask === 'EV' ? '期望值只看「錢」：每個結果乘上它的機率，再加起來。' : ask === 'CE' ? '先算期望效用 EU，再解 √CE = EU。' : '分別算出 EV 和 CE，再相減。',
      steps: ask === 'EV' ? [s.ev, `順便比較：${tx(`EU = ${EU}`)}，所以 ${tx(`CE = ${kn(CE)}`)}，比期望值少 ${fmt.n(RP, 1)} 元。`]
        : ask === 'CE' ? [s.eu, s.ce, `對照期望值 ${tx(`EV = ${kn(EV)}`)}：CE 比較小，因為 √W 往下彎（怕風險）。`]
          : [s.ev, s.eu, s.ce, s.rp],
      after: `EV = ${fmt.n(EV, 1)}、CE = ${fmt.n(CE, 0)}，差 ${fmt.n(RP, 1)} 元就是風險貼水。`,
      badge: ['√W 往下彎：風險趨避', 'info']
    };
  }

  /* =========================================================
     題型 2：保險 K*（ln 效用；公平時足額，不公平時解相切條件）
     ========================================================= */
  function genInsure(r) {
    const fair = r() < 0.34;
    const [pi, g] = pick(r, fair ? [[0.05, 0.05], [0.1, 0.1], [0.2, 0.2], [0.25, 0.25]] : [[0.1, 0.2], [0.25, 0.4], [0.1, 0.25], [0.2, 0.25], [0.2, 0.5]]);
    const ratio = (p, gg) => (1 - p) * gg / (p * (1 - gg));
    const Kof = (m, L, rr, gg) => (m - rr * (m - L)) / (gg + rr * (1 - gg));
    const rr = ratio(pi, g);
    const v = search(r, 900, () => {
      const m = 10 * int(r, 8, 40), L = 5 * int(r, Math.ceil(m * 0.3 / 5), Math.floor(m * 0.95 / 5));
      if (fair) return { m, L, K: L };
      const K = Kof(m, L, rr, g);
      return K > 1 && K < L - 1 && isTenth(K) ? { m, L, K } : null;
    }, fair ? { m: 100, L: 60, K: 60 } : { m: 100, L: 80, K: Kof(100, 80, rr, g) });
    const { m, L } = v, K = +v.K.toFixed(1);
    const Kswap = Kof(m, L, ratio(g, pi), pi);
    const steps = fair ? [
      `保費率 γ = π = ${pi}：多買 1 元保額要多付的保費，剛好等於它的期望理賠。這叫<strong>公平保費</strong>。`,
      `最適條件 ${tx('\\dfrac{\\pi(1-\\gamma)}{C_a} = \\dfrac{(1-\\pi)\\gamma}{C_{na}}')} 在 γ = π 時化成 ${tx('C_a = C_{na}')}：出事和沒出事一樣有錢。`,
      `${tx('m - L + (1-\\gamma)K = m - \\gamma K \\Rightarrow K = L')}，所以買足額 ${L} 萬元。`
    ] : [
      `買 K 萬元保額後：${tx('C_a = m - L + (1-\\gamma)K')}，${tx('C_{na} = m - \\gamma K')}。`,
      `ln 效用的邊際效用是 1/C，最適條件 ${tx('\\dfrac{\\pi(1-\\gamma)}{C_a} = \\dfrac{(1-\\pi)\\gamma}{C_{na}}')}，也就是 ${tx(`C_{na} = r\\,C_a,\\ r = \\dfrac{(1-\\pi)\\gamma}{\\pi(1-\\gamma)} = ${frac(rr)}`)}。`,
      `代進去解 K：${tx('K = \\dfrac{m - r(m - L)}{\\gamma + r(1-\\gamma)}')}。`,
      `${tx(`K^* = \\dfrac{${m} - ${frac(rr)}(${m - L})}{${kt(g)} + ${frac(rr)}(${kt(1 - g)})} = ${kt(K)}`)} 萬元，少於損失 ${L} 萬：保費偏貴，寧可自己扛一點。`
    ];
    return {
      q: `小芳有財產 <span class="mono">m</span> 萬元，有 <span class="mono">π</span> 的機率遭遇損失 <span class="mono">L</span> 萬元。保險公司每 1 元保額收 <span class="mono">γ</span> 元保費。她的效用是 <span class="mono">U(C) = ln C</span>，用期望效用做決定。請問她會買多少<strong>保額 K*</strong>？`,
      given: ['U(C) = ln C', `m = ${m} 萬`, `L = ${L} 萬`, `π = ${pi}`, `γ = ${g}`],
      label: '最適保額 K*', unit: '萬元', ans: K,
      diag: fair ? [[g * L, '這是保費 γL，題目問的是保額 K。'], [0, '公平保費下，怕風險的人一定會買，而且會買足額。'], [L * (1 - g), '保額 K 本身就是理賠的金額，不用再扣保費。']]
        : [[L, '保費不公平（γ > π）時，買足額不是最好的。要用相切條件解出 K。'], [Kswap, '看起來把 γ 和 π 弄反了：π 是出事的機率（放在效用前面），γ 是每 1 元保額的價格（決定預算線）。'],
          [0, '保費雖然偏貴，但這個損失夠大，還是值得買一些。'], [g * K, '這是要付的保費 γK，題目問的是保額 K。']],
      hint: fair ? '先比較 γ 和 π。兩者相等時，最適點落在哪條線上？' : '寫出 Ca、Cna，代進 π(1−γ)/Ca = (1−π)γ/Cna。',
      steps,
      after: fair ? '公平保費 → 足額投保，出不出事都一樣有錢。' : `保費偏貴，所以只保 ${fmt.t(K / L * 100, 0)}% 的損失。`,
      badge: fair ? ['公平保費 → 足額', 'good'] : [`保費偏貴 → 只保 ${fmt.t(K / L * 100, 0)}%`, 'info']
    };
  }

  /* =========================================================
     題型 3：狀態依存的預算線（Ca、Cna、斜率）
     ========================================================= */
  function genState(r) {
    const ask = pick(r, ['Ca', 'Cna', 'slope']);
    const v = search(r, 400, () => {
      const m = 10 * int(r, 5, 20), L = 5 * int(r, Math.ceil(m * 0.2 / 5), Math.floor(m * 0.8 / 5));
      const g = ask === 'slope' ? pick(r, [0.1, 0.2, 0.25, 0.5]) : pick(r, [0.05, 0.1, 0.2, 0.25]);
      const K = 5 * int(r, 1, L / 5), Ca = m - L + (1 - g) * K, Cna = m - g * K;
      return isTenth(Ca) && isTenth(Cna) ? { m, L, g, K, Ca, Cna } : null;
    }, { m: 100, L: 40, g: 0.2, K: 20, Ca: 76, Cna: 96 });
    const { m, L, g, K, Ca, Cna } = v, slope = -g / (1 - g);
    const lead = '小傑的財產有 <span class="mono">m</span> 萬元，若發生意外會損失 <span class="mono">L</span> 萬元。每 1 元保額的保費是 <span class="mono">γ</span>。';
    const Q = {
      Ca: lead + `他買了 <span class="mono">K</span> 萬元保額。請求出<strong>發生意外時</strong>他能用的錢 <span class="mono">C<sub>a</sub></span>。`,
      Cna: lead + `他買了 <span class="mono">K</span> 萬元保額。請求出<strong>沒發生意外時</strong>他能用的錢 <span class="mono">C<sub>na</sub></span>。`,
      slope: lead + '以出事時的消費 <span class="mono">C<sub>a</sub></span> 為橫軸、沒出事時的消費 <span class="mono">C<sub>na</sub></span> 為縱軸，畫出他買不同保額時所有可能的組合。這條預算線的<strong>斜率</strong>是多少？'
    };
    const given = [`m = ${m} 萬`, `L = ${L} 萬`, `γ = ${g}`].concat(ask === 'slope' ? [] : [`K = ${K} 萬`]);
    const common = {
      Ca: { label: '出事時 Ca', unit: '萬元', ans: Ca,
        diag: [[m - L + K, '忘了扣保費：理賠 K 會進來，但保費 γK 不管出不出事都要先付。'], [m - L, '這是沒買保險時出事的情況。買了 K 萬保額，出事時會拿到理賠。'], [Cna, '這是「沒出事」時的消費 Cna。']],
        hint: '出事時：財產剩 m − L，拿到理賠 K，但保費 γK 已經付掉了。',
        steps: [`出事時，財產剩 ${tx('m - L')}，拿到理賠 ${tx('K')}，扣掉保費 ${tx('\\gamma K')}。`, `${tx(`C_a = m - L + (1-\\gamma)K = ${m} - ${L} + ${kt(1 - g)}(${K}) = ${kt(Ca)}`)} 萬元。`] },
      Cna: { label: '沒出事時 Cna', unit: '萬元', ans: Cna,
        diag: [[m, '沒出事也要付保費：保費是買保險時就先付的。'], [Ca, '這是出事時的消費 Ca。'], [m - K, '沒出事時付掉的是保費 γK，不是整個保額 K。']],
        hint: '沒出事：沒有損失、也沒有理賠，只付了保費。',
        steps: [`沒出事時沒有損失、也沒有理賠，只有保費 ${tx('\\gamma K')} 付出去了。`, `${tx(`C_{na} = m - \\gamma K = ${m} - ${kt(g)}(${K}) = ${kt(Cna)}`)} 萬元。`] },
      slope: { label: '預算線斜率', unit: '', ans: slope,
        diag: [[-g, '多買 1 元保額，出事時「淨」多拿 1 − γ（理賠扣掉保費），不是 1。'], [-slope, '漏了負號：Ca 增加時 Cna 會減少，斜率是負的。'], [-(1 - g) / g, '分子分母顛倒了：斜率 = ΔCna ÷ ΔCa。']],
        hint: '多買 ΔK：出事時多了多少？沒出事時少了多少？兩者相除。',
        steps: [`多買 ${tx('\\Delta K')} 保額：出事時多 ${tx('(1-\\gamma)\\Delta K')}，沒出事時少 ${tx('\\gamma\\Delta K')}。`, `斜率 ${tx(`= \\dfrac{\\Delta C_{na}}{\\Delta C_a} = -\\dfrac{\\gamma}{1-\\gamma} = -\\dfrac{${kt(g)}}{${kt(1 - g)}} = ${frac(slope)}`)}。`, '它就是「出事時的 1 元」用「沒出事時的錢」來換的價格。'] }
    }[ask];
    return Object.assign({ q: Q[ask], given, after: ask === 'slope' ? '斜率 = −γ/(1−γ)，只和保費率有關，跟機率無關。' : `Ca = ${fmt.t(Ca, 1)}、Cna = ${fmt.t(Cna, 1)}。`,
      badge: ['斜率 −γ/(1−γ)', 'info'] }, common);
  }

  /* =========================================================
     題型 4：點彈性（或由彈性求 MR）
     ========================================================= */
  function genPoint(r) {
    if (r() < 0.7) {
      const v = search(r, 800, () => {
        const b = int(r, 1, 6), p = int(r, 2, 40), e = pick(r, [-0.2, -0.25, -0.4, -0.5, -0.6, -0.75, -0.8, -1, -1.25, -1.5, -2, -2.5, -3, -4]);
        const X = b * p / -e;
        return Number.isInteger(+X.toFixed(9)) && X >= 4 && X <= 400 ? { b, p, e, X: Math.round(X) } : null;
      }, { b: 2, p: 10, e: -0.5, X: 40 });
      const { b, p, e, X } = v, a = X + b * p;
      return {
        q: `某商品的需求是 <span class="mono">X(p) = ${a} − ${b}p</span>。當價格是 <span class="mono">p = ${p}</span> 時，需求的<strong>價格彈性 ε</strong> 是多少？`,
        given: [`X(p) = ${a} − ${b}p`, `p = ${p}`], label: '價格彈性 ε', unit: '', ans: e,
        diag: [[-e, '漏了負號：需求線往下斜，價格彈性是負的。'], [-X / (b * p), '分子分母顛倒了：ε = (dX/dp) × (p/X)，價格在分子。'],
          [-b, '這是斜率 dX/dp，還要乘上 p/X 才是彈性。'], [-p / (b * X), '你用的是 dp/dX（反需求的斜率）。需求寫成 X(p) 時，dX/dp = −' + b + '。']],
        hint: '先算出這個價格下的數量 X，再用 ε = (dX/dp)·(p/X)。',
        steps: [`先算數量：${tx(`X = ${a} - ${b}(${p}) = ${X}`)}。`, `需求的斜率：${tx(`\\dfrac{dX}{dp} = -${b}`)}。`,
          `${tx(`\\varepsilon = \\dfrac{dX}{dp}\\cdot\\dfrac{p}{X} = -${b}\\cdot\\dfrac{${p}}{${X}} = ${kt(e)}`)}。`,
          Math.abs(e) > 1 ? '|ε| > 1：富有彈性，這時降價會讓收益增加。' : Math.abs(e) < 1 ? '|ε| < 1：缺乏彈性，這時漲價會讓收益增加。' : '|ε| = 1：單一彈性，收益剛好最大。'],
        after: Math.abs(e) > 1 ? '|ε| > 1，富有彈性。' : Math.abs(e) < 1 ? '|ε| < 1，缺乏彈性。' : '剛好是單一彈性。',
        badge: [Math.abs(e) > 1 ? '富有彈性' : Math.abs(e) < 1 ? '缺乏彈性' : '單一彈性', 'info']
      };
    }
    const v = search(r, 400, () => {
      const e = pick(r, [-2, -4, -1.5, -3, -0.5, -1.25, -5]), p = int(r, 2, 60), mr = p * (1 + 1 / e);
      return isTenth(mr) ? { e, p, mr: +mr.toFixed(1) } : null;
    }, { e: -2, p: 20, mr: 10 });
    const { e, p, mr } = v;
    return {
      q: `一家廠商目前把價格訂在 <span class="mono">p = ${p}</span>，這時需求的價格彈性是 <span class="mono">ε = ${fmt.t(e, 2)}</span>。它的<strong>邊際收益 MR</strong> 是多少？`,
      given: [`p = ${p}`, `ε = ${fmt.t(e, 2)}`], label: '邊際收益 MR', unit: '元', ans: mr,
      diag: [[p * (1 + e), '公式是 MR = p(1 + 1/ε)，不是 1 + ε。'], [p * (1 - 1 / e), '1/ε 是負的，所以 MR 一定比價格小。'], [p, '這是價格。多賣一單位得把其他單位的價格一起降，所以 MR < p。']],
      hint: 'MR = p(1 + 1/ε)。',
      steps: [`邊際收益和彈性的關係：${tx('MR = p\\left(1 + \\dfrac{1}{\\varepsilon}\\right)')}。`, `${tx(`MR = ${p}\\left(1 + \\dfrac{1}{${kt(e)}}\\right) = ${kt(mr)}`)}。`,
        e < -1 ? '|ε| > 1，所以 MR > 0：多賣一單位，收益還會增加。' : 'MR < 0：|ε| < 1，多賣一單位收益反而減少。'],
      after: mr > 0 ? 'MR 是正的：這裡需求富有彈性。' : 'MR 是負的：這裡需求缺乏彈性。',
      badge: [mr > 0 ? 'MR > 0 ⇔ |ε| > 1' : 'MR < 0 ⇔ |ε| < 1', 'info']
    };
  }

  /* =========================================================
     題型 5：弧彈性（中點公式）
     ========================================================= */
  function genArc(r) {
    const v = search(r, 900, () => {
      const pm = pick(r, [10, 20, 25, 40, 50]), dp = pick(r, [2, 4, 5, 10]);
      const p1 = pm - dp / 2, p2 = pm + dp / 2;
      if (!Number.isInteger(p1) || p1 <= 0) return null;
      const e = pick(r, [-0.25, -0.5, -0.75, -1, -1.25, -1.5, -2, -2.5]);
      const xm = 10 * int(r, 3, 20), dx = e * (dp / pm) * xm;
      if (Math.abs(dx - Math.round(dx)) > 1e-9 || Math.round(dx) % 2 !== 0) return null;
      const x1 = xm - dx / 2, x2 = xm + dx / 2;
      return x2 > 0 ? { p1, p2, x1, x2, e, pm, xm, dx: Math.round(dx), dp } : null;
    }, { p1: 8, p2: 12, x1: 60, x2: 40, e: -1, pm: 10, xm: 50, dx: -20, dp: 4 });
    const { p1, p2, x1, x2, e, pm, xm, dx, dp } = v;
    const fromStart = ((x2 - x1) / x1) / ((p2 - p1) / p1);
    return {
      q: `價格從 <span class="mono">${p1}</span> 漲到 <span class="mono">${p2}</span> 時，需求量從 <span class="mono">${x1}</span> 降到 <span class="mono">${x2}</span>。用<strong>中點公式</strong>算這一段的弧彈性。`,
      given: [`p₁ = ${p1}，X₁ = ${x1}`, `p₂ = ${p2}，X₂ = ${x2}`], label: '弧彈性', unit: '', ans: e,
      diag: [[fromStart, '你用起點當分母了。弧彈性要用兩點的「平均」當基準，從哪一點出發才會得到同樣的答案。'], [-e, '漏了負號：價格上升、數量下降，彈性是負的。'], [1 / e, '分子分母顛倒了：分子是數量的百分比變動。']],
      hint: '分母用平均：數量的平均、價格的平均。',
      steps: [`兩點的平均：${tx(`\\bar p = \\dfrac{${p1}+${p2}}{2} = ${pm}`)}，${tx(`\\bar X = \\dfrac{${x1}+${x2}}{2} = ${xm}`)}。`,
        `百分比變動：${tx(`\\dfrac{\\Delta X}{\\bar X} = \\dfrac{${dx}}{${xm}}`)}，${tx(`\\dfrac{\\Delta p}{\\bar p} = \\dfrac{${dp}}{${pm}}`)}。`,
        `${tx(`\\varepsilon = \\dfrac{${dx}/${xm}}{${dp}/${pm}} = ${kt(e)}`)}。`],
      after: `如果用起點當基準，會算出 ${fmt.t(fromStart, 2)}，和反方向算的不一樣；中點公式沒有這個問題。`,
      badge: ['中點公式：方向無關', 'info']
    };
  }

  /* =========================================================
     題型 6：課稅後的均衡（Varian 形式 D(p) = a − bp、S(p) = c + dp）
     ========================================================= */
  function genTax(r) {
    const v = search(r, 800, () => {
      const b = int(r, 1, 4), d = int(r, 1, 4), ps = int(r, 10, 40), t = pick(r, [2, 3, 4, 5, 6, 8, 10]);
      const c = pick(r, [-40, -30, -20, -10, 0, 10, 20]), q = c + d * ps;
      return q >= 6 ? { b, d, ps, t, c, q, pb: ps + t, a: q + b * (ps + t) } : null;
    }, { b: 2, d: 3, ps: 28, t: 5, c: -30, q: 54, pb: 33, a: 120 });
    const { a, b, c, d, t, ps, pb, q } = v, p0 = (a - c) / (b + d), q0 = a - b * p0, share = d / (b + d);
    const ask = pick(r, ['pb', 'pb', 'ps', 'q', 'T']);
    const NAME = { pb: '買方支付的價格 p_b', ps: '賣方實收的價格 p_s', q: '課稅後的成交量', T: '政府的稅收' };
    const LBL = { pb: '買方價格 p<sub>b</sub>', ps: '賣方價格 p<sub>s</sub>', q: '成交量 q', T: '稅收' };
    const ans = { pb, ps, q, T: t * q }[ask];
    const sign = v2 => (v2 < 0 ? `- ${-v2}` : `+ ${v2}`);
    const diag = {
      pb: [[p0, '這是課稅「前」的均衡價格。課稅後買方付的會比它高。'], [ps, '這是賣方實收的價格，買方還要多付 t。'], [p0 + t, '買方不一定負擔全部的稅：要用 p_b − p_s = t 和 D(p_b) = S(p_s) 一起解。']],
      ps: [[p0, '這是課稅「前」的均衡價格。課稅後賣方實收的會比它低。'], [pb, '這是買方付的價格，賣方實收要扣掉 t。'], [p0 - t, '賣方不一定負擔全部的稅：要用 p_b − p_s = t 和 D(p_b) = S(p_s) 一起解。']],
      q: [[q0, '這是課稅前的成交量。課稅後買賣價差拉開，成交量會變少。'], [a - b * ps, '用賣方價格代進需求了：買方面對的是 p_b。']],
      T: [[t * q0, '稅收要用稅後的成交量，不是原本的均衡數量。'], [q, '這是成交量，稅收還要乘上每單位稅額 t。']]
    }[ask];
    const steps = [
      `課稅後要同時成立兩件事：${tx('p_b = p_s + t')}，而且 ${tx('D(p_b) = S(p_s)')}。`,
      `代入：${tx(`${a} - ${b}(p_s + ${t}) = ${c === 0 ? '' : c + ' + '}${d}p_s`.replace('+ -', '- '))}，解得 ${tx(`p_s = \\dfrac{${a} ${sign(-c)} - ${b * t}}{${b} + ${d}} = ${ps}`)}。`,
      `${tx(`p_b = ${ps} + ${t} = ${pb}`)}，成交量 ${tx(`q = S(p_s) = ${q}`)}。`
    ];
    if (ask === 'T') steps.push(`稅收 ${tx(`= t \\times q = ${t} \\times ${q} = ${kn(t * q)}`)}。`);
    return {
      q: `某市場的需求與供給如下。政府對每單位課徵從量稅 <span class="mono">t</span>。請求出<strong>${NAME[ask].replace('p_b', 'p<sub>b</sub>').replace('p_s', 'p<sub>s</sub>')}</strong>。`,
      given: [`D(p) = ${a} − ${b}p`, `S(p) = ${c === 0 ? '' : c < 0 ? `${d}p − ${-c}` : `${c} + ${d}p`}${c === 0 ? d + 'p' : ''}`, `t = ${t}`],
      label: LBL[ask], unit: ask === 'q' ? '' : '元', ans, diag,
      hint: '設 p_b = p_s + t，代進 D(p_b) = S(p_s) 解 p_s。',
      steps,
      after: `買方付 ${pb}、賣方收 ${ps}；稅前價格約 ${fmt.t(p0, 1)}，買方多付 ${fmt.t(pb - p0, 1)}、賣方少收 ${fmt.t(p0 - ps, 1)}。`,
      badge: [`買方負擔 ${fmt.t(share * 100, 0)}%`, 'info']
    };
  }

  /* ---------- 題型表 ---------- */
  const TYPES = {
    lottery: { name: '彩券', title: '彩券：EV、CE 與風險貼水', ch: '第 12 章', gen: genLottery },
    insure: { name: '保險', title: '最適保額 K*', ch: '第 12 章', gen: genInsure },
    state: { name: '狀態預算線', title: '狀態依存的預算線', ch: '第 12 章', gen: genState },
    point: { name: '點彈性', title: '點彈性與邊際收益', ch: '第 15 章', gen: genPoint },
    arc: { name: '弧彈性', title: '弧彈性（中點公式）', ch: '第 15 章', gen: genArc },
    tax: { name: '課稅均衡', title: '課稅後的均衡', ch: '第 16 章', gen: genTax }
  };
  const ORDER = ['lottery', 'insure', 'state', 'point', 'arc', 'tax'];

  /* ---------- 計分（存在這台裝置） ---------- */
  const KEY = 'lalakan-practice';
  let score = { right: 0, streak: 0 };
  try { score = Object.assign(score, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(score)); } catch (e) { /* ignore */ } };
  const board = document.getElementById('scoreboard');
  function showScore() { if (board) board.innerHTML = `<span>答對 <b>${score.right}</b> 題</span><span>連續 <b>${score.streak}</b></span>`; }

  /* ---------- 出題與作答 ---------- */
  const S = { type: 'tax', seed: 1, prob: null, solved: false, revealed: false, tries: 0 };
  const code = () => S.seed.toString(16).toUpperCase().padStart(4, '0');
  const newSeed = () => 1 + Math.floor(Math.random() * 0xFFFE);
  function make(type, seed) {
    let h = seed;
    for (let i = 0; i < type.length; i++) h = Math.imul(h ^ type.charCodeAt(i), 2654435761) >>> 0;
    return TYPES[type].gen(mulberry32(h));
  }
  const bar = document.getElementById('practice-types');
  const segT = C.seg(bar, { label: '題型', value: S.type, options: ORDER.map(k => ({ value: k, label: TYPES[k].name })), onChange: v => load(v, newSeed(), true) });

  function load(type, seed, setHash) {
    S.type = type; S.seed = seed; S.prob = make(type, seed); S.solved = false; S.revealed = false; S.tries = 0;
    segT.set(type);
    render();
    if (setHash) { try { history.replaceState(null, '', '#' + type + '-' + code()); } catch (e) { location.hash = type + '-' + code(); } }
  }
  function render() {
    const T = TYPES[S.type], P = S.prob, id = 'ans-' + S.type + '-' + S.seed;
    card.innerHTML = `
      <header class="practice__head">
        <span class="practice__type"><span class="dot" aria-hidden="true"></span>${T.title} · ${T.ch}</span>
        <span class="badge" title="把網址傳給同學，就會抽到同一題">題號 #${code()}</span>
      </header>
      <div class="practice__body">
        <p class="practice__q">${P.q}</p>
        <ul class="practice__given" aria-label="已知條件">${P.given.map(g => `<li>${g}</li>`).join('')}</ul>
        <div class="practice__answer">
          <div class="field">
            <label class="field__label" for="${id}">${P.label}</label>
            <div class="field__box"><input id="${id}" type="text" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="可輸入分數，如 −2/3">${P.unit ? `<span class="field__unit">${P.unit}</span>` : ''}</div>
          </div>
          <button class="btn btn--primary" type="button" data-act="check">檢查答案</button>
          <button class="btn btn--ghost" type="button" data-act="hint">給我提示</button>
        </div>
        <div class="feedback" role="status" aria-live="polite" hidden></div>
      </div>
      <details class="steps"><summary>逐步解答（打開就算放棄這題）</summary><ol>${P.steps.map(s => `<li>${s}</li>`).join('')}</ol></details>
      <footer class="practice__foot">
        <span class="badge" data-foot>容許誤差 ±1%（或 ±0.05）</span>
        <button class="btn" type="button" data-act="next">換一題</button>
      </footer>`;
    const input = card.querySelector('input'), field = card.querySelector('.field'), fb = card.querySelector('.feedback');
    const foot = card.querySelector('[data-foot]'), det = card.querySelector('details.steps');
    const say = (cls, html) => { fb.className = 'feedback' + (cls ? ' ' + cls : ''); fb.innerHTML = html; fb.hidden = false; C.renderMath(fb); };
    function check() {
      const v = parse(input.value);
      if (!isFinite(v)) { field.className = 'field'; say('', '請輸入一個數字。可以寫小數、負數或分數，例如 −1.5 或 2/3。'); return; }
      const tol = Math.max(Math.abs(P.ans) * 0.01, 0.05);
      if (Math.abs(v - P.ans) <= tol) {
        field.className = 'field is-correct';
        say('is-correct', `答對了：${P.label}＝<span class="mono">${show(P.ans)}</span>${P.unit ? ' ' + P.unit : ''}。${P.after || ''}`);
        if (!S.solved) { S.solved = true; if (!S.revealed) { score.right++; score.streak++; save(); showScore(); } }
        if (P.badge) { foot.className = 'badge badge--' + P.badge[1]; foot.textContent = P.badge[0]; }
      } else {
        field.className = 'field is-wrong';
        const hit = P.diag.find(([val]) => isFinite(val) && Math.abs(val - P.ans) > tol && Math.abs(v - val) <= Math.max(Math.abs(val) * 0.01, 0.05));
        S.tries++;
        say('is-wrong', hit ? hit[1] : (S.tries > 1 ? '還差一點。再檢查一次計算，或按「給我提示」。' : '還差一點，可以改答案再檢查一次。'));
      }
    }
    card.querySelector('[data-act="check"]').addEventListener('click', check);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
    card.querySelector('[data-act="hint"]').addEventListener('click', () => say('', '提示：' + P.hint));
    card.querySelector('[data-act="next"]').addEventListener('click', () => { load(S.type, newSeed(), true); const n = card.querySelector('input'); if (n) n.focus(); });
    det.addEventListener('toggle', () => {
      if (det.open && !S.solved && !S.revealed) { S.revealed = true; score.streak = 0; save(); showScore(); }
    });
    C.renderMath(card);
  }
  function fromHash() {
    const m = (location.hash || '').match(/^#([a-z]+)-([0-9A-Fa-f]{1,4})$/);
    return m && TYPES[m[1]] ? { type: m[1], seed: parseInt(m[2], 16) || 1 } : null;
  }
  window.addEventListener('hashchange', () => { const h = fromHash(); if (h && (h.type !== S.type || h.seed !== S.seed)) load(h.type, h.seed, false); });
  showScore();
  const h = fromHash();
  if (h) load(h.type, h.seed, false); else load('lottery', newSeed(), true);

  // 讓 node 可以驗算（瀏覽器裡沒有 module）
  if (typeof module !== 'undefined') module.exports = { TYPES, make, parse };
})();
