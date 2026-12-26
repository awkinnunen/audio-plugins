// Adapted for Aallokko Dynamics Shaper, 2026-12-25. GPL-2.0-or-later. See CREDITS.md.
// SPDX-License-Identifier: GPL-2.0-or-later
const fs=require('node:fs'),assert=require('node:assert/strict');
const api=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('build/model.wasm'))).exports;
api._initialize();
const data=new Float32Array(api.memory.buffer,api.init(),api.control_count()+256);
const frame=new Float32Array(api.memory.buffer,api.meters(),523);
const block=new Float32Array(256);
function configure(n,ratio,spectrum,transient=0){
  data.set([n,1,1,0,0,spectrum,0]);data.fill(50,177,201);
  for(let i=0;i<n;i++)data.set([20*1000**((i+1)/n),-24,ratio,10,80,2,0,transient,-transient,1,0,i+1],7+i*12);
  api.configure();
}
let seed=87;
function run(scale=1){
  for(let i=0;i<256;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    block[i]=(seed/2147483648-1)*.52*scale;
  }
  data.set(block,api.control_count());if(api.run(128))api.clear_levels();
  assert(data.every(Number.isFinite)&&frame.every(Number.isFinite));
}
let error=0;
for(let n=1;n<=12;n++){
  configure(n,1,n%4);
  for(let b=0;b<95;b++){
    run();
    for(let i=0;i<block.length;i++)error=Math.max(error,Math.abs(data[i+api.control_count()]-block[i]));
  }
}
assert(error<.000001);
console.log('PASS flat reconstruction 1–12, peak absolute error',error);
api.init();configure(1,1,0);
let gainError=0;
for(const gain of [-30,-6,0,6,30]){
  data[7+6]=gain;api.configure();
  // Measure the full Makeup range below the limiter, even at +30 dB.
  for(let i=0;i<80;i++)run(.05);
  for(let i=0;i<block.length;i++){
    if(!block[i])continue;
    const ratio=data[api.control_count()+i]/block[i];
    gainError=Math.max(gainError,Math.abs(20*Math.log10(ratio)-gain));
  }
}
// The 6 ms float smoother can settle a fraction of a millidecibel from target.
assert(gainError<.0005);
console.log('PASS WASM Makeup cuts and boosts at 1:1, maximum error (dB)',gainError);
for(let n=1;n<=12;n++)for(const detector of [0,1,2]){
  configure(n,5,3,n%2?12:-12);
  data[1]=detector;api.configure();
  for(let b=0;b<48;b++)run();
}
function render(mode){
   api.init();configure(6,4,mode,4);seed=100;
   const samples=[];
   for(let b=0;b<280;b++){run();samples.push(...data.subarray(api.control_count()));}
   return samples;
}
const a=render(0);
for(let i=1;i<=3;i++)assert.deepEqual(a,render(i));
assert(frame.subarray(40,281).some(x=>x>-60)&&frame.subarray(281).some(x=>x>-60));
console.log('PASS all detector modes, spectrum modes do not change output, both FFTs active');
