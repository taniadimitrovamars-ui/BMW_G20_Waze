
"use strict";

window.wurthFocus=function(groups,avgGp){
 const KEY="wurth_focus_v1",MAX=10;
 const el=(tag,cls,text)=>{
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(text!==undefined)n.textContent=text;
  if(tag==="button"){
   n.style.setProperty("background-color","#2563eb","important");
   n.style.setProperty("color","#ffffff","important");
   n.style.setProperty("border-color","#1d4ed8","important");
   n.style.setProperty("border-radius","9px","important");
   n.style.setProperty("font-weight","700","important");
   n.style.setProperty("box-shadow","0 2px 5px rgba(37,99,235,.22)","important");
   n.style.setProperty("cursor","pointer","important");
  }
  return n;
 };
 const money=v=>v.toLocaleString("bg-BG",{maximumFractionDigits:0})+" €";
 const signed=v=>(v>0?"+":"")+money(v);
 const gpPct=g=>g.to?g.gp/g.to:0;
 const signals=g=>[
  g.diff<0?"спад "+money(g.diff):"",
  g.cust<0?g.cust+" клиента":"",
  g.to>0&&gpPct(g)<avgGp*0.8?"нисък GP%":""
 ].filter(Boolean);
 const facts=g=>money(g.to)+" · "+signed(g.diff)+" · GP "+(gpPct(g)*100).toFixed(1)+"% · клиенти "+(g.cust>0?"+":"")+g.cust;

  let list=[];
 let listStorageBlocked=false;
 let base=null;
 let baseStorageBlocked=false;

 const validFocusList=value=>
  Array.isArray(value)&&
  value.every(item=>
   item&&typeof item==="object"&&!Array.isArray(item)&&
   typeof item.name==="string"&&item.name.trim()&&
   (item.pct===undefined||typeof item.pct==="string"||typeof item.pct==="number")
  )&&new Set(value.map(item=>item.name)).size===value.length;

 try{
  const raw=localStorage.getItem(KEY);
  if(raw!==null){
   const saved=JSON.parse(raw);
   if(validFocusList(saved))list=saved;
   else listStorageBlocked=true;
  }
 }catch{
  listStorageBlocked=true;
 }

 const save=nextList=>{
  if(listStorageBlocked){
   alert("Записът на фокус групите е блокиран, за да се запазят непроверените локални данни.");
   return false;
  }
  try{
   localStorage.setItem(KEY,JSON.stringify(nextList));
   list=nextList;
   return true;
  }catch{
   alert("Фокус групите не можаха да се запазят. Предишните данни са запазени.");
   return false;
  }
 };

 const BASE="wurth_base_v1";
 try{
  const raw=localStorage.getItem(BASE);
  if(raw!==null){
   const saved=JSON.parse(raw);
   if(saved&&typeof saved==="object"&&!Array.isArray(saved)&&
      saved.to&&typeof saved.to==="object"&&!Array.isArray(saved.to)&&
      Object.keys(saved.to).length>0&&
      Object.values(saved.to).every(value=>typeof value==="number"&&Number.isFinite(value))){
    base=saved;
   }else{
    baseStorageBlocked=true;
   }
  }
 }catch{
  baseStorageBlocked=true;
 }

 const saveBase=candidate=>{
  if(baseStorageBlocked){
   alert("Записът на базата е блокиран, за да се запазят непроверените локални данни.");
   return false;
  }
  try{
   localStorage.setItem(BASE,JSON.stringify(candidate));
   base=candidate;
   return true;
  }catch{
   alert("Базата не можа да се запази. Предишната база е запазена.");
   return false;
  }
 };

 const baseTo=g=>base&&Number.isFinite(base.to[g.name])?base.to[g.name]:g.to;

 const box=el("div");
 const button=(text,action)=>{
  const b=el("button","btn secondary small",text);
  b.type="button";
  b.addEventListener("click",action);
  return b;
 };
 const card=(title,sub)=>{
  const c=el("div","wurth-metric-row");
  c.style.display="block";
  const s=el("div","wurth-kpi-label",sub);
  s.style.margin="4px 0 6px";
  c.append(el("div","wurth-metric-name",title),s);
  return c;
 };
  const add=name=>{
  if(listStorageBlocked){
   alert("Добавянето е блокирано, защото запазеният списък с фокус групи трябва първо да бъде проверен.");
   return;
  }
  if(!name||list.some(f=>f.name===name))return;
  if(list.length>=MAX){alert("Вече има "+MAX+" фокус групи. Премахни някоя.");return;}
  if(save([...list,{name,pct:""}]))draw();
 };
 const target=(g,pct)=>{
  const n=Number(String(pct).replace(",","."));
  return String(pct).trim()&&Number.isFinite(n)?baseTo(g)*(1+n/100):null;
 };
 const goalText=(g,pct)=>{
  const t=target(g,pct);
  if(t===null)return "Въведи % ръст, за да видиш целта";
  if(!base)return "Цел: "+money(t)+" · ръст "+money(t-g.to);
  return "Цел: "+money(t)+" · изпълнение "+(t>0?Math.round(g.to/t*100)+"%":"—")+" · остават "+money(Math.max(0,t-g.to));
 };

  const draw=()=>{
  box.replaceChildren(el("div","wurth-subheading","Фокус групи 2027 · "+list.length+"/"+MAX));

  if(listStorageBlocked||baseStorageBlocked){
   const warning=el("div","wurth-kpi-label","ЗАЩИТЕН РЕЖИМ: открити са невалидни или недостъпни запазени данни. Оригиналните стойности не се променят. Записът на засегнатата секция е блокиран до отделна проверка и възстановяване.");
   warning.style.cssText="margin:0 0 10px;padding:10px;border:1px solid #d97706;border-radius:9px;background:rgba(217,119,6,.10);color:var(--text);white-space:normal;line-height:1.5";
   box.append(warning);
  }

  const info=el("div","wurth-kpi-label",base?"База за целите: отчетът, запазен на "+base.date:"Няма запазена база. Целите се смятат от заредения отчет.");
  info.style.margin="0 0 6px";
    const keep=button(
   baseStorageBlocked
    ?"Базата е защитена · записът е блокиран"
    :(base?"Смени базата с този отчет":"Запази този отчет като база"),
   ()=>{
    if(baseStorageBlocked)return;
    if(base&&!confirm("Да заменя ли запазената база? Целите ще се преизчислят."))return;
    const candidate={date:new Date().toLocaleDateString("bg-BG"),to:Object.fromEntries(groups.map(g=>[g.name,g.to]))};
    if(saveBase(candidate))draw();
   }
  );
  keep.disabled=baseStorageBlocked;
  keep.style.marginBottom="8px";
  box.append(info,keep);

    const select=el("select");
  select.disabled=listStorageBlocked;
  select.append(el("option","","＋ Добави група..."));
  groups.map(g=>g.name).sort((a,b)=>a.localeCompare(b,"bg")).forEach(name=>{
   const o=el("option","",name);o.value=name;select.append(o);
  });
  select.addEventListener("change",()=>add(select.value));

  const search=el("input");
  search.type="search";
  search.placeholder="🔍 Търси група...";
  search.disabled=listStorageBlocked;
  search.style.marginBottom="8px";
  const found=el("div","wurth-metric-list");
  found.style.marginBottom="8px";
  search.addEventListener("input",()=>{
   const q=search.value.trim().toLowerCase();
   if(!q){found.replaceChildren();return;}
   const hits=groups.filter(g=>g.name.toLowerCase().includes(q)&&!list.some(f=>f.name===g.name))
    .sort((a,b)=>b.to-a.to).slice(0,8);
   found.replaceChildren(...(hits.length?hits.map(g=>button("＋ "+g.name+" · "+money(g.to),()=>add(g.name))):[el("div","wurth-empty","Няма намерени групи.")]));
  });
  box.append(search,found,select);

  const focus=el("div","wurth-metric-list");
  focus.style.marginTop="8px";
  list.forEach((f,i)=>{
   const g=groups.find(x=>x.name===f.name);
   const c=card(f.name,g?facts(g):"Няма я в този отчет");
   if(g){
    const input=el("input");
    input.type="text";input.inputMode="decimal";
    input.placeholder="Ръст %";input.value=f.pct;
    const goal=el("div","wurth-kpi-value",goalText(g,f.pct));
        input.disabled=listStorageBlocked;
    input.addEventListener("input",()=>{
     const previous=f.pct;
     const nextPct=input.value;
     const nextList=list.map(item=>item.name===f.name?{...item,pct:nextPct}:item);
     if(!save(nextList)){
      input.value=previous;
      return;
     }
     f.pct=nextPct;
     goal.textContent=goalText(g,nextPct);
    });
    c.append(input,goal);
   }
      const remove=button("Премахни",()=>{
    const nextList=list.filter((_,index)=>index!==i);
    if(save(nextList))draw();
   });
   remove.disabled=listStorageBlocked;
   c.append(remove);
   focus.append(c);
  });
  box.append(focus);

  if(list.length){
   const copy=button("Копирай фокус списъка",async()=>{
    const text=["Фокус групи 2027"].concat(list.map((f,i)=>{
     const g=groups.find(x=>x.name===f.name);
     return (i+1)+". "+f.name+(g?" | "+facts(g)+(target(g,f.pct)===null?"":" | "+goalText(g,f.pct)):"");
    })).join("\n");
    try{await navigator.clipboard.writeText(text);copy.textContent="✓ Копирано";}
    catch{copy.textContent="Неуспешно копиране";}
   });
   copy.style.marginTop="8px";
   box.append(copy);
  }

  const priority=groups.filter(g=>(g.diff<0||g.cust<=-10)&&!list.some(f=>f.name===g.name))
   .sort((a,b)=>b.to-a.to).slice(0,8);
  if(priority.length){
   box.append(el("div","wurth-subheading","Приоритети · спад или −10 и повече клиенти"));
   const wrap=el("div","wurth-metric-list");
   priority.forEach(g=>{
    const c=card(g.name,money(g.to)+" · "+signals(g).join(" · "));
    c.append(button("＋ Фокус",()=>add(g.name)));
    wrap.append(c);
   });
   box.append(wrap);
  }
 };
 draw();
 return box;
};

