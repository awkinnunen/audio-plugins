// Adapted for Aallokko Dynamics Shaper, 2026-12-25. GPL-2.0-or-later. See CREDITS.md.
// The interpolation and meter rendering routines below are from Luode EQ 0.9.1.
const v={};
const inputColor='#a4bbff',outputColor='#ff9975',peakColor='#ffd0af';
@@scope@@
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
