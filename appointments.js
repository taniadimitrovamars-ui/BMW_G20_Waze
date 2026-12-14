"use strict";

/* ==========================================
   M-GARAGE PRO
   APPOINTMENTS MODULE · ЧАСОВЕ И СРЕЩИ
   Version: 1.0
   Данни: localStorage "mgu_appointments_v1" (само на устройството)
   Не променя mgu_cars, Cloud Sync и останалите ключове
========================================== */

(function(){
const KEY="mgu_appointments_v1";
const CATS=[
 {id:"Фризьор",icon:"✂️"},
 {id:"Зъболекар",icon:"🦷"},
 {id:"Други",icon:"📌"}
];
const state={items:[],cat:"Фризьор",filter:"Фризьор",editingId:""};
const $=id=>document.getElementById(id);
const toast=(t,tone)=>{if(typeof window.showToast==="function")window.showToast(t,tone||"");};
const str=(v,max)=>String(v??"").trim().slice(0,max);
const uid=()=>crypto.randomUUID?crypto.randomUUID():"a-"+Date.now()+"-"+Math.random().toString(16).slice(2);
const pad=n=>String(n).padStart(2,"0");
const isoLocal=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const todayIso=()=>isoLocal(new Date());
const dotDate=iso=>{const p=String(iso||"").split("-");return p.length===3?p[2]+"."+p[1]+"."+p[0]:"не е зададена";};

function parseIso(iso){
 const m=String(iso||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if(!m)return null;
 const y=+m[1],mo=+m[2],d=+m[3];
 const dt=new Date(y,mo-1,d,12,0,0);
 return dt.getFullYear()===y&&dt.getMonth()===mo-1&&dt.getDate()===d?dt:null;
}
function cleanItem(a){
 const o=a&&typeof a==="object"?a:{};
 const date=parseIso(o.date)?o.date:"";
 const time=/^([01]\d|2[0-3]):[0-5]\d$/.test(o.time||"")?o.time:"";
 return{
  id:str(o.id,100)||uid(),
  category:CATS.some(c=>c.id===o.category)?o.category:"Други",
  date,time,
  title:str(o.title,80),
  note:str(o.note,300),
  createdAt:str(o.createdAt,40)||new Date().toISOString()
 };
}
const sortKey=a=>(a.date||"9999-12-31")+"T"+(a.time||"99:99");
const bySoonest=(a,b)=>sortKey(a).localeCompare(sortKey(b));
function stamp(a){
 const d=parseIso(a.date);if(!d)return Infinity;
 const m=(a.time||"23:59").split(":");
 d.setHours(+m[0],+m[1],0,0);return d.getTime();
}
const isPast=a=>stamp(a)<Date.now();

function load(){
 try{
  const raw=JSON.parse(localStorage.getItem(KEY)||"[]");
  state.items=(Array.isArray(raw)?raw:[]).slice(0,500).map(cleanItem).filter(a=>a.date).sort(bySoonest);
 }catch(e){state.items=[];console.error("M-GARAGE APPOINTMENTS:",e);}
}
function save(){
 state.items.sort(bySoonest);
 try{localStorage.setItem(KEY,JSON.stringify(state.items));return true;}
 catch(e){toast("Часовете не можаха да се запазят (няма място в паметта).","danger");return false;}
}

/* ===== КАЛЕНДАР (.ics с аларма) ===== */
function buildIcs(a){
 const d=parseIso(a.date);
 const ymd=d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate());
 const esc=s=>String(s||"").replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
 const tm=/^(\d{2}):(\d{2})$/.exec(a.time||"");
 let start,end,trigger;
 if(tm){
  const hh=+tm[1];
  const endH=hh>=23?"23":pad(hh+1),endM=hh>=23?"59":tm[2];
  start="DTSTART:"+ymd+"T"+tm[1]+tm[2]+"00";
  end="DTEND:"+ymd+"T"+endH+endM+"00";
  trigger="TRIGGER:-PT1H";
 }else{
  const n=new Date(d.getTime()+86400000);
  start="DTSTART;VALUE=DATE:"+ymd;
  end="DTEND;VALUE=DATE:"+n.getFullYear()+pad(n.getMonth()+1)+pad(n.getDate());
  trigger="TRIGGER:-PT15H";
 }
 const title=(a.title?a.category+": "+a.title:"Час за "+a.category)+(a.time?" в "+a.time:"");
 const desc="Записан час ("+a.category+")"+(a.title?" — "+a.title:"")+" на "+dotDate(a.date)+(a.time?" в "+a.time:"")+"."+(a.note?" Бележка: "+a.note:"");
 const stampUtc=new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z";
 const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//M-GARAGE PRO//Appointments//BG","CALSCALE:GREGORIAN","BEGIN:VEVENT",
  "UID:"+String(a.id).replace(/[^A-Za-z0-9._-]/g,"")+"@m-garage-pro","DTSTAMP:"+stampUtc,start,end,
  "SUMMARY:"+esc(title),"DESCRIPTION:"+esc(desc),
  "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+esc(title),trigger,"END:VALARM","END:VEVENT","END:VCALENDAR"];
 return{ics:lines.join("\r\n")+"\r\n",title,fileDate:a.date};
}
function addToCalendar(a){
 if(!a||!parseIso(a.date)){toast("Избери дата за часа, за да го добавиш в календара.","warn");return;}
 const {ics,title}=buildIcs(a);
 const summary=title+" ("+dotDate(a.date)+")";
 try{
  const blob=new Blob([ics],{type:"text/calendar;charset=utf-8"});
  const url=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=url;link.download="M-GARAGE-chas-"+a.date+".ics";
  document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
  if(navigator.clipboard)navigator.clipboard.writeText(summary).catch(()=>{});
  toast("Календарният файл с аларма е подготвен. Ако iPhone го блокира, текстът е копиран.","good");
 }catch(e){
  if(navigator.clipboard)navigator.clipboard.writeText(summary).catch(()=>{});
  toast("Добави ръчно в Календара: "+summary+" (текстът е копиран).","warn");
 }
}

/* ===== СТИЛОВЕ ===== */
const css=document.createElement("style");
css.textContent=`
.ap-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
.ap-count{font-size:10px;font-weight:900;padding:4px 9px;border-radius:999px;background:var(--surface-3);color:var(--muted)}
.ap-cats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}
.ap-cat-card{min-width:0;background:var(--surface-2);border:1px solid var(--border);border-radius:14px;padding:8px;display:flex;flex-direction:column;gap:7px}
.ap-cat-card.active{border-color:var(--accent);background:var(--accent-soft)}
.ap-cat{width:100%;min-height:54px;border:0;background:transparent;color:var(--text);border-radius:9px;padding:5px 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center}
.ap-cat b{font-size:13px;line-height:1.2}
.ap-cat span{font-size:11px;color:var(--muted)}
.ap-cat-card.active .ap-cat span{color:var(--accent)}
.ap-history-btn{width:100%;min-height:30px;margin-top:auto;padding:4px 5px;border:1px solid var(--border);border-radius:9px;background:var(--surface);color:var(--accent);font-size:11px;font-weight:800}
.ap-history-btn:active{transform:scale(.97)}
.ap-when{font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap}
.ap-tag{font-size:9px;font-weight:900;padding:2px 7px;border-radius:999px;background:var(--surface-3);color:var(--muted);white-space:nowrap}
.ap-tag.soon{background:var(--warn-soft);color:var(--warn)}
.ap-tag.today{background:var(--danger-soft);color:var(--danger)}
.ap-tag.past{background:var(--surface-3);color:var(--muted)}
.ap-history-sub{font-size:11px;color:var(--muted);margin:3px 0 12px}
#aptHistoryDialog{width:min(560px,calc(100vw - 28px));max-width:calc(100vw - 28px);max-height:82vh;overflow-y:auto;border:1px solid var(--border);border-radius:20px;padding:16px;background:var(--surface);color:var(--text);box-shadow:var(--shadow)}
#aptHistoryDialog::backdrop{background:rgba(0,0,0,.68);backdrop-filter:blur(3px)}
.ap-history-list{max-height:62vh;overflow-y:auto}
.ap-form-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}
.ap-form-grid>.field{min-width:0;max-width:100%;overflow:hidden}
#aptDate,#aptTime{display:block;width:100%;min-width:0;max-width:100%;padding:10px 6px;font-size:16px}
`;
document.head.appendChild(css);

/* ===== ЕКРАН ===== */
function buildScreen(){
 if($("screen-appointments"))return;
 const host=$("mainContent")||document.querySelector("main");
 if(!host)return;
 const sec=document.createElement("section");
 sec.className="screen";sec.id="screen-appointments";
 sec.innerHTML=`
  <div class="app-return-row"><button class="app-return-btn" id="aptBack" type="button">← Към APP</button></div>
  <div class="panel" style="margin-top:6px">
   <div class="ap-head">
    <div>
     <div class="section-title" style="margin-bottom:2px">ЧАСОВЕ И СРЕЩИ</div>
     <div class="muted">Избери категория, запиши час или отвори историята</div>
    </div>
    <span class="ap-count" id="aptCount">0</span>
   </div>
   <div class="ap-cats" id="aptCats"></div>
  </div>
  <div class="panel">
   <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">
    <div class="section-title" style="margin:0" id="aptFormTitle">Нов час</div>
    <button class="btn secondary small" id="aptReset" type="button">Изчисти</button>
   </div>
      <div class="form-grid ap-form-grid">
    <div class="field"><label>ДАТА</label><input id="aptDate" type="date"></div>
    <div class="field"><label>ЧАС</label><input id="aptTime" type="time"></div>
    <div class="field full"><label>ЗА КОГО / ЗАГЛАВИЕ</label><input id="aptTitle" maxlength="80" placeholder="Напр. Салон / преглед"></div>
    <div class="field full"><label>БЕЛЕЖКА / АДРЕС</label><input id="aptNote" maxlength="300" placeholder="Напр. улица, кабинет или бележка"></div>
   </div>
   <div class="btn-row">
    <button class="btn" id="aptSave" type="button">Запази часа</button>
    <button class="btn good" id="aptCalForm" type="button">📅 В календара</button>
   </div>
   <div id="aptMsg" class="form-msg"></div>
  </div>
  <details class="drop-panel">
   <summary><div class="panel-lead"><span class="panel-icon">💾</span><div><div>РЕЗЕРВНО КОПИЕ НА ЧАСОВЕТЕ</div><div class="drop-sub">Само на това устройство · експорт и импорт на файл</div></div></div><span class="chev">▾</span></summary>
   <div class="backup-info">Часовете не се синхронизират с Cloud профила. Ако изчистиш данните на браузъра или смениш телефона, ще ги загубиш, затова пази файл с копие.</div>
   <div class="btn-row">
    <button class="btn secondary" id="aptExport" type="button">Експорт</button>
    <button class="btn secondary" id="aptImport" type="button">Импорт</button>
    <input id="aptImportFile" type="file" accept=".json,application/json" hidden>
   </div>
   <div id="aptBackupMsg" class="form-msg"></div>
  </details>
  <dialog id="aptHistoryDialog">
   <div class="ap-head">
    <div>
     <div class="section-title" style="margin-bottom:3px" id="aptHistoryTitle">ИСТОРИЯ</div>
     <div class="ap-history-sub" id="aptHistorySub"></div>
    </div>
   </div>
   <div class="ap-history-list" id="aptHistoryList"></div>
   <div class="btn-row" style="margin-top:12px">
    <button class="btn secondary" id="aptHistoryClose" type="button">Затвори</button>
   </div>
  </dialog>`;
 host.appendChild(sec);

 const apps=$("screen-apps");
 if(apps&&!$("openApptApp")){
  const b=document.createElement("button");
  b.className="app-launch-card";b.id="openApptApp";b.type="button";
  b.innerHTML='<span class="app-launch-icon">📅</span><span class="app-launch-copy"><span class="app-launch-name">ЧАСОВЕ И СРЕЩИ</span><span class="app-launch-desc" id="aptCardDesc"></span></span><span class="app-launch-arrow">›</span>';
  apps.appendChild(b);
 }
 wire();
}

function setMsg(id,t){const e=$(id);if(e)e.textContent=t||"";}
const catInfo=id=>CATS.find(c=>c.id===id)||CATS[2];
const countOf=id=>state.items.filter(a=>a.category===id).length;

function relTag(a){
 if(isPast(a))return{t:"минал",c:"past"};
 const days=Math.round((parseIso(a.date).getTime()-parseIso(todayIso()).getTime())/86400000);
 if(days<=0)return{t:"днес",c:"today"};
 if(days===1)return{t:"утре",c:"soon"};
 if(days<=7)return{t:"след "+days+" дни",c:"soon"};
 return{t:"след "+days+" дни",c:""};
}

function render(){
 if(!$("aptCats"))return;
 $("aptCount").textContent=String(state.items.length);

 const cats=$("aptCats");cats.replaceChildren();
 CATS.forEach(c=>{
  const card=document.createElement("div");
  card.className="ap-cat-card"+(state.cat===c.id?" active":"");
  const b=document.createElement("button");
  b.type="button";b.className="ap-cat";
  const n=document.createElement("b");n.textContent=c.icon+" "+c.id;
  const s=document.createElement("span");s.textContent=countOf(c.id)+" записани";
  b.append(n,s);
  b.addEventListener("click",()=>{
   state.cat=c.id;state.filter=c.id;
   if(!state.editingId)updateFormTitle();
   render();
  });
  const h=document.createElement("button");
  h.type="button";h.className="ap-history-btn";h.textContent="📜 История";
  h.addEventListener("click",()=>openHistory(c.id));
  card.append(b,h);cats.append(card);
 });
 updateCardDesc();
}

function renderHistory(){
 const dialog=$("aptHistoryDialog");
 if(!dialog)return;
 const category=dialog.dataset.category||"Фризьор";
 const title=$("aptHistoryTitle");
 const sub=$("aptHistorySub");
 const list=$("aptHistoryList");
 const items=state.items
  .filter(a=>a.category===category)
  .sort((a,b)=>{
   const aPast=isPast(a);
   const bPast=isPast(b);
   if(aPast!==bPast)return aPast?1:-1;
   return aPast
    ?sortKey(b).localeCompare(sortKey(a))
    :sortKey(a).localeCompare(sortKey(b));
  });
 title.textContent="ИСТОРИЯ · "+category.toUpperCase();
 sub.textContent="Предстоящите часове са първи · "+items.length;
 list.replaceChildren();
 if(!items.length){
  const empty=document.createElement("div");
  empty.className="empty";
  empty.textContent="Няма запазени часове в категория „"+category+"“.";
  list.append(empty);
  return;
 }
 items.forEach(a=>list.append(itemCard(a)));
}

function openHistory(category){
 const dialog=$("aptHistoryDialog");
 if(!dialog)return;
 dialog.dataset.category=category;
 renderHistory();
 if(typeof dialog.showModal==="function"){
  try{dialog.showModal();return;}catch(e){}
 }
 dialog.setAttribute("open","");
}

function itemCard(a){
 const ci=catInfo(a.category),tag=relTag(a);
 const card=document.createElement("article");card.className="record";
 const top=document.createElement("div");top.className="record-top";
 const left=document.createElement("div");left.className="record-title-wrap";
 const t=document.createElement("div");t.className="record-title";t.textContent=ci.icon+" "+(a.title||a.category);
 const tg=document.createElement("span");tg.className="ap-tag "+tag.c;tg.textContent=tag.t;
 left.append(t,tg);
 const when=document.createElement("div");when.className="ap-when";when.textContent=dotDate(a.date)+(a.time?" · "+a.time:"");
 top.append(left,when);
 card.append(top);
 const meta=document.createElement("div");meta.className="record-meta";
 meta.textContent=[a.title?a.category:"",a.note].filter(Boolean).join("\n");
 if(meta.textContent)card.append(meta);
 const act=document.createElement("div");act.className="record-actions";
 const cal=document.createElement("button");cal.type="button";cal.className="btn small";cal.textContent="📅 В календара";
 cal.addEventListener("click",()=>addToCalendar(a));
 const ed=document.createElement("button");ed.type="button";ed.className="btn secondary small";ed.textContent="✎ Редакция";
 ed.addEventListener("click",()=>startEdit(a.id));
 const del=document.createElement("button");del.type="button";del.className="btn danger small";del.textContent="Изтрий";
 del.addEventListener("click",()=>removeItem(a.id));
 act.append(cal,ed,del);card.append(act);
 return card;
}

function updateCardDesc(){
 const el=$("aptCardDesc");if(!el)return;
 const next=state.items.filter(a=>!isPast(a))[0];
 el.textContent=next
  ?"Следващ: "+dotDate(next.date)+(next.time?" "+next.time:"")+" · "+(next.title||next.category)+" ("+state.items.filter(a=>!isPast(a)).length+" предстоящи)"
  :"Фризьор, зъболекар и други часове с напомняне в календара на телефона.";
}

/* ===== ФОРМА ===== */
function updateFormTitle(){
 $("aptFormTitle").textContent=state.editingId?"Редакция на час — "+state.cat:"Нов час — "+state.cat;
 $("aptSave").textContent=state.editingId?"Запази промените":"Запази часа";
}
function resetForm(){
 state.editingId="";
 $("aptDate").value=todayIso();$("aptTime").value="";$("aptTitle").value="";$("aptNote").value="";
 setMsg("aptMsg","");updateFormTitle();
}
function readForm(){
 return cleanItem({id:state.editingId||uid(),category:state.cat,date:$("aptDate").value,time:$("aptTime").value,title:$("aptTitle").value,note:$("aptNote").value,
  createdAt:(state.items.find(x=>x.id===state.editingId)||{}).createdAt});
}
function saveForm(){
 if(!parseIso($("aptDate").value)){setMsg("aptMsg","Избери дата за часа.");return;}
 const item=readForm();
 const i=state.items.findIndex(x=>x.id===item.id);
 if(i>=0)state.items[i]=item;else state.items.push(item);
 if(!save())return;
 if(state.filter!=="all")state.filter=item.category;
 resetForm();render();toast("Часът е запазен.","good");
}
function startEdit(id){
 const a=state.items.find(x=>x.id===id);if(!a)return;
 const historyDialog=$("aptHistoryDialog");
 if(historyDialog?.open)historyDialog.close();
 state.editingId=a.id;state.cat=a.category;state.filter=a.category;
 $("aptDate").value=a.date;$("aptTime").value=a.time;$("aptTitle").value=a.title;$("aptNote").value=a.note;
 setMsg("aptMsg","");updateFormTitle();render();
 $("aptFormTitle").scrollIntoView({behavior:"smooth",block:"center"});
}

function removeItem(id){
 const a=state.items.find(x=>x.id===id);if(!a)return;
 if(!confirm("Да изтрия ли часа „"+(a.title||a.category)+"“ на "+dotDate(a.date)+"?"))return;
 state.items=state.items.filter(x=>x.id!==id);
 if(state.editingId===id)resetForm();
 save();render();
 if($("aptHistoryDialog")?.open)renderHistory();
 toast("Часът е изтрит.");
}

/* ===== КОПИЕ ===== */
function exportData(){
 try{
  const data={app:"M-GARAGE PRO APPOINTMENTS",version:1,exportedAt:new Date().toISOString(),appointments:state.items};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="M-GARAGE-PRO-appointments-"+todayIso()+".json";
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  setMsg("aptBackupMsg","Файлът е създаден: "+state.items.length+" часа.");toast("Копието е експортирано","good");
 }catch(e){setMsg("aptBackupMsg","Грешка при експорт: "+e.message);}
}
async function importData(file){
 if(!file)return;
 try{
  const p=JSON.parse(await file.text());
  if(!p||p.app!=="M-GARAGE PRO APPOINTMENTS"||!Array.isArray(p.appointments))throw new Error("Невалиден файл за часовете.");
  const incoming=p.appointments.map(cleanItem).filter(a=>a.date);
  if(!incoming.length)throw new Error("Във файла няма валидни часове.");
  const replace=incoming.filter(c=>state.items.some(x=>x.id===c.id)).length;
  if(!confirm("Ще се добавят "+(incoming.length-replace)+" нови часа."+(replace?"\n"+replace+" съществуващи часа с еднакъв идентификатор ще бъдат заменени.":"")+"\n\nДругите часове на устройството не се пипат. Продължаваме ли?"))return;
  incoming.forEach(c=>{const i=state.items.findIndex(x=>x.id===c.id);if(i>=0)state.items[i]=c;else state.items.push(c);});
  save();render();setMsg("aptBackupMsg","Импортирани: "+incoming.length+" часа.");toast("Часовете са импортирани","good");
 }catch(e){setMsg("aptBackupMsg","Грешка: "+(e&&e.message?e.message:e));toast("Грешка при импорт","danger");}
}

/* ===== СЪБИТИЯ ===== */
function wire(){
 const go=name=>{if(typeof window.showScreen==="function")window.showScreen(name);};
 $("openApptApp")?.addEventListener("click",()=>{go("appointments");render();});
 $("aptBack")?.addEventListener("click",()=>go("apps"));
 $("aptSave").addEventListener("click",saveForm);
 $("aptReset").addEventListener("click",resetForm);
 $("aptCalForm").addEventListener("click",()=>{
  if(!parseIso($("aptDate").value)){setMsg("aptMsg","Избери дата за часа.");return;}
  addToCalendar(readForm());
 });
 $("aptExport").addEventListener("click",exportData);
 $("aptImport").addEventListener("click",()=>$("aptImportFile").click());
 $("aptImportFile").addEventListener("change",e=>{importData(e.target.files[0]);e.target.value="";});
 $("aptHistoryClose").addEventListener("click",()=>$("aptHistoryDialog").close());
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)render();});
}

load();
buildScreen();
if($("aptDate"))resetForm();
render();
window.MGAppointments={
 buildIcs,
 cleanItem,
 getUpcoming:()=>state.items
  .filter(a=>!isPast(a))
  .sort(bySoonest)
  .slice(0,3)
  .map(a=>({...a}))
};
})();
