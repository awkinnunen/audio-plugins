# Luode EQ 0.9.0 on MOD Dwarf

Median of 5 runs per setting. Values are percentages of a single CPU core at 48 kHz, 256 frames per block. Hidden means In+Out saved with the display asleep.

| Setting | Off | Hidden | In | Out | In+Out |
|---|---:|---:|---:|---:|---:|
| Bypass | 0.10% | 0.10% | 0.09% | 0.10% | 0.10% |
| All bands off | 1.25% | 0.98% | 3.33% | 3.42% | 4.70% |
| Five neutral bands | 1.25% | 0.91% | 3.51% | 3.70% | 4.46% |
| 1 static band | 1.53% | 1.18% | 3.47% | 3.59% | 5.99% |
| 5 static bands | 2.78% | 2.29% | 4.83% | 5.07% | 7.48% |
| 12 static bands | 4.89% | 4.53% | 7.18% | 7.42% | 9.57% |
| 1 manual band | 2.17% | 1.87% | 4.55% | 4.51% | 7.23% |
| 5 manual bands | 6.29% | 6.10% | 9.23% | 9.00% | 11.50% |
| 1 Auto band | 2.73% | 2.33% | 5.27% | 5.37% | 7.62% |
| 5 Auto bands | 7.33% | 6.93% | 10.46% | 10.21% | 12.83% |
| 5 Auto, 7 bypassed | 7.23% | 7.14% | 10.27% | 10.34% | 12.95% |
| 12 Auto bands | 15.22% | 14.61% | 18.25% | 18.54% | 21.35% |
| 5 Auto, mixed M/S | 8.91% | 8.68% | 12.04% | 11.91% | 14.54% |
| 1 Auto Tilt | 3.04% | 2.91% | 5.96% | 5.69% | 8.32% |
| 4 Auto bells + Tilt | 8.78% | 8.56% | 11.71% | 11.67% | 14.19% |
| Fretless control | 6.58% | 6.10% | 9.51% | 9.38% | 11.81% |
| Mid focus, clean sides | 5.97% | 5.83% | 9.00% | 8.85% | 11.27% |
| Dynamic bite | 4.53% | 4.28% | 7.46% | 7.13% | 9.77% |

Five Auto bands in 0.8.0 used 6.81% with the spectrum off, 7.06% with the panel hidden and 12.12% with both traces visible. The changes in 0.9.0 were +0.52, -0.12 and +0.71 percentage points, respectively. Both versions used the same bass recording and settings. The new level bars run when Off is visible. The tests took place at different times, so small differences include normal run-to-run variation.

The processor ran one instance of Luode EQ 0.9.0 on a MOD Dwarf with firmware 1.13.5.3315, Cortex-A35 at 1.2 GHz. The harness measured the processing thread with CLOCK_THREAD_CPUTIME_ID, subtracting the minimum cost of reading the clock. Each run used 32,768 warm-up frames followed by 937 stereo blocks of a bass recording. The results describe plug-in processing time. JACK scheduling, other effects on the board and browser rendering are outside this measurement.

The bell tests use alternating gains of ±2 dB, bandwidth 0.6, and the low and high cuts off. Auto uses Cut, Speed 85%, Sensitivity 70% and Range 5 dB. The Tilt rows replace one bell with Tilt at 55 Hz for the single band and 180 Hz for five bands. The mixed test alternates Mid, Side and Stereo. Factory presets retain their own settings. All visible modes, including Off, send display requests about every 0.9 seconds to keep the level bars running. Hidden keeps In+Out selected without requests. A previously open graph sleeps after 2.5 seconds.

The first three complete runs used a temporary copy of the packaged DSP on the Dwarf. Two further runs used the installed file with the same SHA-256. The test process ran at low priority outside JACK. The sampled audio checks matched across all five display modes for each setting.

The harness is in `tests/dwarf/bench.c`. Compile it with `-DBAND_BENCH` and use `tests/dwarf/bands_fixture.py` to prepare the stereo input. Run `./bench ./luode.so riff.bin 256 5 display` on a Dwarf. Pass the resulting CSV and an output directory to `tests/dwarf/report_bands.py`.

[Summary CSV](luode-cpu.csv) · [Per-run data](luode-trials.csv) · [Control values](luode-cases.json)
