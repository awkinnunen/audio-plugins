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
  const document=Object.assign(new EventTarget(),{visibilityState,referrer,querySelectorAll:()=>[]})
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
                          fetch,tracks:{overglint:'Overglint'}})
  return {window,document,requests}
}

for(const options of [{url:'http://localhost:8000/audio-plugins/'},{url:home+'fast.html'},
                       {frame:true},{navigator:{globalPrivacyControl:true}},
                       {navigator:{doNotTrack:'1'}},{navigator:{webdriver:true}}])
  assert.deepEqual(open(options).requests,[])

const page={p:'/audio-plugins/',t:'Audio plug-ins'}
for(const referrer of ['',home+'credits.html','file:///private.wav','invalid'])
  assert.deepEqual(open({referrer,url:home+'?utm_source=private.wav&email=a%40b.com'}).requests,[page])
assert.deepEqual(open({url:home+'?utm_source=reddit'}).requests,
                 [{...page,q:'?utm_campaign=catalog&utm_source=reddit'}])

const {requests,window,document}=open({
  url:home+'?demo=overglint&utm_campaign=Plugins&utm_source=MOD-forum&token=secret#secret',
  referrer:'https://forum.example/private?secret#secret',visibilityState:'hidden'
})
assert.equal(requests.length,0)
document.visibilityState='visible'
for(let i=0;i<2;i++)document.dispatchEvent(new Event('visibilitychange'))
for(const detail of ['private.wav','overglint','overglint'])
  window.dispatchEvent(new CustomEvent('comparison-start',{detail}))
const tags={q:'?utm_campaign=plugins&utm_source=mod-forum',r:'https://forum.example/'}
assert.deepEqual(requests,[{...tags,...page},{...tags,p:'listen-overglint',t:'Listen · Overglint',e:'1'}])
console.log('Catalog privacy, campaign attribution and deduplication passed')
