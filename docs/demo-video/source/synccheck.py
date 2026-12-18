# Writes the voice-only track (../DGF_VoiceOver.wav, 90 s) and measures the audio offset of the final MP4 against it
# (positive = audio late), as for the CI-ENERGIES film. usage: python synccheck.py
import json, subprocess, wave, pathlib
import numpy as np
import imageio_ffmpeg
HERE = pathlib.Path(__file__).parent
VOICE = HERE / 'voice'
SR, DUR = 22050, 90
clips = json.loads((VOICE / 'clips.json').read_text(encoding='utf-8'))['clips']
track = np.zeros(SR * DUR, np.int32)
for c in clips:
    with wave.open(str(VOICE / f"{c['id']}.wav")) as w:
        assert w.getframerate() == SR
        x = np.frombuffer(w.readframes(w.getnframes()), np.int16)
    i = int(round(c['start'] * SR)); track[i:i + len(x)] += x[: len(track) - i]
with wave.open(str(HERE.parent / 'DGF_VoiceOver.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.clip(track, -32768, 32767).astype(np.int16).tobytes())

def pcm(args, sr=8000):
    raw = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel', 'error', *args, '-ac', '1', '-ar', str(sr), '-f', 's16le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(float)
mp4 = pcm(['-i', str(HERE.parent / 'DGF_Demo_90s.mp4')])
ref = pcm(['-i', str(HERE.parent / 'DGF_VoiceOver.wav')])
env = lambda x: np.convolve(np.abs(x), np.ones(80) / 80, 'same')[::40]  # 5 ms envelope
a, b = env(mp4), env(ref)
n = min(len(a), len(b)); a, b = a[:n] - a[:n].mean(), b[:n] - b[:n].mean()
lags = range(-200, 201)  # ±1 s
corr = [np.dot(a[max(0, l):n + min(0, l)], b[max(0, -l):n - max(0, l)]) for l in lags]
print(f'audio offset vs voice track: {list(lags)[int(np.argmax(corr))] * 5} ms; MP4 audio {len(mp4) / 8000:.2f} s')
