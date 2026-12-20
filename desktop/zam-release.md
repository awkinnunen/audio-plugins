[Try the crossover strip](https://awkinnunen.github.io/audio-plugins/#zam) · [MOD Dwarf and MOD Desktop packages](https://github.com/awkinnunen/ZaMultiCompX2-Extended/releases/tag/v1.0.2)

The red and blue handles each span 20 Hz to 14 kHz. Drag one into the other to push it along. Hold Shift to fine-tune or double-click to return to the coloured marker. Defaults are 160 Hz and 1,400 Hz.

For new VST3 and AU automation use **Low crossover** and **High crossover**. The two legacy lanes preserve the original ranges and automation IDs. If both lanes control one frequency, the most recent change wins. LV2 keeps the original port numbers and values in hertz. Check any controller mappings that use the old limits.

- **Linux x86-64** includes LV2 with native and MOD panels, and VST3. Built on Ubuntu 24.04.
- **Windows x64** uses unsigned VST3 and requires the Visual C++ x64 runtime.
- **macOS 11 or later** includes universal VST3 and AU for Apple silicon and Intel. Ad hoc signed without notarization.

Extract the entire plug-in folder as described in INSTALL.txt. Desktop-source.zip contains the complete build sources and pinned dependencies. SHA256SUMS covers the five plug-in downloads and source archive.
