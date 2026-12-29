// Adapted for Aallokko Dynamics Shaper, 2026-12-25. GPL-2.0-or-later. See CREDITS.md.
// SPDX-License-Identifier: GPL-2.0-or-later
// A single state layout is used for idle previews and the AudioWorklet.
function makeProcessor(module){
    const api=new WebAssembly.Instance(module).exports;
    api._initialize();
    const p=api.init(),mem=api.memory.buffer;
    const block=addr=>new Float32Array(mem,p+4*addr,128);
    const controls=new Float32Array(mem,p,api.control_count());
    const frame=new Float32Array(mem,api.meters(),523);
    const l=block(controls.length),r=block(controls.length+128);
    return {api,frame,l,r,apply(x){controls.set(x);api.configure();}};
}
@@live@@
let generation=0;
const bufferFrom=str=>Uint8Array.from(atob(str),ch=>ch.charCodeAt(0)).buffer;
const simd=bufferFrom('@@wasm@@');
const module=new WebAssembly.Module(WebAssembly.validate(simd)?simd:bufferFrom('@@fallback@@'));
const offline=makeProcessor(module);
let ctxAudio,monitor,worklet,track,started,channels,previewTimer,busy=false;
let visible=true;
const listen=$('.listen'),progress=$('.timeline i'),file=$('.audiofile');
const volume=$('.monitor input');
let guardOn=true,guardTimer;
const guardControl=createGuard(()=>{
    guardOn=!guardOn;
    clearTimeout(guardTimer);
    guardControl.set(guardOn);
    if(track)worklet.port.postMessage({guardOn,generation:++generation});
    else preview();
});
guardControl.set(guardOn);
function flashGuard(){
    if(!guardOn)return;
    guardControl.light(true);
    clearTimeout(guardTimer);
    guardTimer=setTimeout(()=>guardControl.light(false),200);
}
function loadBass(){
    const sample=new Int16Array(bufferFrom('@@bass@@'),44);
    channels=[1,-1].map(side=>Float32Array.from(sample,(x,i)=>{
        const delayed=sample[(i+sample.length-816)%sample.length];
        return (.83*x+.23*side*delayed)*Math.min(i/200,(sample.length-i-1)/200,1)/32768;
    }));
}
function config(){
    const a=new Float32Array(offline.api.control_count());
    a.set([bands.length,detector,link,+mono,trim,visible&&!document.hidden?spectrum:0,+bypass]);
    bands.forEach((b,i)=>a.set([edges[i+1],b.threshold,b.ratio,b.attack,b.release,b.knee,b.makeup,b.punch,b.sustain,+b.on,+b.solo,b.id],7+i*12));
    a[151]=audition;a[152]=bands[selected].id;
    bands.forEach((b,i)=>a.set([+b.expand,b.range],153+2*i));
    bands.forEach((b,i)=>{
        a[177+2*i]=b.reference?50:b.sensitivity;
        a[178+2*i]=b.reference?50:b.length;
    });
    return a;
}
function resetMeters(){
    liveIn.fill(-100);liveOut.fill(-100);maxOut.fill(-100);until.fill(0);lastFrame=0;
    meterIn=meterOut=peak=-100;
    for(const b of bands){b.gr=b.shape=0;b.level=-100;}
}
function setLevels(data,ms){
    if(data[3]!==bands.length)return;
    const dt=lastFrame?Math.max(1,ms-lastFrame):1000;
    const decay=Math.exp(-dt/92),meterDecay=Math.exp(-dt/170);
    const meter=(old,target)=>Math.max(target,old-.039*dt);
    meterIn=meter(meterIn,data[0]);meterOut=meter(meterOut,data[1]);
    peak=Math.max(peak,data[522]);
    for(let i=0;i<bands.length;i++){
        const b=bands[i],j=i*3+4;
        b.gr=bypass||compressorIdle(b)?0:expanding(b)?data[j]:Math.max(data[j],b.gr*meterDecay);
        b.shape=bypass?0:data[j+1];
        b.level=meter(b.level,20*Math.log10(Math.max(1e-6,data[j+2])));
    }
    if(spectrum===data[2]&&spectrum&&!bypass){
        for(let i=0;i<241;i++){
            const l=data[i+40],r=data[i+281];
            liveIn[i]=l+Math.max(liveIn[i]-l,0)*decay;
            liveOut[i]=r+Math.max(liveOut[i]-r,0)*decay;
            if(r>=maxOut[i]){maxOut[i]=r;until[i]=ms+650;}
            else if(ms>until[i])maxOut[i]=Math.max(liveOut[i],maxOut[i]-.024*(ms-Math.max(until[i],lastFrame)));
        }
    }
    lastFrame=ms;
}
// The parked display is a processed snapshot of the actual source, never a drawn-in trace.
function preview(){
    clearTimeout(previewTimer);previewTimer=0;
    if(track||!visible||document.hidden||!channels)return;
    const p=offline;
    p.api.init();p.api.set_guard(guardOn);p.apply(config());resetMeters();
    let time=0,limited=false;
    const n=channels[0].length;
    for(let i=0;i<360;i++){
        for(let c=0;c<2;c++){
            const target=c?p.r:p.l;
            let source=channels[c];
            const index=i*128%n;
            if(index+128<=n)target.set(source.subarray(index,index+128));
            else for(let j=0;j<128;j++)target[j]=source[(index+j)%n];
        }
        if(p.api.run(128)){
            if(p.api.guard_hit())limited=true;
            time+=1024/48;setLevels(p.frame,time);p.api.clear_levels();
        }
    }
    if(limited)flashGuard();
    paint();
}
function updateEngine(){
    syncPreset();
    if(track)worklet.port.postMessage(config());
    else if(!previewTimer)previewTimer=setTimeout(preview,40);
}
function checkVisible(){
    if(visible&&!document.hidden)resetMeters();
    updateEngine();
}
document.addEventListener('visibilitychange',checkVisible);
if(window.IntersectionObserver)new IntersectionObserver(items=>{
    // A scroll past the plot and back can arrive in a single batch.
    const yes=items[items.length-1].isIntersecting;
    if(visible===yes)return;
    visible=yes;checkVisible();
}).observe($('.plot'));
async function audioContext(){
    if(!ctxAudio)ctxAudio=new AudioContext({sampleRate:48000,latencyHint:'playback'});
    if(ctxAudio.sampleRate!==48000)throw Error('Select 48 kHz for playback in this browser.');
    await ctxAudio.resume();
}
async function start(){
    await audioContext();
    if(!worklet){
        if(!ctxAudio.audioWorklet)throw Error('Open the local demo in Firefox or Chromium for audio.');
        const contents=makeProcessor.toString()+';'+MonitorWorklet.toString()+";registerProcessor('aallokko-preview',MonitorWorklet)";
        await ctxAudio.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(contents));
        worklet=new AudioWorkletNode(ctxAudio,'aallokko-preview',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{module,cfg:config()}});
        worklet.port.onmessage=({data})=>{
            if(track&&data.guard===generation)flashGuard();
        };
        monitor=ctxAudio.createGain();
        worklet.connect(monitor).connect(protection(ctxAudio)).connect(ctxAudio.destination);
        attachDisplay(worklet);
        worklet.onprocessorerror=()=>{stop();$('.error').textContent='Audio stopped. Reload the preview to resume.';};
    }
    const buffer=playbackBuffer(ctxAudio,channels);
    track=ctxAudio.createBufferSource();track.buffer=buffer;track.loop=true;
    worklet.port.postMessage({reset:++generation,cfg:config(),guardOn});
    track.connect(worklet);started=ctxAudio.currentTime+.012;
    monitor.gain.cancelScheduledValues(started);monitor.gain.setValueAtTime(0,started);
    monitor.gain.linearRampToValueAtTime((+volume.value)**2,started+.014);
    resetMeters();track.start(started);
    listening(true);
}
function listening(on){
    if(on)notifyParent('demo-play');
    const word=on?'Stop':'Play';
    listen.querySelector('span').textContent=word;
    listen.setAttribute('aria-label',word+' audio');
    listen.querySelector('path').setAttribute('d',on?'M3 3H13V13H3Z':'M4 2.5L13 8L4 13.5Z');
    $('.play-big').textContent=on?'■  Stop':'▶  Play';
}
async function stop(redraw=true){
    if(!track)return;
    const now=ctxAudio.currentTime,old=track,level=monitor.gain;
    if(level.cancelAndHoldAtTime)level.cancelAndHoldAtTime(now);
    else {level.cancelScheduledValues(now);level.setValueAtTime(level.value,now);}
    level.linearRampToValueAtTime(0,now+.012);
    const ended=new Promise(resolve=>{old.onended=resolve;});
    old.stop(now+.016);track=null;
    progress.style.transform='scaleX(0)';listening(false);
    await ended;old.disconnect();
    if(redraw&&!track)preview();
}
volume.oninput=()=>{if(monitor)monitor.gain.setTargetAtTime((+volume.value)**2,ctxAudio.currentTime,.01);};
async function request(fn){
    if(busy)return;
    busy=listen.disabled=demo.disabled=$('.file').disabled=true;
    $('.error').textContent='';
    try{await fn();}catch(e){$('.error').textContent=e.message;}
    finally{busy=listen.disabled=demo.disabled=$('.file').disabled=false;if(ctxAudio&&!track)ctxAudio.suspend();}
}
listen.onclick=()=>request(track?stop:start);
$('.play-big').onclick=()=>listen.click();
$('.file').onclick=()=>file.click();
file.onchange=()=>{
    if(!file.files[0])return;
    const src=file.files[0];file.value='';
    request(async()=>{
        await stop(false);await audioContext();
        const buf=await ctxAudio.decodeAudioData(await src.arrayBuffer());
        channels=[buf.getChannelData(0),buf.getChannelData(buf.numberOfChannels>1?1:0)];
        demo.options[2].textContent=src.name;demo.selectedIndex=lastDemo=2;preview();
    });
};
window.addEventListener('pagehide',()=>stop(false));
const demo=$('.demo');
// The catalog supplies extra sources. The standalone player stays offline.
const recordings=window.demoRecordings?.addTo(demo,['groove','stereo']);
let groove,lastDemo=0;
async function switchDemo(){
    const playing=!!track;
    await stop(false);
    if(recordings?.has(demo.value)){
        try{
            const decoder=new OfflineAudioContext(2,128,48000);
            const buf=await window.demoRecordings.decode(decoder,recordings.get(demo.value));
            channels=[buf.getChannelData(0),buf.getChannelData(buf.numberOfChannels>1?1:0)];
        }catch(e){
            demo.selectedIndex=lastDemo;
            preview();
            throw e;
        }
    }else if(demo.selectedIndex===1)loadBass();
    else {
        try {
            if(!groove){
                const decoder=new OfflineAudioContext(2,128,48000);
                const buffer=await decoder.decodeAudioData(bufferFrom('@@groove@@'));
                groove=[buffer.getChannelData(0),buffer.getChannelData(1)];
            }
            channels=groove;
        }catch(e){
            demo.selectedIndex=1;loadBass();
            $('.error').textContent='MP3 unavailable. Using the stereo bass sample.';
        }
    }
    lastDemo=demo.selectedIndex;
    preview();
    if(playing)await start();
}
demo.onchange=()=>request(switchDemo);
request(switchDemo);

