// Local simulation of Code.js with in-memory Sheets mocks.
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const toSigned = buf => Array.from(buf).map(b => (b > 127 ? b - 256 : b));
const pushLog = [];
const trigLog = [];
// A clock the tests can move forward: Date.now() and new Date() inside the scripts add clockShift ms.
const RealDate = Date;
let clockShift = 0;
class SimDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + clockShift); } static now() { return RealDate.now() + clockShift; } }
let pushStatus = () => 201;
let sheets = {};
function mkSheet(name){ const rows = []; return sheets[name] = {
  name, rows, getName: () => name,
  getLastRow: () => rows.length, getLastColumn: () => Math.max(0, ...rows.map(r => r.length)),
  getRange(a, b, nr, nc){ if (typeof a === 'string') return { setNumberFormat(){ return this; } };
    return { setValues(v){ v.forEach((r,i)=>{ rows[a-1+i] = rows[a-1+i]||[]; r.forEach((x,j)=> rows[a-1+i][b-1+j]=x); }); return this; },
      clearContent(){ for (let i = a - 1; i < a - 1 + nr && i < rows.length; i++) for (let j = 0; j < (nc || 0); j++) rows[i][b - 1 + j] = ''; return this; },
      setFontWeight(){ return this; }, setValue(x){ rows[a-1] = rows[a-1] || []; rows[a-1][b-1] = x; return this; },
      getValues(){ const w = Math.max(...rows.map(r=>r.length)); return rows.slice(a-1, a-1+nr).map(r => Array.from({length: nc||w}, (_,j)=> r[b-1+j] ?? '')); } }; },
  getDataRange(){ return this.getRange(1, 1, rows.length, this.getLastColumn()); },
  appendRow(r){ rows.push(r.slice()); }, deleteRow(i){ rows.splice(i - 1, 1); }, setFrozenRows(){} }; }
const cacheStore = {};
const cacheMock = {
  get: k => (k in cacheStore ? cacheStore[k] : null),
  getAll: ks => Object.fromEntries(ks.filter(k => k in cacheStore).map(k => [k, cacheStore[k]])),
  putAll: o => Object.assign(cacheStore, o),
  put: (k, v) => { cacheStore[k] = v; },
  remove: k => { delete cacheStore[k]; },
  removeAll: ks => ks.forEach(k => delete cacheStore[k]),
};
const ctx = {
  console, Math, JSON, Date: SimDate, Number, String, Object, Array, BigInt, parseInt,
  UrlFetchApp: { fetchAll: reqs => reqs.map(o => { pushLog.push({ url: o.url, auth: o.headers.Authorization }); const c = pushStatus(o.url); return { getResponseCode: () => c }; }) },
  SpreadsheetApp: { getActive: () => ({ getSheetByName: n => sheets[n] || null, insertSheet: mkSheet, getSheets: () => Object.values(sheets),
    deleteSheet(){}, setSpreadsheetTimeZone(){}, getUrl: () => 'SHEET' }) },
  Utilities: { formatDate: d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(d),
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, getUuid: () => crypto.randomUUID(),
    computeDigest: (alg, str) => toSigned(crypto.createHash('sha256').update(str, 'utf8').digest()),
    computeHmacSha256Signature: (value, key) => toSigned(crypto.createHmac('sha256', key).update(value, 'utf8').digest()),
    base64EncodeWebSafe: v => (typeof v === 'string' ? Buffer.from(v, 'utf8') : Buffer.from(v.map(b => b & 255))).toString('base64').replace(/\+/g, '-').replace(/\//g, '_') },
  LockService: { getScriptLock: () => ({ waitLock(){}, tryLock(){ return true; }, releaseLock(){} }) },
  PropertiesService: { getScriptProperties: () => ({ p: {}, getProperty(k){ return this.p[k] || null; }, setProperty(k,v){ this.p[k]=v; }, setProperties(o){ Object.assign(this.p, o); }, getProperties(){ return Object.assign({}, this.p); }, deleteProperty(k){ delete this.p[k]; } }) },
  ScriptApp: { getProjectTriggers: () => [], newTrigger: n => { trigLog.push(n); const t = { timeBased: () => t, everyDays: () => t, everyMinutes: () => t, everyHours: () => t, atHour: () => t, inTimezone: () => t, onWeekDay: () => t, create: () => t }; return t; },
    WeekDay: {}, getService: () => ({ getUrl: () => 'APPURL' }) },
  CacheService: { getScriptCache: () => cacheMock },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType() { return this; }, getContent: () => t }) },
  MailApp: { sendEmail: m => console.log('MAIL', m.to, m.subject) },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'dad@x' }) },
};
const props = ctx.PropertiesService.getScriptProperties(); ctx.PropertiesService.getScriptProperties = () => props;
// SIM_PLATFORM=1: the same scenarios on the Cloudflare platform layer (platform/gas.js on node:sqlite, platform/overrides.js),
// the sources in strict mode and the shared table rows frozen, then a reload from the database must give the same sheets.
const PLATFORM_MODE = !!process.env.SIM_PLATFORM;
let G = null, simDb = null;
if (PLATFORM_MODE) {
  const { createGas, sqliteStore } = require('../platform/gas.js');
  const { DatabaseSync } = require('node:sqlite');
  simDb = new DatabaseSync(':memory:');
  const sql = (q, ...p) => { const st = simDb.prepare(q); return /^\s*select/i.test(q) ? st.all(...p) : (st.run(...p), []); };
  G = createGas({ store: sqliteStore(sql), crypto, cacheObject: cacheStore, ownerEmail: 'dad@x' });
  Object.assign(ctx, { SpreadsheetApp: G.services.SpreadsheetApp, CacheService: G.services.CacheService, LockService: G.services.LockService,
    PropertiesService: G.services.PropertiesService, Utilities: G.services.Utilities,
    PLATFORM: { freeze: true, asyncPush: false, outbox: G.outbox } });
  sheets = G.sheets;
  ctx.__sqlStore = sql;
}
vm.createContext(ctx);
const strict = PLATFORM_MODE ? '"use strict";' : '';
for (const f of ['Catalog.js', 'Code.js', 'Auth.js', 'Push.js', 'Duels.js', 'Duos.js', 'Shop.js', 'MissionIndex.js', 'Missions.js', 'Pilot.js', 'Chat.js', 'Audit.js', 'Nest.js', 'NestIndex.js', 'Learned.js', 'Relay.js', 'Admin.js', 'Privacy.js', 'Safety.js', 'Ops.js', 'Fun.js', 'World.js']) if (f !== 'NestIndex.js' || fs.existsSync('src/' + f)) vm.runInContext(strict + fs.readFileSync('src/' + f, 'utf8'), ctx, { filename: f });
if (PLATFORM_MODE) vm.runInContext(fs.readFileSync('platform/overrides.js', 'utf8'), ctx, { filename: 'overrides.js' });
// Each call is a fresh request: per-request table memo resets, CacheService persists.
// The scenarios send many invites in one real hour: the hourly limit on invites (Safety.js contactLimit) is reset before
// each call, except in the test of the limit itself (keepLimits).
let keepLimits = false;
const run = s => {
  if (typeof ctx.TABLES === 'object') vm.runInContext('TABLES = {}', ctx);
  if (!keepLimits) Object.keys(cacheStore).filter(k => k.startsWith('RL:')).forEach(k => delete cacheStore[k]);
  if (!PLATFORM_MODE) return vm.runInContext(s, ctx);
  G.markAll();   // the scenarios edit sheet rows directly between calls
  try { return vm.runInContext(s, ctx); } finally { G.flush(); }
};
// A parent's credential (src/Auth.js): the family and its code. famCred('5566') finds the family by its code in the sheet
// (no family has it: 'g:nope:<code>'); scripts call it as __fc('5566'). setCode puts a known code on a family made by apiJoin.
const famCred = code => { const h = sheets.Groups.rows[0], r = sheets.Groups.rows.find(x => String(x[h.indexOf('ParentPIN')]) === String(code)); return 'g:' + (r ? r[h.indexOf('Id')] : 'nope') + ':' + code; };
const setCode = (gid, code) => { const h = sheets.Groups.rows[0]; sheets.Groups.rows.find(x => String(x[h.indexOf('Id')]) === String(gid))[h.indexOf('ParentPIN')] = code; run("invalidate('Groups')"); };
ctx.__fc = famCred;
let day = '2026-10-08';
run('today = function(){ return __day; }'); ctx.__day = day;
const pins = { Ziv: '4821', Ron: '7356', Aviv: '2694' };
console.log(run('JSON.stringify(apiPublic())').slice(0, 200));
// setup generates random PINs; pin them for the test
sheets.Girls.rows.slice(1).forEach(r => { r[2] = pins[r[0]]; });
sheets.Settings.rows.forEach(r => { if (r[0] === 'AdminPIN') r[1] = '1234'; });
run('clearCache()');
let d = run(`apiDashboard('Aviv','2694')`);
console.log('Thu:', d.week.map(w => w.day + ':' + w.section + (w.title ? '[' + w.title.slice(0,20) + ']' : '')).join(' | '));
d = run(`apiSubmit('Aviv','2694','2026-10-08','','','a2')`); console.log('earned', d.justEarned, d.stats);
run(`apiSubmit('Ziv','4821','2026-10-08','','','b2')`);
try { run(`apiSubmit('Aviv','2694','2026-10-08','','','a2')`); } catch(e){ console.log('dup ok:', e.message); }
try { run(`apiDashboard('Aviv','1111')`); } catch(e){ console.log('pin ok:', e.message); }
for (let i = 0; i < 9; i++) { try { run(`apiDashboard('Ron','0000')`); } catch(e){ if (i === 8) console.log('lockout:', e.message); } }
try { run(`apiDashboard('Ron','7356')`); } catch(e){ console.log('locked even with right pin:', e.message); }
Object.keys(cacheStore).filter(k => k.startsWith('F:')).forEach(k => delete cacheStore[k]);
console.log('doPost:', run(`doPost({postData:{contents:JSON.stringify({fn:'apiDashboard',args:['Aviv','2694']})}}).getContent()`).slice(0, 80));
console.log('doPost bad:', run(`doPost({postData:{contents:JSON.stringify({fn:'installTriggers',args:[]})}}).getContent()`));
// simulate days
const days = ['2026-10-09','2026-10-10','2026-10-11','2026-10-12','2026-10-13','2026-10-14','2026-10-15','2026-10-16','2026-10-17','2026-10-18'];
for (const x of days) { ctx.__day = x;
  for (const g of ['Aviv','Ziv']) { if (g === 'Ziv' && x === '2026-10-12') continue;
    run(`apiSubmit('${g}','${pins[g]}','${x}',${Math.floor(Math.random()*4)+7},10,null)`); } }
ctx.__day = '2026-10-18';
d = run(`apiDashboard('Ziv','4821')`);
console.log('Ziv level', d.girl.levelLabel, d.stats, '\n', d.week.map(w => w.day + ':' + w.label + ':' + (w.title||'') + ':' + (w.done?w.percent:'-')).join('\n '));
d = run(`apiDashboard('Aviv','2694')`); console.log('Aviv', d.stats, d.nextReward);
// catch-up of Ziv's missed Monday 12 is last week -> should fail
try { run(`apiSubmit('Ziv','4821','2026-10-12',5,10,null)`); } catch(e){ console.log('old week ok:', e.message); }
const p = run(`apiParent('1234')`); console.log('family', p.groups[0].goal, p.groups[0].girls.map(g => g.girl.name + ' hist ' + JSON.stringify(g.history)).join('\n'));
run('dailyReminder()'); run('weeklySummary()');
console.log('Ron untouched dash:', run(`apiDashboard('Ron','7356')`).week.filter(w=>!w.isFuture).length);
const keys = sheets.Assignments.rows.slice(1).map(r => r[0] + '|' + r[1]);
console.log('assignments', keys.length, 'duplicates', keys.length - new Set(keys).size);

// ---- groups ----
ctx.__day = '2026-10-14';
let P = run(`apiParent('1234')`);
console.log('admin groups:', P.isAdmin, P.groups.map(g => g.name + ':' + g.girls.length + ':' + g.link).join(' '));
P = run(`apiAdminAddGroup('1234', 'Cohen family', 'cohen@x')`);
const gid = P.created.link.split('g=')[1];
console.log('created group:', P.created.name, 'pin', P.created.pin.length, 'link', P.created.link);
try { run(`apiAdminAddGroup('1234', 'cohen FAMILY', '')`); } catch (e) { console.log('dup group ok:', e.message); }
P = run(`apiAdminAddKid('1234', 'Noa', '13', '${gid}', 'b1')`);
console.log('created kid:', P.created.name, 'in', P.created.group, 'pin len', P.created.pin.length);
try { run(`apiAdminAddKid('1234', 'aviv', '9', '${gid}', 'a1')`); } catch (e) { console.log('dup kid ok:', e.message); }
try { run(`apiAdminAddKid('${P.created.pin}', 'X', '9', '${gid}', 'a1')`); } catch (e) { console.log('non-admin add ok:', e.message); }
const noaPin = P.created.pin;
let D = run(`apiDashboard('Noa', '${noaPin}')`);
console.log('Noa week:', D.week.map(w => w.day + (w.beforeStart ? '(pre)' : '') + ':' + w.section).join(' '), '| total', D.stats.weekTotal, '| rewards', D.rewards.length);
ctx.__day = '2026-10-15';
D = run(`apiDashboard('Noa', '${noaPin}')`);
console.log('Noa next day:', D.week.filter(w => !w.beforeStart && !w.isFuture).map(w => w.day + ':' + w.section + ':' + w.level).join(' '));
const gp = run(`apiParent('1234')`).groups.find(g => g.id === gid).parentPin;
P = run(`apiParent('${famCred(gp)}')`);
console.log('group parent:', P.isAdmin, P.groups.length, P.groups[0].name, P.groups[0].girls.map(k => k.girl.name), 'pins hidden:', P.groups[0].girls.every(k => k.pin === undefined), 'sheet hidden:', P.sheetUrl === null);
console.log('public group:', JSON.stringify(run(`apiPublic('${gid}')`).girls.map(k => k.name)), 'default:', JSON.stringify(run(`apiPublic('')`).girls.map(k => k.name)));
try { run(`apiPublic('nope')`); } catch (e) { console.log('bad link ok:', e.message); }
console.log('admin sees', run(`apiParent('1234')`).groups.map(g => g.name + ':' + g.girls.length).join(' '));
run('weeklySummary()');

