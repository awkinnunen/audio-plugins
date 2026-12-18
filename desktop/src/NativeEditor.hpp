// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <juce_audio_processors/juce_audio_processors.h>
#include "Panel.hpp"

class NativeEditor final : public juce::AudioProcessorEditor, private juce::Timer {
    juce::AudioProcessorValueTreeState& controls;
    const panel::Levels* levels;
    std::array<juce::RangedAudioParameter*,panel::slots> links{};
    panel::Face face{false};
    void timerCallback() override {
        bool dirty=false;
        for(int k=0;k<panel::slots;k++){
            float x=links[k]?links[k]->convertFrom0to1(links[k]->getValue()):
                levels?(*levels)[k].load(std::memory_order_relaxed):face.v[k];
            if(x!=face.v[k]){face.v[k]=x;dirty=true;}
        }
        if(dirty)face.repaint();
    }
public:
    NativeEditor(juce::AudioProcessor& owner,juce::AudioProcessorValueTreeState& tree,const panel::Levels* meters)
        :AudioProcessorEditor(owner), controls(tree),levels(meters){
        for(const auto& item:panel::params())links[item.port]=controls.getParameter(item.id);
        face.write=[this](int k,float x){if(auto* p=links[k])p->setValueNotifyingHost(p->convertTo0to1(x));};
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
