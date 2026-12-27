// AROS ohne Diskette starten, nach N Bildern einfrieren, in frischem Kern auftauen, Diskette einlegen
const fs=require('fs'),z=require('zlib'),{packen,auspacken}=require('../web/js/abbild.js');
const neu=()=>require('./aus/gpl/buustar.js')({print(){},printErr(){}});const N=+process.argv[2]||800,wer=process.argv[3]||'test/last.adf',max=+process.argv[4]||3000;
(async()=>{let M=await neu();M.FS.writeFile('/kick.rom',fs.readFileSync('aros/kick.rom'));M.FS.writeFile('/ext.rom',fs.readFileSync('aros/ext.rom'));M._bu_chip(1024);M._bu_speicher(1024);M._bu_start(0,0);
for(let i=0;i<N;i++)M._bu_bild();const A=packen(M.HEAPU8),G=z.gzipSync(A,{level:9});console.log('nach',N,'Bildern: PC',(M._bu_pc()>>>0).toString(16),'Abbild',A.length,'gzip',G.length);
fs.writeFileSync('test/aros.abb',G);
M=await neu();const t=performance.now();auspacken(new Uint8Array(z.gunzipSync(G)),M.HEAPU8);console.log('auftauen ms',(performance.now()-t).toFixed(0));
M.FS.writeFile('/a.adf',fs.readFileSync(wer));M.ccall?0:0;const n=M._malloc?0:0;const s=M.stringToNewUTF8('/a.adf');M._bu_disk(0,s);
let an=0,aus=0;for(let i=0;i<max;i++){M._bu_bild();const m=M._bu_motor()&1;if(m)an++;if(i<200?i%20==0:i%250==0){const q=M._bu_pixel()>>1;process.stdout.write(i+':'+(M._bu_pc()>>>0).toString(16)+'/m'+m+'/s'+M._bu_spur(0)+'/f'+new Set(M.HEAPU16.subarray(q,q+81920)).size+' ');}}
console.log('\nMotorbilder',an,'Zaehler',M._bu_peek(0x3fff0)>>>0);process.exit(0)})()
