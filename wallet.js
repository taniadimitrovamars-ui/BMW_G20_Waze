"use strict";

/* ==========================================
   M-GARAGE PRO
   WALLET MODULE · ПОРТФЕЙЛ ЗА КАРТИ
   Version: 1.0
   Данни: IndexedDB "mgarage_wallet" (само на устройството)
   Не променя mgu_cars, Cloud Sync и останалите ключове
========================================== */

(function(){
const Codes=(()=>{
 /* ---------- QR (байтов режим, версии 1-40, нива L/M/Q/H) ---------- */
 const ECC_CW={
  L:[7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],
  M:[10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28],
  Q:[13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],
  H:[17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30]
 };
 const NBLK={
  L:[1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25],
  M:[1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49],
  Q:[1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68],
  H:[1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81]
 };
 const FMT={L:1,M:0,Q:3,H:2};
 const rawModules=v=>{let r=(16*v+128)*v+64;if(v>=2){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36;}return r;};
 const dataWords=(v,e)=>Math.floor(rawModules(v)/8)-ECC_CW[e][v-1]*NBLK[e][v-1];
 const gfMul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x;}return z;};
 const rsDivisor=d=>{const r=new Array(d).fill(0);r[d-1]=1;let root=1;for(let i=0;i<d;i++){for(let j=0;j<r.length;j++){r[j]=gfMul(r[j],root);if(j+1<r.length)r[j]^=r[j+1];}root=gfMul(root,2);}return r;};
 const rsRemainder=(data,div)=>{const r=div.map(()=>0);for(const b of data){const f=b^r.shift();r.push(0);div.forEach((c,i)=>{r[i]^=gfMul(c,f);});}return r;};
 const utf8=s=>Array.from(new TextEncoder().encode(s));
 function alignPositions(v){if(v===1)return[];const n=Math.floor(v/7)+2;const step=v===32?26:Math.ceil((v*4+4)/(n*2-2))*2;const r=[6];for(let p=v*4+10;r.length<n;p-=step)r.splice(1,0,p);return r;}
 function qr(text,ecl){
  ecl=ecl||"M";
  const bytes=utf8(String(text));
  let ver=0,usedBits=0;
  for(let v=1;v<=40;v++){
   const ccBits=v<10?8:16;
   const need=4+ccBits+bytes.length*8;
   if(bytes.length<(1<<ccBits)&&need<=dataWords(v,ecl)*8){ver=v;usedBits=need;break;}
  }
  if(!ver)throw new Error("Текстът е твърде дълъг за QR код.");
  const bits=[];
  const push=(val,len)=>{for(let i=len-1;i>=0;i--)bits.push((val>>>i)&1);};
  push(4,4);push(bytes.length,ver<10?8:16);bytes.forEach(b=>push(b,8));
  const cap=dataWords(ver,ecl)*8;
  push(0,Math.min(4,cap-bits.length));
  push(0,(8-bits.length%8)%8);
  for(let pad=0xEC;bits.length<cap;pad^=0xEC^0x11)push(pad,8);
  const data=[];
  for(let i=0;i<bits.length;i+=8){let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];data.push(b);}
  /* ECC и преплитане */
  const nb=NBLK[ecl][ver-1],eccLen=ECC_CW[ecl][ver-1],raw=Math.floor(rawModules(ver)/8);
  const shortBlocks=nb-raw%nb,shortLen=Math.floor(raw/nb);
  const div=rsDivisor(eccLen),blocks=[];
  for(let i=0,k=0;i<nb;i++){
   const dat=data.slice(k,k+shortLen-eccLen+(i<shortBlocks?0:1));k+=dat.length;
   const ecc=rsRemainder(dat,div);
   if(i<shortBlocks)dat.push(0);
   blocks.push(dat.concat(ecc));
  }
  const all=[];
  for(let i=0;i<blocks[0].length;i++)blocks.forEach((b,j)=>{if(i!==shortLen-eccLen||j>=shortBlocks)all.push(b[i]);});
  /* матрица */
  const size=ver*4+17;
  const mod=Array.from({length:size},()=>new Array(size).fill(false));
  const fn=Array.from({length:size},()=>new Array(size).fill(false));
  const setF=(x,y,d)=>{mod[y][x]=d;fn[y][x]=true;};
  for(let i=0;i<size;i++){setF(6,i,i%2===0);setF(i,6,i%2===0);}
  const finder=(cx,cy)=>{for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy)),x=cx+dx,y=cy+dy;if(x>=0&&x<size&&y>=0&&y<size)setF(x,y,d!==2&&d!==4);}};
  finder(3,3);finder(size-4,3);finder(3,size-4);
  const ap=alignPositions(ver),na=ap.length;
  for(let i=0;i<na;i++)for(let j=0;j<na;j++){
   if((i===0&&j===0)||(i===0&&j===na-1)||(i===na-1&&j===0))continue;
   for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)setF(ap[i]+dx,ap[j]+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
  }
  const bit=(x,i)=>((x>>>i)&1)!==0;
  const drawFormat=m=>{
   const d=(FMT[ecl]<<3)|m;let r=d;
   for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);
   const bs=((d<<10)|r)^0x5412;
   for(let i=0;i<=5;i++)setF(8,i,bit(bs,i));
   setF(8,7,bit(bs,6));setF(8,8,bit(bs,7));setF(7,8,bit(bs,8));
   for(let i=9;i<15;i++)setF(14-i,8,bit(bs,i));
   for(let i=0;i<8;i++)setF(size-1-i,8,bit(bs,i));
   for(let i=8;i<15;i++)setF(8,size-15+i,bit(bs,i));
   setF(8,size-8,true);
  };
  drawFormat(0);
  if(ver>=7){
   let r=ver;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);
   const bs=(ver<<12)|r;
   for(let i=0;i<18;i++){const c=bit(bs,i),a=size-11+i%3,b=Math.floor(i/3);setF(a,b,c);setF(b,a,c);}
  }
  /* данни (зигзаг) */
  let idx=0;
  for(let right=size-1;right>=1;right-=2){
   if(right===6)right=5;
   for(let vert=0;vert<size;vert++)for(let j=0;j<2;j++){
    const x=right-j,upward=((right+1)&2)===0,y=upward?size-1-vert:vert;
    if(!fn[y][x]&&idx<all.length*8){mod[y][x]=bit(all[idx>>>3],7-(idx&7));idx++;}
   }
  }
  /* маски */
  const maskFn=[(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,(x,y)=>x%3===0,(x,y)=>(x+y)%3===0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2===0,(x,y)=>x*y%2+x*y%3===0,(x,y)=>(x*y%2+x*y%3)%2===0,(x,y)=>((x+y)%2+x*y%3)%2===0];
  const applyMask=m=>{for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(!fn[y][x]&&maskFn[m](x,y))mod[y][x]=!mod[y][x];};
  const penalty=()=>{
   let s=0,dark=0;
   const line=get=>{let run=1;for(let i=1;i<size;i++){if(get(i)===get(i-1))run++;else{if(run>=5)s+=3+run-5;run=1;}}if(run>=5)s+=3+run-5;};
   for(let y=0;y<size;y++)line(i=>mod[y][i]);
   for(let x=0;x<size;x++)line(i=>mod[i][x]);
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    if(mod[y][x])dark++;
    if(x<size-1&&y<size-1&&mod[y][x]===mod[y][x+1]&&mod[y][x]===mod[y+1][x]&&mod[y][x]===mod[y+1][x+1])s+=3;
   }
   const pat=[true,false,true,true,true,false,true];
   const chk=get=>{for(let i=0;i+7<=size;i++){let ok=true;for(let k=0;k<7;k++)if(get(i+k)!==pat[k]){ok=false;break;}
    if(!ok)continue;
    const lb=i>=4&&[1,2,3,4].every(k=>!get(i-k)),la=i+11<=size&&[0,1,2,3].every(k=>!get(i+7+k));
    if(lb||la)s+=40;}};
   for(let y=0;y<size;y++)chk(i=>mod[y][i]);
   for(let x=0;x<size;x++)chk(i=>mod[i][x]);
   const total=size*size;s+=(Math.ceil(Math.abs(dark*20-total*10)/total)-1)*10;
   return s;
  };
  let best=0,bestPen=Infinity;
  for(let m=0;m<8;m++){applyMask(m);drawFormat(m);const p=penalty();if(p<bestPen){bestPen=p;best=m;}applyMask(m);}
  applyMask(best);drawFormat(best);
  return{kind:"matrix",size,modules:mod,version:ver,ecl};
 }

 /* ---------- Code 128 (подмножества B и C, оптимизиран избор) ---------- */
 const C128="212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(" ");
 function code128(text){
  const s=String(text);
  if(!s.length)throw new Error("Въведи номер.");
  for(const ch of s){const c=ch.charCodeAt(0);if(c<32||c>126)throw new Error("Code 128 приема само латински букви, цифри и знаци.");}
  const n=s.length,INF=1e9;
  const isD=i=>s.charCodeAt(i)>=48&&s.charCodeAt(i)<=57;
  /* dp[i][m]: минимален брой символи за първите i знака, последният в подмножество m (0=B,1=C) */
  const dp=Array.from({length:n+1},()=>[INF,INF]),from=Array.from({length:n+1},()=>[null,null]);
  dp[0]=[1,1];
  for(let i=0;i<n;i++)for(let m=0;m<2;m++){
   const cur=dp[i][m];if(cur>=INF)continue;
   for(let t=0;t<2;t++){
    const sw=(i===0)?0:(t===m?0:1);
    if(t===0){const c=cur+sw+1;if(c<dp[i+1][0]){dp[i+1][0]=c;from[i+1][0]={i,m,len:1};}}
    else if(i+1<n&&isD(i)&&isD(i+1)){const c=cur+sw+1;if(c<dp[i+2][1]){dp[i+2][1]=c;from[i+2][1]={i,m,len:2};}}
   }
  }
  let m=dp[n][0]<=dp[n][1]?0:1;
  if(dp[n][m]>=INF)throw new Error("Невалиден номер.");
  const steps=[];
  for(let i=n,mm=m;i>0;){const f=from[i][mm];steps.unshift({pos:f.i,len:f.len,mode:mm});mm=f.m;i=f.i;}
  const syms=[];
  syms.push(steps[0].mode===1?105:104);
  let curMode=steps[0].mode;
  for(const st of steps){
   if(st.mode!==curMode){syms.push(st.mode===1?99:100);curMode=st.mode;}
   if(st.mode===1)syms.push(parseInt(s.substr(st.pos,2),10));
   else syms.push(s.charCodeAt(st.pos)-32);
  }
  let chk=syms[0];for(let i=1;i<syms.length;i++)chk+=syms[i]*i;
  syms.push(chk%103);syms.push(106);
  const widths=[];
  syms.forEach(v=>{for(const d of C128[v])widths.push(parseInt(d,10));});
  return{kind:"bars",widths,text:s,symbols:syms};
 }

 /* ---------- EAN-13 / EAN-8 / UPC-A ---------- */
 const L_=["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
 const G_=["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"];
 const R_=L_.map(x=>x.replace(/[01]/g,c=>c==="0"?"1":"0"));
 const PAR=["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];
 const checkDigit=body=>{let s=0;for(let i=0;i<body.length;i++){const d=+body[body.length-1-i];s+=d*(i%2===0?3:1);}return(10-s%10)%10;};
 const bitsToWidths=b=>{const w=[];let cur=b[0],n=0;for(const c of b){if(c===cur)n++;else{w.push(n);cur=c;n=1;}}w.push(n);if(b[0]==="0")w.unshift(0);return w;};
 function ean13(text,asUpc){
  let d=String(text).replace(/\s/g,"");
  if(!/^\d+$/.test(d))throw new Error("Само цифри.");
  if(asUpc){if(d.length===11)d+=checkDigit(d);if(d.length!==12)throw new Error("UPC-A е 11 или 12 цифри.");if(+d[11]!==checkDigit(d.slice(0,11)))throw new Error("Грешна контролна цифра.");d="0"+d;}
  else{if(d.length===12)d+=checkDigit(d);if(d.length!==13)throw new Error("EAN-13 е 12 или 13 цифри.");if(+d[12]!==checkDigit(d.slice(0,12)))throw new Error("Грешна контролна цифра.");}
  const p=PAR[+d[0]];let b="101";
  for(let i=0;i<6;i++)b+=(p[i]==="L"?L_:G_)[+d[1+i]];
  b+="01010";
  for(let i=0;i<6;i++)b+=R_[+d[7+i]];
  b+="101";
  return{kind:"bars",widths:bitsToWidths(b),text:asUpc?d.slice(1):d,guard:true};
 }
 function ean8(text){
  let d=String(text).replace(/\s/g,"");
  if(!/^\d+$/.test(d))throw new Error("Само цифри.");
  if(d.length===7)d+=checkDigit(d);
  if(d.length!==8)throw new Error("EAN-8 е 7 или 8 цифри.");
  if(+d[7]!==checkDigit(d.slice(0,7)))throw new Error("Грешна контролна цифра.");
  let b="101";for(let i=0;i<4;i++)b+=L_[+d[i]];b+="01010";for(let i=4;i<8;i++)b+=R_[+d[i]];b+="101";
  return{kind:"bars",widths:bitsToWidths(b),text:d,guard:true};
 }

 /* ---------- Code 39 ---------- */
 const C39={"0":"nnnwwnwnn","1":"wnnwnnnnw","2":"nnwwnnnnw","3":"wnwwnnnnn","4":"nnnwwnnnw","5":"wnnwwnnnn","6":"nnwwwnnnn","7":"nnnwnnwnw","8":"wnnwnnwnn","9":"nnwwnnwnn","A":"wnnnnwnnw","B":"nnwnnwnnw","C":"wnwnnwnnn","D":"nnnnwwnnw","E":"wnnnwwnnn","F":"nnwnwwnnn","G":"nnnnnwwnw","H":"wnnnnwwnn","I":"nnwnnwwnn","J":"nnnnwwwnn","K":"wnnnnnnww","L":"nnwnnnnww","M":"wnwnnnnwn","N":"nnnnwnnww","O":"wnnnwnnwn","P":"nnwnwnnwn","Q":"nnnnnnwww","R":"wnnnnnwwn","S":"nnwnnnwwn","T":"nnnnwnwwn","U":"wwnnnnnnw","V":"nwwnnnnnw","W":"wwwnnnnnn","X":"nwnnwnnnw","Y":"wwnnwnnnn","Z":"nwwnwnnnn","-":"nwnnnnwnw",".":"wwnnnnwnn"," ":"nwwnnnwnn","$":"nwnwnwnnn","/":"nwnwnnnwn","+":"nwnnnwnwn","%":"nnnwnwnwn","*":"nwnnwnwnn"};
 function code39(text){
  const s=String(text).toUpperCase();
  if(!s.length)throw new Error("Въведи номер.");
  for(const ch of s)if(ch==="*"||!C39[ch])throw new Error("Code 39 приема A-Z, 0-9 и - . $ / + % и интервал.");
  const widths=[];
  const add=ch=>{C39[ch].split("").forEach(c=>widths.push(c==="w"?3:1));};
  add("*");for(const ch of s){widths.push(1);add(ch);}widths.push(1);add("*");
  return{kind:"bars",widths,text:s};
 }

 /* ---------- ITF (Interleaved 2 of 5) ---------- */
 const ITFP=["nnwwn","wnnnw","nwnnw","wwnnn","nnwnw","wnwnn","nwwnn","nnnww","wnnwn","nwnwn"];
 function itf(text){
  let d=String(text).replace(/\s/g,"");
  if(!/^\d+$/.test(d))throw new Error("Само цифри.");
  if(d.length%2===1)d="0"+d;
  const widths=[1,1,1,1];
  for(let i=0;i<d.length;i+=2){const a=ITFP[+d[i]],b=ITFP[+d[i+1]];for(let k=0;k<5;k++){widths.push(a[k]==="w"?3:1);widths.push(b[k]==="w"?3:1);}}
  widths.push(3,1,1);
  return{kind:"bars",widths,text:d};
 }

 /* ---------- SVG ---------- */
 function toSvg(code,opts){
  opts=opts||{};
  if(code.kind==="matrix"){
   const q=4,n=code.size+2*q;
   let path="";
   for(let y=0;y<code.size;y++){let x=0;while(x<code.size){if(code.modules[y][x]){let e=x;while(e<code.size&&code.modules[y][e])e++;path+="M"+(x+q)+" "+(y+q)+"h"+(e-x)+"v1h-"+(e-x)+"z";x=e;}else x++;}}
   return'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+n+" "+n+'" shape-rendering="crispEdges" role="img"><rect width="'+n+'" height="'+n+'" fill="#fff"/><path d="'+path+'" fill="#000"/></svg>';
  }
  const quiet=10,total=code.widths.reduce((a,b)=>a+b,0),W=total+2*quiet,H=Math.max(30,Math.round(W*0.32));
  let x=quiet,bar=true,rects="";
  code.widths.forEach(w=>{if(bar&&w>0)rects+='<rect x="'+x+'" y="0" width="'+w+'" height="'+H+'"/>';x+=w;bar=!bar;});
  return'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+" "+H+'" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid meet" role="img"><rect width="'+W+'" height="'+H+'" fill="#fff"/><g fill="#000">'+rects+"</g></svg>";
 }

 const TYPES={
  qr:{label:"QR код",make:t=>qr(t,"M"),hint:"Всякакъв текст или номер"},
  code128:{label:"Code 128",make:code128,hint:"Букви, цифри и знаци"},
  ean13:{label:"EAN-13",make:t=>ean13(t,false),hint:"12 или 13 цифри"},
  ean8:{label:"EAN-8",make:ean8,hint:"7 или 8 цифри"},
  upca:{label:"UPC-A",make:t=>ean13(t,true),hint:"11 или 12 цифри"},
  code39:{label:"Code 39",make:code39,hint:"A-Z, 0-9 и - . $ / + %"},
  itf:{label:"ITF",make:itf,hint:"Само цифри"}
 };
 return{qr,code128,ean13,ean8,code39,itf,toSvg,TYPES};
})();

