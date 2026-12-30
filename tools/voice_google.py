"""Chacho's voice since 2026-12-30: Google Cloud Text-to-Speech, Chirp 3 HD, voice Achird (the owner's pick), inside the free allowance.

    python tools/voice_google.py --dry      how many lines are new or changed, and how many characters they cost
    python tools/voice_google.py            records them (raw takes in <WORK>/raw), then finishes them into docs/
    python tools/voice_google.py --finish   finishes every take that is not in docs/ yet, records nothing
    python tools/voice_google.py --finish --force   finishes everything again (after a change in the finishing)

The lines come from tools/voice-list.js. A take is named by a hash of its text, voice and pace, so a run records only what changed.
Finishing: silence off both ends, low rumble out, one loudness (-17 LUFS, peaks under -1.5 dB), MP3; the lines of a radio part are
joined. tools/voice-state.json holds what each file was made from and the start time of each word of the story cards.
The word times come from <WORK>/qa/words.json, written by the speech check (<WORK>/qa/local.py).
After a run raise SAY_V, MISSIONS_V, TALK_V and NEST_V in src/Index.html for what changed. The Hebrew lines are not made here
(specs/voice.md).

The free guard: Google gives 1,000,000 characters a month and then charges by itself, and its spend caps do not cover this service.
So every request is counted in <WORK>/plan/usage.json before it is sent, nothing is sent past CAP, and no other model can be asked for.
The key is a file outside the repo (GTTS_KEY_FILE) and is never printed.
"""
import base64, concurrent.futures as cf, datetime, hashlib, json, os, re, subprocess, sys, threading, time, urllib.error, urllib.request
from difflib import SequenceMatcher
import numpy as np
import soundfile as sf

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(APP, 'docs')
STATE = os.path.join(APP, 'tools', 'voice-state.json')
WORK = os.environ.get('VOICE_WORK', os.path.join(os.path.dirname(APP) + '-work', 'voice-gemini'))
KEY_FILE = os.environ.get('GTTS_KEY_FILE', os.path.expanduser('~/.secrets/gcp/chacho-tts.key'))
USAGE = os.path.join(WORK, 'plan', 'usage.json')
CAP = 900_000  # characters a month, 100,000 under the free allowance
RATE = 24000
GAP = 0.38  # seconds between the lines of a radio part
LUFS, PEAK = -17.0, 10 ** (-1.5 / 20)
# Who says what: Chacho, and one voice of its own for each radio character (the keys are their old names).
CAST = {'coco': 'Achird', 'af_heart': 'Leda', 'bm_george': 'Puck', 'af_bella': 'Aoede', 'af_jessica': 'Zephyr', 'af_nicole': 'Achernar',
        'af_nova': 'Kore', 'af_river': 'Callirrhoe', 'af_sarah': 'Autonoe', 'af_sky': 'Laomedeia', 'am_adam': 'Algenib', 'am_echo': 'Umbriel',
        'am_eric': 'Iapetus', 'am_liam': 'Zubenelgenubi', 'am_michael': 'Charon', 'am_onyx': 'Alnilam', 'am_puck': 'Sadachbia',
        'bf_alice': 'Despina', 'bf_emma': 'Vindemiatrix', 'bf_isabella': 'Erinome', 'bf_lily': 'Sulafat', 'bm_daniel': 'Schedar', 'bm_lewis': 'Rasalgethi'}
# Pace: slower for the younger kids and the lower levels.
PACE = {'nest-word': .9, 'nest-find': .9, 'nest-en': .9, 'talk-a1': .92, 'talk-a2': .95, 'talk-bank': .95, 'radio-a1': .93, 'radio-a2': .96,
        'story-a1': .9, 'story': .95, 'word': .95, 'listen': .95}
# Texts with signs, as they are said.
SPOKEN = {'was / were': 'was, were', 'once / twice': 'once, twice', 'was / were + -ing': 'was, were, plus I N G',
          'Cats sleep a lot. (= all cats)': 'Cats sleep a lot. All cats.'}
LOCK = threading.Lock()


# ---------- the lines ----------

def lines():
    out = json.loads(subprocess.check_output(['node', os.path.join(APP, 'tools', 'voice-list.js')], cwd=APP).decode('utf-8'))
    for c in out:
        t = re.sub(r'\s+', ' ', re.sub('[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F]', '', c['text'])).strip()
        c['say'], c['voice'], c['lang'] = SPOKEN.get(t, t), CAST[c['ref']], 'en-GB' if c['ref'][0] == 'b' else 'en-US'
        c['rate'] = PACE.get(c['kind'] + '-' + c['level'], PACE.get(c['kind'], 1.0))
        c['hash'] = hashlib.sha1('|'.join([c['lang'], c['voice'], str(c['rate']), c['say']]).encode('utf-8')).hexdigest()[:16]
    return out


