/* 礦車競速 — 車站：候車的動物、站長、站名牌、列車動態看板、時鐘、長椅、販賣機、燈串
   引擎的月台、雨棚、售票亭照舊；原本的立牌每站都寫「青湖站」、站名是一張永遠面向鏡頭的紙片、觀眾是積木人，這裡全部換掉。
   動物是 Kenney Cube Pets（CC0，和終點觀眾同一套，見 rr-finish.js），手、帽子、旗子、背包和月台上的東西都由程式產生。
   礦車靠近時，動物會轉頭看著車、舉手揮、跳起來；全部在顯示卡上算，一站六次繪製。 */
import * as THREE from 'three';
import { clamp, lerp, randomGenerator } from '../engine/core.js?v=13.0.0';
import { simplifyCrowd } from './rr-lod.js?v=rr42';
import { FAN_KINDS, petGeometry } from './rr-finish.js?v=rr42';
import { Kit } from './rr-parts.js?v=rr42';
import { stoneAt } from './rr-ground.js?v=rr42';

const C = hex => new THREE.Color(hex), SIZE = .92 / 1.25;
const FONT = '"Microsoft JhengHei", "Noto Sans TC", "PingFang TC", system-ui, sans-serif';

/* 車站底下的地坪：引擎是一塊素面的米色板子，這裡鋪成一格一格的石板，顏色跟著當地的石頭 */
function pave(world) {
  for (const o of world.group.children) {
    if (o.geometry?.type !== 'BoxGeometry' || o.geometry.parameters.height !== .18 || !o.material?.isMeshStandardMaterial) continue;
    o.material.color.copy(stoneAt(world, o.position.x, o.position.z)).multiplyScalar(.92);
    const w = o.geometry.parameters.width / 2, d = o.geometry.parameters.depth / 2;
    o.material.onBeforeCompile = s => {
      s.uniforms.uPad = { value: new THREE.Vector2(w, d) };
      s.vertexShader = 'varying vec3 vPave;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPave = vec3(position.x, normal.y, position.z);');
      s.fragmentShader = 'varying vec3 vPave; uniform vec2 uPad; float paveHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4373.5); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if (vPave.y > .5) {
          vec2 size = vec2(.92, 1.45), q = vPave.xz / size; q.y += .5 * mod(floor(q.x), 2.); vec2 id = floor(q), e = (.5 - abs(fract(q) - .5)) * size;
          float w = max(fwidth(vPave.x), fwidth(vPave.z)), fine = 1. - smoothstep(.12, .7, w), gap = smoothstep(.012, .05 + w, min(e.x, e.y));
          vec2 side = uPad - abs(vPave.xz); float rim = smoothstep(.0, 1.6, min(side.x, side.y));
          diffuseColor.rgb *= mix(1., (.8 + .34 * paveHash(id)) * mix(.5, 1., gap), fine) * mix(.72, 1., rim);
        }`);
    };
    o.material.customProgramCacheKey = () => 'rr-pave'; o.material.needsUpdate = true;
  }
}

/* 村莊小路和通往車站的路：引擎是同一種米色的素面長條，改成當地石頭的顏色，路面有小石子，兩邊碎碎地散進地裡 */
function gravelPaths(world) {
  const c = new THREE.Color(), dirt = new THREE.Color('#7d6a52');
  for (const o of world.group.children) {
    if (o.name !== 'village-lane' && o.name !== 'station-access-path') continue;
    const P = o.geometry.attributes.position, tint = new Float32Array(P.count * 3), edge = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) { c.copy(stoneAt(world, P.getX(i), P.getZ(i))).lerp(dirt, .22).multiplyScalar(.9).toArray(tint, i * 3); edge[i] = i % 2 ? 1 : -1; }
    o.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3)); o.geometry.setAttribute('edge', new THREE.BufferAttribute(edge, 1));
    const m = o.material; if (m.vertexColors) continue;
    m.vertexColors = true; m.color.set('#ffffff');
    m.onBeforeCompile = s => {
      s.vertexShader = 'attribute float edge; varying vec3 vLane;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLane = vec3(position.x, edge, position.z);');
      s.fragmentShader = 'varying vec3 vLane; float laneHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4373.5); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float grit = laneHash(floor(vLane.xz * 9.)), wide = laneHash(floor(vLane.xz * 2.3)), near = 1. - smoothstep(.05, .3, fwidth(vLane.x) + fwidth(vLane.z)), e = abs(vLane.y);
        if (e > .74 + .26 * mix(.7, grit, near)) discard;
        diffuseColor.rgb *= mix(1., .84 + .3 * grit, near) * (.94 + .1 * wide) * (1. - .2 * smoothstep(.5, .95, e));`);
    };
    m.customProgramCacheKey = () => 'rr-lane'; m.needsUpdate = true;
  }
}

