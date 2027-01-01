# The fun layer: two games, three goals and Chacho's chest

Owner, 2027-01-01: "תבנה את הכל במקצועיות לפי ההמלצות" (the proposal: https://claude.ai/artifact/FHDCGQygSCtc8evbGHpdxG). Stage 1 of three:
a reason to stay after the mission and to come back tomorrow. Stage 2: small surprises (Chacho bursts in, twist of the day, play against Chacho,
comeback quest). Stage 3: a whole world (mystery series, costume of the month, radio shelf, gold stones, month card).

Borrowed from Duolingo: Match Madness (fast pairs), silly sentences, daily quests with a chest. Left out on purpose: hearts and energy,
leagues, a sad parrot, paid or random prizes, "only today", guilt for a missed day.

## Files

| What | Where |
| --- | --- |
| Words, sentences, postcards, jokes | `docs/fun/bank.js` (`EQ_FUN`), checked by `node test/fun-check.js` |
| The two games, the chest, the postcards | `docs/fun/play.js` (`FN`, one top-level name, its own CSS, classes `fn-`) |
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

## Who has it

Kids with a level. Not the Nest, and not before the level test (`dash.fun` is null and nothing is drawn). XP: Crunch up to 10, Oops 2 per
sentence and 5 for a clean round, inside the games' cap of 60 a day. Counted in the Pilot card as `crunch`, `oops`, `chest`.

## Checks

`test/tablet.html?screen=crunch|crunch-play|oops|oops-pick|oops-done|chest|postcard` (and `&phones`), `test/home-fit.html` (Today and Play).
To measure after launch: rounds a kid plays after the mission, and how many come back the next day.
