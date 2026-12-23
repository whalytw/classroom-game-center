/* 礦車競速 — 「糖果王國」異次元
   和「宇宙」一樣走漂浮軌道，只換掉天空與周圍的東西。地上與空中的糖果、食物模型見 rr-candy-foods.js（CC0），其餘用程式產生：
   - 粉彩天空＋彩虹、棉花糖雲、飄落的彩色糖粒
   - 跟著軌道起伏的地面（草莓、薄荷、檸檬、葡萄口味的糖霜，有深淺波紋和彩色糖粒，看得出高低）：棒棒糖樹、拐杖糖、軟糖山、杯子蛋糕、冰淇淋
   - 甜甜圈拱門（礦車從中間穿過）、漂在空中會轉的包裝糖果
   - 巨型標誌物：三層蛋糕城堡，軌道從第一層中間穿過，城堡頂上點著蠟燭
   供 engine/rift-world.js 的 RaceRift({ environment: candyEnvironment }) 使用。 */
import * as THREE from 'three';
import { plantCandyFoods, CANDY_FOODS_ID } from './rr-candy-foods.js?v=rr36';
import { RIFT_PLANTS_ID } from './rr-plants.js?v=rr36';
import { TAU, animate, merge, instanced, courseOf, groundMesh, landmarkSite, cameraParticles, pathSpan, farFromPaths, ringWall, doorways } from './rr-rift-kit.js?v=rr36';

/* 每場換一種天空 */
const SKIES = [
  { top: '#ff9fcf', mid: '#ffe3ef', low: '#bfeaff', fog: '#ffb3d6' },   // 草莓
  { top: '#8fd9ff', mid: '#e8fbff', low: '#c8ffe4', fog: '#a6dcf7' },   // 薄荷汽水
  { top: '#ffc46b', mid: '#fff3d6', low: '#ffd1e8', fog: '#ffd294' },   // 檸檬
  { top: '#c7a0ff', mid: '#f3e6ff', low: '#ffd6f0', fog: '#cfb4f7' }    // 葡萄
];
const PASTELS = ['#ff8fc8', '#8fd8ff', '#ffe07a', '#a6f0b8', '#c9a6ff', '#ffb38a', '#ff6f91'];
const BRIGHTS = ['#ff3b7f', '#20c4ff', '#ffd400', '#37d67a', '#9b5cff', '#ff8a00', '#ffffff'];
const FROSTING = ['#ff9ccc', '#fff4fa', '#8ee3d0', '#ffe39a', '#c8a2ff', '#7b4a33'];

/* ---------- 糖果的形狀 ---------- */
function lollipopGeometry(own) {
  const stick = new THREE.CylinderGeometry(.06, .06, 2.2, 6).translate(0, 1.1, 0);
  const disc = new THREE.CylinderGeometry(1, 1, .22, 40).rotateX(Math.PI / 2).translate(0, 2.9, 0);
  return merge([stick, disc], own, ['#fff8f0', '#ffffff']);
}
function caneGeometry(own) {
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 2.2, 0), new THREE.Vector3(0, 3.1, 0), new THREE.Vector3(.18, 3.55, 0),
    new THREE.Vector3(.55, 3.7, 0), new THREE.Vector3(.92, 3.55, 0), new THREE.Vector3(1.08, 3.15, 0), new THREE.Vector3(1.05, 2.85, 0)];
  return own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .16, 8));
}
function cupcakeGeometry(own) {
  const parts = [new THREE.CylinderGeometry(1, .76, 1, 16), new THREE.SphereGeometry(1.08, 14, 8).scale(1, .55, 1).translate(0, .62, 0),
    new THREE.TorusGeometry(.72, .28, 8, 16).rotateX(Math.PI / 2).translate(0, .98, 0), new THREE.SphereGeometry(.5, 10, 8).scale(1, 1.1, 1).translate(0, 1.32, 0),
    new THREE.SphereGeometry(.22, 8, 6).translate(.05, 1.85, 0)];
  const g = merge(parts, own, ['#ffffff', '#ffe6f2', '#ffe6f2', '#ffe6f2', '#ff2848']);
  g.translate(0, .5, 0);
  return g;
}
function iceCreamGeometry(own) {
  const parts = [new THREE.ConeGeometry(.8, 2.4, 12).rotateX(Math.PI).translate(0, 1.2, 0), new THREE.SphereGeometry(.86, 12, 8).translate(0, 2.6, 0),
    new THREE.SphereGeometry(.78, 12, 8).translate(.08, 3.65, 0), new THREE.SphereGeometry(.68, 12, 8).translate(-.04, 4.55, 0), new THREE.SphereGeometry(.16, 6, 4).translate(0, 5.3, 0)];
  return merge(parts, own, ['#d9a35c', '#ff9fc8', '#9ff0d0', '#7b4a33', '#ff2848']);
}
export function wrappedCandyGeometry(own) {
  const parts = [new THREE.SphereGeometry(1, 14, 10).scale(1.25, .85, .85),
    new THREE.ConeGeometry(.75, 1.1, 10).rotateZ(Math.PI / 2).translate(1.75, 0, 0), new THREE.ConeGeometry(.75, 1.1, 10).rotateZ(-Math.PI / 2).translate(-1.75, 0, 0)];
  return merge(parts, own, ['#ffffff', '#ffffff', '#ffffff']);
}
function puffGeometry(own, random) {
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU, r = i ? .9 + random() * .5 : 0, s = i ? .7 + random() * .5 : 1.25;
    parts.push(new THREE.IcosahedronGeometry(s, 2).translate(Math.cos(a) * r * 1.4, (i ? -.15 : .2) + random() * .3, Math.sin(a) * r * .8));
  }
  return merge(parts, own);
}

