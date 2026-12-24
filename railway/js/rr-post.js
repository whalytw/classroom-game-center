/* 礦車競速 — 光暈、調色、暗角
   做法：整個畫面照原本的方式畫完（反鋸齒、傳送門都不受影響），再把畫布複製成貼圖，
   挑出很亮的地方縮小、模糊、疊回去（光暈），同時調整對比、彩度、色調並壓暗四角。
   每一格小畫面（大螢幕三格）各有自己的調色：地球依天色、異次元依主題。
   平板跑不動時 rr-scene.js 會自動關掉這一層，其他畫面不變。 */
import * as THREE from 'three';

/* bloom 光暈強度、cut 多亮才發光（0～1）、sat 彩度、con 對比、tint 色調、vig 暗角 */
export const GRADES = {
  day: { bloom: .24, cut: .95, sat: 1.1, con: 1.07, tint: [1.01, 1, .985], vig: .2 },
  dawn: { bloom: .34, cut: .94, sat: 1.08, con: 1.04, tint: [1.03, 1, .96], vig: .22 },
  dusk: { bloom: .45, cut: .94, sat: 1.12, con: 1.08, tint: [1.04, .985, .97], vig: .3 },
  night: { bloom: .85, cut: .8, sat: 1.06, con: 1.06, tint: [.97, 1, 1.06], vig: .38 },
  rain: { bloom: .32, cut: .93, sat: .9, con: 1.05, tint: [.98, 1, 1.02], vig: .32 },
  tunnel: { bloom: .6, cut: .8, sat: 1.05, con: 1.02, tint: [1.02, 1, .97], vig: .3 },
  space: { bloom: .85, cut: .62, sat: 1.1, con: 1.08, tint: [1, .985, 1.05], vig: .34 },
  deepsea: { bloom: .6, cut: .72, sat: 1.1, con: 1.08, tint: [.96, 1.02, 1.03], vig: .36 },
  candy: { bloom: .16, cut: .97, sat: 1.08, con: 1.08, tint: [1.01, 1, 1], vig: .16 },
  dino: { bloom: .36, cut: .9, sat: 1.1, con: 1.08, tint: [1.03, 1, .95], vig: .28 },
  sky: { bloom: .16, cut: .97, sat: 1.12, con: 1.1, tint: [1, 1, 1.01], vig: .18 },
  podium: { bloom: .3, cut: .93, sat: 1.08, con: 1.05, tint: [1, 1, 1], vig: .3 },
  showroom: { bloom: .34, cut: .93, sat: 1.06, con: 1.04, tint: [1, 1, 1], vig: .16 }
};
const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const STEPS = 4;

