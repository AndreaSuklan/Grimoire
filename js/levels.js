/* Grimoire — Class automation, new-character wizard, identity and level editor.
   A classic script sharing globals with the others; index.html loads them in order. */
"use strict";
/* ================== CLASS AUTOMATION ENGINE ================== */
function findBaseClass(ed,name){const lib=classLib(ed);return lib?lib.find(x=>!x.sub&&x.name===name):null;}
function findSubClass(ed,clsName,subName){if(!subName)return null;
  const t=normSub(subName);
  const cust=(db.customSubs||[]).find(x=>(x.edition==="any"||x.edition===ed)&&x.class===clsName&&sameSub(normSub(x.name),t));
  if(cust)return {name:cust.name,sub:clsName,features:cust.features};
  const bi=BUILTIN_SUBS.find(x=>(x.edition==="any"||x.edition===ed)&&x.class===clsName&&sameSub(normSub(x.name),t));
  if(bi)return {name:bi.name,sub:clsName,features:bi.features};
  const lib=classLib(ed);if(!lib)return null;
  return lib.find(x=>x.sub===clsName&&sameSub(normSub(x.name),t))||null;}
const PH_TEXT="⚠️ This subclass isn't in the free SRD, so its text can't be auto-filled. Tap ✏️ and paste this feature from your book — or import a subclass pack (⚙️ → SRD database) to fill it on every character automatically.";
function expectedClassFeatures(c){ // Map fid -> feature for this char's classes/levels
  const out=new Map();
  for(const k of c.classes){
    const base=findBaseClass(c.edition,k.name);
    const sub=findSubClass(c.edition,k.name,k.subclass);
    for(const src of [base,sub].filter(Boolean))for(const f of src.features){
      const lvls=f.levels&&f.levels.length?f.levels:[1];
      const minLv=lvls[0];
      if(minLv<=k.level){const fid=k.name+"|"+f.name;
        out.set(fid,{name:f.name,desc:(f.desc||"")+(lvls.length>1?"\n\n(Gained/improves at levels "+lvls.join(", ")+".)":""),cls:k.name,minLv,fid,uses:f.uses,recharge:f.recharge,fx:f.fx,kindHint:f.kindHint});}}
    /* guaranteed features (e.g. Paladin Channel Divinity) even if the library misses them */
    for(const f of EXTRA_CLASS_FEATURES[k.name]||[]){
      const fid=k.name+"|"+f.name;
      const already=[...out.values()].some(x=>x.cls===k.name&&x.name.toLowerCase()===f.name.toLowerCase());
      if(!already&&f.levels[0]<=k.level)
        out.set(fid,{name:f.name,desc:f.desc,cls:k.name,minLv:f.levels[0],fid});}
    /* Channel Divinity options from the catalog (auto-added; placeholder text if not in the SRD) */
    const cdCat=(CD_OPTIONS[c.edition]||{})[k.name];
    if(cdCat){
      const cdLv=k.name==="Cleric"?2:3;
      if(k.level>=cdLv){
        const names=[...(cdCat._base||[]),...(k.subclass?(cdCat[normSub(k.subclass)]||[]):[])];
        for(const nm of names){
          const full="Channel Divinity: "+nm;
          const already=[...out.values()].some(x=>x.cls===k.name&&(normCD(x.name)===normCD(full)||x.name.toLowerCase()===nm.toLowerCase()));
          if(!already)out.set(k.name+"|"+full,{name:full,desc:CD_PH,cls:k.name,minLv:cdLv,fid:k.name+"|"+full,ph:true,kindHint:"action"});}}}
    if(!sub&&k.subclass){ /* unknown subclass: scaffold placeholders at the right levels */
      const lvls=(SUBCLASS_LEVELS[c.edition]||{})[k.name]||[];
      for(const lv of lvls)if(lv<=k.level){
        const fid=k.name+"|"+k.subclass+"@"+lv;
        out.set(fid,{name:k.subclass+" — level "+lv+" feature",desc:PH_TEXT,cls:k.name,minLv:lv,fid,ph:true});}}}
  return out;}
