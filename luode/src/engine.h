// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "ports.h"
#include "filters.h"
#include <string.h>
#if defined(__aarch64__)
#include <arm_neon.h>
#define LUODE_PAIR_DSP
typedef float64x2_t LuodePair;
#define pair_scale vmulq_n_f64
#elif defined(__SSE2__) || defined(__wasm_simd128__)
// GCC and Clang map two double-precision lanes to one 128-bit register.
#define LUODE_PAIR_DSP
typedef double LuodePair __attribute__((vector_size(16)));
static inline LuodePair pair_scale(LuodePair v,double scale) {return v*scale;}
#endif

enum { QUANTUM=32, NB=BAND_COUNT };
#include "automatic.h"
typedef struct { double v, end, step; unsigned left; } Ramp;
static inline void set(Ramp *r,double x,unsigned n) {
    if(r->end==x && n)return;
    r->end=x; r->left=n;
    if(n)r->step=(x-r->v)/n;
    else r->v=x;
}
static inline double ramp(Ramp *r) {
    if(r->left)r->v=--r->left?r->v+r->step:r->end;
    return r->v;
}

typedef struct {
    Filter eq[3], detection, bass;
    Ramp mix[2];
    unsigned count;
    int target,shape,dyn;
    double freq,width,base,applied;
    double threshold,range,slope,attack,release;
    double peak,delta;
    double low_energy,high_energy,balance,balance_rate;
    unsigned hold,hold_time;
    bool configured,automatic;
    Automatic tracker;
} Section;
typedef struct {
    Section sec[NB+2];
    Ramp level;
    unsigned phase,n_det,n_eq;
    Section *det[NB], *active[NB+2];
    bool primed,stereo_auto,stereo_eq,steady;
} Bank;

static inline int choice(float x) {return (int)(x+.5f);}
static inline double db(double x){return x>1e-6?20*log10(x):-120;}
static inline void route(Section *b,bool on,int target,unsigned fade) {
    for(int i=0;i<2;i++)set(&b->mix[i],on&&(target==0||target==i+1),fade);
}
static inline void update_band(Section *b,unsigned n) {
    const double g=limit(b->base+b->delta,-18,18);
    aim(&b->eq[0],tone(b->shape,b->freq,b->width,g),n);
    b->applied=g;
}
static void configure(Section *b,const float *p,const float *mode,double rate,int index,unsigned fade) {
    const bool first=!b->configured;
    const bool on=p[0]>=.5f;
    if(index>=NB) {
        const double f=limit(p[1]/rate,1e-5,.47);
        if(first||b->freq!=f||b->width!=p[2]) {
            b->freq=f; b->width=p[2];
            if(index==NB) {
                b->count=1;
                aim(b->eq,highpass(f,p[2]),fade);
            } else {
                Biquad coef[3];
                lowpass(f,p[2],rate,coef);
                b->count=3;
                for(int i=0;i<3;i++)aim(&b->eq[i],coef[i],fade);
            }
        }
        route(b,on,choice(p[3]),fade);
    } else {
        const int shape=choice(p[1]), target=choice(p[5]), dyn=on?choice(p[6]):0;
        const double f=limit(p[2]/rate,.0002,.47), bw=p[4];
        bool newfilter=first||b->shape!=shape||b->freq!=f||b->width!=bw;
        const bool automatic=mode[0]>=.5f;
        const bool changed_detector=newfilter||b->target!=target||b->dyn!=dyn||b->automatic!=automatic;
        b->automatic=automatic;
        if(changed_detector) {
            b->peak=0; b->hold=0;
            b->low_energy=b->high_energy=b->balance=0;
            if(dyn) {
                memset(&b->detection,0,sizeof(Filter));
                aim(&b->detection,sidechain(shape,f,bw),0);
                if(shape==3) {
                    memset(&b->bass,0,sizeof(Filter));
                    aim(&b->bass,sidechain(1,f,bw),0);
                    b->balance_rate=speed(rate,limit(1000./(f*rate),12,40));
                }
                if(automatic) {
                    auto_init(&b->tracker,rate,f*rate,bw,shape);
                    if(shape==3)b->tracker.nominal=-5.;
                }
            }
        }
        b->tracker.offset=.30*(mode[1]-50.);
        if(!dyn||dyn!=b->dyn||target!=b->target)b->delta=0;
        b->count=1;
        b->target=target; b->dyn=dyn; b->width=bw; b->freq=f; b->shape=shape;
        b->base=p[3]; b->threshold=p[7]; b->range=p[8]; b->slope=1.-1./p[9];
        b->attack=-expm1(-1000.*QUANTUM/(p[10]*rate));
        b->release=-expm1(-1000.*QUANTUM/(p[11]*rate));
        b->hold_time=(unsigned)limit(.6/f,rate*.001,rate*.025);
        if(newfilter || limit(b->base+b->delta,-18,18)!=b->applied)update_band(b,fade);
        route(b,on&&(b->base!=0||dyn),target,fade);
    }
    b->configured=true;
}

