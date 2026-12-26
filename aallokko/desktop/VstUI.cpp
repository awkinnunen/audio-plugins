// SPDX-License-Identifier: GPL-2.0-or-later
#include "DistrhoUI.hpp"
#include "Panel.hpp"
#include "VstMakeup.hpp"

START_NAMESPACE_DISTRHO
unsigned aallokkoPoll(void*,float*,bool,float*);
class NativeUI final : public UI, private aallokko::Panel {
    void* meterSource=nullptr;
    double nextPoll=0;
    aallokko::VstMakeup makeup;
    void writeControl(unsigned p,float value) override {
        const int slot=makeup.index(p);
        if(slot>=0){
            if(makeup.cut[slot]!=(value<0)){
                makeup.cut[slot]=value<0;
                editParameter(makeup.firstCut+slot,true);
                setParameterValue(makeup.firstCut+slot,makeup.cut[slot]?1.f:0.f);
                editParameter(makeup.firstCut+slot,false);
            }
            value=std::abs(value);
        }
        setParameterValue(makeup.id(p),value);
    }
    void gesture(unsigned p,bool begin) override { editParameter(makeup.id(p),begin); }
    void parameterChanged(uint32_t i,float value) override {
        if(i>=makeup.count||!std::isfinite(value))return;
        const auto p=makeup.decode(i,value,v);
        receive(p,value);
    }
    void sampleRateChanged(double r) override { rate=r;dirty=true; }
    void onCairoDisplay(const DGL_NAMESPACE::CairoGraphicsContext& ctx) override {
        layout(getWidth(),getHeight(),getScaleFactor());
        paint(ctx.handle);
    }
    void uiIdle() override {
        double now=aallokko::ms();
        if(meterSource && now>=nextPoll) {
            nextPoll=now+15;
            float frame[N_METERS];
            bool ask=now>=nextRequest;
            float bins[2*aallokko::hdCount];
            auto mode=aallokkoPoll(meterSource,frame,ask,bins);
            if(mode)spectrumFrame(mode,bins);
            if(ask)nextRequest=now+650;
            for(unsigned i=0;i<N_METERS;++i)receive(aallokko::output_ports[i],frame[i]);
        }
        if(due(now))repaint();
    }
    bool onMouse(const MouseEvent& e) override {
        if(e.button!=1)return false;
        if(e.press)press(x(e.pos.getX()),y(e.pos.getY()));
        else release();
        repaint();return true;
    }
    bool onMotion(const MotionEvent& e) override {
        motion(x(e.pos.getX()),y(e.pos.getY()),e.mod&kModifierShift);
        return true;
    }
    bool onScroll(const ScrollEvent& e) override {
        wheel(x(e.pos.getX()),y(e.pos.getY()),e.delta.getY(),e.mod&kModifierShift);
        return true;
    }
public:
    NativeUI() {
        rate=getSampleRate();
        meterSource=getPluginInstancePointer();
        setGeometryConstraints(aallokko::width,aallokko::height,false);
    }
    ~NativeUI() override { release(); }
};
UI* createUI() {return new NativeUI();}
END_NAMESPACE_DISTRHO