/* ===== ПОРТФЕЙЛ: ДАННИ (IndexedDB) ===== */
window.MGWalletCodes=Codes;
if(typeof document==="undefined")return;

const DB_NAME="mgarage_wallet",STORE="cards",VERSION_TAG=1;
const CATS=[
 {id:"fuel",label:"Горива",icon:"⛽"},
 {id:"shop",label:"Магазини",icon:"🛒"},
 {id:"service",label:"Услуги",icon:"🛠️"},
 {id:"other",label:"Други",icon:"💳"}
];
const COLORS=["#258bff","#28c58a","#f0b547","#f06464","#a78bfa","#38bdf8","#fb923c","#64748b"];
const state={cards:[],cat:"all",q:"",editingId:null,color:COLORS[0],image:"",ready:false,wake:null};
const $=id=>document.getElementById(id);
const toast=(t,tone)=>{if(typeof window.showToast==="function")window.showToast(t,tone||"");};
const str=(v,max)=>String(v??"").trim().slice(0,max);
const uid=()=>crypto.randomUUID?crypto.randomUUID():"w-"+Date.now()+"-"+Math.random().toString(16).slice(2);
const typeLabel=t=>t==="image"?"Снимка":(Codes.TYPES[t]?Codes.TYPES[t].label:t);

