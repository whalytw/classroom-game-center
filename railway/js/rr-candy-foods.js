/* 礦車競速 — 「糖果王國」的糖果與食物模型（assets/models/candy-foods.glb，全部 CC0，來源見 assets/models/CREDITS.md）
   14 種糖果（各有遠看版 XFar）＋ 56 種食物，共用一個材質，最長邊都是 1 公尺、原點在底部中央。
   地上的一份一份擺好後，每 180 公尺合併成一塊（不管幾個，一塊只畫一次，看不到的整塊略過）；空中的會飄、會轉。
   要增減種類：改素材庫 08_Props/_Shared_CandyKingdom 的 use.json 重新打包，再改這裡的 SETS。 */
import * as THREE from 'three';
import { TAU, animate, instanced } from './rr-rift-kit.js?v=rr42';
import { PlantPool } from './rr-plants.js?v=rr42';

export const CANDY_FOODS_ID = 'RR_Candy-Foods';

/* 一組一組擺：[種類, 大小（公尺）下限, 上限, 擺法]；stand 直立、lean 斜斜靠著（扁的東西才看得到正面）、flat 平放 */
const SETS = [
  { name: '棒棒糖園', big: ['BowLollipop', 'SwirlLollipop'], items: [['BowLollipop', 15, 26, 'stand'], ['SwirlLollipop', 14, 24, 'stand'], ['PeppermintCane', 11, 20, 'stand'], ['CandyCane', 11, 20, 'stand'], ['CottonCandy', 13, 22, 'stand'], ['Lollipop', 11, 18, 'stand']] },
  { name: '小熊軟糖', items: [['GummyBearRed', 8, 16, 'stand'], ['GummyBearYellow', 8, 16, 'stand'], ['Gumball', 5, 9, 'flat'], ['JellyBeans', 10, 16, 'flat']] },
  { name: '糖果盒', items: [['WrappedTrio', 12, 19, 'flat'], ['JellyBeans', 13, 21, 'flat'], ['Macaron', 7, 12, 'flat'], ['Macaron', 7, 11, 'lean'], ['Praline', 7, 12, 'flat'], ['Marshmallow', 6, 10, 'flat'], ['Gumball', 5, 9, 'flat'], ['WrappedCandy', 9, 14, 'flat']] },
  { name: '甜點桌', items: [['CakeBirthday', 12, 20, 'flat'], ['Cake', 11, 18, 'flat'], ['Cupcake', 8, 14, 'flat'], ['DonutSprinkles', 9, 15, 'lean'], ['DonutChocolate', 9, 15, 'lean'], ['Pudding', 7, 12, 'flat'], ['Muffin', 7, 12, 'flat'], ['Pie', 10, 15, 'flat'], ['WhippedCream', 7, 11, 'flat'], ['Praline', 7, 11, 'flat']] },
  { name: '冰品', items: [['IceCream', 13, 20, 'stand'], ['Sundae', 12, 19, 'stand'], ['Popsicle', 13, 20, 'stand'], ['PopsicleChocolate', 13, 20, 'stand'], ['Frappe', 11, 17, 'stand'], ['SodaGlass', 10, 15, 'stand'], ['Soda', 10, 15, 'stand']] },
  { name: '餅乾與巧克力', items: [['GingerBread', 10, 17, 'lean'], ['Cookie', 8, 13, 'lean'], ['CookieChocolate', 8, 13, 'lean'], ['Chocolate', 11, 17, 'lean'], ['ChocolateWrapper', 11, 17, 'lean'], ['CandyBarWrapper', 10, 16, 'flat'], ['Waffle', 9, 14, 'lean'], ['Pancakes', 9, 14, 'flat'], ['Croissant', 8, 13, 'flat'], ['Honey', 8, 13, 'flat'], ['PeanutButter', 8, 13, 'flat']] },
  { name: '水果', items: [['Watermelon', 9, 16, 'flat'], ['Pineapple', 12, 19, 'stand'], ['Strawberry', 8, 14, 'stand'], ['Cherries', 9, 14, 'stand'], ['Grapes', 9, 14, 'stand'], ['Banana', 9, 14, 'flat'], ['Orange', 7, 11, 'flat'], ['Lemon', 7, 11, 'flat'], ['LemonHalf', 7, 11, 'flat'], ['Apple', 7, 12, 'flat'], ['Pear', 8, 13, 'stand'], ['CoconutHalf', 7, 11, 'flat'], ['Corn', 8, 13, 'flat']] },
  { name: '點心攤', items: [['Burger', 9, 15, 'flat'], ['BurgerCheese', 9, 15, 'flat'], ['Fries', 11, 17, 'stand'], ['HotDog', 11, 17, 'flat'], ['Pizza', 12, 18, 'lean'], ['Taco', 10, 15, 'flat'], ['CornDog', 11, 16, 'flat'], ['Sandwich', 9, 14, 'flat'], ['Sub', 11, 16, 'flat'], ['SodaCan', 9, 14, 'stand'], ['CupTeaRound', 8, 12, 'flat'], ['CartonSmall', 10, 15, 'stand'], ['RiceBall', 8, 12, 'stand'], ['SushiEgg', 8, 12, 'flat'], ['SushiSalmon', 8, 12, 'flat']] }
];
const FLYING = [['WrappedCandy', 3.4, 6.5, 5], ['GummyBearRed', 3, 5, 2], ['GummyBearYellow', 3, 5, 2], ['Macaron', 2.6, 4.4, 2], ['DonutSprinkles', 3.4, 5.6, 2], ['Strawberry', 2.6, 4.2, 1], ['CookieChocolate', 2.8, 4.4, 1]];   // [種類, 大小, 大小, 比例]
const CELL = 180, NEAR = 105;   // 離最近的軌道 NEAR 公尺內用近看版

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Matrix3();

