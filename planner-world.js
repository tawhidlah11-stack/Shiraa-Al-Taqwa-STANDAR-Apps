"use strict";
function buildPlan({from,target,pace,study,start,unit='eighth'}){
 const max=unit==='page'?604:480;
  for(const n of [from,target,pace,study])if(!Number.isInteger(n))throw Error("أدخل أعداداً صحيحة.");
  if(from<0||target>max||target<from||from>max)throw Error("الهدف يجب أن يكون بين المحفوظ الحالي و480 ثمناً.");
  if(pace<1||pace>16||study<1||study>7)throw Error("اختر مقداراً وأيام حفظ صحيحة.");
  if(!/^20\d{2}-\d{2}-\d{2}$/.test(start))throw Error("اختر تاريخاً صحيحاً بين 2000 و2099.");
  const first=new Date(start+"T00:00:00Z");
  if(!Number.isFinite(first.getTime())||first.toISOString().slice(0,10)!==start)throw Error("اختر تاريخاً صحيحاً.");
  if(from===target)return {sessions:0,days:0,end:start,rows:[]};
  const rows=[];let done=from,day=0,sessions=0,weekStart=from+1;
  while(done<target){
    const date=new Date(first.getTime()+day*86400000).toISOString().slice(0,10);
    if(day%7===0)weekStart=done+1;
    if(day%7<study){const count=Math.min(pace,target-done);rows.push({type:"new",date,from:done+1,to:done+count,count});done+=count;sessions++}
    else{rows.push({type:"review",date,from:weekStart,to:done,count:done-weekStart+1})}
    day++;
  }
  return {sessions,days:rows.length,end:rows.at(-1).date,rows};
}
function formatEighth(ordinal,reverse){
 const n=reverse?481-ordinal:ordinal;
 return "الحزب "+(Math.floor((n-1)/8)+1)+" · الثمن "+((n-1)%8+1);
}
(() => {
const L=JSON.parse(document.getElementById("locale-data").textContent), J=JSON.parse(document.getElementById("journey-data").textContent), $=id=>document.getElementById(id), lang=document.documentElement.lang;
const nf=new Intl.NumberFormat(lang), fmt=n=>nf.format(n), dtf=new Intl.DateTimeFormat(lang,{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}), shortDtf=new Intl.DateTimeFormat(lang,{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"});
const date=s=>dtf.format(new Date(s+"T00:00:00Z")), shortDate=s=>shortDtf.format(new Date(s+"T00:00:00Z")), today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
let plan,current,full=false;const marks=new Set(), fields=["from","target","pace","study","direction","start","unit"];
const maxFor=u=>u==="page"?604:480;
function read(){return {from:Number($("from").value),target:Number($("target").value),pace:Number($("pace").value),study:Number($("study").value),start:$("start").value,direction:$("direction").value,unit:$("unit").value}}
function makeLink(c){const u=new URL(location.href);u.search="";u.hash=new URLSearchParams(c).toString();return u.href}
function setHash(c){try{history.replaceState(null,"",makeLink(c))}catch(e){}}
function formatStep(ordinal,c){const n=c.direction==="reverse"?maxFor(c.unit)+1-ordinal:ordinal;return c.unit==="page"?L[39]+" "+fmt(n):L[37]+" "+fmt(Math.floor((n-1)/8)+1)+" · "+L[38]+" "+fmt((n-1)%8+1)}
function updateMax(){const max=maxFor($("unit").value);$("from").max=max;$("target").max=max;}
const storagePrefix="shiraa.hifz.v3.";
const planKey=c=>storagePrefix+"marks."+new URLSearchParams(c).toString();
function getSaved(k){try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}}
function putSaved(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function rememberMarks(){if(current)putSaved(planKey(current),[...marks]);}
function restoreMarks(){marks.clear();const values=getSaved(planKey(current));if(Array.isArray(values))for(const i of values)if(Number.isInteger(i)&&i>=0&&i<plan.rows.length)marks.add(i);}
const range=(a,b)=>!a||a>b?J[20]:(a===b?formatStep(a,current):formatStep(a,current)+" — "+formatStep(b,current));
function nextIndex(){return plan.rows.findIndex((_,i)=>!marks.has(i))}
function renderProgress(){
 const total=plan.rows.length, count=marks.size, idx=nextIndex(), pct=total?count/total:1;
 $("progressPercent").textContent=new Intl.NumberFormat(lang,{style:"percent",maximumFractionDigits:0}).format(pct);
 $("progressCount").textContent=fmt(count)+"/"+fmt(total);
 $("planProgress").max=Math.max(1,total);$("planProgress").value=total?count:1;
 $("completeNext").disabled=idx<0;
 if(idx<0){$("nextTask").textContent=J[21];$("nextRange").textContent="";$("recentRange").textContent=J[20];$("oldRange").textContent=J[20];return}
 const r=plan.rows[idx];
 $("nextTask").textContent=shortDate(r.date)+" · "+(r.type==="review"?L[36]:L[35]);
 $("nextRange").textContent=range(r.from,r.to);
 // Suggest review only of portions preceding the next uncompleted session.
 const earlier=plan.rows.slice(0,idx).filter(v=>v.type==="new");
 const known=earlier.length?earlier.at(-1).to:current.from;
 const recent=plan.rows.slice(Math.max(0,idx-7),idx).filter(v=>v.type==="new");
 const recentStart=known>0?(recent.length?recent[0].from:Math.max(1,known-current.pace+1)):0;
 $("recentRange").textContent=range(recentStart,known);
 const older=recentStart-1;
 const chunk=Math.max(1,current.pace);
 const start=older>0?1+(idx*chunk)%older:0;
 $("oldRange").textContent=range(start,older>0?Math.min(older,start+chunk-1):0);
}
function setMarked(i,done){if(done)marks.add(i);else marks.delete(i);rememberMarks();renderProgress();}

function renderRows(){const tbody=$("rows");tbody.replaceChildren();const shown=full?plan.rows:plan.rows.slice(0,30),frag=document.createDocumentFragment();shown.forEach((r,i)=>{
const tr=document.createElement("tr");if(r.type==="review")tr.className="review-row";
const cell=v=>{const td=document.createElement("td");td.textContent=v;tr.append(td);return td};
cell(fmt(i+1)+" · "+shortDate(r.date));const tag=cell(""),b=document.createElement("span");b.className="badge";b.textContent=r.type==="new"?L[35]:L[36];tag.append(b);const f=formatStep(r.from,current),t=formatStep(r.to,current);cell(f===t?f:f+" — "+t);cell(fmt(r.count));const done=cell(""),check=document.createElement("input");check.type="checkbox";check.style.cssText="width:18px;min-height:18px;accent-color:#225b42";check.checked=marks.has(i);check.setAttribute("aria-label",L[34]+" "+fmt(i+1));check.addEventListener("change",()=>setMarked(i,check.checked));done.append(check);frag.append(tr)});
tbody.append(frag);$("planInfo").textContent=plan.rows.length===0?L[53]:(full?L[52]:L[51])+" ("+fmt(shown.length)+"/"+fmt(plan.rows.length)+")";$("expand").classList.toggle("hidden",plan.rows.length<=30);$("expand").textContent=full?L[29]:L[28];}
function render(updateUrl){try{const c=read();if(!fields.every(id=>$(id).value!==""))throw Error("missing");plan=buildPlan(c);current=c;full=false;printExpanded=false;restoreMarks();if(updateUrl)putSaved(storagePrefix+"last",c);$("error").textContent="";$("remaining").textContent=fmt(c.target-c.from);$("sessions").textContent=fmt(plan.sessions);$("days").textContent=fmt(plan.days);$("finish").textContent=plan.days?date(plan.end):L[53];$("summary").textContent=L[12]+": "+fmt(c.pace)+" · "+L[13]+": "+fmt(c.study)+" · "+L[7]+": "+(c.unit==="page"?L[9]:L[8]);const link=makeLink(c);$("whatsapp").href="https://wa.me/?text="+encodeURIComponent(L[2]+": "+link);$("shareLink").value=link;$("shareLink").classList.remove("show");$("shareStatus").textContent="";if(updateUrl)setHash(c);renderRows();renderProgress();$("results").classList.remove("hidden")}catch(e){$("error").textContent=L[50];$("results").classList.add("hidden")}}
$("start").value=today();try{
 let p=new URLSearchParams(location.hash.slice(1));
 if(!p.has("from")){const saved=getSaved(storagePrefix+"last");if(saved&&typeof saved==="object")p=new URLSearchParams(saved);}
 for(const id of fields)if(p.has(id)&&p.get(id).length<20){const el=$(id),old=el.value;el.value=p.get(id);if(el.value==="")el.value=old}
}catch(e){}updateMax();
document.querySelectorAll(".path-card").forEach(btn=>btn.addEventListener("click",()=>{
 const max=maxFor($("unit").value), from=Math.max(0,Math.min(max,Math.floor(Number($("from").value)||0)));
 $("from").value=String(from);
 $("target").value=String(btn.dataset.goal==="all"?max:Math.min(max,from+Number(btn.dataset.goal)));
 $("pace").value=btn.dataset.pace;$("study").value=btn.dataset.study;
 if(!$("start").value)$("start").value=today();
 render(true);$("settings").scrollIntoView({behavior:"smooth",block:"start"});
}));
$("completeNext").addEventListener("click",()=>{const i=nextIndex();if(i<0)return;setMarked(i,true);renderRows()});

$("planner").addEventListener("submit",e=>{e.preventDefault();render(true)});
$("unit").addEventListener("change",()=>{const max=maxFor($("unit").value),other=max===480?604:480;if(Number($("target").value)===other)$("target").value=String(max);if(Number($("target").value)>max)$("target").value=String(max);updateMax()});
$("reset").addEventListener("click",()=>{$("planner").reset();$("start").value=today();updateMax();render(true)});
$("expand").addEventListener("click",()=>{full=!full;renderRows()});
// Print every planned day, even when the screen shows only the first 30.
let printExpanded=false;
function preparePrint(){
  if(!plan||$("results").classList.contains("hidden")||full||plan.rows.length<=30)return;
  printExpanded=true;full=true;renderRows();
}
function restoreAfterPrint(){
  if(!printExpanded)return;
  printExpanded=false;full=false;renderRows();
}
window.addEventListener("beforeprint",preparePrint);
window.addEventListener("afterprint",restoreAfterPrint);
$("print").addEventListener("click",()=>{
  preparePrint();
  try{window.print()}catch(e){restoreAfterPrint();throw e}
});
$("share").addEventListener("click",async()=>{const link=makeLink(current);try{await navigator.clipboard.writeText(link);$("shareStatus").textContent=L[40];$("shareStatus").classList.add("ok")}catch(e){$("shareLink").classList.add("show");$("shareLink").focus();$("shareLink").select();$("shareStatus").textContent=L[41]}});
const go=v=>{if(!v)return;const u=new URL(v,location.href);if(location.hash)u.hash=location.hash;location.href=u.href;};
$("language").addEventListener("change",e=>go(e.target.value));
const preferred=(navigator.language||"").split("-")[0].toLowerCase();const option=[...$("language").options].find(o=>o.dataset.lang===preferred);if(option&&preferred!==lang){$("preferred").textContent="🌐 "+option.textContent;$("preferred").classList.remove("hidden");$("preferred").addEventListener("click",()=>go(option.value))}
document.querySelectorAll(".lang-list a").forEach(a=>a.addEventListener("click",e=>{if(location.hash){e.preventDefault();go(a.href)}}));render(false);
})();