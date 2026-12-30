/* Erkennt Dateien, entpackt ZIP/ADZ und fasst Disketten eines Spiels zusammen. */
(function(){'use strict';
const SPAETER={d64:'C64',t64:'C64',prg:'C64',crt:'C64',tap:'C64',g64:'C64',a26:'Atari 2600',st:'Atari ST',msa:'Atari ST',stx:'Atari ST',atr:'Atari 800',xex:'Atari 800'};
const endung=n=>{const m=/\.([a-z0-9]+)$/i.exec(n);return m?m[1].toLowerCase():'';};
/* "Spiel (1990)(Firma)(Disk 1 of 2)[cr X].adf" -> {name:'Spiel',schluessel,nr:1} */
function zerlegen(datei,zip){let n=datei.replace(/^.*[\\/]/,'').replace(/\.[a-z0-9]+$/i,'').trim(),nr=0,s=n;
  const zahl=x=>/^\d+$/.test(x)?+x:x.toLowerCase().charCodeAt(0)-96;
  let m=/[ _(\-]*\b(?:disk|disc|diskette)[ _-]*(\d{1,2}|[a-f])\b(?:[ _]*(?:of|von)[ _]*\w+)?\)?/i.exec(n.replace(/_/g,' '));
  if(m){nr=zahl(m[1]);s=n.slice(0,m.index);}
  else if((m=/^(.+?)[_-](\d)$/.exec(n))){nr=+m[2];s=m[1];}
  if(nr&&!s.trim())s=(zip||'').replace(/^.*[\\/]/,'').replace(/\.zip$/i,'')||'Diskette';
  let name=s.replace(/[_]+/g,' ').replace(/\s*[\[(].*$/,'').trim()||n;if(!nr&&zip&&name.length<3)name=zip.replace(/^.*[\\/]/,'').replace(/\.zip$/i,'').replace(/[_]+/g,' ').trim()||name;
  return{name,nr,schluessel:nr?s.replace(/_/g,' ').trim().toLowerCase():''};}
const rom=d=>(d.length===262144||d.length===524288)&&d[0]===0x11&&(d[1]===0x11||d[1]===0x14)&&d[2]===0x4e&&d[3]===0xf9;
const adf=d=>{const k=String.fromCharCode(...d.subarray(0,8));return k==='UAE-1ADF'||k==='UAE--ADF'||(d.length>=880*1024-512&&d.length<=917504&&d.length%512===0);};
const hdf=d=>d.length>=16384&&d.length%512===0&&((d[0]===0x52&&d[1]===0x44&&d[2]===0x53&&d[3]===0x4b)||(d[0]===0x44&&d[1]===0x4f&&d[2]===0x53&&d[3]<=7));
const istAga=s=>/(?:^|[\s([_-])(aga|a1200|a4000|cd32)(?:$|[\s)\]._-])/i.test(s||'');
const summe=d=>{let h=2166136261,g=5381;const step=d.length>2e6?Math.max(1,Math.floor(d.length/524288)):1;for(let i=0;i<d.length;i+=step){h=Math.imul(h^d[i],16777619);g=(Math.imul(g,33)+d[i])|0;}return d.length+':'+(h>>>0).toString(36)+(g>>>0).toString(36);};
async function einzeln(name,d,aus,zip){const e=endung(name);
  if(d.length>3&&d[0]===0x50&&d[1]===0x4b&&d[2]===3){let n=0;for(const x of Zip.verzeichnis(d)){const xe=endung(x.name);if(/\/$/.test(x.name)||x.gross>(xe==='hdf'?64e6:2e6))continue;
      if(['adf','adz','rom','dms','ipf','hdf'].includes(xe)||SPAETER[xe]){n++;await einzeln(x.name,await Zip.lesen(d,x),aus,name);}}
    if(!n)aus.fehler.push([name,'zipLeer']);return;}
  if(d[0]===31&&d[1]===139)return einzeln(name.replace(/\.gz$/i,'').replace(/\.adz$/i,'.adf'),await Zip.entgz(d),aus,zip);
  if(rom(d))return void aus.kicks.push({name:name.replace(/^.*[\\/]/,'').replace(/\.\w+$/,''),daten:d});
  if(String.fromCharCode(...d.subarray(0,11))==='AMIROMTYPE1')return void aus.fehler.push([name,'romVerschluesselt']);
  if(SPAETER[e])return void aus.fehler.push([name,'spaeter',SPAETER[e]]);
  if(e==='hdf'&&hdf(d))return void aus.disks.push({datei:name.replace(/^.*[\\/]/,''),daten:d,summe:summe(d),vol:'',hdf:true,aga:istAga(name)||istAga(zip),...zerlegen(name,zip)});
  if(d.length>917504&&(e==='adf'||String.fromCharCode(...d.subarray(0,3))==='UAE'))return void aus.fehler.push([name,'zuGross']);
  if(adf(d))return void aus.disks.push({datei:name.replace(/^.*[\\/]/,''),daten:d,summe:summe(d),vol:window.Profile?Profile.volName(d):'',aga:istAga(name)||istAga(zip),...zerlegen(name,zip)});
  aus.fehler.push([name,{hdf:'hdf',lha:'lha',lzx:'lha',dms:'dms',ipf:'ipf'}[e]||'unbekannt']);}
async function importieren(files){const aus={disks:[],kicks:[],fehler:[],spiele:[]};
  for(const f of files){try{
    if(f.size>64e6){aus.fehler.push([f.name,endung(f.name)==='hdf'?'hdf':'zuGross']);continue;}
    await einzeln(f.name,new Uint8Array(await f.arrayBuffer()),aus);
  }catch(x){aus.fehler.push([f.name,x.message==='passwort'?'passwort':'kaputt']);}}
  const alle=await Speicher.alle('spiele');
  for(const k of aus.kicks){const l=(await Speicher.hol('werte','kicks'))||[],da=l.find(x=>x.name===k.name),id=da?da.id:Speicher.id();
    await Speicher.setz('dateien',id,k.daten);if(!da){l.push({id,name:k.name});await Speicher.setz('werte','kicks',l);}}
  aus.disks.sort((a,b)=>a.datei.localeCompare(b.datei,undefined,{numeric:true}));
  for(const d of aus.disks){let s=d.nr&&alle.find(x=>x.schluessel===d.schluessel&&!x.disks.some(y=>y.nr===d.nr));
    const gleich=alle.find(x=>x.disks.some(y=>y.summe===d.summe));
    if(gleich){if(!aus.spiele.includes(gleich))aus.spiele.push(gleich);continue;}
    const neu=!s;if(neu){s={id:Speicher.id(),name:d.name,schluessel:d.schluessel,disks:[],einst:{},tasten:{},zeit:Date.now()};alle.push(s);}
    const fr=(window.FREI||[]).find(x=>x.summe===d.summe);
    if(fr&&!s.disks.length){s.name=fr.name;s.einst=Object.assign({kick:'aros'},fr.einst);s.tasten={joy:Object.assign({},fr.tasten)};s.vor=fr.vor;}
    const id=Speicher.id();await Speicher.setz('dateien',id,d.daten);
    const dk={id,name:d.datei,nr:d.nr,summe:d.summe};if(d.vol)dk.vol=d.vol;if(d.aga)dk.aga=true;if(d.hdf){dk.hdf=true;if(neu&&!s.einst.speicher)s.einst.speicher='2m';}
    s.disks.push(dk);s.disks.sort((a,b)=>a.nr-b.nr);
    if(!fr&&neu&&window.Profile){const pr=Profile.erkennen(s.disks,s.name);if(pr)Profile.anwenden(s,pr,false);else s.profil='';}
    if(!fr&&s.disks.some(x=>x.aga)&&s.einst.aga===undefined)Object.assign(s.einst,{aga:true,cpu:'020',speicher:'6m'});
    await Speicher.setz('spiele',s.id,s);if(!aus.spiele.includes(s))aus.spiele.push(s);}
  return aus;}
window.Import={importieren,zerlegen};
})();
