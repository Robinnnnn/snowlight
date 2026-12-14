"""Sync sparse CC0 taps and air passes to the Snowlight shot clock."""

import json
import subprocess
from hashlib import sha256

import numpy as np

RATE = 48000
REV = '92780e7ab0cdfb557497a988089c47f46e8c7412'
REPO = 'wyzowl/sfx-kit'
KIT_FILES = {
    'GUIDE.md': 'dd15e4ae3b9555740b87bccfc5dc670e9c136d8f44f7f9510cc3f5f1ee7d6e9a',
    'LICENSE': '7179683e8000e6bdc9bbc60d85edf0a4ac8e76f951857f54fcb775d5886f1309',
    'sounds.json': '67f4debfc7077d15391a896bac71a5d12c5c596dc194564e6054a844a98c9726',
}


def assets(folder, names):
    folder.mkdir(exist_ok=True, parents=True)

    def fetch(name, checksum):
        dest = folder / name
        dest.resolve().relative_to(folder.resolve())
        if not dest.exists():
            dest.parent.mkdir(parents=True, exist_ok=True)
            url = f'https://raw.githubusercontent.com/{REPO}/{REV}/{name}'
            data = subprocess.check_output(['curl', '-fsSL', '--retry', '2', url])
            if sha256(data).hexdigest() != checksum:
                raise ValueError(f'Invalid download for {name}')
            dest.write_bytes(data)
        elif sha256(dest.read_bytes()).hexdigest() != checksum:
            raise ValueError(f'Invalid file {dest}')

    for file, checksum in KIT_FILES.items():
        fetch(file, checksum)
    catalogue = json.loads((folder / 'sounds.json').read_text())
    if catalogue['license'] != 'CC0-1.0':
        raise ValueError('Check SFX Kit licence')
    index = {s['id']: s for s in catalogue['sounds']}
    selected = {name: index[name] for name in names}
    for s in selected.values():
        fetch(s['file'], s['sha256'])
    selection = {
        'repository': 'https://github.com/' + REPO,
        'revision': REV,
        'license': catalogue['license'],
        'sounds': list(selected.values()),
    }
    (folder / 'selection.json').write_text(json.dumps(selection, indent=2) + '\n')
    return selected


def effects(edit, folder):
    kit = folder / 'kit'
    clips = assets(kit, ['click-tap-medium', 'click-tap-soft', 'whoosh-slow-soft', 'whoosh-medium-soft'])
    out = np.zeros((round(edit['duration'] * RATE), 2))
    cues = []

    def frame_at(seconds):
        # Match Math.round in take.mjs at a half-frame boundary.
        return int(seconds * edit['fps'] + 0.5)

    def cue(name, target, rate, gain, pan=0):
        s = clips[name]
        lo, hi = s['adapt']['rate']
        if not lo <= rate <= hi:
            raise ValueError(f'Rate for {name} outside catalogue limits')
        speed = f'asetrate={round(rate * RATE)},aresample={RATE}'
        source = ['ffmpeg', '-v', 'error', '-i', str(kit / s['file'])]
        raw = subprocess.check_output([*source, '-af', speed, '-ac', '2', '-f', 'f32le', '-'])
        wave = np.frombuffer(raw, '<f4').reshape(-1, 2)
        frame = frame_at(target)
        sync = frame / edit['fps']
        start = round((sync - s['sync']['at'] / rate) * RATE)
        if start < 0 or start + len(wave) > len(out):
            raise ValueError(f'{name} crosses an edit boundary at frame {frame}')
        out[start : start + len(wave)] += wave * 10 ** (gain / 20) * np.sqrt([1 - pan, 1 + pan])
        cues.append(
            {
                'id': name,
                'frame': frame,
                'at_seconds': sync,
                'offset_samples': start,
                'rate': rate,
                'gain_db': gain,
                'pan': pan,
            }
        )

    for shot, pan, speed in zip(edit['catches'], [0.27, -0.27, 0.13], [0.96, 1.08, 1.0], strict=True):
        cue('click-tap-medium', shot['tap'], speed, -6, pan)
    # In the captured zoom curve the fastest retreat is two thirds of the way out.
    for (a, b), speed in zip(edit['pullbacks'], [0.90, 0.96, 1.01], strict=True):
        cue('whoosh-slow-soft', a + (b - a) * 2 / 3, speed, -11)
    detail = edit['detail']
    cue('click-tap-soft', detail['tap'], 1.11, -4)
    cue('whoosh-medium-soft', (detail['tap'] + detail['in']) / 2, 0.90, -12)
    plan = {
        'duration_seconds': edit['duration'],
        'sample_rate': RATE,
        'fps': edit['fps'],
        'growth_frames': {stage: frame_at(when) for stage, when in edit['growth'].items()},
        'light_frames': [[frame_at(start), frame_at(end)] for start, end in edit['light']],
        'cues': sorted(cues, key=lambda q: q['frame']),
    }
    (folder / 'cues.json').write_text(json.dumps(plan, indent=2) + '\n')
    return out
