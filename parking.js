
/* ==========================================
   M-GARAGE PRO · ПАРКИНГ
   Version: 1.0
   Данни: localStorage "mgu_parking_v1" (само на устройството)
   Самостоятелен модул; не променя mgu_cars и Cloud Sync.
========================================== */
(function(){
"use strict";

const STORAGE_KEY="mgu_parking_v1";
const MAX_HISTORY=100;
const $=id=>document.getElementById(id);
const state={active:null,history:[],storageError:false,busy:false};
let timerId=null;

function makeId(){
 if(window.crypto&&typeof window.crypto.randomUUID==="function")return window.crypto.randomUUID();
 return "parking-"+Date.now()+"-"+Math.random().toString(36).slice(2,10);
}

function cleanRecord(item){
 if(!item||typeof item!=="object")return null;
 const lat=Number(item.lat),lng=Number(item.lng);
 const hasLocation=item.lat!==null&&item.lng!==null&&item.lat!==""&&item.lng!==""&&Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=-90&&lat<=90&&lng>=-180&&lng<=180;
 const parkedAt=typeof item.parkedAt==="string"&&Number.isFinite(Date.parse(item.parkedAt))?item.parkedAt:"";
 if(!parkedAt)return null;
 const paidUntil=typeof item.paidUntil==="string"&&Number.isFinite(Date.parse(item.paidUntil))?item.paidUntil:"";
 return {
  id:String(item.id||makeId()),
  lat:hasLocation?lat:null,
  lng:hasLocation?lng:null,
  parkedAt,
  paidUntil,
  placeName:String(item.placeName||"").slice(0,160),
  placeAddress:String(item.placeAddress||"").slice(0,300),
  spot:String(item.spot||"").slice(0,120),
  note:String(item.note||"").slice(0,500),
  retrievedAt:typeof item.retrievedAt==="string"?item.retrievedAt:""
 };
}

function loadData(){
 try{
  const raw=localStorage.getItem(STORAGE_KEY);
  if(!raw)return;
  const data=JSON.parse(raw);
  if(!data||typeof data!=="object"||data.version!==1||!Array.isArray(data.history))throw new Error("Невалиден формат на данните.");
  state.active=data.active?cleanRecord(data.active):null;
  state.history=data.history.map(cleanRecord).filter(Boolean).slice(0,MAX_HISTORY);
 }catch(error){
  state.storageError=true;
  console.error("M-GARAGE PARKING: Неуспешно прочитане на данните:",error);
 }
}

function saveData(){
 if(state.storageError)return false;
 try{
  localStorage.setItem(STORAGE_KEY,JSON.stringify({version:1,active:state.active,history:state.history.slice(0,MAX_HISTORY)}));
  return true;
 }catch(error){
  console.error("M-GARAGE PARKING: Неуспешно записване:",error);
  showMessage("Данните не можаха да се запазят. Провери свободната памет на телефона.","error");
  return false;
 }
}

function showMessage(message,type){
 const el=$("parkingMessage");
 if(!el)return;
 el.textContent=message;
 el.className="mp-message"+(type?" "+type:"");
 el.hidden=false;
}

function hideMessage(){
 const el=$("parkingMessage");
 if(el)el.hidden=true;
}

function formatDate(value){
 if(!value)return "—";
 const d=new Date(value);
 return Number.isFinite(d.getTime())?d.toLocaleString("bg-BG"):"—";
}

function formatDuration(ms){
 const total=Math.max(0,Math.floor(ms/1000));
 const days=Math.floor(total/86400);
 const hours=Math.floor((total%86400)/3600);
 const minutes=Math.floor((total%3600)/60);
 const seconds=total%60;
 if(days)return days+" д. "+hours+" ч. "+minutes+" мин.";
 if(hours)return hours+" ч. "+minutes+" мин.";
 return minutes+" мин. "+seconds+" сек.";
}

function makeElement(tag,className,text){
 const el=document.createElement(tag);
 if(className)el.className=className;
 if(text!==undefined)el.textContent=text;
 return el;
}

function addInfoRow(parent,label,value){
 const row=makeElement("div","mp-info-row");
 row.append(makeElement("span","mp-info-label",label),makeElement("strong","mp-info-value",value));
 parent.append(row);
}

async function copyParkingText(value,label,button){
 let copied=false;
 const originalText=button?.textContent||"";

 if(button)button.textContent="Копиране…";

 try{
  if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){
   await navigator.clipboard.writeText(value);
   copied=true;
  }else{
   const textarea=document.createElement("textarea");
   textarea.value=value;
   textarea.setAttribute("readonly","");
   textarea.style.cssText="position:fixed;left:-9999px;top:0;opacity:0;";
   document.body.append(textarea);
   textarea.select();
   copied=document.execCommand("copy");
   textarea.remove();
  }
 }catch(error){
  copied=false;
 }

 if(copied){
  if(button)button.textContent="Копирано ✓";
  showMessage(label==="Адресът"?"Адресът е копиран успешно.":"GPS координатите са копирани успешно.","success");
 }else{
  if(button)button.textContent="Грешка при копиране";
  showMessage("Копирането не беше успешно. Опитай отново.","error");
 }

 if(button){
  window.setTimeout(()=>{
   if(button.isConnected)button.textContent=originalText;
  },1800);
 }
}

function buildCopyActions(record){
 const wrap=makeElement("div","mp-copy-actions");

 if(record.placeAddress){
  const address=makeElement("button","mp-btn mp-btn-secondary","Копирай адрес");
  address.type="button";
  address.addEventListener("click",()=>copyParkingText(record.placeAddress,"Адресът",address));
  wrap.append(address);
 }

 if(record.lat!==null&&record.lng!==null){
  const gps=makeElement("button","mp-btn mp-btn-secondary","Копирай GPS");
  gps.type="button";
  gps.addEventListener("click",()=>copyParkingText(record.lat.toFixed(6)+", "+record.lng.toFixed(6),"GPS координатите",gps));
  wrap.append(gps);
 }

 return wrap;
}

function buildNavigationLinks(record){
 const wrap=makeElement("div","mp-nav-actions");
 if(record.lat===null||record.lng===null){
  wrap.append(makeElement("p","mp-muted","Няма запазени GPS координати за това паркиране."));
  return wrap;
 }

 const destination=encodeURIComponent(record.lat+","+record.lng);

 const links=[
  {
   label:"Apple Maps",
   url:"https://maps.apple.com/?daddr="+destination+"&dirflg=w",
   icon:`<svg viewBox="0 0 48 48" width="32" height="32" aria-hidden="true">
    <path d="M7 12 20 7l13 5 8-3v27l-8 4-13-5-13 3z" fill="#e8f1f8"/>
    <path d="M7 12 20 7v28L7 38z" fill="#48a6dc"/>
    <path d="M20 7v28l13 5V12z" fill="#f7cf68"/>
    <path d="m33 12 8-3v27l-8 4z" fill="#6fc58a"/>
    <path d="m12 16 5-2m-5 8 5-2m-5 8 5-2" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
    <path d="M28 10c-5 0-8 4-8 9 0 6 8 15 8 15s8-9 8-15c0-5-3-9-8-9z" fill="#ed5148"/>
    <circle cx="28" cy="19" r="3" fill="#fff"/>
   </svg>`
  },
  {
   label:"Google Maps",
   url:"https://www.google.com/maps/dir/?api=1&destination="+destination+"&travelmode=walking",
   icon:`<svg viewBox="0 0 48 48" width="32" height="32" aria-hidden="true">
    <path d="M24 4C14 4 8 11 8 20c0 11 16 25 16 25s16-14 16-25C40 11 34 4 24 4z" fill="#4285f4"/>
    <path d="M24 4c-7 0-13 4-15 11l10 4c1-3 3-5 6-5 2 0 4 1 5 3l8-6C35 7 30 4 24 4z" fill="#34a853"/>
    <path d="M9 15c-1 2-1 3-1 5 0 5 4 12 8 17l7-8c-3-3-5-6-5-9 0-1 0-2 1-3z" fill="#fbbc04"/>
    <path d="M16 37c4 5 8 8 8 8s9-8 13-16l-10-4c-2 4-5 7-7 10z" fill="#ea4335"/>
    <circle cx="24" cy="20" r="6" fill="#fff"/>
    <circle cx="24" cy="20" r="3" fill="#4285f4"/>
   </svg>`
  },
  {
   label:"Waze",
   url:"https://waze.com/ul?ll="+destination+"&navigate=yes",
   icon:`<svg viewBox="0 0 48 48" width="32" height="32" aria-hidden="true">
    <path d="M24 5C13 5 5 12 5 22c0 3 1 6 3 8l-2 8c0 2 2 3 4 2l8-4c2 1 4 1 6 1 11 0 19-7 19-17S35 5 24 5z" fill="#35b8e8" stroke="#087eaf" stroke-width="2"/>
    <path d="M15 22c0-3 3-5 9-5s9 2 9 5v5H15z" fill="#fff"/>
    <circle cx="19" cy="23" r="2" fill="#263746"/>
    <circle cx="29" cy="23" r="2" fill="#263746"/>
    <path d="M20 29q4 4 8 0" fill="none" stroke="#263746" stroke-width="2" stroke-linecap="round"/>
    <circle cx="12" cy="32" r="2" fill="#fff"/>
    <circle cx="36" cy="32" r="2" fill="#fff"/>
   </svg>`
  }
 ];

 links.forEach(item=>{
  const a=makeElement("a","mp-btn mp-btn-secondary");
  a.href=item.url;
  a.target="_blank";
  a.rel="noopener noreferrer";
  a.setAttribute("aria-label",item.label);
  a.title=item.label;
  a.innerHTML=item.icon;
  wrap.append(a);
 });

 return wrap;
}

function renderActive(){
 const host=$("parkingActive");
 if(!host)return;
 host.replaceChildren();
 if(!state.active){
  host.append(makeElement("div","mp-empty","Няма активно паркиране. Запази местоположението на автомобила си."));
  return;
 }
 const record=state.active;
 const card=makeElement("div","mp-active-card");
 const title=makeElement("div","mp-card-title","ТЕКУЩО ПАРКИРАНЕ");
 card.append(title);
 addInfoRow(card,"Паркиран на",formatDate(record.parkedAt));
 if(record.placeName)addInfoRow(card,"Обект",record.placeName);
 if(record.placeAddress)addInfoRow(card,"Адрес",record.placeAddress);
 if(record.spot)addInfoRow(card,"Паркомясто",record.spot);
 if(record.note)addInfoRow(card,"Бележка",record.note);
 if(record.lat!==null)addInfoRow(card,"GPS координати",record.lat.toFixed(6)+", "+record.lng.toFixed(6));
 const copyActions=buildCopyActions(record);
 if(copyActions.childElementCount)card.append(copyActions);

 const elapsed=makeElement("div","mp-timer-box");
 elapsed.append(makeElement("span","mp-info-label","Изминало време"),makeElement("strong","mp-timer-value",formatDuration(Date.now()-Date.parse(record.parkedAt))));
 card.append(elapsed);
  if(record.paidUntil){
  const remaining=Date.parse(record.paidUntil)-Date.now();
  let timerClass=" paid";
  let timerLabel="Оставащо платено време";
  let timerValue=formatDuration(remaining);

  if(remaining<=0){
   timerClass=" expired";
   timerLabel="Платеното паркиране е изтекло";
   timerValue="Изтекло преди "+formatDuration(-remaining);
  }else if(remaining<=30*60*1000){
   timerClass=" warning";
  }

  const box=makeElement("div","mp-timer-box"+timerClass);
  box.append(
   makeElement("span","mp-info-label",timerLabel),
   makeElement("strong","mp-timer-value",timerValue)
  );
  card.append(box);

  addInfoRow(card,"Край на платеното паркиране",formatDate(record.paidUntil));

  const calendar=makeElement("button","mp-btn mp-btn-secondary","Добави напомняне в календара (.ics)");
  calendar.type="button";
  calendar.addEventListener("click",()=>downloadCalendarEvent(record));
  card.append(calendar);
 }
 card.append(buildNavigationLinks(record));
 const done=makeElement("button","mp-btn mp-btn-danger","Взех автомобила");
 done.type="button";done.addEventListener("click",finishParking);
 card.append(done);
 host.append(card);
}

function renderHistory(){
 const host=$("parkingHistory");
 if(!host)return;
 host.replaceChildren();
 if(!state.history.length){
  host.append(makeElement("div","mp-empty","Все още няма приключени паркирания."));
  return;
 }
 state.history.forEach((record,index)=>{
  const card=makeElement("article","mp-history-card");
  const head=makeElement("div","mp-history-head");
  head.append(makeElement("strong","",formatDate(record.parkedAt)),makeElement("span","mp-history-date",record.retrievedAt?"Приключено: "+formatDate(record.retrievedAt):""));
  card.append(head);
  if(record.placeName)card.append(makeElement("div","mp-history-line","Обект: "+record.placeName));
  if(record.placeAddress)card.append(makeElement("div","mp-history-line","Адрес: "+record.placeAddress));
  if(record.spot)card.append(makeElement("div","mp-history-line","Паркомясто: "+record.spot));
  if(record.note)card.append(makeElement("div","mp-history-line","Бележка: "+record.note));

  const copyActions=buildCopyActions(record);
  if(copyActions.childElementCount)card.append(copyActions);

  if(record.lat!==null)card.append(buildNavigationLinks(record));

  const edit=makeElement("button","mp-btn mp-btn-secondary","Редактирай");
  edit.type="button";
  edit.disabled=state.storageError||state.busy;
  edit.addEventListener("click",()=>editHistoryRecord(index));
  card.append(edit);

  const remove=makeElement("button","mp-btn mp-btn-danger","Изтрий от историята");
  remove.type="button";
  remove.addEventListener("click",()=>deleteHistoryRecord(index));
  card.append(remove);

  host.append(card);
 });
}

async function editHistoryRecord(index){
 if(!Number.isInteger(index)||index<0||index>=state.history.length)return;
 if(state.storageError||state.busy)return;

 const record=state.history[index];
 const previousSpot=record.spot;
 const previousNote=record.note;

 const overlay=document.createElement("div");
 overlay.setAttribute("role","presentation");
 overlay.style.cssText="position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.65);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);";

 const dialog=document.createElement("div");
 dialog.setAttribute("role","dialog");
 dialog.setAttribute("aria-modal","true");
 dialog.setAttribute("aria-labelledby","parkingEditTitle");
 dialog.style.cssText="width:100%;max-width:420px;padding:20px;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:20px;box-shadow:var(--shadow);";

 const title=makeElement("div","mp-card-title","РЕДАКТИРАНЕ НА ЗАПИС");
 title.id="parkingEditTitle";
 title.style.marginBottom="18px";

 const spotField=makeElement("div","mp-field");
 const spotLabel=makeElement("label","","Паркомясто / ниво");
 const spotInput=document.createElement("input");
 spotInput.type="text";
 spotInput.maxLength=120;
 spotInput.value=previousSpot;
 spotInput.placeholder="Напр. -2, сектор B, място 24";
 spotLabel.append(spotInput);
 spotField.append(spotLabel);

 const noteField=makeElement("div","mp-field");
 const noteLabel=makeElement("label","","Бележка");
 const noteInput=document.createElement("textarea");
 noteInput.maxLength=500;
 noteInput.value=previousNote;
 noteInput.placeholder="Допълнителна информация за мястото…";
 noteLabel.append(noteInput);
 noteField.append(noteLabel);

 const actions=document.createElement("div");
 actions.style.cssText="display:flex;gap:10px;margin-top:18px;";

 const cancel=makeElement("button","mp-btn mp-btn-secondary","Отказ");
 cancel.type="button";
 cancel.style.flex="1";

 const save=makeElement("button","mp-btn","Запази");
 save.type="button";
 save.style.flex="1";

 let closed=false;

 function close(){
  if(closed)return;
  closed=true;
  document.removeEventListener("keydown",onKeyDown);
  overlay.remove();
 }

 function onKeyDown(event){
  if(event.key==="Escape")close();
 }

 cancel.addEventListener("click",close);

 save.addEventListener("click",()=>{
  const newSpot=spotInput.value.trim();
  const newNote=noteInput.value.trim();

  if(newSpot.length>120||newNote.length>500){
   showMessage("Провери ограниченията за дължина на полетата.","error");
   return;
  }

  record.spot=newSpot;
  record.note=newNote;

  if(!saveData()){
   record.spot=previousSpot;
   record.note=previousNote;
   renderHistory();
   close();
   return;
  }

  close();
  renderHistory();
  showMessage("Записът е актуализиран успешно.","success");
 });

 overlay.addEventListener("click",event=>{
  if(event.target===overlay)close();
 });

 actions.append(cancel,save);
 dialog.append(title,spotField,noteField,actions);
 overlay.append(dialog);
 document.body.append(overlay);
 document.addEventListener("keydown",onKeyDown);

 spotInput.focus();
}
async function deleteHistoryRecord(index){
 if(!Number.isInteger(index)||index<0||index>=state.history.length)return;

 const record=state.history[index];
 const description=record.placeName||formatDate(record.parkedAt);

 const confirmed=await showParkingConfirm(
  "Сигурен ли си, че искаш да изтриеш този запис от историята?\n\n"+description
 );

 if(!confirmed)return;

 const previousHistory=state.history.slice();

 state.history.splice(index,1);

 if(!saveData()){
  state.history=previousHistory;
  renderHistory();
  return;
 }

 showMessage("Записът е изтрит от историята.","success");
 renderHistory();
}
function render(){
 renderActive();
 renderHistory();
 const warning=$("parkingStorageWarning");
 if(warning)warning.hidden=!state.storageError;
 const formPanel=$("parkingFormPanel");
 if(formPanel)formPanel.hidden=!!state.active;
 const save=$("parkingSave");
 if(save)save.disabled=state.storageError||state.busy||!!state.active;
 const spot=$("parkingSpot"),note=$("parkingNote"),duration=$("parkingDuration");
 if(state.active){
  if(spot)spot.disabled=true;
  if(note)note.disabled=true;
  if(duration)duration.disabled=true;
 }else{
  if(spot)spot.disabled=state.storageError||state.busy;
  if(note)note.disabled=state.storageError||state.busy;
  if(duration)duration.disabled=state.storageError||state.busy;
 }
}

function updateTimer(){
 if(!$("screen-parking")?.classList.contains("active"))return;

 const host=$("parkingActive");
 if(!host||!state.active)return;

 const boxes=host.querySelectorAll(".mp-timer-box");
 const elapsed=boxes[0];

 if(elapsed){
  const value=elapsed.querySelector(".mp-timer-value");
  if(value)value.textContent=formatDuration(Date.now()-Date.parse(state.active.parkedAt));
 }

 if(!state.active.paidUntil)return;

 const paid=boxes[1];
 if(!paid)return;

 const remaining=Date.parse(state.active.paidUntil)-Date.now();
 let timerClass="paid";
 let timerLabel="Оставащо платено време";
 let timerValue=formatDuration(remaining);

 if(remaining<=0){
  timerClass="expired";
  timerLabel="Платеното паркиране е изтекло";
  timerValue="Изтекло преди "+formatDuration(-remaining);
 }else if(remaining<=30*60*1000){
  timerClass="warning";
 }

 paid.classList.remove("paid","warning","expired");
 paid.classList.add(timerClass);

 const label=paid.querySelector(".mp-info-label");
 const value=paid.querySelector(".mp-timer-value");

 if(label)label.textContent=timerLabel;
 if(value)value.textContent=timerValue;
}

function getPosition(){
 return new Promise((resolve,reject)=>{
  if(!navigator.geolocation){reject(new Error("Този браузър не поддържа GPS местоположение."));return;}
  navigator.geolocation.getCurrentPosition(
   position=>resolve({lat:position.coords.latitude,lng:position.coords.longitude}),
   error=>reject(error),
   {enableHighAccuracy:true,timeout:15000,maximumAge:0}
  );
 });
}

async function reverseGeocode(lat,lng){
 try{
  const url="https://photon.komoot.io/reverse?lat="+encodeURIComponent(lat)+"&lon="+encodeURIComponent(lng);
  const response=await fetch(url,{
   method:"GET",
   headers:{Accept:"application/json"}
  });
  if(!response.ok)throw new Error("Услугата за разпознаване не е достъпна.");

  const data=await response.json();
  const properties=data?.features?.[0]?.properties;
  if(!properties)return null;

  const name=String(properties.name||properties.street||"").trim();
  const addressParts=[
   properties.housenumber,
   properties.street,
   properties.postcode,
   properties.city||properties.town||properties.village||properties.suburb
  ].filter(Boolean);

  const address=[...new Set(addressParts.map(String))].join(", ");

  return {
   name:name,
   address:address
  };
 }catch(error){
  console.warn("M-GARAGE PARKING: Неуспешно разпознаване на обекта:",error);
  return null;
 }
}
async function saveParking(){
 if(state.storageError||state.active||state.busy)return;
 hideMessage();
 const spot=$("parkingSpot")?.value.trim()||"";
 const note=$("parkingNote")?.value.trim()||"";
 const durationRaw=Number($("parkingDuration")?.value||0);
 if(!Number.isFinite(durationRaw)||durationRaw<0||durationRaw>1440){
  showMessage("Въведи продължителност от 0 до 1440 минути.","error");return;
 }
 state.busy=true;render();
 const button=$("parkingSave");
 if(button)button.textContent="Определяне на местоположението…";
 let coords={lat:null,lng:null};
 try{
  coords=await getPosition();
 }catch(error){
  const proceed=window.confirm("Не успях да получа GPS местоположението. Искаш ли да запазиш паркирането без координати?");
  if(!proceed){state.busy=false;if(button)button.textContent="Запази паркирането";render();return;}
 }

 let place=null;
 if(coords.lat!==null&&coords.lng!==null){
  let geocodeTimeoutId;
  try{
   place=await Promise.race([
    reverseGeocode(coords.lat,coords.lng),
    new Promise(resolve=>{
     geocodeTimeoutId=window.setTimeout(()=>resolve(null),8000);
    })
   ]);
  }catch(error){
   place=null;
  }finally{
   if(geocodeTimeoutId)window.clearTimeout(geocodeTimeoutId);
  }
 }

 const parkedAt=new Date();
 const paidUntil=durationRaw>0?new Date(parkedAt.getTime()+durationRaw*60000).toISOString():"";
 state.active={
  id:makeId(),
  lat:coords.lat,
  lng:coords.lng,
  parkedAt:parkedAt.toISOString(),
  paidUntil,
  placeName:place?.name||"",
  placeAddress:place?.address||"",
  spot,
  note,
  retrievedAt:""
 };
 if(!saveData()){
  state.active=null;state.busy=false;if(button)button.textContent="Запази паркирането";render();return;
 }
 state.busy=false;
 if(button)button.textContent="Запази паркирането";

 if(coords.lat===null){
  showMessage("Паркирането е запазено без GPS координати.","success");
 }else if(place?.name||place?.address){
  showMessage("Местоположението, обектът и адресът са запазени.","success");
 }else{
  showMessage("GPS координатите са запазени. Не беше открита информация за обекта или адреса.","success");
 }
 render();
}

function showParkingConfirm(message){
 return new Promise(resolve=>{
  const overlay=document.createElement("div");
  overlay.setAttribute("role","presentation");
  overlay.style.cssText="position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.65);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);";

  const dialog=document.createElement("div");
  dialog.setAttribute("role","alertdialog");
  dialog.setAttribute("aria-modal","true");
  dialog.style.cssText="width:100%;max-width:420px;padding:22px;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:20px;box-shadow:var(--shadow);";

  const text=document.createElement("div");
  text.textContent=message;
  text.style.cssText="font-size:16px;font-weight:750;line-height:1.5;margin-bottom:22px;";

  const actions=document.createElement("div");
  actions.style.cssText="display:flex;justify-content:flex-end;gap:10px;";

  const cancel=document.createElement("button");
  cancel.type="button";
  cancel.textContent="Отказ";
  cancel.style.cssText="min-height:42px;padding:0 16px;border:1px solid var(--border);border-radius:12px;background:var(--surface-2);color:var(--text);font-size:13px;font-weight:850;";

  const confirm=document.createElement("button");
  confirm.type="button";
  confirm.textContent="Потвърди";
  confirm.style.cssText="min-height:42px;padding:0 16px;border:1px solid var(--accent);border-radius:12px;background:var(--accent);color:#fff;font-size:13px;font-weight:900;";

  let closed=false;
  function close(result){
   if(closed)return;
   closed=true;
   document.removeEventListener("keydown",onKeyDown);
   overlay.remove();
   resolve(result);
  }

  function onKeyDown(event){
   if(event.key==="Escape")close(false);
  }

  cancel.addEventListener("click",()=>close(false));
  confirm.addEventListener("click",()=>close(true));
  overlay.addEventListener("click",event=>{
   if(event.target===overlay)close(false);
  });
  document.addEventListener("keydown",onKeyDown);

  actions.append(cancel,confirm);
  dialog.append(text,actions);
  overlay.append(dialog);
  document.body.append(overlay);
  cancel.focus();
 });
}

async function finishParking(){
 if(!state.active)return;
 if(!await showParkingConfirm("Потвърди, че вече си взел автомобила."))return;
 const finished={...state.active,retrievedAt:new Date().toISOString()};
 state.history.unshift(finished);
 state.history=state.history.slice(0,MAX_HISTORY);
 state.active=null;
 if(!saveData()){
  state.active=finished;
  state.active.retrievedAt="";
  state.history=state.history.filter(item=>item.id!==finished.id);
  return;
 }
 const spot=$("parkingSpot"),note=$("parkingNote"),duration=$("parkingDuration");
 if(spot)spot.value="";if(note)note.value="";if(duration)duration.value="60";
 showMessage("Паркирането е приключено и е добавено в историята.","success");
 render();
}

function icsEscape(value){
 return String(value||"").replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
}

function icsDate(date){
 return date.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/, "Z");
}

