/* Ein laufender Amiga: Bild, Ton, Takt, Disketten, Spielstaende. */
(function(){'use strict';
const hol=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u);return new Uint8Array(await r.arrayBuffer());};
const c=document.getElementById('bild'),rahmen=document.getElementById('gehaeuse');let g,tw=0,ctx,gain,prog;
function gl(w,h){if(g&&!g.isContextLost()&&tw===w)return;g=c.getContext('webgl',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:false});if(!g)throw Error('webgl');tw=w;
  const sh=(t,q)=>{const x=g.createShader(t);g.shaderSource(x,q);g.compileShader(x);return x;};prog=g.createProgram();
  g.attachShader(prog,sh(g.VERTEX_SHADER,'attribute vec2 p;varying highp vec2 v;uniform float zeilen;uniform vec2 quer;void main(){v=vec2(quer.x+(p.x*.5+.5)*quer.y,(.5-p.y*.5)*zeilen);gl_Position=vec4(p,0,1);}'));
  // scharfe Pixel mit weicher Kante + optionalem CRT-Scanline-Effekt ohne CPU-Last
  g.attachShader(prog,sh(g.FRAGMENT_SHADER,'precision highp float;varying highp vec2 v;uniform sampler2D t;uniform vec2 gr,mal;uniform float crt;void main(){vec2 q=v*gr,f=floor(q)+.5;vec2 e=q-f;vec2 k=sign(e)*max(abs(e)-(.5-.5/mal),0.)*mal;vec3 col=texture2D(t,(f+k)/gr).rgb;if(crt>0.0){col*=1.0-crt*(0.5-0.5*cos(v.y*gr.y*6.2831853));}gl_FragColor=vec4(col,1.0);}'));
  g.linkProgram(prog);g.useProgram(prog);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);
  const l=g.getAttribLocation(prog,'p');g.enableVertexAttribArray(l);g.vertexAttribPointer(l,2,g.FLOAT,false,0,0);g.bindTexture(g.TEXTURE_2D,g.createTexture());
  for(const [a,b] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,a,b);}
/* Kurzer Tonweg: latencyHint 0 und die eigene Rate der Box (jede Umrechnung kostet dort laufend Ton). Verliert ein Geraet
   trotzdem Ton, wechselt tonPruefen() auf den sicheren Weg und merkt sich das. ?hint=/?rate= nur zum Messen. */
const FRAGE=n=>(x=>x?+x[1]:null)(new RegExp('[?&]'+n+'=([\\d.]+)').exec(location.search)),ZIEL=.05,STAU=.2; // Sekunden Vorrat vor der Tonuhr
let R=44100,sicherTon=false;try{sicherTon=localStorage.getItem('buuTon')==='sicher';}catch(e){}
function tonAn(){if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;const h=FRAGE('hint'),o={latencyHint:h!==null?h:sicherTon?'interactive':0};if(FRAGE('rate'))o.sampleRate=FRAGE('rate');ctx=new A(o);R=ctx.sampleRate;gain=ctx.createGain();gain.gain.value=.9;gain.connect(ctx.destination);
  // Chromium legt den Ausgang nach 30 s voelliger Stille schlafen. Beim Aufwachen (Bluetooth!) staut sich der Ton. Ein unhoerbar kleiner Wert haelt ihn wach.
  if(ctx.createConstantSource){const w=ctx.createConstantSource();w.offset.value=2e-5;w.connect(ctx.destination);w.start();}}if(ctx.state!=='running')ctx.resume().catch(()=>{});}
/* Ein einziger, dauernd laufender Ringpuffer statt 50 Tonstuecken je Sekunde: jedes neue Tonstueck kostete auf der Box ab und zu 8 ms Ton.
   Vor der Schreibstelle steht immer eine halbe Sekunde Stille, damit bei einem Stocken nichts Altes nachklingt. */
let ring=null,ringGeht=false;const TL=new Float32Array(8192),TR=new Float32Array(8192);
/* Manche Browser kopieren den Puffer beim Start; dort bleibt es bei einzelnen Tonstuecken */
(async()=>{const O=window.OfflineAudioContext;if(!O)return;const o=new O(1,1280,44100),b=o.createBuffer(1,1280,44100),q=o.createBufferSource();q.buffer=b;q.loop=true;q.connect(o.destination);q.start(0);
  o.suspend(640/44100).then(()=>{b.getChannelData(0).fill(1);o.resume();});const e=await o.startRendering();ringGeht=e.getChannelData(0)[1200]>.5;})().catch(()=>{});
