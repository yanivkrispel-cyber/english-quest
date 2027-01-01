# The fun layer: two games, three goals and Chacho's chest

Owner, 2027-01-01: "תבנה את הכל במקצועיות לפי ההמלצות" (the proposal: https://claude.ai/artifact/FHDCGQygSCtc8evbGHpdxG). Stage 1 of three (live 2027-01-01):
a reason to stay after the mission and to come back tomorrow. Stage 2 (built 2027-01-01): small surprises (Chacho bursts in, twist of the day, play against Chacho,
comeback quest), described at the end. Stage 3: a whole world (mystery series, costume of the month, radio shelf, gold stones, month card).

Borrowed from Duolingo: Match Madness (fast pairs), silly sentences, daily quests with a chest. Left out on purpose: hearts and energy,
leagues, a sad parrot, paid or random prizes, "only today", guilt for a missed day.

## Files

| What | Where |
| --- | --- |
| Words, sentences, postcards, jokes | `docs/fun/bank.js` (`EQ_FUN`), checked by `node test/fun-check.js` |
| The two games, the chest, the postcards | `docs/fun/play.js` (`FN`, one top-level name, its own CSS, classes `fn-`) |
| The surprises of stage 2 | `docs/fun/extra.js` (`FX`, its own CSS, classes `fx-`) |
| Stage 3: mysteries, radio shelf, gold stones, costume, month | `docs/fun/world.js` (`FW`, classes `fw-`), the stories in `docs/fun/mystery.js` (`EQ_MYST`), server `src/World.js` (`dash.world`) |
| Loading, saving, the goal strip, entry points | `src/Index.html`: `loadFun`, `openFun`, `funSave`, `goalStrip`, `goalsRefresh`, `chestChip`, `homePills` |
| Server | `src/Fun.js`: `apiFunResult`, `apiChestOpen`, `funInfo` (`dash.fun`), tab `Postcards`, column `Games.Score`; `node test/fun-sim.js` |
| Voice | `tools/voice-list.js` lists every line; recorded as Achird under `docs/say/` |

After a change to docs/fun raise `FUN_V`; after new lines record (`python tools/voice_google.py`) and raise `SAY_V`.

## Crunch Time

45 seconds, four pairs on the board: a clay picture and its word (A1), a word and a short meaning (A2 and up). Every pair is a cracker that flies
to Chacho; from five in a row he puts sunglasses on and a pair is two crackers. A mistake only ends the run. Two pairs are always refilled together
and mixed, so a new pair never gives itself away, and two pairs on the board never have meanings that could be swapped (`defClash`).
**Calm mode** has no clock: twelve pairs, the board empties. The clock stops when the app is in the background. The only comparison is with the
kid's own best at that level (`dash.fun.best`); nobody else's number is shown. It is a voluntary game: missions still have no clock.

## Oops, Chacho!

Five sentences in which Chacho mixed up one word ("The music is too cloud"). Tap the silly word, then choose what he meant; his picture changes, feathers
fly and he says something about it. Two wrong taps and the word turns yellow. A round always ends with five fixed sentences. Seen sentences
come back last (`eq_oops_<name>` on the phone).

## Three goals, one chest

The same for every kid that day, worked out from the day's rows (`funGoals`): a mission; 10 crackers or 3 fixed sentences (day parity); and by turns 10
right answers in the games, a talk with Chacho, or the other new game. Three done = one postcard row for the day, closed until the kid opens the chest.
The order of the postcards is fixed, so every kid gets all 45 and there is no luck in it; a missed day loses nothing and closed chests wait.
After 45 the album starts again in gold.

Where a kid sees it: the second pill on Today (an invite comes first), a chip on Play, a strip on the finish screen of missions, games and talks,
and a dot on the Today tab while a chest waits. No push messages.

Opening is safe to repeat: the phone sends the number it expects, so a lost answer shows the same postcard again; a round carries an id,
so one that is sent twice counts once (`FS:` in the cache, 6 hours).

## Chacho bursts in

Between two questions of a mission or a game played alone, after a right answer, Chacho comes in from the side, from below, upside down or with
a sneeze and says one short funny line (`EQ_FUN.bursts`: `low` with Hebrew help for A1 and A2, `high` for the rest). One tap anywhere goes on, and he
leaves by himself. Every third practice at most, never at the first two questions or the last, never in the gate, duels, the level test or the
redo. A kid who taps him away at once three times in a row meets him every tenth practice (`eq_burst_<name>`). Lines do not repeat until all were heard.

## Twist of the day

One silly rule for the games played alone, never for missions: squeaky voice, upside-down pictures, feathers on right answers, jelly buttons, a giant voice,
disco colors, big heads. Chosen by the date, so everyone has the same one and all seven come round every week: nothing is missed. The chip on the
Play tab shows it and turns it off for the day. The voice changes only when a line starts by itself; a hearing question and every speaker
button play the plain voice. CSS hangs on `html[data-tw]`, which `renderDash` clears.

## Against Chacho

Always there in the friends row of the Play tab: first when no friend is online, after them when one is. Eight mixed questions from the kid's level on the same engine as the
games alone (`G.bot`). Chacho answers after the kid, so there is no clock. He errs in a funny way and keeps the race close: 30% right when he leads,
60% level, 72% one behind, 88% further behind. He is never sad and losing costs nothing. Saved as `Games.Game = chacho` through `apiGameResult`, with the missed items for the review, and it counts for the gate's mastery like the games alone (not for the duo quest).

## The comeback quest

A streak of three days or more that broke up to two weeks ago is asleep: three practices (missions, games, talks) within three days wake it up, the third of them today. Free, no last
call, at most once in two weeks, and when it is over nothing is said. The missed days are kept as one `Bonus` row without XP
(`Kind = comeback`, `Ref = comeback:<first>:<last>`); `streakInfo` steps over them without counting them. Shown under the pet on Today and on finish screens.

## Stage 3: a whole world

**Detective Chacho** (A1 and A2, four episodes each). A story of about twelve short lines read by Chacho, three or more clues with a picture that stay in the
notebook, three questions about what was just said, and one last question: who did it. Each wrong suspect gets a reason from the clues, and the answer always
follows from them. Questions are retried until right; the first try counts (2 XP each). The next episode opens on the Sunday after one was solved; solved ones can be
played again. Hebrew shows line by line on request. Play tab, card "Listen and solve". A new episode: add it to `mystery.js`, raise the number in `MYSTERIES`
(`World.js`), `node test/fun-check.js`, record, `SAY_V` and `FUN_V`.

**Radio shelf**: the shows of the listening missions a kid has finished, to hear again with the words and without questions. Nothing is saved.

**Gold stones**: a finished station on the map opens a sheet with "Play for gold": the same mission without hints, Hebrew help or the words of a show. 85% right
the first time turns the stone to gold (5 XP the first time only). Under that the stone simply waits. Not for writing missions.

**Costume of the month**: any seven practice days in a month, in any order, open two Studio pieces in a pattern that the Studio does not have (`COSTUME_PAT`).
Free and never sold. A month that was missed is not lost: after this month's costume, every seven more practice days give an earlier one.

**The month**: on the Me tab the kid's own numbers, without a way to share. In the parents' area the same numbers as a picture with the first name only,
made on the phone, and it goes only where the parent sends it.

## Who has it

Kids with a level. Not the Nest, and not before the level test (`dash.fun` is null and nothing is drawn). XP: Crunch up to 10, Oops 2 per
sentence and 5 for a clean round, inside the games' cap of 60 a day. Counted in the Pilot card as `crunch`, `oops`, `chest`, `versus`, `burst`, `twist` (the twist switched off), `gold`, `shelf`, `mystery`, `costume`, `month`.

## Checks

`test/tablet.html?screen=crunch|crunch-play|oops|oops-pick|oops-done|chest|postcard|versus|versus-end|burst|comeback|mystery|mystery-clue|mystery-who|mystery-end|shelf|station|gold-end|costume|costume-new|month|month-parent` (and `&phones`), `test/home-fit.html` (Today and Play).
To measure after launch: rounds a kid plays after the mission, and how many come back the next day.
