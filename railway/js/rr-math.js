/* 把題庫的純文字題目排成課本的寫法（礦車競速、賓果連線、滾球迷宮共用）
   題庫只存純文字（(x² − 1)/(x − 1)、2 的 (x + 1) 次方、a、AB…），顯示時才排版，所以舊的作答紀錄、錯題檢討也一樣是課本寫法。
   對照的課本：翰林數學(1)、龍騰數學 3A／3B、南一選修甲／乙。做兩件事：
   一、rewrite()：把「用說的」句子換成課本記號：
       2 的 3 次方 → 2³、以 a 為底、64 的對數 → log 下標 a、log₁₀ → log、x 趨近 2 時，… 的極限 → lim、
       行列式 → 兩條直線、聯立方程式與分段函數 → 左大括號、0.8585…（85 一直循環） → 循環節上橫線、1x → x。
   二、排版：分數用水平分數線、根號有上方橫線、真正的上下標、變數斜體而 sin／cos／log 直立、
       括號裡有分數時括號跟著變高；線段上方橫線；「平面向量」單元的向量上方加半邊箭號。 */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CSS = `
.mx{font-family:"Times New Roman",Tinos,"Liberation Serif","Noto Serif",serif;font-size:1.1em;font-style:normal;letter-spacing:0}
.mcm{position:relative;top:.22em;left:-.14em}
.mx i,.mx .mv,.mx .ms{font-style:italic;font-weight:inherit}
.mv,.ms{position:relative;display:inline-block;line-height:1;white-space:nowrap}
.mv{margin:0 .05em}
.mv::before,.mv::after,.ms::before{content:"";position:absolute;background:currentColor;height:max(1.5px,.06em);border-radius:.04em}
.mv::before,.ms::before{left:.06em;right:0;bottom:1em}
.mv::after{right:0;bottom:1em;width:.27em;transform-origin:100% 50%;transform:rotate(36deg)}
.mv.lo::before,.mv.lo::after{bottom:.84em}
.mv.lo::before{left:-.04em;right:-.06em}.mv.lo::after{right:-.06em;width:.23em}
.mx .rep{font-style:normal}.mx .rep::before{left:.03em;right:.03em;bottom:.86em}
.mf{display:inline-flex;flex-direction:column;align-items:stretch;vertical-align:middle;text-align:center;white-space:nowrap;line-height:1.16;font-size:.94em;margin:.1em .14em}
.mf>span{padding:0 .16em}.mf>span:first-child{border-bottom:max(1.3px,.055em) solid currentColor;padding-bottom:.03em}.mf>span:last-child{padding-top:.05em}
.mf .mf{font-size:.8em}
.mu,.ml{font-size:.68em;line-height:0;position:relative;vertical-align:baseline;white-space:nowrap}
.mu{top:-.56em;margin-left:.06em}.ml{top:.3em;margin-left:.03em}
.mu.hi{top:-1.5em}.mu.fr{top:-.72em}.mu .mf{font-size:.86em;line-height:1.05;margin:0 .06em}
.mr{display:inline-block;position:relative;white-space:nowrap;line-height:1.12;padding:.1em .08em 0 .62em;margin:0 .04em;vertical-align:baseline}
.mr::before{content:"";position:absolute;left:.58em;right:0;top:0;height:max(1.3px,.055em);background:currentColor}
.mr>svg{position:absolute;left:0;top:0;width:.6em;height:100%;overflow:visible}
.mr.tl{vertical-align:middle}
.mg{display:inline-block;position:relative;white-space:nowrap;vertical-align:middle;line-height:1.16;padding:0 .3em;margin:0 .04em}
.mg::before,.mg::after{content:"";position:absolute;top:.02em;bottom:.02em;width:.2em;border:0 solid currentColor;box-sizing:border-box}
.mg::before{left:.04em;border-left-width:max(1.4px,.065em)}.mg::after{right:.04em;border-right-width:max(1.4px,.065em)}
.mg.p::before{border-radius:.22em 0 0 .22em/50% 0 0 50%}.mg.p::after{border-radius:0 .22em .22em 0/0 50% 50% 0}
.mg.q::before,.mg.q::after{border-top-width:max(1.4px,.065em);border-bottom-width:max(1.4px,.065em)}
.mg.b::before,.mg.b::after{width:0}
.mlim{display:inline-flex;flex-direction:column;align-items:center;line-height:1;vertical-align:baseline;margin:0 .16em 0 .04em;white-space:nowrap}
.mlim>small{font-size:.62em;line-height:1.05;font-weight:inherit}
.mint{display:inline-flex;align-items:center;vertical-align:middle;white-space:nowrap;margin-right:.1em}
.mint>b{font-weight:400;font-size:1.65em;line-height:1;transform:scaleX(.85)}
.mint>span{display:flex;flex-direction:column;justify-content:space-between;height:2.7em;font-size:.62em;line-height:1.05;text-align:left}
.mint>span>span:first-child{margin-left:.12em}.mint>span>span:last-child{margin-left:-.3em}
.md,.mb{display:inline-grid;vertical-align:middle;white-space:nowrap;line-height:1.22;margin:.08em .16em}
.md{grid-template-columns:auto auto;column-gap:.7em;padding:0 .36em;border:solid currentColor;border-width:0 max(1.3px,.055em);text-align:center}
.mb{position:relative;padding-left:.52em;grid-template-columns:auto;text-align:left}.mb.two{grid-template-columns:auto auto;column-gap:.1em}
.mb>svg{position:absolute;left:0;top:0;width:.42em;height:100%;overflow:visible}
.ma{display:inline-block;width:.12em}
.mr path,.mb path{fill:none;stroke:currentColor;stroke-width:max(1.3px,.06em);vector-effect:non-scaling-stroke;stroke-linejoin:round;stroke-linecap:round}`;
let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const el = document.createElement('style'); el.textContent = CSS; document.head.append(el);
}

