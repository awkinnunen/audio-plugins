// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include <math.h>
#include <stdbool.h>
#include <stdint.h>
#include <string.h>
#define TAU 6.2831853071795864769
static inline double limit(double x,double lo,double hi){return x<lo?lo:x>hi?hi:x;}
static inline float lin(float x){return expf(x*.11512925465f);}
static inline float db(float x){return x>1e-5f?20.f*log10f(x):-100.f;}
static inline float zap(float x){return fabsf(x)<1e-25f?0.f:x;}
static inline float follow(float v,float target,float k){
    const float d=target-v;
    if(fabsf(d)<1.e-7f)return target;
    return v+k*d;
}
// Slow gain recovery can be smaller than one float ULP. Retain the
// fractional remainder instead of snapping to a still-moving target.
static inline double smooth_db(double v,float target,float k){
    const double d=target-v;
    return fabs(d)<1e-8?target:v+k*d;
}
