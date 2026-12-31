/* Modified by Bruuxer for Buustar, December 2026: leave the CPU loop once per frame, crash guard, selectable 68EC020 mode, AROS compatibility shims (LVO base, WaitBOVP, native BltBitMap, InitResident, OOP & reset guards). GNU GPL 2. */
 /*
  * UAE - The Un*x Amiga Emulator
  *
  * MC68000 emulation
  *
  * (c) 1995 Bernd Schmidt
  */

#include "sysconfig.h"
#include "sysdeps.h"
#include "debug_uae4all.h"
#include "config.h"
#include "uae.h"
#include "options.h"
#include "events.h"
#include "memory.h"
#include "custom.h"
#include "autoconf.h"
#include "ersatz.h"
#include "gui.h"
#include "savestate.h"
#include "blitter.h"

#include "m68k/debug_m68k.h"
#include "compiler.h"

int m68k_speed=5;
int bu_cpu_level=0;
static int bu_cpufunctbl_ready=0;
int next_positions[512];
int *next_vpos=&next_positions[0];

static unsigned int2doint=0;

#ifdef DEBUG_UAE4ALL
#if !defined(START_DEBUG) || START_DEBUG==0 
int DEBUG_AHORA=1;
#else
int DEBUG_AHORA=0;
#endif
FILE *DEBUG_STR_FILE=NULL;
#endif

// #define DEBUG_INTERRUPTS_EXTRA

#ifdef DEBUG_UAE4ALL
void guarda(void)
{
	unsigned long ciclo=get_cycles();
	unsigned pc=_68k_getpc();
	unsigned sr=make_a_sr();
	unsigned a0=_68k_areg(0);
	unsigned a1=_68k_areg(1);
	unsigned a2=_68k_areg(2);
	unsigned a3=_68k_areg(3);
	unsigned a4=_68k_areg(4);
	unsigned a5=_68k_areg(5);
	unsigned a6=_68k_areg(6);
	unsigned a7=_68k_areg(7);
	unsigned d0=_68k_dreg(0);
	unsigned d1=_68k_dreg(1);
	unsigned d2=_68k_dreg(2);
	unsigned d3=_68k_dreg(3);
	unsigned d4=_68k_dreg(4);
	unsigned d5=_68k_dreg(5);
	unsigned d6=_68k_dreg(6);
	unsigned d7=_68k_dreg(7);

	FILE *f=fopen("/tmp/uae4all_guarda","wb");
	fwrite((void *)&pc,sizeof(unsigned),1,f);
	fwrite((void *)&sr,sizeof(unsigned),1,f);
	fwrite((void *)&a0,sizeof(unsigned),1,f);
	fwrite((void *)&a1,sizeof(unsigned),1,f);
	fwrite((void *)&a2,sizeof(unsigned),1,f);
	fwrite((void *)&a3,sizeof(unsigned),1,f);
	fwrite((void *)&a4,sizeof(unsigned),1,f);
	fwrite((void *)&a5,sizeof(unsigned),1,f);
	fwrite((void *)&a6,sizeof(unsigned),1,f);
	fwrite((void *)&a7,sizeof(unsigned),1,f);
	fwrite((void *)&d0,sizeof(unsigned),1,f);
	fwrite((void *)&d1,sizeof(unsigned),1,f);
	fwrite((void *)&d2,sizeof(unsigned),1,f);
	fwrite((void *)&d3,sizeof(unsigned),1,f);
	fwrite((void *)&d4,sizeof(unsigned),1,f);
	fwrite((void *)&d5,sizeof(unsigned),1,f);
	fwrite((void *)&d6,sizeof(unsigned),1,f);
	fwrite((void *)&d7,sizeof(unsigned),1,f);
	fwrite((void *)chipmemory,1,allocated_chipmem,f);
	fclose(f);
}

void carga(void)
{
	unsigned long ciclo;
	unsigned pc,sr,a0,a1,a2,a3,a4,a5,a6,a7,d0,d1,d2,d3,d4,d5,d6,d7;
	FILE *f=fopen("/tmp/uae4all_guarda","rb");
	if (f)
	{
		fread((void *)&pc,sizeof(unsigned),1,f);
		fread((void *)&sr,sizeof(unsigned),1,f);
		fread((void *)&a0,sizeof(unsigned),1,f);
		fread((void *)&a1,sizeof(unsigned),1,f);
		fread((void *)&a2,sizeof(unsigned),1,f);
		fread((void *)&a3,sizeof(unsigned),1,f);
		fread((void *)&a4,sizeof(unsigned),1,f);
		fread((void *)&a5,sizeof(unsigned),1,f);
		fread((void *)&a6,sizeof(unsigned),1,f);
		fread((void *)&a7,sizeof(unsigned),1,f);
		fread((void *)&d0,sizeof(unsigned),1,f);
		fread((void *)&d1,sizeof(unsigned),1,f);
		fread((void *)&d2,sizeof(unsigned),1,f);
		fread((void *)&d3,sizeof(unsigned),1,f);
		fread((void *)&d4,sizeof(unsigned),1,f);
		fread((void *)&d5,sizeof(unsigned),1,f);
		fread((void *)&d6,sizeof(unsigned),1,f);
		fread((void *)&d7,sizeof(unsigned),1,f);
		fread((void *)chipmemory,1,allocated_chipmem,f);
		fclose(f);
		_68k_areg(0)=a0;
		_68k_areg(1)=a1;
		_68k_areg(2)=a2;
		_68k_areg(3)=a3;
		_68k_areg(4)=a4;
		_68k_areg(5)=a5;
		_68k_areg(6)=a6;
		_68k_areg(7)=a7;
		_68k_dreg(0)=d0;
		_68k_dreg(1)=d1;
		_68k_dreg(2)=d2;
		_68k_dreg(3)=d3;
		_68k_dreg(4)=d4;
		_68k_dreg(5)=d5;
		_68k_dreg(6)=d6;
		_68k_dreg(7)=d7;
		uae_regs.sr=sr;
		MakeFromSR();
		_68k_setpc(pc);
	}
}
#endif


/* Opcode of faulting instruction */
uae_u16 last_op_for_exception_3;
/* PC at fault time */
uaecptr last_addr_for_exception_3;
/* Address that generated the exception */
uaecptr last_fault_for_exception_3;

int areg_byteinc[] = { 1,1,1,1,1,1,1,2 };
int imm8_table[] = { 8,1,2,3,4,5,6,7 };

int movem_index1[256];
int movem_index2[256];
int movem_next[256];

int fpp_movem_index1[256];
int fpp_movem_index2[256];
int fpp_movem_next[256];

cpuop_func *cpufunctbl[65536];

#define COUNT_INSTRS 0

#if COUNT_INSTRS
static unsigned long int instrcount[65536];
static uae_u16 opcodenums[65536];

static int compfn (const void *el1, const void *el2)
{
    return instrcount[*(const uae_u16 *)el1] < instrcount[*(const uae_u16 *)el2];
}

static char *icountfilename (void)
{
    char *name = getenv ("INSNCOUNT");
    if (name)
	return name;
    return COUNT_INSTRS == 2 ? "frequent.68k" : "insncount";
}

void dump_counts (void)
{
    FILE *f = fopen (icountfilename (), "w");
    unsigned long int total;
    int i;

    write_log ("Writing instruction count file...\n");
    for (i = 0; i < 65536; i++) {
	opcodenums[i] = i;
	total += instrcount[i];
    }
    qsort (opcodenums, 65536, sizeof(uae_u16), compfn);

    fprintf (f, "Total: %lu\n", total);
    for (i=0; i < 65536; i++) {
	unsigned long int cnt = instrcount[opcodenums[i]];
	struct instr *dp;
	struct mnemolookup *lookup;
	if (!cnt)
	    break;
	dp = table68k + opcodenums[i];
	for (lookup = lookuptab;lookup->mnemo != dp->mnemo; lookup++)
	    ;
	fprintf (f, "%04x: %lu %s\n", opcodenums[i], cnt, lookup->name);
    }
    fclose (f);
}
#else
void dump_counts (void)
{
}
#endif

int broken_in;

static unsigned long op_illg_1 (uae_u32 opcode) REGPARAM;

static unsigned long REGPARAM2 op_illg_1 (uae_u32 opcode)
{
    op_illg (opcode);
    return 4;
}

/* Buustar AROS compatibility shims (inactive when a real Kickstart is loaded):
   1. Early games (e.g. Emerald Mine) call Exec/DOS LVOs via JSR/JMP -d16(A0..A5) instead of A6.
   2. Expand AROS keyboard.device posSize (0xA8 -> 0x160) in MakeLibrary (-84) so Blitz Basic 2's
      RawStatus bitmatrix at +0x106 / +0x136 lives in owned, zeroed memory.
   3. Redirect unimplemented graphics.library/WaitBOVP (-480) to WaitTOF (-270). */