function downloadCalendarEvent(record){
 if(!record.paidUntil)return;
 const start=new Date(record.paidUntil);
 const end=new Date(start.getTime()+5*60000);
 const stamp=icsDate(new Date());
 const uid=record.id+"@mgarage-pro";
 const summary=icsEscape("Изтича платеното паркиране");
 const description=icsEscape("Платеното паркиране изтича. Провери автомобила си.")+(record.spot?"\\n"+icsEscape("Паркомясто: "+record.spot):"");
 const lines=[
  "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//M-GARAGE PRO//Parking//BG","CALSCALE:GREGORIAN","BEGIN:VEVENT",
  "UID:"+uid,"DTSTAMP:"+stamp,"DTSTART:"+icsDate(start),"DTEND:"+icsDate(end),
  "SUMMARY:"+summary,"DESCRIPTION:"+description,
  "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+summary,"TRIGGER:-PT10M","END:VALARM",
  "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+summary,"TRIGGER:PT0M","END:VALARM",
  "END:VEVENT","END:VCALENDAR"
 ];
 const blob=new Blob([lines.join("\r\n")],{type:"text/calendar;charset=utf-8"});
 const url=URL.createObjectURL(blob);
 const link=document.createElement("a");
 link.href=url;link.download="m-garage-parking-reminder.ics";
 document.body.append(link);link.click();link.remove();
 window.setTimeout(()=>URL.revokeObjectURL(url),30000);
 showMessage("Файлът .ics е генериран. Отвори го и добави събитието в Apple Calendar, за да активираш алармите.","success");
}

