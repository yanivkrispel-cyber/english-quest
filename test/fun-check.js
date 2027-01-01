// Checks the content of the fun games (docs/fun/bank.js, specs/fun.md): node test/fun-check.js
// Words with a picture that is missing, meanings that are too long or the same, sentences without one wrong word, choices that
// repeat, places and poses that do not exist, postcards too long for a young kid, and the number of postcards on the server.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), docs = f => path.join(root, 'docs', f);
global.window = {};
require(docs('fun/bank.js'));
const F = window.EQ_FUN, errors = [], bad = (where, what) => errors.push(where + ': ' + what);
const has = (dir, name) => fs.existsSync(docs(dir + '/' + name + '.webp'));
const BLOCK = /\b(kill|dead|die|blood|gun|beer|wine|drunk|sexy?|hell|damn|god|devil|hate[sd]?|stupid|fat|ugly)\b/i;
const words = s => s.trim().split(/\s+/).length;

F.crunch.pics.forEach(w => { if (!has('nest/pics', w.replace(/ /g, '-'))) bad('crunch a1', 'no picture for ' + w); });
if (new Set(F.crunch.pics).size !== F.crunch.pics.length) bad('crunch a1', 'a word twice');
for (const lv of ['a2', 'b1', 'b2', 'c1']) {
  const L = F.crunch[lv], seenW = {}, seenM = {};
  if (L.length < 55) bad('crunch ' + lv, 'only ' + L.length + ' words');
  L.forEach(([w, m]) => {
    if (seenW[w]) bad('crunch ' + lv, w + ' twice');
    if (seenM[m]) bad('crunch ' + lv, w + ' and ' + seenM[m] + ' mean the same');
    seenW[w] = 1; seenM[m] = w;
    if (m.length > 26) bad('crunch ' + lv, w + ': the meaning is ' + m.length + ' characters');
    if (w.length > 15) bad('crunch ' + lv, w + ' is too long');
    if (m.toLowerCase().includes(w)) bad('crunch ' + lv, w + ': the word is in its meaning');
  });
}

