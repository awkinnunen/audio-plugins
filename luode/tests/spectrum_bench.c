// A/B the optional spectrum display against 0.3.0 on one native CPU thread.
// Warm up each case, alternate version order, time only the LV2 callbacks.
#define _POSIX_C_SOURCE 200809L
#include <time.h>
#include <stdio.h>
#include <assert.h>
#include <math.h>
#include <dlfcn.h>
#include <string.h>
#include "lv2.h"
#include "ports.h"

enum { BLOCK=128, LOOPS=4096, ROUNDS=11 };
static double timer(void) {
    struct timespec ts;
    clock_gettime(CLOCK_THREAD_CPUTIME_ID,&ts);
    return ts.tv_sec*1e9+ts.tv_nsec;
}
int main(int argc,char **argv) {
    assert(argc==3);
    float audio[4][BLOCK],ports[2][N_PORTS]={{0}};
    for(int j=0;j<BLOCK;j++){audio[0][j]=.5*sin(j*.0123);audio[1][j]=.5*cos(j*.314);}
    const LV2_Descriptor *d[2];
    LV2_Handle h[2];
    void *lib[2];
    for(int v=0;v<2;v++) {
        lib[v]=dlopen(argv[1+v],RTLD_NOW|RTLD_LOCAL);
        assert(lib[v]);
        LV2_Descriptor_Function descriptor=(LV2_Descriptor_Function)dlsym(lib[v],"lv2_descriptor");
        assert(descriptor);
        d[v]=descriptor(0);
        assert(d[v]&&!strcmp(d[v]->URI,LUODE_URI));
        h[v]=d[v]->instantiate(d[v],48000,"./",NULL);
        assert(h[v]);
        for(int i=0;i<4;i++)d[v]->connect_port(h[v],i,audio[i]);
        for(int i=4;i<(v?P_DISPLAY_REQUEST:P_FFT_20HZ);i++)d[v]->connect_port(h[v],i,ports[v]+i);
        for(int i=0;i<N_INPUTS;i++)ports[v][bounds[i].port]=bounds[i].initial;
        d[v]->activate(h[v]);
    }
    for(int n=-1;n<ROUNDS;n++) {
        for(int mode=0;mode<=3;mode++) {
            if(mode==2)continue;
            double out[2];
            for(int k=0;k<2;k++) {
                int i=n%2?k:1-k;
                ports[i][P_SPECTRUM]=mode;
                for(int j=0;j<512;j++)d[i]->run(h[i],BLOCK);
                double t0=timer();
                for(int j=0;j<LOOPS;j++)d[i]->run(h[i],BLOCK);
                out[i]=(timer()-t0)/BLOCK/LOOPS;
            }
            if(n>=0)printf("%d %d %.5f %.5f\n",n,mode,out[0],out[1]);
        }
    }
    for(int i=0;i<2;i++) {
        d[i]->deactivate(h[i]);d[i]->cleanup(h[i]);dlclose(lib[i]);
    }
}
