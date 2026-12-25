// SPDX-License-Identifier: GPL-2.0-or-later
// Experimental conversions for the two sample-rate callers only.
// Instruments, FFT, parameter changes, release coefficients etc. use libm.
#pragma once
#include "util.h"
#include "tables.h"
#include <float.h>
_Static_assert(sizeof(float)==4&&sizeof(double)==8&&FLT_RADIX==2&&
               FLT_MANT_DIG==24&&DBL_MANT_DIG==53,"IEEE binary32/64");
static inline float trial_gain(float d){
    // Round the exponent to float exactly as in the release before range reduction.
    const float x=d*.11512925465f;
    if(!(fabsf(x)<80.f))return expf(x);
    const double z=(double)x*46.166241308446829; // 32 / ln 2
    const uint32_t j=(uint32_t)(z+(1023*32+.5));
    const uint64_t bits=((uint64_t)(j>>5)<<52)|fraction[j&31];
    double s;
    memcpy(&s,&bits,sizeof(s));
    const double r=(z-((int)j-1023*32))*.021660849392498291;
    // exp(r), |r| <= ln(2)/64.
#ifdef SHORT_POLY
    return (float)(s*(1+r*(1+r*(.5+r/6))));
#else
    return (float)(s*(1+r*(1+r*(.5+r*(1./6+r*(1./24+r/120))))));
#endif
}
static inline float trial_db(float x){
    if(!(x>1.e-5f))return -100.f;
    if(!isfinite(x))return db(x);
    uint32_t bits;
    memcpy(&bits,&x,sizeof(x));
    const int power=(int)(bits>>23)-127;
    const unsigned mantissa=bits&0x7fffff;
    const unsigned k=(mantissa+0x20000)>>18;
    bits=mantissa|0x3f800000;
    float m;
    memcpy(&m,&bits,sizeof(m));
    const double t=m*center[k].inverse-1;
    // ln(1+t), |t| <= 1/64. Adjacent powers of two use an exact centre.
#ifdef SHORT_POLY
    const double y=t*(1+t*(-.5+t*(1./3-t*.25)));
#else
    const double y=t*(1+t*(-.5+t*(1./3+t*(-.25+t*(.2-t/6)))));
#endif
    return 20.f*(float)((power*.301029995663981195+center[k].db)+y*.434294481903251828);
}