function safeImage(v){
 const raw=typeof v==="string"?v.trim():"";
 return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(raw)&&raw.length<=1600000?raw:"";
}
function cleanCard(c){
 const o=c&&typeof c==="object"?c:{};
 const type=o.type==="image"||Codes.TYPES[o.type]?o.type:"image";
 return{
  id:str(o.id,100)||uid(),
  name:str(o.name,40),
  category:CATS.some(x=>x.id===o.category)?o.category:"other",
  type,
  number:str(o.number,300),
  image:safeImage(o.image),
  color:/^#[0-9a-f]{6}$/i.test(o.color||"")?o.color:COLORS[0],
  points:str(o.points,40),
  notes:str(o.notes,500),
  pinned:o.pinned===true,
  createdAt:str(o.createdAt,40)||new Date().toISOString()
 };
}

function openDb(){
 return new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(new Error("IndexedDB не се поддържа."));return;}
  const req=indexedDB.open(DB_NAME,VERSION_TAG);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:"id"});};
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error||new Error("Неуспешно отваряне на паметта."));
 });
}
function tx(mode,fn){
 return openDb().then(db=>new Promise((resolve,reject)=>{
  const t=db.transaction(STORE,mode);
  const store=t.objectStore(STORE);
  let result;
  try{result=fn(store);}catch(e){reject(e);return;}
  t.oncomplete=()=>{db.close();resolve(result&&result.result!==undefined?result.result:undefined);};
  t.onerror=()=>{db.close();reject(t.error);};
  t.onabort=()=>{db.close();reject(t.error||new Error("Записът е прекъснат."));};
 }));
}
const dbAll=()=>openDb().then(db=>new Promise((resolve,reject)=>{
 const r=db.transaction(STORE,"readonly").objectStore(STORE).getAll();
 r.onsuccess=()=>{db.close();resolve(r.result||[]);};
 r.onerror=()=>{db.close();reject(r.error);};
}));
const dbPut=card=>tx("readwrite",s=>s.put(card));
const dbDelete=id=>tx("readwrite",s=>s.delete(id));

