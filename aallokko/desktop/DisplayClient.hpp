// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "Schema.hpp"
#include "lv2.h"
#include "atom.h"
#include "urid.h"
#include <cstring>

namespace aallokko {
// Present the same small patch:Get client to the C engine as the LV2 host.
// The fixed ID table is local to this instance. No mapping is done in run().
struct DisplayClient {
    static uint32_t map(void*,const char* uri) {
        const char* names[]={LV2_ATOM__Sequence,LV2_ATOM__Object,LV2_ATOM__URID,
            "http://lv2plug.in/ns/ext/patch#Get","http://lv2plug.in/ns/ext/patch#property",
            AALLOKKO_URI "#spectrumFrame","http://lv2plug.in/ns/ext/patch#Set",
            "http://lv2plug.in/ns/ext/patch#value",LV2_ATOM__Vector,LV2_ATOM__Float};
        for(unsigned i=0;i<sizeof(names)/sizeof(*names);i++)
            if(!std::strcmp(names[i],uri))return i+1;
        return 0;
    }
    LV2_URID_Map mapper{nullptr,map};
    LV2_Feature feature{LV2_URID__map,&mapper};
    const LV2_Feature* features[2]={&feature,nullptr};
    struct Request {
        LV2_Atom_Sequence seq;
        LV2_Atom_Event event;
        LV2_Atom_Object_Body object;
        LV2_Atom_Property_Body key;
        uint32_t property,pad;
    } req{};
    struct Response {
        Request header;
        LV2_Atom_Property_Body value;
        LV2_Atom_Vector_Body vector;
        float version,mode,bins[2*hdCount];
    } reply{};
    static_assert(sizeof(Request)==64 && sizeof(Response)==96+8*hdCount);
    void connect(const LV2_Descriptor* dsp,LV2_Handle instance) {
        req.seq.atom.type=1;
        req.event.body={32,2};
        req.object={0,4};req.key={5,0,{4,3}};req.property=6;
        dsp->connect_port(instance,P_DISPLAY_REQUEST,&req);
        dsp->connect_port(instance,P_DISPLAY_NOTIFY,&reply);
    }
    void begin(bool request) {
        req.seq.atom.size=request?56:8;
        reply.header.seq.atom.size=sizeof(reply)-sizeof(LV2_Atom);
    }
    unsigned read(float* bins) const {
        if(reply.header.seq.atom.size!=sizeof(reply)-sizeof(LV2_Atom)||reply.version!=1)return 0;
        std::memcpy(bins,reply.bins,sizeof(reply.bins));return unsigned(reply.mode);
    }
};
}
