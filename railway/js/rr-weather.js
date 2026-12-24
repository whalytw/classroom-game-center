/* 礦車競速 — 天色與天氣（地球路段）
   天色五種：晴天、清晨、黃昏、夜晚、雨天。老師可以指定，也可以「每場隨機」：用地圖代號＋比賽代號抽，
   所以同一場比賽每台平板、大螢幕看到的天色都一樣，不必再傳資料。
   天氣跟著地景走：森林落葉、丘陵與田園飄絨毛、沙漠風沙、雪地下雪、火山落灰和火星；晚上草地有螢火蟲；雨天下雨（雪地照樣下雪）。
   全部是一個粒子模型一次畫完，位置在顯示卡上算；雨和雪會跟著車速拉長，跑得越快越有衝刺感。沒有使用外部素材。 */
import * as THREE from 'three';
import { clamp, lerp, smoothstep, randomGenerator, TAU } from '../engine/core.js?v=13.0.0';

import { SKIES } from './rr-common.js?v=rr41';

const ODDS = [['day', .34], ['dawn', .15], ['dusk', .23], ['night', .14], ['rain', .14]];
/* 這一場的天色：setting = auto 就用地圖＋場次抽 */
export function skyFor(setting, seed, rid) {
  if (Object.hasOwn(SKIES, setting)) return setting;
  let r = randomGenerator(`${seed}:sky:${rid || ''}`)();
  for (const [id, k] of ODDS) if ((r -= k) < 0) return id;
  return 'day';
}

/* el 太陽高度角、az 比平常的方位偏多少；sun 陽光、hemi 天光與地面反光、env 環境反射；haze 遠山、霧、雲的染色 */
const PRESET = {
  day: { top: '#1a6fd8', mid: '#5fb0f0', low: '#cbe6f6', el: 54, az: 0, sun: ['#fff0cf', 1], hemi: ['#e8f0e2', '#6c7652', 1], env: 1, haze: [1, 1, 1], cloud: ['#ffffff', .34], disc: ['#fff6da', 1], fog: 1, lamp: 0, stars: 0 },
  dawn: { top: '#4d86cf', mid: '#f3b8a2', low: '#ffe1b8', el: 21, az: .5, sun: ['#ffcf9a', .95], hemi: ['#f1dcd8', '#7a7360', .86], env: .8, haze: [1.08, .95, .86], cloud: ['#ffd9c4', .62], disc: ['#ffdca4', 1.1], fog: .74, lamp: .35, stars: 0 },
  dusk: { top: '#24388c', mid: '#cf5f7e', low: '#f29a4c', el: 14, az: -.35, sun: ['#ff9448', 1.18], hemi: ['#d6a9cf', '#7a5648', .74], env: .62, haze: [1.12, .72, .6], cloud: ['#ff9f86', .8], disc: ['#ff9d46', 1.35], fog: .92, lamp: .8, stars: .15 },
  night: { top: '#050a24', mid: '#12265a', low: '#2f4f8e', el: 47, az: .25, sun: ['#9dbcff', .34], hemi: ['#8aa6ee', '#2b3654', .5], env: .3, haze: [.19, .27, .46], cloud: ['#41568f', .5], disc: ['#eaf2ff', .7], fog: .95, lamp: 1, stars: 1 },
  rain: { top: '#5b6e80', mid: '#8294a1', low: '#b3bfc4', el: 58, az: 0, sun: ['#dfe9f0', .42], hemi: ['#dbe6ee', '#66705c', .92], env: .7, haze: [.72, .78, .83], cloud: ['#59656f', .95], disc: ['#ffffff', 0], fog: .7, lamp: .55, stars: 0 }
};
/* 各地景的空氣：霧與天邊往哪個顏色靠、多少；sun 陽光打幾折 */
const AIR = {
  Forest: ['#b2cfb4', .3, 1], Hills: ['#cbd9b6', .2, 1], Pastoral: ['#dfe0b2', .28, 1.03], Desert: ['#efcf98', .62, 1.06],
  Rural: ['#d9d3b4', .22, 1], Lakeside: ['#b9dde8', .42, 1], Snow: ['#dbe9f5', .6, .97], Volcano: ['#6f5a58', .82, .74]
};
/* 粒子種類：0 雪 1 落葉 2 風沙 3 火山灰 4 火星 5 絨毛 6 雨 7 螢火蟲。各地景晴天時的份量 */
const FALL = { Forest: { 1: .3 }, Hills: { 5: .22 }, Pastoral: { 5: .3 }, Desert: { 2: .62 }, Rural: { 1: .14, 5: .1 }, Lakeside: { 5: .16 }, Snow: { 0: .95 }, Volcano: { 3: .5, 4: .32 } };
const GREEN = new Set(['Forest', 'Hills', 'Pastoral', 'Rural', 'Lakeside']);
function fallOf(sky, biome) {
  if (sky === 'rain') return biome === 'Snow' ? { 0: 1 } : biome === 'Volcano' ? { 6: .5, 4: .2, 3: .1 } : biome === 'Desert' ? { 6: .45, 2: .2 } : { 6: 1 };
  if (sky === 'night' && GREEN.has(biome)) return { 7: .42, ...(biome === 'Forest' ? { 1: .1 } : {}) };
  return FALL[biome] || {};
}
const COUNT = 1100, KINDS = 8;

