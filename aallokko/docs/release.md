# Aallokko Dynamics Shaper 0.3.2

Shape attacks and tails across 1–12 stereo bands. Turn Ratio right to compress, center it at 1:1 for independent transient shaping, or turn left for downward expansion and a gate. Use the headphone buttons to hear a band, attacks, tails or the difference signal.

[Try Aallokko and install on MOD](https://awkinnunen.github.io/audio-plugins/#aallokko) · [Controls and build instructions](https://github.com/awkinnunen/audio-plugins/tree/aallokko-v0.3.2/aallokko)

## New in 0.3.2

**Guard** catches stereo sample peaks at 0 dBFS without lookahead. It starts on and flashes red when limiting. Click the shield to bypass it. Peak shows the level before Guard. Out and the output spectrum show what leaves the limiter. Allow extra headroom for intersample peaks.

**Threshold and Makeup** now have separate handles in each band. Drag the solid line down to lower Threshold. Move the dashed line up or down for up to 30 dB of boost or cut. Double-click it to return to 0 dB. The smaller Trim knob on the bottom row controls the whole mix. Gain reduction reads from right to left and the transient meter shows boosts and cuts.

**Drum Focus** retains its three bands, 160 Hz and 1.4 kHz crossovers, and +1.5 dB Trim. With Guard on it used **7.65%** of one Dwarf core with the spectrum off and **12.02%** with both traces. These are medians of six runs at 48 kHz with 256-sample blocks, measured outside JACK.

**Updating** preserves the LV2 URI, all 247 existing port indices and their defaults. LV2 8.0 adds two optional Guard ports. VST3 preserves the original 201 control IDs. Check levels in older sessions that previously ran above 0 dBFS. Turn off Guard if you need that headroom.

## Choose a download

- **MOD Dwarf, Duo or Duo X** — Save your board, lower monitoring and load the matching device archive through the MOD SDK, or use Install on MOD in the catalog. The optional Dwarf Python installer supports first installs from Linux.
- **Linux x86-64** — Use the LV2 or VST3 ZIP for the native editor. Extract the entire bundle to `~/.lv2/` or `~/.vst3/`. The Linux tarball is a separate LV2 option for MOD-panel hosts. Use one LV2 variant.
- **Offline browser** — The Demo file matches the standard controls. Detector is the extended ±24 dB player with percentage controls. Both include local playback and file loading.
- **Source** — The Source ZIP includes DPF and Pugl. The MOD source archive is for the build recipe. Check the files against SHA256SUMS.

## Tests

The Dwarf installer bundle was tested on a physical MOD Dwarf. A +6.02 dBFS input in the unity-gain test produced a 0 dBFS output at 44.1, 48 and 96 kHz. All three MOD bundles passed the same tests under QEMU. REAPER 7.86 on Linux reproduced the 0.3.1 LV2 and VST3 test projects sample for sample. The standard and extended browser players passed playback and meter tests.

The DSP and user interface are distributed under GPL-2.0-or-later.
