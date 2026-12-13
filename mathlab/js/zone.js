/* 數學實驗室 — 單一遊戲區（左／中／右各一個，彼此完全獨立）
   狀態：idle 待機 → trans 轉場 → ready → playing 作答 → resolving 結算 → … → finishing → result 總分 */
'use strict';
(function (LG) {
  const U = LG.util;
  const ZN = [{ name: '左區', mark: '●' }, { name: '中區', mark: '▲' }, { name: '右區', mark: '■' }];
  const TITLES = [
    [0.8, '數學大師', '🏆'],
    [0.6, '數學專家', '🥇'],
    [0.4, '數學研究員', '🔬'],
    [0.2, '數學學徒', '📘'],
    [0, '實驗室見習生', '🧪']
  ];
  const REVEAL_AUTO = 5.0;   // 失敗時展示正解幾秒後自動進下一關
  const NEXT_DELAY = 1.0;    // 「下一關」按鈕延遲啟用，避免連點誤觸
  const AGAIN_DELAY = 4.8;   // 「再玩一次」延遲出現（含轉場 2 秒）

  LG.LEVELS = [];
  LG.registerLevel = L => { LG.LEVELS.push(L); LG.LEVELS.sort((a, b) => a.meta.id - b.meta.id); };

  /* ---------- 關卡共用基底 ---------- */
  class LevelBase {
    constructor(zone, q, scr) {
      this.zone = zone; this.q = q; this.scr = scr;
      this.celebrateTime = 2.1;
      this.ro = new ResizeObserver(() => { try { this.layout(); } catch (e) { console.error(e); } });
      this.ro.observe(scr.main);
    }
    // 只有「目前這一關」在作答中才算；已經換關的舊關卡，延遲執行的動作不會影響新關卡
    get playing() { return this.zone.state === 'playing' && this.zone.level === this; }
    submit(ok) { return this.zone.level === this ? this.zone.answer(ok) : 'ignored'; }
    hintHTML() { return U.rich(this.q.hint); }
    answerHTML() { return U.rich(this.q.explain); }
    setQuestion(html) {
      this.scr.q.innerHTML = html;
      const q = this.scr.q;
      requestAnimationFrame(() => U.fit(q));
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (q.isConnected) { U.fit(q); this.layout(); } });
    }
    setGo(label, fn) {
      const b = this.scr.goBtn;
      b.innerHTML = label;
      LG.input.onTap(b, () => { if (this.playing) fn(); }, { sound: false });
    }
    setGoEnabled(on) { this.scr.goBtn.classList.toggle('disabled', !on); }
    setGoLabel(html) { const b = this.scr.goBtn; b.classList.add('as-label'); b.innerHTML = html; }
    scale() { return LG.settings.canvasScale(); }
    /* 元素中心在本區的座標（給特效用） */
    zpos(el) { return this.zone.fx.rel(el); }
    /* 元素左上角在本區的座標 */
    zoff(el) {
      const r = el.getBoundingClientRect(), z = this.zone.inner.getBoundingClientRect();
      return { x: r.left - z.left, y: r.top - z.top };
    }
    layout() {}
    start() {}
    update() {}
    celebrate() {}
    reveal() {}
    destroy() { this.ro.disconnect(); }
  }
  LG.LevelBase = LevelBase;

  /* ---------- 遊戲區 ---------- */
  class Zone {
    constructor(idx, host) {
      this.idx = idx;
      this.zn = ZN[idx];
      this.time = 0;
      this.tasks = [];
      this.state = 'idle';
      this.score = 0;
      this.displayScore = 0;
      this.results = [];
      this.cfg = null;
      this.level = null;
      this.screen = null;
      this.scr = null;

      this.root = U.el('section', 'zone');
      this.root.dataset.zone = String(idx);
      this.inner = U.el('div', 'zone-inner');
      this.root.appendChild(this.inner);
      host.appendChild(this.root);

      this.buildHud();
      this.stage = U.el('div', 'stage');
      this.inner.appendChild(this.stage);
      this.screenHost = U.el('div', 'screen-host');
      this.stage.appendChild(this.screenHost);
      this.toastEl = U.el('div', 'toast', '<div class="t1"></div><div class="t2"></div>');
      this.stage.appendChild(this.toastEl);
      // 手遊感特效：答對時的閃光（舞台內）、最後 5 秒紅框與連對 FEVER 光框（整區）
      this.flashEl = U.el('div', 'zflash');
      this.stage.appendChild(this.flashEl);
      this.zfx = U.el('div', 'zfx');
      this.inner.appendChild(this.zfx);
      this.combo = 0;
      this.hitStop = 0;
      this.trans = new LG.Transition(this);
      this.fx = new LG.FX(this);

      this.ro = new ResizeObserver(() => { this.fx.resize(); this.trans.resize(); });
      this.ro.observe(this.inner);
      this.showIdle();
    }

    /* ---- 排程（以遊戲時間計，暫停時不會走） ---- */
    after(sec, fn) { this.tasks.push({ t: this.time + sec, fn }); }

    runTasks() {
      const now = this.time, due = [], keep = [];
      for (const k of this.tasks) (k.t <= now ? due : keep).push(k);
      if (!due.length) return;
      this.tasks = keep;
      due.sort((a, b) => a.t - b.t);
      for (const k of due) { try { k.fn(); } catch (e) { console.error(e); } }
    }

    update(dt) {
      // 答對瞬間停格一下（hit-stop），讓「打中」的感覺更明顯
      if (this.hitStop > 0) { this.hitStop -= dt; dt = 0; }
      this.time += dt;
      if (this.tasks.length) this.runTasks();
      if (this.state === 'playing') {
        this.timeLeft -= dt;
        const s = Math.ceil(this.timeLeft - 1e-6);
        if (s !== this.lastSec) {
          if (this.lastSec != null && s <= 5 && s >= 1) LG.audio.play('beat');
          this.lastSec = s;
        }
        if (this.timeLeft <= 0) { this.timeLeft = 0; this.fail('timeout'); }
        else this.refreshHelpBtn(false);
      }
      if (this.scoreAnim) {
        const a = this.scoreAnim;
        a.t += dt;
        const k = U.clamp(a.t / a.dur, 0, 1);
        this.displayScore = a.from + (a.to - a.from) * U.ease.outCubic(k);
        if (k >= 1) this.scoreAnim = null;
      }
      if (this.resultAnim) {
        const a = this.resultAnim;
        a.t += dt;
        const k = U.clamp(a.t / a.dur, 0, 1);
        a.el.textContent = String(Math.round(a.to * U.ease.outCubic(k)));
        if (k >= 1) this.resultAnim = null;
      }
      if (this.level) { try { this.level.update(dt); } catch (e) { console.error(e); } }
      this.trans.update(dt);
      this.fx.update(dt);
      this.renderHud();
    }

    /* ---- HUD ---- */
    buildHud() {
      const h = this.hud = { cache: {} };
      h.el = U.el('div', 'hud');
      h.el.innerHTML = `
        <div class="hud-l">
          <div class="hud-zone"><span class="mk">${this.zn.mark}</span>${this.zn.name}</div>
          <div class="hud-lv"></div>
          <div class="hud-dots"></div>
        </div>
        <div class="hud-c"><div class="hud-timer"><span class="tn">--</span><span class="tu">秒</span></div></div>
        <div class="hud-r"><div class="hud-combo"><b class="cf">🔥</b><span class="cn"></span></div><div class="hud-sl">分數</div><div class="hud-score">0</div></div>
        <div class="hud-bar"><i></i></div>`;
      h.combo = h.el.querySelector('.hud-combo');
      h.barWrap = h.el.querySelector('.hud-bar');
      h.lv = h.el.querySelector('.hud-lv');
      h.dots = h.el.querySelector('.hud-dots');
      h.timer = h.el.querySelector('.hud-timer');
      h.tn = h.el.querySelector('.tn');
      h.score = h.el.querySelector('.hud-score');
      h.bar = h.el.querySelector('.hud-bar i');
      this.inner.appendChild(h.el);
    }

    renderHud() {
      const h = this.hud, c = h.cache;
      let lv, tn, frac = 1, low = false, dots = '';
      if (this.state === 'idle') {
        lv = '等待挑戰者';
        tn = String(LG.settings.data.time);
      } else if (this.state === 'finishing' || this.state === 'result') {
        lv = '挑戰完成';
        tn = '--'; frac = 0;
      } else if (this.state === 'intro') {
        lv = '準備開始';
        tn = String(this.cfg.time);
      } else {
        const n = this.cfg.levels.length;
        lv = `第 ${Math.min(this.li + 1, n)} 關／${n}`;
        const t = this.timerOverride != null ? this.timerOverride : Number.isFinite(this.timeLeft) ? this.timeLeft : this.cfg.time;   // 第一關開始前還沒有剩餘秒數
        tn = String(Math.max(0, Math.ceil(t - 1e-6)));
        frac = U.clamp(t / this.cfg.time, 0, 1);
        low = this.state === 'playing' && this.timeLeft <= 10;
      }
      if (this.cfg && this.state !== 'idle') {
        dots = this.cfg.levels.map((L, i) => {
          const r = this.results[i];
          if (r) return r.status;
          return i === this.li ? 'cur' : '';
        }).join(',');
      }
      if (c.lv !== lv) { h.lv.textContent = lv; c.lv = lv; }
      if (c.dots !== dots) {
        h.dots.innerHTML = dots ? dots.split(',').map(s => `<i class="${s}"></i>`).join('') : '';
        c.dots = dots;
      }
      if (c.tn !== tn) { h.tn.textContent = tn; c.tn = tn; }
      if (c.low !== low) { h.timer.classList.toggle('low', low); c.low = low; }
      const fr = Math.round(frac * 500) / 500;
      if (c.fr !== fr) { h.bar.style.transform = `scaleX(${fr})`; c.fr = fr; }
      // 能量條：剩一半以下變黃、剩四分之一以下變紅；最後 5 秒整區紅框脈動
      const inLevel = this.state === 'playing' || this.state === 'ready' || this.state === 'resolving';
      const bl = !inLevel || frac > 0.5 ? 'hi' : frac > 0.25 ? 'mid' : 'lo';
      if (c.bl !== bl) { h.barWrap.dataset.lv = bl; c.bl = bl; }
      const dg = this.state === 'playing' && this.timeLeft <= 5;
      if (c.dg !== dg) { this.zfx.classList.toggle('danger', dg); c.dg = dg; }
      // 提示列的吉祥物：作答中依情況換表情（最後 5 秒緊張、用過求救卡在思考）
      if (this.state === 'playing') this.setAva(dg ? 'nervous' : this.helpUsed ? 'think' : 'idle');
      const sc = String(Math.round(this.displayScore));
      if (c.sc !== sc) { h.score.textContent = sc; c.sc = sc; }
    }

    /* ---- 待機畫面 ---- */
    showIdle() {
      this.clearScreen();
      const S = LG.settings.data;
      const n = S.count;
      const bk = LG.curBook();
      const units = LG.curUnits().slice().sort((a, b) => bk.unitIds.indexOf(a) - bk.unitIds.indexOf(b));
      const root = U.el('div', 'idle-screen');
      root.innerHTML = `
        <div class="idle-hero">${this.mascotOn() ? `<div class="idle-mascot">${LG.mascot.html(this.idx, 'idle')}</div>` : ''}${IDLE_SVG}</div>
        <div class="idle-title">數學實驗室</div>
        <div class="idle-sub">${bk.label}｜${unitRange(bk, units)}</div>
        <ul class="idle-rules">
          <li>共 <b>${n}</b> 關，每關 <b>${S.time}</b> 秒</li>
          <li>答對得 <b>${S.base}</b> 分＋剩餘秒數＋連對加分</li>
          <li>每關一張求救卡：看提示，扣 <b>${S.penalty}</b> 秒</li>
          <li>答錯會自動用掉求救卡；再錯，本關 0 分</li>
        </ul>
        <div class="btn btn-start">開始挑戰</div>`;
      this.screenHost.appendChild(root);
      this.screen = root;
      LG.input.onTap(root.querySelector('.btn-start'), () => { if (this.state === 'idle') this.startGame(); }, { sound: false });
    }

    /* ---- 遊戲流程 ---- */
    startGame() {
      const S = LG.settings.data;
      // levels：每一關的 { 玩法類別 L、題目 q、標題 meta }，由題庫中樞依勾選單元與總題數排出
      this.cfg = {
        time: S.time, penalty: S.penalty, base: S.base, difficulty: S.difficulty,
        levels: LG.bank.plan(LG.curBook().id, LG.curUnits(), S.count, S.difficulty)
      };
      if (!this.cfg.levels.length) { this.toast('沒有可用的題目', '請老師到設定頁勾選單元', 'bad'); this.cfg = null; return; }
      this.results = [];
      this.score = 0;
      this.displayScore = 0;
      this.scoreAnim = null;
      this.li = -1;
      this.combo = 0;
      this.setCombo(0);
      this.zfx.classList.remove('fever');
      LG.audio.play('select');
      this.playIntro(() => this.gotoNext());
    }

    /* 開場：READY → GO!（約 1.3 秒），接著才進第一關的轉場 */
    playIntro(done) {
      this.state = 'intro';
      const el = this.introEl = U.el('div', 'intro', '<div class="in-t ready">READY</div>');
      this.stage.appendChild(el);
      const t = el.firstChild;
      LG.audio.play('ready');
      this.after(0.75, () => {
        if (this.introEl !== el) return;
        t.className = 'in-t go'; t.textContent = 'GO!';
        LG.audio.play('go');
      });
      this.after(1.3, () => {
        if (this.introEl !== el) return;
        this.introEl = null;
        el.classList.add('out');
        this.after(0.35, () => el.remove());
        done();
      });
    }

    /* 連對徽章（分數左邊）：2 連對以上才出現，3、5 連對升級顏色 */
    setCombo(n) {
      const el = this.hud.combo;
      el.classList.remove('break');
      if (n < 2) { el.classList.remove('on'); el.dataset.tier = ''; return; }
      el.querySelector('.cn').textContent = '×' + n;
      el.dataset.tier = n >= 5 ? '3' : n >= 3 ? '2' : '1';
      el.classList.add('on');
      this.bump(el);
    }

    breakCombo() {
      const el = this.hud.combo;
      if (!el.classList.contains('on')) return;
      this.floatText(el, '連對中斷', 'bad brk');
      el.classList.add('break');
      this.after(0.3, () => LG.audio.play('break'));
      this.after(0.6, () => { if (this.combo < 2) this.setCombo(0); });
    }

    bump(el) {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }

    /* 答對瞬間：停格 0.07 秒＋單元色閃光（簡易特效時不做） */
    punch() {
      // 連對越多越重：停格加長、畫面往下一震；平板震動（簡易特效時只震動）
      const lv = this.combo >= 10 ? 3 : this.combo >= 5 ? 2 : this.combo >= 3 ? 1 : 0;
      LG.audio.buzz(lv >= 2 ? [18, 40, 28] : [16 + lv * 6]);
      if (LG.settings.data.fx === 'lite') return;
      this.hitStop = 0.07 + lv * 0.02;
      this.bump(this.flashEl);
      const st = this.stage;
      st.classList.remove('thump', 'thump-1', 'thump-2', 'thump-3');
      void st.offsetWidth;
      st.classList.add('thump', 'thump-' + Math.max(1, lv));
      this.after(0.5, () => st.classList.remove('thump', 'thump-1', 'thump-2', 'thump-3'));
    }

    /* 連對里程碑（3、5、10，之後每 5 連對）：畫面中央的大字＋衝擊波＋專屬音效 */
    comboBurst(n) {
      const tier = n >= 10 ? 3 : n >= 5 ? 2 : 1;
      LG.audio.play('tier', tier);
      LG.audio.buzz(tier >= 3 ? [30, 50, 30, 50, 60] : tier === 2 ? [30, 50, 50] : [40]);
      if (LG.settings.data.fx === 'lite') return;
      const [w, e] = { 1: ['手感發燙！', 'NICE COMBO'], 2: ['火力全開！', 'FEVER'], 3: ['無人能擋！', 'UNSTOPPABLE'] }[tier];
      const el = U.el('div', 'cb-burst t' + tier,
        `<i class="cb-ring"></i><i class="cb-ring r2"></i><b class="cb-n">${n}<small>連對</small></b><span class="cb-w">${w}</span><span class="cb-e">${e}</span>`);
      this.stage.appendChild(el);
      this.after(1.7, () => el.remove());
      const p = this.fx.rel(this.stage);
      this.fx.burst(p.x, p.y, {
        n: 18 + tier * 10, shape: 'star', keep: !LG.theme.brush,
        colors: tier >= 2 ? ['#ffb347', '#ff6a3d', '#fff3b0'] : [LG.TC('warn'), LG.TC('ok'), LG.TC('fg')],
        speed: [320, 760 + tier * 120], life: [0.7, 1.2], size: [8, 15], gravity: 260
      });
    }

    /* ---- 吉祥物（● 小圓、▲ 小角、■ 小方；見 mascot.js） ---- */
    mascotOn() { return !!LG.mascot && LG.mascot.enabled(); }

    // 提示列左邊的小頭像：吉祥物開啟時取代原本的 ?、!、✓ 圓形符號
    hintIcon(sym, pose) {
      if (!this.mascotOn()) return `<span class="hi">${sym}</span>`;
      return `<span class="ava" data-pose="${pose}">${LG.mascot.html(this.idx, pose)}</span>`;
    }

    setAva(pose) {
      const a = this.scr && this.scr.hint.querySelector('.ava');
      if (!a || a.dataset.pose === pose) return;
      a.dataset.pose = pose;
      a.innerHTML = LG.mascot.html(this.idx, pose);
      this.bump(a);
    }

    // 答對／答錯時，吉祥物從右下角跳出來做反應（不擋觸控）
    popMascot(pose) {
      if (!this.mascotOn()) return;
      const el = U.el('div', 'm-pop p-' + pose, LG.mascot.html(this.idx, pose));
      this.stage.appendChild(el);
      this.after(pose === 'oops' ? 1.7 : 1.9, () => el.remove());
    }

    animScore(to, dur) {
      this.scoreAnim = { from: this.displayScore, to, t: 0, dur };
      this.bump(this.hud.score);
    }

    gotoNext() {
      this.revealToken = null;
      this.li++;
      const n = this.cfg.levels.length;
      if (this.li >= n) {
        this.state = 'finishing';
        this.trans.play({ kind: 'finish' }, () => this.showResult(), () => { this.state = 'result'; });
        return;
      }
      const R = this.cfg.levels[this.li];
      this.state = 'trans';
      this.trans.play({ kind: 'level', num: this.li + 1, total: n, meta: R.meta },
        () => this.mountLevel(R), () => this.beginLevel());
    }

    clearScreen() {
      if (this.level) { try { this.level.destroy(); } catch (e) { console.error(e); } this.level = null; }
      if (this.screen) { this.screen.remove(); this.screen = null; }
      this.scr = null;
    }

    buildLevelScreen(meta) {
      const root = U.el('div', 'level lv' + meta.id);
      root.innerHTML = `
        <div class="lv-title"><span class="lv-name">${meta.name}</span><span class="unit-chip">${meta.tag}｜${meta.topic}</span></div>
        <div class="lv-q"></div>
        <div class="lv-main"></div>
        <div class="lv-hint"></div>
        <div class="lv-actions"><div class="btn btn-help"></div><div class="btn btn-go"></div></div>`;
      const scr = {
        root,
        q: root.querySelector('.lv-q'),
        main: root.querySelector('.lv-main'),
        hint: root.querySelector('.lv-hint'),
        actions: root.querySelector('.lv-actions'),
        helpBtn: root.querySelector('.btn-help'),
        goBtn: root.querySelector('.btn-go')
      };
      LG.input.onTap(scr.helpBtn, () => { if (this.state === 'playing') this.useHelp('manual'); }, { sound: false });
      return scr;
    }

    mountLevel(R) {
      this.clearScreen();
      this.timeLeft = this.cfg.time;
      this.helpUsed = false;
      this.timerOverride = null;
      this.lastSec = null;
      this.meta = R.meta;
      this.inner.style.setProperty('--uc', U.UNIT_HEX[R.meta.unit]);
      const L = R.L, q = R.q;
      const scr = this.buildLevelScreen(R.meta);
      this.screenHost.appendChild(scr.root);
      this.screen = scr.root;
      this.scr = scr;
      try {
        // 關卡畫面也用記錄的種子（選項排列等），大螢幕檢討時才會和學生看到的一樣
        this.level = R.trace && R.trace.s2 ? LG.withSeed(R.trace.s2, () => new L(this, q, scr)) : new L(this, q, scr);
      } catch (e) {
        console.error(e);
        this.level = null;
      }
      this.hintIdle();
      this.refreshHelpBtn(true);
      this.state = 'ready';
    }

    beginLevel() {
      if (this.state !== 'ready') return;
      this.state = 'playing';
      if (!this.level) { this.fail('timeout'); return; }
      try { this.level.start(); } catch (e) { console.error(e); }
    }

    /* 關卡回報作答結果；回傳 'correct' | 'retry' | 'fail' | 'ignored' */
    answer(ok) {
      if (this.state !== 'playing') return 'ignored';
      if (ok) { this.win(); return 'correct'; }
      if (!this.helpUsed && this.timeLeft > this.cfg.penalty) {
        LG.audio.play('wrong');
        this.useHelp('auto');
        this.shake();
        if (LG.settings.data.fx === 'rich') LG.fx3d.css(this.stage, 'tilt3d', 700);
        return 'retry';
      }
      this.fail('wrong');
      return 'fail';
    }

    useHelp(mode) {
      if (this.state !== 'playing' || this.helpUsed) return false;
      const p = this.cfg.penalty;
      if (this.timeLeft <= p) return false;
      this.helpUsed = true;
      this.timeLeft -= p;
      this.lastSec = Math.ceil(this.timeLeft - 1e-6);
      this.showHint();
      LG.fx3d.play(this, 'help');
      this.floatText(this.hud.timer, `−${p}`, 'bad');
      if (mode === 'auto') this.toast('答錯了', `已自動使用求救卡　−${p} 秒`, 'bad');
      else { LG.audio.play('select'); this.toast('使用求救卡', `提示已出現　−${p} 秒`, 'warn'); }
      this.refreshHelpBtn(true);
      return true;
    }

    win() {
      this.state = 'resolving';
      const remain = Math.max(0, Math.ceil(this.timeLeft - 1e-6));
      // 連對：第 2 連對起每關多 2 分，最多 +10 分
      this.combo++;
      const bonus = comboBonus(this.combo);
      const gain = this.cfg.base + remain + bonus;
      // 每關星等：用了求救卡 1 顆；沒用且剩一半以上時間 3 顆；其餘 2 顆
      const stars = this.helpUsed ? 1 : remain >= this.cfg.time * 0.5 ? 3 : 2;
      this.results.push({ meta: this.meta, status: this.helpUsed ? 'help' : 'ok', score: gain, stars });
      const from = this.score;
      this.score += gain;
      LG.audio.play('correct');
      if (this.combo >= 2) {
        this.toast(`${this.combo} 連對！`, `+${this.cfg.base} 分＋剩餘 ${remain} 秒＋連對 ${bonus} 分`, 'ok combo' + (this.combo >= 5 ? ' fever' : ''));
        LG.audio.play('combo', this.combo);
        if (this.combo === 5) LG.audio.play('fever');
        if (this.combo >= 5) this.zfx.classList.add('fever');
        if (this.combo >= 3 && LG.settings.data.fx !== 'lite') {
          const p = this.fx.rel(this.toastEl);
          this.fx.burst(p.x, p.y, {
            n: Math.min(14 + this.combo * 4, 40), shape: 'star', keep: !LG.theme.brush,
            colors: [LG.TC('warn'), LG.TC('ok'), LG.TC('fg')], speed: [220, 560], life: [0.6, 1.1], size: [7, 13], gravity: 320
          });
        }
      } else {
        this.toast('答對了！', `+${this.cfg.base} 分＋剩餘 ${remain} 秒`, 'ok');
      }
      this.setCombo(this.combo);
      this.punch();
      if (this.combo === 3 || this.combo === 5 || (this.combo >= 10 && this.combo % 5 === 0)) this.comboBurst(this.combo);
      const mp = this.combo >= 5 ? 'fever' : 'happy';
      this.setAva(mp);
      this.popMascot(mp);
      this.refreshHelpBtn(true);
      if (this.scr) this.scr.actions.classList.add('done');
      try { this.level.celebrate(); } catch (e) { console.error(e); }
      // 華麗特效：3D 慶祝（取代 2D 彩帶）；3D 忙不過來時改回 2D 彩帶
      if (LG.settings.data.fx === 'rich' && !LG.fx3d.play(this, 'correct')) {
        const p = this.fx.rel(this.scr ? this.scr.main : this.inner);
        this.fx.confetti(p.x, p.y, { n: 40, force: true });
      }
      this.scoreFly(remain, from, bonus);
      const ct = Math.max(2.1, (this.level && this.level.celebrateTime) || 0);
      this.after(ct, () => { if (this.state === 'resolving') this.gotoNext(); });
    }

    scoreFly(remain, from, bonus) {
      const base = this.cfg.base;
      this.displayScore = from;
      this.after(0.25, () => {
        this.floatText(this.hud.score, `+${base}`, 'ok');
        this.animScore(from + base, 0.35);
      });
      // 連對加分：從連對徽章飄出「+N」，和剩餘秒數一起加進分數
      const addBonus = () => { if (bonus) this.floatText(this.hud.combo, `+${bonus}`, 'combo'); };
      if (remain <= 0) this.after(0.7, () => { addBonus(); this.animScore(this.score, 0.35); });
      if (remain > 0) {
        const n = Math.min(remain, LG.settings.data.fx === 'lite' ? 6 : 12);
        this.timerOverride = remain;
        this.after(0.55, () => {
          this.fx.flyBetween(this.hud.timer, this.hud.score, n, {
            onEach: i => {
              this.timerOverride = Math.round(remain * (1 - (i + 1) / n));
              if (i % 2 === 0) LG.audio.play('coin');
            },
            onDone: () => {
              this.floatText(this.hud.score, `+${remain}`, 'ok');
              addBonus();
              this.animScore(this.score, 0.35);
            }
          });
        });
      }
      // 保險：確保最後顯示的分數正確
      this.after(2.0, () => { this.scoreAnim = null; this.displayScore = this.score; });
    }

    fail(reason) {
      if (this.state !== 'playing') return;
      this.state = 'resolving';
      this.results.push({ meta: this.meta, status: 'fail', score: 0, stars: 0 });
      const lost = this.combo;
      this.combo = 0;
      this.zfx.classList.remove('fever');
      if (lost >= 2) this.breakCombo();
      this.popMascot('oops');
      LG.audio.play('wrong');
      LG.audio.buzz([70, 50, 70]);
      this.toast(reason === 'timeout' ? '時間到' : '再次答錯', '本關 0 分，看看正解', 'bad');
      this.refreshHelpBtn(true);
      if (this.level) { try { this.level.reveal(reason); } catch (e) { console.error(e); } }
      this.showAnswer();
      LG.fx3d.play(this, 'wrong');
      const tok = this.revealToken = {};
      this.showNext(tok);
      this.after(REVEAL_AUTO, () => { if (this.revealToken === tok && this.state === 'resolving') this.gotoNext(); });
    }

    showNext(tok) {
      const s = this.scr;
      if (!s) return;
      const last = this.li >= this.cfg.levels.length - 1;
      const nb = U.el('div', 'btn btn-next disabled', `<span>${last ? '看總分' : '下一關'}</span><i class="prog"></i>`);
      nb.style.setProperty('--auto', REVEAL_AUTO + 's');
      s.actions.classList.add('next-mode');
      s.actions.appendChild(nb);
      this.after(NEXT_DELAY, () => nb.classList.remove('disabled'));
      LG.input.onTap(nb, () => {
        if (this.revealToken === tok && this.state === 'resolving') { this.revealToken = null; this.gotoNext(); }
      }, { sound: false });
    }

    refreshHelpBtn(force) {
      if (!this.scr) return;
      const b = this.scr.helpBtn, p = this.cfg.penalty;
      let mode;
      if (this.helpUsed) mode = 'used';
      else if (this.state === 'resolving') mode = 'off';
      else if (this.state === 'playing' && this.timeLeft <= p) mode = 'low';
      else mode = 'ready';
      if (!force && b.dataset.mode === mode) return;
      b.dataset.mode = mode;
      b.classList.toggle('used', mode === 'used');
      b.classList.toggle('disabled', mode !== 'ready');
      b.innerHTML = mode === 'used' ? '<b>求救卡</b><small>已使用</small>'
        : mode === 'low' ? '<b>求救卡</b><small>時間不足</small>'
          : `<b>求救卡</b><small>看提示 −${p} 秒</small>`;
    }

    hintIdle() {
      const h = this.scr.hint, how = this.level && this.level.how;
      // 拖曳、劃切等操作方式不直覺的玩法：作答前在提示列先寫「怎麼玩」
      if (how) {
        h.className = 'lv-hint h-wait how';
        h.innerHTML = `${this.hintIcon('☝', 'idle')}<div class="hb">${how}</div>`;
        requestAnimationFrame(() => U.fit(h, 0.55));
        return;
      }
      h.className = 'lv-hint h-wait';
      h.innerHTML = `${this.hintIcon('?', 'idle')}<div class="hb">卡住了？按求救卡看提示（−${this.cfg.penalty} 秒）</div>`;
    }

    showHint() {
      if (!this.scr || !this.level) return;
      const h = this.scr.hint;
      h.className = 'lv-hint on';
      h.innerHTML = `${this.hintIcon('!', 'think')}<div class="hb">${this.level.hintHTML()}</div>`;
      U.fit(h, 0.55);
    }

    showAnswer() {
      if (!this.scr || !this.level) return;
      const h = this.scr.hint;
      h.className = 'lv-hint answer';
      h.innerHTML = `${this.hintIcon('✓', 'oops')}<div class="hb"><b>正解</b>　${this.level.answerHTML()}</div>`;
      U.fit(h, 0.5);
    }

    toast(t1, t2, type) {
      const el = this.toastEl;
      el.querySelector('.t1').textContent = t1;
      el.querySelector('.t2').textContent = t2 || '';
      el.className = 'toast';
      void el.offsetWidth;
      el.className = 'toast show ' + (type || '');
    }

    floatText(anchor, text, type) {
      const p = this.fx.rel(anchor);
      const f = U.el('div', 'float ' + (type || ''), U.esc(text));
      f.style.left = p.x + 'px';
      f.style.top = p.y + 'px';
      this.inner.appendChild(f);
      f.addEventListener('animationend', () => f.remove());
      setTimeout(() => f.remove(), 4000);
    }

    shake() {
      this.stage.classList.remove('shake');
      void this.stage.offsetWidth;
      this.stage.classList.add('shake');
    }

    /* ---- 總分畫面 ---- */
    showResult() {
      this.clearScreen();
      this.inner.style.setProperty('--uc', LG.TC('fg'));
      const n = this.cfg.levels.length;
      // 滿分＝每關基本分＋全部秒數＋一路連對的加分
      let max = n * (this.cfg.base + this.cfg.time);
      for (let k = 1; k <= n; k++) max += comboBonus(k);
      const ratio = this.score / max;
      const tier = LG.theme.titles.find(t => ratio >= t[0]);
      this.combo = 0;
      this.setCombo(0);
      this.zfx.classList.remove('fever');
      LG.game.best = Math.max(LG.game.best || 0, this.score);
      const okCount = this.results.filter(r => r.status !== 'fail').length;
      // 總星等：各關平均星數四捨五入（0～3 顆）
      const avg = this.results.reduce((s, r) => s + (r.stars || 0), 0) / n;
      const big = avg >= 2.5 ? 3 : avg >= 1.5 ? 2 : avg >= 0.5 ? 1 : 0;
      // 本節排行：這節課（開啟網頁後）三區所有挑戰的分數，取前三名站上頒獎台
      const board = LG.game.board || (LG.game.board = []);
      const me = { score: this.score, zone: this.idx };
      board.push(me);
      const sorted = board.slice().sort((a, b) => b.score - a.score);
      const rank = sorted.indexOf(me) + 1;
      const isBest = rank === 1 && board.length > 1 && this.score > 0;
      const pod = [1, 0, 2].map(k => {
        const e = sorted[k];
        if (!e) return `<div class="pd p${k + 1} empty"></div>`;
        return `<div class="pd p${k + 1}${e === me ? ' me' : ''}">
            <div class="pd-who"><span>${ZN[e.zone].mark}</span><b class="pd-sc">${e.score}</b>${e === me ? '<em>本次</em>' : ''}</div>
            <div class="pd-blk">${k + 1}</div>
          </div>`;
      }).join('');
      const note = board.length === 1 ? '本節第一筆成績'
        : isBest ? '本節排行第 1 名，刷新最高分！'
          : `本節排行：本次第 ${rank} 名（共 ${board.length} 次挑戰）`;
      const stars = s => '★'.repeat(s) + `<u>${'☆'.repeat(3 - s)}</u>`;
      const root = U.el('div', 'result');
      root.innerHTML = `
        ${this.mascotOn() ? `<div class="rs-mascot">${LG.mascot.html(this.idx, LG.theme.titles.indexOf(tier) <= 2 ? 'win' : 'cheer')}</div>` : ''}
        <div class="rs-head">挑戰完成　答對 ${okCount}／${n} 關</div>
        <div class="rs-title"><span class="ic">${tier[2]}</span><span>${tier[1]}</span></div>
        <div class="rs-stars">${[0, 1, 2].map(() => '<i>★</i>').join('')}</div>
        <div class="rs-score"><span class="num">0</span><span class="u">分</span></div>
        <div class="rs-list${n > 8 ? ' many' : ''}">${this.results.map((r, i) => `
          <div class="rs-item ${r.status}">
            <span class="i">${i + 1}</span><span class="nm"><em class="u" style="color:${U.UNIT_HEX[r.meta.unit]}">${r.meta.no}</em>${r.meta.name}</span>
            <span class="mk">${r.status === 'fail' ? '✗' : `<span class="st">${stars(r.stars || 0)}</span>`}</span>
            <span class="sc">${r.score}</span>
          </div>`).join('')}
        </div>
        <div class="rs-pod"><div class="pd-row">${pod}</div><div class="pd-note${isBest ? ' best' : ''}">${note}</div></div>
        <div class="btn btn-again wait"><span>再玩一次</span><i class="prog"></i></div>`;
      this.screenHost.appendChild(root);
      this.screen = root;
      const numEl = root.querySelector('.rs-score .num');
      const btn = root.querySelector('.btn-again');
      btn.style.setProperty('--wait', (AGAIN_DELAY - 0.4) + 's');
      this.displayScore = this.score;
      // 星星一顆一顆亮起
      const starEls = root.querySelectorAll('.rs-stars i');
      for (let i = 0; i < big; i++) {
        this.after(1.75 + i * 0.32, () => { starEls[i].classList.add('lit'); LG.audio.play('star', i); });
      }
      this.after(1.65, () => {
        LG.audio.play('fanfare');
        this.resultAnim = { el: numEl, to: this.score, t: 0, dur: 1.3 };
        const p = this.fx.rel(numEl);
        // 華麗特效：獎盃或煙火（稱號越高煙火越多）；否則用 2D 彩帶
        const ti = LG.theme.titles.indexOf(tier);
        if (!(LG.settings.data.fx === 'rich' && LG.fx3d.play(this, 'result', { tier: ti, shells: ti <= 1 ? 3 : ti <= 3 ? 2 : 1 }))) {
          this.fx.confetti(p.x, p.y, { n: isBest ? 70 : 40, force: true });
        }
      });
      this.after(AGAIN_DELAY, () => btn.classList.remove('wait'));
      LG.input.onTap(btn, () => { if (this.state === 'result' && !btn.classList.contains('wait')) this.startGame(); }, { sound: false });
    }

    /* ---- 教師用：重置本區 ---- */
    reset() {
      this.tasks = [];
      this.revealToken = null;
      this.introEl = null;
      this.stage.querySelectorAll('.intro').forEach(e => e.remove());
      this.combo = 0;
      this.hitStop = 0;
      this.setCombo(0);
      this.zfx.className = 'zfx';
      this.trans.stop();
      this.fx.clear();
      LG.fx3d.clear(this);
      this.clearScreen();
      this.state = 'idle';
      this.score = 0;
      this.displayScore = 0;
      this.results = [];
      this.cfg = null;
      this.scoreAnim = null;
      this.resultAnim = null;
      this.timerOverride = null;
      this.inner.style.removeProperty('--uc');
      this.toastEl.className = 'toast';
      this.showIdle();
    }

    onSettingsChanged() {
      if (this.state === 'idle') this.showIdle();
      if (this.level) { try { this.level.layout(); } catch (e) { console.error(e); } }
      this.fx.resize();
      this.trans.resize();
    }
  }

  /* 連對加分：第 k 次連對（k ≥ 2）加 (k−1)×2 分，最多 10 分 */
  function comboBonus(k) { return k >= 2 ? Math.min(k - 1, 5) * 2 : 0; }

  /* 待機畫面副標：[1,2,3,5] → 單元 1～3、5 */
  function unitRange(bk, units) {
    if (!units.length) return '';
    // 依課本順序找連續段落；一上用「1-1～2-2」，二上用「單元 5～7」
    const pos = units.map(u => bk.unitIds.indexOf(u)).sort((a, b) => a - b);
    const no = p => bk.units[p].no;
    const parts = [];
    let a = pos[0], b = pos[0];
    for (let i = 1; i <= pos.length; i++) {
      const p = pos[i];
      if (p === b + 1) { b = p; continue; }
      parts.push(a === b ? no(a) : b === a + 1 ? `${no(a)}、${no(b)}` : `${no(a)}～${no(b)}`);
      a = b = p;
    }
    if (pos.length === bk.units.length) return '全冊';
    return (bk.unitWord ? bk.unitWord + ' ' : '') + parts.join('、');
  }

  /* 待機畫面主視覺：y = 2^x 與 y = log₂x 對稱於 y = x */
  const IDLE_SVG = (() => {
    const sx = x => 60 + x * 28, sy = y => 200 - y * 28;
    let e = '', l = '';
    for (let i = 0; i <= 60; i++) {
      const x = -2 + i * (4.4 / 60), y = Math.pow(2, x);
      e += (i ? 'L' : 'M') + sx(x).toFixed(1) + ' ' + sy(y).toFixed(1);
    }
    for (let i = 0; i <= 60; i++) {
      const y = -2 + i * (4.4 / 60), x = Math.pow(2, y);
      l += (i ? 'L' : 'M') + sx(x).toFixed(1) + ' ' + sy(y).toFixed(1);
    }
    let grid = '';
    for (let k = -2; k <= 7; k++) grid += `<path d="M${sx(k)} 0V260M0 ${sy(k)}H300" />`;
    return `<svg viewBox="0 0 300 260" aria-hidden="true">
      <g class="g">${grid}</g>
      <path class="ax" d="M0 ${sy(0)}H300M${sx(0)} 260V0" />
      <path class="yx" d="M${sx(-2.1)} ${sy(-2.1)}L${sx(7.2)} ${sy(7.2)}" />
      <path class="ce" d="${e}" />
      <path class="cl" d="${l}" />
      <text x="${sx(2.45)}" y="${sy(5.25)}" class="te">y = 2ˣ</text>
      <text x="${sx(5.05)}" y="${sy(1.7)}" class="tl">y = log₂x</text>
    </svg>`;
  })();

  LG.Zone = Zone;
})(window.LG);
