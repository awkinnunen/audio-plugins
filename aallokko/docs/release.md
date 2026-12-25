# Aallokko Dynamics Shaper 0.3.1

Shape attacks and tails across 1–12 stereo bands. Turn Ratio right to compress, center it at 1:1 for independent transient shaping, or turn left for downward expansion and a gate. Use the headphone buttons to hear a band, attacks, tails or the difference signal.

[Try Aallokko and install on MOD](https://awkinnunen.github.io/audio-plugins/#aallokko) · [Controls and build instructions](https://github.com/awkinnunen/audio-plugins/tree/aallokko-v0.3.1/aallokko)

**Drum Focus** now has a different attack shape in each band. It softens the initial low hit and brings out the mid and high attacks. The crossovers stay at 160 Hz and 1.4 kHz. With Trim at +1.5 dB, the Funky Groove example peaked at −1.08 dBFS in the Linux LV2 test at 48 kHz.

| Band | Punch | Sustain | Sensitivity | Length |
| --- | ---: | ---: | ---: | ---: |
| Low | −8.6 dB | +3.4 dB | 60% | 35% |
| Mid | +7.1 dB | −7.7 dB | 71% | 79% |
| High | +5.6 dB | −3.7 dB | 38% | 76% |

Try the headphones beside Punch. Press **50 / 50** in the browser to compare the selected band with the original detector.

LV2 6.2 keeps all 247 port indices from 0.3.0. The other five presets retain their settings. Unconnected detector inputs still use 50%. Check levels on sessions that depend on unspecified defaults.

## Choose a download

- **MOD Dwarf, Duo or Duo X** — Save your board, lower monitoring and load the matching device archive through the MOD SDK, or use Install on MOD in the catalog. The optional Dwarf Python installer supports first installs from Linux.
- **Linux x86-64** — Use the LV2 or VST3 ZIP for the native editor. Extract the entire bundle to `~/.lv2/` or `~/.vst3/`. The Linux tarball is a separate LV2 option for MOD-panel hosts. Use one LV2 variant.
- **Offline browser** — The Demo file matches the standard controls. Detector is the extended ±24 dB player with percentage controls. Both include local playback and file loading.
- **Source** — The Source ZIP includes DPF and Pugl. The MOD source archive is for the build recipe. Check the files against SHA256SUMS.

## Tests

Linux LV2 and VST3 ran in REAPER 7.86 and recalled Sensitivity at 83% and Length at 31%. Test projects saved in 0.3.0 rendered identical 24-bit samples in 0.3.1. ARM packages passed LV2 signal tests for Dwarf, Duo and Duo X in QEMU. The OFF tests cover 44.1, 48 and 96 kHz, all three stereo modes, rapid switching and headphone monitoring. The MOD editor and both browser players were exercised on Linux. No physical-device listening test was performed for 0.3.1.

The DSP and user interface are distributed under GPL-2.0-or-later.
