/* 礦車競速 — 道具卡的平面大特效（疊在 3D 畫面上的一張畫布：平板、大螢幕、檢視工具共用）
   ITEM_STYLE：每種道具的主色、亮色；IMPACT：打到人／自己用時的字幕與音效（三個頁面共用同一份）
   ItemShow：play(名稱) 播一段（可以指定畫在哪個區域，大螢幕三格各放各的）；hold(名稱, 開關) 持續中的狀態（無敵、結冰、詛咒…）
   全部用畫布畫，不用圖檔；粒子的光點先畫成小圖重複使用，平板才跑得動。 */

export const ITEM_STYLE = {
  mushroom: ['#ff7a1a', '#ffe27a'], star: ['#ffd21f', '#ff7be0'], magnet: ['#ff3d7f', '#7fa0ff'], shield: ['#35c8ff', '#c8f7ff'], rewind: ['#4d8dff', '#9ff0ff'],
  banana: ['#ffd93b', '#fff6b0'], shell: ['#ff3b30', '#ffc04d'], lightning: ['#ffe14d', '#bfe6ff'], ink: ['#7a3cc0', '#d9b8ff'], freeze: ['#5fd8ff', '#ffffff'],
  ghost: ['#a67bff', '#eadfff'], slime: ['#4fd83a', '#dcff7a'], eagle: ['#ff9f3b', '#fff1d0'], curse: ['#a012ff', '#ff5df0'],
  charge: ['#59e83a', '#efffa0'], warp: ['#7a3dff', '#7fe9ff'], hint: ['#ffc83d', '#fff6c2'], double: ['#ffb000', '#ff8be0'], lucky: ['#2fbf5a', '#e8ff9a'], mirror: ['#5fc8ff', '#f2fbff']
};

/* 字幕與音效：bad = 自己隊被打到；say 可以是函式（要帶秒數的） */
export const IMPACT = {
  shell: { bad: true, say: '🐢 被龜殼打中，翻車了！', sfx: 'item:hit', shake: [.5, 1.1] },
  banana: { bad: true, say: '🍌 前方 100 公尺有香蕉皮，小心！', sfx: 'item:peel' },
  slip: { bad: true, say: '🍌 踩到香蕉皮，打滑！', sfx: 'item:banana', shake: [.2, .8] },
  freeze: { bad: true, say: '🧊 變成冰塊了！用無敵星星可以解凍', sfx: 'item:freeze', shake: [.2, .5] },
  pull: { bad: true, say: '🧲 被磁力拉住了！', sfx: 'item:magnet', shake: [.3, 1] },
  lightning: { bad: true, say: '⚡ 被閃電打中，變小了！', sfx: 'item:zap', shake: [.45, .9] },
  ink: { bad: true, say: '🦑 被噴墨汁了！', sfx: 'item:ink', shake: [.15, .4] },
  ghosted: { bad: true, say: v => v.s > .05 ? `👻 幽靈偷走 ${v.s.toFixed(1)} 秒加速！` : '👻 幽靈來了，可是沒有加速可偷', sfx: 'item:ghost', shake: [.1, .6] },
  slime: { bad: true, say: '🟢 前方掉下黏液，小心！', sfx: 'item:slime', shake: [.15, .4] },
  curse: { bad: true, say: '😈 被詛咒了！JET 降一級 10 秒，用無敵星星可以解除', sfx: 'item:curse', shake: [.2, .9] },
  boost: { say: '🍄 火箭衝刺！', sfx: 'item:boost', shake: [.12, .8] }, star: { say: '⭐ 無敵星星！', sfx: 'item:star' },
  shield: { say: '🛡️ 護盾待命，被攻擊時自動啟動', sfx: 'item:shield' }, rewind: { say: '⏪ 時光倒轉，速度恢復！', sfx: 'item:rewind' },
  magnet: { say: '🧲 磁力拖拉！', sfx: 'item:magnet' },
  steal: { say: v => v.s > .05 ? `👻 搶到 ${v.s.toFixed(1)} 秒加速！` : '👻 對方沒有加速可偷', sfx: 'item:steal' },
  charge: { say: v => `🔋 充電完成！加速 +${Math.round(v.s || 15)} 秒`, sfx: 'item:charge', shake: [.12, .6] },
  warp: { say: v => `🌀 穿過蟲洞，往前 ${Math.round(v.m || 0)} 公尺！${v.lead ? '（第一名只傳一半）' : ''}`, sfx: 'item:warp', shake: [.3, 1] },
  hint: { say: '💡 提示卡：刪掉兩個錯誤選項', sfx: 'item:hint', own: true },
  lucky: { say: '🍀 幸運草：下一張一定是幫自己隊的卡！', sfx: 'item:lucky', own: true },
  double: { say: '🎁 雙倍時間！20 秒內全隊答對加速加倍', sfx: 'item:double', shake: [.12, .6] },
  mirror: { say: '🪞 反射鏡待命：下一次攻擊會被彈回去', sfx: 'item:mirror' }
};
export const impactText = (kind, v = {}) => { const s = IMPACT[kind]?.say; return typeof s === 'function' ? s({ s: 0, ...v }) : s || ''; };

/* ---------- 小圖 ---------- */
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => 1 - Math.pow(1 - clamp(x), 3), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
const sprites = new Map();
function sprite(kind, colour) {
  const key = kind + colour;
  let c = sprites.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.translate(32, 32);
  const radial = stops => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 32); stops.forEach(([p, s]) => r.addColorStop(p, s)); return r; };
  if (kind === 'glow') { g.fillStyle = radial([[0, '#fff'], [.18, rgba(colour, .95)], [.5, rgba(colour, .3)], [1, rgba(colour, 0)]]); g.fillRect(-32, -32, 64, 64); }
  else if (kind === 'smoke') { g.fillStyle = radial([[0, rgba(colour, .55)], [.6, rgba(colour, .28)], [1, rgba(colour, 0)]]); g.fillRect(-32, -32, 64, 64); }
  else if (kind === 'star') {
    g.shadowColor = colour; g.shadowBlur = 10; g.fillStyle = colour; g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 22, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
  } else if (kind === 'twinkle') {   // 四角星芒
    g.fillStyle = radial([[0, '#fff'], [.4, rgba(colour, .8)], [1, rgba(colour, 0)]]);
    g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 3 : 31, a = i * Math.PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
  } else if (kind === 'shard') {
    const l = g.createLinearGradient(-10, -24, 10, 24); l.addColorStop(0, '#fff'); l.addColorStop(.5, colour); l.addColorStop(1, rgba(colour, .5));
    g.fillStyle = l; g.beginPath(); g.moveTo(0, -28); g.lineTo(11, -4); g.lineTo(4, 27); g.lineTo(-9, 6); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.stroke();
  } else if (kind === 'hex') {
    g.strokeStyle = colour; g.lineWidth = 4; g.shadowColor = colour; g.shadowBlur = 8; g.fillStyle = rgba(colour, .25); g.beginPath();
    for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * Math.PI / 3) * 24, Math.sin(i * Math.PI / 3) * 24); g.closePath(); g.fill(); g.stroke();
  } else if (kind === 'feather') {
    g.rotate(.5); g.fillStyle = colour; g.beginPath(); g.moveTo(0, -29); g.quadraticCurveTo(13, -6, 3, 22); g.lineTo(0, 30); g.lineTo(-3, 22); g.quadraticCurveTo(-13, -6, 0, -29); g.fill();
    g.strokeStyle = 'rgba(90,50,20,.7)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -26); g.lineTo(0, 30); g.stroke();
  } else if (kind === 'drop') {
    g.fillStyle = radial([[0, '#fff'], [.25, colour], [1, colour]]); g.beginPath(); g.ellipse(0, 0, 18, 22, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-6, -8, 4, 6, .5, 0, TAU); g.fill();
  } else if (kind === 'bubble') {
    g.strokeStyle = colour; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 22, 0, TAU); g.stroke(); g.fillStyle = rgba(colour, .18); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-8, -9, 4, 0, TAU); g.fill();
  } else if (kind === 'bar') { const l = g.createLinearGradient(0, -32, 0, 32); l.addColorStop(0, rgba(colour, 0)); l.addColorStop(.5, '#fff'); l.addColorStop(1, rgba(colour, 0)); g.fillStyle = l; g.fillRect(-3, -32, 6, 64); }
  else { g.font = '46px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(kind, 0, 4); }   // 表情圖案
  sprites.set(key, c);
  return c;
}

