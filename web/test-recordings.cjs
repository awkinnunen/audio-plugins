// SPDX-License-Identifier: GPL-3.0-only
// Test the actual menus and audio output, with all playback muted.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const {spawn} = require('node:child_process')
const path = require('node:path')
const {once} = require('node:events')

const players = ['aallokko','luode','zam','overglint','double-tracker','deusva','fast','aallokko-detector']
const stock = {
  'aallokko':['groove','stereo'], 'aallokko-detector':['groove','stereo'],
  'luode':['stereo']
}
let server
async function serve(){
  server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1',
    '--directory',path.join(__dirname,'../docs')],{stdio:['ignore','pipe','ignore']})
  const [line]=await once(server.stdout,'data')
  return 'http://127.0.0.1:'+String(line).match(/port (\d+)/)[1]+'/'
}
async function check(browser,base,name){
  const page=await browser.newPage({viewport:{width:1040,height:940}})
  const errors=[]
  let current='setup'
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(String(e)))
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
  // As in test.py, inspect the output through a muted analyser.
  await page.addInitScript(()=>{
    window.AudioContext=class extends AudioContext {
      constructor(...args){
        super(...args)
        const meter=this.createAnalyser(),mute=this.createGain()
        mute.gain.value=0
        meter.connect(mute).connect(this.destination)
        const data=new Float32Array(meter.fftSize)
        window.hasAudio=()=>{
          if(this.state!=='running')return false
          meter.getFloatTimeDomainData(data)
          return data.some(x=>Math.abs(x)>1e-5)
        }
        Object.defineProperty(this,'destination',{value:meter})
      }
    }
  })
  try{
    await page.goto(base+name+'.html',{waitUntil:'domcontentloaded'})
    const editor=name.startsWith('aallokko')
    const menu=page.locator(editor?'.demo':name==='luode'?'#sound':'#source')
    const play=page.locator(editor?'.listen':'#play')
    await page.locator(editor?'.listen:enabled':'#play:enabled').waitFor()
    const options=await menu.locator('option:not([disabled])').evaluateAll(all=>
      all.map(o=>({name:o.textContent,value:o.value,group:o.parentElement.label})))
    assert.equal(options.length,8)
    assert.equal(new Set(options.map(o=>o.name)).size,8)
    assert.deepEqual(options.filter(o=>o.name.includes('Swansong')).map(o=>o.name),['Swansong · 9 s'])
    assert.ok(options.every(o=>!o.value.startsWith('fx-')&&o.group!=='Processed recordings'))
    const keys=options.map((o,i)=>(stock[name]||[name])[i]||o.value).sort()
    assert.deepEqual(keys,['deusva','double-tracker','fast','groove','overglint','stereo','stutter-bass','zam'])
    assert.equal(await menu.inputValue(),options[0].value)
    for(const option of options){
      current=option.name
      await menu.selectOption({value:option.value})
      await page.waitForFunction(()=>!document.querySelector('#fileInfo')?.textContent.includes('Reading audio'))
      await page.locator(editor?'.listen:enabled':'#play:enabled').waitFor()
      assert.equal(await menu.inputValue(),option.value)
      await play.click()
      await page.waitForFunction(()=>window.hasAudio?.())
      await play.click()
      await page.locator(editor?'.listen[aria-label="Play audio"]:enabled':'#play:enabled').waitFor()
      assert.equal(await page.locator('#fileInfo[data-error]').count(),0)
      assert.equal((await page.locator(editor?'.error':'#error').allTextContents()).join('').trim(),'')
    }
    await menu.selectOption({value:options[0].value})
    await page.locator(editor?'.listen:enabled':'#play:enabled').waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS',name,options.length,'recordings and return to default')
    return keys
  }catch(e){
    console.error(name,current,errors,await page.locator('#fileInfo,#error,.error').allTextContents())
    throw e
  }finally{await page.close()}
}
async function run(){
  const base=process.argv[2]||await serve()
  const browser=await chromium.launch({executablePath:process.env.BROWSER||undefined,args:['--mute-audio']})
  try{
    const results=[]
    for(let i=0;i<players.length;i+=2)
      results.push(...await Promise.all(players.slice(i,i+2).map(name=>check(browser,base,name))))
    for(const keys of results)assert.deepEqual(keys,results[0])
    console.log('PASS',results.length*results[0].length,'player and recording combinations')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server?.kill())