function ringAn(){const L=R*2,b=ctx.createBuffer(2,L,R),q=ctx.createBufferSource(),s0=Math.ceil(ctx.currentTime*R)+Math.round(R*.02);q.buffer=b;q.loop=true;q.connect(gain);q.start(s0/R);ring={ctx,s0,L,l:b.getChannelData(0),r:b.getChannelData(1)};}
const ringTeil=(p,n,f)=>{let i=((p-ring.s0)%ring.L+ring.L)%ring.L,o=0;while(n>0){const m=Math.min(n,ring.L-i);f(i,m,o);o+=m;n-=m;i=0;}};
const ringLeer=(p,n)=>ringTeil(p,Math.min(n,ring.L),(i,m)=>{ring.l.fill(0,i,i+m);ring.r.fill(0,i,i+m);});
class Amiga{
  constructor(){this.laeuft=false;this.schnell=false;this.raf=0;this.df=[null,null];this.hdfId=null;this.crtVal=0;this.neu=()=>{};this.vor=0;this.fertig=()=>{};this.probe=new Float32Array(4096);this.rest=0;this.letzt=0;this.pos=0;this.wartet=[];this.versatz=[];this.ut=-1;this.un=0;this.front=0;this.nr=0;this.stat={b:0,last:0,leer:0,t:0};}
  /* Alles lesen und auspacken, bevor eine laufende Partie endet. kick: Uint8Array oder null (AROS). stand: gepacktes Abbild oder null */
  static async vorbereiten({kick,speicher,cpu,aga,hdf,stand}){if(!stand&&kick)return {kick,speicher,cpu,aga,hdf};let roh,arosRom;
    if(stand){try{roh=await Zip.entgz(stand);}catch(e){}if(!roh||!Abbild.passt(roh))throw Error(t('standKaputt'));return {roh,cpu,aga,hdf};}
    if(hdf||aga||speicher==='2m'||speicher==='6m'||cpu==='020'){arosRom=await Zip.entgz(await hol('kern/aros.romz?v='+KERN));return {arosRom,speicher:speicher==='512'?'1m':(speicher||(aga?'6m':'2m')),cpu:aga?'020':cpu,aga,hdf};}
    roh=await Zip.entgz(await hol('kern/aros.abb?v='+KERN));return {roh,cpu,aga};}
  async bereit({kick,arosRom,speicher,cpu,aga,hdf,roh}){const M=this.M=await Buustar({locateFile:f=>'kern/'+f+'?v='+KERN,print(){},printErr(){}});
    if(M._bu_aga_set)M._bu_aga_set(aga?1:0);
    if(M._bu_cpu)M._bu_cpu((aga||cpu==='020')?2:0);
    if(hdf){M.FS.writeFile('/dh0.hdf',hdf.daten);this.hdfId=hdf.id;if(!roh)M.FS.writeFile('/df0.adf',new Uint8Array(901120));const p=M.stringToNewUTF8('/dh0.hdf');M._bu_hdf(p);M._free(p);}
    if(roh){Abbild.auspacken(roh,M.HEAPU8);}
    else if(arosRom){M.FS.writeFile('/kick.rom',arosRom.subarray(0,524288));M.FS.writeFile('/ext.rom',arosRom.subarray(524288));
      const f4=speicher==='6m',c2=f4||speicher==='2m';M._bu_chip(c2?2048:1024);M._bu_speicher(f4?0:1024);if(M._bu_fast)M._bu_fast(f4?4096:0);M._bu_start(0,0);}
    else{M.FS.writeFile('/kick.rom',kick);const f4=speicher==='6m',c2=f4||speicher==='2m',g=speicher==='1m';M._bu_chip(c2?2048:g?1024:512);M._bu_speicher(f4?0:(c2||g?1024:512));if(M._bu_fast)M._bu_fast(f4?4096:0);M._bu_start(0,0);}
    this.w=M._bu_breite();this.voll=M._bu_hoehe();this.h=M._bu_sicht();gl(this.w,this.h);return this;}
  diskette(lw,daten,wer){const M=this.M,n='/d'+(++this.nr)+'.adf';M.FS.writeFile(n,daten);const p=M.stringToNewUTF8(n);M._bu_disk(lw,p);M._free(p);this.df[lw]=wer;
    this.alt=(this.alt||[]);this.alt.push(n);if(this.alt.length>4)try{M.FS.unlink(this.alt.shift());}catch(e){}}
  beschrieben(lw){const M=this.M;if(!M._bu_diskinfo(lw,1)||M._bu_diskinfo(lw,3))return null;const p=M._bu_diskmem(lw),n=M._bu_diskinfo(lw,0);if(!p||!n)return null;M._bu_diskinfo(lw,2);return M.HEAPU8.slice(p,p+n);}
  hdfBeschrieben(){const M=this.M;if(!this.hdfId||!M._bu_hdf_dirty||!M._bu_hdf_dirty(0))return null;M._bu_hdf_dirty(1);try{return new Uint8Array(M.FS.readFile('/dh0.hdf'));}catch(e){return null;}}
  setCrt(art){this.crtVal=art==='stark'?0.34:art==='fein'?0.18:0;if(g&&prog){g.uniform1f(g.getUniformLocation(prog,'crt'),this.crtVal);if(this.M)this.malen();}}
  async einfrieren(){return Zip.gz(Abbild.packen(this.M.HEAPU8));}
  /* Mehr als 256 Zeilen (Overscan): Bild etwas schmaler, damit die Pixel gleich bleiben */
  passen(art,unten=0,spar=false){this.wie=[art,unten,spar];this.h=this.M._bu_sicht();this.b=this.M._bu_schau();this.li=this.M._bu_links();const W=innerWidth,H=Math.max(1,innerHeight-unten),z=this.zeilen=art==='gross'?204:this.h,m=(art==='gross'?1:256/this.h)*this.b/320;let w=H*4/3*m,h=H;if(art==='breit')w=Math.min(W,H*16/9);if(w>W){h=h*W/w;w=W;}
    // Nur die WebGL-Zeichenflaeche begrenzen. Seitenverhaeltnis, PAL-Takt und Ton bleiben gleich.
    const d=spar?Math.min(devicePixelRatio||1,960/w,720/h):devicePixelRatio||1;
    c.style.width=w+'px';c.style.height=h+'px';c.style.top=H/2+'px';
    if(rahmen){
      const seite=Math.floor((W-w)/2);
      rahmen.hidden=!this.rahmen||unten>0||seite<85;
      if(!rahmen.hidden)rahmen.style.setProperty('--rand',seite+'px');
    }
    const cw=Math.max(1,Math.round(w*d)),ch=Math.max(1,Math.round(h*d));
    if(c.width!==cw)c.width=cw;if(c.height!==ch)c.height=ch;
    g.viewport(0,0,c.width,c.height);this.tb=0;this.malen();}
  /* Aktueller Ausschnitt: ganze Zeilen (352 breit, bei hoher Aufloesung doppelt), meist 256 Zeilen, bei Zeilensprung 512. Quer beschneidet erst das Zeichnen: li, b */
  inhalt(){const M=this.M,f=M._bu_fein(),o=M._bu_oben(),h=M._bu_sicht();if(!f)return {p:(M._bu_pixel()>>1)+o*this.w,w:this.w,h};const k=M._bu_feinhoehe()/this.voll;return {p:(f>>1)+o*k*this.w*2,w:this.w*2,h:h*k};}
  malen(){if(this.wie&&(this.M._bu_sicht()!==this.h||this.M._bu_schau()!==this.b||this.M._bu_links()!==this.li))return this.passen(...this.wie);const i=this.inhalt();if(this.tb!==i.w||this.th!==i.h){this.tb=i.w;this.th=i.h;const u=n=>g.getUniformLocation(prog,n),z=this.zeilen||this.h;
      g.uniform1f(u('zeilen'),z/this.h);g.uniform2f(u('quer'),this.li/this.w,this.b/this.w);g.uniform2f(u('gr'),i.w,i.h);g.uniform2f(u('mal'),Math.max(1,c.width/(i.w*this.b/this.w)),Math.max(1,c.height/(z*i.h/this.h)));g.uniform1f(u('crt'),this.crtVal||0);}
    g.texImage2D(g.TEXTURE_2D,0,g.RGB,i.w,i.h,0,g.RGB,g.UNSIGNED_SHORT_5_6_5,this.M.HEAPU16.subarray(i.p,i.p+i.w*i.h));g.drawArrays(g.TRIANGLE_STRIP,0,4);}
  vorschau(){const M=this.M,a=document.createElement('canvas');a.width=160;a.height=120;const b=document.createElement('canvas');const {w:W,h:Q,p}=this.inhalt();b.width=W;b.height=Q;const x=b.getContext('2d'),i=x.createImageData(W,Q),d=i.data,H=this.M.HEAPU16;
    for(let k=0;k<W*Q;k++){const v=H[p+k];d[k*4]=(v>>11)*8.2;d[k*4+1]=((v>>5)&63)*4.05;d[k*4+2]=(v&31)*8.2;d[k*4+3]=255;}x.putImageData(i,0,0);const y=a.getContext('2d');y.drawImage(b,W*M._bu_links()/this.w,0,W*M._bu_schau()/this.w,Q,0,0,160,120);return a.toDataURL('image/jpeg',.7);}
  /* Auf TV-Boxen springt ctx.currentTime in Schritten von rund 0,15 s. front = vorderste Lage, geglaettet ueber performance.now().
     Liefert false, solange die Uhr laenger als 0,45 s steht. */
  uhr(t){const n=performance.now()/1000;if(t!==this.ut){this.ut=t;this.un=n;}if(n-this.un>.45){this.versatz=[];return false;}
    const v=this.versatz,d=t-n;while(v.length&&v[v.length-1][1]<=d)v.pop();v.push([n,d]);while(n-v[0][0]>1.5)v.shift();this.front=v[0][1]+n;return true;}
  weg(ab){if(ring&&ring.ctx===ctx)ringLeer(ab?Math.round(ab*R):0,ring.L);for(const [x,t] of this.wartet)if(t>=ab)try{x.stop();x.disconnect();}catch(e){}this.wartet=[];if(!ab)this.pos=0;}
  /* Bleibt die Tonuhr im kurzen Weg stetig zurueck (mehr als 1,5 % in 20 s, zweimal nacheinander), verliert das Geraet Ton: sicherer Weg */
  tonPruefen(){if(sicherTon||FRAGE('hint')!==null)return;const n=performance.now()/1000,d=this.front-n,a=this.pruef;if(!a||a.ctx!==ctx||n-a.zuletzt>1){this.pruef={ctx,t:n,d,zuletzt:n,schlecht:0};return;}a.zuletzt=n;if(n-a.t<20)return;
    a.schlecht=a.d-d>.3?a.schlecht+1:0;a.t=n;a.d=d;if(a.schlecht>1){sicherTon=true;try{localStorage.setItem('buuTon','sicher');}catch(e){}this.weg(0);this.versatz=[];const alt=ctx;ctx=null;ring=null;alt.close().catch(()=>{});tonAn();}}
  /* Fortlaufend auf 882 Werte je Bild umrechnen; Tempo folgt sanft dem Fuellstand, damit nichts knackst. */
  ton(){const M=this.M,n=M._bu_tonlen();if(!n||!ctx||ctx.state!=='running')return;const jetzt=Math.ceil(ctx.currentTime*R);
    if(!this.uhr(ctx.currentTime)){this.weg(0);return;} // Tonuhr steht (Ausgang wacht erst auf): nichts anstauen
    const front=Math.ceil(this.front*R);
    if(this.pos<jetzt+R*.005||this.pos<front-R*.05){if(this.pos)this.stat.leer++;this.weg(0);this.pos=front+Math.round(ZIEL*R);this.rest=0;}
    else if(this.pos>front+STAU*R){this.stat.stau=(this.stat.stau|0)+1;this.weg(jetzt/R+.03);this.pos=front+Math.round(ZIEL*R);this.rest=0;}
    const voll=(this.pos-front)/R,ziel=ZIEL,schritt=n/(R/50)*(1+Math.max(-.006,Math.min(.006,(voll-ziel)*.08))),p=M._bu_ton()>>1,H=M.HEAP16;
    let x=this.rest,k=0;const vl=this.vl||0,vr=this.vr||0;
    for(;x<n&&k<8192;x+=schritt,k++){const i=x|0,f=x-i,a=i?H[p+2*i-2]:vl,b=i?H[p+2*i-1]:vr;TL[k]=(a+(H[p+2*i]-a)*f)/32768;TR[k]=(b+(H[p+2*i+1]-b)*f)/32768;}
    this.rest=x-n;this.vl=H[p+2*n-2];this.vr=H[p+2*n-1];if(!k)return;const tl=TL.subarray(0,k),tr=TR.subarray(0,k);
    if(ringGeht){if(!ring||ring.ctx!==ctx)ringAn();ringTeil(this.pos,k,(i,m,o)=>{ring.l.set(tl.subarray(o,o+m),i);ring.r.set(tr.subarray(o,o+m),i);});ringLeer(this.pos+k,R/2);}
    else{const b=ctx.createBuffer(2,k,R),q=ctx.createBufferSource();b.getChannelData(0).set(tl);b.getChannelData(1).set(tr);q.buffer=b;q.connect(gain);q.start((this.pos-.001)/R); /* knapp vor dem Wert, sonst rundet der Browser manchmal daneben */this.wartet.push([q,this.pos/R]);if(this.wartet.length>40)this.wartet.splice(0,20);}
    if(window.tonMess)tonMess(tl,this.pos/R-this.front,ctx.outputLatency||0);this.tonPruefen();this.pos+=k;}
  los(){if(this.laeuft)return;this.laeuft=true;this.soll=performance.now();this.weg(0);this.versatz=[];this.ut=-1;tonAn();this.stat={b:0,ausgaben:0,last:0,leer:0,t:performance.now()};
    const tick=()=>{if(!this.laeuft)return;this.raf=requestAnimationFrame(tick);const a=performance.now();let z=0;
      /* turbo: langes Nachladen (Solid Gold) von selbst vorspulen, solange der Diskettenmotor laeuft */
      if(this.turbo){const m=this.M._bu_motor()&1;this.motor=m?(this.motor|0)+1:0;const an=this.motor>50;if(an!==!!this.eilig){this.eilig=an;if(!this.schnell)this.turbo(an);}}
      if(this.schnell||this.eilig){do{this.neu();this.M._bu_bild();z++;if(this.vor&&!--this.vor){this.schnell=false;this.fertig();break;}if(this.eilig&&!this.schnell&&!(this.M._bu_motor()&1))break;}while(performance.now()-a<13);this.soll=a;this.pos=0;}
      else{if(a-this.soll>200)this.soll=a-20;while(this.soll<=a&&z<4&&this.laeuft){this.neu();if(!this.laeuft)break;this.M._bu_bild();this.ton();this.soll+=20;z++;}}
      if(z&&this.laeuft){this.malen();this.stat.ausgaben++;}this.stat.b+=z;this.stat.last+=performance.now()-a;};
    this.raf=requestAnimationFrame(tick);}
  halt(){this.laeuft=false;cancelAnimationFrame(this.raf);if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{});}
  ende(){this.halt();if(rahmen)rahmen.hidden=true;this.M=null;}
}
window.Amiga=Amiga;window.tonAn=tonAn;
/* Synthetisches Chinon-Diskettenklackern (16 ms Impuls, gecacht) + Stereo-Boing-Klang fuer das Menue-Intro */
let klickBuf=null;
window.amigaKlick=(spur,pan)=>{if(!ctx||ctx.state!=='running')return;const t0=ctx.currentTime;
  if(pan!==undefined){const o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain(),dest=ctx.createStereoPanner?(()=>{const p=ctx.createStereoPanner();p.pan.value=Math.max(-.85,Math.min(.85,pan));p.connect(gain);return p;})():gain;
    o.type='triangle';o.frequency.setValueAtTime(145,t0);o.frequency.exponentialRampToValueAtTime(46,t0+.22);
    o2.type='sine';o2.frequency.setValueAtTime(320,t0);o2.frequency.exponentialRampToValueAtTime(92,t0+.16);
    g.gain.setValueAtTime(.18,t0);g.gain.exponentialRampToValueAtTime(.001,t0+.23);
    o.connect(g);o2.connect(g);g.connect(dest);o.start(t0);o2.start(t0);o.stop(t0+.24);o2.stop(t0+.18);return;}
  if(!klickBuf||klickBuf.sampleRate!==R){const n=Math.round(R*.016);klickBuf=ctx.createBuffer(1,n,R);const d=klickBuf.getChannelData(0);
    for(let i=0;i<n;i++){const s=i/R,env=Math.exp(-s*290);d[i]=env*(Math.sin(s*1180)*.65+Math.sin(s*6800)*Math.exp(-s*900)*.35);}}
  const q=ctx.createBufferSource(),g=ctx.createGain();q.buffer=klickBuf;q.playbackRate.value=.93+((spur|0)&3)*.03;g.gain.value=.055;
  q.connect(g);g.connect(gain);q.start(t0);};
/* Fuer die Messung: wie viel Ton liegt noch in der Schlange, wie weit hinkt die Tonuhr */
window.tonStand=A=>ctx?{voll:A&&A.pos?A.pos/R-A.front:0,uhr:ctx.currentTime,aus:ctx.outputLatency||0,basis:ctx.baseLatency||0,st:ctx.state+(ringGeht?'/ring':'/stueck')+(sicherTon?'/sicher':'')+'@'+R,luecken:(x=>x?(x.underrunEvents!==undefined?x.underrunEvents:x.fallbackFramesEvents):'?')(ctx.playbackStats||ctx.playoutStats)}:{};
})();
