/* 賓果連線 — 3D 開獎動畫播放器（DrawShow 第一次需要時才動態載入這支，連帶載入 three.js）
   每支場景：build(X) → { scene, camera, update(t, H) → 後製參數, hud? }；X = { nums, max, seed, times, dur, k, env }。
   這裡負責：建立場景、HUD 號碼托盤、開獎瞬間的白閃/色差/輝光脈衝、開場淡入與電影黑邊、播完釋放記憶體。 */
import { Engine, disposeScene, THREE } from './bg-3d.js?v=bg31';
import { Hud, PX, hitFx, seg, CAM } from './bg-3d-kit.js?v=bg31';
import { META } from './bg-anim-meta.js?v=bg31';
import { stopsOf, warp, kick, Steps, groundOf } from './bg-impact.js?v=bg31';
import { preloadModels, loadFor } from './bg-3d-models.js?v=bg31';
import { SCENES as A1 } from './bg-3d-a1.js?v=bg31';
import { SCENES as A2 } from './bg-3d-a2.js?v=bg31';
import { SCENES as A3 } from './bg-3d-a3.js?v=bg31';
import { SCENES as A4 } from './bg-3d-a4.js?v=bg31';
import { SCENES as A5 } from './bg-3d-a5.js?v=bg31';
import { SCENES as A6 } from './bg-3d-a6.js?v=bg31';
import { SCENES as A7 } from './bg-3d-a7.js?v=bg31';
import { SCENES as A8 } from './bg-3d-a8.js?v=bg31';
import { SCENES as B1 } from './bg-3d-b1.js?v=bg31';   // 三種演出各自獨立編排的新版（放在後面，蓋過同名的舊版；舊版留著當模型沒載到時的備援）
import { SCENES as B2 } from './bg-3d-b2.js?v=bg31';
import { SCENES as B3 } from './bg-3d-b3.js?v=bg31';
import { SCENES as B4 } from './bg-3d-b4.js?v=bg31';
import { SCENES as B5 } from './bg-3d-b5.js?v=bg31';
import { SCENES as B6 } from './bg-3d-b6.js?v=bg31';
import { SCENES as B7 } from './bg-3d-b7.js?v=bg31';
import { SCENES as B8 } from './bg-3d-b8.js?v=bg31';
import { SCENES as B9 } from './bg-3d-b9.js?v=bg31';
import { SCENES as B10 } from './bg-3d-b10.js?v=bg31';
import { SCENES as B11 } from './bg-3d-b11.js?v=bg31';
import { SCENES as B12 } from './bg-3d-b12.js?v=bg31';
import { SCENES as B13 } from './bg-3d-b13.js?v=bg31';
import { SCENES as B14 } from './bg-3d-b14.js?v=bg31';
import { SCENES as B15 } from './bg-3d-b15.js?v=bg31';
import { SCENES as B16 } from './bg-3d-b16.js?v=bg31';
import { SCENES as B17 } from './bg-3d-b17.js?v=bg31';
import { SCENES as B18 } from './bg-3d-b18.js?v=bg31';
import { SCENES as B19 } from './bg-3d-b19.js?v=bg31';
import { SCENES as B20 } from './bg-3d-b20.js?v=bg31';

export const SCENES = Object.assign({}, A1, A2, A3, A4, A5, A6, A7, A8, B1, B2, B3, B4, B5, B6, B7, B8, B9, B10, B11, B12, B13, B14, B15, B16, B17, B18, B19, B20);

