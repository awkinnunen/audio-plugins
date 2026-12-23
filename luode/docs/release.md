# Luode EQ 0.6.0

Luode is a stereo dynamic equalizer with six adjustable bands, separate low and high cuts, Mid/Side routing and an overlay of the input and output spectra. Use Auto to follow the performance or switch to Manual for direct control of threshold, ratio, attack and release.

[Try the browser demo](https://awkinnunen.github.io/audio-plugins/luode.html) · [Installation and controls](https://github.com/awkinnunen/audio-plugins/tree/luode-eq-v0.6.0/luode)

- **Linux LV2** — extract the complete LuodeEQ.lv2 directory to `~/.lv2/`.
- **Linux VST3** — extract the complete LuodeEQ.vst3 directory to `~/.vst3/`.
- **MOD Dwarf** — use the ARM64 tarball with the MOD SDK. Save your pedalboard before installation.
- **Source** — the complete ZIP includes the native editor, DPF, Pugl, MOD GUI, browser demo, dependencies and build instructions. The smaller MOD source tarball is for MOD Cloud Builder.

Use Linux x86-64 with X11 or XWayland and Cairo. The Linux builds require glibc 2.29 for LV2 and 2.34 for VST3. Use stereo projects from 44.1 to 96 kHz. Start with a low monitoring level. There is no output limiter.

Both Linux ZIPs passed REAPER 7.86 editor, stereo render and project recall checks. The Dwarf package was verified under ARM64 emulation. See SHA256SUMS for file integrity.

This independent modification of x42 fil4.lv2 is distributed under GPL v2 or later. See CREDITS.md and COPYING in the source package.
