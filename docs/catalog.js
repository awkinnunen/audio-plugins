'use strict'
const $ = s => document.querySelector(s)
const svg = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const git = 'https://github.com/'
const mine = git+'awkinnunen/'
const native = mine+'audio-plugins/releases/'
const tag = 'desktop-2026-12-18'
const builds = native+'download/'+tag+'/'
const over = mine+'Overglint/releases/download/v1.2.1/Overglint-1.2.1-'
const helm = mine+'Helm-Bass-Synth-Suite/raw/01c11dede3cd5e0444f81faf361e705f80206886/downloads/'
const upstream = git+'danimourinho/bass-prism'
const link = (url,text) => '<a href="'+url+'">'+text+' '+svg('external')+'</a>'
const plugins = [
  {
    id:'overglint', name:'Overglint', type:'Stereo enhancer', repo:mine+'Overglint',
    art:[['overglint.png','Desktop'],['overglint-mod.png','MOD Dwarf']],
    text:'Lift quiet details, add touch-sensitive saturation and bring out upper harmonics. Route Dyno before, alongside or after upward compression in four bands.',
    info:'Compare the two meters in each band to see what the compressor lifts and where Dyno adds grit. The Exciter has its own mix. No added latency.',
    demos:['overglint'], pkg:'Overglint', version:'1.2.1', dwarf:over+'Dwarf-LV2.tar.gz',
    source:over+'LV2-source.zip', release:'v1.2.1'
  },{
    id:'deusva', name:'Deusva', type:'Adaptive noise reduction', repo:mine+'Deusva',
    art:[['deusva.png','MOD Dwarf'],['deusva-desktop.png','Desktop']],
    text:'Mute the strings and tap Learn. In two seconds Deusva learns your rig’s noise, so it can turn down hiss and mains hum while a low note still rings.',
    info:'Listen lets you hear what is being removed. The learned profile is saved with the session. Use it on a mono track. The LV2 bundle keeps its original Usva name for compatibility.',
    demos:['deusva'], pkg:'Deusva', version:'1.0.0', dwarf:mine+'Deusva/raw/v1.0.0/downloads/Deusva-dwarf.tar.gz',
    source:mine+'Deusva/raw/v1.0.0/downloads/Deusva-1.0.0-source.zip', release:'v1.0.0'
  },{
    id:'helm', name:'Helm Bass Synth Suite', type:'Bass-to-CV tracker + synth', repo:mine+'Helm-Bass-Synth-Suite',
    art:[['helm.jpg','Helm Synth for bass'],['jt.png','JTBAssMIDI CV']],
    text:'JT drives Helm over four CV connections for pitch, dynamics, note triggers and synth fade. A new ADF pitch detector works alongside YIN to catch low notes early.',
    info:'Play one bass note at a time. You hear the pluck through Helm’s filter while JT finds the pitch. The synth then fades in and follows your slides and bends. The suite includes both plug-ins, 48 presets, the installer and source.',
    demos:['filtered','arp','stutter'], version:'1.0.0', dwarf:helm+'Helm-Bass-Synth-Suite.zip',
    source:helm+'Source.zip', release:'v1.0.0-docs.1'
  },{
    id:'octo', name:'Octo Xros', type:'Split-band drive', repo:mine+'PunkXros_LSTM', branch:'/tree/codex/octo-xros',
    art:[['octo.png','Dwarf'],['octo-st.png','ST · MOD Desktop'],['octo-desktop.png','Desktop'],['octost-desktop.png','ST · desktop']],
    text:'Drive the highs and keep the bottom end under control. A neural B3K model shapes the upper band. Peak and Squash tame transients and sustain in the lows.',
    info:'Based on Guillermo Moñino Cánovas’s PunkXros_LSTM. The Dwarf build is mono. The desktop download also includes Octo Xros-ST with independent left and right processing. Existing projects keep the Punk Xros filenames.',
    demos:['octo'], pkg:'OctoXros', version:'1.0.0', dwarf:mine+'PunkXros_LSTM/releases/download/octo-v1.0.0/OctoXros-Dwarf.lv2.tar.gz',
    source:mine+'PunkXros_LSTM/archive/refs/tags/octo-v1.0.0-neon.zip', release:'octo-v1.0.0-neon'
  },{
    id:'fast', name:'Shimmizita Fast', type:'Stereo shimmer reverb', repo:mine+'Shimmizita-Fast',
    section:'optimized', art:[['fast.png','MOD Dwarf'],['shimmer-desktop.png','Desktop'],['gx.png','Original Guitarix Gxshimmizita']],
    text:'An optimized version of Guitarix’s Gxshimmizita. Blend pitch-shifted reflections with the dry signal and dial in separate decay times for the lows and highs.',
    test:'73–80% less CPU time', machine:'MOD Dwarf',
    measurement:'At 48 kHz with 256-frame blocks, a single instance used 17.7% of one core before optimization and 3.6% after at pitch 0. At +5 semitones the figures were 34.1% and 9.2%. Medians of six runs against Gxshimmizita 28.3.',
    benchmark:mine+'Shimmizita-Fast#dwarf-performance', origin:git+'brummer10/guitarix/tree/master/trunk/src/LV2/gx_shimmizita.lv2',
    info:'Fast keeps the twelve original controls and double-precision delay lines. Its own identifier lets it run alongside the original. The web demo uses +5 semitones.',
    demos:['fast'], pkg:'ShimmizitaFast', version:'Fast', dwarf:mine+'Shimmizita-Fast/releases/download/dwarf-fast-2026-12-18/ShimmizitaFast-Dwarf.tar.gz',
    source:mine+'Shimmizita-Fast/releases/download/dwarf-fast-2026-12-18/ShimmizitaFast-source.zip', release:'dwarf-fast-2026-12-18'
  },{
    id:'zam', name:'ZaMultiCompX2 Extended', type:'Three-band compressor', repo:mine+'ZaMultiCompX2-Extended',
    section:'optimized', art:[['zam.png','MOD Dwarf'],['zam-desktop.png','Desktop']],
    text:'A new panel for Damien Zammit’s stereo compressor puts all three bands, live transfer curves and gain reduction in one view. Switch detectors or sum the bass to mono.',
    test:'30–48% less CPU time', machine:'Desktop benchmark',
    measurement:'In the original optimization test at 48 kHz and 128 frames per block, processing 256,000 frames took 82 → 57 ms in Average and 84 → 44 ms in Max. This measures the DSP change on desktop. Dwarf results and Dual Mono load can differ.',
    benchmark:git+'zamaudio/zam-plugins/pull/113', origin:git+'zamaudio/zam-plugins/tree/master/plugins/ZaMultiCompX2',
    info:'Shared detector calculations and fewer meter conversions reduce CPU work. Choose Classic, Linked or Dual Mono. Solo each band to hear the crossover settings.',
    demos:['zam'], pkg:'ZaMultiCompX2-Extended', version:'1.0.0',
    dwarf:mine+'ZaMultiCompX2-Extended/releases/download/v1.0.0/ZaMultiCompX2-Extended-1.0.0-Dwarf.tar.gz',
    source:mine+'ZaMultiCompX2-Extended/releases/download/v1.0.0/ZaMultiCompX2-Extended-1.0.0-source.tar.gz', release:'v1.0.0'
  },{
    id:'prism', name:'Bass Prism Stereo', type:'Three-band bass preamp', repo:upstream, section:'recommended',
    art:[['prism.png','Bass Prism Stereo by HLG Audio Labs']],
    text:'HLG Audio Labs splits the signal into low-band compression, midrange drive and high-band drive. Mid Boost brings the grit forward without turning up the lows.',
    info:'The stereo contribution was merged into Bass Prism. Get the original MOD Builder recipes from HLG Audio Labs.',
    demos:[], version:'HLG Audio Labs', recipe:upstream+'/raw/main/bass-prism-stereo.mk'
  }
]
const tracks = {
  overglint:'Overglint', deusva:'Deusva', filtered:'Helm · Filtered', arp:'Helm · Arp', stutter:'Helm · Stutter',
  octo:'Octo Xros', fast:'Shimmizita Fast', zam:'ZaMultiCompX2'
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
const repo = p => p.repo+(p.branch||'')
const paths = p => p.id==='overglint' ? ['dwarf','linux','win','mac','jsfx'] : p.pkg ? ['dwarf','linux','win','mac'] : ['dwarf']
const play = (p,k) => '<button class="demo" data-demo="'+k+'" aria-label="Play '+(demos[k]||p.name)+' demo">'+svg('play')+(demos[k]||'Listen')+'</button>'
function download(p) {
  return '<button class="download" data-files="'+p.id+'" aria-label="Downloads for '+p.name+'">'+svg('get')+(p.recipe?'Get recipes':'Download')+'</button>'
}
function card(p) {
  const horizontal = ['octo','prism'].includes(p.id)
  const shots = p.art.slice(0,['octo','helm'].includes(p.id)?2:1)
      .map(([src,title])=>'<img alt="'+title+' panel" loading="'+(p.section?'lazy':'eager')+'" src="img/'+src+'">').join('')
  return '<article id="'+p.id+'" class="card'+(horizontal?' horizontal':'')+'">'+
      '<button class="stage" data-zoom="'+p.id+'" aria-label="Enlarge '+p.name+' screenshots"><span class="shots">'+shots+'</span><span class="expand">'+svg('expand')+'</span></button>'+
      '<div class="copy"><div class="type">'+p.type+'</div><h3>'+p.name+'</h3><p>'+p.text+'</p>'+
      (p.test?'<details><summary>'+svg('down')+'<strong>'+p.test+'</strong> · '+p.machine+'</summary><p>'+p.measurement+' '+link(p.benchmark,'Test details')+'</p></details>':'')+
      (p.id==='helm'?'<details><summary>'+svg('down')+'<strong>How JT tracks a note</strong></summary><p>You hear the string through Helm’s filter while JT finds the pitch. On a clean pluck, three consistent readings from the absolute difference function (ADF) can lock a low note early. For a hard attack, JT cross-checks YIN estimates over 6 and 15 ms. Pitch CV follows slides and bends as the synth fades in. '+link(p.repo+'#bass-tracking-improvements','Tracking and wiring')+'</p></details>':'')+
      (p.id==='prism'?'<p class="origin">'+link(upstream+'/pull/2','Stereo contribution merged upstream')+'</p>':'')+
      (p.id==='octo'?'<p class="origin">Mono on Dwarf · Mono and ST on desktop</p>':'')+
      '<div class="demos">'+p.demos.map(k=>play(p,k)).join('')+'</div>'+
      '<div class="actions">'+download(p)+'<a href="'+repo(p)+'" aria-label="'+p.name+' repository">'+svg('github')+'Repository</a>'+
      (p.origin?link(p.origin,'Original'):'')+'</div></div></article>'
}
const groups=['plugins','optimized','recommended']
for(const id of groups) $('#'+id+' .cards').innerHTML=plugins.filter(p=>(p.section||'plugins')===id).map(card).join('')
let active='all'
$('.filters').innerHTML=Object.entries(platforms).map(([id,name])=>'<button data-filter="'+id+'" aria-pressed="'+(id==='all')+'">'+(icons[id]?svg(icons[id]):'')+name+'</button>').join('')
function filter(key) {
  active=key
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===key))
  for(const p of plugins) $('#'+p.id).hidden=key!=='all'&&!paths(p).includes(key)
  for(const id of groups.slice(1)) $('#'+id).hidden=!$('#'+id+' .card:not([hidden])')
  $('#plugins').classList.toggle('reduced',!['all','dwarf'].includes(key))
}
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
const getfile=(url,label)=>'<a class="get" href="'+url+'">'+svg('get')+label+'</a>'
function files(p) {
  let html='<h2 id="modal-title">'+p.name+'</h2><p>'+p.info+'</p>'
  if (p.recipe) {
    html+='<div class="row"><strong>MOD Builder</strong>'+getfile(p.recipe,'Stereo .mk')+getfile(upstream+'/raw/main/bass-prism.mk','Mono .mk')+'</div><p>These are build recipes. Use the upstream project for installation instructions.</p>'+link(p.repo,'HLG Audio Labs repository')
  } else {
    for(const key of paths(p)){
      let choices=''
      if(key==='dwarf')choices=getfile(p.dwarf,p.id==='helm'?'Suite ZIP':'LV2')
      else if(key==='jsfx')choices=getfile(over+'JSFX.zip','JSFX')
      else for(const [fmt,suffix,old] of desktop[key]) choices+=getfile(p.id==='overglint'?over+old:builds+p.pkg+'-'+suffix+'.zip',fmt)
      html+='<div class="row'+(active===key?' selected':'')+'"><div><strong>'+formats[key][0]+'</strong><small>'+formats[key][1]+'</small></div>'+choices+'</div>'
    }
    const pack=p.pkg&&p.id!=='overglint'
    if(pack)html+='<p class="fine">Linux editors require glibc 2.38 and GLIBCXX_3.4.32 or newer. Windows uses the '+link('https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist?view=msvc-170','Visual C++ x64 runtime')+'. Mac builds are ad hoc signed and unnotarized.</p>'
    html+='<div class="sources">'+link(p.repo+'/releases/tag/'+p.release,'Dwarf release')+link(p.source,'Dwarf source')+
        (p.pkg?link(pack?native+'tag/'+tag:p.repo+'/releases/tag/'+p.release,'Desktop release')+link(pack?builds+'Desktop-source.zip':over+'source.zip','Desktop source'):'')+'</div>'
  }
  modal('files',html)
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
