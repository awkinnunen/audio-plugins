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
    char text[32];note(text,sizeof text,440);
    assert(!std::strcmp(text,"A4 0 ct"));
    note(text,sizeof text,440*std::exp2((-44.+.03)/12));
    assert(!std::strcmp(text,"C♯1 +3 ct"));
    Scope sc;
    sc.raw[0][0]=-6;sc.raw[1][0]=-9;
    sc.advance(3,1000);
    sc.raw[1][0]=-63;sc.advance(3,1092);
    assert(std::abs(sc.live[1][0]-(-63+54/std::exp(1.)))<.001);
    sc.advance(3,1650);assert(sc.peak[0]==-9);
    sc.advance(3,1900);assert(sc.peak[0]==-15);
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
        click(207,442);assert(a.v[P_B3_SHAPE]==3);
        click(304,442);assert(a.v[P_B3_TARGET]==1);
        click(347,442);assert(a.v[P_B3_TARGET]==2);
        a.single(P_SPECTRUM,3);
        float bins[2*hdCount];
        std::fill_n(bins,hdCount,-30.f);std::fill_n(bins+hdCount,hdCount,-24.f);
        a.detailFrame(3,bins);a.paint(cr);
        assert(a.scope.count==hdCount&&a.scope.peak[0]==-24.f);
        a.single(P_SPECTRUM,0);assert(a.scope.count==FFT_BANDS);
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
