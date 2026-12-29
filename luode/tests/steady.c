// SPDX-License-Identifier: GPL-2.0-or-later
// Compare the static block path, including its 64-bit state, to the per-sample
// path that also handles transitions. The two banks never share filter memory.
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include "engine.h"

static double noise(void) {
    static uint32_t seed=197;
    seed=1664525u*seed+1013904223u;
    return (double)seed/4294967296.-.5;
}

static unsigned compare_paths(unsigned rate,int bands,int mixed) {
    float p[N_PORTS]={0};
    for(int i=0;i<N_INPUTS;i++)p[bounds[i].port]=bounds[i].initial;
    for(int i=0;i<NB;i++) {
        float *b=p+band_ports[i].base;
        b[0]=i<bands;
        b[1]=i%4;
        b[3]=(i%2?1.f:-1.f)*(2+i);
        b[5]=mixed?i%3:0;
        b[6]=0;
    }
    p[P_HP_ON]=p[P_LP_ON]=1;
    p[P_HP_TARGET]=mixed?1:0;
    p[P_LP_TARGET]=mixed;
    p[P_HP_FREQ]=35;p[P_LP_FREQ]=14000;
    // Cover both ends of the LP range as well as a nominal cutoff.
    if(bands==NB) {
        p[P_LP_FREQ]=rate==48000?500:20000;
        p[P_LP_RES]=rate==48000?1.4f:0;
    }
    Bank ref={0},test={0};
    setup(&ref,p,p,rate);setup(&test,p,p,rate);
    assert(test.steady&&test.n_eq==(unsigned)bands+2);
    assert(test.stereo_eq==!mixed);
    unsigned total=0;
    for(unsigned k=0;k<1024;k++) {
        unsigned n=k%2?QUANTUM-test.phase:(k/2)%(QUANTUM+1);
        SamplePair samples[QUANTUM];
        double left[QUANTUM],right[QUANTUM];
        for(unsigned j=0;j<n;j++) {
            double l=noise(),r=noise();
            switch(k/128) {
            case 1:r=l;break;
            case 2:r=-l;break;
            case 3:r=0;break;
            case 4:l=0;break;
            case 5:l*=1e-30;r*=1e-30;break;
            case 6:l=r=0;break;
            }
            samples[j]=(SamplePair){.m=(l+r)*.5,.d=(l-r)*.5};
            process(&ref,l,r,left+j,right+j);
        }
        steady(&test,samples,n);
        for(unsigned j=0;j<n;j++) {
            double gain=ramp(&test.level);
            double l=(samples[j].m+samples[j].d)*gain;
            double r=(samples[j].m-samples[j].d)*gain;
            assert(isfinite(l)&&isfinite(r));
            assert(!memcmp(&l,left+j,sizeof l)&&!memcmp(&r,right+j,sizeof r));
        }
        assert(ref.phase==test.phase);
        for(unsigned i=0;i<test.n_eq;i++) {
            const Section *a=ref.active[i],*b=test.active[i];
            for(unsigned j=0;j<b->count;j++)
                assert(!memcmp(a->eq[j].m,b->eq[j].m,sizeof b->eq[j].m));
        }
        total+=n;
    }
    return total;
}

int main(void) {
    const unsigned rates[]={44100,48000,96000};
    unsigned total=0;
    for(int i=0;i<3;i++)for(int mixed=0;mixed<=2;mixed++) {
        total+=compare_paths(rates[i],6,mixed);
        total+=compare_paths(rates[i],NB,mixed);
    }
    printf("PASS %u stereo frames, 6/12 bands plus HP/LP, M/S, partial blocks, exact double output and filter memory\n",total);
}
