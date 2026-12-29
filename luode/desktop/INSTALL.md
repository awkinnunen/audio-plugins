# Luode EQ 0.9.4 for Linux x86-64

Close your host, copy the complete LuodeEQ.lv2 folder to `~/.lv2/` or the LuodeEQ.vst3 folder to `~/.vst3/`, then open your host and search for Luode EQ. The editor uses X11 and Cairo. Connect stereo inputs and outputs. Use a project rate from 44.1 to 96 kHz.

Start with a low monitoring level. Drag a node to adjust frequency and gain, scroll to change width, and double-click to toggle a band. Choose Cut or Boost for dynamics. Select In+Out to compare the spectra. The output has no limiter.

## Editing

Choose **Presets** to load Default, Fretless control, Mid focus, clean sides, or Dynamic bite. Each preset replaces all EQ and analyser settings while leaving the power switch alone. Default is flat, with analysis off. Double-click empty space in the graph to place an unused band. Hold Shift to fine-tune a drag. Click the peak readout to reset it.

The default strip has five bands. Press **+** for a neutral band or double-click the graph to place it at a specific frequency and gain. Drag the bar under the strip or scroll to browse up to twelve bands. Select a graph node to reveal its controls. **−** removes that band. **Off** keeps its settings. Projects save the order and bypass state.

Each band can process Stereo, Mid or Side. **Auto** adapts dynamics to the input. Set Sensitivity for the amount of activity and Range for the maximum gain change. Turn up **Speed** to shorten attack and release together on the selected band. Try 85–100% for bass. Above 50%, Speed now shortens release more strongly and lets the correction ease off as a note fades. Double-click to return to the original timing at 50%. **Manual** exposes Threshold, Ratio, Attack and Release. Low cut and High cut have independent channel targets.

The left scale shows gain. The right scale shows spectrum level in dBFS. Hover over the graph to see measured levels. The detectors continue processing when you turn the spectrum off. A host that disconnects the editor can take up to 2.5 seconds of processed audio to stop the FFT. LV2 uses the host's Atom message and meter support.

## Compatibility

Use Linux x86-64 with X11 or XWayland and the Cairo runtime. LV2 needs glibc 2.29 or newer and VST3 needs glibc 2.34 or newer. The plug-in has zero reported latency. Stay within 44.1–96 kHz. Outside this range the LV2 engine declines instantiation and the VST3 adapter passes audio through unchanged.

The MOD Dwarf archive targets ARM64. Keep the desktop package and the MOD archive on their respective systems. Both LV2 builds use the same plug-in URI.

## New in 0.9.4

Stereo bands and the three-stage low-pass filter process Mid and Side together with SSE2. A dedicated path handles a low-pass filter on just one channel. The 241-point display now runs on a background thread. Its input and output spectra share the same time window. A late display frame can be skipped while audio continues.

## New in 0.9.1

Resize the editor freely in either direction. A taller window gives you a taller spectrum and longer level meters. In a wide window the graph expands while both control rows stay centered. Text and controls grow up to 110% of their default size at the display scale reported by your host.

## New in 0.9.0

The four filter icons select Bell, Low shelf, High shelf and Tilt. A positive Tilt lowers the bass and lifts the treble by the same number of decibels. Frequency is the 0 dB pivot. In dynamic mode, Cut reduces the contrast between the two sides and Boost increases it. Both can swing in either direction.

The note on each band assumes A4 = 440 Hz. Drag a node for cents. Stereo is yellow, Mid is green and Side is blue. The thin line tracks recent output peaks. The two bars show the louder sample peak across left and right before and after the EQ. They still work with the spectrum off.

Shape now includes a fourth value. Check any old VST3 automation lanes that select shelf types by normalized value.
