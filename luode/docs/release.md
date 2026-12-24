# Luode EQ 0.9.1

Give the spectrum more room. On MOD and in the [browser demo](https://awkinnunen.github.io/audio-plugins/luode.html?v=17), select **⛶** beside the power switch. Use the same button or **Esc** to return. Select **In+Out** to show both traces.

On Linux, drag any edge of the LV2 or VST3 window. The spectrum and level meters fill the extra space while controls stay centered at a comfortable size. [See the wide and tall layouts](https://github.com/awkinnunen/audio-plugins/tree/luode-eq-v0.9.1/luode#make-room-for-the-spectrum).

## Install

- **MOD Dwarf, Duo and Duo X** — Save your board, lower the monitoring level and choose **Install on MOD** on the [Luode page](https://awkinnunen.github.io/audio-plugins/#luode). The matching device archives also work with the MOD SDK. Refresh your browser after installing.
- **Linux x86-64** — Extract the complete `LuodeEQ.lv2` folder into `~/.lv2/` or `LuodeEQ.vst3` into `~/.vst3/`. Restart your host. Both formats use X11 or XWayland and Cairo.
- **Offline demo** — Open the downloaded Demo HTML file in a browser with AudioWorklet support. Your audio stays on your computer.
- **First Dwarf install from Linux** — The optional `.pyz` checks the package by default. Run it with Python 3 and `--install` for a new installation. Use the MOD link for updates.

## Compatibility and checks

LV2 16.2 keeps the same URI and all 324 ports. The DSP binaries for each MOD device are byte-identical to their 0.9.0 counterparts. The [Dwarf CPU results](https://awkinnunen.github.io/audio-plugins/luode-cpu.html) were measured on 0.9.0.

Both editors were tested in REAPER on Linux. Project settings were restored and the 48 kHz, 24-bit renders matched sample for sample. The hardware test used two Luode instances on a Dwarf. Connections, controller assignments and live parameter values matched after the upgrade. Duo and Duo X were tested under ARM emulation.

[Complete source](https://github.com/awkinnunen/audio-plugins/releases/download/luode-eq-v0.9.1/Luode-EQ-0.9.1-Source.zip) · [GPL v2 or later](https://github.com/awkinnunen/audio-plugins/blob/luode-eq-v0.9.1/luode/COPYING)
