"""Measure Auto timing at the audio output and the unsmoothed delta control."""
import wave
import numpy as np
from fixture import arm, defaults, labels, native, process, profile

rate, n = 48000, 128
t = np.arange(3 * rate) / rate
sine = np.sin(2*np.pi*80*t)
accent = (t >= 1) & (t < 1.2)
x = .125*np.sin(2*np.pi*240*t) + (.016 + .234*accent)*sine
signal = np.column_stack((x, x))
band = dict(b3_dyn=1, b3_freq=80, b3_range=9)
delta = labels.index('delta3')
assert profile['keys'][190:196] == [f'b{i}_speed' for i in range(1,7)]
assert all(defaults[f'b{i}_speed'] == 50 for i in range(1,13))

# Each window contains exactly one 80 Hz cycle and three 240 Hz cycles.
def attenuation(y, start):
    win = slice(start, start+600)
    c = np.exp(2j*np.pi*80*t[win])
    return 20*np.log10(abs(np.dot(x[win], c)/np.dot(y[win,0], c)))

results = []
for speed in (0, 50, 75, 85, 100):
    cfg = band | dict(b3_speed=speed)
    meters = process(native, cfg, signal, True)
    audio = process(native, cfg, signal)
    d = -meters[:,delta]
    assert np.isfinite(audio).all() and np.isfinite(meters).all()
    assert np.min(d) >= 0 and np.max(d) <= band['b3_range']
    # At 48 kHz, both boundaries fall on 128-frame blocks.
    start, stop = rate//n, 57600//n
    burst = d[start:stop]
    attack = (np.flatnonzero(burst >= .9*max(burst))[0]+1)*n/48
    release = (np.flatnonzero(d[stop:] <= burst[-1]/np.e)[0]+1)*n/48
    early, tail = attenuation(audio, rate+600), attenuation(audio, 57600+4800)
    print(f'Auto Speed {speed:3d}%: 80 Hz t90 {attack:.1f} ms, recovery to 1/e {release:.1f} ms, peak {max(burst):.2f} dB, output cut at 12.5–25 ms {early:.2f} dB, 100–112.5 ms after {tail:.2f} dB')
    results.append((attack, release, early, tail))
    if speed in (50, 85, 100):
        if arm:
            assert np.max(abs(meters-process(arm,cfg,signal,True))) < .002
            assert np.max(abs(audio-process(arm,cfg,signal))) < 1e-6
        if speed == 50:
            assert np.array_equal(audio,process(native,band | dict(b2_speed=100,b4_speed=0),signal))
        else:
            assert np.array_equal(d,process(native,cfg | dict(b3_dyn=2),signal,True)[:,delta])
            assert np.array_equal(audio,process(native,cfg | dict(spectrum=3),signal))
attack, release, early, tail = np.transpose(results)
assert np.all(np.diff(attack) <= 0) and np.all(np.diff(release) < 0)
assert attack[3] < .65*attack[1] and release[3] < .5*release[1]
assert attack[-1] <= 22 and release[-1] <= 30
assert early[3] > early[1]+1 and tail[3] < tail[1]-1
manual = band | dict(b3_auto=0, b3_threshold=-25)
assert np.array_equal(process(native,manual | dict(b3_speed=0),signal),
                      process(native,manual | dict(b3_speed=100),signal))

# The low shelf has a phase offset even for a single sustained bass note.
# Verify that the faster detector doesn't chase individual half cycles.
for hz in (30,40,60,80,120):
    wave_in = .125*np.sin(2*np.pi*hz*t)
    stereo = np.column_stack((wave_in,wave_in))
    for shape, freq in ((1,160),(0,hz*1.25)):
        cfg = band | dict(b3_freq=freq, b3_shape=shape, b3_speed=100)
        ripple = np.ptp(process(native,cfg,stereo,True)[-rate//n:,delta])
        assert ripple < .05, (hz,shape,ripple)
print('PASS Auto attack/recovery, rendering, independent bands, Boost, Manual, FFT and sustained bass ripple < 0.05 dB p-p')

# A short bass note on a 160 Hz low shelf. When all partials decay
# together, the changing spectral share alone cannot release the cut.
shelf = dict(b2_freq=160, b2_shape=1, b2_bw=.6, b2_on=1, b2_auto=1,
             b2_dyn=1, b2_sensitivity=68.7, b2_range=8.7)
tone = .09*np.sin(2*np.pi*640*t) + .25*sine*(t>=1)
end = int(1.2*rate/n)
def shelf_cut(x, speed):
    cfg = shelf | dict(b2_speed=speed)
    stereo = np.column_stack((x,x))
    cut = -process(native,cfg,stereo,True)[:,labels.index('delta2')]
    if arm and speed == 100:
        other = -process(arm,cfg,stereo,True)[:,labels.index('delta2')]
        assert np.max(abs(cut-other)) < .002
    assert 0 <= min(cut) and 3 < cut[end-1] <= max(cut) <= 8.701
    return cut

for name, envelope, max_ms in (
    ('stop', t<1.2, 16),
    ('fade', np.exp(-15*np.maximum(t-1.2,0)), 95),
):
    ms = []
    for speed in (50,75,85,95,100):
        d = shelf_cut(tone*envelope,speed)
        ms.append((np.flatnonzero(d[end:]<=d[end-1]/np.e)[0]+1)*n/48)
    assert np.all(np.diff(ms)<0) and ms[-1] <= max_ms, (name,ms)
    assert d[end+59] < .05
    print(f'PASS 160 Hz shelf, {name}, ms to 1/e at Speed 50/75/85/95/100%:', np.round(ms,1))

# Leave a quiet 640 Hz bed so the silence reset cannot mask a stale peak.
after = t>=1.28
pair = np.where(t<1.2, tone, np.where(after, tone*10**(-18/20), .0027*np.sin(2*np.pi*640*t)))
cut = shelf_cut(pair,100)
second = int(1.28*rate/n)
assert cut[second-1]<.05 and cut[second+14]>3
drop = shelf_cut(tone*np.where(t<1.2,1.,10**(-18/20)),100)
assert drop[end+29]<.05 and drop[-1]>3
print('PASS 18 dB softer re-attack and recovery on a sustained quieter note')

# The same stereo riff and settings as the offline preview.
with wave.open('preview/bass.wav','rb') as wav:
    assert wav.getframerate() == rate and wav.getnchannels() == 1
    x = np.frombuffer(wav.readframes(wav.getnframes()),dtype='<i2')/32768.
fade = np.minimum(1,np.minimum(np.arange(len(x)),np.arange(len(x))[::-1])/200.)
m, s = .83*fade*x, .23*fade*np.roll(x,816)
riff = np.column_stack((m+s,m-s))
movement = []
for speed in (50,85):
    cfg = profile['presets']['space'][1] | dict(b3_speed=speed)
    meters = process(native,cfg,riff,True)
    change = np.mean(abs(np.diff(meters[::19,delta])))
    movement.append(change)
    if speed == 50:
        previous = meters
    else:
        for name in ('fast5','slow5','ref5','delta5'):
            assert np.array_equal(previous[:,labels.index(name)],meters[:,labels.index(name)])
        assert np.count_nonzero(np.diff(meters[:,labels.index('fast3')])) > 1.5*np.count_nonzero(np.diff(previous[:,labels.index('fast3')]))
assert movement[1] > 1.25*movement[0]
print(f'PASS stereo riff, mean absolute change per {19*n/48:.1f} ms: {movement[0]:.3f} / {movement[1]:.3f} dB at 50 / 85%, Side meters unchanged')
