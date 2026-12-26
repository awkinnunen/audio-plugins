// Executed only by test.py inside an isolated, muted browser.
const check=(condition,text)=>{if(!condition)throw Error(text)}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function until(fn,why){
  for(let n=0;n<600;n++){if(fn())return;await wait(15)}
  throw Error(why)
}
async function hash(buf){
  const digest=await crypto.subtle.digest('SHA-256',buf)
  return Array.from(new Uint8Array(digest),c=>c.toString(16).padStart(2,'0')).join('')
}
function measure(doc,width,why){
  check(doc.documentElement.scrollWidth<=width+1,why+' layout '+doc.documentElement.scrollWidth+'/'+width)
  check(!/NaN|undefined|Infinity/.test(doc.body.innerText),why+' values')
}
async function player(){
  const ready=async()=>{
    await until(()=>!scheduled&&!pending&&!loading&&!calibration&&!!clip&&!play.disabled||!$('#error').hidden,'render')
    check($('#error').hidden,$('#error').textContent)
    await wait(35)
  }
  await ready()
  const readback=[]
  const original=clip
  const key=(el,key)=>el.dispatchEvent(new KeyboardEvent('keydown',{key}))
  check(!session&&!context,'autoplay')
  check(await hash(clip.wet.buffer)===expected[id][0],id+' default audio and meter hash')
  measure(document,innerWidth,id)
  check(loop.buffer.numberOfChannels===2&&loop.buffer.sampleRate===48000,'buffer')
  const h=await hash(loop.buffer.getChannelData(0).buffer)
  play.click()
  await until(()=>session&&position()>.04,'start')
  power.click()
  check(bypass,'bypass switch')
  for(let c=0;c<2;c++){
    const buffer=new Float32Array(frames)
    loop.buffer.copyFromChannel(buffer,c)
    const dry=clip.dry.subarray(Math.min(c,channels-1)*frames)
    // Brave can apply a small constant gain to Web Audio readback. Test all
    // samples for a single scale factor. The WASM hash above stays exact.
    let gain=1
    if(allowScaledReadback){
      let xy=0,xx=0
      for(let i=0;i<frames;i++){xy+=buffer[i]*dry[i];xx+=dry[i]*dry[i]}
      gain=xy/xx
      check(Math.abs(gain-1)<.00101,'browser readback gain '+gain)
    }
    let delta=0
    for(let i=0;i<frames;i++)delta=Math.max(delta,Math.abs(buffer[i]-gain*dry[i]))
    check(delta<=(allowScaledReadback?1e-7:0),'dry error '+delta+' gain '+gain)
    readback.push(gain)
  }
  power.click()
  check(!bypass&&h===await hash(loop.buffer.getChannelData(0).buffer),'return to wet')
  pos.value='1.34';pos.dispatchEvent(new Event('input'))
  check(position()>=1.33,'seek')
  if(!isNoise){
    $('#mono').click();check(fold.channelCount===1,'mono')
    $('#mono').click();check(fold.channelCount===2,'stereo')
  }
  if(id==='deusva'){
    const dialDefaults=()=>{
      const expected={reduction:[18,'18 dB'],sensitivity:[3,'+3 dB'],release:[40,'40 ms'],hum:[0,'Off']}
      for(const [name,[v,label]] of Object.entries(expected)){
        const dial=$('[data-uv="'+name+'"]')
        check(values[name]===v&&+dial.getAttribute('aria-valuenow')===v&&
              dial.querySelector('b').textContent===label,'Deusva default '+name)
      }
    }
    dialDefaults()
    const release=$('[data-uv="release"]')
    for(let i=0;i<4;i++)key(release,'ArrowDown')
    check(values.release===10&&release.querySelector('b').textContent==='10 ms','10 ms minimum')
    key(release,'Home')
    dialDefaults()
    for(const dial of surface.querySelectorAll('[data-uv]')){
      key(dial,'ArrowUp')
      dial.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))
      dialDefaults()
      key(dial,'ArrowUp')
      key(dial,'Home')
      dialDefaults()
    }
    await ready()
    const floor=()=>clip.wet[2*frames+meters.indexOf('floor_db')]
    check(Math.abs(floor()+68.32894135)<0.0001,'saved floor')
    check($('.uv-display strong').textContent==='Profile ready','profile ready')
    $('#quiet').click()
    check(noiseOnly&&loop.buffer.length===141600&&loop.offset===405600,'pause region')
    check(loop.gain>20,'pause listening gain')
    $('.uv-listen').click()
    await ready()
    check(values.listen===1&&$('.uv-listen').getAttribute('aria-pressed')==='true','listen')
    $('.uv-listen').click()
    key($('[data-uv="reduction"]'),'ArrowUp')
    await ready()
    check(values.reduction===19&&values.listen===0,'reduction')
    $('#quiet').click()
    check(!noiseOnly&&loop.gain<1&&loop.buffer.length===frames,'safe gain after pause')
    $('#match').click()
    await ready();check(clip.inputGain===1,'recorded level')
    $('.uv-learn').click()
    await until(()=>calibration&&surface.inert,'calibration')
    await ready()
    check(Math.abs(floor()+65.904)<.01,'learned noise '+floor())
    const learned=floor()
    $('#match').click()
    key($('[data-uv="release"]'),'ArrowUp')
    await ready()
    check(values.release===50&&floor()===learned,'profile persists')
    $('.uv-learn').click()
    await ready()
    check(Math.abs(floor()+83.904)<.01,'matched calibration '+floor())
    $('.uv-learn').click()
    $('#restore').click()
    await ready()
    check(!surface.inert&&Math.abs(floor()+68.32894)<.001,'reset during learn')
    dialDefaults()
  }else if(id==='overglint'){
    const levels=()=>[...document.querySelectorAll('.meter')].some(m=>parseFloat(m.style.getPropertyValue('--level'))>0)
    await until(levels,'band meters')
    const mix=$('[data-k="mix"]')
    mix.value=0;mix.dispatchEvent(new Event('input'))
    $('[data-on="U1"]').click()
    $('.og-matrix nav button').click()
    await ready()
    check(values.mix===0&&values.dyno_route===0&&values.enable_mid===0,'mix/routing')
    check(await hash(loop.buffer.getChannelData(0).buffer)!==h,'audible change')
    $('[data-all="U"]').click()
    await ready()
    check(values.mode===0&&values.enable_low===-1,'all bands')
    for(let i=0;i<20;i++){mix.value=5*i;mix.dispatchEvent(new Event('input'))}
    await ready()
    check(values.mix===95,'coalescing')
  }else if(id==='fast'){
    const dial=k=>$('.sf-dial[mod-port-symbol="'+k+'"]')
    check($('#source').value==='0'&&$('#source').selectedOptions[0].textContent.includes('arpeggio'),'built-in bass')
    check(values.PitchMix===0&&values.PitchShift===0&&values.Mix===.215,'unshifted reverb')
    check(document.querySelectorAll('.sf-dial[role="slider"]').length===12,'twelve reverb controls')
    for(const name of Object.keys(defaults)){
      const knob=dial(name)
      check(+knob.getAttribute('aria-valuenow')===defaults[name],name+' default')
      key(knob,'ArrowUp')
      check(values[name]>defaults[name]&&+knob.getAttribute('aria-valuenow')===values[name],name+' adjusted')
      key(knob,'Home')
      check(values[name]===defaults[name],name+' restored')
    }
    const shift=dial('PitchShift'), mix=dial('PitchMix')
    for(let i=0;i<5;i++)key(shift,'PageUp')
    for(const [type,clientY] of [['pointerdown',140],['pointermove',77],['pointerup',77]])
      mix.dispatchEvent(new PointerEvent(type,{bubbles:true,clientY,pointerId:8}))
    await ready()
    check(values.PitchShift===5&&values.PitchMix===.35,'shimmer controls')
    check(await hash(clip.wet.buffer)!==await hash(original.wet.buffer),'pitch changed the reverb')
    shift.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))
    check(values.PitchShift===0,'double-click reset')
    mix.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',shiftKey:true}))
    check(values.PitchMix===.351,'fine adjustment')
    power.click()
    check($('.sf-led.off')&&power.getAttribute('aria-pressed')==='false','bypass light')
  }else{
    const rows=[...document.querySelectorAll('.za-band b')]
    await until(()=>rows.some(el=>parseFloat(el.textContent)>0),'reduction meters')
    const [lo,hi]=document.querySelectorAll('.za-handle')
    const centre=node=>{
      const box=node.getBoundingClientRect()
      return [box.x+box.width/2,box.y+box.height/2]
    }
    const scale=hz=>Math.log(hz/20)/Math.log(700)
    const verify=(a,b)=>{
      check(values.xover1===a&&values.xover2===b,'splits '+values.xover1+'/'+values.xover2)
      const rect=rail.getBoundingClientRect()
      for(const [el,hz] of [[lo,a],[hi,b]]){
        const [x,y]=centre(el)
        check(document.elementFromPoint(x,y)===el,'handle covered at '+hz)
        check(Math.abs((x-rect.left)/rect.width-scale(hz))<.003,'log scale')
        check(el.getAttribute('aria-valuetext')===hz+' Hz','split readout')
      }
    }
    function drag(el,hz){
      const [x,y]=centre(el), box=rail.getBoundingClientRect()
      el.setPointerCapture=()=>{} // Synthetic events have no OS pointer.
      for(const [type,clientX] of [['pointerdown',x],['pointermove',box.left+scale(hz)*box.width],['pointerup',box.left+scale(hz)*box.width]]){
        el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:6,clientX,clientY:y}))
      }
      delete el.setPointerCapture
    }
    verify(160,1400)
    check(rail.querySelectorAll('small[class]:not([hidden])').length===2,'default markers')
    const labels=[...rail.querySelectorAll('small:not([hidden])')].map(el=>el.getBoundingClientRect())
    check(labels.every((r,i)=>!i||r.left>labels[i-1].right),'tick overlap')
    check([...document.querySelectorAll('.za-fallback')].every(el=>!el.offsetHeight),'old faders hidden')
    drag(lo,3200)
    check(Math.abs(values.xover1-3200)<=1,'drag past old range')
    const pushed=Math.ceil(values.xover1*4/3)
    verify(values.xover1,pushed)
    await ready()
    check(await hash(clip.wet.buffer)!==await hash(original.wet.buffer),'crossover changed DSP')
    drag(lo,160)
    verify(160,pushed)
    drag(hi,80)
    verify(60,80)
    key(hi,'Home');verify(20,20)
    key(lo,'End');verify(14000,14000)
    for(const el of [lo,hi])el.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))
    verify(160,1400)
    hi.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true}))
    verify(160,1401)
    lo.dispatchEvent(new WheelEvent('wheel',{deltaY:10,shiftKey:true}))
    verify(159,1401)
    $('#restore').click()
    await ready()
    verify(160,1400)
    check(await hash(clip.wet.buffer)===await hash(original.wet.buffer),'reset splits')
    const fader=$('[mod-port-symbol="thr1"] input')
    fader.value=250;fader.dispatchEvent(new Event('input'))
    $('[mod-port-symbol="listen1"]').click()
    await ready()
    check(values.thr1===-45&&values.listen1===1,'threshold and solo')
    check(await hash(loop.buffer.getChannelData(0).buffer)!==h,'changed audio')
    $('#restore').click()
    await ready()
    $('[mod-port-symbol="bassmono"]').click()
    const mode=$('[mod-port-symbol="linked"]')
    mode.value=2;mode.dispatchEvent(new Event('change'))
    await ready()
    check(values.bassmono===1&&values.linked===2,'bass mono and dual mono control values')
    await until(()=>$('.za-link-source').hidden,'hide link source after dual mono redraw')
  }
  $('#restore').click()
  await ready()
  check(await hash(clip.wet.buffer)===await hash(original.wet.buffer),'reset output')
  check(JSON.stringify(values)===JSON.stringify(defaults),'reset controls')
  check(!!session,'still playing')
  play.click()
  check(!session&&cursor>0,'pause')
  if(id==='zam'){
    const source=$('#source')
    source.value='overglint';source.dispatchEvent(new Event('change'))
    await until(()=>audition.active&&Math.abs(pos.max-9)<.1,'shared stereo Swansong')
    play.click()
    await until(()=>window.readLevel?.()>1e-5,'stereo playback')
    source.value='0';source.dispatchEvent(new Event('change'))
    await ready()
    check(!audition.active&&await hash(clip.wet.buffer)===expected.zam[0],'back to bass')
  }
  measure(document,innerWidth,id)
  return {id,width:innerWidth,height:document.querySelector('main').offsetHeight,readback}
}
async function catalog(){
  const players=[...document.querySelectorAll('.tracker iframe')]
  const frames=players.filter(f=>!['aallokko','luode'].includes(f.parentElement.id))
  const opened=[]
  window.addEventListener('downloads-opened',e=>{
    check(dialog.open&&dialog.classList.contains('files'),'download dialog must be visible')
    opened.push(e.detail)
  })
  let localPlays=0
  for(const frame of frames)frame.addEventListener('local-playback-start',()=>localPlays++)
  check(players.length===7&&frames.length===5,'seven demos including five shared file players')
  check(document.querySelectorAll('.tracker [data-demo]').length===0,'no rendered copies of live demos')
  check([...document.querySelectorAll('#aallokko .cpu-row strong')].map(e=>e.textContent).join()==='5.88%,7.46%,17.32%,25.72%,31.06%','Aallokko Dwarf CPU readings')
  check(!document.querySelector('#aallokko a[href*="aallokko-detector"]')&&!document.querySelector('#aallokko').textContent.includes('Band OFF'),'no Aallokko experiment links')
  check(!document.querySelector('#mod-install,.mod-content'),'no shared install panel')
  const shortcuts=[...document.querySelectorAll('.card .downloads a[data-builder]')]
  check(shortcuts.length===9 && new Set(shortcuts.map(a=>a.href)).size===9,'nine distinct builds')
  check(shortcuts.every(a=>a.offsetHeight>0 && /^https:\/\/builder\.mod\.audio\/install\/[\w-]+$/.test(a.href) &&
    a.target==='_blank' && a.relList.contains('noopener') && a.relList.contains('noreferrer')),'MOD install destinations')
  if(location.hash==='#mod-install'){
    check(active==='dwarf','shared URL selects MOD')
    await until(()=>Math.abs($('#plugins').getBoundingClientRect().top)<100,'shared URL reaches plug-ins')
  }
  filter('linux')
  check(shortcuts.every(a=>!a.offsetHeight),'desktop filter hides MOD shortcuts')
  filter('dwarf')
  check(shortcuts.every(a=>a.offsetHeight>0),'Dwarf filter restores MOD shortcuts')
  measure(document,innerWidth,'MOD install shortcuts')
  filter('all')
  const stacked=()=>{
    let bottom=-Infinity
    for(const card of document.querySelectorAll('.cards > article')){
      const box=card.getBoundingClientRect()
      check(box.height>0&&box.width>=card.parentElement.clientWidth-1&&box.top>=bottom-1,'stacked card '+card.id)
      bottom=box.bottom
    }
  }
  stacked()
  for(const frame of frames){
    frame.loading='eager'
    frame.scrollIntoView({behavior:'instant'})
    const button=()=>frame.contentDocument?.querySelector('#play')
    await until(()=>button()&&!button().disabled,'wait for '+frame.title)
    await wait(100)
    check(!button().textContent.includes('Pause'),'catalog autoplay')
    button().click()
    await until(()=>button().textContent.includes('Pause'),'play '+frame.title)
    await wait(130)
    const doc=frame.contentDocument
    if(frame.parentElement.id==='double-tracker'){
      const menu=doc.querySelector('#source')
      const balance=()=>Array.from(doc.querySelectorAll('.dt-channels output'),n=>n.textContent).join('/')
      check(menu.value==='0'&&menu.options[0].textContent.includes('Tight Pick'),'guitar first')
      check(doc.querySelector('[data-port="bass_hz"]').getAttribute('aria-valuenow')==='280','Bass Mono default')
      check(doc.querySelector('[data-port="hf_hz"]').getAttribute('aria-valuenow')==='8000','HF corner')
      check(doc.querySelector('[data-port="hf_fix"]').getAttribute('aria-valuenow')==='12','HF fade')
      check(balance()==='55:45/100:0','default balance')
      doc.querySelector('#hf').click()
      check(balance()==='55:45/55:45','HF off')
      doc.querySelector('#hf').click()
      doc.querySelector('#next').click()
      check(doc.querySelector('#take').textContent==='Take 2','new take')
      doc.querySelector('#back').click()
      check(doc.querySelector('#take').textContent==='Take 1','previous take')
      for(const k of ['1','0']){
        menu.value=k
        menu.dispatchEvent(new Event('change'))
        await until(()=>!button().disabled&&Math.abs(Number(doc.querySelector('#pos').max)-(k==='1'?4:8))<.01,'switch loop '+k)
      }
      const mix=doc.querySelector('[data-knob="mix"]')
      const ratio=(dry,wet)=>{
        check(mix.querySelector('output').textContent===dry+':'+wet,'Mix ratio '+dry+':'+wet)
        check(mix.getAttribute('aria-valuetext')===dry+'% original, '+wet+'% double','Mix accessibility')
      }
      const key=key=>mix.dispatchEvent(new KeyboardEvent('keydown',{key,shiftKey:true}))
      ratio(55,45)
      key('Home');ratio(100,0)
      key('End');ratio(0,100)
      for(let n=0;n<50;n++)key('ArrowDown')
      ratio(50,50)
      mix.dispatchEvent(new MouseEvent('dblclick'))
      ratio(55,45)
    }
    await until(()=>doc.documentElement.scrollHeight<=frame.clientHeight+3,'fit player '+frame.title)
    measure(doc,frame.clientWidth,frame.title)
    for(const other of frames){
      if(frame!==other)check(!other.contentDocument?.querySelector('#play')?.textContent.includes('Pause'),'other demo stopped')
    }
    const detail=doc.querySelector('details')
    if(detail){
      detail.open=true
      await until(()=>doc.documentElement.scrollHeight<=frame.clientHeight+3,'fit details '+frame.title)
      detail.open=false
    }
  }
  check([...track.options].map(o=>o.value).join()==='filtered,arp,stutter','only Helm needs recorded comparisons')
  for(const [key,seconds] of [['filtered',5],['arp',5],['stutter',10]]){
    document.querySelector('#helm [data-demo="'+key+'"]').click()
    await until(()=>playing&&voices.length===2,'catalog pair '+key+' '+document.querySelector('#error').textContent)
    check(track.value===key&&Math.abs(duration-seconds)<.05,'Helm comparison duration '+duration)
  }
  check(frames.every(frame=>!frame.contentDocument.querySelector('#play').textContent.includes('Pause')),'pair stops previews')
  const button=frames[0].contentDocument.querySelector('#play')
  button.click()
  await until(()=>!playing&&button.textContent.includes('Pause'),'tester stops comparison')
  filter('jsfx')
  await until(()=>!button.textContent.includes('Pause'),'hidden player stopped')
  const tips=[...document.querySelectorAll('#mixing a')]
  check(tips.length===6&&tips.every(a=>document.querySelector(a.hash+' iframe')),'mixing tips link to demos')
  tips.find(a=>a.hash==='#zam').click()
  await until(()=>!$('#zam').hidden&&Math.abs($('#zam').getBoundingClientRect().top)<100,'tip reveals a filtered demo')
  $('#linux-builds').click()
  check(active==='linux'&&$('#helm').hidden,'intro selects Linux plug-ins')
  tips.find(a=>a.hash==='#deusva').click()
  await until(()=>active==='all'&&Math.abs($('#deusva').getBoundingClientRect().top)<100,'noise tip opens Deusva')
  stacked()
  for(const id of ['deusva','zam','overglint','fast']){
    document.querySelector('[data-zoom="'+id+'"]').click()
    check(dialog.open,'gallery');dialog.close()
  }
  check($('#listen-safety').offsetHeight>0,'catalog hearing warning')
  check(!opened.length&&!localPlays,'gallery and stock demos do not signal downloads or local playback')
  for(const p of plugins){
    const own=['deusva','overglint','double-tracker'].includes(p.id)
    const frame=document.querySelector('#'+p.id+' iframe')
    if(frame){
      const warning=frame.contentDocument.querySelector('#hearing')
      check(!!warning===(own||p.id==='fast'),p.id+' hearing warning scope')
      if(warning)check(warning.offsetHeight>0&&frame.contentDocument.querySelector('#play').getAttribute('aria-describedby')===warning.id,p.id+' warning by Play')
    }
    const download=document.querySelector('[data-files="'+p.id+'"]')
    const box=download.getBoundingClientRect()
    const direct=[...download.parentElement.querySelectorAll('a[data-builder]')]
    const expectedBuilds=p.id==='prism'?[]:p.id==='helm'?['jt','helm']:[p.id]
    check(direct.map(a=>a.dataset.builder).join()===expectedBuilds.join(),p.id+' MOD shortcuts')
    for(const a of direct){
      const rect=a.getBoundingClientRect()
      check(rect.top>=box.bottom && Math.abs(rect.left-box.left)<1 && rect.height>0,p.id+' install below Download')
    }
    download.click()
    check(dialog.open,'download')
    const notice=dialog.querySelector('.safety')
    check(!!notice===(own||p.id==='aallokko'||p.id==='luode'),p.id+' notice scope')
    const builds=[...dialog.querySelectorAll('a[data-builder]')]
    check(builds.map(a=>a.dataset.builder).join()===expectedBuilds.join(),p.id+' matching MOD builds')
    check(builds.every((a,i)=>direct[i].href===a.href &&
      a.offsetHeight>0 && a.target==='_blank'),p.id+' working install buttons')
    if(!p.recipe)check(dialog.querySelector('a[href="https://github.com/awkinnunen/audio-plugins/tree/main/docs/mod-builder"]'),p.id+' MOD sources')
    if(p.id==='helm')check(dialog.querySelector('a[href$="#connect-the-plug-ins"]'),'suite wiring guide')
    check(dialog.scrollWidth<=dialog.clientWidth+1,p.id+' download dialog fits')
    if(own){
      check(notice.getBoundingClientRect().bottom<=builds[0].getBoundingClientRect().top,p.id+' notice precedes install')
      check(notice.getBoundingClientRect().bottom<=dialog.querySelector('.get').getBoundingClientRect().top,p.id+' notice precedes downloads')
      notice.querySelector('summary').click()
      check(notice.querySelector('details').open&&notice.innerText.includes('Use it at your own risk.'),p.id+' expanded notice')
      check(dialog.scrollWidth<=dialog.clientWidth+1,p.id+' notice fits')
      const downloads=[...dialog.querySelectorAll('.get')]
      const macFiles=p.macRelease ? p.repo+'/releases/download/'+p.macRelease+'/' : p.packages
      check(downloads.filter(a=>a.dataset.platform==='mac').length===2,p.id+' Mac AU and VST3')
      for(const a of downloads){
        const base=a.dataset.platform==='mac'?macFiles:p.packages
        check(a.href.startsWith(base),p.id+' release file '+a.dataset.platform+' '+a.dataset.format)
      }
      if(p.macRelease)check(dialog.querySelector('a[href="'+p.repo+'/releases/tag/'+p.macRelease+'"]'),p.id+' Mac source and checksums')
    }
    dialog.close()
  }
  check(opened.join(',')===plugins.filter(p=>!p.recipe).map(p=>p.id).join(','),'only package dialogs signal interest')
  measure(document,innerWidth,'catalog')
  return {id:'catalog',width:innerWidth}
}

