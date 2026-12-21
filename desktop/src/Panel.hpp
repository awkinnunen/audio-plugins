// SPDX-License-Identifier: GPL-3.0-only
// Native controls for the four MOD layouts. Coordinates are in the panel's design units.
#pragma once
#include <juce_gui_basics/juce_gui_basics.h>
#include "BinaryData.h"
#include "Layout.hpp"
namespace panel {
using namespace juce;
using Rect=Rectangle<float>;
using Values=std::array<float,slots>;
inline Colour col(unsigned rgb){ return Colour(0xff000000u|rgb); }
class Face final : public Component {
    struct Control { int k; Rect box; int kind; }; // rotary, fader, switch, choice, crossover
    std::vector<Control> controls;
    const Control* held=nullptr;
    int pushed=0;
    float start=0, scale=1, dx=0, dy=0;
    Image plate, dial, off, waveMark;
    bool lv2;
    static constexpr unsigned mint=0x75efd1, ink=0x141d23, white=0xf0f4f4;
    static constexpr int order[12]={12,10,11,6,4,5,13,7,8,9,14,15};
    static constexpr int faders[6]={16,13,4,7,10,19};
    static constexpr int oct[9]={2,3,4,5,6,7,10,9,11};
    static constexpr int offST=current==driveST?2:0;
    static constexpr float ox[9]={45.5f,134.5f,45.5f,134.5f,34.5f,143.5f,30,90,150};
    static constexpr float oy[9]={45,45,113,113,169,169,333,333,333};
    float norm(int k) const {return param(k).norm(v[k]);}
    static void txt(Graphics& g, String s,float x,float y,float w,float h,float size,
                    unsigned color=white,bool bold=false,Justification j=Justification::centred){
        g.setColour(col(color));g.setFont(Font(size,bold?Font::bold:Font::plain));
        g.drawText(s,Rect(x,y,w,h),j,false);
    }
    static void block(Graphics& g,float x,float y,float w,float h,float r,unsigned c){
        g.setColour(col(c));g.fillRoundedRectangle(x,y,w,h,r);
    }
    void add(int k,float x,float y,float w,float h,int kind=0){
        controls.push_back({k,{x,y,w,h},kind});
    }
    void turn(Graphics& g,int k,float x,float y,float r,unsigned c){
        auto a=4.712389f*(norm(k)-.5f);
        Path path;
        path.addCentredArc(x,y,r-2,r-2,0,-2.35619f,2.35619f,true);
        g.setColour(col(0x526372));g.strokePath(path,PathStrokeType(2.f));
        if(current==shimmer||norm(k)>.001f){
            if(current!=shimmer){path.clear();path.addCentredArc(x,y,r-2,r-2,0,-2.35619f,a,true);}
            g.setColour(col(c));g.strokePath(path,PathStrokeType(current==noise?3.5f:2.f));
        }
        r-=4;
        ColourGradient cg(col(current==noise?0x586971:0x45465c),x-2,y-5,col(current==noise?0x1b2b34:0x1f2033),x+r,y+r,true);
        g.setGradientFill(cg);g.fillEllipse(x-r,y-r,2*r,2*r);
        g.setColour(col(0x0d1319));g.drawEllipse(x-r,y-r,2*r,2*r,2.f);
        g.setColour(col(white));
        g.drawLine(x+r*.34f*std::sin(a),y-r*.34f*std::cos(a),x+(r-4)*std::sin(a),y-(r-4)*std::cos(a),3);
    }
    void paintNoise(Graphics& g){
        g.drawImageAt(plate,0,0);
        block(g,20,65,287,63,8,0x0c191e);
        const char* status[]={"Mute strings","Learning...","Ready","No signal","Unstable noise","Too loud"};
        int n=jlimit(0,5,roundToInt(v[8]));
        String second="Tap Learn, then wait 2 seconds";
        if(n==1)second=String(v[9],0)+"%  /  Keep strings muted";
        if(n==2)second=String(v[10],1)+" dBFS"+(v[11]>0?String("   ")+String(v[11],0)+" Hz":"");
        if(n>=3)second="Mute strings and try again";
        txt(g,status[n],35,73,262,24,18,mint,true,Justification::centredLeft);
        txt(g,second,35,98,264,19,14,0xc0d0d4,false,Justification::centredLeft);
        if(n==1||v[2]>.5f){block(g,318,66,109,60,8,mint); txt(g,"LEARN",318,66,109,60,18,ink,true);}
        for(int i=0;i<4;i++){
            int k=3+i; float x=59+i*110.f;
            g.setColour(col(0x1c2b32));g.fillRect(x-48,165.f,96.f,111.f);
            turn(g,k,x,205,38,mint);
            txt(g,String(v[k],1)+" "+param(k).units,x-46,245,92,24,16,mint);
        }
        if(v[13]<.5f){block(g,65,290,153,42,6,0x17252b);txt(g,"BYPASSED",66,290,90,42,14,white,true);}
        if(v[7]>.5f){block(g,294,294,134,35,7,mint);txt(g,"LISTEN",294,294,134,35,14,ink,true);}
    }
    void paintShimmer(Graphics& g){
        g.drawImageAt(plate,0,0);
        if(lv2||v[16]<.5f){
            block(g,338,15,84,38,18,0x0f1221);
            txt(g,lv2?"LV2":"Bypass",338,15,84,38,14,white,true);
        }
        for(int i=0;i<12;i++){
            const unsigned palette[]={0x70eddf,0xc0b3f6,0x8acaff};
            int k=order[i];unsigned c=palette[i/4];
            float x=69.5f+(i%4)*101.6f,y=124.f+(i/4)*108;
            ColourGradient back(col(0x30324a),0,65,col(0x151625),350,385,false);
            g.setGradientFill(back); g.fillEllipse(x-30,y-29,60,59);g.fillRect(x-48,y+26,96.f,19.f);
            turn(g,k,x,y,27.5f,c);
            auto text=String(v[k], k==8||k==9 ? 0:2)+" "+param(k).units;
            txt(g,text,x-50,y+25,100,21,14,c);
        }
    }
    void paintDrive(Graphics& g){
        g.fillAll(col(0x303030));g.drawImage(plate,0,0,180,320,0,0,plate.getWidth(),plate.getHeight());
        g.drawImageWithin(waveMark,15,254,32,23,RectanglePlacement::centred);
        if(v[8]<.5f)g.drawImage(off,76,164,29,29,0,0,off.getWidth(),off.getHeight());
        block(g,8,199,164,28,4,0x303030);
        txt(g,current==drive?"Octo Xros":"Octo Xros-ST",8,199,164,28,22,0xf5e4d7);
        const char* labels[]={"Peak","Squash","Makeup"};
        for(int i=0;i<9;++i){
            int k=oct[i]+(i>=6?offST:0);
            float s=i<4?44.f:22.f;
            auto tr=AffineTransform::translation(-46.f,-46.f).scaled(s/92.f).rotated((norm(k)-.5f)*5.235988f).translated(ox[i],oy[i]);
            g.drawImageTransformed(dial,tr);
            if(i>=6)txt(g,labels[i-6],ox[i]-29,346,58,18,13);
        }
        if(held && held->kind==0){
            int k=held->k;
            block(g,8,199,164,28,4,0x19262c);
            txt(g,String(v[k],2)+" "+param(k).units,8,199,164,28,18,mint,true);
        }
    }
    void paintMulti(Graphics& g);
    static constexpr float leftHz=145, rightHz=611, railY=250;
    static float hzX(float hz){
        return leftHz+(rightHz-leftHz)*std::log(hz/param(22).low)/std::log(param(23).high/param(22).low);
    }
    static float xHz(float x){
        return param(22).low*std::pow(param(23).high/param(22).low,(x-leftHz)/(rightHz-leftHz));
    }
    float crossover(int k) const{
        return k==22?std::min(v[22],v[23]):std::max(v[22],v[23]);
    }
    float thumbY(int k) const{
        return railY+(std::abs(hzX(v[23])-hzX(v[22]))<20 ? (k==22?-10:10) : 0);
    }
    bool onThumb(Point<float> p,int k) const{
        return std::abs(p.x-hzX(crossover(k)))<=16 && std::abs(p.y-thumbY(k))<=
               (thumbY(k)==railY?17:10);
    }
    Point<float> designPoint(const MouseEvent& e) const{
        return (e.position-Point<float>(dx,dy))/scale;
    }
    const Control* hit(const MouseEvent& e) const{
        auto p=designPoint(e);
        for(auto& c:controls){
            if(!c.box.contains(p)||(current==multi&&c.k==30&&v[40]>1.5f))continue;
            if(c.kind==4){
                const int port=thumbY(22)!=railY && (onThumb(p,22)||onThumb(p,23))
                    ? (p.y<railY?22:23) : p.x<(hzX(v[22])+hzX(v[23]))*.5f?22:23;
                if(c.k!=port)continue;
            }
            return &c;
        }
        return nullptr;
    }
    void change(int k,float n){
        n=std::clamp(n,param(k).low,param(k).high);
        v[k]=n;if(write)write(k,n);repaint();
    }
    void tap(int k,float n){
        gesture(k,true); change(k,n);gesture(k,false);
    }
    void moveCross(int k,float hz){
        const int other=k==22?23:22;
        const float before=crossover(k);
        float neighbour=crossover(other);
        hz=std::clamp(std::round(hz),param(k).low,param(k).high);
        if(hz==before)return;
        // One handle is about 20 design pixels, a 4:3 ratio on this log scale.
        if(k==22&&hz>before)neighbour=std::max(neighbour,std::min(14000.f,std::ceil(hz*4/3)));
        if(k==23&&hz<before)neighbour=std::min(neighbour,std::max(20.f,std::floor(hz*3/4)));
        if(neighbour!=v[other]){
            if(!held)tap(other,neighbour);
            else{
                if(!pushed){pushed=other;gesture(other,true);}
                change(other,neighbour);
            }
        }
        if(held)change(k,hz);
        else tap(k,hz);
    }
    void release(){
        if(!held)return;
        if(pushed){gesture(pushed,false);pushed=0;}
        if(current==noise&&held->k==2)change(2,0);
        gesture(held->k,false);
        held=nullptr;repaint();
    }
    void mouseDown(const MouseEvent& e) override{
        release();auto c=hit(e);if(!c)return;
        const int k=c->k;
        if(c->kind==2){tap(k,v[k]>=.5f?0:1);return;}
        if(c->kind==3){tap(k,float((roundToInt(v[k])+1)%3));return;}
        held=c;gesture(k,true);
        if(current==noise&&k==2){change(k,1);return;}
        if(c->kind==4){
            auto p=designPoint(e);
            if(e.getNumberOfClicks()>1)moveCross(k,param(k).initial);
            else if(!onThumb(p,k)&&!e.mods.isShiftDown())moveCross(k,xHz(p.x));
            start=hzX(crossover(k));
            repaint();
            return;
        }
        if(e.getNumberOfClicks()>1)change(k,param(k).initial);
        start=norm(k);
    }
    void mouseDrag(const MouseEvent& e) override{
        if(!held||(current==noise&&held->k==2))return;
        int k=held->k;
        if(held->kind==4){
            auto x=start+e.getDistanceFromDragStartX()/(scale*(e.mods.isShiftDown()?8.f:1.f));
            moveCross(k,xHz(std::clamp(x,leftHz,rightHz)));
            return;
        }
        float range=(held->kind==1?98.f:143.f)*(e.mods.isShiftDown()?8.f:1.f);
        change(k,param(k).real(start-e.getDistanceFromDragStartY()/(range*scale)));
    }
    void mouseUp(const MouseEvent&) override{release();}
    void mouseWheelMove(const MouseEvent& e,const MouseWheelDetails& w) override{
        auto c=hit(e); if(!c||c->kind==2||c->kind==3||(current==noise&&c->k==2)||!w.deltaY)return;
        if(c->kind==4){
            float hz=crossover(c->k);
            float step=e.mods.isShiftDown()?1.f:std::max(1.f,std::round(hz*.01f));
            moveCross(c->k,hz+std::copysign(step,w.deltaY));
            return;
        }
        int k=c->k;tap(k,param(k).real(norm(k)+std::copysign(e.mods.isShiftDown()?.002f:.02f,w.deltaY)));
    }
public:
    Values v{};
    std::function<void(int,float)> write;
    std::function<void(int,bool)> gesture=[](int,bool){};
    explicit Face(bool hostLV2):lv2(hostLV2){
        using namespace BinaryData;
        setOpaque(true);
        // Deusva and Shimmizita already include the mark in their MOD plates.
        if constexpr(current!=noise && current!=shimmer)
            waveMark=ImageCache::getFromMemory(mark_png,mark_pngSize);
        for(auto& p:params())v[p.port]=p.initial;
        if constexpr(current==noise){
            plate=ImageCache::getFromMemory(screenshot_png,screenshot_pngSize);
            for(int i=0;i<4;i++)add(3+i,8+i*110.f,144,101,135);
            add(2,314,63,118,68);add(7,290,289,144,47,2);add(13,11,286,155,56,2);
        }else if constexpr(current==shimmer){
            plate=ImageCache::getFromMemory(screenshot_png2,screenshot_png2Size);
            for(int i=0;i<12;i++)add(order[i],19+101.6f*(i%4),72+108.f*(i/4),99,100);
            if(!hostLV2)add(16,330,10,97,46,2);
        }else if constexpr(current>=drive){
            plate=ImageCache::getFromMemory(background_png,background_pngSize);
            dial=ImageCache::getFromMemory(knob_png,knob_pngSize);
            off=ImageCache::getFromMemory(lightOff_png,lightOff_pngSize);
            for(int i=0;i<9;i++){float r=i<4?26.f:16.f;add(oct[i]+(i>=6?offST:0),ox[i]-r,oy[i]-r,2*r,2*r);}
            add(8,51,230,78,79,2);add(8,72,151,36,37,2);
        }else{
            add(40,361,10,105,31,3);add(30,568,10,137,31,2);
            add(41,94,52,80,40,2);
            for(int i=0;i<3;i++){
                float x=49+220.f*i;
                add(24+i,x+128,53,35,36,2);add(27+i,x+166,53,49,36,2);
                for(int j=0;j<6;j++)add(faders[j]+i,x+3+j*35,87,34,136,1);
                v[34+i]=-45;
            }
            for(int k:{22,23})add(k,leftHz-16,230,rightHz-leftHz+32,49,4);
            add(31,634,290,62,139,1);
        }
    }
    ~Face() override{release();}
    void resized() override{
        scale=std::max(.01f,std::min(getWidth()/float(width),getHeight()/float(height)));
        dx=(getWidth()-width*scale)*.5f;dy=(getHeight()-height*scale)*.5f;
    }
    void paint(Graphics& g) override{
        g.fillAll(col(ink));
        g.addTransform(AffineTransform::scale(scale).translated(dx,dy));
        g.setImageResamplingQuality(Graphics::highResamplingQuality);
        if constexpr(current==noise)paintNoise(g);
        else if constexpr(current==shimmer)paintShimmer(g);
        else if constexpr(current>=drive)paintDrive(g);
        else paintMulti(g);
    }
};
}
namespace panel {
inline void Face::paintMulti(Graphics& g) {
    constexpr unsigned paper=0xe9e5db, bg=0x10181d;
    constexpr unsigned colors[]={0xff8069,0xa7df79,0x88bff8};
    g.fillAll(col(0x1b2429));
    const char* modes[]={"Classic","Linked","Dual Mono"};
    auto key=[&](String s,float x,float y,float w,bool active,unsigned tint=0xe9e5db){
        block(g,x,y,w,23,4,active?tint:0x26343d);
        txt(g,s,x,y,w,23,14,active?ink:0xc2ced2,true);
    };
    g.drawImageWithin(waveMark,44,14,32,23,RectanglePlacement::centred);
    txt(g,"ZaMultiCompX2 Extended",84,11,202,30,16,white,true,Justification::centredLeft);
    txt(g,"Detector",294,12,64,28,13);
    key(modes[jlimit(0,2,roundToInt(v[40]))],364,14,99,false);
    if(v[40]<1.5f){
        txt(g,"Link source",477,12,91,28,13);
        key(v[30]>.5?"Louder channel":"L/R average",570,14,131,false);
    }
    const char* bands[]={"Low","Mid","High"};
    const char* names[]={"Thr","Ratio","Atk","Rel","Knee","Gain"};
    auto fader=[&](int k,float x,float y,float h,String label){
        txt(g,label,x-19,y-22,38,19,12,ink,true);
        g.setColour(col(ink));g.fillRect(x-1.6f,y,3.2f,h);
        float at=y+h*(1-norm(k));
        block(g,x-7,at-7,14,14,1,ink);block(g,x-6,at-6,12,12,1,0x3d4d55);
        g.setColour(col(0xd0d4cb));g.drawHorizontalLine(roundToInt(at),x-7,x+7);
        String s=String(v[k],std::abs(v[k])>=100||std::abs(v[k]-std::round(v[k]))<.01f?0:1);
        if(k>=13&&k<=15)s+=":1";
        txt(g,s,x-21,y+h+6,42,19,13,ink,true);
    };
    block(g,49,231,658,48,6,bg);
    const float low=hzX(crossover(22)),high=hzX(crossover(23));
    g.setColour(col(colors[0]));g.fillRect(leftHz,railY-3,low-leftHz,6.f);
    g.setColour(col(colors[1]));g.fillRect(low,railY-3,high-low,6.f);
    g.setColour(col(colors[2]));g.fillRect(high,railY-3,rightHz-high,6.f);
    for(int hz:{20,50,100,160,300,500,1000,1400,3000,5000,10000,14000}){
        float x=hzX(float(hz));
        bool home=hz==param(22).initial||hz==param(23).initial;
        unsigned colour=home?colors[hz==param(22).initial?0:2]:0xbfced4;
        g.setColour(col(colour));
        if(home){
            Path marker;marker.addTriangle(x,239,x-5,233,x+5,233);g.fillPath(marker);
        }else g.drawVerticalLine(roundToInt(x),258,262);
        String s=hz==1400?"1.4k":hz>=1000?String(hz/1000)+"k":String(hz);
        txt(g,s,x-13,262,26,14,12,colour,home);
    }
    for(int k:{22,23}){
        float x=hzX(crossover(k)),y=thumbY(k),labelX=k==22?49:611;
        unsigned colour=colors[k==22?0:2];
        txt(g,k==22?"Low / Mid":"Mid / High",labelX,237,96,16,13,white,true);
        txt(g,String(roundToInt(crossover(k)))+" Hz",labelX,253,96,19,17,colour,true);
        g.setColour(col(bg));g.fillEllipse(x-11,y-11,22,22);
        g.setColour(col(colour));g.fillEllipse(x-9,y-9,18,18);
        g.setColour(col(held&&held->k==k?white:ink));g.fillEllipse(x-5,y-5,10,10);
    }
    block(g,49,285,658,151,6,bg);
    txt(g,"Transfer curve",57,286,116,25,15,white,true);
    txt(g,"Gain reduction",361,286,116,25,15,white,true);
    block(g,634,291,62,139,6,paper);
    fader(31,665,320,78,"Trim");
    g.setColour(col(0x36464e));
    for(int i=0;i<6;i++){
        g.drawHorizontalLine(314+18*i,97,332);
        g.drawVerticalLine(97+47*i,314,404);
    }
    txt(g,"Input (dB)",145,406,129,20,12,0xb4c6cf);
    for(int i=0;i<3;i++){
        float x=49+220.f*i;
        unsigned c=colors[i];
        bool active=v[24+i]>.5f;
        block(g,x,49,216,176,6,paper);block(g,x,49,216,5,2,c);
        txt(g,bands[i],x+9,57,51,28,18,ink,true,Justification::centredLeft);
        if(i==0)key("Bass Mono",x+47,60,78,v[41]>.5f,c);
        key(active?"On":"Off",x+129,60,32,active,c);
        key("Solo",x+167,60,44,v[27+i]>.5f,c);
        for(int j=0;j<6;j++)fader(faders[j]+i,x+20+35*j,110,88,names[j]);
        const float amount=std::max(0.f,v[37+i]);
        txt(g,bands[i],373,312+i*38,55,22,14,c,true,Justification::centredLeft);
        txt(g,String(amount,1)+" dB",520,312+i*38,75,22,14,white,false,Justification::centredRight);
        block(g,373,335+i*38,222,5,2,0x35444b);
        if(amount>0)block(g,373,335+i*38,222*std::min(amount/20,1.f),5,2,c);
        auto curve=[&](float f){
            float input=-56.f+55*f,over=input-v[16+i],knee=v[10+i]*6+.01f;
            float bend=std::max(0.f,over+knee*.5f);
            float out=input+(1/v[13+i]-1)*(over>knee*.5f?over:bend*bend/(2*knee))+v[19+i];
            return Point<float>(97+235*f,jlimit(314.f,404.f,314.f+90*(-1-out)/55));
        };
        Path p;p.startNewSubPath(curve(0));
        for(int n=1;n<=235;n++)p.lineTo(curve(n/235.f));
        g.setColour(col(c).withAlpha(active?1.f:.6f));
        if(active){
            g.strokePath(p,PathStrokeType(1.7f));
            auto pt=curve(jlimit(0.f,1.f,(v[34+i]+56.f)/55));
            g.fillEllipse(pt.x-3,pt.y-3,6,6);
        }else{
            float lengths[]={3,4};Path dashed;
            PathStrokeType(1.3f).createDashedStroke(dashed,p,lengths,2);g.fillPath(dashed);
        }
    }
}
}
