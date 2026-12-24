// Display-only regression checks. Sample cubic segments as well as endpoints.
const assert=require('node:assert/strict');
const fs=require('node:fs');
class Trace {
    constructor(){this.segments=[];}
    moveTo(x,y){this.x=x;this.y=y;}
    bezierCurveTo(x1,y1,x2,y2,x3,y3){
        this.segments.push([this.y,y1,y2,y3]);
        this.moveTo(x3,y3);
    }
}
const values=[-20,-6,-37,-16,-31];
const check=new Function('v','centers','Path2D','raw','schedule','setTimeout','clearTimeout',
    fs.readFileSync('gui/scope.js','utf8')+
    `\nreturn {note,pathFor,advance,liveIn,liveOut,maxOut};`);
const view=check({spectrum:3},[20,25,31.5,40,50],Trace,
    (key,i)=>values[i]-(key==='post'?3:0),()=>{},()=>{},()=>{});
assert.equal(view.note(440),'A4 0 ct');
assert.equal(view.note(440*2**((-44+.03)/12)),'C♯1 +3 ct');
assert.equal(view.note(440*2**((-.28)/12)),'A4 -28 ct');
const path=view.pathFor([0,24,52,79,109],values);
for(let i=0;i<4;i++){
    const [a,b,c,d]=path.segments[i];
    assert.equal(a,values[i]);assert.equal(d,values[i+1]);
    if(i>0)assert.equal(a,b);
    if(i<3)assert.equal(c,d);
    for(let j=0;j<=100;j++){
        const t=j/100,u=1-t,y=a*u**3+3*b*t*u*u+3*c*t*t*u+d*t**3;
        assert(y>=Math.min(a,d)-1e-8&&y<=Math.max(a,d)+1e-8);
    }
}
view.advance(1000);
assert.equal(view.liveIn[1],-6);
assert.equal(view.maxOut[1],-9);
values.fill(-60);view.advance(1092);
assert(Math.abs(view.liveOut[1]-(-63+54/Math.E))<1e-8);
view.advance(1650);assert.equal(view.maxOut[1],-9);
view.advance(1900);assert.equal(view.maxOut[1],-15);
values.fill(-4);view.advance(1901);
assert.equal(view.liveIn[1],-4);assert.equal(view.liveOut[1],-7);
assert.equal(view.maxOut[1],-7);
console.log('PASS pitches, bounded cubic peaks, instant attack, 92 ms decay, 650 ms hold and 24 dB/s fall');
