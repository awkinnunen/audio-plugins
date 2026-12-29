// SPDX-License-Identifier: GPL-2.0-or-later
#define _POSIX_C_SOURCE 200809L
#include <assert.h>
#include <dlfcn.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include "lv2.h"
#include "ports.h"
#include "display_host.h"
#define TAU 6.2831853071795864769
static const LV2_Descriptor *d;
static LV2_Handle h;
static float p[N_PORTS];
static double sr=48000;
static float l[1024],r[1024],a[1024],b[1024];
static void reset(void) {
    for(int i=0;i<N_INPUTS;i++)p[bounds[i].port]=bounds[i].initial;
    d->activate(h);
}
static void start(void) {
    h=d->instantiate(d,sr,"./",NULL); assert(h);
    for(int i=4;i<N_PORTS;i++)if(i!=P_DISPLAY_REQUEST&&i!=P_DISPLAY_NOTIFY)d->connect_port(h,i,p+i);
    reset();
}
static void end(void) {d->deactivate(h);d->cleanup(h);}
static void run(int n,int in_place) {
    d->connect_port(h,0,l); d->connect_port(h,1,r);
    d->connect_port(h,2,in_place?l:a);d->connect_port(h,3,in_place?r:b);
    p[P_LATENCY]=-1;
    d->run(h,n);
    assert(p[P_LATENCY]==0);
    for(int i=0;i<n;i++) {
        assert(isfinite(in_place?l[i]:a[i]));
        assert(isfinite(in_place?r[i]:b[i]));
    }
    for(int i=0;i<N_METERS;i++)assert(isfinite(p[output_ports[i]]));
}
static double tone(double freq,double amp,int sign,int blocks,int n) {
    double x=0,y=0;
    for(int j=0;j<blocks;j++) {
        for(int i=0;i<n;i++) {
            l[i]=amp*sin(TAU*freq*(i+n*j)/sr);
            r[i]=sign*l[i];
        }
        run(n,0);
        for(int i=0;i<n;i++) {
            if(j<blocks/2)continue;  // Exclude ringout from the preceding test signal.
            if(sign==0)assert(fabs(b[i])<1e-8);
            else assert(fabs(b[i]-sign*a[i])<1e-7);
            if(j>blocks/2) {x+=l[i]*l[i];y+=a[i]*a[i];}
        }
    }
    return 10*log10(y/x);
}
static void audio(void) {
    reset();l[0]=1;r[0]=-.125;
    run(1,0); assert(a[0]==1 && b[0]==-.125);
    p[P_B3_FREQ]=1000;
    p[P_B3_GAIN]=6;
    for(int target=0;target<3;target++) {
        p[P_B3_TARGET]=target;
        for(int sign=-1;sign<2;sign+=2) {
            // With a clean state an untargeted signal must pass from sample 0.
            d->activate(h);
            for(int j=0;j<128;j++){l[j]=.5-j/128.f;r[j]=sign*l[j];}
            run(128,0);
            if(target==(sign==1?2:1))for(int j=0;j<128;j++)assert(l[j]==a[j] && r[j]==b[j]);
            double gain=tone(1000,.1,sign,90,128);
            assert(fabs(gain-((target==0||target==(sign==1?1:2))?6:0))<.003);
        }
    }
    p[P_B3_TARGET]=0;
    assert(fabs(tone(1000,.1,0,85,128)-6)<.003);
    for(int dyn=1;dyn<=2;dyn++) {
        reset();
        p[P_B4_AUTO]=0; p[P_B4_FREQ]=1000; p[P_B4_DYN]=dyn; p[P_B4_RANGE]=6;
        p[P_B4_THRESHOLD]=-30; p[P_B4_RATIO]=3; p[P_B4_ATTACK]=5; p[P_B4_RELEASE]=35;
        double quiet=tone(1000,.001,1,100,128);
        double loud=tone(1000,.2,1,140,128);
        double want=dyn==1?-6:6;
        printf("dynamic %s: quiet %.4f, loud %.4f, delta %.4f dB\n",dyn==1?"cut":"boost",quiet,loud,p[P_DELTA4]);
        assert(fabs(quiet)<.001 && fabs(loud-want)<.03 && fabs(p[P_DELTA4]-want)<.02);
        tone(1000,.001,1,180,128);
        assert(fabs(p[P_DELTA4])<.02);
        p[P_B4_TARGET]=2;
        assert(fabs(tone(1000,.2,1,140,128))<.002);
        assert(fabs(tone(1000,.2,-1,140,128)-want)<.03);
        p[P_B4_ON]=0;
        assert(fabs(tone(1000,.2,-1,140,128))<.002);
    }
    reset();p[P_HP_ON]=1;p[P_HP_TARGET]=2;p[P_HP_FREQ]=200;
    assert(fabs(tone(50,.2,1,130,128))<.001);
    assert(tone(50,.2,-1,130,128)<-15);
    reset();p[P_LP_ON]=1;p[P_LP_TARGET]=1;p[P_LP_FREQ]=1200;
    assert(fabs(tone(7200,.2,-1,120,128))<.001);
    assert(tone(7200,.2,1,120,128)<-20);
    reset();p[P_LEVEL]=6;p[P_SPECTRUM]=1;
    tone(1007.8125,.25,-1,220,128);
    assert(fabs(p[P_FFT16]+12.0412)<.01);
    p[P_SPECTRUM]=2;
    tone(1007.8125,.25,-1,220,128);
    assert(fabs(p[P_FFT16]+6.0412)<.01);
    for(int i=0;i<FFT_BANDS-1;i++)if(i!=16)assert(p[P_FFT0+i]<-78);
    assert(p[P_FFT_20HZ]<-78);
    assert(fabs(p[P_PEAK]+6.0412)<.01);
    p[P_SPECTRUM]=3;
    tone(1007.8125,.25,-1,220,128);
    assert(fabs(p[P_FFT16]+12.0412)<.01 && fabs(p[P_POST16]+6.0412)<.01);
    printf("PASS dual spectrum IN %.4f, OUT %.4f dBFS, difference %.4f dB\n",p[P_FFT16],p[P_POST16],p[P_POST16]-p[P_FFT16]);
    p[P_SPECTRUM]=0;p[P_RESET_PEAK]=1;
    tone(1007.8125,.025,-1,9,128);
    assert(p[P_FFT16]==-100 && p[P_POST16]==-100 && p[P_PEAK]<-25);
    p[P_ENABLED]=0;
    for(int j=0;j<10;j++)run(128,0);
    assert(!memcmp(a,l,128*sizeof(float)) && !memcmp(b,r,128*sizeof(float)));
    p[P_LEVEL]=-6;p[P_B1_GAIN]=0;p[P_ENABLED]=1;
    assert(fabs(tone(1000,.2,1,90,128)+6)<.005);
    // Control changes during a short bypass must survive an early re-enable.
    p[P_ENABLED]=0; p[P_LEVEL]=2;run(64,0);p[P_ENABLED]=1;
    assert(fabs(tone(1000,.2,1,90,128)-2)<.005);
    p[P_SPECTRUM]=1;tone(40,.1,1,200,128);
    assert(p[P_FFT2]>-21&&p[P_FFT1]<p[P_FFT2]-15);
    puts("PASS stereo link, M/S, HP+LP targeting, cut/boost, input/output FFT, hold reset, bypass and return");
}
static void bass(void) {
    reset();
    p[P_SPECTRUM]=3;p[P_LEVEL]=-4;
    tone(20,.25,-1,270,256);
    assert(fabs(p[P_FFT_20HZ]+12.0412)<.15 && fabs(p[P_POST_20HZ]-p[P_FFT_20HZ]+4)<.002);
    assert(p[P_FFT0]<p[P_FFT_20HZ]-3);
    float at20=p[P_FFT_20HZ];
    tone(25,.25,1,270,256);
    assert(fabs(p[P_FFT0]+12.0412)<.15 && p[P_FFT_20HZ]<p[P_FFT0]-3);
    // Frequencies one decimated sample rate above 20 Hz must not fold back.
    tone(sr/(sr>=72000?64:32)+20,.85,-1,270,256);
    assert(p[P_FFT_20HZ]<-86 && p[P_POST_20HZ]<-86);
    printf("PASS %.0f Hz: 20 / 25 Hz separation, anti-phase, IN %.3f dBFS, alias %.1f dBFS\n",sr,at20,p[P_FFT_20HZ]);
    tone(20,.25,1,270,256);
    p[P_SPECTRUM]=0;run(1,0);
    assert(p[P_FFT_20HZ]==-100&&p[P_POST_20HZ]==-100);
    p[P_SPECTRUM]=3;tone(20,0,1,95,128);
    assert(p[P_FFT_20HZ]==-100&&p[P_POST_20HZ]==-100);
}
static void mode_switches(void) {
    reset();
    p[P_B3_FREQ]=500; p[P_B3_DYN]=1; p[P_B3_RANGE]=6;
    p[P_B3_THRESHOLD]=-30; p[P_B3_RATIO]=1;
    double standard=tone(500,.15,1,160,128);
    assert(standard<-2 && standard>-5 && p[P_FAST3]>-21 && p[P_REF3]>-21);
    p[P_B3_AUTO]=0;
    assert(fabs(tone(500,.15,1,800,128))<.002);
    assert(p[P_FAST3]==-100 && p[P_SLOW3]==-100 && p[P_REF3]==-100);
    p[P_B3_AUTO]=1;
    assert(fabs(tone(500,.15,1,160,128)-standard)<.02);
    p[P_B3_SENSITIVITY]=0;
    assert(fabs(tone(500,.15,1,800,128))<.002);
    p[P_B3_SENSITIVITY]=100;
    assert(fabs(tone(500,.15,1,180,128)+6)<.005);
    p[P_ENABLED]=0;
    tone(500,.15,1,10,128);
    assert(p[P_FAST3]==-100 && p[P_SLOW3]==-100 && p[P_REF3]==-100);
    p[P_ENABLED]=1;
    assert(fabs(tone(500,.15,1,150,128)+6)<.005);
    for(int k=P_B1_AUTO;k<P_DISPLAY_REQUEST;k++)d->connect_port(h,k,NULL);
    d->activate(h);
    assert(fabs(tone(500,.15,1,180,128))<.002);
    for(int k=P_B1_AUTO;k<P_DISPLAY_REQUEST;k++)d->connect_port(h,k,p+k);
    // Auto dynamics must still operate with the browser meters disconnected.
    for(int k=P_FAST1;k<P_DISPLAY_REQUEST;k++)d->connect_port(h,k,NULL);
    d->activate(h);
    assert(fabs(tone(500,.15,1,180,128)+6)<.005);
    for(int k=P_FAST1;k<P_DISPLAY_REQUEST;k++)d->connect_port(h,k,p+k);
    puts("PASS switching Auto/Manual, live sensitivity, bypass, legacy and unconnected meter ports");
}
static void speed_changes(void) {
    // Keep a steady note and vary Speed between and inside 32-frame quanta.
    // Resetting the detector would lose both the correction and its baseline.
    reset();
    p[P_B3_FREQ]=80; p[P_B3_DYN]=1; p[P_B3_RANGE]=9;
    for(unsigned pos=0;pos<96000;) {
        const unsigned n=(pos/127)%2?63:127;
        if(pos>=48000)p[P_B3_SPEED]=pos%2?100:0;
        for(unsigned j=0;j<n;j++)l[j]=r[j]=(float)(.125*sin(TAU*80*(pos+j)/sr));
        run(n,0);
        if(pos>=48000) {
            assert(p[P_SLOW3]>-21.4 && p[P_SLOW3]<-20.8);
            assert(p[P_DELTA3]<-3.3 && p[P_DELTA3]>-3.5);
        }
        pos+=n;
    }
    puts("PASS Speed automation, unbroken 80 Hz correction and Slow history");
}
// Decode the wire layout independently of the plugin's output struct.
static void notify_test(void) {
    h=d->instantiate(d,sr,"./",features); assert(h);
    for(int i=4;i<N_PORTS;i++)if(i!=P_DISPLAY_REQUEST&&i!=P_DISPLAY_NOTIFY)d->connect_port(h,i,p+i);
    FrameRequest msg=request(0);
    union { LV2_Atom_Sequence seq; uint32_t words[90]; } payload;
    d->connect_port(h,P_DISPLAY_REQUEST,&msg);
    d->connect_port(h,P_DISPLAY_NOTIFY,&payload);
    float single[2][17][FFT_BANDS];
    for(int mode=0;mode<=3;mode++) {
        reset();
        p[P_SPECTRUM]=mode;p[P_LEVEL]=-4;
        // A side-only cut forces the 32-frame steady path without changing
        // the mono tone. All 32 input samples must reach the paired display.
        p[P_LP_ON]=1;p[P_LP_TARGET]=2;p[P_LP_FREQ]=1200;
        int frames=0;
        for(int j=0;j<320;j++) {
            for(int i=0;i<256;i++)l[i]=r[i]=(float)(.1*sin(TAU*1000*(j*256+i)/sr));
            msg=request(j==0);
            memset(payload.words,0x55,sizeof(payload));
            // The first complete frame deliberately has too little space.
            // End the short buffer before frame 2, including delayed replies.
            payload.seq.atom.size=j<63?328:336;
            run(256,0);
            uint32_t *w=payload.words;
            if(mode&&j==31) {
                for(int wait=0;p[P_FFT16]==-100&&wait<200;wait++) {
                    nanosleep(&(struct timespec){0,1000000},NULL);
                    payload.seq.atom.size=328;
                    run(0,0);
                }
                assert(p[P_FFT16]>-30);
            }
            if(mode&&j>=63&&j%16==15) {
                // In a synchronous build the frame is already present.
                for(int wait=0;w[0]==8&&wait<200;wait++) {
                    nanosleep(&(struct timespec){0,1000000},NULL);
                    payload.seq.atom.size=336;
                    run(0,0);
                }
            }
            assert(w[1]==1 && !w[2] && !w[3]);
            assert(w[86]==0x55555555);
            if(j<63)assert(w[0]==8 && w[4]==0x55555555);
            if(w[0]==8)continue;
            assert(mode && w[0]==336 && w[4]==0 && w[5]==0);
            assert(w[6]==312 && w[7]==2 && w[8]==0 && w[9]==7);
            assert(w[10]==5 && w[11]==0 && w[12]==4 && w[13]==3 && w[14]==6);
            assert(w[16]==8 && w[17]==0 && w[18]==264 && w[19]==9);
            assert(w[20]==4 && w[21]==10);
            float vals[64];memcpy(vals,w+22,sizeof(vals));
            assert(vals[0]==1 && vals[1]==mode);
            for(int i=0;i<FFT_BANDS;i++){
                assert(vals[i+2]==p[i?P_FFT0+i-1:P_FFT_20HZ]);
                assert(vals[i+33]==p[i?P_POST0+i-1:P_POST_20HZ]);
            }
            assert(frames<17);
            if(mode==1||mode==2)memcpy(single[mode-1][frames],vals+2,sizeof(single[0][0]));
            if(mode==3) {
                assert(!memcmp(single[0][frames],vals+2,sizeof(single[0][0])));
                assert(!memcmp(single[1][frames],vals+33,sizeof(single[0][0])));
                assert(fabsf(vals[19]-vals[50]-4.f)<.01f);
            }
            frames++;
        }
        assert(frames==(mode?17:0));
        msg=request(0);p[P_SPECTRUM]=0;
        payload.seq.atom.size=336;run(1,0);assert(payload.words[0]==8);
    }
    end();
    printf("PASS %.0f Hz paired patch:Set vectors, modes, timing, undersized buffers and canaries\n",sr);
}


