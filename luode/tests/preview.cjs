const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const schema=JSON.parse(fs.readFileSync('build/schema.json','utf8'));
async function main(){
    const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN||'/usr/bin/brave-browser',headless:true,args:['--mute-audio']});
    try{
        const page=await browser.newPage({viewport:{width:1070,height:785}});
        page.setDefaultTimeout(4500);
        const errors=[];
        page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
        page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
        page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url());});
        await page.goto(pathToFileURL(path.resolve('dist/Luode-EQ-0.9.1.html')).href);
        async function checkDemoPreset() {
            assert.equal(await page.locator('#preset').inputValue(),'five');
            assert.equal(await page.locator('[data-band=b3] span').textContent(),'540 Hz');
            for(const [key,value] of Object.entries({sensitivity:80,speed:64,range:12})){
                const dial=page.locator('[mod-port-symbol=b3_'+key+']');
                assert.equal(await dial.getAttribute('aria-valuenow'),String(value));
                assert.equal(Number((await dial.locator('b').textContent()).split(' ')[0]),value);
            }
        }
        await checkDemoPreset();
        await page.locator('.ld-expand').click();
        await page.setViewportSize({width:786,height:1000});
        await page.waitForFunction(()=>document.querySelector('.ld-face').getBoundingClientRect().height>995);
        await page.keyboard.press('Escape');
        await page.waitForFunction(()=>document.querySelector('.ld-face').getBoundingClientRect().width<770);
        await page.setViewportSize({width:1070,height:785});
        const play=page.locator('#play');
        await play.click();
        await page.waitForFunction(()=>document.querySelector('#error').textContent||document.querySelector('.ld-peak strong').textContent.startsWith('-'));
        assert.equal(await page.locator('#error').textContent(),'');
        await page.waitForFunction(()=>document.querySelector('.ld-change b').textContent.startsWith('-'));
        await page.waitForFunction(()=>{
            const data=document.querySelector('canvas').getContext('2d').getImageData(560,195,460,14).data;
            let total=0;
            for(let i=0;i<data.length;i+=4) if(data[i+2]>90&&data[i+2]>data[i]+20)total++;
            return total>80;
        });
        await page.locator('canvas').hover({position:{x:42,y:68}});
        await page.waitForFunction(()=>document.querySelector('canvas').getAttribute('aria-description')?.startsWith('20.0 Hz'));
        await page.locator('canvas').hover({position:{x:415,y:68}});
        await page.waitForFunction(()=>document.querySelector('canvas').getAttribute('aria-description')?.includes('Δ'));
        await page.mouse.move(10,10);
        await page.screenshot({path:'build/preview.png'});
        assert.equal(await page.locator('#compare, footer button').count(),0);
        const speed=page.locator('[mod-port-symbol=b3_speed]');
        await speed.press('ArrowUp');
        const adjusted=Number(await speed.getAttribute('aria-valuenow'));
        assert(adjusted>64 && adjusted<100);
        await page.locator('[data-band=b5]').click();
        assert.equal(await page.locator('[mod-port-symbol=b5_speed]').getAttribute('aria-valuenow'),'50');
        await page.locator('[data-band=b3]').click();
        assert.equal(Number(await speed.getAttribute('aria-valuenow')),adjusted);
        await speed.press('Enter');
        assert.equal(await page.locator('[mod-port-symbol=b3_speed]').getAttribute('aria-valuenow'),'50');
        await page.waitForFunction(()=>document.querySelector('[data-lvl=fast] b').textContent.startsWith('-'));
        // The real worklet continues EQ and detection while the plot is gone.
        await page.evaluate(()=>{
            const names=Object.keys(schema.meters);
            engine.port.addEventListener('message',e=>{
                const active=prefix=>names.some((k,i)=>k.startsWith(prefix)&&e.data[i]>-95);
                window.live={pre:active('fft'),post:active('post'),dynamics:active('fast')};
            });
        });
        await page.waitForFunction(()=>window.live?.pre&&live.post&&live.dynamics);
        await page.evaluate(()=>document.querySelector('canvas').style.visibility='hidden');
        await page.waitForFunction(()=>!live.pre&&!live.post&&live.dynamics);
        assert.equal(await page.locator('[aria-label="spectrum In+Out"]').getAttribute('aria-pressed'),'true');
        await page.evaluate(()=>document.querySelector('canvas').style.visibility='');
        await page.waitForFunction(()=>live.pre&&live.post&&live.dynamics);
        console.log('PASS worklet timeout, live Auto while asleep, and dual spectra on return');
        await page.locator('[aria-label="mode Manual"]').click();
        assert(!(await speed.isVisible()));
        assert.equal(await page.locator('.ld-dyn .ld-dial:visible').count(),5);
        await page.locator('[mod-port-symbol=b3_threshold]').press('Home');
        await page.locator('[aria-label="mode Auto"]').click();
        assert.equal(await page.locator('.ld-dyn .ld-dial:visible').count(),3);
        await speed.press('End');
        assert.equal(await speed.getAttribute('aria-valuenow'),'100');
        await page.waitForFunction(()=>document.querySelector('[data-lvl=fast] b').textContent.startsWith('-'));
        await page.locator('#preset').selectOption('fretless');
        assert.equal(await speed.getAttribute('aria-valuenow'),'50');
        assert.equal(await page.locator('[data-band=b3] span').textContent(),'420 Hz');
        await page.locator('#preset').selectOption('tilt');
        assert(await page.locator('[aria-label="shape Tilt"][aria-pressed=true]').isVisible());
        const note=page.locator('.ld-band[aria-pressed=true] small');
        assert.equal(await note.textContent(),'D3');
        const node=await page.locator('.ld-node[aria-pressed=true]').boundingBox();
        const x=node.x+node.width/2,y=node.y+node.height/2;
        await page.mouse.move(x,y);
        await page.mouse.down();
        await page.waitForFunction(()=>document.querySelector('canvas').getAttribute('aria-description')?.includes('D3 -22 ct'));
        // Move almost an octave. The button and the tooltip must change
        // together even while dragging across another band's frequency.
        const graph=await page.locator('canvas').boundingBox();
        await page.mouse.move(x+72*graph.width/896,y-12,{steps:6});
        await page.waitForFunction(()=>document.querySelector('canvas').getAttribute('aria-description')?.includes('C♯4 '));
        assert.equal(await note.textContent(),'C♯4');
        assert((await page.locator('canvas').getAttribute('aria-description')).includes(await note.getAttribute('title')));
        await page.mouse.up();
        console.log('PASS Tilt demo, band note and cents while dragging across octaves');
        await page.locator('#preset').selectOption('five');
        await checkDemoPreset();
        await page.locator('.ld-power').click();
        assert.equal(await page.locator('.ld-led.off').count(),1);
        await page.locator('.ld-power').click();
        assert.equal(await page.locator('.ld-led.on').count(),1);
        await page.locator('[aria-label="dyn Boost"]').click();
        assert.equal(await page.locator('#preset').inputValue(),'custom');
        await play.click();
        await page.locator('#file').setInputFiles('preview/bass.wav');
        await page.waitForFunction(()=>document.querySelector('#sound').textContent==='bass.wav');
        await play.click();
        await page.waitForFunction(()=>document.querySelector('.ld-peak strong').textContent.startsWith('-'));
        await play.click();
        await page.setViewportSize({width:665,height:720});
        await page.waitForFunction(()=>document.querySelector('.ld-face').getBoundingClientRect().right<=665);
        const r=await page.locator('.ld-face').boundingBox();
        assert(r.width>615&&r.x+r.width<=665);
        assert.equal(await page.locator('#error').textContent(),'');
        assert.deepEqual(errors,[]);
        console.log('PASS offline AudioWorklet, stereo bass, meters, bypass, presets, own file, reduced width and no network');
    }finally{await browser.close();}
    const html=fs.readFileSync('dist/Luode-EQ-0.9.1.html','utf8');
    const mod=new WebAssembly.Module(Buffer.from(html.match(/compile\(bytes\('([a-zA-Z0-9+/=]+)'\)/)[1],'base64'));
    const api=new WebAssembly.Instance(mod).exports;api._initialize();
    const N=schema.keys.length,io=new Float32Array(api.memory.buffer,api.luode_init(),N+256);
    for(const auto of [0,1]) {
    api.luode_init();
    const settings={...schema.presets.space[1],b3_auto:auto,b5_auto:auto,b3_sensitivity:78,b3_speed:85,b5_speed:25};
    const controls=schema.inputs.map(p=>settings[p.symbol]??p.default);
    schema.inputs.forEach((p,i)=>{io[schema.keys.indexOf(p.symbol)]=controls[i];});
    const raw=new Float32Array(2*32768);
    for(let i=0;i<raw.length;i++)raw[i]=.25*Math.sin(i*i*.005);
    const blob=Buffer.concat([Buffer.from(Float32Array.from(controls).buffer),Buffer.from(raw.buffer)]);
    const native=execFileSync('build/host',['build/native/LuodeEQ.lv2/luode.so','render'],{input:blob});
    const out=new Float32Array(native.buffer,native.byteOffset,raw.length);
    let worst=0;
    for(let i=0;i<raw.length;i+=256) {
        for(let j=0;j<256;j++)io[N+j%2*128+(j>>1)]=raw[i+j];
        api.luode_run(128);
        for(let j=0;j<256;j++)worst=Math.max(worst,Math.abs(out[i+j]-io[N+j%2*128+(j>>1)]));
    }
    assert(worst<.000001);
    console.log('PASS WebAssembly / LV2',auto?'Auto':'Manual','Mid/Side stereo sweep max difference',worst);
    }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
