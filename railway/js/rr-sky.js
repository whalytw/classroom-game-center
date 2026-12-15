/* 礦車競速 — 「天空之城」異次元
   和「宇宙」一樣走漂浮軌道，只換掉天空與周圍的東西。全部用程式產生：
   - 藍天、太陽、腳下一整片雲海（會慢慢流動）
   - 漂浮的島：草地、樹、小屋、會轉的風車，島邊有瀑布往下流進雲海
   - 熱氣球、成群的白鳥；伴飛：每台車旁邊兩隻白鳥
   - 巨型標誌物：建在大浮島上的天空城堡，軌道從城牆中間穿過，塔頂旗子飄揚
   供 engine/rift-world.js 的 RaceRift({ environment: skyEnvironment }) 使用。 */
import * as THREE from 'three';
import { TAU, UP, animate, merge, instanced, courseOf, groundMesh, landmarkSite, pathSpan, farFromPaths, ringWall, doorways, Escorts } from './rr-rift-kit.js?v=rr16';

/* 每場換一種天色 */
const SKIES = [
  { top: '#3f86e0', mid: '#a9d2fb', low: '#e8f2ff', fog: '#bcd8f8', sun: '#fffbe8' },   // 晴天
  { top: '#5a7fd6', mid: '#ffd9b8', low: '#fff0e6', fog: '#f3dcc8', sun: '#fff0c8' },   // 清晨
  { top: '#6b5fc4', mid: '#ffb3a0', low: '#ffe0d6', fog: '#f0c8c0', sun: '#ffd0a0' },   // 黃昏
  { top: '#2f9fd8', mid: '#a8e6fa', low: '#e6f8ff', fog: '#b8e2f4', sun: '#ffffff' }    // 高空
];
const ROOFS = ['#4a78c8', '#d65a4a', '#3f9a8a', '#8a5ac8'];

/* 雲的雜訊 */
const NOISE = `
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise2(p); p *= 2.03; a *= .5; } return v; }`;

/* ---------- 形狀 ---------- */
function islandGeometry(own, random) {
  const rock = new THREE.ConeGeometry(1, 1.7, 10, 5).rotateX(Math.PI).translate(0, -.85, 0);
  const p = rock.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > -.01) continue;   // 島面保持平
    const k = 1 + (random() - .5) * .35;
    p.setXYZ(i, p.getX(i) * k, y * (1 + (random() - .5) * .25), p.getZ(i) * k);
  }
  // 島面在 y = .01（土、草都很薄，放大後才不會太厚）
  const dirt = new THREE.CylinderGeometry(1.02, 1, .06, 10).translate(0, -.03, 0);
  const grass = new THREE.CylinderGeometry(1.04, 1.02, .02, 10).translate(0, 0, 0);
  return merge([rock, dirt, grass], own, ['#8a7a66', '#6a5038', '#7bc96f']);
}
function treeGeometry(own) {
  return merge([new THREE.CylinderGeometry(.18, .26, 2, 6).translate(0, 1, 0), new THREE.IcosahedronGeometry(1.3, 1).translate(0, 2.8, 0),
    new THREE.IcosahedronGeometry(.95, 1).translate(.6, 3.6, .2)], own, ['#7a5236', '#ffffff', '#ffffff']);
}
function houseGeometry(own) {
  return merge([new THREE.BoxGeometry(3, 2.4, 3.6).translate(0, 1.2, 0), new THREE.ConeGeometry(2.8, 2, 4).rotateY(Math.PI / 4).scale(1, 1, 1.2).translate(0, 3.4, 0),
    new THREE.BoxGeometry(.8, 1.4, .1).translate(0, .7, 1.82), new THREE.BoxGeometry(.7, .7, .1).translate(.9, 1.5, 1.82)], own, ['#f4ead8', '#ffffff', '#6a4a30', '#ffe08a']);
}
export function balloonGeometry(own) {
  const envelope = new THREE.LatheGeometry([[0, -1.6], [.5, -1.3], [1.4, -.2], [1.9, 1], [2.05, 2], [1.85, 3], [1.2, 3.8], [0, 4.1]].map(([x, y]) => new THREE.Vector2(x, y)), 16).translate(0, 2, 0);
  const parts = [envelope, new THREE.BoxGeometry(1, .8, 1).translate(0, -1.3, 0)];
  for (const [x, z] of [[.45, .45], [-.45, .45], [.45, -.45], [-.45, -.45]]) parts.push(new THREE.CylinderGeometry(.03, .03, 1.6, 3).translate(x * .8, -.2, z * .8));
  return merge(parts, own, ['#ffffff', '#8a5a36', '#5a4030', '#5a4030', '#5a4030', '#5a4030']);
}
function birdGeometry(own) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, .6, 1.6, .25, -.1, 0, 0, -.3, 0, 0, .6, 0, 0, -.3, -1.6, .25, -.1,
    0, .05, .7, .12, 0, -.5, -.12, 0, -.5, 0, -.05, .7, -.12, 0, -.5, .12, 0, -.5], 3));
  g.computeVertexNormals();
  const out = merge([g], own);
  return out;
}

