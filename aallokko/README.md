# Aallokko Dynamics Shaper 0.3.3

A stereo multiband processor for MOD Dwarf, Duo, Duo X and Linux. Split the signal into 1–12 bands. Each band can compress peaks, expand quiet passages or gate a tail. Punch and Sustain let you shape the start and decay of a sound independently.

[Try it in your browser](https://awkinnunen.github.io/audio-plugins/#aallokko) · [Download 0.3.3](https://github.com/awkinnunen/audio-plugins/releases/tag/aallokko-v0.3.3) · [Suomenkielinen ohje](README.fi.md)

**New in 0.3.3.** Switch the spectrum to **In+Out** to compare both traces. The analyser now works in the background. **Guard** still starts on, and **Neutral** is a useful starting point for a stereo mix. [Changelog and Dwarf measurements](CHANGELOG.md)

![Aallokko with three frequency bands and the selected band's controls](lv2/modgui/screenshot.png)

## Start with a drum loop

1. Open the [player](https://awkinnunen.github.io/audio-plugins/aallokko.html?v=033), lower Monitor and press Play. **Drum Focus** is already selected. Click the lowest band.
2. Raise **Punch** for more attack. Turn **Sustain** down to shorten the kick. Use the headphone buttons beside the two controls to hear each part. Press the active button again to return to the mix.
3. Select **Δ** to hear the difference between the processed and original signal. Raise Trim and watch the Guard shield. It flashes red when the limiter catches a peak.

**Load audio** decodes a file locally. The standard demo and plug-ins offer ±12 dB for Punch and Sustain. The [extended player](https://awkinnunen.github.io/audio-plugins/aallokko-detector.html?v=033) doubles that range to ±24 dB and displays it as a percentage. Both use the same detector.

## Set a band

Drag a numbered dot up or down for Threshold. Move the divider to change the crossover. Double-click empty space in the graph to split a band. Use **−** to merge the selected band with its neighbor. The headphones in the band isolate its full signal.

| Ratio | What you hear |
| --- | --- |
| Right of center, for example 4:1 | Compression above Threshold. |
| 1:1 | No compression or expansion. Makeup, Punch and Sustain remain available. |
| Left of center, for example 1:2 | Downward expansion. With a hard knee, a level 10 dB below Threshold drops another 10 dB, up to Range. |
| Fully left | Gate. Hyst. lowers the closing threshold, with a 25 ms hold before closing. |

In expander and gate modes, **Attack** opens and **Release** closes. Try **Range** at 12–18 dB to preserve a little room sound. In generic host controls, switch on Expand and set Ratio to 20 for Gate. Earlier Ratio automation retains the 1–20 scale.

**GR** shows gain reduction before Makeup and transient gain. In Dual Mono it shows the larger reduction. Read the number for deep cuts. The bar reaches full scale at 20 dB on MOD and in the browser, and at 24 dB on Linux.

![Expander with Range and the transfer curve](tests/results/0.3.2/expander.png)

## What changed in 0.3.2

**Guard** is a stereo-linked sample limiter. It starts on and catches peaks above 0 dBFS without lookahead. Both channels receive the same gain reduction. Release is 100 ms. Click the shield to bypass the limiter. Bypassing the whole plug-in passes the dry signal.

**Peak** (Peak Pre on Linux) holds the highest sample after Trim and before Guard. Click the reading to reset it. **Out** and the output spectrum show the signal after Guard. If Peak reads +6 dBFS, Guard can hold the output at 0 dBFS. Leave headroom for peaks between samples and for any downstream processing.

Drag the solid **Threshold** line down to compress more. Drag the dashed **Makeup** line up for boost or down for a cut, up to 30 dB either way. Double-click the dashed line to reset the band to 0 dB. **Trim** sets the level of the whole mix. The gain reduction bars fill from right to left. The transient meter shows how much Punch and Sustain add or take away.

On a MOD Dwarf at 48 kHz with 256-sample blocks and Guard on, Drum Focus used 7.65% of one core with the spectrum off and 12.02% with both traces. See the [measurements](TESTIT.md#guard-0-dbfs).

## Drum Focus

**Drum Focus** softens the lowest attacks and emphasizes the hits in the mid and high bands. The default uses Linked detection with the louder channel, crossovers at 160 Hz and 1.4 kHz, and +1.5 dB of trim. Turn down monitoring before playback. The full Funky Groove example peaked at −1.08 dBFS in the 48 kHz Linux LV2 test. Check the peak with your own input.

| Band | Threshold | Ratio | Attack | Release | Knee | Makeup | Punch | Sustain | Sensitivity | Length |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | −22 dB | 2.5:1 | 18 ms | 120 ms | 2 dB | +2 dB | −8.6 dB | +3.4 dB | 60% | 35% |
| Mid | −27 dB | 3:1 | 10 ms | 80 ms | 2 dB | +3.3 dB | +7.1 dB | −7.7 dB | 71% | 79% |
| High | −45.1 dB | 3.7:1 | 4 ms | 62 ms | 1.5 dB | +8.4 dB | +5.6 dB | −3.7 dB | 38% | 76% |

Select **Neutral** for unity gain. The earlier four-band preset is available as **Transient Only**.

**Sensitivity** lets quieter attacks through as you turn it up. **Length** determines how much of the sound following the attack counts as a transient. Listen with the headphones beside Punch and Sustain. Each band has its own pair. Double-click either knob for 50%. With both at 50%, the detector matches the original.

## What changed in 0.2.4

Switching a band **OFF** now lets its dynamics and transient processing rest after the fade. Crossovers stay active, and the detector can still separate attacks and tails for headphone monitoring. Editing an inactive band retains its settings.

With two active compressors and an inactive third band set to 20:1, the Dwarf build executed about **13.4% fewer ARM instructions** per stereo frame on a four-tone test than 0.2.3. The output samples matched. This is a QEMU instruction count for the plug-in. See the [test log](TESTIT.md) for measurements on hardware.

## Install

Get the files from the [release](https://github.com/awkinnunen/audio-plugins/releases/tag/aallokko-v0.3.3). Verify your download against SHA256SUMS.

- **MOD** — Save the board and turn down monitoring. Open [Install on MOD](https://awkinnunen.github.io/audio-plugins/#aallokko) and choose Aallokko, or upload the matching Dwarf, Duo or Duo-X archive through the MOD SDK. For an update, first open a board that does not use Aallokko. Refresh the browser after installation.
- **First Dwarf install from Linux** — Run the optional Python 3 `.pyz` with `--check` to check the embedded package, `--status` to inspect the connected unit, or `--install` for a new installation over USB. It will not replace an existing instance.
- **Linux x86-64** — Extract the complete LV2 ZIP into `~/.lv2/` or the VST3 ZIP into `~/.vst3/` and rescan your host. Both editors require Cairo and X11 or XWayland. The Linux tarball provides the same LV2 URI with the MOD panel only. Install one LV2 variant. [Desktop guide](desktop/README.md)
- **Offline** — Save Demo.html or Detector.html from the release and open it in a browser with AudioWorklet support.

Aallokko has two inputs and two outputs. For mono instruments feed both inputs. **Neutral** starts with three bands, unity gain and the spectrum off. Choose **In+Out** to compare traces. Supported sample rates are 44.1–96 kHz. The plug-in adds no lookahead latency.

## Build and compatibility

The LV2 URI is `urn:plugarikehitys:aallokko-dynamics-shaper`. LV2 8.2 preserves all 249 port indices and defaults from 0.3.2. The two optional ports are Guard (247) and Guard active (248). Hosts that leave Guard disconnected retain the unprotected output. Unconnected Sensitivity and Length inputs still use 50%. VST3 preserves all 201 original automation IDs and appends 12 Makeup cut switches and Guard. ZaMultiCompX2 Extended and Luode EQ remain separate plug-ins.

From this directory, set `CC_ARM` to your AArch64 GCC and `ZIG` to Zig 0.17.1. Use Python 3.9+, GNU tar, gzip, GCC and a Linux shell.

```sh
LV2_GLIBC=2.29 ./tools/build-mod-variants.sh
./desktop/build.sh
./preview/build.sh
```

The first command builds the Dwarf, Duo, Duo X and base Linux bundles and Dwarf installer. For just Dwarf and base Linux run `./build.sh`. The desktop build uses CMake and the dependencies listed in the [desktop guide](desktop/README.md). The full Source ZIP includes DPF and Pugl. In a checkout, CMake can fetch the pinned DPF revision. The MOD source tarball is a smaller build input for the [MOD recipe](docs/aallokko.mk).

Run `tests/check.sh` with the cross toolchain, QEMU, lv2info, the MOD metadata scanner, a browser with Playwright, Python with NumPy and SciPy, libsndfile and an LV2 bundle checker. The [release notes](docs/release.md) list the checks for this build.

[Credits](CREDITS.md) · [GPL-2.0-or-later](COPYING) · [LV2 notices](LV2-NOTICE.txt) · [Browser notices](preview/NOTICES.txt)
