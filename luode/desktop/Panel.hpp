// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "Schema.hpp"
#include "filters.h"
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
constexpr int width=980, height=602, left=66, right=913, top=72, bottom=317;
constexpr int colors[]={0xacc6df,0xffa345,0xffd85a,0x82e99f,0x44e0d9,0x77aeff,0xd7a0ff,0xf590b4};
constexpr int ink=0xeaf0f6, muted=0x9cadc1, mint=0x62e9c3, mid=0xffd269, side=0x66daf6, dark=0x0f1721;
constexpr int offsets[]={P_HP_ON,P_B1_ON,P_B2_ON,P_B3_ON,P_B4_ON,P_B5_ON,P_B6_ON,P_LP_ON};
inline bool cut(int b) {return b==0||b==7;}
inline int freq(int b) {return offsets[b]+(cut(b)?1:2);}
inline int target(int b) {return offsets[b]+(cut(b)?3:5);}
inline int wide(int b) {return offsets[b]+(cut(b)?2:4);}
inline int mode(int b) {return P_B1_AUTO+(b-1)*AUTO_STRIDE;}
inline double hz(double x) {return 20*std::pow(1000.,limit((x-left)/(right-left),0,1));}
inline double xf(double f) {return left+(right-left)*std::log10(std::max(20.,f)/20)/3;}
inline double gy(double db) {return (top+bottom)*.5-db*(bottom-top)/40;}
inline double dbAt(double y) {return limit(((top+bottom)*.5-y)*40/(bottom-top),-18,18);}
inline int spectrumPort(int k,bool post) {
    return k ? (post?P_POST0:P_FFT0)+k-1 : (post?P_POST_20HZ:P_FFT_20HZ);
}
struct Zone {
    double x,y,w,h; int port,option;
    bool contains(double a,double b) const {return a>=x && a<x+w && b>=y && b<y+h;}
};
struct Panel {
    static constexpr int knob=-1,toggle=-2,tab=-3,peak=-4,menu=-5,program=-6;
    float v[N_PORTS]={};
    double rate=48000,scale=1,ox=0,oy=0;
    int band=3,drag=-1,second=-1,previous=-1,nzones=0;
    double startX=0,startY=0,lastX=-1,lastY=-1,clickTime=-1e6,startValue=0,startGain=0;
    double hover=-1,lastFrame=-1e6,nextRequest=0;
    bool dirty=true,opened=false;
    Zone zones[64];
    cairo_t *cr=nullptr;
    Panel() {
        for(auto& s:bounds)v[s.port]=s.initial;
        for(auto p:output_ports)v[p]=p<=P_DELTA6?0:-100;
    }
    virtual ~Panel()=default;
    virtual void writeControl(unsigned p,float value)=0;
    virtual void gesture(unsigned p,bool begin)=0;
    double x(double a) const {return (a-ox)/scale;}
    double y(double b) const {return (b-oy)/scale;}
    void layout(int w,int h) {
        scale=std::max(.01,std::min(w/double(width),h/double(height)));
        ox=(w-width*scale)*.5; oy=(h-height*scale)*.5; dirty=true;
    }
    void receive(unsigned p,float value) {
        if(p>=N_PORTS||!std::isfinite(value))return;
        if(param[p]>=0) {
            const Spec &s=bounds[param[p]];
            value=std::clamp(value,s.lo,s.hi);
            if(controls[param[p]].count)value=std::round(value);
        }
        if(v[p]==value)return;
        v[p]=value;
        if(p==P_SPECTRUM||p==P_ENABLED)nextRequest=0;
        if(param[p]>=0||p<=P_PEAK||p>=P_FAST1||v[P_SPECTRUM])dirty=true;
    }
    void change(int p,double d) {
        const auto& s=bounds[param[p]];
        float value=float(limit(d,s.lo,s.hi));
        if(controls[param[p]].count)value=std::round(value);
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
        band=3;dirty=true;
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
        for(int k=0;k<8;++k) {
            double u=xf(v[freq(k)])-a,w=nodeY(k)-b,d=u*u+w*w;
            if(d<best||(result!=-1&&d==best&&band==k)) {result=k; best=d;}
        }
        return result;
    }
    void release() {
        if(drag==P_RESET_PEAK)change(drag,0);
        if(drag>=0)gesture(drag,false);
        if(second>=0)gesture(second,false);
        drag=second=-1;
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
            if(z.option==tab) {
                band=p;previous=1000+p;
                if(twice && previous==before)single(offsets[p],!v[offsets[p]]);
            } else if(z.option==toggle)single(p,!v[p]);
            else if(z.option==peak) {drag=P_RESET_PEAK;gesture(drag,true);change(drag,1);}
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
            band=hit; previous=2000+hit; int base=offsets[band];
            if(twice&&before==previous) {single(base,!v[base]);return;}
            drag=freq(hit);startValue=v[drag];gesture(drag,true);
            if(!cut(hit)) {second=base+3;startGain=v[second];gesture(second,true);}
        } else if(twice&&a>=left&&a<=right&&b>=top&&b<=bottom) {
            int best=-1;double distance=1e6;
            for(int i=1;i<=6;++i) {
                if(v[offsets[i]] && (v[offsets[i]+3]!=0 || v[offsets[i]+6]!=0))continue;
                double d=std::abs(a-xf(v[freq(i)]));
                if(d<distance){distance=d;best=i;}
            }
            if(best>=0){band=best;single(freq(band),hz(a));single(offsets[band]+3,dbAt(b));single(offsets[band],1);}
        }
    }
    void motion(double a,double b,bool fine) {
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
        if(opened||drag>=0)return;
        int i=nearest(a,b),p=-1;
        if(i>=0) {band=i;p=wide(i);if(!cut(i))delta=-delta;}
        else for(int j=0;j<nzones;++j)if(zones[j].contains(a,b)&&zones[j].option==knob)p=zones[j].port;
        if(p>=0)single(p,scaled(p,norm(p,v[p])+delta*(fine?.002:.014)));
    }
#include "Draw.inc"
};
} // namespace luode
