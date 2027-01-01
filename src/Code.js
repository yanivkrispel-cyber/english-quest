// English Quest — daily English practice tracker for kids in groups (families, friends).
// Web app served from a Sheets-bound Apps Script. All data lives in the bound spreadsheet.

var TZ = 'Asia/Jerusalem';
var START_DATE = '2026-10-08';
var SETUP_VERSION = 'v31';
// The production web app (Apps Script deployment) that the Pages front end calls.
// The kids' front end (Cloudflare, docs/). Until 2026-10 it was https://yanivkrispel-cyber.github.io/english-quest/.
var PUBLIC_URL = 'https://coco.coachkrispel.com/';
var APP_URL = 'https://script.google.com/macros/s/AKfycbzN95JPrZcVFtwOc5yYpZLEh5fhySlDWHim1wAF_-3kdQpij1s6g4-ixld8NgK27HNI3w/exec';
var LEVELS = ['a1', 'a2', 'b1', 'b1-b2', 'b2', 'c1'];
// nest: Chacho's Nest, the track for ages 2 to 7 (Nest.js). Not in LEVELS: the chain, journeys and gates never see it.
var LEVEL_LABEL = { a1: 'A1', a2: 'A2', b1: 'B1', 'b1-b2': 'B1+', b2: 'B2', c1: 'C1', nest: "Chacho's Nest" };
var LEVEL_TEST = { section: 'level', level: '', title: 'English Level Test', url: 'https://test-english.com/level-test/' };
var SECTIONS = {
  level: { label: 'Level Test' },
  grammar: { label: 'Grammar' },
  vocabulary: { label: 'Vocabulary' },
  listening: { label: 'Listening' },
  reading: { label: 'Reading' },
  writing: { label: 'Writing' },
  'use-of-english': { label: 'Use of English' },
  nest: { label: "Chacho's Nest" }
};
// Sunday..Saturday. Friday alternates between Use of English and Writing.
var ROTATION = ['grammar', 'vocabulary', 'listening', 'grammar', 'reading', 'FRIDAY', 'listening'];
var DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
var WEEK_BONUS = 20;
var COLORS = ['#7b7ff7', '#3cc7b6', '#f6a04d', '#e879f9', '#38bdf8', '#f472b6', '#a3e635', '#fb7185', '#facc15', '#818cf8'];

// Mini-games (content lives in docs/games.js) and pets. A round is 5 items; every right answer
// is worth 2 XP, a perfect round 5 more, and games give at most 60 XP a day.
var GAMES = ['match', 'listen', 'build', 'spot'];
var GAME_XP = { right: 2, perfect: 5, dayCap: 60 };
var PETS = ['turtle', 'monster', 'cat', 'cow', 'fawn', 'donkey', 'sheep', 'giraffe', 'elephant', 'lion'];
// XP where each growth stage starts: Baby, Kid, Explorer, Hero, Legend. A pet grows from game XP
// plus the task points earned since it was adopted.
var PET_STAGES = [0, 150, 500, 1100, 2000];
// Spaced review: a missed item comes back after 1 day, then 3, 7 and 21 days while it is answered right.
var REVIEW_DAYS = [1, 3, 7, 21];
// The slow track (night review, finding 13): an item answered right comes back after 7, 21 and 60 days (boxes 11 to 13),
// and so does an item that finished the fast track (60 days). At most `slowNew` new ones a day and `slowDue` due ones a day,
// after the missed ones. Held-out gate items (g*:) never enter the review.
var REVIEW_SLOW = [7, 21, 60], REVIEW_CAP = { slowNew: 20, slowDue: 10 };
var HELD_ID = /^g[mlbst]:/;
// Journey map: a world per level. Every daily task done is a station. After `stations` of them
// (or `early` with an average of `earlyAvg`% or more) the gate to the next level opens: an in-app
// challenge of `items` questions from that level. `pass`% raises the kid's level and gives the pet
// `xp`; after a miss the gate opens again `waitDays` later.
var JOURNEY = { stations: 30, early: 20, earlyAvg: 85, items: 15, pass: 80, waitDays: 3, xp: 100,
  // Mastery (night review, finding 12): the stations alone do not open the gate any more. She also needs `mastery`% right
  // on the first try over her last `masteryItems` game and mission questions in this world (at least `masteryMin`).
  // Settings.GateMastery: a percentage, or off. A kid who met the stations rule before `masteryFrom`
  // (Settings.GateMasteryFrom) or already tried this gate keeps her open gate.
  mastery: 80, masteryItems: 80, masteryMin: 40, masteryFrom: '2026-11-03' };
// Item stats (first-try right rate per item) count rounds from this day on: the Right column starts with SETUP v24.
var ITEM_STATS_FROM = '2026-11-03';
var WORLDS = { a1: 'Sunny Meadow', a2: 'Whisper Woods', b1: 'Crystal Caves', 'b1-b2': 'Misty Peaks', b2: 'Sky Islands', c1: 'Star Summit' };

// The sheet tab for kids is still called "Girls" (it predates groups).
var HEADERS = {
  // Missions: "no" keeps her daily task on test-english.com (the old link); empty = Today's Mission in the app.
  Girls: ['Name', 'Age', 'PIN', 'Level', 'Email', 'Redeemed', 'Color', 'Group', 'Pet', 'PetName', 'PetSince', 'Missions', 'NestPerDay', 'NestArcadeMin',
    // Safety.js: Mic = yes when a parent turned the microphone on; RemindAt = the reminder hour ('off'; empty = the default);
    // Seen = the last day she opened the app; Inactive = the day the admin was told she would be deleted for inactivity.
    'Mic', 'RemindAt', 'Seen', 'Inactive',
    // Nest.js (finding 15): NestMin = the parent's screen-time cap a day; NestTime = today's seconds, from the phones.
    'NestMin', 'NestTime',
    // Hebrew = the kid's Hebrew help (yes, no; empty = on for A1 and A2).
    'Hebrew',
    // Nest.js (package B, coco-voice SETUP v24): NestHebrew = the parent's switch for Chacho's Hebrew guidance (empty = auto, on, off).
    'NestHebrew'],
  Games: ['Timestamp', 'Girl', 'Date', 'Game', 'Level', 'Correct', 'Total', 'XP', 'Missed', 'Right',
    // Fun.js: Crunch Time's crackers, or the sentences fixed in Oops, Chacho!
    'Score'],
  // Chacho's chest (Fun.js): one postcard a day at most; Opened = the day the kid opened it.
  Postcards: ['Timestamp', 'Girl', 'Date', 'Card', 'Opened'],
  Review: ['Girl', 'Items'],
  Gates: ['Timestamp', 'Girl', 'Date', 'From', 'To', 'Correct', 'Total', 'Passed', 'Tasks', 'XP', 'Missed', 'Right'],
  Assignments: ['Girl', 'Date', 'Section', 'Level', 'Title', 'URL'],
  // Mission and Seconds: a task played as a mission in the app (Missions.js); empty for the old link.
  // Detail: a Nest day's first try per word ("cat:1,dog:0", Nest.js), for the review days and the parents' view.
  Log: ['Timestamp', 'Girl', 'Date', 'DoneOn', 'Section', 'Level', 'Title', 'URL', 'Correct', 'Total', 'Percent', 'Points', 'Mission', 'Seconds', 'Detail'],
  Rewards: ['Points', 'Reward', 'Group'],
  Settings: ['Key', 'Value'],
  // Parent, Joined, Consent: a family that joined on its own from the invite link (Pilot.js). ConsentV / ConsentAt: the version
  // of the privacy notice the family agreed to and when (Safety.js). Friends = the admin's override (no / yes); FriendsOn = the
  // parents' switch for playing with other families (off when empty).
  Groups: ['Id', 'Name', 'ParentPIN', 'Goal', 'GoalReward', 'Email', 'Friends', 'Parent', 'Joined', 'Consent', 'ConsentV', 'ConsentAt', 'FriendsOn'],
  Push: ['Girl', 'Endpoint', 'Created', 'Agent'],
  ParentPush: ['Who', 'Endpoint', 'Created', 'Agent', 'Instant'],
  // Play together (Duels.js): one row per duel or challenge.
  Duels: ['Id', 'Created', 'Date', 'Mode', 'State', 'Host', 'Guest', 'HostLevel', 'GuestLevel', 'Seed', 'Start', 'Expires', 'Reply',
    'HostScore', 'HostMs', 'HostTrack', 'GuestScore', 'GuestMs', 'GuestTrack', 'Winner', 'Ended', 'Helped'],
  // Duo Streak and Team Quest (Duos.js): pairs of kids, and one-off XP outside the daily game cap.
  Duos: ['Id', 'Created', 'A', 'B', 'State', 'Since', 'Ended', 'Nudges', 'Milestones', 'QuestDone'],
  Bonus: ['Timestamp', 'Girl', 'Date', 'Kind', 'XP', 'Ref'],
  // The Wordrobe (Shop.js): purchases, and what each pet wears.
  Shop: ['Timestamp', 'Girl', 'Date', 'Item', 'Color', 'Price', 'Paid', 'Manners', 'Sentence', 'Words'],
  Wardrobe: ['Girl', 'Wear', 'Move', 'Updated'],
  // The Wordrobe, phase 2: the Word Saver's deck and the memory of the words items are made of (Shop.js).
  Words: ['Girl', 'Saved', 'Memory', 'Updated'],
  // Today's Mission: "Something wrong here?" reports from the kids, for the owner to check (Missions.js).
  Flags: ['Timestamp', 'Girl', 'Date', 'Mission', 'Item', 'Note'],
  // The friends' pilot (Pilot.js): in-app level tests (form A first, B the retest) and parents' feedback.
  Placements: ['Timestamp', 'Girl', 'Date', 'Form', 'Start', 'Level', 'Correct', 'Total', 'Detail'],
  Feedback: ['Timestamp', 'Who', 'Group', 'Date', 'Score', 'Text'],
  // Talk to Chacho (Talk.js): one row per talk; Voice / Tiles = answers said aloud / tapped, Said = what the phone heard.
  Chats: ['Timestamp', 'Girl', 'Date', 'Talk', 'Where', 'Level', 'Turns', 'Voice', 'Tiles', 'Mic', 'XP', 'Seconds', 'Said'],
  // The audit trail (Audit.js): opens, wrong PINs, and what parents, the admin, the teacher and the owner changed.
  Audit: ['Timestamp', 'Date', 'Role', 'Who', 'Group', 'Action', 'Detail', 'Ok', 'Device'],
  // A family's plan (src/Privacy.js, entitlement): empty = the pilot, full access. Source: apple, google or manual.
  Plans: ['Group', 'Plan', 'Source', 'Until', 'Ref', 'Updated'],
  // Safety.js: a kid blocked another kid; a report (a block with a preset reason) for the admin and the kid's parents.
  Blocks: ['Timestamp', 'Girl', 'Blocked', 'Date'],
  Reports: ['Timestamp', 'Girl', 'About', 'Date', 'Reason', 'Group'],
  // Feature use (Ops.js): one row per kid, day and part of the app she opened, with how many times (written in batches).
  Usage: ['Date', 'Girl', 'Feature', 'Opens'],
  // The phones' error reports (Ops.js), kept 30 days. Girl: only when the call that carried the report was hers.
  Errors: ['Timestamp', 'Date', 'Girl', 'Where', 'Message', 'Device', 'App'],
  // The Writer's Desk (Missions.js): what a kid wrote in a mission (First = her first try when she rewrote it, Checks = the
  // checklist, '3 of 5'), and the teacher's mark and preset note, which the kid and her parents see.
  Writing: ['Timestamp', 'Id', 'Girl', 'Date', 'Mission', 'Item', 'Level', 'Prompt', 'Text', 'First', 'Checks', 'Words', 'Mark', 'Comment', 'MarkedOn']
};

