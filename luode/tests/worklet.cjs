// SPDX-License-Identifier: GPL-2.0-or-later
// Drive real worklet and worker code with transferable blocks. Compare audio
// and completed spectra against an instance calculating both synchronously.
const fs=require('node:fs'),assert=require('node:assert/strict');
const text=file=>fs.readFileSync(file,'utf8');
const schema=JSON.parse(text('build/schema.json')),keys=schema.keys;
const inputPorts=schema.inputs.map(p=>keys.indexOf(p.symbol));
const outputPorts=schema.outputs.map(p=>keys.indexOf(p.symbol));
const scopePorts=['fft','post'].flatMap(prefix=>[keys.indexOf(prefix+'_20hz'),
    ...Array.from({length:30},(_,i)=>keys.indexOf(prefix+i))]);
assert(scopePorts.every(i=>i>=0));
const audio=Function('AudioWorkletProcessor','registerProcessor',text('preview/processor.js')+';return LuodeProcessor;')(
    class {constructor(){this.port={postMessage(){}};}},()=>{});
const worker=Function(text('preview/worker.js')+';return analyseBlocks;')();
const simd=new WebAssembly.Module(fs.readFileSync('build/luode.wasm'));
const scalar=new WebAssembly.Module(fs.readFileSync('build/luode-scalar.wasm'));
const reference=new WebAssembly.Instance(scalar).exports;
reference._initialize();
const base=reference.luode_init(),n=keys.length,mem=reference.memory.buffer;
const io=new Float32Array(mem,base,n+256),left=io.subarray(n,n+128),right=io.subarray(n+128);
const bins=[0,1].map(i=>new Float32Array(mem,reference.luode_bins(i),241));
const opts={count:n,inputPorts,outputPorts,scopePorts,inputs:schema.inputs.map(p=>p.default),bands:[],reset:keys.indexOf('reset_peak')};
const proc=new audio({processorOptions:{...opts,module:simd}});
const send=(k,v)=>proc.port.onmessage({data:[k,v]});
const pending=[];
let stall=false,frames=0;
const toWorklet={postMessage(data,transfer){
    if(data[4098]&&data[4096]===proc.epoch){
        for(let i=0;i<2;i++)assert.deepEqual(data.subarray(i*241,i*241+241),bins[i]);
        for(let i=0;i<62;i++)assert.equal(data[482+i],io[scopePorts[i]]);
        frames++;
    }
    toWorker.onmessage({data:structuredClone(data,{transfer})});
}};
const toWorker={postMessage(data,transfer){
    const packet={data:structuredClone(data,{transfer})};
    if(stall)pending.push(packet);else toWorklet.onmessage(packet);
}};
worker(simd,toWorklet);send('scope',toWorker);
const l=new Float32Array(128),r=l.slice(),a=l.slice(),b=l.slice();
function start(mode){
    reference.luode_init();send('restart',0);
    const controls={spectrum:mode,lp_on:1,lp_freq:8300,b3_gain:5};
    const values=schema.inputs.map(p=>controls[p.symbol]??p.default);
    inputPorts.forEach((k,i)=>io[k]=values[i]);
    send('all',values);send('display',1);reference.luode_display();
}
function block(j){
    for(let i=0;i<128;i++){l[i]=.28*Math.sin(.024*(128*j+i));r[i]=.37*Math.cos(.137*(128*j+i));}
    left.set(l);right.set(r);reference.luode_run(128);
    proc.process([[l,r]],[[a,b]]);
    assert.deepEqual(a,left);assert.deepEqual(b,right);
}
for(const mode of [1,2,3]){
    start(mode);
    for(let j=0;j<320;j++)block(j);
}
assert.equal(frames,3*39);
stall=true;
for(let j=0;j<116;j++)block(j);
assert.equal(pending.length,3);assert.equal(proc.free.length,0);
start(3);stall=false;
for(const packet of pending)toWorklet.onmessage(packet);
assert(!proc.ready);assert.equal(proc.free.length,3);
for(let j=0;j<80;j++)block(j);
assert.equal(frames,126);
console.log('PASS SIMD vs scalar, 126 exact paired or single frames, 3 bounded buffers, delayed replies dropped, audio unchanged');
