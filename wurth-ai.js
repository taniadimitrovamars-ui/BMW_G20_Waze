
"use strict";

/* ==========================================
   WÜRTH AI DESK · EXCEL INTELLIGENCE
   Version: 0.1 · Локален анализ без облачно изпращане
   Поддържа: .xlsx, .csv, .tsv
   Данните се пазят само в паметта на текущата сесия.
========================================== */
(function(){
 const $=id=>document.getElementById(id);
 const state={fileName:"",workbook:[],sheetName:"",rows:[],headers:[],dataRows:[],headerIndex:0};
  const ui={
  file:$("wurthExcelFile"),sheet:$("wurthSheetSelect"),status:$("wurthExcelStatus"),
    details:$("wurthFileDetails"),fileMetrics:$("wurthFileMetrics"),
  summary:$("wurthExcelSummary"),preview:$("wurthExcelPreview"),
  areaManager:$("wurthAreaManager"),
  quickQuestion: $("wurthQuickQuestion"),
  question:$("wurthQuestion"),answer:$("wurthAnswer"),clear:$("wurthClearFile"),ask:$("wurthAskButton")
 };
 if(!ui.file||!ui.sheet||!ui.status||!ui.summary||!ui.preview)return;
 const setStatus=(message,tone="")=>{ui.status.textContent=message;ui.status.dataset.tone=tone;};
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
 const empty=(node,message)=>{node.replaceChildren(el("div","wurth-empty",message));};
 const safeText=v=>v===null||v===undefined?"":String(v);

 function parseCsv(text,delimiter){
  const rows=[];let row=[],cell="",quoted=false;
  for(let i=0;i<text.length;i++){
   const ch=text[i];
   if(quoted){
    if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}
    else if(ch==='"')quoted=false;
    else cell+=ch;
   }else if(ch==='"'&&cell==="")quoted=true;
   else if(ch===delimiter){row.push(cell);cell="";}
   else if(ch==="\n"){row.push(cell.replace(/\r$/,""));rows.push(row);row=[];cell="";}
   else cell+=ch;
  }
  if(cell!==""||row.length){row.push(cell.replace(/\r$/,""));rows.push(row);}
  return rows.filter(r=>r.some(v=>safeText(v).trim()!==""));
 }

 function detectDelimiter(text){
  const line=(text.split(/\r?\n/).find(v=>v.trim())||"");
  const candidates=["\t",";",","];
  return candidates.map(d=>({d,count:line.split(d).length-1})).sort((a,b)=>b.count-a.count)[0].d;
 }

 function columnIndex(ref){
  let n=0;
  const letters=String(ref||"").match(/[A-Z]+/i)?.[0]||"A";
  for(const c of letters.toUpperCase())n=n*26+c.charCodeAt(0)-64;
  return n-1;
 }

 function xmlDoc(bytes){
  const text=new TextDecoder("utf-8").decode(bytes);
  const doc=new DOMParser().parseFromString(text,"application/xml");
  if(doc.querySelector("parsererror"))throw new Error("Excel файлът съдържа невалиден XML блок.");
  return doc;
 }

 async function unzip(file){
  const bytes=new Uint8Array(await file.arrayBuffer());
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let eocd=-1;
  for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){
   if(view.getUint32(p,true)===0x06054b50){eocd=p;break;}
  }
  if(eocd<0)throw new Error("Файлът не е валиден XLSX/ZIP архив.");
  const entries=view.getUint16(eocd+10,true);
  const directoryOffset=view.getUint32(eocd+16,true);
  const files=new Map();
  let p=directoryOffset;

  for(let i=0;i<entries;i++){
   if(view.getUint32(p,true)!==0x02014b50)throw new Error("Повредена ZIP структура в Excel файла.");
   const method=view.getUint16(p+10,true);
   const compressedSize=view.getUint32(p+20,true);
   const nameLength=view.getUint16(p+28,true);
   const extraLength=view.getUint16(p+30,true);
   const commentLength=view.getUint16(p+32,true);
   const localOffset=view.getUint32(p+42,true);
   const name=new TextDecoder().decode(bytes.slice(p+46,p+46+nameLength));
   const localNameLength=view.getUint16(localOffset+26,true);
   const localExtraLength=view.getUint16(localOffset+28,true);
   const dataOffset=localOffset+30+localNameLength+localExtraLength;
   const compressed=bytes.slice(dataOffset,dataOffset+compressedSize);
   files.set(name,{method,compressed});
   p+=46+nameLength+extraLength+commentLength;
  }

  async function read(path){
   const entry=files.get(path);
   if(!entry)return null;
   if(entry.method===0)return entry.compressed;
   if(entry.method!==8)throw new Error("Excel файлът използва неподдържан ZIP метод: "+entry.method);
   if(typeof DecompressionStream!=="function")throw new Error("Този браузър не поддържа локално разархивиране на XLSX. Използвай CSV експорт.");
   try{
    const stream=new Blob([entry.compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
   }catch(error){
    throw new Error("Неуспешно разархивиране на Excel лист. Провери файла или използвай CSV експорт.");
   }
  }
  return {read};
 }

 function cellValue(cell,shared){
  const type=cell.getAttribute("t");
  const v=cell.getElementsByTagName("v")[0];
  const raw=v?v.textContent:"";
  if(type==="s")return shared[Number(raw)]??"";
  if(type==="inlineStr")return cell.getElementsByTagName("is")[0]?.textContent||"";
  if(type==="b")return raw==="1"?"Да":"Не";
  if(type==="str"||type==="e")return raw;
  return raw===""?"":Number.isFinite(Number(raw))?Number(raw):raw;
 }

 async function parseXlsx(file){
  const zip=await unzip(file);
  const workbookBytes=await zip.read("xl/workbook.xml");
  const relsBytes=await zip.read("xl/_rels/workbook.xml.rels");
  if(!workbookBytes||!relsBytes)throw new Error("Не откривам структурата на работната книга.");

  const workbook=xmlDoc(workbookBytes);
  const rels=xmlDoc(relsBytes);
  const relMap={};

  Array.from(rels.getElementsByTagName("Relationship")).forEach(r=>{
   relMap[r.getAttribute("Id")]=r.getAttribute("Target");
  });

  const sharedBytes=await zip.read("xl/sharedStrings.xml");
  const shared=[];

  if(sharedBytes){
   Array.from(xmlDoc(sharedBytes).getElementsByTagName("si")).forEach(si=>{
    shared.push(si.textContent||"");
   });
  }

  const sheets=[];

  for(const sheet of Array.from(workbook.getElementsByTagName("sheet"))){
   const id=sheet.getAttribute("r:id");
   const target=relMap[id];
   if(!target)continue;

   let path=target.replace(/^\/+/,"");
   if(!path.startsWith("xl/"))path="xl/"+path.replace(/^\.\//,"");

   const sheetBytes=await zip.read(path);
   if(!sheetBytes)continue;

   const doc=xmlDoc(sheetBytes);
   const rows=[];

   Array.from(doc.getElementsByTagName("row")).forEach(rowNode=>{
    const row=[];
    Array.from(rowNode.getElementsByTagName("c")).forEach(cell=>{
     const ix=columnIndex(cell.getAttribute("r"));
     row[ix]=cellValue(cell,shared);
    });
    rows.push(row.map(v=>v===undefined?"":v));
   });

   sheets.push({
    name:sheet.getAttribute("name")||("Лист "+(sheets.length+1)),
    rows
   });
  }

  if(!sheets.length)throw new Error("Не открих четими работни листове в XLSX файла.");
  return sheets;
 }

  function normalizeRows(rows){
  const source=rows.filter(r=>Array.isArray(r)&&r.some(v=>safeText(v).trim()!==""));
  if(!source.length)throw new Error("Файлът не съдържа таблица с данни.");

  const textCounts=source.slice(0,12).map(r=>r.filter(v=>safeText(v).trim()!==""&&numberValue(v)===null).length);
  const best=Math.max(...textCounts);
  const headerIndex=Math.max(0,textCounts.findIndex(c=>c>=best*0.7));

  const headers=Array.from(source[headerIndex],(v,i)=>safeText(v).trim()||("Колона "+(i+1)));
  const width=Math.max(headers.length,...source.map(r=>r.length));

  while(headers.length<width)headers.push("Колона "+(headers.length+1));

  const totalLabel=/^(общо|общ сбор|всичко|(grand |sub)?total|overall result|result)\s*:?$|\s(total|общо)$/i;
  const allRows=source.slice(headerIndex+1)
   .filter(r=>r.some(v=>safeText(v).trim()!==""));
  const dataRows=allRows
   .filter(r=>!r.slice(0,3).some(v=>totalLabel.test(safeText(v).trim())))
   .map(r=>headers.map((_,i)=>r[i]??""));

  return {headers,dataRows,headerIndex,skippedTotals:allRows.length-dataRows.length};
 }

  function numberValue(value){
  if(typeof value==="number"&&Number.isFinite(value))return value;
  const raw=safeText(value).trim();
  let s=raw.replace(/[\s\u00a0€$£%]/g,"");
  if(!s)return null;

  if(s.includes(",")&&s.includes(".")){
   if(s.lastIndexOf(",")>s.lastIndexOf("."))s=s.replace(/\./g,"").replace(",",".");
   else s=s.replace(/,/g,"");
  }else if(s.indexOf(",")!==s.lastIndexOf(",")){
   s=s.replace(/,/g,"");
  }else if(s.indexOf(".")!==s.lastIndexOf(".")){
   s=s.replace(/\./g,"");
  }else{
   s=s.replace(",",".");
  }

  const n=Number(s);
  if(!Number.isFinite(n))return null;
  return raw.endsWith("%")?n/100:n;
 }

 const fmt=n=>Number(n).toLocaleString("bg-BG",{maximumFractionDigits:2});
 function countedRows(){
  return state.includeNoPF?state.dataRows:state.dataRows.filter(r=>!r.some(v=>safeText(v).trim().toLowerCase()==="noproductfamily"));
 }

 function numericColumns(){
    const rows=countedRows();
  return state.headers.map((name,index)=>{
   const values=rows.map(r=>numberValue(r[index])).filter(v=>v!==null);
   const nonEmpty=state.dataRows.filter(r=>safeText(r[index]).trim()!=="").length;
      const excluded=/(^|[^a-zа-я0-9])(id|код|номер|№|телефон|поща|zip|eik|булстат|артикул|дата|date)($|[^a-zа-я0-9])|code$|%|^(год|година|месец|year|month)$/i.test(name);
   return {name,index,values,nonEmpty,excluded};
  }).filter(c=>!c.excluded&&c.values.length>=Math.max(2,Math.ceil(state.dataRows.length*.35)));
 }

 function renderSummary(){
  ui.summary.replaceChildren();

  const metrics=[
   {label:"Редове с данни",value:fmt(state.dataRows.length)},
   {label:"Колони",value:fmt(state.headers.length)},
   {label:"Работен лист",value:state.sheetName}
  ];

  const grid=el("div","wurth-kpi-grid");

  metrics.forEach(m=>{
   const card=el("div","wurth-kpi");
   card.append(el("span","wurth-kpi-label",m.label),el("strong","wurth-kpi-value",m.value));
   grid.append(card);
  });

    grid.style.cssText="gap:6px;margin:8px 0 10px";
  ui.fileMetrics?.replaceChildren(grid);
    window.wurthDashboard?.(ui.summary,state.headers,countedRows());
  if(ui.areaManager)window.wurthAreaManager?.(ui.areaManager,state.headers,countedRows());

  const cols=numericColumns();

    if(cols.length){
   const quickCheck=el("details");
   quickCheck.style.cssText="margin:10px 0;border:1px solid var(--border);border-radius:12px;padding:11px;background:var(--surface-2)";
   const heading=el("summary","wurth-subheading","Числови колони · бърза проверка");
   heading.style.cssText="cursor:pointer;font-weight:900;list-style-position:inside";
   const list=el("div","wurth-metric-list");
   list.style.marginTop="10px";

   cols.slice(0,6).forEach(c=>{
    const sum=c.values.reduce((a,b)=>a+b,0);
    const line=el("div","wurth-metric-row");
    line.append(el("span","wurth-metric-name",c.name),el("strong","wurth-metric-value",fmt(sum)));
    list.append(line);
   });

   quickCheck.append(heading,list);
   ui.summary.append(quickCheck);
  }
 }

 function renderPreview(){
  ui.preview.replaceChildren();

  const table=el("div","wurth-table-wrap");
  const t=el("table","wurth-data-table");
  const thead=el("thead");
  const hr=el("tr");

  state.headers.forEach(h=>hr.append(el("th","",h)));
  thead.append(hr);
  t.append(thead);

  const body=el("tbody");

  state.dataRows.slice(0,12).forEach(row=>{
   const tr=el("tr");
   state.headers.forEach((_,i)=>tr.append(el("td","",safeText(row[i]))));
   body.append(tr);
  });

  t.append(body);
  table.append(t);
  ui.preview.append(table);

    ui.details.textContent=state.fileName;
 }

  function renderQuickQuestions(){
  if(!ui.quickQuestion)return;

  const hasColumns=names=>names.every(name=>
   state.headers.some(header=>
    safeText(header).trim().toLowerCase()===name.toLowerCase()
   )
  );

  const customerReport=hasColumns([
   "CustomerId",
   "CustomerName",
   "TO YTD",
   "TO YTD PY",
   "GP(PFEP) YTD",
   "GP(PFEP) YTD PY"
  ]);

  const productReport=hasColumns([
   "ProductFamily",
   "TO YTD",
   "TO YTD PY",
   "GP(PFEP) YTD",
   "GP(PFEP) YTD PY"
  ]);

    const customerQuestions=[
   "Обобщение на клиентската база",
   "Топ клиенти по оборот",
   "Топ клиенти по GP",
   "Клиенти с най-голям спад на оборота",
   "Клиенти с най-голям ръст на оборота",
   "Клиенти с най-нисък GP%",
   "Клиенти с висок риск",
   "Клиенти без положителен оборот през YTD",
   "Клиенти с оборот само през YTD",
   "Trade Юг – кръстосана разбивка по търговец и собственик"
  ];

  const productQuestions=[
   "Топ продуктови групи по оборот",
   "Групи с най-висока брутна печалба",
   "Групи с най-нисък GP%",
   "Групи с най-голям спад на оборота",
   "Групи с най-висок ръст на оборота",
   "Промяна в количествата по групи",
   "Промяна в активните клиенти по групи",
   "Концентрация на оборота по групи"
  ];

  let questions=[];

  if(customerReport){
   questions=customerQuestions;
  }else if(productReport){
   questions=productQuestions;
  }

  ui.quickQuestion.replaceChildren();

  if(!questions.length){
   ui.quickQuestion.append(
    el("option","","Няма готови въпроси за този отчет")
   );
   ui.quickQuestion.disabled=true;
   return;
  }

  ui.quickQuestion.append(
   el("option","","Избери какво да анализираш...")
  );

  questions.forEach(question=>{
   const option=el("option","",question);
   option.value=question;
   ui.quickQuestion.append(option);
  });

  ui.quickQuestion.value="";
  ui.quickQuestion.disabled=false;
 }
function showData(){
  renderSummary();
  renderPreview();
  renderQuickQuestions();
  empty(ui.answer,"Задай въпрос за данните. Анализът в тази версия се изпълнява локално в браузъра.");
    setStatus("Файлът е прочетен успешно. Пропуснати редове „Общо“: "+state.skippedTotals+". Данните остават на това устройство.","good");
 }

 function loadSheet(name){
  const sheet=state.workbook.find(s=>s.name===name);
  if(!sheet)return;
  state.sheetName=sheet.name;
  state.rows=sheet.rows;
  try{
   Object.assign(state,normalizeRows(sheet.rows));
   showData();
  }catch(error){
   state.headers=[];
   state.dataRows=[];
   empty(ui.summary,error.message);
   empty(ui.preview,error.message);
   empty(ui.answer,error.message);
   ui.details.textContent=state.fileName+" · "+sheet.name;
   setStatus(error.message,"error");
  }
 }

  function parseQuestion(){
  const q=(ui.question.value||"").trim().toLowerCase();

  if(!q){
   empty(ui.answer,"Напиши въпрос, например: „Направи анализ на продуктовите групи“.");
   return;
  }

  const headerIndex=name=>state.headers.findIndex(h=>safeText(h).trim().toLowerCase()===name.toLowerCase());
  const productColumns={
   code:headerIndex("ProductFamilyCode"),
   name:headerIndex("ProductFamily"),
   turnover:headerIndex("TO YTD"),
   turnoverPY:headerIndex("TO YTD PY"),
   turnoverDev:headerIndex("Dev TO"),
   turnoverPct:headerIndex("Dev TO%"),
   quantity:headerIndex("QTY YTD"),
   quantityPY:headerIndex("QTY YTD PY"),
   quantityPct:headerIndex("Dev QTY%"),
   customers:headerIndex("Diff Cust YTD"),
   customersPY:headerIndex("Diff Cust YTD PY"),
   customersDev:headerIndex("Dev Cust"),
   customersPct:headerIndex("Dev Cust%"),
   gp:headerIndex("GP(PFEP) YTD"),
   gpPY:headerIndex("GP(PFEP) YTD PY"),
   gpDev:headerIndex("Dev GP"),
   gpPct:headerIndex("GP(PFEP)% YTD")
  };

  const isProductReport=productColumns.name>=0&&productColumns.turnover>=0&&productColumns.turnoverPY>=0&&productColumns.gp>=0&&productColumns.gpPY>=0;

  if(isProductReport){
   const get=(row,key)=>productColumns[key]>=0?numberValue(row[productColumns[key]]):null;
   const groups=state.dataRows.map(row=>{
    const code=safeText(row[productColumns.code]).trim();
    const name=safeText(row[productColumns.name]).trim();
    return {
     code,name,
     turnover:get(row,"turnover"),
     turnoverPY:get(row,"turnoverPY"),
     turnoverDev:get(row,"turnoverDev"),
     turnoverPct:get(row,"turnoverPct"),
     quantity:get(row,"quantity"),
     quantityPY:get(row,"quantityPY"),
     quantityPct:get(row,"quantityPct"),
     customers:get(row,"customers"),
     customersPY:get(row,"customersPY"),
     customersDev:get(row,"customersDev"),
     customersPct:get(row,"customersPct"),
     gp:get(row,"gp"),
     gpPY:get(row,"gpPY"),
     gpDev:get(row,"gpDev"),
     gpPct:get(row,"gpPct")
    };
   }).filter(g=>g.name&&g.code.toUpperCase()!=="PFCODE"&&g.name.toLowerCase()!=="noproductfamily"&&g.turnover!==null);

   if(!groups.length){
    empty(ui.answer,"Открита е структура за продуктови групи, но няма валидни редове за анализ.");
    return;
   }

   const sum=key=>countedRows().reduce((total,row)=>total+(get(row,key)||0),0);
   const totalTO=sum("turnover");
   const totalTOPY=sum("turnoverPY");
   const totalGP=sum("gp");
   const totalGPPY=sum("gpPY");
      const turnoverGrowth=totalTOPY!==0?totalTO/totalTOPY-1:null;
   const gpGrowth=totalGPPY!==0?totalGP/totalGPPY-1:null;
   const weightedGP=totalTO!==0?totalGP/totalTO:null;
   const pct=v=>v===null||!Number.isFinite(v)?"—":(v*100).toLocaleString("bg-BG",{maximumFractionDigits:1})+"%";
   const value=v=>v===null||!Number.isFinite(v)?"—":fmt(v);
   const growthOf=g=>g.turnoverPct!==null?g.turnoverPct:(g.turnoverPY?g.turnover/g.turnoverPY-1:null);
   const gpMargin=g=>g.gpPct!==null?g.gpPct:(g.turnover?g.gp/g.turnover:null);
   const turnoverChange=g=>g.turnoverDev!==null?g.turnoverDev:g.turnover-(g.turnoverPY||0);
   const quantityGrowthOf=g=>g.quantityPct!==null?g.quantityPct:(g.quantity!==null&&g.quantityPY!==null&&g.quantityPY!==0?g.quantity/g.quantityPY-1:null);
   const quantityChange=g=>g.quantity!==null&&g.quantityPY!==null?g.quantity-g.quantityPY:null;
   const quantityRanked=groups.filter(g=>quantityGrowthOf(g)!==null).sort((a,b)=>quantityGrowthOf(b)-quantityGrowthOf(a));
   const quantityGrowing=quantityRanked.filter(g=>quantityGrowthOf(g)>0);
   const quantityDeclining=quantityRanked.filter(g=>quantityGrowthOf(g)<0).sort((a,b)=>quantityGrowthOf(a)-quantityGrowthOf(b));
   const ranked=[...groups].sort((a,b)=>(b.turnover||0)-(a.turnover||0));
   const byGP=[...groups].sort((a,b)=>(b.gp||0)-(a.gp||0));
   const declining=groups.filter(g=>turnoverChange(g)<0).sort((a,b)=>turnoverChange(a)-turnoverChange(b));
   const growing=groups.filter(g=>turnoverChange(g)>0).sort((a,b)=>turnoverChange(b)-turnoverChange(a));
   const lowMargin=[...groups].filter(g=>gpMargin(g)!==null).sort((a,b)=>gpMargin(a)-gpMargin(b));
   const topFiveShare=totalTO?ranked.slice(0,5).reduce((a,g)=>a+g.turnover,0)/totalTO:null;

   const result=el("div","wurth-answer-card");
   result.append(el("div","wurth-answer-title","PRODUCT GROUP INTELLIGENCE · "+groups.length+" продуктови групи"));

   const facts=el("div","wurth-answer-facts");
    const metrics=[
  ["Оборот YTD",value(totalTO)],
  ["Оборот предходна година",value(totalTOPY)],
  ["Ръст на оборота",pct(turnoverGrowth)],
  ["Брутна печалба YTD",value(totalGP)],
  ["Претеглен GP%",pct(weightedGP)],
  ["Ръст на GP",pct(gpGrowth)]
 ];
   metrics.forEach(([label,val])=>{
    const item=el("div","wurth-answer-fact");
    item.append(el("span","wurth-kpi-label",label),el("strong","wurth-kpi-value",val));
    facts.append(item);
   });
   result.append(facts);

   const addSection=(title,items,formatter)=>{
    if(!items.length)return;
    result.append(el("div","wurth-subheading",title));
    const list=el("div","wurth-metric-list");
    items.slice(0,5).forEach(g=>{
     const line=el("div","wurth-metric-row");
     const label=el("span","wurth-metric-name",g.name);
     const detail=el("strong","wurth-metric-value",formatter(g));
     line.append(label,detail);
     list.append(line);
    });
    result.append(list);
   };

         const growthRanked=groups
    .filter(g=>growthOf(g)!==null&&Number.isFinite(growthOf(g)))
    .sort((a,b)=>growthOf(b)-growthOf(a));

   const matchedGroup=groups
    .filter(g=>g.name.length>=3&&q.includes(g.name.toLowerCase()))
    .sort((a,b)=>b.name.length-a.name.length)[0];

   if(matchedGroup){
    addSection("Конкретна продуктова група", [matchedGroup], g=>
     "Оборот: "+value(g.turnover)+
     " · предходна година: "+value(g.turnoverPY)+
     " · промяна: "+value(turnoverChange(g))+
     " · ръст: "+pct(growthOf(g))+
     " · GP: "+value(g.gp)+
     " · GP%: "+pct(gpMargin(g))+
     " · количество: "+value(g.quantity)+
     " · клиенти: "+value(g.customers)
    );

   }else if(/gp\s*%|марж|рентабил|брутн.*процент/.test(q)){
    addSection("Групи с най-нисък GP%",lowMargin,g=>
     pct(gpMargin(g))+" · оборот "+value(g.turnover)+" · GP "+value(g.gp)
    );

   }else if(/печал|gp\b|брутн/.test(q)){
    addSection("Водещи групи по брутна печалба",byGP,g=>
     value(g.gp)+" · GP "+pct(gpMargin(g))+" · промяна "+value(g.gpDev)
    );

   }else if(/колич|quantity|qty|брой продукти|брой артикули/.test(q)){
    addSection("Топ 5 групи по ръст на количествата",quantityGrowing.slice(0,5),g=>
     pct(quantityGrowthOf(g))+" · промяна "+value(quantityChange(g))
    );
    addSection("Топ 5 групи по спад на количествата",quantityDeclining.slice(0,5),g=>
     pct(quantityGrowthOf(g))+" · промяна "+value(quantityChange(g))
    );

   }else if(/клиент|активност на клиент/.test(q)){
    const customerDeclines=groups
     .filter(g=>g.customersDev!==null&&g.customersDev<0)
     .sort((a,b)=>a.customersDev-b.customersDev);

    const customerGrowth=groups
     .filter(g=>g.customersDev!==null&&g.customersDev>0)
     .sort((a,b)=>b.customersDev-a.customersDev);

    addSection("Най-голям спад на активни клиенти",customerDeclines,g=>
     value(g.customersDev)+" клиента · "+pct(g.customersPct)
    );
    addSection("Най-голям ръст на активни клиенти",customerGrowth,g=>
     value(g.customersDev)+" клиента · "+pct(g.customersPct)
    );

   }else if(/спад|намал|проблем|риск|отрицател|загуб/.test(q)){
    addSection("Групи с най-голям спад на оборота",declining,g=>
     value(turnoverChange(g))+" · "+pct(growthOf(g))
    );

   }else if(/ръст|растеж|увелич|положител|растящ/.test(q)){
    addSection("Групи с най-висок процентен ръст",growthRanked,g=>
     pct(growthOf(g))+" · оборот "+value(g.turnover)+" · промяна "+value(turnoverChange(g))
    );
    addSection("Групи с най-голям ръст в стойност",growing,g=>
     value(turnoverChange(g))+" · "+pct(growthOf(g))
    );

   }else if(/концентрац|дял|зависим/.test(q)){
    addSection("Топ 5 групи по оборот и дял",ranked,g=>
     value(g.turnover)+" · дял "+pct(totalTO?g.turnover/totalTO:null)
    );

   }else if(/топ|класац|най-голям|водещ|оборот|продаж/.test(q)){
    addSection("Водещи групи по оборот",ranked,g=>
     value(g.turnover)+" · "+pct(growthOf(g))+" · GP "+pct(gpMargin(g))
    );

   }else{
    empty(ui.answer,
     "Не разпознах достатъчно ясно въпроса. Мога да анализирам:\n"+
     "• Топ продуктови групи по оборот\n"+
     "• Най-висок ръст или най-голям спад на оборота\n"+
     "• Брутна печалба и GP%\n"+
     "• Количества и промяна в количествата\n"+
     "• Ръст или спад на активните клиенти по групи\n"+
     "• Концентрация на оборота\n"+
     "• Конкретна продуктова група по име\n\n"+
     "Задай въпроса по-конкретно, за да получиш съответния анализ."
    );
    return;
   }

   const positiveCount=groups.filter(g=>turnoverChange(g)>0).length;
   const negativeCount=groups.filter(g=>turnoverChange(g)<0).length;
   const notes=el("div","wurth-answer-note");
   const noteLines=[
    "ФАКТИ: "+positiveCount+" групи са с положителна промяна на оборота, а "+negativeCount+" са със спад.",
    "КОНЦЕНТРАЦИЯ: топ 5 групи формират "+pct(topFiveShare)+" от общия оборот.",
    "МЕТОДОЛОГИЯ: общият ръст е изчислен от сумарния оборот YTD спрямо сумарния оборот YTD PY; GP% е претеглен като общ GP / общ оборот.",
    "ОГРАНИЧЕНИЕ: броят активни клиенти не се сумира между групите, защото един клиент може да присъства в повече от една група. Редът PFCODE / NoProductFamily "+(state.includeNoPF?"е включен в общите суми":"е изключен от общите суми")+" и не участва в класациите."
   ];
   noteLines.forEach(line=>notes.append(el("p","",line)));
   result.append(notes);

   ui.answer.replaceChildren(result);
   return;
  }

        const customerColumns={
   id:headerIndex("CustomerId"),
   name:headerIndex("CustomerName"),
   to:headerIndex("TO YTD"),
   toPY:headerIndex("TO YTD PY"),
   gp:headerIndex("GP(PFEP) YTD"),
   gpPY:headerIndex("GP(PFEP) YTD PY"),
   qty:headerIndex("QTY YTD"),
   qtyPY:headerIndex("QTY YTD PY"),
   arts:headerIndex("Diff Arts YTD"),
   artsPY:headerIndex("Diff Atrs YTD PY"),
   owner:headerIndex("SR_CustBelongTo_Code")
  };
  const isCustomerReport=customerColumns.id>=0&&customerColumns.name>=0&&customerColumns.to>=0&&customerColumns.toPY>=0&&customerColumns.gp>=0&&customerColumns.gpPY>=0;

  const isTradeYugQuestion=/trade\s*юг|трейд\s*юг|кръстосан/.test(q);

  if(isTradeYugQuestion&&isCustomerReport){
   const srCodeColumn=headerIndex("SR_Code");
   const ownerCodeColumn=headerIndex("SR_CustBelongTo_Code");

   if(srCodeColumn<0||ownerCodeColumn<0){
    empty(ui.answer,"Trade Юг анализът изисква колоните SR_Code и SR_CustBelongTo_Code. Провери структурата на клиентския отчет.");
    return;
   }

   const tradeYugCodes=["2097","2091","2018","2038","2015","4006"];
   const categories=[...tradeYugCodes,"Други","Без код"];

   const createCell=()=>({
    to:0,
    gp:0,
    rows:0,
    customers:new Set()
   });

   const matrix=new Map(
    categories.map(sr=>[
     sr,
     new Map(categories.map(owner=>[owner,createCell()]))
    ])
   );

      window.wurthSplitBonus(state.headers,state.dataRows).rows.forEach(row=>{
    const srRaw=safeText(row[srCodeColumn]).trim();
    const ownerRaw=safeText(row[ownerCodeColumn]).trim();

    if(!tradeYugCodes.includes(srRaw)&&!tradeYugCodes.includes(ownerRaw)){
     return;
    }

    const sr=tradeYugCodes.includes(srRaw)
     ?srRaw
     :srRaw?"Други":"Без код";

    const owner=tradeYugCodes.includes(ownerRaw)
     ?ownerRaw
     :ownerRaw?"Други":"Без код";

    const cell=matrix.get(sr).get(owner);

    const turnover=numberValue(row[customerColumns.to]);
    const gp=numberValue(row[customerColumns.gp]);

    cell.to+=turnover===null?0:turnover;
    cell.gp+=gp===null?0:gp;
    cell.rows++;

    const customerId=safeText(row[customerColumns.id]).trim();

    if(customerId&&customerId!=="-"){
     cell.customers.add(customerId);
    }
   });

   const aggregateCells=cells=>{
    const total=createCell();

    cells.forEach(cell=>{
     total.to+=cell.to;
     total.gp+=cell.gp;
     total.rows+=cell.rows;

     cell.customers.forEach(id=>total.customers.add(id));
    });

    return total;
   };

   const percentage=value=>{
    if(!Number.isFinite(value))return "—";

    return (value*100).toLocaleString("bg-BG",{
     maximumFractionDigits:2
    })+"%";
   };

   const formatCell=cell=>{
    if(!cell.rows)return "—";

    return fmt(cell.to)+" € · GP "+
     percentage(cell.to!==0?cell.gp/cell.to:NaN)+
     " · "+fmt(cell.customers.size)+" кл.";
   };

   const result=el("div","wurth-answer-card");

   result.append(
    el("div","wurth-answer-title",
     "TRADE ЮГ · КРЪСТОСАН АНАЛИЗ"
    )
   );

   const allCells=[];

   categories.forEach(sr=>{
    categories.forEach(owner=>{
     allCells.push(matrix.get(sr).get(owner));
    });
   });

   const grandTotal=aggregateCells(allCells);

   const facts=el("div","wurth-answer-facts");

   [
    ["Оборот YTD",fmt(grandTotal.to)+" €"],
    ["GP YTD",fmt(grandTotal.gp)+" €"],
    ["Претеглен GP%",percentage(
     grandTotal.to!==0?grandTotal.gp/grandTotal.to:NaN
    )],
    ["Уникални клиенти",fmt(grandTotal.customers.size)],
    ["Редове в обхвата",fmt(grandTotal.rows)]
   ].forEach(([label,value])=>{
    const item=el("div","wurth-answer-fact");

    item.append(
     el("span","wurth-kpi-label",label),
     el("strong","wurth-kpi-value",value)
    );

    facts.append(item);
   });

   result.append(facts);

   result.append(
    el("div","wurth-subheading",
     "SR_Code → SR_CustBelongTo_Code"
    )
   );

   const tableWrap=el("div","wurth-table-wrap");
   const table=el("table","wurth-data-table");
   const thead=el("thead");
   const headerRow=el("tr");

   headerRow.append(
    el("th","","Обработил / Собственик")
   );

   categories.forEach(owner=>{
    headerRow.append(el("th","",owner));
   });

   headerRow.append(el("th","","Общо"));
   thead.append(headerRow);
   table.append(thead);

   const tbody=el("tbody");

   categories.forEach(sr=>{
    const tr=el("tr");

    tr.append(el("th","",sr));

    const rowCells=categories.map(owner=>matrix.get(sr).get(owner));

    rowCells.forEach(cell=>{
     tr.append(el("td","",formatCell(cell)));
    });

    tr.append(
     el("td","",formatCell(aggregateCells(rowCells)))
    );

    tbody.append(tr);
   });

   const totalRow=el("tr");
   totalRow.append(el("th","","Общо"));

   categories.forEach(owner=>{
    const columnCells=categories.map(
     sr=>matrix.get(sr).get(owner)
    );

    totalRow.append(
     el("td","",formatCell(aggregateCells(columnCells)))
    );
   });

   totalRow.append(
    el("td","",formatCell(grandTotal))
   );

   tbody.append(totalRow);
   table.append(tbody);
   tableWrap.append(table);
   result.append(tableWrap);

   result.append(
    el("p","wurth-answer-note",
     "Методология: включени са редовете, при които поне SR_Code или SR_CustBelongTo_Code е един от шестте Trade Юг кода. SR_Code показва обработилия поръчката търговец, а SR_CustBelongTo_Code – принадлежността на клиента. „Други“ означава друг непразен код, а „Без код“ – празна стойност. Всеки изходен ред се отчита веднъж. Клиентите се броят уникално по CustomerId. Общите стойности са претеглени от сумарните оборот и GP."
    )
   );

   ui.answer.replaceChildren(result);
   return;
  }

    if(isCustomerReport){
   if(customerColumns.owner<0){
    empty(ui.answer,"Клиентският анализ за Trade Юг изисква колоната SR_CustBelongTo_Code. Провери структурата на клиентския отчет.");
    return;
   }

   const tradeYugCodes=new Set(["2097","2091","2018","2038","2015","4006"]);
      const byId=new Map();
   const split=window.wurthSplitBonus(state.headers,state.dataRows);
   split.rows.forEach(row=>{
    const ownerCode=safeText(row[customerColumns.owner]).trim();
    if(!tradeYugCodes.has(ownerCode))return;

    const id=safeText(row[customerColumns.id]).trim();
    if(!id)return;
    let customer=byId.get(id);
    if(!customer){
          customer={
      id,
      name:safeText(row[customerColumns.name]).trim(),
      owner:customerColumns.owner>=0?safeText(row[customerColumns.owner]).trim():"",
      to:0,toPY:0,gp:0,gpPY:0,qty:0,qtyPY:0,arts:0,artsPY:0,sourceRows:0
     };
     byId.set(id,customer);
    }
    const num=key=>customerColumns[key]>=0?(numberValue(row[customerColumns[key]])||0):0;
    customer.to+=num("to");
    customer.toPY+=num("toPY");
    customer.gp+=num("gp");
    customer.gpPY+=num("gpPY");
    customer.qty+=num("qty");
    customer.qtyPY+=num("qtyPY");
    customer.arts+=num("arts");
    customer.artsPY+=num("artsPY");
    customer.sourceRows++;
   });

   const customers=[...byId.values()].filter(c=>c.name&&c.name!=="-"&&c.id&&c.id!=="-");
   const active=customers.filter(c=>c.to>0);
   const activePY=customers.filter(c=>c.toPY>0);
      const lost=customers.filter(c=>c.toPY>0&&c.to<=0).sort((a,b)=>b.toPY-a.toPY);
   const currentOnly=customers.filter(c=>c.to>0&&c.toPY<=0).sort((a,b)=>b.to-a.to);
   const total=key=>customers.reduce((sum,c)=>sum+c[key],0);
   const totalTO=total("to");
   const totalTOPY=total("toPY");
   const totalGP=total("gp");
   const totalGPPY=total("gpPY");
   const turnoverGrowth=totalTOPY>0?totalTO/totalTOPY-1:null;
   const gpGrowth=totalGPPY>0?totalGP/totalGPPY-1:null;
   const money=v=>v===null||!Number.isFinite(v)?"—":fmt(v)+" €";
   const signedMoney=v=>v===null||!Number.isFinite(v)?"—":(v>0?"+":"")+money(v);
   const signedCount=v=>(v>0?"+":"")+fmt(v);
   const pct=v=>v===null||!Number.isFinite(v)?"—":(v*100).toLocaleString("bg-BG",{maximumFractionDigits:1})+"%";
   const change=c=>c.to-c.toPY;
   const growth=c=>c.toPY>0?c.to/c.toPY-1:null;
   const margin=c=>c.to>0?c.gp/c.to:null;
   const marginPY=c=>c.toPY>0?c.gpPY/c.toPY:null;
   const ranked=[...active].sort((a,b)=>b.to-a.to);
   const growing=customers.filter(c=>change(c)>0).sort((a,b)=>change(b)-change(a));
   const declining=customers.filter(c=>change(c)<0).sort((a,b)=>change(a)-change(b));
   const growthRanked=customers.filter(c=>growth(c)!==null&&change(c)>0).sort((a,b)=>growth(b)-growth(a));
   const byGP=[...active].sort((a,b)=>b.gp-a.gp);
   const lowMargin=[...active].filter(c=>margin(c)!==null).sort((a,b)=>margin(a)-margin(b));
   const gpMarginDeclines=[...active].filter(c=>margin(c)!==null&&marginPY(c)!==null&&margin(c)<marginPY(c))
    .sort((a,b)=>(margin(a)-marginPY(a))-(margin(b)-marginPY(b)));
   const assessCustomerRisk=c=>{
    const signals=[];
    const formatRiskValue=v=>Math.abs(v).toLocaleString("bg-BG",{maximumFractionDigits:1});

    if(c.toPY>0){
     if(c.to<=0){
      signals.push({level:"high",label:"Нулев оборот YTD при положителен PY"});
     }else{
      const decline=(c.to/c.toPY-1)*100;
            if(decline <= -15){
       signals.push({level:"high",label:"Спад на оборота "+formatRiskValue(decline)+"%"});
      }else if(decline <= -10){
       signals.push({level:"medium",label:"Спад на оборота "+formatRiskValue(decline)+"%"});
      }
     }
    }

    if(c.gpPY>0){
     const decline=(c.gp/c.gpPY-1)*100;
     if(decline < -25){
      signals.push({level:"high",label:"Спад на GP "+formatRiskValue(decline)+"%"});
     }else if(decline < -10){
      signals.push({level:"medium",label:"Спад на GP "+formatRiskValue(decline)+"%"});
     }
    }

    const currentMargin=margin(c);
    const previousMargin=marginPY(c);

    if(currentMargin!==null&&previousMargin!==null){
     const marginDelta=(currentMargin-previousMargin)*100;

     if(marginDelta < -5){
      signals.push({level:"high",label:"Спад на GP% "+formatRiskValue(marginDelta)+" п.п."});
     }else if(marginDelta < -2){
      signals.push({level:"medium",label:"Спад на GP% "+formatRiskValue(marginDelta)+" п.п."});
     }
    }

    const highCount=signals.filter(s=>s.level==="high").length;
    const mediumCount=signals.filter(s=>s.level==="medium").length;

    const level=highCount>0||mediumCount>=2
     ?"Висок риск"
     :mediumCount===1
      ?"Среден риск"
      :"Нисък риск";

    return {level,signals,highCount,mediumCount};
   };

   const riskCustomers=customers
    .map(c=>({...c,risk:assessCustomerRisk(c)}))
    .filter(c=>c.risk.level!=="Нисък риск")
    .sort((a,b)=>{
     const rank={"Висок риск":2,"Среден риск":1};
     return rank[b.risk.level]-rank[a.risk.level]
      ||b.risk.highCount-a.risk.highCount
      ||b.risk.mediumCount-a.risk.mediumCount
      ||b.toPY-a.toPY;
    });

   const highRiskCustomers=riskCustomers.filter(c=>c.risk.level==="Висок риск");
   const mediumRiskCustomers=riskCustomers.filter(c=>c.risk.level==="Среден риск");

   const result=el("div","wurth-answer-card");
      const addFacts=(title,items)=>{
    result.append(el("div","wurth-subheading",title));
    const facts=el("div","wurth-answer-facts");
    items.forEach(([label,value])=>{
     const item=el("div","wurth-answer-fact");
     item.append(el("span","wurth-kpi-label",label),el("strong","wurth-kpi-value",value));
     facts.append(item);
    });
    result.append(facts);
   };
   const addCustomerComparisons=items=>{
    result.append(el("div","wurth-subheading","Показатели на клиента · YTD спрямо PY"));
    const grid=el("div","wurth-customer-comparison-grid");
    items.forEach(item=>{
     const tone=item.currentValue===null||item.previousValue===null
      ?"neutral"
      :item.currentValue>item.previousValue
       ?"good"
       :item.currentValue<item.previousValue
        ?"bad"
        :"neutral";
     const card=el("div","wurth-customer-comparison");
     card.append(
      el("span","wurth-customer-comparison-label",item.label),
      el("strong","wurth-customer-current",item.currentText),
      el("span","wurth-customer-previous","PY · "+item.previousText),
      el("span","wurth-customer-delta "+tone,
       (tone==="good"?"▲ ":tone==="bad"?"▼ ":"• ")+item.deltaText)
     );
     grid.append(card);
    });
    result.append(grid);
   };
   const addSection=(title,items,formatter,limit=5)=>{
    if(!items.length){
     result.append(el("p","wurth-answer-note","Няма записи за тази категория."));
     return;
    }
    result.append(el("div","wurth-subheading",title));
    const list=el("div","wurth-metric-list");
    items.slice(0,limit).forEach(c=>{
     const line=el("div","wurth-metric-row");
     line.append(
      el("span","wurth-metric-name",c.name+" · ID "+c.id),
      el("strong","wurth-metric-value",formatter(c))
     );
     list.append(line);
    });
    result.append(list);
   };
   const summary=()=>{
    result.append(el("div","wurth-answer-title","CUSTOMER INTELLIGENCE · "+customers.length+" уникални клиента"));
    addFacts("Обобщение на клиентската база",[
     ["Оборот YTD",money(totalTO)],
     ["Оборот PY",money(totalTOPY)],
     ["Промяна на оборота",signedMoney(totalTO-totalTOPY)],
     ["Ръст на оборота",pct(turnoverGrowth)],
     ["GP YTD",money(totalGP)],
     ["GP%",pct(totalTO>0?totalGP/totalTO:null)],
     ["Активни клиенти YTD",fmt(active.length)],
     ["Активни клиенти PY",fmt(activePY.length)],
     ["Нетна промяна на активните",signedCount(active.length-activePY.length)]
    ]);
        addSection("Клиенти с оборот само през YTD",currentOnly,c=>money(c.to)+" · GP "+pct(margin(c)),5);
    addSection("Клиенти с оборот през PY, но без положителен YTD",lost,c=>money(c.toPY)+" PY · "+money(c.to)+" YTD",5);
    result.append(el("p","wurth-answer-note",
     "Методология: редовете са обединени по CustomerId, включително когато клиентът има повече от един SR_Code. Активен клиент = сумарен оборот YTD над 0. „Само през YTD“ и „без положителен YTD“ са сравнения между двата отчетни периода, не доказателство за нов или окончателно загубен клиент. За реактивация в рамките на 12 месеца е необходима месечна история."
    ));
   };

   const matched=customers.filter(c=>{
    const name=c.name.toLowerCase();
    const id=c.id.toLowerCase();
    return q.length>=3&&(name.includes(q)||q.includes(name)||(id.length>=4&&(id===q||q.includes(" "+id)||q.endsWith(id))));
      }).sort((a,b)=>b.to-a.to);

   if(matched.length){
    result.append(el("div","wurth-answer-title",matched.length===1?"КЛИЕНТСКИ ПРОФИЛ":"НАМЕРЕНИ КЛИЕНТИ · "+matched.length));
        addSection("Резултати",matched,c=>{
     const bonus=split.bonus.get(c.id.replace(/\.0$/,""));
     return money(c.to)+" · Δ "+signedMoney(change(c))+" · GP "+pct(margin(c))+
      (bonus?" · Бонуси YTD "+money(bonus.ytd)+" · PY "+money(bonus.py)+" · нетен оборот YTD "+money(c.to+bonus.ytd):"");
    },5);
        if(matched.length===1){
     const c=matched[0];
     const turnoverDelta=change(c);
     const gpDelta=c.gp-c.gpPY;
     const quantityDelta=c.qty-c.qtyPY;
     const currentMargin=margin(c);
     const previousMargin=marginPY(c);
     const marginDelta=currentMargin!==null&&previousMargin!==null
      ?(currentMargin-previousMargin)*100:null;

     const percentagePoints=v=>v===null||!Number.isFinite(v)
      ?"—"
      :(v>0?"+":"")+v.toLocaleString("bg-BG",{maximumFractionDigits:2})+" п.п.";

     const turnoverAssessment=turnoverDelta>0
      ?"Положителна динамика на оборота"
      :turnoverDelta<0
       ?"Спад на оборота"
       :"Без промяна на оборота";

     const marginAssessment=marginDelta===null
      ?"Няма достатъчно данни за сравнение на GP%"
      :marginDelta>0
       ?"Подобрена рентабилност"
       :marginDelta<0
        ?"Влошена рентабилност"
        :"Без промяна на GP%";

          addFacts("Идентификация на клиента",[
      ["CustomerId",c.id],
      ["SR код",c.owner||"Няма данни"]
     ]);

     addCustomerComparisons([
      {
       label:"Оборот",
       currentValue:c.to,
       previousValue:c.toPY,
       currentText:money(c.to),
       previousText:money(c.toPY),
       deltaText:signedMoney(turnoverDelta)
      },
      {
       label:"GP",
       currentValue:c.gp,
       previousValue:c.gpPY,
       currentText:money(c.gp),
       previousText:money(c.gpPY),
       deltaText:signedMoney(gpDelta)
      },
      {
       label:"GP%",
       currentValue:currentMargin,
       previousValue:previousMargin,
       currentText:pct(currentMargin),
       previousText:pct(previousMargin),
       deltaText:percentagePoints(marginDelta)
      },
      {
       label:"Количество",
       currentValue:c.qty,
       previousValue:c.qtyPY,
       currentText:fmt(c.qty),
       previousText:fmt(c.qtyPY),
       deltaText:signedCount(quantityDelta)
      },
      {
       label:"Различни артикули · сбор по редове",
       currentValue:c.arts,
       previousValue:c.artsPY,
       currentText:fmt(c.arts),
       previousText:fmt(c.artsPY),
       deltaText:signedCount(c.arts-c.artsPY)
      }
     ]);

     addFacts("Оценка на развитието",[
      ["Оборот",turnoverAssessment],
      ["Рентабилност",marginAssessment]
     ]);
     const customerRisk=assessCustomerRisk(c);

     addFacts("Оценка на риска",[
      ["Ниво на риск",customerRisk.level],
      ["Рискови сигнали",customerRisk.signals.length
       ?customerRisk.signals.map(s=>s.label).join(" · ")
       :"Няма установени рискови сигнали"]
     ]);
    }
      }else if(/риск|рисков|застраш/.test(q)){
    result.append(el("div","wurth-answer-title","CUSTOMER RISK · ОЦЕНКА НА КЛИЕНТСКИЯ РИСК"));

    addFacts("Обхват на риска",[
     ["Клиенти с висок риск",fmt(highRiskCustomers.length)],
     ["Клиенти със среден риск",fmt(mediumRiskCustomers.length)],
     ["Общо рискови клиенти",fmt(riskCustomers.length)],
     ["Анализирани клиенти",fmt(customers.length)]
    ]);

    addSection(
     "Клиенти с висок риск",
     highRiskCustomers,
     c=>"PY "+money(c.toPY)+" · "+c.risk.signals.map(s=>s.label).join(" · "),
     10
    );

    addSection(
     "Клиенти със среден риск",
     mediumRiskCustomers,
     c=>"PY "+money(c.toPY)+" · "+c.risk.signals.map(s=>s.label).join(" · "),
     10
    );

    result.append(el("p","wurth-answer-note",
     "Методология: висок риск при поне един високорисков сигнал или два и повече среднорискови сигнала. Среден риск при точно един среднорисков сигнал. Сравненията се правят спрямо положителна база PY. Липсващата база не се отчита като риск. Анализът не включва задължения, кредитен риск или месечна тенденция."
    ));
}else if(/загуб|без оборот|без положителен|без текущ|неактив|изгуб/.test(q)){
    result.append(el("div","wurth-answer-title","КЛИЕНТИ БЕЗ ПОЛОЖИТЕЛЕН ОБОРОТ ПРЕЗ YTD"));
    addFacts("Обхват",[
     ["Клиенти с оборот PY",fmt(activePY.length)],
     ["Без положителен оборот YTD",fmt(lost.length)],
     ["Оборот PY на тези клиенти",money(lost.reduce((s,c)=>s+c.toPY,0))]
    ]);
    addSection("Клиенти с най-висок оборот през PY",lost.sort((a,b)=>b.toPY-a.toPY),c=>money(c.toPY)+" PY · "+money(c.to)+" YTD",10);
    result.append(el("p","wurth-answer-note","Това са клиенти с положителен оборот през PY и нулев или отрицателен сумарен оборот през YTD. Не означава автоматично окончателно прекратено партньорство."));
      }else if(/нови клиент|нов клиент|нов оборот|само през ytd|само през 20\d\d|първи оборот/.test(q)){
    result.append(el("div","wurth-answer-title","КЛИЕНТИ С ОБОРОТ САМО ПРЕЗ YTD"));
    addFacts("Обхват",[
     ["Брой клиенти",fmt(currentOnly.length)],
     ["Общ оборот YTD",money(currentOnly.reduce((s,c)=>s+c.to,0))],
     ["Общ GP YTD",money(currentOnly.reduce((s,c)=>s+c.gp,0))]
    ]);
    addSection("Най-голям оборот",currentOnly,c=>money(c.to)+" · GP "+pct(margin(c)),10);
    result.append(el("p","wurth-answer-note","Справката доказва липса на положителен оборот през сравнимия PY период, но не доказва, че клиентът е нов за Würth."));
   }else if(/gp\s*%|марж|рентабил/.test(q)){
    result.append(el("div","wurth-answer-title","GP% ПО КЛИЕНТИ"));
    addSection("Клиенти с най-нисък GP%",lowMargin,c=>pct(margin(c))+" · оборот "+money(c.to)+" · GP "+money(c.gp),10);
    addSection("Клиенти с най-голям спад на GP%",gpMarginDeclines,c=>pct(margin(c))+" спрямо "+pct(marginPY(c)),10);
   }else if(/ръст.*gp|gp.*ръст|промяна.*gp/.test(q)){
    result.append(el("div","wurth-answer-title","ДВИЖЕНИЕ НА GP ПО КЛИЕНТИ"));
    addFacts("Общо",[
     ["GP YTD",money(totalGP)],
     ["GP PY",money(totalGPPY)],
     ["Промяна на GP",signedMoney(totalGP-totalGPPY)],
     ["Ръст на GP",pct(gpGrowth)]
    ]);
    addSection("Най-голям положителен принос към GP",customers.filter(c=>c.gp-c.gpPY>0).sort((a,b)=>(b.gp-b.gpPY)-(a.gp-a.gpPY)),c=>signedMoney(c.gp-c.gpPY)+" · GP "+money(c.gp),10);
    addSection("Най-голям спад на GP",customers.filter(c=>c.gp-c.gpPY<0).sort((a,b)=>(a.gp-a.gpPY)-(b.gp-b.gpPY)),c=>signedMoney(c.gp-c.gpPY)+" · GP "+money(c.gp),10);
   }else if(/печал|\bgp\b|брутн/.test(q)){
    result.append(el("div","wurth-answer-title","БРУТНА ПЕЧАЛБА ПО КЛИЕНТИ"));
    addSection("Топ клиенти по GP",byGP,c=>money(c.gp)+" · GP% "+pct(margin(c)),10);
   }else if(/спад|намал|отрицател/.test(q)){
    result.append(el("div","wurth-answer-title","КЛИЕНТИ С НАЙ-ГОЛЯМ СПАД НА ОБОРОТА"));
    addSection("Най-голям спад в стойност",declining,c=>signedMoney(change(c))+" · YTD "+money(c.to)+" · PY "+money(c.toPY),10);
   }else if(/процентен ръст|най-висок процент|ръст в %/.test(q)){
    result.append(el("div","wurth-answer-title","КЛИЕНТИ С НАЙ-ВИСОК ПРОЦЕНТЕН РЪСТ"));
    addSection("Ръст спрямо PY",growthRanked,c=>pct(growth(c))+" · "+signedMoney(change(c)),10);
   }else if(/ръст|растеж|увелич|положител/.test(q)){
    result.append(el("div","wurth-answer-title","КЛИЕНТИ С НАЙ-ГОЛЯМ РЪСТ НА ОБОРОТА"));
    addSection("Положителна промяна в стойност",growing,c=>signedMoney(change(c))+" · YTD "+money(c.to)+" · PY "+money(c.toPY),10);
      }else if(/обобщ|общ|активни клиент|клиентска база|колко.*клиент|брой.*клиент|анализ.*клиент|клиент.*анализ/.test(q)){
    summary();
   }else if(/топ|класац|най-голям|водещ|оборот|продаж/.test(q)){
    result.append(el("div","wurth-answer-title","ТОП КЛИЕНТИ ПО ОБОРОТ"));
    addSection("Топ 10 по YTD оборот",ranked,c=>money(c.to)+" · GP "+pct(margin(c))+" · Δ "+signedMoney(change(c)),10);
   }else{
    empty(ui.answer,
     "Разпознах клиентската справка. Мога да анализирам:\n"+
     "• Обобщение и активни клиенти\n"+
     "• Топ клиенти по оборот или GP\n"+
     "• Най-голям ръст или спад на оборота\n"+
     "• Клиенти с най-нисък GP%\n"+
     "• Клиенти с оборот само през YTD\n"+
     "• Клиенти с оборот през PY, но без положителен YTD\n"+
     "• Конкретен клиент по име или CustomerId\n\n"+
     "Забележка: реактивация за 12 месеца изисква месечна история."
    );
    return;
   }

      result.append(el("p","wurth-answer-note",
    "Източник: заредената клиентска справка. Сумирането е по CustomerId; стойностите са в EUR. GP% е изчислен като сумарен GP / сумарен оборот за съответния период."
   ));
   result.prepend(el("p","wurth-answer-note",
    "ОБХВАТ: само клиенти на Trade Юг (SR_CustBelongTo_Code "+[...tradeYugCodes].join(", ")+"). Това не е целият отчет."
   ));
   ui.answer.replaceChildren(result);
   return;
  }
if(/колко реда|брой редове|записа|клиента общо/.test(q)){
   empty(ui.answer,"В таблицата има "+state.dataRows.length+" реда с данни.");
   return;
  }

  const cols=numericColumns();
  const terms=[
   {re:/оборот|продаж|sales|turnover/,keys:/оборот|продаж|sales|turnover|revenue/i},
   {re:/печал|брут|gross profit|gp/,keys:/печал|брут|gross profit|\bgp\b/i},
   {re:/марж|margin/,keys:/марж|margin/i},
   {re:/колич|брой|quantity/,keys:/колич|брой|quantity|qty/i}
  ];
  let col=null;
  for(const term of terms){
   if(term.re.test(q)){
    col=cols.find(c=>term.keys.test(c.name));
    if(col)break;
   }
  }
  if(!col)col=cols.find(c=>q.includes(c.name.toLowerCase()));
  if(!col){
   empty(ui.answer,"Не успях да определя коя числова колона трябва да анализирам. Провери имената на колоните или задай въпрос с точното име на колоната.");
   return;
  }

  const values=col.values;
  const sum=values.reduce((a,b)=>a+b,0);
  const avg=sum/values.length;
  const min=Math.min(...values);
  const max=Math.max(...values);
  const result=el("div","wurth-answer-card");
  result.append(el("div","wurth-answer-title","Локален анализ · "+col.name));
  const facts=el("div","wurth-answer-facts");
  [["Обща стойност",fmt(sum)],["Средно",fmt(avg)],["Минимум",fmt(min)],["Максимум",fmt(max)],["Числови записа",fmt(values.length)]].forEach(([k,v])=>{
   const item=el("div","wurth-answer-fact");
   item.append(el("span","wurth-kpi-label",k),el("strong","wurth-kpi-value",v));
   facts.append(item);
  });
  result.append(facts,el("p","wurth-answer-note","Изчислено локално от колоната „"+col.name+"“. Това не е AI заключение и не включва групиране по клиенти или продуктови категории."));
  ui.answer.replaceChildren(result);
 }

 function reset(){
  state.fileName="";
  state.workbook=[];
  state.sheetName="";
  state.rows=[];
  state.headers=[];
  state.dataRows=[];

  ui.file.value="";
  ui.sheet.replaceChildren(el("option","","Избери лист"));
  ui.sheet.disabled=true;
  if(ui.quickQuestion){
   ui.quickQuestion.replaceChildren(
    el("option","","Първо зареди отчет")
   );
   ui.quickQuestion.disabled=true;
  }
    ui.details.textContent="Няма зареден файл.";
  ui.fileMetrics?.replaceChildren();

  empty(ui.summary,"Качи Excel или CSV отчет, за да започне анализът.");
  empty(ui.preview,"Прегледът на таблицата ще се появи тук.");
  if(ui.areaManager)empty(ui.areaManager,"Зареди клиентски отчет, за да се покажат резултатите на шестте търговци.");
  empty(ui.answer,"Тук ще се показват резултатите от локалния анализ.");

  setStatus("Очаква се файл.");
 }

 ui.file.addEventListener("change",async()=>{
  const file=ui.file.files?.[0];
  if(!file)return;

  reset();
  state.fileName=file.name;
  setStatus("Прочитане на файла…");

  try{
   const ext=file.name.toLowerCase().split(".").pop();

   if(ext==="xlsx"){
    state.workbook=await parseXlsx(file);
   }else if(ext==="csv"||ext==="tsv"){
        const buffer=await file.arrayBuffer();
    let text;
    try{text=new TextDecoder("utf-8",{fatal:true}).decode(buffer);}
    catch{text=new TextDecoder("windows-1251").decode(buffer);}
    const delimiter=ext==="tsv"?"\t":detectDelimiter(text);
    state.workbook=[{name:"Данни",rows:parseCsv(text,delimiter)}];
   }else{
    throw new Error("Поддържат се .xlsx, .csv и .tsv. Старият .xls формат не се поддържа в тази версия.");
   }

   ui.sheet.replaceChildren();
   state.workbook.forEach(s=>ui.sheet.append(el("option","",s.name)));
   ui.sheet.disabled=state.workbook.length<2;
   loadSheet(state.workbook[0].name);

  }catch(error){
   reset();
   setStatus(error.message||"Възникна грешка при прочитане на файла.","error");
  }
 });

 ui.sheet.addEventListener("change",()=>loadSheet(ui.sheet.value));
 ui.ask.addEventListener("click",parseQuestion);
 ui.quickQuestion.addEventListener("change",()=>{
  const question=ui.quickQuestion.value;

  if(!question)return;

  ui.question.value=question;
  parseQuestion();
 });

 ui.question.addEventListener("keydown",e=>{
  if(e.key==="Enter"){
   e.preventDefault();
   parseQuestion();
  }
 });

 ui.clear.addEventListener("click",reset);
  const npfButton=el("button","btn secondary small","NoProductFamily: изключен");
 npfButton.type="button";
 npfButton.style.setProperty("background-color","#2563eb","important");
 npfButton.style.setProperty("color","#ffffff","important");
 npfButton.style.setProperty("border-color","#1d4ed8","important");
 npfButton.style.setProperty("border-radius","9px","important");
 npfButton.style.setProperty("font-weight","700","important");
 npfButton.style.setProperty("box-shadow","0 2px 5px rgba(37,99,235,.22)","important");
 npfButton.style.setProperty("cursor","pointer","important");
 ui.summary.before(npfButton);
 npfButton.addEventListener("click",()=>{
  state.includeNoPF=!state.includeNoPF;
  npfButton.textContent="NoProductFamily: "+(state.includeNoPF?"включен":"изключен");
  if(!state.dataRows.length)return;
  renderSummary();
  if(ui.answer.querySelector(".wurth-answer-card"))parseQuestion();
 });

  

reset();
})();