window.wurthDashboard=function(container,headers,rows){
 const col=name=>headers.findIndex(h=>String(h).trim().toLowerCase()===name.toLowerCase());
    const c={
  code:col("ProductFamilyCode"),
  name:col("ProductFamily"),
  to:col("TO YTD"),
  py:col("TO YTD PY"),
  gp:col("GP(PFEP) YTD"),
  gpPY:col("GP(PFEP) YTD PY"),
  margin:col("GP(PFEP)% YTD"),
  marginPY:col("GP(PFEP)% YTD PY"),
  qty:col("QTY YTD"),
  qtyPY:col("QTY YTD PY"),
  arts:col("Diff Arts YTD"),
  artsPY:col("Diff Atrs YTD PY"),
  cust:col("Dev Cust"),
  custYTD:col("Diff Cust YTD"),
  custPY:col("Diff Cust YTD PY"),
  picks:col("Picks YTD"),
  picksPY:col("Picks YTD PY")
 };
 if(col("CustomerId")>=0&&col("SR_CustBelongTo_Code")>=0){window.wurthReps?.(container,headers,rows);return;}
 if(c.name<0||c.to<0||c.py<0||c.gp<0)return;

  const num=v=>{
  if(typeof v==="number")return Number.isFinite(v)?v:0;
  const raw=String(v??"").trim();
  let s=raw.replace(/[\s\u00a0€%]/g,"");
  if(s.includes(",")&&s.includes(".")){
   s=s.lastIndexOf(",")>s.lastIndexOf(".")?s.replace(/\./g,"").replace(",","."):s.replace(/,/g,"");
  }else if(s.indexOf(",")!==s.lastIndexOf(",")){
   s=s.replace(/,/g,"");
  }else if(s.indexOf(".")!==s.lastIndexOf(".")){
   s=s.replace(/\./g,"");
  }else{
   s=s.replace(",",".");
  }
  const n=Number(s);
  if(!Number.isFinite(n))return 0;
  return raw.endsWith("%")?n/100:n;
 };
  const el=(tag,cls,text)=>{
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(text!==undefined)n.textContent=text;
  if(tag==="button"){
   n.style.setProperty("background-color","#2563eb","important");
   n.style.setProperty("color","#ffffff","important");
   n.style.setProperty("border-color","#1d4ed8","important");
   n.style.setProperty("border-radius","9px","important");
   n.style.setProperty("font-weight","700","important");
   n.style.setProperty("box-shadow","0 2px 5px rgba(37,99,235,.22)","important");
   n.style.setProperty("cursor","pointer","important");
  }
  return n;
 };
 const money=v=>v.toLocaleString("bg-BG",{maximumFractionDigits:0})+" €";
 const signed=(v,f)=>(v>0?"+":"")+f(v);
 const pct=v=>v===null?"—":(v*100).toLocaleString("bg-BG",{maximumFractionDigits:1})+"%";

 const sum=i=>rows.reduce((a,r)=>a+num(r[i]),0);
 const to=sum(c.to),py=sum(c.py),gp=sum(c.gp);

 const groups=rows.map(r=>({
  name:String(r[c.name]??"").trim(),
  to:num(r[c.to]),
  diff:num(r[c.to])-num(r[c.py]),
  gp:num(r[c.gp]),
  cust:c.cust<0?0:num(r[c.cust])
 })).filter(g=>g.name&&g.name!=="-"&&g.name.toLowerCase()!=="noproductfamily");

 const box=el("div");

  const gpPYIndex=col("GP(PFEP) YTD PY");
 const gpPY=gpPYIndex>=0?sum(gpPYIndex):0;
 const qtyIndex=col("QTY YTD"),qtyPYIndex=col("QTY YTD PY");
 const qty=qtyIndex>=0?sum(qtyIndex):0;
 const qtyPY=qtyPYIndex>=0?sum(qtyPYIndex):0;
 const growth=(current,previous)=>previous!==0?current/previous-1:null;
 const margin=to!==0?gp/to:null;
 const marginPY=py!==0&&gpPYIndex>=0?gpPY/py:null;
 const marginChange=margin!==null&&marginPY!==null?(margin-marginPY)*100:null;

 const kpis=el("div","wurth-answer-facts");
 kpis.style.margin="13px 0";

 const metrics=[
    ["ОБОРОТ · YTD",money(to),"PY: "+money(py),"Δ "+signed(to-py,money)+" · "+pct(growth(to,py)),to-py],
  ["БРУТНА ПЕЧАЛБА · YTD",money(gp),"PY: "+money(gpPY),"Δ "+signed(gp-gpPY,money)+" · "+pct(growth(gp,gpPY)),gp-gpPY],
  ["ПРЕТЕГЛЕН GP% · YTD",pct(margin),"PY: "+pct(marginPY),"Δ "+(marginChange===null?"—":(marginChange>0?"+":"")+marginChange.toLocaleString("bg-BG",{maximumFractionDigits:1})+" п.п."),marginChange],
  ["КОЛИЧЕСТВО · YTD",qty.toLocaleString("bg-BG",{maximumFractionDigits:0}),"PY: "+qtyPY.toLocaleString("bg-BG",{maximumFractionDigits:0}),"Δ "+(qty-qtyPY>0?"+":"")+(qty-qtyPY).toLocaleString("bg-BG",{maximumFractionDigits:0})+" · "+pct(growth(qty,qtyPY)),qty-qtyPY]
 ];

 metrics.forEach(([label,value,detail,change,delta])=>{
  const card=el("div","wurth-kpi");
  const strong=el("strong","wurth-kpi-value",value);
  strong.style.fontSize="17px";

  const detailNode=el("span","wurth-kpi-label",detail);
  detailNode.style.display="block";
  detailNode.style.marginTop="3px";

  const changeNode=el("span","wurth-kpi-label",change);
  changeNode.style.display="block";
  changeNode.style.marginTop="3px";
  changeNode.style.fontWeight="800";
  changeNode.style.color=delta===null?"var(--muted)":delta>=0?"var(--good)":"var(--danger)";

  card.append(el("span","wurth-kpi-label",label),strong,detailNode,changeNode);
  kpis.append(card);
 });

 box.append(kpis);

 const section=(title,items,value,text,color)=>{
  if(!items.length)return;
  box.append(el("div","wurth-subheading",title));
  const list=el("div","wurth-metric-list");
  const max=Math.max(...items.map(g=>Math.abs(value(g))))||1;
  items.forEach(g=>{
   const item=el("div","wurth-metric-row");
   item.style.display="block";
   const top=el("div");
   top.style.cssText="display:flex;justify-content:space-between;gap:10px";
   top.append(el("span","wurth-metric-name",g.name),el("strong","wurth-metric-value",text(g)));
   const track=el("div");
   track.style.cssText="height:5px;margin-top:6px;border-radius:9px;background:var(--surface-3)";
   const fill=el("div");
   fill.style.cssText="height:100%;border-radius:9px";
   fill.style.width=(Math.abs(value(g))/max*100)+"%";
   fill.style.background=color;
   track.append(fill);
   item.append(top,track);
   list.append(item);
  });
  box.append(list);
 };

 box.insertBefore(window.wurthFocus(groups,to?gp/to:0),kpis.nextSibling);

 const report=el("button","btn small","Копирай отчет за среща");
 report.type="button";
 report.style.cssText="width:100%;margin-bottom:10px";
 report.addEventListener("click",async()=>{
  let focus=[],base=null;
  try{base=JSON.parse(localStorage.getItem("wurth_base_v1")||"null");}catch{}
    try{
   const saved=JSON.parse(localStorage.getItem("wurth_focus_v1")||"[]");
   if(Array.isArray(saved)&&saved.every(item=>
    item&&typeof item==="object"&&!Array.isArray(item)&&
    typeof item.name==="string"&&item.name.trim()&&
    (item.pct===undefined||typeof item.pct==="string"||typeof item.pct==="number")
   ))focus=saved;
  }catch{}
  const top=(filter,sort,line)=>groups.filter(filter).sort(sort).slice(0,5).map(g=>"• "+g.name+": "+line(g));
  const lines=[
   "ОТЧЕТ ПО ПРОДУКТОВИ ГРУПИ · "+new Date().toLocaleDateString("bg-BG"),
   "Оборот YTD: "+money(to)+(py?" ("+signed(to/py-1,pct)+")":""),
   "GP YTD: "+money(gp)+" · GP% "+pct(to?gp/to:null),
   "","Най-голям ръст:",...top(g=>g.diff>0,(a,b)=>b.diff-a.diff,g=>signed(g.diff,money)),
   "","Най-голям спад:",...top(g=>g.diff<0,(a,b)=>a.diff-b.diff,g=>money(g.diff)),
   "","Спад на клиенти:",...top(g=>g.cust<0,(a,b)=>a.cust-b.cust,g=>g.cust+" клиента")
  ];
  if(focus.length){
   lines.push("","Фокус групи 2027:");
   focus.forEach(f=>{
    const g=groups.find(x=>x.name===f.name);
    if(!g)return;
    const n=Number(String(f.pct).replace(",",".")); 
    const goal=String(f.pct).trim()&&Number.isFinite(n)?" · цел "+money((base?.to?.[g.name]??g.to)*(1+n/100))+" ("+signed(n,String)+"%)":"";
    lines.push("• "+g.name+": "+money(g.to)+goal);
   });
  }
  try{await navigator.clipboard.writeText(lines.join("\n"));report.textContent="✓ Копирано";}
  catch{report.textContent="Неуспешно копиране";}
 });
 box.append(report);
  {
const read=(row,index)=>index>=0?num(row[index]):null;
 const groups=rows.map(r=>{
  const name=String(r[c.name]??"").trim();
  const to=read(r,c.to),py=read(r,c.py);
  const gp=read(r,c.gp),gpPY=read(r,c.gpPY);
    const qty=read(r,c.qty),qtyPY=read(r,c.qtyPY);
  const readPercent=(row,index)=>{
   if(index<0)return null;
   const raw=row[index];
   if(raw===null||raw===undefined||String(raw).trim()===""||String(raw).trim()==="-")return null;
   return num(raw);
  };
  const marginYTD=readPercent(r,c.margin);
  const marginPY=readPercent(r,c.marginPY);

  return {
   code:c.code>=0?String(r[c.code]??"").trim():"",
   name,to,toPY:py,
   diff:to!==null&&py!==null?to-py:null,
   growth:to!==null&&py!==null&&py!==0?to/py-1:null,
   gp,gpPY,
   margin:to!==null&&to!==0&&gp!==null?gp/to:null,
   marginYTD,
   marginPY,
   marginChange:marginYTD!==null&&marginPY!==null
    ?(marginYTD-marginPY)*100:null,
   qty,qtyPY,
   qtyDiff:qty!==null&&qtyPY!==null?qty-qtyPY:null,
   arts:read(r,c.arts),artsPY:read(r,c.artsPY),
   custDev:read(r,c.cust),
   custYTD:read(r,c.custYTD),
   custPY:read(r,c.custPY),
   picks:read(r,c.picks),
   picksPY:read(r,c.picksPY)
  };
 }).filter(g=>g.name&&g.name!=="-"&&g.name.toLowerCase()!=="noproductfamily");
 const specialRows=rows.filter(r=>{
  const name=String(r[c.name]??"").trim().toLowerCase();
  return !name||name==="-"||name==="noproductfamily";
 });

 const pick=(filter,sort,count)=>groups.filter(filter).sort(sort).slice(0,count);

 section("Топ 10 групи по оборот",pick(g=>g.to>0,(a,b)=>b.to-a.to,10),g=>g.to,g=>money(g.to),"var(--accent)");
 section("Най-голям спад в оборота",pick(g=>g.diff<0,(a,b)=>a.diff-b.diff,5),g=>g.diff,g=>money(g.diff),"var(--danger)");
 section("Най-голям ръст в оборота",pick(g=>g.diff>0,(a,b)=>b.diff-a.diff,5),g=>g.diff,g=>signed(g.diff,money),"var(--good)");
 section("Най-голям спад на клиенти",pick(g=>g.cust<0,(a,b)=>a.cust-b.cust,5),g=>g.cust,g=>g.cust+" клиента","var(--warn)");
  const tableSection=el("div");
  tableSection.style.marginTop="18px";
    const toggle=el("button","wurth-subheading","▸ ПРОДУКТОВИ СЕМЕЙСТВА · "+groups.length);
  toggle.type="button";
  toggle.style.setProperty("width","100%");
  toggle.style.setProperty("display","block");
  toggle.style.setProperty("text-align","left");
  toggle.style.setProperty("padding","12px 14px");
  toggle.style.setProperty("margin","0");
  toggle.style.setProperty("border-radius","10px");

  toggle.setAttribute("aria-expanded","false");

  const panel=el("div");
  panel.hidden=true;
  panel.style.marginTop="10px";

  toggle.addEventListener("click",()=>{
   const expanded=toggle.getAttribute("aria-expanded")==="true";

   toggle.setAttribute("aria-expanded",String(!expanded));
   panel.hidden=expanded;

   toggle.textContent=(expanded?"▸ ":"▾ ")+"ПРОДУКТОВИ СЕМЕЙСТВА · "+groups.length;
  });

  tableSection.append(toggle,panel);

  const controls=el("div");
  controls.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0";
  const search=el("input");
  search.type="search";
  search.placeholder="Търси продуктово семейство...";
  search.setAttribute("aria-label","Търси продуктово семейство");
  search.style.cssText="flex:1;min-width:180px;padding:10px;border:1px solid var(--border);border-radius:9px;background:var(--surface);color:var(--text)";
  const sort=el("select");
  sort.style.cssText="min-width:150px;padding:10px;border:1px solid var(--border);border-radius:9px;background:var(--surface);color:var(--text)";
  [
   ["to","Оборот · низходящо"],
   ["gp","GP · низходящо"],
   ["margin","GP% · низходящо"],
   ["growth","Ръст % · низходящо"],
   ["qty","Количество · низходящо"],
   ["name","Име · A–Я"]
  ].forEach(([value,label])=>{
   const option=el("option","",label);
   option.value=value;
   sort.append(option);
  });
  sort.value="to";
  controls.append(search,sort);
    panel.append(controls);

  const countLabel=el("div","muted","Показани "+groups.length+" от "+groups.length+" продуктови семейства");
  countLabel.style.margin="4px 0 8px";
    panel.append(countLabel);

  const tableWrap=el("div");
  tableWrap.style.cssText="width:100%;overflow-x:auto;border:1px solid var(--border);border-radius:10px";
  const table=el("table");
  table.style.cssText="width:100%;min-width:1280px;border-collapse:collapse;font-size:12px";
  const thead=el("thead"),headRow=el("tr");
    const columns=[
   "Продуктово семейство",
   "Оборот YTD",
   "Оборот PY",
   "Δ оборот %",
   "GP YTD",
   "GP PY",
   "GP% YTD",
   "GP% PY",
   "Δ GP% п.п.",
   "Количество YTD",
   "Количество PY",
   "Diff Arts YTD",
   "Diff Arts PY",
   "Diff Cust YTD",
   "Diff Cust PY",
   "Picks YTD",
   "Picks PY"
  ];
  columns.forEach((label,index)=>{
   const th=el("th","",label);
   th.style.cssText="padding:9px 8px;text-align:"+(index===0?"left":"right")+";white-space:nowrap;background:var(--surface-2);border-bottom:1px solid var(--border);font-weight:800";
   headRow.append(th);
  });
  thead.append(headRow);
  const tbody=el("tbody");
  table.append(thead,tbody);
  tableWrap.append(table);
    panel.append(tableWrap);

  const formatNumber=value=>value===null||value===undefined?"—":value.toLocaleString("bg-BG",{maximumFractionDigits:0});
  const sorters={
   to:g=>g.to,
   gp:g=>g.gp,
   margin:g=>g.margin,
   growth:g=>g.growth,
   qty:g=>g.qty
  };
  const renderProductRows=()=>{
   const term=search.value.trim().toLocaleLowerCase("bg-BG");
   const visible=groups.filter(g=>(g.name+" "+g.code).toLocaleLowerCase("bg-BG").includes(term));
   const key=sort.value;
   visible.sort((a,b)=>{
    if(key==="name")return a.name.localeCompare(b.name,"bg");
    const av=sorters[key](a),bv=sorters[key](b);
    return (bv??-Infinity)-(av??-Infinity);
   });
   tbody.replaceChildren();
   visible.forEach(g=>{
    const tr=el("tr");
        const cells=[
     g.name,
     g.to===null?"—":money(g.to),
     g.toPY===null?"—":money(g.toPY),
     pct(g.growth),
     g.gp===null?"—":money(g.gp),
     g.gpPY===null?"—":money(g.gpPY),
     pct(g.marginYTD),
     pct(g.marginPY),
     g.marginChange===null?"—":
      (g.marginChange>0?"+":"")+
      g.marginChange.toLocaleString("bg-BG",{maximumFractionDigits:2})+" п.п.",
     formatNumber(g.qty),
     formatNumber(g.qtyPY),
     formatNumber(g.arts),
     formatNumber(g.artsPY),
     formatNumber(g.custYTD),
     formatNumber(g.custPY),
     formatNumber(g.picks),
     formatNumber(g.picksPY)
    ];
    cells.forEach((value,index)=>{
     const td=el("td","",value);
     td.style.cssText="padding:8px;text-align:"+(index===0?"left":"right")+";white-space:nowrap;border-bottom:1px solid var(--border)";
     if(index===3){
      const delta=g.growth;
      td.style.fontWeight="800";
      td.style.color=delta===null?"var(--muted)":delta>=0?"var(--good)":"var(--danger)";
     }
     tr.append(td);
    });
    tbody.append(tr);
   });
   countLabel.textContent="Показани "+visible.length+" от "+groups.length+" продуктови семейства";
  };
  search.addEventListener("input",renderProductRows);
  sort.addEventListener("change",renderProductRows);
  renderProductRows();

  if(specialRows.length){
   const special=el("div");
   special.style.marginTop="12px";
   special.append(el("div","wurth-subheading","СПЕЦИАЛНИ РЕДОВЕ · извън класацията"));
   specialRows.forEach(r=>{
    const rawName=String(r[c.name]??"").trim();
    const label=rawName.toLowerCase()==="noproductfamily"?"NoProductFamily":"Неидентифицирано семейство";
    const line=el("div","wurth-metric-row");
    line.style.cssText="display:flex;justify-content:space-between;gap:10px";
    line.append(el("span","wurth-metric-name",label),el("strong","wurth-metric-value",money(num(r[c.to]))));
    special.append(line);
   });
   special.append(el("div","muted","Специалните редове не участват в класацията на продуктовите семейства."));
      panel.append(special);
  }

  box.append(tableSection);

 }

 container.prepend(box);
};

