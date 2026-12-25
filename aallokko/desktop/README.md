# Aallokko Dynamics Shaper 0.3.1 for Linux x86-64

Turn Ratio left through 1:1 to expand quiet signals below Threshold. Fully left selects Gate. Range sets maximum attenuation. Attack opens the gate and Release closes it. Hyst. lowers the closing threshold, with a 25 ms hold before closing. In a host's generic controls, turn on Expand and set Ratio to 20 to gate the band. Existing Ratio automation retains the 1–20 scale.

Switch a band OFF to pass it through unchanged. Its compressor and shaper stop after the fade. Transient and sustain monitoring can still use the detector.
Set Ratio to 1:1 to put a band's compressor in IDLE. Makeup, Punch and Sustain still work. You can edit the gray Threshold, Attack, Release and Knee controls at any time. Raise Ratio above 1:1 to use those settings.

Both formats start with **Drum Focus**. Three bands cross at 160 Hz and 1.4 kHz, with +1.5 dB of master trim. The Sensitivity and Length pairs from low to high are 60% and 35%, 71% and 79%, then 38% and 76%. For unity gain, choose Neutral. The earlier four-band Drum Focus is now Transient Only.

**Sensitivity** detects smaller level changes as you turn it up. Increase **Length** to include more of the sound after each attack. Double-click either control to restore 50%. Both settings belong to the selected band and follow it when you split a band. Use the headphones beside Punch and Sustain to audition the result.

Both native formats use the same DSP, 201 control inputs, a 31-point spectrum and ±12 dB Punch and Sustain ranges. The 24 detector inputs follow the existing controls. The original detector response is at 50% on both knobs.

Select a band in the graph or the strip. Drag its threshold line vertically, move crossover lines horizontally and use the + and − buttons to split or remove a band. Double-click empty space inside a band to split there. Drag a knob vertically or use the wheel. Hold Shift to fine-tune and double-click to reset. Click the preset button to cycle through the six starting points. The wheel also steps through them. Click the detector and stereo source controls to cycle modes.

Gray IDLE controls remain editable. Change Punch or Sustain to wake a band. The headphone buttons audition full bands, attacks, sustain, all attacks, all sustain or the output minus the input. Click the selected monitor again to return to the mix. Click the peak readout to reset the held value. Use the spectrum buttons to enable analysis. The visualizer automatically expires when the host stops polling the editor.

Install the extracted bundles in ~/.lv2 and ~/.vst3 respectively. The LV2 desktop ZIP includes a native X11 editor. The original Linux LV2 tarball is the base DSP and MOD panel. Use a single copy per format. Refresh the host's plugin list after installation.

To build after the standard Linux LV2 package, run `DPF_DIR=/path/to/DPF ./desktop/build.sh`. The build needs CMake, GCC with C11 and C++17, GNU tar, binutils, Python 3, pkg-config, X11, Xext, Xrandr, Xcursor and Cairo development files. The desktop adapters are adapted from the local Luode EQ desktop sources under GPL-2.0-or-later. The VST3 bundle uses DPF with Pugl. See the accompanying notices.
