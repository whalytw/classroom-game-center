/* 礦車競速 — 「深海」異次元
   和「宇宙」一樣走漂浮軌道，只換掉天空與周圍的東西。全部用程式產生（不必下載模型）：
   - 海水：上亮下暗的漸層、水面光紋、由上往下的光柱、霧
   - 氣泡與海雪：跟著鏡頭的粒子（不管開到哪裡身邊都有）
   - 魚群（尾巴會擺）、水母（會一縮一放、觸手飄動）、鯨魚（尾鰭上下擺）
   - 海床：沙地＋水面折射光紋、海帶林、珊瑚、岩石
   供 engine/rift-world.js 的 RaceRift({ environment: deepSeaEnvironment }) 使用。 */
import * as THREE from 'three';

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);

/* 每場換一種水色（對應宇宙每場換一種星雲） */
const WATERS = {
  indigo:    { top: '#58b8dc', mid: '#0d5578', deep: '#03182a' },
  amber:     { top: '#86dcc6', mid: '#167470', deep: '#032523' },
  ruby:      { top: '#8c9ee6', mid: '#2a3d80', deep: '#070b28' },
  turquoise: { top: '#6ae6ea', mid: '#0f7f94', deep: '#02252f' },
  orchid:    { top: '#7fc0ff', mid: '#1d509e', deep: '#04102e' },
  emerald:   { top: '#97e6b2', mid: '#1c6c56', deep: '#02211b' },
  silver:    { top: '#b4dff0', mid: '#3e7189', deep: '#0b1b26' }
};
const FISH_COLOURS = [['#ffd23f', '#ff9f1c'], ['#ff7b54', '#fff4e6'], ['#4cc9f0', '#4361ee'], ['#d6dde4', '#8a9aa8'],
  ['#f72585', '#ffc8dd'], ['#80ed99', '#38a3a5'], ['#ffb703', '#219ebc']];
const JELLY_COLOURS = ['#ff8ad8', '#b98bff', '#7ee8fa', '#ffb38a', '#9dffcf', '#ffe66d'];
const KELP_COLOURS = ['#3f8f3a', '#5f8f2a', '#86782a', '#2f6f4f', '#4f9a52'];
const CORAL_COLOURS = ['#ff9f68', '#ff70a6', '#c77dff', '#ff595e', '#ffca3a', '#f4a261', '#4dd6c4'];
const ROCK_COLOURS = ['#6f6a62', '#5d6470', '#7d725f', '#4f5a5e'];

/* 共用的水面光紋（海床與天空都用） */
const CAUSTIC = `
float seaCaustic(vec2 p, float t) {
  p = mod(p * .085, 6.2831853) - 250.;
  vec2 i = p; float c = 1.;
  for (int n = 0; n < 3; n++) {
    float tt = t * (1. - 3.5 / float(n + 1));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1. / length(vec2(p.x / (sin(i.x + tt) / .005), p.y / (cos(i.y + tt) / .005)));
  }
  c /= 3.;
  c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.), 0., 1.);
}`;

/* 在材質的頂點程式裡加一段（MeshStandardMaterial 也能用的 onBeforeCompile） */
function animate(material, clock, vertex, fragment = null) {
  material.onBeforeCompile = shader => {
    shader.uniforms.clock = clock;
    shader.vertexShader = 'uniform float clock;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex);
    if (fragment) {
      shader.fragmentShader = 'uniform float clock;\n' + fragment.head + '\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + fragment.body);
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (fragment.vertex || ''));
      if (fragment.varying) {
        shader.vertexShader = fragment.varying + '\n' + shader.vertexShader;
        shader.fragmentShader = fragment.varying + '\n' + shader.fragmentShader;
      }
    }
  };
  material.customProgramCacheKey = () => vertex + (fragment?.body || '');
  return material;
}

