// SPDX-License-Identifier: GPL-2.0-or-later
// Native Linux Aallokko editor, shared between LV2 and VST3.
#pragma once
#include "Schema.hpp"
#include <cairo.h>
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>

namespace aallokko {
inline double ms(){return std::chrono::duration<double,std::milli>(
    std::chrono::steady_clock::now().time_since_epoch()).count();}
constexpr int width=956,height=568;
constexpr int colors[]={0xff9084,0x84e6ae,0x82b8ff,0xffd47d,0xbf9cff,0x62dfed,
    0xffa3d6,0xcedf85,0xffac6e,0xa6afff,0x6adac1,0xf78497};
constexpr int ink=0xeaf0f6,muted=0xa7b7cc,mint=0x8ce8ce,dark=0x101821;
constexpr double pi=3.141592653589793, left=68,right=857,top=82,bottom=294;
constexpr int keys[]={P_B1_THRESHOLD,P_B1_RATIO,P_B1_ATTACK,P_B1_RELEASE,
    P_B1_KNEE,P_B1_MAKEUP,P_B1_PUNCH,P_B1_SUSTAIN,P_B1_SENSITIVITY,P_B1_LENGTH,P_TRIM};
constexpr int knobX[]={198,263,328,393,458,523,598,673,747,819,889};
constexpr const char* labels[]={"Threshold","Ratio","Attack","Release","Knee","Makeup","Punch","Sustain","Sensitivity","Length","Trim"};
inline int slot(int p,int id){return p+B_STRIDE*id;}
constexpr int dialCount=sizeof(keys)/sizeof(*keys);
constexpr int presetCount=sizeof(presets)/sizeof(*presets);
inline int dialPort(int i,int id){
    if(keys[i]==P_TRIM)return P_TRIM;
    return keys[i]+(keys[i]>=P_B1_SENSITIVITY?2:B_STRIDE)*id;
}
inline double cueX(int i){return knobX[i]+26.;}
inline int directionPort(int id){return P_B1_EXPAND+2*id;}
inline int rangePort(int id){return P_B1_RANGE+2*id;}
inline int ratioSlot(int p){
    return p>=P_B1_RATIO&&p<=P_B12_RATIO&&(p-P_B1_RATIO)%B_STRIDE==0?(p-P_B1_RATIO)/B_STRIDE:-1;
}
inline double freqX(double f){return left+(right-left)*std::log(f/20.)/std::log(1000.);}
inline double hz(double a){return 20.*std::pow(1000.,(a-left)/(right-left));}
inline double dbY(double d){return bottom-(bottom-top)*std::clamp((d+60.)/60.,0.,1.);}
inline double clip(double d){return std::clamp(d,0.,1.);}
class Panel {
protected:
    virtual void writeControl(unsigned p,float value)=0;
    virtual void gesture(unsigned p,bool begin)=0;
    virtual ~Panel()=default;
    float v[N_PORTS]={};
    int selected=1,order[12]={},n=0,active=0,first=0;
    double edges[13]={};
    bool dirty=true,resetHeld=false;
    double nextRequest=0,nextDraw=0,rate=48000,zoom=1,dx=0,dy=0;
    int drag=-1,splitIndex=-1,lastKnob=-1,preset=0;
    double startY=0,lastTime=0,resetUntil=0,clickX=0;
    float bins[2*hdCount],peaks[hdCount];
    int mode=0;
    Panel(){
        for(auto& c:bounds)v[c.port]=c.initial;
        for(auto p:output_ports)v[p]=meterDefault(p);
        clearPlot();sort();
    }
    void clearPlot(){
        mode=0;std::fill_n(bins,2*hdCount,-100.f);
        std::fill_n(peaks,hdCount,-100.f);
    }
    void spectrumFrame(int kind,const float* src){
        if(!v[P_ENABLED]||kind!=v[P_SPECTRUM])return;
        mode=kind;
        for(int i=0;i<2*hdCount;i++)bins[i]=std::isfinite(src[i])?src[i]:-100;
        for(int i=0;i<hdCount;i++)peaks[i]=std::max(peaks[i]-.24f,bins[(mode==3?hdCount:0)+i]);
        dirty=true;
    }
    void receive(unsigned p,float f){
        if(p>=N_PORTS||!std::isfinite(f)||p==P_DISPLAY_REQUEST||p==P_DISPLAY_NOTIFY)return;
        if(param[p]>=0){
            auto& c=bounds[param[p]];
            f=std::clamp(f,c.lo,c.hi);
            if(controls[param[p]].count)f=std::round(f);
        }
        if(v[p]==f)return;
        v[p]=f;dirty=true;
        if(p==P_SPECTRUM||p==P_ENABLED||p==P_MONITOR_MODE){clearPlot();nextRequest=0;}
        if(p==P_MONITOR_MODE||p==P_MONITOR_SLOT){
            if(v[P_MONITOR_MODE]>=1&&v[P_MONITOR_MODE]<=3)selected=int(v[P_MONITOR_SLOT])-1;
        }
        if(param[p]>=0&&p!=P_RESET_PEAK)preset=-1;
    }
    void set(int p,float f,bool one=true){
        if(param[p]<0||!std::isfinite(f))return;
        if(one)gesture(p,true);
        receive(p,f);writeControl(p,v[p]);
        if(one)gesture(p,false);
    }
    void toggle(int p){set(p,!v[p]);}
    bool due(double now){
        if(resetHeld&&now>=resetUntil){set(P_RESET_PEAK,0);resetHeld=false;}
        if(!dirty||now<nextDraw)return false;
        nextDraw=now+28;return true;
    }
    void layout(double w,double h,double){
        zoom=std::max(.01,std::min(w/width,h/height));
        dx=(w-width*zoom)/2;dy=(h-height*zoom)/2;
    }
    double x(double a)const{return (a-dx)/zoom;}
    double y(double b)const{return (b-dy)/zoom;}
    void sort(){
        n=0;
        for(int j=0;j<12;j++)if(v[slot(P_B1_POSITION,j)]>0){
            int k=n++;
            while(k>0&&v[slot(P_B1_POSITION,order[k-1])]>v[slot(P_B1_POSITION,j)]){
                order[k]=order[k-1];--k;
            }
            order[k]=j;
        }
        if(!n)order[n++]=0;
        active=0;edges[0]=20;
        for(int i=0;i<n;i++){
            if(order[i]==selected)active=i;
            edges[i+1]=i+1==n?20000.:std::clamp<double>(v[slot(P_B1_END,order[i])],
                edges[i]*1.27,14000./std::pow(1.27,n-i-2));
        }
        selected=order[active];
        first=std::clamp(first,std::max(0,active-4),std::min(active,std::max(0,n-5)));
    }
    void select(int i){
        if(i<0||i>=n)return;
        selected=order[i];active=i;dirty=true;
        if(v[P_MONITOR_MODE]>=1&&v[P_MONITOR_MODE]<=3)set(P_MONITOR_SLOT,selected+1);
        sort();
    }
    void cue(int k){
        if(!v[P_ENABLED])return;
        if(k<=3)set(P_MONITOR_SLOT,selected+1);
        set(P_MONITOR_MODE,v[P_MONITOR_MODE]==k?0:k);
    }
    void split(int index=-1,double freq=0){
        if(n==12)return;
        if(index<0){
            double best=1;
            for(int i=0;i<n;i++)if(edges[i+1]/edges[i]>best){
                best=edges[i+1]/edges[i];index=i;
            }
            freq=std::sqrt(edges[index]*edges[index+1]);
        }
        double lo=edges[index]*1.27,hi=std::min(14000.,edges[index+1]/1.27);
        if(lo>hi)return;
        int id=0;
        while(id<12&&(id==order[0]||v[slot(P_B1_POSITION,id)]))++id;
        if(id==12)return;
        for(int i=n-1;i>index;i--)set(slot(P_B1_POSITION,order[i]),i+2);
        for(int p=P_B1_END;p<P_B1_POSITION;p++)set(slot(p,id),v[slot(p,order[index])]);
        set(directionPort(id),v[directionPort(order[index])]);
        set(rangePort(id),v[rangePort(order[index])]);
        for(int i:{8,9})set(dialPort(i,id),v[dialPort(i,order[index])]);
        set(slot(P_B1_END,order[index]),std::clamp(freq,lo,hi));
        set(slot(P_B1_POSITION,order[index]),index+1);set(slot(P_B1_POSITION,id),index+2);
        sort();select(index+1);
    }
    void remove(){
        if(n<=1)return;
        int from=active;
        if(from>0)set(slot(P_B1_END,order[from-1]),v[slot(P_B1_END,selected)]);
        set(slot(P_B1_POSITION,selected),0);
        for(int i=from+1;i<n;i++)set(slot(P_B1_POSITION,order[i]),i);
        sort();select(std::max(0,from-1));
    }
    void load(int k){
        for(int i=0;i<N_INPUTS;i++)if(v[bounds[i].port]!=presets[k].values[i])
            set(bounds[i].port,presets[k].values[i]);
        sort();select(n/2);preset=k;dirty=true;
    }
    double pos(int p)const{
        auto& c=bounds[param[p]];
        const int id=ratioSlot(p);
        if(id>=0)return clip(.5+(v[directionPort(id)]?-.5:.5)*std::log(v[p])/std::log(20.));
        return clip(controls[param[p]].logarithmic?std::log(v[p]/c.lo)/std::log(c.hi/c.lo):(v[p]-c.lo)/(c.hi-c.lo));
    }
    void adjust(int p,double delta,bool one){
        auto& c=bounds[param[p]];
        auto t=clip(pos(p)+delta);
        const int id=ratioSlot(p);
        if(id>=0){
            if((pos(p)-.5)*(t-.5)<0&&std::abs(delta)<=.011)t=.5;
            const float expand=t<.5;
            if(v[directionPort(id)]!=expand)set(directionPort(id),expand);
            set(p,std::pow(20.,std::abs(2*t-1)),one);
            return;
        }
        set(p,controls[param[p]].logarithmic?c.lo*std::pow(c.hi/c.lo,t):c.lo+(c.hi-c.lo)*t,one);
    }
    int knob(double a,double b)const{
        if(b>=394&&b<422&&a>=253&&a<=399&&v[directionPort(selected)]&&v[slot(P_B1_RATIO,selected)]>1)
            return rangePort(selected);
        if(b<422||b>519)return -1;
        for(int i=0;i<dialCount;i++)if(std::abs(a-knobX[i])<32)return dialPort(i,selected);
        return -1;
    }
    double phoneX(int i)const{
        return std::max((freqX(edges[i])+freqX(edges[i+1]))*.5,freqX(edges[i+1])-17);
    }
    void press(double a,double b){
        sort();release();dirty=true;
        int key=knob(a,b);
        double now=ms();
        bool twice=now-lastTime<320&&std::abs(a-clickX)<5&&lastKnob==key&&std::abs(b-startY)<5;
        lastTime=now;lastKnob=key;clickX=a;startY=b;
        if(b<48){
            if(a>895)toggle(P_ENABLED);
            else if(a>=680&&a<884)set(P_SPECTRUM,int((a-680)/51));
            else if(a>=367&&a<568)load((preset+1)%presetCount);
        }else if(a>=858&&b<105){
            set(P_RESET_PEAK,1);resetHeld=true;resetUntil=now+80;clearPlot();
        }else if(b>=81&&b<325&&a>=left-3&&a<=right+3){
            for(int i=0;i<n;i++)if(std::abs(a-phoneX(i))<10&&b<=104){
                bool off=selected==order[i]&&v[P_MONITOR_MODE]==1;
                select(i);
                if(!off&&v[P_MONITOR_MODE]==1)return;
                cue(1);return;
            }
            for(int i=1;i<n;i++)if(std::abs(a-freqX(edges[i]))<7){
                splitIndex=i;drag=slot(P_B1_END,order[i-1]);gesture(drag,true);return;
            }
            int i=0;while(i+1<n&&a>freqX(edges[i+1]))i++;
            select(i);
            if(twice){split(i,hz(a));return;}
            if(b<bottom&&std::abs(dbY(v[slot(P_B1_THRESHOLD,selected)])-b)<14){
                drag=slot(P_B1_THRESHOLD,selected);gesture(drag,true);
            }
        }else if(b>=331&&b<=379){
            if(a>=881)remove();
            else if(a>=826)split();
            else if(a<53)select(active-1);
            else if(a>793)select(active+1);
            else select(first+int((a-53)*std::min(n,5)/740));
        }else if(b>388&&b<424){
            if(a<95)toggle(slot(P_B1_ON,selected));
            else if(a<162)toggle(slot(P_B1_SOLO,selected));
            else if(key==rangePort(selected)){
                if(twice){set(key,60);lastTime=0;return;}
                drag=key;gesture(drag,true);
                if(a>=298&&a<=352)set(drag,std::round(80*clip((a-298)/54)),false);
            }
        }else if(b>=422&&b<448&&std::abs(a-cueX(6))<13)cue(2);
        else if(b>=422&&b<448&&std::abs(a-cueX(7))<13)cue(3);
        else if(key>=0){
            if(twice){
                if(key==P_TRIM)set(key,0);
                if(key>=P_B1_SENSITIVITY)set(key,50);
                if(key==slot(P_B1_RATIO,selected))set(directionPort(selected),0);
                for(int i=0;i<8;i++)if(key==slot(keys[i],selected)){
                    const float def[]={-24,1,10,80,0,0,0,0};set(key,def[i]);break;
                }
                lastTime=0;return;}
            drag=key;gesture(drag,true);
        }else if(b>=525){
            if(a<194)set(P_DETECTOR,(int(v[P_DETECTOR])+1)%3);
            else if(a<381&&v[P_DETECTOR]!=2)toggle(P_LINK);
            else if(a<496)toggle(P_MONO);
            else if(a>=638&&a<751)cue(4);
            else if(a>=751&&a<858)cue(5);
            else if(a>=858)cue(6);
        }
    }
    void release(){
        if(drag>=0)gesture(drag,false);
        drag=splitIndex=-1;
    }
    void motion(double a,double b,bool fine){
        if(drag<0)return;
        if(std::abs(a-clickX)>4||std::abs(b-startY)>1)lastTime=0;
        if(drag==rangePort(selected)){
            if(clickX>=298&&clickX<=352)set(drag,std::round(80*clip((a-298)/54)),false);
            else{adjust(drag,(startY-b)/(fine?1800.:180.),false);startY=b;}
        }else if(splitIndex>0){
            if(splitIndex>=n)return;
            double lo=edges[splitIndex-1]*1.27,hi=std::min(14000.,edges[splitIndex+1]/1.27);
            if(lo<=hi)set(drag,std::clamp(hz(a),lo,hi),false);
        }else{adjust(drag,(startY-b)/(fine?1800.:180.),false);startY=b;}
    }
    void wheel(double a,double b,double delta,bool fine){
        sort();
        int key=knob(a,b);
        if(key>=0)adjust(key,delta*(fine?.001:.01),true);
        else if(b>=331&&b<=379)select(active+(delta>0?-1:1));
        else if(b<48&&a>=367&&a<568)load((preset+(delta>0?-1:1)+presetCount)%presetCount);
    }
#include "Draw.inc"
};
}
