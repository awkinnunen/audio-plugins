// Adapted for Aallokko Dynamics Shaper, 2026-12-25. GPL-2.0-or-later. See CREDITS.md.
// Render the actual MOD templates, controls and bypass widget offline.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ui = path.resolve(process.env.MOD_UI_HTML ||
    path.join(root, '../PunkXros_LSTM/Builds/dwarf-tools/mod-ui/html'));
const lv2 = path.resolve(process.argv[2] || path.join(root, 'lv2'));
const gui = path.join(lv2, 'modgui');
const read = file => fs.readFileSync(file, 'utf8');
const schema = JSON.parse(read(path.join(root,'build/schema.json')));
const port = ({symbol, name,lo,hi,default:value,items,toggle,log})=>({
    index:schema.keys.indexOf(symbol), symbol, name, units:{},
    properties:[...(items?['enumeration','integer']:[]),...(toggle?['toggled']:[]),
                ...(log?['logarithmic']:[]),...(symbol==='reset_peak'?['trigger']:[])],
    scalePoints:(items||[]).map((label,value)=>({label,value})),
    ranges:{minimum:lo,maximum:hi,default:value}
});
const ports=schema.inputs.filter(p=>p.symbol!=='enabled').map(port);
const audio=schema.audio.map(([symbol,name])=>({symbol,name}));
const info={uri:schema.uri,gui:{},parameters:[],presets:[],ports:{
    control:{input:ports,output:schema.outputs.map(port)},
    audio:{input:audio.slice(0,2),output:audio.slice(2)}
}};
const render = process.argv.includes('--render');
async function run(browser) {
    const page = await browser.newPage({viewport:{width:2400,height:910}});
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', e => {console.error(e);errors.push(String(e));});
    page.on('console', m => { if (/broken|No such|error/i.test(m.text())) errors.push(m.text()); });
    await page.route(/^https?:/, route => route.abort());
    await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');
    for (const file of ['dashboard.css','pedals.css']) {
        const css = read(path.join(ui,'css',file)).replace(/url\(\.?\.\/img\/(audio-[-\w]+\.png)\)/g,
            (_,name)=>'url(data:image/png;base64,'+fs.readFileSync(path.join(ui,'img',name)).toString('base64')+')');
        await page.addStyleTag({content:css});
    }
    await page.addStyleTag({content:'body{margin:0;background:transparent} .preview{position:absolute;top:104px;transform-origin:top left}'+
        read(path.join(gui,'style.css')).replaceAll('{{{cns}}}','_sdk')});
    for (const name of ['lib/jquery-1.9.1.min.js','lib/jquery-ui-1.10.1.custom.min.js',
                        'lib/jquery.ba-resize.min.js','lib/jquery.mousewheel.min.js','lib/mustache.js','lib/sprintf-0.6.js','modgui.js']) {
        const override=name==='modgui.js'&&process.env.MOD_GUI_JS;
        await page.addScriptTag({path:override||path.join(ui,'js',name)});
    }
    await page.evaluate(({ports, html, js, info, settings})=>{
        window.isSDK=false; window.desktop = {ParameterSet:()=>{}};
        window.changes = [];
        window.frameRequests = [[],[]];
        window.instances = [0,1].map(i=>{
            const effect = structuredClone(info);
            effect.gui.iconTemplate = html;
            const host = new GUI(effect, {bypassed:false,loadDependencies:false, defaultSettingsTemplate:settings,
                patchGet:uri=>frameRequests[i].push(uri),
                change:(port,value)=>changes.push([port,value])});
            host.jsCallback = Function('return ('+js+')')();
            host.render('unit'+i, icon=>{
                // Fixed board coordinates with room for the first pedal's 125% zoom test.
                icon.addClass('preview').css({position:'absolute',left:(100+i*1140)+'px'}).appendTo('body');
                icon.find('[mod-role=input-audio-port]').addClass('mod-audio-input input-connected');
                icon.find('[mod-role=output-audio-port]').addClass('mod-audio-output output-connected');
            },true);
            return host;
        });
    },{ports, html:read(path.join(gui,'icon.html')),js:read(path.join(gui,'editor.js')),
       info:process.env.MOD_SCAN ? JSON.parse(read(process.env.MOD_SCAN)) : info,
       settings:read(path.join(ui,'resources/settings.html'))});
    const box=page.locator('[mod-instance=unit0] .zm-face');
    const q=s=>box.locator(s);
    const value=k=>page.evaluate(k=>instances[0].controls[k].value,k);
    const changes=()=>page.evaluate(()=>changes.length);
    const dial=k=>q('[data-key='+k+'] .value');
    const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    const apply=values=>page.evaluate(o=>{
        for(const [k,v] of Object.entries(o))instances[0].setPortWidgetsValue(k,v,null,true);
    },values);
    await frame();
    await page.screenshot({path:'build/connected.png',clip:{x:4,y:94,width:1148,height:590}});
    assert.deepEqual(errors,[]);
    assert.equal(await q('.node').count(),3);
    assert.equal(await q('.makeup-node').count(),3);
    assert.equal(await q('.gain-display').count(),0);
    assert.equal(await q('.dial').count(),11);
    assert.equal(await page.locator('[mod-role=input-audio-port]').count(),4);
    assert.equal(await page.locator('[mod-role=output-audio-port]').count(),4);
    assert.equal(await q('.zm-top .peak').count(),0);
    assert.equal(await changes(),0);
    const idle=()=>box.evaluate(el=>el.classList.contains('shaper-idle'));
    assert(!await idle());
    assert.equal(await dial('sustain').inputValue(),'−7.7 dB');
    assert.equal(await dial('trim').inputValue(),'+1.5 dB');
    assert.equal(await dial('sensitivity').inputValue(),'71%');
    assert.equal(await dial('length').inputValue(),'79%');
    await apply({b2_sensitivity:78,b2_length:32});await frame();
    assert.equal(await dial('sensitivity').inputValue(),'78%');
    assert.equal(await dial('length').inputValue(),'32%');
    await apply({...schema.presets.default[1],b2_sensitivity:50,b2_length:50});await frame();
    assert(await idle());
    const compIdle=()=>box.evaluate(el=>el.classList.contains('compressor-idle'));
    assert(await compIdle());
    await apply({b2_ratio:2.5});await frame();
    assert(!await compIdle()&&await idle());
    await apply({b2_ratio:1,b2_makeup:6,b2_punch:2});await frame();
    assert(await compIdle()&&!await idle());
    assert.equal(await q('.band[aria-pressed=true] small').textContent(),'1:1');
    assert.equal(await dial('makeup').inputValue(),'+6.0 dB');
    await apply({b2_punch:0,b2_makeup:-6});await frame();
    assert.equal(await dial('makeup').inputValue(),'−6.0 dB');
    assert.equal(await q('.makeup-node').nth(1).textContent(),'−6.0 dB');
    await apply({b2_makeup:0});await frame();
    assert.equal(await changes(),0);
    await apply({b2_ratio:2,b2_expand:1,b2_range:16});await frame();
    assert.equal(await q('.section-mode').textContent(),'Expander');
    assert.equal(await dial('ratio').inputValue(),'1:2.0');
    assert.equal(await q('.depth input').inputValue(),'16');
    await apply({b2_ratio:20});await frame();
    assert.equal(await q('.section-mode').textContent(),'Gate');
    assert.equal(await dial('ratio').inputValue(),'GATE');
    await apply({b2_on:0,b2_punch:6,b2_sustain:-4});await frame();
    assert(await compIdle()&&await idle());
    assert.equal(await q('.band[aria-pressed=true] small').textContent(),'OFF');
    assert.equal(await q('.tg').textContent(),'OFF');
    await apply({b2_on:1,b2_punch:0,b2_sustain:0});await frame();
    assert.equal(await dial('ratio').inputValue(),'GATE');
    await apply({b2_ratio:1,b2_expand:0,b2_range:60});await frame();
    assert.equal(await changes(),0);
    await apply({monitor_mode:2,monitor_slot:2});
    assert(!await idle());
    await apply({monitor_mode:0});assert(await idle());
    await apply({...schema.presets.drum[1],spectrum:3});
    assert(!await idle());
    await page.waitForFunction(()=>frameRequests.every(q=>q.length>=1));
    assert.deepEqual(await page.evaluate(()=>[frameRequests[0][0],frameRequests[1][0]]),
                     [schema.uri+'#spectrumFrame',schema.uri+'#spectrumFrame']);
    assert.equal(await dial('punch').inputValue(),'+7.1 dB');
    const meters=path.join(root,'build/meters.json');
    if(fs.existsSync(meters)){
        await page.evaluate(({m,uri})=>{
            const host=instances[0];
            for(const [k,v] of Object.entries(m.levels))host.setOutputPortValue(k,v);
            const send=a=>host.setReadableParameterValue(uri,'v',a.length+'-f-'+a.join(':'));
            for(const f of m.frames)send(f);
            const bad=Array(62).fill(-100);
            send([1,2,...bad]);send([2,3,...bad]);send([1,3,...bad.slice(1)]);
        },{m:JSON.parse(read(meters)),uri:schema.uri+'#spectrumFrame'});
        await frame();
        assert.notEqual(await q('.peak strong').textContent(),'−∞');
    }
    assert.equal(await changes(),0);
    if(render) {
        const shoot=name=>box.screenshot({path:path.join(gui,name+'.png'),omitBackground:true});
        await shoot('screenshot');
        await page.evaluate(()=>instances[0].icon.css('transform','scale(.5)'));
        await shoot('thumbnail');
        await page.evaluate(()=>instances[0].icon.css('transform','scale(1)'));
    }
    if(schema.keys.includes('guard')){
        const guard=q('.gain-guard');
        assert.equal(await guard.getAttribute('aria-pressed'),'true');
        await page.evaluate(()=>{
            instances[0].setOutputPortValue('peak',6.02);
            instances[0].setOutputPortValue('out_meter',0);
            instances[0].setOutputPortValue('guard_active',1);
        });
        await frame();
        assert.equal(await q('.peak strong').textContent(),'+6.0');
        assert.equal(await q('.gain-guard.active').count(),1);
        await guard.click();assert.equal(await value('guard'),0);
        assert.equal(await q('.gain-guard.active').count(),0);
        await page.evaluate(()=>instances[0].setOutputPortValue('guard_active',0));
        await apply({guard:1});await frame();
        assert.equal(await guard.getAttribute('aria-pressed'),'true');
        console.log('PASS MOD Guard control, pre-limit peak and independent hit indicator');
    }
    for(const shape of [-12,0,12]){
        await page.evaluate(v=>{
            instances[0].setOutputPortValue('shape2',v);
            instances[0].setOutputPortValue('gr2',6);
        },shape);
        await frame();
        const gr=await q('.band').nth(1).locator('i').boundingBox();
        const bar=await q('.band').nth(1).locator('u').boundingBox();
        assert(Math.abs(gr.x+gr.width-bar.x-bar.width)<1&&Math.abs(bar.width/gr.width-.25)<.01);
        const meter=await q('.shape-meter u').evaluate(e=>[e.style.left,e.style.width]);
        assert.deepEqual(meter,[shape<0?'25%':'50%',shape?'25%':'0%']);
    }
    await q('.makeup-node').nth(1).press('Home');
    assert.equal(await value('b2_makeup'),-30);
    assert.equal(await value('b2_threshold'),-27);
    await q('.makeup-node').nth(1).dblclick();
    assert.equal(await value('b2_makeup'),0);
    console.log('PASS MOD signed gain, separate GR and bipolar transient meter');
    await apply({...schema.presets.bass[1],spectrum:3});await frame();
    const phones=(k,i=0)=>q('[data-cue="'+k+'"]').nth(i);
    const cueActive=async(k,i=0)=>{
        assert.equal(await value('monitor_mode'),k);
        assert.equal(await q('.phones[aria-pressed=true]').count(),k?1:0);
        if(k)assert.equal(await phones(k,i).getAttribute('aria-pressed'),'true');
    };
    await phones(1,0).click();await cueActive(1);assert.equal(await value('monitor_slot'),1);
    await phones(1,2).click();await cueActive(1,2);assert.equal(await value('monitor_slot'),3);
    await q('.band').nth(1).click();await cueActive(1,1);assert.equal(await value('monitor_slot'),2);
    for(const mode of [2,3,4,5,6]){await phones(mode).click();await cueActive(mode);}
    await phones(6).click();await cueActive(0);
    const previous=await changes();
    await apply({monitor_mode:3,monitor_slot:3});
    await cueActive(3);assert.equal(await dial('punch').inputValue(),'−5.0 dB');
    assert.equal(await page.locator('[mod-instance=unit1] .phones[aria-pressed=true]').count(),0);
    await apply({monitor_slot:2,monitor_mode:0});assert.equal(await changes(),previous);
    await q('.band').nth(1).click();
    console.log('PASS MOD monitor controls, mapped feedback, selected slot, no echo, independent instances');
    await dial('punch').fill('6.5');await dial('punch').press('Enter');
    assert.equal(await value('b2_punch'),6.5);
    await dial('sensitivity').fill('87');await dial('sensitivity').press('Enter');
    await dial('length').fill('43');await dial('length').press('Enter');
    assert.equal(await value('b2_sensitivity'),87);
    assert.equal(await value('b2_length'),43);
    await apply({b1_sensitivity:21,b1_length:69});await frame();
    await q('.scope').dblclick({position:{x:135,y:144}});
    assert.equal(await q('.node').count(),4);
    assert.equal(await value('b4_position'),2);
    await phones(1,1).click();await cueActive(1,1);
    assert.equal(await value('monitor_slot'),4);
    await phones(1,1).click();await cueActive(0);
    assert.equal(await value('b2_position'),3);
    assert.equal(await value('b4_punch'),-2);
    assert.equal(await value('b4_sensitivity'),21);
    assert.equal(await value('b4_length'),69);
    assert.equal(await value('b2_punch'),6.5);
    await q('.minus').click();
    assert.equal(await value('b2_position'),2);
    assert.equal(await value('b4_position'),0);
    await q('.band').nth(1).click();
    assert.equal(await dial('punch').inputValue(),'+6.5 dB');
    assert.equal(await dial('sensitivity').inputValue(),'87%');
    assert.equal(await dial('length').inputValue(),'43%');
    await q('.solo').click();assert.equal(await value('b2_solo'),1);
    await q('.enable').click();assert.equal(await value('b2_on'),0);
    await q('.mono').click();assert.equal(await value('mono'),1);
    await q('.det').selectOption({index:2});assert.equal(await value('detector'),2);
    assert(await q('.link').isDisabled());
    await q('.peak').click();await page.waitForTimeout(100);
    assert(await page.evaluate(()=>changes.some(([k,v])=>k.endsWith('/reset_peak')&&v===1)));
    await q('[mod-role=bypass]').click();
    assert.equal(await q('[mod-role=bypass-light].off').count(),1);
    await q('[mod-role=bypass]').click();
    assert.equal(await q('[mod-role=bypass-light].on').count(),1);
    const before=await changes();
    await apply({...schema.presets.five[1],b2_threshold:-32.7});
    assert.equal(await dial('threshold').inputValue(),'−32.7 dB');
    assert.equal(await q('.node').count(),5);
    assert.equal(await changes(),before);
    for(let i=5;i<12;i++)await q('.plus').click();
    assert.equal(await q('.node').count(),12);
    assert(await q('.plus').isDisabled());
    assert.equal(await page.locator('[mod-instance=unit1] .node').count(),3);
    await page.evaluate(()=>instances[0].icon.css('transform','scale(.75)'));
    await q('.expand').click();await frame();
    assert.equal(await q('.expand').getAttribute('aria-expanded'),'true');
    const size=await box.boundingBox();
    assert(Math.abs(size.width-2400)<1&&Math.abs(size.height-910)<1);
    await page.keyboard.press('Escape');await frame();
    assert.equal(await q('.expand').getAttribute('aria-expanded'),'false');
    assert(Math.abs((await box.boundingBox()).width-717)<1);
    await q('[data-mode="0"]').click();
    const count=await page.evaluate(()=>frameRequests[0].length);
    await page.waitForTimeout(970);
    assert.equal(await page.evaluate(()=>frameRequests[0].length),count);
    assert.deepEqual(errors,[]);
    console.log('PASS MOD host, stereo jacks, 2 instances, mapping, stable slots, Peak, bypass, restore, zoom and spectrum request');
}
(async()=>{
    const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN||'/opt/brave.com/brave/brave',headless:true});
    try{await run(browser);}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
