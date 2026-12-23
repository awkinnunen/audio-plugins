// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "atom.h"
#include "urid.h"
#include "lv2.h"
#include "ports.h"
#include <stdbool.h>
#include <string.h>

// The editor asks for fresh spectra with a targeted patch:Get. It never writes
// an EQ parameter. Expire by processed samples, also on an unclean disconnect.
#define PATCH_URI "http://lv2plug.in/ns/ext/patch#"
#define DISPLAY_URI LUODE_URI "#spectrumFrame"
typedef struct {
    LV2_URID sequence, object, urid, get, property, frame, set, value, vector, real;
} DisplayIDs;

static inline void display_map(DisplayIDs *ids,const LV2_Feature *const *features) {
    for(;features&&*features;features++) {
        if(strcmp((*features)->URI,LV2_URID__map))continue;
        const LV2_URID_Map *m=(*features)->data;
        if(!m||!m->map)return;
        DisplayIDs v={
            m->map(m->handle,LV2_ATOM__Sequence),m->map(m->handle,LV2_ATOM__Object),
            m->map(m->handle,LV2_ATOM__URID),m->map(m->handle,PATCH_URI "Get"),
            m->map(m->handle,PATCH_URI "property"),m->map(m->handle,DISPLAY_URI),
            m->map(m->handle,PATCH_URI "Set"),m->map(m->handle,PATCH_URI "value"),
            m->map(m->handle,LV2_ATOM__Vector),m->map(m->handle,LV2_ATOM__Float)
        };
        if(v.sequence&&v.object&&v.urid&&v.get&&v.property&&v.frame)*ids=v;
        return;
    }
}

static inline bool display_get(const DisplayIDs *ids,const uint8_t *p,size_t n) {
    LV2_Atom_Object_Body object;
    if(n<sizeof(object))return false;
    memcpy(&object,p,sizeof(object));
    if(object.otype!=ids->get)return false;
    p+=sizeof(object);n-=sizeof(object);
    for(unsigned i=0;i<16&&n>=sizeof(LV2_Atom_Property_Body);i++) {
        LV2_Atom_Property_Body prop;
        memcpy(&prop,p,sizeof(prop));
        p+=sizeof(prop);n-=sizeof(prop);
        if(prop.value.size>n)return false;
        if(prop.key==ids->property&&prop.value.type==ids->urid&&prop.value.size==sizeof(LV2_URID)){
            LV2_URID uri;
            memcpy(&uri,p,sizeof(uri));
            return uri==ids->frame;
        }
        size_t bytes=(prop.value.size+7u)&~7u;
        if(bytes>n)return false;
        p+=bytes;n-=bytes;
    }
    return false; // A generic Get on preset restore must not wake the FFT.
}

static inline bool display_requested(const DisplayIDs *ids,const LV2_Atom_Sequence *seq) {
    if(seq->atom.type!=ids->sequence||seq->atom.size<sizeof(seq->body)||seq->atom.size>65536)return false;
    const uint8_t *p=(const uint8_t *)(seq+1);
    size_t n=seq->atom.size-sizeof(seq->body);
    for(unsigned i=0;i<32&&n>=sizeof(LV2_Atom_Event);i++) {
        LV2_Atom_Event ev;
        memcpy(&ev,p,sizeof(ev));
        p+=sizeof(ev);n-=sizeof(ev);
        if(ev.body.size>n)return false;
        if(ev.body.type==ids->object&&display_get(ids,p,ev.body.size))return true;
        size_t bytes=(ev.body.size+7u)&~7u;
        if(bytes>n)return false;
        p+=bytes;n-=bytes;
    }
    return false;
}

// One patch:Set object. The first property has a padded URID body. A single
// vector keeps both curves on the same FFT hop, even if the UI skips a frame.
typedef struct {
    LV2_Atom_Sequence seq;
    LV2_Atom_Event event;
    LV2_Atom_Object_Body object;
    LV2_Atom_Property_Body key;
    uint32_t property, pad;
    LV2_Atom_Property_Body value;
    LV2_Atom_Vector_Body vector;
    float version, mode, main[FFT_BANDS], post[FFT_BANDS];
} SpectrumMessage;
_Static_assert(sizeof(SpectrumMessage)==344,"Atom spectrum layout");
static inline void display_send(const DisplayIDs *ids,LV2_Atom_Sequence *out,
                                unsigned mode,const float *main,const float *post) {
    if(!out||!ids->sequence)return;
    const unsigned capacity=out->atom.size; // Host sets body capacity for each run.
    if(capacity<sizeof(out->body))return;
    if(!mode||!ids->set||!ids->value||!ids->vector||!ids->real||
       capacity<sizeof(SpectrumMessage)-sizeof(LV2_Atom)) {
        *out=(LV2_Atom_Sequence){.atom={sizeof(out->body),ids->sequence}};
        return;
    }
    SpectrumMessage msg={
        .seq={.atom={sizeof(msg)-sizeof(LV2_Atom),ids->sequence}},
        .event={.time.frames=0,.body={sizeof(msg)-sizeof(msg.seq)-sizeof(msg.event),ids->object}},
        .object={0,ids->set},
        .key={ids->property,0,{sizeof(LV2_URID),ids->urid}},
        .property=ids->frame,
        .value={ids->value,0,{sizeof(msg.vector)+(2+2*FFT_BANDS)*sizeof(float),ids->vector}},
        .vector={sizeof(float),ids->real},.version=1,.mode=(float)mode
    };
    memcpy(msg.main,main,sizeof(msg.main));
    memcpy(msg.post,post,sizeof(msg.post));
    memcpy(out,&msg,sizeof(msg));
}
