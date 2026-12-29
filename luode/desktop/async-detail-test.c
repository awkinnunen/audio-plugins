// SPDX-License-Identifier: GPL-2.0-or-later
#define _POSIX_C_SOURCE 200809L
#define LUODE_DETAIL
#define MOD_ASYNC_SCOPE
#include "core.c"
#include <assert.h>
#include <stdio.h>
#include <time.h>

// Only the test host waits. Drain a whole hop before comparing with the
// synchronous analyser to make delivery independent of OS scheduling.
static void drain(Scope *s) {
    for(unsigned tries=0;dq_read(&s->queue.consumed)!=s->queue.write_index;tries++) {
        assert(tries<2000);
        nanosleep(&(struct timespec){0,100000},NULL);
    }
}
static void check(unsigned rate) {
    Plugin *x=create(lv2_descriptor(0),rate,"",NULL);
    assert(x);
    luode_desktop_mode(x);
    assert(x->scope);
    reset(x);
    Scope *s=x->scope;
    static Spectrum pair[2];
    static Detail ref[2];
    SpectrumPlan plan;
    analyser_init(&plan,pair,pair+1,rate);
    unsigned count=0;
    for(int pass=0;pass<6;pass++) {
        const int mode=1+pass%3;
        const int hop=32*x->resolution.step;
        scope_reset(s,mode);
        s->resolution=&x->resolution;s->output=x->detail;
        for(int k=0;k<2;k++) {
            detail_reset(ref+k);
            analyser_reset(pair+k,k?(mode==3?2:0):mode);
        }
        for(int j=0;j<hop*72;j++) {
            float l=.25f*sinf(.015f*j),r=.6f*cosf(.14f*j);
            if(j>=6*hop&&j<59*hop)l=r=0;
            detail_sample(ref,&x->resolution,pair,l,r);
            scope_push(s,0,l,r);
            if(mode==3) {
                detail_sample(ref+1,&x->resolution,pair+1,l*.25f,-r);
                scope_push(s,1,l*.25f,-r);
            }
            if((j+1)%hop)continue;
            drain(s);
            x->spectrum.updated=x->post.updated=false;
            scope_take(s,&x->spectrum,&x->post);
            assert(x->spectrum.updated==pair[0].updated&&x->post.updated==pair[1].updated);
            if(x->spectrum.updated) {
                for(int k=0;k<2;k++) {
                    assert(!memcmp(x->detail[k].db,ref[k].db,sizeof(ref[k].db)));
                    assert(!memcmp((k?x->post.db:x->spectrum.db),pair[k].db,sizeof(pair[k].db)));
                }
                count++;
            }
            pair[0].updated=pair[1].updated=false;
        }
        scope_reset(s,0); // discard a late result before returning to regular FFT
        assert(!s->resolution&&!s->output);
    }
    assert(count>360);
    cleanup(x);
    printf("PASS %u Hz, %u exact asynchronous detail frames including silence and restart\n",rate,count);
}
int main(void){check(44100);check(48000);check(96000);}
