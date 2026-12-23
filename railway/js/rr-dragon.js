/* 礦車競速 — 獄炎魔龍（Meshy 模型＋自製下顎骨骼與 23 組動作，見 assets/models/CREDITS.md）
   「天空之城」的登場橋段：
     一、剛進異次元：魔龍從遠處飛來，咆哮著橫越畫面，消失在一側
     二、車子開上浮空島的草地：牠繞到後面，從斜後方的高空俯衝下來。鏡頭轉到車子前方往回看，看牠張嘴噴火，
         一路燒著軌道旁的草地追到車子後面；草地留下一條燒焦的痕跡
     三、魔龍掠過車子上方，往旁邊飛走，鏡頭轉回車後
   每條車道各自計時、各有一隻；畫某一台車的畫面時只看得到自己那一隻（focus），所以大螢幕分割畫面不會擠成一團。
   模型：長約 22 公尺（遊戲裡放大 1.5 倍）、頭朝 +z、原點在後腳的地面（飛的時候身體在 4.4 公尺高） */
import * as THREE from 'three';
import { rigged } from './rr-whale.js?v=rr35';
import { UP } from './rr-rift-kit.js?v=rr35';

export const DRAGON_ID = 'RR_Inferno-Dragon';
export const makeDragon = (model, own, clips = null) => rigged(model, own, { name: 'InfernoDragon', radius: 21, centre: [0, 6, 0], clips, tune(m) {
  m.metalness = 0; m.metalnessMap = null; m.roughness = .55; m.roughnessMap = null; m.side = THREE.DoubleSide;
  m.emissive.set('#ffe2d0'); m.emissiveMap = m.map; m.emissiveIntensity = .3;   // 暗紅色的皮，背光面也要看得清楚
} });

/* 魔龍登場時通知頁面放音效：fn(車道, 'far' | 'roar' | 'dive' | 'fire' | 'pass') */
export const dragonCue = { fn: null };

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const SIZE = 1.5, BODY = 4.6 * SIZE, FLY_AT = .035, FLYBY = 5.8, ATTACK = 11.6;
const FIRE_ON = 2.75, FIRE_OFF = 7.05, BREATH = FIRE_ON - 1.04;   // BREATH：空中噴火的動作從第幾秒開始（吸氣 1 秒後才噴）
const BURN_SIDE = 4.3, ROWS = 300, ACROSS = 8, SPRITES = 330;

