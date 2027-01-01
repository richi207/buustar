/* Oberflaeche: alles mit Pfeilen, OK und Zurueck bedienbar. */
(function(){'use strict';
const ui=document.getElementById('ui'),meld=document.getElementById('meldung'),lampe=document.getElementById('lampe'),ladebild=document.getElementById('ladebild'),datei=document.getElementById('datei'),bild=document.getElementById('bild');
const W=Speicher;let zur=()=>{},A=null,S=null,ST=null,einst=null,imSpiel=false,lernen=null,tast=false,pausiert=false,mt=0,belegt=false,STDK={},CRTDEF='aus',SCHWUNGDEF='sprung',FLOPPY=true,introAus=null;
/* ---------- Bausteine ---------- */
const el=(n,a={},...k)=>{const e=document.createElement(n);for(const x in a)x==='class'?e.className=a[x]:x.startsWith('on')?e[x]=a[x]:e.setAttribute(x,a[x]);for(const x of k.flat(9))if(x!=null)e.append(x);return e;};
const b=(txt,f,cls='',klein)=>{const e=el('button',{class:cls,tabindex:'-1'},txt,klein?el('small',{},klein):null);e.onclick=()=>{if(!belegt){fokus(e);f(e);}};return e;};
const zeile=(l,r,f)=>{const e=b('',f);e.append(el('span',{},l),el('span',{},r));return e;};
const absaetze=x=>x.split('\n').map(z=>el('p',{},z));
const navFuss=()=>el('div',{class:'navfuss','aria-hidden':'true'},t('navFuss'));
function fokus(e){const o=ui.querySelector('.fokus');if(o)o.classList.remove('fokus');if(e){e.classList.add('fokus');e.focus({preventScroll:true});
  const r=e.getBoundingClientRect(),u=ui.getBoundingClientRect();if(r.top<u.top+12)ui.scrollTop=e.offsetTop<140?0:ui.scrollTop+r.top-u.top-24;else if(r.bottom>u.bottom-12)ui.scrollTop+=r.bottom-u.bottom+24;}}
function zeige(art,zurueck,inhalt,wo){if(introAus){introAus();introAus=null;}ui.className=art||'';ui.textContent='';ui.append(...inhalt.flat(9).filter(Boolean));ui.scrollTop=0;zur=zurueck;const k=[...ui.querySelectorAll('button')];fokus((wo&&(k.find(x=>x.dataset.id===wo)||k.find(x=>x.textContent.startsWith(wo))))||ui.querySelector('.zuerst')||k[0]);}
function meldung(x,ms=3500){clearTimeout(mt);meld.className='';meld.textContent=x||'';meld.style.display=x?'block':'none';if(x&&ms)mt=setTimeout(()=>meld.style.display='none',ms);}
function guruMeldung(x,ms=10000){clearTimeout(mt);meld.className='guru';meld.textContent='';meld.append(el('b',{},t('guruKopf')),el('span',{},x));meld.style.display='block';if(ms)mt=setTimeout(()=>{meld.style.display='none';meld.className='';},ms);}
function bootZeigen(s,e,hd){const sys=(e.aga?'Amiga 1200 · AGA':'Amiga 500 · OCS/ECS')+' · '+((e.aga||e.cpu==='020')?'68EC020':'68000')+' · '+(e.speicher==='6m'?'6 MB':e.speicher==='2m'?'3 MB':e.speicher==='1m'?'2 MB':'1 MB');
  ladebild.textContent='';ladebild.append(el('div',{class:'copper oben'}),el('div',{class:'lbox'},el('div',{class:'ldisk'}),el('div',{class:'schlitz'}),
    el('div',{class:'ltitel'},s.name),el('div',{class:'lsys'},sys),el('div',{class:'lspur',id:'bootspur'},hd?'DH0 · IDE HARD DISK':'DF0 · TRACK 00'),el('div',{class:'lsub'},t('bootSub'))),el('div',{class:'copper unten'}));
  ladebild.style.display='flex';}
function bootAus(){if(ladebild.style.display!=='none'){ladebild.style.display='none';ladebild.textContent='';}}
/* Naechster Knopf in Pfeilrichtung: gleiche Reihe zuerst, sonst genau eine Reihe weiter. Auf und ab bleibt die Spalte gemerkt. */
let spalte=null;
function lauf(ri){const k=[...ui.querySelectorAll('button')],a=ui.querySelector('.fokus');if(!a)return fokus(k[0]);const R=a.getBoundingClientRect(),seit=ri==='left'||ri==='right',mx=!seit&&spalte&&spalte.e===a?spalte.x:(R.left+R.right)/2,my=(R.top+R.bottom)/2;let best,wert=1e9;
  for(const e of k){if(e===a)continue;const r=e.getBoundingClientRect(),x=(r.left+r.right)/2-mx,y=(r.top+r.bottom)/2-my,gl=r.top<R.bottom-6&&r.bottom>R.top+6;let w;
    if(ri==='left'||ri==='right'){if(!gl||(ri==='left'?x>=-2:x<=2))continue;w=Math.abs(x);}
    else{if(gl||(ri==='up'?y>=0:y<=0))continue;const lue=r.left<=mx&&r.right>=mx?0:Math.min(Math.abs(r.left-mx),Math.abs(r.right-mx));w=Math.abs(y)*1000+lue;}
    if(w<wert){wert=w;best=e;}}
  if(best){fokus(best);spalte=seit?null:{e:best,x:mx};}else if(ri==='up')ui.scrollTop=0;else if(ri==='down')ui.scrollTop=ui.scrollHeight;}
const frage=(txt,ja,nein)=>zeige(imSpiel?'ueber':'',nein,[el('h2',{},txt),el('div',{class:'reihe'},b(t('nein'),nein,'zuerst'),b(t('ja'),ja,'rot'))]);
async function sicher(f){try{return await f();}catch(e){console.error(e);protokoll('FEHLER '+(e&&e.stack||e));belegt=false;meldung(t('fehler')+(e&&e.message||e),8000);}}
const LOG=false,protokoll=x=>{if(LOG)fetch('log?m='+encodeURIComponent(x)).catch(()=>{});};
/* ---------- Eingabe ---------- */
Tasten.hoeren((p,ein,doppelt)=>{
  if(lernen){if(ein&&!doppelt){const f=lernen;lernen=null;f(p);}return;}
  if(imSpiel&&ui.classList.contains('leer')){if(doppelt&&einst.halten&&/^(up|down|left|right)$/.test(p))return;
    if(ein&&A.schnell)return spulStopp();
    if(ein&&pausiert){pausiert=false;meldung('');A.los();return;}
    if(!pausiert)ST.platz(p,ein);return;}
  if(!ein||belegt||doppelt)return;
  if(/^(up|down|left|right)$/.test(p))lauf(p);
  else if(p==='ok'||p==='ga'){const f=ui.querySelector('.fokus');if(f)f.click();}
  else if(p==='gb'||p==='gstart')zurueck();});
Tasten.aufPad(()=>{if(!belegt&&(!imSpiel||!A||!A.vor)&&meld.style.display==='none')meldung(t('padDa'),4500);});
let mitZeiger=false;
addEventListener('keydown',e=>{mitZeiger=false;vorrat(e);tonWecken();if(e.ctrlKey||e.metaKey)return;const p=Tasten.platzVon(e);
  if(p==='esc'){e.preventDefault();if(!e.repeat)zurueck();return;}
  if(!p&&e.code&&imSpiel&&ui.classList.contains('leer')&&!pausiert&&!A.schnell&&Tasten.AMI[e.code]!==undefined){e.preventDefault();if(!e.repeat)ST.start('t:'+Tasten.AMI[e.code].toString(16));return;}
  if(!p)return;e.preventDefault();Tasten.runter(p,e);},true);
addEventListener('keyup',e=>{const p=Tasten.platzVon(e);if(p&&p!=='esc'){e.preventDefault();Tasten.hoch(p);}else if(!p&&ST&&Tasten.AMI[e.code]!==undefined)ST.stopp('t:'+Tasten.AMI[e.code].toString(16));},true);
addEventListener('pointerdown',e=>{mitZeiger=!navigator.maxTouchPoints&&('Android' in window||/Android/.test(navigator.userAgent));vorrat(e);tonWecken();},true);
function tonWecken(){if(imSpiel&&A&&A.laeuft)tonAn();}
bild.addEventListener('pointerdown',e=>{if(!imSpiel)return;if(ui.classList.contains('leer')){if(A.schnell)return spulStopp();if(einst.modus==='maus'&&e.pointerType==='mouse'){if(e.button===2)ST.zr=1;else ST.zl=1;}else tippMenu=true;}});
/* Erst beim Loslassen oeffnen, sonst drueckt derselbe Tipp gleich den Knopf darunter */
let tippMenu=false;bild.addEventListener('click',()=>{if(!tippMenu)return;tippMenu=false;if(imSpiel&&ui.classList.contains('leer')){menu();if(mitZeiger)meldung(t('zeiger'),12000);}});
addEventListener('pointerup',()=>{if(ST)ST.zl=ST.zr=0;});addEventListener('contextmenu',e=>{if(imSpiel)e.preventDefault();});
bild.addEventListener('pointermove',e=>{if(ST&&einst.modus==='maus'&&e.pointerType==='mouse'){ST.zx=(ST.zx|0)+Math.round(e.movementX/2);ST.zy=(ST.zy|0)+Math.round(e.movementY/2);}});
(function gp(){Tasten.gamepads();requestAnimationFrame(gp);})();
/* Zurueck-Taste: Vorrat an Verlaufseintraegen, nur bei echter Taste auffuellen (sonst ueberspringt Chromium sie) */
function vorrat(e){const n=(history.state&&history.state.wache)||0;if(e.isTrusted&&!e.repeat&&n<6)history.pushState({wache:n+1},'');} // hoechstens 6: Notausgang, falls einmal alles haengt
addEventListener('popstate',()=>zurueck());
function zurueck(){if(lernen){const f=lernen;lernen=null;f(null);return;}if(belegt)return;if(imSpiel&&ui.classList.contains('leer')){if(A.schnell)return spulStopp();pausiert=false;meldung('');return menu();}zur();}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&imSpiel&&A&&A.M){if(A.laeuft)menu();autoSpeichern();}});
addEventListener('pagehide',()=>{if(imSpiel&&A&&A.M){sichern();autoSpeichern();}});
/* Bei offener Tastatur steht das Bild kleiner darueber, damit man sieht, was man tippt */
let spar=false,rahmen=true;
function einpassen(){if(imSpiel)A.passen(einst.bild,ui.classList.contains('unten')?ui.offsetHeight:0,spar);}
addEventListener('resize',einpassen);
/* ---------- Bibliothek ---------- */
function kopf(kicks){
  return el('header',{class:'deck'},
    Retro.titel(),el('h1',{class:'marke'},el('span',{},'Bruuxer'),el('b',{},'Buustar')),
    el('div',{class:'modelle'},'AMIGA 500 / 1200',el('span',{},kicks?'KICKSTART + AROS':'AROS')));
}
function hauptTaste(i,name,aktion){
  const e=b('',aktion,'funktion');
  e.append(Retro.icon(i),el('span',{},name));
  return e;
}
function sofort(f,i){
  const e=b('',()=>freiSeite(f,()=>haupt(f.name)),'demo');
  e.append(Retro.spielbild(i===1),el('span',{},f.name,el('small',{},i?t('wurm'):t('gold'))));
  return e;
}
function plaetze(s,index){
  const hole=nr=>index.get(s.id+':'+nr);
  const st=[0,1,2].map(hole),au=hole('auto');
  const alle=[au,...st].filter(Boolean).sort((a,b)=>b.zeit-a.zeit);
  const letzt=alle.find(x=>x.kern===KERN);
  return {st,au,letzt,bild:(letzt||alle[0]||{}).bild};
}
async function ladeStand(s,x){
  belegt=true;
  try{
    const stand=await W.hol('staende',x.key);
    if(!stand||stand.kern!==KERN)return meldung(t(stand?'alterStand':'frei'));
    return await starte(s,stand);
  }finally{belegt=false;}
}
function startAuswahl(s,{letzt,au},zurSeite){
  const neu=()=>starte(s);
  return [
    letzt?b(t('weiterH'),()=>sicher(()=>ladeStand(s,letzt)),'haupt'):null,
    b(au&&au.kern===KERN?t('neuSpiel'):t('spielen'),()=>au&&au.kern===KERN?frage(t('autoNeu'),neu,zurSeite):neu(),letzt?'':'haupt')
  ];
}
async function haupt(wo){await autoGesichert.catch(()=>{});const s=(await W.alle('spiele')).sort((x,y)=>y.zeit-x.zeit),kicks=(await W.hol('werte','kicks'))||[];
  for(const x of s)if(!freiVon(x)&&x.profil===undefined&&window.Profile){const pr=Profile.erkennen(x.disks,x.name);if(pr)Profile.anwenden(x,pr,true);else x.profil='';await W.setz('spiele',x.id,x);}
  const index=await W.vorschauen(),bilder=s.map(x=>plaetze(x,index).bild);
  const z=await W.hol('werte','zuletzt'),zs=z&&z.kern===KERN&&s.find(x=>x.id===z.id),zx=zs&&index.get(zs.id+':'+z.nr);
  const weiterB=zx&&zx.kern===KERN?b('',()=>sicher(()=>ladeStand(zs,zx)),'haupt weiter'):null;
  if(weiterB)weiterB.append(el('img',{src:zx.bild,alt:''}),el('span',{class:'ktext'},t('weiterH'),el('small',{},zs.name+' · '+zeitText(zx.zeit))));
  /* Gleicher Name mehrmals: Dateiname dazu */
  const namen=new Map();
  for(const x of s)namen.set(x.name,(namen.get(x.name)||0)+1);
  function karte(x,i){
    const e=b('',()=>spielseite(x),'karte'),hd=x.disks.some(d=>d.hdf);
    const klein=[einstVon(x).aga?'A1200':null,hd?'HD':x.disks.length>1?x.disks.length+' '+t('disketten'):'',
      namen.get(x.name)>1?x.disks[0].name:(freiVon(x)||profilVon(x))?'✓ '+t('tvProfil'):''].filter(Boolean).join(' · ');
    e.append(bilder[i]?el('img',{src:bilder[i],alt:''}):el('span',{class:hd?'disk hd':'disk','aria-hidden':'true'}),
      el('span',{class:'ktext'},x.name,klein?el('small',{},klein):null));
    e.dataset.id=x.id;return e;
  }
  zeige('start',()=>frage(t('verlassen'),()=>{const n=((history.state&&history.state.wache)||0)+1;history.go(-n);setTimeout(()=>meldung(t('verlassenGeht'),6000),700);},()=>haupt()),[
    kopf(kicks.length),el('p',{class:'unter'},t('unter')),
    weiterB?el('div',{class:'reihe spiele'},weiterB):null,
    el('div',{class:'reihe funktionen'},
      hauptTaste(0,t('freiB')+' ('+FREI.length+')',()=>freiListe()),
      hauptTaste(1,t('laden'),()=>waehle()),
      hauptTaste(2,t('allg'),()=>allgemein()),
      hauptTaste(3,t('hilfe'),()=>hilfe(()=>haupt(t('hilfe'))))),
    el('h2',{class:'rubrik'},s.length?t('eigeneSp')+' · '+s.length:t('sofort')),
    s.length?el('div',{class:'reihe spiele bibliothek'},s.map(karte)):el('div',{class:'reihe demos'},FREI.filter(f=>f.datei).map(sofort)),
    el('div',{class:'reihe klein'},b(t('introB'),()=>bruuxerIntro(()=>haupt(t('introB')))),b(t('alleSp'),()=>extern('https://bruuxer.com/online-games.html','bruuxer.com',()=>haupt(t('alleSp')))),b('Bruuxer.com',()=>extern('https://bruuxer.com/','bruuxer.com',()=>haupt('Bruuxer.com')))),navFuss()],wo);
  }