/* 月台上的東西。x：離月台靠軌道那一側的邊緣幾公尺（月台寬 3），z：沿著軌道（月台 -8～12，雨棚 -4～8），月台面高 .9 */
const TOP = .9, GATE = -6.2;
function platformKit(board, plain) {
  const k = new Kit(), wood = '#d99a35', wood2 = '#b9782a', steel = '#1d3b45', teal = '#12808c', cream = '#f4ead2';
  if (!plain) {   // 站名與看板的門架
    for (const x of [.32, 2.78]) { k.box(x, TOP, GATE, .2, 6.25, .2, wood); k.box(x, TOP, GATE, .34, .3, .34, steel); k.box(x, 5.42, GATE, .28, .12, .28, steel); }
    k.box(1.55, 5.5, GATE, 2.7, .14, .16, wood2); k.box(1.55, 3.5, GATE, 2.7, .12, .16, wood2);
    k.box(board.x, 5.62, GATE, board.w + .2, 1.62, .16, steel); k.box(board.x, 7.24, GATE, board.w + .36, .1, .5, teal);
    k.box(1.55, 3.68, GATE, 3.72, 1.76, .2, '#101a20');
    for (const s of [-1, 1]) for (const u of [-.32, 0, .32]) { k.box(board.x + u * board.w, 7.2, GATE + s * .42, .3, .07, .16, '#ffe2a0', 1.6); }
    k.tube(board.x, 7.34, GATE, .1, .1, .22, steel, 6); k.box(board.x, 7.5, GATE, .9, .9, .16, steel);
  }
  for (const [x, z] of [[2.88, -5.35], [2.88, 11.6]]) {   // 往月台裡面彎的路燈
    k.tube(x, TOP, z, .09, .07, 3.7, steel, 6); k.box(x - .42, TOP + 3.62, z, .95, .07, .07, steel); k.tube(x - .82, TOP + 3.3, z, .34, .1, .3, teal, 8); k.tube(x - .82, TOP + 3.2, z, .16, .2, .11, '#ffe6a8', 8, 2.4);
  }
  for (const z of [2, 6]) {   // 長椅，面向軌道
    for (const s of [-.8, .8]) { k.box(2.28, TOP, z + s, .46, .42, .08, steel); k.box(2.55, TOP + .42, z + s, .07, .52, .08, steel); }
    for (const x of [2.13, 2.29, 2.45]) k.box(x, TOP + .42, z, .13, .06, 1.95, wood); for (const y of [.6, .8]) k.box(2.53, TOP + y, z, .06, .14, 1.95, wood);
  }
  /* 販賣機 */
  k.box(2.5, TOP, -1.95, .72, 1.9, 1.05, '#d8414b'); k.box(2.125, TOP + .78, -1.95, .05, .96, .86, '#f3fbff', .9); k.box(2.125, TOP + .22, -1.95, .05, .26, .7, '#3a1218'); k.box(2.12, TOP + 1.76, -1.95, .06, .1, .9, '#fff2c8', 1.2);
  const drinks = ['#ff7a3c', '#39a7e0', '#57c25a', '#f6c833', '#9a63d8'];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) k.tube(2.075, TOP + .83 + r * .3, -2.28 + i * .165, .045, .045, .19, drinks[(i + r * 2) % 5], 5, .25);
  /* 行李 */
  const bag = (x, z, w, h, d, hex, strap) => { k.box(x, TOP + .06, z, w, h, d, hex); k.box(x, TOP + .06, z - d * .27, w + .02, h + .02, .06, strap); k.box(x, TOP + .06, z + d * .27, w + .02, h + .02, .06, strap); k.box(x, TOP + .06 + h, z, .05, .08, d * .34, '#3a2a22'); for (const s of [-1, 1]) k.tube(x, TOP, z + s * d * .36, .05, .05, .06, '#222222', 6); };
  bag(1.75, -3.05, .3, .56, .74, '#8a5633', '#e0b04a'); bag(1.8, 4.05, .28, .48, .64, '#2f7f86', '#f2d08a'); bag(1.72, 9.3, .34, .62, .8, '#b8433f', '#f5dfb2'); bag(2.12, 9.45, .26, .42, .56, '#e0a033', '#7a4a20');
  k.box(2.3, TOP, 8.55, .62, .5, .62, wood2); k.box(2.3, TOP + .5, 8.55, .68, .06, .68, wood); for (const [a, b, c] of [[-.14, -.14, '#e2483d'], [.14, -.1, '#f08a2c'], [-.1, .15, '#f0b52c'], [.15, .16, '#d63a3a']]) k.tube(2.3 + a, TOP + .56, 8.55 + b, .11, .07, .16, c, 6);
  /* 花箱 */
  const flowers = ['#ff5d6c', '#ffd23f', '#ff9ad0', '#ffffff', '#b57bff'];
  for (const z of [-4.75, 10.6]) { k.box(2.55, TOP, z, .5, .4, 1.5, wood2); k.box(2.55, TOP + .4, z, .54, .06, 1.56, wood); for (let i = 0; i < 9; i++) { const x = 2.4 + (i % 2) * .28, w = z - .62 + i * .155, h = .16 + (i * 7 % 5) * .035; k.tube(x, TOP + .44, w, .1, .05, h, '#4f9a45', 5); k.tube(x, TOP + .44 + h, w, .05, .1, .09, flowers[i % 5], 6); } }
  /* 後側的欄杆（售票亭前面留一個口） */
  for (let z = -7.8; z <= 11.9; z += .49) { if (z > -4 && z < -2.75) continue; k.box(2.95, TOP, z, .05, .82, .1, cream); }
  for (const [a, b] of [[-7.9, -4], [-2.75, 11.95]]) for (const y of [.26, .62]) k.box(2.98, TOP + y, (a + b) / 2, .04, .08, b - a, cream);
  /* 雨棚邊的三角旗與燈泡、雨棚下的吊燈 */
  const cloth = ['#ff5d6c', '#ffd23f', '#3fc1c9', '#ffffff', '#7bc950'].map(C);
  for (let i = 0; i < 34; i++) { const z = -3.9 + i * .35, sag = .1 * Math.sin((i % 6) / 6 * Math.PI), y = 2.72 - sag, x = -.13; for (const s of [-1, 1]) k.face(s > 0 ? [[x, y, z + .13], [x, y, z - .13], [x, y - .32, z]] : [[x, y, z - .13], [x, y, z + .13], [x, y - .32, z]], [-s, .2, 0], cloth[i % 5]); }
  for (let i = 0; i < 13; i++) k.tube(-.17, 2.66, -3.9 + i, .05, .075, .12, '#ffdf90', 6, 2.6);
  for (const z of [-2, 2, 6]) { k.box(1.5, 2.72, z, .04, .4, .04, steel); k.tube(1.5, 2.55, z, .3, .08, .2, teal, 8); k.tube(1.5, 2.48, z, .13, .16, .08, '#ffe6a8', 8, 2.6); }
  return k.geometry();
}

