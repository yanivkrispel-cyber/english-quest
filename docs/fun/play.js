// The fun layer on the phone (specs/fun.md): Crunch Time, Oops, Chacho!, and Chacho's chest with the postcards. Loaded with
// docs/fun/bank.js by loadFun() in src/Index.html, and runs in the app's global scope: it uses the app's helpers (esc, icon,
// notes, sayWord, heLine, endPlay, saveSt...). Only one top-level name: FN. Server: src/Fun.js.
const FN = (() => {

// ---------- Look ----------
const st = document.createElement('style');
st.id = 'fncss';
st.textContent = `
.fn-stage{flex:1;min-height:0;position:relative;border-radius:30px;overflow:hidden;background:#bfe3ff center/cover no-repeat;display:flex;flex-direction:column;
  box-shadow:0 22px 44px -22px rgba(38,40,80,.45),inset 0 0 0 1.5px rgba(255,255,255,.65)}
.fn .fn-stage{min-height:360px}
.fn-stage::before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.34),rgba(255,255,255,0) 30%);pointer-events:none}
.fn-stage>*{position:relative}
/* Crunch Time */
.fn-hud{display:flex;align-items:center;gap:10px;padding:10px 12px 4px;flex:none}
.fn-hud>img{width:76px;height:76px;object-fit:contain;flex:none;filter:drop-shadow(0 6px 6px rgba(38,40,80,.28))}
.fn-hud>img.hop{animation:fnhop .34s ease}
.fn-time{flex:1;height:18px;border-radius:10px;background:rgba(255,255,255,.78);padding:3px;box-shadow:0 4px 12px -4px rgba(38,40,80,.35)}
.fn-time i{display:block;height:100%;border-radius:8px;background:linear-gradient(90deg,#34d399,#10b981);transform-origin:0 50%}
.fn-time.low i{background:linear-gradient(90deg,#fdba74,#f97316)}
.fn-left{flex:1;font-size:14px;font-weight:800;color:var(--ink);background:rgba(255,255,255,.82);border-radius:12px;padding:6px 12px;text-align:center}
.fn-cnt{display:flex;align-items:center;gap:6px;min-width:84px;justify-content:center;padding:6px 12px;border-radius:999px;background:#fff;font-size:22px;font-weight:800;box-shadow:0 6px 14px -6px rgba(38,40,80,.4)}
.fn-cnt svg{width:26px;height:26px}
.fn-x2{position:absolute;right:16px;top:72px;padding:3px 10px;border-radius:999px;background:#7c2d12;color:#fff;font-size:14px;font-weight:800;opacity:0;transform:scale(.6);transition:opacity .15s,transform .2s cubic-bezier(.3,1.7,.5,1);z-index:2}
.fn-stage.turbo .fn-x2{opacity:1;transform:none}
.fn-stage.turbo{box-shadow:0 22px 44px -22px rgba(38,40,80,.45),inset 0 0 0 5px #fbbf24}
.fn-board{flex:1;min-height:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));grid-auto-flow:column;gap:10px 12px;padding:8px 14px 16px;width:100%;max-width:620px;margin:0 auto;box-sizing:border-box}
.fn-t{border:0;border-radius:22px;background:#fff;font:inherit;font-weight:800;font-size:20px;line-height:1.2;color:var(--ink);padding:4px 8px;min-height:0;min-width:0;display:grid;place-items:center;text-align:center;cursor:pointer;
  box-shadow:0 5px 0 #d5d3e4,0 12px 18px -8px rgba(38,40,80,.4);-webkit-tap-highlight-color:transparent;transition:transform .08s,box-shadow .08s,opacity .18s,visibility .18s;overflow:hidden}
.fn-t.m{font-size:17px;font-weight:700}
.fn-t img{width:100%;height:100%;min-height:0;object-fit:contain;padding:4px;box-sizing:border-box}
.fn-t:active{transform:translateY(3px);box-shadow:0 2px 0 #d5d3e4}
.fn-t:focus-visible{outline:3px solid var(--primary);outline-offset:2px}
.fn-t.s{background:#e0e7ff;box-shadow:0 5px 0 #6366f1,0 0 0 3px #6366f1}
.fn-t.k{background:#bbf7d0;box-shadow:0 5px 0 #15803d,0 0 0 3px #15803d}
.fn-t.no{background:#ffe4d3;box-shadow:0 5px 0 #c2410c,0 0 0 3px #c2410c;animation:shake .35s}
.fn-t.gone{opacity:0;visibility:hidden;pointer-events:none}
.fn-t.in{animation:fnin .24s cubic-bezier(.3,1.5,.5,1) both}
.fn-fly{position:fixed;width:34px;height:34px;z-index:70;pointer-events:none;left:0;top:0}
.fn-fe{position:fixed;width:20px;height:50px;z-index:70;pointer-events:none}
@keyframes fnin{from{transform:scale(.7);opacity:0}}
@keyframes fnhop{45%{transform:translateY(-9px) scale(1.07)}}
/* The first card of a game */
.fn-intro{margin:auto 14px 14px;padding:20px 18px;border-radius:28px;background:#fff;display:grid;gap:10px;justify-items:center;text-align:center;box-shadow:0 18px 34px -18px rgba(38,40,80,.5)}
.fn-hero{width:min(62%,38vh,250px);margin:auto auto -26px;filter:drop-shadow(0 12px 12px rgba(38,40,80,.3));min-height:0;object-fit:contain;flex:0 1 auto}
.fn-intro h2{margin:0;font-size:24px;text-wrap:balance}
.fn-intro .sub{margin:0;font-size:15px;color:#3b3f55}
.fn-dock{flex:none;display:flex;flex-direction:column;gap:10px}
/* Oops, Chacho! */
.fn-say{margin:14px 14px 0;padding:12px 12px 14px;border-radius:24px;background:#fff;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 3px;box-shadow:0 12px 24px -12px rgba(38,40,80,.45);flex:none}
.fn-say::after{content:'';position:absolute;left:34%;bottom:-11px;border:12px solid transparent;border-top-color:#fff;border-bottom:0}
.fn-say .speaker{width:44px;height:44px;margin-right:4px}
.fn-w{border:0;background:#eef0fb;border-radius:12px;font:inherit;font-size:20px;font-weight:700;color:var(--ink);min-height:44px;padding:4px 9px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.fn-w:focus-visible{outline:3px solid var(--primary)}
.fn-w:disabled{color:var(--ink);opacity:1;cursor:default}
.fn-say.hit .fn-w{background:none}
.fn-w.no{animation:shake .35s;background:#ffe4d3}
.fn-w.help{background:#fde68a}
.fn-say.hit .fn-w.x{background:#ffd9c2;color:#7c2d12;text-decoration:line-through;text-decoration-thickness:3px}
.fn-say.hit .fn-w.r{background:#bbf7d0;color:#065f46;animation:fnin .3s cubic-bezier(.3,1.7,.5,1) both}
.fn-scene{flex:1;min-height:0;display:flex;align-items:flex-end;justify-content:center;gap:2%;padding:14px 12px 12px;container-type:size}
.fn-scene .co{height:min(94cqh,64cqw);width:min(94cqh,64cqw);object-fit:contain;filter:drop-shadow(0 10px 10px rgba(38,40,80,.28))}
.fn-scene .co.hop{animation:fnhop .36s ease}
.fn-scene .pi{height:min(62cqh,34cqw);width:min(62cqh,34cqw);object-fit:contain;filter:drop-shadow(0 8px 8px rgba(38,40,80,.3))}
.fn-scene .pi.in{animation:fnin .3s cubic-bezier(.3,1.7,.5,1) both}
.fn-hint{min-height:48px;display:grid;place-content:center;text-align:center;font-weight:700;font-size:16px;line-height:1.3;text-wrap:balance}
.fn-hint.talk{background:#fff;border-radius:20px;padding:6px 14px;box-shadow:0 8px 18px -10px rgba(38,40,80,.4)}
.fn-slot{min-height:58px;display:grid}
.fn-slot .opts{margin:0}
.fn-slot .opt{min-height:58px;padding:4px 6px;overflow-wrap:anywhere}
.fn-slot .opt.long{font-size:14px}
.fn-slot .opt.off{opacity:.4}
/* The end */
.fn-crackers{display:flex;align-items:center;justify-content:center;gap:8px}
.fn-crackers svg{width:46px;height:46px}
.fn-again{display:grid;gap:8px;margin-top:8px}
.fn-again>div{display:flex;align-items:center;gap:10px;font-size:15px}
.fn-again img{width:34px;height:34px;object-fit:contain}
/* The chest */
.fn-chest{display:grid;justify-items:center;gap:10px;text-align:center;padding:18px 16px}
.fn-chest .fn-box{width:min(46vw,190px);height:min(46vw,190px);object-fit:contain;filter:drop-shadow(0 14px 14px rgba(38,40,80,.25))}
.fn-chest .fn-box.full{animation:fnwait 1.6s ease-in-out infinite}
@keyframes fnwait{0%,60%,100%{transform:none}70%{transform:rotate(-4deg) scale(1.04)}80%{transform:rotate(4deg) scale(1.04)}90%{transform:rotate(-2deg)}}
.fn-goals{display:grid;gap:8px}
.fn-goal{min-height:62px}
.fn-goal .tile img,.fn-goal .pic{width:42px;height:42px;object-fit:contain}
.fn-goal b{white-space:normal!important}
.fn-goal.done{cursor:default}
.fn-goal .ck{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:#0f766e;color:#fff;font-size:18px;flex:none}
.fn-goal .n{font-weight:800;font-size:15px;flex:none;color:#3730a3}
.fn-album{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}
.fn-th{position:relative;aspect-ratio:4/5;border:5px solid #fff;border-radius:16px;padding:0;overflow:hidden;background:#dfe7f7 center/cover;cursor:pointer;box-shadow:0 8px 16px -8px rgba(38,40,80,.45)}
.fn-th img{position:absolute;left:8%;bottom:0;width:84%;object-fit:contain}
.fn-th.gold{border-color:#f5c04a}
.fn-th.new{box-shadow:0 0 0 4px var(--primary)}
.fn-th:focus-visible{outline:3px solid var(--primary)}
.fn-th.lock{border:2px dashed rgba(60,58,105,.34);background:rgba(255,255,255,.4);box-shadow:none;display:grid;place-items:center;color:var(--faint);font-size:15px;font-weight:800;cursor:default}
.fn-open{position:fixed;inset:0;z-index:80;display:grid;place-items:center;padding:16px calc(16px + env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left));background:rgba(28,26,56,.72);overflow-y:auto}
.fn-open .fn-box{width:min(64vw,40vh,280px);animation:fnshake .5s ease-in-out infinite}
@keyframes fnshake{25%{transform:rotate(-5deg) translateY(-4px)}75%{transform:rotate(5deg) translateY(-4px)}}
.fn-pc{width:min(100%,390px);border-radius:26px;background:#fffdf6;padding:12px;display:grid;gap:12px;box-shadow:0 40px 80px -30px rgba(0,0,0,.7)}
.fn-pc.gold{background:linear-gradient(160deg,#fff3c9,#f7cf6b)}
.fn-pc.in{animation:fnflip .6s cubic-bezier(.3,1.3,.5,1) both}
@keyframes fnflip{from{transform:perspective(900px) rotateY(80deg) scale(.6);opacity:0}}
.fn-pc .ph{position:relative;height:min(38vh,290px);border-radius:18px;overflow:hidden;background:#bfe3ff center 70%/cover}
.fn-pc .ph .co{position:absolute;left:50%;bottom:0;transform:translateX(-50%);height:84%;max-width:90%;object-fit:contain;filter:drop-shadow(0 10px 10px rgba(38,40,80,.3))}
.fn-pc .stamp{position:absolute;right:10px;top:10px;padding:7px 11px;background:#fffdf6;color:#3b3f55;font-weight:800;font-size:13px;line-height:1.15;text-align:center;border-radius:3px;transform:rotate(4deg);box-shadow:0 0 0 3px #fffdf6,0 0 0 4.5px rgba(60,58,105,.35)}
.fn-pc .tx{display:flex;gap:10px;align-items:flex-start;font-size:18px;line-height:1.42;font-weight:600;padding:0 4px;color:#232538}
.fn-pc .tx .saybtn{flex:none}
.fn-pc .sg{text-align:right;font-weight:800;padding:0 6px;color:#b91c1c}
.fn-pc .he{font-size:16px;line-height:1.5;padding:0 6px;color:#3b3f55}
.fn-pc .btns{margin:0;display:flex;gap:10px}
.fn-pc .btns .btn{flex:1}
@media (max-height:700px){
  .fn-hud>img{width:58px;height:58px}
  .fn-hud{padding-top:6px}
  .fn-x2{top:54px}
  .fn-board{gap:8px 10px;padding:6px 12px 14px}
  .fn-t{font-size:18px}.fn-t.m{font-size:16px}
  .fn-w{font-size:18px;min-height:40px;padding:2px 7px}
  .fn-say{margin:10px 10px 0;padding:8px 8px 10px}
  .fn-intro{padding:14px;gap:8px}
  .fn-intro h2{font-size:21px}
  .fn-pc .tx{font-size:16.5px}
}
@media (orientation:landscape) and (min-height:501px){
  .fn-board{max-width:820px}
  .fn-t{font-size:22px}.fn-t.m{font-size:19px}
  .fn-pc{width:min(100%,460px)}
}
@media (prefers-reduced-motion:reduce){.fn-stage *,.fn-chest *,.fn-open *{animation:none!important;transition:none!important}}
`;
document.head.appendChild(st);

const CR = '<svg viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="fncr" x2="0" y2="1"><stop stop-color="#ffdf9c"/><stop offset="1" stop-color="#e9a548"/></linearGradient></defs><path d="M7 4q3 3 6.5 0 3.5 3 6.5 0 3.5 3 6.5 0 3.5 3 6.5 0l3 3q-3 3 0 6.5-3 3.5 0 6.5-3 3.5 0 6.5-3 3.5 0 6.5l-3 3q-3-3-6.5 0-3.5-3-6.5 0-3.5-3-6.5 0-3.5-3-6.5 0l-3-3q3-3 0-6.5 3-3.5 0-6.5 3-3.5 0-6.5 3-3.5 0-6.5z" fill="url(#fncr)" stroke="#c9812b" stroke-width="1.5"/><g fill="#b5701f"><circle cx="14" cy="14" r="1.9"/><circle cx="26" cy="14" r="1.9"/><circle cx="20" cy="20" r="1.9"/><circle cx="14" cy="26" r="1.9"/><circle cx="26" cy="26" r="1.9"/></g></svg>';
const FE = '<path d="M12 2C24 16 24 38 12 50 0 38 0 16 12 2z" fill="#e5382c"/><path d="M12 2C18 16 18 38 12 50z" fill="#b9231a"/><path d="M12 10V59" stroke="#ffd9c9" stroke-width="2" stroke-linecap="round"/>';
const SVGNS = 'http:' + '//www.w3.org/2000/svg';
const byId = id => document.getElementById(id);
const placeSrc = p => ASSETS + 'nest/places/' + p + '.webp?v=' + NEST_V;
const PLACES = ['park', 'beach', 'farm', 'kitchen', 'playroom', 'savanna', 'sky', 'town', 'home'];
// The words whose clay picture has another name.
const PIC_AS = { teeth: 'tooth', ears: 'ear', feet: 'foot', fingers: 'finger', clocks: 'clock', sheep: '', chickens: 'chicken', sock: 'socks', grandma: 'grandma', shoe: 'shoes' };
let PICS = null;
const picOf = w => {
  PICS = PICS || new Set(EQ_FUN.crunch.pics);
  const k = PIC_AS.hasOwnProperty(w) ? PIC_AS[w] : w;
  return k && (PICS.has(k) || k === 'socks' || k === 'grandma') ? ASSETS + 'nest/pics/' + k.replace(/ /g, '-') + '.webp' : '';
};
const both = (en, he) => `<span>${en}${heLine(he)}</span>`;
const speak = (t, o) => { if (!soundOn()) { if (o && o.onEnd) o.onEnd(); return; } if (!sayClip(t, o || {})) { if (o && o.onEnd) setTimeout(o.onEnd, 900); } };
const hop = (el, pose) => { if (!el) return; if (pose) el.src = cocoSrc(pose); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); };

// A burst of Chacho's feathers from an element.
function feathers(el, n){
  if (calmMotion() || !el) return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < (n || 12); i++) {
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('class', 'fn-fe'); s.setAttribute('viewBox', '0 0 24 60'); s.innerHTML = FE;
    s.style.left = r.left + r.width / 2 - 10 + 'px'; s.style.top = r.top + r.height * .45 + 'px';
    document.body.appendChild(s);
    const x = (Math.random() - .5) * 320, y = -60 - Math.random() * 190;
    const a = s.animate([{ transform: 'rotate(0)' }, { transform: `translate(${x * .7}px,${y}px) rotate(${x}deg)`, offset: .35 }, { transform: `translate(${x}px,240px) rotate(${x * 3}deg)`, opacity: 0 }], { duration: 1400 + Math.random() * 700, easing: 'ease-out' });
    a.onfinish = a.oncancel = () => s.remove();
  }
}
const frame = (title, sub, body) => `<div class="gscreen gplay fn" id="fn"><div class="gtop"><button class="btn btn-glass icon-btn" id="fnx" title="Stop" aria-label="Stop">${icon('x')}</button>
  <div style="flex:1;min-width:0"><h2>${title}</h2><div class="sub" id="fnsub" style="font-size:13px;margin:0">${sub}</div></div>${soundBtn()}</div>${body}</div>`;
