// SPDX-License-Identifier: GPL-3.0-only
const $=s=>document.querySelector(s)
const play=$('#play'),pos=$('#pos'),time=$('#time')
const material=JSON.parse($('#material').textContent)
const {id,frames,channels,meters,step,blocks,ports,defaults}=cfg
const isNoise=id==='deusva',isZam=id==='zam'
const rate=48000,linear=db=>10**(db/20)
const pressed=(button,v)=>button.setAttribute('aria-pressed',String(!!v))
let values={...defaults},bypass=false,mono=false,track=0,matched=true,noiseOnly=false
let clip=null,loop=null,context,session=null,cursor=0,fold,animation
let loading=false,pending=false,scheduled=false,worker,learnGain=0,calibration=null,requestId=0
let generation=0, audition=null
const surface=$('#surface')
const icon={find(selector){
  const found=Array.from(surface.querySelectorAll(selector))
  found.each=cb=>found.forEach(el=>cb.call(el))
  found.toArray=()=>found
  return found
}}
const data={}
function update(symbol,value){
  editor({type:'change',symbol,value,data,icon},host)
}
const host={set_port_value(key,value){
  if(key==='learn'){learn();return}
  if(!Object.hasOwn(defaults,key)||!Number.isFinite(value))return
  values[key]=value
  refresh()
}}
const controls=()=>Object.entries({...values,':bypass':+bypass}).map(([symbol,value])=>({symbol,value}))
const initialMeters=meters.map(symbol=>({symbol,value:
  symbol==='floor_db'?material.profile[8]:symbol==='status'?2:
    symbol.startsWith('out')?-56:id==='overglint'?-72:0}))
