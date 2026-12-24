function(event,funcs) {
    // Luode EQ. SPDX-License-Identifier: GPL-2.0-or-later
    const state=event.data;
    if(event.type==='change'){
        if(event.uri==='/*FRAME_URI*/'&&state.spectrumFrame)state.spectrumFrame(event.value);
        else if(event.symbol&&state.update)state.update(event.symbol,event.value);
        return;
    }
    if(event.type!=='start')return;
    const root=event.icon.find('.ld-face')[0];
    const $=s=>root.querySelector(s), $$=s=>Array.from(root.querySelectorAll(s));
    const spec=/*SCHEMA*/, centers=/*CENTERS*/;
    const keys=['hp',...Array.from({length:/*BAND_COUNT*/},(_,i)=>'b'+(i+1)),'lp'];
    const ink=['#a6bbd1','#f2a153','#f3d16f','#8ae396','#53dcda','#81afff','#c79afc','#ff9585','#55e6bd','#fac471','#8ad2ff','#e89ce7','#bdd876','#ec9dbc'];
    const v={},nodes=[],tabs=[],dials=[];
    for(const k of Object.keys(spec))v[k]=spec[k][2];
    let selected=3, pending=false,showTip=false,hover=-1;
    const plot=$('.ld-plot'),canvas=$('canvas'), ctx=canvas.getContext('2d');
    // Let each visible view renew the same short-lived DSP request. Never send
    // a global stop from one view: a second browser may still be watching.
    let visible=false,timer=0;
    const requestFrame=state.requestFrame=()=>{
        clearTimeout(timer);
        if(!visible||document.hidden||!root.isConnected||v[':bypass']||
           typeof funcs.patch_get!=='function')return;
        if(canvas.getClientRects().length&&getComputedStyle(canvas).visibility==='visible'){
            // A closed MOD websocket can briefly outlive its editor.
            try{funcs.patch_get('/*FRAME_URI*/');}catch(e){/* expire and retry */}
        }
        timer=setTimeout(requestFrame,900);
    };
    const visibility=()=>{
        requestFrame();
        if(visible&&!document.hidden)schedule();
        else {clearTimeout(fallTimer);resetView(frequencies);}
    };
    const observe=new IntersectionObserver(entries=>{
        const last=entries[entries.length-1];
        visible=!!(last.isIntersecting&&last.intersectionRatio>0&&root.isConnected);
        if(visible)document.addEventListener('visibilitychange',visibility);
        else document.removeEventListener('visibilitychange',visibility);
        visibility();
    },{threshold:[0,0.001]});
    const on=k=>v[k+'_on']>.5, cut=k=>k==='lp'||k==='hp';
    const title=k=>k==='hp'?'Low cut':k==='lp'?'High cut':'Band '+k.slice(1);
    const sign=x=>(x>=.05?'+':'')+(Math.abs(x)<.05?0:x).toFixed(1);
    const freq=x=>x>=1000?(x/1000).toFixed(2)+' kHz':(x<100?x.toFixed(1):Math.round(x))+' Hz';
    const delta=k=>!cut(k)&&v[k+'_dyn']&&on(k)?v['delta'+k.slice(1)]||0:0;
    const setInk=(el,i)=>{el.style.setProperty('--ink',ink[i]);el.style.setProperty('--wash',ink[i]+'29');};
    const channel=k=>['ST','MID','SIDE'][v[k+'_target']];
    const add=(tag,parent,cls)=>{let n=document.createElement(tag);if(cls)n.className=cls;parent.appendChild(n);return n;};
    const listen=(el,fn)=>{
        el.addEventListener('mousedown',e=>e.stopPropagation());
        el.addEventListener('touchstart',e=>e.stopPropagation(),{passive:true});
        el.addEventListener('dblclick',e=>e.stopPropagation());
        if(fn)el.addEventListener('click',e=>{e.stopPropagation();fn(e);});
    };
    function button(parent,cls,text,fn){
        const el=add('button',parent,cls);
        el.type='button'; el.textContent=text;
        listen(el,fn); return el;
    }
    const settings={};
    function send(k,x){
        if(!spec[k]||!Number.isFinite(x))return;
        x=clamp(x,spec[k][0],spec[k][1]);
        if(v[k]===x)return;
        // An external MOD mapping may own this parameter without host feedback.
        if(event.settings&&event.settings.find) {
            if(!settings[k]||!settings[k].length)
                settings[k]=event.settings.find('[mod-role=input-control-port][mod-port-symbol="'+k+'"]');
            if(settings[k].length&&settings[k].data('enabled')===false)return;
        }
        state.update(k,x);
        funcs.set_port_value(k,x);
    }
    /*RESPONSE*/
    // Both traces and the node editor share the same three decades.
    // The high-pass dial still reaches below the left edge.
    const left=42;
    let plotW,plotH,right,bottom,zero,scale,points;
    const minHz=centers[0],maxHz=centers[centers.length-1],span=Math.log(maxHz/minHz);
    const X=f=>left+(right-left)*Math.log(clamp(f,minHz,maxHz)/minHz)/span;
    const F=x=>minHz*Math.exp(span*clamp((x-left)/(right-left),0,1));
    const meterKey=(prefix,i)=>prefix+(i===0?'_20hz':i-1);
    const Y=g=>zero-g*scale;
    function sizeGraph(w,h,ratio){
        plotW=w;plotH=h;right=w-82;bottom=h-29;
        zero=(h-16)/2;scale=(h-44)/40;
        // More room for the curve never changes the FFT request or its resolution.
        const steps=Math.min(1200,right-left);
        if(!points||points.length!==steps+1)points=Array.from({length:steps+1},(_,i)=>{
            const a=tau*minHz*Math.exp(span*i/steps)/fs;
            return [Math.cos(a),Math.sin(a)];
        });
        const cw=Math.round(w*ratio),ch=Math.round(h*ratio);
        if(canvas.width!==cw)canvas.width=cw;
        if(canvas.height!==ch)canvas.height=ch;
        hover=-1;showTip=false;schedule();
    }
    sizeGraph(896,304,2);
    /*SCOPE*/
    let detail=null;
    const raw=(prefix,i)=>detail?detail[(prefix==='post'?frequencies.length:0)+i]:v[meterKey(prefix,i)]??-100;
    const fineCenters=Array.from({length:241},(_,i)=>20*Math.pow(1000,i/240));
    state.detailFrame=(source,data)=>{
        if(source!==v.spectrum||v[':bypass']||!source||data.length!==2*fineCenters.length)return;
        if(!visible||document.hidden)return;
        if(frequencies!==fineCenters)resetView(fineCenters);
        detail=data;schedule();
    };
    state.clearGraph=()=>{
        detail=null;resetView();
        for(let i=0;i<centers.length;i++)v[meterKey('fft',i)]=v[meterKey('post',i)]=-100;
        schedule();
    };
    function draw(){
        pending=false;
        if(!visible||document.hidden||!root.isConnected)return;
        const k=keys[selected], sel=ink[selected];
        const split=keys.some(t=>on(t)&&v[t+'_target']!==0);
        const [link,mid,side]=routes;
        const legend=split?[[mid,'Mid'],[side,'Side']]:[[link,'Stereo']];
        let box=$('.ld-legend');
        if(box.dataset.n!==String(legend.length)){
            box.replaceChildren();box.dataset.n=legend.length;
            for(const [color,text] of legend) {
                const span=add('span',box);
                add('i',span).style.background=color;
                span.append(document.createTextNode(text));
            }
        }
        ctx.setTransform(canvas.width/plotW,0,0,canvas.height/plotH,0,0);
        const gradient=ctx.createLinearGradient(0,0,0,plotH);
        gradient.addColorStop(0,'#141c27');gradient.addColorStop(1,'#0b111a');
        ctx.fillStyle=gradient;ctx.fillRect(0,0,plotW,plotH);
        function line(x1,y1,x2,y2,stroke,w=1){
            ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
            ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke();
        }
        ctx.font='11px "DejaVu Sans",sans-serif';
        ctx.textBaseline='middle';ctx.textAlign='center';
        const labels=[20,50,100,200,500,1000,2000,5000,10000,20000];
        for(let base=10;base<=maxHz;base*=10)for(let j=1;j<=9;j++){
            const f=base*j;
            if(f<minHz||f>maxHz)continue;
            const x=X(f),major=labels.includes(f);
            line(x,11,x,bottom,major?'#2a3544':'#1c2633');
            if(major){ctx.fillStyle='#a5b6c8';ctx.fillText(f>=1000?(f/1000)+'k':f,x-(f===maxHz?8:0),bottom+14);}
        }
        ctx.textAlign='right';
        const tall=plotH-44>=500;
        for(let g=-18;g<=18;g+=tall?3:6){
            line(left,Y(g),right,Y(g),g%6?'#1c2633':g?'#293240':'#637083');
            ctx.fillStyle=g?'#97a9bf':'#dae2ec';
            ctx.fillText((g>0?'+':'')+g,32,Y(g));
        }
        ctx.fillStyle='#9eadc1';ctx.fillText('dB',24,bottom+14);
        const sy=x=>15-(bottom-17)/96*clamp(x,-96,0);
        meters(sy,tall);
        ctx.save();ctx.beginPath();ctx.rect(left,9,right-left,bottom-9);ctx.clip();
        const active=v[':bypass']?0:v.spectrum,dual=active===3,hasIn=!!(active&1),hasOut=!!(active&2);
        if(active)advance(performance.now());
        const inLevel=i=>liveIn[i],outLevel=i=>liveOut[i],xs=frequencies.map(X);
        function spectrum(level,color,dashed,halo,alpha){
            const fill=ctx.createLinearGradient(0,20,0,bottom);
            fill.addColorStop(0,color+alpha);fill.addColorStop(1,color+'08');
            const a=pathFor(xs,frequencies.map((_,i)=>sy(level(i))));
            const under=new Path2D(a);
            under.lineTo(right,bottom);under.lineTo(left,bottom);under.closePath();
            ctx.fillStyle=fill;ctx.fill(under);
            ctx.setLineDash(dashed?[5,3]:[]);
            ctx.lineWidth=halo+1.5;ctx.strokeStyle='#0c131d80';ctx.stroke(a);
            ctx.lineWidth=halo;ctx.strokeStyle=color;ctx.stroke(a);
            ctx.setLineDash([]);
        }
        // Separate fills and line styles preserve both traces when levels coincide.
        if(hasOut)spectrum(outLevel,outputColor,false,dual?2:1.55,dual?'44':'74');
        if(hasIn)spectrum(inLevel,inputColor,dual,1.65,dual?'71':'83');
        if(hasOut&&maxOut.some((p,i)=>p>liveOut[i]+.15)){
            ctx.strokeStyle=peakColor;ctx.globalAlpha=.82;ctx.lineWidth=1.15;
            ctx.stroke(pathFor(xs,maxOut.map(sy)));ctx.globalAlpha=1;
        }
        const sums=[new Float64Array(points.length),new Float64Array(points.length)];
        function trace(data,color,width,fill,dashed){
            ctx.beginPath();ctx.setLineDash(dashed?[7,4]:[]);
            for(let i=0;i<data.length;i++)ctx.lineTo(left+(right-left)*i/(data.length-1),Y(data[i]));
            ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();ctx.setLineDash([]);
            if(fill){ctx.lineTo(right,zero);ctx.lineTo(left,zero);ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
        }
        function curve(key,g){
            const filters=coefficients(key,g);
            return Float64Array.from(points,t=>response(filters,t[0],t[1]));
        }
        for(const [i,t] of keys.entries()){
            const g=v[t+'_gain']||0;
            if(!on(t))continue;
            if(v[t+'_dyn']){
                const dir=v[t+'_dyn']===1?-1:1;
                const end=curve(t,clamp(g+dir*v[t+'_range'],-18,18));
                trace(end,ink[i]+'99',1,ink[i]+'0c',true);
                if(v[t+'_shape']===3)
                    trace(curve(t,clamp(g-dir*v[t+'_range'],-18,18)),ink[i]+'99',1,ink[i]+'0c',true);
            }
            const values=curve(t,clamp(g+delta(t),-18,18));
            for(let c=0;c<2;c++)if(v[t+'_target']!==2-c)
                for(let j=0;j<values.length;j++)sums[c][j]+=values[j];
            if(g||delta(t)||cut(t))trace(values,ink[i]+(i===selected?'ce':'66'),1,ink[i]+(i===selected?'27':'12'));
        }
        trace(sums[0],split?mid:link,2.1);
        if(split)trace(sums[1],side,2,null,true);
        if(!active)canvas.removeAttribute('aria-description');
        if(active){
            const selectedBin=hover>=0&&!showTip&&hover<frequencies.length;
            if(selectedBin) {
                const x=X(frequencies[hover]);
                line(x,11,x,bottom,'#d7e5ff55');
                for(const [active,level,color] of [[hasOut,outLevel,outputColor],[hasIn,inLevel,inputColor]]){
                    if(!active)continue;
                    ctx.beginPath();ctx.arc(x,sy(level(hover)),3,0,tau);
                    ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#0c1118';ctx.lineWidth=1;ctx.stroke();
                }
            }
            ctx.font='600 11px "DejaVu Sans",sans-serif';
            ctx.textAlign='left';
            const val=n=>n<=-99.99?'−∞':sign(n);
            const items=[];
            if(selectedBin)items.push(['#edf4ff',freq(frequencies[hover]),0]);
            if(hasIn)items.push([inputColor,'In'+(selectedBin?'  '+val(inLevel(hover))+' dBFS':''),dual?2:1]);
            if(hasOut)items.push([outputColor,'Out'+(selectedBin?'  '+val(outLevel(hover))+' dBFS':''),1]);
            if(hasOut)items.push([peakColor,selectedBin?'Peak  '+val(maxOut[hover])+' dBFS':'Peak',1]);
            if(dual&&selectedBin&&Math.min(inLevel(hover),outLevel(hover))>-99.99)
                items.push(['#e4edf9','Δ  '+sign(outLevel(hover)-inLevel(hover))+' dB',0]);
            if(selectedBin)canvas.setAttribute('aria-description',items.map(i=>i[1]).join(' · '));
            else canvas.removeAttribute('aria-description');
            const w=items.reduce((sum,it)=>sum+ctx.measureText(it[1]).width+14+(it[2]?22:0),4);
            let x=left+8;
            ctx.fillStyle='#0b101cee';ctx.fillRect(x,12,w,22);
            x+=9;
            for(const [color,text,style] of items) {
                if(style){
                    ctx.setLineDash(style===2?[4,2]:[]);line(x,23,x+16,23,color,2);
                    ctx.setLineDash([]);x+=22;
                }
                ctx.fillStyle=color;ctx.fillText(text,x,23);
                x+=ctx.measureText(text).width+14;
            }
        }
        ctx.restore();
        keys.forEach((t,i)=>{
            const x=X(v[t+'_freq']), y=Y(cut(t)?-3:v[t+'_gain']);
            const node=nodes[i];
            node.style.left=x+'px';node.style.top=y+'px';
            node.classList.toggle('sel',i===selected);
            node.classList.toggle('off',!on(t));
            node.classList.toggle('below',v[t+'_freq']<minHz);
            node.setAttribute('aria-label',title(t)+', '+freq(v[t+'_freq'])+', '+channel(t));
            if(v[t+'_shape']===3&&on(t)&&Math.abs(y-zero)>12)
                line(x,zero,x,y,ink[i]+'99',1);
            node.setAttribute('aria-pressed',String(i===selected));
            if(i===selected&&showTip){
                ctx.font='600 11px "DejaVu Sans",sans-serif';
                const txt=freq(v[t+'_freq'])+'   '+note(v[t+'_freq'])+'   '+(cut(t)?'Res '+v[t+'_res'].toFixed(2):sign(v[t+'_gain'])+' dB   BW '+v[t+'_bw'].toFixed(2));
                canvas.setAttribute('aria-description',txt);
                const w=ctx.measureText(txt).width+20, x0=clamp(x-w/2,left+4,right-w-4),y0=y<54?y+22:y-45;
                ctx.fillStyle='#060b12';ctx.fillRect(x0,y0,w,25);
                ctx.strokeStyle=sel;ctx.lineWidth=1;ctx.strokeRect(x0,y0,w,25);
                ctx.textAlign='center';ctx.fillStyle='#f9fbfe';ctx.fillText(txt,x0+w/2,y0+12);
            }
        });
        const held=v.peak===undefined?-100:v.peak;
        const pk=$('.ld-peak strong');
        pk.textContent=held<=-99?'−∞ dB':sign(held)+' dB';
        pk.style.color=held>0?'#ff8b76':'#94efcc';
        const d=delta(k);
        $('.ld-change b').textContent=sign(d)+' dB';
        const balance=v[k+'_shape']===3;
        const amount=clamp(d/Math.max(.01,v[k+'_range']||0),-1,1);
        const bar=$('.ld-change i');
        bar.style.width=Math.abs(amount)*(balance?50:100)+'%';
        bar.style.left=(balance?50+50*Math.min(0,amount):0)+'%';
        bar.parentNode.classList.toggle('tilt',balance);
        if(!display.hidden) {
            const active=on(k)&&!!v[k+'_dyn']&&!v[':bypass'];
            display.classList.toggle('idle',!active);
            for(const {id,value,bar} of levels){
                const x=active?v[id+k.slice(1)]:undefined;
                const valid=Number.isFinite(x)&&x>-99.99;
                value.textContent=valid?sign(x):active?'−∞':'—';
                bar.style.width=(valid?clamp((x+72)/72,0,1)*100:0)+'%';
            }
        }
    }
    function schedule(){if(visible&&!document.hidden&&!pending){pending=true;requestAnimationFrame(draw);}}
    function field(name){return name==='spectrum'||name==='level'?name:keys[selected]+'_'+name;}
    const switches=$$('[data-field]');
    const labels={shape:['Bell','Low shelf','High shelf','Tilt'],target:['Stereo','Mid','Side'],dyn:['Static','Cut','Boost'],auto:['Manual','Auto'],spectrum:['Off','In','Out','In+Out']};
    for(const group of switches){
        const mode=group.dataset.field;
        labels[mode].forEach((label,i)=>{
            const el=button(group,'',label,()=>send(field(mode),i));
            if(mode==='target'){
                el.style.setProperty('--route',routes[i]);el.style.setProperty('--shade',routes[i]+'22');
            }
            if(mode==='shape'){
                const forms=['M1 12H5C9 12 9 3 13 3S17 12 21 12H25','M1 4H8C14 4 12 12 18 12H25',
                             'M1 12H8C14 12 12 4 18 4H25','M1 14H4C11 14 15 2 22 2H25M13 5V11'];
                el.title=label+(i===3?' · Pivot at Frequency. Cut balances the two sides. Boost increases the contrast.':'');
                el.innerHTML='<svg viewBox="0 0 26 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round"><path opacity=".34" d="M1 8H25"/><path stroke-width="1.8" d="'+forms[i]+'"/></svg>';
            }
            el.setAttribute('aria-label',(mode==='auto'?'mode':mode)+' '+label);
        });
    }
    function rounded(key,x){
        const mult=key.endsWith('_bw')?10000:key.endsWith('_freq')&&x<100?10:
                   key.endsWith('_freq')?1:key.endsWith('_res')?100:10;
        return Math.round(x*mult)/mult;
    }
    function capture(el,begin,move,finish){
        el.onpointerdown=e=>{
            if(e.button!==0||!e.isPrimary)return;
            e.stopPropagation();e.preventDefault();
            el.setPointerCapture(e.pointerId);
            begin(e);
        };
        el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))move(e);};
        el.onlostpointercapture=()=>{if(finish)finish();};
    }
    function adjust(key,dir,fine){
        const s=spec[key],value=v[key];
        const dy=dir/(fine?1000:100);
        const x=s[3]?value*Math.pow(s[1]/s[0],dy):value+(s[1]-s[0])*dy;
        const y=rounded(key,x);
        send(key,y===value?value+dir*(key.endsWith('_freq')?1:.1):y);
    }
    function wheel(el,action){
        el.addEventListener('wheel',e=>{
            e.preventDefault();e.stopPropagation();
            action(-Math.sign(e.deltaY),e.shiftKey);
        },{passive:false});
    }
    function dial(parent,name,label) {
        const node=add('div',parent,'ld-dial');
        if(name==='speed')node.title='Auto attack and release · 50% original · turn up for faster response';
        node.tabIndex=0;
        node.setAttribute('role','slider');node.setAttribute('aria-orientation','vertical');
        const text=add('span',node);
        const ring=add('div',node,'ld-ring');add('i',ring);
        const val=add('b',node);
        let y=0,u=0,key;
        function unit(){
            const [lo,hi,,log]=spec[key];
            return log?Math.log(v[key]/lo)/Math.log(hi/lo):(v[key]-lo)/(hi-lo);
        }
        dials.push(()=>{
            const k=keys[selected],isCut=cut(k);
            const automatic=!!v[k+'_auto'];
            node.hidden=(name==='gain'&&isCut)||(['sensitivity','speed'].includes(name)&&!automatic)||
                (automatic&&['threshold','attack','release','ratio'].includes(name));
            key=field(isCut&&name==='bw'?'res':name);
            if(!spec[key])return;
            const [lo,hi]=spec[key],x=v[key];
            const desc=name==='bw'&&isCut?'Resonance':label;
            node.setAttribute('mod-port-symbol',key);
            node.setAttribute('aria-label',name==='level'?desc:title(k)+' '+desc);
            node.setAttribute('aria-valuemin',lo);node.setAttribute('aria-valuemax',hi);
            node.setAttribute('aria-valuenow',x);
            const a=unit()*272, center=lo<0&&hi===-lo?136:0;
            ring.style.setProperty('--start',Math.min(a,center)+'deg');
            ring.style.setProperty('--end',Math.max(a,center)+'deg');
            ring.style.setProperty('--angle',(a-136)+'deg');
            val.textContent=name==='freq'?freq(x):name==='bw'?x.toFixed(3):
                name==='sensitivity'||name==='speed'?+x.toFixed(1)+' %':name==='ratio'?x.toFixed(1)+'∶1':name==='attack'||name==='release'?+x.toFixed(1)+' ms':
                (name==='range'?x.toFixed(1):sign(x))+' dB';
            node.setAttribute('aria-valuetext',val.textContent);
            text.textContent=name==='gain'&&v[k+'_shape']===3?'Tilt':desc;
        });
        listen(node);
        capture(node,e=>{
            y=e.clientY;u=unit();
            node.focus({preventScroll:true});
        },e=>{
            const [lo,hi,,log]=spec[key];
            u=clamp(u+(y-e.clientY)*node.offsetHeight/node.getBoundingClientRect().height/(e.shiftKey?1600:165),0,1);
            y=e.clientY;
            send(key,rounded(key,log?lo*Math.pow(hi/lo,u):lo+(hi-lo)*u));
        });
        node.ondblclick=()=>send(key,spec[key][2]);
        wheel(node,(dir,fine)=>adjust(key,dir,fine));
        node.onkeydown=e=>{
            if(e.key==='Home')send(key,spec[key][0]);
            else if(e.key==='End')send(key,spec[key][1]);
            else if(e.key==='Enter')send(key,spec[key][2]);
            else if(e.key.startsWith('Arrow'))adjust(key,['ArrowUp','ArrowRight'].includes(e.key)?1:-1,e.shiftKey);
            else return;
            e.preventDefault();e.stopPropagation();
        };
    }
    for(const [name,label] of [['freq','Frequency'],['gain','Gain'],['bw','Bandwidth']])dial($('.ld-main'),name,label);
    for(const name of ['sensitivity','speed','threshold','range','ratio','attack','release'])dial($('.ld-dyn'),name,name[0].toUpperCase()+name.slice(1));
    dial($('.ld-out'),'level','Level');
    const display=add('div',$('.ld-dyn'),'ld-readers');
    const tags=add('div',display,'ld-tags');
    add('span',tags).textContent='Detectors';
    add('span',tags).textContent='dBFS';
    const levels=[['fast','Fast','Short-term band RMS'],['slow','Slow','Band baseline, held in pauses'],['ref','Reference','Full-range RMS on the same channel']].map(([id,label,hint])=>{
        const row=add('div',display,'ld-reader');
        row.dataset.lvl=id;row.title=hint;
        add('span',row).textContent=label;
        const bar=add('i',add('div',row,'ld-track')),value=add('b',row);
        return {id,bar,value};
    });
    listen(display);
    function controls(){
        const k=keys[selected],isCut=cut(k);
        root.style.setProperty('--tone',ink[selected]);
        root.classList.toggle('byp',!!v[':bypass']);
        tabs.forEach((tab,i)=>{
            const t=keys[i];
            tab.setAttribute('aria-pressed',String(i===selected));
            tab.classList.toggle('off',!on(t));
            tab.querySelector('span').textContent=freq(v[t+'_freq']);
            tab.querySelector('small').textContent=note(v[t+'_freq']).split(' ')[0];
            tab.querySelector('small').title=note(v[t+'_freq']);
            tab.querySelector('i').style.color=on(t)?routes[v[t+'_target']]:'';
            tab.querySelector('i').textContent=on(t)?channel(t)+(v[t+'_dyn']===1?' ↓':v[t+'_dyn']===2?' ↑':''):'OFF';
        });
        const power=$('.ld-enable');
        power.textContent=on(k)?'ON':'OFF';
        power.setAttribute('aria-pressed',String(on(k)));
        switches.forEach(el=>{
            const key=field(el.dataset.field);el.hidden=!spec[key];
            if(el.hidden)return;
            el.setAttribute('mod-port-symbol',key);
            Array.from(el.children).forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===v[key])));
        });
        $('.ld-dynamics').hidden=isCut;
        display.hidden=isCut||!v[k+'_auto'];
        $('.ld-cut-note').hidden=!isCut;
        $('.ld-cut-note b').textContent=k==='hp'?'Low cut  /  High-pass':'High cut  /  Low-pass';
        $('.ld-cut-note span').textContent='Resonant · '+(k==='hp'?'5 Hz – 1.25 kHz':'500 Hz – 20 kHz')+' · '+channel(k);
        for(const show of dials)show();
        schedule();
    }
    const rail=$('.ld-rail'),slider=$('.ld-slide'),more=$('.ld-add'),less=$('.ld-remove');
    const slots=keys.length-2, capacity=5;
    let order=[];
    const position=i=>Math.round(v[keys[i]+'_position'])||slots+i;
    function remember(){
        // Persist only the strip order. On/Off remains an independent control.
        order.slice().forEach((i,j)=>send(keys[i]+'_position',j+1));
    }
    function stride(){return ((rail.clientWidth||584)+6)/capacity;}
    function showIndex(n){
        const idx=clamp(n,0,Math.max(order.length-capacity,0));
        slider.value=idx;
        slider.setAttribute('aria-valuetext',(idx+1)+'–'+Math.min(order.length,idx+capacity)+' / '+order.length);
        rail.scrollLeft=Math.round(idx*stride());
    }
    function arrange(){
        order=Array.from({length:slots},(_,j)=>j+1)
            .filter(i=>v[keys[i]+'_position']>.5||on(keys[i]))
            .sort((a,b)=>position(a)-position(b)||a-b);
        if(!cut(keys[selected])&&!order.includes(selected))selected=order[0]||0;
        less.disabled=cut(keys[selected])||order.length<=1;
        for(let i=1;i<=slots;i++) {
            const j=order.indexOf(i);
            nodes[i].hidden=tabs[i].hidden=j<0;
            tabs[i].style.order=j;
        }
        // Keep DOM focus order consistent with the band strip.
        for(const i of order)rail.append(tabs[i]);
        more.disabled=order.length>=slots;
        slider.max=Math.max(order.length-capacity,0);
        slider.hidden=order.length<=capacity;
        slider.style.setProperty('--thumb',(100*capacity/Math.max(1,order.length))+'%');
        $('.ld-total').textContent=order.length+' / '+slots+' BANDS';
        showIndex(+slider.value);
    }
    function choose(i){
        selected=i;
        const j=order.indexOf(i),first=Math.round(rail.scrollLeft/stride());
        less.disabled=j<0||order.length<=1;
        if(j>=0){
            if(j<first)showIndex(j);
            else if(j>=first+capacity)showIndex(j-capacity+1);
        }
        controls();
    }
    function gap(){
        const hz=[minHz,...order.map(i=>v[keys[i]+'_freq']),maxHz].sort((a,b)=>a-b);
        let widest=1,center=1000;
        for(let i=1;i<hz.length;i++) if(hz[i]/hz[i-1]>widest){
            widest=hz[i]/hz[i-1];center=Math.sqrt(hz[i]*hz[i-1]);
        }
        return center;
    }
    function newBand(hz=gap(),gain=0){
        if(order.length>=slots)return;
        let i=1;while(order.includes(i))++i;
        const k=keys[i];
        remember();
        for(const name in spec)if(name.startsWith(k+'_')&&name!==k+'_on'&&name!==k+'_position')send(name,spec[name][2]);
        send(k+'_freq',rounded(k+'_freq',hz));
        send(k+'_gain',rounded(k+'_gain',gain));
        send(k+'_shape',0);send(k+'_bw',.6);
        send(k+'_position',order.length+1);send(k+'_on',1);choose(i);
    }
    listen(more,()=>newBand());
    listen(less,()=>{
        const j=order.indexOf(selected);
        if(j<0||order.length<=1)return;
        const k=keys[selected];
        send(k+'_on',0);
        if(on(k))return; // A mapped On switch is owned by the host.
        send(k+'_position',0);
        remember();choose(order[Math.min(j,order.length-1)]||0);
    });
    listen(slider);
    slider.oninput=()=>showIndex(+slider.value);
    rail.onscroll=()=>{
        const j=Math.round(rail.scrollLeft/stride());
        slider.value=j;
        slider.setAttribute('aria-valuetext',(j+1)+'–'+Math.min(j+capacity,order.length)+' / '+order.length);
    };
    rail.addEventListener('wheel',e=>{
        if(slider.hidden)return;
        const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
        const k=clamp(+slider.value+Math.sign(d),0,+slider.max);
        if(k!==+slider.value){e.preventDefault();showIndex(k);}
    },{passive:false});
    state.focusDefault=()=>{showIndex(0);choose(order.includes(3)?3:order[0]||0);};

    function toggle(k){
        if(!cut(k)&&on(k)&&!v[k+'_position'])remember();
        send(k+'_on',on(k)?0:1);
    }
    const xy=e=>{
        const r=plot.getBoundingClientRect();
        return [(e.clientX-r.left)*plotW/r.width,(e.clientY-r.top)*plotH/r.height];
    };
    keys.forEach((k,i)=>{
        const tab=button(cut(k)?$('.ld-strip'):rail,'ld-band','',()=>choose(i));
        if(cut(k))tab.classList.add('pin-'+k);
        tab.dataset.band=k;
        add('b',tab).textContent=title(k);add('i',tab);add('span',tab);add('small',tab);
        tab.ondblclick=()=>toggle(k);
        setInk(tab,i);tabs.push(tab);
        const node=button($('.ld-nodes'),'ld-node',cut(k)?(i?'H':'L'):String(i),()=>choose(i));
        setInk(node,i);nodes.push(node);
        let startX,startY,dx,dy,moved;
        capture(node,e=>{
            choose(i);showTip=true;schedule();
            [startX,startY]=xy(e);dx=X(v[k+'_freq'])-startX;
            dy=Y(v[k+'_gain']||0)-startY;moved=false;
        },e=>{
            const [x,y]=xy(e);
            if(!moved&&Math.hypot(x-startX,y-startY)<1)return;
            moved=true;
            const hz=k+'_freq';
            if(v[hz]>=minHz||x+dx>left)send(hz,rounded(hz,F(x+dx)));
            if(!cut(k))send(k+'_gain',rounded(k+'_gain',(zero-y-dy)/scale));
            if(!on(k))send(k+'_on',1);
        },()=>{showTip=false;schedule();});
        node.ondblclick=()=>toggle(k);
        node.onmouseenter=()=>{if(selected===i){showTip=true;schedule();}};
        node.onmouseleave=()=>{showTip=false;schedule();};
        const width=k+(cut(k)?'_res':'_bw');
        wheel(node,(dir,fine)=>{choose(i);adjust(width,cut(k)?dir:-dir,fine);showTip=true;schedule();});
        node.onkeydown=e=>{
            if(e.key==='Delete'||e.key==='Backspace'){if(on(k))toggle(k);}
            else if(e.key.startsWith('Arrow')){
                const horiz=['ArrowLeft','ArrowRight'].includes(e.key);
                const key=horiz?k+'_freq':cut(k)||e.altKey?width:k+'_gain';
                adjust(key,['ArrowRight','ArrowUp'].includes(e.key)?1:-1,e.shiftKey);
            } else return;
            choose(i);e.stopPropagation();e.preventDefault();
        };
    });
    listen(plot);
    function hoverBand(i){
        if(hover===i)return;
        hover=i;schedule();
    }
    canvas.onpointermove=e=>{
        if(!v.spectrum)return;
        const x=xy(e)[0];
        if(x<left-10||x>right+10){hoverBand(-1);return;}
        let j=0;
        while(j+1<frequencies.length&&x>(X(frequencies[j])+X(frequencies[j+1]))*.5)j++;
        hoverBand(j);
    };
    canvas.onpointerleave=()=>hoverBand(-1);
    plot.ondblclick=e=>{
        if(e.target!==canvas)return;
        const [x,y]=xy(e);
        if(x>=left&&x<=right&&y>=9&&y<=bottom)newBand(F(x),(zero-y)/scale);
    };
    listen($('.ld-enable'),()=>toggle(keys[selected]));
    listen($('.ld-peak'),()=>{send('reset_peak',1);v.reset_peak=0;maxOut.fill(-100);schedule();});
    // A native modal escapes the board's transform and clipping. The pedal,
    // sockets and host bindings stay in place, with just one canvas and timer.
    const expand=$('.ld-expand'),view=document.createElement('dialog');
    if(typeof view.showModal==='function'&&typeof ResizeObserver==='function'){
        view.className='ld-view';
        view.setAttribute('aria-label','Luode EQ');
        root.after(view);
        expand.hidden=false;
        function fit(){
            if(!view.open)return;
            const w=view.clientWidth,h=view.clientHeight;
            if(!w||!h)return;
            const s=Math.min(1.10,w/956,h/568);
            root.style.width=w/s+'px';root.style.height=h/s+'px';
            root.style.transform='scale('+s+')';
            const pw=plot.clientWidth,ph=plot.clientHeight;
            // Bound the backing buffer on high-resolution screens.
            const ratio=Math.min(2,Math.sqrt(8000000/(pw*ph)),8192/pw,8192/ph);
            sizeGraph(pw,ph,ratio);
        }
        const resize=new ResizeObserver(fit);
        function label(open){
            expand.setAttribute('aria-expanded',String(open));
            expand.title=open?'Return to pedalboard (Esc)':'Expand editor';
            expand.setAttribute('aria-label',expand.title);
        }
        function restore(){
            if(root.parentNode!==view)return;
            resize.disconnect();
            const first=+slider.value;
            if(view.open)view.close();
            view.before(root);
            root.style.width=root.style.height=root.style.transform='';
            sizeGraph(896,304,2);showIndex(first);label(false);
            expand.focus({preventScroll:true});
        }
        listen(expand,()=>{
            if(view.open){restore();return;}
            const first=+slider.value;
            view.append(root);
            try{view.showModal();}catch(e){restore();return;}
            label(true);fit();showIndex(first);resize.observe(view);
            expand.focus({preventScroll:true});
        });
        view.oncancel=e=>{e.preventDefault();restore();};
        view.onclose=()=>{if(!view.open)restore();};
        // Keep board shortcuts and dragging inactive during modal edits.
        for(const name of ['keydown','keyup','pointerdown','mousedown','touchstart','click','dblclick'])
            view.addEventListener(name,e=>e.stopPropagation());
        view.addEventListener('wheel',e=>{e.stopPropagation();e.preventDefault();},{passive:false});
    }
    state.spectrumFrame=frame=>{
        // Read-only patch:Set, 2 header values followed by two complete traces.
        // Never mix an old source or malformed payload into a newer selection.
        const n=centers.length;
        if(!Array.isArray(frame)||frame.length!==2+2*n||frame[0]!==1||
           !v.spectrum||frame[1]!==v.spectrum||v[':bypass']||!frame.every(Number.isFinite))return;
        for(let i=0;i<n;i++) {
            v[meterKey('fft',i)]=clamp(frame[2+i],-100,24);
            v[meterKey('post',i)]=clamp(frame[2+n+i],-100,24);
        }
        schedule();
    };
    state.update=(k,x)=>{
        if(!Number.isFinite(x))return;
        if(spec[k]) {
            x=clamp(x,spec[k][0],spec[k][1]);
            if(spec[k][4]||k.endsWith('_on'))x=Math.round(x);
        }
        if(v[k]===x)return;
        v[k]=x;
        if(k==='spectrum'||k===':bypass')state.clearGraph();
        if(/^b[0-9]+_(position|on)$/.test(k))arrange();
        // Let the host deliver the new control value before the first Get.
        if(k==='spectrum'||k===':bypass')queueMicrotask(requestFrame);
        if(spec[k]||k===':bypass')controls();else schedule();
    };
    event.ports.forEach(p=>{if(Number.isFinite(p.value))v[p.symbol]=p.value;});
    resetView();arrange();controls();
    observe.observe(canvas);
}