async function loadCards(){
 try{
  state.cards=(await dbAll()).map(cleanCard);
  state.ready=true;
 }catch(e){
  state.ready=false;
  console.error("M-GARAGE WALLET:",e);
 }
 render();
}

/* ===== СТИЛОВЕ ===== */
const css=document.createElement("style");
css.textContent=`
.wl-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
.wl-count{font-size:10px;font-weight:900;padding:4px 9px;border-radius:999px;background:var(--surface-3);color:var(--muted)}
.wl-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}
.wl-tile{position:relative;min-height:104px;border:0;border-radius:18px;padding:12px;color:#fff;text-align:left;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;box-shadow:0 8px 18px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.22),inset 0 -3px 6px rgba(0,0,0,.18);transition:transform .15s ease}
.wl-tile:active{transform:scale(.97)}
.wl-tile:after{content:"";position:absolute;right:-30px;top:-34px;width:110px;height:110px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.24),transparent 70%);pointer-events:none}
.wl-ico{font-size:22px;line-height:1}
.wl-name{font-size:13.5px;font-weight:950;line-height:1.2;overflow-wrap:anywhere;text-shadow:0 1px 3px rgba(0,0,0,.35)}
.wl-meta{font-size:10px;font-weight:800;opacity:.9;margin-top:3px}
.wl-star{position:absolute;top:8px;right:10px;font-size:13px;z-index:1}
.wl-edit{position:absolute;bottom:8px;right:8px;width:28px;height:28px;border-radius:9px;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.22);color:#fff;font-size:13px;z-index:2;display:grid;place-items:center}
.wl-swatches{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}
.wl-sw{width:30px;height:30px;border-radius:50%;border:2px solid transparent;box-shadow:0 2px 6px rgba(0,0,0,.3)}
.wl-sw.on{border-color:var(--text)}
.wl-prev{margin-top:10px;background:#fff;border-radius:14px;padding:10px;min-height:70px;display:flex;align-items:center;justify-content:center;border:1px solid var(--border)}
.wl-prev svg,.wl-prev img{max-width:100%;max-height:170px;display:block}
.wl-prev .wl-err{color:#c93636;font-size:11.5px;font-weight:800;text-align:center;line-height:1.5}
.wl-viewer{position:fixed;inset:0;z-index:90;background:#fff;color:#132030;display:flex;flex-direction:column;align-items:center;padding:calc(14px + env(safe-area-inset-top)) 16px calc(18px + env(safe-area-inset-bottom));overflow:auto}
.wl-viewer.hidden{display:none}
.wl-vtop{width:100%;max-width:560px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.wl-vname{font-size:20px;font-weight:950;line-height:1.2}
.wl-vsub{font-size:12px;font-weight:800;color:#63758a;margin-top:3px}
.wl-vclose{width:42px;height:42px;border-radius:13px;border:1px solid #dce4ee;background:#f4f7fb;color:#132030;font-size:18px;flex:0 0 42px}
.wl-vcode{flex:1;width:100%;max-width:560px;display:flex;align-items:center;justify-content:center;padding:14px 0}
.wl-vcode svg{width:min(92vw,520px);height:auto;max-height:62vh}
.wl-vcode.qr svg{width:min(92vw,62vh,560px)}
.wl-vcode img{max-width:100%;max-height:68vh;display:block}
.wl-vnum{font:800 20px ui-monospace,Menlo,monospace;letter-spacing:1px;text-align:center;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.wl-vhint{margin-top:8px;font-size:11px;color:#63758a;text-align:center;line-height:1.5}
.wl-vbtn{margin-top:12px;padding:11px 18px;border-radius:13px;border:1px solid #dce4ee;background:#f4f7fb;color:#132030;font-weight:850}
`;
document.head.appendChild(css);

