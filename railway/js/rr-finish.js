/* 礦車競速 — 大型終點：終點門、看台上的動物觀眾、旗海、彩帶、煙火
   取代引擎原本的小沙岩拱門（GoalArch）。模型 festival.glb 是本專案用 Blender 做的，頒獎舞台（rr-podium.js）也用同一個檔案；
   觀眾是 Kenney Cube Pets（CC0，和礦車駕駛同一套）。只影響畫面，終點線的位置照引擎的。
   三圈軌道並排：別條車道的終點門會出現在自己起跑後不久的路上，所以跑過半程之後才把終點門畫出來。 */
import * as THREE from 'three';
import { simplify, simplifyCrowd } from './rr-lod.js?v=rr42';

export const FESTIVAL_ID = 'RR_Festival';
export const FAN_KINDS = ['Bunny', 'Dog', 'Pig', 'Polar', 'Fox', 'Cow'].map(n => `Animal_CubePet_${n}_001`);
const waiting = new WeakMap();
/* 模型與觀眾先在背景載好；載不到回傳 null，場景就保留原本的小拱門 */
export function loadFestival(store) {
  if (!waiting.has(store)) waiting.set(store, store.load([FESTIVAL_ID, ...FAN_KINDS]).then(() => store.get(FESTIVAL_ID)).catch(e => { console.warn('終點模型沒有載入', e); waiting.delete(store); return null; }));
  return waiting.get(store);
}
/* 某條車道終點前後 s 公尺的位置 */
const nearGoal = (world, i, s) => { const L = world.config.length * 1000, r = world.route; return r.lanes ? r.lanes[i].sample(L + s) : r.sample((r.turnStarts[i] + L + s + r.length) % r.length); };
const laneCount = world => (world.route.lanes || world.route.turnStarts).length;
/* 建造地景之前呼叫：終點前後不要種樹、不要蓋房子（引擎和豐富地景都會避開 finishZones） */
export function clearFinish(world) {
  const more = [];
  for (let i = 0; i < laneCount(world); i++) for (const s of [-68, -52, -36, -18, 18, 36]) { const p = nearGoal(world, i, s); more.push({ ...p }); }
  world.finishZones = [...world.finishZones, ...more];
}

/* ---------- 共用材質 ---------- */
export const paint = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
/* 燈泡：頂點顏色的紅色存相位，單雙顆輪流亮 */
export function bulbMaterial(time, on = '#ffe9a0', off = '#b8651c') {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.uT = time; s.uniforms.uOn = { value: new THREE.Color(on) }; s.uniforms.uOff = { value: new THREE.Color(off) };
    s.fragmentShader = 'uniform float uT; uniform vec3 uOn, uOff;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(uOff, uOn, smoothstep(.35, .65, abs(fract(uT * 1.1 + vColor.r * .5) - .5) * 2.));');
  };
  return m;
}
export function signTexture(title, sub, w = 1024, h = 272) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const text = (s, y, size, fill, line, gap) => { g.font = `900 ${size}px "Microsoft JhengHei", "Noto Sans TC", "PingFang TC", system-ui, sans-serif`; g.letterSpacing = gap + 'px'; g.lineWidth = size * .13; g.strokeStyle = line; g.strokeText(s, w / 2 + gap / 2, y); g.fillStyle = fill; g.fillText(s, w / 2 + gap / 2, y); };
  text(title, h * .41, h * .6, '#ffd84a', '#7a3a05', h * .16);
  text(sub, h * .84, h * .2, '#ffffff', '#1b2c55', h * .09);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* ---------- 動物觀眾 ---------- */
