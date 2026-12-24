/* 礦車競速 — 自動畫質與穩定節奏（只給「自動」畫質用）
   平板快慢差很多。這裡一邊跑一邊量每秒幾格，跑不動就往下一級，跑得很順才往上試一級。
   前兩級（1、2）幾乎看不出差別：先關光暈、遠處提早用簡化模型；真的很慢才降解析度與可視距離。
   量到的等級記在平板裡，下一場直接從那一級開始，不必每次先卡十幾秒。 */
import * as THREE from 'three';

/* detail 多近才用細緻模型；view 可視距離；res 解析度（乘老師的設定）；fx 粒子與天氣的量；post 光暈 */
export const LEVELS = [
  { detail: 1, view: 1, res: 1, fx: 1, post: true },
  { detail: .85, view: .94, res: 1, fx: 1, post: false },
  { detail: .6, view: .82, res: 1, fx: .7, post: false },
  { detail: .5, view: .7, res: .82, fx: .5, post: false },
  { detail: .42, view: .58, res: .67, fx: .4, post: false }
];
const KEY = 'cgcRailway.pace', LAST = LEVELS.length - 1;

export class Pace {
  constructor(change = () => {}) {
    this.change = change; this.level = 0; this.best = 0; this.half = false; this.capped = 0; this.seen = []; this.log = [];
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (Number.isInteger(v?.level)) this.level = Math.max(0, Math.min(LAST, v.level)); } catch { /* 略過 */ }
    this.reset(2.5);
  }
  get now() { return LEVELS[this.level]; }
  /* 重新開始量；rest：先等幾秒（剛換場景、剛換等級時的停頓不算） */
  reset(rest = .8) { this.rest = rest; this.time = 0; this.count = 0; this.even = 0; this.good = 0; }
  set(level, why = '') {
    level = Math.max(this.best, Math.min(LAST, level)); if (level === this.level) return;
    this.log.push(`${this.level}→${level} ${why}`); this.level = level; this.since = 0; this.reset(); this.save(); this.change(level);
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ level: this.level })); } catch { /* 略過 */ } }
  /* 每一格呼叫一次；dt：距離上一格幾秒 */
  update(dt) {
    if (dt > .5) { this.reset(1); return; }
    this.since = (this.since || 0) + dt;
    if (this.rest > 0) { this.rest -= dt; return; }
    if (dt > .12) return;   // 偶爾一次的大停頓（載入模型）和畫質無關
    this.time += dt; this.count++; if (Math.abs(dt - 1 / 30) < .0045) this.even++;
    if (this.time < 1.2) return;
    const fps = this.fps = this.count / this.time, steady30 = Math.abs(fps - 30) < 1.6 && this.even / this.count > .85; this.time = 0; this.count = this.even = 0;
    if (this.half) {   // 固定每秒 30 格：連 27 格都不到才再往下
      this.slow = fps < 27 ? (this.slow || 0) + 1 : 0; if (this.slow >= 2) { this.slow = 0; this.set(this.level + 1, fps.toFixed(0)); }
      return;
    }
    /* 降畫質也沒變快（例如省電模式把平板限制在 30 格）：維持原本的等級，除非之後快慢差很多 */
    if (this.capped) { if (fps > this.capped * .8 && fps < this.capped * 1.25) return; this.capped = 0; this.seen = []; }
    this.seen[this.level] = fps;
    if (steady30 || fps < (this.level < 2 ? 50 : 31)) {
      const from = this.seen.findIndex((v, i) => v && i <= this.level - 2 && fps < v * 1.07);
      if (from >= 0) { this.capped = fps; this.best = Math.min(this.best, from); this.seen = []; this.set(from, '降了沒變快 ' + fps.toFixed(0)); return; }
    }
    if (steady30) this.set(this.level + 1, '30 穩定');
    else if (fps < 24) this.set(this.level + 2, fps.toFixed(0));
    else if (fps < (this.level < 2 ? 50 : 31)) {
      if (this.rose && this.since < 45) { this.best = this.level + 1; this.rose = false; }   // 剛往上試就變慢：以後不再試
      this.set(this.level + 1, fps.toFixed(0));
    } else if (this.level >= 2 && fps < 41) { this.shaky = (this.shaky || 0) + 1; if (this.shaky >= 3) { this.half = true; this.log.push('固定 30 格 ' + fps.toFixed(0)); this.reset(); } }
    else {
      this.shaky = 0; this.good = fps > 56 ? this.good + 1 : 0;
      if (this.good >= 12 && this.level > this.best) { this.rose = true; this.set(this.level - 1, '有餘力'); }
    }
  }
  /* 固定 30 格時：這一格太早到就跳過（忽快忽慢比穩定的 30 格更像「卡」） */
  skip(ms) { return this.half && ms < 26; }
}

/* 關掉光暈後，畫面的飽和與對比會跟著變淡。把調色併進原本的色調換算裡，關光暈時顏色不變、也不用多畫一次。
   曝光值加 10 代表「要調色」（曝光本來就會傳給每一種材質） */
export const GRADED = 10;
export function patchToneMapping() {
  const k = 'tonemapping_pars_fragment', src = THREE.ShaderChunk[k]; if (src.includes('rrGrade')) return;
  const from = src.indexOf('vec3 ACESFilmicToneMapping'), end = src.indexOf('return saturate( color );', from), a = src.slice(from, end);
  if (from < 0 || end < 0 || !a.includes('color *= toneMappingExposure / 0.6;')) return console.warn('色調換算沒有改到');
  THREE.ShaderChunk[k] = src.slice(0, from) + a.replace('color *= toneMappingExposure / 0.6;', `float rrGrade = step( 5., toneMappingExposure );\n\tcolor *= ( toneMappingExposure - rrGrade * ${GRADED.toFixed(1)} ) / 0.6;`)
    + `if ( rrGrade > .5 ) { color = saturate( color ); float rrLuma = dot( color, vec3( .25, .63, .12 ) ); color = max( mix( vec3( rrLuma ), color, 1.13 ), 0. ); color *= 1.05 * color / ( color + .0062 ); }\n\t` + src.slice(end);
}