function classUses(c,cls,name,desc,libUses,libRecharge){ /* class+edition aware uses */
  const ov=CLASS_USES[cls+"|"+name];
  if(ov){const r={...(ov[c.edition]||ov["2014"])};
    if(r.shortFrom){if(classLv(c,cls)>=r.shortFrom)r.recharge="short";delete r.shortFrom;}
    return r;}
  /* CD options draw from the shared Channel Divinity pool — no own uses */
  if(/^channel divinity[:\s]/i.test(name)&&!/^channel divinity$/i.test(String(name).trim()))return {uses:0,recharge:"long"};
  if(libUses)return {uses:libUses,recharge:libRecharge||"long"};
  return autoUses(name,desc);}
function syncClassFeatures(c){ // additive; returns {added, stale[]}
  if(!SRD.classes&&!Object.keys(EXTRA_CLASS_FEATURES).some(k=>c.classes.some(x=>x.name===k)))return {added:0,stale:[],noLib:true};
  const expected=expectedClassFeatures(c);let added=0;
  for(const [fid,f] of expected){
    const ex=c.features.find(x=>x.fid===fid||(x.source==="class"&&x.cls===f.cls&&x.name===f.name));
    if(!ex){const au=classUses(c,f.cls,f.name,f.desc,f.uses,f.recharge);
      c.features.push({name:f.name,desc:f.desc,uses:au.uses,recharge:au.recharge,source:"class",fid,cls:f.cls,minLv:f.minLv,ph:f.ph||undefined,
        kind:f.kindHint||undefined,effects:f.fx?JSON.parse(JSON.stringify(f.fx)):autoEffects(f.name,f.desc),slotCast:detectSlotCast(f.desc)||undefined});added++;}
    else{if(!f.ph)ex.desc=f.desc; /* never overwrite text the user pasted into a placeholder */
      ex.minLv=f.minLv;ex.fid=fid;
      if(!ex.fxEdited){
        if(CLASS_USES[f.cls+"|"+f.name]){const au=classUses(c,f.cls,f.name,f.desc);ex.uses=au.uses;ex.recharge=au.recharge;}
        if(/^channel divinity[:\s]/i.test(ex.name)&&!/^channel divinity$/i.test(ex.name.trim())&&ex.uses)ex.uses=0; /* options use the shared pool */
        if(!(ex.effects||[]).length)ex.effects=f.fx?JSON.parse(JSON.stringify(f.fx)):autoEffects(ex.name,ex.desc);
        if(ex.slotCast===undefined&&detectSlotCast(ex.desc))ex.slotCast=true;}}}
  const stale=c.features.filter(x=>x.source==="class"&&x.fid&&!expected.has(x.fid));
  c.features.sort((a,b)=>(a.minLv??99)-(b.minLv??99));
  const spellsAdded=addSubclassSpells(c);
  return {added,stale,spellsAdded};}
const SPELL_PH="⚠️ This spell comes from your subclass but isn't in the free SRD, so its text can't be auto-filled. Tap ⋮ → Edit and paste it from your book.";
function addSubclassSpells(c){ /* oath/domain spells -> always prepared, from the SRD library (placeholder if not in it) */
  const lib=spellsFor(c);if(!lib)return 0;let n=0;
  for(const k of c.classes){
    if(!k.subclass)continue;
    const t=subclassSpellTable(c.edition||"2014",k.name,k.subclass,k.subChoice);
    if(!t)continue;
    for(const lv in t){
      if(+lv>k.level)continue;
      for(const nm of t[lv]){
        const have=c.spellcasting.spells.find(x=>x.name.toLowerCase()===nm.toLowerCase()&&!x.fromItem);
        if(have){ /* picked by hand earlier: it is a subclass spell, so it stops counting against your prepared spells */
          if(!have.always){have.always=true;have.prepared=true;have.fromSubclass=k.name;have.wasPicked=true;n++;}
          continue;}
        const s=lib.find(x=>x.name.toLowerCase()===nm.toLowerCase());
        if(s){c.spellcasting.spells.push({id:uid(),name:s.name,level:s.level,school:s.school,time:s.time,range:s.range,components:s.components,
          duration:s.duration,conc:s.conc,ritual:s.ritual,prepared:true,always:true,desc:s.desc,higher:s.higher,source:"srd",fromSubclass:k.name});n++;}
        else{c.spellcasting.spells.push({id:uid(),name:nm,level:NON_SRD_SPELL_LEVEL[nm.toLowerCase()]??1,school:"",time:"",range:"",components:"",
          duration:"",conc:false,ritual:false,prepared:true,always:true,desc:SPELL_PH,higher:"",source:"custom",ph:true,fromSubclass:k.name});n++;}}}}
  return n;}