/* ===== ЕКРАН ===== */
function buildScreen(){
 if($("screen-wallet"))return;
 const host=$("mainContent")||document.querySelector("main");
 if(!host)return;
 const sec=document.createElement("section");
 sec.className="screen";sec.id="screen-wallet";
 sec.innerHTML=`
  <div class="app-return-row"><button class="app-return-btn" id="walletBack" type="button">← Към APP</button></div>
  <div class="panel" style="margin-top:6px">
   <div class="wl-head">
    <div>
     <div class="section-title" style="margin-bottom:2px">ПОРТФЕЙЛ · КАРТИ</div>
     <div class="muted">Карти за отстъпки и клубни карти на едно място</div>
    </div>
    <span class="wl-count" id="walletCount">0</span>
   </div>
   <div class="btn-row"><button class="btn" id="walletAdd" type="button">＋ Нова карта</button></div>
   <input class="search-input" id="walletSearch" type="search" placeholder="Търси карта..." style="margin-top:12px">
   <div class="chip-filter-row" id="walletCats" style="margin-top:8px"></div>
   <div id="walletMsg" class="form-msg"></div>
   <div class="wl-grid" id="walletGrid"></div>
  </div>
  <details class="drop-panel">
   <summary><div class="panel-lead"><span class="panel-icon">💾</span><div><div>РЕЗЕРВНО КОПИЕ НА ПОРТФЕЙЛА</div><div class="drop-sub">Картите са само на това устройство · експорт и импорт на файл</div></div></div><span class="chev">▾</span></summary>
   <div class="backup-info">Картите не се синхронизират с Cloud профила. Ако изчистиш данните на браузъра или смениш телефона, ще ги загубиш, затова пази файл с копие.</div>
   <div class="btn-row">
    <button class="btn secondary" id="walletExport" type="button">Експорт</button>
    <button class="btn secondary" id="walletImport" type="button">Импорт</button>
    <input id="walletImportFile" type="file" accept=".json,application/json" hidden>
   </div>
   <div id="walletBackupMsg" class="form-msg"></div>
  </details>`;
 host.appendChild(sec);

 const apps=$("screen-apps");
 if(apps&&!$("openWalletApp")){
  const b=document.createElement("button");
  b.className="app-launch-card";b.id="openWalletApp";b.type="button";
  b.innerHTML='<span class="app-launch-icon">💳</span><span class="app-launch-copy"><span class="app-launch-name">ПОРТФЕЙЛ</span><span class="app-launch-desc">Карти за отстъпки и клубни карти: QR и баркодове за каса, без излишни приложения.</span></span><span class="app-launch-arrow">›</span>';
  apps.appendChild(b);
 }

 /* форма */
 const sheet=document.createElement("div");
 sheet.className="sheet-backdrop hidden";sheet.id="walletSheet";sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");
 sheet.innerHTML=`
  <div class="sheet">
   <div class="sheet-head"><div class="sheet-title" id="walletSheetTitle">Нова карта</div><button class="sheet-close" id="walletSheetClose" type="button" aria-label="Затвори">✕</button></div>
   <div class="form-grid">
    <div class="field full"><label>ИМЕ НА КАРТАТА</label><input id="wName" maxlength="40" placeholder="Lidl Plus / OMV MyStation"></div>
    <div class="field"><label>КАТЕГОРИЯ</label><select id="wCat"></select></div>
    <div class="field"><label>ВИД КОД</label><select id="wType"></select></div>
    <div class="field full" id="wNumberField"><label id="wNumberLabel">НОМЕР</label><input id="wNumber" maxlength="300" autocomplete="off" inputmode="text"></div>
    <div class="field full hidden" id="wImageField"><label>СНИМКА НА КОДА</label><input id="wImage" type="file" accept="image/*"></div>
    <div class="field full"><div class="wl-prev" id="wPrev"></div></div>
    <div class="field full"><label>ЦВЯТ</label><div class="wl-swatches" id="wSwatches"></div></div>
    <div class="field"><label>ТОЧКИ / ОТСТЪПКА</label><input id="wPoints" maxlength="40" placeholder="по желание"></div>
    <div class="field"><label>ЗАКАЧИ НАЙ-ГОРЕ</label><select id="wPinned"><option value="0">Не</option><option value="1">Да</option></select></div>
    <div class="field full"><label>БЕЛЕЖКА</label><textarea id="wNotes" maxlength="500"></textarea></div>
   </div>
   <div class="btn-row"><button class="btn" id="wSave" type="button">Запази картата</button></div>
   <div class="btn-row"><button class="btn danger hidden" id="wDelete" type="button">Изтрий картата</button></div>
   <div id="wMsg" class="form-msg"></div>
  </div>`;
 document.body.appendChild(sheet);

 /* цял екран */
 const v=document.createElement("div");
 v.className="wl-viewer hidden";v.id="walletViewer";
 v.innerHTML=`
  <div class="wl-vtop"><div><div class="wl-vname" id="wvName"></div><div class="wl-vsub" id="wvSub"></div></div><button class="wl-vclose" id="wvClose" type="button" aria-label="Затвори">✕</button></div>
  <div class="wl-vcode" id="wvCode"></div>
  <div class="wl-vnum" id="wvNum"></div>
  <button class="wl-vbtn" id="wvCopy" type="button">Копирай номера</button>
  <div class="wl-vhint">Увеличи яркостта на екрана и приближи телефона до скенера. Екранът остава включен, докато картата е отворена.</div>`;
 document.body.appendChild(v);

 const catSel=$("wCat");CATS.forEach(c=>{const o=document.createElement("option");o.value=c.id;o.textContent=c.icon+" "+c.label;catSel.append(o);});
 const typeSel=$("wType");
 Object.keys(Codes.TYPES).forEach(k=>{const o=document.createElement("option");o.value=k;o.textContent=Codes.TYPES[k].label;typeSel.append(o);});
 const oi=document.createElement("option");oi.value="image";oi.textContent="Снимка на кода (за други видове)";typeSel.append(oi);
 const sw=$("wSwatches");
 COLORS.forEach(c=>{const b=document.createElement("button");b.type="button";b.className="wl-sw";b.style.background=c;b.dataset.c=c;b.setAttribute("aria-label","Цвят "+c);sw.append(b);});

 wire();
}