/* ---------- 畫圖工具（g：畫布；座標都是區域 R 裡的） ---------- */
function rays(g, x, y, r, n, rot, colour, alpha, thin = .5) {
  if (alpha <= .01) return;
  const f = g.createRadialGradient(x, y, r * .04, x, y, r);
  f.addColorStop(0, rgba(colour, alpha)); f.addColorStop(1, rgba(colour, 0));
  g.fillStyle = f; g.beginPath();
  for (let i = 0; i < n; i++) { const a = rot + i * TAU / n, w = TAU / n * thin / 2; g.moveTo(x, y); g.lineTo(x + Math.cos(a - w) * r, y + Math.sin(a - w) * r); g.lineTo(x + Math.cos(a + w) * r, y + Math.sin(a + w) * r); }
  g.fill();
}
function ring(g, x, y, r, w, colour, alpha, squash = 1) {
  if (alpha <= .01 || r <= 0) return;
  g.save(); g.translate(x, y); g.scale(1, squash);
  g.lineWidth = w * 2.4; g.strokeStyle = rgba(colour, alpha * .35); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  g.lineWidth = w; g.strokeStyle = rgba(colour, alpha); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  g.lineWidth = w * .35; g.strokeStyle = `rgba(255,255,255,${alpha})`; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  g.restore();
}
function blob(g, x, y, r, colour, alpha) { if (alpha <= .01) return; const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(255,255,255,${alpha})`); f.addColorStop(.25, rgba(colour, alpha * .85)); f.addColorStop(1, rgba(colour, 0)); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); }
function edge(g, R, colour, alpha, inner = .55) {   // 四周往內暈的光
  if (alpha <= .01) return;
  g.save(); g.translate(R.cx, R.cy); g.scale(R.w / 2, R.h / 2);
  const f = g.createRadialGradient(0, 0, inner, 0, 0, 1.42); f.addColorStop(0, rgba(colour, 0)); f.addColorStop(1, rgba(colour, alpha)); g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore();
}
function boltPath(x0, y0, x1, y1, rough, n = 12) { const p = [[x0, y0]]; for (let i = 1; i < n; i++) { const k = i / n, s = Math.sin(k * Math.PI) * .6 + .4; p.push([x0 + (x1 - x0) * k + rnd(-rough, rough) * s, y0 + (y1 - y0) * k + rnd(-rough, rough) * s * .5]); } p.push([x1, y1]); return p; }
function bolt(g, path, w, colour, alpha) {
  if (alpha <= .01) return;
  g.lineJoin = g.lineCap = 'round';
  const draw = (lw, s) => { g.lineWidth = lw; g.strokeStyle = s; g.beginPath(); path.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  draw(w * 5, rgba(colour, alpha * .18)); draw(w * 2.4, rgba(colour, alpha * .5)); draw(w, `rgba(255,255,255,${alpha})`);
}
function magicCircle(g, x, y, r, rot, colour, alpha, squash = 1) {
  g.save(); g.translate(x, y); g.scale(1, squash); g.strokeStyle = rgba(colour, alpha); g.fillStyle = rgba(colour, alpha); g.shadowColor = colour; g.shadowBlur = r * .06; g.lineWidth = r * .022;
  for (const k of [1, .93, .62]) { g.beginPath(); g.arc(0, 0, r * k, 0, TAU); g.stroke(); }
  g.save(); g.rotate(rot);
  for (const off of [0, Math.PI / 3]) { g.beginPath(); for (let i = 0; i < 3; i++) g.lineTo(Math.cos(off + i * TAU / 3) * r * .93, Math.sin(off + i * TAU / 3) * r * .93); g.closePath(); g.stroke(); }
  g.restore(); g.rotate(-rot * .8);
  g.font = `900 ${r * .2}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * TAU / 12); g.translate(0, -r * .775); g.fillText('ΔΨΩ∞ΣλφπΘ∂Ξθ'[i], 0, 0); g.restore(); }
  g.restore();
}
/* 冰花：從一點往外長的分岔枝（先產生好，之後只畫到目前長度） */
function frostBranches(x, y, a, len, depth, out, at = 0) {
  const bx = x + Math.cos(a) * len, by = y + Math.sin(a) * len;
  out.push([x, y, bx, by, at, at + len, depth]);
  if (depth <= 0) return;
  for (const k of [.35, .6, .85]) for (const s of [-1, 1]) if (Math.random() < .78) frostBranches(x + (bx - x) * k, y + (by - y) * k, a + s * rnd(.7, 1.1), len * rnd(.32, .48), depth - 1, out, at + len * k);
}

