/* 礦車競速 — 「恐龍時代」異次元
   軌道鋪在山谷的地面上（rr-dino-land.js 改鋪軌道，並產生地面、山與火山），恐龍就在軌道旁邊走動：
   - 暖色霧氣的天空、遠方冒煙的火山、往上飄的火星
   - 蕨類、蘇鐵、針葉樹、岩石、岩漿池（都離軌道夠遠，車子和鏡頭不會撞到）
   - 走走停停的長頸龍、暴龍、三角龍、劍龍、棘龍、迅猛龍，成群盤旋的翼龍，伴飛的翼龍，站在軌道旁的巨大雷龍：
     模型與動作在 rr-dinosaurs.js；模型載不到時，改用這裡程式產生的長頸龍與翼龍
   - 巨型標誌物：巨大的恐龍骨骸，軌道從肋骨底下穿過，脖子和頭骨垂到一旁、尾巴拖在另一旁
   - 霸王龍追車在 rr-trex-chase.js
   供 engine/rift-world.js 的 RaceRift({ environment: dinoEnvironment }) 使用。 */
import * as THREE from 'three';
import { TAU, UP, animate, merge, instanced, landmarkSite, cameraParticles, Escorts } from './rr-rift-kit.js?v=rr37';
import { DinoHerds, PteroEscorts, brontoLandmark, flockLook, blobShadows, ringDistance, chaseAt, PTERO_ID, BRONTO_ID, SAUROPOD_ID, HERD_ID } from './rr-dinosaurs.js?v=rr37';
import { PlantPool, RIFT_PLANTS_ID } from './rr-plants.js?v=rr37';
import { visitPlan, companionAt } from './rr-companions.js?v=rr37';
import { layDinoTracks, buildLand, earthMaterial, puffs } from './rr-dino-land.js?v=rr37';

/* 每場換一種天色 */
const SKIES = [
  { top: '#e9a15a', mid: '#f7d49a', low: '#c98a5a', fog: '#e8c08a', sun: '#fff0c0' },   // 黃昏
  { top: '#8fb6c9', mid: '#e6e0b8', low: '#a6a079', fog: '#d6d3ae', sun: '#fffbe0' },   // 潮濕的午後
  { top: '#b0546a', mid: '#f19a6c', low: '#7a4a52', fog: '#d98a6e', sun: '#ffd3a0' },   // 火紅
  { top: '#6c6f7c', mid: '#b9aa98', low: '#5a4f4a', fog: '#a89a8a', sun: '#ffcf9a' }    // 火山灰
];
const LEAF = ['#4f8a2f', '#6a9a34', '#3f7a3a', '#7fa83c', '#5c8f45'];
const GRASS = ['#8fae3f', '#a6b04c', '#7c9c3a', '#b8ab55', '#6f9440'];
export const DINO = ['#7d8f5a', '#8a7a58', '#6f8a7a', '#9a8460', '#6c7d4a', '#8f6f52'];
const BONE = '#e6d8b8';

