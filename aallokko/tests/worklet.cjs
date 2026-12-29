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
const scalar=new WebAssembly.Module(fs.readFileSync('build/model-scalar.wasm'));
const sync=makeProcessor(scalar),live=new MonitorWorklet({processorOptions:{module:mod,cfg:cfg.slice()}});
const guards=[];
live.port.postMessage=data=>guards.push(data);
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
    if(check)assert.deepEqual(report.subarray(0,523),sync.frame);
    frames++;stamp=report[523];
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
// Include limited samples in the comparison between the parked spectrum
// and the worker analysing live output.
cfg.fill(0);cfg.fill(50,177);
cfg.set([1,1,1,0,12,3,0,20000,-24,1,10,80,0,0,0,0,1,0,1]);
check=true;start(11);
for(let i=0;i<32;i++)block(i);
assert(guards.some(e=>e.guard===11));
assert(Math.abs(sync.frame[1])<.0001&&sync.frame[522]>5);
console.log('PASS post-limiter output peak and FFT agree live and parked');

// With FFT off and the display worker stalled, a hit in the last sample
// of the frame must still be caught and reported. No pre-attenuation.
check=false;paused=true;
cfg.set([1,1,1,0,0,0,0,20000,-24,1,10,80,0,0,0,0,1,0,1]);
const ceiling=1;
const processPair=()=>live.process([[l,r]],[[a,b]]);
start(12);guards.length=0;
l.fill(1);r.fill(-.5);
for(let i=0;i<31;i++){
    processPair();assert.deepEqual(a,l);assert.deepEqual(b,r);
}
assert.deepEqual(guards,[]);
l.fill(.25);r[127]=-4;
processPair();
assert.deepEqual(a.subarray(0,127),l.subarray(0,127));
assert.deepEqual(b.subarray(0,127),r.subarray(0,127));
assert(-b[127]<=ceiling&&-b[127]>ceiling-1.3e-7);
assert.equal(a[127],-b[127]/16);
assert.deepEqual(guards,[{guard:12}]);
assert(Math.abs(live.engine.frame[1])<.0001);
assert(Math.abs(live.engine.frame[522]-20*Math.log10(4))<.0001);

// Reconfiguring the compressor and resetting meter frames must not reset
// the release. Measure 100 ms as the 1/e time constant of the linear cut.
cfg[8]=-40;ondata(live.port,cfg.slice());
const g0=a[127]/.25;
let g=g0;
r.fill(-.5);
for(let i=0;i<640;i++){
    processPair();
    for(let j=0;j<128;j++){
        assert(a[j]/.25>=g&&a[j]<=.25);g=a[j]/.25;
        assert.equal(b[j],-2*a[j]);
        if(i*128+j+1===4800)assert(Math.abs(g-(1-(1-g0)/Math.E))<.00005);
    }
}
assert.equal(g,1);assert.deepEqual(guards,[{guard:12}]);
// A left-channel hit on the very first sample, followed by larger and
// smaller peaks of either polarity. Check every sample, not the readout.
start(13);guards.length=0;
let peak=0;
for(let i=0;i<64;i++){
    for(let j=0;j<128;j++){
        const t=i*128+j;
        l[j]=4*Math.cos(.33*t);r[j]=(t%35-17)*Math.sin(.21*t);
    }
    processPair();
    if(!i)assert(a[0]>ceiling-1.3e-7&&b[0]===0);
    for(let j=0;j<128;j++){
        peak=Math.max(peak,Math.abs(a[j]),Math.abs(b[j]));
        assert(Math.abs(a[j]*r[j]-b[j]*l[j])<.000002);
    }
}
assert(peak<=ceiling);assert(guards.some(e=>e.guard===13));
start(14);l.fill(.75);r.fill(-.125);processPair();
assert.deepEqual(a,l);assert.deepEqual(b,r);
console.log('PASS no delay, linked stereo, both polarities, 100 ms release and restart, max dBFS',20*Math.log10(peak));

// Guard is independent of audio transport and has no effect on the raw peak.
ondata(live.port,{reset:15,cfg:cfg.slice(),guardOn:false});guards.length=0;
l.fill(2);r.fill(-.5);
for(let i=0;i<8;i++)processPair();
assert.deepEqual(a,l);assert.deepEqual(b,r);assert.deepEqual(guards,[]);
assert(Math.abs(live.engine.frame[1]-6.0206)<.0001);
assert.equal(live.engine.frame[1],live.engine.frame[522]);
ondata(live.port,{guardOn:true,generation:16});
for(let i=0;i<8;i++){processPair();assert.equal(a[0],1);assert.equal(b[0],-.25);}
assert.equal(live.engine.frame[1],0);assert(Math.abs(live.engine.frame[522]-6.0206)<.0001);
assert.deepEqual(guards,[{guard:16}]);
ondata(live.port,{guardOn:false,generation:17});
for(let i=0;i<8;i++)processPair();
assert.deepEqual(a,l);assert.deepEqual(b,r);assert.deepEqual(guards,[{guard:16}]);
console.log('PASS Guard bypass and re-enable, +6.02 dBFS pre, 0 dBFS post');
