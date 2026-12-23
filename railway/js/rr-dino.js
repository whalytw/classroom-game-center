/* 礦車競速 — 「恐龍時代」異次元
   和「宇宙」一樣走漂浮軌道，只換掉天空與周圍的東西。全部用程式產生：
   - 暖色霧氣的天空、遠方冒煙噴岩漿的火山、往上飄的火星
   - 跟著軌道起伏的叢林地面：蕨類、蘇鐵、針葉樹、岩石、岩漿池
   - 地上走走停停的長頸龍、暴龍、三角龍、劍龍、棘龍、迅猛龍，成群盤旋的翼龍，伴飛的翼龍，站在軌道旁的巨大雷龍：
     模型與動作在 rr-dinosaurs.js；模型載不到時，改用這裡程式產生的長頸龍與翼龍
   - 巨型標誌物：巨大的恐龍骨骸，軌道從肋骨底下穿過，脖子和頭骨垂到一旁、尾巴拖在另一旁
   供 engine/rift-world.js 的 RaceRift({ environment: dinoEnvironment }) 使用。 */
import * as THREE from 'three';
import { TAU, UP, animate, merge, instanced, courseOf, groundMesh, landmarkSite, cameraParticles, Escorts } from './rr-rift-kit.js?v=rr33';
import { DinoHerds, PteroEscorts, brontoLandmark, flockLook, PTERO_ID, BRONTO_ID, SAUROPOD_ID, HERD_ID } from './rr-dinosaurs.js?v=rr33';

/* 每場換一種天色 */
const SKIES = [
  { top: '#e9a15a', mid: '#f7d49a', low: '#c98a5a', fog: '#e8c08a', sun: '#fff0c0' },   // 黃昏
  { top: '#8fb6c9', mid: '#e6e0b8', low: '#a6a079', fog: '#d6d3ae', sun: '#fffbe0' },   // 潮濕的午後
  { top: '#b0546a', mid: '#f19a6c', low: '#7a4a52', fog: '#d98a6e', sun: '#ffd3a0' },   // 火紅
  { top: '#6c6f7c', mid: '#b9aa98', low: '#5a4f4a', fog: '#a89a8a', sun: '#ffcf9a' }    // 火山灰
];
const LEAF = ['#4f8a2f', '#6a9a34', '#3f7a3a', '#7fa83c', '#5c8f45'];
export const DINO = ['#7d8f5a', '#8a7a58', '#6f8a7a', '#9a8460', '#6c7d4a', '#8f6f52'];
const BONE = '#e6d8b8';

/* ---------- 形狀 ---------- */
/* 一叢葉子：n 片羽狀葉從中心往外斜，葉形在 fragment 裡挖出來 */
function crownGeometry(own, n, tilt, length = 1, droop = .35) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(.42 * length, length, 1, 5).translate(0, length / 2, 0);
    const p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) { const v = p.getY(k) / length; p.setZ(k, -v * v * droop * length); }
    g.rotateX(tilt + (i % 2) * .12).rotateY(i / n * TAU + (i % 3) * .2);
    parts.push(g);
  }
  return merge(parts, own);
}
const FROND = {
  varying: 'varying vec2 vFrond;', vertex: 'vFrond = uv;',
  body: `float fw = .5 * sin(vFrond.y * 3.14159) * (.55 + .45 * step(.35, fract(vFrond.y * 15.)));
    if (abs(vFrond.x - .5) > fw) discard;
    diffuseColor.rgb *= .75 + .35 * vFrond.y;`
};
const SWAY = 'vec3 io = vec3(instanceMatrix[3]); float sw = sin(clock * 1.2 + io.x * .07 + io.z * .05); transformed.x += sw * .05 * position.y * position.y; transformed.z += cos(clock * .9 + io.z * .06) * .03 * position.y * position.y;';

