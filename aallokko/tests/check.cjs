// Adapted for Aallokko Dynamics Shaper, 2026-12-25. GPL-2.0-or-later. See CREDITS.md.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const filename=process.cwd()+'/dist/Aallokko-Dynamics-Shaper-0.3.2.html';
const ua=process.env.BROWSER_BIN||'/opt/brave.com/brave/brave';
(async()=>{
 const browser=await chromium.launch({executablePath:ua,headless:true,args:['--mute-audio']});
 try{
 const p=await browser.newPage({viewport:{width:1140,height:800},deviceScaleFactor:1});
 p.setDefaultTimeout(4000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const q=s=>p.locator(s);
 const click=s=>q(s).click();
 const value=k=>q('[data-key='+k+'] [type=range]').inputValue();
 const set=async(k,v)=>{
   const txt=q('[data-key='+k+'] .value');
   await txt.fill(String(v));await txt.press('Enter');
 };
 const drag=async(n,x,y)=>{
   const box=await n.boundingBox();
   let a=box.x+box.width/2,b=box.y+box.height/2;
   await p.mouse.move(a,b);await p.mouse.down();await p.mouse.move(a+x,b+y,{steps:5});await p.mouse.up();
 };
 const shot=async(name)=>{
    await p.mouse.move(1,1);await p.waitForTimeout(140);
    await q('.zm-stage').screenshot({path:name+'.png'});
 };
 const resize=async(width,height)=>{await p.setViewportSize({width,height});await p.waitForTimeout(100);};
 await p.goto('file://'+filename);
 await p.waitForTimeout(150);
 assert.equal(await q('.node').count(),3);assert.equal(await q('.dial').count(),11);
 await q('.demo:enabled').waitFor();
 assert.equal(await q('.demo').inputValue(),'Funky Groove');
 assert.equal(await q('.error').innerText(),'');
 await shot('build/Aallokko');
 assert.equal(await q('.preset').inputValue(),'Drum Focus');
 assert.equal(await value('trim'),'1.5');
 const tick=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
 const gain=q('.makeup-node').nth(1),thr=q('.node').nth(1);
 const middle=async el=>{const b=await el.boundingBox();return b.y+b.height/2;};
 assert.equal(await q('.makeup-node').count(),3);
 assert.equal(await q('.gain-display').count(),0);
 assert.equal((await q('.zm-end .dial .ring').boundingBox()).width,24);
 await drag(gain,0,25);assert(+await value('makeup')<0);assert.equal(await value('threshold'),'-27');
 await gain.dblclick();await tick();assert.equal(await value('makeup'),'0');
 const zero=await middle(gain);
 await drag(gain,0,-100);await tick();assert.equal(await value('makeup'),'30');
 await drag(thr,0,105);await tick();assert.equal(await value('threshold'),'-60');
 const separation=(await middle(gain))-(await middle(thr));
 assert(separation>=31&&separation<=33);
 await drag(gain,0,120);await tick();assert.equal(await value('makeup'),'-30');
 assert(Math.abs((await middle(gain))-zero-(zero-(await middle(thr))-separation))<1);
 await thr.press('End');await tick();assert.equal(await value('threshold'),'0');
 for(const [el,key] of [[thr,'threshold'],[gain,'makeup']]){
    const r=await el.boundingBox();
    const x=r.x+r.width/2-76,y=r.y+r.height/2;
    await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(x,y+(key==='threshold'?13:-13),{steps:4});
    await p.mouse.up();await tick();
    assert(key==='threshold'?+await value(key)<-1:+await value(key)>-29);
 }
 await set('trim',-2);await q('.band').first().click();assert.equal(await value('trim'),'-2');
 await q('.preset').selectOption({label:'Drum Focus'});
 console.log('PASS both handles and line drags, independent limits, signed gain, global half-size Trim');
 for(const [i,punch,sustain,sense,length] of [[0,-8.6,3.4,60,35],[2,5.6,-3.7,38,76],[1,7.1,-7.7,71,79]]){
    await q('.band').nth(i).click();
    for(const [key,expected] of Object.entries({punch,sustain,sensitivity:sense,length}))
        assert.equal(await value(key),String(expected));
 }
 assert.equal(await value('sustain'),'-7.7');
 assert.equal(await value('sensitivity'),'71');assert.equal(await value('length'),'79');
 await set('sensitivity',82);await set('length',33);
 assert.equal(await q('.preset').inputValue(),'Custom');
 await click('.reference');assert.equal(await q('.reference').getAttribute('aria-pressed'),'true');
 await click('.reference');assert.equal(await value('sensitivity'),'82');assert.equal(await value('length'),'33');
 await q('.preset').selectOption({label:'Drum Focus'});
 assert.equal(await value('length'),'79');

 assert.equal(await q('.zm-top .peak').count(),0);
 await q('.plot .peak strong').filter({hasText:/[0-9]/}).waitFor();
 await q('.preset').selectOption({label:'Bass Punch'});
 const phones=(mode,index=0)=>q('[data-cue="'+mode+'"]').nth(index);
 const active=async(mode,index=0)=>{
    assert.equal(await q('.phones[aria-pressed=true]').count(),mode?1:0);
    if(mode)assert.equal(await phones(mode,index).getAttribute('aria-pressed'),'true');
 };
 assert.equal(await q('.phones').count(),8);
 await phones(1,0).click();await active(1);assert.equal(await value('punch'),'-2');
 await phones(1,1).click();await active(1,1);assert.equal(await value('punch'),'4');
 await phones(2).click();await active(2);
 await q('.band').last().click();await active(2);
 assert.match(await phones(2).getAttribute('aria-label'),/Band 3/);
 await phones(3).click();await active(3);
 await q('.band').nth(1).click();
 for(const k of [4,5,6]){await phones(k).click();await active(k);}
 await phones(6).click();await active(0);
 await phones(2).click();await p.keyboard.press('Escape');await active(0);
 await q('.preset').selectOption({label:'Neutral · 3 bands'});
 const idle=async expected=>{
    assert.equal(await q('.shaper-idle').count(),+expected);
    await p.waitForFunction(flag=>(document.querySelector('.tg').textContent==='IDLE')===flag,expected);
    assert.equal(await q('.trans .knobs').evaluate(e=>getComputedStyle(e).filter),expected?'grayscale(1)':'none');
 };
 await idle(true);await shot('build/Aallokko-idle');
 const compIdle=async expected=>{
    await p.waitForFunction(flag=>(document.querySelector('.band[aria-pressed=true] small').textContent==='1:1')===flag,expected);
    assert.equal(await q('.compressor-idle').count(),+expected);
    if(expected)assert.equal(await q('[data-key=ratio] .value').inputValue(),'1:1');
    for(const k of ['ratio','makeup','threshold','attack','release','knee']){
        const gray=expected&&k!=='ratio'&&k!=='makeup';
        assert.equal(await q('[data-key='+k+']').evaluate(e=>getComputedStyle(e).filter),gray?'grayscale(1)':'none');
    }
 };
 await compIdle(true);await set('makeup',6);await set('threshold',-27);await set('attack',18);
 await set('punch',4);await idle(false);await compIdle(true);
 await shot('build/Ratio-idle');
 await set('ratio',2.2);await compIdle(false);
 assert.equal(await value('threshold'),'-27');assert.equal(await value('attack'),'18');
 assert.equal(await value('makeup'),'6');
 await q('.band').last().click();await compIdle(true);
 await q('.band').nth(1).click();await compIdle(false);
 await set('ratio',1);await compIdle(true);
 await set('ratio','1:2');
 assert.equal(await q('.section-mode').textContent(),'Expander');
 assert.equal(await value('ratio'),'0.5');
 await q('.depth input').evaluate(el=>{el.value='18';el.dispatchEvent(new Event('input'))});
 assert.equal(await q('.depth b').textContent(),'18 dB');
 await shot('build/Aallokko-expander');
 await set('ratio','Gate');
 assert.equal(await q('.section-mode').textContent(),'Gate');
 assert.equal(await q('[data-key=knee] .dial-label').textContent(),'Hyst.');
 await q('.band').last().click();await compIdle(true);assert(await q('.depth').isHidden());
 await q('.band').nth(1).click();assert.equal(await q('.depth input').inputValue(),'18');
 await shot('build/Aallokko-gate');
 await click('.enable');
 await p.waitForFunction(()=>document.querySelector('.band[aria-pressed=true] small').textContent==='OFF');
 assert.equal(await q('.tg').textContent(),'OFF');
 await click('.enable');
 await p.waitForFunction(()=>document.querySelector('.band[aria-pressed=true] small').textContent!=='OFF');
 assert.equal(await q('.section-mode').textContent(),'Gate');
 await set('ratio','1:1');await compIdle(true);
 console.log('PASS expansion and gate ratio input, hysteresis, range and band recall');
 await set('punch',0);await set('makeup',0);await idle(true);
 console.log('PASS 1:1 compressor idle, independent shaper, live Ratio and Makeup, saved controls');
 for(const key of ['punch','sustain']){
    await set(key,-.1);await idle(false);
    await q('.band').last().click();await idle(true);
    await q('.band').nth(1).click();await idle(false);
    await set(key,0);await idle(true);
 }
 for(const k of [1,2,3,4,5]){
    await phones(k).click();await active(k);await idle(k===1);
 }
 await phones(6).click();await active(6);
 await idle(true);
 console.log('PASS grey idle, editing, band changes and selective wake for cues');
 await p.waitForTimeout(170);assert.equal(await q('.peak strong').textContent(),'−∞');
 await q('.preset').selectOption({index:0});await active(0);
 await p.waitForTimeout(150);
 console.log('PASS six headphone modes, selection tracking, single active cue, return to mix, neutral delta');
 await click('.plot .peak');
 await q('.peak strong').filter({hasText:'−∞'}).waitFor();
 assert.equal(await value('punch'),'4');await set('punch',7.4);assert.equal(await value('punch'),'7.4');
 await q('.band').first().click();assert.equal(await value('punch'),'-2');
 await q('.node').nth(1).click();assert.equal(await value('punch'),'7.4');
 await drag(q('[data-key=sustain] input[type=range]'),0,30);assert(+await value('sustain')<1);
 await q('[data-key=sustain] input[type=range]').dblclick();assert.equal(+await value('sustain'),0);
 await drag(q('.node').nth(1),0,-20);assert(+await value('threshold')>-26);
 await drag(q('.xover').first(),14,0);assert(!(await q('.xover').first().innerText()).includes('160 Hz'));
 console.log('PASS per-band values, numerical entry, knobs, node, crossover');
 await click('.mono');await click('.solo');await click('.enable');
 assert.equal(await q('.enable').innerText(),'OFF');
 assert.equal(await q('.solo').getAttribute('aria-pressed'),'true');
 await q('.det').selectOption({index:2});assert(await q('.link').isDisabled());
 await q('.det').selectOption({index:0});assert(!(await q('.link').isDisabled()));
 await q('.link').selectOption({index:0});
 await q('.scope').dblclick({position:{x:470,y:144}});
 assert.equal(await q('.node').count(),4);assert.equal(+await value('punch'),7.4);
 await click('.minus');assert.equal(await q('.node').count(),3);
 await q('.preset').selectOption({label:'Drum Focus'});
 assert.equal(await q('.node').count(),3);assert.equal(await value('makeup'),'3.3');
 assert.equal(await value('length'),'79');assert.equal(await value('sensitivity'),'71');
 await q('.band').last().click();assert.equal(await value('threshold'),'-45.1');
 assert.equal(await value('ratio'),'3.7');assert.equal(await value('makeup'),'8.4');
 await q('.preset').selectOption({label:'Transient Only'});
 assert.equal(await q('.node').count(),4);assert.equal(await value('ratio'),'1');
 assert.equal(await value('punch'),'4');assert.equal(await value('sustain'),'-3');
 await q('.preset').selectOption({index:1});
 await shot('build/Aallokko-5');
 await click('.listen');
 await p.waitForTimeout(430);
 assert.equal(await q('.error').innerText(),'');
 assert.equal(await q('.listen').innerText(),'Stop');
 const measure=()=>p.evaluate(()=>[document.querySelector('.timeline i').style.transform,document.querySelector('.band[aria-pressed=true] small').textContent,document.querySelector('.scope').toDataURL().slice(-3000)]);
 const a=await measure();await p.waitForTimeout(350);const b=await measure();
 assert(a[0]&&a[0]!==b[0]);assert.notEqual(a[1],b[1]);assert.notDeepEqual(a[2],b[2]);
 for(const m of [1,2,0,3]){await click('[data-mode="'+m+'"]');await p.waitForTimeout(110);assert.equal(await q('[data-mode="'+m+'"]').getAttribute('aria-pressed'),'true');}
 await click('.power');await p.waitForTimeout(110);assert.equal(await q('.band[aria-pressed=true] small').innerText(),'0.0 dB');
 await click('.power');await click('.peak');
 const normal=await q('.scope').boundingBox();
 await click('.expand');await resize(1066,1059);
 assert((await q('.scope').boundingBox()).height>normal.height*2);
 await resize(1640,820);
 assert((await q('.scope').boundingBox()).width>normal.width*1.5);
 assert((await q('.ring').first().boundingBox()).width<53);
 await p.keyboard.press('Escape');
 assert.equal(await q('.expand').getAttribute('aria-expanded'),'false');
 assert.equal(await q('.listen').innerText(),'Stop');
 console.log('PASS live preview, stereo, bypass, selection, split/merge, spectra and expansion');
 await resize(1120,790);
 for(let i=5;i<12;i++)await click('.plus');
 assert(await q('.plus').isDisabled());assert.equal(await q('.xover').count(),11);
 assert(!(await q('.slide').isHidden()));
 await q('.node').last().click();await p.waitForTimeout(240);
 assert.equal(await q('.slide').inputValue(),'7');
 await phones(1,11).click();await active(1,11);
 await phones(2).click();await active(2);
 await phones(3).click();await active(3);
 await phones(4).click();await active(4);
 await phones(5).click();await active(5);
 await phones(6).click();await active(6);
 await phones(6).click();await active(0);
 await click('.listen');
 const checkPhones=async()=>{
    assert.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll('.phones')).filter(b=>{
        const r=b.getBoundingClientRect();
        const n=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5);
        return !n||!b.contains(n);
    }).map(b=>b.getAttribute('aria-label'))),[]);
 };
 await checkPhones();
 await resize(390,840);await click('.expand');await p.waitForTimeout(150);
 await checkPhones();
 await phones(1,11).click();await active(1,11);
 await p.screenshot({path:'build/compact-monitor.png'});
 await phones(1,11).click();await active(0);
 await p.keyboard.press('Escape');await resize(1120,790);
 await shot('build/Aallokko-12');
 for(let i=12;i>1;i--)await click('.minus');
 assert(await q('.minus').isDisabled());
 assert.equal(await q('.node').count(),1);
 await q('.demo').selectOption({index:1});
 assert.equal(await q('.demo').inputValue(),'Stereo bass');
 for(let j=0;j<5;j++){
   await click('.listen');await p.waitForTimeout(215);
   await q('.demo').selectOption({index:j%2});
   await q('.demo:enabled').waitFor();
   await p.waitForTimeout(270);
   assert.equal(await q('.listen').innerText(),'Stop');
   assert.notEqual(await q('.peak strong').textContent(),'−∞');
   assert.equal(await q('.error').innerText(),'');
   await click('.listen');
 }
 console.log('PASS repeated playback, source swaps and display buffer reuse');
 await q('.file:enabled').waitFor();
 await q('.audiofile').setInputFiles('preview/bass.wav');
 await q('.demo option:checked').filter({hasText:'bass.wav'}).waitFor({state:'attached'});
 await click('.listen');await p.waitForTimeout(280);
 assert.equal(await q('.listen').innerText(),'Stop');
 await click('.listen');
 await q('.preset').selectOption({index:0});
 console.log('PASS 1–12, scrolling and file playback');
 for(const [w,h] of [[320,720],[390,840],[673,800],[768,1024],[850,460],[1066,1059],[1640,820],[1920,1080]]){
   await resize(w,h);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'normal width '+w);
   await click('.expand');await p.waitForTimeout(60);
   const fit=await p.evaluate(()=>{
     const face=document.querySelector('.zm-face').getBoundingClientRect();
     const bad=[...document.querySelectorAll('.zm-face .dial,.zm-face .zm-end>*,.zm-face .zm-top>*,.zm-face .node,.zm-face .plus,.zm-face .minus')].filter(el=>{
       const b=el.getBoundingClientRect();
       return b.width&&(b.right>innerWidth+1||b.left< -1||b.bottom>innerHeight+1||b.top< -1);
     });
     return [Math.abs(face.height-innerHeight)<1,Math.abs(face.width-innerWidth)<1,bad.map(el=>el.className)];
   });
   assert.deepEqual(fit,[true,true,[]],w+' x '+h);
   const meterBox=await q('.scope').boundingBox();
   const peakBox=await q('.plot .peak').boundingBox();
   const s=(await q('.ring').first().boundingBox()).width/48;
   assert(Math.abs(peakBox.x+peakBox.width/2-(meterBox.x+meterBox.width-24.5*s))<1);
   assert(peakBox.y+peakBox.height<=meterBox.y+31*s);
   if(w===1640)await shot('build/Aallokko-wide');
   await p.keyboard.press('Escape');
 }
 assert.deepEqual(errors,[]);
 console.log('PASS 8 window sizes, peak centred above meters, reset and no script errors');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)})