def raw(c):
    return os.path.join(WORK, 'raw', c['hash'] + '.wav')


# ---------- recording, inside the free allowance ----------

def usage():
    return json.load(open(USAGE)) if os.path.exists(USAGE) else {}


def months():
    """Google counts by Pacific time: around the end of a month count to both months."""
    now = datetime.datetime.now(datetime.timezone.utc)
    return sorted({(now - datetime.timedelta(hours=h)).strftime('%Y-%m') for h in (0, 9)})


def count(n):
    with LOCK:
        u = usage()
        for m in months():
            if u.get(m, 0) + n > CAP:
                raise SystemExit('STOP: this would pass %d characters in %s' % (CAP, m))
            u[m] = u.get(m, 0) + n
        json.dump(u, open(USAGE + '.tmp', 'w'))
        os.replace(USAGE + '.tmp', USAGE)


def record(c, gain=0.0, rate=None):
    body = {'input': {'text': c['say']}, 'voice': {'languageCode': c['lang'], 'name': '%s-Chirp3-HD-%s' % (c['lang'], c['voice'])},
            'audioConfig': {'audioEncoding': 'LINEAR16', 'sampleRateHertz': RATE, 'speakingRate': rate or c['rate'], 'volumeGainDb': gain}}
    req = urllib.request.Request('https://texttospeech.googleapis.com/v1/text:synthesize', data=json.dumps(body).encode('utf-8'),
                                 headers={'Content-Type': 'application/json', 'x-goog-api-key': open(KEY_FILE).read().strip()})
    for k in range(4):
        count(len(c['say']))
        try:
            d = base64.b64decode(json.load(urllib.request.urlopen(req, timeout=90))['audioContent'])
            break
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 503) or k == 3:
                raise RuntimeError('HTTP %d %s' % (e.code, e.read().decode('utf-8', 'replace')[:200]))
            time.sleep(5 * (k + 1))
    os.makedirs(os.path.dirname(raw(c)), exist_ok=True)
    open(raw(c) + '.part', 'wb').write(d)
    os.replace(raw(c) + '.part', raw(c))


def record_all(todo, **kw):
    n = sum(len(c['say']) for c in todo)
    if n + max(usage().values(), default=0) > CAP:
        raise SystemExit('STOP: %d characters more would pass the cap of %d' % (n, CAP))
    nxt, bad = [time.time()], []

    def one(c):
        with LOCK:
            w = max(0, nxt[0] - time.time())
            nxt[0] = max(nxt[0], time.time()) + 60 / 185  # Google allows 200 requests a minute
        time.sleep(w)
        try:
            record(c, **kw)
        except Exception as e:
            bad.append((c['id'], str(e)[:160]))
    with cf.ThreadPoolExecutor(10) as ex:
        list(ex.map(one, todo))
    print('%d recorded, %d failed %s; characters this month: %s' % (len(todo) - len(bad), len(bad), bad[:3], usage()), flush=True)


# ---------- finishing ----------

