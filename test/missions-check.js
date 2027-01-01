// Checks the mission content in docs/missions/*.js (specs/missions.md): shapes, answers, ids, catalog topics,
// lengths per level and the recordings. Exits with 1 when something is wrong.
//   node test/missions-check.js            -> report
//   require('./missions-check.js').load()  -> { missions, count } for tools/missions-index.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
// MISSIONS_ONLY=<file> checks one level file alone (parallel writers on other levels can't break the run).
const FILES = process.env.MISSIONS_ONLY ? [process.env.MISSIONS_ONLY] : ['a1', 'a2', 'b1', 'bp', 'b2', 'c1'];
const LEVEL_OF = { a1: 'a1', a2: 'a2', b1: 'b1', bp: 'b1-b2', b2: 'b2', c1: 'c1' };
const SECTION_OF = { g: 'grammar', v: 'vocabulary', l: 'listening', r: 'reading', u: 'use-of-english', w: 'writing' };
// Words in a reading text and in an episode (all its lines), at most, per level.
const READ_MAX = { a1: 170, a2: 230, b1: 300, bp: 350, b2: 400, c1: 460 };
const LISTEN_MAX = { a1: 170, a2: 210, b1: 270, bp: 310, b2: 350, c1: 420 };
const KINDS = ['mc', 'tf', 'type', 'build', 'spot', 'teach', 'sort', 'spell', 'hear', 'find', 'gaps', 'write'];
// The Writer's Desk: the widest word range a piece may ask for, per level (frames, the boxes, only at A1 and A2).
const WRITE_LEN = { a1: [2, 30], a2: [6, 45], b1: [12, 60], bp: [15, 70], b2: [20, 80], c1: [25, 90] };
const VOICES = /^(af|am|bf|bm)_[a-z]+$/;

// The app's own msQuestions / msCount (and the Writer's Desk checklist), taken from Index.html so the count is always
// the one the app uses.
function appCount() {
  const html = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8').split('\r\n').join('\n');
  const grab = name => { const i = html.indexOf('function ' + name + '('); if (i < 0) throw new Error(name + ' not found in Index.html'); return html.slice(i, html.indexOf('\n}\n', i) + 2); };
  return new vm.Script(grab('msQuestions') + grab('msCount') + grab('msWriteCheck') + grab('msWriteText') + grab('msSayText') + grab('msScreens') + grab('msGapItem') + grab('msFixItem') + grab('msFixAgain') + grab('msFixList') + grab('msSaySheet') + html.match(/^const msFill = .*$/m)[0] +
    '; ({ msQuestions, msCount, msWriteCheck, msWriteText, msSayText, msScreens, msFixAgain, msFixList, msSaySheet })').runInNewContext({});
}

// The catalog topic of a mission id (<level><section><nn>, nn = the topic's place in CATALOG): { t, u } or undefined.
// The server keys missions by the topic's address (src/MissionIndex.js); the mission files the phones get carry no address
// (night review 2026-11-01, finding 21: tools/missions-index.js strips url: from them).
function topicOf(id) {
  const mm = /^(a1|a2|b1|bp|b2|c1)([gvlruw])(\d\d)$/.exec(id || '');
  if (!mm) return undefined;
  const CATALOG = new Function(fs.readFileSync(path.join(ROOT, 'src/Catalog.js'), 'utf8') + ';return CATALOG;')();
  return ((CATALOG[SECTION_OF[mm[2]]] || {})[LEVEL_OF[mm[1]]] || [])[Number(mm[3]) - 1];
}

function load() {
  const window = {};
  FILES.forEach(f => {
    // MISSIONS_FILE=<path> (with MISSIONS_ONLY) checks a staging file in that level's format instead.
    const p = process.env.MISSIONS_FILE || path.join(ROOT, 'docs/missions', f + '.js');
    if (fs.existsSync(p)) new vm.Script(fs.readFileSync(p, 'utf8'), { filename: p }).runInNewContext({ window });
  });
  return { missions: window.EQ_MISSIONS || {}, count: appCount() };
}

