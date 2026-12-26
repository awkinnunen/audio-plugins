function(event,funcs){
'use strict';
const state=event.data, frameUri='urn:plugarikehitys:aallokko-dynamics-shaper#spectrumFrame';
if(event.type==='change'){
    if(event.uri===frameUri)state.frame?.(event.value);
    else if(event.symbol)state.update?.(event.symbol,event.value);
    return;
}
if(event.type!=='start')return;
const root=event.icon.find('.zm-stage')[0].parentNode;
const centers=[20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000];
const $=q=>root.querySelector(q),all=q=>Array.from(root.querySelectorAll(q));
const face=$('.zm-face'),stage=$('.zm-stage'),plot=$('.plot'),scope=$('.scope'),ctx=scope.getContext('2d');
const rail=$('.rail'),slider=$('.slide'),markers=$('.markers');
function add(tag,base,cls,txt){
    const node=document.createElement(tag);node.className=cls||'';if(txt!=null)node.textContent=txt;
    base.append(node);return node;
}
const press=(b,yes)=>b.setAttribute('aria-pressed',String(!!yes));
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const signed=(x,d=1)=>(Math.abs(x)<.5*10**(-d)?'':x<0?'−':'+')+Math.abs(x).toFixed(d);
const hz=f=>f>=1000?Number((f/1000).toFixed(2))+' kHz':Math.round(f*10)/10+' Hz';
const range=(a,b)=>a>=1000?Number((a/1e3).toFixed(2))+' – '+hz(b):b<1000?Math.round(a*10)/10+' – '+hz(b):hz(a)+' – '+hz(b);
const colors=['#ff9084','#84e6ae','#82b8ff','#ffd47d','#bf9cff','#62dfed','#ffa3d6','#cedf85','#ffac6e','#a6afff','#6adac1','#f78497'];
const flat=n=>new Float32Array(n).fill(-100);
const pointCount=centers.length;
const liveIn=flat(pointCount),liveOut=flat(pointCount),maxOut=flat(pointCount),until=new Float64Array(pointCount);
let peak=-100,meterIn=-100,meterOut=-100,lastFrame=0;
let bands=[],edges=[],selected=1,spectrum=3,detector=1,link=1,mono=false,trim=0,bypass=false;
let pending=false,hover=-1,moving=false,expanded=false,compact=false,pageSize=5;
// SPDX-License-Identifier: GPL-2.0-or-later
// One monitor destination at a time. Modes 1–3 follow the selected slot.
let audition=0;
const bandCue=()=>audition>=1&&audition<=3;
const monitorNames=['Mix','Band','Transient','Sustain','All transients','All sustain','Delta'];
function cueButton(parent,mode,text,index=-1){
    const button=add('button',parent,'phones');
    button.type='button';button.dataset.cue=mode;
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16v-3.8a9 9 0 0 1 18 0V16"/><path d="M3 16a3 3 0 0 1 3-3h1.7v8H6a3 3 0 0 1-3-3zM21 16a3 3 0 0 0-3-3h-1.7v8H18a3 3 0 0 0 3-3z"/></svg>';
    if(text)add('span',button,'',text);
    if(index>=0){
        button.dataset.index=index;
        button.style.setProperty('--tone',bands[index].color);
    }
    button.onclick=e=>{
        e.stopPropagation();
        const off=audition===mode&&(index<0||selected===index);
        if(index>=0){selected=index;showIndex(index);}
        audition=off?0:mode;
        clearDisplay();change();
    };
    button.ondblclick=e=>e.stopPropagation();
    return button;
}
function clearDisplay(){
    liveIn.fill(-100);liveOut.fill(-100);maxOut.fill(-100);until.fill(0);lastFrame=0;
}
function updatePhones(){
    for(const button of all('.phones')){
        const k=+button.dataset.cue, i=k===1?+button.dataset.index:selected;
        const name=k<=3?'Band '+(i+1)+(k===1?'':' '+monitorNames[k].toLowerCase()):monitorNames[k];
        const on=audition===k&&(k!==1||selected===i);
        press(button,on);
        button.disabled=bypass;
        button.setAttribute('aria-label','Monitor '+name);
        button.title=on?'Return to mix':k===6?'Delta · Output minus input':'Listen to '+name;
    }
}
const globalCues=$('.all-cues');
cueButton(globalCues,4,'Transients');
cueButton(globalCues,5,'Sustain');
cueButton(globalCues,6,'Δ');
face.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!expanded&&audition&&!e.defaultPrevented&&e.target.type!=='text'){
        e.stopPropagation();e.preventDefault();audition=0;clearDisplay();change();
    }
});
// With narrow, adjacent bands, stagger the icons vertically to keep each
// button reachable. Reserve the strip above the 0 dB threshold nodes.
function placePhones(){
    let last=-100,stacked=false,tight=false;
    for(let i=0;i<bands.length;i++){
        const a=X(edges[i]),b=X(edges[i+1]);
        const button=bands[i].phones;
        const narrow=b-a<34;
        if(b-a<94)tight=true;
        const center=narrow?(a+b)*.5:b-18;
        const lower=center-last<23;
        if(lower){stacked=true;}else last=center;
        button.style.left=center+'px';button.style.top=(lower?56:33)+'px';
        button.classList.toggle('small',narrow);
    }
    top=stacked?93:tight?70:37;
}

