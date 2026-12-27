"""Uebersetzt uae4all fuer den Browser. Aufruf: python bau.py <name> [zusatz-flags...]"""
import subprocess,sys,os,concurrent.futures as cf
W=os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(os.sep,'/'); Q=W+'/uae4all/uae4all-rpi-HEAD'; name=sys.argv[1]; extra=sys.argv[2:]
if os.path.isdir(W+'/werkzeug'):
    os.environ['EM_CONFIG']=W+'/werkzeug/emscripten.config'; os.environ['EM_CACHE']=W+'/werkzeug/cache'
    EM=[sys.executable,W+'/werkzeug/emscripten/install/emscripten/em++.py']
else: EM=['em++']  # eigenes Emscripten (gebaut mit 7.0.5)
S='''savestate audio autoconf blitfunc blittable blitter cia savedisk compiler custom disk drawing ersatz gfxutil keybuf main md-support memory missing gui sound_retro retrogfx writelog zfile menu/fade vkbd/vkbd m68k/fame/famec m68k/fame/m68k_intrf'''.split()
GPL='--gpl' in extra; extra=[x for x in extra if x!='--gpl']
if GPL: S=[x for x in S if 'fame' not in x]+['m68k/uae/'+x for x in 'newcpu readcpu cpudefs fpp cpustbl cpuemu'.split()]
F=('-O3 -w -Wno-error -std=gnu++14 -fno-exceptions -fno-rtti -fno-strict-aliasing -fwrapv -DGCCCONSTFUNC=__attribute__((const)) -DUSE_UNDERSCORE -DUNALIGNED_PROFITABLE -DREGPARAM= -DOPTIMIZED_FLAGS '
 '-DSHM_SUPPORT_LINKS=0 -DOS_WITHOUT_MEMORY_MANAGEMENT -DVKBD_ALWAYS -D__LIBRETRO__ -DNO_VKBD -DUSE_ALL_LINES -DUSE_ZFILE -DEMULATED_JOYSTICK -DFAME_INTERRUPTS_PATCH -DNO_MAIN_IN_MAIN_C '
 '-DBU_STEREO -DEXACT_AUDIO -DEXACT_CURRENT_HPOS -DUSE_FAME_CORE -DUSE_FAME_CORE_C -DFAME_IRQ_CLOCKING -DFAME_CHECK_BRANCHES -DFAME_EMULATE_TRACE -DFAME_DIRECT_MAPPING -DFAME_BYPASS_TAS_WRITEBACK -DFAME_ACCURATE_TIMING -DFAME_GLOBAL_CONTEXT -DFAME_FETCHBITS=8 -DFAME_DATABITS=8 -DFAME_NO_RESTORE_PC_MASKED_BITS').split()
if GPL: F=[x for x in F if 'FAME' not in x]
F+=['-ffile-prefix-map='+W+'=.']  # keine PC-Pfade im Ergebnis
F+=['-DROM_PATH_PREFIX="./"','-DDATA_PREFIX="./data/"','-DSAVE_PREFIX="./"']+['-I'+p for p in (W+'/uae4all/huelle/inc',Q+'/src',Q+'/src/include',Q+'/src/menu',Q+'/src/vkbd',Q+'/libretro/include',Q+'/libretro/core')]
O=W+'/uae4all/obj/'+name; os.makedirs(O,exist_ok=True)
L=[(Q+'/src/'+s+'.cpp',O+'/'+s.replace('/','_')+'.o') for s in S]+[(W+'/uae4all/huelle/buustar.cpp',O+'/huelle.o')]
cf_=[x for x in extra if not x.startswith('-s')]; lf=[x for x in extra if x.startswith('-s')]
def c(a):
    r=subprocess.run(EM+F+cf_+['-c',a[0],'-o',a[1]],capture_output=True,text=True); return a[0],r.returncode,r.stderr
c(L[-1])  # legt den Zwischenspeicher einmal allein an
bad=0
with cf.ThreadPoolExecutor(6) as p:
    for n,rc,e in p.map(c,L):
        if rc: bad+=1; print('FEHLER',os.path.basename(n)); print('\n'.join([z[:230] for z in e.splitlines() if 'error' in z][:8]))
if bad: sys.exit(1)
A=W+'/uae4all/aus/'+name; os.makedirs(A,exist_ok=True)
r=subprocess.run(EM+['-O3']+[x for x in cf_ if x.startswith(('-m','-f'))]+[o for _,o in L]+['-o',A+'/buustar.js','-sMODULARIZE','-sEXPORT_NAME=Buustar','-sFORCE_FILESYSTEM','-sINITIAL_MEMORY=33554432','-sEXPORTED_FUNCTIONS=_malloc,_free','-sENVIRONMENT=web,worker,node','-sEXPORTED_RUNTIME_METHODS=FS,HEAPU8,HEAPU16,HEAP16,stringToNewUTF8']+lf,capture_output=True,text=True)
print('\n'.join([z[:260] for z in r.stderr.splitlines() if ':INFO:' not in z])[:5000]); print('Rueckgabe',r.returncode)
if not r.returncode: print({f:os.path.getsize(A+'/'+f) for f in os.listdir(A)})