function sauropodGeometry(own) {
  const parts = [new THREE.IcosahedronGeometry(1, 2).scale(3.2, 2.8, 5.5).translate(0, 8, 0)];
  for (const [x, z] of [[2, 3.2], [-2, 3.2], [2, -3.2], [-2, -3.2]]) parts.push(new THREE.CylinderGeometry(.95, .8, 7, 7).translate(x, 3.5, z));
  const neck = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 9.5, 4.2), new THREE.Vector3(0, 13.5, 7.5), new THREE.Vector3(0, 17.5, 10.5), new THREE.Vector3(0, 19, 12.4)]);
  for (let i = 0; i <= 9; i++) { const p = neck.getPoint(i / 9); parts.push(new THREE.IcosahedronGeometry(1.7 - i * .1, 1).translate(p.x, p.y, p.z)); }
  parts.push(new THREE.IcosahedronGeometry(1, 1).scale(.95, .8, 1.6).translate(0, 19.4, 13.6));
  const tail = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 8.6, -5), new THREE.Vector3(0, 7, -11), new THREE.Vector3(0, 4.5, -17), new THREE.Vector3(.5, 3, -23)]);
  for (let i = 0; i <= 13; i++) { const p = tail.getPoint(i / 13); parts.push(new THREE.IcosahedronGeometry(1.9 - i * .12, 1).translate(p.x, p.y, p.z)); }
  const g = merge(parts, own);
  const p = g.getAttribute('position'), colour = [];
  for (let i = 0; i < p.count; i++) { const belly = THREE.MathUtils.smoothstep(8 - p.getY(i), 0, 2.4) * (Math.abs(p.getZ(i)) < 6 ? 1 : 0); const v = .8 + .2 * belly; colour.push(v, v, v * .95); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  return g;
}
function pterosaurGeometry(own) {
  const parts = [new THREE.IcosahedronGeometry(1, 1).scale(.32, .3, 1.05),
    new THREE.ConeGeometry(.2, 1.5, 6).rotateX(Math.PI / 2).translate(0, .1, 1.55),
    new THREE.ConeGeometry(.16, 1, 4).rotateX(-Math.PI / 2 - .5).translate(0, .45, .6)];
  const wing = side => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .55, side * 1.7, .12, .2, 0, 0, -.55, side * 1.7, .12, .2, side * 3.4, 0, -.4, 0, 0, -.55], 3));
    g.computeVertexNormals();
    return g;
  };
  return merge([...parts, wing(1), wing(-1)], own, ['#ffffff', '#f0d890', '#c8644a', '#ffffff', '#ffffff']);
}
/* 會動的生物：[形狀, 材質]。遊戲場景與檢視工具的生物圖鑑共用 */
export const DINO_LIFE = {
  giant: own => [sauropodGeometry(own), own(new THREE.MeshStandardMaterial({ vertexColors: true, color: '#8fae6b', roughness: .8, flatShading: true }))],   // 主題大事件：把頭伸到軌道上方的巨大長頸龍
  sauropod: (own, clock) => [sauropodGeometry(own), animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, flatShading: true })), clock,
      `float did = float(gl_InstanceID) * 1.3; float gait = clock * 1.7 + did;
       if (position.y < 4.6) { float leg = sign(position.x) * sign(position.z); transformed.z += sin(gait + (leg > 0. ? 0. : 3.14159)) * (4.6 - position.y) * .22; }
       if (position.z > 4.) { float nk = (position.z - 4.) / 9.5; transformed.x += sin(clock * .6 + did * 2.) * nk * nk * 1.8; transformed.y += sin(clock * 1.7 + did) * nk * .3; }
       if (position.z < -5.) { float tk = (-5. - position.z) / 18.; transformed.x += sin(clock * 1.1 + did) * tk * tk * 2.4; }
       transformed.y += abs(sin(gait)) * .18;`)],
  pterosaur: (own, clock) => [pterosaurGeometry(own), animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide, flatShading: true })), clock,
    'float pp = float(gl_InstanceID) * 1.71; transformed.y += sin(clock * 5.2 + pp) * abs(position.x) * .38;')]
};
function conifer(own) {
  const parts = [new THREE.CylinderGeometry(.25, .4, 3, 6).translate(0, 1.5, 0)];
  for (let i = 0; i < 4; i++) parts.push(new THREE.ConeGeometry(2.2 - i * .45, 3, 8).translate(0, 3 + i * 1.9, 0));
  return merge(parts, own, ['#6a4a30', '#ffffff', '#ffffff', '#ffffff', '#ffffff']);
}
function skullGeometry(own) {
  const parts = [new THREE.IcosahedronGeometry(1, 1).scale(4.6, 4, 5.6).translate(0, 4.4, 0),
    new THREE.CylinderGeometry(2.1, 3.5, 9.5, 7).rotateX(Math.PI / 2).translate(0, 3.2, -7.6),
    new THREE.BoxGeometry(5, 1.2, 10.5).rotateX(.22).translate(0, .4, -6.6),
    new THREE.SphereGeometry(1.35, 8, 6).translate(2.75, 5.4, -1.6), new THREE.SphereGeometry(1.35, 8, 6).translate(-2.75, 5.4, -1.6),
    new THREE.SphereGeometry(.7, 6, 4).translate(1.1, 4, -12.2), new THREE.SphereGeometry(.7, 6, 4).translate(-1.1, 4, -12.2)];
  const colours = [BONE, BONE, BONE, '#2b2018', '#2b2018', '#3a2a20', '#3a2a20'];
  for (const side of [-1, 1]) for (let i = 0; i < 8; i++) { parts.push(new THREE.ConeGeometry(.36, 1.5, 5).rotateX(Math.PI).translate(side * 2.3 * (1 - i * .04), 1.2, -3.6 - i * 1.05)); colours.push('#fff6e0'); }
  return merge(parts, own, colours);
}

