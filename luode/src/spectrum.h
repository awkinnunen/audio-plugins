// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "ports.h"
#include "filters.h"
#include <stdint.h>
#include <string.h>
#if defined(__aarch64__)
#include <arm_neon.h>
#endif

// Pack L + i R. The short full-rate frame and the longer, decimated bass
// frame end together. Interleave work with audio instead of running a whole
// transform at a block boundary. All buffers are private to the analyser.
enum {
    NFFT=4096, HALF=NFFT/2, ZOOM=512, BASS_BANDS=9, MAX_DECIM=64,
    FIR_PHASES=8, MAX_TAPS=FIR_PHASES*MAX_DECIM,
    BATCH=256, PERIOD=32, MAIN_END=PERIOD*(HALF/BATCH)*12,
    WINDOW_END=MAIN_END+ZOOM/8, BASS_END=WINDOW_END+PERIOD*(ZOOM/2/BATCH)*9,
    READ_END=BASS_END+HALF/4, LEVEL_START=READ_END+ZOOM/2/4
};
_Static_assert(LEVEL_START+FFT_BANDS<=NFFT,"Analysis must finish before the next hop");
typedef struct {float re,im;} Pair;
typedef struct {
    Pair rot[NFFT];
    float window[NFFT], fir[MAX_TAPS/2];
    uint16_t reverse[NFFT];
    uint8_t band[HALF], low_band[ZOOM/2];
    int decim;
} SpectrumPlan;
typedef struct Spectrum {
    const SpectrumPlan *plan;
    const struct Spectrum *reference;
    Pair buf[2][NFFT], delay[2*MAX_TAPS], history[2*ZOOM], low[ZOOM], input[PERIOD];
    float power[FFT_BANDS], pending[FFT_BANDS], db[FFT_BANDS];
    int head, frame, fill, pos, source;
    bool ready, matching, silent, reuse, updated;
    unsigned silent_frames;
} Spectrum;

static void analyser_reset(Spectrum *s,int source) {
    s->ready=s->updated=false;
    s->silent_frames=0;
    s->reuse=false;
    s->fill=s->pos=s->head=0;
    s->source=source;
    if(source) {
        memset(s->delay,0,sizeof(s->delay));
        memset(s->history,0,sizeof(s->history));
    }
    for(int j=0;j<FFT_BANDS;j++)s->db[j]=-100;
}

// Geometric boundaries split the displayed third-octave bands. The two
// transforms never contribute to the same meter.
static int band_for(double f,bool bass) {
    if(f<17.8||f>22000)return FFT_BANDS;
    int b=0;
    while(b+1<FFT_BANDS && f*f>centers[b]*centers[b+1])b++;
    return (b<BASS_BANDS)==bass?b:FFT_BANDS;
}
static void analyser_init(SpectrumPlan *s,Spectrum *main,Spectrum *post,double rate) {
    main->plan=post->plan=s;
    main->reference=NULL;
    post->reference=main;
    analyser_reset(main,0);
    analyser_reset(post,0);
    s->decim=rate>=72000?64:32;
    for(int i=0;i<NFFT;i++) {
        unsigned r=0;
        for(int j=1;j<NFFT;j*=2)r=2*r+((i&j)!=0);
        s->reverse[i]=r;
        const double a=TAU*i/NFFT;
        s->window[i]=(1-cos(a))*2/NFFT;
        if(i>=HALF)continue;
        s->band[i]=band_for(rate*i/NFFT,false);
        if(i<ZOOM/2)s->low_band[i]=band_for(rate*i/(s->decim*ZOOM),true);
    }
    for(int h=1;h<=HALF;h*=2)for(int j=0;j<h;j++) {
        const double a=TAU*j/(h*2);
        s->rot[h+j]=(Pair){cos(a),-sin(a)};
    }
    // Blackman-Harris windowed sinc. Only the part below the 125/160 Hz
    // boundary is used. Calculate one symmetric half, with unity DC gain.
    const int taps=FIR_PHASES*s->decim;
    double sum=0;
    for(int j=0;j<taps/2;j++) {
        double x=j+.5-taps*.5, a=TAU*x/taps, u=TAU*.44*x/s->decim;
        double win=.35875+.48829*cos(a)+.14128*cos(2*a)+.01168*cos(3*a);
        s->fir[j]=win*sin(u)/u;
        sum+=2*s->fir[j];
    }
    for(int j=0;j<taps/2;j++)s->fir[j]/=sum;
}

