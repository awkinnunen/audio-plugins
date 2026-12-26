// Adapted for Aallokko Dynamics Shaper, 2026-12-25. GPL-2.0-or-later. See CREDITS.md.
// SPDX-License-Identifier: GPL-2.0-or-later
@@wrapper@@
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
@@audition@@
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
@@audio@@
@@view@@
@@end@@
