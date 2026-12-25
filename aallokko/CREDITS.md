# Aallokko Dynamics Shaper

A standalone derivative, modified 2026-12-25. The plugin, MOD panel and tools are distributed under the GNU General Public License, version 2 or (at your option) any later version. See COPYING. Distributed without any warranty, including merchantability or fitness for a particular purpose.

- The complementary split and gain reduction in src/engine.h are based on [ZaMultiCompX2](https://github.com/zamaudio/zam-plugins/tree/7ebdb5ac6b89a1a27637617701965b86d453f2e8/plugins/ZaMultiCompX2), copyright © 2014 Damien Zammit, and ZaMultiCompX2 Extended 1.0.2 by [awkinnunen](https://github.com/awkinnunen). Aallokko adds a variable number of bands, selectable stable slots, separate transient envelopes, complementary headphone monitoring, parameter smoothing, topology crossfades, its own LV2 interface and a shared browser and MOD editor.
- The FFTs, spectrum transport, scope drawing, LV2 headers and parts of the browser demo, installer and tests are adapted from the local Luode EQ 0.9.1 and Bass Filter EQ projects. The wave mark is from the Plugarikehitys workspace (Aaltologo-H). See LV2-NOTICE.txt for LV2 Core, Atom and URID terms.
- Only the browser preview includes the CC0 1.0 Baby Blue bass riff from Bass Filter EQ assembled from [Karoryfer Black and Blue Basses](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses/tree/6e7d674cdb41be7a54dbccb15472401ad01099b9) with a quiet delayed component for stereo tests. It uses Zig 0.17.1's wasm32-wasi C runtime. See preview/NOTICES.txt.

Aallokko is independent of the original plugin authors. The 0.2.1 engine reuses settled coefficients and paired double-precision ARM64 operations for stereo crossovers. The 0.2.1 preview separates live spectrum analysis from audio processing. The optional browser experiment adds variable detector sensitivity and timing.

The separate browser preview also includes [Funky Groove by code_box](https://freesound.org/people/code_box/sounds/566952/), released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The MOD and Linux LV2 bundles contain no audio.
