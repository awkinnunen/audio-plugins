// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <functional>
#include <vector>

namespace panel {
// Use the original LV2 port numbers in both the editor and native processor.
enum Model { noise, shimmer, multi, drive, driveST };
constexpr Model current=static_cast<Model>(AWK_MODEL);
constexpr int slots=44;
using Levels=std::array<std::atomic<float>,slots>;
struct Param {
    int port;
    const char* id;
    const char* name;
    float low,high,initial;
    const char* units="";
    bool logarithmic=false;
    bool toggle() const { return (current==noise && (port==2||port==7||port==13)) ||
        (current==shimmer && port==16) || (current==multi && ((port>=24&&port<=30)||port==41)) ||
        (current>=drive && port==8); }
    float norm(float x) const {
        x=std::clamp(x,low,high);
        return logarithmic ? std::log(x/low)/std::log(high/low) : (x-low)/(high-low);
    }
    float real(float f) const {
        f=std::clamp(f,0.f,1.f);
        return logarithmic ? low*std::pow(high/low,f) : low+f*(high-low);
    }
};
inline const std::vector<Param>& params(){
    static const std::vector<Param> p=[]()->std::vector<Param>{
        if constexpr(current==noise) return {
            {2,"learn","Learn",0,1,0},{3,"reduction","Reduction",0,36,18,"dB"},
            {4,"sensitivity","Sensitivity",-6,12,0,"dB"},{5,"release_full","Release",10,500,120,"ms"},
            {6,"hum","Hum",0,18,0,"dB"},{7,"listen","Listen",0,1,0},{13,"active","Active",0,1,1}};
        if constexpr(current==shimmer) return {
            {4,"ModSource","Mod source",0,1,.5f},{5,"ModDepth","Mod depth",0,1,0},
            {6,"Mix","Mix",0,1,.5f},{7,"EnvTime","Envelope",.1f,3,1,"s"},
            {8,"FreqLow","Low freq",50,1000,200,"Hz"},{9,"FreqHigh","High freq",1500,23520,6000,"Hz"},
            {10,"Mode","Mode",-3,3,0},{11,"PitchMix","Pitch mix",0,1,.5f},
            {12,"PitchShift","Pitch shift",-6,6,0,"st"},{13,"LFOSpeed","LFO speed",.1f,10,.1f,"Hz"},
            {14,"DecayLow","Low decay",1,8,3,"s"},{15,"DecayHigh","High decay",1,8,2,"s"},
            {16,"active","Active",0,1,1}};
        if constexpr(current==multi) return {
            {4,"att1","Low attack",.1f,100,10,"ms",true},{5,"att2","Mid attack",.1f,100,10,"ms",true},{6,"att3","High attack",.1f,100,10,"ms",true},
            {7,"rel1","Low release",1,500,80,"ms",true},{8,"rel2","Mid release",1,500,80,"ms",true},{9,"rel3","High release",1,500,80,"ms",true},
            {10,"kn1","Low knee",0,8,0,"dB"},{11,"kn2","Mid knee",0,8,0,"dB"},{12,"kn3","High knee",0,8,0,"dB"},
            {13,"rat1","Low ratio",1,20,4},{14,"rat2","Mid ratio",1,20,4},{15,"rat3","High ratio",1,20,4},
            {16,"thr1","Low threshold",-60,0,-20,"dB"},{17,"thr2","Mid threshold",-60,0,-18,"dB"},{18,"thr3","High threshold",-60,0,-16,"dB"},
            {19,"mak1","Low makeup",0,30,0,"dB"},{20,"mak2","Mid makeup",0,30,0,"dB"},{21,"mak3","High makeup",0,30,0,"dB"},
            {22,"xover1_full","Low crossover",20,14000,160,"Hz",true},{23,"xover2_full","High crossover",20,14000,1400,"Hz",true},
            {24,"toggle1","Low on",0,1,0},{25,"toggle2","Mid on",0,1,0},{26,"toggle3","High on",0,1,0},
            {27,"listen1","Low solo",0,1,0},{28,"listen2","Mid solo",0,1,0},{29,"listen3","High solo",0,1,0},
            {30,"stereodet","Louder channel",0,1,1},{31,"globalgain","Master trim",-12,12,0,"dB"},
            {40,"linked","Detector mode",0,2,0},{41,"bassmono","Bass mono",0,1,0}};
        constexpr int d=current==drive?0:2;
        return {{2,"DRIVE","Drive",0,1,.5f},{3,"LEVEL","Output level",-18,18,0,"dB"},
            {4,"MIX","Mix",0,100,50,"%"},{5,"MIDS","Mids gain",-10,10,0,"dB"},
            {6,"LOPASS","Low pass",50,500,275,"Hz"},{7,"HIPASS","High pass",100,1000,550,"Hz"},
            {8,"ONOFF","On/Off",0,1,1},{9+d,"SQUASH","Squash",0,100,0,"%"},
            {10+d,"PEAK","Peak",0,100,50,"%"},{11+d,"MAKEUP","Makeup",-36,36,0,"dB"}};
    }();
    return p;
}
inline const Param& param(int k) {
    for(const auto& p:params()) if(p.port==k) return p;
    return params().front();
}
// Host-only parameters. Retain the original normalized VST3/AU automation curves.
constexpr Param legacyRelease={14,"release","Release (legacy)",40,500,120,"ms"};
constexpr Param legacyCross[]={
    {42,"xover1","Low crossover (legacy)",20,1400,160,"Hz",true},
    {43,"xover2","High crossover (legacy)",1400,14000,1400,"Hz",true}
};
using LegacyFlags=std::array<std::atomic<bool>,2>;
constexpr int width=current==noise?448:current==shimmer?444:current==multi?756:180;
constexpr int height=current==noise?350:current==shimmer?402:current==multi?446:368;
constexpr float zoom=current>=drive?1.7f:current==multi?1.f:1.2f;
} // namespace panel