/* Subclass spells the app added that your current subclass/choice no longer grants (e.g. after changing your Land) */
function staleSubclassSpells(c){
  return c.spellcasting.spells.filter(s=>s.fromSubclass&&!subclassSpellNames(c,s.fromSubclass).has(String(s.name).toLowerCase()));}
function syncClassFeaturesUI(c,quiet){
  const r=syncClassFeatures(c);
  if(r.noLib){if(!quiet)toast("Download the SRD library first (⚙️) for automatic class features");return;}
  if(r.stale.length&&confirm(`Remove ${r.stale.length} class feature(s) that no longer match your class/level/edition?\n(${r.stale.map(f=>f.name).slice(0,6).join(", ")}${r.stale.length>6?"…":""})`)){
    c.features=c.features.filter(x=>!r.stale.includes(x));}
  /* spells you had picked yourself go back to normal picks; ones the app added are offered for removal */
  staleSubclassSpells(c).filter(s=>s.wasPicked).forEach(s=>{s.always=false;delete s.fromSubclass;delete s.wasPicked;});
  const st=staleSubclassSpells(c);
  if(st.length&&confirm(`Remove ${st.length} subclass spell(s) your current subclass no longer grants?\n(${st.map(s=>s.name).slice(0,6).join(", ")}${st.length>6?"…":""})`)){
    c.spellcasting.spells=c.spellcasting.spells.filter(x=>!st.includes(x));}
  touch();
  if((r.added||r.spellsAdded)&&!quiet)toast("📜 "+(r.added?r.added+" class feature"+(r.added>1?"s":""):"")+(r.added&&r.spellsAdded?" + ":"")+(r.spellsAdded?r.spellsAdded+" subclass spell"+(r.spellsAdded>1?"s":"")+" (always prepared)":"")+" added");}
function applyClassBasics(c){ // saves, hit die, profs — from lib if present, else built-in tables
  const main=c.classes[0];if(!main)return;
  const base=findBaseClass(c.edition,main.name);
  const saves=(base&&base.saves.length?base.saves:SAVE_PROFS[main.name])||[];
  ABILITIES.forEach(a=>c.saveProf[a]=saves.includes(a));
  const p=CLASS_PROFS[main.name];if(p){c.profs.armor=p.armor;c.profs.weapons=p.weapons;if(p.tools)c.profs.tools=p.tools;}}
/* Eldritch Knight and Arcane Trickster are third casters through their subclass */
function casterKind(k){return CASTER_KIND[k.name]||(/eldritch knight/i.test(k.subclass||"")&&k.name==="Fighter"||/arcane trickster/i.test(k.subclass||"")&&k.name==="Rogue"?"third":null);}
/* Caster level a class adds to the shared slot table.
   Single class: half casters from level 2 in 2014 (2024 Paladins/Rangers and Artificers cast from level 1), third casters from level 3.
   Multiclass: half casters round down in 2014 and up in 2024 (Artificer always up), third casters round down. */
function casterLevelOf(c,k,single){const t=casterKind(k),L=+k.level||0;
  if(t==="full")return L;
  if(t==="half"){if(k.name==="Artificer")return c.spellcasting.artUp===false&&!single?Math.floor(L/2):Math.ceil(L/2);
    if(single)return c.edition==="2024"||L>=2?Math.ceil(L/2):0;
    return c.edition==="2024"?Math.ceil(L/2):Math.floor(L/2);}
  if(t==="third")return single?(L>=3?Math.ceil(L/3):0):Math.floor(L/3);
  return 0;}