// ---- web push ----
ctx.__day = '2026-10-19';
const dz = run("apiDashboard('Ziv','4821')");
console.log('vapid key length:', dz.push.key.length, 'devices:', dz.push.devices);
let r = run("apiPushSubscribe('Ziv','4821','https://fcm.googleapis.com/fcm/send/abc','Android',true)");
console.log('subscribe:', JSON.stringify(r), 'auth header ok:', /^vapid t=[\w-]+\.[\w-]+\.[\w-]{86}, k=[\w-]{87}$/.test(pushLog[0].auth));
console.log('message for endpoint:', JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/abc')")));
run("apiPushSubscribe('Ziv','4821','https://fcm.googleapis.com/fcm/send/abc','Android',false)");
run("apiPushSubscribe('Ziv','4821','https://web.push.apple.com/xyz','iPhone',false)");
console.log('rows after re-subscribe + 2nd device:', sheets.Push.rows.length - 1);
// verify JWT signature with node crypto
const vk = run('vapidKeys()');
const [h, pl, sg] = pushLog[0].auth.split(' ')[1].slice(2, -1).split('.');
const pub = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: Buffer.from(vk.pub, 'base64url').subarray(1, 33).toString('base64url'), y: Buffer.from(vk.pub, 'base64url').subarray(33).toString('base64url') }, format: 'jwk' });
console.log('JWT verifies:', crypto.verify('sha256', Buffer.from(h + '.' + pl), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(sg, 'base64url')), JSON.parse(Buffer.from(pl, 'base64url')).aud);
// reminders: Ziv has not practiced on 10-15 -> both devices; one is gone (410)
pushLog.length = 0;
pushStatus = url => (url.includes('apple') ? 410 : 201);
run('kidReminders(17)');
console.log('reminder pushes:', pushLog.length, '| rows left:', sheets.Push.rows.length - 1, '| msg:', JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/abc')")));
run("apiSubmit('Ziv','4821','2026-10-19',9,10,null)");
pushLog.length = 0; run('kidReminders(17)');
console.log('reminder after practicing:', pushLog.length, '(expect 0)');
console.log('admin test:', JSON.stringify(run("apiAdminTestPush('1234','Ziv')")));
try { run("apiPushSubscribe('Ziv','0000','https://x.y/z','',false)"); } catch (e) { console.log('bad pin subscribe ok:', e.message); }

// ---- settings ----
let S = run("apiParent('1234')");
console.log('settings:', JSON.stringify(S.settings));
S = run("apiAdminSettings('1234','16','')"); console.log('after save:', JSON.stringify(S.settings));
try { run("apiAdminSettings('1234','18','17')"); } catch (e) { console.log('order check ok:', e.message); }
try { run("apiAdminSettings('" + famCred(run("apiParent('1234')").groups[1].parentPin) + "','18','')"); } catch (e) { console.log('non-admin ok:', e.message); }
console.log('AppUrl fixed:', run("getSetting('AppUrl')").includes('AKfycbzN95'));

// ---- parent notifications ----
ctx.__day = '2026-10-20';
pushStatus = () => 201;
const gartId = run("apiParent('1234')").groups[1].id, gartPin = 'g:' + gartId + ':' + run("apiParent('1234')").groups[1].parentPin;
let pp = run("apiParentPushSubscribe('1234','https://fcm.googleapis.com/fcm/send/dad','Android',true)");
console.log('admin subscribe:', JSON.stringify(pp), JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/dad')")));
run("apiParentPushSubscribe('" + gartPin + "','https://web.push.apple.com/mom','iPhone',false)");
console.log('admin sees own devices only:', JSON.stringify(run("apiParent('1234')").push.devices.map(d => d.e.slice(-3))));
pushLog.length = 0;
run("apiSubmit('Aviv','2694','2026-10-20',9,10,null)");
console.log('instant after Aviv (family):', pushLog.map(x => x.url.slice(-3)), JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/dad')")));
pushLog.length = 0;
run("apiSubmit('Noa','" + sheets.Girls.rows.find(r => r[0] === 'Noa')[2] + "','2026-10-14','','','b1')"); // new kid: level test first
console.log('instant after Noa (other group):', pushLog.map(x => x.url.slice(-3)));
run("apiParentPushPrefs('1234','https://fcm.googleapis.com/fcm/send/dad',false)");
pushLog.length = 0;
run("apiSubmit('Ron','7356','" + run("apiDashboard('Ron','7356')").levelTest.date + "','','','b1')"); // Ron never logged anything: level test first
console.log('instant with toggle off:', pushLog.length, '(expect 0)');
pushLog.length = 0;
run('parentSummary()');
console.log('summary pushes:', pushLog.map(x => x.url.slice(-3)));
console.log('admin summary:', JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/dad')")));
console.log('group summary:', JSON.stringify(run("apiPushMessage('https://web.push.apple.com/mom')")));
try { run("apiParentPushTest('" + gartPin + "','https://fcm.googleapis.com/fcm/send/dad')"); } catch (e) { console.log('test on other parent device blocked:', e.message); }
pushStatus = () => 410; run("apiParentPushTest('1234','https://fcm.googleapis.com/fcm/send/dad')");
console.log('gone device removed:', sheets.ParentPush.rows.length - 1, '(expect 1)');

// ---- games & pets ----
ctx.__day = '2026-10-21';
let gd = run("apiDashboard('Aviv','2694')");
console.log('pet before adopting:', gd.pet, '| games:', JSON.stringify(gd.games));
try { run("apiSetPet('Aviv','2694','dragon','X')"); } catch (e) { console.log('bad pet ok:', e.message); }
try { run("apiSetPet('Aviv','2694','turtle','   ')"); } catch (e) { console.log('empty name ok:', e.message); }
gd = run("apiSetPet('Aviv','2694','turtle','Shelly <b>')");
console.log('adopted:', JSON.stringify(gd.pet));
gd = run("apiGameResult('Aviv','2694','match','a2',4,5,['m:a2:library'],['m:a2:pilot','m:a2:lunch','m:a2:nurse','m:a2:bakery'])");
console.log('round 4/5 xp', gd.gameXp, '(expect 8) | pet xp', gd.pet.xp, '| due today', JSON.stringify(gd.games.review));
gd = run("apiGameResult('Aviv','2694','listen','a2',5,5,[],['l:a2:0','l:a2:1'])");
console.log('perfect round xp', gd.gameXp, '(expect 15)');
for (let i = 0; i < 4; i++) gd = run("apiGameResult('Aviv','2694','build','a2',5,5,[],[])");
console.log('daily cap: today xp', gd.games.todayXp, '(expect 60) | last round xp', gd.gameXp, '(expect 0) | rounds', gd.games.todayRounds);
try { run("apiGameResult('Aviv','2694','chess','a2',1,5,[],[])"); } catch (e) { console.log('bad game ok:', e.message); }
try { run("apiGameResult('Aviv','2694','match','a2',6,5,[],[])"); } catch (e) { console.log('bad score ok:', e.message); }
run("apiGameResult('Aviv','2694','spot','zz',2,5,['bad id with spaces','s:a2:3'],[])");
console.log('level fallback + id filter:', sheets.Games.rows.slice(-1)[0].join(' | '));
ctx.__day = '2026-10-22';
gd = run("apiDashboard('Aviv','2694')");
console.log('due next day:', JSON.stringify(gd.games.review), '| today xp reset:', gd.games.todayXp, '| week rounds', gd.games.weekRounds, 'avg', gd.games.weekAvg);
run("apiGameResult('Aviv','2694','match','a2',1,1,[],['m:a2:library'])");
console.log('review row:', sheets.Review.rows.slice(1).map(r => r.join(' ')).join(' / '));
console.log('due on 10-24 (none expected for library):', JSON.stringify((ctx.__day = '2026-10-24', run("apiDashboard('Aviv','2694')")).games.review));
ctx.__day = '2026-10-25';
console.log('due on 10-25:', JSON.stringify(run("apiDashboard('Aviv','2694')").games.review));
run("apiSubmit('Aviv','2694','2026-10-25',9,10,null)");
gd = run("apiDashboard('Aviv','2694')");
console.log('pet after a task:', JSON.stringify(gd.pet), '| recent', JSON.stringify(gd.games.recent));
console.log('public list:', JSON.stringify(run("apiPublic('')").girls.map(g => g.name + ':' + (g.pet ? g.pet.id + '/' + g.pet.stage : '-'))));
const pk = run("apiParent('1234')").groups[0].girls.find(k => k.girl.name === 'Aviv');
console.log('parent sees:', pk.pet.name, 'stage', pk.pet.stage, '| games this week', pk.games.weekRounds, pk.games.weekAvg + '%');
pushStatus = () => 201;
run("apiParentPushSubscribe('1234','https://fcm.googleapis.com/fcm/send/dad2','Android',false)");
run("apiGameResult('Aviv','2694','listen','a2',3,5,[],[])");
run('parentSummary()');
console.log('summary with games:', JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/dad2')")));
run('weeklySummary()');
{
  // The parents' sentence (src/Learned.js): a task of the week by its Hebrew topic, the game rounds, the day's version.
  const s = run("apiParent('1234')").groups[0].girls.find(k => k.girl.name === 'Aviv').learned, day = run("learnedDay(findGirl('Aviv'), '2026-10-25')");
  const ok = /^השבוע: משימה אחת \(דקדוק\), סבב משחק אחד\.$/.test(s) && /^משימה אחת \(דקדוק\), סבב משחק אחד\.$/.test(day);
  console.log((ok ? 'ok: ' : 'FAIL: ') + 'the week and the day in one Hebrew sentence | ' + s + ' | ' + day);
}

// ---- new kids: the level test comes first ----
ctx.__day = '2026-10-26';
const famId = run("apiParent('1234')").groups[0].id;
const talPin = run("apiAdminAddKid('1234','Tal','10','" + famId + "','a2')").created.pin;
let T = run("apiDashboard('Tal','" + talPin + "')");
console.log('new kid:', JSON.stringify(T.levelTest), '| active days', T.week.filter(w => !w.beforeStart).map(w => w.date).join(','), '| aviv gated:', !!run("apiDashboard('Aviv','2694')").levelTest);
try { run("apiGameResult('Tal','" + talPin + "','match','a2',3,5,[],[])"); } catch (e) { console.log('games locked ok:', e.message); }
try { run("apiSubmit('Tal','" + talPin + "','2026-10-26','','',null)"); } catch (e) { console.log('level required ok:', e.message); }
ctx.__day = '2026-10-28';
T = run("apiDashboard('Tal','" + talPin + "')");
console.log('two days later still pending:', T.levelTest.date, '| assignments', sheets.Assignments.rows.filter(r => r[0] === 'Tal').length);
console.log('reminder text:', JSON.stringify(run("reminderMessage(findGirl('Tal'), false)")), '| assignments', sheets.Assignments.rows.filter(r => r[0] === 'Tal').length);
try { run("apiSubmit('Tal','" + talPin + "','2026-10-28',5,10,null)"); } catch (e) { console.log('regular task blocked ok:', e.message); }
T = run("apiSubmit('Tal','" + talPin + "','2026-10-26','','','b1')");
console.log('test logged:', T.justEarned, 'pts | level', T.girl.levelLabel, '| pending', T.levelTest, '| moved to', sheets.Assignments.rows.filter(r => r[0] === 'Tal').map(r => r[1]).join(','),
  '| week', T.week.filter(w => !w.beforeStart).map(w => w.date + (w.done ? ':done' : '')).join(','));
ctx.__day = '2026-10-29';
T = run("apiDashboard('Tal','" + talPin + "')");
const td = T.week.find(w => w.isToday);
console.log('next day task:', td.section, td.level, td.title ? 'ok' : 'none', '| catch-up days', T.week.filter(w => !w.beforeStart && !w.done && !w.isToday && !w.isFuture).length);
console.log('games open:', run("apiGameResult('Tal','" + talPin + "','match','b1',4,5,[],[])").gameXp, 'xp');
// A kid with nothing logged who already got a regular exercise before the level-test rule existed.
ctx.__day = '2026-11-02';
const danaPin = run("apiAdminAddKid('1234','Dana','11','" + famId + "','a2')").created.pin;
run("apiDashboard('Dana','" + danaPin + "')");
sheets.Assignments.rows.push(['Dana', '2026-11-03', 'grammar', 'a2', 'Old exercise', 'https://x/old']);
run('clearCache()');
ctx.__day = '2026-11-03';
T = run("apiDashboard('Dana','" + danaPin + "')");
console.log('dana pending:', T.levelTest.date, '| her rows', sheets.Assignments.rows.filter(r => r[0] === 'Dana').map(r => r[1] + ':' + r[2]).join(','));
T = run("apiSubmit('Dana','" + danaPin + "','2026-11-02','','','a2')");
console.log('dana logged:', T.justEarned, 'pts | rows', sheets.Assignments.rows.filter(r => r[0] === 'Dana').map(r => r[1] + ':' + r[2]).join(','), '| today', T.week.find(w => w.isToday).section, T.week.find(w => w.isToday).done);

// ---- journey: stations, the gate challenge, level up ----
ctx.__day = '2026-11-04';
const jd = (who, pin) => run("apiDashboard('" + (who || 'Aviv') + "','" + (pin || '2694') + "')").journey;
const nextDay = () => { ctx.__day = run("addDays('" + ctx.__day + "', 1)"); };
let J = jd();
console.log('journey:', 'world', J.world, J.name, '| stations', J.stations + '/' + J.goal, '| gate', J.gate.state, 'to', J.gate.nextLabel, J.gate.nextName, '| icons', J.done.length, '| worlds', J.worlds.length);
try { run("apiGateResult('Aviv','2694',15,15,[],[])"); } catch (e) { console.log('closed gate ok:', e.message); }
// A task a day at 70% (too low for the early gate) until the 30th station.
while (J.stations < 30) {
  run("apiSubmit('Aviv','2694','" + ctx.__day + "',7,10,null)");
  J = jd();
  if (J.stations === 29) console.log('station 29:', J.gate.state, '(expect locked)');
  if (J.stations < 30) nextDay();
}
// Mastery (night review, finding 12): 30 stations at 70% are not enough any more...
console.log('station 30 on', ctx.__day + ':', J.gate.state, '(expect locked: mastery) | mastery', J.mastery.pct + '% of', J.mastery.n, 'need', J.mastery.need, '| avg', J.avg, '| icons', J.done.length);
if (J.gate.state !== 'locked' || J.mastery.ok) console.log('FAIL: 30 stations at 70% opened the gate');
// ...unless the stations rule was met before the rule started (an open gate stays open)...
run("setSetting('GateMasteryFrom', '2099-01-01')");
console.log('kept open before the rule:', jd().gate.state, '(expect open) | kept', jd().mastery.kept);
if (jd().gate.state !== 'open') console.log('FAIL: a gate open before the mastery rule closed');
run("setSetting('GateMasteryFrom', '')");
// ...or until she shows mastery: 16 strong game rounds at her level make the last 80 questions 100%.
for (let i = 0; i < 16; i++) run("apiGameResult('Aviv','2694','match','a2',5,5,[],[])");
J = jd();
console.log('after strong games:', J.gate.state, '(expect open) | mastery', J.mastery.pct + '%');
if (J.gate.state !== 'open') console.log('FAIL: mastery did not open the gate');
try { run("apiGateResult('Aviv','2694',12,14,[],[])"); } catch (e) { console.log('wrong item count ok:', e.message); }
pushStatus = () => 201;
pushLog.length = 0;
let GR = run("apiGateResult('Aviv','2694',10,15,['m:b1:anxious','l:b1:0','s:b1:2','b:b1:4','m:b1:cancel','gm:b1:gadget','gt:b1:3'],['b:b1:1','gl:b1:2'])");
{
  const rv = (sheets.Review.rows.find(r => r[0] === 'Aviv') || [])[1] || '';
  console.log('held-out gate items:', /(^| )g[mlbst]:/.test(rv) ? 'FAIL: in the review' : 'ok, not in the review', '| seen', JSON.stringify(GR.journey.gate.seen));
  if (GR.journey.gate.seen.length !== 3) console.log('FAIL: the gate should know 3 held-out items it asked');
}
console.log('gate missed:', JSON.stringify(GR.gateResult), '| state', GR.journey.gate.state, 'until', GR.journey.gate.until, '| tries', GR.journey.gate.tries, '| level', GR.girl.level);
console.log('missed items in review:', (sheets.Review.rows.find(r => r[0] === 'Aviv') || [])[1].split(' ').filter(x => x.indexOf(':b1:') > 0).length, '(expect 5) | parent push', pushLog.length, JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/dad2')")));
try { run("apiGateResult('Aviv','2694',15,15,[],[])"); } catch (e) { console.log('wait ok:', e.message); }
const missDay = ctx.__day;
nextDay(); nextDay();
console.log('2 days later:', jd().gate.state, '(expect wait)');
run("apiSubmit('Aviv','2694','" + ctx.__day + "',9,10,null)");
console.log('extra station while waiting:', jd().stations, '(expect 31) | icons', jd().done.length, '(expect 30)');
nextDay();
console.log('3 days after', missDay + ':', jd().gate.state, '(expect open)');
const xpBefore = run("apiDashboard('Aviv','2694')").pet.xp;
pushLog.length = 0;
GR = run("apiGateResult('Aviv','2694',13,15,[],['m:b1:anxious'])");
console.log('gate passed:', JSON.stringify(GR.gateResult), '| level', GR.girl.levelLabel, '| world', GR.journey.world, GR.journey.name,
  GR.journey.stations + '/' + GR.journey.goal, GR.journey.gate.state, '| next', GR.journey.gate.nextLabel, GR.journey.gate.nextName,
  '| pet xp +' + (GR.pet.xp - xpBefore), '| passed', JSON.stringify(GR.journey.passed));
console.log('parent push:', pushLog.length, JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/dad2')")));
try { run("apiGateResult('Aviv','2694',15,15,[],[])"); } catch (e) { console.log('new world gate closed ok:', e.message); }
run('parentSummary()');
console.log('summary:', JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/dad2')")));
nextDay();
const tk = run("apiDashboard('Aviv','2694')").week.find(w => w.isToday);
console.log('next day task level:', tk.level, '(expect B1)');
run("apiSubmit('Aviv','2694','" + ctx.__day + "',9,10,null)");
console.log('first station in the new world:', jd().stations, '(expect 1) | parent card', JSON.stringify(run("apiParent('1234')").groups[0].girls.find(k => k.girl.name === 'Aviv').journey.name));
// Early gate: 20 stations with an average of 85%+. A new kid starts at B2; passing leads to the last world.
const liaPin = run("apiAdminAddKid('1234','Lia','15','" + famId + "','b2')").created.pin;
console.log('new kid journey before the level test:', jd('Lia', liaPin), '(expect null)');
run("apiSubmit('Lia','" + liaPin + "','" + ctx.__day + "','','','b2')");
nextDay();
let L2 = jd('Lia', liaPin);
for (let k = 0; k < 20; k++) {
  run("apiSubmit('Lia','" + liaPin + "','" + ctx.__day + "',9,10,null)");
  L2 = jd('Lia', liaPin);
  if (L2.stations === 19) console.log('lia station 19:', L2.gate.state, '(expect locked)');
  if (k < 19) nextDay();
}
console.log('lia station 20:', L2.gate.state, '(expect open, early) | avg', L2.avg, '| world', L2.name);
L2 = run("apiGateResult('Lia','" + liaPin + "',12,15,[],[])").journey;
console.log('lia passed 12/15:', L2.label, L2.name, L2.gate.state, '(expect top) | next', L2.gate.next);
try { run("apiGateResult('Lia','" + liaPin + "',15,15,[],[])"); } catch (e) { console.log('no gate after the last world ok:', e.message); }
console.log('gates rows:', sheets.Gates.rows.slice(1).map(r => r.slice(1).join(' ')).join(' / '));
{
  // The slow review (night review, finding 13): an item right the first time comes back after 7, 21 and 60 days.
  const day0 = ctx.__day, box = id => { const m = run("readReview('Ron')")[id]; return m ? m.box + '@' + m.due : 'none'; };
  run("apiGameResult('Ron','7356','match','b1',2,2,['m:b1:cancel'],['m:b1:achieve'])");
  const a = box('m:b1:achieve'), b = box('m:b1:cancel');
  console.log('slow review: right ->', a, '(expect 11@+7) | missed ->', b, '(expect 1@+1)');
  if (a !== '11@' + run("addDays('" + day0 + "', 7)") || b !== '1@' + run("addDays('" + day0 + "', 1)")) console.log('FAIL: slow review boxes');
  run("apiGameResult('Ron','7356','match','b1',1,1,[],['m:b1:achieve'])");
  if (box('m:b1:achieve') !== a) console.log('FAIL: a slow item answered before it is due moved');
  const due = run("dueReview('Ron', '" + run("addDays('" + day0 + "', 7)") + "')");
  console.log('due on day 7:', due.join(' '), '(expect the missed one first)');
  if (due[0] !== 'm:b1:cancel' || due.indexOf('m:b1:achieve') < 0) console.log('FAIL: due order');
  ctx.__day = run("addDays('" + day0 + "', 7)");
  run("apiGameResult('Ron','7356','match','b1',1,1,[],['m:b1:achieve'])");
  console.log('right when due:', box('m:b1:achieve'), '(expect 12@+21)');
  if (!/^12@/.test(box('m:b1:achieve'))) console.log('FAIL: slow box 12');
  // At most 20 new slow items a day.
  const ids = Array.from({ length: 30 }, (_, i) => 'l:b1:' + (100 + i));
  for (let i = 0; i < 3; i++) run("apiGameResult('Ron','7356','listen','b1',10,10,[]," + JSON.stringify(ids.slice(i * 10, i * 10 + 10)) + ")");
  const slowNew = Object.keys(run("readReview('Ron')")).filter(id => ids.indexOf(id) >= 0).length;
  console.log('new slow items in a day:', slowNew, '(expect 20)');
  if (slowNew !== 20) console.log('FAIL: the slow review cap');
  ctx.__day = day0;
  const st = run("itemStats(5, 1)");
  console.log('item stats:', st.counted, 'items |', st.items.map(e => e.id + ' ' + e.right + '/' + e.n).join(', '));
  if (!st.items.length || st.items[0].right / st.items[0].n > st.items[st.items.length - 1].right / st.items[st.items.length - 1].n) console.log('FAIL: item stats order');
  if (!run("apiPilotStats('1234')").items) console.log('FAIL: no item stats on the pilot board');
}

// ---- play together: Word Duel and Challenge ----
{ // a block, so these names do not clash with the sections above
nextDay();
pushStatus = () => 201;
const dpin = { Aviv: '2694', Ziv: '4821', Ron: '7356', Noa: noaPin };
const duel = (fn, who, ...args) => run(fn + '(' + [who, dpin[who]].concat(args).map(a => JSON.stringify(a)).join(',') + ')');
const fails = (label, f) => { try { f(); console.log('NOT REJECTED:', label); } catch (e) { console.log(label + ' ok:', e.message); } };
const track = (oks, step) => oks.map((o, i) => o + ':' + (i + 1) * step).join(',');
const zivDevice = 'https://fcm.googleapis.com/fcm/send/abc';
const gamesRows = who => sheets.Games.rows.filter(r => r[1] === who && r[3] === 'duel');
// Playing with other families is off until the parents turn it on (2026-11-01): first the default, then both families on.
console.log((duel('apiDuelHome', 'Aviv').friends.some(f => f.name === 'Noa') ? 'FAIL: ' : 'ok: ') + 'other families are off by default (Noa is not in the list of Aviv)');
fails('a named invite to another family while off', () => duel('apiDuelInvite', 'Aviv', 'Noa', 'live'));
const fOn = sheets.Groups.rows[0].indexOf('FriendsOn');
sheets.Groups.rows.slice(1).forEach(r => { r[sheets.Groups.rows[0].indexOf('FriendsOn')] = 'yes'; }); run('clearCache()');
let H = duel('apiDuelHome', 'Aviv');
console.log('duel home:', H.friends.map(f => f.name + ':' + f.level + (f.online ? ':online' : '') + (f.ready ? '' : ':new') + (f.pet ? ':' + f.pet.id : '')).join(' '), '| incoming', H.incoming.length, '| helper', H.helper);
console.log('dashboard carries duels:', !!run("apiDashboard('Aviv','2694')").duels, '| parent view does not:', run("apiParent('1234')").groups[0].girls.every(k => k.duels === undefined));
fails('self invite', () => duel('apiDuelInvite', 'Aviv', 'Aviv', 'live'));
fails('unknown player', () => duel('apiDuelInvite', 'Aviv', 'Nobody', 'live'));
const cross = duel('apiDuelInvite', 'Aviv', 'Noa', 'live');
console.log('invite across groups by name:', cross.state, cross.guest.name, '| Noa in the list with no family name, level or online light:', JSON.stringify(H.friends.filter(f => f.name === 'Noa').map(f => [f.group, f.level, f.online, f.other])), '| own group has no label:', H.friends.filter(f => f.name === 'Ziv')[0].group === '');
duel('apiDuelCancel', 'Aviv', cross.code);
fails('bad mode', () => duel('apiDuelInvite', 'Aviv', 'Ziv', 'chess'));
const gilPin = run("apiAdminAddKid('1234','Gil','9','" + famId + "','a1')").created.pin;
fails('kid before the level test', () => duel('apiDuelInvite', 'Aviv', 'Gil', 'live'));
fails('level-test kid cannot play', () => run("apiDuelHome('Gil','" + gilPin + "')"));

// 1. A live duel from invite to result.
pushLog.length = 0;
let V = duel('apiDuelInvite', 'Aviv', 'Ziv', 'live');
console.log('invite:', /^[A-HJ-NP-Z]{4}$/.test(V.code), V.state, V.mode, V.role, '| expires in', Math.round((V.expires - V.now) / 60000), 'min | push', pushLog.length, JSON.stringify(run("apiPushMessage('" + zivDevice + "')")));
H = duel('apiDuelHome', 'Ziv');
console.log('Ziv sees:', H.incoming.map(x => x.code === V.code && x.host.name + ' ' + x.host.label).join(), '| Aviv waiting:', duel('apiDuelHome', 'Aviv').waiting.length);
fails('a stranger polls', () => duel('apiDuelPoll', 'Ron', V.code, null));
fails('bad code', () => duel('apiDuelJoin', 'Ziv', 'AB'));
fails('no such duel', () => duel('apiDuelJoin', 'Ziv', 'QQQQ'));
let J = duel('apiDuelJoin', 'Ziv', V.code.toLowerCase());
console.log('joined:', J.state, '| starts in', J.start - J.now, 'ms | guest', J.guest.name, J.guest.label, '| seed', J.seed === V.seed);
let P = duel('apiDuelPoll', 'Aviv', V.code, { n: 3, s: 2, ms: 20000, f: false, r: 1, rt: 111 });
console.log('Aviv polls before Ziv played:', JSON.stringify(P.them), P.themOnline);
P = duel('apiDuelPoll', 'Ziv', V.code, { n: 2, s: 2, ms: 15000, r: 9, rt: 'x' });
console.log('Ziv sees Aviv:', JSON.stringify(P.them), '| Aviv sees Ziv:', JSON.stringify(duel('apiDuelPoll', 'Aviv', V.code, null).them));
console.log('tracks hidden while playing:', P.host.track === undefined && P.guest.track === undefined);
fails('result with 6 answers', () => duel('apiDuelFinish', 'Aviv', V.code, { correct: 5, total: 6, ms: 1, track: track([1, 1, 1, 1, 1, 0], 9) }));
fails('result whose score does not match its track', () => duel('apiDuelFinish', 'Aviv', V.code, { correct: 6, total: 7, ms: 1, track: track([1, 1, 0, 1, 1, 0, 1], 9) }));
let F1 = duel('apiDuelFinish', 'Aviv', V.code, { correct: 5, total: 7, ms: 61000, track: track([1, 1, 0, 1, 1, 0, 1], 8700), missed: ['m:b1:cancel', 's:b1:2'], right: ['l:b1:0'] });
console.log('Aviv finished:', F1.state, '| xp', F1.xp, '(expect 20) | dash pet xp', F1.dash.pet && F1.dash.pet.xp, '| rounds today', F1.dash.games.todayRounds);
fails('finish twice', () => duel('apiDuelFinish', 'Aviv', V.code, { correct: 5, total: 7, ms: 61000, track: track([1, 1, 0, 1, 1, 0, 1], 8700) }));
let F2 = duel('apiDuelFinish', 'Ziv', V.code, { correct: 6, total: 7, ms: 70000, track: track([1, 1, 1, 0, 1, 1, 1], 10000), missed: ['b:b2:3'], right: [] });
console.log('Ziv finished:', F2.state, '| winner', F2.winner, '| xp', F2.xp, '(expect 22) | both tracks', !!F2.host.track, !!F2.guest.track);
console.log('duel rows:', gamesRows('Aviv').map(r => r.slice(4, 9).join(' ')).join(' / '), '||', gamesRows('Ziv').map(r => r.slice(4, 9).join(' ')).join(' / '));
console.log('missed in review:', /m:b1:cancel\|1/.test((sheets.Review.rows.find(r => r[0] === 'Aviv') || [])[1]), /b:b2:3\|1/.test((sheets.Review.rows.find(r => r[0] === 'Ziv') || [])[1]));
console.log('results:', duel('apiDuelHome', 'Aviv').results.map(r => r.code + ' ' + r.host.score + ':' + r.guest.score + ' ' + r.winner).join());
fails('helper star before the end of another duel', () => duel('apiDuelHelped', 'Ziv', 'QQQQ', 'm:b1:cancel'));
let HS = duel('apiDuelHelped', 'Ziv', V.code, 'm:b1:cancel');
HS = duel('apiDuelHelped', 'Ziv', V.code, 'm:b1:cancel');
console.log('helper stars for Ziv:', HS.helper, '(expect 1) | in her home:', duel('apiDuelHome', 'Ziv').helper, '| Aviv:', duel('apiDuelHome', 'Aviv').helper);

// 2. Declined, then sent as a challenge; the guest plays it later against the ghost.
V = duel('apiDuelInvite', 'Ron', 'Aviv', 'live');
let R = duel('apiDuelReply', 'Aviv', V.code, 'wait');
console.log('give me 5 minutes:', R.reply, '| expires in', Math.round((R.expires - R.now) / 60000), 'min (expect 10)');
R = duel('apiDuelReply', 'Aviv', V.code, 'no');
console.log('declined:', R.state, '| host sees', duel('apiDuelPoll', 'Ron', V.code, null).state);
console.log('changed her mind (joins a declined invite):', duel('apiDuelJoin', 'Aviv', duel('apiDuelInvite', 'Ron', 'Aviv', 'live').code).state);
fails('the guest cannot turn it into a challenge', () => duel('apiDuelSolo', 'Aviv', V.code));
let S = duel('apiDuelSolo', 'Ron', V.code);
console.log('host plays first:', S.state, S.mode);
fails('join while the host is still playing', () => duel('apiDuelJoin', 'Aviv', V.code));
pushLog.length = 0;
const avivDevices = sheets.Push.rows.filter(r => r[0] === 'Aviv').length;
let C = duel('apiDuelFinish', 'Ron', V.code, { correct: 6, total: 7, ms: 48000, track: track([1, 1, 1, 1, 0, 1, 1], 6800), missed: ['s:b1:7'], right: [] });
console.log('challenge open:', C.state, '| expires in', Math.round((C.expires - C.now) / 3600000), 'h | pushes', pushLog.length, '(Aviv devices: ' + avivDevices + ')');
H = duel('apiDuelHome', 'Aviv');
const ch = H.challenges.find(x => x.code === V.code);
console.log('Aviv has a challenge:', !!ch, '| ghost track visible:', !!(ch && ch.host.track), '| Ron waiting list:', duel('apiDuelHome', 'Ron').waiting.map(x => x.state).join());
J = duel('apiDuelJoin', 'Aviv', V.code);
console.log('Aviv opens it:', J.state, J.role, J.mode);
pushLog.length = 0;
run("apiPushSubscribe('Ron','7356','https://fcm.googleapis.com/fcm/send/ron','Android',false)");
C = duel('apiDuelFinish', 'Aviv', V.code, { correct: 6, total: 7, ms: 52000, track: track([1, 1, 1, 0, 1, 1, 1], 7400), missed: ['l:b1:4'], right: [] });
console.log('challenge played:', C.state, '| winner', C.winner, '(expect Ron, faster) | push to Ron', JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/ron')")));

// 3. A code invite: a friend from another group joins; then her group switches it off.
V = duel('apiDuelInvite', 'Ziv', '', 'live');
console.log('code invite:', V.open, V.state, V.guest);
J = duel('apiDuelJoin', 'Noa', V.code);
console.log('Noa (other group) joined:', J.state, J.guest.name, J.guest.label, '| Noa sees host', J.host.name);
fails('a third kid joins a full duel', () => duel('apiDuelJoin', 'Ron', V.code));
const gRow = sheets.Groups.rows.findIndex(r => r[0] === gid), fCol = sheets.Groups.rows[0].indexOf('Friends');
sheets.Groups.rows[gRow][fCol] = 'no'; run('clearCache()');
V = duel('apiDuelInvite', 'Ziv', '', 'live');
fails('Friends switched off', () => duel('apiDuelJoin', 'Noa', V.code));
console.log('switched off: Noa hidden from Aviv:', !duel('apiDuelHome', 'Aviv').friends.some(f => f.name === 'Noa'), '| Noa sees only her group:', duel('apiDuelHome', 'Noa').friends.map(f => f.name).join());
fails('named invite into a switched-off group', () => duel('apiDuelInvite', 'Aviv', 'Noa', 'live'));
sheets.Groups.rows[gRow][fCol] = ''; run('clearCache()');
duel('apiDuelCancel', 'Ziv', V.code);
fails('join a cancelled invite', () => duel('apiDuelJoin', 'Noa', V.code));

// 4. Rematch tapped on both phones: the second invite joins the first.
V = duel('apiDuelInvite', 'Aviv', 'Ziv', 'live');
const W = duel('apiDuelInvite', 'Ziv', 'Aviv', 'live');
console.log('rematch joins the waiting invite:', W.code === V.code, W.state, W.role);

// 5. A partner who leaves: after the time limit the one who finished wins.
V = duel('apiDuelInvite', 'Aviv', 'Ron', 'live');
duel('apiDuelJoin', 'Ron', V.code);
duel('apiDuelFinish', 'Aviv', V.code, { correct: 3, total: 7, ms: 90000, track: track([1, 0, 1, 0, 1, 0, 0], 12000) });
console.log('before the time limit:', duel('apiDuelPoll', 'Aviv', V.code, null).state);
clockShift += 210000;
P = duel('apiDuelPoll', 'Aviv', V.code, null);
console.log('after the time limit:', P.state, '| winner', P.winner, '(expect Aviv) | Ron result', P.guest.score);

// 6. Expiry: an unanswered invite after 5 minutes (then sent as a challenge), a challenge after 24 hours.
V = duel('apiDuelInvite', 'Aviv', 'Ziv', 'live');
clockShift += 6 * 60000;
console.log('unanswered invite:', duel('apiDuelPoll', 'Aviv', V.code, null).state, '| Ziv incoming', duel('apiDuelHome', 'Ziv').incoming.filter(x => x.code === V.code).length);
fails('join an expired invite', () => duel('apiDuelJoin', 'Ziv', V.code));
console.log('sent as a challenge after expiry:', duel('apiDuelSolo', 'Aviv', V.code).state);
V = duel('apiDuelInvite', 'Ron', 'Ziv', 'challenge');
duel('apiDuelFinish', 'Ron', V.code, { correct: 4, total: 7, ms: 80000, track: track([1, 1, 0, 1, 0, 1, 0], 11000) });
clockShift += 25 * 3600000;
nextDay();
fails('play an expired challenge', () => duel('apiDuelJoin', 'Ziv', V.code));
console.log('expired challenge:', duel('apiDuelPoll', 'Ron', V.code, null).state, '| Ron kept his XP row:', gamesRows('Ron').length > 0);

// 7. The daily cap counts duels too.
for (let k = 0; k < 4; k++) {
  V = duel('apiDuelInvite', 'Aviv', 'Ziv', 'live');
  duel('apiDuelJoin', 'Ziv', V.code);
  duel('apiDuelFinish', 'Ziv', V.code, { correct: 1, total: 7, ms: 50000, track: track([1, 0, 0, 0, 0, 0, 0], 7000) });
  F1 = duel('apiDuelFinish', 'Aviv', V.code, { correct: 7, total: 7, ms: 40000, track: track([1, 1, 1, 1, 1, 1, 1], 5700) });
}
console.log('cap: Aviv today', F1.dash.games.todayXp, '(expect 60) | last duel xp', F1.xp, '| rounds today', F1.dash.games.todayRounds, '(expect 4, bonus rows not counted)');
run("apiParentPushSubscribe('1234','https://fcm.googleapis.com/fcm/send/dad3','Android',false)");
run('parentSummary()');
console.log('summary with duels:', JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/dad3')")));
console.log('duels tab:', sheets.Duels.rows.length - 1, 'rows | states', [...new Set(sheets.Duels.rows.slice(1).map(r => r[4]))].join(','));
}

// ---- play together, phase 2: Duo Streak and Team Quest ----
{ // a block, so these names do not clash with the sections above
const dp = { Aviv: '2694', Ziv: '4821', Ron: '7356', Noa: noaPin, Tal: talPin, Dana: danaPin, Lia: liaPin };
const lvOf = who => run("findGirl('" + who + "').Level");
const duo = (fn, who, ...args) => run(fn + '(' + [who, dp[who]].concat(args).map(a => JSON.stringify(a)).join(',') + ')');
const fails = (label, f) => { try { f(); console.log('NOT REJECTED:', label); } catch (e) { console.log(label + ' ok:', e.message); } };
const play = (who, game, correct) => run("apiGameResult('" + who + "','" + dp[who] + "','" + game + "','" + lvOf(who) + "'," + correct + ",5,[],[])");
const with_ = (who, mate) => duo('apiDuelHome', who).duos.active.find(x => x.partner.name === mate);
const bonus = (who, kind) => sheets.Bonus.rows.slice(1).filter(r => r[1] === who && (!kind || r[3] === kind)).map(r => r[4] + ':' + r[5]);
const strip = v => v.week.map(w => w.saved ? 'S' : w.me && w.them ? '2' : w.me || w.them ? '1' : w.future ? '.' : '0').join('');
const zivDev = 'https://fcm.googleapis.com/fcm/send/abc';
pushStatus = () => 201;
ctx.__day = run("weekStart(addDays('" + ctx.__day + "', 14))");
console.log('duo week starts', ctx.__day, run("parseDate('" + ctx.__day + "').getDay()"), '(expect 0, a Sunday)');

// Requests
pushLog.length = 0;
let H = duo('apiDuoInvite', 'Aviv', 'Ziv');
console.log('duo request sent:', H.outgoing.map(x => x.partner.name).join(), '| push', pushLog.length, JSON.stringify(run("apiPushMessage('" + zivDev + "')")));
fails('ask twice', () => duo('apiDuoInvite', 'Aviv', 'Ziv'));
fails('ask yourself', () => duo('apiDuoInvite', 'Aviv', 'Aviv'));
fails('a kid before the level test', () => duo('apiDuoInvite', 'Aviv', 'Gil'));
let Z = duo('apiDuelHome', 'Ziv').duos;
console.log('Ziv sees a request from:', Z.incoming.map(x => x.partner.name + ':' + x.partner.level).join());
fails("answer someone else's request", () => duo('apiDuoAnswer', 'Ron', Z.incoming[0].id, true));
pushLog.length = 0;
Z = duo('apiDuoAnswer', 'Ziv', Z.incoming[0].id, true);
const zid = Z.active[0].id;
console.log('accepted:', Z.active.length, '| since', Z.active[0].since === ctx.__day, '| days', Z.active[0].days, '| quest', Z.active[0].quest.kind, '-', Z.active[0].quest.goal, '| push to Aviv', pushLog.length);
fails('answer again', () => duo('apiDuoAnswer', 'Ziv', zid, true));
duo('apiDuoInvite', 'Ron', 'Aviv');
console.log('asking back accepts hers:', duo('apiDuoInvite', 'Aviv', 'Ron').active.map(x => x.partner.name).join());
fails('ask again when active', () => duo('apiDuoInvite', 'Ziv', 'Aviv'));

// Week 1, day 1: Aviv practices, Ziv not yet; nudge and the reminder
play('Aviv', 'match', 4);
let A = with_('Aviv', 'Ziv');
console.log('day 1, Aviv only:', A.days, A.todayMe, A.todayThem, '| strip', strip(A));
pushLog.length = 0;
duo('apiDuoNudge', 'Aviv', zid);
console.log('nudge:', pushLog.length, JSON.stringify(run("apiPushMessage('" + zivDev + "')")));
fails('nudge twice a day', () => duo('apiDuoNudge', 'Aviv', zid));
const rid = with_('Ron', 'Aviv').id;
fails('nudge a partner who practiced', () => duo('apiDuoNudge', 'Ron', rid));
console.log('reminder:', JSON.stringify(run("reminderMessage(findGirl('Ziv'), false)")));
console.log('no duo mention for Aviv (practiced):', JSON.stringify(run("reminderMessage(findGirl('Aviv'), false)")).indexOf('duo') < 0);
play('Ziv', 'listen', 3);
A = with_('Aviv', 'Ziv');
console.log('day 1, both:', A.days, '(expect 1) | strip', strip(A), '| sort: Ron first (only Aviv practiced there):', duo('apiDuelHome', 'Aviv').duos.active.map(x => x.partner.name).join());

// Days 2-7: both practice every day (Ziv keeps missing Hear it). Day 7 = the 7-day milestone.
const petBefore = run("apiDashboard('Aviv','2694')").pet.xp;
for (let k = 0; k < 6; k++) {
  nextDay(); play('Aviv', 'spot', 4);
  if (k === 5) pushLog.length = 0;
  play('Ziv', 'listen', 2);
}
A = with_('Aviv', 'Ziv');
console.log('day 7:', A.days, '(expect 7) | milestones', JSON.stringify(A.milestones), '| next', A.next, '| strip', strip(A));
console.log('milestone XP:', bonus('Aviv', 'duo-streak').join(), '|', bonus('Ziv', 'duo-streak').join(), '| pushes', pushLog.length);
console.log('team quest week 1 (days):', A.quest.total + '/' + A.quest.target, A.quest.done, '| reward:', bonus('Aviv', 'quest').join(), bonus('Ziv', 'quest').join());
console.log('pet XP counts bonus:', run("apiDashboard('Aviv','2694')").pet.xp - petBefore, '(game XP + 20 + 40)');
play('Aviv', 'spot', 5); play('Ziv', 'spot', 5);
console.log('rewards once:', bonus('Aviv').length, '(expect 2)');

// Week 2: the quest comes from last week (Hear it was weakest); Sunday missed by Ziv is saved.
nextDay(); play('Aviv', 'match', 5);
A = with_('Aviv', 'Ziv');
console.log('week 2 quest:', A.quest.kind, A.quest.game, '-', A.quest.goal, '|', A.quest.reason, '| days left', A.quest.daysLeft);
nextDay(); play('Aviv', 'listen', 5); play('Ziv', 'listen', 5);
A = with_('Aviv', 'Ziv');
console.log('Monday:', A.days, '(expect 8, Sunday saved) | strip', strip(A), '| quest', A.quest.me + '+' + A.quest.them + '=' + A.quest.total + '/' + A.quest.target);
nextDay(); play('Aviv', 'listen', 5);
nextDay(); play('Aviv', 'listen', 5); play('Ziv', 'listen', 5);
A = with_('Aviv', 'Ziv');
console.log('two misses in a week:', A.days, '(expect 1) | strip', strip(A), '| quest', A.quest.total + '/' + A.quest.target);
nextDay(); play('Aviv', 'listen', 5); play('Aviv', 'listen', 5); play('Ziv', 'listen', 5);
A = with_('Aviv', 'Ziv');
console.log('quest done:', A.quest.total + '/' + A.quest.target, A.quest.done, A.quest.claimed, '| rewards', bonus('Aviv', 'quest').join(), '|', bonus('Ziv', 'quest').join());

// Limits, decline, end
duo('apiDuoInvite', 'Aviv', 'Noa');
duo('apiDuoAnswer', 'Noa', duo('apiDuelHome', 'Noa').duos.incoming[0].id, true);
let N = with_('Aviv', 'Noa');
console.log('mid-week duo quest:', N.quest.kind, N.quest.game, N.quest.total + '/' + N.quest.target, '| each', N.quest.minEach, '|', N.quest.reason);
play('Aviv', N.quest.game, 5); play('Aviv', N.quest.game, 5); play('Aviv', N.quest.game, 5);
N = with_('Aviv', 'Noa');
console.log('only Aviv played:', N.quest.me + '+' + N.quest.them + '=' + N.quest.total + '/' + N.quest.target, '| done', N.quest.done, '(expect false)');
play('Noa', N.quest.game, 4);
N = with_('Aviv', 'Noa');
console.log('Noa helped:', N.quest.total + '/' + N.quest.target, '| done', N.quest.done, N.quest.claimed, '| Noa reward', bonus('Noa', 'quest').join());
duo('apiDuoInvite', 'Aviv', 'Tal');
duo('apiDuoAnswer', 'Tal', duo('apiDuelHome', 'Tal').duos.incoming[0].id, true);
console.log('Aviv duos:', duo('apiDuelHome', 'Aviv').duos.active.map(x => x.partner.name).join());
fails('a fifth duo', () => duo('apiDuoInvite', 'Aviv', 'Dana'));
duo('apiDuoEnd', 'Aviv', with_('Aviv', 'Noa').id);
duo('apiDuoInvite', 'Aviv', 'Dana');
console.log('after ending one:', duo('apiDuelHome', 'Aviv').duos.outgoing.map(x => x.partner.name).join());
duo('apiDuoAnswer', 'Dana', duo('apiDuelHome', 'Dana').duos.incoming[0].id, false);
console.log('declined:', duo('apiDuelHome', 'Aviv').duos.outgoing.length, '(expect 0) | states', [...new Set(sheets.Duos.rows.slice(1).map(r => r[4]))].join());
}

// ---- play together, phase 3: Boss Battle and Tug of War ----
{ // a block, so these names do not clash with the sections above
const bp = { Aviv: '2694', Ziv: '4821', Ron: '7356', Noa: noaPin };
const call_ = (fn, who, ...args) => run(fn + '(' + [who, bp[who]].concat(args).map(a => JSON.stringify(a)).join(',') + ')');
const fails = (label, f) => { try { f(); console.log('NOT REJECTED:', label); } catch (e) { console.log(label + ' ok:', e.message); } };
const trk = list => list.map(x => x[0] + ':' + x[1]).join(',');
const rowsOf = (who, game) => sheets.Games.rows.filter(r => r[1] === who && r[3] === game && r[2] === ctx.__day).map(r => r[5] + '/' + r[6] + ':' + r[7] + 'xp');
pushStatus = () => 201;
nextDay(); nextDay();
console.log('boss damage rules:', JSON.stringify(run("bossDamage({HostTrack:'1:5000,1:20000,0:21000', GuestTrack:'1:6500,1:30000'})")), '(expect host 25, guest 34, total 59)');

// A won battle
pushLog.length = 0;
let V = call_('apiDuelInvite', 'Aviv', 'Ziv', 'boss');
console.log('boss invite:', V.mode, V.state, '| items', V.items, '| hp', V.boss.hp, '| push', JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/abc')")));
let J = call_('apiDuelJoin', 'Ziv', V.code);
console.log('joined:', J.state, J.mode);
call_('apiDuelPoll', 'Aviv', V.code, { n: 3, s: 3, ms: 9000, dmg: 54, hint: 777 });
let P = call_('apiDuelPoll', 'Ziv', V.code, { n: 2, s: 2, ms: 8000, dmg: 30 });
console.log('Ziv sees Aviv: dmg', P.them.dmg, '| hint', P.them.hint);
fails('boss result with 13 answers', () => call_('apiDuelFinish', 'Aviv', V.code, { correct: 13, total: 13, ms: 1, track: trk(Array.from({ length: 13 }, (_, i) => [1, i + 1])) }));
fails('boss result with an unanswered mark', () => call_('apiDuelFinish', 'Aviv', V.code, { correct: 0, total: 1, ms: 1, track: '-:100' }));
const hostWin = trk(Array.from({ length: 10 }, (_, i) => [1, 3000 * (i + 1)]));
const guestWin = trk([[1, 4000], [1, 8000], [0, 9000], [1, 12000], [1, 16000], [1, 20000]]);
let F1 = call_('apiDuelFinish', 'Aviv', V.code, { correct: 10, total: 10, ms: 30000, track: hostWin, missed: [], right: ['m:b1:a1'] });
console.log('Aviv finished:', F1.state, '| xp', F1.xp, '(expect 30: 10 right + together)');
let F2 = call_('apiDuelFinish', 'Ziv', V.code, { correct: 5, total: 6, ms: 20000, track: guestWin, missed: ['s:b2:1'], right: [] });
console.log('Ziv finished:', F2.state, '| winner', F2.winner, '| damage', JSON.stringify(F2.damage), '| xp', F2.xp);
console.log('rows:', rowsOf('Aviv', 'boss').join(' '), '|', rowsOf('Ziv', 'boss').join(' '), '(win bonus rows 0/0:10xp)');

// A lost battle, and a battle where one kid left
V = call_('apiDuelInvite', 'Ron', 'Aviv', 'boss');
call_('apiDuelJoin', 'Aviv', V.code);
call_('apiDuelFinish', 'Ron', V.code, { correct: 3, total: 5, ms: 90000, track: trk([[1, 10000], [0, 30000], [1, 50000], [0, 70000], [1, 90000]]) });
P = call_('apiDuelFinish', 'Aviv', V.code, { correct: 2, total: 3, ms: 120000, track: trk([[1, 20000], [0, 60000], [1, 120000]]) });
console.log('lost battle:', P.state, P.winner, '| damage', P.damage.total, '(<240) | Ron win rows:', rowsOf('Ron', 'boss').filter(x => x.indexOf('0/0') === 0).length, '(expect 0)');
V = call_('apiDuelInvite', 'Ron', 'Ziv', 'boss');
call_('apiDuelJoin', 'Ziv', V.code);
call_('apiDuelFinish', 'Ron', V.code, { correct: 2, total: 2, ms: 9000, track: trk([[1, 4000], [1, 9000]]) });
clockShift += 210000;
P = call_('apiDuelPoll', 'Ron', V.code, null);
console.log('partner left:', P.state, P.winner, '| damage', P.damage.total);
V = call_('apiDuelInvite', 'Aviv', 'Ron', 'boss');
call_('apiDuelReply', 'Ron', V.code, 'no');
const S = call_('apiDuelSolo', 'Aviv', V.code);
console.log('a declined boss invite becomes a Word Duel challenge:', S.mode, S.state, S.items);

// Tug of War
nextDay();
let T = run("apiTugCheck('Ziv','4821')");
console.log('tug check:', T.name, T.label, !!T.pet);
fails('tug: wrong PIN for the second kid', () => run("apiTugSave('Aviv','2694','Ziv','0000',{correct:5,total:8},{correct:6,total:9})"));
fails('tug: the same kid twice', () => run("apiTugSave('Aviv','2694','Aviv','2694',{correct:5,total:8},{correct:6,total:9})"));
T = run("apiTugSave('Aviv','2694','Ziv','4821',{correct:5,total:8,missed:['m:b1:x1','m:b1:x2','m:b1:x3'],right:[]},{correct:6,total:9,missed:['s:b2:9'],right:[]})");
console.log('tug saved:', T.xp, T.mateXp, '(expect 20 and 22) | rows', rowsOf('Aviv', 'tug').join(), '|', rowsOf('Ziv', 'tug').join(), '| review', /m:b1:x2\|1/.test((sheets.Review.rows.find(r => r[0] === 'Aviv') || [])[1]));
T = run("apiTugSave('Aviv','2694','','',{correct:3,total:4},null)");
console.log('tug as a guest:', T.xp, T.mateXp, '(expect 6 and null) | rows', rowsOf('Aviv', 'tug').length);
{ const ok = run("practiceDays('Ziv')['" + ctx.__day + "']") === true; console.log('tug counts for the duo streak:', ok); if (!ok) process.exitCode = 1; }
}

// ---- play together, phase 4: Talk & Tap ----
{ // a block, so these names do not clash with the sections above
const tp = { Aviv: '2694', Ziv: '4821', Ron: '7356' };
const call_ = (fn, who, ...args) => run(fn + '(' + [who, tp[who]].concat(args).map(a => JSON.stringify(a)).join(',') + ')');
const fails = (label, f) => { try { f(); console.log('NOT REJECTED:', label); } catch (e) { console.log(label + ' ok:', e.message); } };
const rowsOf = (who, game) => sheets.Games.rows.filter(r => r[1] === who && r[3] === game && r[2] === ctx.__day).map(r => r[5] + '/' + r[6] + ':' + r[7] + 'xp');
const progress = p => ({ n: 0, s: 0, ms: 0, p });
pushStatus = () => 201;
nextDay();

// A game where the team wins: Aviv (host) picks words 2, 4, 6, 8; Ziv (guest) picks words 1, 3, 5, 7.
pushLog.length = 0;
let V = call_('apiDuelInvite', 'Aviv', 'Ziv', 'talk');
console.log('talk invite:', V.mode, V.state, '| words', V.items, '| time', V.maxMs, '| push', JSON.stringify(run("apiPushMessage('https://fcm.googleapis.com/fcm/send/abc')")));
let J = call_('apiDuelJoin', 'Ziv', V.code);
console.log('joined:', J.state, J.mode, '| home shows the live game:', call_('apiDuelHome', 'Aviv').playing.map(x => x.code).join() === V.code);
const zivPicks = '1:9000:2,0:40000:1,1:80000:0,1:120000:3', avivPicks = '1:25000:1,1:60000:2,0:100000:0,1:140000:3';
call_('apiDuelPoll', 'Ziv', V.code, progress('1:9000:2,0:40000:1'));
let P = call_('apiDuelPoll', 'Aviv', V.code, progress('1:25000:1'));
console.log('Aviv sees Ziv\'s picks:', P.them.p, '| her own:', P.mine.p);
P = call_('apiDuelPoll', 'Ziv', V.code, progress(''));
console.log('a reloaded phone keeps its picks:', P.mine.p, '(expect 1:9000:2,0:40000:1)');
call_('apiDuelPoll', 'Ziv', V.code, progress('1:9000:2,0:40000:1,1:80000:0,1:120000:3,1:1:1'));
console.log('five picks are ignored:', call_('apiDuelPoll', 'Ziv', V.code, null).mine.p);
call_('apiDuelPoll', 'Ziv', V.code, progress('1:9000'));
console.log('a pick without the option is ignored:', call_('apiDuelPoll', 'Ziv', V.code, null).mine.p);
call_('apiDuelPoll', 'Ziv', V.code, progress(zivPicks));
fails('talk result with 5 picks', () => call_('apiDuelFinish', 'Aviv', V.code, { correct: 5, total: 5, ms: 1, track: avivPicks + ',1:150000:0' }));
fails('talk result in the duel format', () => call_('apiDuelFinish', 'Aviv', V.code, { correct: 1, total: 1, ms: 1, track: '1:25000' }));
let F1 = call_('apiDuelFinish', 'Aviv', V.code, { correct: 3, total: 4, ms: 140000, track: avivPicks, missed: ['p:cat'], right: ['p:dog', 'p:cow', 'p:owl'] });
console.log('Aviv finished:', F1.state, '| xp', F1.xp, '(expect 32: 6 team words x2 + together 10 + team win 10)');
console.log('the home banner is gone for the kid who finished:', call_('apiDuelHome', 'Aviv').playing.length === 0, '| still there for the other:', call_('apiDuelHome', 'Ziv').playing.length === 1);
let F2 = call_('apiDuelFinish', 'Ziv', V.code, { correct: 3, total: 4, ms: 141000, track: zivPicks, missed: ['m:a1:red'], right: [] });
console.log('Ziv finished:', F2.state, '| winner', F2.winner, '| team', F2.team, '| xp', F2.xp, '| tracks visible', !!F2.host.track && !!F2.guest.track);
console.log('rows:', rowsOf('Aviv', 'talk').join(' '), '|', rowsOf('Ziv', 'talk').join(' '), '| review', /p:cat\|1/.test((sheets.Review.rows.find(r => r[0] === 'Aviv') || [])[1]));

// A game below the team-win line, the second game together that day (no together bonus)
V = call_('apiDuelInvite', 'Ziv', 'Aviv', 'talk');
call_('apiDuelJoin', 'Aviv', V.code);
call_('apiDuelPoll', 'Aviv', V.code, progress('1:9000:0,0:30000:1,1:50000:2,0:70000:3'));
P = call_('apiDuelFinish', 'Ziv', V.code, { correct: 2, total: 4, ms: 80000, track: '1:20000:1,0:40000:2,0:60000:3,1:80000:0' });
console.log('team of 4: xp', P.xp, '(expect 8)');
P = call_('apiDuelFinish', 'Aviv', V.code, { correct: 2, total: 4, ms: 81000, track: '1:9000:0,0:30000:1,1:50000:2,0:70000:3' });
console.log('closed:', P.state, P.winner, '| team', P.team);

// One kid leaves: the time limit closes the game with what was played
V = call_('apiDuelInvite', 'Ron', 'Ziv', 'talk');
call_('apiDuelJoin', 'Ziv', V.code);
call_('apiDuelFinish', 'Ron', V.code, { correct: 2, total: 2, ms: 60000, track: '1:30000:1,1:60000:2' });
clockShift += 400000;
P = call_('apiDuelPoll', 'Ron', V.code, null);
console.log('partner left:', P.state, P.winner, '| team', P.team, '| live games on the home screen:', call_('apiDuelHome', 'Ron').playing.length);
{ const ok = run("practiceDays('Ziv')['" + ctx.__day + "']") === true; console.log('talk counts for the duo streak:', ok); if (!ok) process.exitCode = 1; }

// A kid who stops before picking anything gets the team's words, but no together bonus
nextDay();
V = call_('apiDuelInvite', 'Aviv', 'Ron', 'talk');
call_('apiDuelJoin', 'Ron', V.code);
call_('apiDuelPoll', 'Ron', V.code, progress('1:9000:1'));
P = call_('apiDuelFinish', 'Aviv', V.code, { correct: 0, total: 0, ms: 20000, track: '' });
console.log('stopped before picking: xp', P.xp, '(expect 2: one team word, no together bonus)');
}

// ---- performance, phase 1: 6-hour cache with a version stamp, warm-up trigger, Tug of War tokens ----
{ // a block, so these names do not clash with the sections above
const fails = (label, f) => { try { f(); console.log('NOT REJECTED:', label); } catch (e) { console.log(label + ' ok:', e.message); } };
// Every table is cached for 6 hours
const putAll0 = cacheMock.putAll, ttls = new Set();
cacheMock.putAll = (o, t) => { ttls.add(t); return putAll0(o); };
run("clearCache(); ['Girls', 'Games', 'Log', 'Duels'].forEach(readTable)");
cacheMock.putAll = putAll0;
console.log('cache time:', [...ttls].join(), '(expect 21600)');
// A copy read while a write happens is not kept
run("clearCache(); var __race = true, __rtu = readTableUncached; readTableUncached = function (n) { var r = __rtu(n); if (n === 'Games' && __race) { __race = false; invalidate('Games'); } return r; }");
run("readTable('Games')");
const kept = run("cacheGet('Games') !== null");
run("readTableUncached = __rtu");
run("readTable('Games')");
console.log('stale copy dropped:', kept === false, '| the next read is cached:', run("cacheGet('Games') !== null") === true);
// A write invalidates after it is done, too (a read in between cannot keep the old row)
run("readTable('Settings'); setSetting('PerfProbe', 'x')");
console.log('settings fresh after a write:', run("getSetting('PerfProbe')") === 'x', '| cached again:', run("cacheGet('Settings') === null || cacheGet('Settings').some(function (r) { return r.Key === 'PerfProbe'; })"));
// The warm-up trigger: installed with the others, fills the cache by day, does nothing at night
console.log('triggers installed:', ['dailyReminder', 'weeklySummary', 'warmCache'].every(n => trigLog.includes(n)));
run("clearCache()");
const fmt0 = ctx.Utilities.formatDate;
ctx.Utilities.formatDate = (d, tz, f) => f === 'H' ? '23' : fmt0(d);
run("warmCache()");
const night = run("cacheGet('Games')") === null;
ctx.Utilities.formatDate = (d, tz, f) => f === 'H' ? '9' : fmt0(d);
run("warmCache()");
const day = run("WARM.tables.every(function (n) { return cacheGet(n) !== null; })");
ctx.Utilities.formatDate = fmt0;
console.log('warm-up: nothing at 23:00', night, '| all tables cached at 09:00', day);

// Tug of War: a token instead of the second PIN, a save id against double saves
nextDay();
const T = run("apiTugCheck('Ziv','4821')");
console.log('tug token:', /^\d{13}\.[A-Za-z0-9_-]{22}$/.test(T.token));
const tugRows = () => sheets.Games.rows.filter(r => r[3] === 'tug' && r[2] === ctx.__day).length;
const save = (cred, sid) => run("apiTugSave('Aviv','2694','Ziv'," + JSON.stringify(cred) + ",{correct:4,total:6},{correct:5,total:7}," + JSON.stringify(sid || '') + ")");
let S1 = save(T.token, 'tug-save-0001');
let S2 = save(T.token, 'tug-save-0001');
console.log('saved with the token:', S1.xp, S1.mateXp, '| sent again:', S2.again === true, S2.xp, S2.mateXp, '| rows', tugRows(), '(expect 2)');
fails('tug: a changed token', () => save(T.token.slice(0, -2) + 'xx'));
fails('tug: Ziv\'s token for Ron', () => run("apiTugSave('Aviv','2694','Ron'," + JSON.stringify(T.token) + ",{correct:1,total:2},{correct:1,total:2})"));
clockShift += 3 * 24 * 3600000;
fails('tug: an expired token', () => save(T.token));
clockShift -= 3 * 24 * 3600000;
const S3 = save('4821', 'tug-save-0002');
console.log('the PIN still works:', S3.xp >= 0 && S3.mateXp >= 0, '| rows', tugRows(), '(expect 4)');
}

// ---- The Wordrobe, phase 1: coins, Ask Chacho, the wardrobe, the Streak Shield ----
{ // a block, so these names do not clash with the sections above
const sp = { Aviv: '2694', Ziv: '4821', Ron: '7356' };
const call_ = (fn, who, ...args) => run(fn + '(' + [who, sp[who]].concat(args).map(a => JSON.stringify(a)).join(',') + ')');
const fails = (label, f) => { try { f(); console.log('NOT REJECTED:', label); } catch (e) { console.log(label + ' ok:', e.message); } };
const check = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
const xpOf = who => ['Games', 'Gates', 'Bonus'].reduce((a, t) => a + sheets[t].rows.slice(1).filter(r => r[1] === who)
  .reduce((b, r) => b + (Number(r[sheets[t].rows[0].indexOf('XP')]) || 0), 0), 0);
const year = ctx.__day.slice(0, 4);
ctx.__day = year + '-10-20';
run("setSetting('ShopOpens', '" + year + "-10-24')");
run("setSetting('ShopEarly', '')");

// Closed until the date; early names may shop
let S = call_('apiShop', 'Aviv');
check('closed before the date', S.open === false && S.opens === year + '-10-24');
fails('buy before the opening', () => call_('apiShopBuy', 'Aviv', 'bow-tie', '', ['Give me', 'the', 'Bow Tie', '.']));
run("setSetting('ShopEarly', 'Ron, aviv')");
check('early names may shop', call_('apiShop', 'Aviv').open === true && call_('apiShop', 'Ziv').open === false);
run("setSetting('ShopEarly', '')");
ctx.__day = year + '-10-24';

// Coins: every point and every XP
let D = call_('apiDashboard', 'Aviv');
S = call_('apiShop', 'Aviv');
check('coins = points + XP', S.coins.earned === D.stats.earned + xpOf('Aviv') && D.coins === S.coins.balance && S.coins.spent === 0,
  S.coins.earned + ' = ' + D.stats.earned + ' + ' + xpOf('Aviv'));
check('the shop is open on the date', S.open && D.shop.open && D.shop.season === 'halloween', JSON.stringify(D.shop));
check('the catalog', S.items.length === 45 && S.items.filter(i => i.season === 'halloween').every(i => i.available));

// Ask Chacho: the grade decides the price
const before = S.coins.balance;
let B = call_('apiShopBuy', 'Aviv', 'star-beanie', 'pink', ['Could', 'I', 'please', 'have', 'the', 'pink', 'Star Beanie', '?', 'Thank you!']);
check('15% for "Could I please ... ? Thank you!"', B.bought.paid === 102 && B.bought.pct === 15 && B.coins.balance === before - 102,
  B.bought.sentence + ' -> ' + B.bought.paid);
check('worn at once, in its color', JSON.stringify(B.wear) === '["star-beanie:pink"]', JSON.stringify(B.wear));
B = call_('apiShopBuy', 'Aviv', 'bow-tie', 'red', ['Give me', 'the', 'Bow Tie', '.']);
check('full price for "Give me the bow tie."', B.bought.paid === 80 && B.bought.n === 0 && JSON.stringify(B.wear) === '["star-beanie:pink","bow-tie"]', JSON.stringify(B.wear));
B = call_('apiShopBuy', 'Aviv', 'round-specs', '', ['I', 'want', 'the', 'Round Specs', 'please', '.']);
check('5% for "I want ..., please."', B.bought.paid === 86 && B.bought.sentence === 'I want the round specs, please.', B.bought.sentence);
B = call_('apiShopBuy', 'Aviv', 'spin', '', ['Can', 'I', 'have', 'the', 'Spin', 'please', '?']);
check('10% for "Can I have ..., please?" and the move is set', B.bought.paid === 72 && B.move === 'spin', B.bought.sentence);
fails('the same item twice', () => call_('apiShopBuy', 'Aviv', 'spin', '', ['Can', 'I', 'have', 'the', 'Spin', '?']));
fails('a color it does not come in', () => call_('apiShopBuy', 'Aviv', 'beret', 'green', ['Can', 'I', 'have', 'the', 'Beret', '?']));
fails('no question mark', () => call_('apiShopBuy', 'Aviv', 'heart-locket', '', ['Can', 'I', 'have', 'the', 'Heart Locket', '.']));
fails('the color after the item', () => call_('apiShopBuy', 'Aviv', 'beret', 'blue', ['Can', 'I', 'have', 'the', 'Beret', 'blue', '?']));
fails('two pleases', () => call_('apiShopBuy', 'Aviv', 'heart-locket', '', ['Could', 'I', 'please', 'have', 'the', 'Heart Locket', 'please', '?']));
fails('not enough coins', () => call_('apiShopBuy', 'Aviv', 'baby-dragon', '', ['May', 'I', 'have', 'the', 'Baby Dragon', '?', 'Thank you!']));
fails('an unknown item', () => call_('apiShopBuy', 'Aviv', 'unicorn', '', ['Give me', 'the', 'Unicorn', '.']));
ctx.__day = year + '-11-20';
// Seasonal items stay in the shop after their season (2026-11-01, no "gone soon" pressure); the season only puts them first.
const offSeason = call_('apiShop', 'Aviv');
check('after Halloween the drop items stay in the shop, no season shown', offSeason.items.find(i => i.id === 'tiny-ghost').available === true && !offSeason.season);
ctx.__day = year + '-10-25';
B = call_('apiShopBuy', 'Aviv', 'tiny-ghost', '', ["I'd like", 'the', 'Tiny Ghost', 'please', '.', 'Thank you!']);
check('12% for "I would like ..., please. Thank you!"', B.bought.paid === 132 && B.bought.n === 3, B.bought.sentence + ' ' + B.bought.paid);

// The wardrobe: owned items only, one per place
let W = call_('apiWear', 'Aviv', ['star-beanie:purple', 'round-specs', 'tiny-ghost'], 'spin');
check('wear owned items in a new color', JSON.stringify(W.wear) === '["star-beanie:purple","round-specs","tiny-ghost"]' && W.move === 'spin');
W = call_('apiWear', 'Aviv', ['star-beanie:blue'], '');
check('the drawn color is stored plain', JSON.stringify(W.wear) === '["star-beanie"]' && W.move === '');
fails('wear what she does not own', () => call_('apiWear', 'Aviv', ['wizard-hat'], ''));
fails('two items in one place', () => call_('apiWear', 'Aviv', ['star-beanie', 'star-beanie:pink'], ''));
fails('a color it does not come in (wear)', () => call_('apiWear', 'Aviv', ['round-specs:pink'], ''));
fails('a move she does not own', () => call_('apiWear', 'Aviv', [], 'moonwalk'));
call_('apiWear', 'Aviv', ['star-beanie:pink', 'bow-tie', 'tiny-ghost'], 'spin');
D = call_('apiDashboard', 'Aviv');
check('the dashboard pet wears it', D.pet && JSON.stringify(D.pet.wear) === '["star-beanie:pink","bow-tie","tiny-ghost"]' && D.pet.move === 'spin', JSON.stringify(D.pet && D.pet.wear));
const friend = call_('apiDuelHome', 'Ziv').friends.find(f => f.name === 'Aviv');
check('other kids see what her pet wears', friend && friend.pet && friend.pet.wear.length === 3 && friend.pet.move === 'spin', JSON.stringify(friend && friend.pet));

// The Streak Shield: one missed day per week is saved
const logRows = sheets.Log.rows, hd = logRows[0], col = n => hd.indexOf(n);
const shieldKid = 'Ron';
for (let i = logRows.length - 1; i >= 1; i--) if (logRows[i][col('Girl')] === shieldKid) logRows.splice(i, 1);
const addLog = date => { const r = []; r[col('Timestamp')] = new Date(); r[col('Girl')] = shieldKid; r[col('Date')] = date; r[col('DoneOn')] = date;
  r[col('Section')] = 'grammar'; r[col('Percent')] = 80; r[col('Points')] = 10; logRows.push(r); };
ctx.__day = run("weekStart('" + year + "-11-18')"); // a Sunday
const d0 = ctx.__day, dayN = n => run("addDays('" + d0 + "', " + n + ")");
[-7, -6, -5, -4, -3, -2, -1, 0, 1, 3].forEach(n => addLog(dayN(n))); // Tuesday (2) missed
ctx.__day = dayN(3);
run('clearCache()');
D = call_('apiDashboard', shieldKid);
check('without the shield the gap breaks the streak', D.stats.streak === 1 && D.stats.shield === false, D.stats.streak);
sheets.Shop.rows.push(sheets.Shop.rows[0].map(h => ({ Timestamp: new Date(), Girl: shieldKid, Date: dayN(3), Item: 'streak-shield', Price: 400, Paid: 400, Manners: 2 })[h] ?? ''));
run('clearCache()');
D = call_('apiDashboard', shieldKid);
check('with the shield Tuesday is saved', D.stats.streak === 10 && D.stats.shield === true && JSON.stringify(D.stats.saved) === JSON.stringify([dayN(2)]),
  D.stats.streak + ' saved ' + JSON.stringify(D.stats.saved));
addLog(dayN(4));
ctx.__day = dayN(5); run('clearCache()');
D = call_('apiDashboard', shieldKid);
check('today does not break it until the day is over', D.stats.streak === 11, D.stats.streak);
ctx.__day = dayN(6); run('clearCache()');
D = call_('apiDashboard', shieldKid);
check('a second missed day in a week: the newer one is saved, the older one breaks it', D.stats.streak === 2, D.stats.streak);
ctx.__day = dayN(9); addLog(dayN(8)); addLog(dayN(9)); run('clearCache()');
D = call_('apiDashboard', shieldKid);
check('next week the shield saves a day again', D.stats.streak === 2, D.stats.streak);

// Parent view: coins and the last purchases with the sentence
ctx.__day = year + '-10-26'; run('clearCache()');
const PA = run("apiParent('1234')").groups[0].girls.find(g => g.girl.name === 'Aviv');
check('parents see coins and purchases', PA.coins === call_('apiShop', 'Aviv').coins.balance && PA.bought.length === 3 && PA.bought[0].name === 'Tiny Ghost',
  JSON.stringify(PA.bought.map(b => b.name + ':' + b.paid + ':' + b.sentence)));
console.log('shop tab:', sheets.Shop.rows.length - 1, 'rows | wardrobe tab:', sheets.Wardrobe.rows.length - 1, 'rows');
}

// ---- The Wordrobe, phase 2: Second Chance, Word Saver, Shine = Memory, the Studio ----
{
const sp = { Aviv: '2694', Ziv: '4821', Ron: '7356' };
const call_ = (fn, who, ...args) => run(fn + '(' + [who, sp[who]].concat(args).map(a => JSON.stringify(a)).join(',') + ')');
const fails = (label, f) => { try { f(); console.log('NOT REJECTED:', label); } catch (e) { console.log(label + ' ok:', e.message); } };
const check = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
const year = ctx.__day.slice(0, 4);
const giveXp = (who, n) => sheets.Bonus.rows.push(sheets.Bonus.rows[0].map(h => ({ Timestamp: new Date(), Girl: who, Date: ctx.__day, Kind: 'test', XP: n, Ref: 'test-' + Math.random() })[h] ?? ''));
const at = d => { ctx.__day = d; run('clearCache()'); };
const plus = n => run("addDays('" + ctx.__day + "', " + n + ")");
at(year + '-10-27');
giveXp('Ziv', 6000); run('clearCache()');
if (!call_('apiDashboard', 'Ziv').pet) call_('apiSetPet', 'Ziv', 'fawn', 'Fern');
let S = call_('apiShop', 'Ziv');
check('the new upgrades are in the shop', ['second-chance', 'word-saver'].every(id => S.items.some(i => i.id === id && i.place === 'upgrade')));
check('every rare and epic item is made of words', S.items.filter(i => (i.rarity === 'rare' || i.rarity === 'epic') && i.place !== 'move' && i.place !== 'upgrade').every(i => i.words)
  && S.items.filter(i => i.words).length === 16, S.items.filter(i => i.words).length);
check('the Studio has four bases', S.bases.map(b => b.id + ':' + b.place + ':' + b.price).join(' ') === 'beanie:head:150 bow:head:120 scarf:neck:160 cape:back:220');

// Second Chance: half XP for a right second try, only with the upgrade
const xpRow = () => { const r = sheets.Games.rows, h = r[0]; return Number(r[r.length - 1][h.indexOf('XP')]); };
at(year + '-10-28');
call_('apiGameResult', 'Ziv', 'match', 'b1', 3, 5, ['m:b1:a', 'm:b1:b'], ['m:b1:c'], 2);
check('no Second Chance yet: the second tries earn nothing', xpRow() === 6, xpRow());
call_('apiShopBuy', 'Ziv', 'second-chance', '', ['Could', 'I', 'have', 'the', 'Second Chance', 'please', '?', 'Thank you!']);
call_('apiGameResult', 'Ziv', 'match', 'b1', 3, 5, ['m:b1:a', 'm:b1:b'], ['m:b1:c'], 2);
check('with Second Chance: 3 right (6 XP) + 2 second tries (2 XP)', xpRow() === 8, xpRow());
call_('apiGameResult', 'Ziv', 'spot', 'b1', 4, 5, ['s:b1:1'], [], 3);
check('more second tries than misses are ignored', xpRow() === 8, xpRow());
call_('apiGameResult', 'Ziv', 'build', 'b1', 5, 5, [], [], 0);
check('a perfect round still gets its bonus', xpRow() === 15, xpRow());

// Word Saver: her own deck; a saved word comes back tomorrow
fails('save without the Word Saver', () => call_('apiSaveWord', 'Ziv', 'm:b1:reluctant', true));
call_('apiShopBuy', 'Ziv', 'word-saver', '', ['May', 'I', 'have', 'the', 'Word Saver', '?']);
let V = call_('apiSaveWord', 'Ziv', 'm:b1:reluctant', true);
call_('apiSaveWord', 'Ziv', 'l:b1:3', true);
V = call_('apiSaveWord', 'Ziv', 'm:b1:reluctant', true);
check('saved once, in order', JSON.stringify(V.saved) === '["m:b1:reluctant","l:b1:3"]', JSON.stringify(V.saved));
check('a saved word joins the review tomorrow', run("JSON.stringify(readReview('Ziv')['m:b1:reluctant'])") === JSON.stringify({ box: 1, due: plus(1) }));
fails('save something that is not a game item', () => call_('apiSaveWord', 'Ziv', 'x:<b>', true));
V = call_('apiSaveWord', 'Ziv', 'l:b1:3', false);
check('unsave', JSON.stringify(V.saved) === '["m:b1:reluctant"]');
let D = call_('apiDashboard', 'Ziv');
check('the dashboard has the deck and the upgrades', JSON.stringify(D.games.saved) === '["m:b1:reluctant"]' && D.upgrades.second && D.upgrades.saver && !D.upgrades.shield,
  JSON.stringify(D.upgrades));
D = call_('apiGameResult', 'Ziv', 'mine', 'b1', 2, 2, [], ['m:b1:reluctant']);
check('a round of her saved words counts', xpRow() === 4 && D.gameXp === 4, xpRow());
check('kids without the deck do not get it', call_('apiDashboard', 'Ron').games.saved === null);

// Shine = Memory: collect the words, buy, fade, polish, keep for good
const band = run("kidBand(findGirl('Ziv'))");
let R = call_('apiShop', 'Ziv').words['rainbow-wings'];
const words = R.words.map(w => w[0]);
check('the recipe follows her level', band === 'b' && words.join(' ') === 'vivid soar spectrum plumage' && R.words.every(w => w[2] === 'new' && w[1]),
  band + ' ' + words.join(' '));
check('an A1-A2 kid gets the easier words', run("kidBand({ Level: 'a2' }) + kidBand({ Level: 'a1' }) + kidBand({ Level: 'b1-b2' }) + recipeOf('rainbow-wings', 'a').map(function (x) { return x[0]; }).join(' ')") === 'aabrainbow feather sky fly');
fails('buy an item made of words before collecting them', () => call_('apiShopBuy', 'Ziv', 'rainbow-wings', '', ['Could', 'I', 'have', 'the', 'Rainbow Wings', '?']));
fails('words that are not in the recipe', () => call_('apiWords', 'Ziv', 'rainbow-wings', ['magic'], []));
S = call_('apiWords', 'Ziv', 'rainbow-wings', ['vivid', 'soar', 'spectrum', 'plumage'], ['plumage']);
R = S.words['rainbow-wings'];
const mem = () => run("JSON.stringify(wordsOf('Ziv', true).memory)");
const M1 = JSON.parse(mem()), want = { vivid: [2, plus(3)], soar: [2, plus(3)], spectrum: [2, plus(3)], plumage: [1, plus(1)] };
check('collected: known words come back in 3 days, a missed one tomorrow', Object.keys(want).every(k => M1[k] && M1[k].box === want[k][0] && M1[k].due === want[k][1])
  && Object.keys(M1).length === 4 && R.words.every(w => w[2] === 'ok'), mem());
let B = call_('apiShopBuy', 'Ziv', 'rainbow-wings', '', ['Could', 'I', 'please', 'have', 'the', 'Rainbow Wings', '?', 'Thank you!']);
const shopRow = sheets.Shop.rows.find(r => r[sheets.Shop.rows[0].indexOf('Item')] === 'rainbow-wings' && r[1] === 'Ziv');
check('bought: worn, its words kept with the purchase', B.wear.indexOf('rainbow-wings') >= 0 && shopRow[sheets.Shop.rows[0].indexOf('Words')] === 'vivid soar spectrum plumage'
  && B.words['rainbow-wings'].shine === 100);
const d0 = ctx.__day;
at(plus(1));
D = call_('apiDashboard', 'Ziv');
check('a day later one word waits: the wings fade a little', D.pet.shine['rainbow-wings'] === 93 && D.polish.n === 1 && D.polish.items[0].shine === 93,
  JSON.stringify(D.pet.shine) + ' ' + JSON.stringify(D.polish));
at(run("addDays('" + d0 + "', 9)"));
S = call_('apiShop', 'Ziv');
check('later, more words wait and it fades more (never below 40)', S.words['rainbow-wings'].shine < 93 && S.words['rainbow-wings'].shine >= 40 && S.polish === 4,
  S.words['rainbow-wings'].shine + ' / ' + S.polish);
at(run("addDays('" + d0 + "', 60)"));
check('a long time later it stops at 40%', call_('apiShop', 'Ziv').words['rainbow-wings'].shine === 40);
S = call_('apiWords', 'Ziv', '', ['vivid', 'soar', 'spectrum', 'plumage'], []);
check('polished: it shines again', S.words['rainbow-wings'].shine === 100 && S.polish === 0, JSON.stringify(JSON.parse(mem())));
for (let i = 0; i < 4; i++) { at(run("addDays('" + ctx.__day + "', 30)")); S = call_('apiWords', 'Ziv', '', ['vivid', 'soar', 'spectrum', 'plumage'], []); }
check('after the last review the words are hers for good', S.words['rainbow-wings'].words.every(w => w[2] === 'mastered'), mem());
at(run("addDays('" + ctx.__day + "', 400)"));
check('and the wings shine forever', call_('apiShop', 'Ziv').words['rainbow-wings'].shine === 100);
const fz = call_('apiDuelHome', 'Aviv').friends.find(f => f.name === 'Ziv');
check('other kids see the shine', fz && fz.pet && fz.pet.shine && fz.pet.shine['rainbow-wings'] === 100, JSON.stringify(fz && fz.pet));

// The Studio: grading a description
const G = (t, b) => run('studioGrade(' + JSON.stringify(t) + ',' + JSON.stringify(b) + ')');
let g = G('A big sparkly purple velvet cape with tiny gold stars.', 'cape');
check('a full design', g.ok && g.n === 7 && g.spec.size === 'big' && g.spec.quality === 'sparkly' && g.spec.color === 'purple' && g.spec.material === 'velvet'
  && g.spec.psize === 'tiny' && g.spec.pcolor === 'gold' && g.spec.pattern === 'stars', JSON.stringify(g.spec));
g = G('a light blue scarf with dark green polka dots', 'scarf');
check('two-word colors and polka dots', g.ok && g.spec.color === 'light blue' && g.spec.pcolor === 'dark green' && g.spec.pattern === 'polka dots', JSON.stringify(g.spec));
const hint = (t, b, has) => { const r = G(t, b); check('hint for "' + t + '"', !r.ok && r.hint.indexOf(has) >= 0, r.hint); };
hint('a purple big cape', 'cape', '"a big purple cape"');
hint('a velvet purple cape', 'cape', 'color → material');
hint('a cape purple', 'cape', 'the color comes before the cape');
hint('a orange scarf', 'scarf', '"an orange scarf"');
hint('an pink bow', 'bow', 'Before a consonant sound we say "a": "a pink bow"');
hint('pink beanie', 'beanie', '"a pink beanie"');
hint('a pink cape with star', 'cape', '"with stars"');
hint('a pink cape stars', 'cape', 'Add "with"');
hint('a purpel cape', 'cape', 'Did you mean "purple"?');
hint('a pink and blue scarf', 'scarf', 'One color');
hint('a pink hat', 'beanie', 'not a hat');
hint('a cape', 'cape', 'Describe it');
hint('the pink cape', 'cape', '"a pink cape"');
hint('a pink cape with silver tiny stars', 'cape', '"with tiny silver stars"');
hint('a pink cape with stars and hearts', 'cape', 'One pattern');
hint('a pink scarf', 'cape', 'This one is a cape');
hint('a dark cape', 'cape', 'goes with a color');
hint('a big huge cape', 'cape', 'Choose "big" or "huge"');

// The Studio: making a design
at(year + '-10-21');
fails('the Studio before the opening', () => call_('apiDesign', 'Ziv', 'cape', 'a pink cape', true));
at(year + '-10-29');
const coins0 = call_('apiShop', 'Ziv').coins.balance;
fails('a design with a mistake', () => call_('apiDesign', 'Ziv', 'cape', 'a cape purple', true));
fails('a base Chacho does not have', () => call_('apiDesign', 'Ziv', 'hoodie', 'a pink hoodie', true));
B = call_('apiDesign', 'Ziv', 'cape', 'a big sparkly purple velvet cape with tiny gold stars', true);
const tok = B.bought.id;
check('made: paid, Perfect Fit, worn', tok === '~cape..big.sparkly.purple.velvet.tiny..gold.stars.p' && B.bought.perfect && B.coins.balance === coins0 - 220
  && B.wear.indexOf(tok) >= 0 && B.wear.indexOf('rainbow-wings') < 0, tok + ' ' + JSON.stringify(B.wear));
check('the design is in her shop', B.items.some(i => i.id === tok && i.design && i.name === 'a big sparkly purple velvet cape with tiny gold stars'));
fails('the same design twice', () => call_('apiDesign', 'Ziv', 'cape', 'a big sparkly purple velvet cape with tiny gold stars', false));
B = call_('apiDesign', 'Ziv', 'scarf', 'an orange scarf', true);
check('fewer than 3 words: no Perfect Fit', B.bought.perfect === false && B.bought.id === '~scarf....orange......', B.bought.id);
let W;
fails('two things on the back', () => call_('apiWear', 'Ziv', [tok, 'rainbow-wings'], ''));
W = call_('apiWear', 'Ziv', [tok, '~scarf....orange......'], '');
check('wear her designs', JSON.stringify(W.wear) === JSON.stringify([tok, '~scarf....orange......']), JSON.stringify(W.wear));
fails('a design she did not make', () => call_('apiWear', 'Ziv', ['~cape....pink.......p'], ''));
const fz2 = call_('apiDuelHome', 'Aviv').friends.find(f => f.name === 'Ziv');
check('friends see her designs', fz2 && fz2.pet.wear.indexOf(tok) >= 0);
at(year + '-10-30');
const PZ = run("apiParent('1234')").groups[0].girls.find(x => x.girl.name === 'Ziv');
check('parents see the design sentence', PZ.bought[0].sentence === 'An orange scarf.' && PZ.bought[1].sentence === 'A big sparkly purple velvet cape with tiny gold stars.',
  JSON.stringify(PZ.bought.map(b => b.sentence)));
console.log('words tab:', sheets.Words.rows.length - 1, 'rows');
}

// ---- Ask Chacho: the app grades requests exactly like the server ----
{
const html = fs.readFileSync('src/Index.html', 'utf8').split('\r\n').join('\n');
const body = html.slice(html.indexOf('function cocoGrade('), html.indexOf('\n}\n', html.indexOf('function cocoGrade(')) + 2);
const app = new vm.Script(body + '; cocoGrade').runInNewContext({});
const cases = [
  [['Could', 'I', 'please', 'have', 'the', 'pink', 'star beanie', '?', 'Thank you!'], 'Star Beanie', 'pink'],
  [['Give me', 'the', 'bow tie', '.'], 'Bow Tie', 'red'],
  [['Please', 'give me', 'the', 'bow tie', '.'], 'Bow Tie', ''],
  [['I', 'want', 'the', 'round specs', 'please', '.'], 'Round Specs', ''],
  [["I'd like", 'the', 'tiny ghost', 'please', '.', 'Thank you!'], 'Tiny Ghost', ''],
  [['May', 'I', 'have', 'the', 'candy-corn glasses', '?'], 'Candy-corn Glasses', ''],
  [['Can', 'I', 'have', 'the', 'beret', 'blue', '?'], 'Beret', 'blue'],
  [['Can', 'I', 'have', 'beret', '?'], 'Beret', ''],
  [['Can', 'I', 'want', 'the', 'beret', '?'], 'Beret', ''],
  [['Could', 'I', 'have', 'the', 'spin', '.'], 'Spin', ''],
  [['I', 'want', 'the', 'spin', '?'], 'Spin', ''],
  [['Could', 'I', 'please', 'have', 'the', 'wizard hat', 'please', '?'], 'Wizard Hat', ''],
  [['Thank you!', 'Could', 'I', 'have', 'the', 'wizard hat', '?'], 'Wizard Hat', ''],
  [[], 'Wizard Hat', ''],
  [['Could', 'I', 'have', 'the', 'wizard hat'], 'Wizard Hat', ''],
  [['the', 'wizard hat', '.'], 'Wizard Hat', ''],
];
let same = 0;
cases.forEach(([w, n, c]) => {
  const a = JSON.stringify(run('cocoGrade(' + JSON.stringify(w) + ',' + JSON.stringify(n) + ',' + JSON.stringify(c) + ')'));
  const b = JSON.stringify(app(w, n, c));
  if (a === b) same++; else console.log('FAIL: grade differs for', w.join(' '), '\n  server', a, '\n  app   ', b);
});
console.log((same === cases.length ? 'ok: ' : 'FAIL: ') + 'the app and the server grade ' + same + '/' + cases.length + ' requests the same');
}

// ---- The Studio: the app grades designs exactly like the server ----
{
const html = fs.readFileSync('src/Index.html', 'utf8').split('\r\n').join('\n');
const grab = name => { const i = html.indexOf('function ' + name + '('); return html.slice(i, html.indexOf('\n}\n', i) + 2); };
const app = new vm.Script(grab('studioWords') + grab('studioGrade') + '; studioGrade').runInNewContext({});
const cases = [
  ['a big sparkly purple velvet cape with tiny gold stars', 'cape'], ['A cute little pink beanie.', 'beanie'], ['an orange scarf', 'scarf'],
  ['a light blue scarf with dark green polka dots', 'scarf'], ['a gorgeous huge glowing rainbow silk bow with sparkly white hearts', 'bow'],
  ['a purple big cape', 'cape'], ['a velvet purple cape', 'cape'], ['a cape purple', 'cape'], ['a orange scarf', 'scarf'], ['an pink bow', 'bow'],
  ['pink beanie', 'beanie'], ['a pink cape with star', 'cape'], ['a pink cape stars', 'cape'], ['a purpel cape', 'cape'], ['a pink and blue scarf', 'scarf'],
  ['a pink hat', 'beanie'], ['a cape', 'cape'], ['the pink cape', 'cape'], ['a pink cape with silver tiny stars', 'cape'], ['a pink cape with stars and hearts', 'cape'],
  ['a pink scarf', 'cape'], ['a dark cape', 'cape'], ['a big huge cape', 'cape'], ['', 'bow'], ['a pink cape with', 'cape'], ['a pink cape with the stars', 'cape'],
  ['a pink cape with stars hearts', 'cape'], ['a pink stars cape', 'cape'], ['a pink cape with velvet stars', 'cape'], ['a pink cape cape', 'cape'],
  ['a a pink cape', 'cape'], ['an amazing grey wool beanie with snowflakes', 'beanie'], ['a golden leather bow', 'bow'], ['a pink cape with polka', 'cape'],
];
let same = 0;
cases.forEach(([t, b]) => {
  const a = JSON.stringify(run('studioGrade(' + JSON.stringify(t) + ',' + JSON.stringify(b) + ')')), c = JSON.stringify(app(t, b));
  if (a === c) same++; else console.log('FAIL: design grade differs for', t, '\n  server', a, '\n  app   ', c);
});
console.log((same === cases.length ? 'ok: ' : 'FAIL: ') + 'the app and the server grade ' + same + '/' + cases.length + ' designs the same');
cases.slice(23).forEach(([t, b]) => { const g = app(t, b); console.log('  ' + JSON.stringify(t) + ' -> ' + (g.ok ? 'ok n=' + g.n : g.hint)); });
}


// ---- Today's Mission: on by default (Girls.Missions = no keeps the link), missions as daily tasks, measured results, review, flags ----
{
const check = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
const fails = (label, f) => { try { f(); console.log('FAIL: not rejected: ' + label); } catch (e) { console.log('ok: ' + label + ' is rejected: ' + e.message); } };
const rows = name => sheets[name].rows.slice(1).map(r => Object.fromEntries(sheets[name].rows[0].map((h, i) => [h, r[i]])));
// The first topic of a section at a level that has a mission, or null.
const firstMission = (section, level) => run("(function () { var l = CATALOG['" + section + "']['" + level + "'] || []; for (var i = 0; i < l.length; i++) { var m = missionOf(l[i].u); if (m) return m; } return null; })()");
check('the server knows the missions', run('Object.keys(MISSION_INDEX).length') > 0 && run("missionOf('https://test-english.com/vocabulary/a2/words-with-prepositions-a2-english-vocabulary/').id") === 'a2v01');
// Start on a day whose next day (the first day after the level test) has missions at A2.
let start = run("addDays('" + ctx.__day + "', 30)");
while (!firstMission(run("sectionFor('" + run("addDays('" + start + "', 1)") + "')"), 'a2') || !firstMission(run("sectionFor('" + run("addDays('" + start + "', 2)") + "')"), 'a2')) start = run("addDays('" + start + "', 1)");
ctx.__day = start;
const G = run("apiAdminAddGroup('1234','Mission family','')");
const gid = G.created.link.split('g=')[1];
const T = run("apiAdminAddKid('1234','Tali','12','" + gid + "','a2')").created, U = run("apiAdminAddKid('1234','Uri','13','" + gid + "','b1')").created;
run("apiAdminAddKid('1234','Vered','12','" + gid + "','a2','no')");
const girl = n => rows('Girls').find(r => r.Name === n);
check('a new kid gets missions by default; the admin can keep one on the old link', !girl('Tali').Missions && girl('Vered').Missions === 'no' &&
  run("missionsOn(findGirl('Tali'))") === true && run("missionsOn(findGirl('Vered'))") === false, girl('Tali').Missions + '|' + girl('Vered').Missions);
const tali = (fn, ...a) => run(fn + '(' + ['Tali', T.pin].concat(a).map(x => JSON.stringify(x)).join(',') + ')');
const uri = (fn, ...a) => run(fn + '(' + ['Uri', U.pin].concat(a).map(x => JSON.stringify(x)).join(',') + ')');
tali('apiSubmit', tali('apiDashboard').levelTest.date, '', '', 'a2');
uri('apiSubmit', uri('apiDashboard').levelTest.date, '', '', 'b1');

// Day 1. Missions = no (the old way): the link as before.
ctx.__day = run("addDays('" + start + "', 1)");
run("setGirlField('Tali', 'Missions', 'no')");
let D = tali('apiDashboard'), day = D.week.find(w => w.isToday);
const m1 = firstMission(day.section, 'a2');
check('with Missions = no: no mission, the link as before', !day.mission && /test-english\.com/.test(day.url), JSON.stringify(day));
// By default (Missions empty): the same assignment opens as a mission (its topic is the first one, and it has a mission).
run("setGirlField('Tali', 'Missions', '')");
D = tali('apiDashboard'); day = D.week.find(w => w.isToday);
check('by default: the same topic opens as a mission', day.mission && day.mission.id === m1.id && day.mission.n === m1.n, JSON.stringify(day.mission) + ' ' + day.section);
const other = m1.id === 'a2g01' ? 'a2g02' : 'a2g01';
fails('a mission that is not the day\'s', () => tali('apiMissionResult', day.date, other, 10, m1.n, [], [], 200));
fails('a wrong number of questions', () => tali('apiMissionResult', day.date, m1.id, 5, m1.n - 2, [], [], 200));
fails('a mission played too fast', () => tali('apiMissionResult', day.date, m1.id, 5, m1.n, [], [], 12));
fails('a score above the total', () => tali('apiMissionResult', day.date, m1.id, m1.n + 1, m1.n, [], [], 200));
run("setGirlField('Uri', 'Missions', ' No ')");
fails('a kid with Missions = no', () => uri('apiMissionResult', day.date, m1.id, 5, m1.n, [], [], 200));
const q = n => 'x:' + m1.id + ':' + n, good = m1.n - 2;
const R = tali('apiMissionResult', day.date, m1.id, good, m1.n, [q(3), q(5), 'x:b1g01:2'], [q(1)], 412);
const L = rows('Log').filter(r => r.Girl === 'Tali' && r.Date === day.date)[0], pct = Math.round(good / m1.n * 100), pts = 10 + (pct >= 80 ? 5 : 0) + 3;
check('the Log row: measured score, the mission and its time', L && L.Mission === m1.id && Number(L.Seconds) === 412 && Number(L.Correct) === good &&
  Number(L.Total) === m1.n && Number(L.Percent) === pct && Number(L.Points) === pts && L.Section === day.section, JSON.stringify(L));
check('points like any task: 10, +5 for 80%+, +3 on the day', R.justEarned === pts, R.justEarned + ' vs ' + pts);
check('the day shows as done, with its time', R.week.find(w => w.date === day.date).done && R.week.find(w => w.date === day.date).seconds === 412);
const rev = run("readReview('Tali')");
check('the missed questions go to the review (only this mission\'s), a right one to the slow track', rev[q(3)] && rev[q(3)].box === 1 && rev[q(5)] && !rev['x:b1g01:2'] && rev[q(1)] && rev[q(1)].box === 11, JSON.stringify(rev));
fails('the same day twice', () => tali('apiMissionResult', day.date, m1.id, good, m1.n, [], [], 300));
// The parents' evening summary carries the dinner question.
run("appendRow('ParentPush', { Who: 'admin', Endpoint: 'https://push.example/mission-admin', Created: new Date(), Agent: 'test', Instant: 'no' })");
run('parentSummary()');
const msg = JSON.parse(cacheStore[run("endpointKey('https://push.example/mission-admin')")] || '{}');
check('the 21:00 summary asks the dinner question', (msg.body || '').indexOf('Ask Tali: ' + m1.q) >= 0, msg.body);
const P = run("apiParent('1234')").groups.find(g => g.id === gid).girls.find(x => x.girl.name === 'Tali');
check('parents see the mission and its minutes', P.recent[0].mission === m1.id && P.recent[0].seconds === 412, JSON.stringify(P.recent[0]));
check('a kid with Missions = no still logs a link as before', uri('apiSubmit', day.date, 7, 10, null).justEarned === 13);

// Day 2: a new assignment takes a topic that has a mission.
ctx.__day = run("addDays('" + day.date + "', 1)");
D = tali('apiDashboard'); day = D.week.find(w => w.isToday);
const m2 = firstMission(day.section, 'a2');
check('a new day gets a topic with a mission', day.mission && day.mission.id === m2.id, JSON.stringify(day));
check('the missed questions are due the next day', D.games.review.indexOf(q(3)) >= 0 && D.games.review.indexOf(q(5)) >= 0, JSON.stringify(D.games.review));
const GR = tali('apiGameResult', 'review', 'a2', 1, 2, [q(5)], [q(3)], 0);
const rev2 = run("readReview('Tali')");
check('a Mission review round moves the questions on, with game XP', rev2[q(3)].box === 2 && rev2[q(5)].box === 1 && GR.gameXp === 2, JSON.stringify(rev2));
fails('a review round longer than 10 questions', () => tali('apiGameResult', 'review', 'a2', 10, 14, [], [], 0));
tali('apiFlag', m1.id, q(3), 'the <b>answer</b> looks wrong');
const F = rows('Flags').filter(r => r.Girl === 'Tali')[0];
check('"Something wrong here?" is kept for the owner', F && F.Mission === m1.id && F.Item === q(3) && F.Note === 'the banswer/b looks wrong', JSON.stringify(F));
// v15 removes the old pilot setting from a sheet that still has it.
run("setSetting('MissionPilot', 'all'); PropertiesService.getScriptProperties().setProperty('setup', 'v14'); CacheService.getScriptCache().put('SETUP', 'v14', 60); ensureSetup()");
check('the v15 setup removes the old MissionPilot setting', run("getSetting('MissionPilot')") === null && run("getSetting('ReminderHour')") !== null &&
  run("PropertiesService.getScriptProperties().getProperty('setup')") === run('SETUP_VERSION'));
}

// ---- the Writer's Desk (Missions.js): writing days give a writing mission; the text is kept, safe, shown and marked ----
{
const check = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
const fails = (label, f) => { try { f(); console.log('FAIL: not rejected: ' + label); } catch (e) { console.log('ok: ' + label + ' is rejected: ' + e.message); } };
const rows = name => sheets[name].rows.slice(1).map(r => Object.fromEntries(sheets[name].rows[0].map((h, i) => [h, r[i]])));
const day0 = ctx.__day;
run('REQ_APP = null');   // direct calls, not through doPost (an earlier doPost test left the version of its call)
const G = run("apiAdminAddGroup('1234','Writing family','')"), gid = G.created.link.split('g=')[1];
const W = run("apiAdminAddKid('1234','Wendy','9','" + gid + "','a1')").created;
const wendy = (fn, ...a) => run(fn + '(' + ['Wendy', W.pin].concat(a).map(x => JSON.stringify(x)).join(',') + ')');
wendy('apiSubmit', wendy('apiDashboard').levelTest.date, '', '', 'a1');
let d = run("addDays('" + day0 + "', 1)");
while (run("sectionFor('" + d + "')") !== 'writing') d = run("addDays('" + d + "', 1)");
ctx.__day = d;
let D = wendy('apiDashboard'), day = D.week.find(w => w.isToday);
check('a writing day gives a Writer\'s Desk mission', day.section === 'writing' && day.mission && /^a1w\d\d$/.test(day.mission.id), JSON.stringify(day));
const post = body => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify(body) } }) + ').getContent()'));
const viaApp = v => post({ fn: 'apiDashboard', args: ['Wendy', W.pin], v }).data.week.find(w => w.isToday);
check('an app too old for the Writer\'s Desk gets the link that day, a new one the mission', !viaApp('2026.10.30').mission && /test-english/.test(viaApp('2026.10.30').url) &&
  viaApp(run('WRITING.minApp')).mission.id === day.mission.id);
run('REQ_APP = null');
const m = run("missionOf('" + day.url + "')");
check('the index knows the write question and its task', m.wr && Object.keys(m.wr).length === 1 && Number(Object.keys(m.wr)[0]) === m.n, JSON.stringify(m.wr));
const wq = Number(Object.keys(m.wr)[0]);
const long = 'I like it. '.repeat(60);
wendy('apiMissionResult', day.date, m.id, m.n - 1, m.n, [], [], 260, [
  { n: wq, text: '=HYPERLINK("http://x","<b>hi</b>") my  sister\n is funny', first: '=1+1', checks: '3 of 4' },
  { n: wq, text: 'a second copy of the same question', checks: '4 of 4' },
  { n: 2, text: 'not a write question', checks: '4 of 4' },
  { n: wq + 1, text: long, checks: 'lots' }
]);
const Wr = rows('Writing').filter(r => r.Girl === 'Wendy');
check('one row for the one write question, nothing for other numbers', Wr.length === 1 && Number(Wr[0].Item) === wq && Wr[0].Mission === m.id, JSON.stringify(Wr));
check('the text is one line, without markup, and never a formula in the sheet', /^'=/.test(Wr[0].Text) && !/[<>\n]/.test(Wr[0].Text) && /^'=/.test(Wr[0].First) && Wr[0].Checks === '3 of 4' && Wr[0].Prompt === m.wr[wq], JSON.stringify(Wr[0]));
check('the row has an id the teacher can use, and the level', /^w[0-9a-f]{9}$/.test(Wr[0].Id) && Wr[0].Level === 'a1');
D = wendy('apiDashboard');
check('the kid sees her writing, the formula guard taken off', D.writing.length === 1 && D.writing[0].text.indexOf('=HYPERLINK(') === 0 && D.writing[0].prompt === m.wr[wq] && !D.writing[0].comment, JSON.stringify(D.writing));
const P = run("apiParent('1234')").groups.find(g => g.id === gid).girls.find(x => x.girl.name === 'Wendy');
check('the parents see it too, with the first try', P.writing.length === 1 && P.writing[0].first === '=1+1' && P.writing[0].checks === '3 of 4');
// The teacher: no names, a mark and a preset note; a wrong code or a made-up mark is refused.
run("setSetting('TeacherCode', '515151')");
Object.keys(cacheStore).filter(k => k.startsWith('F:')).forEach(k => delete cacheStore[k]);
fails('the writing list with a wrong teacher code', () => run("apiTeacherWriting('000000')"));
Object.keys(cacheStore).filter(k => k.startsWith('F:')).forEach(k => delete cacheStore[k]);
const TL = run("apiTeacherWriting('515151')");
const mine = TL.items.find(x => x.id === Wr[0].Id);
check('the teacher sees the piece, without the kid\'s name', mine && JSON.stringify(TL).indexOf('Wendy') < 0 && TL.marks.length === 3 && TL.comments.length >= 5, JSON.stringify(mine));
fails('a mark that is not on the list', () => run("apiTeacherMark('515151', '" + Wr[0].Id + "', 'gold', 0)"));
fails('a piece that is not there', () => run("apiTeacherMark('515151', 'wnothere12', 'good', 0)"));
const MK = run("apiTeacherMark('515151', '" + Wr[0].Id + "', 'star', 1)");
check('the teacher marks it with a preset note', MK.ok && MK.item.markLabel === 'Excellent' && MK.item.comment === TL.comments[1]);
D = wendy('apiDashboard');
check('the kid sees the mark and the note', D.writing[0].markLabel === 'Excellent' && D.writing[0].comment === TL.comments[1] && D.writing[0].marked === ctx.__day, JSON.stringify(D.writing[0]));
check('another kid never gets her writing', JSON.stringify(run("apiDashboard('Aviv', '" + String(sheets.Girls.rows.find(r => r[0] === 'Aviv')[2]) + "')").writing || []).indexOf('HYPERLINK') < 0);
check('the teacher\'s mark is in the audit trail', sheets.Audit.rows.some(r => r[2] === 'teacher' && r[5] === 'writing mark'));
// An old app (no writing argument) still saves its mission.
ctx.__day = run("addDays('" + d + "', 1)");
D = wendy('apiDashboard'); day = D.week.find(w => w.isToday);
if (day && day.mission) { const m2 = run("missionOf('" + day.url + "')"); const R2 = wendy('apiMissionResult', day.date, m2.id, m2.n, m2.n, [], [], 200); check('a mission without writing still saves', R2.justEarned > 0); }
// Deleting the kid deletes her writing; the retention sweep removes pieces older than a year.
const gpin = sheets.Groups.rows.find(r => r[0] === gid)[2];
run("apiDeleteData('g:" + gid + ":" + gpin + "', '', 'Wendy', 'DELETE')");
check('deleting the kid deletes her writing', !rows('Writing').some(r => r.Girl === 'Wendy'));
const wh = sheets.Writing.rows[0];
sheets.Writing.rows.push(wh.map(h => (h === 'Date' ? '2024-01-01' : h === 'Girl' ? 'Ziv' : h === 'Id' ? 'wold000001' : h === 'Text' ? 'old' : '')),
  wh.map(h => (h === 'Date' ? run('today()') : h === 'Girl' ? 'Ziv' : h === 'Id' ? 'wnew000001' : h === 'Text' ? 'new' : '')));
run("invalidate('Writing')");
const sw = JSON.parse(run('JSON.stringify(retentionSweep())'));
check('retention: writing older than a year goes, the new piece stays', sw.writing === 1 && rows('Writing').some(r => r.Id === 'wnew000001') && !rows('Writing').some(r => r.Id === 'wold000001'), JSON.stringify(sw));
sheets.Writing.rows = sheets.Writing.rows.filter(r => r[1] !== 'wnew000001');
run("invalidate('Writing')");
ctx.__day = day0;
}

// ---- the friends' pilot (Pilot.js) ----
{
const check = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
const fails = (label, f) => { try { f(); console.log('FAIL: not rejected: ' + label); } catch (e) { console.log('ok: ' + label + ' is rejected: ' + e.message); } };
const rows = name => sheets[name].rows.slice(1).map(r => Object.fromEntries(sheets[name].rows[0].map((h, i) => [h, r[i]])));
const J = (code, data) => run('JSON.stringify(apiJoin(' + JSON.stringify(code) + ',' + JSON.stringify(data) + '))');
const fam = { family: 'Levi', parent: 'Dana', parentPin: '5566', email: '', consent: true, kids: [{ name: 'Shira', grade: 5 }, { name: 'Tali', grade: 9 }] };
run("setSetting('InviteCode', 'friends'); setSetting('InviteOpen', 'no')");
check('a closed invite link says so', run("apiJoinCheck('friends').ok") === false);
fails('joining on a closed link', () => J('friends', fam));
run("setSetting('InviteOpen', 'yes')");
fails('joining with a wrong code', () => J('nope', fam));
fails('joining without consent', () => J('friends', Object.assign({}, fam, { consent: false })));
const r = JSON.parse(J('friends', fam));
const g = rows('Groups').find(x => x.Id === r.groupId);
check('a family joins: group with its parent code, consent and join time', g && g.ParentPIN === r.parentPin && g.Consent && g.Joined && g.Parent === 'Dana', JSON.stringify(g));
check('the parents code is made by the server: 6 digits, not the one an old app sent', /^\d{6}$/.test(r.parentPin) && r.parentPin !== '5566', r.parentPin);
setCode(r.groupId, '5566');
check('a taken kid name gets the family initial', r.kids[1].name === 'Tali L.' && r.kids[0].name === 'Shira', JSON.stringify(r.kids));
const noa = rows('Girls').find(x => x.Name === 'Shira');
check('the grade sets the starting level, one below the curriculum band (grade 5 A1, grade 9 B1)', noa.Level === 'a1' && rows('Girls').find(x => x.Name === 'Tali L.').Level === 'b1');
check('a sign-up never compares codes (no "taken" answer to learn codes from)', !/תפוס|getSetting\('AdminPIN'\)|ParentPIN\) ===/.test(run('apiJoin.toString()')));
const pp = run("apiParent(__fc('5566'))").groups[0].girls;
check('a parent sees each kid\'s code, to send her link again', pp.length === 2 && pp.every(k => /^\d{4}$/.test(k.pin)) && pp.find(k => k.girl.name === 'Shira').pin === r.kids[0].pin);
const nd = run(`apiDashboard('Shira', '${r.kids[0].pin}')`);
check('a new kid starts with the in-app level test', !!nd.levelTest && nd.girl.inApp === true);
fails('a level test that is not finished', () => run(`apiPlacement('Shira', '${r.kids[0].pin}', 'A', 'a2', 1, 3, '{}')`));
const pd = run(`apiPlacement('Shira', '${r.kids[0].pin}', 'A', 'b1', 14, 20, JSON.stringify({ start: 'a2', blocks: [] }))`);
check('the level test sets the level and opens the app', !pd.levelTest && pd.girl.level === 'b1' && pd.placement && pd.placement.a.label === 'B1' && !pd.placement.due, JSON.stringify(pd.placement));
fails('a second first test', () => run(`apiPlacement('Shira', '${r.kids[0].pin}', 'A', 'a2', 14, 20, '{}')`));
const day0 = ctx.__day; ctx.__day = run(`addDays('${day0}', 26)`); run('clearCache()');
check('the retest is due after four weeks', run(`apiDashboard('Shira', '${r.kids[0].pin}')`).placement.due === true);
const rd = run(`apiPlacement('Shira', '${r.kids[0].pin}', 'B', 'b1-b2', 17, 20, '{}')`);
check('the retest is kept and does not change the level', rd.placement.b.label === 'B1+' && rd.girl.level === 'b1' && !rd.placement.due);
ctx.__day = day0;
run(`apiFeedback(__fc('5566'), 'The kids love the duel', 5)`);
check('a parent\'s feedback is kept', rows('Feedback').some(f => f.Who === r.groupId && f.Score === 5 && /duel/.test(f.Text)));
fails('feedback with a wrong parent code', () => run(`apiFeedback('9999', 'hi', 3)`));
run("setSetting('TeacherCode', '424242')");
fails('a teacher note with a wrong code', () => run(`apiTeacherFlag('111111', 'a2g01', 'x:a2g01:2', 'hm')`));
Object.keys(cacheStore).filter(k => k.startsWith('F:')).forEach(k => delete cacheStore[k]);
run(`apiTeacherFlag('424242', 'a2g01', 'x:a2g01:2', 'two answers work here')`);
check('the teacher\'s note goes to Flags', rows('Flags').some(f => f.Girl === 'Teacher' && f.Note === 'two answers work here'));
const st = run(`apiPilotStats('1234')`);
const lf = st.families.find(f => f.id === r.groupId);
check('the admin board lists the family and its funnel', lf && lf.kids.length === 2 && lf.kids[0].placed && st.totals.placed >= 1 && st.feedback.length >= 1 && st.teacherFlags >= 1, JSON.stringify(st.totals));
const old = st.families.find(f => f.before);
check('the families from before the link are on the board too', old && old.joined === run("String(getSetting('PilotFrom'))").slice(0, 10) && old.day >= 1 && !lf.before, JSON.stringify(old && { joined: old.joined, day: old.day }));
check('the public link is the new address', run('publicUrl()') === 'https://coco.coachkrispel.com/');
run("setSetting('PublicUrl', 'https://yanivkrispel-cyber.github.io/english-quest/'); PropertiesService.getScriptProperties().setProperty('setup', 'v17'); CacheService.getScriptCache().put('SETUP', 'v17', 60); ensureSetup()");
check('the v18 setup moves an old GitHub Pages link to the new address', run("getSetting('PublicUrl')") === 'https://coco.coachkrispel.com/');
fails('the board for a parent', () => run(`apiPilotStats(__fc('5566'))`));
check('the admin closes the invite link', run(`apiPilotInvite('1234', false, '')`).invite.open === false);
// Writing Fridays: a kid with missions gets a mission (Use of English or grammar), not a link.
const w = run("JSON.stringify(nextExercise('writing', 'a2', {}, true))");
check('a writing day gives a mission to a kid with missions', !!run('missionOf(' + JSON.stringify(JSON.parse(w).url) + ')'), w);
const c1 = run("JSON.stringify(nextExercise('use-of-english', 'c1', {}, true))");
check('C1 (no Use of English) gets a grammar mission', JSON.parse(c1).section === 'grammar' && !!run('missionOf(' + JSON.stringify(JSON.parse(c1).url) + ')'), c1);
}

// ---- Talk to Chacho (Chat.js) ----
{
const check = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
const fails = (label, f) => { try { f(); console.log('FAIL: not rejected: ' + label); } catch (e) { console.log('ok: ' + label + ' is rejected: ' + e.message); } };
const rows = name => sheets[name].rows.slice(1).map(r => Object.fromEntries(sheets[name].rows[0].map((h, i) => [h, r[i]])));
const C = (id, turns, voice, tiles, said, sec) => run(`apiChatResult('Aviv', '2694', ${JSON.stringify(id)}, ${turns}, ${voice}, ${tiles}, true, ${JSON.stringify(said || [])}, ${sec || 60})`);
run("setGirlFields('Aviv', { Mic: 'yes' })");   // the parents turned the microphone on (Safety.js); without it nothing said is kept
const coins0 = run("coinsOf(findGirl('Aviv')).earned");
fails('a talk with a made-up id', () => C('xa1g01', 4, 4, 0));
fails('more answers than turns', () => C('ta1g01', 4, 4, 1));
fails('a talk of nine turns', () => C('ta1g01', 9, 9, 0));
fails('a talk that took five seconds', () => C('ta1g01', 4, 4, 0, [], 5));
const d1 = C('ta1g01', 4, 3, 1, ['yes i am happy', '=SUM(1) she is small', 'my shirt is blue']);
check('a mission talk gives 3 XP a spoken answer and 1 a tile', d1.chatXp === 10, d1.chatXp);
const r1 = rows('Chats').slice(-1)[0];
check('the row keeps the summary and what was heard, cleaned', r1.Talk === 'ta1g01' && r1.Where === 'mission' && r1.Voice === 3 && r1.Tiles === 1 && r1.Mic === 'yes' &&
  r1.Said === 'yes i am happy | SUM(1) she is small | my shirt is blue', JSON.stringify(r1));
check('the same talk again the same day gives nothing', C('ta1g01', 4, 4, 0).chatXp === 0);
const d2 = C('sa101', 4, 4, 0, ['chocolate please', 'a big one please', 'i have five coins and i want two ice creams']);
check('a home scene all aloud gets the bonus', d2.chatXp === 15 && d2.chat.homeToday === true, d2.chatXp);
check('a second home scene the same day is practice', C('sa102', 3, 3, 0).chatXp === 0);
const d3 = C('ta1g02', 4, 4, 0);
check('the day cap holds (30)', d3.chatXp === 5 && d3.chat.todayXp === 30, d3.chatXp);
check('the dashboard counts the week and keeps the longest sentence', d3.chat.week === 5 && d3.chat.weekVoice === 5 && d3.chat.voiceDays === 1 &&
  d3.chat.best === 'i have five coins and i want two ice creams' && d3.chat.homeDone.indexOf('sa101') >= 0, JSON.stringify(d3.chat));
check('talk XP is coins and pet XP', run("coinsOf(findGirl('Aviv')).earned") - coins0 === 30);
const b = run("apiPilotStats('1234')").chat.find(k => k.name === 'Aviv');
check('the admin board shows who talks aloud', b && b.week === 1 && b.talks === 5 && b.micPct === 100 && b.voicePct > 80, JSON.stringify(b));
}

// ---- the audit trail (Audit.js) ----
{
const check = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
const fails = (label, f) => { try { f(); console.log('FAIL: not rejected: ' + label); } catch (e) { console.log('ok: ' + label + ' is rejected: ' + e.message); } };
// Opens wait in the cache until auditFlush (the warmCache trigger, or the admin reading the trail).
const rows = () => (run('auditFlush()'), sheets.Audit.rows.slice(1)).map(r => Object.fromEntries(sheets.Audit.rows[0].map((h, i) => [h, r[i]])));
Object.keys(cacheStore).filter(k => k.startsWith('AO:') || k.startsWith('F:')).forEach(k => delete cacheStore[k]);
const n0 = rows().length;
const post = (fn, args, dev) => JSON.parse(run(`doPost({postData:{contents:${JSON.stringify(JSON.stringify({ fn, args, dev }))}}}).getContent()`));
post('apiDashboard', ['Ziv', '4821'], 'iPhone, app');
post('apiDashboard', ['Ziv', '4821'], 'iPhone, app');
const opens = rows().slice(n0).filter(r => r.Who === 'Ziv' && r.Action === 'open');
check('a kid open is kept once per half hour, with the device', opens.length === 1 && opens[0].Device === 'iPhone, app' && opens[0].Role === 'kid' && opens[0].Group, JSON.stringify(opens));
post('apiDashboard', ['Ziv', '4821'], 'Android phone, browser');
check('the same kid on another phone is a second open', rows().slice(n0).filter(r => r.Who === 'Ziv' && r.Action === 'open').length === 2);
post('apiDashboard', ['Ron', '7356'], 'Mozilla/5.0 (X11; Linux) something long');
check('a made-up device label is not kept', rows().slice(-1)[0].Who === 'Ron' && rows().slice(-1)[0].Device === '');
post('apiDashboard', ['Ron', '0000'], 'Computer, browser');
const w = rows().slice(-1)[0];
check('a wrong PIN is kept, without the PIN', w.Action === 'wrong PIN' && w.Who === 'Ron' && w.Ok === 'no' && w.Detail === '1 try' && !JSON.stringify(w).includes('0000'), JSON.stringify(w));
const nW = sheets.Audit.rows.length;
for (let i = 0; i < 7; i++) post('apiDashboard', ['Ron', '0000'], 'Computer, browser');
check('wrong PINs are not written during the call', sheets.Audit.rows.length === nW);
check('the next seven are one line that says the lock', rows().slice(-1)[0].Detail === '7 tries, then locked for 15 minutes' && rows().length === nW, rows().slice(-1)[0].Detail);
const nU = rows().length, fU = Object.keys(cacheStore).filter(k => k.startsWith('F:')).length;
for (let i = 0; i < 12; i++) post('apiDashboard', ['Nobody' + i, '1111'], 'Computer, browser');
check('names that do not exist keep nothing: no audit line, no lockout key', rows().length === nU && Object.keys(cacheStore).filter(k => k.startsWith('F:')).length === fU &&
  /Wrong PIN/.test(post('apiDashboard', ['Nobody', '1111']).error));
const before = rows().length;
post('apiDashboard', ['Ron', '0000'], 'Computer, browser');
check('tries while locked add nothing', rows().length === before);
Object.keys(cacheStore).filter(k => k.startsWith('F:')).forEach(k => delete cacheStore[k]);
post('apiParent', [famCred('5566').replace(/5566$/, '9999')], 'Computer, browser');
post('apiParent', ['1234'], 'Android phone, app');
run("REQ_DEV = ''");
check('wrong parent code and the admin open are kept', rows().some(r => r.Role === 'parent' && r.Action === 'wrong code' && r.Who === 'Levi') && rows().slice(-2).some(r => r.Role === 'admin' && r.Action === 'open'));
// perf phase 2: an open waits in the cache (no sheet write in the call), carries the phone's last open, and calls are timed.
Object.keys(cacheStore).filter(k => k.startsWith('AO:')).forEach(k => delete cacheStore[k]);
const nRaw = sheets.Audit.rows.length;
JSON.parse(run(`doPost({postData:{contents:${JSON.stringify(JSON.stringify({ fn: 'apiDashboard', args: ['Aviv', '2694'], dev: 'iPad, app', open: '1.4s saved' }))}}}).getContent()`));
check('an open is not written during the call', sheets.Audit.rows.length === nRaw);
const lo = rows().filter(r => r.Who === 'Aviv' && r.Action === 'open').pop() || {};
check('the flush writes it with the last open', lo.Detail === 'last open 1.4s saved' && lo.Device === 'iPad, app' && lo.Timestamp instanceof Date, JSON.stringify(lo));
Object.keys(cacheStore).filter(k => k.startsWith('AO:')).forEach(k => delete cacheStore[k]);
post('apiDashboard', ['Aviv', '2694'], 'iPad, app');
run("REQ_OPEN = cleanOpen('2.0s server; DROP')");
check('a made-up open measure is not kept', run('REQ_OPEN') === '' && (rows().filter(r => r.Who === 'Aviv' && r.Action === 'open').pop() || {}).Detail === '');
const pf = run("apiAudit('1234', 7)").perf || [];
check('the admin sees the server times', pf.some(p => p.fn === 'apiDashboard' && p.n > 0) && pf.some(p => p.fn === 'apiDashboard.build'), JSON.stringify(pf.slice(0, 3)));
run("apiAdminSettings('1234', 17, 20)");
const rh = rows().filter(r => r.Action === 'reminder hours').pop() || {};
check('an admin change is kept', rh.Role === 'admin' && rh.Detail === 'default 17:00', rh.Detail);
run("apiPilotInvite('1234', true, '')"); run("apiPilotInvite('1234', false, '')");
check('opening and closing the invite link are kept', rows().slice(-2).map(r => r.Detail).join('|') === 'opened|closed');
const nJ = rows().length; run("apiJoinCheck('nope')"); run("apiJoinCheck('nope')");
check('a refused invite is kept once', rows().slice(nJ).filter(r => r.Action === 'invite refused').length === 1);
const cell = (sh, row, col, value) => ({ value, range: { getSheet: () => ({ getName: () => sh, getRange: (r, c) => ({ getValue: () => sheets[sh].rows[r - 1][c - 1] }) }),
  getA1Notation: () => String.fromCharCode(64 + col) + row, getNumRows: () => 1, getNumColumns: () => 1, getColumn: () => col, getRow: () => row } });
run('onEdit(__e)', ctx.__e = cell('Girls', 2, 3, '9999'));
ctx.__e = cell('Girls', 2, 3, '9999'); run('onEdit(__e)');
let e1 = rows().slice(-1)[0];
check('a hand edit of a PIN is kept without the value', e1.Role === 'owner' && e1.Detail === 'Girls!C2 (PIN)', e1.Detail);
ctx.__e = cell('Girls', 2, 4, 'b1'); run('onEdit(__e)');
check('a hand edit of a level keeps the value', rows().slice(-1)[0].Detail === 'Girls!D2 (Level) = b1', rows().slice(-1)[0].Detail);
ctx.__e = cell('Audit', 2, 4, 'x'); const nA = rows().length; run('onEdit(__e)');
check('edits in the Audit tab itself are not kept', rows().length === nA);
fails('the audit for a parent', () => run("apiAudit(__fc('5566'), 7)"));
const a = run("apiAudit('1234', 30)");
check('the timeline is newest first', a.events.every((e, i) => !i || a.events[i - 1].at >= e.at));
check('it merges practice with the trail', a.events.some(e => e.action === 'game') && a.events.some(e => e.action === 'open') && a.events.some(e => e.action === 'talk with Chacho'),
  [...new Set(a.events.map(e => e.action))].join(','));
const fam = a.families.find(f => f.kidOpens >= 3);
check('the family summary counts opens and devices', fam && fam.devices.includes('iPhone, app') && fam.wrong >= 1 && fam.last, JSON.stringify(fam));
check('the device split counts people per device', a.devices['iPhone, app'] >= 1 && a.devices['Android phone, app'] === 1, JSON.stringify(a.devices));
check('the days are capped at 30', run("apiAudit('1234', 400)").days === 30);
}

// ---- Chacho's Nest (Nest.js) ----
{
const check = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
const fails = (label, f) => { try { f(); console.log('FAIL: not rejected: ' + label); } catch (e) { console.log('ok: ' + label + ' is rejected: ' + e.message); } };
const units = run('JSON.stringify(nestUnits())') ? JSON.parse(run('JSON.stringify(nestUnits())')) : [];
run("apiPilotInvite('1234', true, 'nestcode')");
const j = run(`apiJoin('nestcode', ${JSON.stringify({ family: 'Nesty', parent: 'Mia', parentPin: '7788', consent: true, kids: [{ name: 'Tali', age: 4 }, { name: 'Omer', age: 7 }, { name: 'Gal', grade: 5 }] })})`);
setCode(j.groupId, '7788');
check('a family joins with two Nest kids and a school kid', j.kids.length === 3 && j.kids[0].nest && j.kids[0].age === 4 && !j.kids[2].nest, JSON.stringify(j.kids.map(k => k.name + ':' + k.nest)));
fails('an age outside 2 to 7 with no grade', () => run(`apiJoin('nestcode', ${JSON.stringify({ family: 'Baby', parent: 'Rui', parentPin: '7789', consent: true, kids: [{ name: 'Tiny', age: 1 }] })})`));
const girl = n => run(`JSON.stringify(findGirl('${n}'))`) && JSON.parse(run(`JSON.stringify(findGirl('${n}'))`));
const TALI = j.kids[0].name, OMER = j.kids[1].name, GAL = j.kids[2].name;
const tali = girl(TALI), omer = girl(OMER), gal = girl(GAL);
check('Nest kids keep their real age and the nest level', tali.Level === 'nest' && Number(tali.Age) === 4 && Number(omer.Age) === 7 && gal.Level === 'a1' && Number(gal.Age) === 11, [tali.Level, tali.Age, omer.Age, gal.Level, gal.Age].join(','));
let d = run(`apiDashboard('${TALI}', '${tali.PIN}')`);
check('a Nest kid has no level test, journey, talks, shop or duels', !d.levelTest && !d.journey && !d.chat && !d.shop.open && !d.duels, JSON.stringify({ lt: d.levelTest, j: !!d.journey, chat: !!d.chat, shop: d.shop.open, duels: !!d.duels }));
check('her day is the first unit, with 2 pictures at age 4', d.nest && d.nest.today === units[0][0] && d.nest.choices === 2 && !d.nest.words && !d.nest.done, JSON.stringify(d.nest));
const today = d.today;
check('today shows in the week strip as Chacho\'s Nest', d.week.find(w => w.isToday).label === "Chacho's Nest");
const o = run(`apiDashboard('${OMER}', '${omer.PIN}')`).nest;
check('age 7 gets 3 pictures and the written word', o.choices === 3 && o.words, JSON.stringify(o));
fails('the old score sheet for a Nest kid', () => run(`apiSubmit('${TALI}', '${tali.PIN}', '${today}', 5, 8, null)`));
fails('a score of 50', () => run(`apiNestResult('${TALI}', '${tali.PIN}', '${today}', '${units[0][0]}', 50, 50, 200)`));
fails('a day id that is not a Nest day', () => run(`apiNestResult('${TALI}', '${tali.PIN}', '${today}', 'zz99', 6, 8, 200)`));
d = run(`apiNestResult('${TALI}', '${tali.PIN}', '${today}', '${units[1][0]}', 6, 8, 200)`);
check('another day is free play', d.free === true && d.justEarned === 0 && !d.nest.done);
check('a unit is four days: new words, move, song and story, games', units.slice(0, 4).map(u => u[0]).join() === 'n01,n01.b,n01.c,n01.d', units.slice(0, 5).map(u => u[0]).join());
d = run(`apiNestResult('${TALI}', '${tali.PIN}', '${today}', '${units[0][0]}', 3, 8, 260, 'hello:1,yes:0,baby:1')`);
const row = sheets.Log.rows.slice(-1)[0], head = sheets.Log.rows[0], R = Object.fromEntries(head.map((h, i) => [h, row[i]]));
check('the day\'s unit logs the day with 15 points, whatever the score', d.justEarned === 15 && d.nest.done && R.Section === 'nest' && R.Mission === units[0][0] && R.Points === 15 && R.Seconds === 260, JSON.stringify(R));
check('the unit is in the played list', d.nest.played[0] === units[0][0]);
check('each word\'s first try is kept, and the review stats come back', R.Detail === 'hello:1,yes:0,baby:1' && d.nest.known.hello[0] === 1 && d.nest.known.yes[1] === 1 && d.nest.known.baby[2] === today, JSON.stringify(d.nest.known));
d = run(`apiNestResult('${TALI}', '${tali.PIN}', '${today}', '${units[0][0]}', 8, 8, 200)`);
check('the same unit again is free play', d.free === true && sheets.Log.rows.filter(r => r[1] === TALI).length === 1);
check('one lesson a day by default: no next lesson', d.nest.perDay === 1 && d.nest.next === null, JSON.stringify([d.nest.perDay, d.nest.next]));
d = run(`apiNestResult('${TALI}', '${tali.PIN}', '${today}', '${units[1][0]}', 6, 8, 200)`);
check('the next day of the program today is free play while the parent allows one', d.free === true && sheets.Log.rows.filter(r => r[1] === TALI).length === 1);
fails('lessons a day from another family', () => run(`apiParentNestPerDay(__fc('0000'), '${TALI}', 2)`));
run(`apiParentNestPerDay(__fc('7788'), '${TALI}', 2)`);
d = run(`apiDashboard('${TALI}', '${tali.PIN}')`);
check('the parent allows two: the next day of the program is offered', d.nest.perDay === 2 && d.nest.next === units[1][0], JSON.stringify([d.nest.perDay, d.nest.next]));
fails('a day further ahead as the extra lesson', () => { const r = run(`apiNestResult('${TALI}', '${tali.PIN}', '${today}', '${units[2][0]}', 6, 8, 200)`); if (r.free) throw new Error('free'); });
d = run(`apiNestResult('${TALI}', '${tali.PIN}', '${today}', '${units[1][0]}', 6, 8, 200)`);
check('one more lesson is logged, the program moves on, and the week still shows the day\'s own lesson',
  d.justEarned === 15 && sheets.Log.rows.filter(r => r[1] === TALI).length === 2 && d.nest.played.includes(units[1][0]) && d.nest.next === null
  && d.week.find(w => w.isToday).percent === Math.round(3 / 8 * 100), JSON.stringify([d.justEarned, d.nest.next, d.week.find(w => w.isToday).percent]));
run(`apiParentNestPerDay(__fc('7788'), '${TALI}', 0)`);
check('"no limit" lessons from an old copy of the app is three a day', run(`apiDashboard('${TALI}', '${tali.PIN}')`).nest.perDay === 3);
fails('ten lessons a day', () => run(`apiParentNestPerDay(__fc('7788'), '${TALI}', 10)`));
run(`apiParentNestPerDay(__fc('7788'), '${TALI}', 1)`);
// Screen time a day (finding 15): 20 / 30 / 40 minutes by age, the parent may set less, never more; the phones report.
{
  const n = run(`apiDashboard('${TALI}', '${tali.PIN}')`).nest, o7 = run(`apiDashboard('${OMER}', '${omer.PIN}')`).nest;
  check('screen time: 30 minutes at age 4, 40 at age 7, nothing used yet', n.cap === 30 && n.capMax === 30 && o7.cap === 40 && n.used === 0, JSON.stringify([n.cap, n.capMax, o7.cap, n.used]));
  fails('more minutes than the age allows', () => run(`apiParentNestMin(__fc('7788'), '${TALI}', 45)`));
  fails('screen time from another family', () => run(`apiParentNestMin(__fc('0000'), '${TALI}', 20)`));
  run(`apiParentNestMin(__fc('7788'), '${TALI}', 20)`);
  const n2 = run(`apiDashboard('${TALI}', '${tali.PIN}')`).nest;
  check('the parent lowers it to 20, the arcade stays inside it, and it is audited', n2.cap === 20 && n2.arcadeMin <= 20
    && sheets.Audit.rows.some(r => r.join('|').includes('nest minutes a day') && r.join('|').includes(TALI + ': 20')), JSON.stringify([n2.cap, n2.arcadeMin]));
  check('the phone reports the minutes; the most of the day is kept', run(`apiNestTime('${TALI}', '${tali.PIN}', 300)`).used === 300
    && run(`apiNestTime('${TALI}', '${tali.PIN}', 120)`).used === 300 && run(`apiDashboard('${TALI}', '${tali.PIN}')`).nest.used === 300);
  fails('screen time for a school kid', () => run(`apiNestTime('${GAL}', '${gal.PIN}', 60)`));
  run(`apiParentNestMin(__fc('7788'), '${TALI}', 30)`);
  check('back to the most for her age clears the column', !girl(TALI).NestMin && run(`apiDashboard('${TALI}', '${tali.PIN}')`).nest.cap === 30);
  // What she learned, in Hebrew (src/Learned.js): the parents' card and the summaries share the sentence.
  const p = run("apiParent(__fc('7788'))"), kid = p.groups[0].girls.find(g => g.girl.name === TALI), gk = p.groups[0].girls.find(g => g.girl.name === GAL);
  check('the parents see a Hebrew sentence of the Nest week', /^השבוע: (שיעור אחד בקן|\d+ שיעורים בקן) \(שלום, צ׳אצ׳ו!/.test(kid.learned) && /עוד מתאמנים על yes/.test(kid.learned) && !kid.track, kid.learned);
  check('a school kid with no practice yet, and her level as a track (grade 5 starts at A1 since the night review)', gk.learned === 'השבוע עוד אין תרגול.' && gk.track && gk.track.label === 'A1' && /משפטים קצרים/.test(gk.track.he), JSON.stringify([gk.learned, gk.track]));
  check('no dash between numbers in the sentence', !/\d\s*[-–—]\s*\d/.test(kid.learned));
  // The monthly report (src/Learned.js nestMonths): this month and the one before, for Nest kids in the parents' view only.
  const nm = kid.nestMonths, mon = run('today()').slice(0, 7);
  check('the monthly report has this month and the one before', Array.isArray(nm) && nm.length === 2 && nm[0].month === mon && nm[1].month < mon, JSON.stringify(nm));
  check('this month: the lessons logged, the days played and the words met for the first time',
    nm[0].lessons === sheets.Log.rows.filter(r => r[1] === TALI).length && nm[0].days === 1 && ['hello', 'yes', 'baby'].every(w => nm[0].fresh.includes(w)) && nm[1].lessons === 0, JSON.stringify(nm[0]));
  check('school kids get no monthly report, and neither does the dashboard of the kid', !gk.nestMonths && !run(`apiDashboard('${TALI}', '${tali.PIN}')`).nestMonths);
}
// Chacho's arcade (specs/nest.md, stage C): 15 minutes a day by default; the parent sets 0 (no limit) to 60, audited.
check('the arcade has 15 minutes a day by default', d.nest.arcadeMin === 15, JSON.stringify(d.nest.arcadeMin));
fails('arcade minutes from another family', () => run(`apiParentNestArcade(__fc('0000'), '${TALI}', 30)`));
fails('arcade minutes out of range', () => run(`apiParentNestArcade(__fc('7788'), '${TALI}', 90)`));
run(`apiParentNestArcade(__fc('7788'), '${TALI}', 0)`);
check('"no limit" from an old copy of the app is the day\'s screen time', run(`apiDashboard('${TALI}', '${tali.PIN}')`).nest.arcadeMin === 30);
run(`apiParentNestArcade(__fc('7788'), '${TALI}', 30)`);
check('half an hour, and it is in the audit trail', run(`apiDashboard('${TALI}', '${tali.PIN}')`).nest.arcadeMin === 30
  && sheets.Audit.rows.some(r => r.join('|').includes('nest arcade minutes') && r.join('|').includes(TALI + ': 30')));
run(`apiParentNestArcade(__fc('7788'), '${TALI}', 15)`);
// Chacho's Hebrew guidance (package B, 2026-10-31): auto by default; the parent picks always or off, audited.
check('the Hebrew guidance is auto by default', d.nest.hebrew === '', JSON.stringify(d.nest.hebrew));
fails('Hebrew guidance from another family', () => run(`apiParentNestHebrew(__fc('0000'), '${TALI}', 'on')`));
fails('Hebrew guidance with a made-up value', () => run(`apiParentNestHebrew(__fc('7788'), '${TALI}', 'loud')`));
run(`apiParentNestHebrew(__fc('7788'), '${TALI}', 'off')`);
check('the parent turns the Hebrew guidance off, and it is in the audit trail', run(`apiDashboard('${TALI}', '${tali.PIN}')`).nest.hebrew === 'off'
  && sheets.Audit.rows.some(r => r.join('|').includes('nest hebrew guidance') && r.join('|').includes(TALI + ': off')));
run(`apiParentNestHebrew(__fc('7788'), '${TALI}', '')`);
check('back to auto', run(`apiDashboard('${TALI}', '${tali.PIN}')`).nest.hebrew === '');
// The living home and the arcade (specs/nest-home.md, nest.md): on for every Nest kid since 2026-10-29; 'off' closes them.
check('the living home and the arcade are on for every Nest kid, and the days played count distinct dates', d.nest.home === true && d.nest.arcade === true && d.nest.days === 1, JSON.stringify([d.nest.home, d.nest.arcade, d.nest.days]));
run("setSetting('NestHome', 'off'); setSetting('NestArcade', 'off')");
check('NestHome / NestArcade off closes them for everyone', run(`apiDashboard('${OMER}', '${omer.PIN}')`).nest.home === false && run(`apiDashboard('${TALI}', '${tali.PIN}')`).nest.arcade === false);
run("setSetting('NestHome', ''); setSetting('NestArcade', '')");
const nestyId = run("JSON.stringify(groups().filter(function (g) { return g.Name === 'Nesty'; })[0].Id)").replace(/"/g, '');
fails('a parents code from a parent', () => run(`apiAdminParentPin(__fc('7788'), '${nestyId}', '343434')`));
fails('a parents code of 4 digits (new codes have 6)', () => run(`apiAdminParentPin('1234', '${nestyId}', '3434')`));
run(`apiAdminParentPin('1234', '${nestyId}', '343434')`);
check('the admin sets a family\'s parents code: the new one opens the family, the old one does not',
  run(`apiParent('g:${nestyId}:343434')`).groups.length === 1 && (() => { try { run(`apiParent('g:${nestyId}:7788')`); return false; } catch (e) { return true; } })());
setCode(nestyId, '7788');
const day0 = ctx.__day; ctx.__day = run(`addDays('${day0}', 1)`);
d = run(`apiDashboard('${TALI}', '${tali.PIN}')`);
check('the next day brings the next unit not played yet (the extra lesson took the second)', units.length < 3 || d.nest.today === units[2][0], d.nest.today);
ctx.__day = day0;
sheets.Groups.rows.slice(1).forEach(r => { r[sheets.Groups.rows[0].indexOf('FriendsOn')] = 'yes'; }); run('clearCache()');
check('Nest kids never meet other kids', run(`duelCanMeet(findGirl('${TALI}'), findGirl('${GAL}'))`) === false && run(`duelCanMeet(findGirl('${GAL}'), findGirl('Aviv'))`) === true);
check('other kids do not see Nest kids in Play together', !run(`apiDashboard('Aviv', '2694')`).duels.friends.some(f => f.name === TALI || f.name === OMER));
const fam = run("apiPilotStats('1234')").families.find(f => f.name === 'Nesty');
check('the pilot board counts a Nest kid as placed', fam && fam.kids.find(k => k.name === TALI).placed && fam.kids.find(k => k.name === TALI).nest, JSON.stringify(fam && fam.kids));
check('a unit she did not play comes again the next day', (() => { const k = JSON.stringify(OMER); return run(`nestNext(findGirl(${k})).url`) === 'nest:' + units[0][0]; })());
run("apiPilotInvite('1234', false, '')");
}

// ---- a parent changes a kid's age or class (Pilot.js apiParentSetAge) ----
{
const check = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
const fails = (label, f) => { try { f(); console.log('FAIL: not rejected: ' + label); } catch (e) { console.log('ok: ' + label + ' is rejected: ' + e.message); } };
const kid = n => JSON.parse(run(`JSON.stringify(findGirl(${JSON.stringify(n)}))`));
run("apiPilotInvite('1234', true, 'agecode')");
const j = run(`apiJoin('agecode', ${JSON.stringify({ family: 'Erezish', parent: 'Gil', parentPin: '6611', consent: true, kids: [{ name: 'Lilo', grade: 3 }, { name: 'Tomer', grade: 6 }] })})`);
setCode(j.groupId, '6611');
const LILO = j.kids[0].name, TOMER = j.kids[1].name;
let d = run(`apiDashboard(${JSON.stringify(LILO)}, '${kid(LILO).PIN}')`);
check('a grade 3 kid starts with the level test', !!d.levelTest && !d.nest);
fails('a parent of another group', () => run(`apiParentSetAge(__fc('7788'), ${JSON.stringify(LILO)}, { age: 5 })`));
fails('an age of 9', () => run(`apiParentSetAge(__fc('6611'), ${JSON.stringify(LILO)}, { age: 9 })`));
const p = run(`apiParentSetAge(__fc('6611'), ${JSON.stringify(LILO)}, { age: 5 })`);
check('the parent view comes back', p.groups.length === 1 && p.groups[0].girls.some(g => g.girl.name === LILO && g.nest));
d = run(`apiDashboard(${JSON.stringify(LILO)}, '${kid(LILO).PIN}')`);
check('age 5 moves her into the Nest, the pending level test is gone', kid(LILO).Level === 'nest' && Number(kid(LILO).Age) === 5 && !d.levelTest && d.nest && d.nest.today, JSON.stringify({ lv: kid(LILO).Level, lt: d.levelTest, nest: d.nest }));
const aud = sheets.Audit.rows.slice(-1)[0];
check('the change is in the audit trail', aud.includes('kid age') && aud.join('|').includes("Chacho's Nest, age 5"), aud.join('|'));
run(`apiPlacement(${JSON.stringify(TOMER)}, '${kid(TOMER).PIN}', 'A', 'b1', 15, 20, '')`);
run(`apiParentSetAge(__fc('6611'), ${JSON.stringify(TOMER)}, { grade: 4 })`);
check('a class change keeps a tested level', kid(TOMER).Level === 'b1' && Number(kid(TOMER).Age) === 10, kid(TOMER).Level);
run(`apiParentSetAge(__fc('6611'), ${JSON.stringify(LILO)}, { grade: 3 })`);
d = run(`apiDashboard(${JSON.stringify(LILO)}, '${kid(LILO).PIN}')`);
check('back from the Nest with no test: the class level and the level test', kid(LILO).Level === 'a1' && !d.nest && !!d.levelTest, JSON.stringify({ lv: kid(LILO).Level, lt: !!d.levelTest }));
run("apiPilotInvite('1234', false, '')");
}

// ---- Hebrew help for young kids and the kids' mission titles (night review D1, findings 10 and 11) ----
{
const check = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
const fails = (label, f) => { try { f(); console.log('FAIL: not rejected: ' + label); } catch (e) { console.log('ok: ' + label + ' is rejected: ' + e.message); } };
const lv = n => run(`findGirl(${JSON.stringify(n)}).Level`), heOf = (n, pin) => run(`apiDashboard(${JSON.stringify(n)}, '${pin}')`).girl.he;
check('Hebrew help is on by itself for A1 and A2, off above and in the Nest', run("[kidHebrew({ Level: 'a1' }), kidHebrew({ Level: 'a2' }), kidHebrew({ Level: 'b1' }), kidHebrew({ Level: 'nest', Hebrew: 'yes' }), kidHebrew({ Level: 'c1', Hebrew: 'yes' }), kidHebrew({ Level: 'a1', Hebrew: 'no' })].join()") === 'true,true,false,false,true,false');
check('the dashboard says it', heOf('Ziv', '4821') === (['a1', 'a2'].indexOf(lv('Ziv')) >= 0));
fails('a wrong PIN', () => run("apiKidHebrew('Aviv', '0000', false)"));
check('the kid turns it off in Me', run("apiKidHebrew('Aviv', '2694', false)").girl.he === false && run("findGirl('Aviv').Hebrew") === 'no');
check('the kid turns it on again', run("apiKidHebrew('Aviv', '2694', true)").girl.he === true);
fails('a parent of another family', () => run("apiParentKidHebrew('7788', 'Ziv', true)"));
const p = run("apiParentKidHebrew('1234', 'Ziv', true)");
check('a parent (here the admin) turns it on for a B2 kid', heOf('Ziv', '4821') === true && p.groups.some(g => g.girls.some(k => k.girl.name === 'Ziv' && k.girl.he)));
check('the change is in the audit trail', sheets.Audit.rows.slice(-1)[0].join('|').includes('kid hebrew'));
run("setGirlFields('Aviv', { Hebrew: '' })"); run("setGirlFields('Ziv', { Hebrew: '' })");
const day = run("apiDashboard('Aviv', '2694')").week.find(w => w.mission);
check('a day with a mission carries the kids\' title and the Hebrew topic', !day || (typeof day.mission.kid === 'string' && day.mission.kid.length > 0 && /[א-ת]/.test(day.mission.he)), JSON.stringify(day && day.mission));
check('missionHe gives the Hebrew topic for parents', /[א-ת]/.test(run("missionHe('https://test-english.com/grammar-points/a1/present-simple-forms-of-to-be/')")));
}

// The move to Cloudflare (src/Relay.js): inert by default, freeze, relay, export. Since the night review (2026-11-01) the
// mode and the export are run from the Apps Script editor only, and the relay and the nightly copy talk to the app's own
// server only (a token is never kept for another address).
if (!PLATFORM_MODE) {
  const relayLog = [];
  ctx.UrlFetchApp.fetch = (url, o) => { relayLog.push({ url, body: o.payload, headers: o.headers || {} }); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ ok: true, data: 'from cloudflare' }) }; };
  const post = (fn, args) => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify({ fn, args }) } }) + ').getContent()'));
  const check2 = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
  const throws = (s, re) => { try { run(s); return false; } catch (e) { return re.test(e.message); } };
  check2('relay: inert while CF_MODE is empty', post('apiPublic', ['']).data.group && relayLog.length === 0);
  check2('relay: the mode and the export are no web calls any more', /Unknown call/.test(post('apiCfMode', ['1234', 'relay', 'https://evil.example/api', 'x']).error) &&
    /Unknown call/.test(post('apiCfExport', ['1234']).error) && !/apiCf/.test(run('Object.keys(api()).join()')));
  check2('relay: no export unless frozen (it holds every PIN and the push key)', throws('cfExport()', /Freeze first/));
  run("cfSetMode('freeze')");
  check2('relay: freeze refuses other calls', /moving/.test(post('apiPublic', ['']).error));
  const ex = { ok: true, data: JSON.parse(run('JSON.stringify(cfExport())')) };
  check2('relay: the export has every sheet and the script properties, Dates as $d', ex.data.names.indexOf('Girls') >= 0 && ex.data.sheets.Girls.length > 1 &&
    JSON.stringify(ex.data.sheets.Log).indexOf('$d') > 0 && typeof ex.data.props === 'object', ex.data.names.length + ' sheets');
  check2('relay: a relay needs the /api address', throws("cfSetMode('relay', 'https://coco.coachkrispel.com/')", /\/api address/));
  check2('relay: never to another server', throws("cfSetMode('relay', 'https://evil.example/api', 'x')", /own server/) && props.getProperty('CF_MODE') === 'freeze');
  trigLog.length = 0;
  props.setProperty('CF_RELAY_KEY', 'rk1');
  run("cfSetMode('relay', 'https://coco.coachkrispel.com/api', 't0k')");
  check2('relay: the move stops the reminders here and starts the nightly copy', trigLog.join() === 'cfMirror', trigLog.join());
  const r = post('apiDashboard', ['Aviv', '2694']);
  check2('relay: calls go to the new server with the relay key, and its answer comes back', r.data === 'from cloudflare' && relayLog.length === 1 &&
    relayLog[0].url === 'https://coco.coachkrispel.com/api' && JSON.parse(relayLog[0].body).fn === 'apiDashboard' && relayLog[0].headers['X-Coco-Relay'] === 'rk1');
  // the nightly copy: the new server's export is written into the sheets
  const exp = JSON.parse(JSON.stringify(ex.data));
  exp.sheets.Girls[1][0] = 'Copied';
  ctx.UrlFetchApp.fetch = (url, o) => { relayLog.push({ url, token: o.headers && o.headers['X-Admin-Token'] }); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ ok: true, data: exp }) }; };
  const before = sheets.Log.rows.length;
  run('cfMirror()');
  check2('relay: the nightly copy writes the new server data into the sheet', relayLog[relayLog.length - 1].url === 'https://coco.coachkrispel.com/admin/export' && relayLog[relayLog.length - 1].token === 't0k' &&
    sheets.Girls.rows[1][0] === 'Copied' && sheets.Log.rows.length === before && sheets.Log.rows[1][0] instanceof SimDate, sheets.Girls.rows[1][0]);
  sheets.Girls.rows[1][0] = ex.data.sheets.Girls[1][0];
  // An address that is not the app's own (put there by hand or by an old version): nothing goes there, the token least of all.
  props.setProperty('CF_URL', 'https://evil.example/api'); cacheMock.remove('CFMODE');
  const nLog = relayLog.length;
  check2('relay: the nightly copy refuses another address', throws('cfMirror()', /own server/) && relayLog.length === nLog);
  check2('relay: calls are not relayed to another address', /busy/.test(post('apiDashboard', ['Aviv', '2694']).error) && relayLog.length === nLog);
  run("cfSetMode('relay', 'https://coco.coachkrispel.com/api')");
  check2('relay: a new address drops the token', props.getProperty('CF_TOKEN') === null);
  props.setProperty('CF_HOSTS', 'coco-api.owner.workers.dev');
  run("cfSetMode('relay', 'https://coco-api.owner.workers.dev/api', 't2')");
  run('cfModeRelay()');
  check2('relay: a host in CF_HOSTS is allowed; moving back to the app address drops its token', props.getProperty('CF_TOKEN') === null && props.getProperty('CF_URL') === 'https://coco.coachkrispel.com/api');
  run("cfSetMode('relay', 'https://coco-api.owner.workers.dev/api', 't2')");
  run("cfSetMode('relay', 'https://coco-api.owner.workers.dev/api')");
  check2('relay: setting the same address again keeps the token', props.getProperty('CF_TOKEN') === 't2');
  props.deleteProperty('CF_HOSTS'); props.deleteProperty('CF_RELAY_KEY');
  trigLog.length = 0;
  run('cfModeNormal()');
  check2('relay: back to normal from the editor, reminders back, token gone', post('apiPublic', ['']).data.group && trigLog.indexOf('dailyReminder') >= 0 && trigLog.indexOf('cfMirror') < 0 && props.getProperty('CF_TOKEN') === null);
}

