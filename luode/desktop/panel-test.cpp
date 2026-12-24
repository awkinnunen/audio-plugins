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
        assert(a.count==(preset?6:5));
        auto click=[&](double x,double y) {
            a.press(x,y);a.release();a.paint(cr);
        };
        while(a.count<BAND_COUNT) {
            int old=a.count;
            click(765,380);assert(a.count==old+1 && a.band==a.count);
            assert(a.v[offsets[a.band]+3]==0 && a.v[offsets[a.band]+6]==0);
        }
        click(765,380);assert(a.count==BAND_COUNT);
        a.press(600,411);a.motion(165,411,false);a.release();a.paint(cr);
        assert(a.first==0);
        a.wheel(230,381,-1,false);a.paint(cr);assert(a.first==1);
        for(int band=0;band<nodes;++band){
            if(!cut(band)){a.scrollTo(band-1);a.paint(cr);}
            click(band==0?70:band==last?910:193+120*(band-1-a.first),378);
            assert(a.band==band);
            auto pos=xf(a.v[freq(band)]), db=a.nodeY(band);
            a.press(pos,db);a.motion(pos+7,db-10,false);a.release();
            a.wheel(pos+7,db-10,1,false);a.paint(cr);
            if(!cut(band)) {
                a.single(offsets[band]+6,1);
                const int speed=ports(band).speed;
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
        click(817,380);assert(a.count==12 && a.band==last);
        a.scrollTo(0);a.paint(cr);click(310,381);assert(a.band==2);
        click(54,443);assert(!a.v[P_B2_ON]&&a.count==12);
        click(817,380);assert(a.count==11&&a.band==3);
        assert(a.v[P_B2_POSITION]==0&&a.v[P_B12_POSITION]==11);
        click(765,380);assert(a.count==12&&a.band==2&&a.first==7);
        assert(a.v[P_B2_GAIN]==0 && a.v[P_B2_DYN]==0);
        Probe restored;
        for(int i=N_INPUTS-1;i>=0;--i) {
            int p=bounds[i].port;restored.receive(p,a.v[p]);
        }
        assert(restored.count==12 && restored.order[11]==2);
        assert(std::equal(a.order,a.order+12,restored.order));
        for(int n=11;n>=1;--n){click(817,380);assert(a.count==n);}
        click(817,380);assert(a.count==1);
        click(395,88);click(395,88);assert(a.count==2);
        a.press(940,30);a.release();assert(!a.v[P_ENABLED]);
        a.press(940,30);a.release();assert(a.v[P_ENABLED]);
        for(int n:a.active)assert(!n);
        assert(!cairo_status(cr));
    }
    cairo_destroy(cr);cairo_surface_destroy(surface);
    std::printf("PASS %d control mappings, all presets, bands, Speed gestures, bypass, Auto/Manual and scaling\n",N_INPUTS);
}
