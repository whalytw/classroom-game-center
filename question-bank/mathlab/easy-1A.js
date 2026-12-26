/* 數學 1（翰林）高一上：簡單等級的數字變化題（2026-12）
   每個事實樣板會自動變成是非、單選、配對（純算式才有）、數值（答案是正整數才有）四種題目，寫法見 js/easy-kit.js。 */
'use strict';
(function (LG) {
  const { add } = LG.bank.forBook('1A');
  const K = LG.genKit;
  const { ri, nz, pick, frV, par, poly, xm, fail, gcd } = K;
  const facts = (u, list, tag) => LG.easyKit.facts(add, u, list, tag);
  const S = n => (n < 0 ? `${n}` : `+${n}`);          // 帶正負號的常數：+3、-2
  const pt = (x, y) => `(${x},${y})`;
  const TRI = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15]];

  /* ================= 1-1 數與數線 ================= */
  facts(1, [
    () => { const a = nz(-9, 9), b = ri(-6, 6), c = ri(-6, 9); if (b === c) fail();
      return { q: `|${a}|+|${b}-${par(c)}|`, v: Math.abs(a) + Math.abs(b - c), w: [a + Math.abs(b - c), Math.abs(a) + b - c, Math.abs(a) - Math.abs(b - c)], h: '絕對值是到原點的距離，一定不是負數' }; },
    () => { const d = ri(1, 8); return { q: `0.\\overline{${d}}`, v: frV(d, 9), w: [frV(d, 10), frV(d, 99)], h: '$0.\\overline{a}=\\frac{a}{9}$' }; },
    () => { const n = ri(11, 98); if (n % 11 === 0) fail(); return { q: `0.\\overline{${n}}`, v: frV(n, 99), w: [frV(n, 100), frV(n, 90)], h: '$0.\\overline{ab}=\\frac{ab}{99}$' }; },
    () => { const a = ri(1, 8), b = ri(0, 9); if (a === b) fail(); const n = 10 * a + b;
      return { q: `0.${a}\\overline{${b}}`, v: frV(n - a, 90), w: [frV(n, 90), frV(n, 99), frV(n - a, 99)], h: '混循環小數：$0.a\\overline{b}=\\frac{ab-a}{90}$' }; },
    () => { const a = ri(-9, 5), m = ri(1, 4), n = ri(1, 4), k = ri(1, 4), b = a + (m + n) * k; if (m === n) fail();
      return { t: `數線上 $A(${a})$、$B(${b})$，$P$ 在 $\\overline{AB}$ 上且 $\\overline{AP}:\\overline{PB}=${m}:${n}$，$P$ 的坐標`, v: a + m * k, w: [a + n * k, b - n * k, a - m * k], h: '分點公式：$P=\\frac{n\\cdot A+m\\cdot B}{m+n}$' }; },
    () => { const c = ri(-5, 6), r = ri(1, 6);
      return { t: `不等式 $|${xm(c)}|\\le${r}$ 的整數解個數`, v: 2 * r + 1, w: [2 * r, 2 * r - 1, r + 1], h: `和 $${c}$ 的距離不超過 $${r}$` }; },
    () => { const c = ri(1, 9), r = ri(1, 9);
      return { t: `方程式 $|${xm(c)}|=${r}$ 的兩根之和`, v: 2 * c, w: [2 * r, c + r, -2 * c], h: `兩根是 $${c}\\pm${r}$` }; },
    () => { const a = ri(-9, 9), b = ri(-9, 9); if (a === b) fail();
      return { t: `數線上 $A(${a})$、$B(${b})$ 兩點的距離`, v: Math.abs(a - b), w: [Math.abs(a + b), a - b, b - a], h: '兩點距離 $=|b-a|$' }; },
    () => { const k = ri(2, 9);
      return { t: `$x>0$ 時，$x+\\dfrac{${k * k}}{x}$ 的最小值`, v: 2 * k, w: [k, k * k, 2 * k * k], h: '算幾不等式：$x+\\frac{a}{x}\\ge2\\sqrt{a}$', e: `$x+\\frac{${k * k}}{x}\\ge2\\sqrt{${k * k}}=${2 * k}$，$x=${k}$ 時等號成立` }; },
    () => { const k = ri(2, 15);
      return { t: `正數 $a,b$ 滿足 $a+b=${2 * k}$，$ab$ 的最大值`, v: k * k, w: [2 * k, 4 * k * k, k], h: '算幾不等式：$\\frac{a+b}{2}\\ge\\sqrt{ab}$', e: `$\\sqrt{ab}\\le\\frac{${2 * k}}{2}=${k}$，所以 $ab\\le${k * k}$` }; }
  ]);

  /* ================= 1-2 式的運算 ================= */
  facts(2, [
    () => { const a = nz(-9, 9); return { q: `(${poly([1, a])})^{2}`, v: poly([1, 2 * a, a * a]), w: [poly([1, 0, a * a]), poly([1, a, a * a]), poly([1, -2 * a, a * a])], h: '$(a+b)^{2}=a^{2}+2ab+b^{2}$' }; },
    () => { const a = nz(-8, 8), b = nz(-8, 8); if (a + b === 0 || a === b) fail();
      return { q: `(${poly([1, a])})(${poly([1, b])})`, v: poly([1, a + b, a * b]), w: [poly([1, a * b, a + b]), poly([1, a - b, a * b]), poly([1, a + b, -a * b])], h: '$(x+a)(x+b)=x^{2}+(a+b)x+ab$' }; },
    () => { const n = pick([10, 20, 30]), k = ri(1, 4);
      return { q: `${n + k}\\times${n - k}`, v: n * n - k * k, w: [n * n + k * k, n * n - 2 * k, n * n - k], h: '$(a+b)(a-b)=a^{2}-b^{2}$' }; },
    () => { const a = ri(2, 6), b = pick([2, 3, 5, 6, 7]); return { q: `\\sqrt{${a * a * b}}`, v: `${a}\\sqrt{${b}}`, w: [`${b}\\sqrt{${a}}`, `${a * a}\\sqrt{${b}}`, `${a}\\sqrt{${a * b}}`], h: '把平方因數提到根號外' }; },
    () => { const a = ri(1, 5), c = ri(1, 5), b = pick([2, 3, 5, 6, 7]); if (a === c) fail();
      return { q: `\\sqrt{${a * a * b}}+\\sqrt{${c * c * b}}`, v: `${a + c}\\sqrt{${b}}`, w: [`\\sqrt{${(a * a + c * c) * b}}`, `${a * c}\\sqrt{${b}}`, `${a + c}\\sqrt{${2 * b}}`], h: '先化簡成同類方根再相加' }; },
    () => { const b = pick([2, 3, 5, 6, 7]), m = ri(1, 4), s = m === 1 ? '' : m;
      return { q: `\\dfrac{${b * m}}{\\sqrt{${b}}}`, v: `${s}\\sqrt{${b}}`, w: [`${b * m}\\sqrt{${b}}`, `${m}`, `\\sqrt{${b * m}}`], h: `分子分母同乘 $\\sqrt{${b}}$` }; },
    () => { const n = pick([2, 5, 6, 7, 10]); return { q: `\\dfrac{1}{\\sqrt{${n + 1}}-\\sqrt{${n}}}`, v: `\\sqrt{${n + 1}}+\\sqrt{${n}}`, w: [`\\sqrt{${n + 1}}-\\sqrt{${n}}`, `\\sqrt{${2 * n + 1}}`, `\\sqrt{${n}}-\\sqrt{${n + 1}}`], h: '分母有理化：分子分母同乘 $\\sqrt{a}+\\sqrt{b}$' }; },
    () => { const a = ri(3, 25), b = ri(2, 9); if ((a + b) ** 2 > 999) fail();
      return { q: `${a}^{2}+2\\times${a}\\times${b}+${b}^{2}`, v: (a + b) ** 2, w: [a * a + b * b, (a + b) ** 2 - 2 * a * b + 1, (a - b) ** 2], h: '$a^{2}+2ab+b^{2}=(a+b)^{2}$' }; },
    () => { const a = nz(-7, 7), b = nz(-7, 7); if (a >= b) fail();
      return { q: poly([1, a + b, a * b]), v: `(${poly([1, a])})(${poly([1, b])})`, w: [`(${poly([1, -a])})(${poly([1, -b])})`, `(${poly([1, a * b])})(${poly([1, 1])})`, `(${poly([1, a])})(${poly([1, -b])})`], h: '找兩數相乘為常數項、相加為 $x$ 的係數' }; },
    () => { const a = nz(-4, 4); return { q: `(${poly([1, a])})^{3}`, v: poly([1, 3 * a, 3 * a * a, a ** 3]), w: [poly([1, 0, 0, a ** 3]), poly([1, a, a * a, a ** 3]), poly([1, 3 * a, 3 * a, a ** 3])], h: '$(a+b)^{3}=a^{3}+3a^{2}b+3ab^{2}+b^{3}$' }; }
  ]);

  /* ================= 2-1 指數 ================= */
  const ROOT = [[4, 2, 2], [8, 2, 3], [9, 3, 2], [27, 3, 3], [16, 2, 4], [16, 4, 2], [25, 5, 2], [32, 2, 5], [64, 4, 3], [64, 8, 2], [81, 3, 4], [81, 9, 2], [125, 5, 3], [36, 6, 2], [49, 7, 2]];   // [c, b, q]：c = b^q
  const fexp = (m, q) => { const g = gcd(m, q), a = m / g, b = q / g; return b === 1 ? `${a}` : `\\tfrac{${a}}{${b}}`; };   // 指數上的分數用小字
  facts(3, [
    () => { const a = ri(2, 7), m = ri(2, 6), n = ri(2, 6); return { q: `${a}^{${m}}\\times${a}^{${n}}`, v: `${a}^{${m + n}}`, w: [`${a}^{${m * n}}`, `${a * a}^{${m + n}}`, `${a * a}^{${m * n}}`], h: '$a^{m}\\times a^{n}=a^{m+n}$' }; },
    () => { const a = ri(2, 7), m = ri(2, 5), n = ri(2, 5); if (m === n) fail(); return { q: `(${a}^{${m}})^{${n}}`, v: `${a}^{${m * n}}`, w: [`${a}^{${m + n}}`, `${a * n}^{${m}}`, `${a}^{${m ** n}}`], h: '$(a^{m})^{n}=a^{mn}$' }; },
    () => { const a = ri(2, 7), n = ri(2, 5), m = n + ri(2, 6); return { q: `${a}^{${m}}\\div${a}^{${n}}`, v: `${a}^{${m - n}}`, w: [`${a}^{${m + n}}`, `${a}^{${n - m}}`, `1^{${m - n}}`], h: '$a^{m}\\div a^{n}=a^{m-n}$' }; },
    () => { const b = ri(2, 6), k = ri(1, 3), p = b ** k; return { q: `${b}^{-${k}}`, v: frV(1, p), w: [-p, frV(-1, p), -b * k, frV(1, b * k)], h: '$a^{-n}=\\frac{1}{a^{n}}$' }; },
    () => { const [c, b, q] = pick(ROOT), p = ri(1, q + 1); if (p % q === 0 || gcd(p, q) > 1) fail(); const v = b ** p; if (v > 999) fail();
      return { q: `${c}^{\\frac{${p}}{${q}}}`, v, w: [b * p, c * p, b ** (p + 1), Number.isInteger(c * p / q) ? c * p / q : null], h: `$${c}=${b}^{${q}}$，再用指數律` }; },
    () => { const [c, b, q] = pick(ROOT), p = ri(1, q); if (gcd(p, q) > 1) fail(); const v = b ** p; if (v > 999) fail();
      return { q: `${c}^{-\\frac{${p}}{${q}}}`, v: frV(1, v), w: [-v, frV(-1, v), frV(1, b * p), v], h: `先算 $${c}^{\\frac{${p}}{${q}}}$，再取倒數` }; },
    () => { const a = ri(2, 7), q = ri(2, 5), m = ri(1, 7); if (m % q === 0) fail();
      return { q: q === 2 ? `\\sqrt{${a}^{${m}}}` : `\\sqrt[${q}]{${a}^{${m}}}`, v: `${a}^{${fexp(m, q)}}`, w: [`${a}^{${fexp(q, m)}}`, `${a}^{${m * q}}`, `${a}^{${m + q}}`], h: '$\\sqrt[n]{a^{m}}=a^{\\frac{m}{n}}$' }; },
    () => { const p = ri(1, 5), r = ri(2, 6), k = ri(1, 3); if (p === r || gcd(p, r) > 1 || r ** k > 999) fail();
      return { q: `\\left(\\dfrac{${p}}{${r}}\\right)^{-${k}}`, v: frV(r ** k, p ** k), w: [frV(p ** k, r ** k), frV(-(p ** k), r ** k), frV(r * k, p * k)], h: '$\\left(\\frac{b}{a}\\right)^{-n}=\\left(\\frac{a}{b}\\right)^{n}$' }; },
    () => { const a = ri(2, 7), m = ri(2, 4), n = ri(2, 5); if (m === n) fail();
      return { q: `\\sqrt[${m}]{${a}}\\times\\sqrt[${n}]{${a}}`, v: `${a}^{${fexp(m + n, m * n)}}`, w: [`${a}^{${fexp(1, m + n)}}`, `${a}^{${fexp(1, m * n)}}`, `${a}^{${fexp(2, m + n)}}`], h: '化成分數指數：$a^{\\frac{1}{m}}\\times a^{\\frac{1}{n}}$' }; },
    () => { const b = ri(2, 5), e = ri(2, 6), c = nz(-3, 4); if (b ** e > 999) fail();
      return { t: `方程式 $${b}^{x${S(c)}}=${b ** e}$ 的解 $x$`, v: e - c, w: [e + c, e, b ** e - c], h: `$${b ** e}=${b}^{${e}}$，比較指數` }; }
  ]);

  /* ================= 2-2 常用對數 ================= */
  facts(4, [
    () => { const k = ri(-4, 6); if (k === 0) fail(); const x = k > 0 ? String(10 ** k) : '0.' + '0'.repeat(-k - 1) + '1';
      return { q: `\\log ${x}`, v: k, w: [-k, k + 1, 10 * k], h: '$\\log 10^{n}=n$' }; },
    () => { const [a, b, k] = pick([[2, 5, 1], [4, 25, 2], [20, 5, 2], [8, 125, 3], [25, 40, 3], [50, 2, 2], [2, 50, 2], [125, 8, 3], [4, 250, 3], [5, 200, 3], [16, 625, 4]]);
      return { q: `\\log ${a}+\\log ${b}`, v: k, w: [`\\log ${a + b}`, k + 1, k - 1], h: '$\\log a+\\log b=\\log ab$' }; },
    () => { const b = ri(2, 9), k = ri(1, 3), a = b * 10 ** k; return { q: `\\log ${a}-\\log ${b}`, v: k, w: [`\\log ${a - b}`, k + 1, -k], h: '$\\log a-\\log b=\\log\\frac{a}{b}$' }; },
    () => { const b = ri(2, 7), k = ri(2, 5); if (b ** k > 9999) fail(); return { q: `\\log_{${b}}${b ** k}`, v: k, w: [b ** (k - 1), k + 1, b * k], h: `$${b ** k}=${b}^{${k}}$` }; },
    () => { const b = ri(2, 6), k = ri(1, 4); if (b ** k > 999) fail(); return { q: `\\log_{${b}}\\dfrac{1}{${b ** k}}`, v: -k, w: [k, frV(1, k), frV(-1, k)], h: `$\\frac{1}{${b ** k}}=${b}^{-${k}}$` }; },
    () => { const b = pick([2, 3]), L = b === 2 ? 0.30103 : 0.47712, n = ri(10, 80), x = n * L, f = x - Math.floor(x); if (f < 0.004 || f > 0.996) fail(); const d = Math.floor(x) + 1;
      return { t: `已知 $\\log${b}\\approx${b === 2 ? '0.3010' : '0.4771'}$，$${b}^{${n}}$ 的位數`, v: d, w: [d - 1, d + 1, n], h: `$\\log${b}^{${n}}=${n}\\log${b}$，整數部分加 1 就是位數`, e: `$\\log${b}^{${n}}\\approx${x.toFixed(3)}$，所以是 ${d} 位數` }; },
    () => { const b = ri(2, 5), k = ri(2, 5), x = pick([b, b * b, b ** 3].filter(t => t < b ** k)); const y = b ** k / x; if (!Number.isInteger(y) || y === 1) fail();
      return { q: `\\log_{${b}}${x}+\\log_{${b}}${y}`, v: k, w: [`\\log_{${b}}${x + y}`, k + 1, k - 1], h: '$\\log_{a}x+\\log_{a}y=\\log_{a}xy$' }; },
    () => { const a = ri(2, 5), b = pick([3, 5, 6, 7, 10].filter(t => t !== a)), k = ri(2, 4); if (a ** k > 999) fail();
      return { q: `\\log_{${a}}${b}\\times\\log_{${b}}${a ** k}`, v: k, w: [b * k, `\\log_{${a}}${a ** k + b}`, k + 1], h: '換底公式：$\\log_{a}b\\times\\log_{b}c=\\log_{a}c$' }; },
    () => { const b = ri(2, 9), x = ri(2, 30); if (x === b) fail(); return { q: `${b}^{\\log_{${b}}${x}}`, v: x, w: [b * x, `\\log_{${b}}${x}`, x + b], h: '$a^{\\log_{a}x}=x$' }; },
    () => { const [x, a, b, c] = pick([[4, 2, 0, 0], [8, 3, 0, 0], [6, 1, 1, 0], [9, 0, 2, 0], [12, 2, 1, 0], [18, 1, 2, 0], [5, -1, 0, 1], [15, -1, 1, 1], [0.5, -1, 0, 0], [1.5, -1, 1, 0], [24, 3, 1, 0], [36, 2, 2, 0], [0.2, 1, 0, -1], [0.6, 1, 1, -1]]);
      const val = (a * 0.3010 + b * 0.4771 + c).toFixed(4);
      return { t: `已知 $\\log2\\approx0.3010$，$\\log3\\approx0.4771$，$\\log ${x}$ 的近似值`, v: val, h: '把真數寫成 $2^{a}\\times3^{b}\\times10^{c}$ 的形式', e: `$\\log ${x}\\approx${val}$` }; }
  ]);

  /* ================= 3-1 多項式的運算與應用 ================= */
  const cub = () => [1, ri(-4, 4), ri(-6, 6), ri(-9, 9)];
  facts(5, [
    () => { const f = cub(), a = nz(-3, 3); return { t: `$${poly(f)}$ 除以 $${xm(a)}$ 的餘式`, v: K.polyAt(f, a), w: [K.polyAt(f, -a), f[3], K.polyAt(f, a) + 1], h: `餘式定理：餘式 $=f(${a})$` }; },
    () => { const a = nz(-3, 3), b = nz(-6, 6), c = nz(-3, 3), d = nz(-6, 6);
      return { q: `(${poly([a, b])})(${poly([c, d])})`, v: poly([a * c, a * d + b * c, b * d]), w: [poly([a * c, 0, b * d]), poly([a * c, a * d - b * c, b * d]), poly([a * c, a * d + b * c, -b * d])], h: '分配律逐項相乘' }; },
    () => { const a = pick([-2, -1, 1, 2]), p = ri(-3, 3), r = nz(-8, 8), k = -(a ** 3 + p * a * a + r) / a; if (!Number.isInteger(k) || k === 0) fail();
      return { t: `$x^{3}${p ? (p > 0 ? '+' : '-') + (Math.abs(p) === 1 ? '' : Math.abs(p)) + 'x^{2}' : ''}+kx${S(r)}$ 有因式 $${xm(a)}$，$k$ 的值`, v: k, w: [-k, k + a, k - 1], h: `因式定理：$f(${a})=0$` }; },
    () => { const a = nz(-4, 4), b = ri(-5, 5), c = nz(-6, 6), f = [1, b - a, c - a * b, -a * c];
      return { q: `(${poly(f)})\\div(${xm(a)})`, v: poly([1, b, c]), w: [poly([1, -b, c]), poly([1, b, -c]), poly([1, b + a, c])], h: '用綜合除法' }; },
    () => { const f = [ri(1, 3), ri(-5, 5), ri(-6, 6)], a = ri(-3, 4); return { t: `$f(x)=${poly(f)}$，$f(${a})$ 的值`, v: K.polyAt(f, a), w: [K.polyAt(f, -a), K.polyAt(f, a) + f[0], f[2]], h: `把 $x=${a}$ 代入` }; },
    () => { const f = cub(), b = pick([1, 3, 5, -1, -3]); const v = frV(b ** 3 + f[1] * b * b * 2 + f[2] * b * 4 + f[3] * 8, 8);
      return { t: `$${poly(f)}$ 除以 $${poly([2, -b])}$ 的餘式`, v, w: [K.polyAt(f, b), frV(-(b ** 3) + f[1] * b * b * 2 - f[2] * b * 4 + f[3] * 8, 8)], h: `餘式 $=f\\left(\\frac{${b}}{2}\\right)$` }; },
    () => { const a = nz(-5, 5), b = ri(-4, 4), c = nz(-6, 6);
      return { q: `(${poly([1, a])})(${poly([1, b, c])})`, v: poly([1, a + b, a * b + c, a * c]), w: [poly([1, a + b, a * b, a * c]), poly([1, b, c, a * c]), poly([1, a + b, a * b + c, a + c])], h: '分配律逐項相乘，再合併同類項' }; },
    () => { const a = nz(-6, 6), b = nz(-5, 5), c = ri(-6, 6);
      return { t: `$(${poly([1, a])})(${poly([1, b, c])})$ 展開後 $x$ 項的係數`, v: a * b + c, w: [a * b, a + c, b + c], h: '找出相乘後會得到 $x$ 的兩組乘積' }; },
    () => { const n = ri(3, 9), c = nz(-9, 9), s = pick([1, -1]);
      return { t: `$x^{${n}}${S(c)}$ 除以 $${s === 1 ? 'x-1' : 'x+1'}$ 的餘式`, v: s ** n + c, w: [c, -(s ** n) + c, c + 2], h: `餘式 $=f(${s})$` }; }
  ]);

  /* ================= 3-2 簡單多項式函數及其圖形 ================= */
  const quad = (a, h, k) => poly([a, -2 * a * h, a * h * h + k]);
  facts(6, [
    () => { const a = pick([1, 2, -1, -2, 3]), h = nz(-4, 4), k = ri(-6, 6); return { t: `二次函數 $y=${quad(a, h, k)}$ 的頂點坐標`, v: pt(h, k), w: [pt(-h, k), pt(h, -k), pt(k, h)], h: '配方成 $y=a(x-h)^{2}+k$' }; },
    () => { const a = pick([1, 2, -1, 3]), h = nz(-5, 5), k = ri(-6, 6); return { t: `二次函數 $y=${quad(a, h, k)}$ 的對稱軸`, v: `x=${h}`, w: [`x=${-h}`, `y=${h}`, `x=${2 * h}`], h: '對稱軸 $x=-\\frac{b}{2a}$' }; },
    () => { const a = pick([1, 2, 3]), h = nz(-4, 4), k = ri(-8, 8); return { t: `二次函數 $y=${quad(a, h, k)}$ 的最小值`, v: k, w: [h, -k, k + a], h: '配方後看頂點的 $y$ 坐標' }; },
    () => { const a = pick([-1, -2, -3]), h = nz(-4, 4), k = ri(-3, 9); return { t: `二次函數 $y=${quad(a, h, k)}$ 的最大值`, v: k, w: [h, -k, k - a], h: '開口向下，頂點最高' }; },
    () => { const p = nz(-6, 6), q = nz(-6, 6); if (p === q) fail(); return { t: `$y=${poly([1, -(p + q), p * q])}$ 與 $x$ 軸兩交點的 $x$ 坐標之和`, v: p + q, w: [-(p + q), p * q, p - q], h: '先因式分解求兩個交點' }; },
    () => { const f = [nz(-3, 3), ri(-6, 6), nz(-9, 9)]; return { t: `$y=${poly(f)}$ 的圖形與 $y$ 軸交點的 $y$ 坐標`, v: f[2], w: [f[1], f[0], -f[2]], h: '與 $y$ 軸的交點：令 $x=0$' }; },
    () => { const h = nz(-5, 5), k = nz(-5, 5);
      return { t: `把 $y=x^{2}$ 的圖形向${h > 0 ? '右' : '左'}平移 $${Math.abs(h)}$、向${k > 0 ? '上' : '下'}平移 $${Math.abs(k)}$，得到的函數`, v: `y=(${xm(h)})^{2}${S(k)}`, w: [`y=(${xm(-h)})^{2}${S(k)}`, `y=(${xm(h)})^{2}${S(-k)}`, `y=(${xm(-h)})^{2}${S(-k)}`], h: '向右平移 $h$：$x$ 換成 $x-h$' }; },
    () => { const p = nz(-5, 5), b = ri(-6, 6), m = nz(-4, 4), q = b + m * p;
      return { t: `一次函數的圖形通過 $(0,${b})$ 與 $(${p},${q})$，它的斜率`, v: m, w: [-m, frV(1, m), q - b], h: '斜率 $=\\frac{y_2-y_1}{x_2-x_1}$' }; },
    () => { const h = nz(-4, 4), k = ri(-6, 6); return { t: `二次函數 $y=x^{2}+bx+c$ 的頂點是 $(${h},${k})$，$b+c$ 的值`, v: -2 * h + h * h + k, w: [2 * h + h * h + k, -2 * h + k, h + k], h: '$y=(x-h)^{2}+k$ 展開比較係數' }; },
    () => { const a = pick([1, -1, 2]), h = ri(-3, 3), k = nz(-6, 6), n = (a > 0) === (k < 0) ? 2 : 0;
      return { t: `二次函數 $y=${quad(a, h, k)}$ 的圖形與 $x$ 軸的交點個數`, v: n, w: [2 - n, 1], h: '看頂點在 $x$ 軸的上方或下方，以及開口方向' }; }
  ]);

  /* ================= 3-3 多項式函數的圖形與多項式不等式 ================= */
  const OR = '\\text{ 或 }';
  const fac = a => (a === 0 ? 'x' : `(${xm(a)})`);
  facts(7, [
    () => { const p = ri(-6, 4), q = p + ri(1, 6); return { t: `不等式 $${poly([1, -(p + q), p * q])}<0$ 的解`, v: `${p}<x<${q}`, w: [`x<${p}${OR}x>${q}`, `${-q}<x<${-p}`, `x<${p}`], h: '因式分解後，小於 0 取兩根之間' }; },
    () => { const p = ri(-6, 4), q = p + ri(1, 6); return { t: `不等式 $${poly([1, -(p + q), p * q])}\\ge0$ 的解`, v: `x\\le${p}${OR}x\\ge${q}`, w: [`${p}\\le x\\le${q}`, `x\\le${-q}${OR}x\\ge${-p}`, `x\\ge${q}`], h: '大於等於 0 取兩根之外（含兩根）' }; },
    () => { const p = ri(-6, 4), q = p + ri(1, 7); return { t: `不等式 $${poly([1, -(p + q), p * q])}\\le0$ 的整數解個數`, v: q - p + 1, w: [q - p, q - p - 1, q - p + 2], h: '解是兩根之間（含兩根），再數整數' }; },
    () => { const [a, b, c] = K.sample([-4, -3, -2, -1, 1, 2, 3, 4, 5], 3); return { t: `$y=(${xm(a)})(${xm(b)})(${xm(c)})$ 與 $x$ 軸交點的 $x$ 坐標之和`, v: a + b + c, w: [-(a + b + c), a * b * c, a + b - c], h: '令 $y=0$' }; },
    () => { const [a, b, c] = K.sample([-4, -3, -2, -1, 0, 1, 2, 3, 4], 3).sort((x, y) => x - y);
      return { t: `不等式 $${fac(a)}${fac(b)}${fac(c)}>0$ 的解`, v: `${a}<x<${b}${OR}x>${c}`, w: [`x<${a}${OR}${b}<x<${c}`, `${a}<x<${c}`, `x>${c}`], h: '畫數線，最右邊一段為正，往左正負交替' }; },
    () => { const a = pick([1, 2, -1]), h = nz(-4, 4), k = ri(-5, 5); return { t: `$y=${a === 1 ? '' : a === -1 ? '-' : a}(${xm(h)})^{3}${k ? S(k) : ''}$ 圖形的對稱中心`, v: pt(h, k), w: [pt(-h, k), pt(h, -k), pt(k, h)], h: '$y=a(x-h)^{3}+k$ 的對稱中心是 $(h,k)$' }; },
    () => { const k = ri(2, 9); return { t: `不等式 $x^{2}-${k * k}<0$ 的整數解個數`, v: 2 * k - 1, w: [2 * k + 1, 2 * k, k], h: `$-${k}<x<${k}$` }; },
    () => { const f = [nz(-2, 2), ri(-4, 4), ri(-5, 5), nz(-9, 9)]; return { t: `$y=${poly(f)}$ 的圖形與 $y$ 軸交點的 $y$ 坐標`, v: f[3], w: [f[0], -f[3], f[2]], h: '令 $x=0$' }; },
    () => { const a = ri(-4, 4), b = ri(-4, 4); if (a === b) fail();
      return { t: `不等式 $(${xm(a)})^{2}(${xm(b)})<0$ 的解`, v: a < b ? `x<${b}\\text{ 且 }x\\ne${a}` : `x<${b}`, w: [`x<${b}`, `x>${b}`, `x<${a}`, `x<${b}\\text{ 且 }x\\ne${a}`], h: '$(x-a)^{2}\\ge0$，只有 $x=a$ 時為 0' }; },
    () => { const h = nz(-3, 3), k = nz(-5, 5); return { t: `把 $y=x^{3}$ 的圖形向${h > 0 ? '右' : '左'}平移 $${Math.abs(h)}$、向${k > 0 ? '上' : '下'}平移 $${Math.abs(k)}$，與 $y$ 軸交點的 $y$ 坐標`, v: -(h ** 3) + k, w: [h ** 3 + k, -(h ** 3) - k, k], h: `新函數 $y=(${xm(h)})^{3}${S(k)}$，令 $x=0$` }; }
  ]);

  /* ================= 4-1 直線方程式及其圖形 ================= */
  const line = (a, b, c) => `${poly([a, 0])}${b > 0 ? '+' : '-'}${Math.abs(b) === 1 ? '' : Math.abs(b)}y=${c}`;
  facts(8, [
    () => { const x1 = ri(-5, 5), y1 = ri(-5, 5), dx = nz(-6, 6), dy = ri(-6, 6); return { t: `通過 $${pt(x1, y1)}$、$${pt(x1 + dx, y1 + dy)}$ 的直線斜率`, v: frV(dy, dx), w: [dy ? frV(dx, dy) : null, frV(-dy, dx), frV(dy + 1, dx), dy ? frV(-dx, dy) : null], h: '斜率 $=\\frac{y_2-y_1}{x_2-x_1}$' }; },
    () => { const a = nz(-6, 6), b = nz(-6, 6), c = ri(-9, 9); return { q: line(a, b, c), lab: '斜率', v: frV(-a, b), w: [frV(a, b), frV(-b, a), frV(b, a)], h: '$ax+by=c$ 的斜率是 $-\\frac{a}{b}$' }; },
    () => { const a = nz(-6, 6), b = nz(-6, 6), c = nz(-12, 12); return { t: `直線 $${line(a, b, c)}$ 的 $x$ 截距`, v: frV(c, a), w: [frV(c, b), frV(-c, a), frV(a, c)], h: '令 $y=0$' }; },
    () => { const a = nz(-6, 6), b = nz(-6, 6), c = nz(-12, 12); return { t: `直線 $${line(a, b, c)}$ 的 $y$ 截距`, v: frV(c, b), w: [frV(c, a), frV(-c, b), frV(b, c)], h: '令 $x=0$' }; },
    () => { const x0 = ri(-4, 4), y0 = ri(-5, 5), m = nz(-4, 4), b = y0 - m * x0;
      return { t: `通過 $${pt(x0, y0)}$、斜率 $${m}$ 的直線方程式`, v: `y=${poly([m, b])}`, w: [`y=${poly([m, y0 + m * x0])}`, `y=${poly([-m, y0 + m * x0])}`, `y=${poly([m, x0 - m * y0])}`], h: '點斜式：$y-y_0=m(x-x_0)$' }; },
    () => { const m = nz(-5, 5), b = ri(-6, 6), x = nz(-4, 4); return { t: `直線 $y=${poly([m, b])}$ 通過點 $(${x},k)$，$k$ 的值`, v: m * x + b, w: [m * x - b, m + b * x, -m * x + b], h: `把 $x=${x}$ 代入` }; },
    () => { const a = nz(-6, 6), b = nz(-6, 6); return { t: `$x$ 截距為 $${a}$、$y$ 截距為 $${b}$ 的直線斜率`, v: frV(-b, a), w: [frV(b, a), frV(-a, b), frV(a, b)], h: '直線通過 $(a,0)$ 與 $(0,b)$' }; },
    () => { const m = nz(-5, 5), b = ri(-6, 6); return { t: `與直線 $y=${poly([m, b])}$ 平行的直線斜率`, v: m, w: [-m, frV(-1, m), frV(1, m)], h: '平行的直線斜率相等' }; },
    () => { const m = nz(-5, 5), b = ri(-6, 6); return { t: `與直線 $y=${poly([m, b])}$ 垂直的直線斜率`, v: frV(-1, m), w: [m, -m, frV(1, m)], h: '互相垂直的兩直線斜率相乘為 $-1$' }; },
    () => { const a = nz(-4, 4), b = nz(-4, 4), c = nz(-12, 12); return { t: `直線 $${line(a, b, c)}$ 與兩坐標軸圍成的三角形面積`, v: frV(c * c, Math.abs(2 * a * b)), w: [frV(c * c, Math.abs(a * b)), frV(Math.abs(c), 2), frV(Math.abs(c * (a + b)), 2)], h: '先求 $x$ 截距、$y$ 截距，面積 $=\\frac12|x\\text{ 截距}\\times y\\text{ 截距}|$' }; }
  ]);

  /* ================= 4-2 直線方程式的應用 ================= */
  const gen0 = (a, b, c) => `${poly([a, 0])}${b > 0 ? '+' : '-'}${Math.abs(b) === 1 ? '' : Math.abs(b)}y${c ? S(c) : ''}=0`;
  facts(9, [
    () => { const [p, q, h] = pick(TRI), a = p * pick([1, -1]), b = q, x0 = ri(-4, 4), y0 = ri(-4, 4), c = ri(-15, 15), d = Math.abs(a * x0 + b * y0 + c); if (!d) fail();
      return { t: `點 $${pt(x0, y0)}$ 到直線 $${gen0(a, b, c)}$ 的距離`, v: frV(d, h), w: [d, frV(d, h * h), frV(Math.abs(a * x0 + b * y0), h)], h: '點到直線距離 $=\\frac{|ax_0+by_0+c|}{\\sqrt{a^{2}+b^{2}}}$' }; },
    () => { const [p, q, h] = pick(TRI), c1 = ri(-12, 12), c2 = ri(-12, 12); if (c1 === c2) fail();
      return { t: `兩平行線 $${gen0(p, q, c1)}$ 與 $${gen0(p, q, c2)}$ 的距離`, v: frV(Math.abs(c1 - c2), h), w: [Math.abs(c1 - c2), frV(Math.abs(c1 + c2), h), frV(Math.abs(c1 - c2), h * h)], h: '平行線距離 $=\\frac{|c_1-c_2|}{\\sqrt{a^{2}+b^{2}}}$' }; },
    () => { const x0 = ri(-4, 4), y0 = ri(-5, 5), m1 = nz(-3, 3), m2 = nz(-3, 3); if (m1 === m2) fail();
      return { t: `直線 $y=${poly([m1, y0 - m1 * x0])}$ 與 $y=${poly([m2, y0 - m2 * x0])}$ 的交點`, v: pt(x0, y0), w: [pt(y0, x0), pt(-x0, y0), pt(x0, -y0)], h: '解聯立方程式' }; },
    () => { const x = nz(-6, 6), y = nz(-6, 6); if (Math.abs(x) === Math.abs(y)) fail(); const k = ri(0, 3), name = ['$x$ 軸', '$y$ 軸', '原點', '直線 $y=x$'][k], v = [pt(x, -y), pt(-x, y), pt(-x, -y), pt(y, x)][k];
      return { t: `點 $${pt(x, y)}$ 關於${name}的對稱點`, v, w: [pt(x, -y), pt(-x, y), pt(-x, -y), pt(y, x), pt(-y, -x)], h: '畫圖看看對稱點在哪裡' }; },
    () => { const a = nz(-5, 5), b = nz(-5, 5), m = ri(2, 4); return { t: `直線 $${line(a, b, 1)}$ 與 $kx${b * m > 0 ? '+' : ''}${b * m}y=7$ 平行，$k$ 的值`, v: a * m, w: [-a * m, b * m, a], h: '平行：$x$、$y$ 的係數成比例' }; },
    () => { const a = nz(-5, 5), b = nz(-5, 5), m = nz(-3, 3); return { t: `直線 $${line(a, b, 1)}$ 與 $${poly([b * m, 0])}+ky=5$ 垂直，$k$ 的值`, v: -a * m, w: [a * m, b * m, -b * m], h: '$a_1x+b_1y=c_1$ 與 $a_2x+b_2y=c_2$ 垂直 $\\Leftrightarrow a_1a_2+b_1b_2=0$' }; },
    () => { const x1 = ri(-5, 5), y1 = ri(-5, 5), dx = nz(-6, 6), dy = nz(-6, 6); return { t: `$A${pt(x1, y1)}$、$B${pt(x1 + dx, y1 + dy)}$，線段 $\\overline{AB}$ 的垂直平分線斜率`, v: frV(-dx, dy), w: [frV(dy, dx), frV(dx, dy), frV(-dy, dx)], h: '垂直平分線和 $\\overline{AB}$ 垂直' }; },
    () => { const x0 = ri(-6, 6), y0 = ri(-6, 6), k = ri(-6, 6), vert = K.chance(0.5), d = Math.abs(vert ? x0 - k : y0 - k); if (!d) fail();
      return { t: `點 $${pt(x0, y0)}$ 到直線 $${vert ? 'x' : 'y'}=${k}$ 的距離`, v: d, w: [Math.abs(vert ? y0 - k : x0 - k), Math.abs(vert ? x0 + k : y0 + k), d + 1], h: vert ? '鉛直線：看 $x$ 坐標的差' : '水平線：看 $y$ 坐標的差' }; },
    () => { const m = nz(-4, 4), b1 = ri(-6, 6), x0 = ri(-4, 4), y0 = ri(-6, 6), b = y0 - m * x0; if (b === b1) fail();
      return { t: `通過 $${pt(x0, y0)}$ 且與 $y=${poly([m, b1])}$ 平行的直線，$y$ 截距`, v: b, w: [b1, y0 + m * x0, -b], h: '平行：斜率相同，再代入點' }; }
  ]);

  /* ================= 4-3 圓與直線的關係 ================= */
  const circ = (h, k, r2) => `(${xm(h)})^{2}+(${xm(k, 'y')})^{2}=${r2}`;
  const circG = (h, k, r) => { const D = -2 * h, E = -2 * k, F = h * h + k * k - r * r; return `x^{2}+y^{2}${D ? S(D) + 'x' : ''}${E ? S(E) + 'y' : ''}${F ? S(F) : ''}=0`; };
  facts(10, [
    () => { const h = nz(-6, 6), k = nz(-6, 6), r = ri(1, 9); return { t: `圓 $${circ(h, k, r * r)}$ 的圓心`, v: pt(h, k), w: [pt(-h, -k), pt(-h, k), pt(k, h)], h: '$(x-h)^{2}+(y-k)^{2}=r^{2}$ 的圓心是 $(h,k)$' }; },
    () => { const h = nz(-6, 6), k = nz(-6, 6), r = ri(2, 9); return { t: `圓 $${circ(h, k, r * r)}$ 的半徑`, v: r, w: [r * r, 2 * r, r + 1], h: '等號右邊是半徑的平方' }; },
    () => { const h = nz(-5, 5), k = nz(-5, 5), r = ri(1, 7); return { t: `圓 $${circG(h, k, r)}$ 的圓心`, v: pt(h, k), w: [pt(-h, -k), pt(-2 * h, -2 * k), pt(2 * h, 2 * k)], h: '配方：$x^{2}+Dx=(x+\\frac{D}{2})^{2}-\\frac{D^{2}}{4}$' }; },
    () => { const h = nz(-5, 5), k = nz(-5, 5), r = ri(2, 8); return { t: `圓 $${circG(h, k, r)}$ 的半徑`, v: r, w: [r * r, r + 1, Math.abs(h) + Math.abs(k)], h: '配方成標準式，再看等號右邊' }; },
    () => { const [p, q, hh] = pick(TRI), h = ri(-3, 3), k = ri(-3, 3), r = ri(1, 6), dd = ri(0, 8), c = dd * hh - p * h - q * k, n = dd < r ? 2 : dd === r ? 1 : 0;
      return { t: `圓 $${circ(h, k, r * r)}$ 與直線 $${gen0(p, q, c)}$ 的交點個數`, v: n, w: [0, 1, 2], h: '比較圓心到直線的距離和半徑' }; },
    () => { const [p, q, r] = pick(TRI), a = p * pick([1, -1]), b = q * pick([1, -1]);
      return { t: `圓 $x^{2}+y^{2}=${r * r}$ 在點 $${pt(a, b)}$ 的切線方程式`, v: `${poly([a, 0])}${S(b)}y=${r * r}`, w: [`${poly([b, 0])}${S(a)}y=${r * r}`, `${poly([a, 0])}${S(-b)}y=${r * r}`, `${poly([a, 0])}${S(b)}y=${r}`], h: '圓 $x^{2}+y^{2}=r^{2}$ 在 $(x_0,y_0)$ 的切線：$x_0x+y_0y=r^{2}$' }; },
    () => { const [p, q, d] = pick(TRI), [L, r] = K.chance(0.5) ? [p, q] : [q, p], [x, y] = pick([[d, 0], [0, d], [p, q], [q, p]]).map(t => t * pick([1, -1]));
      return { t: `點 $${pt(x, y)}$ 到圓 $x^{2}+y^{2}=${r * r}$ 的切線段長`, v: L, w: [L * L, d, d - r, L + r], h: '切線段長 $=\\sqrt{(\\text{點到圓心距離})^{2}-r^{2}}$' }; },
    () => { const x1 = ri(-6, 6), y1 = ri(-6, 6), x2 = x1 + 2 * nz(-4, 4), y2 = y1 + 2 * ri(-4, 4);
      return { t: `以 $A${pt(x1, y1)}$、$B${pt(x2, y2)}$ 為直徑兩端點的圓，圓心`, v: pt((x1 + x2) / 2, (y1 + y2) / 2), w: [pt((x2 - x1) / 2, (y2 - y1) / 2), pt(x1 + x2, y1 + y2), pt((x1 - x2) / 2, (y1 - y2) / 2)], h: '圓心是直徑的中點' }; },
    () => { const [p, q, h] = pick(TRI), x1 = ri(-5, 5), y1 = ri(-5, 5), sx = pick([2, -2]), sy = pick([2, -2]);
      return { t: `以 $A${pt(x1, y1)}$、$B${pt(x1 + sx * p, y1 + sy * q)}$ 為直徑兩端點的圓，半徑`, v: h, w: [2 * h, h * h, p + q], h: '半徑是直徑長的一半' }; },
    () => { const h = ri(-6, 6), k = nz(-6, 6), r = ri(1, 7), n = Math.abs(k) < r ? 2 : Math.abs(k) === r ? 1 : 0;
      return { t: `圓 $${circ(h, k, r * r)}$ 與 $x$ 軸的交點個數`, v: n, w: [0, 1, 2], h: '比較圓心到 $x$ 軸的距離和半徑' }; }
  ]);
})(window.LG);
