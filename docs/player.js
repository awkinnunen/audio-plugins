'use strict'
const canvas=$('#wave'), ctx=canvas.getContext('2d')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let width,height
function draw(t=0,level=0){
  const w=width,h=height
  if(!w||!h)return
  ctx.clearRect(0,0,w,h)
  ctx.save()
  const grid=ctx.createRadialGradient(w*.5,h*.5,h*.1,w*.5,h*.5,w*.53)
  grid.addColorStop(0,'#556e8538')
  grid.addColorStop(.8,'#46546a1f')
  grid.addColorStop(1,'#46546a00')
  ctx.strokeStyle=grid
  ctx.lineWidth=.6
  ctx.beginPath()
  for(let i=0;i<21;i++){
    const x=(i+.5)*w/21
    ctx.moveTo(x,0);ctx.lineTo(x,h)
  }
  for(let i=-4;i<=4;i++){
    const y=h/2+i*w/21
    ctx.moveTo(0,y);ctx.lineTo(w,y)
  }
  ctx.stroke()
  ctx.setLineDash([2,5]);ctx.strokeStyle='#a5d7d54d'
  ctx.beginPath();ctx.moveTo(w*.033,h*.5);ctx.lineTo(w*.967,h*.5);ctx.stroke();ctx.setLineDash([])
  ctx.globalCompositeOperation='lighter'
  const color=ctx.createLinearGradient(0,0,w,0)
  ;[[0,'#65f4c800'],[.11,'#5cf5c9'],[.35,'#58efc5'],[.54,'#63def8'],[.72,'#8188ff'],[.89,'#ba9bff'],[1,'#c894ff00']].forEach(([a,b])=>color.addColorStop(a,b))
  ctx.strokeStyle=color
  function point(x,k){
    const u=x-.5
    const rise=Math.sin(Math.PI*x)**1.35
    const phase=t*.94+u*19.7+.3
    const motion=Math.sin(t+u*7)*level*.38
    const twist=k*(1.55+1.6*Math.cos(u*11+1.14))-.2
    const roll=Math.cos(phase+twist+motion)*(.42+.47*Math.cos(u*8.6+.5+k*1.6))
    const fold=Math.sin(u*10.4-1.6+k*2.7+t*.74)*.32
    const edge=Math.sin(phase*1.32-k*3.1+1.6)*.16
    return h*(.5-(roll+fold+edge)*rise*(.397+level*.075))
  }
  for(let i=0;i<76;i++){
    const k=2*i/75-1
    ctx.lineWidth=i%15===0?1.08:.83
    ctx.globalAlpha=(.17+.5*Math.pow(Math.abs(k),2))*(i%15===0?1.3:1)
    ctx.beginPath()
    for(let n=0;n<=400;n++){
      const x=n/400
      ctx.lineTo(x*w,point(x,k))
    }
    ctx.stroke()
  }
  ctx.globalAlpha=.12
  ctx.filter='blur(8px)'
  for(let i=0;i<10;i++){
    ctx.lineWidth=2
    ctx.beginPath()
    for(let n=0;n<=190;n++)ctx.lineTo(n/190*w,point(n/190,i/5-1))
    ctx.stroke()
  }
  ctx.restore()
}
function resizeWave(){
  width=canvas.clientWidth;height=canvas.clientHeight
  const d=Math.min(2,window.devicePixelRatio||1)
  canvas.width=width*d;canvas.height=height*d;ctx.setTransform(d,0,0,d,0,0)
  draw()
}
new ResizeObserver(resizeWave).observe(canvas)
resizeWave()

