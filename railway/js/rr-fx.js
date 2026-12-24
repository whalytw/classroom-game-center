/* 礦車競速 — 答題手感特效（平板）
   CartFx：掛在自己礦車上的 3D 粒子（答對噴火花、連對火焰尾巴、答錯冒黑煙）＋動物駕駛的反應（歡呼跳、搖頭）＋礦車搖晃，
           並把「鏡頭拉寬／晃動」的量交給 rr-scene 的鏡頭
   ScreenFx：疊在 3D 畫面上的平面特效（速度線、閃光、連對徽章、異次元標題卡）
   粒子用礦車自己的座標（+z 往前），所以不論在地球或異次元裡都會跟著車走。 */
import * as THREE from 'three';
import { ItemShow, ITEM_STYLE, IMPACT, impactText } from './rr-itemshow.js?v=rr41';

const VERT = `attribute float aSize; attribute vec4 aColor; varying vec4 vColor; uniform float uScale;
void main() { vColor = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / max(.4, -mv.z); }`;
const GLOW = `varying vec4 vColor; void main() { float r = length(gl_PointCoord - .5); if (r > .5) discard; float a = smoothstep(.5, 0., r); gl_FragColor = vec4(vColor.rgb + a * a * .2, vColor.a * a); }`;
const SMOKE = `varying vec4 vColor; void main() { float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(vColor.rgb, vColor.a * smoothstep(.5, .12, r)); }`;

/* 一組粒子（固定上限，死掉的用最後一顆補位） */
export class Pool {
  constructor(n, additive) {
    this.n = n; this.count = 0;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3);
    this.age = new Float32Array(n); this.life = new Float32Array(n);
    this.s0 = new Float32Array(n); this.s1 = new Float32Array(n);
    this.c = new Float32Array(n * 4); this.g = new Float32Array(n); this.drag = new Float32Array(n);
    this.fadeIn = new Float32Array(n);
    const geom = new THREE.BufferGeometry(), dyn = a => a.setUsage(THREE.DynamicDrawUsage);
    this.aPos = dyn(new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.aSize = dyn(new THREE.BufferAttribute(new Float32Array(n), 1));
    this.aCol = dyn(new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    geom.setAttribute('position', this.aPos); geom.setAttribute('aSize', this.aSize); geom.setAttribute('aColor', this.aCol);
    geom.setDrawRange(0, 0);
    this.uniforms = { uScale: { value: 600 } };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: additive ? GLOW : SMOKE,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.points = new THREE.Points(geom, this.material);
    this.points.frustumCulled = false; this.points.renderOrder = additive ? 6 : 5;
    this.points.name = additive ? 'CartFxGlow' : 'CartFxSmoke';
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav = 0, drag = 0, fadeIn = 0) {
    if (this.count >= this.n) return;
    const i = this.count++, i3 = i * 3, i4 = i * 4;
    this.p[i3] = x; this.p[i3 + 1] = y; this.p[i3 + 2] = z;
    this.v[i3] = vx; this.v[i3 + 1] = vy; this.v[i3 + 2] = vz;
    this.age[i] = 0; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1;
    this.c[i4] = r; this.c[i4 + 1] = g; this.c[i4 + 2] = b; this.c[i4 + 3] = a;
    this.g[i] = grav; this.drag[i] = drag; this.fadeIn[i] = fadeIn;
  }
  move(from, to) {
    const f3 = from * 3, t3 = to * 3, f4 = from * 4, t4 = to * 4;
    for (let k = 0; k < 3; k++) { this.p[t3 + k] = this.p[f3 + k]; this.v[t3 + k] = this.v[f3 + k]; }
    for (let k = 0; k < 4; k++) this.c[t4 + k] = this.c[f4 + k];
    this.age[to] = this.age[from]; this.life[to] = this.life[from]; this.s0[to] = this.s0[from]; this.s1[to] = this.s1[from];
    this.g[to] = this.g[from]; this.drag[to] = this.drag[from]; this.fadeIn[to] = this.fadeIn[from];
  }
  update(dt, scale) {
    const P = this.aPos.array, S = this.aSize.array, C = this.aCol.array;
    let i = 0;
    while (i < this.count) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { this.move(--this.count, i); continue; }
      const i3 = i * 3, i4 = i * 4, k = Math.exp(-this.drag[i] * dt);
      this.v[i3] *= k; this.v[i3 + 1] = this.v[i3 + 1] * k - this.g[i] * dt; this.v[i3 + 2] *= k;
      for (let j = 0; j < 3; j++) { this.p[i3 + j] += this.v[i3 + j] * dt; P[i3 + j] = this.p[i3 + j]; }
      const t = this.age[i] / this.life[i];
      S[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      C[i4] = this.c[i4]; C[i4 + 1] = this.c[i4 + 1]; C[i4 + 2] = this.c[i4 + 2];
      C[i4 + 3] = this.c[i4 + 3] * (1 - t) * (this.fadeIn[i] ? Math.min(1, t / this.fadeIn[i]) : 1);
      i++;
    }
    const geom = this.points.geometry;
    geom.setDrawRange(0, this.count);
    if (this.count) { this.aPos.needsUpdate = this.aSize.needsUpdate = this.aCol.needsUpdate = true; }
    this.uniforms.uScale.value = scale;
  }
  dispose() { this.points.removeFromParent(); this.points.geometry.dispose(); this.material.dispose(); }
}

const rnd = (a, b) => a + Math.random() * (b - a);

export class CartFx {
  /* level：1 = 完整、0.4 = 低畫質（粒子少一點） */
  constructor(rig, level = 1) {
    this.rig = rig; this.level = level;
    this.glow = new Pool(240, true);
    this.smoke = new Pool(80, false);
    rig.root.add(this.glow.points, this.smoke.points);
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.spark = 0; this.smokeT = 0; this.cheer = 0; this.cheerBig = false; this.sad = 0;
    this.kick = 0; this.shakeT = 0; this.shakeAmp = 0; this.fov = 0;
    this.acc = { spark: 0, flame: 0, smoke: 0, trail: 0, grind: 0 };
    this.wheels = null; this.driverBase = null;
  }

