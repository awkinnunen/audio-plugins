This release adds the transparent wave logo to all five editors, including both Octo Xros editions. Processing and saved parameters are unchanged. Read the [Deusva safety notice](https://github.com/awkinnunen/Deusva/blob/v1.1.0-ui.1/DISCLAIMER.txt) before use.

Four desktop downloads per format. **OctoXros** contains both the original and the ST edition. Each effect uses a native version of its MOD panel.

| Download prefix | What it does |
| --- | --- |
| Deusva | Learns a mono noise profile and suppresses hiss and mains hum. |
| OctoXros | Combines low-band compression and high-band neural drive. Includes Octo Xros-ST. |
| ShimmizitaFast | Optimized stereo shimmer reverb adapted from Guitarix. |
| ZaMultiCompX2-Extended | Three-band stereo compressor with live transfer curves, meters and three detector modes. |

Choose **Linux-LV2** or **Linux-VST3** for Linux x86-64, **Windows-VST3** for Windows x64, or **macOS-VST3** or **macOS-AU** for Intel and Apple silicon. The macOS bundles have ad hoc signatures, without Developer ID or notarization. Windows builds are unsigned and use the [Microsoft Visual C++ x64 runtime](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist?view=msvc-170). The Linux VST3s and native X11 LV2 editors require glibc 2.38 and libstdc++ with GLIBCXX_3.4.32 or newer. The test system was Ubuntu 24.04. Copy the complete bundle as directed in INSTALL.txt. Replace earlier copies with the same identifier. Octo Xros retains the Punk Xros filenames.

The release workflow verifies the downloaded packages and checks the universal macOS builds on Intel and Apple silicon. [View build and test logs](https://github.com/awkinnunen/audio-plugins/actions/workflows/desktop.yml).

**[Desktop-source.zip](https://github.com/awkinnunen/audio-plugins/releases/download/desktop-2026-12-21-wave/Desktop-source.zip)** contains the complete corresponding sources, pinned dependencies, graphics, model, notices, build scripts and tests. GitHub’s automatic source archives require the vendor download step. The desktop distributions use GNU GPL version 3. Individual components retain their original terms. OctoXros-notices.zip also supplies the notices for earlier Linux VST3 downloads. SHA256SUMS covers all 22 ZIPs.

[All plug-ins, MOD Dwarf downloads and demos](https://awkinnunen.github.io/audio-plugins/) · [Credits and licenses](https://awkinnunen.github.io/audio-plugins/credits.html)
