# Aallokko Dynamics Shaper 0.3.0

A stereo multiband processor for MOD Dwarf, Duo, Duo X and Linux. Split the signal into 1–12 bands. Each band can compress peaks, expand quiet passages or gate a tail. Punch and Sustain let you shape the start and decay of a sound independently.

[Try it in your browser](https://awkinnunen.github.io/audio-plugins/#aallokko) · [Download 0.3.0](https://github.com/awkinnunen/audio-plugins/releases/tag/aallokko-v0.3.0) · [Suomenkielinen ohje](README.fi.md)

![Aallokko with three frequency bands and the selected band's controls](lv2/modgui/screenshot.png)

## Start with a drum loop

1. Open the [player](https://awkinnunen.github.io/audio-plugins/aallokko.html?v=030), lower Monitor and press Play. **Drum Focus** is already selected. Click the lowest band.
2. Raise **Punch** for more attack. Turn **Sustain** down to shorten the kick. Use the headphone buttons beside the two controls to hear each part. Press the active button again to return to the mix.
3. Select **Δ** to hear the difference between the processed and original signal. Check Peak when boosting a band. The plug-in has no output limiter.

**Load audio** decodes a file locally. The standard demo and plug-ins offer ±12 dB for Punch and Sustain. The [extended player](https://awkinnunen.github.io/audio-plugins/aallokko-detector.html?v=030) doubles that range to ±24 dB and displays it as a percentage. Both use the same detector.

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

![Expander with Range and the transfer curve](tests/results/0.3.0/expander.png)

## What changed in 0.3.0

**Drum Focus** is the new default across the browser, MOD and Linux. It uses three bands, crossovers at 160 Hz and 1.4 kHz, Linked detection with the louder channel, and +2.8 dB of trim. Turn down monitoring before playback. For a flat start, select **Neutral**. The previous four-band Drum Focus is now **Transient Only**.

| Band | Threshold | Ratio | Attack | Release | Knee | Makeup | Punch | Sustain |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | −22 dB | 2.5:1 | 18 ms | 120 ms | 2 dB | +2 dB | −7.3 dB | +3.6 dB |
| Mid | −27 dB | 3:1 | 10 ms | 80 ms | 2 dB | +3.3 dB | +4 dB | −5.8 dB |
| High | −45.1 dB | 3.7:1 | 4 ms | 62 ms | 1.5 dB | +8.4 dB | −2.1 dB | 0 dB |

**Sensitivity** lets quieter attacks through as you turn it up. **Length** determines how much of the sound following the attack counts as a transient. Listen with the headphones beside Punch and Sustain. Each band has its own pair. Double-click either knob for 50%. With both at 50%, the detector matches the original. In the browser, use **50 / 50** to compare without losing your settings.

## What changed in 0.2.4

Switching a band **OFF** now lets its dynamics and transient processing rest after the fade. Crossovers stay active, and the detector can still separate attacks and tails for headphone monitoring. Editing an inactive band retains its settings.

With two active compressors and an inactive third band set to 20:1, the Dwarf build executed about **13.4% fewer ARM instructions** per stereo frame on a four-tone test than 0.2.3. The output samples matched. This is a QEMU instruction count for the plug-in. Hardware CPU figures in the [test log](TESTIT.md) refer to earlier versions.

## Install

Get the files from the [release](https://github.com/awkinnunen/audio-plugins/releases/tag/aallokko-v0.3.0). Verify your download against SHA256SUMS.

- **MOD** — Save the board and turn down monitoring. Open [Install on MOD](https://awkinnunen.github.io/audio-plugins/#aallokko) and choose Aallokko, or upload the matching Dwarf, Duo or Duo-X archive through the MOD SDK. For an update, first open a board that does not use Aallokko. Refresh the browser after installation.
- **First Dwarf install from Linux** — Run the optional Python 3 `.pyz` with `--check` to check the embedded package, `--status` to inspect the connected unit, or `--install` for a new installation over USB. It will not replace an existing instance.
- **Linux x86-64** — Extract the complete LV2 ZIP into `~/.lv2/` or the VST3 ZIP into `~/.vst3/` and rescan your host. Both editors require Cairo and X11 or XWayland. The Linux tarball provides the same LV2 URI with the MOD panel only. Install one LV2 variant. [Desktop guide](desktop/README.md)
- **Offline** — Save Demo.html or Detector.html from the release and open it in a browser with AudioWorklet support.

Aallokko has two inputs and two outputs. For mono instruments feed both inputs. **Neutral** starts with three bands, unity gain and the spectrum off. Choose **In+Out** to compare traces. Supported sample rates are 44.1–96 kHz. The plug-in adds no lookahead latency.

## Build and compatibility

The LV2 URI is `urn:plugarikehitys:aallokko-dynamics-shaper`. LV2 6.0 preserves the original 223 port indices and appends 24 optional controls for Sensitivity and Length. Unconnected controls default to 50%. Existing VST3 automation IDs are unchanged. ZaMultiCompX2 Extended and Luode EQ remain separate plug-ins.

From this directory, set `CC_ARM` to your AArch64 GCC and `ZIG` to Zig 0.17.1. Use Python 3.9+, GNU tar, gzip, GCC and a Linux shell.

```sh
./tools/build-mod-variants.sh
./desktop/build.sh
./preview/build.sh
```

The first command builds the Dwarf, Duo, Duo X and base Linux bundles and Dwarf installer. For just Dwarf and base Linux run `./build.sh`. The desktop build uses CMake and the dependencies listed in the [desktop guide](desktop/README.md). The full Source ZIP includes DPF and Pugl. In a checkout, CMake can fetch the pinned DPF revision. The MOD source tarball is a smaller build input for the [MOD recipe](docs/aallokko.mk).

Run `tests/check.sh` with the cross toolchain, QEMU, lv2info, the MOD metadata scanner, a browser with Playwright, Python with NumPy and SciPy, libsndfile and an LV2 bundle checker. The [release notes](docs/release.md) list the checks for this build.

[Credits](CREDITS.md) · [GPL-2.0-or-later](COPYING) · [LV2 notices](LV2-NOTICE.txt) · [Browser notices](preview/NOTICES.txt)