function autoSlotsFromClasses(c){ // returns true if it set anything
  const casters=c.classes.filter(k=>casterKind(k)&&casterKind(k)!=="pact");const single=casters.length===1; /* one slot-casting class (others may be non-casters or a warlock): its own table */let cl=0,wl=0;
  for(const k of c.classes){const t=casterKind(k);
    if(t==="pact")wl+=k.level;else if(t)cl+=casterLevelOf(c,k,single);}
  const sc=c.spellcasting;
  if(cl>0){const table=FULL_CASTER_SLOTS[Math.min(20,cl)]||[];
    for(let l=1;l<=9;l++){sc.slots[l].max=table[l-1]||0;sc.slots[l].used=Math.min(sc.slots[l].used,sc.slots[l].max);}}
  else if(wl>0){for(let l=1;l<=9;l++)sc.slots[l].max=0;}
  if(wl>0){sc.pact.max=wl===1?1:wl<11?2:wl<17?3:4;sc.pact.level=Math.min(5,Math.ceil(wl/2));sc.pact.used=Math.min(sc.pact.used,sc.pact.max);}
  else sc.pact.max=0;
  const kinds={Warlock:"cha",Bard:"cha",Sorcerer:"cha",Paladin:"cha",Cleric:"wis",Druid:"wis",Ranger:"wis",Wizard:"int",Artificer:"int"};
  const caster=c.classes.find(k=>casterKind(k));if(caster)sc.ability=kinds[caster.name]||(casterKind(caster)==="third"?"int":sc.ability);
  return cl>0||wl>0;}

/* ================== NEW CHARACTER WIZARD ================== */
function newCharWizard(){
  const hasLib=!!SRD.classes;
  openModal(`<h2>New character ${XBTN}</h2>
   <label>Name</label><input id="nw_name" placeholder="e.g. Kass Shadowstep"><div class="spacer"></div>
   <div class="grid2">
    <div><label>Race / species</label><input id="nw_race" list="raceList" placeholder="pick or type any">
     <datalist id="raceList">${bookOptionsHtml(allRaces().map(r=>({name:r.name,book:raceBook(r)})))}</datalist></div>
    <div><label>Background</label><input id="nw_bg" list="bgList" placeholder="pick or type any">
     <datalist id="bgList">${bookOptionsHtml(BACKGROUNDS.map(b=>({name:b.name,book:backgroundBook(b)})))}</datalist></div></div>
   <p class="dim" style="margin:4px 0 0">Known races & backgrounds auto-apply ability increases, speed, skills and traits (with prompts for choices). Anything else is fine too — just no automation.</p>
   <div class="spacer"></div>
   <label>Rules edition</label>
   <div class="row" id="nw_ed">
     <button class="pill on" data-ed="2014" onclick="nwEd(this)">📕 5e (2014)</button>
     <button class="pill" data-ed="2024" onclick="nwEd(this)">📗 5e (2024)</button>
   </div><div class="spacer"></div>
   <div class="grid2">
     <div><label>Class</label><select id="nw_class" onchange="nwSubs()"></select></div>
     <div><label>Subclass</label><input id="nw_sub" list="nw_subs" placeholder="pick or type any"><datalist id="nw_subs"></datalist></div>
   </div>
   <p class="dim" style="margin:4px 0 0">All official subclasses are listed. The SRD one per class auto-fills full text; the others add feature entries at the correct levels for you to paste from your book (or fill via an imported subclass pack).</p>
   <div class="spacer"></div>
   <label>Level</label><input id="nw_lv" type="number" min="1" max="20" value="1">
   ${hasLib?'<p class="dim">Saving throws, proficiencies, spell slots and all class & subclass features up to your level are added automatically. You pick skills next.</p>'
     :'<p class="dim">⚠️ SRD library not downloaded — saves, skills and slots will still be set automatically, but class features need the library (⚙️ on the home screen).</p>'}
   <button class="btn" style="width:100%" onclick="nwCreate()">Create character</button>`);
  nwClasses();}
