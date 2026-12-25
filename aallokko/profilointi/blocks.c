// SPDX-License-Identifier: GPL-2.0-or-later
// Streaming counter for qemu-user -d in_asm,exec,nochain (OBJD-T format).
// Only guest instructions from entry of LV2 run to the return to the
// non-PIE host are counted, including PLT, libc and libm calls.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <assert.h>
enum { N=262144 };
typedef struct {unsigned long pc,count;unsigned size;} Block;
static Block table[N];
static Block *lookup(unsigned long pc){
    unsigned k=(pc>>2)%N;
    while(table[k].pc&&table[k].pc!=pc)k=(k+1)%N;
    table[k].pc=pc;
    return table+k;
}
int main(int argc,char **argv){
    assert(argc==2);
    int skip=atoi(argv[1]),calls=0,live=0;
    char line[2048];
    unsigned long run=0,plugin=0,libm=0,libc=0,host=0,end=0,sum=0;
    Block *fresh=NULL;
    unsigned size=0;
    while(fgets(line,sizeof(line),stdin)){
        if(line[0]=='0'&&line[1]=='x'){
            fresh=lookup(strtoul(line,NULL,16));size=0;
        }else if(!strncmp(line,"OBJD-T: ",8)){
            size+=strcspn(line+8,"\r\n ")/8;
        }else if(line[0]=='T'&&!strncmp(line,"Trace ",6)){
            char *p=strchr(line,'/');assert(p);
            unsigned long pc=strtoul(p+1,NULL,16);
            if(fresh){
                assert(size&&(!fresh->size||fresh->size==size));
                fresh->size=size;fresh=NULL;
            }
            if(!run)continue;
            if(pc==run){assert(!live);live=++calls>skip;sum=0;}
            if(!live)continue;
            if(pc>=host&&pc<end){
                printf("B %d %lu\n",calls-skip,sum);live=0;
            }else{
                Block *b=lookup(pc);assert(b->size);
                b->count++;sum+=b->size;
            }
        }else if(!strncmp(line,"@MAP ",5)){
            assert(sscanf(line+5,"%lx %lx %lx %lx %lx %lx",&run,&plugin,&libm,&libc,&host,&end)==6);
            printf("M %lx %lx %lx\n",plugin,libm,libc);
        }
    }
    assert(run&&!live&&calls>skip);
    for(int i=0;i<N;i++)if(table[i].count)
        printf("T %lx %u %lu\n",table[i].pc,table[i].size,table[i].count);
}