// ===== 一、句子換成課本記號。下面這幾個是內部標記（私用字元），只在這個檔案裡用
const SUP = '\uE000', END = '\uE001', SUB = '\uE002', LIM = '\uE003', CASE = '\uE004', DET = '\uE005', BAR = '\uE006', COL = '\uE010', ROW = '\uE011';
const PAR = '\\((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*\\)', NUM = '\\d+(?:\\.\\d+)?', SN = `−?${NUM}`;
const IDX = { 'ₙ': 'n', 'ₖ': 'k', 'ⱼ': 'j' };
const bare = s => /^\(.*\)$/.test(s) ? s.slice(1, -1) : s;
const RE_POW = new RegExp(`(${PAR}|−?\\d+\\/\\d+|−?${NUM}|(?<![A-Za-z])[a-z]) 的 (${PAR}|−?\\d+\\/\\d+|${SN}|[a-zA-Z](?![A-Za-z])) 次方`, 'g');
const RE_LOG = new RegExp(`以 (${SN}(?:\\/\\d+)?|[a-z]) 為底、(${SN}(?:\\/\\d+)?|[a-z]) 的對數`, 'g');
const RE_LIM = /(?:當 )?([a-z]) (?:從(左|右)邊趨近|趨近|→) ?(無窮大|−?\d+)(?: ?時)?(，| 的極限是多少)/;
const EQ = '−?[\\dk]*[xy](?: [+−] \\d*k?[xy])+ = −?\\d+', RE_SYS = new RegExp(`(${EQ})[、，](${EQ})`);
const COND = '[a-z] [<>≤≥] −?\\d+';

