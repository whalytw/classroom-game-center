/* 礦車競速 — 用程式堆東西的小工具：方塊、多角柱，全部併成一個幾何，一次畫完
   頂點帶顏色和一個數值 glow（車站拿來當「晚上多亮」，太空站拿來當跑馬燈的位置）。rr-stations.js、rr-space-voyage.js、rr-showroom.js 共用。 */
import * as THREE from 'three';

const C = hex => new THREE.Color(hex);
/* ---------- 小零件：方塊、多角柱，頂點帶顏色與「晚上發光」 ---------- */
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; }
  face(pts, normal, colour, glow = 0) { for (const i of pts.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) { this.p.push(...pts[i]); this.n.push(...normal); this.c.push(colour.r, colour.g, colour.b); this.g.push(glow); } }
  /* 中心 (x,z)、底 y */
  box(x, y, z, w, h, d, hex, glow = 0) {
    const c = C(hex), a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h;
    this.face([[a, y, f], [b, y, f], [b, t, f], [a, t, f]], [0, 0, 1], c, glow); this.face([[b, y, e], [a, y, e], [a, t, e], [b, t, e]], [0, 0, -1], c, glow);
    this.face([[b, y, f], [b, y, e], [b, t, e], [b, t, f]], [1, 0, 0], c, glow); this.face([[a, y, e], [a, y, f], [a, t, f], [a, t, e]], [-1, 0, 0], c, glow);
    this.face([[a, t, f], [b, t, f], [b, t, e], [a, t, e]], [0, 1, 0], c, glow); this.face([[a, y, e], [b, y, e], [b, y, f], [a, y, f]], [0, -1, 0], c, glow);
  }
  /* 直立的多角柱：r0 底半徑、r1 頂半徑 */
  tube(x, y, z, r0, r1, h, hex, n = 8, glow = 0) {
    const c = C(hex), P = (r, i, v) => [x + Math.cos(i / n * 6.2832) * r, v, z + Math.sin(i / n * 6.2832) * r];
    for (let i = 0; i < n; i++) { const m = (i + .5) / n * 6.2832; this.face([P(r0, i + 1, y), P(r0, i, y), P(r1, i, y + h), P(r1, i + 1, y + h)], [Math.cos(m), (r0 - r1) / h * .7, Math.sin(m)], c, glow); if (r1 > .001) this.face([P(r1, i + 1, y + h), P(r1, i, y + h), [x, y + h, z]], [0, 1, 0], c, glow); if (r0 > .001) this.face([P(r0, i, y), P(r0, i + 1, y), [x, y, z]], [0, -1, 0], c, glow); }
  }
  /* 在 matrix 的座標裡做零件：place(矩陣, () => { …box、tube… }) */
  place(matrix, make) {
    const from = this.p.length; make(); const v = new THREE.Vector3(), turn = new THREE.Matrix3().getNormalMatrix(matrix);
    for (let i = from; i < this.p.length; i += 3) { v.fromArray(this.p, i).applyMatrix4(matrix).toArray(this.p, i); v.fromArray(this.n, i).applyMatrix3(turn).normalize().toArray(this.n, i); }
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1)); g.computeBoundingSphere(); return g; }
}
