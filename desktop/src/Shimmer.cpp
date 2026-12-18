// SPDX-License-Identifier: GPL-3.0-only
#if defined(_MSC_VER) && !defined(__clang__)
#define __builtin_expect(x,y) (x)
#endif
#include "shimmizita.cpp"
void* createShimmer(double rate, float* controls) {
    auto h=desc.instantiate(&desc,rate,"",nullptr);
    if(h) for(unsigned i=4;i<16;++i) desc.connect_port(h,i,controls+i);
    return h;
}
void releaseShimmer(void* h) { desc.cleanup(h); }
void renderShimmer(void* h,float** channels,unsigned n) {
    for(unsigned i=0;i<4;++i) desc.connect_port(h,i,channels[i/2]);
    desc.run(h,n);
}
