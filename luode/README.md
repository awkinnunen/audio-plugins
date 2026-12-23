# Luode EQ 0.7.1

A stereo dynamic equalizer for Linux and MOD Dwarf. Six bell or shelf bands can follow changes in a performance. Separate low and high cuts can shape the stereo image. Every band has its own Stereo, Mid or Side target.

[Download LV2, VST3, Dwarf and source](https://github.com/awkinnunen/audio-plugins/releases/tag/luode-eq-v0.7.1) · [Try it in your browser](https://awkinnunen.github.io/audio-plugins/luode.html) · [Linux installation](desktop/INSTALL.md)

![Luode EQ running in REAPER with both spectrum traces, Mid and Side responses and the Auto detectors](docs/linux.png)

## Faster recovery on bass

Each band now has a **Speed** knob in Auto mode. Choose a band, turn it on and select **Cut** or **Boost**. Try **85%** on a bass line. If you still hear the cut on the next note, try **100%**. Double-click Speed to return to the original timing at **50%**. Use **Range** to limit the gain change in dB.

Speed shortens both attack and release. Above 50%, release shortens more quickly. Auto can ease off as a note fades even when its share of the overall sound stays constant. A fresh attack lets a softer note trigger its own correction. Manual mode keeps its separate Attack and Release controls.

In the [low shelf test](tests/speed.py), an 80 Hz note played for 200 ms under a 160 Hz shelf with Range set to 8.7 dB and Sensitivity at 68.7%. The table shows how long it took for the cut in dB to fall to 37% of its starting value once the note stopped or began to fade. The fading signal lost 13 dB every 100 ms. These are examples at 48 kHz with 128-frame blocks. Timing depends on the signal, filter and settings.

| Speed | Sudden stop | Fading note |
| --- | ---: | ---: |
| 50% | 205 ms | 656 ms |
| 85% | 40 ms | 120 ms |
| 100% | 13 ms | 85 ms |

## First listen

Turn down your monitors and connect both channels. The default response is flat. With mono material, feed the same signal to both inputs. Only the Mid channel will carry audio.

1. Choose **Mid focus, clean sides** from Presets. The Side low cut narrows the bass below 125 Hz. The third band listens to the centre at 540 Hz.
2. Select **In+Out**. Blue shows the input and orange shows the output. Hover over the graph to compare levels at the nearest measurement frequency. The left scale shows EQ gain. The right scale shows spectrum levels in dBFS.
3. Choose band 3 and listen to a resonant note. Raise **Sensitivity** to make the cut engage more often, then reduce **Range** to limit the gain change. Switch between Static and Cut to hear the difference.
4. Drag a node for frequency and gain, scroll for width, and double-click to toggle a band. Double-click empty space to position a spare band. Hold Shift to fine-tune a drag. Click Peak to clear it.

## Dynamics

**Auto** follows three signals. Fast tracks the instantaneous band level, Slow learns the local baseline, and Reference follows the full selected channel. Their relationship helps the detector distinguish a prominent note from an overall increase in playing level. Auto adjusts the threshold, ratio, knee, attack and release. **Manual** gives direct access to threshold, ratio, attack and release. Each band retains its manual settings while in Auto.

![Manual dynamics controls in the VST3 editor](docs/manual.png)

The graph runs from 20 Hz to 20 kHz. The low cut knob reaches 5 Hz. The analyser combines a full-rate transform and a decimated bass transform. With a supported host, closing the editor lets the FFT go to sleep after 2.5 seconds of processed audio. Switching the spectrum off stops it immediately. Dynamics stay active. The EQ reports zero latency and has no output limiter.

## MOD Dwarf

Save your pedalboard and reduce the monitoring level before installing. Choose **Install on MOD** on the [Luode EQ page](https://awkinnunen.github.io/audio-plugins/#luode) or the Dwarf archive from the release with the MOD SDK. Connect the two outputs to a stereo path. MOD firmware 1.13.5.3315 can flag a pedalboard as modified after an analyser read request. Set Spectrum to Off before saving to avoid this.

Luode keeps its own URI, `urn:plugarikehitys:luode-eq-stereo`, and all 190 existing LV2 port indices from version 0.6.0. Six optional Speed controls follow at indices 190–195. An unconnected Speed port defaults to 50%. The LV2 metadata version is 12.2. Linux LV2 adds an X11 editor. The Dwarf build uses MOD GUI. Keep each binary on the platform it was built for.

## Source and verification

[Build and test instructions](desktop/README.md) · [Filter credits](CREDITS.md) · [GPL v2 or later](COPYING)

Luode is an independent modification of x42 fil4.lv2 v0.8.13. The original filter equations are by Fons Adriaensen and Robin Gareus. The browser demo uses a CC0 bass riff and processes uploaded files locally. The plug-in and browser demo are distributed without warranty.