function nwEdition(){const b=$("#nw_ed .pill.on");return b?b.dataset.ed:"2014";}
function nwEd(btn){$$("#nw_ed .pill").forEach(p=>p.classList.remove("on"));btn.classList.add("on");nwClasses();}
function nwClasses(){const ed=nwEdition();const lib=classLib(ed);
  const names=lib?lib.filter(x=>!x.sub).map(x=>x.name):CLASSES.filter(x=>x!=="Other"&&x!=="Artificer");
  $("#nw_class").innerHTML=names.map(n=>`<option>${n}</option>`).join("");
  nwSubs();}
function nwSubs(){const ed=nwEdition();const cls=$("#nw_class").value;
  const subs=subclassOptions(ed,cls);
  $("#nw_subs").innerHTML=bookOptionsHtml(subs.map(n=>({name:n,book:subclassBook(ed,cls,n)})));
  $("#nw_sub").placeholder=subs.length?`e.g. ${subs[0]}…`:"pick or type any";}
function nwCreate(){
  const c=newCharacter();
  c.name=$("#nw_name").value.trim()||"New Hero";
  c.race=$("#nw_race").value.trim();
  c.background=$("#nw_bg").value.trim();
  c.edition=nwEdition();
  c.classes=[{name:$("#nw_class").value,subclass:$("#nw_sub").value.trim(),level:Math.min(20,Math.max(1,+$("#nw_lv").value||1))}];
  applyClassBasics(c);
  autoSlotsFromClasses(c);
  syncClassFeatures(c);
  c.hp.mode="auto";c.hp.rolls=[];
  db.characters.push(c);db.currentId=c.id;
  queueHpGains(c); /* level 1 takes the full die; higher starting levels ask (or average) */
  c.hp.current=maxHP(c);
  applyRace(c); /* race & background choice prompts join the level-up queue */
  applyBackground(c);
  save();
  nwSkillPick(c);}
function nwSkillPick(c){
  const cfg=CLASS_SKILL_CHOICES[c.classes[0].name];
  if(!cfg){closeModal();openChar(c.id);checkLevelUpChoices(c,{levels:{},maxLv:0});return;}
  const from=cfg.from==="any"?SKILLS.map(s=>s[0]):cfg.from;
  openModal(`<h2>Pick ${cfg.n} skills <span class="tag">${esc(c.classes[0].name)}</span></h2>
   <p class="dim">Your class grants proficiency in ${cfg.n} of these${cfg.from==="any"?" (any skill)":""}. Background skills can be toggled later on the Skills tab.</p>
   <div id="nwSkills">${from.map(k=>{const s=SKILLS.find(x=>x[0]===k);
     return `<label style="display:flex;align-items:center;gap:10px;padding:8px 4px;text-transform:none;font-size:15px;color:var(--txt);border-bottom:1px solid var(--line)">
       <input type="checkbox" value="${k}" onchange="nwSkillLimit(${cfg.n},this)"> ${s[1]} <span class="dim">(${s[2].toUpperCase()})</span></label>`;}).join("")}</div>
   <div class="spacer"></div>
   <button class="btn" style="width:100%" onclick="nwSkillApply('${c.id}')"><span id="nwSkCnt">0</span>/${cfg.n} selected — Done</button>`);}
function nwSkillLimit(n,el){const boxes=$$("#nwSkills input");const on=boxes.filter(b=>b.checked);
  if(on.length>n){(el&&el.checked?el:on[on.length-1]).checked=false;toast("You can pick "+n+" — untick one first.");}
  $("#nwSkCnt").textContent=boxes.filter(b=>b.checked).length;}
function nwSkillApply(id){const c=db.characters.find(x=>x.id===id);
  $$("#nwSkills input").filter(b=>b.checked).forEach(b=>c.skills[b.value]=Math.max(c.skills[b.value]||0,1));
  save();closeModal();openChar(c.id);
  toast("⚔️ "+esc(c.name)+" is ready!");
  checkLevelUpChoices(c,{levels:{},maxLv:0});}
