// SPDX-License-Identifier: GPL-2.0-or-later
// Compare the previous DSP with Speed both disconnected and at its default.
#include <assert.h>
#include <dlfcn.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "lv2.h"
#include "ports.h"

typedef struct {
    void *lib;const LV2_Descriptor *api;LV2_Handle h;
    float p[N_PORTS], input[2][512], output[2][512];
} Instance;

static void start(Instance *x,const char *path,unsigned rate) {
    x->lib=dlopen(path,RTLD_NOW|RTLD_LOCAL);assert(x->lib);
    LV2_Descriptor_Function get=(LV2_Descriptor_Function)dlsym(x->lib,"lv2_descriptor");
    assert(get);x->api=get(0);
    assert(x->api&&!strcmp(x->api->URI,LUODE_URI));
    x->h=x->api->instantiate(x->api,rate,"./",NULL);assert(x->h);
    for(int k=4;k<P_DISPLAY_REQUEST;k++)x->api->connect_port(x->h,k,x->p+k);
    for(int k=0;k<2;k++)x->api->connect_port(x->h,k,x->input[k]);
    x->api->activate(x->h);
}
static unsigned rng=713;
static float random_value(void) {
    rng=1664525u*rng+1013904223u;
    return (rng>>8)/16777216.f;
}
static void defaults(float *p) {
    for(int j=0;j<N_INPUTS;j++)p[bounds[j].port]=bounds[j].initial;
}
static void settings(float *p,int scene) {
    defaults(p);
    for(int i=0;i<6;i++) {
        float *b=p+P_B1_ON+B_STRIDE*i;
        b[0]=scene==9?0:1;
        b[1]=i%3;
        b[3]=scene==8?0:(float)(i%2?-4:3);
        b[5]=scene%2?i%3:0;
        b[6]=scene>=3&&scene<=7?(i%2?1:2):0;
        p[P_B1_AUTO+i*AUTO_STRIDE]=scene==5?0:scene==7?i%2:1;
    }
    p[P_HP_ON]=scene!=9;p[P_HP_FREQ]=scene%2?5:80;
    p[P_LP_ON]=scene%3!=0;p[P_HP_TARGET]=scene%3;
    p[P_SPECTRUM]=scene%4;
    p[P_LEVEL]=scene%2?-3:1;
    if(scene==2||scene==4)p[P_HP_TARGET]=0;
}
static void same(const float *a,const float *b,int n,int block,const char *name) {
    if(memcmp(a,b,n*sizeof(float))) {
        for(int i=0;i<n;i++)if(memcmp(a+i,b+i,sizeof(float))){
            fprintf(stderr,"%s mismatch in block %d at %d: %.9g vs %.9g\n",name,block,i,a[i],b[i]);
            abort();
        }
    }
}
int main(int argc,char **argv) {
    assert(argc==3);
    const int sizes[]={128,256,1,7,0,31,32,63,64,127,129,257,512};
    for(int rate=44100;rate<=96000;rate=rate==44100?48000:rate*2) {
        Instance a[2]={0};
        for(int i=0;i<2;i++)start(a+i,argv[1+i],rate);
        float *p=a[0].p;
        unsigned total=0;
        for(int k=0;k<4100;k++) {
            if(k%173==0)for(int j=P_B1_SPEED;j<=P_B6_SPEED;j++)
                a[1].api->connect_port(a[1].h,j,(k/173)%2?NULL:a[1].p+j);
            if(k<2700) {
                if(k%90==0)settings(p,(k/90)%10);
                if(k%90==45)p[P_ENABLED]=0;
                if(k%90==46||k%90==72)p[P_ENABLED]=1;
                if(k%90==64)p[P_ENABLED]=0;
                if(k%90==69)p[P_HP_FREQ]=10;
            } else {
                // Long, aligned and partial identical frames, silence and
                // attacks. Keep In+Out running while the signals diverge.
                if(k==2700){defaults(p);p[P_SPECTRUM]=3;}
                if(k==2850)p[P_LEVEL]=-4;
                if(k==2943)p[P_LEVEL]=0;
                if(k==3112)p[P_B2_GAIN]=2;
                if(k==3251)p[P_B2_GAIN]=0;
                if(k==3953)p[P_B3_DYN]=1;
            }
            p[P_RESET_PEAK]=k%137==0;
            if(k>=1800&&k<2700&&k%3==0) {
                for(int j=0;j<4;j++) {
                    const Spec *v=&bounds[(int)(random_value()*N_INPUTS)];
                    if(v->port>=P_B1_SPEED)continue;
                    // Feed the reference only shapes it implements. Tilt has
                    // its own pivot, direction and modulation tests.
                    float max=v->hi;
                    for(unsigned i=0;i<6;i++)if(v->port==P_B1_SHAPE+i*B_STRIDE)max=2;
                    p[v->port]=v->lo+random_value()*(max-v->lo);
                }
            }
            int n=sizes[k%(sizeof(sizes)/sizeof(sizes[0]))],in_place=k%2;
            total+=n;
            for(int j=0;j<N_INPUTS;j++)a[1].p[bounds[j].port]=p[bounds[j].port];
            for(int j=0;j<n;j++)for(int c=0;c<2;c++) {
                float v=random_value()-.5f;
                if((k/20)%6==2)v*=1e-4f;
                if((k/20)%6==3)v=0;
                if(k>=3270&&k<3780)v=0;
                a[0].input[c][j]=a[1].input[c][j]=v;
            }
            for(int i=0;i<2;i++) {
                for(int c=0;c<2;c++)a[i].api->connect_port(a[i].h,c+2,(in_place?a[i].input:a[i].output)[c]);
                a[i].api->run(a[i].h,n);
            }
            for(int c=0;c<2;c++)same((in_place?a[0].input:a[0].output)[c],(in_place?a[1].input:a[1].output)[c],n,k,"audio");
            same(a[0].p,a[1].p,N_PORTS,k,"port");
        }
        for(int i=0;i<2;i++){a[i].api->deactivate(a[i].h);a[i].api->cleanup(a[i].h);dlclose(a[i].lib);}
        printf("PASS %d Hz: %u stereo frames, 4100 blocks, automation, silence, reuse, bypass, audio and all meters bit-identical to previous binary\n",rate,total);
    }
}
