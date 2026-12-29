/* Schlanke Huelle um uae4all fuer den Browser (ersetzt libretro-core). GPL-2. */
#include <emscripten.h>
#include <string.h>
#include <stdio.h>
#include <stdint.h>
#include <sys/time.h>
#include "sysconfig.h"
#include "sysdeps.h"
#include "config.h"
#include "uae.h"
#include "options.h"
#include "memory.h"
#include "custom.h"
#include "keyboard.h"
#include "keybuf.h"
#include "disk.h"
#include "gui.h"
#include "m68k/m68k_intrf.h"

extern char *gfx_mem; extern char uae4all_image_file[128]; extern char extfile[64];
extern int mainMenu_throttle, mainMenu_frameskip, mainMenu_autosave, mainMenu_sound, uae4all_keystate[256];
extern void flush_audio(void); extern void DISK_GUI_change(void);
unsigned int retrow=PREFS_GFX_WIDTH, retroh=PREFS_GFX_HEIGHT;
int second_joystick_enable=0, pauseg=0;

static int chipkb=1024;
static int joy=0, knopf=0, maus=0;
extern int buttonstate[3], bu_mx, bu_my;
static int16_t ton[16384*2]; static int tonLen=0;

long GetTicks(void){struct timeval t;gettimeofday(&t,0);return t.tv_sec*1000000+t.tv_usec;}
void init_joystick(void){} void close_joystick(void){}
void Draw_text(char*,int,int,unsigned int,unsigned int,int,int,int,const char*,...){}
void Retro_Msg(const char*m){printf("Hinweis: %s\n",m);}
void update_prefs_retrocfg(void){
  strcpy(romfile,"/kick.rom");
  FILE*f=fopen("/ext.rom","rb"); if(f){fclose(f);strcpy(extfile,"/ext.rom");}
  prefs_chipmem_size=chipkb*1024;
  strcpy(uae4all_image_file,"/df0.adf"); strcpy(prefs_df[0],"/df0.adf");
}
void read_joystick(int nr,unsigned int*dir,int*button){
  *dir=0;*button=0; if(nr){ *button=maus&1; buttonstate[2]=(maus>>1)&1; return; }
  int up=joy&1,down=(joy>>1)&1,left=(joy>>2)&1,right=(joy>>3)&1;
  if(left)up=!up; if(right)down=!down;
  *dir=down|(right<<1)|(up<<8)|(left<<9); *button=knopf;
}
void retro_audiocb(signed short*b,int n){
  if(n<=0)return; if(tonLen+n>16384)n=16384-tonLen;
  memcpy(ton+tonLen*2,b,n*4); tonLen+=n;
}
static char ser[32768]; static int serN=0;
void bu_seriell(unsigned v){char c=v&0xff; if(serN<32767)ser[serN++]=c;}
extern int bu_zusatz; extern int bu_zinfo(void*,int); extern void*bu_laufwerk(int); extern int bu_wechselt(int);
unsigned long bu_nr=0;
extern "C" { static void feld(void); }
/* Ausschnitt: normal 256 Zeilen ab Zeile 44. Spiele, die frueher anfangen oder mehr Zeilen nutzen (Solid Gold), bekommen ihren eigenen. Wechselt erst nach 25 ruhigen Bildern. */
extern int bu_erst,bu_letzt; static int oben=44,sicht=256,neuO=44,neuS=256,lageSeit=0;
static void lagePruefen(void){int e=bu_erst,l=bu_letzt;bu_erst=999;bu_letzt=0;if(l-e<100)return;if(e<26)e=26;if(l>311)l=311;int o=44,h=l-e+1,n=256;
  if(h>256){n=h;o=e;}else if(e<44)o=e;else if(l>299)o=l-255<e?l-255:e;
  if(o+n>312)o=312-n;if(o!=neuO||n!=neuS){neuO=o;neuS=n;lageSeit=0;}else if(++lageSeit>=25){oben=o;sicht=n;}}