extern uae_u8 *extendedkickmemory;
static cpuop_func *bu_orig_jsr_an[8], *bu_orig_jmp_an[8], *bu_orig_jsr_ind[8], *bu_orig_jsr_a6, *bu_orig_jmp_a6;
static inline int bu_is_ram(uaecptr a) { return (a >= 0x400 && a < 0x200000) || (allocated_fastmem && a >= 0x200000 && a < 0x200000 + allocated_fastmem) || (a >= 0xC00000 && a < 0xD00000); }
static inline int bu_is_aros_rom(uaecptr a) { return (a >= 0xE00000 && a < 0xE80000) || (a >= 0xF80000 && a < 0x1000000); }
static inline int bu_is_libnode(uaecptr a, uaecptr exec)
{
    if (a == exec) return 1;
    if (!bu_is_ram(a) || (a & 1)) return 0;
    uae_u8 t = get_byte(a + 8);
    return t == 9 || t == 3 || t == 8;
}
static void bu_fix_lvo_base(uae_u32 opcode)
{
    if (!extendedkickmemory || bu_is_aros_rom(m68k_getpc())) return;
    uae_s32 disp = (uae_s32)(uae_s16)get_word(m68k_getpc() + 2);
    if (disp < 0 && disp >= -4096 && (disp % 6) == 0) {
	uaecptr base = _68k_areg(opcode & 7), exec = get_long(4), a6 = _68k_areg(6);
	if (bu_is_ram(base) && !(base & 1) && (base == exec || get_byte(base + 8) == 9) && !bu_is_libnode(a6, exec)) {
	    uaecptr slot = base + disp;
	    if (get_word(slot) == 0x4EF9 && bu_is_aros_rom(get_long(slot + 2)))
		_68k_areg(6) = base;
	}
    }
}
static unsigned long REGPARAM2 bu_op_jsr_an(uae_u32 opcode) { bu_fix_lvo_base(opcode); return (*bu_orig_jsr_an[opcode & 7])(opcode); }
static unsigned long REGPARAM2 bu_op_jmp_an(uae_u32 opcode) { bu_fix_lvo_base(opcode); return (*bu_orig_jmp_an[opcode & 7])(opcode); }
static unsigned long REGPARAM2 bu_op_jsr_ind(uae_u32 opcode)
{
    if (extendedkickmemory && bu_is_aros_rom(m68k_getpc())) {
	uaecptr tgt = _68k_areg(opcode & 7);
	/* Backbone / non-OOP structs passed to AROS OOP dispatcher (e.g. 0xFA0C84 JSR (A0)):
	   if target is not valid even RAM or AROS ROM, skip call instead of default_xlate reset! */
	if ((tgt & 1) || (!bu_is_aros_rom(tgt) && !bu_is_ram(tgt))) {
	    _68k_dreg(0) = 0;
	    m68k_setpc(m68k_getpc() + 2);
	    fill_prefetch_0();
	    return 16;
	}
    }
    return (*bu_orig_jsr_ind[opcode & 7])(opcode);
}
static inline int bu_is_gfxlib(uaecptr base)
{
    if (!bu_is_ram(base) || (base & 1) || get_byte(base + 8) != 9) return 0;
    uaecptr nm = get_long(base + 10);
    if ((nm & 1) || (!bu_is_ram(nm) && !bu_is_aros_rom(nm))) return 0;
    return get_long(nm) == 0x67726170 && get_long(nm + 4) == 0x68696373;
}
static inline int bu_is_waitbovp(void)
{
    if (!extendedkickmemory || bu_is_aros_rom(m68k_getpc())) return 0;
    if ((uae_s32)(uae_s16)get_word(m68k_getpc() + 2) != -480) return 0;
    return bu_is_gfxlib(_68k_areg(6));
}
/* Native-speed planar graphics.library/BltBitMap (-30) for AROS: AROS 68k falls back to a
   pixel-by-pixel C loop taking hundreds of frames per screen, freezing AMOS/Intuition games. */
static inline int bu_plane_ok(uaecptr p, uae_u32 need)
{
    if (p == 0 || p == 0xFFFFFFFFu) return 1;
    if (p >= 0x400 && p + need <= allocated_chipmem) return 1;
    if (allocated_fastmem && p >= 0x200000 && p + need <= 0x200000 + allocated_fastmem) return 1;
    if (allocated_bogomem && p >= 0xC00000 && p + need <= 0xC00000 + allocated_bogomem) return 1;
    return 0;
}
static int bu_fast_bltbitmap(void)
{
    if (!extendedkickmemory) return 0;
    if ((uae_s32)(uae_s16)get_word(m68k_getpc() + 2) != -30) return 0;
    if (!bu_is_gfxlib(_68k_areg(6))) return 0;
    uaecptr sbm = _68k_areg(0), dbm = _68k_areg(1);
    if (!bu_is_ram(sbm) || !bu_is_ram(dbm) || (sbm & 1) || (dbm & 1)) return 0;
    int xs = (uae_s16)(_68k_dreg(0) & 0xFFFF), ys = (uae_s16)(_68k_dreg(1) & 0xFFFF);
    int xd = (uae_s16)(_68k_dreg(2) & 0xFFFF), yd = (uae_s16)(_68k_dreg(3) & 0xFFFF);
    int w = (uae_s16)(_68k_dreg(4) & 0xFFFF), h = (uae_s16)(_68k_dreg(5) & 0xFFFF);
    uae_u8 minterm = (uae_u8)(_68k_dreg(6) & 0xFF), mask = (uae_u8)(_68k_dreg(7) & 0xFF);
    if (w <= 0 || h <= 0 || w > 2048 || h > 2048 || xs < 0 || ys < 0 || xd < 0 || yd < 0) return 0;
    int sbpr = get_word(sbm), srows = get_word(sbm + 2), sflg = get_byte(sbm + 4), sdep = get_byte(sbm + 5);
    int dbpr = get_word(dbm), drows = get_word(dbm + 2), dflg = get_byte(dbm + 4), ddep = get_byte(dbm + 5);
    if (!sbpr || !dbpr || sdep == 0 || ddep == 0 || sdep > 8 || ddep > 8) return 0;
    if ((sflg & 0x84) || (dflg & 0x84)) return 0;
    if (xs + w > sbpr * 8 || ys + h > srows || xd + w > dbpr * 8 || yd + h > drows) return 0;
    int planes = ddep < 8 ? ddep : 8;
    uae_u32 sneed = (uae_u32)(ys + h) * (uae_u32)sbpr, dneed = (uae_u32)(yd + h) * (uae_u32)dbpr;
    uaecptr sp[8], dp[8];
    for (int p = 0; p < planes; p++) {
	if (!(mask & (1 << p))) continue;
	sp[p] = (p < sdep) ? get_long(sbm + 8 + p * 4) : 0;
	dp[p] = get_long(dbm + 8 + p * 4);
	if (!bu_plane_ok(sp[p], sneed) || dp[p] == 0 || dp[p] == 0xFFFFFFFFu || !bu_plane_ok(dp[p], dneed)) return 0;
    }
    int m11 = (minterm >> 7) & 1, m10 = (minterm >> 6) & 1, m01 = (minterm >> 5) & 1, m00 = (minterm >> 4) & 1;
    int ydir = (sbm == dbm && yd > ys) ? -1 : 1;
    int y0 = ydir > 0 ? 0 : h - 1, y1 = ydir > 0 ? h : -1;
    uae_u8 srow[260];
    int copied = 0;
    for (int p = 0; p < planes; p++) {
	if (!(mask & (1 << p))) continue;
	copied++;
	uaecptr sptr = sp[p], dptr = dp[p];
	int xsb = xs >> 3, xss = xs & 7, xdb = xd >> 3, xds = xd & 7;
	int sbytes = ((xss + w + 7) >> 3);
	int dbytes = ((xds + w + 7) >> 3);
	for (int y = y0; y != y1; y += ydir) {
	    uaecptr sa = sptr + (uae_u32)(ys + y) * (uae_u32)sbpr + xsb;
	    uaecptr da = dptr + (uae_u32)(yd + y) * (uae_u32)dbpr + xdb;
	    /* Read source row bits into srow[], shifted to align with xds */
	    if (sptr == 0) {
		memset(srow, 0, dbytes);
	    } else if (sptr == 0xFFFFFFFFu) {
		memset(srow, 0xFF, dbytes);
	    } else if (xss == xds) {
		for (int i = 0; i < dbytes; i++) srow[i] = get_byte(sa + i);
	    } else {
		/* Gather source bytes shifted so bit (xs+k) lands at bit (xds+k) in srow[] */
		for (int i = 0; i < dbytes; i++) srow[i] = 0;
		for (int k = 0; k < w; ) {
		    int sb = (xs + k) >> 3, sbit = 7 - ((xs + k) & 7);
		    int db = (xds + k) >> 3, dbit = 7 - ((xds + k) & 7);
		    int take = w - k;
		    if (sbit + 1 < take) take = sbit + 1;
		    if (dbit + 1 < take) take = dbit + 1;
		    uae_u8 sv = (get_byte(sptr + (uae_u32)(ys + y) * (uae_u32)sbpr + sb) >> (sbit + 1 - take)) & ((1 << take) - 1);
		    srow[db] |= (uae_u8)(sv << (dbit + 1 - take));
		    k += take;
		}
	    }
	    /* Apply minterm & write destination bytes with edge bitmasks */
	    for (int i = 0; i < dbytes; i++) {
		uae_u8 em = 0xFF;
		if (i == 0) em &= (uae_u8)(0xFF >> xds);
		if (i == dbytes - 1) { int rem = (xds + w) & 7; if (rem) em &= (uae_u8)(0xFF << (8 - rem)); }
		uae_u8 b = srow[i];
		uae_u8 c = (em == 0xFF && (minterm == 0xC0 || minterm == 0x00 || minterm == 0xF0 || minterm == 0x30)) ? 0 : get_byte(da + i);
		uae_u8 res;
		if (minterm == 0xC0) res = b;
		else if (minterm == 0x00) res = 0;
		else if (minterm == 0xF0) res = 0xFF;
		else if (minterm == 0x30) res = (uae_u8)~b;
		else if (minterm == 0x60) res = b ^ c;
		else if (minterm == 0xE0) res = b | c;
		else if (minterm == 0x80) res = b & c;
		else {
		    res = 0;
		    if (m11) res |= (b & c);
		    if (m10) res |= (b & (uae_u8)~c);
		    if (m01) res |= ((uae_u8)~b & c);
		    if (m00) res |= ((uae_u8)~b & (uae_u8)~c);
		}
		if (em == 0xFF) put_byte(da + i, res);
		else put_byte(da + i, (c & (uae_u8)~em) | (res & em));
	    }
	}
    }
    _68k_dreg(0) = copied;
    return 1;
}
static unsigned long REGPARAM2 bu_op_jsr_a6(uae_u32 opcode)
{
    /* AROS InitResident (0xF89464/7E/8A) keeps SysBase in D3 across disk library Init;
       AmigaOS disk libraries (asl/diskfont/mathtrans) can clobber D3 -> A6 != SysBase! */
    if (extendedkickmemory) {
	uaecptr pc = m68k_getpc();
	if (pc == 0xF89464 || pc == 0xF8947E || pc == 0xF8948A) {
	    uaecptr ex = get_long(4);
	    if (_68k_areg(6) != ex && bu_is_ram(ex)) _68k_areg(6) = ex;
	}
	uaecptr tgt = _68k_areg(6) + (uae_s32)(uae_s16)get_word(pc + 2);
	if ((tgt & 1) || (!bu_is_ram(tgt) && !bu_is_aros_rom(tgt))) {
	    _68k_dreg(0) = 0;
	    m68k_setpc(pc + 4);
	    fill_prefetch_0();
	    return 16;
	}
    }
    if (bu_fast_bltbitmap()) {
	m68k_setpc(m68k_getpc() + 4);
	fill_prefetch_0();
	return 20;
    }
    if (bu_is_waitbovp()) {
	unsigned long cyc = (*bu_orig_jsr_a6)(opcode);
	m68k_setpc(_68k_areg(6) - 270);
	return cyc;
    }
    return (*bu_orig_jsr_a6)(opcode);
}
static unsigned long REGPARAM2 bu_op_jmp_a6(uae_u32 opcode)
{
    if (extendedkickmemory) {
	uaecptr pc = m68k_getpc();
	uaecptr tgt = _68k_areg(6) + (uae_s32)(uae_s16)get_word(pc + 2);
	if ((tgt & 1) || (!bu_is_ram(tgt) && !bu_is_aros_rom(tgt))) {
	    uaecptr sp = _68k_areg(7);
	    if (bu_is_ram(sp) && !(sp & 1)) {
		uaecptr ret = get_long(sp);
		if (!(ret & 1) && (bu_is_ram(ret) || bu_is_aros_rom(ret))) {
		    _68k_areg(7) = sp + 4;
		    _68k_dreg(0) = 0;
		    m68k_setpc(ret);
		    fill_prefetch_0();
		    return 16;
		}
	    }
	}
    }
    if (bu_fast_bltbitmap()) {
	uaecptr ret = get_long(_68k_areg(7));
	_68k_areg(7) += 4;
	m68k_setpc(ret);
	fill_prefetch_0();
	return 20;
    }
    if (bu_is_waitbovp()) {
	unsigned long cyc = (*bu_orig_jmp_a6)(opcode);
	m68k_setpc(_68k_areg(6) - 270);
	return cyc;
    }
    return (*bu_orig_jmp_a6)(opcode);
}

