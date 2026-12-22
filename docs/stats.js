// Aggregate catalog statistics. No third-party scripts run alongside the audio players.
;(() => {
  'use strict'
  const endpoint='https://awkinnunen.goatcounter.com/count'
  const catalog='/audio-plugins/'
  if(location.origin!=='https://awkinnunen.github.io' ||
     ![catalog,catalog+'index.html'].includes(location.pathname) || window!==window.top ||
     navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack==='1')return
  const query=new URLSearchParams(location.search)
  if(query.get('preview')==='1')return

  // Keep the referring site, never its path, query, credentials or fragment.
  const attribution=new URLSearchParams()
  try{
    const ref=new URL(document.referrer)
    if(['https:','http:'].includes(ref.protocol) && ref.hostname!==location.hostname)
      attribution.set('r',ref.protocol+'//'+ref.hostname+'/')
  }catch{ /* Direct visit or referrer withheld. */ }

  // Rebuild GoatCounter's campaign query from short, public labels only.
  const label=key=>{
    const value=query.get(key)
    return /^[a-z][a-z0-9_-]{0,39}$/i.test(value||'')?value.toLowerCase():''
  }
  const campaign=label('utm_campaign'), source=label('utm_source')
  if(campaign || source){
    const tags=new URLSearchParams({utm_campaign:campaign||'catalog'})
    if(source)tags.set('utm_source',source)
    attribution.set('q','?'+tags)
  }

  // Only the first use of each item on this page matters. Seeking, resuming
  // and switching between Dry and FX must not increase the count.
  const seen=new Set()
  function count(path,title){
    if(seen.has(path))return
    seen.add(path)
    const params=new URLSearchParams(attribution)
    params.set('p',path)
    params.set('t',title)
    if(path!==catalog)params.set('e','1')
    // GoatCounter allows CORS. Browsers reject no-cors with redirect: 'error'.
    fetch(endpoint+'?'+params,{
      mode:'cors',credentials:'omit',cache:'no-store',keepalive:true,
      referrerPolicy:'origin',redirect:'error'
    }).catch(()=>{}) // A blocked counter must never interrupt audio or downloads.
  }
  function visit(){
    if(document.visibilityState!=='visible')return
    document.removeEventListener('visibilitychange',visit)
    count(catalog,'Audio plug-ins')
  }
  document.addEventListener('visibilitychange',visit)
  visit()

  window.addEventListener('comparison-start',({detail:id})=>{
    if(Object.hasOwn(tracks,id))count('listen-'+id,'Listen · '+tracks[id])
  })
  window.addEventListener('downloads-opened',({detail:id})=>{
    const plugin=plugins.find(p=>p.id===id && !p.recipe)
    if(plugin)count('interest-'+id,'Download dialog · '+plugin.name)
  })

  // The frames' demo-play message requests focus before audio starts.
  // Count actual playback using just the player's running state.
  for(const frame of document.querySelectorAll('.tracker iframe')){
    const plugin=plugins.find(p=>p.id===frame.parentElement.id)
    if(!plugin)continue
    // The frame signals successful local playback without exposing the File.
    frame.addEventListener('local-playback-start',()=>{
      count('upload-'+plugin.id,'Local audio · '+plugin.name)
    })
    function watch(){
      const body=frame.contentDocument?.body
      if(!body)return
      const observer=new MutationObserver(()=>{
        if(!body.classList.contains('playing'))return
        observer.disconnect()
        count('try-'+plugin.id,'Try · '+plugin.name)
      })
      observer.observe(body,{attributes:true,attributeFilter:['class']})
    }
    frame.addEventListener('load',watch)
    watch()
  }

  function downloadClick(event){
    if(event.button!==(event.type==='click'?0:1))return
    const link=event.target.closest('a[data-builder],dialog.files a.get[data-plugin]')
    if(!link)return
    if(link.dataset.builder){
      const build=modBuilds.find(b=>b.id===link.dataset.builder && b.href===link.href)
      if(build)count('builder-'+build.id,'MOD Builder · '+build.name)
      return
    }
    const {plugin:id,platform,format}=link.dataset
    const plugin=plugins.find(p=>p.id===id && !p.recipe)
    if(!plugin || !['LV2','VST3','AU','JSFX','Suite ZIP'].includes(format))return
    if(platform!=='mod-desktop' && !paths(plugin).includes(platform))return
    const system=platform==='mod-desktop'?'MOD Desktop':platforms[platform]
    count(['download',id,platform,format.toLowerCase().replace(' ','-')].join('-'),
          ['Download',plugin.name,system,format].join(' · '))
  }
  document.addEventListener('click',downloadClick)
  document.addEventListener('auxclick',downloadClick)
})()
