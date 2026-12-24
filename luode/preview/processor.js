// SPDX-License-Identifier: GPL-2.0-or-later
class LuodeProcessor extends AudioWorkletProcessor {
    constructor({processorOptions:{module,count,inputPorts,bands,outputPorts,inputs,reset}}) {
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
        this.timer=0;
        this.reset=reset;
        apply(inputs);meterRate();
        this.port.onmessage=e=>{
            const [k,v]=e.data;
            if(k==='restart')this.api.luode_init();
            else if(k==='display')this.api.luode_display();
            else if(k==='all'){apply(v);meterRate();}
            else if(inputPorts.includes(k)){data[k]=v;meterRate();}
        };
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
            if(this.timer>=interval){
                for(let j=0;j<this.output.length;j++)this.output[j]=this.data[this.outputPorts[j]];
                if(mode){
                    const k=this.output.length;
                    this.hd.set(this.output);this.hd[k]=mode;
                    this.hd.set(this.traces[0],k+1);this.hd.set(this.traces[1],k+242);
                    this.port.postMessage(this.hd);
                }else this.port.postMessage(this.output);
                this.timer%=interval;
            }
        }
        return true;
    }
}
registerProcessor('luode-preview',LuodeProcessor);
