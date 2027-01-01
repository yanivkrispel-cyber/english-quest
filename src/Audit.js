// The audit trail (tab Audit, specs/audit.md): who came in, wrong PINs and codes, and what parents, the admin, the
// teacher and the owner (by hand in the sheet) changed. Kids' practice already has its own tabs (Log, Games, Chats...);
// apiAudit merges them with this tab into one timeline for the admin's Audit card.
// An open counts once per half hour per person and device, so a refresh or a return to home is not a new visit.

var AUDIT = { openGapSec: 1800, maxDays: 30, max: 600 };
// The phone's coarse label, sent by the app with every call ("iPhone, app"); set by doPost for this request.
var REQ_DEV = '';

function cleanDev(dev) {
  dev = String(dev || '');
  return /^(iPhone|iPad|Android phone|Android tablet|Computer), (app|browser)$/.test(dev) ? dev : '';
}

// Never breaks the call it records.
function audit(role, who, group, action, detail, ok) {
  try {
    appendRow('Audit', { Timestamp: new Date(), Date: today(), Role: role, Who: String(who || ''), Group: String(group || ''), Action: action,
      Detail: String(detail == null ? '' : detail).slice(0, 200), Ok: ok === false ? 'no' : 'yes', Device: REQ_DEV });
  } catch (e) { console.error(e); }
}

// The detail is how long this phone's previous open took to show its first screen ("1.4s saved", "20s wait" = still
// waiting after 20 s), sent by the app (specs/perf-phase2.md). An open is not written to the sheet during the call (a
// sheet write costs the kid most of a second): it waits in the cache, and auditFlush writes the waiting rows (the
// warmCache trigger every 10 minutes, and before the admin reads the trail).
function auditOpen(role, who, group) {
  var k = 'AO:' + role + ':' + String(who).toLowerCase() + ':' + REQ_DEV;
  var row = { Timestamp: new Date().toISOString(), Date: today(), Role: role, Who: String(who || ''), Group: String(group || ''), Action: 'open',
    Detail: REQ_OPEN ? 'last open ' + REQ_OPEN : '', Ok: 'yes', Device: REQ_DEV };
  var lock = LockService.getScriptLock();
  try {
    var c = CacheService.getScriptCache();
    if (c.get(k)) return;
    c.put(k, '1', AUDIT.openGapSec);
    if (lock.tryLock(1500)) {
      try {
        var q = JSON.parse(c.get('AQ') || '[]');
        if (q.length < 300) { q.push(row); c.put('AQ', JSON.stringify(q), 21600); return; }
      } finally { lock.releaseLock(); }
    }
  } catch (e) {}
  audit(role, who, group, 'open', row.Detail);
}

// Writes the opens and the wrong PINs waiting in the cache to the Audit tab, in one write.
function auditFlush() {
  opsFlush();   // the feature counts and the phones' error reports (Ops.js) wait the same way
  var lock = LockService.getScriptLock(), q;
  try {
    if (!lock.tryLock(5000)) return;
    try {
      var c = CacheService.getScriptCache();
      q = JSON.parse(c.get('AQ') || '[]');
      var w = JSON.parse(c.get('AW') || '{}');
      Object.keys(w).forEach(function (k) { q.push(auditWrongRow(w[k])); });
      q.sort(function (x, y) { return x.Timestamp < y.Timestamp ? -1 : x.Timestamp > y.Timestamp ? 1 : 0; });
      if (!q.length) return;
      c.remove('AQ'); c.remove('AW');
    } finally { lock.releaseLock(); }
    var sh = sheet('Audit'), head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    sh.getRange(sh.getLastRow() + 1, 1, q.length, head.length).setValues(q.map(function (r) {
      return head.map(function (h) { return h === 'Timestamp' ? new Date(r.Timestamp) : r[h] === undefined ? '' : r[h]; });
    }));
    invalidate('Audit');
  } catch (e) { console.error(e); }
}

// The app's measure of its last open: seconds to the first screen and where it came from.
var REQ_OPEN = '';
function cleanOpen(s) {
  s = String(s || '');
  return /^\d{1,3}(\.\d)?s (saved|server|offline|wait)$/.test(s) ? s : '';
}

// How long the server takes (specs/perf-phase2.md): the last 40 times of each call, and of apiDashboard's parts, in the
// cache (no sheet). The admin's Audit card shows the median and the slowest. apiDuelPoll is left out (every 2 s in a duel).
var PERF_KEEP = 40;
function perfNote(fn, ms, parts) {
  if (fn === 'apiDuelPoll') return;
  try {
    var c = CacheService.getScriptCache(), p = JSON.parse(c.get('PERF') || '{}');
    var add = function (k, v) { (p[k] = p[k] || []).push(Math.round(v)); if (p[k].length > PERF_KEEP) p[k].shift(); };
    add(fn, ms);
    if (parts) Object.keys(parts).forEach(function (k) { add(fn + '.' + k, parts[k]); });
    c.put('PERF', JSON.stringify(p), 21600);
  } catch (e) {}
}
function perfSummary() {
  var p = {};
  try { p = JSON.parse(CacheService.getScriptCache().get('PERF') || '{}'); } catch (e) {}
  return Object.keys(p).sort().map(function (k) {
    var a = p[k].slice().sort(function (x, y) { return x - y; });
    return { fn: k, n: a.length, median: a[Math.floor(a.length / 2)], max: a[a.length - 1] };
  });
}
var PERF_PARTS = null;

