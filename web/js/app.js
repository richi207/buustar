/* Oberflaeche: alles mit Pfeilen, OK und Zurueck bedienbar. */
(function(){'use strict';
const ui=document.getElementById('ui'),meld=document.getElementById('meldung'),lampe=document.getElementById('lampe'),datei=document.getElementById('datei'),bild=document.getElementById('bild');
const W=Speicher;let zur=()=>{},A=null,S=null,ST=null,einst=null,imSpiel=false,lernen=null,tast=false,pausiert=false,mt=0,belegt=false,STDK={},CRTDEF='aus';
/* ---------- Bausteine ---------- */
const el=(n,a={},...k)=>{const e=document.createElement(n);for(const x in a)x==='class'?e.className=a[x]:x.startsWith('on')?e[x]=a[x]:e.setAttribute(x,a[x]);for(const x of k.flat(9))if(x!=null)e.append(x);return e;};
const b=(txt,f,cls='',klein)=>{const e=el('button',{class:cls,tabindex:'-1'},txt,klein?el('small',{},klein):null);e.onclick=()=>{if(!belegt){fokus(e);f(e);}};return e;};
const zeile=(l,r,f)=>{const e=b('',f);e.append(el('span',{},l),el('span',{},r));return e;};
const absaetze=x=>x.split('\n').map(z=>el('p',{},z));
const navFuss=()=>el('div',{class:'navfuss','aria-hidden':'true'},t('navFuss'));
function fokus(e){const o=ui.querySelector('.fokus');if(o)o.classList.remove('fokus');if(e){e.classList.add('fokus');e.focus({preventScroll:true});
  const r=e.getBoundingClientRect(),u=ui.getBoundingClientRect();if(r.top<u.top+12)ui.scrollTop=e.offsetTop<140?0:ui.scrollTop+r.top-u.top-24;else if(r.bottom>u.bottom-12)ui.scrollTop+=r.bottom-u.bottom+24;}}
function zeige(art,zurueck,inhalt,wo){ui.className=art||'';ui.textContent='';ui.append(...inhalt.flat(9).filter(Boolean));ui.scrollTop=0;zur=zurueck;const k=[...ui.querySelectorAll('button')];fokus((wo&&(k.find(x=>x.dataset.id===wo)||k.find(x=>x.textContent.startsWith(wo))))||ui.querySelector('.zuerst')||k[0]);}
function meldung(x,ms=3500){clearTimeout(mt);meld.textContent=x||'';meld.style.display=x?'block':'none';if(x&&ms)mt=setTimeout(()=>meld.style.display='none',ms);}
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
function einpassen(){if(imSpiel)A.passen(einst.bild,ui.classList.contains('unten')?ui.offsetHeight:0);}
addEventListener('resize',einpassen);
/* ---------- Bibliothek ---------- */
const juengstesBild=async s=>{const l=[await W.hol('staende',s.id+':auto'),...(await staende(s))].filter(x=>x&&x.bild).sort((a,c)=>c.zeit-a.zeit);return l[0]?l[0].bild:null;};
async function haupt(wo){await autoGesichert.catch(()=>{});const s=(await W.alle('spiele')).sort((x,y)=>y.zeit-x.zeit),kicks=(await W.hol('werte','kicks'))||[];
  for(const x of s)if(!freiVon(x)&&x.profil===undefined&&window.Profile){const pr=Profile.erkennen(x.disks,x.name);if(pr)Profile.anwenden(x,pr,true);else x.profil='';await W.setz('spiele',x.id,x);}
  const bilder=await Promise.all(s.map(juengstesBild));
  let z=await W.hol('werte','zuletzt');const zs=z&&z.kern===KERN&&s.find(x=>x.id===z.id),zx=zs&&await W.hol('staende',zs.id+':'+z.nr);
  const weiterB=zx&&zx.kern===KERN?b('',()=>sicher(async()=>{await autoGesichert.catch(()=>{});const x=await W.hol('staende',zs.id+':'+z.nr);return x&&x.kern===KERN?starte(zs,x):spielseite(zs);}),'haupt weiter'):null;
  if(weiterB)weiterB.append(el('img',{src:z.bild,alt:''}),el('span',{class:'ktext'},t('weiterH'),el('small',{},zs.name+' · '+zeitText(z.zeit))));
  /* Gleicher Name mehrmals: Dateiname dazu */
  const klein=x=>{const ex=einstVon(x);return [ex.aga?'A1200':null,x.disks.some(d=>d.hdf)?'HD':x.disks.length>1?x.disks.length+' '+t('disketten'):'',(freiVon(x)||profilVon(x))?'✓ '+t('tvProfil'):'',s.some(y=>y!==x&&y.name===x.name)?x.disks[0].name:''].filter(Boolean).join(' · ')||null;};
  zeige('',()=>frage(t('verlassen'),()=>{const n=((history.state&&history.state.wache)||0)+1;history.go(-n);setTimeout(()=>meldung(t('verlassenGeht'),6000),700);},()=>haupt()),[
    el('div',{class:'leiste'},el('div',{class:'marke'},el('h1',{},el('b',{},'Buustar'))),el('span',{class:'syspill'},'Amiga 500 / 1200 · '+(kicks.length?'Kickstart / AROS':'AROS'))),
    el('p',{class:'unter'},t('unter')),
    el('div',{class:'reihe spiele'},weiterB,b(t('freiB')+' ('+FREI.length+')',()=>freiListe(),weiterB?'k-frei':'haupt',t('freiK')),b(t('laden'),()=>waehle(),'',t('ladenK')),b(t('allg'),()=>allgemein(),'',t('allgK')),b(t('hilfe'),()=>hilfe(()=>haupt(t('hilfe'))),'',t('hilfeK')),
      s.map((x,i)=>{const e=b('',()=>spielseite(x),'karte'),hd=x.disks.some(d=>d.hdf);e.append(bilder[i]?el('img',{src:bilder[i],alt:''}):el('span',{class:hd?'disk hd':'disk','aria-hidden':'true'}),el('span',{class:'ktext'},x.name,klein(x)?el('small',{},klein(x)):null));e.dataset.id=x.id;return e;})),
    s.length?null:el('p',{},t('leer')),el('div',{class:'reihe klein'},b(t('alleSp'),()=>extern('https://bruuxer.com/online-games.html','bruuxer.com',()=>haupt(t('alleSp')))),b('Bruuxer.com',()=>extern('https://bruuxer.com/','bruuxer.com',()=>haupt('Bruuxer.com')))),navFuss()].map(x=>x),wo);
  }
/* Fremde Seite nur nach Rueckfrage, sonst ist mit einem Fehlklick alles weg */
const extern=(url,x,z)=>frage(t('oeffneF',x),()=>location.assign(url),z);
const hilfe=z=>zeige('',z,[el('h1',{},t('hilfe')),el('div',{class:'reihe'},b(t('woher'),()=>woher(()=>hilfe(z)),'haupt'),b(t('zurueck'),z)),absaetze(t('hilfeT'))]);
const woher=z=>zeige('',z,[el('h1',{},t('woher')),absaetze(t('woherT')),el('div',{class:'reihe'},b(t('zurueck'),z,'zuerst'),b('itch.io',()=>extern('https://itch.io/games/downloadable/tag-amiga','itch.io',()=>woher(z))),b('Amiga Forever',()=>extern('https://www.amigaforever.com/games/','amigaforever.com',()=>woher(z))))]);
/* ---------- Freie Spiele ---------- */
const anbieter=u=>/github/i.test(u)?'GitHub':/retroguru/i.test(u)?'Retroguru':'Aminet';
const freiDa=async f=>(await W.alle('spiele')).find(s=>s.disks.some(d=>d.summe===f.summe));
const freiListe=async wo=>{const l=(await W.alle('spiele')).flatMap(s=>s.disks.map(d=>d.summe));zeige('',()=>haupt(t('freiB')),[el('h1',{},t('freiB')+' ('+FREI.length+')'),el('p',{},t('freiP')),
  el('div',{class:'reihe spiele'},FREI.map(f=>{const bereit=f.datei||l.includes(f.summe),e=b('',()=>freiSeite(f),'karte');e.append(el('span',{class:'disk','aria-hidden':'true'}),el('span',{class:'ktext'},f.name,el('small',{},(bereit?t('frei1'):t('frei2',anbieter(f.url)))+' · '+f.autor.split('(')[0].trim())));return e;})),
  b(t('zurueck'),()=>haupt(t('freiB'))),navFuss()],wo);};
async function freiSeite(f){const da=await freiDa(f);if(da&&!da.vor){Object.assign(da,{name:f.name,vor:f.vor,einst:Object.assign({},da.einst,{kick:'aros'},f.einst),tasten:Object.assign({},da.tasten,{joy:Object.assign({},f.tasten,da.tasten&&da.tasten.joy)})});await W.setz('spiele',da.id,da);} // frueher von Hand geladen: Einstellungen nachreichen
  const z=()=>freiListe(f.name),n=sprache(),vb=da&&await juengstesBild(da);
  zeige('',z,[el('div',{class:'held'},vb?el('img',{class:'heldbild',src:vb,alt:''}):el('span',{class:'disk','aria-hidden':'true'}),
      el('div',{class:'heldinfo'},el('h1',{},f.name),el('p',{class:'meta'},t('von')+' '+f.autor+' · '+f.lizenz[n]),el('p',{},f.text[n]))),
    el('p',{class:'tippbox'},f.tasteT[n]),da||f.datei?null:absaetze(t('freiS')),
    el('div',{class:'reihe'},da?b(t('spielen'),()=>starte(da),'haupt'):f.datei?b(t('spielen'),()=>freiHolen(f),'haupt'):[b(t('holen'),()=>lade(f.url),'haupt'),b(t('oeffnen'),()=>waehle())],
      b(t('seite'),()=>extern(f.seite,new URL(f.seite).host,()=>freiSeite(f))),b(t('zurueck'),z))]);}
const freiHolen=f=>sicher(async()=>{belegt=true;meldung(t('lese'),0);let r;try{const a=await fetch(f.datei);if(!a.ok)throw 0;r=await Import.importieren([new File([await a.arrayBuffer()],f.datei.replace(/^.*\//,''))]);}catch(e){belegt=false;return meldung(t('freiFehl'),7000);}
  belegt=false;meldung('');if(r.spiele[0])return starte(r.spiele[0]);ergebnis(r,()=>freiSeite(f));});
const lade=u=>{const a=el('a',{href:u,download:''});document.body.append(a);a.click();a.remove();};
const lizenz=z=>zeige('',z,[el('h1',{},t('lizenz')),el('div',{class:'reihe'},b(t('zurueck'),z,'zuerst'),b(t('quelle'),()=>lade('quellcode.zip')),b(t('gpl'),()=>extern('GPL-2.txt','GPL-2.txt',()=>lizenz(z)))),absaetze(t('lizenzT'))]);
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
  r.fehler.slice(0,12).map(f=>el('p',{},f[0]+': '+t('f_'+f[1],f[2]))),el('div',{class:'liste'},r.spiele.map(x=>b(x.name,()=>spielseite(x)))),el('div',{class:'reihe'},b(t('zurueck'),z))]);}
async function spielseite(s,wo){await autoGesichert.catch(()=>{});s=await W.hol('spiele',s.id)||s;
  if(!freiVon(s)&&s.profil===undefined&&window.Profile){const pr=Profile.erkennen(s.disks,s.name);if(pr)Profile.anwenden(s,pr,true);else s.profil='';await W.setz('spiele',s.id,s);}
  const st=await staende(s),au=await W.hol('staende',s.id+':auto'),alleSt=[au,...st].filter(Boolean),letzt=alleSt.filter(x=>x.kern===KERN).sort((a,c)=>c.zeit-a.zeit)[0],vb=(letzt||alleSt.sort((a,c)=>c.zeit-a.zeit)[0]||{}).bild;
  const fr=freiVon(s),pr=profilVon(s),e=einstVon(s),hd=s.disks.some(d=>d.hdf);
  const chips=[fr?el('span',{class:'chip ok'},t('freiErkannt')):pr?el('span',{class:'chip ok'},t('erkannt')):null,
    e.aga?el('span',{class:'chip ok'},'Amiga 1200 · AGA'):null,
    hd?el('span',{class:'chip hd'},t('hdfChip')):null,
    el('span',{class:'chip'},t('m_modus')+': '+t(e.modus)),e.halten?el('span',{class:'chip'},t('h_'+e.halten)):null,
    e.dauer?el('span',{class:'chip'},t('a_dauer').split(' ')[0]):null,e.spieler2?el('span',{class:'chip ok'},'2P'):null,
    el('span',{class:'chip'},(e.kick==='aros'?'AROS':'Kickstart')+((e.aga||e.cpu==='020')?' · 68020':'')+' · '+(e.speicher==='6m'?'6 MB':e.speicher==='2m'?'3 MB':e.speicher==='1m'?'2 MB':'1 MB'))];
  zeige('',()=>haupt(s.id),[
    el('div',{class:'held'},vb?el('img',{class:'heldbild',src:vb,alt:''}):el('span',{class:hd?'disk hd':'disk','aria-hidden':'true'}),
      el('div',{class:'heldinfo'},el('h1',{},s.name),el('p',{class:'meta'},(fr?t('von')+' '+fr.autor+' · ':'')+s.disks.map(d=>d.name).join(' · ')),el('div',{class:'chips'},chips))),
    tippVon(s),
    el('div',{class:'reihe'},letzt?b(t('weiterH'),()=>starte(s,letzt),'haupt'):null,b(t('spielen'),()=>starte(s),letzt?'':'haupt'),au||st.some(Boolean)?b(t('weiterSp'),()=>standwahl(s,false,()=>spielseite(s,t('weiterSp')))):null,
      b(t('tastenB'),()=>belegung(s,()=>spielseite(s,t('tastenB')))),b(t('einstB'),()=>optionen(s,()=>spielseite(s,t('einstB'))))),
    el('div',{class:'reihe'},b(t('dazu'),()=>waehle(r=>dazu(s,r))),b(t('entf'),()=>frage(t('entfF',s.name),()=>entferne(s),()=>spielseite(s)),'rot')),navFuss()],wo);}
async function dazu(s,r){for(const x of r.spiele){if(x.id===s.id)continue;s=await W.hol('spiele',s.id);let n=Math.max(...s.disks.map(d=>d.nr),0);for(const d of x.disks)s.disks.push(Object.assign(d,{nr:d.nr&&!s.disks.some(y=>y.nr===d.nr)?d.nr:++n}));
    s.disks.sort((a,c)=>a.nr-c.nr);await W.setz('spiele',s.id,s);if(x.disks.length&&!(await staende(x)).some(Boolean)&&!(await W.hol('staende',x.id+':auto'))&&Date.now()-x.zeit<60000)await W.weg('spiele',x.id);}
  if(r.fehler.length)ergebnis({spiele:[],kicks:[],fehler:r.fehler},()=>spielseite(s));else spielseite(s);}
async function entferne(s){await autoGesichert.catch(()=>{});const andere=(await W.alle('spiele')).filter(x=>x.id!==s.id).flatMap(x=>x.disks.map(d=>d.id));
  for(const d of s.disks)if(!andere.includes(d.id)){await W.weg('dateien',d.id);await W.weg('dateien',d.id+':neu');}for(const i of [0,1,2,'auto'])await W.weg('staende',s.id+':'+i);for(const d of s.disks)offen.delete(d.id);const z=await W.hol('werte','zuletzt');if(z&&z.id===s.id)await W.weg('werte','zuletzt');await W.weg('spiele',s.id);haupt();}
/* ---------- Allgemein ---------- */
async function allgemein(wo){const k=(await W.hol('werte','kicks'))||[],z=()=>haupt(t('allg'));
  zeige('',z,[el('h1',{},t('allg')),el('div',{class:'liste zeile'},zeile(t('sprache'),sprache()?'English':'Deutsch',()=>{sprache(1-sprache());W.setz('werte','sprache',sprache());allgemein();}),
      zeile(t('e_crt'),t('crt_'+CRTDEF),()=>{const l=['aus','fein','stark'];CRTDEF=l[(l.indexOf(CRTDEF)+1)%l.length];W.setz('werte','crt',CRTDEF);allgemein(t('e_crt'));}),
      zeile(t('kicks'),'',()=>waehle(r=>r.kicks.length?(meldung(t('kickNeu'),6000),allgemein()):ergebnis(r,()=>allgemein()))),
      k.map(x=>zeile('Kickstart: '+x.name,t('entf'),()=>frage(t('kickW',x.name),async()=>{await W.weg('dateien',x.id);await W.setz('werte','kicks',k.filter(y=>y.id!==x.id));allgemein();},()=>allgemein())))),
    el('p',{},t('kicksK')),el('div',{class:'reihe'},b(t('lizenz'),()=>lizenz(()=>allgemein(t('lizenz')))),b(t('zurueck'),z)),navFuss()],wo);}
const VORG={modus:'joy',kick:'aros',aga:false,cpu:'000',speicher:'512',bild:'normal',crt:'aus',halten:false,tipp:'normal',dauer:false,df1:true,spieler2:false};
const freiVon=s=>FREI.find(f=>(s.disks||[]).some(d=>d.summe===f.summe));
const profilVon=s=>!freiVon(s)&&window.Profile?Profile.von(s):null;
const diskIstAga=s=>!!(s&&s.disks&&s.disks.some(d=>d.aga||/(?:^|[\s([_-])(aga|a1200|a4000|cd32)(?:$|[\s)\]._-])/i.test(d.name||'')));
const einstVon=s=>{const fr=freiVon(s),pr=profilVon(s),hd=!!(s.disks&&s.disks.some(d=>d.hdf)),da=!fr&&diskIstAga(s),e=Object.assign({},VORG,{crt:CRTDEF},da?{aga:true,cpu:'020',speicher:'6m'}:null,fr?fr.einst:pr&&pr.einst,s.einst);
  if(da&&(!s.einst||s.einst.aga===undefined)){e.aga=true;if(!s.einst||!s.einst.cpu)e.cpu='020';if(!s.einst||!s.einst.speicher)e.speicher='6m';}
  if(e.aga){e.cpu='020';if(!s.einst||!s.einst.speicher||e.speicher==='512'||e.speicher==='1m')e.speicher='6m';}
  if(e.kick==='aros'&&(!s.einst||!s.einst.speicher||e.speicher==='512')&&!e.aga&&!(fr&&fr.einst&&fr.einst.speicher)&&!(pr&&pr.einst&&pr.einst.speicher))e.speicher=hd?'2m':'1m';
  else if(e.kick==='aros'&&e.speicher==='512')e.speicher='1m';
  if(e.halten===true)e.halten=(fr||pr)?'lr':'alle';return e;};
async function optionen(s,z,wo){const k=(await W.hol('werte','kicks'))||[],e=einstVon(s),fr=freiVon(s),pr=profilVon(s),floppies=s.disks.filter(d=>!d.hdf),setz=async(n,w,l)=>{s=await W.hol('spiele',s.id);s.einst[n]=w;
    if(n==='aga'){if(w){s.einst.cpu='020';s.einst.speicher='6m';}else{s.einst.cpu='000';if(s.einst.speicher==='6m')s.einst.speicher=s.disks.some(d=>d.hdf)?'2m':'1m';}}
    await W.setz('spiele',s.id,s);if(n==='kick')await W.setz('werte','letzteKick',w);if(S&&S.id===s.id){S=s;Object.assign(einst,einstVon(s));if(n==='modus')karteNeu();if(n==='bild')einpassen();if(n==='crt'&&A)A.setCrt(w);if(n==='halten')ST.fest=0;if(n==='spieler2')Tasten.setSp2(!!w&&einst.modus!=='maus');}optionen(s,z,l);};
  const rund=(n,l,w,f)=>zeile(t(l),f(e[n]),()=>setz(n,w[(w.indexOf(e[n])+1)%w.length],t(l))),anaus=x=>t(x?'an':'aus');
  zeige(imSpiel?'ueber':'',z,[el('h2',{},s.name+' · '+t('einstB')),el('div',{class:'liste zeile'},
    rund('modus','m_modus',['joy','maus'],x=>t(x)),rund('bild','e_bild',['normal','gross','breit'],x=>t('b_'+x)),rund('crt','e_crt',['aus','fein','stark'],x=>t('crt_'+x)),rund('halten','e_halten',[false,'lr','alle'],x=>x?t('h_'+x):t('aus')),rund('tipp','e_tipp',['normal','fein'],x=>t('t_'+x)),rund('dauer','e_dauer',[false,true],anaus),
    rund('spieler2','e_sp2',[false,true],x=>x?t('sp2_an'):t('aus')),
    rund('aga','e_aga',[false,true],x=>t(x?'aga_1':'aga_0')),
    rund('kick','e_kick',['aros',...k.map(x=>x.id)],x=>x==='aros'?t('e_aros'):'Kickstart: '+((k.find(y=>y.id===x)||{}).name||'?')),
    rund('cpu','e_cpu',['000','020'],x=>t('cpu_'+x)),
    rund('speicher','e_sp',e.kick==='aros'?['1m','2m','6m']:['512','1m','2m','6m'],x=>t('e_'+x)),floppies.length>1?rund('df1','e_df1',[true,false],anaus):null),
    imSpiel?el('p',{},t('e_aga')+', '+t('e_kick')+', '+t('e_cpu')+', '+t('e_sp')+': '+t('e_neustart')):null,
    el('div',{class:'reihe'},b(t('zurueck'),z),(fr||pr||diskIstAga(s))?b(t('reset'),async()=>{s=await W.hol('spiele',s.id);const da=!fr&&diskIstAga(s);s.einst=Object.assign({kick:(s.einst&&s.einst.kick)||'aros'},da?{aga:true,cpu:'020',speicher:'6m'}:null,(fr&&fr.einst)||(pr&&pr.einst)||{});if(da)Object.assign(s.einst,{aga:true,cpu:'020',speicher:'6m'});await W.setz('spiele',s.id,s);if(S&&S.id===s.id){S=s;einst=einstVon(s);karteNeu();einpassen();if(A)A.setCrt(einst.crt);Tasten.setSp2(!!einst.spieler2&&einst.modus!=='maus');}optionen(s,z);}):null),imSpiel?null:navFuss()],wo);}
/* ---------- Tasten ---------- */
const KB=[['Esc:45','F1:50','F2:51','F3:52','F4:53','F5:54','F6:55','F7:56','F8:57','F9:58','F10:59','Del:46'],['1:01','2:02','3:03','4:04','5:05','6:06','7:07','8:08','9:09','0:0a','-:0b','⌫:41'],
 ['Q:10','W:11','E:12','R:13','T:14','Y:15','U:16','I:17','O:18','P:19','Tab:42','Return:44'],['A:20','S:21','D:22','F:23','G:24','H:25','J:26','K:27','L:28',';:29','Help:5f','Enter:43'],
 ['Shift:60','Z:31','X:32','C:33','V:34','B:35','N:36','M:37',',:38','.:39','/:3a','Ctrl:63'],['Space:40','▲:4c','▼:4d','◀:4f','▶:4e','Alt:64','A◀:66','A▶:67']];
const KBN={};KB.flat().forEach(x=>{const i=x.lastIndexOf(':');KBN[x.slice(i+1)]=x.slice(0,i);});
const akt=a=>!a?t('a_0'):a[0]==='t'?'⌨ '+(KBN[a.slice(2)]||a.slice(2)):t('a_'+({'s:menu':'menu','s:pause':'pause','s:vor':'vor','s:maus':'smaus','s:kb':'kb'}[a]||a.replace('j:','')));
const platzname=p=>p[0]==='g'?'Gamepad '+p.slice(1).toUpperCase():/^k\d+$/.test(p)?t('p_taste')+p.slice(1):/^\d$/.test(p)?t('p_taste')+p:t('p_'+p)==='p_'+p?p:t('p_'+p);
/* Kurzhinweis zur Steuerung fuer freie und erkannte Spiele */
const tippVon=s=>{const v=freiVon(s)||profilVon(s);if(!v||!v.tasteT)return null;const vm=(v.einst&&v.einst.modus)||'joy';return einstVon(s).modus===vm?el('p',{class:'tippbox'},v.tasteT[sprache()]):null;};
const karteVon=(s,m)=>{const o={},v=freiVon(s)||profilVon(s),vm=(v&&v.einst&&v.einst.modus)||'joy';for(const q of [Tasten.STD[m],STDK[m]||{},(m===vm&&v&&v.tasten)||{},(s.tasten&&s.tasten[m])||{}])Object.assign(o,q);return o;};
const karteNeu=()=>{ST.alleLos();ST.karte=karteVon(S,einst.modus);ST.fest=0;ST.dauer=false;};
async function belegung(s,z,wo){s=await W.hol('spiele',s.id);const m=einstVon(s).modus,k=karteVon(s,m);const ord=['up','down','left','right','ok','play','ff','rw','1','2','3','4','5','6','7','8','9','0'],alle=[...ord,...Object.keys(k).filter(x=>!ord.includes(x)&&x[0]!=='g'),...Object.keys(k).filter(x=>x[0]==='g')];
  const setz=async(p,l,a)=>{s=await W.hol('spiele',s.id);s.tasten=s.tasten||{};const q=s.tasten[m]=s.tasten[m]||{},alt=Object.assign({},k[p]);if(l)alt.l=a;else alt.k=a;if(!alt.l)delete alt.l;q[p]=alt;await W.setz('spiele',s.id,s);if(S&&S.id===s.id){S=s;karteNeu();}belegung(s,z,p+(l?'|l':'|k'));};
  const kn=(p,l)=>{const e=zeile(t(l?'lang':'kurz'),akt(l?(k[p]||{}).l:(k[p]||{}).k),()=>aktion(platzname(p)+' · '+t(l?'lang':'kurz'),()=>belegung(s,z,p+(l?'|l':'|k')),a=>setz(p,l,a)));e.dataset.p=p+(l?'|l':'|k');if(p===ord[0]&&!l)e.className='zuerst';e.style.flex='1';return e;};
  zeige(imSpiel?'ueber':'',z,[el('h2',{},t('belegtFuer')+s.name+' · '+t(m)),el('p',{},t('ta_p')+' '+t('hinweisLang')),
    el('div',{class:'reihe'},b(t('lern'),()=>{meldung(t('lernP'),0);lernen=p=>{meldung('');if(!p)return belegung(s,z);if(k[p])return belegung(s,z,p+'|k');k[p]={};aktion(platzname(p)+' · '+t('kurz'),()=>belegung(s,z),a=>setz(p,0,a));};}),
      b(t('alsStd'),async()=>{STDK[m]=Object.assign({},STDK[m],s.tasten&&s.tasten[m]);await W.setz('werte','stdk',STDK);meldung(t('stdOk'));}),
      b(t('reset'),async()=>{s=await W.hol('spiele',s.id);const v=freiVon(s)||profilVon(s),vm=(v&&v.einst&&v.einst.modus)||'joy';if(s.tasten)delete s.tasten[m];if(m===vm&&v&&v.tasten)s.tasten=Object.assign({},s.tasten,{[m]:Object.assign({},v.tasten)});await W.setz('spiele',s.id,s);if(S&&S.id===s.id){S=s;karteNeu();}belegung(s,z);}),
      STDK[m]?b(t('stdWeg'),()=>frage(t('stdWegF'),async()=>{delete STDK[m];await W.setz('werte','stdk',STDK);if(S&&S.id===s.id)karteNeu();belegung(s,z);},()=>belegung(s,z))):null,b(t('zurueck'),z)),
    alle.map(p=>el('div',{class:'zeile',style:'display:flex;align-items:center'},el('span',{style:'width:9.5rem;flex:none'},platzname(p)),kn(p,0),kn(p,1)))]);
  if(wo){const e=[...ui.querySelectorAll('button')].find(x=>x.dataset.p===wo);if(e)fokus(e);}}
const tastatur=(f,zu)=>el('div',{class:'tast'},KB.map((r,n)=>el('div',{style:'display:flex'},r.map(x=>{const i=x.lastIndexOf(':'),e=b(x.slice(0,i),()=>f('t:'+x.slice(i+1)));e.style.flex=x.startsWith('Space')?'4':'1';return e;}),zu&&n===KB.length-1?(e=>{e.style.flex='3';return e;})(b(t('kbZu'),zu,'rot')):null)));
function aktion(titel,z,f){const g=(n,l)=>[el('p',{style:'margin:10px 0 0'},t(n)),el('div',{class:'reihe'},l.map(a=>b(akt(a),()=>f(a))))];
  zeige(imSpiel?'ueber':'',z,[el('h2',{},titel+' – '+t('waehle')),g('g_joy',['f1','f2','f12','dauer','j:u','j:d','j:l','j:r','j:ul','j:ur','j:dl','j:dr']),g('g_son',['','m1','s:menu','s:pause','s:vor','s:maus','s:kb']),el('p',{style:'margin:10px 0 0'},t('g_kb')),tastatur(f),b(t('zurueck'),z)]);}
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
  if(A)A.ende();A=null;ST=null;imSpiel=false;S=N;einst=e;
  try{const neu=await new Amiga().bereit(v);if(stand){neu.df=stand.df;neu.nr=100;}else l.forEach(([d,id],i)=>neu.diskette(i,d,id));A=neu;}
  catch(x){S=null;weg();await spielseite(N).catch(()=>haupt());throw x;}
  const fr=freiVon(S);if(fr&&fr.turbo)A.turbo=an=>meldung(an?t('laedt'):'',0);
  if(!stand&&!kick&&(S.vor||hdf||e.aga||e.speicher==='2m'||e.speicher==='6m'||e.cpu==='020')){A.schnell=true;A.vor=S.vor?(fr?fr.vor:S.vor):(hdf?1600:1000);A.fertig=()=>{meldung('');protokoll('VORGESPULT '+Math.round(performance.now()-A.stat.t)+' ms');};}
  let arosFr=0,arosOk=false,arosRes=0,arosTipp=false;
  ST=new Tasten.Steuerung(A.M,einst,karteVon(S,einst.modus),sonder);gespielt=false;A.neu=()=>{if(!A.vor){gespielt=true;
    if(einst.kick==='aros'&&!arosTipp&&(++arosFr%60)===0){const ex=A.M._bu_peek(4)>>>0;if(ex>=0x400&&ex<0x600000)arosOk=true;else if(arosOk&&ex===0){arosOk=false;if(++arosRes>=2){arosTipp=true;meldung(t('arosTipp'),9000);}}}}ST.bild();};
  imSpiel=true;bild.style.display='block';A.passen(einst.bild);A.setCrt(einst.crt);
  S.zeit=Date.now();await W.setz('spiele',S.id,S);belegt=false;if(A.vor)meldung(t('vorAuto'),0);else meldung(kick||stand||einst.kick==='aros'?(stand?'':t('tipp')):t('kickFehlt'),7000);protokoll('START '+S.name+' df='+A.df+(hdf?' dh0':''));weiter();if(mitZeiger)meldung(t('zeiger'),12000);});}
function weiter(){ui.className='leer';ui.textContent='';einpassen();tast=false;if(document.activeElement)document.activeElement.blur();ST.alleLos();Tasten.setSp2(!!einst.spieler2&&einst.modus!=='maus');A.los();}
function sonder(a){if(a==='s:menu')menu();else if(a==='s:pause'){pausiert=true;ST.alleLos();A.halt();meldung(t('pause'),0);}else if(a==='s:vor')spulen();else if(a==='s:kb')senden();
  else if(a==='s:maus'){einst.modus=einst.modus==='maus'?'joy':'maus';S.einst.modus=einst.modus;W.setz('spiele',S.id,S);karteNeu();meldung(t('m_modus')+': '+t(einst.modus)+(einst.modus==='maus'?' · '+t('mausTipp'):''),einst.modus==='maus'?6000:2500);}else if(a==='x:dauerAn'||a==='x:dauerAus')meldung(t(a.slice(2)));}
function spulStopp(){A.schnell=false;A.vor=0;meldung('');}
function spulen(){ST.alleLos();A.vor=0;A.schnell=true;meldung(t('vorAn'),0);}
/* Beschriebene Disketten (Bestenlisten) und automatischen Spielstand auf dem Geraet behalten */
let gesichert=Promise.resolve(),autoGesichert=Promise.resolve(),gespielt=false;const offen=new Map();
function sichern(){if(A&&A.M){for(const lw of [0,1]){const d=A.df[lw]&&A.beschrieben(lw);if(d)offen.set(A.df[lw],d);}const hd=A.hdfBeschrieben();if(hd)offen.set(A.hdfId,hd);}
  return offen.size?gesichert=gesichert.catch(()=>{}).then(async()=>{for(const [id,d] of [...offen]){await W.setz('dateien',id+':neu',d);if(offen.get(id)===d)offen.delete(id);protokoll('DISK gesichert '+id);}}):gesichert;}
function autoSpeichern(){if(!imSpiel||!A||!A.M||!S||A.vor||!gespielt)return autoGesichert;gespielt=false;
  let roh,vorschau;try{roh=Abbild.packen(A.M.HEAPU8);vorschau=A.vorschau();}catch(e){protokoll('FEHLER '+e);return autoGesichert;}
  const id=S.id,df=A.df.slice(),x={kern:KERN,zeit:Date.now(),bild:vorschau};
  return autoGesichert=autoGesichert.catch(()=>{}).then(async()=>{const d=await Zip.gz(roh);await W.setz('staende',id+':auto',Object.assign({df,daten:d},x));await W.setz('werte','zuletzt',Object.assign({id,nr:'auto'},x));protokoll('AUTOSTAND '+d.length);}).catch(e=>protokoll('FEHLER '+e));}
function menu(wo){A.halt();ST.alleLos();ST.dauer=false;Tasten.setSp2(false);sichern().catch(e=>{protokoll('FEHLER '+e);meldung(t('diskOffen'),7000);});const z=()=>weiter(),floppies=S.disks.filter(d=>!d.hdf);
  zeige('ueber',z,[el('h2',{},S.name+' · '+t('menu')),tippVon(S),el('div',{class:'reihe'},b(t('m_weiter'),z,'haupt'),b(t('m_vor'),()=>{weiter();spulen();}),b(t('m_taste'),()=>senden()),einst.modus==='maus'?null:b(t('m_klick'),()=>{weiter();ST.klick=10;})),
    el('div',{class:'reihe'},b(t('m_sp'),()=>standwahl(S,true,()=>menu(t('m_sp')))),b(t('m_la'),()=>standwahl(S,false,()=>menu(t('m_la')))),floppies.length>1?b(t('m_disk'),()=>wechsel()):null),
    el('div',{class:'reihe'},b(t('m_modus')+': '+t(einst.modus),()=>{sonder('s:maus');menu(t('m_modus'));}),b(t('tastenB'),()=>belegung(S,()=>menu(t('tastenB')))),b(t('einstB'),()=>optionen(S,()=>menu(t('einstB'))))),
    el('div',{class:'reihe'},b(t('m_neu'),()=>frage(t('neuF'),()=>starte(S),()=>menu(t('m_neu')))),b(t('m_ende'),()=>frage(t('endeF'),beenden,()=>menu(t('m_ende'))),'rot'))],wo);}
async function beenden(){autoSpeichern();try{await sichern();}catch(e){return frage(t('diskVerlust'),()=>{offen.clear();gesichert=Promise.resolve();schluss();},()=>menu(t('m_ende')));}schluss();}
function weg(){A=null;ST=null;imSpiel=false;Tasten.setSp2(false);bild.style.display='none';lampe.style.display='none';meldung('');}
function schluss(){const s=S;A.ende();weg();S=null;spielseite(s);}
/* Tastatur ueber dem laufenden Spiel */
function senden(){ST.alleLos();const z=()=>weiter();zeige('ueber unten',z,[tastatur(a=>ST.tippen(a),z)],'Space');einpassen();A.los();}
function wechsel(){const z=()=>menu(t('m_disk')),floppies=S.disks.filter(d=>!d.hdf);zeige('ueber',z,[el('h2',{},t('m_disk')),el('p',{},t('diskTipp')),[0,1].map(lw=>[el('p',{style:'margin:8px 0 0'},t('lw')+' DF'+lw+':'),el('div',{class:'reihe'},floppies.map((d,i)=>b((A.df[lw]===d.id?'● ':'')+(i+1)+' · '+d.name.slice(0,46),()=>sicher(async()=>{await sichern().catch(()=>{});A.diskette(lw,await diskDaten(d),d.id);meldung(t('diskIn')+d.name);weiter();}))))])]);}
const staende=async s=>[await W.hol('staende',s.id+':0'),await W.hol('staende',s.id+':1'),await W.hol('staende',s.id+':2')];
const zeitText=z=>new Date(z).toLocaleString(sprache()?'en-GB':'de-CH',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
async function standwahl(s,sp,z){await autoGesichert.catch(()=>{});const st=await staende(s),au=!sp&&await W.hol('staende',s.id+':auto'),l=au?[au,...st]:st,namen=au?[t('auto'),'1','2','3']:['1','2','3'];
  zeige(imSpiel?'ueber':'',z,[el('h2',{},t(sp?'m_sp':'m_la')),!sp&&!l.some(Boolean)?el('p',{},t('keinStand')):null,el('div',{class:'reihe stand'},l.map((x,i)=>{const nr=namen[i],e=b('',()=>sicher(async()=>{
      if(sp)return x?frage(t('ueberF',nr+' · '+zeitText(x.zeit)),()=>speichere(s,i),()=>standwahl(s,true,z)):speichere(s,i);
      if(!x)return meldung(t('frei'));if(x.kern!==KERN)return meldung(t('alterStand'),6000);starte(s,x);}));
      if(x)e.append(el('img',{src:x.bild,alt:''}));e.append(nr+' · '+(x?zeitText(x.zeit):t('frei')));return e;})),b(t('zurueck'),z)]);
  /* Speichern: erster freier Platz, sonst der aelteste. Laden: der juengste, der noch passt */
  const alt=f=>l.map((x,i)=>[x,i]).filter(([x])=>x&&f(x)).sort((x,y)=>y[0].zeit-x[0].zeit).map(x=>x[1]),da=alt(()=>true),frei=l.findIndex(x=>!x),i=sp?(frei>=0?frei:da[da.length-1]):[...alt(x=>x.kern===KERN),...da][0];
  if(i>0)fokus(ui.querySelectorAll('.stand button')[i]);}
async function speichere(s,i){belegt=true;meldung(t('speichere'),0);await autoGesichert.catch(()=>{});await new Promise(r=>setTimeout(r,30));
  try{const d=await A.einfrieren(),x={kern:KERN,zeit:Date.now(),bild:A.vorschau()};await W.setz('staende',s.id+':'+i,Object.assign({df:A.df.slice(),daten:d},x));await W.setz('werte','zuletzt',Object.assign({id:s.id,nr:i},x));gespielt=false;protokoll('STAND '+d.length);meldung(t('gesp'));}
  catch(er){protokoll('FEHLER '+er);meldung(t('spFehler'),6000);}belegt=false;menu(t('m_weiter'));}
/* Lampe: zeigt Laufwerk und Spur (oder DH0 bei Festplatte), solange aktiv */
let lt='';setInterval(()=>{const m=imSpiel&&A&&A.laeuft?A.M._bu_motor():0,n=m?'● '+(m&4?'DH0':m&1?'DF0 '+A.M._bu_spur(0):'DF1 '+A.M._bu_spur(1)):'';if(n!==lt){lt=n;lampe.textContent=n;lampe.className=m&4?'hd':'';lampe.style.display=n?'block':'none';}},250);
if(LOG)setInterval(()=>{if(!A||!A.laeuft)return;const s=A.stat,d=(performance.now()-s.t)/1000;protokoll(`fps=${(s.b/d).toFixed(1)} last=${(s.last/d/10).toFixed(0)}% leer=${s.leer} schnell=${A.schnell} ton=${(x=>x.st?`${x.st} schlange=${x.voll.toFixed(2)} uhr=${(x.uhr-performance.now()/1000).toFixed(2)} aus=${x.aus.toFixed(2)}/${x.basis.toFixed(2)} luecken=${x.luecken} stau=${s.stau|0}`:'-')(tonStand(A))} pc=${(A.M._bu_pc()>>>0).toString(16)}`);A.stat={b:0,last:0,leer:0,t:performance.now()};},5000);
addEventListener('error',e=>protokoll('FEHLER '+e.message));addEventListener('unhandledrejection',e=>protokoll('FEHLER '+(e.reason&&e.reason.stack||e.reason)));
window.__buu={get A(){return A;},get ST(){return ST;},get einst(){return einst;}};
/* ---------- Anfang ---------- */
sicher(async()=>{if(!window.WebAssembly||!window.DecompressionStream||!window.indexedDB)return zeige('',()=>{},[el('h1',{},'Buustar'),el('p',{},t('altBrowser'))]);
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});const sp=await W.hol('werte','sprache');if(sp!==undefined)sprache(sp);STDK=(await W.hol('werte','stdk'))||{};const cr=await W.hol('werte','crt');if(cr)CRTDEF=cr;
  if(await W.hol('werte','hinweis'))return haupt();
  zeige('',()=>history.back(),[el('div',{class:'leiste'},el('h1',{},el('b',{},'Buustar')),el('span',{class:'syspill'},'Amiga 500 / 1200 · AROS')),
    el('div',{class:'hinweiskarte'},el('h2',{},t('hinweisT')),el('p',{},t('hinweis')),el('p',{},t('hinweis2')),b(t('hinweisOk'),async()=>{await W.setz('werte','hinweis',Date.now());haupt();},'haupt'))]);});
})();