static void setup(Bank *s,const float *p,const float *previous,double rate) {
    const unsigned fade=s->primed?(unsigned)(.006*rate):0;
    for(int i=0;i<NB+2;i++) {
        unsigned start=i<NB?band_ports[i].base:P_HP_ON+(i-NB)*4;
        // The disable transition is processed once. The existing mix ramps
        // below continue until the last active sample, even across blocks.
        if(start>=P_B7_ON && p[start]<.5f && (!s->primed||previous[start]<.5f))continue;
        unsigned mode=i<NB?band_ports[i].mode:0;
        Section *b=s->sec+i;
        if(!s->primed||memcmp(p+start,previous+start,(i<NB?B_STRIDE:4)*sizeof(float))||
           (i<NB&&memcmp(p+mode,previous+mode,AUTO_STRIDE*sizeof(float))))
            configure(b,p+start,i<NB?p+mode:NULL,rate,i,fade);
        if(i<NB&&b->dyn&&b->automatic&&b->tracker.speed_percent!=p[band_ports[i].speed])
            auto_timing(&b->tracker,rate,b->freq*rate,b->shape,p[band_ports[i].speed]);
    }
    if(!s->primed||p[P_LEVEL]!=previous[P_LEVEL])set(&s->level,linear(p[P_LEVEL]),fade);
    // Keep filters that are fading or moving in the list until their
    // coefficients have reached the target, including disabled sections.
    s->n_det=s->n_eq=0;
    s->stereo_auto=s->stereo_eq=s->steady=true;
    for(int j=0;j<NB+2;j++) {
        Section *b=s->sec+(j<2?NB+j:j-2);
        if(b->eq[0].left||b->mix[0].left||b->mix[1].left||b->dyn)s->steady=false;
        if(b->dyn) {
            s->det[s->n_det++]=b;
            if(b->target||!b->automatic||b->shape==3)s->stereo_auto=false;
        }
        if(b->mix[0].v||b->mix[1].v||b->mix[0].left||b->mix[1].left||b->eq[0].left) {
            s->active[s->n_eq++]=b;
            if(b->mix[0].left||b->mix[1].left||!b->mix[0].v||!b->mix[1].v)s->stereo_eq=false;
        }
    }
    s->primed=true;
}

static inline void detect(Section *b,double mid,double side) {
    Filter *d=&b->detection;
    // max(|M+S|, |M-S|) = |M|+|S|. One envelope for linked stereo.
    double input=0;
    if(b->target!=2)input+=fabs(tick(&d->c,d->m,mid));
    if(b->target!=1)input+=fabs(tick(&d->c,d->m+1,side));
    if(b->shape==3) {
        // Matched Butterworth high/low detectors. Follow the stronger side
        // with the normal dynamics controller. The signed power contrast
        // below determines direction independently of threshold and range.
        Filter *lo=&b->bass;
        double bass=0;
        if(b->target!=2)bass+=fabs(tick(&lo->c,lo->m,mid));
        if(b->target!=1)bass+=fabs(tick(&lo->c,lo->m+1,side));
        b->low_energy+=bass*bass;
        b->high_energy+=input*input;
        if(bass>input)input=bass;
    }
    if(b->automatic) {
        const double wide=b->target==1?fabs(mid):b->target==2?fabs(side):fabs(mid)+fabs(side);
        auto_sample(&b->tracker,input,wide);
        return;
    }
    if(input>=b->peak||!b->hold) {b->peak=input;b->hold=b->hold_time;}
    else b->hold--;
}
static inline void dynamics(Section *b) {
    double attack=b->attack,release=b->release;
    double d=b->automatic ? automatic_gain(&b->tracker,b->range,fabs(b->delta),&attack,&release)
                          : limit((db(b->peak)-b->threshold)*b->slope,0,b->range);
    if(b->dyn==1)d=-d;
    if(b->shape==3) {
        const double sum=b->low_energy+b->high_energy;
        const double contrast=sum>1e-10?(b->high_energy-b->low_energy)/sum:0;
        b->balance+=b->balance_rate*(contrast-b->balance);
        if(fabs(b->balance)<1e-15)b->balance=0;
        b->low_energy=b->high_energy=0;
        d*=b->balance;
    }
    b->delta+=(fabs(d)>fabs(b->delta)||d*b->delta<0?attack:release)*(d-b->delta);
    if(fabs(b->delta-d)<.00025)b->delta=d;
    const double next=limit(b->base+b->delta,-18,18);
    if(fabs(next-b->applied)>.001 || (b->delta==d&&next!=b->applied)) update_band(b,QUANTUM);
}