// A result screen: taps meant for the board that was here a moment ago do nothing.
const early = () => { const at = Date.now(); app.firstElementChild.addEventListener('click', e => { if (Date.now() - at < 550) { e.stopPropagation(); e.preventDefault(); } }, true); return at; };
const leave = () => { C = O = null; speechStop(); renderDash(); };
const level = () => kidLevels(dash.girl.level);

// ---------- Crunch Time ----------
const SEC = 45, CALM = 12, TURBO = 5;
let C = null;
const pairsOf = lv => lv === 'a1' ? EQ_FUN.crunch.pics.map(w => ({ w, pic: picOf(w) })) : EQ_FUN.crunch[lv].map(([w, m]) => ({ w, m }));
const clash = (a, b) => a.w === b.w || (a.m && b.m && defClash(a.m, b.m));

function crunch(){
  C = O = null;
  useNote('crunch');
  const best = dash.fun ? dash.fun.best : 0, low = dash.girl.level === 'a1';
  app.innerHTML = frame('Crunch Time', best ? 'Your best: ' + best + ' crackers' : 'Match the pairs', `<div class="fn-stage" style="background-image:url(${placeSrc('park')})">
      <img class="fn-hero" src="${cocoSrc('eat')}" alt="">
      <div class="fn-intro"><h2>${low ? 'Match the picture and the word' : 'Match the word and its meaning'}</h2>${heLine(low ? 'מתאימים תמונה למילה' : 'מתאימים מילה להסבר שלה')}
        <div class="sub">Every pair is a cracker for me. Five in a row, and a pair is two crackers!${heLine('כל זוג הוא קרקר לצ׳אצ׳ו. אחרי חמישה ברצף כל זוג שווה שני קרקרים!')}</div></div></div>
    <div class="fn-dock"><button class="btn btn-primary btn-block" id="fngo">${icon('timer')} ${both('Start: ' + SEC + ' seconds', 'מתחילים: ' + SEC + ' שניות')}</button>
      <button class="btn btn-glass btn-block" id="fncalm">${icon('leaf')} ${both('Calm mode, no clock', 'מצב רגוע, בלי שעון')}</button></div>`);
  byId('fnx').onclick = leave;
  byId('fngo').onclick = () => crunchStart(false);
  byId('fncalm').onclick = () => crunchStart(true);
  focusTo(byId('fngo'));
}