/* Fremde Seite nur nach Rueckfrage, sonst ist mit einem Fehlklick alles weg */
const extern=(url,x,z)=>frage(t('oeffneF',x),()=>location.assign(url),z);
const startKnopf=(nein,id)=>b(t('startB'),()=>imSpiel?frage(t('endeF'),()=>beenden(true),nein):haupt(id));
const hilfe=z=>zeige('',z,[el('h1',{},t('hilfe')),el('div',{class:'reihe'},b(t('woher'),()=>woher(()=>hilfe(z)),'haupt'),b(t('startB'),z)),absaetze(t('hilfeT'))]);
const woher=z=>zeige('',z,[el('h1',{},t('woher')),absaetze(t('woherT')),el('div',{class:'reihe'},b(t('zurueck'),z,'zuerst'),b(t('startB'),()=>haupt(t('hilfe'))),b('itch.io',()=>extern('https://itch.io/games/downloadable/tag-amiga','itch.io',()=>woher(z))),b('Amiga Forever',()=>extern('https://www.amigaforever.com/games/','amigaforever.com',()=>woher(z))))]);
/* ---------- Freie Spiele ---------- */
const anbieter=u=>/github/i.test(u)?'GitHub':/retroguru/i.test(u)?'Retroguru':'Aminet';
const freiDa=async f=>(await W.alle('spiele')).find(s=>s.disks.some(d=>d.summe===f.summe));
const freiListe=async wo=>{const l=(await W.alle('spiele')).flatMap(s=>s.disks.map(d=>d.summe));zeige('',()=>haupt(t('freiB')),[el('h1',{},t('freiB')+' ('+FREI.length+')'),el('p',{},t('freiP')),
  el('div',{class:'reihe spiele bibliothek'},FREI.map(f=>{const bereit=f.datei||l.includes(f.summe),e=b('',()=>freiSeite(f),'karte');e.append(f.datei?Retro.spielbild(f===FREI[1]):el('span',{class:'disk','aria-hidden':'true'}),el('span',{class:'ktext'},f.name,el('small',{},bereit?t('frei1'):t('frei2',anbieter(f.url)))));return e;})),
  el('div',{class:'reihe'},b(t('startB'),()=>haupt(t('freiB')))),navFuss()],wo);};
