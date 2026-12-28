/* 存檔：能力、經驗、金幣、羽毛、秘密、走過的地圖、出題範圍。這一階段存在這台平板；之後接上班級密碼，就跟著學生走 */
import { hero, maxHp } from './ch-combat.js?v=ch3';
import { NOS } from './ch-map.js?v=ch3';
const KEY = 'ch.save', num = (v, d, a, b) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
export const fresh = () => ({ v: 1, s: hero(), feather: [], wing: false, secret: [], been: [], trail: [], q: 0, ok: 0, book: '', topics: [] });
export function tidy(o) {
  const d = fresh(); if (!o || o.v !== 1) return d; const s = o.s || {}, list = l => Array.isArray(l) ? [...new Set(l.filter(n => NOS.includes(n)))] : [];
  d.s.lv = Math.floor(num(s.lv, 1, 1, 50)); d.s.xp = num(s.xp, 0, 0, 1e5); d.s.free = num(s.free, 0, 0, 1e6); d.s.coin = num(s.coin, 0, 0, 1e6); d.s.fruit = Math.floor(num(s.fruit, 0, 0, 99)); for (const k of ['pow', 'agi', 'int', 'vit']) { d.s[k] = Math.floor(num(s[k], 5, 5, 200)); d.s.n[k] = Math.floor(num(s.n?.[k], 0, 0, 195)); } d.s.hp = maxHp(d.s);
  d.feather = list(o.feather); d.secret = list(o.secret); d.been = list(o.been); d.trail = Array.isArray(o.trail) ? o.trail.filter(n => NOS.includes(n)).slice(-6) : []; d.wing = d.feather.length >= FEATHERS || !!o.wing; d.q = num(o.q, 0, 0, 1e6); d.ok = num(o.ok, 0, 0, 1e6); d.book = String(o.book || ''); d.topics = Array.isArray(o.topics) ? o.topics.map(String).slice(0, 40) : []; if (typeof o.pet === 'string') d.pet = o.pet.slice(0, 16); return d;
}
export const FEATHERS = 3;   // 集滿幾根風之羽毛得到風之翼
export const load = () => { try { return tidy(JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); } };
let t = 0; export const save = d => { clearTimeout(t); t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* 存不進去就只在這次有效 */ } }, 300); };
export const wipe = () => { clearTimeout(t); try { localStorage.removeItem(KEY); } catch { /* 略過 */ } };
