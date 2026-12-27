/* 滾球迷宮 — 大螢幕頒獎典禮：前三名的球依序落上頒獎台（第三名 → 第二名 → 鼓聲 → 冠軍），12 個主題的吉祥物當觀眾。
   時間點跟配樂 podium.mp3 對齊（assets/sound/music.js 的 CEREMONY）。舞台的材質、顏色跟這一局的主題和畫風相同；模型全部用程式產生（自製）。
   座標：x 右、y 上、鏡頭在 +z（吉祥物的臉朝 +z，正面看剛好）。 */
import { THREE, Stage, G3, LOOK, TAU, clamp, seg, io, out3, back, pet } from './tm-show-kit.js?v=tm13';
import { View, BALLS, ballTexture } from './tm-scene.js?v=tm13';
import { levelAt } from './tm-levels.js?v=tm13';
import { texUrl, mix } from './tm-skin.js?v=tm13';
import { track, warm } from './tm-audio.js?v=tm13';
const { cyl, egg, box, plate } = G3, AT = { third: 1.4, second: 3.6, drum: 5.4, first: 7.4, end: 17 }, R = .74;
const SPOT = [[0, 2.35, AT.first, '#ffd23f'], [-2.55, 1.55, AT.second, '#dfe8f5'], [2.55, 1.05, AT.third, '#f0a05a']];   // x、台子高度、揭曉時間、獎牌色
const FANS = ['nut', 'bird', 'robot', 'bear', 'snow', 'crab', 'cat', 'imp', 'fox', 'dino', 'eraser', 'bunny'];
export const preload = () => warm('podium');