/* 把一隻方塊動物的各部位（擺成模型自帶的 static 姿勢）併成一個幾何，一種動物一次畫完 */
export function petGeometry(asset) {
  const root = asset.root.clone(true), clip = asset.animations?.find(c => c.name === 'static');
  if (clip) { const mx = new THREE.AnimationMixer(root), a = mx.clipAction(clip); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); mx.setTime(0); }
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), pos = [], nor = [], uv = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(); let material = null;
  root.traverse(o => {
    if (!o.isMesh) return;
    material ??= Array.isArray(o.material) ? o.material[0] : o.material; nm.getNormalMatrix(o.matrixWorld);
    const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count;
    for (let k = 0; k < n; k++) {
      const i = g.index ? g.index.getX(k) : k;
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld); pos.push(v.x - (box.min.x + box.max.x) / 2, v.y - box.min.y, v.z - (box.min.z + box.max.z) / 2);
      v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
    }
  });
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return { geometry, map: material?.map || null, tall: box.max.y - box.min.y, wide: box.max.x - box.min.x };
}
/* seats：[{ x, y, z, yaw }]；excite：0 坐著輕輕晃、1 又跳又叫。回傳一個群組與釋放函式 */
export function animalCrowd(store, seats, time, excite, size = .92, random = Math.random) {
  const group = new THREE.Group(), own = [], swaps = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0); group.name = 'AnimalCrowd';
  const kinds = FAN_KINDS.filter(id => { try { return !!store.get(id); } catch { return false; } }), lists = kinds.map(() => []);
  seats.forEach(a => { if (lists.length) lists[Math.floor(random() * lists.length)].push(a); });
  kinds.forEach((id, k) => {
    if (!lists[k].length) return;
    const pet = petGeometry(store.get(id)), material = new THREE.MeshLambertMaterial({ map: pet.map }), beat = new Float32Array(lists[k].length).map(() => random() * 6.28);
    pet.geometry.setAttribute('beat', new THREE.InstancedBufferAttribute(beat, 1));
    material.onBeforeCompile = sh => {
      sh.uniforms.uT = time; sh.uniforms.uJoy = excite;
      sh.vertexShader = 'uniform float uT, uJoy; attribute float beat;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float hop = max(0., sin(uT * (6.2 + sin(beat) * .9) + beat)), tall = transformed.y;
        float sway = sin(uT * (2.1 + .3 * cos(beat)) + beat) * mix(.05, .16, uJoy);
        transformed.y *= 1. + (hop - .35) * .16 * uJoy; transformed.x += sway * tall; transformed.y += hop * .62 * uJoy;`);
    };
    const mesh = new THREE.InstancedMesh(pet.geometry, material, lists[k].length);
    lists[k].forEach((a, i) => { const f = size * (.9 + random() * .22) / Math.max(1.2, pet.wide); m.compose(p.set(a.x, a.y, a.z), q.setFromAxisAngle(up, a.yaw + (random() - .5) * .5), s.setScalar(f)); mesh.setMatrixAt(i, m); });
    mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 1; group.add(mesh); const lite = simplifyCrowd(pet.geometry, .2); if (lite) { own.push(lite); swaps.push([mesh, pet.geometry, lite]); } own.push(pet.geometry, material, mesh);
  });
  return { group, swaps, dispose: () => own.forEach(o => o.dispose()) };
}

/* ---------- 煙火：最多同時 8 發，全部在顯示卡上算 ---------- */
const COLOURS = ['#ff4d4d', '#ffd23f', '#3fd07f', '#46b4ff', '#ff6fd0', '#ff9a3c', '#b18bff', '#ffffff'];
export class Fireworks {
  constructor(size = 1) {
    const N = 8, EACH = 96, TAIL = 4, n = N * (EACH * TAIL + 10), dir = new Float32Array(n * 3), info = new Float32Array(n * 3); let k = 0;
    for (let b = 0; b < N; b++) {
      for (let i = 0; i < EACH; i++) {
        const y = 1 - 2 * (i + .5) / EACH, a = i * 2.399963, r = Math.sqrt(1 - y * y), f = i % 3 === 0 ? .55 : .9 + .16 * Math.random();
        for (let j = 0; j < TAIL; j++) { dir.set([r * Math.cos(a) * f, y * f, r * Math.sin(a) * f], k * 3); info.set([b, j / TAIL, 0], k * 3); k++; }
      }
      for (let j = 0; j < 10; j++) { dir.set([0, 0, 0], k * 3); info.set([b, j / 10, 1], k * 3); k++; }   // 往上竄的光
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dir, 3)); g.setAttribute('info', new THREE.BufferAttribute(info, 3));
    this.at = Array.from({ length: N }, () => new THREE.Vector4(0, -999, 0, 0)); this.tint = Array.from({ length: N }, () => new THREE.Vector3()); this.when = Array.from({ length: N }, () => ({ value: -99 }));
    this.uniforms = { uT: { value: 0 }, uAt: { value: this.at }, uTint: { value: this.tint }, uStart: { value: new Float32Array(N).fill(-99) }, uPx: { value: 700 } };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, fog: false,
      vertexShader: `uniform float uT, uPx, uStart[${N}]; uniform vec4 uAt[${N}]; uniform vec3 uTint[${N}]; attribute vec3 info; varying vec4 vC;
        void main() {
          int b = int(info.x + .5); vec4 at = uAt[b]; float t = uT - uStart[b], life = 2.1; vec3 p; float s, a;
          if (info.z > .5) { float u = t + .75 - info.y * .22; p = at.xyz - vec3(0., at.w * 2.6 * (1. - smoothstep(0., .75, u)), 0.); a = step(0., u) * step(t, 0.) * (1. - info.y); s = .5 * (1. - .6 * info.y); }
          else { float u = max(0., t - info.y * .16); float r = at.w * (1. - exp(-u * 2.6)); p = at.xyz + position * r - vec3(0., 1.9 * u * u, 0.);
            a = step(0., t) * (1. - smoothstep(life * .45, life, t)) * (1. - info.y * .85) * (.75 + .25 * sin(uT * 40. + position.x * 90.)); s = (.62 - .4 * info.y) * (1. + .5 * exp(-t * 6.)); }
          vC = vec4(mix(uTint[b], vec3(1.), .8 * exp(-max(t, 0.) * 9.) + (info.z > .5 ? .4 : 0.)), a);
          vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = a > .01 ? clamp(s * uPx * ${size.toFixed(2)} / -mv.z, 2.5, 40.) : 0.;
          if (a <= .01) gl_Position = vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: `varying vec4 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; float k = smoothstep(1., .25, d), core = smoothstep(.5, 0., d); if (k * vC.a < .01) discard; vec3 c = mix(vC.rgb, vec3(1.), core * .22); float a = k * vC.a; gl_FragColor = vec4(c * a, a * .85); #include <colorspace_fragment>\n }`.replace('; #include', ';\n#include') });
    this.points = new THREE.Points(g, this.material); this.points.frustumCulled = false; this.points.renderOrder = 7; this.points.name = 'Fireworks'; this.next = 0; this.queue = []; this.clock = 0;
  }
  /* 在 (x,y,z) 開一發，radius 公尺，wait 秒後爆開 */
  burst(x, y, z, radius, wait = 0, colour = COLOURS[Math.floor(Math.random() * COLOURS.length)]) { this.queue.push({ x, y, z, radius, at: this.clock + Math.max(wait, .76), colour }); }
  update(dt, height) {
    this.clock += dt; this.uniforms.uT.value = this.clock; if (height) this.uniforms.uPx.value = height;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i]; if (q.at - this.clock > .76) continue;
      const n = this.next++ % this.at.length; this.queue.splice(i, 1); this.at[n].set(q.x, q.y, q.z, q.radius); const c = new THREE.Color(q.colour); this.tint[n].set(c.r, c.g, c.b); this.uniforms.uStart.value[n] = q.at; this.last = q.at;
    }
    this.points.visible = this.queue.length > 0 || this.clock - (this.last ?? -99) < 2.4;
  }
  dispose() { this.points.geometry.dispose(); this.material.dispose(); }
}

