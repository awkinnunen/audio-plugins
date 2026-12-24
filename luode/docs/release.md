# Luode EQ 0.9.0

Tilt pivots around the selected frequency. In dynamic mode **Cut** balances lows and highs, while **Boost** accentuates shifts in either direction. Try **Tilt · Balance** in the [browser demo](https://awkinnunen.github.io/audio-plugins/#luode).

The new display gives the spectrum more room, labels each band with its nearest note and shows cents while dragging. The thin line holds recent output peaks for 650 ms. In and Out meters stay visible with the spectrum off. Mid is green, Side is blue and Stereo is yellow.

Linux and the browser demo analyse 241 points per trace at 46.9 updates per second at 48 kHz. MOD keeps 31 points per trace and 11.7 updates per second. The browser handles drawing and decay.

## Measured on MOD Dwarf

Five static bands used 2.78% of one core. Five Auto bands used 7.33% with the spectrum off, 12.83% with both spectra visible and 6.93% with the panel hidden. The same setup in 0.8.0 used 6.81%, 12.12% and 7.06%, respectively. The 0.9.0 Off test includes the new level meters.

[Full results](https://awkinnunen.github.io/audio-plugins/luode-cpu.html) cover 18 settings and five display modes. Each value is the median of five runs of one stereo instance on a Dwarf at 48 kHz with 256-frame blocks.

## Installation and compatibility

- **Linux** — extract the complete `LuodeEQ.lv2` folder into `~/.lv2/` or `LuodeEQ.vst3` into `~/.vst3/`. Restart the host. Check older VST3 automation lanes that select shelf types by normalized value.
- **MOD** — save your board and turn down monitoring before installing the matching SDK archive. Refresh the browser after the update. LV2 16.0 keeps the same URI and the previous 322 port indices. Two optional meter outputs are new. The Starless 19 save fix remains in place.
- **Source** — the full source ZIP includes DPF and Pugl. The MOD source archive supplies the Cloud Builder recipe.

REAPER 7.86 loaded both Linux editors, recovered settings and produced identical 24-bit renders at 48 kHz. The Dwarf package was installed and tested on hardware. Duo and Duo X were tested under ARM emulation.

[Source and usage](https://github.com/awkinnunen/audio-plugins/tree/luode-eq-v0.9.0/luode) · [GPL v2 or later](https://github.com/awkinnunen/audio-plugins/blob/luode-eq-v0.9.0/luode/COPYING)
