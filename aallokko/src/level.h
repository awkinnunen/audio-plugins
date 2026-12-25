// SPDX-License-Identifier: GPL-2.0-or-later
// Two sample-rate conversions only. Keep the system library for control
// changes, ordinary meters, the spectrum and the reference build.
#pragma once
#include "util.h"
#ifdef AALLOKKO_TABLE_MATH
#include "level_tables.h"
#include <float.h>
_Static_assert(sizeof(float)==4&&sizeof(double)==8&&FLT_RADIX==2&&
               FLT_MANT_DIG==24&&DBL_MANT_DIG==53,"IEEE binary32/64");
static inline float sample_gain(float d){
    // Keep the original float input to expf. Round the base-2 exponent
    // to the nearest multiple of 1/32 before approximating the remainder.
    const float x=d*.11512925465f;
    if(!(fabsf(x)<80.f))return expf(x);
    // j combines the biased binary exponent with a five-bit table index.
    const double z=(double)x*46.166241308446829; // 32 / ln 2
    const uint32_t j=(uint32_t)(z+(1023*32+.5));
    const uint64_t bits=((uint64_t)(j>>5)<<52)|gain_fraction[j&31];
    double s;
    memcpy(&s,&bits,sizeof(s));
    const double r=(z-((int)j-1023*32))*.021660849392498291;
    // exp(r), |r| <= ln(2)/64.
    return (float)(s*(1+r*(1+r*(.5+r*(1./6)))));
}
static inline float sample_db(float x){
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
    const double t=m*level_center[k].inverse-1;
    // ln(1+t), |t| <= 1/64. Adjacent powers of two use an exact centre.
    const double y=t*(1+t*(-.5+t*(1./3-t*.25)));
    return 20.f*(float)((power*.301029995663981195+level_center[k].db)+y*.434294481903251828);
}
#elif defined(AALLOKKO_BASE2_MATH)
// 1 / (20*log10(2)) and 20*log10(2). Leave display values on the original dB scale.
static inline float sample_gain(float d){return exp2f(d*.166096404744f);}
static inline float sample_db(float x){return x>1.e-5f?6.02059991328f*log2f(x):-100.f;}
#else
static inline float sample_gain(float d){return lin(d);}
static inline float sample_db(float x){return db(x);}
#endif