editor({type:'start',ports:[...controls(),...initialMeters],data,icon},host)
const power=$('[mod-role="bypass"]')
power.onclick=()=>{
  bypass=!bypass
  setPower()
  if(audition?.active)audition.update()
  else if(clip)makeLoop()
}
function setPower(){
  if(isNoise){
    $('.uv-led').classList.toggle('off',bypass)
    pressed(power,!bypass)
    $('.uv-listen').disabled=bypass
    update('listen',bypass?0:values.listen)
    $('.uv-learn').disabled=bypass||!!calibration
  }else if(isZam){
    pressed(power,bypass)
    power.textContent=bypass?'Bypassed':'Bypass'
  }else update(':bypass',+bypass)
}
function mountFaders(){
  for(const node of surface.querySelectorAll('[mod-role="input-control-port"]')){
    const key=node.getAttribute('mod-port-symbol')
    const p=ports.find(port=>port.key===key)
    function set(n){
      const v=Math.max(p.min,Math.min(p.max,n))
      host.set_port_value(key,v)
      update(key,v)
      node.sync()
    }
    if(node.matches('select')){
      node.sync=()=>node.value=values[key]
      node.onchange=()=>set(+node.value)
    }else if(node.matches('button')){
      node.sync=()=>pressed(node,values[key])
      node.onclick=()=>set(+!values[key])
    }else{
      const input=document.createElement('input')
      const band=node.closest('.za-group')?.querySelector('h3').textContent||''
      input.type='range'
      input.min=0;input.max=1000;input.step=1
      input.setAttribute('aria-label',(band+' '+node.title).trim())
      input.setAttribute('aria-orientation','vertical')
      node.append(input)
      const scale=t=>p.log?p.min*(p.max/p.min)**t:p.min+(p.max-p.min)*t
      const ratio=v=>p.log?Math.log(v/p.min)/Math.log(p.max/p.min):(v-p.min)/(p.max-p.min)
      node.sync=()=>{
        const v=values[key]
        input.value=1000*ratio(v)
        const unit=node.parentNode.querySelector('small').textContent
        input.setAttribute('aria-valuetext',node.nextElementSibling.textContent+' '+unit)
        node.style.setProperty('--pos',ratio(v)*100+'%')
      }
      input.oninput=()=>{
        const v=scale(input.value/1000)
        set(key.startsWith('xover')?Math.round(v):+v.toFixed(key.startsWith('rat')?2:1))
      }
      input.ondblclick=()=>set(defaults[key])
      input.onkeydown=e=>{
        if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key))return
        e.preventDefault()
        const amount=key.startsWith('xover')?(e.shiftKey?1:10):(e.shiftKey?0.1:1)
        set(+(values[key]+(/Up|Right/.test(e.key)?amount:-amount)).toFixed(2))
      }
    }
    node.sync()
  }
}
if(isZam)mountFaders()
if(isNoise){
  power.setAttribute('role','button')
  power.setAttribute('aria-label','Deusva active')
  power.tabIndex=0
  power.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();power.click()}}
  $('.uv-learn').title='Learn two seconds of background noise from this take'
  $('#match').onclick=()=>{matched=!matched;pressed($('#match'),matched);refresh()}
  $('#quiet').onclick=()=>{
    noiseOnly=!noiseOnly
    pressed($('#quiet'),noiseOnly)
    if(clip)makeLoop(true)
  }
}
function learn(){
  if(audition?.active){audition.learn();return}
  if(calibration||bypass||!clip)return
  requestId++
  calibration={start:performance.now()}
  learnGain=matched?linear(-18):1
  update('listen',0)
  values.listen=0
  update('status',1)
  surface.inert=true
  $('#match').disabled=true
  $('#profile').textContent='Learning from the recorded pause…'
  refresh()
}
function finishLearning(result){
  const token=calibration
  function tick(){
    if(!token||calibration!==token)return
    const seconds=(performance.now()-token.start)/1000
    if(seconds<2){
      const j=Math.min(cfg.learnBlocks-2,Math.floor(seconds*rate/step))
      update('progress',result.wet[2*frames+(blocks+j)*meters.length+1])
      requestAnimationFrame(tick)
      return
    }
    calibration=null
    surface.inert=false
    $('#match').disabled=false
    $('#profile').textContent='Profile from this take · Reset restores the Dwarf profile'
    accept(result)
  }
  tick()
}
function inputGain(){return isNoise&&matched?linear(-18):1}
function fail(error){
  stop()
  $('#error').hidden=false
  $('#error').textContent='Audio unavailable. '+error+' Try reloading this demo.'
  play.disabled=true
  loading=false
}
function refresh(){
  if(audition?.active){audition.update();return}
  pending=true
  if(!scheduled){
    scheduled=true
    queueMicrotask(()=>{scheduled=false;render()})
  }
}
function render(){
  if(!pending||loading)return
  pending=false;loading=true
  const serial=requestId
  surface.setAttribute('aria-busy','true')
  worker.onmessage=({data:result})=>{
    if(result.error){fail(result.error);return}
    loading=false
    if(serial===requestId){
      if(calibration)finishLearning(result)
      else accept(result)
    }
    render()
  }
  worker.postMessage({settings:values,track,learnGain,inputGain:inputGain()})
}
function accept(result){
  const changed=clip&&clip.track!==result.track
  clip=result
  play.disabled=false
  surface.setAttribute('aria-busy','false')
  makeLoop(changed)
}
function makeLoop(rewind=false){
  const offset=noiseOnly?Math.round(8.45*rate):0
  const n=noiseOnly?Math.round(2.95*rate):frames
  // The boosted pause is a separate, bounded playback buffer. The loud riff
  // is never connected to the extra gain, even during a seek or a crossfade.
  const buffer=new AudioBuffer({length:n,sampleRate:rate,numberOfChannels:2})
  const trim=linear(material.trim+(noiseOnly?32:0))
  let peak=0
  for(let c=0;c<2;c++){
    const channel=buffer.getChannelData(c)
    const src=clip.dry.subarray(Math.min(c,channels-1)*frames+offset)
    const fx=clip.wet.subarray(c*frames+offset)
    for(let i=0;i<n;i++){
      const ramp=noiseOnly?Math.min(1,i/480,(n-1-i)/480):1
      const wet=fx[i]/clip.inputGain
      peak=Math.max(peak,Math.abs(src[i]),Math.abs(wet))
      channel[i]=(bypass?src[i]:wet)*ramp
    }
    // Let long reverb tails fall to zero at the end of the built-in loop.
    if(material.fadeOut&&!bypass){
      const fade=Math.min(n,Math.max(2,Math.round(material.fadeOut*rate)))
      for(let i=0;i<fade;i++)channel[n-1-i]*=Math.sin(i*Math.PI/(2*(fade-1)))**2
    }
  }
  const gain=Math.min(trim,.88/Math.max(peak,1e-8))
  $('#notice').hidden=gain===trim
  $('#notice').textContent='Playback trimmed by '+(20*Math.log10(trim/gain)).toFixed(1)+' dB to prevent clipping.'
  const t=rewind?0:position()
  loop={buffer,offset,gain,seconds:n/rate}
  pos.max=loop.seconds
  cursor=t%loop.seconds
  if(session)start(cursor)
  show()
}
function position(){
  return session?Math.max(0,context.currentTime-session.origin)%session.duration:cursor
}
function show(){
  if(!loop)return
  const t=position()
  pos.value=t
  pos.style.setProperty('--played',(100*t/loop.seconds)+'%')
  time.textContent=t.toFixed(1)+' / '+loop.seconds.toFixed(1)+' s'
  pos.setAttribute('aria-valuetext',t.toFixed(1)+' seconds')
  if(calibration)return
  const frame=Math.min(blocks-1,Math.floor((loop.offset+t*rate)/step))
  if(isNoise&&clip.lastBypass===bypass)return
  clip.lastBypass=bypass
  for(let j=0;j<meters.length;j++){
    const key=meters[j],raw=clip.wet[2*frames+frame*meters.length+j]
    const value=!bypass||isNoise?raw:key.startsWith('gr')?0:isZam?-56:-72
    update(key,value)
  }
  if(isNoise)setPower()
}
function tick(){
  if(!session)return
  show()
  animation=requestAnimationFrame(tick)
}
function retire(){
  if(!session)return
  const when=context.currentTime
  session.gain.gain.cancelScheduledValues(when)
  session.gain.gain.setTargetAtTime(0,when,.004)
  session.src.stop(when+.04)
  cancelAnimationFrame(animation)
  session=null
}
function stop(){
  audition?.pause()
  generation++
  cursor=position()
  retire()
  play.textContent='▶ Play'
  document.body.classList.remove('playing')
}
function start(at){
  retire()
  const src=context.createBufferSource(), gain=context.createGain()
  src.buffer=loop.buffer
  src.loop=true
  src.connect(gain);gain.connect(fold)
  const when=context.currentTime
  gain.gain.value=0
  gain.gain.setTargetAtTime(loop.gain,when,.004)
  src.start(when,at)
  session={src,gain,origin:when-at,duration:loop.seconds}
  play.textContent='Ⅱ Pause'
  document.body.classList.add('playing')
  tick()
}
function announce(type,height){
  if(parent!==window)parent.postMessage({type,id,height},'*')
}
play.onclick=async()=>{
  if(session){stop();return}
  const run=++generation
  announce('demo-play')
  try{
    if(!context){
      context=new AudioContext()
      fold=context.createGain()
      fold.channelCountMode='explicit'
      fold.connect(context.destination)
    }
    await context.resume()
    if(generation!==run)return
    fold.channelCount=mono?1:2
    start(cursor)
  }catch(e){fail(e.message)}
}
pos.oninput=()=>{
  cursor=+pos.value
  if(session)start(cursor%loop.seconds)
  show()
}
if(!isNoise)$('#mono').onclick=()=>{
  mono=!mono
  pressed($('#mono'),mono)
  if(fold)fold.channelCount=mono?1:2
  if(audition.active)audition.update()
}
$('#restore').onclick=()=>{
  requestId++
  values={...defaults}
  bypass=false
  if(isNoise){
    calibration=null
    learnGain=0;matched=true;noiseOnly=false
    surface.inert=false
    $('#match').disabled=false
    $('#profile').textContent='Dwarf profile · Saved with the pedalboard'
    pressed($('#match'),true);pressed($('#quiet'),false)
  }else{
    mono=false
    pressed($('#mono'),false)
    if(fold)fold.channelCount=2
  }
  for(const {symbol,value} of controls())update(symbol,value)
  if(isZam)surface.querySelectorAll('[mod-role="input-control-port"]').forEach(el=>el.sync())
  setPower()
  if(audition.active){
    if(isNoise)initialMeters.forEach(m=>update(m.symbol,m.value))
    audition.update(true)
  }
  else refresh()
}
window.stopDemo=stop
window.addEventListener('pagehide',stop)
window.addEventListener('message',e=>{
  if(e.source===parent&&e.data?.type==='demo-stop')stop()
})
new ResizeObserver(()=>announce('demo-fit',Math.ceil($('main').getBoundingClientRect().height+24))).observe($('main'))
try{
  const url=URL.createObjectURL(new Blob([$('#worker').textContent],{type:'text/javascript'}))
  try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
  worker.onerror=e=>fail(e.message)
  worker.postMessage({config:cfg,wasm:$('#dsp').textContent,tracks:material.tracks})
  setPower()
  refresh()
}catch(e){fail(e.message)}

