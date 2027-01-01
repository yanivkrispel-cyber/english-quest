# Exercise feel (2027-01-01)

The owner, 2027-01-01: "תעשה התאמות לתרגילים לפי ההמלצות של דואלינגו": the exercises (missions and the four solo games) get the
loop that makes Duolingo easy to stay in: a clear answer moment, a character who reacts, visible progress, and mistakes
that come back and get fixed. Talking with Chacho for real is a separate step, after this one.

Nothing here changes what is measured: score, stars, points, XP and the spaced review are the **first try**, as before.
The server did not change.

## The answer sheet

- After an answer the dock turns into a sheet (`fbSheet`, `.gdock.fbk`): green (`.ok`) or warm peach (`.try`), never red.
  Chacho on the left, the verdict with an icon, then (after a miss) the full right answer, then the reason.
- `#gnext` stays where Check was. Next ignores taps for 350 ms after a right answer and 600 ms after a miss, so a double
  tap on Check does not skip the sheet.
- It sits in missions, the Mission review, solo games and the gate. Duels, the boss and the level test keep the old dock
  (answer time is scored there, or there are no explanations).
- Long text scrolls inside the sheet. The speaker appears only when a recording exists. At A1 and A2 the sentence plays by
  itself, if the sound is on; from B1 up, only on a tap. The phone's own voice never starts by itself.
- The flag ("Something wrong here?") takes two taps.
- Answers carry a check or a cross, not only a color: options, the typed word, the built sentence, the spelled word, a gap. Screen readers hear the verdict, the answer and the reason once
  (`announce`), and the focus moves to Next.
- A miss with a Hebrew note (`he`) opens it by itself when Hebrew help is on, above the English reason. Without one, the
  mission's Hebrew rule (`learn.he`) waits behind the button.
- A missed sort lists only the words that were in the wrong group; the first wrong word or gap is scrolled above the sheet.
- The keyboard goes on from the next tile, the new question, or the card's title.

## Who reacts

The pet asks, Chacho answers. Right: thumbs, happy, cheer, celebrate (never clap: small, it looks worried). Miss: thinking, point. Never sad, shy, confused or oops
after an answer. From B1 up Chacho is smaller and does not bounce. Finish screens no longer show an "oops" pet.

## Progress and combo

- One smooth bar (`.exbar`), the same color for right and wrong, never backwards. The five part names stay on the home
  card; in play the header says "Practice · 4 of 14".
- 3, 5 and 10 right in a row: one line in the sheet, the pet joins, light crosses the bar. No counter, and nothing at all
  when a row ends. The first right answer after two misses gets "You kept going!".
- The right sound climbs with the number of right answers so far, never with the row, so a miss is not heard as a fall.

## Fix your mistakes

After the last question the result is sent **first**. Then, if something was missed, a card offers to fix it, with an equal
"Not now" (the main button when under half was right). The card never shows the score. It is a second `MS` / `G` object (`fix: true`, `parent`), so the real one cannot change.

- At most 3 questions at A1 and A2, 4 from B1, 2 when the score is under 50%. Two tries each; the second try has help (one
  wrong option fewer, the first word or letter in place). Then the answer is shown and it goes on.
- `msFixList` picks them (one of each step first) and `msFixItem` shapes them: a wrong word comes back as a choice between
  the two words, a false sentence as "Which one is right?", a gap as one question with only its own sentence, a sort with
  only the words that were misplaced. `find` and `write` never come back.
- Missions, practice and solo games. Not in the Mission review, duels, the boss, the gate or the level test.
- Fixed questions still return in the spaced review. The redo reports nothing to the server.
- Closing the app during the redo loses only the redo. The saved mission (`eq_ms_*`) is deleted only after the result was
  received, refused or queued.

## Mute

The speaker button now also covers vibration and every sound that starts by itself (Hear it, the sentence after an
answer). A tap on a speaker always plays.

## Checks

`node test/missions-check.js` runs `msFixList` on every mission with every answer wrong. `test/fit.html` measures every
answer sheet and redo screen ("page scrolls on" stays 0) and that Next never moves.

## Left out on purpose

Hearts, countdowns, a visible combo counter, red feedback, "until you get it right", pairs warm-up (38 of 263 missions have
word cards).
