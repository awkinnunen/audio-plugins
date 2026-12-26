// Aallokko Dynamics Shaper. SPDX-License-Identifier: GPL-2.0-or-later
#include "engine.h"
#include "detail.h"
#include "guard.h"
enum { BS=128, PRE_GUARD=4+3*MAXB+2*DETAIL_COUNT, METERS=PRE_GUARD+1 };
static Engine bank;
static float io[DATA+2*BS], result[METERS];
static SpectrumPlan fft;
static DetailPlan plan;
static Spectrum coarse[2];
static Detail detail[2];
static int mask,phase;
static float meterIn,meterOut,meterPre;
static const float rate=48000;
static OutputGuard guard;
int guard_hit(void){return guard.hit;}
void set_guard(int on){
    if(guard.enabled==!!on)return;
    guard.enabled=!!on;
    guard.hit=false;meterOut=0;
}
static void reset_analysis(void) {
    for(int k=0;k<2;k++){
        detail_reset(detail+k);
        for(int i=0;i<DETAIL_COUNT;i++)result[40+k*DETAIL_COUNT+i]=-100;
    }
}
float *init(void){
    if (!coarse[0].plan){
        analyser_init(&fft,coarse,coarse+1,rate);
        detail_init(&plan,rate);
    }
    engine_init(&bank,rate);
    guard_init(&guard,rate);
    memset(result,0,sizeof(result));
    mask=phase=0;meterIn=meterOut=meterPre=0;
    reset_analysis();
    return io;
}
float *meters(void){return result;}
unsigned control_count(void){return DATA;}
void configure(void){
    bank.enabled=io[6]<.5f;
    if(!bank.current.n)bank.wet=bank.enabled?1.f:0.f;
    setup(&bank,io);
    const int source=bank.enabled?(int)io[5]:0;
    if(mask!=source){mask=source;reset_analysis();}
}
int run(unsigned n) {
    if(n>BS)return 0;
    int ready=0;
    for(unsigned i=0;i<n;i++) {
        const float a=io[DATA+i],b=io[DATA+BS+i];
        float x=a,y=b;
        engine_tick(&bank,&x,&y);
        const float before=fmaxf(fabsf(x),fabsf(y));
        meterPre=fmaxf(meterPre,before);
        const float outputPeak=guard_process(&guard,&x,&y,before);
        io[DATA+i]=x;io[DATA+BS+i]=y;
        if(mask&1)detail_sample(detail,&plan,coarse,a,b);
        if(mask&2)detail_sample(detail+1,&plan,coarse+1,x,y);
        meterIn=fmaxf(meterIn,fmaxf(fabsf(a),fabsf(b)));
        meterOut=fmaxf(meterOut,outputPeak);
        if(++phase==1024){
            phase=0;
            result[0]=db(meterIn);result[1]=db(meterOut);result[2]=mask;result[3]=bank.current.n;
            result[PRE_GUARD]=db(meterPre);
            meterIn=meterOut=meterPre=0;
            for(int k=0;k<2;k++)if(mask&(1<<k))
                memcpy(result+40+k*DETAIL_COUNT,detail[k].db,sizeof(detail[k].db));
            for(int j=0;j<bank.current.n;j++){
                result[4+3*j]=bank.gr[j];result[5+3*j]=bank.shape[j];result[6+3*j]=bank.level[j];
            }
            ready=1;
        }
    }
    end_block(&bank,n);
    return ready;
}
void clear_levels(void){
    guard.hit=false;
    clear_meters(&bank);memset(result+4,0,36*sizeof(float));
}

// A second instance lives in a Web Worker. Its FFT and the display refresh
// never block the live audio callback. Four planar 1024-sample channels.
static float capture[4*1024];
float *analysis_input(void){return capture;}
void analyse_frame(int source,int discontinuity){
    if(mask!=source||discontinuity){reset_analysis();mask=source;}
    for(int k=0;k<2;k++)if(mask&(1<<k)){
        const float *l=capture+2048*k,*r=l+1024;
        for(int i=0;i<1024;i++)detail_sample(detail+k,&plan,coarse+k,l[i],r[i]);
        memcpy(result+40+k*DETAIL_COUNT,detail[k].db,sizeof(detail[k].db));
    }
}
