/* 礦車競速 — 地球路段的豐富地景
   原版的樹石房子只有老師設定的「場景物件數」那麼多（預設 1000 個攤在十幾公里上，看起來很空），加多又會卡。
   這裡另外鋪一層低多邊形的樹林、灌木、花海、石頭、柵欄、電線桿，把同一塊 160 公尺方格裡的東西全部「烘」成一個模型，
   所以不管幾棵樹，每格只要畫一到兩次。樹木花草岩石是 36 種模型（rr-plants.js）：烘進方格的是遠看版，鏡頭附近的換成近看版；載不到才用這裡程式產生的。
   天上另有熱氣球（Meshy 模型，見 rr-balloons.js）、鳥群，田園有會轉的風車。
   路邊的動物是 21 種模型（rr-land-animals.js），載不到才用這裡程式產生的五種。其餘由程式產生；同一張地圖（種子）每台平板長得一樣。 */
import * as THREE from 'three';
import { randomGenerator, clamp, smoothstep } from '../engine/core.js?v=13.0.0';
import { bridgeCoordinates, riverLocation } from '../engine/route-features.js?v=13.0.0';
import { inFarm, landNoise } from '../engine/landscape-profile.js?v=13.0.0';
import { RIFT_ENTRY, RIFT_EXIT } from '../engine/rift-rules.js?v=30';
import { loadBalloons, balloonFleet, BALLOON_KINDS } from './rr-balloons.js?v=rr42';
import { simplify } from './rr-lod.js?v=rr42';
import { LAND_KINDS, loadLandAnimals, placeHerds } from './rr-land-animals.js?v=rr42';
import { PLANTS, NEAR_BIG, NEAR_SMALL, loadPlants, farProto, plantLook, PlantPool, eyeOf } from './rr-plants.js?v=rr42';

const TAU = Math.PI * 2, CELL = 160;
const rgb = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

/* ---------- 小模型：每個頂點有位置、法線、顏色、染色比例（tint：樹葉花瓣才跟著每棵的顏色變）、搖擺量 ---------- */
class Proto {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.w = []; this.i = []; }
  vert(x, y, z, nx, ny, nz, colour, tint, sway) {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.c.push(...colour); this.t.push(tint); this.w.push(sway);
    return this.t.length - 1;
  }
  /* 樹葉團：二十面體壓扁、下半部暗一點，看起來蓬蓬的 */
  blob(cx, cy, cz, rx, ry, rz, colour, tint = 1, sway = 0, rough = .12, seed = 1) {
    const g = new THREE.IcosahedronGeometry(1, 0), a = g.attributes.position, map = new Map(), id = [];
    for (let k = 0; k < a.count; k++) {
      const x = a.getX(k), y = a.getY(k), z = a.getZ(k), key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
      if (!map.has(key)) {
        const r = 1 + rough * Math.sin(map.size * 12.9 + seed * 7.1) * 1.6, shade = .62 + .38 * smoothstep(-.9, .7, y);
        map.set(key, this.vert(cx + x * rx * r, cy + y * ry * r, cz + z * rz * r, x, y + .35, z, colour.map(v => v * shade), tint, sway * (y > -.5 ? 1 : .5)));
      }
      id.push(map.get(key));
    }
    this.i.push(...id); g.dispose();
    return this;
  }
  /* 圓柱／圓錐（不畫底面） */
  tube(cx, y0, cz, r0, r1, h, sides, colour, tint = 0, sway = 0, top = null, lean = [0, 0]) {
    const base = this.t.length, up = (r0 - r1) / Math.max(.01, h);
    for (let k = 0; k <= sides; k++) {
      const a = k / sides * TAU, c = Math.cos(a), s = Math.sin(a);
      this.vert(cx + c * r0, y0, cz + s * r0, c, up, s, colour.map(v => v * .75), tint, sway * .4);
      this.vert(cx + c * r1 + lean[0], y0 + h, cz + s * r1 + lean[1], c, up, s, top || colour, tint, sway);
      if (k) { const q = base + k * 2; this.i.push(q - 2, q - 1, q, q - 1, q + 1, q); }
    }
    if (r1 > .04) {
      const m = this.vert(cx + lean[0], y0 + h, cz + lean[1], 0, 1, 0, top || colour, tint, sway);
      for (let k = 1; k <= sides; k++) this.i.push(m, base + k * 2 + 1, base + k * 2 - 1);
    }
    return this;
  }
  box(cx, cy, cz, sx, sy, sz, colour, tint = 0, sway = 0) {
    for (const [nx, ny, nz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) {
      const u = nx ? [0, 0, 1] : [1, 0, 0], v = ny ? [0, 0, 1] : [0, 1, 0], b = this.t.length;
      for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        this.vert(cx + (nx + u[0] * a + v[0] * d) * sx / 2, cy + (ny + u[1] * a + v[1] * d) * sy / 2, cz + (nz + u[2] * a + v[2] * d) * sz / 2,
          nx, ny, nz, colour.map(q => q * (ny ? 1 : .85)), tint, sway);
      }
      const flip = (u[1] * v[2] - u[2] * v[1]) * nx + (u[2] * v[0] - u[0] * v[2]) * ny + (u[0] * v[1] - u[1] * v[0]) * nz < 0;
      if (flip) this.i.push(b, b + 2, b + 1, b, b + 3, b + 2); else this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    return this;
  }
  /* 五瓣小花，微微斜著開 */
  bloom(x, y, z, size, a, colour, sway = 0) {
    const m = this.vert(x, y - size * .12, z, 0, 1, 0, rgb('#ffe27a'), .35, sway);
    for (let k = 0; k < 5; k++) {
      const u = a + k / 5 * TAU, at = (w, r, h) => this.vert(x + Math.cos(w) * size * r, y + h * size + Math.cos(w - a) * size * .25, z + Math.sin(w) * size * r, Math.cos(w) * .3, 1, Math.sin(w) * .3, colour, 1, sway);
      const l = at(u - .5, .72, .05), e = at(u, 1.05, .16), q = at(u + .5, .72, .05); this.i.push(m, e, l, m, q, e, m, l, e, m, e, q);
    }
    return this;
  }
  /* 朝上的小花瓣三角形、草葉 */
  petal(x, y, z, size, a, colour, tint, sway = 0) {
    const b = this.t.length;
    for (let k = 0; k < 3; k++) { const q = a + k / 3 * TAU; this.vert(x + Math.cos(q) * size, y + (k ? 0 : size * .35), z + Math.sin(q) * size, 0, 1, 0, colour, tint, sway); }
    this.i.push(b, b + 2, b + 1); return this;
  }
  blade(x, z, h, lean, a, w, root, tip, tint, sway) {
    const c = Math.cos(a) * w, s = Math.sin(a) * w, b = this.t.length;
    this.vert(x - c, 0, z - s, 0, 1, .2, root, tint, 0); this.vert(x + c, 0, z + s, 0, 1, .2, root, tint, 0);
    this.vert(x + lean * s * 4, h, z - lean * c * 4, 0, 1, 0, tip, tint, sway);
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 1); return this;
  }
}

