/* 礦車競速 — 聲景：把 3D 場景現在的狀況（車速、彎道、隧道、地景、車站…）變成聲音
   平板：自己那台車的行進聲＋所在地景的環境聲。大螢幕：只在特寫時小聲放那台車的行進聲（平常放音樂）。 */
import { sfx } from './rr-audio.js?v=rr41';
import { ambience, muffleAmbience, warmCrowd } from './rr-ambience.js?v=rr41';
import { CartSound } from './rr-cart-sound.js?v=rr41';

export class Soundscape {
  /* level：行進聲大小；places：要不要放環境聲 */
  constructor(scene, { level = 1, places = true } = {}) {
    this.scene = scene; this.cart = new CartSound(level); this.places = places;
    this.check = 0; this.place = null; this.rung = null; this.lastLand = 0;
  }
  /* i：聽哪一條車道（null＝安靜）；on：比賽正在跑；ride：要不要行進聲 */
  update(dt, i, on, ride = true) {
    const s = this.scene, lane = i === null ? null : s.lanes?.[i], world = s.world;
    if (!lane?.present || !world || !on) {
      this.cart.update(dt, { on: false });
      if (this.places && this.place) { this.place = null; ambience(null); }
      this.rung = null; this.wasPlaying = false;
      return;
    }
    if (!this.wasPlaying) { this.wasPlaying = true; warmCrowd(); this.check = 0; }
    const m = lane.motion, theme = lane.riftTrack ? lane.riftTheme || 'space' : null, k = s.timeScale(lane);
    const at = theme ? null : world.structureAt(m.distance, 0, lane.rig), tunnel = theme ? 0 : world.tunnelFactor(m.distance, lane.rig);
    this.cart.update(dt, { on: ride, speed: (lane.speed || 0) * Math.min(1, k), distance: m.distance, curve: lane.ride?.curve || 0, air: lane.ride?.air || 0,
      tunnel, bridge: at?.kind === 'bridge' ? 1 : 0, tier: lane.finished ? 0 : lane.tier, theme });
    if (this.places) muffleAmbience(1 - .75 * tunnel);
    this.check -= dt;
    if (this.check > 0) return;
    this.check = .4;
    const p = lane.rig.root.position;
    if (this.places) {
      const place = theme || world.dominantBiomeAt(p.x, p.z);
      this.place = place; ambience(place, theme ? null : s.weather?.name);
    }
    // 進站：叮咚＋月台上的觀眾歡呼（每一站只響一次）
    if (!theme && !lane.finished && (lane.speed || 0) > 15 && lane.quiz.distance > 60) {
      const near = (world.stationPasses || []).find(q => Math.hypot(q.x - p.x, q.z - p.z) < 55 + (lane.speed || 0) * .5);
      if (near && near !== this.rung) { this.rung = near; if (s.raceLength - lane.quiz.distance > 120) sfx('station'); }
    }
  }
  /* 騰空後落地（場景的 onLand 呼叫） */
  land(power) { const now = performance.now(); if (now - this.lastLand > 700) { this.lastLand = now; sfx('land', power); } }
}
