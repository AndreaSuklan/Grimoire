/* Grimoire — SRD library: IndexedDB cache, Open5e / 5e-bits download, library browsers.
   A classic script sharing globals with the others; index.html loads them in order. */
"use strict";
/* ================== SRD DATABASE (IndexedDB + Open5e) ================== */
const SRD={spells2014:null,spells2024:null,items:null,classes:null}; window.SRD=SRD; // in-memory cache
function spellsFor(c){return (c&&c.edition==="2024")?SRD.spells2024:SRD.spells2014;}
function classLib(ed){if(!SRD.classes)return null;const l=SRD.classes[ed];return (l&&l.length)?l:null;}
function normSub(s){return String(s||"").toLowerCase()
  .replace(/^(path of the |path of |college of |circle of the |circle of |way of the |way of |warrior of the |warrior of |oath of the |oath of |school of |the )/,"")
  .replace(/( domain| patron| sorcery| bloodline)$/,"").trim();}
function sameSub(a,b){return !!a&&!!b&&(a===b||a.includes(b)||b.includes(a));}
function subclassOptions(ed,cls){ /* catalog + custom packs + SRD lib, deduped */
  const out=[],seen=new Set();
  const add=n=>{const k=normSub(n);if(k&&!seen.has(k)){seen.add(k);out.push(n);}};
  ((SUBCLASS_CATALOG[ed]||{})[cls]||[]).forEach(add);
  (db.customSubs||[]).filter(x=>(x.edition==="any"||x.edition===ed)&&x.class===cls).forEach(x=>add(x.name));
  (classLib(ed)||[]).filter(x=>x.sub===cls).forEach(x=>add(x.name));
  return out;}
function maxUses(c,f){ /* uses: number, or formula with prof, level, str…cha */
  if(!f||!f.uses)return 0;
  return Math.max(0,evalFormula(c,f.uses,false,f.cls));}
