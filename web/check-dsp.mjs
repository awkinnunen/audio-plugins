// Exercise the WebAssembly exports against each matching Linux LV2 build.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const cases={
  overglint:[{}, {dyno_route:1,dyno_amount:87,exciter:112,output:-4}, {mix:0,dyno_amount:0}, {mode:0,enable_low:1,dyno_route:0,threshold_mid:4,dyno_on_low:1}],
  zam:[{}, {linked:2,bassmono:1,thr2:-18,listen2:1}, {linked:0,rat1:17,att1:1,stereodet:0}, {toggle3:0,xover1:260,xover2:4800,globalgain:2},
       {xover1:160,xover2:1800}, {xover1:20,xover2:20}, {xover1:14000,xover2:14000},
       {xover1:3250,xover2:4334,listen1:1}, {xover1:96,xover2:128,listen2:1},
       {xover1:20,xover2:14000}, {xover1:14000,xover2:20}],
  deusva:[{}, {listen:1}, {reduction:25,release:62,sensitivity:4}, {learned:true}, {learned:true,listen:1,hum:14}, {trim:0}]
}
function diff(x,y){
  let peak=0
  for(let i=0;i<x.length;i++){
    peak=Math.max(peak,Math.abs(x[i]-y[i]))
    if(!Number.isFinite(peak)) throw Error('Non-finite value at '+i)
  }
  return peak
}
for(const [id,settings] of Object.entries(cases)){
  process.chdir(fileURLToPath(new URL('../build/web/'+id+'/',import.meta.url)))
  const data=JSON.parse(fs.readFileSync('material.json'))
  const cfg=JSON.parse(fs.readFileSync('config.json'))
  const api=(await WebAssembly.instantiate(fs.readFileSync('dsp.wasm'))).instance.exports
  api._initialize()
  const n=cfg.frames*2
  for(const [t,str] of data.tracks.entries()){
    const raw=Buffer.from(str,'base64')
    const src=new Float32Array(raw.length/3)
    for(let i=0;i<src.length;i++)src[i]=raw.readIntLE(3*i,3)/8388608
    let extremes
    for(const [k,s] of settings.entries()){
      const gain=Math.pow(10,(s.trim??(id==='deusva'?-18:0))/20)
      const input=src.map(x=>x*gain)
      const params=Float32Array.from(cfg.ports,p=>s[p.key]??cfg.defaults[p.key]??0)
      const inst=spawnSync('./reference',['./reference.so',s.learned?'1':'0'],{input:Buffer.concat([Buffer.from(input.buffer),Buffer.from(params.buffer)]),maxBuffer:8000000})
      assert.equal(inst.status,0,inst.stderr.toString())
      const native=new Float32Array(inst.stdout.buffer,inst.stdout.byteOffset,inst.stdout.length/4)
      new Float32Array(api.memory.buffer,api.input(),input.length).set(input)
      new Float32Array(api.memory.buffer,api.controls(),params.length).set(params)
      const start=performance.now(),p=api.render(s.learned?1:0)
      assert(p)
      const ms=performance.now()-start
      const wasm=new Float32Array(api.memory.buffer,p,n+(cfg.blocks+(s.learned?cfg.learnBlocks:0))*cfg.meters.length).slice()
      const a=diff(wasm.subarray(0,n),native),m=diff(wasm.subarray(n),native.subarray(n))
      const q=api.render(s.learned?1:0)
      assert.equal(diff(wasm,new Float32Array(api.memory.buffer,q,wasm.length)),0)
      console.log(id,t,k,'audio',a.toPrecision(3),'meters',m.toPrecision(3),'render',ms.toFixed(1)+' ms')
      if(id==='zam'?(a>1e-6||m>0.001):(a!==0||m!==0))process.exitCode=1
      if(id==='zam'){
        if(s.xover1===20&&s.xover2===14000)extremes=wasm
        if(s.xover1===14000&&s.xover2===20)assert.equal(diff(extremes,wasm),0,'sorted splits')
        if(s.xover1===160&&s.xover2===1800){
          // Preserve audio and all meter frames at the previous demo's settings.
          const digest=t===0?'63d6a09585792ec67a7d490c522cbe767f8fac0c5cfa30a9f41c8071f3c01f41':
            'c288c2ae77ebb049f7c491417395a56530b7c93e712dc5f9ce6d809873a764bc'
          assert.equal(createHash('sha256').update(wasm).digest('hex'),digest)
        }
      }
      if(k===0)fs.writeFileSync('default'+t+'.f32',Buffer.from(wasm.buffer))
    }
  }
}
