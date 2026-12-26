/* 數學實驗室 — 簡單等級的「數字變化題」工具（LG.easyKit）
   2026-12：簡單等級的固定題目被同學背起來了，所以每個單元另外登記一批「事實樣板」：
   一個事實樣板每次用隨機數字產生「算式（或一句問句）＋正確值」，再自動變成 4 種題目：
     是非（真偽閘門、快問快答、迷宮岔路）：寫出正確值或常見的錯誤值，判斷對錯
     配對（電路接線、切切樂、打地鼠、數字賓果、天平平衡）：只有純算式的事實才登記
     單選（拆彈小組）：正確值＋3 個錯誤值
     數值（巨數望遠鏡）：正確值大多是 1～999 的整數時才登記
   這些題目只登記在「簡單」難度（標準、挑戰難度不受影響）。

   事實樣板：f(K) 回傳 { q, t, v, w, h, e, lab }
     q   算式 TeX（配對題卡片上的算式），例如 '\\log_{2}8'
     t   問句（可含中文，數學式用 $…$）；有 t 時題目用問句，不登記配對題，例如 '圓 $x^{2}+y^{2}=9$ 的半徑'
     v   正確值：整數、分數寫 '3/4'，其他寫 TeX（不要含 /）
     w   常見的錯誤值（可省略；不夠時用同一個樣板換一組數字的值）
     h   提示（作答中按求救卡顯示）
     e   解說（答完顯示；省略時寫出正確的式子）
     lab 問的是什麼（例如 '斜率'）；省略表示「值」
   登記：LG.easyKit.facts(add, 單元, [f, f, …], 標籤)；個別樣板要不同標籤時寫成 [f, '標籤']。
   標籤給二上B版、選修乙版沿用題目時篩選用（例如 'cos'），寫法和 gen-*.js 相同；{ onlyA: true } 表示只有選修甲版教。 */
'use strict';
(function (LG) {
  const K = LG.genKit, G = LG.bank.gen;
  const vt = v => LG.util.fracTex(String(v)).replace(/\\d?frac/g, '\\dfrac');
  const num = v => {
    const s = String(v).trim();
    if (/^-?\d+(\.\d+)?$/.test(s)) return +s;
    const m = s.match(/^(-?\d+)\/(\d+)$/);
    return m ? +m[1] / +m[2] : null;
  };
  const same = (a, b) => {
    if (String(a) === String(b)) return true;
    const x = num(a), y = num(b);
    return x != null && y != null && Math.abs(x - y) < 1e-9;
  };
  /* 產生一個事實（不合條件時丟出錯誤，由題庫中樞重抽） */
  const one = f => {
    const o = f(K);
    if (!o || o.v == null || (o.q == null && o.t == null)) K.fail('事實不完整');
    o.v = String(o.v);
    return o;
  };
  /* 錯誤值：先用樣板給的常見錯誤，不夠再用同一個樣板換數字的值 */
  const wrongs = (f, o, k) => {
    const out = [];
    const put = x => { if (x == null) return; x = String(x); if (!same(x, o.v) && !out.some(y => same(x, y))) out.push(x); };
    K.shuffle(o.w || []).forEach(put);
    for (let i = 0; i < 16 && out.length < k; i++) { try { const p = f(K); if (p && (p.q || p.t) !== (o.q || o.t)) put(p.v); } catch (e) { /* 換下一組 */ } }
    // 答案只有少數幾種可能時（例如交點個數 0、1、2），用相近的整數補足
    const n = num(o.v);
    if (Number.isInteger(n)) [n + 1, n - 1, n + 2, n + 3].filter(x => x >= 0 || n < 0).forEach(x => { if (out.length < k) put(x); });
    if (out.length < k) K.fail('錯誤值不足');
    return out.slice(0, k);
  };
  /* 敘述：「算式＝值」「算式的斜率是 值」「問句是 值」 */
  const say = (o, v) => o.t ? `${o.t}是 $${vt(v)}$` : o.lab ? `$${o.q}$ 的${o.lab}是 $${vt(v)}$` : `$${o.q}=${vt(v)}$`;
  const ask = (o, tail) => o.t ? `${o.t}是${tail}` : o.lab ? `$${o.q}$ 的${o.lab}是${tail}` : `求 $${o.q}$ 的值`;
  const expl = o => o.e || say(o, o.v);

  const make = {
    tf: f => () => {
      const o = one(f), ok = K.chance(0.5), v = ok ? o.v : wrongs(f, o, 1)[0];
      return { s: say(o, v), a: ok, e: ok ? (o.e || '') : `正確的是：${say(o, o.v)}` };
    },
    match: f => () => { const o = one(f); if (o.t) K.fail('問句不能當配對題'); return K.M(o.q, o.v, o.h, o.lab ? '它的' + o.lab : '它的值'); },
    mc: f => () => {
      const o = one(f);
      return { prompt: ask(o, '？').replace(/^求 (.*) 的值$/, '$1 的值是？'), opts: [`$${vt(o.v)}$`].concat(wrongs(f, o, 3).map(x => `$${vt(x)}$`)), hint: o.h, explain: expl(o) };
    },
    num: f => () => {
      const o = one(f), n = num(o.v);
      if (!Number.isInteger(n) || n < 1 || n > 999) K.fail('不是 1～999 的整數');
      return K.N(ask(o, '多少？'), n, '', o.q || String(n), o.q ? `${o.q}=${n}` : String(n), o.h, expl(o));
    }
  };
  /* 試產生幾次，看這個樣板適合哪些題型（配對題只要純算式；數值題要大多是 1～999 的整數） */
  const probe = f => {
    let okN = 0, intN = 0, hasT = false;
    for (let i = 0; i < 30; i++) {
      let o = null;
      try { o = one(f); } catch (e) { continue; }
      okN++;
      if (o.t) hasT = true;
      const n = num(o.v);
      if (Number.isInteger(n) && n >= 1 && n <= 999) intN++;
    }
    if (!okN) console.error('數字變化題：樣板一直產生失敗', f.toString().slice(0, 80));
    return { match: okN > 0 && !hasT, num: okN > 0 && intN >= okN * 0.6, any: okN > 0 };
  };

  const EK = {
    vt, same,
    /* 登記一個單元的事實樣板 */
    facts(add, unit, list, tagAll) {
      const by = { tf: [], match: [], mc: [], num: [] };
      list.forEach(item => {
        const [f, opt] = Array.isArray(item) ? item : [item, tagAll];
        const tag = typeof opt === 'string' ? opt : (opt && opt.tag) || (typeof tagAll === 'string' ? tagAll : '');
        const onlyA = !!(opt && opt.onlyA) || !!(tagAll && tagAll.onlyA);
        const p = probe(f);
        if (!p.any) return;
        const reg = mech => { const d = G(make[mech](f), tag); if (onlyA) d.onlyA = true; by[mech].push(d); };
        reg('tf'); reg('mc');
        if (p.match) reg('match');
        if (p.num) reg('num');
      });
      Object.keys(by).forEach(mech => { if (by[mech].length) add(unit, mech, { easy: by[mech] }); });
    }
  };
  LG.easyKit = EK;
})(window.LG);