/* ---------- 巨型標誌物：天空城堡（軌道從城牆中間穿過） ---------- */
function skyCastle(scene, own, course, random, clock) {
  const between = (a, b) => a + (b - a) * random();
  const site = landmarkSite(course, .2, 140);
  const C = site.centre;
  const R = Math.max(58, site.spreadX / 2 + 44);
  const { low, high } = pathSpan(site, R + 4);
  const bottom = low - 10, top = high + 14;

  // 大浮島
  const island = islandGeometry(own, random);
  instanced(scene, island, own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true })),
    [{ x: C.x, y: bottom - R * 1.1 * .01, z: C.z, sx: R * 1.4, sy: R * 1.1, sz: R * 1.4 }], 'CastleIsland', false);

  // 城牆：石牆，上緣一排城垛
  const stone = own(new THREE.MeshStandardMaterial({ roughness: .85 }));
  const wall = ringWall(site, random, { radius: R, bottom, top, colour: (r, rows, k) => r === rows - 1 ? '#f2ede2' : ((r + k) % 7 ? '#e4ddcc' : '#d6cdb8') });
  const merlons = [];
  const n = Math.ceil(TAU * R / 3.2), p = new THREE.Vector3();
  for (let k = 0; k < n; k += 2) {
    const a = k / n * TAU, x = C.x + Math.cos(a) * R, z = C.z + Math.sin(a) * R;
    if (site.clear(p.set(x, top + 1.2, z), 7)) continue;
    merlons.push({ x, y: top + 1.2, z, sx: 1.8, sy: 2.4, sz: 2.2, ry: -a + Math.PI / 2, colour: '#f2ede2' });
  }
  instanced(scene, own(new THREE.BoxGeometry(1, 1, 1)), stone, [...wall, ...merlons], 'CastleWalls');

  // 入口：金色拱門
  instanced(scene, own(new THREE.TorusGeometry(7.6, 1.1, 10, 36, Math.PI * 1.15).rotateZ(-.07 * Math.PI)), own(new THREE.MeshStandardMaterial({ color: '#f2c94c', metalness: .7, roughness: .3, emissive: '#6a4a00', emissiveIntensity: .4 })),
    doorways(site, R), 'CastleGates');

  // 塔（避開軌道）、藍色尖屋頂、旗子
  const towers = [], roofs = [], flags = [], poles = [];
  const tower = (x, z, radius, height, roof) => {
    towers.push({ x, y: bottom - 2, z, sx: radius, sy: height + 2, sz: radius, colour: '#ece6d8' });
    roofs.push({ x, y: bottom + height, z, sx: radius * 1.25, sy: radius * 2.6, sz: radius * 1.25, colour: roof });
    const tip = bottom + height + radius * 2.6;
    poles.push({ x, y: tip - .5, z, sx: .25, sy: 7, sz: .25, colour: '#6a5a4a' });
    flags.push({ x, y: tip + 5.2, z, s: 1.3, ry: random() * TAU, colour: random() < .5 ? '#e04a4a' : '#f2c94c' });
  };
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * TAU + .15, x = C.x + Math.cos(a) * (R + 2), z = C.z + Math.sin(a) * (R + 2);
    if (farFromPaths(site, x, z, 15)) tower(x, z, 6, top - bottom + between(10, 22), ROOFS[0]);
  }
  // 主塔：城裡離軌道最遠的地方
  let best = null;
  for (let k = 0; k < 80; k++) {
    const a = random() * TAU, r = Math.sqrt(random()) * (R - 14), x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
    let d = Infinity;
    for (const path of site.paths) for (const q of path) d = Math.min(d, Math.hypot(q.x - x, q.z - z));
    if (!best || d > best.d) best = { x, z, d };
  }
  if (best && best.d > 16) tower(best.x, best.z, Math.min(11, best.d - 5), top - bottom + 34, ROOFS[0]);
  else tower(C.x + (C.x > 0 ? -1 : 1) * (R + 30), C.z, 12, top - bottom + 40, ROOFS[0]);
  instanced(scene, own(new THREE.CylinderGeometry(1, 1.05, 1, 20).translate(0, .5, 0)), animate(own(new THREE.MeshStandardMaterial({ roughness: .85 })), clock, '', {
    varying: 'varying vec3 vTower;', vertex: 'vTower = position;',
    body: 'float tw = step(.92, fract(vTower.y * 18.)) + step(.96, fract(atan(vTower.z, vTower.x) * 2.546 + floor(vTower.y * 18.) * .5)); diffuseColor.rgb *= 1. - .12 * min(tw, 1.); float win = step(.82, fract(vTower.y * 6.)) * step(.88, fract(atan(vTower.z, vTower.x) * .955)); totalEmissiveRadiance += vec3(1., .82, .45) * win * .6;'
  }), towers, 'CastleTowers');
  instanced(scene, own(new THREE.ConeGeometry(1, 1, 20).translate(0, .5, 0)), own(new THREE.MeshStandardMaterial({ roughness: .45, metalness: .2 })), roofs, 'CastleRoofs');
  instanced(scene, own(new THREE.CylinderGeometry(1, 1, 1, 5).translate(0, .5, 0)), stone, poles, 'FlagPoles');
  instanced(scene, own(new THREE.PlaneGeometry(4.2, 2.4, 10, 1).translate(2.1, 0, 0)), animate(own(new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide })), clock,
    'float fg = float(gl_InstanceID) * 1.3; transformed.z += sin(clock * 4.5 - position.x * 1.3 + fg) * .35 * position.x / 4.2;'), flags, 'Flags');

  // 城裡的草地與花園
  const lawn = [];
  for (let k = 0; k < 120; k++) {
    const a = random() * TAU, r = Math.sqrt(random()) * (R - 4), x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
    if (!farFromPaths(site, x, z, 6)) continue;
    lawn.push({ x, y: bottom + .2, z, s: between(.8, 1.6), colour: ['#ff8fb8', '#ffe07a', '#ffffff', '#9fd0ff'][k % 4] });
  }
  instanced(scene, own(new THREE.IcosahedronGeometry(1, 0).scale(1, .6, 1)), own(new THREE.MeshStandardMaterial({ roughness: .7 })), lawn, 'CastleFlowers');

  // 島邊的大瀑布
  const falls = [];
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * TAU + between(-.2, .2), r = R * 1.38;
    falls.push({ x: C.x + Math.cos(a) * r, y: bottom - .3, z: C.z + Math.sin(a) * r, sx: between(8, 16), sy: between(120, 200), sz: 1, ry: -a + Math.PI / 2 });
  }
  return { falls };
}

