# Building Luode EQ

## Linux x86-64

Use CMake 3.20 or newer, Make, GCC with C11 and C++17 support, Python 3.9 or newer, Git, pkg-config, unzip, binutils and development packages for Cairo, X11, Xext, Xcursor and Xrandr. Run these commands from the Luode source directory.

```sh
./desktop/build.sh
./desktop/test.sh
```

The complete release source includes DPF and Pugl in `dpf/`. A Git checkout will fetch the same pins on first build. You can point `DPF_DIR` at an existing checkout of [DPF](https://github.com/DISTRHO/DPF/tree/95ca137d46fae634b70e5d6f2c62ace6de6e9323) with [Pugl](https://github.com/DISTRHO/pugl/tree/47b8f6d6b004ff8d4025dffc91c4146d2132966a) at `dgl/src/pugl-upstream`. Both ZIPs appear in `dist/`. The LV2 bundle keeps the DSP and editor in separate libraries. The VST3 adapter uses the same C signal path and lock-free meter reads. Host automation uses the same 204 input definitions as LV2.

Set `LV2_GLIBC=2.29` and `ZIG=/path/to/zig` to link the LV2 DSP against the Linux release baseline. The packaged builds use GCC 11 and Zig 0.17.1. The native UI and VST3 use the C++ toolchain. The spectrum worker starts during instantiation. If a host cannot start a thread, spectrum analysis falls back to the synchronous implementation.

## MOD and browser

Run `CC_ARM=/path/to/aarch64-linux-gnu-gcc ./build.sh` with an ARM64 cross compiler for the Dwarf sysroot, the native C compiler and GNU tar. Use the MOD toolchain for the device. Run `ZIG=/path/to/zig ./preview/build.sh` with Zig 0.17.1 for the offline HTML demo. A browser with AudioWorklet support can open this file locally.

## Verification

The 0.9.1 desktop tests resize the same editor between portrait, wide, HiDPI and default layouts. They check frequency and gain under the pointer, band creation, tabs, scrolling, shape selection and the preset menu. The Linux LV2 and MOD packages both use minor 16, micro 2.

The 0.9.0 tests cover three overlapping FFT windows at 44.1, 48 and 96 kHz, small LV2 Atom buffers, silent input, display wake-up and unchanged audio with the analyser enabled. At 48 kHz the analyser publishes 241 points per trace every 1,024 samples. The LV2 editor can also use the 31 legacy meter values if a host does not forward the high-resolution frame. The VST3 editor reads completed frames from a triple buffer.

The [Linux host checks](../measurements/spectrum-0.9.0-dev/Tarkistus.md) cover both editors in REAPER 7.86 and compare the rendered samples. Shape has four values in this build. Check old VST3 automation lanes that have stored normalized shape values.

The 0.7.1 LV2 build was tested in REAPER 7.86 on Linux. The editor displayed the input and output spectra during playback. Band 3 Speed was set to 100% and restored after reopening the project. REAPER rendered stereo audio at 48 kHz and 24 bits. The [timing tests](../tests/speed.py) cover a 160 Hz low shelf, a fading note and a second note played 18 dB more quietly. The Linux and emulated ARM64 tests use the same signals.

The desktop check unpacks both ZIPs, resolves shared libraries, loads the LV2 binary, exercises automation, bypass, the analyser and its idle timeout, and draws the native editor at multiple sample rates. To repeat the plug-in checks in a DAW, load each format separately, enable In+Out, move a band and switch between Auto and Manual. Save the project, close it and reload it before comparing the settings and rendering.

The 0.7.0 build was tested in REAPER 7.86 on Linux. Both formats restored Speed after a project reload and chose 50% when opening the 0.6.0 test projects. Both editors opened and processed stereo audio. The tests covered 44.1, 48 and 96 kHz in the DSP harness. REAPER rendered the Mid focus, clean sides preset at 48 kHz and 24 bits after dragging Speed on band 3 to approximately 85%. Both formats produced identical samples. The ARM64 tests ran under QEMU. The Linux tests did not involve listening through a physical pedalboard.
