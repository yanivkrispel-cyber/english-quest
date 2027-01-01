# English Quest — notes for Claude

Read `README.md` first (features, architecture, sheet tabs, API, deploy). This file holds the
working rules and the traps learned while building it.

## How the owner wants to work
- Do the work end-to-end yourself (clasp, gh, git). Only ask the owner for things that need their
  login or consent (OAuth approval in the Apps Script editor, GitHub device login).
- Premium look: Liquid Glass design (`Design2.jpg` in the parent folder is the reference, the rules are
  `specs/design.md`), Phosphor icons in gradient tiles. **No emoji as UI icons** ("makes it cheap"). Emoji are fine inside
  WhatsApp message text. UI language: English. Talk to the owner in Hebrew.
- Ask only when a decision is genuinely theirs; otherwise pick a sensible default and say so.

## The parrot is Chacho (owner, 2026-10-30)
Coco was renamed **Chacho** (Hebrew צ׳אצ׳ו, with a geresh U+05F3, never an apostrophe inside JS strings), and the app
**English with Chacho**: "English with Coco" was already a Marshall Cavendish product and the Instagram names were taken
(Instagram: `@english.with.chacho`). Everything a kid or parent sees or hears says Chacho. On purpose the old name stays in
code and addresses: `COCO`, `coco`, `cocoSrc`, `cocoGrade`, `chatCoco`, `docs/coco/` (the art), `eq_*` keys, the Cloudflare
names and the domain coco.coachkrispel.com (installed apps and kids' links depend on it). Never write "Coco" in new
visible text. The one-off script was `tools/rename-chacho.js`. Pilot kids got a silent switch (owner's choice).

## Store rules for every change (owner, 2026-10-27)
The app may be sold on Google Play and the App Store later, as a kids' app (Apple Kids Category, Google Families Policy,
COPPA). **Every change must follow the rules in `specs/store-readiness.md`**: no third-party tracking, nothing leaves the
kids' side without a parental gate, kids meet kids only through preset content with a parent switch, least data (and
the data list there updated), deletable data, permissions in context with a fallback, no money outside store billing and
no loot boxes, no pressure on kids, age-appropriate content. A change that cannot meet a rule yet adds a line to the
gaps list in that file in the same commit, and the owner hears about it.

## One design for every screen (owner, 2026-10-27)
"שלא יהיה עוד עיצובים לא תואמים": **every new or changed screen follows `specs/design.md`**: the `:root` tokens, `.glass` /
`.soft` / `.sheet` surfaces, `.btn` pills (one `.btn-primary` per screen), Phosphor icons in `.tile`s, clay art, Plus Jakarta
Sans. No new colors, button styles, card styles or fonts; reuse the closest existing screen's classes. Before shipping,
look at it next to its neighbours (home tabs, a mission, the parent view). A screen that looks like another app is a bug.

## Tablets for every change (owner, 2026-10-27)
Young kids have no phone of their own: they play on a parent's tablet (iPad, Android). **Every new or changed screen must
work on a tablet, portrait and landscape**, checked at `http://localhost:8787/test/tablet.html` (`specs/tablet.md`) as well
as on a phone frame, before it ships. No change is done until it is checked on both. The Nest (ages 2 to 7) is tablet
first. Tablets get the phone layout scaled (`tabletFit`); never add width breakpoints of your own.

## Change → test → deploy
1. Edit `src/` (server: `Code.js`, `Push.js`; UI: `Index.html`). Game content: `docs/games.js`
   (check with `node test/games-check.js`); pet art: see `tools/PETS.md`. Mission content: `docs/missions/<level>.js`
   (`node test/missions-check.js`, then `node tools/missions-index.js` to rewrite `src/MissionIndex.js`, then record new
   episodes with `python tools/voice_google.py` and raise `MISSIONS_V` in Index.html). Talk with Chacho scripts:
   `docs/talk/<level>.js` (`node test/talk-check.js`, then `python tools/voice_google.py` and raise `TALK_V`). **Every spoken
   line is Chacho in one voice, Achird** (`specs/voice.md`): new words or sentences in games and missions also go through
   `python tools/voice_google.py` (then raise `SAY_V`), or the phone's voice reads them.
