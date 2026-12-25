// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "spectrum.h"

// Desktop/preview only. Three overlapping Hann windows, with one shared
// stereo FFT plan. 48 kHz: 2048 samples at 48, 12 and 3 kHz respectively.
// Use 2x zero padding for interpolating the peaks. At high sample rates the
// top window uses the full FFT and the first decimator changes from 4 to 8.
enum { DETAIL_COUNT=241, SCALES=3, RING=8192, FIR_LEN=16 };
typedef struct {
    float index, weight;
    int first, last;
} LogPoint;
typedef struct {
    LogPoint bin[SCALES][DETAIL_COUNT];
    float fir[2][FIR_LEN*8];
    int step,divisor;
    uint8_t coarse[DETAIL_COUNT];
} DetailPlan;
typedef struct {
    Pair ring[RING],fft[NFFT];
    unsigned write, end, valid, size;
} Window;
typedef struct {
    Window win[SCALES];
    float sum[DETAIL_COUNT],db[DETAIL_COUNT];
    unsigned clock,silent;
} Detail;
_Static_assert(NFFT==4096 && BATCH==256,"revisit overlapping FFT schedule");
static void detail_init(DetailPlan *p,double rate) {
    p->step=rate>=72000?64:32;  // 32 groups per hop
    p->divisor=rate>=72000?8:4;
    for(int stage=0;stage<2;stage++) {
        const int d=stage?4:p->divisor,n=FIR_LEN*d;
        double sum=0;
        for(int i=0;i<n;i++) {
            double x=i+.5-n*.5,a=TAU*x/n,u=TAU*.36*x/d;
            double w=.35875+.48829*cos(a)+.14128*cos(2*a)+.01168*cos(3*a);
            p->fir[stage][i]=(float)(w*sin(u)/u);
            sum+=p->fir[stage][i];
        }
        for(int i=0;i<n;i++)p->fir[stage][i]/=sum;
    }
    const double ratio=pow(1000.,.5/(DETAIL_COUNT-1));
    for(int i=0;i<DETAIL_COUNT;i++) {
        const double f=20.*pow(1000.,(double)i/(DETAIL_COUNT-1));
        double bass=limit((180.-f)/60.,0,1),high=limit((f-520.)/240.,0,1);
        int b=0;
        while(b+1<FFT_BANDS&&f*f>centers[b]*centers[b+1])b++;
        p->coarse[i]=b;
        for(int j=0;j<SCALES;j++) {
            double k=f*NFFT*(j==2?4*p->divisor:j?p->divisor:1)/rate;
            p->bin[j][i]=(LogPoint){(float)k,(float)(j==0?high:j==2?bass:1.-high-bass),
                (int)ceil(k/ratio),(int)floor(k*ratio)};
        }
    }
}
static void detail_reset(Detail *s) {
    for(int j=0;j<SCALES;j++) {
        Window *w=s->win+j;
        w->write=w->end=w->valid=w->size=0;
    }
    s->clock=s->silent=0;
    for(int i=0;i<DETAIL_COUNT;i++)s->db[i]=-100;
}
static inline void store_pair(Window *w,Pair x) {
    w->ring[w->write]=x;
    w->write=(w->write+1)&(RING-1);
    if(w->size<NFFT)w->size++;
}
static inline Pair down(const Window *w,const float *taps,int divisor) {
    Pair y={0};
    unsigned n=FIR_LEN*divisor;
    if(w->size<n)n=w->size;
    for(unsigned j=0;j<n;j++){
        Pair x=w->ring[(w->write-1-j)&(RING-1)];
        y.re+=taps[j]*x.re;y.im+=taps[j]*x.im;
    }
    return y;
}
static inline float detail_power(const Window *w,LogPoint b,bool full) {
    // At low frequencies sample the Hann main lobe at the exact log centre.
    // Higher up, retain the strongest bin in the band, including narrow tones.
    if(b.index<1||b.index>=HALF-1)return 0;
    int k=(int)b.index;
    float f=b.index-k;
    float e=energy(w->fft,NFFT,k)*(1-f)+energy(w->fft,NFFT,k+1)*f;
    for(int j=b.first;j<=b.last&&j<HALF;j++) {
        float a=energy(w->fft,NFFT,j);
        // The unpadded window at 88.2/96 kHz needs the same Hann peak
        // correction as the coarse analyser, at the longer transform size.
        if(full&&j>1&&j<HALF-1&&a>=e)a=window_peak(w->fft,NFFT,j,a);
        if(a>e)e=a;
    }
    return e;
}
// 4 slices per group, per scale. The full FFT is never computed in one
// audio callback at typical block sizes. Ring data stays valid for >1 hop.
static void detail_group(Detail *s,const DetailPlan *p,const SpectrumPlan *plan,
                         unsigned group,Spectrum *legacy) {
    for(int j=0;j<SCALES;j++) {
        Window *w=s->win+j;
        if(group<4) {
            unsigned n=j||p->step==32?NFFT/2:NFFT;
            for(unsigned k=group*1024;k<(group+1)*1024;k++) {
                Pair v={0};
                if(k<n && n-k<=w->valid) {
                    const Pair x=w->ring[(w->end-n+k)&(RING-1)];
                    float a=plan->window[k*(NFFT/n)]*(NFFT/n);
                    v=(Pair){a*x.re,a*x.im};
                }
                w->fft[plan->reverse[k]]=v;
            }
        } else if(group<28) {
            for(int part=0;part<4;part++)fft_batch(w->fft,plan->rot,NFFT,4*(group-4)+part);
        } else {
            const int start=(group-28)*64;
            for(int i=start;i<start+64&&i<DETAIL_COUNT;i++) {
                if(!j)s->sum[i]=0;
                const LogPoint b=p->bin[j][i];
                if(b.weight>0)s->sum[i]+=b.weight*detail_power(w,b,j==0&&p->step==64);
            }
        }
    }
    if(group!=31)return;
    for(int i=0;i<FFT_BANDS;i++)legacy->db[i]=-100;
    for(int i=0;i<DETAIL_COUNT;i++) {
        float e=s->sum[i];
        float db=isfinite(e)&&e>1e-10f?(float)limit(10*log10f(e),-100,24):-100;
        s->db[i]=db;
        int b=p->coarse[i];
        if(db>legacy->db[b])legacy->db[b]=db;
    }
    legacy->updated=true;
}
static inline void detail_sample(Detail *s,const DetailPlan *p,Spectrum *legacy,float l,float r) {
    // Wait out the slowest window, both FIRs, and the pipelined transform.
    // On the next attack restart with empty history without clearing the ring.
    const unsigned tail=4*p->divisor*(NFFT/2+FIR_LEN*2)+96*p->step;
    if(l==0 && r==0) {
        if(s->silent>=tail) {
            if(++s->clock==32u*p->step){s->clock=0;legacy->updated=true;}
            return;
        }
        ++s->silent;
    } else s->silent=0;
    int t=++s->clock;
    store_pair(s->win,(Pair){l,r});
    if(!(t&(p->divisor-1))) {
        store_pair(s->win+1,down(s->win,p->fir[0],p->divisor));
        if(!(t&(4*p->divisor-1)))store_pair(s->win+2,down(s->win+1,p->fir[1],4));
    }
    if(t&(p->step-1))return;
    if(s->win[0].valid)detail_group(s,p,legacy->plan,t/p->step-1,legacy);
    if(t==32*p->step) {
        for(int j=0;j<SCALES;j++){
            Window *w=s->win+j;
            w->end=w->write;w->valid=w->size;
        }
        s->clock=0;
    }
}
