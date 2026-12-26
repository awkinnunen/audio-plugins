// SPDX-License-Identifier: GPL-3.0-only
// Only the browser's decoded PCM enters the effect. Each instance has its
// own WASM memory and keeps its filter, detector and delay state across blocks.
class LiveEffect extends AudioWorkletProcessor {
  constructor({processorOptions:o}){
    super()
    this.dsp=new WebAssembly.Instance(o.module).exports
    this.dsp._initialize()
    this.keys=o.keys
    this.indices=o.meters.map(k=>o.keys.indexOf(k))
    this.meters=new Float32Array(this.indices.length)
    this.learn=o.keys.indexOf('learn')
    this.monoIn=o.monoIn
    this.limit=1
    this.ticks=0
    this.enabled=false
    this.remaining=0
    this.configure(o.settings,true)
    this.port.onmessage=({data:d})=>{
      if(d.settings)this.configure(d.settings,d.reset)
      if(d.seek)this.fadeIn=1440
      if(d.learn&&this.learn>=0)this.values[this.learn]=1
      if(d.play!==undefined)this.enabled=d.play
      if(d.frames!==undefined)this.remaining=Math.min(300*48000,Math.max(0,d.frames))
    }
  }
  configure(s,reset){
    const api=this.dsp
    const values=new Float32Array(api.memory.buffer,api.livePorts(),this.keys.length)
    for(let i=0;i<values.length;i++){
      const v=s.values[this.keys[i]]
      if(Number.isFinite(v))values[i]=v
    }
    this.bypass=s.bypass
    this.mono=s.mono
    this.gain=s.gain
    if(!reset){
      if(api.liveSeed)api.liveSeed(s.seed)
      return
    }
    this.stride=api.liveStart()
    if(api.liveSeed)api.liveSeed(s.seed)
    if(this.stride!==1024)throw Error('Effect unavailable')
    this.values=new Float32Array(api.memory.buffer,api.livePorts(),this.keys.length)
    this.pcm=new Float32Array(api.memory.buffer,api.liveInput(),2*this.stride)
    this.wet=null
    this.limit=1
    this.blend=this.bypass?0:1
    this.fadeIn=0
  }
  process(inputs,outputs){
    const [left,right]=outputs[0], a=inputs[0][0], b=inputs[0][1]||a
    if(!this.enabled||!a||!this.remaining)return true
    const n=Math.min(a.length,this.remaining)
    if(n>this.stride||b.length<n||left.length<n||right.length<n)return false
    const x=this.pcm, stride=this.stride
    for(let i=0;i<n;i++){
      const l=Number.isFinite(a[i])?Math.max(-1,Math.min(1,a[i])):0
      const r=Number.isFinite(b[i])?Math.max(-1,Math.min(1,b[i])):0
      x[i]=(this.monoIn?(l+r)*.5:l)*this.gain
      x[stride+i]=(this.monoIn?(l+r)*.5:r)*this.gain
    }
    if(this.fadeIn){
      // Some media resamplers still emit the previous position after seeked.
      // Drain 25 ms before feeding the delay lines, then fade in over 5 ms.
      const count=Math.min(n,this.fadeIn)
      for(let i=0;i<count;i++){
        const gain=Math.max(0,1-(this.fadeIn-i)/240)
        x[i]*=gain
        x[stride+i]*=gain
      }
      this.fadeIn-=count
    }
    const ptr=this.dsp.liveRun(n)
    if(!ptr)throw Error('Invalid audio block')
    if(!this.wet)this.wet=new Float32Array(this.dsp.memory.buffer,ptr,2*stride)
    if(this.learn>=0)this.values[this.learn]=0
    const target=this.bypass?0:1
    for(let i=0;i<n;i++){
      this.blend+=(target-this.blend)*.005
      const w=this.blend, d=1-w
      const l=(this.wet[i]*w+x[i]*d)/this.gain
      const r=(this.wet[stride+i]*w+x[stride+i]*d)/this.gain
      if(!Number.isFinite(l)||!Number.isFinite(r))continue
      const peak=Math.max(Math.abs(l),Math.abs(r))
      this.limit=Math.min(this.limit+(1-this.limit)*.0001,1.2/Math.max(.001,peak))
      const scale=.70*this.limit*Math.min(1,(this.remaining-i)/240)
      left[i]=(this.mono?(l+r)*.5:l)*scale
      right[i]=(this.mono?(l+r)*.5:r)*scale
    }
    this.remaining-=n
    this.ticks+=n
    if(this.indices.length&&this.ticks>=768){
      this.ticks=0
      for(let j=0;j<this.indices.length;j++)this.meters[j]=this.values[this.indices[j]]
      this.port.postMessage(this.meters)
    }
    return true
  }
}
registerProcessor('live-effect',LiveEffect)