2. `node test/sim.js` (extend it for new server behaviour), `node test/ui-check.js` (Index.html traps) and, for
   crypto, `node test/push-crypto.js`.
3. Visual check: `node test/preview.js`, serve `app/` (`python -m http.server 8765`), open
   `http://localhost:8765/test/preview.html` with the Chrome tools (served from app/ so it can load
   `docs/games.js` and the pet art). Mock data; any PIN works; Aviv has a pet and an open gate (finishing
   the challenge with under 12/15 fails, 12+ passes and plays the ceremony), Ziv has no pet, Ron is new.
   Use a fresh port for real-server tests so stored mock PINs aren't sent to the live API.
   Two-player features: `node test/dev-server.js` runs the real server code (mocked Google services, 1.2 s per
   call like Apps Script) on port 8787. Open `http://localhost:8787/test/dev.html` and `http://127.0.0.1:8787/test/dev.html`
   in two tabs (separate storage); kids Aviv 2694, Ziv 4821, Ron 7356, admin 1234, the family's parents 246810. The page is rebuilt from
   `src/Index.html` on every load; server edits need a restart. Bad networks on purpose:
   `/dev/chaos?mode=hang|500|html|busy&n=2`. The dev page has the service worker too, so after an edit the first
   reload still shows the old page (with the update bar); reload once more.
   **Every visual change: a phone frame and `test/tablet.html` (portrait and landscape), against `specs/design.md`.**
