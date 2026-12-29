// SPDX-License-Identifier: GPL-2.0-or-later
// Private offline preview host. Run the exact LV2 callback in an AudioWorklet.
#define LUODE_DETAIL
#include "../src/plugin.c"
static Plugin plugin;
static float io[N_PORTS+256];
float* luode_init(void) {
    plugin.rate=48000;
    plugin.preview=true;
    if(!plugin.spectrum.plan) {
        analyser_init(&plugin.plan,&plugin.spectrum,&plugin.post,plugin.rate);
        detail_init(&plugin.resolution,plugin.rate);
    }
    for(int i=4;i<N_PORTS;i++)if(i!=P_DISPLAY_REQUEST&&i!=P_DISPLAY_NOTIFY)connect_port(&plugin,i,io+i);
    for(int i=0;i<4;i++)connect_port(&plugin,i,io+N_PORTS+(i%2)*128);
    reset(&plugin);
    return io;
}
void luode_display(void) {request_display(&plugin);}
float* luode_bins(unsigned post) {return plugin.detail[!!post].db;}
// The worklet can relinquish the spectrum to a second instance without
// changing the meter lease, audio processing or saved spectrum setting.
static int split;
void luode_split(int enabled) {split=enabled;}
int luode_frame(void) {
    if(split)return plugin.meter_left?choice(io[P_SPECTRUM]):0;
    return plugin.high?plugin.spectrum.source:0;
}
void luode_run(unsigned n) {
    if(n>128)return;
    const float mode=io[P_SPECTRUM];
    if(split)io[P_SPECTRUM]=0;
    run(&plugin,n);
    io[P_SPECTRUM]=mode;
}
// Only the display worker uses this memory. It never writes to the
// worklet's module instance. Each hop is exactly 1024 samples at 48 kHz.
enum { HOP=1024 };
static float samples[4][HOP];
float *luode_samples(void){return samples[0];}
float *luode_coarse(int post){return (post?&plugin.post:&plugin.spectrum)->db;}
int luode_analyse(int mode,int restart) {
    if(mode<1||mode>3)return 0;
    if(restart||mode!=plugin.spectrum.source) {
        analyser_reset(&plugin.spectrum,mode);
        analyser_reset(&plugin.post,mode==3?2:0);
        detail_reset(plugin.detail);
        detail_reset(plugin.detail+1);
    }
    const int first=mode==2?2:0;
    for(int j=0;j<HOP;j++) {
        detail_sample(plugin.detail,&plugin.resolution,&plugin.spectrum,samples[first][j],samples[first+1][j]);
        if(mode==3)detail_sample(plugin.detail+1,&plugin.resolution,&plugin.post,samples[2][j],samples[3][j]);
    }
    const int ready=plugin.spectrum.updated&&(mode!=3||plugin.post.updated);
    plugin.spectrum.updated=plugin.post.updated=false;
    return ready;
}