const loose = e => { let s = e, t; do { t = s; s = s.replace(/\([^()]*\)|\[[^\[\]]*\]/g, '#'); } while (s !== t); return /\S [+−] /.test(s.replace(/\|[^|]*\|/g, '#')); };
function limits(s) {
  const lim = (v, to, side) => `${LIM}${v}→${to === '無窮大' ? '∞' : to}${side === '左' ? '⁻' : side === '右' ? '⁺' : ''}${END}`;
  const each = (txt, L) => txt.replace(/(則 )?(?:數列 |函數 )?([^，。、？]+?) 的極限(是多少|是 |存在)/g, (all, pre = '', e, tail) => {
    let l = L;
    if (!l) { const k = e.match(/[ₙₖⱼ]/); if (!k) return all; l = lim(IDX[k[0]], '無窮大'); }
    const end = tail === '是多少' ? ' 的值是多少' : tail === '是 ' ? ' = ' : ' 存在', eq = e.indexOf(' = ');
    if (eq > 0) return `${e}，${l}${e.slice(0, eq)}${end}`;
    return pre + l + (loose(e) ? `(${e})` : e) + end;
  });
  const m = s.match(RE_LIM);
  if (m) {
    const L = lim(m[1], m[3], m[2]), head = s.slice(0, m.index), rest = s.slice(m.index + m[0].length);
    if (m[4] !== '，') return `${head}${L}f(x) 的值是多少${rest}`;
    if (/^極限是多少/.test(rest)) { const n = head.match(/([a-z][ₙₖⱼ]) = /); return n ? head + L + n[1] + ' 的值' + rest.slice(2) : s; }
    if (rest.includes(' 的極限')) return head + each(rest, L);
    return s;
  }
  return each(s.replace(/([a-z])([ₙₖⱼ]) → (−?\d+)/g, (_, a, k, v) => `${lim(IDX[k], '無窮大')}${a}${k} = ${v}`), '');
}
function rewrite(s) {
  s = s.replace(/-(?=\d)/g, '−').replace(/½/g, '1/2').replace(/ ＝ /g, ' = ').replace(/([\dA-Z]) ?[:：] ?(?=[\dA-Z])/g, '$1:');
  // 係數 1 不寫出來
  s = s.replace(/(?<![\w.₀-₉⁰-⁹²³¹)\]])1(?=[a-zπθ](?![a-z]))/g, '').replace(/(?<![\w.₀-₉])1 (?=(?:sin|cos|tan)\b)/g, '').replace(/(?<![\w.₀-₉])1(?=\((?:sin|cos))/g, '').replace(/([a-zπθ])\/1(?![\d.])/g, '$1');
  // 循環小數
  s = s.replace(/(\d+\.)(\d+?)\2{2,}…(?:（\2 一直循環）)?/g, (_, a, b) => a + BAR + b + END);
  // 次方、對數
  s = s.replace(/(\d+) 的 (\d+) 次方與 (\d+) 次方/g, '$1 的 $2 次方與 $1 的 $3 次方');
  for (let i = 0; i < 2; i++) s = s.replace(RE_POW, (_, b, e) => (/^−|\//.test(b) && b[0] !== '(' ? `(${b})` : b) + SUP + bare(e) + END).replace(/\uE001(?=[\u4e00-\u9fff])/g, END + ' ');
  s = s.replace(RE_LOG, (_, b, n) => `log${SUB}${b}${END} ${n}`).replace(/log₁₀(?![₀-₉])/g, 'log');
  // 行列式、克拉瑪公式的 Δx Δy
  s = s.replace(/二階行列式，第一列是 ([^，、]+)、([^，、]+)，第二列是 ([^，、]+)、([^，、]+)，值/, (_, a, b, c, d) => `二階行列式 ${DET}${a}${COL}${b}${ROW}${c}${COL}${d}${END} 的值`).replace(/Δ([xy])/g, `Δ${SUB}$1${END}`);
  // 分段函數
  s = s.replace(new RegExp(`(${COND}) 時 f\\(x\\) = ([^，]+)，(${COND}) 時 f\\(x\\) = ([^，。]+)`), (_, c, e, d, g) => `f(x) = ${CASE}${e}${COL}，${c}${ROW}${g}${COL}，${d}${END}`)
    .replace(new RegExp(`f\\(x\\) (處處連續，)?在 (${COND}) 是 ([^、]+)、在 (${COND}) 是 ([^，。]+)`), (_, k, c, e, d, g) => `f(x) = ${CASE}${e}${COL}，${c}${ROW}${g}${COL}，${d}${END}${k ? ' 處處連續' : ''}`);
  // 聯立方程式
  if (/聯立方程式|克拉瑪|[，。](?:[xy] 是多少|求 [xy])/.test(s)) s = s.replace(RE_SYS, (_, a, b) => `${CASE}${a}${ROW}${b}${END}`);
  return /極限|→/.test(s) ? limits(s) : s;
}

// ===== 二、排版
const SUPS = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '−', 'ⁿ': 'n', 'ᵏ': 'k', 'ˣ': 'x' };
const SUBS = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', '₊': '+', '₋': '−', 'ₙ': 'n', 'ₖ': 'k', 'ⱼ': 'j' };
const WJ = '\u2060';                                                                        // 不讓數學式的一部分、或後面的標點被拆到下一行
const small = (s, map) => [...s].map(c => { const k = map[c]; return /[a-z]/.test(k) ? `<i>${k}</i>` : k; }).join('');
const vec = s => `<span class="mv${/[A-Z]/.test(s) ? '' : ' lo'}">${s}</span>`, seg = s => `<span class="ms">${s}</span>`, it = s => `<i>${s}</i>`;
const ROOT = '<svg viewBox="0 0 10 20" preserveAspectRatio="none"><path d="M.6 12.4 2.8 11 6 19.2 9.8.5"/></svg>', BRACE = '<svg viewBox="0 0 10 40" preserveAspectRatio="none"><path d="M9 .8Q5 .8 5 5V15.500Q5 20 1 20 5 20 5 24.500V35Q5 39.200 9 39.200"/></svg>';

class Parser {
  constructor(src, isVec) { this.s = src; this.i = 0; this.v = isVec; }
  /** 英文字母：變數、點、線段、向量 */
  word(w, at) {
    if (/^(sin|cos|tan|log|lim)$/.test(w)) return w;
    const before = this.s.slice(0, at), after = this.s.slice(at + w.length), two = /^[A-Z]{2}$/.test(w);
    if (two && (/線段 $/.test(before) || /^ ?[:：] ?[A-Z]{2}/.test(after) || /[A-Z]{2} ?[:：] ?$/.test(before) || (!this.v && /^ (的長|佔)/.test(after)))) return seg(w);
    if (!this.v) return it(w);
    if (two) return /直線 $/.test(before) ? it(w) : vec(w);
    if (/^[ab]$/.test(w)) return after.startsWith('²') ? it(w) : vec(w);                     // √(a² + b²) 的 a、b 是數
    if (/^[a-z][ab]$/.test(w)) return it(w[0]) + vec(w[1]);                                  // xa + yb、a + kb、|ta|
    if (/^[a-z][A-Z]{2}$/.test(w)) return it(w[0]) + vec(w.slice(1));                        // tAB
    return it(w);                                                                            // 點、變數、三角形 ABC、ax + by
  }
  until(stop) { const n = this.list(stop); this.i++; return n; }
  /** 讀到 stop 為止，回傳節點；k：a 數或式子、f 函數名、o 運算符號、s 空格、t 文字、/ 分數線 */
  list(stop) {
    const out = [], S = this.s;
    const push = (k, h, x = {}) => out.push({ k, h, ...x });
    while (this.i < S.length) {
      const c = S[this.i], last = out[out.length - 1];
      if (stop && stop.includes(c) && !(c === '|' && (!last || last.k === 'o' || last.k === 's' && out[out.length - 2]?.k === 'o'))) break;
      let m;
      if ((m = /^\d+(?:\.\d+)?/.exec(S.slice(this.i)))) {
        this.i += m[0].length; if (m[0].length && S[this.i] === '.' && S[this.i + 1] === BAR) { this.i++; push('a', m[0] + '.'); } else push('a', m[0]);
      } else if ((m = /^[A-Za-z]+/.exec(S.slice(this.i)))) { const at = this.i; this.i += m[0].length; push(/^(sin|cos|tan|log)$/.test(m[0]) ? 'f' : 'a', this.word(m[0], at)); }
      else if (/[α-ωπθ]/.test(c)) { this.i++; push('a', it(c)); }
      else if (c === 'Δ' || c === '△' || c === '∠' || c === '∞') { this.i++; push('a', c); }
      else if (c === '(' || c === '[') {
        this.i++; const n = this.until(c === '(' ? ')' : ']'), { h, tall } = this.join(n);
        push('a', tall ? `<span class="mg ${c === '(' ? 'p' : 'q'}">${h}</span>` : c + h + (c === '(' ? ')' : ']'), { in: h, b: c, tall, n });
      } else if (c === '|') { this.i++; const { h, tall } = this.join(this.until('|')); push('a', tall ? `<span class="mg b">${h}</span>` : `|${h}|`, { tall }); }
      else if (c === '√') {
        this.i++; const d = S[this.i]; let r;
        if (d === '(') { this.i++; r = this.join(this.until(')')); }
        else if ((m = /^(\d+(?:\.\d+)?|[a-z])/.exec(S.slice(this.i)))) { this.i += m[0].length; r = { h: /\d/.test(m[0]) ? m[0] : it(m[0]) }; }
        if (r) push('a', `<span class="mr${r.tall ? ' tl' : ''}">${ROOT}${r.h}</span>`, { tall: r.tall }); else push('t', '√');
      } else if (c === '∫') {
        this.i++; m = /^([₀-₉₋ₖₙ]*)([⁰-⁹²³¹⁻ˣᵏ]*)/.exec(S.slice(this.i)); this.i += m[0].length;
        push('l', `<span class="mint"><b>∫</b><span><span>${small(m[2], SUPS)}</span><span>${small(m[1], SUBS)}</span></span></span>`, { tall: true });
      } else if (c === SUP || c === SUB || SUPS[c] || SUBS[c]) {
        let h, up = c === SUP || !!SUPS[c], fr = false;
        if (c === SUP || c === SUB) { this.i++; const j = this.join(this.until(END)); h = j.h; fr = j.tall; }
        else { const map = up ? SUPS : SUBS; let e = this.i; while (map[S[e]]) e++; h = small(S.slice(this.i, e), map); this.i = e; }
        const tag = `<span class="${up ? 'mu' : 'ml'}${up && last?.tall ? ' hi' : fr ? ' fr' : ''}">${h}</span>`;
        if (last && (last.k === 'a' || last.k === 'f')) { last.h += tag; last.in = null; last.sup = true; if (fr) last.tall = true; } else push('a', tag);
      } else if (c === LIM) { this.i++; push('l', `<span class="mlim"><span>lim</span><small>${this.join(this.until(END)).h}</small></span>`); }
      else if (c === BAR) { this.i++; push('a', `<span class="ms rep">${this.join(this.until(END)).h}</span>`); }
      else if (c === DET || c === CASE) {
        this.i++; const cells = []; let two = c === DET;
        for (;;) { cells.push(this.join(this.list(COL + ROW + END)).h); const e = S[this.i++]; if (e === COL) two = true; if (e === END || e === undefined) break; }
        const g = cells.map(h => `<span>${h}</span>`).join('');
        push('a', c === DET ? `<span class="md">${g}</span>` : `<span class="mb${two ? ' two' : ''}">${BRACE}${g}</span>`, { tall: true });
      } else if (c === '′' || c === '°' || c === '%') { this.i++; if (last) last.h += c; else push('a', c); }
      else if (c === '/') { this.i++; push('/', '/'); }
      else if (c === ' ') { this.i++; push('s', ' '); }
      else if (c === ':') { this.i++; push('o', '&nbsp;:&nbsp;', { c }); }
      else if (/[+−×÷=<>≤≥≠≈±·→,＝]/.test(c)) { this.i++; push('o', c === '·' ? '·' : esc(c), { c }); }
      else if (c === '…') { this.i++; push('a', '…'); }
      else { this.i++; if (last?.k === 't') last.h += esc(c); else push('t', esc(c)); }
    }
    // log 1/5、sin x/2：只有一個分數時，課本不加括號
    return this.fractions(out).map((x, i, a) => a[i - 1]?.k === 'f' && x.b === '(' && x.n?.length === 1 && x.n[0].frac && !x.sup ? { ...x, h: '<span class="ma"></span>' + x.in } : x);
  }
  /** 找出每條斜線的分子與分母，換成水平分數線 */
  fractions(n) {
    for (let i = n.findIndex(x => x.k === '/'); i >= 0; i = n.findIndex(x => x.k === '/')) {
      const wide = n[i - 1]?.k === 's' && n[i + 1]?.k === 's';                                // 「a·b / |b|²」左右有空格：整項都是分子
      let a = i - 1, b = i + 1;
      if (wide) { a = i - 2; while (a >= 0 && (n[a].k === 'a' || n[a].k === 'f' || n[a].k === 's' || n[a].c === '·')) a--; a++; while (n[a]?.k === 's') a++; b = i + 2; }
      else { while (a >= 0 && (n[a].k === 'a' || n[a].k === 'f')) a--; a++; }
      let e = b;
      if (n[e]?.c === '−') e++;
      if (n[e]?.k === 'f') { e++; if (n[e]?.k === 's') e++; }
      if (n[e]?.k !== 'a' || a >= i) { n[i] = { k: 't', h: '/' }; continue; }
      const fn = /^<i>[fgFG]<\/i>/.test(n[e].h) && n[e + 1]?.b === '('; e += fn ? 2 : 1;
      const top = n.slice(a, wide ? i - 1 : i), bot = n.slice(b, e);
      n.splice(a, e - a, { k: 'a', h: `<span class="mf"><span>${this.side(top)}</span><span>${this.side(bot)}</span></span>`, tall: true, frac: true });
    }
    return n;
  }
  side(n) { return n.length === 1 && n[0].in ? n[0].in : this.join(n).h; }                      // 分子、分母最外層的括號不用寫
  join(n) {
    let h = '', tall = false;
    n.forEach((x, i) => { const p = n[i - 1]; if (p && p.k !== 's' && x.k !== 's' && x.k !== 't' && p.k !== 't') h += WJ; h += x.h; tall = tall || !!x.tall; });
    return { h, tall };
  }
  html() {
    let out = '', run = [];
    const flush = () => { if (!run.length) return; let a = 0, z = run.length; while (a < z && run[a].k === 's') a++; while (z > a && run[z - 1].k === 's') z--;
      out += ' '.repeat(a > 0) + (z > a ? `<span class="mx">${this.join(run.slice(a, z)).h}</span>` : '') + (z < run.length && z > a ? ' ' : ''); run = []; };
    for (const x of this.list('')) { if (x.k !== 't') { run.push(x); continue; } const m = run.length && run[run.length - 1].k !== 's'; flush(); out += (m && /^[，。？、：；）」]/.test(x.h) ? WJ : '') + x.h; }
    flush(); return out;
  }
}

/** 純文字題目 → 課本寫法的 HTML；unit 是單元名稱（含「平面向量」時，字母會加上向量箭號） */
export function mathHtml(text, unit = '') {
  const src = String(text ?? '');
  style();
  // 正體中文字型的全形逗號在格子正中央，貼著分數會像乘號的點，所以有數學式的句子把逗號放低一點
  try { const h = new Parser(rewrite(src), String(unit).includes('平面向量')).html(); return h.includes('class="mx') ? h.replace(/，/g, '<span class="mcm">，</span>') : h; }
  catch (e) { console.error('題目排版失敗', src, e); return esc(src); }
}
export { rewrite as mathRewrite };