/* ---------- 一段一段的演出：{ dur, init(S), draw(g, t, p, S, dt) }；S：{ R, u(單位), c1, c2, fx, opt } ---------- */
const burst = (S, n, o) => { for (let i = 0; i < n * S.fx.amount; i++) S.fx.add(typeof o === 'function' ? o(i) : o); };
const around = (S, x, y, v0, v1, o) => () => { const a = rnd(0, TAU), v = rnd(v0, v1) * S.u; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: rnd(0, TAU), vr: rnd(-8, 8), ...o() }; };
const flash = (g, R, colour, a) => { if (a > .01) { g.fillStyle = rgba(colour, a); g.fillRect(R.x, R.y, R.w, R.h); } };
/* 大字（＋15、×2、反射！）：描邊＋漸層＋發光 */
function bigText(g, text, x, y, size, c1, c2, alpha, rot = 0) {
  if (alpha <= .01 || size < 1) return;
  g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = clamp(alpha); g.translate(x, y); g.rotate(rot);
  g.font = `900 ${size}px "Segoe UI","Noto Sans TC","Microsoft JhengHei",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const l = g.createLinearGradient(0, -size / 2, 0, size / 2); l.addColorStop(0, c2); l.addColorStop(1, c1);
  g.lineJoin = 'round'; g.lineWidth = size * .16; g.strokeStyle = 'rgba(30,16,0,.85)'; g.strokeText(text, 0, 0);
  g.shadowColor = c1; g.shadowBlur = size * .45; g.fillStyle = l; g.fillText(text, 0, 0); g.restore();
}

const SCENES = {
  /* 出牌：卡片後面的旋轉光芒、震波、彩光碎片（卡片本身是 HTML） */
  cast: { dur: 1.5,
    init(S) { burst(S, 46, around(S, S.R.cx, S.R.cy * 1, 40, 190, () => ({ life: rnd(.5, 1.2), s0: rnd(3, 8), s1: 0, sp: pick(['glow', 'twinkle', 'star']), c: pick([S.c1, S.c2]), drag: 2.4, g: 30 }))); },
    draw(g, t, p, S) {
      const { R, u } = S, a = smooth(t / .15) * (1 - smooth((t - 1.05) / .45));
      blob(g, R.cx, R.cy, 62 * u, S.c1, .5 * a);
      rays(g, R.cx, R.cy, 95 * u, 14, t * 1.1, S.c2, .55 * a, .46); rays(g, R.cx, R.cy, 75 * u, 10, -t * .8, S.c1, .5 * a, .4);
      for (const d of [.05, .2, .38]) ring(g, R.cx, R.cy, ease((t - d) / .7) * 85 * u, 2.2 * u, S.c2, t > d ? .9 * (1 - clamp((t - d) / .7)) : 0);
    } },
  /* 火箭蘑菇：火焰從下方噴上來、橘色速度線 */
  boost: { dur: 3,
    init(S) { burst(S, 40, around(S, S.R.cx, S.R.cy + 18 * S.u, 60, 220, () => ({ life: rnd(.4, .9), s0: rnd(6, 13), s1: 1, sp: 'glow', c: pick(['#ff6a00', '#ffd34d', '#ff2e00']), drag: 2 }))); },
    draw(g, t, p, S, dt) {
      const { R, u } = S, a = smooth(t / .12) * (1 - smooth((t - 2.3) / .7));
      if (t < .3) flash(g, R, '#ffb347', .55 * (1 - t / .3));
      ring(g, R.cx, R.cy + 10 * u, ease(t / .6) * 110 * u, 4 * u, '#ff9f1a', 1 - clamp(t / .6));
      edge(g, R, '#ff5a00', .75 * a, .5);
      rays(g, R.cx, R.cy, 130 * u, 26, t * .4 + Math.sin(t * 30) * .03, '#ffb84d', .32 * a, .2);
      S.fx.rate(S, 'f', 95 * a, dt, () => ({ x: rnd(R.x, R.x + R.w), y: R.y + R.h + 4 * u, vx: rnd(-10, 10) * u, vy: -rnd(50, 130) * u, life: rnd(.45, 1), s0: rnd(10, 20), s1: 1, sp: 'glow', c: pick(['#ff4d00', '#ff8a1a', '#ffd34d']), drag: .6 }));
      S.fx.rate(S, 'l', 46 * a, dt, () => { const an = rnd(0, TAU), v = rnd(140, 260) * u; return { x: R.cx + Math.cos(an) * 20 * u, y: R.cy + Math.sin(an) * 14 * u, vx: Math.cos(an) * v, vy: Math.sin(an) * v, rot: an + Math.PI / 2, life: .42, s0: 9, s1: 26, sp: 'bar', c: '#ffc04d' }; });
    } },
  /* 無敵星星：七彩光芒、星星雨 */
  star: { dur: 2.4,
    init(S) { burst(S, 60, around(S, S.R.cx, S.R.cy, 50, 240, () => ({ life: rnd(.8, 1.6), s0: rnd(5, 13), s1: 2, sp: 'star', c: pick(['#ffd21f', '#ff6ad5', '#6ae3ff', '#8dff7a', '#ffffff']), drag: 1.6, g: 40 }))); },
    draw(g, t, p, S, dt) {
      const { R, u } = S, a = smooth(t / .1) * (1 - smooth((t - 1.7) / .7));
      if (t < .25) flash(g, R, '#fff6c8', .8 * (1 - t / .25));
      for (let i = 0; i < 6; i++) rays(g, R.cx, R.cy, 130 * u, 6, t * 1.5 + i * TAU / 36, ['#ff4d6d', '#ff9f1a', '#ffe14d', '#5be37d', '#3fa9ff', '#c86bff'][i], .55 * a, .17);
      blob(g, R.cx, R.cy, 40 * u, '#ffe14d', .8 * a);
      for (const d of [0, .25, .5]) ring(g, R.cx, R.cy, ease((t - d) / .8) * 120 * u, 3 * u, '#ffe98a', t > d ? 1 - clamp((t - d) / .8) : 0);
      S.fx.rate(S, 's', 40 * a, dt, () => ({ x: rnd(R.x, R.x + R.w), y: R.y - 5 * u, vx: rnd(-14, 14) * u, vy: rnd(50, 110) * u, rot: rnd(0, TAU), vr: rnd(-6, 6), life: rnd(1, 1.8), s0: rnd(4, 10), s1: 3, sp: pick(['star', 'twinkle']), c: pick(['#ffd21f', '#ff8be0', '#8fe6ff']) }));
    } },
  /* 能量護盾：六角能量板從四周飛進來拼成圓頂 */
  shield: { dur: 1.9,
    init(S) {
      const { u, R } = S, s = 13 * u; S.tiles = [];
      for (let q = -5; q <= 5; q++) for (let r = -5; r <= 5; r++) { const x = s * 1.5 * q, y = s * Math.sqrt(3) * (r + q / 2), d = Math.hypot(x, y); if (d < 46 * u) S.tiles.push({ x, y, d, a: Math.atan2(y, x), s }); }
    },
    draw(g, t, p, S) {
      const { R, u } = S, out = 1 - smooth((t - 1.35) / .55);
      blob(g, R.cx, R.cy, 70 * u, '#35c8ff', .35 * smooth(t / .3) * out);
      g.lineWidth = .9 * u;
      for (const k of S.tiles) {
        const b = ease((t - k.d / (170 * u)) / .4); if (b <= 0) continue;
        const far = (1 - b) * 80 * u, x = R.cx + k.x + Math.cos(k.a) * far, y = R.cy + k.y + Math.sin(k.a) * far, wave = Math.max(0, 1 - Math.abs(t - .75 - k.d / (95 * u)) / .13);
        g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * Math.PI / 3) * k.s * .94, y + Math.sin(i * Math.PI / 3) * k.s * .94); g.closePath();
        g.fillStyle = `rgba(80,210,255,${(.13 + wave * .6) * b * out})`; g.fill(); g.strokeStyle = `rgba(190,245,255,${(.75 + wave * .25) * b * out})`; g.stroke();
      }
      ring(g, R.cx, R.cy, 52 * u * (1 + .04 * Math.sin(t * 14)), 1.8 * u, '#7fe6ff', smooth((t - .4) / .2) * out);
      if (t > .7) ring(g, R.cx, R.cy, 52 * u + ease((t - .7) / .7) * 70 * u, 2 * u, '#9ff0ff', 1 - clamp((t - .7) / .7));
    } },
  /* 護盾擋下：被打的那一點裂開漣漪、碎片飛出 */
  pop: { dur: 1.1,
    init(S) { S.x = S.R.cx + rnd(-16, 16) * S.u; S.y = S.R.cy + rnd(-10, 10) * S.u; burst(S, 40, around(S, S.x, S.y, 50, 210, () => ({ life: rnd(.4, 1), s0: rnd(4, 10), s1: 1, sp: pick(['hex', 'glow', 'twinkle']), c: pick(['#35c8ff', '#b8f4ff']), drag: 2 }))); },
    draw(g, t, p, S) { const { R, u } = S; flash(g, R, '#9fe9ff', .5 * (1 - clamp(t / .2))); blob(g, S.x, S.y, 50 * u, '#5fd8ff', 1 - clamp(t / .5)); for (const d of [0, .1, .22]) ring(g, S.x, S.y, ease((t - d) / .6) * 80 * u, 2.6 * u, '#8fe9ff', t > d ? 1 - clamp((t - d) / .6) : 0); } },
  blocked: { dur: 1.1,
    init(S) { burst(S, 44, around(S, S.R.cx, S.R.cy, 60, 230, () => ({ life: rnd(.4, 1), s0: rnd(5, 11), s1: 1, sp: pick(['star', 'twinkle']), c: pick(['#ffd21f', '#fff2a8', '#ff8be0']), drag: 2 }))); },
    draw(g, t, p, S) { const { R, u } = S; flash(g, R, '#ffe98a', .5 * (1 - clamp(t / .2))); rays(g, R.cx, R.cy, 110 * u, 16, t, '#ffd21f', .7 * (1 - clamp(t / .8)), .4); for (const d of [0, .12]) ring(g, R.cx, R.cy, ease((t - d) / .6) * 90 * u, 3 * u, '#ffe14d', t > d ? 1 - clamp((t - d) / .6) : 0); } },
  /* 時光倒轉：大時鐘逆轉、光點被吸回中間 */
  rewind: { dur: 2,
    draw(g, t, p, S, dt) {
      const { R, u } = S, a = smooth(t / .2) * (1 - smooth((t - 1.5) / .5)), r = 34 * u * (1.25 - .25 * ease(t / .4)), spin = -Math.pow(t, 1.7) * 9;
      edge(g, R, '#1f4dff', .6 * a, .45);
      for (let i = 0; i < 4; i++) { const k = 1 - ((t * .9 + i / 4) % 1); ring(g, R.cx, R.cy, k * 110 * u, 1.4 * u, '#6fb4ff', a * (1 - k) * .9); }
      blob(g, R.cx, R.cy, r * 1.7, '#4d8dff', .4 * a);
      g.save(); g.translate(R.cx, R.cy); g.strokeStyle = rgba('#cfeaff', a); g.lineCap = 'round';
      g.lineWidth = 2.2 * u; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.lineWidth = .7 * u; g.beginPath(); g.arc(0, 0, r * .86, 0, TAU); g.stroke();
      for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * TAU / 12 + spin * .08); g.lineWidth = (i % 3 ? 1 : 2) * u; g.beginPath(); g.moveTo(0, -r * .8); g.lineTo(0, -r * (i % 3 ? .72 : .66)); g.stroke(); g.restore(); }
      for (let i = 0; i < 5; i++) { g.save(); g.rotate(spin + i * .16); g.globalAlpha = 1 - i * .2; g.lineWidth = 1.8 * u; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * .66); g.stroke(); g.restore(); }   // 分針殘影
      g.globalAlpha = 1; g.rotate(spin / 6); g.lineWidth = 2.8 * u; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * .42); g.stroke(); g.restore();
      S.fx.rate(S, 'r', 70 * a, dt, () => { const an = rnd(0, TAU), d = rnd(70, 110) * u, v = rnd(60, 110) * u; return { x: R.cx + Math.cos(an) * d, y: R.cy + Math.sin(an) * d, vx: -Math.cos(an) * v + Math.sin(an) * v * .8, vy: -Math.sin(an) * v - Math.cos(an) * v * .8, life: .9, s0: rnd(3, 7), s1: 1, sp: pick(['glow', 'twinkle']), c: pick(['#6fb4ff', '#c8f0ff']) }; });
      if (t > 1.45) ring(g, R.cx, R.cy, ease((t - 1.45) / .5) * 120 * u, 4 * u, '#9ff0ff', 1 - clamp((t - 1.45) / .5));
    } },
  /* 磁力拖拉（自己）：紅藍磁力線往前衝 */
  magnet: { dur: 2.2,
    draw(g, t, p, S, dt) { magnetField(g, t, S, dt, 1, smooth(t / .15) * (1 - smooth((t - 1.7) / .5))); } },
  pull: { dur: 1.9,
    draw(g, t, p, S, dt) { if (t < .2) flash(g, S.R, '#ff3d7f', .4 * (1 - t / .2)); magnetField(g, t, S, dt, -1, smooth(t / .1) * (1 - smooth((t - 1.4) / .5))); } },
  /* 壓到香蕉皮：滿天香蕉皮、頭暈星星打轉 */
  slip: { dur: 1.9,
    init(S) {
      const { R, u } = S; burst(S, 16, around(S, R.cx, R.cy + 20 * u, 80, 210, () => ({ life: rnd(1, 1.7), s0: rnd(13, 26), s1: 12, sp: '🍌', c: '', g: 190, vr: rnd(-12, 12) })));
      burst(S, 36, around(S, R.cx, R.cy + 20 * u, 50, 200, () => ({ life: rnd(.4, .9), s0: rnd(5, 11), s1: 1, sp: 'glow', c: pick(['#ffd93b', '#fff6b0', '#ffb300']), drag: 2 })));
    },
    draw(g, t, p, S) {
      const { R, u } = S, a = smooth(t / .12) * (1 - smooth((t - 1.4) / .5));
      if (t < .2) flash(g, R, '#ffe14d', .6 * (1 - t / .2));
      g.lineCap = 'round';   // 打滑的旋渦線
      for (let k = 0; k < 5; k++) { g.strokeStyle = rgba(k % 2 ? '#ffffff' : '#ffd93b', .65 * a); g.lineWidth = (2.6 - k * .3) * u; g.beginPath(); for (let i = 0; i <= 26; i++) { const q = i / 26, an = t * 11 + k * TAU / 5 + q * 3.2, r = (14 + q * 60) * u; g.lineTo(R.cx + Math.cos(an) * r, R.cy + Math.sin(an) * r * .62); } g.stroke(); }
      for (let i = 0; i < 6; i++) { const an = t * 6 + i * TAU / 6; S.fx.stamp(g, 'star', '#ffd21f', R.cx + Math.cos(an) * 27 * u, R.cy - 24 * u + Math.sin(an) * 8 * u, (8 + Math.sin(an) * 2.5) * u, an, a); }
    } },
  /* 追蹤龜殼：爆炸、碎片、畫面裂開 */
  shell: { dur: 1.9,
    init(S) {
      const { R, u } = S; S.cracks = [];
      for (let i = 0; i < 11; i++) { const a = i * TAU / 11 + rnd(-.2, .2), p = [[R.cx, R.cy]]; let x = R.cx, y = R.cy, an = a; for (let k = 0; k < 6; k++) { an = a + rnd(-.5, .5); const l = rnd(9, 19) * u; x += Math.cos(an) * l; y += Math.sin(an) * l; p.push([x, y]); } S.cracks.push(p); }
      burst(S, 70, around(S, R.cx, R.cy, 60, 300, () => ({ life: rnd(.4, 1.1), s0: rnd(6, 18), s1: 1, sp: 'glow', c: pick(['#ff3b30', '#ff9f1a', '#ffe27a']), drag: 2.2 })));
      burst(S, 26, around(S, R.cx, R.cy, 90, 260, () => ({ life: rnd(.8, 1.5), s0: rnd(6, 14), s1: 5, sp: 'shard', c: pick(['#e82a2a', '#ffb3a8', '#ffffff']), g: 220, vr: rnd(-14, 14) })));
      burst(S, 16, around(S, R.cx, R.cy, 10, 60, () => ({ life: rnd(1, 1.8), s0: rnd(16, 26), s1: 44, sp: 'smoke', c: pick(['#4a3a36', '#2c2422']), drag: 1.5, under: true })));
    },
    draw(g, t, p, S) {
      const { R, u } = S;
      if (t < .3) flash(g, R, t < .08 ? '#ffffff' : '#ff8a3a', .85 * (1 - t / .3));
      blob(g, R.cx, R.cy, (30 + 60 * ease(t / .35)) * u, '#ff6a1a', 1 - clamp(t / .6));
      rays(g, R.cx, R.cy, 130 * u, 18, .3, '#ffc04d', .9 * (1 - clamp(t / .5)), .35);
      for (const d of [0, .12, .26]) ring(g, R.cx, R.cy, ease((t - d) / .7) * 130 * u, 4.5 * u, d ? '#ff6a3a' : '#ffe27a', t > d ? 1 - clamp((t - d) / .7) : 0);
      const ca = 1 - smooth((t - 1.2) / .7); g.lineJoin = 'round';
      for (const [w, s] of [[2.2, `rgba(20,0,0,${.55 * ca})`], [.8, `rgba(255,255,255,${.95 * ca})`]]) { g.lineWidth = w * u; g.strokeStyle = s; for (const c of S.cracks) { g.beginPath(); c.slice(0, 1 + Math.ceil(ease(t / .18) * 6)).forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); } }
    }, plain: true },
  /* 閃電：兩次強閃、主幹加分岔、四周電弧 */
  lightning: { dur: 2.2,
    init(S) { S.hits = [0, .42]; S.b = []; S.next = 0; const { R, u } = S; burst(S, 50, around(S, R.cx, R.cy + 20 * u, 60, 260, () => ({ life: rnd(.3, .9), s0: rnd(4, 10), s1: 1, sp: pick(['glow', 'twinkle']), c: pick(['#ffe14d', '#bfe6ff', '#ffffff']), drag: 2, g: 80 }))); },
    draw(g, t, p, S) {
      const { R, u } = S;
      if (t >= S.next) {   // 每 0.07 秒換一次形狀，電才會「抖」
        S.next = t + .07; S.b = [];
        const main = boltPath(R.cx + rnd(-22, 22) * u, R.y - 3 * u, R.cx + rnd(-6, 6) * u, R.cy + 24 * u, 14 * u, 13); S.b.push([main, 2.4]);
        for (let i = 0; i < 4; i++) { const q = pick(main.slice(2, 10)); S.b.push([boltPath(q[0], q[1], q[0] + rnd(-55, 55) * u, q[1] + rnd(16, 55) * u, 7 * u, 7), 1.1]); }
        for (const x of [-60, 62]) S.b.push([boltPath(R.cx + (x + rnd(-12, 12)) * u, R.y - 3 * u, R.cx + (x + rnd(-20, 20)) * u, R.y + R.h, 12 * u, 11), 1.5]);
      }
      const hit = S.hits.filter(h => t >= h).at(-1), q = t - hit;
      flash(g, R, '#eaf6ff', .72 * (1 - clamp(q / .22)) * (S.fx.reduced ? .3 : 1));
      const a = q < .34 ? 1 - q / .34 * .6 : t < 1.1 ? .25 : 0;
      for (const [path, w] of S.b) bolt(g, path, w * u, '#8fd0ff', a);
      edge(g, R, '#6fb8ff', .55 * (1 - smooth((t - 1.2) / 1)), .5);
      for (const h of S.hits) ring(g, R.cx, R.cy + 24 * u, ease((t - h) / .6) * 115 * u, 3.4 * u, '#ffe98a', t > h ? 1 - clamp((t - h) / .6) : 0, .45);
    } },
  /* 墨魚汁：大團墨水濺開（另外有貼在畫面上的墨漬），往下流 */
  ink: { dur: 2.6, plain: true,
    init(S) {
      const { R, u } = S; S.drips = Array.from({ length: 15 }, () => ({ x: R.x + rnd(0, R.w), w: rnd(1.6, 5) * u, v: rnd(.3, 1), l: rnd(26, 80) * u }));
      burst(S, 46, around(S, R.cx, R.cy, 60, 290, () => ({ life: rnd(.6, 1.3), s0: rnd(5, 16), s1: 4, sp: 'drop', c: pick(['#1b0f2a', '#2c1645', '#0c0612']), g: 200, plain: true })));
    },
    draw(g, t, p, S) {
      const { R, u } = S, a = 1 - smooth((t - 2) / .6), k = ease(t / .22);
      g.fillStyle = `rgba(14,6,24,${.94 * (1 - smooth((t - .35) / .7))})`; g.beginPath();
      for (let i = 0; i <= 40; i++) { const an = i / 40 * TAU, r = (44 + 13 * Math.sin(an * 5 + 1) + 9 * Math.sin(an * 11)) * u * k * 1.25; g.lineTo(R.cx + Math.cos(an) * r * 1.25, R.cy + Math.sin(an) * r); } g.fill();
      g.fillStyle = `rgba(16,8,28,${.9 * a})`;
      for (const d of S.drips) { const l = Math.min(d.l, t * d.v * 60 * u); g.fillRect(d.x - d.w / 2, R.y, d.w, l); g.beginPath(); g.arc(d.x, R.y + l, d.w * .85, 0, TAU); g.fill(); }
      g.fillRect(R.x, R.y, R.w, 3.5 * u);
    } },
  /* 冰凍光線：冷光掃過、冰花從四周長出來、碎冰與雪花 */
  freeze: { dur: 2.2,
    init(S) {
      const { R, u } = S; S.frost = [];
      const n = S.fx.level < 1 ? 8 : 14;
      for (let i = 0; i < n; i++) { const k = i / n * 2 * (R.w + R.h); let x, y; if (k < R.w) [x, y] = [k, 0]; else if (k < R.w + R.h) [x, y] = [R.w, k - R.w]; else if (k < 2 * R.w + R.h) [x, y] = [2 * R.w + R.h - k, R.h]; else [x, y] = [0, 2 * (R.w + R.h) - k]; x += R.x; y += R.y; frostBranches(x, y, Math.atan2(R.cy - y, R.cx - x) + rnd(-.25, .25), rnd(17, 32) * u, 2, S.frost); }
      burst(S, 44, around(S, R.cx, R.cy, 50, 230, () => ({ life: rnd(.6, 1.4), s0: rnd(5, 13), s1: 2, sp: pick(['shard', 'twinkle', 'glow']), c: pick(['#7fe3ff', '#d8f8ff']), drag: 1.6, g: 60 })));
    },
    draw(g, t, p, S, dt) {
      const { R, u } = S, a = 1 - smooth((t - 1.6) / .6);
      flash(g, R, '#d8f6ff', .75 * (1 - clamp(t / .35)));
      const x = R.x + R.w * (t / .35); if (t < .4) blob(g, x, R.cy, 60 * u, '#8fe6ff', .9);
      edge(g, R, '#a8ecff', .95 * ease(t / .5) * a, .42);
      const grow = ease((t - .08) / .8) * 60 * u; g.lineCap = 'round';
      for (const [lw, s] of [[1.9, `rgba(120,215,255,${.45 * a})`], [.65, `rgba(255,255,255,${a})`]]) for (const depth of [0, 1, 2]) {
        g.lineWidth = lw * u * (.45 + depth * .3); g.strokeStyle = s; g.beginPath();
        for (const [x0, y0, x1, y1, f, e, d] of S.frost) { if (d !== depth || grow <= f) continue; const k = clamp((grow - f) / (e - f)); g.moveTo(x0, y0); g.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); }
        g.stroke();
      }
      S.fx.rate(S, 'n', 30 * a, dt, () => ({ x: rnd(R.x, R.x + R.w), y: R.y - 3 * u, vx: rnd(-16, 16) * u, vy: rnd(22, 60) * u, rot: rnd(0, 6), vr: rnd(-3, 3), life: 1.6, s0: rnd(4, 9), s1: 3, sp: '❄️', c: '' }));
    } },
  shatter: { dur: 1,   // 解凍：冰塊碎裂
    init(S) { const { R, u } = S; burst(S, 60, () => { const a = rnd(0, TAU), v = rnd(70, 260) * u; return { x: R.cx + rnd(-30, 30) * u, y: R.cy + rnd(-20, 20) * u, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: rnd(0, 6), vr: rnd(-14, 14), life: rnd(.5, 1), s0: rnd(6, 18), s1: 4, sp: 'shard', c: pick(['#8fe6ff', '#e6fbff']), g: 240 }; }); },
    draw(g, t, p, S) { flash(g, S.R, '#e6fbff', .55 * (1 - clamp(t / .2))); ring(g, S.R.cx, S.R.cy, ease(t / .6) * 110 * S.u, 3 * S.u, '#bff3ff', 1 - clamp(t / .6)); } },
  /* 幽靈卡：一群幽靈穿過畫面，把光點（加速）吸走 */
  ghosted: { dur: 2.3,
    init(S) { const { R, u } = S; S.gh = Array.from({ length: 7 }, (_, i) => ({ x: rnd(-70, 70), y: rnd(-5, 45), d: i * .11, s: rnd(20, 38) * (i ? .8 : 1.5), ph: rnd(0, 6) })); },
    draw(g, t, p, S, dt) {
      const { R, u } = S, a = smooth(t / .2) * (1 - smooth((t - 1.7) / .6));
      edge(g, R, '#5a1fb8', .85 * a, .35);
      S.fx.rate(S, 'm', 26 * a, dt, () => ({ x: rnd(R.x, R.x + R.w), y: R.y + R.h, vx: rnd(-14, 14) * u, vy: -rnd(14, 40) * u, life: 1.4, s0: rnd(26, 44), s1: 60, sp: 'smoke', c: '#8a5cff' }));
      S.fx.rate(S, 'o', 55 * a, dt, () => { const x = rnd(-60, 60) * u; return { x: R.cx + x, y: R.cy + rnd(10, 40) * u, vx: -x * .7, vy: -rnd(70, 150) * u, life: .9, s0: rnd(4, 9), s1: 1, sp: 'glow', c: pick(['#ffe14d', '#ffb347']) }; });   // 被吸走的加速
      for (const k of S.gh) { const q = t - k.d; if (q < 0) continue; const ga = smooth(q / .25) * (1 - smooth((q - 1.15) / .6)); S.fx.stamp(g, '👻', '', R.cx + (k.x + Math.sin(q * 4 + k.ph) * 9) * u, R.cy + (k.y - q * 42) * u, k.s * u * (1 + q * .25), Math.sin(q * 5 + k.ph) * .22, ga * .95); }
    } },
  steal: { dur: 1.7,
    draw(g, t, p, S, dt) {
      const { R, u } = S, a = smooth(t / .1) * (1 - smooth((t - 1.1) / .6)), tx = R.x + R.w * .5, ty = R.cy + 16 * u;
      S.fx.rate(S, 'g', 110 * a, dt, () => { const an = rnd(0, TAU), d = rnd(60, 110) * u; return { x: tx + Math.cos(an) * d, y: ty + Math.sin(an) * d, vx: -Math.cos(an) * d * 1.7, vy: -Math.sin(an) * d * 1.7, life: .58, s0: rnd(4, 9), s1: 3, sp: pick(['glow', 'twinkle']), c: pick(['#ffe14d', '#c9a6ff']) }; });
      blob(g, tx, ty, (18 + 10 * Math.sin(t * 20)) * u, '#ffd34d', .8 * a); rays(g, tx, ty, 80 * u, 12, t, '#ffd34d', .5 * a, .4);
      S.fx.stamp(g, '👻', '', R.cx, R.cy - (52 - ease(t / .5) * 34) * u, 34 * u, Math.sin(t * 6) * .15, a);
    } },
  /* 黏黏卡：黏液從上緣流下來、冒泡 */
  slime: { dur: 2.3, plain: true,
    init(S) {
      const { R, u } = S; S.d = Array.from({ length: 17 }, (_, i) => ({ x: R.x + R.w * (i + .5) / 17 + rnd(-3, 3) * u, w: rnd(5, 10) * u, l: rnd(12, 52) * u, v: rnd(.6, 1.2) }));
      burst(S, 30, around(S, R.cx, R.cy, 50, 230, () => ({ life: rnd(.7, 1.3), s0: rnd(6, 17), s1: 3, sp: 'drop', c: pick(['#57e03c', '#8dff4d', '#2fae1c']), g: 220, plain: true })));
    },
    draw(g, t, p, S, dt) {
      const { R, u } = S, up = smooth((t - 1.6) / .7), a = 1 - up;
      for (const [dx, col] of [[1.3 * u, `rgba(20,90,10,${.55 * a})`], [0, `rgba(87,224,60,${.95 * a})`]]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(R.x, R.y); g.lineTo(R.x, R.y + 7 * u * a);
        for (const d of S.d) { const l = (6 * u + d.l * ease(t * d.v / .9)) * (1 - up * .9); g.lineTo(d.x - d.w + dx, R.y + 6 * u); g.quadraticCurveTo(d.x - d.w * .6 + dx, R.y + l, d.x - d.w * .5 + dx, R.y + l); g.arc(d.x + dx, R.y + l, d.w * .5, Math.PI, 0, true); g.quadraticCurveTo(d.x + d.w * .6 + dx, R.y + 8 * u, d.x + d.w + dx, R.y + 6 * u); }
        g.lineTo(R.x + R.w, R.y + 6 * u); g.lineTo(R.x + R.w, R.y); g.fill();
      }
      g.fillStyle = `rgba(230,255,190,${.7 * a})`; for (const d of S.d) { const l = 6 * u + d.l * ease(t * d.v / .9); g.beginPath(); g.ellipse(d.x - d.w * .16, R.y + l * (1 - up * .9) - 1.5 * u, d.w * .12, 2.6 * u, 0, 0, TAU); g.fill(); }
      S.fx.rate(S, 'b', 18 * a, dt, () => ({ x: rnd(R.x, R.x + R.w), y: R.y + R.h, vx: rnd(-8, 8) * u, vy: -rnd(24, 60) * u, life: 1.3, s0: rnd(5, 14), s1: 15, sp: 'bubble', c: '#8dff4d', plain: true }));
    } },
  splat: { dur: .9, plain: true,
    init(S) { const { R, u } = S; burst(S, 30, () => { const a = rnd(-Math.PI, 0), v = rnd(60, 220) * u; return { x: R.cx + rnd(-12, 12) * u, y: R.y + R.h * .72, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(.5, .9), s0: rnd(6, 16), s1: 2, sp: 'drop', c: pick(['#57e03c', '#8dff4d', '#2fae1c']), g: 320, plain: true }; }); },
    draw(g, t, p, S) { ring(g, S.R.cx, S.R.y + S.R.h * .72, ease(t / .5) * 60 * S.u, 3 * S.u, '#8dff4d', 1 - clamp(t / .5), .4); } },
  /* 老鷹：疾風爪痕、羽毛 */
  eagle: { dur: 2.3,
    init(S) { const { R, u } = S; S.claw = Array.from({ length: 3 }, (_, i) => ({ o: (i - 1) * 15 * u })); },
    draw(g, t, p, S, dt) {
      const { R, u } = S, a = smooth(t / .15) * (1 - smooth((t - 1.7) / .6));
      edge(g, R, '#7a3a00', .5 * a, .5);
      S.fx.rate(S, 'w', t < .9 ? 46 : 12, dt, () => ({ x: R.x + R.w + 4 * u, y: rnd(R.y, R.cy + 10 * u), vx: -rnd(190, 330) * u, vy: rnd(60, 130) * u, rot: 1.25, life: .5, s0: 9, s1: 22, sp: 'bar', c: '#fff1d0' }));   // 風
      if (t > .75 && !S.hit) { S.hit = true; burst(S, 34, around(S, R.cx, R.cy, 40, 190, () => ({ life: rnd(1, 1.9), s0: rnd(8, 18), s1: 9, sp: 'feather', c: pick(['#8a5a2b', '#c08a4a', '#f4e6cc', '#ffffff']), drag: 1.8, g: 46, vr: rnd(-5, 5), plain: true }))); }
      const q = t - .78; if (q > 0 && q < .8) { const k = ease(q / .16), f = 1 - smooth((q - .3) / .5); flash(g, R, '#fff1d0', .45 * (1 - clamp(q / .16)));
        for (const c of S.claw) { const x0 = R.cx + 34 * u + c.o, y0 = R.cy - 36 * u, x1 = R.cx - 30 * u + c.o, y1 = R.cy + 36 * u, xe = x0 + (x1 - x0) * k, ye = y0 + (y1 - y0) * k, mx = (x0 + xe) / 2, my = (y0 + ye) / 2;
          for (const [w, s] of [[6, rgba('#ff7a1a', .55 * f)], [3, `rgba(255,255,255,${f})`]]) { g.fillStyle = s; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx + w * u, my + w * .5 * u, xe, ye); g.quadraticCurveTo(mx - w * .4 * u, my - w * .2 * u, x0, y0); g.fill(); } } }
    } },
  /* 降級卡：魔法陣、紫焰、惡魔笑臉 */
  curse: { dur: 2.4,
    draw(g, t, p, S, dt) {
      const { R, u } = S, a = smooth(t / .25) * (1 - smooth((t - 1.8) / .6)), k = ease(t / .5);
      edge(g, R, '#3a0070', .95 * a, .25); blob(g, R.cx, R.cy, 60 * u * k, '#a012ff', .45 * a);
      magicCircle(g, R.cx, R.cy, 42 * u * k, t * 1.6, '#d58bff', a); magicCircle(g, R.cx, R.y + R.h * .93, 62 * u * k, -t, '#b04dff', .6 * a, .22);
      S.fx.rate(S, 'p', 85 * a, dt, () => ({ x: rnd(R.x, R.x + R.w), y: R.y + R.h + 3 * u, vx: rnd(-10, 10) * u, vy: -rnd(40, 110) * u, life: rnd(.6, 1.1), s0: rnd(8, 18), s1: 1, sp: 'glow', c: pick(['#a012ff', '#ff4df0', '#5b12ff']) }));
      S.fx.stamp(g, '😈', '', R.cx, R.cy, (30 + 5 * Math.sin(t * 9)) * u * (t < .5 ? 2.2 - 1.2 * ease(t / .5) : 1), Math.sin(t * 7) * .12, a);
      if (t > .45) ring(g, R.cx, R.cy, ease((t - .45) / .7) * 120 * u, 3.4 * u, '#ff5df0', 1 - clamp((t - .45) / .7));
    } },
  /* JET 4／5：升級瞬間 */
  jet4: { dur: 1.2, init(S) { burst(S, 44, around(S, S.R.cx, S.R.cy + 12 * S.u, 60, 240, () => ({ life: rnd(.4, 1), s0: rnd(5, 12), s1: 1, sp: pick(['glow', 'twinkle']), c: pick(['#c800ff', '#ff7bff']), drag: 2 }))); },
    draw(g, t, p, S) { const { R, u } = S, a = 1 - clamp(t / 1.2); edge(g, R, '#b400ff', .8 * a, .45); for (const d of [0, .15]) ring(g, R.cx, R.cy + 10 * u, ease((t - d) / .7) * 120 * u, 3.4 * u, '#e066ff', t > d ? 1 - clamp((t - d) / .7) : 0); } },
  jet5: { dur: 1.7, init(S) { burst(S, 80, around(S, S.R.cx, S.R.cy + 12 * S.u, 60, 280, () => ({ life: rnd(.6, 1.4), s0: rnd(5, 14), s1: 1, sp: pick(['glow', 'twinkle', 'star']), c: pick(RAINBOW), drag: 1.8, g: 30 }))); },
    draw(g, t, p, S) { const { R, u } = S, a = smooth(t / .08) * (1 - smooth((t - 1) / .7)); flash(g, R, '#ffffff', .5 * (1 - clamp(t / .18))); RAINBOW.forEach((c, i) => { rays(g, R.cx, R.cy + 8 * u, 130 * u, 5, t * 1.8 + i * TAU / 30, c, .5 * a, .17); ring(g, R.cx, R.cy + 8 * u, ease((t - i * .07) / .8) * 125 * u, 2.6 * u, c, t > i * .07 ? 1 - clamp((t - i * .07) / .8) : 0); }); } },
  /* 充電卡：電池一格一格充滿、綠色電弧、能量往上冒 */
  charge: { dur: 2.2,
    init(S) { burst(S, 50, around(S, S.R.cx, S.R.cy, 60, 230, () => ({ life: rnd(.5, 1.1), s0: rnd(4, 10), s1: 1, sp: pick(['glow', 'twinkle']), c: pick(['#7dff4d', '#e8ff5a', '#ffffff']), drag: 2 }))); },
    draw(g, t, p, S, dt) {
      const { R, u } = S, a = smooth(t / .12) * (1 - smooth((t - 1.6) / .6)), fill = ease((t - .25) / 1);
      if (t < .25) flash(g, R, '#d8ff7a', .5 * (1 - t / .25));
      edge(g, R, '#59e83a', .55 * a, .5);
      blob(g, R.cx, R.cy, 60 * u, '#a8ff4d', .45 * a);
      rays(g, R.cx, R.cy, 120 * u, 18, t * .7, '#c8ff5a', .35 * a, .3);
      const w = 30 * u, h = 52 * u, x = R.cx - w / 2, y = R.cy - h / 2, cell = (h - 8 * u) / 5;
      g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a;
      g.lineWidth = 3 * u; g.strokeStyle = '#f4ffe0'; g.shadowColor = '#7dff4d'; g.shadowBlur = 14 * u;
      g.strokeRect(x, y, w, h); g.fillStyle = '#f4ffe0'; g.fillRect(R.cx - 7 * u, y - 5 * u, 14 * u, 5 * u);
      for (let i = 0; i < 5; i++) { const k = clamp(fill * 5 - i); if (k <= 0) continue; g.globalAlpha = a * k; g.fillStyle = i < 1 ? '#ffe14d' : '#7dff4d'; g.fillRect(x + 4 * u, y + h - 4 * u - (i + 1) * cell + 1.5 * u, w - 8 * u, cell - 3 * u); }
      g.restore();
      bigText(g, '+' + Math.round(S.opt.v?.s || 15), R.cx + 44 * u, R.cy - 30 * u, 22 * u, '#5fe83a', '#ffffff', smooth((t - .9) / .2) * a, -.12);
      if (Math.random() < dt * 14) S.arc = { p: boltPath(R.cx + rnd(-90, 90) * u, R.cy + rnd(-60, 60) * u, R.cx + rnd(-20, 20) * u, R.cy + rnd(-20, 20) * u, 8 * u, 10), t };
      if (S.arc && t - S.arc.t < .1) bolt(g, S.arc.p, 1.6 * u, '#b8ff5a', a);
      S.fx.rate(S, 'c', 70 * a, dt, () => ({ x: rnd(R.x, R.x + R.w), y: R.y + R.h + 4 * u, vx: rnd(-6, 6) * u, vy: -rnd(60, 140) * u, life: rnd(.6, 1.1), s0: rnd(3, 8), s1: 1, sp: pick(['glow', 'twinkle']), c: pick(['#7dff4d', '#e8ff5a']) }));
    } },
  /* 蟲洞卡：漩渦、往外飛的隧道環、跳躍瞬間一道白光 */
  warp: { dur: 2,
    draw(g, t, p, S, dt) {
      const { R, u } = S, a = smooth(t / .15) * (1 - smooth((t - 1.4) / .6)), spin = t * 5 + t * t * 4;
      edge(g, R, '#5a2dff', .7 * a, .4);
      for (let i = 0; i < 7; i++) { const k = (t * 1.4 + i / 7) % 1; ring(g, R.cx, R.cy, k * k * 150 * u, (1 + k * 4) * u, i % 2 ? '#56e0ff' : '#b45cff', a * k * (1 - k) * 3.2, .75); }
      g.save(); g.translate(R.cx, R.cy); g.lineCap = 'round'; g.lineWidth = 3.2 * u;
      for (let arm = 0; arm < 4; arm++) {
        g.beginPath();
        for (let s = 0; s <= 30; s++) { const k = s / 30, an = spin + arm * TAU / 4 + k * 4.2, r = (6 + k * 75) * u; g.lineTo(Math.cos(an) * r, Math.sin(an) * r * .75); }
        g.strokeStyle = rgba(arm % 2 ? '#7fe9ff' : '#d08bff', .8 * a); g.stroke();
      }
      g.restore();
      blob(g, R.cx, R.cy, (24 + 10 * Math.sin(t * 16)) * u, '#ffffff', .85 * a);
      if (t > .8 && t < 1.25) flash(g, R, '#efe6ff', .8 * (1 - Math.abs(t - .95) / .3));   // 跳！
      S.fx.rate(S, 'w', 120 * a, dt, () => { const an = rnd(0, TAU), v = rnd(180, 340) * u; return { x: R.cx + Math.cos(an) * 10 * u, y: R.cy + Math.sin(an) * 8 * u, vx: Math.cos(an) * v, vy: Math.sin(an) * v * .75, rot: an + Math.PI / 2, life: .45, s0: 8, s1: 30, sp: 'bar', c: pick(['#9fe9ff', '#d6a8ff']) }; });
      if (S.opt.v?.m) bigText(g, `+${Math.round(S.opt.v.m)} m`, R.cx, R.cy + 46 * u, 18 * u, '#9a6bff', '#ffffff', smooth((t - 1) / .2) * (1 - smooth((t - 1.6) / .4)), 0);
    } },
  /* 提示卡：燈泡亮起、兩個選項被打叉 */
  hint: { dur: 1.6,
    init(S) { burst(S, 30, around(S, S.R.cx, S.R.cy - 10 * S.u, 50, 180, () => ({ life: rnd(.5, 1), s0: rnd(4, 9), s1: 1, sp: 'twinkle', c: pick(['#fff3a0', '#ffd84d']), drag: 2 }))); },
    draw(g, t, p, S) {
      const { R, u } = S, a = smooth(t / .1) * (1 - smooth((t - 1.1) / .5)), y = R.cy - 12 * u;
      blob(g, R.cx, y, 50 * u, '#fff1a0', .6 * a); rays(g, R.cx, y, 110 * u, 16, t * .6, '#ffe36b', .45 * a, .35);
      S.fx.stamp(g, '💡', '', R.cx, y, (30 + 10 * ease(t / .3)) * u, Math.sin(t * 5) * .1, a);
      for (const [i, d] of [[-1, .35], [1, .5]]) bigText(g, '✕', R.cx + i * 46 * u, y + 36 * u, (12 + 10 * ease((t - d) / .2)) * u, '#ff4d4d', '#ffd0d0', clamp((t - d) / .12) * a, 0);
    } },
  /* 幸運草：四片葉子的光、金色星星 */
  lucky: { dur: 1.6,
    init(S) { burst(S, 40, around(S, S.R.cx, S.R.cy, 50, 200, () => ({ life: rnd(.6, 1.2), s0: rnd(4, 10), s1: 1, sp: pick(['twinkle', 'star', 'glow']), c: pick(['#5be37d', '#ffe14d', '#b6ff9a']), drag: 2, g: 20 }))); },
    draw(g, t, p, S) {
      const { R, u } = S, a = smooth(t / .1) * (1 - smooth((t - 1.1) / .5));
      blob(g, R.cx, R.cy, 55 * u, '#7dff9a', .5 * a); rays(g, R.cx, R.cy, 120 * u, 4, t * 2, '#9bff7a', .45 * a, .9); rays(g, R.cx, R.cy, 100 * u, 12, -t, '#ffe14d', .35 * a, .3);
      ring(g, R.cx, R.cy, ease(t / .6) * 100 * u, 3 * u, '#c8ffb0', 1 - clamp(t / .6));
      S.fx.stamp(g, '🍀', '', R.cx, R.cy, (14 + 26 * ease(t / .35)) * u, (1 - ease(t / .5)) * 6, a);
    } },
  /* 雙倍卡：禮物盒彈開、跳出 ×2 */
  double: { dur: 1.9,
    init(S) { burst(S, 56, around(S, S.R.cx, S.R.cy, 70, 260, () => ({ life: rnd(.6, 1.3), s0: rnd(4, 11), s1: 1, sp: pick(['star', 'twinkle', 'glow']), c: pick(['#ffd21f', '#ff6ad5', '#ffffff']), drag: 1.8, g: 50 }))); },
    draw(g, t, p, S) {
      const { R, u } = S, a = smooth(t / .08) * (1 - smooth((t - 1.35) / .55)), pop = ease((t - .15) / .35);
      if (t < .2) flash(g, R, '#fff0b0', .6 * (1 - t / .2));
      edge(g, R, '#ffb81f', .5 * a, .5);
      rays(g, R.cx, R.cy, 130 * u, 20, t * .8, '#ffd84d', .4 * a, .3);
      for (const d of [0, .2]) ring(g, R.cx, R.cy, ease((t - d) / .7) * 110 * u, 3 * u, '#ffe98a', t > d ? 1 - clamp((t - d) / .7) : 0);
      S.fx.stamp(g, '🎁', '', R.cx, R.cy + 26 * u * pop, 34 * u * (1 - .3 * pop), Math.sin(t * 30) * .12 * (1 - pop), a * (1 - pop * .5));
      bigText(g, '×2', R.cx, R.cy - 14 * u - 10 * u * pop, (12 + 34 * pop) * u, '#ff2d7a', '#ffe3f1', pop * a, Math.sin(t * 6) * .05);
    } },
  /* 反射鏡：鏡片從四周飛來圍成一圈、反光掃過 */
  mirror: { dur: 1.7,
    init(S) { S.panes = Array.from({ length: 10 }, (_, i) => ({ a: i * TAU / 10, d: i * .04 })); },
    draw(g, t, p, S) {
      const { R, u } = S, a = smooth(t / .1) * (1 - smooth((t - 1.2) / .5)), r = 48 * u;
      blob(g, R.cx, R.cy, 60 * u, '#bfe8ff', .35 * a);
      for (const k of S.panes) {
        const b = ease((t - k.d) / .45), far = (1 - b) * 90 * u, an = k.a + t * .6, x = R.cx + Math.cos(an) * (r + far), y = R.cy + Math.sin(an) * (r + far) * .8;
        if (b <= 0) continue;
        g.save(); g.translate(x, y); g.rotate(an + Math.PI / 2); g.globalAlpha = clamp(b * a);
        const l = g.createLinearGradient(-8 * u, -12 * u, 8 * u, 12 * u); l.addColorStop(0, '#ffffff'); l.addColorStop(.5, '#7fcfff'); l.addColorStop(1, '#e8f6ff');
        g.fillStyle = l; g.beginPath(); g.moveTo(0, -13 * u); g.lineTo(8 * u, 0); g.lineTo(0, 13 * u); g.lineTo(-8 * u, 0); g.closePath(); g.fill(); g.restore();
      }
      const sweep = (t * 1.4) % 1.4 - .2, lg = g.createLinearGradient(R.x + R.w * sweep - 40 * u, R.y, R.x + R.w * sweep + 40 * u, R.y + R.h);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, `rgba(255,255,255,${.5 * a})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.fillRect(R.x, R.y, R.w, R.h);
      S.fx.stamp(g, '🪞', '', R.cx, R.cy, 30 * u * ease(t / .3), 0, a);
    } },
  /* 反射！鏡面被打中裂開、光束彈回去 */
  reflect: { dur: 1.8,
    init(S) { const { R, u } = S; S.x = R.cx; S.y = R.cy - 6 * u; burst(S, 50, around(S, S.x, S.y, 80, 280, () => ({ life: rnd(.4, 1), s0: rnd(4, 11), s1: 1, sp: pick(['shard', 'twinkle', 'glow']), c: pick(['#d8f3ff', '#7fd4ff', '#ffffff']), drag: 2.2 }))); },
    draw(g, t, p, S, dt) {
      const { R, u } = S, a = 1 - smooth((t - 1.1) / .7), s = 36 * u * (1 + .06 * Math.sin(t * 30) * (1 - clamp(t / .4)));
      flash(g, R, '#e6f7ff', .65 * (1 - clamp(t / .18)));
      edge(g, R, '#7fd4ff', .5 * a, .5);
      g.save(); g.translate(S.x, S.y); g.globalAlpha = .9 * a; g.lineWidth = 2.4 * u; g.strokeStyle = '#e8f8ff'; g.shadowColor = '#7fd4ff'; g.shadowBlur = 16 * u;
      g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .7, 0); g.lineTo(0, s); g.lineTo(-s * .7, 0); g.closePath(); g.fillStyle = 'rgba(160,220,255,.18)'; g.fill(); g.stroke();
      for (let i = 0; i < 6; i++) { const an = i * TAU / 6 + .3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(an) * s * .55, Math.sin(an) * s * .55); g.stroke(); }
      g.restore();
      for (const d of [0, .1, .22]) ring(g, S.x, S.y, ease((t - d) / .6) * 110 * u, 3 * u, '#bfe9ff', t > d ? 1 - clamp((t - d) / .6) : 0);
      const k = ease((t - .15) / .6), by = S.y - k * R.h * .55;
      if (t > .15 && t < 1) { S.fx.rate(S, 'r', 90, dt, () => ({ x: S.x + rnd(-6, 6) * u, y: by, vx: rnd(-20, 20) * u, vy: rnd(20, 60) * u, life: .45, s0: rnd(6, 12), s1: 1, sp: 'glow', c: pick(['#ffffff', '#9fe0ff']) })); blob(g, S.x, by, 22 * u, '#ffffff', 1 - k); }
      bigText(g, '反射！', R.cx, R.cy + 40 * u, 17 * u, '#3fb8ff', '#ffffff', smooth((t - .1) / .2) * a, -.06);
    } },
};
const RAINBOW = ['#ff4d6d', '#ff9f1a', '#ffe14d', '#5be37d', '#3fa9ff', '#c86bff'];
function magnetField(g, t, S, dt, dir, a) {   // dir：1 = 往前衝（自己）、-1 = 被往後拖
  const { R, u } = S; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    const c = s < 0 ? '#ff3d6f' : '#4d7bff';
    for (let i = 0; i < 6; i++) { const w = (22 + i * 14) * u; g.lineWidth = (2.6 - i * .28) * u; g.setLineDash([9 * u, 6 * u]); g.lineDashOffset = -t * 120 * u * dir; g.strokeStyle = rgba(c, (.85 - i * .11) * a); g.beginPath(); g.moveTo(R.cx + s * 6 * u, R.y + R.h); g.bezierCurveTo(R.cx + s * w * 1.7, R.y + R.h * .72, R.cx + s * w * 1.7, R.y + R.h * .28, R.cx + s * 6 * u, R.y); g.stroke(); }
    edge(g, { ...R, cx: R.cx - s * 30 * u }, c, .35 * a, .55);
  }
  g.setLineDash([]);
  for (let i = 0; i < 3; i++) { const k = (t * 1.6 + i / 3) % 1, q = dir > 0 ? k : 1 - k; ring(g, R.cx, R.cy + 8 * u, (8 + q * 90) * u, 2.4 * u, i % 2 ? '#ff5d9a' : '#7fa0ff', a * (1 - q)); }
  if (Math.random() < dt * 22) S.arc = { p: boltPath(R.cx - rnd(25, 60) * u, R.cy + rnd(-30, 30) * u, R.cx + rnd(25, 60) * u, R.cy + rnd(-30, 30) * u, 9 * u, 11), t };
  if (S.arc && t - S.arc.t < .12) bolt(g, S.arc.p, 1.3 * u, '#c06bff', a);
  S.fx.rate(S, 'q', 60 * a, dt, () => { const an = rnd(0, TAU), v = rnd(80, 170) * u, d = dir > 0 ? 12 * u : rnd(70, 100) * u; return { x: R.cx + Math.cos(an) * d, y: R.cy + Math.sin(an) * d, vx: Math.cos(an) * v * dir, vy: Math.sin(an) * v * dir, life: .6, s0: rnd(4, 9), s1: 1, sp: 'glow', c: an > Math.PI / 2 && an < Math.PI * 1.5 ? '#ff3d6f' : '#4d7bff' }; });
}
/* 持續中的狀態：每幀畫，量不大 */
const HOLDS = {
  star(g, t, S, dt, a) { const { R, u } = S; RAINBOW.forEach((c, i) => edge(g, R, c, .16 * a * (1 + Math.sin(t * 5 + i * TAU / 6)), .55)); S.fx.rate(S, 's', 11 * a, dt, () => ({ x: rnd(R.x, R.x + R.w), y: rnd(R.y, R.y + R.h), vx: 0, vy: -rnd(8, 26) * u, rot: rnd(0, 6), vr: 3, life: .8, s0: rnd(3, 9), s1: 1, sp: pick(['star', 'twinkle']), c: pick(RAINBOW) })); },
  freeze(g, t, S, dt, a) { const { R, u } = S; edge(g, R, '#a8ecff', .7 * a, .5); S.fx.rate(S, 'n', 8 * a, dt, () => ({ x: rnd(R.x, R.x + R.w), y: R.y - 2 * u, vx: rnd(-10, 10) * u, vy: rnd(18, 40) * u, vr: 1, life: 1.8, s0: rnd(3, 7), s1: 3, sp: '❄️', c: '' })); },
  curse(g, t, S, dt, a) { const { R, u } = S; edge(g, R, '#7a10d0', (.45 + .25 * Math.sin(t * 7)) * a, .45); S.fx.rate(S, 'p', 22 * a, dt, () => ({ x: rnd(R.x, R.x + R.w), y: R.y + R.h, vx: 0, vy: -rnd(22, 60) * u, life: .8, s0: rnd(5, 12), s1: 1, sp: 'glow', c: pick(['#a012ff', '#ff4df0']) })); },
  lightning(g, t, S, dt, a) { const { R, u } = S; edge(g, R, '#6fb8ff', .28 * a, .6); if (Math.random() < dt * 5) { const top = Math.random() < .5, x = rnd(R.x, R.x + R.w); S.arc = { t, p: top ? boltPath(x, R.y, x + rnd(-30, 30) * u, R.y + rnd(8, 22) * u, 5 * u, 7) : boltPath(x, R.y + R.h, x + rnd(-30, 30) * u, R.y + R.h - rnd(8, 22) * u, 5 * u, 7) }; } if (S.arc && t - S.arc.t < .14) bolt(g, S.arc.p, u, '#8fd0ff', a); },
  boost(g, t, S, dt, a) { edge(g, S.R, '#ff6a1a', .35 * a, .6); },
  double(g, t, S, dt, a) { const { R, u } = S; edge(g, R, '#ffc21f', (.26 + .12 * Math.sin(t * 6)) * a, .6); S.fx.rate(S, 'x', 5 * a, dt, () => ({ x: rnd(R.x, R.x + R.w), y: R.y + R.h, vx: 0, vy: -rnd(30, 60) * u, life: 1.4, s0: rnd(5, 8), s1: 3, sp: pick(['twinkle', 'star']), c: pick(['#ffd21f', '#fff3a0']) })); },
  mirror(g, t, S, dt, a) { edge(g, S.R, '#a8e2ff', (.14 + .08 * Math.sin(t * 3)) * a, .72); }
};

