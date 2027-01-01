// The fun layer, stage 3 (specs/fun.md): gold stones on the map, the radio shelf, the mystery series, the costume of the month,
// and the month's summary. Nothing here needs a table of its own:
// - a gold run and a solved mystery are rows in Games (game 'gold' or 'mystery', Right = 'gold:<mission>' or 'mystery:<episode>');
// - a costume is two Studio designs with a pattern the Studio does not sell, added to Shop with Paid 0 when the kid opens it;
// - the shelf and the month are worked out from Log, Games, Chats and Postcards.
// Nest kids and kids before their level test have none of it.

// gold: percent right on the first try. week: a mystery episode opens on the Sunday after the one before was solved.
var WORLD = { gold: 85, goldXp: 5, mysteryXp: 2, costumeDays: 7, from: '2027-01' };

// How many episodes docs/fun/mystery.js has for each level (test/fun-check.js compares).
var MYSTERIES = { a1: 4, a2: 4 };

// January to December: [name, its two pieces as Studio tokens]. The pattern (the last word but one) is drawn in Index.html (patShapes).
var COSTUMES = [
  ['Snow Explorer', ['~beanie...sparkly.light-blue.wool...white.snowmen.p', '~scarf....light-blue.wool...white.snowmen.p']],
  ['Rain Captain', ['~beanie....yellow.leather...blue.raindrops.p', '~cape...shiny.yellow.leather...blue.raindrops.p']],
  ['Kite Flyer', ['~bow....turquoise.silk...orange.kites.p', '~cape....turquoise.silk...orange.kites.p']],
  ['Garden Hero', ['~beanie....light-green.wool...green.leaves.p', '~cape....light-green.velvet...green.leaves.p']],
  ['Berry Picker', ['~bow....pink.velvet...red.strawberries.p', '~scarf....pink.wool...red.strawberries.p']],
  ['Ice Cream Star', ['~bow...glittery.light-pink.silk...brown.ice-creams.p', '~cape...glittery.light-pink.silk...brown.ice-creams.p']],
  ['Deep Sea Diver', ['~beanie...shiny.blue.silk...orange.fish.p', '~cape...shiny.blue.silk...orange.fish.p']],
  ['Sun Chaser', ['~bow....orange.silk...yellow.suns.p', '~cape....orange.velvet...yellow.suns.p']],
  ['Pencil Wizard', ['~beanie....purple.velvet...yellow.pencils.p', '~cape....purple.velvet...yellow.pencils.p']],
  ['Mushroom Ranger', ['~beanie....brown.wool...red.mushrooms.p', '~scarf....brown.wool...red.mushrooms.p']],
  ['Music Star', ['~bow...glittery.black.velvet...gold.music-notes.p', '~cape...glittery.black.velvet...gold.music-notes.p']],
  ['Space Pilot', ['~beanie...sparkly.dark-blue.silk...silver.planets.p', '~cape...sparkly.dark-blue.velvet...silver.planets.p']]
];

// ---------- Rows of 'gold' and 'mystery' ----------
function worldIds(name, game) {
  var out = [];
  kidRows('Games', name).forEach(function (g) {
    var id = String(g.Right).split(':')[1];
    if (g.Game === game && id && (game !== 'gold' || Number(g.Correct) / Number(g.Total) * 100 >= WORLD.gold) && out.indexOf(id) < 0) out.push(id);
  });
  return out;
}

// The XP of a first time only, inside the games' cap of the day. saveId: a result that is sent again counts once.
function worldSave(kid, game, id, level, correct, total, xp, saveId) {
  var t = today(), cache = CacheService.getScriptCache(), sid = /^[A-Za-z0-9-]{8,40}$/.test(String(saveId || '')) ? 'FS:' + saveId : '';
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var seen = sid ? cache.get(sid) : null;
    if (seen !== null) return Number(seen) || 0;
    var rows = kidRowsFresh('Games', kid.Name), right = game + ':' + id;
    if (rows.some(function (g) { return g.Game === game && g.Right === right && (Number(g.XP) || 0) > 0; })) xp = 0;
    var used = rows.filter(function (g) { return g.Date === t; }).reduce(function (a, g) { return a + (Number(g.XP) || 0); }, 0);
    xp = Math.max(0, Math.min(xp, GAME_XP.dayCap - used));
    appendRow('Games', { Timestamp: new Date(), Girl: kid.Name, Date: t, Game: game, Level: level, Correct: correct, Total: total, XP: xp, Missed: '', Right: right });
    if (sid) cache.put(sid, String(xp), 21600);
    return xp;
  } finally { lock.releaseLock(); }
}

