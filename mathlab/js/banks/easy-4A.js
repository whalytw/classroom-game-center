/* 選修數學甲(上)（三上）：簡單等級的數字變化題（2026-12）
   每個事實樣板會自動變成是非、單選、配對（純算式才有）、數值（答案是正整數才有）四種題目，寫法見 js/easy-kit.js。
   必須在 4B.js 之前載入：選修乙版用 copy() 沿用時會一起沿用；{ onlyA: true } 的樣板（反函數、一次近似、黎曼和、旋轉體體積）只有甲版教，乙版不沿用。 */
'use strict';
(function (LG) {
  const { add } = LG.bank.forBook('4A');
  const K = LG.genKit;
  const { ri, nz, pick, frV, poly, xm, fail, gcd } = K;
  const PI = c => c === 1 ? '\\pi' : `${c}\\pi`;
  const facts = (u, list, tag) => LG.easyKit.facts(add, u, list, tag);
  const A = { onlyA: true };
  const S = n => (n < 0 ? `${n}` : `+${n}`);
  const co = (c, s) => (c === 1 ? s : c === -1 ? '-' + s : c + s);
  const LIM = '\\lim\\limits_{n\\to\\infty}';
  const der = f => f.slice(0, -1).map((c, i) => c * (f.length - 1 - i));            // 多項式微分（係數由高次到常數）
  const at = (f, x) => K.polyAt(f, x);
  /* 多項式的定積分：分母取 60 的倍數再約分，回傳 [分子, 分母] */
  const integ = (f, a, b) => { const n = f.length - 1; let num = 0; const D = 60; f.forEach((c, i) => { const p = n - i + 1; num += c * (b ** p - a ** p) * D / p; }); return K.red(Math.round(num), D); };

  /* ================= 1-1 數列及其極限 ================= */
  facts(1, [
    () => { const a = nz(-6, 6), b = ri(-9, 9), c = nz(-6, 6), d = ri(-9, 9); return { q: `${LIM}\\dfrac{${poly([a, b], 'n')}}{${poly([c, d], 'n')}}`, v: frV(a, c), w: [frV(b, d || 1), frV(c, a), '0'], h: '分子分母同除以 $n$' }; },
    () => { const a = nz(-6, 6), c = nz(-6, 6); return { q: `${LIM}\\dfrac{${poly([a, ri(-5, 5), ri(-9, 9)], 'n')}}{${poly([c, ri(-5, 5), nz(-9, 9)], 'n')}}`, v: frV(a, c), w: [frV(c, a), '0', `${a}`], h: '分子分母同除以 $n^{2}$' }; },
    () => { const a = nz(-6, 6), c = nz(1, 6); return { q: `${LIM}\\dfrac{${poly([a, ri(-5, 5)], 'n')}}{${poly([c, ri(-5, 5), nz(-9, 9)], 'n')}}`, v: '0', w: [frV(a, c), '1', `${a}`], h: '分母的次數比分子高' }; },
    () => { const c = nz(-6, 6), p = nz(-4, 4), q = ri(2, 6); if (Math.abs(p) >= q) fail(); return { q: `${LIM}\\left(${c}+\\left(${frV(p, q).replace(/^(-?)(\d+)\/(\d+)$/, '$1\\frac{$2}{$3}')}\\right)^{n}\\right)`, v: c, w: [c + 1, '0', frV(p, q)], h: '$|r|<1$ 時 $r^{n}\\to0$' }; },
    () => { const a = ri(-9, 9), d = nz(-6, 6), n = ri(5, 30); return { t: `首項 $${a}$、公差 $${d}$ 的等差數列，第 $${n}$ 項`, v: a + (n - 1) * d, w: [a + n * d, a * d * n > 999 ? a + (n - 2) * d : a + (n + 1) * d, a + (n - 1) * (d + 1)], h: '$a_n=a_1+(n-1)d$' }; },
    () => { const a = nz(-5, 5), r = pick([2, 3, -2, -3]), n = ri(3, 6); if (Math.abs(a * r ** (n - 1)) > 999) fail(); return { t: `首項 $${a}$、公比 $${r}$ 的等比數列，第 $${n}$ 項`, v: a * r ** (n - 1), w: [a * r ** n, a * r * (n - 1), -a * r ** (n - 1)], h: '$a_n=a_1r^{n-1}$' }; },
    () => { const p = nz(-5, 5), q = ri(-6, 6), n = ri(3, 12); return { q: `\\sum_{k=1}^{${n}}(${poly([p, q], 'k')})`, v: p * n * (n + 1) / 2 + q * n, w: [p * n * (n + 1) / 2 + q, p * n * n + q * n, p * n * (n - 1) / 2 + q * n], h: '$\\sum\\limits_{k=1}^{n}k=\\frac{n(n+1)}{2}$' }; },
    () => { const n = ri(3, 12); return { q: `\\sum_{k=1}^{${n}}k^{2}`, v: n * (n + 1) * (2 * n + 1) / 6, w: [(n * (n + 1) / 2) ** 2, n * (n + 1) / 2, n * n * (n + 1) / 2], h: '$\\sum\\limits_{k=1}^{n}k^{2}=\\frac{n(n+1)(2n+1)}{6}$' }; },
    () => { const a = ri(3, 7), b = ri(2, a - 1); return { q: `${LIM}\\dfrac{${a}^{n+1}+${b}^{n}}{${a}^{n}-${b}^{n}}`, v: a, w: [b, frV(a, b), '1', '0'], h: `分子分母同除以 $${a}^{n}$` }; },
    () => { const k = ri(1, 8); return { q: `${LIM}\\left(\\sqrt{n^{2}+${2 * k}n}-n\\right)`, v: k, w: [2 * k, '0', k * k], h: '分子有理化' }; }
  ]);

  /* ================= 1-2 無窮等比級數 ================= */
  const R = () => { const q = ri(2, 6), p = nz(-(q - 1), q - 1); return [p, q]; };
  const fT = (p, q) => frV(p, q).replace(/^(-?)(\d+)\/(\d+)$/, '$1\\frac{$2}{$3}');
  facts(2, [
    () => { const a = nz(-9, 9), [p, q] = R(); return { q: `\\sum_{n=1}^{\\infty}${a}\\left(${fT(p, q)}\\right)^{n-1}`, v: frV(a * q, q - p), w: [frV(a * q, q + p), frV(a, q - p), frV(a * p, q - p)], h: '$\\frac{a}{1-r}$' }; },
    () => { const m = ri(2, 5), a = m * m * pick([1, 2, 3]); return { t: `無窮等比級數 $${a}+${a / m}+${a / m / m}+\\cdots$ 的和`, v: frV(a * m, m - 1), w: [frV(a * m, m + 1), a + a / m + a / m / m, frV(a, m - 1)], h: `公比 $\\frac{1}{${m}}$，和 $=\\frac{a}{1-r}$` }; },
    () => { const a = nz(-12, 12), [p, q] = R(); return { t: `首項 $${a}$、公比 $${fT(p, q)}$ 的無窮等比級數和`, v: frV(a * q, q - p), w: [frV(a * q, q + p), frV(a * p, q - p), frV(a, 1 - p / q > 0 ? q : 1)], h: '$|r|<1$ 時，和 $=\\frac{a}{1-r}$' }; },
    () => { const k = ri(2, 9); return { t: `無窮等比級數 $\\sum\\limits_{n=1}^{\\infty}\\left(\\frac{x}{${k}}\\right)^{n}$ 收斂，$x$ 的範圍`, v: `-${k}<x<${k}`, w: [`-${k}\\le x\\le${k}`, `0<x<${k}`, `-1<x<1`], h: '公比的絕對值要小於 1' }; },
    () => { const S0 = ri(2, 12), [p, q] = R(), a = S0 * (q - p); if (a > 99) fail(); return { t: `無窮等比級數的和為 $${S0 * q}$、首項為 $${a}$，公比`, v: frV(p, q), w: [frV(-p, q), frV(q - p, q), frV(a, S0 * q)], h: '$S=\\frac{a}{1-r}$，解出 $r$' }; },
    () => { const m = ri(2, 9), c = ri(1, 9); return { q: `\\sum_{n=1}^{\\infty}\\dfrac{${c}}{${m}^{n}}`, v: frV(c, m - 1), w: [frV(c, m), frV(c * m, m - 1), frV(c, m + 1)], h: `首項 $\\frac{${c}}{${m}}$、公比 $\\frac{1}{${m}}$` }; },
    () => { const m = ri(2, 6), k = ri(2, 6), p = ri(1, 6), q = ri(1, 6); if (m === k) fail(); return { q: `\\sum_{n=1}^{\\infty}\\left(\\dfrac{${p}}{${m}^{n}}+\\dfrac{${q}}{${k}^{n}}\\right)`, v: frV(p * (k - 1) + q * (m - 1), (m - 1) * (k - 1)), w: [frV(p + q, m + k - 2), frV(p * k + q * m, m * k), frV(p + q, (m - 1) * (k - 1))], h: '拆成兩個無窮等比級數相加' }; },
    () => { const [p, q] = pick([[1, 2], [1, 3], [2, 3], [3, 4], [1, 4], [2, 5], [3, 5]]), h = q * ri(1, 6); return { t: `球從 $${h}$ 公尺高處落下，每次反彈的高度是前一次的 $\\frac{${p}}{${q}}$，到靜止時經過的總距離（公尺）`, v: frV(h * (q + p), q - p), w: [frV(h * q, q - p), frV(h * p, q - p), frV(h * (q + p), q)], h: '落下 $h$，之後每次彈起又落下，走 2 倍的反彈高度' }; }
  ]);

  /* ================= 1-3 函數 ================= */
  facts(3, [
    () => { const f = [nz(-3, 3), ri(-5, 5), ri(-6, 6)], g = [nz(-3, 3), ri(-5, 5)], t = ri(-3, 3), gt = at(g, t); return { t: `$f(x)=${poly(f)}$，$g(x)=${poly(g)}$，$f(g(${t}))$ 的值`, v: at(f, gt), w: [at(g, at(f, t)), at(f, t) * gt, at(f, t) + gt], h: `先算 $g(${t})=${gt}$` }; },
    () => { const a = nz(-4, 4), b = ri(-6, 6), c = nz(-4, 4), d = ri(-6, 6); return { t: `$f(x)=${poly([a, b])}$，$g(x)=${poly([c, d])}$，$f(g(x))$`, v: poly([a * c, a * d + b]), w: [poly([a * c, c * b + d]), poly([a * c, b * d]), poly([a + c, b + d])], h: '把 $g(x)$ 代入 $f$ 的 $x$' }; },
    [() => { const a = nz(-5, 5), b = nz(-6, 6), F = (num, d) => d < 0 ? `-\\frac{${num}}{${-d}}` : `\\frac{${num}}{${d}}`; return { t: `$f(x)=${poly([a, b])}$ 的反函數 $f^{-1}(x)$`, v: Math.abs(a) === 1 ? poly([a, -a * b]) : F(poly([1, -b]), a), w: [Math.abs(a) === 1 ? poly([a, a * b]) : F(poly([1, b]), a), poly([a, -b]), `\\frac{1}{${poly([a, b])}}`], h: '令 $y=f(x)$，解出 $x$，再把 $x$、$y$ 互換' }; }, A],
    () => { const a = nz(-4, 4), b = ri(-9, 9); return { t: `$f(x)=\\sqrt{${poly([a, b])}}$ 的定義域`, v: a > 0 ? `x\\ge${frV(-b, a).replace(/^(-?)(\d+)\/(\d+)$/, '$1\\frac{$2}{$3}')}` : `x\\le${frV(-b, a).replace(/^(-?)(\d+)\/(\d+)$/, '$1\\frac{$2}{$3}')}`, w: [a > 0 ? `x\\le${fT(-b, a)}` : `x\\ge${fT(-b, a)}`, `x\\ge${fT(b, a)}`, `x>${fT(-b, a)}`], h: '根號內要大於或等於 0' }; },
    () => { const a = nz(-7, 7), c = nz(-5, 5); return { t: `$f(x)=\\dfrac{${c}}{${xm(a)}}$ 的定義域`, v: `x\\ne${a}`, w: [`x\\ne${-a}`, `x>${a}`, `x\\ne${c}`], h: '分母不能為 0' }; },
    () => { const a = ri(1, 4), f = [nz(-3, 3), ri(-4, 4), ri(-5, 5), ri(-6, 6)]; return { t: `$f(x)=${poly(f)}$，$f(${a})+f(${-a})$ 的值`, v: at(f, a) + at(f, -a), w: [2 * at(f, a), 0, at(f, a) - at(f, -a)], h: '分別代入再相加（奇次項會抵消）' }; },
    [() => { const a = nz(-5, 5), b = ri(-6, 6), x = ri(-5, 5), y = a * x + b; return { t: `$f(x)=${poly([a, b])}$，$f^{-1}(${y})$ 的值`, v: x, w: [a * y + b, y, -x], h: '$f^{-1}(y)=x\\Leftrightarrow f(x)=y$' }; }, A],
    () => { const a = ri(-6, 6), b = ri(-6, 6); return { t: `$f(x)=|${xm(a)}|${b ? S(b) : ''}$ 的最小值`, v: b, w: [a, b - a, a + b], h: '絕對值最小是 0' }; },
    () => { const f = [nz(-3, 3), ri(-4, 4)], t = ri(-3, 3); return { t: `$f(x)=${poly(f)}$，$f(f(${t}))$ 的值`, v: at(f, at(f, t)), w: [at(f, t) ** 2, at(f, t), 2 * at(f, t)], h: `先算 $f(${t})=${at(f, t)}$` }; }
  ]);

  /* ================= 1-4 函數的極限 ================= */
  const LX = a => `\\lim\\limits_{x\\to${a}}`;
  facts(4, [
    () => { const f = [nz(-3, 3), ri(-5, 5), ri(-6, 6)], a = ri(-3, 3); return { q: `${LX(a)}(${poly(f)})`, v: at(f, a), w: [at(f, -a), f[2], at(f, a) + 1], h: '多項式函數：直接代入' }; },
    () => { const a = nz(-7, 7); return { q: `${LX(a)}\\dfrac{x^{2}-${a * a}}{${xm(a)}}`, v: 2 * a, w: [a, '0', a * a], h: '先因式分解再約分' }; },
    () => { const a = nz(-5, 5), b = ri(-5, 5); if (a === b) fail(); return { q: `${LX(a)}\\dfrac{${poly([1, -(a + b), a * b])}}{${xm(a)}}`, v: a - b, w: [a + b, b - a, '0'], h: '分子因式分解，約去 $x' + (a > 0 ? '-' : '+') + Math.abs(a) + '$' }; },
    () => { const p = nz(-6, 6), q = nz(-6, 6); return { q: `\\lim\\limits_{x\\to\\infty}\\dfrac{${poly([p, ri(-5, 5), ri(-5, 5)])}}{${poly([q, ri(-5, 5), nz(-5, 5)])}}`, v: frV(p, q), w: [frV(q, p), '0', `${p}`], h: '分子分母同除以 $x^{2}$' }; },
    () => { const k = ri(1, 6); return { q: `${LX(k * k)}\\dfrac{\\sqrt{x}-${k}}{${xm(k * k)}}`, v: frV(1, 2 * k), w: [frV(1, k), '0', frV(1, 2 * k * k)], h: '分子有理化，或把分母寫成 $(\\sqrt{x}-' + k + ')(\\sqrt{x}+' + k + ')$' }; },
    () => { const k = nz(-6, 6); return { q: `\\lim\\limits_{h\\to0}\\dfrac{(${k}+h)^{2}-${k * k}}{h}`.replace('(-', '(-'), v: 2 * k, w: [k, k * k, '0'], h: '展開後約去 $h$' }; },
    () => { const a = nz(-4, 4); return { q: `${LX(a)}\\dfrac{x^{3}${a ** 3 < 0 ? '+' : '-'}${Math.abs(a ** 3)}}{${xm(a)}}`, v: 3 * a * a, w: [a * a, 3 * a, a ** 3], h: '$x^{3}-a^{3}=(x-a)(x^{2}+ax+a^{2})$' }; },
    () => { const a = ri(-4, 4), b = nz(-4, 4), k = b * a - a; return { t: `$f(x)=\\begin{cases}x+k,&x<${a}\\\\${co(b, 'x')},&x\\ge${a}\\end{cases}$ 在 $x=${a}$ 連續，$k$ 的值`, v: k, w: [-k, b * a, b * a + a], h: `左極限 $=$ 右極限 $=f(${a})$` }; }
  ]);

  /* ================= 2-1 微分的概念與性質 ================= */
  const P3 = () => [nz(-3, 3), ri(-5, 5), ri(-6, 6), ri(-9, 9)];
  facts(5, [
    () => { const f = P3(); return { q: `\\dfrac{d}{dx}\\left(${poly(f)}\\right)`, v: poly(der(f)), w: [poly([f[0], f[1], f[2]]), poly([3 * f[0], f[1], f[2]]), poly([3 * f[0], 2 * f[1], f[2], f[3]])], h: '$(x^{n})\'=nx^{n-1}$' }; },
    () => { const f = P3(), a = ri(-3, 3); return { t: `$f(x)=${poly(f)}$，$f'(${a})$ 的值`, v: at(der(f), a), w: [at(f, a), at(der(f), -a), at(der(f), a) + f[2]], h: '先求導函數再代入' }; },
    () => { const f = [nz(-2, 2), ri(-4, 4), ri(-5, 5)], a = ri(-3, 3); return { t: `$y=${poly(f)}$ 在 $x=${a}$ 處的切線斜率`, v: at(der(f), a), w: [at(f, a), at(der(f), -a), 2 * a], h: '切線斜率 $=f\'(a)$' }; },
    () => { const f = [nz(-2, 2), ri(-4, 4), ri(-5, 5)], a = ri(-3, 3), m = at(der(f), a), y0 = at(f, a);
      return { t: `$y=${poly(f)}$ 在點 $(${a},${y0})$ 的切線方程式`, v: `y=${poly([m, y0 - m * a])}`, w: [`y=${poly([m, y0 + m * a])}`, `y=${poly([-m, y0 + m * a])}`, `y=${poly([y0, m])}`], h: '點斜式：$y-f(a)=f\'(a)(x-a)$' }; },
    () => { const a = nz(-6, 6), n = ri(2, 7); return { q: `\\dfrac{d}{dx}\\left(${co(a, `x^{${n}}`)}\\right)`, v: poly([a * n].concat(Array(n - 1).fill(0))), w: [poly([a].concat(Array(n - 1).fill(0))), poly([a * n].concat(Array(n).fill(0))), poly([a * (n - 1)].concat(Array(n - 1).fill(0)))], h: '$(ax^{n})\'=anx^{n-1}$' }; },
    () => { const a = nz(-4, 4), b = ri(-5, 5), c = nz(-4, 4), d = ri(-5, 5), t = ri(-3, 3); return { t: `$f(x)=(${poly([a, b])})(${poly([c, d])})$，$f'(${t})$ 的值`, v: 2 * a * c * t + a * d + b * c, w: [a * c, (a * t + b) * (c * t + d), a * c * t + a * d + b * c], h: '展開後再微分，或用乘法規則' }; },
    () => { const a = nz(-6, 6); return { q: `\\lim\\limits_{h\\to0}\\dfrac{(${a}+h)^{2}-(${a})^{2}}{h}`, v: 2 * a, w: [a, a * a, '0'], h: '這是 $f(x)=x^{2}$ 在 $x=' + a + '$ 的導數' }; },
    () => { const f = P3(); return { t: `$f(x)=${poly(f)}$，$f'(0)$ 的值`, v: f[2], w: [f[3], f[1], 2 * f[1]], h: '導函數的常數項' }; }
  ]);

  /* ================= 2-2 微分的應用 ================= */
  facts(6, [
    () => { const p = ri(1, 4), c = ri(-9, 9); return { t: `$f(x)=x^{3}-${3 * p * p}x${c ? S(c) : ''}$ 的極大值`, v: 2 * p ** 3 + c, w: [-2 * p ** 3 + c, c, p ** 3 + c], h: `$f'(x)=3x^{2}-${3 * p * p}=0$，$x=\\pm${p}$` }; },
    () => { const p = ri(1, 4), c = ri(-9, 9); return { t: `$f(x)=x^{3}-${3 * p * p}x${c ? S(c) : ''}$ 的極小值`, v: -2 * p ** 3 + c, w: [2 * p ** 3 + c, c, -(p ** 3) + c], h: `$f'(x)=0$ 的 $x=\\pm${p}$，在 $x=${p}$ 有極小` }; },
    () => { const p = ri(1, 5); return { t: `$f(x)=x^{3}-${3 * p * p}x$ 的遞減區間`, v: `-${p}\\le x\\le${p}`, w: [`x\\le-${p}\\text{ 或 }x\\ge${p}`, `0\\le x\\le${p}`, `-${3 * p * p}\\le x\\le${3 * p * p}`], h: '$f\'(x)\\le0$ 的範圍' }; },
    () => { const a = pick([1, -1, 2]), h = ri(-3, 3), b = -3 * a * h, c = ri(-6, 6), d = ri(-6, 6); return { t: `$f(x)=${poly([a, b, c, d])}$ 圖形反曲點的 $x$ 坐標`, v: h, w: [-h, 2 * h, frV(-b, a)], h: '$f\'\'(x)=0$ 且左右變號' }; },
    () => { const f = P3(), t = ri(-3, 3); return { t: `$f(x)=${poly(f)}$，$f''(${t})$ 的值`, v: 6 * f[0] * t + 2 * f[1], w: [3 * f[0] * t * t + 2 * f[1] * t + f[2], 6 * f[0] * t, 3 * f[0] * t + f[1]], h: '微分兩次再代入' }; },
    [() => { const a = ri(2, 9), d = pick([1, 2, 3]), x = a + d / 10, v = (a * a + 2 * a * d / 10).toFixed(1); return { t: `用 $f(x)=x^{2}$ 在 $x=${a}$ 的切線（一次估計）估計 $${x.toFixed(1)}^{2}$`, v, w: [(x * x).toFixed(2), (a * a + a * d / 10).toFixed(1), (a * a + d / 10).toFixed(1)], h: `$f(${a}+h)\\approx f(${a})+f'(${a})h$` }; }, A],
    () => { const p = ri(1, 3); return { t: `$f(x)=x^{3}-${3 * p}x^{2}$ 的極小值`, v: -4 * p ** 3, w: [0, 4 * p ** 3, -2 * p ** 3], h: `$f'(x)=3x(x-${2 * p})$` }; },
    () => { const a = pick([-1, -2]), h = ri(-3, 3), k = ri(-5, 9), l = ri(-3, 3); const lo = h - ri(1, 3), hi = h + ri(1, 3); return { t: `$f(x)=${poly([a, -2 * a * h, a * h * h + k])}$ 在 $${lo}\\le x\\le${hi}$ 的最大值`, v: k, w: [a * (lo - h) ** 2 + k, a * (hi - h) ** 2 + k, h, k + l + 1], h: '開口向下，頂點在區間內' }; }
  ]);

  /* ================= 3-1 積分的概念與性質 ================= */
  const IT = (a, b) => `\\int_{${a}}^{${b}}`;
  facts(7, [
    () => { const a = ri(-3, 3), b = a + ri(1, 6), k = nz(-6, 6); return { q: `${IT(a, b)}${k}\\,dx`, v: k * (b - a), w: [k * b, k * (b + a), b - a], h: '常數函數：長方形面積' }; },
    () => { const b = ri(1, 6), c = nz(-6, 6); return { q: `${IT(0, b)}${co(c, 'x')}\\,dx`, v: frV(c * b * b, 2), w: [c * b * b, c * b, frV(c * b, 2)], h: '$\\int_{0}^{b}x\\,dx=\\frac{b^{2}}{2}$' }; },
    () => { const b = ri(1, 6); return { q: `${IT(0, b)}x^{2}\\,dx`, v: frV(b ** 3, 3), w: [b * b, frV(b * b, 2), frV(b ** 3, 2)], h: '$\\int_{0}^{b}x^{2}\\,dx=\\frac{b^{3}}{3}$' }; },
    () => { const f = [ri(-3, 3), nz(-4, 4), ri(-5, 5)], a = ri(-2, 1), b = a + ri(1, 3); const [n, d] = integ(f, a, b); return { q: `${IT(a, b)}(${poly(f)})\\,dx`, v: frV(n, d), w: [frV(n + d, d), frV(-n, d), at(f, b) - at(f, a)], h: '求反導函數，再用微積分基本定理' }; },
    () => { const a = nz(-6, 6), n = ri(1, 5); return { q: `\\int ${co(a * (n + 1), n === 1 ? 'x' : `x^{${n}}`)}\\,dx`, v: `${co(a, `x^{${n + 1}}`)}+C`, w: [`${co(a * (n + 1) * n, n === 1 ? '' : n === 2 ? 'x' : `x^{${n - 1}}`) ||a * (n + 1) * n}+C`, `${co(a * (n + 1), `x^{${n + 1}}`)}+C`, `${co(a, `x^{${n}}`)}+C`], h: '$\\int x^{n}\\,dx=\\frac{x^{n+1}}{n+1}+C$' }; },
    () => { const a = ri(-3, 1), b = a + ri(1, 3), c = b + ri(1, 3), p = nz(-9, 9), q = nz(-9, 9); return { t: `$${IT(a, b)}f(x)\\,dx=${p}$，$${IT(b, c)}f(x)\\,dx=${q}$，$${IT(a, c)}f(x)\\,dx$`, v: p + q, w: [p - q, q - p, p * q], h: '積分區間可以相接' }; },
    () => { const a = ri(-3, 1), b = a + ri(1, 4), p = nz(-9, 9), k = nz(-4, 4); return { t: `$${IT(a, b)}f(x)\\,dx=${p}$，$${IT(b, a)}${k === 1 ? '' : k === -1 ? '-' : k}f(x)\\,dx$`, v: -k * p, w: [k * p, -p, p], h: '上下限互換要變號，常數可以提出' }; },
    [() => { const b = ri(1, 6), n = pick([2, 3, 4, 5, 6]); return { t: `把 $[0,${b}]$ 分成 $${n}$ 等分，用右端點計算 $f(x)=x$ 的黎曼和`, v: frV(b * b * (n + 1), 2 * n), w: [frV(b * b, 2), frV(b * b * (n - 1), 2 * n), frV(b * b * (n + 1), n)], h: `每段寬 $\\frac{${b}}{${n}}$，高度是各右端點的 $x$` }; }, A],
    () => { const f = [nz(-3, 3), ri(-5, 5), ri(-6, 6)], a = ri(-3, 3); return { t: `$F(x)=\\int_{0}^{x}(${poly(f, 't')})\\,dt$，$F'(${a})$ 的值`, v: at(f, a), w: [at(der(f), a), at(f, -a), f[2]], h: '微積分基本定理：$F\'(x)=f(x)$' }; }
  ]);

  /* ================= 3-2 積分的應用 ================= */
  facts(8, [
    () => { const c = ri(1, 6), b = ri(1, 6); return { t: `$y=${co(c, 'x^{2}')}$ 與 $x$ 軸、直線 $x=${b}$ 所圍區域的面積`, v: frV(c * b ** 3, 3), w: [c * b * b, frV(c * b ** 3, 2), frV(c * b * b, 3)], h: `$\\int_{0}^{${b}}${co(c, 'x^{2}')}\\,dx$` }; },
    () => { const k = ri(1, 6); return { t: `$y=x^{2}$ 與 $y=${k * k}$ 所圍區域的面積`, v: frV(4 * k ** 3, 3), w: [frV(2 * k ** 3, 3), 2 * k ** 3, frV(k ** 3, 3)], h: `交點 $x=\\pm${k}$，$\\int_{-${k}}^{${k}}(${k * k}-x^{2})\\,dx$` }; },
    () => { const p = ri(-4, 3), q = p + ri(1, 5); return { t: `$y=${poly([1, -(p + q), p * q])}$ 與 $x$ 軸所圍區域的面積`, v: frV((q - p) ** 3, 6), w: [frV((q - p) ** 3, 3), frV((q - p) ** 2, 2), frV((q - p) ** 3, 2)], h: '兩根之間，面積 $=\\frac{(\\beta-\\alpha)^{3}}{6}$' }; },
    () => { const k = ri(1, 6); return { t: `$y=${co(k, 'x')}$ 與 $y=x^{2}$ 所圍區域的面積`, v: frV(k ** 3, 6), w: [frV(k ** 3, 3), frV(k * k, 2), frV(k ** 3, 2)], h: `交點 $x=0$、$x=${k}$` }; },
    () => { const a = ri(1, 6), b = ri(0, 8), T = ri(1, 6); return { t: `速度 $v(t)=${poly([a, b], 't')}$（公尺／秒），$t=0$ 到 $t=${T}$ 秒的位移（公尺）`, v: frV(a * T * T + 2 * b * T, 2), w: [a * T + b, a * T * T + b * T, frV(a * T * T, 2)], h: '位移 $=\\int_{0}^{T}v(t)\\,dt$' }; },
    [() => { const k = ri(1, 5), h = ri(1, 6); return { t: `$y=${k}$（$0\\le x\\le${h}$）繞 $x$ 軸旋轉所得圓柱的體積`, v: PI(k * k * h), w: [PI(k * h), PI(2 * k * h), `${k * k * h}`], h: '$V=\\pi\\int_{0}^{h}y^{2}\\,dx$' }; }, A],
    [() => { const h = ri(1, 6), n = h ** 3, g = gcd(n, 3); return { t: `$y=x$（$0\\le x\\le${h}$）繞 $x$ 軸旋轉所得圓錐的體積`, v: g === 3 ? PI(n / 3) : `\\frac{${n}}{3}\\pi`, w: [PI(n), `\\frac{${h * h}}{2}\\pi`, g === 3 ? `${n / 3}` : `\\frac{${n}}{2}\\pi`], h: '$V=\\pi\\int_{0}^{h}x^{2}\\,dx$' }; }, A],
    () => { const c = ri(1, 6), b = ri(1, 4); return { t: `$y=${co(c, 'x^{3}')}$ 與 $x$ 軸、直線 $x=${b}$ 所圍區域的面積`, v: frV(c * b ** 4, 4), w: [frV(c * b ** 4, 3), c * b ** 3, frV(c * b ** 3, 4)], h: `$\\int_{0}^{${b}}${co(c, 'x^{3}')}\\,dx$` }; },
    () => { const a = nz(-3, 3), b = ri(-5, 5), c = ri(-9, 9), t = ri(-3, 3); return { t: `$f'(x)=${poly([2 * a, b])}$ 且 $f(0)=${c}$，$f(${t})$ 的值`, v: a * t * t + b * t + c, w: [2 * a * t + b + c, a * t * t + b * t, 2 * a * t * t + b * t + c], h: '先積分求 $f(x)$，再用 $f(0)$ 決定常數' }; }
  ]);
})(window.LG);
