# Luode EQ 0.6.0

A stereo dynamic equalizer for Linux and MOD Dwarf. Six bell or shelf bands can follow changes in a performance. Separate low and high cuts can shape the stereo image. Every band has its own Stereo, Mid or Side target.

[Download LV2, VST3, Dwarf and source](https://github.com/awkinnunen/audio-plugins/releases/tag/luode-eq-v0.6.0) · [Try it in your browser](https://awkinnunen.github.io/audio-plugins/luode.html) · [Linux installation](desktop/INSTALL.md)

![Luode EQ running in REAPER with both spectrum traces, Mid and Side responses and the Auto detectors](docs/linux.png)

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

Save your pedalboard and reduce the monitoring level before installing. Use the [MOD installation page](https://awkinnunen.github.io/audio-plugins/#mod-install) or the Dwarf archive from the release with the MOD SDK. Connect the two outputs to a stereo path. MOD firmware 1.13.5.3315 can flag a pedalboard as modified after an analyser read request. Set Spectrum to Off before saving to avoid this.

Luode keeps its own URI, `urn:plugarikehitys:luode-eq-stereo`, and the 190-port layout of the tested Dwarf version. Its LV2 metadata version is 10.0. Linux LV2 adds an X11 editor. The Dwarf build uses MOD GUI. Keep each binary on the platform it was built for.

## Source and verification

[Build and test instructions](desktop/README.md) · [Filter credits](CREDITS.md) · [GPL v2 or later](COPYING)

Luode is an independent modification of x42 fil4.lv2 v0.8.13. The original filter equations are by Fons Adriaensen and Robin Gareus. The browser demo uses a CC0 bass riff and processes uploaded files locally. The plug-in and browser demo are distributed without warranty.
