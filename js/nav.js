// Shared site navigation: logo + guild name on the left, one list of links (identical on every page) on the right.
(function(){
  var nav=document.querySelector("nav");if(!nav)return;
  // Clean addresses: show /roster instead of /roster.html, and / instead of /index.html (address bar only, no reload).
  var path=location.pathname,clean=path.replace(/\/index\.html$/,"/").replace(/\.html$/,"");
  if(clean!==path&&history.replaceState)history.replaceState(history.state,"",clean+location.search+location.hash);
  var page=clean.replace(/\/+$/,"")||"/";
  var links=[["Home","/"],["News","/news"],["Roster","/roster"],["Raid Roster","/raid-roster"],["Hall of Fame","/hall-of-fame"]];
  var here=function(h){return h===page||(h!=="/"&&page.indexOf(h+"/")===0)};   // News also lights up on each post's own page (/news/<title>)
  var a=function(l){return '<a href="'+l[1]+'"'+(here(l[1])?' class="here" aria-current="page"':'')+'>'+l[0]+'</a>'};
  // Tools: the pages that are reference lists rather than guild news, grouped in one drop-down (last item in the bar, after Hall of Fame).
  var tools=[["Best in Slot","/bis"],["BiS Updates","/bis-updates"],["Dungeon Loot","/dungeon-loot"],["Patch Notes","/patch-notes"]];
  var drop=function(){var on=tools.some(function(t){return here(t[1])});
    return '<div class="navdrop"><button type="button" class="navdrop-btn'+(on?' here':'')+'" aria-haspopup="true" aria-expanded="false">Tools <i aria-hidden="true">▾</i></button>'
      +'<div class="navdrop-menu">'+tools.map(a).join("")+'</div></div>'};
  nav.innerHTML='<a class="brand" href="/" aria-label="Dirty Socks – home">'
    +'<img class="logo logo-horde" src="images/logo-horde-sm.png" alt="" width="44" height="46">'
    +'<img class="logo logo-alliance" src="images/logo-alliance-sm.png" alt="" width="44" height="46">'
    +'</a>'
    +'<div class="navlinks">'+links.map(a).join("")+drop()+'</div>'
    +'<a class="navpatch" href="/patch-notes" hidden></a>';
  var css=document.createElement("style");
  css.textContent='html{scroll-padding-top:72px;scrollbar-width:none;-ms-overflow-style:none}html::-webkit-scrollbar{display:none}'
  +'nav{position:sticky;top:env(safe-area-inset-top,0px);z-index:50;display:flex;align-items:center;justify-content:center;gap:12px 28px;flex-wrap:wrap;padding:8px max(20px,env(safe-area-inset-left,0px)) 8px max(20px,env(safe-area-inset-left,0px));border-bottom:1px solid var(--line);background:var(--surface)}'
  +'nav .brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--text)}'
  +'nav .logo{height:50px;width:auto;display:block;filter:drop-shadow(0 1px 3px rgba(0,0,0,.35))}'
  +'html:root:not([data-faction="alliance"]) nav .logo-alliance,html:root[data-faction="alliance"] nav .logo-horde{display:none}'
  +'nav .brand:focus-visible,nav .navlinks a:focus-visible,.menu-btn:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}'
  +'.navlinks{display:flex;gap:26px;flex-wrap:wrap;justify-content:center}'
  +'.navlinks a{text-decoration:none;font-weight:600;font-size:.92rem;color:var(--muted);padding:6px 0;border-bottom:2px solid transparent}'
  +'.navlinks a:hover{color:var(--text)}.navlinks a.here{color:var(--accent);border-bottom-color:var(--accent)}'
  // New patch-notes badge in the top-right slot (the Horde / Alliance switch now lives in the banner or just under the bar: js/faction.js).
  +'.navpatch{position:absolute;right:max(20px,env(safe-area-inset-right,0px));top:50%;transform:translateY(-50%);display:flex;flex-direction:column;align-items:center;gap:3px;text-decoration:none;color:var(--text)}'
  +'.navpatch[hidden]{display:none}'
  +'.navpatch:focus-visible{outline:2px solid var(--accent);outline-offset:4px;border-radius:999px}'
  +'.np-pill{display:inline-flex;align-items:center;gap:8px;font-weight:700;font-size:.82rem;white-space:nowrap;border:1px solid var(--accent);background:color-mix(in srgb,var(--accent) 14%,transparent);border-radius:999px;padding:5px 14px}'
  +'.np-pill i{width:8px;height:8px;border-radius:50%;background:var(--accent);flex:none;animation:np-pulse 1.8s infinite}'
  +'.np-pill em{font-style:normal;color:var(--accent);letter-spacing:.08em;font-size:.76rem;margin-right:-2px}'
  +'.navpatch:hover .np-pill{background:color-mix(in srgb,var(--accent) 26%,transparent)}'
  +'.navpatch small{font-size:.68rem;line-height:1;color:var(--muted);letter-spacing:.02em}'
  +'@keyframes np-pulse{0%{box-shadow:0 0 0 0 rgba(var(--glow),.5)}70%{box-shadow:0 0 0 8px rgba(var(--glow),0)}100%{box-shadow:0 0 0 0 rgba(var(--glow),0)}}'
  +'@media (prefers-reduced-motion:reduce){.np-pill i{animation:none}}'
  +'@media (max-width:520px){nav{gap:8px 10px}.np-pill{padding:4px 9px;font-size:.74rem;gap:6px}.np-pill em{font-size:.66rem}.navpatch small{font-size:.64rem}}'
  +'.menu-btn{display:none}'
  +'@media (max-width:1100px){nav{flex-wrap:wrap;justify-content:space-between}.navpatch{position:static!important;transform:none!important;order:2;margin-left:auto}.menu-btn{order:3;margin-left:0!important}nav .brand{order:1}.navlinks{order:4}.menu-btn{display:flex;align-items:center;gap:8px;background:none;border:1px solid var(--line);border-radius:6px;color:var(--text);font:inherit;font-weight:600;font-size:.9rem;padding:7px 12px;cursor:pointer}'
  +'.navlinks{display:none;flex-basis:calc(100% + 40px);flex-direction:column;gap:0;margin:2px -20px -8px;border-top:1px solid var(--line)}nav.open .navlinks{display:flex}'
  +'.navlinks a{padding:12px 20px;border-bottom:1px solid var(--line);text-align:left;font-size:.98rem}.navlinks a.here{border-bottom-color:var(--line);background:rgba(127,127,127,.1)}}'
  +'@media (max-width:420px){nav .logo{height:42px}}'
  // Tools drop-down: opens on hover (mouse), on click or Enter (touch, keyboard), closes on Escape, a click elsewhere or tabbing away.
  +'.navdrop{position:relative}'
  +'.navdrop-btn{font:inherit;font-weight:600;font-size:.92rem;color:var(--muted);background:none;border:0;border-bottom:2px solid transparent;padding:6px 0;cursor:pointer;display:inline-flex;align-items:center;gap:5px}'
  +'.navdrop-btn i{font-style:normal;font-size:.7rem;transition:transform .15s}.navdrop.open .navdrop-btn i{transform:rotate(180deg)}'
  +'.navdrop-btn:hover,.navdrop.open .navdrop-btn{color:var(--text)}.navdrop-btn.here{color:var(--accent);border-bottom-color:var(--accent)}'
  +'.navdrop-btn:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}'
  +'.navdrop-menu{display:none;position:absolute;top:100%;left:50%;transform:translateX(-50%);min-width:180px;padding-top:8px;z-index:70}'
  +'.navdrop-menu:before{content:"";position:absolute;inset:8px 0 0;background:var(--surface);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.45);z-index:-1}'
  +'.navdrop-menu{padding:12px 6px 6px}.navdrop-menu a{display:block;padding:8px 12px;border-bottom:0;border-radius:6px;white-space:nowrap}'
  +'.navdrop-menu a:hover{background:rgba(127,127,127,.14)}.navdrop-menu a.here{background:rgba(127,127,127,.1);border-bottom:0}'
  +'.navdrop.open .navdrop-menu{display:block}'
  +'@media (hover:hover) and (min-width:1101px){.navdrop:hover .navdrop-menu{display:block}.navdrop:hover .navdrop-btn i{transform:rotate(180deg)}}'
  +'@media (max-width:1100px){.navdrop-btn{display:flex;width:100%;justify-content:space-between;padding:12px 20px;border-bottom:1px solid var(--line);font-size:.98rem}.navdrop-btn.here{background:rgba(127,127,127,.1);border-bottom-color:var(--line)}'
  +'.navdrop-menu{position:static;transform:none;padding:0;background:rgba(127,127,127,.06)}.navdrop-menu:before{display:none}'
  +'.navdrop-menu a{border-radius:0;padding:12px 20px 12px 36px;border-bottom:1px solid var(--line)}}';
  document.head.appendChild(css);
  // Small screens: the links collapse behind a Menu button.
  var btn=document.createElement("button");btn.type="button";btn.className="menu-btn";
  btn.setAttribute("aria-expanded","false");btn.setAttribute("aria-label","Toggle menu");btn.textContent="☰ Menu";
  nav.insertBefore(btn,nav.querySelector(".navlinks"));
  var set=function(o){nav.classList.toggle("open",o);btn.setAttribute("aria-expanded",String(o));btn.textContent=o?"✕ Close":"☰ Menu"};
  btn.addEventListener("click",function(){set(!nav.classList.contains("open"))});
  nav.addEventListener("click",function(e){if(e.target.closest(".navlinks a"))set(false)});
  // Tools drop-down behaviour
  var dd=nav.querySelector(".navdrop"),ddb=dd.querySelector(".navdrop-btn");
  var ddset=function(o){dd.classList.toggle("open",o);ddb.setAttribute("aria-expanded",String(o))};
  ddb.addEventListener("click",function(){ddset(!dd.classList.contains("open"))});
  document.addEventListener("click",function(e){if(!dd.contains(e.target))ddset(false)});
  dd.addEventListener("focusout",function(e){if(e.relatedTarget&&!dd.contains(e.relatedTarget))ddset(false)});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&dd.classList.contains("open")){ddset(false);ddb.focus()}});
})();
// Account: a Log in button at the left of the bar and, once signed in, your highest-level character with its level.
(function(){
  var nav=document.querySelector("nav");if(!nav)return;
  var script=document.currentScript,base=(script&&script.src)||location.href;
  var KEY="ds-session",CKEY="ds-nav",TTL=10*60*1000;
  var Q=new URLSearchParams(location.search),onSignup=/\/signup(\.html)?\/?$/.test(location.pathname);
  var ls={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}},del:function(k){try{localStorage.removeItem(k)}catch(e){}}};
  // Back from Battle.net: the login hands the session over in the address. Keep it and tidy the address.
  var h=new URLSearchParams(location.hash.slice(1)),gotSession=h.get("session");
  if(gotSession)ls.set(KEY,gotSession);
  if(gotSession||(h.has("error")&&!onSignup)){
    h.delete("session");if(!onSignup)h.delete("error");
    var rest=h.toString();history.replaceState(history.state,"",location.pathname+location.search+(rest?"#"+rest:""));
  }
  function start(){
    var API=((location.hostname==="localhost"&&Q.get("api"))||window.DS_API||"").replace(/\/+$/,"");
    if(!API)return;
    var COLORS={"Death Knight":"#c41e3a","Druid":"#ff7d0a","Hunter":"#abd473","Mage":"#3fc7eb","Paladin":"#f58cba","Priest":"#c8c8c8","Rogue":"#fff569","Shaman":"#0070de","Warlock":"#8788ee","Warrior":"#c79c6e"};
    var esc=function(t){return String(t==null?"":t).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};
    var key=function(t){return String(t).toLowerCase().replace(/\s+/g," ")};
    var css=document.createElement("style");
    css.textContent='nav .acct{position:absolute;left:max(20px,env(safe-area-inset-left,0px));top:50%;transform:translateY(-50%);z-index:60}'
    +'.acct-btn{font:inherit;font-size:.82rem;font-weight:600;display:inline-flex;align-items:center;gap:8px;max-width:100%;padding:6px 14px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--text);cursor:pointer;white-space:nowrap;line-height:1.3}'
    +'.acct-btn:hover{border-color:var(--accent);color:var(--accent)}.acct-btn:focus-visible{outline:2px solid var(--accent);outline-offset:3px}'
    +'.acct-dot{width:10px;height:10px;border-radius:50%;flex:none}'
    +'.acct-name{overflow:hidden;text-overflow:ellipsis;max-width:11rem}.acct-lv{color:var(--muted);font-size:.76rem}'
    +'.acct-menu{display:none;position:absolute;top:calc(100% + 8px);left:0;min-width:210px;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:8px;box-shadow:0 8px 24px rgba(0,0,0,.45)}'
    +'.acct.open .acct-menu{display:block}'
    +'.acct-who{padding:6px 10px 8px;font-size:.78rem;color:var(--muted);border-bottom:1px solid var(--line);margin-bottom:4px}.acct-who b{display:block;color:var(--text);font-size:.88rem;word-break:break-all}'
    +'.acct-menu a,.acct-menu button{display:block;width:100%;text-align:left;padding:8px 10px;border-radius:6px;border:0;background:none;color:var(--text);font:inherit;font-size:.88rem;text-decoration:none;cursor:pointer}'
    +'.acct-menu a:hover,.acct-menu button:hover{background:rgba(127,127,127,.14);color:var(--accent)}'
    +'@media (max-width:1100px){nav .acct{position:relative;left:auto;top:auto;transform:none;order:1}}'
    +'@media (max-width:520px){.acct-btn{padding:5px 10px;gap:6px}.acct-name{max-width:7.5rem}'
    +'}';
    document.head.appendChild(css);
    var box=document.createElement("div");box.className="acct";nav.insertBefore(box,nav.firstChild);
    var cached=function(tok){try{var c=JSON.parse(ls.get(CKEY));return c&&c.t===tok.slice(-16)?c:null}catch(e){return null}};
    function draw(){
      var tok=ls.get(KEY);box.classList.remove("open");
      if(!tok){box.innerHTML='<button type="button" class="acct-btn" data-a="login">Log in</button>';return}
      var c=cached(tok)||{},ch=c.ch,bt=c.bt||"";
      var label=ch?'<i class="acct-dot" style="background:'+(COLORS[ch.c]||"var(--muted)")+'"></i><span class="acct-name">'+esc(ch.n)+'</span><span class="acct-lv">Lv '+esc(ch.l)+'</span>'
        :'<span class="acct-name">'+esc(bt?bt.split("#")[0]:"Signed in")+'</span>';
      box.innerHTML='<button type="button" class="acct-btn" data-a="menu" aria-haspopup="true" aria-expanded="false">'+label+'</button>'
        +'<div class="acct-menu" role="menu"><div class="acct-who">Signed in as<b>'+esc(bt||"your Battle.net account")+'</b>'+(c.officer?'<span>Officer</span>':'')+'</div>'
        +(ch?'<a href="/character?c='+encodeURIComponent(String(ch.n).toLowerCase().replace(/['’]/g,"").replace(/\s+/g,"-"))+(location.hostname==="localhost"&&Q.get("api")?"&api="+encodeURIComponent(Q.get("api")):"")+'" role="menuitem">My character</a>':'')
        +'<a href="/signup" role="menuitem">Raid sign-up</a>'
        +(c.officer?'<a href="/officers'+(location.hostname==="localhost"&&Q.get("api")?"?api="+encodeURIComponent(Q.get("api")):"")+'" role="menuitem">Officer desk</a>':'')
        +(c.wa?'<a href="/post-news'+(location.hostname==="localhost"&&Q.get("api")?"?api="+encodeURIComponent(Q.get("api")):"")+'" role="menuitem">Post news</a>':'')   // only people who may post ever get this link
        +'<button type="button" role="menuitem" data-a="out">Sign out</button></div>';
    }
    function refresh(){
      var tok=ls.get(KEY);if(!tok)return;
      var c=cached(tok);if(c&&Date.now()-c.at<TTL&&"wa" in c)return;   // an older saved copy without the posting flag is refreshed once
      var head={Authorization:"Bearer "+tok};
      fetch(API+"/api/me",{headers:head}).then(function(r){
        if(r.status===401){ls.del(KEY);ls.del(CKEY);draw();window.dispatchEvent(new Event("ds-session-end"));return null}
        return r.ok?r.json():null;
      }).then(function(m){
        if(!m)return;
        var chars=m.characters||[];
        // Levels from the Battle.net sign-in can be a few days old, so prefer the hourly guild roster when it knows the character.
        return(chars.length?fetch(new URL("../guild-data.json",base).href).then(function(r){return r.ok?r.json():{}}).catch(function(){return{}}):Promise.resolve({})).then(function(g){
          var lv={};(g.roster||[]).forEach(function(x){lv[key(x.name+" "+(x.surname||""))]=x.level||0});
          var best=null;
          chars.forEach(function(x){
            var n=x.surname?x.name+" "+x.surname:x.name,l=Math.max(x.level||0,lv[key(n)]||0);
            if(!best||l>best.l)best={n:n,l:l,c:x.cls};
          });
          ls.set(CKEY,JSON.stringify({t:tok.slice(-16),at:Date.now(),bt:m.battletag||"",officer:!!m.officer,wa:m.webAdmin===true,ch:best}));
          draw();
        });
      }).catch(function(){});
    }
    box.addEventListener("click",function(e){
      var b=e.target.closest("button");if(!b)return;
      var a=b.getAttribute("data-a");
      if(a==="login"){
        location.href=API+"/auth/login?return="+encodeURIComponent(location.origin+location.pathname+(location.hostname==="localhost"&&Q.get("api")?"?api="+encodeURIComponent(Q.get("api")):""));
      }else if(a==="menu"){
        var open=!box.classList.contains("open");box.classList.toggle("open",open);b.setAttribute("aria-expanded",String(open));
      }else if(a==="out"){
        ls.del(KEY);ls.del(CKEY);window.dispatchEvent(new Event("ds-session-end"));
        if(onSignup||/\/post-news(\.html)?\/?$/.test(location.pathname)){location.reload();return}   // these pages change completely when signed out
        draw();
      }
    });
    document.addEventListener("click",function(e){if(!box.contains(e.target))box.classList.remove("open")});
    document.addEventListener("keydown",function(e){if(e.key==="Escape"&&box.classList.contains("open")){box.classList.remove("open");var b=box.querySelector("[data-a=menu]");if(b){b.setAttribute("aria-expanded","false");b.focus()}}});
    window.addEventListener("ds-auth",function(){draw();refresh()});
    draw();refresh();
  }
  // Pages that do not load the login address themselves get it from auth-config.js, next to this file.
  if(window.DS_API!==undefined||(location.hostname==="localhost"&&Q.get("api")))start();
  else{var cfg=document.createElement("script");cfg.src=new URL("auth-config.js",base).href;cfg.onload=cfg.onerror=start;document.head.appendChild(cfg)}
})();
// Seasonal theme: Winter Veil / Christmas. Switched off. Set ON to true to bring it back for Dec 21 - Jan 3; ?xmas=1 on any page still previews it.
(function(){
  var ON=false,q=location.search,n=new Date(),m=n.getMonth(),dd=n.getDate();
  var season=ON&&((m===11&&dd>=21)||(m===0&&dd<=3));
  if(/xmas=off/.test(q)||!(season||/xmas=1/.test(q)))return;
  var l=document.createElement("link");l.rel="stylesheet";l.href="css/christmas.css";document.head.appendChild(l);
  var j=document.createElement("script");j.src="js/christmas.js";document.body.appendChild(j);
})();
// New patch-notes badge: "NEW Patch Notes" with the date of the newest Blizzard hotfix / patch-notes post under it.
// NEW shows until this browser has opened the Patch Notes page (or clicked the badge) and comes back with the next post. The newest post is
// asked of the guild server (/api/patch-latest) and kept in the browser, so the badge appears at once on the next page.
(function(){
  var nav=document.querySelector("nav"),el=nav&&nav.querySelector(".navpatch");if(!el)return;
  var LKEY="ds-patch-latest",SKEY="ds-patch-seen",Q=new URLSearchParams(location.search);
  var get=function(k){try{return localStorage.getItem(k)}catch(e){return null}},put=function(k,v){try{localStorage.setItem(k,v)}catch(e){}};
  var onPage=/\/patch-notes(\.html)?\/?$/.test(location.pathname),latest=null;
  try{latest=JSON.parse(get(LKEY)||"null")}catch(e){}
  var day=function(d){var t=new Date(d);if(isNaN(t))return "";var n=+t.toLocaleDateString("en-US",{day:"numeric",timeZone:"UTC"}),sfx=(n%100>=11&&n%100<=13)?"th":({1:"st",2:"nd",3:"rd"}[n%10]||"th");   // Dec 8th 2026
    return t.toLocaleDateString("en-US",{month:"short",timeZone:"UTC"})+" "+n+sfx+" "+t.toLocaleDateString("en-US",{year:"numeric",timeZone:"UTC"})};
  function draw(){
    if(!latest||!latest.id){el.hidden=true;return}
    if(onPage)put(SKEY,latest.id);
    var fresh=get(SKEY)!==latest.id,d=day(latest.date||latest.posted);
    el.innerHTML='<span class="np-pill">'+(fresh?'<i></i><em>NEW</em>':'')+'Patch Notes</span>'+(d?'<small>'+d+'</small>':'');
    el.setAttribute("aria-label",(fresh?"New: ":"")+"Patch notes"+(d?", latest "+d:""));
    el.hidden=false;
  }
  el.addEventListener("click",function(){if(latest&&latest.id)put(SKEY,latest.id)});
  draw();
  function go(){
    var api=((location.hostname==="localhost"&&Q.get("api"))||window.DS_API||"").replace(/\/+$/,"");if(!api)return;
    fetch(api+"/api/patch-latest").then(function(r){return r.ok?r.json():null}).then(function(j){
      if(j&&j.latest&&j.latest.id){latest=j.latest;put(LKEY,JSON.stringify(latest));draw()}
    }).catch(function(){});
  }
  if(window.DS_API!==undefined||(location.hostname==="localhost"&&Q.get("api")))go();else window.addEventListener("load",go);
})();
