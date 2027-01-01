/* Eigene Pixelgrafik fuer Buustar. Nur beim ersten Oeffnen des jeweiligen
   Menues zeichnen, danach wiederverwenden. Keine Animationsschleife. */
(function(){
'use strict';
const cache=new Map();
function motiv(name,w,h,zeichnen){
  if(!cache.has(name)){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;c.className=name;c.setAttribute('aria-hidden','true');
    const x=c.getContext('2d');
    if(x)zeichnen(x);
    cache.set(name,c);
  }
  return cache.get(name);
}
function verlauf(x,von,bis,farben){
  const g=x.createLinearGradient(0,von,0,bis);
  farben.forEach((f,i)=>g.addColorStop(i/(farben.length-1),f));return g;
}
function stern(x,a,b,r){
  x.fillStyle='#e0faff';x.fillRect(a-r,b,r*2+1,1);x.fillRect(a,b-r,1,r*2+1);
  if(r>2)x.fillRect(a-1,b-1,3,3);
}
function kugel(x,cx,cy,r){
  // Schachbrett auf die sichtbare Hemisphaere projizieren.
  x.save();x.translate(cx,cy);x.rotate(.33);
  const p=Math.PI;
  x.beginPath();x.arc(0,0,r,0,p*2);x.clip();
  x.fillStyle='#fff8ed';x.fillRect(-r,-r,2*r,2*r);
  for(let j=0;j<8;j++){
    const oben=Math.cos(j*p/8)*r,unten=Math.cos((j+1)*p/8)*r;
    x.fillStyle='#e51b38';
    for(let k=j%2;k<9;k+=2){
      const links=Math.sin(Math.max(-4,k-4.35)*p/8),rechts=Math.sin(Math.min(4,k-3.35)*p/8);
      x.beginPath();
      for(let i=0;i<=10;i++){
        const y=oben+(unten-oben)*i/10;x.lineTo(links*Math.sqrt(Math.max(0,r*r-y*y)),y);
      }
      for(let i=10;i>=0;i--){
        const y=oben+(unten-oben)*i/10;x.lineTo(rechts*Math.sqrt(Math.max(0,r*r-y*y)),y);
      }
      x.fill();
    }
  }
  const licht=x.createRadialGradient(-r*.43,-r*.36,0,-r*.24,-r*.2,r*1.28);
  ['#ffffff99','#ffffff08','#43003608','#30054760','#140635c9'].forEach((f,i)=>licht.addColorStop(i/4,f));
  x.fillStyle=licht;x.fillRect(-r,-r,r*2,r*2);x.restore();
}
const buchstaben={
  B:['111110','110011','110011','111110','110011','110011','111110'],
  U:['110011','110011','110011','110011','110011','110011','011110'],
  S:['011111','110000','110000','011110','000011','000011','111110'],
  T:['111111','111111','001100','001100','001100','001100','001100'],
  A:['011110','110011','110011','111111','110011','110011','110011'],
  R:['111110','110011','110011','111110','111100','110110','110011']
};
function schrift(x){
  x.save();x.translate(16,26);x.transform(1,0,-.17,1,0,0);
  const titel=new Path2D();
  [...'BUUSTAR'].forEach((c,i)=>buchstaben[c].forEach((row,j)=>{
    for(const m of row.matchAll(/1+/g))titel.rect(i*48+m.index*7,j*7,m[0].length*7,7.15);
  }));
  for(const [versatz,farbe] of [[6,'#080525'],[4,'#b42250'],[2,'#fd4d39']]){
    x.save();x.translate(0,versatz);x.fillStyle=farbe;x.fill(titel);x.restore();
  }
  const g=x.createLinearGradient(0,0,0,49);
  for(const [k,f] of [[0,'#ffffff'],[.16,'#c4faff'],[.47,'#59aeff'],[.49,'#375ee2'],[.51,'#fffcbe'],[.7,'#ffcd59'],[1,'#ff7530']])g.addColorStop(k,f);
  x.fillStyle=g;x.fill(titel);x.restore();
  stern(x,55,26,4);stern(x,306,51,3);
}
function titelbild(x){
  x.scale(2,2);
  x.fillStyle=verlauf(x,0,110,['#0a1035','#39216e','#cf457d','#200f50','#11132c']);
  x.fillRect(0,0,800,110);
  for(let i=0;i<100;i++){
    x.fillStyle=i%4?'#9ca1f8':'#ffefd6';
    x.fillRect((i*367)%800,(i*79+i*i)%61,1,1);
  }
  for(const [a,b] of [[394,39],[446,12],[589,19],[758,27],[635,38]])stern(x,a,b,2);
  const soleil=verlauf(x,16,77,['#fff8ac','#ffba51','#ff654d','#ff3296']);
  x.fillStyle=soleil;
  for(let i=-42;i<22;i++){
    const d=Math.floor(Math.sqrt(42*42-i*i));
    if(i<-19||(i+20)%6<4)x.fillRect(540-d,58+i,d*2,1);
  }
  for(let j=0;j<2;j++){
    for(let a=0;a<800;a+=2){
      const y=Math.round(59+9*j+Math.sin(a/19+j*4)*7+Math.sin(a/7)*3+Math.sin(a*.7)+Math.cos(a/38)*7);
      x.fillStyle=j?'#111032':'#44205c';x.fillRect(a,y,2,86-y);
      x.fillStyle=j?'#58367a':'#ff8295';x.fillRect(a,y,2,1);
    }
  }
  x.fillStyle='#131138';x.fillRect(0,78,800,32);
  x.strokeStyle='#7240bf';x.lineWidth=.85;x.beginPath();
  for(let a=-800;a<900;a+=84){x.moveTo(540+a*.22,78);x.lineTo(540+a,110);}
  for(const y of [78,80,83,88,96,108]){x.moveTo(0,y);x.lineTo(800,y);}
  x.stroke();x.fillStyle='#f18db7';x.fillRect(0,77,800,1);
  const links=x.createLinearGradient(255,0,505,0);links.addColorStop(0,'#0a1032');links.addColorStop(1,'#0a103200');
  x.fillStyle=links;x.fillRect(0,0,505,110);
  x.fillStyle='#0a0727cb';x.beginPath();x.ellipse(691,97,52,5,0,0,Math.PI*2);x.fill();
  kugel(x,683,47,43);schrift(x);
}
// Kleine handgesetzte 16-Pixel-Symbole.
const sprites=[
  ['      rr','     rwwr','     rorr','      rr','      hh','      hh','  oo  hh',' bbbbbbbbbbb','bcccccccccccb','bhhhhhhhhhhhb',' bbbbbbbbbbb'],
  [' cccwwwwwwwcc',' cbbwwwhhwwbc',' cbbwwwhhwwbc',' cbbwwwwwwwbc',' cbbbbbbbbbbc',' cbbbbbbbbbbc',' cwwwwwwwwwwc',' cwboooooobwc',' cwwwwwwwwwwc',' cwwhhhhhwwwc',' cccccccccccc'],
  ['     ccc',' cc  ccc  cc',' ccccccccccc','  cccwwwccc','  ccw   wcc','cccw     wccc','  ccw   wcc','  cccwwwccc',' ccccccccccc',' cc  ccc  cc','     ccc'],
  ['  wwwwwwwww',' wwwccccwwww','wwwcwwwwcwwww','wwwwwwwcwwwww','wwwwwwccwwwww','wwwwwwcwwwwww','wwwwwwwwwwwww',' wwwwwcwwwww','  wwwwwwwww','  ww',' w']
];
function icon(n){
  return motiv('symbol'+n,14,12,x=>{
    const farben={r:'#ff4864',o:'#ffba5d',b:'#497fff',c:'#60e8ff',h:'#a7abd2',w:'#fffbe2'};
    sprites[n].forEach((z,j)=>[...z].forEach((v,i)=>{
      if(v!==' '){x.fillStyle=farben[v];x.fillRect(i,j,1,1);}
    }));
  });
}
function spielbild(wurm){
  return motiv(wurm?'wald':'hoehle',72,44,x=>{
    x.fillStyle=verlauf(x,0,44,wurm?['#093046','#137e79','#2ebfa0']:['#170d41','#7934a5','#e16a86']);x.fillRect(0,0,72,44);
    for(let i=0;i<72;i+=4){
      const h=(i*17)%11;
      x.fillStyle=wurm?'#033f49':'#361e69';x.fillRect(i,0,4,3+h);x.fillRect(i,35-h,4,12+h);
      x.fillStyle=wurm?'#0a263d':'#160e35';x.fillRect(i,39-h/2,4,12);
    }
    if(wurm){
      for(let i=0;i<6;i++){
        const a=8+i*7,b=Math.round(24+Math.sin(i*1.2)*5);
        x.fillStyle='#19533b';x.fillRect(a,b,9,9);x.fillStyle='#8ada32';x.fillRect(a,b,8,7);
        x.fillStyle='#e0ff6a';x.fillRect(a+1,b,6,2);
      }
      x.fillStyle='#fff';x.fillRect(47,20,4,5);x.fillStyle='#141332';x.fillRect(49,21,2,3);
      x.fillStyle='#ff4551';x.fillRect(56,12,8,7);x.fillStyle='#ffb34f';x.fillRect(57,13,2,2);
      x.fillStyle='#97ef40';x.fillRect(60,9,4,2);
    }else{
      for(let i=0;i<3;i++){
        const a=[11,36,54][i],b=[25,26,30][i];
        x.fillStyle='#942d2d';x.fillRect(a,b,11,5);x.fillStyle='#ffd74a';x.fillRect(a,b,11,3);
      }
      for(let i=0;i<20;i++){
        const r=i<6?7+i:Math.max(1,13-i+6);
        x.fillStyle=i<6?'#fff49b':'#ffad1d';x.fillRect(35-r,7+i,2*r,1);
        x.fillStyle='#ff7426';x.fillRect(35-r,7+i,Math.ceil(r*.6),1);
        x.fillStyle='#ffed51';x.fillRect(35,7+i,Math.ceil(r*.5),1);
      }
    }
    stern(x,19,15,2);stern(x,53,7,1);
  });
}
window.Retro={titel:()=>motiv('panorama',1600,220,titelbild),icon,spielbild};
})();
