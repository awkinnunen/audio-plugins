## Background spectrum and faster filter processing

- Luode now calculates the input and output spectra on a background thread. If the display falls behind, it skips a frame while the audio keeps playing. The two traces cover the same samples.
- The high cut (low-pass filter) has a dedicated path for Mid or Side. Once a stereo filter settles, Luode processes the two channels together on ARM64 and x86-64. The ramps used when you turn a knob or switch routing are unchanged.
- The Linux editors keep the 241-point display. The offline demo runs its analyser in a Web Worker and uses WebAssembly SIMD when available.
- The MOD package includes the store metadata directly. All 324 LV2 ports, 204 input controls and four presets keep their previous assignments.

With six static bands and both cuts active, the median audio-thread time on a MOD Dwarf fell from **4.219% of one core in 0.9.2 to 3.647% in 0.9.4**. That is a 13.5% reduction in this test. The stereo high cut by itself took about the same time. The comparison uses the intermediate 0.9.2 build as its baseline.

The figures are for one plug-in instance on a physical Dwarf at 48 kHz with 256-frame blocks. They measure time spent on the audio thread. Total pedalboard load and background work are separate measurements.

[Changelog and test conditions](https://github.com/awkinnunen/audio-plugins/blob/luode-eq-v0.9.4/luode/CHANGELOG.md) · [Play the demo and install on MOD](https://awkinnunen.github.io/audio-plugins/#luode) · [Source](https://github.com/awkinnunen/audio-plugins/tree/luode-eq-v0.9.4/luode)

## Choose your download

- **MOD Dwarf, Duo X or Duo** — Save your board, lower your monitoring level and use the matching device archive with the MOD SDK. The Dwarf Python installer is for a first installation from Linux. Refresh the browser after updating.
- **Linux x86-64** — Extract the complete LV2 bundle to `~/.lv2/` or VST3 bundle to `~/.vst3/` and rescan your host. Both ZIPs have a native editor for X11 or XWayland. The glibc minimum is 2.29 for LV2 and 2.34 for VST3.
- **Browser** — Open the Demo HTML file locally in a current browser. The demo includes the high-resolution display.
- **Source** — The full source ZIP includes DPF and Pugl. The MOD source tarball is for building the device packages. SHA256SUMS covers the downloads.

## Checks

The Dwarf archive matches the build tested on hardware. Dwarf, Duo X and Duo passed ARM emulation tests. REAPER 7.86 loaded both Linux formats and recalled the saved settings. The browser tests covered playback, switching sources and delayed display updates. Rebuilding the packaged sources reproduced the binaries and offline players byte for byte.
