// SPDX-License-Identifier: GPL-2.0-or-later
#include "Panel.hpp"
#include "ui.h"
#include "atom.h"
#include <X11/Xlib.h>
#include <cairo-xlib.h>
#include <new>

namespace {
using namespace aallokko;
struct Query {
    LV2_Atom_Object object;
    LV2_Atom_Property_Body key;
    uint32_t value,pad;
};
static_assert(sizeof(Query)==40);
struct Editor final : Panel {
    using Panel::receive;
    Display* display=nullptr;
    Window window=0,parent=0;
    cairo_surface_t* surface=nullptr;
    LV2UI_Write_Function send=nullptr;
    LV2UI_Controller host=nullptr;
    const LV2UI_Touch* touch=nullptr;
    double displayScale=1;
    Query query{};
    uint32_t eventId=0,setId=0,valueId=0,vectorId=0,floatId=0;
    void writeControl(unsigned p,float value) override { send(host,p,sizeof value,0,&value); }
    void gesture(unsigned p,bool begin) override {
        if(touch)touch->touch(touch->handle,p,begin);
    }
    void configure(const LV2_URID_Map* map,const void* options) {
        if(!map||!map->map)return;
        auto id=[map](const char* uri) {return map->map(map->handle,uri);};
        query.object.atom={sizeof(Query)-sizeof(LV2_Atom),id(LV2_ATOM__Object)};
        query.object.body={0,id("http://lv2plug.in/ns/ext/patch#Get")};
        query.key={id("http://lv2plug.in/ns/ext/patch#property"),0,{4,id(LV2_ATOM__URID)}};
        query.value=id(AALLOKKO_URI "#spectrumFrame");
        setId=id("http://lv2plug.in/ns/ext/patch#Set");
        valueId=id("http://lv2plug.in/ns/ext/patch#value");
        vectorId=id(LV2_ATOM__Vector);floatId=id(LV2_ATOM__Float);
        eventId=id(LV2_ATOM__eventTransfer);
        struct Option {uint32_t context,subject,key,size,type;const void* value;};
        const auto sr=id("http://lv2plug.in/ns/ext/parameters#sampleRate");
        const auto scaleKey=id(LV2_UI__scaleFactor);
        for(auto* o=static_cast<const Option*>(options);o&&o->key;++o) {
            if(!o->value)continue;
            if(o->key==scaleKey&&o->size==sizeof(float)&&o->type==floatId) {
                float value;std::memcpy(&value,o->value,sizeof value);
                if(std::isfinite(value)&&value>=1)displayScale=value;
            }
            if(o->key!=sr)continue;
            if(o->size==sizeof(float)&&o->type==id(LV2_ATOM__Float)) {
                float value;std::memcpy(&value,o->value,sizeof value);
                if(value>=44100&&value<=96000)rate=value;
            } else if(o->size==sizeof(double)&&o->type==id(LV2_ATOM__Double)) {
                double value;std::memcpy(&value,o->value,sizeof value);
                if(value>=44100&&value<=96000)rate=value;
            }
        }
    }
    void notify(const void *data,uint32_t size) {
        // Hosts deliver a single Atom object, without the sequence/event header.
        struct Packet {
            Query header;
            LV2_Atom_Property_Body key;
            LV2_Atom_Vector_Body vector;
            float version,mode,bins[2*hdCount];
        } packet;
        static_assert(sizeof(Packet)==72+2*hdCount*4);
        if(size<sizeof(packet))return;
        std::memcpy(&packet,data,size);
        auto& q=packet.header;
        if(q.object.atom.size!=size-sizeof(LV2_Atom)||q.object.atom.type!=query.object.atom.type||
           q.object.body.otype!=setId||q.key.key!=query.key.key||q.key.value.type!=query.key.value.type||
           q.key.value.size!=4||q.value!=query.value||packet.key.key!=valueId||
           packet.key.value.type!=vectorId||packet.key.value.size!=sizeof(packet.vector)+sizeof(packet.bins)+8||
           packet.vector.child_size!=4||packet.vector.child_type!=floatId||
           packet.version!=1||packet.mode!=v[P_SPECTRUM])return;
        spectrumFrame(int(packet.mode),packet.bins);
    }
    int w=width,h=height;
    void resize(int a,int b) {
        if(a<=0||b<=0||(w==a&&h==b))return;
        w=a;h=b;layout(a,b,displayScale);
        cairo_xlib_surface_set_size(surface,w,h);
    }
    void idle() {
        for(int i=0;i<256&&XPending(display);++i) {
            XEvent e;XNextEvent(display,&e);
            if(e.type==ConfigureNotify) {
                int a=e.xconfigure.width,b=e.xconfigure.height;
                if(e.xconfigure.window==parent&&a>1&&b>1&&(a!=w||b!=h))
                    XResizeWindow(display,window,a,b);
                if(e.xconfigure.window==window)resize(a,b);
            } else if(e.type==Expose||e.type==MapNotify){dirty=true;nextRequest=0;}
            else if(e.type==ButtonPress){
                auto& q=e.xbutton;
                if(q.button==1)press(x(q.x),y(q.y));
                if(q.button==4||q.button==5)wheel(x(q.x),y(q.y),q.button==4?1:-1,q.state&ShiftMask);
            } else if(e.type==ButtonRelease&&e.xbutton.button==1)release();
            else if(e.type==MotionNotify)motion(x(e.xmotion.x),y(e.xmotion.y),e.xmotion.state&ShiftMask);
            else if(e.type==LeaveNotify&&drag<0)motion(-1,-1,false);
        }
        const double now=ms();
        if(now>=nextRequest) {
            nextRequest=now+650;
            XWindowAttributes attr{};
            visible=XGetWindowAttributes(display,window,&attr)&&attr.map_state==IsViewable;
            if(visible&&eventId&&v[P_ENABLED])
                send(host,P_DISPLAY_REQUEST,sizeof query,eventId,&query);
        }
        if(visible&&due(now)) {
            cairo_t* c=cairo_create(surface);
            cairo_push_group(c);paint(c);cairo_pop_group_to_source(c);cairo_paint(c);
            cairo_destroy(c);cairo_surface_flush(surface);XFlush(display);
        }
    }
    bool visible=true;
    ~Editor() override {
        release();
        if(surface)cairo_surface_destroy(surface);
        if(window)XDestroyWindow(display,window);
        if(display)XCloseDisplay(display);
    }
};

LV2UI_Handle create(const LV2UI_Descriptor*,const char* uri,const char*,LV2UI_Write_Function write,
                    LV2UI_Controller host,LV2UI_Widget* widget,const LV2_Feature*const* features) {
    if(!uri||std::strcmp(uri,AALLOKKO_URI)||!write||!widget)return nullptr;
    auto* e=new(std::nothrow) Editor;
    if(!e)return nullptr;
    e->send=write; e->host=host;
    const LV2UI_Resize* resizer=nullptr;
    const LV2_URID_Map* map=nullptr;const void* opts=nullptr;
    for(auto p=features;p&&*p;++p) {
        const auto* f=*p;
        if(!std::strcmp(f->URI,LV2_UI__parent))e->parent=reinterpret_cast<uintptr_t>(f->data);
        if(!std::strcmp(f->URI,LV2_UI__touch))e->touch=static_cast<const LV2UI_Touch*>(f->data);
        if(!std::strcmp(f->URI,LV2_UI__resize))resizer=static_cast<const LV2UI_Resize*>(f->data);
        if(!std::strcmp(f->URI,LV2_URID__map))map=static_cast<const LV2_URID_Map*>(f->data);
        if(!std::strcmp(f->URI,"http://lv2plug.in/ns/ext/options#options"))opts=f->data;
    }
    e->configure(map,opts);
    XWindowAttributes attr{};
    if(!e->parent||!(e->display=XOpenDisplay(nullptr))||!XGetWindowAttributes(e->display,e->parent,&attr)){
        delete e;return nullptr;
    }
    XSelectInput(e->display,e->parent,StructureNotifyMask);
    e->window=XCreateSimpleWindow(e->display,e->parent,0,0,width,height,0,0,0);
    XSelectInput(e->display,e->window,StructureNotifyMask|ExposureMask|ButtonPressMask|ButtonReleaseMask|PointerMotionMask|LeaveWindowMask);
    e->surface=cairo_xlib_surface_create(e->display,e->window,attr.visual,width,height);
    if(cairo_surface_status(e->surface)){delete e;return nullptr;}
    *widget=reinterpret_cast<LV2UI_Widget>(e->window);
    if(resizer)resizer->ui_resize(resizer->handle,width,height);
    XMapWindow(e->display,e->window);XFlush(e->display);
    return e;
}
void event(LV2UI_Handle handle,uint32_t port,uint32_t size,uint32_t format,const void* data) {
    auto* editor=static_cast<Editor*>(handle);
    if(!data)return;
    if(format&&format==editor->eventId&&port==P_DISPLAY_NOTIFY) {
        editor->notify(data,size);return;
    }
    if(format||size!=sizeof(float))return;
    float value;std::memcpy(&value,data,sizeof value);
    static_cast<Editor*>(handle)->receive(port,value);
}
int idle(LV2UI_Handle h){static_cast<Editor*>(h)->idle();return 0;}
int resize(LV2UI_Feature_Handle h,int w,int b) {
    auto* e=static_cast<Editor*>(h);
    if(!e||w<1||b<1)return 1;
    XResizeWindow(e->display,e->window,w,b);return 0;
}
const void* extension(const char* name) {
    static const LV2UI_Idle_Interface loop={idle};
    static const LV2UI_Resize res={nullptr,resize};
    if(!std::strcmp(name,LV2_UI__idleInterface))return &loop;
    if(!std::strcmp(name,LV2_UI__resize))return &res;
    return nullptr;
}
void cleanup(LV2UI_Handle h){delete static_cast<Editor*>(h);}
}
LV2_SYMBOL_EXPORT const LV2UI_Descriptor* lv2ui_descriptor(uint32_t i) {
    static const LV2UI_Descriptor ui={AALLOKKO_URI "#editor",create,cleanup,event,extension};
    return i?nullptr:&ui;
}