const track=$('#track'), listen=$('#listen'),scrub=$('#scrub'),mini=$('#mini')
track.innerHTML=Object.entries(tracks).map(([k,label])=>'<option value="'+k+'">'+label+'</option>').join('')
const requestedDemo=new URLSearchParams(location.search).get('demo')
if(Object.hasOwn(tracks,requestedDemo))track.value=requestedDemo
// Older comparison links now open the corresponding interactive panel.
else if(!location.hash&&Object.hasOwn(interactive,requestedDemo))location.replace('#'+requestedDemo)
// Use the nominal length when seeking before the first decode. Playback uses the buffer length.
const comparison=()=>track.value==='stutter'?{input:'stutter-dry',seconds:10}:{input:'bass',seconds:5}
let context,analyser,levelData,voices=[],side='fx',playing=false,generation=0,position=0,duration=comparison().seconds,start=0,inView=true,last=0
const buffers=new Map()
async function read(id){
  if(!buffers.has(id)){
    const r=await fetch('audio/'+id+'.mp3?v=4')
    if(!r.ok)throw Error('Missing clip')
    buffers.set(id,await context.decodeAudioData(await r.arrayBuffer()))
  }
  return buffers.get(id)
}
function updateButtons(){
  listen.innerHTML=svg(playing?'pause':'play')
  listen.setAttribute('aria-label',(playing?'Pause':'Play')+' demo')
  document.querySelectorAll('[data-demo]').forEach(b=>{
    const active=playing&&b.dataset.demo===track.value
    b.querySelector('use').setAttribute('href',active?'#pause':'#play')
    b.setAttribute('aria-label',(active?'Pause ':'Play ')+tracks[b.dataset.demo]+' demo')
  })
  document.querySelectorAll('[data-side]').forEach(b=>{
    b.setAttribute('aria-pressed',String(b.dataset.side===side))
  })
  $('#mini span').textContent=tracks[track.value]
  mini.hidden=!playing||inView
}
new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;updateButtons()}).observe($('.transport'))
function progress(){
  const ratio=Math.max(0,Math.min(position/duration,1))
  scrub.value=Math.round(ratio*1000)
  scrub.style.setProperty('--percent',ratio*100+'%')
  const seconds=Math.floor(position+.001)
  $('#time').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
  scrub.setAttribute('aria-valuetext',position.toFixed(1)+' seconds')
}
function stop(reset=false){
  generation++
  for(const [src,gain] of voices){
    gain.gain.setTargetAtTime(0,context.currentTime,.004)
    src.stop(context.currentTime+.03)
  }
  voices=[]
  playing=false
  if(reset){
    position=0
    duration=buffers.get(track.value)?.duration||comparison().seconds
  }
  updateButtons()
  progress()
  draw()
}
function tick(id,now){
  if(!playing||id!==generation)return
  position=Math.max(0,context.currentTime-start)
  if(position>=duration){stop(true);return}
  progress()
  if(inView&&!reduced.matches&&now-last>39){
    last=now
    analyser.getByteTimeDomainData(levelData)
    let energy=0
    for(const n of levelData)energy+=((n-128)/128)**2
    draw(position*.87,Math.min(1,Math.sqrt(energy/levelData.length)*5))
  }
  requestAnimationFrame(time=>tick(id,time))
}
const demoFrames=[...document.querySelectorAll('.tracker iframe')]
// Lazy players above a mixing tip’s destination can grow during the jump.
// Follow the link only until the visitor takes over scrolling.
let linkedDemo=location.hash==='#helm'?document.getElementById('helm'):null
for(const a of document.querySelectorAll('#mixing a')){
  a.addEventListener('click',()=>{linkedDemo=document.getElementById(a.hash.slice(1))})
}
for(const type of ['wheel','pointerdown','touchstart','keydown','resize']){
  window.addEventListener(type,()=>{linkedDemo=null},{passive:true})
}
// Helm ships as the same standalone offline player in the release and the catalog.
// Fit it to the card and coordinate transport without passing audio between players.
const helmFrame = $('#helm iframe')
function helmPlaying(){
  return helmFrame?.contentDocument?.querySelector('#play[aria-label="Pause"]')
}
function bindHelm(){
  const view=helmFrame.contentDocument
  const panel=view?.querySelector('#console'), play=view?.querySelector('#play')
  if(!panel||!play)return
  const fit=()=>{
    if(view.fullscreenElement)return
    const h=Math.ceil(panel.getBoundingClientRect().height)+1
    if(h>180 && h!==Number(helmFrame.height))helmFrame.height=String(h)
  }
  new ResizeObserver(fit).observe(panel)
  view.addEventListener('fullscreenchange',fit)
  new MutationObserver(()=>{
    if(helmPlaying()){
      if(playing)stop()
      stopDemos(helmFrame)
    }
  }).observe(play,{attributes:true,attributeFilter:['aria-label']})
  fit()
}
helmFrame?.addEventListener('load',bindHelm)
if(helmFrame?.contentDocument?.readyState==='complete')bindHelm()
function stopDemoFrame(frame){
  if(frame===helmFrame){helmPlaying()?.click();return}
  frame.contentWindow?.postMessage({type:'demo-stop'},'*')
}
function stopDemos(except){
  for(const frame of demoFrames)if(frame!==except)stopDemoFrame(frame)
}
window.addEventListener('message',event=>{
  const frame=demoFrames.find(item=>item.contentWindow===event.source)
  if(!frame||event.data?.id!==frame.parentElement.id)return
  if(event.origin!==location.origin)return
  if(event.data.type==='demo-expand'&&['luode','aallokko'].includes(event.data.id)&&typeof event.data.open==='boolean'){
    // Keep the frame alive for playback and reserve its original place in the catalog.
    const card=frame.parentElement
    if(event.data.open)card.style.minHeight=card.offsetHeight+'px'
    else card.style.removeProperty('min-height')
    frame.classList.toggle('expanded',event.data.open)
    return
  }
  if(event.data.type==='demo-fit'&&Number.isFinite(event.data.height)){
    // Hidden demos report only their padding. Keep the last height for anchor navigation.
    if(event.data.height<180)return
    const height=String(Math.min(2400,event.data.height))
    if(frame.height===height)return
    frame.height=height
    if(linkedDemo?.matches(':target') && (frame.compareDocumentPosition(linkedDemo)&Node.DOCUMENT_POSITION_FOLLOWING)){
      linkedDemo.scrollIntoView()
    }
  }else if(event.data.type==='demo-play'){
    if(playing)stop()
    stopDemos(frame)
  }
})
window.addEventListener('pagehide',()=>{stopDemos();stop()})
async function startPlaying(){
  stopDemos()
  stop()
  const id=generation
  $('#error').textContent=''
  playing=true
  updateButtons()
  try{
    if(!context){
      context=new AudioContext()
      analyser=context.createAnalyser()
      analyser.fftSize=1024
      levelData=new Uint8Array(analyser.fftSize)
      analyser.connect(context.destination)
    }
    await context.resume()
    if(generation!==id)return
    const clips=await Promise.all([read(comparison().input),read(track.value)])
    if(generation!==id)return
    if(clips[0].length!==clips[1].length)throw Error('Mismatched audio pair')
    duration=clips[1].duration
    if(position>=duration-.03)position=0
    const instant=context.currentTime+.012
    start=instant-position
    voices=clips.map((buf,i)=>{
      const src=context.createBufferSource(),gain=context.createGain()
      src.buffer=buf
      gain.gain.value=(i===1)===(side==='fx') ? .85 : 0
      src.connect(gain);gain.connect(analyser)
      src.start(instant,position)
      return [src,gain]
    })
    requestAnimationFrame(time=>tick(id,time))
    window.dispatchEvent(new CustomEvent('comparison-start',{detail:track.value}))
  }catch(e){
    if(id===generation){
      stop(true)
      $('#error').textContent='Could not play this clip. Try again.'
    }
  }
}
function toggle(){if(playing)stop();else startPlaying()}
listen.addEventListener('click',toggle)
$('#mini>button').addEventListener('click',toggle)
track.addEventListener('change',()=>{const keep=playing;stop(true);if(keep)startPlaying()})
scrub.addEventListener('input',()=>{position=duration*scrub.value/1000;progress()})
scrub.addEventListener('change',()=>{if(playing)startPlaying()})
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.side){
    side=b.dataset.side
    voices.forEach(([,gain],i)=>gain.gain.setTargetAtTime((i===1)===(side==='fx') ? .85 : 0,context.currentTime,.008))
    updateButtons()
  }
  if(b.dataset.demo){
    if(track.value===b.dataset.demo&&playing){stop();return}
    position=0;side='fx';track.value=b.dataset.demo
    startPlaying()
  }
})
progress()
updateButtons()
