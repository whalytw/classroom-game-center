/* 手感參數：遊戲、測試程式和「手感」面板共用。長度單位＝主角身高，時間單位＝秒 */
export const TUNE = {
  speed: { v: 7, min: 4, max: 12, step: .5, name: '跑步速度', unit: '身高／秒' },
  jump: { v: 5, min: 2, max: 7, step: .25, name: '跳躍高度', unit: '倍身高' },
  rise: { v: .52, min: .35, max: .9, step: .01, name: '跳到最高點的時間', unit: '秒' },
  fall: { v: 1.45, min: 1, max: 2.5, step: .05, name: '落下加重', unit: '倍' },
  accel: { v: .09, min: .01, max: .4, step: .01, name: '起跑到全速', unit: '秒' },
  stop: { v: .07, min: .01, max: .4, step: .01, name: '放開後停下', unit: '秒' },
  air: { v: .75, min: .2, max: 1, step: .05, name: '空中轉向靈敏度', unit: '倍' },
  fight: { v: .8, min: .5, max: 1, step: .05, name: '戰鬥狀態速度', unit: '倍' },
  view: { v: 10.5, min: 8, max: 16, step: .5, name: '畫面高度', unit: '身高' },
  ahead: { v: 2.2, min: 0, max: 5, step: .2, name: '鏡頭往前多看', unit: '身高' }
};
export const COYOTE = .1;      // 走出邊緣後，這段時間內還可以起跳
export const BUFFER = .13;     // 落地前先按跳，這段時間內落地會自動起跳
export const values = () => Object.fromEntries(Object.entries(TUNE).map(([k, t]) => [k, t.v]));
export const clean = o => Object.fromEntries(Object.entries(TUNE).map(([k, t]) => { const n = Number(o?.[k]); return [k, o?.[k] != null && Number.isFinite(n) ? Math.min(t.max, Math.max(t.min, n)) : t.v]; }));
