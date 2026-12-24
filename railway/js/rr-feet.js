/* 礦車競速 — 讓有骨架的兩腳動物「腳踩地」
   動作檔裡的腳有時會低於地面（霸王龍奔跑時最深沉到 0.8 公尺，放大後就是 2 公尺）。每次擺好姿勢後檢查兩隻腳掌：
   碰到地面就把腳掌放平，還是低於地面就彎膝蓋把腳抬到剛好踩在地上；抬在空中的腳不動。
   plantFeet(actor, legs, rest)：actor 是 rigged() 做出來的動物；legs = [[大腿, 小腿, 腳掌]…]；rest = 兩腳平放在地上的動作名稱。
   actor.ground = (x, z) => 高度：地面不平時用（世界座標）；沒設就用腳底那個平面 */
import * as THREE from 'three';

const { clamp, smoothstep } = THREE.MathUtils;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _up = new THREE.Vector3();
const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _r = new THREE.Quaternion(), _s = new THREE.Quaternion();

/* 腳掌底部的幾個點（腳掌骨頭的座標）與平放時的方向；同一個模型只算一次 */
const known = new WeakMap();
function soles(actor, skin, feet, rest) {
  const geometry = skin.geometry; if (known.has(geometry)) return known.get(geometry);
  const root = actor.root, keep = [root.position.clone(), root.quaternion.clone(), root.scale.clone()];
  root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1); actor.pose([[rest, 0, 1]]); root.updateMatrixWorld(true); skin.skeleton.update();
  const I = geometry.attributes.skinIndex, W = geometry.attributes.skinWeight, P = geometry.attributes.position;
  const out = feet.map(foot => {
    const k = skin.skeleton.bones.indexOf(foot), low = [], inverse = foot.matrixWorld.clone().invert();
    for (let i = 0; i < P.count; i++) {
      let w = 0; for (let j = 0; j < 4; j++) if (I.getComponent(i, j) === k) w += W.getComponent(i, j);
      if (w < .5) continue; skin.getVertexPosition(i, _v).applyMatrix4(skin.matrixWorld); if (_v.y < .3) low.push(_v.clone());
    }
    const pick = []; for (let n = 0; n < 16 && low.length; n++) {   // 互相離得最遠的 16 個點就夠了
      let best = 0, far = -1; low.forEach((p, i) => { let d = pick.length ? Infinity : -p.y; for (const q of pick) d = Math.min(d, p.distanceToSquared(q)); if (d > far) { far = d; best = i; } });
      pick.push(low.splice(best, 1)[0]);
    }
    return { points: pick.map(p => p.applyMatrix4(inverse)), flat: foot.getWorldQuaternion(new THREE.Quaternion()) };
  });
  root.position.copy(keep[0]); root.quaternion.copy(keep[1]); root.scale.copy(keep[2]);
  known.set(geometry, out); return out;
}

export function plantFeet(actor, legs, { rest, reach = .5 }) {
  if (!actor) return actor;
  let skin = null; actor.root.traverse(o => { if (o.isSkinnedMesh) skin ??= o; });
  const bones = legs.map(names => names.map(n => skin.skeleton.bones.find(b => b.name === THREE.PropertyBinding.sanitizeNodeName(n))));
  if (bones.flat().some(b => !b)) return actor;
  const pose = actor.pose, all = bones.flat(), saved = all.map(b => b.quaternion.clone()), info = soles(actor, skin, bones.map(l => l[2]), rest);
  /* 用世界座標的旋轉 r 轉動骨頭 */
  const turn = (bone, r) => { bone.parent.getWorldQuaternion(_p); bone.quaternion.premultiply(_p).premultiply(r).premultiply(_p.invert()); bone.updateMatrixWorld(true); };
  let touched = false;
  actor.ground = null;
  actor.pose = list => {
    if (touched) { all.forEach((b, i) => b.quaternion.copy(saved[i])); touched = false; }   // 先還原上一格彎過的腿，動作才不會累加
    pose(list);
    if (list.some(([name, , w = 1]) => w > .5 && /Death/.test(name))) return;
    all.forEach((b, i) => saved[i].copy(b.quaternion)); touched = true;
    const root = actor.root, S = root.scale.y; root.updateMatrixWorld(true); _up.set(0, 1, 0).applyQuaternion(root.quaternion);
    const floor = p => actor.ground ? actor.ground(p.x, p.z) : root.position.y - ((p.x - root.position.x) * _up.x + (p.z - root.position.z) * _up.z) / _up.y;
    bones.forEach(([thigh, shin, foot], i) => {
      const { points, flat } = info[i], under = () => { let d = Infinity; for (const p of points) { _v.copy(p).applyMatrix4(foot.matrixWorld); d = Math.min(d, _v.y - floor(_v)); } return d; };
      let gap = under(); if (gap > reach * S) return;
      /* 接近地面：腳掌慢慢放平 */
      const w = smoothstep(reach * S - gap, 0, reach * S);
      foot.getWorldQuaternion(_q); _s.copy(root.quaternion).multiply(flat); _r.copy(_q).slerp(_s, w).multiply(_q.invert()); turn(foot, _r);
      gap = under(); if (gap >= 0) return;
      /* 還是低於地面：彎膝蓋，把腳踝往上抬 */
      foot.getWorldQuaternion(_s);
      _a.setFromMatrixPosition(thigh.matrixWorld); _b.setFromMatrixPosition(shin.matrixWorld); _c.setFromMatrixPosition(foot.matrixWorld); _t.copy(_c); _t.y -= gap;
      const l1 = _a.distanceTo(_b), l2 = _b.distanceTo(_c), d = clamp(_a.distanceTo(_t), Math.abs(l1 - l2) * 1.02, (l1 + l2) * .999);
      _n.crossVectors(_v.subVectors(_a, _b), _w.subVectors(_c, _b)); if (_n.lengthSq() < 1e-8) _n.set(1, 0, 0).applyQuaternion(root.quaternion); _n.normalize();
      const now = _v.angleTo(_w), want = Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
      turn(shin, _r.setFromAxisAngle(_n, want - now));
      _c.setFromMatrixPosition(foot.matrixWorld); turn(thigh, _r.setFromUnitVectors(_v.subVectors(_c, _a).normalize(), _w.subVectors(_t, _a).normalize()));
      foot.getWorldQuaternion(_q); turn(foot, _r.copy(_s).multiply(_q.invert()));   // 腳掌維持原來的方向
    });
  };
  return actor;
}
