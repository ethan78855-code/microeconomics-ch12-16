/* =========================================================
   home.js — 首頁 H-1：一拖就懂（迷你）
   需求 p = 100 − q、供給 p = 20 + q；拖價格線，看剩餘與「買不到／賣不掉」
   ========================================================= */
(function () {
  'use strict';
  const C = CORE, fmt = C.fmt;
  function heroFig() {
    const root = document.getElementById('fig-h1');
    if (!root) return;
    const S = { p: 76 };
    const T = C.task(root);
    const Qd = p => Math.max(0, 100 - p), Qs = p => Math.max(0, p - 20);
    const P = C.plot(root.querySelector('.fig__plot'), { label: '可以拖的價格線：供給與需求', aspect: 0.74, aspectNarrow: 0.92, maxH: 430 }, api => {
      api.frame({ x: [0, 88], y: [0, 106], xLabel: '數量', yLabel: '價格', xTickValues: [0, 20, 40, 60, 80], yTickValues: [0, 20, 40, 80, 100] });
      const p = S.p, d = Qd(p), s = Qs(p), q = Math.min(d, s);
      if (q > 0) {
        const cs = [[0, 100], [q, 100 - q], [q, p], [0, p]], ps = [[0, p], [q, p], [q, 20 + q], [0, 20]];
        api.poly(cs, { cls: 'area--cs' });
        api.poly(ps, { cls: 'area--ps' });
        if (q < 39.5) api.poly([[q, 100 - q], [40, 60], [q, 20 + q]], { cls: 'area--dwl', pat: 'dwl' });
        inside(cs, '買方賺到', 'lbl--cs');
        inside(ps, '賣方賺到', 'lbl--ps');
      }
      api.fn(x => 100 - x, { cls: 'curve--demand', x0: 0, x1: 88, n: 2 });
      api.fn(x => 20 + x, { cls: 'curve--supply', x0: 0, x1: 86, n: 2 });
      // 價格很低時價格線會壓到右下角的「需求」，改標在需求線中段的右邊
      if (p < 30) api.tag(60, 40, '需求', 'curve--demand', { dx: 10, dy: 6 });
      else api.tag(84, 16, '需求', 'curve--demand', { anchor: 'end', dx: -10, dy: 6 });
      api.tag(80, 100, '供給', 'curve--supply', { anchor: 'end', dx: -12, avoidY: [p], alt: [{ dy: -14 }, { dy: 16 }] });
      api.hline(p, { cls: 'curve curve--budget curve--thin', layer: 'curves' });
      if (Math.abs(d - s) < 0.5) {
        api.pt(40, 60, { cls: 'pt--eq' });
        api.lbl(40, 60, '剛好：想買的 = 想賣的 = 40', { dx: 12, dy: 18, cls: 'lbl--annot' });
      } else if (s > d) {
        api.pt(d, p); api.pt(Math.min(s, 86), p);
        api.bracket(d, p, Math.min(s, 86), p, { label: `賣不掉 ${fmt.t(s - d, 0)}`, side: 'above', shift: [0, -12], lcls: 'lbl--area', alt: [{ side: 'below', ldy: 14 }] });
      } else {
        api.pt(s, p); api.pt(Math.min(d, 86), p);
        api.bracket(s, p, Math.min(d, 86), p, { label: `買不到 ${fmt.t(d - s, 0)}`, side: 'below', shift: [0, 12], lcls: 'lbl--area', alt: [{ side: 'above', ldy: -14 }] });
      }
      api.axisTag('y', p, String(p));
      api.handle('p', 84, p, {
        label: '價格線（上下拖曳）', valueText: `價格 ${p}`, now: p, min: 10, max: 98, dir: 'y',
        keyMap: (k, mul) => set(S.p + (k === 'ArrowUp' || k === 'ArrowRight' ? 1 : -1) * mul),
        onDrag: (xv, yv) => set(Math.round(yv))
      });
      api.desc(`價格 ${p}：想買 ${fmt.t(d, 0)}、想賣 ${fmt.t(s, 0)}。` + (d === s ? '兩邊剛好一樣多。' : s > d ? `有 ${s - d} 賣不掉。` : `有 ${d - s} 買不到。`));

      // 把面積名稱整段放進那塊面積裡：在區域內找一個放得下整段字的位置（左下角往內縮），放不下就不寫
      function inside(poly, text, cls) {
        const px = poly.map(([a, b]) => [api.X(a), api.Y(b)]);
        const isIn = (x, y) => {
          let c = false;
          for (let i = 0, j = px.length - 1; i < px.length; j = i++) {
            const [xi, yi] = px[i], [xj, yj] = px[j];
            if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
          }
          return c;
        };
        const xs = px.map(v => v[0]), ys = px.map(v => v[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        const find = (tw, th) => {
          for (let fy = 0.5; fy <= 0.86; fy += 0.06) {
            for (let fx = 0.5; fx >= 0.14; fx -= 0.06) {
              for (const sy of [1, -1]) {
                const cx = x0 + (x1 - x0) * fx, cy = y0 + (y1 - y0) * (sy > 0 ? fy : 1 - fy);
                const ok = [[-tw / 2, -th / 2], [tw / 2, -th / 2], [-tw / 2, th / 2], [tw / 2, th / 2], [0, -th / 2], [0, th / 2]]
                  .every(([ox, oy]) => isIn(cx + ox, cy + oy));
                if (ok) return [cx, cy];
              }
            }
          }
          return null;
        };
        const t = api.lbl(0, 0, text, { anchor: 'middle', cls: 'lbl--area ' + cls, avoid: false });
        let at = find(t.node().getComputedTextLength() + 6, 18);
        if (at) { t.attr('x', at[0]).attr('y', at[1]); return; }
        // 一行放不下（手機上面積小）：拆成兩行再找一次
        const half = Math.ceil(text.length / 2);
        t.text(null);
        const l1 = t.append('tspan').attr('dy', '-0.6em').text(text.slice(0, half));
        const l2 = t.append('tspan').attr('dy', '1.2em').text(text.slice(half));
        at = find(Math.max(l1.node().getComputedTextLength(), l2.node().getComputedTextLength()) + 6, 34);
        if (!at) { t.remove(); return; }
        t.attr('x', at[0]).attr('y', at[1]);
        l1.attr('x', at[0]); l2.attr('x', at[0]);
      }
    });
    function set(v) { S.p = C.clamp(v, 10, 98); T.check(S.p === 60); P.render(); }
  }
  C.ready(heroFig);
})();
