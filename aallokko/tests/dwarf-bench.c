// SPDX-License-Identifier: GPL-2.0-or-later
// Offline LV2 run() cost. No JACK client or audio device. Feed three
// binaries with the same 32 x 256 stereo input packet and control vector.
#define main functional_suite
#include "host.c"
#undef main
enum { PERIOD=256, SOURCE=32, WARM=96, COUNT=512, RUNS=6 };
static float pcm[SOURCE][2*PERIOD],params[N_INPUTS];

static void measure(const LV2_Descriptor *lib,const char *name,int turn,int which){
    d=lib;
    Host x;init(&x,48000);
    int index=0;
    for(int p=0;p<N_PORTS;++p)if(bounds[p].input)x.p[p]=params[index++];
    assert(index==N_INPUTS);
#ifdef AALLOKKO_HAS_GUARD
    // Compare the installed binary with the new build in both states.
    x.p[P_GUARD]=which==2;
#endif
    double seconds=0,times[COUNT];
    float peak=0;int frames=0;
    for(int j=-WARM;j<COUNT;j++){
        const float *src=pcm[(j+WARM)%SOURCE];
        for(int i=0;i<PERIOD;++i){x.in[0][i]=src[2*i];x.in[1][i]=src[2*i+1];}
        x.req=request(x.p[P_SPECTRUM]!=0&&(j+WARM)%128==0);
        x.buf.seq.atom.size=sizeof(x.buf)-8;
        double t=cpu_time();d->run(x.h,PERIOD);double took=cpu_time()-t;
        if(j<0)continue;
        seconds+=took;times[j]=took;
        frames+=x.buf.seq.atom.size>8;
        for(int c=0;c<2;++c)for(int i=0;i<PERIOD;++i){
            assert(isfinite(x.out[c][i]));
            if(!x.p[P_ENABLED])assert(x.out[c][i]==x.in[c][i]);
            peak=fmaxf(peak,fabsf(x.out[c][i]));
        }
    }
    assert(peak>0);
    assert((frames>0)==(x.p[P_ENABLED]!=0&&x.p[P_SPECTRUM]!=0));
    qsort(times,COUNT,sizeof(*times),compare_times);
    printf("%s,%d,%d,%.5f,%.2f,%.2f,%.8f,%d\n",name,turn,which,
        100.*seconds*48000/(COUNT*PERIOD),times[COUNT*99/100]*1.e6,times[COUNT-1]*1.e6,peak,frames);
    fflush(stdout);finish(&x);
}
int main(int argc,char **argv){
    assert(argc==5);
    void *handles[3];
    const LV2_Descriptor *lib[3];
    for(int i=0;i<3;i++){
        handles[i]=dlopen(argv[i+2],RTLD_NOW|RTLD_LOCAL);assert(handles[i]);
        const LV2_Descriptor* (*get)(uint32_t)=dlsym(handles[i],"lv2_descriptor");
        assert(get);lib[i]=get(0);assert(lib[i]&&!strcmp(lib[i]->URI,AALLOKKO_URI));
    }
    float tmp[N_INPUTS];
    for(int j=0;j<SOURCE;++j){
        assert(fread(tmp,sizeof(float),N_INPUTS,stdin)==N_INPUTS);
        if(!j)memcpy(params,tmp,sizeof(params));else assert(!memcmp(params,tmp,sizeof(params)));
        assert(fread(pcm[j],sizeof(float),PERIOD*2,stdin)==2*PERIOD);
    }
    for(int k=0;k<RUNS;++k)for(int i=0;i<3;++i){
        int which=(k+(k<3?i:2-i))%3;
        measure(lib[which],argv[1],k+1,which);
    }
    for(int i=0;i<3;i++)dlclose(handles[i]);
    return 0;
}