var WORDS = [
  ['brave', 'ready to face danger or difficulty'], ['curious', 'wanting to know or learn something'],
  ['achieve', 'to succeed in doing something after effort'], ['awkward', 'embarrassing or uncomfortable'],
  ['delighted', 'very pleased'], ['effort', 'hard work to do something'], ['generous', 'happy to give to others'],
  ['honest', 'telling the truth'], ['improve', 'to get better'], ['journey', 'travelling from one place to another'],
  ['knowledge', 'what you know and understand'], ['lonely', 'sad because you are alone'],
  ['mistake', 'something that is not correct'], ['nervous', 'worried and a bit afraid'],
  ['opportunity', 'a chance to do something'], ['patient', 'able to wait calmly'],
  ['reliable', 'someone you can trust'], ['schedule', 'a plan of when things happen'],
  ['thrilled', 'extremely happy and excited'], ['unique', 'the only one of its kind'],
  ['valuable', 'worth a lot; very useful'], ['wonder', 'to think about something with curiosity'],
  ['confident', 'sure of yourself'], ['challenge', 'something difficult that tests you'],
  ['consider', 'to think about carefully'], ['describe', 'to say what something is like'],
  ['encourage', 'to give someone support and confidence'], ['familiar', 'well known to you'],
  ['goal', 'something you want to achieve'], ['habit', 'something you do often'],
  ['imagine', 'to make a picture in your mind'], ['kind', 'nice and caring to others'],
  ['laugh', 'to make the sound of being happy'], ['memory', 'something you remember'],
  ['notice', 'to see or become aware of'], ['proud', 'feeling pleased about what you did'],
  ['recommend', 'to say something is good'], ['silly', 'not serious; a bit stupid'],
  ['suggest', 'to give an idea'], ['tidy', 'clean and in order'], ['upset', 'unhappy or worried'],
  ['vivid', 'very bright and clear'], ['worth', 'having a value of'], ['ambitious', 'wanting to be very successful'],
  ['boring', 'not interesting'], ['cozy', 'warm and comfortable'], ['determined', 'not giving up'],
  ['exhausted', 'very, very tired'], ['furious', 'extremely angry'], ['grateful', 'feeling thankful'],
  ['hilarious', 'extremely funny'], ['inspire', 'to make someone want to do something'],
  ['jealous', 'wanting what someone else has'], ['mysterious', 'strange and hard to explain'],
  ['ordinary', 'normal, not special'], ['persuade', 'to make someone agree with you'],
  ['quiet', 'making little noise'], ['rescue', 'to save from danger'], ['spontaneous', 'done without planning'],
  ['tremendous', 'very big or great']
];

// ---------- Web entry ----------

function doGet() {
  ensureSetup();
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('English with Chacho')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content')
    .setFaviconUrl('https://fonts.gstatic.com/s/e/notoemoji/latest/1f31f/72.png');
}

// JSON API for the GitHub Pages front end. Called anonymously (no Google cookies), which also
// avoids Google's under-13 block on Apps Script for signed-in child accounts.
// Built per request: functions from other files (Push.js) only exist once every file has loaded.
function api() {
  return {
  apiPublic: apiPublic, apiWarm: apiWarm, apiDashboard: apiDashboard, apiSubmit: apiSubmit, apiParent: apiParent,
  apiAdminAddGroup: apiAdminAddGroup, apiAdminAddKid: apiAdminAddKid, apiAdminSettings: apiAdminSettings, apiAdminNestAll: apiAdminNestAll, apiAdminParentPin: apiAdminParentPin,
  apiPushSubscribe: apiPushSubscribe, apiPushMessage: apiPushMessage, apiAdminTestPush: apiAdminTestPush,
  apiParentPushSubscribe: apiParentPushSubscribe, apiParentPushPrefs: apiParentPushPrefs, apiParentPushTest: apiParentPushTest,
  apiGameResult: apiGameResult, apiFunResult: apiFunResult, apiChestOpen: apiChestOpen, apiGoldResult: apiGoldResult, apiMysteryResult: apiMysteryResult, apiCostumeOpen: apiCostumeOpen, apiSetPet: apiSetPet, apiKidHebrew: apiKidHebrew, apiParentKidHebrew: apiParentKidHebrew, apiGateResult: apiGateResult,
  apiDuelHome: apiDuelHome, apiDuelInvite: apiDuelInvite, apiDuelJoin: apiDuelJoin, apiDuelReply: apiDuelReply,
  apiDuelCancel: apiDuelCancel, apiDuelSolo: apiDuelSolo, apiDuelPoll: apiDuelPoll, apiDuelFinish: apiDuelFinish, apiDuelHelped: apiDuelHelped,
  apiDuoInvite: apiDuoInvite, apiDuoAnswer: apiDuoAnswer, apiDuoNudge: apiDuoNudge, apiDuoEnd: apiDuoEnd,
  apiTugCheck: apiTugCheck, apiTugSave: apiTugSave,
  apiShop: apiShop, apiShopBuy: apiShopBuy, apiWear: apiWear, apiWords: apiWords, apiSaveWord: apiSaveWord, apiDesign: apiDesign,
  apiMissionResult: apiMissionResult, apiFlag: apiFlag, apiTeacherWriting: apiTeacherWriting, apiTeacherMark: apiTeacherMark,
  apiJoinCheck: apiJoinCheck, apiJoin: apiJoin, apiPlacement: apiPlacement, apiFeedback: apiFeedback,
  apiTeacherCheck: apiTeacherCheck, apiTeacherFlag: apiTeacherFlag, apiPilotStats: apiPilotStats, apiPilotInvite: apiPilotInvite,
  apiChatResult: apiChatResult, apiAudit: apiAudit, apiNestResult: apiNestResult, apiParentSetAge: apiParentSetAge, apiParentNestPerDay: apiParentNestPerDay, apiParentNestArcade: apiParentNestArcade, apiParentNestMin: apiParentNestMin, apiParentNestHebrew: apiParentNestHebrew, apiNestTime: apiNestTime,
  apiAdminData: apiAdminData, apiAdminEdit: apiAdminEdit,
  apiDeleteData: apiDeleteData, apiExportData: apiExportData,
  apiParentConsent: apiParentConsent, apiParentFriends: apiParentFriends, apiParentMic: apiParentMic, apiParentRemind: apiParentRemind,
  apiKidBlock: apiKidBlock, apiParentUnblock: apiParentUnblock, apiHealth: apiHealth
  };
}

function doPost(e) {
  var out;
  try {
    var req = JSON.parse(e.postData.contents);
    var moved = cfIntercept(req, e.postData.contents);   // the move to Cloudflare (Relay.js); null as long as CF_MODE is empty
    if (moved !== null) return ContentService.createTextOutput(moved).setMimeType(ContentService.MimeType.JSON);
    var API = api();
    if (!API.hasOwnProperty(req.fn)) throw new Error('Unknown call');
    // An installed app too old for this server is asked to update (Settings.MinApp, the APP_V of Index.html).
    var minApp = String(getSetting('MinApp') || '');
    if (minApp && String(req.v || '') < minApp) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, update: true, error: 'Please update the app' })).setMimeType(ContentService.MimeType.JSON);
    }
    REQ_DEV = cleanDev(req.dev);
    REQ_IP = cleanIp(e.ip);
    REQ_APP = String(req.v || '');
    REQ_OPEN = cleanOpen(req.open);
    PERF_PARTS = null;
    var t0 = Date.now();
    out = { ok: true, data: API[req.fn].apply(null, req.args || []) };
    perfNote(req.fn, Date.now() - t0, PERF_PARTS);
  } catch (err) {
    // update: an old copy of the app is asked to load the new one (Auth.js LEGACY_PARENT).
    out = { ok: false, error: String((err && err.message) || err), update: err && err.update ? true : undefined };
  }
  // The feature counts and error reports the phone sent along (Ops.js); never breaks the answer.
  try { opsNote(req, out.ok); } catch (err) { console.error(err); }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// Link sent to the kids (WhatsApp, reminder emails): the public front end when set.
