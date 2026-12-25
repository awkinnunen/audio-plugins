// SPDX-License-Identifier: GPL-2.0-or-later
// Run only our private, muted Linux test browser. No user profile access.
// Percentages are scheduled CPU seconds per second, 100 = one logical CPU.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const tick=+execFileSync('getconf',['CLK_TCK'],{encoding:'utf8'});
const read=name=>fs.readFileSync(name,'utf8');
function sample(pid){
    const table=new Map();
    function visit(id){
        const root='/proc/'+id;
        let threads;
        try{threads=fs.readdirSync(root+'/task');}catch(e){return;}
        const children=new Set();
        for(const tid of threads)try{
            const dir=root+'/task/'+tid;
            const stat=read(dir+'/stat'),n=stat.lastIndexOf(')');
            const comm=stat.slice(stat.indexOf('(')+1,n);
            const fields=stat.slice(n+2).split(' ');
            const cpu=(+fields[11]+ +fields[12])/tick;
            table.set(tid,{pid:id,comm,cpu});
            for(const child of read(dir+'/children').split(' '))if(child)children.add(child);
        }catch(e){/* short lived worker */}
        for(const child of children)visit(child);
    }
    visit(String(pid));return {table,t:performance.now()};
}
async function bench(server,page,name){
    const pid=server.process().pid;
    await page.waitForTimeout(1500);
    const info=()=>page.evaluate(()=>{
        const c=window.testContext;
        const stats=c.playbackStats||c.playoutStats;
        return [c.currentTime, c.baseLatency,c.outputLatency,stats?.toJSON?.()||null,document.querySelector('.error').innerText];
    });
    const first=await info();
    const before=sample(pid);
    await page.waitForTimeout(+process.env.TIME_MS||5000);
    const after=sample(pid);
    const last=await info();
    const summary={worklet:0,worker:0,main:0,total:0};
    const renderer=[...after.table.values()].find(x=>x.comm.includes('Realtime Audio'))?.pid;
    for(const [tid,b] of after.table){
        const a=before.table.get(tid);
        if(!a)continue;
        const pc=(b.cpu-a.cpu)*100000/(after.t-before.t);
        if(b.comm.includes('Realtime Audio'))summary.worklet+=pc;
        else if(b.comm.includes('DedicatedWorker'))summary.worker+=pc;
        else if(tid===renderer)summary.main+=pc;
        summary.total+=pc;
    }
    for(const k of Object.keys(summary))summary[k]=+summary[k].toFixed(2);
    console.log(JSON.stringify({name,...summary,wall:(after.t-before.t)/1000,first,last}));
}
(async()=>{
    const server=await chromium.launchServer({executablePath:process.env.BROWSER_BIN||'/opt/brave.com/brave/brave',headless:true,args:['--mute-audio']});
    const browser=await chromium.connect(server.wsEndpoint());
    try{
        for(const f of process.argv.slice(2)){
            const p=await browser.newPage({viewport:{width:1140,height:800}});
            p.setDefaultTimeout(15000);
            p.on('pageerror',err=>console.error(err.message));
            await p.addInitScript(()=>{window.AudioContext=class extends window.AudioContext {
                constructor(opts){super(opts);window.testContext=this;}
            };});
            await p.goto('file://'+path.resolve(f));await p.locator('.demo:enabled').waitFor();
            await p.locator('.listen').click();
            if(process.env.IDLE){
                for(const n of [3,12]){
                    // Keep the compressor and In+Out running. Reset just the
                    // two shaper controls on each band via the normal UI.
                    if(n===12){
                        await p.locator('.preset').selectOption({index:0});
                        for(let i=3;i<n;i++)await p.locator('.plus').click();
                    }
                    await bench(server,p,f+' '+n+' In+Out active');
                    await p.evaluate(count=>{
                        const bands=document.querySelectorAll('.band');
                        if(bands.length!==count)throw Error('wrong band count');
                        for(const band of bands){
                            band.click();
                            for(const el of document.querySelectorAll('.trans input[type=range]'))
                                el.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
                            if(!document.querySelector('.shaper-idle'))throw Error('expected idle');
                        }
                    },n);
                    await bench(server,p,f+' '+n+' In+Out idle');
                }
                await p.close();continue;
            }
            await bench(server,p,f+' 3 In+Out');
            if(!process.env.SHORT){
                await p.locator('[data-mode="0"]').click();
                await bench(server,p,f+' 3 Off');
                await p.locator('[data-mode="3"]').click();
                for(let i=3;i<12;i++)await p.locator('.plus').click();
                await bench(server,p,f+' 12 In+Out');
            }
            await p.close();
        }
    }finally{await browser.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