// A wrong PIN or code for a name that exists (checkPin keys: 'girl:<name>', 'parent:<family id>', 'admin', 'teacher'; made-up
// names keep nothing). Not written during the call (finding 6: a write per wrong try): the tries of one name wait in the
// cache under AW, memory only on Cloudflare, and auditFlush writes one line per name: how many tries, and the lock.
function auditPin(key, fails, rule) {
  var role = key, who = '', group = '', action = 'wrong PIN';
  if (key.indexOf('girl:') === 0) {
    var kid = findGirl(key.slice(5));
    if (!kid) return;
    role = 'kid'; who = kid.Name; group = groupOf(kid);
  } else if (key.indexOf('parent:') === 0) {
    var g = findGroup(key.slice(7));
    if (!g) return;
    role = 'parent'; who = g.Name; group = String(g.Id); action = 'wrong code';
  } else if (key === 'admin') action = 'wrong passphrase';
  else if (key === 'teacher') action = 'wrong code';
  var lock = LockService.getScriptLock();
  try {
    if (lock.tryLock(1500)) {
      try {
        var c = CacheService.getScriptCache(), w = JSON.parse(c.get('AW') || '{}');
        var e = w[key] || (w[key] = { at: new Date().toISOString(), date: today(), role: role, who: who, group: group, action: action, n: 0, device: REQ_DEV });
        e.n++;
        if (fails >= rule.max) e.locked = Math.round(rule.sec / 60);
        if (Object.keys(w).length <= 200) { c.put('AW', JSON.stringify(w), 21600); return; }
      } finally { lock.releaseLock(); }
    }
  } catch (err) {}
}
function auditWrongRow(e) {
  var detail = (e.n === 1 ? '1 try' : e.n + ' tries') + (e.locked ? ', then locked for ' + (e.locked >= 120 ? e.locked / 60 + ' hours' : e.locked + ' minutes') : '');
  return { Timestamp: e.at, Date: e.date, Role: e.role, Who: e.who, Group: e.group, Action: e.action, Detail: detail, Ok: 'no', Device: e.device || '' };
}

// A join screen opened from a closed or wrong invite link (once an hour per code, so a reload adds nothing).
function auditInviteRefused(code) {
  try {
    var c = CacheService.getScriptCache(), k = 'AI:' + String(code || '').slice(0, 24).toLowerCase();
    if (c.get(k)) return;
    c.put(k, '1', 3600);
  } catch (e) {}
  var closed = String(getSetting('InviteOpen') || '').trim().toLowerCase() !== 'yes';
  audit('join', '', '', 'invite refused', closed ? 'the link is closed' : 'wrong code', false);
}

// Called by onEdit: a change the owner made by hand in the sheet.
function auditSheetEdit(e) {
  try {
    var sh = e && e.range && e.range.getSheet();
    if (!sh || sh.getName() === 'Audit') return;
    var detail = sh.getName() + '!' + e.range.getA1Notation();
    if (e.range.getNumRows() === 1 && e.range.getNumColumns() === 1) {
      var head = String(sh.getRange(1, e.range.getColumn()).getValue() || '');
      // PINs and codes are never copied into the trail.
      var secret = /PIN|Code/i.test(head) || /PIN|Code/i.test(String(sh.getRange(e.range.getRow(), 1).getValue() || ''));
      detail += ' (' + head + ')' + (secret || e.value === undefined ? '' : ' = ' + String(e.value).slice(0, 60));
    }
    audit('owner', 'sheet', '', 'sheet edit', detail);
  } catch (err) { console.error(err); }
}

