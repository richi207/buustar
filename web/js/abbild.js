/* Abbild = ganzer Speicher des Emulators, ohne die leeren Seiten. Laeuft im Browser und in Node. */
(function(g){'use strict';
const S=4096,KOPF=0x42555531; // "BUU1"
function packen(heap){const n=heap.length/S,voll=[],u32=new Uint32Array(heap.buffer,heap.byteOffset,heap.length/4);
  for(let i=0;i<n;i++){const a=i*S/4,e=a+S/4;let k=a;while(k<e&&u32[k]===0)k++;if(k<e)voll.push(i);}
  const o=new Uint8Array(12+voll.length*2+voll.length*S),v=new DataView(o.buffer);v.setUint32(0,KOPF);v.setUint32(4,heap.length);v.setUint32(8,voll.length);
  let p=12;for(const i of voll){v.setUint16(p,i);p+=2;}for(const i of voll){o.set(heap.subarray(i*S,i*S+S),p);p+=S;}return o;}
function auspacken(o,heap){const v=new DataView(o.buffer,o.byteOffset,o.byteLength);
  if(o.length<12||v.getUint32(0)!==KOPF||v.getUint32(4)!==heap.length)throw Error('Abbild passt nicht');
  const n=v.getUint32(8);if(o.length!==12+n*(S+2))throw Error('Abbild unvollstaendig');
  heap.fill(0);let p=12+n*2;for(let i=0;i<n;i++){heap.set(o.subarray(p,p+S),v.getUint16(12+i*2)*S);p+=S;}}
const passt=o=>{if(o.length<12)return false;const v=new DataView(o.buffer,o.byteOffset,o.byteLength);return v.getUint32(0)===KOPF&&o.length===12+v.getUint32(8)*(S+2);};
const api={packen,auspacken,passt};if(typeof module!=='undefined')module.exports=api;else g.Abbild=api;
})(typeof window!=='undefined'?window:globalThis);
