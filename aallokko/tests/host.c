// SPDX-License-Identifier: GPL-2.0-or-later
#define _POSIX_C_SOURCE 200809L
#include "display_host.h"
#include "display.h"
#include <assert.h>
#include <stdio.h>
#include <math.h>
#include <stdlib.h>
#include <dlfcn.h>
enum { BS=513 };
static const LV2_Descriptor *d;
typedef struct {
    LV2_Handle h;
    float p[N_PORTS];
    float in[2][BS],out[2][BS];
    FrameRequest req;
    union {LV2_Atom_Sequence seq;uint64_t data[128];} buf;
} Host;
static void factory(Host *x,double rate){
    memset(x,0,sizeof(*x));
    x->h=d->instantiate(d,rate,"",features);assert(x->h);
    for(int i=0;i<N_PORTS;i++)if(bounds[i].input){
        x->p[i]=bounds[i].initial;d->connect_port(x->h,i,x->p+i);
    }
    for(int i=P_DETECTOR;i<=P_LATENCY;i++)d->connect_port(x->h,i,x->p+i);
#ifdef AALLOKKO_HAS_GUARD
    d->connect_port(x->h,P_GUARD_ACTIVE,x->p+P_GUARD_ACTIVE);
#endif
    for(int c=0;c<2;c++){
        d->connect_port(x->h,P_IN_L+c,x->in[c]);d->connect_port(x->h,P_OUT_L+c,x->out[c]);
    }
    d->connect_port(x->h,P_DISPLAY_NOTIFY,&x->buf);
    d->connect_port(x->h,P_DISPLAY_REQUEST,&x->req);
    d->activate(x->h);
}
// Direct DSP tests start from Neutral. Keep the actual factory state in a
// separate test so a preset change cannot hide an error in the host defaults.
static void init(Host *x,double rate){
    factory(x,rate);
#ifdef AALLOKKO_HAS_GUARD
    // Isolate compressor/expander and shaper gain tests from the final limiter.
    x->p[P_GUARD]=0;
#endif
    x->p[P_TRIM]=x->p[P_SPECTRUM]=0;
    for(int i=0;i<3;i++){
        int k=i*B_STRIDE;
        x->p[P_B1_THRESHOLD+k]=-20+i*2;x->p[P_B1_RATIO+k]=1;
        x->p[P_B1_ATTACK+k]=10;x->p[P_B1_RELEASE+k]=80;x->p[P_B1_KNEE+k]=0;
        x->p[P_B1_MAKEUP+k]=x->p[P_B1_PUNCH+k]=x->p[P_B1_SUSTAIN+k]=0;
        x->p[P_B1_SENSITIVITY+2*i]=x->p[P_B1_LENGTH+2*i]=50;
    }
}
static void finish(Host *x){d->deactivate(x->h);d->cleanup(x->h);}
static void config(Host *x,int n){
    for(int i=0;i<12;i++){
        x->p[P_B1_POSITION+i*B_STRIDE]=i<n?i+1:0;
        x->p[P_B1_END+i*B_STRIDE]=i+1<n?20*powf(1000,(i+1.f)/n):14000;
    }
}
static int process(Host *x,unsigned n,int active){
    assert(n<=BS);
    x->req=request(active);
    x->buf.seq.atom.size=sizeof(x->buf)-8;
    x->p[P_LATENCY]=-1;
    d->run(x->h,n);
    assert(x->p[P_LATENCY]==0);
    for(int c=0;c<2;c++)
        for(unsigned j=0;j<n;j++)assert(isfinite(x->out[c][j]));
    for(int i=P_IN_METER;i<P_LATENCY;i++)assert(isfinite(x->p[i]));
    unsigned size=x->buf.seq.atom.size;
    assert(x->buf.seq.atom.type==1);
    if(size==8)return 0;
    assert(size==sizeof(SpectrumMessage)+62*sizeof(float)-8);
    SpectrumMessage m;
    memcpy(&m,&x->buf,sizeof(m));
    assert(m.property==6&&m.version==1&&m.mode==x->p[P_SPECTRUM]&&m.vector.child_type==10);
    return 1;
}
static void flat(double rate){
    Host x;init(&x,rate);float error=0;
    unsigned sizes[]={0,1,16,63,64,127,128,256,513};
    unsigned rng=123;
    for(int n=1;n<=12;n++){
        config(&x,n);
        for(unsigned j=0;j<sizeof(sizes)/sizeof(sizes[0]);j++){
            for(unsigned k=0;k<sizes[j];k++)for(int c=0;c<2;c++){
                rng=rng*1664525u+1013904223u;
                x.in[c][k]=(float)rng/4294967296.f-.5f;
            }
            process(&x,sizes[j],0);
            for(unsigned k=0;k<sizes[j];k++)for(int c=0;c<2;c++)
                error=fmaxf(error,fabsf(x.in[c][k]-x.out[c][k]));
        }
    }
    assert(error<1.e-6f);
    printf("PASS %.0f Hz 1..12 bands, variable blocks, neutral max error %.3g\n",rate,error);
    finish(&x);
}
static void constant(Host *x,float l,float r){
    for(int i=0;i<BS;i++){x->in[0][i]=l;x->in[1][i]=r;}
}
static void detection(void){
    Host a,b;factory(&a,48000);factory(&b,48000);
    assert(a.p[P_TRIM]==1.5f&&a.p[P_B1_PUNCH]==-8.6f&&a.p[P_B1_SUSTAIN]==3.4f);
    assert(a.p[P_B2_PUNCH]==7.1f&&a.p[P_B2_SUSTAIN]==-7.7f);
    assert(a.p[P_B3_PUNCH]==5.6f&&a.p[P_B3_SUSTAIN]==-3.7f);
    assert(a.p[P_B3_THRESHOLD]==-45.1f&&a.p[P_B3_RATIO]==3.7f&&a.p[P_B3_MAKEUP]==8.4f);
    const float tuned[]={60,35,71,79,38,76};
    for(int p=P_B1_SENSITIVITY;p<=P_B12_LENGTH;p++){
        assert(a.p[p]==(p<=P_B3_LENGTH?tuned[p-P_B1_SENSITIVITY]:50));
        a.p[p]=50;d->connect_port(b.h,p,NULL);
    }
    for(int i=0;i<18;i++){
        constant(&a,i%2?.016f:.21f,.01f);constant(&b,i%2?.016f:.21f,.01f);
        process(&a,BS,0);process(&b,BS,0);
        assert(!memcmp(a.out,b.out,sizeof(a.out)));
    }
    finish(&a);finish(&b);
    // Slot 12 is first. Each control must independently change the detector.
    for(int port=P_B12_SENSITIVITY;port<=P_B12_LENGTH;port++){
        init(&a,48000);init(&b,48000);config(&a,0);config(&b,0);
        a.p[P_B12_POSITION]=b.p[P_B12_POSITION]=1;
        a.p[P_B12_PUNCH]=b.p[P_B12_PUNCH]=9;
        b.p[port]=0;float diff=0;
        for(int j=0;j<20;j++){
            constant(&a,.21f,.1f);constant(&b,.21f,.1f);
            process(&a,BS,0);process(&b,BS,0);
            for(int i=0;i<BS;i++)diff=fmaxf(diff,fabsf(a.out[0][i]-b.out[0][i]));
        }
        assert(diff>.002f);finish(&a);finish(&b);
    }
    puts("PASS Drum Focus, null detection ports, slot 12 Sensitivity and Length");
}
static void dynamics(void){
    Host x;init(&x,48000);config(&x,1);constant(&x,.5f,.01f);
    x.p[P_B1_RATIO]=4;x.p[P_B1_THRESHOLD]=-30;x.p[P_B1_ATTACK]=1;
    for(int i=0;i<4;i++)process(&x,BS,0);
    assert(x.p[P_GR1]>17.9f&&x.p[P_GR1]<18.1f&&x.out[0][500]<.067f&&x.out[1][500]<.002f);
    d->activate(x.h);x.p[P_DETECTOR]=2;
    for(int i=0;i<4;i++)process(&x,BS,0);
    assert(fabsf(x.out[1][500]-.01f)<1e-6f);
    x.p[P_ENABLED]=0;
    for(int i=0;i<3;i++)process(&x,BS,0);
    assert(!memcmp(x.in,x.out,sizeof(x.in)));
    assert(x.p[P_PEAK]==-100);
    x.p[P_ENABLED]=1;x.p[P_B1_ON]=0;x.p[P_MONO]=1;
    for(int i=0;i<3;i++)process(&x,BS,0);
    assert(fabsf(x.out[0][500]-.255f)<1e-6f&&fabsf(x.out[1][500]-.255f)<1e-6f);
    x.p[P_MONO]=0;x.p[P_B1_ON]=1;x.p[P_B1_RATIO]=1;
    x.p[P_B1_PUNCH]=10;x.p[P_B1_SUSTAIN]=-10;
    d->activate(x.h);
    process(&x,BS,0);
    assert(x.out[0][350]>.62f&&x.p[P_SHAPE1]>2);
    for(int j=0;j<40;j++)process(&x,BS,0);
    constant(&x,.012f,0);
    for(int j=0;j<9;j++)process(&x,BS,0);
    assert(x.p[P_SHAPE1]<-1&&x.out[0][500]<.011f&&x.out[1][500]==0);
    assert(x.p[P_PEAK]>-6);
    x.p[P_RESET_PEAK]=1;process(&x,BS,0);assert(x.p[P_PEAK]<-35);
    // A band with a high slot number can be first, even with no other slots.
    config(&x,0);x.p[P_B12_POSITION]=1;x.p[P_B12_MAKEUP]=6;
    constant(&x,.25f,.125f);
    d->activate(x.h);process(&x,BS,0);
    assert(fabsf(x.out[0][500]-.498816f)<.0001f&&x.p[P_LEVEL12]>-13&&x.p[P_LEVEL1]<-90);
    for(int db=-30;db<=30;db+=6){
        x.p[P_B12_MAKEUP]=db;
        d->activate(x.h);process(&x,BS,0);
        const float gain=powf(10.f,db/20.f);
        assert(fabsf(x.out[0][500]-.25f*gain)<.0001f);
        assert(fabsf(x.out[1][500]-.125f*gain)<.0001f);
        assert(x.p[P_GR12]==0);
    }
    puts("PASS -30 to +30 dB Makeup, stereo, unity ratio, no gain reduction");
    x.p[P_B12_MAKEUP]=6;
    x.p[P_B12_END]=250;x.p[P_B2_POSITION]=2;x.p[P_B2_SOLO]=1;
    d->activate(x.h);
    for(int i=0;i<6;i++)process(&x,BS,0);
    assert(fabsf(x.out[0][500])<1e-6f);
    puts("PASS stereo link, Dual Mono, bypass, Bass Mono, attack, tail, reset, slot 12 and solo");
    finish(&x);
}
static void spectra(void){
    Host x,y;init(&x,48000);init(&y,48000);
    x.p[P_SPECTRUM]=3;
    int frames=0;
    for(int j=0;j<315;j++){
        for(int i=0;i<BS;i++){
            const float m=.3f*sinf(.130899694f*(j*BS+i));
            x.in[0][i]=y.in[0][i]=m;
            x.in[1][i]=y.in[1][i]=-m;
        }
        if(process(&x,BS,j==10)){
            ++frames;assert(j>=10&&j<245);
            float data[62];memcpy(data,(unsigned char*)&x.buf+sizeof(SpectrumMessage),sizeof(data));
            for(int i=0;i<62;i++)assert(isfinite(data[i]));
            if(frames>3)assert(data[17]>-24&&data[17+31]>-24);
        }
        assert(!process(&y,BS,0));assert(!memcmp(x.out,y.out,sizeof(x.out)));
    }
    assert(frames>12);finish(&x);finish(&y);
    printf("PASS %d stereo FFT frames, antiphase 1 kHz, request expiry, identical audio\n",frames);
}
static void monitors(double rate){
    Host m[7];float ma=0,mb=0,err=0,att=0,tail=0;
    for(int k=0;k<7;k++){
        init(&m[k],rate);
        float *p=m[k].p;
        p[P_MONITOR_MODE]=k;p[P_MONITOR_SLOT]=12;
        p[P_B1_POSITION]=2;p[P_B1_END]=1700;p[P_B2_POSITION]=0;
        p[P_B12_POSITION]=1;p[P_B12_END]=250;
        p[P_B12_PUNCH]=4;p[P_B12_SUSTAIN]=-5;p[P_B12_MAKEUP]=1;
        p[P_B1_RATIO]=2.5;p[P_B3_THRESHOLD]=-26;p[P_B3_RATIO]=4;
        p[P_DETECTOR]=2;p[P_TRIM]=-2;p[P_MONO]=1;
    }
    for(int j=0;j<90;j++){
        for(int i=0;i<256;i++){
            int t=i+j*256;
            float a=t%6101<4700?.4f:0;
            m[0].in[0][i]=a*(.8f*sinf(t*.011f)+.15f*cosf(t*.51f));
            m[0].in[1][i]=a*(.47f*sinf(t*.011f)+.24f*cosf(t*.21f));
        }
        for(int k=0;k<7;k++){
            if(k)memcpy(m[k].in,m[0].in,sizeof(m[0].in));
            process(&m[k],256,0);
        }
        for(int c=0;c<2;c++)for(int i=0;i<256;i++){
            float y[7];for(int k=0;k<7;k++)y[k]=m[k].out[c][i];
            err=fmaxf(err,fabsf(y[0]-m[0].in[c][i]-y[6]));
            ma=fmaxf(ma,fabsf(y[0]-y[4]-y[5]));
            mb=fmaxf(mb,fabsf(y[1]-y[2]-y[3]));
            att=fmaxf(att,fabsf(y[2]));tail=fmaxf(tail,fabsf(y[3]));
            assert(fabsf(m[1].out[0][i]-m[1].out[1][i])<1e-6f);
        }
    }
    assert(err<1e-6f&&ma<1e-6f&&mb<1e-6f&&att>.05f&&tail>.05f);
    printf("PASS %.0f Hz slot 12 first: band, all, delta errors %.3g %.3g %.3g\n",rate,mb,ma,err);
    for(int k=0;k<7;k++)finish(&m[k]);
}
static void transitions(void){
    Host x;init(&x,48000);config(&x,1);constant(&x,.5f,-.2f);
    x.p[P_MONITOR_SLOT]=1;
    process(&x,BS,0);float prev=.5f,step=0;
    for(int j=0;j<30;j++){
        x.p[P_MONITOR_MODE]=(j%2)?0:6;
        int n=(j<2||j>27)?610:47;
        for(int i=0;i<n;i++){
            process(&x,1,0);const float y=x.out[0][0];
            step=fmaxf(step,fabsf(y-prev));prev=y;
        }
        if(j==0)assert(prev==0.f);
    }
    assert(step<.0014f&&prev==.5f);
    x.p[P_MONITOR_MODE]=6;
    process(&x,BS,0);process(&x,BS,0);
    assert(x.out[0][500]==0&&x.out[1][500]==0);
    x.p[P_ENABLED]=0;process(&x,BS,0);process(&x,BS,0);
    assert(!memcmp(x.in,x.out,sizeof(x.in)));
    x.p[P_ENABLED]=1;
    d->connect_port(x.h,P_MONITOR_SLOT,NULL);d->connect_port(x.h,P_MONITOR_MODE,NULL);
    process(&x,BS,0);process(&x,BS,0);
    assert(!memcmp(x.in,x.out,sizeof(x.in)));
    printf("PASS rapid monitor switching, max step %.6g, null delta, dry bypass, optional ports\n",step);
    finish(&x);
}
static void robustness(void){
    Host x;init(&x,48000);
    for(int j=0;j<80;j++){
        config(&x,1+j%12);x.p[P_DETECTOR]=j%3;x.p[P_TRIM]=j%2?INFINITY:NAN;
        for(int i=0;i<12;i++){
            const int s=i*B_STRIDE;
            x.p[P_B1_THRESHOLD+s]=-60;x.p[P_B1_RATIO+s]=20;
            x.p[P_B1_END+s]=i%2?1e20f:0;
            x.p[P_B1_MAKEUP+s]=30;x.p[P_B1_PUNCH+s]=12;x.p[P_B1_SUSTAIN+s]=-12;
        }
        x.in[0][10]=NAN;x.in[1][23]=INFINITY;x.in[1][56]=.7f;
        process(&x,BS,0);
    }
    d->activate(x.h);
    config(&x,0);x.p[P_TRIM]=0;x.p[P_B1_RATIO]=1;x.p[P_B1_MAKEUP]=x.p[P_B1_PUNCH]=x.p[P_B1_SUSTAIN]=0;
    constant(&x,.15f,.44f);
    d->connect_port(x.h,P_OUT_L,x.in[0]);d->connect_port(x.h,P_OUT_R,x.in[1]);
    d->run(x.h,BS);assert(x.in[0][0]==.15f&&x.in[1][0]==.44f);
    finish(&x);
    LV2_Handle h=d->instantiate(d,44100,"",NULL);assert(h);
    d->activate(h);d->run(h,0);d->run(h,400);d->deactivate(h);d->cleanup(h);
    puts("PASS malformed controls, null ports, in-place audio and rapid changes");
}
static void gate_and_expander(double rate){
    Host x;init(&x,rate);config(&x,0);
    // Slot 12 is the only band. An unrelated expansion control in slot 1
    // must not take effect when the display order changes.
    x.p[P_B12_POSITION]=1;x.p[P_B12_THRESHOLD]=-20;
    x.p[P_B12_RATIO]=2;x.p[P_B12_EXPAND]=1;x.p[P_B12_RANGE]=60;
    x.p[P_B12_ATTACK]=.5f;x.p[P_B12_RELEASE]=2;x.p[P_B12_KNEE]=0;
    const float quiet=powf(10,-1.5f);
    constant(&x,quiet,quiet);
    for(int i=0;i<80;i++)process(&x,BS,0);
    assert(fabsf(x.out[0][BS-1]-.01f)<1e-5f&&fabsf(x.p[P_GR12]-10)<.005f);
    x.p[P_B12_RANGE]=6;
    for(int i=0;i<48;i++)process(&x,BS,0);
    assert(fabsf(x.out[1][BS-1]-quiet*powf(10,-.3f))<1e-5f);
    // Linked mode follows the louder channel. Dual Mono closes only the
    // right channel. The gate must be closed at startup below threshold.
    x.p[P_B12_RATIO]=20;x.p[P_B12_RANGE]=40;x.p[P_B12_KNEE]=4;
    x.p[P_DETECTOR]=1;x.p[P_LINK]=1;
    d->activate(x.h);process(&x,BS,0);
    assert(fabsf(x.out[1][0]-quiet*.01f)<1e-6f);
    constant(&x,.2f,quiet);
    for(int i=0;i<5;i++)process(&x,BS,0);
    assert(fabsf(x.out[1][BS-1]-quiet)<1e-5f);
    x.p[P_DETECTOR]=2;
    for(int i=0;i<40;i++)process(&x,BS,0);
    assert(fabsf(x.out[1][BS-1]-quiet*.01f)<1e-6f&&fabsf(x.out[0][BS-1]-.2f)<1e-5f);
    constant(&x,.08f,.08f);
    for(int i=0;i<40;i++)process(&x,BS,0);
    assert(fabsf(x.out[0][BS-1]-.08f)<1e-5f&&x.out[1][BS-1]<.001f);
    // A sub-threshold gap shorter than 25 ms does not close the gate.
    constant(&x,quiet,quiet);process(&x,BS,0);
    assert(fabsf(x.out[0][BS-1]-quiet)<1e-5f);
    for(int i=0;i<40;i++)process(&x,BS,0);
    assert(fabsf(x.out[0][BS-1]-quiet*.01f)<1e-6f);
    x.p[P_B12_RATIO]=1;x.p[P_B12_MAKEUP]=6;
    for(int i=0;i<50;i++)process(&x,BS,0);
    assert(x.p[P_GR12]==0&&fabsf(x.out[0][BS-1]-quiet*powf(10,.3f))<1e-5f);
    // A project saved before the new optional ports must still compress.
    d->connect_port(x.h,P_B12_EXPAND,NULL);d->connect_port(x.h,P_B12_RANGE,NULL);
    x.p[P_B12_RATIO]=2;x.p[P_B12_MAKEUP]=0;constant(&x,1,1);
    d->activate(x.h);
    for(int i=0;i<10;i++)process(&x,BS,0);
    assert(fabsf(x.out[0][BS-1]-sqrtf(.1f))<1e-5f);
    printf("PASS %.0f Hz expansion, Range, gate hold, hysteresis, linking, Dual Mono, unity, legacy ports\n",rate);
    finish(&x);
}
// Interleaved float stereo in, processed samples and actual readouts out.
static void track(void){
    Host x;init(&x,48000);
    for(int i=0;i<N_PORTS;i++)if(bounds[i].input)
        assert(fread(x.p+i,sizeof(float),1,stdin)==1);
    float samples[256];
    int block=0;
    while(fread(samples,sizeof(float),256,stdin)==256){
        for(int i=0;i<256;i++)x.in[i%2][i/2]=samples[i];
        float bins[64]={0};
        if(process(&x,128,block++%320==0))
            memcpy(bins,(unsigned char*)&x.buf+sizeof(SpectrumMessage)-8,sizeof(bins));
        for(int i=0;i<256;i++)samples[i]=x.out[i%2][i/2];
        fwrite(samples,sizeof(float),256,stdout);
        fwrite(bins,sizeof(float),64,stdout);
        fwrite(x.p+P_IN_METER,sizeof(float),P_LATENCY-P_IN_METER,stdout);
#ifdef AALLOKKO_HAS_GUARD
        fwrite(x.p+P_GUARD_ACTIVE,sizeof(float),1,stdout);
#endif
    }
    finish(&x);
}
#include "bench.h"
int main(int argc,char **argv){
    assert(argc==2||argc==3);void *so=dlopen(argv[1],RTLD_NOW);if(!so){puts(dlerror());return 2;}
    const LV2_Descriptor *(*get)(uint32_t)=dlsym(so,"lv2_descriptor");
    assert(get&&get(0)&&get(1)==NULL);d=get(0);
    assert(!strcmp(d->URI,AALLOKKO_URI));
    if(argc==3&&!strcmp(argv[2],"bench")){
        benchmark(3,0,0,1);benchmark(3,3,0,1);benchmark(12,3,0,1);benchmark(12,3,4,1);benchmark(12,3,0,0);
        dlclose(so);return 0;
    }
    if(argc==3){track();dlclose(so);return 0;}
    detection();gate_and_expander(44100);gate_and_expander(48000);gate_and_expander(96000);
    flat(44100);flat(48000);flat(88200);flat(96000);dynamics();spectra();monitors(44100);monitors(48000);monitors(96000);transitions();robustness();
    dlclose(so);return 0;
}
