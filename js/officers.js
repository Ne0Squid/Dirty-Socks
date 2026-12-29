// Officer desk (/officers): the officer tools from the sign-up page, in the redesign. Uses the same login and the same /api/signup calls,
// and the server checks officer access on every one of them. Hiding this page from others is only a courtesy.
(function(){
document.getElementById("yr").textContent=new Date().getFullYear();
const Q=new URLSearchParams(location.search),LOCAL=location.hostname==="localhost"&&Q.get("api");
const API=(LOCAL||window.DS_API||"").replace(/\/+$/,""),SKEY="ds-session",desk=document.getElementById("desk");
const RAID={barrow:"The Barrow Deeps",hyjal:"Hyjal Summit"},NIGHT={wednesday:"Wednesday",thursday:"Thursday"};
const SLOT={main:"Main tank",off:"Off tank",heal:"Healer",dps:"DPS","bak-tank":"Backup tank","bak-heal":"Backup healer","bak-dps":"Backup DPS"};
const FOR={Tank:["main","off"],Healer:["heal"],DPS:["dps"]},BAK={Tank:"bak-tank",Healer:"bak-heal",DPS:"bak-dps"};
const K={Druid:"#ff8a24",Hunter:"#abd473",Mage:"#4fcbee",Paladin:"#f58cba",Priest:"#eceaf0",Rogue:"#fff569",Shaman:"#4b9dff",Warlock:"#a99be0",Warrior:"#cfa679"};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"),key=s=>String(s).toLowerCase().replace(/\s+/g," ").trim();
const full=m=>[m.name,m.surname].filter(Boolean).join(" "),list=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a.at(-1);
const S={me:null,rows:[],layout:{},roster:[],by:{},tab:"barrow",note:"",err:"",busy:false,sure:""};
const token=()=>{try{return localStorage.getItem(SKEY)}catch{return null}};
async function call(path,method,body){
  const r=await fetch(API+path,{method:method||"GET",headers:{Authorization:"Bearer "+token(),"Content-Type":"application/json"},body:body&&JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));
  if(r.status===401){try{localStorage.removeItem(SKEY)}catch{}S.me=null;window.dispatchEvent(new Event("ds-auth"));throw Error("Your session ended. Please log in again.")}
  if(!r.ok)throw Error(j.error||"Something went wrong. Please try again.");
  return j;
}
const on=(s,r)=>s.raid==="both"||s.raid===r,st=(s,r)=>s.statuses?.[r]||"pending",slot=(s,r)=>s.slots?.[r]||"",bucket=v=>v.startsWith("bak")?"bak":v;
const used=(r,b,skip)=>S.rows.filter(s=>s!==skip&&on(s,r)&&slot(s,r)&&bucket(slot(s,r))===b).length,cap=(r,b)=>S.layout[r]?.[b]||0;
const options=(r,cur,skip)=>Object.entries(SLOT).map(([v,l])=>{const b=bucket(v),n=used(r,b,skip);return`<option value="${v}"${v===cur?" selected":""}${n>=cap(r,b)&&v!==cur?" disabled":""}>${l} (${used(r,b)}/${cap(r,b)})</option>`}).join("");
const who=s=>{const m=S.by[key(s.character)];return m?{m,t:`Level ${m.level} ${[m.spec,m.cls].filter(Boolean).join(" ")}`}:{t:"Not on the guild roster"}};
const id=(s,r)=>`data-i="${S.rows.indexOf(s)}" data-r="${r}"`;
// The first open spot that fits the roles they offered, then a backup spot.
const spot=(s,r)=>[...s.roles.flatMap(x=>FOR[x]||[]),...s.roles.map(x=>BAK[x]).filter(Boolean)].find(v=>used(r,bucket(v))<cap(r,bucket(v)))||"";
const remove=(s,r)=>{const k=s.sub+s.character+r;return S.sure===k?`<button class="btn" type="button" data-do="del" ${id(s,r)}>Yes, remove</button> <button class="btn g" type="button" data-do="no">Keep</button>`:`<button class="btn g" type="button" data-do="sure" ${id(s,r)} aria-label="Remove ${esc(s.character)} from ${RAID[r]}">Remove</button>`};
function view(){
  const note=S.note?`<div class="panel note" role="alert">${esc(S.note)}</div>`:"";
  if(!token())return note+`<h2>Officers only</h2><p class="dim" style="margin:10px 0 20px">Log in with Battle.net to open the desk.</p><button class="btn" type="button" data-do="login">Log in with Battle.net</button>`;
  if(S.err)return`<div class="panel note" role="alert">${esc(S.err)}</div><button class="btn" type="button" data-do="retry">Try again</button>`;
  if(!S.me)return'<p class="dim">Loading the desk…</p>';
  if(!S.me.officer)return`<h2>Officers only</h2><p class="dim" style="margin:10px 0 20px">You’re logged in as ${esc(S.me.battletag)}, which isn’t an officer account.</p><a class="btn" href="/signup">Go to raid sign-up</a>`;
  const r=S.tab,wait=["barrow","hyjal"].flatMap(x=>S.rows.filter(s=>on(s,x)&&st(s,x)==="pending").map(s=>[s,x]));
  const line=S.rows.filter(s=>on(s,r)&&st(s,r)==="approved"),ord=Object.keys(SLOT);line.sort((a,b)=>(ord.indexOf(slot(a,r))+99)%99-(ord.indexOf(slot(b,r))+99)%99||a.character.localeCompare(b.character));
  const no=S.rows.filter(s=>on(s,r)&&st(s,r)==="declined"),taken=new Set(S.rows.filter(s=>on(s,r)).map(s=>key(s.character)));
  const free=S.roster.filter(m=>m.level>=10&&!taken.has(key(full(m)))).sort((a,b)=>b.level-a.level||full(a).localeCompare(full(b)));
  const link=s=>who(s).m?`<a href="/character?c=${encodeURIComponent(key(s.character).replace(/['’]/g,"").replace(/ /g,"-"))}">${esc(s.character)}</a>`:`<b>${esc(s.character)}</b>`;
  return note+(wait.length?`<h2 style="margin-bottom:14px">Waiting for you</h2>`+wait.map(([s,x])=>{const v=spot(s,x);return`<div class="panel ask"><div><h3>${esc(s.character)}</h3><p>${RAID[x]}, as ${esc(list(s.roles))}. ${esc(list(s.nights.map(n=>NIGHT[n]||n)))}.</p><p class="dim sm">${esc(who(s).t)}${s.battletag?`, ${esc(s.battletag)}`:""}${s.verified?"":", not confirmed by Battle.net"}</p>${s.note?`<p>“${esc(s.note)}”</p>`:""}</div><div class="row"><button class="btn" type="button" data-do="ok" data-v="${v}" ${id(s,x)}>${v?"Approve as "+(v==="dps"?"DPS":SLOT[v].toLowerCase().replace("dps","DPS")):"Approve, no slot"}</button><button class="btn g" type="button" data-do="decline" ${id(s,x)}>Decline</button></div></div>`}).join(""):'<p class="dim">No sign-ups are waiting.</p>')
  +`<div class="tabs">${Object.entries(RAID).map(([k,n])=>`<button type="button" data-do="tab" data-r="${k}" aria-pressed="${k===r}">${n}</button>`).join("")}</div>
  <div class="fill">${[["main","main tank"],["off","off tank"],["heal","healers"],["dps","DPS"],["bak","backups"]].map(([b,l])=>`<span><b>${used(r,b)}/${cap(r,b)}</b>${l}</span>`).join("")}</div>
  <div class="panel tb">${line.length?`<table><thead><tr><th>Player</th><th>Class</th><th>Slot</th><th></th></tr></thead><tbody>${line.map(s=>{const w=who(s),v=slot(s,r);return`<tr><td data-l="Player">${link(s)}${s.manual?'<div class="dim sm">Added by an officer</div>':""}</td><td data-l="Class"${w.m?` style="color:${K[w.m.cls]||"inherit"}"`:""}>${esc(w.m?[w.m.spec,w.m.cls].filter(Boolean).join(" "):w.t)}</td><td data-l="Slot"><select class="${v?"":"need"}" data-do="slot" ${id(s,r)} aria-label="Slot for ${esc(s.character)}"><option value="">${v?"No slot":"Choose a slot"}</option>${options(r,v,s)}</select></td><td data-l=""><div class="row" style="justify-content:inherit;display:inline-flex">${remove(s,r)}</div></td></tr>`}).join("")}</tbody></table>`:'<p style="padding:14px 0">No one is in this lineup yet.</p>'}</div>
  <h3 style="margin:30px 0 12px">Add a guild member</h3><div class="row"><select id="add-who" aria-label="Guild member">${free.map(m=>`<option value="${esc(full(m))}">${esc(full(m))} (${m.level} ${esc(m.cls)})</option>`).join("")}</select><select id="add-slot" aria-label="Slot">${options(r,"")}<option value="">No slot yet</option></select><button class="btn" type="button" data-do="add"${free.length?"":" disabled"}>Add player</button></div>
  ${no.length?`<details><summary>Declined (${no.length})</summary><div class="panel tb" style="margin-top:12px"><table><tbody>${no.map(s=>`<tr><td data-l="Player">${link(s)}</td><td data-l="Role">${esc(list(s.roles))}</td><td data-l=""><div class="row" style="justify-content:inherit;display:inline-flex"><button class="btn g" type="button" data-do="undo" ${id(s,r)}>Move back to waiting</button>${remove(s,r)}</div></td></tr>`).join("")}</tbody></table></div></details>`:""}
  <p class="dim sm" style="margin-top:30px">Changes show on the <a href="/raid-roster">Raid Roster</a> right away.</p>`;
}
function draw(){
  const keep=["add-who","add-slot"].map(i=>[i,document.getElementById(i)?.value]),open=desk.querySelector("details")?.open;
  desk.innerHTML=view();
  keep.forEach(([i,v])=>{const e=document.getElementById(i);if(!e)return;const o=[...e.options].find(o=>o.value===v&&!o.disabled)||[...e.options].find(o=>!o.disabled);if(o)e.value=o.value});
  if(open&&desk.querySelector("details"))desk.querySelector("details").open=true;
}
async function refresh(){const l=await call("/api/signups");S.rows=l.signups;S.layout=l.layout}
async function boot(){
  S.err="";
  if(token()&&API)try{
    if(!S.roster.length){const g=await fetch("guild-data.json").then(r=>r.json()).catch(()=>({}));S.roster=g.roster||[];S.roster.forEach(m=>S.by[key(full(m))]=m)}
    S.me=await call("/api/me");if(S.me.officer)await refresh();
  }catch(e){if(token())S.err=e.message;else S.note=e.message}
  draw();
}
async function act(f){
  if(S.busy)return;S.busy=true;S.note="";desk.querySelectorAll("button,select").forEach(b=>b.disabled=true);
  try{await f()}catch(e){S.note=e.message}
  // Always reload the list, also after an error: another officer may have changed it.
  if(token())try{await refresh()}catch(e){S.note=S.note||e.message}
  S.busy=false;S.sure="";draw();if(S.note)scrollTo({top:0});
}
const ref=(s,r,x)=>({sub:s.sub,character:s.character,raid:r,...x});
desk.addEventListener("click",e=>{
  const t=e.target.closest("button[data-do]");if(!t)return;const d=t.dataset,s=S.rows[d.i];
  if(d.do==="login")location.href=API+"/auth/login?return="+encodeURIComponent(location.origin+location.pathname+(LOCAL?"?api="+LOCAL:""));
  else if(d.do==="retry")boot();
  else if(d.do==="tab"){S.tab=d.r;S.sure="";draw()}
  else if(d.do==="sure"){S.sure=s.sub+s.character+d.r;draw();desk.querySelector('[data-do="del"]')?.focus()}
  else if(d.do==="no"){S.sure="";draw()}
  else if(d.do==="ok")act(async()=>{S.tab=d.r;await(d.v?call("/api/signup/slot","POST",ref(s,d.r,{slot:d.v})):call("/api/signup/status","POST",ref(s,d.r,{status:"approved"})))});
  else if(d.do==="decline"||d.do==="undo")act(()=>call("/api/signup/status","POST",ref(s,d.r,{status:d.do==="undo"?"pending":"declined"})));
  else if(d.do==="del")act(()=>call(`/api/signup?character=${encodeURIComponent(s.character)}&sub=${encodeURIComponent(s.sub)}&raid=${d.r}`,"DELETE"));
  else if(d.do==="add"){const c=document.getElementById("add-who").value,v=document.getElementById("add-slot").value,r=S.tab;act(()=>call("/api/signup/manual","POST",{character:c,raid:r,slot:v}))}
});
desk.addEventListener("change",e=>{const d=e.target.dataset;if(d.do==="slot"){const s=S.rows[d.i],v=e.target.value;act(()=>call("/api/signup/slot","POST",ref(s,d.r,{slot:v})))}});
// Coming back to this tab picks up what other officers did meanwhile (not while a list is open or a removal is being confirmed).
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&S.me?.officer&&!S.busy&&!S.sure)refresh().then(()=>{if(!S.busy)draw()}).catch(()=>{})});
window.addEventListener("ds-session-end",()=>{S.me=null;S.rows=[];S.note="";draw()});
boot();
})();
