// SPDX-License-Identifier: GPL-2.0-or-later
// Check both HTML files with real WASM, file decoding and AudioWorklet.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

// Only the right channel carries signal. With +6 dB Trim the loud part
// would peak at +4.6 dBFS without the limiter.
function tone(steady){
    const rate=48000,frames=4*rate;
    const buf=Buffer.alloc(44+4*frames);
    buf.write('RIFF',0);buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8);
    buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(2,22);
    buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*4,28);
    buf.writeUInt16LE(4,32);buf.writeUInt16LE(16,34);
    buf.write('data',36);buf.writeUInt32LE(frames*4,40);
    for(let i=0;i<frames;i++){
        const loud=steady||(i>=rate*1.1&&i<rate*1.7);
        const amp=(loud ? .85 : .1)*Math.min(1,i/4800);
        buf.writeInt16LE(Math.round(32767*amp*Math.sin(i*Math.PI/24)),46+4*i);
    }
    return {name:steady?'steady.wav':'right-burst.wav',mimeType:'audio/wav',buffer:buf};
}

async function check(browser,suffix){
    const page=await browser.newPage({viewport:{width:1140,height:840}});
    page.setDefaultTimeout(4500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const q=s=>page.locator(s);
    const knob=k=>q('[data-key='+k+'] [type=range]');
    const val=async k=>Number(await knob(k).inputValue());
    const text=async(k,v)=>{
        const field=q('[data-key='+k+'] .value');
        await field.fill(String(v));await field.press('Enter');
        assert.equal(await val(k),v);
    };
    const badge=q('.gain-guard'),active=q('.gain-guard.active');
    const flash=()=>active.waitFor();
    const idle=()=>active.waitFor({state:'hidden',timeout:1300});
    const rawBurst=()=>q('.peak strong').filter({hasText:/^\+4\.6$/}).waitFor();
    const load=async file=>{
        await q('.audiofile').setInputFiles(file);
        await q('.demo option:checked').filter({hasText:file.name}).waitFor({state:'attached'});
        await q('.listen:enabled').waitFor();
    };
    await page.goto(pathToFileURL('dist/Aallokko-Dynamics-Shaper-0.3.2'+suffix+'.html').href);
    await q('.demo:enabled').waitFor();
    await q('.peak strong').filter({hasText:/[0-9]/}).waitFor();
    assert(await badge.isVisible());assert(!await active.count());

    // A parked hit must light the badge briefly, then leave Peak intact.
    const stage=await q('.zm-stage').boundingBox();
    assert.equal(await badge.getAttribute('aria-pressed'),'true');
    assert.match(await badge.innerText(),/0 dBFS/);
    await text('makeup',9);await flash();
    const held=await q('.peak strong').textContent();
    assert(+held>3&&+held<6);
    if(!suffix)await page.screenshot({clip:stage,path:'build/limiter-guard.png'});
    await idle();
    await badge.click();assert.equal(await badge.getAttribute('aria-pressed'),'false');
    assert.equal(await q('.peak strong').textContent(),held);
    await badge.press('Enter');await flash();
    assert.equal(await q('.peak strong').textContent(),held);
    await text('makeup',30);await flash();
    await text('trim',12);
    const max=suffix?100:12;
    await text('sustain',max);await text('punch',max);
    await page.waitForFunction(()=>Number(document.querySelector('.peak strong').textContent)>12);
    const gain=q('.makeup-node').nth(1);
    await gain.press('Home');assert.equal(await val('makeup'),-30);
    await gain.press('End');assert.equal(await val('makeup'),30);
    await knob('trim').press('ArrowDown');assert.equal(await val('trim'),11.9);
    await knob('trim').press('ArrowUp');assert.equal(await val('trim'),12);
    await page.setViewportSize({width:390,height:840});
    await text('makeup',29);await flash();
    const rect=await badge.boundingBox(),spectrum=await q('.switch').boundingBox();
    assert(rect.x>=spectrum.x+spectrum.width&&rect.x+rect.width<=390);
    if(!suffix)await q('.zm-stage').screenshot({path:'build/limiter-mobile.png'});
    console.log('PASS parked flash, pre-limit Peak, free controls and compact layout',suffix);
    await page.setViewportSize({width:1140,height:840});

    // Real playback with a burst outside the 0.96 s parked window.
    await q('.preset').selectOption({label:'Neutral · 3 bands'});
    await load(tone(false));
    await q('[data-mode="0"]').click();
    await q('.monitor input').evaluate(el=>{el.value=0;el.dispatchEvent(new Event('input'));});
    await text('trim',6);await idle();
    await q('.listen').click();await flash();await rawBurst();
    await idle();await rawBurst(); // Peak memory must not keep Guard lit.
    await q('.listen').click();
    console.log('PASS live right-only peak, muted monitor, FFT off and independent flash',suffix);

    // Keep signal and output controls unchanged. Raising only Threshold
    // removes compression and drives the stereo output into the limiter.
    await q('.preset').selectOption({label:'Single band'});
    await text('threshold',-30);await text('punch',0);await text('makeup',0);
    await text('knee',0);await text('attack',.1);await text('release',30);await text('trim',6);
    await load(tone(true));await idle();
    await q('.listen').click();
    await q('.peak strong').filter({hasText:/^−[1-9]/}).waitFor();
    await page.waitForTimeout(300);
    assert(!await active.count());
    const threshold=q('.node').first();
    await threshold.press('End');assert.equal(await val('threshold'),0);
    await flash();await rawBurst();
    assert.equal(await val('trim'),6);assert.equal(await val('makeup'),0);
    await badge.click();await idle();await rawBurst();
    await page.waitForTimeout(300);assert(!await active.count());
    await badge.click();await flash();await rawBurst();
    await threshold.press('Home');assert.equal(await val('threshold'),-60);
    await idle();await rawBurst();
    await q('.peak').click();await q('.peak strong').filter({hasText:/^−[1-9]/}).waitFor();
    await q('.listen').click();
    assert.equal(await q('.error').innerText(),'');assert.deepEqual(errors,[]);
    await page.close();
    console.log('PASS Threshold alone triggers and releases Guard at unchanged Trim and Makeup',suffix);
}
(async()=>{
    const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN||'/opt/brave.com/brave/brave',headless:true,args:['--mute-audio']});
    try{for(const suffix of ['','-Detector'])await check(browser,suffix);}
    finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