const BARK = rgb('#7a5a3c'), WHITE = [1, 1, 1], STONE = rgb('#a8a296'), SNOW = rgb('#f4f8fb');
const grey = k => [k, k, k];
const dots = (n, r, seed) => Array.from({ length: n }, (_, k) => { const a = k * 2.399 + seed, d = r * Math.sqrt((k + .5) / n); return [Math.cos(a) * d, Math.sin(a) * d]; });
function protos() {
  const P = {};
  const make = (id, f) => { const p = new Proto(); f(p); P[id] = p; };
  /* 樹 */
  make('round', p => p.tube(0, 0, 0, .34, .2, 2.6, 5, BARK).blob(0, 4.1, 0, 2.2, 1.9, 2.2, WHITE, 1, .5, .12, 1)
    .blob(1.1, 3.2, .7, 1.4, 1.2, 1.4, grey(.9), 1, .3, .12, 2).blob(-.9, 3.4, -.8, 1.5, 1.2, 1.3, grey(.95), 1, .3, .12, 3));
  make('bushy', p => p.tube(0, 0, 0, .42, .26, 2, 5, BARK).blob(0, 3.5, 0, 2.8, 1.9, 2.6, grey(.94), 1, .4, .16, 4).blob(-.4, 5, .3, 1.7, 1.3, 1.7, WHITE, 1, .6, .12, 5));
  make('poplar', p => p.tube(0, 0, 0, .24, .18, 1.6, 5, BARK).blob(0, 4.6, 0, 1.05, 3.5, 1.05, WHITE, 1, .8, .08, 6));
  make('pine', p => { p.tube(0, 0, 0, .3, .2, 1.5, 5, BARK); for (const [y, r, h] of [[1.1, 2, 2.6], [2.7, 1.55, 2.3], [4.2, 1.05, 2.3]]) p.tube(0, y, 0, r, 0, h, 7, grey(.85), 1, y * .1, WHITE); });
  make('snowpine', p => {
    p.tube(0, 0, 0, .3, .2, 1.4, 5, BARK);
    for (const [y, r, h] of [[1, 1.9, 2.4], [2.5, 1.5, 2.2], [3.9, 1, 2.2]]) { p.tube(0, y, 0, r, 0, h, 7, grey(.8), 1, y * .08); p.tube(0, y + h * .4, 0, r * .68, 0, h * .66, 7, SNOW, 0, y * .08); }
  });
  make('cactus', p => p.tube(0, 0, 0, .36, .33, 3.2, 6, WHITE, 1).tube(.75, 1.2, 0, .2, .2, 1.3, 5, WHITE, 1).tube(.42, 1.15, 0, .2, .2, .22, 5, WHITE, 1, 0, null, [.3, 0])
    .tube(-.72, 1.7, 0, .2, .2, 1, 5, WHITE, 1).tube(-.4, 1.62, 0, .2, .2, .22, 5, WHITE, 1, 0, null, [-.3, 0]).petal(0, 3.3, 0, .3, 0, rgb('#ff6fa8'), 0));
  make('palm', p => {
    p.tube(0, 0, 0, .26, .18, 4.6, 5, rgb('#a07a4e'), 0, 0, null, [.7, 0]);
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * TAU, c = Math.cos(a), s = Math.sin(a), b = p.t.length;
      p.vert(.7, 4.7, 0, 0, 1, 0, grey(.8), 1, .4); p.vert(.7 + c * 1.3 - s * .4, 5.1, s * 1.3 + c * .4, 0, 1, 0, WHITE, 1, .6);
      p.vert(.7 + c * 1.3 + s * .4, 5.1, s * 1.3 - c * .4, 0, 1, 0, WHITE, 1, .6); p.vert(.7 + c * 2.7, 4.1, s * 2.7, 0, 1, 0, WHITE, 1, .9);
      p.i.push(b, b + 1, b + 2, b, b + 2, b + 1, b + 1, b + 3, b + 2, b + 1, b + 2, b + 3);
    }
  });
  make('snag', p => { const c = rgb('#4b423c'); p.tube(0, 0, 0, .34, .1, 3.8, 5, c, 0, 0, null, [.4, .1]).tube(.12, 1.6, 0, .14, .03, 1.7, 4, c, 0, 0, null, [1.2, .3]).tube(.18, 2.2, 0, .12, .03, 1.3, 4, c, 0, 0, null, [-1, -.4]); });
  /* 花草石頭 */
  make('shrub', p => p.blob(0, .5, 0, .95, .7, .9, WHITE, 1, .1, .16, 7).blob(.8, .35, .35, .6, .5, .6, grey(.9), 1, .1, .16, 8));
  make('berry', p => { p.blob(0, .55, 0, 1, .75, 1, rgb('#6f9a4a'), 0, .1, .14, 9); for (const [x, z] of dots(7, .85, .4)) p.petal(x, 1.18 - (x * x + z * z) * .55, z, .17, x * 9, WHITE, 1); });
  make('flowers', p => { for (const [x, z] of dots(9, 1.35, 1)) { p.blade(x, z, .42, .3, x * 5, .07, rgb('#5f8a3e'), rgb('#7fa650'), 0, .15); p.bloom(x + .06, .43 + x * .06, z, .2, z * 7, WHITE, .15); } });
  make('tuft', p => { for (const [x, z] of dots(6, .5, 2)) p.blade(x, z, .75 + (x + z) * .2, .5, x * 8, .1, grey(.7), WHITE, 1, .3); });
  make('reed', p => {
    for (const [x, z] of dots(8, .7, 3)) p.blade(x, z, 1.9 + x * .4, .25, z * 8, .07, grey(.55), WHITE, 1, .6);
    p.tube(.2, 1.3, .1, .07, .07, .45, 4, rgb('#7c5230')).tube(-.3, 1.5, -.2, .07, .07, .45, 4, rgb('#7c5230'));
  });
  make('rock', p => p.blob(0, .35, 0, 1.1, .75, .9, STONE, .6, 0, .3, 10));
  make('boulder', p => p.blob(0, .8, 0, 2, 1.5, 1.7, STONE, .6, 0, .28, 11).blob(1.8, .35, .6, .8, .6, .8, STONE, .6, 0, .3, 12));
  make('snowrock', p => p.blob(0, .5, 0, 1.4, .95, 1.2, STONE, .4, 0, .26, 13).blob(0, .98, 0, 1.15, .62, 1, SNOW, 0, 0, .15, 14));
  make('drift', p => p.blob(0, .05, 0, 2.6, .6, 1.8, SNOW, 0, 0, .1, 15));
  make('ember', p => p.blob(0, .3, 0, 1.1, .6, 1, rgb('#4c4744'), 0, 0, .3, 16).tube(.1, .3, 0, .4, 0, 1.6, 5, rgb('#ff8a3c'), 0, 0, rgb('#ffd36b'), [.2, 0])
    .tube(-.5, .2, .3, .26, 0, .95, 5, rgb('#ff6a3c'), 0, 0, rgb('#ffc04d'), [-.2, .1]));
  /* 這三種只當模型的遠看版（或載不到時的備用） */
  make('sunflower', p => { for (const [x, z, h] of [[0, 0, 2.05], [.8, .35, 1.8], [-.7, .5, 1.65]]) p.tube(x, 0, z, .05, .04, h, 3, rgb('#6d9a45'), 0, .2).blade(x, z, h * .6, .5, x * 5, .16, rgb('#6d9a45'), rgb('#7fb04e'), 0, .2).blob(x, h, z + .1, .32, .32, .09, rgb('#ffc928'), 0, .3, .04, 30).blob(x, h, z + .17, .15, .15, .07, rgb('#6b4423'), 0, .3, .02, 31); });
  make('pumpkins', p => { p.blob(0, .02, 0, 1.6, .13, 1.2, rgb('#7a5233'), 0, 0, .08, 32); for (const [x, z, s] of [[0, 0, .42], [.85, .3, .26], [-.7, .45, .28], [-.9, -.4, .2], [.5, -.6, .24]]) p.blob(x, .1 + s * .7, z, s, s * .76, s, rgb('#ee8a2c'), 0, 0, .05, 33); });
  make('toadstool', p => { p.blob(0, .02, 0, .75, .08, .66, rgb('#5f9a48'), 0, 0, .08, 34); for (const [x, z, h, s] of [[-.12, 0, .55, .36], [.4, .14, .4, .27], [.05, .36, .26, .19], [-.42, .28, .22, .17]]) p.tube(x, .04, z, s * .3, s * .22, h, 4, rgb('#f4ece0')).blob(x, h + .06, z, s, s * .55, s, rgb('#e2503f'), 0, 0, .04, 35); });
  /* 人造物 */
  make('hay', p => {
    const b = p.t.length, n = 9;
    for (let k = 0; k <= n; k++) {
      const a = k / n * TAU, y = .72 + Math.sin(a) * .72, z = Math.cos(a) * .72, c = rgb('#e0bd62').map(v => v * (.75 + .25 * Math.sin(a)));
      p.vert(-.65, y, z, 0, Math.sin(a), Math.cos(a), c, 0, 0); p.vert(.65, y, z, 0, Math.sin(a), Math.cos(a), c, 0, 0);
      if (k) { const q = b + k * 2; p.i.push(q - 2, q - 1, q, q - 1, q + 1, q, q - 2, q, q - 1, q - 1, q, q + 1); }
    }
    for (const s of [-.65, .65]) { const m = p.vert(s, .72, 0, s, 0, 0, rgb('#c99f45'), 0, 0); for (let k = 0; k < n; k++) { const q = b + k * 2 + (s > 0 ? 1 : 0); p.i.push(m, q, q + 2, m, q + 2, q); } }
  });
  make('fence', p => p.box(0, .55, -2, .14, 1.1, .14, rgb('#b08a5c')).box(0, .5, 0, .06, .13, 4, rgb('#c9a271')).box(0, .88, 0, .06, .13, 4, rgb('#c9a271')));
  make('pole', p => p.tube(0, 0, 0, .15, .11, 6.4, 5, rgb('#8a6b4b')).box(0, 5.7, 0, 1.9, .14, .14, rgb('#7a5c3f')).box(.8, 5.86, 0, .1, .2, .1, rgb('#dfe9ee')).box(-.8, 5.86, 0, .1, .2, .1, rgb('#dfe9ee')));
  make('tower', p => p.tube(0, 0, 0, 2.6, 1.6, 9, 8, rgb('#f1e7d3'), 0, 0, rgb('#fff8ea')).tube(0, 9, 0, 2, 0, 2.4, 8, rgb('#c0573f'))
    .box(0, 1, 2.35, 1.1, 2, .3, rgb('#7a4f33')).box(0, 5, 1.95, .7, .9, .3, rgb('#5a86a8')).tube(0, 8, 1.4, .3, .3, .5, 5, rgb('#7a4f33')));
  /* 動物（模型沒載到時的備用） */
  const legs = (p, x, z, h, w, c) => { for (const a of [-1, 1]) for (const b of [-1, 1]) p.box(a * x, h / 2, b * z, w, h, w, c); };
  make('sheep', p => { legs(p, .2, .34, .5, .11, rgb('#4a4038')); p.blob(0, .82, 0, .48, .44, .72, rgb('#fbf6ea'), 0, 0, .1, 17).blob(0, .98, .82, .2, .24, .28, rgb('#4a4038'), 0, .25, .05, 18); });
  make('cow', p => {
    legs(p, .28, .62, .75, .17, rgb('#efe6da')); const spot = rgb('#3e342e');
    p.box(0, 1.12, 0, .8, .82, 1.75, WHITE, 1).box(.2, 1.3, -.35, .5, .5, .55, spot).box(-.22, 1.2, .4, .45, .55, .5, spot)
      .box(0, 1.42, 1.14, .46, .5, .62, WHITE, 1, .25).box(0, 1.3, 1.5, .4, .28, .14, rgb('#e8a99a'), 0, .25).box(0, 1.76, 1.05, .8, .08, .08, rgb('#d8c9a8'), 0, .25);
  });
  make('deer', p => {
    const c = rgb('#b27a48'), h = rgb('#e3d2b0'); legs(p, .16, .4, .85, .09, rgb('#8a5c36'));
    p.blob(0, 1.08, 0, .32, .34, .68, c, 0, 0, .06, 19).tube(0, 1.15, .52, .14, .1, .62, 5, c, 0, .3, null, [0, .22]).blob(0, 1.85, .86, .13, .15, .26, c, 0, .4, .04, 20)
      .tube(.08, 1.9, .74, .04, .02, .5, 3, h, 0, .4, null, [.22, -.1]).tube(-.08, 1.9, .74, .04, .02, .5, 3, h, 0, .4, null, [-.22, -.1]);
  });
  make('camel', p => {
    const c = rgb('#d3a86c'), d = rgb('#c1965c'); legs(p, .24, .6, 1.25, .16, d);
    p.blob(0, 1.6, 0, .5, .5, 1.05, c, 0, 0, .06, 21).blob(0, 2.15, -.1, .32, .45, .42, d, 0, 0, .06, 22).tube(0, 1.55, .9, .2, .15, 1.1, 5, c, 0, .3, null, [0, .55]).blob(0, 2.75, 1.65, .2, .2, .4, c, 0, .4, .05, 23);
  });
  make('penguin', p => p.blob(0, .55, 0, .32, .55, .3, rgb('#2d3543'), 0, .2, .02, 24).blob(0, .5, .1, .24, .44, .24, rgb('#fbfbf6'), 0, .2, .02, 25)
    .blob(0, 1.12, 0, .22, .22, .22, rgb('#2d3543'), 0, .35, .02, 26).tube(0, 1.05, .2, .08, 0, .2, 4, rgb('#ffae3d'), 0, .35, null, [0, .18]));
  return P;
}

