"""Small felt ensemble in D-flat. All times are in seconds, pitches are MIDI."""

import json
import subprocess
from pathlib import Path

import numpy as np
from effects import RATE, effects
from scipy import signal

FILM = Path(__file__).resolve().parents[1]
OUT = FILM.parent / '.tmp/social/sound'
OUT.mkdir(parents=True, exist_ok=True)
edit = json.loads((FILM / 'timing.json').read_text())
duration = edit['duration']
count = round(duration * RATE)
rng = np.random.default_rng(208)
tau = 2 * np.pi
dry = np.zeros((count, 2))


def time(length):
    return np.arange(round(length * RATE)) / RATE


def noise(length, low, high):
    filt = signal.butter(2, (low, high), btype='bandpass', fs=RATE, output='sos')
    layer = signal.sosfilt(filt, rng.normal(size=length))
    return layer / np.std(layer)


def add(when, note, pan):
    # Start the loop with every voice and tail from the previous bar intact.
    i = round(when * RATE) % count
    data = note[:, None] * np.sqrt([1 - pan, 1 + pan])
    n = min(count - i, len(note))
    dry[i : i + n] += data[:n]
    if n < len(note):
        dry[: len(note) - n] += data[n:]


def key(when, pitch, gain, pan=0, glass=False, reverse=False):
    f = 440 * 2 ** ((pitch - 69 + rng.normal(0, 0.018)) / 12)
    decay = 0.97 * (340 / f) ** 0.31 if not glass else 0.55
    t = time(5.5 * decay)
    wave = np.zeros_like(t)
    # Sympathetic unisons, the second slightly detuned. Higher modes damp first.
    partials = (
        [1, 0.71, 0.31, 0.22, 0.135, 0.115, 0.09, 0.055, 0.041, 0.027, 0.016]
        if not glass
        else [1, 0.08, 0.034]
    )
    stiffness = rng.uniform(6, 11) * 1e-5
    for k, strength in enumerate(partials, 1):
        u = tau * f * k * (1 + stiffness * k * k) * t
        env = np.exp(-t * (1 + 0.63 * (k - 1)) / decay) * (0.77 * np.exp(-t * (9 + k * k * 0.93)) + 0.56)
        env *= 1 + 0.23 * np.exp(-abs(t - 0.35) * 6)
        phi = rng.uniform(-1.2, 1.2)
        wave += strength * env * (np.sin(u + phi) + 0.57 * np.sin(u * 1.00145 + phi + k * 0.48))
    if not glass:
        # Wood, felt and the short sympathetic ring of the soundboard.
        wave += noise(len(t), 315, 4300) * (0.55 * np.exp(-t * 65) + 0.046 * np.exp(-abs(t - 0.16) * 43))
        wave += noise(len(t), 125, 480) * (0.29 * np.exp(-t * 32))
        for resonance in [117, 231, 396, 415, 656]:
            wave += 0.08 * np.sin(tau * t * resonance + rng.uniform(-3, 3)) * np.exp(-t * 21)
    wave *= (1 - np.exp(-t * (260 if not glass else 75))) * np.minimum(1, (t[-1] - t) * 22)
    # Ease back in the high register to leave room for the glass.
    colour = 1.16 if glass else np.clip((f / 300) ** (-0.35), 0.68, 1.2)
    if reverse:
        when -= (len(wave) - 1) / RATE
        wave = wave[::-1]
    add(when, wave * gain * colour, pan)


