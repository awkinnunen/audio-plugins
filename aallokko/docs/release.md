## Background spectrum and stereo crossover update

- A background thread now calculates the input and output spectra. Both traces use the same samples. If the display falls behind, it can skip a frame without holding up audio.
- On Dwarf and Duo X, the crossover loads both channels directly into an ARM64 vector register. The Linux plug-ins use SSE2 for stereo processing. The browser players use WebAssembly SIMD when available and include a fallback.
- The Dwarf first-install tool also recognises devices reporting the USB name MOD Dwarf.
- All 249 LV2 ports and six presets are unchanged. Drum Focus still opens with Guard enabled. Threshold, Makeup, Punch, Sustain and Guard keep their previous behaviour.

On a MOD Dwarf with the spectrum off, the 12-band test went from **9.30% to 9.09% of one core**. The three-band test went from 3.07% to 3.05%. The output samples matched. These small differences measure the crossover change in a controlled test.

The figures are for one plug-in instance on a physical Dwarf at 48 kHz with 256-frame blocks. They measure time spent on the audio thread. Total pedalboard load and background work are separate measurements.

[Changelog and test conditions](https://github.com/awkinnunen/audio-plugins/blob/aallokko-v0.3.3/aallokko/CHANGELOG.md) · [Play the demo and install on MOD](https://awkinnunen.github.io/audio-plugins/#aallokko) · [Source](https://github.com/awkinnunen/audio-plugins/tree/aallokko-v0.3.3/aallokko)

## Choose your download

- **MOD Dwarf, Duo X or Duo** — Save your board, lower your monitoring level and use the matching device archive with the MOD SDK. The Dwarf Python installer is for a first installation from Linux. Refresh the browser after updating.
- **Linux x86-64** — Extract the complete LV2 bundle to `~/.lv2/` or VST3 bundle to `~/.vst3/` and rescan your host. Both ZIPs have a native editor for X11 or XWayland. The glibc minimum is 2.29 for LV2 and 2.34 for VST3.
- **Browser** — Open the Demo HTML file locally in a current browser. The additional Detector demo extends Punch and Sustain to ±24 dB.
- **Source** — The full source ZIP includes DPF and Pugl. The MOD source tarball is for building the device packages. SHA256SUMS covers the downloads.

## Checks

The Dwarf archive matches the build tested on hardware. Dwarf, Duo X and Duo passed ARM emulation tests. REAPER 7.86 loaded both Linux formats and recalled the saved settings. The browser tests covered playback, switching sources and delayed display updates. Rebuilding the packaged sources reproduced the binaries and offline players byte for byte.
