/* Tasten der Fernbedienung, Tastatur und Gamepads -> Plaetze ("ok", "up", "7" ...) -> Aktionen im Spiel. */
(function(){'use strict';
const FEST={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'ok',MediaPlayPause:'play',MediaPlay:'play',MediaPause:'play',MediaFastForward:'ff',MediaRewind:'rw',MediaTrackNext:'next',MediaTrackPrevious:'prev',ChannelUp:'chup',ChannelDown:'chdown',Escape:'esc',BrowserBack:'esc',GoBack:'esc',Back:'esc',Pause:'play',Play:'play'};
const CODE={37:'left',38:'up',39:'right',40:'down',13:'ok',179:'play',19:'play',250:'play',415:'play',10252:'play',27:'esc',4:'esc',461:'esc',10009:'esc',228:'ff',227:'rw'};
/* Echte Tastatur: Position -> Amiga-Taste */
const AMI={};'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((c,i)=>AMI['Key'+c]=[0x20,0x35,0x33,0x22,0x12,0x23,0x24,0x25,0x17,0x26,0x27,0x28,0x37,0x36,0x18,0x19,0x10,0x13,0x21,0x14,0x16,0x34,0x11,0x32,0x15,0x31][i]);
for(let i=0;i<10;i++){AMI['Digit'+i]=i||10;AMI['F'+(i+1)]=0x50+i;AMI['Numpad'+i]=[15,0x1d,0x1e,0x1f,0x2d,0x2e,0x2f,0x3d,0x3e,0x3f][i];}
Object.assign(AMI,{Space:0x40,Backspace:0x41,Tab:0x42,NumpadEnter:0x43,Enter:0x44,Delete:0x46,ShiftLeft:0x60,ShiftRight:0x61,ControlLeft:0x63,AltLeft:0x64,AltRight:0x65,Minus:0x0b,Equal:0x0c,Comma:0x38,Period:0x39,Slash:0x3a});
const platzVon=e=>{if(FEST[e.key])return FEST[e.key];if(/^[0-9]$/.test(e.key))return e.key;if(!e.code&&CODE[e.keyCode])return CODE[e.keyCode];
  if(e.code)return null;return e.keyCode?'k'+e.keyCode:null;};
const GP=['a','b','x','y','l1','r1','l2','r2','sel','start','l3','r3','up','down','left','right'].map((n,i)=>i<12?'g'+n:n);
const an=new Map();const letzter=new Map();let hoerer=()=>{};
/* Ein Schritt je Druck, keine Wiederholung: ▲▼ gelten auf manchen Fernbedienungen ueber 1 s als gehalten. Dritter Wert an den
   Hoerer: derselbe Druck kam eben schon ueber einen anderen Weg (Taste und Gamepad). */
function druck(p,quelle,ein){let s=an.get(p);if(ein){if(!s)an.set(p,s=new Set());if(s.has(quelle))return;s.add(quelle);if(s.size===1){const n=performance.now(),v=letzter.get(p);letzter.set(p,[n,quelle]);hoerer(p,true,!!v&&v[1]!==quelle&&n-v[0]<220);}}
  else if(s&&s.delete(quelle)&&!s.size){an.delete(p);hoerer(p,false,false);}}
/* Tasten der Fernbedienung (leeres e.code): Manche schicken nie ein keyup, Bruuxer meldet Wiederholungen mit repeat=false. Darum gilt je Taste:
   ohne bekanntes keyup nach 0,6 s ohne Wiederholung los, mit bekanntem nach 1 s.
   Android wiederholt nur die zuletzt gedrueckte Taste. Eine nachweislich gehaltene
   Richtung bekommt bei Kombinationen eine Nachfrist, niemals eine unbegrenzte Sperre. */
const tk=new Map(),upKennt=new Set(),GEGEN={left:'right',right:'left',up:'down',down:'up'};let abgelaufen=false;
function runter(p,e){const n=performance.now(),z=tk.get(p);if(z){z.z=n;z.w=true;}
  else{const g=tk.get(GEGEN[p]);if(g&&!g.code&&!e.code){tk.delete(GEGEN[p]);druck(GEGEN[p],'t',false);}for(const o of tk.values())o.allein=false;tk.set(p,{z:n,w:false,allein:true,code:!!e.code});}druck(p,'t',true);}
function hoch(p){upKennt.add(p);tk.delete(p);druck(p,'t',false);}
setInterval(()=>{
  const n=performance.now();
  for(const [p,z] of tk){
    if(z.code)continue;
    const kombi=GEGEN[p]&&z.w&&!z.allein;
    const frist=kombi?2100:upKennt.has(p)?1000:600;
    if(kombi&&[...tk.values()].some(o=>!o.code&&o.z>z.z))z.z=n;
    if(n-z.z<=frist)continue;
    tk.delete(p);abgelaufen=true;
    try{druck(p,'t',false);}finally{abgelaufen=false;}
  }
},100);
const langSicher=p=>{const z=tk.get(p);return !z||z.code||z.w;};
const los=()=>{tk.clear();for(const p of [...an.keys()])for(const q of [...an.get(p)])druck(p,q,false);};
addEventListener('blur',los);document.addEventListener('visibilitychange',()=>{if(document.hidden)los();});
/* Das Steuerkreuz der BT-Fernbedienung meldet sich auch als Gamepad. Ein richtiges erkennt man an seinen anderen Knoepfen. */
const richtig=new Set(),vomPad=p=>{const s=an.get(p);return !!s&&[...s].some(q=>q[0]==='p'&&richtig.has(parseInt(q.slice(1),10)));};
let vorGp=[],sp2Aktiv=false,pad2={r:0,f:0},padHoerer=()=>{};
function gamepads(){const jetzt=new Set();const l=navigator.getGamepads?navigator.getGamepads():[];
  const echte=[];for(const g of l){if(!g||!g.connected)continue;const neu=!richtig.has(g.index)&&g.buttons.some((b,i)=>i<12&&b.pressed);if(neu){richtig.add(g.index);padHoerer();}if(richtig.has(g.index))echte.push(g);}
  /* Optionaler 2-Spieler-Modus: bei 2 echten Gamepads steuert das 2. Spieler 2; bei 1 echtem Gamepad + TV-Fernbedienung steuert das Gamepad Spieler 2 */
  const p2Idx=sp2Aktiv&&echte.length?(echte.length>=2?echte[1].index:echte[0].index):-1;
  pad2={r:0,f:0};
  for(const g of l){if(!g||!g.connected)continue;
    if(g.index===p2Idx){
      const b=g.buttons,ax0=g.axes[0]||0,ax1=g.axes[1]||0,ax6=g.mapping!=='standard'&&g.axes.length>=8?g.axes[6]:0,ax7=g.mapping!=='standard'&&g.axes.length>=8?g.axes[7]:0;
      let r=0;if((b[12]&&b[12].pressed)||ax1<-.5||ax7<-.5)r|=1;if((b[13]&&b[13].pressed)||ax1>.5&&ax1<=1||ax7>.5&&ax7<=1)r|=2;
      if((b[14]&&b[14].pressed)||ax0<-.5||ax6<-.5)r|=4;if((b[15]&&b[15].pressed)||ax0>.5&&ax0<=1||ax6>.5&&ax6<=1)r|=8;
      if((r&3)===3)r&=~3;if((r&12)===12)r&=~12;
      const f=((b[0]&&b[0].pressed)?1:0)|((b[1]&&b[1].pressed)?2:0);
      pad2={r,f};continue;
    }
    const q='p'+g.index;g.buttons.forEach((b,i)=>{if(b.pressed&&GP[i]){jetzt.add(GP[i]+'|'+q);if(i<12)richtig.add(g.index);}});
    const ax=(x,y)=>{if(x<-.5)jetzt.add('left|'+q+'a');if(x>.5&&x<=1)jetzt.add('right|'+q+'a');if(y<-.5)jetzt.add('up|'+q+'a');if(y>.5&&y<=1)jetzt.add('down|'+q+'a');};
    ax(g.axes[0]||0,g.axes[1]||0);if(g.mapping!=='standard'&&g.axes.length>=8)ax(g.axes[6],g.axes[7]);}
  for(const k of vorGp)if(!jetzt.has(k)){const [p,q]=k.split('|');druck(p,q,false);}
  for(const k of jetzt)if(!vorGp.includes(k)){const [p,q]=k.split('|');druck(p,q,true);}
  vorGp=[...jetzt];}

/* ---- Aktionen ---- */
const JOY={'j:u':1,'j:d':2,'j:l':4,'j:r':8,'j:ul':5,'j:ur':9,'j:dl':6,'j:dr':10};
const STD={joy:{up:{k:'j:u'},down:{k:'j:d'},left:{k:'j:l'},right:{k:'j:r'},ok:{k:'f1'},play:{k:'s:pause'},ff:{k:'s:vor'},rw:{k:'t:40'},
  ga:{k:'f1'},gb:{k:'f2'},gx:{k:'t:40'},gy:{k:'j:u'},gstart:{k:'s:menu'},gsel:{k:'t:50'},gr1:{k:'dauer'},gl1:{k:'s:maus'}}};
for(let i=0;i<10;i++)STD.joy[i]={k:'t:'+(i||10).toString(16).padStart(2,'0')};
STD.joy[0].l='t:45'; // 0 lang = Esc, damit man ohne Tastatur aus einem Level kommt
STD.maus=Object.assign({},STD.joy,{ok:{k:'f1',l:'f2'}});
const LANG_MS=380,MINDEST=9; // kurzes Antippen gilt 0,18 s: Emerald Mine schaut nur alle 9 Bilder auf den Joystick (gemessen mit tipp.cjs)
const FEIN=2; // einst.tipp 'fein': Richtungen fast nur so lang wie gedrueckt (Schlaeger in Copperzoid)
class Steuerung{
  constructor(M,einst,karte,sonder){Object.assign(this,{M,einst,karte,sonder});this.akt=new Map();this.lang=new Map();this.fest=0;this.festFrei=false;this.schwung=0;this.schwungBis=0;this.schwungMax=0;this.schwungAn=false;this.dauer=false;this.n=0;this.mv=0;this.klick=0;}
  /* halten: false, 'lr' (nur links und rechts) oder 'alle'. schwung: Nachlauf nach laengerem Halten von ◀/▶ fuer TV-Fernbedienungen. frei = echtes Gamepad */
  start(a,frei){if(!a)return;if(a[0]==='s')return this.sonder(a);
    if(a==='m1'){this.klick=10;return;}
    if(a==='dauer'){this.dauer=!this.dauer;return this.sonder(this.dauer?'x:dauerAn':'x:dauerAus');}
    if(this.schwung&&(frei||a==='j:d'||((JOY[a]&12)&&(JOY[a]&12)!==this.schwung))){this.schwung=0;this.schwungBis=0;this.schwungAn=false;}
    const h=this.einst.halten;if(JOY[a]&&frei)this.fest=0;else if(JOY[a]&&h&&(h!=='lr'||a==='j:l'||a==='j:r')&&this.einst.modus!=='maus'){this.fest=this.fest===JOY[a]?0:JOY[a];this.festSeit=this.n;this.festFrei=!!frei;return;}
    const x=this.akt.get(a);if(x){if(x.aus)x.pause=2;x.ref++;x.aus=false;x.frei=!!frei;return;}this.akt.set(a,{ref:1,seit:this.n,aus:false,frei:!!frei});if(a[0]==='t')this.M._bu_taste(parseInt(a.slice(2),16),1);}
  merkeSchwung(dir,gehalten,frei){const sw=this.einst.schwung;if(!sw||frei||this.einst.modus==='maus'||!(dir&12)||gehalten<16)return;
    this.schwung=dir&12;this.schwungBis=this.n+(sw==='lang'?45:25);this.schwungMax=this.n+100;this.schwungAn=sw==='kurz'||sw==='lang';}
  stopp(a){if(JOY[a]&&this.einst.halten&&this.fest===JOY[a]&&this.n-this.festSeit>20){this.merkeSchwung(JOY[a],this.n-this.festSeit,this.festFrei);this.fest=0;} // lange gehalten = normal steuern (+ optional Schwung)
    const x=this.akt.get(a);if(x&&--x.ref<=0){x.aus=true;if(JOY[a]&12)this.merkeSchwung(JOY[a],this.n-x.seit,x.frei);}}
  tippen(a){this.start(a);this.stopp(a);const x=this.akt.get(a);if(x&&x.aus)x.seit=Math.max(x.seit,this.n+2);}
  platz(p,ein){const b=this.karte[p];if(!b)return;
    if(!b.l){ein?this.start(b.k,vomPad(p)):this.stopp(b.k);return;}
    if(ein){const o={da:false,seit:performance.now()},pr=()=>{if(!langSicher(p)){o.t=setTimeout(pr,40);return;}o.da=true;this.start(b.l);};o.t=setTimeout(pr,LANG_MS);this.lang.set(p,o);}
    else{const o=this.lang.get(p);if(!o)return;this.lang.delete(p);clearTimeout(o.t);o.da?this.stopp(b.l):this.tippen(!abgelaufen&&performance.now()-o.seit>700?b.l:b.k);}}
  alleLos(){this.fest=0;this.schwung=0;this.schwungBis=0;this.schwungAn=false;for(const o of this.lang.values())clearTimeout(o.t);this.lang.clear();for(const [a] of this.akt)if(a[0]==='t')this.M._bu_taste(parseInt(a.slice(2),16),0);this.akt.clear();this.M._bu_joy(0,0);if(this.M._bu_joy2)this.M._bu_joy2(0,0,0);this.M._bu_maus(0,0,0,0);}
  bild(){this.n++;let r=this.fest,f1=0,f2=0;
    for(const [a,x] of this.akt){if(x.aus&&this.n-x.seit>(JOY[a]&&this.einst.tipp==='fein'?FEIN:MINDEST)){this.akt.delete(a);if(a[0]==='t')this.M._bu_taste(parseInt(a.slice(2),16),0);continue;}
      if(x.pause){x.pause--;x.seit=this.n;continue;} // neuer Druck waehrend der Mindestzeit: kurz loslassen
      if(JOY[a])r|=JOY[a];else if(a==='f1')f1=1;else if(a==='f2')f2=1;else if(a==='f12')f1=f2=1;}
    if(this.schwung){if(!this.einst.schwung||this.einst.modus==='maus'||this.n>this.schwungBis||this.n>this.schwungMax){this.schwung=0;this.schwungAn=false;}
      else{if((r&1)||f1||f2){this.schwungAn=true;this.schwungBis=Math.min(this.schwungMax,Math.max(this.schwungBis,this.n+10));}
        if(this.schwungAn||this.einst.schwung==='kurz'||this.einst.schwung==='lang')r|=this.schwung;}}
    if((this.dauer||(f1&&this.einst.dauer))&&this.einst.modus!=='maus')f1=(this.n>>2)&1;
    if((r&3)===3)r&=~3;if((r&12)===12)r&=~12;
    const s2=!!this.einst.spieler2&&this.einst.modus!=='maus';sp2Aktiv=s2;
    if(this.M._bu_joy2)this.M._bu_joy2(s2?pad2.r:0,s2?pad2.f:0,s2?1:0);
    if(this.einst.modus==='maus'){this.mv=r?Math.min(this.mv+.12,5):0;const v=r?Math.max(1,Math.round(this.mv)):0;
      this.M._bu_joy(0,0);this.M._bu_maus((r&8?v:0)-(r&4?v:0)+(this.zx|0),(r&2?v:0)-(r&1?v:0)+(this.zy|0),f1|(this.zl|0),f2|(this.zr|0));this.zx=this.zy=0;}
    else{this.M._bu_joy(r,f1|(f2<<1));if(this.klick)this.M._bu_maus(0,0,--this.klick?1:0,0);}} // klick: ein Mausklick, ohne die Steuerung umzustellen
}
window.Tasten={platzVon,runter,hoch,gamepads,los,AMI,STD,Steuerung,hoeren:f=>{hoerer=f;},aufPad:f=>{padHoerer=f;},gedrueckt:p=>an.has(p),setSp2:x=>{sp2Aktiv=!!x;}};
})();
