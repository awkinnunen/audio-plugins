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
    Biquad co[nodes][3],extreme[nodes],opposite[nodes];
    bool split=false, dynamic=false,tilt=false;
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
                if(t[1]==3){
                    tilt=true;
                    opposite[k]=tone(3,f,t[4],limit(t[3]+(t[6]==1?1:-1)*t[8],-18,18));
                }
                extreme[k]=tone(int(t[1]),f,t[4],limit(t[3]+(t[6]==1?-1:1)*t[8],-18,18));
            }
        }
    }
    constexpr int maxSteps=1200;
    const int steps=std::clamp(int((right-left)*.5),470,maxSteps);
    double path[6][maxSteps+1];
    for(int n=0;n<=steps;++n) {
        const double a=TAU*20*std::pow(1000.,n/double(steps))/rate;
        const double c=std::cos(a),s=std::sin(a);
        double value[6]={};
        for(int k=0;k<nodes;++k)if(v[offsets[k]]) {
            double q=response(co[k][0],c,s);
            if(k==last)q+=response(co[k][1],c,s)+response(co[k][2],c,s);
            const double other=(!cut(k)&&v[offsets[k]+6])?response(extreme[k],c,s):q;
            const double mirror=!cut(k)&&v[offsets[k]+6]&&v[offsets[k]+1]==3?response(opposite[k],c,s):other;
            int dest=int(v[target(k)]);
            if(dest!=2){value[0]+=q;value[2]+=other;value[4]+=mirror;}
            if(dest!=1){value[1]+=q;value[3]+=other;value[5]+=mirror;}
        }
        for(int j=0;j<6;++j)path[j][n]=gy(value[j]);
    }
    for(int j: {4,5,2,3,0,1}) {
        if(j>=4&&!tilt)continue;
        if((j>=2&&!dynamic)||((j&1)&&!split))continue;
        cairo_move_to(cr,left,path[j][0]);
        for(int n=1;n<=steps;++n)cairo_line_to(cr,left+(right-left)*n/double(steps),path[j][n]);
        flushLine(!split?stereo:j&1?side:mid,j>=2?1.3:2.2,(v[P_ENABLED]?1.:.28)*(j>=2?.56:1),j>=2?4:j==1?7:0);
    }
}
double sy(double db) const {return top+(bottom-top)*limit(-db/96.,0,1);}
void spectrumLine(int trace) {
    const int c=trace==2?peakColor:trace?outColor:inColor;
    const auto *level=trace==2?scope.peak:scope.live[trace];
    const int n=scope.count;
    double x[hdCount],y[hdCount],slope[hdCount]={};
    for(int i=0;i<n;++i){x[i]=xf(scope.freq[i]);y[i]=sy(level[i]);}
    // Shape-preserving Hermite interpolation in log-frequency coordinates.
    double a=0;
    for(int i=0;i<n-1;++i){
        double h=x[i+1]-x[i],b=(y[i+1]-y[i])/h;
        if(!i)slope[i]=b;
        else if(a*b>0){
            double k=x[i]-x[i-1];
            slope[i]=3*(h+k)/((2*h+k)/a+(h+2*k)/b);
        }
        a=b;
    }
    slope[n-1]=a;
    cairo_move_to(cr,x[0],y[0]);
    for(int i=1;i<n;i++) {
        const double d=(x[i]-x[i-1])/3.;
        cairo_curve_to(cr,x[i-1]+d,y[i-1]+d*slope[i-1],x[i]-d,y[i]-d*slope[i],x[i],y[i]);
    }
    if(trace==2){flushLine(c,1.1,.85);return;}
    color(c);cairo_set_line_width(cr,trace?1.9:1.55);
    double dash=4;
    if(!trace&&scope.source==3)cairo_set_dash(cr,&dash,1,0);
    cairo_stroke_preserve(cr);cairo_set_dash(cr,nullptr,0,0);
    cairo_line_to(cr,right,bottom);cairo_line_to(cr,left,bottom);cairo_close_path(cr);
    auto *fill=cairo_pattern_create_linear(0,top,0,bottom);
    for(double t:{0.,1.})cairo_pattern_add_color_stop_rgba(fill,t,((c>>16)&255)/255.,((c>>8)&255)/255.,(c&255)/255.,t?.025:.40);
    cairo_set_source(cr,fill);cairo_fill(cr);cairo_pattern_destroy(fill);
}
void levelBar(double x,int p,const char *name,int c) {
    const double db=v[P_ENABLED]?v[p]:-100;
    box(x-4,top,8,bottom-top,0x263344,2);
    if(db>-96) {
        color(c);cairo_rectangle(cr,x-4,sy(db),8,bottom-sy(db));cairo_fill(cr);
        if(db>-6) {
            color(db>0?0xff5255:0xffd279);
            cairo_rectangle(cr,x-4,sy(db),8,sy(-6)-sy(db));cairo_fill(cr);
        }
    }
    box(x-4,top-5,8,3,db>0?0xff5255:0x374456,1);
    for(int tick:{-6,-12,-24,-48,-72})line(x-4,sy(tick),x+4,sy(tick),dark,1,.65);
    label(name,x,bottom+13,c,10,true);
}
void plotSpectrum(int mode){
    if(!mode)return;
    const double now=lastFrame;
    // 31 control outputs remain a fallback for LV2 hosts that don't forward
    // Atom events. Never mix them into a partially received detail frame.
    if(scope.count==hdCount&&now-scope.received>400)scope.reset();
    if(scope.count==FFT_BANDS){
        for(int j=0;j<2;++j)for(int i=0;i<FFT_BANDS;++i)
            scope.raw[j][i]=v[spectrumPort(i,j)];
    }
    scope.source=mode;
    scope.advance(mode,now);
    if(mode&2)spectrumLine(1);
    if(mode&1)spectrumLine(0);
    if(mode&2)for(int i=0;i<scope.count;i++)if(scope.peak[i]>scope.live[1][i]+.15) {
        spectrumLine(2);break;
    }
}
void graph() {
    box(left-40,top-10,right-left+122,bottom-top+34,0x101822,10,0x303f51);
    char str[100]; const int mode=v[P_ENABLED]?int(v[P_SPECTRUM]):0;
    const bool tall=bottom-top>=500;
    for(int db=-18;db<=18;db+=tall?3:6){
        line(left,gy(db),right,gy(db),db%6?0x1b2735:db?0x233141:0x536575,db?1:1.4);
        std::snprintf(str,sizeof str,db?"%+d":"%d",db);
        label(str,55,gy(db),db?muted:ink,11,false,1);
    }
    for(int db=0;db>=-96;db-=12){
        if(!tall&&db!=-12&&db%24)continue;
        std::snprintf(str,sizeof str,"%d",db);
        label(str,right+20,sy(db),muted,10);
    }
    for(int d:{10,100,1000,10000})for(int n=1;n<=9;++n) {
        int f=d*n;if(f<20||f>20000)continue;
        bool tick=n==1||n==2||n==5;
        double q=xf(f);
        line(q,top,q,bottom,tick?0x263646:0x1b2735);
        if(!tick)continue;
        if(f>=1000)std::snprintf(str,sizeof str,"%dk",f/1000);else std::snprintf(str,sizeof str,"%d",f);
        label(str,q-(f==20000?6:0),bottom+13,muted,11);
    }
    label("dB",39,bottom+13,muted,10);label("dBFS",right+23,bottom+13,muted,10);
    levelBar(right+47,P_IN_METER,"In",inColor);levelBar(right+68,P_OUT_METER,"Out",outColor);
    cairo_save(cr);cairo_rectangle(cr,left,top,right-left,bottom-top);cairo_clip(cr);
    plotSpectrum(mode);
    curves();
    if(hover>=left)line(hover,top,hover,bottom,ink,1,.22);
    cairo_restore(cr);
    for(int n=0;n<nodes;++n){
        int k=(band+n+1)%nodes; if(!shown(k))continue; const bool active=v[offsets[k]],sel=k==band;
        const double x=xf(v[freq(k)]),y=nodeY(k);
        const int c=colors[k],r=sel?12:9;
        if(active&&!cut(k)&&v[offsets[k]+1]==3&&std::abs(y-gy(0))>r)line(x,gy(0),x,y,c,1,.65);
        cairo_arc(cr,x,y,r+3,0,TAU);color(0x080f19,.96);cairo_fill(cr);
        cairo_arc(cr,x,y,r,0,TAU); color(sel&&active?c:0x192534);cairo_fill_preserve(cr);
        flushLine(c,sel?2:1.5,active?1:.6,active?0:3);
        if(cut(k)){str[0]=k?'H':'L';str[1]=0;}
        else std::snprintf(str,sizeof str,"%d",k);
        label(str,x,y,sel&&active?dark:active||sel?c:muted,k>=10?(sel?10:8):(sel?12:10),true);
        if(!k&&v[P_HP_FREQ]<20)label("‹",x-18,y,colors[0],14,true);
    }
    if(mode){
        if(mode&1)label("●  In",94,top+14,inColor,12,true);
        if(mode&2){
            label("●  Out",146,top+14,outColor,12,true);
            line(184,top+14,196,top+14,peakColor,1.1);label("Peak",218,top+14,peakColor,11,true);
        }
    }
    if(drag==freq(band)) {
        const double f=v[drag],x=limit(xf(f)-116,left+2,right-234);
        const double y=nodeY(band)<top+48?nodeY(band)+21:nodeY(band)-47;
        char pitch[36];note(pitch,sizeof pitch,f);
        if(cut(band))std::snprintf(str,sizeof str,"%.1f Hz    %s",f,pitch);
        else std::snprintf(str,sizeof str,"%.1f Hz    %s    %+.1f dB",f,pitch,v[offsets[band]+3]);
        box(x,y,232,26,0x08121e,5,colors[band]);label(str,x+116,y+13,ink,11,true);
    } else if(hover>=left) {
        int i=0;
        for(int j=1;j<scope.count;++j)if(std::abs(xf(scope.freq[j])-hover)<std::abs(xf(scope.freq[i])-hover))i=j;
        const double in=scope.live[0][i],out=scope.live[1][i];
        if(mode==3)std::snprintf(str,sizeof str,"%.1f Hz    In %.1f    Out %.1f    Peak %.1f    Δ %+.1f dB",scope.freq[i],in,out,scope.peak[i],out-in);
        else if(mode==2)std::snprintf(str,sizeof str,"%.1f Hz    Out %.1f    Peak %.1f dBFS",scope.freq[i],out,scope.peak[i]);
        else if(mode)std::snprintf(str,sizeof str,"%.1f Hz    In %.1f dBFS",scope.freq[i],in);
        else std::snprintf(str,sizeof str,"%.1f Hz",hz(hover));
        double w=mode==3?424:mode==2?300:mode?214:110;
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
    const bool icons=!cut(band)&&p==offsets[band]+1;
    const bool channels=p==target(band);
    box(x,y,w,28,0x0d1520,6,0x2a394b);
    double units=0,part[4];const char* texts[4];
    const char* spectra[]={"Off","In","Out","In+Out"};
    for(int i=0;i<ctrl.count;++i){
        texts[i]=p==P_SPECTRUM?spectra[i]:ctrl.items[i];
        units+=(part[i]=icons?1.:std::strlen(texts[i])+2.4);
    }
    for(int i=0;i<ctrl.count;++i) {
        double dw=w*part[i]/units; bool chosen=int(v[p])==i;
        if(chosen)box(x+2,y+3,dw-4,22,channels?routes[i]:c,4);
        else if(channels)box(x+2,y+3,dw-4,22,i==0?0x2d2b22:i==1?0x1b332f:0x1c303e,4);
        if(icons) {
            double a=x+dw*.5,b=y+14;
            int col=chosen?dark:overShape==i?ink:muted;
            line(a-11,b,a+11,b,col,1,.35);
            if(i==0){
                cairo_move_to(cr,a-11,b+4);
                cairo_curve_to(cr,a-3,b+4,a-5,b-5,a,b-5);
                cairo_curve_to(cr,a+5,b-5,a+3,b+4,a+11,b+4);
            } else {
                double d=i==1?-4:i==2?4:6;
                cairo_move_to(cr,a-11,b+d);
                cairo_curve_to(cr,a+1,b+d,a-1,b-d,a+11,b-d);
                if(i==3){cairo_move_to(cr,a,b-3);cairo_line_to(cr,a,b+3);}
            }
            flushLine(col,1.8);
        } else label(texts[i],x+dw/2,y+14,chosen?dark:channels?routes[i]:muted,11,true);
        zone(x,y,dw,28,p,i);x+=dw;
    }
}
void lower() {
    char str[64];
    auto card=[&](int k,int x,int w) {
        int p=offsets[k],c=colors[k];
        bool on=v[p];
        box(x,364,w,41,k==band?0x22303d:0x151f2c,6,k==band?c:0x324154);
        std::snprintf(str,sizeof str,cut(k)?(k?"High cut":"Low cut"):"Band %d",k);
        label(str,x+9,376,on||k==band?c:muted,11.6,true,0);
        int route=int(v[target(k)]);
        const char* t=on?(route==1?"MID":route==2?"SIDE":"ST"):"OFF";
        label(t,x+w-8,376,on?routes[route]:muted,9.5,true,1);
        format(str,sizeof str,freq(k),v[freq(k)]);
        label(str,x+9,393,on?ink:muted,10.5,false,0);
        char pitch[32];note(pitch,sizeof pitch,v[freq(k)]);
        *std::strchr(pitch,' ')=0;
        label(pitch,x+w-((on&&!cut(k)&&v[p+6])?23:8),393,on?c:muted,10,true,1);
        if(on&&!cut(k)&&v[p+6])label(v[p+6]==1?"↓":"↑",x+w-11,392,c,14,true);
        zone(x,364,w,41,k,tab);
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
    box(742,364,46,41,grow?0x173c35:dark,6,grow?0x457868:0x324154);
    label("+",765,381,grow?0xb0ffdf:0x415366,22,true);
    box(794,364,46,41,shrink?0x1a2531:dark,6,0x415267);
    label("−",817,381,shrink?0xbbccdd:0x415366,22,true);
    zone(742,364,46,41,0,more);zone(794,364,46,41,0,less);
    box(22,419,936,151,0x17212e,8,0x303f51);
    const int p=offsets[band],c=colors[band];bool on=v[p];
    box(35,430,45,26,on?c:0x344354,6);
    label(on?"ON":"OFF",57.5,443,on?dark:ink,11,true);zone(35,430,45,26,p,toggle);
    if(!cut(band))strip(p+1,87,429,135,c);
    strip(target(band),cut(band)?95:229,429,147,c);
    line(388,430,388,557,0x334457);line(854,430,854,553,0x334457);
    dial(freq(band),cut(band)?101:85,"Frequency",c);
    if(!cut(band))dial(p+3,207,v[p+1]==3?"Tilt":"Gain",c);
    dial(wide(band),cut(band)?304:326,cut(band)?"Resonance":"Bandwidth",c);
    dial(P_LEVEL,907,"Output",0xb8cede);
    if(cut(band)) {
        label(band?"High cut":"Low cut",445,445,c,14,true,0);
        label(band?"Low-pass filter":"High-pass filter",445,475,ink,17,true,0);
        label("Adjust the slope near the cutoff with Resonance.",445,503,muted,12,false,0);
        label("Scroll over the node for fine control.",445,529,muted,12,false,0);
        return;
    }
    strip(p+6,400,429,178,c);
    if(!v[p+6]) {
        label(v[p+1]==3?"Tilt around Frequency":"Static gain",416,487,ink,15,true,0);
        label(v[p+1]==3?"Cut balances lows and highs. Boost increases contrast.":"Choose Cut or Boost to follow the input level.",416,515,muted,12,false,0);
        return;
    }
    const int m=mode(band);
    strip(m,588,429,133,c);
    double delta=v[ports(band).delta];
    std::snprintf(str,sizeof str,"%+.1f dB",delta);
    label(str,840,443,c,12,true,1);
    line(730,443,768,443,dark,5);
    if(v[p+1]==3){
        if(delta&&v[p+8]>0)line(749,443,749+19*limit(delta/v[p+8],-1,1),443,c,5);
        line(749,439,749,447,muted,1);
    } else if(delta&&v[p+8]>0)line(730,443,730+38*limit(std::abs(delta)/v[p+8],0,1),443,c,5);
    if(!v[m]){
        dial(p+7,442,"Threshold",c);dial(p+9,533,"Ratio",c);
        dial(p+10,624,"Attack",c);dial(p+11,715,"Release",c);dial(p+8,804,"Range",c);
    } else {
        dial(m+1,445,"Sensitivity",c);dial(ports(band).speed,539,"Speed",c);dial(p+8,632,"Range",c);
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
void header() {
    mark(); label("Luode",68,29,ink,23,true,0);label("EQ",152,29,muted,22,false,0);
    box(204,16,115,27,0x121c28,5,0x354356);label("Presets    ▾",261,29,ink,12,true);
    zone(204,16,115,27,0,menu);
    bool split=false;
    for(int k=0;k<nodes;k++)if(v[offsets[k]]&&v[target(k)])split=true;
    if(split) {
        line(340,29,356,29,mid,2);label("Mid",374,29,ink,11);
        line(405,29,421,29,side,2);label("Side",442,29,ink,11);
    } else {line(362,29,379,29,stereo,2);label("Stereo",405,29,ink,11);}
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
}
void footer() {
    lower();
    if(overShape>=0&&!cut(band)&&drag<0) {
        box(86,397,136,25,0x0b121d,6,0x45596b);
        label(controls[param[offsets[band]+1]].items[overShape],154,409,ink,11,true);
    }
    label(v[P_ENABLED]?"Drag a node to tune    ·    Scroll for width    ·    Double-click to bypass or add a band    ·    Shift for fine adjustment":"BYPASSED    ·    Press the power button to enable the EQ",24,586,v[P_ENABLED]?muted:0xef9368,11,false,0);
    char str[72];
    std::snprintf(str,sizeof str,"%d / %d BANDS    /    %g kHz",count,int(BAND_COUNT),rate/1000.);
    label(str,956,586,muted,11,true,1);
}
void presetMenu() {
    box(204,49,221,136,0x243445,7,0x607a93);
    for(int i=0;i<4;++i) {
        label(presets[i].name,220,67+33*i,ink,12,true,0);
        zone(204,50+33*i,221,33,i,program);
        if(i<3)line(213,83+33*i,415,83+33*i,0x354a5e);
    }
}
void drawBar(double offsetY,void (Panel::*draw)()) {
    // Apply the same translation to the artwork and its pointer targets.
    const int start=nzones;
    cairo_save(cr);cairo_translate(cr,barX,offsetY);
    (this->*draw)();
    cairo_restore(cr);
    for(int i=start;i<nzones;++i){zones[i].x+=barX;zones[i].y+=offsetY;}
}
void paint(cairo_t* context) {
    cr=context;dirty=false;nzones=0;lastFrame=ms();
    cairo_save(cr);color(0x1b2532);cairo_paint(cr);
    cairo_scale(cr,scale,scale);
    cairo_set_line_join(cr,CAIRO_LINE_JOIN_ROUND);cairo_set_line_cap(cr,CAIRO_LINE_CAP_ROUND);
    drawBar(-5,&Panel::header);
    graph();
    drawBar(lowerY,&Panel::footer);
    if(opened)drawBar(0,&Panel::presetMenu);
    cairo_restore(cr);cr=nullptr;
}