static void display_test(void) {
    // Two real LV2 instances with the same audio. Only one sees requests.
    const unsigned timeout=(unsigned)(2.5*sr);
    LV2_Handle other=d->instantiate(d,sr,"./",features);
    h=d->instantiate(d,sr,"./",features);
    assert(h&&other);
    float q[N_PORTS]={0},out[2][256];
    for(int i=4;i<N_PORTS;i++) {
        if(i==P_DISPLAY_REQUEST||i==P_DISPLAY_NOTIFY)continue;
        d->connect_port(h,i,p+i);
        d->connect_port(other,i,q+i);
    }
    reset();
    p[P_B3_FREQ]=1000;
    p[P_B3_DYN]=1;
    p[P_SPECTRUM]=3;
    memcpy(q,p,sizeof(q));
    d->activate(other);
    FrameRequest msg=request(0),empty=request(0);
    d->connect_port(h,P_DISPLAY_REQUEST,&msg);
    d->connect_port(other,P_DISPLAY_REQUEST,&empty);
    d->connect_port(other,0,l);d->connect_port(other,1,r);
    d->connect_port(other,2,out[0]);d->connect_port(other,3,out[1]);
    // Ignore generic patch:Get, an unrelated property, truncated payloads and
    // empty sequences, including after loading a preset with In+Out selected.
    for(int j=0;j<90;j++) {
        msg=request(1);
        if(j%4==0)msg.value=77;
        if(j%4==1)msg.event.body.size=8;
        if(j%4==2)msg.event.body.size=UINT32_MAX;
        if(j%4==3)msg.seq.atom.size=4;
        run(256,0);
        assert(p[P_FFT16]==-100&&p[P_POST16]==-100);
    }
    d->activate(h);
    unsigned elapsed=0;
    while(elapsed<timeout) {
        const unsigned n=timeout-elapsed<256?timeout-elapsed:256;
        for(unsigned j=0;j<n;j++)l[j]=r[j]=(float)(.2*sin(TAU*1000*(elapsed+j)/sr));
        msg=request(!elapsed);
        run(n,0);d->run(other,n);
        if(elapsed==8192) {
            for(int wait=0;p[P_FFT16]==-100&&wait<200;wait++) {
                nanosleep(&(struct timespec){0,1000000},NULL);
                run(0,0);
            }
        }
        assert(!memcmp(a,out[0],n*sizeof(float))&&!memcmp(b,out[1],n*sizeof(float)));
        assert(p[P_DELTA3]==q[P_DELTA3]&&p[P_FAST3]==q[P_FAST3]);
        assert(q[P_FFT16]==-100&&q[P_POST16]==-100);
        if(elapsed>=16384)assert(p[P_FFT16]>-30&&p[P_POST16]>-40);
        elapsed+=n;
    }
    run(1,0);
    assert(p[P_FFT16]==-100&&p[P_POST16]==-100&&p[P_FAST3]>-100);
    for(int mode=1;mode<=3;mode++) {
        p[P_SPECTRUM]=mode;
        msg=request(1);run(128,0);msg=request(0);
        tone(1000,.1,1,160,128);
        assert(p[P_FFT16]>-40&&((p[P_POST16]>-40)==(mode==3)));
        p[P_ENABLED]=0;run(128,0);p[P_ENABLED]=1;
        tone(1000,.1,1,160,128);
        assert(p[P_FFT16]==-100&&p[P_POST16]==-100);
    }
    msg=request(1);run(128,0);msg=request(0);
    p[P_SPECTRUM]=0;run(128,0);p[P_SPECTRUM]=3;
    tone(1000,.1,1,160,128);
    assert(p[P_FFT16]==-100&&p[P_POST16]==-100);
    end();d->deactivate(other);d->cleanup(other);
    printf("PASS %.0f Hz: patch:Get, 2.5 s expiry, resume, bypass, two instances, audio and Auto unchanged\n",sr);
}
static unsigned random_state=17;
static float noise(void){random_state=1664525u*random_state+1013904223u;return (random_state>>8)/16777216.f;}
static void stress(void) {
    int sizes[]={1,0,7,32,63,64,127,128,256,512};
    for(int k=0;k<500;k++) {
        for(int j=0;j<N_INPUTS;j++) {
            Spec s=bounds[j];
            p[s.port]=k%25==0?NAN:k%31==0?INFINITY:(k%11==0?s.lo:k%13==0?s.hi:s.lo+noise()*(s.hi-s.lo));
        }
        int n=sizes[k%10];
        for(int j=0;j<n;j++){l[j]=noise()-.5f;r[j]=noise()-.5f;}
        if(k%67==0)l[0]=NAN;
        if(k%23==0)r[0]=INFINITY;
        run(n,k%2);
    }
    for(int j=0;j<N_PORTS;j++)d->connect_port(h,j,NULL);
    d->run(h,128);
}
static void bench(void) {
    for(int mode=0;mode<7;mode++) {
        reset();
        for(int i=0;i<6;i++) {
            p[P_B1_GAIN+i*B_STRIDE]=mode==0?0:(i%2?2:-2);
            p[P_B1_DYN+i*B_STRIDE]=mode>=2?1:0;
            p[P_B1_AUTO+i*AUTO_STRIDE]=mode!=6;
        }
        p[P_ENABLED]=mode!=4;p[P_SPECTRUM]=mode==3?2:mode==5?3:0;
        p[P_HP_ON]=p[P_LP_ON]=mode>0;
        for(int j=0;j<128;j++){l[j]=noise()-.5f;r[j]=noise()-.5f;}
        for(int j=0;j<200;j++)d->run(h,128);
        double t=(double)clock()/CLOCKS_PER_SEC;
        for(int j=0;j<4000;j++)d->run(h,128);
        printf("native mode %d %.3f %% core\n",mode,100*((double)clock()/CLOCKS_PER_SEC-t)*sr/(4000*128));
    }
}
int main(int argc,char **argv) {
    assert(argc>=2);
    void *lib=dlopen(argv[1],RTLD_NOW|RTLD_LOCAL);
    if(!lib){fprintf(stderr,"%s\n",dlerror());return 2;}
    LV2_Descriptor_Function fn=(LV2_Descriptor_Function)dlsym(lib,"lv2_descriptor");
    assert(fn && !fn(1)); d=fn(0); assert(d && !strcmp(d->URI,LUODE_URI));
    assert(!d->instantiate(d,NAN,"./",NULL));
    start();
    if(argc==3&&!strcmp(argv[2],"bench")){run(1,0);bench();}
    else if(argc==3&&(!strcmp(argv[2],"render")||!strcmp(argv[2],"meters"))) {
        const int report=!strcmp(argv[2],"meters");
        float params[N_INPUTS];
        assert(fread(params,sizeof(float),N_INPUTS,stdin)==N_INPUTS);
        for(int i=0;i<N_INPUTS;i++)p[bounds[i].port]=params[i];
        float input[256];
        size_t used;
        while((used=fread(input,sizeof(float)*2,128,stdin))) {
            for(unsigned j=0;j<used;j++){l[j]=input[j*2];r[j]=input[2*j+1];}
            run(used,0);
            if(report) {
                float meters[N_METERS];
                for(int i=0;i<N_METERS;i++)meters[i]=p[output_ports[i]];
                assert(fwrite(meters,sizeof(float),N_METERS,stdout)==N_METERS);
                continue;
            }
            for(unsigned j=0;j<used;j++){input[j*2]=a[j];input[2*j+1]=b[j];}
            assert(fwrite(input,sizeof(float)*2,used,stdout)==used);
        }
    } else {
        audio();mode_switches();speed_changes();end();
        for(sr=44100;sr<=96000;sr=sr==44100?48000:sr*2){start();bass();stress();end();display_test();notify_test();}
        puts("PASS in-place, variable blocks, automation, extremes, invalid values at 44.1/48/96 kHz");
        dlclose(lib);return 0;
    }
    end();dlclose(lib);
}