// The admin's Data card (src/Admin.js): edits that used to be made by hand in the sheet.
{
  const kid = n => JSON.parse(run('JSON.stringify(findGirl(' + JSON.stringify(n) + '))'));
  const check3 = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
  const rej = (label, f) => { try { f(); console.log('FAIL: not rejected: ' + label); } catch (e) { console.log('ok: ' + label + ' is rejected: ' + e.message); } };
  Object.keys(cacheStore).filter(k => k.startsWith('F:')).forEach(k => delete cacheStore[k]);
  const dd = run("apiAdminData('1234')");
  check3('data: kids, families and settings, without the reminder hours', dd.Girls.rows.length > 2 && dd.Groups.rows.length > 0 && !dd.Settings.rows.some(r => r.key === 'ReminderHour') && dd.Settings.rows.some(r => r.key === 'AdminPIN'));
  rej('data: a parent code', () => run("apiAdminData('9999')"));
  Object.keys(cacheStore).filter(k => k.startsWith('F:')).forEach(k => delete cacheStore[k]);
  rej('data: a PIN another kid has', () => run("apiAdminEdit('1234', 'Girls', 'Ziv', { PIN: '7356' })"));
  rej('data: a 3-digit PIN', () => run("apiAdminEdit('1234', 'Girls', 'Ziv', { PIN: '123' })"));
  rej('data: an unknown level', () => run("apiAdminEdit('1234', 'Girls', 'Ziv', { Level: 'z9' })"));
  rej('data: a field that is not editable', () => run("apiAdminEdit('1234', 'Girls', 'Ziv', { Name: 'Zoe' })"));
  rej('data: the reminder hour (its own card)', () => run("apiAdminEdit('1234', 'Settings', 'ReminderHour', { Value: '5' })"));
  const lv0 = kid('Ziv').Level, red0 = kid('Ziv').Redeemed;
  const after = run("apiAdminEdit('1234', 'Girls', 'Ziv', { Level: 'b2', Redeemed: '40' })");
  check3('data: a kid edit is saved and read back', kid('Ziv').Level === 'b2' && String(kid('Ziv').Redeemed) === '40' && after.Girls.rows.find(r => r.key === 'Ziv').values.Level === 'b2');
  const freePin = ['4822', '4823', '4824', '4825', '4826'].find(p => !sheets.Girls.rows.some(r => String(r[2]) === p));
  run("apiAdminEdit('1234', 'Girls', 'Ziv', { PIN: '" + freePin + "' })");
  const aud = sheets.Audit.rows.filter(r => r[5] === 'edit').map(r => String(r[6]));
  check3('data: edits are in the audit trail, PINs masked', aud.some(x => /Level = b2/.test(x)) && aud.some(x => /PIN \(changed\)/.test(x)) && !aud.some(x => x.includes(freePin)), aud.slice(-2).join(' / '));
  run("apiAdminEdit('1234', 'Girls', 'Ziv', { PIN: '4821', Level: '" + lv0 + "', Redeemed: '" + red0 + "' })");
  check3('data: and back', kid('Ziv').PIN == '4821' && kid('Ziv').Level === lv0);
}