/* ---------- 終點 ---------- */
const V = new THREE.Vector3();
export class FinishLine {
  constructor(world, store) {
    const model = store.get(FESTIVAL_ID).root, part = n => model.getObjectByName(n), group = this.group = new THREE.Group(); group.name = 'FinishLine';
    const time = this.time = { value: 0 }, joy = this.joy = { value: 0 }, own = this.own = []; this.world = world; this.clock = 0;
    const solid = paint(), bulbs = bulbMaterial(time), sign = new THREE.MeshBasicMaterial({ map: signTexture('終點', 'FINISH'), transparent: true, depthWrite: false }), board = new THREE.PlaneGeometry(9, 2.39); own.push(solid, bulbs, sign, sign.map, board);
    const keep = m => { m.updateMatrix(); m.matrixAutoUpdate = false; return m; }, shape = n => { const o = part(n); if (!o.geometry.userData.scaled) { o.geometry = o.geometry.clone(); const a = o.geometry.attributes.position, f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i) * o.scale.x; f[i * 3 + 1] = a.getY(i) * o.scale.y; f[i * 3 + 2] = a.getZ(i) * o.scale.z; } o.geometry.setAttribute('position', new THREE.BufferAttribute(f, 3)); o.scale.set(1, 1, 1); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere(); o.geometry.userData.scaled = true; } return o.geometry; };
    const red = new THREE.MeshLambertMaterial({ color: '#ff3b46', emissive: '#7a0d16', side: THREE.DoubleSide }), strip = new THREE.PlaneGeometry(4.1, .34, 14, 1); strip.translate(2.05, 0, 0); own.push(red, strip);
    const stands = [], seats = [], flags = [], towers = [], count = laneCount(world), L = this.length = world.config.length * 1000;
    const far = (x, z, r) => world.route.distanceTo(x, z, 14) > r;
    const goals = Array.from({ length: count }, (_, i) => nearGoal(world, i, 0));
    goals.forEach(p => { for (const s of [-1, 1]) towers.push([p.x + p.nx * s * 6.4, p.z + p.nz * s * 6.4]); });
    this.gates = goals.map((p, i) => {
      const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; g.name = 'FinishGate';
      const gate = new THREE.Mesh(shape('Gate'), solid); gate.castShadow = true;
      const a = new THREE.Mesh(board, sign), b = new THREE.Mesh(board, sign); a.position.set(0, 8.55, .53); b.position.set(0, 8.55, -.53); b.rotation.y = Math.PI;
      g.add(keep(gate), keep(new THREE.Mesh(shape('GateBulbs'), bulbs)), keep(a), keep(b));
      const ribbon = [1, -1].map(s => { const h = new THREE.Group(); h.position.set(s * 4.1, 1, -2.6); const r = new THREE.Mesh(strip, red); r.rotation.y = s > 0 ? Math.PI : 0; h.add(r); g.add(h); return h; });
      group.add(g);
      world.airspace?.addBounds(new THREE.Box3(new THREE.Vector3(p.x - 8, p.y, p.z - 8), new THREE.Vector3(p.x + 8, p.y + 16, p.z + 8)));
      return { g, p, ribbon, passed: true };
    });
    const random = (seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; })(77 + Math.round(Math.abs(goals[0].x) * 7));
    // 看台：終點前後、軌道兩側，空得下又夠平才放
    goals.forEach((_, i) => { let n = 0;
      for (const s of [-10.5, 10.5, -23, 23, -35.5]) for (const side of [1, -1]) {
        if (n >= 5) break;
        const p = nearGoal(world, i, s), cells = [];
        for (let u = 0; u <= 5; u += 1.25) for (let w = -5.5; w <= 5.5; w += 2.75) cells.push([p.x + p.nx * side * (8.4 + u) + p.tx * w, p.z + p.nz * side * (8.4 + u) + p.tz * w, u]);
        if (!cells.every(([x, z]) => far(x, z, 3.4) && !towers.some(t => Math.hypot(t[0] - x, t[1] - z) < 2.7) && !stands.some(o => o.cells.some(q => Math.hypot(q[0] - x, q[1] - z) < 2.4)))) continue;
        const hs = cells.map(([x, z, u]) => [world.groundHeight(x, z), u]), front = hs.filter(h => !h[1]).map(h => h[0]), lo = Math.min(...hs.map(h => h[0])), foot = Math.min(lo + .55, Math.max(...front));
        if (p.y - lo > 3.5 || hs.some(([h, u]) => h - foot > .3 + .45 * u)) continue;   // 後排比較高：往後升高的緩坡可以，坡面不能高過座位
        const yaw = Math.atan2(-p.nz * -side, p.nx * -side);   // 看台的 +X 要朝向軌道
        stands.push({ x: p.x + p.nx * side * 8.4, y: foot, z: p.z + p.nz * side * 8.4, yaw, cells, lane: i }); n++;
      }
    });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
    if (stands.length) {
      const mesh = new THREE.InstancedMesh(shape('Stand'), solid, stands.length);
      stands.forEach((s, i) => {
        m.compose(V.set(s.x, s.y, s.z), q.setFromAxisAngle(Y, s.yaw), one); mesh.setMatrixAt(i, m);
        for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) if (random() < .5) { V.set(-.73 - r * 1.15, .9 + r * .62, -4.4 + k * 1.1).applyMatrix4(m); seats.push({ x: V.x, y: V.y, z: V.z, yaw: s.yaw + Math.PI / 2 }); }
      });
      mesh.computeBoundingSphere(); mesh.name = 'FinishStands'; group.add(mesh); own.push(mesh); this.stands = mesh;
    }
    this.crowd = animalCrowd(store, seats, time, joy, .95, random); group.add(this.crowd.group);
    if (this.stands) { const lite = simplify(this.stands.geometry, .2); if (lite) { own.push(lite); this.crowd.swaps.push([this.stands, this.stands.geometry, lite]); } }
    // 旗海
    goals.forEach((_, i) => { for (let s = -66; s <= -6; s += 6) for (const side of [1, -1]) { if (Math.abs(s) < 4) continue; const p = nearGoal(world, i, s), x = p.x + p.nx * side * 5.4, z = p.z + p.nz * side * 5.4; if (far(x, z, 4.6) && !stands.some(o => o.cells.some(c => Math.hypot(c[0] - x, c[1] - z) < 1.6))) flags.push({ x, y: world.groundHeight(x, z), z, yaw: p.yaw + (side > 0 ? 0 : Math.PI), c: ['#ff4b4b', '#ffc92e', '#2f8bff', '#25c08a'][(flags.length >> 1) % 4] }); } });
    if (flags.length) {
      const cloth = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
      cloth.onBeforeCompile = sh => { sh.uniforms.uT = time; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .29; transformed.z += sin(uT * 5. + ph - transformed.x * 3.4) * .22 * transformed.x; transformed.y -= .1 * transformed.x;'); };
      const poles = new THREE.InstancedMesh(shape('Flag'), solid, flags.length), sheets = new THREE.InstancedMesh(shape('FlagCloth'), cloth, flags.length), c = new THREE.Color();
      flags.forEach((f, i) => { m.compose(V.set(f.x, f.y, f.z), q.setFromAxisAngle(Y, f.yaw), one); poles.setMatrixAt(i, m); sheets.setMatrixAt(i, m); sheets.setColorAt(i, c.set(f.c)); });
      for (const o of [poles, sheets]) { o.computeBoundingSphere(); o.boundingSphere.radius += 1; group.add(o); own.push(o); } own.push(cloth); this.flags = [poles, sheets];
    }
    this.works = new Fireworks(1.5); group.add(this.works.points);
    this.info = { stands: stands.length, fans: seats.length, flags: flags.length };
    for (const o of world.group.children) if (o.name === 'GoalArch' || o.name === 'GoalFans') o.visible = false;   // 引擎原本的小拱門和方塊觀眾
    group.visible = false; world.group.add(group);
  }
  /* 畫某一格畫面之前：跑過半程才看得到終點門，太遠時省略觀眾和旗子 */
  focus(view) {
    const on = !view.riftTrack && view.motion.odometer > this.length * .55; this.group.visible = on;
    if (!on) return;
    this.gates.forEach((e, i) => { for (const h of e.ribbon) h.visible = i === view.index; });   // 只看得到自己的終點彩帶，經過別人的門時不會被擋
    const left = Math.abs(this.length - view.motion.odometer); this.crowd.group.visible = left < 420;
    if (left > 70 !== this.lite) { this.lite = left > 70; for (const [mesh, near, far] of this.crowd.swaps) mesh.geometry = this.lite ? far : near; }   // 遠遠看用簡化的觀眾
    if (this.flags) for (const f of this.flags) f.visible = left < 600;
  }
  /* 追車鏡頭穿過終點門（環形賽道會先經過別條車道的門）：壓低，從布條下面過去 */
  duck(eye, view) {
    if (view.motion.odometer <= this.length * .55) return;
    for (const { p } of this.gates) { const d = Math.hypot(eye.x - p.x, eye.z - p.z); if (d < 26) eye.y += (Math.min(eye.y, p.y + 4.3) - eye.y) * (1 - THREE.MathUtils.smoothstep(d, 9, 26)); }
  }
  update(dt, lanes, racing, height) {
    this.clock += dt; this.time.value = this.clock % 1000; let near = 0;
    lanes.forEach((lane, i) => {
      const e = this.gates[i]; if (!e) return;
      const d = lane.motion.odometer, left = this.length - d, on = racing && lane.present && !lane.riftTrack;
      if (on && left < 150 && left > -80) near = 1;
      // 彩帶：車頭碰到就從中間斷開，往兩邊甩
      const cut = on ? Math.min(1, Math.max(0, (d - this.length + 4) / 9)) : 0, w = 1 - (1 - cut) * (1 - cut);
      e.ribbon.forEach((h, k) => { const s = k ? -1 : 1; h.rotation.y = s * w * 1.9; h.rotation.x = 0; h.position.y = 1 - w * .55; h.scale.x = 1 - .25 * w; });
      const passed = on && d >= this.length;
      if (passed && !e.passed && lane.speed > 3) this.show(i);
      if (!passed && left > 30 || passed) e.passed = passed;
    });
    this.joy.value += ((near ? 1 : .12) - this.joy.value) * Math.min(1, dt * 2.5);
    this.works.update(dt, height);
  }
  /* 放八秒煙火 */
  show(i) {
    const { p } = this.gates[i], r = Math.random;
    for (let k = 0; k < 13; k++) { const side = (k % 2 ? 1 : -1) * (7 + r() * 13), along = -26 + r() * 34; this.works.burst(p.x + p.nx * side + p.tx * along, p.y + 17 + r() * 12, p.z + p.nz * side + p.tz * along, 8 + r() * 6, .1 + k * .55 + r() * .2); }
  }
  dispose() { this.crowd.dispose(); this.works.dispose(); this.own.forEach(o => o.dispose()); }
}
