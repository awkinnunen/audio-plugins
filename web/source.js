// SPDX-License-Identifier: GPL-3.0-only
// The file lives only in this page. A same-origin catalog shares the File
// reference with its embedded players, including frames loaded later.
function installSources(options){
  const menu=$('#source'), picker=$('#audioFile'),info=$('#fileInfo'),forget=$('#forget')
  const {id,play,pos,time,keys,meters}=options
  const hint=info.textContent
  const catalog=window.frameElement?.matches('article.tracker > iframe')&&/^https?:$/.test(location.protocol)
  const owner=catalog?parent:window
  const library=owner.demoAudioLibrary??={file:null,clients:new Set(),revision:0}
  const presets=[
    ['double-tracker','Bright Pick · 4 s','double-tracker-dry'],
    ['overglint','Swansong · 9 s','overglint-dry'],
    ['deusva','Bass & pause · 11.5 s','noise'],
    ['zam','Bass · Mono · 5 s','bass'],
    ['fast','Bass arpeggio · 12 s','fast-dry']
  ]
  const choices=new Map()
  for(const [key,label,path] of presets){
    if(key===id)menu.add(new Option(label,'0'))
    else if(/^https?:$/.test(location.protocol)){
      choices.set(key,'audio/'+path+'.mp3?v=4')
      menu.add(new Option(label,key))
    }
  }
  if(id==='zam')menu.add(new Option('Swansong · Stereo · 5 s','1'))
  menu.value='0'
  let selected='0',current=null,serial=0,run=0,animation,ctx,setup,engine
  const note=(s=hint,error=false)=>{
    info.textContent=s
    info.toggleAttribute('data-error',error)
  }
  function showFile(){
    const file=library.file
    let opt=menu.querySelector('[value="local"]')
    if(current&&selected==='local'&&file!==current.file)stock('0')
    if(!file)opt?.remove()
    else{
      if(!opt){opt=new Option('','local');menu.add(opt)}
      opt.textContent=file.name
    }
    forget.hidden=!file
  }
  function share(file){
    library.file=file
    for(const notify of library.clients)notify()
  }
  library.clients.add(showFile)
  showFile()
  forget.onclick=()=>{
    ++library.revision
    ++serial
    share(null)
    note()
  }
  async function localURL(file){
    if(file.size<12)throw Error('Empty or incomplete audio file.')
    const ext=file.name.split('.').pop().toLowerCase()
    const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer())
    const h=String.fromCharCode(...bytes),sync=bytes[0]===255&&(bytes[1]&224)===224
    // Picker hints alone do not validate content. Reject mismatches before
    // passing the media to the browser. Do not parse user containers in WASM.
    const formats={
      wav:[/^(RIFF|RF64|BW64)/.test(h)&&h.slice(8,12)==='WAVE','audio/wav'],
      mp3:[h.startsWith('ID3')||sync,'audio/mpeg'],
      flac:[h.startsWith('fLaC'),'audio/flac'],
      ogg:[h.startsWith('OggS'),'audio/ogg'],
      m4a:[h.slice(4,8)==='ftyp','audio/mp4'],
      aac:[sync||h.startsWith('ID3'),'audio/aac'],
      aiff:[h.startsWith('FORM')&&/^AIF[FC]/.test(h.slice(8)),'audio/aiff']
    }
    formats.opus=formats.ogg
    formats.aif=formats.aiff
    const f=formats[ext]
    if(!Array.isArray(f)||!f[0])throw Error('Choose an audio file such as WAV, MP3 or FLAC.')
    return URL.createObjectURL(file.slice(0,file.size,f[1]))
  }
  function release(clip){
    if(!clip)return
    clip.node?.disconnect()
    const audio=clip.audio
    audio.onended=audio.onseeked=audio.ontimeupdate=audio.onerror=audio.onwaiting=audio.onplaying=null
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    if(clip.file)URL.revokeObjectURL(clip.url)
  }
  async function prepare(file,key){
    const url=file?await localURL(file):choices.get(key)
    if(!url)throw Error('Recording unavailable.')
    const audio=new Audio()
    const clip={audio,url,file}
    audio.loop=!file
    try{
      audio.preload='metadata'
      await new Promise((ok,fail)=>{
        const error=()=>fail(Error('This browser could not read the audio. Try WAV or MP3.'))
        const timer=setTimeout(error,15000)
        audio.onloadedmetadata=()=>{clearTimeout(timer);ok()}
        audio.onerror=()=>{clearTimeout(timer);error()}
        audio.src=url
      })
      audio.onloadedmetadata=audio.onerror=null
      if(!Number.isFinite(audio.duration)||audio.duration<=0)throw Error('No playable audio found.')
      clip.length=Math.min(audio.duration,300)
      return clip
    }catch(error){release(clip);throw error}
  }
  const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
  function display(){
    if(!current)return
    const t=Math.min(current.length,current.audio.currentTime)
    pos.max=current.length
    pos.value=t
    pos.style.setProperty('--played',(100*t/current.length)+'%')
    pos.setAttribute('aria-valuetext',clock(t)+' of '+clock(current.length))
    time.textContent=clock(t)+' / '+clock(current.length)
  }
  function message(data){engine?.port.postMessage(data)}
  function arm(){
    if(current&&!current.audio.paused&&!current.audio.seeking){
      message({play:true,frames:Math.ceil(48000*Math.max(0,current.length-current.audio.currentTime))})
    }
  }
  function pause(){
    ++run
    if(!current)return
    current.audio.pause()
    message({play:false})
    cancelAnimationFrame(animation)
    play.textContent='▶ Play'
    document.body.classList.remove('playing')
    display()
  }
  function close(){
    pause()
    release(current)
    current=null
    if(engine){engine.disconnect();engine.port.close();engine=null}
    if(ctx){ctx.close().catch(()=>{});ctx=null;setup=null}
  }
  function stock(key){
    ++serial
    close()
    selected=menu.value=key
    note()
    options.stock(+key)
  }
  function update(reset=false){
    if(current)message({settings:options.settings(),reset})
  }
  function handleError(){
    pause()
    note('Playback failed. Try another recording or reload the demo.',true)
  }
  async function init(){
    const ac=ctx=new AudioContext({sampleRate:48000})
    const url=URL.createObjectURL(new Blob([$('#liveWorklet').textContent],{type:'text/javascript'}))
    try{
      if(!ac.audioWorklet||ac.sampleRate!==48000)throw Error('AudioWorklet unavailable')
      const module=await WebAssembly.compile(Uint8Array.from(atob($('#dsp').textContent),c=>c.charCodeAt(0)))
      await ac.audioWorklet.addModule(url)
      if(ac!==ctx)return
      const node=new AudioWorkletNode(ac,'live-effect',{
        channelCount:2,channelCountMode:'explicit',outputChannelCount:[2],
        processorOptions:{module,keys,meters,monoIn:id==='deusva'||id==='double-tracker',settings:options.settings()}
      })
      node.onprocessorerror=()=>{if(node===engine)handleError()}
      node.port.onmessage=e=>{if(node===engine&&current)options.meter(e.data)}
      node.connect(ac.destination)
      engine=node
    }finally{URL.revokeObjectURL(url)}
  }
  async function start(){
    if(!current)return
    if(!current.audio.paused){pause();return}
    const request=++run,clip=current
    if(parent!==window)parent.postMessage({type:'demo-play',id},'*')
    try{
      setup??=init()
      await Promise.all([ctx.resume(),setup])
      if(request!==run||current!==clip)return
      if(!clip.node){
        clip.node=ctx.createMediaElementSource(clip.audio)
        clip.node.connect(engine)
      }
      if(clip.audio.currentTime>=clip.length)clip.audio.currentTime=0
      await clip.audio.play()
      if(request!==run||current!==clip)return
      arm()
      play.textContent='Ⅱ Pause'
      document.body.classList.add('playing')
      if(catalog&&clip.file)window.frameElement?.dispatchEvent(new Event('local-playback-start'))
      const tick=()=>{
        if(run!==request||current!==clip)return
        display()
        if(clip.audio.currentTime>=clip.length){pause();clip.audio.currentTime=0;display();return}
        animation=requestAnimationFrame(tick)
      }
      tick()
    }catch(error){if(request===run)handleError()}
  }
  async function choose(key,file=null,upload=false){
    const ticket=++serial
    const revision=upload?++library.revision:library.revision
    note('Reading audio…')
    try{
      const clip=await prepare(file,key)
      if(ticket!==serial||file&&library.revision!==revision){
        release(clip)
        if(ticket===serial){menu.value=selected;note()}
        return
      }
      options.stop()
      close()
      if(upload)share(file)
      current=clip
      selected=menu.value=key
      const audio=clip.audio
      audio.onended=()=>{pause();audio.currentTime=0;display()}
      audio.ontimeupdate=()=>{
        if(audio.currentTime>=clip.length&&!audio.paused){pause();audio.currentTime=0}
        display()
      }
      audio.onwaiting=()=>message({play:false})
      audio.onplaying=arm
      audio.onseeked=()=>{
        // A seek or replay should not bring a long reverb tail from the
        // previous position into a different part of a local recording.
        if(id==='fast'&&file)message({settings:options.settings(),reset:true,seek:audio.currentTime>0})
        arm()
      }
      audio.onerror=handleError
      options.live()
      play.disabled=false
      display()
      note(audio.duration>300?'Using the first 5:00 · Audio stays in your browser':hint)
    }catch(error){
      if(ticket===serial){menu.value=selected;note(error.message,true)}
    }
  }
  menu.onchange=()=>{
    const k=menu.value
    if(k==='0'||k==='1')stock(k)
    else choose(k,k==='local'?library.file:null)
  }
  $('#upload').onclick=()=>picker.click()
  picker.onchange=()=>{
    const file=picker.files[0]
    picker.value=''
    if(file)choose('local',file,true)
  }
  play.addEventListener('click',e=>{
    if(!current)return
    e.stopImmediatePropagation()
    start()
  },true)
  pos.addEventListener('input',e=>{
    if(!current)return
    e.stopImmediatePropagation()
    message({play:false})
    current.audio.currentTime=Math.max(0,Math.min(+pos.value,current.length))
    display()
  },true)
  window.addEventListener('pagehide',e=>{
    pause()
    if(e.persisted)return
    ++serial
    library.clients.delete(showFile)
    if(!library.clients.size)library.file=null
    close()
  })
  return {get active(){return !!current},pause,update,learn(){
    if(!current||current.audio.paused){note('Press Play, then tap Learn during two quiet seconds.');return}
    message({learn:true})
    note('Learning from two seconds of playback…')
  }}
}