4. `node build-pages.js && clasp push --force && clasp update-deployment <id from README>`, then `npx wrangler deploy`
   (the front end at https://coco.coachkrispel.com, Cloudflare account of the owner, wrangler logged in) and
   `node tools/warm.js` (the slow first call of a new version, so no kid gets it).
5. Commit and `git push` (GitHub Pages rebuild: the old address, which only shows the "new home" screen). Commit trailer lines per the session's attribution rules.
6. Quick live check: `curl -sL -H "Content-Type: text/plain" --data '{"fn":"apiPublic","args":[""]}' <exec URL>`.

## Traps (each one bit us)
- **HtmlService strips `//` in inline JS, even inside strings** (it treats it as a comment). In
  `src/Index.html` write URLs as `'https:' + '/' + '/host/...'`. Check with:
  `awk '/<script>/,/<\/script>/' src/Index.html | grep -v "^\s*//" | grep "//"` → must print nothing.
- **Cross-file references at load time break the whole project.** Files load in order into one
  global scope; top-level code in `Code.js` must not reference functions from `Push.js`
  (hence `api()` builds the function table per request, and the curve is created lazily via `ec()`).
- **New OAuth scopes need the owner's consent, and web requests can't show it.** Adding a service
  (e.g. UrlFetchApp) makes every call that uses it fail until the owner runs a function from the
  editor and approves (`authorizeNotifications` in `Push.js` exists for this). Deploy such changes
  to a temporary deployment first, or warn the owner before switching the main one.
- `google.script.run` turns `null` into `undefined` → compare with `== null` in the UI.
- Google child accounts (< 13) cannot open Apps Script web apps → kids must use the Pages URL.
- `wa.me` links break emoji → use `https://api.whatsapp.com/send?text=`.
- The Bash tool's heredocs eat backslashes → write files containing `\` with the Write tool, or
  patch with a small Node script written by the Write tool.
- Sheet reads cost 0.3–1 s each: use `readTable()` (request memo + CacheService); writes go through
  `appendRow` / `setGirlField` / `setSetting`, which invalidate the cache. Fresh reads
  (`readTableUncached`) inside the script lock for anything that must not duplicate.
- Schema changes: add columns to `HEADERS`, bump `SETUP_VERSION`; `ensureSetup()` adds missing
  columns/tabs and runs migrations once. `appendRow` writes by header name, so column order is free.
- `docs/games.js` must stay out of `src/`: clasp pushes every .js in src/ to Apps Script, and its
  `window.EQ_GAMES = ...` would break the whole server project.
- The gate challenge size lives in two places: `GATE_MIX` in `Index.html` must add up to `JOURNEY.items`
  in `Code.js` (15). The server rejects any other total.
- Pet art is made in the Gemini web app (free, with a daily limit): one new chat per sheet,
  otherwise characters bleed into each other; download each sheet from a fresh tab. Recipe, prompts and
  fixes: `tools/PETS.md`.
- **The working tree has CRLF line endings** (core.autocrlf). Scripted multi-line replacements must normalize
  `\r\n` first (read, replace with LF, write back with CRLF), or nothing matches.
- **Duels poll the server about every 2 s.** Keep `apiDuelPoll` to CacheService only (no sheet reads; state changes
  happen under the script lock in the other duel calls). `ensureSetup()` checks a cache flag before Script Properties
  (consumer quota: 50,000 reads a day).
- The home screen polls invites only while the page is visible; background tabs skip it (test with the tab in front).
- **The home is five tabs** (`dashTab`, `specs/home-tabs.md`). `renderDash()` draws the open tab, so a screen that goes
  "home" lands where it came from. A new home card goes on a tab, not on Today: Today must fit the screen
  (`http://localhost:8787/test/home-fit.html`, "page" stays 0). Code that looks for a home element must allow for it to
  be on another tab (null checks; `onTabs()` instead of one card's id). `renderDash()` copies `dash.duels` into
  `duelsHome`, so a test invite goes into `dash.duels`.
- Chrome sometimes paints glass panels blank when two app iframes sit side by side (`test/duo.html`); the DOM is
  fine. Check visuals in separate tabs.
- **Index.html is one global scope**: a second top-level function with the same name silently replaces the
  first (a new `tugQueue()` broke Tug of War in testing). `node test/ui-check.js` catches it.
- The cache keeps tables 6 hours: every write must call `invalidate(table)` when it is done (the helpers do).
  A write that skips it shows stale data for hours, not minutes.
- **Play screens are a fixed full-screen frame** (`.gscreen.gplay`: the header, `.gstage` for the question, `.gdock` for
  the pet, the feedback and the main button): the page never scrolls, and nothing may move when a button is tapped. The
  main button lives in the dock slot (`#gnext`; missions set `MS.check` / `MS.ready` instead of drawing a button), anything
  that shows up later needs its room kept from the start (`holdSlots`, the gap sizers, the sort placeholders), and a long
  text gets the height that is left on a new screen (`fitText`). After a layout or content change, open
  `http://localhost:8787/test/fit.html` (dev server): "page scrolls on" must stay 0. Talk & Tap is in the frame too; Tug of
  War has its own fixed screen. Answer sounds: `buzz(ok)` vibrates and calls `chime(ok)` (Web Audio, no files); the speaker
  button in the game header (`soundBtn()`) mutes them, vibration and every sound that starts by itself (`eq_sound` in local storage).
- **The answer moment is one sheet** (`fbSheet`, `specs/exercise-feel.md`): missions, solo games and the gate go through it, never
  red, never a sad character. Duels, the boss and the level test use `answeredPlain` (answer time is scored): do not move them to
  the sheet. "Fix your mistakes" is a second `MS` / `G` object (`fix: true`, `parent`) after the result was sent: code that
  saves or counts must skip it, and a new question kind needs a shape in `msFixItem` (missions-check runs it on every mission).
- Phones run the service worker's copy of the app first: after a deploy, check the new version on the second
  open (or tap the update bar).
- **A pet picture is an inline SVG now** (`petArt`, the Wordrobe): CSS written for `img` inside a container (`.side img`)
  does not reach it, and a container rule for its own `svg` (`.map svg` for the road) catches the pet too. Use classes, or
  `svg:not(.pa)` / `svg.pa`. To change a mood keep the clothes: `paMood(el, mood)`, not `img.src`. SVG elements have no
  `offsetWidth`: restart an animation with `getBoundingClientRect()`.
- **New pet art or a new shop item needs the fit data**: `tools/pet_fit.py` (eyes; check the contact sheets, fix in
  `pet-fit-fix.json`), `tools/wear-fit.json` (how the item sits), then `python tools/wear_fit.py export` (writes FIT into
  Index.html). Without it, petArt shows nothing for a new pet and skips a new item.
- Chacho's grading lives twice (`cocoGrade` in Shop.js and Index.html): change both; test/sim.js fails if they disagree.
  The Studio's `studioWords` + `studioGrade` are copied **as they are** from Shop.js into Index.html (sim checks 34
  descriptions). When copying functions by text, keep the newline after each closing `}`: a copy without it glued the
  next function on (`}function studioGrade(`), and a later replace that searched for `
}
` doubled the whole page.
- Only the **bold** and **duotone** Phosphor weights are loaded: `icon(name, 'fill')` draws nothing.
- **The icon fonts are cut to the icons the app names** (`tools/icon_subset.js`, 2026-11-01): a Phosphor icon used for the first
  time draws nothing on the phones until `node tools/icon_subset.js` and `node build-pages.js` ran (`node test/ui-check.js`
  fails until then). Write icon names out whole (never `'caret-' + dir`): the tool finds them as words in strings.
- **Nothing leaves the kids' side without the grown-ups' gate** (store rule 2): a kid-side link to another site or app gets
  `data-gate="1"`, code calls `grownUp(then)`. The parents' area needs none.
- **A new part of the app is counted** (feature use, `src/Ops.js`, the Pilot card): add its id to `USE_IDS` in Index.html and
  `USE_FEATURES` in Ops.js and call `useNote('<id>')` where it opens. The counts ride on the kid's next call; never add a call for them.
- A Studio base (`docs/items/base-*.webp`) is a gray picture the app colors (`designSvg`): Gemini draws it white, without
  an outline, on a saturated background, and `tools/cut_items.py --white` levels its shading; the outline is drawn in code.
- Gemini sometimes adds labels or draws grid cells behind a sheet: ask it to edit (remove the words / one flat gray
  background) in the same chat. `cut_items.py` punches gray openings (lenses); use `--no-holes` for creatures and hats.
- **Missions: the server counts questions from `src/MissionIndex.js`.** After any change to `docs/missions/*.js`, run
  `node tools/missions-index.js` and push it with the content: a mission whose count differs from the index is refused by
  `apiMissionResult` (the app then opens the old link for that day, so nothing breaks, but the mission is lost). The count
  is the app's own `msQuestions`/`msCount`, read from Index.html by the tools. Mission ids are `<level><section><nn>`
  where nn is the topic's place in `CATALOG`: reordering the catalog breaks them.
- Mission CSS classes start with `m`/`ms`, and two collided with older ones (`.mbar` of the duo streak, `.mstar` of the
  map): check `grep -n "\.<name>[{ :.,]"` before adding a class. The single-token `spot`/`teach` questions can only
  replace one word (`*word*` → `fix`): word-order mistakes need a `build` question instead.
- **Chacho's voice is Achird** (Google Chirp 3 HD, `tools/voice_google.py`, `specs/voice.md`, owner's pick 2026-12-30), inside a free
  monthly allowance that the tool counts and never passes. The old Chatterbox and Kokoro tools refuse to run. The Bash tool's heredocs eat backslashes in regexes too (a `\1` became a control
  character in voice_kernel.py): write Python with the Write tool.