// Deleting and downloading a family's data (src/Privacy.js).
{
  const check4 = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
  const rej = (label, f) => { try { f(); console.log('FAIL: not rejected: ' + label); } catch (e) { console.log('ok: ' + label + ' is rejected: ' + e.message); } };
  Object.keys(cacheStore).filter(k => k.startsWith('F:')).forEach(k => delete cacheStore[k]);
  const made = run("apiAdminAddGroup('1234', 'Erase family', '')").created;
  const gid = sheets.Groups.rows.find(r => r[1] === 'Erase family')[0];
  run("apiAdminAddKid('1234', 'Eraseme', 9, '" + gid + "', 'a2', '')");
  run("apiAdminAddKid('1234', 'Keepme', 10, '" + gid + "', 'a2', '')");
  const pinOf = n => String(sheets.Girls.rows.find(r => r[0] === n)[2]);
  ['Eraseme', 'Keepme'].forEach(n => run("apiPlacement('" + n + "', '" + pinOf(n) + "', 'A', 'a2', 14, 20, JSON.stringify({ start: 'a2', blocks: [] }))"));
  run("apiGameResult('Eraseme', '" + pinOf('Eraseme') + "', 'match', 'a2', 4, 5, [], [], 0)");
  run("apiGameResult('Keepme', '" + pinOf('Keepme') + "', 'match', 'a2', 3, 5, [], [], 0)");
  const madeCred = 'g:' + gid + ':' + made.pin;
  const ex = run("apiExportData('" + madeCred + "', '')");
  check4('privacy: the parent downloads the family data', ex.family === 'Erase family' && ex.kids.length === 2 && ex.tables.Games.length >= 2 && ex.tables.Girls.length === 2);
  rej('privacy: deleting without the word', () => run("apiDeleteData('" + madeCred + "', '', 'Eraseme', 'yes')"));
  rej('privacy: a kid of another family', () => run("apiDeleteData('" + madeCred + "', '', 'Ziv', 'DELETE')"));
  const has = n => Object.keys(sheets).filter(t => sheets[t].rows.slice(1).some(r => r.some(c => String(c).trim() === n)));
  check4('privacy: the kid is in the tabs before', has('Eraseme').length >= 3, has('Eraseme').join(','));
  const r1 = run("apiDeleteData('" + madeCred + "', '', 'Eraseme', 'מחיקה')");
  check4('privacy: one kid deleted, nothing of her left, her sister kept', r1.deleted === 'kid' && has('Eraseme').length === 0 && has('Keepme').length >= 2, 'left in: ' + has('Eraseme').join(','));
  const r2 = run("apiDeleteData('" + madeCred + "', '', '', 'DELETE')");
  check4('privacy: the whole family deleted, the family id is nowhere', r2.deleted === 'family' && has('Keepme').length === 0 && has(String(gid)).length === 0, 'left in: ' + has('Keepme').concat(has(String(gid))).join(','));
  Object.keys(cacheStore).filter(k => k.startsWith('F:')).forEach(k => delete cacheStore[k]);
  rej('privacy: the deleted family code no longer opens anything', () => run("apiParent('" + madeCred + "')"));
  check4('privacy: the audit trail says a family was deleted, without names', sheets.Audit.rows.some(r => r[5] === 'delete' && /a family/.test(r[6]) && !/Erase|Keep/.test(r.join('|'))));
  // the admin deletes from the Data card: a family by its id
  run("apiAdminAddGroup('1234', 'Admin erase', '')");
  const gid2 = sheets.Groups.rows.find(r => r[1] === 'Admin erase')[0];
  run("apiAdminAddKid('1234', 'Byadmin', 9, '" + gid2 + "', 'a2', '')");
  const r3 = run("apiDeleteData('1234', '" + gid2 + "', '', 'DELETE')");
  check4('privacy: the admin deletes a family from the Data card', r3.deleted === 'family' && has('Byadmin').length === 0 && has(String(gid2)).length === 0);
}

