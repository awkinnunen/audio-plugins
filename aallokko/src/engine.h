/*
 * Aallokko Dynamics Shaper. SPDX-License-Identifier: GPL-2.0-or-later
 * Split and compression derived from ZaMultiCompX2 (C) 2014 Damien Zammit
 * and ZaMultiCompX2 Extended by awkinnunen. Independent variable-band engine,
 * transient detectors, parameter smoothing and crossfades, 2026-12-25.
 * Distributed without any warranty. See COPYING and CREDITS.md.
 */
#pragma once
#include "util.h"
#include "level.h"
enum { MAXB=12, STRIDE=12, AUDITION_MODE=7+MAXB*STRIDE, AUDITION_SLOT, EXP_START,
       TUNING_START=EXP_START+MAXB*2, DATA=TUNING_START+MAXB*2
};
#include "audition.h"
#if !defined(AALLOKKO_SCALAR_SPLIT) && defined(__aarch64__)
#include <arm_neon.h>
#define AALLOKKO_PAIRED_SPLIT
#elif !defined(AALLOKKO_SCALAR_SPLIT) && defined(__SSE2__)
#include <emmintrin.h>
#define AALLOKKO_PAIRED_SPLIT
#elif !defined(AALLOKKO_SCALAR_SPLIT) && defined(__wasm_simd128__)
#include <wasm_simd128.h>
#define AALLOKKO_PAIRED_SPLIT
#endif
#ifdef AALLOKKO_PAIRED_SPLIT
typedef struct { double a[2],b[2]; } Split;
#else
typedef struct { double a,b; } Split;
#endif
typedef struct {
    double reduction;
    float quick,body,tail,shape,onset;
    float held;
    unsigned hold;
    bool open;
} Detector;
typedef struct {
    int id,shaper; // -1 active, 0 idle, positive = remaining release frames
    bool compressor; // active ratio or fading out a previous reduction
    bool expand,gate;
    unsigned holdFrames;
    float range,openLevel,closeLevel,peakDecay;
    float makeGain;
    double g,goal,pole,q,feedA,feedB;
    float threshold,ratio,attack,release,knee,floor,makeup,punch,sustain,wet,mix,listen,gain,make;
    float fastK,midK,riseK,fallK,shapeK,onsetK,decayK;
    float sense,senseTarget,attackRatio,tailRatio;
#ifdef AALLOKKO_PAIRED_SPLIT
    Split f;
#else
    Split f[2];
#endif
    Detector mem[2];
} Band;
typedef struct {
    Band b[MAXB];
    int n,det,source;
    // After an edit, only bands still converging remain on the list.
    bool moving;
    unsigned count;
    uint8_t active[MAXB];
    float volume,trim,mono,bass,smooth;
} Bank;
typedef struct {
    Bank current,previous;
    Audition cue;
    unsigned fade,fadeFrames;
    double rate;
    float wet,step;
    bool enabled;
    float gr[MAXB],shape[MAXB],level[MAXB];
} Engine;
static void engine_init(Engine *e,double rate){
    memset(e,0,sizeof(*e));e->rate=rate;e->fadeFrames=(unsigned)(rate*.010);
    e->cue.length=(unsigned)(rate*.012);
    e->step=1.f/(float)(unsigned)(rate*.008);
}
static inline float coeff(float ms,double rate){return 1.f-expf(-1000.f/((float)rate*ms));}
static inline float wet_gain(const Band *b,double dbGain){
    const float d=dbGain*b->mix;
    return d==0.f?1.f:sample_gain(d);
}
static inline bool has_reduction(const Band *b,int det){
    return b->mem[0].reduction!=0||(det==2&&b->mem[1].reduction!=0);
}
static inline void update_sensitivity(Band *b){
    b->attackRatio=1.f+.10f*b->sense;
    b->tailRatio=1.f+.07f*b->sense;
}
// After the wet fade, keep the crossover, a warm level estimate, and
// any detector still needed by the headphone crossfade. The next setup
// reads the original controls from the host, including edits made in OFF.
static inline void bypass_band(Band *b,const Audition *cue){
    const int tap=SLOT_HITS+b->id-1;
    const bool split=cue->target[HITS]||cue->target[tap]||
                     cue->weight[HITS]||cue->weight[tap];
    b->compressor=false;
    b->makeGain=1;
    b->punch=b->sustain=0;
    if(!split)b->shaper=0;
    for(int k=0;k<2;k++){
        Detector *m=b->mem+k;
        m->reduction=0;m->held=0;m->hold=0;m->open=false;m->shape=0;
        if(!split)m->onset=0;
    }
}
// Only automation changes these coefficients. Preserve the reference
// operations and double precision, including during a crossover sweep.
static inline void split_coefficients(Band *u,double g){
    const double t=g*g;
    u->g=g;u->pole=1+1.5*g;u->q=1/(u->pole+t);
    u->feedA=g+.75*t;u->feedB=.75*g+t;
}
// Config has seven global values and twelve sorted groups. The final field
// in each group identifies its physical slot independently of display order.
static void setup(Engine *e,const float *io){
    Bank *p=&e->current;
    const int n=(int)limit(io[0],1,MAXB);
    const bool start=p->n==0;
    bool topology=n!=p->n,solos=false,found=false;
    const int slot=(int)io[AUDITION_SLOT];
    const bool detectorChanged=p->det!=(int)io[1]||p->source!=(int)io[2];
    for(int i=0;i<n;i++){
        const float *a=io+8+i*STRIDE;
        topology|=a[10]!=p->b[i].id;
        solos|=a[9]>.5f;found|=a[10]==slot;
    }
    audition_set(&e->cue,(int)io[AUDITION_MODE],found?slot:0,start);
    // A linked detector has a single state. Materialise its second copy
    // only on entry into Dual Mono (also when topology changes).
    if(p->det!=2&&(int)io[1]==2)
        for(int i=0;i<p->n;i++)p->b[i].mem[1]=p->b[i].mem[0];
    if(!start&&(topology||detectorChanged)){
        e->previous=*p;e->fade=e->fadeFrames;
    }
    if(topology)memset(p,0,sizeof(*p));
    p->moving=!topology;p->count=0;
    p->n=n;p->det=(int)io[1];p->source=(int)io[2];
    p->bass=io[3];p->trim=lin(io[4]);p->smooth=coeff(6,e->rate);
    if(topology){p->volume=p->trim;p->mono=p->bass;}
    float low=20;
    for(int i=0;i<n;i++){
        Band *b=p->b+i;
        const float *a=io+8+i*STRIDE;
        b->id=a[10];
        const float high=io[7+i*STRIDE];
        b->goal=tan(TAU*.5*limit(high,20,14000)/e->rate);
        const bool expand=io[EXP_START+2*i]>.5f&&a[1]>1;
        const bool gate=expand&&a[1]>=20;
        b->ratio=expand?a[1]-1:1-1/a[1];
        if(b->ratio!=0){
            b->threshold=a[0];b->attack=coeff(a[2],e->rate);b->release=coeff(a[3],e->rate);
            if(expand){
                b->range=io[EXP_START+2*i+1];
                b->knee=a[4];
                b->openLevel=lin(b->threshold);
                b->closeLevel=lin(b->threshold-b->knee);
                // Span at least one rectified cycle at the bottom of each band.
                b->holdFrames=(unsigned)(e->rate*(gate||low<122?.025:low<535?.010:.005));
                b->peakDecay=1.f-coeff(15,e->rate);
            }else{
                b->knee=6*a[4]+.01f;b->floor=lin(b->threshold-b->knee*.5f);
            }
        }else{
            // Switching to 1:1 drops the target immediately. Ease out old
            // attenuation with the control smoother, independent of Release.
            b->floor=INFINITY;b->release=p->smooth;
        }
        b->makeup=a[5];b->punch=a[6];b->sustain=a[7];
        b->wet=a[8];b->listen=!solos||a[9]>.5f;
        const float speed=low<122?.42f:low<535?.75f:1.55f;
        // The host maps stable slots to frequency order. At 50/50 both
        // multipliers are exactly one, preserving the original detector.
        const float sens=(float)limit(io[TUNING_START+2*i],0,100);
        b->senseTarget=sens==50?1.f:exp2f((50.f-sens)*(sens<50?.06f:.04f));
        if(topology){b->sense=b->senseTarget;update_sensitivity(b);}
        const float window=(float)limit(io[TUNING_START+2*i+1],0,100);
        const float length=window==50?1.f:exp2f((window-50.f)/25.f);
        b->fastK=coeff(3.78f/speed,e->rate);b->midK=coeff(25.f*length/speed,e->rate);
        b->riseK=coeff(14.87f/speed,e->rate);b->fallK=coeff(160.25f/speed,e->rate);
        b->shapeK=coeff(2.3f,e->rate);
        b->onsetK=coeff(.42f/speed,e->rate);b->decayK=coeff(8.f*length/speed,e->rate);
        if(!topology)p->active[p->count++]=(uint8_t)i;
        if(topology){
            b->mix=b->wet;split_coefficients(b,b->goal);b->gain=b->listen;b->make=b->makeup;
            for(int j=0;!start&&j<e->previous.n;j++)if(e->previous.b[j].id==b->id){
                memcpy(b->mem,e->previous.b[j].mem,sizeof(b->mem));
                b->shaper=e->previous.b[j].shaper;
                b->expand=e->previous.b[j].expand;b->gate=e->previous.b[j].gate;
                break;
            }
        }
        if(expand!=b->expand||gate!=b->gate){
            for(int j=0;j<2;j++){
                Detector *m=b->mem+j;
                m->held=0;m->hold=0;m->open=false;
                if(start&&expand)m->reduction=b->range;
            }
        }
        b->expand=expand;b->gate=gate;
        b->compressor=b->ratio!=0||has_reduction(b,p->det);
        if(b->ratio==0)b->makeGain=wet_gain(b,b->make);
        const bool listen=e->cue.target[HITS]!=0||e->cue.target[SLOT_HITS+b->id-1]!=0;
        if(b->punch!=0||b->sustain!=0||listen){
            // Restart at the local mean level so a held note is not a new hit.
            if(!b->shaper)for(int j=0;j<2;j++){
                Detector *m=b->mem+j;
                m->quick=m->tail=m->body;
                m->shape=m->onset=0;
            }
            b->shaper=-1;
        }else if(b->shaper<0){
            // Let the 12 ms cue fade and the 2.3 ms gain smoother finish.
            b->shaper=(int)(.050*e->rate);
        }
        if(!b->wet&&!b->mix)bypass_band(b,&e->cue);
        low=high;
    }
}
// The two Extended SVF outputs sum to the original input. Use the residual
// as the next band's input so a neutral bank reconstructs at every split.
#if defined(AALLOKKO_PAIRED_SPLIT) && defined(__aarch64__)
// Pair L/R in 64-bit lanes, preserving the scalar operation order.
static inline void split_pair(Band *c,float *left,float *right){
    // Build the lane pair in registers. A temporary array caused two
    // stack stores and a dependent reload in each split on Dwarf GCC 6.
    const float32x2_t input=vset_lane_f32(*right,vdup_n_f32(*left),1);
    const float64x2_t x=vcvt_f64_f32(input);
    const float64x2_t a=vld1q_f64(c->f.a),b=vld1q_f64(c->f.b);
    const float64x2_t u=vmulq_n_f64(vaddq_f64(vsubq_f64(vmulq_n_f64(a,c->pole),
        vmulq_n_f64(b,c->g)),vmulq_n_f64(x,c->feedA)),c->q);
    const float64x2_t v=vmulq_n_f64(vaddq_f64(vaddq_f64(vmulq_n_f64(a,c->g),b),
        vmulq_n_f64(x,c->feedB)),c->q);
    const float64x2_t aa=vsubq_f64(vaddq_f64(u,u),a),bb=vsubq_f64(vaddq_f64(v,v),b);
    const float64x2_t zero=vdupq_n_f64(0),tiny=vdupq_n_f64(1.e-25);
    vst1q_f64(c->f.a,vbslq_f64(vcagtq_f64(tiny,aa),zero,aa));
    vst1q_f64(c->f.b,vbslq_f64(vcagtq_f64(tiny,bb),zero,bb));
    const float32x2_t y=vcvt_f32_f64(v);
    *left=vget_lane_f32(y,0);*right=vget_lane_f32(y,1);
}
#elif defined(AALLOKKO_PAIRED_SPLIT) && defined(__wasm_simd128__)
// Match the SSE2 operation order and clear tiny state in each lane.
typedef double SplitPair __attribute__((vector_size(16)));
static inline void split_store(double *dst,SplitPair v) {
    const v128_t small=wasm_f64x2_lt(wasm_f64x2_abs((v128_t)v),wasm_f64x2_splat(1.e-25));
    wasm_v128_store(dst,wasm_v128_andnot((v128_t)v,small));
}
static inline void split_pair(Band *c,float *left,float *right){
    const SplitPair x={*left,*right};
    const SplitPair a=(SplitPair)wasm_v128_load(c->f.a),b=(SplitPair)wasm_v128_load(c->f.b);
    const SplitPair u=(c->pole*a-c->g*b+c->feedA*x)*c->q;
    const SplitPair v=(c->g*a+b+c->feedB*x)*c->q;
    split_store(c->f.a,u+u-a);
    split_store(c->f.b,v+v-b);
    *left=(float)v[0];*right=(float)v[1];
}
#elif defined(AALLOKKO_PAIRED_SPLIT)
// SSE2 is part of the baseline x86-64 instruction set.
static inline void split_pair(Band *c,float *left,float *right){
    const __m128d x=_mm_set_pd(*right,*left);
    const __m128d a=_mm_loadu_pd(c->f.a),b=_mm_loadu_pd(c->f.b);
    const __m128d g=_mm_set1_pd(c->g),q=_mm_set1_pd(c->q);
    const __m128d u=(_mm_set1_pd(c->pole)*a-g*b+_mm_set1_pd(c->feedA)*x)*q;
    const __m128d v=(g*a+b+_mm_set1_pd(c->feedB)*x)*q;
    const __m128d aa=u+u-a,bb=v+v-b;
    const __m128d sign=_mm_set1_pd(-0.),tiny=_mm_set1_pd(1.e-25);
    _mm_storeu_pd(c->f.a,_mm_andnot_pd(_mm_cmplt_pd(_mm_andnot_pd(sign,aa),tiny),aa));
    _mm_storeu_pd(c->f.b,_mm_andnot_pd(_mm_cmplt_pd(_mm_andnot_pd(sign,bb),tiny),bb));
    const __m128 y=_mm_cvtpd_ps(v);
    *left=y[0];*right=y[1];
}