// A Writer's Desk item: a task, the word and sentence range, its own checks (at most 3), and a model answer that passes
// every check of the app's own msWriteCheck. A frame (A1, A2) has 1 to 3 boxes and an example fill, which is the model.
function checkWrite(it, file, e, count) {
  if (!it.task || it.task.length > 120) e('needs a task (at most 120 characters)');
  if (!it.why) e('needs why');
  if (!it.model) return e('needs a model answer');
  const len = it.len || [], n = it.n || [1, 3], lim = WRITE_LEN[file];
  if (!(len.length === 2 && len[0] >= 1 && len[0] < len[1])) e('len needs [lowest, highest] words');
  else if (lim && (len[0] < lim[0] || len[1] > lim[1])) e('len ' + len.join('-') + ' is outside ' + lim.join('-') + ' for this level');
  if (!(n.length === 2 && n[0] >= 1 && n[0] <= n[1] && n[1] <= 3)) e('n needs [lowest, highest] sentences, 1 to 3');
  (it.need || []).forEach((x, j) => {
    if (!x.t || !(x.any || x.re)) e('need ' + (j + 1) + ' needs t, and any or re');
    if (x.re) { try { new RegExp(x.re, 'i'); } catch (er) { e('need ' + (j + 1) + ': bad re'); } }
    if (x.any && !(Array.isArray(x.any) && x.any.length)) e('need ' + (j + 1) + ': any is a list');
  });
  if ((it.need || []).length > 3) e('at most 3 needs (the checklist must fit the screen)');
  if (it.ideas && !(Array.isArray(it.ideas) && it.ideas.length <= 6 && it.ideas.every(w => typeof w === 'string' && w.length <= 20))) e('ideas: up to 6 short words or phrases');
  if (it.frame) {
    const boxes = (it.frame.match(/_{3,}/g) || []).length;
    if (!(boxes >= 1 && boxes <= 3)) e('a frame needs 1 to 3 boxes (___)');
    if (['a1', 'a2'].indexOf(file) < 0) e('frames are for A1 and A2');
    if (!(Array.isArray(it.fill) && it.fill.length === boxes)) return e('a frame needs fill, one example per box');
    const text = count.msWriteText(it, { gaps: it.fill });
    if (text !== it.model) e('the model must be the frame with its fill: "' + text + '"');
    count.msWriteCheck(it, text, it.fill).filter(c => !c.ok).forEach(c => e('the model fails "' + c.t + '"'));
  } else count.msWriteCheck(it, it.model, null).filter(c => !c.ok).forEach(c => e('the model fails "' + c.t + '"'));
  // Store rule 9 and least data: a task never asks for personal details.
  if (/\b(address|street|school|surname|last name|full name|phone number|photo of you|password|email address)\b/i.test(it.task + ' ' + (it.tip || ''))) e('the task must not ask for personal details');
}