/* ---------- 形狀 ---------- */
/* 一叢葉子：n 片羽狀葉從中心往外斜，葉形在 fragment 裡挖出來 */
function crownGeometry(own, n, tilt, length = 1, droop = .35, cuts = 5, wide = .42) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(wide * length, length, 1, cuts).translate(0, length / 2, 0);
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
/* 針葉樹：一根樹幹，由下往上一圈比一圈小的羽狀枝葉（uv 給葉形用；樹幹的 uv 固定在葉子中央，不會被挖掉） */
function conifer(own) {
  const parts = [new THREE.CylinderGeometry(.1, .34, 9.4, 7, 1, true).translate(0, 4.7, 0)], colours = ['#c79a72'], uv = parts[0].getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, .5, .55);
  for (let i = 0; i < 7; i++) {
    const k = i / 6, n = 8 - Math.round(k * 2), len = 3.1 - 2.2 * k;
    for (let j = 0; j < n; j++) {
      const g = new THREE.PlaneGeometry(.5 * len, len, 1, 2).translate(0, len / 2, 0), p = g.getAttribute('position');
      for (let q = 0; q < p.count; q++) { const v = p.getY(q) / len; p.setZ(q, -v * v * .34 * len); }
      parts.push(g.rotateX(1.18 - .55 * k).rotateY(j / n * TAU + i * .7).translate(0, 2.3 + i * 1.12, 0)); colours.push(i % 2 ? '#ffffff' : '#dfe8d4');
    }
  }
  return merge(parts, own, colours);
}
/* 石頭：把球壓得凹凸不平，表面平滑（質感用貼圖） */
function boulder(own) {
  const g = own(new THREE.SphereGeometry(1, 18, 12)), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .86 + .13 * Math.sin(x * 3.1 + z * 2.3 + 1) + .11 * Math.sin(y * 4.3 - x * 2.7) + .07 * Math.sin(z * 6.1 + y * 5.2);
    p.setXYZ(i, x * k, Math.min(y * k, .82 + .05 * x), z * k);
  }
  g.computeVertexNormals(); return g;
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
    let hw = (Math.max(...xs) - Math.min(...xs)) / 2 + 14, pts = [];
    // 拱要高過每條軌道（車頂再留 9 公尺）；再用真正的行車路徑檢查，太近就把拱加寬
    for (let tries = 0; tries < 12; tries++) {
      const base = Math.min(course.groundAt(cx - hw, z), course.groundAt(cx + hw, z)) - 3;
      let H = 0;
      for (const p of near) { const dx = (p.x - cx) / hw; H = Math.max(H, (p.y + 9 - base) / Math.sqrt(Math.max(.08, 1 - dx * dx))); }
      H = Math.max(H, hw * .8) * (1.04 + .1 * (1 - Math.abs(z - C.z) / 40));
      pts = [];
      for (let i = 0; i <= 18; i++) { const t = i / 18 * Math.PI; pts.push(new THREE.Vector3(cx - Math.cos(t) * hw, base + Math.sin(t) * H, z - Math.sin(t) * 3)); }
      if (!new THREE.CatmullRomCurve3(pts).getPoints(90).some(q => site.clear(q, 7.5))) break;
      hw += 5;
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
  const beside = (x, z, dir, room) => { while (course.toLane(x, z) < room) x += dir * 3; return x; };   // 不要擋到軌道
  const skullAt = new THREE.Vector3(beside(C.x + side * (site.spreadX / 2 + 30), z0 - 46, side, 37), 0, z0 - 46);
  skullAt.y = course.groundAt(skullAt.x, skullAt.z) + 1;
  chain(new THREE.CatmullRomCurve3([front, front.clone().add(new THREE.Vector3(side * 8, 6, -14)), new THREE.Vector3((front.x + skullAt.x) / 2, (front.y + skullAt.y) / 2 + 8, (front.z + skullAt.z) / 2), skullAt.clone().add(new THREE.Vector3(0, 6, 6))]), 34, 2.4, 1.5, false);
  const tailEnd = new THREE.Vector3(beside(C.x - side * (site.spreadX / 2 + 38), z1 + 90, -side, 22), 0, z1 + 90);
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
    const a = random() * TAU, r = between(12, 60), x = C.x + Math.cos(a) * (site.spreadX / 2 + r), z = C.z + Math.sin(a) * 90;
    if (course.toLane(x, z) < 8) continue;
    scraps.push({ x, y: course.groundAt(x, z) + .3, z, sx: between(.6, 1.2), sy: between(.6, 1.2), sz: between(4, 9), ry: random() * TAU, rz: between(-.3, .3), colour: BONE });
  }
  instanced(scene, own(new THREE.CapsuleGeometry(.5, 1, 3, 6).rotateX(Math.PI / 2)), own(new THREE.MeshStandardMaterial({ roughness: .9 })), scraps, 'ScatteredBones');
}