function crunchStart(calm){
  const lv = level(), pool = [].concat(...lv.map(pairsOf)), key = 'eq_crunch_' + session.name;
  // The words of her last rounds come later.
  const seen = store.get(key) || [], fresh = shuffle(pool.filter(p => seen.indexOf(p.w) < 0)), old = shuffle(pool.filter(p => seen.indexOf(p.w) >= 0));
  C = { calm, bag: fresh.concat(old), live: [], n: 0, pairs: 0, clean: 0, streak: 0, miss: {}, sel: null, wait: [], left: SEC * 1000, last: Date.now(), used: [], key, lv: dash.girl.level, dealt: 0, on: true };
  app.innerHTML = frame('Crunch Time', calm ? 'Calm mode' : 'Level ' + esc(dash.girl.levelLabel), `<div class="fn-stage" id="fnst" style="background-image:url(${placeSrc(pick(PLACES))})">
      <div class="fn-hud"><img id="fnco" src="${cocoSrc('happy')}" alt="">${calm ? `<div class="fn-left" id="fnl">${CALM} pairs to go</div>` : '<div class="fn-time" id="fnt" role="img" aria-label="Time left"><i></i></div>'}
        <div class="fn-cnt" aria-label="Crackers">${CR}<span id="fnn">0</span></div></div><span class="fn-x2" aria-hidden="true">x2</span>
      <div class="fn-board" id="fnb"></div></div>`);
  byId('fnx').onclick = () => { if (C && C.pairs) return crunchEnd(); leave(); };
  const B = byId('fnb'), four = [deal(), deal(), deal(), deal()], left = shuffle(four), right = shuffle(four);
  left.forEach(p => B.appendChild(tile(p, 'l'))); right.forEach(p => B.appendChild(tile(p, 'r')));
  B.onclick = e => { const b = e.target.closest('.fn-t'); if (b) crunchTap(b); };
  focusTo(B.querySelector('.fn-t'));
  if (!calm) crunchClock();
}
// The next pair: never one that could be mixed up with a pair on the board.
function deal(){
  if (C.calm && C.dealt >= CALM) return null;
  let i = C.bag.findIndex(p => !C.live.some(q => clash(p, q)));
  if (i < 0) i = 0;
  const p = C.bag.splice(i, 1)[0];
  if (C.bag.length < 8) C.bag = C.bag.concat(shuffle([].concat(...level().map(pairsOf)).filter(q => q.w !== p.w && !C.bag.some(x => x.w === q.w) && !C.live.some(x => x.w === q.w))));
  C.live.push(p); C.dealt++;
  return p;
}
// Left: the picture (A1) or the word. Right: the word (A1) or the meaning.
function tile(p, side){
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.s = side;
  return face(b, p);
}
function face(b, p){
  b.p = p; b.className = 'fn-t in';
  if (p.pic && b.dataset.s === 'l') b.innerHTML = `<img src="${esc(p.pic)}" alt="${esc('picture: ' + p.w)}" draggable="false">`;
  else { b.textContent = p.pic || b.dataset.s === 'l' ? p.w : p.m; if (!p.pic && b.dataset.s === 'r') b.classList.add('m'); }
  return b;
}
const saysWord = b => b.p.pic ? b.dataset.s === 'r' : b.dataset.s === 'l';
function crunchTap(b){
  if (!C || !C.on || b.classList.contains('gone') || b.classList.contains('k')) return;
  b.classList.remove('in', 'no');
  const a = C.sel;
  if (a === b) { b.classList.remove('s'); b.removeAttribute('aria-pressed'); C.sel = null; return; }
  if (!a || a.dataset.s === b.dataset.s) {
    if (a) { a.classList.remove('s'); a.removeAttribute('aria-pressed'); }
    C.sel = b; b.classList.add('s'); b.setAttribute('aria-pressed', 'true');
    notes([[440, 0, .05, .03]]);
    if (saysWord(b)) speak(b.p.w);
    return;
  }
  C.sel = null; a.classList.remove('s'); a.removeAttribute('aria-pressed');
  const word = (a.dataset.s === 'l' ? a : b).p;
  if (a.p !== b.p) {
    [a, b].forEach(x => { x.classList.remove('no'); void x.offsetWidth; x.classList.add('no'); setTimeout(() => x.classList.remove('no'), 420); });
    notes([[247, 0, .16, .05, 'triangle']]);
    C.miss[word.w] = word; C.streak = 0;
    byId('fnst').classList.remove('turbo');
    hop(byId('fnco'), 'thinking');
    announce('Not a pair');
    return;
  }
  C.pairs++; C.streak++; C.used.push(word.w);
  if (!C.miss[word.w]) C.clean++;
  const turbo = C.streak >= TURBO, k = Math.min(C.streak, 9), f = 523 * Math.pow(2, k / 12), me = C;
  C.n += turbo ? 2 : 1;
  try { if (soundOn() && navigator.vibrate) navigator.vibrate(12); } catch(e){}
  notes([[f, 0, .14, .06, 'triangle'], [f * 1.26, .07, .18, .055, 'triangle']]);
  if (!saysWord(b)) { if (!saysWord(a)) speak(word.w); } else speak(word.w);
  if (C.streak === TURBO) { notes([[1568, .16, .36, .04]]); announce('Five in a row! Two crackers a pair.'); } else announce('A pair! ' + C.n + ' crackers');
  [a, b].forEach(x => x.classList.add('k'));
  byId('fnst').classList.toggle('turbo', turbo);
  fly(b, me, turbo);
  setTimeout(() => [a, b].forEach(x => x.classList.add('gone')), 260);
  C.live = C.live.filter(p => p !== word);
  C.wait.push([a, b, Date.now()]);
  if (C.calm) byId('fnl').textContent = C.pairs < CALM ? CALM - C.pairs + ' pair' + (CALM - C.pairs > 1 ? 's' : '') + ' to go' : 'All done!';
  if (C.calm && C.pairs >= CALM) { C.on = false; return void setTimeout(() => { if (C === me) crunchEnd(); }, 900); }
  // Two empty pairs are filled together and mixed, so a new pair never gives itself away.
  if (C.wait.length > 1) setTimeout(() => { if (C === me) fill(); }, 480);
}
function fill(){
  // Only pairs that have already left the board: a quick player's last pair is still fading.
  const q = C && C.on ? C.wait.filter(x => Date.now() - x[2] > 300) : [];
  if (q.length < 2) return;
  C.wait = C.wait.filter(x => q.indexOf(x) < 0);
  const ps = q.map(deal).filter(Boolean);
  if (!ps.length) return;
  const L = q.map(x => x.find(t => t.dataset && t.dataset.s === 'l')), R = q.map(x => x.find(t => t.dataset && t.dataset.s === 'r'));
  shuffle(L).slice(0, ps.length).forEach((t, i) => face(t, ps[i]));
  shuffle(R).slice(0, ps.length).forEach((t, i) => face(t, ps[i]));
}
// The cracker flies to Chacho.
function fly(b, me, turbo){
  const co = byId('fnco'), land = () => { if (C !== me || !byId('fnn')) return; byId('fnn').textContent = me.n; hop(co, turbo ? 'cool' : 'eat'); };
  if (calmMotion()) return land();
  const r = b.getBoundingClientRect(), t = co.getBoundingClientRect(), d = document.createElement('div');
  d.className = 'fn-fly'; d.innerHTML = CR;
  document.body.appendChild(d);
  const from = [r.left + r.width / 2 - 17, r.top + r.height / 2 - 17], to = [t.left + t.width * .55 - 17, t.top + t.height * .45 - 17];
  const a = d.animate([{ transform: `translate(${from[0]}px,${from[1]}px)` }, { transform: `translate(${(from[0] + to[0]) / 2}px,${Math.min(from[1], to[1]) - 30}px) rotate(160deg) scale(1.1)`, offset: .55 }, { transform: `translate(${to[0]}px,${to[1]}px) rotate(300deg) scale(.5)` }], { duration: 430, easing: 'ease-in' });
  a.onfinish = a.oncancel = () => { d.remove(); land(); };
}
function crunchClock(){
  const me = C, bar = byId('fnt'), i = bar.firstElementChild;
  const tk = setInterval(() => {
    if (C !== me || !C.on || !bar.isConnected) return clearInterval(tk);
    const now = Date.now(), gone = now - C.last;
    C.last = now;
    // A phone in the pocket or another app stops the clock.
    // So does a party over the board (the pet grew from the round before).
    if (document.visibilityState !== 'visible' || gone > 1500 || document.querySelector('.evolve, .overlay')) return;
    C.left -= gone;
    i.style.transform = 'scaleX(' + Math.max(0, C.left / (SEC * 1000)) + ')';
    bar.classList.toggle('low', C.left < 10000);
    if (C.left <= 0) { clearInterval(tk); C.on = false; notes([[523, 0, .2, .05], [659, .1, .2, .05], [784, .2, .34, .05]]); setTimeout(() => { if (C === me) me.pairs ? crunchEnd() : crunchZero(); }, 420); }
  }, 100);
}
function crunchZero(){ C = null; toast('Time! Let\'s try the calm mode.'); crunch(); }

