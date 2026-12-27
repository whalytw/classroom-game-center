/* 滾球迷宮 — 檢視工具用的畫面示範：不連線、不寫資料。ui.html?ui=種類&th=主題&look=畫風&b=球
   種類：quiz 題目卡、ok 答對、bad 答錯、gate 岔路、result 結算、side 到終點、champ 第一名、album 收藏冊、rush 個人賽道、team 分組賽道、podium 頒獎典禮、teampodium 分組頒獎 */
import { THEME_IDS, STYLES, BALLS, thumb } from './tm-scene.js?v=tm11';
const Q = new URLSearchParams(location.search), g = k => Q.get(k), th = THEME_IDS.includes(g('th')) ? g('th') : 'wood', style = STYLES[g('look')] ? g('look') : 'pencil', ui = g('ui') || 'quiz', ball = BALLS[g('b')] ? Number(g('b')) : 4, look = { theme: th, style, ball };
const host = ['rush', 'team', 'podium', 'teampodium'].includes(ui), css = document.createElement('link'); css.rel = 'stylesheet'; css.href = `css/tm-${host ? 'host' : 'join'}.css?v=tm11`; await new Promise(r => { css.onload = css.onerror = r; document.head.append(css); });
document.body.style.cssText = `margin:0;height:100vh;overflow:hidden;background:#223 url("${thumb(th, style)}") center/cover`; const add = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return document.body.appendChild(e); };
if (['quiz', 'ok', 'bad', 'gate'].includes(ui)) {
  const { QuizPanel, GateCard } = await import('./tm-quiz.js?v=tm11'), q = { prompt: '某地一天的氣溫可用 y = 5 sin(πt/12) + 23 表示，最高溫是幾度？', answer: 28, hint: '正弦函數的最大值是 1，代入後再加上平移的量', unit: '週期性數學模型', level: 2, options: [23, 28, 18, 5, 33] };
  if (ui === 'gate') new GateCard().show({ q, a: 28, b: 18, look }); else { const p = new QuizPanel(); p.ask({ q, time: 50, label: '中繼站 2', look, next: ok => ok ? '下一題升到難度 3（6 個選項）' : '下一題降到難度 1（4 個選項）', onAnswer() {} }); if (ui !== 'quiz') { setTimeout(() => { p.settle(ui === 'ok' ? 28 : 18); clearTimeout(p.fbT); }, 700); } }
} else if (ui === 'album') {
  const { openAlbum } = await import('./tm-result.js?v=tm11'), { Album } = await import('./tm-album.js?v=tm11'), a = new Album(0, 'cgcTiltDemo.'); a.save = () => {}; Object.assign(a.d, { cl: 17, gem: 88, ok: 61, q: 80, top: 6, safe: 4, th: { wood: 6, candy: 2, dino: 15, ice: 1, sakura: 3 }, balls: [20, 21, 22, 27] }); openAlbum(add('section', 'ta hidden'), a, { ...look, use() {} });
} else if (!host) {
  const { Result } = await import('./tm-result.js?v=tm11'), side = ui === 'side';
  new Result(add('section', 'tr hidden')).show({ key: 'demo', side, good: true, title: side ? '到終點了！' : '比賽結束', main: side ? '<small>用時</small> 1:42.3' : '<small>過了</small> 4<small> 關</small>', stars: 23, ok: 14, q: 16, falls: 3, rank: ui === 'champ' ? 1 : 5, final: !side, rec: side ? { race: true, best: 108500, now: 102300, isNew: true } : { race: false, best: 3, now: 4, isNew: true }, won: [{ theme: th, tier: 2 }, { ball: 21 }], theme: th, style, ball, team: '', wait: side ? '等其他同學…' : '' });
} else {
  const { standings, teamStandings, TEAMS } = await import('./tm-common.js?v=tm11');
  if (ui.endsWith('podium')) {
    const { Podium } = await import('./tm-podium.js?v=tm11'), el = add('div', 'tp hidden'), team = ui === 'teampodium', pick = [ball, 14, 25], pod = new Podium(el), go = () => pod.play({ theme: th, style, title: team ? '🤝 分組合計' : '⏱ 限時闖關比關數', places: [0, 1, 2].map(i => team ? { rank: i + 1, name: TEAMS[i][0], unit: '', text: `平均 ${(3.25 - i * .5).toFixed(2)} 關　⭐ ${42 - i * 5}`, color: TEAMS[i][1] } : { rank: i + 1, name: String([12, 3, 27][i]), unit: '號', text: `${8 - i * 2} 關　⭐ ${30 - i * 4}`, b: pick[i] }), onClose: go }); go();
  } else {
    const { Track } = await import('./tm-track.js?v=tm11'), c = add('canvas', ''), L = Array.from({ length: 30 }, (_, i) => ({ uid: 'u' + i, seat: i + 1, p: { b: i % BALLS.length, cl: 0, lit: 0, nd: 5, gem: 0, ct: 1e5 + i * 999 } })); c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%';
    const t = new Track(c), step = n => { for (let j = 0; j < n; j++) { const p = L[Math.floor(Math.random() ** 1.4 * 30)].p; p.gem++; if (++p.lit >= 5) { p.lit = 0; p.cl++; } } t.set({ list: standings(L, ui), teams: ui === 'team' ? teamStandings(L, 4) : null, theme: th, style, tag: 'demo' }); }; step(40); t.start(); setInterval(() => step(6), 1200);
  }
}
