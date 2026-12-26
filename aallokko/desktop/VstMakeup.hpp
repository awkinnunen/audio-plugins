// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "Schema.hpp"
#include <algorithm>
#include <cmath>

namespace aallokko {
// VST3 restores normalized automation. Changing the old parameter's minimum
// would turn a saved 0 dB into -30 dB. Preserve its 0..30 magnitude and
// append a direction switch for each slot, defaulting to boost. The panel
// and DSP use the same signed dB value as LV2.
struct VstMakeup {
    static constexpr unsigned slots=1+(P_B12_MAKEUP-P_B1_MAKEUP)/B_STRIDE;
    static constexpr unsigned count=N_INPUTS+slots;
    // Keep the twelve cut switches at 201..212, including preview builds.
    // The final LV2 input is Guard. Append it after all existing VST3 IDs.
    static constexpr unsigned firstCut=N_INPUTS-1, guardId=count-1;
    static_assert(bounds[firstCut].port==P_GUARD);
    static bool isCut(unsigned i){return i>=firstCut&&i<guardId;}
    static unsigned control(unsigned i){return i==guardId?firstCut:i;}
    static unsigned id(unsigned p){return p==P_GUARD?guardId:unsigned(param[p]);}
    bool cut[slots]={};

    static int index(unsigned p){
        return p>=P_B1_MAKEUP && p<=P_B12_MAKEUP && (p-P_B1_MAKEUP)%B_STRIDE==0
            ? int((p-P_B1_MAKEUP)/B_STRIDE) : -1;
    }
    float read(unsigned i,const float* ports)const{
        if(isCut(i))return cut[i-firstCut]?1.f:0.f;
        const auto p=bounds[control(i)].port;
        return index(p)>=0?std::abs(ports[p]):ports[p];
    }
    // Both host event orders (direction first or magnitude first) work.
    unsigned decode(unsigned i,float& value,const float* ports){
        if(isCut(i)){
            const auto slot=i-firstCut,p=P_B1_MAKEUP+slot*B_STRIDE;
            cut[slot]=value>=.5f;
            value=std::abs(ports[p])*(cut[slot]?-1.f:1.f);
            return p;
        }
        const auto p=bounds[control(i)].port;
        const int slot=index(p);
        if(slot>=0)value=std::clamp(value,0.f,bounds[control(i)].hi)*(cut[slot]?-1.f:1.f);
        return p;
    }
};
}