void bu_build_cpufunctbl(void)
{
//printf("BUILD_CPU!!!!");
    int i;
    unsigned long opcode;
    struct cputbl *tbl = bu_cpu_level >= 2 ? op_smalltbl_2_ff : op_smalltbl_4_ff;

    for (opcode = 0; opcode < 65536; opcode++)
	cpufunctbl[opcode] = op_illg_1;
    for (i = 0; tbl[i].handler != NULL; i++) {
	if (! tbl[i].specific)
	    cpufunctbl[tbl[i].opcode] = tbl[i].handler;
    }
    for (opcode = 0; opcode < 65536; opcode++) {
	cpuop_func *f;

	if (table68k[opcode].mnemo == i_ILLG || table68k[opcode].clev > bu_cpu_level)
	    continue;

	if (table68k[opcode].handler != -1) {
	    f = cpufunctbl[table68k[opcode].handler];
	    if (f == op_illg_1)
		abort();
	    cpufunctbl[opcode] = f;
	}
    }
    for (i = 0; tbl[i].handler != NULL; i++) {
	if (tbl[i].specific)
	    cpufunctbl[tbl[i].opcode] = tbl[i].handler;
    }
    for (i = 0; i < 8; i++) {
	bu_orig_jsr_ind[i] = cpufunctbl[0x4E90 + i];
	cpufunctbl[0x4E90 + i] = bu_op_jsr_ind;
    }
    for (i = 0; i < 6; i++) {
	bu_orig_jsr_an[i] = cpufunctbl[0x4EA8 + i];
	bu_orig_jmp_an[i] = cpufunctbl[0x4EE8 + i];
	cpufunctbl[0x4EA8 + i] = bu_op_jsr_an;
	cpufunctbl[0x4EE8 + i] = bu_op_jmp_an;
    }
    bu_orig_jsr_a6 = cpufunctbl[0x4EAE];
    cpufunctbl[0x4EAE] = bu_op_jsr_a6;
    bu_orig_jmp_a6 = cpufunctbl[0x4EEE];
    cpufunctbl[0x4EEE] = bu_op_jmp_a6;
    bu_cpufunctbl_ready = 1;
}
static void build_cpufunctbl (void) { bu_build_cpufunctbl(); }
void bu_set_cpu_level(int lvl) { bu_cpu_level = (lvl >= 2) ? 2 : 0; if (bu_cpufunctbl_ready) bu_build_cpufunctbl(); }

static void update_68k_cycles (void)
{
    check_prefs_changed_cpu();
}

void init_m68k (void)
{
    int i;

    update_68k_cycles ();

    for (i = 0 ; i < 256 ; i++) {
	int j;
	for (j = 0 ; j < 8 ; j++) {
		if (i & (1 << j)) break;
	}
	movem_index1[i] = j;
	movem_index2[i] = 7-j;
	movem_next[i] = i & (~(1 << j));
    }
    for (i = 0 ; i < 256 ; i++) {
	int j;
	for (j = 7 ; j >= 0 ; j--) {
		if (i & (1 << j)) break;
	}
	fpp_movem_index1[i] = 7-j;
	fpp_movem_index2[i] = j;
	fpp_movem_next[i] = i & (~(1 << j));
    }
#if COUNT_INSTRS
    {
	FILE *f = fopen (icountfilename (), "r");
	memset (instrcount, 0, sizeof instrcount);
	if (f) {
	    uae_u32 opcode, count, total;
	    char name[20];
	    write_log ("Reading instruction count file...\n");
	    fscanf (f, "Total: %lu\n", &total);
	    while (fscanf (f, "%lx: %lu %s\n", &opcode, &count, name) == 3) {
		instrcount[opcode] = count;
	    }
	    fclose(f);
	}
    }
#endif
    
    read_table68k ();
    do_merges ();

//    write_log ("%d CPU functions\n", nr_cpuop_funcs);

    build_cpufunctbl ();
}

struct uae_regstruct uae_regs;
//struct uae_regstruct lastint_uae_regs;
static struct uae_regstruct uae_regs_backup[16];
static int backup_pointer = 0;
static long int m68kpc_offset;
// int lastint_no;

#define get_ibyte_1(o) get_byte(uae_regs.pc + (uae_regs.pc_p - uae_regs.pc_oldp) + (o) + 1)
#define get_iword_1(o) get_word(uae_regs.pc + (uae_regs.pc_p - uae_regs.pc_oldp) + (o))
#define get_ilong_1(o) get_long(uae_regs.pc + (uae_regs.pc_p - uae_regs.pc_oldp) + (o))