static inline void filter(Section *b,double *mid,double *side) {
    const double wm=ramp(b->mix), ws=ramp(b->mix+1);
    if(wm==0&&ws==0) {
        if(b->eq[0].left)for(unsigned j=0;j<b->count;j++)advance(&b->eq[j]);
        return;
    }
    double m=*mid, s=*side;
    for(unsigned j=0;j<b->count;j++) {
        Filter *e=b->eq+j;
        advance(e);
        if(wm)m=tick(&e->c,e->m,m);
        if(ws)s=tick(&e->c,e->m+1,s);
    }
    *mid+=wm*(m-*mid);
    *side+=ws*(s-*side);
}
static inline void sweep(Bank *bank) {
    for(int i=0;i<NB+2;i++) {
        Section *b=bank->sec+i;
        if(b->dyn) {
            dynamics(b);
            quiet(b->detection.m);quiet(b->detection.m+1);
            if(b->shape==3){quiet(b->bass.m);quiet(b->bass.m+1);}
        }
        for(unsigned j=0;j<b->count;j++)for(int k=0;k<2;k++) {
            Memory *m=b->eq[j].m+k;
            if(!b->mix[k].v)*m=(Memory){0};
            else quiet(m);
        }
    }
}
static inline void process(Bank *s,double l,double r,double *out_l,double *out_r) {
    double m=(l+r)*.5, d=(l-r)*.5;
    if(s->stereo_auto) {
        const double wide=fabs(m)+fabs(d);
        for(unsigned i=0;i<s->n_det;i++) {
            Section *b=s->det[i];
            Filter *f=&b->detection;
            const double level=fabs(tick(&f->c,f->m,m))+fabs(tick(&f->c,f->m+1,d));
            auto_sample(&b->tracker,level,wide);
        }
    } else for(unsigned i=0;i<s->n_det;i++)detect(s->det[i],m,d);
    if(s->stereo_eq)for(unsigned i=0;i<s->n_eq;i++) {
        Section *b=s->active[i];
        double w=m,v=d;
        for(unsigned j=0;j<b->count;j++) {
            Filter *e=b->eq+j;
            advance(e);
            w=tick(&e->c,e->m,w);
            v=tick(&e->c,e->m+1,v);
        }
        m+=w-m;
        d+=v-d;
    } else for(unsigned i=0;i<s->n_eq;i++) {
        Section *b=s->active[i];
        if(b->count==1&&!b->mix[0].left&&!b->mix[1].left) {
            Filter *e=b->eq;
            advance(e);
            if(b->mix[0].v)m+=tick(&e->c,e->m,m)-m;
            if(b->mix[1].v)d+=tick(&e->c,e->m+1,d)-d;
        } else filter(b,&m,&d);
    }
    double gain=ramp(&s->level);
    *out_l=(m+d)*gain;
    *out_r=(m-d)*gain;
    if(++s->phase==QUANTUM){s->phase=0;sweep(s);}
}

// Static path. The section coefficients, target and gain stay constant
// until the next host block. Respect the 32-sample state cleanup cadence.
// One interleaved Mid/Side pair. Keep the two lanes together on loads and stores.
typedef union {
    struct { double m,d; };
#if defined(LUODE_PAIR_DSP)
    LuodePair lanes;
#endif
} SamplePair;
#if defined(LUODE_PAIR_DSP)
// Two independent double precision lanes (mid/side). Match tick()'s
// rounding and the final wet blend, including subnormal state cleanup.
typedef struct { LuodePair x,y; } PairMemory;
static inline PairMemory pair_memory(const Filter *f) {
    return (PairMemory){ {f->m[0].x,f->m[1].x}, {f->m[0].y,f->m[1].y} };
}
static inline void store_filter_pair(Filter *f,PairMemory m) {
    f->m[0]=(Memory){m.x[0],m.y[0]};
    f->m[1]=(Memory){m.x[1],m.y[1]};
}
static inline LuodePair pair_tick(const Coef *c,PairMemory *m,LuodePair x) {
    const LuodePair v=pair_scale(x,c->s2)-pair_scale(m->y,c->k2);
    const LuodePair out=pair_scale(x,c->b0)+pair_scale(m->x,c->h1)+pair_scale(m->y,c->h2);
    m->y=pair_scale(v,c->k1)+pair_scale(m->x,c->s1);
    m->x=pair_scale(v,c->s1)-pair_scale(m->x,c->k1);
    return out;
}
#endif

