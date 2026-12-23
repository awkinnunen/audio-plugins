// SPDX-License-Identifier: GPL-2.0-or-later
#include "Panel.hpp"
#include <cassert>
using namespace luode;
struct Probe : Panel {
    int active[N_PORTS]={};
    void gesture(unsigned p,bool begin) override {
        assert(p<N_PORTS && param[p]>=0 && active[p]==int(!begin));
        active[p]=int(begin);
    }
    void writeControl(unsigned p,float value) override {
        assert(active[p]&&std::isfinite(value));
        auto& s=bounds[param[p]];assert(value>=s.lo&&value<=s.hi);
    }
};
int main(){
    Probe a;
    for(int i=0;i<N_INPUTS;++i) {
        auto& s=bounds[i];assert(param[s.port]==i);
        assert(std::abs(a.scaled(s.port,a.norm(s.port,s.initial))-s.initial)<.005);
    }
    auto* surface=cairo_image_surface_create(CAIRO_FORMAT_ARGB32,1470,903);
    auto* cr=cairo_create(surface);
    for(double rate:{44100.,48000.,96000.})for(int preset=0;preset<4;++preset){
        a.rate=rate;a.setPreset(preset);a.layout(1470,903);a.paint(cr);
        for(int band=0;band<8;++band){
            a.press(70+118*band,378);a.release();a.paint(cr);assert(a.band==band);
            auto pos=xf(a.v[freq(band)]), db=a.nodeY(band);
            a.press(pos,db);a.motion(pos+7,db-10,false);a.release();
            a.wheel(pos+7,db-10,1,false);a.paint(cr);
            if(!cut(band)) {
                a.single(offsets[band]+6,1);
                const int speed=P_B1_SPEED+band-1;
                for(int state:{0,1}) {
                    a.single(mode(band),state);a.paint(cr);
                    bool found=false;
                    for(int i=0;i<a.nzones;i++)found|=a.zones[i].port==speed;
                    assert(found==bool(state));
                }
                a.press(550,507);a.motion(550,452,false);a.release();
                assert(a.v[speed]>85 && a.v[speed]<86);
                a.single(mode(band),0);a.paint(cr);
                a.single(mode(band),1);a.paint(cr);
                assert(a.v[speed]>85 && a.v[speed]<86);
                a.single(speed,50);
            }
        }
        a.press(940,30);a.release();assert(!a.v[P_ENABLED]);
        a.press(940,30);a.release();assert(a.v[P_ENABLED]);
        for(int n:a.active)assert(!n);
        assert(!cairo_status(cr));
    }
    cairo_destroy(cr);cairo_surface_destroy(surface);
    std::printf("PASS %d control mappings, all presets, bands, Speed gestures, bypass, Auto/Manual and scaling\n",N_INPUTS);
}