/* ---------- 巨型標誌物：三層蛋糕城堡（軌道從第一層中間穿過） ---------- */
function cakeCastle(scene, own, course, random, clock) {
  const between = (a, b) => a + (b - a) * random();
  const site = landmarkSite(course, .2, 130);
  const C = site.centre;
  const R = Math.max(62, site.spreadX / 2 + 46);
  const { low, high } = pathSpan(site, R + 4);
  const bottom = low - 12, top = high + 15;
  // 第一層：一圈一圈的牆板，像切開的蛋糕：海綿蛋糕、奶油、草莓夾層
  const bands = ['#ffe2a8', '#ffe2a8', '#fff6ee', '#ff8fb8', '#ffe2a8', '#ffe2a8', '#fff6ee', '#ff8fb8'];
  instanced(scene, own(new THREE.BoxGeometry(1, 1, 1)), own(new THREE.MeshStandardMaterial({ roughness: .75 })),
    ringWall(site, random, { radius: R, bottom, top, colour: (r, rows) => r >= rows - 2 ? '#fff9fc' : bands[r % bands.length] }), 'CakeWalls');

  // 軌道穿牆的地方：一圈粉紅糖果拱門，看得出入口在哪裡
  const arches = doorways(site, R).map(d => ({ ...d, colour: '#ff6fb5' }));
  instanced(scene, own(new THREE.TorusGeometry(7.6, 1.3, 12, 36)), animate(own(new THREE.MeshStandardMaterial({ roughness: .3, emissive: '#ff4fa0', emissiveIntensity: .25 })), clock, '', {
    varying: 'varying vec3 vArch;', vertex: 'vArch = position;',
    body: 'diffuseColor.rgb = mix(vec3(1.), diffuseColor.rgb, step(.5, fract(atan(vArch.y, vArch.x) * 2.865 + vArch.z * .3)));'
  }), arches, 'CakeDoors');

  // 每一層的頂（糖霜）、上面兩層、糖霜滴下來
  const solid = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }));
  const tiers = [{ r: R, y0: bottom, y1: top }, { r: R * .66, y0: top, y1: top + 22 }, { r: R * .38, y0: top + 22, y1: top + 38 }];
  const tierParts = [], tierColours = [];
  tierParts.push(new THREE.CylinderGeometry(R + .8, R + .8, 1.6, 64).translate(C.x, top + .4, C.z)); tierColours.push('#fff9fc');
  tiers.slice(1).forEach((t, i) => {
    const h = t.y1 - t.y0, layers = i ? ['#ff9fc8', '#fff6ee', '#ff9fc8'] : ['#c8a2ff', '#fff6ee', '#c8a2ff', '#fff6ee'];
    layers.forEach((c, k) => { tierParts.push(new THREE.CylinderGeometry(t.r, t.r, h / layers.length, 56).translate(C.x, t.y0 + h / layers.length * (k + .5), C.z)); tierColours.push(c); });
    tierParts.push(new THREE.CylinderGeometry(t.r + .7, t.r + .7, 1.4, 56).translate(C.x, t.y1 + .3, C.z)); tierColours.push('#fff9fc');
  });
  const cake = new THREE.Mesh(merge(tierParts, own, tierColours), solid);
  cake.name = 'CakeTiers';
  scene.add(cake);
  const drips = [];
  tiers.forEach((t, i) => {
    const count = Math.round(TAU * t.r / 3.4);
    for (let k = 0; k < count; k++) {
      const a = k / count * TAU, len = between(1.4, 4.2) * (i ? .8 : 1.3);
      const x = C.x + Math.cos(a) * (t.r + .6), z = C.z + Math.sin(a) * (t.r + .6), y = t.y1 - len * .5;
      if (i === 0 && site.clear(new THREE.Vector3(x, y, z), 7)) continue;
      drips.push({ x, y, z, sx: 1.3, sy: len, sz: 1, ry: -a, colour: i === 1 ? '#ff9ccc' : '#fff9fc' });
    }
  });
  instanced(scene, own(new THREE.CapsuleGeometry(.6, 1, 4, 8).scale(1, .5, 1)), own(new THREE.MeshStandardMaterial({ roughness: .4 })), drips, 'CakeDrips');

  // 城堡塔：冰淇淋甜筒屋頂（避開軌道）
  const towers = [], roofs = [], scoops = [];
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU + .2, x = C.x + Math.cos(a) * (R + 3), z = C.z + Math.sin(a) * (R + 3);
    if (!farFromPaths(site, x, z, 16)) continue;
    const h = top - bottom + between(14, 26), colour = PASTELS[k % PASTELS.length];
    towers.push({ x, y: bottom - 8, z, sx: 6, sy: h + 8, sz: 6, colour });
    scoops.push({ x, y: bottom + h + 1.5, z, s: 7.2, colour: ['#ff9fc8', '#9ff0d0', '#fff4e0', '#c8a2ff'][k % 4] });
    roofs.push({ x, y: bottom + h + 4, z, s: 6.6, sy: 16, colour: '#ffffff' });
  }
  instanced(scene, own(new THREE.CylinderGeometry(1, 1.08, 1, 20).translate(0, .5, 0)), own(new THREE.MeshStandardMaterial({ roughness: .6 })), towers, 'CakeTowers');
  instanced(scene, own(new THREE.SphereGeometry(1, 16, 10)), own(new THREE.MeshStandardMaterial({ roughness: .5 })), scoops, 'TowerScoops');
  const waffle = animate(own(new THREE.MeshStandardMaterial({ color: '#d9a35c', roughness: .8 })), clock, '', {
    varying: 'varying vec3 vWaffle;', vertex: 'vWaffle = position;',
    body: 'vec2 wg = vec2(atan(vWaffle.z, vWaffle.x) * 2.2 + vWaffle.y * 3., atan(vWaffle.z, vWaffle.x) * 2.2 - vWaffle.y * 3.); vec2 wf = abs(fract(wg) - .5); diffuseColor.rgb *= mix(.68, 1., smoothstep(.04, .12, min(wf.x, wf.y)));'
  });
  instanced(scene, own(new THREE.ConeGeometry(1, 1, 20).translate(0, .5, 0)), waffle, roofs, 'TowerRoofs');

  // 頂層蠟燭（火焰會閃）
  const candles = [], flames = [];
  const crown = tiers[2];
  for (let k = 0; k < 9; k++) {
    const a = k / 8 * TAU, r = k === 8 ? 0 : crown.r * .62, h = k === 8 ? 14 : between(7, 10);
    const x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
    candles.push({ x, y: crown.y1 + 1, z, sx: 1.1, sy: h, sz: 1.1, colour: PASTELS[k % PASTELS.length] });
    flames.push({ x, y: crown.y1 + 1 + h + 1.2, z, s: 1.4, colour: '#ffd36b' });
  }
  const stripe = animate(own(new THREE.MeshStandardMaterial({ roughness: .5 })), clock, '', {
    varying: 'varying vec3 vCandle;', vertex: 'vCandle = position;',
    body: 'diffuseColor.rgb = mix(vec3(1.), diffuseColor.rgb, step(.5, fract(vCandle.y * 3.5 + atan(vCandle.z, vCandle.x) * .32)));'
  });
  instanced(scene, own(new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, .5, 0)), stripe, candles, 'Candles');
  instanced(scene, own(new THREE.SphereGeometry(.7, 10, 8).scale(1, 1.8, 1)), animate(own(new THREE.MeshBasicMaterial({ toneMapped: false })), clock,
    'float fl = float(gl_InstanceID) * 1.7; transformed.xz *= 1. + .12 * sin(clock * 13. + fl); transformed.y *= 1. + .18 * sin(clock * 9. + fl * 2.);'), flames, 'Flames', false);
  const glow = new THREE.PointLight('#ffcf7a', 900, 140, 1.4);
  glow.position.set(C.x, crown.y1 + 14, C.z);
  scene.add(glow);

  // 第一層裡面：糖果吊燈、拐杖糖柱子、暖色燈光
  const inside = [], pillars = [];
  for (let k = 0; k < 60; k++) {
    const a = random() * TAU, r = Math.sqrt(random()) * (R - 6), x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
    const pt = new THREE.Vector3(x, top - between(3, 9), z);
    if (!site.clear(pt, 7)) inside.push({ x, y: pt.y, z, s: between(.9, 1.8), colour: BRIGHTS[k % BRIGHTS.length] });
  }
  for (let k = 0; k < 40 && pillars.length < 14; k++) {
    const a = random() * TAU, r = between(.2, .9) * (R - 6), x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
    if (!farFromPaths(site, x, z, 9)) continue;
    pillars.push({ x, y: bottom, z, sx: 1.6, sy: top - bottom, sz: 1.6, colour: ['#ff3b5c', '#37d67a', '#ff8fc8'][k % 3] });
  }
  instanced(scene, own(new THREE.SphereGeometry(1, 12, 8)), own(new THREE.MeshStandardMaterial({ roughness: .3, emissive: '#ffffff', emissiveIntensity: .55 })), inside, 'CandyLamps');
  instanced(scene, own(new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, .5, 0)), stripe, pillars, 'CanePillars');
  for (const pt of site.near) { const l = new THREE.PointLight('#ffd7ec', 220, 60, 1.2); l.position.set(pt.x, pt.y + 7, pt.z); scene.add(l); }

  course.bumps.push({ x: C.x, z: C.z, rx: R * 1.25, rz: R * 1.25, y: bottom });
}

