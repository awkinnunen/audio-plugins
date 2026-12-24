// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdio>

namespace luode {
constexpr int hdCount = 241;
constexpr int inColor=0xa4bbff, outColor=0xff9975, peakColor=0xffd0af;
constexpr int stereo=0xffdb82,mid=0x73e6a1,side=0x7adcf5;
constexpr int routes[]={stereo,mid,side};
inline void note(char *buf,size_t size,double frequency) {
    const char* names[]={"C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"};
    double pitch=69+12*std::log2(frequency/440.);
    int key=int(std::round(pitch)),cents=int(std::round((pitch-key)*100));
    std::snprintf(buf,size,"%s%d %s%d ct",names[(key%12+12)%12],int(std::floor(key/12.))-1,cents>0?"+":"",cents);
}
struct Scope {
    int count=FFT_BANDS,source=0;
    float raw[2][hdCount]{};
    double freq[hdCount]{},live[2][hdCount]{},peak[hdCount]{},until[hdCount]{};
    double last=0,next=0,received=0;
    void reset(int n=FFT_BANDS) {
        source=0;received=last=next=0;
        count=n;
        for(int i=0;i<n;++i) {
            freq[i]=n==FFT_BANDS?centers[i]:20*std::pow(1000.,double(i)/(n-1));
            live[0][i]=live[1][i]=peak[i]=raw[0][i]=raw[1][i]=-100;
            until[i]=0;
        }
    }
    void frame(int mode,const float *input,const float *output,double now) {
        if(count!=hdCount||source!=mode)reset(hdCount);
        std::copy_n(input,hdCount,raw[0]);
        std::copy_n(output,hdCount,raw[1]);
        source=mode;received=now;
    }
    // Smooth only downward movement. Return the next time we need to paint,
    // including when the host delivers no more meter changes during silence.
    void advance(int mode,double now) {
        double coeff=std::exp(-std::max(0.,now-last)/92.);
        next=0;
        for(int i=0;i<count;++i) {
            for(int j=0;j<2;++j) {
                double level=mode&(1<<j)?raw[j&&mode==3][i]:-100;
                double &y=live[j][i];
                if(level>=y-.05)y=level;
                else {y=level+(y-level)*coeff;next=now+15;}
            }
            double out=mode&2?raw[mode==3][i]:-100;
            if(out>=peak[i]){peak[i]=out;until[i]=now+650;}
            if(peak[i]>live[1][i]){
                if(now<until[i])next=next?std::min(next,until[i]):until[i];
                else {
                    peak[i]=std::max(live[1][i],peak[i]-.024*(now-std::max(last,until[i])));
                    if(peak[i]>live[1][i])next=now+15;
                }
            }
        }
        last=now;
    }
    Scope(){reset();}
};
}