function publicUrl() {
  return getSetting('PublicUrl') || getSetting('AppUrl');
}

// ---------- Groups ----------

function groups() { return readTable('Groups'); }
function defaultGroupId() { return String(groups()[0].Id); }
function groupOf(kid) { return String(kid.Group || '').trim() || defaultGroupId(); }
function findGroup(id) { return groups().filter(function (g) { return String(g.Id) === String(id); })[0]; }
function kidsIn(groupId) { return readTable('Girls').filter(function (k) { return groupOf(k) === groupId; }); }

function groupLink(id) {
  var base = publicUrl();
  // The main family's link carries its id too: a phone that remembers another family is switched back by it.
  return base + (base.indexOf('?') < 0 ? '?' : '&') + 'g=' + encodeURIComponent(id);
}

// Rewards rows with a Group apply to that group only; rows without one apply to every group
// that has no rewards of its own.
function rewardsFor(groupId) {
  var rows = readTable('Rewards');
  var own = rows.filter(function (r) { return String(r.Group || '').trim() === groupId; });
  var list = own.length ? own : rows.filter(function (r) { return !String(r.Group || '').trim(); });
  return list.map(function (r) { return { points: Number(r.Points), reward: r.Reward }; })
    .sort(function (a, b) { return a.points - b.points; });
}

// ---------- Client API ----------

function apiPublic(groupId) {
  ensureSetup();
  var g = groupId ? findGroup(groupId) : groups()[0];
  if (!g) throw new Error('This link is not valid — ask your parent for the right one.');
  return {
    group: { id: String(g.Id), name: g.Name },
    girls: kidsIn(String(g.Id)).map(function (k) {
      var pet = petInfo(k);
      return { name: k.Name, color: k.Color, age: k.Age, pet: pet ? { id: pet.id, stage: pet.stage } : null };
    }),
    word: wordOfDay(today()),
    today: today()
  };
}

// Called when a kid taps her name, while she types her PIN: fills the cache.
function apiWarm() {
  ensureSetup();
  ['Girls', 'Assignments', 'Log', 'Rewards', 'Groups', 'Games', 'Review', 'Gates', 'Duels', 'Duos', 'Bonus', 'Shop', 'Wardrobe', 'Words', 'Postcards'].forEach(readTable);
  return true;
}

function apiDashboard(name, pin) {
  var t = Date.now(), lap = function (k) { var n = Date.now(); PERF_PARTS[k] = n - t; t = n; };
  PERF_PARTS = {};
  var kid = auth(name, pin);
  lap('auth');
  auditOpen('kid', kid.Name, groupOf(kid));
  lap('open');
  var dash = buildDashboard(kid);
  lap('build');
  // Play together card (Duels.js); only here, so parent views and other calls stay fast.
  if (!dash.levelTest && !dash.nest) dash.duels = duelHome(kid);
  lap('duels');
  return dash;
}

function apiSubmit(name, pin, date, correct, total, levelResult) {
  var kid = auth(name, pin);
  if (isNest(kid)) throw new Error('Play today in the app');
  var t = today();
  var pending = pendingLevelTest(kid);
  if (pending) {
    // A new kid's level test can be done any day; it counts as done today.
    if (date !== pending.date) throw new Error('Take the level test first.');
    if (!levelResult || LEVELS.indexOf(levelResult) < 0) throw new Error('Choose your level');
    // Exercises handed out before the level test was required (nothing logged, so nothing is lost).
    dropAssignmentsExcept(kid.Name, date);
    if (date !== t) { moveAssignment(kid.Name, date, t); date = t; }
  } else if (weekDates(t).indexOf(date) < 0 || date > t || date < kidStart(kid)) {
    throw new Error('You can only log tasks from this week.');
  }
  var a = ensureAssignments(kid, [date])[date];
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var done = kidRowsFresh('Log', kid.Name).filter(function (l) { return l.Date === date; });
    if (done.length) throw new Error('This task is already marked as done.');

    correct = Number(correct) || 0;
    total = Number(total) || 0;
    var pct = total > 0 ? Math.round(Math.min(correct, total) / total * 100) : '';
    var onTime = date === t;
    var points;
    if (a.section === 'level') {
      points = 15 + (onTime ? 3 : 0);
      if (levelResult && LEVELS.indexOf(levelResult) >= 0) setGirlField(kid.Name, 'Level', levelResult);
    } else {
      if (total <= 0) throw new Error('Please enter your score.');
      points = 10 + (pct >= 80 ? 5 : 0) + (onTime ? 3 : 0);
    }
    var entry = {
      Timestamp: new Date(), Girl: kid.Name, Date: date, DoneOn: t, Section: a.section,
      Level: a.section === 'level' ? (levelResult || '') : a.level, Title: a.title, URL: a.url,
      Correct: a.section === 'level' ? '' : correct, Total: a.section === 'level' ? '' : total,
      Percent: pct, Points: points
    };
    appendRow('Log', entry);
  } finally {
    lock.releaseLock();
  }
  try { notifyCompletion(kid, entry); } catch (e) { console.error(e); }
  try { duoAfterPractice(kid.Name); } catch (e) { console.error(e); }
  var dash = buildDashboard(findGirl(kid.Name));
  dash.justEarned = dash.week.filter(function (d) { return d.date === date; })[0].points;
  return dash;
}

// ---------- Mini-games & pets ----------

// One finished round. The score is measured by the game itself, so nothing is typed by hand.
// missed / right: ids of the items answered wrong / right, for the spaced review. second: items answered right on
// the second try (the Second Chance upgrade: half XP; they still count as missed for the review). game 'mine' = a
// round of her saved words (the Word Saver).
function apiGameResult(name, pin, game, level, correct, total, missed, right, second) {
  var kid = auth(name, pin);
  // 'review': a round of mission questions she missed (Missions.js), played like a game. 'chacho': a mixed round against Chacho (specs/fun.md).
  if (GAMES.indexOf(game) < 0 && game !== 'mine' && game !== 'review' && game !== 'chacho') throw new Error('Unknown game');
  if (pendingLevelTest(kid)) throw new Error('Take the level test first.');
  correct = Math.round(Number(correct));
  total = Math.round(Number(total));
  if (!(total >= 1 && total <= 10 && correct >= 0 && correct <= total)) throw new Error('Invalid score');
  if (LEVELS.indexOf(level) < 0) level = kid.Level;
  missed = cleanIds(missed);
  right = cleanIds(right);
  second = Math.round(Number(second)) || 0;
  if (second < 0 || second > total - correct || !ownedItems(kid.Name)['second-chance']) second = 0;
  var t = today(), xp;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var used = kidRowsFresh('Games', kid.Name).filter(function (g) { return g.Date === t; })
      .reduce(function (a, g) { return a + (Number(g.XP) || 0); }, 0);
    xp = correct * GAME_XP.right + second * GAME_XP.right / 2 + (correct === total && total >= 5 ? GAME_XP.perfect : 0);
    xp = Math.max(0, Math.min(xp, GAME_XP.dayCap - used));
    appendRow('Games', { Timestamp: new Date(), Girl: kid.Name, Date: t, Game: game, Level: level,
      Correct: correct, Total: total, XP: xp, Missed: missed.join(' '), Right: right.join(' ') });
    updateReview(kid.Name, missed, right, t);
  } finally {
    lock.releaseLock();
  }
  try { duoAfterPractice(kid.Name); } catch (e) { console.error(e); }
  var dash = buildDashboard(findGirl(kid.Name));
  dash.gameXp = xp;
  return dash;
}

