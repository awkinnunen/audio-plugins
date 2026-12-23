// SPDX-License-Identifier: GPL-2.0-or-later
// Private offline preview host. Run the exact LV2 callback in an AudioWorklet.
#include "../src/plugin.c"
static Plugin plugin;
static float io[N_PORTS+256];
float* luode_init(void) {
    plugin.rate=48000;
    plugin.preview=true;
    if(!plugin.spectrum.plan)
        analyser_init(&plugin.plan,&plugin.spectrum,&plugin.post,plugin.rate);
    for(int i=4;i<N_PORTS;i++)if(i!=P_DISPLAY_REQUEST&&i!=P_DISPLAY_NOTIFY)connect_port(&plugin,i,io+i);
    for(int i=0;i<4;i++)connect_port(&plugin,i,io+N_PORTS+(i%2)*128);
    reset(&plugin);
    return io;
}
void luode_display(void) {request_display(&plugin);}
void luode_run(unsigned n) {if(n<=128)run(&plugin,n);}
