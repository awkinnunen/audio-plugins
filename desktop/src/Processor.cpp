// SPDX-License-Identifier: GPL-3.0-only
#include "NativeEditor.hpp"
#if AWK_MODEL == 0
extern "C" {
void* createDeusva(double, float*);
void releaseDeusva(void*);
void renderDeusva(void*, float*, unsigned);
void exportProfile(void*, float*);
void importProfile(void*, const float*);
}
#elif AWK_MODEL == 1
void* createShimmer(double, float*);
void releaseShimmer(void*);
void renderShimmer(void*, float**, unsigned);
#else
#include "ZamCore.hpp"
#endif

namespace {
using namespace juce;
using Parameters=AudioProcessorValueTreeState;
Parameters::ParameterLayout layout() {
    Parameters::ParameterLayout list;
    auto add=[&](const panel::Param& p,int version){
        ParameterID id{p.id,version};
        if(p.toggle())
            list.add(std::make_unique<AudioParameterBool>(id,p.name,p.initial>.5f));
        else if(p.port==40)
            list.add(std::make_unique<AudioParameterChoice>(id,p.name,StringArray{"Classic","Linked","Dual Mono"},0));
        else {
            NormalisableRange<float> r{p.low,p.high};
            if(p.logarithmic)
                r=NormalisableRange<float>(p.low,p.high,
                    [p](float,float,float t){return p.real(t);},
                    [p](float,float,float t){return p.norm(t);});
            list.add(std::make_unique<AudioParameterFloat>(id,p.name,r,p.initial,AudioParameterFloatAttributes{}.withLabel(p.units)));
        }
    };
    for(const auto& p:panel::params()){
        if(panel::current==panel::multi && (p.port==22||p.port==23))
            add(panel::legacyCross[p.port-22],1);
        else if(panel::current==panel::noise && p.port==5)
            add(panel::legacyRelease,1);
        else add(p,1);
    }
    if constexpr(panel::current==panel::multi){
        add(panel::param(22),2);
        add(panel::param(23),2);
    }
    if constexpr(panel::current==panel::noise)add(panel::param(5),2);
    return list;
}
class Processor final:public AudioProcessor,private Parameters::Listener {
    Parameters state{*this,nullptr,"Controls",layout()};
    std::array<std::atomic<float>*,panel::slots> raw{};
    panel::Levels meters{};
    panel::LegacyFlags legacy{};
    void parameterChanged(const String& id,float) override{
        // The last lane changed for each handle wins, without writing into host automation.
        if constexpr(panel::current==panel::noise){
            if(id==panel::legacyRelease.id)legacy[0]=true;
            if(id==panel::param(5).id)legacy[0]=false;
        }else if constexpr(panel::current==panel::multi)for(int i=0;i<2;++i){
            if(id==panel::legacyCross[i].id)legacy[i]=true;
            if(id==panel::param(22+i).id)legacy[i]=false;
        }
    }
    float v[panel::slots]{};
#if AWK_MODEL == 0
    std::array<float,10> saved{};
    void* engine=nullptr;
#elif AWK_MODEL == 1
    void* engine=nullptr;
#else
    std::unique_ptr<desktop::ZaMultiCompX2Plugin> engine;
#endif
    static AudioChannelSet channels(){
        return panel::current==panel::noise?AudioChannelSet::mono():AudioChannelSet::stereo();
    }
public:
    Processor():AudioProcessor(BusesProperties{}.withInput("Input",channels(),true).withOutput("Output",channels(),true)){
        for(const auto& p:panel::params())raw[p.port]=state.getRawParameterValue(p.id);
        if constexpr(panel::current==panel::multi){
            for(const auto& p:panel::legacyCross){
                raw[p.port]=state.getRawParameterValue(p.id);
                state.addParameterListener(p.id,this);
                state.addParameterListener(panel::param(p.port-20).id,this);
            }
        }
        if constexpr(panel::current==panel::noise){
            raw[panel::legacyRelease.port]=state.getRawParameterValue(panel::legacyRelease.id);
            state.addParameterListener(panel::legacyRelease.id,this);
            state.addParameterListener(panel::param(5).id,this);
        }
    }
    ~Processor() override{
        if constexpr(panel::current==panel::noise){
            state.removeParameterListener(panel::legacyRelease.id,this);
            state.removeParameterListener(panel::param(5).id,this);
        }
        if constexpr(panel::current==panel::multi){
            for(const auto& p:panel::legacyCross){
                state.removeParameterListener(p.id,this);
                state.removeParameterListener(panel::param(p.port-20).id,this);
            }
        }
        releaseResources();
    }
    bool isBusesLayoutSupported(const BusesLayout& b)const override{
        return b.getMainInputChannelSet()==channels() && b.getMainOutputChannelSet()==channels();
    }
    void prepareToPlay(double rate,int) override{
        releaseResources();
#if AWK_MODEL == 0
        engine=createDeusva(rate,v);
        if(engine)importProfile(engine,saved.data());
#elif AWK_MODEL == 1
        engine=createShimmer(rate,v);
#else
        engine=std::make_unique<desktop::ZaMultiCompX2Plugin>(rate);
#endif
    }
    void releaseResources() override{
        if(!engine)return;
#if AWK_MODEL == 0
        exportProfile(engine,saved.data());
        releaseDeusva(engine);
#elif AWK_MODEL == 1
        releaseShimmer(engine);
#endif
        engine=nullptr;
    }
    void processBlock(AudioBuffer<float>& audio,MidiBuffer&) override{
        ScopedNoDenormals noDenormals;
        int n=audio.getNumSamples();
        if(!engine||!n||audio.getNumChannels()<channels().size())return;
        for(const auto& p:panel::params())v[p.port]=raw[p.port]->load(std::memory_order_relaxed);
#if AWK_MODEL == 0
        if(legacy[0])v[5]=raw[panel::legacyRelease.port]->load(std::memory_order_relaxed);
        renderDeusva(engine,audio.getWritePointer(0),n);
        for(int i=8;i<=12;++i)meters[i].store(v[i],std::memory_order_relaxed);
#elif AWK_MODEL == 1
        float* out[]={audio.getWritePointer(0),audio.getWritePointer(1)};
        if(v[16]>.5f)renderShimmer(engine,out,n);
#else
        for(int i=0;i<2;++i)
            if(legacy[i])v[22+i]=raw[panel::legacyCross[i].port]->load(std::memory_order_relaxed);
        if(v[22]>v[23])std::swap(v[22],v[23]);
        for(const auto& p:panel::params())engine->setParameterValue(p.port-4,v[p.port]);
        const float* in[]={audio.getReadPointer(0),audio.getReadPointer(1)};
        float* out[]={audio.getWritePointer(0),audio.getWritePointer(1)};
        engine->run(in,out,n);
        for(int i=32;i<40;++i)meters[i].store(engine->getParameterValue(i-4),std::memory_order_relaxed);
#endif
    }
    void getStateInformation(MemoryBlock& dest) override{
        auto xml=state.copyState().createXml();
        if constexpr(panel::current==panel::multi)
            for(int i=0;i<2;++i)xml->setAttribute("legacyCross"+String(i),legacy[i].load());
#if AWK_MODEL == 0
        xml->setAttribute("legacyRelease",legacy[0].load());
        std::array<float,10> profile;
        {
            ScopedLock lock(getCallbackLock());
            profile=saved;
            if(engine)exportProfile(engine,profile.data());
        }
        for(unsigned i=0;i<profile.size();++i)xml->setAttribute("noise"+String(i),double(profile[i]));
#endif
        copyXmlToBinary(*xml,dest);
    }
    void setStateInformation(const void* data,int bytes) override{
        auto xml=getXmlFromBinary(data,bytes);
        if(!xml||!xml->hasTagName(state.state.getType()))return;
#if AWK_MODEL == 0
        std::array<float,10> profile{};
        for(unsigned i=0;i<profile.size();++i){
            auto key="noise"+String(i);
            profile[i]=float(xml->getDoubleAttribute(key));
            xml->removeAttribute(key);
        }
        {
            ScopedLock lock(getCallbackLock());
            saved=profile;
            if(engine)importProfile(engine,saved.data());
        }
#endif
        state.replaceState(ValueTree::fromXml(*xml));
        if constexpr(panel::current==panel::noise)
            legacy[0]=xml->getBoolAttribute("legacyRelease",true);
        if constexpr(panel::current==panel::multi)
            for(int i=0;i<2;++i)legacy[i]=xml->getBoolAttribute("legacyCross"+String(i),true);
    }
    const String getName()const override{return JucePlugin_Name;}
    bool acceptsMidi()const override{return false;}
    bool producesMidi()const override{return false;}
    bool isMidiEffect()const override{return false;}
    double getTailLengthSeconds()const override{return panel::current==panel::shimmer?8.:0.;}
    int getNumPrograms() override{return 1;}
    int getCurrentProgram() override{return 0;}
    void setCurrentProgram(int) override{}
    const String getProgramName(int) override{return {};}
    void changeProgramName(int,const String&) override{}
    bool hasEditor()const override{return true;}
    AudioProcessorEditor* createEditor() override{return new NativeEditor(*this,state,&meters,&legacy);}
};
}
juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter(){return new Processor;}
