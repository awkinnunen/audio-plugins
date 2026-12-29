# Aallokko Dynamics Shaper changelog

## 0.3.3 · 29 December 2026 · LV2 8.2

Changes since [0.3.2](https://github.com/awkinnunen/audio-plugins/releases/tag/aallokko-v0.3.2)

- A background thread now calculates the input and output spectra. Both traces use the same samples. If the display falls behind, it can skip a frame without holding up audio.
- On Dwarf and Duo X, the crossover loads both channels directly into an ARM64 vector register. The Linux plug-ins use SSE2 for stereo processing. The browser players use WebAssembly SIMD when available and include a fallback.
- The Dwarf first-install tool also recognises devices reporting the USB name MOD Dwarf.
- All 249 LV2 ports and six presets are unchanged. Drum Focus still opens with Guard enabled. Threshold, Makeup, Punch, Sustain and Guard keep their previous behaviour.

### Dwarf measurements

On a MOD Dwarf with the spectrum off, the 12-band test went from **9.30% to 9.09% of one core**. The three-band test went from 3.07% to 3.05%. The output samples matched. These small differences measure the crossover change in a controlled test.

| Bands | Reference | Updated crossover |
|---|---:|---:|
| 3 | 3.07% | 3.05% |
| 12 | 9.30% | 9.09% |

Six rounds per band count used a repeating stereo test signal, 64 warm-up blocks and 420 timed blocks. Each value is the median of the run averages. The CSV identifies the reference as build 0, the intermediate build as 1 and the final build as 2. The spectrum was off. This is a separate test from the older Drum Focus preset measurements.

The figures are for one plug-in instance on a physical Dwarf at 48 kHz with 256-frame blocks. They measure time spent on the audio thread. Total pedalboard load and background work are separate measurements.

[Raw readings](docs/dwarf-0.3.3.csv) · [Downloads](https://github.com/awkinnunen/audio-plugins/releases/tag/aallokko-v0.3.3) · [Try it online](https://awkinnunen.github.io/audio-plugins/#aallokko)