/* 每種地形長什麼：trees／low 是 [模型, 權重, 顏色…]，woods＝樹林覆蓋率，animals＝動物 */
/* 大寫開頭的是模型（rr-plants.js），顏色是乘在模型原色上的深淺變化；小寫開頭的由程式產生 */
const GREEN = ['#5f9a3c', '#6fae45', '#4f8a3a', '#83b84e'], FLOWER = ['#ff5f8a', '#ffd23c', '#ff8a3c', '#b06bff', '#ffffff', '#4aa8ff', '#ff4d4d'];
const LEAF = ['#ffffff', '#e9f4cf', '#dcebd6', '#fff3c4'], FIR = ['#ffffff', '#dfeedd', '#e8f6c8'], GLOW = ['#ffffff', '#ffe9cf', '#ffdcd0'], PLAIN = ['#ffffff', '#f3ece4', '#fff6e6'];
const SAND = ['#f3cfa4', '#eabf92'], ASH = ['#8d8580', '#a3968c'];
const LAND = {
  Forest: { woods: .72, animals: ['RedDeer', 'Deer', 'Bear', 'Fox', 'Moose', 'Wolf'],
    trees: [['Oak', 4, ...LEAF], ['Pine', 2.5, ...FIR], ['Spruce', 2.2, ...FIR], ['Birch', 1.2, ...LEAF], ['Autumn', .7, ...GLOW], ['Maple', .5, ...PLAIN]],
    low: [['Bush', 3, ...LEAF], ['Berry', 1.5, ...PLAIN], ['flowers', 1.6, ...FLOWER], ['Toadstool', .7], ['MossLog', .3], ['Grass', 2, ...LEAF], ['Stones', .8, ...PLAIN]] },
  Hills: { woods: .42, animals: ['Sheep', 'Deer', 'Sheep', 'Fox'],
    trees: [['Oak', 2, ...LEAF], ['Pine', 3, ...FIR], ['Spruce', 1, ...FIR], ['Autumn', 1.2, ...GLOW], ['Maple', .8, ...PLAIN]],
    low: [['Bush', 2.6, ...LEAF], ['flowers', 2, ...FLOWER], ['Lavender', 1.2], ['Poppy', .9], ['Daisy', .9], ['Grass', 2, ...LEAF], ['Stones', 1.4, ...PLAIN], ['Boulder', .5, ...PLAIN], ['GoldOre', .14], ['CopperOre', .14]] },
  Pastoral: { woods: .34, animals: ['Cow', 'Sheep', 'Horse', 'Pig', 'Donkey', 'Chicken', 'Cow'],
    trees: [['Oak', 3, ...LEAF], ['Cypress', 1.5, ...FIR], ['Birch', 1, ...LEAF], ['Autumn', .4, ...GLOW]],
    low: [['flowers', 2.4, ...FLOWER], ['Tulip', 2], ['Daisy', 1.3], ['Poppy', .8], ['Sunflower', 1.1], ['Bush', 2, ...LEAF], ['Grass', 2, ...LEAF], ['hay', .5], ['Pumpkins', .25], ['Stones', .4, ...PLAIN]] },
  Rural: { woods: .36, animals: ['Cow', 'Sheep', 'Horse', 'Pig', 'Donkey', 'Chicken', 'Chicken'],
    trees: [['Oak', 2, ...LEAF], ['Cherry', 2, '#ffffff', '#fff0f4'], ['Autumn', 1.5, ...GLOW], ['Cypress', 1, ...FIR]],
    low: [['flowers', 2, ...FLOWER], ['Tulip', 1.4], ['Lavender', 1.4], ['Sunflower', .8], ['Bush', 2.4, ...LEAF], ['Berry', 1.4, ...PLAIN], ['hay', .5], ['Pumpkins', .4], ['Grass', 1.5, ...LEAF]] },
  Lakeside: { woods: .4, animals: ['Duck', 'Swan', 'Capybara', 'Deer', 'Duck', 'Sheep'],
    trees: [['Willow', 2.2, ...LEAF], ['Oak', 1.4, ...LEAF], ['Birch', 2, ...LEAF], ['Cherry', 1, '#ffffff', '#fff0f4']],
    low: [['Cattail', 3], ['flowers', 2.4, '#ffffff', '#7ec3ff', '#ffb3cf', '#ffe066'], ['Daisy', 1.2], ['Lavender', 1], ['Bush', 2.4, ...LEAF], ['Grass', 1, ...LEAF], ['Stones', .9, ...PLAIN]] },
  Desert: { woods: .3, animals: ['Camel'],
    trees: [['Cactus', 5, '#ffffff', '#eef5c8', '#dff0dc'], ['Palm', 1.6, ...LEAF], ['DeadTree', .5, '#fff0dc']],
    low: [['Prickly', 1.8, ...PLAIN], ['Barrel', 1.4, ...PLAIN], ['Stones', 2.6, ...SAND], ['tuft', 2.6, '#c9ae5a', '#b9a04e'], ['shrub', 1.2, '#a3a35a', '#b7a25c'], ['boulder', .8, '#e0a878', '#cf9468'], ['flowers', 1.2, '#ff7aa8', '#ffd23c'], ['GoldOre', .16, '#fff0dc'], ['CopperOre', .16, '#fff0dc']] },
  Snow: { woods: .5, animals: ['Penguin', 'Reindeer', 'PolarBear', 'Seal', 'ArcticWolf', 'Penguin'],
    trees: [['SnowPine', 6, '#ffffff', '#e8f4ff', '#f4fff6'], ['Pine', .9, '#d8ecee']],
    low: [['drift', 3], ['snowrock', 2, '#c4d2de'], ['shrub', 1.2, '#cfe0e6', '#e6f0f4'], ['Berry', .7, '#eef6ff'], ['CrystalOre', .16]] },
  Volcano: { woods: .26, animals: [],
    trees: [['DeadTree', 4, '#8c7f78', '#6f6560'], ['Autumn', .6, '#c9a08a']],
    low: [['Stones', 3, ...ASH], ['boulder', 1.5, '#6d6560', '#7d6e62'], ['LavaRock', 2], ['ember', .5], ['tuft', 1.5, '#9a8a4a', '#b0743a'], ['GoldOre', .14, '#c9bdb4'], ['CrystalOre', .14, '#d8ccd4']] }
};
/* 立在遠處的大型地標：[模型, 最小與最大縮放] */
const LANDMARKS = { Desert: [['Mesa', .85, 1.3], ['StoneArch', .9, 1.35]], Hills: [['StoneArch', .8, 1.15]], Volcano: [['StoneArch', .8, 1.2]], Snow: [['Iceberg', .9, 1.5]] };

