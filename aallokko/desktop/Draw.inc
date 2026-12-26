// SPDX-License-Identifier: GPL-2.0-or-later
// Geometry is expressed in the same 956 by 568 space as the MOD panel.
void paint(cairo_t* cr){
    sort();dirty=false;
    const int accent=colors[selected],mon=int(v[P_MONITOR_MODE]);
    const bool off=!v[slot(P_B1_ON,selected)];
    const bool sleep=(off||(!v[slot(P_B1_PUNCH,selected)]&&!v[slot(P_B1_SUSTAIN,selected)]))&&!(mon>=2&&mon<=5);
    constexpr int idleColor=0xa4a8ae;
    const int shade=sleep?idleColor:accent;
    const bool idle=off||v[slot(P_B1_RATIO,selected)]==1;
    const bool expand=v[slot(P_B1_RATIO,selected)]>1&&v[directionPort(selected)];
    const bool gate=expand&&v[slot(P_B1_RATIO,selected)]>=20;
    const float range=v[rangePort(selected)];
    char s[120];
    auto color=[&](int c,double a=1.){
        cairo_set_source_rgba(cr,(c>>16)/255.,((c>>8)&255)/255.,(c&255)/255.,a);
    };
    auto box=[&](double x,double y,double w,double h,int c,double r=4.,double alpha=1.){
        if(w<=0||h<=0)return;
        r=std::min({r,w*.5,h*.5});
        cairo_new_path(cr);cairo_arc(cr,x+w-r,y+r,r,-pi/2,0);
        cairo_arc(cr,x+w-r,y+h-r,r,0,pi/2);cairo_arc(cr,x+r,y+h-r,r,pi/2,pi);
        cairo_arc(cr,x+r,y+r,r,pi,1.5*pi);cairo_close_path(cr);
        color(c,alpha);cairo_fill(cr);
    };
    auto text=[&](double x,double y,const char* str,int c=ink,double size=11,int align=0,bool bold=false){
        cairo_select_font_face(cr,"DejaVu Sans",CAIRO_FONT_SLANT_NORMAL,bold?CAIRO_FONT_WEIGHT_BOLD:CAIRO_FONT_WEIGHT_NORMAL);
        cairo_set_font_size(cr,size);cairo_text_extents_t ext;cairo_text_extents(cr,str,&ext);
        color(c);cairo_move_to(cr,x-(1+align)*.5*ext.x_advance,y);cairo_show_text(cr,str);
    };
    auto line=[&](double a,double b,double c,double d,int col,double w=1,double alpha=1.){
        color(col,alpha);cairo_set_line_width(cr,w);cairo_move_to(cr,a,b);cairo_line_to(cr,c,d);cairo_stroke(cr);
    };
    auto circle=[&](double x,double y,double r,int c){
        cairo_arc(cr,x,y,r,0,2*pi);color(c);cairo_fill(cr);
    };
    auto button=[&](double a,double b,double w,const char* txt,bool on,int col){
        box(a,b,w,25,on?col:0x36475b,5);
        if(!on)box(a+1,b+1,w-2,23,0x111b28,4);
        text(a+w*.5,b+16,txt,on?dark:0xc2d0e0,10.6,0,true);
    };
    auto phones=[&](double x,double y,bool on,int col){
        box(x-10,y-10,20,20,on?col:0x101a27,5);
        int c=on?dark:col;color(c);cairo_set_line_width(cr,1.6);
        cairo_arc(cr,x,y,6,pi,2*pi);cairo_stroke(cr);
        for(int i:{-1,1})box(x+i*5-1.6,y-1,3.2,6,c,1.);
    };
    auto number=[&](double d){if(d<=-99)std::snprintf(s,sizeof(s),"−∞");
        else std::snprintf(s,sizeof(s),std::abs(d)<.05?"%.1f":"%+.1f",d);
        return s;};
    cairo_save(cr);color(dark);cairo_paint(cr);
    cairo_translate(cr,dx,dy);cairo_scale(cr,zoom,zoom);
    cairo_set_line_cap(cr,CAIRO_LINE_CAP_ROUND);
    box(0,0,width,height,0x202935,11);box(1,48,954,479,0x19212c,9);
    cairo_save(cr);cairo_translate(cr,28,8);cairo_scale(cr,.34,.34);
    cairo_pattern_t* wave=cairo_pattern_create_linear(0,0,100,0);
    cairo_pattern_add_color_stop_rgb(wave,0,.4,1,.78);
    cairo_pattern_add_color_stop_rgb(wave,.55,.44,.89,1);
    cairo_pattern_add_color_stop_rgb(wave,1,.86,.66,1);
    cairo_set_source(cr,wave);cairo_pattern_destroy(wave);cairo_set_line_width(cr,5);
#include "Mark.inc"
    cairo_restore(cr);
    text(70,32,"Aallokko",ink,22,-1,true);text(186,32,"Dynamics Shaper",0xc6d4e4,19,-1);
    button(367,12,164,preset<0?"Presets   ›":presets[preset].name,false,mint);
    const bool guard=v[P_GUARD]!=0;
    const bool hit=guard&&v[P_ENABLED]&&v[P_GUARD_ACTIVE]>.5f;
    const int lamp=hit?0xff877e:guard?mint:muted;
    box(539,12,127,25,lamp,5);
    if(!hit)box(540,13,125,23,guard?0x193b38:0x111b28,4);
    const int mark=hit?dark:lamp;
    color(mark);cairo_set_line_width(cr,1.4);
    cairo_move_to(cr,555,17);cairo_line_to(cr,561,19);cairo_line_to(cr,561,23);
    cairo_curve_to(cr,561,27,558,30,555,31);
    cairo_curve_to(cr,552,30,549,27,549,23);cairo_line_to(cr,549,19);
    cairo_close_path(cr);cairo_stroke(cr);
    line(552,24,554,24,mark);line(554,24,555,22,mark);
    line(555,22,556,26,mark);line(556,26,557,24,mark);line(557,24,558,24,mark);
    text(613,28,guard?"Guard 0 dBFS":"Guard off",mark,10.6,0,true);
    const char* modes[]={"Off","In","Out","In+Out"};
    for(int j=0;j<4;j++)button(680+51*j,12,50,modes[j],v[P_SPECTRUM]==j,0xc0cfdf);
    button(895,12,36,v[P_ENABLED]?"ON":"OFF",v[P_ENABLED],mint);
    box(30,49,896,276,0x101925,8);
    const int blue=0xaac0ff,orange=0xff9975;
    text(68,68,"—  In",blue,11,-1,true);text(121,68,"—  Out",orange,11,-1,true);
    text(185,68,"—  Peak",0xffd0af,11,-1,true);
    text(255,68,"—  Threshold",accent,11,-1,true);
    text(351,68,"╌╌  Makeup",accent,11,-1,true);
    const char* monitor[]={"Mix","Band only","Transient","Sustain","All transients","All sustain","Delta"};
    std::snprintf(s,sizeof(s),"Band %d    /    %.0f – %.0f Hz      %s",active+1,edges[active],edges[active+1],
                  v[P_ENABLED]?monitor[mon]:"Bypassed");
    text(right,68,s,accent,12,1,true);
    box(left,top,right-left,bottom-top,0x151f2c,1);
    box(freqX(edges[active]),top,freqX(edges[active+1])-freqX(edges[active]),bottom-top,accent,0,.08);
    for(int i=0;i<=8;i++){
        double b=dbY(-12*i);
        line(left,b,right,b,0x394857,1,.7);
        std::snprintf(s,sizeof(s),"%d",-12*i);
        if(i<=5)text(left-8,b+3,s,muted,10,1);
        if(i==1||i%2==0)text(right+17,b+3,s,muted,10);
    }
    for(int db=-30;db<=30;db+=15){
        const double b=gainY(db);
        if(!db)line(left,b,right,b,0xb7ccd5,1,.35);
        line(left-5,b,left,b,muted);
        std::snprintf(s,sizeof(s),db?"%+d":"%d",db);
        text(left-8,b+3,s,db?muted:ink,10,1,!db);
    }
    for(int f:{20,30,40,50,60,70,80,90,100,150,200,300,400,500,600,700,800,900,1000,1500,2000,3000,4000,5000,6000,7000,8000,9000,10000,15000,20000}){
        double x=freqX(f);bool major=f==20||f==50||f==100||f==200||f==500||f==1000||f==2000||f==5000||f==10000||f==20000;
        line(x,top,x,bottom,0x435064,1,major?.53:.23);
        for(int j=1;major&&j<n;j++)if(std::abs(x-freqX(edges[j]))<19)major=false;
        if(major){std::snprintf(s,sizeof(s),f>=1000?"%dk":"%d",f>=1000?f/1000:f);text(x-(f==20000?12:0),313,s,muted,10);}
    }
    text(49,313,"dB",muted,10);text(right+19,313,"dBFS",muted,9);
    if(mode&&v[P_ENABLED]){
        cairo_save(cr);cairo_rectangle(cr,left,top,right-left,bottom-top);cairo_clip(cr);
        for(int k=0;k<3;k++){
            if((k==0&&!(mode&1))||(k==1&&!(mode&2)))continue;
            int c=k==0?blue:k==1?orange:0xffd0af;
            auto data=k==2?peaks:bins+(mode==3&&k==1?hdCount:0);
            cairo_new_path(cr);
            for(int i=0;i<hdCount;i++){
                double a=left+(right-left)*i/(hdCount-1),b=dbY(data[i]);
                if(i)cairo_line_to(cr,a,b);else cairo_move_to(cr,a,b);
            }
            color(c,.9);cairo_set_line_width(cr,1.4);cairo_stroke_preserve(cr);
            cairo_line_to(cr,right,bottom);cairo_line_to(cr,left,bottom);cairo_close_path(cr);
            color(c,k==2?0:.14);cairo_fill(cr);
        }
        cairo_restore(cr);
    }
    for(int i=0;i<n;i++){
        int id=order[i],bandColor=v[slot(P_B1_ON,id)]?colors[id]:muted;
        const int col=v[slot(P_B1_RATIO,id)]==1?idleColor:bandColor;
        double a=freqX(edges[i]),b=freqX(edges[i+1]),mid=(a+b)*.5;
        double t=v[slot(P_B1_THRESHOLD,id)],row=dbY(t);
        if(i>0){
            line(a,top,a,bottom,0x91a2ba,1.3,.65);
            box(a-6,299,12,20,0x607589,3);
            line(a-1,304,a-1,314,ink);line(a+2,304,a+2,314,ink);
        }
        line(a,row,b,row,col,1.5,.88);
        auto r=std::min(i==active?14.:11.,(b-a)*.39);
        circle(mid,row,r+2,col);circle(mid,row,r,i==active?col:dark);
        std::snprintf(s,sizeof(s),"%d",i+1);text(mid,row+3,s,i==active?dark:col,r<10?9:11,0,true);
        if(b-a>=88){
            const bool beside=b-a>164&&(row>115||b-a>211);
            const double tx=beside?mid+46:mid,ty=beside?row:row<138?row+26:row-26;
            std::snprintf(s,sizeof(s),"%.1f dB",t);box(tx-29,ty-9,58,18,dark,3);
            text(tx,ty+4,s,col,10,0,true);
        }
        const double gain=v[slot(P_B1_MAKEUP,id)],gy=gainY(gain);
        const double dash[]={5.,5.};
        cairo_set_dash(cr,dash,2,0);
        line(a+1,gy,b-1,gy,dark,3,.75);
        line(a+1,gy,b-1,gy,bandColor,i==active?1.8:1.3);
        cairo_set_dash(cr,nullptr,0,0);
        const double w=b-a>=88?65:b-a>=63?44:std::min(23.,b-a-4);
        box(mid-w/2,gy-10,w,20,bandColor,5);
        if(i!=active)box(mid-w/2+1,gy-9,w-2,18,dark,4);
        if(w>=44)std::snprintf(s,sizeof(s),std::abs(gain)<.05?"%.1f%s":"%+.1f%s",
            gain,w>=65?" dB":"");
        else std::snprintf(s,sizeof(s),"%s",gain<0?"−":gain>0?"+":"0");
        text(mid,gy+3.5,s,i==active?dark:bandColor,10,0,true);
        phones(phoneX(i),94,mon==1&&selected==id,bandColor);
    }
    text(894,62,"PEAK PRE",muted,9,0,true);
    text(894,76,number(v[P_PEAK]),v[P_PEAK]>0?0xff877e:mint,12,0,true);
    for(int i=0;i<2;i++){
        double a=875+25*i;
        box(a,levelTop,12,bottom-levelTop,0x293547,3);
        double b=dbY(v[i?P_OUT_METER:P_IN_METER]);
        box(a,b,12,bottom-b,i?orange:blue,2);
        text(a+6,313,i?"Out":"In",i?orange:blue,10,0,true);
    }
    text(41,361,"‹",first>0?ink:0x4c5c6e,22);
    text(806,361,"›",first+5<n?ink:0x4c5c6e,22);
    double step=740./std::min(n,5);
    for(int i=first;i<std::min(n,first+5);i++){
        const int id=order[i],col=colors[id];
        double a=53+(i-first)*step;
        box(a,332,step-6,45,i==active?col:0x394857,6);
        box(a+1,333,step-8,43,i==active?0x253339:0x111a26,5);
        std::snprintf(s,sizeof(s),"• Band %d",i+1);text(a+9,349,s,col,11,-1,true);
        const bool unity=!v[slot(P_B1_ON,id)]||v[slot(P_B1_RATIO,id)]==1;
        double gr=unity||!v[P_ENABLED]?0:v[P_GR1+3*id];std::snprintf(s,sizeof(s),gr<.05?"%.1f dB":"−%.1f dB",gr);
        text(a+step-15,349,!v[slot(P_B1_ON,id)]?"OFF":unity?"1:1":s,col,10,1,true);
        std::snprintf(s,sizeof(s),"%.0f – %.0f Hz",edges[i],edges[i+1]);text(a+9,366,s,ink,10,-1);
        const double fill=(step-12)*clip(gr/24.);
        box(a+3,373,step-12,3,dark,1);box(a+step-9-fill,373,fill,3,col,1);
    }
    for(int i=0;i<2;i++){
        box(826+53*i,332,47,45,i?0x273342:0x26433e,6);
        text(850+53*i,361,i?"−":"+",i?ink:mint,22,0,true);
    }
    box(30,386,896,136,0x1d2633,7);
    for(int a:{164,569,770})line(a,395,a,514,0x3c4754);
    button(42,395,49,v[slot(P_B1_ON,selected)]?"ON":"OFF",v[slot(P_B1_ON,selected)],accent);
    button(98,395,54,"SOLO",v[slot(P_B1_SOLO,selected)],0xffcf77);
    box(42,429,110,80,0x101925,5);
    double thr=v[slot(P_B1_THRESHOLD,selected)],r=v[slot(P_B1_RATIO,selected)];
    double knee=6*v[slot(P_B1_KNEE,selected)]+.01;
    for(int i=1;i<=3;i++){
        line(43,509-i*20,151,509-i*20,0x263345);
        line(42+i*27.5,430,42+i*27.5,508,0x263345);
    }
    for(int i=0;i<=100;i++){
        double p=i*.6-60.,d=p-thr;
        double loss=(1-1/r)*(2*d>=knee?d:2*d<=-knee?0:std::pow(d+.5*knee,2)/(2*knee));
        if(expand){
            double depth=std::max(0.,-d),k=v[slot(P_B1_KNEE,selected)];
            if(depth<k){double t=depth/k;depth*=t*(2-t);}
            loss=gate?(d<0?range:0.):std::min(double(range),depth*(r-1));
        }
        if(off)loss=0;
        double a=45+i*1.04,b=506-std::max(0.,p-loss+60)*74/60.;
        if(!i)cairo_move_to(cr,a,b);else cairo_line_to(cr,a,b);
    }
    color(idle?idleColor:accent);cairo_set_line_width(cr,1.5);cairo_stroke(cr);
    text(172,411,gate?"GATE":expand?"EXPANDER":"COMPRESSOR",muted,10,-1,true);
    if(expand){
        text(257,411,"Range",muted,10,-1);
        box(298,405,54,4,dark,2);
        box(298,405,54*range/80,4,accent,2);
        circle(298+54*range/80,407,4,accent);
        std::snprintf(s,sizeof(s),"%.0f dB",range);text(397,411,s,accent,10,1,true);
    }else text(559,411,"← Gate · Exp · 1:1 · Comp →",muted,10,1);
    text(578,411,"TRANSIENT",sleep?shade:muted,10,-1,true);
    const float shape=off||sleep||!v[P_ENABLED]?0:v[P_SHAPE1+3*selected];
    const double growth=27*std::clamp(shape/24.,-1.,1.);
    box(649,403,54,7,dark,2);
    box(676+std::min(0.,growth),403,std::abs(growth),7,shade,1);
    line(676,401,676,412,muted);
    std::snprintf(s,sizeof(s),std::abs(shape)<.05f?"0.0 dB":"%+.1f dB",shape);
    text(762,411,off?"OFF":sleep?"IDLE":s,shade,11,1,true);
    text(848,411,"DETECTION",sleep?shade:muted,10,0,true);
    for(int i=0;i<dialCount;i++){
        const bool gray=(off&&i<6)||(idle&&(i==0||i==2||i==3||i==4))||(sleep&&i>=6&&i<=9);
        int p=dialPort(i,selected),c=p==P_TRIM?ink:gray?idleColor:accent;
        double a=knobX[i],b=knobY(i),from=pi*.75,end=pi*2.25,t=from+pos(p)*(end-from);
        if(p==P_TRIM){
            line(790,531,790,557,0x465063);
            text(a-20,b+4,labels[i],muted,11,1);
        }else text(a-(i==6||i==7?10:0),438,i==4&&gate?"Hyst.":labels[i],gray?idleColor:0xc0d0e0,10.8);
        if(i==6||i==7)phones(cueX(i),434,mon==i-4,c);
        cairo_save(cr);
        if(p==P_TRIM){cairo_translate(cr,a,b);cairo_scale(cr,.5,.5);cairo_translate(cr,-a,-b);}
        circle(a,b,24,0x0d1521);
        cairo_set_line_width(cr,3);color(gray?0x50545c:0x435268);
        cairo_arc(cr,a,b,23,from,end);cairo_stroke(cr);
        double zero=i>=5||i==1?pi*1.5:from;
        color(c);cairo_arc(cr,a,b,23,std::min(zero,t),std::max(zero,t));cairo_stroke(cr);
        cairo_pattern_t* light=cairo_pattern_create_radial(a-4,b-11,1,a,b,21);
        cairo_pattern_add_color_stop_rgb(light,0,.36,gray?.36:.43,gray?.36:.5);
        cairo_pattern_add_color_stop_rgb(light,1,.11,gray?.11:.14,gray?.11:.19);
        cairo_set_source(cr,light);cairo_arc(cr,a,b,18.3,0,2*pi);cairo_fill(cr);
        cairo_pattern_destroy(light);
        line(a+std::cos(t)*7,b+std::sin(t)*7,a+std::cos(t)*16,b+std::sin(t)*16,gray?idleColor:ink,2.7);
        cairo_restore(cr);
        if(i==1){
            if(gate)std::snprintf(s,sizeof(s),"GATE");
            else if(expand)std::snprintf(s,sizeof(s),v[p]<1.05f?"1:%.2f":"1:%.1f",v[p]);
            else if(v[p]<1.005f)std::snprintf(s,sizeof(s),"%s",idle?"1:1":">1:1");
            else std::snprintf(s,sizeof(s),v[p]<1.05f?"%.2f:1":"%.1f:1",v[p]);
        }else{
            const char* fmt=i==8||i==9?"%.1f%%":i==2?"%.1f ms":i==3?"%.0f ms":v[p]>.05?"%+.1f dB":"%.1f dB";
            std::snprintf(s,sizeof(s),fmt,v[p]);
        }
        if(p==P_TRIM)text(924,b+4,s,ink,11,1,true);
        else text(a,508,s,gray?idleColor:ink,11.5,0,true);
    }
    text(30,548,"Detector",muted,11,-1);
    const char* det[]={"Classic","Linked","Dual Mono"};
    button(85,531,90,det[int(v[P_DETECTOR])],false,mint);
    text(182,548,"Link",muted,11,-1);
    button(212,531,122,v[P_DETECTOR]==2?"Independent":v[P_LINK]?"Louder channel":"L/R average",false,mint);
    button(341,531,82,"Bass Mono",v[P_MONO],mint);
    std::snprintf(s,sizeof(s),"%d / 12",n);text(463,548,s,mint,10,0,true);
    text(526,548,"ALL",muted,10,1,true);
    for(int j=0;j<3;j++){
        int a=cueStart[j],w=cueStart[j+1]-a-4;
        button(a,531,w,j==0?"      Transients":j==1?"      Sustain":"     Δ",mon==4+j,mint);
        phones(a+12,543,mon==4+j,mint);
    }
    cairo_restore(cr);
}
