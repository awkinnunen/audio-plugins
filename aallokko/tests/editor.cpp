// SPDX-License-Identifier: GPL-2.0-or-later
// Exercise the actual LV2/VST3 panel without connecting an audio device.
#include "Panel.hpp"
#include "VstMakeup.hpp"
#include <cassert>
using namespace aallokko;
struct TestPanel : Panel {
    void gesture(unsigned,bool) override {}
    void writeControl(unsigned p,float value) override {assert(param[p]>=0 && v[p]==value);}
    void check(){
        assert(preset==0 && !strcmp(presets[0].name,"Drum Focus") && n==3);
        for(int i=0;i<N_INPUTS;i++)assert(v[bounds[i].port]==presets[0].values[i]);
        for(int i=0;i<dialCount;i++)assert(knob(knobX[i],knobY(i))==dialPort(i,selected));
        const double x=(freqX(edges[1])+freqX(edges[2]))*.5;
        press(x,dbY(-27));motion(x,290,false);release();
        assert(v[P_B2_THRESHOLD]==-60&&v[P_B2_MAKEUP]==3.3f);
        press(x,gainY(v[P_B2_MAKEUP]));motion(x,100,false);release();
        assert(v[P_B2_MAKEUP]==30&&gainY(30)-dbY(-60)>=32);
        press(x-60,gainY(30));motion(x-60,gainY(-30),false);release();
        assert(v[P_B2_MAKEUP]==-30&&v[P_B2_THRESHOLD]==-60&&n==3);
        press(x,gainY(-30));release();press(x,gainY(-30));release();
        assert(v[P_B2_MAKEUP]==0&&n==3);
        press(knobX[10],knobY(10));motion(knobX[10],490,false);release();
        assert(v[P_TRIM]>1.5f&&v[P_B2_MAKEUP]==0);
        for(int j=0;j<3;j++){
            press(cueStart[j]+20,543);release();assert(v[P_MONITOR_MODE]==j+4);
        }
        load(0);
        VstMakeup map;
        static_assert(map.firstCut==201&&map.guardId==213&&map.count==214);
        assert(map.id(P_GUARD)==213&&map.read(213,v)==1&&v[P_GUARD_ACTIVE]==0);
        float on=1;
        assert(map.decode(213,on,v)==P_GUARD&&on==1);
        press(603,24);release();assert(!v[P_GUARD]&&preset==0);
        load(1);load(0);assert(!v[P_GUARD]);
        press(603,24);release();assert(v[P_GUARD]&&preset==0);
        for(unsigned i=0;i<map.firstCut;i++)assert(map.id(bounds[i].port)==i);
        for(unsigned j=0;j<map.slots;j++){
            const unsigned p=slot(P_B1_MAKEUP,j),magnitude=param[p],sign=map.firstCut+j;
            auto send=[&](unsigned key,float value){
                const unsigned port=map.decode(key,value,v);
                assert(port==p);receive(port,value);
            };
            assert(map.read(sign,v)==0&&map.read(magnitude,v)==v[p]);
            send(magnitude,30);assert(v[p]==30);
            send(sign,1);assert(v[p]==-30&&map.read(magnitude,v)==30);
            send(magnitude,0);send(magnitude,6);assert(v[p]==-6);
            send(sign,0);assert(v[p]==6);
        }
        load(0);
        puts("PASS native independent line travel, Trim, monitor positions and VST3 automation mapping");
        wheel(knobX[8],468,12,false);wheel(knobX[9],468,-7,false);
        assert(v[P_B2_SENSITIVITY]==83 && v[P_B2_LENGTH]==72 && v[P_B1_LENGTH]==35);
        split(1);
        assert(n==4 && selected==3 && v[P_B4_SENSITIVITY]==83 && v[P_B4_LENGTH]==72);
        for(int i:{8,9}){
            press(knobX[i],468);release();press(knobX[i],468);release();
            assert(v[dialPort(i,selected)]==50);
        }
        remove();select(1);assert(v[P_B2_LENGTH]==72);
        load(0);
        for(int i=1;i<=presetCount;i++){
            press(400,24);release();assert(preset==i%presetCount);
        }
        assert(v[P_B2_SENSITIVITY]==71 && v[P_B2_LENGTH]==79);
        for(int i:{6,7}){
            press(cueX(i),434);release();assert(v[P_MONITOR_MODE]==i-4);
        }
        load(0);assert(v[P_MONITOR_MODE]==0);
        puts("PASS native dials, detector controls, split, reset, headphones and presets");
    }
    void render(const char* path){
        auto* image=cairo_image_surface_create(CAIRO_FORMAT_ARGB32,width,height);
        auto* cr=cairo_create(image);
        paint(cr);assert(cairo_status(cr)==CAIRO_STATUS_SUCCESS);
        assert(cairo_surface_write_to_png(image,path)==CAIRO_STATUS_SUCCESS);
        cairo_destroy(cr);cairo_surface_destroy(image);
    }
    void capture(){
        float frame[2*hdCount];
        if(fread(frame,sizeof(frame),1,stdin)==1){
            spectrumFrame(3,frame);
            for(unsigned p:output_ports)assert(fread(&v[p],sizeof(float),1,stdin)==1);
        }
        render("linux.png");
        clearPlot();
        for(unsigned p:output_ports)v[p]=meterDefault(p);
        set(P_B2_EXPAND,1);set(P_B2_RATIO,2);set(P_B2_RANGE,16);
        set(P_B2_SENSITIVITY,68);set(P_B2_LENGTH,35);
        render("expander.png");
        set(P_B2_RATIO,20);set(P_B2_KNEE,3);set(P_B2_THRESHOLD,-36);
        set(P_B2_RANGE,40);render("gate.png");
    }
};
int main(int argc,char**){
    TestPanel panel;panel.check();
    if(argc>1)panel.capture();
}
