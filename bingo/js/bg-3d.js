/* 賓果連線 — 3D 開獎動畫的算圖引擎
   three.js（沿用礦車競速 railway/vendor 的 r180）＋自製後製：HDR 場景 → 輝光（多層降採樣/升採樣）→
   合成（曝光、ACES 色調映射、色差、徑向動態模糊、暗角、顆粒、閃白/淡黑、電影黑邊）。
   畫面以 16:9 為安全框：螢幕比較窄時自動放大垂直視角，左右不會被切掉。
   畫質自動調整：連續掉幀就降低解析度（畫面只由時間 t 決定，降解析度不影響同步）。 */
import * as THREE from 'three';
export { THREE };

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const DOWN = `uniform sampler2D tSrc; uniform vec2 texel; uniform float thr, knee, pre; varying vec2 vUv;
vec3 s(vec2 o){ return texture2D(tSrc, vUv + o * texel).rgb; }
void main(){
  vec3 a=s(vec2(-2.,2.)),b=s(vec2(0.,2.)),c=s(vec2(2.,2.)),d=s(vec2(-2.,0.)),e=s(vec2(0.)),f=s(vec2(2.,0.)),g=s(vec2(-2.,-2.)),h=s(vec2(0.,-2.)),i=s(vec2(2.,-2.));
  vec3 j=s(vec2(-1.,1.)),k=s(vec2(1.,1.)),l=s(vec2(-1.,-1.)),m=s(vec2(1.,-1.));
  vec3 col = e*.125 + (a+c+g+i)*.03125 + (b+d+f+h)*.0625 + (j+k+l+m)*.125;
  if (pre > .5) {
    col = min(col, vec3(40.));
    float br = max(col.r, max(col.g, col.b));
    float sf = clamp(br - thr + knee, 0., 2. * knee); sf = sf * sf / (4. * knee + 1e-4);
    col *= max(sf, br - thr) / max(br, 1e-4);
  }
  gl_FragColor = vec4(col, 1.);
}`;
const UP = `uniform sampler2D tSrc; uniform vec2 texel; uniform float amt; varying vec2 vUv;
vec3 s(vec2 o){ return texture2D(tSrc, vUv + o * texel).rgb; }
void main(){
  vec3 col = s(vec2(0.))*4. + (s(vec2(-1.,0.))+s(vec2(1.,0.))+s(vec2(0.,1.))+s(vec2(0.,-1.)))*2. + s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.));
  gl_FragColor = vec4(col / 16. * amt, 1.);
}`;
const COMP = `uniform sampler2D tScene, tBloom; uniform vec2 uRes, uZoomC; uniform vec3 uFlashCol, uTint;
uniform float uBloom, uExp, uVig, uFlash, uFade, uCA, uGrain, uTime, uBars, uZoom, uSat, uCon;
varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
vec3 smp(vec2 uv){
  vec3 c;
  if (uCA > 0.) { vec2 d = (uv - .5) * uCA; c = vec3(texture2D(tScene, uv - d).r, texture2D(tScene, uv).g, texture2D(tScene, uv + d).b); }
  else c = texture2D(tScene, uv).rgb;
  return c + texture2D(tBloom, uv).rgb * uBloom;
}
void main(){
  vec2 uv = vUv; vec3 col;
  if (uZoom > .001) { vec2 dir = uv - uZoomC; col = vec3(0.); for (int i = 0; i < 12; i++) col += smp(uv - dir * uZoom * float(i) / 11.); col /= 12.; }
  else col = smp(uv);
  col *= uExp * uTint;
  col = aces(col);
  float l = dot(col, vec3(.2126, .7152, .0722));
  col = mix(vec3(l), col, uSat);
  col = srgb(col);
  col = clamp((col - .5) * uCon + .5, 0., 1.);
  vec2 q = uv - .5; q.x *= uRes.x / uRes.y;
  col *= 1. - uVig * smoothstep(.35, 1.15, length(q));
  float n = fract(sin(dot(floor(uv * uRes) + fract(uTime * 7.31) * 113., vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - .5) * uGrain;
  col = mix(col, uFlashCol, clamp(uFlash, 0., 1.));
  col *= 1. - clamp(uFade, 0., 1.);
  float bar = uBars * .5;
  if (uv.y < bar || uv.y > 1. - bar) col = vec3(0.);
  gl_FragColor = vec4(col, 1.);
}`;

