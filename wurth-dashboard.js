"use strict";

window.wurthDashboard=function(container,headers,rows){
 const col=name=>headers.findIndex(h=>String(h).trim().toLowerCase()===name.toLowerCase());
 const c={name:col("ProductFamily"),to:col("TO YTD"),py:col("TO YTD PY"),gp:col("GP(PFEP) YTD"),cust:col("Dev Cust")};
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
  cust:c.cust<0?0:num(r[c.cust])
 })).filter(g=>g.name&&g.name.toLowerCase()!=="noproductfamily");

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

 const pick=(filter,sort,count)=>groups.filter(filter).sort(sort).slice(0,count);

 section("Топ 10 групи по оборот",pick(g=>g.to>0,(a,b)=>b.to-a.to,10),g=>g.to,g=>money(g.to),"var(--accent)");
 section("Най-голям спад в оборота",pick(g=>g.diff<0,(a,b)=>a.diff-b.diff,5),g=>g.diff,g=>money(g.diff),"var(--danger)");
 section("Най-голям ръст в оборота",pick(g=>g.diff>0,(a,b)=>b.diff-a.diff,5),g=>g.diff,g=>signed(g.diff,money),"var(--good)");
 section("Най-голям спад на клиенти",pick(g=>g.cust<0,(a,b)=>a.cust-b.cust,5),g=>g.cust,g=>g.cust+" клиента","var(--warn)");

 container.prepend(box);
};
