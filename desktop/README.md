# Desktop plug-ins

This independent collection brings the MOD panels to native editors. Deusva is mono. Shimmizita Fast and ZaMultiCompX2 Extended are stereo. Octo Xros includes the original and the independent-channel ST edition. They keep the older Punk Xros filenames for project compatibility.

The adapters and native panels are Copyright © 2026 awkinnunen, distributed under GNU GPL version 3. See [COPYING](COPYING). Original projects, models and third-party libraries keep their original notices and licenses. No warranty. The complete sources for a release include the pinned external inputs identified in [vendor.py](tools/vendor.py).

[Deusva downloads](https://github.com/awkinnunen/Deusva/releases/tag/v1.1.0-ui.1) · [Deusva disclaimer and safety notice](Deusva-DISCLAIMER.txt)

Deusva 1.1.0 smooths the peak and band openings and keeps sharp leading edges. Release spans 10–500 ms. In VST3 and AU, the editor uses Release. Existing automation uses Release (legacy) with the original 40–500 ms mapping. The last control changed takes effect. LV2 keeps the original port in milliseconds.

To package just Deusva, build the Deusva_VST3 target plus Deusva_UI on Linux or Deusva_AU on macOS, then set DEUSVA_ONLY=1 when running desktop/tools/package.py and desktop/tests/check.py.

## ZaMultiCompX2 Extended crossovers

The centre strip spans 20 Hz to 14 kHz. Drag either handle to push the other, hold Shift for fine adjustment or double-click to return to the coloured marker. The defaults remain 160 Hz and 1,400 Hz. The LV2 ports remain 22 and 23.

Use **Low crossover** and **High crossover** for new VST3 and AU automation. The two **(legacy)** lanes preserve the original IDs and normalization for existing projects. Each handle follows whichever of its two lanes changed last. Avoid automating the same handle on both lanes at once.

[Version 1.0.2](https://github.com/awkinnunen/audio-plugins/releases/tag/desktop-2026-12-21-wave) includes the same crossover strip in the native editor and the bundled MOD panel. The engine is pinned to [ZaMultiCompX2 Extended 1.0.2](https://github.com/awkinnunen/ZaMultiCompX2-Extended/tree/v1.0.2-ui.1). When updating an existing checkout, move the old `desktop/vendor` directory aside and rerun `python desktop/tools/vendor.py` before configuring CMake.

## Build

Use Python 3.12, Git, CMake 3.22 or newer and a C++20 compiler. Fetch the exact source revisions from a clean checkout with `python desktop/tools/vendor.py` or use the complete source archive with these inputs already included. Run these commands from the repository root.

```sh
cmake -S desktop -B build/native -DCMAKE_BUILD_TYPE=Release
cmake --build build/native --config Release --parallel 2
```

See the [build workflow](../.github/workflows/desktop.yml) for Linux development packages, universal macOS builds and the Windows toolchain. Generated bundles are in the Release subdirectories inside build/native. No network access is needed during playback.

To build just this compressor, pass `--target Zam_VST3 Zam_UI` on Linux, `--target Zam_VST3 Zam_AU` on macOS or `--target Zam_VST3` on Windows to the build command. Set `ZAM_ONLY=1` when running `python desktop/tools/package.py` and `python desktop/tests/check.py`. The latter runs the extracted packages. The Linux editor tests use a private Xvfb display as shown in the workflow.
