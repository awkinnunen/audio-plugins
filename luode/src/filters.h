/*
 * Luode EQ, adapted 2026-12-23 from x42 fil4.lv2 v0.8.13
 * Copyright (C) 2004-2009 Fons Adriaensen
 * Copyright (C) 2008, 2013, 2015, 2016 Robin Gareus
 * SPDX-License-Identifier: GPL-2.0-or-later
 * Distributed without any warranty. See COPYING and CREDITS.md.
 */
#pragma once
#include <math.h>
#include <stdbool.h>

#define TAU 6.2831853071795864769
typedef struct { double b0,b1,b2,a1,a2; } Biquad;
static inline double limit(double x,double lo,double hi) {return x<lo?lo:x>hi?hi:x;}
static inline double linear(double db) {return exp(db*0.115129254649702284);}
static inline Biquad normalized(double b0,double b1,double b2,double a0,double a1,double a2) {
    return (Biquad){b0/a0,b1/a0,b2/a0,a1/a0,a2/a0};
}

// fil4 filters.h, same Regalia-Mitra equation written as a transfer function.
static inline Biquad bell(double f,double bw,double gain) {
    const double b=7*bw*f/sqrt(gain), k2=(1-b)/(1+b);
    const double a1=-cos(TAU*f)*(1+k2), x=.5*(gain-1)*(1-k2);
    return (Biquad){1+x,a1,k2-x,a1,k2};
}

// fil4 iir.h low and high shelves, with the original BW mapping from lv2.c.
static inline Biquad shelf(double f,double q,double gain,bool high) {
    double a=sqrt(gain), m=a-1, p=a+1, c=cos(TAU*f), t=sqrt(a)*sin(TAU*f)/q;
    if (high)
        return normalized(a*(p+m*c+t),-2*a*(m+p*c),a*(p+m*c-t),p-m*c+t,2*(m-p*c),p-m*c-t);
    return normalized(a*(p-m*c+t),2*a*(m-p*c),a*(p-m*c-t),p+m*c+t,-2*(m+p*c),p+m*c-t);
}
static inline Biquad tone(int shape,double f,double bw,double db) {
    // A centred shelf. The gain at the pivot is exactly unity. The two
    // plateaus are -db and +db, with a monotonic transition at any width.
    if(shape==3) {
        double g=linear(db);
        Biquad t=shelf(f,.7071067811865476/sqrt(1.+bw*bw),g*g,true);
        t.b0/=g; t.b1/=g; t.b2/=g;
        return t;
    }
    return shape==0 ? bell(f,bw,linear(db)) :
        shelf(f,limit(.2129+bw/2.25,.25,2),linear(db),shape==2);
}

// Exact steady-state transfer of hip_compute, including feedback and gain.
static inline Biquad highpass(double f,double res) {
    double q=limit(.7+.78*tanh(1.82*(res-.8)),0,1.6);
    double a=exp(-TAU*f), g=1+f+2*q*f, t=g*q*a*(a-1);
    return (Biquad){g*a,-2*g*a,g*a,-2*a+t,a*a-t};
}
// lop_compute has two feedback stages, two more poles and a Nyquist shelf.
static inline void lowpass(double f,double res,double rate,Biquad out[3]) {
    const double fb=limit(3*pow(res,3.20772),0,9), fs=f/sqrt(1+fb);
    const double a=1-exp(-TAU*limit(fs,.0002,.4998)), b=1-exp(-TAU*limit(.25+.5*fs,.0002,.4998));
    const double w=4*f, u=f/(.25+.5/rate+f), r=fb*(1+u*u)/(1+w*w);
    out[0]=(Biquad){a*a*(1+r),0,0,-2*(1-a)+r*a*a,(1-a)*(1-a)};
    out[1]=(Biquad){b*b,0,0,-2*(1-b),(1-b)*(1-b)};
    out[2]=shelf(1./3,.444,.5,true);
}

// Detector listens to the original signal at the selected band, never its output.
// A bell's detector is the unity-gain bandpass part of the fil4 allpass.
static inline Biquad sidechain(int shape,double f,double bw) {
    if(shape==0) {
        Biquad b=bell(f,bw,1);
        double h=.5*(1-b.a2);
        return (Biquad){h,0,-h,b.a1,b.a2};
    }
    const double c=cos(TAU*f), s=sin(TAU*f)*.7071067811865476;
    const double p=shape==1 ? (1-c)*.5 : (1+c)*.5;
    return normalized(p,shape==1?2*p:-2*p,p,1+s,-2*c,1-s);
}

// Normalized two-stage lattice. Each state update is a product of contractions,
// including during a linear interpolation of two rotation pairs. The output
// taps allow exactly the same state topology for bell, shelf and cut filters.
typedef struct { double k1,s1,k2,s2,b0,h1,h2; } Coef;
typedef struct { double x,y; } Memory;
typedef struct { Coef c,goal,step; Memory m[2]; unsigned left; } Filter;
static inline Coef lattice(Biquad b) {
    const double k1=b.a1/(1+b.a2), k2=b.a2;
    const double s1=sqrt(1-k1*k1),s2=sqrt(1-k2*k2), h=b.b2-b.b0*k2;
    return (Coef){k1,s1,k2,s2,b.b0,(b.b1-b.b0*b.a1-k1*h)/(s1*s2),h/s2};
}
static inline void aim(Filter *z,Biquad next,unsigned n) {
    z->goal=lattice(next);
    z->left=n;
    if (!n) {z->c=z->goal;return;}
#define STEP(x) z->step.x=(z->goal.x-z->c.x)/n
    STEP(k1); STEP(k2); STEP(s1); STEP(s2); STEP(b0); STEP(h1); STEP(h2);
#undef STEP
}
static inline void advance(Filter *z) {
    if(!z->left)return;
    if(!--z->left){z->c=z->goal;return;}
#define NEXT(x) z->c.x+=z->step.x
    NEXT(k1); NEXT(k2); NEXT(s1); NEXT(s2); NEXT(b0); NEXT(h1); NEXT(h2);
#undef NEXT
}
static inline double tick(const Coef *c,Memory *m,double x) {
    const double v=c->s2*x-c->k2*m->y;
    const double out=c->b0*x+c->h1*m->x+c->h2*m->y;
    m->y=c->k1*v+c->s1*m->x;
    m->x=c->s1*v-c->k1*m->x;
    return out;
}
static inline void quiet(Memory *m) {
    if(!(fabs(m->x)>1e-28))m->x=0;
    if(!(fabs(m->y)>1e-28))m->y=0;
}
