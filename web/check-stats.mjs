// Test public catalog requests in memory, without contacting GoatCounter.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const script=readFileSync(new URL('../docs/stats.js',import.meta.url),'utf8')
const home='https://awkinnunen.github.io/audio-plugins/'
function open({url=home,referrer='',navigator={},frame=false,visibilityState='visible'}={}){
  const requests=[]
  const window=new EventTarget()
  window.top=frame?{}:window
  const plugins=[{id:'deusva',name:'Deusva'},{id:'fast',name:'Shimmizita Fast'},
                 {id:'prism',name:'Bass Prism Stereo',recipe:'prism.mk'}]
  const modBuilds=['jt','helm'].map(id=>({id,href:home+id,name:id.toUpperCase()}))
  const frames=['deusva','fast'].map(id=>Object.assign(new EventTarget(),{parentElement:{id}}))
  const document=Object.assign(new EventTarget(),{visibilityState,referrer,querySelectorAll:()=>frames})
  const fetch=(path,options)=>{
    const url=new URL(path)
    assert.equal(url.origin+url.pathname,'https://awkinnunen.goatcounter.com/count')
    assert.equal(options.mode,'cors')
    assert.equal(options.redirect,'error')
    assert.equal(options.credentials,'omit')
    assert.equal(options.referrerPolicy,'origin')
    assert.equal(options.keepalive,true)
    requests.push(Object.fromEntries(url.searchParams))
    return Promise.reject(new Error('Blocked by browser'))
  }
  runInNewContext(script,{window,document,URL,URLSearchParams,navigator,location:new URL(url),
                          fetch,plugins,modBuilds,tracks:{filtered:'Helm · Filtered'},platforms:{dwarf:'MOD Dwarf'},paths:()=>['dwarf']})
  function exercise(){
    for(const detail of ['private.wav','prism','deusva','deusva'])
      window.dispatchEvent(new CustomEvent('downloads-opened',{detail}))
    for(const panel of frames){
      for(let i=0;i<2;i++)panel.dispatchEvent(new Event('local-playback-start'))
    }
    const link={dataset:{plugin:'deusva',platform:'dwarf',format:'LV2'}}
    const click=new Event('click')
    Object.defineProperties(click,{button:{value:0},target:{value:{closest:()=>link}}})
    document.dispatchEvent(click)
    for(const [builder,href,button] of [['private.wav',home+'jt',0],['helm','file:///private.wav',1],
                                       ['jt',home+'jt',0],['helm',home+'helm',1],['jt',home+'jt',1]]){
      const event=new Event(button?'auxclick':'click')
      const a={dataset:{builder},href,textContent:'Install'}
      Object.defineProperties(event,{button:{value:button},target:{value:{closest:()=>a}}})
      document.dispatchEvent(event)
    }
  }
  return {window,document,requests,exercise}
}

for(const options of [{url:'http://localhost:8000/audio-plugins/'},{url:home+'fast.html'},
                       {url:home+'?preview=1#deusva'},{url:home+'index.html?demo=fast&preview=1'},
                       {frame:true},{navigator:{globalPrivacyControl:true}},
                       {navigator:{doNotTrack:'1'}},{navigator:{webdriver:true}}]){
  const test=open(options)
  test.exercise()
  assert.deepEqual(test.requests,[])
}

const page={p:'/audio-plugins/',t:'Audio plug-ins'}
for(const referrer of ['',home+'credits.html','file:///private.wav','invalid'])
  assert.deepEqual(open({referrer,url:home+'?utm_source=private.wav&email=a%40b.com'}).requests,[page])
assert.deepEqual(open({url:home+'?utm_source=reddit'}).requests,
                 [{...page,q:'?utm_campaign=catalog&utm_source=reddit'}])

const {requests,window,document,exercise}=open({
  url:home+'?demo=filtered&utm_campaign=Plugins&utm_source=MOD-forum&token=secret#secret',
  referrer:'https://forum.example/private?secret#secret',visibilityState:'hidden'
})
assert.equal(requests.length,0)
document.visibilityState='visible'
for(let i=0;i<2;i++)document.dispatchEvent(new Event('visibilitychange'))
for(const detail of ['private.wav','overglint','filtered','filtered'])
  window.dispatchEvent(new CustomEvent('comparison-start',{detail}))
const tags={q:'?utm_campaign=plugins&utm_source=mod-forum',r:'https://forum.example/'}
assert.deepEqual(requests,[{...tags,...page},{...tags,p:'listen-filtered',t:'Listen · Helm · Filtered',e:'1'}])
exercise()
exercise()
assert.deepEqual(requests.slice(2),[
  {...tags,p:'interest-deusva',t:'Download dialog · Deusva',e:'1'},
  {...tags,p:'upload-deusva',t:'Local audio · Deusva',e:'1'},
  {...tags,p:'upload-fast',t:'Local audio · Shimmizita Fast',e:'1'},
  {...tags,p:'download-deusva-dwarf-lv2',t:'Download · Deusva · MOD Dwarf · LV2',e:'1'},
  {...tags,p:'builder-jt',t:'MOD Builder · JT',e:'1'},
  {...tags,p:'builder-helm',t:'MOD Builder · HELM',e:'1'}
])
console.log('Catalog privacy, preview, campaigns, local playback, download dialogs and deduplication passed')
