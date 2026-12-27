/* 賓果連線 — 3D 開獎動畫（二十五）：火箭升空的第 2、3 種演出（第 1 種「黃昏發射」仍用 bg-3d-a2.js 的 rocket）
   1 太空漫步：太空人從太空站的艙門飄出來，拉下控制桿 → 摺起來的太陽能板一節一節展開，格子一格一格亮成號碼 → 太陽從地球邊緣升起
   2 火星降落：火箭從天上掉下來、翻身、噴火反推降落 → 艙門放下斜坡，號碼膠囊滾出來 → 太空人走下斜坡，和外星人打招呼
   模型沒載到時，改用原本的火箭。 */
import { THREE } from './bg-3d.js?v=bg30';
import { lerp, seg, ease, smooth, bell, rng, noise1, mat, metal, glow, rbox, sphere, cyl, lathe, mesh, group, canvasTex, label, halo, lights, sky, stars, Particles, Confetti, Debris, shockRing, cutFx, ZH_FONT, NUM_FONT } from './bg-3d-kit.js?v=bg30';
import { hasModel } from './bg-3d-models.js?v=bg30';
import { Tube, merge, piece, leafMat, boulder } from './bg-3d-parts.js?v=bg30';
import { cast, pace, cam0, shot, rigOf, shadowAll, peak, secretBall, reach, TAU, V3 } from './bg-3d-cast.js?v=bg30';
import { SCENES as OLD } from './bg-3d-a2.js?v=bg30';
import { say } from './bg-3d-b2.js?v=bg30';
import { noiseTex, numCells } from './bg-3d-fx.js?v=bg30';

const PI = Math.PI;

/* ======================================================================
   1. 太空漫步
   ====================================================================== */
