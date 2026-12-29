# Aallokko Dynamics Shaper 0.3.3 for Linux x86-64

Version 0.3.3 moves the input and output spectra to a background thread. The two traces use the same audio interval. If the editor falls behind, the display can skip frames while audio continues. Both Linux formats process stereo crossover channels together with SSE2.

**Guard** is on by default. This stereo-linked limiter catches sample peaks above 0 dBFS with no lookahead. Its shield flashes red on a hit. **Peak Pre** holds the level before limiting. **Out** and the output spectrum show the limited signal. Click the shield to bypass Guard. This also lets peaks above 0 dBFS through. Changing presets leaves the switch alone.

Turn Ratio left through 1:1 to expand quiet signals below Threshold. Fully left selects Gate. Range sets maximum attenuation. Attack opens the gate and Release closes it. Hyst. lowers the closing threshold, with a 25 ms hold before closing. In a host's generic controls, turn on Expand and set Ratio to 20 to gate the band. Existing Ratio automation retains the 1–20 scale.

Switch a band OFF to pass it through unchanged. Its compressor and shaper stop after the fade. Transient and sustain monitoring can still use the detector.
Set Ratio to 1:1 to put a band's compressor in IDLE. Makeup, Punch and Sustain still work. You can edit the gray Threshold, Attack, Release and Knee controls at any time. Raise Ratio above 1:1 to use those settings.

Both formats start with **Drum Focus**. Three bands cross at 160 Hz and 1.4 kHz, with +1.5 dB of master trim. The Sensitivity and Length pairs from low to high are 60% and 35%, 71% and 79%, then 38% and 76%. For unity gain, choose Neutral. The earlier four-band Drum Focus is now Transient Only.

**Sensitivity** detects smaller level changes as you turn it up. Increase **Length** to include more of the sound after each attack. Double-click either control to restore 50%. Both settings belong to the selected band and follow it when you split a band. Use the headphones beside Punch and Sustain to audition the result.

Both native formats use the same DSP, a 31-point spectrum and ±12 dB Punch and Sustain ranges. The original detector response is at 50% on both knobs.

Drag the solid **Threshold** line down from 0 to −60 dBFS. The dashed **Makeup** line has its own zero in the lower half of the plot. Drag up to boost the selected band or down to cut it by up to 30 dB. Double-click that line to reset it to zero. The small **Trim** knob at the bottom right sets the output of the full mix. Each band shows gain reduction from right to left. The Transient meter shows cuts to the left of center and boosts to the right.

For automation, LV2 uses a signed Makeup control in each of its 12 slots. VST3 keeps the original 201 control IDs and 0–30 dB Makeup magnitudes, with 12 new **Makeup cut** switches followed by Guard. In a generic VST3 control list, turn on the corresponding switch to attenuate a band. The editor manages both parameters with one knob.

Select a band in the graph or the strip. Move crossover lines horizontally and use the + and − buttons to split or remove a band. Double-click empty space inside a band to split there. Drag a knob vertically or use the wheel. Hold Shift to fine-tune and double-click to reset. Click the preset button to cycle through the six starting points. The wheel also steps through them. Click the detector and stereo source controls to cycle modes.

Gray IDLE controls remain editable. Change Punch or Sustain to wake a band. The headphone buttons audition full bands, attacks, sustain, all attacks, all sustain or the output minus the input. Click the selected monitor again to return to the mix. Click the peak readout to reset the held value. Use the spectrum buttons to enable analysis. The visualizer automatically expires when the host stops polling the editor.

Install the extracted bundles in ~/.lv2 and ~/.vst3 respectively. The LV2 desktop ZIP includes a native X11 editor. The packaged builds use glibc 2.29 or newer for LV2 and 2.34 or newer for VST3. The original Linux LV2 tarball is the base DSP and MOD panel. Use a single copy per format. Refresh the host's plugin list after installation.

To build after the standard Linux LV2 package, run `DPF_DIR=/path/to/DPF ./desktop/build.sh`. The build needs CMake, GCC with C11 and C++17, GNU tar, binutils, Python 3, pkg-config, X11, Xext, Xrandr, Xcursor and Cairo development files. The desktop adapters are adapted from the local Luode EQ desktop sources under GPL-2.0-or-later. The VST3 bundle uses DPF with Pugl. See the accompanying notices.
