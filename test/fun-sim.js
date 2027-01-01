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

// Nest kids have none of it; deleting a kid takes the postcards too.
run("appendRow('Girls', { Name: 'Mia', Age: 4, PIN: '5151', Level: 'nest', Redeemed: 0, Color: '#f472b6', Group: defaultGroupId() })");
ck('a Nest kid has no goals', run("apiDashboard('Mia','5151')").fun === null);
bad('a Nest kid has no fun games', "apiFunResult('Mia','5151','crunch','a1',5,5,5)");
ck('the postcards are in the export and delete lists', run("KID_COLS.Postcards[0]") === 'Girl' && run("eraseFamily({ kids: ['Aviv'], group: { Id: 'x' } })") > 0 && !rows('Postcards').length);
`);