uae_s32 ShowEA (FILE *f, int reg, amodes mode, wordsizes size, char *buf)
{
    uae_u16 dp;
    uae_s8 disp8;
    uae_s16 disp16;
    int r;
    uae_u32 dispreg;
    uaecptr addr;
    uae_s32 offset = 0;
    char buffer[80];

    switch (mode){
     case Dreg:
	sprintf (buffer,"D%d", reg);
	break;
     case Areg:
	sprintf (buffer,"A%d", reg);
	break;
     case Aind:
	sprintf (buffer,"(A%d)", reg);
	break;
     case Aipi:
	sprintf (buffer,"(A%d)+", reg);
	break;
     case Apdi:
	sprintf (buffer,"-(A%d)", reg);
	break;
     case Ad16:
	disp16 = get_iword_1 (m68kpc_offset); m68kpc_offset += 2;
	addr = _68k_areg(reg) + (uae_s16)disp16;
	sprintf (buffer,"(A%d,$%04x) == $%08lx", reg, disp16 & 0xffff,
					(unsigned long)addr);
	break;
     case Ad8r:
	dp = get_iword_1 (m68kpc_offset); m68kpc_offset += 2;
	disp8 = dp & 0xFF;
	r = (dp & 0x7000) >> 12;
	dispreg = dp & 0x8000 ? _68k_areg(r) : _68k_dreg(r);
	if (!(dp & 0x800)) dispreg = (uae_s32)(uae_s16)(dispreg);
	dispreg <<= (dp >> 9) & 3;

	if (dp & 0x100) {
	    uae_s32 outer = 0, disp = 0;
	    uae_s32 base = _68k_areg(reg);
	    char name[10];
	    sprintf (name,"A%d, ",reg);
	    if (dp & 0x80) { base = 0; name[0] = 0; }
	    if (dp & 0x40) dispreg = 0;
	    if ((dp & 0x30) == 0x20) { disp = (uae_s32)(uae_s16)get_iword_1 (m68kpc_offset); m68kpc_offset += 2; }
	    if ((dp & 0x30) == 0x30) { disp = get_ilong_1 (m68kpc_offset); m68kpc_offset += 4; }
	    base += disp;

	    if ((dp & 0x3) == 0x2) { outer = (uae_s32)(uae_s16)get_iword_1 (m68kpc_offset); m68kpc_offset += 2; }
	    if ((dp & 0x3) == 0x3) { outer = get_ilong_1 (m68kpc_offset); m68kpc_offset += 4; }

	    if (!(dp & 4)) base += dispreg;
	    if (dp & 3) base = get_long (base);
	    if (dp & 4) base += dispreg;

	    addr = base + outer;
	    sprintf (buffer,"(%s%c%d.%c*%d+%ld)+%ld == $%08lx", name,
		    dp & 0x8000 ? 'A' : 'D', (int)r, dp & 0x800 ? 'L' : 'W',
		    1 << ((dp >> 9) & 3),
		    disp,outer,
		    (unsigned long)addr);
	} else {
	  addr = _68k_areg(reg) + (uae_s32)((uae_s8)disp8) + dispreg;
	  sprintf (buffer,"(A%d, %c%d.%c*%d, $%02x) == $%08lx", reg,
	       dp & 0x8000 ? 'A' : 'D', (int)r, dp & 0x800 ? 'L' : 'W',
	       1 << ((dp >> 9) & 3), disp8,
	       (unsigned long)addr);
	}
	break;
     case PC16:
	addr = m68k_getpc () + m68kpc_offset;
	disp16 = get_iword_1 (m68kpc_offset); m68kpc_offset += 2;
	addr += (uae_s16)disp16;
	sprintf (buffer,"(PC,$%04x) == $%08lx", disp16 & 0xffff,(unsigned long)addr);
	break;
     case PC8r:
	addr = m68k_getpc () + m68kpc_offset;
	dp = get_iword_1 (m68kpc_offset); m68kpc_offset += 2;
	disp8 = dp & 0xFF;
	r = (dp & 0x7000) >> 12;
	dispreg = dp & 0x8000 ? _68k_areg(r) : _68k_dreg(r);
	if (!(dp & 0x800)) dispreg = (uae_s32)(uae_s16)(dispreg);
	dispreg <<= (dp >> 9) & 3;

	if (dp & 0x100) {
	    uae_s32 outer = 0,disp = 0;
	    uae_s32 base = addr;
	    char name[10];
	    sprintf (name,"PC, ");
	    if (dp & 0x80) { base = 0; name[0] = 0; }
	    if (dp & 0x40) dispreg = 0;
	    if ((dp & 0x30) == 0x20) { disp = (uae_s32)(uae_s16)get_iword_1 (m68kpc_offset); m68kpc_offset += 2; }
	    if ((dp & 0x30) == 0x30) { disp = get_ilong_1 (m68kpc_offset); m68kpc_offset += 4; }
	    base += disp;

	    if ((dp & 0x3) == 0x2) { outer = (uae_s32)(uae_s16)get_iword_1 (m68kpc_offset); m68kpc_offset += 2; }
	    if ((dp & 0x3) == 0x3) { outer = get_ilong_1 (m68kpc_offset); m68kpc_offset += 4; }

	    if (!(dp & 4)) base += dispreg;
	    if (dp & 3) base = get_long (base);
	    if (dp & 4) base += dispreg;

	    addr = base + outer;
	    sprintf (buffer,"(%s%c%d.%c*%d+%ld)+%ld == $%08lx", name,
		    dp & 0x8000 ? 'A' : 'D', (int)r, dp & 0x800 ? 'L' : 'W',
		    1 << ((dp >> 9) & 3),
		    disp,outer,
		    (unsigned long)addr);
	} else {
	  addr += (uae_s32)((uae_s8)disp8) + dispreg;
	  sprintf (buffer,"(PC, %c%d.%c*%d, $%02x) == $%08lx", dp & 0x8000 ? 'A' : 'D',
		(int)r, dp & 0x800 ? 'L' : 'W',  1 << ((dp >> 9) & 3),
		disp8, (unsigned long)addr);
	}
	break;
     case absw:
	sprintf (buffer,"$%08lx", (unsigned long)(uae_s32)(uae_s16)get_iword_1 (m68kpc_offset));
	m68kpc_offset += 2;
	break;
     case absl:
	sprintf (buffer,"$%08lx", (unsigned long)get_ilong_1 (m68kpc_offset));
	m68kpc_offset += 4;
	break;
     case imm:
	switch (size){
	 case sz_byte:
	    sprintf (buffer,"#$%02x", (unsigned int)(get_iword_1 (m68kpc_offset) & 0xff));
	    m68kpc_offset += 2;
	    break;
	 case sz_word:
	    sprintf (buffer,"#$%04x", (unsigned int)(get_iword_1 (m68kpc_offset) & 0xffff));
	    m68kpc_offset += 2;
	    break;
	 case sz_long:
	    sprintf (buffer,"#$%08lx", (unsigned long)(get_ilong_1 (m68kpc_offset)));
	    m68kpc_offset += 4;
	    break;
	 default:
	    break;
	}
	break;
     case imm0:
	offset = (uae_s32)(uae_s8)get_iword_1 (m68kpc_offset);
	m68kpc_offset += 2;
	sprintf (buffer,"#$%02x", (unsigned int)(offset & 0xff));
	break;
     case imm1:
	offset = (uae_s32)(uae_s16)get_iword_1 (m68kpc_offset);
	m68kpc_offset += 2;
	sprintf (buffer,"#$%04x", (unsigned int)(offset & 0xffff));
	break;
     case imm2:
	offset = (uae_s32)get_ilong_1 (m68kpc_offset);
	m68kpc_offset += 4;
	sprintf (buffer,"#$%08lx", (unsigned long)offset);
	break;
     case immi:
	offset = (uae_s32)(uae_s8)(reg & 0xff);
	sprintf (buffer,"#$%08lx", (unsigned long)offset);
	break;
     default:
	break;
    }
    if (buf == 0)
	fprintf (f, "%s", buffer);
    else
	strcat (buf, buffer);
    return offset;
}

uae_u32 get_disp_ea_020 (uae_u32 base, uae_u32 dp)
{
    int reg = (dp >> 12) & 15;
    uae_s32 regd = uae_regs.uae_regs[reg];
    if ((dp & 0x800) == 0)
	regd = (uae_s32)(uae_s16)regd;
    regd <<= (dp >> 9) & 3;
    if (dp & 0x100) {
	uae_s32 outer = 0;
	if (dp & 0x80) base = 0;
	if (dp & 0x40) regd = 0;

	if ((dp & 0x30) == 0x20) base += (uae_s32)(uae_s16)next_iword();
	if ((dp & 0x30) == 0x30) base += next_ilong();

	if ((dp & 0x3) == 0x2) outer = (uae_s32)(uae_s16)next_iword();
	if ((dp & 0x3) == 0x3) outer = next_ilong();

	if ((dp & 0x4) == 0) base += regd;
	if (dp & 0x3) base = get_long (base);
	if (dp & 0x4) base += regd;

	return base + outer;
    } else {
	return base + (uae_s32)((uae_s8)dp) + regd;
    }
}