/* 後製的預設值；每支動畫每格回傳想改的欄位 */
export const FX_DEFAULT = { bloom: 0.9, thr: 1.35, knee: 0.5, exposure: 0.95, vignette: 0.55, flash: 0, flashColor: [1, 1, 1], fade: 0, ca: 0.0025, grain: 0.035, bars: 0, zoom: 0, zoomC: [0.5, 0.5], sat: 1.08, contrast: 1.04, tint: [1, 1, 1] };

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    r.setPixelRatio(1);
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    const ext = r.extensions;
    this.hdrType = (ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float')) ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900);
    this.samples = this.mobile ? 2 : 4;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: this.hdrType, samples: this.samples });
    this.mips = [];
    for (let i = 0; i < 6; i++) this.mips.push(new THREE.WebGLRenderTarget(4, 4, { type: this.hdrType, depthBuffer: false }));
    const mk = (fs, u, add) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NoBlending, transparent: !!add });
    this.mDown = mk(DOWN, { tSrc: { value: null }, texel: { value: new THREE.Vector2() }, thr: { value: 1 }, knee: { value: 0.5 }, pre: { value: 0 } });
    this.mUp = mk(UP, { tSrc: { value: null }, texel: { value: new THREE.Vector2() }, amt: { value: 1 } }, true);
    this.mComp = mk(COMP, {
      tScene: { value: null }, tBloom: { value: null }, uRes: { value: new THREE.Vector2() }, uZoomC: { value: new THREE.Vector2(0.5, 0.5) },
      uFlashCol: { value: new THREE.Color(1, 1, 1) }, uTint: { value: new THREE.Vector3(1, 1, 1) },
      uBloom: { value: 1 }, uExp: { value: 1 }, uVig: { value: 0.5 }, uFlash: { value: 0 }, uFade: { value: 0 }, uCA: { value: 0 }, uGrain: { value: 0 },
      uTime: { value: 0 }, uBars: { value: 0 }, uZoom: { value: 0 }, uSat: { value: 1 }, uCon: { value: 1 }
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mComp);
    this.quad.frustumCulled = false;
    this.qScene = new THREE.Scene(); this.qScene.add(this.quad);
    this.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scale = this.mobile ? 0.8 : 1;      // 自動畫質
    this.slow = 0; this.fast = 0; this.lastT = 0;
    this.w = 0; this.h = 0;
    this.env = this.makeEnv();
  }
  /* 攝影棚環境光（反射用）：暖色主燈、冷色補光、頂光、地面反光 */
  makeEnv() {
    const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1);
    const room = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0x2a2f3a, side: THREE.BackSide }));
    room.scale.set(30, 16, 30); s.add(room);
    const panel = (c, i, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); s.add(m); };
    panel(0xfff1dc, 4.5, -9, 5, 6, 0.2, 6, 8);
    panel(0xcfe2ff, 2.6, 10, 3, -4, 0.2, 5, 10);
    panel(0xffffff, 3.2, 0, 7.9, 0, 10, 0.2, 10);
    panel(0xffd9a8, 0.9, 0, -7.9, 0, 30, 0.2, 30);
    panel(0xff9ad0, 1.6, 0, 3, -14.8, 6, 3, 0.2);
    const pm = new THREE.PMREMGenerator(this.renderer);
    const tex = pm.fromScene(s, 0.035).texture;
    pm.dispose(); box.dispose();
    return tex;
  }
  resize(cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // 像素上限：約 1920×1080 的 1.15 倍，大螢幕 4K 也不會拖垮
    let w = cssW * dpr * this.scale, h = cssH * dpr * this.scale;
    const cap = 2.4e6 * (this.mobile ? 0.6 : 1), px = w * h;
    if (px > cap) { const k = Math.sqrt(cap / px); w *= k; h *= k; }
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.rt.setSize(w, h);
    let mw = Math.max(1, w >> 1), mh = Math.max(1, h >> 1);
    for (const m of this.mips) { m.setSize(mw, mh); mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1); }
    this.mComp.uniforms.uRes.value.set(w, h);
  }
  /* 依實際畫面比例調整視角：fov 是以 16:9 為準的垂直視角 */
  fitCamera(cam) {
    const a = this.w / this.h, base = cam.userData.fov ?? cam.fov;
    cam.userData.fov = base;
    const safe = 16 / 9;
    cam.fov = a >= safe ? base : THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(base) / 2) * safe / a));
    cam.aspect = a;
    cam.updateProjectionMatrix();
  }
  /* 量測每格時間，太慢就降解析度、很順就慢慢升回來 */
  adapt(now) {
    if (this.lastT) {
      const dt = now - this.lastT;
      if (dt > 40 && dt < 400) { this.slow++; this.fast = 0; } else if (dt < 22) { this.fast++; this.slow = Math.max(0, this.slow - 1); }
      if (this.slow > 12 && this.scale > 0.45) { this.scale = Math.max(0.45, this.scale * 0.82); this.slow = 0; this.w = 0; }
      if (this.fast > 240 && this.scale < (this.mobile ? 0.85 : 1)) { this.scale = Math.min(1, this.scale * 1.1); this.fast = 0; this.w = 0; }
    }
    this.lastT = now;
  }
  pass(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.qScene, this.qCam); }
  /* scene/camera：主畫面；hud：{ scene, camera } 疊在上面（不吃主場景燈光、不被後製模糊）；fx：後製參數 */
  render(scene, camera, fx = {}, hud = null, time = 0) {
    const r = this.renderer, F = Object.assign({}, FX_DEFAULT, fx);
    this.fitCamera(camera);
    r.setRenderTarget(this.rt);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, false);
    r.render(scene, camera);
    if (hud) { this.fitCamera(hud.camera); r.autoClear = false; r.clearDepth(); r.render(hud.scene, hud.camera); r.autoClear = true; }
    // 輝光：先取亮部降到 1/2，再一路降到 1/64，最後一路疊回來
    const D = this.mDown.uniforms, U = this.mUp.uniforms;
    D.thr.value = F.thr; D.knee.value = F.knee;
    let src = this.rt.texture, sw = this.w, sh = this.h;
    for (let i = 0; i < this.mips.length; i++) {
      D.tSrc.value = src; D.texel.value.set(1 / sw, 1 / sh); D.pre.value = i === 0 ? 1 : 0;
      this.pass(this.mDown, this.mips[i]);
      src = this.mips[i].texture; sw = this.mips[i].width; sh = this.mips[i].height;
    }
    for (let i = this.mips.length - 1; i > 0; i--) {
      U.tSrc.value = this.mips[i].texture; U.texel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); U.amt.value = 1;
      r.autoClear = false; this.pass(this.mUp, this.mips[i - 1]); r.autoClear = true;
    }
    const C = this.mComp.uniforms;
    C.tScene.value = this.rt.texture; C.tBloom.value = this.mips[0].texture;
    C.uBloom.value = F.bloom * 0.35; C.uExp.value = F.exposure; C.uVig.value = F.vignette; C.uFlash.value = F.flash; C.uFlashCol.value.setRGB(...F.flashColor);
    C.uFade.value = F.fade; C.uCA.value = F.ca; C.uGrain.value = F.grain; C.uTime.value = time; C.uBars.value = F.bars;
    C.uZoom.value = F.zoom; C.uZoomC.value.set(...F.zoomC); C.uSat.value = F.sat; C.uCon.value = F.contrast; C.uTint.value.set(...F.tint);
    this.pass(this.mComp, this.out || null);   // out：預熱時改畫到離屏，正式畫布不會閃過之後的畫面
  }
  dispose() {
    this.rt.dispose(); this.warmRt?.dispose(); this.mips.forEach(m => m.dispose());
    this.mDown.dispose(); this.mUp.dispose(); this.mComp.dispose(); this.quad.geometry.dispose();
    this.env.dispose(); this.renderer.dispose();
  }
}

/* 釋放一個場景用到的幾何、材質、貼圖（每輪開獎播完就丟掉，避免記憶體越吃越多） */
export function disposeScene(root) {
  const seen = new Set();
  root.traverse(o => {
    if (o.userData.keepRes) return;   // 動物模型的幾何與材質是快取共用的，留著下次再用
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) {
      if (seen.has(m)) continue; seen.add(m);
      for (const k in m) { const v = m[k]; if (v && v.isTexture && !v.userData.shared && !seen.has(v)) { seen.add(v); v.dispose(); } }
      if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture && !v.userData.shared && !seen.has(v)) { seen.add(v); v.dispose(); } }
      m.dispose();
    }
  });
}