// A synthetic 301 s, 8 kHz mono WAV. No microphone or external test data.
function longRecording(){
  const sr=8000,n=sr*301,bytes=new ArrayBuffer(44+n*2)
  const view=new DataView(bytes)
  function tag(k,s){for(let i=0;i<s.length;i++)view.setUint8(k+i,s.charCodeAt(i))}
  function u32(k,n){view.setUint32(k,n,true)}
  function u16(k,n){view.setUint16(k,n,true)}
  tag(0,'RIFF');u32(4,36+n*2);tag(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1)
  u32(24,sr);u32(28,sr*2);u16(32,2);u16(34,16);tag(36,'data');u32(40,n*2)
  const samples=new Int16Array(bytes,44)
  for(let i=0;i<n;i++)samples[i]=5900*Math.sin(i*2*Math.PI*180/sr)
  samples.fill(0,120*sr,125*sr)
  return new File([bytes],'Bass <take> & "test".wav',{type:'audio/wav'})
}
async function filesTest(){
  const players=[...document.querySelectorAll('.tracker iframe')]
  check(players.map(f=>f.parentElement.id).join(',')==='double-tracker,aallokko,luode,overglint,deusva,zam,fast','all players')
  // The EQ and dynamics editor load local files separately.
  const frames=players.filter(f=>!['luode','aallokko'].includes(f.parentElement.id))
  const localPlays=[]
  for(const frame of frames)frame.addEventListener('local-playback-start',e=>{
    check(e.detail===undefined&&frame.contentDocument.body.classList.contains('playing'),'local playback signal carries no file data')
    localPlays.push(frame.parentElement.id)
  })
  check(frames.map(f=>f.parentElement.id).join(',')==='double-tracker,overglint,deusva,zam,fast','all file players')
  for(const frame of frames)frame.loading='eager'
  const wav=longRecording()
  const send=(doc,file)=>{
    const transfer=new DataTransfer()
    transfer.items.add(file)
    const input=doc.querySelector('#audioFile')
    input.files=transfer.files
    input.dispatchEvent(new Event('change'))
  }
  const done=[]
  for(const frame of frames){
    const id=frame.parentElement.id
    frame.scrollIntoView({behavior:'instant'})
    await until(()=>frame.contentDocument?.querySelector('#play:enabled'),id+' init')
    const doc=frame.contentDocument,win=frame.contentWindow,q=s=>doc.querySelector(s)
    const menu=q('#source'),play=q('#play'),pos=q('#pos'),note=q('#fileInfo')
    function select(v){menu.value=v;menu.dispatchEvent(new Event('change'))}
    check(menu.options.length>=5,id+' presets')
    send(doc,new File(['This is not audio data.'],'broken.wav',{type:'audio/wav'}))
    await until(()=>note.hasAttribute('data-error'),id+' invalid audio')
    check(menu.value==='0'&&!play.disabled,id+' previous recording')
    if(!done.length)send(doc,wav)
    else select('local')
    await until(()=>menu.value==='local'&&Number(pos.max)===300,id+' clip '+note.textContent)
    check(menu.selectedOptions[0].textContent===wav.name,id+' file label')
    check(note.textContent.includes('5:00'),id+' length message')
    if(id==='deusva')check(q('#quiet').disabled,id+' no extra gain')
    check(localPlays.length===done.length,id+' selecting a file does not count')
    play.click()
    await until(()=>play.textContent.includes('Pause')||note.hasAttribute('data-error'),id+' play')
    check(!note.hasAttribute('data-error'),id+' '+note.textContent)
    await until(()=>Number(pos.value)>.05&&win.readLevel?.()>.001,id+' audio '+note.textContent)
    check(localPlays.length===done.length+1&&localPlays.at(-1)===id,id+' local playback on the right panel')
    const peak=win.readLevel()
    check(Number.isFinite(peak)&&peak<.90,id+' peak '+peak)
    if(id==='double-tracker'){
      q('[data-knob="mix"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Home'}))
      await until(()=>win.readLevel()>.118,'live original signal')
    }
    if(id==='deusva'){
      q('.uv-listen').click()
      await until(()=>win.readLevel()<.025,'live removed signal')
      q('.uv-listen').click()
    }
    if(id==='zam'){
      const trim=q('[mod-port-symbol="globalgain"] input')
      trim.value='0';trim.dispatchEvent(new Event('input'))
      await until(()=>win.readLevel()<.050,'live trim')
    }
    if(id==='overglint'){
      q('[mod-role="bypass"]').click()
      await wait(100)
      check(win.readLevel()>.11,'live bypass')
    }
    if(id==='fast'){
      const mix=q('.sf-dial[mod-port-symbol="Mix"]')
      for(let i=0;i<3;i++)mix.dispatchEvent(new KeyboardEvent('keydown',{key:'PageDown'}))
      await until(()=>+mix.getAttribute('aria-valuenow')===0&&Math.abs(win.readLevel()-.126)<.005,'live reverb mix')
      q('#mono').click()
      q('[mod-role="bypass"]').click()
      check(q('.sf-led.off')&&q('#mono').getAttribute('aria-pressed')==='true','live mono and bypass')
    }
    q('#restore').click()
    await until(()=>win.readLevel()>.06,'live reset')
    if(id==='fast'){
      await wait(300)
      pos.value='121';pos.dispatchEvent(new Event('input'))
      await until(()=>+pos.value>121.25,'seek to silence')
      check(win.readLevel()<.0001,'old reverb cleared on seek')
      pos.value='130';pos.dispatchEvent(new Event('input'))
      await until(()=>+pos.value>130.1&&win.readLevel()>.06,'reverb resumes after seeking')
    }
    send(doc,new File(['RIFFxxxxWAVEbad header'],'invalid.wav',{type:'audio/wav'}))
    await until(()=>note.hasAttribute('data-error'),'reject invalid WAV header')
    check(menu.value==='local'&&play.textContent.includes('Pause'),'retain working file on failure')
    pos.value='299.72';pos.dispatchEvent(new Event('input'))
    await until(()=>play.textContent.includes('Play')&&+pos.value<.1,id+' stop at 5 min')
    check(!note.textContent.includes('Playback failed'),id+' no playback error')
    measure(doc,frame.clientWidth,id)
    done.push([id,peak.toFixed(3)])
  }
  const last=frames.at(-1).contentDocument
  last.querySelector('#forget').click()
  for(const frame of frames){
    const doc=frame.contentDocument
    await until(()=>doc.querySelector('#source').value==='0'&&!doc.querySelector('#play').disabled,'remove file')
    check(!doc.querySelector('option[value="local"]'),'stale recording')
  }
  const sample=last.querySelector('#source')
  sample.value='overglint';sample.dispatchEvent(new Event('change'))
  await until(()=>+last.querySelector('#pos').max>8.9&&+last.querySelector('#pos').max<9.2,'switch to shared stereo')
  last.querySelector('#play').click()
  await until(()=>+last.querySelector('#pos').value>.05&&frames.at(-1).contentWindow.readLevel()>.001,'shared MP3 produces audio')
  last.querySelector('#play').click()
  send(last,wav)
  await until(()=>sample.value==='local'&&+last.querySelector('#pos').max===300,'upload from reverb panel')
  last.querySelector('#forget').click()
  await until(()=>sample.value==='0'&&+last.querySelector('#pos').max===12,'return to arpeggio')
  check(localPlays.length===frames.length,'shared demos and unplayed uploads do not count')
  return {id:'upload',width:innerWidth,players:done}
}