  /* ---------- 事件 ---------- */
  correct(streak) {
    this.spark = 1.4; this.kick = 1;
    this.cheer = 1; this.cheerBig = streak === 3 || streak === 5 || streak >= 10 && streak % 5 === 0;
    this.sad = 0; this.smokeT = 0;
  }
  wrong(timeout = false) {
    this.smokeT = timeout ? 1.2 : 2; this.sad = 1; this.cheer = 0; this.spark = 0;
    this.shake(timeout ? .12 : .22, .5);
  }
  shake(amp, seconds) { if (this.reduced) return; this.shakeAmp = Math.max(this.shakeAmp, amp); this.shakeT = Math.max(this.shakeT, seconds); }

  /* 車輪、車尾在礦車座標裡的位置（第一次用到時量） */
  anchors() {
    if (this.wheels) return this.wheels;
    const root = this.rig.root, list = [];
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    for (const w of this.rig.wheels || []) list.push(w.node.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv));
    if (list.length < 2) list.push(new THREE.Vector3(-.7, .3, .8), new THREE.Vector3(.7, .3, .8), new THREE.Vector3(-.7, .3, -.8), new THREE.Vector3(.7, .3, -.8));
    const rear = Math.min(...list.map(v => v.z)) - .5;
    this.wheels = { list, rear };
    return this.wheels;
  }

