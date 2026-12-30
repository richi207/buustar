/* Schlanke Huelle um uae4all fuer den Browser (ersetzt libretro-core). © 2026 Daniel Richner (Bruuxer - https://bruuxer.com). GNU GPL 2. */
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
static int joy=0, knopf=0, maus=0, joy2=0, knopf2=0, joy2_an=0;
extern int buttonstate[3], bu_mx, bu_my;
static int16_t ton[16384*2]; static int tonLen=0;

/* ---------- Gayle IDE Hardfile (.hdf) Controller (nur aktiv, wenn HDF geladen) ---------- */
static FILE *hdf_fp = NULL;
static int hdf_sectors = 0, hdf_has_rdb = 0, hdf_dirty = 0;
static void bu_js_hdf_io(int sec, uint8_t *buf, int wr){
  if (!hdf_fp) { if (!wr) memset(buf, 0, 512); return; }
  long off = (long)sec * 512L;
  if (fseek(hdf_fp, off, SEEK_SET) != 0) { if (!wr) memset(buf, 0, 512); return; }
  if (wr) { if (fwrite(buf, 1, 512, hdf_fp) == 512) hdf_dirty = 1; }
  else { size_t n = fread(buf, 1, 512, hdf_fp); if (n < 512) memset(buf + n, 0, 512 - n); }
}
static uae_u32 hdf_dostype = 0x444F5301;
static uae_u8 hdf_rdb[512], hdf_part[512], ide_buf[512];
static int ide_pos = 0, ide_len = 0, ide_write = 0, ide_multi_rem = 0, ide_lba_cur = 0;
static uae_u8 ide_err = 0, ide_nsect = 1, ide_sec = 1, ide_lcyl = 0, ide_hcyl = 0, ide_sel = 0xA0, ide_stat = 0x50;
static uae_u8 gayle_irq = 0, gayle_inten = 0, gayle_cfg = 0, gayle_id_cnt = 0;
static int hdf_led = 0;

