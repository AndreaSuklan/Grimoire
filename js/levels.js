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
    <div><label>Race / species</label><div class="row"><input id="nw_race" placeholder="pick or type any"><button class="iconbtn" style="flex:none" title="Choose from the list" onclick="toggleOriginPick('race','nw_race')">📚</button></div></div>
    <div><label>Background</label><div class="row"><input id="nw_bg" placeholder="pick or type any"><button class="iconbtn" style="flex:none" title="Choose from the list" onclick="toggleOriginPick('background','nw_bg')">📚</button></div></div></div>
   <div id="orgPick"></div>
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
   <p class="dim" style="margin:4px 0 0">Leave it empty to choose at the level your class gets it. All official subclasses are listed. The SRD one per class auto-fills full text; the others add feature entries at the correct levels for you to paste from your book (or fill via an imported subclass pack).</p>
   <div class="spacer"></div>
   <label>Level</label><input id="nw_lv" type="number" min="1" max="20" value="1">
   ${hasLib?'<p class="dim">Saving throws, proficiencies, spell slots and all class & subclass features up to your level are added automatically. You pick skills next, then walk through each level: what is new, hit points, ability scores and spells. Anything can be skipped and finished later.</p>'
     :'<p class="dim">⚠️ SRD library not downloaded — saves, skills and slots will still be set automatically, but class features need the library (⚙️ on the home screen).</p>'}
   <button class="btn" style="width:100%" onclick="nwCreate()">Create character</button>`);
  nwClasses();}
function nwEdition(){const b=$("#nw_ed .pill.on");return b?b.dataset.ed:"2014";}
function nwEd(btn){$$("#nw_ed .pill").forEach(p=>p.classList.remove("on"));btn.classList.add("on");nwClasses();renderOriginPick();}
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
  {const r=originIdFromInput($("#nw_race"),"race",c.edition),b=originIdFromInput($("#nw_bg"),"background",c.edition);if(r)c.raceId=r;if(b)c.backgroundId=b;}
  c.classes=[{name:$("#nw_class").value,subclass:$("#nw_sub").value.trim(),level:Math.min(20,Math.max(1,+$("#nw_lv").value||1))}];
  applyClassBasics(c);
  autoSlotsFromClasses(c);
  syncClassFeatures(c);
  c.hp.mode="auto";c.hp.rolls=[];
  db.characters.push(c);db.currentId=c.id;
  c.hp.current=maxHP(c); /* hit points come level by level in the walkthrough (level 1: the full die) */
  applyRace(c); /* race & background choice prompts join the level-up queue */
  applyBackground(c);
  save();
  nwSkillPick(c);}
function nwSkillPick(c){
  const cfg=CLASS_SKILL_CHOICES[c.classes[0].name];
  if(!cfg){closeModal();openChar(c.id);startWalkthrough(c,{levels:{}});return;}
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
  startWalkthrough(c,{levels:{}});}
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
   <div class="grid2"><div><label>Race / species</label><div class="row"><input id="edRace" value="${esc(c.race)}" data-id="${esc(c.raceId||"")}"><button class="iconbtn" style="flex:none" title="Choose from the list" onclick="toggleOriginPick('race','edRace')">📚</button></div></div>
   <div><label>Background</label><div class="row"><input id="edBg" value="${esc(c.background)}" data-id="${esc(c.backgroundId||"")}"><button class="iconbtn" style="flex:none" title="Choose from the list" onclick="toggleOriginPick('background','edBg')">📚</button></div></div></div>
   <div id="orgPick"></div><div class="spacer"></div>
   <div class="grid2"><div><label>Alignment</label><input id="edAlign" value="${esc(c.alignment)}"></div>
   <div><label>XP</label><input id="edXp" type="number" value="${c.xp||0}"></div></div>
   <div class="spacer"></div>
   <label>Rules edition</label><select id="edEdition" onchange="$$('#classRows .clsName').forEach(refreshSubChoice);renderOriginPick()">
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
  const prev={levels:Object.fromEntries(c.classes.map(k=>[k.name,+k.level||0]))};
  const prevRace={race:c.race,r:raceOf(c)},prevBg={background:c.background,b:backgroundOf(c)};
  c.name=$("#edName").value.trim()||"Unnamed";c.race=$("#edRace").value.trim();
  c.background=$("#edBg").value.trim();c.alignment=$("#edAlign").value.trim();c.xp=+$("#edXp").value||0;
  const edSel=$("#edEdition");const editionChanged=edSel&&edSel.value!==c.edition;
  if(edSel)c.edition=edSel.value;
  c.raceId=originIdFromInput($("#edRace"),"race",c.edition);if(!c.raceId)delete c.raceId;
  c.backgroundId=originIdFromInput($("#edBg"),"background",c.edition);if(!c.backgroundId)delete c.backgroundId;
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
  touch();closeModal();renderTab();
  startWalkthrough(c,prev); /* new levels one by one; removed levels drop their hit points and pending choices */}

/* ================== LEVEL-UP WALKTHROUGH ================== */
/* After creating a character or changing its levels, every new level is walked through in order (class rows
   top to bottom, each class level by level): its subclass if one is due, what's new, then its choices one at a
   time (hit points, Ability Score Improvement or feat, new spells). Every choice can be skipped on its own,
   with the rest of its level, or with everything left; skipped choices wait in "Pending choices" on the
   Features tab. Steps work out their numbers when they run, so a subclass picked at level 3 counts later on. */
let _wt=null;     /* {cid, steps[], i}: the walkthrough in progress */
let _lvCtx=null;  /* the level-up choice on screen: {step} in a walkthrough, {pend} from Pending choices, or null */
function subclassLevel(ed,cls){return (((SUBCLASS_LEVELS[ed||"2014"]||{})[cls])||[])[0]||0;}
function startWalkthrough(c,prev){
  hpGainsNeeded(c); /* drops the hit-die results of removed levels… */
  c.pending=(c.pending||[]).filter(p=>c.classes.some(k=>k.name===p.cls&&k.level>=p.lv)); /* …and their pending choices */
  const lv={},steps=[];c.classes.forEach(k=>lv[k.name]=Math.min(+k.level||0,prev.levels[k.name]||0));
  for(const k of c.classes){
    for(let L=(prev.levels[k.name]||0)+1;L<=k.level;L++){lv[k.name]=L;
      const base={key:k.name+"|"+L,cls:k.name,lv:L,at:{...lv}};
      if(L===subclassLevel(c.edition,k.name))steps.push({...base,kind:"subclass"});
      steps.push({...base,kind:"level"},{...base,kind:"hp"});
      if((ASI_LEVELS[k.name]||ASI_DEFAULT).includes(L))steps.push({...base,kind:"asi"});
      if(CASTER_KIND[k.name])steps.push({...base,kind:"spells"});
      if(k.name==="Warlock"){if(c.edition!=="2024"&&L===3)steps.push({...base,kind:"boon"});steps.push({...base,kind:"invocations"});}}}
  if(!steps.length){if(_mq.length)qNext();return;}
  steps.push({kind:"end",key:""});
  _wt={cid:c.id,steps,i:0,pended:0};
  steps.forEach(st=>qPush(()=>wtRun(st)));
  qNext();}
function wtChar(){return _wt?db.characters.find(x=>x.id===_wt.cid)||null:null;}
function wtRest(st){const i=_wt.steps.indexOf(st);return _wt.steps.slice(i+1).filter(s=>s.kind!=="end"&&!s.skip);}
function wtRun(st){_lvCtx=null;const c=wtChar();if(!c){qNext();return;}
  _wt.i=_wt.steps.indexOf(st);
  if(st.kind==="end"){const n=_wt.pended;_wt=null;closeModal();renderTab();
    toast("⬆️ Level-up done"+(n?" · "+n+" choice"+(n>1?"s":"")+" waiting in Features → Pending choices":""),n?5000:2500);qNext();return;}
  if(st.skip||cur()!==c){wtPend(c,st);qNext();return;}
  _lvCtx={step:st};
  ({subclass:wtSubclass,level:wtLevel,hp:wtHp,asi:wtAsi,spells:wtSpells,boon:wtBoon,invocations:wtInv})[st.kind](c,st);}
/* a step that was skipped becomes a pending choice (hit points and subclass are already visible as missing) */
function wtPend(c,st){
  if(st.kind==="asi")addPending(c,{kind:"asi",cls:st.cls,lv:st.lv});
  else if(st.kind==="spells"){const n=wtSpellNeed(c,st);if(n)addPending(c,{kind:"spells",cls:st.cls,lv:st.lv,...n});else return;}
  else if(st.kind==="hp"){if(!hpStepNeeded(c,st))return;
    if(!c.hp.rolls.length){addHpRoll(c,{cls:st.cls,d:classDie(st.cls),lv:st.lv},0);c.hp.current=Math.max(c.hp.current,maxHP(c));touch();return;}} /* the first level's full die is no choice */
  else if(st.kind==="subclass"){const k=c.classes.find(x=>x.name===st.cls);if(!k||k.subclass)return;}
  else if(st.kind==="boon"){if(!needsPactBoon(c))return;}           /* the Pact Boon and open invocations are */
  else if(st.kind==="invocations"){if(!invOpen(c))return;}          /* worked out from the sheet, never stored */
  else return;
  _wt.pended++;touch();}
function addPending(c,p){c.pending=c.pending||[];
  if(!c.pending.some(x=>x.kind===p.kind&&x.cls===p.cls&&x.lv===p.lv))c.pending.push({id:uid(),...p});}
/* Skip: "one" = this choice, "level" = the rest of this level, "all" = everything left */
function wtSkip(mode){if(!_lvCtx||!_lvCtx.step||!_wt)return;const st=_lvCtx.step;
  st.skip=true;wtRest(st).forEach(s=>{if(mode==="all"||(mode==="level"&&s.key===st.key))s.skip=true;});
  const c=wtChar();if(c)wtPend(c,st);st.done=true;qNext();}
/* The buttons under a level-up choice: skip options in a walkthrough, "Later" from Pending choices */
function lvSkipHtml(info){if(!_lvCtx)return "";
  if(_lvCtx.pend)return `<button class="btn ghost" style="width:100%;margin-top:8px" onclick="_lvCtx=null;closeModal()">Later</button>`;
  const st=_lvCtx.step,rest=wtRest(st),lvRest=rest.filter(s=>s.key===st.key).length;
  return `<div class="row wtSkip" style="margin-top:8px;flex-wrap:wrap">
   ${info?"":`<button class="btn ghost small" onclick="wtSkip('one')">Skip this</button>`}
   ${lvRest?`<button class="btn ghost small" onclick="wtSkip('level')">Skip the rest of ${esc(st.cls)} ${st.lv}</button>`:""}
   ${rest.length?`<button class="btn ghost small" onclick="wtSkip('all')">Skip everything left</button>`:""}</div>
   <p class="dim" style="margin:6px 0 0">${info?"":"Skipped choices wait in Features → Pending choices."}</p>`;}
/* ✕ on a level-up dialog: in a walkthrough it keeps everything left for later; elsewhere it just closes */
function lvX(){return _lvCtx?`<button class="iconbtn" title="${_lvCtx.step?"Stop here — the rest waits in Pending choices":"Close"}" onclick="lvClose()">✕</button>`:XBTN;}
function lvClose(){if(_lvCtx&&_lvCtx.step&&_wt){wtSkip("all");return;}_lvCtx=null;closeModal();}
function wtHead(st){const all=_wt.steps.filter(s=>s.kind==="level"),i=all.findIndex(s=>s.key===st.key);
  return `<div class="dim" style="margin:-4px 0 8px">⬆️ ${esc(st.cls)} level ${st.lv}${all.length>1?` · level ${i+1} of ${all.length}`:""}</div>`;}
/* the levels each class has at a step, as a spell-slot ceiling */
function maxSlotAt(c,at){if(c.spellcasting.auto===false)return maxSlotLv(c);
  const x=JSON.parse(JSON.stringify({edition:c.edition,classes:c.classes,spellcasting:c.spellcasting}));
  x.classes=x.classes.map(k=>({...k,level:at[k.name]||0})).filter(k=>k.level>0);
  for(let l=1;l<=9;l++)x.spellcasting.slots[l].max=0;x.spellcasting.pact.max=0;
  autoSlotsFromClasses(x);return maxSlotLv(x);}
/* ---- subclass ---- */
let _subBook="mine";
function wtSubclass(c,st){const k=c.classes.find(x=>x.name===st.cls);if(!k||k.subclass){qNext();return;}subclassPickModal(st.cls);}
function subclassPickModal(cls){const c=cur();_subBook="mine";
  const st=_lvCtx&&_lvCtx.step,names=subclassOptions(c.edition,cls);
  openModal(`<h2>Choose your ${esc(cls)} subclass ${lvX()}</h2>${st?wtHead(st):""}
   <p class="dim">Its features are added at the right levels. Subclasses outside the free SRD come with placeholders to paste from your book (📖 opens the reference).</p>
   ${bookSelectHtml(names.map(n=>subclassBook(c.edition,cls,n)),"mine","_subBook=this.value;renderSubclassPick('"+jstr(cls)+"')")}
   <div id="subPick" style="margin-top:6px"></div>
   <div class="row" style="margin-top:8px"><input id="subOther" placeholder="Another subclass (type its name)"><button class="btn small" style="flex:none" onclick="pickSubclass('${jstr(cls)}',$('#subOther').value)">Use</button></div>
   ${lvSkipHtml()}`);
  renderSubclassPick(cls);}
function renderSubclassPick(cls){const c=cur();const el=$("#subPick");if(!el)return;
  const list=subclassOptions(c.edition,cls).filter(n=>bookPass(subclassBook(c.edition,cls,n),_subBook));
  el.innerHTML=list.map(n=>`<div class="skrow"><div class="nm" style="font-size:15px">${esc(n)} ${bookTagHtml(subclassBook(c.edition,cls,n))}${refLinkHtml(subclassRefUrl(c.edition,cls,n))}</div>
    <button class="btn small" style="flex:none" onclick="pickSubclass('${jstr(cls)}','${jstr(n)}')">Choose</button></div>`).join("")||'<div class="empty">No subclass from these books — pick "All books" or type one below.</div>';}
function pickSubclass(cls,name){const c=cur();name=String(name||"").trim();if(!name){toast("Type a subclass name first");return;}
  const k=c.classes.find(x=>x.name===cls);if(!k)return;
  k.subclass=name;
  if(c.spellcasting.auto!==false)autoSlotsFromClasses(c);
  syncClassFeatures(c);touch();renderTab();
  toast("🎓 "+esc(cls)+": "+esc(name));
  const ch=subclassSpellChoice(c.edition,cls,name);
  if(ch){openModal(`<h2>${esc(name)} — ${esc(ch.label)} ${lvX()}</h2>
    <p class="dim">This sets the spells your subclass grants. You can change it later in ✏️ Edit character.</p>
    <div class="cond-grid">${ch.options.map(o=>`<button class="pill" onclick="pickSubChoice('${jstr(cls)}','${jstr(o)}')">${esc(o)}</button>`).join("")}</div>
    <button class="btn ghost" style="width:100%;margin-top:8px" onclick="lvDone()">Decide later</button>`);return;}
  lvDone();}
function pickSubChoice(cls,o){const c=cur();const k=c.classes.find(x=>x.name===cls);
  const ch=k&&subclassSpellChoice(c.edition,cls,k.subclass);
  if(ch&&ch.options.includes(o)){k.subChoice=o;syncClassFeatures(c);touch();toast("✨ "+esc(o));}
  lvDone();}
/* a level-up choice is finished: a pending one is crossed off; then the walkthrough (or the queue) moves on */
function lvDone(){const c=cur();
  if(_lvCtx&&_lvCtx.pend&&c&&c.pending){c.pending=c.pending.filter(p=>p.id!==_lvCtx.pend);touch();}
  if(_lvCtx&&_lvCtx.step)_lvCtx.step.done=true;
  _lvCtx=null;qNext();}
/* ---- what's new at this level ---- */
function wtLevel(c,st){
  const feats=c.features.filter(f=>f.source==="class"&&f.cls===st.cls&&(+f.minLv||1)===st.lv);
  const tot=Object.values(st.at).reduce((a,b)=>a+b,0),pbUp=tot>1&&Math.ceil(tot/4)!==Math.ceil((tot-1)/4);
  const next=_wt.steps.filter(s=>s.key===st.key&&s!==st&&!s.skip&&s.kind!=="subclass").map(s=>({hp:"hit points",asi:"Ability Score Improvement or feat",spells:"new spells",boon:"Pact Boon",invocations:invOpen(c,st.at.Warlock)?"Eldritch Invocations":""})[s.kind]).filter(Boolean);
  const k=c.classes.find(x=>x.name===st.cls)||{};
  openModal(`<h2>${esc(st.cls)} level ${st.lv}${k.subclass&&st.lv>=subclassLevel(c.edition,st.cls)?` <span class="tag">${esc(k.subclass)}</span>`:""} ${lvX()}</h2>${wtHead(st)}
   ${pbUp?`<p>📈 Proficiency bonus is now <b>+${Math.ceil(tot/4)+1}</b> (character level ${tot}).</p>`:""}
   ${feats.length?`<h3 style="margin:8px 0 4px">New features</h3>${feats.map(f=>{const d=String(f.desc||"").replace(/\s+/g," ").trim();
     return `<div class="skrow" style="display:block;padding:8px 2px"><div style="font-weight:600">${esc(f.name)} ${bookTagHtml(featureBook(c,f))}${refLinkHtml(featureRefUrl(c,f))}${f.ph?' <span class="tag" style="color:var(--gold);border-color:var(--gold)">paste text</span>':""}</div>
       ${d&&!f.ph?`<div class="dim" style="font-size:13px">${esc(d.length>170?d.slice(0,167)+"…":d)}</div>`:""}</div>`;}).join("")}`
     :`<p class="dim">${SRD.classes?"No new class features at this level.":"No class features listed: download the SRD library (⚙️) for automatic class features."}</p>`}
   ${next.length?`<p class="dim" style="margin-top:10px">Next: ${esc(next.join(", "))}.</p>`:""}
   <button class="btn" style="width:100%;margin-top:6px" onclick="lvDone()">Continue</button>
   ${lvSkipHtml(true)}`);}
/* ---- hit points, one level at a time ---- */
function hpStepNeeded(c,st){if(c.hp.mode!=="auto")return false;
  return (c.hp.rolls||[]).filter(r=>r.cls===st.cls).length<st.lv;}
function wtHp(c,st){
  if(!hpStepNeeded(c,st)){qNext();return;}
  const g={cls:st.cls,d:classDie(st.cls),lv:st.lv},before=maxHP(c);
  const add=v=>{addHpRoll(c,g,v);c.hp.current=Math.max(0,c.hp.current+Math.max(0,maxHP(c)-before));touch();};
  if(!c.hp.rolls.length){add(0);qNext();return;} /* the very first level: full die, nothing to ask */
  if((c.dontAsk||{}).hpLevelUp==="avg"){add(hdAvg(g.d));qNext();return;}
  const con=amod(c,"con");
  openModal(`<h2>❤️ Hit points — ${esc(st.cls)} ${st.lv} ${lvX()}</h2>${wtHead(st)}
   <p class="dim">Your ${g.d} result, pre-filled with the fixed average. Tap 🎲 to roll instead. Your Constitution modifier (${fmt(con)}) is added.</p>
   <div class="row" style="align-items:center"><div style="flex:1">${esc(st.cls)} level ${st.lv} <span class="dim">${g.d}</span></div>
    <input id="wtHpV" type="number" min="1" max="${dieSize(g.d)}" value="${hdAvg(g.d)}" style="max-width:80px">
    <button class="iconbtn" style="flex:none" onclick="$('#wtHpV').value=rollDie(${dieSize(g.d)})">🎲</button></div>
   <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin-top:8px"><input type="checkbox" id="hpAlwaysAvg"> Always take the average for this character (don't ask again)</label>
   <button class="btn" style="width:100%;margin-top:8px" onclick="wtHpApply()">Add hit points</button>
   ${lvSkipHtml()}`);}
function wtHpApply(){const c=cur();const st=_lvCtx&&_lvCtx.step;if(!st)return;
  const g={cls:st.cls,d:classDie(st.cls),lv:st.lv},before=maxHP(c);
  if(hpStepNeeded(c,st))addHpRoll(c,g,+$("#wtHpV").value);
  if($("#hpAlwaysAvg")&&$("#hpAlwaysAvg").checked)(c.dontAsk=c.dontAsk||{}).hpLevelUp="avg";
  c.hp.current=Math.max(0,c.hp.current+Math.max(0,maxHP(c)-before));
  touch();toast("❤️ Max HP "+before+" → "+maxHP(c));lvDone();}
/* ---- Ability Score Improvement (a plan from the 🗺️ planner is applied without asking) ---- */
function wtAsi(c,st){const p=(c.plan||{})[st.cls+"|"+st.lv];
  if(p&&p.type==="asi"&&p.a1){
    c.abilities[p.a1]=Math.min(ablCap(c,p.a1),c.abilities[p.a1]+1);
    c.abilities[p.a2||p.a1]=Math.min(ablCap(c,p.a2||p.a1),c.abilities[p.a2||p.a1]+1);
    touch();toast("🗺️ Planned ASI applied ("+esc(st.cls)+" "+st.lv+"): +1 "+p.a1.toUpperCase()+", +1 "+(p.a2||p.a1).toUpperCase());lvDone();return;}
  if(p&&p.type==="feat"&&p.feat){const f=featByName(p.feat,c.edition);
    if(f){toast("🗺️ Planned feat: "+esc(p.feat));if(f.choose)featChoices(f);else applyFeat(f,{});return;}}
  asiPrompt(st.cls,st.lv);}
/* ---- new spells ---- */
function wtSpellNeed(c,st){if(!spellsFor(c))return null;
  const before=spellCap(c,st.cls,st.lv-1),after=spellCap(c,st.cls,st.lv);
  const dS=Math.max(0,(after.spells||0)-(before.spells||0)),dC=Math.max(0,(after.cantrips||0)-(before.cantrips||0));
  const mx=maxSlotAt(c,st.at),prevMx=maxSlotAt(c,{...st.at,[st.cls]:st.lv-1});
  return dS>0||dC>0||mx>prevMx?{dS,dC,mode:after.mode,maxLv:mx}:null;}
function wtSpells(c,st){const n=wtSpellNeed(c,st);if(!n){qNext();return;}spellPickModal(st.cls,n.dS,n.dC,n.mode,n.maxLv);}
/* ---- Pact Boon (2014 Warlock 3) and Eldritch Invocations (judged at the Warlock level being reached) ---- */
function wtBoon(c,st){if(!needsPactBoon(c)){qNext();return;}pactBoonModal();}
function wtInv(c,st){if(!invOpen(c,st.at.Warlock||0)){qNext();return;}invocationPickModal(st.at.Warlock||0);}
/* ---- Pending choices (Features tab) ---- */
function pendingList(c){const out=[];
  c.classes.forEach(k=>{const L=subclassLevel(c.edition,k.name);
    if(L&&k.level>=L&&!k.subclass)out.push({kind:"subclass",cls:k.name,lv:L,label:"Choose your "+k.name+" subclass",run:`openPending('subclass','${jstr(k.name)}')`});});
  const hp=hpLevelsMissing(c);
  if(hp)out.push({kind:"hp",label:"Hit points for "+hp+" level"+(hp>1?"s":""),run:"hpGainModal()"});
  if(needsPactBoon(c))out.push({kind:"boon",cls:"Warlock",lv:3,label:"Choose your Pact Boon",run:"openPending('boon')"});
  const inv=invOpen(c);
  if(inv)out.push({kind:"invocations",label:"Eldritch Invocations: choose "+inv,run:"openPending('invocations')"});
  (c.pending||[]).forEach(p=>out.push({...p,label:p.cls+" "+p.lv+": "+(p.kind==="asi"?"Ability Score Improvement or feat"
    :"new spells ("+[p.dS?p.dS+" spell"+(p.dS>1?"s":""):"",p.dC?p.dC+" cantrip"+(p.dC>1?"s":""):"",!p.dS&&!p.dC?"a new spell level":""].filter(Boolean).join(", ")+")"),
    run:`openPending('${jstr(p.id)}')`}));
  return out;}
function pendingCardHtml(c){const L=pendingList(c);if(!L.length)return "";
  return `<div class="card" id="pendingCard" style="border-color:var(--gold)">
   <div class="section-head"><h2 style="margin:0">⏳ Pending choices</h2></div>
   <p class="dim" style="margin-top:0">Choices you skipped while levelling up. Nothing is lost: finish them whenever you like.</p>
   ${L.map(x=>`<div class="skrow"><div class="nm" style="font-size:15px">${esc(x.label)}</div>
     <button class="btn small" style="flex:none" onclick="${x.run}">Choose</button>
     ${x.id?`<button class="iconbtn sm" style="flex:none" title="Drop this choice" onclick="dropPending('${jstr(x.id)}')">✕</button>`:""}</div>`).join("")}</div>`;}
function openPending(id,cls){const c=cur();
  if(id==="subclass"){_lvCtx={pend:"subclass"};subclassPickModal(cls);return;}
  if(id==="boon"){_lvCtx={pend:"boon"};pactBoonModal();return;}
  if(id==="invocations"){_lvCtx={pend:"invocations"};invocationPickModal();return;}
  const p=(c.pending||[]).find(x=>x.id===id);if(!p)return;
  if(!c.classes.some(k=>k.name===p.cls&&k.level>=p.lv)){dropPending(id,true);return;}
  _lvCtx={pend:p.id};
  if(p.kind==="asi")asiPrompt(p.cls,p.lv);
  else if(p.kind==="spells"){if(!spellsFor(c)){_lvCtx=null;toast("Download the SRD library first (⚙️) to pick spells");return;}
    spellPickModal(p.cls,p.dS,p.dC,p.mode,p.maxLv);}}
function dropPending(id,quiet){const c=cur();const p=(c.pending||[]).find(x=>x.id===id);if(!p)return;
  if(!quiet&&!confirm("Drop this pending choice? You can still make it by hand later."))return;
  c.pending=c.pending.filter(x=>x.id!==id);touch();renderTab();}
