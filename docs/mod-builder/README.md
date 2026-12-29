# Install on MOD

In the [catalog’s MOD view](https://awkinnunen.github.io/audio-plugins/#mod-install), each plug-in has an install link below **Download**. The bass synth suite has separate buttons for JT and Helm.

Save your pedalboard and turn down the volume. Connect your Dwarf, Duo or Duo X by USB, open a link below and select **Install** in MOD Cloud Builder. Allow local network access if your browser asks. If the device is missing, check that its web interface opens over USB and see [MOD’s browser and firmware requirements](https://github.com/mod-audio/mod-cloud-builder#browser-requirements).

For the [Helm Bass Synth Suite](https://awkinnunen.github.io/audio-plugins/#helm), install Helm alone to play from MIDI or install both JT and Helm for bass control. JT tracks one bass note at a time and sends pitch, envelope, trigger and synth fade over CV. See the [suite's wiring guide](https://github.com/awkinnunen/Helm-Bass-Synth-Suite#connect-the-plug-ins).

## Community builds

The builds below date from 22–27 December 2026. For Octo Xros, use the mono build in the table. Each recipe contains the complete build instructions and any changes to the linked source. The LV2 column gives the plug-in metadata version used by MOD.

| Open in MOD Cloud Builder | LV2 | Source archive | Build recipe |
| --- | --- | --- | --- |
| [Double Tracker](https://builder.mod.audio/install/wxpz9rcq) | 2.6 | [0.3.0](https://github.com/awkinnunen/Double-Tracker/archive/0865caf8d33d1a00ddca4b30336caab79b1bcbf3.tar.gz) | [double-tracker.mk](double-tracker.mk) |
| [Aallokko Dynamics Shaper](https://builder.mod.audio/install/dtqfoh03) | 8.2 | [0.3.3](https://github.com/awkinnunen/audio-plugins/releases/download/aallokko-v0.3.3/Aallokko-Dynamics-Shaper-0.3.3-MOD-source.tar.gz) | [aallokko.mk](aallokko.mk) |
| [Luode EQ](https://builder.mod.audio/install/svko2d_0) | 16.12 | [0.9.4](https://github.com/awkinnunen/audio-plugins/releases/download/luode-eq-v0.9.4/Luode-EQ-0.9.4-MOD-source.tar.gz) | [luode-eq.mk](luode-eq.mk) |
| [Overglint](https://builder.mod.audio/install/l8408k7d) | 6.4 | [1.2.1 MOD save fix](https://github.com/awkinnunen/Overglint/archive/18ef439477c0e2e283157a5a29aa342557cb1ad0.tar.gz) | [overglint.mk](overglint.mk) |
| [Deusva](https://builder.mod.audio/install/thu4ux5x) | 2.6 | [v1.1.0-ui.1](https://github.com/awkinnunen/Deusva/archive/5f9cfafbf4aee329d0ed42243f3669539a8f9c57.tar.gz) | [deusva.mk](deusva.mk) |
| [Octo Xros (mono)](https://builder.mod.audio/install/1yf08nyk) | 0.6 | [octo-v1.0.0-ui.2 with dependencies](https://github.com/awkinnunen/PunkXros_LSTM/releases/download/octo-v1.0.0-ui.2/OctoXros-source.tar.gz) | [octo-xros.mk](octo-xros.mk) |
| [Shimmizita Fast](https://builder.mod.audio/install/z5qbr3sl) | 2.2 | [dwarf-fast-2026-12-26](https://github.com/awkinnunen/Shimmizita-Fast/archive/cfab447c367d2dacd8ae9d3ba5aa0ea09f3b7823.tar.gz) | [shimmizita-fast.mk](shimmizita-fast.mk) |
| [JT Bass MIDI CV](https://builder.mod.audio/install/4x3c0nji) | 2.4 | [v1.2.1](https://github.com/awkinnunen/Helm-Bass-Synth-Suite/archive/refs/tags/v1.2.1.tar.gz) | [jt-bass-cv.mk](jt-bass-cv.mk) |
| [Helm Bass](https://builder.mod.audio/install/u72mahvq) | 4.2 | [v1.2.1](https://github.com/awkinnunen/Helm-Bass-Synth-Suite/archive/refs/tags/v1.2.1.tar.gz) | [helm-bass.mk](helm-bass.mk) |
| [ZaMultiCompX2 Extended](https://builder.mod.audio/install/pcbtsimk) | 2.2 | [v1.0.2-ui.1 with DPF](https://github.com/awkinnunen/ZaMultiCompX2-Extended/releases/download/v1.0.2-ui.1/ZaMultiCompX2-Extended-1.0.2-source.tar.gz) | [zamulticompx2-extended.mk](zamulticompx2-extended.mk) |

## Rebuilding and compatibility

To rebuild one plug-in, download its raw `.mk` file with the filename shown above and use the [Buildroot package option in MOD Cloud Builder](https://builder.mod.audio/buildroot). The recipe fetches its own source. A new build needs a new share link. The updates preserve existing LV2 identifiers and port indices. Deusva retains the original `Usva.lv2` bundle name.

[Helm Bass Synth Suite 1.2.1](https://github.com/awkinnunen/Helm-Bass-Synth-Suite/releases/tag/v1.2.1) updates eight of the 48 factory sounds. Three use Waveform, four use Harmonic and Glass Pluck loads JT Live with Morph off. After loading Round Bass or Glass Pluck from a keyboard, select **Input → MIDI**. Connect the audio path and all four CV cables for JT Live. Turn on Crossfade in JT for independent fades, or leave it off for Morph. [Try the web player](https://awkinnunen.github.io/audio-plugins/helm.html).

Double Tracker 0.3.0 (LV2 2.6) gives each new instance an independent seed. Bass Mono defaults to 200 Hz. HF Fix now fades the high-frequency double. Older settings can sound different. The recipe pins the tested plug-in source for Dwarf, Duo X and Duo. The release tag also updates the macOS build runner.

On 29 December, [Luode EQ 0.9.4](../../luode/CHANGELOG.md) and [Aallokko 0.3.3](../../aallokko/CHANGELOG.md) moved spectrum analysis to a background thread. Both recipes enable it on Dwarf, Duo X and Duo. The new Luode source includes the store metadata. The downloaded Cloud Builder packages matched the release metadata and panels, and all six passed ARM emulation tests. The two build toolchains produce different DSP binaries.

The 25 December metadata update covered [Aallokko](https://awkinnunen.github.io/audio-plugins/#aallokko), [Luode EQ](https://awkinnunen.github.io/audio-plugins/#luode), [Deusva](https://awkinnunen.github.io/audio-plugins/#deusva), [Overglint](https://awkinnunen.github.io/audio-plugins/#overglint), [Double Tracker](https://awkinnunen.github.io/audio-plugins/#double-tracker), and [JT and Helm](https://awkinnunen.github.io/audio-plugins/#helm). Use the install links above for the new LV2 descriptions and homepages. Older standalone archives retain their original metadata.

The 21 packages from that metadata update were downloaded and checked on 25 December. For each device the DSP binary is byte-for-byte identical to the previous Cloud Builder version. Only Turtle metadata files changed.

- Overglint, Double Tracker and Luode EQ retain the Starless 19 fix for saving pedalboards. Their live display frames are read-only.
- Aallokko Dynamics Shaper 0.3.3 opens with Drum Focus and Guard enabled. The shield flashes when a peak reaches the 0 dBFS limit. The two optional Guard ports follow all 247 existing ports. The Dwarf, Duo X and Duo packages passed signal and limiter tests in QEMU.
- In Luode EQ 0.9.4, select **⛶** next to the power switch for a larger editor. Press **Esc** to return. The [Dwarf CPU measurements](https://awkinnunen.github.io/audio-plugins/luode-cpu.html?v=094) include the new static filter tests and a separate table for the earlier spectrum tests.
- JT 2.4 and Helm 4.2 keep their existing LV2 identifiers and control indices. JT tracks one note at a time. Helm can play up to eight voices via MIDI.
- Octo Xros uses its NEON implementation on Dwarf and Duo X and its Eigen implementation on Duo. The stereo edition is for desktop hosts.
- Shimmizita Fast 2.2 keeps the pedal in place while you adjust a knob. Drag the logo or title to move it. Reload the MOD interface after updating.
- ZaMultiCompX2 Extended uses the release archive with the pinned DISTRHO Plugin Framework.

The recipes follow their respective plug-in licenses. Octo Xros uses the MIT license. Its archive includes the licenses for RTNeural, Eigen, JSON and the LV2 headers. Double Tracker uses GPL-3.0-only. Overglint, Deusva, Helm and JT use GPL-3.0-or-later. Aallokko, Luode EQ, Shimmizita Fast and ZaMultiCompX2 Extended use GPL-2.0-or-later. The included headers, frameworks and factory sounds retain their own licenses and credits. See each source archive and the [catalog credits](https://awkinnunen.github.io/audio-plugins/credits.html).
