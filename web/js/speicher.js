/* Alles bleibt auf diesem Geraet: IndexedDB. */
(function(){'use strict';let db;
const auf=()=>db||(db=new Promise((ok,nein)=>{const r=indexedDB.open('buustar',1);
  r.onupgradeneeded=()=>{for(const n of ['dateien','spiele','staende','werte'])r.result.createObjectStore(n);};r.onsuccess=()=>ok(r.result);r.onerror=()=>nein(r.error);}));
async function tu(n,art,f){const d=await auf();return new Promise((ok,nein)=>{const t=d.transaction(n,art),r=f(t.objectStore(n));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>nein(t.error||Error('Speicher'));});}
window.Speicher={hol:(n,k)=>tu(n,'readonly',s=>s.get(k)),setz:(n,k,w)=>tu(n,'readwrite',s=>s.put(w,k)),weg:(n,k)=>tu(n,'readwrite',s=>s.delete(k)),
  alle:n=>tu(n,'readonly',s=>s.getAll()),keys:n=>tu(n,'readonly',s=>s.getAllKeys()),id:()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8)};
})();
