// SPDX-License-Identifier: GPL-2.0-or-later
// VST3 uses the same expiry counter as the standalone preview and MOD host.
#include "../src/plugin.c"
void luode_editor_request(LV2_Handle handle) {
    Plugin *x=handle;
    x->preview=true;
    request_display(x);
}
void luode_desktop_mode(LV2_Handle handle) {
    ((Plugin *)handle)->preview=true;
}
