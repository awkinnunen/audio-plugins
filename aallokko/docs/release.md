# Aallokko Dynamics Shaper 0.2.4

Shape attacks and tails across 1–12 stereo bands. Turn Ratio right to compress, center it at 1:1 for independent transient shaping, or turn left for downward expansion and a gate. Use the headphone buttons to hear a band, attacks, tails or the difference signal.

[Try Aallokko and install on MOD](https://awkinnunen.github.io/audio-plugins/#aallokko) · [Controls and build instructions](https://github.com/awkinnunen/audio-plugins/tree/aallokko-v0.2.4/aallokko)

**Band OFF** now skips dynamics and transient gain after the fade. Crossovers stay active. Transient and sustain monitoring can still wake the detector. The OFF control saved 13.4% of this plug-in’s ARM instructions in one three-band test with an inactive 20:1 compressor. Output samples matched 0.2.3. This was measured in emulation.

## Choose a download

- **MOD Dwarf, Duo or Duo X** — Save your board, lower monitoring and load the matching device archive through the MOD SDK, or use Install on MOD in the catalog. The optional Dwarf Python installer supports first installs from Linux.
- **Linux x86-64** — Use the LV2 or VST3 ZIP for the native editor. Extract the entire bundle to `~/.lv2/` or `~/.vst3/`. The Linux tarball is a separate LV2 option for MOD-panel hosts. Use one LV2 variant.
- **Offline browser** — The Demo file matches the standard controls. Detector is an experiment with additional transient settings. Both include local playback and file loading.
- **Source** — The Source ZIP includes DPF and Pugl. The MOD source archive is for the build recipe. Check the files against SHA256SUMS.

## Tests

Linux LV2 and VST3 ran in REAPER 7.86 and recalled the test project setting. ARM packages passed LV2 signal tests for Dwarf, Duo and Duo X in QEMU. The OFF tests cover 44.1, 48 and 96 kHz, all three stereo modes, rapid switching and headphone monitoring. The MOD editor and both browser players were exercised on Linux. No physical-device listening test was performed for 0.2.4.

LV2 4.0 retains the 0.2.3 URI and all 223 ports. The DSP and user interface are distributed under GPL-2.0-or-later.
