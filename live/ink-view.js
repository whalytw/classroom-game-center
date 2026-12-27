/* 學生端：把收到的筆跡畫出來。只有最後一筆變長時，前面的不重畫 */
import { Ink } from './ink.js?v=lv1';
import { unpackHead, unpackPts } from './codec.js?v=lv1';
export class InkView {
  constructor(canvas) { this.ink = new Ink(canvas); canvas.style.pointerEvents = 'none'; this.have = new Map(); this.sig = ''; }
  show(s) {
    const ids = Object.keys(s || {}).filter(k => s[k]?.h).sort((a, b) => a.slice(1) - b.slice(1)), next = new Map(), changed = [];
    for (const id of ids) { const v = s[id], raw = []; for (let i = 0; typeof v['p' + i] === 'string'; i++) raw.push(v['p' + i]); const key = v.h + raw.map(r => r.length).join() + (raw[0] || '').slice(0, 24), old = this.have.get(id); if (old?.key === key) next.set(id, old); else { next.set(id, { key, st: { ...unpackHead(v.h), pts: raw.flatMap(unpackPts) } }); changed.push(id); } }
    const old = [...this.have.keys()], last = ids.at(-1), I = this.ink, st = i => next.get(i).st, base = ids.slice(0, -1), oldBase = old.slice(0, -1); this.have = next;
    /* 前面幾筆都沒變、只是最後一筆長大或多一筆 → 只補畫 */
    const same = oldBase.every((k, i) => base[i] === k && !changed.includes(k)), grow = same && base.length >= oldBase.length && base.slice(oldBase.length).every(k => k === old.at(-1) || changed.includes(k)) && (base.length === oldBase.length ? ids.length >= old.length : base[oldBase.length] === old.at(-1));
    I.page = { strokes: base.map(st), redo: [] }; I.live.clear(); if (last) I.live.set(0, st(last));
    if (grow && I.w) { for (const k of base.slice(oldBase.length)) I.drawStroke(st(k), I.b); I.paint(); } else I.redraw();
  }
}