static void put_be32(uae_u8 *p, int idx, uae_u32 v){ p[idx*4]=(v>>24)&255; p[idx*4+1]=(v>>16)&255; p[idx*4+2]=(v>>8)&255; p[idx*4+3]=v&255; }
static void rdb_chksum(uae_u8 *p, int nlongs){
  put_be32(p, 2, 0); uae_u32 s = 0;
  for(int i=0;i<nlongs;i++) s += ((uae_u32)p[i*4]<<24)|((uae_u32)p[i*4+1]<<16)|((uae_u32)p[i*4+2]<<8)|p[i*4+3];
  put_be32(p, 2, (uae_u32)(0 - s));
}
static void build_synth_rdb(void){
  memset(hdf_rdb, 0, 512); memset(hdf_part, 0, 512);
  int partCyls = (hdf_sectors + 31) / 32; if (partCyls < 2) partCyls = 2;
  int totCyls = partCyls + 1;
  /* RDSK at virtual block 0 (cyl 0, sec 0) */
  put_be32(hdf_rdb, 0, 0x5244534B); /* 'RDSK' */
  put_be32(hdf_rdb, 1, 64);
  put_be32(hdf_rdb, 3, 7);
  put_be32(hdf_rdb, 4, 512);
  put_be32(hdf_rdb, 5, 0x17);
  put_be32(hdf_rdb, 6, 0xFFFFFFFFu);
  put_be32(hdf_rdb, 7, 1); /* PartitionList = block 1 */
  for(int i=8;i<=15;i++) put_be32(hdf_rdb, i, 0xFFFFFFFFu);
  put_be32(hdf_rdb, 16, totCyls); put_be32(hdf_rdb, 17, 32); put_be32(hdf_rdb, 18, 1);
  put_be32(hdf_rdb, 19, 1); put_be32(hdf_rdb, 20, totCyls);
  put_be32(hdf_rdb, 32, 0); put_be32(hdf_rdb, 33, 31);
  put_be32(hdf_rdb, 34, 1); put_be32(hdf_rdb, 35, totCyls - 1); put_be32(hdf_rdb, 36, 32);
  memcpy(hdf_rdb + 160, "BUUSTAR ", 8); memcpy(hdf_rdb + 168, "VIRTUAL HD      ", 16); memcpy(hdf_rdb + 184, "1.0 ", 4);
  rdb_chksum(hdf_rdb, 64);
  /* PART at virtual block 1 (DH0: cyl 1..totCyls-1 -> sectors 32.. = HDF offset 0!) */
  put_be32(hdf_part, 0, 0x50415254); /* 'PART' */
  put_be32(hdf_part, 1, 64);
  put_be32(hdf_part, 3, 7);
  put_be32(hdf_part, 4, 0xFFFFFFFFu);
  put_be32(hdf_part, 5, 1); /* PBF_BOOTABLE */
  put_be32(hdf_part, 8, 0); /* pb_DevFlags = 0 */
  hdf_part[36] = 3; hdf_part[37] = 'D'; hdf_part[38] = 'H'; hdf_part[39] = '0';
  put_be32(hdf_part, 32, 16); /* de_TableSize */
  put_be32(hdf_part, 33, 128); /* de_SizeBlock = 512 bytes */
  put_be32(hdf_part, 35, 1); /* de_Surfaces */
  put_be32(hdf_part, 36, 1); /* de_SectorPerBlock */
  put_be32(hdf_part, 37, 32); /* de_BlocksPerTrack */
  put_be32(hdf_part, 38, 2); /* de_Reserved */
  put_be32(hdf_part, 41, 1); /* de_LowCyl */
  put_be32(hdf_part, 42, totCyls - 1); /* de_HighCyl */
  put_be32(hdf_part, 43, 30); /* de_NumBuffers */
  put_be32(hdf_part, 44, 1); /* de_BufMemType = MEMF_PUBLIC */
  put_be32(hdf_part, 45, 0x00FFFFFF); /* de_MaxTransfer */
  put_be32(hdf_part, 46, 0x7FFFFFFE); /* de_Mask */
  put_be32(hdf_part, 47, 10); /* de_BootPri > DF0 (5) */
  put_be32(hdf_part, 48, hdf_dostype);
  rdb_chksum(hdf_part, 64);
}
static int hdf_tot_sectors(void){ return hdf_has_rdb ? hdf_sectors : (((hdf_sectors + 31) / 32) + 1) * 32; }
int bu_ide_pend = 0;
void bu_ide_irq(void){ if (gayle_irq & gayle_inten & 0x80) INTREQ(0x8008); }
static void ide_raise_irq(void){ gayle_irq |= 0x80; bu_ide_pend = 35; }
static int ide_calc_lba(void){
  if (ide_sel & 0x40) return ((ide_sel & 0x0F) << 24) | (ide_hcyl << 16) | (ide_lcyl << 8) | ide_sec;
  int cyl = (ide_hcyl << 8) | ide_lcyl, hd = ide_sel & 0x0F, sc = ide_sec ? (ide_sec - 1) : 0;
  return (cyl * 1 + hd) * 32 + sc;
}
static void ide_read_vsec(int vsec){
  hdf_led = 8;
  if (!hdf_has_rdb) {
    if (vsec == 0) { memcpy(ide_buf, hdf_rdb, 512); return; }
    if (vsec == 1) { memcpy(ide_buf, hdf_part, 512); return; }
    if (vsec < 32) { memset(ide_buf, 0, 512); return; }
    bu_js_hdf_io(vsec - 32, ide_buf, 0); return;
  }
  bu_js_hdf_io(vsec, ide_buf, 0);
}
static void ide_write_vsec(int vsec){
  hdf_led = 8;
  if (!hdf_has_rdb) {
    if (vsec < 32) return;
    bu_js_hdf_io(vsec - 32, ide_buf, 1); return;
  }
  bu_js_hdf_io(vsec, ide_buf, 1);
}
static void put_id_word(int widx, uae_u16 v){ ide_buf[widx*2] = v & 0xFF; ide_buf[widx*2+1] = (v >> 8) & 0xFF; }
static void put_id_str(int widx, int nwords, const char *s){
  int sl = (int)strlen(s);
  for(int i=0;i<nwords;i++){
    char a = (i*2 < sl) ? s[i*2] : ' ', b = (i*2+1 < sl) ? s[i*2+1] : ' ';
    ide_buf[(widx+i)*2] = (uae_u8)b; ide_buf[(widx+i)*2+1] = (uae_u8)a;
  }
}
static void ide_exec_cmd(uae_u8 cmd){
  if (ide_sel & 0x10) { ide_stat = 0x00; return; } /* no slave drive */
  ide_err = 0; ide_write = 0; ide_pos = 0; ide_len = 0;
  int tot = hdf_tot_sectors(), cyls = tot / 32; if (cyls > 16383) cyls = 16383;
  switch (cmd) {
    case 0xEC: /* IDENTIFY DEVICE */
      memset(ide_buf, 0, 512);
      put_id_word(0, 0x0040); put_id_word(1, cyls); put_id_word(3, 1); put_id_word(6, 32);
      put_id_str(10, 10, "BUUSTAR001"); put_id_str(23, 4, "1.0 "); put_id_str(27, 20, "Buustar Virtual HD");
      put_id_word(47, 0x8001); put_id_word(49, 0x0200); /* LBA supported */
      put_id_word(53, 1); put_id_word(54, cyls); put_id_word(55, 1); put_id_word(56, 32);
      put_id_word(57, tot & 0xFFFF); put_id_word(58, (tot >> 16) & 0xFFFF);
      put_id_word(60, tot & 0xFFFF); put_id_word(61, (tot >> 16) & 0xFFFF);
      ide_len = 512; ide_multi_rem = 1; ide_stat = 0x58; ide_raise_irq(); break;
    case 0x20: case 0x21: case 0xC4: /* READ SECTORS / READ MULTIPLE */
      ide_lba_cur = ide_calc_lba(); ide_multi_rem = ide_nsect ? ide_nsect : 256;
      ide_read_vsec(ide_lba_cur); ide_len = 512; ide_stat = 0x58; ide_raise_irq(); break;
    case 0x30: case 0x31: case 0xC5: /* WRITE SECTORS / WRITE MULTIPLE */
      ide_lba_cur = ide_calc_lba(); ide_multi_rem = ide_nsect ? ide_nsect : 256;
      ide_len = 512; ide_write = 1; ide_stat = 0x58; break;
    case 0x10: case 0x70: case 0x91: case 0xC6: case 0xE0: case 0xE1: case 0xE5: case 0xE7: case 0xEF:
      ide_stat = 0x50; ide_raise_irq(); break;
    case 0x90: ide_err = 0x01; ide_stat = 0x50; ide_raise_irq(); break;
    default: ide_err = 0x04; ide_stat = 0x51; ide_raise_irq(); break;
  }
}
static uae_u8 ide_reg_read(int reg, int alt){
  if (ide_sel & 0x10) return 0x00;
  if (alt) return ide_stat;
  switch (reg) {
    case 1: return ide_err;
    case 2: return ide_nsect;
    case 3: return ide_sec;
    case 4: return ide_lcyl;
    case 5: return ide_hcyl;
    case 6: return ide_sel;
    case 7: gayle_irq &= ~0x80; return ide_stat;
    default: return 0;
  }
}
static void ide_reg_write(int reg, int alt, uae_u8 v){
  if (alt) { if (v & 4) { ide_err = 1; ide_nsect = 1; ide_sec = 1; ide_lcyl = 0; ide_hcyl = 0; ide_stat = 0x50; ide_len = 0; } return; }
  switch (reg) {
    case 1: break;
    case 2: ide_nsect = v; break;
    case 3: ide_sec = v; break;
    case 4: ide_lcyl = v; break;
    case 5: ide_hcyl = v; break;
    case 6: ide_sel = v; break;
    case 7: ide_exec_cmd(v); break;
  }
}
static uae_u16 ide_data_read(void){
  if (ide_pos >= ide_len) return 0;
  uae_u16 w = ((uae_u16)ide_buf[ide_pos] << 8) | ide_buf[ide_pos + 1];
  ide_pos += 2;
  if (ide_pos >= ide_len) {
    ide_pos = 0;
    if (--ide_multi_rem > 0) { ide_lba_cur++; ide_read_vsec(ide_lba_cur); ide_stat = 0x58; ide_raise_irq(); }
    else { ide_len = 0; ide_stat = 0x50; }
  }
  return w;
}
static void ide_data_write(uae_u16 w){
  if (!ide_write || ide_pos >= ide_len) return;
  ide_buf[ide_pos] = (w >> 8) & 0xFF; ide_buf[ide_pos + 1] = w & 0xFF;
  ide_pos += 2;
  if (ide_pos >= ide_len) {
    ide_pos = 0; ide_write_vsec(ide_lba_cur);
    if (--ide_multi_rem > 0) { ide_lba_cur++; ide_stat = 0x58; ide_raise_irq(); }
    else { ide_len = 0; ide_write = 0; ide_stat = 0x50; ide_raise_irq(); }
  }
}
static uae_u32 REGPARAM2 gayle_bget(uaecptr a){
  a &= 0xFFFF;
  if (a >= 0x8000 && a < 0x9000) return gayle_irq & 0x80;
  if (a >= 0x9000 && a < 0xA000) return gayle_irq;
  if (a >= 0xA000 && a < 0xB000) return gayle_inten;
  if (a >= 0xB000 && a < 0xC000) return gayle_cfg;
  if (a < 0x4000) return ide_reg_read((a >> 2) & 7, (a & 0x1000) != 0);
  return 0xFF;
}
static uae_u32 REGPARAM2 gayle_wget(uaecptr a){
  a &= 0xFFFF;
  if (a < 0x4000 && ((a >> 2) & 7) == 0 && !(a & 0x1000)) return ide_data_read();
  return (gayle_bget(a) << 8) | gayle_bget(a + 1);
}
static uae_u32 REGPARAM2 gayle_lget(uaecptr a){ return (gayle_wget(a) << 16) | gayle_wget(a + 2); }
static void REGPARAM2 gayle_bput(uaecptr a, uae_u32 v){
  a &= 0xFFFF; v &= 0xFF;
  if (a >= 0x9000 && a < 0xA000) { gayle_irq &= v; return; }
  if (a >= 0xA000 && a < 0xB000) { gayle_inten = v; if (gayle_irq & gayle_inten & 0x80) INTREQ(0x8008); return; }
  if (a >= 0xB000 && a < 0xC000) { gayle_cfg = v; return; }
  if (a < 0x4000) ide_reg_write((a >> 2) & 7, (a & 0x1000) != 0, (uae_u8)v);
}
static void REGPARAM2 gayle_wput(uaecptr a, uae_u32 v){
  a &= 0xFFFF;
  if (a < 0x4000 && ((a >> 2) & 7) == 0 && !(a & 0x1000)) { ide_data_write((uae_u16)v); return; }
  gayle_bput(a, (v >> 8) & 0xFF); gayle_bput(a + 1, v & 0xFF);
}
static void REGPARAM2 gayle_lput(uaecptr a, uae_u32 v){ gayle_wput(a, (v >> 16) & 0xFFFF); gayle_wput(a + 2, v & 0xFFFF); }
static uae_u32 REGPARAM2 gayle_id_bget(uaecptr a){
  if ((a & 0xF000) == 0x1000) { uae_u8 r = (gayle_id_cnt < 8 && (0xD0 & (0x80 >> gayle_id_cnt))) ? 0x80 : 0x00; gayle_id_cnt++; return r; }
  return custom_bank.bget(a);
}
static uae_u32 REGPARAM2 gayle_id_wget(uaecptr a){
  if ((a & 0xF000) == 0x1000) return (gayle_id_bget(a) << 8) | gayle_id_bget(a + 1);
  return custom_bank.wget(a);
}
static uae_u32 REGPARAM2 gayle_id_lget(uaecptr a){
  if ((a & 0xF000) == 0x1000) return (gayle_id_wget(a) << 16) | gayle_id_wget(a + 2);
  return custom_bank.lget(a);
}
static void REGPARAM2 gayle_id_bput(uaecptr a, uae_u32 v){ if ((a & 0xF000) == 0x1000) gayle_id_cnt = 0; else custom_bank.bput(a, v); }
static void REGPARAM2 gayle_id_wput(uaecptr a, uae_u32 v){ if ((a & 0xF000) == 0x1000) gayle_id_cnt = 0; else custom_bank.wput(a, v); }
static void REGPARAM2 gayle_id_lput(uaecptr a, uae_u32 v){ if ((a & 0xF000) == 0x1000) gayle_id_cnt = 0; else custom_bank.lput(a, v); }
static int REGPARAM2 gayle_check(uaecptr a, uae_u32 s){ (void)a; (void)s; return 0; }
extern uae_u8 *REGPARAM2 default_xlate(uaecptr a);
addrbank bu_gayle_bank = { gayle_lget, gayle_wget, gayle_bget, gayle_lput, gayle_wput, gayle_bput, default_xlate, gayle_check, NULL };
addrbank bu_gayle_id_bank = { gayle_id_lget, gayle_id_wget, gayle_id_bget, gayle_id_lput, gayle_id_wput, gayle_id_bput, default_xlate, gayle_check, NULL };
int bu_hdf_aktiv(void){ return hdf_sectors > 0; }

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
static unsigned int joy_encode(int j){
  int up=j&1,down=(j>>1)&1,left=(j>>2)&1,right=(j>>3)&1;
  if(left)up=!up; if(right)down=!down;
  return down|(right<<1)|(up<<8)|(left<<9);
}
void read_joystick(int nr,unsigned int*dir,int*button){
  *dir=0;*button=0;
  if(nr){
    if(joy2_an){ *dir=joy_encode(joy2); *button=knopf2|(maus&1); buttonstate[2]=(maus>>1)&1; return; }
    *button=maus&1; buttonstate[2]=(maus>>1)&1; return;
  }
  *dir=joy_encode(joy); *button=knopf;
}
void retro_audiocb(signed short*b,int n){
  if(n<=0)return; if(tonLen+n>16384)n=16384-tonLen;
  memcpy(ton+tonLen*2,b,n*4); tonLen+=n;
}
static char ser[32768]; static int serN=0;
void bu_seriell(unsigned v){char c=v&0xff; if(serN<32767)ser[serN++]=c;}
extern int bu_zusatz, bu_fastkb, bu_aga; extern int bu_zinfo(void*,int); extern void*bu_laufwerk(int); extern int bu_wechselt(int);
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
EMSCRIPTEN_KEEPALIVE void bu_fast(int kb){bu_fastkb=kb;}
EMSCRIPTEN_KEEPALIVE void bu_aga_set(int an){bu_aga=an?1:0;}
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
EMSCRIPTEN_KEEPALIVE void bu_bild(void){ bu_nr++; tonLen=0; if(hdf_led>0)hdf_led--; m68k_go(1); if(bu_nr==1)bu_aros_kbd_platz(); flush_audio(); DISK_GUI_change(); feld(); lagePruefen(); querPruefen(); }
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
EMSCRIPTEN_KEEPALIVE void bu_joy2(int d,int k,int an){joy2=d;knopf2=k;joy2_an=an;}
EMSCRIPTEN_KEEPALIVE void bu_hdf(const char*path){
  if(hdf_fp){ fclose(hdf_fp); hdf_fp=NULL; }
  hdf_sectors=0; hdf_has_rdb=0; hdf_dirty=0;
  if(!path || !*path) return;
  hdf_fp=fopen(path,"r+b"); if(!hdf_fp) hdf_fp=fopen(path,"rb");
  if(!hdf_fp) return;
  fseek(hdf_fp, 0, SEEK_END); long sz=ftell(hdf_fp); fseek(hdf_fp, 0, SEEK_SET);
  if(sz < 1024){ fclose(hdf_fp); hdf_fp=NULL; return; }
  uae_u8 hdr[4]={0,0,0,0}; fread(hdr, 1, 4, hdf_fp); fseek(hdf_fp, 0, SEEK_SET);
  uae_u32 magic = ((uae_u32)hdr[0]<<24)|((uae_u32)hdr[1]<<16)|((uae_u32)hdr[2]<<8)|hdr[3];
  hdf_sectors = (int)(sz / 512);
  hdf_has_rdb = (magic == 0x5244534Bu) ? 1 : 0; /* 'RDSK' */
  hdf_dostype = ((magic & 0xFFFFFF00u) == 0x444F5300u) ? magic : 0x444F5301u;
  ide_pos=ide_len=ide_write=ide_multi_rem=ide_lba_cur=0; ide_stat=0x50; ide_err=0; ide_sel=0xA0; gayle_irq=gayle_inten=gayle_cfg=gayle_id_cnt=0;
  if(!hdf_has_rdb) build_synth_rdb();
}
EMSCRIPTEN_KEEPALIVE int bu_hdf_dirty(int clear){ int d=hdf_dirty; if(clear){ if(hdf_fp)fflush(hdf_fp); hdf_dirty=0; } return d; }
EMSCRIPTEN_KEEPALIVE void bu_maus(int dx,int dy,int l,int r){bu_mx+=dx;bu_my+=dy;maus=l|(r<<1);}
EMSCRIPTEN_KEEPALIVE void bu_disk(int lw,const char*name){ disk_insert(lw,name); }
EMSCRIPTEN_KEEPALIVE void*bu_diskmem(int lw){return bu_laufwerk(lw);}
EMSCRIPTEN_KEEPALIVE int bu_diskinfo(int lw,int was){return was==3?bu_wechselt(lw):bu_zinfo(bu_laufwerk(lw),was);}
EMSCRIPTEN_KEEPALIVE int bu_oben(void){return oben-26;}
EMSCRIPTEN_KEEPALIVE int bu_sicht(void){return sicht;}
EMSCRIPTEN_KEEPALIVE int bu_links(void){return links-56;}
EMSCRIPTEN_KEEPALIVE int bu_schau(void){return breit;}
EMSCRIPTEN_KEEPALIVE int bu_motor(void){return gui_data.drive_motor[0]|(gui_data.drive_motor[1]<<1)|(hdf_led?4:0);}
EMSCRIPTEN_KEEPALIVE int bu_spur(int l){return gui_data.drive_track[l];}
EMSCRIPTEN_KEEPALIVE void bu_chip(int kb){chipkb=kb;}
} extern void bu_set_cpu_level(int lvl); extern "C" {
EMSCRIPTEN_KEEPALIVE void bu_cpu(int lvl){bu_set_cpu_level(lvl);}
EMSCRIPTEN_KEEPALIVE void bu_reset(void){uae_reset();}
static void bu_aros_taste(int c,int an){
  if(!extendedkickmemory||(unsigned)c>=128)return;
  uaecptr exec=get_long(4);
  if((exec<0x400||exec>=0x200000)&&(exec<0xC00000||exec>=0xD00000)&&!(allocated_fastmem&&exec>=0x200000&&exec<0x200000+allocated_fastmem))return;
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