function check() {
  const src = fs.readFileSync(path.join(ROOT, 'src/Catalog.js'), 'utf8');
  const CATALOG = new Function(src + ';return CATALOG;')();
  const { missions, count } = load();
  const errors = [], warns = [], seen = new Set();
  const words = s => String(s).split(/\s+/).filter(Boolean).length;
  let total = 0, questions = 0;
  Object.keys(missions).forEach(file => {
    if (FILES.indexOf(file) < 0) errors.push('unknown file key ' + file);
    (missions[file] || []).forEach(m => {
      const where = (m && m.id) || '?';
      const err = msg => errors.push(where + ': ' + msg), warn = msg => warns.push(where + ': ' + msg);
      total++;
      const mm = /^(a1|a2|b1|bp|b2|c1)([gvlruw])(\d\d)$/.exec(m.id || '');
      if (!mm) return err('bad id');
      if (mm[1] !== file) err('id is not in its level file');
      if (seen.has(m.id)) err('duplicate id'); seen.add(m.id);
      const level = LEVEL_OF[mm[1]], section = SECTION_OF[mm[2]], entry = ((CATALOG[section] || {})[level] || [])[Number(mm[3]) - 1];
      if (!entry) err('no catalog topic ' + section + ' ' + level + ' #' + mm[3]);
      else if (m.url !== undefined && entry.u !== m.url) err('url is not catalog topic #' + mm[3] + ' (' + entry.u + ')');
      if (m.url !== undefined) warn('url: in a mission file (node tools/missions-index.js removes it; the phones do not need it)');
      if (m.type !== section) err('type should be ' + section);
      if (!m.title || m.title.length > 40) err('title missing or too long');
      // kid: the title kids see instead of the catalog topic (night review, finding 10); he: the topic in Hebrew for parents.
      if (!m.kid || m.kid.length > 28 || /\.$/.test(m.kid)) err('kid title missing, too long (28) or ends with a period');
      if (!m.he || !/[\u05d0-\u05ea]/.test(m.he) || m.he.length > 48) err('he (the topic in Hebrew) missing or too long (48)');
      if (m.kid) { const k = file + ':' + m.kid.toLowerCase(); if (seen.has(k)) err('kid title used twice in ' + file); seen.add(k); }
      if (!m.dinner || !/\?$/.test(m.dinner)) err('dinner question missing (ends with ?)');
      const h = m.hook;
      if (!h || !h.q || !Array.isArray(h.o) || h.o.length < 2 || h.o.length > 4 || !(h.a >= 0 && h.a < h.o.length) || !h.reveal) err('hook needs q, 2-4 options, a and reveal');
      const L = m.learn || {};
      if (['rule', 'words', 'keys', 'intro'].indexOf(L.kind) < 0) err('learn.kind');
      if (L.kind === 'rule' && (!(L.lines || []).length || !(L.ex || []).length)) err('rule needs lines and ex');
      if (L.kind === 'words' && !((L.words || []).length >= 6 && L.words.every(w => w.w && w.d))) err('words: at least 6 with w and d');
      if (L.kind === 'words') L.words.forEach(w => { if (w.pic && !fs.existsSync(path.join(ROOT, 'docs/pics', w.pic.replace(/ /g, '-') + '.webp'))) err('no picture ' + w.pic); });
      if (L.predict && !(Array.isArray(L.predict.o) && L.predict.o.length >= 2)) err('predict needs options');
      if (section === 'grammar' && L.kind !== 'rule') err('grammar learns with a rule card');
      if (section === 'vocabulary' && L.kind !== 'words') err('vocabulary learns with word cards');
      if (section === 'listening' && !m.show) err('listening needs show');
      if (section === 'reading' && !m.story) err('reading needs story');
      if (section === 'writing' && !(m.use || []).some(it => it.k === 'write')) err('a writing mission needs a write item in use');
      if (section === 'writing' && L.kind !== 'rule') err('writing learns with a rule card (the tip and an example)');
      if (m.show) {
        const S = m.show;
        if (!(Array.isArray(S.parts) && S.parts.length >= 2 && S.parts.length <= 4)) err('show needs 2-4 parts');
        const who = new Set();
        let n = 0;
        (S.parts || []).forEach((p, i) => {
          if (!(p.lines || []).length) err('part ' + (i + 1) + ' has no lines');
          (p.lines || []).forEach(l => { who.add(l[0]); n += words(l[1]); if (!l[1]) err('empty line'); });
          if (!(p.items || []).length) err('part ' + (i + 1) + ' has no questions');
          const mp3 = path.join(ROOT, 'docs/missions/audio', m.id + '-' + (i + 1) + '.mp3');
          if (!fs.existsSync(mp3)) warn('no recording ' + path.basename(mp3) + ' (the phone reads it aloud)');
        });
        who.forEach(w => { if (!S.voices || !VOICES.test(S.voices[w] || '')) err('speaker ' + w + ' needs a Kokoro voice'); if (!S.names || !S.names[w]) err('speaker ' + w + ' needs a name'); });
        if (n > LISTEN_MAX[file]) err('episode has ' + n + ' words (max ' + LISTEN_MAX[file] + ')');
        m._listenWords = n;
      }
      if (m.story) {
        const C = m.story.chunks || [];
        if (!(C.length >= 2 && C.length <= 4)) err('story needs 2-4 cards');
        const n = C.reduce((a, c) => a + words(c.text || ''), 0);
        if (n > READ_MAX[file]) err('story has ' + n + ' words (max ' + READ_MAX[file] + ')');
        C.forEach((c, i) => { if (!(c.items || []).length) err('card ' + (i + 1) + ' has no questions'); });
        m._readWords = n;
      }
      const qs = count.msQuestions(m), n = count.msCount(m);
      // The redo (specs/exercise-feel.md): every question answered wrong comes back in a shape the app can play, with a right
      // answer among its choices, and so does its second try. Writing and the word detective never come back.
      const back = count.msFixList(count.msScreens(m), qs.map(() => false), {}, 99), never = qs.filter(q => q[0].k === 'write' || q[0].k === 'find').length;
      if (back.length !== qs.length - never) err(m.id + ': the redo brings back ' + back.length + ' of ' + (qs.length - never));
      back.forEach(x => [x.it, count.msFixAgain(x.it)].forEach((it, j) => {
        const bad = it.k === 'mc' || it.k === 'hear' ? !(it.o.length >= 2 && it.o[it.a] && new Set(it.o).size === it.o.length && (!j || it.o[it.a] === x.it.o[x.it.a])) : false;
        if (bad) err(m.id + ' question ' + (x.qn + 1) + ': the redo has no right choice');
        if (it.k === 'mc' && !it.ask && x.it !== qs[x.qn][0] && !/_{3}/.test(it.q)) err(m.id + ' question ' + (x.qn + 1) + ': the redo lost its gap');
      }));
      questions += n;
      if (n < 8 || n > 18) err(n + ' questions (8-18)');
      const items = [];
      ((m.show && m.show.parts) || []).forEach(p => (p.items || []).forEach(it => items.push([it, null])));
      ((m.story && m.story.chunks) || []).forEach((c, ci) => (c.items || []).forEach(it => items.push([it, c])));
      (m.steps || []).forEach(s => { if (!s.name) err('a step needs a name'); (s.items || []).forEach(it => items.push([it, null])); });
      (m.use || []).forEach(it => items.push([it, null]));
      items.forEach(([it, chunk], i) => {
        const e = msg => err('item ' + (i + 1) + ' (' + it.k + '): ' + msg);
        if (KINDS.indexOf(it.k) < 0) return e('unknown kind');
        if (it.k !== 'gaps' && !it.why) e('needs why');
        if (it.k === 'mc' || it.k === 'hear') {
          if (!(Array.isArray(it.o) && it.o.length >= 2 && it.o.length <= 4)) e('2-4 options');
          else if (new Set(it.o.map(x => String(x).toLowerCase())).size !== it.o.length) e('options repeat');
          if (!(it.a >= 0 && it.a < (it.o || []).length)) e('answer out of range');
          if (it.k === 'mc' && !it.q) e('needs q');
          if (it.k === 'hear' && !it.say) e('needs say');
        }
        if (it.k === 'tf' && (typeof it.a !== 'boolean' || !it.q)) e('needs q and a true/false');
        if (it.k === 'tf' && it.a === false && !it.fix) e('a wrong sentence needs fix');
        if (it.k === 'type' && !(Array.isArray(it.a) && it.a.length && it.q && /_{3,}/.test(it.q))) e('needs q with ___ and a list of answers');
        if (it.k === 'build' && !(it.s && it.s.split(' ').length >= 3 && it.s.split(' ').length <= 12)) e('needs s with 3-12 words');
        if ((it.k === 'spot' || it.k === 'teach') && !(it.s && (it.s.match(/\*/g) || []).length === 2 && it.s.split(' ').filter(t => t.indexOf('*') >= 0).length === 1 && typeof it.fix === 'string')) e('needs s with one *word* and fix');
        if (it.k === 'sort' && !(Array.isArray(it.g) && it.g.length >= 2 && it.g.length <= 3 && Array.isArray(it.w) && it.w.length >= 4 && it.w.length <= 8 && it.w.every(w => w[1] >= 0 && w[1] < it.g.length))) e('needs g (2-3) and w (4-8) [word, group]');
        if (it.k === 'spell' && !(/^[a-z]{3,12}$/.test(it.w || '') && it.clue)) e('needs a single lower-case word (3-12 letters) and clue');
        if (it.k === 'find') {
          if (!chunk) e('find belongs to a story card');
          else if (!String(chunk.text).split(/\s+/).some(w => w.toLowerCase().replace(/[^a-z'-]/g, '') === String(it.a).toLowerCase())) e('answer "' + it.a + '" is not a word of its card');
          if (!it.q) e('needs q');
        }
        if (it.k === 'gaps') {
          const marks = (String(it.t || '').match(/\[(\d+)\]/g) || []).map(x => Number(x.slice(1, -1)));
          if (!(Array.isArray(it.gaps) && it.gaps.length >= 2 && marks.length === it.gaps.length && marks.every((x, j) => x === j + 1))) e('t needs [1]..[n] for its gaps');
          (it.gaps || []).forEach((g, j) => { if (!(Array.isArray(g.o) && g.o.length >= 2 && g.a >= 0 && g.a < g.o.length && g.why)) e('gap ' + (j + 1) + ' needs o, a and why'); });
        }
        if (it.k === 'write') checkWrite(it, file, e, count);
        if (it.clip != null && !(m.show && m.show.parts[it.clip])) e('clip points to no part');
        if (it.k === 'mc' && it.q && !/_{3,}/.test(it.q) && !/[?…:]["”]?$/.test(it.q.trim())) warn('item ' + (i + 1) + ': q has no ___, and ends without ?, … or :');
      });
      // A rough time: 25 s a question, the card, the reading and the listening (twice), the hook.
      const est = 20 + 60 + n * 25 + (m._readWords || 0) / 2 + (m._listenWords || 0) / 2.2 * 1.6;
      if (est > 570) warn('about ' + Math.round(est / 60 * 10) / 10 + ' minutes');
      m._est = est;
    });
  });
  return { errors, warns, total, questions, missions };
}

if (require.main === module) {
  const r = check();
  r.warns.forEach(w => console.log('warn: ' + w));
  r.errors.forEach(e => console.log('FAIL: ' + e));
  const ests = [].concat(...Object.values(r.missions)).map(m => m._est).filter(Boolean);
  console.log((r.errors.length ? 'FAIL' : 'ok') + ': ' + r.total + ' missions, ' + r.questions + ' questions' +
    (ests.length ? ', about ' + (Math.round(ests.reduce((a, b) => a + b, 0) / ests.length / 6) / 10) + ' minutes on average (max ' + Math.round(Math.max(...ests) / 6) / 10 + ')' : ''));
  process.exit(r.errors.length ? 1 : 0);
}
module.exports = { load, check, topicOf };