const spec={
    threshold:['Threshold',-60,0,-24,'dB',.1],ratio:['Ratio',.05,20,1,':1',.1,true],
    attack:['Attack',.1,100,10,'ms',.1,true],release:['Release',1,500,80,'ms',1,true],
    knee:['Knee',0,8,0,'dB',.1],makeup:['Makeup',-30,30,0,'dB',.1],
    punch:['Punch',-12,12,0,'dB',.1],sustain:['Sustain',-12,12,0,'dB',.1],
    trim:['Trim',-12,12,0,'dB',.1]
};
// The optional browser panel expresses amounts as signed percentages. Keep
// full-precision dB in each band so loading a preset never rounds its gain.
const tuning=$('.tuning'),percentGain=root.hasAttribute('data-percent-gain');
if(percentGain){
    spec.punch=['Punch',-100,100,0,'%',.1];
    spec.sustain=['Sustain',-100,100,0,'%',.1];
}
spec.sensitivity=['Sensitivity',0,100,50,'%',1];
spec.length=['Length',0,100,50,'%',1];
const compare=$('.reference');
if(compare)compare.onclick=()=>{
    const b=bands[selected];
    b.reference=!b.reference;
    change();
};
function syncReference(){
    if(!compare)return;
    const active=!!bands[selected].reference;
    press($('.reference'),active);
    tuning.classList.toggle('comparing',active);
    $('.reference').title=active?'Restore your Sensitivity and Length':'Compare this band with both controls at 50%';
}
const keys=Object.keys(spec);
function newBand(id,opts={}){
    return {id,color:colors[id-1],on:true,solo:false,threshold:-24,ratio:1,expand:0,range:60,attack:10,release:80,knee:0,makeup:0,punch:0,sustain:0,sensitivity:50,length:50,reference:false,gr:0,level:-100,shape:0,...opts};
}
function choose(index){
    const switched=selected!==index&&bandCue();
    selected=index;
    if(switched){clearDisplay();updateEngine();}
    updateSelection();showIndex(index);schedule();
}
function change(){
    updateSelection();updateEngine();schedule();
}
const minimum=1.27;
function canSplit(i){
    const a=edges[i],b=edges[i+1];
    return bands.length<12&&b/a>=minimum*minimum&&a*minimum<=14000;
}
function widest(){
    let best=-1,size=-1;
    bands.forEach((b,i)=>{const span=edges[i+1]/edges[i];if(canSplit(i)&&span>size){best=i;size=span;}});
    return best;
}
function split(index,frequency){
    if(index<0||!canSplit(index))return;
    const a=edges[index],b=edges[index+1],f=clamp(frequency||Math.sqrt(a*b),minimum*a,Math.min(14000,b/minimum));
    const active=bands[index];
    const id=colors.findIndex((_,j)=>!bands.some(b=>b.id===j+1))+1;
    // Keep the original band on the left. The split inherits its controls for immediate editing.
    const extra=newBand(id,{...active,id,color:colors[id-1],level:-100,gr:0,shape:0});
    edges.splice(index+1,0,Math.round(f*10)/10);bands.splice(index+1,0,extra);selected=index+1;
    refresh();updateEngine();
}
function remove(){
    if(bands.length<=1)return;
    bands.splice(selected,1);edges.splice(Math.max(1,selected),1);
    selected=Math.max(0,selected-1);
    refresh();updateEngine();
}
function moveEdge(i,f){
    const min=edges[i-1]*minimum,max=Math.min(14000,edges[i+1]/minimum);
    if(min>max)return;
    edges[i]=clamp(Math.round(f*10)/10,min,max);
    updateRanges();updateEngine();schedule();
}
function resizeRail(){
    const n=bands.length;
    pageSize=Math.min(compact?2:5,n);
    rail.style.setProperty('--slot','calc((100% - '+(pageSize-1)*6+'px) / '+pageSize+')');
    slider.hidden=n<=pageSize;
    slider.max=n-pageSize;
    slider.style.setProperty('--thumb',100*pageSize/n+'%');
    showIndex(selected);
}
const step=()=>rail.children[0]?.offsetWidth+6||1;
function showIndex(index){
    const first=Math.round(rail.scrollLeft/step());
    if(index<first||index>=first+pageSize){
        slider.value=clamp(index<first?index:index-pageSize+1,0,bands.length-pageSize);
        rail.scrollLeft=slider.value*step();
    }
}
slider.oninput=()=>{rail.scrollLeft=slider.value*step();};
rail.onscroll=()=>{slider.value=Math.round(rail.scrollLeft/step());};
rail.addEventListener('wheel',e=>{
    if(slider.hidden||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
    e.preventDefault();slider.value=+slider.value+Math.sign(e.deltaY);slider.oninput();
},{passive:false});
function buildBands(){
    rail.replaceChildren();markers.replaceChildren();
    bands.forEach((b,i)=>{
        const btn=add('button',rail,'band');
        btn.style.setProperty('--ink',b.color);btn.style.setProperty('--wash',b.color+'25');
        add('b',btn,'','Band '+(i+1));add('small',btn);add('span',btn);
        add('u',add('i',btn));
        const node=add('button',markers,'node',i+1);
        node.style.setProperty('--ink',b.color);
        node.title='Threshold · Drag down from 0 dBFS. Double-click to toggle processing.';
        const gain=add('button',markers,'makeup-node');
        gain.style.setProperty('--ink',b.color);
        gain.title='Makeup · Drag up to boost or down to cut. Double-click for 0 dB.';
        btn.title='Slot '+b.id+' · Gain reduction. Select band. Double-click to toggle processing.';
        for(const target of [btn,node]){
            target.onclick=()=>choose(i);
            target.ondblclick=e=>{e.stopPropagation();selected=i;b.on=!b.on;change();};
        }
        gain.onclick=()=>choose(i);
        gain.ondblclick=e=>{e.stopPropagation();choose(i);set('makeup',0);};
        for(const [el,key] of [[node,'threshold'],[gain,'makeup']]){
            el.onpointerdown=e=>dragLevel(e,i,key);
            el.onkeydown=e=>{
                if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
                e.preventDefault();choose(i);
                set(key,e.key==='Home'?spec[key][1]:e.key==='End'?spec[key][2]:
                    b[key]+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?.1:1));
            };
        }
        b.btn=btn;b.node=node;b.gain=gain;b.phones=cueButton(markers,1,'',i);
    });
    for(let i=1;i<edges.length-1;i++){
        const grip=add('button',markers,'xover');
        add('i',grip);grip.title='Drag crossover left or right. Hold Shift to fine-tune.';
        grip.onpointerdown=e=>{
            const x=local(e)[0],base=X(edges[i]);
            drag(grip,e,ev=>moveEdge(i,F(base+(local(ev)[0]-x)*(ev.shiftKey?.2:1))));
        };
        grip.ondblclick=e=>e.stopPropagation();
        grip.onkeydown=e=>{
            if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
                e.preventDefault();moveEdge(i,edges[i]*Math.pow(2,(e.key==='ArrowRight'?1:-1)/(e.shiftKey?120:24)));
            }
        };
        grip.onwheel=e=>{e.preventDefault();moveEdge(i,edges[i]*Math.pow(2,-Math.sign(e.deltaY)/(e.shiftKey?120:24)));};
    }
    resizeRail();updateRanges();
}
function updateRanges(){
    bands.forEach((b,i)=>{
        const label=range(edges[i],edges[i+1]);
        b.btn.querySelector('span').textContent=label;
        b.btn.setAttribute('aria-label','Band '+(i+1)+', '+label);
    });
    all('.xover').forEach((el,i)=>{
        el.firstChild.textContent=hz(edges[i+1]);el.setAttribute('aria-label','Crossover '+(i+1)+', '+hz(edges[i+1]));
    });
    $('.plus').disabled=widest()===-1;
    $('.minus').disabled=bands.length===1;
}
const shaperIdle=b=>(!b.on||b.punch===0&&b.sustain===0)&&!(audition>=2&&audition<=5);
const compressorIdle=b=>!b.on||b.ratio===1;
const expanding=b=>!!b.expand&&b.ratio>1;
const gating=b=>expanding(b)&&b.ratio>=20;
const rangeControl=$('.depth input');
rangeControl.oninput=()=>{
    bands[selected].range=+rangeControl.value;
    syncCompressor();updateEngine();schedule();
};
rangeControl.ondblclick=()=>{rangeControl.value=60;rangeControl.oninput();};
function syncCompressor(){
    const b=bands[selected],idle=compressorIdle(b),exp=expanding(b),gate=gating(b);
    $('.section-mode').textContent=gate?'Gate':exp?'Expander':'Compressor';
    $('.ratio-hint').hidden=exp;$('.depth').hidden=!exp;
    rangeControl.value=b.range;
    $('.depth b').textContent=Math.round(b.range)+' dB';
    $('[data-key=knee] .dial-label').textContent=gate?'Hyst.':'Knee';
    $('[data-key=knee] input').title=gate?'Hysteresis · Distance below threshold to start closing':'Knee · Smooth the transition at threshold';
    face.classList.toggle('compressor-idle',idle);
    face.classList.toggle('band-off',!b.on);
    $('.section-mode').title=!b.on?'Band off · Settings retained':idle?'1:1 · Turn Ratio to enable dynamics. Makeup stays active.':'Gain reduction appears on each band below the spectrum';
    for(const b of bands)b.node.style.setProperty('--ink',compressorIdle(b)?'#a6abb2':b.color);
}
function syncShaper(){
    const idle=shaperIdle(bands[selected]);
    face.classList.toggle('shaper-idle',idle);
    $('.shape-meter').title=!bands[selected].on?'Band off · Transient and sustain monitoring remains available':idle?'Detector idle · Adjust Punch or Sustain, or monitor transients or sustain':
        'Transient gain · Cut to the left, boost to the right. Left channel in Dual Mono.';
}
function updateSelection(){
    const current=bands[selected];
    face.style.setProperty('--tone',current.color);
    updatePhones();
    syncReference();
    syncShaper();
    syncCompressor();
    bands.forEach((b,i)=>{
        for(const node of [b.btn,b.node,b.gain]){
            press(node,i===selected);node.classList.toggle('off',!b.on);
        }
        levelLabels(b,i);
    });
    $('.enable').textContent=current.on?'ON':'OFF';press($('.enable'),current.on);press($('.solo'),current.solo);
    $('.total').textContent=bands.length+' / 12 BANDS';
    for(const k of keys)syncDial(k);
    $('.link').disabled=detector===2;
    $('.link').selectedIndex=link;$('.det').selectedIndex=detector;
    press($('.mono'),mono);press($('.power'),!bypass);face.classList.toggle('byp',bypass);
    all('[data-mode]').forEach(x=>press(x,+x.dataset.mode===spectrum));
}
function refresh(){
    buildBands();updateSelection();schedule();
}
function drag(el,e,fn){
    if(e.button!==0)return;
    e.preventDefault();e.stopPropagation();el.focus({preventScroll:true});
    el.setPointerCapture(e.pointerId);el.classList.add('drag');moving=true;hover=-1;
    el.onpointermove=ev=>{if(ev.pointerId===e.pointerId)fn(ev);};
    el.onlostpointercapture=()=>{el.onpointermove=null;moving=false;el.classList.remove('drag');schedule();};
}
const amount=k=>k==='punch'||k==='sustain';
const timing=k=>k==='sensitivity'||k==='length';
function get(k){
    const b=bands[selected];
    if(k==='ratio'&&b.expand)return 1/b.ratio;
    return k==='trim'?trim:percentGain&&amount(k)?+(b[k]/.24).toFixed(1):b[k];
}
function set(k,val){
    const [,lo,hi,,,step]=spec[k];
    if(k==='ratio'){
        const b=bands[selected];
        val=clamp(val,lo,hi);
        b.ratio=Math.round((val<1?1/val:val)*10)/10;
        b.expand=+(val<1&&b.ratio>1);
    }else val=+clamp(Math.round(val/step)*step,lo,hi).toFixed(2);
    if(k==='ratio')syncCompressor();
    else if(k==='trim')trim=val;
    else if(percentGain&&amount(k)){
        if(get(k)!==val)bands[selected][k]=val*.24;
    }else{
        bands[selected][k]=val;
        if(timing(k)){bands[selected].reference=false;syncReference();}
    }
    if(amount(k))syncShaper();
    if(k==='makeup'||k==='threshold')levelLabels(bands[selected],selected);
    syncDial(k);updateEngine();schedule();
}
const dials={};
function syncDial(k){
    const {knob,input,txt}=dials[k];
    const [label,lo,hi,,unit,,log]=spec[k],v=get(k);
    const pos=(log?Math.log(v/lo)/Math.log(hi/lo):(v-lo)/(hi-lo))*272;
    const zero=k==='ratio'||timing(k)||lo<0&&hi>0?136:0;
    knob.style.setProperty('--angle',(pos-136)+'deg');
    knob.style.setProperty('--start',Math.min(pos,zero)+'deg');
    knob.style.setProperty('--end',Math.max(pos,zero)+'deg');
    const display=unit==='%'?(lo<0?signed(v,Number.isInteger(v)?0:1):+v.toFixed(1))+'%':
        unit==='dB'?signed(v)+' dB':unit===':1'?ratioLabel(v):v+' ms';
    input.value=v;input.setAttribute('aria-valuetext',display);
    input.setAttribute('aria-label',(k==='trim'?'Master ':'Band '+(selected+1)+' ')+label);
    if(document.activeElement!==txt)txt.value=display;
}
function ratioLabel(v){
    if(v===1)return '1:1';
    if(v<=.05)return 'GATE';
    const n=v<1?1/v:v;
    const s=n<1.005?'>1':n.toFixed(n<1.05?2:1);
    return v<1?'1:'+s:s+':1';
}
for(const k of keys){
    const [label,min,max,def,unit,delta,log]=spec[k];
    const box=$(k==='trim'?'.master .knobs':amount(k)?'.trans .knobs':timing(k)?'.tuning .knobs':'.comp .knobs');
    const knob=add('div',box,'dial');knob.dataset.key=k;
    const caption=add('span',knob,'dial-label',label);
    if(k==='punch'||k==='sustain')cueButton(caption,k==='punch'?2:3,'');
    const input=add('input',knob);input.type='range';input.min=min;input.max=max;input.step=delta;
    input.title=label+' · Drag vertically, Shift for fine adjustment, double-click to reset';
    if(k==='trim')input.title='Trim · Output of all bands · Double-click for 0 dB';
    if(k==='makeup')input.title='Makeup · Gain of the selected band · Double-click for 0 dB';
    if(k==='ratio'){
        input.step='any';
        input.title='Left · expand down to Gate. Centre · 1:1. Right · compress. Double-click to reset.';
    }
    if(percentGain&&amount(k))input.title=label+' · ±100% = ±24 dB · Double-click for 0%';
    if(k==='sensitivity')input.title='Higher values detect smaller changes in level · Double-click for 50%';
    if(k==='length')input.title='Short click to longer attack · Relative to band frequency · Double-click for 50%';
    add('i',add('span',knob,'ring'));
    const txt=add('input',knob,'value');
    txt.type='text';txt.inputMode='decimal';txt.setAttribute('aria-label',label+' value');txt.title='Type a value and press Enter';
    if(k==='ratio'){txt.inputMode='text';txt.title='Type 1:2 to expand, 2:1 to compress or Gate';}
    dials[k]={knob,input,txt};
    input.oninput=()=>set(k,+input.value);
    const move=(v,amount)=>set(k,log?v*Math.pow(max/min,amount):v+(max-min)*amount);
    input.onpointerdown=e=>{
        const start=e.clientY,v=get(k);
        drag(input,e,ev=>move(v,(start-ev.clientY)/(ev.shiftKey?1120:175)));
    };
    input.ondblclick=()=>set(k,def);
    input.onkeydown=e=>{
        if(e.key==='Enter'){e.preventDefault();set(k,def);}
        if(k==='ratio'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
            e.preventDefault();set(k,get(k)*(['ArrowUp','ArrowRight'].includes(e.key)?1.1:1/1.1));
        }
    };
    input.onwheel=e=>{
        e.preventDefault();const step=e.shiftKey?delta:Math.max(delta,(log?get(k)*.06:(max-min)/80));
        if(k==='ratio'){
            const v=get(k),up=e.deltaY<0;
            set(k,v<1||v===1&&!up?1/Math.max(1,1/v+(up?-.1:.1)):Math.max(1,v+(up?.1:-.1)));
        }else set(k,get(k)-Math.sign(e.deltaY)*step);
    };
    txt.onfocus=()=>{txt.value=k==='ratio'&&get(k)<1?'1:'+bands[selected].ratio:get(k);txt.select();};
    txt.onkeydown=e=>{
        if(e.key==='Escape'){e.stopPropagation();txt.value=get(k);txt.blur();}
        if(e.key==='Enter'){e.preventDefault();txt.blur();}
    };
    txt.onblur=()=>{
        const raw=txt.value.trim().replace(',','.').replace('−','-');
        let v=Number.parseFloat(raw);
        if(k==='ratio'){
            const parts=raw.split(':');
            v=/^gate$/i.test(raw)?.05:parts.length===2?Number(parts[0])/Number(parts[1]):Number(raw);
        }
        if(Number.isFinite(v)&&(k!=='ratio'||v>0))set(k,v);
        syncDial(k);
    };
}
$('.plus').onclick=()=>split(widest());
$('.minus').onclick=remove;
$('.enable').onclick=()=>{bands[selected].on=!bands[selected].on;change();};
$('.solo').onclick=()=>{bands[selected].solo=!bands[selected].solo;change();};
$('.mono').onclick=()=>{mono=!mono;change();};
$('.det').onchange=e=>{detector=e.target.selectedIndex;change();};
$('.link').onchange=e=>{link=e.target.selectedIndex;change();};
for(const button of all('[data-mode]'))button.onclick=()=>{
    spectrum=+button.dataset.mode;maxOut.fill(-100);liveOut.fill(-100);liveIn.fill(-100);lastFrame=0;change();
};
// Shared by the standalone preview and Guard-capable MOD hosts.
function createGuard(click){
    const button=add('button',$('.zm-top'),'gain-guard');
    button.type='button';
    button.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.2 14 3.5V7c0 3.7-2.8 6.3-6 7.8C4.8 13.3 2 10.7 2 7V3.5Z"/><path d="M5 8h1.6l1-2.5L9 10l.9-2H11"/></svg>';
    const label=add('span',button);
    $('.scope-label').before(button);
    $('.peak').title='Peak before Guard (dBFS) · Click to reset';
    $('.peak').setAttribute('aria-label','Reset peak hold before Guard');
    button.setAttribute('aria-label','Guard · 0 dBFS stereo limiter');
    button.onclick=click;
    let enabled;
    return {
        set(on){
            if(enabled===on)return;
            enabled=on;
            press(button,on);
            label.textContent=on?'Guard 0 dBFS':'Guard off';
            button.title='0 dBFS stereo limiter · 100 ms release · Click to '+(on?'bypass':'enable');
            button.classList.remove('active');
            meterOut=-100;liveOut.fill(-100);maxOut.fill(-100);until.fill(0);
        },
        light(hit){button.classList.toggle('active',enabled&&hit);}
    };
}
// SPDX-License-Identifier: GPL-2.0-or-later
// MOD sends a single start event, followed by independent input and meter updates.
const params={"detector":[0,2,1,1,0],"link":[0,1,1,1,0],"mono":[0,1,0,1,0],"trim":[-12,12,1.5,0,0],"spectrum":[0,3,3,1,0],"enabled":[0,1,1,1,0],"reset_peak":[0,1,0,1,0],"b1_end":[20,14000,160,0,0],"b1_threshold":[-60,0,-22,0,0],"b1_ratio":[1,20,2.5,0,0],"b1_attack":[0.1,100,18,0,0],"b1_release":[1,500,120,0,0],"b1_knee":[0,8,2,0,0],"b1_makeup":[-30,30,2,0,0],"b1_punch":[-12,12,-8.6,0,0],"b1_sustain":[-12,12,3.4,0,0],"b1_on":[0,1,1,1,0],"b1_solo":[0,1,0,1,0],"b1_position":[0,12,1,1,0],"b2_end":[20,14000,1400,0,0],"b2_threshold":[-60,0,-27,0,0],"b2_ratio":[1,20,3,0,0],"b2_attack":[0.1,100,10,0,0],"b2_release":[1,500,80,0,0],"b2_knee":[0,8,2,0,0],"b2_makeup":[-30,30,3.3,0,0],"b2_punch":[-12,12,7.1,0,0],"b2_sustain":[-12,12,-7.7,0,0],"b2_on":[0,1,1,1,0],"b2_solo":[0,1,0,1,0],"b2_position":[0,12,2,1,0],"b3_end":[20,14000,8000,0,0],"b3_threshold":[-60,0,-45.1,0,0],"b3_ratio":[1,20,3.7,0,0],"b3_attack":[0.1,100,4,0,0],"b3_release":[1,500,62,0,0],"b3_knee":[0,8,1.5,0,0],"b3_makeup":[-30,30,8.4,0,0],"b3_punch":[-12,12,5.6,0,0],"b3_sustain":[-12,12,-3.7,0,0],"b3_on":[0,1,1,1,0],"b3_solo":[0,1,0,1,0],"b3_position":[0,12,3,1,0],"b4_end":[20,14000,4000,0,0],"b4_threshold":[-60,0,-24,0,0],"b4_ratio":[1,20,1,0,0],"b4_attack":[0.1,100,10,0,0],"b4_release":[1,500,80,0,0],"b4_knee":[0,8,0,0,0],"b4_makeup":[-30,30,0,0,0],"b4_punch":[-12,12,0,0,0],"b4_sustain":[-12,12,0,0,0],"b4_on":[0,1,1,1,0],"b4_solo":[0,1,0,1,0],"b4_position":[0,12,0,1,0],"b5_end":[20,14000,6200,0,0],"b5_threshold":[-60,0,-24,0,0],"b5_ratio":[1,20,1,0,0],"b5_attack":[0.1,100,10,0,0],"b5_release":[1,500,80,0,0],"b5_knee":[0,8,0,0,0],"b5_makeup":[-30,30,0,0,0],"b5_punch":[-12,12,0,0,0],"b5_sustain":[-12,12,0,0,0],"b5_on":[0,1,1,1,0],"b5_solo":[0,1,0,1,0],"b5_position":[0,12,0,1,0],"b6_end":[20,14000,8500,0,0],"b6_threshold":[-60,0,-24,0,0],"b6_ratio":[1,20,1,0,0],"b6_attack":[0.1,100,10,0,0],"b6_release":[1,500,80,0,0],"b6_knee":[0,8,0,0,0],"b6_makeup":[-30,30,0,0,0],"b6_punch":[-12,12,0,0,0],"b6_sustain":[-12,12,0,0,0],"b6_on":[0,1,1,1,0],"b6_solo":[0,1,0,1,0],"b6_position":[0,12,0,1,0],"b7_end":[20,14000,9400,0,0],"b7_threshold":[-60,0,-24,0,0],"b7_ratio":[1,20,1,0,0],"b7_attack":[0.1,100,10,0,0],"b7_release":[1,500,80,0,0],"b7_knee":[0,8,0,0,0],"b7_makeup":[-30,30,0,0,0],"b7_punch":[-12,12,0,0,0],"b7_sustain":[-12,12,0,0,0],"b7_on":[0,1,1,1,0],"b7_solo":[0,1,0,1,0],"b7_position":[0,12,0,1,0],"b8_end":[20,14000,10000,0,0],"b8_threshold":[-60,0,-24,0,0],"b8_ratio":[1,20,1,0,0],"b8_attack":[0.1,100,10,0,0],"b8_release":[1,500,80,0,0],"b8_knee":[0,8,0,0,0],"b8_makeup":[-30,30,0,0,0],"b8_punch":[-12,12,0,0,0],"b8_sustain":[-12,12,0,0,0],"b8_on":[0,1,1,1,0],"b8_solo":[0,1,0,1,0],"b8_position":[0,12,0,1,0],"b9_end":[20,14000,11000,0,0],"b9_threshold":[-60,0,-24,0,0],"b9_ratio":[1,20,1,0,0],"b9_attack":[0.1,100,10,0,0],"b9_release":[1,500,80,0,0],"b9_knee":[0,8,0,0,0],"b9_makeup":[-30,30,0,0,0],"b9_punch":[-12,12,0,0,0],"b9_sustain":[-12,12,0,0,0],"b9_on":[0,1,1,1,0],"b9_solo":[0,1,0,1,0],"b9_position":[0,12,0,1,0],"b10_end":[20,14000,12000,0,0],"b10_threshold":[-60,0,-24,0,0],"b10_ratio":[1,20,1,0,0],"b10_attack":[0.1,100,10,0,0],"b10_release":[1,500,80,0,0],"b10_knee":[0,8,0,0,0],"b10_makeup":[-30,30,0,0,0],"b10_punch":[-12,12,0,0,0],"b10_sustain":[-12,12,0,0,0],"b10_on":[0,1,1,1,0],"b10_solo":[0,1,0,1,0],"b10_position":[0,12,0,1,0],"b11_end":[20,14000,13000,0,0],"b11_threshold":[-60,0,-24,0,0],"b11_ratio":[1,20,1,0,0],"b11_attack":[0.1,100,10,0,0],"b11_release":[1,500,80,0,0],"b11_knee":[0,8,0,0,0],"b11_makeup":[-30,30,0,0,0],"b11_punch":[-12,12,0,0,0],"b11_sustain":[-12,12,0,0,0],"b11_on":[0,1,1,1,0],"b11_solo":[0,1,0,1,0],"b11_position":[0,12,0,1,0],"b12_end":[20,14000,14000,0,0],"b12_threshold":[-60,0,-24,0,0],"b12_ratio":[1,20,1,0,0],"b12_attack":[0.1,100,10,0,0],"b12_release":[1,500,80,0,0],"b12_knee":[0,8,0,0,0],"b12_makeup":[-30,30,0,0,0],"b12_punch":[-12,12,0,0,0],"b12_sustain":[-12,12,0,0,0],"b12_on":[0,1,1,1,0],"b12_solo":[0,1,0,1,0],"b12_position":[0,12,0,1,0],"monitor_slot":[1,12,2,1,0],"monitor_mode":[0,6,0,1,0],"b1_expand":[0,1,0,1,0],"b1_range":[0,80,60,0,0],"b2_expand":[0,1,0,1,0],"b2_range":[0,80,60,0,0],"b3_expand":[0,1,0,1,0],"b3_range":[0,80,60,0,0],"b4_expand":[0,1,0,1,0],"b4_range":[0,80,60,0,0],"b5_expand":[0,1,0,1,0],"b5_range":[0,80,60,0,0],"b6_expand":[0,1,0,1,0],"b6_range":[0,80,60,0,0],"b7_expand":[0,1,0,1,0],"b7_range":[0,80,60,0,0],"b8_expand":[0,1,0,1,0],"b8_range":[0,80,60,0,0],"b9_expand":[0,1,0,1,0],"b9_range":[0,80,60,0,0],"b10_expand":[0,1,0,1,0],"b10_range":[0,80,60,0,0],"b11_expand":[0,1,0,1,0],"b11_range":[0,80,60,0,0],"b12_expand":[0,1,0,1,0],"b12_range":[0,80,60,0,0],"b1_sensitivity":[0,100,60,0,0],"b1_length":[0,100,35,0,0],"b2_sensitivity":[0,100,71,0,0],"b2_length":[0,100,79,0,0],"b3_sensitivity":[0,100,38,0,0],"b3_length":[0,100,76,0,0],"b4_sensitivity":[0,100,50,0,0],"b4_length":[0,100,50,0,0],"b5_sensitivity":[0,100,50,0,0],"b5_length":[0,100,50,0,0],"b6_sensitivity":[0,100,50,0,0],"b6_length":[0,100,50,0,0],"b7_sensitivity":[0,100,50,0,0],"b7_length":[0,100,50,0,0],"b8_sensitivity":[0,100,50,0,0],"b8_length":[0,100,50,0,0],"b9_sensitivity":[0,100,50,0,0],"b9_length":[0,100,50,0,0],"b10_sensitivity":[0,100,50,0,0],"b10_length":[0,100,50,0,0],"b11_sensitivity":[0,100,50,0,0],"b11_length":[0,100,50,0,0],"b12_sensitivity":[0,100,50,0,0],"b12_length":[0,100,50,0,0],"guard":[0,1,1,1,0],"in_meter":[-100,72,-100,0,1],"out_meter":[-100,72,-100,0,1],"peak":[-100,72,-100,0,1],"gr1":[0,96,0,0,1],"shape1":[-24,24,0,0,1],"level1":[-100,72,-100,0,1],"gr2":[0,96,0,0,1],"shape2":[-24,24,0,0,1],"level2":[-100,72,-100,0,1],"gr3":[0,96,0,0,1],"shape3":[-24,24,0,0,1],"level3":[-100,72,-100,0,1],"gr4":[0,96,0,0,1],"shape4":[-24,24,0,0,1],"level4":[-100,72,-100,0,1],"gr5":[0,96,0,0,1],"shape5":[-24,24,0,0,1],"level5":[-100,72,-100,0,1],"gr6":[0,96,0,0,1],"shape6":[-24,24,0,0,1],"level6":[-100,72,-100,0,1],"gr7":[0,96,0,0,1],"shape7":[-24,24,0,0,1],"level7":[-100,72,-100,0,1],"gr8":[0,96,0,0,1],"shape8":[-24,24,0,0,1],"level8":[-100,72,-100,0,1],"gr9":[0,96,0,0,1],"shape9":[-24,24,0,0,1],"level9":[-100,72,-100,0,1],"gr10":[0,96,0,0,1],"shape10":[-24,24,0,0,1],"level10":[-100,72,-100,0,1],"gr11":[0,96,0,0,1],"shape11":[-24,24,0,0,1],"level11":[-100,72,-100,0,1],"gr12":[0,96,0,0,1],"shape12":[-24,24,0,0,1],"level12":[-100,72,-100,0,1],"guard_active":[0,1,0,1,1]},cache=Object.create(null),settings=Object.create(null);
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