/* 模型載不到時，用哪一種程式產生的動物代替 */
const SPARE = { Sheep: 'sheep', Pig: 'sheep', Chicken: 'penguin', Duck: 'penguin', Swan: 'penguin', Penguin: 'penguin', Capybara: 'sheep', Seal: 'sheep', RedDeer: 'deer', Deer: 'deer', Reindeer: 'deer', Moose: 'deer', Fox: 'deer', Wolf: 'deer', ArcticWolf: 'sheep', Camel: 'camel' };

function choose(rows, random) {
  let r = random() * rows.reduce((a, x) => a + x[1], 0);
  for (const x of rows) if ((r -= x[1]) <= 0) return x;
  return rows.at(-1);
}
const segDist = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
const FLAT = new Set(['flowers', 'fence', 'drift', 'tuft', 'Tulip', 'Lavender', 'Daisy', 'Poppy', 'Grass', 'Pumpkins', 'Toadstool', 'Stones']), BLOOM = new Set(['Tulip', 'Lavender', 'Daisy', 'Poppy']);   // 要貼著坡度的

/* ---------- 決定每樣東西放哪裡 ---------- */
async function plan(world, random, pause) {
  const { route, features, lake, sceneryPlan } = world, half = route.halfDepth ?? route.squareSize / 2, D = route.squareSize;
  const farms = sceneryPlan?.farms || [], paths = (sceneryPlan?.districts || []).filter(d => d.accessPath);
  const race = world.config.length * 1000;
  const portals = world.config.riftChance > 0 ? (route.turnStarts || [0]).flatMap(s => [RIFT_ENTRY, RIFT_EXIT].map(k => route.sample((s + race * k) % route.length))) : [];
  const stops = [...(world.stationPasses ?? world.stations), ...world.finishZones].map(s => [s.x, s.z, 24]).concat(portals.map(p => [p.x, p.z, 26]));
  const out = [];
  /* 可以放嗎：避開軌道、車站、終點、傳送門、湖、河、隧道、田、房子的地基與巷道。可以就回傳離軌道多遠 */
  const free = (x, z, r, clear) => {
    if (Math.abs(x) > D - 12 || Math.abs(z) > half - 12) return null;
    const near = route.nearestTo(x, z, 120);
    if (near.distance < clear + r) return null;
    for (const s of stops) if (Math.hypot(x - s[0], z - s[1]) < s[2] + r) return null;
    if (lake && world.lakeRadiusAt(x, z) < lake.radius + 2 + r) return null;
    const b = features.bridge;
    if (b) {
      const c = bridgeCoordinates(b, x, z);
      if (c.along > b.river.start - 45 && c.along < b.river.end + 45 && Math.abs(c.across) < 165) { const w = riverLocation(b, x, z); if (w.distance < w.halfWidth + 9 + r) return null; }
    }
    const t = features.tunnel;
    if (t && near.distanceAlong !== undefined && near.distance < t.halfWidth + 14 && near.distanceAlong > t.start - t.approachLength && near.distanceAlong < t.end + t.approachLength) return null;
    if (farms.some(f => inFarm(f, x, z, r + 1.5))) return null;
    for (const p of world.groundPadIndex?.get(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) || []) if (Math.hypot(x - p.x, z - p.z) < p.inner + r) return null;
    if (paths.some(d => segDist(x, z, ...d.accessPath) < 3 + r || segDist(x, z, ...d.laneEnds) < 4 + r)) return null;
    return Math.min(near.distance, 120);
  };
  const put = (id, x, z, scale, tint, o = {}) => out.push({ id, x, z, y: world.groundHeight(x, z), scale, yaw: o.yaw ?? random() * TAU, tint: tint ? rgb(tint) : WHITE, flat: FLAT.has(id), sy: o.sy ?? 1 });
  const biome = (x, z) => LAND[world.chooseBiomeAt(x, z, random)] || LAND.Forest;

  /* 0. 大型地標：約每 330 公尺找一處，離軌道遠遠的；樹會避開它 */
  const marks = [];
  for (let s = 180; s < route.length; s += 330) {
    const a = route.sample((s + random() * 160) % route.length), side = random() < .5 ? -1 : 1, off = 52 + random() * 50, dice = random(), big = random(), face = random(), x = a.x + a.nx * side * off, z = a.z + a.nz * side * off, rows = LANDMARKS[world.dominantBiomeAt(x, z)];
    if (!rows) continue;
    const [kind, lo, hi] = rows[Math.floor(dice * rows.length)], k = lo + big * (hi - lo), size = PLANTS[kind].size, wide = Math.max(size[0], size[2]) / 2 * k;
    if (free(x, z, wide, 24) === null) continue;
    const y = Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map(i => world.groundHeight(x + Math.cos(i / 8 * TAU) * wide * .8, z + Math.sin(i / 8 * TAU) * wide * .8)), world.groundHeight(x, z));
    if (!Number.isFinite(y) || world.groundHeight(x, z) - y > size[1] * k * .35) continue;   // 太陡的山坡不放
    // 石拱正面朝軌道，開過去時看得到拱洞
    marks.push({ kind, x, y: y - .1, z, s: k, ry: Math.atan2(a.x - x, a.z - z) + (face - .5) * (kind === 'StoneArch' ? .9 : TAU) }); stops.push([x, z, wide * .9]);
  }
  /* 1. 沿著軌道兩側：近處花草灌木，遠處樹林（雜訊決定哪裡密、哪裡留空地） */
  const step = Math.max(3.4, route.length / 4200);
  let n = 0;
  for (let s = 0; s < route.length; s += step) {
    if (++n % 300 === 0) { await pause(); if (world.disposed) return null; }
    const a = route.sample(s + random() * step);
    for (const side of [-1, 1]) {
      for (const [from, span, chance] of [[13, 32, .62], [40, 75, .85], [100, 120, .5]]) {
        const off = side * (from + random() * span), jog = (random() - .5) * 8, x = a.x + a.nx * off + a.tx * jog, z = a.z + a.nz * off + a.tz * jog;
        const L = biome(x, z), grove = landNoise(x / 46 + 9, z / 46 + 3) * .7 + landNoise(x / 15, z / 15) * .3, edge = .72 - L.woods * .75;
        if (random() > chance * smoothstep(edge, edge + .26, grove) + .035) continue;
        const [id, , ...tints] = choose(L.trees, random), d = free(x, z, 1.2, 11);
        if (d === null) continue;
        put(id, x, z, (.8 + random() * .75) * clamp(.62 + d / 60, .7, 1.15), tints.length ? tints[Math.floor(random() * tints.length)] : null, { sy: .88 + random() * .3 });
      }
      // 花草石頭：成片出現，同一片區域開同樣的花
      for (const [from, span, chance] of [[4.2, 7, .75], [10, 26, .8], [36, 50, .4]]) {
        const off = side * (from + random() * span), x = a.x + a.nx * off, z = a.z + a.nz * off;
        const L = biome(x, z), patch = landNoise(x / 17 + 40, z / 17 + 11);
        if (random() > chance * smoothstep(.22, .62, patch)) continue;
        const zone = randomGenerator(`${Math.floor(x / 26)}:${Math.floor(z / 26)}:${world.config.seed}`), [id, , ...tints] = choose(L.low, random() < .55 ? zone : random);
        const colour = tints.length ? tints[Math.floor((random() < .7 ? zone() : random()) * tints.length)] : null;
        const K = PLANTS[id], size = K ? Math.max(.4, Math.max(K.size[0], K.size[2]) * .42) : id === 'hay' ? 1 : .4, clear = K && K.size[1] > 1.3 ? 6 : FLAT.has(id) ? 3.4 : 5;
        if (free(x, z, size, clear) === null) continue;
        put(id, x, z, .8 + random() * .6, colour);
        if (id === 'flowers') for (let k = 0; k < 2; k++) { const u = x + (random() - .5) * 5, v = z + (random() - .5) * 5; if (free(u, v, .4, 3.4) !== null) put(id, u, v, .8 + random() * .5, colour); }
        if (BLOOM.has(id)) { const u = x + (random() - .5) * 5, v = z + (random() - .5) * 5; if (free(u, v, .9, 3.4) !== null) put(id, u, v, .8 + random() * .5, colour); }
      }
    }
  }
  /* 2. 動物群：同一地形的種類輪流出現；大隻的站遠一點，雞鴨狐狸靠近軌道 */
  const herds = [], turn = {};
  for (let s = 60; s < route.length; s += 95) {
    const at = s + random() * 60, side = random() < .5 ? -1 : 1, far = random(), dice = random(), face = random() * TAU, a = route.sample(at % route.length);
    const land = world.chooseBiomeAt(a.x + a.nx * side * 18, a.z + a.nz * side * 18, random), L = LAND[land] || LAND.Forest;
    if (!L.animals.length) continue;
    turn[land] ??= Math.floor(random() * L.animals.length);
    const kind = L.animals[turn[land] % L.animals.length], K = LAND_KINDS[kind], off = side * (K.off[0] + far * (K.off[1] - K.off[0])), x = a.x + a.nx * off, z = a.z + a.nz * off, r = K.size[2] / 2;
    if (free(x, z, r + .5, 6.5) === null) continue;
    turn[land]++;
    const count = K.n[0] + Math.floor(dice * (K.n[1] - K.n[0] + 1)), wide = K.gap * (1.1 + Math.sqrt(count) * .75), list = [];
    for (let k = 0; k < count * 5 && list.length < count; k++) {
      const c = random() * TAU, w = Math.sqrt(random()) * wide, u = x + Math.cos(c) * w, v = z + Math.sin(c) * w;
      const d = free(u, v, r, 5.5);
      if (d === null || list.some(o => Math.hypot(o.x - u, o.z - v) < K.gap)) continue;
      if (Math.abs(d - 8.6) < r + .4 && (world.biomeWeight('Pastoral', u, v) || 0) + (world.biomeWeight('Rural', u, v) || 0) > .5) continue;   // 木柵欄的位置
      list.push({ x: u, y: world.groundHeight(u, v) - .03, z: v, s: .9 + random() * .22, yaw: face + (random() - .5) * 2.6 });
    }
    if (list.length && list.every(o => Number.isFinite(o.y))) herds.push({ kind, x, z, list });
  }
  // 動物站的地方把樹、灌木、石頭拿掉（花草留著）
  const cells = new Map(), cell = v => Math.floor(v / 12);
  for (const h of herds) for (const o of h.list) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const k = `${cell(o.x) + i},${cell(o.z) + j}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push([o.x, o.z, LAND_KINDS[h.kind].size[2] / 2]); }
  const clear = out.filter(o => FLAT.has(o.id) && !['Pumpkins', 'Toadstool', 'Stones', 'drift'].includes(o.id) || !cells.get(`${cell(o.x)},${cell(o.z)}`)?.some(a => Math.hypot(o.x - a[0], o.z - a[1]) < a[2] + (SMALL.has(o.id) ? .7 : 1.6)));
  out.length = 0; for (const o of clear) out.push(o);
  /* 3. 田園、鄉村的木柵欄：一段一段貼著軌道 */
  for (let s = 0; s < route.length; s += 4) {
    if (landNoise(s / 90 + 5, 2.5) < .56) continue;
    const a = route.sample(s);
    for (const side of [-1, 1]) {
      const x = a.x + a.nx * side * 8.6, z = a.z + a.nz * side * 8.6;
      if ((world.biomeWeight('Pastoral', x, z) || 0) + (world.biomeWeight('Rural', x, z) || 0) < .55 || free(x, z, .2, 7.2) === null) continue;
      put('fence', x, z, 1, null, { yaw: a.yaw });
    }
  }
  /* 4. 電線桿與電線（電線中間微微下垂） */
  const wires = [];
  let last = null;
  for (let s = 20; s < route.length; s += 46) {
    const a = route.sample(s), x = a.x + a.nx * 6.4, z = a.z + a.nz * 6.4;
    if (free(x, z, .3, 5) === null) { last = null; continue; }
    const y = world.groundHeight(x, z);
    put('pole', x, z, 1, null, { yaw: a.yaw });
    const tips = [.8, -.8].map(k => [x + a.nx * k, y + 5.95, z + a.nz * k]);
    if (last) tips.forEach((t, k) => {
      let q = last[k];
      for (let j = 1; j <= 5; j++) { const u = j / 5, r = last[k].map((v, m) => v + (t[m] - v) * u); r[1] -= 4.4 * u * (1 - u); wires.push(...q, ...r); q = r; }
    });
    last = tips;
  }
  /* 5. 風車 */
  const mills = [];
  for (let s = 260; s < route.length && mills.length < 9; s += 620) for (let k = 0; k < 14; k++) {
    const a = route.sample(s + random() * 400), off = (random() < .5 ? -1 : 1) * (32 + random() * 45), x = a.x + a.nx * off, z = a.z + a.nz * off;
    if (['Snow', 'Volcano', 'Desert'].includes(world.dominantBiomeAt(x, z)) || free(x, z, 4, 20) === null) continue;
    const yaw = Math.atan2(a.x - x, a.z - z);
    put('tower', x, z, 1.35, null, { yaw });
    mills.push({ x: x + Math.sin(yaw) * 2.6, y: world.groundHeight(x, z) + 8.2 * 1.35, z: z + Math.cos(yaw) * 2.6, yaw, spin: .5 + random() * .4 });
    break;
  }
  return { list: out, wires, mills, herds, marks };
}

/* 遠格子用的更簡單版本。小花：近看五片花瓣（一叢 198 個三角形，佔了地景的四成），45 公尺外一朵不到三個像素，換成三角錐；
   樹：100 公尺外把 0.8 公尺以內的頂點併起來 */
const FAR_SMALL = 45, FAR_BIG = 100;
function farProtos(P) {
  const lite = new Proto(), out = { ...P }, green = [rgb('#5f8a3e'), rgb('#7fa650')];
  for (const [x, z] of dots(9, 1.35, 1)) {
    lite.blade(x, z, .42, .3, x * 5, .07, ...green, 0, .15);
    const y = .43 + x * .06, m = lite.vert(x + .06, y + .05, z, 0, 1, 0, rgb('#ffe27a'), .35, .15), b = lite.t.length;
    for (let k = 0; k < 3; k++) { const a = z * 7 + k / 3 * TAU; lite.vert(x + .06 + Math.cos(a) * .24, y - .01, z + Math.sin(a) * .24, 0, 1, 0, WHITE, 1, .15); }
    for (let k = 0; k < 3; k++) lite.i.push(m, b + (k + 1) % 3, b + k);
  }
  out.flowers = lite;
  for (const id in P) {
    const m = P[id]; if (SMALL.has(id) || m.i.length < 270) continue;
    const g = new THREE.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); set('position', m.p, 3); set('normal', m.n, 3); set('c', m.c, 3); set('t', m.t, 1); set('w', m.w, 1); g.setIndex(m.i);
    const r = simplify(g, .8), a = n => [...r.attributes[n].array]; g.dispose();
    if (r && r.index.count < m.i.length * .75) out[id] = { p: a('position'), n: a('normal'), c: a('c'), t: a('t'), w: a('w'), i: [...r.index.array] };
    r?.dispose();
  }
  return out;
}

/* ---------- 烘成一格一個模型 ---------- */
const SMALL = new Set(['shrub', 'berry', 'flowers', 'tuft', 'reed', 'rock', 'fence', 'sheep', 'penguin', ...Object.keys(PLANTS).filter(k => PLANTS[k].small)]);
/* 有近看版的植物，每個頂點記得自己站在哪裡（單位 0.25 公尺）：離鏡頭夠近時整棵縮成一點，由近看版接手 */
const SEAT = .25, FAR_SEAT = 32767;
const byte = x => Math.round(clamp(x, 0, 1) * 255);
function bake(items, P) {
  let nv = 0, ni = 0;
  for (const o of items) { nv += P[o.id].t.length; ni += P[o.id].i.length; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), seat = new Int16Array(nv * 2).fill(FAR_SEAT);
  let v = 0, q = 0;
  for (const o of items) {
    const m = P[o.id], c = Math.cos(o.yaw), s = Math.sin(o.yaw), k = o.scale, base = v;
    if (o.near) for (let i = 0; i < m.t.length; i++) { seat[(v + i) * 2] = o.near.x / SEAT; seat[(v + i) * 2 + 1] = o.near.z / SEAT; }
    for (let i = 0; i < m.t.length; i++, v++) {
      const x = m.p[i * 3] * k, y = m.p[i * 3 + 1] * k * o.sy, z = m.p[i * 3 + 2] * k, X = c * x + s * z, Z = -s * x + c * z;
      pos[v * 3] = o.x + X; pos[v * 3 + 1] = o.y + y - .06 + (o.flat ? o.gx * X + o.gz * Z : 0); pos[v * 3 + 2] = o.z + Z;
      const nx = m.n[i * 3], ny = m.n[i * 3 + 1], nz = m.n[i * 3 + 2], t = m.t[i];
      nor[v * 4] = (c * nx + s * nz) * 127; nor[v * 4 + 1] = ny * 127; nor[v * 4 + 2] = (-s * nx + c * nz) * 127;
      for (let j = 0; j < 3; j++) col[v * 4 + j] = byte(Math.sqrt(m.c[i * 3 + j] * (1 - t + t * o.tint[j])));   // 開根號存，暗部才夠細
      col[v * 4 + 3] = byte(m.w[i] * k * .5);   // 第四個分量放搖擺量
    }
    for (let i = 0; i < m.i.length; i++) idx[q++] = base + m.i[i];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('dress', new THREE.BufferAttribute(col, 4, true));
  if (items.some(o => o.near)) g.setAttribute('seat', new THREE.BufferAttribute(seat, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  return g;
}

function dressMaterial(clock, near) {   // near：最多四個鏡頭，各是 [x, z, 近看版的半徑]
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = s => {
    s.uniforms.dressTime = clock; s.uniforms.nearEye = near;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 dress; attribute vec2 seat; varying vec3 vDress; uniform float dressTime; uniform vec3 nearEye[4];')
      .replace('#include <project_vertex>', `#include <project_vertex>
        for (int i = 0; i < 4; i++) if (distance(seat * ${SEAT}, nearEye[i].xy) < nearEye[i].z) gl_Position = vec4(0., 0., -2., 1.);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vDress = dress.rgb * dress.rgb;
        float sw = dress.a * .34;
        transformed.x += sw * sin(dressTime * 1.3 + position.x * .11 + position.z * .07);
        transformed.z += sw * .7 * sin(dressTime * 1.05 + position.z * .13 + 1.7);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDress;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vDress;');
  };
  m.customProgramCacheKey = () => 'rr-dress-3';
  return m;
}

