# SPDX-License-Identifier: GPL-2.0-or-later
"""Report the cost of the new conversions independently of the earlier changes."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from report import parse,table,lines,w
tags=['base','combined','gain','log','both','short','table']
rows=[];results={};blocks=[];detail=[]
for tag in tags:
    asm,frames=lines(w/tag/'debug.so')
    for f in sorted((w/tag).glob('*.trace')):
        if f.stem.startswith(('zero','comp')):continue
        s,groups,d,b=parse(f,asm,frames)
        key=dict(build=tag,case=f.stem)
        rows.append(key|s|groups)
        results.setdefault(f.stem,{})[tag]=s['total']
        blocks.extend(key|dict(block=i+1,instructions=n) for i,n in enumerate(b))
        if f.stem in ('bass','linked','dual'):
            detail.extend(key|dict(module=mod,function=fn,source=src,group=cls,instructions=n) for (mod,fn,src,cls),n in d.most_common())
out=w/'math'
table(out/'counts.csv',rows)
table(out/'blocks.csv',blocks)
table(out/'lines.csv',detail)
summary=[]
for name,nums in results.items():
    a,b,c=[nums[t] for t in ['base','combined','table']]
    row=dict(case=name,**{t:round(nums[t]/4096,2) if t in nums else '' for t in tags})
    row.update(math_saved_pct=round(100*(b-c)/b,2),total_saved_pct=round(100*(a-c)/a,2))
    summary.append(row)
table(out/'summary.csv',summary)
