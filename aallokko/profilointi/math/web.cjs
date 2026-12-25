// SPDX-License-Identifier: GPL-2.0-or-later
// Compare identical WASM render loops on one thread. Spectrum runs separately.
const fs=require('node:fs'),w='build/arm-profile/';
const actual=process.argv.includes('--release');
const tags=actual?['0.2.0','current','table','0.2.1']:['current','gain','log','both','short','table'];
const repeats=actual?8:6;
function model(tag){
    if(!tag.startsWith('0.'))return fs.readFileSync(w+tag+'/model.wasm');
    const text=fs.readFileSync('dist/Aallokko-Dynamics-Shaper-'+tag+'.html','utf8');
    const blobs=text.match(/AGFzbQ[A-Za-z0-9+/=]+/g);
    if(blobs?.length!==1)throw Error('Missing or ambiguous WASM module in '+tag);
    return Buffer.from(blobs[0],'base64');
}
const processors=tags.map(tag=>{
    const a=new WebAssembly.Instance(new WebAssembly.Module(model(tag))).exports;
    a._initialize();
    return {a,mem:new Float32Array(a.memory.buffer,a.init(),a.control_count()+256)};
});
const rows=['mode,iteration,build,thread_ms'];
for (const mode of actual?[3,12,24,-3,-12]:[3,12,24]){
    const b=fs.readFileSync(w+(Math.abs(mode)===3?'bass':'linked')+'.in');
    const arr=new Float32Array(b.buffer,b.byteOffset,b.byteLength/4);
    const blocks=[];
    for(let i=0;i<32;i++)for(let j=0;j<2;j++){
        const pair=new Float32Array(256),offset=i*(153+512)+153+j*256;
        for(let k=0;k<256;k++)pair[Math.floor(k/2)+(k%2)*128]=arr[offset+k];
        blocks.push(pair);
    }
    const cfg=new Float32Array(153);
    cfg.set([Math.min(12,Math.abs(mode)),mode===24?2:1,1,0,0,0,0]);
    for(let i=0;i<cfg[0];i++)cfg.set([20*1000**((i+1)/cfg[0]),-36,3,10,80,0,0,mode<0?0:4,mode<0?0:-3,1,0,i+1],7+i*12);
    const timings=tags.map(()=>[]);
    for(let pass=-1;pass<repeats;pass++)for(let j=0;j<tags.length;j++){
        const ix=(pass+1+j)%tags.length,{a,mem}=processors[ix];
        a.init();mem.set(cfg);a.configure();
        const t=process.threadCpuUsage();
        for(let k=0;k<(pass<0?700:3000);k++){
            mem.set(blocks[k%64],153);if(a.run(128))a.clear_levels();
        }
        const u=process.threadCpuUsage(t);
        if(pass>=0){
            timings[ix].push((u.user+u.system)/1000);
            rows.push([mode,pass+1,tags[ix],timings[ix].at(-1)].join(','));
        }
    }
    console.log(mode,tags.map((tag,i)=>{
        const sorted=timings[i].sort((a,b)=>a-b);
        return tag+' '+((sorted[repeats/2-1]+sorted[repeats/2])/2).toFixed(3)+' ms';
    }).join(', '));
}
fs.writeFileSync(w+'math/'+(actual?'wasm-release':'wasm')+'.csv',rows.join('\n')+'\n');
