/* =========================================================
   models.js — 純經濟計算（不碰 DOM）
   所有圖解與練習場共用；可在 node 直接 require 驗算。
   ========================================================= */
(function (root) {
  'use strict';

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

  /* ---------------- Ch12 不確定性 ---------------- */

  // 效用函數：U、邊際效用、反函數（求確定等值用）
  const UTIL = {
    sqrt: { key: 'sqrt', name: '√W', tex: 'U(W)=\\sqrt{W}', attitude: 'averse',
      U: w => Math.sqrt(Math.max(w, 0)), MU: w => 0.5 / Math.sqrt(Math.max(w, 1e-9)), inv: u => u * u, theta: 0.5 },
    ln: { key: 'ln', name: 'ln W', tex: 'U(W)=\\ln W', attitude: 'averse',
      U: w => Math.log(Math.max(w, 1e-9)), MU: w => 1 / Math.max(w, 1e-9), inv: u => Math.exp(u), theta: 1 },
    lin: { key: 'lin', name: 'W', tex: 'U(W)=W', attitude: 'neutral',
      U: w => w, MU: () => 1, inv: u => u, theta: 0 },
    sq: { key: 'sq', name: 'W²', tex: 'U(W)=W^2', attitude: 'loving',
      U: w => w * w, MU: w => 2 * w, inv: u => Math.sqrt(Math.max(u, 0)), theta: -1 }
  };

  // 兩種結果的樂透：w1 機率 p，w2 機率 1−p
  function lottery(u, w1, w2, p) {
    const f = UTIL[u];
    const EV = p * w1 + (1 - p) * w2;
    const EU = p * f.U(w1) + (1 - p) * f.U(w2);
    const CE = f.inv(EU);
    return { EV, EU, CE, premium: EV - CE, UEV: f.U(EV) };
  }

  // 保險：財富 m、損失 L、出事機率 pa、每 1 元保額保費 g、買 K 元保額
  function insState(m, L, g, K) {
    return { Ca: m - L + (1 - g) * K, Cna: m - g * K };
  }
  function insEU(u, m, L, pa, g, K) {
    const f = UTIL[u], s = insState(m, L, g, K);
    return pa * f.U(s.Ca) + (1 - pa) * f.U(s.Cna);
  }
  // 最適保額（CRRA：√W θ=½、ln W θ=1）。一階條件 pa(1−g)U'(Ca) = (1−pa) g U'(Cna)
  // ⇒ Cna/Ca = ρ，ρ = r^(1/θ)，r = (1−pa)g / (pa(1−g))
  function insOptimum(u, m, L, pa, g) {
    const f = UTIL[u];
    const Kmax = m / g;               // Cna ≥ 0
    let K;
    if (f.theta > 0) {
      const r = (1 - pa) * g / (pa * (1 - g));
      const rho = Math.pow(r, 1 / f.theta);
      K = (m - rho * (m - L)) / (g + rho * (1 - g));
    } else {
      // 風險中立／愛好：比較端點
      const e0 = insEU(u, m, L, pa, g, 0), e1 = insEU(u, m, L, pa, g, Kmax);
      K = e1 > e0 + 1e-12 ? Kmax : 0;
    }
    K = clamp(K, 0, Kmax);
    const s = insState(m, L, g, K);
    return { K, Ca: s.Ca, Cna: s.Cna, EU: insEU(u, m, L, pa, g, K), Kmax, full: L };
  }
  // 預算線：Cna = (m − gL)/(1−g) − g/(1−g)·Ca
  function insBudget(m, L, g) {
    return { slope: -g / (1 - g), intercept: (m - g * L) / (1 - g), xIntercept: (m - g * L) / g };
  }
  // 無異曲線 EU = ū：給 Ca 求 Cna（不存在時回傳 NaN）
  function indiffCna(u, pa, ubar, Ca) {
    const f = UTIL[u];
    const rest = (ubar - pa * f.U(Ca)) / (1 - pa);
    if (u === 'sqrt' && rest < 0) return NaN;
    return f.inv(rest);
  }

  // 分散投資：x 股 A、(n−x) 股 B
  function portfolio(x, n, payA, payB) { // payA = [狀態1, 狀態2]
    return [x * payA[0] + (n - x) * payB[0], x * payA[1] + (n - x) * payB[1]];
  }

  // 二項分配抽樣（風險分攤模擬用）
  function binomial(n, p, rng = Math.random) {
    const mean = n * p;
    if (n <= 60) { let k = 0; for (let i = 0; i < n; i++) if (rng() < p) k++; return k; }
    if (mean < 25) { // 逆轉換法（以 Poisson 近似之精確二項遞迴）
      const q = 1 - p, s = p / q;
      let k = 0, prob = Math.pow(q, n), cdf = prob; const r = rng();
      while (r > cdf && k < n) { prob *= s * (n - k) / (k + 1); k++; cdf += prob; }
      return k;
    }
    // 常態近似（Box–Muller）
    const z = Math.sqrt(-2 * Math.log(Math.max(rng(), 1e-12))) * Math.cos(2 * Math.PI * rng());
    return clamp(Math.round(mean + z * Math.sqrt(mean * (1 - p))), 0, n);
  }

  /* ---------------- Ch14 消費者剩餘 ---------------- */

  // 線性需求 x(p) = (a − p)/b（價格在縱軸 p = a − b x）
  const linDemand = (a, b) => ({ x: p => Math.max(0, (a - p) / b), p: x => a - b * x });
  function csLinear(a, b, p) { const x = Math.max(0, (a - p) / b); return 0.5 * (a - p) * x; }
  function csChange(a, b, p1, p2) { // p1 → p2（p2 > p1）
    const x1 = Math.max(0, (a - p1) / b), x2 = Math.max(0, (a - p2) / b);
    const rect = (p2 - p1) * x2, tri = 0.5 * (p2 - p1) * (x1 - x2);
    return { x1, x2, rect, tri, total: rect + tri };
  }
  // 保留價格階梯：r(q) 每單位願付價格，單位大小 du，價格 p
  function staircase(rq, qmax, du, p) {
    const bars = [];
    for (let q = 0; q < qmax - 1e-9; q += du) {
      const r = rq(q);
      bars.push({ q0: q, q1: Math.min(q + du, qmax), r, gain: Math.max(0, r - p) * du, buy: r > p });
    }
    return { bars, total: bars.reduce((s, b) => s + b.gain, 0) };
  }

  // Cobb-Douglas U = x1^α x2^(1−α)，p2 = 1
  const CD = {
    demand: (al, p1, m) => ({ x1: al * m / p1, x2: (1 - al) * m }),
    U: (al, x1, x2) => Math.pow(x1, al) * Math.pow(x2, 1 - al),
    V: (al, p1, m) => m * Math.pow(al, al) * Math.pow(1 - al, 1 - al) * Math.pow(p1, -al),
    expend: (al, p1, u) => u * Math.pow(p1, al) / (Math.pow(al, al) * Math.pow(1 - al, 1 - al)),
    indiff: (al, u, x1) => Math.pow(u / Math.pow(x1, al), 1 / (1 - al)),
    measures(al, m, pa, pb) { // 價格 pa → pb
      const CV = m * Math.pow(pb / pa, al) - m;
      const EV = m - m * Math.pow(pa / pb, al);
      const dCS = al * m * Math.log(pb / pa);
      return { CV, EV, dCS };
    }
  };
  // 準線性 U = β ln x1 + x2（m ≥ β 時為內部解）
  const QL = {
    demand: (be, p1, m) => ({ x1: be / p1, x2: m - be }),
    U: (be, x1, x2) => be * Math.log(x1) + x2,
    V: (be, p1, m) => be * Math.log(be / p1) + m - be,
    indiff: (be, u, x1) => u - be * Math.log(x1),
    measures(be, m, pa, pb) { const d = be * Math.log(pb / pa); return { CV: d, EV: d, dCS: d }; }
  };

  // 政策：反需求 p = A − Bq、反供給 p = C + Dq
  function policy(A, B, C, D, kind, v) {
    const q0 = (A - C) / (B + D), p0 = A - B * q0;
    const PD = q => A - B * q, PS = q => C + D * q;
    const tri = (h, w) => 0.5 * h * w;
    let q = q0, pb = p0, ps = p0, CS, PS_, gov = 0, coupon = 0, DWL = 0, binding = true;
    if (kind === 'free') {
      CS = tri(A - p0, q0); PS_ = tri(p0 - C, q0); binding = false;
    } else if (kind === 'tax') {
      q = Math.max(0, (A - C - v) / (B + D)); pb = PD(q); ps = pb - v;
      CS = tri(A - pb, q); PS_ = tri(ps - C, q); gov = v * q; DWL = tri(v, q0 - q);
    } else if (kind === 'floor') {
      if (v <= p0) { CS = tri(A - p0, q0); PS_ = tri(p0 - C, q0); binding = false; }
      else { q = Math.max(0, (A - v) / B); pb = ps = v; CS = tri(A - v, q); PS_ = (v - C) * q - tri(D * q, q); DWL = tri(v - PS(q), q0 - q); }
    } else if (kind === 'ceiling') {
      if (v >= p0) { CS = tri(A - p0, q0); PS_ = tri(p0 - C, q0); binding = false; }
      else { q = Math.max(0, (v - C) / D); pb = ps = v; PS_ = tri(v - C, q); CS = (A - v) * q - tri(B * q, q); DWL = tri(PD(q) - v, q0 - q); }
    } else if (kind === 'ration') {
      q = Math.min(v, q0); pb = PD(q); ps = PS(q);
      CS = tri(A - pb, q); PS_ = tri(ps - C, q); coupon = (pb - ps) * q; DWL = tri(pb - ps, q0 - q);
      binding = q < q0;
    }
    return { q0, p0, q, pb, ps, CS, PS: PS_, gov, coupon, DWL, binding, total: CS + PS_ + gov + coupon };
  }

  /* ---------------- Ch15 市場需求 ---------------- */
  const pointElasticityLinear = (a, p) => -p / (a - p);             // p = a − bX
  const arcElasticity = (x1, x2, p1, p2) => ((x2 - x1) / ((x1 + x2) / 2)) / ((p2 - p1) / ((p1 + p2) / 2));
  const mrFromElasticity = (p, e) => p * (1 + 1 / e);

  /* ---------------- Ch16 均衡 ---------------- */
  // Varian 形式：D(p) = a − bp、S(p) = c + dp
  function equilibrium(a, b, c, d) {
    const p = (a - c) / (b + d);
    return { p, q: a - b * p };
  }
  function taxEquilibrium(a, b, c, d, t) {
    const ps = (a - c - b * t) / (b + d), pb = ps + t, q = a - b * pb;
    const e = equilibrium(a, b, c, d);
    return { ps, pb, q, p0: e.p, q0: e.q, T: t * q, DWL: 0.5 * t * (e.q - q),
      buyerShare: d / (b + d), sellerShare: b / (b + d) };
  }
  // 反函數形式（可處理水平／垂直特例）：demand p = A − Bq；supply p = C + Dq
  // 垂直需求：B = Infinity 並給 qBar；垂直供給：D = Infinity 並給 qBar
  function taxInverse(o, t) {
    const { A, B, C, D, qBarD, qBarS } = o;
    let q0, p0, qt, pb, ps;
    if (B === Infinity) {           // 需求完全無彈性
      q0 = qt = qBarD; p0 = C + D * q0; ps = p0; pb = ps + t;
    } else if (D === Infinity) {    // 供給完全無彈性
      q0 = qt = qBarS; p0 = A - B * q0; pb = p0; ps = pb - t;
    } else {
      q0 = (A - C) / (B + D); p0 = A - B * q0;
      qt = Math.max(0, (A - C - t) / (B + D)); pb = A - B * qt; ps = pb - t;
    }
    const buyer = pb - p0, seller = p0 - ps;
    const eD = B === Infinity ? 0 : -(1 / B) * (p0 / q0);
    const eS = D === Infinity ? 0 : (D === 0 ? Infinity : (1 / D) * (p0 / q0));
    return { q0, p0, qt, pb, ps, T: t * qt, DWL: 0.5 * t * (q0 - qt), buyer, seller,
      buyerShare: t > 0 ? buyer / t : NaN, eD, eS };
  }
  // 價格調整（摸索過程）：p ← p + λ(D − S)
  function adjustPath(a, b, c, d, p0, lambda, steps) {
    const path = [p0];
    let p = p0;
    for (let i = 0; i < steps; i++) { p = p + lambda * ((a - b * p) - (c + d * p)); path.push(p); }
    return path;
  }

  const M = { clamp, linspace, UTIL, lottery, insState, insEU, insOptimum, insBudget, indiffCna, portfolio, binomial,
    linDemand, csLinear, csChange, staircase, CD, QL, policy,
    pointElasticityLinear, arcElasticity, mrFromElasticity,
    equilibrium, taxEquilibrium, taxInverse, adjustPath };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.M = M;
})(typeof window !== 'undefined' ? window : globalThis);