export const skyEnvironment = {
  build({ scene, tracks, own, random }) {
    const clock = { value: 0 };
    const pick = list => list[Math.floor(random() * list.length)];
    const between = (a, b) => a + (b - a) * random();
    const course = courseOf(tracks, 95);
    const { along, length, maxY, minY } = course;

    /* ---- 天空、光 ---- */
    const sky = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() } };
    scene.background = new THREE.Color();
    scene.fog = new THREE.Fog('#c4dcfa', 260, 1500);
    scene.environmentIntensity = .6;
    scene.add(new THREE.HemisphereLight('#ffffff', '#b8c8e0', 2.1));
    const sun = new THREE.DirectionalLight('#fff6e0', 2.3);
    sun.position.set(-50, 110, 60);
    scene.add(sun);
    const show = name => {
      let h = 3;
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
        ${NOISE}
        void main() {
          float y = vDir.y;
          vec3 c = y > 0. ? mix(mid, top, smoothstep(0., .55, y)) : mix(mid, low, smoothstep(0., .12, -y));
          vec3 sunDir = normalize(vec3(-.4, .45, .8));
          float d = max(dot(vDir, sunDir), 0.);
          c = mix(c, sunColour, smoothstep(.9985, .9995, d)) + sunColour * (pow(d, 40.) * .5 + pow(d, 4.) * .12);
          // 高空的薄雲
          if (y > .04) { vec2 uv = vDir.xz / y * 1.4 + vec2(clock * .004, 0.); float n = fbm(uv * 2.); c = mix(c, vec3(1.), smoothstep(.55, .85, n) * .5 * smoothstep(.04, .3, y)); }
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`
    })));
    dome.name = 'SkyDome';
    dome.position.z = length / 2;
    dome.renderOrder = -100;
    dome.frustumCulled = false;
    scene.add(dome);

    /* ---- 雲海（地面的位置換成一整片雲） ---- */
    groundMesh(scene, own, course, animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#ffffff', emissiveIntensity: .12 })), clock, '', {
      varying: 'varying vec3 vCloud;', vertex: 'vCloud = (modelMatrix * vec4(transformed, 1.)).xyz;', head: NOISE,
      body: 'float cn = fbm(vCloud.xz * .012 + vec2(clock * .01, clock * .006)); float cd = fbm(vCloud.xz * .05 - vec2(clock * .02, 0.)); diffuseColor.rgb = mix(vec3(.5, .62, .84), vec3(.97, .98, 1.), smoothstep(.32, .7, cn)) * (.88 + .12 * cd); totalEmissiveRadiance *= smoothstep(.3, .8, cn);'
    }), (x, z, c) => c.setRGB(1, 1, 1));
    // 雲海上鼓起來的大朵雲
    const puffs = [];
    const puffCount = Math.round(THREE.MathUtils.clamp(length / 20, 80, 320));
    for (let k = 0; k < puffCount; k++) {
      const p = along(random()), x = p.x + between(-500, 500), z = p.z + between(-120, 120);
      puffs.push({ x, y: course.groundAt(x, z) + between(-4, 6), z, s: between(14, 40), sy: between(8, 22), ry: random() * TAU, colour: pick(['#ffffff', '#e8f0ff', '#dde8fa']) });
    }
    const puffGeometry = (() => {
      const parts = [];
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; parts.push(new THREE.IcosahedronGeometry(i ? .75 : 1.1, 2).translate(Math.cos(a) * (i ? 1.2 : 0), i ? -.1 : .2, Math.sin(a) * (i ? .8 : 0))); }
      return merge(parts, own);
    })();
    const cloudMaterial = own(new THREE.MeshStandardMaterial({ roughness: 1, emissive: '#ffffff', emissiveIntensity: .2 }));
    instanced(scene, puffGeometry, cloudMaterial, puffs, 'CloudSea', false);
    // 和軌道一樣高、飄過身邊的雲
    const drifting = [], castleZ = along(.2).z;
    for (let k = 0; k < Math.round(THREE.MathUtils.clamp(length / 40, 40, 160)); k++) {
      const p = along(random()), s = random() < .5 ? -1 : 1, off = s * between(25, 220);
      if (Math.abs(p.z - castleZ) < 130 && Math.abs(off) < 150) continue;   // 不要飄進城堡裡
      drifting.push({ x: p.x + off, y: p.y + between(-30, 50), z: p.z + between(-40, 40), s: between(6, 16), sy: between(4, 9), ry: random() * TAU, colour: '#ffffff' });
    }
    instanced(scene, puffGeometry, animate(own(new THREE.MeshStandardMaterial({ roughness: 1, emissive: '#ffffff', emissiveIntensity: .45, transparent: true, opacity: .92 })), clock,
      'float cp = float(gl_InstanceID) * 1.7; transformed.x += sin(clock * .05 + cp) * 3.;'), drifting, 'DriftingClouds', false);

    /* ---- 巨型標誌物 ---- */
    const castle = skyCastle(scene, own, course, random, clock);

    /* ---- 浮島與島上的東西 ---- */
    const islands = [], trees = [], houses = [], mills = [], blades = [], falls = [...castle.falls];
    const islandCount = Math.round(THREE.MathUtils.clamp(length / 45, 40, 150));
    for (let k = 0; k < islandCount; k++) {
      const p = along(random()), s = random() < .5 ? -1 : 1, size = between(9, 42);
      const x = p.x + s * between(28 + size, 380), z = p.z + between(-60, 60), y = p.y + between(-55, 45);
      if (Math.abs(z - castleZ) < 120 && Math.abs(x - p.x) < 160) continue;
      const tall = size * between(.7, 1.3), islandTop = tall * .01;
      islands.push({ x, y, z, s: size, sy: tall, ry: random() * TAU, colour: '#ffffff' });
      const decor = Math.round(size / 6);
      for (let i = 0; i < decor; i++) {
        const a = random() * TAU, r = Math.sqrt(random()) * size * .8, dx = x + Math.cos(a) * r, dz = z + Math.sin(a) * r, t = random();
        if (t < .6) trees.push({ x: dx, y: y + islandTop, z: dz, s: between(1.2, 2.4), ry: random() * TAU, colour: pick(['#5fb85a', '#7ccf5f', '#4aa36a', '#8fd16a']) });
        else if (t < .85) houses.push({ x: dx, y: y + islandTop, z: dz, s: between(1, 1.6), ry: random() * TAU, colour: '#ffffff' });
        else if (size > 18) { const h = between(10, 15); mills.push({ x: dx, y: y + islandTop, z: dz, sx: 1.2, sy: h, sz: 1.2, colour: '#f4ead8' }); blades.push({ x: dx, y: y + islandTop + h, z: dz + 1.4, s: between(5, 7), ry: 0, colour: '#ffffff' }); }
      }
      if (size > 16 && random() < .6) {
        const a = random() * TAU;
        falls.push({ x: x + Math.cos(a) * size * 1.02, y: y - .2, z: z + Math.sin(a) * size * 1.02, sx: between(3, 7), sy: between(60, 140), sz: 1, ry: -a + Math.PI / 2 });
      }
    }
    instanced(scene, islandGeometry(own, random), own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true })), islands, 'FloatingIslands');
    instanced(scene, treeGeometry(own), animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, flatShading: true })), clock,
      'vec3 io = vec3(instanceMatrix[3]); transformed.x += sin(clock * 1.1 + io.x * .1) * .04 * position.y * position.y;'), trees, 'IslandTrees');
    instanced(scene, houseGeometry(own), own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })), houses, 'IslandHouses');
    instanced(scene, own(new THREE.CylinderGeometry(.6, 1, 1, 8).translate(0, .5, 0)), own(new THREE.MeshStandardMaterial({ roughness: .8 })), mills, 'Windmills');
    const bladeGeometry = merge([0, 1, 2, 3].map(i => new THREE.BoxGeometry(.5, 1, .08).translate(0, .55, 0).rotateZ(i * Math.PI / 2)), own);
    instanced(scene, bladeGeometry, animate(own(new THREE.MeshStandardMaterial({ roughness: .7 })), clock,
      'float bl = clock * 1.4 + float(gl_InstanceID); transformed.xy = mat2(cos(bl), -sin(bl), sin(bl), cos(bl)) * transformed.xy;'), blades, 'WindmillBlades', false);
    // 瀑布：往下流、越往下越淡
    instanced(scene, own(new THREE.PlaneGeometry(1, 1, 1, 10).translate(0, -.5, 0)), animate(own(new THREE.MeshStandardMaterial({ color: '#dff4ff', emissive: '#9fd8ff', emissiveIntensity: .45, roughness: .3, transparent: true, depthWrite: false, side: THREE.DoubleSide })), clock, '', {
      varying: 'varying vec2 vFall;', vertex: 'vFall = uv;',
      body: `float fl = fract(vFall.y * 4. + clock * 1.3 + sin(vFall.x * 19.) * .25);
        float edge = smoothstep(0., .18, vFall.x) * smoothstep(1., .82, vFall.x);
        diffuseColor.a = edge * smoothstep(0., .45, vFall.y) * (.45 + .4 * fl);
        totalEmissiveRadiance *= .7 + .5 * fl;`
    }), falls, 'Waterfalls', false);

    /* ---- 熱氣球 ---- */
    const balloons = Array.from({ length: Math.round(THREE.MathUtils.clamp(length / 90, 14, 60)) }, () => {
      const p = along(random()), s = random() < .5 ? -1 : 1;
      return { x: p.x + s * between(30, 260), y: p.y + between(-20, 70), z: p.z + between(-60, 60), s: between(2.4, 4.2), ry: random() * TAU, colour: '#ffffff' };
    });
    instanced(scene, balloonGeometry(own), animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 })), clock,
      'float bp = float(gl_InstanceID) * 2.3; transformed.y += sin(clock * .35 + bp) * .5;', {
        varying: 'varying vec3 vBal; varying float vBid;', vertex: 'vBal = position; vBid = float(gl_InstanceID);',
        head: 'vec3 hue(float h) { return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }',
        body: 'if (vBal.y > -.4) { vec3 band = hue(fract(vBid * .37)) * .8 + .2; vec3 band2 = hue(fract(vBid * .37 + .5)) * .7 + .3; diffuseColor.rgb = mix(band, band2, step(.5, fract(atan(vBal.z, vBal.x) * 1.273))); }'
      }), balloons, 'Balloons', false);

    /* ---- 白鳥：成群盤旋，另外每台車旁邊兩隻伴飛 ---- */
    const birdMaterial = animate(own(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6, side: THREE.DoubleSide })), clock,
      'float bp2 = float(gl_InstanceID) * 1.37; transformed.y += sin(clock * 7. + bp2) * abs(position.x) * .4;');
    const flockCount = Math.round(THREE.MathUtils.clamp(length / 300, 6, 20)), perFlock = 9;
    const flocks = Array.from({ length: flockCount }, (_, k) => {
      const p = along((k + .3 + .4 * random()) / flockCount), s = random() < .5 ? -1 : 1;
      return { centre: new THREE.Vector3(p.x + s * between(25, 110), p.y + between(-10, 40), p.z), radius: between(18, 50), speed: between(.18, .3) * (random() < .5 ? -1 : 1), phase: random() * TAU,
        birds: Array.from({ length: perFlock }, () => ({ offset: new THREE.Vector3(between(-6, 6), between(-2, 2), between(-6, 6)), wobble: random() * TAU, scale: between(.9, 1.4) })) };
    });
    const birds = new THREE.InstancedMesh(birdGeometry(own), birdMaterial, flockCount * perFlock);
    birds.name = 'Birds';
    birds.frustumCulled = false;
    scene.add(birds);
    const escorts = new Escorts(scene, birdGeometry(own), birdMaterial,
      [{ side: -7, up: 3.5, ahead: 3, ph: 0, scale: 1.6 }, { side: 8, up: 4.5, ahead: -2, ph: 1.9, scale: 1.4 }], 'BirdEscorts');

    /* ---- 每格畫面 ---- */
    const m = new THREE.Matrix4(), eye = new THREE.Vector3(), at = new THREE.Vector3(), dir = new THREE.Vector3(), spot = new THREE.Vector3(), lift = new THREE.Vector3(), size = new THREE.Vector3();
    function update(seconds, views) {
      let i = 0;
      for (const f of flocks) {
        const a = seconds * f.speed + f.phase;
        at.set(f.centre.x + f.radius * Math.cos(a), f.centre.y + 4 * Math.sin(a * 2), f.centre.z + f.radius * Math.sin(a));
        dir.set(-Math.sin(a), .15 * Math.cos(a * 2), Math.cos(a)).multiplyScalar(Math.sign(f.speed)).normalize();
        for (const b of f.birds) {
          spot.copy(at).add(b.offset).add(lift.set(0, Math.sin(seconds * 1.3 + b.wobble) * .6, 0));
          m.identity();
          m.lookAt(eye.copy(spot).add(dir), spot, UP);
          m.scale(size.setScalar(b.scale));
          m.setPosition(spot);
          birds.setMatrixAt(i++, m);
        }
      }
      birds.instanceMatrix.needsUpdate = true;
      escorts.update(seconds, views, (e, t) => ({ side: e.side + 1.2 * Math.sin(t * .5 + e.ph), up: e.up + 1.4 * Math.sin(t * 1.1 + e.ph), ahead: e.ahead + 3 * Math.sin(t * .35 + e.ph), pitch: .12 * Math.cos(t * 1.1 + e.ph) }));
    }
    update(0, []);

    return {
      palette: ['#f2c94c', '#6fb8ff', '#ff8a8a'],
      sky: { clock, pixelRatio: { value: 1 }, show, prepare: async () => {} },
      life: {
        ready: Promise.resolve(),
        reset() {},
        warmTextures() {},
        update(seconds, views, reducedMotion) { update(reducedMotion ? seconds * .3 : seconds, views); },
        dispose() {}
      }
    };
  }
};