function resetInput(){
  requestId++
  pending=false
  surface.setAttribute('aria-busy','false')
  if(!isNoise)return
  calibration=null
  learnGain=0
  surface.inert=false
  noiseOnly=false
  $('#match').disabled=false
  pressed($('#quiet'),false)
  $('#profile').textContent='Dwarf profile · Saved with the pedalboard'
  initialMeters.forEach(m=>update(m.symbol,m.value))
  setPower()
}
audition=installSources({
  id,play,pos,time,keys:ports.map(p=>p.key),meters,stop,
  settings:()=>({values,bypass,mono,gain:inputGain()}),
  live(){
    resetInput()
    $('#notice').hidden=true
    if(isNoise){
      $('#quiet').disabled=true
      $('.uv-learn').title='Learn two seconds of background noise from playback'
    }
  },
  stock(key){
    resetInput()
    if(isNoise){
      $('#quiet').disabled=false
      $('.uv-learn').title='Learn two seconds of background noise from this take'
    }
    cursor=0
    track=key
    play.disabled=true
    refresh()
  },
  meter(readings){
    for(let i=0;i<meters.length;i++)update(meters[i],readings[i])
    if(isNoise){
      const mode=readings[meters.indexOf('status')]
      if(mode===1)$('#profile').textContent='Learning from playback…'
      else if($('#profile').textContent.startsWith('Learning')){
        $('#profile').textContent=mode===2?'Profile from this recording · Reset restores the Dwarf profile':'Could not learn this section. Try a quieter part.'
        $('#fileInfo').textContent='Audio stays in your browser · First 5 min'
      }
    }
  }
})
