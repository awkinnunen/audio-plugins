// SPDX-License-Identifier: GPL-2.0-or-later
// Live packets hold 40 meters, pre-Guard peak, generation and sequence, then
// 1024 frames of input/output stereo. Return buffers to the audio thread.
// Drop only visual frames when the display falls behind.
class MonitorWorklet extends (globalThis.AudioWorkletProcessor||Object) {
    constructor({processorOptions:{module,cfg}}){
        super();
        this.engine=makeProcessor(module);
        this.pool=Array.from({length:3},()=>new Float32Array(43+4096));
        this.pendingPeak=-100;
        this.pos=this.generation=this.serial=0;
        this.pipe=null;
        this.apply(cfg);
        this.port.onmessage=e=>{
            const data=e.data;
            if(data.pipe){
                this.pipe=data.pipe;
                this.pipe.onmessage=event=>this.pool.push(event.data);
            }else if(data.reset){
                // A stop can interrupt a partially filled display packet.
                if(this.pos&&this.frame)this.pool.push(this.frame);
                this.frame=null;this.dirty=false;
                this.engine.api.init();this.generation=data.reset;
                this.engine.api.set_guard(data.guardOn!==false);
                this.pendingPeak=-100;
                this.pos=this.serial=0;this.apply(data.cfg);
            }else if(typeof data.guardOn==='boolean'){
                this.generation=data.generation;
                this.engine.api.set_guard(data.guardOn);
                if(this.pos)this.dirty=true;
            }else this.apply(data);
        };
    }
    apply(cfg){
        const mask=cfg[6]?0:cfg[5];
        if(this.pos&&mask!==this.mask)this.dirty=true;
        this.mask=mask;
        cfg[5]=0; // the worker owns the live display FFT
        this.engine.apply(cfg);
    }
    process(inputs,outputs){
        const l=inputs[0][0],r=inputs[0][1]||l;
        if(!l)return true;
        const x=outputs[0][0],y=outputs[0][1],proc=this.engine;
        for(let i=0;i<l.length;){
            const n=Math.min(128,l.length-i,1024-this.pos);
            if(!this.pos)this.frame=this.pool.pop();
            const frame=this.frame,j0=43+this.pos;
            for(let j=0;j<n;j++){
                proc.l[j]=l[i+j];proc.r[j]=r[i+j];
                if(frame&&this.mask){
                    frame[j0+j]=proc.l[j];frame[j0+1024+j]=proc.r[j];
                }
            }
            const ready=proc.api.run(n);
            for(let j=0;j<n;j++){
                x[i+j]=proc.l[j];y[i+j]=proc.r[j];
                if(frame&&this.mask){
                    frame[j0+2048+j]=proc.l[j];frame[j0+3072+j]=proc.r[j];
                }
            }
            this.pos+=n;i+=n;
            if(ready){
                this.pos=0;this.serial++;
                // A short hit must reach the indicator even if the display
                // worker has no free buffers. Release alone sends no flashes.
                if(proc.api.guard_hit())this.port.postMessage({guard:this.generation});
                this.pendingPeak=Math.max(this.pendingPeak,proc.frame[522]);
                if(frame&&this.pipe){
                    for(let k=0;k<40;k++)frame[k]=proc.frame[k];
                    frame[2]=this.dirty?0:this.mask;
                    frame[40]=this.pendingPeak;frame[41]=this.generation;frame[42]=this.serial;
                    this.pendingPeak=-100;
                    this.pipe.postMessage(frame,[frame.buffer]);
                }else if(frame)this.pool.push(frame);
                this.frame=null;this.dirty=false;proc.api.clear_levels();
            }
        }
        return true;
    }
}
function analyserWorker(module,pipe,display){
    const api=new WebAssembly.Instance(module).exports;
    api._initialize();api.init();
    const src=new Float32Array(api.memory.buffer,api.analysis_input(),4096);
    const fft=new Float32Array(api.memory.buffer,api.meters()+4*40,482);
    const report=new Float32Array(524);
    let last=0,generation=-1;
    pipe.onmessage=e=>{
        const packet=e.data;
        const changed=packet[41]!==generation||packet[42]!==last+1;
        generation=packet[41];last=packet[42];
        for(let k=0;k<40;k++)report[k]=packet[k];
        if(packet[2])src.set(packet.subarray(43));
        api.analyse_frame(packet[2],changed);
        report.set(fft,40);report[522]=packet[40];report[523]=generation;
        pipe.postMessage(packet,[packet.buffer]);
        display(report);
    };
}
function attachDisplay(node){
    const {port1,port2}=new MessageChannel();
    let lastDraw=0;
    const show=data=>{
        if(!track||!visible||document.hidden||data[523]!==generation)return;
        const now=performance.now();
        setLevels(data,now);
        if(now-lastDraw<33)return;
        lastDraw=now;schedule();
        const t=Math.max(0,ctxAudio.currentTime-started);
        progress.style.transform='scaleX('+(t/track.buffer.duration%1)+')';
    };
    const source=analyserWorker.toString()+';onmessage=e=>analyserWorker(e.data.module,e.data.pipe,r=>postMessage(r));';
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    try{
        const worker=new Worker(url);
        worker.onmessage=e=>show(e.data);
        worker.onerror=()=>{$('.error').textContent='Spectrum unavailable. Reload the page to retry.';};
        worker.postMessage({module,pipe:port2},[port2]);
        node.displayWorker=worker;
    }catch(error){
        // A browser may disable workers in local pages. Analysis can also
        // run on the UI thread, still isolated from sound generation.
        analyserWorker(module,port2,show);
    }finally{URL.revokeObjectURL(url);}
    node.port.postMessage({pipe:port1},[port1]);
}
// Monitor gain comes first. The playback safety curve alone rounds very
// high peaks. It cannot change the measured output or the LV2 signal.
function protection(context){
    const stage=context.createWaveShaper(),curve=new Float32Array(8193);
    for(let i=0;i<curve.length;i++){
        const x=i/4096-1,t=Math.max(0,Math.abs(x)-.9);
        curve[i]=x-Math.sign(x)*5*t*t;
    }
    stage.curve=curve;
    return stage;
}
function playbackBuffer(ctx,channels){
    const n=channels[0].length,buffer=ctx.createBuffer(2,n,48000);
    // Taper the loop seam in the playback copy, preserving the user's file.
    const fade=Math.min(72,Math.floor(n/10));
    for(let i=0;i<2;i++){
        const out=buffer.getChannelData(i);out.set(channels[i]);
        for(let j=0;j<fade;j++){
            const t=j/fade,w=t*t*(3-2*t);
            out[j]*=w;out[n-j-1]*=w;
        }
    }
    return buffer;
}