export class Post {
  constructor(renderer) {
    this.renderer = renderer; this.size = new THREE.Vector2(); this.width = this.height = 0; this.targets = [];
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = this.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.scene.matrixWorldAutoUpdate = false;
    const mat = (uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    /* 挑亮的：只留超過門檻的部分，彩色的光（岩漿、寶石、燈）比白色的雪容易發光 */
    this.bright = mat({ map: { value: null }, texel: { value: new THREE.Vector2() }, area: { value: new THREE.Vector4() }, cut: { value: .8 } }, `
      varying vec2 vUv; uniform sampler2D map; uniform vec2 texel; uniform vec4 area; uniform float cut;
      vec3 keep(vec2 o) { vec3 c = texture2D(map, clamp(area.xy + vUv * area.zw + o * texel, area.xy + texel, area.xy + area.zw - texel)).rgb; float m = max(c.r, max(c.g, c.b)), n = min(c.r, min(c.g, c.b)); return c * smoothstep(cut, 1., m + (m - n) * .12); }
      void main() { gl_FragColor = vec4((keep(vec2(-1., -1.)) + keep(vec2(1., -1.)) + keep(vec2(-1., 1.)) + keep(vec2(1., 1.))) * .25, 1.); }`);
    this.down = mat({ map: { value: null }, texel: { value: new THREE.Vector2() } }, `
      varying vec2 vUv; uniform sampler2D map; uniform vec2 texel;
      void main() { gl_FragColor = texture2D(map, vUv) * .4 + (texture2D(map, vUv + texel) + texture2D(map, vUv - texel) + texture2D(map, vUv + vec2(texel.x, -texel.y)) + texture2D(map, vUv + vec2(-texel.x, texel.y))) * .15; }`);
    this.up = mat({ map: { value: null }, texel: { value: new THREE.Vector2() }, gain: { value: 1 } }, `
      varying vec2 vUv; uniform sampler2D map; uniform vec2 texel; uniform float gain;
      void main() { gl_FragColor = vec4((texture2D(map, vUv + texel * vec2(1., 1.)).rgb + texture2D(map, vUv + texel * vec2(-1., 1.)).rgb + texture2D(map, vUv + texel * vec2(1., -1.)).rgb + texture2D(map, vUv + texel * vec2(-1., -1.)).rgb) * .25 * gain, 1.); }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.final = mat({ map: { value: null }, glow: { value: null }, area: { value: new THREE.Vector4() }, bloom: { value: .5 }, sat: { value: 1 }, con: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) }, vig: { value: .2 }, rush: { value: 0 }, flash: { value: 0 } }, `
      varying vec2 vUv; uniform sampler2D map, glow; uniform vec4 area; uniform float bloom, sat, con, vig, rush, flash; uniform vec3 tint;
      void main() {
        vec2 p = area.xy + vUv * area.zw, q = vUv - .5; vec3 c = texture2D(map, p).rgb; float r = dot(q, q) * 2.;
        if (rush > .01) {   // 噴射加速：四周往外拉出殘影，中間保持清楚
          float k = rush * smoothstep(.12, .75, r) * .07; vec2 s = q * area.zw * k; vec3 b = c;
          b += texture2D(map, p - s * .5).rgb + texture2D(map, p - s).rgb + texture2D(map, p - s * 1.5).rgb + texture2D(map, p - s * 2.).rgb; c = b * .2;
        }
        vec3 g = texture2D(glow, p).rgb * bloom; float wide = max(g.r, max(g.g, g.b)); g *= 1. / (1. + .9 * wide * wide); c = c + g * (1. - c * .8);
        float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, sat); c = (c - .46) * con + .46; c *= tint;
        c *= 1. - vig * smoothstep(.16, 1.02, r); gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
      }`);
  }
  resize() {
    this.renderer.getDrawingBufferSize(this.size); const w = this.size.x, h = this.size.y;
    if (w === this.width && h === this.height) return;
    this.release(); this.width = w; this.height = h;
    this.full = new THREE.FramebufferTexture(w, h); this.full.minFilter = this.full.magFilter = THREE.LinearFilter; this.full.generateMipmaps = false;
    for (let i = 0, a = 4; i < STEPS; i++, a *= 2) this.targets.push(new THREE.WebGLRenderTarget(Math.max(2, Math.ceil(w / a)), Math.max(2, Math.ceil(h / a)), { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }));
  }
  draw(material) { this.quad.material = material; this.renderer.render(this.scene, this.camera); }
  /* views：[{ viewport: {x, y, width, height}（CSS 像素）, grade, rush }]；沒給 viewport 就是整個畫面 */
  render(views) {
    const r = this.renderer, clear = r.autoClear, info = r.info.autoReset, ratio = r.getPixelRatio(), scissor = r.getScissorTest(); this.resize();
    const W = this.width, H = this.height, shadows = r.shadowMap.enabled; r.autoClear = false; r.info.autoReset = false; r.shadowMap.enabled = false;
    try {
      r.copyFramebufferToTexture(this.full);
      const areas = views.map(v => v.viewport ? [v.viewport.x * ratio / W, v.viewport.y * ratio / H, v.viewport.width * ratio / W, v.viewport.height * ratio / H] : [0, 0, 1, 1]), B = this.bright.uniforms, T = this.targets;
      /* 每格各用自己的門檻挑亮的 */
      r.setRenderTarget(T[0]); B.map.value = this.full; B.texel.value.set(1 / W, 1 / H);
      views.forEach((v, i) => {
        const [x, y, w, h] = areas[i]; B.area.value.set(x, y, w, h); B.cut.value = v.grade.cut;
        T[0].viewport.set(Math.round(x * T[0].width), Math.round(y * T[0].height), Math.round(w * T[0].width), Math.round(h * T[0].height)); r.setRenderTarget(T[0]); this.draw(this.bright);
      });
      T[0].viewport.set(0, 0, T[0].width, T[0].height);
      for (let i = 1; i < STEPS; i++) { this.down.uniforms.map.value = T[i - 1].texture; this.down.uniforms.texel.value.set(1 / T[i - 1].width, 1 / T[i - 1].height); r.setRenderTarget(T[i]); this.draw(this.down); }
      for (let i = STEPS - 1; i > 0; i--) { this.up.uniforms.map.value = T[i].texture; this.up.uniforms.texel.value.set(1 / T[i].width, 1 / T[i].height); this.up.uniforms.gain.value = .85; r.setRenderTarget(T[i - 1]); this.draw(this.up); }
      r.setRenderTarget(null); const F = this.final.uniforms; F.map.value = this.full; F.glow.value = T[0].texture;
      if (views.length > 1) r.setScissorTest(true);
      views.forEach((v, i) => {
        const g = v.grade, p = v.viewport; if (p) { r.setViewport(p.x, p.y, p.width, p.height); if (views.length > 1) r.setScissor(p.x, p.y, p.width, p.height); }
        F.area.value.set(...areas[i]); F.bloom.value = g.bloom * 1.5; F.sat.value = g.sat; F.con.value = g.con; F.tint.value.set(...g.tint); F.vig.value = g.vig; F.rush.value = v.rush || 0; this.draw(this.final);
      });
    } finally { r.setRenderTarget(null); r.setScissorTest(scissor); r.autoClear = clear; r.info.autoReset = info; r.shadowMap.enabled = shadows; }
  }
  release() { this.full?.dispose(); this.full = null; for (const t of this.targets) t.dispose(); this.targets.length = 0; this.width = this.height = 0; }
  dispose() { this.release(); this.geometry.dispose(); for (const m of [this.bright, this.down, this.up, this.final]) m.dispose(); }
}