// Store readiness on the server: the minimum app version, retention, plans.
{
  const check5 = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
  const post = (body) => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify(body) } }) + ').getContent()'));
  run("setSetting('MinApp', '2026.10.30')");
  const old = post({ fn: 'apiPublic', args: [''] }), cur = post({ fn: 'apiPublic', args: [''], v: '2026.10.30' });
  check5('version: an app older than MinApp is asked to update, the current one works', old.ok === false && old.update === true && cur.ok === true);
  run("setSetting('MinApp', '')");
  check5('version: no MinApp, every app works', post({ fn: 'apiPublic', args: [''] }).ok === true);
  // retention: audit rows older than 180 days go once there are a month of them; old talk text is blanked
  const ah = sheets.Audit.rows[0], ch = sheets.Chats.rows[0];
  const arow = (date) => ah.map(h => (h === 'Date' ? date : h === 'Timestamp' ? new SimDate(date + 'T10:00:00') : h === 'Action' ? 'open' : h === 'Role' ? 'kid' : h === 'Who' ? 'Ziv' : ''));
  const n0 = sheets.Audit.rows.filter(r => r.join('') !== '').length;
  sheets.Audit.rows.splice(1, 0, arow('2025-01-01'), arow('2025-02-01'));
  const crow = (date, said) => ch.map(h => (h === 'Date' ? date : h === 'Girl' ? 'Ziv' : h === 'Said' ? said : h === 'Timestamp' ? new SimDate(date + 'T10:00:00') : ''));
  sheets.Chats.rows.push(crow('2025-01-01', 'my old words'), crow(run('today()'), 'new words'));
  const sw = run('JSON.stringify(retentionSweep())');
  const live = () => sheets.Audit.rows.slice(1).filter(r => r.join('') !== '');
  check5('retention: audit rows older than 30 days go, the newer ones stay', !live().some(r => String(r[1]) < '2025-06-01') && live().length === n0 - 1 + 2 - JSON.parse(sw).audit && live().length > 0, sw + ' n0 ' + n0 + ' live ' + live().length + ' old ' + live().filter(r => String(r[1]) < '2025-06-01').length);
  const saidCol = ch.indexOf('Said');
  check5('retention: an old talk keeps its counts but not its text', sheets.Chats.rows.some(r => r[1] === 'Ziv' && r[saidCol] === '' && r[2] === '2025-01-01') && sheets.Chats.rows.some(r => r[saidCol] === 'new words'));
  sheets.Chats.rows = sheets.Chats.rows.filter(r => r[2] !== '2025-01-01' && r[saidCol] !== 'new words');
  check5('plans: a family without a plan is in the pilot with everything open', JSON.stringify(run("JSON.stringify(entitlement('family'))")).indexOf('pilot') > 0);
  sheets.Plans.rows.push(['family', 'family-yearly', 'apple', '2099-01-01', 'tx1', '']);
  run("invalidate('Plans')");
  const e2 = JSON.parse(run("JSON.stringify(entitlement('family'))"));
  check5('plans: a plan row is read', e2.plan === 'family-yearly' && e2.source === 'apple');
  sheets.Plans.rows.pop();
}