/* 低多邊形魚：魚頭朝 +z、長約 1 */
function fishGeometry(own) {
  const nose = [0, 0, .5], top = [0, .19, .05], belly = [0, -.16, .05], left = [-.075, 0, .05], right = [.075, 0, .05];
  const root = [0, 0, -.28], finTop = [0, .21, -.52], finBottom = [0, -.19, -.5], dorsal = [0, .3, -.05];
  const tris = [nose, top, right, nose, right, belly, nose, belly, left, nose, left, top,
    root, right, top, root, belly, right, root, left, belly, root, top, left,
    root, finTop, finBottom, root, finBottom, finTop, top, dorsal, root, top, root, dorsal];
  const position = [], colour = [];
  for (const p of tris) { position.push(...p); const c = p[1] < -.02 ? 1 : .72; colour.push(c, c, c); }
  const g = own(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.computeVertexNormals();
  return g;
}

/* 低多邊形鯨魚：頭朝 +z、長約 22 */
function whaleGeometry(own) {
  const profile = [[0, -11], [.55, -10], [1.4, -8], [2.3, -5], [2.9, -1.5], [3.1, 1.5], [2.9, 4.5], [2.3, 7.5], [1.4, 9.6], [0, 10.6]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.LatheGeometry(profile, 10).toNonIndexed();
  body.rotateX(Math.PI / 2);
  body.scale(1, .82, 1);
  const extra = [
    // 尾鰭
    0, 0, -10.2, -5.6, .4, -13.9, -.6, 0, -12.6, 0, 0, -10.2, -.6, 0, -12.6, -5.6, .4, -13.9,
    0, 0, -10.2, .6, 0, -12.6, 5.6, .4, -13.9, 0, 0, -10.2, 5.6, .4, -13.9, .6, 0, -12.6,
    // 胸鰭
    2.5, -1.1, 3.2, 6.6, -2.4, -.8, 2.5, -1.3, .4, 2.5, -1.1, 3.2, 2.5, -1.3, .4, 6.6, -2.4, -.8,
    -2.5, -1.1, 3.2, -2.5, -1.3, .4, -6.6, -2.4, -.8, -2.5, -1.1, 3.2, -6.6, -2.4, -.8, -2.5, -1.3, .4,
    // 背鰭
    0, 2.3, -4, 0, 3.4, -6.2, 0, 2.1, -6.6, 0, 2.3, -4, 0, 2.1, -6.6, 0, 3.4, -6.2
  ];
  const position = [...body.getAttribute('position').array, ...extra];
  body.dispose();
  const back = new THREE.Color('#3b5871'), bellyColour = new THREE.Color('#c9d6df'), c = new THREE.Color();
  const colour = [];
  for (let i = 0; i < position.length; i += 3) {
    c.copy(back).lerp(bellyColour, THREE.MathUtils.smoothstep(-position[i + 1], .2, 1.6));
    colour.push(c.r, c.g, c.b);
  }
  const g = own(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.computeVertexNormals();
  return g;
}

/* 幾個 BufferGeometry 合成一個（都先轉成不共用頂點） */
function merge(parts, own) {
  const position = [], normal = [];
  for (const part of parts) {
    const g = part.index ? part.toNonIndexed() : part;
    position.push(...g.getAttribute('position').array);
    normal.push(...g.getAttribute('normal').array);
    if (g !== part) g.dispose();
    part.dispose();
  }
  const g = own(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return g;
}

function instanced(scene, own, geometry, material, items, name) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length));
  mesh.count = items.length;
  mesh.name = name;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  items.forEach((it, i) => {
    q.setFromEuler(e.set(it.rx || 0, it.ry || 0, it.rz || 0));
    m.compose(p.set(it.x, it.y, it.z), q, s.set(it.sx ?? it.s, it.sy ?? it.s, it.sz ?? it.s));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(it.colour));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  scene.add(mesh);
  return mesh;
}

export const deepSeaEnvironment = {
  build({ scene, tracks, own, random }) {
    const clock = { value: 0 };
    const pick = list => list[Math.floor(random() * list.length)];
    const between = (a, b) => a + (b - a) * random();

    /* ---- 軌道範圍 ---- */
    const middle = tracks[Math.floor(tracks.length / 2)].points;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, maxZ = 0;
    for (const t of tracks) for (const p of t.points) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); maxZ = Math.max(maxZ, p.z);
    }
    const length = maxZ;
    const along = u => middle[Math.min(middle.length - 1, Math.max(0, Math.round(u * (middle.length - 1))))];
    // 海床跟著軌道起伏：每 20 公尺記下三條軌道最低點與左右範圍，海床在最低點下方約 40 公尺，兩側往上變成峽谷
    const BIN = 20, bins = Math.ceil(length / BIN) + 1;
    const low = new Float32Array(bins).fill(Infinity), left = new Float32Array(bins).fill(Infinity), right = new Float32Array(bins).fill(-Infinity);
    for (const t of tracks) for (const p of t.points) {
      const b = Math.min(bins - 1, Math.max(0, Math.round(p.z / BIN)));
      low[b] = Math.min(low[b], p.y); left[b] = Math.min(left[b], p.x); right[b] = Math.max(right[b], p.x);
    }
    for (let b = 1; b < bins; b++) if (!isFinite(low[b])) { low[b] = low[b - 1]; left[b] = left[b - 1]; right[b] = right[b - 1]; }
    for (let b = bins - 2; b >= 0; b--) if (!isFinite(low[b])) { low[b] = low[b + 1]; left[b] = left[b + 1]; right[b] = right[b + 1]; }
    const smoothLow = Float32Array.from(low, (_, b) => { let v = Infinity; for (let k = -6; k <= 6; k++) v = Math.min(v, low[Math.min(bins - 1, Math.max(0, b + k))]); return v; });
    const binAt = z => { const f = Math.min(bins - 1.001, Math.max(0, z / BIN)), i = Math.floor(f), t = f - i; return [i, t]; };
    const mixBin = (arr, z) => { const [i, t] = binAt(z); return arr[i] + (arr[i + 1] - arr[i]) * t; };
    const floorY = minY - 40;
    const floorAt = (x, z) => {
      const base = mixBin(smoothLow, z) - 40, l = mixBin(left, z) - 45, r = mixBin(right, z) + 45;
      const out = x < l ? l - x : x > r ? x - r : 0;
      return base + Math.min(160, out * out * .0016) + 5 * Math.sin(x * .013 + 1.3) * Math.cos(z * .011) + 3 * Math.sin(z * .031 + x * .007) + 1.6 * Math.sin(x * .05 - z * .043);
    };

    /* ---- 水、光 ---- */
    const water = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, deep: { value: new THREE.Color() } };
    scene.background = new THREE.Color();
    scene.fog = new THREE.Fog('#0d5578', 40, 400);
    scene.environmentIntensity = .32;
    scene.add(new THREE.HemisphereLight('#cdf3ff', '#0d3346', 1.75));
    const sun = new THREE.DirectionalLight('#e0f8ff', 1.55);
    sun.position.set(30, 120, -20);
    scene.add(sun);
    const show = name => {
      const w = WATERS[name] || WATERS.indigo;
      water.top.value.set(w.top); water.mid.value.set(w.mid); water.deep.value.set(w.deep);
      scene.fog.color.set(w.mid); scene.background.set(w.mid);
    };
    show('indigo');

    // 海水天空：依視線方向上亮下暗，頭頂有水面光紋
    const dome = new THREE.Mesh(own(new THREE.SphereGeometry(5200, 32, 16)), own(new THREE.ShaderMaterial({
      uniforms: { clock, top: water.top, mid: water.mid, deep: water.deep },
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      vertexShader: `varying vec3 vDir;
        void main() { vec4 w = modelMatrix * vec4(position, 1.); vDir = normalize(w.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float clock; uniform vec3 top, mid, deep; varying vec3 vDir;
        ${CAUSTIC}
        void main() {
          float y = vDir.y;
          vec3 c = y > 0. ? mix(mid, top, smoothstep(0., .75, y)) : mix(mid, deep, smoothstep(0., .55, -y));
          if (y > .12) {
            vec2 sky = vDir.xz / y * 60.;
            c += vec3(.55, .85, .95) * seaCaustic(sky, clock * .35) * smoothstep(.12, .6, y) * .55;
          }
          c += vec3(.9, 1., 1.) * pow(max(y, 0.), 9.) * .55;
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`
    })));
    dome.name = 'SeaDome';
    dome.position.z = length / 2;
    dome.renderOrder = -100;
    dome.frustumCulled = false;
    scene.add(dome);

    // 光柱
    const shaftGeometry = own(new THREE.CylinderGeometry(4, 15, 1, 12, 1, true).translate(0, -.5, 0));
    const shaftMaterial = own(new THREE.ShaderMaterial({
      uniforms: { clock }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: `varying float vH, vDist, vEdge, vId;
        void main() {
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
          vH = -position.y; vDist = distance(w.xyz, cameraPosition); vId = float(gl_InstanceID);
          vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal);
          vEdge = abs(dot(n, normalize(cameraPosition - w.xyz)));
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `uniform float clock; varying float vH, vDist, vEdge, vId;
        void main() {
          float a = (1. - vH * .8) * (1. - vH * .8) * vEdge * vEdge * .3;
          a *= .6 + .4 * sin(clock * .6 + vId * 2.3);
          a *= (1. - smoothstep(160., 430., vDist)) * smoothstep(3., 26., vDist);
          gl_FragColor = vec4(vec3(.62, .92, 1.) * a, 1.);
        }`
    }));
    const shaftTop = maxY + 140;
    const shafts = Array.from({ length: Math.round(THREE.MathUtils.clamp(length / 45, 30, 160)) }, () => {
      const p = along(random()), s = between(.8, 2.3), x = p.x + between(-170, 170), z = p.z + between(-60, 60);
      return { x, y: shaftTop + between(0, 50), z, rz: .22 + between(-.06, .06), rx: between(-.08, .08),
        sx: s, sz: s, sy: shaftTop - floorAt(x, z) + 30, colour: '#ffffff' };
    });
    instanced(scene, own, shaftGeometry, shaftMaterial, shafts, 'LightShafts').frustumCulled = false;

    // 氣泡與海雪：在鏡頭周圍 140 公尺的方塊裡循環
    const BOX = 140, N = 2600;
    const pos = new Float32Array(N * 3), kind = new Float32Array(N), speed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = random() * BOX; pos[i * 3 + 1] = random() * BOX; pos[i * 3 + 2] = random() * BOX;
      kind[i] = random() < .2 ? 1 : 0; speed[i] = random();
    }
    const particleGeometry = own(new THREE.BufferGeometry());
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    particleGeometry.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
    particleGeometry.setAttribute('speed', new THREE.BufferAttribute(speed, 1));
    const pixelRatio = { value: 1 };
    const particles = new THREE.Points(particleGeometry, own(new THREE.ShaderMaterial({
      uniforms: { clock, pixelRatio, box: { value: BOX } }, transparent: true, depthWrite: false, fog: false,
      vertexShader: `uniform float clock, pixelRatio, box; attribute float kind, speed; varying float vKind, vFade;
        void main() {
          vec3 p = position;
          if (kind > .5) { p.y += clock * (2.4 + speed * 2.6); p.x += sin(clock * 3. + speed * 40.) * .3; }
          else { p.y -= clock * (.12 + speed * .2); p.x += sin(clock * .3 + speed * 20.) * 1.4; }
          vec3 rel = mod(p - cameraPosition + box * .5, box) - box * .5;
          vec4 mv = viewMatrix * vec4(cameraPosition + rel, 1.);
          vKind = kind; vFade = 1. - smoothstep(box * .26, box * .5, length(rel));
          float size = kind > .5 ? (1.2 + speed * 1.8) * 70. : (.5 + speed * .6) * 55.;
          gl_PointSize = clamp(pixelRatio * size / max(1., -mv.z), 1., 46.);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vKind, vFade;
        void main() {
          vec2 q = gl_PointCoord * 2. - 1.; float r = length(q);
          if (r > 1.) discard;
          float a; vec3 c;
          if (vKind > .5) { a = smoothstep(.55, .88, r) * (1. - smoothstep(.88, 1., r)) * .8 + .5 * exp(-14. * dot(q - vec2(-.35, .35), q - vec2(-.35, .35))); c = vec3(.85, .98, 1.); }
          else { a = exp(-4. * r * r) * .45; c = vec3(.8, .92, .95); }
          gl_FragColor = vec4(c, a * vFade);
        }`
    })));
    particles.name = 'BubblesAndSnow';
    particles.frustumCulled = false;
    particles.renderOrder = 10;
    scene.add(particles);

    /* ---- 海床 ---- */
    const width = maxX - minX + 1000, depth = length + 1000, cx = (minX + maxX) / 2, cz = length / 2;
    const sx = Math.min(90, Math.ceil(width / 24)), sz = Math.min(320, Math.ceil(depth / 24));
    const floorGeometry = own(new THREE.PlaneGeometry(width, depth, sx, sz).rotateX(-Math.PI / 2));
    const fp = floorGeometry.getAttribute('position'), sand = [], sandA = new THREE.Color('#c2ae82'), sandB = new THREE.Color('#7f8a72'), sc = new THREE.Color();
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i) + cx, z = fp.getZ(i) + cz;
      fp.setXYZ(i, x, floorAt(x, z), z);
      sc.copy(sandA).lerp(sandB, .5 + .5 * Math.sin(x * .021 + z * .017) * Math.cos(z * .009));
      sand.push(sc.r, sc.g, sc.b);
    }
    floorGeometry.setAttribute('color', new THREE.Float32BufferAttribute(sand, 3));
    floorGeometry.computeVertexNormals();
    const floorMaterial = animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true })), clock, '', {
      varying: 'varying vec3 vSeaPos;', vertex: 'vSeaPos = (modelMatrix * vec4(transformed, 1.)).xyz;', head: CAUSTIC,
      body: 'totalEmissiveRadiance += vec3(.45, .8, .85) * seaCaustic(vSeaPos.xz, clock * .5) * .55;'
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.name = 'SeaFloor';
    scene.add(floor);

    // 海帶、珊瑚、岩石：沿著軌道下方一叢一叢
    const kelp = [], rocks = [], brain = [], tubes = [], fans = [];
    const clusters = Math.round(THREE.MathUtils.clamp(length / 9, 120, 700));
    for (let k = 0; k < clusters; k++) {
      const p = along(random());
      const x0 = p.x + between(-200, 200), z0 = p.z + between(-60, 60);
      const type = random();
      const n = 3 + Math.floor(random() * 8);
      for (let i = 0; i < n; i++) {
        const a = random() * TAU, r = random() * 9, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r, y = floorAt(x, z);
        if (type < .45) kelp.push({ x, y: y - .5, z, ry: random() * TAU, sx: between(1, 1.8), sy: between(9, 28), sz: 1, colour: pick(KELP_COLOURS) });
        else if (type < .65) { const s = between(1.2, 3.2); brain.push({ x, y: y - s * .25, z, s, sy: s * .7, ry: random() * TAU, colour: pick(CORAL_COLOURS) }); }
        else if (type < .82) tubes.push({ x, y, z, s: between(.8, 1.6), sy: between(2, 6), ry: random() * TAU, colour: pick(CORAL_COLOURS) });
        else if (type < .92) fans.push({ x, y, z, s: between(1, 2.2), sy: between(2.5, 5), ry: random() * TAU, rz: between(-.25, .25), colour: pick(CORAL_COLOURS) });
        else rocks.push({ x, y: y - .6, z, sx: between(2, 9), sy: between(1, 4.5), sz: between(2, 8), ry: random() * TAU, rx: between(-.2, .2), colour: pick(ROCK_COLOURS) });
      }
    }
    const kelpMaterial = animate(own(new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide })), clock,
      `float kh = position.y; float kp = float(gl_InstanceID) * 1.37;
       transformed.x += sin(clock * 1.05 + kp + kh * 2.6) * .9 * kh * kh;
       transformed.z += cos(clock * .8 + kp) * .35 * kh * kh;`);
    instanced(scene, own, own(new THREE.PlaneGeometry(1.2, 1, 1, 8).translate(0, .5, 0)), kelpMaterial, kelp, 'Kelp').frustumCulled = false;
    const coralMaterial = own(new THREE.MeshStandardMaterial({ roughness: .75, flatShading: true }));
    instanced(scene, own, own(new THREE.SphereGeometry(1, 8, 6)), coralMaterial, brain, 'BrainCoral');
    instanced(scene, own, own(new THREE.CylinderGeometry(.32, .45, 1, 6).translate(0, .5, 0)), coralMaterial, tubes, 'TubeCoral');
    instanced(scene, own, own(new THREE.ConeGeometry(1, 1, 5).translate(0, .5, 0)), coralMaterial, fans, 'FanCoral');
    instanced(scene, own, own(new THREE.IcosahedronGeometry(1, 0)), own(new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true })), rocks, 'Rocks');

    /* ---- 水母（位置固定，縮放、漂浮、觸手都在顯示卡算） ---- */
    const jellies = Array.from({ length: Math.round(THREE.MathUtils.clamp(length / 22, 40, 300)) }, () => {
      const p = along(random()), side = random() < .5 ? -1 : 1;
      return { x: p.x + side * between(7, 50), y: p.y + between(-14, 20), z: p.z + between(-20, 20), s: between(1.1, 3), ry: random() * TAU, colour: pick(JELLY_COLOURS) };
    });
    const bob = 'float jp = float(gl_InstanceID) * 2.39; float jb = sin(clock * .55 + jp) * .45;';
    const bellMaterial = animate(own(new THREE.MeshStandardMaterial({ transparent: true, opacity: .62, roughness: .25, side: THREE.DoubleSide, depthWrite: false })), clock,
      `${bob} float pulse = sin(clock * 2.1 + jp); transformed.xz *= 1. + .15 * pulse; transformed.y *= 1. - .1 * pulse; transformed.y += jb;`,
      { head: '', body: 'totalEmissiveRadiance += vColor.rgb * .55;' });
    const bellProfile = [[0, 1], [.42, .96], [.78, .78], [.98, .45], [1.04, .12], [.88, 0]].map(([x, y]) => new THREE.Vector2(x, y));
    const bells = instanced(scene, own, own(new THREE.LatheGeometry(bellProfile, 12)), bellMaterial, jellies, 'JellyBells');
    const ribbons = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU, r = i === 6 ? 0 : .55;
      ribbons.push(new THREE.PlaneGeometry(.13, 3.4, 1, 10).translate(0, -1.75, 0).rotateY(a).translate(Math.cos(a) * r, .05, Math.sin(a) * r));
    }
    const tentacleMaterial = animate(own(new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false })), clock,
      `${bob} float hang = -position.y; transformed.x += sin(hang * 1.8 - clock * 2.4 + jp) * .16 * hang; transformed.z += cos(hang * 1.4 - clock * 2. + jp) * .11 * hang; transformed.y += jb;`);
    const tentacles = instanced(scene, own, merge(ribbons, own), tentacleMaterial, jellies, 'JellyTentacles');
    bells.frustumCulled = tentacles.frustumCulled = false;

    /* ---- 魚群（每格畫面重算位置） ---- */
    const fishMaterial = animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .25, flatShading: true, side: THREE.DoubleSide })), clock,
      `float fp = float(gl_InstanceID) * 1.618; transformed.x += sin(clock * 9. + fp) * .14 * smoothstep(.15, -.5, position.z);`);
    const schoolCount = Math.round(THREE.MathUtils.clamp(length / 85, 12, 60)), perSchool = 22;
    const schools = Array.from({ length: schoolCount }, (_, k) => {
      const p = along((k + .2 + .6 * random()) / schoolCount), side = random() < .5 ? -1 : 1;
      const [a, b] = pick(FISH_COLOURS), size = between(.9, 2.1);
      return {
        anchor: new THREE.Vector3(p.x + side * between(10, 34), p.y + between(-8, 16), p.z),
        radius: between(9, 22), speed: between(.16, .32) * (random() < .5 ? -1 : 1), phase: random() * TAU, size,
        fish: Array.from({ length: perSchool }, () => ({
          offset: new THREE.Vector3(between(-3.5, 3.5), between(-1.8, 1.8), between(-5, 5)).multiplyScalar(size * 1.3),
          wobble: random() * TAU, scale: size * between(.8, 1.15), colour: random() < .5 ? a : b
        }))
      };
    });
    const fish = new THREE.InstancedMesh(fishGeometry(own), fishMaterial, schoolCount * perSchool);
    fish.name = 'FishSchools';
    fish.frustumCulled = false;
    { const c = new THREE.Color(); let i = 0; for (const s of schools) for (const f of s.fish) fish.setColorAt(i++, c.set(f.colour)); }
    scene.add(fish);

    /* ---- 鯨魚 ---- */
    const whaleMaterial = animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, flatShading: true, side: THREE.DoubleSide })), clock,
      `float wp = float(gl_InstanceID) * 2.1; float tail = smoothstep(0., -12.5, position.z); transformed.y += sin(clock * 1.25 + wp) * 1.7 * tail * tail;`);
    const whales = Array.from({ length: Math.round(THREE.MathUtils.clamp(length / 600, 2, 10)) }, (_, k, all) => {
      const p = along((k + .3 + .4 * random()) / Math.round(THREE.MathUtils.clamp(length / 600, 2, 10))), side = random() < .5 ? -1 : 1;
      return { centre: new THREE.Vector3(p.x + side * between(40, 65), p.y + between(16, 34), p.z), radius: between(70, 100),
        speed: between(.045, .065) * (random() < .5 ? -1 : 1), phase: random() * TAU, scale: between(1.25, 1.7) };
    });
    const whaleMesh = new THREE.InstancedMesh(whaleGeometry(own), whaleMaterial, whales.length);
    whaleMesh.name = 'Whales';
    whaleMesh.frustumCulled = false;
    scene.add(whaleMesh);

    /* ---- 每格畫面 ---- */
    const m = new THREE.Matrix4(), eye = new THREE.Vector3(), spot = new THREE.Vector3(), at = new THREE.Vector3(), dir = new THREE.Vector3(), wiggle = new THREE.Vector3(), size = new THREE.Vector3();
    const place = (mesh, i, position, heading, scale) => {
      m.identity();
      m.lookAt(eye.copy(position).add(heading), position, UP);
      m.scale(size.setScalar(scale));
      m.setPosition(position);
      mesh.setMatrixAt(i, m);
    };
    function update(seconds) {
      let i = 0;
      for (const s of schools) {
        const a = seconds * s.speed + s.phase;
        at.set(s.anchor.x + s.radius * Math.cos(a), s.anchor.y + s.radius * .22 * Math.sin(2 * a), s.anchor.z + s.radius * Math.sin(a));
        dir.set(-Math.sin(a), .44 * Math.cos(2 * a), Math.cos(a)).multiplyScalar(Math.sign(s.speed)).normalize();
        for (const f of s.fish) {
          wiggle.set(Math.sin(seconds * 1.3 + f.wobble) * .5, Math.sin(seconds * .9 + f.wobble * 2) * .3, Math.cos(seconds * 1.1 + f.wobble) * .5);
          place(fish, i++, spot.copy(at).add(f.offset).add(wiggle), dir, f.scale);
        }
      }
      fish.instanceMatrix.needsUpdate = true;
      whales.forEach((w, k) => {
        const a = seconds * w.speed + w.phase;
        at.set(w.centre.x + w.radius * Math.cos(a), w.centre.y + 6 * Math.sin(a * 2.3), w.centre.z + w.radius * Math.sin(a));
        dir.set(-Math.sin(a), .1 * Math.cos(a * 2.3), Math.cos(a)).multiplyScalar(Math.sign(w.speed)).normalize();
        place(whaleMesh, k, at, dir, w.scale);
      });
      whaleMesh.instanceMatrix.needsUpdate = true;
    }
    update(0);

    return {
      palette: ['#7fe3d4', '#ffd39a', '#a8c5ff'],
      sky: { clock, pixelRatio, show, prepare: async () => {} },
      life: {
        ready: Promise.resolve(),
        reset() {},
        warmTextures() {},
        update(seconds, views, reducedMotion) { update(reducedMotion ? seconds * .3 : seconds); },
        dispose() {}
      }
    };
  }
};
