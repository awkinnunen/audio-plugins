// SPDX-License-Identifier: GPL-3.0-only
#include "Panel.hpp"
#include <lv2/ui/ui.h>
#include <cstring>
namespace juce::detail { bool dispatchNextMessageOnSystemQueue(bool); }
namespace {
using namespace panel;
struct Window {
    juce::ScopedJuceInitialiser_GUI gui;
    Face face{true};
    Window(void* parent,LV2UI_Write_Function write,LV2UI_Controller host){
        face.write=[=](int port,float x){ if(write)write(host,(uint32_t)port,sizeof x,0,&x); };
        face.setSize(juce::roundToInt(width*zoom),juce::roundToInt(height*zoom));
        face.addToDesktop(0,parent);
        face.setVisible(true);
    }
};
LV2UI_Handle openUI(const LV2UI_Descriptor*,const char*,const char*,LV2UI_Write_Function send,
                    LV2UI_Controller controller,LV2UI_Widget* widget,const LV2_Feature*const* features){
    void* parent=nullptr;
    LV2UI_Resize* resize=nullptr;
    for(unsigned n=0; features&&features[n]; n++){
        if(!std::strcmp(features[n]->URI,LV2_UI__parent))parent=features[n]->data;
        if(!std::strcmp(features[n]->URI,LV2_UI__resize))resize=(LV2UI_Resize*)features[n]->data;
    }
    if(!parent||!widget)return nullptr;
    auto* w=new Window(parent,send,controller);
    *widget=w->face.getWindowHandle();
    if(resize&&resize->ui_resize)resize->ui_resize(resize->handle,w->face.getWidth(),w->face.getHeight());
    return w;
}
void closeUI(LV2UI_Handle ui){delete static_cast<Window*>(ui);}
int idle(LV2UI_Handle){
    for(int n=0;n<128 && juce::detail::dispatchNextMessageOnSystemQueue(true);++n){}
    return 0;
}
int resizeUI(LV2UI_Feature_Handle handle,int w,int h){
    if(w<1||h<1||w>8192||h>8192)return 1;
    static_cast<Window*>(handle)->face.setSize(w,h);return 0;
}
void receive(LV2UI_Handle handle,uint32_t k,uint32_t size,uint32_t fmt,const void* ptr){
    if(k>=slots||size!=sizeof(float)||!ptr||fmt)return;
    auto& face=static_cast<Window*>(handle)->face;
    float x;std::memcpy(&x,ptr,sizeof x);
    if(std::isfinite(x)&&x!=face.v[k]){face.v[k]=x;face.repaint();}
}
const void* extensions(const char* uri){
    static const LV2UI_Idle_Interface loop{idle};
    static const LV2UI_Resize resize{nullptr,resizeUI};
    if(!std::strcmp(uri,LV2_UI__idleInterface))return &loop;
    if(!std::strcmp(uri,LV2_UI__resize))return &resize;
    return nullptr;
}
}
LV2_SYMBOL_EXPORT const LV2UI_Descriptor* lv2ui_descriptor(uint32_t index){
    static const char* names[]={"deusva","shimmer","zam","octo","octost"};
    static const std::string uri=std::string("https://awkinnunen.github.io/audio-plugins/ui/")+names[panel::current];
    static const LV2UI_Descriptor ui{uri.c_str(),openUI,closeUI,receive,extensions};
    return index?nullptr:&ui;
}