/* 平滑曲線：keys = [[秒, 值]…]，速度連續 */
function path(keys) {
  const n = keys.length, m = keys.map((k, i) => i === 0 ? (keys[1][1] - k[1]) / (keys[1][0] - k[0]) : i === n - 1 ? (k[1] - keys[i - 1][1]) / (k[0] - keys[i - 1][0]) : (keys[i + 1][1] - keys[i - 1][1]) / (keys[i + 1][0] - keys[i - 1][0]));
  return t => {
    if (t <= keys[0][0]) return keys[0][1] + m[0] * (t - keys[0][0]);
    if (t >= keys[n - 1][0]) return keys[n - 1][1] + m[n - 1] * (t - keys[n - 1][0]);
    let i = 0; while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], u = (t - keys[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * keys[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * keys[i + 1][1] + (u3 - u2) * h * m[i + 1];
  };
}
/* 相對於車子：ahead 前方、side 往「燒草的那一側」、up 身體離軌道多高（公尺） */
const PASS = { ahead: path([[0, 430], [1.8, 235], [3.3, 100], [4.4, 66], [5.8, 52]]), side: path([[0, -310], [1.8, -135], [3.3, -16], [4.4, 66], [5.8, 215]]), up: path([[0, 112], [1.8, 62], [3.3, 33], [4.4, 32], [5.8, 54]]) };
const HUNT = { ahead: path([[0, -230], [2.2, -98], [2.75, -88], [5, -64], [7, -44], [8.3, 4], [9.6, 72], [11.6, 215]]), side: path([[0, 52], [2.2, 10], [2.75, 7], [5, 4], [7, 5], [8.3, 15], [9.6, 52], [11.6, 165]]), up: path([[0, 92], [2.2, 33], [2.75, 29], [5, 24], [7, 21.5], [8.3, 24], [9.6, 38], [11.6, 92]]) };
const IMPACT = path([[FIRE_ON, -58], [4.2, -40], [FIRE_OFF, -9.5]]);   // 火焰落點在車子前方幾公尺（負的 = 後面）

/* ---------- 火焰：一群面向鏡頭的圓片，一次畫完。每片：位置、大小、熱度（1 白熱 → 0 黑煙）、透明度、亂數 ---------- */
function flameMesh(own) {
  const g = own(new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(SPRITES * 4), 4), look = new THREE.InstancedBufferAttribute(new Float32Array(SPRITES * 3), 3);
  spot.setUsage(THREE.DynamicDrawUsage); look.setUsage(THREE.DynamicDrawUsage); g.setAttribute('spot', spot); g.setAttribute('look', look); g.instanceCount = 0;
  const material = own(new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 } }, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 spot; attribute vec3 look; varying vec2 vUv; varying vec3 vLook;
      void main() { vUv = position.xy; vLook = look; float a = look.z * 6.283; mat2 r = mat2(cos(a), -sin(a), sin(a), cos(a));
        vec4 p = viewMatrix * vec4(spot.xyz, 1.); p.xy += r * position.xy * spot.w; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float clock; varying vec2 vUv; varying vec3 vLook;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
      void main() {
        float r = length(vUv); if (r > 1.) discard;
        float n = n2(vUv * 2.6 + vLook.z * 37. + vec2(0., -clock * 1.7)) * .65 + n2(vUv * 5.5 - vLook.z * 19.) * .35;
        float body = smoothstep(1., .15, r + (n - .5) * .85), hot = clamp(vLook.x * (.45 + .9 * body) + (n - .5) * .35, 0., 1.);
        vec3 c = mix(vec3(.09, .07, .07), vec3(.62, .10, .02), smoothstep(.06, .3, hot));
        c = mix(c, vec3(1., .42, .05), smoothstep(.25, .5, hot)); c = mix(c, vec3(1., .80, .25), smoothstep(.48, .74, hot)); c = mix(c, vec3(1., .97, .82), smoothstep(.74, .97, hot));
        float a = body * vLook.y; gl_FragColor = vec4(c * a, a * mix(1., .72, smoothstep(.3, .8, hot)));
      }`
  }));
  const mesh = new THREE.Mesh(g, material); mesh.name = 'DragonFire'; mesh.frustumCulled = false; mesh.renderOrder = 6;
  let n = 0;
  return {
    mesh, begin(clock) { n = 0; material.uniforms.clock.value = clock; },
    add(x, y, z, size, heat, alpha, seed) { if (n >= SPRITES || alpha <= .004) return; spot.setXYZW(n, x, y, z, size); look.setXYZ(n++, heat, alpha, seed); },
    end() { g.instanceCount = n; spot.needsUpdate = look.needsUpdate = true; }
  };
}

/* ---------- 燒焦的痕跡：貼著草地的一條長帶，記住每一段是第幾秒燒到的，火會往兩旁慢慢擴散、邊緣的火星慢慢熄掉 ---------- */
function scorchMesh(own) {
  const wide = ACROSS + 1, g = own(new THREE.BufferGeometry()), P = new THREE.BufferAttribute(new Float32Array(ROWS * wide * 3), 3), T = new THREE.BufferAttribute(new Float32Array(ROWS * wide * 3), 3), index = [];
  P.setUsage(THREE.DynamicDrawUsage); T.setUsage(THREE.DynamicDrawUsage);
  for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < ACROSS; c++) { const a = r * wide + c; index.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide); }
  g.setAttribute('position', P); g.setAttribute('burnt', T); g.setIndex(index); g.setDrawRange(0, 0);
  const material = own(new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 }, last: { value: 0 } }, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    vertexShader: 'attribute vec3 burnt; varying vec3 vB; void main() { vB = burnt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float clock, last; varying vec3 vB;   // vB：左右 −1～1、沿著軌道幾公尺、第幾秒燒到
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
      void main() {
        float age = max(0., clock - vB.z), n = n2(vec2(vB.x * 2.2, vB.y * .55)) * .6 + n2(vec2(vB.x * 6., vB.y * 1.9)) * .4;
        float ends = smoothstep(0., 3.5, vB.y) * smoothstep(0., 3.5, last - vB.y), reach = (.3 + .62 * (1. - exp(-age * 1.1))) * mix(.35, 1., ends);
        float d = abs(vB.x) + (n - .5) * .62, a = 1. - smoothstep(reach - .22, reach, d);
        if (a < .01) discard;
        float grain = n2(vec2(vB.x * 14., vB.y * 5.)); vec3 c = mix(vec3(.055, .045, .04), vec3(.20, .16, .13), grain * grain * smoothstep(.1, .8, d / reach));
        float edge = smoothstep(reach - .42, reach - .06, d), glow = exp(-age * .55) * (edge * .9 + .35 * exp(-age * 1.6)) + .5 * exp(-age * .22) * smoothstep(.72, .9, grain) * (.6 + .4 * sin(clock * 5. + vB.y * 3.));
        c += vec3(1., .34, .04) * glow; gl_FragColor = vec4(c, a * .94);
      }`
  }));
  const mesh = new THREE.Mesh(g, material); mesh.name = 'DragonScorch'; mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.visible = false;
  let rows = 0;
  return {
    mesh, get rows() { return rows; }, clear() { rows = 0; g.setDrawRange(0, 0); mesh.visible = false; },
    /* centre：這一段的中心；across：往兩側的方向；ground(x, z) 地面高度 */
    row(centre, across, half, along, time, ground) {
      if (rows >= ROWS) return false;
      for (let c = 0; c < wide; c++) { const v = c / ACROSS * 2 - 1, x = centre.x + across.x * v * half, z = centre.z + across.z * v * half, y = ground(x, z), i = rows * wide + c; P.setXYZ(i, x, (Number.isNaN(y) ? centre.y : y) + .09, z); T.setXYZ(i, v, along, time); }
      rows++; P.needsUpdate = T.needsUpdate = true; g.setDrawRange(0, Math.max(0, rows - 1) * ACROSS * 6); material.uniforms.last.value = along; mesh.visible = rows > 1; return true;
    },
    tick(clock) { material.uniforms.clock.value = clock; }
  };
}

