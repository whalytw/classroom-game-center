import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import { getAuth, signInAnonymously } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import {
  getDatabase, ref, get, set, update, onValue, onChildAdded, onChildChanged
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-database.js';
import { firebaseConfig } from './firebase-config.js';
import { ask, tell } from './ask.js?v=1';
import { makeGraphSvg, computeYRange, evalTrig, normalizeGraphStyle } from './trig-graph.js?v=3.3';
import { createFormula, formulaPlainText } from './trig-math.js?v=3.3';

const app = initializeApp(firebaseConfig, 'trig-host-control');
const auth = getAuth(app);
const db = getDatabase(app);
const $ = id => document.getElementById(id);
const token = new URLSearchParams(location.search).get('t');
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const OPTION_IDS = ['A','B','C','D','E','F'];
const NORMAL_DURATIONS = [90,90,90,90,150,150,150];
const MIX_DURATION = 150;
const COUNTDOWN_MS = 3000;
const STAMP_MS = 1400;
const RESULT_REVIEW_MS = 5000;
const NORMAL_SKILLS = [
  ['horizontal-shift','左右平移'],
  ['vertical-shift','上下平移'],
  ['horizontal-scale','左右伸縮'],
  ['vertical-scale','上下伸縮'],
  ['horizontal-shift-scale','左右平移＋左右伸縮'],
  ['vertical-shift-horizontal-scale','上下平移＋左右伸縮'],
  ['all','左右平移＋左右伸縮＋上下平移＋上下伸縮']
];
const TYPE_LABEL = { sin:'sin', cos:'cos', tan:'tan' };
const H_CHOICES = [
  [-Math.PI,'−π'],[-3*Math.PI/4,'−3π/4'],[-2*Math.PI/3,'−2π/3'],[-Math.PI/2,'−π/2'],[-Math.PI/3,'−π/3'],[-Math.PI/4,'−π/4'],
  [Math.PI/4,'π/4'],[Math.PI/3,'π/3'],[Math.PI/2,'π/2'],[2*Math.PI/3,'2π/3'],[3*Math.PI/4,'3π/4'],[Math.PI,'π']
];
const A_CHOICES = [[0.5,'1/2'],[2/3,'2/3'],[1.5,'3/2'],[2,'2'],[2.5,'5/2'],[3,'3']];
const B_CHOICES = [[1/3,'1/3'],[0.5,'1/2'],[2/3,'2/3'],[1.5,'3/2'],[2,'2'],[3,'3']];
const K_CHOICES = [-3,-2,-1,1,2,3];

let pass = null;
let roomCode = null;
let hostUid = null;
let players = {};
let activePlayers = {};
let scores = {};
let aims = {};
let answers = {};
let shotSeqSeen = new Map();
let typeQueue = [];
let sessionMode = 'normal';
let totalRounds = 7;
let roundNumber = 0;
let round = { status:'waiting', roundId:null, startedAt:0, endsAt:0, remainingMs:0, functionType:null, skillKey:null, skillLabel:'—' };
let roundOptions = [];
let correctByUid = {};
let engineTimer = null;
let uiTimer = null;
let settling = false;
let soundEnabled = true;
let visualTheme = 'classic';
let graphStyle={}, graphView=null, graphSyncTimer=null, rosterSignature='';
let pendingRoster={}, sidebarWidth=300, sidebarSide='right';
let audioCtx = null;
let serverOffset = 0;
let starting = false;
let lastCountdownBeat = null;
let autoNextTimer = null;
let durationsByMode = {normal:[...NORMAL_DURATIONS],mix:Array(5).fill(MIX_DURATION)};
let sessionDurations = [...NORMAL_DURATIONS];
let cueNodes = [];
const serverNow = () => Date.now() + serverOffset;
const roundName = n => `第${['零','一','二','三','四','五','六','七'][n] || n}關`;
function roundUids() { return Object.keys(correctByUid).filter(uid => players[uid] && activePlayers[uid] === true); }
function rosterLocked() { return starting || ['countdown','running','paused','settling'].includes(round.status); }
function reportError(e) { setFatal('error', `操作未完成：${e?.message || '連線異常'}。請確認連線後重試。`); }

function safeText(s) { return String(s ?? '').replace(/[&<>\'\"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
function randInt(min,max) { return Math.floor(Math.random()*(max-min+1))+min; }
function choice(arr) { return arr[randInt(0,arr.length-1)]; }
function shuffle(arr) { const a=[...arr]; for(let i=a.length-1;i>0;i--){const j=randInt(0,i);[a[i],a[j]]=[a[j],a[i]];} return a; }
function activeUids() { return Object.keys(players).filter(uid => activePlayers[uid] === true); }
function activeCount() { return activeUids().length; }
function fmtScore(v) { return Number(v||0).toLocaleString('zh-TW'); }
function setFatal(type,text) { $('fatalNotice').className=`notice ${type} trig-notice`; $('fatalNotice').textContent=text; }
function isHostAuthorized() { return !!roomCode && !!hostUid; }

function hostAccessConditionPath() { return `roomHosts/${roomCode}/${hostUid}`; }

async function boot() {
  try {
    if (!token) throw new Error('網址中沒有教師控制通行證。');
    const cred = await signInAnonymously(auth);
    hostUid = cred.user.uid;
    onValue(ref(db,'.info/serverTimeOffset'),snap=>{serverOffset=Number(snap.val())||0;});
    const passSnap = await get(ref(db, `hostPasses/${token}`));
    if (!passSnap.exists()) throw new Error('教師控制連結不存在、已關閉或已到期。');
    pass = passSnap.val();
    if (pass.gameId !== 'trig-graph-shooter') throw new Error('這個教師連結不是「三角函數圖形射擊」房間。');
    roomCode = pass.roomCode;
    await set(ref(db, hostAccessConditionPath()), { hostToken:token, joinedAt:Date.now() });

    $('roomCode').textContent=roomCode;
    $('qrRoomCode').textContent=roomCode;
    $('hostStatus').textContent='控制連線有效';
    $('hostGame').classList.remove('hidden');
    setFatal('ok','教師控制端已連線。學生可掃 QR Code 加入。');

    loadLocalSettings();
    renderDurationSettings();
    bindControls();
    bindGraphSettings();bindSidebar();
    await setupStudentQr();
    subscribePassValidity();
    subscribePlayers();
    subscribeActivePlayers();
    subscribeScores();
    subscribeAims();
    subscribeShots();
    subscribeAnswers();
    await restoreExistingSession();
    startUiClock();
    updateUI();
  } catch (e) {
    setFatal('error', e?.message || '無法開啟教師控制頁。');
  }
}

function loadLocalSettings() {
  try { visualTheme = localStorage.getItem('trigGraphTheme') === 'tech' ? 'tech' : 'classic'; } catch {}
  try{const saved=JSON.parse(localStorage.getItem('trigRoundDurations')||'null');if(saved)durationsByMode={normal:normalizeDurations(saved.normal,'normal'),mix:normalizeDurations(saved.mix,'mix')};}catch{}
  try{graphStyle=JSON.parse(localStorage.getItem('trigGraphStyle')||'{}');pendingRoster=JSON.parse(localStorage.getItem(`trigPendingRoster:${token}`)||'{}');}catch{}
  sessionDurations=[...durationsByMode[sessionMode]];
  $('themeSelect').value = visualTheme;
  applyTheme();
}

function bindControls() {
  $('normalModeBtn').addEventListener('click',()=>setSessionMode('normal'));
  $('mixModeBtn').addEventListener('click',()=>setSessionMode('mix'));
  $('themeSelect').addEventListener('change',()=>{
    visualTheme=$('themeSelect').value==='tech'?'tech':'classic';
    try { localStorage.setItem('trigGraphTheme',visualTheme); } catch {}
    applyTheme();
  });
  $('soundToggle').addEventListener('change',()=>{soundEnabled=$('soundToggle').checked;if(soundEnabled)ensureAudio();else stopCue();});
  $('startGameBtn').addEventListener('click',startNewGame);
  $('fsStartBtn').addEventListener('click',startNewGame);
  $('pauseBtn').addEventListener('click',pauseRound);
  $('resumeBtn').addEventListener('click',resumeRound);
  $('settleBtn').addEventListener('click',()=>round.status==='settling'?retrySettlement():settleRound(false));
  $('nextRoundBtn').addEventListener('click',startNextRound);
  $('stopGameBtn').addEventListener('click',stopWholeGame);
  $('fsStopBtn').addEventListener('click',stopWholeGame);
  $('fullscreenBtn').addEventListener('click',toggleFullscreen);
  $('fsPauseResumeBtn').addEventListener('click',()=>round.status==='paused'?resumeRound():pauseRound());
  $('fsSettleBtn').addEventListener('click',()=>round.status==='settling'?retrySettlement():settleRound(false));
  $('fsNextBtn').addEventListener('click',startNextRound);
  $('crosshairToggle').addEventListener('change',renderCrosshairs);
  $('selectAllBtn').addEventListener('click',()=>setAllPlayersActive(true));
  $('selectNoneBtn').addEventListener('click',()=>setAllPlayersActive(false));
  $('resetAllScoresBtn').addEventListener('click',async()=>{if(await ask('確定將所有已加入學生的總分歸零？'))resetAllScores();});
  $('qrBtn').addEventListener('click',()=>$('qrDialog').showModal?.());
  $('closeQrBtn').addEventListener('click',()=>$('qrDialog').close?.());
  $('copyJoinUrlBtn').addEventListener('click',async()=>{
    const value=$('studentJoinUrl').value;if(!value)return;
    await navigator.clipboard.writeText(value);const b=$('copyJoinUrlBtn'),old=b.textContent;b.textContent='已複製';setTimeout(()=>b.textContent=old,900);
  });
}

function applyTheme() { $('trigStage').classList.toggle('theme-tech',visualTheme==='tech');if(roundOptions.length)renderGraphs(roundOptions,round.functionType);renderGraphSettings(); }

function setSessionMode(mode) {
  if (['running','paused'].includes(round.status) || roundNumber>0 && round.status!=='finished') return;
  sessionMode = mode==='mix'?'mix':'normal';
  sessionDurations=[...durationsByMode[sessionMode]];renderDurationSettings();
  totalRounds = sessionMode==='mix'?5:7;
  $('normalModeBtn').classList.toggle('active',sessionMode==='normal');
  $('mixModeBtn').classList.toggle('active',sessionMode==='mix');
  $('modeBadge').textContent=sessionMode==='mix'?'混搭版':'普通版';
  $('startGameBtn').textContent='開始第 1 關';
  updateUI();
}

function selectedTypes() {
  const arr=[];
  if($('sinToggle').checked)arr.push('sin');
  if($('cosToggle').checked)arr.push('cos');
  if($('tanToggle').checked)arr.push('tan');
  return arr;
}

function buildBalancedTypeQueue(count, allowed) {
  const base=[];
  for(let i=0;i<count;i++)base.push(allowed[i%allowed.length]);
  return shuffle(base);
}

function roundSkillFor(n) {
  if(sessionMode==='mix') return ['all','平移＋伸縮綜合'];
  return NORMAL_SKILLS[n-1] || NORMAL_SKILLS[NORMAL_SKILLS.length-1];
}
function normalizeDurations(values,mode){
  const defaults=mode==='mix'?Array(5).fill(MIX_DURATION):NORMAL_DURATIONS;
  return defaults.map((fallback,i)=>{const n=Number(values?.[i]);return Number.isInteger(n)&&n>=60&&n<=300&&n%15===0?n:fallback;});
}
function renderDurationSettings(){
  const inputs=$('durationInputs');inputs.replaceChildren();
  durationsByMode[sessionMode].forEach((seconds,i)=>{
    const label=document.createElement('label');label.textContent=`第 ${i+1} 關`;
    const select=document.createElement('select');select.id=`roundDuration${i+1}`;select.setAttribute('aria-label',`第 ${i+1} 關作答秒數`);
    for(let n=60;n<=300;n+=15){const option=document.createElement('option');option.value=String(n);option.textContent=`${n} 秒`;select.appendChild(option);}
    select.value=String(seconds);
    select.addEventListener('change',()=>{
      if(starting||roundNumber>0&&round.status!=='finished')return;
      durationsByMode[sessionMode][i]=Number(select.value);sessionDurations=[...durationsByMode[sessionMode]];
      try{localStorage.setItem('trigRoundDurations',JSON.stringify(durationsByMode));}catch{}
    });label.appendChild(select);inputs.appendChild(label);
  });
}
function roundDurationFor(n){return sessionDurations[n-1]||(sessionMode==='mix'?MIX_DURATION:(NORMAL_DURATIONS[n-1]||150));}
function buildAssignmentOptions(count){
  const order=shuffle(roundOptions);
  return Array.from({length:count},(_,i)=>order[i%order.length]);
}

async function setupStudentQr() {
  let joinToken=pass?.joinToken||null;
  if(!joinToken){
    try{const snap=await get(ref(db,`rooms/${roomCode}`));joinToken=snap.val()?.joinToken||null;}catch{}
  }
  if(!joinToken){$('qrBtn').disabled=true;$('qrHint').textContent='此房間尚未取得學生通行證。';return;}
  const url=new URL('./trig-join.html',window.location.href);url.search='';url.searchParams.set('t',joinToken);
  $('studentJoinUrl').value=url.href;
  $('hostQr').replaceChildren();
  if(window.QRCode)new QRCode($('hostQr'),{text:url.href,width:250,height:250});
}

function subscribePassValidity() {
  onValue(ref(db,`hostPasses/${token}`),snap=>{
    if(!snap.exists()){setFatal('error','房間已關閉或教師通行證已失效。');disableAllControls();}
  });
}
function subscribePlayers(){onValue(ref(db,`playerAccess/${roomCode}`),snap=>{players=snap.val()||{};renderRoster();renderLeaderboard();renderCrosshairs();updateUI();});}
function subscribeActivePlayers(){onValue(ref(db,`activePlayers/${roomCode}`),snap=>{activePlayers=snap.val()||{};renderRoster();renderLeaderboard();renderCrosshairs();updateUI();});}
function subscribeScores(){onValue(ref(db,`scores/${roomCode}`),snap=>{scores=snap.val()||{};renderRoster();renderLeaderboard();});}
function subscribeAims(){onValue(ref(db,`playerAim/${roomCode}`),snap=>{aims=snap.val()||{};renderCrosshairs();});}
function subscribeAnswers(){onValue(ref(db,`trigAnswers/${roomCode}`),snap=>{answers=snap.val()||{};renderRoster();updateUI();checkAllLocked();},reportError);}
function checkAllLocked(){
  if(round.status!=='running'||settling||starting)return;
  const uids=roundUids();
  if(uids.length>0&&uids.every(uid=>validAnswer(answers[uid])))void settleRound(false,'all-locked');
}
function validAnswer(a){return !!(a&&a.roundId===round.roundId&&OPTION_IDS.includes(a.optionId)&&Number.isFinite(a.lockedAt)&&a.lockedAt>=round.startedAt&&a.lockedAt<=round.endsAt);}
function subscribeShots(){
  const shotsRef=ref(db,`playerShots/${roomCode}`);
  const handle=snap=>{
    const uid=snap.key,shot=snap.val();
    if(!uid||!shot||!Number.isFinite(shot.seq))return;
    const last=shotSeqSeen.get(uid)||0;if(shot.seq<=last)return;shotSeqSeen.set(uid,shot.seq);
    if(round.status!=='running'||activePlayers[uid]!==true||!correctByUid[uid]||serverNow()>=round.endsAt)return;
    if(!Number.isFinite(shot.shotAt)||shot.shotAt<round.startedAt-1000)return;
    if(answers[uid]?.roundId===round.roundId)return;
    handleShot(uid,shot);
  };
  onChildAdded(shotsRef,handle);onChildChanged(shotsRef,handle);
}

async function restoreExistingSession() {
  try {
    const stateSnap=await get(ref(db,`gameState/${roomCode}`));
    const state=stateSnap.val();
    if(!state||state.gameId!=='trig-graph-shooter')return;
    sessionMode=state.sessionMode==='mix'?'mix':'normal';
    sessionDurations=normalizeDurations(state.roundDurations,sessionMode);
    durationsByMode[sessionMode]=[...sessionDurations];renderDurationSettings();
    totalRounds=Number(state.totalRounds)||(sessionMode==='mix'?5:7);
    roundNumber=Number(state.roundNumber)||0;
    typeQueue=Array.isArray(state.typeQueue)?state.typeQueue:[];
    soundEnabled=state.soundEnabled!==false;$('soundToggle').checked=soundEnabled;
    graphStyle=state.graphView?.style||graphStyle;
    visualTheme=state.visualTheme==='tech'?'tech':'classic';$('themeSelect').value=visualTheme;applyTheme();
    round={
      status:state.status||'waiting',roundId:state.roundId||null,startedAt:Number(state.startedAt||0),endsAt:Number(state.endsAt||0),
      remainingMs:Number(state.remainingMs||0),functionType:state.functionType||null,skillKey:state.skillKey||null,skillLabel:state.skillLabel||'—',
      durationMs:Number(state.durationMs)||roundDurationFor(roundNumber)*1000, countdownEndsAt:Number(state.countdownEndsAt)||0,
      pauseStartedAt:Number(state.pauseStartedAt)||0, pauseWindows:state.pauseWindows||[],
      completionEndsAt:Number(state.completionEndsAt)||0, finishAfter:!!state.finishAfter, completionReason:state.completionReason||'',nextRoundAt:Number(state.nextRoundAt)||0
    };
    if(round.roundId){
      const privSnap=await get(ref(db,`trigPrivate/${roomCode}`));
      const priv=privSnap.val();
      if(priv?.roundId===round.roundId){
        roundOptions=Array.isArray(priv.options)?priv.options:Object.values(priv.options||{});
        correctByUid=priv.correctByUid||{};
        if(roundOptions.length===6)renderGraphs(roundOptions,round.functionType);
      }
    }
    if(['countdown','running','paused'].includes(round.status)){
      if(round.status!=='paused') engineTimer=setInterval(engineTick,120);
      $('fieldOverlay').classList.toggle('hidden',round.status==='running');
      if(round.status==='countdown')renderCountdown();
      if(round.status==='paused')showFieldOverlay('本關暫停','按「繼續」恢復作答。');
    }
    if(round.status==='settling')void settleRound(round.finishAfter,round.completionReason,true);
    if(round.status==='round-ended'){round.nextRoundAt=round.nextRoundAt||serverNow()+RESULT_REVIEW_MS;startAutoNext();}
    if(['round-ended','finished'].includes(round.status))showFieldOverlay(round.status==='finished'?'遊戲完成！':`${roundName(roundNumber)}結算完成`,'請看右側排行榜。');
  } catch(e) { reportError(e); }
}

async function startNewGame() {
  if(starting||settling||['countdown','running','paused','settling','round-ended'].includes(round.status))return;
  ensureAudio(); // The click unlocks audio before any asynchronous Firebase work.
  const types=selectedTypes();
  if(!types.length){tell('請至少勾選 sin、cos、tan 其中一種題型。');return;}
  try{await applyPendingRoster();}catch(e){reportError(e);return;}
  if(!activeCount()){tell('請先在右側學生名單勾選至少 1 位本局參加學生。');return;}
  starting=true;updateUI();
  try{
    stopAutoNext();sessionDurations=[...durationsByMode[sessionMode]];
    totalRounds=sessionMode==='mix'?5:7;
    typeQueue=buildBalancedTypeQueue(totalRounds,types);
    await resetActiveScores();
    await clearTrigRoundData();
    roundNumber=0;round={status:'waiting',roundId:null};
    await prepareRound();
  }catch(e){reportError(e);}
  finally{starting=false;updateUI();}
}

async function startNextRound() {
  if(starting||settling||round.status!=='round-ended')return;
  if(roundNumber>=totalRounds)return;
  stopAutoNext();
  try{await applyPendingRoster();}catch(e){reportError(e);return;}
  if(!activeCount()){showFieldOverlay('尚無參賽學生','請先勾選參賽學生，再按「立即下一關」。');return;}
  ensureAudio();starting=true;updateUI();
  try{await prepareRound();}catch(e){reportError(e);if(round.status==='round-ended')showFieldOverlay('下一關尚未開始','請確認連線或參賽名單，再按「立即下一關」。');}
  finally{starting=false;updateUI();}
}

async function prepareRound(){
  const previous={round,roundNumber,roundOptions,correctByUid};
  const nextNumber=roundNumber+1;
  const functionType=typeQueue[nextNumber-1]||choice(selectedTypes().length?selectedTypes():['sin']);
  const [skillKey,skillLabel]=roundSkillFor(nextNumber);
  const durationMs=roundDurationFor(nextNumber)*1000;
  const options=generateOptions(functionType,skillKey,6);
  if(options.length!==6)throw new Error('題目生成失敗，請再按一次。');
  const uids=shuffle(activeUids());
  roundNumber=nextNumber;
  roundOptions=options.map((p,i)=>({...p,id:OPTION_IDS[i]}));
  correctByUid={};
  const now=serverNow();
  round={status:'countdown',roundId:crypto.randomUUID?crypto.randomUUID():`${now}-${Math.random()}`,
    startedAt:0,endsAt:0,remainingMs:durationMs,durationMs,countdownEndsAt:0,
    pauseWindows:[],pauseStartedAt:0,functionType,skillKey,skillLabel};
  const writes={},assignments={},assignedOptions=buildAssignmentOptions(uids.length);
  for(const key of ['trigAnswers','trigCandidates','trigResults'])writes[`${key}/${roomCode}`]=null;
  uids.forEach((uid,i)=>{
    const option=assignedOptions[i];correctByUid[uid]=option.id;
    assignments[uid]={roundId:round.roundId,roundNumber,functionType,formulaText:formulaText(option),formula:createFormula(option),assignedAt:now};
  });
  writes[`trigAssignments/${roomCode}`]=assignments;
  writes[`trigPrivate/${roomCode}`]={roundId:round.roundId,roundNumber,functionType,skillKey,skillLabel,
    options:roundOptions,correctByUid,typeQueue,totalRounds,sessionMode};
  writes[`gameState/${roomCode}`]=gameStatePayload();
  showFieldOverlay('題目準備中','請看手機上的題目');
  try{await update(ref(db),writes);}
  catch(e){({round,roundNumber,roundOptions,correctByUid}=previous);throw e;}
  answers={};renderGraphs(roundOptions,functionType);
  // Start the full three seconds only after the assignment write is acknowledged.
  round.countdownEndsAt=serverNow()+COUNTDOWN_MS;lastCountdownBeat=null;
  renderCountdown();updateUI();
  stopEngine();engineTimer=setInterval(engineTick,100);
  await writeGameState();
}

function showFieldOverlay(title,text,kind=''){
  const overlay=$('fieldOverlay');overlay.className=`trig-field-overlay ${kind}`;
  $('overlayTitle').textContent=title;$('overlayText').textContent=text;
}
function renderCountdown(){
  const beat=Math.max(1,Math.ceil((round.countdownEndsAt-serverNow())/1000));
  showFieldOverlay(round.countdownEndsAt?String(beat):'題目準備中','請看手機上的題目',round.countdownEndsAt?'trig-countdown':'');
  if(round.countdownEndsAt&&beat!==lastCountdownBeat){lastCountdownBeat=beat;if(soundEnabled)tone(660,.14);}
}
function stopEngine(){if(engineTimer)clearInterval(engineTimer);engineTimer=null;}
async function beginTimedRound(){
  if(round.status!=='countdown'||starting)return;
  starting=true;
  const now=serverNow();round.status='running';round.startedAt=now;round.endsAt=now+round.durationMs;round.remainingMs=round.durationMs;
  try{
    await writeGameState();
    $('fieldOverlay').className='trig-field-overlay hidden';
    $('roundMessage').textContent=`${roundName(roundNumber)}進行中：${round.skillLabel}。請看手機上的題目。`;
    playStartSound();
  }catch(e){round.status='countdown';round.countdownEndsAt=serverNow()+COUNTDOWN_MS;reportError(e);}
  finally{starting=false;updateUI();}
}
function engineTick(){
  if(round.status==='countdown'){
    if(!round.countdownEndsAt)round.countdownEndsAt=serverNow()+COUNTDOWN_MS;
    if(serverNow()>=round.countdownEndsAt)void beginTimedRound();else renderCountdown();
    return;
  }
  if(round.status!=='running'||starting)return;
  round.remainingMs=Math.max(0,round.endsAt-serverNow());
  if(round.remainingMs<=0)void settleRound(false,'timeout');else checkAllLocked();
}

async function pauseRound(){
  if(round.status!=='running'||starting||settling)return;
  const before={...round};starting=true;
  const now=serverNow();round.remainingMs=Math.max(0,round.endsAt-now);round.pauseStartedAt=now;round.status='paused';updateUI();
  try{await writeGameState();stopEngine();showFieldOverlay('本關暫停','按「繼續」恢復作答。');}
  catch(e){round=before;reportError(e);}
  finally{starting=false;updateUI();}
}
async function resumeRound(){
  if(round.status!=='paused'||starting||settling)return;
  ensureAudio();const now=serverNow(),before={...round};starting=true;
  round.pauseWindows=Object.values(round.pauseWindows||{});
  if(round.pauseStartedAt)round.pauseWindows.push({start:round.pauseStartedAt,end:now});
  round.pauseStartedAt=0;round.status='running';round.endsAt=now+Math.max(0,round.remainingMs);updateUI();
  try{await writeGameState();$('fieldOverlay').className='trig-field-overlay hidden';stopEngine();engineTimer=setInterval(engineTick,100);}
  catch(e){round=before;reportError(e);}
  finally{starting=false;updateUI();checkAllLocked();}
}
async function stopWholeGame(){
  if(starting||settling)return;
  if(!await ask('確定停止整場遊戲？已鎖定的本關答案仍會先結算，之後不再進入下一關。'))return;
  if(starting||settling||round.status==='finished')return; // 詢問期間遊戲照常進行，狀況可能已改變
  stopAutoNext();
  if(['countdown','running','paused'].includes(round.status))await settleRound(true,'stopped');
  else await finishWholeGame();
}

function remainingAtLock(lockedAt){
  const pausedMs=Object.values(round.pauseWindows||{}).reduce((sum,p)=>sum+Math.max(0,Math.min(lockedAt,p.end)-p.start),0);
  return clamp(Math.ceil(((round.durationMs||roundDurationFor(roundNumber)*1000)-(lockedAt-round.startedAt-pausedMs))/1000),0,(round.durationMs||roundDurationFor(roundNumber)*1000)/1000);
}
async function settleRound(finishAfter=false,reason='manual',restoring=false) {
  if(settling||starting||(!restoring&&!['countdown','running','paused'].includes(round.status)))return;
  settling=true;stopEngine();
  if(round.status==='running')round.remainingMs=Math.max(0,round.endsAt-serverNow());
  round.status='settling';round.finishAfter=finishAfter;round.completionReason=reason;
  if(!restoring)round.completionEndsAt=serverNow()+STAMP_MS;
  showFieldOverlay(`${roundName(roundNumber)}完成`,reason==='all-locked'?'全員已鎖定答案，準備對答案與結算分數':'準備對答案與結算分數','trig-completion');
  $('roundMessage').textContent=`${roundName(roundNumber)}完成，正在結算。`;updateUI();
  if(soundEnabled&&!restoring)tone(160,.18);
  try{
    // Close submissions before reading the final authoritative answer snapshot.
    await writeGameState();
    const [answerSnap,scoreSnap]=await Promise.all([get(ref(db,`trigAnswers/${roomCode}`)),get(ref(db,`scores/${roomCode}`))]);
    answers=answerSnap.val()||{};scores=scoreSnap.val()||{};
    const uids=roundUids(),now=serverNow(),writes={};let correctCount=0;
    for(const uid of uids){
      const a=answers[uid],valid=validAnswer(a),chosen=valid?a.optionId:null;
      const correctOption=correctByUid[uid]||null,correct=valid&&chosen===correctOption;
      const roundScore=correct?remainingAtLock(a.lockedAt):0;
      if(correct)correctCount++;
      const old=scores[uid]||{seat:Number(players[uid]?.seat||0),score:0};
      // An interrupted settlement can safely retry without adding points twice.
      const total=old.lastScoredRoundId===round.roundId?Number(old.score||0):Number(old.score||0)+roundScore;
      writes[`scores/${roomCode}/${uid}`]={...old,score:total,lastRoundScore:roundScore,lastRound:roundNumber,lastScoredRoundId:round.roundId,updatedAt:now};
      writes[`trigResults/${roomCode}/${uid}`]={roundId:round.roundId,roundNumber,correct,roundScore,totalScore:total,chosenOption:chosen,correctOption,finishedAt:now};
    }
    // Keep both results and leaderboard hidden until the completion stamp has landed.
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,round.completionEndsAt-serverNow())));
    const finalStatus=(finishAfter||roundNumber>=totalRounds)?'finished':'round-ended';
    writes[`trigCandidates/${roomCode}`]=null;
    round.nextRoundAt=finalStatus==='round-ended'?serverNow()+RESULT_REVIEW_MS:0;
    writes[`gameState/${roomCode}`]=gameStatePayload({status:finalStatus});
    await update(ref(db),writes);round.status=finalStatus;
    showFieldOverlay(finalStatus==='finished'?'遊戲完成！':`${roundName(roundNumber)}結算完成`,
      `答對 ${correctCount}/${uids.length} 人。${finalStatus==='finished'?'請看右側最終排行榜。':'5 秒後自動進入下一關。'}`);
    $('roundMessage').textContent=finalStatus==='finished'?'整場遊戲完成。排行榜已依總分排序。':`${roundName(roundNumber)}已結算；5 秒後自動進入第 ${roundNumber+1} 關。`;
    if(finalStatus==='finished')playFinishSound();else startAutoNext();
  }catch(e){
    reportError(e);showFieldOverlay('結算尚未完成','請確認網路連線，按右側或上方「重試結算」。');
  }finally{settling=false;updateUI();}
}
function stopAutoNext(){if(autoNextTimer)clearInterval(autoNextTimer);autoNextTimer=null;}
function startAutoNext(){
  stopAutoNext();
  autoNextTimer=setInterval(()=>{
    if(round.status!=='round-ended'){stopAutoNext();return;}
    const seconds=Math.max(0,Math.ceil((round.nextRoundAt-serverNow())/1000));
    $('overlayText').textContent=`請查看手機答案與分數。${seconds} 秒後自動進入第 ${roundNumber+1} 關。`;
    $('roundMessage').textContent=`${roundName(roundNumber)}已結算；${seconds} 秒後自動進入下一關。`;
    if(seconds===0&&!starting&&!settling)void startNextRound();
  },100);
}
async function retrySettlement(){await settleRound(round.finishAfter,round.completionReason,true);}
async function finishWholeGame(){
  stopAutoNext();round.nextRoundAt=0;round.status='finished';stopEngine();try{await writeGameState();}catch(e){reportError(e);}
  showFieldOverlay('遊戲完成！','請查看右側最終排行榜。');playFinishSound();updateUI();
}
function gameStatePayload(extra={}){
  return {gameId:'trig-graph-shooter',status:round.status,sessionMode,totalRounds,roundNumber,typeQueue,roundDurations:sessionDurations,nextRoundAt:round.nextRoundAt||0,
    roundId:round.roundId,startedAt:round.startedAt||null,endsAt:round.endsAt||null,
    remainingMs:Math.max(0,Math.round(round.remainingMs||0)),durationMs:round.durationMs||0,
    countdownEndsAt:round.countdownEndsAt||0,pauseStartedAt:round.pauseStartedAt||0,pauseWindows:round.pauseWindows||[],
    completionEndsAt:round.completionEndsAt||0,finishAfter:!!round.finishAfter,completionReason:round.completionReason||'',
    functionType:round.functionType||null,skillKey:round.skillKey||null,skillLabel:round.skillLabel||'—',
    graphView,soundEnabled,visualTheme,controllerUid:hostUid,updatedAt:serverNow(),...extra};
}
async function writeGameState(){if(isHostAuthorized())await set(ref(db,`gameState/${roomCode}`),gameStatePayload());}

async function clearTrigRoundData(){
  const writes={};
  for(const key of ['trigAssignments','trigPrivate','trigCandidates','trigAnswers','trigResults'])writes[`${key}/${roomCode}`]=null;
  await update(ref(db),writes);
}

function updateUI(){
  const running=round.status==='running',paused=round.status==='paused',inRound=running||paused;
  const busy=starting||settling||round.status==='countdown'||round.status==='settling';
  $('normalModeBtn').classList.toggle('active',sessionMode==='normal');$('mixModeBtn').classList.toggle('active',sessionMode==='mix');
  $('modeBadge').textContent=sessionMode==='mix'?'混搭版':'普通版';
  $('roundMetric').textContent=roundNumber?`${roundNumber}/${totalRounds}`:'—';
  $('roundTitle').textContent=roundNumber?`第 ${roundNumber} 關`:'尚未開始';
  $('roundSkill').textContent=round.skillLabel||'—';
  $('functionTypeLabel').textContent=round.functionType?TYPE_LABEL[round.functionType]:'—';
  const participants=roundNumber?roundUids():activeUids();
  const locked=participants.filter(uid=>validAnswer(answers[uid])).length;
  $('lockedMetric').textContent=`${locked}/${participants.length}`;
  $('fsLockedMetric').textContent=$('lockedMetric').textContent;
  $('timer').textContent=String(Math.ceil(Math.max(0,round.remainingMs||0)/1000));
  $('fsTimer').textContent=$('timer').textContent;
  $('playerCount').textContent=`${Object.keys(players).length} 人`;
  $('pauseBtn').disabled=!running||busy;$('resumeBtn').disabled=busy;$('resumeBtn').classList.toggle('hidden',!paused);
  $('settleBtn').disabled=settling||starting||(!inRound&&round.status!=='settling');
  $('settleBtn').textContent=round.status==='settling'&&!settling?'重試結算':'提前結算本關';$('nextRoundBtn').classList.toggle('hidden',round.status!=='round-ended');
  $('stopGameBtn').disabled=busy||roundNumber===0||round.status==='finished';
  $('fsStopBtn').disabled=$('stopGameBtn').disabled;
  $('startGameBtn').disabled=busy||inRound||round.status==='round-ended';
  $('startGameBtn').textContent=round.status==='finished'?'重新開始整場':roundNumber===0?'開始第 1 關':'重新開始整場';
  $('fsStartBtn').disabled=$('startGameBtn').disabled;
  $('fsStartBtn').textContent=$('startGameBtn').textContent;
  $('fsStartBtn').classList.toggle('hidden',roundNumber>0&&round.status!=='finished');
  $('fsPauseResumeBtn').disabled=!inRound||busy;$('fsPauseResumeBtn').textContent=paused?'繼續':'暫停';
  $('fsSettleBtn').disabled=$('settleBtn').disabled;$('fsSettleBtn').textContent=round.status==='settling'&&!settling?'重試結算':'結算';
  $('fsNextBtn').disabled=busy||round.status!=='round-ended';$('nextRoundBtn').disabled=busy;
  $('resetAllScoresBtn').disabled=rosterLocked();
  for(const id of ['selectAllBtn','selectNoneBtn','selectAllCheck'])$(id).disabled=starting||settling;
  const lockSettings=starting||roundNumber>0&&round.status!=='finished';
  for(const id of ['normalModeBtn','mixModeBtn','sinToggle','cosToggle','tanToggle'])$(id).disabled=lockSettings;
  $('durationSettings').disabled=lockSettings;
  $('gameStatusBadge').className=`badge ${running?'active':paused?'scheduled':'closed'}`;
  $('gameStatusBadge').textContent=round.status==='countdown'?'倒數中':round.status==='settling'?'結算中':running?'進行中':paused?'暫停':round.status==='round-ended'?'本關結束':round.status==='finished'?'已完成':'等待';

  renderLeaderboard();renderRoster();renderCrosshairs();
}

function startUiClock(){
  if(uiTimer)clearInterval(uiTimer);
  uiTimer=setInterval(()=>{
    if(round.status==='running')round.remainingMs=Math.max(0,round.endsAt-serverNow());
    $('timer').textContent=String(Math.ceil(Math.max(0,round.remainingMs||0)/1000));
    updateUI();
  },250);
}

async function toggleFullscreen(){
  ensureAudio();
  try{if(!document.fullscreenElement)await $('trigStage').requestFullscreen?.();else await document.exitFullscreen?.();}catch{}
}
function disableAllControls(){document.querySelectorAll('button,input,select').forEach(el=>el.disabled=true);}

async function handleShot(uid,shot){
  const hit=findGraphHit(clamp(Number(shot.x),0,1),clamp(Number(shot.y),0,1));
  if(!hit)return;
  await set(ref(db,`trigCandidates/${roomCode}/${uid}`),{roundId:round.roundId,roundNumber,optionId:hit,createdAt:Date.now()});
  showShotPulse(hit,players[uid]?.seat||'?');
}

function findGraphHit(x,y){
  const field=$('gameField').getBoundingClientRect();const px=field.left+x*field.width,py=field.top+y*field.height;
  for(const card of $('graphGrid').querySelectorAll('.trig-graph-card')){const r=card.getBoundingClientRect();if(px>=r.left&&px<=r.right&&py>=r.top&&py<=r.bottom)return card.dataset.optionId;}
  return null;
}
function showShotPulse(optionId,seat){
  const card=$('graphGrid').querySelector(`[data-option-id="${optionId}"]`);if(!card)return;
  const field=$('gameField').getBoundingClientRect(),r=card.getBoundingClientRect();
  const el=document.createElement('div');el.className='shot-effect correct';el.style.left=`${((r.left+r.width/2-field.left)/field.width)*100}%`;el.style.top=`${((r.top+r.height/2-field.top)/field.height)*100}%`;el.textContent=`${seat}號 → ${optionId}`;$('effectsLayer').appendChild(el);setTimeout(()=>el.remove(),650);
}

function renderCrosshairs(){
  const layer=$('crosshairsLayer');layer.replaceChildren();if(!$('crosshairToggle').checked)return;
  const now=Date.now();
  for(const [uid,a] of Object.entries(aims)){
    if(!players[uid]||activePlayers[uid]!==true||!correctByUid[uid]||!['countdown','running','paused'].includes(round.status)||answers[uid]?.roundId===round.roundId)continue;if(!Number.isFinite(a.x)||!Number.isFinite(a.y))continue;if(Number.isFinite(a.updatedAt)&&now-a.updatedAt>15000)continue;
    const el=document.createElement('div');el.className='player-crosshair';el.style.left=`${clamp(a.x,0,1)*100}%`;el.style.top=`${clamp(a.y,0,1)*100}%`;el.style.setProperty('--seat-hue',String(((Number(players[uid].seat)||1)*47)%360));el.innerHTML=`<span>＋</span><b>${safeText(players[uid].seat)}</b>`;layer.appendChild(el);
  }
}

function selectedForNext(uid){return Object.hasOwn(pendingRoster,uid)?pendingRoster[uid]:activePlayers[uid]===true;}
function savePendingRoster(){try{localStorage.setItem(`trigPendingRoster:${token}`,JSON.stringify(pendingRoster));}catch{}}
async function applyPendingRoster(){
  if(!Object.keys(pendingRoster).length)return;
  const writes={};for(const [uid,active] of Object.entries(pendingRoster))if(players[uid])writes[uid]=active?true:null;
  await update(ref(db,`activePlayers/${roomCode}`),writes);pendingRoster={};savePendingRoster();renderRoster();
}
async function setRosterSelection(uids,active){
  if(starting||settling)return;
  try{
    if(roundNumber>0&&round.status!=='finished'||Object.keys(pendingRoster).length){
      for(const uid of uids)pendingRoster[uid]=active;savePendingRoster();renderRoster();
    }else{const writes={};for(const uid of uids)writes[uid]=active?true:null;await update(ref(db,`activePlayers/${roomCode}`),writes);}
  }catch(e){reportError(e);renderRoster();}
}
async function setPlayerActive(uid,active){if(players[uid])await setRosterSelection([uid],active);}
async function setAllPlayersActive(active){await setRosterSelection(Object.keys(players),active);}
async function resetAllScores(){if(rosterLocked())return;const now=Date.now(),writes={};for(const [uid,p] of Object.entries(players))writes[`scores/${roomCode}/${uid}`]={seat:Number(p.seat),score:0,lastRoundScore:0,updatedAt:now};await update(ref(db),writes);}
async function resetActiveScores(){const now=Date.now(),writes={};for(const uid of activeUids())writes[`scores/${roomCode}/${uid}`]={seat:Number(players[uid]?.seat||0),score:0,lastRoundScore:0,updatedAt:now};await update(ref(db),writes);}
async function resetOneScore(uid){if(rosterLocked())return;const p=players[uid];if(!p)return;await set(ref(db,`scores/${roomCode}/${uid}`),{seat:Number(p.seat),score:0,lastRoundScore:0,updatedAt:Date.now()});}
async function releaseSeat(uid){
  if(rosterLocked())return;
  const p=players[uid];if(!p)return;if(!await ask(`確定釋放 ${p.seat} 號座位？該手機必須重新掃 QR Code。\n（其他人的遊戲不受影響）`))return;
  if(rosterLocked()||!players[uid])return;
  const seat=Number(p.seat),writes={};
  for(const path of [`playerAccess/${roomCode}/${uid}`,`activePlayers/${roomCode}/${uid}`,`playerAim/${roomCode}/${uid}`,`playerShots/${roomCode}/${uid}`,`scores/${roomCode}/${uid}`,`trigAssignments/${roomCode}/${uid}`,`trigCandidates/${roomCode}/${uid}`,`trigAnswers/${roomCode}/${uid}`,`trigResults/${roomCode}/${uid}`])writes[path]=null;
  writes[`seatClaims/${roomCode}/${seat}`]=null;await update(ref(db),writes);
}

function renderRoster(){
  const roster=$('playerRoster');const arr=Object.entries(players).sort((a,b)=>Number(a[1].seat)-Number(b[1].seat));
  const selected=arr.filter(([uid])=>selectedForNext(uid)).length;
  $('selectAllCheck').checked=arr.length>0&&selected===arr.length;$('selectAllCheck').indeterminate=selected>0&&selected<arr.length;
  $('rosterHint').textContent=`已勾選 ${selected}/${arr.length} 人。`+(roundNumber>0&&round.status!=='finished'||Object.keys(pendingRoster).length?'調整將於下一關（或重新開始）生效。':'勾選本場參賽學生。');
  const signature=JSON.stringify([players,activePlayers,pendingRoster,scores,answers,round.roundId,round.status,starting,settling]);
  if(signature===rosterSignature)return;rosterSignature=signature;
  if(!arr.length){roster.innerHTML='<div class="muted">等待學生掃描 QR Code。</div>';return;}
  roster.replaceChildren();
  for(const [uid,p] of arr){
    const locked=answers[uid]?.roundId===round.roundId;
    const row=document.createElement('div');row.className=`trig-player-row ${activePlayers[uid]===true?'active':''}`;
    row.innerHTML=`<div><label class="trig-player-main"><input type="checkbox" ${selectedForNext(uid)?'checked':''}><span>${safeText(p.seat)}號</span></label><div class="trig-player-status">${round.status==='running'||round.status==='paused'?(locked?'<span class="trig-locked-chip">已鎖定</span>':'<span class="trig-working-chip">作答中</span>'):activePlayers[uid]===true?'本場參加':'待命'}</div></div><div class="trig-player-score">${fmtScore(scores[uid]?.score)}</div><div><button class="btn ghost tiny-btn reset-one">歸零</button><button class="btn danger tiny-btn release-one">釋放</button></div>`;
    row.querySelectorAll('button').forEach(el=>el.disabled=rosterLocked());
    row.querySelector('input').disabled=starting||settling;
    row.querySelector('input').addEventListener('change',e=>setPlayerActive(uid,e.target.checked));
    row.querySelector('.reset-one').addEventListener('click',()=>resetOneScore(uid));row.querySelector('.release-one').addEventListener('click',()=>releaseSeat(uid));roster.appendChild(row);
  }
}
function renderLeaderboard(){
  const arr=Object.entries(players).filter(([uid])=>activePlayers[uid]===true).map(([uid,p])=>({uid,seat:Number(p.seat),score:Number(scores[uid]?.score||0),last:Number(scores[uid]?.lastRoundScore||0)}));
  arr.sort((a,b)=>b.score-a.score||a.seat-b.seat);
  $('leaderboard').innerHTML=arr.length?arr.map((p,i)=>`<div class="trig-leader-row ${i<3?'top':''}"><span>${i+1}</span><b>${p.seat}號${p.last?` <small class="muted">(+${p.last})</small>`:''}</b><strong>${p.score}</strong></div>`).join(''):'<div class="muted">尚未勾選參賽學生。</div>';
}

function formulaText(p){return formulaPlainText(createFormula(p));}

function generateOptions(type,skillKey,count){
  const out=[];const keys=new Set();let tries=0;
  while(out.length<count&&tries<1000){tries++;
    const p=generateParams(type,skillKey);
    const key=paramKey(p);if(keys.has(key))continue;
    if(out.some(q=>graphsTooSimilar(p,q)))continue;
    keys.add(key);out.push(p);
  }
  return shuffle(out).slice(0,count);
}
function generateParams(type,skill){
  let a=[1,'1'],b=[1,'1'],h=[0,'0'],k=0;
  if(skill==='horizontal-shift')h=choice(H_CHOICES);
  else if(skill==='vertical-shift')k=choice(K_CHOICES);
  else if(skill==='horizontal-scale')b=choice(B_CHOICES);
  else if(skill==='vertical-scale')a=choice(A_CHOICES);
  else if(skill==='horizontal-shift-scale'){h=choice(H_CHOICES);b=choice(B_CHOICES);}
  else if(skill==='vertical-shift-horizontal-scale'){k=choice(K_CHOICES);b=choice(B_CHOICES);}
  else {a=choice(A_CHOICES);b=choice(B_CHOICES);h=choice(H_CHOICES);k=choice(K_CHOICES);}
  return {type,a:a[0],aLabel:a[1],b:b[0],bLabel:b[1],h:h[0],hLabel:h[1],k};
}
function paramKey(p){return `${p.type}|${p.a.toFixed(5)}|${p.b.toFixed(5)}|${p.h.toFixed(5)}|${p.k}`;}
function graphsTooSimilar(a,b){
  const domain=a.type==='tan'?[-Math.PI,Math.PI]:[-2*Math.PI,2*Math.PI];let sum=0,n=0;
  for(let i=0;i<=120;i++){const x=domain[0]+(domain[1]-domain[0])*i/120,ya=evalTrig(a,x),yb=evalTrig(b,x);if(!Number.isFinite(ya)||!Number.isFinite(yb)||Math.abs(ya)>8||Math.abs(yb)>8)continue;sum+=Math.abs(ya-yb);n++;}
  return n>40&&sum/n<0.08;
}

function renderGraphs(options,type){
  const grid=$('graphGrid');grid.replaceChildren();
  const yr=computeYRange(options,type);
  options.forEach(p=>{const card=document.createElement('div');card.className='trig-graph-card';card.dataset.optionId=p.id;card.innerHTML=`<span class="option-label">${p.id}</span>${makeGraphSvg(p,yr,graphStyle,visualTheme)}`;grid.appendChild(card);});
  refreshGraphView();queueGraphSync();
}
function stopCue(){for(const node of cueNodes){try{node.stop();}catch{}}cueNodes=[];}
function playCue(notes){
  if(!soundEnabled)return;const ctx=ensureAudio();if(!ctx)return;stopCue();
  const base=ctx.currentTime;
  for(const [freq,offset,duration] of notes){
    const o=ctx.createOscillator(),g=ctx.createGain(),at=base+offset;
    o.type='triangle';o.frequency.value=freq;
    g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(.075,at+.015);g.gain.exponentialRampToValueAtTime(.0001,at+duration);
    o.connect(g).connect(ctx.destination);o.start(at);o.stop(at+duration);
    cueNodes.push(o);o.onended=()=>{o.disconnect();g.disconnect();cueNodes=cueNodes.filter(n=>n!==o);};
  }
}
// Short rising start cue (0.8 s) and final fanfare (1.7 s); no downloaded audio needed.
function playStartSound(){playCue([[523,.0,.16],[659,.14,.16],[784,.28,.16],[1047,.42,.38]]);}
function playFinishSound(){playCue([[523,0,.24],[659,.2,.24],[784,.4,.26],[1047,.66,.3],[784,1,.25],[1047,1.2,.5]]);}
function ensureAudio(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;if(!audioCtx)audioCtx=new C();if(audioCtx.state==='suspended')audioCtx.resume();return audioCtx;}catch{return null;}}
function tone(freq,d=.08){if(!soundEnabled)return;const ctx=ensureAudio();if(!ctx)return;const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=freq;o.type='triangle';g.gain.setValueAtTime(.06,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+d);o.connect(g).connect(ctx.destination);o.start();o.stop(ctx.currentTime+d);}

