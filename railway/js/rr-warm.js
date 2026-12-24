/* 礦車競速 — 預先準備著色程式、貼圖、模型
   顯示卡第一次畫某種東西時，要先編譯它的著色程式、上傳貼圖和模型。原本是「第一次看到才做」，
   而且異次元的四種畫法會在比賽剛開始時一口氣編完，平板會整個停住好幾秒。
   這裡改成拆成很多小份：鋪賽道時趁載入畫面先做地球的份；異次元的份在比賽中每一格只做一點點，跑到傳送門之前就備好了。 */
import * as THREE from 'three';

const SLOTS = ['color', 'tangent', 'uv1', 'uv2', 'uv3'], NONE = [];
const later = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 140); });
const listOf = m => Array.isArray(m) ? m : [m];

/* 會影響著色程式的特徵都一樣，就不必再編一次 */
const kindOf = (o, m) => {
  const g = o.geometry, a = g?.attributes || {};
  return m.uuid + (o.isInstancedMesh ? o.instanceColor ? 'c' : 'i' : '') + (o.isSkinnedMesh ? 's' : '') + (o.morphTexture ? 't' : '') + (o.receiveShadow ? 'r' : '')
    + SLOTS.map(k => a[k] ? k + a[k].itemSize : '').join('') + Object.keys(g?.morphAttributes || {}).join('') + (g?.morphAttributes?.position?.length || 0);
};
const texturesOf = (m, out) => {
  for (const v of Object.values(m)) if (v?.isTexture) out.add(v);
  if (m.uniforms) for (const u of Object.values(m.uniforms)) for (const v of listOf(u?.value)) if (v?.isTexture) out.add(v);
};

