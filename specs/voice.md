# Chacho's voice (Achird since 2026-12-30)

The owner found the Chatterbox voice of 2026-10-29 unclear ("not sharp at all"), heard five Gemini voices and picked **Achird**. English is
Google Cloud Text-to-Speech, Chirp 3 HD, voice Achird, used as it comes (a sharpened version was offered and not chosen). Hebrew is
the same voice from Gemini TTS with a director's note, because the Chirp Hebrew was rejected ("very bad"). The history of the first voices:

Pilot families said the voice was robotic. Two causes: the phone's own voice (`speechSynthesis`) read the games, the word
taps and Read to me, and the recordings were Kokoro `am_fenrir`, flat and slowed down. The owner wanted a free fix, heard
four free voices blind and picked Chatterbox (MIT, Resemble AI) cloned from a clip of the old Chacho, so Chacho keeps his
colour but sounds like a person.

## What is recorded

Every line the app speaks, listed by `tools/voice-list.js`:

| Part | File | Count (2026-12-30) |
|------|------|------|
| Talk with Chacho | `docs/talk/audio/<clip>.mp3` | 9,617 |
| The Nest | `docs/nest/audio/<clip>.mp3` | 792 |
| Radio Show (22 characters) | `docs/missions/audio/<mission>-<part>.mp3`, its lines joined | 718 lines |
| Words and sentences read aloud (game bank, mission words, examples, Hear it) | `docs/say/<key>.mp3` | 1,540 |
| Story cards (Read to me) | `docs/say/<key>.mp3`, with word times | 96 |

`<key>` is `sayKey(text)`: FNV-1a of the lower-cased text with its spaces collapsed, the same function in
`tools/voice-list.js` and `src/Index.html`. `docs/say/keys.js` lists the keys that have a file and the start time of each
word of the story cards.

## How it plays

`sayWord`, `sayIt` (Hear it; slow = the same file at 0.75 with the pitch kept) and `msReadAloud` call `sayClip(text)`. It
plays the recording when `keys.js` has the text, and the phone's voice otherwise or when the file cannot play (offline).
Read to me lights the word from the recording's word times. The phone's voice, when it is used, is now the most natural
English one the phone has (Natural, Enhanced, Google, Siri), not the first in the list. Talk, the Nest and the Radio Show
play their own files as before.

## How it is made

`python tools/voice_google.py` (see its header; `--dry` first): it records only new or changed lines and finishes them (silence off, one
loudness of -17 LUFS, MP3, radio lines joined). Raw takes stay outside the repo in `EnglishLessons-work/voice-gemini/raw`. Each of the
22 radio characters has its own Chirp voice (`CAST`); the younger levels and the Nest are spoken slower (`PACE`).

- **It must stay free.** Google gives 1,000,000 characters a month and then charges by itself, and its spend caps do not cover this
  service. The tool counts every request before it is sent and stops at 900,000 a month. The whole app is about 616,000 characters, so
  record changes, never everything twice in a month. One project and one key: no spreading over accounts to get more.
- **Check** new takes against their text with `EnglishLessons-work/voice-gemini/qa/local.py` (Whisper on this computer; Windows blocks the
  Kaggle program here since December 2026). It also gives the word times of the story cards.
- **Hebrew** (41 lines, `docs/nest/he/`): `EnglishLessons-work/voice-gemini/he` (`take_he.py` records about ten lines a request,
  `check_he.py` splits and checks, `final.py` picks). Plain text without niqqud; a word that comes out wrong is replaced, not forced.
- After a run raise `TALK_V`, `NEST_V`, `MISSIONS_V` and `SAY_V` in Index.html for what changed.
- `tools/voice.py` (Chatterbox) and the Kokoro tools are retired and stop by themselves, so the voices cannot mix.
- New audio folders need their path in `run_worker_first` (`/say/*` is there), or Safari plays nothing.

## Store rules

Nothing from the kids is sent anywhere: the recordings are made in advance from our own scripts (already in the public
repo). Live since 2026-12-30 (owner's decision). Before a store listing read Google's terms on apps for under-18s again.
