// The server side of the fun layer (src/Fun.js, specs/fun.md) on the mocks of test/sim.js: node test/fun-sim.js
// (SIM_PLATFORM=1 node test/fun-sim.js runs it on the Cloudflare store). Takes a few seconds.
const fs = require('fs'), path = require('path');
process.chdir(path.join(__dirname, '..'));
const harness = fs.readFileSync('test/sim.js', 'utf8').split('const pins')[0];
eval(harness + `
ctx.__day = '2027-01-03';
run('apiPublic()');
const PIN = '4821';
sheets.Girls.rows.slice(1).forEach(r => { r[2] = PIN; });
run('clearCache()');
const ck = (label, ok, extra) => { if (!ok) process.exitCode = 1; console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra)); };
const bad = (label, code) => { let e = ''; try { run(code); } catch (x) { e = x.message; } ck(label, !!e, e); };
const rows = t => JSON.parse(run("JSON.stringify(readTable('" + t + "'))"));
const A = f => run(f + "('Aviv','" + PIN + "')");
const D = () => A('apiDashboard');
const fun = (g, c, t, s) => run("apiFunResult('Aviv','" + PIN + "','" + g + "','a2'," + c + "," + t + "," + s + ")");

const lt = D().levelTest;
ck('no goals before the level test', D().fun === null);
bad('no fun game before the level test', "apiFunResult('Aviv','" + PIN + "','crunch','a2',5,5,5)");
run("apiSubmit('Aviv','" + PIN + "','" + lt.date + "','','','a2')");
ctx.__day = '2027-01-04';
const at = d => { ctx.__day = run("addDays('2027-01-04'," + d + ")"); return D().fun; };

// Every day has three different goals, the mission first; both new games and the talk come around.
const seen = {};
for (let i = 0; i < 12; i++) { const g = at(i).goals.map(x => x.k); g.forEach(k => seen[k] = (seen[k] || 0) + 1);
  if (g[0] !== 'mission' || new Set(g).size !== 3) ck('three different goals on day ' + i, false, g.join()); }
ck('all the goals come around in 12 days', ['mission', 'crunch', 'oops', 'right', 'talk'].every(k => seen[k] >= 2), JSON.stringify(seen));
ck('reading the goals writes nothing', rows('Postcards').length === 0);

// A day whose goals are crunch and oops: play them, then the mission.
let d0 = 0; while (!(at(d0).goals.map(g => g.k).sort().join() === 'crunch,mission,oops')) d0++;
let r = fun('crunch', 7, 8, 9);
ck('crunch: 9 crackers of 10, not done yet', r.fun.goals.find(g => g.k === 'crunch').have === 9 && !r.fun.goals.find(g => g.k === 'crunch').done);
ck('crunch: XP is half a pair, the first round is no record', r.gameXp === 3 && r.funBest.was === 0 && !r.funBest.isNew && r.fun.best === 9, r.gameXp + ' ' + JSON.stringify(r.funBest));
r = fun('crunch-calm', 14, 14, 15);
ck('calm mode counts for the goal, not for the best', r.fun.goals.find(g => g.k === 'crunch').done && r.fun.best === 9 && r.funBest === null);
r = fun('crunch', 30, 40, 55);
ck('a new best, XP at most 10, the row on the scale of ten', r.funBest.isNew && r.fun.best === 55 && r.gameXp === 10 && rows('Games').slice(-1)[0].Total == 10 && rows('Games').slice(-1)[0].Correct == 8, JSON.stringify(rows('Games').slice(-1)[0]));
r = fun('oops', 5, 5, 5);
ck('oops: a perfect round is 15 XP like the other games', r.gameXp === 15 && r.fun.goals.find(g => g.k === 'oops').done);
ck('two of three: no chest', !r.fun.earned && r.fun.waiting === 0);
bad('the chest stays closed', "apiChestOpen('Aviv','" + PIN + "')");
const sub = () => run("apiSubmit('Aviv','" + PIN + "','" + run('today()') + "',8,10)");
r = sub();
ck('the third goal: one postcard waits', r.fun.earned && r.fun.waiting === 1 && r.fun.cards === 0);
fun('crunch', 5, 5, 5); D();
ck('one postcard a day, whatever is played after', rows('Postcards').length === 1);
for (const c of ["'crunch','a2',3,2,3", "'crunch','a2',3,3,999", "'oops','a2',5,5,6", "'oops','a2',3,3,3", "'crunch','a2',0,1,180", "'crunch','a2',5,5,4", "'match','a2',5,5,5", "'crunch','a2','x',5,5"]) bad('refused: ' + c, "apiFunResult('Aviv','" + PIN + "'," + c + ")");
bad('a wrong PIN', "apiFunResult('Aviv','0000','crunch','a2',5,5,5)");

// The chest waits for days; a second one is added next to it, and they open in order.
at(d0 + 1); ck('the chest of yesterday still waits', D().fun.waiting === 1 && !D().fun.earned);
let d1 = d0 + 1; while (!(at(d1).goals.map(g => g.k).sort().join() === 'crunch,mission,oops')) d1++;
fun('crunch', 12, 12, 14); fun('oops', 3, 5, 5); r = sub();
ck('two chests wait', r.fun.waiting === 2);
r = A('apiChestOpen'); ck('the first chest: postcard 1', r.newCard === 1 && r.fun.cards === 1 && r.fun.waiting === 1);
r = A('apiChestOpen'); ck('the second chest: postcard 2', r.newCard === 2 && r.fun.cards === 2 && r.fun.waiting === 0);
bad('nothing more to open', "apiChestOpen('Aviv','" + PIN + "')");
r = run("apiChestOpen('Aviv','" + PIN + "',2)"); ck('a lost answer: the same postcard is shown again', r.newCard === 2 && r.fun.cards === 2);
bad('a postcard that is not there yet', "apiChestOpen('Aviv','" + PIN + "',3)");
{ const n = rows('Games').length, again = "apiFunResult('Aviv','" + PIN + "','crunch','a2',5,5,5,'abc-12345678')";
  run(again); run(again); ck('a round sent twice counts once', rows('Games').length === n + 1); }

// The day's XP cap, the coins, the level's own best.
at(d1 + 1); for (let i = 0; i < 8; i++) r = fun('oops', 5, 5, 5);
ck('the games share the 60 XP of a day', r.games.todayXp === 60 && r.gameXp === 0);
ck('the best belongs to the level', run("apiFunResult('Aviv','" + PIN + "','crunch','b1',5,6,7)").funBest.was === 0);
ck('a round counts as practice for the day', r.games.todayRounds === 8);

// A mixed round against Chacho counts like a game, with the missed items for the review.
at(d1 + 2); r = run("apiGameResult('Aviv','" + PIN + "','chacho','a2',6,8,['m:a2:big'],['m:a2:small'])");
ck('against Chacho: saved like a game', r.gameXp === 12 && r.games.todayRounds === 1);

// The comeback quest: three days, two missed, three practices bring the streak back.
{ const d2 = d1 + 30, day = n => run("addDays('2027-01-03'," + n + ")");
  const mission = n => run("appendRow('Log', { Timestamp: new Date(), Girl: 'Aviv', Date: '" + day(n) + "', DoneOn: '" + day(n) + "', Section: 'grammar', Level: 'a2', Title: 'x', Correct: 8, Total: 10, Percent: 80, Points: 10 })");
  const C = n => { ctx.__day = day(n); run('clearCache()'); return D(); };
  [0, 1, 2, 3].forEach(n => mission(d2 + n));
  ck('a living streak has no quest', C(d2 + 4).comeback === null && C(d2 + 4).stats.streak === 4);
  r = C(d2 + 6); ck('two days missed: the quest is there', r.stats.streak === 0 && r.comeback.days === 4 && r.comeback.have === 0 && r.comeback.need === 3, JSON.stringify(r.comeback));
  fun('crunch', 5, 5, 5); fun('oops', 5, 5, 5); r = D();
  ck('two practices', r.comeback.have === 2 && r.stats.streak === 0);
  r = fun('oops', 4, 5, 5); ck('the third brings it back', r.comeback.back && r.stats.streak === 4, JSON.stringify(r.comeback) + r.stats.streak);
  D(); ck('one row only, without XP', rows('Bonus').filter(b => b.Kind === 'comeback').length === 1 && !rows('Bonus').some(b => b.Kind === 'comeback' && Number(b.XP)));
  mission(d2 + 6); ck('today adds to it', C(d2 + 6).stats.streak === 5);
  ck('the next day it goes on', C(d2 + 7).stats.streak === 5 && C(d2 + 7).comeback === null);
  ck('not twice in two weeks', C(d2 + 9).comeback === null);
  // Woken by games alone: still there the next day, and a mission goes on from it.
  [60, 61, 62, 63].forEach(n => mission(d2 + n)); C(d2 + 65); fun('oops', 4, 5, 5); fun('oops', 4, 5, 5);
  run("appendRow('Games', { Timestamp: new Date(), Girl: 'Aviv', Date: '" + day(d2 + 65) + "', Game: 'duel', Level: 'a2', Correct: 0, Total: 0, XP: 5 })");
  ck('a duel bonus is not a practice', C(d2 + 65).comeback.have === 2);
  fun('oops', 4, 5, 5); run('clearCache()'); ck('games alone wake it up', D().stats.streak === 4);
  ck('and it is there the next day', C(d2 + 66).stats.streak === 4);
  mission(d2 + 66); ck('a mission adds to it', C(d2 + 66).stats.streak === 5);
  // Practices on the missed day itself: it waits for one more, whoever looks first.
  [80, 81, 82].forEach(n => mission(d2 + n)); C(d2 + 83); [1, 2, 3].forEach(() => fun('oops', 4, 5, 5));
  r = C(d2 + 84); ck('nothing wakes up without the kid', r.comeback && !r.comeback.back && r.comeback.have === 2, JSON.stringify(r.comeback));
  r = fun('oops', 4, 5, 5); ck('one more today does', r.comeback.back === true && r.stats.streak === 3);
  [20, 21].forEach(n => mission(d2 + n)); ck('a streak of two is not worth a quest', C(d2 + 24).comeback === null);
  [25, 26, 27].forEach(n => mission(d2 + n)); ck('a long break: no quest, no reproach', C(d2 + 50).comeback === null);
}

// Stage 3 (src/World.js): gold stones, the mystery series, the costume of the month, the month.
{ const day = n => run("addDays('2027-08-01'," + n + ")"), at3 = n => { ctx.__day = day(n); run('clearCache()'); };
  const X = (f, ...a) => run(f + "('Aviv','" + PIN + "'" + a.map(x => ',' + JSON.stringify(x)).join('') + ')');
  const mission = (n, id) => run("appendRow('Log', { Timestamp: new Date(), Girl: 'Aviv', Date: '" + day(n) + "', DoneOn: '" + day(n) + "', Section: 'listening', Level: 'a2', Title: 'x', Correct: 8, Total: 10, Percent: 80, Points: 10, Mission: '" + id + "' })");
  run("WORLD.from = '2027-06'"); // the tests above practiced in the months before
  at3(0); X('apiSetPet', 'cat', 'Mochi'); mission(0, 'a2l01'); run('clearCache()'); r = D();
  ck('the shelf has the show she heard', r.world.shelf[0] === 'a2l01' && r.journey.done.some(x => x.m === 'a2l01'));
  bad('no gold for a mission she has not finished', "apiGoldResult('Aviv','" + PIN + "','a2g09',9,10)");
  r = X('apiGoldResult', 'a2l01', 8, 10); ck('80% is not gold', r.world.gold.length === 0 && r.gameXp === 0);
  r = X('apiGoldResult', 'a2l01', 9, 10, 'save-gold-1'); ck('90% is gold', r.world.gold[0] === 'a2l01' && r.gameXp === 5);
  const n0 = rows('Games').length; X('apiGoldResult', 'a2l01', 9, 10, 'save-gold-1'); ck('the same result again counts once', rows('Games').length === n0);
  r = X('apiGoldResult', 'a2l01', 10, 10); ck('XP only the first time', r.gameXp === 0);
  ck('gold runs stay out of the item statistics', !run('JSON.stringify(itemStats(99, 1))').includes('gold:'));
  ck('the first episode is open', r.world.mystery.next === 'a2-1' && !r.world.mystery.solved.length);
  bad('the second is not', "apiMysteryResult('Aviv','" + PIN + "','a2-2',4,5)"); bad('another level is not', "apiMysteryResult('Aviv','" + PIN + "','a1-1',4,5)");
  r = X('apiMysteryResult', 'a2-1', 4, 5); ck('solved; the next opens on Sunday', r.world.mystery.solved[0] === 'a2-1' && r.world.mystery.next === null && run("new Date('" + r.world.mystery.opens + "T12:00:00').getDay()") === 0 && r.gameXp === 8, r.world.mystery.opens);
  X('apiMysteryResult', 'a2-1', 5, 5); at3(7); r = D(); ck('playing it again does not move the next one', r.world.mystery.next === 'a2-2');
  // August: one day so far (the 1st); seven days bring the costume, fourteen one that was missed.
  ck('one practice day', r.world.costume.days === 1 && r.world.costume.m === '2027-08' && !r.world.costume.ready && r.world.costume.missed === 2, JSON.stringify(r.world.costume));
  bad('no costume yet', "apiCostumeOpen('Aviv','" + PIN + "','2027-08')");
  for (let n = 1; n < 7; n++) mission(n, 'a2g0' + n); run('clearCache()'); r = D();
  ck('seven days: the costume waits', r.world.costume.ready === '2027-08' && r.world.costume.days === 7);
  const coins = r.coins; bad('only the one that waits', "apiCostumeOpen('Aviv','" + PIN + "','2027-01')");
  r = X('apiCostumeOpen', '2027-08'); ck('opened, free, and worn', r.newCostume.name === 'Sun Chaser' && r.world.costume.got && !r.world.costume.ready && r.coins === coins && r.pet.wear.some(w => w.includes('suns')), JSON.stringify(r.pet.wear));
  const s0 = rows('Shop').length; X('apiCostumeOpen', '2027-08'); ck('a lost answer: nothing is added twice', rows('Shop').length === s0);
  for (let n = 7; n < 14; n++) mission(n, 'a2g1' + n); at3(13); r = D(); ck('fourteen days bring an old one', r.world.costume.ready === '2027-06' && r.world.costume.readyName === 'Ice Cream Star');
  r = X('apiCostumeOpen', '2027-06'); ck('and it is hers', !r.world.costume.ready && r.world.costume.missed === 1);
  ck('a costume is not in the receipts', !run("JSON.stringify(shopBought(kidRows('Shop','Aviv'), 9))").includes('suns'));
  const mo = r.world.months[0]; ck('the month', mo.m === '2027-08' && mo.days === 14 && mo.best === 14 && mo.gold === 1 && mo.mysteries === 1 && mo.missions === 14, JSON.stringify(mo));
  at3(32); r = D(); ck('in September: August is the month before, September has nothing yet', r.world.months.length === 1 && r.world.months[0].m === '2027-08');
  // Earned on the last days of a month and not opened: it waits, and it does not use up the new month's one.
  for (let n = 33; n < 40; n++) mission(n, 'a2g2' + n); at3(61); r = D();
  ck('earned in September, still waiting in October', r.world.costume.m === '2027-10' && r.world.costume.ready === '2027-09', JSON.stringify(r.world.costume));
  r = X('apiCostumeOpen', '2027-09'); ck('opened in October', !r.world.costume.ready && !r.world.costume.got);
  for (let n = 61; n < 68; n++) mission(n, 'a2g3' + n); at3(68); r = D(); ck('and October has its own', r.world.costume.ready === '2027-10'); at3(32);
  ck('the parents see it', run("JSON.stringify(buildDashboard(findGirl('Aviv')).world.months.filter(function (m) { return m.m === '2027-08'; })[0].days)") === '14');
}

// Nest kids have none of it; deleting a kid takes the postcards too.
run("appendRow('Girls', { Name: 'Mia', Age: 4, PIN: '5151', Level: 'nest', Redeemed: 0, Color: '#f472b6', Group: defaultGroupId() })");
ck('a Nest kid has no goals', run("apiDashboard('Mia','5151')").fun === null);
bad('a Nest kid has no fun games', "apiFunResult('Mia','5151','crunch','a1',5,5,5)");
ck('the postcards are in the export and delete lists', run("KID_COLS.Postcards[0]") === 'Girl' && run("eraseFamily({ kids: ['Aviv'], group: { Id: 'x' } })") > 0 && !rows('Postcards').length);
`);
