// SPDX-License-Identifier: GPL-2.0-or-later
// MOD sends a single start event, followed by independent input and meter updates.
const params=@@params@@,cache=Object.create(null),settings=Object.create(null);
for(const [k,s] of Object.entries(params))cache[k]=s[2];
const names=[...keys.filter(k=>k!=='trim'),'on','solo','expand','range'];
const viewport=add('dialog',root,'aallokko-view');
let visible=false,queued=false,timer,initial=true,guardControl;
function toggleView(value){
    if(value){
        viewport.append(stage);
        viewport.showModal();
    }else{
        viewport.before(stage);
        viewport.close();
    }
}
viewport.oncancel=e=>{e.preventDefault();expand(false);};
new ResizeObserver(()=>{if(viewport.open)fit();}).observe(viewport);
for(const name of ['mousedown','touchstart','dblclick','keydown']){
    face.addEventListener(name,e=>{
        if(expanded||e.target.closest('button,input,select,.plot,.dial'))e.stopPropagation();
    });
}
function requestFrame(){
    clearTimeout(timer);
    if(!visible||!spectrum||bypass||document.hidden||!root.isConnected||!funcs.patch_get)return;
    if(scope.getClientRects().length&&getComputedStyle(scope).visibility==='visible'){
        try{funcs.patch_get(frameUri);}catch(e){/* disconnected */}
    }
    timer=setTimeout(requestFrame,900);
}
function clearTrace(){
    lastFrame=0;liveIn.fill(-100);liveOut.fill(-100);maxOut.fill(-100);until.fill(0);
}
function visibility(){
    if(!visible||document.hidden)clearTrace();
    requestFrame();schedule();
}
const observe=new IntersectionObserver(entries=>{
    const last=entries[entries.length-1];
    visible=!!(last.isIntersecting&&last.intersectionRatio>0&&root.isConnected);
    if(visible)document.addEventListener('visibilitychange',visibility);
    else document.removeEventListener('visibilitychange',visibility);
    visibility();
});
state.frame=data=>{
    if(!visible||document.hidden||!spectrum||bypass||!Array.isArray(data)||
       data.length!==2+2*pointCount||data[0]!==1||data[1]!==spectrum||!data.every(Number.isFinite))return;
    const ms=performance.now(),decay=lastFrame?Math.exp(-(ms-lastFrame)/92):0;
    for(let i=0;i<pointCount;i++){
        const a=spectrum&1?clamp(data[2+i],-100,24):-100;
        const b=spectrum&2?clamp(data[2+i+(spectrum===3?pointCount:0)],-100,24):-100;
        liveIn[i]=a+Math.max(liveIn[i]-a,0)*decay;
        liveOut[i]=b+Math.max(liveOut[i]-b,0)*decay;
        if(b>=maxOut[i]){maxOut[i]=b;until[i]=ms+650;}
        else if(ms>until[i])maxOut[i]=Math.max(liveOut[i],maxOut[i]-.024*(ms-Math.max(until[i],lastFrame)));
    }
    lastFrame=ms;schedule();
};
function metersFromHost(){
    meterIn=bypass?-100:cache.in_meter;meterOut=bypass?-100:cache.out_meter;peak=bypass?-100:cache.peak;
    if(guardControl)guardControl.light(!bypass&&!!cache.guard_active);
    for(const b of bands){
        b.gr=bypass?0:cache['gr'+b.id];b.shape=bypass?0:cache['shape'+b.id];b.level=bypass?-100:cache['level'+b.id];
    }
}
function restore(){
    queued=false;
    const prev=bands[selected]?.id,positions=[];
    for(let i=1;i<=12;i++)if(cache['b'+i+'_position'])positions.push(i);
    positions.sort((i,j)=>cache['b'+i+'_position']-cache['b'+j+'_position']||i-j);
    if(!positions.length)positions.push(1);
    const rebuild=positions.length!==bands.length||positions.some((id,j)=>bands[j].id!==id);
    if(rebuild)bands=positions.map(id=>newBand(id));
    edges=[20];
    bands.forEach((b,j)=>{
        const slot='b'+b.id+'_';
        for(const k of names)b[k]=cache[slot+k];
        b.on=!!b.on;b.solo=!!b.solo;
        if(j+1<bands.length)
            edges.push(clamp(cache[slot+'end'],edges[j]*minimum,14000/Math.pow(minimum,bands.length-2-j)));
    });
    edges.push(20000);
    selected=initial?Math.floor(bands.length/2):Math.max(0,positions.indexOf(prev));
    const oldCue=audition;
    audition=cache.monitor_mode;
    if(bandCue()){
        const index=positions.indexOf(cache.monitor_slot);
        if(index>=0)selected=index;else audition=0;
    }
    if(oldCue!==audition||(bandCue()&&bands[selected].id!==prev))clearTrace();
    initial=false;
    detector=cache.detector;link=cache.link;mono=!!cache.mono;trim=cache.trim;
    const old=bypass;
    bypass=!!cache[':bypass']||!cache.enabled;
    if(spectrum!==cache.spectrum||bypass!==old){
        spectrum=cache.spectrum;clearTrace();queueMicrotask(requestFrame);
    }
    if(guardControl)guardControl.set(!!cache.guard);
    metersFromHost();
    if(rebuild)refresh();else{updateRanges();updateSelection();showIndex(selected);schedule();}
}
function enqueue(){
    if(!queued){queued=true;queueMicrotask(restore);}
}
function control(k,x){
    const p=params[k];
    if(!p)return x;
    x=clamp(x,p[0],p[1]);return p[3]?Math.round(x):+x.toFixed(5);
}
state.update=(k,x)=>{
    if(!Number.isFinite(x)||(!params[k]&&k!==':bypass'))return;
    x=control(k,x);
    if(cache[k]===x)return;
    cache[k]=x;
    if(params[k]?.[4]){metersFromHost();if(visible)schedule();}
    else if(k!=='reset_peak')enqueue();
};
function canWrite(k){
    if(!event.settings?.find)return true;
    if(!settings[k]?.length)settings[k]=event.settings.find('[mod-role=input-control-port][mod-port-symbol="'+k+'"]');
    return !settings[k].length||settings[k].data('enabled')!==false;
}
function write(k,x){
    cache[k]=x;
    funcs.set_port_value(k,x);
}
function updateEngine(){
    // Commit the parameters before activating new slots. Never overwrite an
    // external mapping or the hidden crossover of the last slot.
    const delta={detector,link,mono:+mono,trim,spectrum};
    bands.forEach((b,j)=>{
        const slot='b'+b.id+'_';
        for(const k of names)delta[slot+k]=+b[k];
        if(j+1<bands.length)delta[slot+'end']=edges[j+1];
    });
    for(let id=1;id<=12;id++)delta['b'+id+'_position']=bands.findIndex(b=>b.id===id)+1;
    if(bandCue())delta.monitor_slot=bands[selected].id;
    delta.monitor_mode=audition;
    const changed=Object.entries(delta).filter(([k,x])=>Math.abs(cache[k]-x)>1e-6);
    if(changed.some(([k])=>!canWrite(k))){enqueue();return;}
    const sourceChanged=spectrum!==cache.spectrum;
    for(const [k,x] of changed)write(k,control(k,x));
    if(sourceChanged)queueMicrotask(requestFrame);
}
$('.peak').onclick=()=>{
    if(!canWrite('reset_peak'))return;
    peak=-100;maxOut.fill(-100);until.fill(0);schedule();
    write('reset_peak',1);
    setTimeout(()=>{if(root.isConnected)write('reset_peak',0);},75);
};
function connect(){
    for(const p of event.ports)if(Number.isFinite(p.value))cache[p.symbol]=control(p.symbol,p.value);
    if(params.guard&&event.ports.some(p=>p.symbol==='guard')){
        guardControl=createGuard(()=>{
            if(!canWrite('guard'))return;
            write('guard',cache.guard?0:1);
            guardControl.set(!!cache.guard);
            schedule();
        });
    }
    restore();fit();observe.observe(scope);
}
