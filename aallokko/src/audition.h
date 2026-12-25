// Aallokko Dynamics Shaper. SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
// The full bus, transient bus and dry input are linearly independent.
// Sustain = full - transients, delta = processed - dry. The two per-slot
// buses tap the processed signal before Solo. Old and new banks share a
// single route, including while changing the band order or a detector.
enum {
    MIX, BAND, BAND_TRANSIENT, BAND_SUSTAIN, ALL_TRANSIENTS, ALL_SUSTAIN, DIFFERENCE
};
enum { SUM, HITS, DRY, SLOT_BUS, SLOT_HITS=SLOT_BUS+MAXB, BUS_COUNT=SLOT_HITS+MAXB };
typedef struct {
    float weight[BUS_COUNT],from[BUS_COUNT],target[BUS_COUNT];
    unsigned remaining,length;
    int mode,slot;
} Audition;
static inline void audition_set(Audition *a,int mode,int slot,bool initial){
    if(mode<BAND||mode>DIFFERENCE)mode=MIX;
    if(mode>=ALL_TRANSIENTS||mode==MIX)slot=0;
    else if(slot<1||slot>MAXB){mode=MIX;slot=0;}
    if(!initial&&a->mode==mode&&a->slot==slot)return;
    a->mode=mode;a->slot=slot;
    float *v=a->target;
    memset(v,0,sizeof(a->target));
    if(slot){
        v[SLOT_BUS+slot-1]=mode==BAND_TRANSIENT?0:1;
        v[SLOT_HITS+slot-1]=mode==BAND_TRANSIENT?1:mode==BAND_SUSTAIN?-1:0;
    }else{
        v[SUM]=mode==ALL_TRANSIENTS?0:1;
        v[HITS]=mode==ALL_TRANSIENTS?1:mode==ALL_SUSTAIN?-1:0;
        v[DRY]=mode==DIFFERENCE?-1:0;
    }
    if(initial){
        memcpy(a->weight,v,sizeof(a->weight));a->remaining=0;
    }else{
        memcpy(a->from,a->weight,sizeof(a->weight));a->remaining=a->length;
    }
}
static inline void audition_tick(Audition *a){
    if(!a->remaining)return;
    if(!--a->remaining){
        memcpy(a->weight,a->target,sizeof(a->weight));
        return;
    }
    float t=1-(float)a->remaining/a->length;
    t=t*t*(3-2*t);
    for(int i=0;i<BUS_COUNT;i++)a->weight[i]=a->from[i]+(a->target[i]-a->from[i])*t;
}