uae_u32 get_disp_ea_000 (uae_u32 base, uae_u32 dp)
{
    int reg = (dp >> 12) & 15;
    uae_s32 regd = uae_regs.uae_regs[reg];
#if 1
    if ((dp & 0x800) == 0)
	regd = (uae_s32)(uae_s16)regd;
    return base + (uae_s8)dp + regd;
#else
    /* Branch-free code... benchmark this again now that
     * things are no longer inline.  */
    uae_s32 regd16;
    uae_u32 mask;
    mask = ((dp & 0x800) >> 11) - 1;
    regd16 = (uae_s32)(uae_s16)regd;
    regd16 &= mask;
    mask = ~mask;
    base += (uae_s8)dp;
    regd &= mask;
    regd |= regd16;
    return base + regd;
#endif
}

void MakeSR (void)
{
    uae_regs.sr = ((uae_regs.t1 << 15) | (uae_regs.t0 << 14)
	       | (uae_regs.s << 13) | (uae_regs.m << 12) | (uae_regs.intmask << 8)
	       | (GET_XFLG << 4) | (GET_NFLG << 3) | (GET_ZFLG << 2) | (GET_VFLG << 1)
	       | GET_CFLG);
}

void MakeFromSR (void)
{
    int oldm = uae_regs.m;
    int olds = uae_regs.s;

    uae_regs.t1 = (uae_regs.sr >> 15) & 1;
    uae_regs.t0 = (uae_regs.sr >> 14) & 1;
    uae_regs.s = (uae_regs.sr >> 13) & 1;
    uae_regs.m = (uae_regs.sr >> 12) & 1;
    uae_regs.intmask = (uae_regs.sr >> 8) & 7;
    SET_XFLG ((uae_regs.sr >> 4) & 1);
    SET_NFLG ((uae_regs.sr >> 3) & 1);
    SET_ZFLG ((uae_regs.sr >> 2) & 1);
    SET_VFLG ((uae_regs.sr >> 1) & 1);
    SET_CFLG (uae_regs.sr & 1);
    if (bu_cpu_level >= 2) {
	if (olds != uae_regs.s) {
	    if (olds) {
		if (oldm) uae_regs.msp = _68k_areg(7); else uae_regs.isp = _68k_areg(7);
		_68k_areg(7) = uae_regs.usp;
	    } else {
		uae_regs.usp = _68k_areg(7);
		_68k_areg(7) = uae_regs.m ? uae_regs.msp : uae_regs.isp;
	    }
	} else if (olds && oldm != uae_regs.m) {
	    if (oldm) {
		uae_regs.msp = _68k_areg(7);
		_68k_areg(7) = uae_regs.isp;
	    } else {
		uae_regs.isp = _68k_areg(7);
		_68k_areg(7) = uae_regs.msp;
	    }
	}
    } else if (olds != uae_regs.s) {
	    if (olds) {
		uae_regs.isp = _68k_areg(7);
		_68k_areg(7) = uae_regs.usp;
	    } else {
		uae_regs.usp = _68k_areg(7);
		_68k_areg(7) = uae_regs.isp;
	    }
	}

    set_special (SPCFLAG_INT);
    if (uae_regs.t1 || uae_regs.t0)
	set_special (SPCFLAG_TRACE);
    else
    	/* Keep SPCFLAG_DOTRACE, we still want a trace exception for
	   SR-modifying instructions (including STOP).  */
	unset_special (SPCFLAG_TRACE);
}

void Exception(int nr, uaecptr oldpc)
{
    uae_u32 currpc = m68k_getpc ();

    compiler_flush_jsr_stack();
    MakeSR();

    if (!uae_regs.s) {
	uae_regs.usp = _68k_areg(7);
	_68k_areg(7) = (bu_cpu_level >= 2 && uae_regs.m) ? uae_regs.msp : uae_regs.isp;
	uae_regs.s = 1;
    }
    if (bu_cpu_level >= 2) {
	if (uae_regs.m) {
	    uae_regs.msp = _68k_areg(7);
	    _68k_areg(7) = uae_regs.isp;
	    uae_regs.m = 0;
	}
	_68k_areg(7) -= 2;
	put_word (_68k_areg(7), (nr * 4) & 0x0FFF);
	_68k_areg(7) -= 4;
	put_long (_68k_areg(7), currpc);
	goto kludge_me_do;
    }
// /*
	if (nr == 2 || nr == 3) {
	    _68k_areg(7) -= 12;
	    // ??????? 
	    if (nr == 3) {
		put_long (_68k_areg(7), last_fault_for_exception_3);
		put_word (_68k_areg(7)+4, last_op_for_exception_3);
		put_long (_68k_areg(7)+8, last_addr_for_exception_3);
	    }
	    write_log ("Exception!\n");
	    goto kludge_me_do;
	}
// */
    _68k_areg(7) -= 4;
    put_long (_68k_areg(7), currpc);
kludge_me_do:
    _68k_areg(7) -= 2;
    put_word (_68k_areg(7), uae_regs.sr);
    m68k_setpc (get_long (uae_regs.vbr + 4*nr));
    fill_prefetch_0 ();
    uae_regs.t1 = uae_regs.t0 = uae_regs.m = 0;
    unset_special (SPCFLAG_TRACE | SPCFLAG_DOTRACE);
}

static void Interrupt (int nr)
{
#ifdef DEBUG_INTERRUPTS
//	dbgf("Interrupt %i\n",nr);
#endif
    assert(nr < 8 && nr >= 0);
//    lastint_uae_regs = uae_regs;
//    lastint_no = nr;
    Exception(nr+24, 0);

    uae_regs.intmask = nr;
    set_special (SPCFLAG_INT);
}

static uae_u32 caar, cacr, itt0, itt1, dtt0, dtt1, tc, mmusr, urp, srp;

int m68k_move2c (int regno, uae_u32 *regp)
{
    {
	switch (regno) {
	case 0: uae_regs.sfc = *regp & 7; break;
	case 1: uae_regs.dfc = *regp & 7; break;
	case 2: cacr = *regp & (0x3); break;
	case 3: tc = *regp & 0xc000; break;
	    /* Mask out fields that should be zero.  */
	case 4: itt0 = *regp & 0xffffe364; break;
	case 5: itt1 = *regp & 0xffffe364; break;
	case 6: dtt0 = *regp & 0xffffe364; break;
	case 7: dtt1 = *regp & 0xffffe364; break;
	  
	case 0x800: uae_regs.usp = *regp; break;
	case 0x801: uae_regs.vbr = *regp; break;
	case 0x802: caar = *regp & 0xfc; break;
	case 0x803: uae_regs.msp = *regp; if (uae_regs.m == 1) _68k_areg(7) = uae_regs.msp; break;
	case 0x804: uae_regs.isp = *regp; if (uae_regs.m == 0) _68k_areg(7) = uae_regs.isp; break;
	case 0x805: mmusr = *regp; break;
	case 0x806: urp = *regp; break;
	case 0x807: srp = *regp; break;
	default:
	    op_illg (0x4E7B);
	    return 0;
	}
    }
    return 1;
}

int m68k_movec2 (int regno, uae_u32 *regp)
{
    {
	switch (regno) {
	case 0: *regp = uae_regs.sfc; break;
	case 1: *regp = uae_regs.dfc; break;
	case 2: *regp = cacr; break;
	case 3: *regp = tc; break;
	case 4: *regp = itt0; break;
	case 5: *regp = itt1; break;
	case 6: *regp = dtt0; break;
	case 7: *regp = dtt1; break;
	case 0x800: *regp = uae_regs.usp; break;
	case 0x801: *regp = uae_regs.vbr; break;
	case 0x802: *regp = caar; break;
	case 0x803: *regp = uae_regs.m == 1 ? _68k_areg(7) : uae_regs.msp; break;
	case 0x804: *regp = uae_regs.m == 0 ? _68k_areg(7) : uae_regs.isp; break;
	case 0x805: *regp = mmusr; break;
	case 0x806: *regp = urp; break;
	case 0x807: *regp = srp; break;
	default:
	    op_illg (0x4E7A);
	    return 0;
	}
    }
    return 1;
}

STATIC_INLINE int
div_unsigned(uae_u32 src_hi, uae_u32 src_lo, uae_u32 div, uae_u32 *quot, uae_u32 *rem)
{
	uae_u32 q = 0, cbit = 0;
	int i;

	if (div <= src_hi) {
	    return 1;
	}
	for (i = 0 ; i < 32 ; i++) {
		cbit = src_hi & 0x80000000ul;
		src_hi <<= 1;
		if (src_lo & 0x80000000ul) src_hi++;
		src_lo <<= 1;
		q = q << 1;
		if (cbit || div <= src_hi) {
			q |= 1;
			src_hi -= div;
		}
	}
	*quot = q;
	*rem = src_hi;
	return 0;
}

