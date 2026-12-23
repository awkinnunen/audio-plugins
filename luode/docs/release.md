# Luode EQ 0.7.1

**Speed** now sets the Auto attack and release for each of the six bands. Select a band with **Cut** or **Boost** active. Start at **85%** for bass, then try **100%** if the correction carries into the next note. Double-click Speed to return to the original **50%** timing.

At higher settings, Auto releases faster as the note fades and can pick up a softer note after a loud one. On a 160 Hz low shelf, a test note fading by 13 dB per 100 ms took 656 ms to drop to 37% of the original cut at Speed 50%. At Speed 100% it took 85 ms. Actual timing varies with the material.

Existing LV2 port indices and the plug-in URI are unchanged. The six new optional Speed controls default to 50%. Manual mode retains its separate controls.

[Try the browser demo](https://awkinnunen.github.io/audio-plugins/luode.html) · [Installation and controls](https://github.com/awkinnunen/audio-plugins/tree/luode-eq-v0.7.1/luode)

- **Linux LV2** — extract the complete LuodeEQ.lv2 directory to `~/.lv2/`.
- **Linux VST3** — extract the complete LuodeEQ.vst3 directory to `~/.vst3/`.
- **MOD Dwarf** — save your pedalboard, then use the [MOD installer on the Luode page](https://awkinnunen.github.io/audio-plugins/#luode) or install the ARM64 archive with the MOD SDK.
- **Source** — the complete ZIP includes the native editor, DPF, Pugl, MOD GUI, browser demo, dependencies and build instructions. The smaller MOD source tarball is for MOD Cloud Builder.

Use Linux x86-64 with X11 or XWayland and Cairo. The Linux builds require glibc 2.29 for LV2 and 2.34 for VST3. Use stereo projects from 44.1 to 96 kHz. Start with a low monitoring level. There is no output limiter.

Both Linux ZIPs passed REAPER 7.86 editor, stereo render and project recall checks. The Dwarf package passed ARM64 emulation tests and was installed on a MOD Dwarf. See SHA256SUMS for file integrity.

This independent modification of x42 fil4.lv2 is distributed under GPL v2 or later. See CREDITS.md and COPYING in the source package.
