# SPDX-License-Identifier: GPL-3.0-only
"""Refresh the shared menu and site-only recordings using the checked-in demos."""
from pathlib import Path
from base64 import b64decode
import array
import json
import shutil
import sys
import wave

web = Path(__file__).resolve().parent
root = web.parent
site = root / 'docs'
audio = site / 'audio'
assets = root / 'aallokko' / 'preview'
script = '<script src="recordings.js?v=1"></script>'
style = '<link rel="stylesheet" href="recordings.css?v=1">'


def write_wav(name, width, data):
    with wave.open(str(audio / name), 'wb') as out:
        out.setparams((2, width, 48000, 0, 'NONE', ''))
        out.writeframes(data)


def export_audio():
    shutil.copyfile(assets / 'funky-groove.mp3', audio / 'funky-groove.mp3')
    # Mirror the five-second delayed stereo riff in Luode and Aallokko.
    with wave.open(str(assets / 'bass.wav'), 'rb') as wav:
        assert wav.getparams()[:4] == (1, 2, 48000, 240000)
        samples = array.array('h', wav.readframes(wav.getnframes()))
    if sys.byteorder == 'big':
        samples.byteswap()
    stereo = array.array('h')
    for i, sample in enumerate(samples):
        fade = min(i / 200, (len(samples) - i - 1) / 200, 1)
        delay = .23 * samples[i - 816]
        for side in (1, -1):
            value = round(fade * (.83 * sample + side * delay))
            stereo.append(max(-32768, min(32767, value)))
    if sys.byteorder == 'big':
        stereo.byteswap()
    write_wav('stereo-bass.wav', 2, stereo.tobytes())

    # ZaMultiCompX2 already contains this edited five-second recording.
    # Convert its two planar 24-bit channels to interleaved WAV without resampling.
    page = (site / 'zam.html').read_text()
    raw = page.split('<script id="material" type="application/json">')[1].split('</script>')[0]
    planar = b64decode(json.loads(raw)['tracks'][1], validate=True)
    assert len(planar) == 2 * 48000 * 5 * 3
    pcm = bytearray(len(planar))
    channel = len(planar) // 2
    for byte in range(3):
        pcm[byte::6] = planar[byte:channel:3]
        pcm[byte + 3::6] = planar[channel + byte::3]
    write_wav('swansong-5.wav', 3, pcm)


def connect_players():
    # Keep downloaded releases self-contained. Only deployed HTML loads the library.
    for name in ('aallokko', 'aallokko-detector', 'luode'):
        path = site / (name + '.html')
        page = path.read_text()
        if script not in page:
            assert "<style>" in page
            page = page.replace('<style>', script + '\n<style>', 1)
        if style not in page:
            page = page.replace(script, style + '\n' + script, 1)
        if name == 'luode':
            before = '// BEGIN catalog recordings'
            after = '// END catalog recordings'
            if before in page:
                page = page.split(before)[0] + page.split(after + '\n')[1]
            anchor = "byId('credits').textContent="
            assert page.count(anchor) == 1
            code = (web / 'luode-sources.js').read_text().rstrip()
            page = page.replace(anchor, before + '\n' + code + '\n' + after + '\n' + anchor)
        else:
            assert 'window.demoRecordings?.addTo' in page
            # Also accept the 0.3.1 release HTML. Scrolling its iframe can
            # queue both exit and re-entry in a single observer callback.
            page = page.replace('const yes=items[0].isIntersecting;',
                                'const yes=items[items.length-1].isIntersecting;')
        if path.read_text() != page:
            path.write_text(page)


if __name__ == '__main__':
    export_audio()
    connect_players()