- Kokoro (the first voices, retired) lives outside the repo in `C:\Dev\EnglishLessons\kokoro` (`kokoro-v1.0.onnx`,
  `voices-v1.0.bin`); `pip install kokoro-onnx soundfile` needed several tries on this network (`--retries 10`).
  `tools/missions-audio.json` remembers what was recorded; only changed parts are recorded again.
- **Talk & Tap owns the names `talk*` / `TALK`** (Duels.js, Index.html). Talk with Chacho is `chat*` / `CHAT` in code
  (`src/Chat.js`, tab `Chats`, `dash.chat`); a server `var TALK` in another file silently broke the Talk & Tap duel.
  Its content keeps the outside names (`docs/talk/`, `EQ_TALK`, `test/talk-check.js`).
- **The front end moved to https://coco.coachkrispel.com (2026-10-27).** The kids' saved state is per address: the old GitHub
  Pages address shows `movedScreen`, whose button carries every `eq_*` local-storage key in the link's `#move=` (taken by
  `takeMove` without overwriting) and unsubscribes the old push subscription. Do not redirect the old address: an installed
  app's service worker cannot update through a redirect and would never see the screen. Cloudflare's static server ignores
  `Range`; `worker/range.js` answers ranges for `*/audio/*` (Safari plays nothing without 206).
