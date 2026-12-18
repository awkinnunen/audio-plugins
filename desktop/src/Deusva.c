// SPDX-License-Identifier: GPL-3.0-only
// This translation unit also owns the learned state for AU and VST3.
#include "usva.c"
void* createDeusva(double rate, float *controls) {
    Usva* u = create(NULL,rate,"",NULL);
    if (!u) return NULL;
    for (unsigned i=2;i<PORTS;++i) connect_port(u,i,&controls[i]);
    activate(u);
    return u;
}
void releaseDeusva(void* u) { free(u); }
void renderDeusva(void* u,float* x,unsigned frames) {
    connect_port(u,IN,x); connect_port(u,OUT,x);
    run(u,frames);
}
void exportProfile(void* h,float *data) {
    Usva *u=h;
    for (unsigned i=0;i<ENERGIES;++i) data[i]=u->profile.power[i];
    data[ENERGIES]=(float)u->profile.hum;
}
void importProfile(void* h,const float *data) {
    Profile p={0};
    for (unsigned i=0;i<ENERGIES;++i)
        if (isfinite(data[i]) && data[i]>=0 && data[i]<16) p.power[i]=data[i];
    if (data[ENERGIES]>=0 && data[ENERGIES]<=63) p.hum=(unsigned)data[ENERGIES];
    publish((Usva*)h,&p);
    activate(h);
}
