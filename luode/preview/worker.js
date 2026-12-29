// SPDX-License-Identifier: GPL-2.0-or-later
// Transfer one of three reusable blocks directly between worklet and worker.
// Return the same buffer with the spectrum in place of its audio samples.
function analyseBlocks(module,pipe) {
    const api=new WebAssembly.Instance(module).exports;
    api._initialize();api.luode_init();
    const mem=api.memory.buffer;
    const samples=new Float32Array(mem,api.luode_samples(),4096);
    const bins=[0,1].map(i=>new Float32Array(mem,api.luode_bins(i),241));
    const coarse=[0,1].map(i=>new Float32Array(mem,api.luode_coarse(i),31));
    let epoch=-1;
    pipe.onmessage=({data:block})=>{
        samples.set(block.subarray(0,4096));
        block[4098]=api.luode_analyse(block[4097],epoch!==block[4096]);
        epoch=block[4096];
        if(block[4098]){
            block.set(bins[0]);block.set(bins[1],241);
            block.set(coarse[0],482);block.set(coarse[1],513);
        }
        pipe.postMessage(block,[block.buffer]);
    };
}
function startAnalyser(module,node){
    const src=analyseBlocks.toString()+';onmessage=e=>analyseBlocks(e.data.module,e.data.pipe);';
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
    const {port1,port2}=new MessageChannel();
    try {
        const worker=new Worker(url);
        worker.onerror=()=>{
            node.port.postMessage(['scope',null]);
            worker.terminate();
        };
        worker.postMessage({module,pipe:port2},[port2]);
        node.displayWorker=worker;
    } catch(error) {
        // With local workers disabled, run only the display on the UI thread.
        analyseBlocks(module,port2);
    } finally {URL.revokeObjectURL(url);}
    node.port.postMessage(['scope',port1],[port1]);
}
