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
                icon.addClass('preview').css({position:'absolute',left:(100+i*1420)+'px'}).appendTo('body');
                icon.find('[mod-role=input-audio-port]').addClass('mod-audio-input input-connected');
                icon.find('[mod-role=output-audio-port]').addClass('mod-audio-output output-connected');
            },true);
            return host;
        });
    },{ports, html:read(path.join(gui,'icon.html')),js:read(path.join(gui,'editor.js')),
       info:process.env.MOD_SCAN ? JSON.parse(read(process.env.MOD_SCAN)) : info,
       settings:read(path.join(ui,'resources/settings.html'))});
    const box=page.locator('[mod-instance=unit0] .ld-face');
    const dial=k=>box.locator('.ld-dial[mod-port-symbol="'+k+'"]');
    const node=i=>box.locator('.ld-node').nth(i);
    const tab=i=>box.locator('[data-band='+(i===0?'hp':i===13?'lp':'b'+i)+']');
    const click=label=>box.locator('[aria-label="'+label+'"]').click();
    const value=k=>page.evaluate(k=>instances[0].controls[k].value,k);
    const apply=values=>page.evaluate(o=>{
        for(const [k,v] of Object.entries(o))instances[0].setPortWidgetsValue(k,v,null,true);
    },values);
    const shoot=name=>box.screenshot({path:path.join(gui,name+'.png'),omitBackground:true});
    const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    await frame();
    assert(await page.evaluate(()=>frameRequests.every(a=>a.length===1)));
    await page.screenshot({path:path.join(root,'build/connected.png'),clip:{x:4,y:94,width:1148,height:590}});
    assert.deepEqual(errors,[]);
    assert.equal(await box.locator('.ld-node').count(),14);
    assert.equal(await box.locator('.ld-node:visible').count(),7);
    assert(!await box.locator('.ld-slide').isVisible());
    assert.equal(await box.evaluate(n=>n.scrollHeight<=n.clientHeight),true);
    await apply({...schema.presets.space[1],spectrum:3});
    await page.waitForFunction(()=>frameRequests[0].length>=1);
    assert.deepEqual(await page.evaluate(()=>[frameRequests[0][0],frameRequests[1].length]),
                     [schema.uri+'#spectrumFrame',1]);
    const meters=path.join(root,'build/meters.json');
    if(fs.existsSync(meters))await page.evaluate(({m,uri})=>{
        const host=instances[0],bins=k=>[m[k+'_20hz'],...Array.from({length:30},(_,i)=>m[k+i])];
        for(const [k,v] of Object.entries(m))if(!/^(fft|post)/.test(k))host.setOutputPortValue(k,v);
        const send=a=>host.setReadableParameterValue(uri,'v',a.length+'-f-'+a.join(':'));
        send([1,3,...bins('fft'),...bins('post')]);
        // Ignore stale source, unsupported version, truncation and non-numbers.
        const bad=Array(62).fill(-100);
        send([1,2,...bad]);send([2,3,...bad]);send([1,3,...bad.slice(1)]);
        bad[12]=NaN;send([1,3,...bad]);
    },{m:JSON.parse(read(meters)),uri:schema.uri+'#spectrumFrame'});
    await frame();
    assert.equal(await page.evaluate(()=>changes.length),0);
    assert(await box.locator('[aria-label="mode Auto"][aria-pressed=true]').isVisible());
    assert(await dial('b3_sensitivity').isVisible());
    assert(!(await dial('b3_threshold').isVisible()));
    assert.equal(await box.locator('.ld-dyn .ld-dial:visible').count(),3);
    assert.equal(await dial('b3_speed').getAttribute('aria-valuetext'),'50 %');
    assert(await box.locator('.ld-dyn').evaluate(n=>n.scrollWidth<=n.clientWidth));
    if(render) {
        await shoot('screenshot');
        await page.evaluate(()=>instances[0].icon.css('transform','scale(.5)'));
        await shoot('thumbnail');
        await page.evaluate(()=>instances[0].icon.css('transform','scale(1)'));
    }
    // The modal must escape a zoomed pedalboard without resizing its sockets.
    const expand=box.locator('.ld-expand');
    const zoom=z=>page.evaluate(z=>instances[0].icon.css('transform','scale('+z+')'),z);
    const sockets=()=>page.locator('.preview [mod-role$="-audio-port"]').evaluateAll(ports=>
        ports.map(p=>{const r=p.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}));
    await zoom(.5);await frame();
    const attached=await sockets(),original=await box.boundingBox();
    assert.equal(attached.length,8);
    await expand.click();
    for(const [width,height] of [[1066,1059],[1640,820],[1920,1080],[768,1024],[850,460]]){
        await page.setViewportSize({width,height});await frame();
        const s=Math.min(1.1,width/956,height/568);
        const near=(a,b)=>assert(Math.abs(a-b)<1.1,a+' vs '+b);
        const r=await box.boundingBox();
        near(r.x,0);near(r.y,0);near(r.width,width);near(r.height,height);
        const c=await box.locator('canvas').boundingBox();
        near(c.width,width-60*s);near(c.height,height-264*s);
        for(const row of ['.ld-top','.ld-strip','.ld-controls','.ld-bottom']){
            const bar=await box.locator(row).boundingBox();
            near(bar.width,896*s);near(bar.x+bar.width/2,width/2);
        }
        assert.deepEqual(await sockets(),attached);
        assert.equal(await page.locator('dialog[open]').count(),1);
        if(render&&[1066,1640].includes(width)){
            await page.mouse.move(2,2);await frame();
            await page.screenshot({path:path.join(root,'build','expanded-'+width+'.png')});
        }
    }
    await page.keyboard.press('Escape');await frame();
    assert.equal(await page.locator('dialog[open]').count(),0);
    await page.setViewportSize({width:2400,height:910});await frame();
    assert.deepEqual(await box.boundingBox(),original);
    assert.deepEqual(await sockets(),attached);
    assert.equal(await page.evaluate(()=>changes.length),0);
    await zoom(1);await frame();
    if(fs.existsSync(meters)) {
        const measured=JSON.parse(read(meters));
        for(const tag of ['fast','slow','ref']){
            const row=box.locator('[data-lvl='+tag+']');
            assert.equal(await row.locator('b').textContent(),measured[tag+'3'].toFixed(1));
            assert(await row.locator('i').evaluate(n=>parseFloat(n.style.width)>0));
        }
        const panel=box.locator('canvas');
        const point=f=>42+772*Math.log(f/20)/Math.log(1000);
        for(const [hz,suffix] of [[20,'_20hz'],[25,'0'],[31.5,'1'],[40,'2'],[20000,'29']]){
            await panel.hover({position:{x:point(hz),y:68}});await frame();
            const text=await panel.getAttribute('aria-description');
            assert(text.startsWith(hz<100?hz.toFixed(1)+' Hz':'20.00 kHz'),text);
            assert(text.includes('In  '+measured['fft'+suffix].toFixed(1)),text);
            assert(text.includes('Out  '+measured['post'+suffix].toFixed(1)),text);
        }
        await panel.hover({position:{x:point(500),y:68}});await frame();
        const text=await panel.getAttribute('aria-description'),m=JSON.parse(read(meters));
        assert(text.startsWith('500 Hz')&&text.includes('In  '+m.fft13.toFixed(1)));
        assert(text.includes('Out  '+m.post13.toFixed(1))&&text.includes('Δ  '+(m.post13-m.fft13).toFixed(1)));
        await box.screenshot({path:path.join(root,'build/In-Out.png'),omitBackground:true});
        await page.mouse.move(8,8);
        await frame();
        assert.equal(await panel.getAttribute('aria-description'),null);
    }
    await apply({b3_auto:0});
    const manual=path.join(root,'build/manual.json');
    if(fs.existsSync(manual))await page.evaluate(m=>{
        for(const [k,v] of Object.entries(m))instances[0].setOutputPortValue(k,v);
    },JSON.parse(read(manual)));
    await frame();
    assert.equal(await box.locator('.ld-dyn .ld-dial:visible').count(),5);
    assert(await dial('b3_threshold').isVisible());
    assert(!(await box.locator('.ld-readers').isVisible()));
    assert(!(await dial('b3_sensitivity').isVisible()));
    assert(!(await dial('b3_speed').isVisible()));
    await box.screenshot({path:path.join(root,'build/Manual.png'),omitBackground:true});
    assert.equal(await page.evaluate(()=>changes.length),0);
    await apply(Object.fromEntries(ports.map(p=>[p.symbol,p.ranges.default])));
    await frame();
    assert.equal(await box.locator('.ld-legend').textContent(),'Stereo');
    await box.locator('[mod-role=bypass]').click();
    assert.equal(await box.locator('[mod-role=bypass-light].off').count(),1);
    await box.locator('[mod-role=bypass]').click();
    assert.equal(await box.locator('[mod-role=bypass-light].on').count(),1);
    for(let i=1;i<=12;++i){
        if(i>5){
            await box.locator('.ld-add').click();
            assert.equal(await value('b'+i+'_position'),i);
            assert.equal(await value('b'+i+'_gain'),0);
            assert(await box.locator('.ld-slide').isVisible());
        }
        await tab(i).click();
        assert.equal(await value('b'+i+'_auto'),1);
        await click('mode Manual');
        assert.equal(await value('b'+i+'_auto'),0);
        await dial('b'+i+'_threshold').press('Home');
        await click('mode Auto');
        await dial('b'+i+'_sensitivity').press('End');
        const speed='b'+i+'_speed';
        assert.equal(await value(speed),50);
        await dial(speed).press('End');
        assert.equal(await value(speed),100);
        await click('mode Manual');
        assert.equal(await value('b'+i+'_threshold'),-72);
        assert.equal(await value('b'+i+'_sensitivity'),100);
        assert.equal(await value('b'+(i%12+1)+'_auto'),1);
        await click('mode Auto');
        assert.equal(await value(speed),100);
        await dial(speed).press('Home');
        assert.equal(await value(speed),0);
        await dial(speed).press('Enter');
        assert.equal(await value(speed),50);
        await click('target Side');await click('dyn Cut');await click('shape Bell');
        for(const [k,x] of [['target',2],['dyn',1],['shape',0]])
            assert.equal(await value('b'+i+'_'+k),x);
        await click('target Mid');await click('dyn Boost');await click('shape High shelf');
        for(const [k,x] of [['target',1],['dyn',2],['shape',2]])
            assert.equal(await value('b'+i+'_'+k),x);
        await box.locator('.ld-enable').click();
        assert.equal(await value('b'+i+'_on'),0);
        await box.locator('.ld-enable').click();
    }
    assert(await box.locator('.ld-add').isDisabled());
    await box.locator('.ld-slide').press('Home');
    await tab(2).click();await box.locator('.ld-remove').click();
    assert.equal(await value('b2_on'),0);assert.equal(await value('b2_position'),0);
    assert.equal(await value('b12_position'),11);
    await node(12).click();assert.equal(await box.locator('.ld-slide').inputValue(),'6');
    await box.locator('.ld-add').click();
    assert.equal(await value('b2_position'),12);assert.equal(await value('b2_dyn'),0);
    await apply(Object.fromEntries(ports.map(p=>[p.symbol,p.ranges.default])));
    await apply({b6_on:1});assert(await tab(6).isVisible());
    await apply({b6_on:0});assert(!(await tab(6).isVisible()));
    for(const i of [0,13]) {
        const k=i===0?'hp':'lp';
        await tab(i).click();
        await click('target Side');
        assert.equal(await value(k+'_target'),2);
        await box.locator('.ld-enable').click();
        assert.equal(await value(k+'_on'),1);
        assert.equal(await box.locator('.ld-dynamics').isVisible(),false);
        if(i===0) {
            const x=()=>node(0).evaluate(n=>parseFloat(n.style.left));
            await dial('hp_freq').press('Home');await frame();
            assert.equal(await value('hp_freq'),5);
            assert.equal(await x(),42);
            assert((await node(0).getAttribute('aria-label')).includes('5.0 Hz'));
            assert(await node(0).evaluate(n=>n.classList.contains('below')));
            if(render)await box.screenshot({path:path.join(root,'build/Low-cut.png'),omitBackground:true});
            await apply({hp_freq:15});await frame();
            assert.equal(await x(),42);
            await node(0).click();await frame();
            assert.equal(await value('hp_freq'),15);
            await apply({hp_freq:20});await frame();
            assert.equal(await x(),42);
            assert(!await node(0).evaluate(n=>n.classList.contains('below')));
            await apply({hp_freq:5});await frame();
            const r=await node(0).boundingBox(),cx=r.x+r.width/2,cy=r.y+r.height/2;
            await page.mouse.move(cx,cy);await page.mouse.down();
            await page.mouse.move(cx+77.2,cy,{steps:5});await page.mouse.up();await frame();
            assert(Math.abs((await value('hp_freq'))-40)<.5);
            await page.mouse.down();await page.mouse.move(cx-15,cy,{steps:5});
            await page.mouse.up();await frame();
            assert.equal(await value('hp_freq'),20);
            await dial('hp_freq').press('Enter');await frame();
        }
        await dial(k+'_res').press('End');
        assert((await value(k+'_res'))>1);
        await node(i).dblclick();
        assert.equal(await value(k+'_on'),0);
    }
    await click('spectrum In+Out');
    assert.equal(await value('spectrum'),3);
    await click('spectrum In');
    assert.equal(await value('spectrum'),1);
    await click('spectrum Out');
    assert.equal(await value('spectrum'),2);
    await page.evaluate(()=>instances[0].setOutputPortValue('peak',-5.8));await frame();
    assert.equal(await box.locator('.ld-peak strong').textContent(),'-5.8 dB');
    await box.locator('.ld-peak').click();
    assert(await page.evaluate(()=>changes.some(([k,v])=>k==='unit0/reset_peak'&&v===1)));
    await tab(3).click();
    await page.evaluate(()=>instances[0].disable('b3_gain'));
    await dial('b3_gain').press('End');
    assert.equal(await value('b3_gain'),0);
    assert.equal(await dial('b3_gain').getAttribute('aria-valuenow'),'0');
    await page.evaluate(()=>instances[0].enable('b3_gain'));
    assert(await box.evaluate(n=>{
        const eq=n.querySelector('.ld-eq'), target=eq.querySelector('[data-field=target]');
        return target.getBoundingClientRect().right+4<eq.getBoundingClientRect().right;
    }));
    await dial('b3_sensitivity').press('End');
    assert.equal(await value('b3_sensitivity'),100);
    await dial('b3_sensitivity').press('Home');
    assert.equal(await value('b3_sensitivity'),0);
    await dial('b3_sensitivity').press('Enter');
    assert.equal(await value('b3_sensitivity'),50);
    await click('mode Manual');
    for(const suffix of ['freq','bw','gain','range','attack','release','threshold','ratio','level']) {
        const key=suffix==='level'?suffix:'b3_'+suffix,d=dial(key);
        const {maximum,minimum,default:def}=ports.find(p=>p.symbol===key).ranges;
        for(const [action,want] of [['Home',minimum],['End',maximum],['Enter',def]]){
            await d.press(action);assert.equal(await value(key),want);
        }
    }
    for(const zoom of [1,.5,1.25]) {
        await page.evaluate(z=>instances[0].icon.css('transform','scale('+z+')'),zoom);
        for(const side of ['input','output']) {
            const jacks=page.locator('[mod-instance=unit0] [mod-role='+side+'-audio-port]');
            assert.equal(await jacks.count(),2);
            for(const jack of await jacks.all())assert(await jack.evaluate(n=>{
                const r=n.getBoundingClientRect();
                return r.width>0 && r.height>0 && n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
            }));
        }
        const drag=async(n,x,y)=>{
            const r=await n.boundingBox(),cx=r.x+r.width/2,cy=r.y+r.height/2;
            await page.mouse.move(cx,cy);await page.mouse.down();
            await page.mouse.move(cx+x*zoom,cy+y*zoom,{steps:5});await page.mouse.up();await frame();
        };
        const before=await value('b3_freq');
        await drag(node(3),27,-33);
        assert(Math.abs((await value('b3_gain'))-5.08)<.18);
        assert(Math.abs((await value('b3_freq'))/before-Math.pow(1000,27/772))<.025);
        const bw=await value('b3_bw');
        await node(3).hover();await page.mouse.wheel(0,-100);
        await page.waitForFunction(old=>instances[0].controls.b3_bw.value<old,bw);
        await drag(dial('b3_gain'),0,-18);assert(Math.abs((await value('b3_gain'))-(33/6.5+18*36/165))<.25);
        for(const s of ['gain','freq','bw'])await dial('b3_'+s).dblclick();
        assert.equal(await value('b3_gain'),0);
    }
    await page.evaluate(()=>instances[0].icon.css('transform','scale(1)'));
    await expand.click();await frame();
    const bounds=await box.locator('canvas').boundingBox(),third=await node(3).boundingBox();
    const s=1.1;
    await page.mouse.move(third.x+third.width/2,third.y+third.height/2);await page.mouse.down();
    await page.mouse.move(bounds.x+42*s+(bounds.width-124*s)*2/3,
                         bounds.y+(bounds.height-16*s)/2+(bounds.height-44*s)*.3,{steps:5});
    await page.mouse.up();await frame();
    assert(Math.abs(await value('b3_gain')+12)<.2);
    assert(Math.abs(await value('b3_freq')-2000)<20);
    await expand.click();await frame();
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert(Math.abs(await value('b3_gain')+12)<.2);
    await dial('b3_gain').dblclick();await dial('b3_freq').dblclick();
    console.log('PASS expanded editor, two pedals, zoom, resize, drag, Escape, button and jack positions');
    await box.locator('canvas').dblclick({position:{x:462,y:84}});
    assert(await page.evaluate(()=>Object.entries(instances[0].controls).some(([k,p])=>k.endsWith('_gain')&&p.value>8)));
    assert(await page.evaluate(()=>changes.every(c=>c[0].startsWith('unit0/'))));
    assert(await page.evaluate(()=>Object.values(instances[1].controls).every(p=>p.value===p.ranges.default||p.symbol.startsWith(':'))));
    // Hide one instance, show another. Only the visible graph may keep its
    // analyser running. No implicit changes to a saved spectrum preference.
    await apply({spectrum:3});
    const controlsBefore=await page.evaluate(()=>changes.length);
    await page.evaluate(()=>{
        instances[0].icon.hide();
        instances[1].setPortWidgetsValue('spectrum',1,null,true);
    });
    await frame();
    const counts=()=>page.evaluate(()=>frameRequests.map(a=>a.length));
    const [hidden,shown]=await counts();
    await page.waitForFunction(n=>frameRequests[1].length>n,shown);
    assert.equal((await counts())[0],hidden);
    await page.evaluate(()=>{
        instances[1].icon.css('transform','translateX(3000px)');
        instances[0].icon.show();
    });
    await page.waitForFunction(n=>frameRequests[0].length>n,hidden);
    const [visible,away]=await counts();
    await page.waitForFunction(n=>frameRequests[0].length>n,visible);
    assert.equal((await counts())[1],away);
    assert.equal(await value('spectrum'),3);
    const pause=await page.evaluate(()=>{
        Object.defineProperty(document,'hidden',{value:true,configurable:true});
        document.dispatchEvent(new Event('visibilitychange'));
        return frameRequests[0].length;
    });
    await page.waitForTimeout(1020);
    assert.equal((await counts())[0],pause);
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
    await page.waitForFunction(n=>frameRequests[0].length>n,pause);
    await apply({spectrum:0});
    const off=await counts();
    await page.waitForTimeout(1020);
    assert((await counts())[0]>off[0]); // renew level meters only, no FFT
    assert.equal(await page.evaluate(()=>changes.length),controlsBefore);
    console.log('PASS per-instance patch:Get, hidden tab, off screen, resume and visible level-only renewal without parameter writes');
    assert(!/No such symbol/.test(await page.textContent('body')));
    assert.deepEqual(errors,[]);
    console.log('PASS MOD GUI, 20 Hz to 20 kHz traces, pinned Low cut down to 5 Hz, Auto/Manual, detectors, 2 instances, M/S, bypass, restore, stereo jacks and zoom');
}
(async()=>{
    fs.mkdirSync(path.join(root,'build'),{recursive:true});
    const browser = await chromium.launch({executablePath:process.env.BROWSER_BIN || '/usr/bin/brave-browser',headless:true});
    try { await run(browser); } finally { await browser.close(); }
})().catch(err=>{console.error(err); process.exitCode=1;});