function setMsg(id,t){const e=$(id);if(e)e.textContent=t||"";}

function visibleCards(){
 const q=state.q.trim().toLowerCase();
 return state.cards
  .filter(c=>(state.cat==="all"||c.category===state.cat)&&(!q||(c.name+" "+c.notes+" "+c.number).toLowerCase().includes(q)))
  .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||a.name.localeCompare(b.name,"bg"));
}

function render(){
 const grid=$("walletGrid");if(!grid)return;
 $("walletCount").textContent=String(state.cards.length);
 const chips=$("walletCats");chips.replaceChildren();
 [{id:"all",label:"Всички"}].concat(CATS).forEach(c=>{
  const b=document.createElement("button");b.type="button";b.className="filter-chip"+(state.cat===c.id?" active":"");b.textContent=c.label;
  b.addEventListener("click",()=>{state.cat=c.id;render();});chips.append(b);
 });
 setMsg("walletMsg",state.ready?"":"Паметта на браузъра за портфейла не е достъпна. Картите няма да се запазват.");
 grid.replaceChildren();
 const list=visibleCards();
 if(!list.length){
  const e=document.createElement("div");e.className="empty";e.style.gridColumn="1/-1";
  e.textContent=state.cards.length?"Няма карти, отговарящи на търсенето.":"Все още няма карти. Натисни „Нова карта“.";
  grid.append(e);return;
 }
 list.forEach(c=>{
  const cat=CATS.find(x=>x.id===c.category)||CATS[3];
  const t=document.createElement("button");t.type="button";t.className="wl-tile";
  t.style.background="linear-gradient(145deg,color-mix(in srgb,"+c.color+" 78%,#000),"+c.color+")";
  const top=document.createElement("div");
  const ico=document.createElement("div");ico.className="wl-ico";ico.textContent=cat.icon;top.append(ico);
  const bottom=document.createElement("div");
  const nm=document.createElement("div");nm.className="wl-name";nm.textContent=c.name||"Карта";
  const mt=document.createElement("div");mt.className="wl-meta";mt.textContent=cat.label+" · "+typeLabel(c.type);
  bottom.append(nm,mt);
  t.append(top,bottom);
  if(c.pinned){const s=document.createElement("span");s.className="wl-star";s.textContent="★";t.append(s);}
  t.addEventListener("click",()=>openViewer(c.id));
  const ed=document.createElement("span");ed.className="wl-edit";ed.textContent="✎";ed.setAttribute("role","button");ed.setAttribute("aria-label","Редакция на "+(c.name||"карта"));
  ed.addEventListener("click",e=>{e.stopPropagation();openForm(c.id);});
  t.append(ed);
  grid.append(t);
 });
}

