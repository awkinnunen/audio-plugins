# Luode EQ 0.8.0

Start with five bands and add up to twelve. Press **+** to add a neutral bell, or double-click the response graph to place a band at the frequency and gain you want. Click a node to reveal its controls or drag the bar under the cards. **Off** preserves a band's settings. **−** removes it.

Every band supports Stereo, Mid and Side routing, dynamic Cut and Boost, and independent Auto or Manual control. Low cut and high cut stay at the ends of the strip. Saved projects retain the band order and bypass switches. The LV2 URI and the original parameter indices are unchanged. The LV2 version is 14.0.

## MOD Dwarf CPU

Five static bands used 2.39% of one core. Five Auto bands used 6.81% with the spectrum off and 12.12% with both traces visible. When the panel closes, the analysers go to sleep and the dynamic bands keep working.

Each result is the median of five runs on a Dwarf at 48 kHz with 256-frame blocks. [All 16 settings and measurement details](https://github.com/awkinnunen/audio-plugins/blob/luode-eq-v0.8.0/luode/docs/dwarf.md)

## Downloads and installation

- **Linux LV2** — extract the complete `LuodeEQ.lv2` folder into `~/.lv2/`.
- **Linux VST3** — extract the complete `LuodeEQ.vst3` folder into `~/.vst3/`.
- **MOD** — save your pedalboard and reduce the monitoring level. Use [Install on MOD](https://awkinnunen.github.io/audio-plugins/#luode) or choose the archive matching Dwarf, Duo X or Duo for the MOD SDK.
- **Source** — the complete ZIP includes DPF and Pugl. The smaller MOD source archive is for the Builder recipe.

The Dwarf package was tested on hardware. The Duo and Duo X packages were tested under ARM emulation. REAPER 7.86 on Linux reopened saved projects and rendered matching 24-bit audio from LV2 and VST3.

[Try the browser demo](https://awkinnunen.github.io/audio-plugins/luode.html) · [Controls and build instructions](https://github.com/awkinnunen/audio-plugins/tree/luode-eq-v0.8.0/luode)