async function freiSeite(f,rueck){const da=await freiDa(f);if(da&&!da.vor){Object.assign(da,{name:f.name,vor:f.vor,einst:Object.assign({},da.einst,{kick:'aros'},f.einst),tasten:Object.assign({},da.tasten,{joy:Object.assign({},f.tasten,da.tasten&&da.tasten.joy)})});await W.setz('spiele',da.id,da);} // frueher von Hand geladen: Einstellungen nachreichen
  const z=rueck||(()=>freiListe(f.name)),n=sprache(),stand=da&&plaetze(da,await W.vorschauen(da.id)),vb=stand&&stand.bild;
  zeige('',z,[el('div',{class:'held'},vb?el('img',{class:'heldbild',src:vb,alt:''}):f.datei?Retro.spielbild(f===FREI[1]):el('span',{class:'disk','aria-hidden':'true'}),
      el('div',{class:'heldinfo'},el('h1',{},f.name),el('p',{class:'meta'},t('von')+' '+f.autor+' · '+f.lizenz[n]),el('p',{},f.text[n]))),
    el('p',{class:'tippbox'},f.tasteT[n]),da||f.datei?null:absaetze(t('freiS')),
    el('div',{class:'reihe'},da?startAuswahl(da,stand,()=>freiSeite(f)):f.datei?b(t('spielen'),()=>freiHolen(f),'haupt'):[b(t('holen'),()=>lade(f.url),'haupt'),b(t('oeffnen'),()=>waehle())],
      b(t('seite'),()=>extern(f.seite,new URL(f.seite).host,()=>freiSeite(f,rueck))),b(t('zurueck'),z),b(t('startB'),()=>haupt(t('freiB'))))]);}
