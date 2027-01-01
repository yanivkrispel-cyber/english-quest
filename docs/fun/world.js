// A whole world (specs/fun.md, stage 3): the mystery series, the radio shelf, gold stones, the costume of the month and the month card.
// Loaded with bank.js, play.js and extra.js by loadFun() in src/Index.html, in the app's global scope; the episodes (mystery.js) only when
// the series opens. One top-level name: FW. Server: src/World.js (dash.world).
const FW = (() => {
const st = document.createElement('style');
st.id = 'fwcss';
st.textContent = `
.fw-h{display:flex;align-items:center;gap:12px}
.fw-h h2{margin:0;font-size:22px}
.fw-hero{position:relative;height:190px;border-radius:26px;overflow:hidden;background:#bfe3ff center 72%/cover;box-shadow:0 20px 34px -22px rgba(38,40,80,.5)}
.fw-hero::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgba(30,27,60,.62),rgba(30,27,60,.1) 75%)}
.fw-hero .co{position:absolute;right:2%;bottom:0;height:78%;max-width:36%;object-fit:contain;z-index:1;filter:drop-shadow(0 10px 10px rgba(20,20,60,.4))}
.fw-hero .tx{position:absolute;left:18px;top:0;bottom:0;width:56%;display:grid;align-content:center;gap:4px;z-index:1;color:#fff}
.fw-hero .tx b{font-size:23px;line-height:1.15;font-weight:800}
.fw-hero .tx span{font-size:14px;line-height:1.35;font-weight:600}
.fw-hero .tx .khe{color:#fff;text-align:right}
.fw-ep{display:flex;align-items:center;gap:12px;width:100%;padding:12px;border:0;font:inherit;color:var(--ink);text-align:left;cursor:pointer}
.fw-ep[disabled]{cursor:default;opacity:.72}
.fw-ep .no{flex:none;width:54px;height:54px;border-radius:18px;background:#e6e4ff center 60%/cover;display:grid;place-items:center;font-weight:800;font-size:20px;color:#fff;text-shadow:0 1px 4px rgba(20,20,60,.8)}
.fw-ep .no img{width:42px;height:42px;object-fit:contain}
.fw-ep .drow-main b{font-size:17px}
/* An episode: the place with who speaks, the notebook, and the dock */
.fw-st{position:relative;flex:1;min-height:0;border-radius:26px;overflow:hidden;background:#bfe3ff center 72%/cover;display:flex;flex-direction:column;box-shadow:inset 0 0 0 2px rgba(255,255,255,.6)}
.fw-say{position:relative;z-index:2;margin:12px 12px 0;padding:12px 12px 12px 16px;border-radius:22px;background:#fff;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;align-items:start;box-shadow:0 14px 26px -16px rgba(20,20,60,.6);animation:fwpop .28s cubic-bezier(.3,1.5,.5,1) both}
.fw-say::after{content:'';position:absolute;left:50%;margin-left:-11px;bottom:-11px;border:12px solid transparent;border-top-color:#fff;border-bottom:0}
.fw-say .nm{font-size:13px;font-weight:800;color:#5b3fd1}
.fw-say .t{grid-column:1;font-size:19px;line-height:1.36;font-weight:700;text-wrap:pretty}
.fw-say .saybtn{grid-column:2;grid-row:1/3}
.fw-say .khe{grid-column:1/-1;font-size:16px}
.fw-hb{grid-column:1/-1;justify-self:end;border:0;background:#eef0ff;color:#3f3aa6;border-radius:999px;padding:6px 14px;min-height:32px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
.fw-sc{flex:1;min-height:0;position:relative;display:flex;justify-content:center;align-items:flex-end}
.fw-sc>img,.fw-sc>svg{height:min(92%,300px);max-width:78%;object-fit:contain;filter:drop-shadow(0 14px 12px rgba(38,40,80,.34));animation:fwin .34s cubic-bezier(.3,1.4,.5,1) both}
.fw-sc.small>img,.fw-sc.small>svg{height:min(92%,190px)}
.fw-clue{align-self:center;display:grid;justify-items:center;gap:6px;background:#fffdf6;border-radius:22px;padding:12px 20px 10px;box-shadow:0 20px 34px -16px rgba(20,20,60,.6);transform:rotate(-2deg);animation:fwin .4s cubic-bezier(.3,1.6,.5,1) both}
.fw-clue img{width:min(30vw,18vh,132px);height:min(30vw,18vh,132px);object-fit:contain}
.fw-clue b{font-size:13px;letter-spacing:.08em;color:#7a4b00}
.fw-nb{flex:none;display:flex;justify-content:center;gap:8px;padding:8px}
.fw-nb span{width:44px;height:44px;border-radius:14px;background:rgba(255,255,255,.62);border:2px dashed rgba(60,58,105,.3);display:grid;place-items:center;font-weight:800;color:#5a5f78}
.fw-nb span.on{background:#fffdf6;border:2px solid #f0c46b}
.fw-nb img{width:34px;height:34px;object-fit:contain}
.fw-dock{flex:none;padding-top:10px;min-height:174px;display:grid;align-content:end;gap:8px}
.fw-dock .opts{grid-template-columns:1fr;gap:8px}
.fw-dock .opt{min-height:50px;padding:8px 14px}
.fw-sus{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.fw-sus .opt{display:grid;justify-items:center;gap:2px;padding:8px 4px 10px;min-height:0;font-size:16px}
.fw-sus img,.fw-sus svg{width:min(22vw,14vh,110px);height:min(22vw,14vh,110px);object-fit:contain}
.fw-sus .opt.off{opacity:.5}
@keyframes fwpop{from{opacity:0;transform:translateY(8px) scale(.96)}}
@keyframes fwin{from{opacity:0;transform:translateY(24px) scale(.9)}}
.fw-nbk{display:flex;justify-content:center;gap:10px;flex-wrap:wrap}
.fw-nbk img{width:52px;height:52px;object-fit:contain;background:#fffdf6;border-radius:16px;padding:6px;border:2px solid #f0c46b;box-sizing:border-box}
/* Costume of the month */
.fw-cos{display:grid;grid-template-columns:116px minmax(0,1fr);gap:14px;align-items:center;padding:16px}
.fw-cos>.pa{width:116px;height:132px}
.fw-cos b.n{font-size:20px;line-height:1.15}
.fw-dots{display:flex;gap:6px;margin:8px 0 2px}
.fw-dots i{flex:1;max-width:26px;height:12px;border-radius:999px;background:rgba(99,102,241,.16)}
.fw-dots i.on{background:linear-gradient(90deg,#fbbf24,#f59e0b)}
.fw-cos .btn{grid-column:1/-1}
.fw-new .pa{width:min(64vw,38vh,300px);height:min(64vw,38vh,300px)}
/* The month */
.fw-mo{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.fw-mo .soft{padding:12px 6px;text-align:center;display:grid;justify-items:center;gap:2px}
.fw-mo b{font-size:24px;line-height:1.1}
.fw-mo span{font-size:13px;font-weight:600;color:#3b3f55;line-height:1.25}
.fw-pic{width:100%;max-height:58vh;object-fit:contain;border-radius:22px;display:block;background:#eef0ff}
@media (max-height:700px){
  .fw-say .t{font-size:17px}.fw-say{margin:8px 8px 0;padding:9px 9px 9px 13px}
  .fw-nb{padding:5px}.fw-nb span{width:36px;height:36px;border-radius:12px}.fw-nb img{width:27px;height:27px}
  .fw-dock{min-height:160px;gap:6px}.fw-dock .opt{min-height:46px;font-size:16px}
}
@media (orientation:landscape) and (min-height:501px){.fw-dock{min-height:120px}.fw-dock .opts{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (prefers-reduced-motion:reduce){.fw-st *{animation:none!important}}
`;
document.head.appendChild(st);

const byId = id => document.getElementById(id);
const focusTo = el => { if (el) try { el.focus({ preventScroll: true }); } catch(e){} };
const place = p => ASSETS + 'nest/places/' + p + '.webp?v=' + NEST_V;
const clue = c => ASSETS + 'nest/pics/' + c + '.webp';
const sid = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
const he = t => lowKid() && heOn() && t ? heLine(t) : '';
const who = w => w === 'coco' ? 'Chacho' : w === 'grumble' ? 'Grumble' : petName(w);
const person = (w, m) => w === 'grumble' ? BOSS_SVG.replace(' id="bosssvg"', '') : `<img src="${w === 'coco' ? cocoSrc(m || 'happy') : petSrc(w, 3, m)}" alt="">`;
const back = tab => { speechStop(); E = null; dashTab = tab; renderDash(); };
const early = () => { const at = Date.now(); app.firstElementChild.addEventListener('click', e => { if (Date.now() - at < 550) { e.stopPropagation(); e.preventDefault(); } }, true); };
// A sheet from below. ov.close() takes it away.
function sheet(html, label){
  const ov = document.createElement('div'), was = document.activeElement;
  ov.className = 'overlay';
  ov.innerHTML = `<div class="sheet glass" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1" style="max-height:92vh;overflow:auto">${html}</div>`;
  ov.close = () => { ov.remove(); focusTo(was); };
  ov.onclick = e => { if (e.target === ov || e.target.closest('[data-close]')) ov.close(); };
  ov.onkeydown = e => { if (e.key === 'Escape') ov.close(); };
  document.body.appendChild(ov);
  focusTo(ov.firstElementChild);
  return ov;
}
const sendBack = (R, e, item) => {
  if (e.app) return saveSt(R, 'err', icon('warning') + ' ' + esc(e.message));
  queueResult(item);
  saveSt(R, 'err', icon('wifi-slash') + ' Saved on this phone. It will sync when you are online.');
};
const savedText = () => icon('check') + (lowKid() || !dash.gameXp ? ' Saved' : ' Saved · +' + dash.gameXp + ' XP');

// ---------- The mystery series ----------
let E = null, loads = null;
function episodes(){
  if (window.EQ_MYST) return Promise.resolve();
  return loads = loads || new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = ASSETS + 'fun/mystery.js?v=' + FUN_V;
    s.onload = res;
    s.onerror = () => { loads = null; s.remove(); rej(new Error('Could not load the story. Check the connection and try again.')); };
    document.head.appendChild(s);
  });
}
// again: back from a story, not a new visit.
async function mystery(again){
  speechStop(); E = null;
  const m = dash.world && dash.world.mystery;
  if (!m) return renderDash();
  if (!again) useNote('mystery');
  loading();
  try { await episodes(); } catch(e){ toast(e.message, true); return renderDash(); }
  const list = EQ_MYST[dash.girl.level] || [];
  const row = (e, i) => {
    const done = m.solved.indexOf(e.id) >= 0, open = m.next === e.id, soon = !done && !open && m.opens && i === m.solved.length;
    return `<button class="glass fw-ep" data-ep="${e.id}"${done || open ? '' : ' disabled'}><span class="no" style="background-image:url(${place(e.p)})">${i + 1}</span>
      <span class="drow-main"><b>${done || open ? esc(e.t) : soon ? 'A new mystery' : 'Episode ' + (i + 1)}</b>${done || open ? he(e.he) : ''}
        <small>${done ? 'Solved · play again' : open ? 'New · about 4 minutes' : soon ? 'Opens ' + dayLabel(m.opens) : 'Solve the one before it first'}</small></span>${icon(done ? 'check-circle' : open ? 'play' : 'hourglass-medium')}</button>`;
  };
  app.innerHTML = `<div class="gscreen stack" id="fwlist"><div class="fw-h"><button class="btn btn-glass icon-btn" id="fwx" aria-label="Back">${icon('arrow-left')}</button><h2>Detective Chacho</h2></div>
    <div class="fw-hero" style="background-image:url(${place('town')})"><div class="tx"><b>Who did it?</b><span>Listen, find the clues and solve the case.</span>${he('מקשיבים, מוצאים רמזים ופותרים את התעלומה.')}</div><img class="co" src="${cocoSrc('cool')}" alt=""></div>
    ${list.map(row).join('')}${m.solved.length >= m.of ? '<div class="sub" style="text-align:center">You solved them all! New mysteries are on the way.</div>' : ''}</div>`;
  window.scrollTo(0, 0);
  byId('fwx').onclick = () => back('play');
  byId('fwlist').onclick = e => { const b = e.target.closest('[data-ep]'); if (b && !b.disabled) play(list.find(x => x.id === b.dataset.ep)); };
}
function play(ep){
  const S = ep.s.concat(ep.end.map(x => Object.assign({ end: true }, x)));
  E = { ep, S, i: 0, clues: [], first: 0, n: S.filter(x => x.q || x.who).length, he: false, p: ep.p };
  ep.s.forEach(x => { if (x.clue) new Image().src = clue(x.clue); });
  scene();
}
function scene(){
  const e = E, x = e.S[e.i], low = lowKid() && heOn();
  if (!x) return solved();
  if (x.p) e.p = x.p;
  e.miss = false; e.done = false;
  const ask = x.q || x.who, text = x.t || ask, name = x.w ? who(x.w) : 'Chacho', total = e.ep.s.filter(s => s.clue).length;
  if (x.clue && e.clues.indexOf(x.clue) < 0) e.clues.push(x.clue);
  const fig = x.clue ? `<div class="fw-clue"><img src="${clue(x.clue)}" alt=""><b>CLUE ${e.clues.length}</b></div>` : x.who ? person('coco', 'thinking') : person(x.w || 'coco', x.w ? x.m : 'thinking');
  const order = x.o ? (x.who ? x.o.map((_, k) => k) : shuffle(x.o.map((_, k) => k))) : [];
  const dock = !x.o ? `<button class="btn btn-primary btn-block" id="fwnext">Next ${icon('arrow-right')}</button>`
    : x.who ? `<div class="fw-sus">${order.map(k => `<button class="opt" data-k="${k}">${person(x.o[k], x.o[k] === 'coco' ? 'shy' : 'happy')}<span>${who(x.o[k])}</span></button>`).join('')}</div>`
    : `<div class="opts">${order.map(k => `<button class="opt" data-k="${k}">${esc(x.o[k])}</button>`).join('')}</div>`;
  app.innerHTML = `<div class="gscreen gplay fn" id="fn"><div class="gtop"><button class="btn btn-glass icon-btn" id="fwx" aria-label="Stop">${icon('x')}</button>
      <div style="flex:1;min-width:0"><h2>${esc(e.ep.t)}</h2><div class="sub" style="font-size:13px;margin:0">${x.end ? 'Case closed' : x.q ? 'Think, detective!' : x.who ? 'Look at your clues' : x.clue ? 'A clue!' : 'Detective Chacho'}</div></div>${soundBtn()}</div>
    <div class="exbar" role="progressbar" aria-label="Story" aria-valuemin="0" aria-valuemax="${e.S.length}" aria-valuenow="${e.i}"><i style="width:${e.i / e.S.length * 100}%"></i></div>
    <div class="fw-st" style="background-image:url(${place(e.p)})"><div class="fw-say" id="fwsay">${say(name, text, x.he, low)}</div>
      <div class="fw-sc${x.o ? ' small' : ''}" id="fwfig">${fig}</div>
      <div class="fw-nb" aria-label="${e.clues.length} of ${total} clues">${Array.from({ length: total }, (_, k) => e.clues[k] ? `<span class="on"><img src="${clue(e.clues[k])}" alt=""></span>` : '<span>?</span>').join('')}</div></div>
    <div class="fw-dock" id="fwdock">${dock}</div></div>`;
  byId('fwx').onclick = () => { if (e.quit > Date.now() - 3000) return mystery(true); e.quit = Date.now(); toast('Tap again to stop. The story starts again next time.'); };
  const nx = byId('fwnext'), at = Date.now();
  if (nx) { nx.onclick = () => { if (Date.now() - at > 300) next(); }; focusTo(nx); }
  byId('fwsay').onclick = ev => { if (!ev.target.closest('.fw-hb')) return; e.he = !e.he; byId('fwsay').innerHTML = say(name, text, x.he, low); };
  byId('fwdock').addEventListener('click', ev => { const b = ev.target.closest('.opt'); if (b && Date.now() - at > 300) answer(x, b); });
  if (x.clue) notes([[784, 0, .12, .045], [1047, .1, .24, .05]]);
  if (x.o) focusTo(app.querySelector('.fw-dock .opt'));
  setTimeout(() => { if (E === e && e.S[e.i] === x && !e.done) voice(text); }, 380);
}
const say = (name, t, h, low) => `<span class="nm">${esc(name)}</span><span class="t">${esc(t)}</span>${sayHas(t) || t.indexOf('_') < 0 ? sayBtn(t) : ''}${low && h ? (E.he ? heLine(h) : '') + `<button class="fw-hb" lang="${E.he ? 'en' : 'he'}">${E.he ? 'Hide' : 'בעברית'}</button>` : ''}`;
const voice = t => { if (soundOn()) sayClip(t, {}); };
function next(){ if (!E) return; speechStop(); E.i++; scene(); }
function answer(x, b){
  const e = E, k = Number(b.dataset.k);
  if (!e || e.done || b.disabled) return;
  speechStop();
  if (k !== x.a) {
    e.miss = true;
    b.disabled = true; b.classList.add('off', 'shake');
    notes([[247, 0, .16, .05, 'triangle']]);
    const why = x.who ? x.why[x.o[k]] : 'Not quite. Try another one.';
    // A question stays on the screen; a suspect's reason takes the place of "who did it".
    if (x.who) { byId('fwsay').innerHTML = say('Chacho', why, '', false); voice(why); }
    else byId('fwsay').querySelector('.nm').textContent = why;
    return announce(why);
  }
  e.done = true;
  if (!e.miss) e.first++;
  b.classList.add('ok');
  app.querySelectorAll('.fw-dock .opt').forEach(o => { o.disabled = true; });
  buzz(true, e.i);
  if (x.who) { notes([[659, .1, .2, .05], [784, .22, .2, .05], [1047, .34, .5, .06]]); byId('fwfig').innerHTML = person(x.o[x.a], 'oops'); byId('fwsay').innerHTML = say('Chacho', 'Yes! It is ' + who(x.o[x.a]) + '!', '', false); announce('Yes!'); }
  setTimeout(() => { if (E === e && e.S[e.i] === x) next(); }, x.who ? 1900 : 900);
}
function solved(){
  const { ep, first, n, clues } = E, R = {}, again = dash.world.mystery.solved.indexOf(ep.id) >= 0, args = [ep.id, first, n, sid()];
  E = null;
  endNow = R;
  comeCount();
  app.innerHTML = `<div class="gscreen"><div class="result"><img id="fwco" class="pet-img" src="${cocoSrc('celebrate')}" alt=""><h1 style="font-size:32px">Case closed!</h1>${he('התעלומה נפתרה!')}
      <h2 style="font-size:18px">${esc(ep.t)}</h2><div class="fw-nbk" aria-label="Your clues">${clues.map(c => `<img src="${clue(c)}" alt="">`).join('')}</div>
      <div class="sub" style="margin:0"><b id="endn">${first}</b> of ${n} right the first time</div>${saveLine(R)}
      <div class="sub" id="fwsoon" style="margin:0"></div></div>${goalStrip()}
    <div class="stack" style="gap:10px"><button class="btn btn-primary btn-block" id="fwok">Back</button></div></div>`;
  window.scrollTo(0, 0);
  early();
  byId('fwok').onclick = () => back('play');
  const soon = () => { const m = dash.world && dash.world.mystery, el = byId('fwsoon'); if (el && m && !again) el.textContent = m.opens ? 'The next mystery opens ' + dayLabel(m.opens) + '.' : m.solved.length >= m.of ? 'That was the last one for now. New mysteries are on the way!' : ''; };
  endPlay(R, { correct: first, party: true });
  call('apiMysteryResult', session.name, session.pin, ...args).then(d => { setDash(d); homeStale = true; saveSt(R, '', savedText()); goalsRefresh(); soon(); endThen(R, checkGrowth); })
    .catch(x => sendBack(R, x, { fn: 'mystery', args }));
  setTimeout(() => { const c = byId('fwco'); if (c) FN.feathers(c, 18); }, 500);
}

