// SPDX-License-Identifier: GPL-2.0-or-later
// Exercise the actual LV2/VST3 panel without connecting an audio device.
#include "Panel.hpp"
#include <cassert>
using namespace aallokko;
struct TestPanel : Panel {
    void gesture(unsigned,bool) override {}
    void writeControl(unsigned p,float value) override {assert(param[p]>=0 && v[p]==value);}
    void check(){
        assert(preset==0 && !strcmp(presets[0].name,"Drum Focus") && n==3);
        for(int i=0;i<N_INPUTS;i++)assert(v[bounds[i].port]==presets[0].values[i]);
        for(int i=0;i<dialCount;i++)assert(knob(knobX[i],468)==dialPort(i,selected));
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