/* 地球：海洋、陸地、雲、夜晚的城市燈光；邊緣有一圈大氣 */
function earth(S, C, Rr) {
  const U = { nt: { value: noiseTex() }, t: { value: 0 }, sun: { value: V3(-0.5, 0.5, 0.7).normalize() }, C: { value: C }, Rr: { value: Rr }, dawn: { value: 0 }, sd: { value: V3(0, 0, -1) } };
  const vs = 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const m = new THREE.ShaderMaterial({ uniforms: U, fog: false, vertexShader: vs, fragmentShader: `uniform sampler2D nt; uniform float t, Rr, dawn; uniform vec3 sun, C, sd; varying vec3 vW;
void main(){ vec3 n = normalize(vW - C), V = normalize(cameraPosition - vW); vec2 p = vec2(atan(n.x, n.z) + t * .004, asin(clamp(n.y, -1., 1.))) * .62;
  vec4 a = texture2D(nt, p), b = texture2D(nt, p * 3.7 + .31), c = texture2D(nt, p * 12.3 + .73);
  float land = smoothstep(.49, .53, a.r * .62 + b.r * .27 + c.r * .11), shore = smoothstep(.45, .5, a.r * .62 + b.r * .27 + c.r * .11);
  vec3 sea = mix(vec3(.008, .05, .2), vec3(.02, .24, .42), shore), gr = mix(vec3(.05, .17, .045), vec3(.4, .29, .13), smoothstep(.42, .6, b.b)); gr = mix(gr, vec3(.75), smoothstep(.62, .75, abs(n.y) + (c.b - .5) * .3));
  vec2 w = p + .09 * (b.ga - .5) + vec2(t * .0016, 0.); float cl = smoothstep(.47, .74, texture2D(nt, w * 1.7 + .2).b * .55 + texture2D(nt, w * 5.1).g * .33 + texture2D(nt, w * 15.).a * .16);
  float d = dot(n, sun), day = smoothstep(-.12, .3, d); vec3 col = mix(sea, gr * (.7 + .6 * c.g), land) * (.03 + 1.25 * day);
  col += (1. - land) * vec3(1., .9, .7) * pow(max(0., dot(n, normalize(sun + V))), 90.) * .8 * day;
  col += land * (1. - day) * vec3(1.6, .95, .4) * smoothstep(.55, .7, c.a) * smoothstep(.5, .62, b.g);
  col = mix(col, vec3(1.) * (.05 + 1.15 * day), cl * .92);
  float rim = pow(1. - max(0., dot(n, V)), 3.2); col += rim * mix(vec3(.12, .4, 1.1), vec3(1.6, .75, .3), dawn * smoothstep(.1, .8, dot(-V, sd))) * (.25 + .85 * max(day, dawn)); gl_FragColor = vec4(col, 1.); }` });
  mesh(new THREE.SphereGeometry(Rr, 128, 80), m, C.x, C.y, C.z, S, false);
  const air = new THREE.ShaderMaterial({ uniforms: U, fog: false, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: vs, fragmentShader: `uniform float Rr, dawn; uniform vec3 C, sun, sd; varying vec3 vW;
void main(){ vec3 rd = normalize(vW - cameraPosition), oc = C - cameraPosition; float b = dot(oc, rd), h = sqrt(max(0., dot(oc, oc) - b * b)) - Rr; vec3 n = normalize(cameraPosition + rd * b - C); float day = smoothstep(-.25, .5, dot(n, sun)); float near = pow(max(0., dot(rd, sd)), 24.);
  float a = exp(-max(0., h) / (Rr * .012)); vec3 c = mix(vec3(.16, .5, 1.3) * (.25 + .9 * day), vec3(1.5, .62, .22), dawn * near); c += dawn * near * vec3(1.6, 1., .5) * exp(-max(0., h) / (Rr * .004)); gl_FragColor = vec4(c * a, 1.); }` });
  mesh(new THREE.SphereGeometry(Rr * 1.1, 96, 60), air, C.x, C.y, C.z, S, false).renderOrder = 1; return U;
}
/* 太空站的艙：白色艙身、接縫、扶手、小窗 */
function hullTex(R) {
  return canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#e6e9ef'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) { const v = Math.floor(R.range(-10, 8)); g.fillStyle = `rgb(${228 + v},${231 + v},${237 + v})`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); g.strokeStyle = 'rgba(90,100,120,.5)'; g.lineWidth = 2; g.strokeRect(x * 64 + 1, y * 64 + 1, 62, 62); if (R() < 0.16) { g.fillStyle = R() < 0.5 ? '#c9ced8' : '#d8b060'; g.fillRect(x * 64 + 14, y * 64 + 14, 36, 36); } if (R() < 0.2) { g.fillStyle = '#8a93a4'; for (let i = 0; i < 4; i++) g.fillRect(x * 64 + 12, y * 64 + 14 + i * 10, 40, 3); } } g.fillStyle = '#d8342a'; g.fillRect(0, 250, w, 10); });
}
const SEGS = 5, SW = 1.72, SH = 0.42;
function spacewalk(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'eva'), last = times[k - 1];
  const S = new THREE.Scene(); S.background = new THREE.Color('#010208'); stars(S, 2600, R); { const mw = new THREE.Mesh(new THREE.SphereGeometry(390, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { nt: { value: noiseTex() } }, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: 'uniform sampler2D nt; varying vec3 d; void main(){ float b = exp(-pow((d.y - .42 - d.x * .5) * 3.4, 2.)); vec2 p = vec2(d.x, d.y) * 1.3; float n = texture2D(nt, p).r * .6 + texture2D(nt, p * 3.3).g * .4; gl_FragColor = vec4((vec3(.045, .05, .11) + vec3(.07, .05, .035) * smoothstep(.45, .8, n)) * b * smoothstep(.2, .85, n) * .75, 1.); }' })); mw.renderOrder = -9; mw.frustumCulled = false; S.add(mw); }
  lights(S, { key: '#fff4e6', keyI: 2.3, keyPos: [-6, 7, 9], rim: '#6ab0ff', rimI: 1.5, rimPos: [4, -6, -4], hemiSky: '#38486e', hemiGround: '#2a5a9a', hemiI: 0.75, size: 7 }); S.userData.envI = 0.5;
  const EC = V3(22, -90, -128), EU = earth(S, EC, 95);
  const gap = Math.min(2.15, 9.2 / Math.max(k, 2)), WX = nums.map((_, i) => (i - (k - 1) / 2) * gap), TY = 1.72, TZ = -1.75, HW = Math.max(3.4, (k - 1) / 2 * gap + 1.7);
  const ST = group(S), hull = mat('#c9ced8', { map: hullTex(R), r: 0.5, cc: 0.25 }), gy = metal('#aab2c0', 0.35), dk = mat('#3a4150', { r: 0.6, m: 0.3 }), ye = mat('#ffc42a', { r: 0.5 }), foil = metal('#e0a83a', 0.32);
  /* 桁架：四根長桿＋斜撐 */
  { const P = [], L = HW * 2; for (const [y, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.push(piece(cyl(0.035, 0.035, L, 8), '#d8dde6', [0, TY + y * 0.2, TZ + z * 0.2], [0, 0, PI / 2])); const n = Math.round(L / 0.5); for (let i = 0; i < n; i++) { const x = -HW + (i + 0.5) * L / n, d = i % 2 ? 1 : -1; for (const z of [-0.2, 0.2]) P.push(piece(cyl(0.016, 0.016, 0.64, 6), '#aab2c0', [x, TY, TZ + z], [0, 0, d * 0.9])); for (const y of [-0.2, 0.2]) P.push(piece(cyl(0.016, 0.016, 0.64, 6), '#aab2c0', [x, TY + y, TZ], [d * 0.0 + PI / 2, 0, d * 0.9])); } const im = leafMat(); im.metalness = 0.5; im.roughness = 0.4; mesh(merge(P), im, 0, 0, 0, ST); }
  for (const s of [-1, 1]) { mesh(rbox(0.5, 0.62, 0.62, 0.06), foil, s * (HW + 0.1), TY, TZ, ST); mesh(sphere(0.05, 10, 8), glow(s < 0 ? '#ff3a3a' : '#3aff7a', 3), s * (HW + 0.38), TY + 0.36, TZ, ST, false); }
  /* 艙體：左右兩節長艙、中央節點艙（有艙門） */
  for (const s of [-1, 1]) {
    const L = 3.6, x = s * (1.05 + L / 2), g = group(ST, x, 0.15, TZ - 0.35); mesh(cyl(0.88, 0.88, L, 48), hull, 0, 0, 0, g).rotation.z = PI / 2; for (const e of [-1, 1]) { mesh(cyl(0.6, 0.88, 0.3, 48), hull, e * (L / 2 + 0.15), 0, 0, g).rotation.z = -e * PI / 2; mesh(new THREE.TorusGeometry(0.885, 0.03, 8, 56), gy, e * L / 2, 0, 0, g).rotation.y = PI / 2; } mesh(new THREE.TorusGeometry(0.885, 0.025, 8, 56), gy, 0, 0, 0, g).rotation.y = PI / 2;
    for (const e of [-0.95, 0.95]) { const w = group(g, e, 0.22, 0.83); w.rotation.x = -0.24; mesh(new THREE.TorusGeometry(0.2, 0.045, 10, 32), gy, 0, 0, 0.02, w); mesh(new THREE.CircleGeometry(0.19, 28), glow('#ffdc9a', 1.5), 0, 0, 0.03, w, false); }
    for (const [hx, hy] of [[-1.3, -0.28], [0.0, -0.28], [1.3, -0.28]]) { const h = group(g, hx, hy, 0.86); mesh(cyl(0.017, 0.017, 0.5, 8), ye, 0, 0, 0.07, h).rotation.z = PI / 2; for (const q of [-0.24, 0.24]) mesh(cyl(0.014, 0.014, 0.08, 6), ye, q, 0, 0.035, h).rotation.x = PI / 2; }
    const lb = label(s < 0 ? 'BINGO' : 'STATION', { w: 1024, h: 230, fg: '#1a3a8a', size: 170, width: 1.5, lit: true }); lb.position.set(0, -0.02, 0.895); g.add(lb);
    const rad = group(ST, s * (HW + 0.9), TY, TZ); for (let i = 0; i < 3; i++) mesh(rbox(0.56, 1.35, 0.03, 0.01), mat('#f0f3f8', { r: 0.5 }), s * i * 0.6, -0.1, 0, rad).rotation.y = s * (i % 2 ? 0.25 : -0.25); 
  }
  const node = group(ST, 0, 0.15, TZ - 0.35); mesh(sphere(1.02, 48, 32), hull, 0, 0, 0, node); mesh(new THREE.TorusGeometry(1.03, 0.03, 8, 56), gy, 0, 0, 0, node).rotation.x = PI / 2; mesh(cyl(0.3, 0.42, 0.75, 20), gy, 0, 1.15, 0, node);
  /* 艙門：圓框、裡面有光、門往旁邊轉開 */
  const HZ = TZ - 0.35 + 1.0; mesh(new THREE.TorusGeometry(0.56, 0.085, 14, 48), gy, 0, 0, 1.0, node); mesh(cyl(0.55, 0.55, 0.22, 40, true), mat('#2a3040', { r: 0.6, side: THREE.DoubleSide }), 0, 0, 0.93, node).rotation.x = PI / 2; mesh(new THREE.CircleGeometry(0.55, 40), glow('#ffdf9a', 0.95), 0, 0, 0.985, node, false);
  const door = group(node, -0.6, 0, 1.06); mesh(cyl(0.55, 0.55, 0.07, 40), mat('#dfe4ec', { r: 0.4, cc: 0.5 }), 0.6, 0, 0, door).rotation.x = PI / 2; mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 28), ye, 0.6, 0, 0.09, door); for (let i = 0; i < 3; i++) mesh(cyl(0.015, 0.015, 0.46, 6), ye, 0.6, 0, 0.09, door).rotation.z = i * PI / 3; mesh(new THREE.CircleGeometry(0.1, 20), glow('#8ad8ff', 1.2), 0.6, 0.34, 0.04, door, false);
  const hatchL = new THREE.PointLight('#ffdca0', 0, 5, 1.4); hatchL.position.set(0, 0.2, HZ + 0.6); S.add(hatchL);
  /* 太陽能板：五節風琴摺，每節有自己的格子；號碼是一格一格亮起來的 */
  const cellT = canvasTex(688, 168, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#142a6e'); q.addColorStop(0.5, '#0c1c50'); q.addColorStop(1, '#1a3480'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(170,190,235,.55)'; g.lineWidth = 2; for (let x = 0; x <= 24; x++) { g.beginPath(); g.moveTo(x * w / 24, 0); g.lineTo(x * w / 24, h); g.stroke(); } for (let y = 0; y <= 6; y++) { g.beginPath(); g.moveTo(0, y * h / 6); g.lineTo(w, y * h / 6); g.stroke(); } });
  const cellM = mat('#ffffff', { map: cellT, r: 0.16, cc: 1, m: 0.25 }), backM = mat('#c9a24a', { r: 0.5, m: 0.4 }), edgeM = metal('#d8dde6', 0.3), BY = TY + 0.36;
  const wings = nums.map((n, i) => {
    const g = group(S, WX[i], BY, TZ + 0.02), tex = numCells(n, 24, SEGS * 6, '#fff6c8', 18), lit = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.99, color: new THREE.Color('#ffd45a').multiplyScalar(1.7), side: THREE.FrontSide });
    mesh(rbox(1.0, 0.16, 0.3, 0.04), dk, 0, -0.1, 0, g); mesh(cyl(0.05, 0.05, 0.3, 12), edgeM, 0, -0.02, 0, g);
    const seg_ = Array.from({ length: SEGS }, (_, j) => { const p = group(g); mesh(new THREE.BoxGeometry(SW, SH, 0.022), [edgeM, edgeM, edgeM, edgeM, cellM, backM], 0, SH / 2, 0, p); const pg = new THREE.PlaneGeometry(SW, SH), uv = pg.attributes.uv; for (let q = 0; q < 4; q++) uv.setY(q, (j + uv.getY(q)) / SEGS); const o = mesh(pg, lit, 0, SH / 2, 0.0135, p, false); o.visible = false; for (const s of [-1, 1]) mesh(cyl(0.022, 0.022, 0.09, 8), edgeM, s * SW * 0.4, 0, 0, p).rotation.z = PI / 2; return { p, o }; });
    const mast = mesh(cyl(0.018, 0.026, 1, 8), edgeM, 0, 0.5, -0.05, g), hl = halo('#ffd45a', 4.2, 0.9); hl.position.set(0, SEGS * SH / 2, -0.15); g.add(hl);
    /* 控制盒與拉桿 */
    const bx = group(S, WX[i], TY + 0.05, TZ + 0.42); mesh(rbox(0.46, 0.42, 0.24, 0.04), mat('#e8ecf2', { r: 0.45, cc: 0.4 }), 0, 0, 0, bx); mesh(rbox(0.38, 0.1, 0.02, 0.008), mat('#1a2030', { r: 0.4 }), 0, 0.12, 0.122, bx); const lamps = [0, 1, 2].map(q => mesh(sphere(0.022, 10, 8), glow('#ff4a3a', 2.2), -0.11 + q * 0.11, 0.12, 0.137, bx, false)); for (let q = 0; q < 4; q++) mesh(rbox(0.07, 0.03, 0.01, 0.004), ye, -0.15 + q * 0.1, -0.16, 0.122, bx).rotation.z = 0.5;
    const lv = group(bx, -0.05, -0.02, 0.12); mesh(cyl(0.018, 0.022, 0.26, 10), gy, 0, 0.13, 0, lv); const kn = mesh(sphere(0.045, 16, 12), mat('#e8281e', { r: 0.3, cc: 1 }), 0, 0.27, 0, lv);
    return { g, seg_, lit, mast, hl, lamps, lv, kn, T0: times[i], x: WX[i] };
  });
  /* 太空人與安全索 */
  const AS = cast('astronaut', { height: 1.62 }); S.add(AS.root);
  const rope = new Tube(40, 8), rm = mesh(rope.geometry, mat('#f2f4f8', { r: 0.7 }), 0, 0, 0, S); rm.frustumCulled = false; const RP = V3(), RT = V3(), PH = V3(0, 0.15, HZ + 0.12), hip = V3();
  const at = i => V3(WX[i] - 0.74, TY - 1.02, TZ + 1.02), FP = V3(-Math.max(2.3, HW * 0.62), 0.12, 1.1), FIN = last + 1.15;
  const way = [[1.5, V3(0, -0.62, HZ - 0.5), 0], [2.55, V3(0.1, -0.35, HZ + 0.95), 0.1]]; times.forEach((T, i) => { const a = i ? times[i - 1] + 0.75 : Math.max(2.55, T - 2.7); way.push([a, way[way.length - 1][1], way[way.length - 1][2]]); way.push([T - 1.55, at(i), 1.0]); }); way.push([FIN - 0.2, at(k - 1), 1.0]); way.push([FIN + 1.3, FP, 0.0]);
  const posAt = t => { let i = 0; while (i < way.length - 2 && t >= way[i + 1][0]) i++; const [a, p, r] = way[i], [b, q, r2] = way[i + 1], u = ease.inOut(seg(t, a, b)); return { p: p.clone().lerp(q, u), r: lerp(r, r2, u), mv: bell(seg(t, a, b)) * Math.min(1, p.distanceTo(q)) }; };
  const jet = new Particles(900, { shape: 'smoke', add: false, drag: 2.2, grow: 3, opacity: 0.22 }), sp = new Particles(1100, { shape: 'star', drag: 1.4 });
  times.forEach((T, i) => { const a = i ? T - 2.4 : Math.max(2.6, T - 2.6); for (let j = 0; j < 34; j++) { const q = posAt(a + j * 0.02).p; jet.add([q.x - 0.2, q.y + 1.0, q.z - 0.25], [R.range(-1.4, -0.5), R.range(-0.4, 0.2), R.range(-0.3, 0.3)], a + j * 0.02, R.range(0.4, 0.9), R.range(0.05, 0.11), '#ffffff', 1); } sp.burst({ t: T, n: 90, at: [WX[i], BY + SEGS * SH / 2, TZ + 0.3], r: 0.6, speed: [0.8, 2.8], life: [0.5, 1.2], size: [0.035, 0.09], colors: ['#fff3c0', '#ffd45a', '#bfe0ff'], k: 2.6, R }); }); jet.done(); sp.done(); S.add(jet.points, sp.points);
  /* 日出 */
  const sunG = group(S), sunS = [halo('#ffffff', 16, 5), halo('#ffdf9a', 62, 1.4), halo('#ff9a4a', 170, 0.42)]; sunS.forEach(s => { s.material.depthTest = true; sunG.add(s); }); const streak = halo('#ffd8a0', 1, 1.3); streak.scale.set(260, 3.2, 1); sunG.add(streak); const dawnL = new THREE.DirectionalLight('#ffb060', 0); dawnL.position.set(-4, 2, -10); S.add(dawnL);
  const ok = label('任務完成！', { w: 1024, h: 300, fg: '#ffffff', stroke: '#1a4ad8', sw: 38, font: ZH_FONT, size: 180, width: 3.6, emit: 1.1 }); S.add(ok); ok.visible = false;
  /* 運鏡 */
  const cam = cam0(), keys = [], t1 = Math.max(2.55, times[0] - 2.7), PY = BY + SEGS * SH / 2;
  shot(keys, 0, 1.55, [7.5, 0.4, 9.5], [0.4, 1.2, -1.5], [4.6, 1.2, 7.6], [0.2, 1.2, -1.2], 44, 42, 'out'); shot(keys, 1.55, t1, [1.5, 0.75, 3.7], [0, 0.35, -0.9], [1.0, 0.95, 3.7], [0.05, 0.4, -0.5], 42, 42);
  wings.forEach((w, i) => { const T0 = w.T0, nx = i < k - 1 ? T0 + 0.75 : FIN - 0.15, a0 = i ? times[i - 1] + 0.75 : t1;
    shot(keys, a0, T0 - 1.12, [w.x - 1.75, TY + 0.55, TZ + 4.1], [w.x - 0.42, TY - 0.1, TZ + 0.8], [w.x - 1.05, TY + 0.5, TZ + 3.4], [w.x - 0.34, TY - 0.02, TZ + 0.6], 40, 38);
    shot(keys, T0 - 1.12, T0 - 0.08, [w.x + 1.5, TY - 0.35, TZ + 3.6], [w.x, BY + 0.35, TZ], [w.x + 0.95, PY - 0.2, TZ + 4.5], [w.x, PY - 0.1, TZ], 46, 42, 'inOut'); keys.push({ t: T0 + 0.35, p: [w.x + 0.2, PY - 0.05, TZ + 4.3], l: [w.x, PY - 0.24, TZ], fov: 40, e: 'out' }); keys.push({ t: nx, p: [w.x * 0.95, PY, TZ + 4.1], l: [w.x, PY - 0.24, TZ], fov: 39, e: 'inOut' });
  });
  const D = 7.0 + k * 0.75; shot(keys, FIN - 0.15, FIN + 1.7, [1.4, 1.4, 5.2], [0.2, 1.9, -1.2], [0.5, 1.5, D], [-0.1, 1.95, -1.6], 44, 46, 'inOut'); keys.push({ t: dur + 0.5, p: [-0.3, 1.6, D + 0.6], l: [-0.1, 1.95, -1.6], fov: 47, e: 'out' });
  const { rig, cuts } = rigOf(keys), tgt = V3(), F = V3();
  return {
    scene: S, camera: cam,
    update(t, H) {
      EU.t.value = t; const d2 = smooth(seg(t, FIN + 0.1, FIN + 1.9)); EU.dawn.value = d2; door.rotation.y = -2.0 * smooth(seg(t, 0.9, 1.7)); hatchL.intensity = 2.2 * smooth(seg(t, 1.0, 1.7));
      ST.position.y = 0;
      const q = posAt(t), pull = i => smooth(seg(t, times[i] - 1.45, times[i] - 1.22)); let near = -1; times.forEach((T, i) => { if (t > T - 1.95 && t < T + 0.3) near = i; });
      const cheer = smooth(seg(t, FIN + 1.0, FIN + 1.4)), out = seg(t, 1.5, 2.5), hug = near >= 0 ? smooth(seg(t, times[near] - 1.95, times[near] - 1.6)) * (1 - smooth(seg(t, times[near] - 1.15, times[near] - 0.8))) : 0;
      AS.root.visible = t > 1.35; AS.root.position.copy(q.p); AS.root.position.y += 0.05 * Math.sin(t * 1.3); AS.root.rotation.set(lerp(0.5, 0, out) + 0.1 * q.mv + 0.03 * Math.sin(t * 0.9), q.r + 0.07 * Math.sin(t * 0.8), -0.22 * q.mv + 0.05 * Math.sin(t * 1.1));
      const wv = Math.max(1 - smooth(seg(t, 3.0, 3.2)), cheer) * smooth(seg(t, 2.1, 2.4)); AS.A.blend([['Float', t, Math.max(0.001, (1 - wv))], ['Wave', t, wv]]); if (t < 2.1) AS.pose('Float', t);
      wings.forEach((w, i) => {
        const T0 = w.T0, un = seg(t, T0 - 1.25, T0 - 0.22), pl = pull(i); w.lv.rotation.x = lerp(-0.45, 1.75, pl); w.lamps.forEach((l, j) => l.material.color.set(t > T0 - 0.95 + j * 0.3 ? '#3aff6a' : '#ff3a2a').multiplyScalar(2.4));
        let y = 0, z = 0; w.seg_.forEach((s, j) => { const u = ease.outBack(seg(un, (SEGS - 1 - j) * 0.12, (SEGS - 1 - j) * 0.12 + 0.52), 1.2), a = lerp(1.5, 0, Math.min(1.03, u)) * (j % 2 ? -1 : 1); s.p.position.set(0, y, z); s.p.rotation.x = a; y += SH * Math.cos(a); z += SH * Math.sin(a); s.o.visible = t >= T0 - 0.05; }); w.mast.scale.y = Math.max(0.05, y); w.mast.position.y = y / 2;
        const on = seg(t, T0 - 0.05, T0 + 0.28); w.lit.alphaTest = lerp(0.99, 0.12, on); const fl = t > T0 && t < T0 + 0.5 ? 1 + 0.9 * bell(seg(t, T0, T0 + 0.5)) : 1; w.lit.color.set('#ffd45a').multiplyScalar(1.55 * fl * (0.96 + 0.04 * Math.sin(t * 5 + i))); w.hl.material.opacity = 0.16 * on + 0.5 * bell(seg(t, T0 - 0.05, T0 + 0.8));
      });
      if (hug > 0) { const w = wings[near]; w.kn.updateWorldMatrix(true, false); w.kn.getWorldPosition(tgt); reach(AS, 'R', tgt, hug, [-0.2, -1, 0.5]); }
      AS.root.updateMatrixWorld(true); hip.set(0, 0.92, -0.16).applyMatrix4(AS.root.matrixWorld); F.copy(hip).sub(PH); const sl = 0.3 + 0.12 * F.length(); rm.visible = AS.root.visible;
      rope.update((u, o) => { o.copy(PH).lerp(hip, u); const s = Math.sin(PI * u); o.x += s * sl * 0.5 * Math.sin(u * 7 + t * 0.9); o.y += -s * sl * (0.55 + 0.35 * Math.sin(u * 5.2 - t * 0.7)); o.z += s * sl * (0.4 + 0.4 * Math.sin(u * 6.4 + t * 0.6)); }, () => 0.017);
      /* 太陽從地球邊緣升起 */
      const az = Math.atan2((k - 1) / 2 * gap + 2.0, D + 1.9), el = lerp(-0.1, 0.05 - 0.09 * Math.max(0, az - 0.3), d2); sunG.position.set(cam.position.x + Math.sin(az) * 330, cam.position.y + Math.sin(el) * 330, cam.position.z - Math.cos(az) * 330); EU.sd.value.copy(sunG.position).sub(cam.position).normalize(); sunG.visible = d2 > 0.01; sunS.forEach((s, j) => { s.material.opacity = d2 * (0.9 + 0.1 * Math.sin(t * 7 + j)); }); streak.material.opacity = 0.7 * d2; dawnL.intensity = 3.2 * d2;
      ok.visible = t > FIN + 1.75; if (ok.visible) { ok.position.set(0, PY + 1.55, TZ + 0.4); ok.scale.setScalar(Math.max(0.01, ease.outBack(seg(t, FIN + 1.75, FIN + 2.1), 2)) * (0.85 + k * 0.09)); ok.quaternion.copy(cam.quaternion); }
      jet.update(t); sp.update(t); rig(cam, t, { shake: H.shake * 0.4, hand: 0.05 }); const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 0.95 + 0.25 * d2, exposure: 1.0, vignette: 0.5, sat: 1.1, dof: 0 };
    }
  };
}

