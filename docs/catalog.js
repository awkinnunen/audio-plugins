'use strict'
const $ = s => document.querySelector(s)
const svg = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const git = 'https://github.com/'
const mine = git+'awkinnunen/'
const native = mine+'audio-plugins/releases/'
const tag = 'desktop-2026-12-21-wave'
const fastTag='dwarf-fast-2026-12-26'
const fastFiles=mine+'Shimmizita-Fast/releases/download/'+fastTag+'/'
const zamFiles=mine+'ZaMultiCompX2-Extended/releases/download/v1.0.2-ui.1/ZaMultiCompX2-Extended-1.0.2-'
const overTag='v1.2.1-ui.3'
const trackerTag='v0.3.0'
const deusvaTag='v1.1.0-ui.1'
const overFiles=mine+'Overglint/releases/download/'+overTag+'/'
const over=overFiles+'Overglint-1.2.1-'
const deusvaFiles=mine+'Deusva/releases/download/'+deusvaTag+'/'
const helm = mine+'Helm-Bass-Synth-Suite/releases/download/v1.2.1/'
const upstream = git+'danimourinho/bass-prism'
const link = (url,text) => '<a href="'+url+'">'+text+' '+svg('external')+'</a>'
const trackerFiles=mine+'Double-Tracker/releases/download/'+trackerTag+'/'
const luodeTag = 'luode-eq-v0.9.4'
const luodeFiles = native+'download/'+luodeTag+'/'
const aallokkoTag = 'aallokko-v0.3.3'
const aallokkoFiles = native+'download/'+aallokkoTag+'/'
const aallokkoBase = aallokkoFiles+'Aallokko-Dynamics-Shaper-0.3.3-'
const plugins = [
  {
    id:'double-tracker', name:'Double Tracker', type:'Bass & guitar doubler', repo:mine+'Double-Tracker',
    text:'Double Tracker is a real-time stereo doubler for bass and guitar. It creates a second voice from a mono input, varying the timing and pitch slightly as you play. Bass Mono keeps the lows centred and Body Width controls the stereo spread of the low mids.',
    cpu:{
      measuredVersion:'v0.2',
      readings:[['Default settings','5.40%']],
      note:'Measured on version 0.2 with a 16-second bass recording. The median of four runs is shown here. Version 0.3.0 has not been measured on the pedal.'
    },
    info:'The plug-in starts with Bass Mono at 200 Hz and HF Fix at 5.5 kHz / 75%. The demo uses 280 Hz and 8 kHz / 100%. New instances get independent takes. HF Fix fades the high-frequency double toward the original. Existing settings may sound different. A stored value of 9 now means 75% fade. Use a mono source and two outputs on MOD Dwarf. In your DAW, start with a centred signal on a stereo track. A stereo input is averaged to mono. macOS builds are ad hoc signed and unnotarized. Windows builds are unsigned.',
    pkg:'DoubleTracker', version:'0.3.0', dwarf:trackerFiles+'DoubleTracker-0.3.0-dwarf.tar.gz',
    source:trackerFiles+'DoubleTracker-0.3.0-source.zip', release:trackerTag, packages:trackerFiles
  },
  {
    id:'aallokko',name:'Aallokko Dynamics Shaper',type:'Multiband dynamics',repo:mine+'audio-plugins',
    project:mine+'audio-plugins/tree/main/aallokko',
    art:[['aallokko-linux.png?v=033','Linux'],['aallokko-expander.png?v=033','Expander'],['aallokko-gate.png?v=033','Gate']],
    text:'Aallokko is a stereo multiband compressor and transient designer. You can adjust compression, Punch and Sustain independently in up to twelve bands. Turning up Punch in the mids brings out the crack of a snare while leaving the low end alone.',
    info:'The input and output spectra now run in the background. Version 0.3.3 starts with Drum Focus and Guard on. The shield flashes when the stereo limiter catches a sample above 0 dBFS. Peak shows the level before Guard. Out and the output spectrum show the limited signal. Click the shield to bypass Guard. On Linux, extract one LV2 bundle to ~/.lv2/ or the VST3 bundle to ~/.vst3/ and rescan your host. Choose the Linux ZIPs for native editors. On MOD, save your board before installing and refresh the browser afterwards.',
    cpu:{
      readings:[
        ['3 bands · Crossover test','3.05%','v0.3.3'],
        ['12 bands · Crossover test','9.09%','v0.3.3'],
        ['Drum Focus · Guard on','7.65%','v0.3.2'],
        ['Drum Focus · Guard + In/Out spectrum analyzer','12.02%','v0.3.2'],
        ['3 bands · Compression only','5.88%','v0.2.1'],
        ['3 bands · Compression + transient shaping','7.46%','v0.2.1'],
        ['12 bands · Compression only','17.32%','v0.2.1'],
        ['12 bands · Compression + transient shaping (Linked)','25.72%','v0.2.1'],
        ['12 bands · Compression + transient shaping (Linked) + In/Out spectrum analyzer','31.06%','v0.2.1']
      ],
      note:'The two crossover tests use a repeating stereo signal with the spectrum off. Each value is the median of six runs. The older Drum Focus and compression tests use different settings. Compare like setups only.',
      source:mine+'audio-plugins/blob/aallokko-v0.3.3/aallokko/CHANGELOG.md#dwarf-measurements'
    },
    version:'0.3.3',dwarf:aallokkoBase+'Dwarf.tar.gz', packages:aallokkoFiles, release:aallokkoTag,
    source:aallokkoBase+'Source.zip',formats:['dwarf','linux'],
    modDesktop:aallokkoBase+'Linux-x86_64.tar.gz',
    desktopFiles:{LV2:'Aallokko-Dynamics-Shaper-0.3.3-Linux-x86_64-LV2.zip',VST3:'Aallokko-Dynamics-Shaper-0.3.3-Linux-x86_64-VST3.zip'}
  },
  {
    id:'luode', name:'Luode EQ', type:'Stereo dynamic EQ', repo:mine+'audio-plugins',
    project:mine+'audio-plugins/tree/main/luode',
    art:[['luode.png?v=094','Linux · Auto'],['luode-tall.png?v=094','Linux · Tall'],['luode-manual.png?v=094','Linux · Manual'],['luode-mod.png?v=094','MOD'],['luode-mod-expanded.png?v=094','MOD · Expanded']],
    text:'Luode is a dynamic parametric EQ with up to twelve bands. Each band can process the full stereo signal, the Mid or the Side. Choose a fixed cut or boost, let Auto follow your playing, or set the threshold, ratio, attack and release yourself.',
    credit:link('https://github.com/x42/fil4.lv2/tree/v0.8.13','Based on the x42 fil4 equalizer'),
    cpu:{
      measuredVersion:'v0.9.4',
      readings:[['8 filters · Stereo','3.65%'],['8 filters · High cut on Mid','3.35%'],['8 filters · High cut on Side','3.35%']],
      note:'Six static bands plus low and high cut, with meters and spectrum off. Median audio-thread time across six runs. With all eight filters in stereo, the same test took 4.22% on 0.9.2.',
      source:'luode-cpu.html?v=094'
    },
    info:'Version 0.9.4 calculates the spectrum in the background and speeds up the high cut on Mid or Side. The MOD build keeps all 324 ports. After installing, refresh the MOD page and select ⛶ beside the power switch. On Linux x86-64, copy the complete LuodeEQ.lv2 folder to ~/.lv2/ or LuodeEQ.vst3 to ~/.vst3/ and restart the host. Both formats use X11 or XWayland and Cairo. Check Shape automation in older VST3 projects. Supported rates are 44.1–96 kHz.',
    version:'0.9.4',dwarf:luodeFiles+'Luode-EQ-0.9.4-Dwarf.tar.gz', packages:luodeFiles, release:luodeTag,
    source:luodeFiles+'Luode-EQ-0.9.4-Source.zip', formats:['dwarf','linux'],
    desktopFiles:{LV2:'Luode-EQ-0.9.4-Linux-x86_64-LV2.zip',VST3:'Luode-EQ-0.9.4-Linux-x86_64-VST3.zip'}
  },
  {
    id:'overglint', name:'Overglint', type:'Audio enhancer', repo:mine+'Overglint',
    art:[['overglint.png?v=wave1','Desktop'],['overglint-mod.png?v=wave1','MOD Dwarf']],
    text:'Overglint is a stereo audio enhancer based on the four-band design described in Ray Dolby’s paper “An Audio Noise Reduction System”. It uses upward compression to bring out quiet details. The Exciter adds upper harmonics, while the adaptive saturation stage draws on Airwindows’ Dyno.',
    credit:link('https://aes.org/publications/elibrary-page/?id=1083','Inspired by Ray Dolby’s research'),
    cpu:{
      readings:[['Dyno and Exciter on','14.23–16.10%'],['Both off','4.78%']],
      note:'These figures predate the MOD meter update. With all four Dyno bands active, the stereo test used 14.23% in Pre, 14.41% in Parallel and 14.46% in Post. The same test used 4.78% with Dyno and Exciter off. A recorded bass part used 16.10% in Post.',
      source:mine+'Overglint/blob/'+overTag+'/docs/dyno.md#dwarf-performance'
    },
    info:'For the REAPER flicker fix, choose Linux LV2. Quit REAPER, replace the entire ~/.lv2/Overglint.lv2 folder with the extracted bundle and reopen your project. Your settings and sound stay the same. The MOD build includes the pedalboard saving fix for Starless 19.',
    pkg:'Overglint', version:'1.2.1', dwarf:over+'Dwarf-LV2.tar.gz',
    source:over+'LV2-source.zip', release:overTag, macRelease:'v1.2.1-ui.2', packages:overFiles, desktopSource:over+'source.zip'
  },{
    id:'deusva', name:'Deusva', type:'Transparent, adaptive noise reduction with no added latency', repo:mine+'Deusva',
    art:[['deusva.png?v=wave1','MOD Dwarf'],['deusva-desktop.png?v=wave1','Desktop']],
    text:'Deusva is an adaptive four-band noise gate built around IIR filters. Mute the strings and press Learn to capture the noise profile of your rig in two seconds. Each band responds independently, so Deusva can reduce high-frequency hiss while a low note is still ringing. Press Listen to hear what it removes.',
    cpu:{
      readings:[['Deusva','1.85%','v0.4']],
      note:'Average of three 10-second runs after Learn with Hum off. The v0.4 measurement predates the smoother attack in Deusva 1.1.0.'
    },
    info:'Deusva opens smoothly while preserving sharp attacks. Release sets how quickly noise reduction returns, from 10 to 500 ms. Listen isolates the removed sound. Your session saves the noise profile. The LV2 bundle keeps its original Usva name for compatibility.',
    pkg:'Deusva', version:'1.1.0', dwarf:deusvaFiles+'Deusva-dwarf.tar.gz',
    source:deusvaFiles+'Deusva-1.1.0-source.zip', release:deusvaTag, packages:deusvaFiles, desktopSource:deusvaFiles+'Deusva-desktop-source.zip'
  },{
    id:'helm', name:'Helm Bass Synth Suite', type:'Bass-to-CV tracker + synth', repo:mine+'Helm-Bass-Synth-Suite',
    art:[['helm.jpg?v=120','Helm Bass'],['jt.png?v=110','JT Bass MIDI CV']],
    text:'Play a synth with your bass guitar. JT Bass MIDI CV tracks each pluck, slide and bend. Helm Bass lets the string attack through its filter, then fades in the synth as the pitch settles. You can also play up to eight voices from a MIDI keyboard.',
    info:'Connect JT’s audio and four CV outputs to Helm and choose JT Live. Turn on Crossfade for the three example snapshots. To try the revised Morph sounds, turn Crossfade and Sync off in JT. The bank includes 48 sounds plus Default.',
    demos:['filtered','arp','stutter'], version:'1.2.1', dwarf:helm+'Helm-Bass-Synth-Suite.zip',
    source:helm+'Source.zip', release:'v1.2.1'
  },{
    id:'zam', name:'ZaMultiCompX2 Extended', type:'Three-band compressor', repo:mine+'ZaMultiCompX2-Extended',
    art:[['zam.png?v=wave1','MOD Dwarf'],['zam-desktop.png?v=wave1','Desktop']],
    text:'A new panel for Damien Zammit’s stereo compressor puts all three bands, live transfer curves and gain reduction in one view. Switch detectors or sum the bass to mono.',
    test:'30–48% less CPU time', machine:'Desktop benchmark',
    measurement:'In the original optimization test at 48 kHz and 128 frames per block, processing 256,000 frames took 82 → 57 ms in Average and 84 → 44 ms in Max. This measures the DSP change on desktop. Dwarf results and Dual Mono load can differ.',
    benchmark:git+'zamaudio/zam-plugins/pull/113', origin:git+'zamaudio/zam-plugins/tree/master/plugins/ZaMultiCompX2',
    info:'Version 1.0.2 includes the red and blue crossover handles on every platform. Use Low crossover and High crossover for new automation. The legacy lanes preserve previous VST3 and AU projects.',
    pkg:'ZaMultiCompX2-Extended', version:'1.0.2', desktopTag:tag,
    dwarf:zamFiles+'Dwarf.tar.gz', modDesktop:zamFiles+'MOD-Desktop-Linux-x86_64.tar.gz',
    source:zamFiles+'source.tar.gz', release:'v1.0.2-ui.1'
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
    info:'On MOD, drag the logo or title to move the pedal. Reload the MOD interface after updating. The demo uses 21.5% Mix with Pitch Shift and Pitch Mix both at zero. Low and high decay times are 1.95 and 6.8 seconds. Fast keeps all twelve controls and double-precision delay lines. Its own identifier lets it run alongside the original.',
    pkg:'ShimmizitaFast', version:'2.2', desktopTag:tag, dwarf:fastFiles+'ShimmizitaFast-Dwarf.tar.gz',
    source:fastFiles+'ShimmizitaFast-source.zip', release:fastTag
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
  filtered:'Helm · Filtered', arp:'Helm · Arp', stutter:'Helm · Stutter'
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
  helm:['Try the updated presets','Press Play and switch between CM Grit Bass and CM Diddly. Listen to the pluck and watch how Waveform and Harmonic shape the note. Your recordings stay on your device.',770],
  aallokko:['Try Drum Focus','Press Play and listen to the mid band with the headphones beside Punch. Drag the solid line to set Threshold or the dashed line to cut or boost the band. The small Trim knob sets the overall level.',568],
  luode:['Try the bass riff','Select Tilt · Balance and press Play. Switch between Cut and Boost to hear the balance change around 145 Hz. Select ⛶ beside the power switch for a larger view.',593],
  'double-tracker':['Try Tight Pick','Toggle HF Fix to hear the pick attack change. Choose New take for a different double, or switch to Bright Pick for bass.',785],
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
function trackingHelp(p) {
  return '<details><summary>'+svg('down')+'<strong>How JT tracks a note</strong></summary><p>JT listens for fresh attacks even when you repeat the same note. It checks pitch estimates against the ringing string to reduce unintended octave changes as a note fades. Try Repluck for fast runs. '+link(p.repo+'#bass-tracking-improvements','Tracking and wiring')+'</p></details>'
}
function card(p) {
  const intro=`<div class="type">${p.type}</div><h3>${p.name}</h3><p>${p.text}</p>`+
    (p.credit?'<p class="origin">'+p.credit+'</p>':'')
  const stats=performanceDetails(p)
  if(interactive[p.id]){
    const [title,tip,height]=interactive[p.id]
    const path=p.id+'.html?v='+(p.id==='helm'?'121':p.id==='double-tracker'?'030':p.id==='aallokko'?'033':p.id==='luode'?'094':p.id==='fast'?'13':'12')
    return `<article id="${p.id}" class="card tracker">
      <div class="copy">
        ${intro}${stats}
        <p class="try"><strong>${title}</strong>${tip}</p>
        <div class="demos">
        <a href="${path}">Open full size ${svg('external')}</a>
        ${p.art?'<button class="demo" data-zoom="'+p.id+'">'+svg('expand')+'Panels</button>':''}</div>
        ${p.id==='helm'?'<div class="demos comparisons">'+p.demos.map(k=>play(p,k)).join('')+'</div>'+trackingHelp(p):''}
        ${actions(p)}
      </div>
      <iframe ${p.id==='helm'?'allowfullscreen ':''}title="${p.name} interactive demo" loading="${p.id==='double-tracker'?'eager':'lazy'}" src="${path}" height="${height}"></iframe>
    </article>`
  }
  const horizontal = p.id==='prism'
  const shots = p.art.slice(0,1)
      .map(([src,title])=>'<img alt="'+title+' panel" loading="'+(p.section?'lazy':'eager')+'" src="img/'+src+'">').join('')
  return '<article id="'+p.id+'" class="card'+(horizontal?' horizontal':'')+'">'+
      '<button class="stage" data-zoom="'+p.id+'" aria-label="Enlarge '+p.name+' screenshots"'+(p.caption?' aria-describedby="'+p.id+'-caption"':'')+'>'+
      '<span class="shots">'+shots+'</span><span class="expand">'+svg('expand')+'</span>'+
      (p.caption?'<span id="'+p.id+'-caption" class="caption">'+p.caption+'</span>':'')+'</button>'+
      '<div class="copy">'+intro+stats+
      '<div class="demos">'+p.demos.map(k=>play(p,k)).join('')+'</div>'+
      actions(p)+'</div></article>'
}
const modBuilds=[
  {id:'aallokko',name:'Aallokko Dynamics Shaper',lv2:'8.2',href:'https://builder.mod.audio/install/dtqfoh03'},
  {id:'luode',name:'Luode EQ',lv2:'16.12',href:'https://builder.mod.audio/install/svko2d_0'},
  {id:'double-tracker',name:'Double Tracker',lv2:'2.6',href:'https://builder.mod.audio/install/wxpz9rcq'},
  {id:'overglint',name:'Overglint',lv2:'6.4',href:'https://builder.mod.audio/install/l8408k7d'},
  {id:'deusva',name:'Deusva',lv2:'2.6',href:'https://builder.mod.audio/install/thu4ux5x'},
  {id:'fast',name:'Shimmizita Fast',lv2:'2.2',href:'https://builder.mod.audio/install/z5qbr3sl'},
  {id:'jt',name:'JT Bass MIDI CV',lv2:'2.4',href:'https://builder.mod.audio/install/4x3c0nji'},
  {id:'helm',name:'Helm Bass',lv2:'4.2',href:'https://builder.mod.audio/install/u72mahvq'},
  {id:'zam',name:'ZaMultiCompX2 Extended',href:'https://builder.mod.audio/install/pcbtsimk'},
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
  const modVersion=modBuilds.find(b=>b.id===p.id)?.lv2
  if(!buttons)return ''
  return `<div class="mod-choice">
    <strong>MOD Cloud Builder${modVersion ? ' · LV2 '+modVersion : ''}</strong>
    <p>Connect your Dwarf, Duo or Duo X by USB and select Install in the new tab.${p.id==='helm'?' For bass guitar, install both plug-ins. For MIDI alone, install Helm. '+link(p.repo+'#connect-the-plug-ins','Wiring guide'):''}</p>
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
        const archive=p.desktopFiles?p.desktopFiles[fmt]:p.id==='double-tracker'?'DoubleTracker-'+p.version+'-'+suffix+'.zip':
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
    if(p.id==='helm'){
      html+='<div class="row"><div><strong>Web player</strong><small>Open offline in a browser</small></div>'+getfile(helm+'Helm-Bass-Web.html','HTML')+getfile(helm+'Helm-Bass-Web-Source.zip','Source')+'</div>'
      html+='<div class="row"><div><strong>Example pedalboard</strong><small>MOD Dwarf · three snapshots</small></div>'+getfile(helm+'Helm-Bass-Synth-Suite.modpedalboard','Board')+'</div>'
      html+='<div class="sources">'+link(helm+'SHA256SUMS','Checksums')+link(p.repo+'#morph','Morph guide')+'</div>'
    }
    if(p.id==='aallokko'){
      html+='<div class="row"><div><strong>MOD Duo</strong><small>ARMv7 · tested in emulation</small></div>'+getfile(aallokkoBase+'Duo.tar.gz','LV2')+'</div>'
      html+='<div class="row"><div><strong>MOD Duo X</strong><small>ARM64 · tested in emulation</small></div>'+getfile(aallokkoBase+'Duo-X.tar.gz','LV2')+'</div>'
      html+='<div class="row"><div><strong>First Dwarf install</strong><small>Linux · Python 3 · Use MOD Builder for updates</small></div>'+getfile(aallokkoBase+'Dwarf.pyz','PYZ')+'</div>'
      html+='<div class="row"><div><strong>Offline players</strong><small>Open in a browser</small></div>'+getfile(aallokkoBase+'Demo.html','Demo')+getfile(aallokkoBase+'Detector.html','Detector')+'</div>'
      html+='<div class="sources">'+link(aallokkoBase+'MOD-source.tar.gz','MOD source')+link('mod-builder/aallokko.mk','Build recipe')+link(p.project.replace('/tree/','/blob/')+'/CHANGELOG.md','Changelog')+'</div>'
    }
    if(p.id==='luode'){
      html+='<div class="row"><div><strong>MOD Duo</strong><small>ARMv7 · tested in emulation</small></div>'+getfile(builds+'Luode-EQ-0.9.4-Duo.tar.gz','LV2')+'</div>'
      html+='<div class="row"><div><strong>MOD Duo X</strong><small>ARM64 · tested in emulation</small></div>'+getfile(builds+'Luode-EQ-0.9.4-Duo-X.tar.gz','LV2')+'</div>'
      html+='<div class="row"><div><strong>Offline demo</strong><small>Open in a browser</small></div>'+getfile(builds+'Luode-EQ-0.9.4-Demo.html','HTML')+'</div>'
      html+='<div class="row"><div><strong>First Dwarf install</strong><small>Linux · Python 3 · Use MOD Builder for updates</small></div>'+getfile(builds+'Luode-EQ-0.9.4-Dwarf.pyz','PYZ')+'</div>'
      html+='<div class="sources">'+link(builds+'Luode-EQ-0.9.4-MOD-source.tar.gz','MOD source')+link('mod-builder/luode-eq.mk','Build recipe')+link(p.project.replace('/tree/','/blob/')+'/CHANGELOG.md','Changelog')+'</div>'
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
