// SPDX-License-Identifier: GPL-3.0-only
// One render per edit. Same input, block boundaries and parameter order on
// native LV2 and in the browser. The player handles bypass and monitor gain.
#include <cstdint>
#include <cstring>
#include "settings.hpp"

#if defined(FAST) && !defined(REFERENCE)
// The LV2 engine and its delay vectors allocate at instantiation. Keep the
// WASM reactor freestanding, with no exception runtime or WASI file imports.
#include <cstdlib>
void* operator new(size_t n){
    if(void* p=std::malloc(n?n:1))return p;
    __builtin_trap();
}
void operator delete(void* p) noexcept {std::free(p);}
void operator delete(void* p,size_t) noexcept {std::free(p);}
#endif

#if defined(ZAM) && !defined(REFERENCE)
#include "ZamCore.hpp"
#else
#include "lv2.h"
#include "urid.h"
#include "state.h"
#ifdef REFERENCE
#include <dlfcn.h>
#include <cstdio>
static LV2_Descriptor_Function descriptor;
#else
#define descriptor lv2_descriptor
#endif

// Map Deusva state keys in the same order as the saved pedalboard.
static const char* names[128];
static unsigned used;
static uint32_t mapUri(void*,const char* uri) {
    for(unsigned i=1;i<=used;i++) if(!strcmp(names[i],uri))return i;
    if(used==127)return 0;
    const auto len=strlen(uri);
    static char storage[128][180];
    if(len>=180)return 0;
    ++used;
    names[used]=static_cast<const char*>(memcpy(storage[used],uri,len+1));
    return used;
}
#ifdef DEUSVA
static const void* retrieve(void*,uint32_t key,size_t* size,uint32_t* type,uint32_t* flags) {
    if(!key||key>used)return nullptr;
    *flags=LV2_STATE_IS_POD|LV2_STATE_IS_PORTABLE;
    *size=4;
    const char* uri=names[key];
    const char prefix[]="urn:plugarikehitys:usva#level";
    if(!strncmp(uri,prefix,sizeof(prefix)-1)){
        unsigned band=uri[sizeof(prefix)-1]-'0';
        if(band>8)return nullptr;
        *type=mapUri(nullptr,"http://lv2plug.in/ns/ext/atom#Float");
        return &profile[band];
    }
    if(!strcmp(uri,"urn:plugarikehitys:usva#humMask")){
        *type=mapUri(nullptr,"http://lv2plug.in/ns/ext/atom#Int");
        return &humMask;
    }
    return nullptr;
}
#endif
#endif

constexpr unsigned blocks=(frames+step-1)/step;
static float samples[channels*frames+extra], params[portCount];
static float output[2*frames+blocks*meterCount+learnBlocks*meterCount];
extern "C" float* input(){return samples;}
extern "C" float* controls(){return params;}
extern "C" float* render(int learn){
    float* trace=output+2*frames;
    auto readMeters=[](float* dest) {
        for(auto i:meterPorts)*dest++=params[i];
    };
#if defined(ZAM) && !defined(REFERENCE)
    // Only the DPF wrapper is removed. The original filter, detector, gain
    // reduction and metering functions run here without edits.
    desktop::ZaMultiCompX2Plugin dsp(48000);
    for(auto i:controlPorts)dsp.setParameterValue(i-4,params[i]);
    dsp.activate();
#else
    const auto* api=descriptor(0);
    LV2_URID_Map mapper{nullptr,mapUri};
    LV2_Feature mapping{LV2_URID__map,&mapper};
    struct Option { uint32_t context,subject,key,size,type; const void* value; };
    Option opts[]={{0,0,mapUri(nullptr,"http://lv2plug.in/ns/ext/buf-size#nominalBlockLength"),
        4,mapUri(nullptr,"http://lv2plug.in/ns/ext/atom#Int"),&step},{}};
    LV2_Feature options{"http://lv2plug.in/ns/ext/options#options",opts};
    const LV2_Feature* features[]={&mapping,&options,nullptr};
    auto h=api->instantiate(api,48000,"./",features);
    if(!h)return nullptr;
    for(unsigned i=2*channels;i<portCount;i++)api->connect_port(h,i,params+i);
#ifdef DEUSVA
    const auto* state=static_cast<const LV2_State_Interface*>(api->extension_data(LV2_STATE__interface));
    if(!state||state->restore(h,retrieve,nullptr,0,features)){
        api->cleanup(h);
        return nullptr;
    }
    if(learn){
        // A restored momentary button may be high at activation. Establish
        // a real rising edge after one quiet block, then process two seconds.
        api->activate(h);
        float scratch[step];
        api->connect_port(h,1,scratch);
        for(unsigned j=0;j<=learnBlocks;j++){
            params[2]=(j==1)?1:0;
            api->connect_port(h,0,samples+frames+j*step);
            api->run(h,step);
            if(j)readMeters(trace+(blocks+j-1)*meterCount);
        }
        if(params[8]!=2){api->cleanup(h);return nullptr;}
        if(api->deactivate)api->deactivate(h);
    }
#endif
    if(api->activate)api->activate(h);
#endif
    for(unsigned pos=0;pos<frames;pos+=step) {
        const unsigned n=frames-pos<step ? frames-pos:step;
#if defined(ZAM) && !defined(REFERENCE)
        const float* in[]={samples+pos,samples+frames+pos};
        float* out[]={output+pos,output+frames+pos};
        dsp.run(in,out,n);
        for(auto i:meterPorts)params[i]=dsp.getParameterValue(i-4);
#else
        for(unsigned i=0;i<channels;i++){
            api->connect_port(h,audioInputs[i],samples+i*frames+pos);
            api->connect_port(h,audioOutputs[i],output+i*frames+pos);
        }
        api->run(h,n);
#endif
        readMeters(trace);
        trace+=meterCount;
    }
#if !defined(ZAM) || defined(REFERENCE)
    if(api->deactivate)api->deactivate(h);
    api->cleanup(h);
#endif
    if(channels==1)memcpy(output+frames,output,frames*sizeof(float));
    return output;
}
#ifdef REFERENCE
int main(int argc,char** argv){
    if(argc!=3)return 1;
    auto lib=dlopen(argv[1],RTLD_NOW);
    if(!lib){fprintf(stderr,"%s\n",dlerror());return 2;}
    descriptor=(LV2_Descriptor_Function)dlsym(lib,"lv2_descriptor");
    if(!descriptor||!descriptor(0)||strcmp(descriptor(0)->URI,pluginUri))return 3;
    if(fread(samples,sizeof samples,1,stdin)!=1||fread(params,sizeof params,1,stdin)!=1)return 4;
    if(!render(argv[2][0]=='1'))return 5;
    return fwrite(output,sizeof output,1,stdout)==1?0:6;
}
#endif

#ifndef REFERENCE
#include "stream.hpp"
#endif