export class Player3D {
  constructor(canvas) {
    this.engine = new Engine(canvas);
    this.inst = null; this.hud = null;
    this.models = preloadModels();   // 動物模型在背景載入；還沒好時場景自動改用程式產生的動物
  }
  has(id) { return !!SCENES[id]; }
  /* 先載好某支動畫要用的人物（播到才載入） */
  prepare(id, v) { return loadFor(id, v | 0); }
  /* o：{ v 演出變化 0～2, c 運鏡 0～2, hf 前景號碼球特效 0～9 } */
  start(id, nums, max, seed, o = {}) {
    this.end();
    const M = META[id], k = nums.length, v = Math.min(2, Math.max(0, o.v | 0)), times = M.times(k, v), dur = M.dur(k, v);
    const build = SCENES[id] || SCENES.slot;
    const cs = Math.min(2, Math.max(0, o.c | 0));
    const X = { nums, max, seed: String(seed), times, dur, k, v, c: cs, env: this.engine.env, mobile: this.engine.mobile };
    CAM.style = cs;   // 場景裡的 track() 建立時讀取：同一份鏡頭表套上不同運鏡風格
    let inst;
    try { inst = build(X); } finally { CAM.style = 0; }
    this.skyRt = inst.scene.userData.daySky && !inst.scene.environment ? this.engine.skyEnv(inst.scene.userData.daySky) : null;
    if (!inst.scene.environment) inst.scene.environment = this.skyRt ? this.skyRt.texture : this.engine.env;
    if (inst.scene.userData.envI === undefined) inst.scene.environmentIntensity = 0.6; else inst.scene.environmentIntensity = inst.scene.userData.envI;
    // 材質自己指定較弱的反光（mat 的 env < 1）：three.js 對 scene.environment 不看 envMapIntensity，要直接掛上環境貼圖才有效
    const eI = inst.scene.environmentIntensity, eM = inst.scene.environment;
    inst.scene.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) if (m.isMeshStandardMaterial && !m.envMap && m.envMapIntensity < 1) { m.envMap = eM; m.envMapIntensity *= eI; } });
    this.hud = new Hud(nums, times, this.engine.env, Object.assign({ fx: o.hf | 0 }, inst.hud || {}));
    inst.camera.userData.lift ??= 0.1;
    this.inst = inst; this.times = times; this.dur = dur;
    this.sways = []; this.swayT = NaN; inst.scene.traverse(o => { if (o.userData.sway?.step) this.sways.push(o.userData.sway); });   // 頭髮、衣襬會擺的角色
    this.stops = stopsOf(id, v, times); this.steps = new Steps(inst.scene, inst.camera, groundOf(id, v)); this.landed = [];
    // 預熱：開獎前有幾秒空檔（DRAW_LEAD，畫面變暗、顯示過場俏皮話），趁這時把所有物件（含之後才出現的）的著色器編好、貼圖先上傳，
    // 避免動畫進行到一半第一次出現某物件時卡頓
    this.prewarm(inst.scene, inst.camera); this.prewarm(this.hud.scene, this.hud.camera);
    // 實際渲染幾個關鍵時刻（每個開獎瞬間、結尾），讓真正用到的著色器變體都先編好
    const c = this.engine.canvas, w = c.clientWidth || 640, h = c.clientHeight || 360;
    // 預熱的畫面（含已露出號碼的結尾）只畫到離屏的小畫布，不能畫到正式畫布，否則開場會閃過本輪號碼
    this.engine.out = this.engine.warmRt || (this.engine.warmRt = new THREE.WebGLRenderTarget(16, 16, { depthBuffer: false }));
    this.warming = true;
    this.showAll = true; try { this.frame(times[0] + 0.75, w, h); } catch { /* 略過 */ } this.showAll = false;
    [0.8, times[0] + 0.3, ...times.map(x => x + 0.75), times[k - 1] + 1.3, dur - 0.4].forEach(t => { try { this.frame(t, w, h); } catch { /* 略過 */ } });
    this.engine.out = null;
    try { this.frame(0, w, h); } catch { /* 略過 */ }   // 正式畫布先蓋上第 0 秒的全黑畫面
    this.warming = false; this.engine.lastT = 0;
  }
  prewarm(scene, camera) {
    const R = this.engine.renderer, hidden = [], texs = new Set();
    scene.traverse(o => {
      if (!o.visible) { hidden.push(o); o.visible = true; }
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      ms.forEach(m => {
        for (const key in m) { const v = m[key]; if (v && v.isTexture) texs.add(v); }
        if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture) texs.add(u.value);
      });
    });
    (scene.userData.tex || []).forEach(t => texs.add(t));   // 之後才換上的貼圖
    try { R.compile(scene, camera); } catch { /* 略過 */ }
    texs.forEach(t => { try { R.initTexture(t); } catch { /* 略過 */ } });
    hidden.forEach(o => { o.visible = false; });
  }
  frame(t, cssW, cssH) {
    const E = this.engine, I = this.inst;
    if (!I) return;
    if (!this.warming) E.adapt(performance.now());
    E.resize(cssW, cssH);
    const H = hitFx(t, this.times, I.hitOpts || {});
    const ts = warp(t, this.stops), fx = I.update(ts, H) || {};   // 命中瞬間停格：畫面用 ts，其他照真實時間 t
    kick(I.camera, t, this.stops);
    if (this.sways.length) { const dt = ts - this.swayT; this.swayT = ts; for (const s of this.sways) { let q = s.root, on = true; while (q) { if (!q.visible) { on = false; break; } q = q.parent; } if (on) s.step(dt); else s.reset(); } }
    E.fitCamera(I.camera);
    PX.value = E.h / (2 * Math.tan(THREE.MathUtils.degToRad(I.camera.fov) / 2));
    E.fitCamera(this.hud.camera);
    this.hud.px.value = E.h / (2 * Math.tan(THREE.MathUtils.degToRad(this.hud.camera.fov) / 2));
    this.hud.update(t);
    const f = Object.assign({}, fx);
    f.flash = Math.max(fx.flash || 0, H.flash);
    f.ca = (fx.ca ?? 0.0025) + H.ca;
    f.bloom = (fx.bloom ?? 0.9) + H.bloomAdd * 0.35;
    f.streak = (fx.streak ?? 0.1) + H.bloomAdd * 0.55;   // 開獎瞬間拉出電影感的光條
    f.zoom = Math.min(0.055, (fx.zoom || 0) * 0.7);
    f.fade = Math.max(fx.fade || 0, 1 - seg(t, 0, 0.5));
    f.bars = Math.max(fx.bars || 0, 0.11 * (1 - seg(t, 1.4, 2.4)));
    if (this.showAll) {
      // 預熱用：全部物件都顯示、不做視錐剔除，畫一次就把所有實際用到的著色器編好
      const back = [];
      for (const sc of [I.scene, this.hud.scene]) sc.traverse(o => { back.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
      E.render(I.scene, I.camera, f, this.hud, t);
      back.forEach(([o, v, c]) => { o.visible = v; o.frustumCulled = c; });
      return;
    }
    E.render(I.scene, I.camera, f, this.hud, t);
    this.landed = this.warming ? [] : this.steps.tick(t);   // 這一格有哪些腳著地（DrawShow 拿去播腳步聲）
  }
  end() {
    if (this.inst) { try { (this.inst.scene.userData.tex || []).forEach(t => t.dispose()); disposeScene(this.inst.scene); this.inst.dispose?.(); } catch { /* 略過 */ } }
    if (this.hud) { try { disposeScene(this.hud.scene); } catch { /* 略過 */ } }
    this.inst = null; this.hud = null; this.skyRt?.dispose(); this.skyRt = null;
  }
}
