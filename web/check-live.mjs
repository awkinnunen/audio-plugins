// Compare the streaming adapter with the tested loop, including meter packets.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../build/web/',import.meta.url))
for(const id of (process.argv.length>2 ? process.argv.slice(2) : ['double-tracker','overglint','deusva','zam','fast'])){
  const dir=root+id+'/',read=(p)=>fs.readFileSync(dir+p)
  const wasm=read('dsp.wasm')
  function make(){
    const a=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports
    a._initialize()
    return a
  }
  const api=make()
  let key,tracks,r
  if(id==='double-tracker'){
    const html=read('base.html').toString()
    const defaults=JSON.parse(html.match(/const defaults=(\{.+?\}), meters=/)[1])
    const meters=JSON.parse(html.match(/, meters=(\[.*?\]);/)[1])
    assert.deepEqual([defaults.bass_hz,defaults.hf_hz,defaults.hf_fix],[280,8000,12])
    const source=Buffer.from(html.match(/guitar=bytes\('([^']+)'/)[1],'base64')
    const src=Float32Array.from({length:source.length/3},(_,i)=>source.readIntLE(3*i,3)/8388608)
    assert.equal(src.length,384000)
    const offline=make(),n=src.length
    new Float32Array(offline.memory.buffer,offline.input(),n).set(src)
    new Float32Array(offline.memory.buffer,offline.controls(),Object.keys(defaults).length).set(Object.values(defaults))
    const result=offline.render(n,20261219)
    r=new Float32Array(offline.memory.buffer,result,n*2+n/768*meters.length).slice()
    key={frames:n,step:768,channels:1,ports:['in','out_l','out_r',...Object.keys(defaults),...meters].map(key=>({key})),meters,defaults}
    tracks=[src]
  }else{
    key=JSON.parse(read('config.json'))
    tracks=JSON.parse(read('material.json')).tracks.map(track=>{
      const packed=Buffer.from(track,'base64')
      const channel=Float32Array.from({length:packed.length/3},(_,j)=>packed.readIntLE(j*3,3)/8388608*(id==='deusva'?10**(-18/20):1))
      if(!key.dualMono)return channel
      const stereo=new Float32Array(key.frames*2)
      stereo.set(channel);stereo.set(channel,key.frames)
      return stereo
    })
  }
  const {frames,step,channels,ports,meters,defaults}=key
  const indices=meters.map(m=>ports.findIndex(p=>p.key===m))
  const settings=Float32Array.from(ports,p=>defaults[p.key]??0)
  for(const [t,src] of tracks.entries()){
    if(id!=='double-tracker'){
      const buf=read('default'+t+'.f32')
      r=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)
    }
    const original=new Float32Array(api.memory.buffer,api.livePorts(),settings.length)
    original.set(settings)
    const stride=api.liveStart()
    if(id==='double-tracker')api.liveSeed(20261219)
    assert.equal(stride,1024)
    assert.equal(api.liveRun(0),0)
    assert.equal(api.liveRun(stride+1),0)
    const input=new Float32Array(api.memory.buffer,api.liveInput(),stride*2)
    const params=new Float32Array(api.memory.buffer,api.livePorts(),settings.length)
    let err=0,display=0
    const block=id==='fast'?128:step
    for(let i=0;i<frames;i+=block){
      const size=Math.min(block,frames-i)
      for(let c=0;c<channels;c++)input.set(src.subarray(c*frames+i,c*frames+i+size),c*stride)
      const result=api.liveRun(size)
      assert(result)
      const y=new Float32Array(api.memory.buffer,result,2*stride)
      for(let c=0;c<2;c++)for(let j=0;j<size;j++)
        err=Math.max(err,Math.abs(y[c*stride+j]-r[c*frames+i+j]))
      for(const [j,k] of indices.entries())
        display=Math.max(display,Math.abs(params[k]-r[frames*2+i/step*indices.length+j]))
    }
    console.log(id,t,'audio',err,'meters',display)
    assert(err<1e-6&&display<.001)
    if(id==='fast'){
      params[ports.findIndex(p=>p.key==='Mix')]=0
      input.fill(.25,0,stride)
      input.fill(-.15,stride)
      const y=new Float32Array(api.memory.buffer,api.liveRun(128),2*stride)
      for(let c=0;c<2;c++)for(let i=0;i<128;i++)assert.equal(y[c*stride+i],input[c*stride+i])
    }
  }
}