/* 一張可以拼接的雲霧雜訊 */
export function cloudNoise() {
  const n = 256, random = randomGenerator('rr-clouds'), out = new Float32Array(n * n);
  for (const [cells, gain] of [[4, .5], [9, .27], [21, .15], [47, .08]]) {
    const a = Array.from({ length: cells * cells }, random), k = cells / n, s = t => t * t * (3 - 2 * t);
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
      const fx = x * k, fy = y * k, x0 = fx | 0, y0 = fy | 0, x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
      out[i] += lerp(lerp(a[y0 * cells + x0], a[y0 * cells + x1], s(fx - x0)), lerp(a[y1 * cells + x0], a[y1 * cells + x1], s(fx - x0)), s(fy - y0)) * gain;
    }
  }
  const data = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = clamp(out[i], 0, 1) * 255, data[i * 4 + 3] = 255;
  const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const SKY_FRAGMENT = `
  varying vec3 vDirection; uniform vec3 uTop, uMid, uLow, uSunDir, uDisc, uCloud, uAir; uniform float uGlow, uCover, uStars, uMoon, uTime, uAirAmount; uniform sampler2D uNoise;
  float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main() {
    vec3 d = normalize(vDirection); float h = d.y, s = max(0., dot(d, uSunDir));
    vec3 c = mix(uLow, uMid, smoothstep(-.02, .2, h)); c = mix(c, uTop, smoothstep(.14, .62, h));
    vec3 side = normalize(vec3(uSunDir.x, 0., uSunDir.z)); float toward = max(0., dot(normalize(vec3(d.x, .0001, d.z)), side));
    c += uDisc * uGlow * (.1 * pow(s, 6.) + .22 * pow(s, 40.)) + uDisc * uGlow * .08 * pow(toward, 3.) * exp(-abs(h) * 7.) * (1. - uMoon);
    if (uStars > .01 && h > 0.) {
      vec3 q = d * 210., cell = floor(q); float r = hash(cell); vec3 f = fract(q) - .5;
      float star = step(.988, r) * smoothstep(.34, .02, length(f)) * (.45 + .55 * sin(uTime * (1. + r * 40. - 39.) + r * 900.) * .5 + .3);
      c += vec3(.9, .95, 1.) * star * uStars * 1.5 * smoothstep(.02, .3, h);
    }
    vec2 u = d.xz / (h + .16); float veil = texture2D(uNoise, u * .055 + vec2(uTime * .0011, 0.)).r * .62 + texture2D(uNoise, u * .17 + vec2(uTime * .002, .3)).r * .38;
    float cover = smoothstep(.62 - uCover * .3, .86 - uCover * .22, veil) * uCover * smoothstep(.015, .2, h);
    float disc = smoothstep(mix(.99925, .99955, uMoon), mix(.9995, .9997, uMoon), s) * step(.01, uGlow);
    vec3 face = uDisc * (uMoon > .5 ? 1.5 - .5 * texture2D(uNoise, d.xy * 9.).r : 3.2);
    c = mix(c, face, disc * (1. - cover * .7));
    c = mix(c, uCloud + uDisc * uGlow * .35 * pow(s, 8.), cover * .8);
    c = mix(c, uAir, uAirAmount * (1. - smoothstep(-.02, .3, h)));
    gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const PARTICLE_VERTEX = `
  attribute vec4 seed; uniform float uTime, uGround, uShow; uniform vec3 uBox, uCentre, uVel; uniform float uAmount[${KINDS}]; uniform vec3 uLight;
  varying vec2 vAt; varying vec4 vColour; varying float vKind;
  vec3 pick(float a, vec3 p, vec3 q, vec3 r) { return a < .34 ? p : a < .67 ? q : r; }
  void main() {
    float r = seed.w, k = -1.; for (int i = 0; i < ${KINDS}; i++) { if (k < 0.) { if (r < uAmount[i]) k = float(i); else r -= uAmount[i]; } }
    vKind = k; vAt = position.xy; vColour = vec4(0.); gl_Position = vec4(2., 2., 2., 1.);
    if (k < 0. || uShow < .01) return;
    float a = fract(seed.x * 91.7 + seed.z * 37.3), b = fract(seed.y * 57.1 + seed.x * 13.9), t = uTime;
    vec3 v, sway = vec3(0.), tint; float size, stretch = 0., alpha = .9, glow = 0.;
    if (k < .5) { v = vec3(1.1, -1.9 - a, .5); sway = vec3(sin(t * 1.3 + a * 50.), 0., cos(t * 1.1 + b * 50.)) * .5; size = .06 + .075 * b; stretch = .016; tint = vec3(1.25); alpha = 1.; }
    else if (k < 1.5) { v = vec3(1.4, -1. - a * .5, .7); sway = vec3(sin(t * 1.7 + a * 40.), sin(t * 2.3 + b * 40.) * .3, cos(t * 1.4 + b * 40.)) * .9; size = .15 + .09 * b; tint = pick(a, vec3(.55, .62, .12), vec3(.86, .5, .1), vec3(.75, .26, .1)); }
    else if (k < 2.5) { v = vec3(11. + a * 6., -.2, 3.); sway = vec3(0., sin(t * 3. + a * 30.) * .4, 0.); size = .03 + .03 * b; stretch = .05; tint = vec3(.93, .74, .47); alpha = .5; }
    else if (k < 3.5) { v = vec3(1.2, -.8 - a * .5, .5); sway = vec3(sin(t + a * 50.), 0., cos(t * .9 + b * 50.)) * .6; size = .06 + .07 * b; stretch = .008; tint = vec3(.3, .28, .28); alpha = .85; }
    else if (k < 4.5) { v = vec3(1.4, 1.3 + a * 1.4, .4); sway = vec3(sin(t * 2.1 + a * 60.), 0., cos(t * 1.8 + b * 60.)) * .5; size = .03 + .03 * b; stretch = .012; tint = mix(vec3(2.6, .55, .06), vec3(3., 1.5, .3), b) * (.6 + .4 * sin(t * 9. + a * 80.)); glow = 1.; }
    else if (k < 5.5) { v = vec3(.9, -.1 + a * .25, .5); sway = vec3(sin(t * .8 + a * 40.), sin(t * .6 + b * 40.) * .8, cos(t * .7 + b * 40.)) * .8; size = .045 + .04 * b; stretch = .008; tint = vec3(1.1, 1.08, .95); alpha = .8; }
    else if (k < 6.5) { v = vec3(1.6, -19., .8); size = .016; stretch = .042; tint = vec3(.95, 1.03, 1.12); alpha = .62; }
    else { v = vec3(0.); sway = vec3(sin(t * .7 + a * 60.), sin(t * .9 + b * 60.) * .5, cos(t * .6 + b * 50.)) * 1.3; size = .07; tint = vec3(1.9, 2.3, .45) * smoothstep(.1, .9, sin(t * (1.1 + a) + b * 40.)); glow = 1.; }
    vec3 p = seed.xyz * uBox + v * t + sway; p = uCentre + mod(p - uCentre + uBox * .5, uBox) - uBox * .5;
    if (k > 6.5) p.y = uGround + .5 + seed.y * 3.4;
    vec4 m = viewMatrix * vec4(p, 1.); float far = -m.z;
    float fade = smoothstep(.8, 3., far) * (1. - smoothstep(uBox.x * .36, uBox.x * .52, length(p - cameraPosition))) * uShow;
    if (far < .5 || fade < .01) return;
    if (k > .5 && k < 1.5) {   // 落葉：會翻滾的小葉片
      float u = t * (1.5 + a * 2.) + b * 40.; vec3 X = normalize(vec3(cos(u), sin(u * .7) * .8, sin(u))), Y = normalize(cross(X, vec3(sin(u * .6), 1., .3)));
      m = viewMatrix * vec4(p + X * position.x * size + Y * position.y * size * .55, 1.);
    } else {
      vec3 tail = (viewMatrix * vec4(p - (v - uVel) * stretch, 1.)).xyz; if (tail.z > -.6) tail = mix(m.xyz, tail, clamp((-.6 - m.z) / (tail.z - m.z), 0., 1.));
      vec2 dir = tail.xy / tail.z - m.xy / m.z; float l = length(dir); dir = l > 1e-5 ? -dir / l : vec2(0., 1.); vec2 off = vec2(-dir.y, dir.x);
      float half_ = position.y * .5 + .5; vec3 c = mix(m.xyz, tail, half_); float w = max(size, far * .0011);
      alpha *= min(1., size / w * 1.4); c.xy += off * position.x * w + dir * (position.y > 0. ? w : -w); m = vec4(c, 1.);
    }
    gl_Position = projectionMatrix * m;
    vec3 lit = glow > .5 ? tint : tint * uLight; vColour = vec4(lit * alpha * fade, glow > .5 ? 0. : alpha * fade);
  }`;
const PARTICLE_FRAGMENT = `
  varying vec2 vAt; varying vec4 vColour; varying float vKind;
  void main() {
    float d = length(vAt), a = vKind > .5 && vKind < 1.5 ? step(d, .95) : 1. - smoothstep(vKind > 5.5 && vKind < 6.5 ? .0 : .35, 1., d);
    if (a < .01) discard; gl_FragColor = vColour * a;
    if (gl_FragColor.a > .001) { float k = gl_FragColor.a; gl_FragColor.rgb /= k;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb *= k; }
  }`;
const GLOW_FRAGMENT = `varying vec2 vAt; varying float vPower; uniform vec3 uColour; void main() { float d = 1. - min(1., length(vAt)); gl_FragColor = vec4(uColour * (d * d * .55 + pow(d, 9.) * 1.8) * vPower, 0.); }`;
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
const LIGHT_LENGTH = 209;

export class Weather {
  constructor(S) {
    this.S = S; this.name = 'day'; this.level = 1; this.time = 0; this.envs = new Map();
    const A = this.A = S.atmosphere, c = v => new THREE.Color(v);
    this.noise = cloudNoise();
    this.sky = {
      uTop: { value: c('#1a6fd8') }, uMid: { value: c('#fff') }, uLow: { value: c('#fff') }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uDisc: { value: c('#fff') }, uCloud: { value: c('#fff') }, uAir: { value: c('#fff') },
      uGlow: { value: 1 }, uCover: { value: .3 }, uStars: { value: 0 }, uMoon: { value: 0 }, uTime: { value: 0 }, uAirAmount: { value: 0 }, uNoise: { value: this.noise }
    };
    this.skyMaterial = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.sky, fragmentShader: SKY_FRAGMENT, vertexShader: 'varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }' });
    A.sky.material.dispose(); A.sky.material = this.skyMaterial;
    this.dayEnv = A.environment.texture;

    const g = new THREE.InstancedBufferGeometry(), random = randomGenerator('rr-weather'), seed = new Float32Array(COUNT * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < seed.length; i++) seed[i] = random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = COUNT;
    this.rain = { uTime: this.sky.uTime, uGround: { value: 0 }, uShow: { value: 1 }, uBox: { value: new THREE.Vector3(46, 22, 46) }, uCentre: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uAmount: { value: new Array(KINDS).fill(0) }, uLight: { value: c('#fff') } };
    const mesh = this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.rain, vertexShader: PARTICLE_VERTEX, fragmentShader: PARTICLE_FRAGMENT, side: THREE.DoubleSide, ...ADD }));
    mesh.name = 'Weather'; mesh.frustumCulled = false; mesh.renderOrder = 8; S.scene.add(mesh); mesh.updateMatrixWorld();
    this.haze = c('#c7d5c2'); this._c = c('#fff'); this._d = c('#fff'); this._v = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.X = new THREE.Vector3(); this.Y = new THREE.Vector3();
    this.set('day');
  }

  /* 新的賽道鋪好了：記住遠山、雲的材質，把燈掛上電線桿和礦車 */
  bind(world) {
    this.world = world; this.haze.copy(world.skyColor());
    this.back = world.group.children.filter(o => o.isMesh && o.renderOrder <= -3 && o.material?.fog === false).map(o => o.material);
    this.glow = { uColour: { value: new THREE.Color('#ffb45a') }, uPower: { value: 0 } };
    const poles = world.dressing?.poles || [], own = x => { (x.isMaterial ? world.ownedMaterials : world.ownedGeometry).push(x); return x; };
    if (poles.length) {
      const q = own(new THREE.InstancedBufferGeometry()), at = new Float32Array(poles.length * 4);
      q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
      poles.forEach((p, i) => at.set([p.x - Math.cos(p.yaw) * .55, p.y + 5.35, p.z + Math.sin(p.yaw) * .55, p.y], i * 4)); q.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); q.instanceCount = poles.length;
      const vertex = flat => `attribute vec4 at; varying vec2 vAt; varying float vPower; uniform float uPower; void main() { vAt = position.xy; vec4 m = viewMatrix * vec4(${flat ? 'at.x + position.x * 5.2, at.w + .16, at.z + position.y * 5.2' : 'at.xyz'}, 1.); vPower = uPower * ${flat ? '.3' : '1.'} * (1. - smoothstep(130., 260., -m.z)); ${flat ? '' : 'm.xy += position.xy * (.85 + -m.z * .006);'} gl_Position = projectionMatrix * m; }`;
      this.lamps = [false, true].map(flat => { const o = new THREE.Mesh(q, own(new THREE.ShaderMaterial({ uniforms: this.glow, vertexShader: vertex(flat), fragmentShader: GLOW_FRAGMENT, side: THREE.DoubleSide, ...ADD }))); o.name = flat ? 'LampPools' : 'LampGlow'; o.frustumCulled = false; o.renderOrder = 7; world.group.add(o); return o; });
    } else this.lamps = [];
    this.beams = world.carts.map(rig => { const b = cartLamp(own); rig.root.add(b.group); return { rig, ...b }; });
    world.horizon?.setLevel(this.level);
    this.set(this.name, true);
  }

  /* 換天色（不用重鋪賽道） */
  set(name, force = false) {
    if (!PRESET[name]) name = 'day';
    if (name === this.name && this.P && !force) return;
    const P = this.P = PRESET[name], U = this.sky; this.name = name;
    U.uTop.value.set(P.top); U.uMid.value.set(P.mid); U.uLow.value.set(P.low); U.uDisc.value.set(P.disc[0]); U.uGlow.value = P.disc[1]; U.uCloud.value.set(P.cloud[0]); U.uCover.value = P.cloud[1];
    U.uStars.value = P.stars; U.uMoon.value = name === 'night' ? 1 : 0; U.uAirAmount.value = 0;
    const el = THREE.MathUtils.degToRad(P.el), az = Math.atan2(70, -100) + P.az; this.dir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize(); U.uSunDir.value.copy(this.dir);
    this.X.crossVectors(new THREE.Vector3(0, 1, 0), this.dir).normalize(); this.Y.crossVectors(this.dir, this.X);
    this.A.sun.color.set(P.sun[0]); this.A.hemi.color.set(P.hemi[0]); this.A.hemi.groundColor.set(P.hemi[1]);
    this.S.scene.environment = this.environment(name);
    this.rain.uLight.value.set(P.hemi[0]).multiplyScalar(name === 'night' ? .5 : name === 'dusk' ? .8 : 1);
    this.world?.horizon?.setSky(name, P); this.world?.halts?.setSky(P); this.lampPower = P.lamp; for (const o of this.lamps || []) o.visible = P.lamp > 0; if (this.glow) this.glow.uPower.value = P.lamp;
    const ids = Object.keys(AIR); this.falls = Object.fromEntries(ids.map(id => [id, fallOf(name, id)]));
  }
  environment(name) {
    if (!this.envs.has(name)) {
      const pmrem = new THREE.PMREMGenerator(this.S.renderer), scene = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(100, 16, 12), this.skyMaterial), glow = this.sky.uGlow.value; scene.add(ball); this.sky.uGlow.value = Math.min(glow, .5); this.sky.uStars.value = 0;
      const target = this.S.renderer.getRenderTarget(); this.envs.set(name, pmrem.fromScene(scene, .04, .1, 200).texture); this.S.renderer.setRenderTarget(target); ball.geometry.dispose(); pmrem.dispose();
      this.sky.uGlow.value = glow; this.sky.uStars.value = this.P.stars;
    }
    return this.envs.get(name);
  }

  update(dt, clock) {
    this.time = clock; this.sky.uTime.value = clock % 3600; if (this.world?.groundUniforms) this.world.groundUniforms.rrTime.value = clock % 3600; this.world?.horizon?.update(clock, this.level);
  }

  /* 畫每一格之前呼叫（引擎的 atmosphere.update 之後）：太陽方向、霧、遠山、粒子都照這個鏡頭所在的地景調整。inside：在隧道裡的程度 */
  apply(view, camera, inside) {
    const { A, P, world } = this, scene = this.S.scene; if (!world) return;
    const e = camera.matrixWorld.elements, x = camera.position.x - e[8] * 24, z = camera.position.z - e[10] * 24, w = world.weightsAt(x, z), air = this._c.setRGB(0, 0, 0), amount = this.rain.uAmount.value;
    let much = 0, sun = 0; amount.fill(0);
    for (const id of world.activeBiomes) {
      const k = w[id] || 0; if (!k) continue;
      const [hex, a, s] = AIR[id]; this._d.set(hex); air.r += this._d.r * k * a; air.g += this._d.g * k * a; air.b += this._d.b * k * a; much += a * k; sun += s * k;
      const f = this.falls[id]; for (const n in f) amount[n] += f[n] * k;
    }
    if (much) air.multiplyScalar(1 / much); air.r *= P.haze[0]; air.g *= P.haze[1]; air.b *= P.haze[2];
    const fog = scene.fog.color, H = this.haze; fog.setRGB(H.r * P.haze[0], H.g * P.haze[1], H.b * P.haze[2]);
    const local = [air.r / Math.max(.02, fog.r), air.g / Math.max(.02, fog.g), air.b / Math.max(.02, fog.b)].map(q => lerp(1, q, much));
    for (const m of this.back) m.color.setRGB(P.haze[0] * local[0], P.haze[1] * local[1], P.haze[2] * local[2]);
    fog.lerp(air, much); this.sky.uAir.value.copy(fog); this.sky.uAirAmount.value = clamp(much * .95, 0, .8);
    fog.lerp(this._d.set('#273b35'), inside);
    const f = lerp(P.fog, 1, inside); scene.fog.near *= f * f; scene.fog.far *= f;
    A.hemi.intensity *= lerp(P.hemi[2] * lerp(1, .8 + .2 * sun, .8) * (1 + .9 * (w.Volcano || 0) * P.lamp), 1.15 + 1.1 * (1 - P.env), inside);   // 火山地面很黑，天暗時補一點光
    A.sun.intensity *= P.sun[1] * sun; scene.environmentIntensity *= P.env;
    A.hemi.color.set(P.hemi[0]).lerp(this._d.set(PRESET.day.hemi[0]), inside); A.hemi.groundColor.set(P.hemi[1]).lerp(this._d.set(PRESET.day.hemi[1]), inside);   // 隧道裡是坑道燈的光，不管外面是什麼天色
    /* 太陽方向換成這個天色的；開陰影時一樣對齊到整數格，影子邊緣才不會閃 */
    const c = this.S.world.shadowProfile, texel = c.radius * 2 / c.mapSize, p = A.sun.target.position, a = Math.round(p.dot(this.X) / texel) * texel, b = Math.round(p.dot(this.Y) / texel) * texel, d = p.dot(this.dir);
    p.copy(this.X).multiplyScalar(a).addScaledVector(this.Y, b).addScaledVector(this.dir, d); A.sun.position.copy(p).addScaledVector(this.dir, LIGHT_LENGTH); A.sun.target.updateMatrixWorld();
    world.horizon?.light(A, fog, this.dir, view.viewport.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))));
    /* 粒子 */
    const R = this.rain, level = this.level * (view.fx?.reduced ? .35 : 1); let sum = 0; for (let i = 0; i < KINDS; i++) sum += amount[i] *= level;
    this.mesh.visible = sum > .01 && inside < .9; R.uShow.value = 1 - inside;
    R.uCentre.value.set(camera.position.x - e[8] * 17, camera.position.y - e[9] * 10 + 1, camera.position.z - e[10] * 17);
    const s = view.rig.sample, v = this.S.mode === 'race' && !view.shot && !view.riftTrack ? Math.min(view.motion.speed, 34) * this.S.timeScale(view) : 0; R.uVel.value.set(s.tx * v, 0, s.tz * v); R.uGround.value = view.riftTrack ? camera.position.y - 5 : view.rig.root.position.y - .3;
    const lamp = Math.max(this.lampPower * .9, inside); for (const q of this.beams) q.set(lamp, this.time);
  }
  /* 畫異次元之前：深海、宇宙的礦車開著頭燈（沒有地面，不畫地上的光） */
  dive(theme) { const k = theme === 'deepsea' ? 1 : theme === 'space' || !theme ? .6 : 0; for (const q of this.beams || []) q.set(k, this.time, false); }
  dispose() { for (const t of this.envs.values()) t.dispose(); }
}

/* 礦車頭燈：車頭一盞小燈、往前的光錐、地上的一片光（都是加亮的薄片，不是真的光源，平板畫得動） */
function cartLamp(own) {
  const group = new THREE.Group(); group.name = 'CartLamp'; group.visible = false;
  const power = { value: 0 }, uniforms = { uPower: power }, mat = (vertexShader, fragmentShader) => own(new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, ...ADD }));
  const V = 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  const pool = new THREE.Mesh(own(new THREE.PlaneGeometry(9, 19).rotateX(-Math.PI / 2).translate(0, .02, 11.5)), mat(V, 'varying vec2 vAt; uniform float uPower; void main() { float y = 1. - vAt.y, x = (vAt.x - .5) / mix(.16, .5, y), d = 1. - clamp(length(vec2(x, (y - .32) * 1.45)), 0., 1.); gl_FragColor = vec4(vec3(1., .82, .5) * d * d * 1.05 * uPower, 0.); }'));
  const cone = new THREE.Mesh(own(new THREE.CylinderGeometry(2.6, .14, 13, 20, 1, true).rotateX(Math.PI / 2).translate(0, .75, 7.9)), mat(V + '', 'varying vec2 vAt; uniform float uPower; void main() { float k = 1. - vAt.y; gl_FragColor = vec4(vec3(1., .85, .55) * k * k * .045 * uPower, 0.); }'));
  const bulb = new THREE.Mesh(own(new THREE.PlaneGeometry(2, 2)), mat('varying vec2 vAt; void main() { vAt = position.xy; vec4 m = modelViewMatrix * vec4(0., .78, 1.42, 1.); m.xy += position.xy * .75; gl_Position = projectionMatrix * m; }', 'varying vec2 vAt; uniform float uPower; void main() { float d = 1. - min(1., length(vAt)); gl_FragColor = vec4(vec3(1., .86, .55) * (d * d * .4 + pow(d, 8.) * 1.3) * uPower, 0.); }'));
  for (const o of [pool, cone, bulb]) { o.renderOrder = 7; o.frustumCulled = false; group.add(o); }
  return { group, set(k, t, ground = true) { group.visible = k > .02; pool.visible = ground; power.value = k * (.96 + .04 * Math.sin(t * 13)); } };
}
