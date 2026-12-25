// SPDX-License-Identifier: GPL-2.0-or-later
// Exercise the exact live processor against the synchronous meter reference.
// Simulate loss of the display consumer and repeated mid-frame starts.
const fs=require('node:fs'),assert=require('node:assert/strict');
const main=fs.readFileSync('preview/audio.js','utf8');
const code=main.slice(0,main.indexOf('@@live@@'))+fs.readFileSync('preview/live.js','utf8');
const mod=new WebAssembly.Module(fs.readFileSync('build/model.wasm'));
const {makeProcessor,MonitorWorklet,analyserWorker}=Function('globalThis',code+';return {makeProcessor,MonitorWorklet,analyserWorker};')({AudioWorkletProcessor:class{
    constructor(){this.port={};}
}});
const cfg=new Float32Array(201);cfg.fill(50,177);
cfg.set([3,1,1,0,-1.5,3,0,160,-22,2.5,18,120,2,2,-2,3,1,0,1,1400,-27,3,10,80,2,2,4,2,1,0,2,20000,-38,3,4,62,1.5,1.5,-5,0,1,0,3]);
const sync=makeProcessor(mod),live=new MonitorWorklet({processorOptions:{module:mod,cfg:cfg.slice()}});
const l=new Float32Array(128),r=l.slice(),a=l.slice(),b=l.slice();
const ondata=(t,data)=>t.onmessage({data});
let frames=0,stamp=0,check=true,paused=false;
const queue=[];
const input={postMessage(buffer,transfer){
    assert(buffer.buffer.byteLength<=20*1024);
    const copy=structuredClone(buffer,{transfer});
    if(paused)queue.push(copy);else ondata(output,copy);
}};
const output={postMessage(buffer,transfer){ondata(input,structuredClone(buffer,{transfer}));}};
analyserWorker(mod,output,report=>{
    assert(report.buffer.byteLength<2200);
    if(check)assert.deepEqual(report.subarray(0,522),sync.frame);
    frames++;stamp=report[522];
});
ondata(live.port,{pipe:input});
function start(id){
    sync.api.init();sync.apply(cfg);
    ondata(live.port,{reset:id,cfg:cfg.slice()});
}
function block(j){
    for(let i=0;i<128;i++){const t=128*j+i;l[i]=.45*Math.sin(t*.028);r[i]=.28*Math.cos(t*.17);}
    sync.l.set(l);sync.r.set(r);const ready=sync.api.run(128);
    live.process([[l,r]],[[a,b]]);
    assert.deepEqual(a,sync.l);assert.deepEqual(b,sync.r);
    if(ready)sync.api.clear_levels();
}
for(let k=0;k<7;k++){
    cfg[151]=k;cfg[152]=2;start(k+1);
    for(let i=0;i<197;i++)block(i);
    assert.equal(stamp,k+1);
}
assert.equal(frames,7*24);
check=false;paused=true;
for(let i=0;i<260;i++)block(i);
assert.equal(queue.length,3);paused=false;
for(const packet of queue)ondata(output,packet);
start(10);for(let i=0;i<64;i++)block(i);
assert.equal(stamp,10);
console.log('PASS worklet vs synchronous DSP and FFT, all monitors, 3 bounded buffers, no audio loss while display stalled');