void m68k_divl (uae_u32 opcode, uae_u32 src, uae_u16 extra, uaecptr oldpc)
{
#if defined(uae_s64)
    if (src == 0) {
	Exception (5, oldpc);
	return;
    }
    if (extra & 0x800) {
	// signed variant 
	uae_s64 a = (uae_s64)(uae_s32)_68k_dreg((extra >> 12) & 7);
	uae_s64 quot, rem;

	if (extra & 0x400) {
	    a &= 0xffffffffu;
	    a |= (uae_s64)_68k_dreg(extra & 7) << 32;
	}
	rem = a % (uae_s64)(uae_s32)src;
	quot = a / (uae_s64)(uae_s32)src;
	if ((quot & UVAL64(0xffffffff80000000)) != 0
	    && (quot & UVAL64(0xffffffff80000000)) != UVAL64(0xffffffff80000000))
	{
	    SET_VFLG (1);
	    SET_NFLG (1);
	    SET_CFLG (0);
	} else {
	    if (((uae_s32)rem < 0) != ((uae_s64)a < 0)) rem = -rem;
	    SET_VFLG (0);
	    SET_CFLG (0);
	    SET_ZFLG (((uae_s32)quot) == 0);
	    SET_NFLG (((uae_s32)quot) < 0);
	    _68k_dreg(extra & 7) = rem;
	    _68k_dreg((extra >> 12) & 7) = quot;
	}
    } else {
	// unsigned
	uae_u64 a = (uae_u64)(uae_u32)_68k_dreg((extra >> 12) & 7);
	uae_u64 quot, rem;

	if (extra & 0x400) {
	    a &= 0xffffffffu;
	    a |= (uae_u64)_68k_dreg(extra & 7) << 32;
	}
	rem = a % (uae_u64)src;
	quot = a / (uae_u64)src;
	if (quot > 0xffffffffu) {
	    SET_VFLG (1);
	    SET_NFLG (1);
	    SET_CFLG (0);
	} else {
	    SET_VFLG (0);
	    SET_CFLG (0);
	    SET_ZFLG (((uae_s32)quot) == 0);
	    SET_NFLG (((uae_s32)quot) < 0);
	    _68k_dreg(extra & 7) = rem;
	    _68k_dreg((extra >> 12) & 7) = quot;
	}
    }
#else
    if (src == 0) {
	Exception (5, oldpc);
	return;
    }
    if (extra & 0x800) {
	// signed variant 
	uae_s32 lo = (uae_s32)_68k_dreg((extra >> 12) & 7);
	uae_s32 hi = lo < 0 ? -1 : 0;
	uae_s32 save_high;
	uae_u32 quot, rem;
	uae_u32 sign;

	if (extra & 0x400) {
	    hi = (uae_s32)_68k_dreg(extra & 7);
	}
	save_high = hi;
	sign = (hi ^ src);
	if (hi < 0) {
	    hi = ~hi;
	    lo = -lo;
	    if (lo == 0) hi++;
	}
	if ((uae_s32)src < 0) src = -src;
	if (div_unsigned(hi, lo, src, &quot, &rem) ||
	    (sign & 0x80000000) ? quot > 0x80000000 : quot > 0x7fffffff) {
	    SET_VFLG (1);
	    SET_NFLG (1);
	    SET_CFLG (0);
	} else {
	    if (sign & 0x80000000) quot = -quot;
	    if (((uae_s32)rem < 0) != (save_high < 0)) rem = -rem;
	    SET_VFLG (0);
	    SET_CFLG (0);
	    SET_ZFLG (((uae_s32)quot) == 0);
	    SET_NFLG (((uae_s32)quot) < 0);
	    _68k_dreg(extra & 7) = rem;
	    _68k_dreg((extra >> 12) & 7) = quot;
	}
    } else {
	// unsigned
	uae_u32 lo = (uae_u32)_68k_dreg((extra >> 12) & 7);
	uae_u32 hi = 0;
	uae_u32 quot, rem;

	if (extra & 0x400) {
	    hi = (uae_u32)_68k_dreg(extra & 7);
	}
	if (div_unsigned(hi, lo, src, &quot, &rem)) {
	    SET_VFLG (1);
	    SET_NFLG (1);
	    SET_CFLG (0);
	} else {
	    SET_VFLG (0);
	    SET_CFLG (0);
	    SET_ZFLG (((uae_s32)quot) == 0);
	    SET_NFLG (((uae_s32)quot) < 0);
	    _68k_dreg(extra & 7) = rem;
	    _68k_dreg((extra >> 12) & 7) = quot;
	}
    }
#endif
}

STATIC_INLINE void
mul_unsigned(uae_u32 src1, uae_u32 src2, uae_u32 *dst_hi, uae_u32 *dst_lo)
{
	uae_u32 r0 = (src1 & 0xffff) * (src2 & 0xffff);
	uae_u32 r1 = ((src1 >> 16) & 0xffff) * (src2 & 0xffff);
	uae_u32 r2 = (src1 & 0xffff) * ((src2 >> 16) & 0xffff);
	uae_u32 r3 = ((src1 >> 16) & 0xffff) * ((src2 >> 16) & 0xffff);
	uae_u32 lo;

	lo = r0 + ((r1 << 16) & 0xffff0000ul);
	if (lo < r0) r3++;
	r0 = lo;
	lo = r0 + ((r2 << 16) & 0xffff0000ul);
	if (lo < r0) r3++;
	r3 += ((r1 >> 16) & 0xffff) + ((r2 >> 16) & 0xffff);
	*dst_lo = lo;
	*dst_hi = r3;
}

void m68k_mull (uae_u32 opcode, uae_u32 src, uae_u16 extra)
{
#if defined(uae_s64)
    if (extra & 0x800) {
	/* signed variant */
	uae_s64 a = (uae_s64)(uae_s32)_68k_dreg((extra >> 12) & 7);

	a *= (uae_s64)(uae_s32)src;
	SET_VFLG (0);
	SET_CFLG (0);
	SET_ZFLG (a == 0);
	SET_NFLG (a < 0);
	if (extra & 0x400)
	    _68k_dreg(extra & 7) = a >> 32;
	else if ((a & UVAL64(0xffffffff80000000)) != 0
		 && (a & UVAL64(0xffffffff80000000)) != UVAL64(0xffffffff80000000))
	{
	    SET_VFLG (1);
	}
	_68k_dreg((extra >> 12) & 7) = (uae_u32)a;
    } else {
	/* unsigned */
	uae_u64 a = (uae_u64)(uae_u32)_68k_dreg((extra >> 12) & 7);

	a *= (uae_u64)src;
	SET_VFLG (0);
	SET_CFLG (0);
	SET_ZFLG (a == 0);
	SET_NFLG (((uae_s64)a) < 0);
	if (extra & 0x400)
	    _68k_dreg(extra & 7) = a >> 32;
	else if ((a & UVAL64(0xffffffff00000000)) != 0) {
	    SET_VFLG (1);
	}
	_68k_dreg((extra >> 12) & 7) = (uae_u32)a;
    }
#else
    if (extra & 0x800) {
	/* signed variant */
	uae_s32 src1,src2;
	uae_u32 dst_lo,dst_hi;
	uae_u32 sign;

	src1 = (uae_s32)src;
	src2 = (uae_s32)_68k_dreg((extra >> 12) & 7);
	sign = (src1 ^ src2);
	if (src1 < 0) src1 = -src1;
	if (src2 < 0) src2 = -src2;
	mul_unsigned((uae_u32)src1,(uae_u32)src2,&dst_hi,&dst_lo);
	if (sign & 0x80000000) {
		dst_hi = ~dst_hi;
		dst_lo = -dst_lo;
		if (dst_lo == 0) dst_hi++;
	}
	SET_VFLG (0);
	SET_CFLG (0);
	SET_ZFLG (dst_hi == 0 && dst_lo == 0);
	SET_NFLG (((uae_s32)dst_hi) < 0);
	if (extra & 0x400)
	    _68k_dreg(extra & 7) = dst_hi;
	else if ((dst_hi != 0 || (dst_lo & 0x80000000) != 0)
		 && ((dst_hi & 0xffffffff) != 0xffffffff
		     || (dst_lo & 0x80000000) != 0x80000000))
	{
	    SET_VFLG (1);
	}
	_68k_dreg((extra >> 12) & 7) = dst_lo;
    } else {
	/* unsigned */
	uae_u32 dst_lo,dst_hi;

	mul_unsigned(src,(uae_u32)_68k_dreg((extra >> 12) & 7),&dst_hi,&dst_lo);

	SET_VFLG (0);
	SET_CFLG (0);
	SET_ZFLG (dst_hi == 0 && dst_lo == 0);
	SET_NFLG (((uae_s32)dst_hi) < 0);
	if (extra & 0x400)
	    _68k_dreg(extra & 7) = dst_hi;
	else if (dst_hi != 0) {
	    SET_VFLG (1);
	}
	_68k_dreg((extra >> 12) & 7) = dst_lo;
    }
#endif
}
static char* ccnames[] =
{ "T ","F ","HI","LS","CC","CS","NE","EQ",
  "VC","VS","PL","MI","GE","LT","GT","LE" };

