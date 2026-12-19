# Browser demos

[Overglint](https://awkinnunen.github.io/audio-plugins/#overglint) · [ZaMultiCompX2 Extended](https://awkinnunen.github.io/audio-plugins/#zam) · [Deusva](https://awkinnunen.github.io/audio-plugins/#deusva) · [Double Tracker](https://awkinnunen.github.io/audio-plugins/#double-tracker)

Each HTML player includes a 48 kHz recording, panel and WebAssembly module. Open the file directly or try it in the catalog. Press Play to start. Changes render the loop in a Web Worker and crossfade at the current position. Only the newest pending edit is queued. A click on a second player stops the first. Reset restores the demo settings and profile. Stereo players offer a mono check. No microphone, hardware pedalboard or remote DSP service is involved.

## Sources and settings

| Demo | Engine | Listening example |
| --- | --- | --- |
| Overglint | [1.2.1](https://github.com/awkinnunen/Overglint/tree/91bfa8a981ecd7a65d34507576fb0623042026cb) | 9 s of Josh Woodward’s Swansong with the settings from the catalog session. |
| ZaMultiCompX2 Extended | [1.0.0](https://github.com/awkinnunen/ZaMultiCompX2-Extended/tree/c6efa95ec9f98179a5ae74b7e3923f82372c716a) with the crossover preview | 5 s of bass on both channels or a 5 s stereo Swansong excerpt. The interactive starting preset enables three bands in Linked mode. |
| Deusva | [1.0.0](https://github.com/awkinnunen/Deusva/tree/6843626cad7c3e96aafad40af55404df12391308) | Original bass performance. The stored LV2 profile, nine levels and hum mask, is restored at initial load and Reset. |
| Double Tracker | [0.2.0](https://github.com/awkinnunen/Double-Tracker/tree/v0.2.0) with the updated Mix display | Bright Pick. The Mix readout shows original first and double second. The stored value 45 appears as 55:45. |

The browser host runs the C plug-ins through their LV2 descriptors. For ZaMultiCompX2, the build extracts the upstream DSP class without DPF in the same manner as the desktop adapter. The browser reuses the MOD editor scripts. The host provides the port, control and meter updates. Compatibility tests use the Overglint and Deusva Linux LV2 release binaries and a separate Linux LV2 build of the ZaMultiCompX2 preview with DPF.

### ZaMultiCompX2 crossover preview

Red controls Low/Mid and blue controls Mid/High. Both handles span 20 Hz to 14 kHz on a logarithmic scale. The triangles mark 160 Hz and 1,400 Hz. Solo a band and drag a handle or click the rail. Hold Shift to fine-tune, or use the arrow keys or wheel. Double-click a handle to return it to its triangle. Reset restores both splits and the rest of the demo controls.

Moving one handle into the other pushes it ahead by a factor of 4/3. Moving back leaves the other handle in place. At an end stop the handles can share a frequency and stack vertically. The browser adapts the label density and hit areas to the size of the rail. The LV2 symbols remain `xover1` and `xover2`, in hertz. The published 1.0.0 downloads retain the original ranges and separate controls.

### Deusva noise profile

Deusva uses a mono sum of a stereo pedalboard return with the reducer bypassed. Other effects are audible. The stored profile was learned at the input to the pedalboard. The return has different background noise. Match input applies −18 dB to the signal before the effect and compensates at playback. Switching it off sends the original recording level into Deusva. The default controls are Reduction 18 dB, Sensitivity +3 dB, Release 40 ms and Hum off. The dials return to these settings on double-click or Home. The saved floor is −68.33 dBFS.

Learn processes two seconds of background from a separate pause of the same take. The input gain at the time of learning is retained for that profile. Switching controls or changing the input level later leaves the learned profile intact. Noise loop isolates the 2.95 s pause at the end of the riff in a separate buffer before applying 32 dB of extra listening gain. Listen monitors the material removed by the plug-in. The Dry / FX pair uses the same matched signal and saved profile as the initial interactive demo.

## Local build

Run the commands below from the root of this repository on Linux. Each player in `docs` embeds the audio and demo settings used to build it. On a clean build the script reads these from the HTML. Once extracted, `build/web/<name>/material.json` takes precedence. There is no need for the full recording or a pedalboard backup.

- Clone [Overglint](https://github.com/awkinnunen/Overglint) and [Deusva](https://github.com/awkinnunen/Deusva) next to this repository. The build reads the commits linked above with `git show`.
- Place [Overglint’s LV2 archive](https://github.com/awkinnunen/Overglint/releases/download/v1.2.1/Overglint-1.2.1-Linux-x86_64-LV2.tar.gz) in `../Overglint/downloads/` and [Deusva’s LV2 archive](https://github.com/awkinnunen/audio-plugins/releases/download/desktop-2026-12-18/Deusva-Linux-LV2.zip) in `build/packages/`. These are the Linux reference binaries for the tests.
- The first command prepares the pinned ZaMultiCompX2 and DPF sources. The build applies the [crossover DSP patch](zam-crossover.patch) and [MOD panel patch](zam-panel.patch) to a temporary copy. It builds an LV2 reference and extracts the same DSP class for WebAssembly.
- Set `WASI_ROOT` to an LLVM 22 installation with Clang, LLD, the WASI sysroot, libc++ headers and compiler runtime. The default is `../double-tracker/dwarf/build/wasm-sdk/usr`. You will also need Python 3.12+, Git, GNU Make, a C++17 compiler, Node.js and the browsers used in the tests.

```sh
PYTHONPATH=desktop/tools python3 -B -c "from vendor import inputs, get; [get(item) for item in inputs if item[0] in ('zam','zam/dpf')]"
python3 -B web/build.py
node web/check-dsp.mjs
WIDTHS='1440 1024 390 320' python3 -B web/test.py
BROWSER=brave-browser WIDTHS='1440 390' python3 -B web/test.py
python3 -m http.server --directory docs --bind 127.0.0.1
```

Use `python3 -B web/build.py --pages` to update the shell after an initial compilation. The catalog serves all four interactive players on the same scrolling page. Its MP3 comparisons require HTTP. Individual HTML players also work directly from disk. The Double Tracker page in `docs` contains the unminified display code and the embedded renderer from [Double Tracker](https://github.com/awkinnunen/Double-Tracker/tree/v0.2.0/web).

## Verification

32 DSP cases at 48 kHz and 256 frames per block cover both takes for ZaMultiCompX2, detector modes, solo, crossover changes, Overglint routing and Deusva profile restore, learning and Listen. Repeated renders must match exactly. The largest sample difference against Linux LV2 was 8.94 × 10⁻⁸ for ZaMultiCompX2. Overglint and Deusva matched exactly, including their control outputs. The largest ZaMultiCompX2 meter difference was 0.000183 dB. The 22 ZaMultiCompX2 cases include coincident handles at both ends, both splits above or below the old 1,400 Hz boundary, reversed automation and the previous 160/1,800 Hz preset. Both original demo renders matched their saved audio and meter hashes at that preset.

Firefox and Brave tests use temporary profiles and muted outputs. They compare the initial worker data to the verified WebAssembly renders, check playback, bypass, the controls, mono routing, calibration, Reset, mobile layout and interaction with the catalog. Firefox returns the dry samples exactly. In Brave the readback showed a small common gain factor, so its readback test also checks the residual after fitting one constant gain. Both browsers must pass the same exact worker hash. The catalog test checks the vertical order, the Double Tracker ratio at both ends and the centre, and the handoff between interactive demos and MP3 playback.

These loop renders cannot reproduce continuous parameter automation, live input or Dwarf CPU load. Always check final performance on target hardware. See [credits and licenses](../docs/credits.html) for the plug-ins, music and toolchain notices.
