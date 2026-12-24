// SPDX-License-Identifier: GPL-2.0-or-later
#define LUODE_DETAIL
#include "core.c"
#include "../tests/display_host.h"
#include <assert.h>
#include <stdio.h>
#include <time.h>
static LV2_URID map_hd(void *handle,const char *uri) {
    return !strcmp(uri,LUODE_URI "#detailFrame")?11:test_map(handle,uri);
}
static void check(unsigned rate) {
    mapper.map=map_hd;
    const LV2_Descriptor* d=lv2_descriptor(0);
    Plugin *x=create(d,rate,"",features),*ref=create(d,rate,"",NULL);
    float p[N_PORTS]={0},q[N_PORTS]={0};
    for(int i=0;i<N_INPUTS;i++)p[bounds[i].port]=bounds[i].initial;
    p[P_LEVEL]=-4;p[P_SPECTRUM]=3;
    memcpy(q,p,sizeof p);q[P_SPECTRUM]=0;
    for(int i=4;i<N_PORTS;i++)if(i!=P_DISPLAY_REQUEST&&i!=P_DISPLAY_NOTIFY) {
        connect_port(x,i,p+i);connect_port(ref,i,q+i);
    }
    float audio[6][256];
    for(int i=0;i<4;i++){connect_port(x,i,audio[i]);connect_port(ref,i,audio[i<2?i:i+2]);}
    FrameRequest msg=request(1);
    union {LV2_Atom_Sequence seq;uint32_t words[512];} packet;
    connect_port(x,P_DISPLAY_REQUEST,&msg);connect_port(x,P_DISPLAY_NOTIFY,&packet);
    const unsigned hop=rate<72000?1024:2048;
    const double tones[]={20,25,55,80,115,157,285,440,620,1000,4700,12000,19000};
    double maxerror=0,scatter=0,seconds=0;
    for(unsigned j=0;j<sizeof tones/sizeof *tones;j++) {
        reset(x);reset(ref);
        const double f=tones[j];int frames=0;unsigned last=0;
        for(unsigned t=0;t<rate;t+=256) {
            for(int i=0;i<256;i++){
                audio[0][i]=(float)(.25*sin(TAU*f*(t+i)/rate));audio[1][i]=-audio[0][i];
            }
            msg=request(!t);msg.value=11;
            memset(&packet,0x55,sizeof packet);
            packet.seq.atom.size=t<hop*2?2000:2040;
            clock_t start=clock();run(x,256);seconds+=(double)(clock()-start)/CLOCKS_PER_SEC;
            run(ref,256);
            assert(!memcmp(audio[2],audio[4],sizeof(float)*512));
            assert(packet.words[506]==0x55555555);
            if(t<2*hop)assert(packet.words[0]==8);
            if(packet.words[0]==8)continue;
            assert(packet.words[0]==2016&&packet.words[14]==11&&packet.words[18]==1944);
            float values[2+2*DETAIL_COUNT];memcpy(values,packet.words+22,sizeof values);
            assert(values[0]==1 && values[1]==3);
            if(last)assert(t-last==hop);
            last=t;frames++;
        }
        assert(frames==(int)((rate+255)/256*256/hop)-2);
        int k=0;
        for(int i=1;i<DETAIL_COUNT;i++)if(x->detail[0].db[i]>x->detail[0].db[k])k=i;
        double hz=20*pow(1000.,k/240.);
        double in=x->detail[0].db[k],out=x->detail[1].db[k];
        double err=fabs(in+12.0412);
        if(err>maxerror)maxerror=err;
        if(fabs(hz/f-1)>scatter)scatter=fabs(hz/f-1);
        assert(fabs(in-out-4)<.005);
        if(err>.6||fabs(hz/f-1)>.032)printf("outlier %.0f Hz -> %.1f Hz %.3f dB\n",f,hz,in);
    }
    printf("HD %u Hz, %u samples/hop, %.2f fps, max %.2f%% freq / %.2f dB, %.2f%% incl. EQ+timer\n",
           rate,hop,(double)rate/hop,scatter*100,maxerror,100*seconds/(sizeof tones/sizeof *tones));
    assert(scatter<.032&&maxerror<.6);
    // After both histories empty, a single non-silent channel must
    // restart immediately, including when input and output are identical.
    p[P_LEVEL]=0;
    for(unsigned t=0;t<rate;t+=256) {
        memset(audio[0],0,sizeof(float)*512);
        msg=request(t==0);msg.value=11;packet.seq.atom.size=2040;run(x,256);
    }
    assert(x->high&&x->detail[0].db[80]==-100);
    for(unsigned t=0;t<rate/3;t+=256) {
        for(int i=0;i<256;i++)audio[1][i]=.2f*sin(TAU*1700*(t+i)/rate);
        msg=request(0);packet.seq.atom.size=2040;run(x,256);
    }
    assert(x->detail[0].db[154]>-20&&x->detail[1].db[154]>-20);
    // Expiry, including the bars, must not disable actual dynamics.
    p[P_B3_DYN]=1;
    for(unsigned i=0;i<rate*3;i+=256){packet.seq.atom.size=2040;run(x,256);}
    assert(!x->high&&!x->meter_left&&x->bank.n_det==1&&p[P_IN_METER]==-100);
    p[P_SPECTRUM]=0;msg=request(1);msg.value=11;packet.seq.atom.size=2040;run(x,256);
    assert(!x->high&&p[P_IN_METER]>-15&&p[P_OUT_METER]>-40);
    free(x);free(ref);
}
int main(void){check(44100);check(48000);check(96000);}
