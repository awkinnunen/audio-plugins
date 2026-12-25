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