def harmony(start, stop, pitches, touch=1):
    # Cross the string bed into the next chord. Loose attacks in the bass
    # leave space around the selection sound.
    length = stop - start
    t = time(length + 1.16)
    env = np.sin(np.clip(t / 0.63, 0, 1) * np.pi / 2) ** 2
    env *= np.sin(np.clip((t[-1] - t) / 0.98, 0, 1) * np.pi / 2) ** 2
    for j, pitch in enumerate(pitches):
        f = 440 * 2 ** ((pitch - 69) / 12)
        for sign in [-1, 1]:
            flutter = 0.17 * np.sin(t * tau * rng.uniform(3, 4.5) + rng.uniform(0, tau))
            u = tau * t * f * (1 + sign * rng.uniform(0.0006, 0.0032)) + flutter + rng.uniform(0, tau)
            voice = np.sin(u) + 0.35 * np.sin(2 * u) + 0.15 * np.sin(3 * u) + 0.081 * np.sin(4 * u)
            voice *= (
                1 + 0.25 * np.sin(t * tau * 0.23 + rng.uniform(0, tau)) + 0.08 * noise(len(t), 21, 90)
            )
            add(start - 0.37, voice * env * (0.019 if j else 0.041), sign * (0.59 if j else 0.14))
        key(
            start + 0.009 + j**1.45 * 0.053, pitch, touch * (0.047 if not j else 0.032), (j - 1.5) * 0.13
        )
    if length > 3:
        key(start + length * 0.43, pitches[1] + 12, touch * 0.045, -0.26)
        key(start + length * 0.69, pitches[3], touch * 0.034, 0.19)
    else:
        key(start + length * 0.67, pitches[1], touch * 0.036, -0.3)


def phrase(start, stop, notes, pan=0):
    for fraction, pitch, strength in notes:
        key(start + (stop - start) * fraction, pitch, strength, pan)


# The falling figure rests between catches. The three pickups climb at
# different speeds, following the pace of the zoom.
A, B, C = edit['catches']
p, q, r = edit['pullbacks']
d = edit['detail']
g = edit['growth']
rewind, seed, play, full = [g[mark] for mark in ('rewind', 'seed', 'play', 'full')]
split = (play + full) / 2
for chord in [
    (d['back'] - duration, p[0], [49, 56, 63, 65]),
    (p[0], A['reveal'], [46, 53, 60, 61]),
    (A['reveal'], rewind, [42, 49, 56, 65]),
    (rewind, seed - 0.57, [41, 48, 56, 63], 0.32),
    (play, split, [49, 56, 60, 65], 0.27),
    (split, q[0], [42, 49, 58, 65], 0.54),
    (q[0], B['reveal'], [39, 46, 53, 54]),
    (B['reveal'], r[0], [44, 51, 58, 60]),
    (r[0], C['reveal'], [41, 48, 56, 61]),
    (C['reveal'], d['in'], [42, 49, 58, 65]),
    (d['in'], d['back'], [44, 51, 54, 61]),
]:
    harmony(*chord)

for back, catch, pitches, pan in zip(
    [p, q, r],
    [A, B, C],
    [(65, 61, 68, 70, 73), (66, 63, 68, 72, 75), (65, 63, 68, 70, 73)],
    [0.24, -0.24, 0.12],
    strict=True,
):
    phrase(back[0], catch['tap'], [(0.22, pitches[0], 0.062), (0.64, pitches[1], 0.053)], -0.12)
    phrase(
        catch['tap'],
        catch['reveal'],
        [(0.08, pitches[2], 0.102), (0.44, pitches[3], 0.072), (0.78, pitches[4], 0.090)],
        pan,
    )
phrase(
    A['reveal'],
    rewind,
    [(0, 77, 0.14), (0.23, 75, 0.082), (0.38, 73, 0.117), (0.63, 70, 0.075), (0.85, 68, 0.074)],
)

# Six glass notes fold toward the centre on rewind. A single quiet note holds
# through the pause, then the motif opens out with the growing branches.
for i, pitch in enumerate([80, 77, 75, 72, 68, 65]):
    amount = (i + 1) / 6
    when = rewind + (seed - rewind) * amount
    key(when, pitch, 0.098 - 0.045 * amount, (-1) ** i * (1 - amount) * 0.76, glass=True, reverse=True)
t = time(seed - rewind)
u = t / t[-1]
breath = np.sin(np.pi * u) ** 2 * noise(len(t), 580, 4250)
add(rewind, breath * 0.007, 0)
key(seed, 73, 0.099, glass=True)
for i, (fraction, pitch) in enumerate(
    [(0, 61), (0.16, 65), (0.33, 68), (0.50, 70), (0.73, 73), (0.86, 75)]
):
    when = play + (full - play) * fraction
    pan = (-1) ** i * fraction
    key(when, pitch, 0.073 + fraction * 0.052, pan * 0.20)
    key(when + 0.117, pitch + 12, 0.036, -pan * 0.82, glass=True)
