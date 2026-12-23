// SPDX-License-Identifier: GPL-2.0-or-later
// Luode EQ's automatic dynamics. All detector inputs are pre-EQ.
// Energy followers update once per control quantum, independently of host blocks.
#pragma once

typedef struct {
    double power, wide, weight, pole;
} Follower;
typedef struct {
    Follower fast,slow,ref;
    double band_energy,wide_energy;
    unsigned samples, silence, reset_after, quiet, relearn_after, meter_interval, meter_left;
    double offset, nominal, attack[2], release[2], memory_rate, activity;
    double display[3];
} Automatic;

static inline double speed(double rate,double ms) {
    return -expm1(-1000.*QUANTUM/(rate*ms));
}
static inline void auto_init(Automatic *a,double rate,double freq,double bw,int shape) {
    *a=(Automatic){0};
    double fast_ms=limit(1650./freq,5,30);
    if(shape==1)fast_ms=limit(fast_ms,18,30);
    a->fast.pole=speed(rate,fast_ms);
    a->slow.pole=speed(rate,1500);
    a->ref.pole=speed(rate,30+2*(fast_ms-5));
    a->reset_after=(unsigned)(rate*.08/QUANTUM);
    a->relearn_after=(unsigned)(rate*1.5/QUANTUM);
    a->meter_interval=(unsigned)(rate/(20*QUANTUM)+.5);
    for(int j=0;j<3;j++)a->display[j]=-100;

    // Approximate normal share of a pink spectrum. A wide bell or shelf
    // naturally captures more of the input than a narrow bell.
    const double octaves=shape==1 ? log2(freq/20.) :
                         shape==2 ? log2(20000./freq) : 1.55*bw;
    a->nominal=limit(10*log10(limit(octaves/10.,.02,1))+4,-13,-2);
    a->attack[0]=speed(rate,fast_ms*.95);
    a->attack[1]=speed(rate,fast_ms*.30);
    a->release[0]=speed(rate,48+2*fast_ms);
    a->release[1]=speed(rate,215+5*fast_ms);
    a->memory_rate=speed(rate,270);
}
static inline double power_db(double v) {
    return v>1e-10?10*log10(v):-100;
}
static inline void follow(Follower *f,double power,double wide) {
    // Normalize the starting window so an empty history is not read as
    // very soft playing. A pause is not included in the Slow estimate.
    f->weight+=f->pole*(1.-f->weight);
    const double k=f->pole/f->weight;
    f->power+=(power-f->power)*k;
    f->wide+=(wide-f->wide)*k;
    if(f->wide<1e-24)f->wide=0;
    if(f->power<1e-24)f->power=0;
}
// Read each band against broadband power on the *same* time scale.
// This avoids triggering on the delay between two unmatched followers.
static inline double share(const Follower *f) {
    return f->wide>1e-12 ? limit(f->power/f->wide,1e-10,1) : 1e-10;
}
static inline void auto_sample(Automatic *a,double band,double wide) {
    a->band_energy+=band*band;
    a->wide_energy+=wide*wide;
    a->samples++;
}
static inline double automatic_gain(Automatic *a,double range,double *attack,double *release) {
    const double e=a->band_energy/a->samples, w=a->wide_energy/a->samples;
    a->samples=0; a->band_energy=a->wide_energy=0;
    if(w>1e-9)a->silence=0;
    else if(a->silence<a->reset_after)a->silence++;
    if(a->silence>=a->reset_after) {
        a->fast.power=a->ref.power=a->fast.wide=a->ref.wide=0;
        a->fast.weight=a->ref.weight=0;
        a->quiet=0;
    } else {
        follow(&a->fast,e,w);
        follow(&a->ref,e,w);
        if(a->fast.power>=a->slow.power*.01) {
            a->quiet=0;
            if(w>1e-9&&a->fast.power>1e-9)
                follow(&a->slow,e,w);
        } else if(a->ref.wide>1e-7&&a->fast.power>1e-8) {
            // Hold through fading notes. If playing continues over 20 dB
            // quieter, seed Slow from the recent, matched pair of levels.
            if(++a->quiet>=a->relearn_after) {
                a->slow.power=a->ref.power;
                a->slow.wide=a->ref.wide;
                a->slow.weight=1;
                a->quiet=0;
            }
        } else a->quiet=0;
    }
    // Rules in linear power skip log10 when a rise is impossible or the
    // noise gate is fully open. Calculate the original dB values at each
    // meter update and whenever a control decision depends on them.
    const double current=share(&a->fast);
    const double base=share(&a->slow);
    const bool rising=a->fast.power>a->slow.power&&current>base;
    const bool at_floor=a->fast.power<=1e-7||a->ref.wide<=1e-7;
    const double fast=(!a->meter_left||rising||at_floor)?power_db(a->fast.power):0;
    const double slow=(!a->meter_left||rising)?power_db(a->slow.power):0;
    const double ref=(!a->meter_left||at_floor)?power_db(a->ref.wide):0;
    if(!a->meter_left) {
        a->display[0]=fast; a->display[1]=slow; a->display[2]=ref;
        a->meter_left=a->meter_interval;
    }
    a->meter_left--;

    // Fast/Slow detects a short excursion. Fast/Reference maintains a
    // correction on a sustained dominant band once Slow catches up.
    const double rise=rising?limit((fmin(fast-slow,power_db(current/base))-1.5)/9.,0,1):0;
    const double threshold=a->nominal-a->offset-4.*rise;
    const double over=power_db(.65*current+.35*share(&a->ref))-threshold;
    const double knee=(5.+.25*range)*(1.-.55*rise);
    const double x=over+.5*knee;
    const double drive=x<=0?0:x>=knee?over:(x*x)/(2*knee);
    const double slope=.47+.27*rise+.12*limit(drive/12.,0,1);
    // Fade out near the noise floor, including when the selected M/S component is silent.
    const double gate=at_floor?limit((limit(fast,-100,ref)+84)/14.,0,1):1;
    double target=limit(drive*slope,0,range)*gate;
    a->activity+=a->memory_rate*(limit(target/3.,0,1)-a->activity);
    if(a->activity<1e-12)a->activity=0;
    *attack=a->attack[0]+rise*(a->attack[1]-a->attack[0]);
    *release=a->release[0]+a->activity*(a->release[1]-a->release[0]);
    return target;
}