/* ---------- 播放器 ---------- */
/* 大螢幕：每一格中間跳的字 [圖示, 文字, 音效] */
export const HIT_WORD = { shell: ['💥', '翻車！', 'item:hit'], banana: ['🍌', '前方有香蕉皮！', 'item:peel'], slip: ['🍌', '打滑！', 'item:banana'], freeze: ['🧊', '結冰！', 'item:freeze'], pull: ['🧲', '被拉住！', 'item:magnet'], lightning: ['⚡', '縮小！', 'item:zap'], ink: ['🦑', '墨汁！', 'item:ink'],
  ghosted: ['👻', '被偷走加速！', 'item:ghost'], steal: ['👻', '偷到加速！', null], slime: ['🟢', '黏液來了！', 'item:slime'],
  curse: ['😈', '降級！', 'item:curse'], eagle: ['🦅', '卡片被叼走！', 'item:snatch'], eaglemiss: ['🦅', '撲了個空', null], guard: ['🛡️', '護盾啟動！', 'item:shield'],
  blocked: ['⭐', '無敵擋下！', 'item:blocked'], pop: ['🛡️', '護盾擋下！', 'item:pop'], boost: ['🍄', '火箭衝刺！', 'item:boost'], star: ['⭐', '無敵！', 'item:star'], shield: ['🛡️', '護盾待命', 'item:shield'], rewind: ['⏪', '速度恢復！', 'item:rewind'], magnet: ['🧲', '磁力衝刺！', null],
  charge: ['🔋', '充電 +15 秒！', 'item:charge'], warp: ['🌀', '蟲洞傳送！', 'item:warp'], double: ['🎁', '雙倍時間！', 'item:double'], mirror: ['🪞', '反射鏡待命', 'item:mirror'], reflect: ['🪞', '反射！', 'item:reflect'] };