function worldKid(name, pin) {
  var kid = auth(name, pin);
  if (isNest(kid) || pendingLevelTest(kid)) throw new Error('Take the level test first.');
  return kid;
}
function worldScore(correct, total, max) {
  correct = Math.round(Number(correct)); total = Math.round(Number(total));
  if (!(total >= 1 && total <= max && correct >= 0 && correct <= total)) throw new Error('Invalid score');
  return [correct, total];
}

// A finished station played again without help. Gold from WORLD.gold percent up; below it nothing is lost.
function apiGoldResult(name, pin, mission, correct, total, saveId) {
  var kid = worldKid(name, pin), s = worldScore(correct, total, 40);
  mission = String(mission);
  if (!kidRows('Log', kid.Name).some(function (l) { return l.Mission === mission; })) throw new Error('Finish this mission first.');
  var won = s[0] / s[1] * 100 >= WORLD.gold;
  var xp = worldSave(kid, 'gold', mission, mission.slice(0, 2), s[0], s[1], won ? WORLD.goldXp : 0, saveId);
  try { duoAfterPractice(kid.Name); } catch (e) { console.error(e); }
  var dash = buildDashboard(findGirl(kid.Name));
  dash.gameXp = xp;
  return dash;
}

function apiMysteryResult(name, pin, id, correct, total, saveId) {
  var kid = worldKid(name, pin), s = worldScore(correct, total, 12), m = /^(a1|a2)-(\d{1,2})$/.exec(String(id));
  if (!m || Number(m[2]) < 1 || Number(m[2]) > MYSTERIES[m[1]]) throw new Error('Unknown episode');
  var info = mysteryInfo(kid, today());
  if (!info || (info.solved.indexOf(m[0]) < 0 && info.next !== m[0])) throw new Error('This episode is not open yet.');
  var xp = worldSave(kid, 'mystery', m[0], m[1], s[0], s[1], s[0] * WORLD.mysteryXp, saveId);
  try { duoAfterPractice(kid.Name); } catch (e) { console.error(e); }
  var dash = buildDashboard(findGirl(kid.Name));
  dash.gameXp = xp;
  return dash;
}

// { of, solved: [ids], next: the episode that can be played now or null, opens: the day the next one opens or null }.
function mysteryInfo(kid, t) {
  var of = MYSTERIES[kid.Level];
  if (!of) return null;
  var solved = worldIds(kid.Name, 'mystery').filter(function (id) { return id.slice(0, 2) === kid.Level; });
  if (solved.length >= of) return { of: of, solved: solved, next: null, opens: null };
  var next = kid.Level + '-' + (solved.length + 1), last = '';
  kidRows('Games', kid.Name).forEach(function (g) { if (g.Right === 'mystery:' + solved[solved.length - 1] && (!last || g.Date < last)) last = g.Date; });
  var opens = last ? addDays(weekStart(last), 7) : t;
  return { of: of, solved: solved, next: opens <= t ? next : null, opens: opens <= t ? null : opens };
}

// ---------- The month ----------
// The days of a month ('2027-01') with any practice: a mission, a game, a talk.
function monthDays(name, m) {
  var days = {};
  var add = function (d) { d = String(d); if (d.slice(0, 7) === m) days[d] = true; };
  kidRows('Log', name).forEach(function (l) { add(l.DoneOn); });
  kidRows('Games', name).forEach(function (g) { if (Number(g.Total) > 0) add(g.Date); });
  kidRows('Chats', name).forEach(function (c) { add(c.Date); });
  return Object.keys(days).sort();
}

function monthNext(m) { var y = Number(m.slice(0, 4)), n = Number(m.slice(5)) + 1; return n > 12 ? (y + 1) + '-01' : y + '-' + (n < 10 ? '0' : '') + n; }

// Practice days by month: { '2027-01': 9, … }, in one pass.
function monthCounts(name) {
  var days = {}, out = {};
  var add = function (d) { d = String(d); if (/^\d{4}-\d{2}-\d{2}/.test(d) && !days[d]) { days[d] = true; out[d.slice(0, 7)] = (out[d.slice(0, 7)] || 0) + 1; } };
  kidRows('Log', name).forEach(function (l) { add(l.DoneOn); });
  kidRows('Games', name).forEach(function (g) { if (Number(g.Total) > 0) add(g.Date); });
  kidRows('Chats', name).forEach(function (c) { add(c.Date); });
  return out;
}