void m68k_reset (void)
{
    uae_regs.kick_mask = 0x00F80000;
    uae_regs.spcflags = 0;

    if (savestate_state == STATE_RESTORE)
    {
	    m68k_setpc (uae_regs.pc);
	    uae_regs.s = (uae_regs.sr >> 13) & 1;
	    MakeFromSR();
	    if (uae_regs.s)
		_68k_areg(7) = uae_regs.isp;
	    else
		_68k_areg(7) = uae_regs.usp;
	    return;
    }
    _68k_areg(7) = get_long (0x00f80000);
    m68k_setpc (get_long (0x00f80004));
    refill_prefetch (m68k_getpc (), 0);
    fill_prefetch_0 ();
    uae_regs.s = 1;
    uae_regs.m = 0;
    uae_regs.stopped = 0;
    uae_regs.t1 = 0;
    uae_regs.t0 = 0;
    SET_ZFLG (0);
    SET_XFLG (0);
    SET_CFLG (0);
    SET_VFLG (0);
    SET_NFLG (0);
    uae_regs.intmask = 7;
    uae_regs.vbr = uae_regs.sfc = uae_regs.dfc = 0;
    uae_regs.fpcr = uae_regs.fpsr = uae_regs.fpiar = 0;
}

unsigned long REGPARAM2 op_illg (uae_u32 opcode)
{
    uaecptr pc = m68k_getpc ();

#ifdef DEBUG_UAE4ALL
    dbgf("INVALID OPCODE 0x%X at PC=0x%X -> ",opcode,pc);
#endif
    if (cloanto_rom && (opcode & 0xF100) == 0x7100) {
#ifdef DEBUG_UAE4ALL
	dbg("cloanto");
#endif
	_68k_dreg((opcode >> 9) & 7) = (uae_s8)(opcode & 0xFF);
	m68k_incpc (2);
	fill_prefetch_0 ();
	return 4;
    }

    compiler_flush_jsr_stack ();
    if (opcode == 0x4E7B && get_long (0x10) == 0 && (pc & 0xF80000) == 0xF80000) {
#ifdef DEBUG_UAE4ALL
	dbg("68020");
#endif
	write_log ("Your Kickstart requires a 68020 CPU. Giving up.\n");
	broken_in = 1;
	set_special (SPCFLAG_BRK);
	quit_program = 1;
    }
    if (opcode == 0xFF0D) {
	if ((pc & 0xF80000) == 0xF80000) {
#ifdef DEBUG_UAE4ALL
	    dbg("dummy");
#endif
	    // This is from the dummy Kickstart replacement
	    uae_u16 arg = get_iword (2);
	    m68k_incpc (4);
	    ersatz_perform (arg);
	    fill_prefetch_0 ();
	    return 4;
	} else if ((pc & 0xFFFF0000) == RTAREA_BASE) {
#ifdef DEBUG_UAE4ALL
	    dbg("stop");
#endif
	    // User-mode STOP replacement 
	    m68k_setstopped (1);
	    return 4;
	}
    }

    if ((opcode & 0xF000) == 0xA000 && (pc & 0xFFFF0000) == RTAREA_BASE) {
#ifdef DEBUG_UAE4ALL
	dbg("call");
#endif
	// Calltrap.
#ifdef USE_AUTOCONFIG
	m68k_incpc(2);
	call_calltrap (opcode & 0xFFF);
	fill_prefetch_0 ();
#endif
	return 4;
    }

    if ((opcode & 0xF000) == 0xF000) {
#ifdef DEBUG_UAE4ALL
	dbg("exp8");
#endif
	Exception(0xB,0);
	return 4;
    }
    if ((opcode & 0xF000) == 0xA000) {
	if ((pc & 0xFFFF0000) == RTAREA_BASE) {
#ifdef DEBUG_UAE4ALL
	    dbgf("call +");
#endif
	    // Calltrap. 
#ifdef USE_AUTOCONFIG
	    call_calltrap (opcode & 0xFFF);
#endif
	}
#ifdef DEBUG_UAE4ALL
	dbg("expA");
#endif
	Exception(0xA,0);
	return 4;
    }
#ifdef DEBUG_UAE4ALL
    dbg("Real invalid");
#endif
    write_log ("Illegal instruction: %04x at %08lx\n", opcode, pc);
    Exception (4,0);
    return 4;
}

void mmu_op(uae_u32 opcode, uae_u16 extra)
{
    if ((opcode & 0xFE0) == 0x0500) {
	// PFLUSH 
	mmusr = 0;
	write_log ("PFLUSH\n");
    } else if ((opcode & 0x0FD8) == 0x548) {
	// PTEST 
	write_log ("PTEST\n");
    } else
	op_illg (opcode);
}

static int n_insns = 0, n_spcinsns = 0;

static uaecptr last_trace_ad = 0;

static void do_trace (void)
{
    if (uae_regs.t1) {
	last_trace_ad = m68k_getpc ();
	unset_special (SPCFLAG_TRACE);
	set_special (SPCFLAG_DOTRACE);
    }
}

extern int libretro_frame_end; /* Buustar */
extern uae_u8 *extendedkickmemory;

static int do_specialties (int cycles)
{
    if (uae_regs.spcflags & SPCFLAG_COPPER)
    {
#ifdef DEBUG_M68K
	dbg("do_specialties -> do_copper");
#endif
	do_copper ();
    }

    /*n_spcinsns++;*/
    while ((uae_regs.spcflags & SPCFLAG_BLTNASTY) && cycles > 0) {
	int c = blitnasty();
	if (!c) {
	    cycles -= 2 * CYCLE_UNIT;
	    if (cycles < CYCLE_UNIT)
		cycles = 0;
	    c = 1;
	}
#ifdef DEBUG_M68K
	dbgf("do_specialties -> do_cycles BLTNASTY %i\n",c);
#endif
	do_cycles (c * CYCLE_UNIT);
	if (uae_regs.spcflags & SPCFLAG_COPPER)
	{
#ifdef DEBUG_M68K
	    dbg("do_specialties -> do_copper BLTNASTY");
#endif
	    do_copper ();
	}
	if (libretro_frame_end)
	    break;
    }

    run_compiled_code();
    if (uae_regs.spcflags & SPCFLAG_DOTRACE) {
#ifdef DEBUG_INTERRUPTS_EXTRA
	dbgf("EXCEPCION TRAZA, PC=0x%X\n",m68k_getpc());
#endif
	Exception (9,last_trace_ad);
    }

#if defined(DEBUG_M68K) && !defined(SPECIAL_DEBUG_INTERRUPTS)
    if (int2doint)
    {
#ifdef DEBUG_INTERRUPTS_EXTRA
	    dbg("--> INT2DOINT");
#endif
	    int2doint=0;
	    unset_special(SPCFLAG_INT);
	    set_special(SPCFLAG_DOINT);
    }
#endif

    while (uae_regs.spcflags & SPCFLAG_STOP) {
	/* Buustar: Spiel hat INTENA vor AROS WaitTOF() geloescht (KS 1.3 schaltet VERTB dort wieder ein) */
	if (extendedkickmemory && m68k_getpc () >= 0xE00000 && uae_regs.intmask < 3 && (intena & 0x4020) != 0x4020) {
	    intena |= 0x4020;
	    if (intena & intreq)
		set_special (SPCFLAG_INT);
	}
	if (uae_regs.spcflags & (SPCFLAG_INT | SPCFLAG_DOINT)){
	    int intr = intlev ();
	    unset_special (SPCFLAG_INT | SPCFLAG_DOINT);
	    if (intr != -1 && intr > uae_regs.intmask) {
#ifndef DEBUG_M68K
		Interrupt (intr);
#else
		set_special(SPCFLAG_INT);
		unset_special(SPCFLAG_DOINT);
#endif
		uae_regs.stopped = 0;
		unset_special (SPCFLAG_STOP);
		break;
	    }
	}
#ifdef DEBUG_M68K
	dbg("CPU STOPPED !");
#endif
	do_cycles (4 * CYCLE_UNIT);
	if (uae_regs.spcflags & SPCFLAG_COPPER)
	{
#ifdef DEBUG_M68K
    		dbg("do_specialties -> do_copper STOPPED");
#endif
    		do_copper ();
	}
	if (libretro_frame_end || (uae_regs.spcflags & SPCFLAG_BRK))
	    break;
    }

    if (uae_regs.spcflags & SPCFLAG_TRACE)
	do_trace ();

    if ((uae_regs.spcflags & SPCFLAG_DOINT)&&(!(uae_regs.spcflags & SPCFLAG_INT))) {
	int intr = intlev ();
#ifdef DEBUG_INTERRUPTS_EXTRA
	dbgf("DOINT : intr = %i, intmask=%i\n", intr,uae_regs.intmask);
#endif
	unset_special (SPCFLAG_DOINT);
	if (intr != -1 && intr > uae_regs.intmask) {
	    Interrupt (intr);
	    uae_regs.stopped = 0;
	}
    }
    if (uae_regs.spcflags & SPCFLAG_INT) {
#ifdef DEBUG_INTERRUPTS_EXTRA
	dbg("ESTAMOS EN INT -> PASAMOS A DOINT");
#endif
	unset_special (SPCFLAG_INT);
	set_special (SPCFLAG_DOINT);
    }
    if (uae_regs.spcflags & SPCFLAG_BRK ) {
//printf("BRK state=%X, flags=%X, PC=%X\n",savestate_state,_68k_spcflags,_68k_getpc());fflush(stdout);
	unset_special (SPCFLAG_BRK);
	return 1;
    }
    return 0;
}

