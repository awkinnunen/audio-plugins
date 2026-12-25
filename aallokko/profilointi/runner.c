// SPDX-License-Identifier: GPL-2.0-or-later
// Reuse the LV2 host, connections and event construction from the release.
#define _GNU_SOURCE
#define main suite_main
#include "../tests/host.c"
#undef main
extern char __executable_start,etext;
static void *load_base(void *f){Dl_info a;assert(dladdr(f,&a));return a.dli_fbase;}
int main(int argc,char **argv){
    assert(argc==4);
    void *lib=dlopen(argv[1],RTLD_NOW);if(!lib){puts(dlerror());return 2;}
    const LV2_Descriptor *(*get)(uint32_t)=dlsym(lib,"lv2_descriptor");
    d=get(0);
    const unsigned n=atoi(argv[2]),rate=atoi(argv[3]);
    assert(n>0&&n<=BS);
    Host x;init(&x,rate);
    fprintf(stderr,"@MAP %p %p %p %p %p %p\n",(void *)d->run,load_base((void *)d->run),
        load_base(dlsym(lib,"expf")),load_base(dlsym(lib,"memcpy")),&__executable_start,&etext);
    float values[N_INPUTS],pcm[2*BS];
    int block=0;
    while(fread(values,sizeof(float),N_INPUTS,stdin)==N_INPUTS){
        int pos=0;
        for(int i=0;i<N_PORTS;i++)if(bounds[i].input)x.p[i]=values[pos++];
        assert(pos==N_INPUTS);
        assert(fread(pcm,sizeof(float),2*n,stdin)==2*n);
        for(unsigned j=0;j<n;j++){x.in[0][j]=pcm[j*2];x.in[1][j]=pcm[j*2+1];}
        float bins[64]={0};
        if(process(&x,n,block++%160==0)&&x.p[P_SPECTRUM])
            memcpy(bins,(unsigned char*)&x.buf+sizeof(SpectrumMessage)-8,sizeof(bins));
        for(unsigned j=0;j<n;j++){pcm[2*j]=x.out[0][j];pcm[2*j+1]=x.out[1][j];}
        assert(fwrite(pcm,sizeof(float),2*n,stdout)==2*n);
        assert(fwrite(bins,sizeof(float),64,stdout)==64);
        assert(fwrite(x.p+P_IN_METER,sizeof(float),N_METERS,stdout)==N_METERS);
    }
    finish(&x);dlclose(lib);
    return 0;
}