window.wurthSplitBonus=function(headers,rows){
 const col=name=>headers.findIndex(h=>String(h).trim().toLowerCase()===name.toLowerCase());
 const sr=col("SR_Code"),id=col("CustomerId");
 const periods=[
  {key:"ytd",to:col("TO YTD"),gp:col("GP(PFEP) YTD"),other:[col("QTY YTD"),col("Diff Arts YTD")]},
  {key:"py",to:col("TO YTD PY"),gp:col("GP(PFEP) YTD PY"),other:[col("QTY YTD PY"),col("Diff Atrs YTD PY")]}
 ];
 const codes=new Set(["2091","2425"]);
 const num=v=>{
  if(typeof v==="number")return Number.isFinite(v)?v:0;
  let s=String(v??"").trim().replace(/[\s\u00a0€]/g,"");
  if(s.includes(",")&&s.includes(".")){
   s=s.lastIndexOf(",")>s.lastIndexOf(".")?s.replace(/\./g,"").replace(",","."):s.replace(/,/g,"");
  }else if(s.indexOf(",")!==s.lastIndexOf(",")){
   s=s.replace(/,/g,"");
  }else if(s.indexOf(".")!==s.lastIndexOf(".")){
   s=s.replace(/\./g,"");
  }else{
   s=s.replace(",",".");
  }
  const n=Number(s);
  return Number.isFinite(n)?n:0;
 };
 const bonus=new Map();
 if(sr<0||id<0)return {rows,bonus};
  const cleaned=rows.map(row=>{
  if(!codes.has(String(row[sr]??"").trim().replace(/\.0$/,"")))return row;
  const copy=row.slice();
  const key=String(row[id]??"").trim().replace(/\.0$/,"");
  let changed=false;
  periods.forEach(p=>{
   if(p.to<0)return;
   const to=num(row[p.to]),gp=p.gp>=0?num(row[p.gp]):0;
   if(!(to<0||(to===0&&gp<0)))return;
   const item=bonus.get(key)||{ytd:0,py:0};
   item[p.key]+=to;
   bonus.set(key,item);
   changed=true;
   [p.to,p.gp,...p.other].forEach(i=>{if(i>=0)copy[i]=0;});
  });
  const empty=periods.every(p=>[p.to,p.gp].every(i=>i<0||num(copy[i])===0));
  return changed&&empty?null:copy;
 }).filter(row=>row!==null);
 return {rows:cleaned,bonus};
};
window.wurthReps=function(container,headers,rows,selectedCodes,embedded){
 const col=name=>headers.findIndex(h=>String(h).trim().toLowerCase()===name.toLowerCase());
  const c={
  rep:col("SR_CustBelongTo_Code"),
  srCode:col("SR_Code"),
  id:col("CustomerId"),
  name:col("CustomerName"),
  to:col("TO YTD"),
  py:col("TO YTD PY"),
  gp:col("GP(PFEP) YTD"),
  gpPY:col("GP(PFEP) YTD PY"),
    qty:col("QTY YTD"),
  arts:col("Diff Arts YTD"),
  artsPY:col("Diff Atrs YTD PY"),
  qtyPY:col("QTY YTD PY")
 };
  if([c.rep,c.id,c.name,c.to,c.py,c.gp].some(i=>i<0))return;

  const split=window.wurthSplitBonus(headers,rows);
 rows=split.rows;

 if(Array.isArray(selectedCodes)){
  rows=rows.filter(r=>
   selectedCodes.includes(
    String(r[c.rep]??"").trim().replace(/\.0$/,"")
   )
  );
 }

 const hasGpPY=c.gpPY>=0;
 const hasQty=c.qty>=0&&c.qtyPY>=0;
 const hasArts=c.arts>=0&&c.artsPY>=0;

  const num=v=>{
  if(typeof v==="number")return Number.isFinite(v)?v:0;
  let s=String(v??"").trim().replace(/[\s\u00a0€]/g,"");
  if(!s)return 0;
  if(s.includes(",")&&s.includes(".")){
   s=s.lastIndexOf(",")>s.lastIndexOf(".")?s.replace(/\./g,"").replace(",","."):s.replace(/,/g,"");
  }else if(s.indexOf(",")!==s.lastIndexOf(",")){
   s=s.replace(/,/g,"");
  }else if(s.indexOf(".")!==s.lastIndexOf(".")){
   s=s.replace(/\./g,"");
  }else{
   s=s.replace(",",".");
  }
  const n=Number(s);
  return Number.isFinite(n)?n:0;
 };
   const el=(tag,cls,text)=>{
   const n=document.createElement(tag);
   if(cls)n.className=cls;
   if(text!==undefined)n.textContent=text;
   if(tag==="button"){
    n.style.setProperty("background-color","#2563eb","important");
    n.style.setProperty("color","#ffffff","important");
    n.style.setProperty("border-color","#1d4ed8","important");
    n.style.setProperty("border-radius","9px","important");
    n.style.setProperty("font-weight","700","important");
    n.style.setProperty("box-shadow","0 2px 5px rgba(37,99,235,.22)","important");
    n.style.setProperty("cursor","pointer","important");
   }
   return n;
  };
 const money=v=>v.toLocaleString("bg-BG",{maximumFractionDigits:0})+" €";
 const signed=v=>(v>0?"+":"")+money(v);
 const pct=(a,b)=>b!==0?(a/b*100).toLocaleString("bg-BG",{maximumFractionDigits:1})+"%":"—";
 const changePct=(now,old)=>old!==0?pct(now-old,old):"—";

   const reps=new Map();
 let totalRows=0;
 rows.forEach(r=>{
  const code=String(r[c.rep]??"").trim();
  let rep=reps.get(code);
  if(!rep){
   rep={code,to:0,py:0,gp:0,customers:new Map()};
   reps.set(code,rep);
  }
  const to=num(r[c.to]),py=num(r[c.py]),gp=num(r[c.gp]);
  rep.to+=to;
  rep.py+=py;
  rep.gp+=gp;
  totalRows++;
  const id=String(r[c.id]??"").trim();
  if(!id||id==="-")return;
    let customer=rep.customers.get(id);
  if(!customer){
   customer={
    id,
    name:String(r[c.name]??"").trim()||("Клиент "+id),
    to:0,
    py:0,
    gp:0,
    gpPY:0,
        qty:0,
    qtyPY:0,
    arts:0,
    artsPY:0
   };
   rep.customers.set(id,customer);
  }
  customer.to+=to;
  customer.py+=py;
  customer.gp+=gp;
  if(hasGpPY)customer.gpPY+=num(r[c.gpPY]);
  if(hasQty){
   customer.qty+=num(r[c.qty]);
   customer.qtyPY+=num(r[c.qtyPY]);
  }
  if(hasArts){
   customer.arts+=num(r[c.arts]);
   customer.artsPY+=num(r[c.artsPY]);
  }
 });

 const all=[...reps.values()].filter(r=>r.to!==0||r.py!==0||r.gp!==0);
 all.forEach(r=>{
  const customers=[...r.customers.values()];
  r.diff=r.to-r.py;
  r.gpPct=r.to?r.gp/r.to:null;
  r.active=customers.filter(x=>x.to>0).length;
  r.totalCustomers=customers.length;
  r.noSales=customers.filter(x=>x.py>0&&x.to<=0).length;
    r.declining=customers.filter(x=>x.to>0&&x.py>0&&x.to<x.py).length;
  r.growing=customers.filter(x=>x.to>x.py).length;
 });

 const actionPlan=[];

 all.forEach(r=>{
  r.customers.forEach(x=>{
   const growth=x.py>0?(x.to/x.py-1)*100:null;
   const margin=x.to>0?x.gp/x.to:null;
   const marginPY=hasGpPY&&x.py>0?x.gpPY/x.py:null;
   const marginDelta=margin!==null&&marginPY!==null
    ?(margin-marginPY)*100:null;

   const quantityGrowth=hasQty&&x.qtyPY>0
    ?(x.qty/x.qtyPY-1)*100:null;

   const gap=Math.max(0,x.py-x.to);
   const signals=[];

   let priority=4;
   let priorityLabel="СТАБИЛЕН КЛИЕНТ";
   let action="Поддържай редовен контакт и следи развитието.";

   if(x.py>0&&x.to<=0){
    priority=0;
    priorityLabel="КРИТИЧЕН ПРИОРИТЕТ";
    signals.push("Няма текущ оборот · разлика спрямо PY "+money(gap));
    action="Незабавен контакт и план за възстановяване на клиента.";

   }else if(growth!==null&&growth<=-15){
    priority=1;
    priorityLabel="ВИСОК ПРИОРИТЕТ";
    signals.push("Спад на оборота "+Math.abs(growth).toFixed(1)+"% · разлика "+money(gap));
    action="Приоритетна среща и конкретен план за възстановяване.";

   }else if(growth!==null&&growth<=-10){
    priority=2;
    priorityLabel="СРЕДЕН ПРИОРИТЕТ";
    signals.push("Спад на оборота "+Math.abs(growth).toFixed(1)+"% · разлика "+money(gap));
    action="Свържи се с клиента и установи причините за спада.";

   }else if(growth!==null&&growth<=-5){
    priority=3;
    priorityLabel="НАБЛЮДЕНИЕ";
    signals.push("Спад на оборота "+Math.abs(growth).toFixed(1)+"% · разлика "+money(gap));
    action="Проследи следващите покупки и планирай контакт.";
   }

   if(marginDelta!==null&&marginDelta<=-0.5){
    signals.push("GP% спад "+Math.abs(marginDelta).toFixed(2)+" п.п.");
   }

   if(quantityGrowth!==null&&quantityGrowth<=-20){
    signals.push("Количества спад "+Math.abs(quantityGrowth).toFixed(1)+"%");
   }

   if(priority>=3&&signals.length){
    priority=3;
    priorityLabel="РИСК ЗА GP / ПОТРЕБЛЕНИЕ";
    action="Провери цените, продуктовия микс и намаленото потребление.";
   }

   if(growth===null&&signals.length===0){
    priority=5;
    priorityLabel="НЯМА БАЗА ЗА СРАВНЕНИЕ";
    action="Необходим е следващ сравним отчет.";
   }

   actionPlan.push({
    rep:r.code,
    id:x.id,
    name:x.name,
    to:x.to,
    py:x.py,
    gap,
    growth,
    priority,
    priorityLabel,
    signals,
    action
   });
  });
 });

 actionPlan.sort((a,b)=>
  a.priority-b.priority||b.gap-a.gap||b.to-a.to
 );

 const totalTo=all.reduce((a,r)=>a+r.to,0);
 const totalPy=all.reduce((a,r)=>a+r.py,0);
 const totalGp=all.reduce((a,r)=>a+r.gp,0);
 const totalCustomers=all.reduce((a,r)=>a+r.totalCustomers,0);
 const activeCustomers=all.reduce((a,r)=>a+r.active,0);
 const noSales=all.reduce((a,r)=>a+r.noSales,0);
     const dashboard=embedded?null:el("div");
 const box=el("div");
 box.style.cssText="margin:12px 0;border:1px solid var(--border);border-radius:12px;padding:11px;background:var(--surface-2)";
 const heading=el(
  "div",
  "wurth-subheading",
  embedded?"КЛИЕНТСКИ АНАЛИЗ · ИЗБРАНИ ПОРТФЕЙЛИ":"AREA MANAGER · УПРАВЛЕНЧЕСКИ ПРЕГЛЕД"
 );
 heading.style.cssText=embedded?"cursor:pointer;font-weight:950;list-style-position:inside":"font-weight:950";
 const note=el("div","wurth-kpi-label","Обобщение по код на търговец от заредения отчет. Имена, територии и цели не се предполагат, ако липсват в данните.");
 note.style.cssText="margin:8px 0 10px;line-height:1.5";
 if(embedded)box.append(heading,note);
 else box.append(heading);

 const kpis=el("div","wurth-answer-facts");
 kpis.style.margin="10px 0 14px";
 [
  ["Оборот на екипа",money(totalTo)],
  ["Изменение спрямо PY",changePct(totalTo,totalPy)],
  ["GP на екипа",money(totalGp)],
  ["Претеглен GP%",pct(totalGp,totalTo)],
  ["Активни клиентски връзки",activeCustomers.toLocaleString("bg-BG")],
  ["Клиенти без текущ оборот",noSales.toLocaleString("bg-BG")]
 ].forEach(([label,value])=>{
  const item=el("div","wurth-kpi");
  const strong=el("strong","wurth-kpi-value",value);
  strong.style.fontSize="16px";
  item.append(el("span","wurth-kpi-label",label),strong);
  kpis.append(item);
 });
 box.append(kpis);

          const actionPlanByCustomer=new Map();
 actionPlan.forEach(item=>{
  const key=String(item.rep||"").trim()+"\u0000"+String(item.id||"").trim();
  actionPlanByCustomer.set(key,item);
 });

     const actionPlanPanel=el("div");
 actionPlanPanel.style.cssText="display:block;margin:8px 0 16px";

 const actionPlanHeading=el(
  "div",
  "wurth-subheading",
  "ПЛАН ЗА ДЕЙСТВИЕ · "+actionPlan.length+" КЛИЕНТА"
 );
 actionPlanHeading.style.cssText="margin:12px 0 8px;font-weight:950";

 const actionPlanFilter=el("input");
 actionPlanFilter.type="search";
 actionPlanFilter.placeholder="🔍 Въведи номер на търговец...";
 actionPlanFilter.setAttribute("aria-label","Търсене по номер на търговец");
 actionPlanFilter.style.cssText="width:100%;margin:5px 0 10px";

 const actionPlanResults=el("div");
 actionPlanPanel.append(actionPlanFilter,actionPlanResults);

 const riskLegend=el("div");
 riskLegend.style.cssText="display:flex;flex-wrap:wrap;gap:7px;margin:8px 0 12px";

 [
  ["#dc2626","Критичен"],
  ["#ea580c","Висок"],
  ["#d97706","Среден"],
  ["#eab308","Наблюдение"],
  ["#2563eb","GP / потребление"],
  ["#16a34a","Стабилен"],
  ["#64748b","Без база"]
 ].forEach(([color,label])=>{
  const item=el("span","wurth-kpi-label","● "+label);
  item.style.cssText="color:"+color+";font-weight:600;white-space:nowrap";
  riskLegend.append(item);
 });

 const getRiskStyle=item=>{
  if(item.priorityLabel==="КРИТИЧЕН ПРИОРИТЕТ"){
   return {color:"#dc2626",background:"rgba(220,38,38,.09)"};
  }
  if(item.priorityLabel==="ВИСОК ПРИОРИТЕТ"){
   return {color:"#ea580c",background:"rgba(234,88,12,.09)"};
  }
  if(item.priorityLabel==="СРЕДЕН ПРИОРИТЕТ"){
   return {color:"#d97706",background:"rgba(217,119,6,.10)"};
  }
  if(item.priorityLabel==="НАБЛЮДЕНИЕ"){
   return {color:"#b58900",background:"rgba(234,179,8,.12)"};
  }
  if(item.priorityLabel==="РИСК ЗА GP / ПОТРЕБЛЕНИЕ"){
   return {color:"#2563eb",background:"rgba(37,99,235,.09)"};
  }
  if(item.priorityLabel==="СТАБИЛЕН КЛИЕНТ"){
   return {color:"#16a34a",background:"rgba(22,163,74,.09)"};
  }
  return {color:"#64748b",background:"rgba(100,116,139,.09)"};
 };

  const renderActionPlan=()=>{
  actionPlanResults.replaceChildren();

  const selectedRep=actionPlanFilter.value.trim();
  const normalizedRep=selectedRep.toLowerCase();

  const exactRepExists=actionPlan.some(item=>
   String(item.rep||"").trim().toLowerCase()===normalizedRep
  );

  const filteredPlan=actionPlan.filter(item=>{
   const rep=String(item.rep||"").trim().toLowerCase();

   if(!normalizedRep)return true;

   if(exactRepExists)return rep===normalizedRep;

   return rep.startsWith(normalizedRep);
  });

  const note=el(
   "div",
   "wurth-kpi-label",
   "Клиентите са подредени по приоритет. Разликата спрямо PY е историческа разлика в оборота, а не прогноза за възстановяване."
  );
  note.style.cssText="margin:5px 0 10px;line-height:1.5;white-space:normal";

  const count=el(
   "div",
   "wurth-kpi-label",
   "Намерени клиенти: "+filteredPlan.length+
   " · Показани: "+Math.min(filteredPlan.length,30)
  );
  count.style.margin="5px 0";

    actionPlanResults.append(
   el("div","wurth-subheading","CUSTOMER ACTION PLAN"),
   note,
   riskLegend,
   count
  );

  const list=el("div","wurth-metric-list");

  filteredPlan.slice(0,30).forEach((item,index)=>{
   const risk=getRiskStyle(item);

   const card=el("div","wurth-metric-row");
   card.style.cssText=
    "display:block;border-left:5px solid "+risk.color+
    ";background:"+risk.background+";padding:10px;margin-bottom:8px";

   const title=el(
    "div",
    "wurth-metric-name",
    (index+1)+". "+item.name+" · ID "+item.id
   );

   const rep=el(
    "div",
    "wurth-kpi-label",
    "Търговец "+item.rep
   );

   const priority=el(
    "strong",
    "wurth-metric-name",
    "● "+item.priorityLabel
   );
   priority.style.color=risk.color;

   const facts=el(
    "div",
    "wurth-kpi-label",
    "Оборот YTD "+money(item.to)+
    " · PY "+money(item.py)+
    " · Разлика "+signed(item.to-item.py)+
    (item.growth===null
     ?""
     :" · "+(item.growth>0?"+":"")+item.growth.toFixed(1)+"%")
   );
   facts.style.cssText="margin:5px 0;white-space:normal;line-height:1.5";

   const signals=el(
    "div",
    "wurth-kpi-label",
    item.signals.length
     ?item.signals.join(" · ")
     :"Няма установени допълнителни рискови сигнали."
   );

   const action=el(
    "div",
    "wurth-kpi-label",
    "Следващо действие: "+item.action
   );
   action.style.cssText="margin-top:6px;white-space:normal;line-height:1.5";

   card.append(title,rep,priority,facts,signals,action);
   list.append(card);
  });

    actionPlanResults.append(list);

  const copy=el(
   "button",
   "btn secondary small",
   "Копирай плана за действие"
  );
  copy.type="button";
  copy.style.cssText="width:100%;margin-top:10px";

  copy.addEventListener("click",async()=>{
   const lines=[
    "CUSTOMER ACTION PLAN",
    "Дата: "+new Date().toLocaleDateString("bg-BG"),
    "Търговец: "+(selectedRep||"Всички"),
    ""
   ];

   filteredPlan.forEach((item,index)=>{
    lines.push(
     (index+1)+". "+item.name+
     " | ID "+item.id+
     " | Търговец "+item.rep,
     "Приоритет: "+item.priorityLabel,
     "Оборот YTD: "+money(item.to)+
     " | PY: "+money(item.py)+
     " | Разлика: "+signed(item.to-item.py),
     "Сигнали: "+(item.signals.join(" · ")||"Няма"),
     "Действие: "+item.action,
     ""
    );
   });

   try{
    await navigator.clipboard.writeText(lines.join("\n"));
    copy.textContent="✓ Планът е копиран";
   }catch{
    copy.textContent="Неуспешно копиране";
   }
  });

    actionPlanResults.append(copy);
 };

  actionPlanFilter.addEventListener("input",renderActionPlan);

 renderActionPlan();

   if(embedded)box.append(actionPlanHeading,actionPlanPanel);

    const repsHeading=el(
   "div",
   "wurth-subheading",
   "КЛИЕНТСКИ РЕЗУЛТАТИ И ПЛАН ЗА ДЕЙСТВИЕ"
  );
 repsHeading.style.cssText="margin:16px 0 8px;font-weight:950";

 const repsPanel=el("div");
 repsPanel.style.display="block";

 const controls=el("div");
 controls.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0";

 const search=el("input");
 search.type="search";
 search.placeholder="🔍 Търси код на търговец...";
 search.style.flex="1 1 180px";

 const sort=el("select");
 sort.style.flex="1 1 180px";

 [
  ["to","По оборот"],
  ["diff","Най-голям спад"],
  ["gp","Най-висок GP%"],
  ["noSales","Най-много клиенти без оборот"],
  ["declining","Най-много намаляващи клиенти"]
 ].forEach(([value,label])=>{
  const option=el("option","",label);
  option.value=value;
  sort.append(option);
 });

 controls.append(search,sort);
      if(embedded)box.append(repsPanel);
  const actionPlanInfo=el(
  "div",
  "wurth-kpi-label",
  "Обединена справка: клиентски резултати, управленски приоритети, рискови сигнали и конкретни следващи действия."
 );
 actionPlanInfo.style.cssText="margin:5px 0 10px;line-height:1.5;white-space:normal";

 const copyActionPlan=el(
  "button",
  "btn secondary small",
  "Копирай плана за действие"
 );
 copyActionPlan.type="button";
 copyActionPlan.style.cssText="width:100%;margin:8px 0 12px";

 copyActionPlan.addEventListener("click",async()=>{
  const lines=[
   "CUSTOMER ACTION PLAN",
   "Дата: "+new Date().toLocaleDateString("bg-BG"),
   "Търговец: Всички",
   ""
  ];

  actionPlan.forEach((item,index)=>{
   lines.push(
    (index+1)+". "+item.name+
    " | ID "+item.id+
    " | Търговец "+item.rep,
    "Приоритет: "+item.priorityLabel,
    "Оборот YTD: "+money(item.to)+
    " | PY: "+money(item.py)+
    " | Разлика: "+signed(item.to-item.py)+
    (item.growth===null
     ?""
     :" | Ръст: "+(item.growth>0?"+":"")+item.growth.toFixed(1)+"%"),
    "Сигнали: "+(item.signals.join(" · ")||"Няма"),
    "Действие: "+item.action,
    ""
   );
  });

  try{
   await navigator.clipboard.writeText(lines.join("\n"));
   copyActionPlan.textContent="✓ Планът е копиран";
  }catch{
   copyActionPlan.textContent="Неуспешно копиране";
  }
 });

  repsPanel.append(controls,copyActionPlan);

 const out=el("div","wurth-metric-list");
 out.style.marginTop="8px";
 let limit=15;
 const more=el("button","btn secondary small");
 more.type="button";
 more.style.cssText="width:100%;margin-top:8px";
 more.addEventListener("click",()=>{
  limit=limit<all.length?all.length:15;
  draw();
 });

 const draw=()=>{
  const q=search.value.trim().toLowerCase();
  const ordered=all.filter(r=>r.code.toLowerCase().includes(q)).sort((a,b)=>{
   if(sort.value==="diff")return a.diff-b.diff;
   if(sort.value==="gp")return (b.gpPct??-Infinity)-(a.gpPct??-Infinity);
   if(sort.value==="noSales")return b.noSales-a.noSales;
   if(sort.value==="declining")return b.declining-a.declining;
   return b.to-a.to;
  });
  const visible=ordered.slice(0,limit);
  more.textContent=ordered.length>limit?"Покажи всички "+ordered.length:"Показани "+visible.length+" от "+ordered.length;
  more.disabled=ordered.length<=15;
    out.replaceChildren(...visible.map(r=>{
   let riskColor="#64748b";
   let riskBackground="rgba(100,116,139,.09)";
   let riskLabel="НЯМА БАЗА ЗА СРАВНЕНИЕ";

   if(r.py>0){
    const growth=(r.to/r.py-1)*100;

    if(growth<=-15){
     riskColor="#dc2626";
     riskBackground="rgba(220,38,38,.09)";
     riskLabel="КРИТИЧЕН РИСК";
    }else if(growth<=-10){
     riskColor="#ea580c";
     riskBackground="rgba(234,88,12,.09)";
     riskLabel="ВИСОК РИСК";
    }else if(growth<=-5){
     riskColor="#d97706";
     riskBackground="rgba(217,119,6,.10)";
     riskLabel="НАБЛЮДЕНИЕ";
    }else{
     riskColor="#16a34a";
     riskBackground="rgba(22,163,74,.09)";
     riskLabel="СТАБИЛНО ПРЕДСТАВЯНЕ";
    }
   }

   const card=el("div","wurth-metric-row");
   card.style.cssText=
    "display:block;border-left:5px solid "+riskColor+
    ";background:"+riskBackground+";padding:10px;margin-bottom:8px";

   const title=el("div","wurth-metric-name","Търговец "+r.code);

   const risk=el("strong","wurth-metric-name","● "+riskLabel);
   risk.style.cssText="display:block;color:"+riskColor+";margin:5px 0";

   const facts=el("div","wurth-kpi-label",
    "Оборот "+money(r.to)+
    " · Δ "+signed(r.diff)+
    " ("+changePct(r.to,r.py)+")"+
    " · GP "+money(r.gp)+
    " · GP% "+(r.gpPct===null?"—":(r.gpPct*100).toLocaleString("bg-BG",{maximumFractionDigits:1})+"%")
   );
   facts.style.margin="4px 0 6px";

   const customerFacts=el("div","wurth-kpi-label",
    "Активни клиенти "+r.active+"/"+r.totalCustomers+
    " · без текущ оборот "+r.noSales+
    " · намаляващи "+r.declining+
    " · растящи "+r.growing
   );
   customerFacts.style.margin="0 0 8px";
      const details=el("div");
   const detailButton=el("button","btn secondary small","Покажи всички клиенти");
   detailButton.type="button";
   let opened=false;

   detailButton.addEventListener("click",()=>{
    opened=!opened;
    detailButton.textContent=opened?"Скрий клиентите":"Покажи всички клиенти";

    if(!opened){
     details.replaceChildren();
     return;
    }

    const customers=[...r.customers.values()];
    const customerControls=el("div");
    customerControls.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0";

    const customerSearch=el("input");
    customerSearch.type="search";
    customerSearch.placeholder="Търси клиент по име или ID...";
    customerSearch.style.flex="1 1 180px";

    const customerSort=el("select");
    customerSort.style.flex="1 1 180px";

    [
     ["to","По текущ оборот"],
     ["diff","По най-голям спад"],
     ["gp","По най-висок GP%"]
    ].forEach(([value,label])=>{
     const option=el("option","",label);
     option.value=value;
     customerSort.append(option);
    });

    customerControls.append(customerSearch,customerSort);

    const customerList=el("div","wurth-metric-list");
    customerList.style.marginTop="8px";

    const customerCount=el("div","wurth-kpi-label");
    customerCount.style.margin="6px 0";

    const renderCustomers=()=>{
     const q=customerSearch.value.trim().toLowerCase();

     const filtered=customers.filter(x=>
      x.name.toLowerCase().includes(q)||x.id.toLowerCase().includes(q)
     );

     filtered.sort((a,b)=>{
      if(customerSort.value==="diff"){
       return (a.to-a.py)-(b.to-b.py);
      }

      if(customerSort.value==="gp"){
       const ag=a.to>0?a.gp/a.to:-Infinity;
       const bg=b.to>0?b.gp/b.to:-Infinity;
       return bg-ag;
      }

      return b.to-a.to;
     });

     customerCount.textContent="Показани "+filtered.length+" от "+customers.length+" клиента";

     customerList.replaceChildren(...filtered.map(x=>{
      const delta=x.to-x.py;
      const margin=x.to>0?x.gp/x.to:null;
      const customerGrowth=x.py>0?(x.to/x.py-1)*100:null;
      const repMargin=r.to>0?r.gp/r.to:null;

      let opportunityTitle="";
      let opportunityAction="";
      let opportunityPriority="";

      if(x.py>0&&x.to<=0){
       opportunityPriority="КРИТИЧЕН ПРИОРИТЕТ";
       opportunityTitle="Клиент без текущ оборот";
       opportunityAction="Свържи се с клиента и установи причината за загубения оборот.";
            }else if(customerGrowth!==null&&customerGrowth<=-15){
       opportunityPriority="ВИСОК ПРИОРИТЕТ";
       opportunityTitle="Съществен спад на оборота";
       opportunityAction="Провери кои покупки са намалели и изготви план за възстановяване.";
      }else if(margin!==null&&repMargin!==null&&margin<repMargin*0.8){
       opportunityPriority="ВЪЗМОЖНОСТ ЗА GP";
       opportunityTitle="GP% под нивото на търговеца";
       opportunityAction="Прегледай цените, отстъпките и продуктовия микс.";
      }else if(x.to>x.py){
       opportunityPriority="ВЪЗМОЖНОСТ ЗА РАЗВИТИЕ";
       opportunityTitle="Клиент с растящ оборот";
       opportunityAction="Потърси възможност за надграждане на текущия бизнес.";
      }else{
       opportunityPriority="ЗАДЪРЖАНЕ";
       opportunityTitle="Поддържане на клиента";
       opportunityAction="Планирай контакт и следи развитието на оборота и GP%.";
      }

      const opportunity=el("div","wurth-kpi-label");
      opportunity.style.cssText="margin:7px 0;padding:9px;border-radius:8px;background:var(--surface-2);white-space:normal;line-height:1.5";
      opportunity.append(
       el("strong","wurth-metric-name",opportunityPriority+" · "+opportunityTitle),
       el("div","wurth-kpi-label",opportunityAction)
      );
      const marginPY=hasGpPY&&x.py>0?x.gpPY/x.py:null;
      const marginDelta=margin!==null&&marginPY!==null
       ?(margin-marginPY)*100:null;

      const quantityGrowth=hasQty&&x.qtyPY>0
       ?(x.qty/x.qtyPY-1)*100:null;

      const riskSignals=[];
      let riskLevel="СТАБИЛЕН КЛИЕНТ";
      let riskAction="Продължи редовното проследяване на клиента.";

      if(x.py>0&&x.to<=0){
       riskLevel="КРИТИЧЕН РИСК";
       riskSignals.push("100% спад на оборота · загубени "+money(x.py));
       riskAction="Незабавен контакт с клиента и план за възстановяване.";
      }else if(customerGrowth!==null&&customerGrowth<=-15){
       riskLevel="ВИСОК РИСК";
       riskSignals.push(
        "Спад на оборота "+Math.abs(customerGrowth).toFixed(1)+"% · загубени "+money(x.py-x.to)
       );
       riskAction="Приоритетна среща с клиента и конкретен план за възстановяване.";
      }else if(customerGrowth!==null&&customerGrowth<=-10){
       riskLevel="СРЕДЕН РИСК";
       riskSignals.push(
        "Спад на оборота "+Math.abs(customerGrowth).toFixed(1)+"% · загубени "+money(x.py-x.to)
       );
       riskAction="Свържи се с клиента и установи причините за спада.";
      }else if(customerGrowth!==null&&customerGrowth<=-5){
       riskLevel="НАБЛЮДЕНИЕ";
       riskSignals.push(
        "Спад на оборота "+Math.abs(customerGrowth).toFixed(1)+"% · загубени "+money(x.py-x.to)
       );
       riskAction="Проследи следващите покупки и развитието на клиента.";
      }

      if(marginDelta!==null&&marginDelta<=-0.5){
       riskSignals.push(
        "GP% е намалял с "+Math.abs(marginDelta).toFixed(2)+" процентни пункта"
       );
      }

      if(quantityGrowth!==null&&quantityGrowth<=-20){
       riskSignals.push(
        "Количествата са намалели с "+Math.abs(quantityGrowth).toFixed(1)+"%"
       );
      }

      if(riskSignals.length&&riskLevel==="СТАБИЛЕН КЛИЕНТ"){
       riskLevel="РИСК ЗА GP / ПОТРЕБЛЕНИЕ";
       riskAction="Провери цените, продуктовия микс и причините за намаленото потребление.";
      }

      if(customerGrowth===null&&riskSignals.length===0){
       riskLevel="НЯМА БАЗА ЗА СРАВНЕНИЕ";
       riskAction="Необходим е следващ сравним отчет.";
      }

      const riskBox=el("div","wurth-kpi-label");
      riskBox.style.cssText="margin:7px 0;padding:9px;border-radius:8px;background:var(--surface-2);white-space:normal;line-height:1.5";

      riskBox.append(
       el("strong","wurth-metric-name","CUSTOMER RISK · "+riskLevel),
       el("div","wurth-kpi-label",
        riskSignals.length?riskSignals.join(" · "):"Не са установени съществени рискови сигнали."
       ),
       el("div","wurth-kpi-label",riskAction)
      );

      const item=el("div","wurth-metric-row");
      item.style.display="block";

      const name=el("div","wurth-metric-name",x.name+" · ID "+x.id);

            const bonus=split.bonus.get(x.id.replace(/\.0$/,""));
      const metrics=el("div","wurth-kpi-label",
       "Оборот YTD "+money(x.to)+
       " · Δ "+signed(delta)+
       " · GP "+money(x.gp)+
       " · GP% "+(margin===null?"—":(margin*100).toLocaleString("bg-BG",{maximumFractionDigits:1})+"%")+
       (bonus?" · Бонуси YTD "+money(bonus.ytd)+" · PY "+money(bonus.py)+" · нетен оборот YTD "+money(x.to+bonus.ytd):"")
      );
      metrics.style.cssText="margin:5px 0 7px";

      const profileButton=el("button","btn secondary small","Подробности");
      profileButton.type="button";

      const profile=el("div");
      let profileOpened=false;

      profileButton.addEventListener("click",()=>{
       profileOpened=!profileOpened;
       profileButton.textContent=profileOpened?"Скрий подробностите":"Подробности";

       if(!profileOpened){
        profile.replaceChildren();
        return;
       }

              const growth=x.py!==0?(x.to/x.py-1)*100:null;
       const marginPY=hasGpPY&&x.py>0?x.gpPY/x.py:null;
       const gpDelta=hasGpPY?x.gp-x.gpPY:null;
       const marginDelta=margin!==null&&marginPY!==null
        ?(margin-marginPY)*100:null;
       const quantityDelta=hasQty?x.qty-x.qtyPY:null;

       const quantityValue=v=>v.toLocaleString("bg-BG",{maximumFractionDigits:2});
       const signedQuantity=v=>(v>0?"+":"")+quantityValue(v);

              const identityBox=el("div","wurth-answer-facts");
       identityBox.style.marginTop="8px";
       [["Клиент",x.name],["CustomerId",x.id],["Търговец",r.code]].forEach(([label,value])=>{
        const fact=el("div","wurth-answer-fact");
        fact.append(
         el("span","wurth-kpi-label",label),
         el("strong","wurth-kpi-value",value)
        );
        identityBox.append(fact);
       });

       const factsBox=el("div","wurth-answer-facts");
       factsBox.style.marginTop="8px";

       const addMetricCard=(label,current,previous,change,direction,detail)=>{
        const card=el("div");
                card.style.cssText="min-width:0;min-height:104px;box-sizing:border-box;padding:9px;border:1px solid var(--border-color,var(--border,#d1d5db));border-radius:10px;background:var(--surface)";
        const heading=el("div","wurth-kpi-label",label);
        const currentValue=el("div");
        currentValue.textContent=current;
        currentValue.style.cssText="font-size:24px;font-weight:800;line-height:1.15;margin-top:5px;overflow-wrap:anywhere";
        const previousValue=el("div");
        previousValue.textContent="Предходен период: "+previous;
        previousValue.style.cssText="font-size:11px;color:var(--text-secondary,#64748b);margin-top:5px;overflow-wrap:anywhere";
        const changeValue=el("div");
        changeValue.textContent=change;
        const changeColor=direction>0?"#16a34a":direction<0?"#dc2626":"#64748b";
        changeValue.style.cssText="font-size:11px;font-weight:700;color:"+changeColor+";margin-top:3px;overflow-wrap:anywhere";
        card.append(heading,currentValue,previousValue,changeValue);
        if(detail){
         const detailValue=el("div","wurth-kpi-label",detail);
         detailValue.style.cssText="margin-top:5px;line-height:1.4";
         card.append(detailValue);
        }
        factsBox.append(card);
       };

       addMetricCard(
        "ОБОРОТ",
        money(x.to),
        money(x.py),
        "Промяна: "+signed(delta),
        delta,
        "Ръст: "+(growth===null?"—":growth.toLocaleString("bg-BG",{maximumFractionDigits:1})+"%")
       );

       addMetricCard(
        "GP",
        money(x.gp),
        hasGpPY?money(x.gpPY):"—",
        hasGpPY?"Промяна: "+signed(gpDelta):"Няма база за сравнение",
        hasGpPY?gpDelta:0,
        ""
       );

       addMetricCard(
        "GP%",
        margin===null?"—":(margin*100).toLocaleString("bg-BG",{maximumFractionDigits:1})+"%",
        marginPY===null?"—":(marginPY*100).toLocaleString("bg-BG",{maximumFractionDigits:1})+"%",
        marginDelta===null?"Няма база за сравнение":"Промяна: "+(marginDelta>0?"+":"")+marginDelta.toLocaleString("bg-BG",{maximumFractionDigits:2})+" п.п.",
        marginDelta===null?0:marginDelta,
        ""
       );

       if(hasQty){
        addMetricCard(
         "КОЛИЧЕСТВО",
         quantityValue(x.qty),
         quantityValue(x.qtyPY),
         "Промяна: "+signedQuantity(quantityDelta),
         quantityDelta,
         ""
        );
       }

       if(hasArts){
        const artsDelta=x.arts-x.artsPY;
        addMetricCard(
         "РАЗЛИЧНИ АРТИКУЛИ · СБОР ПО РЕДОВЕ",
         x.arts.toLocaleString("bg-BG",{maximumFractionDigits:0}),
         x.artsPY.toLocaleString("bg-BG",{maximumFractionDigits:0}),
         (artsDelta>0?"+":"")+artsDelta.toLocaleString("bg-BG",{maximumFractionDigits:0})+" спрямо предходния период",
         artsDelta,
         ""
        );
       }

              let assessmentTitle="";
       let assessmentDetail="";

       if(growth===null){
        assessmentTitle="Няма база за сравнение";
        assessmentDetail="Липсват данни за предходния период.";
       }else if(!hasGpPY||marginDelta===null){
        if(growth>=5){
         assessmentTitle="Растящ клиент";
        }else if(growth<=-5){
         assessmentTitle="Клиент със спад";
        }else{
         assessmentTitle="Относително стабилен клиент";
        }
        assessmentDetail="Оценката е само по оборот, тъй като липсват сравними данни за GP%.";
       }else{
        const turnoverUp=growth>=5;
        const turnoverDown=growth<=-5;
        const marginUp=marginDelta>=0.5;
        const marginDown=marginDelta<=-0.5;

        if(turnoverUp&&marginUp){
         assessmentTitle="Растеж и подобрен марж";
         assessmentDetail="Оборотът и GP% се подобряват.";
        }else if(turnoverUp&&marginDown){
         assessmentTitle="Растеж със свиващ се марж";
         assessmentDetail="Оборотът расте, но рентабилността се влошава.";
        }else if(turnoverUp){
         assessmentTitle="Растеж при стабилен марж";
         assessmentDetail="Оборотът расте, а GP% е относително стабилен.";
        }else if(turnoverDown&&marginUp){
         assessmentTitle="Спад в оборота, подобрен марж";
         assessmentDetail="Оборотът намалява, но GP% се подобрява.";
        }else if(turnoverDown&&marginDown){
         assessmentTitle="Спад в оборота и маржа";
         assessmentDetail="Необходим е търговски анализ на клиента.";
        }else if(turnoverDown){
         assessmentTitle="Клиент със спад";
         assessmentDetail="Оборотът намалява при относително стабилен марж.";
        }else if(marginDown){
         assessmentTitle="Свиване на маржа";
         assessmentDetail="Оборотът е относително стабилен, но GP% се влошава.";
        }else if(marginUp){
         assessmentTitle="Подобрен марж";
         assessmentDetail="Оборотът е относително стабилен, а GP% се подобрява.";
        }else{
         assessmentTitle="Относително стабилен клиент";
         assessmentDetail="Няма съществена промяна в оборота и GP%.";
        }
       }

                     const assessmentBox=el("div");
       assessmentBox.style.cssText="grid-column:1 / -1;display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:12px;border:1px solid var(--border-color,var(--border,#d1d5db));border-radius:10px;background:var(--surface)";

       const assessmentFact=el("div");
       assessmentFact.style.cssText="display:flex;flex-direction:column;gap:6px;width:100%;box-sizing:border-box";
       assessmentFact.append(
        el("span","wurth-kpi-label","АВТОМАТИЧНА ОЦЕНКА"),
        el("strong","wurth-kpi-value",assessmentTitle)
       );
       assessmentBox.append(assessmentFact);

       const assessmentNote=el("div","wurth-kpi-label",assessmentDetail);
       assessmentNote.style.cssText="margin-top:8px;line-height:1.5;white-space:normal;overflow-wrap:anywhere";
       assessmentBox.append(assessmentNote);

       const assessmentThreshold=el("div","wurth-kpi-label",
        "Критерии: оборот ±5% · GP% ±0,5 процентни пункта."
       );
       assessmentThreshold.style.cssText="margin-top:6px;line-height:1.5;white-space:normal";
       assessmentBox.append(assessmentThreshold);

       factsBox.append(assessmentBox);
profile.replaceChildren(identityBox,factsBox);
      });

                        const planItem=actionPlanByCustomer.get(
       String(r.code||"").trim()+"\u0000"+String(x.id||"").trim()
      );

      if(planItem){
       const planRisk=getRiskStyle(planItem);
       const actionPlanBox=el("div","wurth-kpi-label");
       actionPlanBox.style.cssText=
        "margin:8px 0;padding:10px;border-left:5px solid "+
        planRisk.color+
        ";border-radius:8px;background:"+planRisk.background+
        ";white-space:normal;line-height:1.5";

       const planPriority=el(
        "strong",
        "wurth-metric-name",
        "ПЛАН ЗА ДЕЙСТВИЕ · "+planItem.priorityLabel
       );
       planPriority.style.color=planRisk.color;

       const planFacts=el(
        "div",
        "wurth-kpi-label",
        "Оборот YTD "+money(planItem.to)+
        " · PY "+money(planItem.py)+
        " · Разлика "+signed(planItem.to-planItem.py)+
        (planItem.growth===null
         ?""
         :" · Ръст "+(planItem.growth>0?"+":"")+planItem.growth.toFixed(1)+"%")
       );
       planFacts.style.cssText="margin-top:5px;line-height:1.5";

       const planSignals=el(
        "div",
        "wurth-kpi-label",
        "Сигнали: "+
        (planItem.signals.length
         ?planItem.signals.join(" · ")
         :"Няма допълнителни сигнали.")
       );
       planSignals.style.cssText="margin-top:5px;line-height:1.5";

       const planAction=el(
        "div",
        "wurth-kpi-label",
        "Следващо действие: "+planItem.action
       );
       planAction.style.cssText="margin-top:5px;line-height:1.5";

       actionPlanBox.append(
        planPriority,
        planFacts,
        planSignals,
        planAction
       );

       item.append(
        name,
        metrics,
        opportunity,
        riskBox,
        actionPlanBox,
        profileButton,
        profile
       );
      }else{
       item.append(
        name,
        metrics,
        opportunity,
        riskBox,
        profileButton,
        profile
       );
      }
      return item;
     }));
    };

    customerSearch.addEventListener("input",renderCustomers);
    customerSort.addEventListener("change",renderCustomers);

    details.replaceChildren(customerControls,customerCount,customerList);
    renderCustomers();
   });

   card.append(title,facts,customerFacts,detailButton,details);
   return card;
  }));
 };
 search.addEventListener("input",draw);
 sort.addEventListener("change",draw);
  repsPanel.append(out,more);
 draw();

    const footer=el("div","wurth-kpi-label",
  "Обхват: "+all.length+" кода на търговци · "+totalCustomers+" клиентски връзки · "+totalRows+" отчетни реда. Данните са от текущия файл."
 );
 footer.style.marginTop="10px";
 repsPanel.append(footer);

    actionPlanHeading.remove();
 actionPlanPanel.remove();

 if(embedded){
  container.prepend(box);
 }else{
  dashboard.append(box);
  container.prepend(dashboard);
 }
};

