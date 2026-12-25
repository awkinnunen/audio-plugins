'use strict'
const $ = s => document.querySelector(s)
const svg = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const git = 'https://github.com/'
const mine = git+'awkinnunen/'
const native = mine+'audio-plugins/releases/'
const tag = 'desktop-2026-12-21-wave'
const zamFiles=mine+'ZaMultiCompX2-Extended/releases/download/v1.0.2-ui.1/ZaMultiCompX2-Extended-1.0.2-'
const overTag='v1.2.1-mod.1'
const trackerTag='v0.2.1-mod.1'
const deusvaTag='v1.1.0-ui.1'
const overFiles=mine+'Overglint/releases/download/'+overTag+'/'
const over=overFiles+'Overglint-1.2.1-'
const deusvaFiles=mine+'Deusva/releases/download/'+deusvaTag+'/'
const helm = mine+'Helm-Bass-Synth-Suite/releases/download/v1.0.0-mod.1/'
const upstream = git+'danimourinho/bass-prism'
const link = (url,text) => '<a href="'+url+'">'+text+' '+svg('external')+'</a>'
const trackerFiles=mine+'Double-Tracker/releases/download/'+trackerTag+'/'
const luodeTag = 'luode-eq-v0.9.1'
const luodeFiles = native+'download/'+luodeTag+'/'
const aallokkoTag = 'aallokko-v0.3.1'
const aallokkoFiles = native+'download/'+aallokkoTag+'/'
const aallokkoBase = aallokkoFiles+'Aallokko-Dynamics-Shaper-0.3.1-'
const plugins = [
  {
    id:'double-tracker', name:'Double Tracker', type:'Bass & guitar doubler', repo:mine+'Double-Tracker',
    text:'Real-time doubling with controls to reduce phase cancellation in mono. A second voice follows your attack with small changes in timing, pitch and touch. Keep the low notes centred and let the upper strings spread out.',
    cpu:{
      readings:[['Default settings','5.40%']],
      note:'Median of four runs with a 16-second bass recording on version 0.2. The 0.2.1 MOD build optimizes the stereo output and pauses meter updates when the panel is hidden.'
    },
    info:'MOD LV2 2.2 fixes pedalboard saving on Starless 19. Version 0.2.1 displays Mix as original:double. Use a mono source and two outputs on MOD Dwarf. In your DAW, start with a centred signal on a stereo track. A stereo input is averaged to mono. macOS builds are ad hoc signed and unnotarized. Windows builds are unsigned.',
    demos:['double-tracker'], pkg:'DoubleTracker', version:'0.2.1', dwarf:trackerFiles+'DoubleTracker-0.2.1-dwarf.tar.gz',
    source:trackerFiles+'DoubleTracker-0.2.1-source.zip', release:trackerTag, macRelease:'v0.2.1-ui.2', packages:trackerFiles
  },
  {
    id:'aallokko',name:'Aallokko Dynamics Shaper',type:'Multiband dynamics',repo:mine+'audio-plugins',
    project:mine+'audio-plugins/tree/main/aallokko',
    art:[['aallokko-linux.png?v=031','Linux'],['aallokko-expander.png?v=031','Expander'],['aallokko-gate.png?v=031','Gate']],
    text:'Bring out the attack of a kick without making the low end ring. Split the signal into up to 12 bands and shape Punch and Sustain independently. Turn Ratio right to compress, left to expand or fully left to gate.',
    credit:link('aallokko-detector.html?v=031','Try ±24 dB Punch and Sustain with percentage controls'),
    info:'Version 0.3.1 starts with the updated Drum Focus preset and +1.5 dB of trim. Choose Neutral for unity gain. On Linux, extract one LV2 bundle to ~/.lv2/ or the VST3 bundle to ~/.vst3/ and rescan your host. Choose the Linux ZIPs for native editors. On MOD, save your board before installing and refresh the browser afterwards.',
    cpu:{
      measuredVersion:'v0.2.1',
      readings:[['3 bands · compression only','5.88%'],['3 bands · Bass Punch','7.46%'],['12 bands · Linked','25.72%']],
      note:'Medians of six runs with the spectrum off. Bass Punch and the 12-band test combined compression and transient shaping. With both spectra on, 12 bands used 31.06%.',
      source:mine+'audio-plugins/blob/main/aallokko/TESTIT.md#fyysinen-mod-dwarf-ja-linuxin-työpöytäversiot'
    },
    version:'0.3.1',dwarf:aallokkoBase+'Dwarf.tar.gz', packages:aallokkoFiles, release:aallokkoTag,
    source:aallokkoBase+'Source.zip',formats:['dwarf','linux'],
    modDesktop:aallokkoBase+'Linux-x86_64.tar.gz',
    desktopFiles:{LV2:'Aallokko-Dynamics-Shaper-0.3.1-Linux-x86_64-LV2.zip',VST3:'Aallokko-Dynamics-Shaper-0.3.1-Linux-x86_64-VST3.zip'}
  },
  {
    id:'luode', name:'Luode EQ', type:'Stereo dynamic EQ', repo:mine+'audio-plugins',
    project:mine+'audio-plugins/tree/main/luode',
    art:[['luode.png?v=091','Linux · Auto'],['luode-tall.png?v=091','Linux · Tall'],['luode-manual.png?v=091','Linux · Manual'],['luode-mod.png?v=091','MOD'],['luode-mod-expanded.png?v=091','MOD · Expanded']],
    text:'Balance bass and treble with dynamic Tilt or tame a single note. Drag a band to see its pitch in cents. Use up to twelve bands in Stereo, Mid or Side. In 0.9.1, the spectrum fills the extra space when you resize the Linux window or expand the MOD editor.',
    credit:link('https://github.com/x42/fil4.lv2/tree/v0.8.13','Based on the x42 fil4 equalizer'),
    cpu:{
      readings:[['5 static bands','2.78%'],['5 Auto bands','7.33%'],['5 Auto + In/Out','12.83%']],
      note:'Each value is the median of five runs on 0.9.0. Version 0.9.1 uses the same Dwarf DSP binary. The first two readings include the level meters with the spectrum off. Hiding the panel for 2.5 seconds pauses both analysers. Five Auto bands stayed active at 6.93%.',
      source:'luode-cpu.html?v=091'
    },
    info:'MOD LV2 16.2 keeps all 324 ports. After installing, refresh the MOD page and select ⛶ beside the power switch. On Linux x86-64, copy the complete LuodeEQ.lv2 folder to ~/.lv2/ or LuodeEQ.vst3 to ~/.vst3/ and restart the host. Both formats use X11 or XWayland and Cairo. Check Shape automation in older VST3 projects. Supported rates are 44.1–96 kHz.',
    version:'0.9.1',dwarf:luodeFiles+'Luode-EQ-0.9.1-Dwarf.tar.gz', packages:luodeFiles, release:luodeTag,
    source:luodeFiles+'Luode-EQ-0.9.1-Source.zip', formats:['dwarf','linux'],
    desktopFiles:{LV2:'Luode-EQ-0.9.1-Linux-x86_64-LV2.zip',VST3:'Luode-EQ-0.9.1-Linux-x86_64-VST3.zip'}
  },
  {
    id:'overglint', name:'Overglint', type:'Audio enhancer', repo:mine+'Overglint',
    art:[['overglint.png?v=wave1','Desktop'],['overglint-mod.png?v=wave1','MOD Dwarf']],
    text:'Lift quiet details, add touch-sensitive saturation and bring out upper harmonics. Route Dyno before, alongside or after upward compression in four bands.',
    credit:link('https://aes.org/publications/elibrary-page/?id=1083','Inspired by Ray Dolby’s research'),
    cpu:{
      readings:[['Dyno and Exciter on','14.23–16.10%'],['Both off','4.78%']],
      note:'These figures predate the MOD meter update. With all four Dyno bands active, the stereo test used 14.23% in Pre, 14.41% in Parallel and 14.46% in Post. The same test used 4.78% with Dyno and Exciter off. A recorded bass part used 16.10% in Post.',
      source:mine+'Overglint/blob/'+overTag+'/docs/dyno.md#dwarf-performance'
    },
    info:'MOD LV2 6.2 fixes pedalboard saving on Starless 19. Listen to the guitar attack and vocal consonants in Josh Woodward’s “Swansong”. Dyno follows Upward Comp on Presence and Air. Each band has two meters. The Exciter has its own mix. No added latency.',
    demos:['overglint'], pkg:'Overglint', version:'1.2.1', dwarf:over+'Dwarf-LV2.tar.gz',
    source:over+'LV2-source.zip', release:overTag, macRelease:'v1.2.1-ui.2', packages:overFiles, desktopSource:over+'source.zip'
  },{
    id:'deusva', name:'Deusva', type:'Transparent, adaptive noise reduction with no added latency', repo:mine+'Deusva',
    art:[['deusva.png?v=wave1','MOD Dwarf'],['deusva-desktop.png?v=wave1','Desktop']],
    text:'Deusva uses IIR filters to adjust the gain in four frequency bands. Mute the strings and tap Learn. In two seconds, Deusva learns your rig’s noise profile so it can reduce hiss and mains hum while a low note still rings.',
    cpu:{
      readings:[['Deusva','1.85%','v0.4']],
      note:'Average of three 10-second runs after Learn with Hum off. The v0.4 measurement predates the smoother attack in Deusva 1.1.0.'
    },
    info:'Deusva opens smoothly while preserving sharp attacks. Release sets how quickly noise reduction returns, from 10 to 500 ms. Listen isolates the removed sound. Your session saves the noise profile. The LV2 bundle keeps its original Usva name for compatibility.',
    demos:['deusva'], pkg:'Deusva', version:'1.1.0', dwarf:deusvaFiles+'Deusva-dwarf.tar.gz',
    source:deusvaFiles+'Deusva-1.1.0-source.zip', release:deusvaTag, packages:deusvaFiles, desktopSource:deusvaFiles+'Deusva-desktop-source.zip'
  },{
    id:'zam', name:'ZaMultiCompX2 Extended', type:'Three-band compressor', repo:mine+'ZaMultiCompX2-Extended',
    art:[['zam.png?v=wave1','MOD Dwarf'],['zam-desktop.png?v=wave1','Desktop']],
    text:'A new panel for Damien Zammit’s stereo compressor puts all three bands, live transfer curves and gain reduction in one view. Switch detectors or sum the bass to mono.',
    test:'30–48% less CPU time', machine:'Desktop benchmark',
    measurement:'In the original optimization test at 48 kHz and 128 frames per block, processing 256,000 frames took 82 → 57 ms in Average and 84 → 44 ms in Max. This measures the DSP change on desktop. Dwarf results and Dual Mono load can differ.',
    benchmark:git+'zamaudio/zam-plugins/pull/113', origin:git+'zamaudio/zam-plugins/tree/master/plugins/ZaMultiCompX2',
    info:'Version 1.0.2 includes the red and blue crossover handles on every platform. Use Low crossover and High crossover for new automation. The legacy lanes preserve previous VST3 and AU projects.',
    demos:['zam'], pkg:'ZaMultiCompX2-Extended', version:'1.0.2', desktopTag:tag,
    dwarf:zamFiles+'Dwarf.tar.gz', modDesktop:zamFiles+'MOD-Desktop-Linux-x86_64.tar.gz',
    source:zamFiles+'source.tar.gz', release:'v1.0.2-ui.1'
  },{
    id:'helm', name:'Helm Bass Synth Suite', type:'Bass-to-CV tracker + synth', repo:mine+'Helm-Bass-Synth-Suite',
    art:[['helm.jpg?v=wave1','Helm Synth for bass'],['jt.png?v=wave1','JT Bass MIDI CV']],
    caption:'Helm Synth for bass with high-quality tracking',
    text:'This port of Helm Synth is optimized for MOD Dwarf. JT drives Helm over four CV connections for pitch, dynamics, note triggers and synth fade. A new ADF pitch detector works alongside YIN to catch low notes early.',
    info:'Play one bass note at a time. You hear the pluck through Helm’s filter while JT finds the pitch. The synth then fades in and follows your slides and bends. The Suite ZIP includes both plug-ins, 48 presets, the installer and source.',
    demos:['filtered','arp','stutter'], version:'1.0.0', dwarf:helm+'Helm-Bass-Synth-Suite.zip',
    source:helm+'Source.zip', release:'v1.0.0-mod.1'
  },{
    id:'fast', name:'Shimmizita Fast', type:'Stereo shimmer reverb', repo:mine+'Shimmizita-Fast',
    section:'optimized', art:[['fast.png?v=wave1','MOD Dwarf'],['shimmer-desktop.png?v=wave1','Desktop'],['gx.png','Original Guitarix Gxshimmizita']],
    text:'An optimized version of Guitarix’s Gxshimmizita. The demo uses stereo reverb with pitch shifting off. Listen for the upper notes of the bass arpeggio ringing into the next chord.',
    cpu:{
      readings:[['Pitch shift off','3.62%'],['Pitch shift +5 semitones','9.22%']],
      note:'Fast used 73–80% less CPU time than Guitarix Gxshimmizita 28.3. The original used 17.7% with pitch shift off and 34.1% at +5 semitones. Each result is the median of six runs.',
      source:mine+'Shimmizita-Fast#dwarf-performance'
    },
    origin:git+'brummer10/guitarix/tree/master/trunk/src/LV2/gx_shimmizita.lv2',
    info:'The demo uses 21.5% Mix with Pitch Shift and Pitch Mix both at zero. Low and high decay times are 1.95 and 6.8 seconds. Fast keeps all twelve controls and double-precision delay lines. Its own identifier lets it run alongside the original.',
    demos:['fast'], pkg:'ShimmizitaFast', version:'Fast', dwarf:mine+'Shimmizita-Fast/releases/download/dwarf-fast-2026-12-21/ShimmizitaFast-Dwarf.tar.gz',
    source:mine+'Shimmizita-Fast/releases/download/dwarf-fast-2026-12-21/ShimmizitaFast-source.zip', release:'dwarf-fast-2026-12-21'
  },{
    id:'prism', name:'Bass Prism Stereo', type:'Three-band bass preamp', repo:upstream, section:'recommended',
    art:[['prism.png','Bass Prism Stereo by HLG Audio Labs']],
    text:'HLG Audio Labs splits the signal into low-band compression, midrange drive and high-band drive. Mid Boost brings the grit forward without turning up the lows.',
    credit:link(upstream+'/pull/2','Stereo contribution merged upstream'),
    info:'The stereo contribution was merged into Bass Prism. Get the original MOD Builder recipes from HLG Audio Labs.',
    demos:[], version:'HLG Audio Labs', recipe:upstream+'/raw/main/bass-prism-stereo.mk'
  }
]
const tracks = {
  overglint:'Overglint', deusva:'Deusva', filtered:'Helm · Filtered', arp:'Helm · Arp', stutter:'Helm · Stutter',
  fast:'Shimmizita Fast', zam:'ZaMultiCompX2', 'double-tracker':'Double Tracker · Bright Pick'
}
const demos = {filtered:'Filtered bass',arp:'Kleer arp',stutter:'Soft stutter'}
const platforms = {all:'All',dwarf:'MOD Dwarf',linux:'Linux',win:'Windows',mac:'macOS',jsfx:'JSFX'}
const formats = {
  dwarf:['MOD Dwarf','LV2 · ARM64'], linux:['Linux','x86-64'],win:['Windows','x64'],mac:['macOS','Intel + Apple silicon'],jsfx:['REAPER','JSFX']
}
const desktop = {
  linux:[['LV2','Linux-LV2','Linux-x86_64-LV2.tar.gz'],['VST3','Linux-VST3','Linux-x86_64-VST3.zip']],
  win:[['VST3','Windows-VST3','Windows-x64-VST3.zip']],
  mac:[['VST3','macOS-VST3','macOS-VST3.zip'],['AU','macOS-AU','macOS-AU.zip']]
}
const icons = {all:'grid',dwarf:'dwarf',linux:'linux',win:'win',mac:'mac'}
const paths = p => p.formats ? p.formats : p.id==='overglint' ? ['dwarf','linux','win','mac','jsfx'] : p.pkg ? ['dwarf','linux','win','mac'] : ['dwarf']
const play = (p,k) => '<button class="demo" data-demo="'+k+'" aria-label="Play '+(demos[k]||p.name)+' demo">'+svg('play')+(demos[k]||'Listen')+'</button>'
function actions(p) {
  return `<div class="actions">
    <div class="downloads">
      <button class="download" data-files="${p.id}" aria-label="Downloads for ${p.name}">${svg('get')}${p.recipe?'Get recipes':'Download'}</button>
      ${modButtons(p)}
    </div>
    <div class="project-links">
      <a href="${p.project||p.repo}" aria-label="${p.name} repository">${svg('github')}Repository</a>
      ${p.origin?link(p.origin,'Original'):''}
    </div>
  </div>`
}
const interactive={
  aallokko:['Try Drum Focus','Press Play and listen to the mid band with the headphones beside Punch. Try 50 / 50 to compare the original detector. Choose another recording beside Play to hear the same settings on a different source.',568],
  luode:['Try the bass riff','Select Tilt · Balance and press Play. Switch between Cut and Boost to hear the balance change around 145 Hz. Select ⛶ beside the power switch for a larger view.',593],
  'double-tracker':['Try Bright Pick','Adjust Timing, then hold Mono Check. At 55:45, Mix gives you 55% original and 45% double.',690],
  overglint:['Try Swansong','Move Dyno from Post to Pre and listen to the guitar attack. Follow the green and amber meters to see which bands change.',845],
  deusva:['Try a recorded bass','The Dwarf noise profile is ready. Loop the pause and use the footswitch to compare. Learn uses a quiet part of the same recording.',690],
  fast:['Try the reverb','Raise Mix and turn up High decay for a longer tail. For shimmer, try Pitch shift at +5 st and Pitch mix at 35%. Choose Upload to hear your own recording.',700],
  zam:['Try the crossover strip','Solo a band, then drag the red or blue handle. The triangles mark 160 Hz and 1,400 Hz. Double-click either handle to reset it.',740]
}
function performanceDetails(p) {
  if(!p.cpu) return p.test?'<details><summary>'+svg('down')+'<strong>'+p.test+'</strong> · '+p.machine+'</summary><p>'+p.measurement+' '+link(p.benchmark,'Test details')+'</p></details>':''
  const {readings,note,source,measuredVersion}=p.cpu
  const lines=readings.map(([label,load,version])=>
    `<span class="cpu-row"><span>${label}</span><span><strong>${load}</strong>${version?' ('+version+')':''}</span></span>`
  ).join('')
  return `<details class="cpu">
    <summary><span class="cpu-heading">${svg('down')}MOD Dwarf CPU <span>· one core${measuredVersion?' · '+measuredVersion:''}</span></span>${lines}</summary>
    <p>Measured for one plug-in at 48 kHz with 256-frame blocks. ${note}${source?' '+link(source,'Test details'):''}</p>
  </details>`
}
function card(p) {
  const intro=`<div class="type">${p.type}</div><h3>${p.name}</h3><p>${p.text}</p>`+
    (p.credit?'<p class="origin">'+p.credit+'</p>':'')
  const stats=performanceDetails(p)
  if(interactive[p.id]){
    const [title,tip,height]=interactive[p.id]
    const path=p.id+'.html?v='+(p.id==='aallokko'?'031':p.id==='luode'?'18':'11')
    return `<article id="${p.id}" class="card tracker">
      <div class="copy">
        ${intro}${stats}
        <p class="try"><strong>${title}</strong>${tip}</p>
        <div class="demos">${tracks[p.id]?'<button class="demo" data-demo="'+p.id+'" aria-describedby="listen-safety">'+svg('play')+'Dry / FX</button>':''}
        <a href="${path}">Open full size ${svg('external')}</a>
        ${p.art?'<button class="demo" data-zoom="'+p.id+'">'+svg('expand')+'Panels</button>':''}</div>
        ${actions(p)}
      </div>
      <iframe title="${p.name} interactive demo" loading="${p.id==='double-tracker'?'eager':'lazy'}" src="${path}" height="${height}"></iframe>
    </article>`
  }
  const horizontal = ['prism','helm'].includes(p.id)
  const shots = p.art.slice(0,p.id==='helm'?2:1)
      .map(([src,title])=>'<img alt="'+title+' panel" loading="'+(p.section?'lazy':'eager')+'" src="img/'+src+'">').join('')
  return '<article id="'+p.id+'" class="card'+(horizontal?' horizontal':'')+'">'+
      '<button class="stage" data-zoom="'+p.id+'" aria-label="Enlarge '+p.name+' screenshots"'+(p.caption?' aria-describedby="'+p.id+'-caption"':'')+'>'+
      '<span class="shots">'+shots+'</span><span class="expand">'+svg('expand')+'</span>'+
      (p.caption?'<span id="'+p.id+'-caption" class="caption">'+p.caption+'</span>':'')+'</button>'+
      '<div class="copy">'+intro+stats+
      (p.id==='helm'?'<details><summary>'+svg('down')+'<strong>How JT tracks a note</strong></summary><p>You hear the string through Helm’s filter while JT finds the pitch. On a clean pluck, three consistent readings from the absolute difference function (ADF) can lock a low note early. For a hard attack, JT cross-checks YIN estimates over 6 and 15 ms. Pitch CV follows slides and bends as the synth fades in. '+link(p.repo+'#bass-tracking-improvements','Tracking and wiring')+'</p></details>':'')+
      '<div class="demos">'+p.demos.map(k=>play(p,k)).join('')+'</div>'+
      actions(p)+'</div></article>'
}
const modBuilds=[
  {id:'aallokko',name:'Aallokko Dynamics Shaper',href:'https://builder.mod.audio/install/uxv9t2bs'},
  {id:'luode',name:'Luode EQ',href:'https://builder.mod.audio/install/c1yhj06a'},
  {id:'double-tracker',name:'Double Tracker',href:'https://builder.mod.audio/install/x_a82zcg'},
  {id:'overglint',name:'Overglint',href:'https://builder.mod.audio/install/4rskn19p'},
  {id:'deusva',name:'Deusva',href:'https://builder.mod.audio/install/ntzrrdi2'},
  {id:'fast',name:'Shimmizita Fast',href:'https://builder.mod.audio/install/mvt0m8c_'},
  {id:'zam',name:'ZaMultiCompX2 Extended',href:'https://builder.mod.audio/install/pcbtsimk'},
  {id:'jt',name:'JT Bass MIDI CV',href:'https://builder.mod.audio/install/2i1o6eb9'},
  {id:'helm',name:'Helm Synth for bass',href:'https://builder.mod.audio/install/7pr7_j2z'},
]
function modButtons(p){
  const pair=p.id==='helm'
  const builds=modBuilds.filter(b=>b.id===p.id || (pair && b.id==='jt'))
  return builds.map(({id,name,href})=>{
    const label=pair?(id==='jt'?'Install JT':'Install Helm'):'Install on MOD'
    return `<a data-builder="${id}" href="${href}" target="_blank" rel="noopener noreferrer"
      aria-label="${label} (${name}, opens MOD Cloud Builder in a new tab)">${label}${svg('external')}</a>`
  }).join('')
}
function modInstall(p){
  const buttons=modButtons(p)
  if(!buttons)return ''
  return `<div class="mod-choice">
    <strong>MOD Cloud Builder</strong>
    <p>Connect your Dwarf, Duo or Duo X by USB and select Install in the new tab.${p.id==='helm'?' Install both plug-ins. '+link(p.repo+'#connect-the-plug-ins','Wiring guide'):''}</p>
    <div class="mod-buttons">${buttons}</div>
  </div>`
}
const groups=['plugins','optimized','recommended']
for(const id of groups) $('#'+id+' .cards').innerHTML=plugins.filter(p=>(p.section||'plugins')===id).map(card).join('')
let active='all'
$('.filters').innerHTML=Object.entries(platforms).map(([id,name])=>'<button data-filter="'+id+'" aria-pressed="'+(id==='all')+'">'+(icons[id]?svg(icons[id]):'')+name+'</button>').join('')
function filter(key) {
  active=key
  const desktopOnly=!['all','dwarf'].includes(key)
  for(const a of document.querySelectorAll('.downloads a[data-builder]'))a.hidden=desktopOnly
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===key))
  for(const p of plugins) $('#'+p.id).hidden=key!=='all'&&!paths(p).includes(key)
  for(const id of groups.slice(1)) $('#'+id).hidden=!$('#'+id+' .card:not([hidden])')
  for(const frame of document.querySelectorAll('.tracker[hidden] iframe'))stopDemoFrame(frame)
  $('#plugins').classList.toggle('reduced',desktopOnly)
}
// Keep previously shared links pointing at the individual install buttons.
function showModLinks(){
  if(location.hash!=='#mod-install')return
  filter('dwarf')
  $('#plugins').scrollIntoView({behavior:'instant'})
}
window.addEventListener('hashchange',showModLinks)
showModLinks()
const dialog=$('dialog')
function modal(kind,html) {
  dialog.className=kind
  $('#panel').innerHTML=html
  if(!dialog.open)dialog.showModal()
  else dialog.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  dialog.scrollTop=0
}
function zoom(p,n=0) {
  const [src,title]=p.art[n]
  modal('gallery','<h2 id="modal-title">'+p.name+'</h2><img src="img/'+src+'" alt="'+title+' panel">'+
    '<div class="tabs">'+p.art.map((a,i)=>'<button data-shot="'+i+'" data-id="'+p.id+'" aria-pressed="'+(i===n)+'">'+a[1]+'</button>').join('')+'</div>')
}
function files(p) {
  function getfile(url,label,platform){
    const data=platform?` data-plugin="${p.id}" data-platform="${platform}" data-format="${label}"`:''
    return `<a class="get" href="${url}"${data}>${svg('get')}${label}</a>`
  }
  const desktopTag=p.desktopTag||tag
  const builds=p.packages||native+'download/'+desktopTag+'/'
  let html='<h2 id="modal-title">'+p.name+'</h2><p>'+p.info+'</p>'
  if(p.packages)html+=$('#download-notice').innerHTML
  if (p.recipe) {
    html+='<div class="row"><strong>MOD Builder</strong>'+getfile(p.recipe,'Stereo .mk')+getfile(upstream+'/raw/main/bass-prism.mk','Mono .mk')+'</div><p>These are build recipes. Use the upstream project for installation instructions.</p>'+link(p.repo,'HLG Audio Labs repository')
  } else {
    html+=modInstall(p)
    for(const key of paths(p)){
      let choices=''
      if(key==='dwarf')choices=getfile(p.dwarf,p.id==='helm'?'Suite ZIP':'LV2',key)
      else if(key==='jsfx')choices=getfile(over+'JSFX.zip','JSFX',key)
      else for(const [fmt,suffix,old] of desktop[key]) {
        const base=key==='mac' && p.macRelease ? p.repo+'/releases/download/'+p.macRelease+'/' : builds
        const archive=p.desktopFiles?p.desktopFiles[fmt]:p.id==='double-tracker'?'DoubleTracker-0.2.1-'+suffix+'.zip':
          p.id==='overglint'?'Overglint-1.2.1-'+old:p.pkg+'-'+suffix+'.zip'
        choices+=getfile(base+archive,fmt,key)
      }
      html+='<div class="row'+(active===key?' selected':'')+'"><div><strong>'+formats[key][0]+'</strong><small>'+formats[key][1]+'</small></div>'+choices+'</div>'
    }
    if(p.macRelease)html+='<p class="fine">The macOS buttons download the previous tested build. '+link(p.repo+'/releases/tag/'+p.macRelease,'Mac source and checksums')+'</p>'
    if(p.modDesktop)html+='<div class="row"><div><strong>MOD Desktop</strong><small>Linux x86-64</small></div>'+getfile(p.modDesktop,'LV2','mod-desktop')+'</div>'
    const pack=p.pkg&&p.id!=='overglint'&&p.id!=='double-tracker'
    if(p.desktopTag)html+='<div class="sources">'+link(p.repo+'/releases/download/'+p.release+'/SHA256SUMS','MOD checksums')+link(builds+'SHA256SUMS','Desktop checksums')+'</div>'
    if(pack)html+='<p class="fine">Linux editors require glibc 2.38 and GLIBCXX_3.4.32 or newer. Windows uses the '+link('https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist?view=msvc-170','Visual C++ x64 runtime')+'. Mac builds are ad hoc signed and unnotarized.</p>'
    if(p.id==='aallokko'){
      html+='<div class="row"><div><strong>MOD Duo</strong><small>ARMv7 · tested in emulation</small></div>'+getfile(aallokkoBase+'Duo.tar.gz','LV2')+'</div>'
      html+='<div class="row"><div><strong>MOD Duo X</strong><small>ARM64 · tested in emulation</small></div>'+getfile(aallokkoBase+'Duo-X.tar.gz','LV2')+'</div>'
      html+='<div class="row"><div><strong>First Dwarf install</strong><small>Linux · Python 3 · Use MOD Builder for updates</small></div>'+getfile(aallokkoBase+'Dwarf.pyz','PYZ')+'</div>'
      html+='<div class="row"><div><strong>Offline players</strong><small>Open in a browser</small></div>'+getfile(aallokkoBase+'Demo.html','Demo')+getfile(aallokkoBase+'Detector.html','Detector')+'</div>'
      html+='<div class="sources">'+link(aallokkoBase+'MOD-source.tar.gz','MOD source')+link('mod-builder/aallokko.mk','Build recipe')+'</div>'
    }
    if(p.id==='luode'){
      html+='<div class="row"><div><strong>MOD Duo</strong><small>ARMv7 · tested in emulation</small></div>'+getfile(builds+'Luode-EQ-0.9.1-Duo.tar.gz','LV2')+'</div>'
      html+='<div class="row"><div><strong>MOD Duo X</strong><small>ARM64 · tested in emulation</small></div>'+getfile(builds+'Luode-EQ-0.9.1-Duo-X.tar.gz','LV2')+'</div>'
      html+='<div class="row"><div><strong>Offline demo</strong><small>Open in a browser</small></div>'+getfile(builds+'Luode-EQ-0.9.1-Demo.html','HTML')+'</div>'
      html+='<div class="row"><div><strong>First Dwarf install</strong><small>Linux · Python 3 · Use MOD Builder for updates</small></div>'+getfile(builds+'Luode-EQ-0.9.1-Dwarf.pyz','PYZ')+'</div>'
    }
    if(p.packages){
      html+='<div class="sources">'+link(p.repo+'/releases/tag/'+p.release,'Release '+p.version)+
        link(p.source,p.desktopSource?'LV2 source':'Complete source')+(p.desktopSource?link(p.desktopSource,'Desktop source'):'')+
        link(builds+'SHA256SUMS','Checksums')+'</div>'
    }else{
      html+='<div class="sources">'+link(p.repo+'/releases/tag/'+p.release,'Dwarf release')+link(p.source,'Dwarf source')+
        (p.pkg?link(native+'tag/'+desktopTag,'Desktop release')+link(builds+'Desktop-source.zip','Desktop source'):'')+'</div>'
    }
    html+='<div class="sources">'+link(mine+'audio-plugins/tree/main/docs/mod-builder','MOD Builder recipes and source')+'</div>'
  }
  modal('files',html)
  if(!p.recipe)window.dispatchEvent(new CustomEvent('downloads-opened',{detail:p.id}))
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const d=b.dataset
  const project=plugins.find(p=>p.id===(d.id||d.files||d.zoom))
  if('filter'in d)filter(d.filter)
  if(d.files)files(project)
  if(d.zoom)zoom(project)
  if('shot'in d)zoom(project,Number(d.shot))
  if(b.classList.contains('dismiss'))dialog.close()
})
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
document.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',()=>filter('all')))
$('#linux-builds').addEventListener('click',()=>filter('linux'))