export function shapes(model) {
  const map = new Map();
  model.root.updateMatrixWorld(true);
  model.root.traverse(m => { if (m.isMesh) map.set(m.name, m); });
  return map;
}
export function foodMaterial(model, own) {
  let source; model.root.traverse(m => { if (m.isMesh) source ??= m.material; });
  const m = own(source.clone()); m.vertexColors = true; m.side = THREE.FrontSide; m.roughness = .5; m.color.set('#dedede');   // 稍微壓暗，亮面才不會變成一片白
  return m;
}
/* 每種模型的頂點先攤平成一般數字，合併幾百份時就不必每個頂點都重新解壓縮 */
const flat = new WeakMap();
function plain(g) {
  let f = flat.get(g); if (f) return f;
  const { position, normal, uv, color } = g.attributes, n = position.count; f = { n, p: new Float64Array(n * 3), q: new Float64Array(n * 3), u: new Float64Array(n * 2), c: new Uint8Array(n * 3) };
  for (let i = 0; i < n; i++) {
    _v.fromBufferAttribute(position, i).toArray(f.p, i * 3); _v.fromBufferAttribute(normal, i).toArray(f.q, i * 3); f.u[i * 2] = uv.getX(i); f.u[i * 2 + 1] = uv.getY(i);
    f.c[i * 3] = color.getX(i) * 255; f.c[i * 3 + 1] = color.getY(i) * 255; f.c[i * 3 + 2] = color.getZ(i) * 255;
  }
  flat.set(g, f); return f;
}
function bake(items, map) {
  let nv = 0, ni = 0;
  for (const it of items) { const g = map.get(it.kind).geometry; nv += g.attributes.position.count; ni += g.index.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Uint8Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, k = 0;
  for (const it of items) {
    const g = map.get(it.kind).geometry;
    _m.compose(_p.set(it.x, it.y, it.z), _q.setFromEuler(_e.set(it.rx || 0, it.ry || 0, it.rz || 0, 'YXZ')), _s.setScalar(it.s)); _n.getNormalMatrix(_m);
    const { n, p, q, u, c } = plain(g), m = _m.elements, r = _n.elements, index = g.index.array;
    for (let i = 0, a = v * 3; i < n * 3; i += 3, a += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2], X = q[i], Y = q[i + 1], Z = q[i + 2];
      P[a] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[a + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[a + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      const nx = r[0] * X + r[3] * Y + r[6] * Z, ny = r[1] * X + r[4] * Y + r[7] * Z, nz = r[2] * X + r[5] * Y + r[8] * Z, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      N[a] = nx * l; N[a + 1] = ny * l; N[a + 2] = nz * l;
    }
    U.set(u, v * 2); C.set(c, v * 3);
    for (let i = 0; i < index.length; i++) I[k++] = index[i] + v;
    v += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2)); out.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); out.setIndex(new THREE.BufferAttribute(I, 1));
  return out;
}

