/* ZIP und GZ ohne fremde Bibliothek. Der Umweg ueber gzip laeuft schon ab Chrome 80. */
(function(){'use strict';
async function durch(teile){const r=new Response(new Blob(teile).stream().pipeThrough(new DecompressionStream('gzip')));return new Uint8Array(await r.arrayBuffer());}
async function packen(d){const r=new Response(new Blob([d]).stream().pipeThrough(new CompressionStream('gzip')));return new Uint8Array(await r.arrayBuffer());}
function verzeichnis(d){const v=new DataView(d.buffer,d.byteOffset,d.byteLength);let e=d.length-22;const min=Math.max(0,e-65535);
  while(e>=min&&v.getUint32(e,true)!==0x06054b50)e--;if(e<min)throw Error('zip');
  let n=v.getUint16(e+10,true),p=v.getUint32(e+16,true);const o=[];
  while(n--){if(v.getUint32(p,true)!==0x02014b50)throw Error('zip');
    const fl=v.getUint16(p+8,true),nl=v.getUint16(p+28,true),nb=d.subarray(p+46,p+46+nl);
    let name;try{name=new TextDecoder('utf-8',{fatal:true}).decode(nb);}catch(x){name=new TextDecoder('windows-1252').decode(nb);}
    o.push({name,fl,art:v.getUint16(p+10,true),crc:v.getUint32(p+16,true),klein:v.getUint32(p+20,true),gross:v.getUint32(p+24,true),ab:v.getUint32(p+42,true)});
    p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true);}
  return o;}
async function lesen(d,e){const v=new DataView(d.buffer,d.byteOffset,d.byteLength);if(v.getUint32(e.ab,true)!==0x04034b50)throw Error('zip');
  if(e.fl&1)throw Error('passwort');const a=e.ab+30+v.getUint16(e.ab+26,true)+v.getUint16(e.ab+28,true),roh=d.subarray(a,a+e.klein);
  if(e.art===0)return roh.slice();if(e.art!==8)throw Error('zip');
  const kopf=new Uint8Array([31,139,8,0,0,0,0,0,0,3]),f=new Uint8Array(8),w=new DataView(f.buffer);w.setUint32(0,e.crc,true);w.setUint32(4,e.gross,true);
  return durch([kopf,roh,f]);}
window.Zip={verzeichnis,lesen,entgz:d=>durch([d]),gz:packen};
})();