  /* s：{ speed(km/h), tier, streak, finished, scale(粒子像素比例), dt } */
  update(dt, s) {
    const L = this.level, a = this.anchors(), sp = Math.max(0, s.speed) / 3.6;
    const acc = this.acc;
    const rate = (key, perSecond, fn) => { acc[key] += perSecond * L * dt; while (acc[key] >= 1) { acc[key]--; fn(); } };
    const live = !s.finished;
    // 火花：答對後一陣，噴射中也零星有
    // JET 4、5：車尾多一道紫紅／五彩的光尾
    if (live && s.tier >= 4) rate('trail', s.tier === 5 ? 95 : 60, () => {
      let c = [.85, .1, 1];
      if (s.tier === 5) { const h = ((this.hue = (this.hue || 0) + .013) % 1) * 6, f = n => Math.max(0, Math.min(1, Math.abs((h + n) % 6 - 3) - 1)); c = [f(0), f(4), f(2)]; }
      this.glow.emit(rnd(-1.5, 1.5), rnd(.4, 1.5), a.rear + .4, rnd(-.5, .5), rnd(-.2, .8), -sp * .3 - rnd(3, 7), rnd(.5, .95), rnd(.7, 1.2), .1, c[0], c[1], c[2], .85, 0, .8);
    });
    const sparkRate = live ? (this.spark > 0 ? 140 * Math.min(1, this.spark) : 0) + (s.tier ? 10 * s.tier : 0) : 0;
    if (sparkRate) rate('spark', sparkRate, () => {
      const w = a.list[Math.floor(Math.random() * a.list.length)];
      const hot = Math.random();
      this.glow.emit(w.x + rnd(-.1, .1), .12, w.z, rnd(-2.5, 2.5) + Math.sign(w.x) * 1.5, rnd(1.5, 4.5), -sp * .45 - rnd(1, 5),
        rnd(.3, .65), rnd(.18, .3), .05, 1, .75 + hot * .25, .3 + hot * .5, 1, 9, .6);
    });
    // 急彎：外側車輪和鐵軌磨出火花；騰空落地：四輪噴火花、揚起灰塵
    const grind = live ? Math.min(1, Math.max(0, (Math.abs(s.curve || 0) - 5.5) / 5)) : 0;
    if (grind > 0) rate('grind', 70 * grind, () => {
      const out = a.list.filter(w => Math.sign(w.x) === -Math.sign(s.curve)), w = out[Math.floor(Math.random() * out.length)] || a.list[0];
      this.glow.emit(w.x, .1, w.z, Math.sign(w.x) * rnd(.4, 2), rnd(.4, 2.2), -sp * .5 - rnd(1, 4), rnd(.18, .4), rnd(.12, .22), .04, 1, rnd(.6, .9), .25, 1, 9, .5);
    });
    if (live && s.landed) for (let i = 0; i < 26 * L * s.landed; i++) {
      const w = a.list[i % a.list.length], g = rnd(.55, .72);
      this.glow.emit(w.x, .12, w.z, rnd(-2, 2) + Math.sign(w.x) * 2, rnd(.8, 3), -sp * .4 - rnd(0, 3), rnd(.25, .5), rnd(.16, .28), .05, 1, .8, .4, 1, 9, .6);
      if (i % 3 === 0) this.smoke.emit(w.x, .25, w.z, Math.sign(w.x) * rnd(.6, 2.2), rnd(.3, 1), -sp * .4, rnd(.5, .9), rnd(.4, .6), rnd(1.2, 1.9), g, g * .94, g * .82, .4, -.2, 1.4, .08);
    }
    // 連對 3 題以上而且正在噴射：車尾拖著一道火焰
    if (live && s.streak >= 3 && s.tier) {
      const big = Math.min(1, (s.streak - 2) / 4);
      rate('flame', 60 + 40 * big, () => {
        const yellow = Math.random();
        this.glow.emit(rnd(-.35, .35), rnd(.5, .9), a.rear, rnd(-.6, .6), rnd(.2, 1.2), -sp * .35 - rnd(4, 8),
          rnd(.3, .55), rnd(1.3, 1.9) * (1 + big * .5), .2, 1, .22 + yellow * .45, .02 + yellow * .06, 1, -1.5, 1.2);
      });
    }
    // 答錯：一陣黑煙
    if (this.smokeT > 0) rate('smoke', 26, () => {
      const g = rnd(.07, .16);
      this.smoke.emit(rnd(-.4, .4), rnd(.9, 1.3), a.rear + .6, rnd(-.8, .8), rnd(1.3, 2.4), -sp * .45 - rnd(.5, 1.5),
        rnd(1.3, 2.1), rnd(.7, 1), rnd(2.4, 3.4), g, g, g * 1.08, .65, -.6, .5, .15);
    });
    this.glow.update(dt, s.scale); this.smoke.update(dt, s.scale);
    this.spark = Math.max(0, this.spark - dt); this.smokeT = Math.max(0, this.smokeT - dt);

    // 鏡頭：噴射時視角稍微拉寬，答對時先「衝」一下
    const want = live && s.tier ? 2 + 1.6 * s.tier : 0;
    this.fov += (want - this.fov) * Math.min(1, dt * 2.5);
    this.kick = Math.max(0, this.kick - dt * 1.6);
    this.shakeT = Math.max(0, this.shakeT - dt);
    if (!this.shakeT) this.shakeAmp = 0;

    this.pose(dt, s);
  }
  get fovBoost() { return this.fov + (this.reduced ? 0 : 7 * this.kick * this.kick); }
  get shakeAmount() { return this.shakeT ? this.shakeAmp * Math.min(1, this.shakeT / .25) : 0; }

