// SPDX-License-Identifier: GPL-3.0-only
// One private DSP instance per page. Audio never leaves the browser.
'use strict'
let api,tracks,config
function decode(s) {
  const b=atob(s),x=new Float32Array(b.length/3)
  for(let i=0,j=0;i<x.length;i++,j+=3)
    x[i]=((b.charCodeAt(j)<<8)|(b.charCodeAt(j+1)<<16)|(b.charCodeAt(j+2)<<24))/2147483648
  return x
}
self.onmessage=({data})=>{
  try{
    if(data.wasm){
      config=data.config
      const bytes=Uint8Array.from(atob(data.wasm),c=>c.charCodeAt(0))
      api=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports
      api._initialize()
      tracks=data.tracks.map(s=>{
        const pcm=decode(s)
        if(!config.dualMono)return pcm
        if(pcm.length!==config.frames)throw Error('Incorrect mono sample length')
        const stereo=new Float32Array(2*config.frames)
        stereo.set(pcm);stereo.set(pcm,config.frames)
        return stereo
      })
      for(const src of tracks)
        if(src.length!==config.channels*config.frames+config.extra)throw Error('Incorrect sample length')
      return
    }
    const {settings,track,learnGain,inputGain}=data
    const {frames,channels,blocks,learnBlocks,meters,ports}=config
    const src=tracks[track]
    const pcm=new Float32Array(api.memory.buffer,api.input(),src.length)
    for(let i=0;i<frames*channels;i++)pcm[i]=src[i]*inputGain
    // Keep the learning level fixed even when the input trim is later changed.
    for(let i=frames*channels;i<src.length;i++)pcm[i]=src[i]*learnGain
    const values=new Float32Array(api.memory.buffer,api.controls(),ports.length)
    ports.forEach(({key},i)=>values[i]=settings[key]??0)
    const result=api.render(learnGain?1:0)
    if(!result)throw Error('DSP initialization or noise learning failed')
    const length=2*frames+meters.length*(blocks+(learnGain?learnBlocks:0))
    const wet=new Float32Array(api.memory.buffer,result,length).slice()
    if(!wet.every(Number.isFinite))throw Error('Invalid DSP output')
    const dry=src.slice(0,frames*channels)
    self.postMessage({wet,dry,track,inputGain,learnGain},[wet.buffer,dry.buffer])
  }catch(e){self.postMessage({error:e.message})}
}