// Seven practice days in a month (any seven) bring its costume; every seven more bring one from a month before that she missed.
// What was earned and not opened yet waits, also after the month is over.
// { m, name, wear, days, need, got, ready: the month whose costume waits to be opened, or '', missed: how many are left from before }.
function costumeInfo(kid, t, shopRows) {
  var m = String(t).slice(0, 7), count = monthCounts(kid.Name), days = count[m] || 0, list = [], earned = 0, opened = 0;
  var rows = (shopRows || readTable('Shop')).filter(function (r) { return r.Girl === kid.Name; });
  var costume = function (k) { return COSTUMES[(Number(k.slice(5)) - 1) % 12]; };
  var has = function (k) { return rows.some(function (r) { return r.Item === costume(k)[1][0]; }); };
  for (var k = WORLD.from; k < m && list.length < 24; k = monthNext(k)) if (!has(k) && costume(k) !== costume(m) && list.indexOf(k) < 0) list.push(k);
  Object.keys(count).forEach(function (k) { if (k >= WORLD.from && k <= m) earned += Math.floor(count[k] / WORLD.costumeDays); });
  rows.forEach(function (r) { if (COSTUMES.some(function (c) { return c[1][0] === r.Item; })) opened++; });
  var own = list.filter(function (k) { return (count[k] || 0) >= WORLD.costumeDays; })[0];
  var got = has(m), ready = earned <= opened ? '' : !got && days >= WORLD.costumeDays ? m : own || list[0] || '';
  return { m: m, name: costume(m)[0], wear: costume(m)[1], days: days, need: WORLD.costumeDays, got: got, missed: list.length,
    ready: ready, readyName: ready ? costume(ready)[0] : '', readyWear: ready ? costume(ready)[1] : null };
}

// Opens the costume that waits. want: its month, as the phone shows it; one that is open already (a lost answer) is fine.
function apiCostumeOpen(name, pin, want) {
  var kid = worldKid(name, pin), t = today();
  if (!/^\d{4}-\d{2}$/.test(String(want))) throw new Error('No costume is waiting.');
  var c = COSTUMES[(Number(String(want).slice(5)) - 1) % 12];
  if (!c) throw new Error('No costume is waiting.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var rows = readTableUncached('Shop');
    if (!rows.some(function (r) { return r.Girl === kid.Name && r.Item === c[1][0]; })) {
      if (costumeInfo(kid, t, rows).ready !== String(want)) throw new Error('No costume is waiting.');
      c[1].forEach(function (tok) {
        appendRow('Shop', { Timestamp: new Date(), Girl: kid.Name, Date: t, Item: tok, Color: '', Price: 0, Paid: 0, Manners: 0, Sentence: 'Costume: ' + c[0], Words: '' });
      });
      // Worn at once, like everything new in the wardrobe.
      var w = wardrobeOf(kid.Name, true), places = c[1].map(wearPlace);
      saveWardrobe(kid.Name, w.wear.filter(function (e) { return places.indexOf(wearPlace(e)) < 0; }).concat(c[1]), w.move);
    }
  } finally { lock.releaseLock(); }
  var dash = buildDashboard(findGirl(kid.Name));
  dash.newCostume = { m: String(want), name: c[0], wear: c[1] };
  return dash;
}

// The month in numbers, for the kid's own card and the parents' one: no grades, and no other kid.
function monthInfo(kid, m) {
  var days = monthDays(kid.Name, m), inM = function (d) { return String(d).slice(0, 7) === m; };
  if (!days.length) return null;
  var best = 0, run = 0, before = '';
  days.forEach(function (d) { run = before && addDays(before, 1) === d ? run + 1 : 1; best = Math.max(best, run); before = d; });
  var logs = kidRows('Log', kid.Name).filter(function (l) { return inM(l.DoneOn) && l.Section !== 'level'; });
  var games = kidRows('Games', kid.Name).filter(function (g) { return inM(g.Date) && Number(g.Total) > 0; });
  var sum = function (rows) { return rows.reduce(function (a, r) { return a + (Number(r.Correct) || 0); }, 0); };
  var first = function (game) { return Object.keys(games.reduce(function (o, g) { if (g.Game === game && (game !== 'gold' || g.Correct / g.Total * 100 >= WORLD.gold)) o[g.Right] = 1; return o; }, {})).length; };
  return { m: m, days: days.length, best: best, missions: logs.length, right: sum(logs) + sum(games), rounds: games.length,
    talks: kidRows('Chats', kid.Name).filter(function (c) { return inM(c.Date); }).length,
    cards: kidRows('Postcards', kid.Name).filter(function (p) { return inM(p.Date) && p.Opened; }).length, gold: first('gold'), mysteries: first('mystery') };
}

// For the dashboard (the parents' view reads `months` too).
function worldInfo(kid, t) {
  var m = String(t).slice(0, 7), before = addDays(m + '-01', -1).slice(0, 7), shelf = [];
  kidRows('Log', kid.Name).forEach(function (l) { var id = String(l.Mission || ''); if (id.charAt(2) === 'l' && shelf.indexOf(id) < 0) shelf.unshift(id); });
  return { gold: worldIds(kid.Name, 'gold'), goldPct: WORLD.gold, shelf: shelf, mystery: mysteryInfo(kid, t), costume: costumeInfo(kid, t),
    months: [monthInfo(kid, m), monthInfo(kid, before)].filter(Boolean) };
}