static inline void steady_filter(Filter *f,SamplePair *restrict z,unsigned n,int mode) {
#if defined(LUODE_PAIR_DSP) && !defined(LUODE_SCALAR_BANDS)
    if(mode==0) {
        PairMemory state=pair_memory(f);
        for(unsigned j=0;j<n;j++) {
            const LuodePair dry=z[j].lanes;
            const LuodePair wet=pair_tick(&f->c,&state,dry);
            // The scalar mix rounds twice, even at full wet.
            z[j].lanes=dry+(wet-dry);
        }
        store_filter_pair(f,state);
        return;
    }
#endif
    Memory x=f->m[0],y=f->m[1];
    const Coef c=f->c;
    for(unsigned j=0;j<n;j++) {
        if(mode!=2)z[j].m+=tick(&c,&x,z[j].m)-z[j].m;
        if(mode!=1)z[j].d+=tick(&c,&y,z[j].d)-z[j].d;
    }
    f->m[0]=x;f->m[1]=y;
}
// All three LP stages share the same fade. In steady stereo mode the
// coefficients are fixed and there is only one mix after the full cascade.
#if defined(LUODE_PAIR_DSP) && !defined(LUODE_SCALAR_LP)
// On Cortex-A35, keeping this loop out of the bank lets GCC allocate the
// three stages independently of the rest of the filters. Preserve the exact
// multiply/add order and state representation used during automation.
__attribute__((noinline)) static void steady_lowpass(Filter *eq, SamplePair *restrict z, unsigned n) {
    PairMemory a=pair_memory(eq),b=pair_memory(eq+1),c=pair_memory(eq+2);
    for(unsigned j=0;j<n;j++) {
        const LuodePair dry=z[j].lanes;
        LuodePair wet=pair_tick(&eq[0].c,&a,dry);
        wet=pair_tick(&eq[1].c,&b,wet);
        wet=pair_tick(&eq[2].c,&c,wet);
        z[j].lanes=dry+(wet-dry);
    }
    store_filter_pair(eq,a);store_filter_pair(eq+1,b);store_filter_pair(eq+2,c);
}
#else
static inline void steady_lowpass(Filter *eq, SamplePair *restrict z, unsigned n) {
    Filter *a=&eq[0], *b=&eq[1], *c=&eq[2];
    Memory am=a->m[0], bm=b->m[0], cm=c->m[0];
    Memory as=a->m[1], bs=b->m[1], cs=c->m[1];
    for (unsigned j=0;j<n;++j) {
        double m=z[j].m,d=z[j].d;
        m=tick(&a->c,&am,m);d=tick(&a->c,&as,d);
        m=tick(&b->c,&bm,m);d=tick(&b->c,&bs,d);
        m=tick(&c->c,&cm,m);d=tick(&c->c,&cs,d);
        z[j].m+=m-z[j].m;
        z[j].d+=d-z[j].d;
    }
    a->m[0]=am;a->m[1]=as;
    b->m[0]=bm;b->m[1]=bs;
    c->m[0]=cm;c->m[1]=cs;
}
#endif

// Only active, settled sections reach steady(). Keep the unselected lane
// completely untouched and mix once after all three stages.
static inline void steady_lp_one(Filter *eq, SamplePair *restrict z, unsigned n, unsigned k) {
    Memory a=eq[0].m[k],b=eq[1].m[k],c=eq[2].m[k];
    for(unsigned j=0;j<n;++j) {
        double *p=k?&z[j].d:&z[j].m;
        double w=tick(&eq[0].c,&a,*p);
        w=tick(&eq[1].c,&b,w);
        w=tick(&eq[2].c,&c,w);
        *p+=w-*p;
    }
    eq[0].m[k]=a;eq[1].m[k]=b;eq[2].m[k]=c;
}

static inline void steady(Bank *s,SamplePair *z,unsigned n) {
    for(unsigned i=0;i<s->n_eq;i++) {
        Section *b=s->active[i];
        if(b->count==1) {
            if(b->mix[0].v&&b->mix[1].v)steady_filter(b->eq,z,n,0);
            else steady_filter(b->eq,z,n,b->mix[0].v?1:2);
        } else if (b->count==3 && b->mix[0].v && b->mix[1].v)steady_lowpass(b->eq,z,n);
        else if(b->count==3)steady_lp_one(b->eq,z,n,b->mix[0].v?0:1);
        else for(unsigned j=0;j<n;j++)filter(b,&z[j].m,&z[j].d);
    }
    s->phase+=n;
    if(s->phase==QUANTUM){s->phase=0;sweep(s);}
}