/* Dasselbe quer: normal 320 Punkte ab Lage 72, bei breiterem Bild (Arkanoid) bis 352 ab Lage 56 */
extern int bu_li,bu_re; static int links=72,breit=320,neuL=72,neuB=320,querSeit=0;
static void querPruefen(void){int l=bu_li,r=bu_re;bu_li=999;bu_re=0;if(r-l<100)return;l=l<70?(l<56?56:l&~1):72;r=r>395?(r>408?408:(r+1)&~1):392;int n=r-l;
  if(l!=neuL||n!=neuB){neuL=l;neuB=n;querSeit=0;}else if(++querSeit>=25){links=l;breit=n;}}
extern "C" {
EMSCRIPTEN_KEEPALIVE void bu_speicher(int kb){bu_zusatz=kb;}
EMSCRIPTEN_KEEPALIVE char*bu_ser(void){ser[serN]=0;return ser;}
EMSCRIPTEN_KEEPALIVE void bu_start(int tempo,int auslassen){
  mainMenu_throttle=tempo; mainMenu_frameskip=auslassen; mainMenu_autosave=0; /* sonst loescht uae4all den Merker "beschrieben", bevor die Seite die Diskette sichert */
  char*a[]={(char*)"uae4all"}; real_main(1,a); quit_program=2;
}
extern uae_u8 *extendedkickmemory, *kickmemory;
static void bu_aros_kbd_platz(void){
  /* keyboard.device in AROS mit 0x160 statt 0xA8 Bytes anlegen (inkl. ROM-Pruefsumme bei 0x7ffe8), damit Blitz Basic 2 bei +0x106/+0x136 seine Tastenmatrix findet */
  if(extendedkickmemory&&kickmemory&&memcmp(kickmemory+0x2c715,"keyboard.device",16)==0&&kickmemory[0x2c748]==0&&kickmemory[0x2c749]==0xa8&&kickmemory[0x7ffe8]==0x5b&&kickmemory[0x7ffe9]==0x7e){
    kickmemory[0x2c748]=0x01;kickmemory[0x2c749]=0x60;kickmemory[0x7ffe8]=0x5a;kickmemory[0x7ffe9]=0xc6;}
}
EMSCRIPTEN_KEEPALIVE void bu_bild(void){ bu_nr++; tonLen=0; m68k_go(1); if(bu_nr==1)bu_aros_kbd_platz(); flush_audio(); DISK_GUI_change(); feld(); lagePruefen(); querPruefen(); }
EMSCRIPTEN_KEEPALIVE char*bu_pixel(void){return gfx_mem;}
/* Feines Bild: 640 breit bei Hires-Zeilen, bei Zeilensprung zusaetzlich 512 Zeilen aus beiden Halbbildern. 0 = normales Bild (bu_pixel) genuegt. */
#define BH PREFS_GFX_HEIGHT
#define BB PREFS_GFX_WIDTH
} extern uint16_t bu_feinbild[BH][BB]; extern char bu_feinzeile[BH]; int bu_lace; extern "C" {
static uint16_t halb[2][BH][BB*2], voll[BH*2][BB*2]; static int laceSeit;
static void zeilen(uint16_t (*z)[BB*2]){for(int y=0;y<BH;y++){const uint16_t*a=(uint16_t*)gfx_mem+y*BB,*b=bu_feinzeile[y]?bu_feinbild[y]:a;uint32_t*q=(uint32_t*)z[y];for(int x=0;x<BB;x++)q[x]=a[x]|((uint32_t)b[x]<<16);}}
static void feld(void){if(!bu_lace){laceSeit=0;return;}zeilen(halb[bu_lace-1]);if(laceSeit<2)laceSeit++;}
EMSCRIPTEN_KEEPALIVE int bu_feinhoehe(void){return laceSeit>1?BH*2:BH;}
EMSCRIPTEN_KEEPALIVE uint16_t*bu_fein(void){
  if(laceSeit>1){for(int y=0;y<BH;y++){memcpy(voll[2*y],halb[0][y],BB*4);memcpy(voll[2*y+1],halb[1][y],BB*4);}return voll[0];}
  int n=0;for(int y=0;y<BH;y++)n+=bu_feinzeile[y];if(!n)return 0;zeilen(voll);return voll[0];}
EMSCRIPTEN_KEEPALIVE int bu_breite(void){return PREFS_GFX_WIDTH;}
EMSCRIPTEN_KEEPALIVE int bu_hoehe(void){return PREFS_GFX_HEIGHT;}
EMSCRIPTEN_KEEPALIVE int16_t*bu_ton(void){return ton;}
EMSCRIPTEN_KEEPALIVE int bu_tonlen(void){return tonLen;}
EMSCRIPTEN_KEEPALIVE void bu_joy(int d,int k){joy=d;knopf=k;}
EMSCRIPTEN_KEEPALIVE void bu_maus(int dx,int dy,int l,int r){bu_mx+=dx;bu_my+=dy;maus=l|(r<<1);}
EMSCRIPTEN_KEEPALIVE void bu_disk(int lw,const char*name){ disk_insert(lw,name); }
EMSCRIPTEN_KEEPALIVE void*bu_diskmem(int lw){return bu_laufwerk(lw);}
EMSCRIPTEN_KEEPALIVE int bu_diskinfo(int lw,int was){return was==3?bu_wechselt(lw):bu_zinfo(bu_laufwerk(lw),was);}
EMSCRIPTEN_KEEPALIVE int bu_oben(void){return oben-26;}
EMSCRIPTEN_KEEPALIVE int bu_sicht(void){return sicht;}
EMSCRIPTEN_KEEPALIVE int bu_links(void){return links-56;}
EMSCRIPTEN_KEEPALIVE int bu_schau(void){return breit;}
EMSCRIPTEN_KEEPALIVE int bu_motor(void){return gui_data.drive_motor[0]|(gui_data.drive_motor[1]<<1);}
EMSCRIPTEN_KEEPALIVE int bu_spur(int l){return gui_data.drive_track[l];}
EMSCRIPTEN_KEEPALIVE void bu_chip(int kb){chipkb=kb;}
EMSCRIPTEN_KEEPALIVE void bu_reset(void){uae_reset();}
static void bu_aros_taste(int c,int an){
  if(!extendedkickmemory||(unsigned)c>=128)return;
  uaecptr exec=get_long(4);
  if((exec<0x400||exec>=0x200000)&&(exec<0xC00000||exec>=0xD00000))return;
  for(uaecptr n=get_long(exec+0x15e),g=0;n&&g<32;g++){
    uaecptr s=get_long(n);if(!s)break;uaecptr nm=get_long(n+10);
    if(nm&&get_long(nm)==0x6b657962&&get_long(nm+4)==0x6f617264){
      if(get_word(n+18)>=0x146){const int offs[2]={0x106,0x136};for(int k=0;k<2;k++){uaecptr b=n+offs[k]+(c>>3);uae_u8 v=get_byte(b);put_byte(b,an?(v|(1<<(c&7))):(v&~(1<<(c&7))));}}
      break;}
    n=s;}}
EMSCRIPTEN_KEEPALIVE void bu_taste(int c,int an){uae4all_keystate[c]=an;record_key((c<<1)|(an?0:1));bu_aros_taste(c,an);}
EMSCRIPTEN_KEEPALIVE unsigned bu_peek(unsigned a){return get_long(a);}
#ifdef BU_SPUR2
static struct{int b,art;unsigned pc,adr,wert;}merk[65536];static unsigned merkn;int merkbild;
void bu_merk(int art,unsigned adr,unsigned wert){unsigned pc=_68k_getpc();if(merkn){auto&l=merk[(merkn-1)&65535];if(l.art==art&&l.pc==pc&&l.adr==adr)return;}merk[merkn++&65535]={merkbild,art,pc,adr,wert};}
EMSCRIPTEN_KEEPALIVE void bu_merkbild(int b){merkbild=b;}
EMSCRIPTEN_KEEPALIVE void bu_merkliste(int n){for(unsigned i=merkn>(unsigned)n?merkn-n:0;i<merkn;i++){auto&m=merk[i&65535];printf("%d %06x %s %03x %04x\n",m.b,m.pc,((const char*[]){"","REG","wA","wB","rA","rB"})[m.art],m.adr,m.wert&0xffff);}fflush(stdout);}
#endif
EMSCRIPTEN_KEEPALIVE int bu_sr(void){return (uae_regs.s?0x2000:0)|(uae_regs.intmask<<8)|(uae_regs.stopped?1:0);}
EMSCRIPTEN_KEEPALIVE unsigned bu_reg(int n){return n<8?_68k_dreg(n):_68k_areg(n-8);}
EMSCRIPTEN_KEEPALIVE unsigned bu_pc(void){return _68k_getpc();}
}
