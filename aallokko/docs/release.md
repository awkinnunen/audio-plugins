# Aallokko Dynamics Shaper 0.3.0

Shape attacks and tails across 1–12 stereo bands. Turn Ratio right to compress, center it at 1:1 for independent transient shaping, or turn left for downward expansion and a gate. Use the headphone buttons to hear a band, attacks, tails or the difference signal.

[Try Aallokko and install on MOD](https://awkinnunen.github.io/audio-plugins/#aallokko) · [Controls and build instructions](https://github.com/awkinnunen/audio-plugins/tree/aallokko-v0.3.0/aallokko)

**Drum Focus** now loads by default on MOD, Linux and in the browser. The three bands cross at 160 Hz and 1.4 kHz. Trim is +2.8 dB. Select **Neutral** for unity gain, or **Transient Only** for the earlier four-band Drum Focus.

**Sensitivity and Length** are now available on every band in all formats. Start at 50% on each to match the original detector. Raise Sensitivity to pick up softer attacks, then adjust Length while listening through the headphones beside Punch. The new preset matched the same settings in 0.2.4 sample for sample across the full demo loop on Linux.

LV2 6.0 keeps all 223 existing indices and adds 24 optional detector inputs. The prior five factory sounds are still available. Existing projects that save their controls can restore the old settings. Check the levels of sessions that rely on unspecified defaults.

## Choose a download

- **MOD Dwarf, Duo or Duo X** — Save your board, lower monitoring and load the matching device archive through the MOD SDK, or use Install on MOD in the catalog. The optional Dwarf Python installer supports first installs from Linux.
- **Linux x86-64** — Use the LV2 or VST3 ZIP for the native editor. Extract the entire bundle to `~/.lv2/` or `~/.vst3/`. The Linux tarball is a separate LV2 option for MOD-panel hosts. Use one LV2 variant.
- **Offline browser** — The Demo file matches the standard controls. Detector is the extended ±24 dB player with percentage controls. Both include local playback and file loading.
- **Source** — The Source ZIP includes DPF and Pugl. The MOD source archive is for the build recipe. Check the files against SHA256SUMS.

## Tests

Linux LV2 and VST3 ran in REAPER 7.86 and recalled Sensitivity at 83% and Length at 31%. Test projects saved in 0.2.4 rendered identical 24-bit samples in 0.3.0. ARM packages passed LV2 signal tests for Dwarf, Duo and Duo X in QEMU. The OFF tests cover 44.1, 48 and 96 kHz, all three stereo modes, rapid switching and headphone monitoring. The MOD editor and both browser players were exercised on Linux. No physical-device listening test was performed for 0.3.0.

The DSP and user interface are distributed under GPL-2.0-or-later.
