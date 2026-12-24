// SPDX-License-Identifier: GPL-2.0-or-later
// Private LV2 test process on MOD Dwarf. No physical input, output or JACK client.
#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <assert.h>
#include <string.h>
#include <dlfcn.h>
#include <time.h>
#include <math.h>
#include "lv2.h"
#include "ports.h"
#include "../display_host.h"

enum { RATE=48000, FRAMES=240000,
#ifdef BAND_BENCH
       CASES=18,
#else
       CASES=12,
#endif
        MAXCALLS=FRAMES/128, WARM=32768 };
static float input[2][FRAMES],output[2][256],p[N_PORTS],cfg[CASES][N_INPUTS];
static char name[CASES][16];
static uint64_t times[MAXCALLS];
static uint64_t now(void) {
    struct timespec t;
    assert(!clock_gettime(CLOCK_THREAD_CPUTIME_ID,&t));
    return (uint64_t)t.tv_sec*1000000000+t.tv_nsec;
}
static int cmp(const void *x,const void *y) {
    uint64_t a=*(const uint64_t*)x,b=*(const uint64_t*)y;
    return (a>b)-(a<b);
}
static const char *modes[]={"Off","In","Out","In+Out","Hidden"};
static FrameRequest display;
static int use_display;
#ifdef BAND_BENCH
static uint64_t notification[128];
#endif
static void measure(const LV2_Descriptor *api,LV2_Handle h,int c,int fft,int block,int pass,uint64_t overhead) {
    for(int k=0;k<N_INPUTS;k++)p[bounds[k].port]=cfg[c][k];
    p[P_SPECTRUM]=fft==4?3:fft;
    api->activate(h);
    const int blocks=FRAMES/block;
    uint64_t total=0;
    float peak=-100,post=-100;
    double guard=0;
    for(int j=-WARM/block;j<blocks;j++) {
        const int offset=j<0?FRAMES+j*block:j*block;
        for(int i=0;i<2;i++)api->connect_port(h,i,input[i]+offset);
        // Even with Spectrum off, a visible editor renews the In/Out bars.
        if(use_display)display=request(fft<4&&(j+WARM/block)%(43200/block)==0);
#ifdef BAND_BENCH
        if(use_display)notification[0]=sizeof(notification)-8;
#endif
        if(j<0){api->run(h,block);continue;}
        uint64_t start=now();
        api->run(h,block);
        uint64_t delta=now()-start;
        total+=(times[j]=delta>overhead?delta-overhead:0);
        peak=fmaxf(peak,p[P_FFT5]);post=fmaxf(post,p[P_POST5]);
#ifdef BAND_BENCH
        if(use_display && j==blocks-1) {
            if(c && fft!=4)assert(p[P_IN_METER]>-99 && p[P_OUT_METER]>-99);
            else assert(p[P_IN_METER]==-100 && p[P_OUT_METER]==-100);
        }
#endif
        guard+=output[0][j%block]+output[1][block-1-j%block];
    }
    assert(isfinite(guard)&&p[P_LATENCY]==0);
    if(c&&fft&&fft!=4)assert(peak>-80);
    else assert(peak==-100);
    if(c&&fft==3)assert(post>-95);
    else assert(post==-100);
    qsort(times,blocks,sizeof(times[0]),cmp);
    double budget=(double)block*1e9/RATE;
    printf("%d,%d,%s,%s,%.5f,%.5f,%.5f,%.5f,%.5f,%.5f,%.6f\n",pass,block,name[c],modes[fft],
           100*total/blocks/budget,total/1000./blocks,times[blocks/2]/1000.,
           times[blocks*99/100]/1000.,times[blocks-1]/1000.,100.*times[blocks*99/100]/budget,guard);
    fflush(stdout);
    api->deactivate(h);
}
int main(int argc,char **argv) {
    if(argc!=6){fprintf(stderr,"usage: bench library riff.bin block rounds [all|pilot|compare|display|quick]\n");return 2;}
    int block=atoi(argv[3]),rounds=atoi(argv[4]);
    assert((block==128||block==256)&&rounds>=1&&rounds<=12);
    FILE *f=fopen(argv[2],"rb"); assert(f);
    unsigned spec[3];assert(fread(spec,sizeof(spec),1,f)==1);
    assert(spec[0]==CASES&&spec[1]==FRAMES&&spec[2]==N_INPUTS);
    assert(fread(name,sizeof name,1,f)==1);
    assert(fread(cfg,sizeof cfg,1,f)==1);
    assert(fread(input,sizeof input,1,f)==1);
    fclose(f);
    void *lib=dlopen(argv[1],RTLD_NOW|RTLD_LOCAL);
    if(!lib){fprintf(stderr,"%s\n",dlerror());return 2;}
    LV2_Descriptor_Function get=(LV2_Descriptor_Function)dlsym(lib,"lv2_descriptor");assert(get);
    const LV2_Descriptor *api=get(0);
    assert(api&&!strcmp(api->URI,LUODE_URI));
    use_display=!strcmp(argv[5],"display")||!strcmp(argv[5],"quick");
    LV2_Handle h=api->instantiate(api,RATE,"./",use_display?features:NULL); assert(h);
    if(use_display)api->connect_port(h,P_DISPLAY_REQUEST,&display);
#ifdef BAND_BENCH
    if(use_display)api->connect_port(h,P_DISPLAY_NOTIFY,notification);
#endif
    for(int i=4;i<N_PORTS;i++)if(i!=P_DISPLAY_REQUEST&&i!=P_DISPLAY_NOTIFY)api->connect_port(h,i,p+i);
    for(int i=0;i<2;i++)api->connect_port(h,i+2,output[i]);
    uint64_t overhead=UINT64_MAX;
    for(int i=0;i<2000;i++){
        uint64_t start=now(),elapsed=now()-start;
        if(elapsed<overhead)overhead=elapsed;
    }
    fprintf(stderr,"Timer overhead %lu ns, warm-up %d frames, test %d frames\n",(unsigned long)overhead,WARM,(FRAMES/block)*block);
    puts("pass,block,case,spectrum,core_pct,mean_us,median_us,p99_us,max_us,p99_pct,audio_check");
    for(int pass=0;pass<rounds;pass++)for(int j=0;j<CASES;j++){
        int c=(j+5*pass)%CASES;
        int last=use_display?4:3;
        for(int f=0;f<=last;f++){
            int fft=pass%2?last-f:f;
            if(!strcmp(argv[5],"quick")&&((c!=1&&c!=8&&c!=10)||fft==1||fft==2))continue;
            if(!strcmp(argv[5],"pilot")&&(c!=8||fft!=3))continue;
            if(!strcmp(argv[5],"compare")&&(fft!=0&&fft!=3))continue;
            measure(api,h,c,fft,block,pass,overhead);
        }
    }
    api->cleanup(h);
    dlclose(lib);
}