// Drawing data contains the six public graphs only, never the per-student answer key.
function refreshGraphView(){
  if(!round.roundId||roundOptions.length!==6)return;
  const f=$('gameField').getBoundingClientRect();if(!f.width||!f.height)return;
  const rects=Array.from($('graphGrid').children).map(card=>{const r=card.getBoundingClientRect();return {id:card.dataset.optionId,left:(r.left-f.left)/f.width,top:(r.top-f.top)/f.height,right:(r.right-f.left)/f.width,bottom:(r.bottom-f.top)/f.height};});
  graphView={roundId:round.roundId,options:roundOptions.map(({id,type,a,b,h,k})=>({id,type,a,b,h,k})),yRange:computeYRange(roundOptions,round.functionType),rects,style:normalizeGraphStyle(graphStyle,visualTheme),theme:visualTheme};
}
function queueGraphSync(){
  clearTimeout(graphSyncTimer);
  graphSyncTimer=setTimeout(async()=>{
    refreshGraphView();
    if(!roomCode||!graphView||graphView.roundId!==round.roundId)return;
    // A resize can change hit rectangles without changing the round clock.
    try{await update(ref(db,`gameState/${roomCode}`),{graphView});}catch(e){reportError(e);}
  },120);
}
const GRAPH_FIELDS=[['axisX','X 軸'],['axisY','Y 軸'],['gridX','水平格線'],['gridY','垂直格線'],['label','刻度文字']];
function renderGraphSettings(){
  if(!$('graphStyleInputs'))return;
  const values=normalizeGraphStyle(graphStyle,visualTheme);
  for(const [key] of GRAPH_FIELDS){const color=$(`${key}Color`),size=$(`${key==='label'?'labelSize':key+'Width'}`);if(color)color.value=values[key+'Color'];if(size){size.value=values[size.id];size.nextElementSibling.textContent=values[size.id];}}
}
function bindGraphSettings(){
  $('graphStyleInputs').innerHTML=GRAPH_FIELDS.map(([key,name])=>{
    const size=key==='label'?'labelSize':key+'Width';
    return `<div class="trig-style-row"><label for="${key}Color">${name}</label><input id="${key}Color" type="color" aria-label="${name}顏色"><input id="${size}" type="range" aria-label="${name}${key==='label'?'字型大小':'粗細'}" min="${key==='label'?8:.5}" max="${key==='label'?20:6}" step="${key==='label'?1:.1}"><output></output></div>`;
  }).join('');
  $('graphStyleInputs').addEventListener('input',e=>{
    if(!e.target.id)return;
    graphStyle={...graphStyle,[e.target.id]:e.target.type==='color'?e.target.value:Number(e.target.value)};
    try{localStorage.setItem('trigGraphStyle',JSON.stringify(graphStyle));}catch{}
    renderGraphSettings();if(roundOptions.length)renderGraphs(roundOptions,round.functionType);
  });
  $('resetGraphStyleBtn').addEventListener('click',()=>{graphStyle={};try{localStorage.removeItem('trigGraphStyle');}catch{}renderGraphSettings();if(roundOptions.length)renderGraphs(roundOptions,round.functionType);});
  $('selectAllCheck').addEventListener('change',e=>setAllPlayersActive(e.target.checked));
  renderGraphSettings();
}
function applySidebar(){
  const stage=$('trigStage'),max=Math.max(210,Math.min(480,stage.clientWidth*.45));
  const width=Math.round(clamp(sidebarWidth,210,max));
  stage.style.setProperty('--trig-sidebar-width',`${width}px`);stage.classList.toggle('sidebar-left',sidebarSide==='left');
  $('dockSidebarBtn').textContent=sidebarSide==='left'?'移到右側':'移到左側';
  $('sidebarSplitter').setAttribute('aria-valuenow',width);$('sidebarSplitter').setAttribute('aria-valuemax',Math.floor(max));
  try{localStorage.setItem('trigSidebar',JSON.stringify({width:sidebarWidth,side:sidebarSide}));}catch{}
  queueGraphSync();
}
function bindSidebar(){
  try{const saved=JSON.parse(localStorage.getItem('trigSidebar')||'{}');sidebarWidth=clamp(Number(saved.width)||300,210,480);sidebarSide=saved.side==='left'?'left':'right';}catch{}
  const splitter=$('sidebarSplitter'),stage=$('trigStage');let resizing=false;
  splitter.addEventListener('pointerdown',e=>{resizing=true;splitter.setPointerCapture(e.pointerId);e.preventDefault();});
  splitter.addEventListener('pointermove',e=>{if(!resizing)return;const r=stage.getBoundingClientRect();sidebarWidth=clamp(sidebarSide==='left'?e.clientX-r.left:r.right-e.clientX,210,Math.min(480,r.width*.45));applySidebar();});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])splitter.addEventListener(type,()=>{resizing=false;});
  splitter.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();sidebarWidth=e.key==='Home'?210:e.key==='End'?480:sidebarWidth+(e.key==='ArrowLeft'?-15:15)*(sidebarSide==='left'?1:-1);sidebarWidth=clamp(sidebarWidth,210,480);applySidebar();});
  $('dockSidebarBtn').addEventListener('click',()=>{sidebarSide=sidebarSide==='left'?'right':'left';applySidebar();});
  const handle=$('sidebarDrag');let dragStart=null;
  handle.addEventListener('pointerdown',e=>{dragStart=e.clientX;handle.setPointerCapture(e.pointerId);e.preventDefault();});
  handle.addEventListener('pointerup',e=>{if(dragStart!==null&&Math.abs(e.clientX-dragStart)>40){const r=stage.getBoundingClientRect();sidebarSide=e.clientX<r.left+r.width/2?'left':'right';applySidebar();}dragStart=null;});
  handle.addEventListener('pointercancel',()=>{dragStart=null;});
  new ResizeObserver(queueGraphSync).observe($('gameField'));
  window.addEventListener('resize',applySidebar);document.addEventListener('fullscreenchange',applySidebar);
  applySidebar();
}

boot();