function apiSetPet(name, pin, petId, petName) {
  var kid = auth(name, pin);
  if (PETS.indexOf(petId) < 0) throw new Error('Choose a pet');
  petName = String(petName || '').replace(/[<>"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  if (!petName) throw new Error('Give your pet a name');
  var fields = { Pet: petId, PetName: petName };
  if (!kid.PetSince) fields.PetSince = today();
  setGirlFields(kid.Name, fields);
  return buildDashboard(findGirl(kid.Name));
}

// Hebrew help for young kids (night review, finding 10): a small Hebrew line under titles, instructions and messages.
// Girls.Hebrew: 'yes' or 'no' once a parent (or the kid, in Me) chose; empty = on for A1 and A2. The Nest has its own way.
function kidHebrew(kid) {
  var v = String(kid.Hebrew || '').toLowerCase();
  if (isNest(kid)) return false;
  if (v === 'yes' || v === 'no') return v === 'yes';
  return kid.Level === 'a1' || kid.Level === 'a2';
}

function apiKidHebrew(name, pin, on) {
  var kid = auth(name, pin);
  setGirlFields(kid.Name, { Hebrew: on ? 'yes' : 'no' });
  return buildDashboard(findGirl(kid.Name));
}

function cleanIds(list, max) {
  return (Array.isArray(list) ? list : []).map(String).filter(function (s) { return /^[A-Za-z0-9:_-]{1,40}$/.test(s); }).slice(0, max || 10);
}

// Pet growth: game and gate XP plus task points since adoption (tasks done before adopting don't count).
function petInfo(kid) {
  if (PETS.indexOf(kid.Pet) < 0) return null;
  var since = String(kid.PetSince || '');
  var xp = 0;
  kidRows('Log', kid.Name).forEach(function (l) { if (String(l.DoneOn) >= since) xp += Number(l.Points) || 0; });
  kidRows('Games', kid.Name).forEach(function (g) { xp += Number(g.XP) || 0; });
  kidRows('Gates', kid.Name).forEach(function (g) { xp += Number(g.XP) || 0; });
  kidRows('Bonus', kid.Name).forEach(function (b) { xp += Number(b.XP) || 0; });
  kidRows('Chats', kid.Name).forEach(function (r) { xp += Number(r.XP) || 0; });
  var stage = 1;
  PET_STAGES.forEach(function (min, i) { if (xp >= min) stage = i + 1; });
  var w = wardrobeOf(kid.Name);
  return { id: kid.Pet, name: kid.PetName || '', xp: xp, stage: stage, from: PET_STAGES[stage - 1], to: PET_STAGES[stage] || null, since: since,
    wear: w.wear, move: w.move, shine: wornShine(kid, w.wear) };
}

function gameStats(kid, t, saver) {
  var rows = kidRows('Games', kid.Name);
  var todayRows = rows.filter(function (g) { return g.Date === t; });
  var week = weekDates(t);
  var weekRows = rows.filter(function (g) { return week.indexOf(g.Date) >= 0; });
  var pct = function (list) {
    var c = 0, n = 0;
    list.forEach(function (g) { c += Number(g.Correct) || 0; n += Number(g.Total) || 0; });
    return n ? Math.round(c / n * 100) : null;
  };
  // Rows with questions; a duel's win bonus is a row without any.
  var played = function (g) { return Number(g.Total) > 0; };
  var recent = {};
  GAMES.forEach(function (name) {
    recent[name] = rows.filter(function (g) { return g.Game === name; }).slice(-3).map(function (g) {
      return Number(g.Total) ? Math.round(Number(g.Correct) / Number(g.Total) * 100) : 0;
    });
  });
  return {
    todayRounds: todayRows.filter(played).length,
    todayXp: todayRows.reduce(function (a, g) { return a + (Number(g.XP) || 0); }, 0),
    dayCap: GAME_XP.dayCap,
    weekRounds: weekRows.filter(played).length,
    weekAvg: pct(weekRows),
    total: rows.filter(played).length,
    recent: recent,
    review: dueReview(kid.Name, t),
    saved: saver ? wordsOf(kid.Name).saved : null
  };
}

// Review state per kid, one cell: "id|box|due id|box|due ...". Only items missed at least once.
function readReview(name) {
  var row = kidRows('Review', name)[0];
  var map = {};
  String(row ? row.Items : '').split(' ').forEach(function (p) {
    var a = p.split('|');
    if (a.length === 3) map[a[0]] = { box: Number(a[1]) || 1, due: a[2] };
  });
  return map;
}

function updateReview(name, missed, right, t) {
  var map = readReview(name), changed = false;
  var mine = function (id) { return !HELD_ID.test(id); };
  var slowToday = Object.keys(map).filter(function (id) { return map[id].box === 11 && map[id].due === addDays(t, REVIEW_SLOW[0]); }).length;
  missed.filter(mine).forEach(function (id) { map[id] = { box: 1, due: addDays(t, REVIEW_DAYS[0]) }; changed = true; });
  right.filter(mine).forEach(function (id) {
    var e = map[id];
    if (!e) {
      // Right the first time: the slow track (a few a day).
      if (slowToday >= REVIEW_CAP.slowNew) return;
      slowToday++; changed = true;
      map[id] = { box: 11, due: addDays(t, REVIEW_SLOW[0]) };
      return;
    }
    if (e.box >= 10) {
      if (e.due > t) return;
      changed = true;
      if (e.box - 10 >= REVIEW_SLOW.length) { delete map[id]; return; }
      map[id] = { box: e.box + 1, due: addDays(t, REVIEW_SLOW[e.box - 10]) };
      return;
    }
    changed = true;
    if (e.box >= REVIEW_DAYS.length) { map[id] = { box: 10 + REVIEW_SLOW.length, due: addDays(t, REVIEW_SLOW[REVIEW_SLOW.length - 1]) }; return; }
    map[id] = { box: e.box + 1, due: addDays(t, REVIEW_DAYS[e.box]) };
  });
  if (changed) writeReview(name, map);
}

function writeReview(name, map) {
  var ids = Object.keys(map).sort(function (a, b) { return map[a].due < map[b].due ? -1 : 1; }).slice(0, 300);
  upsertRow('Review', 'Girl', name, { Items: ids.map(function (id) { return id + '|' + map[id].box + '|' + map[id].due; }).join(' ') });
}

// A word saved with the Word Saver comes back tomorrow (unless it is already in her review).
function reviewAdd(name, id, t) {
  var map = readReview(name);
  if (map[id]) return;
  map[id] = { box: 1, due: addDays(t, REVIEW_DAYS[0]) };
  writeReview(name, map);
}

// Due items: the missed ones (fast track) first, then a few from the slow track.
function dueReview(name, t) {
  var map = readReview(name);
  var due = Object.keys(map).filter(function (id) { return map[id].due <= t; })
    .sort(function (a, b) { return map[a].due < map[b].due ? -1 : 1; });
  var fast = due.filter(function (id) { return map[id].box < 10; }), slow = due.filter(function (id) { return map[id].box >= 10; });
  return fast.concat(slow.slice(0, REVIEW_CAP.slowDue)).slice(0, 30);
}

// ---------- Journey ----------

// Where a kid is on the map. Her stations are the tasks logged since she entered this world:
// each passed gate (Gates tab) stores how many tasks she had logged by then.
function journeyInfo(kid, t) {
  var lv = LEVELS.indexOf(kid.Level) >= 0 ? kid.Level : 'a2';
  var next = LEVELS[LEVELS.indexOf(lv) + 1] || null;
  var tasks = kidRows('Log', kid.Name).filter(function (l) { return l.Section !== 'level'; });
  var gates = kidRows('Gates', kid.Name);
  var lastPass = -1;
  gates.forEach(function (g, i) { if (g.Passed === 'yes') lastPass = i; });
  var mine = tasks.slice(lastPass >= 0 ? Number(gates[lastPass].Tasks) || 0 : 0);
  var tries = gates.slice(lastPass + 1), last = tries[tries.length - 1];
  var n = mine.length, avg = avgPercent(mine);
  var stationsOk = n >= JOURNEY.stations || (n >= JOURNEY.early && avg !== null && avg >= JOURNEY.earlyAvg);
  var mastery = masteryInfo(kid, mine, lastPass >= 0 ? String(gates[lastPass].Date) : '');
  // An open gate stays open: she already tried it, or the stations opened it before mastery counted.
  if (stationsOk && !mastery.ok && (tries.length || stationsDay(mine) < (String(getSetting('GateMasteryFrom') || '').trim() || JOURNEY.masteryFrom))) mastery.kept = true;
  var ready = stationsOk && (mastery.ok || !!mastery.kept);
  var seen = [];
  gates.forEach(function (g) { (String(g.Missed || '') + ' ' + String(g.Right || '')).split(' ').forEach(function (id) { if (HELD_ID.test(id)) seen.push(id); }); });
  var until = last ? addDays(last.Date, JOURNEY.waitDays) : null;
  var state = !next ? 'top' : !ready ? 'locked' : until && until > t ? 'wait' : 'open';
  return {
    level: lv, label: LEVEL_LABEL[lv], world: LEVELS.indexOf(lv) + 1, name: WORLDS[lv],
    stations: n, goal: JOURNEY.stations, early: JOURNEY.early, earlyAvg: JOURNEY.earlyAvg, avg: avg, tasks: tasks.length,
    done: mine.slice(0, JOURNEY.stations).map(function (l) {
      return { s: l.Section, p: l.Percent === '' || l.Percent === null ? null : Number(l.Percent), m: l.Mission || '' };
    }),
    gate: {
      state: state, next: next, nextLabel: next ? LEVEL_LABEL[next] : null, nextName: next ? WORLDS[next] : null,
      items: JOURNEY.items, need: gateNeed(), until: state === 'wait' ? until : null, tries: tries.length, seen: seen.slice(-120),
      last: last ? { correct: Number(last.Correct), total: Number(last.Total), date: last.Date } : null
    },
    stationsOk: stationsOk, mastery: mastery,
    worlds: LEVELS.map(function (l) { return { level: l, label: LEVEL_LABEL[l], name: WORLDS[l] }; }),
    passed: gates.filter(function (g) { return g.Passed === 'yes'; }).map(function (g) { return { from: g.From, to: g.To, date: g.Date }; })
  };
}

function gateNeed() { return Math.ceil(JOURNEY.items * JOURNEY.pass / 100); }

// How well she knows her level: the share right on the first try of her last game and mission questions in this world
// (games of her level since `since`, the world's tasks: missions, or the scores logged from the link). { need, pct, n, min, ok }; need 0 = the rule is off.
function masteryInfo(kid, mine, since) {
  var set = String(getSetting('GateMastery') || '').trim().toLowerCase();
  var need = set === 'off' ? 0 : Number(set) > 0 && Number(set) <= 100 ? Number(set) : JOURNEY.mastery;
  var rows = [];
  kidRows('Games', kid.Name).forEach(function (g) {
    if (String(g.Date) >= since && (GAMES.indexOf(g.Game) >= 0 || g.Game === 'chacho') && g.Level === kid.Level) rows.push({ d: String(g.Date), c: Number(g.Correct) || 0, n: Number(g.Total) || 0 });
  });
  mine.forEach(function (l) { if (Number(l.Total) > 0) rows.push({ d: String(l.DoneOn || l.Date), c: Number(l.Correct) || 0, n: Number(l.Total) }); });
  rows.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
  var c = 0, n = 0;
  for (var i = 0; i < rows.length && n < JOURNEY.masteryItems; i++) { c += rows[i].c; n += rows[i].n; }
  var pct = n ? Math.round(c / n * 100) : null;
  return { need: need, pct: pct, n: n, min: JOURNEY.masteryMin, ok: !need || (n >= JOURNEY.masteryMin && pct >= need) };
}

// The day the stations rule was first met in this world ('' if never): the 30th task, or the 20th or later with an 85% average.
function stationsDay(mine) {
  for (var k = JOURNEY.early; k <= mine.length; k++) {
    var avg = avgPercent(mine.slice(0, k));
    if (k >= JOURNEY.stations || (avg !== null && avg >= JOURNEY.earlyAvg)) return String(mine[k - 1].DoneOn || mine[k - 1].Date);
  }
  return '9999';
}

// First-try right rate per item, from the Missed and Right columns of Games and Gates since ITEM_STATS_FROM: the items
// with at least `min` answers, the hardest first (the teacher's look at the bank).
function itemStats(limit, min) {
  var c = {};
  var add = function (list, ok) {
    String(list || '').split(' ').forEach(function (id) { if (!id) return; var e = c[id] = c[id] || { id: id, right: 0, n: 0 }; e.n++; if (ok) e.right++; });
  };
  readTable('Games').concat(readTable('Gates')).forEach(function (r) {
    if (String(r.Date) < ITEM_STATS_FROM || r.Game === 'gold' || r.Game === 'mystery') return;
    add(r.Missed, false); add(r.Right, true);
  });
  var all = Object.keys(c).map(function (k) { return c[k]; }).filter(function (e) { return e.n >= (min || 5); });
  all.sort(function (a, b) { return a.right / a.n - b.right / b.n || b.n - a.n; });
  return { items: all.slice(0, limit || 12), counted: Object.keys(c).length };
}

// One gate challenge, scored in the app like the games. Passing raises the kid's level: her next
// daily tasks and games come from the new level, and the map starts the next world.
function apiGateResult(name, pin, correct, total, missed, right) {
  var kid = auth(name, pin);
  if (pendingLevelTest(kid)) throw new Error('Take the level test first.');
  correct = Math.round(Number(correct));
  total = Math.round(Number(total));
  if (!(total === JOURNEY.items && correct >= 0 && correct <= total)) throw new Error('Invalid score');
  missed = cleanIds(missed, JOURNEY.items);
  right = cleanIds(right, JOURNEY.items);
  var t = today(), row;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    invalidate('Gates');
    var j = journeyInfo(kid, t);
    if (j.gate.state === 'wait') throw new Error('The gate opens again on ' + j.gate.until + '.');
    if (j.gate.state !== 'open') throw new Error('The gate is not open yet.');
    var passed = correct >= j.gate.need;
    row = { Timestamp: new Date(), Girl: kid.Name, Date: t, From: j.level, To: j.gate.next, Correct: correct, Total: total,
      Passed: passed ? 'yes' : 'no', Tasks: j.tasks, XP: passed ? JOURNEY.xp : correct * GAME_XP.right, Missed: missed.join(' '), Right: right.join(' ') };
    appendRow('Gates', row);
    if (passed) setGirlField(kid.Name, 'Level', j.gate.next);
    updateReview(kid.Name, missed, right, t);
  } finally {
    lock.releaseLock();
  }
  try { notifyGate(kid, row); } catch (e) { console.error(e); }
  var dash = buildDashboard(findGirl(kid.Name));
  dash.gateResult = { passed: row.Passed === 'yes', correct: correct, total: total, from: row.From, to: row.To, xp: row.XP };
  return dash;
}

// The admin (passphrase) sees every group; a family's code, with the family, sees only that family (Auth.js parentAccess).
// Signing in with a code also gives the phone a session to remember instead of the code (token).
function apiParent(pin) {
  ensureSetup();
  var access = parentAccess(pin);
  if (access.isAdmin) auditOpen('admin', 'admin', ''); else auditOpen('parent', access.group.Name, String(access.group.Id));
  var data = parentView(access);
  if (!access.token) data.token = sessionToken(access);
  return data;
}

// hide: a remembered phone's session (Auth.js): no kid's PIN, no family code; the parent types the code to see them.
function parentData(list, isAdmin, who, hide) {
  var t = today();
  var logs = readTable('Log');
  var out = list.map(function (g) {
    var id = String(g.Id);
    var kids = kidsIn(id).map(function (k) {
      var d = buildDashboard(k);
      var start = kidStart(k);
      var history = [];
      for (var w = 5; w >= 0; w--) {
        var ref = addDays(weekStart(t), -7 * w);
        if (ref < weekStart(start)) continue;
        var dates = weekDates(ref).filter(function (x) { return x >= start && x <= t; });
        var wl = logs.filter(function (l) { return l.Girl === k.Name && dates.indexOf(l.Date) >= 0; });
        history.push({ week: ref, done: wl.length, expected: dates.length, avg: avgPercent(wl) });
      }
      d.history = history;
      d.recent = logs.filter(function (l) { return l.Girl === k.Name; }).slice(-8).reverse().map(function (l) {
        var m = l.Mission && l.Section !== 'nest' ? missionOf(l.URL) : null;
        return { date: l.Date, doneOn: l.DoneOn, section: l.Section, title: l.Title, url: l.URL, correct: l.Correct, total: l.Total, percent: l.Percent, points: l.Points,
          mission: l.Mission || '', seconds: Number(l.Seconds) || null,
          he: l.Section === 'nest' ? nestTitleHe(l.Mission) : (m && m.he) || SECTION_HE[l.Section] || '' };
      });
      // What she learned this week in one Hebrew sentence, and her level as a track (src/Learned.js).
      d.learned = learnedWeek(k, t);
      d.track = isNest(k) ? null : levelTrack(k.Level);
      // The Nest's monthly report (src/Learned.js): this month and last month, for the parents only.
      if (isNest(k)) d.nestMonths = nestMonths(k, t);
      d.email = k.Email;
      d.bought = shopBought(kidRows('Shop', k.Name), 3);
      d.pin = hide ? undefined : String(k.PIN);
      return d;
    });
    return {
      id: id,
      name: g.Name,
      link: groupLink(id),
      parentPin: isAdmin && !hide ? String(g.ParentPIN || '') : undefined,
      email: g.Email,
      goal: {
        goal: Number(g.Goal) || 1500,
        total: kids.reduce(function (a, d) { return a + d.stats.earned; }, 0),
        reward: g.GoalReward || ''
      },
      girls: kids,
      safety: familySafety(g)
    };
  });
  return {
    isAdmin: !!isAdmin,
    locked: !!hide,
    groups: out,
    sheetUrl: isAdmin ? SpreadsheetApp.getActive().getUrl() : null,
    sheetCopy: typeof PLATFORM !== 'undefined',   // on Cloudflare the sheet is a nightly copy (specs/cloudflare.md)
    settings: isAdmin ? { reminderHour: Number(getSetting('ReminderHour')) || 17, lastCallHour: Number(getSetting('LastCallHour')) || null } : null,
    push: {
      key: vapidPublicKey(),
      summaryHour: Number(getSetting('ParentSummaryHour')) || 21,
      devices: readTable('ParentPush').filter(function (r) { return r.Who === who; }).map(function (r) { return { e: r.Endpoint, instant: r.Instant !== 'no' }; })
    },
    // Chacho's Nest last: the admin can add a kid aged 2 to 7 (her age goes in the age field).
    levels: LEVELS.map(function (l) { return { id: l, label: LEVEL_LABEL[l] }; }).concat([{ id: 'nest', label: LEVEL_LABEL.nest }]),
    today: t,
    word: wordOfDay(t)
  };
}

// ---------- Admin actions ----------

function apiAdminAddGroup(pin, name, email) {
  ensureSetup();
  if (!parentAccess(pin).isAdmin) throw new Error('Only the admin can add groups');
  name = String(name || '').trim();
  if (!name) throw new Error('Enter a group name');
  if (groups().some(function (g) { return String(g.Name).toLowerCase() === name.toLowerCase(); })) throw new Error('A group with this name already exists');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var id, parentPin;
  try {
    var ids = groups().map(function (g) { return String(g.Id); });
    do { id = randomId(); } while (ids.indexOf(id) >= 0);
    parentPin = newParentCode();
    appendRow('Groups', { Id: id, Name: name, ParentPIN: parentPin, Goal: 1500, GoalReward: 'Pizza party for the group', Email: String(email || '').trim() });
  } finally {
    lock.releaseLock();
  }
  audit('admin', 'admin', id, 'add family', name);
  var data = apiParent(pin);
  data.created = { type: 'group', name: name, pin: parentPin, link: groupLink(id) };
  return data;
}

// missions: 'no' keeps the new kid's daily task on test-english.com (the old way); otherwise Today's Mission.
function apiAdminAddKid(pin, name, age, groupId, level, missions) {
  ensureSetup();
  if (!parentAccess(pin).isAdmin) throw new Error('Only the admin can add kids');
  name = String(name || '').trim();
  if (!name) throw new Error('Enter a name');
  if (findGirl(name)) throw new Error('This name is already taken — add a last-name initial');
  if (!findGroup(groupId)) throw new Error('Choose a group');
  if (LEVELS.indexOf(level) < 0 && level !== 'nest') level = 'a2';
  var kidPin = randomPin();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var count = readTable('Girls').length;
    appendRow('Girls', { Name: name, Age: Number(age) || '', PIN: kidPin, Level: level, Email: '', Redeemed: 0, Color: COLORS[count % COLORS.length], Group: groupId,
      Missions: String(missions || '').trim().toLowerCase() === 'no' ? 'no' : '' });
  } finally {
    lock.releaseLock();
  }
  audit('admin', 'admin', groupId, 'add kid', name + ' · ' + level);
  var data = apiParent(pin);
  data.created = { type: 'kid', name: name, pin: kidPin, link: groupLink(groupId), group: findGroup(groupId).Name };
  return data;
}

