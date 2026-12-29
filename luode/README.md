# Luode EQ 0.9.4

A stereo dynamic equalizer for Linux and MOD devices. Start with five bands, then add up to twelve. Each band can work on Stereo, Mid or Side. Low cut and high cut stay at the ends of the strip.

[Download 0.9.4](https://github.com/awkinnunen/audio-plugins/releases/tag/luode-eq-v0.9.4) · [Install on MOD](https://awkinnunen.github.io/audio-plugins/#luode) · [Try it in the browser](https://awkinnunen.github.io/audio-plugins/luode.html?v=094)

**New in 0.9.4.** Try **In+Out** to compare the signal before and after the EQ. The analyser now works in the background. The high cut also has a faster path when you apply it to just Mid or Side. [Changelog and Dwarf measurements](CHANGELOG.md)

## Make room for the spectrum

On MOD and in the browser demo, press **⛶** beside the power switch. The graph fills the browser window. Press the same button or **Esc** to return. Your settings, pedal position and cable connections stay in place. If the traces are hidden, select **In+Out**.

![Luode EQ in the expanded MOD view](docs/mod-expanded.png)

On Linux, resize the LV2 or VST3 window in either direction. The controls grow up to 110% at the host display scale, then stay centered while the graph keeps growing. In a [tall editor](docs/linux-tall.png) the gain grid has 3 dB steps.

## Dynamic Tilt

Choose the fourth filter icon. Drag the node horizontally to set the pivot frequency and vertically to set the tilt. A positive tilt raises the treble and lowers the bass by the same number of decibels. The gain at the pivot stays at 0 dB for this filter.

**Cut** tilts away from the stronger side of the spectrum. **Boost** tilts towards it. Both can swing in either direction. Start at 0 dB with Range at 5 dB, then play the **Tilt · Balance** preset in the browser demo to hear the balance change around 145 Hz. The preset is exclusive to the demo.

![Wide Luode EQ window with dynamic Tilt in REAPER](docs/linux.png)

## Reading the graph

The card under each node shows the nearest note at A4 = 440 Hz. Drag the node to see the tuning offset in cents. Channel buttons share their colours with the response curves. Stereo is yellow, Mid is green and Side is blue.

The thin line holds the highest output level at each frequency for 650 ms, then falls by 24 dB per second. The live traces rise immediately and ease down with a 92 ms time constant. The In and Out bars show the higher sample peak across the two channels, even with Spectrum set to Off.

## Adding and removing bands

Press **+** for a neutral bell at 0 dB in the widest gap on the graph. Double-click empty space to set the frequency and gain of a new bell. Click any node to bring its card into view, or drag the bar under the cards. **Off** keeps a band's settings. **−** frees its slot without moving other bands' automation to a different parameter. The host stores both the order and the switch settings. The three sound presets still load six bands.

[Dwarf measurements for 0.9.4](CHANGELOG.md#dwarf-measurements) · [Earlier tests on 0.9.0](docs/dwarf.md)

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

The graph runs from 20 Hz to 20 kHz. Low cut reaches 5 Hz. At 48 kHz the Linux and browser analysers produce 241 points per trace at 46.9 updates per second. MOD keeps 31 points per trace at 11.7 updates per second. The MOD browser handles rounding and peak decay. Closing the editor lets the FFT and level bars go to sleep after 2.5 seconds of processed audio on supported hosts. Dynamic bands keep working.

## MOD Dwarf, Duo and Duo X

Use **Install on MOD** on the [Luode page](https://awkinnunen.github.io/audio-plugins/#luode) or choose the release archive for your device. The optional Dwarf Python installer is for first-time installation from Linux. It leaves an existing installation in place.

Save your pedalboard and reduce the monitoring level before installing a bundle with the MOD SDK. Use the archive for your own device. The Dwarf build was tested on hardware. The Duo and Duo X builds have only been tested under emulation.

Version 0.9.4 uses LV2 16.12. It retains the URI `urn:plugarikehitys:luode-eq-stereo`, all 324 ports and all 204 control indices. The beta-store recipe can use the bundled metadata directly.

Refresh the MOD editor after installing. Some MOD firmware versions flag the board as modified when the visible panel requests meters, even when the spectrum is off. These requests leave EQ settings unchanged.

## Source and verification

[Build and test instructions](desktop/README.md) · [Filter credits](CREDITS.md) · [GPL v2 or later](COPYING)

Luode is an independent modification of x42 fil4.lv2 v0.8.13. The original filter equations are by Fons Adriaensen and Robin Gareus. The browser demo uses a CC0 bass riff and processes uploaded files locally. The plug-in and browser demo are distributed without warranty.
