# Luode EQ 0.8.0 on MOD Dwarf

Median of 5 runs per setting. Values are percentages of a single CPU core at 48 kHz, 256 frames per block. Hidden means In+Out saved with the display asleep.

| Setting | Off | Hidden | In | Out | In+Out |
|---|---:|---:|---:|---:|---:|
| Bypass | 0.09% | 0.09% | 0.09% | 0.09% | 0.09% |
| All bands off | 0.91% | 0.94% | 2.94% | 3.26% | 4.08% |
| Five neutral bands | 0.94% | 0.95% | 2.99% | 2.88% | 4.42% |
| 1 static band | 1.07% | 1.09% | 3.32% | 3.45% | 5.60% |
| 5 static bands | 2.39% | 2.24% | 4.49% | 4.58% | 6.97% |
| 12 static bands | 4.41% | 4.36% | 6.92% | 6.77% | 9.20% |
| 1 manual band | 1.78% | 1.86% | 4.00% | 4.08% | 6.81% |
| 5 manual bands | 5.94% | 5.81% | 8.35% | 8.39% | 11.08% |
| 1 Auto band | 2.38% | 2.28% | 4.64% | 4.64% | 7.32% |
| 5 Auto bands | 6.81% | 7.06% | 9.73% | 9.63% | 12.12% |
| 5 Auto, 7 bypassed | 7.00% | 7.01% | 9.40% | 9.74% | 12.22% |
| 12 Auto bands | 14.22% | 14.43% | 17.23% | 17.33% | 20.56% |
| 5 Auto, mixed M/S | 8.62% | 8.47% | 11.39% | 11.31% | 14.16% |
| Fretless control | 5.80% | 5.93% | 8.67% | 8.70% | 11.43% |
| Mid focus, clean sides | 5.62% | 5.69% | 8.25% | 8.36% | 10.74% |
| Dynamic bite | 4.19% | 4.06% | 6.84% | 6.70% | 9.47% |

The processor ran one instance of Luode EQ 0.8.0 on a MOD Dwarf with firmware 1.13.5.3315, Cortex-A35 at 1.2 GHz. The harness measured the processing thread with CLOCK_THREAD_CPUTIME_ID, subtracting the minimum cost of reading the clock. Each run used 32,768 warm-up frames followed by 937 stereo blocks of a bass recording. The results describe plug-in processing time. JACK scheduling, other effects on the board and browser rendering are outside this measurement.

The counted bands use bells at ±2 dB with alternating signs, bandwidth 0.6, and the low and high cuts off. Auto uses Cut, Speed 85%, Sensitivity 70% and Range 5 dB. The mixed test alternates Mid, Side and Stereo. Factory presets retain their own settings. Visible modes send display requests roughly every 0.9 seconds. Hidden keeps In+Out selected without requests. A previously open graph sleeps after 2.5 seconds.

The first three complete runs used a temporary copy of the packaged DSP on the Dwarf. Two further runs used the installed file with the same SHA-256. A partial run stopped by the time limit was excluded. The test process ran at low priority outside JACK. The sampled audio checks matched across all five display modes for each setting.

The harness is in `tests/dwarf/bench.c`. Compile it with `-DBAND_BENCH` and use `tests/dwarf/bands_fixture.py` to prepare the stereo input. Run `./bench ./luode.so riff.bin 256 5 display` on a Dwarf. Pass the resulting CSV and an output directory to `tests/dwarf/report_bands.py`.

[Summary CSV](luode-cpu.csv) · [Per-run data](luode-trials.csv) · [Control values](luode-cases.json)
