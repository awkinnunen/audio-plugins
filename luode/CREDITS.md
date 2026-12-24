# Luode EQ

Luode EQ is an independent modification of [fil4.lv2 v0.8.13](https://github.com/x42/fil4.lv2/tree/885edf4d4c8da3f1414462ec7b5fc1c2da0f3ac1) by Fons Adriaensen and Robin Gareus. The upstream tag, name and URI remain unchanged in the original project.

- Copyright 2004–2009 Fons Adriaensen. Copyright 2008, 2013, 2015–2016 Robin Gareus. See the notices in vendor/fil4.
- Modification date 2026-12-23. The transfer functions in src/filters.h and gui/response.js are adapted from fil4's filters.h, iir.h, hip.h, lop.h, uris.h and lv2.c. Luode uses six freely targeted bands, a normalized lattice, a separate detector path, per-band dynamics, Mid/Side routing, an optional FFT, new parameter smoothing, a new LV2 interface and a new MOD panel. The upstream headers in vendor/fil4 are unchanged and used for verification.
- Luode EQ 0.3.0 adds an original automatic dynamics controller with three time scales in src/automatic.h, per-band sensitivity, detector meters, and a switch to the prior manual controller.
- Luode EQ 0.4.0 adds a 20 Hz to 20 kHz editor and an original multirate spectrum analyser. The main and bass FFTs use a shared plan and scheduled, bounded work in src/spectrum.h.
- Luode EQ 0.4.1 optimizes stable static bands in short blocks, skips idle sections, and reduces repeated stereo routing and level conversions.
- Luode EQ 0.5.0 adds visibility-controlled spectra via LV2 Atom and Patch, grouped FFT processing, NEON decimation on ARM64 and reuse of identical frames.
- Luode EQ 0.9.0 (2026-12-24) adds the centred Tilt response, signed low/high dynamics, multi-resolution desktop analysis, monotone curve interpolation, pitch labels and dual level meters.
- Luode EQ and the x42 filter code are free software under the GNU General Public License, version 2 or (at your option) any later version. See COPYING. Distributed without any warranty, including merchantability or fitness for a particular purpose.
- The LV2 Core, Atom and URID headers are covered by lv2/LV2-NOTICE.txt. The wave mark comes from the Plugarikehitys workspace (Aaltologo-H). The installer and test scaffolding are adapted from the local Bass Filter EQ project.

No other plug-in binaries, code or graphics were used. Luode EQ is unaffiliated with the original plugin authors.

The separate browser preview includes the CC0 1.0 Baby Blue bass riff from Bass Filter EQ, assembled from [Karoryfer Black and Blue Basses](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses/tree/6e7d674cdb41be7a54dbccb15472401ad01099b9). A quiet delayed component adds stereo width for testing. The preview uses Zig 0.17.1's wasm32-wasi C runtime. See preview/NOTICES.txt. These assets and runtime are only used by the standalone demo.
