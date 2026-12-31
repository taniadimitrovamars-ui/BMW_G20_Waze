"use strict";

window.wurthFocus=function(groups,avgGp){
 const KEY="wurth_focus_v1",MAX=10;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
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
 try{const saved=JSON.parse(localStorage.getItem(KEY)||"[]");if(Array.isArray(saved))list=saved;}catch{}
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(list));}catch{}};

 const BASE="wurth_base_v1";
 let base=null;
 try{const b=JSON.parse(localStorage.getItem(BASE)||"null");if(b&&b.to)base=b;}catch{}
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
  if(!name||list.some(f=>f.name===name))return;
  if(list.length>=MAX){alert("Вече има "+MAX+" фокус групи. Премахни някоя.");return;}
  list.push({name,pct:""});
  save();draw();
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

  const info=el("div","wurth-kpi-label",base?"База за целите: отчетът, запазен на "+base.date:"Няма запазена база. Целите се смятат от заредения отчет.");
  info.style.margin="0 0 6px";
  const keep=button(base?"Смени базата с този отчет":"Запази този отчет като база",()=>{
   if(base&&!confirm("Да заменя ли запазената база? Целите ще се преизчислят."))return;
   base={date:new Date().toLocaleDateString("bg-BG"),to:Object.fromEntries(groups.map(g=>[g.name,g.to]))};
   try{localStorage.setItem(BASE,JSON.stringify(base));}catch{alert("Базата не можа да се запази.");}
   draw();
  });
  keep.style.marginBottom="8px";
  box.append(info,keep);

  const select=el("select");
  select.append(el("option","","＋ Добави група..."));
  groups.map(g=>g.name).sort((a,b)=>a.localeCompare(b,"bg")).forEach(name=>{
   const o=el("option","",name);o.value=name;select.append(o);
  });
  select.addEventListener("change",()=>add(select.value));

  const search=el("input");
  search.type="search";
  search.placeholder="🔍 Търси група...";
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
    input.addEventListener("input",()=>{f.pct=input.value;save();goal.textContent=goalText(g,f.pct);});
    c.append(input,goal);
   }
   c.append(button("Премахни",()=>{list.splice(i,1);save();draw();}));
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
 const c={name:col("ProductFamily"),to:col("TO YTD"),py:col("TO YTD PY"),gp:col("GP(PFEP) YTD"),cust:col("Dev Cust")};
 if(col("CustomerId")>=0&&col("SR_CustBelongTo_Code")>=0){window.wurthReps?.(container,headers,rows);return;}
 if(c.name<0||c.to<0||c.py<0||c.gp<0)return;

 const num=v=>{
  if(typeof v==="number")return v;
  const n=Number(String(v??"").replace(/[\s\u00a0€]/g,"").replace(",","."));
  return Number.isFinite(n)?n:0;
 };
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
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

 const kpis=el("div","wurth-answer-facts");
 kpis.style.margin="13px 0";
 [["Оборот YTD",money(to)],["Ръст спрямо предходна година",py?signed(to/py-1,pct):"—"],["GP YTD",money(gp)],["GP%",pct(to?gp/to:null)]].forEach(([label,value])=>{
  const card=el("div","wurth-kpi");
  const strong=el("strong","wurth-kpi-value",value);
  strong.style.fontSize="17px";
  card.append(el("span","wurth-kpi-label",label),strong);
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
  try{const saved=JSON.parse(localStorage.getItem("wurth_focus_v1")||"[]");if(Array.isArray(saved))focus=saved;}catch{}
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

 const pick=(filter,sort,count)=>groups.filter(filter).sort(sort).slice(0,count);

 section("Топ 10 групи по оборот",pick(g=>g.to>0,(a,b)=>b.to-a.to,10),g=>g.to,g=>money(g.to),"var(--accent)");
 section("Най-голям спад в оборота",pick(g=>g.diff<0,(a,b)=>a.diff-b.diff,5),g=>g.diff,g=>money(g.diff),"var(--danger)");
 section("Най-голям ръст в оборота",pick(g=>g.diff>0,(a,b)=>b.diff-a.diff,5),g=>g.diff,g=>signed(g.diff,money),"var(--good)");
 section("Най-голям спад на клиенти",pick(g=>g.cust<0,(a,b)=>a.cust-b.cust,5),g=>g.cust,g=>g.cust+" клиента","var(--warn)");

 container.prepend(box);
};

window.wurthReps=function(container,headers,rows){
 const col=name=>headers.findIndex(h=>String(h).trim().toLowerCase()===name.toLowerCase());
 const c={rep:col("SR_CustBelongTo_Code"),id:col("CustomerId"),name:col("CustomerName"),to:col("TO YTD"),py:col("TO YTD PY"),gp:col("GP(PFEP) YTD")};
 if(Object.values(c).some(i=>i<0))return;
 const num=v=>typeof v==="number"?v:Number(String(v??"").replace(/[\s\u00a0€]/g,"").replace(",","."))||0;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const money=v=>v.toLocaleString("bg-BG",{maximumFractionDigits:0})+" €";
 const signed=v=>(v>0?"+":"")+money(v);
 const pct=(a,b)=>b>0?(a/b*100).toLocaleString("bg-BG",{maximumFractionDigits:1})+"%":"—";

 const reps=new Map();
 rows.forEach(r=>{
  const code=String(r[c.rep]??"").trim()||"-";
  let rep=reps.get(code);
  if(!rep){rep={code,to:0,py:0,gp:0,customers:new Map()};reps.set(code,rep);}
  const to=num(r[c.to]),py=num(r[c.py]);
  rep.to+=to;rep.py+=py;rep.gp+=num(r[c.gp]);
  const id=String(r[c.id]??"").trim();
  if(!id||id==="-")return;
  let cu=rep.customers.get(id);
  if(!cu){cu={id,name:String(r[c.name]??""),to:0,py:0};rep.customers.set(id,cu);}
  cu.to+=to;cu.py+=py;
 });
 const all=[...reps.values()].filter(r=>r.to||r.py);
 all.forEach(r=>{
  const list=[...r.customers.values()];
  r.diff=r.to-r.py;
  r.active=list.filter(x=>x.to>0).length;
  r.lost=list.filter(x=>x.py>0&&x.to<=0).length;
 });

 const box=el("div");
 const search=el("input");
 search.type="search";search.placeholder="🔍 Код на търговец...";
 const sort=el("select");
 [["to","По оборот"],["diff","Най-голям спад първо"],["lost","Най-много клиенти без продажби"]].forEach(([value,label])=>{
  const o=el("option","",label);o.value=value;sort.append(o);
 });
 sort.value="to";
 const out=el("div","wurth-metric-list");
 out.style.marginTop="8px";

 let limit=15;
 const more=el("button","btn secondary small");
 more.type="button";
 more.style.cssText="width:100%;margin-top:8px";
 more.addEventListener("click",()=>{limit=limit<all.length?all.length:15;draw();});

 const draw=()=>{
  const q=search.value.trim().toLowerCase();
  more.textContent=limit<all.length?"Покажи всички "+all.length:"Покажи само 15";
  const items=all.filter(r=>r.code.toLowerCase().includes(q))
   .sort((a,b)=>sort.value==="diff"?a.diff-b.diff:sort.value==="lost"?b.lost-a.lost:b.to-a.to)
   .slice(0,limit);
  out.replaceChildren(...items.map(r=>{
   const card=el("div","wurth-metric-row");
   card.style.display="block";
   const facts=el("div","wurth-kpi-label",money(r.to)+" · "+signed(r.diff)+" ("+pct(r.diff,r.py)+") · GP "+pct(r.gp,r.to)+" · активни "+r.active+" · без продажби "+r.lost);
   facts.style.margin="4px 0 6px";
   const details=el("div");
   const button=el("button","btn secondary small","Клиенти с най-голям спад");
   button.type="button";
   let open=false;
   button.addEventListener("click",()=>{
    open=!open;
    const drop=[...r.customers.values()].filter(x=>x.to<x.py).sort((a,b)=>(a.to-a.py)-(b.to-b.py)).slice(0,10);
    details.replaceChildren(...(open?drop.map(x=>el("div","wurth-kpi-label",x.name+": "+signed(x.to-x.py)+" (сега "+money(x.to)+")")):[]));
   });
   card.append(el("div","wurth-metric-name","Търговец "+r.code),facts,button,details);
   return card;
  }));
 };
 search.addEventListener("input",draw);
 sort.addEventListener("change",draw);
 box.append(el("div","wurth-subheading","По търговци · "+all.length+" кода"),search,sort,out,more);
 draw();
 container.prepend(box);
};