  /* 動物駕駛歡呼／搖頭，礦車搖晃（每幀在 updateCart 之後套上去） */
  pose(dt, s) {
    const rig = this.rig, d = rig.driver;
    if (d && this.driverBase?.node !== d) this.driverBase = { node: d, ry: d.rotation.y, rz: d.rotation.z };
    const base = this.driverBase;
    if (s.finished || !d) { if (d && base) { d.rotation.y = base.ry; d.rotation.z = base.rz; } this.cheer = this.sad = 0; return; }
    let y = 0, ry = base.ry, rz = base.rz;
    if (this.cheer > 0) {
      const t = 1 - this.cheer;          // 0 → 1
      const hops = this.cheerBig ? 3 : 2;
      y = Math.abs(Math.sin(t * Math.PI * hops)) * (this.cheerBig ? .55 : .35);
      if (this.cheerBig) ry += t * Math.PI * 2;
      this.cheer = Math.max(0, this.cheer - dt / (this.cheerBig ? 1.3 : .9));
      if (rig.smile) rig.smile.visible = true;
    } else if (this.sad > 0) {
      const t = 1 - this.sad;
      ry += Math.sin(t * 34) * .45 * this.sad;     // 搖頭
      rz += Math.sin(t * 9) * .08 * this.sad;
      y = -.06 * this.sad;
      if (!this.reduced) {                           // 礦車左右晃
        rig.root.rotateZ(Math.sin(t * 26) * .07 * this.sad);
        rig.root.updateMatrix();
      }
      this.sad = Math.max(0, this.sad - dt / 1.4);
    }
    d.position.y = y; d.rotation.y = ry; d.rotation.z = rz;
  }

  dispose() { this.glow.dispose(); this.smoke.dispose(); }
}

/* ---------- 平面特效 ---------- */
export const RIFT_CARDS = { space: ['🪐', '宇宙'], deepsea: ['🐋', '深海'], candy: ['🍭', '糖果王國'], dino: ['🦖', '恐龍時代'], sky: ['🏰', '天空之城'] };