// The default reminder hour (Asia/Jerusalem), for kids whose parents did not pick one (Safety.js). The evening last call is
// gone (2026-11-01, no pressure on kids): lastCallHour is ignored, old copies of the app still send it.
function apiAdminSettings(pin, reminderHour) {
  ensureSetup();
  if (!parentAccess(pin).isAdmin) throw new Error('Only the admin can change settings');
  var r = Number(reminderHour);
  if (!(r >= 0 && r <= 23)) throw new Error('Choose a reminder hour');
  setSetting('ReminderHour', String(r));
  setSetting('LastCallHour', '');
  audit('admin', 'admin', '', 'reminder hours', 'default ' + r + ':00');
  return apiParent(pin);
}

// The admin sets a family's parents' code (6 digits). A code opens its own family only, so it need not be unique and is
// never compared with another family's or the admin's (no "taken" answer to learn codes from). Old sessions end with it.
function apiAdminParentPin(pin, groupId, newPin) {
  ensureSetup();
  if (!parentAccess(pin, { typed: true }).isAdmin) throw new Error('Only the admin can change settings');
  newPin = String(newPin || '').trim();
  if (!/^\d{6}$/.test(newPin)) throw new Error('A parents code is 6 digits');
  var gs = groups(), g = gs.filter(function (x) { return String(x.Id) === String(groupId); })[0];
  if (!g) throw new Error('Unknown family');
  invalidate('Groups');
  var sh = sheet('Groups'), values = sh.getDataRange().getValues(), col = values[0].indexOf('ParentPIN');
  for (var i = 1; i < values.length; i++) if (String(values[i][0]) === String(g.Id)) sh.getRange(i + 1, col + 1).setValue(newPin);
  invalidate('Groups');
  audit('admin', 'admin', String(g.Id), 'parents code', g.Name);
  return { ok: true };
}