function crunchEnd(){
  const c = C, was = dash.fun ? dash.fun.best : 0, isNew = !c.calm && was > 0 && c.n > was, missed = Object.values(c.miss).slice(0, 3);
  C = null; speechStop();
  store.set(c.key, (store.get(c.key) || []).concat(c.used).slice(-40));
  const R = { game: 'crunch' };
  funSave(R, [c.calm ? 'crunch-calm' : 'crunch', c.lv, c.clean, c.pairs, c.n]);
  endNow = R;
  const line = isNew ? 'Your new best!' : c.calm ? 'Nice and calm. Well done!' : was && c.n < was ? 'Your best: ' + was : was && c.n === was ? 'The same as your best!' : 'Chacho is very full.';
  app.innerHTML = `<div class="gscreen"><div class="result">
      <img class="pet-img" id="fnend" src="${cocoSrc(isNew ? 'celebrate' : c.n >= 10 ? 'cool' : 'eat')}" alt="">
      <div class="fn-crackers">${CR}<h1 aria-label="${c.n} crackers"><span id="endn">${c.n}</span></h1></div>
      <h2>${line}${heLine(isNew ? 'שיא חדש שלכם!' : '')}</h2>${saveLine(R)}</div>
    ${goalStrip()}
    ${missed.length ? `<div class="glass panel"><div class="label">Look again${heLine('הסתכלו שוב')}</div><div class="fn-again">${missed.map(p => `<div>${sayBtn(p.w)}${p.pic ? `<img src="${esc(p.pic)}" alt="">` : ''}<span><b>${esc(p.w)}</b>${p.m ? ' · ' + esc(p.m) : ''}</span></div>`).join('')}</div></div>` : ''}
    <div class="stack" style="gap:10px"><button class="btn btn-primary btn-block" id="again">${icon('arrows-clockwise')} Play again</button>
      <button class="btn btn-glass btn-block" id="home">Back</button></div></div>`;
  window.scrollTo(0, 0);
  byId('again').onclick = () => crunchStart(c.calm);
  byId('home').onclick = () => renderDash();
  early();
  endPlay(R, { correct: c.n, party: isNew });
  const me = byId('fnend');
  setTimeout(() => { if (me.isConnected) feathers(me, isNew ? 18 : 10); }, 900);
}