/* ---------- 巨型標誌物：恐龍骨骸（軌道從肋骨底下穿過） ---------- */
function giantSkeleton(scene, own, course, random) {
  const between = (a, b) => a + (b - a) * random();
  const site = landmarkSite(course, .2, 160);
  const C = site.centre, side = random() < .5 ? -1 : 1;
  const z0 = C.z - 40, z1 = C.z + 40;
  const ribs = [], spine = [];
  for (let z = z0; z <= z1 + .1; z += 8) {
    const near = site.paths.map(path => path.reduce((a, p) => Math.abs(p.z - z) < Math.abs(a.z - z) ? p : a));
    const xs = near.map(p => p.x), cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    let hw = (Math.max(...xs) - Math.min(...xs)) / 2 + 24, pts = [];
    // 拱要高過每條軌道（車頂再留 9 公尺）；再用真正的行車路徑檢查，太近就把拱加寬
    for (let tries = 0; tries < 12; tries++) {
      const base = Math.min(course.groundAt(cx - hw, z), course.groundAt(cx + hw, z)) - 3;
      let H = 0;
      for (const p of near) { const dx = (p.x - cx) / hw; H = Math.max(H, (p.y + 9 - base) / Math.sqrt(Math.max(.08, 1 - dx * dx))); }
      H *= 1.04 + .1 * (1 - Math.abs(z - C.z) / 40);
      pts = [];
      for (let i = 0; i <= 18; i++) { const t = i / 18 * Math.PI; pts.push(new THREE.Vector3(cx - Math.cos(t) * hw, base + Math.sin(t) * H, z - Math.sin(t) * 3)); }
      if (!new THREE.CatmullRomCurve3(pts).getPoints(90).some(q => site.clear(q, 7.5))) break;
      hw += 8;
    }
    const curve = new THREE.CatmullRomCurve3(pts), tube = new THREE.TubeGeometry(curve, 48, 1.7, 8);
    // 肋骨兩端（插進地裡的地方）細一點
    const p = tube.getAttribute('position'), centres = Array.from({ length: 49 }, (_, j) => curve.getPointAt(j / 48));
    for (let i = 0; i < p.count; i++) {
      const j = Math.floor(i / 9), thin = .55 + .45 * Math.sin(j / 48 * Math.PI), c = centres[j];
      p.setXYZ(i, c.x + (p.getX(i) - c.x) * thin, c.y + (p.getY(i) - c.y) * thin, c.z + (p.getZ(i) - c.z) * thin);
    }
    tube.computeVertexNormals();
    ribs.push(tube);
    spine.push(pts[9].clone().add(new THREE.Vector3(0, 1.5, 0)));
  }
  const bone = own(new THREE.MeshStandardMaterial({ color: BONE, roughness: .85 }));
  const ribMesh = new THREE.Mesh(merge(ribs, own), bone);
  ribMesh.name = 'Ribcage';
  scene.add(ribMesh);

  // 脊椎：背上一節一節，往前接脖子垂到一邊的頭骨，往後接尾巴拖到另一邊
  const vertebrae = [], spikes = [];
  const chain = (curve, count, from, to, spike) => {
    for (let i = 0; i <= count; i++) {
      const t = i / count, p = curve.getPoint(t), s = THREE.MathUtils.lerp(from, to, t);
      if (site.clear(p, 6 + s)) continue;
      const tan = curve.getTangent(t);
      vertebrae.push({ x: p.x, y: p.y, z: p.z, s, sz: s * 1.3, ry: Math.atan2(tan.x, tan.z), rx: -Math.asin(THREE.MathUtils.clamp(tan.y, -1, 1)), order: 'YXZ' });
      if (spike) spikes.push({ x: p.x, y: p.y + s * .8, z: p.z, s: s * .55, sy: s * 2.4, colour: BONE });
    }
  };
  chain(new THREE.CatmullRomCurve3(spine), 40, 2.6, 2.6, true);
  const front = spine[0], back = spine[spine.length - 1];
  const skullAt = new THREE.Vector3(C.x + side * (site.spreadX / 2 + 70), 0, z0 - 60);
  skullAt.y = course.groundAt(skullAt.x, skullAt.z) + 1;
  chain(new THREE.CatmullRomCurve3([front, front.clone().add(new THREE.Vector3(side * 8, 6, -14)), new THREE.Vector3((front.x + skullAt.x) / 2, (front.y + skullAt.y) / 2 + 8, (front.z + skullAt.z) / 2), skullAt.clone().add(new THREE.Vector3(0, 6, 6))]), 34, 2.4, 1.5, false);
  const tailEnd = new THREE.Vector3(C.x - side * (site.spreadX / 2 + 60), 0, z1 + 90);
  tailEnd.y = course.groundAt(tailEnd.x, tailEnd.z) + .5;
  chain(new THREE.CatmullRomCurve3([back, back.clone().add(new THREE.Vector3(0, 2, 16)), new THREE.Vector3((back.x + tailEnd.x) / 2, (back.y + tailEnd.y) / 2 + 4, (back.z + tailEnd.z) / 2), tailEnd]), 46, 2.4, .5, true);
  instanced(scene, own(new THREE.IcosahedronGeometry(1, 1).scale(1, .85, 1)), bone, vertebrae.map(v => ({ ...v, colour: BONE })), 'Vertebrae');
  instanced(scene, own(new THREE.ConeGeometry(1, 1, 5).translate(0, .5, 0)), bone, spikes, 'BoneSpikes');
  // 頭骨面向軌道
  const d = new THREE.Vector3(C.x - skullAt.x, 0, z0 - 10 - skullAt.z).normalize();
  instanced(scene, skullGeometry(own), own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })),
    [{ x: skullAt.x, y: skullAt.y, z: skullAt.z, s: 2.2, ry: Math.atan2(-d.x, -d.z), rz: side * .12 }], 'Skull');
  // 散落的骨頭與挖掘區的石頭
  const scraps = [];
  for (let i = 0; i < 40; i++) {
    const a = random() * TAU, r = between(20, 90), x = C.x + Math.cos(a) * (site.spreadX / 2 + r), z = C.z + Math.sin(a) * 90;
    scraps.push({ x, y: course.groundAt(x, z) + .4, z, sx: between(.6, 1.2), sy: between(.6, 1.2), sz: between(4, 9), ry: random() * TAU, rz: between(-.3, .3), colour: BONE });
  }
  instanced(scene, own(new THREE.CapsuleGeometry(.5, 1, 3, 6).rotateX(Math.PI / 2)), own(new THREE.MeshStandardMaterial({ roughness: .9 })), scraps, 'ScatteredBones');
}