- **Tablets draw the phone layout scaled up** (`tabletFit` at the top of Index.html, `specs/tablet.md`): the viewport is set to
  520 px wide (portrait) or 640 px tall (landscape). Do not add tablet breakpoints by width; check new screens at
  `http://localhost:8787/test/tablet.html`. iPadOS Safari reports a Mac: use `isIos()`, never a user-agent test of your own.
- **Never leave a bare spinner** (`specs/perf-phase2.md`): a screen that waits uses `loading()` (`WAIT_HTML` + `waitArm()`:
  words, then Try again after 10 s), and code that draws when something finishes loading must draw the *current* `dash`
  if its wait screen is still up, never compare with the object it started with (a background refresh replaces `dash`;
  that left Nest kids on a spinner forever, 2026-10-28). Test with `/dev/slow` and `/dev/chaos`.
- **Opens are not in the Audit tab right away**: `auditOpen` keeps them in the cache (`AQ`) and `auditFlush` writes them
  (the warmCache trigger every 10 minutes, and `apiAudit`). Tests read the tab after `auditFlush()`.
- **Parents sign in with the family and its code** (`src/Auth.js`, night review 2026-11-01): a parents' call carries
  `g:<family id>:<code>`, `n:<family name>:<code>`, a remembered session `pt.…` (30 days, no kid PINs; delete, export and the
  Data card need the code typed: `parentAccess(pin, { typed: true })`) or the admin's passphrase (Script Property `ADMIN_PASS`,
  `tools/admin-passphrase.js`; the 4-digit AdminPIN works only until it is set). Never compare a code with another family's.
  Wrong PINs count per name and per address (`REQ_IP`, memory only); a name that does not exist must keep nothing.
- Default PINs are random; the real PINs live only in the private sheet. The repo is public:
  never commit real PINs, emails or the sheet's contents (tests use fake PINs 4821/7356/2694/1234).