const rnd = i => { const v = Math.sin(i * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); };   // 固定的亂數
const _p = {}, _q = {}, _eye = new THREE.Vector3(), _look = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _mouth = new THREE.Vector3(), _hit = new THREE.Vector3(), _dir = new THREE.Vector3();

export function dragonScene(rift, own) {
  const model = rift.world.store?.cache.get(DRAGON_ID);
  if (!model) return null;
  const isle = rift.scene.userData.isle, floor = (x, z) => isle ? isle.ground(x, z) : NaN, tracks = [...rift.tracks.values()], per = new Map(); let shown = null;
  for (const [rig, track] of rift.tracks) {
    const dragon = makeDragon(model, own, ['Fly', 'FlyFast', 'FlyFire']), fire = flameMesh(own), scorch = scorchMesh(own), all = new THREE.Group();
    all.name = 'DragonScene'; all.visible = false; all.add(dragon.root, fire.mesh, scorch.mesh); rift.scene.add(all);
    per.set(rig, { rig, track, dragon, fire, scorch, all, mouth: dragon.root.getObjectByName('fx_mouth'), phase: 0, t0: 0, cues: new Set(), seen: 0, w: 0, mood: 0, trail: [] });
  }
  /* 軌道上某一點：位置、水平的前方、右手邊（往 +x 看是左邊；只要前後一致就好） */
  const at = (st, d) => {
    st.track.sample(st.rig.departure + d - 1.5, _p); st.track.sample(st.rig.departure + d + 1.5, _q);
    const fwd = new THREE.Vector3(_q.x - _p.x, 0, _q.z - _p.z).normalize();
    return { pos: new THREE.Vector3((_p.x + _q.x) / 2, (_p.y + _q.y) / 2, (_p.z + _q.z) / 2), fwd, right: new THREE.Vector3(-fwd.z, 0, fwd.x) };
  };
  /* 燒哪一側：外側的軌道燒靠裡面、兩條軌道之間的草地（那裡沒有樹和動物，鏡頭也站在這一側，焦痕看得最清楚）；中間的軌道燒 right 那一側 */
  const sideOf = (st, d) => { const mid = tracks[Math.floor(tracks.length / 2)]; if (st.track === mid) return 1; const f = at(st, d);
    for (let i = 0, m = st.rig.departure + d; i < 6; i++) { mid.sample(m, _p); _a.set(f.pos.x - _p.x, 0, f.pos.z - _p.z); m += _a.dot(f.fwd); }   // 各軌道的里程前後會差一點，找中間軌道最靠近的點來比
    return _a.dot(f.right) > 0 ? -1 : 1;
  };
  /* 魔龍的位置：靠近車子時沿著彎彎的軌道，遠的時候沿著直線 */
  const spot = (st, d, k, t, out) => {
    const ahead = k.ahead(t), on = clamp(ahead, -60, 25), f = at(st, d + on), side = k.side(t) * st.sgn;
    out.copy(f.pos).addScaledVector(f.fwd, ahead - on).addScaledVector(f.right, side); out.y += k.up(t) - BODY;
    const g = floor(out.x, out.z); if (!Number.isNaN(g)) out.y = Math.max(out.y, g + 9);
    return out;
  };
  const fly = (st, d, speed, k, t) => {
    spot(st, d, k, t, _a); spot(st, d + speed * .12, k, t + .12, _b); _dir.subVectors(_b, _a).normalize(); _dir.y = clamp(_dir.y, -.75, .6); _dir.normalize();
    const lateral = (k.side(t + .25) - 2 * k.side(t) + k.side(t - .25)) / .0625 * st.sgn;
    st.dragon.place(_a, _dir, SIZE, clamp(lateral * .016, -.85, .85));
  };
  const cue = (st, lane, name) => { if (st.cues.has(name)) return; st.cues.add(name); dragonCue.fn?.(lane, name); };
  const reset = st => { st.phase = 0; st.w = st.mood = 0; st.cues.clear(); st.scorch.clear(); st.trail.length = 0; st.all.visible = false; };

  function draw(st, lane, seconds) {
    const d = st.d, speed = (lane.speed || 0) / 3.6, { dragon, fire, scorch } = st;
    fire.begin(seconds); scorch.tick(seconds); dragon.root.visible = false;
    if (st.phase === 1) {
      const t = seconds - st.t0, roar = smoothstep(t, 2.2, 2.6) * (1 - smoothstep(t, 4.2, 4.7));
      dragon.root.visible = true; fly(st, d, speed, PASS, t);
      dragon.pose([['Fly', t - 1.55, 1 - roar], ['FlyFire', t - 1.55, roar, false]]);
      st.mood = .45 * smoothstep(t, .6, 2.6) * (1 - .4 * smoothstep(t, 4.6, 5.8));
    } else if (st.phase === 2) st.mood = .27;
    else if (st.phase === 3) {
      const t = seconds - st.t0, blow = smoothstep(t, BREATH, BREATH + .35) * (1 - smoothstep(t, BREATH + 5.7, BREATH + 6.3)), dive = 1 - smoothstep(t, 1.2, BREATH + .2) + smoothstep(t, 8.6, 9.4);
      st.w = smoothstep(t, .1, 1.75) * (1 - smoothstep(t, 7.6, 9.1)); st.mood = Math.max(.27 * (1 - smoothstep(t, 9, 11)), smoothstep(t, 0, 1.6) * (1 - smoothstep(t, 8.4, 11)));
      dragon.root.visible = true; fly(st, d, speed, HUNT, t);
      const u = t - BREATH; dragon.pose([['FlyFast', u, (1 - blow) * Math.min(1, dive)], ['Fly', u, (1 - blow) * Math.max(0, 1 - dive)], ['FlyFire', u, blow, false]]);
      /* 火焰的落點沿著軌道往前追，走過的地方就燒焦 */
      if (t > FIRE_ON - .1 && t < FIRE_OFF + .7) {
        const k = Math.min(t, FIRE_OFF), reach = (t < FIRE_OFF ? d + IMPACT(k) : st.lastHit ?? d + IMPACT(k));
        if (t < FIRE_OFF) st.lastHit = reach;
        const f = at(st, reach); _hit.copy(f.pos).addScaledVector(f.right, st.sgn * BURN_SIDE); const g = floor(_hit.x, _hit.z); _hit.y = Number.isNaN(g) ? _hit.y - .6 : g;
        if (t >= FIRE_ON + .28 && t < FIRE_OFF) {
          st.next ??= Math.ceil(reach);
          for (; st.next <= reach; st.next++) {
            const s = at(st, st.next), wob = .45 * Math.sin(st.next * .31) + .25 * Math.sin(st.next * .83 + 1);
            _a.copy(s.pos).addScaledVector(s.right, st.sgn * (BURN_SIDE + wob)); const y = floor(_a.x, _a.z);
            if (Number.isNaN(y)) continue;   // 島的外面沒有草地
            _a.y = y; st.first ??= st.next;
            if (!scorch.row(_a, s.right, 1.95 + .35 * Math.sin(st.next * .57), st.next - st.first, seconds, floor)) break;
            st.trail.push({ x: _a.x, y, z: _a.z, t: seconds, i: st.next });
          }
        }
        dragon.root.updateMatrixWorld(true); st.mouth?.getWorldPosition(_mouth);
        // 噴出來的火柱：越往前越粗、越往前越不熱
        const RATE = 1.75, N = 120;
        for (let i = 0; i < N; i++) {
          const v = (seconds * RATE + i / N + rnd(i) * .02) % 1, born = t - v / RATE; if (born < FIRE_ON || born > FIRE_OFF) continue;
          const e = v ** .92, fat = .25 + 2.1 * e, a = rnd(i + 50) * 6.283, r = Math.sqrt(rnd(i + 90)) * fat, swirl = Math.sin(seconds * 9 + i) * .35 * e;
          fire.add(lerp(_mouth.x, _hit.x, e) + Math.cos(a) * r + swirl, lerp(_mouth.y, _hit.y + .8, e) + Math.sin(a) * r * .8 + .9 * Math.sin(e * 3.1), lerp(_mouth.z, _hit.z, e) + Math.sin(a + 2) * r, .55 + 2.5 * e, 1.05 - .55 * e, .9 * Math.min(1, v * 12) * (1 - .35 * e), rnd(i + 7));
        }
        // 打在地上往四周炸開
        const on = smoothstep(t, FIRE_ON + .35, FIRE_ON + .7) * (1 - smoothstep(t, FIRE_OFF + .1, FIRE_OFF + .6));
        for (let i = 0; i < 30 && on > 0; i++) { const v = (seconds * 1.5 + i / 30) % 1, a = i * 2.4 + Math.floor(seconds * 1.5 + i / 30), r = 4.2 * Math.sqrt(v); fire.add(_hit.x + Math.cos(a) * r, _hit.y + .7 + 2.6 * v, _hit.z + Math.sin(a) * r, 1.1 + 2 * v, .95 - .75 * v, on * .8 * (1 - v), rnd(i + 200)); }
      }
    }
    /* 草地上的餘火與黑煙：燒到之後大約 4 秒慢慢熄掉 */
    if (st.trail.length && (st.phase === 3 || seconds - st.trail[st.trail.length - 1].t < 6)) {
      for (let n = st.trail.length - 1, k = 0; n >= 0 && k < 150; n--) {
        const r = st.trail[n], age = seconds - r.t, i = r.i; if (age > 6) break;
        const live = Math.min(1, age * 5) * (1 - smoothstep(age, 1.6, 4)), beat = (seconds * (1.3 + .5 * rnd(i)) + rnd(i + 3)) % 1, off = (rnd(i + 9) - .5) * (1.4 + Math.min(1.6, age));
        if (live > 0) { fire.add(r.x + off, r.y + .35 + 1.5 * beat * live, r.z + (rnd(i + 21) - .5), (.5 + .75 * rnd(i + 5)) * (1.15 - .6 * beat), .9 - .55 * beat, live * .85 * (1 - beat * .8), rnd(i + 31)); k++; }
        if (i % 3 === 0 && age > .5) { const v = (seconds * .4 + rnd(i + 40)) % 1; fire.add(r.x + off + v * 1.5, r.y + 1.2 + 5.5 * v, r.z, .8 + 2 * v, 0, .3 * Math.sin(v * 3.14) * (1 - smoothstep(age, 3, 6)), rnd(i + 41)); k++; }
      }
    }
    fire.end(); fire.mesh.visible = fire.mesh.geometry.instanceCount > 0;
  }

  return {
    update(lanes, seconds, progress) {
      for (const st of per.values()) {
        const lane = lanes.find(l => l.rig === st.rig), p = lane ? progress(lane) : -1;
        if (!lane || !lane.riftTrack || p < 0 || p > 1) { reset(st); continue; }
        st.d = lane.distance || 0; const speed = (lane.speed || 0) / 3.6;
        if (st.phase === 0) {
          if (p < FLY_AT) continue;
          st.phase = p < FLY_AT + .08 ? 1 : 2; st.t0 = seconds; st.sgn = sideOf(st, st.d); st.next = st.first = st.lastHit = null;
        }
        const t = seconds - st.t0;
        if (st.phase === 1) {
          if (t > .3) cue(st, lane, 'far');
          if (t > 2.6) { if (!st.cues.has('roar')) lane.fx?.shake(.14, 1.4); cue(st, lane, 'roar'); }
          if (t > FLYBY) st.phase = 2;
        }
        if (st.phase === 2) {   // 等車子開上島的草地：開始噴火時，落點也要在島上
          const z = isle ? at(st, st.d + speed * FIRE_ON).pos.z : 0;
          if (isle && z > isle.zOut - 60) st.phase = 4; else if (!isle || z > isle.zIn + 62) { st.phase = 3; st.t0 = seconds; st.sgn = sideOf(st, st.d + speed * 4.9 - 34); }   // 以燒得到的那一段為準（上島之前軌道還在交錯）
        } else if (st.phase === 3) {
          if (t > .15) cue(st, lane, 'dive');
          if (t > FIRE_ON - .1) { if (!st.cues.has('fire')) lane.fx?.shake(.1, 4.2); cue(st, lane, 'fire'); }
          if (t > 7.6) { if (!st.cues.has('pass')) lane.fx?.shake(.3, 1.3); cue(st, lane, 'pass'); }
          if (t > ATTACK) { st.phase = 4; st.w = st.mood = 0; }
        }
        if (st.seen > 0) { st.seen--; draw(st, lane, seconds); }   // 沒有人在看的車道不必算骨架與火焰
        else if (st.phase === 4) st.scorch.tick(seconds);
      }
    },
    /* 要畫某一台車的畫面之前：只留牠自己的魔龍，天色也照牠的進度變暗 */
    focus(view) {
      for (const st of per.values()) { const mine = st.rig === view.rig; st.all.visible = mine && st.phase > 0; if (mine) { st.seen = 3; rift.scene.userData.mood?.(st.mood); } }
    },
    /* 鏡頭：繞到車子前方往回看。回傳 null = 照平常的跟車鏡頭 */
    shot(view, desired, look) {
      const st = per.get(view.rig); if (!st || st.phase !== 3 || st.w <= .001 || rift.reducedMotion) return false;
      const f = at(st, view.distance ?? st.d), w = st.w, slim = 1 - smoothstep(view.camera?.aspect || 1.6, .6, 1.3);   // slim：大螢幕分割成窄長的格子時，鏡頭更靠近正前方，礦車、焦痕和魔龍才會都在畫面裡
      const turn = Math.PI * (1 - w) + lerp(.47, .1, slim) * w, r = lerp(16.8, lerp(15.5, 21, slim), w), s = st.sgn, join = smoothstep(w, 0, .12);
      _eye.copy(f.pos).addScaledVector(f.fwd, Math.cos(turn) * r).addScaledVector(f.right, s * Math.sin(turn) * r); _eye.y += lerp(6.4, 9.4, w);
      const g = floor(_eye.x, _eye.z); if (!Number.isNaN(g)) _eye.y = Math.max(_eye.y, g + 2);
      const back = at(st, (view.distance ?? st.d) - 30 * w * w + 9 * (1 - w)); _look.copy(back.pos).addScaledVector(f.right, st.sgn * lerp(3.5, 1.6, slim) * w); _look.y += lerp(1.6, 7.4, w * w);
      desired.lerp(_eye, join); look.lerp(_look, join); return true;
    },
    get state() { return [...per.values()].map(s => ({ phase: s.phase, w: s.w, rows: s.scorch.rows, sgn: s.sgn })); },
    reset() { for (const st of per.values()) reset(st); }
  };
}
