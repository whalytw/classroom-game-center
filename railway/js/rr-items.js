/* 礦車競速 — 分組競賽的道具卡
   ITEMS：十種道具的名稱、圖示、說明、目標；drawItem：依名次抽卡（落後的組比較容易抽到強的）；pickTarget：出手時決定打誰
   ItemFx：道具在 3D 場景裡的樣子（平板、大螢幕共用）。要畫什麼全部由 TeamRace 的 visual／flights 時間線決定，
           所以每台機器看到的一樣，重新整理也接得上。 */
import * as THREE from 'three';

export const ITEMS = {
  mushroom: { icon: '🍄', name: '火箭蘑菇', desc: '全隊立刻 JET 3 衝刺 5 秒', aim: 'self' },
  star: { icon: '⭐', name: '無敵星星', desc: '8 秒內不怕答錯、不怕攻擊', aim: 'self' },
  magnet: { icon: '🧲', name: '磁力拖拉', desc: '拉住前一隊：自己加速、對方減速', aim: 'ahead' },
  shield: { icon: '🛡️', name: '能量護盾', desc: '擋下下一次攻擊', aim: 'self' },
  rewind: { icon: '⏪', name: '時光倒轉', desc: '答錯的減速一筆勾銷', aim: 'self' },
  banana: { icon: '🍌', name: '香蕉皮', desc: '後面那隊打滑，掉 15 km/h', aim: 'behind' },
  shell: { icon: '🐢', name: '追蹤龜殼', desc: '打中前一隊，翻車停 2 秒', aim: 'ahead' },
  lightning: { icon: '⚡', name: '閃電', desc: '其他兩隊 6 秒最高 60 km/h', aim: 'others' },
  ink: { icon: '🦑', name: '墨魚汁', desc: '前一隊的畫面被墨汁遮住 5 秒', aim: 'ahead' },
  freeze: { icon: '🧊', name: '冰凍光線', desc: '前一隊結冰停 2 秒', aim: 'ahead' }
};
/* 抽卡機率（權重）：第一名多拿防守、陷害後面的卡；最後一名多拿衝刺、追趕的卡 */
const WEIGHTS = {
  first: { banana: 24, shield: 20, rewind: 14, ink: 10, mushroom: 10, star: 8, freeze: 7, shell: 7 },
  middle: { mushroom: 15, shell: 15, magnet: 12, freeze: 12, ink: 12, banana: 10, shield: 8, rewind: 8, star: 6, lightning: 2 },
  last: { mushroom: 20, magnet: 18, shell: 15, star: 12, freeze: 10, lightning: 8, ink: 7, rewind: 6, shield: 4 }
};
export function drawItem(rank, teams, random = Math.random) {
  const w = rank <= 1 ? WEIGHTS.first : rank >= teams ? WEIGHTS.last : WEIGHTS.middle;
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  let r = random() * total;
  for (const [k, v] of Object.entries(w)) { r -= v; if (r < 0) return k; }
  return 'mushroom';
}
/* ranked：三組依名次排好 [{ g }]；回傳目標組別（自己用的道具回傳 null） */
export function pickTarget(it, g, ranked) {
  const aim = ITEMS[it]?.aim, i = ranked.findIndex(e => e.g === g);
  if (aim === 'self' || aim === 'others' || i < 0) return null;
  const ahead = ranked[i - 1], behind = ranked[i + 1];
  if (aim === 'behind') return (behind || ahead)?.g ?? null;
  return (ahead || behind)?.g ?? null;   // 第一名丟「前一隊」的道具就打第二名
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

export class ItemFx {
  constructor(scene) {
    this.scene = scene;              // RaceScene
    this.rigs = new Map();           // rig → 這台車身上的道具物件
    this.flying = new Map();         // 飛行中道具的物件
    this.geo = {
      bubble: new THREE.SphereGeometry(2.6, 24, 16), ice: new THREE.BoxGeometry(3.2, 2.8, 4.2), cone: new THREE.ConeGeometry(.9, 4, 14, 1, true),
      shell: new THREE.SphereGeometry(.7, 16, 12), band: new THREE.TorusGeometry(.72, .12, 6, 20), banana: new THREE.TorusGeometry(.6, .18, 8, 16, Math.PI * .9),
      shard: new THREE.OctahedronGeometry(.8), beam: new THREE.CylinderGeometry(.12, .12, 1, 8, 1, true)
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
      bolt: new THREE.SpriteMaterial({ map: boltTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    };
  }
  kit(rig) {
    let k = this.rigs.get(rig);
    if (k) return k;
    const m = (g, mat, name) => { const o = new THREE.Mesh(g, mat); o.name = name; o.visible = false; o.renderOrder = 7; rig.root.add(o); return o; };
    const star = new THREE.MeshBasicMaterial().copy(this.mat.star);
    k = {
      shield: m(this.geo.bubble, this.mat.shield, 'ItemShield'), star: m(this.geo.bubble, star, 'ItemStar'),
      ice: m(this.geo.ice, this.mat.ice, 'ItemIce'), flame: m(this.geo.cone, this.mat.flame, 'ItemFlame'),
      bolt: new THREE.Sprite(this.mat.bolt), starMat: star, base: rig.root.scale.x
    };
    k.shield.position.y = k.star.position.y = 1.2; k.ice.position.y = 1.2;
    k.flame.rotation.x = -Math.PI / 2; k.flame.position.set(0, .8, -3.4);
    k.bolt.scale.set(3, 24, 1); k.bolt.position.y = 13; k.bolt.visible = false; rig.root.add(k.bolt);
    this.rigs.set(rig, k);
    return k;
  }
  /* 換地圖時舊的車沒了：清掉 */
  prune() {
    const live = new Set(this.scene.lanes.map(l => l.rig));
    for (const [rig, k] of this.rigs) if (!live.has(rig)) { k.starMat.dispose(); this.rigs.delete(rig); }
    for (const [key, o] of this.flying) { o.removeFromParent(); this.flying.delete(key); }
  }

  /* 比賽結束或不是分組：全部收起來 */
  clear() {
    if (!this.live) return;
    this.live = false;
    for (const [rig, k] of this.rigs) { for (const o of [k.shield, k.star, k.ice, k.flame, k.bolt]) o.visible = false; rig.root.scale.setScalar(k.base); }
    for (const [key, o] of this.flying) { o.removeFromParent(); this.flying.delete(key); }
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
      const shield = on('shield'), pop = on('pop'), star = on('star'), boost = on('boost'), freeze = on('freeze');
      const bolt = on('lightning'), shell = on('shell'), banana = on('banana'), pull = on('pull');
      k.shield.visible = !!(shield || pop) && lane.present;
      if (k.shield.visible) {
        const s = pop ? 1 + (t - pop.at) * 1.6 : 1 + Math.sin(t * 4) * .04;
        k.shield.scale.setScalar(s);
        this.mat.shield.opacity = pop ? .5 * (1 - (t - pop.at) / .8) : .32;
      }
      k.star.visible = !!star && lane.present;
      if (star) { k.starMat.color.setHSL((t * 1.3) % 1, 1, .6); k.star.scale.setScalar(1.05 + Math.sin(t * 9) * .06); }
      k.flame.visible = !!boost && lane.present;
      if (boost) k.flame.scale.set(1 + Math.sin(t * 40) * .15, 1 + Math.sin(t * 31) * .25, 1);
      k.ice.visible = !!freeze && lane.present && t < freeze.at + 2.6;
      if (k.ice.visible) this.mat.ice.opacity = .55 * (1 - smooth(freeze.at + 2, freeze.at + 2.6, t));
      k.bolt.visible = !!bolt && t < bolt.at + .45 && lane.present;
      // 車身動作：閃電縮小、龜殼翻車、香蕉打滑轉圈、磁力搖晃
      const shrink = bolt ? 1 - .4 * smooth(bolt.at, bolt.at + .4, t) * (1 - smooth(bolt.until - .5, bolt.until, t)) : 1;
      root.scale.setScalar(k.base * shrink);
      if (shell) root.rotateX(-Math.PI * 2 * smooth(shell.at, shell.at + .9, t));
      if (banana) root.rotateY(Math.PI * 2 * smooth(banana.at, banana.at + 1.2, t));
      if (pull) root.rotateZ(Math.sin((t - pull.at) * 30) * .08 * (1 - (t - pull.at) / 1.2));
      if (freeze && t < freeze.at + 2) root.position.y += Math.sin(t * 60) * .03;   // 冷到發抖
    }
    this.updateFlights(sim, t, lanes);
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
    else g.add(new THREE.Mesh(this.geo.shard, this.mat.shard));
    g.traverse(o => { o.frustumCulled = false; });
    g.name = 'ItemFlight';
    return g;
  }
}