function addStyles(){
 if($("mgParkingStyles"))return;
 const style=document.createElement("style");
 style.id="mgParkingStyles";
 style.textContent=`
 #screen-parking .mp-panel{background:var(--surface);border:1px solid var(--border);border-radius:18px;padding:15px;margin:12px 0;box-shadow:var(--shadow)}
 #screen-parking .mp-title{font-size:10px;font-weight:950;letter-spacing:1.2px;color:var(--muted);margin-bottom:12px}
 #screen-parking .mp-field{display:grid;gap:6px;margin:10px 0}
 #screen-parking .mp-field label{font-size:11px;font-weight:850;color:var(--muted)}
 #screen-parking .mp-field input,#screen-parking .mp-field textarea{width:100%;min-height:43px;padding:10px 12px;border:1px solid var(--border);border-radius:12px;background:var(--surface-2);color:var(--text);outline:none}
 #screen-parking .mp-field textarea{min-height:76px;resize:vertical}
 #screen-parking .mp-btn{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:9px 13px;border:1px solid var(--accent);border-radius:12px;background:var(--accent);color:#fff;font-size:12px;font-weight:900;text-decoration:none;text-align:center;cursor:pointer}
 #screen-parking .mp-btn:disabled{opacity:.5;cursor:not-allowed}
 #screen-parking .mp-btn-secondary{background:var(--surface-2);color:var(--text);border-color:var(--border)}
 #screen-parking .mp-btn-danger{background:var(--danger-soft);color:var(--danger);border-color:var(--danger);width:100%;margin-top:12px}
 #screen-parking .mp-muted{font-size:11px;line-height:1.55;color:var(--muted);margin:7px 0}
 #screen-parking .mp-message{padding:10px 12px;border:1px solid var(--border);border-radius:12px;background:var(--surface-2);font-size:11px;line-height:1.5;margin:10px 0}
 #screen-parking .mp-message.success{border-color:var(--good);color:var(--good)}
 #screen-parking .mp-message.error{border-color:var(--danger);color:var(--danger)}
 #screen-parking .mp-warning{padding:10px;border:1px solid var(--danger);border-radius:12px;color:var(--danger);font-size:11px;line-height:1.5}
 #screen-parking .mp-active-card{display:grid;gap:10px}
 #screen-parking .mp-card-title{font-size:10px;font-weight:950;letter-spacing:1px;color:var(--accent)}
 #screen-parking .mp-info-row{display:flex;justify-content:space-between;gap:12px;padding-bottom:7px;border-bottom:1px solid var(--border);font-size:11px}
 #screen-parking .mp-info-label{color:var(--muted)}
 #screen-parking .mp-info-value{text-align:right;overflow-wrap:anywhere;font-size:11px}
 #screen-parking .mp-timer-box{display:grid;gap:3px;padding:11px;border:1px solid var(--border);border-radius:13px;background:var(--surface-2)}
 #screen-parking .mp-timer-value{font-size:20px;font-weight:950;font-variant-numeric:tabular-nums}
  #screen-parking .mp-timer-box.paid{border-color:var(--good);color:var(--good)}
 #screen-parking .mp-timer-box.warning{border-color:#d97706;color:#d97706}
 #screen-parking .mp-timer-box.expired{border-color:var(--danger);color:var(--danger)}
  #screen-parking .mp-nav-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:3px}
 #screen-parking .mp-copy-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 #screen-parking .mp-copy-actions .mp-btn{width:100%;min-width:0}

 #screen-parking .mp-nav-actions a{width:100%;height:54px;min-height:54px;padding:5px;border-radius:14px}
 #screen-parking .mp-nav-actions a svg{display:block;width:32px;height:32px}
 #screen-parking .mp-nav-actions .mp-muted{grid-column:1/-1}
 #screen-parking .mp-empty{padding:14px;border:1px dashed var(--border);border-radius:13px;color:var(--muted);font-size:11px;line-height:1.5;text-align:center}
 #screen-parking .mp-history-card{padding:11px;border:1px solid var(--border);border-radius:13px;background:var(--surface-2);margin-top:8px;display:grid;gap:6px}
 #screen-parking .mp-history-head{display:grid;gap:3px;font-size:11px}
 #screen-parking .mp-history-date,#screen-parking .mp-history-line{font-size:10px;color:var(--muted);line-height:1.45}
 
 `;
 document.head.append(style);
}

