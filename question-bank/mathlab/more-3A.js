/* 數學 3A（二上A版）擴充題庫（2026-12，Classroom Game Center 版）
   單元 1～4、8～10 每個單元再加約 23 題（單元 5～7 原本題目已是其他單元的 2～3 倍）。
   必須在 3B.js 之前載入：3B 版沿用 3A 題目時才會一併帶到。寫法同 3A.js。 */
'use strict';
(function (LG) {
  const { add } = LG.bank.forBook('3A');
  const T = (s, a, e) => ({ s, a, e });
  const C = (prompt, opts, hint, explain) => ({ prompt, opts, hint, explain });
  const M = (tex, v, h, p) => ({ tex, v, h, p });
  const N = (prompt, answer, unit, lens, sci, hint, explain) => ({ prompt, answer, unit, prefix: '', lens, sci, given: '', hint, explain });
  const det = (a, b, c, d) => `\\begin{vmatrix}${a}&${b}\\\\${c}&${d}\\end{vmatrix}`;

  /* ================= 1　弧度量 ================= */
  add(1, 'tf', [
    T('$\\pi$ 弳 $=180^{\\circ}$', true, '半圓的圓心角'),
    T('$\\frac{\\pi}{4}$ 弳 $=45^{\\circ}$', true, '$\\frac{180^{\\circ}}{4}=45^{\\circ}$'),
    T('半徑 $2$、圓心角 $\\frac{\\pi}{3}$ 的扇形，弧長為 $\\frac{2\\pi}{3}$', true, '$s=r\\theta=2\\times\\frac{\\pi}{3}$'),
    T('$\\frac{7\\pi}{6}$ 的終邊在第二象限', false, '$\\frac{7\\pi}{6}=210^{\\circ}$，在第三象限'),
    T('$-\\frac{\\pi}{2}$ 與 $\\frac{3\\pi}{2}$ 是同界角', true, '兩者相差 $2\\pi$'),
    T('圓心角固定時，扇形弧長與半徑成正比', true, '$s=r\\theta$'),
    T('$2$ 弳的角比直角大', true, '$2\\times57.3^{\\circ}\\approx114.6^{\\circ}$'),
    T('扇形面積也可以寫成 $A=\\frac12rs$（$s$ 為弧長）', true, '$\\frac12r^2\\theta=\\frac12r(r\\theta)$')
  ]);
  add(1, 'mc', [
    C('$\\dfrac{5\\pi}{4}$ 弳等於幾度？', ['$225^{\\circ}$', '$250^{\\circ}$', '$135^{\\circ}$', '$315^{\\circ}$'],
      '$\\pi$ 弳 $=180^{\\circ}$', '$\\frac54\\times180^{\\circ}=225^{\\circ}$'),
    C('半徑 $6$、圓心角 $\\dfrac{\\pi}{3}$ 的扇形面積為何？', ['$6\\pi$', '$2\\pi$', '$12\\pi$', '$3\\pi$'],
      '$A=\\frac12r^2\\theta$', '$\\frac12\\times36\\times\\frac{\\pi}{3}=6\\pi$'),
    C('扇形半徑 $4$、弧長 $6$，圓心角為何？', ['$\\dfrac32$ 弳', '$\\dfrac23$ 弳', '$24$ 弳', '$\\dfrac{3\\pi}{2}$ 弳'],
      '$\\theta=\\frac{s}{r}$', '$\\frac64=\\frac32$'),
    C('下列何者與 $\\dfrac{11\\pi}{3}$ 是同界角？', ['$-\\dfrac{\\pi}{3}$', '$\\dfrac{\\pi}{3}$', '$\\dfrac{2\\pi}{3}$', '$-\\dfrac{2\\pi}{3}$'],
      '加減 $2\\pi$ 的整數倍', '$\\frac{11\\pi}{3}-4\\pi=-\\frac{\\pi}{3}$'),
    C('周長 $20$ 的扇形，半徑為 $5$ 時圓心角為何？', ['$2$ 弳', '$4$ 弳', '$\\dfrac{\\pi}{2}$ 弳', '$1$ 弳'],
      '周長 $=2r+s$', '弧長 $20-10=10$，$\\theta=\\frac{10}{5}=2$'),
    C('$\\cos\\dfrac{2\\pi}{3}$ 的值為何？', ['$-\\dfrac12$', '$\\dfrac12$', '$-\\dfrac{\\sqrt3}{2}$', '$\\dfrac{\\sqrt3}{2}$'],
      '$\\frac{2\\pi}{3}=120^{\\circ}$', '$\\cos120^{\\circ}=-\\frac12$')
  ]);
  add(1, 'match', [
    M('\\frac{\\pi}{6}', '30^{\\circ}', '$\\frac{180^{\\circ}}{6}$', '它的度數'),
    M('\\frac{3\\pi}{4}', '135^{\\circ}', '$\\frac34\\times180^{\\circ}$', '它的度數'),
    M('\\frac{5\\pi}{3}', '300^{\\circ}', '$\\frac53\\times180^{\\circ}$', '它的度數'),
    M('\\frac{\\pi}{12}', '15^{\\circ}', '$\\frac{180^{\\circ}}{12}$', '它的度數'),
    M('\\frac{4\\pi}{3}', '240^{\\circ}', '$\\frac43\\times180^{\\circ}$', '它的度數'),
    M('\\frac{\\pi}{9}', '20^{\\circ}', '$\\frac{180^{\\circ}}{9}$', '它的度數')
  ]);
  add(1, 'num', [
    N('半徑 $10$、圓心角 $1.2$ 弳的扇形，弧長是多少？', 12, '', 's=r\\theta', '10\\times1.2=12',
      '$s=r\\theta$', '$10\\times1.2=12$'),
    N('$\\dfrac{7\\pi}{9}$ 弳是幾度？', 140, '度', '\\frac79\\times180^{\\circ}', '140^{\\circ}',
      '$\\pi$ 弳 $=180^{\\circ}$', '$\\frac79\\times180=140$'),
    N('半徑 $4$、圓心角 $2$ 弳的扇形面積是多少？', 16, '', 'A=\\frac12r^2\\theta', '\\frac12\\times16\\times2=16',
      '$A=\\frac12r^2\\theta$', '$\\frac12\\times16\\times2=16$')
  ]);

  /* ================= 2　三角函數的圖形 ================= */
  add(2, 'tf', [
    T('$y=\\sin x$ 的週期是 $2\\pi$', true, '正弦函數每 $2\\pi$ 重複一次'),
    T('$y=\\cos x$ 的最大值是 $1$', true, '$-1\\le\\cos x\\le1$'),
    T('$y=\\tan x$ 的週期是 $2\\pi$', false, '正切函數的週期是 $\\pi$'),
    T('$y=3\\sin x$ 的振幅是 $3$', true, '振幅是 $|a|$'),
    T('$y=\\sin2x$ 的週期是 $4\\pi$', false, '週期是 $\\frac{2\\pi}{2}=\\pi$'),
    T('$y=\\sin x$ 的圖形對稱於原點', true, '$\\sin(-x)=-\\sin x$'),
    T('$y=\\cos x$ 的圖形對稱於 $y$ 軸', true, '$\\cos(-x)=\\cos x$'),
    T('$y=\\sin x+2$ 的最小值是 $1$', true, '$-1+2=1$')
  ]);
  add(2, 'mc', [
    C('$y=2\\sin3x$ 的週期為何？', ['$\\dfrac{2\\pi}{3}$', '$6\\pi$', '$\\dfrac{\\pi}{3}$', '$2\\pi$'],
      '$y=a\\sin bx$ 的週期是 $\\frac{2\\pi}{|b|}$', '$\\frac{2\\pi}{3}$'),
    C('$y=-4\\cos x+1$ 的最大值為何？', ['$5$', '$1$', '$-3$', '$4$'],
      '$-4\\cos x$ 的範圍是 $[-4,4]$', '$4+1=5$'),
    C('$y=\\sin\\left(x-\\dfrac{\\pi}{3}\\right)$ 的圖形是由 $y=\\sin x$ 如何平移得到？', ['向右平移 $\\dfrac{\\pi}{3}$', '向左平移 $\\dfrac{\\pi}{3}$', '向上平移 $\\dfrac{\\pi}{3}$', '向下平移 $\\dfrac{\\pi}{3}$'],
      '$x$ 換成 $x-h$ 是向右平移 $h$', '向右平移 $\\frac{\\pi}{3}$'),
    C('$y=\\tan2x$ 的週期為何？', ['$\\dfrac{\\pi}{2}$', '$\\pi$', '$2\\pi$', '$\\dfrac{\\pi}{4}$'],
      '$y=\\tan bx$ 的週期是 $\\frac{\\pi}{|b|}$', '$\\frac{\\pi}{2}$'),
    C('在 $0\\le x<2\\pi$ 中，$\\sin x=\\dfrac12$ 有幾個解？', ['$2$', '$1$', '$3$', '$4$'],
      '畫 $y=\\sin x$ 與 $y=\\frac12$', '$x=\\frac{\\pi}{6},\\frac{5\\pi}{6}$'),
    C('$y=\\sin x$ 在 $0\\le x\\le2\\pi$ 中的最小值發生在？', ['$x=\\dfrac{3\\pi}{2}$', '$x=\\pi$', '$x=\\dfrac{\\pi}{2}$', '$x=2\\pi$'],
      '$\\sin x=-1$ 的位置', '$\\sin\\frac{3\\pi}{2}=-1$')
  ]);
  add(2, 'match', [
    M('y=\\sin4x', '\\frac{\\pi}{2}', '$\\frac{2\\pi}{4}$', '它的週期'),
    M('y=\\cos\\frac{x}{2}', '4\\pi', '$\\frac{2\\pi}{\\frac{1}{2}}$', '它的週期'),
    M('y=\\tan x', '\\pi', '正切的週期', '它的週期'),
    M('y=5\\sin x', '2\\pi', '振幅不影響週期', '它的週期'),
    M('y=\\cos3x', '\\frac{2\\pi}{3}', '$\\frac{2\\pi}{3}$', '它的週期'),
    M('y=\\tan\\frac{x}{3}', '3\\pi', '$\\frac{\\pi}{\\frac{1}{3}}$', '它的週期')
  ]);
  add(2, 'num', [
    N('$y=7\\sin x-2$ 的最大值是多少？', 5, '', '7\\sin x-2', '7-2=5',
      '$\\sin x$ 最大是 $1$', '$7-2=5$'),
    N('$y=\\sin x$ 在 $0\\le x\\le10\\pi$ 中與 $x$ 軸有幾個交點？', 11, '個', '\\sin x=0', 'x=0,\\pi,2\\pi,\\dots,10\\pi',
      '$\\sin x=0$ 時 $x=k\\pi$', '$k=0,1,\\dots,10$，共 $11$ 個'),
    N('$y=3\\cos2x+4$ 的最大值與最小值相差多少？', 6, '', '7-1', '6',
      '最大 $3+4$、最小 $-3+4$', '$7-1=6$')
  ]);

  /* ================= 3　三角的和差角公式 ================= */
  add(3, 'tf', [
    T('$\\sin(\\alpha+\\beta)=\\sin\\alpha+\\sin\\beta$', false, '應為 $\\sin\\alpha\\cos\\beta+\\cos\\alpha\\sin\\beta$'),
    T('$\\cos(\\alpha-\\beta)=\\cos\\alpha\\cos\\beta+\\sin\\alpha\\sin\\beta$', true, '餘弦差角公式'),
    T('$\\sin2\\theta=2\\sin\\theta\\cos\\theta$', true, '二倍角公式'),
    T('$\\cos2\\theta=1-2\\sin^{2}\\theta$', true, '二倍角公式的一種形式'),
    T('$\\sin15^{\\circ}=\\frac{\\sqrt6-\\sqrt2}{4}$', true, '$\\sin(45^{\\circ}-30^{\\circ})$'),
    T('$\\tan(\\alpha+\\beta)=\\frac{\\tan\\alpha+\\tan\\beta}{1+\\tan\\alpha\\tan\\beta}$', false, '分母是 $1-\\tan\\alpha\\tan\\beta$'),
    T('$\\cos^{2}\\theta=\\frac{1+\\cos2\\theta}{2}$', true, '半角（降冪）公式'),
    T('$\\sin2\\theta=2\\sin\\theta$', false, '應為 $2\\sin\\theta\\cos\\theta$')
  ]);
  add(3, 'mc', [
    C('$\\cos75^{\\circ}$ 的值為何？', ['$\\dfrac{\\sqrt6-\\sqrt2}{4}$', '$\\dfrac{\\sqrt6+\\sqrt2}{4}$', '$\\dfrac{\\sqrt3-1}{2}$', '$\\dfrac{\\sqrt2}{4}$'],
      '$75^{\\circ}=45^{\\circ}+30^{\\circ}$', '$\\frac{\\sqrt2}{2}\\cdot\\frac{\\sqrt3}{2}-\\frac{\\sqrt2}{2}\\cdot\\frac12$'),
    C('$\\sin\\theta=\\dfrac35$，$\\theta$ 為銳角，則 $\\sin2\\theta=$？', ['$\\dfrac{24}{25}$', '$\\dfrac65$', '$\\dfrac{7}{25}$', '$\\dfrac{12}{25}$'],
      '先求 $\\cos\\theta=\\frac45$', '$2\\times\\frac35\\times\\frac45=\\frac{24}{25}$'),
    C('$\\cos\\theta=\\dfrac45$，則 $\\cos2\\theta=$？', ['$\\dfrac{7}{25}$', '$\\dfrac85$', '$-\\dfrac{7}{25}$', '$\\dfrac{24}{25}$'],
      '$\\cos2\\theta=2\\cos^2\\theta-1$', '$2\\times\\frac{16}{25}-1=\\frac{7}{25}$'),
    C('$\\tan\\alpha=2$、$\\tan\\beta=3$，則 $\\tan(\\alpha+\\beta)=$？', ['$-1$', '$1$', '$5$', '$-5$'],
      '$\\frac{\\tan\\alpha+\\tan\\beta}{1-\\tan\\alpha\\tan\\beta}$', '$\\frac{5}{1-6}=-1$'),
    C('$\\sin20^{\\circ}\\cos40^{\\circ}+\\cos20^{\\circ}\\sin40^{\\circ}=$？', ['$\\dfrac{\\sqrt3}{2}$', '$\\dfrac12$', '$\\dfrac{\\sqrt2}{2}$', '$1$'],
      '正弦和角公式反著用', '$\\sin60^{\\circ}=\\frac{\\sqrt3}{2}$'),
    C('$\\cos^{2}15^{\\circ}-\\sin^{2}15^{\\circ}=$？', ['$\\dfrac{\\sqrt3}{2}$', '$\\dfrac12$', '$1$', '$\\dfrac{\\sqrt2}{2}$'],
      '$\\cos^2\\theta-\\sin^2\\theta=\\cos2\\theta$', '$\\cos30^{\\circ}=\\frac{\\sqrt3}{2}$')
  ]);
  add(3, 'match', [
    M('\\sin105^{\\circ}', '\\frac{\\sqrt6+\\sqrt2}{4}', '$\\sin(60^{\\circ}+45^{\\circ})$', '它的值'),
    M('\\tan15^{\\circ}', '2-\\sqrt3', '$\\tan(45^{\\circ}-30^{\\circ})$', '它的值'),
    M('2\\sin15^{\\circ}\\cos15^{\\circ}', '1/2', '$\\sin30^{\\circ}$', '它的值'),
    M('\\cos^{2}22.5^{\\circ}-\\sin^{2}22.5^{\\circ}', '\\frac{\\sqrt2}{2}', '$\\cos45^{\\circ}$', '它的值'),
    M('\\tan75^{\\circ}', '2+\\sqrt3', '$\\tan(45^{\\circ}+30^{\\circ})$', '它的值'),
    M('\\cos^{2}75^{\\circ}+\\sin^{2}75^{\\circ}', '1', '平方關係', '它的值')
  ]);
  add(3, 'num', [
    N('$\\tan\\alpha=\\dfrac12$、$\\tan\\beta=\\dfrac13$，$\\tan(\\alpha+\\beta)$ 是多少？', 1, '', '\\frac{\\frac12+\\frac13}{1-\\frac16}', '\\frac{\\frac{5}{6}}{\\frac{5}{6}}=1',
      '正切和角公式', '$\\frac{\\frac{5}{6}}{\\frac{5}{6}}=1$'),
    N('$2(\\sin15^{\\circ}+\\cos15^{\\circ})^{2}$ 的值是多少？', 3, '', '2(1+2\\sin15^{\\circ}\\cos15^{\\circ})', '2(1+\\sin30^{\\circ})=3',
      '展開後用 $\\sin^2+\\cos^2=1$', '$2\\left(1+\\frac12\\right)=3$'),
    N('$\\cos\\theta=\\dfrac35$（$\\theta$ 為銳角），$25\\sin2\\theta$ 是多少？', 24, '', '25\\times2\\times\\frac45\\times\\frac35', '24',
      '先求 $\\sin\\theta=\\frac45$', '$\\sin2\\theta=\\frac{24}{25}$，乘 $25$ 得 $24$')
  ]);

  /* ================= 4　正餘弦的疊合 ================= */
  add(4, 'tf', [
    T('$\\sin x+\\cos x$ 的最大值是 $\\sqrt2$', true, '$\\sqrt{1^2+1^2}$'),
    T('$3\\sin x+4\\cos x$ 的最大值是 $7$', false, '最大值是 $\\sqrt{3^2+4^2}=5$'),
    T('$\\sin x+\\sqrt3\\cos x=2\\sin\\left(x+\\frac{\\pi}{3}\\right)$', true, '$2\\left(\\frac12\\sin x+\\frac{\\sqrt3}{2}\\cos x\\right)$'),
    T('$a\\sin x+b\\cos x$ 的最小值是 $-\\sqrt{a^{2}+b^{2}}$', true, '疊合後振幅為 $\\sqrt{a^2+b^2}$'),
    T('$\\sin x-\\cos x=\\sqrt2\\sin\\left(x-\\frac{\\pi}{4}\\right)$', true, '展開右式即可驗證'),
    T('$5\\sin x-12\\cos x$ 的值域是 $[-13,13]$', true, '$\\sqrt{25+144}=13$'),
    T('$\\sqrt3\\sin x-\\cos x$ 的週期是 $\\pi$', false, '疊合後仍是 $\\sin(x+\\phi)$ 型，週期 $2\\pi$'),
    T('$\\sin x+\\cos x=2$ 有實數解', false, '最大值只有 $\\sqrt2<2$')
  ]);
  add(4, 'mc', [
    C('$\\sqrt3\\sin x+\\cos x$ 可疊合成？', ['$2\\sin\\left(x+\\dfrac{\\pi}{6}\\right)$', '$2\\sin\\left(x+\\dfrac{\\pi}{3}\\right)$', '$\\sqrt2\\sin\\left(x+\\dfrac{\\pi}{6}\\right)$', '$4\\sin\\left(x+\\dfrac{\\pi}{6}\\right)$'],
      '$r=\\sqrt{3+1}=2$', '$2\\left(\\frac{\\sqrt3}{2}\\sin x+\\frac12\\cos x\\right)=2\\sin\\left(x+\\frac{\\pi}{6}\\right)$'),
    C('$6\\sin x+8\\cos x+1$ 的最大值為何？', ['$11$', '$15$', '$10$', '$9$'],
      '$\\sqrt{36+64}=10$', '$10+1=11$'),
    C('$\\sin x-\\sqrt3\\cos x$ 的最小值為何？', ['$-2$', '$-1-\\sqrt3$', '$-\\sqrt2$', '$-4$'],
      '$\\sqrt{1+3}=2$', '最小值 $-2$'),
    C('$y=\\sin x+\\cos x$ 的週期為何？', ['$2\\pi$', '$\\pi$', '$\\sqrt2\\pi$', '$4\\pi$'],
      '疊合成 $\\sqrt2\\sin\\left(x+\\frac{\\pi}{4}\\right)$', '週期 $2\\pi$'),
    C('在 $0\\le x<2\\pi$ 中，$\\sin x+\\cos x$ 的最大值發生在？', ['$x=\\dfrac{\\pi}{4}$', '$x=\\dfrac{\\pi}{2}$', '$x=0$', '$x=\\dfrac{3\\pi}{4}$'],
      '$\\sqrt2\\sin\\left(x+\\frac{\\pi}{4}\\right)$ 最大時 $x+\\frac{\\pi}{4}=\\frac{\\pi}{2}$', '$x=\\frac{\\pi}{4}$'),
    C('$a\\sin x+3\\cos x$ 的最大值為 $5$（$a>0$），則 $a=$？', ['$4$', '$2$', '$\\sqrt{34}$', '$8$'],
      '$\\sqrt{a^2+9}=5$', '$a^2=16$，$a=4$')
  ]);
  add(4, 'match', [
    M('\\sin x+\\cos x', '\\sqrt2', '$\\sqrt{1+1}$', '它的最大值'),
    M('5\\sin x+12\\cos x', '13', '$\\sqrt{25+144}$', '它的最大值'),
    M('\\sqrt3\\sin x-\\cos x', '2', '$\\sqrt{3+1}$', '它的最大值'),
    M('8\\sin x-6\\cos x', '10', '$\\sqrt{64+36}$', '它的最大值'),
    M('2\\sin x+\\cos x', '\\sqrt5', '$\\sqrt{4+1}$', '它的最大值'),
    M('\\sin x+2\\sqrt2\\cos x', '3', '$\\sqrt{1+8}$', '它的最大值')
  ]);
  add(4, 'num', [
    N('$7\\sin x+24\\cos x$ 的最大值是多少？', 25, '', '\\sqrt{7^2+24^2}', '\\sqrt{625}=25',
      '最大值 $\\sqrt{a^2+b^2}$', '$\\sqrt{49+576}=25$'),
    N('$y=3\\sin x+4\\cos x+10$ 的最大值是多少？', 15, '', '5+10', '15',
      '$3\\sin x+4\\cos x$ 最大是 $5$', '$5+10=15$'),
    N('$(\\sin x+\\sqrt3\\cos x)^{2}$ 的最大值是多少？', 4, '', '\\left(2\\sin\\left(x+\\frac{\\pi}{3}\\right)\\right)^2', '2^2=4',
      '先疊合', '$\\sin x+\\sqrt3\\cos x$ 的範圍是 $[-2,2]$，平方最大 $4$')
  ]);

  /* ================= 8　平面向量 ================= */
  add(8, 'tf', [
    T('零向量的長度為 $0$', true, '零向量的定義'),
    T('$\\overrightarrow{AB}=-\\overrightarrow{BA}$', true, '長度相同、方向相反'),
    T('$|\\vec a+\\vec b|=|\\vec a|+|\\vec b|$ 恆成立', false, '只有同方向時才相等'),
    T('$\\overrightarrow{AB}+\\overrightarrow{BC}=\\overrightarrow{AC}$', true, '向量加法的三角形法'),
    T('向量 $(3,4)$ 的長度為 $5$', true, '$\\sqrt{9+16}=5$'),
    T('$\\vec a=(2,1)$ 與 $\\vec b=(4,2)$ 平行', true, '$\\vec b=2\\vec a$'),
    T('長度相等的兩個向量一定相等', false, '方向也必須相同'),
    T('$A(1,2)$、$B(4,6)$，則 $\\overrightarrow{AB}=(3,4)$', true, '終點減始點')
  ]);
  add(8, 'mc', [
    C('$A(2,-1)$、$B(-1,3)$，$\\overrightarrow{AB}=$？', ['$(-3,4)$', '$(3,-4)$', '$(1,2)$', '$(-1,2)$'],
      '終點減始點', '$(-1-2,\\ 3-(-1))=(-3,4)$'),
    C('$\\vec a=(1,2)$、$\\vec b=(3,-1)$，$2\\vec a-\\vec b=$？', ['$(-1,5)$', '$(5,3)$', '$(-1,3)$', '$(1,5)$'],
      '分量各自運算', '$(2-3,\\ 4+1)=(-1,5)$'),
    C('與 $(3,-4)$ 同方向的單位向量為何？', ['$\\left(\\dfrac35,-\\dfrac45\\right)$', '$\\left(-\\dfrac35,\\dfrac45\\right)$', '$(3,-4)$', '$\\left(\\dfrac45,-\\dfrac35\\right)$'],
      '除以自己的長度', '長度 $5$，$\\left(\\frac35,-\\frac45\\right)$'),
    C('$(k,6)$ 與 $(2,3)$ 平行，則 $k=$？', ['$4$', '$9$', '$-4$', '$1$'],
      '分量成比例', '$\\frac k2=\\frac63$，$k=4$'),
    C('$\\overrightarrow{AB}-\\overrightarrow{CB}=$？', ['$\\overrightarrow{AC}$', '$\\overrightarrow{CA}$', '$\\overrightarrow{BC}$', '$\\vec0$'],
      '$-\\overrightarrow{CB}=\\overrightarrow{BC}$', '$\\overrightarrow{AB}+\\overrightarrow{BC}=\\overrightarrow{AC}$'),
    C('平行四邊形 $ABCD$ 中，$\\overrightarrow{AB}+\\overrightarrow{AD}=$？', ['$\\overrightarrow{AC}$', '$\\overrightarrow{BD}$', '$\\overrightarrow{DB}$', '$\\overrightarrow{CA}$'],
      '平行四邊形法', '從同一點出發的兩邊相加是對角線 $\\overrightarrow{AC}$')
  ]);
  add(8, 'match', [
    M('|(6,8)|', '10', '$\\sqrt{36+64}$', '它的值'),
    M('|(-5,12)|', '13', '$\\sqrt{25+144}$', '它的值'),
    M('|(1,1)|', '\\sqrt2', '$\\sqrt{1+1}$', '它的值'),
    M('|(2,-3)|', '\\sqrt{13}', '$\\sqrt{4+9}$', '它的值'),
    M('|(0,-7)|', '7', '$\\sqrt{0+49}$', '它的值'),
    M('|(1,\\sqrt3)|', '2', '$\\sqrt{1+3}$', '它的值')
  ]);
  add(8, 'num', [
    N('向量 $(9,12)$ 的長度是多少？', 15, '', '\\sqrt{81+144}', '\\sqrt{225}=15',
      '$|(a,b)|=\\sqrt{a^2+b^2}$', '$\\sqrt{225}=15$'),
    N('$\\vec a=(2,3)$、$\\vec b=(1,-1)$，$|\\vec a+3\\vec b|^{2}$ 是多少？', 25, '', '\\vec a+3\\vec b=(5,0)', '5^2=25',
      '先算出向量再求長度', '$(2+3,\\ 3-3)=(5,0)$，長度平方 $25$'),
    N('$A(1,1)$、$B(7,9)$，$|\\overrightarrow{AB}|$ 是多少？', 10, '', '\\overrightarrow{AB}=(6,8)', '\\sqrt{100}=10',
      '先求 $\\overrightarrow{AB}$', '$(6,8)$ 的長度是 $10$')
  ]);

  /* ================= 9　平面向量的運算 ================= */
  add(9, 'tf', [
    T('$\\vec a\\cdot\\vec b=|\\vec a||\\vec b|\\cos\\theta$', true, '內積的定義'),
    T('兩個非零向量的內積為 $0$ 時互相垂直', true, '$\\cos\\theta=0$'),
    T('$(1,2)\\cdot(3,4)=11$', true, '$3+8=11$'),
    T('$\\vec a\\cdot\\vec a=|\\vec a|^{2}$', true, '夾角為 $0$'),
    T('兩向量的內積結果是一個向量', false, '內積是一個實數'),
    T('$(2,1)$ 與 $(1,-2)$ 互相垂直', true, '$2-2=0$'),
    T('兩向量夾角為鈍角時，內積為正', false, '鈍角時 $\\cos\\theta<0$，內積為負'),
    T('$\\vec a\\cdot\\vec b=\\vec b\\cdot\\vec a$', true, '內積有交換律')
  ]);
  add(9, 'mc', [
    C('$\\vec a=(2,-1)$、$\\vec b=(3,4)$，$\\vec a\\cdot\\vec b=$？', ['$2$', '$10$', '$-2$', '$5$'],
      '對應分量相乘再相加', '$6-4=2$'),
    C('$|\\vec a|=3$、$|\\vec b|=4$，夾角 $60^{\\circ}$，$\\vec a\\cdot\\vec b=$？', ['$6$', '$12$', '$6\\sqrt3$', '$3$'],
      '$|\\vec a||\\vec b|\\cos\\theta$', '$12\\times\\frac12=6$'),
    C('$(1,k)$ 與 $(4,-2)$ 垂直，則 $k=$？', ['$2$', '$-2$', '$\\dfrac12$', '$8$'],
      '內積為 $0$', '$4-2k=0$，$k=2$'),
    C('$(1,1)$ 與 $(1,0)$ 的夾角為何？', ['$45^{\\circ}$', '$30^{\\circ}$', '$60^{\\circ}$', '$90^{\\circ}$'],
      '$\\cos\\theta=\\frac{\\vec a\\cdot\\vec b}{|\\vec a||\\vec b|}$', '$\\cos\\theta=\\frac{1}{\\sqrt2}$，$\\theta=45^{\\circ}$'),
    C('$|\\vec a|=2$、$|\\vec b|=3$、$\\vec a\\cdot\\vec b=3$，則 $|\\vec a+\\vec b|=$？', ['$\\sqrt{19}$', '$5$', '$\\sqrt{13}$', '$\\sqrt7$'],
      '$|\\vec a+\\vec b|^2=|\\vec a|^2+2\\vec a\\cdot\\vec b+|\\vec b|^2$', '$4+6+9=19$'),
    C('$\\vec a=(3,4)$ 在 $\\vec b=(1,0)$ 上的正射影為何？', ['$(3,0)$', '$(0,4)$', '$(3,4)$', '$(4,0)$'],
      '$\\frac{\\vec a\\cdot\\vec b}{|\\vec b|^2}\\vec b$', '$\\frac{3}{1}(1,0)=(3,0)$')
  ]);
  add(9, 'match', [
    M('(1,3)\\cdot(2,1)', '5', '$2+3$', '它的值'),
    M('(2,2)\\cdot(3,-3)', '0', '$6-6$，兩向量垂直', '它的值'),
    M('(-1,4)\\cdot(2,1)', '2', '$-2+4$', '它的值'),
    M('(3,0)\\cdot(5,7)', '15', '$15+0$', '它的值'),
    M('(2,-3)\\cdot(1,1)', '-1', '$2-3$', '它的值'),
    M('(4,1)\\cdot(1,4)', '8', '$4+4$', '它的值')
  ]);
  add(9, 'num', [
    N('$|\\vec a|=5$、$|\\vec b|=4$，夾角 $60^{\\circ}$，$\\vec a\\cdot\\vec b$ 是多少？', 10, '', '5\\times4\\times\\cos60^{\\circ}', '20\\times\\frac12=10',
      '$|\\vec a||\\vec b|\\cos\\theta$', '$20\\times\\frac12=10$'),
    N('$|\\vec a|=3$、$|\\vec b|=4$、$\\vec a\\perp\\vec b$，$|\\vec a-\\vec b|$ 是多少？', 5, '', '\\sqrt{9-0+16}', '5',
      '垂直時內積為 $0$', '$|\\vec a-\\vec b|^2=9+16=25$'),
    N('$\\vec a=(6,8)$，$\\vec a\\cdot\\vec a$ 是多少？', 100, '', '36+64', '100',
      '$\\vec a\\cdot\\vec a=|\\vec a|^2$', '$36+64=100$')
  ]);

  /* ================= 10　二元一次聯立方程式 ================= */
  add(10, 'tf', [
    T(`$${det('a', 'b', 'c', 'd')}=ad-bc$`, true, '二階行列式的定義'),
    T('$\\Delta\\ne0$ 時，二元一次聯立方程式恰有一組解', true, '克拉瑪公式'),
    T('$\\Delta=0$ 時，聯立方程式一定無解', false, '也可能有無限多組解'),
    T('行列式的兩列互換，值會變號', true, '行列式的性質'),
    T(`$${det(2, 4, 1, 2)}=0$`, true, '$4-4=0$'),
    T('行列式某一列乘以 $k$，行列式的值也乘以 $k$', true, '行列式的性質'),
    T('兩直線平行時，聯立方程式有無限多組解', false, '平行不重合時無解'),
    T(`$${det(1, 2, 3, 4)}=2$`, false, '$4-6=-2$')
  ]);
  add(10, 'mc', [
    C('$\\begin{cases}2x+y=7\\\\x-y=2\\end{cases}$ 的解為何？', ['$x=3,\\ y=1$', '$x=1,\\ y=3$', '$x=2,\\ y=3$', '$x=3,\\ y=-1$'],
      '兩式相加消去 $y$', '$3x=9$，$x=3$，$y=1$'),
    C(`$${det(3, -2, 5, 4)}=$？`, ['$22$', '$2$', '$-22$', '$7$'],
      '$ad-bc$', '$12-(-10)=22$'),
    C('$\\begin{cases}x+ay=1\\\\2x+4y=3\\end{cases}$ 無解，則 $a=$？', ['$2$', '$4$', '$\\dfrac12$', '$-2$'],
      '無解時 $\\Delta=0$', '$4-2a=0$，$a=2$；此時 $\\Delta_x=4-6\\ne0$，確實無解'),
    C('克拉瑪公式中，$x=$？', ['$\\dfrac{\\Delta_x}{\\Delta}$', '$\\dfrac{\\Delta}{\\Delta_x}$', '$\\Delta_x\\Delta$', '$\\Delta-\\Delta_x$'],
      '$\\Delta\\ne0$ 時', '$x=\\frac{\\Delta_x}{\\Delta}$、$y=\\frac{\\Delta_y}{\\Delta}$'),
    C(`若 $${det('a', 'b', 'c', 'd')}=5$，則 $${det('2a', '2b', 'c', 'd')}=$？`, ['$10$', '$20$', '$5$', '$-10$'],
      '某一列乘以 $2$', '$2\\times5=10$'),
    C('向量 $(3,1)$、$(1,2)$ 所張成的平行四邊形面積為何？', ['$5$', '$7$', '$\\dfrac52$', '$1$'],
      '面積 $=$ 行列式的絕對值', `$\\left|${det(3, 1, 1, 2)}\\right|=|6-1|=5$`)
  ]);
  add(10, 'match', [
    M(det(2, 3, 1, 4), '5', '$8-3$', '它的值'),
    M(det(5, 2, 3, 1), '-1', '$5-6$', '它的值'),
    M(det(1, -1, 2, 1), '3', '$1-(-2)$', '它的值'),
    M(det(4, 6, 2, 3), '0', '$12-12$', '它的值'),
    M(det(3, 1, -2, 4), '14', '$12-(-2)$', '它的值'),
    M(det(-1, 2, 3, -4), '-2', '$4-6$', '它的值')
  ]);
  add(10, 'num', [
    N('$\\begin{cases}3x+2y=12\\\\x-y=-1\\end{cases}$ 的解中，$x+y$ 是多少？', 5, '', 'x=2,\\ y=3', '2+3=5',
      '用 $x=y-1$ 代入', '$3(y-1)+2y=12$，$y=3$，$x=2$'),
    N(`$${det(7, 3, 2, 5)}$ 的值是多少？`, 29, '', '7\\times5-3\\times2', '35-6=29',
      '$ad-bc$', '$35-6=29$'),
    N('以 $(0,0)$、$(4,1)$、$(2,5)$ 為頂點的三角形面積是多少？', 9, '', `\\frac12\\left|${det(4, 1, 2, 5)}\\right|`, '\\frac12\\times18=9',
      '三角形面積是行列式絕對值的一半', '$\\frac12|20-2|=9$')
  ]);
})(window.LG);
