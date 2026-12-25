// SPDX-License-Identifier: GPL-2.0-or-later
// Only the LV2 run() call counts, not the test signal or verification.
// Run on the native build. No emulated CPU timings.
#include <time.h>
static double cpu_time(void){
    struct timespec t;
    assert(clock_gettime(CLOCK_THREAD_CPUTIME_ID,&t)==0);
    return t.tv_sec+1e-9*t.tv_nsec;
}
static int compare_times(const void *p,const void *q){
    const double a=*(const double*)p,b=*(const double*)q;
    return (a>b)-(a<b);
}
static void benchmark(int n,int spectrum,int mode,int enabled){
    enum { SAMPLES=128, COUNT=6000 };
    Host x;init(&x,48000);config(&x,n);
    x.p[P_SPECTRUM]=spectrum;x.p[P_ENABLED]=enabled;x.p[P_MONITOR_MODE]=mode;
    for(int j=0;j<n;j++){
        x.p[P_B1_THRESHOLD+B_STRIDE*j]=-36;
        x.p[P_B1_RATIO+B_STRIDE*j]=3;
        x.p[P_B1_PUNCH+B_STRIDE*j]=4;
        x.p[P_B1_SUSTAIN+B_STRIDE*j]=-3;
    }
    unsigned seed=654;
    double elapsed=0,periods[COUNT];
    for(int j=-400;j<COUNT;j++){
        for(int i=0;i<SAMPLES;i++){
            const int pos=(j+400)*SAMPLES+i;
            const float burst=expf(-.0006f*(pos%8000));
            seed=1664525u*seed+1013904223u;
            const float noise=(seed/4294967296.f-.5f)*burst;
            x.in[0][i]=.27f*sinf(.012f*pos)+noise;
            x.in[1][i]=.22f*sinf(.019f*pos)-noise*.4f;
        }
        x.req=request(spectrum&&j%320==0);
        x.buf.seq.atom.size=sizeof(x.buf)-8;
        double then=cpu_time();d->run(x.h,SAMPLES);double delta=cpu_time()-then;
        if(j>=0){periods[j]=delta;elapsed+=delta;}
    }
    qsort(periods,COUNT,sizeof(*periods),compare_times);
    printf("LV2 %d bands FFT=%d monitor=%d enabled=%d CPU %.3f%%, 128 frames p99 %.1f us max %.1f us\n",
           n,spectrum,mode,enabled,100*elapsed*48000/(COUNT*SAMPLES),periods[COUNT*99/100]*1.e6,periods[COUNT-1]*1.e6);
    finish(&x);
}