// ---------- The radio shelf: the shows of the missions she has done, to hear again ----------
async function shelf(again){
  const ids = (dash.world && dash.world.shelf) || [];
  if (!ids.length) return renderDash();
  if (!again) useNote('shelf');
  loading();
  try { await Promise.all([...new Set(ids.map(msFile))].map(loadMissions)); } catch(e){ toast(e.message, true); return renderDash(); }
  const list = ids.map(id => (EQ_MISSIONS[msFile(id)] || []).find(m => m.id === id)).filter(m => m && m.show);
  app.innerHTML = `<div class="gscreen stack" id="fwlist"><div class="fw-h"><button class="btn btn-glass icon-btn" id="fwx" aria-label="Back">${icon('arrow-left')}</button><h2>Radio shelf</h2></div>
    <div class="fw-hero" style="background-image:url(${place('playroom')})"><div class="tx"><b>Just listen</b><span>The shows from your missions. No questions!</span>${he('התוכניות מהמשימות שלכם. בלי שאלות!')}</div><img class="co" src="${cocoSrc('listen')}" alt=""></div>
    ${list.map(m => `<button class="glass fw-ep" data-show="${m.id}"><span class="tile t-listen">${icon('headphones', 'duotone')}</span><span class="drow-main"><b>${esc(m.kid || m.title)}</b><small>${m.show.parts.length} parts</small></span>${icon('play')}</button>`).join('')}</div>`;
  window.scrollTo(0, 0);
  byId('fwx').onclick = () => back('play');
  byId('fwlist').onclick = e => { const b = e.target.closest('[data-show]'); if (b) run(list.find(m => m.id === b.dataset.show), { shelf: true }, s => s.t === 'play'); };
}
// A mission as a second look at it: nothing of it is kept or sent as a mission.
function run(m, as, keep){
  MS = Object.assign({ m, w: { level: dash.girl.levelLabel }, id: m.id, date: 'again', S: msScreens(m).filter(s => keep(s) || s.t === 'finish'), si: 0, res: [], missed: [], right: [], active: 0, last: Date.now(), sub: {}, he: false, sorts: {},
    practice: true, seed: hashStr('again:' + m.id + ':' + Date.now()), guess: null, wr: {} }, as);
  fbPreload();
  msClock();
  msRender();
}

