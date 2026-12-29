// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "spectrum.h"
#include <stdlib.h>

// 32 slots cover two full FFT hops. Only audio samples cross into the
// worker. The immutable plan is shared until the worker has been joined.
enum { DISPLAY_SLOTS=32, SCOPE_SAMPLES=256, SCOPE_WAKE=4 };
typedef struct { int source; Pair samples[2][SCOPE_SAMPLES]; } DisplayJob;
typedef struct { float db[2][FFT_BANDS]; } DisplayResult;
typedef struct { Spectrum first,post; } DisplayState;
static bool display_compute(DisplayState *state,const DisplayJob *job,
                            DisplayResult *result,bool reset) {
    Spectrum *a=&state->first,*b=&state->post;
    const bool both=job->source==3;
    if(reset) {
        analyser_reset(a,job->source);
        analyser_reset(b,both?2:0);
    }
    for(unsigned i=0;i<SCOPE_SAMPLES;i++) {
        const Pair v=job->samples[0][i];
        analyse(a,v.re,v.im);
        if(both) {
            const Pair w=job->samples[1][i];
            analyse(b,w.re,w.im);
        }
    }
    if(!a->updated||(both&&!b->updated))return false;
    memcpy(result->db[0],a->db,sizeof(a->db));
    memcpy(result->db[1],b->db,sizeof(b->db));
    a->updated=b->updated=false;
    return true;
}
#include "display_queue.h"
typedef struct {
    DisplayQueue queue;
    DisplayJob *job;
    unsigned offset,chunks;
    int source;
} Scope;
static Scope *scope_create(const SpectrumPlan *plan) {
    Scope *s=calloc(1,sizeof(*s));
    if(s) {
        s->queue.state.first.plan=s->queue.state.post.plan=plan;
        s->queue.state.post.reference=&s->queue.state.first;
        if(!display_start(&s->queue)){free(s);return NULL;}
    }
    return s;
}
static void scope_destroy(Scope *s) {
    if(s){display_stop(&s->queue);free(s);}
}
static inline void scope_reset(Scope *s,int source) {
    if(!s)return;
    display_cancel(&s->queue);
    s->offset=s->chunks=0;
    s->job=NULL;
    s->source=source;
}
// Paired mode receives pre and post in order, even during in-place DSP.
// On overrun drop a whole chunk and invalidate the discontinuous FFT.
static inline void scope_push(Scope *s,int post,float l,float r) {
    if(!s->offset&&!post) {
        s->job=display_reserve(&s->queue);
        if(s->job)s->job->source=s->source;
        else display_cancel(&s->queue);
    }
    if(s->job)s->job->samples[post][s->offset]=(Pair){l,r};
    if(s->source==3&&!post)return;
    if(++s->offset==SCOPE_SAMPLES) {
        s->offset=0;
        if(s->job)display_commit(&s->queue,++s->chunks%SCOPE_WAKE==0);
    }
}
static inline void scope_take(Scope *s,Spectrum *a,Spectrum *b) {
    DisplayResult frame;
    if(s&&s->source&&display_latest(&s->queue,&frame)) {
        memcpy(a->db,frame.db[0],sizeof(a->db));
        memcpy(b->db,frame.db[1],sizeof(b->db));
        a->updated=true;b->updated=s->source==3;
    }
}
