/* Platzhalter: nur unkomprimierte Dateien, genuegt fuer die Messung. */
#ifndef MINI_ZLIB_H
#define MINI_ZLIB_H
#include <stdio.h>
typedef unsigned char Bytef; typedef unsigned long uLongf; typedef unsigned long uLong; typedef FILE* gzFile;
#define Z_BEST_COMPRESSION 9
#define Z_OK 0
static inline gzFile gzopen(const char*n,const char*m){return fopen(n,"rb");}
static inline long gzseek(gzFile f,long o,int w){fseek(f,o,w);return ftell(f);}
static inline long gztell(gzFile f){return ftell(f);}
static inline int gzread(gzFile f,void*b,unsigned l){return (int)fread(b,1,l,f);}
static inline int gzclose(gzFile f){return fclose(f);}
static inline int compress2(Bytef*,uLongf*,const Bytef*,uLong,int){return -1;}
static inline int uncompress(Bytef*,uLongf*,const Bytef*,uLong){return -1;}
#endif
