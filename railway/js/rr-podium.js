/* 礦車競速 — 成績頁的 3D 頒獎台
   前三名各一座台子（金、銀、銅），台上是他們的礦車和自己選的動物；台子由低到高升起、車子掉下來彈一下，
   冠軍在台上跳。名字、成績是 HTML 標籤，每一幀跟著台子正面的位置移動。
   用大螢幕 3D 場景已經載好的模型（AssetStore），另開一個小的 WebGL 畫布，只在成績頁看得到時才畫。 */
import * as THREE from 'three';
import { createStandingDriver } from '../engine/drivers.js?v=23';
import { VEHICLES } from './rr-scene.js?v=rr28';

const PLACES = [   // 名次 → 台子位置、高度、顏色
  { x: 0, h: 2.1, colour: '#e0ae1c', emissive: '#5a3d00' },
  { x: -3.3, h: 1.45, colour: '#b9c6d6', emissive: '#28323f' },
  { x: 3.3, h: 1, colour: '#c47a3c', emissive: '#3d1f08' }
];
const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const bounce = x => { x = Math.min(1, Math.max(0, x)); return x < .7 ? (x / .7) ** 2 : 1 - Math.sin((x - .7) / .3 * Math.PI) * .12; };

function numberTexture(n) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = '900 104px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,255,.92)'; g.fillText(String(n), 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Podium {
  constructor(store) {
    this.store = store;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'rh-p3d';
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const scene = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 2, .1, 200);
    scene.add(new THREE.HemisphereLight('#e8f2ff', '#3b2c18', 1.5));
    const sun = new THREE.DirectionalLight('#fff4dc', 2.4); sun.position.set(5, 12, 9); scene.add(sun);
    const rim = new THREE.DirectionalLight('#8fc7ff', 1.2); rim.position.set(-6, 5, -8); scene.add(rim);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(11, 48), new THREE.MeshStandardMaterial({ color: '#1a2942', roughness: .9 }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    this.blocks = PLACES.map((p, i) => {
      const group = new THREE.Group();
      const block = new THREE.Mesh(new THREE.BoxGeometry(2.8, p.h, 2.6), new THREE.MeshStandardMaterial({ color: p.colour, emissive: p.emissive, metalness: .55, roughness: .32 }));
      block.position.y = p.h / 2; group.add(block);
      const num = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: numberTexture(i + 1), transparent: true, depthWrite: false }));
      num.position.set(0, p.h * .55, 1.31); group.add(num);
      group.position.x = p.x;
      scene.add(group);
      return { group, h: p.h, cart: null, key: null };
    });
    this.key = ''; this.t0 = 0; this.raf = 0; this.labels = [];
    this._v = new THREE.Vector3();
  }
  /* container：頒獎台的區塊（會把畫布放在最底層）；labels：三個標籤元素，依名次 1、2、3 */
  attach(container, labels) {
    if (this.canvas.parentElement !== container) container.prepend(this.canvas);
    this.container = container; this.labels = labels;
    this.t0 = performance.now();   // 換了內容就重播升起動畫
    this.start();
  }
  /* places：依名次 [{ driver(動物 id), vehicle(0～2) }]，最多三個；沒有的名次留空台 */
  async show(places) {
    const key = places.map(p => p ? p.driver + ':' + p.vehicle : '-').join('|');
    if (key === this.key) return;
    this.key = key;
    const ids = places.filter(Boolean).map(p => p.driver).filter(Boolean);
    try { await this.store.load(ids); } catch (e) { console.warn('頒獎台模型載入失敗', e); }
    if (key !== this.key) return;
    this.blocks.forEach((b, i) => {
      if (b.cart) { b.group.remove(b.cart); b.cart = null; }
      const p = places[i];
      if (!p) return;
      try {
        const vehicle = VEHICLES[p.vehicle] || VEHICLES[i];
        const cart = this.store.get(vehicle).root.clone(true);
        if (p.driver) {
          const clip = this.store.get(p.driver).animations?.find(c => c.name === 'static');
          cart.add(createStandingDriver(this.store.get(p.driver).root, vehicle, { id: p.driver, staticClip: clip }));
        }
        cart.position.y = b.h;
        b.group.add(cart); b.cart = cart;
      } catch (e) { console.warn('頒獎台', e); }
    });
    this.t0 = performance.now();
  }
  start() { if (!this.raf) this.raf = requestAnimationFrame(t => this.frame(t)); }
  frame(now) {
    this.raf = 0;
    const box = this.container;
    if (!box || !box.isConnected || !box.offsetParent) return;   // 成績頁收起來就停
    this.raf = requestAnimationFrame(t => this.frame(t));
    const w = box.clientWidth, h = box.clientHeight;
    if (w < 10 || h < 10) return;
    const r = this.renderer;
    if (this.canvas.width !== Math.round(w * r.getPixelRatio()) || this.canvas.height !== Math.round(h * r.getPixelRatio())) {
      r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    }
    const t = (now - this.t0) / 1000;
    // 鏡頭：慢慢左右擺；畫面越窄就拉越遠，三座台子都要進畫面
    const sway = Math.sin(now / 4000) * .22, dist = Math.max(15, 9.5 / Math.min(1.6, this.camera.aspect) * 2);
    this.camera.position.set(Math.sin(sway) * dist, 4.4, Math.cos(sway) * dist);
    this.camera.lookAt(0, 2.2, 0);
    // 台子由第三名到第一名依序升起，車子掉下來彈一下，冠軍一直跳
    this.blocks.forEach((b, i) => {
      const delay = [1.1, .55, 0][i];
      const rise = ease((t - delay) / .6);
      b.group.scale.y = Math.max(.001, rise);
      b.group.visible = rise > 0;
      if (b.cart) {
        b.cart.scale.y = 1 / Math.max(.001, rise);   // 抵銷台子的縮放
        const drop = bounce((t - delay - .5) / .7);
        let y = b.h + (1 - drop) * 6;
        if (i === 0 && t > delay + 1.4) y += Math.abs(Math.sin((t - delay) * 3.2)) * .55;
        b.cart.position.y = y / Math.max(.001, rise);
        b.cart.visible = t > delay + .5;
        b.cart.rotation.y = i === 0 ? Math.sin(t * 1.4) * .35 : Math.sin(t * .9 + i) * .15;
      }
    });
    r.render(this.scene, this.camera);
    // 標籤跟著台子正面
    this.labels.forEach((el, i) => {
      const b = this.blocks[i];
      if (!el || !b) return;
      this._v.set(b.group.position.x, 0, 1.3).project(this.camera);   // 台子正面底部
      el.style.left = ((this._v.x + 1) / 2 * w) + 'px';
      el.style.top = ((1 - this._v.y) / 2 * h) + 'px';
      el.style.opacity = b.group.scale.y > .9 ? 1 : 0;
    });
  }
}