export const dinoEnvironment = {
  build({ scene, tracks, own, random, world }) {
    const clock = { value: 0 }, cache = world?.store?.cache ?? new Map();
    const pick = list => list[Math.floor(random() * list.length)];
    const between = (a, b) => a + (b - a) * random();
    const course = layDinoTracks(tracks, random);   // 會把三條軌道改鋪到地面上，所以要最先做
    const { along, length } = course;
    scene.userData.land = course;   // 霸王龍追車要知道地面的高度（rr-trex-chase.js）

    /* ---- 天空、光 ---- */
    const sky = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() } };
    scene.background = new THREE.Color();
    scene.fog = new THREE.Fog('#e8c08a', 150, 1250);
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

    /* ---- 火山（先決定位置，地形會讓開） ---- */
    const peaks = Math.round(THREE.MathUtils.clamp(length / 800, 3, 6));
    for (let k = 0; k < peaks; k++) {
      const p = along((k + .35 + .4 * random()) / peaks), side = k % 2 ? 1 : -1, R = between(390, 450);
      course.volcanoes.push({ x: p.x + side * (R + between(170, 250)), z: p.z, R, H: between(250, 330) });
    }

    /* ---- 巨型標誌物、岩漿池：都要在鋪地面之前決定，地面才會在底下墊平 ---- */
    giantSkeleton(scene, own, course, random);
    const bronto = cache.get(BRONTO_ID) ? brontoLandmark(scene, own, course, cache.get(BRONTO_ID)) : null;
    const pools = [];
    for (let k = 0, n = Math.round(THREE.MathUtils.clamp(length / 170, 5, 22)); k < n; k++) for (let tries = 0; tries < 8; tries++) {
      const p = along((k + random()) / n), side = random() < .5 ? -1 : 1, z = p.z + between(-20, 20), x = p.x + side * between(38, 56), s = between(4.5, 8);
      if (course.toLane(x, z) < s + 9 || course.flats.some(f => Math.hypot(f.x - x, f.z - z) < f.r + s + 14)) continue;
      let y = Infinity; for (let a = 0; a < 8; a++) y = Math.min(y, course.groundAt(x + Math.cos(a / 8 * TAU) * s, z + Math.sin(a / 8 * TAU) * s));
      course.flats.push({ x, z, r: s + 4, y }); pools.push({ x, y: y + .22, z, s, ry: random() * TAU, colour: '#ffffff' });
      break;
    }
    const { grain } = buildLand(scene, own, course, clock, random);

    /* ---- 火山的煙 ---- */
    const smoke = puffs(own, course.volcanoes.length * 22, 'VolcanoSmoke'), soot = new THREE.Color('#6d625c'), pale = new THREE.Color('#b3a496'), glow = new THREE.Color('#c2653a'), tone = new THREE.Color();
    scene.add(smoke.mesh);
    const fume = seconds => {
      smoke.begin(seconds);
      course.volcanoes.forEach((v, k) => { for (let i = 0; i < 22; i++) {
        const u = ((seconds * .016 + i / 22 + k * .13) % 1 + 1) % 1, a = i * 2.4 + k, w = u ** 1.25;
        tone.copy(soot).lerp(pale, u).lerp(glow, .55 * Math.max(0, 1 - u * 7));
        smoke.add(v.x + Math.cos(a) * 16 * (1 + w) + 170 * w * u, v.mouth + 250 * w, v.z + Math.sin(a) * 16 * (1 + w) + 40 * w, 24 + 82 * w, tone, .62 * Math.min(1, u * 9) * (1 - u) ** .8, (i * .37) % 1);
      } });
      smoke.end();
    };

    // 往上飄的火星
    const pixelRatio = { value: 1 };
    cameraParticles(scene, own, random, {
      count: 900, box: 140, clock, pixelRatio, sizes: [12, 42], colours: ['#ff7a1a', '#ffb347', '#ffd36b'],
      vertexMotion: 'p.y += clock * (1. + seed * 2.2); p.x += sin(clock * .8 + seed * 40.) * 2.;',
      fragment: 'if (r > 1.) discard; gl_FragColor = vec4(vTint * 1.5, exp(-3.5 * r * r) * vFade * (.55 + .45 * sin(vSeed * 90. + vSeed)));'
    });

    /* ---- 地上的恐龍（先決定牠們走的圈，植物才會讓開） ---- */
    const herds = new DinoHerds({ scene, own, course, random, clock, cache, avoid: [...(bronto ? [{ x: bronto.site.x, z: bronto.site.z, r: 7 * bronto.site.S }] : []), ...pools.map(p => ({ x: p.x, z: p.z, r: p.s + 1 }))] });
    const open = (x, z, r) => herds.rings.every(h => Math.abs(ringDistance(h, x, z) - h.radius) > h.wide + r) && herds.stands.every(h => Math.hypot(x - h.x, z - h.z) > h.r + r) && course.flats.every(f => Math.hypot(x - f.x, z - f.z) > f.r + r);

    /* ---- 植物與石頭：靠近軌道的地方比較密；分段放，太遠的整段不畫 ---- */
    const ferns = [], palms = [], crowns = [], pines = [], rocks = [], shade = [], spans = [];
    const clusters = Math.round(THREE.MathUtils.clamp(length / 3.4, 200, 1400)), edge = course.half;
    for (let k = 0; k < clusters; k++) {
      const p = along(random()), x0 = p.x + (random() < .5 ? -1 : 1) * (edge + 8 + 230 * random() ** 1.7), z0 = p.z + between(-20, 20), type = random(), n = 2 + Math.floor(random() * 6);
      for (let i = 0; i < n; i++) {
        const a = random() * TAU, r = random() * 12, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r, y = course.groundAt(x, z), room = course.toLane(x, z), turn = random() * TAU, u = random(), v = random(), w = random();
        const fits = (lane, wide) => room > lane && open(x, z, wide);
        if (type < .42) { if (fits(5.6, 1)) ferns.push({ x, y: y - .15, z, s: 1.6 + 2.2 * u, ry: turn, colour: pick(LEAF) }); }
        else if (type < .68) {
          const h = 5 + 8 * u, lean = .24 * v - .12, s = 4 + 2.5 * w; if (!fits(7 + s * .7, 3)) continue;
          palms.push({ x, y: y - .4, z, sx: 1, sy: h, sz: 1, rz: lean, colour: '#8a6a48' }); crowns.push({ x: x - Math.sin(lean) * h, y: y + h * Math.cos(lean) - .7, z, s, ry: turn, colour: pick(LEAF) }); shade.push({ x, z, s: s * .8 });
        } else if (type < .88) { const s = 1.2 + 1.3 * u; if (fits(7 + 3 * s, 3)) { pines.push({ x, y: y - .5, z, s, sy: s * (1.1 + .5 * v), ry: turn, colour: pick(['#4f8048', '#5c8c50', '#477552']) }); shade.push({ x, z, s: s * 2.9 }); } }
        else { const s = 1 + 4.2 * u * u; if (fits(5 + s * 1.3, s)) { rocks.push({ x, y: y - .25 * s, z, sx: s * (1 + .5 * v), sy: s * (.6 + .5 * w), sz: s, ry: turn, colour: pick(['#8a7a6a', '#968674', '#76695e']) }); shade.push({ x, z, s: s * 1.5 }); } }
      }
    }
    const jungle = [];   // 高大的雨林樹（模型，見 rr-plants.js）
    for (let k = 0, n = Math.round(THREE.MathUtils.clamp(length / 14, 40, 240)); k < n; k++) {
      const p = along((k + random()) / n), s = between(.75, 1.45), x = p.x + (random() < .5 ? -1 : 1) * (edge + 11 + 150 * random() ** 1.8), z = p.z + between(-8, 8), ry = random() * TAU, sy = between(.85, 1.15), tint = pick([[1, 1, 1], [1, .97, .82], [.86, .96, .84]]);
      if (course.toLane(x, z) < 6.5 + 5.8 * s || !open(x, z, 2.5) || jungle.some(t => Math.hypot(t.x - x, t.z - z) < 4.4 * (t.s + s))) continue;
      jungle.push({ kind: 'JungleTree', x, y: course.groundAt(x, z) - .35, z, s, sy, ry, tint });
    }
    const jungleModel = cache.get(RIFT_PLANTS_ID), trees = jungleModel ? new PlantPool({ parent: scene, own, model: jungleModel, clock, items: jungle, range: 760, name: 'Jungle' }).begin(along(0)) : null;
    if (trees) for (const t of jungle) shade.push({ x: t.x, z: t.z, s: t.s * 4.6 });
    for (let k = 0, n = Math.round(length / 5); k < n; k++) {   // 兩條軌道之間的草叢
      const p = along(random()), x = p.x + between(-edge, edge), z = p.z, room = course.toLane(x, z);
      if (room > 5.6) ferns.push({ x, y: course.groundAt(x, z) - .15, z, s: between(1, 2.1), ry: random() * TAU, colour: pick(LEAF) });
    }
    const tufts = [];   // 軌道兩旁的小草叢
    for (let k = 0, n = Math.round(length * .85); k < n; k++) {
      const p = along(random()), x = p.x + (random() * 2 - 1) * (edge + 26), z = p.z + between(-2, 2), size = random(), turn = random() * TAU, colour = pick(GRASS);
      if (course.toLane(x, z) > 4.9) tufts.push({ x, y: course.groundAt(x, z) - .06, z, s: .55 + .75 * size, ry: turn, colour });
    }
    const PART = 320, scatter = (geometry, material, items, name) => {
      const parts = new Map();
      for (const it of items) { const k = Math.floor(it.z / PART); if (!parts.has(k)) parts.set(k, []); parts.get(k).push(it); }
      for (const [k, list] of parts) spans.push({ mesh: instanced(scene, geometry, material, list, name), from: k * PART, to: (k + 1) * PART });
    };
    const frondMaterial = animate(own(new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide })), clock, SWAY, FROND);
    scatter(crownGeometry(own, 9, .95, 1, .3), frondMaterial, ferns, 'Ferns');
    scatter(crownGeometry(own, 7, .42, 1, .45, 2, .16), animate(own(new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide })), clock, SWAY, { ...FROND, body: 'if (abs(vFrond.x - .5) > .5 * (1. - vFrond.y * vFrond.y)) discard; diffuseColor.rgb *= .6 + .55 * vFrond.y;' }), tufts, 'Tufts');
    scatter(own(new THREE.CylinderGeometry(.32, .5, 1, 9, 6).translate(0, .5, 0)), animate(own(new THREE.MeshStandardMaterial({ roughness: .9 })), clock, '', {
      varying: 'varying float vRing;', vertex: 'vRing = position.y;', body: 'diffuseColor.rgb *= .75 + .25 * step(.5, fract(vRing * 9.));'
    }), palms, 'CycadTrunks');
    scatter(crownGeometry(own, 11, 1.25, 1, .55), frondMaterial, crowns, 'CycadCrowns');
    scatter(conifer(own), animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide })), clock, SWAY.replaceAll('.05 * position.y * position.y', '.002 * position.y * position.y').replaceAll('.03 * position.y * position.y', '.0015 * position.y * position.y'), FROND), pines, 'Conifers');
    scatter(boulder(own), earthMaterial(own, clock, grain, { rock: true }), rocks, 'Rocks');
    scatter(...blobShadows(own), shade.map(s => { const y = course.groundAt(s.x, s.z), e = 2, q = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(course.groundAt(s.x - e, s.z) - course.groundAt(s.x + e, s.z), 2 * e, course.groundAt(s.x, s.z - e) - course.groundAt(s.x, s.z + e)).normalize()); return { x: s.x, y: y + .12, z: s.z, s: s.s, q }; }), 'PlantShadows');
    instanced(scene, own(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2)), animate(own(new THREE.MeshStandardMaterial({ color: '#1c100b', roughness: .7 })), clock, '', {
      varying: 'varying vec2 vPool;', vertex: 'vPool = position.xz;',
      body: `float pr = length(vPool), pn = sin(vPool.x * 8. + clock * .35 + 1.7 * sin(vPool.y * 6. - clock * .2)) * sin(vPool.y * 9. - clock * .28 + 1.5 * sin(vPool.x * 5.));
        float melt = smoothstep(-.55, .5, pn) * (1. - smoothstep(.72, .98, pr + .06 * pn));
        totalEmissiveRadiance += mix(vec3(.5, .05, .005), vec3(2.2, .75, .12), melt * melt) * (.12 + melt);`
    }), pools, 'LavaPools');
    /* 離所有鏡頭都太遠的植物不畫 */
    const thin = views => {
      const seen = views.filter(v => v.camera && v.riftTrack).map(v => [v.camera.position.z, v.camera.matrixWorld.elements[10] > .2 ? [950, 60] : v.camera.matrixWorld.elements[10] < -.2 ? [60, 950] : [950, 950]]);   // 往前看時，後面的不畫
      for (const s of spans) s.mesh.visible = !seen.length || seen.some(([z, [back, front]]) => s.to > z - back && s.from < z + front);
    };

    /* 長頸龍模型載不到時的代替品：在軌道旁的地上繞圈慢慢走 */
    const herdCount = cache.get(SAUROPOD_ID) ? 0 : Math.round(THREE.MathUtils.clamp(length / 380, 5, 16));
    const herd = Array.from({ length: herdCount }, (_, k) => {
      const p = along((k + .2 + .6 * random()) / herdCount), s = random() < .5 ? -1 : 1;
      return { centre: new THREE.Vector3(p.x + s * between(150, 210), 0, p.z + between(-40, 40)), radius: between(40, 80), speed: between(1.2, 1.9) * (random() < .5 ? -1 : 1), phase: random() * TAU, scale: between(.8, 1.35) };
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
      return { centre: new THREE.Vector3(p.x + s * between(20, 100), p.y + between(26, 62), p.z), radius: between(30, 70), speed: between(.12, .2) * (random() < .5 ? -1 : 1), phase: random() * TAU,
        birds: Array.from({ length: perFlock }, () => ({ offset: new THREE.Vector3(between(-8, 8), between(-3, 3), between(-8, 8)), wobble: random() * TAU, scale: between(1.4, 2.2) })) };
    });
    const pteros = new THREE.InstancedMesh(pteroGeometry, pteroMaterial, flockCount * perFlock);
    pteros.name = 'Pterosaurs';
    pteros.frustumCulled = false;
    { const c = new THREE.Color(); for (let i = 0; i < pteros.count; i++) pteros.setColorAt(i, c.set(pick(flockModel ? ['#ffffff', '#ffe2c8', '#e0ecf0', '#ffd0b8'] : ['#b9785a', '#a8845e', '#8f6a58', '#c08a5a']))); }
    scene.add(pteros);
    const chase = chaseAt(course.length) * tracks[0].length, plan = visitPlan(tracks[0].length, random, { quiet: [[chase - 40, chase + 440]] });   // 霸王龍追車時躲得遠遠的
    const wingmen = cache.get(PTERO_ID) ? new PteroEscorts(scene, cache.get(PTERO_ID), own, plan) : null;
    const escorts = wingmen ? null : new Escorts(scene, pteroGeometry, pteroMaterial,
      [{ side: 1, up: 8, ahead: 6, ph: 0, k: 0, over: 10, scale: 1.7, colour: '#c08a5a' }, { side: 5, up: 10, ahead: -2, ph: 2.1, k: 3, over: 12, scale: 1.9, colour: '#b9785a' }], 'PterosaurEscorts');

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
      fume(seconds); thin(views); trees?.follow(views);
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
      escorts?.update(seconds, views, (e, t, _, m) => companionAt(plan, e, m, t));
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