// Signing in (src/Auth.js, the night review of 2026-11-01): a family and its code, lockouts per family and per address,
// nothing kept for made-up names, the admin's passphrase, remembered phones with a signed session, randomness.
{
  const check6 = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
  const err = f => { try { f(); return ''; } catch (e) { return e.message; } };
  const post = (fn, args, ip) => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify({ fn, args }) }, ip }) + ').getContent()'));
  const clearLocks = () => Object.keys(cacheStore).filter(k => /^(F:|IP:|IPA:|AW)/.test(k)).forEach(k => delete cacheStore[k]);
  clearLocks();
  const fams = run("JSON.stringify(groups().filter(function (g) { return String(g.ParentPIN || '').trim(); }).map(function (g) { return { id: String(g.Id), name: g.Name, code: String(g.ParentPIN) }; }))");
  const [A, B] = JSON.parse(fams);
  // the family and its code
  check6('a family code opens its own family only', run(`apiParent('g:${A.id}:${A.code}')`).groups.map(g => g.id).join() === A.id);
  check6('a family code with another family is wrong', /Wrong PIN/.test(err(() => run(`apiParent('g:${B.id}:${A.code}')`))));
  check6('a bare code (an old copy of the app) opens nothing and asks to update', post('apiParent', [A.code]).update === true && !post('apiParent', [A.code]).ok);
  check6('the family by its name, any case, with "משפחת"', run(`apiParent(${JSON.stringify('n:משפחת ' + A.name.toUpperCase() + ':' + A.code)})`).groups[0].id === A.id);
  check6('a family name nobody has: the same answer', /Wrong PIN/.test(err(() => run(`apiParent('n:No such family:${A.code}')`))));
  clearLocks();
  for (let i = 0; i < 8; i++) err(() => run(`apiParent('g:${A.id}:000000')`));
  check6('eight wrong codes lock that family only', /Too many/.test(err(() => run(`apiParent('g:${A.id}:${A.code}')`))) && run(`apiParent('g:${B.id}:${B.code}')`).groups[0].id === B.id);
  check6('the admin is not locked by a family', run("apiParent('1234')").isAdmin === true);
  run('auditFlush()');
  clearLocks();
  // per address: many names, one address
  const nAudit = sheets.Audit.rows.length, nF = Object.keys(cacheStore).filter(k => k.startsWith('F:')).length;
  for (let i = 0; i < 50; i++) post('apiDashboard', ['Ghost' + i, '1111'], '203.0.113.9');
  run('auditFlush()');
  check6('50 made-up names wrote nothing: no audit line, no lockout key', sheets.Audit.rows.length === nAudit && Object.keys(cacheStore).filter(k => k.startsWith('F:')).length === nF);
  const blocked = post('apiDashboard', ['Aviv', '2694'], '203.0.113.9');
  check6('an address with 50 wrong PINs over any names is blocked, even with a right PIN', !blocked.ok && /Too many attempts/.test(blocked.error), blocked.error);
  check6('another address still signs in', post('apiDashboard', ['Aviv', '2694'], '198.51.100.7').ok === true);
  check6('a wrong family code from a blocked address is not even checked', /Too many/.test(post('apiParent', ['g:' + A.id + ':000000'], '203.0.113.9').error) && !cacheStore['F:parent:' + A.id]);
  for (let i = 0; i < 60; i++) post('apiDashboard', ['Ghost' + i, '1111'], 'relay');
  check6('relayed calls (old copies, all from Google) have their own bigger bucket', post('apiDashboard', ['Aviv', '2694'], 'relay').ok === true);
  check6('an address the Worker did not give is not used', run("cleanIp('1.2.3.4; DROP')") === '' && run("cleanIp('2001:db8::1')") === '2001:db8::1');
  if (PLATFORM_MODE) {
    run('auditFlush()');
    check6('per-address counters stay in memory, never in the database', ctx.__sqlStore("SELECT k FROM kv WHERE k LIKE 'IP%' OR k = 'AW'").length === 0);
  }
  run("REQ_IP = ''"); clearLocks();
  // remembered phones: a signed session instead of the code
  const P1 = run(`apiParent('g:${A.id}:${A.code}')`), tok = P1.token;
  check6('a sign-in with the code gives a session token, and the code view has the kids\' codes', /^pt\./.test(tok) && !P1.locked && P1.groups[0].girls.every(k => /^\d{4}$/.test(k.pin)), tok && tok.slice(0, 12));
  const P2 = run(`apiParent('${tok}')`);
  check6('the token opens the family, without kids\' codes, family code or a new token', P2.groups[0].id === A.id && P2.locked === true && P2.groups[0].girls.every(k => k.pin === undefined) && !P2.token);
  check6('deleting and downloading need the code typed again', /Type the code again/.test(err(() => run(`apiExportData('${tok}', '')`))) && /Type the code again/.test(err(() => run(`apiDeleteData('${tok}', '', '', 'DELETE')`))));
  check6('a changed token is refused', /Wrong PIN/.test(err(() => run(`apiParent('${tok.slice(0, -2) + (tok.slice(-2) === 'AA' ? 'BB' : 'AA')}')`))));
  check6('a token for another family id is refused', /Wrong PIN/.test(err(() => run(`apiParent('${tok.replace('pt.' + A.id + '.', 'pt.' + B.id + '.')}')`))));
  clockShift += 31 * 86400000;
  check6('a token is good for 30 days', /Wrong PIN/.test(err(() => run(`apiParent('${tok}')`))));
  clockShift -= 31 * 86400000;
  setCode(A.id, '246810');
  check6('changing the family code ends its sessions', /Wrong PIN/.test(err(() => run(`apiParent('${tok}')`))));
  setCode(A.id, A.code);
  check6('and the old code works again with its token', run(`apiParent('${tok}')`).groups[0].id === A.id);
  const adm = run("apiParent('1234')").token;
  check6('the admin\'s token sees the admin view but not the Data card', run(`apiParent('${adm}')`).isAdmin === true && /Type the code again/.test(err(() => run(`apiAdminData('${adm}')`))));
  // the admin's passphrase (tools/admin-passphrase.js makes the hash)
  const tool = require('../tools/admin-passphrase.js');
  const phrase = 'apple banana orange lemon grapes tomato carrot';
  const rec = tool.passRecord(phrase, 50);
  check6('the tool and the server hash the same way', run(`passOk(${JSON.stringify(phrase)}, ${JSON.stringify(rec)})`) === true && run(`passOk('apple banana', ${JSON.stringify(rec)})`) === false);
  check6('a hash in the wrong form is refused', /Not a passphrase/.test(err(() => run("adminPassSet('v1$1$x$y')"))));
  run(`adminPassSet(${JSON.stringify(rec)})`);
  check6('with a passphrase set, the old AdminPIN opens nothing', /Service update/.test(err(() => run("apiParent('1234')"))) && post('apiParent', ['1234']).update === true);
  check6('the old admin token ends too', /Wrong PIN/.test(err(() => run(`apiParent('${adm}')`))));
  check6('the passphrase opens the admin view, typed loosely on a phone', run(`apiParent(${JSON.stringify('Apple-Banana orange  LEMON grapes tomato carrot')})`).isAdmin === true);
  for (let i = 0; i < 5; i++) post('apiParent', ['wrong words here today'], '192.0.2.5');
  check6('five wrong passphrases block that address for the admin', /Too many/.test(post('apiParent', [phrase], '192.0.2.5').error) && post('apiParent', [phrase], '192.0.2.6').ok === true);
  run("REQ_IP = ''");
  run('auditFlush()');
  check6('a wrong passphrase is in the audit trail, the words are not', sheets.Audit.rows.some(r => r.includes('wrong passphrase')) && !sheets.Audit.rows.some(r => r.join('|').includes('wrong words')));
  check6('setting the passphrase is in the audit trail', sheets.Audit.rows.some(r => r.includes('admin passphrase')));
  delete props.p.ADMIN_PASS;
  run("PropertiesService.getScriptProperties().deleteProperty('ADMIN_PASS')");
  clearLocks();
  check6('back to the AdminPIN for the rest of the tests', run("apiParent('1234')").isAdmin === true);
  // the teacher, and randomness
  const tc = run("getSetting('TeacherCode')");
  check6('the teacher code is checked with a lockout', run(`apiTeacherCheck('${tc}')`).ok === true && /Wrong PIN/.test(err(() => run("apiTeacherCheck('nope')"))));
  check6('a new install makes a long teacher code', /^[a-z2-9]{12}$/.test(run('newTeacherCode()')));
  const pins = Array.from({ length: 300 }, () => run('randomPin()')), codes = Array.from({ length: 50 }, () => run('newParentCode()'));
  check6('kid PINs: 4 digits, spread out', pins.every(p => /^[1-9]\d{3}$/.test(p)) && new Set(pins).size > 270, new Set(pins).size);
  check6('family codes: 6 digits', codes.every(c => /^[1-9]\d{5}$/.test(c)) && new Set(codes).size === 50);
  check6('ids: 6 letters and digits', /^[a-z0-9]{6}$/.test(run('randomId()')) && run('randomId()') !== run('randomId()'));
  check6('no Math.random in the server for codes, PINs or ids', !/Math\.random\(\)\.toString\(36\)|Math\.random\(\) \* 9000/.test(['Code.js', 'Pilot.js', 'Duels.js', 'Duos.js', 'Auth.js'].map(f => fs.readFileSync('src/' + f, 'utf8')).join('\n')));
  check6('secrets compare in constant time', run("sameSecret('1234', ' 1234 ')") === true && run("sameSecret('1234', '1235')") === false && run("sameSecret('', '')") === false);
  clearLocks();
}
// Operations (src/Ops.js): feature counts, the phones' error reports, health, the pilot's measures, the sheet guard.
{
  const check = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
  const post = body => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify(body) } }) + ').getContent()'));
  const t = run('today()'), y = run("addDays(today(), -1)");
  const tab = n => sheets[n].rows.slice(1).filter(r => r.join('') !== '').map(r => Object.fromEntries(sheets[n].rows[0].map((h, i) => [h, r[i]])));
  const u0 = tab('Usage').length, e0 = tab('Errors').length;
  post({ fn: 'apiDashboard', args: ['Aviv', '2694'], dev: 'iPhone, app', use: { [t]: { game: 3, mission: 1, hack: 9 }, [y]: { talk: 2 }, '2020-01-01': { game: 5 } } });
  post({ fn: 'apiDashboard', args: ['Aviv', '2694'], use: { [t]: { game: 2 } } });
  check('feature counts wait in the cache, not the sheet', tab('Usage').length === u0 && !!cacheStore.AQU);
  post({ fn: 'apiDashboard', args: ['Aviv', '0000'], use: { [t]: { shop: 4 } } });
  post({ fn: 'apiPublic', args: [''], use: { [t]: { shop: 4 } } });
  run('auditFlush()');
  const us = tab('Usage').slice(u0);
  const g = us.find(r => r.Girl === 'Aviv' && r.Feature === 'game' && r.Date === t);
  check('the flush writes one row per kid, day and feature, added up', g && Number(g.Opens) === 5 && us.some(r => r.Feature === 'talk' && r.Date === y) && us.length === 3, JSON.stringify(us));
  check('unknown features, old days, a wrong PIN and calls without a kid add nothing', !us.some(r => r.Feature === 'hack' || r.Date === '2020-01-01' || r.Feature === 'shop'));
  // error reports
  post({ fn: 'apiDashboard', args: ['Aviv', '2694'], dev: 'Android phone, app', v: '2026.11.01', err: [{ msg: "TypeError: x is null at https://coco.coachkrispel.com/?g=fam#hi=QXZpdi4yNjk0 @812:5", where: 'renderDash', at: Date.now() }, { msg: 'mail me at a@b.co', where: 'x' }] });
  post({ fn: 'apiPublic', args: [''], err: [{ msg: 'boom', where: 'start' }] });
  run('auditFlush()');
  const es = tab('Errors').slice(e0);
  check('error reports are kept with the kid of the call and the device', es.length === 3 && es[0].Girl === 'Aviv' && es[0].Device === 'Android phone, app' && es[0].App === '2026.11.01' && es[2].Girl === '', JSON.stringify(es));
  check('an error keeps no link query, #part or email', !JSON.stringify(es).includes('hi=') && !JSON.stringify(es).includes('?g=') && !JSON.stringify(es).includes('a@b.co') && es[0].Message.includes('@812:5'), es[0].Message + ' / ' + es[1].Message);
  const a = run("apiAudit('1234', 7)");
  check('the Audit card gets the errors and the health', a.errors.total >= 3 && a.errors.list[0].n >= 1 && a.health && Array.isArray(a.health.warn), JSON.stringify(a.errors.list[0]));
  const old = sheets.Errors.rows[0].map(h => (h === 'Date' ? '2025-01-01' : h === 'Message' ? 'old' : h === 'Timestamp' ? new SimDate('2025-01-01T10:00:00') : ''));
  sheets.Errors.rows.splice(1, 0, old);
  run("invalidate('Errors')");
  const swept = run('opsSweep()');
  check('error reports older than 30 days go', swept === 1 && !tab('Errors').some(r => r.Message === 'old'), swept);
  // the daily cap
  run("CacheService.getScriptCache().put('EC:' + today(), '300', 600)");
  post({ fn: 'apiPublic', args: [''], err: [{ msg: 'one too many', where: 'x' }] });
  run('auditFlush()');
  check('no more than 300 error rows a day', !tab('Errors').some(r => r.Message === 'one too many'));
  run("CacheService.getScriptCache().remove('EC:' + today())");
  // health
  const h0 = run('JSON.stringify(healthInfo())');
  run("PropertiesService.getScriptProperties().setProperty('use:' + new Date().toISOString().slice(0, 10), JSON.stringify({ api: 65000, rows: 10000, limits: { api: 100000, rows: 100000 } }))");
  run("PropertiesService.getScriptProperties().setProperty('backup:last', JSON.stringify({ day: '2026-10-01', at: Date.now() - 40 * 3600000, bytes: 1000, rows: 10 }))");
  run("PropertiesService.getScriptProperties().setProperty('export:last', new Date(Date.now() - 2 * 3600000).toISOString())");
  const h = JSON.parse(run('JSON.stringify(healthInfo())'));
  if (PLATFORM_MODE) {
    check('health: calls at 65% warn, rows at 10% do not', h.use.callsPct === 65 && h.warn.some(w => /calls are at 65%/.test(w)) && !h.warn.some(w => /rows written/.test(w)), JSON.stringify(h.warn));
    check('health: a backup 40 hours old warns, a copy 2 hours old does not', h.warn.some(w => /backup is 40 hours/.test(w)) && !h.warn.some(w => /sheet copy/.test(w)) && h.copy.hours === 2, JSON.stringify(h));
    const pushes = pushLog.length, out = G.outbox.length;
    check('health: the morning check pushes the admin about the late backup', run('healthCheck()') === 1);
  } else {
    check('health on Apps Script: no Cloudflare warnings', JSON.parse(h0).server === 'apps script' && JSON.parse(h0).warn.length === 0, h0);
  }
  ['use:' + new Date().toISOString().slice(0, 10), 'backup:last', 'export:last'].forEach(k => run("PropertiesService.getScriptProperties().deleteProperty ? PropertiesService.getScriptProperties().deleteProperty('" + k + "') : PropertiesService.getScriptProperties().setProperty('" + k + "', '')"));
  // the pilot's measures
  const m = run("apiPilotStats('1234')").measure;
  check('the Pilot card gets the north star, cohorts, features and the gate', m && m.northStar.target === 4 && Array.isArray(m.northStar.weeks) && m.cohorts.length >= 1 && m.features.length === Object.keys(run('USE_FEATURES')).length && m.gate.from === '2026-11-23' && m.gate.to === '2026-11-27',
    JSON.stringify(m && m.gate));
  const games = m.features.find(f => f.id === 'game');
  check('feature use counts kids and opens', games.kids28 >= 1 && games.opens28 >= 5, JSON.stringify(games));
  check('every cohort counts kids only after their window', m.cohorts.every(c => c.d1[0] <= c.d1[1] && c.d1[1] <= c.kids && c.d30[1] <= c.d7[1]), JSON.stringify(m.cohorts));
  // NPS: the latest stars of each family (5 = promoter, 1-3 = detractor)
  const fb = sheets.Feedback.rows[0].map(h => h), frow = (who, score) => fb.map(x => (x === 'Who' ? who : x === 'Score' ? score : x === 'Date' ? t : x === 'Group' ? who : x === 'Timestamp' ? new SimDate() : ''));
  const nfb = sheets.Feedback.rows.length;
  sheets.Feedback.rows.push(frow('g1', 2), frow('g1', 5), frow('g2', 5), frow('g3', 3), frow('admin', 1));
  run("invalidate('Feedback')");
  const gate = run("apiPilotStats('1234')").measure.gate;
  check('NPS from each family\'s latest stars, the admin left out', gate.answers >= 3 && gate.nps !== null, JSON.stringify(gate));
  sheets.Feedback.rows.splice(nfb);
  run("invalidate('Feedback')");
  // the sheet guard and deletion
  check('sheetSafe: formulas become text, the rest stays', run("sheetSafe('=HYPERLINK(1)')") === "'=HYPERLINK(1)" && run("sheetSafe('+1')") === "'+1" && run("sheetSafe('@x')") === "'@x" && run("sheetSafe('Noa')") === 'Noa' && run('sheetSafe(5)') === 5 && run("sheetSafe('-')") === "'-");
  check('a kid\'s usage and error rows are deleted with her data', run('KID_COLS.Usage[0]') === 'Girl' && run('KID_COLS.Errors[0]') === 'Girl');
}
// Privacy, consent and kids' safety (src/Safety.js, night review 2026-11-01).
{
  const check6 = (label, ok, extra) => console.log((ok ? 'ok: ' : 'FAIL: ') + label + (extra === undefined ? '' : ' | ' + extra));
  const rej = (label, f) => { try { f(); console.log('FAIL: not rejected: ' + label); } catch (e) { console.log('ok: ' + label + ' is rejected: ' + e.message); } };
  const J = o => JSON.stringify(o);
  const fresh = () => Object.keys(cacheStore).filter(k => k.startsWith('F:')).forEach(k => delete cacheStore[k]);
  const pinOf = n => String(sheets.Girls.rows.find(r => r[0] === n)[2]);
  const rowsOf = t => sheets[t].rows.slice(1).filter(r => r.join('') !== '').map(r => Object.fromEntries(sheets[t].rows[0].map((h, i) => [h, r[i]])));
  const grp = id => rowsOf('Groups').find(g => String(g.Id) === String(id));
  fresh();
  run("apiPilotInvite('1234', true, 'safecode')");
  const A = run(`apiJoin('safecode', ${J({ family: 'Safe A', parent: 'Dana', parentPin: '5511', consent: true, consentV: 2, kids: [{ name: 'Ella', grade: 5 }, { name: 'Omri', grade: 6 }] })})`);
  // an old copy of the app sends no notice version
  const B = run(`apiJoin('safecode', ${J({ family: 'Safe B', parent: 'Ron', parentPin: '5522', consent: true, kids: [{ name: 'Yoni', grade: 5 }] })})`);
  run("apiPilotInvite('1234', false, '')");
  ['Ella', 'Omri', 'Yoni'].forEach(n => run(`apiPlacement('${n}', '${pinOf(n)}', 'A', 'a2', 14, 20, '')`));
  setCode(A.groupId, '5511'); setCode(B.groupId, '5522');
  const par = pin => run(`apiParent(__fc('${pin}'))`).groups[0];

  // 1. Consent: the version and the time, and the re-consent of an older or empty one.
  check6('consent: a sign-up keeps the notice version and the time', grp(A.groupId).ConsentV == 2 && /^\d{4}-\d\d-\d\d/.test(String(grp(A.groupId).ConsentAt)) && !par('5511').safety.consent.due, J(grp(A.groupId)));
  const cb = par('5522').safety.consent;
  check6('consent: an old app copy counts as version 1, and the family is asked again', cb.v === 1 && cb.due && cb.current === 2, J(cb));
  check6('consent: the app and the server have the same notice version', /const PRIVACY_V = 2;/.test(fs.readFileSync('src/Index.html', 'utf8')));
  rej('consent: an outdated version', () => run("apiParentConsent(__fc('5522'), 1)"));
  fresh(); rej('consent: the admin', () => run("apiParentConsent('1234', 2)"));
  fresh();
  const cb2 = run("apiParentConsent(__fc('5522'), 2)").groups[0].safety.consent;
  check6('consent: agreeing again records the new version, once', !cb2.due && cb2.v === 2 && rowsOf('Audit').some(r => r.Action === 'consent' && r.Group === B.groupId));
  run("apiAdminAddGroup('1234', 'No consent family', '')");
  check6('consent: a family the admin added has none, and is asked', run("JSON.stringify(consentInfo(findGroup(groups().filter(function (g) { return g.Name === 'No consent family'; })[0].Id)))").indexOf('"v":0') > 0);

  // 2. Playing with other families: off by default, both parents must turn it on; the admin's "no" wins.
  const friendsOf = n => run(`apiDuelHome('${n}', '${pinOf(n)}')`).friends;
  check6('friends: off by default, a sibling is there', !friendsOf('Ella').some(f => f.name === 'Yoni') && friendsOf('Ella').some(f => f.name === 'Omri' && f.level && !f.other));
  fresh(); run("apiParentFriends(__fc('5511'), true)");
  check6('friends: one family on is not enough', !friendsOf('Ella').some(f => f.name === 'Yoni'));
  fresh(); const pf = run("apiParentFriends(__fc('5522'), true)").groups[0].safety.friends;
  const yoni = friendsOf('Ella').find(f => f.name === 'Yoni');
  check6('friends: both on, another family shows only the first name and the pet', pf.on && yoni && yoni.other && yoni.group === '' && yoni.level === '' && yoni.online === false, J(yoni));
  const gc = sheets.Groups.rows[0].indexOf('Friends'), bRow = sheets.Groups.rows.find(r => r[0] === B.groupId);
  bRow[gc] = 'no'; run('clearCache()');
  check6('friends: the admin\'s "no" keeps the family out', !friendsOf('Ella').some(f => f.name === 'Yoni'));
  fresh(); rej('friends: a parent cannot turn it on against the admin', () => run("apiParentFriends(__fc('5522'), true)"));
  bRow[gc] = ''; run('clearCache()');

  // 3. Rate limit: named invites, duo requests and nudges, 8 an hour.
  keepLimits = true;
  Object.keys(cacheStore).filter(k => k.startsWith('RL:')).forEach(k => delete cacheStore[k]);
  let sent = 0;
  try { for (let i = 0; i < 12; i++) { const v = run(`apiDuelInvite('Ella', '${pinOf('Ella')}', 'Yoni', 'live')`); sent++; run(`apiDuelCancel('Ella', '${pinOf('Ella')}', '${v.code}')`); } } catch (e) {}
  check6('limit: 8 invites an hour, then a friendly no', sent === 8, sent);
  rej('limit: a duo request after that', () => run(`apiDuoInvite('Ella', '${pinOf('Ella')}', 'Yoni')`));
  keepLimits = false;

  // 4. Block and report.
  const inv = run(`apiDuelInvite('Yoni', '${pinOf('Yoni')}', 'Ella', 'challenge')`);
  run(`apiDuoInvite('Yoni', '${pinOf('Yoni')}', 'Ella')`);
  const hb = run(`apiKidBlock('Ella', '${pinOf('Ella')}', 'Yoni', 'unkind')`);
  check6('block: the other kid is gone from her list and his from hers', !hb.friends.some(f => f.name === 'Yoni') && !friendsOf('Yoni').some(f => f.name === 'Ella'));
  check6('block: waiting invites and duo requests between them are closed', rowsOf('Duels').find(d => d.Id === inv.code).State === 'cancelled' &&
    !rowsOf('Duos').some(d => d.A === 'Yoni' && d.B === 'Ella' && d.State === 'invited'));
  rej('block: no invite to the kid who blocked', () => run(`apiDuelInvite('Yoni', '${pinOf('Yoni')}', 'Ella', 'live')`));
  rej('block: no duo request either', () => run(`apiDuoInvite('Yoni', '${pinOf('Yoni')}', 'Ella')`));
  check6('report: the admin has it (Reports tab, Pilot card)', rowsOf('Reports').some(r => r.Girl === 'Ella' && r.About === 'Yoni' && r.Reason === 'unkind') &&
    run("apiPilotStats('1234')").reports.some(r => r.kid === 'Ella' && /unkind/.test(r.reason)));
  fresh(); const sa = par('5511').safety;
  check6('report: her parents see the block and the report', sa.blocks.some(b => b.kid === 'Ella' && b.other === 'Yoni') && sa.reports.some(r => r.kid === 'Ella' && r.reason === 'unkind'));
  fresh(); check6('report: the other family does not', par('5522').safety.reports.length === 0 && par('5522').safety.blocks.length === 0);
  check6('report: the audit trail names no kid in the detail', rowsOf('Audit').filter(r => r.Action === 'report').every(r => !/Yoni/.test(r.Detail)));
  fresh(); rej('unblock: only her own parents', () => run("apiParentUnblock(__fc('5522'), 'Ella', 'Yoni')"));
  fresh(); run("apiParentUnblock(__fc('5511'), 'Ella', 'Yoni')");
  check6('unblock: they can meet again', friendsOf('Ella').some(f => f.name === 'Yoni'));

  // 5. Reminders: the parent picks the hour or none; the server sends by the kid's own hour, gently.
  const dayR = ctx.__day; ctx.__day = run(`addDays('${dayR}', 1)`);   // a day she has not practiced yet
  const ep = 'https://fcm.googleapis.com/fcm/send/ella';
  run(`apiPushSubscribe('Ella', '${pinOf('Ella')}', '${ep}', 'Android', false)`);
  const msg = () => { const m = run(`apiPushMessage('${ep}')`); run(`CacheService.getScriptCache().remove(endpointKey('${ep}'))`); return m; };
  msg();
  check6('reminders: the default hour (Settings.ReminderHour)', run(`apiDashboard('Ella', '${pinOf('Ella')}')`).remind === 17);
  fresh(); rej('reminders: a night hour', () => run("apiParentRemind(__fc('5511'), 'Ella', 3)"));
  fresh(); const pr = run("apiParentRemind(__fc('5511'), 'Ella', 19)").groups[0].girls.find(g => g.girl.name === 'Ella');
  run('kidReminders(17)');
  const at17 = msg();
  run('kidReminders(19)');
  const at19 = msg();
  check6('reminders: at her parents\' hour only', pr.remind === 19 && at17.title === 'English with Chacho' && /^Hi Ella/.test(at19.title), J([at17, at19]));
  check6('reminders: gentle, no last call, no other kid\'s name', !/Last call|day ends|waiting for you|Omri|Yoni/.test(J(at19)), J(at19));
  fresh(); run("apiParentRemind(__fc('5511'), 'Ella', 'off')");
  run('kidReminders(19)'); run('kidReminders(17)');
  check6('reminders: off means none', msg().title === 'English with Chacho');
  fresh(); rej('reminders: a kid of another family', () => run("apiParentRemind(__fc('5522'), 'Ella', 18)"));
  ctx.__day = dayR;

  // 6. The microphone: off for every kid until a parent turns it on.
  check6('mic: off by default', run(`apiDashboard('Omri', '${pinOf('Omri')}')`).mic === false && run(`apiDashboard('Aviv', '2694')`).mic === true);
  fresh(); const pm = run("apiParentMic(__fc('5511'), 'Omri', true)").groups[0].girls.find(g => g.girl.name === 'Omri');
  check6('mic: a parent turns it on for one kid', pm.mic === true && run(`apiDashboard('Ella', '${pinOf('Ella')}')`).mic === false);
  run(`apiChatResult('Ella', '${pinOf('Ella')}', 'sa201', 3, 2, 1, true, ['I like cats', 'yes'], 60)`);
  check6('mic: without the parents\' yes nothing said is kept', rowsOf('Chats').filter(r => r.Girl === 'Ella').every(r => r.Said === ''));

  // 7. Deletion covers every tab and column with a kid or a family (and export shows them).
  const H = run('HEADERS'), KC = run('KID_COLS'), GC = run('GROUP_COLS'), NP = run('NO_PERSON_TABS');
  const uncovered = Object.keys(H).filter(t => !NP[t] && !KC[t] && !GC[t]);
  const missing = [].concat(...Object.keys(KC).map(t => KC[t].filter(c => !(H[t] || []).includes(c)).map(c => t + '.' + c)),
    ...Object.keys(GC).map(t => GC[t].filter(c => !(H[t] || []).includes(c)).map(c => t + '.' + c)));
  check6('deletion: every tab is in the delete lists (or holds no person)', !uncovered.length && !missing.length, 'uncovered ' + uncovered.join(',') + ' missing ' + missing.join(','));
  // A column that looks like a reference must be one of the delete keys, or be listed here with the reason it is safe.
  const SAFE = { 'Girls.Group': 'the kid row goes by Name', 'Duels.Winner': 'the row goes by Host or Guest', 'Groups.Name': 'the family row goes by Id', 'Feedback.Group': 'the row goes by Who (the family id)',
    'Reports.Group': 'in GROUP_COLS', 'Rewards.Group': 'in GROUP_COLS' };
  const REF = /^(Girl|Name|Who|A|B|Host|Guest|Group|Blocked|About|Winner|Partner|Kid|Family)$/;
  const loose = [].concat(...Object.keys(H).map(t => H[t].filter(c => REF.test(c) && !(KC[t] || []).includes(c) && !(GC[t] || []).includes(c) && !SAFE[t + '.' + c] && !(t === 'Settings')).map(c => t + '.' + c)));
  check6('deletion: no reference column is left out', !loose.length, loose.join(','));
  fresh(); run("apiFeedback(__fc('5511'), 'We love it', 5)");
  sheets.Feedback.rows.push(['', 'Safe A', 'Safe A', run('today()'), 4, 'an old row with the family name in Who']);
  check6('deletion: the v24 migration gives an old feedback row its family id', run('migrateFeedbackWho()') === 1 && rowsOf('Feedback').filter(r => r.Who === A.groupId).length === 2);
  run(`apiKidBlock('Omri', '${pinOf('Omri')}', 'Yoni', 'stranger')`);
  run(`audit('parent', 'Safe A', '${A.groupId}', 'microphone', 'Ella: on')`);
  fresh(); const ex = run("apiExportData(__fc('5511'), '')");
  check6('export: feedback, blocks and reports are in the family copy', ex.tables.Feedback && ex.tables.Feedback.length === 2 && ex.tables.Blocks && ex.tables.Reports, Object.keys(ex.tables).join(','));
  fresh(); run("apiDeleteData(__fc('5511'), '', '', 'DELETE')");
  const left = v => Object.keys(sheets).filter(t => sheets[t].rows.slice(1).some(r => r.some(c => String(c).trim() === v)));
  const said = v => Object.keys(sheets).filter(t => sheets[t].rows.slice(1).some(r => r.some(c => new RegExp('(^|[^A-Za-z])' + v + '($|[^A-Za-z])').test(String(c)))));
  check6('deletion: nothing of the family is left in any tab, the audit details too', !left('Ella').length && !left('Omri').length && !left(A.groupId).length && !left('Safe A').length &&
    !said('Ella').length && !said('Omri').length, [left('Ella'), left('Omri'), left(A.groupId), left('Safe A'), said('Ella'), said('Omri')].map(x => x.join('/')).join(' | '));
  check6('deletion: the other family keeps its report-free list', rowsOf('Girls').some(k => k.Name === 'Yoni'));

  // 8. Retention: raw opens older than 30 days become daily totals; a kid inactive for 12 months is deleted after a notice.
  const t0 = run('today()'), old = run(`addDays('${t0}', -40)`);
  const ah = sheets.Audit.rows[0];
  const open = (date, hh) => ah.map(h => (h === 'Date' ? date : h === 'Timestamp' ? new SimDate(date + 'T' + hh + ':00:00') : h === 'Action' ? 'open' : h === 'Role' ? 'kid' : h === 'Who' ? 'Yoni' : h === 'Group' ? B.groupId : h === 'Device' ? 'iPhone, app' : ''));
  sheets.Audit.rows.push(open(old, '10'), open(old, '12'), open(old, '18'), open(t0, '09'));
  run("invalidate('Audit')");
  const sw = JSON.parse(run('JSON.stringify(retentionSweep())'));
  const ya = rowsOf('Audit').filter(r => r.Who === 'Yoni');
  check6('retention: three old opens became one daily total, today\'s open stays', ya.some(r => r.Action === 'opens' && r.Detail === '3 opens' && String(r.Date) === old && !r.Device) &&
    !ya.some(r => r.Action === 'open' && String(r.Date) === old) && ya.some(r => r.Action === 'open' && String(r.Date) === t0), J(sw));
  check6('retention: every kid gets a Seen day', rowsOf('Girls').every(k => String(k.Seen || '') !== ''));
  const day0 = ctx.__day;
  ctx.__day = run(`addDays('${t0}', 340)`);
  run('retentionSweep()');
  check6('inactive: after 11 months the admin is told first, nothing deleted', rowsOf('Girls').some(k => k.Name === 'Yoni' && String(k.Inactive) === ctx.__day) &&
    rowsOf('Audit').some(r => r.Action === 'inactive notice' && !/Yoni/.test(r.Detail)));
  ctx.__day = run(`addDays('${t0}', 372)`);
  run('retentionSweep()');
  check6('inactive: after 12 months and the notice, the kid (and a family left empty) is deleted', !left('Yoni').length && !left(B.groupId).length, left('Yoni').join(','));
  ctx.__day = day0;
}

// Platform mode: the database holds exactly what the server has in memory.
if (PLATFORM_MODE) {
  G.markAll(); G.flush();
  const { createGas, sqliteStore, gasJson } = require('../platform/gas.js');
  const G2 = createGas({ store: sqliteStore(ctx.__sqlStore), crypto });
  const names = G2.services.SpreadsheetApp.getActive().getSheets().map(s => s.getName());
  const bad = names.filter(n => gasJson(G2.sheet(n).rows) !== gasJson(G.sheet(n).rows));
  console.log((bad.length || names.length < 19 ? 'FAIL: ' : 'ok: ') + 'reloaded from the database: ' + names.length + ' sheets the same' + (bad.length ? ' | differ: ' + bad.join(', ') : ''));
}