window.wurthAreaManager=function(container,headers,rows,selectedCodes,analysisOpen,selectorOpen,selectorQuery){
 if(!container)return;
 rows=window.wurthSplitBonus(headers,rows).rows;

 const col=name=>headers.findIndex(h=>String(h).trim().toLowerCase()===name.toLowerCase());
 const c={
  owner:col("SR_CustBelongTo_Code"),
  id:col("CustomerId"),
  to:col("TO YTD"),
  py:col("TO YTD PY"),
  gp:col("GP(PFEP) YTD"),
  gpPY:col("GP(PFEP) YTD PY")
 };

 const codeSet=new Set();

 if(c.owner>=0){
  rows.forEach(row=>{
   const code=String(row[c.owner]??"").trim().replace(/\.0$/,"");
   if(code&&code!=="-")codeSet.add(code);
  });
 }

 const codes=[...codeSet].sort((a,b)=>a.localeCompare(b,"bg",{numeric:true}));

 const selected=Array.isArray(selectedCodes)
  ?codes.filter(code=>selectedCodes.includes(code))
  :[];

 const el=(tag,cls,text)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=String(text);
  return node;
 };

 const required=[c.owner,c.id,c.to,c.py,c.gp,c.gpPY];

 if(required.some(index=>index<0)){
  container.replaceChildren(el("div","wurth-empty","За AREA MANAGER зареди клиентски отчет с необходимите колони за собственик, клиент, оборот и GP."));
  return;
 }

  const num=value=>{
  if(typeof value==="number")return Number.isFinite(value)?value:0;
  let text=String(value??"").trim().replace(/[\s\u00a0€]/g,"");
  if(!text)return 0;
  if(text.includes(",")&&text.includes(".")){
   text=text.lastIndexOf(",")>text.lastIndexOf(".")
    ?text.replace(/\./g,"").replace(",",".")
    :text.replace(/,/g,"");
  }else if(text.indexOf(",")!==text.lastIndexOf(",")){
   text=text.replace(/,/g,"");
  }else if(text.indexOf(".")!==text.lastIndexOf(".")){
   text=text.replace(/\./g,"");
  }else{
   text=text.replace(",",".");
  }
  const result=Number(text);
  return Number.isFinite(result)?result:0;
 };

 const money=value=>value.toLocaleString("bg-BG",{maximumFractionDigits:0})+" €";
 const percent=value=>value===null?"—":(value*100).toLocaleString("bg-BG",{maximumFractionDigits:1})+"%";
 const signed=value=>(value>0?"+":"")+value.toLocaleString("bg-BG",{maximumFractionDigits:1});
  const change=(current,previous)=>{
  if(previous===0)return null;
  return current/previous-1;
 };
 const marginDelta=rep=>rep.margin!==null&&rep.marginPY!==null
  ?(rep.margin-rep.marginPY)*100
  :null;

 const reps=new Map(codes.map(code=>[
  code,
  {code,to:0,py:0,gp:0,gpPY:0,rows:0,customers:new Map()}
 ]));

 rows.forEach(row=>{
  const code=String(row[c.owner]??"").trim().replace(/\.0$/,"");
  const rep=reps.get(code);
  if(!rep)return;

  const to=num(row[c.to]);
  const py=num(row[c.py]);
  const gp=num(row[c.gp]);
  const gpPY=num(row[c.gpPY]);

  rep.to+=to;
  rep.py+=py;
  rep.gp+=gp;
  rep.gpPY+=gpPY;
  rep.rows++;

  const id=String(row[c.id]??"").trim().replace(/\.0$/,"");
  if(!id||id==="-")return;

  let customer=rep.customers.get(id);
  if(!customer){
   customer={to:0,py:0};
   rep.customers.set(id,customer);
  }
  customer.to+=to;
  customer.py+=py;
  });

  const companyPortfolioTurnover=new Map();
  let companyTo=0,companyGp=0;
  rows.forEach(row=>{
   const owner=String(row[c.owner]??"").trim().replace(/\.0$/,"");
   if(!owner||owner==="-")return;
   const to=num(row[c.to]);
   const gp=num(row[c.gp]);
   companyTo+=to;
   companyGp+=gp;
   companyPortfolioTurnover.set(owner,(companyPortfolioTurnover.get(owner)||0)+to);
  });
  const companyWeightedMargin=companyTo!==0?companyGp/companyTo:null;
  const averageCompanyTurnover=companyPortfolioTurnover.size?companyTo/companyPortfolioTurnover.size:0;

  const all=[...reps.values()].filter(rep=>selected.includes(rep.code));

 all.forEach(rep=>{
  const customerList=[...rep.customers.values()];

  rep.customerCount=customerList.length;
  rep.active=customerList.filter(x=>x.to>0).length;
  rep.noSales=customerList.filter(x=>x.py>0&&x.to<=0).length;
  rep.declining=customerList.filter(x=>x.to>0&&x.py>0&&x.to<x.py).length;
  rep.growth=change(rep.to,rep.py);
  rep.margin=rep.to!==0?rep.gp/rep.to:null;
  rep.marginPY=rep.py!==0?rep.gpPY/rep.py:null;
 });

 const total=all.reduce((sum,rep)=>({
  to:sum.to+rep.to,
  py:sum.py+rep.py,
  gp:sum.gp+rep.gp,
  gpPY:sum.gpPY+rep.gpPY
 }),{to:0,py:0,gp:0,gpPY:0});

 const customers=new Map();

 all.forEach(rep=>rep.customers.forEach((customer,id)=>{
  if(!customers.has(id)){
   customers.set(id,{to:customer.to,py:customer.py});
  }else{
   const existing=customers.get(id);
   existing.to+=customer.to;
   existing.py+=customer.py;
  }
 }));

 const customerValues=[...customers.values()];
 const active=customerValues.filter(x=>x.to>0).length;
 const noSales=customerValues.filter(x=>x.py>0&&x.to<=0).length;
 const declining=customerValues.filter(x=>x.to>0&&x.py>0&&x.to<x.py).length;
 const totalRows=all.reduce((sum,rep)=>sum+rep.rows,0);

 const section=(title,subtitle)=>{
  const wrap=el("section");
  wrap.style.cssText="margin-top:18px";

  const heading=el("div","wurth-subheading",title);
  heading.style.cssText="margin:0 0 4px;font-size:12px;letter-spacing:.5px";

  wrap.append(heading);

  if(subtitle){
   const note=el("div","wurth-kpi-label",subtitle);
   note.style.cssText="line-height:1.5;margin-bottom:9px;white-space:normal";
   wrap.append(note);
  }

  return wrap;
 };

 const svgNode=(tag,attributes={},text)=>{
  const node=document.createElementNS("http://www.w3.org/2000/svg",tag);
  Object.entries(attributes).forEach(([key,value])=>{
   node.setAttribute(key,String(value));
  });
  if(text!==undefined)node.textContent=String(text);
  return node;
 };

 const makeSvg=(width,height,label)=>{
  const node=svgNode("svg",{
   viewBox:"0 0 "+width+" "+height,
   role:"img",
   "aria-label":label,
   width:"100%",
   height:"auto",
   preserveAspectRatio:"xMidYMid meet"
  });
  node.style.display="block";
  node.style.maxWidth="100%";
  return node;
 };

 const addText=(svg,x,y,text,attributes={})=>{
  svg.append(svgNode("text",{
   x,y,
   fill:"var(--muted)",
   "font-size":11,
   "font-family":"Arial,sans-serif",
   ...attributes
  },text));
 };

 const addRect=(svg,x,y,width,height,fill,rx=4)=>{
  svg.append(svgNode("rect",{x,y,width,height,fill,rx}));
 };

 const chartPanel=title=>{
  const panel=el("div");
  panel.style.cssText="padding:11px;margin-top:10px;border:1px solid var(--border);border-radius:14px;background:var(--surface-2);min-width:0";
  const heading=el("div","wurth-kpi-label",title);
  heading.style.cssText="font-weight:900;letter-spacing:.5px;margin-bottom:8px";
  panel.append(heading);
  return panel;
 };

 const heading=el("div","wurth-subheading","TRADE ЮГ · MANAGEMENT OVERVIEW");
 heading.style.cssText="font-size:12px;font-weight:950;letter-spacing:.8px;margin:4px 0 5px";

  const note=el("div","wurth-kpi-label",
  "Портфейлът се определя по SR_CustBelongTo_Code. SR_Code не се използва за собствеността на клиента."
 );
 note.style.cssText="line-height:1.5;margin-bottom:10px;white-space:normal";

  const selector=el("div");
 selector.style.cssText="padding:10px;margin:8px 0 12px;border:1px solid var(--border);border-radius:12px;background:var(--surface-2)";

 const selectorTitle=el("div","wurth-kpi-label","ФИЛТЪР ПО ТЪРГОВСКИ КОДОВЕ");
 selectorTitle.style.cssText="font-weight:900;margin-bottom:8px";

 const selectorDropdown=el("details");
 selectorDropdown.open=!!selectorOpen;
 selectorDropdown.style.cssText="border:1px solid var(--border);border-radius:9px;background:var(--surface);padding:9px";

 const selectorSummary=el(
  "summary",
  "",
  "Избери кодове · "+selected.length+" от "+codes.length+" избрани"
 );
 selectorSummary.style.cssText="cursor:pointer;font-size:13px;font-weight:850;padding:3px;list-style-position:inside";

  const selectorSearch=el("input");
 selectorSearch.type="search";
 selectorSearch.placeholder="Търси търговски код...";
 selectorSearch.value=String(selectorQuery??"");
 selectorSearch.setAttribute("aria-label","Търси търговски код");
 selectorSearch.style.cssText="width:100%;box-sizing:border-box;margin:10px 0;padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--surface-2);color:var(--text);font-size:16px";

 const selectorActions=el("div");
 selectorActions.style.cssText="display:flex;gap:7px;margin-bottom:9px";

 const selectAll=el("button","btn secondary small","Всички");
 selectAll.type="button";
 selectAll.addEventListener("click",()=>{
  window.wurthAreaManager(container,headers,rows,codes.slice(),false,true,selectorSearch.value);
 });

 const clearSelection=el("button","btn secondary small","Изчисти");
 clearSelection.type="button";
 clearSelection.addEventListener("click",()=>{
  window.wurthAreaManager(container,headers,rows,[],false,true,selectorSearch.value);
 });

 selectorActions.append(selectAll,clearSelection);

 const checkboxes=el("div");
 checkboxes.style.cssText="display:flex;flex-direction:column;gap:5px;max-height:260px;overflow-y:auto;padding:2px";

 codes.forEach(code=>{
  const label=el("label");
  label.dataset.code=code.toLowerCase();
  label.style.cssText="display:flex;align-items:center;gap:9px;padding:8px;border:1px solid var(--border);border-radius:8px;background:var(--surface-2);font-size:13px;font-weight:750";

  const checkbox=el("input");
  checkbox.type="checkbox";
  checkbox.checked=selected.includes(code);
  checkbox.style.cssText="width:17px;height:17px;flex-shrink:0";
  checkbox.addEventListener("change",()=>{
   const next=checkbox.checked
    ?[...selected,code]
    :selected.filter(item=>item!==code);

   window.wurthAreaManager(
    container,
    headers,
    rows,
    next,
    false,
    true,
    selectorSearch.value
   );
  });

  label.append(checkbox,el("span","",code));
  checkboxes.append(label);
 });

  selectorSearch.addEventListener("input",()=>{
  const query=selectorSearch.value.trim().toLowerCase();

  Array.from(checkboxes.children).forEach(label=>{
   label.style.display=label.dataset.code.includes(query)?"flex":"none";
  });
 });

  const initialQuery=String(selectorQuery??"").trim().toLowerCase();

 Array.from(checkboxes.children).forEach(label=>{
  label.style.display=label.dataset.code.includes(initialQuery)?"flex":"none";
 });

 const selectionSummary=el(
  "div",
  "wurth-kpi-label",
  "Избрани портфейли: "+selected.length+" от "+codes.length
 );
 selectionSummary.style.cssText="margin-top:8px";

 const openAnalysis=el(
  "button",
  "btn secondary small",
  "ОТВОРИ АНАЛИЗА · "+selected.length+" КОДА"
 );
 openAnalysis.type="button";
 openAnalysis.disabled=selected.length===0;
 openAnalysis.style.cssText="width:100%;margin-top:10px;background-color:#2563eb;color:#ffffff;border-color:#1d4ed8;font-weight:900";
 openAnalysis.addEventListener("click",()=>{
  if(!selected.length)return;
  window.wurthAreaManager(container,headers,rows,selected.slice(),true);
 });

 selectorDropdown.append(selectorSummary,selectorSearch,selectorActions,checkboxes);
 selector.append(selectorTitle,selectorDropdown,selectionSummary,openAnalysis);

 if(!selected.length){
  container.replaceChildren(
   heading,
   note,
   selector,
   el("div","wurth-empty","Избери поне един търговски код, за да отвориш анализа.")
  );
  return;
 }

 if(!analysisOpen){
  container.replaceChildren(
   heading,
   note,
   selector,
   el("div","wurth-empty","Избрани са "+selected.length+" портфейла. Натисни „ОТВОРИ АНАЛИЗА“, за да заредиш управленския преглед.")
  );
  return;
 }

 const kpis=el("div","wurth-kpi-grid");
 kpis.style.cssText="grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:10px 0";

  const artsYTDIndex=headers.findIndex(h=>String(h).trim().toLowerCase()==="diff arts ytd");
 const artsPYIndex=headers.findIndex(h=>String(h).trim().toLowerCase()==="diff atrs ytd py");

 const selectedOwners=new Set(selected);

 const sumSelectedColumn=index=>{
  if(index<0)return null;

  return rows.reduce((sum,row)=>{
   const owner=String(row[c.owner]??"").trim().replace(/\.0$/,"");
   if(!selectedOwners.has(owner))return sum;
   return sum+num(row[index]);
  },0);
 };

 const artsYTD=sumSelectedColumn(artsYTDIndex);
 const artsPY=sumSelectedColumn(artsPYIndex);

 const activePY=customerValues.filter(x=>x.py>0).length;

 const marginYTD=total.to!==0?total.gp/total.to:null;
 const marginPY=total.py!==0?total.gpPY/total.py:null;

 const marginDelta=marginYTD!==null&&marginPY!==null
  ?(marginYTD-marginPY)*100
  :null;

 const growthText=(current,previous)=>{
  const value=change(current,previous);
  return value===null?"Δ няма база":"Δ "+signed(value*100)+"%";
 };

 const colorForChange=value=>
  value===null?"var(--muted)":value>0?"#28c58a":value<0?"#f06464":"var(--muted)";

 const turnoverGrowth=change(total.to,total.py);
 const gpGrowth=change(total.gp,total.gpPY);
 const artsGrowth=artsYTD!==null&&artsPY!==null
  ?change(artsYTD,artsPY)
  :null;
 const activeGrowth=change(active,activePY);

 const kpiData=[
  {
   label:"ОБОРОТ YTD",
   value:money(total.to),
   detail:"PY: "+money(total.py)+" · "+growthText(total.to,total.py),
   color:colorForChange(turnoverGrowth)
  },
  {
   label:"АРТИКУЛИ YTD",
   value:artsYTD===null?"—":artsYTD.toLocaleString("bg-BG"),
   detail:"PY: "+(artsPY===null?"—":artsPY.toLocaleString("bg-BG"))+" · "+growthText(artsYTD,artsPY),
   color:colorForChange(artsGrowth)
  },
  {
   label:"GP YTD",
   value:money(total.gp),
   detail:"PY: "+money(total.gpPY)+" · "+growthText(total.gp,total.gpPY),
   color:colorForChange(gpGrowth)
  },
  {
   label:"ПРЕТЕГЛЕН GP%",
   value:percent(marginYTD),
   detail:"PY: "+percent(marginPY)+" · Δ "+(marginDelta===null?"няма база":(marginDelta>0?"+":"")+marginDelta.toLocaleString("bg-BG",{maximumFractionDigits:1})+" п.п."),
   color:colorForChange(marginDelta)
  },
  {
   label:"УНИКАЛНИ КЛИЕНТИ",
   value:customerValues.length.toLocaleString("bg-BG"),
   detail:"С оборот YTD: "+active.toLocaleString("bg-BG")+" · PY: "+activePY.toLocaleString("bg-BG"),
   color:"var(--muted)"
  },
  {
   label:"АКТИВНИ КЛИЕНТИ",
   value:active.toLocaleString("bg-BG"),
   detail:"PY: "+activePY.toLocaleString("bg-BG")+" · "+growthText(active,activePY),
   color:colorForChange(activeGrowth)
  },
  {
   label:"КЛИЕНТИ СЪС СПАД",
   value:declining.toLocaleString("bg-BG"),
   detail:"YTD оборотът е под PY",
   color:declining>0?"#f0a43c":"#28c58a"
  },
  {
   label:"БЕЗ ТЕКУЩ ОБОРОТ",
   value:noSales.toLocaleString("bg-BG"),
   detail:"Имат оборот PY, нямат YTD",
   color:noSales>0?"#f06464":"#28c58a"
  }
 ];

 kpiData.forEach(item=>{
  const card=el("div","wurth-kpi");
  card.style.cssText="min-width:0;padding:11px;border-radius:13px;border-color:var(--border);background:var(--surface-2);border-left:3px solid "+item.color;

  const labelNode=el("span","wurth-kpi-label",item.label);
  labelNode.style.cssText="display:block;font-size:9px;font-weight:850;letter-spacing:.3px;margin-bottom:5px";

  const valueNode=el("strong","wurth-kpi-value",item.value);
  valueNode.style.cssText="display:block;font-size:clamp(15px,3.8vw,21px);line-height:1.2;overflow-wrap:anywhere;color:"+item.color;

  const detailNode=el("span","wurth-kpi-label",item.detail);
  detailNode.style.cssText="display:block;font-size:9px;font-weight:750;line-height:1.4;margin-top:7px;overflow-wrap:anywhere";

  card.append(labelNode,valueNode,detailNode);
  kpis.append(card);
 });

 const turnoverSection=section(
  "01 · TEAM PERFORMANCE",
  "Сравнение на оборота YTD спрямо предходния период PY. Синьо – YTD; сиво – PY."
 );

  const turnoverPanel=chartPanel("ОБОРОТ ПО ПОРТФЕЙЛ · EUR");
 const maxTurnover=Math.max(1,...all.flatMap(rep=>[rep.to,rep.py]));

 all.forEach(rep=>{
  const card=el("div");
  card.style.cssText="padding:14px;margin:9px 0;border:1px solid var(--border);border-radius:14px;background:var(--surface);min-width:0";

  const header=el("div");
  header.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px";

  const title=el("strong","", "ТЪРГОВЕЦ "+rep.code);
  title.style.cssText="font-size:16px;font-weight:950;letter-spacing:.3px";

  const growthColor=rep.growth===null?"var(--muted)":rep.growth>=0?"#28c58a":"#f06464";
  const growthBadge=el("span","",rep.growth===null?"НЯМА БАЗА":signed(rep.growth*100)+"%");
  growthBadge.style.cssText="flex:0 0 auto;padding:6px 10px;border-radius:999px;background:var(--surface-2);color:"+growthColor+";font-size:14px;font-weight:950";

  header.append(title,growthBadge);

  const addTurnoverRow=(label,value,color)=>{
   const row=el("div");
   row.style.cssText="margin-top:9px";

   const line=el("div");
   line.style.cssText="display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:6px";

   const caption=el("span","",label);
   caption.style.cssText="font-size:12px;color:var(--muted);font-weight:800";

   const amount=el("strong","",money(value));
   amount.style.cssText="font-size:15px;color:var(--text);font-weight:950;text-align:right";

   const track=el("div");
   track.style.cssText="height:12px;width:100%;overflow:hidden;border-radius:999px;background:var(--surface-2)";

   const fill=el("div");
   fill.style.cssText="height:100%;width:"+Math.max(0,Math.min(100,value/maxTurnover*100))+"%;border-radius:999px;background:"+color;

   track.append(fill);
   line.append(caption,amount);
   row.append(line,track);
   card.append(row);
  };

    card.append(header);
  addTurnoverRow("ТЕКУЩ ОБОРОТ · YTD",rep.to,"#258bff");
  addTurnoverRow("ПРЕДХОДЕН ПЕРИОД · PY",rep.py,"#77869a");

  const delta=rep.to-rep.py;
  const deltaLine=el("div");
  deltaLine.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:12px;padding-top:9px;border-top:1px solid var(--border)";
  const deltaLabel=el("span","","РАЗЛИКА YTD СПРЯМО PY");
  deltaLabel.style.cssText="font-size:11px;color:var(--muted);font-weight:850";
  const deltaValue=el("strong","",(delta>0?"+":delta<0?"−":"")+money(Math.abs(delta)));
  deltaValue.style.cssText="font-size:15px;font-weight:950;color:"+(delta>0?"var(--good)":delta<0?"var(--danger)":"var(--muted)");
  deltaLine.append(deltaLabel,deltaValue);
  card.append(deltaLine);
  turnoverPanel.append(card);
 });

  const turnoverLegend=el("div","wurth-kpi-label","Синя лента – YTD · Сива лента – PY. Дължината е спрямо най-високата стойност сред избраните портфейли.");
 turnoverLegend.style.cssText="margin-top:9px;line-height:1.5;white-space:normal";
 turnoverPanel.append(turnoverLegend);
 turnoverSection.append(turnoverPanel);

 const matrixSection=section(
  "02 · GROWTH & PROFITABILITY",
  "Мобилен изглед на ръста на оборота и промяната в GP%. Зеленото показва подобрение, червеното – понижение."
 );

 const matrixPanel=chartPanel("РАСТЕЖ И РЕНТАБИЛНОСТ ПО ПОРТФЕЙЛИ");
 const matrixData=all.filter(rep=>rep.growth!==null&&marginDelta(rep)!==null);
  const maxGrowth=Math.max(1,...matrixData.map(rep=>Math.abs(rep.growth*100)));
  const maxMargin=Math.max(1,...matrixData.map(rep=>Math.abs(marginDelta(rep))));
  const selectedWeightedMargin=companyWeightedMargin;
 const averageTurnover=averageCompanyTurnover;

 const makeDeltaBar=(value,max,color)=>{
  const track=el("div");
  track.style.cssText="position:relative;height:10px;width:100%;overflow:hidden;border-radius:999px;background:var(--surface-2)";

  const center=el("span");
  center.style.cssText="position:absolute;z-index:1;left:50%;top:0;bottom:0;width:1px;background:var(--muted)";

  const width=Math.max(1,Math.min(50,Math.abs(value)/max*50));
  const fill=el("span");
  fill.style.cssText="position:absolute;top:0;bottom:0;width:"+width+"%;left:"+(value>=0?50:50-width)+"%;border-radius:999px;background:"+color;

  track.append(fill,center);
  return track;
 };

 if(matrixData.length){
  matrixData.forEach(rep=>{
   const growth=rep.growth*100;
   const delta=marginDelta(rep);
   const growthColor=growth>0?"#28c58a":growth<0?"#f06464":"#77869a";
   const marginColor=delta>0?"#28c58a":delta<0?"#f06464":"#77869a";
   const status=growth>=0&&delta>=0
    ?"ОБОРОТ И GP% СЕ ПОДОБРЯВАТ"
    :growth<0&&delta<0
     ?"СПАД НА ОБОРОТА И GP%"
     :growth>=0
      ?"РЪСТ С НАТИСК ВЪРХУ GP%"
      :"СПАД НА ОБОРОТА, GP% СЕ ПОДОБРЯВА";
   const statusColor=growth>=0&&delta>=0?"#28c58a":growth<0&&delta<0?"#f06464":"#e0a33b";

   const card=el("div");
   card.style.cssText="padding:14px;margin:9px 0;border:1px solid var(--border);border-radius:14px;background:var(--surface);min-width:0";

   const header=el("div");
   header.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px";

   const title=el("strong","", "ТЪРГОВЕЦ "+rep.code);
   title.style.cssText="font-size:16px;font-weight:950";

   const statusNode=el("span","",status);
   statusNode.style.cssText="max-width:68%;padding:5px 8px;border-radius:8px;background:var(--surface-2);color:"+statusColor+";font-size:9px;font-weight:950;text-align:right;line-height:1.35";

   header.append(title,statusNode);

   const addMetric=(label,value,max,color,suffix)=>{
    const metric=el("div");
    metric.style.cssText="margin-top:11px";

    const line=el("div");
    line.style.cssText="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px";

    const caption=el("span","",label);
    caption.style.cssText="font-size:12px;color:var(--muted);font-weight:800";

    const amount=el("strong","",signed(value)+suffix);
    amount.style.cssText="font-size:18px;font-weight:950;color:"+color+";text-align:right";

    line.append(caption,amount);
    metric.append(line,makeDeltaBar(value,max,color));
    card.append(metric);
   };

      card.append(header);
   addMetric("ПРОМЯНА НА ОБОРОТА",growth,maxGrowth,growthColor,"%");
   addMetric("ПРОМЯНА НА GP%",delta,maxMargin,marginColor," п.п.");

   const benchmarkGap=rep.margin!==null&&selectedWeightedMargin!==null
    ?(rep.margin-selectedWeightedMargin)*100
    :null;
   const benchmarkLine=el("div","","GP% YTD: "+percent(rep.margin)+" · среднопретеглен GP% на фирмата: "+percent(selectedWeightedMargin)+" · разлика: "+(benchmarkGap===null?"—":signed(benchmarkGap)+" п.п."));
   benchmarkLine.style.cssText="margin-top:11px;font-size:11px;line-height:1.5;color:var(--muted);white-space:normal";
   card.append(benchmarkLine);

   if(rep.to>averageTurnover&&benchmarkGap!==null&&benchmarkGap<0){
    const warning=el("div","","ВИСОК ОБОРОТ · GP% ПОД СРЕДНОТО");
    warning.style.cssText="display:inline-block;margin-top:8px;padding:6px 9px;border-radius:8px;background:rgba(224,163,59,.13);color:#e0a33b;font-size:10px;font-weight:950;line-height:1.4";
    card.append(warning);
   }
   matrixPanel.append(card);
  });
 }else{
  const empty=el("div","wurth-empty","Няма достатъчно сравними данни за ръста и GP%.");
  matrixPanel.append(empty);
 }

 const matrixLegend=el("div","wurth-kpi-label","Средата на лентата е нулата. Отместване надясно означава подобрение, наляво – понижение.");
 matrixLegend.style.cssText="margin-top:9px;line-height:1.5;white-space:normal";
 matrixPanel.append(matrixLegend);
 matrixSection.append(matrixPanel);

 const healthSection=section(
  "03 · CUSTOMER HEALTH",
  "Състояние на клиентската база според оборота YTD и PY."
 );

 const healthPanel=chartPanel("КЛИЕНТСКО ПОРТФОЛИО");
 const healthGrid=el("div");
 healthGrid.style.cssText="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px";

 [
  ["АКТИВНИ",active,"#28c58a"],
  ["СЪС СПАД",declining,"#f0b547"],
  ["БЕЗ ОБОРОТ",noSales,"#f06464"]
 ].forEach(([label,value,color])=>{
  const item=el("div");
  item.style.cssText="min-width:0;padding:10px 6px;border:1px solid var(--border);border-radius:10px;background:var(--surface);text-align:center";

  const number=el("strong","wurth-kpi-value",value.toLocaleString("bg-BG"));
  number.style.cssText="font-size:20px;color:"+color;

  const caption=el("span","wurth-kpi-label",label);
  caption.style.cssText="font-size:8px;font-weight:900";

  item.append(number,caption);
  healthGrid.append(item);
 });

 const healthNote=el("div","wurth-kpi-label",
  "„Със спад“ включва клиенти с положителен YTD оборот, който е по-нисък от PY. „Без оборот“ включва клиенти с положителен PY и нулев или отрицателен YTD."
 );
 healthNote.style.cssText="margin-top:9px;line-height:1.5;white-space:normal";

 healthPanel.append(healthGrid,healthNote);
 healthSection.append(healthPanel);

 const insightsSection=section(
  "04 · MANAGEMENT INSIGHTS",
  "Автоматични сигнали, изчислени от заредения клиентски отчет."
 );

 const insights=el("div","wurth-metric-list");
 insights.style.cssText="gap:7px";

 const addInsight=(title,detail,tone)=>{
  const item=el("div");
  const color=tone==="danger"?"var(--danger)":tone==="warn"?"var(--warn)":"var(--good)";
  item.style.cssText="padding:10px;border:1px solid var(--border);border-left:3px solid "+color+";border-radius:10px;background:var(--surface-2)";

  const heading=el("div","wurth-metric-name",title);
  heading.style.cssText="font-weight:900";

  const description=el("div","wurth-kpi-label",detail);
  description.style.cssText="margin-top:4px;line-height:1.5;white-space:normal";

  item.append(heading,description);
  insights.append(item);
 };

  const decliningReps=all.filter(rep=>rep.growth!==null&&rep.growth<0)
  .sort((a,b)=>a.growth-b.growth);

 const turnoverLosses=all.filter(rep=>rep.py>rep.to&&rep.py>0)
  .sort((a,b)=>(a.to-a.py)-(b.to-b.py));

 const marginRisk=all.filter(rep=>marginDelta(rep)!==null&&marginDelta(rep)<-0.5)
  .sort((a,b)=>marginDelta(a)-marginDelta(b));

 const noSalesReps=all.filter(rep=>rep.noSales>0)
  .sort((a,b)=>b.noSales-a.noSales);

 const turnoverWinners=all.filter(rep=>rep.to>rep.py&&rep.py>0)
  .sort((a,b)=>(b.to-b.py)-(a.to-a.py));

 const marginLeaders=all.filter(rep=>rep.margin!==null&&companyWeightedMargin!==null&&rep.margin>companyWeightedMargin)
  .sort((a,b)=>b.margin-a.margin);

 if(decliningReps.length){
  const rep=decliningReps[0];
  addInsight(
   "Най-голям относителен спад · "+rep.code,
   "Оборотът е "+signed(rep.growth*100)+"% спрямо PY. Провери клиентите с най-голям отрицателен принос.",
   "danger"
  );
 }

 if(turnoverLosses.length){
  const rep=turnoverLosses[0];
  addInsight(
   "Най-голяма загуба на оборот · "+rep.code,
   "YTD оборотът е с "+money(rep.py-rep.to)+" под PY. Това е най-голямото абсолютно намаление сред избраните портфейли.",
   "danger"
  );
 }

 if(marginRisk.length){
  const rep=marginRisk[0];
  addInsight(
   "Най-силен натиск върху GP% · "+rep.code,
   "Промяна на GP%: "+signed(marginDelta(rep))+" процентни пункта спрямо PY.",
   "warn"
  );
 }

 if(noSalesReps.length){
  const rep=noSalesReps[0];
  addInsight(
   "Клиенти без текущ оборот · "+rep.code,
   rep.noSales+" клиента с положителен PY оборот нямат положителен YTD оборот.",
   "warn"
  );
 }

 if(turnoverWinners.length){
  const rep=turnoverWinners[0];
  addInsight(
   "Най-голям положителен принос · "+rep.code,
   "Оборотът е нараснал с "+money(rep.to-rep.py)+" спрямо PY ("+signed(rep.growth*100)+"%).",
   "good"
  );
 }

 if(marginLeaders.length){
  const rep=marginLeaders[0];
  addInsight(
   "GP% над фирменото ниво · "+rep.code,
   "GP% YTD: "+percent(rep.margin)+" · фирмено среднопретеглено ниво: "+percent(companyWeightedMargin)+" · преднина: "+signed((rep.margin-companyWeightedMargin)*100)+" п.п.",
   "good"
  );
 }

 if(!insights.childElementCount){
  addInsight(
   "Няма отчетени негативни сигнали",
   "По наличните показатели не са открити спадове на оборота или съществено понижение на GP%.",
   "good"
  );
 }

 insightsSection.append(insights);

   const teamSection=el("details");
 teamSection.style.cssText="margin-top:18px;border:1px solid var(--border);border-radius:12px;padding:11px;background:var(--surface-2)";

 const teamSummary=el("summary","wurth-subheading","05 · PORTFOLIO DETAILS");
 teamSummary.style.cssText="cursor:pointer;margin:0;font-size:12px;letter-spacing:.5px;font-weight:950";

 const teamNote=el("div","wurth-kpi-label","Подробни резултати за избраните портфейли. Можеш да търсиш и сортираш.");
 teamNote.style.cssText="line-height:1.5;margin-top:8px;white-space:normal";

 teamSection.append(teamSummary,teamNote);

 const controls=el("div");
 controls.style.cssText="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:7px;margin:8px 0";

 const search=el("input");
 search.type="search";
 search.placeholder="Търси код...";
 search.setAttribute("aria-label","Търси търговец по код");
   search.style.cssText="width:100%;min-width:0;padding:10px;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);color:var(--text);font-size:16px";

 const sort=el("select");
 sort.setAttribute("aria-label","Сортиране на търговците");
 sort.style.cssText=search.style.cssText;

 [
  ["to","Оборот"],
  ["growth","Ръст %"],
  ["gp","GP"],
  ["margin","GP%"],
  ["customers","Клиенти"]
 ].forEach(([value,label])=>{
  const option=el("option","",label);
  option.value=value;
  sort.append(option);
 });

 controls.append(search,sort);

 const list=el("div","wurth-metric-list");

 const render=()=>{
  const query=search.value.trim().toLowerCase();
  const key=sort.value;

  const filtered=all.filter(rep=>rep.code.toLowerCase().includes(query));

  filtered.sort((left,right)=>{
   if(key==="growth")return (right.growth??-Infinity)-(left.growth??-Infinity);
   if(key==="gp")return right.gp-left.gp;
   if(key==="margin")return (right.margin??-Infinity)-(left.margin??-Infinity);
   if(key==="customers")return right.customerCount-left.customerCount;
   return right.to-left.to;
  });

  list.replaceChildren();

  if(!filtered.length){
   list.append(el("div","wurth-empty","Няма намерен търговец."));
   return;
  }

  filtered.forEach(rep=>{
   const card=el("div","wurth-metric-row");
   card.style.cssText="display:block;padding:11px;border:1px solid var(--border);border-radius:12px;background:var(--surface-2)";

   const title=el("div","wurth-metric-name","ТЪРГОВЕЦ "+rep.code);
   title.style.cssText="font-weight:950;font-size:12px;margin-bottom:7px";

   const turnover=el("div","wurth-kpi-label",
    "Оборот YTD "+money(rep.to)+
    " · PY "+money(rep.py)+
    " · Δ "+(rep.growth===null?"—":signed(rep.growth*100)+"%")
   );
   turnover.style.cssText="line-height:1.6;white-space:normal";

   const profit=el("div","wurth-kpi-label",
    "GP YTD "+money(rep.gp)+
    " · PY "+money(rep.gpPY)+
    " · GP% "+percent(rep.margin)+
    " · PY "+percent(rep.marginPY)
   );
   profit.style.cssText="line-height:1.6;white-space:normal;margin-top:3px";

   const delta=marginDelta(rep);
   const marginInfo=el("div","wurth-kpi-label",
    "Промяна GP%: "+(delta===null?"—":signed(delta)+" п.п.")
   );
   marginInfo.style.cssText="line-height:1.6;white-space:normal;margin-top:3px";

   const clientInfo=el("div","wurth-kpi-label",
    "Клиенти "+rep.customerCount+
    " · активни "+rep.active+
    " · със спад "+rep.declining+
    " · без оборот "+rep.noSales
   );
   clientInfo.style.cssText="line-height:1.6;white-space:normal;margin-top:3px";

   card.append(title,turnover,profit,marginInfo,clientInfo);
   list.append(card);
  });
 };

 search.addEventListener("input",render);
 sort.addEventListener("change",render);

 teamSection.append(controls,list);

  const footer=el("div","wurth-kpi-label",
  "Обхват: търговски кодове "+selected.join(", ")+" · "+
  customerValues.length+" уникални клиентски ID · "+
  totalRows+" отчетни реда. Данните са от текущия клиентски отчет."
 );
 footer.style.cssText="margin-top:12px;line-height:1.5;white-space:normal";

 const limitation=el("div","wurth-kpi-label",
  "Методологична бележка: отчетът съдържа YTD и PY обобщения, а не месечна история. Поради това таблото не показва измислена месечна динамика."
 );
 limitation.style.cssText="margin-top:6px;line-height:1.5;white-space:normal";

    container.replaceChildren(
  heading,
  note,
  selector,
  kpis,
  turnoverSection,
  matrixSection,
  healthSection,
  insightsSection,
  teamSection,
  footer,
  limitation
 );

 render();
};