// ---------- Gold stones ----------
// A finished station on the map was tapped.
function station(k){
  const t = dash.journey.done[k] || {}, w = dash.world, gold = w && w.gold.indexOf(t.m) >= 0, can = w && /^(a1|a2|b1|bp|b2|c1)[^w]/.test(t.m || '');
  const ov = sheet(`<div style="display:grid;justify-items:center;gap:8px;text-align:center"><span class="fw-stone${gold ? ' gold' : ''}">${icon((SEC[t.s] || SEC.grammar)[0], 'duotone')}</span>
      <h2 style="margin:0">${gold ? 'A gold stone!' : 'Station ' + (Number(k) + 1)}</h2><div class="sub" style="margin:0">${SEC_LABEL[t.s] || 'Task'}${t.p != null ? ' · ' + t.p + '%' : ''}</div>
      ${can ? `<p style="margin:4px 0;font-size:16px;font-weight:600;max-width:320px">${gold ? 'You did this one without any help.' : 'Play it again without hints and turn the stone to gold.'}</p>${he(gold ? 'עשיתם את זה בלי שום עזרה.' : 'משחקים שוב בלי רמזים ובלי עברית, והאבן הופכת לזהב.')}` : ''}</div>
    <div class="stack mt" style="gap:10px">${can ? `<button class="btn btn-primary btn-block" id="fwgold">${icon('play')} ${gold ? 'Play it again' : 'Play for gold'}</button>` : ''}<button class="btn btn-glass btn-block" data-close>Close</button></div>`, 'Station ' + (Number(k) + 1));
  const b = byId('fwgold');
  if (b) b.onclick = () => { ov.remove(); goldRun(t.m); };
}
async function goldRun(id){
  useNote('gold');
  loading();
  let m;
  try { m = (await loadMissions(msFile(id))).find(x => x.id === id); } catch(e){ toast(e.message, true); return renderDash(); }
  if (!m) { toast('This mission is being updated. Try another stone.', true); return renderDash(); }
  run(m, { gold: true }, s => s.t === 'play' || s.t === 'q');
}
// The gold run is over (msEnd): R.end has its score.
function goldEnd(R){
  const { correct, total, pct } = R.end, w = dash.world, was = w.gold.indexOf(R.id) >= 0, won = pct >= w.goldPct && correct / total * 100 >= w.goldPct, need = Math.ceil(total * w.goldPct / 100), args = [R.id, correct, total, sid()];
  endNow = R;
  comeCount();
  app.innerHTML = `<div class="gscreen"><div class="result"><span class="fw-stone big${won || was ? ' gold' : ''}" id="fwst">${icon((SEC[R.m.type] || SEC.grammar)[0], 'duotone')}</span>
      <h1 aria-label="${correct} of ${total}"><span id="endn">${correct}</span>/${total}</h1><h2>${won ? 'Solid gold!' : 'So close to gold!'}</h2>${he(won ? 'זהב אמיתי!' : 'כמעט זהב!')}
      <div class="sub" style="margin:0;max-width:300px">${won ? 'No hints and no help. You did it all by yourself!' : was ? 'Your stone is still gold.' : `You need ${need} right the first time. The stone waits for you.`}</div>${saveLine(R)}</div>${goalStrip()}
    <div class="stack" style="gap:10px"><button class="btn btn-primary btn-block" id="fwok">${icon('map-trifold')} Back to the map</button>${won ? '' : `<button class="btn btn-glass btn-block" id="fwre">${icon('arrows-clockwise')} Try again</button>`}</div></div>`;
  window.scrollTo(0, 0);
  early();
  byId('fwok').onclick = () => back('journey');
  const re = byId('fwre'); if (re) re.onclick = () => goldRun(R.id);
  endPlay(R, { correct, party: won });
  call('apiGoldResult', session.name, session.pin, ...args).then(d => { setDash(d); homeStale = true; saveSt(R, '', savedText()); goalsRefresh(); endThen(R, checkGrowth); })
    .catch(x => sendBack(R, x, { fn: 'gold', args }));
}