function autoUses(name,desc){ /* best-effort detection of uses & recharge */
  const n=String(name||"").toLowerCase();
  for(const k in KNOWN_USES){const kk=k.toLowerCase();
    if(n===kk||n.startsWith(kk+" ")||n.startsWith(kk+":"))return {...KNOWN_USES[k]};}
  const d=String(desc||"").toLowerCase();
  if(/equal to your proficiency bonus/.test(d))return {uses:"prof",recharge:/short or long rest/.test(d)?"short":"long"};
  if(/(can't|cannot) use (it|this feature) again until you finish a short or long rest|finish a short or long rest before you can use/.test(d))return {uses:1,recharge:"short"};
  if(/(can't|cannot) use (it|this feature) again until you finish a long rest|finish a long rest before you can use/.test(d))return {uses:1,recharge:"long"};
  return {uses:0,recharge:"long"};}
function build2014Classes(feats){ /* 5e-bits feature list -> class library */
  const map=new Map();
  for(const f of feats){
    if(f.parent)continue; /* skip choice options like individual Fighting Styles */
    const cls=f.class?f.class.name:null;if(!cls||typeof f.level!=="number")continue;
    const subName=f.subclass?f.subclass.name:null;
    const key=cls+"|"+(subName||"");
    if(!map.has(key))map.set(key,{name:subName||cls,sub:subName?cls:null,saves:[],hitDice:null,caster:"NONE",feats:new Map()});
    const e=map.get(key);
    const desc=Array.isArray(f.desc)?f.desc.join("\n"):String(f.desc||"");
    if(e.feats.has(f.name)){const x=e.feats.get(f.name);if(!x.levels.includes(f.level))x.levels.push(f.level);}
    else e.feats.set(f.name,{name:f.name,desc,levels:[f.level]});}
  return [...map.values()].map(e=>({name:e.name,sub:e.sub,saves:e.saves,hitDice:e.hitDice,caster:e.caster,
    features:[...e.feats.values()].map(f=>({name:f.name,desc:f.desc,levels:f.levels.sort((a,b)=>a-b)}))}));}
function idb(){if(typeof indexedDB==="undefined")return Promise.reject(new Error("no idb"));
  return new Promise((res,rej)=>{const rq=indexedDB.open("grimoire_srd",1);
  rq.onupgradeneeded=()=>rq.result.createObjectStore("srd");
  rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error);});}
async function idbGet(key){const d=await idb();return new Promise((res,rej)=>{
  const rq=d.transaction("srd").objectStore("srd").get(key);
  rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error);});}
async function idbSet(key,val){const d=await idb();return new Promise((res,rej)=>{
  const tx=d.transaction("srd","readwrite");tx.objectStore("srd").put(val,key);
  tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});}
async function loadSrd(){try{
  SRD.spells2014=await idbGet("spells2014")||await idbGet("spells")||null;
  SRD.spells2024=await idbGet("spells2024")||null;
  SRD.items=await idbGet("items")||null;
  SRD.classes=await idbGet("classes")||null;}catch(e){console.warn(e);}}
function prettyCastTime(v,reaction){if(!v)return "";
  const m={action:"1 action",bonus_action:"1 bonus action",reaction:"1 reaction"};
  if(m[v])return m[v]+(v==="reaction"&&reaction?" ("+reaction+")":"");
  const t=v.match(/^(\w+?)_(\d+)$/);if(t)return t[2]+" "+t[1]+(+t[2]>1?"s":"");
  return v.replace(/_/g," ");}
function cap(s){s=String(s||"");return s.charAt(0).toUpperCase()+s.slice(1);}
async function fetchAllPages(url,onProgress){let out=[],page=1;
  while(url){const r=await fetch(url);if(!r.ok)throw new Error("HTTP "+r.status);
    const j=await r.json();out=out.concat(j.results);url=j.next;
    if(onProgress)onProgress(out.length,j.count);page++;if(page>60)break;}
  return out;}
async function syncSrd(){
  let step="starting";
  const set=t=>{if(t)step=t;const el=$("#srdProgress");if(el)el.textContent=t;};
  try{
    set("Downloading 2014 spells…");
    const raw=await fetchAllPages("https://api.open5e.com/v1/spells/?document__slug=wotc-srd&limit=100",(n,t)=>set(`2014 spells ${n}/${t}…`));
    const spells=raw.map(s=>({name:s.name,level:s.level_int,school:s.school,time:s.casting_time,range:s.range,
      components:s.components+(s.material?" ("+s.material+")":""),duration:s.duration,
      conc:s.requires_concentration,ritual:s.can_be_cast_as_ritual,desc:s.desc,higher:s.higher_level||"",
      classes:(s.dnd_class||"").split(",").map(x=>x.trim()).filter(Boolean)}));
    await idbSet("spells2014",spells);SRD.spells2014=spells;
    set("Downloading 2024 spells…");
    const raw24=await fetchAllPages("https://api.open5e.com/v2/spells/?document__key=srd-2024&limit=100",(n,t)=>set(`2024 spells ${n}/${t}…`));
    const spells24=raw24.map(s=>({name:s.name,level:s.level,school:s.school?s.school.name:"",
      time:prettyCastTime(s.casting_time,s.reaction_condition),range:s.range_text||"",
      components:[s.verbal?"V":null,s.somatic?"S":null,s.material?"M":null].filter(Boolean).join(", ")+(s.material_specified?" ("+s.material_specified+")":""),
      duration:cap(s.duration),conc:!!s.concentration,ritual:!!s.ritual,desc:s.desc,higher:s.higher_level||"",
      classes:(s.classes||[]).map(x=>x.name)}));
    await idbSet("spells2024",spells24);SRD.spells2024=spells24;
    set("Downloading 2024 class features…");
    const classes={};
    const rawC=await fetchAllPages("https://api.open5e.com/v2/classes/?document__key=srd-2024&limit=100",(n,t)=>set(`2024 classes ${n}/${t}…`));
    classes["2024"]=rawC.map(k=>({name:k.name,sub:k.subclass_of?k.subclass_of.name:null,
      saves:(k.saving_throws||[]).map(s=>s.name.slice(0,3).toLowerCase()),
      hitDice:k.hit_dice?k.hit_dice.toLowerCase():null,caster:k.caster_type||"NONE",
      features:(k.features||[]).map(f=>({name:f.name,desc:f.desc||"",levels:(f.gained_at||[]).map(g=>g.level).sort((a,b)=>a-b)})).filter(f=>f.levels.length)}));
    /* Open5e v2 has no 2014 class data — use the 5e-bits SRD database (the JSON behind dnd5eapi.co) */
    set("Downloading 2014 class features…");
    let feats14=null;
    for(const u of ["https://raw.githubusercontent.com/5e-bits/5e-database/main/src/2014/en/5e-SRD-Features.json",
                    "https://cdn.jsdelivr.net/gh/5e-bits/5e-database@main/src/2014/en/5e-SRD-Features.json",
                    "https://raw.githubusercontent.com/5e-bits/5e-database/main/src/2014/5e-SRD-Features.json",
                    "https://cdn.jsdelivr.net/gh/5e-bits/5e-database@main/src/2014/5e-SRD-Features.json"]){
      try{const r=await fetch(u);if(r.ok){feats14=await r.json();if(Array.isArray(feats14))break;feats14=null;}}catch(err){}}
    if(!feats14)throw new Error("2014 class features download failed (all mirrors)");
    classes["2014"]=build2014Classes(feats14);
    await idbSet("classes",classes);SRD.classes=classes;
    set("Downloading weapons & armor…");
    const weapons=await fetchAllPages("https://api.open5e.com/v1/weapons/?document__slug=wotc-srd&limit=100");
    const armor=await fetchAllPages("https://api.open5e.com/v1/armor/?document__slug=wotc-srd&limit=100");
    set("Downloading magic items…");
    const magic=await fetchAllPages("https://api.open5e.com/v1/magicitems/?document__slug=wotc-srd&limit=100",(n,t)=>set(`Magic items ${n}/${t}…`));
    const items=[
      ...weapons.map(w=>{const props=(w.properties||[]).join(", ");
        return {name:w.name,cat:"Weapon",cost:w.cost||"",weight:parseFloat(w.weight)||0,
        weapon:{dmg:w.damage_dice||"1d6",type:w.damage_type||"",
          kind:/ammunition|range/i.test(props)&&!/thrown/i.test(props)?"ranged":"melee",
          finesse:/finesse/i.test(props)},
        desc:`${w.damage_dice||""} ${w.damage_type||""} damage. ${props}`.trim()}}),
      ...armor.map(a=>{const isShield=/^shield/i.test(a.name);
        const m=/^(\d+)(\s*\+\s*Dex modifier)?(?:\s*\(max ?\+?(\d+)\))?/i.exec(String(a.ac_string||""));
        return {name:a.name,cat:isShield?"Shield":"Armor",cost:a.cost||"",weight:parseFloat(a.weight)||0,
        armor:isShield?null:{base:m?+m[1]:10,dexCap:m&&m[2]?(m[3]?+m[3]:null):0,strReq:+a.strength_requirement||0,stealthDis:!!a.stealth_disadvantage},
        desc:`AC: ${a.ac_string||""}. ${a.stealth_disadvantage?"Stealth disadvantage. ":""}${a.strength_requirement?"Str "+a.strength_requirement+" required.":""}`.trim()}}),
      ...GEAR.map(([n,cost,w])=>({name:n,cat:"Gear",cost,weight:w,desc:""})),
      ...magic.map(m=>({name:m.name,cat:"Magic ("+(m.rarity||"?")+")",cost:"",weight:0,
        desc:m.desc,attunement:(m.requires_attunement||"").includes("attunement")}))];
    await idbSet("items",items);SRD.items=items;
    set("");renderSrdStatus();toast("✅ SRD database ready — works offline now");
    if($("#srdMgr"))openSrdManager();
  }catch(e){const at=step;set("");
    toast("⚠️ Download failed at \""+esc(at)+"\" — "+esc(e.message)+". Anything already downloaded is kept.",6000);}}
function srdCounts(){return {sp14:SRD.spells2014?SRD.spells2014.length:0,sp24:SRD.spells2024?SRD.spells2024.length:0,
  it:SRD.items?SRD.items.length:0,
  cl14:SRD.classes?(SRD.classes["2014"]||[]).length:0,cl24:SRD.classes?(SRD.classes["2024"]||[]).length:0};}
function renderSrdStatus(){const el=$("#srdStatus");if(!el)return;const {sp14,sp24,it,cl14,cl24}=srdCounts();
  const complete=sp14&&sp24&&cl14&&cl24;
  el.innerHTML=complete?`🗄️ SRD library: ${sp14}+${sp24} spells · ${it} items · ${cl14}+${cl24} classes (offline)`
   :`<button class="btn ghost small" onclick="syncSrd()">⬇️ ${sp14?"Update SRD library (adds missing class features)":"Download SRD library (spells, items, class features)"}</button><span id="srdProgress" style="display:block;margin-top:4px"></span>`;}
function openSrdManager(){const {sp14,sp24,it,cl14,cl24}=srdCounts();
  openModal(`<div id="srdMgr"><h2>SRD database ${XBTN}</h2>
   <p class="dim">The 5e System Reference Document library — both the 2014 (SRD 5.1) and 2024 (SRD 5.2) rules — is downloaded once and stored on your device for offline use.</p>
   <p>Spells (2014): ${sp14?"✅ "+sp14:"❌"}<br>Spells (2024): ${sp24?"✅ "+sp24:"❌"}<br>
   Classes & features (2014): ${cl14?"✅ "+cl14:"❌"}<br>Classes & features (2024): ${cl24?"✅ "+cl24:"❌"}<br>Items: ${it?"✅ "+it:"❌"}</p>
   <span id="srdProgress" class="dim"></span><div class="spacer"></div>
   <button class="btn" style="width:100%" onclick="syncSrd()">${sp14?"🔄 Re-download / update":"⬇️ Download now (~4 MB)"}</button>
   <hr><h3>💾 Your data</h3>
   <p class="dim">Characters live only on this device. A backup holds every character, your homebrew and settings.</p>
   <div class="row">
     <button class="btn ghost small" onclick="exportAll()">💾 Back up everything</button>
     <button class="btn ghost small" onclick="pickBackupFile()">📥 Restore backup</button>
     <button class="btn danger small" onclick="deleteAllDataModal()">🗑️ Delete all app data</button>
   </div>
   ${db.broken&&db.broken.length?`<p class="warn">⚠️ ${db.broken.length} character(s) couldn't be read and are kept aside; they are included in backups.</p>`:""}
   ${cur()&&Object.keys(cur().dontAsk||{}).length?`<hr><h3>🔁 Remembered answers — ${esc(cur().name)}</h3>
   <p class="dim">Questions you told the app not to ask again for this character.</p>
   ${Object.keys(cur().dontAsk).map(k=>`<div class="row" style="align-items:center;margin-bottom:6px"><div style="flex:1">${esc(DONT_ASK_LABELS[k]||k)}</div><button class="btn ghost small" style="flex:none" onclick="resetDontAsk('${jstr(k)}')">Ask again</button></div>`).join("")}`:""}
   <hr><h3>📖 Reference links</h3>
   <p class="dim">Non-SRD spells and subclass features get a small 📖 link to look up the official text.</p>
   <select onchange="db.refSite=this.value;save();if(cur())renderTab()"><option value="5etools" ${refSite()==="5etools"?"selected":""}>5etools</option><option value="ddb" ${refSite()==="ddb"?"selected":""}>D&amp;D Beyond</option></select>
   <hr><h3>📚 My books</h3>
   <p class="dim">Pick lists (subclasses, races, backgrounds, feats, spells, items) only offer what comes from the books you tick. SRD content is free and always offered; nothing already on a character is hidden or removed. Each list also has its own source filter.</p>
   <div class="row" style="margin-bottom:4px"><button class="btn ghost small" onclick="setAllBooks(true)">Tick all</button><button class="btn ghost small" onclick="setAllBooks(false)">Untick all</button></div>
   <div id="myBooks">${myBooksHtml()}</div>
   <hr><h3>Custom subclass packs</h3>
   <p class="dim">Non-SRD subclasses can't be bundled (copyright), but you can build them once from your books and reuse them on every character. A pack is a JSON file — export one filled character's subclass as a starting point, or write it by hand (see README).</p>
   <p>${(db.customSubs||[]).length?`📦 ${db.customSubs.length} custom subclass(es): ${db.customSubs.map(x=>esc(x.name)).join(", ")}`:"No packs imported yet."}</p>
   <div class="row">
     <button class="btn ghost small" onclick="importSubPack()">📥 Import pack</button>
     <button class="btn ghost small" onclick="exportSubPacks()" ${(db.customSubs||[]).length?"":"disabled"}>📤 Export all</button>
     <button class="btn ghost small" onclick="exportSubTemplate()">📄 Template</button>
   </div>
   <hr><h3>Homebrew</h3>
   <p class="dim">Custom races & feats are stored app-wide and usable on every character.</p>
   <p>${(db.customRaces||[]).length?"🧬 Races: "+db.customRaces.map((r,i)=>`<button class="pill" onclick="raceEditor(${i})">${esc(r.name)}</button>`).join(" "):"No custom races yet."}<br>
   ${(db.customFeats||[]).length?"🏅 Feats: "+db.customFeats.map((f,i)=>`<button class="pill" onclick="featEditor(${i})">${esc(f.name)}</button>`).join(" "):"No custom feats yet."}</p>
   <div class="row">
    <button class="btn ghost small" onclick="raceEditor(-1)">＋ Custom race</button>
    <button class="btn ghost small" onclick="featEditor(-1)">＋ Custom feat</button>
   </div>
   <hr>
   <p class="dim">Data: Open5e API & 5e-bits SRD database · 5e SRD © Wizards of the Coast, CC-BY-4.0 / OGL.</p></div>`);}
/* ⚙️ My books: one checkbox per book that something in the app comes from, grouped like the books themselves */
function myBooksHtml(){const off=new Set(db.booksOff||[]);const by={};
  usedBooks().forEach(id=>{const g=SOURCES[id].g;(by[g]=by[g]||[]).push(id);});
  return Object.keys(SOURCE_GROUPS).filter(g=>by[g]).map(g=>`<div class="dim" style="margin:10px 0 2px;font-weight:700">${esc(SOURCE_GROUPS[g])}</div>
   ${by[g].map(id=>`<label style="display:flex;align-items:center;gap:8px;padding:5px 2px;text-transform:none;font-size:14px;color:var(--txt)">
     <input type="checkbox" data-book="${esc(id)}" ${off.has(id)?"":"checked"} onchange="toggleBook('${jstr(id)}',this.checked)"> ${esc(SOURCES[id].n)} <span class="tag">${esc(id)}</span></label>`).join("")}`).join("");}
function toggleBook(id,on){const k=sourceId(id);if(!k)return;
  const off=new Set(db.booksOff||[]);if(on)off.delete(k);else off.add(k);
  db.booksOff=[...off];save();if(cur())renderTab();}
function setAllBooks(on){db.booksOff=on?[]:usedBooks();save();
  $$("#myBooks input[data-book]").forEach(b=>b.checked=on);if(cur())renderTab();}
function importSubPack(){
  const inp=document.createElement("input");inp.type="file";inp.accept=".json,application/json";
  inp.onchange=()=>{const file=inp.files[0];if(!file)return;
    const rd=new FileReader();
    rd.onload=()=>{try{
      let data=JSON.parse(rd.result);if(!Array.isArray(data))data=[data];
      let n=0;
      for(const p of data){
        const pack=sanitizePack(p);
        if(!pack)throw new Error("bad pack (needs name, class and features with levels 1–20)");
        db.customSubs=db.customSubs.filter(x=>!(x.class===pack.class&&normSub(x.name)===normSub(pack.name)&&x.edition===pack.edition));
        db.customSubs.push(pack);n++;}
      save();toast("📦 "+n+" subclass pack"+(n>1?"s":"")+" imported — resync characters to apply (Features tab 🔄)");
      openSrdManager();
    }catch(err){toast("⚠️ Invalid pack file: "+esc(err.message));}};
    rd.readAsText(file);};
  inp.click();}
function exportSubPacks(){
  const blob=new Blob([JSON.stringify(db.customSubs,null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="subclass-packs.json";a.click();}
function exportSubTemplate(){
  const tpl=[{edition:"2014",class:"Rogue",name:"Assassin",
    features:[{name:"Bonus Proficiencies",levels:[3],uses:0,recharge:"long",desc:"PASTE the feature text from your book here."},
      {name:"Assassinate",levels:[3],uses:0,recharge:"long",desc:"PASTE…"},
      {name:"Level 9 feature",levels:[9],uses:0,recharge:"long",desc:"PASTE…"},
      {name:"Level 13 feature",levels:[13],uses:0,recharge:"long",desc:"PASTE…"},
      {name:"Level 17 feature",levels:[17],uses:0,recharge:"long",desc:"PASTE…"}]}];
  const blob=new Blob([JSON.stringify(tpl,null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="subclass-template.json";a.click();}

/* ================== SRD BROWSERS ================== */
let browserFilter={q:"",lv:"all",cls:"all"};
let _dbT=null;function debounced(fn){clearTimeout(_dbT);_dbT=setTimeout(fn,140);} /* smooth typing over big lists */
function openSpellBrowser(){
  const lib=spellLib(cur());
  if(!lib){openModal(`<h2>Spell library ${XBTN}</h2><p class="dim">The SRD library for this edition isn't downloaded yet.</p>
    <span id="srdProgress" class="dim"></span><div class="spacer"></div>
    <button class="btn" style="width:100%" onclick="syncSrd().then(()=>{closeModal();openSpellBrowser()})">⬇️ Download SRD library</button>`);return;}
  browserFilter={q:"",lv:"all",cls:"all",hide:false,book:"mine"};
  const classes=["all","Bard","Cleric","Druid","Paladin","Ranger","Sorcerer","Warlock","Wizard"];
  openModal(`<h2>Spell library <span class="tag">${esc(EDITIONS[cur().edition])}</span> ${XBTN}</h2>
   <div class="searchwrap"><input id="spq" placeholder="🔍 Search ${lib.length} spells…" oninput="browserFilter.q=this.value;debounced(renderSpellResults)">
   <div class="filter-pills" id="lvPills">${["all",0,1,2,3,4,5,6,7,8,9].map(l=>`<button class="pill ${l==="all"?"on":""}" onclick="browserFilter.lv='${l}';$$('#lvPills .pill').forEach(p=>p.classList.remove('on'));this.classList.add('on');renderSpellResults()">${l==="all"?"All":l===0?"Cantrip":"Lv "+l}</button>`).join("")}</div>
   <div class="filter-pills" id="clsPills">${classes.map(k=>`<button class="pill ${k==="all"?"on":""}" onclick="browserFilter.cls='${k}';$$('#clsPills .pill').forEach(p=>p.classList.remove('on'));this.classList.add('on');renderSpellResults()">${k==="all"?"All classes":k}</button>`).join("")}</div>
   <div style="margin-top:6px">${bookSelectHtml(lib.map(s=>spellBook(cur(),s)),"mine","browserFilter.book=this.value;renderSpellResults()")}</div>
   <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin-top:6px"><input type="checkbox" id="spHideOwn" onchange="browserFilter.hide=this.checked;renderSpellResults()"> Hide spells I have</label></div>
   <div id="spResults"></div>`);
  renderSpellResults();}
/* How a library spell is already on this character's sheet: "always" (oath/domain/feature), "item", "prepared",
   "known" (on the sheet, not prepared; cantrips are always "known"), or "" (not on the sheet). Matched by name, case-insensitive. */
function spellOwnState(c,s){const nm=String(s.name||"").toLowerCase();
  const own=((c&&c.spellcasting&&c.spellcasting.spells)||[]).filter(x=>String(x.name||"").toLowerCase()===nm);
  if(!own.length)return "";
  if(own.some(x=>x.always))return "always";
  if(own.some(x=>x.prepared&&!x.fromItem&&(+x.level||0)>0))return "prepared";
  if(own.every(x=>x.fromItem))return "item";
  return "known";}
const OWN_BADGE={always:"✓ Always",prepared:"✓ Prepared",known:"✓ Known",item:"✓ 🎁 Item"};
function renderSpellResults(){const q=browserFilter.q.toLowerCase();
  const c=cur(),cls=browserFilter.cls,ed=(c||{}).edition||"2014";
  const why=cls==="all"?()=>"base":classSpellFilter(cur(),cls);
  const list=(spellLib(c)||[]).filter(s=>
    (browserFilter.lv==="all"||s.level===+browserFilter.lv)&&
    why(s)!==""&&
    (!browserFilter.hide||!spellOwnState(c,s))&&
    bookPass(spellBook(c,s),browserFilter.book)&&
    (!q||s.name.toLowerCase().includes(q)))
    .sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name));
  let html=`<div class="dim" style="margin:2px 0 4px">${list.length} spell${list.length===1?"":"s"}</div>`,lastLv=-1;
  if(!list.length)html="";
  for(const s of list){
    if(browserFilter.lv==="all"&&s.level!==lastLv){lastLv=s.level;
      html+=`<div class="dim" style="margin:12px 0 6px;font-weight:700;letter-spacing:.05em">${s.level===0?"CANTRIPS":"LEVEL "+s.level}</div>`;}
    html+=`<div class="li">
    <div class="li-head" onclick="this.parentElement.classList.toggle('open')">
      <div class="li-title">${esc(s.name)} ${s.conc?'<span class="tag c">C</span>':""}${s.ritual?'<span class="tag r">R</span>':""}${cls==="all"?"":spellReasonTag(why(s),cls)} ${bookTagHtml(spellBook(c,s))}${s.ed&&s.ed!==ed?` <span class="tag">${s.ed}</span>`:""}${refLinkHtml(spellRefUrl(c,s))}
        <div class="li-sub">${s.level===0?"Cantrip":"Level "+s.level} · ${esc(s.school)}</div></div>
      ${(own=>own?`<span class="tag" style="color:var(--green);border-color:var(--green);white-space:nowrap" title="Already on your sheet">${OWN_BADGE[own]}</span>`
        :`<button class="btn small" onclick="event.stopPropagation();addSrdSpell('${jstr(s.name)}')">Add</button>`)(spellOwnState(c,s))}</div>
    <div class="li-body">${s.ph?`<div class="dim">${esc(spellBaseClasses(s,ed).join(", ")||"No class list")}</div><p class="dim">Not in the free SRD: tap 📖 to read it. Added to your sheet as a placeholder you can fill in.</p>`
      :`<div class="dim">${esc(s.time)} · ${esc(s.range)} · ${esc(s.components)} · ${esc(s.duration)}<br>${esc(spellBaseClasses(s,ed).join(", "))}</div>
      <p>${esc(s.desc).replace(/\n+/g,"</p><p>")}</p>${s.higher?`<p><b>At higher levels.</b> ${esc(s.higher)}</p>`:""}`}</div>
  </div>`;}
  $("#spResults").innerHTML=html||'<div class="empty">No matches</div>';}
function addSrdSpell(name){const s=(spellLib(cur())||[]).find(x=>x.name===name);if(!s)return;
  const sc=cur().spellcasting;
  if(spellOwnState(cur(),s)){toast("Already on your sheet");return;}
  sc.spells.push(spellFromLib(s,{prepared:false}));
  touch();renderTab();if($("#spResults"))renderSpellResults();toast("✨ "+esc(s.name)+" added");}
function openItemBrowser(){
  if(!SRD.items){openModal(`<h2>Item library ${XBTN}</h2><p class="dim">The SRD library isn't downloaded yet.</p>
    <span id="srdProgress" class="dim"></span><div class="spacer"></div>
    <button class="btn" style="width:100%" onclick="syncSrd().then(()=>{closeModal();openItemBrowser()})">⬇️ Download SRD library</button>`);return;}
  browserFilter={q:"",cat:"all",book:"mine"};
  const cats=["all","Weapon","Armor","Shield","Gear","Magic"];
  openModal(`<h2>Item library ${XBTN}</h2>
   <div class="searchwrap"><input id="itq" placeholder="🔍 Search ${SRD.items.length} items…" oninput="browserFilter.q=this.value;debounced(renderItemResults)">
   <div class="filter-pills" id="catPills">${cats.map(k=>`<button class="pill ${k==="all"?"on":""}" onclick="browserFilter.cat='${k}';$$('#catPills .pill').forEach(p=>p.classList.remove('on'));this.classList.add('on');renderItemResults()">${k==="all"?"All":k}</button>`).join("")}</div>
   <div style="margin-top:6px">${bookSelectHtml(SRD.items.map(itemBook),"mine","browserFilter.book=this.value;renderItemResults()")}</div></div>
   <div id="itResults"></div>`);
  renderItemResults();}
function renderItemResults(){const q=browserFilter.q.toLowerCase();
  const list=SRD.items.filter(it=>
    (browserFilter.cat==="all"||it.cat.startsWith(browserFilter.cat))&&
    bookPass(itemBook(it),browserFilter.book)&&
    (!q||it.name.toLowerCase().includes(q)));
  $("#itResults").innerHTML=(list.length?`<div class="dim" style="margin:2px 0 4px">${list.length} item${list.length===1?"":"s"}</div>`:"")+list.map(it=>`<div class="li">
    <div class="li-head" onclick="this.parentElement.classList.toggle('open')">
      <div class="li-title">${esc(it.name)} ${bookTagHtml(itemBook(it))}<div class="li-sub">${esc(it.cat)}${it.cost?" · "+esc(it.cost):""}${it.weight?" · "+it.weight+" lb":""}</div></div>
      <button class="btn small" onclick="event.stopPropagation();addSrdItem('${jstr(it.name)}')">Add</button></div>
    <div class="li-body"><p>${esc(it.desc||"—").replace(/\n+/g,"</p><p>")}</p></div>
  </div>`).join("")||'<div class="empty">No matches</div>';}
function addSrdItem(name){const it=SRD.items.find(x=>x.name===name);if(!it)return;
  const inv=cur().inventory;
  const ex=inv.items.find(x=>x.name===it.name);
  if(ex){ex.qty=itemQty(ex)+1;}
  else{const ni={id:uid(),name:it.name,qty:1,weight:it.weight||0,cost:it.cost||"",equipped:false,attuned:false,desc:it.desc||"",notes:"",attunement:it.attunement};
    if(it.cat==="Weapon"&&it.weapon){ni.cat="Weapon";ni.weapon={...it.weapon};}
    if((it.cat==="Armor"||it.cat==="Shield")&&it.armor!==undefined){ni.cat=it.cat;ni.armor=it.armor?{...it.armor}:undefined;}
    enrichItem(ni,false);delete ni.attunement;
    inv.items.push(ni);}
  touch();renderTab();toast("🎒 "+esc(it.name)+" added — equip it to apply AC/attacks");}