def master(p):
    """A raw take -> (sound, seconds cut from its start)."""
    y, sr = sf.read(p, dtype='float32')
    assert sr == RATE, p
    h = RATE // 100
    e = np.sqrt((y[:len(y) // h * h].reshape(-1, h) ** 2).mean(1))
    on = np.flatnonzero(e > max(.0015, e.max() * .0126))  # 38 dB under the loudest moment
    a, b = max(0, on[0] - 3) * h, min(len(y), (on[-1] + 8) * h)
    y = y[a:b].copy()
    f = min(len(y) // 4, h)
    y[:f] *= np.linspace(0, 1, f)
    y[-3 * f:] *= np.linspace(1, 0, 3 * f)
    n = len(y) + RATE // 2
    q = np.fft.rfftfreq(n, 1 / RATE)
    s = np.fft.rfft(y, n) / np.sqrt(1 + (80 / np.maximum(q, 1)) ** 4)  # rumble under 80 Hz out
    y = np.fft.irfft(s, n)[:len(y)].astype(np.float32)
    # Loudness as in BS.1770: the K curve (+4 dB from about 1.7 kHz), then the mean of the parts that are not silence.
    k = np.fft.irfft(s * np.sqrt((1 + 10 ** .4 * (q / 1700) ** 4) / (1 + (q / 1700) ** 4)), n)[:len(y)]
    w = int(RATE * .4)
    P = np.array([np.mean(k[i:i + w] ** 2) for i in range(0, max(1, len(k) - w + 1), w // 4)])
    P = P[P > P.mean() * .1]
    y *= 10 ** ((LUFS - (-.691 + 10 * np.log10(P.mean()))) / 20)
    # Peaks: turned down smoothly over 4 ms, never cut flat.
    r = 96
    g = np.pad(np.minimum(1, PEAK / np.maximum(np.abs(y), 1e-9)), r, constant_values=1)
    if g.min() < 1:
        g = np.lib.stride_tricks.sliding_window_view(g, 2 * r + 1).min(1)
        g = np.convolve(np.pad(g, r // 2, constant_values=1), np.ones(r + 1) / (r + 1), 'valid')
        y = y * g[:len(y)].astype(np.float32)
    return y, a / RATE


def write_mp3(path, y):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    y = np.concatenate([np.zeros(int(RATE * .08), np.float32), y, np.zeros(int(RATE * .12), np.float32)])
    with sf.SoundFile(path, 'w', RATE, 1, format='MP3', compression_level=.25, bitrate_mode='VARIABLE') as f:
        f.write(y)


def words(t):
    return re.sub(r"[^a-z0-9']+", '', t.lower().replace('’', "'"))


def story_times(c, ws, cut):
    """Start of each word of a story card in the finished file, from the word times heard in the raw take."""
    toks = c['text'].split(' ')
    at = [None] * len(toks)
    for m in SequenceMatcher(None, [words(t) for t in toks], [words(w[0]) for w in ws], autojunk=False).get_matching_blocks():
        for i in range(m.size):
            at[m.a + i] = ws[m.b + i][1]
    known = [i for i, t in enumerate(at) if t is not None]
    if len(known) < len(toks) * .8:
        return None
    x = np.interp(range(len(toks)), known, [at[i] for i in known])
    return [round(max(0.0, float(t) - cut) + .08, 2) for t in x]


def finish(L, st, force):
    todo = {}
    for c in L:
        todo.setdefault(c['id'].split('#')[0], []).append(c)
    todo = {g: sorted(m, key=lambda c: int(c['id'].split('#')[1]) if '#' in c['id'] else 0) for g, m in todo.items()}
    todo = {g: m for g, m in todo.items() if all(os.path.exists(raw(c)) for c in m) and
            (force or any(st['clips'].get(c['id']) != c['hash'] for c in m) or not os.path.exists(os.path.join(DOCS, g + '.mp3')))}
    wp = os.path.join(WORK, 'qa', 'words.json')
    heard = json.load(open(wp, encoding='utf-8')) if os.path.exists(wp) else {}
    no_times = []

    def one(gm):
        g, m = gm
        ys = []
        for c in m:
            y, cut = master(raw(c))
            ys += [y, np.zeros(int(RATE * GAP), np.float32)]
        write_mp3(os.path.join(DOCS, g + '.mp3'), np.concatenate(ys[:-1]))
        t = story_times(m[0], heard.get(m[0]['hash'], []), cut) if m[0]['kind'] == 'story' else None
        return g, m, t
    with cf.ThreadPoolExecutor(5) as ex:
        for g, m, t in ex.map(one, todo.items()):
            for c in m:
                st['clips'][c['id']] = c['hash']
            if m[0]['kind'] == 'story':
                st['times'].pop(g[4:], None)
                if t:
                    st['times'][g[4:]] = t
                else:
                    no_times.append(g)
    print('%d files written, %d story cards without word times %s' % (len(todo), len(no_times), no_times[:5]))


def write_keys(L, st):
    keys = sorted(c['id'][4:] for c in L if c['id'].startswith('say/') and os.path.exists(os.path.join(DOCS, c['id'] + '.mp3')))
    st['times'] = {k: v for k, v in st['times'].items() if k in set(keys)}
    open(os.path.join(DOCS, 'say', 'keys.js'), 'w', encoding='utf-8', newline='\n').write(
        '// Written by tools/voice_google.py: the texts Chacho has a recording of in docs/say (sayKey in Index.html), and the start\n'
        '// time of each word of the story cards (Read to me).\nwindow.EQ_SAY = ' +
        json.dumps({'keys': keys, 'times': st['times']}, separators=(',', ':')) + ';\n')
    print(len(keys), 'texts in docs/say/keys.js,', len(st['times']), 'with word times')


def main():
    L = lines()
    st = json.load(open(STATE, encoding='utf-8'))
    ids = {c['id'] for c in L}
    st['clips'] = {k: v for k, v in st['clips'].items() if k in ids}
    todo = list({c['hash']: c for c in L if not os.path.exists(raw(c))}.values())
    print('%d lines, %d takes to record, %d characters; this month: %s of %d' % (len(L), len(todo), sum(len(c['say']) for c in todo), usage(), CAP), flush=True)
    if '--dry' in sys.argv:
        return
    if todo and '--finish' not in sys.argv:
        record_all(todo)
    finish(L, st, '--force' in sys.argv)
    write_keys(L, st)
    json.dump(st, open(STATE, 'w', encoding='utf-8', newline='\n'), indent=0, sort_keys=True)


if __name__ == '__main__':
    main()
