// SPDX-License-Identifier: GPL-2.0-or-later
class LuodeProcessor extends AudioWorkletProcessor {
    constructor({processorOptions:{module,scopePorts,count,inputPorts,bands,outputPorts,inputs,reset}}) {
        super();
        this.api=new WebAssembly.Instance(module).exports;
        this.api._initialize();
        const offset=this.api.luode_init();
        const data=new Float32Array(this.api.memory.buffer,offset,count+256);
        this.data=data;
        this.left=data.subarray(count,count+128);
        this.right=data.subarray(count+128);
        this.traces=[0,1].map(i=>new Float32Array(this.api.memory.buffer,this.api.luode_bins(i),241));
        this.output=new Float32Array(outputPorts.length);
        this.hd=new Float32Array(outputPorts.length+1+2*241);
        this.outputPorts=outputPorts;
        const apply=values=>inputPorts.forEach((idx,i)=>{data[idx]=values[i];});
        const meterRate=()=>{
            const fast=bands.some(([on,dyn,auto,speed])=>data[on]&&data[dyn]&&data[auto]&&data[speed]>50);
            this.interval=fast?1152:2048;
            this.timer=Math.min(this.timer,this.interval);
        };
        this.scopePorts=scopePorts;
        this.free=Array.from({length:3},()=>new Float32Array(4099));
        this.epoch=0;this.mode=0;this.used=0;
        this.timer=0;
        this.reset=reset;
        apply(inputs);meterRate();
        this.port.onmessage=e=>{
            const [k,v]=e.data;
            if(k==='scope'){
                this.pipe=v;this.api.luode_split(v?1:0);
                if(v)v.onmessage=({data:block})=>{
                    if(block[4096]===this.epoch&&block[4098]){
                        for(let i=0;i<62;i++)this.data[this.scopePorts[i]]=block[482+i];
                        for(let i=0;i<482;i++)this.hd[this.output.length+1+i]=block[i];
                        this.ready=true;
                    }
                    this.free.push(block);
                };
            }else if(k==='restart'){this.api.luode_init();this.resetScope(0);}
            else if(k==='display')this.api.luode_display();
            else if(k==='all'){apply(v);meterRate();}
            else if(inputPorts.includes(k)){data[k]=v;meterRate();}
        };
    }
    resetScope(mode) {
        this.mode=mode;this.epoch=(this.epoch+1)&0xffffff;
        this.used=0;this.ready=false;
        if(this.block){this.free.push(this.block);this.block=null;}
        for(let i=0;i<62;i++)this.data[this.scopePorts[i]]=-100;
    }
    analyse(mode,l,r,offset,n) {
        if(this.mode!==mode)this.resetScope(mode);
        if(!mode)return;
        let j=0;
        while(j<n){
            if(!this.used){
                this.block=this.free.pop();
                if(!this.block){this.resetScope(mode);return;}
            }
            const f=this.block, end=Math.min(n,j+1024-this.used);
            for(;j<end;j++){
                const k=this.used++;
                f[k]=l[offset+j];f[k+1024]=r[offset+j];
                f[k+2048]=this.left[j];f[k+3072]=this.right[j];
            }
            if(this.used===1024){
                f[4096]=this.epoch;f[4097]=mode;
                this.pipe.postMessage(f,[f.buffer]);
                this.used=0;this.block=null;
            }
        }
    }
    process(inputs,outputs) {
        const [l,r]=inputs[0], [a,b]=outputs[0];
        if(!l)return true;
        for(let i=0;i<l.length;i+=128){
            const n=Math.min(128,l.length-i);
            for(let j=0;j<n;j++){this.left[j]=l[i+j];this.right[j]=(r||l)[i+j];}
            this.api.luode_run(n);
            this.data[this.reset]=0;
            for(let j=0;j<n;j++){a[i+j]=this.left[j];b[i+j]=this.right[j];}
            this.timer+=n;
            const mode=this.api.luode_frame(),interval=mode?1024:this.interval;
            if(this.pipe)this.analyse(mode,l,r||l,i,n);
            if(this.timer>=interval){
                for(let j=0;j<this.output.length;j++)this.output[j]=this.data[this.outputPorts[j]];
                if(mode&&(!this.pipe||this.ready)){
                    const k=this.output.length;
                    this.hd.set(this.output);this.hd[k]=mode;
                    if(!this.pipe){
                        this.hd.set(this.traces[0],k+1);this.hd.set(this.traces[1],k+242);
                    }
                    this.ready=false;
                    this.port.postMessage(this.hd);
                }else this.port.postMessage(this.output);
                this.timer%=interval;
            }
        }
        return true;
    }
}
registerProcessor('luode-preview',LuodeProcessor);
