// The fun layer (specs/fun.md): Crunch Time and Oops, Chacho!, three small goals a day, and Chacho's chest with a postcard.
// - A round is a row in Games like the other games (game 'crunch', 'crunch-calm' or 'oops'), with Score: the crackers, or the
//   sentences fixed. Correct / Total stay on the scale of ten questions, so a fast round never outweighs the other games.
// - The goals are worked out from the day's rows, nothing is stored for them. When all three are done, one row in Postcards
//   is added for the day (the next postcard in the fixed order: no chance, nothing to buy, a missed day loses nothing);
//   it waits, closed, until the kid opens the chest.
// - Nest kids and kids before their level test have none of this.

var FUN_GAMES = ['crunch', 'crunch-calm', 'oops'];
// cards: how many postcards docs/fun/bank.js has (test/fun-check.js compares). After the last one the album starts again in gold.
var FUN = { cards: 45, crackers: 10, fixes: 3, rights: 10, maxPairs: 90, oops: 5, crunchXp: 10 };

// score: crackers (crunch) or sentences fixed (oops). correct / total: right on the first try, out of the pairs or sentences met.
// saveId (from the phone) makes a round that is sent again count once.
function apiFunResult(name, pin, game, level, correct, total, score, saveId) {
  var kid = auth(name, pin);
  if (FUN_GAMES.indexOf(game) < 0 || isNest(kid)) throw new Error('Unknown game');
  if (pendingLevelTest(kid)) throw new Error('Take the level test first.');
  correct = Math.round(Number(correct)); total = Math.round(Number(total)); score = Math.round(Number(score));
  // A pair is one cracker, or two in a run; a round of Oops, Chacho! always fixes all its sentences.
  var fits = game === 'oops' ? total === FUN.oops && score === total : total <= FUN.maxPairs && score >= total && score <= total * 2;
  if (!(total >= 1 && correct >= 0 && correct <= total && fits)) throw new Error('Invalid score');
  if (LEVELS.indexOf(level) < 0) level = kid.Level;
  var t = today(), before = funBest(kid.Name, level), xp;
  var sid = /^[A-Za-z0-9-]{8,40}$/.test(String(saveId || '')) ? 'FS:' + saveId : '', cache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var seen = sid ? cache.get(sid) : null;
    if (seen !== null) xp = Number(seen) || 0;
    else {
    var used = kidRowsFresh('Games', kid.Name).filter(function (g) { return g.Date === t; })
      .reduce(function (a, g) { return a + (Number(g.XP) || 0); }, 0);
    xp = game === 'oops' ? correct * GAME_XP.right + (correct === total && total >= FUN.oops ? GAME_XP.perfect : 0) : Math.min(FUN.crunchXp, Math.floor(correct / 2));
    xp = Math.max(0, Math.min(xp, GAME_XP.dayCap - used));
    var of = Math.min(total, 10);
    appendRow('Games', { Timestamp: new Date(), Girl: kid.Name, Date: t, Game: game, Level: level,
      Correct: Math.round(correct / total * of), Total: of, XP: xp, Missed: '', Right: '', Score: score });
    if (sid) cache.put(sid, String(xp), 21600);
    }
  } finally {
    lock.releaseLock();
  }
  try { duoAfterPractice(kid.Name); } catch (e) { console.error(e); }
  var dash = buildDashboard(findGirl(kid.Name));
  dash.gameXp = xp;
  dash.funBest = game === 'crunch' ? { was: before, now: Math.max(before, score), isNew: before > 0 && score > before } : null;
  return dash;
}

// Her best Crunch Time at a level, in crackers (the calm mode has no best).
function funBest(name, level) {
  return kidRows('Games', name).reduce(function (m, g) {
    return g.Game === 'crunch' && g.Level === level ? Math.max(m, Number(g.Score) || 0) : m;
  }, 0);
}

// The day's three goals, the same for every kid that day: the mission, one of the two new games, and a changing third.
function funGoals(kid, t) {
  var n = Math.abs(daysBetween(START_DATE, t));
  var first = n % 2 ? 'oops' : 'crunch', other = n % 2 ? 'crunch' : 'oops', third = ['right', 'talk', other][n % 3];
  if (third === 'talk' && !chatInfo(kid, t)) third = 'right';
  var games = kidRows('Games', kid.Name).filter(function (g) { return g.Date === t; });
  var sum = function (list, field, ok) { return games.reduce(function (a, g) { return list.indexOf(g.Game) >= 0 && (!ok || ok(g)) ? a + (Number(g[field]) || 0) : a; }, 0); };
  var HAVE = {
    mission: function () { return [kidRows('Log', kid.Name).some(function (l) { return l.DoneOn === t; }) ? 1 : 0, 1]; },
    crunch: function () { return [sum(['crunch', 'crunch-calm'], 'Score'), FUN.crackers]; },
    oops: function () { return [sum(['oops'], 'Score'), FUN.fixes]; },
    right: function () { return [sum(GAMES.concat(['mine', 'review', 'chacho']), 'Correct'), FUN.rights]; },
    talk: function () { return [kidRows('Chats', kid.Name).some(function (r) { return r.Date === t; }) ? 1 : 0, 1]; }
  };
  return ['mission', first, third].map(function (k) {
    var v = HAVE[k]();
    return { k: k, have: Math.min(v[0], v[1]), need: v[1], done: v[0] >= v[1] };
  });
}