/* ---------- 動物：在原本的幾何上加兩隻手、旗子、站長帽、背包 ---------- */
/* limb：0 身體、1 右手、-1 左手、2 旗桿、2.25 旗布、3 帽子、4 背包 */
function dressedPet(asset, id) {
  const pet = petGeometry(asset), g = pet.geometry, P = [...g.attributes.position.array], N = [...g.attributes.normal.array], U = [...g.attributes.uv.array], n0 = P.length / 3;
  let foot = 0, near = 9; for (let i = 0; i < n0; i++) { const d = Math.abs(P[i * 3 + 1] - .24) + Math.abs(Math.abs(P[i * 3]) - .25) * .2; if (d < near) { near = d; foot = i; } }   // 手和腳同一個顏色
  const uv = [U[foot * 2], U[foot * 2 + 1]], limb = new Array(n0).fill(0), tint = new Array(n0 * 4).fill(0), k = new Kit();
  const add = (kind, own) => { const m = k.p.length / 3; for (let i = 0; i < m; i++) { P.push(k.p[i * 3], k.p[i * 3 + 1], k.p[i * 3 + 2]); N.push(k.n[i * 3], k.n[i * 3 + 1], k.n[i * 3 + 2]); U.push(uv[0], uv[1]); limb.push(kind); tint.push(k.c[i * 3], k.c[i * 3 + 1], k.c[i * 3 + 2], own ? 1 : 0); } k.p.length = k.n.length = k.c.length = k.g.length = 0; };
  for (const s of [1, -1]) { k.tube(0, .02, 0, .1, .15, .46, '#ffffff', 7); k.tube(0, .48, 0, .15, .08, .1, '#ffffff', 7); add(s, false); }
  k.tube(0, .4, 0, .022, .022, 1.05, '#f7f1e3', 5); add(2, true); for (const s of [1, -1]) k.face(s > 0 ? [[0, 1.42, 0], [0, 1.02, 0], [.62, 1.2, 0]] : [[0, 1.02, 0], [0, 1.42, 0], [.62, 1.2, 0]], [0, 0, s], C('#ffffff')); add(2.25, true);
  k.tube(0, 1.4, -.06, .4, .4, .12, '#e8b93c', 12); k.tube(0, 1.5, -.06, .42, .54, .16, '#1f3f7a', 12); k.tube(0, 1.66, -.06, .54, .44, .06, '#2a5199', 12); k.box(0, 1.4, .38, .56, .04, .26, '#14244a'); k.box(0, 1.52, .4, .14, .12, .04, '#ffd75a'); add(3, true);
  k.box(0, .5, -.78, .74, .72, .3, '#ffffff'); k.box(0, .58, -.95, .5, .34, .08, '#e9e2d2'); add(4, true);
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); out.setAttribute('limb', new THREE.Float32BufferAttribute(limb, 1)); out.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 4));
  g.dispose(); return { geometry: out, map: pet.map, tail: /Fox|Bunny/.test(id) };
}
function petMaterial(map, U) {
  const m = new THREE.MeshLambertMaterial({ map });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = `uniform float uT, uLamp; uniform vec4 uCarts[3]; attribute float limb; attribute vec4 tint, who, wear; varying vec4 vTint; varying float vWarm;
      mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float near = 0.; vec2 dir = vec2(0., 1.); vec3 stand = (modelMatrix * instanceMatrix[3]).xyz;
        for (int i = 0; i < 3; i++) { float k = uCarts[i].w * (1. - smoothstep(12., 52., distance(uCarts[i].xyz, stand))); if (k > near) { near = k; dir = uCarts[i].xz - stand.xz; } }
        vec3 side = instanceMatrix[0].xyz, face = instanceMatrix[2].xyz; float look = clamp(atan(dot(dir, side.xz), dot(dir, face.xz)), -1.15, 1.15) * smoothstep(0., .25, near) * who.w + sin(uT * .5 + who.x * 3.) * .22 * (1. - near);
        float alone = smoothstep(.8, .95, sin(uT * .37 + who.x * 5.)), up = max(smoothstep(.05, .3, near), alone), swing = 0.; vec3 pivot = vec3(0.);
        bool arm = limb > -1.5 && limb < 2.5 && abs(limb) > .5; float s0 = limb < 0. ? -1. : 1.;
        if (arm) { float both = s0 < 0. ? step(3.1, who.x) : 1.; float wave = .55 + .5 * sin(uT * (7. + who.y) + who.x); if (wear.x > .5 && s0 > 0.) wave = .28 + .34 * sin(uT * (5. + who.y) + who.x); swing = mix(2.75, wave, up * both) * s0; pivot = vec3(.6 * s0, .82, .12); objectNormal.xy = turn(-swing) * objectNormal.xy; }
        objectNormal.xz = turn(-look) * objectNormal.xz;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (limb > 1.5) transformed *= limb < 2.5 ? step(.5, wear.x) : limb < 3.5 ? step(.5, wear.y) : step(.5, wear.z);
        if (limb > 1.5 && limb < 2.5) { float f = transformed.x; transformed.z += sin(uT * 9. + f * 7. + who.x) * f * .22; }
        if (arm) { transformed.xy = turn(-swing) * transformed.xy; transformed += pivot; }
        float hop = max(0., sin(uT * (6.2 + who.y) + who.x)) * smoothstep(.25, .8, near) * (1. - .85 * who.z);
        transformed.y *= 1. + (hop - .3 * smoothstep(.25, .8, near)) * .14; transformed.x += sin(uT * (1.7 + .3 * who.y) + who.x) * .04 * transformed.y * (1. - .5 * near); transformed.y += hop * .55;
        transformed.xz = turn(-look) * transformed.xz; vTint = limb > 3.5 ? vec4(tint.rgb * mix(vec3(.95, .32, .3), vec3(.2, .55, .85), step(3.1, who.x)), 1.) : limb > 2.1 && limb < 2.5 ? vec4(wear.y > .5 ? vec3(.1, .72, .32) : .5 + .5 * cos(who.x * 2. + vec3(0., 2.1, 4.2)), 1.) : tint; vWarm = uLamp;`);
    s.fragmentShader = 'varying vec4 vTint; varying float vWarm; uniform float uNight;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb, vTint.a);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1., .74, .42) * vWarm * uNight;');
  };
  return m;
}

