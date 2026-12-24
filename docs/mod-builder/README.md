# Install on MOD

In the [catalog’s MOD view](https://awkinnunen.github.io/audio-plugins/#mod-install), each plug-in has an install link below **Download**. The bass synth suite has separate buttons for JT and Helm.

Save your pedalboard and turn down the volume. Connect your Dwarf, Duo or Duo X by USB, open a link below and select **Install** in MOD Cloud Builder. Allow local network access if your browser asks. If the device is missing, check that its web interface opens over USB and see [MOD’s browser and firmware requirements](https://github.com/mod-audio/mod-cloud-builder#browser-requirements).

For **Helm Bass Synth Suite**, install both JT and Helm. JT tracks one bass note at a time and sends pitch, envelope, trigger and synth fade over CV. See the [suite's wiring guide](https://github.com/awkinnunen/Helm-Bass-Synth-Suite#connect-the-plug-ins).

## Community builds

The builds below date from 22–24 December 2026. For Octo Xros, use the mono build in the table. Each recipe contains the complete build instructions and any changes to the linked source. The LV2 column gives the plug-in metadata version used by MOD.

| Open in MOD Cloud Builder | LV2 | Source archive | Build recipe |
| --- | --- | --- | --- |
| [Double Tracker](https://builder.mod.audio/install/ccugiioz) | 2.0 | [0.2.1 meter update](https://github.com/awkinnunen/Double-Tracker/archive/9f89161e133227164f343c839628e574278d54f5.tar.gz) | [double-tracker.mk](double-tracker.mk) |
| [Luode EQ](https://builder.mod.audio/install/3m1l72od) | 14.0 | [0.8.0](https://github.com/awkinnunen/audio-plugins/releases/download/luode-eq-v0.8.0/Luode-EQ-0.8.0-MOD-source.tar.gz) | [luode-eq.mk](luode-eq.mk) |
| [Overglint](https://builder.mod.audio/install/cyjxyr_i) | 6.0 | [1.2.1 meter update](https://github.com/awkinnunen/Overglint/archive/693bbc18d63d9de5b54dcaa7994ec91ae7607cf5.tar.gz) | [overglint.mk](overglint.mk) |
| [Deusva](https://builder.mod.audio/install/ntzrrdi2) | 2.4 | [v1.1.0-ui.1](https://github.com/awkinnunen/Deusva/archive/5f9cfafbf4aee329d0ed42243f3669539a8f9c57.tar.gz) | [deusva.mk](deusva.mk) |
| [Octo Xros (mono)](https://builder.mod.audio/install/1yf08nyk) | 0.6 | [octo-v1.0.0-ui.2 with dependencies](https://github.com/awkinnunen/PunkXros_LSTM/releases/download/octo-v1.0.0-ui.2/OctoXros-source.tar.gz) | [octo-xros.mk](octo-xros.mk) |
| [Shimmizita Fast](https://builder.mod.audio/install/mvt0m8c_) | 2.0 | [dwarf-fast-2026-12-21](https://github.com/awkinnunen/Shimmizita-Fast/archive/b9459b4b893828de044119cf473671c887f0a25a.tar.gz) | [shimmizita-fast.mk](shimmizita-fast.mk) |
| [ZaMultiCompX2 Extended](https://builder.mod.audio/install/pcbtsimk) | 2.2 | [v1.0.2-ui.1 with DPF](https://github.com/awkinnunen/ZaMultiCompX2-Extended/releases/download/v1.0.2-ui.1/ZaMultiCompX2-Extended-1.0.2-source.tar.gz) | [zamulticompx2-extended.mk](zamulticompx2-extended.mk) |
| [JT Bass MIDI CV](https://builder.mod.audio/install/2i1o6eb9) | 0.14 | [v1.0.0-ui.1](https://github.com/awkinnunen/Helm-Bass-Synth-Suite/archive/48861df74ee9384562d8807dd93322ee034c6bbf.tar.gz) | [jt-bass-cv.mk](jt-bass-cv.mk) |
| [Helm Synth for bass](https://builder.mod.audio/install/7pr7_j2z) | 0.18 | [v1.0.0-ui.1](https://github.com/awkinnunen/Helm-Bass-Synth-Suite/archive/48861df74ee9384562d8807dd93322ee034c6bbf.tar.gz) | [helm-bass.mk](helm-bass.mk) |

## Rebuilding and compatibility

To rebuild one plug-in, download its raw `.mk` file with the filename shown above and use the [Buildroot package option in MOD Cloud Builder](https://builder.mod.audio/buildroot). The recipe fetches its own source. A new build needs a new share link. The updates preserve existing LV2 identifiers and port indices. Deusva retains the original `Usva.lv2` bundle name.

- Luode EQ 0.8.0 starts with five bands and supports up to twelve. It keeps all 196 existing LV2 ports and adds 126 optional ports. We tested the three MOD Builder packages under emulation. The [Dwarf CPU measurements](https://awkinnunen.github.io/audio-plugins/luode-cpu.html) used the GitHub Dwarf package on the device.
- Double Tracker and Overglint append two optional Atom ports for meter data. Hidden panels stop requesting display updates. Audio processing and the detectors it needs stay active.
- Double Tracker, JT and Helm include MOD metadata updates and a complete Default preset. Helm also corrects the host tempo port annotation, initializes the trigger state and releases shared constants on unload. The patches are embedded in the three recipes. The [Dwarf suite installer](https://github.com/awkinnunen/Helm-Bass-Synth-Suite/releases/tag/v1.0.0-mod.1) contains the same JT and Helm Dwarf packages. The two recipes in the table use the original wave logo source with those patches.
- Deusva, Luode EQ, Overglint, Shimmizita Fast and ZaMultiCompX2 Extended keep the LV2 versions and resources from the corresponding GitHub downloads. The MOD toolchains produce separate binaries for each target. ZaMultiCompX2 Extended uses the release archive with the pinned DISTRHO Plugin Framework.
- Octo Xros uses its NEON implementation on Dwarf and Duo X and its Eigen implementation on Duo. The stereo edition is for desktop hosts.
- All 27 packages were fetched back from the share links and checked for the target architecture and matching resources. Audio tests ran on the Dwarf binaries under ARM64 emulation, including 48 Helm sounds and three JT-to-Helm snapshots. These builds have yet to be tested on physical devices.

The recipes follow their respective plug-in licenses. Octo Xros uses the MIT license. Its archive includes the licenses for RTNeural, Eigen, JSON and the LV2 headers. Double Tracker uses GPL-3.0-only. Overglint, Deusva, Helm and JT use GPL-3.0-or-later. Luode EQ, Shimmizita Fast and ZaMultiCompX2 Extended use GPL-2.0-or-later. The included headers, frameworks and factory sounds retain their own licenses and credits. See each source archive and the [catalog credits](https://awkinnunen.github.io/audio-plugins/credits.html).