/* ===== ФОРМА ===== */
function colorPick(c){
 state.color=c;
 document.querySelectorAll("#wSwatches .wl-sw").forEach(b=>b.classList.toggle("on",b.dataset.c===c));
}
function typeChanged(){
 const t=$("wType").value;
 const isImg=t==="image";
 $("wImageField").classList.toggle("hidden",!isImg);
 $("wNumberField").classList.remove("hidden");
 $("wNumberLabel").textContent=isImg?"НОМЕР (ПО ЖЕЛАНИЕ)":"НОМЕР / СЪДЪРЖАНИЕ · "+(Codes.TYPES[t]?Codes.TYPES[t].hint:"");
 const num=$("wNumber");
 num.inputMode=(t==="ean13"||t==="ean8"||t==="upca"||t==="itf")?"numeric":"text";
 updatePreview();
}
function updatePreview(){
 const box=$("wPrev");box.replaceChildren();
 const t=$("wType").value,num=$("wNumber").value.trim();
 if(t==="image"){
  if(state.image){const im=document.createElement("img");im.src=state.image;im.alt="Снимка на кода";box.append(im);}
  else{const e=document.createElement("div");e.className="wl-err";e.style.color="#63758a";e.textContent="Избери снимка на кода.";box.append(e);}
  return;
 }
 if(!num){const e=document.createElement("div");e.className="wl-err";e.style.color="#63758a";e.textContent="Въведи номер, за да се покаже кодът.";box.append(e);return;}
 try{
  if(t==="qr"&&num.length>300)throw new Error("Твърде дълъг текст за QR.");
  box.innerHTML=Codes.toSvg(Codes.TYPES[t].make(num));
 }catch(err){
  const e=document.createElement("div");e.className="wl-err";e.textContent=err.message||"Невалиден номер.";box.append(e);
 }
}
function openForm(id){
 const card=id?state.cards.find(c=>c.id===id):null;
 state.editingId=card?card.id:null;
 $("walletSheetTitle").textContent=card?"✎ Редакция на карта":"Нова карта";
 $("wName").value=card?card.name:"";
 $("wCat").value=card?card.category:"shop";
 $("wType").value=card?card.type:"qr";
 $("wNumber").value=card?card.number:"";
 $("wPoints").value=card?card.points:"";
 $("wNotes").value=card?card.notes:"";
 $("wPinned").value=card&&card.pinned?"1":"0";
 $("wImage").value="";
 state.image=card?card.image:"";
 colorPick(card?card.color:COLORS[0]);
 $("wDelete").classList.toggle("hidden",!card);
 setMsg("wMsg","");
 typeChanged();
 $("walletSheet").classList.remove("hidden");
}
function closeForm(){$("walletSheet").classList.add("hidden");state.editingId=null;}

function compressImage(file){
 return new Promise((resolve,reject)=>{
  if(!file||!file.type||!file.type.startsWith("image/")){reject(new Error("Избери файл със снимка."));return;}
  const rd=new FileReader();
  rd.onerror=()=>reject(new Error("Неуспешно четене на снимката."));
  rd.onload=()=>{
   const im=new Image();
   im.onerror=()=>reject(new Error("Снимката не може да бъде обработена."));
   im.onload=()=>{
    const max=1200;
    let w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;
    const r=Math.min(1,max/w,max/h);w=Math.max(1,Math.round(w*r));h=Math.max(1,Math.round(h*r));
    const cv=document.createElement("canvas");cv.width=w;cv.height=h;
    const cx=cv.getContext("2d");if(!cx){reject(new Error("Няма графичен контекст."));return;}
    cx.fillStyle="#fff";cx.fillRect(0,0,w,h);cx.drawImage(im,0,0,w,h);
    let q=0.9,out=cv.toDataURL("image/jpeg",q);
    while(out.length>1400000&&q>0.5){q-=0.1;out=cv.toDataURL("image/jpeg",q);}
    resolve(out);
   };
   im.src=String(rd.result||"");
  };
  rd.readAsDataURL(file);
 });
}

async function saveForm(){
 const name=str($("wName").value,40);
 const type=$("wType").value;
 const number=str($("wNumber").value,300);
 if(!name){setMsg("wMsg","Въведи име на картата.");return;}
 if(type==="image"){
  if(!state.image){setMsg("wMsg","Избери снимка на кода.");return;}
 }else{
  if(!number){setMsg("wMsg","Въведи номер.");return;}
  try{Codes.TYPES[type].make(number);}catch(e){setMsg("wMsg",e.message||"Невалиден номер.");return;}
 }
 const old=state.editingId?state.cards.find(c=>c.id===state.editingId):null;
 const card=cleanCard({
  id:old?old.id:uid(),name,category:$("wCat").value,type,number,
  image:type==="image"?state.image:"",
  color:state.color,points:$("wPoints").value,notes:$("wNotes").value,
  pinned:$("wPinned").value==="1",createdAt:old?old.createdAt:new Date().toISOString()
 });
 try{
  await dbPut(card);
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
 }catch(e){
  console.error("M-GARAGE WALLET:",e);
  setMsg("wMsg","Картата не можа да бъде запазена: "+(e&&e.message?e.message:e));return;
 }
 const i=state.cards.findIndex(c=>c.id===card.id);
 if(i>=0)state.cards[i]=card;else state.cards.push(card);
 closeForm();render();toast("Картата е запазена","good");
}
async function deleteCard(){
 const c=state.cards.find(x=>x.id===state.editingId);
 if(!c)return;
 if(!confirm("Да изтрия ли „"+(c.name||"картата")+"“?\n\nКартите са само на това устройство и няма как да се възстановят, освен от файл с копие."))return;
 try{await dbDelete(c.id);}catch(e){setMsg("wMsg","Картата не можа да бъде изтрита.");return;}
 state.cards=state.cards.filter(x=>x.id!==c.id);
 closeForm();render();toast("Картата е изтрита");
}