/* ---------- 看板 ---------- */
function plate(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; draw(g, w, h); return { c, g, t }; }
function nameBoard(name, sub, before, after) {
  return plate(1024, 296, (g, w, h) => {
    g.fillStyle = '#f7f2e4'; g.fillRect(0, 0, w, h); g.fillStyle = '#0e6f7c'; g.fillRect(0, h - 78, w, 78); g.fillStyle = '#f0a62f'; g.fillRect(0, h - 88, w, 12); g.strokeStyle = '#0e4a54'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#12343c'; g.font = `900 148px ${FONT}`; g.letterSpacing = '26px'; g.fillText(name, w / 2 + 13, 108); g.letterSpacing = '0px';
    g.fillStyle = '#ffffff'; g.font = `800 44px ${FONT}`; if (before) { g.textAlign = 'left'; g.fillText('◀ ' + before, 34, h - 40); } if (after) { g.textAlign = 'right'; g.fillText(after + ' ▶', w - 34, h - 40); } g.textAlign = 'center'; g.font = `700 36px ${FONT}`; g.fillStyle = '#d8f4f2'; g.fillText(sub, w / 2, h - 40);
  });
}
function drawDepartures(g, w, h, title, rows) {
  g.fillStyle = '#0b1116'; g.fillRect(0, 0, w, h); g.fillStyle = '#15323a'; g.fillRect(0, 0, w, 62); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = `800 36px ${FONT}`; g.fillText('列車動態', 20, 33); g.textAlign = 'right'; g.fillStyle = '#9fe3e6'; g.fillText(title, w - 20, 33);
  rows.forEach((r, i) => { const y = 62 + (i + .5) * (h - 62) / 3; if (i % 2) { g.fillStyle = '#111b22'; g.fillRect(0, y - (h - 62) / 6, w, (h - 62) / 3); } g.font = `800 46px ${FONT}`; g.textAlign = 'left'; g.fillStyle = '#ffb63d'; g.fillText(r[0], 20, y, w * .46); g.textAlign = 'right'; g.fillStyle = r[2]; g.fillText(r[1], w - 20, y, w * .5); });
}
function drawClock(g, s, d) {
  g.clearRect(0, 0, s, s); const c = s / 2; g.fillStyle = '#fffdf4'; g.beginPath(); g.arc(c, c, c * .94, 0, 7); g.fill(); g.lineWidth = s * .05; g.strokeStyle = '#12343c'; g.stroke(); g.lineCap = 'round';
  for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI, r = i % 3 ? .78 : .7; g.lineWidth = s * (i % 3 ? .02 : .04); g.beginPath(); g.moveTo(c + Math.sin(a) * c * r, c - Math.cos(a) * c * r); g.lineTo(c + Math.sin(a) * c * .84, c - Math.cos(a) * c * .84); g.stroke(); }
  const hand = (a, r, w, col) => { g.strokeStyle = col; g.lineWidth = s * w; g.beginPath(); g.moveTo(c - Math.sin(a) * c * .12, c + Math.cos(a) * c * .12); g.lineTo(c + Math.sin(a) * c * r, c - Math.cos(a) * c * r); g.stroke(); };
  hand((d.getHours() % 12 + d.getMinutes() / 60) / 6 * Math.PI, .45, .06, '#12343c'); hand(d.getMinutes() / 30 * Math.PI, .68, .04, '#12343c'); g.fillStyle = '#e2483d'; g.beginPath(); g.arc(c, c, s * .045, 0, 7); g.fill();
}