const freiHolen=f=>sicher(async()=>{belegt=true;meldung(t('lese'),0);let r;try{const a=await fetch(f.datei);if(!a.ok)throw 0;r=await Import.importieren([new File([await a.arrayBuffer()],f.datei.replace(/^.*\//,''))]);}catch(e){belegt=false;return meldung(t('freiFehl'),7000);}
  belegt=false;meldung('');if(r.spiele[0])return starte(r.spiele[0]);ergebnis(r,()=>freiSeite(f));});
const lade=u=>{const a=el('a',{href:u,download:''});document.body.append(a);a.click();a.remove();};
const lizenz=z=>zeige('',z,[el('h1',{},t('lizenz')),el('div',{class:'reihe'},b(t('zurueck'),z,'zuerst'),b(t('startB'),()=>haupt(t('allg'))),b(t('introB'),()=>bruuxerIntro(()=>lizenz(z))),b(t('quelle'),()=>lade('quellcode.zip')),b(t('gpl'),()=>extern('GPL-2.txt','GPL-2.txt',()=>lizenz(z)))),absaetze(t('lizenzT'))]);
/* Kultiges Amiga Boing-Ball & Copper-Cracktro (nur im Menue aktiv -> 0% Last im Spiel) */
function bruuxerIntro(z){tonAn();const cv=el('canvas'),kn=b(t('zurueck'),z,'introknopf zuerst');
  zeige('',z,[el('div',{class:'introwrap'},cv,kn)]);
  const x=cv.getContext('2d');let raf=0,bx=.32,by=.34,vx=.0052,vy=0,rot=0,sc=0,letzt=performance.now();const txt=t('introScroll'),tilt=.28,ct=Math.cos(tilt),st=Math.sin(tilt);
  const frame=now=>{raf=requestAnimationFrame(frame);const dt=Math.min(2.2,(now-letzt)/16.67);letzt=now;
    const W=cv.width=innerWidth,H=cv.height=innerHeight,R=Math.round(Math.min(W,H)*.155);
    x.fillStyle='#090516';x.fillRect(0,0,W,H);
    /* 1. Klassisches violettes 1984-Amiga-Gitter (Rueckwand + Boden) */
    const gx0=W*.14,gx1=W*.86,gy0=H*.14,gy1=H*.75,gb=H*.9;
    x.strokeStyle='rgba(172,62,235,.55)';x.lineWidth=Math.max(1.4,W/640);x.beginPath();
    for(let i=0;i<=12;i++){const px=gx0+(gx1-gx0)*i/12,fx=W*.03+(W*.94)*i/12;x.moveTo(px,gy0);x.lineTo(px,gy1);x.lineTo(fx,gb);}
    for(let j=0;j<=8;j++){const py=gy0+(gy1-gy0)*j/8;x.moveTo(gx0,py);x.lineTo(gx1,py);}
    for(let j=1;j<=4;j++){const k=j/4,py=gy1+(gb-gy1)*(k*k),lx=gx0+(W*.03-gx0)*(k*k),rx=gx1+(W*.97-gx1)*(k*k);x.moveTo(lx,py);x.lineTo(rx,py);}
    x.stroke();
    /* 2. Regenbogen-Copperbars & BUUSTAR · BRUUXER Titel */
    const cols=['#ff2e38','#ff8a24','#ffe04d','#39d87d','#36a8ff','#9055ff'];
    for(let i=0;i<6;i++){const cy=H*.1+Math.sin(now*.0032+i*.55)*H*.032;const gr=x.createLinearGradient(0,cy-7,0,cy+7);
      gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.5,cols[i]);gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.fillRect(0,cy-7,W,14);}
    x.textAlign='center';x.font=`900 ${Math.round(H*.072)}px system-ui,sans-serif`;
    x.fillStyle='rgba(0,0,0,.65)';x.fillText('BUUSTAR 1.0 · BRUUXER',W/2+3,H*.115+3);
    const tg=x.createLinearGradient(0,H*.05,0,H*.13);tg.addColorStop(0,'#ffe799');tg.addColorStop(.55,'#ff8c38');tg.addColorStop(1,'#ff4438');
    x.fillStyle=tg;x.fillText('BUUSTAR 1.0 · BRUUXER',W/2,H*.115);
    /* 3. Physik + Stereo-Boing beim Aufprall */
    bx+=vx*dt;vy+=.00058*dt;by+=vy*dt;rot+=vx*7.5*dt;
    if(bx<.2){bx=.2;vx=Math.abs(vx);if(window.amigaKlick)amigaKlick(0,-.7);}
    else if(bx>.8){bx=.8;vx=-Math.abs(vx);if(window.amigaKlick)amigaKlick(0,.7);}
    if(by>.74){by=.74;vy=-.0225;if(window.amigaKlick)amigaKlick(0,bx*1.6-.8);}
    const cx=bx*W,cy=by*H;
    /* Weicher Schatten auf dem Gitter */
    x.fillStyle='rgba(0,0,0,.48)';x.beginPath();x.arc(cx+R*.22,cy+R*.12,R*.98,0,6.2832);x.fill();
    /* 3D-karierter rot-weisser Boing-Ball (8x16 Kugelfelder, um 16 Grad geneigt) */
    const pt=(la,lo)=>{const cl=Math.cos(la),sl=Math.sin(la),x0=cl*Math.sin(lo),y0=sl,z0=cl*Math.cos(lo);return[cx+R*(x0*ct-y0*st),cy-R*(x0*st+y0*ct)];};
    for(let i=0;i<8;i++){const la0=(i/8-.5)*Math.PI,la1=((i+1)/8-.5)*Math.PI;
      for(let j=0;j<16;j++){const lo0=(j/16)*6.2832+rot,lo1=((j+1)/16)*6.2832+rot,zm=Math.cos((la0+la1)*.5)*Math.cos((lo0+lo1)*.5);
        if(zm<-.08)continue;const [ax,ay]=pt(la0,lo0),[bx1,by1]=pt(la0,lo1),[cx1,cy1]=pt(la1,lo1),[dx1,dy1]=pt(la1,lo0),hell=.62+.38*Math.max(0,zm);
        x.fillStyle=((i+j)&1)?`rgb(${Math.round(236*hell)},${Math.round(28*hell)},${Math.round(36*hell)})`:`rgb(${Math.round(244*hell)},${Math.round(247*hell)},${Math.round(255*hell)})`;
        x.beginPath();x.moveTo(ax,ay);x.lineTo(bx1,by1);x.lineTo(cx1,cy1);x.lineTo(dx1,dy1);x.closePath();x.fill();}}
    /* 4. Klassische Demoszene-Sinus-Laufschrift unten */
    const fs=Math.max(16,Math.round(H*.038)),cw=fs*.64;x.font=`800 ${fs}px ui-monospace,Consolas,monospace`;
    sc=(sc+2.5*dt)%(txt.length*cw);const startIdx=Math.floor(sc/cw),offX=-(sc%cw);
    for(let i=0,n=Math.ceil(W/cw)+2;i<n;i++){const ch=txt[(startIdx+i)%txt.length];if(ch===' ')continue;
      const px=offX+i*cw,py=H*.93+Math.sin(now*.005+(startIdx+i)*.32)*H*.022;
      x.fillStyle='rgba(0,0,0,.7)';x.fillText(ch,px+2,py+2);x.fillStyle=((startIdx+i)&4)?'#ffcf6e':'#7cd4ff';x.fillText(ch,px,py);}
  };
  raf=requestAnimationFrame(frame);introAus=()=>cancelAnimationFrame(raf);}
let nachWahl=null;
function waehle(f){nachWahl=f||null;if(navigator.userActivation&&!navigator.userActivation.isActive)return meldung(t('okBitte'));datei.value='';datei.click();}
datei.onchange=()=>sicher(async()=>{const l=[...datei.files];if(!l.length)return;belegt=true;meldung(t('lese'),0);const r=await Import.importieren(l);await kickVorgabe(r.spiele);belegt=false;meldung('');protokoll('IMPORT '+r.spiele.map(x=>x.name+':'+x.disks.length)+' kick='+r.kicks.length+' fehler='+r.fehler.map(x=>x[0]+'/'+x[1]));
  if(nachWahl){const f=nachWahl;nachWahl=null;return f(r);}
  if(r.spiele.length===1&&!r.fehler.length&&!r.kicks.length)return spielseite(r.spiele[0]);
  ergebnis(r,()=>haupt());});
/* Neue Spiele nehmen das zuletzt gewaehlte System; ohne Wahl die einzige geladene Kickstart, sonst AROS */
async function kickVorgabe(l){const k=(await W.hol('werte','kicks'))||[],z=await W.hol('werte','letzteKick'),x=z==='aros'?z:k.some(y=>y.id===z)?z:k.length===1?k[0].id:'aros';
  for(const s of l){s.einst=s.einst||{};if(!s.einst.kick&&x!=='aros'){s.einst.kick=x;await W.setz('spiele',s.id,s);}}}
function ergebnis(r,z){zeige('',z,[el('h2',{},t(r.spiele.length||r.kicks.length?'geladen':'nichts')),r.kicks.length?el('p',{},t('kickNeu')):null,
  r.fehler.slice(0,12).map(f=>el('p',{},f[0]+': '+t('f_'+f[1],f[2]))),el('div',{class:'liste'},r.spiele.map(x=>b(x.name,()=>spielseite(x)))),el('div',{class:'reihe'},b(t('zurueck'),z),b(t('startB'),()=>haupt()))]);}
async function spielseite(s,wo){await autoGesichert.catch(()=>{});s=await W.hol('spiele',s.id)||s;
  if(!freiVon(s)&&s.profil===undefined&&window.Profile){const pr=Profile.erkennen(s.disks,s.name);if(pr)Profile.anwenden(s,pr,true);else s.profil='';await W.setz('spiele',s.id,s);}
  const stand=plaetze(s,await W.vorschauen(s.id)),{st,au,bild:vb}=stand;
  const fr=freiVon(s),pr=profilVon(s),e=einstVon(s),hd=s.disks.some(d=>d.hdf);
  const chips=[fr?el('span',{class:'chip ok'},t('freiErkannt')):pr?el('span',{class:'chip ok'},t('erkannt')):null,
    e.aga?el('span',{class:'chip ok'},'Amiga 1200 · AGA'):null,
    hd?el('span',{class:'chip hd'},t('hdfChip')):null,
    el('span',{class:'chip'},t('m_modus')+': '+t(e.modus)),e.halten?el('span',{class:'chip'},t('h_'+e.halten)):null,e.schwung&&e.modus!=='maus'?el('span',{class:'chip'},t('sw_chip')+(e.schwung==='sprung'?'':' · '+t('sw_'+e.schwung))):null,
    e.dauer?el('span',{class:'chip'},t('a_dauer').split(' ')[0]):null,e.spieler2?el('span',{class:'chip ok'},'2P'):null,
    el('span',{class:'chip'},(e.kick==='aros'?'AROS':'Kickstart')+((e.aga||e.cpu==='020')?' · 68020':'')+' · '+(e.speicher==='6m'?'6 MB':e.speicher==='2m'?'3 MB':e.speicher==='1m'?'2 MB':'1 MB'))];
  zeige('',()=>haupt(s.id),[
    el('div',{class:'held'},vb?el('img',{class:'heldbild',src:vb,alt:''}):el('span',{class:hd?'disk hd':'disk','aria-hidden':'true'}),
      el('div',{class:'heldinfo'},el('h1',{},s.name),el('p',{class:'meta'},(fr?t('von')+' '+fr.autor+' · ':'')+s.disks.map(d=>d.name).join(' · ')),el('div',{class:'chips'},chips))),
    tippVon(s),
    el('div',{class:'reihe'},startAuswahl(s,stand,()=>spielseite(s)),au||st.some(Boolean)?b(t('weiterSp'),()=>standwahl(s,false,()=>spielseite(s,t('weiterSp')))):null,
      b(t('tastenB'),()=>belegung(s,()=>spielseite(s,t('tastenB')))),b(t('einstB'),()=>optionen(s,()=>spielseite(s,t('einstB'))))),
    el('div',{class:'reihe'},b(t('startB'),()=>haupt(s.id)),b(t('dazu'),()=>waehle(r=>dazu(s,r))),b(t('entf'),()=>frage(t('entfF',s.name),()=>entferne(s),()=>spielseite(s)),'rot')),navFuss()],wo);}
async function dazu(s,r){for(const x of r.spiele){if(x.id===s.id)continue;s=await W.hol('spiele',s.id);let n=Math.max(...s.disks.map(d=>d.nr),0);for(const d of x.disks)s.disks.push(Object.assign(d,{nr:d.nr&&!s.disks.some(y=>y.nr===d.nr)?d.nr:++n}));
    s.disks.sort((a,c)=>a.nr-c.nr);await W.setz('spiele',s.id,s);if(x.disks.length&&!(await W.vorschauen(x.id)).size&&Date.now()-x.zeit<60000)await W.weg('spiele',x.id);}
  if(r.fehler.length)ergebnis({spiele:[],kicks:[],fehler:r.fehler},()=>spielseite(s));else spielseite(s);}
async function entferne(s){await autoGesichert.catch(()=>{});const andere=(await W.alle('spiele')).filter(x=>x.id!==s.id).flatMap(x=>x.disks.map(d=>d.id));
  for(const d of s.disks)if(!andere.includes(d.id)){await W.weg('dateien',d.id);await W.weg('dateien',d.id+':neu');}for(const i of [0,1,2,'auto'])await W.weg('staende',s.id+':'+i);for(const d of s.disks)offen.delete(d.id);const z=await W.hol('werte','zuletzt');if(z&&z.id===s.id)await W.weg('werte','zuletzt');await W.weg('spiele',s.id);haupt();}
/* ---------- Allgemein ---------- */
async function allgemein(wo){const k=(await W.hol('werte','kicks'))||[],z=()=>haupt(t('allg'));
  zeige('',z,[el('h1',{},t('allg')),el('div',{class:'liste zeile'},zeile(t('sprache'),sprache()?'English':'Deutsch',()=>{sprache(1-sprache());W.setz('werte','sprache',sprache());allgemein();}),
      zeile(t('e_schwung'),SCHWUNGDEF?t('sw_'+SCHWUNGDEF):t('aus'),()=>{const l=['sprung','kurz','lang',false];SCHWUNGDEF=l[(l.indexOf(SCHWUNGDEF)+1)%l.length];W.setz('werte','schwung',SCHWUNGDEF);allgemein(t('e_schwung'));}),
      sparTaste(()=>allgemein(t('e_spar'))),
      rahmenTaste(()=>allgemein(t('e_rahmen'))),
      zeile(t('e_crt'),t('crt_'+CRTDEF),()=>{const l=['aus','fein','stark'];CRTDEF=l[(l.indexOf(CRTDEF)+1)%l.length];W.setz('werte','crt',CRTDEF);allgemein(t('e_crt'));}),
      zeile(t('e_floppy'),t(FLOPPY?'an':'aus'),()=>{FLOPPY=!FLOPPY;W.setz('werte','floppy',FLOPPY);allgemein(t('e_floppy'));}),
      zeile(t('kicks'),'',()=>waehle(r=>r.kicks.length?(meldung(t('kickNeu'),6000),allgemein()):ergebnis(r,()=>allgemein()))),
      k.map(x=>zeile('Kickstart: '+x.name,t('entf'),()=>frage(t('kickW',x.name),async()=>{await W.weg('dateien',x.id);await W.setz('werte','kicks',k.filter(y=>y.id!==x.id));allgemein();},()=>allgemein())))),
    el('p',{},t('kicksK')),el('div',{class:'reihe'},b(t('lizenz'),()=>lizenz(()=>allgemein(t('lizenz')))),b(t('startB'),z)),navFuss()],wo);}
const sparTaste=z=>zeile(t('e_spar'),t(spar?'sparAn':'sparAus'),()=>sicher(async()=>{
  await W.setz('werte','spar',!spar);spar=!spar;einpassen();z();
}));
const rahmenTaste=z=>zeile(t('e_rahmen'),t(rahmen?'an':'aus'),()=>sicher(async()=>{
  await W.setz('werte','rahmen',!rahmen);rahmen=!rahmen;
  if(A){A.rahmen=rahmen;einpassen();}z();
}));
const VORG={modus:'joy',kick:'aros',aga:false,cpu:'000',speicher:'512',bild:'normal',crt:'aus',halten:false,schwung:'sprung',tipp:'normal',dauer:false,df1:true,spieler2:false};
const freiVon=s=>FREI.find(f=>(s.disks||[]).some(d=>d.summe===f.summe));
const profilVon=s=>!freiVon(s)&&window.Profile?Profile.von(s):null;
const diskIstAga=s=>!!(s&&s.disks&&s.disks.some(d=>d.aga||/(?:^|[\s([_-])(aga|a1200|a4000|cd32)(?:$|[\s)\]._-])/i.test(d.name||'')));
const einstVon=s=>{const fr=freiVon(s),pr=profilVon(s),hd=!!(s.disks&&s.disks.some(d=>d.hdf)),da=!fr&&diskIstAga(s),e=Object.assign({},VORG,{crt:CRTDEF,schwung:SCHWUNGDEF},da?{aga:true,cpu:'020',speicher:'6m'}:null,fr?fr.einst:pr&&pr.einst,s.einst);
  if(da&&(!s.einst||s.einst.aga===undefined)){e.aga=true;if(!s.einst||!s.einst.cpu)e.cpu='020';if(!s.einst||!s.einst.speicher)e.speicher='6m';}
  if(e.aga){e.cpu='020';if(!s.einst||!s.einst.speicher||e.speicher==='512'||e.speicher==='1m')e.speicher='6m';}
  if(e.kick==='aros'&&(!s.einst||!s.einst.speicher||e.speicher==='512')&&!e.aga&&!(fr&&fr.einst&&fr.einst.speicher)&&!(pr&&pr.einst&&pr.einst.speicher))e.speicher=hd?'2m':'1m';
  else if(e.kick==='aros'&&e.speicher==='512')e.speicher='1m';
  if(e.halten===true)e.halten=(fr||pr)?'lr':'alle';return e;};
async function optionen(s,z,wo){const k=(await W.hol('werte','kicks'))||[],e=einstVon(s),fr=freiVon(s),pr=profilVon(s),floppies=s.disks.filter(d=>!d.hdf),setz=async(n,w,l)=>{s=await W.hol('spiele',s.id);s.einst[n]=w;
    if(n==='aga'){if(w){s.einst.cpu='020';s.einst.speicher='6m';}else{s.einst.cpu='000';if(s.einst.speicher==='6m')s.einst.speicher=s.disks.some(d=>d.hdf)?'2m':'1m';}}
    await W.setz('spiele',s.id,s);if(n==='kick')await W.setz('werte','letzteKick',w);if(S&&S.id===s.id){S=s;Object.assign(einst,einstVon(s));if(n==='modus')karteNeu();if(n==='bild')einpassen();if(n==='crt'&&A)A.setCrt(w);if(n==='halten')ST.fest=0;if(n==='schwung'){ST.schwung=0;ST.schwungAn=false;}if(n==='spieler2')Tasten.setSp2(!!w&&einst.modus!=='maus');}optionen(s,z,l);};
  const rund=(n,l,w,f)=>zeile(t(l),f(e[n]),()=>setz(n,w[(w.indexOf(e[n])+1)%w.length],t(l))),anaus=x=>t(x?'an':'aus');
  zeige(imSpiel?'ueber':'',z,[el('h2',{},s.name+' · '+t('einstB')),el('div',{class:'liste zeile'},
    rund('modus','m_modus',['joy','maus'],x=>t(x)),rund('bild','e_bild',['normal','gross','breit'],x=>t('b_'+x)),rund('crt','e_crt',['aus','fein','stark'],x=>t('crt_'+x)),
    sparTaste(()=>optionen(s,z,t('e_spar'))),
    rahmenTaste(()=>optionen(s,z,t('e_rahmen'))),
    zeile(t('e_floppy'),t(FLOPPY?'an':'aus'),()=>{FLOPPY=!FLOPPY;W.setz('werte','floppy',FLOPPY);optionen(s,z,t('e_floppy'));}),
    rund('halten','e_halten',[false,'lr','alle'],x=>x?t('h_'+x):t('aus')),rund('schwung','e_schwung',[false,'sprung','kurz','lang'],x=>x?t('sw_'+x):t('aus')),rund('tipp','e_tipp',['normal','fein'],x=>t('t_'+x)),rund('dauer','e_dauer',[false,true],anaus),
    rund('spieler2','e_sp2',[false,true],x=>x?t('sp2_an'):t('aus')),
    rund('aga','e_aga',[false,true],x=>t(x?'aga_1':'aga_0')),
    rund('kick','e_kick',['aros',...k.map(x=>x.id)],x=>x==='aros'?t('e_aros'):'Kickstart: '+((k.find(y=>y.id===x)||{}).name||'?')),
    rund('cpu','e_cpu',['000','020'],x=>t('cpu_'+x)),
    rund('speicher','e_sp',e.kick==='aros'?['1m','2m','6m']:['512','1m','2m','6m'],x=>t('e_'+x)),floppies.length>1?rund('df1','e_df1',[true,false],anaus):null),
    imSpiel?el('p',{},t('e_aga')+', '+t('e_kick')+', '+t('e_cpu')+', '+t('e_sp')+': '+t('e_neustart')):null,
    el('div',{class:'reihe'},b(t('zurueck'),z),startKnopf(()=>optionen(s,z,t('startB')),s.id),(fr||pr||diskIstAga(s))?b(t('reset'),async()=>{s=await W.hol('spiele',s.id);const da=!fr&&diskIstAga(s);s.einst=Object.assign({kick:(s.einst&&s.einst.kick)||'aros'},da?{aga:true,cpu:'020',speicher:'6m'}:null,(fr&&fr.einst)||(pr&&pr.einst)||{});if(da)Object.assign(s.einst,{aga:true,cpu:'020',speicher:'6m'});await W.setz('spiele',s.id,s);if(S&&S.id===s.id){S=s;einst=einstVon(s);karteNeu();einpassen();if(A)A.setCrt(einst.crt);Tasten.setSp2(!!einst.spieler2&&einst.modus!=='maus');}optionen(s,z);}):null),imSpiel?null:navFuss()],wo);}
/* ---------- Tasten ---------- */
const KB=[['Esc:45','F1:50','F2:51','F3:52','F4:53','F5:54','F6:55','F7:56','F8:57','F9:58','F10:59','Del:46'],['1:01','2:02','3:03','4:04','5:05','6:06','7:07','8:08','9:09','0:0a','-:0b','⌫:41'],
 ['Q:10','W:11','E:12','R:13','T:14','Y:15','U:16','I:17','O:18','P:19','Tab:42','Return:44'],['A:20','S:21','D:22','F:23','G:24','H:25','J:26','K:27','L:28',';:29','Help:5f','Enter:43'],
 ['Shift:60','Z:31','X:32','C:33','V:34','B:35','N:36','M:37',',:38','.:39','/:3a','Ctrl:63'],['Space:40','▲:4c','▼:4d','◀:4f','▶:4e','Alt:64','A◀:66','A▶:67']];
const KBN={};KB.flat().forEach(x=>{const i=x.lastIndexOf(':');KBN[x.slice(i+1)]=x.slice(0,i);});
const akt=a=>!a?t('a_0'):a[0]==='t'?'⌨ '+(KBN[a.slice(2)]||a.slice(2)):t('a_'+({'s:menu':'menu','s:pause':'pause','s:vor':'vor','s:maus':'smaus','s:kb':'kb'}[a]||a.replace('j:','')));
const platzname=p=>p[0]==='g'?'Gamepad '+p.slice(1).toUpperCase():/^k\d+$/.test(p)?t('p_taste')+p.slice(1):/^\d$/.test(p)?t('p_taste')+p:t('p_'+p)==='p_'+p?p:t('p_'+p);
/* Kurzhinweis zur Steuerung fuer freie und erkannte Spiele */
// Abweichende Vorspaenne nur fuer bekannte Disketten, nicht fuer jeden gleichnamigen Titel.
const startProfil=s=>{
  const p=profilVon(s);
  return p&&p.startT&&p.summe&&s.disks.some(d=>p.summe.includes(d.summe))?p:null;
};
const tippVon=s=>{
  const v=freiVon(s)||profilVon(s);if(!v||!v.tasteT)return null;
  const start=startProfil(s),vm=(v.einst&&v.einst.modus)||'joy';
  if(!start&&einstVon(s).modus!==vm)return null;
  return el('p',{class:'tippbox'},(start?start.startT:v.tasteT)[sprache()]);
};
function startTaste(s){
  const p=startProfil(s);
  if(!p||!p.startTaste)return null;
  const code=Tasten.AMI[p.startTaste];
  return b(p.startTaste,()=>{weiter();ST.tippen('t:'+code.toString(16));},'schnelltaste');
}
const karteVon=(s,m)=>{const o={},v=freiVon(s)||profilVon(s),vm=(v&&v.einst&&v.einst.modus)||'joy';for(const q of [Tasten.STD[m],STDK[m]||{},(m===vm&&v&&v.tasten)||{},(s.tasten&&s.tasten[m])||{}])Object.assign(o,q);return o;};
const karteNeu=()=>{ST.alleLos();ST.karte=karteVon(S,einst.modus);ST.fest=0;ST.dauer=false;};
async function belegung(s,z,wo){s=await W.hol('spiele',s.id);const m=einstVon(s).modus,k=karteVon(s,m);const ord=['up','down','left','right','ok','play','ff','rw','1','2','3','4','5','6','7','8','9','0'],alle=[...ord,...Object.keys(k).filter(x=>!ord.includes(x)&&x[0]!=='g'),...Object.keys(k).filter(x=>x[0]==='g')];
  const setz=async(p,l,a)=>{s=await W.hol('spiele',s.id);s.tasten=s.tasten||{};const q=s.tasten[m]=s.tasten[m]||{},alt=Object.assign({},k[p]);if(l)alt.l=a;else alt.k=a;if(!alt.l)delete alt.l;q[p]=alt;await W.setz('spiele',s.id,s);if(S&&S.id===s.id){S=s;karteNeu();}belegung(s,z,p+(l?'|l':'|k'));};
  const kn=(p,l)=>{const e=zeile(t(l?'lang':'kurz'),akt(l?(k[p]||{}).l:(k[p]||{}).k),()=>aktion(platzname(p)+' · '+t(l?'lang':'kurz'),()=>belegung(s,z,p+(l?'|l':'|k')),a=>setz(p,l,a)));e.dataset.p=p+(l?'|l':'|k');if(p===ord[0]&&!l)e.className='zuerst';e.style.flex='1';return e;};
  zeige(imSpiel?'ueber':'',z,[el('div',{class:'leiste'},el('h2',{style:'margin:0'},t('belegtFuer')+s.name+' · '+t(m)),startKnopf(()=>belegung(s,z),s.id)),el('p',{},t('ta_p')+' '+t('hinweisLang')),
    el('div',{class:'reihe'},b(t('lern'),()=>{meldung(t('lernP'),0);lernen=p=>{meldung('');if(!p)return belegung(s,z);if(k[p])return belegung(s,z,p+'|k');k[p]={};aktion(platzname(p)+' · '+t('kurz'),()=>belegung(s,z),a=>setz(p,0,a));};}),
      b(t('alsStd'),async()=>{STDK[m]=Object.assign({},STDK[m],s.tasten&&s.tasten[m]);await W.setz('werte','stdk',STDK);meldung(t('stdOk'));}),
      b(t('reset'),async()=>{s=await W.hol('spiele',s.id);const v=freiVon(s)||profilVon(s),vm=(v&&v.einst&&v.einst.modus)||'joy';if(s.tasten)delete s.tasten[m];if(m===vm&&v&&v.tasten)s.tasten=Object.assign({},s.tasten,{[m]:Object.assign({},v.tasten)});await W.setz('spiele',s.id,s);if(S&&S.id===s.id){S=s;karteNeu();}belegung(s,z);}),
      STDK[m]?b(t('stdWeg'),()=>frage(t('stdWegF'),async()=>{delete STDK[m];await W.setz('werte','stdk',STDK);if(S&&S.id===s.id)karteNeu();belegung(s,z);},()=>belegung(s,z))):null,b(t('zurueck'),z)),
    alle.map(p=>el('div',{class:'zeile',style:'display:flex;align-items:center'},el('span',{style:'width:9.5rem;flex:none'},platzname(p)),kn(p,0),kn(p,1)))]);
  if(wo){const e=[...ui.querySelectorAll('button')].find(x=>x.dataset.p===wo);if(e)fokus(e);}}
const tastatur=(f,zu)=>el('div',{class:'tast'},KB.map((r,n)=>el('div',{style:'display:flex'},r.map(x=>{const i=x.lastIndexOf(':'),e=b(x.slice(0,i),()=>f('t:'+x.slice(i+1)));e.style.flex=x.startsWith('Space')?'4':'1';return e;}),zu&&n===KB.length-1?(e=>{e.style.flex='3';return e;})(b(t('kbZu'),zu,'rot')):null)));
function aktion(titel,z,f){const g=(n,l)=>[el('p',{style:'margin:10px 0 0'},t(n)),el('div',{class:'reihe'},l.map(a=>b(akt(a),()=>f(a))))];
  zeige(imSpiel?'ueber':'',z,[el('h2',{},titel+' – '+t('waehle')),g('g_joy',['f1','f2','f12','dauer','j:u','j:d','j:l','j:r','j:ul','j:ur','j:dl','j:dr']),g('g_son',['','m1','s:menu','s:pause','s:vor','s:maus','s:kb']),el('p',{style:'margin:10px 0 0'},t('g_kb')),tastatur(f),el('div',{class:'reihe'},b(t('zurueck'),z),startKnopf(()=>aktion(titel,z,f),S&&S.id))]);}
/* ---------- Spiel ---------- */
const diskDaten=async d=>offen.get(d.id)||(await W.hol('dateien',d.id+':neu'))||(await W.hol('dateien',d.id));
async function starte(s,stand){await sicher(async()=>{belegt=true;meldung(t('startet'),0);tonAn();await Promise.all([gesichert.catch(()=>{}),autoGesichert.catch(()=>{})]);
  /* Erst alles lesen und pruefen, dann die laufende Partie beenden: Ein Lesefehler laesst sie stehen */
  const N=await W.hol('spiele',s.id);if(!N)throw Error(t('spielWeg'));const e=einstVon(N);
  let kick=null;if(!stand&&e.kick!=='aros')kick=await W.hol('dateien',e.kick);
  const hd=N.disks.find(d=>d.hdf),floppies=N.disks.filter(d=>!d.hdf);
  let hdf=null;if(hd){const q=await diskDaten(hd);if(!q)throw Error(t('spielWeg'));hdf={id:hd.id,daten:q};}
  const l=[];if(!stand)for(const d of floppies.slice(0,e.df1?2:1)){const q=await diskDaten(d);if(!q)throw Error(t('spielWeg'));l.push([q,d.id]);}
  const v=await Amiga.vorbereiten({kick,speicher:e.speicher,cpu:e.cpu,aga:!!e.aga,hdf,stand:stand&&stand.daten});
  if(A)A.ende();A=null;ST=null;imSpiel=false;S=N;einst=e;autoGesichert=Promise.resolve(true);
  try{const neu=await new Amiga().bereit(v);if(stand){neu.df=stand.df;neu.nr=100;}else l.forEach(([d,id],i)=>neu.diskette(i,d,id));A=neu;}
  catch(x){S=null;weg();await spielseite(N).catch(()=>haupt());throw x;}
  const fr=freiVon(S);if(fr&&fr.turbo)A.turbo=an=>meldung(an?t('laedt'):'',0);
  if(!stand&&!kick&&(S.vor||hdf||e.aga||e.speicher==='2m'||e.speicher==='6m'||e.cpu==='020')){A.schnell=true;A.vor=S.vor?(fr?fr.vor:S.vor):(hdf?1600:1000);A.fertig=()=>{bootAus();meldung('');protokoll('VORGESPULT '+Math.round(performance.now()-A.stat.t)+' ms');};}
  let arosFr=0,arosOk=false,arosRes=0,arosTipp=false;
  ST=new Tasten.Steuerung(A.M,einst,karteVon(S,einst.modus),sonder);gespielt=false;A.neu=()=>{if(!A.vor){gespielt=true;
    if(einst.kick==='aros'&&!arosTipp&&(++arosFr%60)===0){const ex=A.M._bu_peek(4)>>>0;if(ex>=0x400&&ex<0x600000)arosOk=true;else if(arosOk&&ex===0){arosOk=false;if(++arosRes>=2){arosTipp=true;guruMeldung(t('arosTipp'),10000);}}}}ST.bild();};
  imSpiel=true;bild.style.display='block';A.rahmen=rahmen;
  document.getElementById('modell').textContent=einst.aga?'1200':'500';
  A.passen(einst.bild,0,spar);A.setCrt(einst.crt);
  S.zeit=Date.now();await W.setz('spiele',S.id,S);belegt=false;if(A.vor){meldung('');bootZeigen(S,einst,!!hdf);}else{bootAus();meldung(kick||stand||einst.kick==='aros'?(stand?'':t('tipp')):t('kickFehlt'),7000);}protokoll('START '+S.name+' df='+A.df+(hdf?' dh0':''));weiter();if(mitZeiger)meldung(t('zeiger'),12000);});}
function weiter(){ui.className='leer';ui.textContent='';einpassen();tast=false;if(document.activeElement)document.activeElement.blur();ST.alleLos();Tasten.setSp2(!!einst.spieler2&&einst.modus!=='maus');A.los();}
function sonder(a){if(a==='s:menu')menu();else if(a==='s:pause'){pausiert=true;ST.alleLos();A.halt();meldung(t('pause'),0);}else if(a==='s:vor')spulen();else if(a==='s:kb')senden();
  else if(a==='s:maus'){einst.modus=einst.modus==='maus'?'joy':'maus';S.einst.modus=einst.modus;W.setz('spiele',S.id,S);karteNeu();meldung(t('m_modus')+': '+t(einst.modus)+(einst.modus==='maus'?' · '+t('mausTipp'):''),einst.modus==='maus'?6000:2500);}else if(a==='x:dauerAn'||a==='x:dauerAus')meldung(t(a.slice(2)));}
function spulStopp(){A.schnell=false;A.vor=0;bootAus();meldung('');}
function spulen(){ST.alleLos();A.vor=0;bootAus();A.schnell=true;meldung(t('vorAn'),0);}
/* Beschriebene Disketten (Bestenlisten) und automatischen Spielstand auf dem Geraet behalten */
let gesichert=Promise.resolve(),autoGesichert=Promise.resolve(true),gespielt=false;const offen=new Map();
function sichern(){if(A&&A.M){for(const lw of [0,1]){const d=A.df[lw]&&A.beschrieben(lw);if(d)offen.set(A.df[lw],d);}const hd=A.hdfBeschrieben();if(hd)offen.set(A.hdfId,hd);}
  return offen.size?gesichert=gesichert.catch(()=>{}).then(async()=>{for(const [id,d] of [...offen]){await W.setz('dateien',id+':neu',d);if(offen.get(id)===d)offen.delete(id);protokoll('DISK gesichert '+id);}}):gesichert;}
function autoSpeichern(){
  if(!imSpiel||!A||!A.M||!S||A.vor||!gespielt)return autoGesichert;
  const kern=A,id=S.id,df=A.df.slice(),zeit=Date.now();
  gespielt=false;
  const fehler=e=>{
    protokoll('FEHLER AUTOSTAND '+e);
    if(A===kern){gespielt=true;meldung(t('spFehler'),8000);}
    return false;
  };
  // Abbild sofort bei Pause/Home aufnehmen. Erst nach Abschluss der Transaktion freigeben.
  let roh,bild;
  try{roh=Abbild.packen(kern.M.HEAPU8);bild=kern.vorschau();}
  catch(e){return autoGesichert=autoGesichert.then(()=>fehler(e));}
  return autoGesichert=autoGesichert.then(async()=>{
    const daten=await Zip.gz(roh);
    await W.setz('staende',id+':auto',{kern:KERN,zeit,bild,df,daten},{id,nr:'auto',kern:KERN});
    protokoll('AUTOSTAND '+daten.length);
    return true;
  }).catch(fehler);
}
function menu(wo){bootAus();A.halt();ST.alleLos();ST.dauer=false;Tasten.setSp2(false);sichern().catch(e=>{protokoll('FEHLER '+e);meldung(t('diskOffen'),7000);});const z=()=>weiter(),floppies=S.disks.filter(d=>!d.hdf);
  zeige('ueber pause',z,[el('h2',{},S.name+' · '+t('menu')),tippVon(S),el('div',{class:'reihe'},b(t('m_weiter'),z,'haupt'),b(t('m_vor'),()=>{weiter();spulen();}),b(t('m_taste'),()=>senden()),einst.modus==='maus'?null:b(t('m_klick'),()=>{weiter();ST.klick=10;}),startTaste(S)),
    el('div',{class:'reihe'},b(t('m_sp'),()=>standwahl(S,true,()=>menu(t('m_sp')))),b(t('m_la'),()=>standwahl(S,false,()=>menu(t('m_la')))),floppies.length>1?b(t('m_disk'),()=>wechsel()):null),
    el('div',{class:'reihe'},b(t('m_modus')+': '+t(einst.modus),()=>{sonder('s:maus');menu(t('m_modus'));}),b(t('tastenB'),()=>belegung(S,()=>menu(t('tastenB')))),b(t('einstB'),()=>optionen(S,()=>menu(t('einstB'))))),
    el('div',{class:'reihe'},b(t('m_neu'),()=>frage(t('neuF'),()=>starte(S),()=>menu(t('m_neu')))),b(t('m_ende'),()=>frage(t('endeF'),()=>beenden(false),()=>menu(t('m_ende'))),'rot'),b(t('startB'),()=>frage(t('endeF'),()=>beenden(true),()=>menu(t('startB')))))],wo);}
async function beenden(zuStart){
  if(belegt)return;
  belegt=true;meldung(t('speichere'),0);
  const zurPause=()=>menu(zuStart?t('startB'):t('m_ende'));
  let diskOK=true,standOK=false;
  try{
    try{await sichern();}catch(e){diskOK=false;}
    if(diskOK)standOK=await autoSpeichern();
  }finally{belegt=false;meldung('');}
  if(!diskOK)return frage(t('diskVerlust'),()=>{
    offen.clear();gesichert=Promise.resolve();beenden(zuStart);
  },zurPause);
  if(!standOK)return frage(t('autoFehler'),()=>schluss(zuStart),zurPause);
  schluss(zuStart);
}
function weg(){bootAus();A=null;ST=null;imSpiel=false;Tasten.setSp2(false);bild.style.display='none';lampe.style.display='none';meldung('');}
function schluss(zuStart){const s=S;A.ende();weg();S=null;zuStart?haupt(s&&s.id):spielseite(s);}
/* Tastatur ueber dem laufenden Spiel */
function senden(){ST.alleLos();const z=()=>weiter();zeige('ueber unten',z,[tastatur(a=>ST.tippen(a),z)],'Space');einpassen();A.los();}
function wechsel(){const z=()=>menu(t('m_disk')),floppies=S.disks.filter(d=>!d.hdf);zeige('ueber',z,[el('h2',{},t('m_disk')),el('p',{},t('diskTipp')),[0,1].map(lw=>[el('p',{style:'margin:8px 0 0'},t('lw')+' DF'+lw+':'),el('div',{class:'reihe'},floppies.map((d,i)=>b((A.df[lw]===d.id?'● ':'')+(i+1)+' · '+d.name.slice(0,46),()=>sicher(async()=>{await sichern().catch(()=>{});A.diskette(lw,await diskDaten(d),d.id);meldung(t('diskIn')+d.name);weiter();}))))]),el('div',{class:'reihe',style:'margin-top:8px'},b(t('zurueck'),z),startKnopf(()=>wechsel(),S&&S.id))]);}
const zeitText=z=>new Date(z).toLocaleString(sprache()?'en-GB':'de-CH',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
async function standwahl(s,sp,z){await autoGesichert;const {st,au:auto}=plaetze(s,await W.vorschauen(s.id)),au=!sp&&auto,l=au?[au,...st]:st,namen=au?[t('auto'),'1','2','3']:['1','2','3'];
  zeige(imSpiel?'ueber':'',z,[el('h2',{},t(sp?'m_sp':'m_la')),!sp&&!l.some(Boolean)?el('p',{},t('keinStand')):null,el('div',{class:'reihe stand'},l.map((x,i)=>{const nr=namen[i],e=b('',()=>sicher(async()=>{
      if(sp)return x?frage(t('ueberF',nr+' · '+zeitText(x.zeit)),()=>speichere(s,i),()=>standwahl(s,true,z)):speichere(s,i);
      if(!x)return meldung(t('frei'));if(x.kern!==KERN)return meldung(t('alterStand'),6000);return ladeStand(s,x);}));
      if(x)e.append(el('img',{src:x.bild,alt:''}));e.append(nr+' · '+(x?zeitText(x.zeit):t('frei')));return e;})),b(t('zurueck'),z),startKnopf(()=>standwahl(s,sp,z),s.id)]);
  /* Speichern: erster freier Platz, sonst der aelteste. Laden: der juengste, der noch passt */
  const alt=f=>l.map((x,i)=>[x,i]).filter(([x])=>x&&f(x)).sort((x,y)=>y[0].zeit-x[0].zeit).map(x=>x[1]),da=alt(()=>true),frei=l.findIndex(x=>!x),i=sp?(frei>=0?frei:da[da.length-1]):[...alt(x=>x.kern===KERN),...da][0];
  if(i>0)fokus(ui.querySelectorAll('.stand button')[i]);}
async function speichere(s,i){belegt=true;meldung(t('speichere'),0);await autoGesichert.catch(()=>{});await new Promise(r=>setTimeout(r,30));
  try{const d=await A.einfrieren(),x={kern:KERN,zeit:Date.now(),bild:A.vorschau()};await W.setz('staende',s.id+':'+i,Object.assign({df:A.df.slice(),daten:d},x),{id:s.id,nr:i,kern:KERN});gespielt=false;autoGesichert=Promise.resolve(true);protokoll('STAND '+d.length);meldung(t('gesp'));}
  catch(er){protokoll('FEHLER '+er);meldung(t('spFehler'),6000);}belegt=false;menu(t('m_weiter'));}
/* Echte A500/A1200-Gehaeuse-LEDs (POWER mit Audio-Filter-Dimmung + DRIVE mit Spur) & Chinon-Diskettenklackern im selben 250-ms-Takt */
let lt='',letzteSpur=-1,letzterMotor=0,letztePwr=-1,pwrBis=0;
setInterval(()=>{const aktiv=imSpiel&&A&&A.laeuft&&A.M,m=aktiv?A.M._bu_motor():0;
  if(!aktiv){letzterMotor=0;if(lt){lt='';lampe.style.display='none';}return;}
  const sp0=m&1?A.M._bu_spur(0):0,sp1=m&2?A.M._bu_spur(1):0,pwr=!((A.M._bu_peek(0xbfe000)>>>16)&2)?1:0;
  if(A.vor>0){const bs=document.getElementById('bootspur');if(bs)bs.textContent=m&4?'DH0 · IDE HARD DISK':'DF0 · TRACK '+String(sp0).padStart(2,'0');}
  if(!A.schnell&&FLOPPY&&(m&3)){const akt=(m&1)?sp0:(100+sp1);if(akt!==letzteSpur||!(letzterMotor&3)){if(window.amigaKlick)amigaKlick(sp0);letzteSpur=akt;}}
  letzterMotor=m;if(letztePwr<0)letztePwr=pwr;else if(pwr!==letztePwr){letztePwr=pwr;pwrBis=Date.now()+2500;}
  const zeig=!A.vor&&(m||Date.now()<pwrBis),drvTxt=m&4?'DH0':m&1?'DF0 '+String(sp0).padStart(2,'0'):m&2?'DF1 '+String(sp1).padStart(2,'0'):'DRV';
  const key=zeig?`${pwr}|${m}|${drvTxt}`:'';
  if(key!==lt){lt=key;if(!zeig){lampe.style.display='none';return;}
    lampe.textContent='';lampe.append(el('span',{class:'ledg'},'PWR',el('span',{class:pwr?'balken pwr':'balken pwr dim'})),
      el('span',{class:'ledg'},el('span',{class:m&4?'balken drv hd':m?'balken drv an':'balken drv'}),drvTxt));
    lampe.style.display='inline-flex';}},250);
if(LOG)setInterval(()=>{if(!A||!A.laeuft)return;const s=A.stat,d=(performance.now()-s.t)/1000;
  protokoll(`fps=${(s.b/d).toFixed(1)} draw=${(s.ausgaben/d).toFixed(1)} canvas=${bild.width}x${bild.height} last=${(s.last/d/10).toFixed(0)}% leer=${s.leer} schnell=${A.schnell} ton=${(x=>x.st?`${x.st} schlange=${x.voll.toFixed(2)} uhr=${(x.uhr-performance.now()/1000).toFixed(2)} aus=${x.aus.toFixed(2)}/${x.basis.toFixed(2)} luecken=${x.luecken} stau=${s.stau|0}`:'-')(tonStand(A))} pc=${(A.M._bu_pc()>>>0).toString(16)}`);
  A.stat={b:0,ausgaben:0,last:0,leer:0,t:performance.now()};
},5000);
addEventListener('error',e=>protokoll('FEHLER '+e.message));addEventListener('unhandledrejection',e=>protokoll('FEHLER '+(e.reason&&e.reason.stack||e.reason)));
window.__buu={get A(){return A;},get ST(){return ST;},get einst(){return einst;},get floppy(){return FLOPPY;},guru:guruMeldung,intro:bruuxerIntro};
/* ---------- Anfang ---------- */
sicher(async()=>{if(!window.WebAssembly||!window.DecompressionStream||!window.indexedDB)return zeige('',()=>{},[el('h1',{},'Buustar'),el('p',{},t('altBrowser'))]);
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});const sp=await W.hol('werte','sprache');if(sp!==undefined)sprache(sp);STDK=(await W.hol('werte','stdk'))||{};const cr=await W.hol('werte','crt');if(cr)CRTDEF=cr;const sw=await W.hol('werte','schwung');if(sw!==undefined)SCHWUNGDEF=sw;const fl=await W.hol('werte','floppy');if(fl!==undefined)FLOPPY=!!fl;
  spar=!!(await W.hol('werte','spar'));
  rahmen=(await W.hol('werte','rahmen'))!==false;
  if(await W.hol('werte','hinweis'))return haupt();
  zeige('willkommen',()=>history.back(),[kopf(false),
    el('div',{class:'hinweiskarte'},el('h2',{},t('hinweisT')),el('p',{},t('hinweis')),el('p',{},t('hinweis2')),b(t('hinweisOk'),async()=>{await W.setz('werte','hinweis',Date.now());haupt();},'haupt'))]);});
})();