const patches=@@presets@@,presetMenu=$('.preset');
let chosen=0;
function syncPreset(){
    const p=patches[chosen];
    const matches=trim===p.trim&&!mono&&detector===1&&link===1&&
        bands.length===p.bands.length&&p.cuts.every((f,i)=>f===edges[i+1])&&
        bands.every((b,i)=>b.on&&!b.solo&&!b.expand&&b.range===60&&
            Object.keys(p.bands[i]).every(k=>b[k]===p.bands[i][k]));
    const index=matches?chosen:patches.length;
    if(presetMenu.selectedIndex!==index)presetMenu.selectedIndex=index;
}
function preset(k){
    if(!patches[k])return;
    chosen=k;
    const patch=patches[k];
    edges=[20,...patch.cuts,20000];
    bands=patch.bands.map((opts,j)=>newBand(j+1,opts));
    selected=Math.floor(bands.length/2);
    trim=patch.trim;mono=false;detector=1;link=1;bypass=false;audition=0;
    resetMeters();refresh();updateEngine();
}
$('.power').onclick=()=>{bypass=!bypass;resetMeters();change();};
$('.peak').onclick=()=>{peak=-100;maxOut.fill(-100);until.fill(0);schedule();};
presetMenu.onchange=e=>preset(e.target.selectedIndex);

const viewport=document.documentElement;
function notifyParent(type,extra={}){
    if(window.parent!==window&&location.origin!=='null')
        window.parent.postMessage({type,id:'aallokko',...extra},location.origin);
}
function toggleView(open){notifyParent('demo-expand',{open});}
if(window.parent!==window){
    viewport.classList.add('embedded');
    new ResizeObserver(()=>{
        if(!expanded)notifyParent('demo-fit',{height:Math.ceil(document.body.getBoundingClientRect().height)});
    }).observe(document.body);
    window.addEventListener('message',e=>{
        if(e.source===window.parent&&e.origin===location.origin&&e.data?.type==='demo-stop'&&track)stop();
    });
}
document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&expanded){e.preventDefault();expand(false);}
    if(e.key===' '&&e.target===document.body){e.preventDefault();listen.click();}
});
window.addEventListener('resize',fit);
