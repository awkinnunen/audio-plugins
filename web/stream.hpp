// SPDX-License-Identifier: GPL-3.0-only
// One persistent plug-in per AudioWorklet. The browser decodes and resamples
// media, and only bounded planar PCM crosses this interface.
namespace live {
constexpr unsigned block=1024;
#ifdef TRACKER
constexpr unsigned portCount=port::count, channels=1, outputs=2;
constexpr unsigned audioInputs[]={0}, audioOutputs[]={1,2};
#else
constexpr unsigned outputs=channels;
#endif
static float in[2*block], out[2*block], values[portCount];
#ifdef ZAM
static desktop::ZaMultiCompX2Plugin dsp(48000);
#else
static LV2_Handle instance;
static const LV2_Descriptor* api;
#endif
}
#ifdef TRACKER
extern "C" void liveSeed(unsigned seed){
    if(live::instance)trackerSetSeed(live::instance,seed);
}
#endif
extern "C" float* liveInput(){return live::in;}
extern "C" float* livePorts(){return live::values;}
extern "C" unsigned liveStart(){
    using namespace live;
#ifdef ZAM
    dsp.loadProgram(0);
    for(auto i:controlPorts)dsp.setParameterValue(i-4,live::values[i]);
    dsp.activate();
#else
    if(instance){
        if(api->deactivate)api->deactivate(instance);
        api->cleanup(instance);
        instance=nullptr;
    }
#ifdef TRACKER
    api=lv2_descriptor(0);
    static const LV2_Feature* features[]={nullptr};
#else
    api=descriptor(0);
    static LV2_URID_Map mapper{nullptr,mapUri};
    static LV2_Feature mapping{LV2_URID__map,&mapper};
    static const LV2_Feature* features[]={&mapping,nullptr};
#endif
    instance=api->instantiate(api,48000,"./",features);
    if(!instance)return 0;
    for(unsigned i=0;i<channels;i++)api->connect_port(instance,audioInputs[i],in+i*block);
    for(unsigned i=0;i<outputs;i++)api->connect_port(instance,audioOutputs[i],out+i*block);
    for(unsigned i=channels+outputs;i<portCount;i++)api->connect_port(instance,i,live::values+i);
#ifdef DEUSVA
    const auto* state=static_cast<const LV2_State_Interface*>(api->extension_data(LV2_STATE__interface));
    if(!state||state->restore(instance,retrieve,nullptr,0,features))return 0;
#endif
    if(api->activate)api->activate(instance);
#endif
    return block;
}
extern "C" float* liveRun(unsigned size){
    using namespace live;
    if(!size||size>block)return nullptr;
#ifdef ZAM
    for(auto i:controlPorts)dsp.setParameterValue(i-4,live::values[i]);
    const float* src[]={in,in+block};
    float* dest[]={out,out+block};
    dsp.run(src,dest,size);
    for(auto i:meterPorts)live::values[i]=dsp.getParameterValue(i-4);
#else
    if(!instance)return nullptr;
    api->run(instance,size);
#endif
    if(outputs==1)std::memcpy(out+block,out,size*sizeof(float));
    return out;
}
