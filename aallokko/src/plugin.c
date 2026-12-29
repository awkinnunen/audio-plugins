// Aallokko Dynamics Shaper. SPDX-License-Identifier: GPL-2.0-or-later
#include "lv2.h"
#include "engine.h"
#include "display.h"
#include "spectrum.h"
#ifdef AALLOKKO_HAS_GUARD
#include "guard.h"
_Static_assert(P_GUARD==247&&P_GUARD_ACTIVE==248,"optional guard ports");
#endif
#include <stdlib.h>
#ifdef MOD_ASYNC_SCOPE
#include "async_scope.h"
#endif

_Static_assert((int)B_STRIDE==(int)STRIDE,"slot layout");
_Static_assert(P_B1_POSITION-P_B1_END==11,"slot order");
_Static_assert(P_GR2-P_GR1==3,"meter stride");
_Static_assert(P_B1_SENSITIVITY==223&&P_B12_LENGTH==246,"optional detector controls");
_Static_assert(P_B1_EXPAND==199&&P_B12_RANGE==222,"optional expander controls");
typedef struct {
    float *port[N_PORTS];
    float cached[DATA],held,meters[2],levels[MAXB],gr[MAXB];
    Engine engine;
    bool started,reset_down;
    SpectrumPlan plan;
#ifdef MOD_ASYNC_SCOPE
    Scope *scope;
#endif
    Spectrum main,post;
    DisplayIDs ids;
    const LV2_Atom_Sequence *events;
    LV2_Atom_Sequence *notify;
    unsigned display_left;
#ifdef AALLOKKO_HAS_GUARD
    OutputGuard guard;
    unsigned guard_left;
#endif
} Plugin;

