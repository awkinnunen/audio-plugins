// SPDX-License-Identifier: GPL-2.0-or-later
// Check the browser-only version against the ordinary release, including
// the actual messages sent to an AudioWorklet during interactive edits.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const processor=Function(fs.readFileSync('preview/audio.js','utf8').split('@@live@@')[0]+';return makeProcessor;')();
const load=suffix=>processor(new WebAssembly.Module(fs.readFileSync('build/model'+suffix+'.wasm')));
const tuned=load('');
assert.equal(tuned.api.control_count(),201);
function config(n,mode=0,det=1){
    const c=new Float32Array(201);
    c.set([n,det,1,0,0,0,0]);
    for(let i=0;i<n;i++)c.set([20*1000**((i+1)/n),-21,2.4,11,45,2,1.3,5,-4,1,0,i+1],7+i*12);
    c.set([mode,n],151);c.fill(50,177);
    return c;
}
function render(p,c,source,blocks=80){
    const out=new Float32Array(blocks*256);
    p.api.init();p.apply(c.subarray(0,p.api.control_count()));
    for(let j=0;j<blocks;j++){
        for(let i=0;i<128;i++){
            const t=j*128+i;
            p.l[i]=source(t);p.r[i]=source(t+11)*.72;
        }
        if(p.api.run(128))p.api.clear_levels();
        out.set(p.l,j*128);out.set(p.r,blocks*128+j*128);
    }
    assert(out.every(Number.isFinite));
    return out;
}
const signal=t=>(Math.sin(.09*t)+.5*Math.cos(.51*t))*.4*Math.exp(-.001*(t%4800));
if(process.env.MODEL_024){
const release=processor(new WebAssembly.Module(fs.readFileSync(process.env.MODEL_024)));
assert.equal(release.api.control_count(),177);
for(const n of [1,3,12])for(const det of [0,1,2])for(let i=0;i<=6;i++){
    const c=config(n,i,det);
    assert.deepEqual(render(tuned,c,signal),render(release,c,signal));
}
console.log('PASS 50/50 matches unmodified audio sample for sample, 1, 3 and 12 bands, all detectors and monitors');
}
function trial(s,l,f,mode=2,punch=0,sustain=0,makeup=0){
    const c=config(1,mode);c[9]=1;c[13]=makeup;c[14]=punch;c[15]=sustain;c.set([s,l],177);
    return render(tuned,c,f,320);
}
const step=i=>i<4800?0:.1;
const quiet=i=>i<24000?.1:.125;
const tail=i=>i<24000?.125:.1;
const indexOfHalf=s=>s.findIndex((v,i)=>i>5000&&v<.05);
const times=[0,50,100].map(l=>+((indexOfHalf(trial(50,l,step))-4800)/48).toFixed(2));
assert(times[0]>0&&times[0]<times[1]&&times[1]<times[2]);
const peak=x=>Math.max(...x.subarray(24000,30000));
const amplitudes=[0,50,100].map(s=>peak(trial(s,50,quiet)));
assert(amplitudes[2]>amplitudes[1]&&amplitudes[1]>amplitudes[0]);
assert(peak(trial(100,50,quiet,0,24))>peak(trial(0,50,quiet,0,24)));
assert(peak(trial(100,50,tail,0,0,24))>peak(trial(0,50,tail,0,0,24)));
assert(peak(trial(50,100,quiet,0,24))>peak(trial(50,0,quiet,0,24)));
console.log('PASS Length 0/50/100, step to half-amplitude (ms)',times,'Sensitivity with +25% step',amplitudes.map(v=>v.toFixed(5)));
let err=0,maxPeak=0;
// Separate audition renders only add linearly below the output limiter.
for(const s of [0,50,100])for(const l of [0,50,100])for(const p of [-24,24])for(const k of [-24,24]){
    const [full,hit,rest]=[0,2,3].map(mode=>trial(s,l,signal,mode,p,k,-29));
    for(let i=0;i<full.length;i++){
        err=Math.max(err,Math.abs(full[i]-hit[i]-rest[i]));maxPeak=Math.max(maxPeak,Math.abs(full[i]));
    }
}
assert(err<.000003);assert(maxPeak>.75&&maxPeak<1);
console.log('PASS ±24 dB at each extreme, transient + sustain reconstruction error',err);
const hot=trial(50,50,signal,0,24,24);
assert(hot.every(x=>Math.abs(x)<=1)&&hot.some(x=>Math.abs(x)===1));
console.log('PASS loud +24 dB Punch and Sustain reach the guard ceiling');
(async()=>{
    const b=await chromium.launch({executablePath:process.env.BROWSER_BIN||'/opt/brave.com/brave/brave',headless:true,args:['--mute-audio']});
    try{
        const page=await b.newPage({viewport:{width:1180,height:875}});
        page.setDefaultTimeout(4500);
        const errors=[];page.on('pageerror',e=>errors.push(e.message));
        await page.addInitScript(()=>{
            window.AudioWorkletNode=class extends window.AudioWorkletNode{
                constructor(...args){
                    super(...args);
                    const post=this.port.postMessage.bind(this.port);
                    this.port.postMessage=(data,...rest)=>{
                        if(data instanceof Float32Array)window.params=Array.from(data);
                        return post(data,...rest);
                    };
                }
            };
        });
        const q=s=>page.locator(s),click=s=>q(s).click();
        const field=k=>q('[data-key='+k+'] .value');
        async function set(k,v){const t=field(k);await t.fill(String(v));await t.press('Enter');}
        const params=()=>page.evaluate(()=>window.params);
        await page.goto(pathToFileURL('dist/Aallokko-Dynamics-Shaper-0.3.2-Detector.html').href);
        await q('.demo:enabled').waitFor();
        assert.equal(await q('.dial').count(),11);
        assert.equal(await field('punch').inputValue(),'+29.6%');
        assert.equal(await field('sustain').inputValue(),'−32.1%');
        assert.equal(await field('length').inputValue(),'79%');
        assert.equal(await field('sensitivity').inputValue(),'71%');
        await q('.zm-stage').screenshot({path:'build/Detector.png'});
        await set('punch',0);await set('sustain',0);
        assert.equal(await q('.shaper-idle .tuning .knobs').evaluate(e=>getComputedStyle(e).filter),'grayscale(1)');
        await set('length',20);
        assert.equal(await q('.shaper-idle').count(),1);
        await q('.zm-stage').screenshot({path:'build/Detector-idle.png'});
        await click('[data-cue="3"]');assert.equal(await q('.shaper-idle').count(),0);
        await q('.preset').selectOption({index:0});
        assert.equal(await field('length').inputValue(),'50%');
        await click('.listen');await page.waitForTimeout(330);
        await click('[data-cue="2"]');
        assert.deepEqual((await params()).slice(26,28),[4,2]);
        await set('sensitivity',80);await set('length',32);
        await set('punch',100);await set('sustain',-100);
        assert.deepEqual((await params()).slice(26,28),[24,-24]);
        assert.deepEqual((await params()).slice(177,183),[50,50,80,32,50,50]);
        await click('.reference');assert.deepEqual((await params()).slice(179,181),[50,50]);
        await q('.band').first().click();assert.equal(await field('length').inputValue(),'50%');
        assert.equal(await q('.reference').getAttribute('aria-pressed'),'false');
        await q('.band').nth(1).click();assert.equal(await q('.reference').getAttribute('aria-pressed'),'true');
        await click('.reference');assert.deepEqual((await params()).slice(179,181),[80,32]);
        assert.equal(await field('punch').inputValue(),'+100%');
        assert.equal(await field('sustain').inputValue(),'−100%');
        await click('.reference');await set('length',65);
        assert.equal(await q('.reference').getAttribute('aria-pressed'),'false');
        await q('.scope').dblclick({position:{x:470,y:177}});
        assert.deepEqual((await params()).slice(177,185),[50,50,80,65,80,65,50,50]);
        await q('[data-key=length] input[type=range]').dblclick();
        await q('[data-key=punch] input[type=range]').dblclick();
        assert.deepEqual((await params()).slice(181,183),[80,50]);
        assert.equal((await params())[38],0);
        await q('.preset').selectOption({label:'Transient Only'});
        assert.deepEqual((await params()).slice(177,185),Array(8).fill(50));
        for(let i=4;i<12;i++)await click('.plus');
        await q('.node').last().click();await set('length',0);await set('sensitivity',99);
        assert.deepEqual((await params()).slice(-2),[99,0]);
        await click('[data-cue="3"]');await click('.listen');
        for(const [width,height] of [[320,720],[390,840],[673,800],[768,1024],[850,460],[1066,1059],[1640,820],[1920,1080]]){
            await page.setViewportSize({width,height});
            for(const expanded of [false,true]){
                if(expanded)await click('.expand');
                await page.waitForTimeout(100);
                if(!expanded)await q('.zm-stage').evaluate(el=>el.scrollIntoView({block:'center'}));
                assert.deepEqual(await page.evaluate(()=>{
                    const bad=[];
                    for(const e of document.querySelectorAll('.dial [type=range],.value,.reference,.phones')){
                        const box=e.getBoundingClientRect();
                        const x=box.x+box.width/2,y=box.y+box.height/2;
                        if(x<0||x>=innerWidth||!e.contains(document.elementFromPoint(x,y)))bad.push(e.outerHTML.slice(0,95));
                    }
                    if(document.documentElement.scrollWidth>innerWidth)bad.push('scroll');
                    return bad;
                }),[],width+'px expanded '+expanded);
                if(expanded)await page.keyboard.press('Escape');
            }
        }
        assert.equal(await q('.error').innerText(),'');assert.deepEqual(errors,[]);
        console.log('PASS detector preview, real worklet config, gain to percent, reference, split, reset, slot 12 and 8 screen sizes');
    }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