// FIR decimator. Keep a mirrored delay line to read contiguous pairs and
// compute only the outputs we use (one stereo sample per 32 at 48 kHz).
static inline void decimate(Spectrum *s,int t) {
    const int d=s->plan->decim, n=FIR_PHASES*d, i=t&(n-1);
    if((t+PERIOD)&(d-1))return;
    const Pair *x=s->delay+i+PERIOD;
    // Separate accumulators let the compiler vectorize without relaxing
    // floating-point rules in the equaliser.
    Pair acc[4]={{0}};
#if defined(__aarch64__)
    // Two stereo pairs per register. Keep the four independent sums in
    // their original order so the readings agree with the scalar host.
    float32x4_t a=vdupq_n_f32(0),b=a;
    for(int j=0;j<n/2;j+=4) {
        float32x4_t l0,l1,r0,r1;
        memcpy(&l0,x+j,16);memcpy(&l1,x+j+2,16);
        memcpy(&r0,x+n-j-2,16);memcpy(&r1,x+n-j-4,16);
        float32x4_t w=vld1q_f32(s->plan->fir+j);
        float32x4_t x0=vaddq_f32(l0,vextq_f32(r0,r0,2));
        float32x4_t x1=vaddq_f32(l1,vextq_f32(r1,r1,2));
        a=vaddq_f32(a,vmulq_f32(x0,vzip1q_f32(w,w)));
        b=vaddq_f32(b,vmulq_f32(x1,vzip2q_f32(w,w)));
    }
    memcpy(acc,&a,16);memcpy(acc+2,&b,16);
#else
    for(int j=0;j<n/2;j+=4)for(int k=j;k<j+4;k++) {
        acc[k&3].re+=(x[k].re+x[n-1-k].re)*s->plan->fir[k];
        acc[k&3].im+=(x[k].im+x[n-1-k].im)*s->plan->fir[k];
    }
#endif
    Pair y={0};
    for(int j=0;j<4;j++){y.re+=acc[j].re; y.im+=acc[j].im;}
    s->history[s->head]=y;
    s->head=(s->head+1)&(2*ZOOM-1);
}

// Both radix-2 transforms share the same twiddle and bit-reversal tables.
// At most BATCH butterflies in a call. No divisions inside the FFT loop.
static inline void fft_batch(Pair *restrict buf,const Pair *restrict rot,int n,int block) {
    const int chunks=n/(2*BATCH), stage=block/chunks;
    const int first=(block%chunks)*BATCH, half=1<<stage;
    const int width=half<BATCH?half:BATCH;
    // Fuse the first two stages without increasing the per-call budget.
    if(stage<2) {
        for(int i=block*BATCH;i<(block+1)*BATCH;i+=4) {
            Pair l=buf[i],r=buf[i+1],u=buf[i+2],v=buf[i+3];
            Pair a={l.re+r.re,l.im+r.im},b={l.re-r.re,l.im-r.im};
            Pair c={u.re+v.re,u.im+v.im},d={u.re-v.re,u.im-v.im};
            buf[i]=(Pair){a.re+c.re,a.im+c.im};
            buf[i+1]=(Pair){b.re+d.im,b.im-d.re};
            buf[i+2]=(Pair){a.re-c.re,a.im-c.im};
            buf[i+3]=(Pair){b.re-d.im,b.im+d.re};
        }
        return;
    }
    for(int start=first;start<first+BATCH;start+=width) {
        int col=start&(half-1);
        Pair *p=buf+2*start-col, *q=p+half;
        for(int j=0;j<width;j++) {
            Pair a=p[j], b=q[j], c=rot[half+col+j];
            Pair v={b.re*c.re-b.im*c.im,b.im*c.re+b.re*c.im};
            p[j]=(Pair){a.re+v.re,a.im+v.im};
            q[j]=(Pair){a.re-v.re,a.im-v.im};
        }
    }
}

