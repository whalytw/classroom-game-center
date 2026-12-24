/* 礦車競速 — 異次元裡的小玩法（第三包）
   - 收集品：每個主題一種（深海金幣、糖果、恐龍蛋、羽毛、星星碎片），沿著每條漂浮軌道排成一排排；
     車子經過就吃掉（變大一下再消失）。噴射中吃到才加速，規則在 rr-lane.js 的 gemLayout／pickGems
   - 主題大事件：每趟異次元過一半時來一個「哇」的場面
     深海：藍鯨從頭頂游過、噴出一串氣泡　恐龍：地標雷龍低頭看車子（rr-dinosaurs.js）　天空：六款熱氣球從身邊升上來
     糖果：各種糖果和巧克力的糖果雨　宇宙：兩顆彗星劃過眼前
   - 天空之城另有「獄炎魔龍」來襲（rr-dragon.js）、恐龍時代另有「霸王龍追車」（rr-trex-chase.js）、深海另有「大白鯊追車」（rr-shark-chase.js）
   畫面只看每台車的里程，平板與大螢幕各自算 */
import * as THREE from 'three';
import { RIFT_ENTRY, RIFT_EXIT } from '../engine/rift-rules.js?v=30';
import { gemLayout, RIFT_EVENT_AT } from './rr-lane.js?v=rr42';
import { UP } from './rr-rift-kit.js?v=rr42';
import { whaleGeometry } from './rr-deepsea.js?v=rr42';
import { DINO_LIFE } from './rr-dino.js?v=rr42';
import { BRONTO_ID } from './rr-dinosaurs.js?v=rr42';
import { balloonGeometry } from './rr-sky.js?v=rr42';
import { makeWhale, BLOWHOLE } from './rr-whale.js?v=rr42';
import { makeBalloon, swing, BALLOON_ID, BALLOON_KINDS } from './rr-balloons.js?v=rr42';
import { dragonScene } from './rr-dragon.js?v=rr42';
import { trexChase } from './rr-trex-chase.js?v=rr42';
import { sharkChase } from './rr-shark-chase.js?v=rr42';
import { wrappedCandyGeometry } from './rr-candy.js?v=rr42';
import { CANDY_FOODS_ID, shapes, foodMaterial } from './rr-candy-foods.js?v=rr42';

/* 收集品長相與名字（頁面的計數也用這裡的圖示） */
export const GEM_INFO = {
  deepsea: { icon: '🪙', name: '金幣' }, candy: { icon: '🍬', name: '糖果' }, dino: { icon: '🥚', name: '恐龍蛋' },
  sky: { icon: '🪶', name: '羽毛' }, space: { icon: '⭐', name: '星星碎片' }
};
/* 糖果雨的種類：[模型, 大小（公尺）下限, 上限, 幾顆] */
const RAIN = [['BowLollipop', 5, 7.5, 12], ['SwirlLollipop', 5, 7.5, 12], ['PeppermintCane', 4.5, 6.5, 12], ['WrappedCandy', 4, 6, 20], ['WrappedTrio', 5, 7, 8], ['GummyBearRed', 4, 5.6, 12], ['GummyBearYellow', 4, 5.6, 12], ['Macaron', 3.2, 4.6, 14], ['Praline', 3, 4.4, 14], ['Chocolate', 4, 5.6, 14], ['ChocolateWrapper', 4.4, 6.2, 12], ['CandyBarWrapper', 4.4, 6.2, 10], ['DonutChocolate', 4, 5.4, 12], ['Gumball', 2.4, 3.6, 12]];
const GEM_SIZE = 1.9;   // 空拍鏡頭也要看得清楚
const PASTEL = ['#ff8fc7', '#8fd8ff', '#ffe27a', '#a8f0a0', '#c9a6ff', '#ffb37a'];

function starGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .22 : .52;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 1 }).translate(0, 0, -.07);
}
function featherGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -.6); s.quadraticCurveTo(.34, -.1, .12, .55); s.quadraticCurveTo(0, .66, -.12, .55); s.quadraticCurveTo(-.34, -.1, 0, -.6);
  return new THREE.ShapeGeometry(s, 6);
}
function gemGeometry(theme, own) {
  switch (theme) {
    case 'deepsea': return own(new THREE.CylinderGeometry(.42, .42, .1, 20).rotateX(Math.PI / 2));
    case 'candy': return wrappedCandyGeometry(own).scale(.3, .3, .3);
    case 'dino': return own(new THREE.SphereGeometry(.34, 14, 10).scale(1, 1.32, 1));
    case 'sky': return own(featherGeometry());
    default: return own(starGeometry());
  }
}
function gemMaterial(theme, own) {
  const m = {
    deepsea: { color: '#ffcf3f', emissive: '#c98400', emissiveIntensity: .8, metalness: .65, roughness: .3 },
    candy: { color: '#ffffff', emissive: '#ff5fa8', emissiveIntensity: .25, roughness: .35, vertexColors: true },
    dino: { color: '#fff1d0', emissive: '#7a6232', emissiveIntensity: .35, roughness: .6 },
    sky: { color: '#ffffff', emissive: '#7fb2ff', emissiveIntensity: .55, roughness: .7, side: THREE.DoubleSide },
    space: { color: '#ffe680', emissive: '#ffb300', emissiveIntensity: .9, roughness: .3, metalness: .2 }
  }[theme] || {};
  return own(new THREE.MeshStandardMaterial(m));
}

