// SPDX-License-Identifier: GPL-2.0-or-later
#include "lv2.h"
#include "engine.h"
#include "display.h"
#include <stdlib.h>

typedef struct {
    float *port[N_PORTS];
    float previous[N_PORTS];
    double rate, held;
    bool started;
    Ramp wet;
    Bank bank;
    SpectrumPlan plan;
    Spectrum spectrum,post;
    DisplayIDs ids;
    const LV2_Atom_Sequence *events;
    LV2_Atom_Sequence *notify;
    unsigned display_left;
    bool sync_spectrum;
    bool preview;
} Plugin;

static void reset(LV2_Handle handle) {
    Plugin *x=handle;
    x->started=false;
    x->sync_spectrum=true;
    x->held=0;
    x->display_left=0;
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
    x->display_left=(unsigned)(2.5*x->rate);
}
static inline float sample(float *port,uint32_t i) {
    return port&&isfinite(port[i])?port[i]:0;
}
static inline void meter(Plugin *x,int k,double v) {
    if(x->port[k])*x->port[k]=(float)v;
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
    // Older LV2 hosts may leave the optional event port disconnected.
    // Only the spectrum follows visibility, never the equaliser or detectors.
    if(!source)x->display_left=0;
    else if(x->preview||(x->events&&x->ids.sequence)) {
        if(!x->preview&&display_requested(&x->ids,x->events))request_display(x);
        if(!x->display_left)source=0;
        x->display_left=x->display_left>n?x->display_left-n:0;
    }
    if(source!=x->spectrum.source) {
        x->sync_spectrum=true;
        // Reset both at the same sample, even if one analyser was running.
        analyser_reset(&x->spectrum,source);
        analyser_reset(&x->post,source==3?2:0);
    }
    float *il=x->port[P_IN_L], *ir=x->port[P_IN_R];
    float *ol=x->port[P_OUT_L], *oright=x->port[P_OUT_R];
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
                z[j]=(SamplePair){(l+r)*.5,(l-r)*.5};
                if(source&1)analyse(&x->spectrum,l,r);
            }
            steady(&x->bank,z,count);
            for(unsigned j=0;j<count;j++) {
                double g=ramp(&x->bank.level);
                double a=(z[j].m+z[j].d)*g,b=(z[j].m-z[j].d)*g;
                if(!(fabs(a)<1e30 && fabs(b)<1e30)){a=0;b=0;}
                if(fabs(a)>x->held)x->held=fabs(a);
                if(fabs(b)>x->held)x->held=fabs(b);
                if(source==2)analyse(&x->spectrum,a,b);
                if(source==3)analyse(&x->post,a,b);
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
            if(source&1)analyse(&x->spectrum,l,r);
            if(source==2)analyse(&x->spectrum,a,b);
            if(source==3)analyse(&x->post,a,b);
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
    meter(x,P_PEAK,limit(db(x->held),-100,48));
    const bool frame=source&&x->spectrum.updated&&(source!=3||x->post.updated);
    display_send(&x->ids,x->notify,frame?(unsigned)source:0,x->spectrum.db,x->post.db);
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
LV2_SYMBOL_EXPORT const LV2_Descriptor *lv2_descriptor(uint32_t i) {
    static const LV2_Descriptor d={LUODE_URI,create,connect_port,reset,run,reset,free,NULL};
    return i==0?&d:NULL;
}
