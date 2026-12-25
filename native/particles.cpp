// Original deterministic debris velocity bank. No third party assets or libraries.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <stdint.h>
static uint32_t state=1729;
static double next(){state=1664525u*state+1013904223u;return double(state)/4294967296.0;}
int main(int argc,char**argv){
 if(argc>1)state=uint32_t(strtoul(argv[1],nullptr,10));
 printf("{\"generator\":\"After Hours C++ particle baker\",\"gravity\":9.81,\"particles\":[");
 for(int i=0;i<64;i++){
  const double angle=next()*6.283185307179586,speed=.4+next()*1.8;
  const double vx=cos(angle)*speed,vy=.6+next()*2.2,vz=(next()-.5)*.8;
  // Flight time to a ground plane 1.15 units below the impact.
  const double flight=(vy+sqrt(vy*vy+2*9.81*1.15))/9.81;
  printf("%s{\"vx\":%.6f,\"vy\":%.6f,\"vz\":%.6f,\"flight\":%.6f,\"bounce\":%.6f,\"size\":%.6f}",i?",":"",vx,vy,vz,flight,.18+next()*.22,.02+next()*.03);
 }
 puts("]}");return 0;
}
