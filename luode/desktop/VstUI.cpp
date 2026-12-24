// SPDX-License-Identifier: GPL-2.0-or-later
#include "DistrhoUI.hpp"
#include "Panel.hpp"

START_NAMESPACE_DISTRHO
unsigned luodePoll(void*,float*,bool,float*);
class NativeUI final : public UI, private luode::Panel {
    void* meterSource=nullptr;
    double nextPoll=0;
    void writeControl(unsigned p,float value) override { setParameterValue(luode::param[p],value); }
    void gesture(unsigned p,bool begin) override { editParameter(luode::param[p],begin); }
    void parameterChanged(uint32_t i,float value) override {
        if(i<N_INPUTS) receive(bounds[i].port,value);
    }
    void sampleRateChanged(double r) override { rate=r;dirty=true; }
    void onCairoDisplay(const DGL_NAMESPACE::CairoGraphicsContext& ctx) override {
        layout(getWidth(),getHeight(),getScaleFactor());
        paint(ctx.handle);
    }
    void uiIdle() override {
        double now=luode::ms();
        if(meterSource && now>=nextPoll) {
            nextPoll=now+15;
            float frame[N_METERS];
            bool ask=now>=nextRequest;
            float bins[2*luode::hdCount];
            auto mode=luodePoll(meterSource,frame,ask,bins);
            if(mode)detailFrame(mode,bins);
            if(ask)nextRequest=now+650;
            for(unsigned i=0;i<N_METERS;++i)receive(output_ports[i],frame[i]);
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
        setGeometryConstraints(luode::width,luode::height,false);
    }
    ~NativeUI() override { release(); }
};
UI* createUI() {return new NativeUI();}
END_NAMESPACE_DISTRHO