#else
static inline float split(Split *s,const Band *c,double x){
    const double a=s->a,b=s->b;
    const double u=(c->pole*a-c->g*b+c->feedA*x)*c->q;
    const double v=(c->g*a+b+c->feedB*x)*c->q;
    s->a=2*u-a;s->b=2*v-b;
    if(fabs(s->a)<1.e-25)s->a=0;
    if(fabs(s->b)<1.e-25)s->b=0;
    return (float)v;
}
#endif
// Stop on a fixed point, never snap a moving filter or envelope to target.
static inline bool advance(float *x,float target,float k){
    const float old=*x;
    *x=follow(old,target,k);
    return old!=*x;
}
static void smooth_controls(Bank *p){
    const float k=p->smooth;
    bool global=advance(&p->mono,p->bass,k);
    global|=advance(&p->volume,p->trim,k);
    unsigned remaining=0;
    for(unsigned i=0;i<p->count;i++){
        const int j=p->active[i];
        Band *u=p->b+j;
        bool changed=false;
        if(j+1<p->n){
            double next=u->g+(u->goal-u->g)*k;
            if(next!=u->g){split_coefficients(u,next);changed=true;}
        }
        bool gainChanged=advance(&u->mix,u->wet,k);
        gainChanged|=advance(&u->make,u->makeup,k);
        if(gainChanged&&u->ratio==0)u->makeGain=wet_gain(u,u->make);
        changed|=gainChanged;
        changed|=advance(&u->gain,u->listen,k);
        if(u->sense!=u->senseTarget){
            changed|=advance(&u->sense,u->senseTarget,k);
            update_sensitivity(u);
        }
        if(changed)p->active[remaining++]=(uint8_t)j;
    }
    p->count=remaining;p->moving=global||remaining;
}
static inline float reduction(const Band *b,float amplitude) {
    if(amplitude<=b->floor)return 0;
    const float d=sample_db(amplitude)-b->threshold,k=b->knee;
    if(2*d>=k)return d*b->ratio;
    const float u=d+.5f*k;
    return b->ratio*u*u/(2*k);
}
// Below threshold, 1:N multiplies distance from threshold by N in dB.
// The gate uses Knee as the gap between opening and closing thresholds.
static inline float expansion(const Band *b,Detector *m,float level){
    if(b->gate){
        if(level>=(m->open?b->closeLevel:b->openLevel)){
            m->open=true;m->hold=b->holdFrames;
        }else if(m->hold)--m->hold;
        else m->open=false;
        return m->open?0.f:b->range;
    }
    if(level>=m->held){
        m->held=level;m->hold=b->holdFrames;
    }else if(m->hold)--m->hold;
    else m->held=zap(fmaxf(level,m->held*b->peakDecay));
    if(m->held>=b->openLevel)return 0.f;
    if(m->held==0)return b->range;
    float depth=fmaxf(0,b->threshold-sample_db(m->held));
    if(depth<b->knee){
        const float t=depth/b->knee;
        depth*=t*(2.f-t);
    }
    return fminf(b->range,depth*b->ratio);
}
// The uncompressed band drives both envelope differences. Use longer time
// constants for low bands and gently ignore the noise floor.
static inline void transients(const Band *b,Detector *m,float level){
    m->quick=zap(m->quick+(level-m->quick)*b->fastK);
    m->body=zap(m->body+(m->quick-m->body)*b->midK);
    m->tail=zap(m->tail+(m->body-m->tail)*(m->body>m->tail?b->riseK:b->fallK));
    // A soft split follows the same pre-gain attack detector as Punch.
    float attack=0;
    const float attackRatio=b->attackRatio,tailRatio=b->tailRatio;
    if(m->quick>attackRatio*m->body)
        attack=(m->quick-m->body*attackRatio)/(m->quick+.00012f);
    const float cue=fminf(1,1.8f*attack);
    m->onset=follow(m->onset,cue,cue>m->onset?b->onsetK:b->decayK);
    float change=b->punch*attack;
    if(b->sustain!=0&&m->tail>tailRatio*m->body)
        change+=b->sustain*(m->tail-m->body*tailRatio)/(m->tail+.00012f);
    m->shape=follow(m->shape,change,b->shapeK);
}
// One inexpensive mean per detector is sufficient for a warm restart.
static inline void idle_level(const Band *b,Detector *m,float level){
    m->body=zap(m->body+(level-m->body)*b->riseK);
}
static inline float dynamics(const Band *b,Detector *m,float target){
    // Attack opens an expander or gate, Release closes it.
    const bool attack=(target>m->reduction)!=b->expand;
    m->reduction=smooth_db(m->reduction,target,attack?b->attack:b->release);
    return wet_gain(b,b->make-m->reduction+m->shape);
}
static inline void process(Bank *p,float *a,float *b,Engine *meters,const float *route){
    float l=*a,r=*b,outL=0,outR=0;
    if(p->moving)smooth_controls(p);
    for(int j=0;j<p->n;j++){
        Band *u=p->b+j;
        float x=l,y=r;
        if(j+1<p->n){
#ifdef AALLOKKO_PAIRED_SPLIT
            split_pair(u,&x,&y);
#else
            x=split(u->f,u,l);y=split(u->f+1,u,r);
#endif
            l-=x;r-=y;
        }
        const float L=fabsf(x),R=fabsf(y),peak=fmaxf(L,R);
        Detector *m=u->mem,*right=m+(p->det==2);
        float amplitude=p->source?peak:(L+R)*.5f;
        if(p->det==2){
            if(u->shaper){transients(u,m,L);transients(u,m+1,R);}
            else{idle_level(u,m,L);idle_level(u,m+1,R);}
        }else if(u->shaper)transients(u,m,amplitude);
        else idle_level(u,m,amplitude);

        if(u->compressor){
            if(u->expand){
                if(p->det==2){
                    x*=dynamics(u,m,expansion(u,m,L));
                    y*=dynamics(u,m+1,expansion(u,m+1,R));
                }else{
                    // A shared detector prevents a silent side from closing
                    // the other channel. Respect the selected stereo source.
                    const float g=dynamics(u,m,expansion(u,m,amplitude));
                    x*=g;y*=g;
                }
            }else if(p->det==2){
                x*=dynamics(u,m,reduction(u,L));
                y*=dynamics(u,m+1,reduction(u,R));
            }else{
                float target=p->det==0&&!p->source?(reduction(u,L)+reduction(u,R))*.5f:reduction(u,amplitude);
                float g=dynamics(u,m,target);
                x*=g;y*=g;
            }
            if(meters){
                float gr=p->det==2?fmaxf(m->reduction,right->reduction):(float)m->reduction;
                meters->gr[j]=fmaxf(meters->gr[j],gr*u->mix);
            }
        }else if(u->shaper){
            float g=wet_gain(u,(double)u->make+m->shape);
            x*=g;y*=p->det==2?wet_gain(u,(double)u->make+right->shape):g;
        }else{
            x*=u->makeGain;y*=u->makeGain;
        }
        if(route){
            const int k=u->id-1;
            const float full=route[SUM]*u->gain+route[SLOT_BUS+k];
            const float transient=route[HITS]*u->gain+route[SLOT_HITS+k];
            x*=full+transient*m[0].onset;y*=full+transient*right->onset;
        }else{x*=u->gain;y*=u->gain;}
        if(!j){float d=.5f*(y-x)*p->mono;x+=d;y-=d;}
        outL+=x;outR+=y;
        if(meters){
            meters->shape[j]=m[0].shape*u->mix;
            meters->level[j]=fmaxf(meters->level[j],peak);
        }
    }
    *a=outL*p->volume;*b=outR*p->volume;
}
static inline void engine_tick(Engine *e,float *x,float *y){
    if(!e->enabled&&e->wet==0)return;
    const float l=*x,r=*y;
    audition_tick(&e->cue);
    const float *route=(e->cue.mode||e->cue.remaining)?e->cue.weight:NULL;
    process(&e->current,x,y,e,route);
    if(e->fade){
        float a=l,b=r;
        process(&e->previous,&a,&b,NULL,route);
        const float t=(float)e->fade/e->fadeFrames;
        *x+=(a-*x)*t;*y+=(b-*y)*t;--e->fade;
    }
    if(route){*x+=l*route[DRY];*y+=r*route[DRY];}
    if(e->enabled)e->wet=fminf(1.f,e->wet+e->step);
    else e->wet=fmaxf(0.f,e->wet-e->step);
    if(e->wet<1){
        *x=l+(*x-l)*e->wet;*y=r+(*y-r)*e->wet;
    }
}
// Controls change only at block boundaries. Retire a detector after the
// last block of its release, leaving the hot path free of countdowns.
static inline void end_block(Engine *e,unsigned frames){
    for(int i=0;i<e->current.n;i++){
        Band *b=e->current.b+i;
        if(!b->wet&&!b->mix){
            if(b->compressor||b->shaper)bypass_band(b,&e->cue);
            continue;
        }
        if(b->ratio==0&&b->compressor&&!has_reduction(b,e->current.det))b->compressor=false;
        if(b->shaper<=0)continue;
        if((unsigned)b->shaper>frames)b->shaper-=(int)frames;
        // Rapid changes can restart the fade from partially mixed cues.
        // Retire only when no remaining route still taps this detector.
        else if(!e->cue.remaining||(!e->cue.weight[HITS]&&!e->cue.weight[SLOT_HITS+b->id-1])){
            b->shaper=0;
            for(int j=0;j<2;j++)b->mem[j].shape=b->mem[j].onset=0;
        }
    }
}
static inline void clear_meters(Engine *e){
    memset(e->gr,0,sizeof(e->gr));
    memset(e->level,0,sizeof(e->level));
}
