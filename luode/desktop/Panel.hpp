// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "Schema.hpp"
#include "filters.h"
#include "Scope.hpp"
#include <cairo.h>
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>

namespace luode {
using Clock = std::chrono::steady_clock;
inline double ms() {
    return std::chrono::duration<double,std::milli>(Clock::now().time_since_epoch()).count();
}
constexpr int width=980, height=602, left=62, top=58, baseRight=876, baseBottom=334;
constexpr int colors[]={0xacc6df,0xffa345,0xffd85a,0x82e99f,0x44e0d9,0x77aeff,0xd7a0ff,0xff9585,0x55e6bd,0xfac471,0x8ad2ff,0xe89ce7,0xbdd876,0xf590b4};
constexpr int ink=0xeaf0f6, muted=0x9cadc1, mint=0x62e9c3, dark=0x0f1721;
constexpr int last=BAND_COUNT+1, nodes=last+1, visible=5;
constexpr int offsets[]={P_HP_ON,P_B1_ON,P_B2_ON,P_B3_ON,P_B4_ON,P_B5_ON,P_B6_ON,
                         P_B7_ON,P_B8_ON,P_B9_ON,P_B10_ON,P_B11_ON,P_B12_ON,P_LP_ON};
static_assert(sizeof(offsets)/sizeof(int)==nodes && sizeof(colors)/sizeof(int)==nodes);
inline const BandPorts& ports(int b) {return band_ports[b-1];}
inline bool cut(int b) {return b==0||b==last;}
inline int freq(int b) {return offsets[b]+(cut(b)?1:2);}
inline int target(int b) {return offsets[b]+(cut(b)?3:5);}
inline int wide(int b) {return offsets[b]+(cut(b)?2:4);}
inline int mode(int b) {return ports(b).mode;}
inline int spectrumPort(int k,bool post) {
    return k ? (post?P_POST0:P_FFT0)+k-1 : (post?P_POST_20HZ:P_FFT_20HZ);
}
struct Zone {
    double x,y,w,h; int port,option;
    bool contains(double a,double b) const {return a>=x && a<x+w && b>=y && b<y+h;}
};
struct Panel {
    static constexpr int knob=-1,toggle=-2,tab=-3,peak=-4,menu=-5,program=-6,more=-7,less=-8,scroll=-9;
    static constexpr int railX=140,railW=594;
    int order[BAND_COUNT]={},count=0,first=0;
    bool sliding=false;
    double thumbOffset=0;
    float v[N_PORTS]={};
    double rate=48000,scale=1,barX=0,lowerY=0;
    double right=baseRight,bottom=baseBottom;
    int band=3,drag=-1,second=-1,previous=-1,nzones=0;
    double startX=0,startY=0,lastX=-1,lastY=-1,clickTime=-1e6,startValue=0,startGain=0;
    double hover=-1,lastFrame=-1e6,nextRequest=0;
    bool dirty=true,opened=false;
    Scope scope;
    bool due(double now) const {return (dirty||(scope.next>0&&now>=scope.next))&&now-lastFrame>=15;}
    void detailFrame(int src,const float* bins) {
        if(!src||src!=int(v[P_SPECTRUM])||!v[P_ENABLED])return;
        for(int k=0;k<2*hdCount;k++)if(!std::isfinite(bins[k])||bins[k]<-100||bins[k]>24)return;
        scope.frame(src,bins,bins+hdCount,ms());dirty=true;
    }
    int overShape=-1;
    Zone zones[64];
    cairo_t *cr=nullptr;
    Panel() {
        for(auto& s:bounds)v[s.port]=s.initial;
        for(auto p:output_ports)v[p]=meterDefault(p);
        arrange();
    }
    virtual ~Panel()=default;
    virtual void writeControl(unsigned p,float value)=0;
    virtual void gesture(unsigned p,bool begin)=0;
    double x(double a) const {return a/scale;}
    double y(double b) const {return b/scale;}
    double hz(double x) const {return 20*std::pow(1000.,limit((x-left)/(right-left),0,1));}
    double xf(double f) const {return left+(right-left)*std::log10(std::max(20.,f)/20)/3;}
    double gy(double db) const {return (top+bottom)*.5-db*(bottom-top)/40;}
    double dbAt(double y) const {return limit(((top+bottom)*.5-y)*40/(bottom-top),-18,18);}
    void layout(int w,int h,double displayScale=1) {
        // Keep text and controls uniform. Only the plot stretches independently on each axis.
        const double cap=1.10*std::max(1.,displayScale);
        const double s=std::max(.01,std::min({w/double(width),h/double(height),cap}));
        const double extraW=std::max(0.,w/s-width), extraH=std::max(0.,h/s-height);
        if(scale==s&&barX==extraW*.5&&lowerY==extraH)return;
        scale=s;barX=extraW*.5;lowerY=extraH;
        right=baseRight+extraW;bottom=baseBottom+extraH;
        hover=-1;overShape=-1;clickTime=-1e6;nzones=0;dirty=true;
    }
    bool shown(int b) const {return cut(b)||v[offsets[b]]||v[ports(b).position]>0;}
    int index(int b) const {
        for(int i=0;i<count;++i)if(order[i]==b)return i;
        return -1;
    }
    void scrollTo(int n) {first=std::clamp(n,0,std::max(0,count-visible));dirty=true;}
    void choose(int b) {
        band=b;dirty=true;
        const int i=index(b);
        if(i>=0 && i<first)scrollTo(i);
        if(i>=first+visible)scrollTo(i-visible+1);
    }
    void arrange() {
        count=0;
        for(int i=1;i<=BAND_COUNT;++i)if(shown(i))order[count++]=i;
        auto rank=[&](int i){int p=int(v[ports(i).position]);return p?p:BAND_COUNT+i;};
        std::sort(order,order+count,[&](int a,int b){
            return rank(a)==rank(b)?a<b:rank(a)<rank(b);
        });
        if(!shown(band))band=count?order[0]:0;
        scrollTo(first);
    }
    void remember() {
        int copy[BAND_COUNT];
        std::copy_n(order,count,copy);
        for(int i=0;i<count;++i)single(ports(copy[i]).position,i+1);
    }
    void toggleBand(int b) {
        if(!cut(b)&&!v[ports(b).position])remember();
        single(offsets[b],!v[offsets[b]]);
    }
    void removeBand() {
        const int j=index(band),old=band;
        if(j<0||count<=1)return;
        single(offsets[old],0);single(ports(old).position,0);
        remember();choose(order[std::min(j,count-1)]);
    }
    double gap() const {
        double f[BAND_COUNT+2]={20};
        for(int i=0;i<count;++i)f[i+1]=v[freq(order[i])];
        f[count+1]=20000;
        std::sort(f,f+count+2);
        double width=1,center=1000;
        for(int i=1;i<=count+1;++i)if(f[i]/f[i-1]>width) {
            width=f[i]/f[i-1];center=std::sqrt(f[i]*f[i-1]);
        }
        return center;
    }
    void addBand(double frequency,double gain) {
        if(count>=BAND_COUNT)return;
        int n=1;while(shown(n))++n;
        remember();
        const auto& t=ports(n);
        for(int j=1;j<B_STRIDE;++j) {
            int p=t.base+j;
            single(p,j==1?0.:j==2?frequency:j==3?gain:j==4?.6:bounds[param[p]].initial);
        }
        for(int p:{t.mode,t.mode+1,t.speed})single(p,bounds[param[p]].initial);
        single(t.position,count+1);single(t.base,1);choose(n);
    }
    void moveThumb(double a) {
        scrollTo(int(std::round((a-barX-railX-thumbOffset)*count/railW)));
    }
    void receive(unsigned p,float value) {
        if(p>=N_PORTS||!std::isfinite(value))return;
        if(param[p]>=0) {
            const Spec &s=bounds[param[p]];
            value=std::clamp(value,s.lo,s.hi);
            if(controls[param[p]].count||p>=P_B1_POSITION)value=std::round(value);
        }
        if(v[p]==value)return;
        v[p]=value;
        if(param[p]>=0) {
            if(p>=P_B1_POSITION)arrange();
            else for(const auto& t:band_ports)if(p==unsigned(t.base)){arrange();break;}
        }
        if(p==P_SPECTRUM||p==P_ENABLED){nextRequest=0;scope.reset();}
        if(param[p]>=0||p<=P_PEAK||p>=P_FAST1||v[P_SPECTRUM])dirty=true;
    }
    void change(int p,double d) {
        const auto& s=bounds[param[p]];
        float value=float(limit(d,s.lo,s.hi));
        if(controls[param[p]].count||p>=P_B1_POSITION)value=std::round(value);
        if(value!=v[p]){receive(p,value);writeControl(p,value);}
    }
    void single(int p,double value) {
        if(float(value)==v[p])return;
        gesture(p,true);change(p,value);gesture(p,false);
    }
    void setPreset(int n) {
        for(int i=0;i<N_INPUTS;++i) {
            auto p=bounds[i].port;
            if(p!=P_ENABLED&&p!=P_RESET_PEAK)single(p,presets[n].values[i]);
        }
        scrollTo(0);choose(3);
    }
    static double norm(int p,double value) {
        const auto& s=bounds[param[p]];
        return controls[param[p]].logarithmic?std::log(value/s.lo)/std::log(s.hi/s.lo):(value-s.lo)/(s.hi-s.lo);
    }
    static double scaled(int p,double a) {
        const auto& s=bounds[param[p]];
        a=limit(a,0,1);
        return controls[param[p]].logarithmic?s.lo*std::pow(s.hi/s.lo,a):s.lo+a*(s.hi-s.lo);
    }
    double nodeY(int b) const {return gy(cut(b)?-3:v[offsets[b]+3]);}
    int nearest(double a,double b) const {
        int result=-1; double best=16*16;
        for(int k=0;k<nodes;++k) {
            if(!shown(k))continue;
            double u=xf(v[freq(k)])-a,w=nodeY(k)-b,d=u*u+w*w;
            if(d<best||(result!=-1&&d==best&&band==k)) {result=k; best=d;}
        }
        return result;
    }
    void release() {
        if(drag>=0)dirty=true;
        if(drag==P_RESET_PEAK)change(drag,0);
        if(drag>=0)gesture(drag,false);
        if(second>=0)gesture(second,false);
        drag=second=-1;sliding=false;
    }
    void zone(double x,double y,double w,double h,int p,int option) {
        if(nzones<64)zones[nzones++]={x,y,w,h,p,option};
    }
    void press(double a,double b) {
        release();
        double now=ms();
        bool twice=now-clickTime<=320 && std::abs(a-lastX)<5 && std::abs(b-lastY)<5;
        lastX=startX=a;lastY=startY=b;clickTime=twice?-1e6:now;dirty=true;
        const int before=previous; previous=-1;
        for(int i=nzones-1;i>=0;--i) {
            const auto& z=zones[i]; if(!z.contains(a,b))continue;
            int p=z.port;
            if(z.option==program) {opened=false;setPreset(p);return;}
            if(z.option==menu) {opened=!opened;return;}
            if(opened) {opened=false;return;}
            if(z.option==more){addBand(gap(),0);return;}
            if(z.option==less){removeBand();return;}
            if(z.option==scroll && count>visible){
                const double w=double(railW)/count;
                thumbOffset=a-z.x-first*w;
                if(thumbOffset<0||thumbOffset>w*visible)thumbOffset=w*visible*.5;
                sliding=true;moveThumb(a);return;
            }
            if(z.option==tab) {
                if(!shown(p))return;
                choose(p);previous=1000+p;
                if(twice && previous==before)toggleBand(p);
            } else if(z.option==toggle){if(p==offsets[band])toggleBand(band);else single(p,!v[p]);}
            else if(z.option==peak) {std::fill_n(scope.peak,scope.count,-100.);drag=P_RESET_PEAK;gesture(drag,true);change(drag,1);}
            else if(z.option==knob) {
                previous=p;
                if(twice && before==p)single(p,bounds[param[p]].initial);
                else {drag=p;startValue=v[p];gesture(p,true);}
            } else single(p,z.option);
            return;
        }
        if(opened){opened=false;return;}
        int hit=nearest(a,b);
        if(hit>=0) {
            choose(hit); previous=2000+hit; int base=offsets[band];
            if(twice&&before==previous) {toggleBand(hit);return;}
            drag=freq(hit);startValue=v[drag];gesture(drag,true);
            if(!cut(hit)) {second=base+3;startGain=v[second];gesture(second,true);}
        } else if(twice&&a>=left&&a<=right&&b>=top&&b<=bottom) {
            addBand(hz(a),dbAt(b));
        }
    }
    void motion(double a,double b,bool fine) {
        if(sliding){moveThumb(a);return;}
        int shape=-1;
        if(!cut(band)&&drag<0)for(int i=0;i<nzones;i++)
            if(zones[i].port==offsets[band]+1&&zones[i].contains(a,b))shape=zones[i].option;
        if(shape!=overShape){overShape=shape;dirty=true;}
        double h=a>=left&&a<=right&&b>=top&&b<=bottom?a:-1;
        if(h!=hover){hover=h;dirty=true;}
        if(drag<0||drag==P_RESET_PEAK)return;
        const double amount=fine?.15:1.;
        if(previous>=2000) {
            change(drag,hz(xf(startValue)+(a-startX)*amount));
            if(second>=0)change(second,startGain+(startY-b)*amount*40/(bottom-top));
        } else change(drag,scaled(drag,norm(drag,startValue)+(startY-b)*amount/155));
    }
    void wheel(double a,double b,double delta,bool fine) {
        if(opened||drag>=0||sliding)return;
        if(a-barX>=railX&&a-barX<=railX+railW&&b-lowerY>=360&&b-lowerY<=421){
            if(delta)scrollTo(first+(delta>0?-1:1));
            return;
        }
        int i=nearest(a,b),p=-1;
        if(i>=0) {choose(i);p=wide(i);if(!cut(i))delta=-delta;}
        else for(int j=0;j<nzones;++j)if(zones[j].contains(a,b)&&zones[j].option==knob)p=zones[j].port;
        if(p>=0)single(p,scaled(p,norm(p,v[p])+delta*(fine?.002:.014)));
    }
#include "Draw.inc"
};
} // namespace luode
