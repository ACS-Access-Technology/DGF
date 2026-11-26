# French voice-over with Piper (offline, voice fr_FR-siwis-medium), same method as the CI-ENERGIES film:
# one WAV per whole sentence (a sentence cut in pieces loses its intonation), silence trimmed, at most a 5 % pitch-preserving
# speed-up when a scene is too short (CI-ENERGIES never went past 4 %): write shorter text rather than speak faster.
# Input: voice/clips.json (node clips.cjs). Output: voice/scene-N.wav + the spoken time of every line in clips.json
# (studio.js shows each subtitle exactly while its line is spoken).
# usage: python voice.py        requires: pip install piper-tts imageio-ffmpeg numpy ; model in voices/
import json, os, subprocess, sys, wave, pathlib
import numpy as np
import imageio_ffmpeg

HERE = pathlib.Path(__file__).parent
MODEL = HERE / 'voices' / 'fr_FR-siwis-medium.onnx'
VOICE = HERE / 'voice'; TMP = VOICE / 'lines'; TMP.mkdir(parents=True, exist_ok=True)
# Piper reads stdin with the console code page on Windows (cp1252): force UTF-8 or accents are garbled and speech slows down.
ENV = {**os.environ, 'PYTHONUTF8': '1', 'PYTHONIOENCODING': 'utf-8'}
# Spoken spelling only; subtitles keep the written form.
SAY = [('’', "'"), ('DGF', 'D.G.F.'), ('DSEPPP', 'D.S.E.P.P.P.'), ('UGP', 'U.G.P.'), ('PTBA', 'P.T.B.A.')]
PAUSE = {',': 0.22, ':': 0.30, '.': 0.40}  # air after a line, by its last character
MIN_PAUSE, MAX_TEMPO = 0.10, 1.05

# Human takes (DGF_Script_VoixOff.md): <clip id>-carte.wav and <clip id>-solution.wav per chapter, <clip id>.wav for the
# introduction and the conclusion. A take replaces the synthetic lines of its part; its subtitles are split by text length.
REC = VOICE / 'enregistrements'

def parts(c):
    n = len(c['cues'])
    return [('', list(range(n)))] if c['id'].startswith(('00-', '13-')) else [('-carte', [0]), ('-solution', list(range(1, n)))]

def sentences(cues, idx):  # consecutive lines grouped up to the end of their sentence
    groups, g = [], []
    for i in idx:
        g.append(i)
        if cues[i].rstrip()[-1] in '.!?': groups.append(g); g = []
    return groups + [g] if g else groups

def take(src, path):  # converted to Piper's format: mono, 22,05 kHz, 16 bits
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-i', str(src), '-ac', '1', '-ar', '22050', '-sample_fmt', 's16', str(path)], check=True)
    return trim(path)

def synth(text, path):
    for a, b in SAY: text = text.replace(a, b)
    subprocess.run([sys.executable, '-m', 'piper', '-m', str(MODEL), '--length-scale', '1.0', '-f', str(path)],
                   input=text.encode('utf-8'), check=True, capture_output=True, env=ENV)
    return trim(path)

def read(path):
    with wave.open(str(path)) as w: return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), np.int16)

def write(path, sr, x):
    with wave.open(str(path), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(x.astype(np.int16).tobytes())

def trim(path):
    sr, x = read(path)
    loud = np.flatnonzero(np.abs(x) > 400)
    x = x[max(0, loud[0] - int(.02 * sr)): loud[-1] + int(.06 * sr)]
    write(path, sr, x)
    return len(x) / sr

def speed_up(path, k):
    tmp = path.with_suffix('.tmp.wav')
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-i', str(path), '-af', f'atempo={k:.4f}', str(tmp)], check=True)
    tmp.replace(path)
    return trim(path)

def layout(durs, pauses, start, at=None):
    spans, t = [], start
    for i, (d, p) in enumerate(zip(durs, pauses)):
        if at: t = max(t, at[i])  # a line never starts before the shot it describes
        spans.append([round(t, 3), round(t + d, 3)]); t += d + p
    return spans

manifest = json.loads((VOICE / 'clips.json').read_text(encoding='utf-8'))
overruns = []
for c in manifest['clips']:
    segs, human = [], []  # (audio file, cue indices, duration)
    for suffix, idx in parts(c):
        rec = REC / f"{c['id']}{suffix}.wav"
        if rec.exists():
            f = TMP / f"{c['id']}{suffix}.wav"; segs.append((f, idx, take(rec, f))); human.append(rec.name)
        else:
            for g in sentences(c['cues'], idx):
                f = TMP / f"{c['id']}-{g[0] + 1}.wav"; segs.append((f, g, synth(' '.join(c['cues'][i] for i in g), f)))
    files = [g[0] for g in segs]
    durs = [g[2] for g in segs]
    pauses = [PAUSE.get(c['cues'][g[1][-1]].strip()[-1], 0.14) for g in segs[:-1]] + [0]
    window = c['end'] - c['start']
    k = 1.0
    if sum(durs) + sum(pauses) > window:  # first tighten the pauses, then speak a little faster
        pauses = [min(p, MIN_PAUSE) if p else 0 for p in pauses]
        need = (sum(durs) + sum(pauses)) / window
        if need > 1:
            k = min(MAX_TEMPO, need * 1.01)
            durs = [speed_up(f, k) for f in files]
    at = [c['at'][g[1][0]] for g in segs] if c.get('at') else None
    spans = layout(durs, pauses, c['start'], at)
    sr = read(files[0])[0]
    out = np.zeros(int(round((spans[-1][1] - c['start']) * sr)) + sr // 10, np.int16)
    for f, (a, _) in zip(files, spans):
        x = read(f)[1]; i = int(round((a - c['start']) * sr)); out[i:i + len(x)] = x[: len(out) - i]
    write(VOICE / f"{c['id']}.wav", sr, out)
    timing = []
    for (_, idx, _), (a, b) in zip(segs, spans):  # a take covering several lines: split its time by text length
        total, t = sum(len(c['cues'][i]) for i in idx), a
        for i in idx:
            d = (b - a) * len(c['cues'][i]) / total; timing.append([round(t, 3), round(t + d, 3)]); t += d
    c['timing'] = timing
    over = spans[-1][1] - c['end']
    if over > 0: overruns.append(f"{c['id']} +{over:.2f} s")
    print(f"{c['id']}  {spans[-1][1] - c['start']:5.2f} s / {window:5.2f} s  x{k:.2f}" + (f"  voix enregistrée : {', '.join(human)}" if human else ''))
    for q, (a, b) in zip(c['cues'], timing): print(f"   {a:6.2f}-{b:6.2f}  {q}")
(VOICE / 'clips.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
print('OVERRUNS:', overruns or 'none')