// ---------- The costume of the month (the Pet tab) ----------
const dressed = wear => { const p = dash.pet, spot = w => { const d = designOf(w); return d ? { beanie: 'head', bow: 'head', scarf: 'neck', cape: 'back' }[d.base] : ''; }; return Object.assign({}, p, { wear: wear.concat((p.wear || []).filter(x => x.charAt(0) === '~' ? !wear.some(w => spot(w) === spot(x)) : false)) }); };
function costumeCard(d){
  const c = d.world && d.world.costume;
  if (!c || !d.pet) return '';
  const old = c.ready && c.ready !== c.m, name = c.ready ? c.readyName : c.name, wear = c.ready ? c.readyWear : c.wear, n = c.got ? c.days % c.need : Math.min(c.days, c.need);
  const line = c.ready ? ['It is ready! Open it.', 'היא מוכנה! פותחים?'] : !c.got ? [`${c.days} of ${c.need} practice days this month`, `${c.days} מתוך ${c.need} ימי תרגול החודש`]
    : c.missed ? [`It is yours! ${c.need - n} more practice day${c.need - n === 1 ? '' : 's'} to get one from an earlier month.`, 'היא שלכם! עוד כמה ימי תרגול ותקבלו תחפושת מחודש קודם.'] : ['It is yours! A new one comes next month.', 'היא שלכם! בחודש הבא תהיה חדשה.'];
  return `<div class="glass fw-cos" id="fwcos">${petArt(dressed(wear), c.got || c.ready ? 'celebrate' : 'happy', '', { label: d.pet.name + ' as ' + name })}
    <div style="min-width:0"><span class="label">${old ? 'A costume from an earlier month' : 'Costume of the month'}</span><div><b class="n">${esc(name)}</b></div>
      ${c.ready || (c.got && !c.missed) ? '' : `<div class="fw-dots" aria-hidden="true">${Array.from({ length: c.need }, (_, k) => `<i${k < n ? ' class="on"' : ''}></i>`).join('')}</div>`}
      <div class="sub" style="margin:4px 0 0;font-size:14px">${line[0]}</div>${he(line[1])}</div>
    ${c.ready ? `<button class="btn btn-teal btn-block" id="fwopen">${icon('gift')} Open the costume</button>` : ''}</div>`;
}
async function costumeOpen(){
  const c = dash.world.costume, b = byId('fwopen');
  if (!c.ready || (b && b.disabled)) return;
  if (b) b.disabled = true;
  useNote('costume');
  try {
    const d = await call('apiCostumeOpen', session.name, session.pin, c.ready), n = d.newCostume;
    setDash(d); homeStale = true;
    if (!b || !b.isConnected) return;
    renderDash();
    notes([[523, 0, .3, .055], [659, .1, .3, .055], [784, .2, .3, .055], [1047, .3, .5, .06]]);
    const ov = sheet(`<div class="fw-new" style="display:grid;justify-items:center;gap:8px;text-align:center">${petArt(dash.pet, 'celebrate', '', { label: dash.pet.name })}<h2 style="margin:0">${esc(n.name)}</h2>
      <div style="font-size:16px;font-weight:600;max-width:320px">${esc(dash.pet.name)} is wearing ${esc(n.wear.map(w => designWords(designOf(w))).join(' and '))}.</div></div>
      <div class="stack mt"><button class="btn btn-primary btn-block" data-close>Wow!</button></div>`, n.name);
    FN.feathers(ov.querySelector('.pa'), 18);
  } catch(e){
    if (b) b.disabled = false;
    toast(e.app ? e.message : 'No connection. Your costume is safe. Try again in a moment.', true);
  }
}

