/* Alles bleibt auf diesem Geraet: IndexedDB. */
(function(){'use strict';let db;
const auf=()=>db||(db=new Promise((ok,nein)=>{const r=indexedDB.open('buustar',1);
  r.onupgradeneeded=()=>{for(const n of ['dateien','spiele','staende','werte'])r.result.createObjectStore(n);};r.onsuccess=()=>ok(r.result);r.onerror=()=>nein(r.error);}));
async function tu(n,art,f){const d=await auf();return new Promise((ok,nein)=>{
  const t=d.transaction(n,art);let r;
  t.oncomplete=()=>ok(r&&r.result);
  t.onabort=()=>nein(t.error||Error('Speicher'));
  try{r=f(t.objectStore(Array.isArray(n)?n[0]:n),t);}
  catch(e){t.abort();nein(e);}
});}
/* Stand, Vorschaubild und Startseiten-Verweis werden gemeinsam geschrieben.
   Die Bibliothek braucht niemals den komprimierten Emulator-Speicher. */
const mini=(key,{kern,zeit,bild})=>({key,kern,zeit,bild});
function setz(n,k,w,zuletzt){
  if(n!=='staende')return tu(n,'readwrite',s=>s.put(w,k));
  return tu(['staende','werte'],'readwrite',(s,t)=>{
    const werte=t.objectStore('werte');
    werte.put(mini(k,w),'bild:'+k);
    if(zuletzt)werte.put(zuletzt,'zuletzt');
    return s.put(w,k);
  });
}
function weg(n,k){
  if(n!=='staende')return tu(n,'readwrite',s=>s.delete(k));
  return tu(['staende','werte'],'readwrite',(s,t)=>{
    t.objectStore('werte').delete('bild:'+k);
    return s.delete(k);
  });
}
/* Bestehende Bibliotheken einmalig, jeweils einen Stand im RAM, nachtragen.
   Gleiche Datenbankversion, damit weitere offene Tabs nicht blockieren. */
let indexBereit;
function indexAnlegen(){
  return tu(['werte','staende'],'readwrite',(w,t)=>{
    const da=w.get('bildIndex');
    da.onsuccess=()=>{
      if(da.result)return;
      const q=t.objectStore('staende').openCursor();
      q.onsuccess=()=>{
        const c=q.result;
        if(!c){w.put(true,'bildIndex');return;}
        w.put(mini(c.key,c.value),'bild:'+c.key);
        c.continue();
      };
    };
  });
}
async function vorschauen(id){
  if(!indexBereit)indexBereit=indexAnlegen().then(()=>true,()=>false);
  if(!await indexBereit){
    // Auch bei vollem Speicher muessen alte Staende ladbar und loeschbar bleiben.
    const l=new Map(),p=id?id+':':'';
    await tu('staende','readonly',s=>{
      const q=s.openCursor(IDBKeyRange.bound(p,p+'\uffff'));
      q.onsuccess=()=>{
        const c=q.result;if(!c)return;
        l.set(c.key,mini(c.key,c.value));c.continue();
      };
    });
    return l;
  }
  const p='bild:'+(id?id+':':'');
  const l=await tu('werte','readonly',s=>s.getAll(IDBKeyRange.bound(p,p+'\uffff')));
  return new Map(l.map(x=>[x.key,x]));
}
window.Speicher={hol:(n,k)=>tu(n,'readonly',s=>s.get(k)),setz,weg,vorschauen,
  alle:n=>tu(n,'readonly',s=>s.getAll()),keys:n=>tu(n,'readonly',s=>s.getAllKeys()),id:()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8)};
})();
