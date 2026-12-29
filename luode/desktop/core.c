// SPDX-License-Identifier: GPL-2.0-or-later
// VST3 uses the same expiry counter as the standalone preview and MOD host.
#include "../src/plugin.c"
void luode_editor_request(LV2_Handle handle) {
    Plugin *x=handle;
    x->preview=true;
    request_display(x);
}
void luode_desktop_mode(LV2_Handle handle) {
    Plugin *x=handle;
    x->preview=true;
#ifdef MOD_ASYNC_SCOPE
    // VST3 has no LV2 URID map. Start the worker during instantiation.
    if(!x->scope)x->scope=scope_create(&x->plan);
#endif
}
#ifdef LUODE_DETAIL
unsigned luode_detail(LV2_Handle handle,unsigned *serial,float *bins) {
    Plugin *x=handle;
    if(!x->high||*serial==x->serial)return 0;
    *serial=x->serial;
    for(int i=0;i<2;++i)memcpy(bins+i*DETAIL_COUNT,x->detail[i].db,DETAIL_COUNT*sizeof(float));
    return x->spectrum.source;
}
#endif
