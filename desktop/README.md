# Desktop plug-ins

This independent collection brings the MOD panels to native editors. Deusva is mono. Shimmizita Fast and ZaMultiCompX2 Extended are stereo. Octo Xros includes the original and the independent-channel ST edition. They keep the older Punk Xros filenames for project compatibility.

The adapters and native panels are Copyright © 2026 awkinnunen, distributed under GNU GPL version 3. See [COPYING](COPYING). Original projects, models and third-party libraries keep their original notices and licenses. No warranty. The complete sources for a release include the pinned external inputs identified in [vendor.py](tools/vendor.py).

## Build

Use Python 3.12, Git, CMake 3.22 or newer and a C++20 compiler. Fetch the exact source revisions from a clean checkout with `python desktop/tools/vendor.py` or use the complete source archive with these inputs already included. Run these commands from the repository root.

```sh
cmake -S desktop -B build/native -DCMAKE_BUILD_TYPE=Release
cmake --build build/native --config Release --parallel 2
```

See the [build workflow](../.github/workflows/desktop.yml) for Linux development packages, universal macOS builds and the Windows toolchain. Generated bundles are in the Release subdirectories inside build/native. No network access is needed during playback.