export const dinoEnvironment = {
  build({ scene, tracks, own, random, world }) {
    const clock = { value: 0 }, cache = world?.store?.cache ?? new Map();
    const pick = list => list[Math.floor(random() * list.length)];
    const between = (a, b) => a + (b - a) * random();
    const course = courseOf(tracks, 40);
    const { along, length, maxY } = course;

    /* ---- 天空、光 ---- */
    const sky = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() } };
    scene.background = new THREE.Color();
    scene.fog = new THREE.Fog('#e8c08a', 120, 900);
    scene.environmentIntensity = .45;
    scene.add(new THREE.HemisphereLight('#fff1d6', '#6a5a3a', 1.9));
    const sun = new THREE.DirectionalLight('#ffe2b0', 2.1);
    sun.position.set(70, 60, 110);
    scene.add(sun);
    const show = name => {
      let h = 7;
      for (const ch of String(name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const w = SKIES[h % SKIES.length];
      sky.top.value.set(w.top); sky.mid.value.set(w.mid); sky.low.value.set(w.low); sky.sun.value.set(w.sun);
      scene.fog.color.set(w.fog); scene.background.set(w.mid);
    };
    show('');
    const dome = new THREE.Mesh(own(new THREE.SphereGeometry(5200, 32, 16)), own(new THREE.ShaderMaterial({
      uniforms: { clock, top: sky.top, mid: sky.mid, low: sky.low, sunColour: sky.sun },
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      vertexShader: `varying vec3 vDir;
        void main() { vec4 w = modelMatrix * vec4(position, 1.); vDir = normalize(w.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float clock; uniform vec3 top, mid, low, sunColour; varying vec3 vDir;
        void main() {
          float y = vDir.y;
          vec3 c = y > 0. ? mix(mid, top, smoothstep(0., .6, y)) : mix(mid, low, smoothstep(0., .3, -y));
          vec3 sunDir = normalize(vec3(.55, .2, .8));
          float d = max(dot(vDir, sunDir), 0.);
          c = mix(c, sunColour, smoothstep(.9975, .999, d)) + sunColour * (pow(d, 14.) * .35 + pow(d, 3.) * .1);
          // 地平線上的霧帶
          c = mix(c, mid * 1.05, exp(-abs(y) * 14.) * .5);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`
    })));
    dome.name = 'DinoSky';
    dome.position.z = length / 2;
    dome.renderOrder = -100;
    dome.frustumCulled = false;
    scene.add(dome);

    /* ---- 巨型標誌物 ---- */
    giantSkeleton(scene, own, course, random);
    const bronto = cache.get(BRONTO_ID) ? brontoLandmark(scene, own, course, cache.get(BRONTO_ID)) : null;   // 先放，地面才會在牠腳下墊平

    /* ---- 遠方的火山（會噴煙、山坡上有岩漿流） ---- */
    const volcanoes = [], craters = [], smoke = [];
    [.12, .45, .8].forEach((u, k) => {
      const p = along(u + between(-.05, .05)), s = k % 2 ? 1 : -1;
      const x = p.x + s * between(420, 650), z = p.z + between(-120, 120), R = between(230, 320), H = between(210, 300);
      const y = course.groundAt(x, z) - 15;
      volcanoes.push({ x, y, z, sx: R, sy: H, sz: R, ry: random() * TAU, colour: '#6b5446' });
      craters.push({ x, y: y + H - .5, z, s: R, colour: '#ffffff' });
      for (let i = 0; i < 16; i++) smoke.push({ x, y: y + H, z, s: R * .13, colour: pick(['#7a6f6a', '#8c8580', '#5f5652']) });
    });
    const cone = own(new THREE.CylinderGeometry(.16, 1, 1, 48, 14, true));
    { const p = cone.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + .1 * Math.sin(a * 7 + y * 9) + .06 * Math.sin(a * 17 - y * 23);
        p.setXYZ(i, x * k, y + .5, z * k);
      }
      cone.computeVertexNormals(); }
    instanced(scene, cone, animate(own(new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true })), clock, '', {
      varying: 'varying vec3 vVol;', vertex: 'vVol = position;',
      body: `float va = atan(vVol.z, vVol.x);
        float lava = smoothstep(.9, 1., sin(va * 11. + sin(vVol.y * 13.) * 1.4)) * smoothstep(.3, 1., vVol.y);
        totalEmissiveRadiance += vec3(1., .3, .04) * lava * (1.8 + .7 * sin(clock * 1.4 + va * 3.));
        diffuseColor.rgb *= mix(.55, 1., smoothstep(.2, .9, vVol.y));`
    }), volcanoes, 'Volcanoes', false);
    instanced(scene, own(new THREE.CircleGeometry(.16, 24).rotateX(-Math.PI / 2)), animate(own(new THREE.MeshBasicMaterial({ color: '#ff6a1a', toneMapped: false })), clock, ''), craters, 'Craters', false);
    instanced(scene, own(new THREE.IcosahedronGeometry(1, 1)), animate(own(new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, opacity: .6, depthWrite: false, flatShading: true })), clock,
      `float sp = float(gl_InstanceID) * .618; float st = fract(clock * .025 + sp);
       transformed *= 1. + st * 2.6; transformed.y += st * 14.; transformed.x += st * st * 7.;`), smoke, 'VolcanoSmoke', false);

    // 往上飄的火星
    const pixelRatio = { value: 1 };
    cameraParticles(scene, own, random, {
      count: 900, box: 140, clock, pixelRatio, sizes: [12, 42], colours: ['#ff7a1a', '#ffb347', '#ffd36b'],
      vertexMotion: 'p.y += clock * (1. + seed * 2.2); p.x += sin(clock * .8 + seed * 40.) * 2.;',
      fragment: 'if (r > 1.) discard; gl_FragColor = vec4(vTint * 1.5, exp(-3.5 * r * r) * vFade * (.55 + .45 * sin(vSeed * 90. + vSeed)));'
    });

    /* ---- 地面 ---- */
    const grassA = new THREE.Color('#6f8f3a'), grassB = new THREE.Color('#8a7a4a'), mud = new THREE.Color('#5d4a36');
    groundMesh(scene, own, course, own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true })), (x, z, c) => {
      c.copy(grassA).lerp(grassB, .5 + .5 * Math.sin(x * .02 + Math.cos(z * .013) * 2));
      c.lerp(mud, Math.max(0, Math.sin(x * .011 - z * .017)) * .5);
    });

    const ferns = [], palms = [], crowns = [], pines = [], rocks = [], pools = [];
    const clusters = Math.round(THREE.MathUtils.clamp(length / 10, 120, 600));
    for (let k = 0; k < clusters; k++) {
      const p = along(random()), x0 = p.x + (random() < .5 ? -1 : 1) * between(12, 240), z0 = p.z + between(-60, 60), type = random(), n = 2 + Math.floor(random() * 6);
      for (let i = 0; i < n; i++) {
        const a = random() * TAU, r = random() * 12, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r, y = course.groundAt(x, z);
        if (type < .4) ferns.push({ x, y: y - .2, z, s: between(2, 5), ry: random() * TAU, colour: pick(LEAF) });
        else if (type < .65) { const h = between(5, 14), lean = between(-.12, .12); palms.push({ x, y: y - .3, z, sx: 1, sy: h, sz: 1, rz: lean, colour: '#7a5a3a' }); crowns.push({ x: x - Math.sin(lean) * h, y: y + h * Math.cos(lean) - .5, z, s: between(4, 6.5), ry: random() * TAU, colour: pick(LEAF) }); }
        else if (type < .85) pines.push({ x, y: y - .3, z, s: between(1.6, 3.4), sy: between(2, 4.2), ry: random() * TAU, colour: pick(['#2f5a32', '#3a6a3a', '#2a4f3a']) });
        else if (type < .97) rocks.push({ x, y: y - .8, z, sx: between(2, 8), sy: between(1.2, 5), sz: between(2, 7), ry: random() * TAU, colour: pick(['#6f645a', '#7d7064', '#5a524c']) });
        else if (i === 0) pools.push({ x, y: y + .15, z, s: between(5, 12), ry: random() * TAU, colour: '#ffffff' });
      }
    }
    const frondMaterial = animate(own(new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide })), clock, SWAY, FROND);
    instanced(scene, crownGeometry(own, 9, .95, 1, .3), frondMaterial, ferns, 'Ferns');
    instanced(scene, own(new THREE.CylinderGeometry(.32, .5, 1, 7, 6).translate(0, .5, 0)), animate(own(new THREE.MeshStandardMaterial({ roughness: .9 })), clock, '', {
      varying: 'varying float vRing;', vertex: 'vRing = position.y;', body: 'diffuseColor.rgb *= .75 + .25 * step(.5, fract(vRing * 9.));'
    }), palms, 'CycadTrunks');
    instanced(scene, crownGeometry(own, 11, 1.25, 1, .55), frondMaterial, crowns, 'CycadCrowns');
    instanced(scene, conifer(own), own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true })), pines, 'Conifers');
    instanced(scene, own(new THREE.IcosahedronGeometry(1, 0)), own(new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true })), rocks, 'Rocks');
    instanced(scene, own(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2)), animate(own(new THREE.MeshBasicMaterial({ color: '#ff5a10', toneMapped: false })), clock, '', null), pools, 'LavaPools');

    /* ---- 地上的恐龍 ---- */
    const herds = new DinoHerds({ scene, own, course, random, clock, cache, avoid: bronto ? [{ x: bronto.site.x, z: bronto.site.z, r: 7 * bronto.site.S }] : [] });
    /* 長頸龍模型載不到時的代替品：在軌道旁的地上繞圈慢慢走 */
    const herdCount = cache.get(SAUROPOD_ID) ? 0 : Math.round(THREE.MathUtils.clamp(length / 380, 5, 16));
    const herd = Array.from({ length: herdCount }, (_, k) => {
      const p = along((k + .2 + .6 * random()) / herdCount), s = random() < .5 ? -1 : 1;
      return { centre: new THREE.Vector3(p.x + s * between(70, 230), 0, p.z + between(-40, 40)), radius: between(40, 110), speed: between(1.2, 1.9) * (random() < .5 ? -1 : 1), phase: random() * TAU, scale: between(.8, 1.35) };
    });
    const sauropods = new THREE.InstancedMesh(...DINO_LIFE.sauropod(own, clock), Math.max(1, herd.length));
    sauropods.count = herd.length;
    sauropods.name = 'Sauropods';
    sauropods.frustumCulled = false;
    { const c = new THREE.Color(); herd.forEach((d, i) => sauropods.setColorAt(i, c.set(pick(DINO)))); }
    scene.add(sauropods);

    /* ---- 翼龍：成群盤旋，另外每台車旁邊兩隻伴飛 ---- */
    const flockModel = cache.get(HERD_ID), [pteroGeometry, pteroMaterial] = flockModel ? flockLook(flockModel, own, clock)[0] : DINO_LIFE.pterosaur(own, clock);
    const flockCount = Math.round(THREE.MathUtils.clamp(length / 500, 4, 12)), perFlock = 6;
    const flocks = Array.from({ length: flockCount }, (_, k) => {
      const p = along((k + .3 + .4 * random()) / flockCount), s = random() < .5 ? -1 : 1;
      return { centre: new THREE.Vector3(p.x + s * between(30, 120), maxY + between(10, 60), p.z), radius: between(30, 70), speed: between(.12, .2) * (random() < .5 ? -1 : 1), phase: random() * TAU,
        birds: Array.from({ length: perFlock }, () => ({ offset: new THREE.Vector3(between(-8, 8), between(-3, 3), between(-8, 8)), wobble: random() * TAU, scale: between(1.4, 2.2) })) };
    });
    const pteros = new THREE.InstancedMesh(pteroGeometry, pteroMaterial, flockCount * perFlock);
    pteros.name = 'Pterosaurs';
    pteros.frustumCulled = false;
    { const c = new THREE.Color(); for (let i = 0; i < pteros.count; i++) pteros.setColorAt(i, c.set(pick(flockModel ? ['#ffffff', '#ffe2c8', '#e0ecf0', '#ffd0b8'] : ['#b9785a', '#a8845e', '#8f6a58', '#c08a5a']))); }
    scene.add(pteros);
    const wingmen = cache.get(PTERO_ID) ? new PteroEscorts(scene, cache.get(PTERO_ID), own) : null;
    const escorts = wingmen ? null : new Escorts(scene, pteroGeometry, pteroMaterial,
      [{ side: -9, up: 5, ahead: 4, ph: 0, scale: 1.7, colour: '#c08a5a' }, { side: 10, up: 7, ahead: -3, ph: 2.1, scale: 1.9, colour: '#b9785a' }], 'PterosaurEscorts');

    /* ---- 每格畫面 ---- */
    const m = new THREE.Matrix4(), eye = new THREE.Vector3(), at = new THREE.Vector3(), dir = new THREE.Vector3(), spot = new THREE.Vector3(), size = new THREE.Vector3();
    const place = (mesh, i, position, heading, scale) => {
      m.identity();
      m.lookAt(eye.copy(position).add(heading), position, UP);
      m.scale(size.setScalar(scale));
      m.setPosition(position);
      mesh.setMatrixAt(i, m);
    };
    function update(seconds, views) {
      herd.forEach((d, i) => {
        const a = seconds * d.speed / d.radius + d.phase;
        at.set(d.centre.x + d.radius * Math.cos(a), 0, d.centre.z + d.radius * Math.sin(a));
        at.y = course.groundAt(at.x, at.z) - .3;
        dir.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(Math.sign(d.speed));
        place(sauropods, i, at, dir, d.scale);
      });
      sauropods.instanceMatrix.needsUpdate = true;
      herds.update(seconds, views); bronto?.update(seconds, views); wingmen?.update(seconds, views);
      let i = 0;
      for (const f of flocks) {
        const a = seconds * f.speed + f.phase;
        at.set(f.centre.x + f.radius * Math.cos(a), f.centre.y + 6 * Math.sin(a * 2), f.centre.z + f.radius * Math.sin(a));
        dir.set(-Math.sin(a), .2 * Math.cos(a * 2), Math.cos(a)).multiplyScalar(Math.sign(f.speed)).normalize();
        for (const b of f.birds) place(pteros, i++, spot.copy(at).add(b.offset).add(eye.set(0, Math.sin(seconds + b.wobble), 0)), dir, b.scale);
      }
      pteros.instanceMatrix.needsUpdate = true;
      escorts?.update(seconds, views, (e, t) => ({ side: e.side + 1.5 * Math.sin(t * .4 + e.ph), up: e.up + 1.8 * Math.sin(t * .9 + e.ph), ahead: e.ahead + 4 * Math.sin(t * .3 + e.ph), pitch: .15 * Math.cos(t * .9 + e.ph) }));
    }
    update(0, []);

    return {
      palette: ['#ffb347', '#8fd16a', '#e86a4a'],
      sky: { clock, pixelRatio, show, prepare: async () => {} },
      life: {
        giant: bronto, herds,
        ready: Promise.resolve(),
        reset() {},
        warmTextures() {},
        update(seconds, views, reducedMotion) { update(reducedMotion ? seconds * .3 : seconds, views); },
        dispose() {}
      }
    };
  }
};