// ---------- Dashboard ----------

// A kid's first day = her first assignment (the level test). New kids start today.
function kidStart(kid) {
  var dates = kidRows('Assignments', kid.Name).map(function (a) { return a.Date; }).sort();
  return dates.length ? dates[0] : today();
}

// New kids (nothing logged yet) do the level test before anything else: no daily tasks and no
// games until it is logged. Returns the pending test ({date, title, url}) or null.
function pendingLevelTest(kid) {
  if ((kidRows('Log', kid.Name).length > 0)) return null;
  var start = kidStart(kid);
  var a = ensureAssignments(kid, [start])[start];
  return a && a.section === 'level' ? { date: start, title: a.title, url: a.url } : null;
}

// Today's task for reminders: the pending level test, otherwise today's assignment.
function todayTask(kid) {
  var lt = pendingLevelTest(kid);
  if (lt) return { section: 'level', level: '', title: lt.title, url: lt.url };
  var t = today();
  return ensureAssignments(kid, [t])[t];
}

function buildDashboard(kid) {
  var t = today();
  var pending = pendingLevelTest(kid);
  var start = kidStart(kid);
  var dates = weekDates(t);
  var active = pending ? [] : dates.filter(function (d) { return d >= start && d <= t; });
  var assigned = ensureAssignments(kid, active);
  var logs = kidRows('Log', kid.Name);
  var byDate = {};
  // A Nest day can have more lessons (one more lesson): the day shows its own, the first one.
  logs.forEach(function (l) { if (!byDate[l.Date] || l.Section !== 'nest') byDate[l.Date] = l; });
  var missions = !pending && missionsOn(kid), nest = isNest(kid);

  var week = dates.map(function (d) {
    var wd = parseDate(d).getDay();
    var item = { date: d, day: DAY_NAMES[wd], isToday: d === t, isFuture: d > t,
      beforeStart: d < start || (!!pending && d !== pending.date) };
    var sec = assigned[d] ? assigned[d].section : sectionFor(d);
    item.section = sec;
    item.label = SECTIONS[sec].label;
    if (assigned[d]) {
      item.title = assigned[d].title;
      item.url = assigned[d].url;
      item.level = LEVEL_LABEL[assigned[d].level] || '';
      item.mission = missionView(kid, assigned[d], missions);
    }
    var l = byDate[d];
    if (l) {
      item.done = true;
      item.correct = l.Correct; item.total = l.Total; item.percent = l.Percent; item.points = l.Points;
      if (l.Mission) item.seconds = Number(l.Seconds) || null;
      item.late = l.DoneOn !== l.Date;
      if (sec === 'level') item.levelResult = LEVEL_LABEL[l.Level] || '';
    }
    return item;
  });

  var earned = totalPoints(logs, start);
  var redeemed = Number(kid.Redeemed) || 0;
  var owned = ownedItems(kid.Name), shield = !!owned['streak-shield'], bridged = comebackDays(kid.Name),
    run = streakInfo(logs, t, shield, bridged), come = pending || nest ? null : comebackInfo(kid, t, logs, shield, run);
  // The third practice has just brought an old streak back.
  if (come && come.back) run = streakInfo(logs, t, shield, comebackDays(kid.Name));
  if (come && come.back) come.days = run.days;
  var balance = earned - redeemed;
  var rewards = rewardsFor(groupOf(kid));
  var next = rewards.filter(function (r) { return r.points > balance; })[0] || null;

  return {
    // inApp: the level test is played in the app (Pilot.js); kids on the old link keep test-english.com's test.
    girl: { name: kid.Name, level: kid.Level, levelLabel: LEVEL_LABEL[kid.Level] || kid.Level, color: kid.Color, inApp: missionsOn(kid), age: Number(kid.Age) || null,
      he: kidHebrew(kid), heSet: String(kid.Hebrew || '') },
    today: t,
    week: week,
    stats: {
      earned: earned, redeemed: redeemed, balance: balance,
      streak: run.days, shield: shield, saved: run.saved,
      weekDone: week.filter(function (d) { return d.done; }).length,
      weekTotal: week.filter(function (d) { return !d.beforeStart; }).length,
      avg: avgPercent(logs),
      total: logs.length
    },
    rewards: rewards,
    nextReward: next,
    levelTest: pending,
    journey: pending || nest ? null : journeyInfo(kid, t),
    nest: nest ? nestInfo(kid, t, assigned, logs) : null,
    pet: petInfo(kid),
    placement: placementInfo(kid),
    games: gameStats(kid, t, owned['word-saver']),
    chat: pending || nest ? null : chatInfo(kid, t),
    fun: pending || nest ? null : funInfo(kid, t),
    comeback: come,
    world: pending || nest ? null : worldInfo(kid, t),
    // The parents' switches (Safety.js): speech recognition allowed, and the hour of her reminder (0 = none).
    mic: kidMicOn(kid), remind: kidRemindHour(kid),
    writing: pending || nest ? null : writingInfo(kid),
    coins: coinsOf(kid).balance,
    upgrades: upgradesOf(owned),
    polish: polishInfo(kid),
    shop: { open: !nest && shopOpenFor(kid, t), opens: shopOpens(), season: shopSeason(t) },
    push: { key: vapidPublicKey(), devices: kidRows('Push', kid.Name).length },
    word: wordOfDay(t)
  };
}

function totalPoints(logs, start) {
  var sum = 0;
  var weeks = {};
  logs.forEach(function (l) {
    sum += Number(l.Points) || 0;
    var ws = weekStart(l.Date);
    (weeks[ws] = weeks[ws] || {})[l.Date] = true;
  });
  // Full-week bonus: every day of the week (from the kid's first day) done.
  Object.keys(weeks).forEach(function (ws) {
    var expected = weekDates(ws).filter(function (d) { return d >= start; });
    if (expected.every(function (d) { return weeks[ws][d]; })) sum += WEEK_BONUS;
  });
  return sum;
}

function streak(logs, t, shield) { return streakInfo(logs, t, shield).days; }

// Days in a row with a task done (today does not break it until the day is over). With the Streak Shield
// (Shop.js), one missed day per week (Sun-Sat) between two practiced days is saved: it keeps the streak alive
// but does not add to it. saved = the saved days of this week.
// bridged: days a comeback quest closed (src/Fun.js): they keep the streak alive too, and do not add to it.
function streakInfo(logs, t, shield, bridged) {
  bridged = bridged || {};
  var doneDays = {}, used = {}, saved = [];
  logs.forEach(function (l) { doneDays[l.DoneOn] = true; });
  var d = doneDays[t] ? t : addDays(t, -1);
  var n = 0;
  for (;;) {
    if (doneDays[d]) { n++; d = addDays(d, -1); continue; }
    if (bridged[d]) { d = addDays(d, -1); continue; }
    var prev = addDays(d, -1), ws = weekStart(d);
    if (!shield || used[ws] || !doneDays[prev]) break;
    used[ws] = true;
    if (ws === weekStart(t)) saved.push(d);
    d = prev;
  }
  // from: the first day of the run (the next day, when there is none).
  return { days: n, saved: saved, from: addDays(d, 1) };
}

function avgPercent(logs) {
  var s = logs.filter(function (l) { return l.Percent !== '' && l.Percent !== null && l.Section !== 'level'; });
  if (!s.length) return null;
  return Math.round(s.reduce(function (a, l) { return a + Number(l.Percent); }, 0) / s.length);
}

function wordOfDay(d) {
  var i = Math.abs(daysBetween(START_DATE, d)) % WORDS.length;
  return { word: WORDS[i][0], meaning: WORDS[i][1] };
}

// ---------- Assignments ----------

function sectionFor(d) {
  var wd = parseDate(d).getDay();
  var s = ROTATION[wd];
  if (s === 'FRIDAY') {
    var wi = Math.round(daysBetween(weekStart(START_DATE), weekStart(d)) / 7);
    s = wi % 2 === 0 ? 'use-of-english' : 'writing';
  }
  return s;
}

// Returns {date: assignment} for the requested dates, creating missing ones.
// A kid's very first assignment is always the level test.
function ensureAssignments(kid, dates) {
  var out = {};
  var used = {};
  var collect = function (rows) {
    rows.forEach(function (a) {
      if (a.Girl !== kid.Name) return;
      used[a.URL] = true;
      out[a.Date] = { section: a.Section, level: a.Level, title: a.Title, url: a.URL };
    });
  };
  collect(readTable('Assignments'));
  var missing = dates.filter(function (d) { return !out[d]; }).sort();
  if (!missing.length) return out;

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    collect(readTableUncached('Assignments'));
    missing = missing.filter(function (d) { return !out[d]; });
    var first = Object.keys(out).length === 0, missions = missionsOn(kid);
    missing.forEach(function (d, i) {
      // A Nest kid (ages 2 to 7) gets the next unit of Chacho's Nest and never the level test.
      var a = isNest(kid) ? nestNext(kid) : first && i === 0 ? LEVEL_TEST : nextExercise(sectionFor(d), kid.Level, used, missions);
      used[a.url] = true;
      out[d] = a;
      appendRow('Assignments', { Girl: kid.Name, Date: d, Section: a.section, Level: a.level, Title: a.title, URL: a.url });
    });
  } finally {
    lock.releaseLock();
  }
  return out;
}

