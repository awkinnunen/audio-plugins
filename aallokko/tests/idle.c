// SPDX-License-Identifier: GPL-2.0-or-later
#include "engine.h"
#include <assert.h>
#include <stdio.h>

static void start(Engine *e,unsigned rate,float *cfg,int det){
    engine_init(e,rate);
    e->enabled=true;e->wet=1;
    cfg[0]=1;cfg[1]=det;cfg[2]=1;
    const float band[STRIDE]={20000,-24,1,10,80,0,0,0,0,1,0,1};
    memcpy(cfg+7,band,sizeof(band));
    cfg[AUDITION_SLOT]=1;
    for(int i=TUNING_START;i<DATA;++i)cfg[i]=50;
}
static float tick(Engine *e,float in){
    float l=in,r=in*.5f;
    engine_tick(e,&l,&r);
    assert(isfinite(l)&&isfinite(r));
    return l;
}
static void held_note(unsigned rate,int det){
    Engine e;
    float cfg[DATA]={0};
    start(&e,rate,cfg,det);setup(&e,cfg);
    Band *b=e.current.b;
    assert(b->shaper==0);
    cfg[TUNING_START]=88;cfg[TUNING_START+1]=12;setup(&e,cfg);
    assert(!b->shaper);
    cfg[TUNING_START]=cfg[TUNING_START+1]=50;setup(&e,cfg);
    for(unsigned i=0;i<rate;i++)assert(tick(&e,.25f)==.25f);
    end_block(&e,rate);
    for(int j=0;j<1+(det==2);j++){
        Detector *m=b->mem+j;
        assert(m->body>0&&m->quick==0&&m->tail==0&&m->shape==0&&m->onset==0);
    }
    // A held level must neither retrigger Punch nor produce a Sustain boost.
    cfg[14]=cfg[15]=24;setup(&e,cfg);
    assert(b->shaper<0);
    for(unsigned i=0;i<rate/4;i++)assert(tick(&e,.25f)==.25f);
    cfg[14]=cfg[15]=0;setup(&e,cfg);
    for(int i=0;i<128;i++)tick(&e,.25f);
    end_block(&e,128);
    const int left=b->shaper;
    assert(left>0);
    cfg[4]=0;setup(&e,cfg);assert(b->shaper==left);
    for(int i=0;i<left;i++)tick(&e,.25f);
    end_block(&e,left);assert(!b->shaper);
    // A transient cue on a steady signal must fade smoothly to silence.
    cfg[AUDITION_MODE]=BAND_TRANSIENT;setup(&e,cfg);
    float last=.25f;
    for(unsigned i=0;i<e.cue.length+1;i++){
        float x=tick(&e,.25f);
        assert(x<=last&&last-x<.001f);
        last=x;
    }
    assert(last==0&&b->shaper<0);
    cfg[AUDITION_MODE]=MIX;setup(&e,cfg);
    for(unsigned i=0;i<rate/16;i++){
        float x=tick(&e,.25f);
        assert(x>=last&&x-last<.001f);
        last=x;
    }
    end_block(&e,rate/16);
    assert(last==.25f&&!b->shaper);
}
static void real_attack(unsigned rate,int det){
    Engine e;
    float cfg[DATA]={0};
    start(&e,rate,cfg,det);setup(&e,cfg);
    for(int i=0;i<1024;i++)assert(tick(&e,0)==0);
    end_block(&e,1024);clear_meters(&e);
    cfg[14]=24;setup(&e,cfg);
    for(int i=0;i<128;i++)tick(&e,.1f);
    assert(e.shape[0]>4);
    cfg[14]=0;setup(&e,cfg);
    float last=e.shape[0];
    for(int i=0;i<128;i++){
        tick(&e,.1f);assert(e.shape[0]<last&&e.shape[0]>0);last=e.shape[0];
    }
    end_block(&e,128);
    cfg[15]=-12;setup(&e,cfg);assert(e.current.b->shaper<0&&e.current.b->mem->shape==last);
    cfg[15]=0;setup(&e,cfg);
    for(int i=0;i<e.current.b->shaper;i++)tick(&e,.1f);
    assert(e.shape[0]==0); // already fully released before the state is cleared
    end_block(&e,e.current.b->shaper);
    assert(!e.current.b->shaper&&tick(&e,.1f)==.1f);
}
static void interrupted_fade(int mode){
    Engine e;
    float cfg[DATA]={0};
    start(&e,48000,cfg,1);
    cfg[AUDITION_MODE]=mode;setup(&e,cfg);
    // Alternate band/mix controls faster than a 12 ms headphone fade.
    // A hit arrives as the 50 ms timer expires while the old cue is audible.
    float last=0;
    for(int block=0;block<38;block++){
        cfg[AUDITION_MODE]=block%2?MIX:BAND;setup(&e,cfg);
        for(int i=0;i<64;i++)last=tick(&e,block<28?0:.25f);
        end_block(&e,64);
    }
    assert(e.cue.remaining&&e.current.b->shaper>0);
    for(int block=0;block<10;block++){
        for(int i=0;i<64;i++){
            float v=tick(&e,.25f);
            assert(fabsf(v-last)<.001f);
            last=v;
        }
        end_block(&e,64);
    }
    assert(!e.current.b->shaper&&last==.25f);
}
static void routes(void){
    for(int k=MIX;k<=DIFFERENCE;k++){
        Engine e;
        float cfg[DATA]={0};
        start(&e,48000,cfg,1);
        cfg[0]=2;memcpy(cfg+7+STRIDE,cfg+7,sizeof(float)*STRIDE);
        cfg[7]=180;cfg[18]=12;cfg[AUDITION_SLOT]=12;cfg[AUDITION_MODE]=k;
        setup(&e,cfg);
        assert((e.current.b[0].shaper<0)==(k>=BAND_TRANSIENT&&k<=ALL_SUSTAIN));
        assert((e.current.b[1].shaper<0)==(k==ALL_TRANSIENTS||k==ALL_SUSTAIN));
        for(int i=0;i<100;i++)tick(&e,.1f);
        float state=e.current.b[0].mem[0].body;
        cfg[18]=1;cfg[18+STRIDE]=12;cfg[1]=2;setup(&e,cfg);
        assert(state>0&&e.current.b[1].mem[1].body==state);
        assert((e.current.b[1].shaper<0)==(k>=BAND_TRANSIENT&&k<=ALL_SUSTAIN));
        assert((e.current.b[0].shaper<0)==(k==ALL_TRANSIENTS||k==ALL_SUSTAIN));
    }
}
static void compressor_idle(unsigned rate,int det){
    Engine e;
    float cfg[DATA]={0};
    start(&e,rate,cfg,det);
    cfg[8]=-36;cfg[10]=.1f;cfg[11]=500;cfg[13]=6;
    setup(&e,cfg);
    Band *b=e.current.b;
    assert(!b->compressor&&!b->shaper);
    // At unity ratio the threshold, knee and times do not affect either
    // channel. Makeup and the band's wet switch still follow automation.
    for(int pass=0;pass<4;pass++){
        cfg[8]=pass&1?0:-60;cfg[12]=pass&1?8:0;
        cfg[13]=pass==2?12:6;cfg[16]=pass!=1;
        setup(&e,cfg);
        for(unsigned i=0;i<rate/8;i++){
            float l=.25f,r=-.125f;
            engine_tick(&e,&l,&r);
            float expect=sample_gain(b->make*b->mix);
            assert(fabsf(l-.25f*expect)<1e-6f&&fabsf(r+.125f*expect)<1e-6f);
        }
        end_block(&e,rate/8);
        assert(!b->compressor&&!has_reduction(b,det)&&e.gr[0]==0);
    }
    // Feed the right channel alone. A dual detector must keep its tail
    // alive even when the left channel has no reduction at all.
    cfg[8]=-36;cfg[12]=0;cfg[9]=10;setup(&e,cfg);
    assert(b->compressor);
    float l,r;
    for(int i=0;i<2048;i++){l=0;r=.25f;engine_tick(&e,&l,&r);}
    assert(r<.06f&&e.gr[0]>18);
    if(det==2)assert(b->mem[0].reduction==0&&b->mem[1].reduction>18);
    float last=r;
    cfg[9]=1;setup(&e,cfg);
    for(unsigned j=0;j<rate/5;j+=64){
        clear_meters(&e);
        for(int i=0;i<64;i++){
            l=0;r=.25f;engine_tick(&e,&l,&r);
            assert(r>=last-1.e-6f&&r-last<.001f&&l==0);
            last=r;
        }
        end_block(&e,64);
        if(j==128){cfg[11]=1;setup(&e,cfg);}
    }
    assert(!b->compressor&&!has_reduction(b,det)&&e.gr[0]==0);
    assert(fabsf(last-.25f*sample_gain(6))<1e-4f);
    cfg[9]=1.01f;setup(&e,cfg);assert(b->compressor);
    for(int i=0;i<256;i++)tick(&e,.25f);
    assert(e.gr[0]>.1f);
    cfg[9]=1;setup(&e,cfg);last=tick(&e,.25f);
    cfg[9]=1.01f;setup(&e,cfg);assert(fabsf(tick(&e,.25f)-last)<.001f);
}
static void independent_bands(void){
    Engine e;
    float cfg[DATA]={0};
    start(&e,48000,cfg,1);
    cfg[0]=2;memcpy(cfg+7+STRIDE,cfg+7,sizeof(float)*STRIDE);
    cfg[7]=180;cfg[18]=12;cfg[9+STRIDE]=4;
    cfg[14]=6;cfg[15]=-4;
    setup(&e,cfg);
    Band *b=e.current.b;
    assert(!b[0].compressor&&b[0].shaper&&b[1].compressor&&!b[1].shaper);
    for(int i=0;i<4096;i++)tick(&e,(i%2)?.5f:-.2f);
    assert(e.gr[0]==0&&e.gr[1]>0);
    cfg[9+STRIDE]=1;cfg[18]=1;cfg[18+STRIDE]=12;cfg[1]=2;setup(&e,cfg);
    assert(b[0].compressor&&!b[1].compressor);
    for(int i=0;i<12000;i++)tick(&e,.2f);
    end_block(&e,12000);
    assert(!b[0].compressor&&!b[1].compressor);
}
static void bypassed(unsigned rate,int det,int mode){
    Engine e;
    float cfg[DATA]={0};
    start(&e,rate,cfg,det);
    cfg[8]=-18;cfg[9]=mode==2?20:4;cfg[10]=3;cfg[11]=12;
    cfg[13]=3;cfg[14]=9;cfg[15]=-6;cfg[16]=0;
    cfg[EXP_START]=mode!=0;cfg[EXP_START+1]=24;
    setup(&e,cfg);
    Band *b=e.current.b;
    assert(!b->compressor&&!b->shaper&&b->makeGain==1);
    float sample=mode?.05f:.35f;
    for(unsigned i=0;i<rate/3;i++)assert(tick(&e,sample)==sample);
    end_block(&e,rate/3);
    assert(!has_reduction(b,det)&&b->mem[0].body>0);
    cfg[13]=6;cfg[14]=12;setup(&e,cfg);
    for(int i=0;i<1000;i++)assert(tick(&e,sample)==sample);
    assert(e.gr[0]==0&&e.shape[0]==0);
    cfg[16]=1;setup(&e,cfg);
    assert(b->compressor&&b->shaper<0&&b->punch==12&&b->sustain==-6);
    float last=sample;
    for(int pass=0;pass<4;pass++){
        cfg[16]=(pass%2)==0;setup(&e,cfg);
        unsigned frames=(pass==1)?37:rate/4;
        for(unsigned i=0;i<frames;i++){
            float v=tick(&e,sample);
            assert(fabsf(v-last)<.01f);
            last=v;
        }
        end_block(&e,frames);
        if(pass==1)assert(b->compressor&&b->shaper);
        if(!(pass%2))assert(last<sample&&b->mem[0].reduction>6);
    }
    assert(last==sample&&!b->compressor&&!b->shaper);
    assert(!has_reduction(b,det)&&!b->mem[0].hold&&!b->mem[0].held&&!b->mem[0].open);
    clear_meters(&e);
    for(int i=0;i<512;i++)assert(tick(&e,sample)==sample);
    assert(!e.gr[0]&&!e.shape[0]);
    // Transient monitoring still separates the unprocessed band.
    cfg[AUDITION_MODE]=BAND_TRANSIENT;setup(&e,cfg);
    assert(!b->compressor&&b->shaper<0);
    for(unsigned i=0;i<rate/4;i++)tick(&e,0);
    float peak=0;
    for(int i=0;i<1024;i++)peak=fmaxf(peak,tick(&e,.4f));
    assert(peak>.02f&&b->mem[0].shape==0);
    cfg[AUDITION_MODE]=MIX;setup(&e,cfg);
    for(int i=0;i<32;i++)tick(&e,.4f);
    end_block(&e,32);assert(b->shaper);
    for(unsigned i=0;i<e.cue.length;i++)last=tick(&e,.4f);
    end_block(&e,e.cue.length);
    assert(last==.4f&&!b->shaper&&!b->compressor);
}
int main(void){
    const unsigned rates[]={44100,48000,96000};
    for(int i=0;i<3;i++)for(int det=0;det<3;det++){
        held_note(rates[i],det);
        real_attack(rates[i],det);
        compressor_idle(rates[i],det);
        for(int mode=0;mode<3;mode++)bypassed(rates[i],det,mode);
    }
    puts("PASS OFF, edits, wake, interrupted fades and transient cues for compressor, expander and gate");
    independent_bands();
    puts("PASS 1:1, independent compression and shaping, makeup, wet, stereo release, restart and reordering");
    routes();
    for(int mode=BAND_TRANSIENT;mode<=ALL_SUSTAIN;mode++)interrupted_fade(mode);
    puts("PASS idle, held-note wake, real attack, release, cue fades and slot tracking at 44.1/48/96 kHz");
    return 0;
}
