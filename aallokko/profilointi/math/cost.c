// SPDX-License-Identifier: GPL-2.0-or-later
// Native-only A/B. No change of audio device, no playback. Only time run().
#define main suite_main
#include "../../tests/host.c"
#undef main
enum { LENGTH=256, SOURCE=32, COUNT=1536 };
static float controls[N_INPUTS],pcm[SOURCE][2*LENGTH];
static double cpu(void *so){
    const LV2_Descriptor *(*get)(uint32_t)=dlsym(so,"lv2_descriptor");
    d=get(0);
    Host x;init(&x,48000);
    int pos=0;
    for(int k=0;k<N_PORTS;k++)if(bounds[k].input)x.p[k]=controls[pos++];
    assert(pos==N_INPUTS&&x.p[P_SPECTRUM]==0&&x.p[P_MONITOR_MODE]==0);
    for(int j=0;j<12;j++)assert(x.p[P_B1_PUNCH+B_STRIDE*j]==0&&x.p[P_B1_SUSTAIN+B_STRIDE*j]==0);
    double seconds=0;
    for(int n=-160;n<COUNT;n++){
        const float *frame=pcm[(n+160)%SOURCE];
        for(int i=0;i<LENGTH;i++){
            x.in[0][i]=frame[2*i];x.in[1][i]=frame[2*i+1];
        }
        x.req=request(0);x.buf.seq.atom.size=sizeof(x.buf)-8;
        double t=cpu_time();d->run(x.h,LENGTH);t=cpu_time()-t;
        if(n>=0)seconds+=t;
    }
    finish(&x);
    return 100*seconds*48000/(COUNT*LENGTH);
}
int main(int argc,char **argv){
    assert(argc==4);
    void *lib[2]={dlopen(argv[1],RTLD_NOW),dlopen(argv[2],RTLD_NOW)};
    assert(lib[0]&&lib[1]);
    for(int j=0;j<SOURCE;j++){
        assert(fread(controls,sizeof(float),N_INPUTS,stdin)==N_INPUTS);
        assert(fread(pcm[j],sizeof(float),2*LENGTH,stdin)==2*LENGTH);
    }
    for(int i=0;i<8;i++){
        double v[2];
        for(int j=0;j<2;j++){int k=(i+j)%2;v[k]=cpu(lib[k]);}
        printf("%s,%d,%.7f,%.7f\n",argv[3],i+1,v[0],v[1]);
    }
    dlclose(lib[0]);dlclose(lib[1]);return 0;
}
