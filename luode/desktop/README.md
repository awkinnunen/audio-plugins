# Building Luode EQ

## Linux x86-64

Use CMake 3.20 or newer, Make, GCC with C11 and C++17 support, Python 3.9 or newer, Git, pkg-config, unzip, binutils and development packages for Cairo, X11, Xext, Xcursor and Xrandr. Run these commands from the Luode source directory.

```sh
./desktop/build.sh
./desktop/test.sh
```

The complete release source includes DPF and Pugl in `dpf/`. A Git checkout will fetch the same pins on first build. You can point `DPF_DIR` at an existing checkout of [DPF](https://github.com/DISTRHO/DPF/tree/95ca137d46fae634b70e5d6f2c62ace6de6e9323) with [Pugl](https://github.com/DISTRHO/pugl/tree/47b8f6d6b004ff8d4025dffc91c4146d2132966a) at `dgl/src/pugl-upstream`. Both ZIPs appear in `dist/`. The LV2 bundle keeps the DSP and editor in separate libraries. The VST3 adapter uses the same C signal path and lock-free meter reads. Host automation uses the same 204 input definitions as LV2.

## MOD and browser

Run `CC_ARM=/path/to/aarch64-linux-gnu-gcc ./build.sh` with an ARM64 cross compiler for the Dwarf sysroot, the native C compiler and GNU tar. Use the MOD toolchain for the device. Run `ZIG=/path/to/zig ./preview/build.sh` with Zig 0.17.1 for the offline HTML demo. A browser with AudioWorklet support can open this file locally.

Run `ZIG=/path/to/zig CC_ARM=/path/to/aarch64-linux-gcc ./tools/build-mod-variants.sh` to also build the Duo and Duo X bundles. Use Zig 0.17.1 and the same AArch64 cross compiler as for Dwarf.

## Verification

The 0.9.1 [panel test](panel-test.cpp) checks pointer coordinates in tall, wide, small and HiDPI layouts. In REAPER, resize both editors while playing, move a node across the expanded graph and restore the original size. The [MOD test](../tests/gui.cjs) checks two simultaneous instances, cable sockets, host zoom, drag, Escape and the expand button. [Browser checks](../tests/preview.cjs) cover the standalone editor and audio processing.

The [analyser test](detail-test.c) checks overlapping FFT windows at 44.1, 48 and 96 kHz, small Atom buffers, silent input, display wake-up and identical audio with analysis switched on and off. At 48 kHz the analyser publishes 241 points per trace every 1,024 samples. The LV2 editor can use the 31 legacy meter values when a host forwards those controls without the high-resolution frame. The VST3 editor reads completed frames from a triple buffer. Check older VST3 automation lanes that select shelf types using normalized values. Shape now has four positions.

The desktop check unpacks both ZIPs, resolves shared libraries, loads the LV2 binary, exercises automation, bypass, the analyser and its idle timeout, and draws the native editor at multiple sample rates. To repeat the plug-in checks in a DAW, load each format separately, enable In+Out, move a band and switch between Auto and Manual. Save the project, close it and reload it before comparing the settings and rendering.

REAPER 7.86 opened both 0.9.1 editors in an isolated Linux environment. The test added bands up to twelve, changed band 12 Speed and gain, removed band 2 and reopened saved projects. Both formats recovered the settings and rendered identical 24-bit samples at 48 kHz. The [DSP test](../tests/bands.py) exercises all twelve automatic detectors and checks neutral slots and Mid/Side isolation.

To run the timing tests, install NumPy and run these commands from the Luode source directory after building the Linux plug-ins.

```sh
cc -std=c11 -O2 -Iinclude tests/host.c -ldl -lm -o build/host
python3 -B tests/speed.py build/desktop/luode.so
python3 -B tests/bands.py build/desktop/luode.so
python3 -B tests/tilt.py build/desktop/luode.so
```
