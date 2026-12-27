/* 檢視工具的「音效」頁：逐個試聽真實錄音版與原本的合成版、看用在哪些演出、每段錄音的來源；也能單獨播每一段原始片段 */
import { sfx, setReal, realReady, loadReal, hasReal, sfxNames, playClip } from './bg-audio.js?v=bg32';
import { CLIPS } from './bg-real-map.js?v=bg32';
import { ANIMS } from './bg-anims.js?v=bg32';
const ZH = { ding: '叮（開出號碼）', reveal: '揭曉', kachunk: '機關卡榫', tick: '倒數滴答', spin: '轉輪', drum: '小鼓＋鈸', fanfare: '號角', whoosh: '呼嘯而過', pop: '啵', boing: '彈跳', crash: '撞毀', bonk: '敲到頭', huff: '噴鼻息', scrape: '刮、拖', stomp: '重踏', ole: '歐蕾歡呼', cluck: '母雞咯咯', strain: '繩子繃緊', plop: '噗通', coins: '金幣', bubble: '氣泡', roll: '滾動', mark: '蓋章', line: '連線', bingo: '賓果', wish: '許願', go: '出發', count: '倒數', rattle: '搖晃', crank: '轉把手', crack: '裂開', boom: '爆炸', splash: '水花', meow: '貓叫', laser: '雷射', foot: '腳步聲', iai: '拔刀斬', sheathe: '收刀', poof: '化成煙', shuri: '手裡劍', chop: '切、砍', bleat: '羊叫', lasso: '甩繩圈', gallop: '蹄聲', bigsplash: '大水花', slash: '揮刀', scratch: '刮刮樂', rocket: '火箭', beep: '嗶', shatter: '玻璃破碎', sparkle: '閃亮', whistle: '哨音', clap: '鼓掌', splat: '啪嘰', hit: '重擊', bighit: '大重擊', riser: '張力上升', swish: '揮動', shimmer: '微光', stinger: '亮相和弦', cheer: '歡呼', rumble: '地鳴', gong: '鑼', rawrs: '小恐龍、小龍叫', giggle: '偷笑', sleigh: '雪橇鈴', creak: '木頭嘎吱', thunder: '打雷', burp: '打嗝', engine: '引擎', beam: '光束', moo: '牛叫', rawr: '大吼', chirp: '啾啾', wood: '木頭碰撞', clank: '金屬碰撞', servo: '機械手臂', ink: '噴墨', drumroll: '鼓聲滾奏', heart: '心跳', magic: '魔法', water: '水聲', flame: '火焰', flip: '翻動', fwork: '煙火', zap: '電擊' };
const KIND = { dig: '挖土', cloth: '布', page: '紙', parrot: '鸚鵡', sea: '海怪', chain: '鐵鍊', bone: '骨頭' };
const GROUND = { stone: '石地', wood: '木板', grass: '草地', sand: '沙地', snow: '雪地', wet: '濕地' };
const btn = (cls, attr, text) => `<button type="button" class="${cls}" ${attr}>${text}</button>`;
export class SoundLab {
  constructor(root) {
    this.root = root; this.built = false;
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.clip) { playClip(b.dataset.clip); return; }
      if (!b.dataset.sfx) return;
      const arg = b.dataset.arg ? JSON.parse(b.dataset.arg) : undefined;
      setReal(b.dataset.real === '1'); sfx(b.dataset.sfx, ...(arg === undefined ? [] : [arg])); setReal(true);
    });
  }
  uses() {   // 每個音效（含用途）→ 用在哪些演出
    const U = {};
    for (const [id, a] of Object.entries(ANIMS)) for (let v = 0; v < 3; v++) for (const c of a.cues(3, v)) { const n = c[1] === 'step' ? c[2] : c[1], k = c[1] === 'step' ? undefined : c[2], key = n + (typeof k === 'string' ? '|' + k : ''); (U[key] ||= new Map()).set(id, a.name); }
    return U;
  }
  async open() {
    if (!this.built) {
      this.built = true; const U = this.uses(), rows = [];
      for (const n of sfxNames()) {
        if (n === 'foot') continue;
        const kinds = [undefined, ...new Set(Object.keys(U).filter(k => k.startsWith(n + '|')).map(k => k.split('|')[1]))];
        for (const k of kinds) { const real = hasReal(n) && !(n === 'chirp' && !k), w = [...(U[n + (k ? '|' + k : '')]?.values() || [])]; if (k === undefined && !w.length && kinds.length > 1) continue; rows.push({ n, k, real, w }); }
      }
      rows.sort((a, b) => b.real - a.real || b.w.length - a.w.length);
      const row = ({ n, k, real, w }) => { const a = k ? `data-arg='${JSON.stringify(k)}'` : ''; return `<tr><td><b>${ZH[n] || n}${k ? `（${KIND[k] || k}）` : ''}</b><small>${n}</small></td><td>${real ? btn('r', `data-sfx="${n}" data-real="1" ${a}`, '▶ 真實錄音') : '<i>維持合成音</i>'}</td><td>${btn('', `data-sfx="${n}" data-real="0" ${a}`, real ? '▶ 原本的' : '▶ 播放')}</td><td>${w.length ? w.join('、') : '介面、頒獎典禮或備用'}</td></tr>`; };
      const foot = [...Object.keys(GROUND).map(g => [GROUND[g], { ground: g, g: .8 }]), ['巨獸重踏', { big: true, g: 1 }], ['貓、兔軟腳掌', { soft: true, ground: 'wood', g: .8 }]].map(([t, o]) => { const a = `data-sfx="foot" data-arg='${JSON.stringify(o)}'`; return `<tr><td><b>腳步聲：${t}</b><small>foot</small></td><td>${btn('r', a + ' data-real="1"', '▶ 真實錄音')}</td><td>${btn('', a + ' data-real="0"', '▶ 原本的')}</td><td>角色腳掌著地時</td></tr>`; }).join('');
      const clips = Object.entries(CLIPS).map(([n, [, len, src]]) => btn('c', `data-clip="${n}"`, `▶ ${n}<small>${len.toFixed(2)} 秒｜${src}</small>`)).join('');
      this.root.innerHTML = `<div class="lab"><p class="st"></p><p>按「真實錄音」和「原本的」比較。覺得不好聽，告訴我音效名稱（灰色小字）就能換或改回原本的。</p><table><thead><tr><th>音效</th><th>現在用的</th><th>原本的合成音</th><th>用在哪些演出</th></tr></thead><tbody>${rows.map(row).join('')}${foot}</tbody></table><h3>每一段錄音（全部 CC0）</h3><div class="clips">${clips}</div></div>`;
    }
    const st = this.root.querySelector('.st'); st.textContent = '點一下畫面後開始載入真實錄音…';
    const wait = setInterval(async () => { if (this.root.offsetParent === null) { clearInterval(wait); return; } if (realReady()) { clearInterval(wait); st.textContent = `✅ 真實錄音已載入（${Object.keys(CLIPS).length} 段）`; } }, 300);
    const n = await loadReal(); if (!n) st.textContent = '⚠️ 真實錄音載入失敗，目前播的都是合成音';
  }
}