// ---------- Oops, Chacho! ----------
const OOPS = 5;
let O = null;
function oops(){
  C = null;
  useNote('oops');
  const list = [].concat(...level().map(lv => EQ_FUN.oops[lv].map((r, i) => ({ id: lv + i, r })))), key = 'eq_oops_' + session.name;
  const seen = store.get(key) || [];
  let fresh = shuffle(list.filter(x => seen.indexOf(x.id) < 0));
  // All of them seen: the ones from longest ago come first.
  if (fresh.length < OOPS) fresh = fresh.concat(list.filter(x => seen.indexOf(x.id) >= 0).sort((a, b) => seen.indexOf(a.id) - seen.indexOf(b.id)));
  O = { items: fresh.slice(0, OOPS), i: 0, first: 0, key, lv: dash.girl.level, seen };
  oopsDraw();
}
function oopsDraw(){
  const { r } = O.items[O.i], [s, right, other, line, place] = r, x = s.match(/\*(.+?)\*/)[1];
  Object.assign(O, { st: 0, miss: 0, clean: true, x, right, line, wrongS: s.replace(/\*/g, ''), rightS: s.replace(/\*.+?\*/, right) });
  const pic = picOf(x.toLowerCase());
  const toks = s.split(' ').map((t, k) => { const m = /^(["']?)\*?(.+?)\*?([.,!?:;]*)$/.exec(t), on = t.indexOf('*') >= 0; return `<button class="fn-w" data-k="${k}"${on ? ' data-x="1"' : ''}>${esc(on ? t.replace(/\*/g, '') : t)}</button>`; }).join('');
  app.innerHTML = frame('Oops, Chacho!', 'Sentence ' + (O.i + 1) + ' of ' + OOPS, `<div class="exbar" role="progressbar" aria-label="Round" aria-valuemin="0" aria-valuemax="${OOPS}" aria-valuenow="${O.i}"><i style="width:${O.i / OOPS * 100}%"></i></div>
    <div class="fn-stage" id="fnst" style="background-image:url(${placeSrc(place)})">
      <div class="fn-say" id="fnsay"><button class="btn btn-glass icon-btn speaker" id="fnspk" aria-label="Listen">${icon('speaker-high')}</button>${toks}</div>
      <div class="fn-scene"><img class="co" id="fnco" src="${cocoSrc(pick(['happy', 'point', 'wave', 'shout']))}" alt="">${pic ? `<img class="pi in" id="fnpi" src="${pic}" alt="">` : '<img class="pi" id="fnpi" alt="" hidden>'}</div></div>
    <div class="fn-dock"><div class="fn-hint" id="fnh" aria-live="polite"></div><div class="fn-slot" id="fns"></div></div>`);
  byId('fnx').onclick = leave;
  hint('Chacho mixed up one word. Tap it!', 'צ׳אצ׳ו התבלבל במילה אחת. הקישו עליה!');
  byId('fns').innerHTML = `<button class="btn btn-glass btn-block" disabled>Next ${icon('arrow-right')}</button>`;
  byId('fnspk').onclick = () => sayWord(O.st === 2 ? O.rightS : O.wrongS);
  byId('fnsay').onclick = e => { const b = e.target.closest('.fn-w'); if (b) oopsTap(b); };
  const me = O.items[O.i];
  setTimeout(() => { if (O && O.items[O.i] === me && !O.st) speak(O.wrongS); }, 350);
}
function hint(en, he, talk){ const h = byId('fnh'); h.className = 'fn-hint' + (talk ? ' talk' : ''); h.innerHTML = `<span>${esc(en)}</span>${heLine(he)}`; }
function oopsTap(b){
  if (!O || O.st) return;
  const word = b.textContent.replace(/[.,!?:;]/g, '');
  if (!b.dataset.x) {
    O.clean = false; O.miss++;
    b.classList.remove('no'); void b.offsetWidth; b.classList.add('no');
    notes([[247, 0, .16, .05, 'triangle']]);
    hop(byId('fnco'), 'thinking');
    if (O.miss >= 2) app.querySelector('.fn-w[data-x]').classList.add('help');
    return O.miss >= 2 ? hint('Look at the yellow word. Is it right?', 'הסתכלו על המילה הצהובה. היא מתאימה?') : hint('"' + word + '" is fine. Which word is silly here?', 'המילה הזאת בסדר. איזו מילה מצחיקה כאן?');
  }
  O.st = 1;
  const say = byId('fnsay');
  say.classList.add('hit');
  b.classList.remove('help'); b.classList.add('x');
  say.querySelectorAll('.fn-w').forEach(t => { t.disabled = true; });
  notes([[659, 0, .16, .055], [880, .08, .2, .05]]);
  hop(byId('fnco'), 'surprised');
  hint('Oops! What did I want to say?', 'אופס! מה רציתי להגיד?', true);
  const opts = shuffle([O.right].concat(O.items[O.i].r[2])), slot = byId('fns');
  slot.innerHTML = `<div class="opts three">${opts.map(o => `<button class="opt${o.length > 9 ? ' long' : ''}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
  slot.onclick = e => { const o = e.target.closest('.opt'); if (o) oopsPick(o, b); };
  focusTo(slot.querySelector('.opt'));
}
function oopsPick(o, b){
  if (!O || O.st !== 1 || o.disabled) return;
  if (o.dataset.v !== O.right) {
    O.clean = false;
    o.disabled = true; o.classList.add('off', 'shake');
    notes([[247, 0, .16, .05, 'triangle']]);
    hop(byId('fnco'), 'confused');
    sayClip(o.dataset.v, { plain: true });
    return hint('Hmm, that is silly too! Try another word.', 'גם זה מצחיק! נסו מילה אחרת.', true);
  }
  O.st = 2;
  if (O.clean) O.first++;
  const tail = (/[.,!?:;]+$/.exec(b.textContent) || [''])[0], last = O.i === OOPS - 1;
  b.textContent = O.right + tail; b.classList.remove('x'); b.classList.add('r');
  const pi = byId('fnpi'), pic = picOf(O.right);
  if (pi) { pi.hidden = !pic; if (pic) { pi.src = pic; pi.classList.remove('in'); void pi.offsetWidth; pi.classList.add('in'); } }
  buzz(true, O.i + 1);
  const co = byId('fnco');
  hop(co, pick(['laugh', 'cheer', 'thumbs', 'clap', 'celebrate']));
  feathers(co, 9);
  app.querySelector('.exbar i').style.width = (O.i + 1) / OOPS * 100 + '%';
  hint(O.line, '', true);
  const slot = byId('fns'), me = O.items[O.i];
  slot.onclick = null;
  slot.innerHTML = `<button class="btn btn-primary btn-block" id="fnnext">${last ? 'Finish' : 'Next'} ${icon('arrow-right')}</button>`;
  const at = Date.now();
  byId('fnnext').onclick = () => { if (!O || Date.now() - at < 350) return; speechStop(); O.seen = O.seen.filter(x => x !== me.id).concat([me.id]); O.i++; O.i < O.items.length ? oopsDraw() : oopsEnd(); };
  focusTo(byId('fnnext'));
  const on = () => O && O.items[O.i] === me && O.st === 2;
  speak(O.rightS, { onEnd: () => setTimeout(() => { if (on()) speak(O.line); }, 250) });
}
function oopsEnd(){
  const o = O, R = { game: 'oops' };
  O = null;
  store.set(o.key, o.seen.slice(-120));
  funSave(R, ['oops', o.lv, o.first, OOPS, OOPS]);
  endNow = R;
  const joke = pick(EQ_FUN.jokes);
  app.innerHTML = `<div class="gscreen"><div class="result">
      <img class="pet-img" id="fnend" src="${cocoSrc('shy')}" alt="">
      <h1 aria-label="${OOPS} sentences"><span id="endn">${OOPS}</span></h1>
      <h2>You fixed ${OOPS} silly sentences!${heLine('תיקנתם חמישה משפטים מצחיקים!')}</h2>
      <div class="bubble" style="margin:0">${esc(joke)}</div>
      ${o.first ? `<span class="chip teal">${icon('check')} ${o.first} on the first try</span>` : ''}${saveLine(R)}</div>
    ${goalStrip()}
    <div class="stack" style="gap:10px"><button class="btn btn-primary btn-block" id="again">${icon('arrows-clockwise')} Play again</button>
      <button class="btn btn-glass btn-block" id="home">Back</button></div></div>`;
  window.scrollTo(0, 0);
  byId('again').onclick = oops;
  byId('home').onclick = () => renderDash();
  early();
  endPlay(R, { correct: OOPS, party: o.first === OOPS });
  const me = byId('fnend');
  setTimeout(() => { if (me.isConnected) { feathers(me, 12); speak(joke); } }, 1500);
}

// ---------- The chest and the postcards ----------
const GOALS = {
  mission: { pic: 'target', t: 'Finish a mission', he: 'מסיימים משימה', go: () => { dashTab = 'today'; renderDash(); } },
  crunch: { coco: 'eat', t: n => 'Get ' + n + ' crackers in Crunch Time', he: n => 'אוספים ' + n + ' קרקרים במשחק המהירות', go: () => openFun('crunch') },
  oops: { coco: 'oops', t: n => 'Fix Chacho ' + n + ' times', he: n => 'מתקנים את צ׳אצ׳ו ' + n + ' פעמים', go: () => openFun('oops') },
  right: { pic: 'game-controller', t: n => 'Get ' + n + ' right answers in the games', he: n => n + ' תשובות נכונות במשחקים', go: () => startGame(warmupGame(dash)) },
  talk: { pic: 'chats-circle', t: 'Talk to Chacho', he: 'מדברים עם צ׳אצ׳ו', go: () => startChat() }
};
const val = (x, n) => typeof x === 'function' ? x(n) : x;
const cardOf = n => EQ_FUN.cards[(n - 1) % EQ_FUN.cards.length];
const gold = n => n > EQ_FUN.cards.length;
let fresh = 0;
function chest(){
  C = O = null;
  const f = dash && dash.fun;
  if (!f) return renderDash();
  useNote('chest');
  const left = f.goals.filter(g => !g.done).length, total = EQ_FUN.cards.length, have = Math.min(f.cards, total), again = Math.max(0, f.cards - total);
  const line = f.waiting ? (f.waiting > 1 ? f.waiting + ' postcards are waiting for you!' : 'A postcard is waiting for you!') : f.earned ? 'You did it! A new chest comes tomorrow.' : left === 3 ? 'Three small goals open the chest.' : left + ' more goal' + (left > 1 ? 's' : '') + ', and it opens!';
  const he = f.waiting ? 'מחכה לכם גלויה!' : f.earned ? 'כל הכבוד! מחר מגיעה תיבה חדשה.' : left === 3 ? 'שלוש מטרות קטנות פותחות את התיבה.' : 'עוד ' + (left > 1 ? 'שתי מטרות' : 'מטרה אחת') + ', והיא נפתחת!';
  const slots = Math.min(total, Math.max(6, Math.ceil((have + 1) / 3) * 3));
  app.innerHTML = `<div class="stack" id="fnchest">
    <div class="gtop"><button class="btn btn-glass icon-btn" id="fnback" title="Back" aria-label="Back">${icon('arrow-left')}</button>
      <div style="flex:1;min-width:0"><h2>Chacho's chest</h2><div class="sub" style="font-size:13px;margin:0">Three goals a day, one postcard</div></div></div>
    <div class="glass fn-chest"><img class="fn-box${f.waiting ? ' full' : ''}" src="${ASSETS}icons/treasure-chest.webp?v=${ICONS_V}" alt="">
      <h2 style="margin:0">${line}</h2>${heLine(he)}
      ${f.waiting ? `<button class="btn btn-primary btn-block" id="fnopen">${both('Open the chest', 'פותחים את התיבה')}</button>` : ''}</div>
    <div class="glass panel"><div class="label">Today's goals${heLine('המטרות של היום')}</div><div class="fn-goals mt-s">${f.goals.map((g, i) => {
      const G1 = GOALS[g.k], pic = G1.coco ? `<img class="pic" src="${cocoSrc(G1.coco)}" alt="">` : `<img class="pic" src="${ASSETS}icons/${G1.pic}.webp?v=${ICONS_V}" alt="">`;
      const txt = `<span class="drow-main"><b>${val(G1.t, g.need)}</b>${heLine(val(G1.he, g.need))}</span>`;
      return g.done ? `<div class="soft drow fn-goal done">${pic}${txt}<span class="ck" role="img" aria-label="Done">${icon('check')}</span></div>`
        : `<button class="soft drow fn-goal" data-goal="${i}">${pic}${txt}${g.need > 1 ? `<span class="n">${g.have}/${g.need}</span>` : ''}${icon('caret-right')}</button>`; }).join('')}</div></div>
    <div class="glass panel"><div class="row-flex between"><div class="label">Chacho's postcards${heLine('הגלויות של צ׳אצ׳ו')}</div><span class="chip">${have} of ${total}</span></div>
      <div class="fn-album">${Array.from({ length: slots }, (_, k) => { const n = k + 1, num = n <= again ? n + total : n, c = cardOf(n);
        return n <= have ? `<button class="fn-th${gold(num) ? ' gold' : ''}${fresh === num ? ' new' : ''}" data-card="${num}" aria-label="Postcard ${n}: ${esc(c.place)}" style="background-image:url(${placeSrc(c.place)})"><img src="${cocoSrc(c.pose)}" alt="" loading="lazy"></button>`
          : `<div class="fn-th lock" role="img" aria-label="Postcard ${n}, not here yet">${n}</div>`; }).join('')}</div></div></div>`;
  window.scrollTo(0, 0);
  fresh = 0;
  byId('fnback').onclick = () => renderDash();
  const op = byId('fnopen'); if (op) op.onclick = openIt;
  app.querySelectorAll('[data-goal]').forEach(b => b.onclick = () => GOALS[f.goals[b.dataset.goal].k].go());
  app.querySelectorAll('[data-card]').forEach(b => b.onclick = () => { const ov = layer(); card(ov, Number(b.dataset.card), false); });
}
function layer(){
  const ov = document.createElement('div');
  // .overlay: the app's own dialog (focus inside, Tab stays, Escape closes).
  ov.className = 'overlay fn-open';
  ov.setAttribute('aria-label', 'A postcard from Chacho');
  document.body.appendChild(ov);
  return ov;
}
async function openIt(){
  if (document.querySelector('.fn-open')) return;
  const ov = layer(), want = dash.fun.cards + 1;
  ov.innerHTML = `<img class="fn-box" src="${ASSETS}icons/treasure-chest.webp?v=${ICONS_V}" alt="">`;
  notes([[196, 0, .12, .05, 'triangle'], [220, .25, .12, .05, 'triangle'], [247, .5, .12, .05, 'triangle'], [294, .75, .16, .05, 'triangle']]);
  const t0 = Date.now();
  try {
    const d = await call('apiChestOpen', session.name, session.pin, want), n = d.newCard;
    setDash(d); homeStale = true; fresh = n;
    const c = cardOf(n), im = new Image(); im.src = placeSrc(c.place); new Image().src = cocoSrc(c.pose);
    await new Promise(r => setTimeout(r, calmMotion() ? 0 : Math.max(0, 1100 - (Date.now() - t0))));
    if (!ov.isConnected) return;
    notes([[523, 0, .3, .055], [659, .1, .3, .055], [784, .2, .3, .055], [1047, .3, .5, .06]]);
    feathers(ov.querySelector('.fn-box'), 18);
    card(ov, n, true);
  } catch(e){
    ov.remove();
    toast(e.app ? e.message : 'No connection. Your postcard is safe. Try again in a moment.', true);
    if (!e.app) return;
    try { setDash(await call('apiDashboard', session.name, session.pin)); if (byId('fnchest')) chest(); } catch(x){}
  }
}
function card(ov, n, isNew){
  const c = cardOf(n), low = lowKid(), text = low ? c.e : c.h;
  ov.innerHTML = `<div class="fn-pc${gold(n) ? ' gold' : ''} in"><div class="ph" style="background-image:url(${placeSrc(c.place)})"><img class="co" src="${cocoSrc(c.pose)}" alt=""><span class="stamp">${gold(n) ? 'GOLD<br>' : ''}No. ${(n - 1) % EQ_FUN.cards.length + 1}</span></div>
    <div class="tx"><span>${esc(text)}</span>${sayBtn(text)}</div><div class="sg">Chacho</div>
    ${low && heOn() ? `<div class="he" id="fnhe" dir="rtl" lang="he" hidden>${esc(c.he)}</div>` : ''}
    <div class="btns">${low && heOn() ? '<button class="btn btn-glass" id="fnheb" lang="he">בעברית</button>' : ''}<button class="btn btn-primary" id="fnok" data-close>${isNew ? 'Put it in my album' : 'Close'}</button></div></div>`;
  ov.done = () => { speechStop(); ov.remove(); chest(); };
  if (!isNew) ov.onclick = e => { if (e.target === ov) ov.done(); };
  byId('fnok').onclick = ov.done;
  const h = byId('fnheb'); if (h) h.onclick = () => { byId('fnhe').hidden = false; h.remove(); };
  focusTo(byId('fnok'));
  setTimeout(() => { if (ov.isConnected) speak(text); }, isNew ? 900 : 350);
}

return { crunch, oops, chest, feathers, _: { state: () => ({ C, O }), crunchStart, pairsOf } };
})();