/* 收集品不擋畫面：正好夾在鏡頭和自己的車子中間的縮小，貼到鏡頭前的消失（每一格畫面各自算） */
function makeWay(material, { eye, cart }) {
  material.onBeforeCompile = s => {
    s.uniforms.rrEye = eye; s.uniforms.rrCart = cart;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 rrEye, rrCart;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 c = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz, line = rrCart - rrEye; float t = clamp(dot(c - rrEye, line) / max(.01, dot(line, line)), 0., 1.), off = distance(c, rrEye + line * t), span = length(line);
        float between = (1. - smoothstep(1.1 + 1.6 * (1. - t), 3. + 2. * (1. - t), off)) * (1. - smoothstep(.86, .95, t)) * smoothstep(.02, .1, t);
        transformed *= mix(1., .3, between) * smoothstep(2.5, 7., distance(c, rrEye)); }`);
  };
  material.customProgramCacheKey = () => 'rr-gem-way';
  return material;
}

const _a = {}, _b = {}, _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(),
  _p = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/* 軌道上某一點的位置與方向（fwd 前方、side 右手邊、up 軌道的上方） */
function frameAt(track, d) {
  track.sample(d - 1, _a); track.sample(d + 1, _b);
  const pos = new THREE.Vector3((_a.x + _b.x) / 2, (_a.y + _b.y) / 2, (_a.z + _b.z) / 2);
  const fwd = new THREE.Vector3(_b.x - _a.x, _b.y - _a.y, _b.z - _a.z).normalize();
  const side = new THREE.Vector3(fwd.z, 0, -fwd.x).normalize();
  track.sample(d, _a);
  const q = new THREE.Quaternion().setFromEuler(_e.set(_a.pitch || 0, _a.yaw || 0, _a.roll || 0, 'YXZ'));
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  return { pos, fwd, side, up, q };
}

export class RiftPlay {
  constructor(rift, theme, raceLength) {
    this.rift = rift; this.theme = theme; this.length = raceLength;
    const own = rift.own, scene = rift.scene;
    this.gems = gemLayout(raceLength);
    this.sight = { eye: { value: new THREE.Vector3() }, cart: { value: new THREE.Vector3() } };
    const geometry = gemGeometry(theme, own), material = makeWay(gemMaterial(theme, own), this.sight), colour = new THREE.Color();
    this.sets = [];
    for (const [rig, track] of rift.tracks) {
      const mesh = new THREE.InstancedMesh(geometry, material, this.gems.length);
      mesh.name = 'RiftGems'; mesh.frustumCulled = false; mesh.visible = false;
      const base = this.gems.map((d, i) => {
        const f = frameAt(track, rig.departure + d);
        if (theme === 'candy') mesh.setColorAt(i, colour.set(PASTEL[i % PASTEL.length]));
        return { pos: f.pos.addScaledVector(f.up, 1.9), up: f.up, q: f.q, d };
      });
      scene.add(mesh);
      this.sets.push({ rig, track, mesh, base, got: new Float32Array(this.gems.length).fill(-1), last: null });
    }
    this.event = buildEvent(theme, rift, own);
    this.dragon = theme === 'sky' ? dragonScene(rift, own) : theme === 'dino' ? trexChase(rift, own) : theme === 'deepsea' ? sharkChase(rift, own) : null;   // 會追車的大怪獸
  }

  /* 畫某一台車的畫面之前：追車的怪獸、糖果雨只畫這台車自己的 */
  focus(view, camera = view.camera) { this.sight.eye.value.copy(camera.position); this.sight.cart.value.copy(view.rig.root.position); this.sight.cart.value.y += 1; this.dragon?.focus(view); this.event?.focus(view); }

  /* lanes：場景的三條車道；seconds：出發後幾秒 */
  update(lanes, seconds) {
    for (const set of this.sets) {
      const lane = lanes.find(l => l.rig === set.rig);
      const on = !!lane?.present && lane.rift === this.rift;
      set.mesh.visible = on;
      if (!on) { set.last = null; continue; }
      this.collect(set, lane, seconds);
      this.drawGems(set, seconds);
    }
    const here = lanes.filter(l => l.present && l.rift === this.rift);
    this.event?.update(here, seconds, this);
    this.dragon?.update(here, seconds, l => riftProgress(l, this.length));
  }

  collect(set, lane, seconds) {
    const d = lane.distance || 0, got = set.got;
    if (set.last === null || d < set.last - 5) {   // 新的一場或中途接上：已經過的直接收起來
      for (let i = 0; i < got.length; i++) got[i] = this.gems[i] <= d ? -2 : -1;
      set.last = d;
      return;
    }
    const on = !lane.finished;
    for (let i = 0; i < got.length; i++) {
      const g = this.gems[i];
      if (g > set.last && g <= d && got[i] === -1 && on) got[i] = seconds;
    }
    set.last = d;
  }

  drawGems(set, seconds) {
    const { mesh, base, got } = set;
    const spin = this.theme === 'sky' ? .9 : 2.2;
    for (let i = 0; i < base.length; i++) {
      const b = base[i], t = got[i];
      if (t === -2 || (t >= 0 && seconds - t > .35)) { mesh.setMatrixAt(i, ZERO); continue; }
      let s = GEM_SIZE, rise = .25 * Math.sin(seconds * 2.4 + i * .7);
      if (t >= 0) { const k = (seconds - t) / .35; s = GEM_SIZE * (1 + k * 1.2) * (1 - k * k); rise += k * 2.4; }
      _p.copy(b.pos).addScaledVector(b.up, rise);
      _q.copy(b.q).multiply(_q2.setFromAxisAngle(UP, seconds * spin + i * .5));
      if (this.theme === 'sky') _q.multiply(_q2.setFromAxisAngle(_z, .5 * Math.sin(seconds * 1.7 + i)));
      _m.compose(_p, _q, _s.setScalar(s));
      mesh.setMatrixAt(i, _m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}

/* 這條車道在異次元走到幾成（0～1） */
export function riftProgress(lane, length) {
  return ((lane.distance || 0) / length - RIFT_ENTRY) / (RIFT_EXIT - RIFT_ENTRY);
}

/* ---------- 主題大事件 ----------
   每條車道各自計時：走到 RIFT_EVENT_AT 時開始；anchor = 'cart' 的跟著車子跑，數字的固定在「開始時車子前方幾公尺」 */
function buildEvent(theme, rift, own) {
  const make = EVENTS[theme];
  if (!make) return null;
  const spec = make(own, rift.world.store?.cache, rift.scene);   // cache：下載好的模型
  if (!spec) return null;
  const per = new Map();   // rig → { start, anchor, objects }
  for (const [rig] of rift.tracks) {
    const objects = spec.objects();
    objects.forEach(o => { o.visible = false; o.frustumCulled = false; rift.scene.add(o); });
    per.set(rig, { start: null, anchor: 0, objects });
  }
  return {
    focus(view) { if (spec.mine) for (const [rig, st] of per) for (const o of st.objects) o.visible = st.on && rig === view.rig; },
    update(lanes, seconds, play) {
      for (const [rig, st] of per) {
        st.on = false;
        const lane = lanes.find(l => l.rig === rig);
        const p = lane ? riftProgress(lane, play.length) : -1;
        if (!lane || !lane.riftTrack || p < RIFT_EVENT_AT - .05 || p > 1) { st.start = null; st.objects.forEach(o => { o.visible = false; }); continue; }
        if (st.start === null) {
          if (p < RIFT_EVENT_AT || p > RIFT_EVENT_AT + .08) { st.objects.forEach(o => { o.visible = false; }); continue; }
          st.start = seconds; st.anchor = (lane.distance || 0) + Math.max(spec.ahead || 0, (lane.speed || 0) / 3.6 * (spec.lead || 0));
          st.along = m => frameAt(rift.tracks.get(rig), rig.departure + st.anchor + m);   // 事件地點再往前 m 公尺的軌道
          st.spots = null; st.tracks = rift.tracks;
        }
        const t = seconds - st.start;
        st.lane = lane;
        if (t > spec.duration) { st.objects.forEach(o => { o.visible = false; }); continue; }
        const track = rift.tracks.get(rig);
        st.track = track; st.at = rig.departure + (lane.distance || 0);
        const f = frameAt(track, rig.departure + (spec.anchor === 'cart' ? (lane.distance || 0) : st.anchor));
        spec.place(st.objects, t, f, seconds, st);
        st.on = true; st.objects.forEach(o => { o.visible = true; });
      }
    }
  };
}

const flat = f => ({ fwd: new THREE.Vector3(f.fwd.x, 0, f.fwd.z).normalize(), side: f.side });
function put(o, f, side, up, ahead, s = 1) {
  const { fwd } = flat(f);
  o.position.copy(f.pos).addScaledVector(f.side, side).addScaledVector(UP, up).addScaledVector(fwd, ahead);
  o.scale.setScalar(s);
}
const pop = (t, dur, edge = 1) => Math.min(1, t / edge, (dur - t) / edge);   // 淡入淡出用的大小

const EVENTS = {
  /* 藍鯨：從軌道旁的海水深處浮現，橫著游過軌道上方，車子從牠肚子底下穿過去；游過頭頂時噴出一大串氣泡 */
  deepsea(own, cache) {
    const model = cache?.get('RR_Blue-Whale');
    if (model) {
      const S = 1.3, N = 44, PUFF = 2.5;   // PUFF：第幾秒噴氣（Blow 動作在 0.8 秒噴出）；要早於車子鑽過去的時刻，才看得到氣泡
      const bubble = own(new THREE.SphereGeometry(1, 10, 8)), air = own(new THREE.MeshStandardMaterial({ color: '#dff8ff', emissive: '#8fdcf0', emissiveIntensity: .35, roughness: .1, transparent: true, opacity: .5, depthWrite: false }));
      const course = t => ({ side: -36 + 8 * t, up: 17.5 + 1.6 * Math.sin(t * .8) });
      return {
        ahead: 90, lead: 4.2, duration: 14,
        objects: () => { const w = makeWhale(model, own), b = new THREE.InstancedMesh(bubble, air, N); w.root.userData.whale = w; w.opacity = 0; return [w.root, b]; },
        place([root, bubbles], t, f) {
          const w = root.userData.whale, c = course(t), puff = THREE.MathUtils.smoothstep(t, PUFF - .9, PUFF - .5) * (1 - THREE.MathUtils.smoothstep(t, PUFF + .7, PUFF + 1.2));
          const { fwd } = flat(f);
          _p.copy(f.pos).addScaledVector(f.side, c.side).addScaledVector(UP, c.up);
          w.place(_p, _up.copy(f.side).addScaledVector(UP, .16 * Math.cos(t * .8)), S, .22 * Math.sin(t * .55 - .6));
          w.pose([['Swim', t * 1.05, 1 - puff], ['Blow', t - PUFF + .8, puff, false]]);
          w.opacity = Math.max(0, Math.min(1, t / 1.8, (14 - t) / 2));
          // 氣泡：從噴氣孔出來，往上飄、越來越大
          for (let i = 0; i < N; i++) {
            const born = PUFF + (i / N) ** 1.6 * 2.6, age = t - born;
            if (age < 0 || age > 3.6) { bubbles.setMatrixAt(i, ZERO); continue; }
            const b = course(born), r = .5 + (i * 37 % 10) / 10, a = i * 2.4;
            _p.copy(f.pos).addScaledVector(f.side, b.side + BLOWHOLE.z * S + Math.cos(a) * r * (.4 + age) + 2.4 * (1 - Math.exp(-age * 2)))
              .addScaledVector(fwd, Math.sin(a) * r * (.4 + age) + .3 * Math.sin(age * 5 + i)).addScaledVector(UP, b.up + BLOWHOLE.y * S + 4.6 * age);
            bubbles.setMatrixAt(i, _m.compose(_p, _q.identity(), _s.setScalar((.16 + .3 * r) * Math.min(1, age * 5) * (1 + age * .3) * Math.min(1, (3.6 - age) * 3))));
          }
          bubbles.position.set(0, 0, 0); bubbles.instanceMatrix.needsUpdate = true;
        }
      };
    }
    const geometry = whaleGeometry(own);
    const material = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, flatShading: true, side: THREE.DoubleSide }));
    return {
      ahead: 90, lead: 4.2, duration: 13,
      objects: () => [new THREE.Mesh(geometry, material)],
      place([whale], t, f) {
        put(whale, f, -34 + 8 * t, 17 + 1.5 * Math.sin(t * .8), 0, 1.25 * Math.max(.01, pop(t, 13, 1.2)));
        whale.lookAt(_p.copy(whale.position).add(f.side));
        whale.rotateX(.1 * Math.sin(t * 1.3));
      }
    };
  },
  /* 有雷龍模型時，由固定站在那裡的地標雷龍低頭（rr-dinosaurs.js），這裡不必再放一隻。
     沒有模型時：站在地上的巨大長頸龍，脖子伸到軌道正上方，車子從牠下巴底下鑽過去 */
  dino(own, cache) {
    if (cache?.get(BRONTO_ID)) return null;
    const [geometry, material] = DINO_LIFE.giant(own);
    return {
      ahead: 90, lead: 3.4, duration: 14,
      objects: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(geometry, material)); return [g]; },
      place([dino], t, f, seconds, st) {
        const S = 1.05, head = 19.4 * S - .6;   // 頭在軌道上方幾公尺（軌道鋪在地面上）
        // 身體在右手邊、臉朝軌道，頭剛好在軌道正上方；從地底慢慢站起來
        const rise = 1 - Math.min(1, t / 1.6);
        dino.position.copy(f.pos).addScaledVector(f.side, 13.6 * S).addScaledVector(UP, head - 19.4 * S - rise * rise * 19.4 * S * .6);
        dino.lookAt(_p.copy(dino.position).addScaledVector(f.side, -1));
        dino.rotateX(.04 * Math.sin(t * 1.1));   // 頭慢慢點
        dino.children[0].scale.setScalar(S);
      }
    };
  },
  /* 熱氣球：六款各一顆，從軌道兩邊的雲裡升上來，車子從中間穿過 */
  sky(own, cache) {
    const model = cache?.get(BALLOON_ID);
    if (model) {
      const at = [[-15, 0], [15, 24], [-19, 48], [16, 74], [-15, 100], [20, 126]];   // 左右（公尺）、前後（公尺）
      // 沿著彎道擺，而且離三條軌道都要夠遠（氣球半徑約 6 公尺，加上飄動）
      const room = (p, tracks) => { let d = Infinity; for (const t of tracks.values()) for (const q of t.points) if (Math.abs(q.y - p.y) < 45) d = Math.min(d, Math.hypot(q.x - p.x, q.z - p.z)); return d; };
      const choose = st => at.map(([side, ahead]) => {
        const f = st.along(ahead); let best = null;
        for (const s of [side, side * 1.35, -side, -side * 1.35, side * 1.9, -side * 1.9]) {
          const free = room(new THREE.Vector3().copy(f.pos).addScaledVector(f.side, s), st.tracks);
          if (!best || free > best.free) best = { f, side: s, free };
          if (free > 11.5) break;
        }
        return best;
      });
      return {
        ahead: 80, lead: 2.6, duration: 17,
        objects: () => BALLOON_KINDS.map(kind => makeBalloon(model, kind)),
        place(objs, t, _, seconds, st) {
          st.spots ??= choose(st);
          objs.forEach((o, i) => {
            const { f, side } = st.spots[i], k = Math.max(0, t - i * .45);
            put(o, f, side + .8 * Math.sin(t * .6 + i), -44 + 38 * THREE.MathUtils.smoothstep(k, 0, 3) + 2.1 * k, 0, .95 * Math.max(.01, Math.min(1, (17 - t) / 1)));
            // 貓頭鷹的臉、城堡的大門……正面朝著開過來的車子
            swing(o, t, i, Math.atan2(-f.fwd.x, -f.fwd.z) + (side > 0 ? -.35 : .35));
          });
        }
      };
    }
    const geometry = balloonGeometry(own);
    const spots = [[-11, 0, '#ff6b6b'], [12, 22, '#ffd93d'], [-17, 44, '#6bcbff'], [10, 66, '#b38bff'], [-9, 88, '#7be08a'], [18, 110, '#ff9f45']];
    return {
      ahead: 80, lead: 2.6, duration: 15,
      objects: () => spots.map(([, , c]) => new THREE.Mesh(geometry, own(new THREE.MeshStandardMaterial({ vertexColors: true, color: c, roughness: .6, flatShading: true })))),
      place(objs, t, f) {
        objs.forEach((o, i) => {
          const [side, ahead] = spots[i];
          put(o, f, side + .8 * Math.sin(t * .6 + i), -12 + 3 * t - (i % 2) * 4 - i * .8, ahead, 2.2 * Math.max(.01, pop(t, 15, 1)));
        });
      }
    };
  },
  /* 糖果雨：各式各樣的糖果和巧克力從天上掉在車子前方兩旁，落地彈兩下、停在地上，車子從中間開過去。
     掉在哪裡是「開始掉的那一刻」決定的，之後固定在原地，不跟著車子跑 */
  candy(own, cache, scene) {
    const model = cache?.get(CANDY_FOODS_ID), map = model && shapes(model), course = scene?.userData.land;
    const kinds = map ? RAIN.filter(k => map.has(k[0])) : [], G = 26, TOP = 42, LAST = 9.5;
    const geometry = map ? null : wrappedCandyGeometry(own).scale(.4, .4, .4), material = map ? foodMaterial(model, own) : own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, emissive: '#ff6fb1', emissiveIntensity: .15 }));
    if (!map) kinds.push(['', 1.6, 2.6, 60]);
    const r = (n, k) => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    let total = 0; const sets = kinds.map(([, lo, hi, n], j) => Array.from({ length: n }, (_, i) => { const id = total++; return { id, s: lo + (hi - lo) * r(id, 1), born: LAST * ((i + r(id, 2)) / n), side: (id % 2 ? 1 : -1) * (3 + 25 * r(id, 3) ** 1.5), ahead: 2.1 + 1.9 * r(id, 4), j }; }));
    return {
      anchor: 'cart', duration: 15, mine: true,
      objects: () => kinds.map(([name], j) => { const mesh = new THREE.InstancedMesh(map ? map.get(name).geometry : geometry, material, sets[j].length); mesh.name = 'CandyRain' + name; if (!map) sets[j].forEach((_, i) => mesh.setColorAt(i, new THREE.Color(PASTEL[i % PASTEL.length]))); return mesh; }),
      place(meshes, t, f, seconds, st) {
        const drops = st.spots ??= new Map(), speed = Math.max(8, (st.lane.speed || 0) / 3.6);
        meshes.forEach((mesh, j) => {
          sets[j].forEach((d, i) => {
            const k = t - d.born; if (k < 0) { mesh.setMatrixAt(i, ZERO); return; }
            let o = drops.get(d.id);
            if (!o) {   // 車子大約 ahead 秒後會到的地方；太靠近軌道就往外移
              const m = frameAt(st.track, st.at + speed * d.ahead + 6), dir = Math.sign(d.side) || 1; let x = m.pos.x + m.side.x * d.side, z = m.pos.z + m.side.z * d.side;
              for (let n = 0; course && course.toLane(x, z) < 3 + d.s * .75 && n < 40; n++) x += m.side.x * dir * .8;
              drops.set(d.id, o = { x, z, g: course ? course.groundAt(x, z) : m.pos.y - 8 });
            }
            /* 落下 → 彈兩下（越彈越低）→ 停住 */
            const fall = Math.sqrt(2 * TOP / G); let y = 0, roll = k, u = k - fall;
            if (u < 0) y = TOP - G / 2 * k * k;
            else { let v = 8.5; for (let n = 0; n < 3; n++, v *= .5) { const T = 2 * v / G; if (u < T) { y = v * u - G / 2 * u * u; break; } u -= T; } roll = fall + (1 - Math.exp(-(k - fall) * 2.2)) * .5; }
            const spin = 1.6 + 2.6 * r(d.id, 5), squash = k > fall && k < fall + .16 ? 1 - .25 * Math.sin((k - fall) / .16 * Math.PI) : 1, gone = Math.min(1, (15 - t) / 1.2);
            _q.setFromEuler(_e.set(roll * spin, r(d.id, 6) * 6.3 + roll * spin * .6, roll * spin * .4, 'XYZ'));
            const s = d.s * Math.min(1, k * 5) * gone; _up.set(0, -.5 * s, 0).applyQuaternion(_q);   // 模型的原點在底部，改繞著中心轉
            _p.set(o.x, o.g + y + s * .36, o.z).add(_up);
            mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(s, s * squash, s)));
          });
          mesh.instanceMatrix.needsUpdate = true;
        });
      }
    };
  },
  /* 彗星：兩顆一前一後從畫面左上方劃到右邊，拖著長長的光尾巴（軌道在宇宙裡會轉圈，所以照鏡頭的方向擺） */
  space(own) {
    const head = own(new THREE.SphereGeometry(1.6, 16, 12));
    const tail = own(new THREE.ConeGeometry(1.5, 46, 16, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -23));
    const headMat = own(new THREE.MeshBasicMaterial({ color: '#e8fbff' }));
    const tailMat = own(new THREE.MeshBasicMaterial({ color: '#7fd8ff', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    const comet = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(head, headMat), new THREE.Mesh(tail, tailMat)); return g; };
    return {
      anchor: 'cart', duration: 7,
      objects: () => [comet(), comet()],
      place(objs, t, f, seconds, st) {
        const cam = st.lane.camera, e = cam.matrixWorld.elements;
        const right = new THREE.Vector3(e[0], e[1], e[2]).normalize(), up = new THREE.Vector3(e[4], e[5], e[6]).normalize(), back = new THREE.Vector3(e[8], e[9], e[10]).normalize();
        objs.forEach((o, i) => {
          const k = t - i * 1.6;
          if (k < 0 || k > 4.5) { o.scale.setScalar(.001); return; }
          const x = -170 + 76 * k, y = 70 - 9 * k + i * 14, z = 190 + i * 40;
          o.position.copy(cam.position).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(back, -z);
          o.lookAt(_p.copy(o.position).addScaledVector(right, 76).addScaledVector(up, -9));
          o.scale.setScalar(3);
        });
      }
    };
  }
};