// Adapted for Aallokko Dynamics Shaper, 2026-12-25. GPL-2.0-or-later. See CREDITS.md.
// The interpolation and meter rendering routines below are from Luode EQ 0.9.1.
const v={};
const inputColor='#a4bbff',outputColor='#ff9975',peakColor='#ffd0af';
function pathFor(x,y){
        const n=x.length, slope=new Float64Array(n);
        let a=0;
        for(let i=0;i<n-1;i++){
            const h=x[i+1]-x[i],b=(y[i+1]-y[i])/h;
            if(!i)slope[i]=b;
            else if(a*b>0){
                const k=x[i]-x[i-1];
                slope[i]=3*(h+k)/((2*h+k)/a+(h+2*k)/b);
            }
            a=b;
        }
        slope[n-1]=a;
        const path=new Path2D();
        path.moveTo(x[0],y[0]);
        for(let i=1;i<n;i++){
            const d=(x[i]-x[i-1])/3;
            path.bezierCurveTo(x[i-1]+d,y[i-1]+d*slope[i-1],x[i]-d,y[i]-d*slope[i],x[i],y[i]);
        }
        return path;
    }
    function meters(sy,tall){
        ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font='10px "DejaVu Sans",sans-serif';
        ctx.fillStyle='#9eadc1';
        for(let db=0;db>=-96;db-=12)
            if(tall||db===-12||db%24===0)ctx.fillText(String(db),right+20,sy(db));
        ctx.fillText('dBFS',right+18,bottom+14);
        for(const [x,k,label,c] of [[right+47,'in_meter','In',inputColor],[right+68,'out_meter','Out',outputColor]]){
            const db=v[':bypass']?-100:v[k]??-100, y=sy(db);
            ctx.fillStyle='#253142';ctx.fillRect(x-4,sy(0),8,sy(-96)-sy(0));
            ctx.fillStyle=c;ctx.fillRect(x-4,y,8,sy(-96)-y);
            if(db>-6){ctx.fillStyle=db>0?'#ff5255':'#ffd279';ctx.fillRect(x-4,y,8,sy(-6)-y);}
            for(const tick of [-6,-12,-24,-48,-72]){
                ctx.fillStyle='#0d121b99';ctx.fillRect(x-4,Math.round(sy(tick)),8,1);
            }
            ctx.fillStyle=db>0?'#ff5255':'#374456';ctx.fillRect(x-4,top-6,8,3);
            ctx.fillStyle=c;ctx.font='bold 10px "DejaVu Sans",sans-serif';
            ctx.fillText(label,x,bottom+14);
        }
    }