const all = {};
for (const lv of ['a1', 'a2', 'b1', 'b2', 'c1']) {
  const L = F.oops[lv];
  if (L.length < 20) bad('oops ' + lv, 'only ' + L.length + ' sentences');
  L.forEach((r, i) => {
    const where = 'oops ' + lv + ' ' + (i + 1), [s, right, other, line, place] = r, m = s.match(/\*([^*]+)\*/g) || [];
    if (r.length !== 5) return bad(where, 'needs 5 parts');
    if (m.length !== 1) return bad(where, 'one word in stars, not ' + m.length);
    const x = m[0].slice(1, -1);
    if (/\s/.test(x)) bad(where, 'the wrong word must be one word');
    if (s.replace(/\*/g, '').toLowerCase().match(/[a-z'-]+/g).filter(t => t === x.toLowerCase()).length > 1) bad(where, x + ' is in the sentence twice');
    if (other.length !== 2 || new Set([right, x].concat(other)).size !== 4) bad(where, 'the choices repeat');
    if (!has('nest/places', place)) bad(where, 'no place ' + place);
    if (words(s) > (lv === 'a1' ? 9 : lv === 'a2' ? 11 : 14)) bad(where, words(s) + ' words');
    if (line.length > 60) bad(where, 'his line is ' + line.length + ' characters');
    if (all[s]) bad(where, 'the same sentence again'); all[s] = 1;
    if (BLOCK.test(s + ' ' + line)) bad(where, 'a word kids should not get');
  });
}

// Chacho bursts in, the twists and the round against Chacho (docs/fun/extra.js).
const MOVES = ['sneeze', 'peek', 'side', 'up', 'across'];
Object.entries(F.bursts).forEach(([lv, list]) => list.forEach(([pose, move, text, he], i) => {
  const where = 'burst ' + lv + ' ' + (i + 1);
  if (!has('coco', pose)) bad(where, 'no pose ' + pose);
  if (MOVES.indexOf(move) < 0) bad(where, 'no move ' + move);
  if (text.length > (lv === 'low' ? 60 : 105)) bad(where, text.length + ' characters');
  if (lv === 'low' && !/[\u0590-\u05ff]/.test(he || '')) bad(where, 'no Hebrew');
  if (/coco/i.test(text) || BLOCK.test(text)) bad(where, 'a word that must not be there');
}));
if (F.twists.length !== 7) bad('twists', F.twists.length + ', not seven');
F.jokes.concat(...Object.values(F.versus)).forEach(t => { if (t.length > 60 || BLOCK.test(t)) bad('line', t); });

F.cards.forEach((c, i) => {
  const where = 'card ' + (i + 1);
  if (!has('nest/places', c.place)) bad(where, 'no place ' + c.place);
  if (!has('coco', c.pose)) bad(where, 'no pose ' + c.pose);
  if (i && F.cards[i - 1].place === c.place) bad(where, 'the same place twice in a row');
  if (!c.e || c.e.length > 110) bad(where, 'the easy text is ' + (c.e || '').length + ' characters');
  if (!c.h || c.h.length > 165) bad(where, 'the longer text is ' + (c.h || '').length + ' characters');
  if (!/[\u0590-\u05ff]/.test(c.he || '') || /[A-Za-z]/.test(c.he)) bad(where, 'the Hebrew is missing or has English in it');
  if (Math.max(...c.e.split(/[.!?]+/).map(words)) > 12) bad(where, 'a long sentence in the easy text');
  if (/coco/i.test(c.e + c.h) || BLOCK.test(c.e + ' ' + c.h)) bad(where, 'a word that must not be there');
});
if (new Set(F.cards.map(c => c.place + c.pose)).size !== F.cards.length) bad('cards', 'the same picture twice');
const server = Number((/cards:\s*(\d+)/.exec(fs.readFileSync(path.join(root, 'src', 'Fun.js'), 'utf8')) || [])[1]);
if (server !== F.cards.length) bad('cards', F.cards.length + ' here, ' + server + ' on the server (FUN.cards in src/Fun.js)');

// The mystery series (docs/fun/mystery.js) and the costumes of the month (src/World.js, COSTUME_PAT in Index.html).
require(docs('fun/mystery.js'));
const world = fs.readFileSync(path.join(root, 'src', 'World.js'), 'utf8'), MY = window.EQ_MYST, PETS = ['turtle', 'monster', 'cat', 'cow', 'fawn', 'donkey', 'sheep', 'giraffe', 'elephant', 'lion'];
Object.entries(MY).forEach(([lv, eps]) => {
  const n = Number((new RegExp(lv + ': (\\d+)').exec(/var MYSTERIES = \{.*\}/.exec(world)[0]) || [])[1]);
  if (n !== eps.length) bad('mystery ' + lv, eps.length + ' episodes here, ' + n + ' on the server');
  eps.forEach((e, i) => {
    const at = 'mystery ' + e.id, who = w => w === 'coco' || w === 'grumble' || PETS.indexOf(w) >= 0, clues = e.s.filter(x => x.clue), ask = e.s.filter(x => x.q), last = e.s[e.s.length - 1];
    if (e.id !== lv + '-' + (i + 1)) bad(at, 'the id');
    if (!last.who || e.s.filter(x => x.who).length !== 1) bad(at, 'the suspects come last, once');
    if (clues.length < 3 || clues.length > 5 || new Set(clues.map(x => x.clue)).size !== clues.length) bad(at, clues.length + ' clues');
    if (ask.length < 3) bad(at, 'only ' + ask.length + ' questions');
    e.s.concat(e.end).concat([{ t: e.t, he: e.he, p: e.p }]).forEach(x => {
      const t = x.t || x.q || x.who, max = lv === 'a1' ? 75 : 95;
      if (t.length > max) bad(at, t.length + ' characters: ' + t);
      if (/coco/i.test(t) || BLOCK.test(t)) bad(at, 'a word that must not be there: ' + t);
      if (!/[\u0590-\u05ff]/.test(x.he || '')) bad(at, 'no Hebrew: ' + t);
      if (x.p && !has('nest/places', x.p)) bad(at, 'no place ' + x.p);
      if (x.clue && !has('nest/pics', x.clue)) bad(at, 'no picture ' + x.clue);
      if (x.w && !who(x.w)) bad(at, 'nobody called ' + x.w);
      if (x.w && x.w !== 'grumble' && !(x.w === 'coco' ? has('coco', x.m) : has('pets/' + x.w, '3-' + x.m))) bad(at, x.w + ' has no pose ' + x.m);
      if (x.o && (x.o.length !== 3 || new Set(x.o).size !== 3 || !(x.a >= 0 && x.a < 3))) bad(at, 'the answers of: ' + t);
      if (x.q) x.o.forEach(o => { if (o.length > 34) bad(at, 'a long answer: ' + o); });
      if (x.who) x.o.forEach((o, k) => { if (!who(o) || (k === x.a) === !!x.why[o]) bad(at, 'the suspect ' + o); });
    });
  });
});
const page = fs.readFileSync(path.join(root, 'src', 'Index.html'), 'utf8'), pats = [...world.matchAll(/'~([^']+)'/g)].map(m => m[1].split('.'));
if (pats.length !== 24) bad('costumes', pats.length + ' pieces, not 24');
pats.forEach(f => { if (f.length !== 11 || ['beanie', 'bow', 'scarf', 'cape'].indexOf(f[0]) < 0) bad('costumes', f.join('.')); if (!new RegExp("(^|[\\s'])" + f[9].replace(/-/g, ' ') + "'?: \\[").test(page.slice(page.indexOf('const COSTUME_PAT')))) bad('costumes', 'no pattern ' + f[9]); });

if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
console.log('fun OK: ' + F.crunch.pics.length + ' pictures, ' + ['a2', 'b1', 'b2', 'c1'].map(l => F.crunch[l].length).join('/') + ' meanings, '
  + Object.values(F.oops).map(l => l.length).join('/') + ' silly sentences, ' + F.cards.length + ' postcards, ' + Object.values(MY).map(l => l.length).join('+') + ' mysteries');