const BIRD_FLAP = 'b.y += abs(b.x) * .75 * sin(dressTime * 7. + bi * 1.9);', BIRD_SHAPE = [0, 0, .5, 0, 0, -.45, -1.3, 0, -.1, 0, 0, .5, 1.3, 0, -.1, 0, 0, -.45];
/* 一隻在原地拍翅膀的飛雁 */
export function landBird(own, clock) {
  const g = own(new THREE.BufferGeometry()), m = own(new THREE.MeshBasicMaterial({ color: '#39424d', side: THREE.DoubleSide }));
  g.setAttribute('position', new THREE.Float32BufferAttribute(BIRD_SHAPE, 3));
  m.onBeforeCompile = s => {
    s.uniforms.dressTime = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float dressTime;').replace('#include <begin_vertex>', `float bi = float(gl_InstanceID); vec3 b = position; ${BIRD_FLAP} vec3 transformed = b;`);
  };
  m.customProgramCacheKey = () => 'rr-bird-still';
  return [g, m];
}

/* ---------- 熱氣球、鳥、風車葉片（會動、數量少，用 InstancedMesh） ---------- */
function balloonGeometry() {
  const pos = [], col = [], idx = [], n = 12;
  [[-1.35, .32], [-1, .62], [-.5, .9], [0, 1], [.5, .86], [.85, .5], [1, 0]].forEach(([y, r], j) => {
    for (let k = 0; k <= n; k++) {
      const a = k / n * TAU, w = Math.floor(k / 2) % 2 ? 1 : .55;
      pos.push(Math.cos(a) * r * 5, y * 5.4 + 9, Math.sin(a) * r * 5); col.push(w, w, w);
      if (j && k) { const q = j * (n + 1) + k; idx.push(q - n - 2, q - 1, q - n - 1, q - n - 1, q - 1, q); }
    }
  });
  const b = pos.length / 3;   // 吊籃
  for (const y of [0, 1.1]) for (const [x, z] of [[-.8, -.8], [.8, -.8], [.8, .8], [-.8, .8]]) { pos.push(x, y, z); col.push(.32, .18, .08); }
  for (const [p, q, r, s] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) idx.push(b + p, b + r, b + q, b + p, b + s, b + r);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function sailGeometry() {
  const p = new Proto();
  for (let k = 0; k < 4; k++) {
    const a = k * TAU / 4, c = Math.cos(a), s = Math.sin(a);
    for (const [u0, u1, v0, v1, colour] of [[0, 7.4, -.12, .12, rgb('#8a6242')], [1.4, 7.2, .12, 1.4, rgb('#fffaf0')]]) {
      const b = p.t.length;
      for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) p.vert(c * u - s * v, s * u + c * v, 0, 0, .3, 1, colour, 0, 0);
      p.i.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [k, v] of [['position', p.p], ['normal', p.n], ['color', p.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(p.i); return g;
}
/* 九群鳥排成人字形繞圈飛，全部在顯示卡上算 */
function flocks(world, own, clock, random) {
  const n = 9, each = 9, g = own(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(BIRD_SHAPE, 3));
  const mesh = new THREE.InstancedMesh(g, own(new THREE.MeshBasicMaterial({ color: '#39424d', side: THREE.DoubleSide })), n * each), m = new THREE.Matrix4();
  for (let f = 0; f < n; f++) {
    const a = world.route.sample((f + random()) / n * world.route.length), x = a.x + a.nx * (random() - .5) * 120, z = a.z + a.nz * (random() - .5) * 120, y = Math.max(a.y, world.heightAt(x, z)) + 26 + random() * 22;
    for (let k = 0; k < each; k++) mesh.setMatrixAt(f * each + k, m.makeTranslation(x, y + (k % 3) * .7, z));
  }
  mesh.material.onBeforeCompile = s => {
    s.uniforms.dressTime = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float dressTime;').replace('#include <begin_vertex>', `
      float bi = mod(float(gl_InstanceID), 9.), fl = floor(float(gl_InstanceID) / 9.);
      float row = floor((bi + 1.) * .5), wing = mod(bi, 2.) * 2. - 1., dir = mod(fl, 2.) * 2. - 1., rad = 46. + 9. * mod(fl, 4.);
      float ang = dir * (dressTime * .16 - row * 2.6 / rad) + fl * 2.1;
      vec3 b = position; ${BIRD_FLAP}
      float yaw = -ang + (dir > 0. ? 0. : 3.14159), cy = cos(yaw), sy = sin(yaw);
      vec3 transformed = vec3(cy * b.x + sy * b.z, b.y, -sy * b.x + cy * b.z) + vec3(cos(ang), 0., sin(ang)) * (rad + wing * row * 2.2);`);
  };
  mesh.frustumCulled = false; mesh.name = 'Birds';
  return mesh;
}

/* 地面換成比較省的材質（地面佔畫面最大，原本每個像素都要算反光和環境貼圖），
   順便把顏色調飽和一點、加上大片深淺變化（原版偏白）。草地花紋沿用原版的 */
function richGround(world, own) {
  const tiles = new Set((world.terrainGrid?.tiles || []).map(t => t.geometry)), meshes = world.group.children.filter(o => tiles.has(o.geometry));
  if (!meshes.length) return;
  const before = meshes[0].material.onBeforeCompile, m = own(new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.onBeforeCompile = (s, r) => {
    before(s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <alphamap_fragment>', `
      float richLuma = dot(diffuseColor.rgb, vec3(.3, .59, .11));
      float richPatch = landNoise(vLandXZ / 61.0) * .65 + broadPatch * .35;
      diffuseColor.rgb = max(vec3(0.), mix(vec3(richLuma), diffuseColor.rgb, 1.5)) * mix(.74, 1.02, richPatch);
      #include <alphamap_fragment>`);
  };
  m.customProgramCacheKey = () => 'rr-ground-1';
  for (const o of meshes) o.material = m;
}

/* 鋪好賽道後呼叫。world.dressing.update(秒)、visibility(鏡頭, 細緻度) 由 rr-scene.js 每幀呼叫 */
export async function dressLandscape(world, pause = () => new Promise(r => setTimeout(r, 0))) {
  if (!world.terrainGrid) return;
  const clock = { value: 0 }, random = randomGenerator(world.config.seed + ':dress'), P = protos();
  const own = o => { (o.isMaterial ? world.ownedMaterials : world.ownedGeometry).push(o); return o; };
  richGround(world, own);
  const planned = await plan(world, random, pause);
  if (!planned) return;
  // 樹木花草的模型：進場景時就開始下載；等太久就先用程式產生的
  const plants = await Promise.race([loadPlants(world.store), new Promise(r => setTimeout(r, 9000, null))]), eyes4 = () => ({ value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, -1)) }), near = { big: eyes4(), small: eyes4() }, close = [];
  if (world.disposed) return;
  if (plants) for (const kind of Object.keys(PLANTS)) if (!PLANTS[kind].pack) { const p = farProto(plants, kind); if (p) P[kind] = p; }
  const { list, wires, mills, herds, marks } = planned, height = (x, z) => world.groundHeight(x, z), bins = new Map();
  for (const o of list) {
    if (!Number.isFinite(o.y)) continue;
    if (o.flat) { o.gx = (height(o.x + .8, o.z) - height(o.x - .8, o.z)) / 1.6 || 0; o.gz = (height(o.x, o.z + .8) - height(o.x, o.z - .8)) / 1.6 || 0; }
    const key = Math.floor(o.x / CELL) + ',' + Math.floor(o.z / CELL), K = PLANTS[o.id], small = SMALL.has(o.id);
    if (K) {
      if (plants) { o.near = { kind: o.id, x: Math.round(o.x / SEAT) * SEAT, z: Math.round(o.z / SEAT) * SEAT }; close.push({ kind: o.id, x: o.x, y: o.y - .06, z: o.z, ry: o.yaw, s: o.scale, sy: o.sy, gx: o.flat ? o.gx : 0, gz: o.flat ? o.gz : 0, tint: o.tint, seat: o.near }); }
      if (!P[o.id]) { const [id, k, c] = K.stand, w = rgb(c); o.id = id; o.scale *= k; o.tint = o.tint.map((v, i) => v * w[i]); }   // 遠看用程式產生的
    }
    if (!bins.has(key)) bins.set(key, [[], []]);
    bins.get(key)[small ? 1 : 0].push(o);
  }
  const mat = own(dressMaterial(clock, near.big)), lowMat = own(dressMaterial(clock, near.small)), plainMat = own(dressMaterial(clock, { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, -1)) })), PF = farProtos(P), cells = [], swaps = [];
  const pool = close.length ? new PlantPool({ parent: world.group, own, model: plants, clock, items: close, name: 'Plants' }) : null;
  if (plants) for (const k of marks) {
    const look = plantLook(plants, k.kind, own, clock); if (!look) continue;
    const m = new THREE.Mesh(...look); m.name = 'landmark:' + k.kind; m.position.set(k.x, k.y, k.z); m.rotation.y = k.ry; m.scale.setScalar(k.s); m.castShadow = true;
    world.group.add(m); m.updateMatrixWorld(true); world.cullGroups.push({ group: m, x: k.x, z: k.z, radius: 24, kind: 'dress' });
  }
  // 路邊的動物：模型晚到就晚一點出現；真的載不到才用程式產生的
  let animals = null;
  const arrive = loadLandAnimals(world.store).then(model => {
    if (world.disposed) return;
    if (model) { animals = placeHerds(world, model, herds, own, clock); return; }
    for (const h of herds) {
      const m = new THREE.Mesh(own(bake(h.list.map(o => ({ id: SPARE[h.kind] || 'cow', x: o.x, y: o.y + .06, z: o.z, yaw: o.yaw, scale: o.s * 1.25, sy: 1, tint: rgb('#f6efe4') })), P)), mat); m.name = 'herd:' + h.kind;
      world.group.add(m); m.updateMatrixWorld(true); world.cullGroups.push({ group: m, x: h.x, z: h.z, radius: 14, kind: 'dress' });
    }
  }).catch(e => console.warn('路邊動物沒有放好', e));
  let n = 0;
  for (const [key, [big, small]] of bins) {
    const [cx, cz] = key.split(',').map(v => (Number(v) + .5) * CELL), group = new THREE.Group(); group.name = 'dress:' + key;
    const mesh = (items, mat, from) => {
      if (!items.length) return null;
      const g = own(bake(items, P)), m = new THREE.Mesh(g, g.attributes.seat ? mat : plainMat), lite = items.some(o => PF[o.id] !== P[o.id]) ? own(bake(items, PF)) : null; group.add(m);
      if (lite) swaps.push({ m, near: g, far: lite, from, box: g.boundingBox || (g.computeBoundingBox(), g.boundingBox), is: false });
      return m;
    };
    const a = mesh(big, mat, FAR_BIG), quarters = small.reduce((n, o) => n + P[o.id].i.length, 0) > 45000 ? [[], [], [], []] : [small];   // 花海的格子特別重：切成四塊，只有身邊那塊用細的
    if (quarters.length > 1) for (const o of small) quarters[(o.x > cx ? 1 : 0) + (o.z > cz ? 2 : 0)].push(o);
    const b = quarters.map(list => mesh(list, lowMat, FAR_SMALL)).filter(Boolean);
    if (a) a.castShadow = true;
    world.group.add(group); world.cullGroups.push({ group, x: cx, z: cz, radius: CELL * .75, kind: 'dress' });
    cells.push({ x: cx, z: cz, small: b });
    if (++n % 12 === 0) { await pause(); if (world.disposed) return; }
  }
  if (wires.length) {
    const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    const line = new THREE.LineSegments(g, own(new THREE.LineBasicMaterial({ color: '#4c4a48' }))); line.name = 'Wires'; line.frustumCulled = false; world.group.add(line);
  }
  world.group.add(flocks(world, own, clock, random));
  await Promise.race([arrive, new Promise(r => setTimeout(r, 2500))]);
  // 六款熱氣球（Meshy 模型，見 rr-balloons.js）輪流出現，第一顆在起點前方；模型還沒載好就用程式產生的
  const balloonModel = await Promise.race([loadBalloons(world.store), new Promise(r => setTimeout(r, 1500, null))]);
  const nb = clamp(Math.round(world.route.length / 1100), balloonModel ? 6 : 4, 12), sky = [], COL = ['#ff5a5a', '#ffb52e', '#4aa8ff', '#66cc66', '#c06bff', '#ff7ab8'];
  const balloons = balloonModel ? null : new THREE.InstancedMesh(own(balloonGeometry()), own(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), nb);
  for (let k = 0; k < nb; k++) {
    const a = world.route.sample((k ? (k + .3 + random() * .4) / nb * world.route.length : ((world.carts[0]?.departure || 0) + 170) % world.route.length)), off = (random() < .5 ? -1 : 1) * (50 + random() * 80), x = a.x + a.nx * off, z = a.z + a.nz * off;
    sky.push({ x, z, y: Math.max(a.y, world.heightAt(x, z)) + 26 + random() * 26, s: 1 + random() * .5, p: random() * TAU });
    balloons?.setColorAt(k, new THREE.Color(COL[k % COL.length]));
  }
  const fleet = balloonModel ? balloonFleet(world.group, balloonModel, sky.map((b, k) => ({ ...b, kind: BALLOON_KINDS[k % 6], s: b.s * .95, ry: b.p, drift: 9 }))) : null;
  if (balloons) { balloons.frustumCulled = false; balloons.name = 'Balloons'; world.group.add(balloons); }
  const sails = mills.length ? new THREE.InstancedMesh(own(sailGeometry()), own(new THREE.MeshLambertMaterial({ vertexColors: true })), mills.length) : null;
  if (sails) { sails.frustumCulled = false; sails.name = 'Sails'; world.group.add(sails); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  const place = (mesh, k, x, y, z, yaw, roll, s) => mesh.setMatrixAt(k, m4.compose(pv.set(x, y, z), q.setFromEuler(e.set(0, yaw, roll)), sv.setScalar(s)));
  /* 鏡頭附近的植物換成近看版（烘好的遠看版同時縮掉） */
  const nearPlants = (eyes, detail) => {
    if (!pool) return; const k = clamp(detail, .5, 1.2);
    for (const e of eyes) { e.cx = e.x + e.dx * 10 * k; e.cz = e.z + e.dz * 10 * k; }
    for (let i = 0; i < 4; i++) { const e = eyes[i]; near.big.value[i].set(e?.cx ?? 0, e?.cz ?? 0, e ? NEAR_BIG * k : -1); near.small.value[i].set(e?.cx ?? 0, e?.cz ?? 0, e ? NEAR_SMALL * k : -1); }
    pool.arrange(eyes, k);
  };
  world.dressing = {
    count: list.length, herds, marks, poles: list.filter(o => o.id === 'pole' && Number.isFinite(o.y)).map(o => ({ x: o.x, y: o.y, z: o.z, yaw: o.yaw })), plants: pool, get animals() { return animals; },
    update(t) {
      clock.value = t;
      fleet?.update(t);
      if (balloons) sky.forEach((b, k) => place(balloons, k, b.x + Math.sin(t * .05 + b.p) * 9, b.y + Math.sin(t * .23 + b.p) * 3, b.z + Math.cos(t * .04 + b.p) * 9, t * .08 + b.p, 0, b.s));
      if (balloons) balloons.instanceMatrix.needsUpdate = true;
      mills.forEach((w, k) => place(sails, k, w.x, w.y, w.z, w.yaw, t * w.spin, 1.15));
      if (sails) sails.instanceMatrix.needsUpdate = true;
    },
    /* 分割畫面：每格呼叫一次，所有小畫面共用同一批近看版；鏡頭移動或轉動夠多才重排。超過四個小畫面時看不出差別，全部用遠看版 */
    split(cameras, detail = 1) {
      const eyes = cameras.length > 4 ? [] : cameras.map(eyeOf), L = this.eyes;
      if (L && L.length === eyes.length && eyes.every((e, i) => Math.hypot(e.x - L[i].x, e.z - L[i].z) < 3 && e.dx * L[i].dx + e.dz * L[i].dz > .97)) return;
      this.eyes = eyes; nearPlants(eyes, detail);
    },
    /* 小東西（花草、灌木、羊）只畫近的格子 */
    visibility(camera, detail = 1, views = 1) {
      animals?.visibility(camera, detail);
      if (views === 1) nearPlants([eyeOf(camera)], detail);
      const far = 175 * detail + CELL * .55, { x: ex, z: ez } = camera.position;
      for (const w of swaps) {
        const b = w.box, d = Math.hypot(Math.max(b.min.x - ex, 0, ex - b.max.x), Math.max(b.min.z - ez, 0, ez - b.max.z)), is = detail < .55 || d > w.from * clamp(detail, .7, 1.1) - (w.is ? 4 : 0);   // 畫質降到第三級以下：腳邊也用簡化版
        if (is !== w.is) { w.is = is; w.m.geometry = is ? w.far : w.near; }
      }
      for (const c of cells) for (const m of c.small) m.visible = Math.hypot(camera.position.x - c.x, camera.position.z - c.z) < far;
    }
  };
  world.dressing.update(0);
}

/* 不會動的東西算好位置後就不必每幀重算（兩千多個物件，平板很有感） */
export function freezeStatic(world) {
  for (const { group } of world.cullGroups) {
    if (group.userData.frozen) continue;
    group.updateMatrixWorld(true); group.userData.frozen = true;
    group.updateMatrixWorld = () => {};
  }
}
