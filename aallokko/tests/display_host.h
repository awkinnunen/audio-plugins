// Adapted for Aallokko Dynamics Shaper, 2026-12-25. GPL-2.0-or-later. See CREDITS.md.
// SPDX-License-Identifier: GPL-2.0-or-later
// Reproduce the targeted patch:Get event emitted by mod-host.
#pragma once
#include "lv2.h"
#include "atom.h"
#include "urid.h"
#include "ports.h"
#include <string.h>

typedef struct {
    LV2_Atom_Sequence seq;
    LV2_Atom_Event event;
    LV2_Atom_Object_Body object;
    LV2_Atom_Property_Body key;
    uint32_t value, pad;
} FrameRequest;
_Static_assert(sizeof(FrameRequest)==64,"LV2 event layout");
static LV2_URID test_map(void *handle, const char *uri) {
    (void)handle;
    const char *uris[]={LV2_ATOM__Sequence,LV2_ATOM__Object,LV2_ATOM__URID,
        "http://lv2plug.in/ns/ext/patch#Get","http://lv2plug.in/ns/ext/patch#property",
        AALLOKKO_URI "#spectrumFrame","http://lv2plug.in/ns/ext/patch#Set",
        "http://lv2plug.in/ns/ext/patch#value",LV2_ATOM__Vector,LV2_ATOM__Float};
    for(unsigned i=0;i<sizeof(uris)/sizeof(*uris);i++)if(!strcmp(uris[i],uri))return i+1;
    return 0;
}
static LV2_URID_Map mapper={NULL,test_map};
static const LV2_Feature feature={LV2_URID__map,&mapper};
static const LV2_Feature *const features[]={&feature,NULL};
static FrameRequest request(int send) {
    return (FrameRequest){
        .seq={.atom={send?56u:8u,1}},.event={.time.frames=0,.body={32,2}},
        .object={0,4},.key={5,0,{4,3}},.value=6
    };
}
