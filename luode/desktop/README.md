# Building Luode EQ

## Linux x86-64

Use CMake 3.20 or newer, Make, GCC with C11 and C++17 support, Python 3.9 or newer, Git, pkg-config, unzip, binutils and development packages for Cairo, X11, Xext, Xcursor and Xrandr. Run these commands from the Luode source directory.

```sh
./desktop/build.sh
./desktop/test.sh
```

The complete release source includes DPF and Pugl in `dpf/`. A Git checkout will fetch the same pins on first build. You can point `DPF_DIR` at an existing checkout of [DPF](https://github.com/DISTRHO/DPF/tree/95ca137d46fae634b70e5d6f2c62ace6de6e9323) with [Pugl](https://github.com/DISTRHO/pugl/tree/47b8f6d6b004ff8d4025dffc91c4146d2132966a) at `dgl/src/pugl-upstream`. Both ZIPs appear in `dist/`. The LV2 bundle keeps the DSP and editor in separate libraries. The VST3 adapter uses the same C signal path and lock-free meter reads. Host automation uses the same 96 input definitions as LV2.

## MOD and browser

Run `CC_ARM=/path/to/aarch64-linux-gnu-gcc ./build.sh` with an ARM64 cross compiler for the Dwarf sysroot, the native C compiler and GNU tar. Use the MOD toolchain for the device. Run `ZIG=/path/to/zig ./preview/build.sh` with Zig 0.17.1 for the offline HTML demo. A browser with AudioWorklet support can open this file locally.

## Verification

The desktop check unpacks both ZIPs, resolves shared libraries, loads the LV2 binary, exercises automation, bypass, the analyser and its idle timeout, and draws the native editor at multiple sample rates. To repeat the plug-in checks in a DAW, load each format separately, enable In+Out, move a band and switch between Auto and Manual. Save the project, close it and reload it before comparing the settings and rendering.

The release was tested in REAPER 7.86 on Linux. Both editors opened and processed stereo audio. The tests covered 44.1, 48 and 96 kHz in the DSP harness. REAPER rendered a 48 kHz, 24-bit stereo test with a 397 Hz dynamic cut and a separate Side adjustment. The largest LV2 versus VST3 difference was one 24-bit sample step. The ARM64 tests ran under QEMU. The Linux tests did not involve listening through a physical pedalboard.