$("#btnImportChar").onclick=()=>$("#fileImport").click();
$("#fileImport").onchange=e=>{const f=e.target.files[0];if(!f)return;
  const rd=new FileReader();rd.onload=()=>{try{
    const c=JSON.parse(rd.result);
    if(isBackup(c)){restoreBackupModal(c);return;} /* a full backup picked here works too */
    if(!c||typeof c!=="object"||!c.name||!c.abilities)throw 0;
    c.id=uid();c.updated=Date.now();migrate(c);db.characters.push(c);save();renderList();toast("Imported "+esc(c.name));
  }catch(err){toast("Invalid character file");}};rd.readAsText(f);e.target.value="";};
$("#btnMenu").onclick=()=>{const c=cur();if(!c){showList();return;}
  openModal(`<h2>${esc(c.name)} ${XBTN}</h2>
    <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="closeModal();editIdentity()">✏️ Edit character & classes</button>
    <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="closeModal();plannerModal()">🗺️ Level-up planner</button>
    <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="printSheet()">🖨️ Print / PDF sheet</button>
    <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="exportChar('${c.id}')">📤 Export JSON</button>
    <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="closeModal();openSrdManager()">🗄️ SRD database</button>
    <button class="btn ghost" style="width:100%" onclick="closeModal();showList()">👥 All characters</button>`);};
$("#btnSettings").onclick=()=>openSrdManager();

/* ================== IDENTITY / LEVEL EDITOR ================== */
function editIdentity(){const c=cur();
  openModal(`<h2>Edit character ${XBTN}</h2>
   <label>Name</label><input id="edName" value="${esc(c.name)}"><div class="spacer"></div>
   <div class="grid2"><div><label>Race / species</label><input id="edRace" value="${esc(c.race)}" list="raceList">
   <datalist id="raceList">${bookOptionsHtml(allRaces().map(r=>({name:r.name,book:raceBook(r)})))}</datalist></div>
   <div><label>Background</label><input id="edBg" value="${esc(c.background)}" list="bgList">
   <datalist id="bgList">${bookOptionsHtml(BACKGROUNDS.map(b=>({name:b.name,book:backgroundBook(b)})))}</datalist></div></div><div class="spacer"></div>
   <div class="grid2"><div><label>Alignment</label><input id="edAlign" value="${esc(c.alignment)}"></div>
   <div><label>XP</label><input id="edXp" type="number" value="${c.xp||0}"></div></div>
   <div class="spacer"></div>
   <label>Rules edition</label><select id="edEdition" onchange="$$('#classRows .clsName').forEach(refreshSubChoice)">
     <option value="2014" ${c.edition==="2014"?"selected":""}>📕 5e (2014)</option>
     <option value="2024" ${c.edition==="2024"?"selected":""}>📗 5e (2024)</option></select>
   <hr><h3>Classes</h3><div class="dim" style="margin-bottom:6px">Multiclass supported — add rows. Features for new levels are added automatically on save.</div>
   <div id="classRows">${c.classes.map((k,i)=>classRow(k,i)).join("")}</div>
   <datalist id="subclassList">${bookOptionsHtml(CLASSES.filter(x=>x!=="Other").flatMap(cl=>subclassOptions(c.edition,cl).map(n=>({name:n,book:subclassBook(c.edition,cl,n)}))))}</datalist>
   <button class="btn ghost small" onclick="addClassRow()">＋ Add class</button>
   <hr><label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px"><input type="checkbox" id="edHouse" ${c.houseRules?"checked":""}> 🎲 House rules: allow going past the rules' limits (total level above 20, ability scores above 20)</label>
   <div class="spacer"></div><button class="btn" style="width:100%" onclick="saveIdentity()">Save</button>`);}
function classRow(k,i){return `<div data-cls="${i}" style="margin-bottom:8px"><div class="row">
  <select class="clsName" onchange="refreshSubChoice(this)">${CLASSES.map(n=>`<option ${n===k.name?"selected":""}>${n}</option>`).join("")}</select>
  <input class="clsSub" placeholder="Subclass" list="subclassList" value="${esc(k.subclass||"")}" oninput="refreshSubChoice(this)">
  <input class="clsLv" type="number" min="1" max="20" value="${k.level}" style="max-width:70px">
  <button class="iconbtn" style="flex:none" onclick="this.closest('[data-cls]').remove()">✕</button></div>
  <div class="clsChoiceWrap">${subChoiceHtml((cur()||{}).edition,k.name,k.subclass,k.subChoice)}</div></div>`;}