static double cycles_factor;


/* Same thing, but don't use prefetch to get opcode.  */
static void m68k_run (void)
{
    libretro_frame_end=0;
    for (;;) {
	int cycles;
	uae_u32 opcode = get_iword (0);

#ifdef DEBUG_M68K
	int exec_opcode=1;
	dbg_cycle(opcode);
#ifndef SPECIAL_DEBUG_INTERRUPTS
	if ((uae_regs.spcflags & SPCFLAG_DOINT)&&(!(uae_regs.spcflags & SPCFLAG_INT))) {
		int intr = intlev ();
		if (intr != -1 && intr > uae_regs.intmask) 
		{
#ifdef DEBUG_INTERRUPTS_EXTRA
			dbg("EN ESPERA");
#endif
			exec_opcode=0;
			int2doint++;
		}
	}
#endif
	if (exec_opcode)
	{
#endif
		uae4all_prof_start(0);
		cycles = (*cpufunctbl[opcode])(opcode);
		uae4all_prof_end(0);
#ifdef DEBUG_M68K

/*
if ((opcode==0xD984)&&(_68k_dreg(4)==0x00000000))
{
_68k_sreg&=0xFFFD;
SET_VFLG(0);
}
*/

	}
	cycles=3413;
#else
	cycles = (((double)cycles)*cycles_factor);
#endif

	uae4all_prof_start(1);
        do_cycles (cycles);
	if (uae_regs.spcflags) {
	    if (do_specialties (cycles))
		return;
	}
	uae4all_prof_end(1);
    	if (libretro_frame_end) return;
    }
}

int in_m68k_go = 0, bu_steht = 0; /* Buustar: Prozessor steht (Absturz) */

void m68k_go (int may_quit)
{
    gui_purge_events();
    if (in_m68k_go || !may_quit) {
	write_log ("Bug! m68k_go is not reentrant.\n");
	abort ();
    }

    update_68k_cycles ();

    in_m68k_go++;
    for (;;) {

	if (quit_program > 0) {
	    if (quit_program == 1)
		break;
	    quit_program = 0;
	    if (savestate_state == STATE_RESTORE) {

		    restore_state (savestate_filename);
	    }
	    m68k_reset ();
	    reset_all_systems ();
	    customreset ();
	    /* We may have been restoring state, but we're done now. */
	    savestate_restore_finish ();
	    handle_active_events ();
	    if (uae_regs.spcflags)
		do_specialties (0);
	}
	m68k_run();
	if (libretro_frame_end) { bu_steht = 0; break; }
	if (++bu_steht > 200) break; /* ohne Bild zurueck: Absturz, sonst haengt die ganze Seite */
    }
    in_m68k_go--;
#ifdef DEBUG_UAE4ALL
    puts("BYE?");
#endif
}

void check_prefs_changed_cpu (void)
{
	int i;
	switch(m68k_speed)
	{
		case 6:
			cycles_factor=4.0;
			for(i=0;i<40;i++)
				next_vpos[i]=40;
			for(i=40;i<280;i++)
				next_vpos[i]=i+1;
			for(i=280;i<312;i++)
				next_vpos[i]=510;
			break;
		case 5:
			cycles_factor=(3.0/2.0);
			for(i=0;i<40;i++)
				next_vpos[i]=40;
			for(i=40;i<280;i++)
				next_vpos[i]=i+1;
			for(i=280;i<312;i++)
				next_vpos[i]=510;
			break;
		case 4:
			cycles_factor=(3.0/2.0);
			for(i=0;i<40;i++)
				next_vpos[i]=40;
			for(i=40;i<279;i++)
				next_vpos[i]=i+1;
			for(i=279;i<312;i++)
				next_vpos[i]=510;
			break;
		case 3:
			cycles_factor=(4.0/3.0);
			for(i=0;i<20;i++)
				next_vpos[i]=20;
			for(i=20;i<280;i++)
				next_vpos[i]=i+1;
			for(i=280;i<306;i++)
				next_vpos[i]=306;
			for(i=306;i<311;i++)
				next_vpos[i]=i+1;
			for(i=311;i<512;i++)
				next_vpos[i]=510;
			break;
		case 2:
			cycles_factor=(4.0/3.0);
			for(i=0;i<20;i++)
				next_vpos[i]=20;
			for(i=20;i<280;i++)
				next_vpos[i]=i+1;
			for(i=280;i<306;i++)
				next_vpos[i]=306;
			for(i=306;i<311;i++)
				next_vpos[i]=i+1;
			for(i=311;i<512;i++)
				next_vpos[i]=510;
			break;
		case 1:
			cycles_factor=1.0;
			for(i=0;i<512;i++)
				next_vpos[i]=i+1;
			break;
		default:
			cycles_factor=1.0;
			for(i=0;i<512;i++)
				next_vpos[i]=i+1;

	}
	next_vpos[511]=0;
}

/* CPU save/restore code */

#define CPUTYPE_EC 1
#define CPUMODE_HALT 1

uae_u8 *restore_cpu (uae_u8 *src)
{
    int i,model,flags;
    uae_u32 l;

    model = restore_u32();
#if 0
    switch (model) {
    case 68000:
	currprefs.cpu_level = 0;
	break;
    case 68010:
	currprefs.cpu_level = 1;
	break;
    case 68020:
	currprefs.cpu_level = 2;
	break;
    default:
	write_log ("Unknown cpu type %d\n", model);
	break;
    }
#endif

    flags = restore_u32();
//    currprefs.address_space_24 = 0;
//    if (flags & CPUTYPE_EC)
//	currprefs.address_space_24 = 1;
    for (i = 0; i < 15; i++)
	uae_regs.uae_regs[i] = restore_u32 ();
    uae_regs.pc = restore_u32 ();
    /* We don't actually use this - we deliberately set prefetch_pc to a
       zero so that prefetch isn't used for the first insn after a state
       restore.  */
    uae_regs.prefetch = restore_u32 ();
    uae_regs.prefetch_pc = uae_regs.pc + 128;
    uae_regs.usp = restore_u32 ();
    uae_regs.isp = restore_u32 ();
    uae_regs.sr = restore_u16 ();
    l = restore_u32();
    if (l & CPUMODE_HALT) {
	uae_regs.stopped = 1;
	set_special (SPCFLAG_STOP);
    } else
	uae_regs.stopped = 0;
#if 0
    if (model >= 68010) {
	regs.dfc = restore_u32 ();
	regs.sfc = restore_u32 ();
	regs.vbr = restore_u32 ();
    }
    if (model >= 68020) {
	caar = restore_u32 ();
	cacr = restore_u32 ();
	uae_regs.msp = restore_u32 ();
    }
#endif
    write_log ("CPU %d%s%03d, PC=%08.8X\n",
	       model/1000, flags & 1 ? "EC" : "", model % 1000, uae_regs.pc);

    return src;
}


uae_u8 *save_cpu (int *len)
{
    uae_u8 *dstbak,*dst;
    int model,i;

    dstbak = dst = (uae_u8 *)malloc(4+4+15*4+4+4+4+4+2+4+4+4+4+4+4+4);
    model = 68000;
    save_u32 (model);					/* MODEL */
    save_u32 (1); //currprefs.address_space_24 ? 1 : 0);	/* FLAGS */
    for(i = 0;i < 15; i++) save_u32 (uae_regs.uae_regs[i]);	/* D0-D7 A0-A6 */
    save_u32 (m68k_getpc ());				/* PC */
    save_u32 (uae_regs.prefetch);				/* prefetch */
    MakeSR ();
    save_u32 (!uae_regs.s ? uae_regs.uae_regs[15] : uae_regs.usp);	/* USP */
    save_u32 (uae_regs.s ? uae_regs.uae_regs[15] : uae_regs.isp);	/* ISP */
    save_u16 (uae_regs.sr);				/* SR/CCR */
    save_u32 (uae_regs.stopped ? CPUMODE_HALT : 0);	/* flags */
#if 0
    if(model >= 68010) {
	save_u32 (regs.dfc);				/* DFC */
	save_u32 (regs.sfc);				/* SFC */
	save_u32 (regs.vbr);				/* VBR */
    }
    if(model >= 68020) {
	save_u32 (caar);				/* CAAR */
	save_u32 (cacr);				/* CACR */
	save_u32 (regs.msp);				/* MSP */
    }
#endif
    *len = dst - dstbak;
    return dstbak;
}