/* ===== ЦЯЛ ЕКРАН ===== */
async function wakeOn(){
 try{if(navigator.wakeLock&&!state.wake)state.wake=await navigator.wakeLock.request("screen");if(state.wake)state.wake.addEventListener("release",()=>{state.wake=null;});}catch{}
}
function wakeOff(){try{if(state.wake)state.wake.release();}catch{}state.wake=null;}
function openViewer(id){
 const c=state.cards.find(x=>x.id===id);if(!c)return;
 const cat=CATS.find(x=>x.id===c.category)||CATS[3];
 $("wvName").textContent=c.name||"Карта";
 $("wvSub").textContent=[cat.label,c.points?("Точки/отстъпка: "+c.points):"",c.notes].filter(Boolean).join(" · ");
 $("wvNum").textContent=c.number||"";
 $("wvCopy").classList.toggle("hidden",!c.number);
 const box=$("wvCode");box.replaceChildren();box.className="wl-vcode"+(c.type==="qr"?" qr":"");
 if(c.type==="image"){
  if(c.image){const im=document.createElement("img");im.src=c.image;im.alt="Код на "+(c.name||"картата");box.append(im);}
 }else{
  try{box.innerHTML=Codes.toSvg(Codes.TYPES[c.type].make(c.number));}
  catch(e){const d=document.createElement("div");d.className="wl-err";d.textContent="Кодът не може да бъде показан: "+(e.message||"невалиден номер");box.append(d);}
 }
 $("walletViewer").classList.remove("hidden");
 wakeOn();
}
function closeViewer(){$("walletViewer").classList.add("hidden");wakeOff();}

/* ===== КОПИЕ ===== */
function exportWallet(){
 try{
  const data={app:"M-GARAGE PRO WALLET",version:1,exportedAt:new Date().toISOString(),cards:state.cards};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="M-GARAGE-PRO-wallet-"+new Date().toISOString().slice(0,10)+".json";
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  setMsg("walletBackupMsg","Файлът е създаден: "+state.cards.length+" карти.");toast("Копието е експортирано","good");
 }catch(e){setMsg("walletBackupMsg","Грешка при експорт: "+e.message);}
}
async function importWallet(file){
 if(!file)return;
 try{
  const p=JSON.parse(await file.text());
  if(!p||p.app!=="M-GARAGE PRO WALLET"||!Array.isArray(p.cards))throw new Error("Невалиден файл за портфейла.");
  const incoming=p.cards.map(cleanCard).filter(c=>c.name);
  if(!incoming.length)throw new Error("Във файла няма валидни карти.");
  const replace=incoming.filter(c=>state.cards.some(x=>x.id===c.id)).length;
  if(!confirm("Ще се добавят "+(incoming.length-replace)+" нови карти."+(replace?"\n"+replace+" съществуващи карти с еднакъв идентификатор ще бъдат заменени.":"")+"\n\nДругите карти на устройството не се пипат. Продължаваме ли?"))return;
  for(const c of incoming){
   await dbPut(c);
   const i=state.cards.findIndex(x=>x.id===c.id);
   if(i>=0)state.cards[i]=c;else state.cards.push(c);
  }
  render();setMsg("walletBackupMsg","Импортирани: "+incoming.length+" карти.");toast("Портфейлът е импортиран","good");
 }catch(e){setMsg("walletBackupMsg","Грешка: "+(e&&e.message?e.message:e));toast("Грешка при импорт","danger");}
}

/* ===== СЪБИТИЯ ===== */
function wire(){
 const go=name=>{if(typeof window.showScreen==="function")window.showScreen(name);};
 $("openWalletApp")?.addEventListener("click",()=>go("wallet"));
 $("walletBack")?.addEventListener("click",()=>go("apps"));
 $("walletAdd").addEventListener("click",()=>openForm(null));
 $("walletSearch").addEventListener("input",e=>{state.q=e.target.value||"";render();});
 $("walletSheetClose").addEventListener("click",closeForm);
 $("walletSheet").addEventListener("click",e=>{if(e.target===$("walletSheet"))closeForm();});
 $("wType").addEventListener("change",typeChanged);
 $("wNumber").addEventListener("input",updatePreview);
 $("wSwatches").addEventListener("click",e=>{const b=e.target.closest("[data-c]");if(b)colorPick(b.dataset.c);});
 $("wImage").addEventListener("change",async e=>{
  const f=e.target.files&&e.target.files[0];if(!f)return;
  try{state.image=await compressImage(f);setMsg("wMsg","");}
  catch(err){state.image="";setMsg("wMsg",err.message);}
  updatePreview();
 });
 $("wSave").addEventListener("click",saveForm);
 $("wDelete").addEventListener("click",deleteCard);
 $("wvClose").addEventListener("click",closeViewer);
 $("wvCopy").addEventListener("click",async()=>{
  const t=$("wvNum").textContent;
  try{await navigator.clipboard.writeText(t);toast("Номерът е копиран","good");}catch{toast("Неуспешно копиране","warn");}
 });
 $("walletExport").addEventListener("click",exportWallet);
 $("walletImport").addEventListener("click",()=>$("walletImportFile").click());
 $("walletImportFile").addEventListener("change",e=>{importWallet(e.target.files[0]);e.target.value="";});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("walletViewer").classList.contains("hidden"))closeViewer();else if(!$("walletSheet").classList.contains("hidden"))closeForm();}});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!$("walletViewer").classList.contains("hidden"))wakeOn();});
}

buildScreen();
loadCards();
})();