export const candyEnvironment = {
  build({ world, scene, tracks, own, random }) {
    const clock = { value: 0 };
    const pick = list => list[Math.floor(random() * list.length)];
    const between = (a, b) => a + (b - a) * random();
    const course = courseOf(tracks, 46);
    const { along, length, maxY } = course;

    /* ---- 天空、光 ---- */
    const sky = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
    scene.background = new THREE.Color();
    scene.fog = new THREE.Fog('#ffb3d6', 180, 900);
    scene.environmentIntensity = .55;
    scene.add(new THREE.HemisphereLight('#fff6fb', '#ffc9e2', 2.1));
    const sun = new THREE.DirectionalLight('#fff1d6', 1.9);
    sun.position.set(-60, 120, 40);
    scene.add(sun);
    const show = name => {
      let h = 0;
      for (const ch of String(name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const w = SKIES[h % SKIES.length];
      sky.top.value.set(w.top); sky.mid.value.set(w.mid); sky.low.value.set(w.low);
      scene.fog.color.set(w.fog); scene.background.set(w.mid);
    };
    show('');

    const dome = new THREE.Mesh(own(new THREE.SphereGeometry(5200, 32, 16)), own(new THREE.ShaderMaterial({
      uniforms: { clock, top: sky.top, mid: sky.mid, low: sky.low },
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      vertexShader: `varying vec3 vDir;
        void main() { vec4 w = modelMatrix * vec4(position, 1.); vDir = normalize(w.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float clock; uniform vec3 top, mid, low; varying vec3 vDir;
        vec3 hue(float h) { return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
        void main() {
          float y = vDir.y;
          vec3 c = y > 0. ? mix(mid, top, smoothstep(0., .7, y)) : mix(mid, low, smoothstep(0., .4, -y));
          vec3 sunDir = normalize(vec3(-.45, .55, .7));
          c += vec3(1., .95, .8) * (pow(max(dot(vDir, sunDir), 0.), 60.) * .9 + pow(max(dot(vDir, sunDir), 0.), 6.) * .18);
          // 彩虹：在太陽對面 42 度的一圈
          float bow = acos(clamp(dot(vDir, -sunDir * vec3(1., -1., 1.)), -1., 1.));
          float band = (bow - .66) / .07;
          if (band > 0. && band < 1. && y > -.05) c = mix(c, hue(.82 - band * .82), .32 * sin(band * 3.14159) * smoothstep(-.05, .15, y));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`
    })));
    dome.name = 'CandySky';
    dome.position.z = length / 2;
    dome.renderOrder = -100;
    dome.frustumCulled = false;
    scene.add(dome);

    // 棉花糖雲
    const clouds = [];
    const cloudCount = Math.round(THREE.MathUtils.clamp(length / 30, 50, 240));
    for (let k = 0; k < cloudCount; k++) {
      const p = along(random()), side = random() < .5 ? -1 : 1, below = random() < .25;
      clouds.push({ x: p.x + side * between(60, 420), y: below ? p.y - between(25, 60) : maxY + between(25, 140), z: p.z + between(-80, 80),
        s: between(6, 18), sy: between(4, 10), ry: random() * TAU, colour: pick(['#ffffff', '#ffd6ec', '#d6efff', '#f0dcff', '#fff0d6']) });
    }
    instanced(scene, puffGeometry(own, random), animate(own(new THREE.MeshStandardMaterial({ roughness: 1, emissive: '#ffffff', emissiveIntensity: .38 })), clock,
      'float cp = float(gl_InstanceID) * 1.3; transformed.y += sin(clock * .25 + cp) * .25;'), clouds, 'CottonClouds', false);

    /* ---- 巨型標誌物（先放，地面才會在城堡底下墊平） ---- */
    cakeCastle(scene, own, course, random, clock);

    // 飄落的糖粒
    const pixelRatio = { value: 1 };
    cameraParticles(scene, own, random, {
      count: 2200, box: 130, clock, pixelRatio, sizes: [40, 95], colours: BRIGHTS,
      vertexMotion: 'p.y -= clock * (1.2 + seed * 1.6); p.x += sin(clock * .7 + seed * 30.) * 1.2;',
      fragment: `
        float a = vSeed * 31.4 + vSeed * 6.;
        vec2 rq = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
        vec2 d = abs(rq) - vec2(.62, 0.);
        float cap = length(max(d, 0.)) - .2;
        if (cap > 0.) discard;
        gl_FragColor = vec4(vTint * (1. - .25 * smoothstep(-.2, 0., cap)), .9 * vFade);`
    });

    /* ---- 糖霜地面 ---- */
    // 顏色要夠深：這裡的光很亮，淺色的地面會曬成一片白，看不出高低
    const FLAVOURS = ['#df5596', '#3fab95', '#dd9238', '#8f63cf'].map(c => new THREE.Color(c));   // 草莓、薄荷、檸檬、葡萄
    const frosting = animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 })), clock, '', {
      varying: 'varying vec3 vFrost;', vertex: 'vFrost = position;',
      body: `{ vec2 fg = vFrost.xz; float fd = length(vViewPosition);
        float wave = sin(fg.x * .11 + sin(fg.y * .043) * 2.4 + fg.y * .035); float soft = max(.1, fwidth(wave) * 1.5);
        diffuseColor.rgb = mix(diffuseColor.rgb * .8, diffuseColor.rgb * 1.06 + .015, smoothstep(-soft, soft, wave));   // 擠出來的糖霜波紋
        vec2 sc = floor(fg / 2.6), sf = fract(fg / 2.6) - .5; float sh = fract(sin(dot(sc, vec2(12.9898, 78.233))) * 43758.5453), sa = sh * 47.;
        vec2 sr = mat2(cos(sa), -sin(sa), sin(sa), cos(sa)) * sf; float sprinkle = length(vec2(max(abs(sr.x) - .2, 0.), sr.y)) - .085;
        if (sh > .55) diffuseColor.rgb = mix(clamp(abs(mod(sh * 90. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.) * .9 + .08, diffuseColor.rgb, max(smoothstep(0., .03 + fwidth(sr.y), sprinkle), smoothstep(90., 190., fd))); }`
    });
    groundMesh(scene, own, course, frosting, (x, z, c) => {   // 沿著路線一段一段換口味，左右也不一樣
      const f = ((z * .0042 + Math.sin(x * .011) * .55 + Math.sin(z * .013 + x * .006) * .35) % 4 + 4) % 4, i = Math.floor(f);
      c.copy(FLAVOURS[i]).lerp(FLAVOURS[(i + 1) % 4], THREE.MathUtils.smoothstep(f - i, .62, 1));
    });

    /* ---- 糖果與食物模型（沒有下載到時，下面程式產生的糖果會多放一些） ---- */
    const foods = world.store?.cache.get(CANDY_FOODS_ID), points = tracks.flatMap(t => t.points);
    const gap = (x, z) => { let d = Infinity; for (const p of points) if (Math.abs(p.z - z) < 130) d = Math.min(d, Math.hypot(p.x - x, p.z - z)); return d; };   // 離最近的軌道幾公尺（水平）
    let garden = null;
    if (foods) {
      const cake = course.bumps[0];
      garden = plantCandyFoods({ scene, own, course, model: foods, plants: world.store.cache.get(RIFT_PLANTS_ID), random, clock, gap, clear: (x, z, r) => !cake || Math.hypot(x - cake.x, z - cake.z) > cake.rx + r });
    }

    const lollies = [], canes = [], drops = [], cakes = [], cones = [];
    const clusters = Math.round(THREE.MathUtils.clamp(length / (foods ? 30 : 14), foods ? 45 : 90, foods ? 200 : 420));
    for (let k = 0; k < clusters; k++) {
      const p = along(random()), x0 = p.x + (random() < .5 ? -1 : 1) * between(28, 230), z0 = p.z + between(-60, 60), type = random(), n = 2 + Math.floor(random() * 5);
      for (let i = 0; i < n; i++) {
        const a = random() * TAU, r = random() * 14, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r, y = course.groundAt(x, z);
        if (type < .28) lollies.push({ x, y: y - .5, z, s: between(3, 9), ry: random() * TAU, rz: between(-.12, .12), colour: pick(BRIGHTS) });
        else if (type < .48) canes.push({ x, y: y - .5, z, s: between(2.5, 7), ry: random() * TAU, colour: pick(['#ff2848', '#ff2848', '#22b45a', '#ff6fb5']) });
        else if (type < .7) { const s = between(3, 14); drops.push({ x, y: y - s * .15, z, s, sy: s * between(.8, 1.2), ry: random() * TAU, colour: pick(BRIGHTS.slice(0, 6)) }); }
        else if (type < .86) cakes.push({ x, y: y - .2, z, s: between(2.5, 7), ry: random() * TAU, colour: pick(['#ffffff', '#ffe0f0', '#e0f4ff', '#fff0c8']) });
        else cones.push({ x, y: y - .3, z, s: between(2, 5), ry: random() * TAU, colour: '#ffffff' });
      }
    }
    const swirl = animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35 })), clock, '', {
      varying: 'varying vec3 vLolly;', vertex: 'vLolly = position;',
      body: `if (vLolly.y > 2.6) { vec2 lp = vLolly.xy - vec2(0., 2.9); float lr = length(lp); float la = atan(lp.y, lp.x);
        float sw = step(.5, fract(la / 6.2831853 * 3. + lr * 2.2 + clock * .15)); diffuseColor.rgb = mix(vec3(1.), diffuseColor.rgb, sw); }
        else diffuseColor.rgb = vec3(1., .97, .92);`
    });
    instanced(scene, lollipopGeometry(own), swirl, lollies, 'Lollipops');
    const caneMaterial = animate(own(new THREE.MeshStandardMaterial({ roughness: .3 })), clock, '', {
      varying: 'varying vec2 vCane;', vertex: 'vCane = uv;',
      body: 'diffuseColor.rgb = mix(vec3(1.), diffuseColor.rgb, step(.5, fract(vCane.x * 16. + vCane.y)));'
    });
    instanced(scene, caneGeometry(own), caneMaterial, canes, 'CandyCanes');
    const sugar = animate(own(new THREE.MeshStandardMaterial({ roughness: .45, transparent: true, opacity: .92 })), clock, '', {
      varying: 'varying vec3 vSugar;', vertex: 'vSugar = position * 9.;',
      body: 'totalEmissiveRadiance += diffuseColor.rgb * .28 + vec3(.6) * step(.985, fract(sin(dot(floor(vSugar), vec3(12.9898, 78.233, 37.719))) * 43758.5453));'
    });
    instanced(scene, own(new THREE.SphereGeometry(1, 18, 10, 0, TAU, 0, Math.PI / 2)), sugar, drops, 'Gumdrops');
    const iced = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }));
    instanced(scene, cupcakeGeometry(own), iced, cakes, 'Cupcakes');
    instanced(scene, iceCreamGeometry(own), iced, cones, 'IceCreams');

    /* ---- 甜甜圈拱門（礦車從中間穿過）與漂浮的包裝糖果 ---- */
    const rings = [], candies = [], q = {}, b = {}, dir = new THREE.Vector3(), mat = new THREE.Matrix4(), eye = new THREE.Vector3(), at = new THREE.Vector3();
    const cakeZ = along(.2).z, cakeReach = 150;
    for (const t of tracks) {
      for (let m = 90 + random() * 60; m < t.length - 60; m += between(100, 170)) {
        t.sample(t.start + m - 1.5, q); t.sample(t.start + m + 1.5, b);
        if (Math.abs(q.z - cakeZ) < cakeReach) continue;
        dir.set(b.x - q.x, b.y - q.y, b.z - q.z).normalize();
        at.set((q.x + b.x) / 2, (q.y + b.y) / 2 + 2, (q.z + b.z) / 2);
        mat.lookAt(eye.copy(at).add(dir), at, new THREE.Vector3(0, 1, 0));
        const quat = new THREE.Quaternion().setFromRotationMatrix(mat);
        rings.push({ x: at.x, y: at.y, z: at.z, q: quat, colour: pick(FROSTING) });
      }
    }
    instanced(scene, own(new THREE.TorusGeometry(8, 1.9, 14, 40)), animate(own(new THREE.MeshStandardMaterial({ roughness: .55 })), clock, '', {
      varying: 'varying vec3 vRing;', vertex: 'vRing = position;',
      body: `float ice = smoothstep(.9, .2, vRing.z + sin(atan(vRing.y, vRing.x) * 9.) * .35);
        vec3 dough = vec3(.86, .58, .3);
        vec3 cell = floor(vRing * 2.6);
        float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vec3 sprinkle = h > .86 ? clamp(abs(mod(h * 60. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.) : diffuseColor.rgb;
        diffuseColor.rgb = mix(dough, sprinkle, ice);`
    }), rings, 'DonutGates');
    const candyCount = Math.round(THREE.MathUtils.clamp(length / (foods ? 28 : 14), foods ? 30 : 60, foods ? 160 : 320));
    for (let k = 0; k < candyCount; k++) {
      const p = along(random()), side = random() < .5 ? -1 : 1, x = p.x + side * between(9, 55), z = p.z + between(-30, 30);
      if (gap(x, z) < 9) continue;   // 不能飄到車道上
      candies.push({ x, y: p.y + between(-10, 24), z, s: between(1, 2.6), ry: random() * TAU, rz: between(-.6, .6), colour: pick(BRIGHTS.slice(0, 6)) });
    }
    instanced(scene, wrappedCandyGeometry(own), animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, metalness: .15 })), clock,
      `float cp = float(gl_InstanceID) * 1.93; float ca = clock * (.8 + fract(cp) * .9) + cp;
       transformed.yz = mat2(cos(ca), -sin(ca), sin(ca), cos(ca)) * transformed.yz;
       transformed.y += sin(clock * .9 + cp) * .5;`, {
        varying: 'varying vec3 vWrap;', vertex: 'vWrap = position;',
        body: 'if (abs(vWrap.x) < 1.3) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), step(.5, fract(vWrap.x * 1.6 + atan(vWrap.z, vWrap.y) * .48)) * .85); totalEmissiveRadiance += diffuseColor.rgb * .18;'
      }), candies, 'WrappedCandies', false);

    return {
      palette: ['#ff7eb6', '#5fd4ff', '#ffc94a'],
      sky: { clock, pixelRatio, show, prepare: async () => {} },
      life: {
        ready: Promise.resolve(),
        reset() {},
        warmTextures() {},
        update(seconds, views) { garden?.plants?.follow(views); },
        dispose() {}
      }
    };
  }
};
