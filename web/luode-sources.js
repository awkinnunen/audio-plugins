// SPDX-License-Identifier: GPL-3.0-only
// Add the catalog menu to the published Luode demo without changing its DSP.
if (window.demoRecordings) {
    const label=byId('sound'),menu=document.createElement('select');
    const open=byId('open'),error=byId('error');
    menu.id='sound';
    menu.setAttribute('aria-label','Audio source');
    menu.add(new Option(label.textContent,'stereo'));
    const recordings=window.demoRecordings.addTo(menu,['stereo']);
    label.replaceWith(menu);
    let selected='stereo';
    const originalPlay=play.onclick;
    play.onclick=async()=>{
        menu.disabled=true;
        try{await originalPlay();}
        finally{menu.disabled=false;}
    };
    async function choose(recording){
        const key=recording?'local':menu.value;
        stop();
        play.disabled=open.disabled=menu.disabled=true;
        error.textContent='';
        try{
            let next=null;
            if(key!=='stereo'){
                const decoder=new OfflineAudioContext(2,128,48000);
                next=recording ? await decoder.decodeAudioData(await recording.arrayBuffer())
                               : await window.demoRecordings.decode(decoder,recordings.get(key));
            }
            // A null buffer asks Luode to create its built-in stereo riff.
            buffer=next;
            menu.querySelector('[value="local"]')?.remove();
            if(recording)menu.add(new Option(recording.name,'local'));
            selected=menu.value=key;
        }catch(e){
            menu.value=selected;
            error.textContent=recording?'Unable to open the file. '+e.message:e.message;
        }finally{
            play.disabled=open.disabled=menu.disabled=false;
        }
    }
    menu.onchange=()=>choose();
    file.onchange=()=>{
        const recording=file.files[0];file.value='';
        if(recording)choose(recording);
    };
}
