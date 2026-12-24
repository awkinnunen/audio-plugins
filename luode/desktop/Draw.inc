// SPDX-License-Identifier: GPL-2.0-or-later
// Included by Panel. All geometry is in logical editor coordinates.
void color(int c,double alpha=1) {
    cairo_set_source_rgba(cr,((c>>16)&255)/255.,((c>>8)&255)/255.,(c&255)/255.,alpha);
}
void box(double x,double y,double w,double h,int c,double r=6,int outline=0) {
    cairo_new_sub_path(cr);
    cairo_arc(cr,x+w-r,y+r,r,-TAU/4,0);cairo_arc(cr,x+w-r,y+h-r,r,0,TAU/4);
    cairo_arc(cr,x+r,y+h-r,r,TAU/4,TAU/2);cairo_arc(cr,x+r,y+r,r,TAU/2,.75*TAU);
    cairo_close_path(cr);color(c);cairo_fill_preserve(cr);
    if(outline){color(outline);cairo_set_line_width(cr,1);cairo_stroke(cr);}
    else cairo_new_path(cr);
}
void label(const char* txt,double x,double y,int c=ink,double size=12,bool bold=false,double align=.5) {
    cairo_select_font_face(cr,"DejaVu Sans",CAIRO_FONT_SLANT_NORMAL,bold?CAIRO_FONT_WEIGHT_BOLD:CAIRO_FONT_WEIGHT_NORMAL);
    cairo_set_font_size(cr,size);
    cairo_text_extents_t ext; cairo_text_extents(cr,txt,&ext);
    color(c);cairo_move_to(cr,x-ext.x_advance*align,y+size*.35);
    cairo_show_text(cr,txt);cairo_new_path(cr);
}
void line(double a,double b,double x,double y,int c,double w=1,double alpha=1) {
    color(c,alpha);cairo_set_line_width(cr,w);
    cairo_move_to(cr,a,b);cairo_line_to(cr,x,y);cairo_stroke(cr);
}
void flushLine(int c,double w,double alpha=1,double dash=0) {
    color(c,alpha);cairo_set_line_width(cr,w);
    if(dash)cairo_set_dash(cr,&dash,1,0);
    cairo_stroke(cr);cairo_set_dash(cr,nullptr,0,0);
}
void mark() {
    box(22,12,35,35,0x0b0d11,8);
    cairo_save(cr);cairo_translate(cr,22,12);cairo_scale(cr,.35,.35);
    auto* g=cairo_pattern_create_linear(0,0,100,0);
    cairo_pattern_add_color_stop_rgb(g,0,.47,1.,.86);
    cairo_pattern_add_color_stop_rgb(g,.35,.27,.87,.74);
    cairo_pattern_add_color_stop_rgb(g,.7,.5,.61,1.);
    cairo_pattern_add_color_stop_rgb(g,1,.86,.63,.97);
    cairo_set_source(cr,g);cairo_set_operator(cr,CAIRO_OPERATOR_SCREEN);
    cairo_set_line_width(cr,7);cairo_set_line_cap(cr,CAIRO_LINE_CAP_ROUND);
#include "Mark.inc"
    cairo_pattern_destroy(g);cairo_restore(cr);
}
static double response(const Biquad& f,double c,double s) {
    const double x=(f.b0+f.b2)*c+f.b1, y=(f.b0-f.b2)*s;
    const double u=(1+f.a2)*c+f.a1,w=(1-f.a2)*s;
    return 10*std::log10(std::max(1e-14,(x*x+y*y)/(u*u+w*w)));
}
void curves() {
    // Use the DSP's exact coefficient functions at the current project rate.
    Biquad co[nodes][3],extreme[nodes];
    bool split=false, dynamic=false;
    for(int k=0;k<nodes;++k) {
        const int base=offsets[k];
        if(!v[base])continue;
        if(v[target(k)])split=true;
        const double f=limit(v[freq(k)]/rate,cut(k)?1e-5:.0002,.47);
        if(k==0)co[k][0]=highpass(f,v[wide(k)]);
        else if(k==last)lowpass(f,v[wide(k)],rate,co[k]);
        else {
            const float* t=v+base;
            const double delta=t[6]&&v[P_ENABLED]?v[ports(k).delta]:0;
            co[k][0]=tone(int(t[1]),f,t[4],limit(t[3]+delta,-18,18));
            if(t[6]) {
                dynamic=true;
                extreme[k]=tone(int(t[1]),f,t[4],limit(t[3]+(t[6]==1?-1:1)*t[8],-18,18));
            }
        }
    }
    constexpr int steps=470;
    double path[4][steps+1];
    for(int n=0;n<=steps;++n) {
        const double a=TAU*20*std::pow(1000.,n/double(steps))/rate;
        const double c=std::cos(a),s=std::sin(a);
        double value[4]={};
        for(int k=0;k<nodes;++k)if(v[offsets[k]]) {
            double q=response(co[k][0],c,s);
            if(k==last)q+=response(co[k][1],c,s)+response(co[k][2],c,s);
            const double other=(!cut(k)&&v[offsets[k]+6])?response(extreme[k],c,s):q;
            int dest=int(v[target(k)]);
            if(dest!=2){value[0]+=q;value[2]+=other;}
            if(dest!=1){value[1]+=q;value[3]+=other;}
        }
        for(int j=0;j<4;++j)path[j][n]=gy(value[j]);
    }
    for(int j: {2,3,0,1}) {
        if((j>=2&&!dynamic)||((j&1)&&!split))continue;
        cairo_move_to(cr,left,path[j][0]);
        for(int n=1;n<=steps;++n)cairo_line_to(cr,left+(right-left)*n/double(steps),path[j][n]);
        flushLine(j&1?side:mid,j>=2?1.3:2.2,(v[P_ENABLED]?1.:.28)*(j>=2?.56:1),j>=2?4:j==1?7:0);
    }
}
void spectrumLine(bool output,int mode) {
    const int c=output?0xff956b:0x9cbcff;
    auto point=[&](int i){return top+(bottom-top)*limit(-v[spectrumPort(i,output&&mode==3)]/96.,0,1);};
    cairo_move_to(cr,left,point(0));
    for(int i=1;i<FFT_BANDS;++i)cairo_line_to(cr,xf(centers[i]),point(i));
    cairo_save(cr);cairo_line_to(cr,right,bottom);cairo_line_to(cr,left,bottom);cairo_close_path(cr);
    auto *fill=cairo_pattern_create_linear(0,top,0,bottom);
    for(double a:{0.,1.})cairo_pattern_add_color_stop_rgba(fill,a,((c>>16)&255)/255.,((c>>8)&255)/255.,(c&255)/255.,a?.035:.45);
    cairo_set_source(cr,fill);cairo_fill(cr);cairo_pattern_destroy(fill);cairo_restore(cr);
    cairo_move_to(cr,left,point(0));
    for(int i=1;i<FFT_BANDS;++i)cairo_line_to(cr,xf(centers[i]),point(i));
    flushLine(c,1.8,1,output?0:4);
}
void graph() {
    box(22,59,936,292,0x101822,10,0x303f51);
    char str[100]; const int mode=v[P_ENABLED]?int(v[P_SPECTRUM]):0;
    for(int db=-18;db<=18;db+=6){
        line(left,gy(db),right,gy(db),db?0x233141:0x536575,db?1:1.4);
        std::snprintf(str,sizeof str,db?"%+d":"%d",db);
        label(str,55,gy(db),db?muted:ink,11,false,1);
    }
    for(int i=0;i<5;++i){
        std::snprintf(str,sizeof str,"%d",-24*i);
        label(str,right+10,top+(bottom-top)*i*.25,muted,11,false,0);
    }
    for(int d:{10,100,1000,10000})for(int n=1;n<=9;++n) {
        int f=d*n;if(f<20||f>20000)continue;
        bool tick=n==1||n==2||n==5;
        double q=xf(f);
        line(q,top,q,bottom,tick?0x263646:0x1b2735);
        if(!tick)continue;
        if(f>=1000)std::snprintf(str,sizeof str,"%dk",f/1000);else std::snprintf(str,sizeof str,"%d",f);
        label(str,q,334,muted,11);
    }
    label("dB",39,334,muted,10);label("dBFS",938,334,muted,10);
    cairo_save(cr);cairo_rectangle(cr,left,top,right-left,bottom-top);cairo_clip(cr);
    if(mode&1)spectrumLine(false,mode);
    if(mode&2)spectrumLine(true,mode);
    curves();
    if(hover>=left)line(hover,top,hover,bottom,ink,1,.22);
    cairo_restore(cr);
    for(int n=0;n<nodes;++n){
        int k=(band+n+1)%nodes; if(!shown(k))continue; const bool active=v[offsets[k]],sel=k==band;
        const double x=xf(v[freq(k)]),y=nodeY(k);
        const int c=colors[k],r=sel?12:9;
        cairo_arc(cr,x,y,r+3,0,TAU);color(0x080f19,.96);cairo_fill(cr);
        cairo_arc(cr,x,y,r,0,TAU); color(sel&&active?c:0x192534);cairo_fill_preserve(cr);
        flushLine(c,sel?2:1.5,active?1:.6,active?0:3);
        if(cut(k)){str[0]=k?'H':'L';str[1]=0;}
        else std::snprintf(str,sizeof str,"%d",k);
        label(str,x,y,sel&&active?dark:active||sel?c:muted,k>=10?(sel?10:8):(sel?12:10),true);
        if(!k&&v[P_HP_FREQ]<20)label("‹",x-18,y,colors[0],14,true);
    }
    if(mode){
        if(mode&1)label("●  In",103,87,0x9cbcff,12,true);
        if(mode&2)label("●  Out",161,87,0xff956b,12,true);
    }
    if(hover>=left) {
        int i=0;
        for(int j=1;j<FFT_BANDS;++j)if(std::abs(xf(centers[j])-hover)<std::abs(xf(centers[i])-hover))i=j;
        double in=v[spectrumPort(i,false)],out=v[spectrumPort(i,true)];
        if(mode==3)std::snprintf(str,sizeof str,"%.0f Hz     In %.1f     Out %.1f     Δ %+.1f dB",centers[i],in,out,out-in);
        else if(mode)std::snprintf(str,sizeof str,"%.0f Hz     %s %.1f dBFS",centers[i],mode==1?"In":"Out",in);
        else std::snprintf(str,sizeof str,"%.1f Hz",hz(hover));
        double w=mode==3?342:mode?214:110;
        double x=limit(hover-w*.5,left+4,right-w-4);
        box(x,top+3,w,24,0x223245,5,0x45596b);label(str,x+w/2,top+15,ink,11,true);
    }
}
static void format(char* buf,size_t size,int p,double v) {
    auto u=controls[param[p]].unit;
    if(!std::strcmp(u,"Hz")) {
        if(v>=1000)std::snprintf(buf,size,"%.2f kHz",v/1000);
        else std::snprintf(buf,size,v<100?"%.1f Hz":"%.0f Hz",v);
    } else if(!std::strcmp(u,"dB"))std::snprintf(buf,size,"%.1f dB",v);
    else if(!std::strcmp(u,"ms"))std::snprintf(buf,size,v<10?"%.1f ms":"%.0f ms",v);
    else if(!std::strcmp(u,"%"))std::snprintf(buf,size,"%.0f %%",v);
    else if(std::strstr(controls[param[p]].symbol,"_ratio"))std::snprintf(buf,size,"%.1f:1",v);
    else std::snprintf(buf,size,"%.3f",v);
}
void dial(int p,double x,const char* name,int c) {
    constexpr double cy=507, a=TAU*.37, b=TAU*1.13;
    label(name,x,471,muted,11.5);
    const double t=a+(b-a)*norm(p,v[p]);
    cairo_set_line_cap(cr,CAIRO_LINE_CAP_ROUND);
    cairo_arc(cr,x,cy,23,a,b);flushLine(0x415368,3.8);
    const double base=bounds[param[p]].lo==-18?(a+b)*.5:a;
    cairo_arc(cr,x,cy,23,std::min(base,t),std::max(base,t));
    flushLine(c,3.8);
    auto* fill=cairo_pattern_create_linear(x-10,cy-24,x+12,cy+18);
    cairo_pattern_add_color_stop_rgb(fill,0,.33,.41,.5);
    cairo_pattern_add_color_stop_rgb(fill,1,.08,.115,.16);
    cairo_set_source(cr,fill);cairo_arc(cr,x,cy,19.5,0,TAU);cairo_fill(cr);cairo_pattern_destroy(fill);
    line(x+8*std::cos(t),cy+8*std::sin(t),x+16*std::cos(t),cy+16*std::sin(t),ink,2.6);
    char str[32];format(str,sizeof str,p,v[p]);label(str,x,545,drag==p?c:ink,12,true);
    zone(x-41,458,82,102,p,knob);
}
void strip(int p,double x,double y,double w,int c) {
    const auto& ctrl=controls[param[p]];
    box(x,y,w,28,0x0d1520,6,0x2a394b);
    double units=0,part[4];const char* texts[4];
    const char* spectra[]={"Off","In","Out","In+Out"};
    for(int i=0;i<ctrl.count;++i){
        texts[i]=p==P_SPECTRUM?spectra[i]:ctrl.items[i];
        units+=(part[i]=std::strlen(texts[i])+2.4);
    }
    for(int i=0;i<ctrl.count;++i) {
        double dw=w*part[i]/units; bool chosen=int(v[p])==i;
        if(chosen)box(x+3,y+3,dw-6,22,c,4);
        label(texts[i],x+dw/2,y+14,chosen?dark:muted,11,true);
        zone(x,y,dw,28,p,i);x+=dw;
    }
}
void lower() {
    char str[64];
    auto card=[&](int k,int x,int w) {
        int p=offsets[k],c=colors[k];
        bool on=v[p];
        box(x,359,w,45,k==band?0x22303d:0x151f2c,6,k==band?c:0x324154);
        std::snprintf(str,sizeof str,cut(k)?(k?"High cut":"Low cut"):"Band %d",k);
        label(str,x+9,373,on||k==band?c:muted,11.6,true,0);
        int route=int(v[target(k)]);
        const char* t=on?(route==1?"MID":route==2?"SIDE":"ST"):"OFF";
        label(t,x+w-8,373,on&&route?(route==1?mid:side):muted,9.5,true,1);
        format(str,sizeof str,freq(k),v[freq(k)]);
        label(str,x+9,391,on?ink:muted,11,false,0);
        if(on&&!cut(k)&&v[p+6])label(v[p+6]==1?"↓":"↑",x+w-13,390,c,14,true);
        zone(x,359,w,45,k,tab);
    };
    card(0,22,110);card(last,848,110);
    for(int i=0;i<visible&&first+i<count;++i)card(order[first+i],railX+120*i,114);
    if(count>visible){
        box(railX,408,railW,5,0x0a131d,2);
        const double unit=double(railW)/count;
        box(railX+first*unit,408,visible*unit,5,sliding?mint:0x71c7b9,2);
        zone(railX,405,railW,12,0,scroll);
    }
    const bool grow=count<BAND_COUNT,shrink=count>1&&!cut(band);
    box(742,359,46,45,grow?0x173c35:dark,6,grow?0x457868:0x324154);
    label("+",765,381,grow?0xb0ffdf:0x415366,22,true);
    box(794,359,46,45,shrink?0x1a2531:dark,6,0x415267);
    label("−",817,381,shrink?0xbbccdd:0x415366,22,true);
    zone(742,359,46,45,0,more);zone(794,359,46,45,0,less);
    box(22,417,936,148,0x17212e,8,0x303f51);
    const int p=offsets[band],c=colors[band];bool on=v[p];
    box(35,430,45,26,on?c:0x344354,6);
    label(on?"ON":"OFF",57.5,443,on?dark:ink,11,true);zone(35,430,45,26,p,toggle);
    if(!cut(band))strip(p+1,87,429,183,c);
    strip(target(band),cut(band)?95:278,429,132,c);
    line(421,430,421,553,0x334457);line(854,430,854,553,0x334457);
    dial(freq(band),cut(band)?101:95,"Frequency",c);
    if(!cut(band))dial(p+3,221,"Gain",c);
    dial(wide(band),cut(band)?304:346,cut(band)?"Resonance":"Bandwidth",c);
    dial(P_LEVEL,907,"Output",0xb8cede);
    if(cut(band)) {
        label(band?"High cut":"Low cut",445,445,c,14,true,0);
        label(band?"Low-pass filter":"High-pass filter",445,475,ink,17,true,0);
        label("Adjust the slope near the cutoff with Resonance.",445,503,muted,12,false,0);
        label("Scroll over the node for fine control.",445,529,muted,12,false,0);
        return;
    }
    strip(p+6,434,429,157,c);
    if(!v[p+6]) {
        label("Static gain",443,487,ink,15,true,0);
        label("Choose Cut or Boost to follow the input level.",443,515,muted,12,false,0);
        return;
    }
    const int m=mode(band);
    strip(m,600,429,120,c);
    double delta=v[ports(band).delta];
    std::snprintf(str,sizeof str,"%+.1f dB",delta);
    label(str,840,443,c,12,true,1);
    line(730,443,768,443,dark,5);
    if(delta && v[p+8]>0)line(730,443,730+38*limit(std::abs(delta)/v[p+8],0,1),443,c,5);
    if(!v[m]){
        dial(p+7,468,"Threshold",c);dial(p+9,552,"Ratio",c);
        dial(p+10,636,"Attack",c);dial(p+11,720,"Release",c);dial(p+8,804,"Range",c);
    } else {
        dial(m+1,468,"Sensitivity",c);dial(ports(band).speed,550,"Speed",c);dial(p+8,632,"Range",c);
        box(674,465,172,89,0x101924,6,0x28374a);
        label("DETECTORS",681,478,muted,10,true,0);label("dBFS",839,478,muted,10,true,1);
        for(int j=0;j<3;++j) {
            double level=v[ports(band).meters+j],y=497+j*21;
            label(j==0?"Fast":j==1?"Slow":"Reference",681,y,muted,11,false,0);
            line(745,y,794,y,0x2c3949,5);
            if(level>-100)line(745,y,745+49*limit((level+75)/75,0,1),y,j==2?0xa9bfff:c,5,j==1?.6:1);
            std::snprintf(str,sizeof str,"%.1f",level);label(level<=-100?"—":str,839,y,ink,11,true,1);
        }
    }
}
void paint(cairo_t* context) {
    cr=context;dirty=false;nzones=0;lastFrame=ms();
    cairo_save(cr);color(0x1b2532);cairo_paint(cr);
    cairo_translate(cr,ox,oy);cairo_scale(cr,scale,scale);
    cairo_set_line_join(cr,CAIRO_LINE_JOIN_ROUND);cairo_set_line_cap(cr,CAIRO_LINE_CAP_ROUND);
    mark(); label("Luode",68,29,ink,23,true,0);label("EQ",152,29,muted,22,false,0);
    box(204,16,115,27,0x121c28,5,0x354356);label("Presets    ▾",261,29,ink,12,true);
    zone(204,16,115,27,0,menu);
    line(340,29,356,29,mid,2);label("Mid",374,29,ink,11);
    line(405,29,421,29,side,2);label("Side",442,29,ink,11);
    label("SPECTRUM",518,29,muted,11,true);
    strip(P_SPECTRUM,567,15,184,0xcbd8e6);
    label("PEAK",791,29,muted,11,true);
    char str[72];std::snprintf(str,sizeof str,"%+.1f dB",v[P_PEAK]);
    label(v[P_PEAK]<=-100?"−∞ dB":str,899,29,v[P_PEAK]>0?0xff816e:mint,12,true,1);
    zone(769,11,136,35,0,peak);
    int status=v[P_ENABLED]?mint:0xef9368;
    box(923,12,35,35,0x0d1520,17);
    cairo_arc(cr,940.5,30,9,-.15*TAU,.65*TAU);flushLine(status,2.1);
    line(940.5,18,940.5,28,status,2.1);zone(920,10,40,40,P_ENABLED,toggle);
    graph();lower();
    label(v[P_ENABLED]?"Drag a node to tune    ·    Scroll for width    ·    Double-click to bypass or add a band    ·    Shift for fine adjustment":"BYPASSED    ·    Press the power button to enable the EQ",24,583,v[P_ENABLED]?muted:status,11,false,0);
    std::snprintf(str,sizeof str,"%d / %d BANDS    /    %g kHz",count,int(BAND_COUNT),rate/1000.);
    label(str,956,583,muted,11,true,1);
    if(opened) {
        box(204,49,221,136,0x243445,7,0x607a93);
        for(int i=0;i<4;++i) {
            label(presets[i].name,220,67+33*i,ink,12,true,0);
            zone(204,50+33*i,221,33,i,program);
            if(i<3)line(213,83+33*i,415,83+33*i,0x354a5e);
        }
    }
    cairo_restore(cr);cr=nullptr;
}
