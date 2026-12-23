// SPDX-License-Identifier: GPL-2.0-or-later
#include "core.c"
#include <assert.h>
#include <stdio.h>
static void check(unsigned rate) {
    const LV2_Descriptor* d=lv2_descriptor(0);
    Plugin *x=create(d,rate,"",NULL),*reference=create(d,rate,"",NULL);
    assert(x&&reference);
    luode_desktop_mode(x);
    luode_desktop_mode(reference);
    float p[N_PORTS]={0},r[N_PORTS]={0};
    for(int i=0;i<N_INPUTS;++i)p[bounds[i].port]=bounds[i].initial;
    p[P_B3_GAIN]=6;p[P_B3_DYN]=1;p[P_B3_SENSITIVITY]=80;p[P_SPECTRUM]=3;
    memcpy(r,p,sizeof p); r[P_SPECTRUM]=0;
    for(int k=4;k<N_PORTS;++k)if(k!=P_DISPLAY_REQUEST&&k!=P_DISPLAY_NOTIFY){connect_port(x,k,p+k);connect_port(reference,k,r+k);}
    float a[256],b[256],out[2][256],dry[2][256];
    for(int k=0;k<2;k++){
        connect_port(x,k,k?b:a);connect_port(reference,k,k?b:a);
        connect_port(x,k+2,out[k]);connect_port(reference,k+2,dry[k]);
    }
    reset(x);reset(reference);
    int running=0,asleep=0,awake=0;
    for(unsigned t=0;t<rate*6;t+=256) {
        for(int i=0;i<256;++i) {
            a[i]=(float)(.4*sin(TAU*397*(t+i)/rate));b[i]=.7f*a[i];
        }
        if(t==0||t==256*(rate*4/256))luode_editor_request(x);
        run(x,256);run(reference,256);
        assert(!memcmp(out,dry,sizeof out));
        assert(p[P_DELTA3]==r[P_DELTA3]&&p[P_FAST3]==r[P_FAST3]);
        if(t>rate && t<rate*2 && x->spectrum.source==3&&x->post.source==2)running++;
        if(t>rate*3 && t<rate*4-512) {
            assert(!x->spectrum.source&&!x->post.source&&p[P_FAST3]>-100);
            asleep++;
        }
        if(t>rate*5 && x->spectrum.source==3 && x->post.source==2)awake++;
    }
    assert(running&&asleep&&awake);
    p[P_SPECTRUM]=0;run(x,256);assert(!x->spectrum.source&&!x->post.source);
    free(x);free(reference);
    printf("PASS %u Hz paired analyser, sleep and resume, identical audio and Auto meters\n",rate);
}
int main(void){check(44100);check(48000);check(96000);}
