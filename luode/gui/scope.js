    // SPDX-License-Identifier: GPL-2.0-or-later
    // Time is in milliseconds. Hold the actual OUT maximum, independent
    // of the short release on the two live curves. Audio never passes here.
    const routes=['#ffdb82','#73e6a1','#7adcf5'];
    const inputColor='#a4bbff',outputColor='#ff9975',peakColor='#ffd0af';
    const noteNames=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
    function note(hz){
        const pitch=69+12*Math.log2(hz/440),key=Math.round(pitch);
        const cents=Math.round((pitch-key)*100);
        return noteNames[(key%12+12)%12]+(Math.floor(key/12)-1)+' '+(cents>0?'+':'')+cents+' ct';
    }
    const coarse=centers;
    let frequencies,liveIn,liveOut,maxOut,until,drawTime=0,fallTimer,mode=0;
    const floor=n=>new Float64Array(n).fill(-100);
    function resetView(freqs=coarse){
        clearTimeout(fallTimer);
        frequencies=freqs;mode=v.spectrum;hover=-1;
        const n=freqs.length;
        liveIn=floor(n);liveOut=floor(n);maxOut=floor(n);until=new Float64Array(n);
        drawTime=0;
    }
    resetView();
    function advance(ms){
        // Integrate in wall time, so 12 Hz and 60 Hz displays fall alike.
        const elapsed=Math.max(0,ms-drawTime),factor=Math.exp(-elapsed/92);
        let moving=false,waiting=Infinity;
        for(let i=0;i<frequencies.length;i++){
            const follow=(target,live)=>{
                if(target>=live[i]-.05)live[i]=target;
                else {live[i]=target+(live[i]-target)*factor;moving=true;}
            };
            const input=mode&1?raw('fft',i):-100;
            const output=mode&2?raw(mode===3?'post':'fft',i):-100;
            follow(input,liveIn);follow(output,liveOut);
            if(output>=maxOut[i]){maxOut[i]=output;until[i]=ms+650;}
            if(maxOut[i]>liveOut[i]){
                if(ms<until[i])waiting=Math.min(waiting,until[i]-ms);
                else {
                    maxOut[i]=Math.max(liveOut[i],maxOut[i]-.024*(ms-Math.max(drawTime,until[i])));
                    if(maxOut[i]>liveOut[i])moving=true;
                }
            }
        }
        drawTime=ms;
        clearTimeout(fallTimer);
        if(moving||isFinite(waiting))fallTimer=setTimeout(schedule,moving?16:Math.ceil(waiting));
    }
    // Monotone cubic Hermite segments in log-frequency coordinates. Horizontal
    // tangents at extrema round tips without moving or exaggerating measured peaks.
    function pathFor(x,y){
        const n=x.length, slope=new Float64Array(n);
        let a=0;
        for(let i=0;i<n-1;i++){
            const h=x[i+1]-x[i],b=(y[i+1]-y[i])/h;
            if(!i)slope[i]=b;
            else if(a*b>0){
                const k=x[i]-x[i-1];
                slope[i]=3*(h+k)/((2*h+k)/a+(h+2*k)/b);
            }
            a=b;
        }
        slope[n-1]=a;
        const path=new Path2D();
        path.moveTo(x[0],y[0]);
        for(let i=1;i<n;i++){
            const d=(x[i]-x[i-1])/3;
            path.bezierCurveTo(x[i-1]+d,y[i-1]+d*slope[i-1],x[i]-d,y[i]-d*slope[i],x[i],y[i]);
        }
        return path;
    }
    function meters(sy,tall){
        ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font='10px "DejaVu Sans",sans-serif';
        ctx.fillStyle='#9eadc1';
        for(let db=0;db>=-96;db-=12)
            if(tall||db===-12||db%24===0)ctx.fillText(String(db),right+20,sy(db));
        ctx.fillText('dBFS',right+22,bottom+14);
        for(const [x,k,label,c] of [[right+47,'in_meter','In',inputColor],[right+68,'out_meter','Out',outputColor]]){
            const db=v[':bypass']?-100:v[k]??-100, y=sy(db);
            ctx.fillStyle='#253142';ctx.fillRect(x-4,sy(0),8,sy(-96)-sy(0));
            ctx.fillStyle=c;ctx.fillRect(x-4,y,8,sy(-96)-y);
            if(db>-6){ctx.fillStyle=db>0?'#ff5255':'#ffd279';ctx.fillRect(x-4,y,8,sy(-6)-y);}
            for(const tick of [-6,-12,-24,-48,-72]){
                ctx.fillStyle='#0d121b99';ctx.fillRect(x-4,Math.round(sy(tick)),8,1);
            }
            ctx.fillStyle=db>0?'#ff5255':'#374456';ctx.fillRect(x-4,8,8,3);
            ctx.fillStyle=c;ctx.font='bold 10px "DejaVu Sans",sans-serif';
            ctx.fillText(label,x,bottom+14);
        }
    }
