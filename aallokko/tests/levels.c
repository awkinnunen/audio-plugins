// SPDX-License-Identifier: GPL-2.0-or-later
// Check both conversions at each lookup boundary and across the signal range.
#include "level.h"
#include <assert.h>
#include <stdio.h>
#if !defined(AALLOKKO_TABLE_MATH) && !defined(AALLOKKO_BASE2_MATH)
#error This test requires one of the optimised conversion paths
#endif
static float gain_error,db_error;
static unsigned count;
static void check_gain(float d){
    const float v=sample_gain(d),ref=lin(d);
    assert(v>0&&isfinite(v)&&ref>0);
    gain_error=fmaxf(gain_error,fabsf(v-ref)/ref);
    assert(sample_gain(nextafterf(d,-INFINITY))<=v);
    assert(sample_gain(nextafterf(d,INFINITY))>=v);
    count++;
}
static void check_db(float x){
    const float v=sample_db(x);
    assert(isfinite(v));
    db_error=fmaxf(db_error,fabsf(v-db(x)));
    assert(sample_db(nextafterf(x,-INFINITY))<=v);
    assert(sample_db(nextafterf(x,INFINITY))>=v);
    count++;
}
int main(void){
    assert(sample_gain(0)==1&&sample_db(1)==0);
    assert(sample_db(0)==-100&&sample_db(1.e-5f)==-100&&sample_db(-1)==-100);
    assert(sample_db(NAN)==db(NAN)&&isinf(sample_db(INFINITY)));
#ifdef AALLOKKO_TABLE_MATH
    // Both out-of-table inputs must take the original library path.
    assert(sample_gain(-710)==lin(-710)&&sample_gain(710)==lin(710));
#else
    check_gain(-710);check_gain(710);
#endif
    assert(isnan(sample_gain(NAN)));
    for(int e=-17;e<=40;e++){
        for(int i=0;i<32;i++)check_db(ldexpf(1.f+(i+.5f)/32,e));
        check_db(ldexpf(1.f,e));
    }
    for(int i=-1900;i<=600;i++){
        const float d=(float)((i+.5)*.021660849392498291/.11512925465f);
        check_gain(d);
    }
    uint32_t seed=1234567;
    for(int i=0;i<250000;i++){
        seed=1664525u*seed+1013904223u;
        check_gain((float)(-360.+460.*seed/4294967296.));
        seed=1664525u*seed+1013904223u;
        const uint32_t bits=((110+(seed%58))<<23)|(seed&0x7fffff);
        float x;memcpy(&x,&bits,sizeof(x));check_db(x);
    }
    printf("PASS %u conversions monotone around samples, max gain relative error %.9g, max dB error %.9g\n",
           count,gain_error,db_error);
#ifdef AALLOKKO_TABLE_MATH
    assert(gain_error<3.e-7f);
#else
    assert(gain_error<5.e-6f);
#endif
    assert(db_error<5.e-5f);
}
