// SPDX-License-Identifier: GPL-2.0-or-later
#include "DistrhoPlugin.hpp"
#include "lv2.h"
#include "Schema.hpp"
#include "VstMakeup.hpp"
#include "DisplayClient.hpp"
#include <algorithm>
#include <atomic>
#include <cmath>

START_NAMESPACE_DISTRHO
using namespace aallokko;
namespace {
static_assert(std::atomic<float>::is_always_lock_free && std::atomic<bool>::is_always_lock_free);
class Processor final : public Plugin {
    const LV2_Descriptor* dsp = lv2_descriptor(0);
    DisplayClient display;
    LV2_Handle instance = nullptr;
    float ports[N_PORTS] = {};
    VstMakeup makeup;
    std::atomic<float> meters[N_METERS];
    std::atomic<bool> requested{false};
    uint32_t reporting = 0;
    // One writer, one reader. A triple buffer keeps both traces in sync.
    // The audio thread only publishes completed frames and never waits.
    struct Frame {float values[2*hdCount];unsigned mode;};
    Frame snapshots[3]{};
    static_assert(std::atomic<unsigned>::is_always_lock_free);
    std::atomic<unsigned> ready{1};
    unsigned writing=0,reading=2;
    void prepare(double rate) {
        if (instance) dsp->cleanup(instance);
        instance = dsp->instantiate(dsp,rate,"",display.features);
        if (!instance) return;
        display.connect(dsp,instance);
        for (const Spec& s: bounds) dsp->connect_port(instance,s.port,&ports[s.port]);
        for (unsigned p: output_ports) dsp->connect_port(instance,p,&ports[p]);
    }
public:
    Processor() : Plugin(VstMakeup::count,0,0) {
        for (const Spec& s: bounds) ports[s.port]=s.initial;
        for (unsigned i=0;i<N_METERS;++i) meters[i].store(meterDefault(output_ports[i]));
        prepare(getSampleRate());
    }
    ~Processor() override { if (instance) dsp->cleanup(instance); }
    const char* getLabel() const override { return "AallokkoDynamicsShaper"; }
    const char* getMaker() const override { return DISTRHO_PLUGIN_BRAND; }
    const char* getLicense() const override { return "GPL-2.0-or-later"; }
    uint32_t getVersion() const override { return d_version(0,3,2); }
    void initAudioPort(bool input, uint32_t i, AudioPort& p) override {
        Plugin::initAudioPort(input,i,p);
        p.groupId=kPortGroupStereo;
    }
    void initParameter(uint32_t i, Parameter& p) override {
        if(VstMakeup::isCut(i)){
            const String number(i-VstMakeup::firstCut+1);
            p.name=String("Band ")+number+" Makeup cut";
            p.symbol=String("b")+number+"_makeup_cut";
            p.hints=kParameterIsAutomatable|kParameterIsBoolean|kParameterIsInteger;
            p.ranges.min=p.ranges.def=0; p.ranges.max=1;
            return;
        }
        i=VstMakeup::control(i);
        const auto& c=controls[i]; const auto& s=bounds[i];
        p.name=c.name; p.symbol=c.symbol; p.unit=c.unit;
        p.ranges.min=VstMakeup::index(s.port)>=0?0.f:s.lo;
        p.ranges.max=s.hi; p.ranges.def=s.initial;
        p.hints=kParameterIsAutomatable;
        if (c.logarithmic) p.hints|=kParameterIsLogarithmic;
        if (c.count) {
            p.hints|=kParameterIsInteger;
            if (c.count==2) p.hints|=kParameterIsBoolean;
            p.enumValues.count=c.count; p.enumValues.restrictedMode=true;
            auto* choices=new ParameterEnumerationValue[c.count];
            for (int j=0;j<c.count;++j) {
                choices[j].value=s.lo+j; choices[j].label=c.items[j];
            }
            p.enumValues.values=choices;
        }
    }
    float getParameterValue(uint32_t i) const override { return makeup.read(i,ports); }
    void setParameterValue(uint32_t i,float v) override {
        if (i>=VstMakeup::count || !std::isfinite(v)) return;
        const auto p=makeup.decode(i,v,ports);
        const Spec& s=bounds[param[p]];
        ports[p]=std::clamp(controls[param[p]].count?std::round(v):v,s.lo,s.hi);
    }
    void sampleRateChanged(double r) override { prepare(r); }
    void activate() override { if(instance) dsp->activate(instance); }
    void run(const float** in,float** out,uint32_t n) override {
        if(!instance) {
            for(int i=0;i<2;++i) if(in[i]!=out[i]) std::copy_n(in[i],n,out[i]);
            return;
        }
        const bool request=requested.exchange(false,std::memory_order_relaxed);
        display.begin(request);
        if(request) {
            reporting=static_cast<uint32_t>(getSampleRate()*2.5);
        }
        for(unsigned c=0;c<2;++c) {
            dsp->connect_port(instance,c,const_cast<float*>(in[c]));
            dsp->connect_port(instance,2+c,out[c]);
        }
        dsp->run(instance,n);
        if(reporting) {
            for(unsigned i=0;i<N_METERS;++i)
                meters[i].store(ports[output_ports[i]],std::memory_order_relaxed);
            auto& dst=snapshots[writing];
            if((dst.mode=display.read(dst.values)))
                writing=ready.exchange(writing|4u,std::memory_order_acq_rel)&3u;
            reporting=reporting>n?reporting-n:0;
        }
    }
    unsigned poll(float* frame,bool wake,float* bins) {
        if(wake) requested.store(true,std::memory_order_relaxed);
        for(unsigned i=0;i<N_METERS;++i) frame[i]=meters[i].load(std::memory_order_relaxed);
        if(!(ready.load(std::memory_order_acquire)&4u))return 0;
        reading=ready.exchange(reading,std::memory_order_acq_rel)&3u;
        const auto& src=snapshots[reading];
        std::copy_n(src.values,2*hdCount,bins);return src.mode;
    }
};
}
unsigned aallokkoPoll(void* plugin,float* frame,bool wake,float* bins) {
    return static_cast<Processor*>(static_cast<Plugin*>(plugin))->poll(frame,wake,bins);
}
Plugin* createPlugin() { return new Processor; }
END_NAMESPACE_DISTRHO