// The admin's Audit card: the last `days` days (1 to 30), newest first, and a summary per family.
function apiAudit(pin, days) {
  ensureSetup();
  if (!parentAccess(pin).isAdmin) throw new Error('Only the admin can see this');
  auditFlush();
  days =Math.max(1, Math.min(AUDIT.maxDays, Number(days) || 7));
  var t = today(), from = addDays(t, 1 - days);
  var kids = {}, gname = {};
  readTable('Girls').forEach(function (k) { kids[k.Name] = groupOf(k); });
  groups().forEach(function (g) { gname[String(g.Id)] = g.Name; });
  var inRange = function (r) { var d = String(r.Date || '').slice(0, 10); return d >= from && d <= t; };
  var at = function (r, v) {
    var d = v instanceof Date ? v : new Date(v);
    return isNaN(d.getTime()) ? new Date(String(r.Date).slice(0, 10) + 'T12:00:00').getTime() : d.getTime();
  };
  var ev = [];
  var push = function (r, e) { e.at = at(r, r.Timestamp || r.Created); e.date = String(r.DoneOn || r.Date).slice(0, 10); ev.push(e); };
  var kid = function (r, action, detail) {
    push(r, { role: 'kid', who: r.Girl, group: kids[r.Girl] || '', action: action, detail: detail, ok: true, device: '', practice: true });
  };
  var score = function (r) { return r.Total ? r.Correct + '/' + r.Total : ''; };

  readTable('Audit').filter(inRange).forEach(function (r) {
    push(r, { role: r.Role, who: r.Who, group: r.Group, action: r.Action, detail: r.Detail, ok: r.Ok !== 'no', device: r.Device || '' });
  });
  readTable('Log').filter(inRange).forEach(function (r) {
    kid(r, r.Section === 'level' ? 'level (old link)' : r.Mission ? 'mission' : 'task', [r.Mission || r.Title, score(r), r.Points ? r.Points + ' points' : ''].filter(String).join(' · '));
  });
  readTable('Games').filter(inRange).forEach(function (r) { kid(r, 'game', [r.Game, r.Level, score(r)].filter(String).join(' · ')); });
  readTable('Gates').filter(inRange).forEach(function (r) { kid(r, 'gate', r.From + ' to ' + r.To + ' · ' + score(r) + (r.Passed === 'yes' || r.Passed === true ? ' · passed' : '')); });
  readTable('Chats').filter(inRange).forEach(function (r) { kid(r, 'talk with Chacho', r.Talk + ' · ' + r.Voice + ' aloud, ' + r.Tiles + ' tapped'); });
  readTable('Shop').filter(inRange).forEach(function (r) { if (String(r.Sentence || '').indexOf('Costume: ') === 0) kid(r, 'costume of the month', String(r.Sentence).slice(9)); else kid(r, 'bought', r.Item + (r.Paid ? ' · ' + r.Paid + ' coins' : '')); });
  readTable('Placements').filter(inRange).forEach(function (r) { kid(r, 'level test', 'form ' + r.Form + ' · ' + r.Level + ' · ' + score(r)); });
  readTable('Flags').filter(inRange).forEach(function (r) {
    if (r.Girl === 'Teacher') push(r, { role: 'teacher', who: 'teacher', group: '', action: 'flag', detail: r.Mission + ' ' + r.Item, ok: true, device: '' });
    else kid(r, 'flag', r.Mission + ' ' + r.Item);
  });
  readTable('Feedback').filter(inRange).forEach(function (r) {
    push(r, { role: r.Who === 'admin' ? 'admin' : 'parent', who: r.Group, group: r.Who === 'admin' ? '' : r.Who, action: 'feedback',
      detail: (r.Score ? r.Score + '/5 · ' : '') + String(r.Text || '').slice(0, 80), ok: true, device: '' });
  });
  readTable('Duels').filter(inRange).forEach(function (r) {
    push(r, { role: 'kid', who: r.Host, group: kids[r.Host] || '', action: r.Mode === 'boss' ? 'boss battle' : r.Mode === 'talk' ? 'talk & tap' : 'duel',
      detail: (r.Guest ? 'with ' + r.Guest + ' · ' : '') + r.State, ok: true, device: '', practice: true });
  });
  ev.sort(function (a, b) { return a.date === b.date ? b.at - a.at : a.date < b.date ? 1 : -1; });

  // Per family: visits (opens) of kids and of the parent, the last time someone came in, and the devices seen.
  var fams = {};
  groups().forEach(function (g) { fams[String(g.Id)] = { id: String(g.Id), name: g.Name, kidOpens: 0, parentOpens: 0, wrong: 0, last: 0, active: {}, devices: {} }; });
  var devices = {};
  ev.forEach(function (e) {
    var f = fams[e.group];
    if (e.device && e.role !== 'join') devices[e.device + '|' + e.role + '|' + e.who] = e.device;
    if (!f) return;
    if (e.action === 'open') { if (e.role === 'kid') f.kidOpens++; else f.parentOpens++; }
    if (!e.ok) f.wrong++;
    if (e.ok && e.role !== 'owner') f.last = Math.max(f.last, e.at);
    if (e.role === 'kid' && e.ok) f.active[e.who + '|' + e.date] = 1;
    if (e.device) f.devices[e.device] = 1;
  });
  var split = {};
  Object.keys(devices).forEach(function (k) { split[devices[k]] = (split[devices[k]] || 0) + 1; });
  return {
    days: days, from: from, today: t, perf: perfSummary(), health: healthInfo(), errors: errSummary(days),
    events: ev.slice(0, AUDIT.max).map(function (e) { e.family = gname[e.group] || ''; return e; }),
    more: Math.max(0, ev.length - AUDIT.max),
    families: Object.keys(fams).map(function (id) {
      var f = fams[id];
      return { id: id, name: f.name, kidOpens: f.kidOpens, parentOpens: f.parentOpens, wrong: f.wrong, last: f.last || null,
        kidDays: Object.keys(f.active).length, devices: Object.keys(f.devices) };
    }).sort(function (a, b) { return (b.last || 0) - (a.last || 0); }),
    devices: split
  };
}