export class Warmer {
  constructor(renderer) {
    this.renderer = renderer; this.busy = Promise.resolve(); this.log = [];
    this.target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
    this.planes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6)];
    this.camera = new THREE.PerspectiveCamera(60, 1, .1, 1000); this.camera.layers.enableAll();
    this.stage = new THREE.Scene(); this.stage.matrixWorldAutoUpdate = false;
  }
  /* 換到要準備的那一種畫法做一小步，做完馬上還原，不影響正在跑的畫面。portal：畫進傳送門預覽（有裁切面、沒有色調映射）；否則是直接畫到畫布 */
  as(portal, work) {
    const r = this.renderer, target = r.getRenderTarget(), planes = r.clippingPlanes, clear = r.autoClear, shadows = r.shadowMap.enabled, info = r.info.autoReset, scissor = r.getScissorTest();
    try {
      r.info.autoReset = false; r.autoClear = false; if (portal) { r.shadowMap.enabled = false; r.setScissorTest(false); }
      r.setRenderTarget(portal ? this.target : null); r.clippingPlanes = portal ? this.planes : NONE;
      const kids = this.stage.children; this.stage.children = NONE; r.render(this.stage, this.camera); this.stage.children = kids;   // 空的一格：讓引擎記住現在有沒有裁切面
      return work();
    } finally { r.setRenderTarget(target); r.clippingPlanes = planes; r.autoClear = clear; r.shadowMap.enabled = shadows; r.info.autoReset = info; r.setScissorTest(scissor); }
  }
  /* scene：燈光、霧、環境光都照它的；extra：另外會出現在這個場景的東西（礦車）；ms：每一格最多花多少時間；alive：還要不要繼續；upload：模型也先上傳 */
  run(scene, { extra = [], canvas = true, portal = true, ms = 4, alive = () => true, upload = true, onProgress = null } = {}) {
    return this.busy = this.busy.catch(() => {}).then(() => this.work(scene, extra, canvas, portal, ms, alive, upload, onProgress));
  }
  async work(scene, extra, canvas, portal, ms, alive, upload, onProgress) {
    if (!alive()) return;
    const r = this.renderer, t0 = performance.now(), lights = [], things = [], textures = new Set(), kinds = new Map();
    scene.traverseVisible(o => { if (o.isLight) lights.push(o); });
    const add = o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material) { things.push(o); for (const m of listOf(o.material)) { const k = kindOf(o, m); if (!kinds.has(k)) kinds.set(k, o); texturesOf(m, textures); } } };
    scene.traverse(add); for (const e of extra) if (e) e.traverse(add);
    if (scene.environment) textures.add(scene.environment);
    const stage = this.stage, prepare = list => { stage.environment = scene.environment; stage.environmentIntensity = scene.environmentIntensity; stage.environmentRotation = scene.environmentRotation; stage.fog = scene.fog; stage.children = [...lights, ...list]; };
    let slice = performance.now(), worst = 0, steps = 0; const total = (canvas ? 1 : 0) + (portal ? 1 : 0) + (upload ? 2 : 0); let part = 0;
    const rest = async () => { const used = performance.now() - slice; if (used < ms) return true; worst = Math.max(worst, used); steps++; await later(); slice = performance.now(); return alive(); };
    const tell = f => onProgress?.(Math.min(1, (part + f) / total));
    /* 1. 貼圖一張一張上傳 */
    if (upload) {
      let i = 0;
      for (const t of textures) { i++; if (t.isRenderTargetTexture || !t.image || t.version < 1) continue; try { r.initTexture(t); } catch { } tell(i / textures.size); if (!await rest()) return; }
      part++;
    }
    /* 2. 著色程式：一次送一、兩個去編，顯示卡在背景編好再收 */
    const waiting = [];
    for (const p of [canvas && 'canvas', portal && 'portal']) {
      if (!p) continue;
      const list = [...new Set(kinds.values())]; let i = 0;
      while (i < list.length) {
        const known = r.info.programs.length;
        this.as(p === 'portal', () => {
          prepare(NONE); const from = performance.now();
          while (i < list.length && performance.now() - from < ms && r.info.programs.length - known < 2) { const o = list[i++]; r.compile({ traverse: f => f(o), traverseVisible() {} }, this.camera, stage); }
        });
        waiting.push(...r.info.programs.slice(known)); tell(i / list.length * .6);
        if (!await rest()) return;
      }
      const until = performance.now() + 20000;
      while (waiting.length) {
        const at = waiting.findIndex(q => !r.info.programs.includes(q) || q.isReady());
        if (at < 0 && performance.now() < until) { await new Promise(f => setTimeout(f, 20)); slice = performance.now(); if (!alive()) return; continue; }
        const [q] = waiting.splice(Math.max(0, at), 1); if (r.info.programs.includes(q)) { q.getUniforms(); q.getAttributes(); }
        if (!await rest()) return;
      }
      part++;
    }
    /* 3. 模型：一次畫幾件到看不見的小畫布，頂點資料就先送進顯示卡 */
    if (upload) {
      const seen = new Set(), list = things.filter(o => o.geometry && !seen.has(o.geometry.uuid + (o.isInstancedMesh ? o.uuid : '')) && seen.add(o.geometry.uuid + (o.isInstancedMesh ? o.uuid : '')));
      let i = 0;
      while (i < list.length) {
        const some = []; let load = 0;
        while (i < list.length && some.length < 10 && load < 30000) { const o = list[i++]; if (o.parent || extra.includes(o)) { some.push(o); load += (o.geometry.attributes.position?.count || 0); } }
        this.as(portal, () => {
          const keep = some.map(o => [o, o.visible, o.frustumCulled, o.children]);
          try { for (const o of some) { o.visible = true; o.frustumCulled = false; o.children = NONE; } prepare(some); r.render(stage, this.camera); }
          finally { for (const [o, v, f, c] of keep) { o.visible = v; o.frustumCulled = f; o.children = c; } prepare(NONE); }
        });
        tell(i / list.length); if (!await rest()) return;
      }
    }
    stage.children = []; stage.environment = stage.fog = null;
    this.log.push({ 場景: scene.name || '地球', 秒: +((performance.now() - t0) / 1000).toFixed(1), 分成幾格: steps, 最久一格: Math.round(worst), 種類: kinds.size, 貼圖: textures.size, 程式: r.info.programs.length });
    onProgress?.(1);
  }
  dispose() { this.target.dispose(); }
}