key(full, 77, 0.117)

phrase(B['reveal'], r[0], [(0, 80, 0.126), (0.44, 75, 0.092), (0.75, 72, 0.091)])
phrase(C['reveal'], d['in'], [(0, 77, 0.137), (0.54, 82, 0.092)])
phrase(d['in'], d['back'], [(0, 80, 0.122), (0.33, 75, 0.093), (0.57, 72, 0.113), (0.81, 68, 0.089)])
phrase(d['back'], duration + p[0], [(0, 77, 0.145), (0.46, 75, 0.092), (0.73, 73, 0.104)])

# Let faint upper partials drift with the lamp, including the arc over the seam.
for (a, b), direction, tones in zip(
    edit['light'], [1, -1, 1, -1], [(82, 85, 89), (80, 84, 87), (82, 87, 92), (80, 85, 87)], strict=True
):
    for offset, pitch in zip([0.16, 0.38, 0.65], tones):
        key(a + (b - a) * offset, pitch, 0.029, direction * (offset * 1.7 - 0.72), glass=True)
    t = time(b - a)
    glow = noise(len(t), 3300, 9200) * np.sin(np.pi * t / (b - a)) ** 3
    add(a, glow * 0.0032, direction * 0.36)
for (a, _), catch in zip([p, q, r], [A, B, C], strict=True):
    t = time(catch['reveal'] - a)
    swell = np.sin(np.pi * (t / t[-1]))
    air = noise(len(t), 255, 3100) * swell**1.7
    add(a, air * 0.0052, 0)
    for sign in [-1, 1]:
        wind = noise(len(t), 270, 870) * swell**3
        add(a, wind * 0.006, sign * 0.58)

# Stereo room with a diffuse, darker late tail. Circular convolution lets
# every reflection decay across the edit point without doubling an attack.
score = dry.copy()
t = time(4.7)
for channel in range(2):
    ir = noise(len(t), 185, 4800) * np.exp(-t * 2.8) + noise(len(t), 160, 1950) * np.exp(-t * 1.84)
    ir *= np.clip((t - 0.024) / 0.074, 0, 1)
    ir /= np.linalg.norm(ir)
    send = dry[:, channel] * 0.64 + dry[:, 1 - channel] * 0.36
    score[:, channel] += 0.72 * np.fft.irfft(np.fft.rfft(send) * np.fft.rfft(ir, count), count)


# Let the room draw in as the crystal shrinks and widen as the arms grow.
progress = np.interp(time(duration), [rewind, seed, play, split], [0, 1, 1, 0])
focus = np.sin(progress * np.pi / 2)[:, None] ** 2
mid = score.mean(axis=1, keepdims=True)
score -= focus * (0.33 * mid + 0.81 * (score - mid))


def ffmpeg(stereo, *options):
    raw = ['-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-i', '-']
    return subprocess.run(
        ['ffmpeg', '-hide_banner', '-nostats', '-y', *raw, *options],
        input=stereo.astype('<f4').tobytes(),
        stderr=subprocess.PIPE,
        check=True,
    ).stderr.decode()


def levels(stereo):
    log = ffmpeg(stereo, '-af', 'loudnorm=I=-17:TP=-2.7:LRA=8:print_format=json', '-f', 'null', '-')
    return json.loads(log[log.rindex('{') : log.rindex('}') + 1])


# Measure, then apply a single static gain to keep the original dynamics.
score *= 10 ** ((-17.1 - float(levels(score)['input_i'])) / 20)
mix = score + effects(edit, OUT)
stats = levels(mix)
integrated = float(stats['input_i'])
peak = float(stats['input_tp'])
gain = min(-17.0 - integrated, -2.7 - peak)
ffmpeg(mix * 10 ** (gain / 20), '-c:a', 'pcm_s24le', str(OUT / 'render.wav'))
(OUT / 'render.wav').replace(OUT / 'mix.wav')
print(
    f'{OUT / "mix.wav"}  {count:,} samples/channel  {integrated + gain:.1f} LUFS  {peak + gain:.1f} dBTP'
)
