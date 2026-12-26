// SPDX-License-Identifier: GPL-2.0-or-later
// Drive an actual Guard-enabled bundle without connecting to JACK.
#define main functional_suite
#include "host.c"
#undef main

static void verify_guard(double rate){
    Host x;
    factory(&x,rate);assert(x.p[P_GUARD]==1.f);finish(&x);
    init(&x,rate);config(&x,1);x.p[P_GUARD]=1;
    x.in[0][0]=.5f;x.in[1][0]=-2.f;
    process(&x,1,0);
    assert(x.out[0][0]==.25f&&x.out[1][0]==-1.f);
    assert(x.p[P_GUARD_ACTIVE]==1&&fabsf(x.p[P_PEAK]-6.0206f)<.001f&&fabsf(x.p[P_OUT_METER])<.001f);
    const float pre=x.p[P_PEAK],post=x.p[P_OUT_METER];
    for(int i=0;i<256;i++){x.in[0][i]=.5f;x.in[1][i]=-.25f;}
    unsigned frames=0;
    while(frames<(unsigned)(rate/10)){
        unsigned n=(unsigned)(rate/10)-frames;if(n>127)n=127;
        process(&x,n,0);frames+=n;
        if(frames==(unsigned)(rate/10))assert(fabs(x.out[0][n-1]*2-(1.-.5/exp(1.)))<.00001);
    }
    assert(x.p[P_GUARD_ACTIVE]==1&&x.p[P_PEAK]==pre);
    for(int i=0;i<100;i++)process(&x,128,0);
    assert(!x.p[P_GUARD_ACTIVE]&&x.p[P_PEAK]==pre);
    x.p[P_RESET_PEAK]=1;process(&x,64,0);assert(x.p[P_PEAK]<-5.9f);
    x.p[P_RESET_PEAK]=0;
    for(int i=0;i<256;i++){x.in[0][i]=2.f;x.in[1][i]=.25f;}
    for(int i=0;i<8;i++){
        x.p[P_GUARD]=0;
        for(int j=0;j<4;j++)process(&x,128,0);
        assert(x.out[0][127]==2&&x.p[P_GUARD_ACTIVE]==0);
        x.p[P_GUARD]=1;process(&x,128,0);
        assert(x.out[0][0]==1&&x.out[1][127]==.125f&&x.p[P_OUT_METER]==0);
    }
    x.p[P_ENABLED]=0;
    for(int i=0;i<10;i++)process(&x,256,0);
    assert(x.out[0][0]==2.f&&x.out[1][0]==.25f&&x.p[P_GUARD_ACTIVE]==0);
    finish(&x);
    printf("PASS Guard %.0f Hz, first sample, pre %.4f, post %.4f dBFS, 100 ms release, 200 ms light, reset, toggle, dry bypass\n",rate,pre,post);
}

static float spectrum(int enabled){
    Host x;init(&x,48000);config(&x,1);
    x.p[P_GUARD]=enabled;x.p[P_SPECTRUM]=3;
    float last=-100;
    for(int j=0;j<400;j++){
        for(int i=0;i<256;i++)x.in[0][i]=x.in[1][i]=2.f*sinf((float)((256*j+i)%48)*6.283185307f/48);
        if(process(&x,256,1)){
            float bins[64];
            memcpy(bins,(unsigned char*)&x.buf+sizeof(SpectrumMessage)-8,sizeof(bins));
            last=bins[2+31+17];
        }
    }
    assert(fabsf(x.p[P_PEAK]-6.0206f)<.001f);
    assert(fabsf(x.p[P_OUT_METER]-(enabled?0.f:6.0206f))<.001f);
    finish(&x);
    return last;
}
int main(int argc,char **argv){
    assert(argc==2);
    void *lib=dlopen(argv[1],RTLD_NOW);if(!lib){puts(dlerror());return 2;}
    const LV2_Descriptor *(*get)(uint32_t)=dlsym(lib,"lv2_descriptor");assert(get);
    d=get(0);assert(d&&!strcmp(d->URI,AALLOKKO_URI));
    verify_guard(44100);verify_guard(48000);verify_guard(96000);
    float off=spectrum(0),on=spectrum(1);
    printf("Output spectrum, 1 kHz, off %.4f, on %.4f dB\n",off,on);
    assert(fabsf((off-on)-6.02f)<.04f);
    dlclose(lib);return 0;
}