/* The subclass's spell-list choice (Land, Genie kind, Divine Soul affinity) as a select, or nothing */
function subChoiceHtml(ed,cls,sub,val){const ch=subclassSpellChoice(ed,cls,sub);if(!ch)return "";
  return `<label style="text-transform:none;font-size:13px;margin-top:4px">${esc(ch.label)} (sets your subclass spells)
   <select class="clsChoice"><option value="">— choose —</option>${ch.options.map(o=>`<option ${o===val?"selected":""}>${esc(o)}</option>`).join("")}</select></label>`;}
function refreshSubChoice(el){const row=el.closest("[data-cls]");if(!row)return;
  const ed=($("#edEdition")||{}).value||(cur()||{}).edition;const old=row.querySelector(".clsChoice");
  row.querySelector(".clsChoiceWrap").innerHTML=subChoiceHtml(ed,row.querySelector(".clsName").value,row.querySelector(".clsSub").value,old?old.value:"");}
function addClassRow(){$("#classRows").insertAdjacentHTML("beforeend",classRow({name:"Wizard",subclass:"",level:1},uid()));}
/* What the rules make impossible is refused here (the dialog stays open); house rules can lift the level cap. */
function identityProblem(classes,house){
  const seen=new Set();for(const k of classes){if(seen.has(k.name))return k.name+" appears twice — use one row with the total level.";seen.add(k.name);}
  const tot=classes.reduce((a,k)=>a+k.level,0);
  if(tot>20&&!house)return "Total level "+tot+" is above 20. Lower a class, or tick House rules to allow it.";
  return "";}
function saveIdentity(){const c=cur();
  const rows0=$$("#classRows [data-cls]").map(r=>({name:r.querySelector(".clsName").value,level:Math.min(20,Math.max(1,+r.querySelector(".clsLv").value||1))}));
  const house=!!($("#edHouse")&&$("#edHouse").checked);
  const problem=identityProblem(rows0,house);if(problem){toast("⚠️ "+esc(problem),6000);return;}
  c.houseRules=house||undefined;
  const prev={levels:Object.fromEntries(c.classes.map(k=>[k.name,+k.level||0])),maxLv:maxSlotLv(c)};
  const prevRace=c.race,prevBg=c.background;
  c.name=$("#edName").value.trim()||"Unnamed";c.race=$("#edRace").value.trim();
  c.background=$("#edBg").value.trim();c.alignment=$("#edAlign").value.trim();c.xp=+$("#edXp").value||0;
  const edSel=$("#edEdition");const editionChanged=edSel&&edSel.value!==c.edition;
  if(edSel)c.edition=edSel.value;
  const rows=$$("#classRows [data-cls]");
  c.classes=rows.map(r=>{const k={name:r.querySelector(".clsName").value,subclass:r.querySelector(".clsSub").value.trim(),level:Math.min(20,Math.max(1,+r.querySelector(".clsLv").value||1))};
    const ch=r.querySelector(".clsChoice"),opts=subclassSpellChoice(c.edition,k.name,k.subclass);
    if(ch&&opts&&opts.options.includes(ch.value))k.subChoice=ch.value; /* only a valid option for this subclass is kept */
    return k;});
  if(!c.classes.length)c.classes=[{name:"Fighter",subclass:"",level:1}];
  if(c.spellcasting.auto!==false)autoSlotsFromClasses(c);
  syncClassFeaturesUI(c,false);
  const rAdded=applyRace(c,prevRace);
  const bAdded=applyBackground(c,prevBg);
  if(rAdded||bAdded)toast("🧬 "+(rAdded?rAdded+" racial trait"+(rAdded>1?"s":""):"")+(rAdded&&bAdded?" + ":"")+(bAdded?"background":"")+" applied");
  queueHpGains(c); /* levels removed drop their rolls; new ones ask for hit points */
  touch();closeModal();renderTab();
  checkLevelUpChoices(c,prev);}
