"""Generate the portable Luode EQ Dwarf report from complete 256-frame trials."""
import argparse,csv,statistics
from pathlib import Path
import math
modes=['Off','Hidden','In','Out','In+Out']
scenes={
    'Bypass':'Bypass','AllOff':'All bands off','Default':'Five neutral bands',
    'Bell':'1 static band','Static5':'5 static bands','Static12':'12 static bands',
    'Manual1':'1 manual band','Manual5':'5 manual bands','Auto1':'1 Auto band',
    'Auto5':'5 Auto bands','Auto5Off7':'5 Auto, 7 bypassed','Auto12':'12 Auto bands',
    'AutoMS5':'5 Auto, mixed M/S',
    'Tilt1':'1 Auto Tilt','Tilt5':'4 Auto bells + Tilt','Fretless':'Fretless control','MidSide':'Mid focus, clean sides','Bite':'Dynamic bite'}
def compile_data(rows):
    by_key={}
    for row in rows:
        k=row['case'],row['spectrum'],int(row['pass'])
        assert k not in by_key and int(row['block'])==256 and k[0] in scenes and k[1] in modes
        assert all(math.isfinite(float(x)) for name,x in row.items() if name not in ('case','spectrum'))
        by_key[k]=row
    n=len(rows)//(len(scenes)*len(modes))
    assert n>=3 and n*len(scenes)*len(modes)==len(rows)
    table={}
    for scene in scenes:
        checks=set()
        for mode in modes:
            values=[by_key[scene,mode,i] for i in range(n)]
            checks.update(r['audio_check'] for r in values)
            cpu=[float(r['core_pct']) for r in values]
            table[scene,mode]=[statistics.median(cpu),min(cpu),max(cpu),
                statistics.median(float(r['p99_us']) for r in values),max(float(r['max_us']) for r in values)]
        assert len(checks)==1, scene
    assert by_key['Auto5','Off',0]['audio_check']==by_key['Auto5Off7','Off',0]['audio_check']
    return n,table
def build(src,folder):
    folder.mkdir(exist_ok=True,parents=True)
    with src.open() as f: rows=list(csv.DictReader(f))
    n,table=compile_data(rows)
    def val(k,m='Off'):return table[k,m][0]
    with (folder/'luode-cpu.csv').open('w',newline='') as f:
        out=csv.writer(f,lineterminator='\n')
        out.writerow(['setting','spectrum','runs','median_core_pct','min_core_pct','max_core_pct','median_p99_us','max_us'])
        for (k,m),v in table.items():out.writerow([scenes[k],m,n,*[f'{x:.5f}' for x in v]])
    htmlrows=[]
    md=['# Luode EQ 0.9.0 on MOD Dwarf','',f'Median of {n} runs per setting. Values are percentages of a single CPU core at 48 kHz, 256 frames per block. Hidden means In+Out saved with the display asleep.','','| Setting | Off | Hidden | In | Out | In+Out |','|---|---:|---:|---:|---:|---:|']
    for k,label in scenes.items():
        cells=''.join(f'<td data-mode="{m}" title="Range {data[1]:.2f}–{data[2]:.2f}%"><span style="--pct:{min(100,4*data[0]):.2f}%">{data[0]:.2f}%</span></td>' for m in modes for data in [table[k,m]])
        c='group' if k in ['Bell','Manual1','Auto1','Tilt1','Fretless'] else ''
        htmlrows.append(f'<tr class="{c}"><th scope="row">{label}</th>{cells}</tr>')
        md.append('| '+label+' | '+' | '.join(f'{val(k,m):.2f}%' for m in modes)+' |')
    method=f'''The processor ran one instance of Luode EQ 0.9.0 on a MOD Dwarf with firmware 1.13.5.3315, Cortex-A35 at 1.2 GHz. The harness measured the processing thread with CLOCK_THREAD_CPUTIME_ID, subtracting the minimum cost of reading the clock. Each run used 32,768 warm-up frames followed by 937 stereo blocks of a bass recording. The results describe plug-in processing time. JACK scheduling, other effects on the board and browser rendering are outside this measurement.'''
    design='''The bell tests use alternating gains of ±2 dB, bandwidth 0.6, and the low and high cuts off. Auto uses Cut, Speed 85%, Sensitivity 70% and Range 5 dB. The Tilt rows replace one bell with Tilt at 55 Hz for the single band and 180 Hz for five bands. The mixed test alternates Mid, Side and Stereo. Factory presets retain their own settings. All visible modes, including Off, send display requests about every 0.9 seconds to keep the level bars running. Hidden keeps In+Out selected without requests. A previously open graph sleeps after 2.5 seconds.'''
    order='''The first three complete runs used a temporary copy of the packaged DSP on the Dwarf. Two further runs used the installed file with the same SHA-256. The test process ran at low priority outside JACK. The sampled audio checks matched across all five display modes for each setting.'''
    comparison=(f"Five Auto bands in 0.8.0 used 6.81% with the spectrum off, 7.06% with the panel hidden and 12.12% with both traces visible. "
                f"The changes in 0.9.0 were {val('Auto5')-6.80560:+.2f}, {val('Auto5','Hidden')-7.05697:+.2f} and {val('Auto5','In+Out')-12.11885:+.2f} percentage points, respectively. "
                "Both versions used the same bass recording and settings. The new level bars run when Off is visible. The tests took place at different times, so small differences include normal run-to-run variation.")
    md+=['',comparison,'',method,'',design,'',order,'','The harness is in `tests/dwarf/bench.c`. Compile it with `-DBAND_BENCH` and use `tests/dwarf/bands_fixture.py` to prepare the stereo input. Run `./bench ./luode.so riff.bin 256 5 display` on a Dwarf. Pass the resulting CSV and an output directory to `tests/dwarf/report_bands.py`.','','[Summary CSV](luode-cpu.csv) · [Per-run data](luode-trials.csv) · [Control values](luode-cases.json)']
    (folder/'dwarf.md').write_text('\n'.join(md)+'\n')
    off=val('Auto5');dual=val('Auto5','In+Out')
    html=(Path(__file__).with_name('report_bands.html')).read_text()
    for key,text in {'comparison':comparison,'rows':'\n'.join(htmlrows),'trials':str(n),'method':method,'design':design,'order':order,'normal':f'{off:.2f}%', 'plot':f'{dual:.2f}%', 'asleep':f"{val('Auto5','Hidden'):.2f}%",'inactive':f"{val('Auto5Off7'):.2f}%",'full':f"{val('Auto12'):.2f}%"}.items():
        html=html.replace('@@'+key+'@@',text)
    assert '@@' not in html
    (folder/'luode-cpu.html').write_text(html)
    for k in scenes:print(k,' '.join(f'{val(k,m):.2f}' for m in modes))
if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('csv',type=Path)
    cli.add_argument('folder',type=Path)
    args=cli.parse_args()
    build(args.csv,args.folder)
