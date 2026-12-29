// SPDX-License-Identifier: GPL-2.0-or-later
#define _POSIX_C_SOURCE 200809L
#include <assert.h>
#include <stdio.h>
#include <time.h>
#include "async_scope.h"
static SpectrumPlan plan;
static Spectrum first,post,a,b;
static void drain(Scope *s) {
    for(unsigned tries=0;dq_read(&s->queue.consumed)!=s->queue.write_index;tries++) {
        assert(tries<1000);
        nanosleep(&(struct timespec){0,1000000},NULL);
    }
}
int main(void) {
    analyser_init(&plan,&first,&post,48000);
    Scope *s=scope_create(&plan);
    assert(s);
    unsigned count=0;
    for(int mode=1;mode<=3;mode++) {
        scope_reset(s,mode);
        analyser_reset(&first,mode);analyser_reset(&post,mode==3?2:0);
        for(unsigned j=0;j<10*NFFT;j++) {
            float l=.25f*sinf(.015f*j),r=.6f*cosf(.14f*j);
            if(j>=6*NFFT)l=r=0;
            analyse(&first,l,r);scope_push(s,0,l,r);
            if(mode==3) {
                analyse(&post,l*.25f,-r);scope_push(s,1,l*.25f,-r);
            }
            if((j+1)%NFFT)continue;
            drain(s);
            a.updated=b.updated=false;
            scope_take(s,&a,&b);
            assert(a.updated==first.updated&&b.updated==post.updated);
            if(a.updated) {
                assert(!memcmp(a.db,first.db,sizeof(a.db)));
                assert(!memcmp(b.db,post.db,sizeof(b.db)));
                count++;
            }
            first.updated=post.updated=false;
        }
        // Cancel a partial chunk and a frame still in flight.
        for(int j=0;j<NFFT+125;j++) {
            scope_push(s,0,.1f,.2f);
            if(mode==3)scope_push(s,1,.2f,.3f);
        }
        scope_reset(s,0);drain(s);
        DisplayResult frame;
        assert(!display_latest(&s->queue,&frame));
    }
    assert(count==27);
    scope_reset(s,1);
    // Producer must stay bounded even if the worker cannot keep up.
    for(int i=0;i<80*NFFT;i++)scope_push(s,0,.1f,.2f);
    scope_destroy(s);
    puts("PASS 27 exact async FFT frames, paired channels, cancellation and shutdown under load");
}