static void reset(LV2_Handle handle) {
    Plugin *x=handle;
#ifdef MOD_ASYNC_SCOPE
    scope_reset(x->scope,0);
#endif
    engine_init(&x->engine,x->engine.rate);
    x->started=x->reset_down=false;
    x->held=0;x->display_left=0;
#ifdef AALLOKKO_HAS_GUARD
    guard_init(&x->guard,x->engine.rate);
    x->guard_left=0;
#endif
    x->meters[0]=x->meters[1]=-100;
    for(int i=0;i<MAXB;i++){x->levels[i]=-100;x->gr[i]=0;}
    analyser_reset(&x->main,0);analyser_reset(&x->post,0);
}
static LV2_Handle create(const LV2_Descriptor *d,double rate,const char *path,const LV2_Feature *const *features) {
    (void)d;(void)path;
    if(!(rate>=44100&&rate<=96000))return NULL;
    Plugin *x=calloc(1,sizeof(Plugin));
    if(x){
        x->engine.rate=rate;
        display_map(&x->ids,features);
        analyser_init(&x->plan,&x->main,&x->post,rate);
#ifdef MOD_ASYNC_SCOPE
        if(x->ids.sequence)x->scope=scope_create(&x->plan);
#endif
        reset(x);
    }
    return x;
}
static void connect_port(LV2_Handle h,uint32_t k,void *data) {
    Plugin *x=h;
    if(k==P_DISPLAY_REQUEST)x->events=data;
    else if(k==P_DISPLAY_NOTIFY)x->notify=data;
    else if(k<N_PORTS)x->port[k]=data;
}
static inline float read_port(const Plugin *x,unsigned k){
    const Spec *s=&bounds[k];
    const float *p=x->port[k];
    return p&&isfinite(*p)?(float)limit(*p,s->lo,s->hi):s->initial;
}
static inline void output(Plugin *x,int k,float val){if(x->port[k])*x->port[k]=val;}
static inline int choice(float f){return (int)(f+.5f);}
// Inactive slots do not renumber any physical connections. Resolve host edits
// with equal positions in slot order and enforce the same spacing as the editor.
static void configure(Plugin *x,float *cfg){
    int order[MAXB],pos[MAXB],n=0;
    for(int j=0;j<MAXB;j++){
        pos[j]=choice(read_port(x,P_B1_POSITION+j*B_STRIDE));
        if(!pos[j])continue;
        int k=n++;
        while(k>0&&pos[order[k-1]]>pos[j]){order[k]=order[k-1];--k;}
        order[k]=j;
    }
    if(!n)order[n++]=0;
    cfg[0]=n;cfg[1]=choice(read_port(x,P_DETECTOR));cfg[2]=choice(read_port(x,P_LINK));
    cfg[3]=choice(read_port(x,P_MONO));cfg[4]=read_port(x,P_TRIM);cfg[5]=choice(read_port(x,P_SPECTRUM));
    cfg[AUDITION_MODE]=choice(read_port(x,P_MONITOR_MODE));
    cfg[AUDITION_SLOT]=choice(read_port(x,P_MONITOR_SLOT));
    double high=14000;
    for(int i=n-2;i>0;i--)high/=1.27;
    double low=20;
    for(int j=0;j<n;j++){
        const int from=P_B1_END+order[j]*B_STRIDE;
        float *b=cfg+7+j*STRIDE;
        b[0]=j==n-1?20000.f:(float)limit(read_port(x,from),low*1.27,high);
        low=b[0];high*=1.27;
        for(int k=1;k<=8;k++)b[k]=read_port(x,from+k);
        b[9]=choice(read_port(x,from+9));b[10]=choice(read_port(x,from+10));b[11]=order[j]+1;
        const int ext=P_B1_EXPAND+2*order[j];
        cfg[EXP_START+2*j]=choice(read_port(x,ext));
        cfg[EXP_START+2*j+1]=read_port(x,ext+1);
        const int tune=P_B1_SENSITIVITY+2*order[j];
        // Pre-0.3 hosts may leave these optional ports disconnected.
        // Restore the original detector in that case, independently of presets.
        cfg[TUNING_START+2*j]=x->port[tune]?read_port(x,tune):50.f;
        cfg[TUNING_START+2*j+1]=x->port[tune+1]?read_port(x,tune+1):50.f;
    }
}
static inline float input(const float *p,unsigned i){
    return p&&fabsf(p[i])<=1.e12f?zap(p[i]):0;
}
static inline void analyse_stream(Plugin *x,int post,float l,float r) {
#ifdef MOD_ASYNC_SCOPE
    if(x->scope){scope_push(x->scope,post,l,r);return;}
#endif
    analyse(post?&x->post:&x->main,l,r);
}
static void run(LV2_Handle h,uint32_t n){
    Plugin *x=h;
    Engine *e=&x->engine;
    const bool enabled=choice(read_port(x,P_ENABLED));
    const bool reset_peak=choice(read_port(x,P_RESET_PEAK));
    if(reset_peak&&!x->reset_down)x->held=0;
    x->reset_down=reset_peak;
    if(!x->started){x->started=true;e->wet=enabled?1.f:0.f;}
    e->enabled=enabled;
    if(enabled){
        float cfg[DATA]={0};
        configure(x,cfg);
        if(!e->current.n||memcmp(cfg,x->cached,sizeof(cfg))){
            setup(e,cfg);memcpy(x->cached,cfg,sizeof(cfg));
        }
    }
    const bool managed=x->events&&x->notify&&x->ids.sequence;
    if(!enabled||!managed)x->display_left=0;
    else if(display_requested(&x->ids,x->events))x->display_left=(unsigned)(2.5*e->rate);
    const int mode=x->display_left?(int)x->cached[5]:0;
    x->display_left=x->display_left>n?x->display_left-n:0;
    if(mode!=x->main.source){
#ifdef MOD_ASYNC_SCOPE
        scope_reset(x->scope,mode);
#endif
        analyser_reset(&x->main,mode);
        analyser_reset(&x->post,mode==3?2:0);
    }
    const float *il=x->port[P_IN_L],*ir=x->port[P_IN_R];
    float *ol=x->port[P_OUT_L],*or=x->port[P_OUT_R];
    float inpeak=0,outpeak=0,prepeak=0;
#ifdef AALLOKKO_HAS_GUARD
    // Older hosts without the optional control retain their original signal.
    const bool guard_on=enabled&&x->port[P_GUARD]&&choice(read_port(x,P_GUARD));
    if(guard_on!=x->guard.enabled){
        x->meters[1]=-100;
        x->guard.enabled=guard_on;
    }
    x->guard.hit=false;
#endif
    clear_meters(e);
    if(!enabled&&e->wet==0){
        for(uint32_t i=0;i<n;++i){
            const float a=il?il[i]:0,b=ir?ir[i]:0;
            if(ol)ol[i]=isfinite(a)?a:0;
            if(or)or[i]=isfinite(b)?b:0;
        }
    }else{
        for(uint32_t i=0;i<n;++i){
            float a=input(il,i),b=input(ir,i);
            inpeak=fmaxf(inpeak,fmaxf(fabsf(a),fabsf(b)));
            if(mode&1)analyse_stream(x,0,a,b);
            engine_tick(e,&a,&b);
            if(!isfinite(a)||!isfinite(b)){a=0;b=0;}
            float peak=fmaxf(fabsf(a),fabsf(b));
            prepeak=fmaxf(prepeak,peak);
#ifdef AALLOKKO_HAS_GUARD
            peak=guard_process(&x->guard,&a,&b,peak);
#endif
            outpeak=fmaxf(outpeak,peak);
            if(mode==2)analyse_stream(x,0,a,b);
            else if(mode==3)analyse_stream(x,1,a,b);
            if(ol)ol[i]=a;
            if(or)or[i]=b;
        }
        end_block(e,n);
    }
    if(!enabled&&e->wet==0&&e->current.n){
        engine_init(e,e->rate);
        x->held=0;inpeak=outpeak=prepeak=0;
#ifdef AALLOKKO_HAS_GUARD
        x->guard.gain=1.;
#endif
        for(int i=0;i<MAXB;i++){x->levels[i]=-100;x->gr[i]=0;}
        x->meters[0]=x->meters[1]=-100;
    }
    const float fall=38.f*n/e->rate;
    x->held=fmaxf(x->held,prepeak);
#ifdef AALLOKKO_HAS_GUARD
    // Hold brief attacks long enough for the MOD control polling interval.
    if(!guard_on)x->guard_left=0;
    else if(x->guard.hit)x->guard_left=(unsigned)(.2*e->rate);
    else x->guard_left=x->guard_left>n?x->guard_left-n:0;
    output(x,P_GUARD_ACTIVE,x->guard_left?1.f:0.f);
#endif
    x->meters[0]=fmaxf(x->meters[0]-fall,db(inpeak));
    x->meters[1]=fmaxf(x->meters[1]-fall,db(outpeak));
    output(x,P_PEAK,fminf(72,db(x->held)));
    output(x,P_IN_METER,fminf(72,x->meters[0]));
    output(x,P_OUT_METER,fminf(72,x->meters[1]));
    bool active[MAXB]={0};
    for(int j=0;j<e->current.n;j++){
        const int index=e->current.b[j].id-1;
        active[index]=true;
        x->levels[index]=fmaxf(x->levels[index]-fall,db(e->level[j]));
        // A closed gate can hold 80 dB of attenuation. Show the opening
        // immediately instead of taking two seconds to clear a peak meter.
        const Band *band=e->current.b+j;
        x->gr[index]=!band->compressor?0:band->expand?e->gr[j]:fmaxf(x->gr[index]-fall,e->gr[j]);
        output(x,P_GR1+3*index,fminf(96,x->gr[index]));
        output(x,P_SHAPE1+3*index,e->shape[j]);
        output(x,P_LEVEL1+3*index,fminf(72,x->levels[index]));
    }
    for(int i=0;i<MAXB;i++)if(!active[i]){
        x->levels[i]=-100;x->gr[i]=0;
        output(x,P_GR1+3*i,0);output(x,P_SHAPE1+3*i,0);output(x,P_LEVEL1+3*i,-100);
    }
#ifdef MOD_ASYNC_SCOPE
    scope_take(x->scope,&x->main,&x->post);
#endif
    const bool frame=mode&&x->main.updated&&(mode!=3||x->post.updated);
    display_send(&x->ids,x->notify,frame?(unsigned)mode:0,x->main.db,x->post.db,FFT_BANDS);
    x->main.updated=x->post.updated=false;
    output(x,P_LATENCY,0);
}
static void cleanup(LV2_Handle handle) {
#ifdef MOD_ASYNC_SCOPE
    scope_destroy(((Plugin *)handle)->scope);
#endif
    free(handle);
}
LV2_SYMBOL_EXPORT const LV2_Descriptor *lv2_descriptor(uint32_t i){
    static const LV2_Descriptor d={AALLOKKO_URI,create,connect_port,reset,run,reset,cleanup,NULL};
    return i==0?&d:NULL;
}