// missions: Today's Mission is on for the kid, so a topic of her level that has a mission comes first
// (Missions.js); without one left, the usual next topic (a link).
function nextExercise(section, level, used, missions) {
  var byLevel = CATALOG[section];
  var start = Math.max(0, LEVELS.indexOf(level));
  if (missions) {
    // A writing day gives the next Writer's Desk mission of her level; when they run out (and for C1, which has no Use of
    // English), a Use of English (or a grammar) mission that day instead of a link out of the app.
    var tries = section === 'writing' || section === 'use-of-english' ? [section, 'use-of-english', 'grammar'] : [section];
    for (var s = 0; s < tries.length; s++) {
      var own = (CATALOG[tries[s]] || {})[LEVELS[start]] || [];
      for (var k = 0; k < own.length; k++) {
        if (!used[own[k].u] && missionOf(own[k].u)) return { section: tries[s], level: LEVELS[start], title: own[k].t, url: own[k].u };
      }
    }
  }
  for (var i = start; i < LEVELS.length; i++) {
    var list = byLevel[LEVELS[i]] || [];
    for (var j = 0; j < list.length; j++) {
      if (!used[list[j].u]) return { section: section, level: LEVELS[i], title: list[j].t, url: list[j].u };
    }
  }
  // Everything done: repeat from the kid's level.
  var lv = byLevel[LEVELS[start]] ? LEVELS[start] : Object.keys(byLevel)[0];
  var pick = byLevel[lv][Math.floor(Math.random() * byLevel[lv].length)];
  return { section: section, level: lv, title: pick.t, url: pick.u };
}

// ---------- Reminders (time-driven triggers) ----------

// Runs every hour (Apps Script) or once in each hour (Cloudflare, platformTick): the kids whose reminder hour it is.
function dailyReminder(hour) {
  var h = typeof hour === 'number' ? hour : Number(Utilities.formatDate(new Date(), TZ, 'H'));
  try { kidReminders(h); } catch (e) { console.error(e); }
  var t = today();
  var logs = readTable('Log');
  readTable('Girls').forEach(function (k) {
    if (!k.Email || kidRemindHour(k) !== h) return;
    var done = logs.some(function (l) { return l.Girl === k.Name && l.Date === t; });
    if (done) return;
    var a = todayTask(k);
    MailApp.sendEmail({
      to: k.Email,
      subject: k.Name + ', Chacho saved today\'s English for you',
      htmlBody: '<p>Hi ' + k.Name + ',</p><p>Today: <b>' + SECTIONS[a.section].label + '</b> — ' + a.title + '</p>' +
        '<p><a href="' + groupLink(groupOf(k)) + '">Open English with Chacho</a> whenever you are ready.</p>'
    });
  });
}

// Fridays: the owner gets every group; each group with an Email gets its own summary.
function weeklySummary() {
  var data = parentData(groups(), true, 'admin');
  var owner = Session.getEffectiveUser().getEmail();
  if (owner) {
    MailApp.sendEmail({ to: owner, subject: 'English with Chacho — weekly summary ' + data.today, htmlBody: data.groups.map(summaryHtml).join('<hr>') });
  }
  // A family gets its email in Hebrew: each kid's sentence of the week (the one in the parents' view) and track.
  data.groups.forEach(function (g) {
    if (g.email) MailApp.sendEmail({ to: g.email, subject: 'מה למדנו השבוע: ' + g.name, htmlBody: learnedEmailHtml(g) });
  });
}

function summaryHtml(g) {
  var rows = g.girls.map(function (d) {
    return '<tr><td><b>' + d.girl.name + '</b></td><td>' + d.stats.weekDone + '/' + d.stats.weekTotal + '</td><td>' +
      (d.stats.avg === null ? '–' : d.stats.avg + '%') + '</td><td>' + d.stats.streak + '</td><td>' + d.stats.balance + '</td><td>' + d.girl.levelLabel +
      (d.journey ? ' · ' + Math.min(d.journey.stations, d.journey.goal) + '/' + d.journey.goal + (d.journey.gate.state === 'open' ? ' (gate open)' : '') : '') + '</td><td>' +
      d.games.weekRounds + (d.games.weekAvg === null ? '' : ' (' + d.games.weekAvg + '%)') + '</td></tr>' +
      '<tr><td colspan="7" dir="rtl" style="text-align:right">' + String(d.learned || '').replace(/[<>&]/g, '') + '</td></tr>';
  }).join('');
  return '<h3>' + g.name + '</h3><table cellpadding="6" border="1" style="border-collapse:collapse"><tr><th>Name</th><th>Week</th><th>Avg</th><th>Streak</th><th>Points</th><th>Level</th><th>Games</th></tr>' +
    rows + '</table><p>Group goal: ' + g.goal.total + ' / ' + g.goal.goal + '</p><p><a href="' + g.link + '">Open English with Chacho</a></p>';
}

function installTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (tr) {
    var f = tr.getHandlerFunction();
    if (f === 'dailyReminder' || f === 'lastCallReminder' || f === 'parentSummary' || f === 'weeklySummary' || f === 'warmCache') ScriptApp.deleteTrigger(tr);
  });
  // Every hour: each kid's reminder comes at the hour her parents chose (Safety.js kidReminders); no evening last call.
  ScriptApp.newTrigger('dailyReminder').timeBased().everyHours(1).create();
  var summary = Number(getSetting('ParentSummaryHour'));
  if (summary) ScriptApp.newTrigger('parentSummary').timeBased().everyDays(1).atHour(summary).inTimezone(TZ).create();
  ScriptApp.newTrigger('weeklySummary').timeBased().onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(12).inTimezone(TZ).create();
  ScriptApp.newTrigger('warmCache').timeBased().everyMinutes(WARM.everyMin).create();
}

// Every 10 minutes during the day: refills the tables the cache lost (after 6 hours, or after a write), so
// the first kid of the morning, or after a quiet hour, does not wait for the sheet. About 2 minutes of the
// 90 minutes of trigger time a day.
var WARM = { everyMin: 10, from: 7, to: 22, tables: ['Girls', 'Groups', 'Settings', 'Rewards', 'Assignments', 'Log', 'Games', 'Review', 'Gates', 'Duels', 'Duos', 'Bonus', 'Push', 'Shop', 'Wardrobe', 'Words', 'Postcards'] };
function warmCache() {
  auditFlush();
  var h = Number(Utilities.formatDate(new Date(), TZ, 'H'));
  if (h < WARM.from || h >= WARM.to) return;
  ensureSetup();
  WARM.tables.forEach(readTable);
}

// ---------- Setup & migrations ----------

function ensureSetup() {
  // A cache flag first: duels poll often, and Script Properties reads have a daily quota.
  var cache = CacheService.getScriptCache();
  if (cache.get('SETUP') === SETUP_VERSION) return;
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('setup') === SETUP_VERSION) { cache.put('SETUP', SETUP_VERSION, 21600); return; }
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (props.getProperty('setup') === SETUP_VERSION) return;
    var ss = SpreadsheetApp.getActive();
    ss.setSpreadsheetTimeZone(TZ);
    Object.keys(HEADERS).forEach(function (name) {
      var sh = ss.getSheetByName(name) || ss.insertSheet(name);
      if (sh.getLastRow() === 0) {
        sh.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]).setFontWeight('bold');
        sh.setFrozenRows(1);
      } else {
        // Add columns introduced by later versions.
        var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
        HEADERS[name].forEach(function (h) {
          if (head.indexOf(h) < 0) {
            head.push(h);
            sh.getRange(1, head.length).setValue(h).setFontWeight('bold');
          }
        });
      }
      sh.getRange('A:Z').setNumberFormat('@');
    });
    var stray = ss.getSheetByName('Sheet1') || ss.getSheetByName('גיליון1');
    if (stray && ss.getSheets().length > 1) ss.deleteSheet(stray);
    clearCache();

    var defaults = { AdminPIN: randomPin(), ReminderHour: '17', LastCallHour: '', ParentSummaryHour: '21', FamilyGoal: '1500', FamilyReward: 'Family pizza & movie night out', AppUrl: '', PublicUrl: PUBLIC_URL, PilotFrom: today(), ShopOpens: SHOP.opens, ShopEarly: '',
      InviteCode: randomId(), InviteOpen: 'no', TeacherCode: newTeacherCode() };
    Object.keys(defaults).forEach(function (k) { if (getSetting(k) === null) setSetting(k, defaults[k]); });
    if (getSetting('AppUrl') !== APP_URL) setSetting('AppUrl', APP_URL);
    // v18: the front end moved from GitHub Pages to its own address (the old one shows a "new home" screen).
    if (/github\.io/.test(String(getSetting('PublicUrl') || ''))) setSetting('PublicUrl', PUBLIC_URL);
    // v30: the merge of the night review (v25 to v29) and the Nest's Hebrew guidance (coco-voice's own v24, Girls.NestHebrew):
    // both changed Girls, so a sheet on either side runs the setup once more; the columns above and the steps below are idempotent.
    // v24: feedback is deleted and exported by the family id (Safety.js); the evening "last call" is gone (no pressure on kids).
    migrateFeedbackWho();
    setSetting('LastCallHour', '');
    // v15: Today's Mission is every kid's daily task (Girls.Missions = no keeps the old link), so the pilot setting goes.
    var st = sheet('Settings'), sv = st.getDataRange().getValues();
    for (var si = sv.length - 1; si >= 1; si--) if (sv[si][0] === 'MissionPilot') st.deleteRow(si + 1);
    invalidate('Settings');

    // v3: groups. The existing family becomes the first (default) group.
    if (readTableUncached('Groups').length === 0) {
      appendRow('Groups', { Id: 'family', Name: 'Family', ParentPIN: '', Goal: getSetting('FamilyGoal') || 1500, GoalReward: getSetting('FamilyReward') || '', Email: '' });
    }
    var firstId = String(readTableUncached('Groups')[0].Id);
    var gs = sheet('Girls');
    if (readTableUncached('Girls').length === 0) {
      [['Ziv', 15, 'b1', '#7b7ff7'], ['Ron', 14, 'b1', '#3cc7b6'], ['Aviv', 12, 'a2', '#f6a04d']].forEach(function (r) {
        appendRow('Girls', { Name: r[0], Age: r[1], PIN: randomPin(), Level: r[2], Redeemed: 0, Color: r[3], Group: firstId });
      });
    } else {
      var values = gs.getDataRange().getValues();
      var col = values[0].indexOf('Group');
      for (var i = 1; i < values.length; i++) {
        if (values[i].join('') !== '' && !String(values[i][col]).trim()) gs.getRange(i + 1, col + 1).setValue(firstId);
      }
    }
    if (readTableUncached('Rewards').length === 0) {
      [[60, 'Choose the Friday dessert'], [120, '30 extra minutes of screen time'], [200, 'Skip one chore of your choice'],
       [300, 'Ice cream / coffee date with Dad'], [450, 'Pick the family movie night + snacks'], [650, '₪75 gift card'],
       [1000, 'Outing of your choice — escape room, bowling…']].forEach(function (r) {
        appendRow('Rewards', { Points: r[0], Reward: r[1] });
      });
    }

    clearCache();
    installTriggers();
    props.setProperty('setup', SETUP_VERSION);
    cache.put('SETUP', SETUP_VERSION, 21600);
  } finally {
    lock.releaseLock();
  }
}