let W=896,H=273,left=38,right=814,bottom=245,top=32,scale=1;
const X=f=>left+(right-left)*Math.log(f/20)/Math.log(1000);
const F=x=>20*Math.pow(1000,clamp((x-left)/(right-left),0,1));
// The two controls meet near the middle, with room for both handles.
// Keep the spectrum aligned with Threshold down to -60 dBFS, then
// show the quieter part (-60 to -96) against the right-hand scale.
const gainBottom=()=>bottom-11;
const travel=()=>(gainBottom()-top-32)/2;
const Y=d=>d>=-60?top-travel()*clamp(d,-60,0)/60:
    bottom-(bottom-top-travel())*clamp((d+96)/36,0,1);
const gainY=db=>gainBottom()-travel()*(db+30)/60;
function levelLabels(b,i){
    b.node.setAttribute('aria-label','Band '+(i+1)+', threshold '+b.threshold.toFixed(1)+' dBFS');
    b.gain.setAttribute('aria-label','Band '+(i+1)+', makeup '+b.makeup.toFixed(1)+' dB');
}
function dragLevel(e,i,key){
    if(e.button!==0)return;
    choose(i);
    const b=bands[i],y=local(e)[1],base=b[key],span=spec[key][2]-spec[key][1];
    drag(key==='makeup'?b.gain:b.node,e,ev=>{
        if(bands[selected]!==b)return;
        const db=base+(y-local(ev)[1])*span/travel()*(ev.shiftKey?.2:1);
        set(key,key==='makeup'&&!ev.shiftKey&&Math.abs(db)<.5?0:db);
    });
}
const local=e=>{const r=scope.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];};
function schedule(){if(!pending){pending=true;requestAnimationFrame(paint);}}
function fit(){
    const available=expanded?viewport.clientWidth:root.clientWidth;
    if(!available)return;
    const h=expanded?viewport.clientHeight:0;
    compact=available<680&&(!expanded||h>530);
    const base=compact?[480,750]:[956,568];
    scale=Math.min(expanded?1.1:1,available/base[0],expanded?h/base[1]:1);
    root.classList.toggle('compact',compact);root.classList.toggle('short',available<820);
    stage.style.height=(expanded?h:Math.ceil(base[1]*scale))+'px';
    const width=expanded?available/scale:base[0];
    face.style.width=width+'px';face.style.height=(expanded?h/scale:base[1])+'px';
    face.style.left=Math.max(0,(available-width*scale)*.5)+'px';
    face.style.transform='scale('+scale+')';
    W=plot.clientWidth;H=plot.clientHeight;
    left=compact?33:39;right=W-82;bottom=H-27;top=37;
    const ratio=Math.min(2,Math.max(1.25,devicePixelRatio*scale),Math.sqrt(5000000/(W*H)),8192/W,8192/H);
    scope.width=Math.round(W*ratio);scope.height=Math.round(H*ratio);
    hover=-1;resizeRail();schedule();
}
function expand(value){
    expanded=value;
    toggleView(value);
    root.classList.toggle('enlarged',expanded);
    const button=$('.expand');
    button.setAttribute('aria-expanded',String(expanded));
    button.title=expanded?'Restore editor (Esc)':'Expand editor';
    button.setAttribute('aria-label',button.title);
    fit();button.focus({preventScroll:true});
}
$('.expand').onclick=()=>expand(!expanded);
new ResizeObserver(fit).observe(root);
function hit(e){
    const [x,y]=local(e);if(x<left||x>right||y<top-7||y>bottom)return null;
    const f=F(x),i=edges.findIndex((t,k)=>k>0&&t>=f)-1;
    if(i<0)return null;
    const b=bands[i];
    const key=Math.abs(y-Y(b.threshold))<=7?'threshold':Math.abs(y-gainY(b.makeup))<=7?'makeup':null;
    return {f,i,x,y,key};
}
scope.onpointerdown=e=>{const p=hit(e);if(p?.key)dragLevel(e,p.i,p.key);};
scope.onclick=e=>{const p=hit(e);if(p)choose(p.i);};
scope.ondblclick=e=>{const p=hit(e);if(p&&!p.key)split(p.i,p.f);};
scope.onpointermove=e=>{
    if(moving)return;
    const p=hit(e);
    scope.style.cursor=p?.key?'ns-resize':'crosshair';
    hover=p&&!p.key?clamp(Math.round((pointCount-1)*(p.x-left)/(right-left)),0,pointCount-1):-1;schedule();
};
plot.onpointerleave=()=>{hover=-1;schedule();};
function line(x1,y1,x2,y2,stroke,w=1){
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
    ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke();
}
function label(t,x,y,color,size=11,weight=500,align='center'){
    ctx.fillStyle=color;ctx.font=weight+' '+size+'px "DejaVu Sans",sans-serif';
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(t,x,y);
}
function grid(){
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#141d29');g.addColorStop(1,'#0a111b');
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    const tall=H>510;
    for(let i=0;i<bands.length;i++){
        const b=bands[i],x=X(edges[i]),end=X(edges[i+1]);
        ctx.fillStyle=b.color+(b.on?(i===selected?'17':'05'):'02');
        ctx.fillRect(x,31,end-x,bottom-31);
        ctx.fillStyle=b.color+(b.on?(i===selected?'ed':'80'):'40');
        ctx.fillRect(x,30,end-x,2);
    }
    const ticks=[20,50,100,200,500,1000,2000,5000,10000,20000];
    for(let base=10;base<20000;base*=10)for(let k=1;k<10;k++){
        const f=base*k;if(f<20||f>20000)continue;
        const x=X(f),major=ticks.includes(f);
        line(x,32,x,bottom,major?'#3c4a5e8a':'#303e5045');
        if(major&&!edges.some((edge,i)=>i>0&&i<bands.length&&Math.abs(X(edge)-x)<(compact?24:46)))
            label(f>=1000?f/1000+'k':f,x-(f===20000?12:0),bottom+14,'#a9bacd',compact?10:11);
    }
    for(let d=0;d>=-96;d-=tall?6:12){
        line(left,Y(d),right,Y(d),d%12?'#41506845':'#45557368');
        if(d>=-60&&(travel()>78||d%24===0||d===-60))label(d,left-8,Y(d),'#a6b8cd',10,500,'right');
    }
    for(let d=-30;d<=30;d+=15){
        const row=gainY(d);
        if(!d)line(left,row,right,row,'#b7ccd559');
        label(signed(d,0),left-8,row,d?'#b3c9df':'#edf4ff',10,d?500:700,'right');
        line(left-5,row,left,row,'#a6b8cd');
    }
    label('dB',left-18,bottom+14,'#a7b6c8',10);
    v.in_meter=meterIn;v.out_meter=meterOut;v[':bypass']=false;
    meters(Y,tall);
}
function trace(samples,color,dashed,thick,fill){
    const xs=Array.from(samples,(_,j)=>X(centers[j]));
    const path=pathFor(xs,Array.from(samples,Y));
    if(fill){
        const shade=ctx.createLinearGradient(0,top,0,bottom);
        shade.addColorStop(0,color+fill);shade.addColorStop(1,color+'09');
        const base=new Path2D(path);base.lineTo(right,bottom);base.lineTo(left,bottom);base.closePath();
        ctx.fillStyle=shade;ctx.fill(base);
    }
    ctx.setLineDash(dashed?[5,3]:[]);
    if(fill){ctx.lineWidth=thick+1.6;ctx.strokeStyle='#09111c8c';ctx.stroke(path);}
    ctx.lineWidth=thick;ctx.strokeStyle=color;ctx.stroke(path);ctx.setLineDash([]);
}
function plotLines(){
    ctx.save();ctx.beginPath();ctx.rect(left,top-3,right-left,bottom-top+3);ctx.clip();
    if(!bypass&&spectrum){
        if(spectrum&2)trace(liveOut,outputColor,false,2,spectrum===3?'4d':'78');
        if(spectrum&1)trace(liveIn,inputColor,spectrum===3,1.7,spectrum===3?'77':'8f');
        if((spectrum&2)&&maxOut.some((v,i)=>v>liveOut[i]+.18))trace(maxOut,peakColor+'c9',false,1.12,false);
    }
    for(let i=0;i<bands.length;i++){
        const b=bands[i],x=X(edges[i]),end=X(edges[i+1]),y=Y(b.threshold),center=(x+end)*.5;
        const gy=gainY(b.makeup),width=end-x;
        const color=!b.on?'#8b98a8':compressorIdle(b)?'#a6abb2':b.color;
        const gainColor=b.on?b.color:'#8b98a8';
        b.node.style.left=center+'px';b.node.style.top=y+'px';
        b.node.classList.toggle('tight',end-x<38);
        b.node.classList.toggle('tiny',end-x<19);
        const active=selected===i;
        const w=width>=88?65:width>=63?44:Math.min(23,Math.max(11,width-4));
        b.gain.style.left=center+'px';b.gain.style.top=gy+'px';b.gain.style.width=w+'px';
        readout(b.gain,w>=44?signed(b.makeup)+(w>=65?' dB':''):b.makeup<0?'−':b.makeup>0?'+':'0');
        ctx.setLineDash([6,4]);
        line(x+1,gy,end-1,gy,'#09111cc9',3.5);
        line(x+1,gy,end-1,gy,gainColor+(active?'ff':'ce'),active?2:1.5);
        ctx.setLineDash([]);
        if(!b.on)ctx.setLineDash([4,3]);
        line(x+1,y,end-1,y,'#0b1321a0',4);line(x+1,y,end-1,y,color+(active?'ff':'d9'),active?2:1.55);
        ctx.setLineDash([]);
        if(width>=88){
            const beside=width>180&&y>=top+8&&(y>=66||width>230);
            const tx=beside?center+17:center-32;
            const ty=beside?y-9:y<Math.max(top+32,85)?y+17:y-35;
            ctx.fillStyle='#0d1724ed';ctx.beginPath();ctx.roundRect(tx,ty,64,18,4);ctx.fill();
            label(signed(b.threshold)+' dB',tx+32,ty+9.5,color,11,600);
        }
    }
    if(hover>=0&&!moving&&spectrum&&!bypass){
        const x=X(centers[hover]);
        line(x,top,x,bottom,'#d9e7ff83');
        for(const [which,ar,color] of [[1,liveIn,inputColor],[2,liveOut,outputColor]]){
            if(!(spectrum&which))continue;
            ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,Y(ar[hover]),3.3,0,2*Math.PI);ctx.fill();
        }
    }
    ctx.restore();
    all('.xover').forEach((el,k)=>{
        const x=X(edges[k+1]);el.style.left=x+'px';el.style.top='32px';el.style.height=(H-35)+'px';
        el.classList.toggle('thin',Math.min(x-X(edges[k]),X(edges[k+2])-x)<(k===0||k===edges.length-3?78:94));
    });
}
function legend(){
    const ins=!!(spectrum&1),outs=!!(spectrum&2),peek=hover>=0&&!bypass&&!moving;
    const fmt=v=>v< -96?'−∞':signed(v,1);
    const key=(name,data)=>name+(peek?' '+fmt(data[hover])+(compact?'':' dBFS'):'');
    const items=[];
    if(bypass)items.push(['#ffc18a','BYPASS',0]);
    else if(!spectrum)items.push(['#9bafc8','Spectrum off',0]);
    else{
        if(peek)items.push(['#e7edf7',hz(centers[hover]),0]);
        if(ins)items.push([inputColor,key('In',liveIn),outs?2:1]);
        if(outs)items.push([outputColor,key('Out',liveOut),1]);
        if(outs&&!(compact&&peek))items.push([peakColor,key('Peak',maxOut),1]);
        if(ins&&outs&&peek&&Math.min(liveIn[hover],liveOut[hover])>-96)
            items.push(['#edf4ff','Δ '+signed(liveOut[hover]-liveIn[hover])+' dB',0]);
    }
    let x=left;
    if(!peek&&!compact){
        items.push([bands[selected].color,'Threshold',1],[bands[selected].color,'Makeup',2]);
    }
    for(const [col,txt,style] of items){
        if(style){ctx.setLineDash(style===2?[4,2]:[]);line(x,15,x+16,15,col,2);ctx.setLineDash([]);x+=22;}
        label(txt,x,15,col,compact?10:11,600,'left');x+=ctx.measureText(txt).width+(compact?10:18);
    }
    if(!peek||!compact) {
        const a=bands[selected];
        const name='Band '+(selected+1);
        const title=audition&&!bypass?(bandCue()?name+(audition===1?' only':' · '+monitorNames[audition]):monitorNames[audition]):name;
        const long=title+'   /   '+range(edges[selected],edges[selected+1]);
        const active=audition&&!bypass;
        const editing=a.gain.classList.contains('drag')?'makeup':a.node.classList.contains('drag')?'threshold':null;
        const txt=editing?name+'   /   '+spec[editing][0]+' '+signed(a[editing])+' dB':
            (!compact&&x<right-265&&(!active||bandCue()))?long:title;
        if(x<right-ctx.measureText(txt).width)label(txt,right,15,active&&!bandCue()?'#9aeee0':a.color,11,600,'right');
    }
}
function drawTransfer(b){
    const canvas=$('.transfer'),c=canvas.getContext('2d');
    const width=115,h=82;
    c.setTransform(2,0,0,2,0,0);c.fillStyle='#0e1620';c.fillRect(0,0,width,h);
    const x=d=>7+101*clamp(1+d/60,0,1),y=d=>76-69*clamp(1+d/60,0,1);
    const cut=d=>{
        if(!b.on||compressorIdle(b))return d;
        if(expanding(b)){
            let depth=Math.max(0,b.threshold-d);
            if(gating(b))return d-(depth>0?b.range:0);
            if(depth<b.knee){const t=depth/b.knee;depth*=t*(2-t);}
            return d-Math.min(b.range,(b.ratio-1)*depth);
        }
        const k=b.knee*6+.01,over=d-b.threshold;
        return d-(1-1/b.ratio)*(2*over< -k?0:2*over>=k?over:(over+k*.5)**2/(2*k));
    };
    c.beginPath();for(let d=-60;d<=0;d+=12){
        c.moveTo(x(d),7);c.lineTo(x(d),76);c.moveTo(7,y(d));c.lineTo(108,y(d));
    }
    c.lineWidth=.6;c.strokeStyle='#2d3b4e';c.stroke();
    c.beginPath();c.moveTo(7,76);c.lineTo(108,7);c.strokeStyle='#8391aa';c.setLineDash([2,3]);c.stroke();c.setLineDash([]);
    c.beginPath();for(let d=-60;d<=0;d+=.5)c.lineTo(x(d),y(cut(d)));
    c.strokeStyle=b.color;c.lineWidth=1.65;c.stroke();
    if(b.level> -60){
        c.beginPath();c.arc(x(b.level),y(cut(b.level)),3.1,0,Math.PI*2);c.fillStyle='#f6fbff';c.fill();
        c.strokeStyle=b.color;c.lineWidth=1;c.stroke();
    }
    c.font='bold 8px "DejaVu Sans"';c.fillStyle='#8fa3b9';c.fillText('OUT',8,14);c.fillText('IN',96,73);
}
function readout(el,text){
    if(el.textContent!==text)el.textContent=text;
}
function paint(){
    pending=false;if(!bands.length||!visible||document.hidden)return;
    ctx.setTransform(scope.width/W,0,0,scope.height/H,0,0);
    placePhones();grid();plotLines();legend();
    const b=bands[selected];
    drawTransfer(b);
    bands.forEach(b=>{
        const prefix=b.solo?'S · ':'';
        const gr=bypass||compressorIdle(b)?0:b.gr;
        readout(b.btn.querySelector('small'),prefix+(!b.on?'OFF':compressorIdle(b)?'1:1':signed(-gr)+' dB'));
        b.btn.querySelector('u').style.width=clamp(gr/24,0,1)*100+'%';
    });
    const shape=bypass||!b.on||shaperIdle(b)?0:b.shape;
    const fill=$('.shape-meter u'),width=clamp(shape/24,-1,1)*50;
    fill.style.left=50+Math.min(width,0)+'%';fill.style.width=Math.abs(width)+'%';
    readout($('.tg'),!b.on?'OFF':shaperIdle(b)?'IDLE':signed(shape)+' dB');
    readout($('.peak strong'),peak< -99?'−∞':signed(peak));
    $('.peak strong').style.color=peak>0?'#ff8b89':'#94efcc';
}

connect();
}
