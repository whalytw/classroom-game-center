/* 礦車競速 — 分組競賽的道具卡
   ITEMS：十四種道具的名稱、圖示、說明、目標；drawItem：依名次抽卡（落後的組比較容易抽到強的）；pickTarget：出手時決定打誰
   ItemFx：道具在 3D 場景裡的樣子（平板、大螢幕共用）。要畫什麼全部由 TeamRace 的 visual／flights 時間線決定，
           所以每台機器看到的一樣，重新整理也接得上。 */
import * as THREE from 'three';

export const ITEMS = {
  mushroom: { icon: '🍄', name: '火箭蘑菇', desc: '從目前速度再快 15 km/h，持續 3 秒', aim: 'self' },
  star: { icon: '⭐', name: '無敵星星', desc: '8 秒內不怕答錯、不怕任何攻擊；還能解凍、解除降級、壓過黏液', aim: 'self' },
  magnet: { icon: '🧲', name: '磁力拖拉', desc: '拉住前一隊：自己加速、對方減速', aim: 'ahead' },
  shield: { icon: '🛡️', name: '能量護盾', desc: '第一次被攻擊時自動啟動，3 秒內什麼攻擊都擋下；擋不住閃電', aim: 'self' },
  rewind: { icon: '⏪', name: '時光倒轉', desc: '答錯的減速一筆勾銷', aim: 'self' },
  banana: { icon: '🍌', name: '香蕉皮', desc: '後面那隊打滑，掉 15 km/h', aim: 'behind' },
  shell: { icon: '🐢', name: '追蹤龜殼', desc: '打中前一隊，翻車停 2 秒', aim: 'ahead' },
  lightning: { icon: '⚡', name: '閃電', desc: '其他兩隊 6 秒最高 60 km/h', aim: 'others' },
  ink: { icon: '🦑', name: '墨魚汁', desc: '前一隊的畫面被墨汁遮住 5 秒', aim: 'ahead' },
  freeze: { icon: '🧊', name: '冰凍光線', desc: '隨機一隊變冰塊：5 秒內每秒掉 15 km/h', aim: 'random' },
  ghost: { icon: '👻', name: '幽靈卡', desc: '隨機偷走一隊 10% 的加速秒數（先偷最高 JET 等級的）', aim: 'random' },
  slime: { icon: '🟢', name: '黏黏卡', desc: '隨機一隊前方 150 公尺掉下 5～8 灘黏液，壓到掉 5 km/h、纏住 1.5 秒', aim: 'random' },
  eagle: { icon: '🦅', name: '老鷹卡', desc: '老鷹飛到別隊某個人的畫面上，隨機叼走他的一張道具卡', aim: 'holder' },
  curse: { icon: '😈', name: '降級卡', desc: '隨機詛咒一隊 10 秒：JET 等級降一級，加速秒數照樣消耗', aim: 'random' }
};
/* 道具說明頁 */
const AIM_TEXT = { self: '自己用', ahead: '打前一隊', behind: '打後一隊', others: '打其他兩隊', random: '隨機打一隊', holder: '隨機找一人' };
export function itemGuide() {
  const card = ([id, I]) => `<div class="rj-gcard ${I.aim === 'self' ? 'self' : 'atk'}" data-item="${id}"><i>${I.icon}</i><div><b>${I.name}</b><em>${AIM_TEXT[I.aim]}</em><p>${I.desc}</p></div></div>`;
  const all = Object.entries(ITEMS), part = (title, list) => `<h3>${title}</h3><div class="rj-gcards">${list.map(card).join('')}</div>`;
  return part('🛡️ 幫自己隊', all.filter(([, I]) => I.aim === 'self')) + part('🎯 對付別隊', all.filter(([, I]) => I.aim !== 'self'));
}
/* 抽卡機率（權重）：第一名多拿防守、陷害後面的卡；最後一名多拿衝刺、追趕的卡 */
const WEIGHTS = {
  first: { banana: 20, shield: 18, rewind: 11, slime: 12, curse: 8, eagle: 7, ink: 9, mushroom: 9, star: 7, freeze: 6, shell: 5 },
  middle: { mushroom: 13, shell: 13, magnet: 11, freeze: 10, ink: 10, slime: 10, ghost: 9, eagle: 8, curse: 8, banana: 8, shield: 6, rewind: 6, star: 5, lightning: 2 },
  last: { mushroom: 17, magnet: 15, ghost: 15, shell: 13, star: 11, curse: 10, freeze: 9, eagle: 7, lightning: 7, ink: 5, rewind: 4, shield: 4 }
};
export function drawItem(rank, teams, random = Math.random) {
  const w = rank <= 1 ? WEIGHTS.first : rank >= teams ? WEIGHTS.last : WEIGHTS.middle;
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  let r = random() * total;
  for (const [k, v] of Object.entries(w)) { r -= v; if (r < 0) return k; }
  return 'mushroom';
}
/* ranked：三組依名次排好 [{ g }]；回傳目標組別（自己用的道具回傳 null） */
export function pickTarget(it, g, ranked, random = Math.random) {
  const aim = ITEMS[it]?.aim, i = ranked.findIndex(e => e.g === g);
  if (aim === 'self' || aim === 'others' || i < 0) return null;
  if (aim === 'random') {   // 隨機一隊（還在跑的優先）
    const others = ranked.filter(e => e.g !== g), live = others.filter(e => e.fin == null);
    const pool = live.length ? live : others;
    return pool.length ? pool[Math.floor(random() * pool.length)].g : null;
  }
  const ahead = ranked[i - 1], behind = ranked[i + 1];
  if (aim === 'behind') return (behind || ahead)?.g ?? null;
  return (ahead || behind)?.g ?? null;   // 第一名丟「前一隊」的道具就打第二名
}