export class Stations {
  constructor(world, store) {
    this.world = world; this.own = []; this.halts = []; this.level = 1; this.clockAt = -1; const own = x => { this.own.push(x); return x; }, straight = Boolean(world.route.lanes), L = this.length = world.config.length * 1000, random = randomGenerator(world.config.seed + ':stations');
    const U = this.uniforms = { uT: { value: 0 }, uLamp: { value: 0 }, uNight: { value: .4 }, uCarts: { value: [0, 1, 2].map(() => new THREE.Vector4()) } };
    /* 換掉引擎的紙片站名、寫錯站名的立牌、朝外的路燈、積木觀眾（資源由引擎在換賽道時釋放） */
    for (const o of [...world.group.children]) if (o.isSprite && o.material.map?.image?.width === 768 || o.name === 'StationFans' || /^station:Prop_/.test(o.name)) world.group.remove(o);
    world.cullGroups = world.cullGroups.filter(q => !/^station:Prop_/.test(q.group.name));
    pave(world); gravelPaths(world);
    const solid = own(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    solid.onBeforeCompile = s => { s.uniforms.uLamp = U.uLamp; s.uniforms.uNight = U.uNight; s.vertexShader = 'attribute float glow; varying float vGlow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;'); s.fragmentShader = 'uniform float uLamp, uNight; varying float vGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (vGlow * uLamp + vec3(1., .72, .4) * uLamp * uNight * .8);'); };
    const pool = own(new THREE.ShaderMaterial({ uniforms: { uLamp: U.uLamp }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uLamp; varying vec2 vAt; void main() { float x = 1. - abs(vAt.x - .5) * 1.5, z = vAt.y * 20. - 8., k = 0.; for (int i = 0; i < 5; i++) { float c = i == 0 ? -5.35 : i == 4 ? 11.4 : float(i) * 4. - 6.; k += exp(-(z - c) * (z - c) * .32); } gl_FragColor = vec4(vec3(1., .66, .3) * x * (.05 + .19 * k) * uLamp, 0.); }' }));
    const poolPlane = own(new THREE.PlaneGeometry(2.96, 19.9).rotateX(-Math.PI / 2).rotateY(Math.PI)), clock = this.clock = plate(160, 160, g => drawClock(g, 160, new Date())); own(clock.t);
    const clockPlane = own(new THREE.CircleGeometry(.62, 28)), clockMaterial = own(new THREE.MeshBasicMaterial({ map: clock.t, transparent: true, color: '#e8e4da' }));
    const pets = FAN_KINDS.map(id => { try { return dressedPet(store.get(id), id); } catch { return null; } }).filter(Boolean); for (const p of pets) { own(p.geometry); p.material = own(petMaterial(p.map, U)); }
    const names = world.stations.map(s => s.name), kits = new Map(), groups = new Map(), m = new THREE.Matrix4(), rot = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    for (const s of world.stationPasses) {
      const main = straight ? s.turnIndex === world.route.lanes.length - 1 : !s.turnIndex, side = straight ? (s.turnIndex === 0 ? -1 : 1) : (s.turnIndex ? 1 : world.stations[s.index].platformSide ?? 1), shift = straight && s.distance === world.route.length ? 8 : 0, base = straight ? 4.2 : 3.2;
      const at = (x, z, y = 0) => new THREE.Vector3(s.x + s.nx * (base + x) * side + s.tx * (z + shift), s.y + y, s.z + s.nz * (base + x) * side + s.tz * (z + shift));
      const goal = shift > 0;   // 直線的終點站：旁邊就是終點門，不立門架
      /* 站名牌多寬：外側不能伸到隔壁軌道上 */
      let w = 5.2; const clear = b => { const p = at(b, GATE); return world.route.distanceTo(p.x, p.z, 12) > 3.4; }; while (w > 3.4 && !clear(-.5 + w)) w -= .3;
      const board = { w, x: -.5 + w / 2 }, key = goal ? 'goal' : w.toFixed(1); if (!kits.has(key)) kits.set(key, own(platformKit(board, goal)));
      const group = new THREE.Group(); group.name = 'Station:' + s.index + ':' + s.turnIndex;
      const body = new THREE.Mesh(kits.get(key), solid); body.matrixAutoUpdate = false; const o = at(0, 0); body.matrix.set(s.nx * side, 0, s.tx, o.x, 0, 1, 0, o.y, s.nz * side, 0, s.tz, o.z, 0, 0, 0, 1); body.castShadow = body.receiveShadow = true; group.add(body);
      const light = new THREE.Mesh(poolPlane, pool); light.position.copy(at(1.5, 2, TOP + .035)); light.rotation.y = s.yaw + (side > 0 ? 0 : 0); light.renderOrder = 3; light.name = 'StationLight'; group.add(light);
      const halt = { s, at: at(1.5, GATE), rows: '', wait: random() * .5, group };
      if (!goal) {
        const i = s.index, before = straight ? names[i - 1] : names[(i - 1 + names.length) % names.length], after = straight ? names[i + 1] : names[(i + 1) % names.length], nb = nameBoard(s.name, straight ? `第 ${s.turnIndex + 1} 道　${s.distance / 1000} 公里` : `第 ${s.turnIndex + 1} 圈月台`, before, after);
        const led = halt.led = plate(560, 256, (g, a, b) => drawDepartures(g, a, b, '', [])); own(nb.t); own(led.t);
        const planes = [[own(new THREE.PlaneGeometry(w, 1.5)), own(new THREE.MeshBasicMaterial({ map: nb.t, color: '#e9e5da' })), board.x, 6.43, .135], [own(new THREE.PlaneGeometry(3.56, 1.63)), own(new THREE.MeshBasicMaterial({ map: led.t })), 1.55, 4.56, .135], [clockPlane, clockMaterial, board.x, 7.95, .12]];
        for (const [g, mat, x, y, off] of planes) for (const f of [-1, 1]) { const q = new THREE.Mesh(g, mat); q.position.copy(at(x, GATE + f * off, y)); q.rotation.y = s.yaw + (f < 0 ? Math.PI : 0); q.name = 'StationBoard'; group.add(q); }
        world.airspace?.addBounds(new THREE.Box3().setFromPoints([at(-1, GATE - 1), at(5, GATE + 1, 9)]));
      }
      group.traverse(q => { if (q.matrixAutoUpdate) { q.updateMatrix(); q.matrixAutoUpdate = false; } });
      world.group.add(group); world.cullGroups.push({ group, x: o.x, z: o.z, radius: 16, kind: 'halt' }); this.halts.push(halt);
      /* 誰站在哪裡：yaw 0 朝 +Z；面向軌道 */
      const face = Math.atan2(-s.nx * side, -s.nz * side), seats = groups.get(s.index) || groups.set(s.index, []).get(s.index);
      const put = (x, z, y, o = {}) => { const p = at(x, z, y); seats.push({ x: p.x, y: p.y, z: p.z, yaw: face + (random() - .5) * .5, ...o }); };
      let free = [-7.2, -5.1, -2.95, -1.35, .95, 2.4, 5.05, 6.4, 8.35, 9.6].filter(() => random() < (main ? .86 : .6)); if (free.length < 4) free = [-5.1, -1.35, 2.4, 6.4];
      for (const z of free) put(.92 + random() * .3, z + (random() - .5) * .3, TOP, { flag: random() < .3, pack: random() < .35 });
      for (const z of [1.55, 2.5, 5.6, 6.5]) if (random() < .42) put(2.18, z, TOP + .3, { sit: true });
      put(.85, 11.1, TOP, { boss: true, flag: true });
    }
    /* 車站兩旁草地上的觀眾 */
    for (const st of world.stations) { const passes = st.passes ?? [st]; for (let i = 0; i < 12; i++) { const s = passes[i % passes.length], sg = straight || i % 2 ? 1 : -1, along = (i % 4 < 2 ? -1 : 1) * (15 + (i >> 1) * 2.1 + random() * 1.5), off = (7 + random() * 6) * sg, spot = [1, .8, .64].map(k => [s.x + s.tx * along + s.nx * off * k, s.z + s.tz * along + s.nz * off * k]).find(p => Math.abs(world.groundHeight(p[0], p[1]) - s.y) < .9); if (!spot) continue;   // 站在高高的坡上看起來像浮在空中
      const [x, z] = spot; if (world.route.distanceTo(x, z, 10) < 3.2 || world.finish?.stands && this.near(world, x, z)) continue; groups.get(st.index)?.push({ x, y: world.groundHeight(x, z) + .02, z, yaw: Math.atan2(-s.nx * sg, -s.nz * sg) + (random() - .5) * .6, flag: random() < .4, pack: random() < .2, big: 1.25 + random() * .35 }); } }
    this.crowds = []; this.signs = []; world.group.traverse(o => { if (o.name === 'StationBoard' && !this.signs.includes(o.material)) this.signs.push(o.material); });
    for (const [index, seats] of groups) {
      const lists = pets.map(() => []), dog = Math.max(0, FAN_KINDS.findIndex(k => /Dog/.test(k))), group = new THREE.Group(); group.name = 'StationCrowd:' + index; let cx = 0, cz = 0;
      for (const a of seats) { cx += a.x / seats.length; cz += a.z / seats.length; if (pets.length) lists[a.boss ? Math.min(dog, pets.length - 1) : Math.floor(random() * pets.length)].push(a); }
      lists.forEach((list, i) => {
        if (!list.length) return; const pet = pets[i], g = new THREE.BufferGeometry(); for (const n in pet.geometry.attributes) g.setAttribute(n, pet.geometry.attributes[n]);
        const who = new Float32Array(list.length * 4), wear = new Float32Array(list.length * 4), mesh = new THREE.InstancedMesh(g, pet.material, list.length);
        list.forEach((a, j) => { who.set([random() * 6.28, random() * 1.6 - .8, a.sit ? 1 : 0, 1], j * 4); wear.set([a.flag && !a.sit ? 1 : 0, a.boss ? 1 : 0, a.pack && !pet.tail && !a.boss ? 1 : 0, 0], j * 4); const f = SIZE * (a.big || (a.boss ? 1.12 : .88 + random() * .26)); m.compose(v.set(a.x, a.y, a.z), rot.setFromAxisAngle(Y, a.yaw), one.setScalar(f)); mesh.setMatrixAt(j, m); });
        g.setAttribute('who', new THREE.InstancedBufferAttribute(who, 4)); g.setAttribute('wear', new THREE.InstancedBufferAttribute(wear, 4)); own(g); mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 1.5; mesh.name = 'StationAnimals'; const lite = simplifyCrowd(g, .17, 'limb'); if (lite) { own(lite); mesh.userData.sceneryLOD = { nearGeometry: g, farGeometry: lite, nearMaterial: pet.material, farMaterial: pet.material, switchDistance: 45, base: 45, far: false }; } mesh.matrixAutoUpdate = false; group.add(mesh); own(mesh);
      });
      const radius = Math.max(...seats.map(a => Math.hypot(a.x - cx, a.z - cz))); world.group.add(group); world.cullGroups.push({ group, x: cx, z: cz, radius, kind: 'halt' }); this.crowds.push(group);
    }
    world.group.updateMatrixWorld(true);
  }
  near(world, x, z) { const b = new THREE.Box3().setFromObject(world.finish.stands); return x > b.min.x - 1 && x < b.max.x + 1 && z > b.min.z - 1 && z < b.max.z + 1; }
  setSky(P) { this.uniforms.uLamp.value = P.lamp; this.uniforms.uNight.value = lerp(.36, .14, clamp((P.sun[1] + P.hemi[2] - .84) / 1, 0, 1)); for (const m of this.signs) m.color.setScalar(lerp(.86, .6, P.stars)); for (const h of this.halts) for (const o of h.group.children) if (o.name === 'StationLight') o.visible = P.lamp > .05; }
  /* 還有幾公尺到這一站：null＝這場不經過 */
  distanceLeft(s, lane) {
    if (this.world.route.lanes) return lane.index === s.turnIndex ? s.distance - (lane.distance || 0) : null;
    const n = this.world.route.length, g = ((s.distance - lane.rig.departure) % n + n) % n; return g > this.length + 20 ? null : g - (lane.distance || 0);
  }
  update(dt, lanes, views, racing) {
    this.uniforms.uT.value += dt; const carts = this.uniforms.uCarts.value;
    lanes.forEach((l, i) => { const p = l.rig.root.position; carts[i]?.set(p.x, p.y, p.z, l.present && !l.riftTrack ? 1 : 0); });
    const now = new Date(), minute = now.getHours() * 60 + now.getMinutes(); if (minute !== this.clockAt) { this.clockAt = minute; drawClock(this.clock.g, 160, now); this.clock.t.needsUpdate = true; }
    for (const h of this.halts) {
      if (!h.led || (h.wait -= dt) > 0) continue; h.wait = .4;
      if (!views.some(v => !v.riftTrack && v.camera.position.distanceToSquared(h.at) < 8100)) continue;
      const rows = []; for (const l of lanes) { if (!l.present) continue; const d = this.distanceLeft(h.s, l); if (d == null) continue; const name = l.title || `第 ${l.index + 1} 道`; rows.push([name, !racing ? '準備發車' : l.riftTrack ? '在異次元' : d > 60 ? Math.ceil(d / 20) * 20 + ' 公尺' : d > 0 ? '即將進站' : d > -22 ? '進站中' : '已通過', !racing || d <= -22 ? '#7f8f98' : d <= 60 ? '#5dff8b' : '#ffe9b8', d < -22 ? 1e6 - d : d]); }
      rows.sort((a, b) => a[3] - b[3]); const title = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, text = title + JSON.stringify(rows.map(r => [r[0], r[1]])); if (text === h.rows) continue;
      h.rows = text; drawDepartures(h.led.g, 560, 256, title, rows.slice(0, 3)); h.led.t.needsUpdate = true;
    }
  }
  dispose() { for (const o of this.own) o.dispose?.(); }
}