function buildScreen(){
 if($("screen-parking"))return;
 const host=$("mainContent")||document.querySelector("main");
 if(!host)return;
 const section=document.createElement("section");
 section.className="screen";section.id="screen-parking";
 section.innerHTML=`
  <div class="app-return-row"><button class="app-return-btn" id="parkingBack" type="button">← Към APP</button></div>
  <div id="parkingStorageWarning" class="mp-warning" hidden>Запазените данни за паркиране не могат да бъдат прочетени. За защита на информацията записването е спряно. Не изтривай данните на браузъра.</div>
  <div id="parkingMessage" class="mp-message" hidden></div>
  <div class="mp-panel" id="parkingFormPanel" style="margin-top:6px">
   <div class="mp-title">ПАРКИНГ</div>
   <div class="mp-field"><label for="parkingSpot">Паркомясто / ниво</label><input id="parkingSpot" type="text" maxlength="120" placeholder="Напр. -2, сектор B, място 24"></div>
   <div class="mp-field"><label for="parkingNote">Бележка</label><textarea id="parkingNote" maxlength="500" placeholder="Допълнителна информация за мястото…"></textarea></div>
   <div class="mp-field"><label for="parkingDuration">Платено паркиране в минути (0 = без таймер)</label><input id="parkingDuration" type="number" min="0" max="1440" step="1" value="60" inputmode="numeric"></div>
   <button class="mp-btn" id="parkingSave" type="button" style="width:100%">Запази паркирането</button>
   <p class="mp-muted">При запазване приложението ще поиска GPS достъп. Местоположението и часът се съхраняват само на това устройство.</p>
  </div>
  <div class="mp-panel"><div class="mp-title">АКТИВНО ПАРКИРАНЕ</div><div id="parkingActive"></div></div>
  <div class="mp-panel"><div class="mp-title">ИСТОРИЯ НА ПАРКИРАНИЯТА</div><div id="parkingHistory"></div></div>
 `;
 host.append(section);
}

function wire(){
 $("openParkingApp")?.addEventListener("click",()=>{
  if(typeof window.showScreen==="function")window.showScreen("parking");
  render();
 });
 $("parkingBack")?.addEventListener("click",()=>{
  if(typeof window.showScreen==="function")window.showScreen("apps");
 });
 $("parkingSave")?.addEventListener("click",saveParking);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)render();});
}

addStyles();
loadData();
buildScreen();
wire();
render();
timerId=window.setInterval(updateTimer,1000);
window.addEventListener("beforeunload",()=>{if(timerId)window.clearInterval(timerId);});
window.MGParking={getData:()=>({active:state.active,history:state.history.slice()})};
})();