// ---------- The month ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_HE = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const mi = m => Number(m.m.slice(5)) - 1;
// [number, English, Hebrew]; what is zero is left out.
const one = (n, a, b, c, d) => n === 1 ? [n, a, b] : [n, c, d];
const facts = m => [one(m.days, 'practice day', 'יום תרגול', 'practice days', 'ימי תרגול'), one(m.missions, 'mission', 'משימה', 'missions', 'משימות'), one(m.right, 'right answer', 'תשובה נכונה', 'right answers', 'תשובות נכונות'), [m.best > 1 ? m.best : 0, 'days in a row', 'ימים ברצף'],
  one(m.talks, 'talk with Chacho', 'שיחה עם צ׳אצ׳ו', 'talks with Chacho', 'שיחות עם צ׳אצ׳ו'), one(m.rounds, 'game', 'משחק', 'games', 'משחקים'), one(m.gold, 'gold stone', 'אבן זהב', 'gold stones', 'אבני זהב'),
  one(m.mysteries, 'mystery solved', 'תעלומה שנפתרה', 'mysteries solved', 'תעלומות שנפתרו'), one(m.cards, 'postcard', 'גלויה', 'postcards', 'גלויות')].filter(f => f[0]);
function monthCard(d){
  const m = d.world && d.world.months[0];
  if (!m) return '';
  return `<button class="glass drow" id="fwmonth" style="width:100%"><span class="tile t-star">${icon('calendar-check', 'duotone')}</span><span class="drow-main"><b>Your ${MONTHS[mi(m)]}</b>${he('ה' + 'חודש שלכם')}<small>${m.days} practice day${m.days === 1 ? '' : 's'}</small></span>${icon('caret-right')}</button>`;
}
// The kid's own look at it: nothing leaves the phone from here (sharing is the parents').
function month(){
  useNote('month');
  const all = dash.world.months, draw = k => { const m = all[k]; return `<div class="row-flex between"><h2 style="margin:0">Your ${MONTHS[mi(m)]}</h2>${all.length > 1 ? `<button class="btn btn-glass btn-sm" id="fwmo2">${MONTHS[mi(all[1 - k])]}</button>` : ''}</div>
    <div style="display:grid;justify-items:center">${dash.pet ? petArt(dash.pet, 'celebrate', '', { style: 'width:130px;height:130px' }) : `<img src="${cocoSrc('celebrate')}" alt="" style="height:130px">`}</div>
    <div class="fw-mo">${facts(m).map(([n, en, h]) => `<div class="soft"><b>${n}</b><span>${en}</span>${he(h)}</div>`).join('')}</div>
    <div class="stack mt"><button class="btn btn-primary btn-block" data-close>Close</button></div>`; };
  let k = 0;
  const ov = sheet(draw(k), 'Your month');
  ov.addEventListener('click', e => { if (e.target.closest('#fwmo2')) { k = 1 - k; ov.firstElementChild.innerHTML = draw(k); } });
}
// The parents' card: a picture with the first name and the numbers, to keep or to send. Made on the phone; nothing is uploaded.
async function parentMonth(g){
  const all = g.world.months, heb = PHE, ov = sheet(`<div dir="${heb ? 'rtl' : 'ltr'}" ${heb ? 'lang="he"' : ''}><div class="row-flex between"><h2 style="margin:0">${T('The month in a picture', 'החודש בתמונה')}</h2><span id="fwsw"></span></div><div id="fwbox" class="mt-s" style="min-height:200px;display:grid;place-items:center"><div class="spinner"></div></div>
    <div class="stack mt" style="gap:10px"><button class="btn btn-primary btn-block" id="fwshare" disabled>${icon('share-network')} ${T('Share', 'שיתוף')}</button><button class="btn btn-glass btn-block" data-close>${T('Close', 'סגירה')}</button></div>
    <p class="sub" style="font-size:13px;margin:10px 0 0">${T('The picture is made on this phone and goes only where you send it.', 'התמונה נוצרת בטלפון הזה ועוברת רק לאן שתשלחו אותה.')}</p></div>`, T('The month in a picture', 'החודש בתמונה'));
  let url = '', file = null;
  const close = ov.close; ov.close = () => { close(); if (url) URL.revokeObjectURL(url); };
  const draw = async k => {
    const m = all[k], b = byId('fwshare'), nm = x => T(MONTHS[mi(x)], MONTHS_HE[mi(x)]);
    b.disabled = true;
    byId('fwsw').innerHTML = all.length > 1 ? `<button class="btn btn-glass btn-sm" id="fwother">${nm(all[1 - k])}</button>` : '';
    if (all.length > 1) byId('fwother').onclick = () => draw(1 - k);
    try {
      const blob = await picture(g, m, heb);
      if (!ov.isConnected) return;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob); file = new File([blob], 'chacho-' + m.m + '.jpg', { type: 'image/jpeg' });
      byId('fwbox').innerHTML = `<img class="fw-pic" src="${url}" alt="${esc(nm(m) + ': ' + facts(m).map(f => f[0] + ' ' + (heb ? f[2] : f[1])).join(', '))}">`;
      b.disabled = false;
    } catch(e){ if (byId('fwbox')) byId('fwbox').textContent = T('The picture could not be made. Try again.', 'לא הצלחנו ליצור את התמונה. נסו שוב.'); }
  };
  byId('fwshare').onclick = async () => {
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file] }); } catch(e){ if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  };
  draw(0);
}
async function picture(g, m, heb){
  const W = 1080, H = 1350, cv = document.createElement('canvas'), c = cv.getContext('2d'), F = '"Plus Jakarta Sans", "Heebo", system-ui, sans-serif';
  cv.width = W; cv.height = H;
  try { await Promise.all([document.fonts.load('800 80px "Plus Jakarta Sans"'), document.fonts.load('600 30px "Plus Jakarta Sans"')]); } catch(e){}
  const bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#c9c7ff'); bg.addColorStop(.5, '#f4e6dc'); bg.addColorStop(1, '#a9e6de');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  const box = (x, y, w, h, r, f) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fillStyle = f; c.fill(); };
  const text = (t, w, s, col, x, y, max) => { c.font = `${w} ${s}px ${F}`; const k = c.measureText(t).width; if (k > max) c.font = `${w} ${Math.floor(s * max / k)}px ${F}`; c.fillStyle = col; c.fillText(t, x, y); };
  box(50, 50, W - 100, H - 100, 60, 'rgba(255,255,255,.66)');
  c.textAlign = 'center'; c.direction = heb ? 'rtl' : 'ltr';
  text(g.girl.name, 800, 100, '#1c1e2b', W / 2, 185, 860);
  text((heb ? MONTHS_HE : MONTHS)[mi(m)] + ' ' + m.m.slice(0, 4), 700, 46, '#4f46b8', W / 2, 250, 860);
  if (g.pet && PET_ART[g.pet.id]) await drawPet(c, g.pet, 'celebrate', W / 2 - 170, 280, 340);
  else { const im = await loadImage(cocoSrc('celebrate')), k = 340 / im.height; c.drawImage(im, W / 2 - im.width * k / 2, 280, im.width * k, 340); }
  const f = facts(m).slice(0, 6), cols = f.length === 4 || f.length < 3 ? 2 : 3, gap = 24, w = (W - 200 - gap * (cols - 1)) / cols, rows = Math.ceil(f.length / cols), h = 230;
  const top = 670 + (rows === 1 ? 120 : 0);
  f.forEach(([n, en, hh], i) => {
    const r = Math.floor(i / cols), inRow = Math.min(cols, f.length - r * cols), x0 = (W - inRow * w - (inRow - 1) * gap) / 2, col = heb ? inRow - 1 - i % cols : i % cols, x = x0 + col * (w + gap), y = top + r * (h + gap);
    box(x, y, w, h, 36, 'rgba(255,255,255,.86)');
    text(String(n), 800, 92, '#4f46e5', x + w / 2, y + 122, w - 30);
    text(heb ? hh : en, 700, 33, '#3b3f55', x + w / 2, y + 184, w - 24);
  });
  text('English with Chacho', 800, 34, '#6b4a2a', W / 2, H - 100, 800);
  return new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('No picture')), 'image/jpeg', .92));
}

document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('#fwopen,#fwmonth');
  if (!t) return;
  if (t.id === 'fwopen') costumeOpen(); else month();
});

return { mystery, shelf, station, goldEnd, costumeCard, monthCard, parentMonth, _: { play, picture, state: () => E, month, go: f => { while (E && E.i < E.S.length && !f(E.S[E.i])) { if (E.S[E.i].clue) E.clues.push(E.S[E.i].clue); E.i++; } scene(); } } };
})();
