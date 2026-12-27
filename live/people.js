/* 教師端的「同學發言」小面板：誰開著麥克風、誰正在說話、個別開關聲音。可拖曳、可收起；檢視工具也用這一份
   o：{ list() 開著麥克風的同學, allow(uid, 開), allowAll(開), share(開), shared(), off() 停止接受語音 } */
export function peoplePanel(o) {
  const el = document.createElement('section'); el.className = 'lv-people'; el.hidden = true; el.setAttribute('aria-label', '同學發言');
  el.innerHTML = '<header><b>🙋 同學發言</b><span class="now" aria-live="polite"></span><button type="button" data-do="fold" title="收起或展開">▾</button></header><div class="body"><ul></ul><p class="none">還沒有同學開麥克風。學生平板上的「開啟麥克風」已經可以按了。</p><label><input type="checkbox" data-do="share"> 讓全班都聽到同學說話</label><div class="row"><button type="button" data-do="mute">全部靜音</button><button type="button" data-do="end">停止接受語音</button></div></div>';
  document.body.append(el); const ul = el.querySelector('ul'), now = el.querySelector('.now'), none = el.querySelector('.none'), share = el.querySelector('[data-do="share"]'), mute = el.querySelector('[data-do="mute"]'), rows = new Map(); let shown = [];
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const w = b.dataset.uid && shown.find(x => x.uid === b.dataset.uid);
    if (w) o.allow(w.uid, !w.on); else if (b.dataset.do === 'fold') { el.classList.toggle('fold'); b.textContent = el.classList.contains('fold') ? '▴' : '▾'; keep(); } else if (b.dataset.do === 'mute') o.allowAll(!shown.some(x => x.on)); else if (b.dataset.do === 'end') o.off(); draw();
  });
  share.onchange = () => { o.share(share.checked); draw(); };
  const head = el.querySelector('header'); let grab = null;
  const keep = () => { const r = el.getBoundingClientRect(); if (el.style.left) { el.style.left = Math.max(4, Math.min(innerWidth - r.width - 4, r.left)) + 'px'; el.style.top = Math.max(4, Math.min(innerHeight - r.height - 4, r.top)) + 'px'; } };
  head.onpointerdown = e => { if (e.target.closest('button')) return; const r = el.getBoundingClientRect(); grab = [e.clientX - r.left, e.clientY - r.top]; head.setPointerCapture(e.pointerId); };
  head.onpointermove = e => { if (!grab) return; Object.assign(el.style, { left: e.clientX - grab[0] + 'px', top: e.clientY - grab[1] + 'px', right: 'auto', bottom: 'auto' }); keep(); }; head.onpointerup = head.onpointercancel = () => { grab = null; }; addEventListener('resize', keep);
  function draw() {
    if (el.hidden) return; shown = o.list(); const ids = new Set(shown.map(w => w.uid)); for (const [u, r] of rows) if (!ids.has(u)) { r.li.remove(); rows.delete(u); }
    shown.forEach((w, i) => {
      let r = rows.get(w.uid); if (!r) { const li = document.createElement('li'); li.innerHTML = '<span class="seat"></span><i class="bar"><i></i></i><em></em><button type="button"></button>'; r = { li, seat: li.children[0], bar: li.querySelector('.bar i'), note: li.children[2], btn: li.children[3], v: 0 }; r.btn.dataset.uid = w.uid; rows.set(w.uid, r); }
      if (ul.children[i] !== r.li) ul.insertBefore(r.li, ul.children[i] || null); r.v = Math.max(w.level, r.v * .8); r.bar.style.transform = `scaleX(${r.v.toFixed(2)})`; r.li.className = (w.talking ? 'talk' : '') + (w.on ? '' : ' off');
      const put = (n, t) => { if (n.textContent !== t) n.textContent = t; }; put(r.seat, `${w.seat} 號`); put(r.note, w.wait ? '連線中' : !w.on ? '已關閉' : w.talking ? '說話中' : ''); put(r.btn, w.on ? '🔊 聲音開' : '🔇 聲音關'); r.btn.setAttribute('aria-pressed', w.on); r.btn.title = w.on ? `關掉 ${w.seat} 號的聲音` : `打開 ${w.seat} 號的聲音`;
    });
    none.hidden = !!shown.length; share.checked = o.shared(); mute.disabled = !shown.length; mute.textContent = shown.length && !shown.some(w => w.on) ? '全部打開' : '全部靜音';
    const t = shown.filter(w => w.talking).map(w => w.seat), s = t.length ? `${t.slice(0, 4).join('、')}${t.length > 4 ? '…' : ''} 號說話中` : shown.length ? `${shown.length} 人開著` : ''; if (now.textContent !== s) now.textContent = s; now.classList.toggle('talk', !!t.length);
  }
  const timer = setInterval(draw, 100);
  return { el, draw, show(v) { if (el.hidden === !v) return; el.hidden = !v; if (v) draw(); }, remove() { clearInterval(timer); el.remove(); } };
}
