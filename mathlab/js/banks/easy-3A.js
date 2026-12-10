/* 二上A版（數學 3A，龍騰）：簡單等級的數字變化題（2026-12）
   每個事實樣板會自動變成是非、單選、配對（純算式才有）、數值（答案是正整數才有）四種題目，寫法見 js/easy-kit.js。
   必須在 3B.js 之前載入：二上B版用 copy() 沿用A版時會一起沿用，並依標籤篩選
   （B版單元 1 不沿用標籤含 \sin 的三角比；單元 2 只沿用 sin；平面向量不沿用分點、重心、柯西）。 */
'use strict';
(function (LG) {
  const { add } = LG.bank.forBook('3A');
  const K = LG.genKit;
  const { ri, nz, pick, fr, frV, poly, xm, rad, fail, gcd, sqrtTex } = K;
  const facts = (u, list, tag) => LG.easyKit.facts(add, u, list, tag);
  const S = n => (n < 0 ? `${n}` : `+${n}`);
  const pt = (x, y) => `(${x},${y})`;
  const co = (c, s) => (c === 1 ? s : c === -1 ? '-' + s : c + s);   // 係數：1 不寫、-1 只寫負號
  const TRI = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [12, 16, 20]];
  const H = '\\frac{\\sqrt{2}}{2}', T3 = '\\frac{\\sqrt{3}}{2}';
  const SIN = { 0: '0', 30: '1/2', 45: H, 60: T3, 90: '1', 120: T3, 135: H, 150: '1/2', 180: '0', 210: '-1/2', 225: '-' + H, 240: '-' + T3, 270: '-1', 300: '-' + T3, 315: '-' + H, 330: '-1/2' };
  const sinD = d => SIN[((d % 360) + 360) % 360];
  const cosD = d => sinD(d + 90);
  const neg = v => (v === '0' ? '0' : v[0] === '-' ? v.slice(1) : '-' + v);
  const DEG = [30, 45, 60, 120, 135, 150, 210, 225, 240, 300, 315, 330];

  /* ================= 單元 1 弧度量 ================= */
  facts(1, [
    () => { const d = pick([15, 18, 20, 36, 40, 72, 75, 105, 135, 150, 210, 225, 270, 300, 330]);
      return { q: `${d}^{\\circ}`, lab: '弳度', v: rad(d, false), w: [rad(180 - d, false), rad(2 * d, false), rad(d + 30, false), rad(360 - d, false)], h: '$180^{\\circ}=\\pi$ 弳' }; },
    () => { const d = pick([15, 18, 36, 45, 72, 120, 135, 150, 210, 240, 270, 315]);
      return { t: `$${rad(d)}$ 弳換成度數`, v: `${d}^{\\circ}`, w: [`${180 - d}^{\\circ}`, `${2 * d}^{\\circ}`, `${360 - d}^{\\circ}`, `${d + 30}^{\\circ}`], h: '$\\pi$ 弳 $=180^{\\circ}$' }; },
    () => { const r = ri(2, 12), [p, q] = pick([[1, 2], [1, 3], [2, 3], [3, 2], [3, 4], [1, 1], [2, 1], [5, 6]]);
      return { t: `半徑 $${r}$、圓心角 $${fr(p, q)}$ 弳的扇形，弧長`, v: frV(r * p, q), w: [frV(r * r * p, 2 * q), frV(r * p, 2 * q), frV(2 * r * p, q)], h: '弧長 $s=r\\theta$（$\\theta$ 用弳）' }; },
    () => { const r = ri(2, 12), [p, q] = pick([[1, 2], [1, 3], [2, 3], [3, 2], [1, 1], [2, 1], [1, 4]]);
      return { t: `半徑 $${r}$、圓心角 $${fr(p, q)}$ 弳的扇形，面積`, v: frV(r * r * p, 2 * q), w: [frV(r * p, q), frV(r * r * p, q), frV(r * p, 2 * q)], h: '扇形面積 $=\\frac12r^{2}\\theta$' }; },
    () => { const d0 = ri(1, 11) * 30 + pick([0, 15]), k = nz(-2, 2), d = d0 + 360 * k;
      return { t: `與 $${d}^{\\circ}$ 同界、且介於 $0^{\\circ}$ 到 $360^{\\circ}$ 之間的角`, v: `${d0}^{\\circ}`, w: [`${360 - d0}^{\\circ}`, `${(d0 + 180) % 360}^{\\circ}`, `${Math.abs(d) % 180}^{\\circ}`], h: '加減 $360^{\\circ}$ 的整數倍' }; },
    () => { const [p, q] = pick([[1, 6], [1, 4], [1, 3], [2, 3], [3, 4], [5, 6], [7, 6], [5, 4], [4, 3], [3, 2], [5, 3], [7, 4], [11, 6]]), k = pick([1, 2, -1, -2]), n = p + 2 * q * k;
      return { t: `與 $${rad(180 * n / q)}$ 同界、且介於 $0$ 到 $2\\pi$ 之間的角`, v: rad(180 * p / q, false), w: [rad(180 * (2 * q - p) / q, false), rad(180 * (p + q) / q % 360 || 180, false), rad(90 * p / q, false)], h: '加減 $2\\pi$ 的整數倍' }; },
    () => { const d = pick([1, 2, 3, 4]) * 90 - ri(10, 80) + 360 * pick([0, 1, -1, 2]), qd = Math.floor((((d % 360) + 360) % 360) / 90) + 1;
      return { t: `$${d}^{\\circ}$ 是第 $n$ 象限角，$n$ `, v: qd, w: [qd % 4 + 1, (qd + 1) % 4 + 1, (qd + 2) % 4 + 1], h: '先找 $0^{\\circ}$ 到 $360^{\\circ}$ 間的同界角' }; },
    [() => { const d = pick(DEG.concat([90, 180, 270])), f = pick(['sin', 'cos']);
      return { q: `\\${f}${rad(d)}`, v: f === 'sin' ? sinD(d) : cosD(d), w: [f === 'sin' ? cosD(d) : sinD(d), neg(f === 'sin' ? sinD(d) : cosD(d))], h: '先換成度數，再用參考角' }; }, '\\sin'],
    () => { const r = ri(2, 12), t = ri(1, 4); return { t: `半徑 $${r}$、圓心角 $${t}$ 弳的扇形，周長`, v: 2 * r + r * t, w: [r * t, r + r * t, 2 * r * t], h: '周長 = 兩條半徑 + 弧長' }; },
    () => { const r = ri(2, 12), s = ri(1, 30); if (s === r) fail(); return { t: `半徑 $${r}$、弧長 $${s}$ 的扇形，圓心角（弳）`, v: frV(s, r), w: [frV(r, s), frV(s, 2 * r), frV(2 * s, r)], h: '$\\theta=\\frac{s}{r}$' }; }
  ]);

  /* ================= 單元 2 三角函數的圖形 ================= */
  const sinX = (A, B, f) => `${co(A, '')}\\${f} ${B === 1 ? '' : B}x`;
  facts(2, [
    [() => { const A = nz(-5, 5), B = ri(2, 8); return { q: `y=${sinX(A, B, 'sin')}`, lab: '週期', v: rad(360 / B, false), w: [rad(180 / B, false), rad(720 / B, false), rad(360 * B, false)], h: '$y=a\\sin bx$ 的週期是 $\\frac{2\\pi}{|b|}$' }; }, 'sin'],
    [() => { const A = nz(-5, 5), B = ri(2, 8); return { q: `y=${sinX(A, B, 'cos')}`, lab: '週期', v: rad(360 / B, false), w: [rad(180 / B, false), rad(720 / B, false), rad(360 * B, false)], h: '$y=a\\cos bx$ 的週期是 $\\frac{2\\pi}{|b|}$' }; }, 'cos'],
    [() => { const B = ri(2, 6); return { q: `y=\\tan ${B}x`, lab: '週期', v: rad(180 / B, false), w: [rad(360 / B, false), rad(90 / B, false), rad(180 * B, false)], h: '$y=\\tan bx$ 的週期是 $\\frac{\\pi}{|b|}$' }; }, 'tan'],
    [() => { const A = nz(-6, 6), C = ri(-4, 6); return { t: `$y=${co(A, '')}\\sin x${C ? S(C) : ''}$ 的最大值`, v: Math.abs(A) + C, w: [A + C, C - Math.abs(A), Math.abs(A)], h: '$-1\\le\\sin x\\le1$' }; }, 'sin'],
    [() => { const A = nz(-6, 6), C = ri(-4, 6); return { t: `$y=${co(A, '')}\\cos x${C ? S(C) : ''}$ 的最小值`, v: C - Math.abs(A), w: [Math.abs(A) + C, -Math.abs(A), C], h: '$-1\\le\\cos x\\le1$' }; }, 'cos'],
    [() => { const A = nz(-7, 7), B = ri(1, 6); return { t: `$y=${sinX(A, B, 'sin')}$ 的振幅`, v: Math.abs(A), w: [A < 0 ? A : -A, B, 2 * Math.abs(A)], h: '振幅是 $|a|$' }; }, 'sin'],
    [() => { const d = pick(DEG.concat([90, 180, 270])); return { q: `\\sin${rad(d)}`, v: sinD(d), w: [cosD(d), neg(sinD(d))], h: '先換成度數，再用參考角' }; }, 'sin'],
    [() => { const d = pick(DEG.concat([0, 90, 180])); return { q: `\\cos${rad(d)}`, v: cosD(d), w: [sinD(d), neg(cosD(d))], h: '先換成度數，再用參考角' }; }, 'cos'],
    [() => { const k = pick([2, 3, 4, 6]), r = K.chance(0.5);
      return { t: `把 $y=\\sin x$ 的圖形向${r ? '右' : '左'}平移 $\\frac{\\pi}{${k}}$，得到的函數`, v: `y=\\sin\\left(x${r ? '-' : '+'}\\frac{\\pi}{${k}}\\right)`, w: [`y=\\sin\\left(x${r ? '+' : '-'}\\frac{\\pi}{${k}}\\right)`, `y=\\sin x${r ? '-' : '+'}\\frac{\\pi}{${k}}`, `y=\\sin x${r ? '+' : '-'}\\frac{\\pi}{${k}}`], h: '向右平移 $h$：$x$ 換成 $x-h$' }; }, 'sin'],
    [() => { const [c, n] = pick([['-1', 1], ['-\\frac{1}{2}', 2], ['0', 3], ['\\frac{1}{2}', 2], ['\\frac{\\sqrt{3}}{2}', 2], ['1', 1], ['2', 0]]);
      return { t: `在 $0\\le x\\le2\\pi$ 的範圍內，$y=\\sin x$ 與 $y=${c}$ 的圖形交點個數`, v: n, w: [0, 1, 2, 3], h: '畫出一個週期的正弦圖形' }; }, 'sin']
  ]);

  /* ================= 單元 3 三角的和差角公式 ================= */
  const SP = [30, 45, 60, 90, 120, 135, 150];
  const split = s => { const a = pick([10, 15, 20, 25, 35, 40, 50, 55, 65, 70, 80].filter(x => x < s)); return [a, s - a]; };
  const PT = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29]];
  facts(3, [
    () => { const [a, b] = split(pick(SP)); return { q: `\\sin${a}^{\\circ}\\cos${b}^{\\circ}+\\cos${a}^{\\circ}\\sin${b}^{\\circ}`, v: sinD(a + b), w: [cosD(a + b), neg(sinD(a + b)), sinD(a + b === 90 ? 60 : 90)], h: '$\\sin(\\alpha+\\beta)=\\sin\\alpha\\cos\\beta+\\cos\\alpha\\sin\\beta$' }; },
    () => { const [a, b] = split(pick(SP)); return { q: `\\cos${a}^{\\circ}\\cos${b}^{\\circ}-\\sin${a}^{\\circ}\\sin${b}^{\\circ}`, v: cosD(a + b), w: [sinD(a + b), neg(cosD(a + b)), cosD(a + b === 60 ? 30 : 60)], h: '$\\cos(\\alpha+\\beta)=\\cos\\alpha\\cos\\beta-\\sin\\alpha\\sin\\beta$' }; },
    () => { const s = pick([30, 45, 60, 90]), b = pick([10, 15, 20, 25, 35, 40]), a = s + b;
      return { q: `\\sin${a}^{\\circ}\\cos${b}^{\\circ}-\\cos${a}^{\\circ}\\sin${b}^{\\circ}`, v: sinD(s), w: [cosD(s), sinD(a + b) || neg(sinD(s)), neg(sinD(s))], h: '$\\sin(\\alpha-\\beta)=\\sin\\alpha\\cos\\beta-\\cos\\alpha\\sin\\beta$' }; },
    () => { const a = pick([15, 30, 45, 60, 75, 105, 120, 135]); return { q: `2\\sin${a}^{\\circ}\\cos${a}^{\\circ}`, v: sinD(2 * a), w: [cosD(2 * a), neg(sinD(2 * a)), sinD(a)], h: '$\\sin2\\theta=2\\sin\\theta\\cos\\theta$' }; },
    () => { const a = pick([15, 30, 45, 60, 75, 105, 120, 165]); return { q: `\\cos^{2}${a}^{\\circ}-\\sin^{2}${a}^{\\circ}`, v: cosD(2 * a), w: [sinD(2 * a), neg(cosD(2 * a)), '1'], h: '$\\cos2\\theta=\\cos^{2}\\theta-\\sin^{2}\\theta$' }; },
    () => { const a = pick([15, 22.5, 30, 60, 75, 67.5]); return { q: `1-2\\sin^{2}${a}^{\\circ}`, v: cosD(2 * a), w: [sinD(2 * a), neg(cosD(2 * a)), '1/2'], h: '$\\cos2\\theta=1-2\\sin^{2}\\theta$' }; },
    () => { const P = '\\frac{\\sqrt{6}+\\sqrt{2}}{4}', M = '\\frac{\\sqrt{6}-\\sqrt{2}}{4}', [f, d, v] = pick([['sin', 15, M], ['cos', 15, P], ['sin', 75, P], ['cos', 75, M], ['sin', 105, P], ['cos', 105, '-' + M], ['sin', 165, M], ['cos', 165, '-' + P]]);
      return { q: `\\${f}${d}^{\\circ}`, v, w: [v === P ? M : P, '-' + (v[0] === '-' ? v.slice(1) : v), '1/4'], h: `把 $${d}^{\\circ}$ 拆成兩個特別角的和或差` }; },
    () => { const p = nz(-4, 4), q = nz(-4, 4); if (p * q === 1 || p === q) fail(); return { t: `$\\tan\\alpha=${p}$，$\\tan\\beta=${q}$，$\\tan(\\alpha+\\beta)$`, v: frV(p + q, 1 - p * q), w: [frV(p + q, 1 + p * q), p + q, frV(p - q, 1 + p * q)], h: '$\\tan(\\alpha+\\beta)=\\frac{\\tan\\alpha+\\tan\\beta}{1-\\tan\\alpha\\tan\\beta}$' }; },
    () => { const [a, b, c] = pick(PT); return { t: `$\\sin\\theta=\\frac{${a}}{${c}}$ 且 $\\theta$ 為銳角，$\\sin2\\theta$`, v: frV(2 * a * b, c * c), w: [frV(2 * a, c), frV(a * b, c * c), frV(b * b - a * a, c * c)], h: '先求 $\\cos\\theta$，再用 $\\sin2\\theta=2\\sin\\theta\\cos\\theta$' }; },
    () => { const [a, b, c] = pick(PT); return { t: `$\\cos\\theta=\\frac{${b}}{${c}}$ 且 $\\theta$ 為銳角，$\\cos2\\theta$`, v: frV(b * b - a * a, c * c), w: [frV(2 * b, c), frV(a * a - b * b, c * c), frV(2 * a * b, c * c)], h: '$\\cos2\\theta=2\\cos^{2}\\theta-1$' }; },
    () => { const t = pick([2, 3, 4, 5, -2, -3]); return { t: `$\\tan\\theta=${t}$，$\\tan2\\theta$`, v: frV(2 * t, 1 - t * t), w: [2 * t, frV(2 * t, 1 + t * t), frV(t, 1 - t * t)], h: '$\\tan2\\theta=\\frac{2\\tan\\theta}{1-\\tan^{2}\\theta}$' }; }
  ]);

  /* ================= 單元 4 正餘弦的疊合 ================= */
  const AB = () => { const [p, q, r] = pick(TRI.slice(0, 5)), [a, b] = K.chance(0.5) ? [p, q] : [q, p]; return [a * pick([1, -1]), b * pick([1, -1]), r]; };
  const sc = (a, b, x) => `${co(a, '')}\\sin ${x}${b < 0 ? '-' : '+'}${Math.abs(b) === 1 ? '' : Math.abs(b)}\\cos ${x}`;
  const ROT = [['1', '\\sqrt{3}', 2, 60], ['\\sqrt{3}', '1', 2, 30], ['1', '1', '\\sqrt{2}', 45], ['1', '-1', '\\sqrt{2}', -45], ['1', '-\\sqrt{3}', 2, -60], ['\\sqrt{3}', '-1', 2, -30], ['-1', '\\sqrt{3}', 2, 120], ['-1', '1', '\\sqrt{2}', 135]];
  const scT = (a, b) => `${a === '1' ? '' : a === '-1' ? '-' : a}\\sin x${b[0] === '-' ? '-' + (b === '-1' ? '' : b.slice(1)) : '+' + (b === '1' ? '' : b)}\\cos x`;
  facts(4, [
    () => { const [a, b, r] = AB(); return { t: `$${sc(a, b, 'x')}$ 的最大值`, v: r, w: [Math.abs(a) + Math.abs(b), r * r, Math.abs(a) - Math.abs(b) || 1], h: '$a\\sin x+b\\cos x$ 的最大值是 $\\sqrt{a^{2}+b^{2}}$' }; },
    () => { const [a, b, r] = AB(); return { t: `$${sc(a, b, 'x')}$ 的最小值`, v: -r, w: [-(Math.abs(a) + Math.abs(b)), -r * r, r], h: '$a\\sin x+b\\cos x$ 的最小值是 $-\\sqrt{a^{2}+b^{2}}$' }; },
    () => { const [a, b, r] = AB(), c = nz(-6, 6); return { t: `$y=${sc(a, b, 'x')}${S(c)}$ 的最大值`, v: r + c, w: [r - c, Math.abs(a) + Math.abs(b) + c, r], h: '先疊合，再加上常數' }; },
    () => { const a = nz(-6, 6), b = nz(-6, 6), n = a * a + b * b; if (Number.isInteger(Math.sqrt(n))) fail(); return { t: `$${sc(a, b, 'x')}$ 的最大值`, v: sqrtTex(n), w: [Math.abs(a) + Math.abs(b), n, `\\sqrt{${Math.abs(a) + Math.abs(b)}}`], h: '最大值是 $\\sqrt{a^{2}+b^{2}}$' }; },
    () => { const [a, b, r, d] = pick(ROT), k = pick([1, 2, 3]);
      return { t: `把 $${k === 1 ? '' : k}(${scT(a, b)})$ 寫成 $r\\sin(x+\\theta)$（$r>0$，$-\\pi<\\theta\\le\\pi$），$\\theta$`, v: rad(d, false), w: [rad(90 - d, false), rad(-d, false), rad(d + 90 > 180 ? d - 90 : d + 90, false)], h: '$r\\cos\\theta=a$、$r\\sin\\theta=b$' }; },
    () => { const [a, b, r] = pick(ROT), k = pick([1, 2, 3, 4]);
      return { t: `把 $${k === 1 ? '' : k}(${scT(a, b)})$ 寫成 $r\\sin(x+\\theta)$（$r>0$），$r$`, v: typeof r === 'number' ? r * k : `${k === 1 ? '' : k}\\sqrt{2}`, w: [typeof r === 'number' ? k : 2 * k, typeof r === 'number' ? 4 * k * k : `${2 * k}`, typeof r === 'number' ? `${k === 1 ? '' : k}\\sqrt{2}` : `${k === 1 ? '' : k}\\sqrt{3}`], h: '$r=\\sqrt{a^{2}+b^{2}}$' }; },
    () => { const [a, b] = AB(), k = ri(2, 6); return { t: `$y=${sc(a, b, k + 'x')}$ 的週期`, v: rad(360 / k, false), w: [rad(180 / k, false), rad(720 / k, false), rad(360 * k, false)], h: '疊合後是 $r\\sin(bx+\\theta)$，週期 $\\frac{2\\pi}{b}$' }; },
    () => { const [a, b, r] = AB(); return { t: `$y=${sc(a, b, 'x')}$ 的值域`, v: `-${r}\\le y\\le${r}`, w: [`-${Math.abs(a) + Math.abs(b)}\\le y\\le${Math.abs(a) + Math.abs(b)}`, `0\\le y\\le${r}`, `-${r * r}\\le y\\le${r * r}`], h: '疊合成 $r\\sin(x+\\theta)$' }; },
    () => { const [a, b, r] = AB(); return { t: `$y=${sc(a, b, 'x')}$ 的最大值與最小值的差`, v: 2 * r, w: [r, 2 * (Math.abs(a) + Math.abs(b)), 0], h: '最大值 $r$、最小值 $-r$' }; }
  ]);

  /* ================= 單元 5 指數函數 ================= */
  facts(5, [
    () => { const b = ri(2, 6), x = ri(-3, 4); const v = x >= 0 ? b ** x : frV(1, b ** -x); return { t: `$f(x)=${b}^{x}$，$f(${x})$ 的值`, v, w: [b * x, x >= 0 ? frV(1, b ** x) : -(b ** -x), x >= 0 ? b ** (x + 1) : frV(1, b ** (1 - x))], h: `把 $x=${x}$ 代入` }; },
    () => { const b = ri(2, 9), k = nz(-4, 5), c = ri(-5, 6); return { t: `$y=${k === 1 ? '' : k === -1 ? '-' : k + '\\times'}${b}^{x}${c ? S(c) : ''}$ 的圖形與 $y$ 軸交點的 $y$ 坐標`, v: k + c, w: [c, k * b + c, k], h: '令 $x=0$，$a^{0}=1$' }; },
    () => { const b = pick([2, 3, 5, '\\frac{1}{2}', '\\frac{1}{3}']), c = nz(-6, 6); return { t: `$y=${typeof b === 'number' ? b : `\\left(${b}\\right)`}^{x}${S(c)}$ 的水平漸近線`, v: `y=${c}`, w: [`y=${-c}`, `x=${c}`, 'y=0'], h: '$a^{x}$ 越來越接近 0 但不等於 0' }; },
    () => { const b = pick([2, 3]), m = ri(1, 4), n = ri(1, 7); if (m === n || b ** Math.max(m, n) > 999) fail(); return { t: `方程式 $${b ** m}^{x}=${b ** n}$ 的解`, v: frV(n, m), w: [frV(m, n), n - m, b ** n / b ** m > 1 && Number.isInteger(b ** n / b ** m) ? b ** n / b ** m : n], h: `兩邊都寫成 $${b}$ 的次方` }; },
    () => { const b = ri(2, 5), k = ri(-3, 4), up = K.chance(0.5);
      return { t: up ? `不等式 $${b}^{x}>${k >= 0 ? b ** k : `\\frac{1}{${b ** -k}}`}$ 的解` : `不等式 $\\left(\\frac{1}{${b}}\\right)^{x}>${k >= 0 ? `\\frac{1}{${b ** k}}` : b ** -k}$ 的解`, v: up ? `x>${k}` : `x<${k}`, w: [up ? `x<${k}` : `x>${k}`, up ? `x>${-k}` : `x<${-k}`, up ? `x>${b ** Math.abs(k)}` : `x>${-k}`], h: '底數大於 1：遞增；底數介於 0 與 1：遞減' }; },
    () => { const b = ri(2, 5), h = nz(-4, 4), k = nz(-5, 5);
      return { t: `把 $y=${b}^{x}$ 的圖形向${h > 0 ? '右' : '左'}平移 $${Math.abs(h)}$、向${k > 0 ? '上' : '下'}平移 $${Math.abs(k)}$，得到的函數`, v: `y=${b}^{${xm(h)}}${S(k)}`, w: [`y=${b}^{${xm(-h)}}${S(k)}`, `y=${b}^{${xm(h)}}${S(-k)}`, `y=${b}^{x}${S(k - h)}`], h: '向右平移 $h$：$x$ 換成 $x-h$' }; },
    () => { const a = ri(2, 30), r = pick([2, 3]), t = pick([1, 2, 3, 4]), n = ri(2, 5), v = a * r ** n; if (v > 999) fail();
      return { t: `細菌每 $${t}$ 小時變成原來的 $${r}$ 倍，原有 $${a}$ 個，$${t * n}$ 小時後的個數`, v, w: [a * r * n, a * r ** (t * n) > 999 ? a * r ** (n + 1) : a * r ** (t * n), a + r * n * t], h: `經過 $${t * n}$ 小時，共變了 $${n}$ 次` }; },
    () => { const n = ri(1, 5), k = ri(1, 30), m = k * 2 ** n, h = pick([5, 8, 10, 20, 30]);
      return { t: `某物質每 $${h}$ 年剩下一半，$${m}$ 克經過 $${h * n}$ 年後剩下的克數`, v: k, w: [m / 2, m - k * n, k * 2], h: `經過 $${n}$ 次減半` }; },
    () => { const b = ri(2, 7), p = nz(-4, 6), q = nz(-4, 6); return { t: `$f(x)=${b}^{x}$，$f(${p})\\times f(${q})=f(k)$，$k$ 的值`, v: p + q, w: [p * q, p - q, b * (p + q)], h: '$a^{p}\\times a^{q}=a^{p+q}$' }; },
    () => { const b = pick([2, 3, 5]), p = ri(-3, 4), q = ri(-3, 4); if (p === q) fail(); const big = p > q ? p : q, low = p > q ? q : p, base = K.chance(0.5);
      return { t: base ? `$${b}^{${p}}$ 與 $${b}^{${q}}$ 中較大的數` : `$\\left(\\frac{1}{${b}}\\right)^{${p}}$ 與 $\\left(\\frac{1}{${b}}\\right)^{${q}}$ 中較大的數`, v: base ? `${b}^{${big}}` : `\\left(\\frac{1}{${b}}\\right)^{${low}}`, w: [base ? `${b}^{${low}}` : `\\left(\\frac{1}{${b}}\\right)^{${big}}`], h: '看底數大於 1 或小於 1，決定函數遞增或遞減' }; }
  ]);

  /* ================= 單元 6 對數與對數律 ================= */
  facts(6, [
    () => { const b = ri(2, 9), k = ri(-2, 4); if (k === 0 || b ** Math.abs(k) > 999) fail(); return { q: `\\log_{${b}}${k > 0 ? b ** k : `\\frac{1}{${b ** -k}}`}`, v: k, w: [-k, b ** Math.abs(k), k + 1], h: '$\\log_{a}a^{k}=k$' }; },
    () => { const b = pick([2, 3]), m = ri(2, 4), n = ri(1, 6); if (m === n || n % m === 0 || b ** Math.max(m, n) > 999) fail(); return { q: `\\log_{${b ** m}}${b ** n}`, v: frV(n, m), w: [frV(m, n), n - m, frV(n, 2 * m)], h: `底數與真數都寫成 $${b}$ 的次方：$\\log_{a^{m}}a^{n}=\\frac{n}{m}$` }; },
    () => { const b = ri(2, 6), k = ri(2, 5), x = b ** ri(1, k - 1) * pick([1, 1, 2, 3].filter(t => t !== b)); const y = b ** k / x; if (!Number.isInteger(y) || b ** k > 999) fail();
      return { q: `\\log_{${b}}${x}+\\log_{${b}}${y}`, v: k, w: [`\\log_{${b}}${x + y}`, k + 1, k - 1], h: '$\\log_{a}x+\\log_{a}y=\\log_{a}xy$' }; },
    () => { const b = ri(2, 6), k = ri(1, 3), y = ri(2, 9), x = y * b ** k; if (x > 999) fail(); return { q: `\\log_{${b}}${x}-\\log_{${b}}${y}`, v: k, w: [`\\log_{${b}}${x - y}`, -k, k + 1], h: '$\\log_{a}x-\\log_{a}y=\\log_{a}\\frac{x}{y}$' }; },
    () => { const b = ri(2, 7), m = ri(2, 4), n = ri(1, 7); if (n % m === 0) fail(); return { q: `\\log_{${b}}\\sqrt[${m === 2 ? '' : m}]{${b}^{${n}}}`.replace('\\sqrt[]', '\\sqrt'), v: frV(n, m), w: [frV(m, n), n * m, n], h: '$\\sqrt[m]{a^{n}}=a^{\\frac{n}{m}}$' }; },
    () => { const a = ri(2, 5), b = pick([3, 6, 7, 10, 11].filter(t => t !== a)), k = ri(2, 4); if (a ** k > 999) fail(); return { q: `\\log_{${a}}${b}\\times\\log_{${b}}${a ** k}`, v: k, w: [b * k, `\\log_{${a}}${b * k}`, k + 1], h: '換底公式：$\\log_{a}b\\times\\log_{b}c=\\log_{a}c$' }; },
    () => { const b = ri(2, 9), x = ri(2, 40); if (x === b) fail(); return { q: `${b}^{\\log_{${b}}${x}}`, v: x, w: [b * x, `\\log_{${b}}${x}`, x + b], h: '$a^{\\log_{a}x}=x$' }; },
    () => { const b = ri(2, 7), k = ri(1, 4); if (b ** k > 999) fail(); return { t: `方程式 $\\log_{${b}}x=${k}$ 的解`, v: b ** k, w: [b * k, k ** b > 999 ? b + k : k ** b, b + k], h: '$\\log_{a}x=k\\Leftrightarrow x=a^{k}$' }; },
    () => { const b = ri(2, 5), k = ri(1, 4), c = nz(-6, 9); if (b ** k > 999 || b ** k - c <= 0) fail(); return { t: `方程式 $\\log_{${b}}(x${S(c)})=${k}$ 的解`, v: b ** k - c, w: [b ** k + c, b * k - c, b ** k], h: '先寫成指數形式，記得檢查真數大於 0' }; },
    () => { const b = ri(2, 6), k = ri(1, 4); if (b ** k > 999) fail(); return { q: `\\log_{\\frac{1}{${b}}}${b ** k}`, v: -k, w: [k, frV(1, k), frV(-1, k)], h: `$\\frac{1}{${b}}=${b}^{-1}$` }; }
  ]);

  /* ================= 單元 7 對數函數 ================= */
  facts(7, [
    () => { const b = ri(2, 6), k = ri(-2, 4); if (b ** Math.abs(k) > 999) fail(); return { t: `$f(x)=\\log_{${b}}x$，$f\\left(${k >= 0 ? b ** k : `\\frac{1}{${b ** -k}}`}\\right)$ 的值`, v: k, w: [-k, k + 1, b * k], h: '把真數寫成底數的次方' }; },
    () => { const b = ri(2, 9), h = nz(-6, 6); return { t: `$y=\\log_{${b}}(${xm(h)})$ 的鉛直漸近線`, v: `x=${h}`, w: [`x=${-h}`, `y=${h}`, 'x=0'], h: '真數等於 0 的地方' }; },
    () => { const b = ri(2, 9), h = ri(-5, 5), k = nz(-6, 6); return { t: `$y=\\log_{${b}}(${xm(h)})${S(k)}$ 的圖形通過點 $(${h + 1},m)$，$m$ 的值`, v: k, w: [k + 1, -k, h + k], h: '$\\log_{a}1=0$' }; },
    () => { const b = ri(2, 5), k = ri(1, 4); if (b ** k > 999) fail(); return { t: `不等式 $\\log_{${b}}x<${k}$ 的解`, v: `0<x<${b ** k}`, w: [`x<${b ** k}`, `x>${b ** k}`, `0<x<${b * k}`], h: '底數大於 1：遞增；真數要大於 0' }; },
    () => { const b = ri(2, 5), k = ri(1, 4); if (b ** k > 999) fail(); return { t: `不等式 $\\log_{\\frac{1}{${b}}}x<${-k}$ 的解`, v: `x>${b ** k}`, w: [`0<x<${b ** k}`, `x>${-(b ** k)}`, `x>${b * k}`], h: '底數小於 1：遞減，不等號要反向' }; },
    () => { const b = ri(2, 9), h = nz(-6, 6); return { t: `把 $y=\\log_{${b}}x$ 的圖形向${h > 0 ? '右' : '左'}平移 $${Math.abs(h)}$，與 $x$ 軸交點的 $x$ 坐標`, v: 1 + h, w: [1 - h, h, 0], h: `新函數 $y=\\log_{${b}}(${xm(h)})$，令 $y=0$` }; },
    () => { const b = ri(2, 5), p = ri(-2, 4); if (b ** Math.abs(p) > 999) fail(); const q = p >= 0 ? b ** p : frV(1, b ** -p);
      return { t: `點 $\\left(${p},${p >= 0 ? q : `\\frac{1}{${b ** -p}}`}\\right)$ 在 $y=${b}^{x}$ 的圖形上，它對稱到 $y=\\log_{${b}}x$ 圖形上的點`, v: p >= 0 ? pt(q, p) : `\\left(\\frac{1}{${b ** -p}},${p}\\right)`, w: [p >= 0 ? pt(p, q) : `\\left(${p},\\frac{1}{${b ** -p}}\\right)`, p >= 0 ? pt(-q, -p) : `\\left(${-p},${b ** -p}\\right)`, p >= 0 ? pt(q, -p) : `\\left(${b ** -p},${p}\\right)`], h: '$y=a^{x}$ 與 $y=\\log_{a}x$ 的圖形對稱於 $y=x$' }; },
    () => { const b = ri(2, 4), k = ri(1, 3), c = ri(-4, 6); if (b ** k > 60) fail(); return { t: `不等式 $\\log_{${b}}(${xm(c)})\\le${k}$ 的整數解個數`, v: b ** k, w: [b ** k + 1, b ** k - 1, b * k], h: `$0<x${S(-c)}\\le${b ** k}$` }; },
    () => { const b = pick([2, 3, 5, 10]), x1 = ri(2, 30), x2 = ri(2, 30); if (x1 === x2) fail(); const up = K.chance(0.5);
      return { t: up ? `$\\log_{${b}}${x1}$ 與 $\\log_{${b}}${x2}$ 中較大的數` : `$\\log_{\\frac{1}{${b}}}${x1}$ 與 $\\log_{\\frac{1}{${b}}}${x2}$ 中較大的數`, v: up ? `\\log_{${b}}${Math.max(x1, x2)}` : `\\log_{\\tfrac{1}{${b}}}${Math.min(x1, x2)}`, w: [up ? `\\log_{${b}}${Math.min(x1, x2)}` : `\\log_{\\tfrac{1}{${b}}}${Math.max(x1, x2)}`], h: '底數大於 1 遞增、小於 1 遞減' }; }
  ]);

  /* ================= 單元 8 平面向量 ================= */
  const vec = (x, y) => `(${x},${y})`;
  facts(8, [
    () => { const x1 = ri(-6, 6), y1 = ri(-6, 6), x2 = ri(-6, 6), y2 = ri(-6, 6); if (x1 === x2 && y1 === y2) fail();
      return { t: `$A${pt(x1, y1)}$、$B${pt(x2, y2)}$，$\\overrightarrow{AB}$`, v: vec(x2 - x1, y2 - y1), w: [vec(x1 - x2, y1 - y2), vec(x2 + x1, y2 + y1), vec(y2 - y1, x2 - x1)], h: '終點坐標減始點坐標' }; },
    () => { const [p, q, h] = pick(TRI), [a, b] = (K.chance(0.5) ? [p, q] : [q, p]).map(t => t * pick([1, -1])); return { t: `$\\vec{a}=${vec(a, b)}$，$|\\vec{a}|$`, v: h, w: [Math.abs(a) + Math.abs(b), h * h, Math.abs(a - b)], h: '$|(x,y)|=\\sqrt{x^{2}+y^{2}}$' }; },
    () => { const a = nz(-6, 6), b = ri(-6, 6), c = ri(-6, 6), d = nz(-6, 6); return { q: `${vec(a, b)}+${vec(c, d)}`, v: vec(a + c, b + d), w: [vec(a - c, b - d), vec(a + d, b + c), vec(a * c, b * d)], h: '對應的分量相加' }; },
    () => { const k = ri(2, 4), a = nz(-5, 5), b = ri(-5, 5), c = ri(-6, 6), d = nz(-6, 6); return { q: `${k}${vec(a, b)}-${vec(c, d)}`, v: vec(k * a - c, k * b - d), w: [vec(k * a + c, k * b + d), vec(k * (a - c), k * (b - d)), vec(a - c, b - d)], h: '先做係數積，再對應分量相減' }; },
    () => { const a = nz(-4, 4), b = nz(-6, 6), m = nz(-3, 3), c = a * m; return { t: `$\\vec{a}=${vec(a, b)}$ 與 $\\vec{b}=(${c},k)$ 平行，$k$ 的值`, v: b * m, w: [-b * m, frV(a * c, b), b + m], h: '平行：分量成比例' }; },
    () => { const [p, q, h] = pick(TRI), [a, b] = (K.chance(0.5) ? [p, q] : [q, p]).map(t => t * pick([1, -1])), g1 = gcd(a, h), g2 = gcd(b, h);
      const F = (n, g) => `${n < 0 ? '-' : ''}\\frac{${Math.abs(n) / g}}{${h / g}}`;
      return { t: `與 $\\vec{a}=${vec(a, b)}$ 同方向的單位向量`, v: `\\left(${F(a, g1)},${F(b, g2)}\\right)`, w: [`\\left(${F(-a, g1)},${F(-b, g2)}\\right)`, `\\left(${F(b, g2)},${F(a, g1)}\\right)`, vec(a, b)], h: '$\\frac{\\vec{a}}{|\\vec{a}|}$' }; },
    () => { const x1 = ri(-6, 6), y1 = ri(-6, 6), x2 = x1 + 2 * nz(-4, 4), y2 = y1 + 2 * ri(-4, 4); return { t: `$A${pt(x1, y1)}$、$B${pt(x2, y2)}$，$\\overline{AB}$ 的中點坐標`, v: pt((x1 + x2) / 2, (y1 + y2) / 2), w: [pt((x2 - x1) / 2, (y2 - y1) / 2), pt(x1 + x2, y1 + y2), pt((y1 + y2) / 2, (x1 + x2) / 2)], h: '坐標相加除以 2' }; },
    [() => { const x1 = ri(-6, 4), y1 = ri(-6, 4), m = ri(1, 3), n = ri(1, 3), k = ri(1, 2), dx = (m + n) * k * pick([1, -1]), dy = (m + n) * ri(-2, 2); if (m === n) fail();
      return { t: `$A${pt(x1, y1)}$、$B${pt(x1 + dx, y1 + dy)}$，$P$ 在 $\\overline{AB}$ 上且 $\\overline{AP}:\\overline{PB}=${m}:${n}$，$P$ 的坐標`, v: pt(x1 + dx * m / (m + n), y1 + dy * m / (m + n)), w: [pt(x1 + dx * n / (m + n), y1 + dy * n / (m + n)), pt(x1 + dx, y1 + dy * m / (m + n)), pt(x1 - dx * m / (m + n), y1 - dy * m / (m + n))], h: '分點公式：$P=\\frac{n}{m+n}A+\\frac{m}{m+n}B$' }; }, '分點'],
    [() => { const xs = [ri(-6, 6), ri(-6, 6)], ys = [ri(-6, 6), ri(-6, 6)], x3 = 3 * ri(-3, 3) - xs[0] - xs[1], y3 = 3 * ri(-3, 3) - ys[0] - ys[1]; if ((xs[0] - x3) * (ys[1] - y3) === (xs[1] - x3) * (ys[0] - y3)) fail();
      return { t: `$\\triangle ABC$ 的頂點 $A${pt(xs[0], ys[0])}$、$B${pt(xs[1], ys[1])}$、$C${pt(x3, y3)}$，重心坐標`, v: pt((xs[0] + xs[1] + x3) / 3, (ys[0] + ys[1] + y3) / 3), w: [pt(xs[0] + xs[1] + x3, ys[0] + ys[1] + y3), pt((ys[0] + ys[1] + y3) / 3, (xs[0] + xs[1] + x3) / 3), pt(-(xs[0] + xs[1] + x3) / 3, (ys[0] + ys[1] + y3) / 3)], h: '重心 $=\\frac{A+B+C}{3}$' }; }, '重心'],
    () => { const a = ri(-6, 6), b = ri(-6, 6), u = nz(-6, 6), v = ri(-6, 6); return { t: `$A${pt(a, b)}$，$\\overrightarrow{AB}=${vec(u, v)}$，$B$ 的坐標`, v: pt(a + u, b + v), w: [pt(a - u, b - v), pt(u - a, v - b), pt(a + v, b + u)], h: '$B=A+\\overrightarrow{AB}$' }; }
  ]);

  /* ================= 單元 9 平面向量的運算 ================= */
  const COS = { 0: [1, 1], 60: [1, 2], 90: [0, 1], 120: [-1, 2], 180: [-1, 1] };
  facts(9, [
    () => { const a = nz(-6, 6), b = nz(-6, 6), c = nz(-6, 6), d = nz(-6, 6); return { q: `${vec(a, b)}\\cdot${vec(c, d)}`, v: a * c + b * d, w: [a * d + b * c, a * c - b * d, vec(a * c, b * d)], h: '$(a,b)\\cdot(c,d)=ac+bd$' }; },
    () => { const p = ri(1, 8), q = ri(1, 8), d = pick([0, 60, 90, 120, 180]), [n, m] = COS[d]; return { t: `$|\\vec{a}|=${p}$，$|\\vec{b}|=${q}$，夾角 $${d}^{\\circ}$，$\\vec{a}\\cdot\\vec{b}$`, v: frV(p * q * n, m), w: [p * q, frV(-p * q * n, m) === frV(p * q * n, m) ? p + q : frV(-p * q * n, m), frV(p * q, 2)], h: '$\\vec{a}\\cdot\\vec{b}=|\\vec{a}||\\vec{b}|\\cos\\theta$' }; },
    () => { const a = nz(-6, 6), b = nz(-5, 5), c = nz(-6, 6), k = -a * c / b; if (!Number.isInteger(k)) fail(); return { t: `$\\vec{a}=${vec(a, b)}$ 與 $\\vec{b}=(${c},k)$ 垂直，$k$ 的值`, v: k, w: [-k, b * c / a, a * c], h: '垂直 $\\Leftrightarrow\\vec{a}\\cdot\\vec{b}=0$' }; },
    () => { const p = nz(-4, 4), q = nz(-4, 4), [d, b] = pick([[45, [p - q, p + q]], [135, [-p - q, p - q]], [90, [-q, p]], [0, [2 * p, 2 * q]], [180, [-p, -q]]]); if (!b[0] && !b[1]) fail();
      return { t: `$\\vec{a}=${vec(p, q)}$、$\\vec{b}=${vec(b[0], b[1])}$ 的夾角`, v: `${d}^{\\circ}`, w: ['45^{\\circ}', '90^{\\circ}', '135^{\\circ}', '60^{\\circ}', '0^{\\circ}'], h: '$\\cos\\theta=\\frac{\\vec{a}\\cdot\\vec{b}}{|\\vec{a}||\\vec{b}|}$' }; },
    () => { const p = ri(1, 8), q = ri(1, 8), d = ri(-Math.min(10, p * q - 1), Math.min(10, p * q - 1)); return { t: `$|\\vec{a}|=${p}$，$|\\vec{b}|=${q}$，$\\vec{a}\\cdot\\vec{b}=${d}$，$|\\vec{a}+\\vec{b}|^{2}$`, v: p * p + q * q + 2 * d, w: [p * p + q * q + d, (p + q) ** 2, p * p + q * q - 2 * d], h: '$|\\vec{a}+\\vec{b}|^{2}=|\\vec{a}|^{2}+2\\vec{a}\\cdot\\vec{b}+|\\vec{b}|^{2}$' }; },
    () => { const a = nz(-9, 9), b = nz(-9, 9); return { q: `${vec(a, b)}\\cdot${vec(a, b)}`, v: a * a + b * b, w: [a * a - b * b, 2 * a * b, Math.abs(a) + Math.abs(b)], h: '$\\vec{a}\\cdot\\vec{a}=|\\vec{a}|^{2}$' }; },
    () => { const [p, q, h] = pick(TRI.slice(0, 4)), a = nz(-6, 6), b = nz(-6, 6), d = Math.abs(a * p + b * q); if (!d) fail();
      return { t: `$\\vec{a}=${vec(a, b)}$ 在 $\\vec{b}=${vec(p, q)}$ 上的正射影長`, v: frV(d, h), w: [d, frV(d, h * h), frV(d, Math.round(Math.sqrt(a * a + b * b)) || 1)], h: '正射影長 $=\\frac{|\\vec{a}\\cdot\\vec{b}|}{|\\vec{b}|}$' }; },
    () => { const a = nz(-6, 6), b = ri(-6, 6), c = ri(-6, 6), d = nz(-6, 6), D = Math.abs(a * d - b * c); if (!D) fail();
      return { t: `以 $\\vec{a}=${vec(a, b)}$、$\\vec{b}=${vec(c, d)}$ 為兩邊的平行四邊形面積`, v: D, w: [Math.abs(a * d + b * c), frV(D, 2), Math.abs(a * c + b * d) || D + 1], h: '面積 $=|ad-bc|$' }; },
    () => { const x1 = ri(-5, 5), y1 = ri(-5, 5), u = [nz(-6, 6), ri(-6, 6)], w = [ri(-6, 6), nz(-6, 6)], D = Math.abs(u[0] * w[1] - u[1] * w[0]); if (!D) fail();
      return { t: `$\\triangle ABC$ 的頂點 $A${pt(x1, y1)}$、$B${pt(x1 + u[0], y1 + u[1])}$、$C${pt(x1 + w[0], y1 + w[1])}$，面積`, v: frV(D, 2), w: [D, frV(Math.abs(u[0] * w[1] + u[1] * w[0]), 2), frV(D, 4)], h: '$\\frac12|\\overrightarrow{AB}\\text{ 與 }\\overrightarrow{AC}\\text{ 的行列式}|$' }; },
    [() => { const [p, q, h] = pick(TRI.slice(0, 4)), r = ri(1, 5), a = p * pick([1, -1]), b = q * pick([1, -1]);
      return { t: `實數 $x,y$ 滿足 $x^{2}+y^{2}=${r * r}$，$${co(a, 'x')}${b < 0 ? '' : '+'}${co(b, 'y')}$ 的最大值`, v: r * h, w: [r * (Math.abs(a) + Math.abs(b)), r * r * h, h], h: '柯西不等式：$(ax+by)^{2}\\le(a^{2}+b^{2})(x^{2}+y^{2})$' }; }, '柯西']
  ]);

  /* ================= 單元 10 二元一次聯立方程式 ================= */
  const vm = (a, b, c, d) => `\\begin{vmatrix}${a}&${b}\\\\${c}&${d}\\end{vmatrix}`;
  const eq = (a, b, c) => `${poly([a, 0])}${b < 0 ? '-' : '+'}${Math.abs(b) === 1 ? '' : Math.abs(b)}y=${c}`;
  const sys = (r1, r2) => `\\begin{cases}${eq(...r1)}\\\\${eq(...r2)}\\end{cases}`;
  const mk = () => { const x = ri(-5, 5), y = ri(-5, 5), a = nz(-4, 4), b = nz(-4, 4), c = nz(-4, 4), d = nz(-4, 4); if (a * d === b * c) fail(); return { x, y, r1: [a, b, a * x + b * y], r2: [c, d, c * x + d * y], D: a * d - b * c }; };
  facts(10, [
    () => { const a = ri(-6, 9), b = ri(-6, 9), c = ri(-6, 9), d = ri(-6, 9); return { q: vm(a, b, c, d), v: a * d - b * c, w: [a * d + b * c, b * c - a * d, a * c - b * d], h: '$\\begin{vmatrix}a&b\\\\c&d\\end{vmatrix}=ad-bc$' }; },
    () => { const s = mk(); return { t: `聯立方程式 $${sys(s.r1, s.r2)}$ 的解 $(x,y)$`, v: pt(s.x, s.y), w: [pt(s.y, s.x), pt(-s.x, s.y), pt(s.x, -s.y)], h: '加減消去法或克拉瑪公式' }; },
    () => { const s = mk(); return { t: `聯立方程式 $${sys(s.r1, s.r2)}$ 的係數行列式 $\\Delta$`, v: s.D, w: [-s.D, s.r1[0] * s.r2[1] + s.r1[1] * s.r2[0], s.r1[0] * s.r2[0] - s.r1[1] * s.r2[1]], h: '$\\Delta=\\begin{vmatrix}a_1&b_1\\\\a_2&b_2\\end{vmatrix}$' }; },
    () => { const s = mk(), Dx = s.r1[2] * s.r2[1] - s.r1[1] * s.r2[2]; return { t: `聯立方程式 $${sys(s.r1, s.r2)}$ 的 $\\Delta_x$`, v: Dx, w: [-Dx, s.r1[0] * s.r2[2] - s.r1[2] * s.r2[0], s.D], h: '把 $x$ 的係數換成常數項：$\\Delta_x=\\begin{vmatrix}c_1&b_1\\\\c_2&b_2\\end{vmatrix}$' }; },
    () => { const a = nz(-5, 5), b = nz(-5, 5), m = pick([-3, -2, 3, 4]), bm = b * m;
      return { t: `聯立方程式 $\\begin{cases}${eq(a, b, 1)}\\\\kx${bm < 0 ? '-' : '+'}${Math.abs(bm)}y=2\\end{cases}$ 無解，$k$ 的值`, v: a * m, w: [-a * m, b * m, 2 * a], h: '無解：$\\frac{a_1}{a_2}=\\frac{b_1}{b_2}\\ne\\frac{c_1}{c_2}$' }; },
    () => { const a = ri(-5, 5), b = ri(-5, 5), c = ri(-5, 5), d = ri(-5, 5), D = a * d - b * c, k = ri(2, 5); if (!D) fail();
      return { t: `$${vm('a', 'b', 'c', 'd')}=${D}$，$${vm(k + 'a', k + 'b', 'c', 'd')}$ 的值`, v: k * D, w: [k * k * D, D, -k * D], h: '某一列提出公因數 $k$' }; },
    () => { const D = nz(-12, 12); return { t: `$${vm('a', 'b', 'c', 'd')}=${D}$，$${vm('c', 'd', 'a', 'b')}$ 的值`, v: -D, w: [D, 2 * D, 0], h: '兩列互換，行列式變號' }; },
    () => { const b = nz(-5, 5), c = nz(-5, 5), d = nz(-5, 5), x = ri(-6, 6), D = x * d - b * c; return { t: `$${vm('x', b, c, d)}=${D}$，$x$ 的值`, v: x, w: [-x, frV(D, d) === String(x) ? x + 1 : frV(D, d), D], h: `$${d}x-(${b})(${c})=${D}$` }; }
  ]);
})(window.LG);