static inline float energy(const Pair *buf,int n,int k) {
    Pair a=buf[k],z=buf[n-k];
    return .25f*(a.re*a.re+a.im*a.im+z.re*z.re+z.im*z.im);
}
// A tone halfway between two Hann bins otherwise reads up to 1.42 dB low.
// Estimate the fractional-bin offset at a local peak. The polynomial
// approximates pi*d*(1-d^2)/sin(pi*d) over half a bin without a trig call.
static inline float window_peak(const Pair *buf,int n,int k,float power) {
    float l=energy(buf,n,k-1),r=energy(buf,n,k+1);
    if(power<l||power<r||power<1e-12f)return power;
    l=sqrtf(l); r=sqrtf(r);
    float d=2*(r-l)/(l+2*sqrtf(power)+r);
    float x=fminf(.25f,d*d), gain=1+x*(.644934f+.27f*x);
    return power*gain*gain;
}
static inline void read_bins(Spectrum *s,const Pair *buf,int n,const uint8_t *map,int start) {
    for(int k=start;k<start+4*PERIOD;k++) {
        const int b=map[k];
        if(b==FFT_BANDS)continue;
        float e=energy(buf,n,k);
        if(n==ZOOM)e=window_peak(buf,n,k,e);
        if(e>s->power[b])s->power[b]=e;
    }
}
// The input block is tiny enough to stay hot. Keep the strided window writes,
// decimation and FFT stages out of the equaliser's sample-by-sample loop.
_Static_assert(PERIOD==32 && BATCH==256,"One FFT batch per input group");
_Static_assert(LEVEL_START%PERIOD==0 && (int)FFT_BANDS<=PERIOD,"Meter group");
static void spectrum_block(Spectrum *s,int t) {
    const SpectrumPlan *plan=s->plan;
    const int taps=FIR_PHASES*plan->decim, i=t&(taps-1);
    static const Pair zeros[PERIOD]={{0}};
    if(!t) {
        s->silent=true;
        s->matching=s->reference!=NULL;
    }
    // The input analyser has already received this entire chunk. Its
    // mirrored delay line retains it even in the block-based EQ path.
    if(s->matching&&memcmp(s->input,s->reference->delay+i,sizeof(s->input)))s->matching=false;
    if(s->silent&&memcmp(s->input,zeros,sizeof(s->input)))s->silent=false;
    for(int j=0;j<PERIOD;j++) {
        const float w=plan->window[t+j];
        const Pair x=s->input[j];
        s->delay[i+j]=s->delay[i+j+taps]=x;
        s->buf[s->fill][plan->reverse[t+j]]=(Pair){w*x.re,w*x.im};
    }
    decimate(s,t);
    if(!s->ready)return;
    // The longer window includes FIR history. Keep collecting actual input
    // throughout silence so a new attack needs no warm-up or special reset.
    if(s->silent_frames>=(unsigned)(1+ZOOM*plan->decim/NFFT))return;
    Pair *buf=s->buf[1-s->fill];
    if(t<MAIN_END) {
        if(!s->silent_frames&&!s->reuse)fft_batch(buf,plan->rot,NFFT,t/PERIOD);
    } else if(t<WINDOW_END) {
        for(int j=0;j<8*PERIOD;j++) {
            int k=(t-MAIN_END)*8+j;
            Pair x=s->history[(s->frame+ZOOM+k)&(2*ZOOM-1)];
            float w=plan->window[k*(NFFT/ZOOM)]*(NFFT/ZOOM);
            s->low[plan->reverse[k]/(NFFT/ZOOM)]=(Pair){w*x.re,w*x.im};
        }
    } else if(t<BASS_END) {
        fft_batch(s->low,plan->rot,ZOOM,(t-WINDOW_END)/PERIOD);
    } else if(t<READ_END) {
        if(!s->silent_frames&&!s->reuse)read_bins(s,buf,NFFT,plan->band,4*(t-BASS_END));
    } else if(t<LEVEL_START) {
        // Reuse only a full, bit-identical short window. Each stream still
        // has its own bass history across gain changes and bypass events.
        if(t==READ_END&&s->reuse)
            memcpy(s->power+BASS_BANDS,s->reference->power+BASS_BANDS,
                   (FFT_BANDS-BASS_BANDS)*sizeof(float));
        read_bins(s,s->low,ZOOM,plan->low_band,4*(t-READ_END));
    }
}
static inline void analyse(Spectrum *s,float l,float r) {
    const int t=s->pos++;
    s->input[t&(PERIOD-1)]=(Pair){l,r};
    if((t&(PERIOD-1))==PERIOD-1)spectrum_block(s,t-PERIOD+1);
    if(t>=LEVEL_START&&t<LEVEL_START+FFT_BANDS&&s->ready) {
        const int b=t-LEVEL_START;
        const float e=s->power[b];
        s->pending[b]=e>1e-10f?limit(10*log10f(e),-100,24):-100;
        if(b+1==FFT_BANDS) {
            memcpy(s->db,s->pending,sizeof(s->db));
            s->updated=true;
        }
    }
    if(s->pos==NFFT) {
        s->fill=1-s->fill;
        s->pos=0;
        s->frame=s->head;
        s->reuse=s->matching;
        if(!s->silent)s->silent_frames=0;
        else if(s->silent_frames<1+ZOOM*MAX_DECIM/NFFT)s->silent_frames++;
        s->ready=true;
        memset(s->power,0,sizeof(s->power));
    }
}