/* ======================================================================
   2. 火星降落
   ====================================================================== */
function retroRocket() {
  const g = new THREE.Group(), white = mat('#f4f5f8', { r: 0.26, cc: 0.9 }), red = mat('#d8281e', { r: 0.25, cc: 1 }), st = metal('#b8bec8', 0.28), dk = mat('#20242e', { r: 0.7 });
  const pr = [[0.5, 0.75], [0.74, 1.15], [0.9, 1.7], [0.95, 2.25], [0.9, 2.9], [0.77, 3.6], [0.58, 4.25]], rAt = y => { for (let i = 1; i < pr.length; i++) if (y <= pr[i][1]) { const [a, b] = [pr[i - 1], pr[i]]; return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])); } return 0.5; };
  const sm = Array.from({ length: 40 }, (_, i) => { const y = lerp(0.75, 4.25, i / 39); return [(rAt(y - 0.12) + rAt(y) + rAt(y + 0.12)) / 3, y]; });
  const tx = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#f4f5f8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(80,90,110,.4)'; c.lineWidth = 3; for (const y of [140, 330, 560, 760, 900]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(i * w / 12, 0); c.lineTo(i * w / 12, h); c.stroke(); } c.fillStyle = '#d8281e'; c.fillRect(0, 60, w, 54); c.fillRect(0, h - 90, w, 90); for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(70,80,100,.4)'; c.beginPath(); c.arc((i % 60) * w / 60, [140, 330, 560, 760, 900][Math.floor(i / 60)] + 10, 2.6, 0, 7); c.fill(); } });
  mesh(lathe(sm, 64), mat('#ffffff', { map: tx, r: 0.28, cc: 0.8 }), 0, 0, 0, g); mesh(lathe([[0.585, 4.23], [0.5, 4.55], [0.34, 4.95], [0.16, 5.25], [0.03, 5.42], [0.001, 5.43]], 48), red, 0, 0, 0, g); mesh(cyl(0.02, 0.035, 0.5, 8), st, 0, 5.62, 0, g); mesh(sphere(0.055, 12, 8), glow('#ff5a3a', 3), 0, 5.9, 0, g, false); mesh(new THREE.TorusGeometry(0.59, 0.03, 8, 56), st, 0, 4.24, 0, g).rotation.x = PI / 2;
  const w1 = group(g, 0, 3.55, rAt(3.55) - 0.03); w1.rotation.x = -0.2; mesh(new THREE.TorusGeometry(0.25, 0.055, 12, 36), st, 0, 0, 0.03, w1); mesh(sphere(0.25, 28, 16), mat('#5ac8ff', { r: 0.06, cc: 1, m: 0.2, e: '#2a7ac0', ei: 0.5 }), 0, 0, 0, w1).scale.z = 0.35;
  mesh(cyl(0.5, 0.42, 0.2, 40), dk, 0, 0.68, 0, g); mesh(lathe([[0.16, 0.62], [0.17, 0.5], [0.27, 0.34], [0.36, 0.18]], 32), mat('#7a7e88', { m: 1, r: 0.3, cc: 0, side: THREE.DoubleSide }), 0, 0, 0, g);
  /* 三片尾翼兼起落架：展開時往外轉 */
  const legs = [0, 1, 2, 3].map(i => { const a = i * PI / 2 + PI / 4, p = group(g); p.rotation.y = a; const h = group(p, 0, 1.55, 0.86), f = new THREE.Shape(); f.moveTo(0, 0.55); f.quadraticCurveTo(0.42, 0.3, 0.56, -0.5); f.lineTo(0.62, -1.42); f.lineTo(0.46, -1.42); f.quadraticCurveTo(0.34, -0.75, -0.06, -0.55); const m = mesh(new THREE.ExtrudeGeometry(f, { depth: 0.09, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), red, 0, 0, 0, h); m.rotation.y = -PI / 2; m.position.x = 0.045; mesh(cyl(0.17, 0.2, 0.09, 24), st, 0, -1.48, 0.54, h); return h; });
  /* 艙口（正面）：門框、裡面的燈光；門板往下翻成斜坡，再伸出第二節 */
  const HY = 1.35, HZ = 0.96; const fr = group(g, 0, HY, 0); mesh(rbox(1.12, 1.3, 0.3, 0.12), st, 0, 0.58, HZ - 0.12, fr); mesh(rbox(0.94, 1.12, 0.02, 0.05), glow('#ffcf8a', 0.95), 0, 0.57, HZ + 0.035, fr, false); mesh(rbox(0.94, 0.03, 0.4, 0.01), dk, 0, 0.0, HZ - 0.1, fr);
  const ramp = group(g, 0, HY, HZ + 0.06), L1 = 1.42, plateT = canvasTex(256, 384, (c, w, h) => { c.fillStyle = '#8f98a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#747d8e'; for (let y = 0; y < 16; y++) c.fillRect(24, y * 24 + 4, w - 48, 10); c.fillStyle = '#ffc42a'; c.fillRect(0, 0, 18, h); c.fillRect(w - 18, 0, 18, h); }), pm = mat('#ffffff', { map: plateT, r: 0.5, m: 0.4 });
  mesh(new THREE.BoxGeometry(1.0, L1, 0.06), [st, st, st, st, white, pm], 0, L1 / 2, 0, ramp); const r2 = group(ramp); mesh(new THREE.BoxGeometry(0.9, L1, 0.045), [st, st, st, st, st, pm], 0, L1 / 2, 0.035, r2);
  const flame = group(g, 0, 0.2, 0), fo = mesh(new THREE.ConeGeometry(0.42, 3.4, 28, 1, true), glow('#ff7a1a', 2.0, { t: 0.7, add: true, dw: false, side: THREE.DoubleSide }), 0, -1.7, 0, flame, false), fi = mesh(new THREE.ConeGeometry(0.22, 2.0, 24, 1, true), glow('#bfe0ff', 3.4, { t: 0.9, add: true, dw: false, side: THREE.DoubleSide }), 0, -1.0, 0, flame, false); fo.rotation.x = fi.rotation.x = PI; const fh = halo('#ffb060', 4.6, 1.1); fh.position.y = -0.6; flame.add(fh);
  shadowAll(g); flame.traverse(o => { o.castShadow = false; }); return { g, legs, ramp, r2, flame, HY, HZ: HZ + 0.06, L1 };
}
function mars(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'mars'), last = times[k - 1];
  const S = new THREE.Scene(); sky(S, { top: '#8a5a48', mid: '#d89a6c', bot: '#f4cfa0', sun: [-0.5, 0.2, -1], sunCol: '#dfe8ff' }); S.fog = new THREE.Fog('#e0ac7c', 18, 95);
  lights(S, { key: '#fff0dc', keyI: 2.7, keyPos: [-6, 8, 6], rim: '#ffd0a0', rimI: 1.2, hemiSky: '#ffd8b0', hemiGround: '#8a3a1c', hemiI: 0.95, size: 7 }); S.userData.envI = 0.55;
  /* 紅色沙地：遠處有起伏、近處有坑洞與石頭 */
  const nt = noiseTex(), sand = new THREE.MeshStandardMaterial({ color: '#c8622e', roughness: 0.96 }); sand.onBeforeCompile = s => { s.uniforms.nt = { value: nt }; s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = (modelMatrix * vec4(transformed, 1.)).xyz;'); s.fragmentShader = 'uniform sampler2D nt; varying vec3 vP;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { vec4 a = texture2D(nt, vP.xz * .035), b = texture2D(nt, vP.xz * .21), c = texture2D(nt, vP.xz * 1.1); float rp = sin(vP.z * 5. + a.r * 26. + vP.x * .8) * .5 + .5; diffuseColor.rgb *= mix(vec3(.72, .62, .55), vec3(1.25, 1.18, 1.08), a.g * .5 + b.r * .5) * (.86 + .28 * c.b) * (.93 + .12 * rp); }`); };
  const gg = new THREE.PlaneGeometry(200, 160, 100, 80), gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = -gp.getY(i) - 40, d = Math.hypot(x, z + 2); gp.setY(i, -z); const far = smooth(seg(d, 9, 40)); gp.setZ(i, far * (2.6 * noise1(x * 0.07 + 3) * noise1(z * 0.09 + 8) + 1.4 * noise1(x * 0.17 + z * 0.1)) - far * 0.2); } gg.computeVertexNormals(); const gm = mesh(gg, sand, 0, 0, 0, S); gm.rotation.x = -PI / 2; gm.castShadow = false; gm.receiveShadow = true;
  const ridge = (z, h, c, sd) => { const sh = new THREE.Shape(); sh.moveTo(-110, -4); for (let x = -110; x <= 110; x += 2) { const q = noise1(x * 0.045 + sd), m = smooth(seg(q, 0.05, 0.28)); sh.lineTo(x, h * (0.18 + 0.75 * m) + h * 0.07 * noise1(x * 0.4 + sd)); } sh.lineTo(110, -4); mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: c, fog: false }), 0, 0, z, S, false); }; ridge(-88, 17, '#d8976a', 2); ridge(-72, 11, '#c07a4e', 7);
  for (const [x, z, s, q] of [[-5.6, -4.2, 0.9, 1], [6.2, -5.4, 1.3, 2], [-7.8, -0.6, 0.55, 3], [7.6, -0.4, 0.7, 4], [4.7, 2.4, 0.26, 5], [-4.6, 2.9, 0.3, 6], [-9.5, -8, 1.8, 7], [11, -9, 2.1, 8], [3.9, -7.6, 0.6, 9]]) boulder(S, x, s * 0.3, z, s, '#a8502a', q);
  { const n = 220, im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.07), mat('#a04c28', { r: 1, flat: true }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(); for (let i = 0; i < n; i++) { let x, z; do { x = R.range(-12, 12); z = R.range(-10, 5); } while (Math.hypot(x, z + 3.6) < 3.3 || (Math.abs(x) < 3.2 && z > -1 && z < 3)); im.setMatrixAt(i, m.compose(V3(x, 0.02, z), q.setFromEuler(new THREE.Euler(R() * 6, R() * 6, 0)), V3(1, 0.8, 1).multiplyScalar(R.range(0.5, 2.6)))); } im.castShadow = im.receiveShadow = true; S.add(im); }
  /* 降落場：六角平台、圓圈標誌、邊緣燈 */
  const RZ = -3.7, pad = group(S, 0, 0, RZ), pT = canvasTex(1024, 1024, (g, w) => { g.fillStyle = '#6a625e'; g.fillRect(0, 0, w, w); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,200,160' : '20,10,8'},.06)`; g.fillRect(R() * w, R() * w, 5, 5); } g.translate(w / 2, w / 2); g.lineWidth = 34; g.strokeStyle = '#ffc42a'; g.beginPath(); g.arc(0, 0, 400, 0, 7); g.stroke(); g.strokeStyle = '#f4f0ea'; g.lineWidth = 16; g.beginPath(); g.arc(0, 0, 250, 0, 7); g.stroke(); const q = g.createRadialGradient(0, 0, 0, 0, 0, 230); q.addColorStop(0, 'rgba(10,6,4,.85)'); q.addColorStop(1, 'rgba(10,6,4,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 230, 0, 7); g.fill(); });
  mesh(new THREE.CylinderGeometry(3.05, 3.2, 0.12, 6), [mat('#4a4442', { r: 0.8 }), mat('#ffffff', { map: pT, r: 0.8 }), mat('#4a4442')], 0, 0.0, 0, pad); const PL = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU + 0.26; return mesh(sphere(0.07, 12, 8), glow('#5ad8ff', 2.4), Math.cos(a) * 2.68, 0.1, Math.sin(a) * 2.68, pad, false); });
  /* 遠處的火星基地：透明圓頂與通道 */
  for (const [x, z, r] of [[-12, -15, 2.6], [-7.4, -17.5, 1.7], [13.5, -17, 2.2]]) { const g = group(S, x, 0, z); mesh(sphere(r, 40, 20), new THREE.MeshPhysicalMaterial({ color: '#cfeaff', roughness: 0.05, transparent: true, opacity: 0.3, clearcoat: 1 }), 0, 0, 0, g, false); mesh(new THREE.TorusGeometry(r, 0.12, 8, 48), mat('#e8ecf2', { r: 0.4 }), 0, 0.12, 0, g).rotation.x = PI / 2; for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(r * 1.004, 0.035, 6, 40, PI), mat('#e8ecf2', { r: 0.4 }), 0, 0, 0, g).rotation.y = i * PI / 4; for (let i = 0; i < 5; i++) { mesh(cyl(0.05, 0.07, 0.6, 6), mat('#6a4a2a'), Math.cos(i * 2.4) * r * 0.5, 0.3, Math.sin(i * 2.4) * r * 0.5, g); mesh(sphere(0.42, 14, 10), mat('#4a9a3a', { r: 0.9 }), Math.cos(i * 2.4) * r * 0.5, 0.85, Math.sin(i * 2.4) * r * 0.5, g); } }
  /* 火箭 */
  const K = retroRocket(), DN = 4.0; S.add(K.g); const FOOT = 2.36, SLOPE = Math.atan2(K.HY - 0.08, FOOT);
  const flyAt = t => { if (t < 2.55) { const u = 2.55 - t; return { y: 13 + 15 * u, x: 5.5 * Math.pow(u / 2.55, 1.1) * 2.6, rz: lerp(1.75, 0.0, ease.inOut(seg(t, 1.85, 2.6))) }; } const u = seg(t, 2.55, DN); return { y: 0.06 + 13 * Math.pow(1 - u, 2.05), x: 0, rz: 0.06 * Math.sin(t * 6) * (1 - u) }; };
  const heat = halo('#ff7a2a', 7, 1.5); S.add(heat); const rl = new THREE.PointLight('#ff8a3a', 0, 24, 1.2); S.add(rl);
  /* 號碼膠囊：白底紅條紋的球，停下來才翻出號碼 */
  const cT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#f4f5f8'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8281e'; g.fillRect(0, h / 2 - 26, w, 52); g.fillStyle = '#2a3a5a'; for (let i = 0; i < 4; i++) { g.font = `900 70px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', w * (i + 0.5) / 4, 52); g.fillText('★', w * (i + 0.5) / 4, h - 48); } });
  const r = 0.42, gap = Math.min(1.22, 5.2 / Math.max(k, 2)), SF = Math.min(1, gap / 1.0), BR = r * SF, SZ = 1.55, H0 = V3(0, K.HY + 0.03, RZ + K.HZ);
  const pods = nums.map((n, i) => { const b = secretBall(n, BR, '#ffe9b0', { mat: mat('#ffffff', { map: cT, r: 0.25, cc: 1 }) }); S.add(b); return { b, T0: times[i], x: (i - (k - 1) / 2) * gap }; });
  const L0 = 0.55, L1 = Math.hypot(FOOT, K.HY - 0.08), roll = (o, d) => { const L2 = Math.hypot(o.x, SZ - (H0.z + FOOT)); if (d < L0) return [0, H0.y + BR, H0.z - L0 + d]; if (d < L0 + L1) { const u = (d - L0) / L1; return [0, lerp(H0.y, 0.09, u) + BR / Math.cos(SLOPE) * 0.98, H0.z + FOOT * u]; } const u = Math.min(1, (d - L0 - L1) / L2); return [o.x * smooth(u) * 0.35 + o.x * u * 0.65, lerp(0.09, 0, Math.min(1, u * 4)) + BR, lerp(H0.z + FOOT, SZ, u)]; };
  /* 外星人 */
  const AL = [[-2.75, -0.35, 0.75, 1.18], [2.9, -0.6, -0.8, 1.28], [-4.0, -1.7, 0.95, 1.08]].map(([x, z, ry, h], i) => { const C = cast('greyalien', { height: h }); C.root.position.set(x, 0, z); S.add(C.root); return { C, x, z, ry, i }; });
  const FIN = last + 1.05, plan = i => { const p = [[-1, 'Point', false]]; p.push([2.7 + i * 0.12, 'Stomp', true, 1.5], [4.3, 'Idle']); times.forEach((T, j) => { if (j % 3 === i || i === 0) p.push([T + 0.02, 'Dance'], [T + 1.25, 'Idle']); }); p.push([FIN + 0.9 + i * 0.1, 'Bow', false], [FIN + 2.3 + i * 0.1, 'Dance']); return p.sort((a, b) => a[0] - b[0]); }; AL.forEach((a, i) => { a.plan = plan(i); });
  const AS = cast('astronaut', { height: 1.66 }); S.add(AS.root);
  /* 沙塵、煙、火花 */
  const dust = new Particles(2200, { shape: 'smoke', add: false, drag: 1.3, grow: 3.4, gravity: [0, 0.15, 0], opacity: 0.34, fadeIn: 0.06, fadeOut: 0.3 });
  for (let i = 0; i < 1300; i++) { const a = R() * TAU, tt = lerp(3.0, 4.0, Math.sqrt(R())), v = R.range(3.5, 10); dust.add([Math.cos(a) * 0.5, 0.15, RZ + Math.sin(a) * 0.5], [Math.cos(a) * v, R.range(0.15, 1.3), Math.sin(a) * v], tt, R.range(0.6, 1.25), R.range(0.35, 0.9), R.pick(['#d88a58', '#c8703e', '#e8a878']), 1); }
  for (let i = 0; i < 420; i++) { const tt = 0.1 + R() * 2.5, q = flyAt(tt); dust.add([q.x, q.y + 2.6, RZ], [R.range(-0.6, 0.6), R.range(3, 9), R.range(-0.6, 0.6)], tt, R.range(0.8, 1.6), R.range(0.4, 0.9), '#f0c8a0', 0.9); }
  pods.forEach(o => { for (let j = 0; j < 26; j++) { const u = j / 26, tt = lerp(o.T0 - 0.55, o.T0, u), p = roll(o, L0 + L1 + Math.hypot(o.x, SZ - H0.z - FOOT) * smooth(0.35 + u * 0.65)); dust.add([p[0], 0.06, p[2]], [R.range(-0.4, 0.4), R.range(0.2, 0.7), R.range(-0.6, 0)], tt, R.range(0.4, 0.8), R.range(0.08, 0.16), '#d89060', 0.8); } }); dust.done(); S.add(dust.points);
  const spk = new Particles(1500, { shape: 'spark', gravity: [0, -5, 0], drag: 0.8 }); for (let i = 0; i < 620; i++) { const tt = lerp(2.62, 4.0, R()), q = flyAt(tt); spk.add([q.x + R.range(-0.2, 0.2), q.y - 0.4, RZ + R.range(-0.2, 0.2)], [R.range(-1.6, 1.6), R.range(-9, -3), R.range(-1.6, 1.6)], tt, R.range(0.25, 0.6), R.range(0.04, 0.1), R.pick(['#ffcf5a', '#ff7a2a', '#fff3c0']), 3); } for (let i = 0; i < 320; i++) { const tt = R() * 2.2, q = flyAt(tt); spk.add([q.x + R.range(-0.6, 0.6), q.y + 2 + R.range(-1, 1), RZ + R.range(-0.6, 0.6)], [R.range(-1, 1), R.range(2, 10), R.range(-1, 1)], tt, R.range(0.3, 0.8), R.range(0.06, 0.15), R.pick(['#ffb04a', '#ff6a2a']), 3); } spk.done(); S.add(spk.points);
  const st = new Particles(700, { shape: 'star', gravity: [0, -1.6, 0], drag: 1.4 }); pods.forEach(o => st.burst({ t: o.T0, n: 90, at: [o.x, BR, SZ], r: 0.35, speed: [1.2, 3.6], life: [0.5, 1.2], size: [0.035, 0.09], colors: ['#ffffff', '#ffe27a', '#ff9a5a'], k: 2.8, R })); st.done(); S.add(st.points);
  const conf = new Confetti(320, { fall: 0.45 }); for (const s of [-1, 1]) conf.burst({ t: FIN + 2.35, n: 160, at: [s * 3.4, 0.4, -0.4], dir: [-s * 0.35, 1, 0.1], cone: 0.45, speed: [4, 8], colors: ['#ff5a3a', '#ffd34d', '#5ad8ff', '#ffffff'], R }); conf.done(); S.add(conf.mesh);
  const ring = shockRing('#ffd0a0', 1.8); ring.rotation.x = -PI / 2; ring.position.set(0, 0.12, RZ); S.add(ring); const hi = say(S, '你好！', '#ff7a2a', '#c8301a', 0.95), hi2 = say(S, '♪♪', '#4ab86a', '#1d8a4a', 0.6);
  /* 運鏡 */
  const cam = cam0(), keys = [], A0 = times[0] - 1.3;
  shot(keys, 0, 1.25, [-3.3, 1.0, 4.4], [-0.6, 1.15, -1.2], [-3.0, 0.7, 4.0], [1.2, 5.6, -4.4], 46, 52, 'inOut'); shot(keys, 1.25, 2.62, [3.2, 9, 17], [5.0, 33.5, RZ], [1.2, 7, 15], [0, 14.2, RZ], 34, 38, 'lin'); shot(keys, 2.62, 4.35, [4.6, 0.85, 5.8], [0, 5.6, RZ], [4.0, 1.2, 5.6], [0, 2.1, RZ], 52, 46, 'out'); if (A0 - 4.35 > 0.9) shot(keys, 4.35, A0, [-1.9, 1.35, 3.6], [0, 1.45, RZ + 1.0], [-1.45, 1.15, 3.1], [0, 1.25, RZ + 1.3], 42, 40);
  pods.forEach((o, i) => { const T0 = o.T0, nx = i < k - 1 ? times[i + 1] - 1.3 : FIN - 0.1; shot(keys, i || A0 - 4.35 > 0.9 ? T0 - 1.3 : 4.35, T0 - 0.42, [1.5, 0.75, 3.3], [0, 1.35, RZ + 1.2], [1.0 + o.x * 0.3, 0.8, 4.0], [o.x * 0.35, 0.6, -0.8], 42, 42); keys.push({ t: T0 - 0.02, p: [o.x * 0.8 + 0.25, 0.85, SZ + 3.0], l: [o.x, 0.22, SZ], fov: 38, e: 'inOut' }); keys.push({ t: nx, p: [o.x * 0.85, 0.8, SZ + 2.75], l: [o.x, 0.22, SZ], fov: 36, e: 'inOut' }); });
  shot(keys, FIN - 0.1, FIN + 1.45, [-1.5, 2.5, 3.6], [0, 1.95, RZ + 0.9], [-1.0, 2.35, 4.2], [0, 1.35, -1.4], 40, 40); keys.push({ t: FIN + 2.5, p: [0.2, 1.75, 5.9 + k * 0.3], l: [0, 0.75, -0.4], fov: 44, e: 'inOut' }); keys.push({ t: dur + 0.5, p: [0.5, 1.85, 6.5 + k * 0.3], l: [0, 0.95, -0.8], fov: 45, e: 'out' });
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      const q = flyAt(t), burn = smooth(seg(t, 2.5, 2.7)) * (1 - smooth(seg(t, DN - 0.05, DN + 0.12))), sq = bell(seg(t, DN, DN + 0.42)); K.g.position.set(q.x, q.y - 0.09 * sq, RZ); K.g.rotation.set(0, 0, 0); if (q.rz) { K.g.rotation.z = q.rz; const c = 2.6; K.g.position.x += Math.sin(q.rz) * c; K.g.position.y += c - Math.cos(q.rz) * c; }
      K.legs.forEach(l => { l.rotation.x = lerp(0.5, 0, ease.outBack(seg(t, 3.0, 3.45), 1.6)); }); const fk = 0.85 + 0.15 * Math.sin(t * 50) + 0.1 * noise1(t * 30); K.flame.visible = burn > 0.01; K.flame.scale.set(fk * (0.8 + 0.4 * burn), Math.max(0.01, burn) * fk * lerp(1.25, 0.55, seg(t, 3.5, DN)), fk * (0.8 + 0.4 * burn)); rl.position.set(q.x, Math.max(0.4, q.y - 0.6), RZ); rl.intensity = 34 * burn * fk;
      heat.visible = t < 2.4; heat.material.opacity = 0.85 * (1 - smooth(seg(t, 1.7, 2.4))) * fk; heat.position.set(K.g.position.x - 1.6 * Math.sin(q.rz), K.g.position.y + 2.2 * Math.cos(q.rz) - 0.6, RZ);
      const dn = ease.outBounce(seg(t, 4.35, 4.95)), ex = smooth(seg(t, 4.8, 5.15)) * Math.min(1, (times[0] - 1.25 - 4.8 > 0.3 ? 1 : seg(t, 4.8, times[0] - 1.25))); K.ramp.rotation.x = (PI / 2 + SLOPE) * dn; K.r2.position.y = (L1 - K.L1 - 0.02) * ex; K.r2.visible = dn > 0.05;
      PL.forEach((l, i) => { l.material.color.set('#5ad8ff').multiplyScalar(0.7 + 2.2 * Math.max(0, Math.sin(t * 5 - i * 0.52))); });
      pods.forEach((o, i) => { const T0 = o.T0, a = T0 - 1.25, on = t > a; o.b.visible = on; if (!on) return; const L = L0 + L1 + Math.hypot(o.x, SZ - H0.z - FOOT), u = seg(t, a, T0 - 0.02), e = u * u * (2.4 - 1.4 * u) , d = L * e, p = roll(o, d), op = t >= T0 - 0.04; o.b.position.set(p[0], p[1] + (op ? 0.16 * bell(seg(t, T0, T0 + 0.42)) : 0), p[2]); o.b.userData.m.rotation.set(d / BR, 0, 0); o.b.userData.show(op, op ? 0.12 + 0.6 * bell(seg(t, T0, T0 + 0.7)) : 0, op ? (1 - ease.out(seg(t, T0, T0 + 0.4))) * TAU + 0.12 * Math.sin(t + i) : 0); });
      AL.forEach(a => { a.C.act(t, a.plan, 0.2); const cover = bell(seg(t, 3.3, 4.6)); a.C.root.rotation.y = t < 4.3 ? lerp(a.ry + (a.x < 0 ? 1.6 : -1.6), a.ry + (a.x < 0 ? 0.9 : -0.9), smooth(seg(t, 2.6, 4.0))) : lerp(a.ry + (a.x < 0 ? 0.9 : -0.9), a.ry, smooth(seg(t, 4.3, 5.0))); a.C.root.rotation.x = -0.12 * cover; a.C.root.position.y = 0; });
      const WK = 2.25, go = seg(t, FIN + 0.05, FIN + WK), z = lerp(H0.z - 0.35, H0.z + FOOT + 0.35, go), ru = seg(z, H0.z, H0.z + FOOT); AS.root.visible = t > FIN - 0.12; AS.root.position.set(0, z > H0.z + FOOT ? 0 : lerp(H0.y, 0.09, ru), z); AS.act(t, [[-1, 'Walk', true, Math.hypot(FOOT + 0.7, H0.y) / (WK - 0.05) / pace('Walk', 1.66)], [FIN + WK, 'Wave'], [FIN + 3.3, 'Cheer']], 0.25);
      ring.userData.anim(t, DN - 0.05, 9, 0.8); hi(t, FIN + 2.0, 1.15, 1.85, H0.z + FOOT + 0.5, cam); hi2(t, FIN + 2.6, -2.7, 1.75, -0.3, cam);
      dust.update(t); spk.update(t); st.update(t); conf.update(t); rig(cam, t, { shake: H.shake + 0.1 * burn * smooth(seg(t, 2.9, 3.8)) + 0.3 * bell(seg(t, DN, DN + 0.4)), hand: 0.035 });
      const cf = cutFx(t, cuts); return { flash: cf.flash, zoom: cf.zoom, bloom: 0.65 + 0.35 * burn, exposure: 0.98, vignette: 0.45, sat: 1.1, tint: [1.02, 0.99, 0.96] };
    }
  };
}

export const SCENES = {
  rocket(X) { return X.v === 1 && hasModel('astronaut') ? spacewalk(X) : X.v === 2 && hasModel('astronaut') && hasModel('greyalien') ? mars(X) : OLD.rocket(X); }
};
