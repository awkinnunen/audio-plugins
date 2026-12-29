// SPDX-License-Identifier: GPL-2.0-or-later
#include "lv2.h"
#include "spectrum.h"
#include "engine.h"
#include "display.h"
#include <stdlib.h>
#ifdef MOD_ASYNC_SCOPE
#include "async_scope.h"
#endif
#ifdef LUODE_DETAIL
#include "detail.h"
#endif

typedef struct {
    float *port[N_PORTS];
    float previous[N_PORTS];
    double rate, held;
    bool started;
    Ramp wet;
    Bank bank;
    SpectrumPlan plan;
#ifdef MOD_ASYNC_SCOPE
    Scope *scope;
#endif
    Spectrum spectrum,post;
    DisplayIDs ids;
    const LV2_Atom_Sequence *events;
    LV2_Atom_Sequence *notify;
    unsigned display_left,meter_left;
    double levels[2];
#ifdef LUODE_DETAIL
    DetailPlan resolution;
    Detail detail[2];
    bool want_detail,high;
    unsigned serial;
#endif
    bool sync_spectrum;
    bool preview;
} Plugin;

static void reset(LV2_Handle handle) {
    Plugin *x=handle;
#ifdef MOD_ASYNC_SCOPE
    scope_reset(x->scope,0);
#endif
    x->started=false;
    x->sync_spectrum=true;
    x->held=0;
    x->display_left=x->meter_left=0;
    x->levels[0]=x->levels[1]=-100;
#ifdef LUODE_DETAIL
    x->high=x->want_detail=false;
#endif
    memset(&x->bank,0,sizeof(Bank));
    analyser_reset(&x->spectrum,0);
    analyser_reset(&x->post,0);
}
static LV2_Handle create(const LV2_Descriptor *d,double rate,const char *path,const LV2_Feature *const *features) {
    (void)d;(void)path;
    if(!(rate>=44100&&rate<=96000))return NULL;
    Plugin *x=calloc(1,sizeof(Plugin));
    if(x){
        x->rate=rate;
        display_map(&x->ids,features);
        analyser_init(&x->plan,&x->spectrum,&x->post,rate);
#ifdef MOD_ASYNC_SCOPE
        if(x->ids.sequence)x->scope=scope_create(&x->plan);
#endif
#ifdef LUODE_DETAIL
        detail_init(&x->resolution,rate);
#endif
    }
    return x;
}
static void connect_port(LV2_Handle h,uint32_t k,void *data) {
    Plugin *x=h;
    if(k==P_DISPLAY_REQUEST)x->events=data;
    else if(k==P_DISPLAY_NOTIFY)x->notify=data;
    else if(k<N_PORTS) {
        x->port[k]=data;
        if((k>=P_FFT0&&k<=P_FFT29)||(k>=P_POST0&&k<=P_POST29)||
           k==P_FFT_20HZ||k==P_POST_20HZ)x->sync_spectrum=true;
    }
}
static inline void request_display(Plugin *x) {
    x->meter_left=x->display_left=(unsigned)(2.5*x->rate);
#ifdef LUODE_DETAIL
    x->want_detail=true;
#endif
}
static inline float sample(float *port,uint32_t i) {
    return port&&isfinite(port[i])?port[i]:0;
}
static inline void meter(Plugin *x,int k,double v) {
    if(x->port[k])*x->port[k]=(float)v;
}
// Stereo sample peaks, before in-place processing and after output gain.
// Release in dB per second, independent of host block size. No FFT required.
static double stereo_peak(float *l,float *r,unsigned n,double last,double rate) {
    double max=0;
    for(unsigned i=0;i<n;++i) {
        double a=fabs(sample(l,i)),b=fabs(sample(r,i));
        if(a>max)max=a;
        if(b>max)max=b;
    }
    const double level=limit(db(max),-100,48),fall=last-32.*n/rate;
    return level>fall?level:fall;
}
static inline void analyse_stream(Plugin *x,int post,float l,float r) {
    Spectrum *s=post?&x->post:&x->spectrum;
#ifdef MOD_ASYNC_SCOPE
    if(x->scope){scope_push(x->scope,post,l,r);return;}
#endif
#ifdef LUODE_DETAIL
    if(x->high) {
        detail_sample(x->detail+post,&x->resolution,s,l,r);
        return;
    }
#endif
    analyse(s,l,r);
}
static void run(LV2_Handle h,uint32_t n) {
    Plugin *x=h;
    const float *enable=x->port[P_ENABLED];
    const bool enabled=!enable||!isfinite(*enable)||*enable>=.5f;
    const float *reset_peak=x->port[P_RESET_PEAK];
    const bool reset_now=reset_peak&&isfinite(*reset_peak)&&*reset_peak>=.5f;
    if(reset_now&&(!x->started||x->previous[P_RESET_PEAK]<.5f))x->held=0;
    set(&x->wet,enabled,x->started?(unsigned)(x->rate*.008):0);
    x->started=true;
    int source=0;
    if(enabled) {
        float p[N_PORTS]={0};
        // Position controls belong to the host/editor. Each new band starts
        // with On, so a dormant slot only needs a single control read.
        for(int j=0;j<DSP_INPUTS;j++) {
            const Spec *s=&bounds[j];
            const unsigned i=s->port;
            float *v=x->port[i];
            p[i]=v&&isfinite(*v)?limit(*v,s->lo,s->hi):s->initial;
            if(j>=EXTRA_INPUTS_AT && (j-EXTRA_INPUTS_AT)%EXTRA_STRIDE==0 &&
               p[i]<.5f && (!x->bank.primed||x->previous[i]<.5f)) {
                j+=EXTRA_STRIDE-1;
                continue;
            }
            // A pre-0.3 host that connects none of a band's new controls
            // should continue processing with the original manual algorithm.
            if(!v&&i>=P_B1_AUTO&&i<=P_B6_AUTO&&(i-P_B1_AUTO)%AUTO_STRIDE==0)p[i]=0;
        }
        source=choice(p[P_SPECTRUM]);
        setup(&x->bank,p,x->previous,x->rate);
        memcpy(x->previous,p,sizeof(p));
    } else x->previous[P_RESET_PEAK]=reset_now;
    // A visible editor may request just the two level bars while Spectrum
    // is Off. Both expire without a UI. Dynamics and the held peak are separate.
    const bool managed=x->preview||(x->events&&x->ids.sequence);
    if(!enabled)x->display_left=x->meter_left=0;
    else if(managed&&!x->preview) {
        int kind=display_requested(&x->ids,x->events);
        if(kind) {
            request_display(x);
#ifdef LUODE_DETAIL
            x->want_detail=kind==2;
#endif
        }
    }
    const bool meters=enabled&&(!managed||x->meter_left)&&(x->port[P_IN_METER]||x->port[P_OUT_METER]);
    x->meter_left=x->meter_left>n?x->meter_left-n:0;
    if(!source)x->display_left=0;
    if(managed&&!x->display_left)source=0;
    x->display_left=x->display_left>n?x->display_left-n:0;
    bool reset_analyser=source!=x->spectrum.source;
#ifdef LUODE_DETAIL
    const bool high=source&&x->want_detail;
    if(high!=x->high)reset_analyser=true;
    x->high=high;
    if(reset_analyser) {
        detail_reset(x->detail);detail_reset(x->detail+1);
    }
#endif
    if(reset_analyser) {
        x->sync_spectrum=true;
        // Reset both at the same sample, even if one analyser was running.
#ifdef MOD_ASYNC_SCOPE
        scope_reset(x->scope,source);
#ifdef LUODE_DETAIL
        if(x->scope&&high) {
            x->scope->resolution=&x->resolution;
            x->scope->output=x->detail;
        }
#endif
#endif
        analyser_reset(&x->spectrum,source);
        analyser_reset(&x->post,source==3?2:0);
    }
    float *il=x->port[P_IN_L], *ir=x->port[P_IN_R];
    float *ol=x->port[P_OUT_L], *oright=x->port[P_OUT_R];
    if(meters)x->levels[0]=stereo_peak(il,ir,n,x->levels[0],x->rate);
    if(!enabled&&!x->wet.left) {
        for(uint32_t i=0;i<n;i++) {
            float l=sample(il,i),r=sample(ir,i);
            if(ol)ol[i]=l;
            if(oright)oright[i]=r;
        }
    } else if(enabled&&!x->wet.left&&x->bank.steady&&x->bank.n_eq) {
        for(unsigned pos=0;pos<n;) {
            SamplePair z[QUANTUM];
            unsigned count=QUANTUM-x->bank.phase;
            if(count>n-pos)count=n-pos;
            for(unsigned j=0;j<count;j++) {
                double l=sample(il,pos+j),r=sample(ir,pos+j);
                z[j]=(SamplePair){.m=(l+r)*.5,.d=(l-r)*.5};
                if(source==1)analyse_stream(x,0,l,r);
            }
            steady(&x->bank,z,count);
            for(unsigned j=0;j<count;j++) {
                double g=ramp(&x->bank.level);
                double a=(z[j].m+z[j].d)*g,b=(z[j].m-z[j].d)*g;
                if(!(fabs(a)<1e30 && fabs(b)<1e30)){a=0;b=0;}
                if(fabs(a)>x->held)x->held=fabs(a);
                if(fabs(b)>x->held)x->held=fabs(b);
                if(source==2)analyse_stream(x,0,a,b);
                if(source==3) {
                    // The steady path reads a whole quantum before filtering.
                    // Queue each pair together, before writing in-place outputs.
                    analyse_stream(x,0,sample(il,pos+j),sample(ir,pos+j));
                    analyse_stream(x,1,a,b);
                }
                if(ol)ol[pos+j]=(float)a;
                if(oright)oright[pos+j]=(float)b;
            }
            pos+=count;
        }
    } else {
        for(uint32_t i=0;i<n;i++) {
            const double l=sample(il,i),r=sample(ir,i);
            double a=l,b=r;
            const double wet=ramp(&x->wet);
            if(wet>0) {
                process(&x->bank,l,r,&a,&b);
                if(wet<1){a=l+wet*(a-l);b=r+wet*(b-r);}
                if(!(fabs(a)<1e30 && fabs(b)<1e30)){a=0;b=0;}
                if(fabs(a)>x->held)x->held=fabs(a);
                if(fabs(b)>x->held)x->held=fabs(b);
            }
            if(source&1)analyse_stream(x,0,l,r);
            if(source==2)analyse_stream(x,0,a,b);
            if(source==3)analyse_stream(x,1,a,b);
            if(ol)ol[i]=(float)a;
            if(oright)oright[i]=(float)b;
        }
    }
    if(!enabled&&!x->wet.left&&x->bank.primed) {
        memset(&x->bank,0,sizeof(Bank)); x->held=0;
    }
    for(int k=0;k<NB;k++) {
        Section *b=x->bank.sec+k;
        meter(x,band_ports[k].delta,b->dyn?b->applied-b->base:0);
        for(unsigned j=0;j<3;j++)
            meter(x,band_ports[k].meters+j,b->dyn&&b->automatic?limit(b->tracker.display[j],-100,48):-100);
    }
    if(meters)x->levels[1]=stereo_peak(ol,oright,n,x->levels[1],x->rate);
    else x->levels[0]=x->levels[1]=-100;
    meter(x,P_IN_METER,x->levels[0]);
    meter(x,P_OUT_METER,x->levels[1]);
    meter(x,P_PEAK,limit(db(x->held),-100,48));
#ifdef MOD_ASYNC_SCOPE
    scope_take(x->scope,&x->spectrum,&x->post);
#endif
    const bool frame=source&&x->spectrum.updated&&(source!=3||x->post.updated);
#ifdef LUODE_DETAIL
    if(x->high) {
        if(frame)x->serial++;
        display_send(&x->ids,x->notify,frame?(unsigned)source:0,x->detail[0].db,x->detail[1].db,DETAIL_COUNT);
    } else
#endif
    display_send(&x->ids,x->notify,frame?(unsigned)source:0,x->spectrum.db,x->post.db,FFT_BANDS);
    // Keep old control outputs for LV2 hosts and the standalone preview. MOD
    // receives one paired notification and does not poll these 62 controls.
    if(frame||x->sync_spectrum) {
        meter(x,P_FFT_20HZ,x->spectrum.db[0]);
        meter(x,P_POST_20HZ,x->post.db[0]);
        for(int k=1;k<FFT_BANDS;k++) {
            meter(x,P_FFT0+k-1,x->spectrum.db[k]);
            meter(x,P_POST0+k-1,x->post.db[k]);
        }
        x->spectrum.updated=x->post.updated=false;
        x->sync_spectrum=false;
    }
    meter(x,P_LATENCY,0);
}
static void cleanup(LV2_Handle handle) {
#ifdef MOD_ASYNC_SCOPE
    scope_destroy(((Plugin *)handle)->scope);
#endif
    free(handle);
}
LV2_SYMBOL_EXPORT const LV2_Descriptor *lv2_descriptor(uint32_t i) {
    static const LV2_Descriptor d={LUODE_URI,create,connect_port,reset,run,reset,cleanup,NULL};
    return i==0?&d:NULL;
}
