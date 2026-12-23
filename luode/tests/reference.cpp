// Exercise original fil4 DSP alongside the normalized Luode implementation.
#include <cstdio>
#include <cmath>
#include <cassert>
#include <algorithm>
#include <cstring>
#include "filters.h"
#define RESLP(X) (3.f * powf((X), 3.20772f))
#define RESHP(X) (0.7 + 0.78 * tanh(1.82 * ((X) -.8)))
#include "../vendor/fil4/filters.h"
#include "../vendor/fil4/iir.h"
#include "../vendor/fil4/hip.h"
#include "../vendor/fil4/lop.h"
int main() {
    constexpr double sr=48000;
    for(int t=0;t<5;t++) {
        double worst=0;
        for(float gain : {-8.f,6.f}) for(float bw : {.30f,1.1f}) {
            float hz=t==3?90.f:t==4?8500.f:t==1?160.f:t==2?7000.f:1320.f;
            const float g=linear(gain);
            Fil4Paramsect bell0;
            bell0.init();
            IIRProc s;
            iir_init(&s,sr);
            s.freq=hz; s.gain=g; s.q=.2129f+bw/2.25f;
            if(t==1)iir_calc_lowshelf(&s);else iir_calc_highshelf(&s);
            HighPass hp;
            hip_setup(&hp,sr,30,0);
            LowPass lp;
            lop_setup(&lp,sr,hz,bw);
            lop_set(&lp,hz,bw);
            Biquad b[3]={}; Filter f[3]={};
            int count=t==4?3:1;
            if(t==4)lowpass(hz/sr,bw,sr,b);
            else if(t==3)b[0]=highpass(hz/sr,bw);
            else b[0]=tone(t,hz/sr,bw,gain);
            for(int j=0;j<count;j++) aim(f+j,b[j],0);
            // Settle the original plugin's control interpolators in silence.
            float x[32]={};
            for(int k=0;k<2000;k++) {
                hip_interpolate(&hp,true,hz,bw);
                bell0.proc(32,x,hz/sr,bw,g);
            }
            for(double test:{hz*.5,hz*1.,hz*1.83}) {
                double E=0,R=0;
                for(int k=0;k<500;k++) {
                    double y[32];
                    for(int i=0;i<32;i++) {
                        x[i]=.2*sin(TAU*test*(32*k+i)/sr);
                        y[i]=x[i];
                        for(int j=0;j<count;j++) y[i]=tick(&f[j].c,f[j].m,y[i]);
                    }
                    if(t==0)bell0.proc(32,x,hz/sr,bw,g);
                    else if(t<3)iir_compute(&s,32,x);
                    else if(t==3)hip_compute(&hp,32,x);
                    else lop_compute(&lp,32,x);
                    if(k>300)for(int i=0;i<32;i++) {E+=x[i]*x[i];R+=y[i]*y[i];}
                }
                assert(E>0 && R>0);
                worst=std::max(worst,fabs(10*log10(E/R)));
            }
        }
        const char* names[]={"Bell","Low shelf","High shelf","Low cut","High cut"};
        printf("Original fil4 / Luode %s, max deviation across 12 cases %.6f dB\n",names[t],worst);
        fflush(stdout);
        assert(worst<.06);
    }
}
