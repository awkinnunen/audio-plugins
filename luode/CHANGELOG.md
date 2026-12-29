# Luode EQ changelog

## 0.9.4 · 29 December 2026 · LV2 16.12

Changes since [0.9.1](https://github.com/awkinnunen/audio-plugins/releases/tag/luode-eq-v0.9.1)

- Luode now calculates the input and output spectra on a background thread. If the display falls behind, it skips a frame while the audio keeps playing. The two traces cover the same samples.
- The high cut (low-pass filter) has a dedicated path for Mid or Side. Once a stereo filter settles, Luode processes the two channels together on ARM64 and x86-64. The ramps used when you turn a knob or switch routing are unchanged.
- The Linux editors keep the 241-point display. The offline demo runs its analyser in a Web Worker and uses WebAssembly SIMD when available.
- The MOD package includes the store metadata directly. All 324 LV2 ports, 204 input controls and four presets keep their previous assignments.

### Dwarf measurements

With six static bands and both cuts active, the median audio-thread time on a MOD Dwarf fell from **4.219% of one core in 0.9.2 to 3.647% in 0.9.4**. That is a 13.5% reduction in this test. The stereo high cut by itself took about the same time. The comparison uses the intermediate 0.9.2 build as its baseline.

| Filter setup | 0.9.2 | 0.9.3 | 0.9.4 |
|---|---:|---:|---:|
| Eight filters in stereo | 4.219% | 3.823% | 3.647% |
| Eight filters with high cut on Mid | 4.166% | 3.871% | 3.346% |
| Eight filters with high cut on Side | 4.231% | 3.929% | 3.347% |
| Seven filters without high cut | 3.516% | 3.198% | 3.042% |
| Stereo high cut alone | 1.992% | 1.967% | 2.003% |
| Bypass | 0.115% | 0.116% | 0.128% |

The high cut was set to 14 kHz with resonance at 1. The test used identical stereo noise, 384 warm-up blocks and 512 timed blocks per run, with meters, spectrum and dynamics off. Each value is the median of six run averages. The same eight-filter test measured x42 1.3 at 3.128%. Expect small differences between runs, especially for a single filter.

The figures are for one plug-in instance on a physical Dwarf at 48 kHz with 256-frame blocks. They measure time spent on the audio thread. Total pedalboard load and background work are separate measurements.

[Raw readings](docs/dwarf-0.9.4.csv) · [Downloads](https://github.com/awkinnunen/audio-plugins/releases/tag/luode-eq-v0.9.4) · [Try it online](https://awkinnunen.github.io/audio-plugins/#luode)