/* 墨魚汁：噴在題目區上的三團墨漬。host：題目區；sync([{ key, left }])：目前中了哪幾次、各剩幾秒（重新整理後也接得上） */
export class QuizInk {
  constructor(host) {
    this.box = document.createElement('div'); this.box.className = 'rj-inkbox'; this.box.setAttribute('aria-hidden', 'true');
    host.append(this.box); this.live = new Map();
  }
  sync(list) {
    for (const { key, left } of list) {
      let e = this.live.get(key);
      if (!e) { e = this.splash(); this.live.set(key, e); }
      e.style.opacity = Math.min(1, left / .5);
    }
    for (const [key, e] of this.live) if (!list.some(x => x.key === key)) { e.remove(); this.live.delete(key); }
  }
  splash() {
    const g = document.createElement('div'), w = this.box.clientWidth || 600, h = this.box.clientHeight || 240, size = Math.max(130, Math.min(Math.sqrt(w * h) * .62, w * .7)), spots = [];
    for (let i = 0; i < 3; i++) {   // 位置隨機，但三團不要疊在一起
      let best = null;
      for (let k = 0; k < 8; k++) {
        const p = [w * (.12 + Math.random() * .76), h * (.16 + Math.random() * .68)], far = Math.min(1e9, ...spots.map(s => Math.hypot(s[0] - p[0], s[1] - p[1])));
        if (!best || far > best[2]) best = [...p, far];
      }
      spots.push(best);
    }
    g.className = 'rj-splash';
    g.innerHTML = spots.map(([x, y], i) => `<svg viewBox="-130 -130 260 260" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px;--r:${Math.floor(Math.random() * 360)}deg;--d:${i * 130}ms">${inkBlot()}</svg>`).join('');
    this.box.append(g);
    return g;
  }
}
/* 一團墨漬：邊緣一凸一凹的大塊，外圍甩出幾滴 */
function inkBlot() {
  const n = 22, pts = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, r = i % 2 ? 56 + Math.random() * 10 : 74 + Math.random() * 30; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2].map(v => v.toFixed(1)).join(' ');
  const d = 'M' + mid(pts[n - 1], pts[0]) + pts.map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, pts[(i + 1) % n])}`).join('') + 'Z';
  const drops = Array.from({ length: 9 }, () => { const a = Math.random() * Math.PI * 2, r = 96 + Math.random() * 26; return `<circle cx="${(Math.cos(a) * r).toFixed(1)}" cy="${(Math.sin(a) * r).toFixed(1)}" r="${(2.5 + Math.random() * 6).toFixed(1)}"/>`; }).join('');
  return `<g fill="#120a1c"><path d="${d}"/>${drops}</g><path d="M-34 -30q16 -20 40 -18" fill="none" stroke="#6b4a92" stroke-width="7" stroke-linecap="round" opacity=".7"/>`;
}

export class ScreenFx {
  constructor(stage) {
    let after = stage.querySelector('canvas');   // 疊在 3D 畫面上、名次等文字底下
    const el = (cls, tag = 'div') => { const e = document.createElement(tag); e.className = cls; after.after(e); after = e; return e; };
    this.canvas = el('rj-fxlines', 'canvas');
    this.show = new ItemShow(stage, after); after = this.show.canvas;   // 道具大特效
    this.flashEl = el('rj-fxflash');
    this.combo = el('rj-fxcombo');
    this.card = el('rj-fxcard');
    this.feedEl = el('rj-fxfeed');

    this.castEl = el('rj-itemcast');
    this.alertEl = el('rj-itemalert');
    this.gemEl = el('rj-gems');
    this.bigEl = el('rj-bigword');
    this.stage = stage;
    this.ctx = this.canvas.getContext('2d');
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._level = 1; this.power = 0; this.kick = 0; this.drawn = false;
    this.lines = Array.from({ length: 70 }, () => this.newLine(Math.random()));
  }
  get level() { return this._level; }
  set level(v) { if (typeof v === 'number') { this._level = v; this.show.level = v; } }
  /* 題目難度升降、JET 4／5：中間偏下的大字 */
  bigWord(html, cls) {
    const e = this.bigEl;
    e.innerHTML = html;
    e.className = 'rj-bigword'; void e.offsetWidth;
    e.className = 'rj-bigword show ' + cls;
  }
  grade(dir, name) { this.bigWord(`<small>${dir > 0 ? '連對 3 題！題目難度升級' : '題目難度降一級，穩住！'}</small><b>${dir > 0 ? '⬆' : '⬇'} ${name}</b>`, dir > 0 ? 'up' : 'down'); }
  jetUp(tier) {
    this.show.play('jet' + tier);
    this.bigWord(`<small>${tier === 5 ? '五彩噴射・最高速！' : '紫焰噴射！'}</small><b>JET ${tier}</b>`, 'jet' + tier);
  }
  newLine(r = 0) { return { a: Math.random() * Math.PI * 2, r: .25 + r * .9, len: rnd(.08, .22), w: rnd(1, 3), v: rnd(.9, 1.6) }; }

  flash(kind) {
    const e = this.flashEl;
    e.className = 'rj-fxflash'; void e.offsetWidth;
    e.className = 'rj-fxflash ' + kind;
  }
  correct(streak) {
    this.kick = 1;
    this.flash('ok');
    if (streak >= 2) {
      const big = streak === 3 || streak === 5 || streak >= 10 && streak % 5 === 0;
      const words = streak >= 10 ? '無人能擋！' : streak >= 5 ? '火力全開！' : streak >= 3 ? '著火了！' : '';
      this.combo.innerHTML = `<b>連對 ${streak}</b>${big && words ? `<small>${words}</small>` : ''}`;
      this.combo.className = 'rj-fxcombo'; void this.combo.offsetWidth;
      this.combo.className = 'rj-fxcombo show' + (big ? ' big' : '') + (streak >= 3 ? ' fire' : '');
    }
  }
  wrong() { this.flash('bad'); }
  /* 分組競賽：組員答題的即時訊息（右上角，幾秒後消失） */
  feed(html, ok) {
    const d = document.createElement('div');
    d.className = 'item ' + (ok ? 'ok' : 'bad'); d.innerHTML = html;
    this.feedEl.prepend(d);
    while (this.feedEl.children.length > 4) this.feedEl.lastChild.remove();
    setTimeout(() => d.remove(), 3200);
  }
  enterRift(theme, gem = null) {
    const [icon, name] = RIFT_CARDS[theme] || ['✨', '異次元'];
    this.flash('white');
    this.card.innerHTML = `<i>${icon}</i><small>進入異次元</small><b>${name}</b>` + (gem ? `<em>經過就能吃到 ${gem.icon} ${gem.name}，噴射中吃到還會加速！</em>` : '');
    this.gems(gem, 0);
    this.card.className = 'rj-fxcard'; void this.card.offsetWidth;
    this.card.className = 'rj-fxcard show';
  }
  leaveRift() {
    this.flash('white');
    this.gemEl.classList.remove('show');
    this.card.innerHTML = '<i>🌏</i><small>穿過傳送門</small><b>回到地球</b>';
    this.card.className = 'rj-fxcard'; void this.card.offsetWidth;
    this.card.className = 'rj-fxcard show small';
  }
  /* 異次元收集品計數（右上角）：吸到時跳一下 */
  gems(gem, n) {
    const e = this.gemEl;
    if (!gem) { e.classList.remove('show'); return; }
    const bump = n > (this.gemN || 0);
    this.gemN = n;
    e.innerHTML = `<i>${gem.icon}</i><b>× ${n}</b>`;
    e.className = 'rj-gems show';
    if (bump) { void e.offsetWidth; e.className = 'rj-gems show bump'; }
  }
  /* 主題大事件的字卡（鯨魚來了…） */
  wow(icon, text) {
    this.card.innerHTML = `<i>${icon}</i><b>${text}</b>`;
    this.card.className = 'rj-fxcard'; void this.card.offsetWidth;
    this.card.className = 'rj-fxcard show small wow';
  }
  /* 最後衝刺（自己跑到 85%） */
  sprint(left) {
    this.flash('white');
    this.card.innerHTML = `<i>🏁</i><small>最後衝刺</small><b>剩 ${left} 公尺</b>`;
    this.card.className = 'rj-fxcard'; void this.card.offsetWidth;
    this.card.className = 'rj-fxcard show small';
  }
  /* 道具卡：放出去時卡片翻到畫面中間，再飛走 */
  itemCast(item, target) {
    const e = this.castEl, style = ITEM_STYLE[item.id] || ['#ffd34d', '#fff7d6'];
    e.style.setProperty('--c1', style[0]); e.style.setProperty('--c2', style[1]);
    this.show.play('cast', { style, shift: -.06 });
    e.innerHTML = `<div class="c"><i>${item.icon}</i><b>${item.name}</b>${target ? `<small>→ <em style="color:${target.colour}">${target.name}</em></small>` : '<small>發動！</small>'}</div>`;
    e.className = 'rj-itemcast'; void e.offsetWidth;
    e.className = 'rj-itemcast show' + (target ? ' throw' : '');
  }
  /* 被道具打到／擋下來：上方跳出橫幅 */
  alert(text, kind, parts = null) {
    const e = this.alertEl;
    if (parts) { e.innerHTML = '<i></i><span></span>'; e.firstChild.textContent = parts[0]; e.lastChild.textContent = parts[1]; }
    else e.textContent = text;
    e.className = 'rj-itemalert'; void e.offsetWidth;
    e.className = 'rj-itemalert show ' + kind;
  }
  /* 道具打到（或自己用）：字幕＋全畫面特效。音效與鏡頭震動由頁面放 */
  impact(kind, v) {
    const I = IMPACT[kind];
    if (!I) return;
    const text = impactText(kind, v), cut = text.indexOf(' ');
    this.alertEl.innerHTML = '';
    this.alert(text, I.bad ? 'bad' : 'ok', cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : null);
    this.show.play(kind, { v });
  }
  doubled(on) { if (this.dblOn !== on) { this.dblOn = on; this.stage.classList.toggle('rj-doubled', on); this.show.hold('double', on); } }   // 雙倍時間：金色邊框
  mirrored(on) { if (this.mirOn !== on) { this.mirOn = on; this.show.hold('mirror', on); } }                                              // 反射鏡待命：淡淡的銀光

  starred(on) { if (this.starOn !== on) { this.starOn = on; this.stage.classList.toggle('rj-starred', on); this.show.hold('star', on); } }
  cursed(on) { if (this.curseOn !== on) { this.curseOn = on; this.stage.classList.toggle('rj-cursed', on); this.show.hold('curse', on); } }
  frozen(on) { if (this.iceOn !== on) { if (this.iceOn) this.show.play('shatter'); this.iceOn = on; this.show.hold('freeze', on); } }
  shocked(on) { if (this.zapOn !== on) { this.zapOn = on; this.show.hold('lightning', on); } }
  rocket(on) { if (this.rocketOn !== on) { this.rocketOn = on; this.show.hold('boost', on); } }
  /* 老鷹俯衝下來，抓住 slot（畫面座標）的卡片，再往上飛走 */
  eagle(icon, slot) {
    const box = this.stage.getBoundingClientRect(), x = slot.left + slot.width / 2 - box.left, y = slot.top + slot.height / 2 - box.top;
    const d = document.createElement('div');
    d.className = 'rj-eagle';
    d.innerHTML = `<b class="card">${icon}</b><i>🦅</i>`;
    this.stage.append(d);
    const bird = d.querySelector('i'), card = d.querySelector('b'), fly = { duration: 2200, fill: 'both' };
    // 🦅 的圖案臉朝左：從右上俯衝到卡片、往左上飛走
    const from = [x + 160 + Math.random() * 120, -180], to = [-200, -120 - Math.random() * 120], grab = .4;
    const pos = (px, py, s = 1) => `translate(${px}px, ${py}px) translate(-50%, -50%) scale(${s})`;
    bird.animate([
      { transform: pos(from[0], from[1], 1.5), easing: 'cubic-bezier(.4,0,.7,1)' },
      { transform: pos(x, y - 62, 1), offset: grab, easing: 'linear' },
      { transform: pos(x, y - 58, 1.08), offset: grab + .06, easing: 'cubic-bezier(.4,0,.8,.8)' },
      { transform: pos(to[0], to[1], 1.6) }], fly);
    card.animate([
      { transform: pos(x, y) }, { transform: pos(x, y), offset: grab }, { transform: pos(x, y + 6), offset: grab + .06, easing: 'cubic-bezier(.4,0,.8,.8)' },
      { transform: pos(to[0], to[1] + 100, 1.3) + ' rotate(-25deg)' }], fly).onfinish = () => d.remove();
    setTimeout(() => d.remove(), 3000);
  }
  reset() { this.castEl.className = 'rj-itemcast'; this.alertEl.className = 'rj-itemalert'; this.iceOn = false; this.doubled(false); this.mirrored(false); this.shocked(false); this.rocket(false); this.show.clear(); this.bigEl.className = 'rj-bigword'; this.cursed(false); this.gemEl.classList.remove('show'); this.gemN = 0; this.starred(false); this.combo.className = 'rj-fxcombo'; this.card.className = 'rj-fxcard'; this.power = this.kick = 0; }

  /* 速度線：噴射等級越高越密，答對時一陣 */
  update(dt, tier) {
    this.show.update(dt);
    if (tier > (this.tier || 0) && tier >= 4) { this.jetUp(tier); this.onJet?.(tier); }
    this.tier = tier; this.hue = ((this.hue || 0) + dt * 260) % 360;
    const want = this.reduced ? 0 : (tier ? .3 + .22 * tier : 0) + this.kick * .6;
    this.power += (want - this.power) * Math.min(1, dt * 4);
    this.kick = Math.max(0, this.kick - dt * 1.4);
    const c = this.canvas, g = this.ctx;
    if (this.power < .02) { if (this.drawn) { g.clearRect(0, 0, c.width, c.height); this.drawn = false; } return; }
    const q = this.level < 1 ? .35 : .5;
    const w = Math.max(2, Math.round(c.clientWidth * q)), h = Math.max(2, Math.round(c.clientHeight * q));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h * .42, R = Math.hypot(w, h) * .55;
    g.lineCap = 'round';
    const n = Math.round(this.lines.length * Math.min(1, .35 + this.power * .8));
    for (let i = 0; i < this.lines.length; i++) {
      const l = this.lines[i];
      l.r += l.v * dt * (1.2 + this.power * 1.6);
      if (l.r > 1.2) this.lines[i] = this.newLine();
      if (i >= n || l.r < .35) continue;
      const x = Math.cos(l.a), y = Math.sin(l.a), r0 = l.r * R, r1 = (l.r + l.len * (1 + this.power)) * R;
      const al = Math.min(1, (l.r - .35) * 3) * this.power * .55;
      g.strokeStyle = tier === 5 ? `hsla(${(this.hue + i * 31) % 360},100%,72%,${Math.min(1, al * 1.2).toFixed(3)})` : tier === 4 && i % 2 ? `rgba(236,130,255,${al.toFixed(3)})` : `rgba(255,255,255,${al.toFixed(3)})`;
      g.lineWidth = l.w * q * 2;
      g.beginPath(); g.moveTo(cx + x * r0, cy + y * r0); g.lineTo(cx + x * r1, cy + y * r1); g.stroke();
    }
    this.drawn = true;
  }
}

/* 彩帶：衝線、奪冠時從上方噴出來（平板與大螢幕共用；畫在自己的 canvas 上，放完就停） */
const CONFETTI_COLOURS = ['#ffd34d', '#ff5d6c', '#3fa9ff', '#5be37d', '#c86bff', '#ffffff', '#ff9f1a'];
export class Confetti {
  constructor(container) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'fx-confetti';
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.bits = []; this.raf = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  /* power：1 = 一般衝線、2 = 冠軍（更多、更久） */
  burst(power = 1) {
    const c = this.canvas, w = c.clientWidth || 800, h = c.clientHeight || 600;
    const n = Math.round((this.reduced ? 40 : 140) * power);
    for (let i = 0; i < n; i++) {
      const fromLeft = i % 2 === 0;
      this.bits.push({
        x: fromLeft ? -10 : w + 10, y: h * (.55 + Math.random() * .3),
        vx: (fromLeft ? 1 : -1) * (w * (.35 + Math.random() * .55)), vy: -h * (.9 + Math.random() * .7),
        r: Math.random() * Math.PI, vr: (Math.random() - .5) * 14, s: 6 + Math.random() * 8,
        c: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length], life: 3 + Math.random() * 1.5 * power, shape: i % 3
      });
    }
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); }
  }
  tick(t) {
    const dt = Math.min(.05, (t - this.last) / 1000); this.last = t;
    const c = this.canvas, g = this.ctx, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    g.clearRect(0, 0, w, h);
    const grav = h * 1.1;
    this.bits = this.bits.filter(b => (b.life -= dt) > 0 && b.y < h + 40);
    for (const b of this.bits) {
      b.vx *= Math.pow(.25, dt); b.vy = Math.min(b.vy + grav * dt, h * .25); b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.globalAlpha = Math.min(1, b.life); g.fillStyle = b.c;
      if (b.shape === 0) g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
      else if (b.shape === 1) { g.beginPath(); g.arc(0, 0, b.s / 3, 0, Math.PI * 2); g.fill(); }
      else g.fillRect(-b.s / 6, -b.s / 2, b.s / 3, b.s);
      g.restore();
    }
    if (this.bits.length) this.raf = requestAnimationFrame(tt => this.tick(tt));
    else { this.raf = 0; g.clearRect(0, 0, w, h); }
  }
}