/* 把糖果與食物擺進場景。clear(x, z, r)：那裡能不能放；gap(p)：離最近的軌道幾公尺。回傳數量 */
export function plantCandyFoods({ scene, own, course, model, plants, random, clock, clear, gap }) {   // plants：大蘑菇（rr-plants.js）
  const map = shapes(model), material = foodMaterial(model, own), between = (a, b) => a + (b - a) * random(), pick = a => a[Math.floor(random() * a.length)];
  const cells = new Map(), spots = []; let count = 0;
  const groups = Math.round(THREE.MathUtils.clamp(course.length / 17, 80, 330));
  let bag = [];
  for (let k = 0; k < groups; k++) {
    if (!bag.length) bag = SETS.map((s, i) => [random(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);   // 八組輪流出現，不會一直重複
    const set = SETS[bag.pop()], p = course.along((k + random()) / groups), side = k % 2 ? 1 : -1, away = random() < .62 ? between(30, 95) : between(95, 240), x0 = p.x + side * away, z0 = p.z + between(-12, 12), n = 3 + Math.floor(random() * 4);
    for (let i = 0; i < n; i++) {
      const [kind, lo, hi, pose] = pick(set.items), s = between(lo, hi);
      let x, z, ok = false;
      for (let t = 0; t < 8 && !ok; t++) { const a = random() * TAU, r = i || t ? between(4, 26) : 0; x = x0 + Math.cos(a) * r; z = z0 + Math.sin(a) * r; ok = clear(x, z, s * .5) && spots.every(q => Math.abs(q[1] - z) > 40 || Math.hypot(q[0] - x, q[1] - z) > (q[2] + s) * .42); }
      if (!ok || !map.has(kind)) continue;
      spots.push([x, z, s]);
      const far = gap(x, z) > NEAR && map.has(kind + 'Far'), y = course.groundAt(x, z), face = side > 0 ? -Math.PI / 2 : Math.PI / 2;   // 正面朝軌道
      const it = { kind: far ? kind + 'Far' : kind, x, y: y - s * .05, z, s, ry: face + between(-.9, .9), rz: pose === 'stand' ? between(-.07, .07) : 0 };
      if (pose === 'lean') it.rx = between(.95, 1.25);
      const key = Math.floor(z / CELL) + (x < p.x ? 'L' : 'R'); (cells.get(key) || cells.set(key, []).get(key)).push(it); count++;
    }
  }
  for (const [key, items] of cells) {
    const geometry = own(bake(items, map)); geometry.computeBoundingSphere();
    const c = geometry.boundingSphere.center.clone(), lod = new THREE.LOD(), mesh = new THREE.Mesh(geometry, material);
    geometry.translate(-c.x, -c.y, -c.z); lod.position.copy(c); mesh.name = lod.name = 'CandyFoods' + key;
    lod.addLevel(mesh, 0); lod.addLevel(new THREE.Object3D(), (scene.fog?.far || 900) + 60);   // 整塊都在霧裡看不見了就不畫
    scene.add(lod);
  }

  /* 空中飄著、慢慢翻滾的糖果 */
  const total = Math.round(THREE.MathUtils.clamp(course.length / 26, 40, 170)), share = FLYING.reduce((s, f) => s + f[3], 0), drift = animate(foodMaterial(model, own), clock,
    `float cp = float(gl_InstanceID) * 1.93; float ca = clock * (.5 + fract(cp) * .7) + cp; transformed.y -= .3;
     transformed.xy = mat2(cos(ca), -sin(ca), sin(ca), cos(ca)) * transformed.xy; transformed.y += sin(clock * .9 + cp) * .12;`);
  for (const [kind, lo, hi, part] of FLYING) {
    const items = [], g = map.get(kind + 'Far') || map.get(kind); if (!g) continue;
    for (let i = 0; i < Math.round(total * part / share); i++) {
      const s = between(lo, hi);
      for (let t = 0; t < 10; t++) {   // 離每一條軌道都要夠遠，不能飄到車道上
        const p = course.along(random()), x = p.x + (random() < .5 ? -1 : 1) * between(4, 62), z = p.z + between(-30, 30);
        if (clear(x, z, s + 1)) { items.push({ x, y: course.groundAt(x, z) + s + between(4, 25), z, s, ry: random() * TAU }); break; }
      }
    }
    instanced(scene, g.geometry, drift, items, 'Flying' + kind, false);
  }
  /* 粉紅大蘑菇：散在糖果堆之間 */
  const shrooms = [];
  for (let k = 0, n = Math.round(THREE.MathUtils.clamp(course.length / 30, 30, 130)); k < n; k++) {
    const p = course.along((k + random()) / n), s = between(1, 2.5), x = p.x + (random() < .5 ? -1 : 1) * between(16, 120), z = p.z + between(-10, 10), ry = random() * TAU, tint = pick([[1, 1, 1], [1, .86, 1], [.86, .92, 1], [1, .96, .8]]);
    if (gap(x, z) < 7 + 3.6 * s || !clear(x, z, 3.6 * s) || spots.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] * .55 + 3.5 * s)) continue;
    spots.push([x, z, 7 * s]); shrooms.push({ kind: 'GiantShroom', x, y: course.groundAt(x, z) - .15, z, s, ry, tint });
  }
  return { count, plants: plants && shrooms.length ? new PlantPool({ parent: scene, own, model: plants, clock, items: shrooms, range: 720, name: 'CandyShrooms' }).begin(course.along(0)) : null };
}
