// Read only MOD-UI telemetry while a separate offline test runs.
const ws=new WebSocket('ws://192.168.51.1/websocket');
const start=performance.now(), initial={};
console.log('ms_since_start,dsp_percent,xruns,memory_percent,cpu_khz,temperature_millicelsius');
ws.onmessage=({data})=>{
    if(typeof data!=='string')return;
    if(data.startsWith('sys_stats ')){
        [initial.mem,initial.freq,initial.temp]=data.split(' ').slice(1).map(Number);
    }
    if(data.startsWith('stats ')){
        let [load,xruns]=data.split(' ').slice(1).map(Number);
        console.log([Math.round(performance.now()-start),load,xruns,initial.mem,initial.freq,initial.temp].join(','));
    }
    if(data.startsWith('data_ready '))ws.send(data);
};
const timer=setTimeout(()=>ws.close(),Number(process.argv[2]||30000));
ws.onclose=()=>clearTimeout(timer);
process.on('SIGTERM',()=>ws.close());