// ---------- Sheet helpers ----------

function sheet(name) { return SpreadsheetApp.getActive().getSheetByName(name); }

// Two cache levels: TABLES lives for one request; CacheService survives across requests
// (sheet reads cost 0.3-1s each). Every table stays 6 hours, the most CacheService keeps: each write and
// each manual edit (onEdit) clears it, and the warmCache trigger refills it during the day.
var TABLES = {};
var CACHE_SEC = 21600;
var CHUNK = 30000;

function readTable(name) {
  if (!TABLES[name]) TABLES[name] = cacheGet(name) || cacheFill(name);
  return TABLES[name];
}

// A read from the sheet goes into the cache only if no write happened while it was being read; a
// copy from before a write would otherwise stay for hours. invalidate() moves the version stamp.
function cacheFill(name) {
  var c = CacheService.getScriptCache(), v0 = null;
  try { v0 = c.get('V:' + name); } catch (e) {}
  var rows = readTableUncached(name);
  cachePut(name, rows);
  try { if (c.get('V:' + name) !== v0) c.remove('T:' + name); } catch (e) {}
  return rows;
}

function cacheGet(name) {
  try {
    var c = CacheService.getScriptCache();
    var n = Number(c.get('T:' + name));
    if (!n) return null;
    var keys = [];
    for (var i = 0; i < n; i++) keys.push('T:' + name + ':' + i);
    var parts = c.getAll(keys), s = '';
    for (var k = 0; k < keys.length; k++) {
      if (parts[keys[k]] === undefined) return null;
      s += parts[keys[k]];
    }
    return JSON.parse(s);
  } catch (e) {
    return null;
  }
}

function cachePut(name, rows) {
  try {
    var s = JSON.stringify(rows), obj = {}, n = Math.max(1, Math.ceil(s.length / CHUNK));
    for (var i = 0; i < n; i++) obj['T:' + name + ':' + i] = s.substr(i * CHUNK, CHUNK);
    obj['T:' + name] = String(n);
    CacheService.getScriptCache().putAll(obj, CACHE_SEC);
  } catch (e) {}
  return rows;
}

function invalidate(name) {
  delete TABLES[name];
  try {
    var c = CacheService.getScriptCache();
    c.put('V:' + name, Date.now() + ':' + Math.random(), CACHE_SEC);
    c.remove('T:' + name);
  } catch (e) {}
}

function clearCache() {
  TABLES = {};
  try { CacheService.getScriptCache().removeAll(Object.keys(HEADERS).map(function (n) { return 'T:' + n; })); } catch (e) {}
}

// Simple trigger: any manual edit in the spreadsheet (PIN, level, rewards...) drops the cache.
function onEdit(e) {
  clearCache();
  auditSheetEdit(e);
}

// One kid's rows of a table (its Girl column). On Cloudflare they come from an index (platform/overrides.js); here a filter.
function kidRows(table, name) { return readTable(table).filter(function (r) { return r.Girl === name; }); }
function kidRowsFresh(table, name) { return readTableUncached(table).filter(function (r) { return r.Girl === name; }); }

function readTableUncached(name) {
  var sh = sheet(name);
  if (!sh || sh.getLastRow() < 2) return [];
  var values = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var head = values[0];
  return values.slice(1).filter(function (r) { return r.join('') !== ''; }).map(function (r) {
    var o = {};
    head.forEach(function (h, i) { if (h) o[h] = r[i] instanceof Date && h !== 'Timestamp' ? fmt(r[i]) : r[i]; });
    ['Name', 'Group', 'Id'].forEach(function (k) { if (o[k] !== undefined) o[k] = String(o[k]).trim(); });
    if (o.Level !== undefined) o.Level = String(o.Level).trim().toLowerCase().replace('b1+', 'b1-b2');
    return o;
  });
}

// Writes by header name, so it works whatever the column order in the sheet is.
function appendRow(name, obj) {
  var sh = sheet(name);
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  sh.appendRow(head.map(function (h) { return obj[h] === undefined ? '' : obj[h]; }));
  invalidate(name);
}

function findGirl(name) {
  return readTable('Girls').filter(function (g) { return g.Name.toLowerCase() === String(name).toLowerCase(); })[0];
}

function setGirlField(name, field, value) {
  var fields = {};
  fields[field] = value;
  setGirlFields(name, fields);
}

function setGirlFields(name, fields) {
  invalidate('Girls');
  var sh = sheet('Girls');
  var values = sh.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim() !== name) continue;
    Object.keys(fields).forEach(function (f) {
      var col = values[0].indexOf(f);
      if (col >= 0) sh.getRange(i + 1, col + 1).setValue(fields[f]);
    });
  }
  invalidate('Girls');
}

// Moves a kid's assignment to another date (used for a level test done after the day it was given).
function moveAssignment(name, from, to) {
  invalidate('Assignments');
  var sh = sheet('Assignments');
  var values = sh.getDataRange().getValues();
  var head = values[0], g = head.indexOf('Girl'), d = head.indexOf('Date');
  for (var i = 1; i < values.length; i++) {
    var date = values[i][d] instanceof Date ? fmt(values[i][d]) : String(values[i][d]);
    if (String(values[i][g]).trim() === name && date === from) { sh.getRange(i + 1, d + 1).setValue(to); invalidate('Assignments'); return; }
  }
}

// Removes a kid's assignments except the one on keepDate.
function dropAssignmentsExcept(name, keepDate) {
  invalidate('Assignments');
  var sh = sheet('Assignments');
  var values = sh.getDataRange().getValues();
  var head = values[0], g = head.indexOf('Girl'), d = head.indexOf('Date');
  for (var i = values.length - 1; i >= 1; i--) {
    var date = values[i][d] instanceof Date ? fmt(values[i][d]) : String(values[i][d]);
    if (String(values[i][g]).trim() === name && date !== keepDate) sh.deleteRow(i + 1);
  }
  invalidate('Assignments');
}

// Updates the row whose keyField equals key (by header name), or appends one.
function upsertRow(name, keyField, key, fields) {
  invalidate(name);
  var sh = sheet(name);
  var values = sh.getDataRange().getValues();
  var head = values[0], k = head.indexOf(keyField);
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][k]).trim() !== key) continue;
    Object.keys(fields).forEach(function (f) {
      var col = head.indexOf(f);
      if (col >= 0) sh.getRange(i + 1, col + 1).setValue(fields[f]);
    });
    invalidate(name);
    return;
  }
  var obj = {};
  obj[keyField] = key;
  Object.keys(fields).forEach(function (f) { obj[f] = fields[f]; });
  appendRow(name, obj);
}

function getSetting(key) {
  var rows = readTable('Settings').filter(function (r) { return r.Key === key; });
  return rows.length ? String(rows[0].Value) : null;
}

function setSetting(key, value) {
  invalidate('Settings');
  var sh = sheet('Settings');
  var values = sh.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (values[i][0] === key) { sh.getRange(i + 1, 2).setValue(value); invalidate('Settings'); return; }
  }
  sh.appendRow([key, value]);
  invalidate('Settings');
}

// A name nobody has is checked against the caller's address only (Auth.js checkPin): nothing is written for it.
function auth(name, pin) {
  ensureSetup();
  var g = findGirl(name);
  checkPin('girl:' + String(name).toLowerCase(), !!g && sameSecret(g.PIN, pin), LOCK.name, !g);
  duelSeen(g.Name);
  return g;
}


// ---------- Date helpers (yyyy-MM-dd strings, Asia/Jerusalem) ----------

function fmt(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function today() { return fmt(new Date()); }
function parseDate(s) { var p = s.split('-'); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12); }
function addDays(s, n) { var d = parseDate(s); d.setDate(d.getDate() + n); return fmt(d); }
function daysBetween(a, b) { return Math.round((parseDate(b) - parseDate(a)) / 86400000); }
function weekStart(s) { return addDays(s, -parseDate(s).getDay()); }
function weekDates(s) { var ws = weekStart(s), out = []; for (var i = 0; i < 7; i++) out.push(addDays(ws, i)); return out; }