export class Podium {
  constructor(el) { this.el = el; this.id = 0; }
  get open() { return !this.el.classList.contains('hidden'); }
  /* places：依名次排好的前三名 [{ rank, name, unit, text, b 球編號 或 color 隊伍色 }]；播完停在最後的畫面，按按鈕才關 */
  async play({ places, theme, style, title, onClose }) {
    this.close(true); const id = ++this.id, el = this.el, L = LOOK[theme] || LOOK.wood; this.onClose = onClose; this.places = places.slice(0, 3);
    el.style.setProperty('--a', L.a); el.style.setProperty('--c', L.c); el.style.setProperty('--d', mix(L.d, '#0a0818', .5));
    el.innerHTML = `<canvas></canvas><div class="tp-dark"></div><div class="tp-title"><b>🏆 頒獎典禮</b><span>${title}</span></div><div class="tp-call">冠軍是…</div>${this.places.map((p, i) => `<div class="tp-tag t${i}"><b>${p.name}<small>${p.unit}</small></b><span>${p.text}</span></div>`).join('')}<div class="tp-btns"><button type="button" data-end>看排行榜 ▶</button></div>`;
    el.classList.remove('hidden', 'dark', 'win'); el.querySelector('[data-end]').onclick = () => this.close();
    try { await this.build(theme, style, id); } catch (e) { console.warn('頒獎典禮不能播放', e); if (id === this.id) this.close(); return; }
    if (id !== this.id) return; el.classList.add('in'); this.t = 0; this.said = new Set(); this.song = track('podium'); const t0 = performance.now(); let last = t0;
    const f = now => { if (id !== this.id) return; this.raf = requestAnimationFrame(f); if (now - last < 15) return; const dt = Math.min(.1, (now - last) / 1000); last = now; this.t = (now - t0) / 1000; this.draw(this.t, dt); }; this.raf = requestAnimationFrame(f);
  }
  close(quiet) {
    this.id++; cancelAnimationFrame(this.raf); this.song?.stop(.6); this.song = null; if (this.view) { this.S?.end(); const r = this.view.r; this.view = this.S = null; r.dispose(); r.forceContextLoss(); }
    if (!this.open) return; this.el.classList.add('hidden'); this.el.classList.remove('in', 'dark', 'win'); this.el.innerHTML = ''; if (!quiet) this.onClose?.();
  }
  async build(theme, style, id) {
    const V = new View(this.el.querySelector('canvas'), { quality: 1.5, style }); this.view = V; await V.setLevel(levelAt(1, 3), theme); if (id !== this.id) return;
    V.maze.visible = V.ball.visible = V.shade.visible = V.halo.visible = false; V.r.shadowMap.enabled = false; V.sun.position.set(-3, 9, 9); V.sun.target.position.set(0, 1, 0); V.sun.target.updateMatrixWorld();
    const S = this.S = new Stage(V), L = S.look, C = c => S.col(c), ld = new THREE.TextureLoader(), tex = async (part, k) => { const t = await ld.loadAsync(texUrl(theme, part, style)).catch(() => null); if (t) { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...k); t.anisotropy = 4; } return t; };
    const [wall, floor, maps] = await Promise.all([tex('abyss', [1, 1]), tex('floor', [7, 5]), Promise.all(this.places.map(p => p.color ? null : ballTexture(BALLS[p.b] ? p.b : 0)))]); if (id !== this.id) return;
    this.cam = new THREE.PerspectiveCamera(32, 1.7, .5, 80); V.scene.background = new THREE.Color(mix(L.d, '#0a0818', .4));
    const mesh = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); S.root.add(o); return o; };
    mesh(new THREE.PlaneGeometry(46, 26), new THREE.MeshBasicMaterial({ map: wall, color: wall ? '#b9b3cf' : L.d }), 0, 7, -9); mesh(new THREE.PlaneGeometry(46, 26).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: floor, color: floor ? '#ffffff' : L.c }), 0, 0, 4);
    // 光芒、聚光燈、彩旗、布幕
    this.rays = S.decal(17, 17, (g, w) => { g.translate(w / 2, w / 2); for (let i = 0; i < 14; i++) { g.rotate(TAU / 14); const q = g.createLinearGradient(0, 0, 0, -w / 2); q.addColorStop(0, 'rgba(255,240,170,.95)'); q.addColorStop(1, 'rgba(255,240,170,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.lineTo(-w * .055, -w / 2); g.lineTo(w * .055, -w / 2); g.fill(); } }, { order: 1 }); this.rays.position.set(0, 3.3, -6); this.rays.material.opacity = 0;
    this.spots = [-1, 1].map(s => { const m = S.decal(3.4, 13, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(255,250,215,.85)'); q.addColorStop(1, 'rgba(255,250,215,.05)'); g.fillStyle = q; g.beginPath(); g.moveTo(w * .44, 0); g.lineTo(w * .56, 0); g.lineTo(w, h); g.lineTo(0, h); g.fill(); }, { order: 25 }); m.geometry.translate(0, -6.5, 0); m.material.blending = THREE.AdditiveBlending; m.material.opacity = 0; m.position.set(s * 5.4, 9.4, 1.6); m.userData.s = s; return m; });
    this.flags = S.part(p => { for (const [x0, x1, y] of [[-9, 0, 7.05], [0, 9, 7.05]]) for (let i = 0; i <= 10; i++) { const k = i / 10, x = x0 + (x1 - x0) * k, Y = y - Math.sin(k * Math.PI) * .75; p(plate([[-.3, .02], [.3, .02], [0, -.62]], .05), L.pal[i % 4], x, Y, -4.5); } });
    const curtain = s => { const G = new THREE.Group(); S.root.add(G); S.part(p => { for (let i = 0; i < 6; i++) p(cyl(.42, .3, 14).rotateX(Math.PI / 2).scale(1, 33, 1), i % 2 ? L.a : mix(L.a, L.d, .28), s * i * .62, 4.9, 0, .02); }, G); G.position.set(s * 8.1, 0, -3.2); G.userData.s = s; return G; }; this.curtains = [-1, 1].map(curtain);
    // 頒獎台：第一名在中間
    this.blocks = this.places.map((p, i) => {
      const [x, h, , medal] = SPOT[i], G = new THREE.Group(); S.root.add(G); S.part(q => { q(box(2.36, h, 1.9), i ? L.b : L.a, 0, h / 2, 0, .03); q(box(2.56, .2, 2.1), medal, 0, h - .06, 0); q(box(2.56, .16, 2.1), mix(L.d, '#ffffff', .1), 0, .08, 0); q(cyl(.52, .1, 36), medal, 0, h * .5 + (i ? 0 : .12), .98); q(cyl(.42, .04, 36), '#fffaf0', 0, h * .5 + (i ? 0 : .12), 1.05, 0); }, G);
      const n = S.decal(.74, .74, (g, w) => { g.font = `900 ${w * .86}px "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = w * .1; g.strokeStyle = '#3a2412'; g.fillStyle = medal; g.strokeText(p.rank, w / 2, w * .55); g.fillText(p.rank, w / 2, w * .55); }); G.add(n); n.position.set(0, h * .5 + (i ? 0 : .12), 1.1); G.position.set(x, -h - .6, 0); return G;
    });
    const shadow = (w, d) => { const m = S.decal(w, d, (g, a, b) => { g.scale(1, b / a); const q = g.createRadialGradient(a / 2, a / 2, 0, a / 2, a / 2, a / 2); q.addColorStop(0, 'rgba(18,8,32,.62)'); q.addColorStop(.55, 'rgba(18,8,32,.42)'); q.addColorStop(1, 'rgba(18,8,32,0)'); g.fillStyle = q; g.fillRect(0, 0, a, a); }, { order: 2 }); m.rotation.x = -Math.PI / 2; return m; };
    // 得獎的球：學生自己選的那一顆；分組是隊伍顏色的球
    this.balls = this.places.map((p, i) => {
      const b = p.color ? [0, .3, 0, 1, .08] : BALLS[BALLS[p.b] ? p.b : 0]; let map = maps[i]; if (p.color) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = p.color; g.fillRect(0, 0, 512, 256); g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(0, 96, 512, 64); g.fillStyle = p.color; g.font = '900 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let k = 0; k < 4; k++) g.fillText('★', 64 + k * 128, 130); map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; }
      const G = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(R, 44, 30), new THREE.MeshPhysicalMaterial({ map, color: b[2] > .5 ? '#a9b2c0' : '#fff', roughness: b[1], metalness: b[2], clearcoat: b[3], clearcoatRoughness: .08, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: b[4], envMapIntensity: b[2] > .5 ? .75 : b[2] ? 1.5 : 2.4 })); G.add(m); if (S.kit.outline > .5) G.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.045, 32, 20), new THREE.MeshBasicMaterial({ color: '#2f2440', side: THREE.BackSide }))); G.visible = false; S.root.add(G); const sh = shadow(1.7, 1.1); sh.position.set(SPOT[i][0], SPOT[i][1] + .05, .1); sh.visible = false; return { G, m, sh };
    });
    this.crown = S.part(p => { p(plate([[-.52, -.2], [-.62, .4], [-.27, .1], [0, .58], [.27, .1], [.62, .4], [.52, -.2]], .16), '#ffd23f'); p(box(1.06, .14, .2), '#ffb52e', 0, -.24, 0); for (const [x, y, c] of [[-.62, .42, '#ff5d6c'], [0, .6, '#4aa3ff'], [.62, .42, '#3ccf7a']]) p(egg(.09, .09, .09), c, x, y, 0, .014); p(egg(.1, .1, .07), '#ff5d6c', 0, -.03, .1, .012); }); this.crown.visible = false;
    // 觀眾：左右各六個吉祥物，後排站在小台階上
    this.fans = FANS.map((k, i) => { const s = i % 2 ? 1 : -1, j = i >> 1, rear = j > 2, x = s * (4.55 + (j % 3) * 1.22 + (rear ? .5 : 0)), z = rear ? -.6 : 1.9, y = rear ? .85 : 0, G = pet(S, S.root, k), sc = 1.72; G.scale.setScalar(sc); const sh = shadow(1.3, .8); sh.position.set(x, y + .03, z + .05); return { G, x, y: y + .31 * sc, z, i, sh }; });
    for (const s of [-1, 1]) S.part(p => p(box(4.4, .8, 1.5), mix(L.b, L.d, .25), s * 6.35, .4, -.6));
    this.el.style.setProperty('--n', this.places.length); V.r.compile(V.scene, this.cam); this.draw(0, 0);
  }
  once(k, f) { if (!this.said.has(k)) { this.said.add(k); f(); } }
  rain(n, up = 0) { const S = this.S, L = S.look, w = 8; for (let i = 0; i < n; i++) S.bits.add({ x: (Math.random() * 2 - 1) * w, y: 7.4 + Math.random() * 1.5 + up, z: 1 + Math.random() * 4, vx: (Math.random() - .5) * .8, vy: -1.6 - Math.random() * 1.3, vz: 0, col: L.pal[i % L.pal.length], kind: i % 3 ? 'bit' : i % 2 ? 'star' : 'ribbon', size: .17 + Math.random() * .08, life: 4.6, flip: 5, drag: 0, a: 1 }); }
  draw(t, dt) {
    const V = this.view, S = this.S; if (!V) return; const cv = V.r.domElement, w = cv.clientWidth || 1280, h = cv.clientHeight || 720; if (w !== this.w || h !== this.h || this.cam.aspect !== w / h) { this.w = w; this.h = h; V.r.setSize(w, h, false); this.cam.aspect = w / h; }
    const said = this.said || new Set(), n = this.places.length, hit = i => SPOT[i][2], win = t >= AT.first; this.said = said;
    // 鏡頭：慢慢推近；揭曉冠軍時再拉近一點
    const push = io(seg(t, 0, 5)) * .7 + out3(seg(t, AT.first - .15, AT.first + 1.2)) * 1.5 - io(seg(t, 11, 15)) * 1.1, wide = Math.max(1, 1.62 / (w / h)); this.cam.position.set(Math.sin(t * .22) * .35, 3.1 + push * .1, (17.6 - push) * wide); this.cam.lookAt(0, 2.45 + (wide - 1) * 1.2, 0); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    this.curtains.forEach(c => { const s = c.userData.s, k = io(seg(t, .1, 1.3)); c.position.x = s * (.32 + k * 7.6); c.scale.x = 1 + (1 - k) * 1.65; c.position.z = -3.2 + (1 - k) * 6.2 * (k < 1); });
    this.places.forEach((p, i) => {
      const T = hit(i), [x, H] = SPOT[i], G = this.blocks[i], B = this.balls[i], up = back(seg(t, T - 1.15, T - .5)); G.position.y = -(H + .6) * (1 - up);
      const q = t - T; B.G.visible = q > -.42; let y = 0; if (q < 0) y = 7.2 * (1 - clamp((q + .42) / .42) ** 2); else { let v = 1.05, u = q; const tm = [.52, .36, .24]; for (const d of tm) { if (u < d) { y = v * 4 * (u / d) * (1 - u / d); break; } u -= d; v *= .4; } if (win && q > 1.3 && i === 0) y = Math.abs(Math.sin((t - AT.first) * 3.1)) * .32 * Math.min(1, (q - 1.3) * 2); else if (win && q > 1.3) y = Math.abs(Math.sin(t * 2.6 + i)) * .1; }
      const land = q > 0 && q < .16 ? 1 - Math.sin(q / .16 * Math.PI) * .16 : 1; B.G.scale.set(2 - land, land, 2 - land); B.G.position.set(x, H + .05 + R * land + y, .1); B.m.rotation.set(.25, t * 1.1 + i * 2, 0); B.sh.visible = q > -.05; B.sh.scale.setScalar(1 - Math.min(.5, y * .3));
      if (q >= 0) this.once('hit' + i, () => { S.burst(x, H + .4, 1.4, i ? 26 : 70, { speed: i ? 3 : 5.4, up: .6, size: .16, life: 1.2, flip: 5 }); S.puffs(x, H + .15, 1.3, 8, { speed: 1.5, size: .22 }); this.el.querySelector('.t' + i)?.classList.add('on'); if (!i) { this.el.classList.add('win'); this.rain(90, 1); } });
    });
    const drum = t >= AT.drum && !win; this.el.classList.toggle('dark', drum && n > 0);
    this.spots.forEach(m => { const s = m.userData.s, k = drum ? Math.min(1, (t - AT.drum) * 3) : win ? Math.max(0, 1 - (t - AT.first) * .35) * .7 + .12 : 0, g = seg(t, AT.first - .5, AT.first), a = Math.sin(t * 4.2 + s * 1.3) * .62 * (1 - g) - s * .62 * g; m.rotation.z = a; m.material.opacity = k * .8; });
    this.rays.material.opacity = win ? Math.min(.85, (t - AT.first) * 3) * (.75 + Math.sin(t * 3) * .12) : 0; this.rays.rotation.z = t * .22; this.rays.position.set(0, SPOT[0][1] + R, -5);
    const c = this.crown, ck = seg(t, AT.first + .55, AT.first + 1.05); c.visible = ck > 0 && !!this.balls[0]; if (c.visible) { const b = this.balls[0].G.position; c.position.set(b.x, b.y + R * .98 + (1 - out3(ck)) * 4 + .16, .1); c.rotation.set(0, Math.sin(t * 1.5) * .35, .08); }
    const loud = win ? 1 : t < AT.drum ? .55 * Math.max(0, ...this.places.map((_, i) => 1 - Math.abs(t - hit(i) - .5))) + .12 : .05; this.fans.forEach(f => { const j = Math.abs(Math.sin(t * (win ? 6.4 : 5) + f.i * .9)) * loud * .62, sh = drum ? Math.sin(t * 40 + f.i) * .02 : 0; f.G.position.set(f.x + sh, f.y + j, f.z); f.G.rotation.set(0, -Math.sign(f.x) * .32, Math.sin(t * 5 + f.i * 1.7) * .16 * loud); f.sh.scale.setScalar(1 - j * .3); });
    if (win) { this.acc = (this.acc || 0) + dt * (t < AT.end ? 26 : 7); while (this.acc > 1) { this.acc--; this.rain(1); } }
    for (const p of S.bits.list) if (p.kind !== 'puff') p.vy -= (p.drag ? 3.4 : .1) * dt; S.bits.update(dt);
    V.r.render(V.scene, this.cam);
    const v = new THREE.Vector3(); this.places.forEach((_, i) => { const e = this.el.querySelector('.t' + i); if (!e) return; v.set(SPOT[i][0], .02, 1.6).project(this.cam); e.style.transform = `translate(-50%, 0) translate(${((v.x + 1) / 2 * w).toFixed(1)}px, ${((1 - v.y) / 2 * h).toFixed(1)}px)`; });
  }
}
