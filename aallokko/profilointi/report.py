# SPDX-License-Identifier: GPL-2.0-or-later
"""Sum dynamic guest instructions from QEMU translation block executions."""
from pathlib import Path
from collections import Counter
import bisect,csv,os,re,subprocess,sys
w=Path('build/arm-profile')
tools=Path(os.environ.get('DWARF_TOOLS','../PunkXros_LSTM/Builds/dwarf-tools'))
gcc=os.environ.get('CC_ARM',str(tools/'aarch64--glibc--stable-2018.02-2/bin/aarch64-linux-gcc'))
sysroot=Path(os.environ.get('SYSROOT') or subprocess.check_output([gcc,'-print-sysroot'],text=True).strip())
def exec_tool(name,*args,**kwargs):
    return subprocess.check_output([gcc[:-3]+name,*args],text=True,**kwargs)
def symbols(path):
    names={}
    for line in exec_tool('nm','-nS','--defined-only',path).splitlines():
        p=line.split()
        if len(p)==4 and p[2] in 'tTwW':names[int(p[0],16)]=(p[3],int(p[1],16))
    addrs=sorted(names)
    def lookup(offset):
        i=bisect.bisect_right(addrs,offset)-1
        if i>=0:
            s=addrs[i];name,size=names[s]
            if offset<s+size:return name
        return '?'
    return lookup
libm=symbols(sysroot/'lib/libm.so.6')
libc=symbols(sysroot/'lib/libc.so.6')
def lines(path):
    asm={}
    for line in exec_tool('objdump','-d',path).splitlines():
        m=re.match(r'\s*([0-9a-f]+):\s+[0-9a-f]{8}\s+(.*)',line)
        if m:asm[int(m[1],16)]=m[2]
    frames={}
    text=exec_tool('addr2line','-aife',path,input=''.join('%x\n'%pc for pc in asm)).splitlines()
    i=0
    while i<len(text):
        line=text[i]
        if line.startswith('0x'):
            f=frames[int(line,16)]=[]
            i+=1
        else:
            f.append((line,text[i+1].split('/')[-1].split()[0]))
            i+=2
    return asm,frames
def category(stack):
    names=[f[0] for f in stack]
    if any(n in names for n in ('spectrum_block','fft_batch','analyse','decimate','read_bins','window_peak','energy')):return 'analyser'
    if any(n in names for n in ('split','split_pair','split_stereo','split_coefficients')):return 'split'
    if any(n in names for n in ('dynamics','smooth_db','reduction','gain','onset')):return 'detectors'
    if 'process' in names:return 'mix+controls'
    return 'host+meters'
def parse(file,asm,frames):
    blocks=[]
    parts,group,details,op=Counter(),Counter(),Counter(),Counter()
    for line in file.read_text().splitlines():
        fields=line.split()
        if fields[0]=='M':
            base,math,c=map(lambda a:int(a,16),fields[1:])
        elif fields[0]=='B':
            blocks.append(int(fields[2]))
        else:
            assert fields[0]=='T'
            pc=int(fields[1],16);size,count=map(int,fields[2:])
            for ptr in range(pc,pc+size*4,4):
                if ptr-base in asm:
                    ptr-=base
                    name,src=frames[ptr][0];cls=category(frames[ptr])
                    ins=asm[ptr].split()[0]
                    if name=='??':cls='PLT'
                    part='plugin'
                    op[ins]+=count
                    if re.search(r'\bv\d+\.[24][sd]',asm[ptr]):op['SIMD']+=count
                    if cls=='split' and '.2d' in asm[ptr]:op['SIMD_split']+=count
                else:
                    addr=max(x for x in (math,c,base) if ptr>=x)
                    assert addr!=base,hex(ptr)
                    part='libm' if addr==math else 'libc'
                    name=(libm if part=='libm' else libc)(ptr-addr)
                    cls='expf' if 'expf' in name else 'log10f+logf' if 'log' in name else 'other_libm' if part=='libm' else part
                    src='-'
                group[cls]+=count;parts[part]+=count
                details[(part,name,src,cls)]+=count
    total=sum(blocks);assert total==sum(parts.values())==sum(group.values()) and len(blocks)==16
    return dict(total=total,per_frame=round(total/4096,2),max_block=max(blocks),
                fdiv=op['fdiv'],simd=op['SIMD'],vector_split=op['SIMD_split'],**parts),group,details,blocks
def table(path,rows):
    with open(path,'w') as f:
        writer=csv.DictWriter(f,fieldnames=dict.fromkeys(k for row in rows for k in row),restval=0)
        writer.writeheader();writer.writerows(rows)
if __name__=='__main__':
    rows=[];costs=[];blockdata=[]
    for tag in sys.argv[1:]:
        asm,frames=lines(w/tag/'debug.so')
        for file in sorted((w/tag).glob('*.trace')):
            if not file.stat().st_size:continue
            summary,groups,detail,blocks=parse(file,asm,frames)
            base=dict(build=tag,case=file.stem)
            rows.append(base|summary|groups)
            blockdata.extend(base|dict(block=i+1,instructions=n) for i,n in enumerate(blocks))
            costs.extend(base|dict(module=mod,function=fn,source=src,group=cls,instructions=n) for (mod,fn,src,cls),n in detail.most_common())
            print(tag,file.stem,summary['per_frame'],' '.join('%s=%.1f%%'%(k,v*100/summary['total']) for k,v in groups.most_common(6)))
    table(w/'counts.csv',rows);table(w/'lines.csv',costs);table(w/'blocks.csv',blockdata)
    cases={(r['build'],r['case']):r['total'] for r in rows}
    summary=[]
    for (build,case),a in cases.items():
        if build!='base' or ('combined',case) not in cases:continue
        b,c=cases['opt',case],cases['combined',case]
        summary.append(dict(case=case,baseline=round(a/4096,2),portable=round(b/4096,2),
                            portable_neon=round(c/4096,2),portable_saved_pct=round(100*(a-b)/a,2),
                            extra_neon_saved_pct=round(100*(b-c)/b,2),total_saved_pct=round(100*(a-c)/a,2)))
    if summary:table(w/'summary.csv',summary)
