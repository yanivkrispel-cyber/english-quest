// Small surprises in the games (specs/fun.md, stage 2): Chacho bursts in, the twist of the day, and a round against Chacho.
// Loaded with docs/fun/bank.js and play.js by loadFun() in src/Index.html, in the app's global scope. One top-level name: FX.
const FX = (() => {
const st = document.createElement('style');
st.id = 'fxcss';
st.textContent = `
/* Chacho bursts in */
.fx-in{position:fixed;inset:0;z-index:58;border:0;padding:0;background:rgba(40,44,70,.3);font:inherit;color:var(--ink);cursor:pointer;overflow:hidden;display:block;width:100%;text-align:left}
.fx-in .co{position:absolute;width:min(62vw,300px);height:min(62vw,300px);object-fit:contain;filter:drop-shadow(0 16px 16px rgba(38,40,80,.35));bottom:14%;left:50%;margin-left:calc(min(62vw,300px)/-2)}
.fx-in .say{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(14% + min(62vw,300px) + 6px);width:min(86vw,380px);box-sizing:border-box;padding:14px 18px;border-radius:26px;background:#fff;font-size:19px;font-weight:700;line-height:1.35;text-align:center;text-wrap:balance;
  box-shadow:0 22px 40px -18px rgba(20,20,60,.6);animation:fxpop .3s .25s cubic-bezier(.3,1.6,.5,1) both}
.fx-in .say::after{content:'';position:absolute;left:50%;margin-left:-12px;bottom:-12px;border:13px solid transparent;border-top-color:#fff;border-bottom:0}
.fx-in .go{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(5% + env(safe-area-inset-bottom));padding:10px 22px;border-radius:999px;background:#fff;font-weight:800;font-size:16px;box-shadow:0 10px 20px -10px rgba(20,20,60,.6)}
.fx-in:focus-visible .go{outline:3px solid var(--primary);outline-offset:2px}
.fx-in.side .co{animation:fxside .5s cubic-bezier(.3,1.4,.5,1) both}
.fx-in.up .co,.fx-in.sneeze .co{animation:fxup .45s cubic-bezier(.3,1.5,.5,1) both}
.fx-in.across .co{animation:fxacross .8s cubic-bezier(.2,.9,.4,1) both}
.fx-in.peek .co{bottom:auto;top:-5%;rotate:180deg;animation:fxpeek .5s cubic-bezier(.3,1.4,.5,1) both}
.fx-in.peek .say{bottom:auto;top:calc(min(62vw,300px) - 5% + 8px)}
.fx-in.peek .say::after{bottom:auto;top:-12px;border:13px solid transparent;border-bottom-color:#fff;border-top:0}
@keyframes fxpop{from{opacity:0;scale:.7}}
@keyframes fxside{from{transform:translateX(90vw) rotate(20deg)}}
@keyframes fxup{from{transform:translateY(80vh)}}
@keyframes fxacross{from{transform:translate(-100vw,-30vh) rotate(-24deg)}}
@keyframes fxpeek{from{transform:translateY(120%)}}
/* The twist of the day: only inside a game played alone (html[data-tw]) */
html[data-tw=upside] .gplay :is(.qpic,.fbcoco,#gpet,.fn-scene img,.fn-hud>img,.fn-hero,.rv-co){rotate:180deg}
html[data-tw=bighead] .gplay :is(#gpet,.fbcoco){scale:1.3}
html[data-tw=bighead] .gplay :is(.fn-scene .co,.fn-hud>img){scale:1.16}
html[data-tw=jelly] .gplay :is(.opt,.tok,.fn-t,.fn-w,.btn):active{animation:fxjelly .5s}
html[data-tw=jelly] .gplay :is(.opt.ok,.fn-t.k,.fn-w.r){animation:fxjelly .7s}
@keyframes fxjelly{20%{scale:1.1 .88}40%{scale:.93 1.08}60%{scale:1.04 .96}80%{scale:.98 1.02}}
html[data-tw=disco] .gplay::before{content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;background:conic-gradient(from 0deg at 50% 40%,#ffd6ec,#dcd8ff,#c9f1ff,#d5ffe4,#fff3c4,#ffd6ec);opacity:.85;animation:fxdisco 16s linear infinite}
html[data-tw=disco] .gplay :is(.fbcoco,#gpet,.fn-scene .co){animation:fxsway 1.4s ease-in-out infinite}
@keyframes fxdisco{to{filter:hue-rotate(360deg)}}
@keyframes fxsway{0%,100%{rotate:-4deg}50%{rotate:4deg}}
/* Against Chacho */
.fx-say{min-height:22px;text-align:center;font-size:14px;font-weight:700;color:#3b3f55;text-wrap:balance}
.fx-say b{color:var(--ink)}
.fx-vs{display:flex;align-items:flex-end;justify-content:center;gap:10px}
.fx-vs>div{display:grid;justify-items:center;gap:4px;font-size:15px;font-weight:800}
.fx-vs img,.fx-vs svg{width:min(34vw,140px);height:min(34vw,140px);object-fit:contain}
.fx-vs b{font-size:34px;line-height:1}
@media (max-height:700px){.fx-vs img,.fx-vs svg{width:84px;height:84px}.fx-vs>div{gap:1px;font-size:14px}.fx-vs b{font-size:28px}}
.botrace .lane{grid-template-columns:92px minmax(0,1fr) 20px}
@media (max-height:700px){.botrace{padding:14px 12px 7px;gap:5px}.botrace .track{height:24px}.fx-say{font-size:13px;line-height:1.25}}
.race .lwho .rv-co{width:34px;height:34px;object-fit:contain}
.race img.runner{object-fit:contain}
@media (prefers-reduced-motion:reduce){.fx-in *,html[data-tw] .gplay *,html[data-tw] .gplay::before{animation:none!important}}
`;
document.head.appendChild(st);

const he = t => lowKid() && heOn() && t ? heLine(t) : '';
const quietSay = (t, end) => soundOn() && sayClip(t, { onEnd: end || null, plain: true });

// ---------- Chacho bursts in ----------
// Now and then, between two questions after a right answer, never near the start or the end. Every third practice; a kid who
// taps him away three times in a row meets him only every tenth. next() goes on to the question.
const keyB = () => 'eq_burst_' + session.name;
function burst(o, i, n, next){
  if (document.querySelector('.fx-in')) return true;
  if (o.fxb === undefined) {
    const s = store.get(keyB()) || { n: 0, skip: 0, seen: [] };
    s.n++;
    o.fxb = s.n >= (s.skip >= 3 ? 10 : 3);
    store.set(keyB(), s);
  }
  if (!o.fxb || i < 2 || i > n - 2 || (i < n - 2 && Math.random() > .4)) return false;
  o.fxb = false;
  const s = store.get(keyB()) || { n: 0, skip: 0, seen: [] }, list = EQ_FUN.bursts[lowKid() ? 'low' : 'high'];
  let pool = list.map((_, k) => k).filter(k => s.seen.indexOf(k) < 0);
  if (!pool.length) { pool = list.map((_, k) => k); s.seen = []; }
  const k = pick(pool);
  s.n = 0; s.seen.push(k);
  store.set(keyB(), s);
  show(list[k], next, quick => { const x = store.get(keyB()); if (x) { x.skip = quick ? x.skip + 1 : 0; store.set(keyB(), x); } });
  return true;
}
let gone = null;
function show(b, next, done){
  useNote('burst');
  speechStop();
  const el = document.createElement('button'), at = Date.now(), screen = app.firstElementChild;
  el.className = 'fx-in ' + b[1];
  el.setAttribute('aria-label', 'Chacho says: ' + b[2] + ' Tap to go on.');
  el.innerHTML = `<img class="co" src="${cocoSrc(b[0])}" alt=""><span class="say">${esc(b[2])}${he(b[3])}</span><span class="go">Go on ${icon('arrow-right')}</span>`;
  document.body.appendChild(el);
  focusTo2(el);
  let over = false;
  // The screen changes under him (a duel opens from a notification): he is gone at once, and nothing goes on.
  gone = () => { over = true; el.remove(); gone = null; };
  const close = quick => {
    if (over) return;
    over = true; gone = null;
    speechStop(); el.remove(); done(quick);
    // The kid may have left the screen in the meantime.
    if (app.firstElementChild === screen) next();
  };
  // The tap that brought the next question is not a tap on him.
  el.onclick = () => { if (Date.now() - at > 450) close(Date.now() - at < 1300); };
  notes(b[1] === 'sneeze' ? [[330, 0, .25, .05, 'triangle', 620], [900, .3, .16, .06, 'triangle', 220]] : [[523, 0, .1, .045, 'triangle'], [784, .1, .18, .045, 'triangle']]);
  if (b[1] === 'sneeze') setTimeout(() => { if (!over) { FN.feathers(el.querySelector('.co'), 26); } }, 330);
  // Without a tap he goes away by himself, once he has finished and there was time to read.
  const bye = ms => setTimeout(() => close(false), ms);
  setTimeout(() => { if (!over && !quietSay(b[2], () => bye(1500))) bye(5200); }, 350);
  bye(14000);
}
const focusTo2 = el => { try { el.focus({ preventScroll: true }); } catch(e){} };

// ---------- The twist of the day ----------
const dayNo = () => Math.round(new Date(dash.today + 'T12:00:00').getTime() / 864e5);
const off = () => store.get('eq_twistoff') === dash.today;
const today = () => EQ_FUN.twists[dayNo() % EQ_FUN.twists.length];
// A game played alone opens: today's twist is on (unless the kid turned it off for the day). renderDash clears it.
function twistOn(){ const h = document.documentElement; if (!dash || !dash.fun || off()) return delete h.dataset.tw; h.dataset.tw = today()[0]; }
// Leaving the games: no twist and no Chacho on top of the next screen.
function leave(){ delete document.documentElement.dataset.tw; if (gone) gone(); }
const twist = () => document.documentElement.dataset.tw || '';
// How fast Chacho's voice plays when a line starts by itself; 0 = as recorded. A tap on a speaker is always the plain voice.
const voiceRate = () => twist() === 'squeaky' ? 1.24 : twist() === 'giant' ? .84 : 0;
function right(){ if (twist() === 'feathers') FN.feathers(document.querySelector('.fbcoco, #fnco, #gpet'), 16); }
function chip(){
  const t = today(), o = off();
  return `<button class="chip twchip${o ? ' off' : ''}" id="twchip" aria-pressed="${!o}" aria-label="Today's twist: ${t[1]}, ${o ? 'off' : 'on'}">${icon('sparkle')} ${he(t[2]) ? `<span lang="he" dir="rtl">${t[2]}</span>` : t[1]}</button>`;
}
function toggle(){
  const o = off();
  store.set('eq_twistoff', o ? '' : dash.today);
  if (!o) useNote('twist');
  toast(o ? today()[1] + ' is on!' : today()[1] + ' is off for today.');
  const c = document.getElementById('twchip');
  if (c) { c.outerHTML = chip(); document.getElementById('twchip').focus(); }
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#twchip')) toggle(); });

// ---------- Against Chacho ----------
// The same engine as the games alone, with G.bot: after every answer Chacho answers the same question. Nobody waits for a clock.
// He is a close match at every level: a little worse when he leads, a little better when he is behind.
const N = 8;
function botStart(){ return { me: 0, he: 0, done: 0 }; }
function botItems(B){
  // A short phone has no room for a listening question under the race card.
  const ear = window.innerHeight < 700 ? 'match' : 'listen', games = shuffle(['match', 'match', ear, ear, 'build', 'build', 'spot', 'spot']), by = {};
  ['match', 'listen', 'build', 'spot'].forEach(g => { by[g] = makeRound(B, g); });
  return games.map(g => by[g].shift()).filter(Boolean);
}
function botCard(){
  const b = G.bot, me = meAsPlayer(), at = k => 3 + k * 11.1 + '%';
  const stations = Array.from({ length: N }, (_, k) => `<i class="stn" style="left:${(k + 1) * 12.5}%"></i>`).join('') + `<span class="fin">${icon('flag-checkered', 'duotone')}</span>`;
  const mine = me.pet && PET_ART[me.pet.id] ? petArt(me.pet, 'happy', 'runner', { id: 'run-me', style: 'left:' + at(b.me) }) : `<span class="runner dot" id="run-me" style="left:${at(b.me)};background:${esc(me.color || '#8b8ffb')}"></span>`;
  return `<div class="glass race botrace" id="race">
    <div class="lane"><span class="lwho">${faceOf(me)}<span>You</span></span><div class="track">${stations}${mine}</div><b id="sc-me">${b.me}</b></div>
    <div class="lane"><span class="lwho"><img class="rv-co" src="${cocoSrc('happy')}" alt=""><span>Chacho</span></span><div class="track">${stations}<img class="runner" id="run-he" src="${cocoSrc('fly')}" alt="" style="left:${at(b.he)}"></div><b id="sc-he">${b.he}</b></div>
    <div class="fx-say" id="fxsay" aria-live="polite">${b.done ? '' : 'Chacho answers after you. Good luck!' + he('צ׳אצ׳ו עונה אחריכם. בהצלחה!')}</div></div>`;
}
// What he says when he is wrong: one of the other answers.
function botSlip(it){
  if (it.game === 'build') return shuffle(it.words.slice()).join(' ').toLowerCase().replace(/[.,!?]/g, '');
  if (it.game === 'spot') return it.tokens[(it.wrong + 1) % it.tokens.length].replace(/[.,!?]/g, '');
  return pick(it.options.filter(o => o !== it.answer));
}
// plays: the right sentence is being read, so his line is only written. go: the next question by itself, after there was time to read him.
function botAnswer(ok, plays, go){
  const g = G, b = g.bot, it = g.items[g.i], at = k => 3 + k * 11.1 + '%', move = (id, k) => { const r = document.getElementById(id); if (r) r.style.left = at(k); };
  if (ok) b.me++;
  b.done++;
  const d = b.he - b.me, good = Math.random() < (d >= 1 ? .3 : d === 0 ? .6 : d === -1 ? .72 : .88);
  if (good) b.he++;
  const sc = document.getElementById('sc-me');
  if (sc) sc.textContent = b.me;
  move('run-me', b.me);
  const line = pick(EQ_FUN.versus[good ? 'right' : 'wrong']), slip = good ? '' : botSlip(it);
  setTimeout(() => {
    if (G !== g || g.items[g.i] !== it) return;
    const say = document.getElementById('fxsay'), h = document.getElementById('sc-he');
    if (say) say.innerHTML = good ? 'Chacho got it right! ' + esc(line) : `Chacho: <b>${esc(slip)}</b>? ${esc(line)}`;
    if (h) h.textContent = b.he;
    move('run-he', b.he);
    const on = ms => { if (go) setTimeout(go, ms); };
    if (plays) on(3400); else if (!quietSay(line, () => on(500))) on(2400);
  }, 700);
}
// The end: both scores, and a word from Chacho. He is never sad, and losing costs nothing.
function botEnd(R, b){
  const k = b.me > b.he ? 'win' : b.me < b.he ? 'lose' : 'draw', line = pick(EQ_FUN.versus[k]);
  endNow = R;
  const me = meAsPlayer();
  app.innerHTML = `<div class="gscreen"><div class="result">
      <div class="fx-vs"><div>${me.pet && PET_ART[me.pet.id] ? petArt(me.pet, k === 'lose' ? 'happy' : 'celebrate', '', { id: 'resultpet' }) : faceOf(me)}<b id="endn">${b.me}</b><span>You</span></div>
        <div><img id="fxco" src="${cocoSrc(k === 'win' ? 'clap' : k === 'lose' ? 'dance' : 'thumbs')}" alt=""><b>${b.he}</b><span>Chacho</span></div></div>
      <h1 style="font-size:30px">${k === 'win' ? 'You win!' : k === 'lose' ? 'Chacho wins this one!' : 'A draw!'}${he(k === 'win' ? 'ניצחתם!' : k === 'lose' ? 'הפעם צ׳אצ׳ו ניצח!' : 'תיקו!')}</h1>
      <div class="bubble" style="margin:0">${esc(line)}</div>${saveLine(R)}
      ${R.missed.length ? '<div class="sub" style="font-size:13px;max-width:290px">The ones you missed will come back in another game, so you can learn them.</div>' : ''}</div>
    ${goalStrip()}
    <div class="stack" style="gap:10px"><button class="btn btn-primary btn-block" id="again">${icon('arrows-clockwise')} Play again</button>
      <button class="btn btn-glass btn-block" id="home">Back</button></div></div>`;
  window.scrollTo(0, 0);
  const at = Date.now(), co = document.getElementById('fxco');
  document.getElementById('again').onclick = () => { if (Date.now() - at > 550) startGame('chacho'); };
  document.getElementById('home').onclick = () => { if (Date.now() - at > 550) renderDash(); };
  endPlay(R, { correct: b.me, party: k === 'win' });
  setTimeout(() => { if (co.isConnected) { if (k !== 'win') FN.feathers(co, 12); quietSay(line); } }, 1700);
}

return { burst, show, leave, twistOn, twist, voiceRate, right, chip, toggle, today, botStart, botItems, botCard, botAnswer, botEnd };
})();