## The server is on Cloudflare (live since 2026-10-30, branch cf-server)
The live server is the `coco-api` Worker (owner's option B, zero cost, store-ready): read `specs/cloudflare.md` first. Apps Script only
relays old copies of the app (CF_MODE relay) and copies the data back into the sheet every night at 03:00 (the sheet is read-only).
Deploy a server change with `node platform/build.js && npx wrangler deploy -c worker/api/wrangler.jsonc`, and `clasp push` too. The same `src/*.js` runs on
both: after a server change run `node platform/build.js`, `SIM_PLATFORM=1 node test/sim.js` and `node test/cf-units.mjs` too. On Cloudflare
`readTable` rows are shared between requests: never change one (copy it, or use `readTableUncached`/`kidRowsFresh`); one kid's rows:
`kidRows(table, name)`. **The free plan allows 100,000 rows written a day (account-wide):** never import big data into a Cloudflare server;
load tests run locally or with small sets. New server files go into the lists in `test/sim.js`, `platform/build.js` and `test/cf-parity.js`.

## IDs
- Script: `19RA_PsdH5_uSHfbX-_cKRv2QtYN4wUDIa4OeigovCqmW3Bl2GbKEdZEd` (editor: https://script.google.com/d/<id>/edit)
- Sheet: `1G3ZBS6tSunXt-55qz1tjxh5N1x6BVB169mMWRk-zFKY`
- Web app deployment (keep updating this one): `AKfycbzN95JPrZcVFtwOc5yYpZLEh5fhySlDWHim1wAF_-3kdQpij1s6g4-ixld8NgK27HNI3w`
- Repo: `yanivkrispel-cyber/english-quest`, Pages from `main:/docs`. gh CLI: `C:\Program Files\GitHub CLI\gh.exe` (logged in).

## Status (2026-10-09)
Live and working: groups, kids' app (installable), parent/admin views, kid reminders, parent
notifications (verified end-to-end on the owner's Android phone), weekly emails.
Phase 1 of the game plan (built 2026-10-09): mini-games (Match it, Hear it, Build it, Spot it) with
content for A1–C1 in `docs/games.js`, auto-saved scores, spaced review, and 10 pets that grow
through 5 stages. Art: all 10 pets have all 5 stages (finished 2026-10-10, `PET_ART` in Index.html;
recipe in `tools/PETS.md`).
Phase 2 (built 2026-10-09): journey map (a world per level, 30 stations = daily tasks), a gate at the
end of each world and a level-up ceremony with a shareable certificate. The owner chose an in-app gate
challenge (15 questions from the next level, 12 to pass) over the self-reported test-english level test;
before this, a kid's level never changed after her first test. Worlds are drawn in code; illustrated
backgrounds from Gemini are an option for later.
Play together, phase 1 (built 2026-10-09, spec `specs/play-together.md`): invites to any kid in the app, Word Duel
(live), Challenge (24 h, ghost), Learn together results with Helper stars, rematch, duel notifications. The last
idea from the options page, Pet Arena, is not built.
Duo Streak and Team Quest (phase 2, spec `specs/duo-streak.md`): streaks and quests are computed from Log/Games on
every read (nothing to keep in sync); rewards are given in `duoAfterPractice()` after tasks, games and duels, once
per Bonus `Ref`. The dev server seeds 13 days of history so the duo screens have something to show.
Boss Battle and Tug of War (phase 3, spec `specs/boss-tug.md`): the boss is a duel mode (`boss`); the phones show the
damage, but the server recomputes it from both tracks (`bossDamage`) and decides the result. Tug of War runs on one
phone and saves both kids at the end (`apiTugSave`; the second PIN is checked by `apiTugCheck`, with the login lockout).
Dev test: boss in two tabs like a duel; tug in one tab (Play together → Tug of War, Ziv's PIN 4821 on the pad).
Talk & Tap (phase 4, spec `specs/talk-tap.md`): a duel mode (`talk`) with its own screens. Both phones build the same
8 words from the seed; only the listener's picks travel (`p` in the poll progress, kept in local storage and never
shortened by the server, so a reload resumes the game; home shows "Back to the game"). XP is given at each kid's
finish from both kids' picks (`talkXp`). Words: `talk` in `docs/games.js` (Match it words only, checked by
games-check). Dev test: two tabs; a background tab's timers slow down, so drive its picks with `talkPick(i)`.
The Wordrobe, phase 1 (built 2026-10-10, spec `specs/wordrobe.md`, proposal and the owner's picks:
https://claude.ai/artifact/6GkZRhCvB23frmsM37GXvx): coins (points + XP), Chacho's shop with Ask Chacho (tiles, voice optional),
38 items in six places, four victory moves, the Streak Shield, the Halloween Drop and its culture card, items on the pet
everywhere (`petArt`), coins and purchases in the parent view. Opens on `Settings.ShopOpens` (2026-10-24), a teaser
before it; `Settings.ShopEarly` = names that may shop earlier. Merged and live 2026-10-10 (@30).
The Wordrobe, phase 2, the Studio (built 2026-10-10, spec `specs/wordrobe-studio.md`; opens with the shop, the owner's
choice): Say it Wear it (4 white bases colored in code; designs are tokens), Shine = Memory (every rare and epic item is
made of words; shine follows their review), Second Chance and Word Saver ("My words"). Phase 3 (not built): Talking
Charms, Living Legends, Runway & Gifts.
Today's Mission, phase 1 (built 2026-10-12, spec `specs/missions.md`; plan and the owner's picks:
https://claude.ai/artifact/9ajUGftfHuLqXCPPaZGqJx): the daily task as a mission in the app, for every kid since 2026-10-13
(`Girls.Missions = no` keeps a kid on the old link; the add-kid form offers it). Engine in Index.html (`ms*` functions),
server in Missions.js, 59 missions (the first week of each level) with recorded episodes. Writing (Writer's Desk), the
in-app level test, the journey story and the family week are phase 2 and 3. Dev: `/dev/mission?who=Aviv&id=a2g01`.
Ideas not built yet: per-group reminder times, rewards redemption from the app (now via the
`Redeemed` column), editing groups/kids from the app (now via the sheet).

The friends' pilot (built 2026-10-26, spec `specs/pilot.md`, server `Pilot.js`, SETUP v16): self-signup from `?join=<code>`
(Settings.InviteCode / InviteOpen, closed by default), the in-app level test (forms A and B, tab Placements), Hebrew parent area
(`PHE` / `T()`; the admin stays English), feedback (tab Feedback), teacher review (`?missions&t=<Settings.TeacherCode>`), the
admin Pilot card. 239 missions (A1 and A2 have 59 each since 2026-11-01, the other levels 31). Writing days give a mission instead of a link. Shown name: English with Chacho. Mission
writers can check a staging file alone: `MISSIONS_ONLY=<file> MISSIONS_FILE=<path> node test/missions-check.js`.

Talk with Chacho (built 2026-10-26 overnight, spec `specs/talk.md`, server `src/Chat.js`, SETUP v17): scripted spoken talks,
one after Use it in every mission and one home scene a day; recorded Chacho lines, the phone's speech recognition matched to
the script by keywords, tiles and a Hebrew hint; a bonus only. Preview: `?talk` (and the button in `?missions`). Stage 0 gate on
the admin's Pilot card. Writing rules for new scripts: `tools/TALK-WRITING.md`. Live @35 on 2026-10-27; all 4,502
clips recorded the same day (`TALK_V` 2, @37). After changing a script, run `python tools/voice_google.py` (it records only
changed lines and resumes where it stopped), then raise `TALK_V`, build Pages and push.

Chacho's Nest (built 2026-10-27, spec `specs/nest.md`, server `src/Nest.js`, content `docs/nest/`): ages 2 to 7, `Girls.Level = nest`
(outside `LEVELS` on purpose: a level not in the chain falls back to a2 in several places, so every new code path that reads
`kid.Level` must check `isNest(kid)` first). Home `renderNest` and audio `nestPlay` (one Audio element per session for
iPhones) are in Index.html; the session engine and its 18 games are `docs/nest/play.js` (loaded with nest.js; every
top-level name starts with nk/NK, and nest-check fails on a name shared with Index.html). A unit is four days (`n04`,
`n04.b`, `n04.c`, `n04.d`), a review one (`r02`). Content: edit `docs/nest/nest.js`, then `python tools/nest_pics.py`,
`python tools/voice_google.py`, `node tools/nest-index.js`, `node test/nest-check.js`, and raise `NEST_V`. Dev: Mia 5151 (age 4),
`test/tablet.html?screen=nest|nest-meet|nest-find|nest-say|nest-done&phones`; every game in phone frames:
`test/nest-games.html?all` (lists screens that scroll) or `?unit=n07&game=give&age=4`. A new audio folder needs its path in
`run_worker_first` (wrangler.jsonc), or Safari plays nothing.
**Chacho is a he** (Hebrew: צ׳אצ׳ו אומר, שואל). Nest pictures are clay stickers made for the app (`tools/NEST-ART.md`), never emoji.
**Chacho says in Hebrew how to play, never what a word means** (owner, 2026-10-31, package B; it replaces "no Hebrew" of 2026-10-27):
`EQ_NEST.he` lines, recorded in Chacho's voice (Achird, directed Gemini TTS, `EnglishLessons-work/voice-gemini/he`, files
`docs/nest/he/`, keys `h-<key>`), the help ladder (`nkLadder`), the "together" round and the picture path; the parent's switch
`Girls.NestHebrew`. Spec: `specs/nest.md`, "Hebrew guidance". The words, praise and songs stay English (Achird,
`specs/voice.md`). Grown-ups only, screen time and no numbers for Nest kids (2026-11-01): `specs/nest.md`; parents' weekly
sentence: `src/Learned.js`.

The audit trail (built 2026-10-27, spec `specs/audit.md`, server `src/Audit.js`, tab Audit, SETUP v19): opens, wrong PINs,
grown-ups' changes and hand edits in the sheet, with a coarse device label the app sends (`dev` in every call); the admin's
Audit card merges it with the practice tabs. New server calls that change something for a grown-up should call `audit()`.

Home in five tabs (owner's choice 2026-10-27 from the mockup canvas, spec `specs/home-tabs.md`): Today (pet, one Start, two
pills, no scroll), Journey (the map), Play, Pet, Me. Live on Pages and @36 the same day.
The Play tab in one screen (owner's pick A, 2026-10-29, spec `specs/play-tab.md`): friends row, a stage of cards swiped sideways
(most urgent first, one primary button) and the four games in a row; checked in home-fit.html and tablet.html?screen=play.

The living Nest home (built 2026-10-28, spec `specs/nest-home.md`, @54, NEST_V 10): `docs/nest/home.js` (the scene, `nkHome`),
`echo.js` (Chacho repeats you, `nkEchoStart`), `stickers.js` (sticker book `nkStickers`, parents' postcard `nkPostcard`).
`nestInfo.home` and `nestInfo.arcade` are on for every Nest kid since 2026-10-29 (the owner); `Settings.NestHome` / `NestArcade` = `off` closes one for everyone (the old home is `renderNest`).
Screens: `test/tablet.html?screen=nest-living|nest-living-night|nest-living-many|nest-living-pet`, `test/nest-echo.html`,
`test/nest-stickers.html?view=book|free|places|postcard`.

Performance, phase 2 (2026-10-28, spec `specs/perf-phase2.md`): the wait screen instead of a bare spinner, the Nest spinner race fixed,
the parents' view kept on the phone, later opens skip the animation when the screen is on the phone, icon fonts from
`docs/fonts/`, opens written by the warm-up trigger, and a Speed line on the admin's Audit card (opens and server times).

Clay controls and clay icons (owner's pick "ג" from https://claude.ai/artifact/2ziucmgnFrYtvqUWNUSmtW, 2026-10-29): every button, answer,
tappable card, tab and tile is clay (the "Clay controls" block at the end of the main style, `--clay-*` tokens, specs/design.md
rules 3 and 4). 48 clay icons from Gemini (`tools/ui_icons.py`, `tools/ui-icons.json`, sheets in `art/ui/` outside the repo) live
in `docs/icons/<phosphor name>.webp`; `clayIcons()` swaps them in for Phosphor icons in tiles, chips, the tab bar and the Nest
buttons (a MutationObserver, so templates keep calling `icon()`). A new object icon: add a row to ui-icons.json, make the sheet,
`python tools/ui_icons.py cut <sheet> <jpg>`, then `build` (writes `CLAY_ICONS`), and raise `ICONS_V` when a picture changes.
Exercise feel (2027-01-01, the owner: "תעשה התאמות לתרגילים לפי ההמלצות של דואלינגו", spec `specs/exercise-feel.md`): the answer
sheet with Chacho, one smooth progress bar, 3/5/10 in a row, "Fix your mistakes" after the result is sent, a full mute, and
Chacho reading the right sentence after an answer at A1 and A2 (864 new recordings, `SAY_V` 5). No server change.
The fun layer, stage 1 (2027-01-01, the owner: "תבנה את הכל במקצועיות לפי ההמלצות", spec `specs/fun.md`): Crunch Time, Oops, Chacho!, three goals a day and
Chacho's chest with postcards. Content `docs/fun/bank.js` (`node test/fun-check.js`), screens `docs/fun/play.js` (global `FN`, loaded on demand: raise `FUN_V`), server
`src/Fun.js` (`node test/fun-sim.js`). Stage 2 (same day): Chacho bursts in, the twist of the day, a round against Chacho (`G.bot`, game id `chacho`) and the comeback quest, in
`docs/fun/extra.js` (global `FX`) and `comebackInfo` in Fun.js. Stage 3 (same day): Detective Chacho's mysteries (`docs/fun/mystery.js`; the number of episodes is also in
`MYSTERIES`, World.js), radio shelf, gold stones (`MS.gold`), costume of the month and the month card, in `docs/fun/world.js` (global `FW`) and `src/World.js` (`dash.world`).
The journey map (2026-10-29) is clay too: each world's six clay scenery pieces (`WORLD_ART`, `docs/icons/j-<level>-<name>.webp`,
sheets `j-*` in ui-icons.json) fill the road's bays and bounce when tapped, the road is a clay path, stations are clay stones,
and the gate is a clay castle (`j-gate-*`: shut, open with a glow, the summit's crown). The world strip shows each world's piece.