/* 出手時的音效（沒列到的用 item:throw） */
export const CAST_SFX = { mushroom: 'item:boost', star: 'item:star', shield: 'item:shield', rewind: 'item:rewind', magnet: 'item:magnet', lightning: 'item:zap', eagle: 'item:eagle', curse: 'item:curse', charge: 'item:charge', warp: 'item:warp', hint: 'item:hint', double: 'item:double', lucky: 'item:lucky', mirror: 'item:mirror' };

export class ItemShow {
  /* stage：要疊上去的容器；before：插在哪個元素後面（預設最上層） */
  constructor(stage, after = null) {
    this.canvas = document.createElement('canvas'); this.canvas.className = 'fx-show';
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    if (after) after.after(this.canvas); else stage.append(this.canvas);
    this.g = this.canvas.getContext('2d');
    this.scenes = []; this.holds = new Map(); this.bits = []; this.level = 1; this.dirty = false;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  get amount() { return (this.level < 1 ? .4 : 1) * (this.reduced ? .5 : 1) * (this.small ? .6 : 1); }
  has(name) { return !!SCENES[name]; }
  /* opt.rect：CSS 像素的區域（預設整張）；opt.style：[主色, 亮色]；opt.shift：整段往上／下移（佔高度的比例） */
  play(name, opt = {}) {
    const def = SCENES[name];
    if (!def) return;
    this.measure();
    const S = { name, def, t: 0, acc: {}, fx: this, opt, c1: opt.style?.[0] || '#ffd34d', c2: opt.style?.[1] || '#ffffff' };
    S.R = this.region(opt.rect, opt.shift); S.u = S.R.u; S.clip = !!opt.rect;
    this.small = !!opt.rect; this.owner = S;
    def.init?.(S);
    this.small = false;
    this.scenes.push(S);
    if (this.scenes.length > 7) this.scenes.shift();
  }
  hold(name, on) {
    const h = this.holds.get(name);
    if (on && !h) this.holds.set(name, { t: 0, a: 0, on: true, acc: {}, fx: this });
    else if (h) h.on = on;
  }
  clear() { this.scenes = []; this.bits = []; this.holds.clear(); }
  add(b) {
    if (this.bits.length > (this.level < 1 ? 220 : 620)) return;
    b.age = 0; b.rot ??= 0; b.vr ??= 0; b.R = this.owner?.clip ? this.owner.R : null;
    this.bits.push(b);
  }
  /* 每秒 n 顆 */
  rate(S, key, n, dt, make) { S.acc[key] = (S.acc[key] || 0) + n * dt * this.amount; while (S.acc[key] >= 1) { S.acc[key]--; this.add(make()); } }
  stamp(g, kind, colour, x, y, size, rot = 0, alpha = 1) { if (alpha <= .01) return; g.save(); g.globalAlpha = clamp(alpha); g.globalCompositeOperation = 'source-over'; g.translate(x, y); g.rotate(rot); g.drawImage(sprite(kind, colour), -size / 2, -size / 2, size, size); g.restore(); }
  measure() {
    const c = this.canvas, q = this.level < 1 ? .4 : .6, w = Math.max(2, Math.round(c.clientWidth * q)), h = Math.max(2, Math.round(c.clientHeight * q));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.k = w / Math.max(1, c.clientWidth);
  }
  region(r, shift = 0) {
    const k = this.k, R = r ? { x: r.x * k, y: r.y * k, w: r.width * k, h: r.height * k } : { x: 0, y: 0, w: this.canvas.width, h: this.canvas.height };
    R.cx = R.x + R.w / 2; R.cy = R.y + R.h * (.5 + shift); R.u = Math.min(R.w, R.h * 1.3) / 130;
    return R;
  }
  update(dt) {
    const g = this.g;
    if (!this.scenes.length && !this.bits.length && !this.holds.size) { if (this.dirty) { g.clearRect(0, 0, this.canvas.width, this.canvas.height); this.dirty = false; } return; }
    this.measure(); this.dirty = true;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const [name, h] of this.holds) {
      h.t += dt; h.a = clamp(h.a + (h.on ? dt : -dt) * 4);
      if (!h.on && !h.a) { this.holds.delete(name); continue; }
      h.R = this.region(); h.u = h.R.u; this.owner = h;
      g.save(); g.globalCompositeOperation = 'lighter'; HOLDS[name]?.(g, h.t, h, dt, h.a); g.restore();
    }
    this.scenes = this.scenes.filter(S => (S.t += dt) < S.def.dur);
    this.paintBits(g, dt, true);
    for (const S of this.scenes) {
      this.owner = S; this.small = S.clip;
      g.save();
      if (S.clip) { g.beginPath(); g.rect(S.R.x, S.R.y, S.R.w, S.R.h); g.clip(); }
      g.globalCompositeOperation = S.def.plain ? 'source-over' : 'lighter';
      S.def.draw(g, S.t, S.t / S.def.dur, S, dt);
      g.restore();
    }
    this.small = false; this.owner = null;
    this.paintBits(g, 0, false);
  }
  /* 粒子：under 的（煙）先畫，其他後畫 */
  paintBits(g, dt, under) {
    const base = Math.min(this.canvas.width, this.canvas.height * 1.3) / 130;
    if (dt) {
      const keep = [];
      for (const b of this.bits) {
        b.age += dt; if (b.age >= b.life) continue;
        const k = b.drag ? Math.exp(-b.drag * dt) : 1;
        b.vx *= k; b.vy = b.vy * k + (b.g || 0) * dt * (b.R?.u ?? base); b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; keep.push(b);
      }
      this.bits = keep;
    }
    for (const b of this.bits) {
      if (!!b.under !== under) continue;
      const p = b.age / b.life, s = (b.s0 + (b.s1 - b.s0) * p) * (b.R ? b.R.u : base);
      if (b.R && (b.x < b.R.x || b.x > b.R.x + b.R.w || b.y > b.R.y + b.R.h)) continue;
      g.globalCompositeOperation = b.plain || b.under || !b.c ? 'source-over' : 'lighter';
      g.globalAlpha = clamp((1 - p) * 1.7);
      g.setTransform(1, 0, 0, 1, b.x, b.y); if (b.rot) g.rotate(b.rot);
      g.drawImage(sprite(b.sp, b.c), -s / 2, -s / 2, s, s);
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
}