/* 老鷹卡：從別隊（還在跑的優先）手上有卡的人裡面隨機挑一位；沒有人有卡就回傳 null */
export function pickHolder(g, ranked, holders, random = Math.random) {
  const others = holders.filter(h => h.g !== g), live = others.filter(h => ranked.some(e => e.g === h.g && e.fin == null));
  return live.length ? live[Math.floor(random() * live.length)] : null;
}

/* ---------- 3D 樣子 ---------- */
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function boltTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff8b0'; g.shadowColor = '#ffe14d'; g.shadowBlur = 14; g.lineWidth = 7; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(34, 0);
  for (let y = 0, x = 34; y < 256; y += 26) { x = 18 + Math.random() * 28; g.lineTo(x, y); }
  g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function emojiTexture(ch) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = '100px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(ch, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const SLIME_POOL = 24;

export class ItemFx {
  constructor(scene) {
    this.scene = scene;              // RaceScene
    this.rigs = new Map();           // rig → 這台車身上的道具物件
    this.flying = new Map();         // 飛行中道具的物件
    this.geo = {
      bubble: new THREE.SphereGeometry(2.6, 24, 16), ice: new THREE.BoxGeometry(3.2, 2.8, 4.2), cone: new THREE.ConeGeometry(.9, 4, 14, 1, true),
      shell: new THREE.SphereGeometry(.7, 16, 12), band: new THREE.TorusGeometry(.72, .12, 6, 20), banana: new THREE.TorusGeometry(.6, .18, 8, 16, Math.PI * .9),
      shard: new THREE.OctahedronGeometry(.8), beam: new THREE.CylinderGeometry(.12, .12, 1, 8, 1, true),
      slime: new THREE.SphereGeometry(1.8, 18, 12)
    };
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.mat = {
      shield: new THREE.MeshBasicMaterial({ color: '#5fd0ff', opacity: .32, side: THREE.DoubleSide, ...add }),
      star: new THREE.MeshBasicMaterial({ color: '#ffffff', opacity: .38, side: THREE.DoubleSide, ...add }),
      ice: new THREE.MeshBasicMaterial({ color: '#a8eaff', opacity: .55, transparent: true, depthWrite: false }),
      flame: new THREE.MeshBasicMaterial({ color: '#ff7a1a', opacity: .85, side: THREE.DoubleSide, ...add }),
      shell: new THREE.MeshStandardMaterial({ color: '#e82a2a', roughness: .35 }), band: new THREE.MeshStandardMaterial({ color: '#ffffff' }),
      banana: new THREE.MeshStandardMaterial({ color: '#ffd93b', roughness: .6 }), shard: new THREE.MeshBasicMaterial({ color: '#8fe6ff' }),
      beam: new THREE.MeshBasicMaterial({ color: '#c06bff', opacity: .7, side: THREE.DoubleSide, ...add }),
      bolt: new THREE.SpriteMaterial({ map: boltTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      ghost: new THREE.SpriteMaterial({ map: emojiTexture('👻'), transparent: true, depthWrite: false }),
      eagle: new THREE.SpriteMaterial({ map: emojiTexture('🦅'), transparent: true, depthWrite: false }),
      curse: new THREE.SpriteMaterial({ map: emojiTexture('😈'), transparent: true, depthWrite: false }),
      slime: new THREE.MeshStandardMaterial({ color: '#57e03c', emissive: '#2fae1c', emissiveIntensity: .6, roughness: .18, metalness: 0 })
    };
    this.slimes = [];   // 軌道上的黏液（共用一池）
    this.purple = new Map();   // 原本的車身材質 → 發紫光的複本
  }
  /* 降級卡：整台車身閃紫光（on＝false 時換回原本的材質） */
  curseBody(k, root, on, t) {
    if (!on) {
      if (k.cursed.size) { for (const [mesh, mat] of k.cursed) mesh.material = mat; k.cursed.clear(); }
      return;
    }
    const swap = m => {
      if (!m?.isMeshStandardMaterial && !m?.isMeshPhongMaterial && !m?.isMeshLambertMaterial) return m;
      if (m.userData.curseOf) return m;
      let c = this.purple.get(m);
      if (!c) { c = m.clone(); c.userData = { curseOf: true }; c.emissive.set('#a012ff'); c.emissiveMap = null; this.purple.set(m, c); }
      return c;
    };
    root.traverse(o => {
      if (!o.isMesh || k.cursed.has(o)) return;
      const next = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
      if (Array.isArray(next) ? next.every((m, i) => m === o.material[i]) : next === o.material) return;
      k.cursed.set(o, o.material); o.material = next;
    });
    const glow = .25 + .95 * Math.pow(.5 + .5 * Math.sin(t * 8), 2);   // 一明一暗
    for (const c of this.purple.values()) c.emissiveIntensity = glow;
  }
  slimeMesh(i) {
    let o = this.slimes[i];
    if (!o) {
      o = new THREE.Mesh(this.geo.slime, this.mat.slime.clone()); o.name = 'ItemSlime'; o.castShadow = false;
      o.material.transparent = true; o.renderOrder = 3;
      this.slimes[i] = o;
    }
    return o;
  }
  /* 軌道上的黏液：掉下來（0.5 秒）、被壓到後扁掉消失 */
  updateSlimes(sim, t, lanes) {
    let n = 0;
    for (let g = 0; g < 3 && n < SLIME_POOL; g++) {
      const lane = lanes[g], cart = sim.carts[g];
      if (!lane?.present || !cart?.slimes?.length) continue;
      for (const s of cart.slimes) {
        if (n >= SLIME_POOL) break;
        if (t < s.at || (s.hit !== null && t > s.hit + .6)) continue;
        const o = this.slimeMesh(n);
        if (!this.scene.trackPose(lane, s.d, o, .15)) continue;
        n++;
        const fall = 1 - smooth(s.at, s.at + .5, t);
        o.translateY(fall * 12);
        const wob = 1 + Math.sin(t * 6 + s.d) * .06;
        if (s.hit !== null && t >= s.hit) {
          const p = (t - s.hit) / .6;
          o.scale.set(1 + p * 1.4, Math.max(.05, .55 * (1 - p)), 1 + p * 1.4);
          o.material.opacity = 1 - p;
        } else { o.scale.set(wob, .55 / wob, wob); o.material.opacity = 1; }
        o.visible = true;
        o.updateMatrixWorld(true);
      }
    }
    for (let i = n; i < this.slimes.length; i++) this.slimes[i].visible = false;
  }
  kit(rig) {
    let k = this.rigs.get(rig);
    if (k) return k;
    const m = (g, mat, name) => { const o = new THREE.Mesh(g, mat); o.name = name; o.visible = false; o.renderOrder = 7; rig.root.add(o); return o; };
    const star = new THREE.MeshBasicMaterial().copy(this.mat.star), bubble = this.mat.shield.clone();
    k = {
      shield: m(this.geo.bubble, bubble, 'ItemShield'), star: m(this.geo.bubble, star, 'ItemStar'),
      ice: m(this.geo.ice, this.mat.ice, 'ItemIce'), flame: m(this.geo.cone, this.mat.flame, 'ItemFlame'),
      bolt: new THREE.Sprite(this.mat.bolt), ghost: new THREE.Sprite(this.mat.ghost), eagle: new THREE.Sprite(this.mat.eagle.clone()), curse: new THREE.Sprite(this.mat.curse.clone()),
      cursed: new Map(), starMat: star, base: rig.root.scale.x
    };
    k.ghost.scale.set(3.4, 3.4, 1); k.ghost.visible = false; k.ghost.renderOrder = 8; rig.root.add(k.ghost);
    k.eagle.scale.set(5, 5, 1); k.curse.scale.set(2.2, 2.2, 1);
    for (const o of [k.eagle, k.curse]) { o.visible = false; o.renderOrder = 8; rig.root.add(o); }
    k.shield.position.y = k.star.position.y = 1.2; k.ice.position.y = 1.2;
    k.flame.rotation.x = -Math.PI / 2; k.flame.position.set(0, .8, -3.4);
    k.bolt.scale.set(3, 24, 1); k.bolt.position.y = 13; k.bolt.visible = false; rig.root.add(k.bolt);
    this.rigs.set(rig, k);
    return k;
  }
  /* 換地圖時舊的車沒了：清掉 */
  prune() {
    const live = new Set(this.scene.lanes.map(l => l.rig));
    for (const [rig, k] of this.rigs) if (!live.has(rig)) { this.curseBody(k, rig.root, false); [k.starMat, k.shield.material, k.eagle.material, k.curse.material].forEach(m => m.dispose()); this.rigs.delete(rig); }
    for (const c of this.purple.values()) c.dispose();
    this.purple.clear();
    for (const [key, o] of this.flying) { o.removeFromParent(); this.flying.delete(key); }
    for (const o of this.slimes) o.removeFromParent();
  }

  /* 比賽結束或不是分組：全部收起來 */
  clear() {
    if (!this.live) return;
    this.live = false;
    for (const [rig, k] of this.rigs) { for (const o of [k.shield, k.star, k.ice, k.flame, k.bolt, k.ghost, k.eagle, k.curse]) o.visible = false; this.curseBody(k, rig.root, false); rig.root.scale.setScalar(k.base); }
    for (const [key, o] of this.flying) { o.removeFromParent(); this.flying.delete(key); }
    for (const o of this.slimes) o.visible = false;
  }
  /* sim：TeamRace；t：出發後幾秒；lanes 的第 g 條就是第 g 組 */
  update(sim, t) {
    const lanes = this.scene.lanes;
    if (!sim || !lanes.length) { this.clear(); return; }
    this.live = true;
    if ([...this.rigs.keys()].some(r => !lanes.some(l => l.rig === r))) this.prune();
    for (let g = 0; g < 3; g++) {
      const lane = lanes[g];
      if (!lane) continue;
      const k = this.kit(lane.rig), root = lane.rig.root;
      const on = kind => sim.visual[g].find(v => v.kind === kind && v.at <= t && t < v.until);
      const shield = on('shield'), guard = on('guard'), pop = on('pop'), star = on('star'), boost = on('boost'), freeze = on('freeze');
      const bolt = on('lightning'), shell = on('shell'), banana = on('banana'), pull = on('pull');
      const ghosted = on('ghosted'), steal = on('steal'), eagle = on('eagle') || on('eaglemiss'), curse = on('curse');
      // 護盾：待命時只有淡淡一層；第一次被攻擊時亮起來，3 秒內慢慢消失，擋到東西會震一下
      k.shield.visible = !!(shield || guard) && lane.present;
      if (k.shield.visible) {
        const hit = pop ? Math.max(0, 1 - (t - pop.at) / .5) : 0;
        k.shield.scale.setScalar(1 + (guard ? .08 : Math.sin(t * 3) * .03) + hit * .22);
        k.shield.material.opacity = guard ? .62 * (1 - (t - guard.at) / (guard.until - guard.at)) + hit * .3 : .13 + Math.sin(t * 3) * .03;
      }
      // 降級卡：車身閃紫光，車頂冒出小惡魔
      this.curseBody(k, root, !!curse && lane.present, t);
      k.curse.visible = !!curse && lane.present;
      if (curse) {
        const fade = smooth(curse.at, curse.at + .3, t) * (1 - smooth(curse.until - .4, curse.until, t));
        k.curse.position.set(Math.sin(t * 2.2) * 1.1, 3.6 + Math.sin(t * 3.1) * .3, 0); k.curse.material.opacity = fade;
      }
      // 老鷹：俯衝到車上，叼了卡片往上飛走
      k.eagle.visible = !!eagle && lane.present;
      if (eagle) {
        const p = (t - eagle.at) / (eagle.until - eagle.at), down = Math.min(1, p / .4), up = Math.max(0, (p - .4) / .6);
        k.eagle.position.set((1 - down) * 7 - up * 8, 2.6 + (1 - down) * 8 + up * 9, 0);
        k.eagle.scale.set(5, 5 * (.82 + .18 * Math.sin(t * 22)), 1);
        k.eagle.material.opacity = 1 - smooth(.8, 1, p);
      }
      k.star.visible = !!star && lane.present;
      if (star) { k.starMat.color.setHSL((t * 1.3) % 1, 1, .6); k.star.scale.setScalar(1.05 + Math.sin(t * 9) * .06); }
      k.flame.visible = !!boost && lane.present;
      if (boost) k.flame.scale.set(1 + Math.sin(t * 40) * .15, 1 + Math.sin(t * 31) * .25, 1);
      k.ice.visible = !!freeze && lane.present;   // 整台變冰塊，直到 5 秒結束或用無敵星星解凍
      if (k.ice.visible) { this.mat.ice.opacity = .62 * (1 - smooth(freeze.until - .4, freeze.until, t)); k.ice.scale.setScalar(smooth(freeze.at, freeze.at + .25, t) * .2 + .85); }
      // 幽靈：被偷的車上冒出幽靈飛走；偷到的車上幽靈飄下來
      const gh = ghosted || steal;
      k.ghost.visible = !!gh && lane.present;
      if (gh) {
        const p = (t - gh.at) / (gh.until - gh.at);
        k.ghost.position.set(Math.sin(p * 9) * .8, ghosted ? 2.4 + p * 7 : 9 - p * 6.5, 0);
        this.mat.ghost.opacity = Math.sin(Math.min(1, p) * Math.PI);
      }
      k.bolt.visible = !!bolt && t < bolt.at + .45 && lane.present;
      // 車身動作：閃電縮小、龜殼翻車、香蕉打滑轉圈、磁力搖晃
      const shrink = bolt ? 1 - .4 * smooth(bolt.at, bolt.at + .4, t) * (1 - smooth(bolt.until - .5, bolt.until, t)) : 1;
      root.scale.setScalar(k.base * shrink);
      if (shell) root.rotateX(-Math.PI * 2 * smooth(shell.at, shell.at + .9, t));
      if (banana) root.rotateY(Math.PI * 2 * smooth(banana.at, banana.at + 1.2, t));
      if (pull) root.rotateZ(Math.sin((t - pull.at) * 30) * .08 * (1 - (t - pull.at) / 1.2));
      if (freeze) root.position.y += Math.sin(t * 60) * .025;   // 冷到發抖
    }
    this.updateFlights(sim, t, lanes);
    this.updateSlimes(sim, t, lanes);
  }
  updateFlights(sim, t, lanes) {
    const keep = new Set(), V = this._v ??= { a: new THREE.Vector3(), b: new THREE.Vector3() };
    sim.flights.forEach((f, i) => {
      if (t < f.launch || t > f.at) return;
      const A = lanes[f.from], B = lanes[f.to];
      if (!A?.present || !B?.present || A.riftTrack || B.riftTrack) return;   // 有人在異次元就不畫飛行
      const key = i + ':' + f.it;
      keep.add(key);
      let o = this.flying.get(key);
      if (!o) { o = this.projectile(f.it); this.scene.scene.add(o); this.flying.set(key, o); }
      A.rig.root.getWorldPosition(V.a); B.rig.root.getWorldPosition(V.b);
      const p = (t - f.launch) / Math.max(.01, f.at - f.launch);
      if (f.it === 'magnet') {   // 磁力：兩台車之間一道光束
        const len = V.a.distanceTo(V.b);
        o.position.copy(V.a).lerp(V.b, .5); o.position.y += 1.4;
        o.scale.set(1 + Math.sin(t * 30) * .3, len, 1 + Math.sin(t * 30) * .3);
        o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.b.clone().sub(V.a).normalize());
      } else {
        o.position.copy(V.a).lerp(V.b, p);
        o.position.y += 1 + Math.sin(p * Math.PI) * (f.it === 'banana' ? 9 : 3);
        o.rotation.set(t * 9, t * 13, 0);
      }
    });
    for (const [key, o] of this.flying) if (!keep.has(key)) { o.removeFromParent(); this.flying.delete(key); }
  }
  projectile(it) {
    const g = new THREE.Group();
    if (it === 'shell') { g.add(new THREE.Mesh(this.geo.shell, this.mat.shell)); const b = new THREE.Mesh(this.geo.band, this.mat.band); b.rotation.x = Math.PI / 2; g.add(b); }
    else if (it === 'banana') g.add(new THREE.Mesh(this.geo.banana, this.mat.banana));
    else if (it === 'magnet') g.add(new THREE.Mesh(this.geo.beam, this.mat.beam));
    else if (it === 'lightning') { const s = new THREE.Sprite(this.mat.bolt); s.scale.set(1.5, 5, 1); g.add(s); }
    else if (it === 'ink') { const m = new THREE.Mesh(this.geo.shell, new THREE.MeshBasicMaterial({ color: '#1b1024' })); g.add(m); }
    else if (it === 'ghost') { const s = new THREE.Sprite(this.mat.ghost); s.scale.set(3, 3, 1); g.add(s); }
    else if (it === 'eagle' || it === 'curse') { const s = new THREE.Sprite(this.mat[it]); s.scale.setScalar(it === 'eagle' ? 4.5 : 2.6); g.add(s); }
    else if (it === 'slime') { const m = new THREE.Mesh(this.geo.slime, this.mat.slime); m.scale.setScalar(.9); g.add(m); }
    else g.add(new THREE.Mesh(this.geo.shard, this.mat.shard));
    g.traverse(o => { o.frustumCulled = false; });
    g.name = 'ItemFlight';
    return g;
  }
}
