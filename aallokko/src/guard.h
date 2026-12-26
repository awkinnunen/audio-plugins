// Aallokko Dynamics Shaper. SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include <math.h>
#include <stdbool.h>

// Stereo-linked, zero-lookahead sample peak limiter at 0 dBFS.
// Double precision keeps the envelope from stalling short of unity.
typedef struct {
    double gain,release,bypassStep;
    bool enabled,hit;
} OutputGuard;

static inline void guard_init(OutputGuard *g,double rate){
    *g=(OutputGuard){.gain=1.,.release=1.-exp(-1./(.1*rate)),.bypassStep=1./(.005*rate),.enabled=true};
}

static inline float guard_process(OutputGuard *g,float *l,float *r,float peak){
    if(g->gain==1. && (!g->enabled||peak<=1.f))return peak;
    if(!g->enabled){
        // Ease out an existing reduction in at most 5 ms on manual bypass.
        g->gain=fmin(1.,g->gain+g->bypassStep);
    }else{
        g->gain+=(1.-g->gain)*g->release;
        if(g->gain>1.-1.e-8)g->gain=1.;
        if(peak*g->gain>1.){
            // Apply the required gain to the same stereo pair.
            g->gain=1./peak;
            g->hit=true;
        }
    }
    *l=(float)(*l*g->gain);
    *r=(float)(*r*g->gain);
    return fmaxf(fabsf(*l),fabsf(*r));
}
