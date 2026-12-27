# Browser demos

[Helm Bass Web](https://awkinnunen.github.io/audio-plugins/helm.html) uses the [standalone release and source](https://github.com/awkinnunen/Helm-Bass-Synth-Suite/releases/tag/v1.2.1). The catalog embeds the unmodified public HTML. Its bank includes the eight sounds revised for 1.2.1. Open a file within Helm to try a recording locally. The player runs its own JT-to-Helm processing chain and keeps its audio separate from the shared track selector.

[Aallokko Dynamics Shaper](https://awkinnunen.github.io/audio-plugins/#aallokko) starts with Drum Focus. Each band has Sensitivity and Length controls. Guard starts on and limits sample peaks to 0 dBFS. Peak shows the level before limiting. Out and the output spectrum follow Guard. The [extended player](https://awkinnunen.github.io/audio-plugins/aallokko-detector.html?v=032) offers ±24 dB of Punch and Sustain with a percentage scale. Both players are built by [the Aallokko preview script](../aallokko/preview/build.sh).

[Overglint](https://awkinnunen.github.io/audio-plugins/#overglint) · [ZaMultiCompX2 Extended](https://awkinnunen.github.io/audio-plugins/#zam) · [Deusva](https://awkinnunen.github.io/audio-plugins/#deusva) · [Double Tracker](https://awkinnunen.github.io/audio-plugins/#double-tracker) · [Shimmizita Fast](https://awkinnunen.github.io/audio-plugins/#fast)

Choose a recording in any of the seven interactive plug-ins, including Luode EQ and both Aallokko players. Each menu offers the same eight source recordings. The Dry / FX player is reserved for the three Helm Bass Synth Suite comparisons. The panel's own recording comes first. The other tracks load on demand. [Recording credits](https://awkinnunen.github.io/audio-plugins/credits.html?v=5#recordings)

After regenerating the demos in `docs`, run `python3 -B web/recordings.py` from the repository root. It exports the existing Funky Groove and stereo bass recordings, then connects the site copies of Aallokko and Luode to `docs/recordings.js`. The offline releases retain their embedded recordings. Run `node web/test-recordings.cjs` with Playwright and a Chromium-compatible browser to check the menus and playback.

On Double Tracker, Overglint, Deusva, ZaMultiCompX2 and Shimmizita Fast, **Upload** makes one local file available in all five menus on the catalog page. Choose its name in another menu to compare effects. A new file replaces the previous one. Click **×** to remove it everywhere. Closing or reloading the page discards the selection. The recording and file name stay in memory in your browser. The standalone HTML files can also open local audio. The shared MP3 library is available when served over HTTP or HTTPS.

Playback starts with **Play**. The first five minutes of a longer file are available immediately after the browser reads its metadata. Seeking is confined to this section. The source file stays intact. The browser decodes WAV, MP3, FLAC, Ogg, Opus, M4A, AAC and AIFF according to platform support. For best compatibility try PCM WAV. Stereo players retain both channels. Double Tracker and Deusva use the average of the two channels.

Each page embeds its original 48 kHz loop, panel and WebAssembly module. The original loop runs in a Web Worker with crossfades at the current position. Local files and other recordings use a media element and a 48 kHz AudioWorklet. The processor keeps its state between blocks and bounds the copy into each channel to 1,024 samples. The file picker checks the extension and container signature before the browser reads metadata. Media parsing is delegated to the browser. The worklet accepts decoded PCM only, checks finite values and limits output peaks. The worklet and the media element both enforce the five-minute limit.

Only one player runs at a time. Reset restores the demo controls and profile. Stereo players offer a mono check. On Deusva the boosted noise loop is available only with its original recording. On other sources, press Learn while two seconds of background noise are playing. No microphone or hardware pedalboard is needed.

## Catalog statistics

[The counter](../docs/stats.js) runs only on the published catalog. It sends a visit to [GoatCounter](https://www.goatcounter.com/help/pixel) once the page is visible. Each of these actions counts once per item per page load.

| Event prefix | Action |
| --- | --- |
| `listen-` | Start a Dry / FX comparison. |
| `try-` | Start an interactive player with any source. |
| `upload-` | Play a local recording through that plug-in. Selecting a file or sharing it with another panel does not count until playback starts there. |
| `interest-` | Open the plug-in’s download dialog. |
| `download-` | Click a package link, identified by plug-in, platform and format. |
| `builder-` | Open a MOD Cloud Builder link below Download or inside the download dialog. Both routes share one event per plug-in. JT and Helm count separately. Installation takes place on MOD’s site and is outside the scope of these statistics. |

A first play with a local recording counts as both a trial and local playback. The frame sends an event with no payload. The counter gets the plug-in ID from the catalog. Recipes and source links are excluded. A click does not confirm a completed download.

For a [preview without analytics](https://awkinnunen.github.io/audio-plugins/?preview=1), use `?preview=1` on the catalog URL. This skips visits and events for that page load without saving a browser preference.

The referrer is limited to the external domain. For a shared link such as `?utm_campaign=plugins&utm_source=mod-forum#overglint`, the catalog passes only those two campaign labels. Use up to 40 ASCII letters, digits, hyphens or underscores, starting with a letter. Local previews, embedded catalogs, standalone players and browsers signalling Global Privacy Control or Do Not Track skip the counter. See [Privacy](../docs/credits.html#privacy).

## Sources and settings

| Demo | Engine | Listening example |
| --- | --- | --- |
| Overglint | [1.2.1](https://github.com/awkinnunen/Overglint/tree/1fecc317cc09173d175d5de0bcd46996e0b8d29a) | 9 s of Josh Woodward’s Swansong with the settings from the catalog session. |
| ZaMultiCompX2 Extended | [1.0.2](https://github.com/awkinnunen/ZaMultiCompX2-Extended/tree/be512bbcc2253572758ad54ebac137e0647db68e) | 5 s of bass on both channels. Choose Swansong for the shared 9 s stereo excerpt. The interactive starting preset enables three bands in Linked mode. |
| Shimmizita Fast | [Fast](https://github.com/awkinnunen/Shimmizita-Fast/tree/cfab447c367d2dacd8ae9d3ba5aa0ea09f3b7823) | 12 s bass arpeggio with Mix at 21.5%, Pitch shift at 0 st and Pitch mix at 0%. |
| Deusva | [1.1.0](https://github.com/awkinnunen/Deusva/tree/5f9cfafbf4aee329d0ed42243f3669539a8f9c57) | Original bass performance. The stored LV2 profile, nine levels and hum mask, is restored at initial load and Reset. |
| Double Tracker | [0.3.0](https://github.com/awkinnunen/Double-Tracker/tree/v0.3.0) | Tight Pick guitar and Bright Pick bass. The browser starts at 280 Hz and 8 kHz / 100%. Reset restores these demo settings. Installed plug-ins use 200 Hz and 5.5 kHz / 75%. New take changes the seed. |

The browser host runs Shimmizita Fast, Overglint and Deusva through their LV2 descriptors. For ZaMultiCompX2, the build extracts the upstream DSP class without DPF in the same manner as the desktop adapter. The browser reuses the MOD editor scripts. The host provides the port, control and meter updates. Compatibility tests use the Shimmizita Fast, Overglint and Deusva Linux LV2 release binaries and a separate Linux LV2 build of the ZaMultiCompX2 processor with DPF.

### Shimmizita Fast reverb

[Open the player](https://awkinnunen.github.io/audio-plugins/fast.html) and choose **Upload** to use a recording of your own. Drag a dial vertically or use the arrow keys. Hold Shift for finer steps. Double-click or press Home to restore one dial. **Active** switches between the original and the reverb. To try the pitch effect, set Pitch shift to +5 st and Pitch mix to 35%. Reset restores the unshifted preset.

The player uses the LV2 2.2 panel from the pinned Dwarf archive with browser controls and the original C++ delay network. The build removes the allocation exception handler for WebAssembly. Both renderers use the LV2 port order from the bundle. The built-in bass part is identical on both inputs and stored once. A 620 ms fade ends the reverb tail before the loop repeats. Local stereo files retain separate left and right channels. Seeking within a local file clears the reverb, mutes 25 ms of potentially buffered input and fades in for 5 ms.

### ZaMultiCompX2 crossover strip

Red controls Low/Mid and blue controls Mid/High. Both handles span 20 Hz to 14 kHz on a logarithmic scale. The triangles mark 160 Hz and 1,400 Hz. Solo a band and drag a handle or click the rail. Hold Shift to fine-tune, or use the arrow keys or wheel. Double-click a handle to return it to its triangle. Reset restores both splits and the rest of the demo controls.

Moving one handle into the other pushes it ahead by a factor of 4/3. Moving back leaves the other handle in place. At an end stop the handles can share a frequency and stack vertically. The browser adapts the label density and hit areas to the size of the rail. The LV2 symbols remain `xover1` and `xover2`, in hertz. The 1.0.2 downloads have the same crossover strip.

### Deusva noise profile

Deusva uses a mono sum of a stereo pedalboard return with the reducer bypassed. Other effects are audible. The stored profile was learned at the input to the pedalboard. The return has different background noise. Match input applies −18 dB to the signal before the effect and compensates at playback. Switching it off sends the original recording level into Deusva. Release spans 10–500 ms and defaults to 120 ms in the plug-in. The demo settings are Reduction 18 dB, Sensitivity +3 dB, Release 40 ms and Hum off. The dials return to these settings on double-click or Home. The saved floor is −68.33 dBFS.

Learn processes two seconds of background from a separate pause of the same take. The input gain at the time of learning is retained for that profile. Switching controls or changing the input level later leaves the learned profile intact. Noise loop isolates the 2.95 s pause at the end of the riff in a separate buffer before applying 32 dB of extra listening gain. Listen monitors the material removed by the plug-in.

## Local build

Run the commands below from the root of this repository on Linux. Each player in `docs` embeds its default recording and demo settings. The original ZaMultiCompX2 stereo test uses a five-second edited excerpt of [Swansong by Josh Woodward](../docs/credits.html#recordings) ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)). The build reads it from `web/fixtures/swansong-5.wav` for regression tests only. On a clean build the script reads these from the HTML. Once extracted, `build/web/<name>/material.json` takes precedence. There is no need for the full recording or a pedalboard backup.

- Clone [Overglint](https://github.com/awkinnunen/Overglint), [Deusva](https://github.com/awkinnunen/Deusva) and [Shimmizita Fast](https://github.com/awkinnunen/Shimmizita-Fast) next to this repository. For Double Tracker, set `TRACKER_ROOT` to a local clone of [Double Tracker](https://github.com/awkinnunen/Double-Tracker) containing the v0.3.0 revision. The build reads the commits linked above with `git show`.
- Place [Overglint’s LV2 archive](https://github.com/awkinnunen/Overglint/releases/download/v1.2.1-ui.3/Overglint-1.2.1-Linux-x86_64-LV2.tar.gz) in `../Overglint/downloads/`. Place [Shimmizita Fast’s LV2 archive](https://github.com/awkinnunen/audio-plugins/releases/download/desktop-2026-12-21-wave/ShimmizitaFast-Linux-LV2.zip) and [Deusva’s LV2 archive](https://github.com/awkinnunen/Deusva/releases/download/v1.1.0-ui.1/Deusva-Linux-LV2.zip) in `build/packages/`. These are the Linux reference binaries for the tests.
- The first command prepares the pinned ZaMultiCompX2 and DPF sources. The build compiles a temporary LV2 reference and extracts the same DSP class for WebAssembly.
- Set `WASI_ROOT` to an LLVM 22 installation with Clang, LLD, the WASI sysroot, libc++ headers and compiler runtime. The default is `../double-tracker/dwarf/build/wasm-sdk/usr`. You will also need Python 3.12+, Git, GNU Make, a C++17 compiler, Node.js and the browsers used in the tests.

```sh
PYTHONPATH=desktop/tools python3 -B -c "from vendor import inputs, get; [get(item) for item in inputs if item[0] in ('zam','zam/dpf')]"
python3 -B web/build.py
python3 -B web/tracker.py
node web/check-dsp.mjs
node web/check-live.mjs
node web/check-stats.mjs
AUDIO_TEST=1 WIDTHS="1280 390" python3 -B web/test.py index
WIDTHS='1440 1024 390 320' python3 -B web/test.py
BROWSER=brave-browser WIDTHS='1440 390' python3 -B web/test.py
python3 -m http.server --directory docs --bind 127.0.0.1
```

Use `python3 -B web/build.py --pages` to update the shell after an initial compilation. The catalog serves all seven interactive plug-ins on the same scrolling page. The shared recording menus and Helm comparisons require HTTP. Individual HTML players also work directly from disk. The Double Tracker page uses the shared streaming adapter with the panel and embedded loop renderer from [Double Tracker](https://github.com/awkinnunen/Double-Tracker/tree/v0.3.0/web).

## Verification

38 DSP cases at 48 kHz and 256 frames per block cover both takes for ZaMultiCompX2, detector modes, solo, crossover changes, Overglint routing, Shimmizita Fast pitch and modulation paths, and Deusva profile restore, 10 ms Release, learning and Listen. Repeated renders must match exactly. The largest sample difference against Linux LV2 was 8.94 × 10⁻⁸ for ZaMultiCompX2. Overglint and Deusva matched exactly, including their control outputs. Shimmizita Fast matched exactly at the default settings. The largest sample difference with pitch shifting enabled was 9.31 × 10⁻¹⁰. The largest ZaMultiCompX2 meter difference was 0.000183 dB. The 22 ZaMultiCompX2 cases include coincident handles at both ends, both splits above or below the old 1,400 Hz boundary, reversed automation and the previous 160/1,800 Hz preset. Both original demo renders matched their saved audio and meter hashes at that preset.

Firefox and Brave tests use temporary profiles and muted outputs. They compare the initial worker data to the verified WebAssembly renders, check playback, bypass, the controls, mono routing, calibration, Reset, mobile layout and interaction with the catalog. Firefox returns the dry samples exactly. In Brave the readback showed a small common gain factor, so its readback test also checks the residual after fitting one constant gain. Both browsers must pass the same exact worker hash. The catalog test checks the vertical order, the Double Tracker ratio at both ends and the centre, and the handoff between interactive demos and MP3 playback.

The upload tests share a synthetic 301-second WAV across all five players, check audible PCM before the muted output, seek to the cutoff and remove the file. The streaming test compares each processor against its stock loop. Shimmizita Fast also runs with 128-frame blocks and asymmetric stereo input. Browser playback does not measure Dwarf CPU load. Always check final performance on target hardware. See [credits and licenses](../docs/credits.html) for the plug-ins, music and toolchain notices.