// For the dashboard. The day's postcard is given here, the moment the third goal is done (one row a day at most).
function funInfo(kid, t) {
  var goals = funGoals(kid, t), rows = kidRows('Postcards', kid.Name);
  var today_ = function (list) { return list.some(function (r) { return r.Date === t; }); };
  if (goals.every(function (g) { return g.done; }) && !today_(rows)) {
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var fresh = kidRowsFresh('Postcards', kid.Name);
      if (!today_(fresh)) appendRow('Postcards', { Timestamp: new Date(), Girl: kid.Name, Date: t, Card: fresh.length + 1, Opened: '' });
    } finally { lock.releaseLock(); }
    rows = kidRows('Postcards', kid.Name);
  }
  return { goals: goals, earned: today_(rows), waiting: rows.filter(function (r) { return !r.Opened; }).length,
    cards: rows.filter(function (r) { return r.Opened; }).length, of: FUN.cards, best: funBest(kid.Name, kid.Level) };
}

// ---------- The comeback quest ----------
// A streak of three days or more that stopped is asleep, not gone: three practices (missions, games, talks) within three days
// wake it up (the last of them today, so it always happens in front of the kid), and the missed days are bridged. Nothing to buy and no last call: after a while the offer is simply not shown.
// Kept as one Bonus row without XP: Kind 'comeback', Ref 'comeback:<first missed day>:<last missed day>'.
var COMEBACK = { min: 3, need: 3, days: 3, gap: 14, every: 14 };

function comebackRows(name) { return kidRows('Bonus', name).filter(function (b) { return b.Kind === 'comeback'; }); }
function comebackDays(name) {
  var out = {};
  comebackRows(name).forEach(function (b) {
    var p = String(b.Ref).split(':'), n = 0;
    for (var d = p[1]; p[2] && d <= p[2] && n++ < 60; d = addDays(d, 1)) out[d] = true;
  });
  return out;
}

// For the dashboard: { days, have, need } while a streak can come back, { back: true, days } on the day it did, or null.
function comebackInfo(kid, t, logs, shield, run) {
  var rows = comebackRows(kid.Name);
  if (rows.some(function (b) { return b.Date === t; })) return { back: true, days: run.days };
  if (rows.some(function (b) { return daysBetween(b.Date, t) < COMEBACK.every; }) || daysBetween(run.from, t) >= COMEBACK.days) return null;
  var last = logs.reduce(function (m, l) { var d = String(l.DoneOn); return d < run.from && d > m ? d : m; }, '');
  if (!last || daysBetween(last, run.from) - 1 > COMEBACK.gap) return null;
  var old = streakInfo(logs.filter(function (l) { return String(l.DoneOn) <= last; }), last, shield, comebackDays(kid.Name)).days;
  if (old < COMEBACK.min) return null;
  var since = addDays(t, 1 - COMEBACK.days), first = addDays(last, 1);
  if (since < first) since = first;
  // A duel's bonus is a Games row too, with Total 0: it is not a practice.
  var played = kidRows('Games', kid.Name).filter(function (g) { return Number(g.Total) > 0; }), chats = kidRows('Chats', kid.Name);
  var count = function (from) {
    var n = function (rows, field) { return rows.filter(function (r) { return String(r[field]) >= from && String(r[field]) <= t; }).length; };
    return n(logs, 'DoneOn') + n(played, 'Date') + n(chats, 'Date');
  };
  var have = count(since);
  if (have < COMEBACK.need || !count(t)) return { days: old, have: Math.min(have, COMEBACK.need - 1), need: COMEBACK.need };
  // Woken by games or talks alone, today has no mission: today is bridged too, so the streak is still there tomorrow.
  var mission = logs.some(function (l) { return String(l.DoneOn) === t; });
  var lock = LockService.getScriptLock(), ref = 'comeback:' + first + ':' + (mission ? addDays(run.from, -1) : t);
  lock.waitLock(20000);
  try {
    if (!kidRowsFresh('Bonus', kid.Name).some(function (b) { return b.Kind === 'comeback' && b.Date === t; }))
      appendRow('Bonus', { Timestamp: new Date(), Girl: kid.Name, Date: t, Kind: 'comeback', XP: 0, Ref: ref });
  } finally { lock.releaseLock(); }
  return { back: true, days: old };
}

// Opens the oldest closed chest: the number of its postcard (1, 2, 3...; past FUN.cards the same pictures in gold).
// want: the number the phone expects. If it is open already (the answer got lost, or a second tap), it is shown again.
function apiChestOpen(name, pin, want) {
  var kid = auth(name, pin), card = 0;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    invalidate('Postcards');
    var sh = sheet('Postcards'), v = sh.getDataRange().getValues(), head = v[0];
    var g = head.indexOf('Girl'), c = head.indexOf('Card'), o = head.indexOf('Opened');
    for (var i = 1; i < v.length && !card; i++) {
      if (String(v[i][g]).trim() !== kid.Name) continue;
      if (String(v[i][o]) !== '') { if (Number(want) && Number(v[i][c]) === Number(want)) card = Number(want); continue; }
      card = Number(v[i][c]) || 1;
      sh.getRange(i + 1, o + 1).setValue(today());
    }
    invalidate('Postcards');
  } finally {
    lock.releaseLock();
  }
  if (!card) throw new Error('The chest opens after three goals.');
  var dash = buildDashboard(findGirl(kid.Name));
  dash.newCard = card;
  return dash;
}
