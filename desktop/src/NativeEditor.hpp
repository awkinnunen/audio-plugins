// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <juce_audio_processors/juce_audio_processors.h>
#include "Panel.hpp"

class NativeEditor final : public juce::AudioProcessorEditor, private juce::Timer {
    juce::AudioProcessorValueTreeState& controls;
    const panel::Levels* levels;
    panel::LegacyFlags* legacy;
    std::array<juce::RangedAudioParameter*,panel::slots> links{};
    panel::Face face{false};
    void timerCallback() override {
        bool dirty=false;
        for(int k=0;k<panel::slots;k++){
            auto* link=links[k];
            if constexpr(panel::current==panel::multi){
                if(k==42||k==43)continue;
                if((k==22||k==23)&&(*legacy)[k-22])link=links[panel::legacyCross[k-22].port];
            }
            if constexpr(panel::current==panel::noise){
                if(k==panel::legacyRelease.port)continue;
                if(k==5&&(*legacy)[0])link=links[panel::legacyRelease.port];
            }
            float x=link?link->convertFrom0to1(link->getValue()):
                levels?(*levels)[k].load(std::memory_order_relaxed):face.v[k];
            if(x!=face.v[k]){face.v[k]=x;dirty=true;}
        }
        if(dirty)face.repaint();
    }
public:
    NativeEditor(juce::AudioProcessor& owner,juce::AudioProcessorValueTreeState& tree,const panel::Levels* meters,
                 panel::LegacyFlags* original=nullptr)
        :AudioProcessorEditor(owner), controls(tree),levels(meters),legacy(original){
        for(const auto& item:panel::params())links[item.port]=controls.getParameter(item.id);
        if constexpr(panel::current==panel::multi)
            for(const auto& item:panel::legacyCross)links[item.port]=controls.getParameter(item.id);
        if constexpr(panel::current==panel::noise)
            links[panel::legacyRelease.port]=controls.getParameter(panel::legacyRelease.id);
        face.write=[this](int k,float x){
            if constexpr(panel::current==panel::noise)
                if(k==5)(*legacy)[0]=false;
            if constexpr(panel::current==panel::multi)
                if(k==22||k==23)(*legacy)[k-22]=false;
            if(auto* p=links[k])p->setValueNotifyingHost(p->convertTo0to1(x));
        };
        face.gesture=[this](int k,bool begin){
            if(auto* p=links[k]){if(begin)p->beginChangeGesture();else p->endChangeGesture();}
        };
        addAndMakeVisible(face);
        setResizable(true,true);
        setResizeLimits(panel::width,panel::height,panel::width*3,panel::height*3);
        getConstrainer()->setFixedAspectRatio(double(panel::width)/panel::height);
        setSize(juce::roundToInt(panel::width*panel::zoom),juce::roundToInt(panel::height*panel::zoom));
        timerCallback();
        startTimerHz(30);
    }
    ~NativeEditor() override {stopTimer();}
    void resized() override { face.setBounds(getLocalBounds()); }
};
