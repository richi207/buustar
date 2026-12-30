/* Modified by Bruuxer for Buustar, December 2026: AGA 8-bitplane dual playfield, PF2OF and sprite overlay. GNU GPL 2. */
static void LNAME (int dpix, int stoppos)
{


/* CASO DUAL */

    unsigned short *buf = ((unsigned short *)xlinebuffer);
    int spix=src_pixel;

	    // OCS/ECS Dual playfield 
	    int *lookup = bpldualpfpri ? dblpf_ind2 : dblpf_ind1;

#if defined(DREAMCAST)
	    register int resto=(((unsigned)&buf[dpix])&0x1f);
	    if (resto)
		resto=0x20-resto;
	    if (resto>(stoppos-dpix))
		resto=(stoppos-dpix);
	    while (resto>0) {
		register unsigned short d = colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
		buf[dpix++]= d;
	    	spix += SRC_INC;
		resto-=2;
	    }
	    if (dpix >= stoppos) {
		src_pixel = (int)spix;
		return;
	    }

	    unsigned int *d = (unsigned int *)(void *)
		    (0xe0000000 | (((unsigned long)&buf[dpix]) & 0x03ffffe0));
	    unsigned short *s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
	    unsigned n=((stoppos-dpix)>>4);
	    {
		    register unsigned tmp=n<<4;
		    resto=(stoppos-dpix)-tmp;
		    dpix+=tmp;
	    }
	    QACR0 = ((((unsigned int)&buf[dpix])>>26)<<2)&0x1c;
	    QACR1 = ((((unsigned int)&buf[dpix])>>26)<<2)&0x1c;
	    while(n--) {
//		    asm("pref @%0" : : "r" (s + 8));
		    register unsigned dato;

		    dato=*s; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]]; dato|=(((unsigned)*s)<<16);
		    d[0] = dato; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
		    dato=*s; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]]; dato|=(((unsigned)*s)<<16);
		    d[1] = dato; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
		    dato=*s; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]]; dato|=(((unsigned)*s)<<16);
		    d[2] = dato; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
		    dato=*s; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]]; dato|=(((unsigned)*s)<<16);
		    d[3] = dato; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
		    dato=*s; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]]; dato|=(((unsigned)*s)<<16);
		    d[4] = dato; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
		    dato=*s; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]]; dato|=(((unsigned)*s)<<16);
		    d[5] = dato; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
		    dato=*s; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]]; dato|=(((unsigned)*s)<<16);
		    d[6] = dato; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
		    dato=*s; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]]; dato|=(((unsigned)*s)<<16);
		    d[7] = dato; spix += SRC_INC; s = (unsigned short *)&colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
		    asm("pref @%0" : : "r" (d));
		    d+=8;
	    }
	    d = (unsigned int *)0xe0000000;
	    d[0] = d[8] = 0;

	    while (resto>0) {
		    register unsigned short d = colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
		    buf[dpix++]= d;
		    spix += SRC_INC;
		    resto--;
	    }



#else
	    if (bu_aga) {
		const int *agalk = bpldualpfpri ? dblpf_aga2[bpldualpf2of] : dblpf_aga1[bpldualpf2of];
		const uae_u8 xv = bplxor;
		if (has_spix_overlay) {
		    while (dpix < stoppos) {
			uae_u16 ov = spix_overlay[spix];
			int cidx = ov ? (ov & 0xFF) : (agalk[pixdata.apixels[spix]] ^ xv);
			buf[dpix++] = colors_for_drawing.acolors[cidx];
			spix += SRC_INC;
		    }
		} else {
		    while (dpix < stoppos) {
			buf[dpix++] = colors_for_drawing.acolors[agalk[pixdata.apixels[spix]] ^ xv];
			spix += SRC_INC;
		    }
		}
	    } else {
		while (dpix < stoppos) {
		    register unsigned short d = colors_for_drawing.acolors[lookup[pixdata.apixels[spix]]];
		    buf[dpix++] = d;
		    spix += SRC_INC;
		}
	    }
#endif



    src_pixel = (int)spix;
}

#undef LNAME
#undef HDOUBLE
#undef SRC_INC
