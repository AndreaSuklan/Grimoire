/* Grimoire — Features tab: features, feats, ASI, level-up queue, planner.
   A classic script sharing globals with the others; index.html loads them in order. */
"use strict";
/* ================== FEATURES TAB ================== */
const KIND_TAG={action:"⚡ action",bonus:"⚡ bonus action",reaction:"⚡ reaction",active:"⚡ active"};
/* a placeholder still waiting for the book's text (subclass features, non-SRD race/background/feat entries) */
function isPhText(d){d=String(d||"");return d===PH_TEXT||d.endsWith(ORIGIN_PH);}
function featLi(c,f,i){const mx=maxUses(c,f);const kind=featKind(f);
  const fx=(f.effects||[]).length?` <span style="color:var(--gold)" title="grants automatic bonuses">✦</span>`:"";
  const g=f.grants||{};
  return `<div class="li" data-k="f:${esc(f.name)}">
   <div class="li-head rc" onclick="this.parentElement.classList.toggle('open')">
    <div class="rc-main"><div class="li-title">${esc(f.name)}${refLinkHtml(featureRefUrl(c,f))}${fx} ${f.source==="feat"?'<span class="tag" style="color:var(--accent2);border-color:var(--accent2)">feat</span>':""}${f.source==="race"?'<span class="tag" style="color:var(--blue);border-color:var(--blue)">race</span>':""}${f.source==="background"?'<span class="tag" style="color:var(--green);border-color:var(--green)">background</span>':""}${f.source==="invocation"?'<span class="tag" style="color:var(--accent2);border-color:var(--accent2)">invocation</span>':""}${f.source==="pactboon"?'<span class="tag" style="color:var(--accent2);border-color:var(--accent2)">pact boon</span>':""}${f.invRef?" "+bookTagHtml(featureBook(c,f)):""}${f.cls?`<span class="tag">${esc(f.cls)}${f.minLv?" · lv "+f.minLv:""}</span>`:""}${f.slotCast?'<span class="tag c">uses spell slot</span>':""}${(g.spells||[]).length?`<span class="tag" style="color:var(--accent2);border-color:var(--accent2)" title="grants spells">✨ ${g.spells.length}</span>`:""}${(g.summons||[]).length?`<span class="tag" style="color:var(--accent2);border-color:var(--accent2)" title="can summon a creature">🐾 ${g.summons.length}</span>`:""}${f.ph&&isPhText(f.desc)?'<span class="tag" style="color:var(--gold);border-color:var(--gold)">paste text</span>':""}</div>
     ${kind!=="passive"||mx>0?`<div class="rc-meta">
      ${kind!=="passive"?`<span class="kind-chip">${KIND_TAG[kind]||kind}</span>`:""}
      ${mx>0?`<span class="uses-txt"><b>${f.usesLeft??mx}/${mx}</b> uses · ${f.recharge==="short"?"🌙 short rest":f.recharge==="short1"?"🌙 +1 per short rest":"☀️ long rest"}</span>`:""}</div>`:""}${featLinkLines(c,f)}</div>
    <div class="rc-side">
     ${mx>0?`<div class="rc-top"><button class="btn ghost small" onclick="event.stopPropagation();useFeature(${i})">Use</button>
      <button class="iconbtn sm" title="Undo use" onclick="event.stopPropagation();undoFeature(${i})">↩</button></div>`:""}
     <div class="rc-opts"><button class="iconbtn sm" title="${f.fav?"Unpin from the top":"Pin to the top"}" onclick="event.stopPropagation();toggleFav(${i})">${f.fav?"⭐":"☆"}</button>
     <button class="iconbtn sm" title="${f.hidden?"Show in the list again":"Hide from the list (bonuses keep working)"}" onclick="event.stopPropagation();toggleHidden(${i})">${f.hidden?"👁":"🙈"}</button>
     <button class="iconbtn sm" title="Edit" onclick="event.stopPropagation();editFeature(${i})">✏️</button></div></div></div>
   <div class="li-body">${bookLineHtml(featureBook(c,f))}
    ${kind!=="passive"||featAttackIndex(c,f)>=0||featHealIndex(c,f)>=0?`<div class="row" style="margin:8px 0">
      <button class="btn ghost small" onclick="setupFeatureAttack(${i})">⚔️ ${featAttackIndex(c,f)>=0?"Edit attack":"Set up attack"}</button>
      <button class="btn ghost small" onclick="setupFeatureHeal(${i})">💚 ${featHealIndex(c,f)>=0?"Edit healing":"Set up healing"}</button></div>`:""}
    ${(f.effects||[]).length?`<p class="dim">Bonuses: ${f.effects.map(fxLabel).join(", ")} — applied automatically.</p>`:""}
    ${(g.spells||[]).length?`<div class="row" style="margin:8px 0"><span style="flex:1" class="dim">✨ Grants: ${g.spells.map(x=>esc(gsName(x))+(gsCustom(x)?" (custom)":"")).join(", ")}</span>
      <button class="btn ghost small" style="flex:none" onclick="grantSpells(${i})">Add to Spells</button></div>`:""}
    ${(g.summons||[]).map((t,j)=>`<div class="row" style="margin:8px 0"><span style="flex:1" class="dim">${COMP_KINDS[t.kind]?COMP_KINDS[t.kind].ic:"🐾"} ${esc(t.name)} — AC ${+t.ac||10} · ${+t.hpMax||1} HP · Speed ${+t.speed||30}${t.conc?" · 🧠 concentration":""}</span>
      <button class="btn ghost small" style="flex:none" onclick="summonFromFeature(${i},${j})">Summon</button></div>`).join("")}
    <p>${esc(f.desc||"").replace(/\n+/g,"</p><p>")}</p></div></div>`;}
function renderFeat(){const c=cur();
  const _open=openKeys();
  const fav=[],act=[],pas=[],hid=[];
  c.features.forEach((f,i)=>{
    if(f.hidden)hid.push([f,i]);
    else if(f.fav)fav.push([f,i]);
    else (isActiveFeat(f)?act:pas).push([f,i]);});
  const list=arr=>arr.map(([f,i])=>featLi(c,f,i)).join("");
  $("#scr-feat").innerHTML=`${pendingCardHtml(c)}
  <div class="card">
    <div class="section-head"><h2 style="margin:0">Features & traits</h2><div>
      <button class="pill" onclick="syncClassFeaturesUI(cur(),false);renderTab()" title="Re-sync class features">🔄</button>
      <button class="pill" onclick="featPicker()">🏅 Feat</button>
      <button class="pill" onclick="editFeature(-1)">＋ Add</button></div></div>
    ${classLv(c,"Warlock")||invGranted(c)||invFeatures(c).length?`<div class="skrow" style="margin-bottom:6px"><div class="nm" style="font-size:15px">🔮 Eldritch Invocations <span class="dim">${invFeatures(c).length} of ${invKnownMax(c)}</span></div>
      <button class="btn small ${invOpen(c)?"":"ghost"}" style="flex:none" onclick="invocationPickModal()">${invOpen(c)?"Choose "+invOpen(c):"Manage"}</button></div>`:""}
    ${SRD.classes?"":'<div class="dim" style="margin-bottom:8px">💡 Download the SRD library (⚙️ on home screen) to auto-add class & subclass features.</div>'}
    ${c.features.length?`
      ${fav.length?`<div class="dim" style="margin:6px 0;font-weight:700;letter-spacing:.05em;color:var(--gold)">⭐ PINNED — always on top</div>`+list(fav):""}
      ${act.length?`<div class="dim" style="margin:${fav.length?"14px":"6px"} 0 6px;font-weight:700;letter-spacing:.05em">⚡ ACTIVE — actions, limited uses</div>`+list(act):""}
      ${pas.length?`<div class="dim" style="margin:14px 0 6px;font-weight:700;letter-spacing:.05em">🧬 PASSIVE — always on</div>`+list(pas):""}
      ${hid.length?`<div class="section-head" style="margin:16px 0 6px;cursor:pointer" onclick="hiddenOpen=!hiddenOpen;renderTab()">
        <div class="dim" style="font-weight:700;letter-spacing:.05em">${hiddenOpen?"▾":"▸"} 🙈 HIDDEN (${hid.length})</div>
        <span class="dim">bonuses still apply</span></div>${hiddenOpen?list(hid):""}`:""}
      <div class="dim" style="margin-top:10px">☆ pins a feature to the top · 🙈 tucks one you don't need to see (it keeps working).</div>`
     :'<div class="empty">No features yet — class features, racial traits, feats…</div>'}
  </div>
  <div class="card"><h2>Proficiencies & languages</h2>
    <label>Armor</label><input value="${esc(c.profs.armor)}" onchange="cur().profs.armor=this.value;touch()"><div class="spacer"></div>
    <label>Weapons</label><input value="${esc(c.profs.weapons)}" onchange="cur().profs.weapons=this.value;touch()"><div class="spacer"></div>
    <label>Tools</label><input value="${esc(c.profs.tools)}" onchange="cur().profs.tools=this.value;touch()"><div class="spacer"></div>
    <label>Languages</label><input value="${esc(c.profs.languages)}" onchange="cur().profs.languages=this.value;touch()">
  </div>
  <div class="card"><h2>Notes</h2>
    <textarea style="min-height:140px" onchange="cur().notes=this.value;touch()">${esc(c.notes)}</textarea>
  </div>
  <div class="card">
    <div class="section-head"><h2 style="margin:0">📖 Journal</h2><button class="pill" onclick="journalEdit(-1)">＋ Entry</button></div>
    ${(c.journal||[]).length?c.journal.map((j,i)=>`<div class="li">
      <div class="li-head" onclick="this.parentElement.classList.toggle('open')">
        <div class="li-title">${esc(j.title||"Entry")}<div class="li-sub">${new Date(j.ts).toLocaleDateString()}</div></div>
        <button class="iconbtn" onclick="event.stopPropagation();journalEdit(${i})">✏️</button></div>
      <div class="li-body"><p>${esc(j.text||"").replace(/\n+/g,"</p><p>")}</p></div></div>`).join("")
     :'<div class="empty">Session log, quests, NPCs — add entries as you play</div>'}
  </div>`;
  restoreOpen(_open);}
function journalEdit(i){const c=cur();
  const j=i>=0?c.journal[i]:{title:"",text:""};
  openModal(`<h2>${i>=0?"Edit":"New"} journal entry ${XBTN}</h2>
   <label>Title</label><input id="jr_title" value="${esc(j.title||"")}" placeholder="Session 12 — the sunken crypt"><div class="spacer"></div>
   <label>Text</label><textarea id="jr_text" style="min-height:160px">${esc(j.text||"")}</textarea>
   <div class="spacer"></div><div class="row">
   ${i>=0?`<button class="btn danger" onclick="cur().journal.splice(${i},1);touch();closeModal();renderTab()">Delete</button>`:""}
   <button class="btn" onclick="journalSave(${i})">Save</button></div>`);}
function journalSave(i){const c=cur();
  const j={id:i>=0?c.journal[i].id:uid(),ts:i>=0?c.journal[i].ts:Date.now(),
    title:$("#jr_title").value.trim(),text:$("#jr_text").value};
  i>=0?c.journal[i]=j:c.journal.unshift(j);
  touch();closeModal();renderTab();}
/* ---- what a feature hands you: spells and creatures ---- */
/* A granted spell is either a name (looked up in the SRD library) or a full custom
   definition written here. These two helpers are the only places that need to know. */
const gsName=x=>typeof x==="string"?x:((x&&x.name)||"");
const gsCustom=x=>!!(x&&typeof x==="object");
/* The feature editor keeps its half-finished state in a draft, so opening a sub-menu
   (pick a spell, describe a creature) never loses what you had typed. */
let _ftDraft=null;
function ftCapture(){ /* pull the open editor's fields back into the draft */
  if(!_ftDraft||!$("#ft_name"))return;
  _ftDraft.name=$("#ft_name").value;
  _ftDraft.uses=$("#ft_uses").value;
  _ftDraft.recharge=$("#ft_recharge").value;
  _ftDraft.kind=$("#ft_kind").value;
  _ftDraft.slotCast=$("#ft_slot").checked;
  _ftDraft.effects=fxCollect();
  _ftDraft.grants.invocations=Math.max(0,Math.min(10,Math.floor(+$("#ft_inv").value||0)));
  _ftDraft.desc=$("#ft_desc").value;}
const ftBack=()=>`<button class="iconbtn" title="Back to the feature" onclick="editFeature(_ftDraft.i,true)">↩</button>`;
/* ---- sub-menu: granted spells ---- */
let _ftSpellQ="";
function ftPickSpell(){ftCapture();_ftSpellQ="";
  const lib=spellLib(cur());
  openModal(`<h2>Add a granted spell ${ftBack()}</h2>
   <p class="dim">Pick from the SRD library, or write a spell that isn't in it. Granted spells are added to the Spells tab as always prepared.</p>
   ${lib?`<div class="searchwrap"><input id="ftsq" placeholder="🔍 Search ${lib.length} spells…" oninput="_ftSpellQ=this.value;debounced(renderFtSpellPick)"></div>`
        :'<div class="empty" style="padding:10px">The SRD library isn\'t downloaded, so there is nothing to search. You can still write the spell out below.</div>'}
   <div id="ftSpellList"></div>
   <hr>
   <button class="btn ghost" style="width:100%" onclick="ftCustomSpell(-1)">✎ Write a custom spell</button>
   <div class="spacer"></div>
   <button class="btn" style="width:100%" onclick="editFeature(_ftDraft.i,true)">Done</button>`);
  renderFtSpellPick();}
function renderFtSpellPick(){
  const el=$("#ftSpellList");if(!el)return;
  const lib=spellLib(cur())||[];
  const q=_ftSpellQ.toLowerCase();
  const have=new Set((_ftDraft.grants.spells||[]).map(x=>gsName(x).toLowerCase()));
  const list=lib.filter(x=>!q||x.name.toLowerCase().includes(q))
    .sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name)).slice(0,120);
  el.innerHTML=list.length?list.map(x=>{const on=have.has(x.name.toLowerCase());
    return `<div class="skrow"><div class="nm" style="font-size:14px">${esc(x.name)} ${bookTagHtml(spellBook(cur(),x))}
      <span class="dim">${x.level===0?"cantrip":"level "+x.level}${x.conc?" · concentration":""}</span></div>
      <button class="btn ${on?"ghost":""} small" style="flex:none" ${on?"disabled":""} onclick="ftAddSpell('${jstr(x.name)}')">${on?"✓ added":"Add"}</button></div>`;}).join("")
   :(q?'<div class="empty" style="padding:10px">No match — use “Write a custom spell” below.</div>':"");}
function ftAddSpell(name){
  _ftDraft.grants.spells=_ftDraft.grants.spells||[];
  if(!_ftDraft.grants.spells.some(x=>gsName(x).toLowerCase()===name.toLowerCase()))
    _ftDraft.grants.spells.push(name);
  renderFtSpellPick();toast("✨ "+esc(name)+" added to this feature");}
function ftRemoveSpell(j){ftCapture();_ftDraft.grants.spells.splice(j,1);editFeature(_ftDraft.i,true);}
function ftCustomSpell(j){ftCapture();
  const s=j>=0&&gsCustom(_ftDraft.grants.spells[j])?_ftDraft.grants.spells[j]
    :{name:j>=0?gsName(_ftDraft.grants.spells[j]):"",level:1,school:"",time:"1 action",range:"",
      components:"V, S",duration:"",conc:false,ritual:false,desc:"",higher:""};
  openModal(`<h2>${j>=0?"Edit":"Custom"} spell ${ftBack()}</h2>
   <p class="dim">Written into the feature itself, so it travels with it — no SRD library needed.</p>
   <label>Name</label><input id="fcs_name" value="${esc(s.name)}"><div class="spacer"></div>
   <div class="grid3">
    <div><label>Level</label><select id="fcs_lv">${[0,1,2,3,4,5,6,7,8,9].map(l=>`<option value="${l}" ${s.level===l?"selected":""}>${l===0?"Cantrip":l}</option>`).join("")}</select></div>
    <div><label>School</label><input id="fcs_school" value="${esc(s.school||"")}"></div>
    <div><label>Casting time</label><input id="fcs_time" value="${esc(s.time||"")}"></div></div>
   <div class="spacer"></div>
   <div class="grid3">
    <div><label>Range</label><input id="fcs_range" value="${esc(s.range||"")}"></div>
    <div><label>Components</label><input id="fcs_comp" value="${esc(s.components||"")}"></div>
    <div><label>Duration</label><input id="fcs_dur" value="${esc(s.duration||"")}"></div></div>
   <div class="spacer"></div>
   <div class="row">
    <label style="display:flex;align-items:center;gap:6px;text-transform:none"><input type="checkbox" id="fcs_conc" ${s.conc?"checked":""}> Concentration</label>
    <label style="display:flex;align-items:center;gap:6px;text-transform:none"><input type="checkbox" id="fcs_rit" ${s.ritual?"checked":""}> Ritual</label></div>
   <div class="spacer"></div><label>Description</label><textarea id="fcs_desc">${esc(s.desc||"")}</textarea>
   <div class="spacer"></div><label>At higher levels</label><input id="fcs_higher" value="${esc(s.higher||"")}">
   <div class="spacer"></div>
   <button class="btn" style="width:100%" onclick="ftCustomSpellSave(${j})">Save spell</button>`);}
function ftCustomSpellSave(j){
  const s={name:$("#fcs_name").value.trim()||"Custom spell",level:+$("#fcs_lv").value,
    school:$("#fcs_school").value.trim(),time:$("#fcs_time").value.trim(),range:$("#fcs_range").value.trim(),
    components:$("#fcs_comp").value.trim(),duration:$("#fcs_dur").value.trim(),
    conc:$("#fcs_conc").checked,ritual:$("#fcs_rit").checked,
    desc:$("#fcs_desc").value,higher:$("#fcs_higher").value.trim()};
  _ftDraft.grants.spells=_ftDraft.grants.spells||[];
  if(j>=0)_ftDraft.grants.spells[j]=s;else _ftDraft.grants.spells.push(s);
  editFeature(_ftDraft.i,true);toast("✨ "+esc(s.name)+" saved");}
/* ---- sub-menu: granted creatures ---- */
function ftEditSummon(j){ftCapture();
  const g=j>=0?_ftDraft.grants.summons[j]:{name:"",kind:"summon",ac:12,hpMax:10,speed:30,init:0,conc:false,notes:"",attacks:[]};
  openModal(`<h2>${j>=0?"Edit":"Add"} creature ${ftBack()}</h2>
   <p class="dim">A statblock this feature can put on the 🐾 Allies tab, with its own HP, AC and attack rolls.</p>
   <label>Name</label><input id="fsm_name" value="${esc(g.name||"")}" placeholder="Wolf / Fey Spirit / Brown Bear form"><div class="spacer"></div>
   <label>Type</label><select id="fsm_kind">${COMP_ORDER.map(k=>`<option value="${k}" ${(g.kind||"summon")===k?"selected":""}>${COMP_KINDS[k].ic} ${COMP_KINDS[k].one} — ${COMP_KINDS[k].hint}</option>`).join("")}</select>
   <div class="spacer"></div>
   <div class="grid3">
    <div><label>AC</label><input id="fsm_ac" type="number" value="${+g.ac||10}"></div>
    <div><label>Max HP</label><input id="fsm_hp" type="number" value="${+g.hpMax||1}"></div>
    <div><label>Speed</label><input id="fsm_speed" type="number" value="${+g.speed||30}"></div></div>
   <div class="spacer"></div>
   <div class="grid2">
    <div><label>Initiative modifier</label><input id="fsm_init" type="number" value="${+g.init||0}"></div>
    <div style="display:flex;align-items:flex-end;padding-bottom:4px"><label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin:0">
      <input type="checkbox" id="fsm_conc" ${g.conc?"checked":""}> Needs concentration</label></div></div>
   <div class="spacer"></div><label>Notes (senses, traits…)</label><input id="fsm_notes" value="${esc(g.notes||"")}">
   <div class="spacer"></div><label>Attacks — name / to-hit / damage</label>
   <div id="compAtks">${(g.attacks&&g.attacks.length?g.attacks:[{}]).map(compAtkRow).join("")}</div>
   <button class="btn ghost small" type="button" onclick="$('#compAtks').insertAdjacentHTML('beforeend',compAtkRow())">＋ Attack</button>
   <div class="spacer"></div>
   <button class="btn" style="width:100%" onclick="ftSummonSave(${j})">Save creature</button>`);}
function ftSummonSave(j){
  const attacks=$$("#compAtks .compatk").map(r=>({name:r.querySelector(".caN").value.trim(),
    hit:+r.querySelector(".caH").value||0,dmg:r.querySelector(".caD").value.trim()})).filter(a=>a.name);
  const g={name:$("#fsm_name").value.trim()||"Creature",kind:$("#fsm_kind").value,
    ac:+$("#fsm_ac").value||10,hpMax:Math.max(1,+$("#fsm_hp").value||1),
    speed:+$("#fsm_speed").value||30,init:+$("#fsm_init").value||0,
    conc:$("#fsm_conc").checked,notes:$("#fsm_notes").value.trim(),attacks};
  _ftDraft.grants.summons=_ftDraft.grants.summons||[];
  if(j>=0)_ftDraft.grants.summons[j]=g;else _ftDraft.grants.summons.push(g);
  editFeature(_ftDraft.i,true);toast("🐾 "+esc(g.name)+" saved");}
function ftRemoveSummon(j){ftCapture();_ftDraft.grants.summons.splice(j,1);editFeature(_ftDraft.i,true);}
function grantSpells(i){const c=cur();const f=c.features[i];if(!f)return;
  const {added,stub}=grantSpellsTo(c,f);
  touch();renderTab();
  toast((added+stub)?`✨ ${added+stub} spell${added+stub>1?"s":""} added as always prepared${stub?` — ${stub} need${stub>1?"":"s"} details filled in`:""}`
    :"Those spells are already on your sheet");}
/* the spells a feature grants go on the sheet as always prepared (quietly: callers save and tell) */
function grantSpellsTo(c,f){
  const names=((f.grants||{}).spells)||[];
  const lib=spellLib(c)||officialSpells(c.edition); /* official non-SRD spells come with their level and book */
  let added=0,stub=0;
  names.forEach(entry=>{
    const nm=gsName(entry);if(!nm)return;
    if(c.spellcasting.spells.some(x=>String(x.name).toLowerCase()===nm.toLowerCase()))return;
    const base=gsCustom(entry)?entry:lib.find(x=>String(x.name).toLowerCase()===nm.toLowerCase());
    if(base){c.spellcasting.spells.push({id:uid(),name:base.name,level:+base.level||0,school:base.school||"",
      time:base.time||"",range:base.range||"",components:base.components||"",duration:base.duration||"",
      conc:!!base.conc,ritual:!!base.ritual,desc:base.desc||"",higher:base.higher||"",
      prepared:true,always:true,fromFeature:f.name,fromFeat:featKey(f),source:gsCustom(entry)||base.ph?"custom":"srd",...(base.ph&&!gsCustom(entry)?{ph:true,book:base.book}:{})});added++;}
    else{c.spellcasting.spells.push({id:uid(),name:nm,level:1,school:"",time:"",range:"",components:"",duration:"",
      conc:false,ritual:false,prepared:true,always:true,fromFeature:f.name,fromFeat:featKey(f),source:"custom",
      desc:"Granted by "+f.name+". This spell isn't in the downloaded SRD library — tap ⋮ → Edit to fill in level and text."});stub++;}});
  return {added,stub};}
function summonFromFeature(i,j){const c=cur();const f=c.features[i];if(!f)return;
  const tpl=((f.grants||{}).summons||[])[j];if(!tpl)return;
  if(tpl.conc&&concentrationBlocked(tpl.name))return; /* declined: nothing is summoned */
  const mx=Math.max(1,+tpl.hpMax||1);
  const p={id:uid(),name:tpl.name,kind:COMP_KINDS[tpl.kind]?tpl.kind:"summon",
    ac:+tpl.ac||10,hpMax:mx,hpCur:mx,speed:+tpl.speed||30,init:+tpl.init||0,
    conc:!!tpl.conc,active:true,src:f.name,srcFeat:featKey(f),notes:tpl.notes||"",
    attacks:(tpl.attacks||[]).map(a=>({...a}))};
  c.companions.push(p);
  if(p.conc)setConcentration(p.name);
  touch();renderTab();
  toast(COMP_KINDS[p.kind].ic+" "+esc(p.name)+" summoned — see 🐾 Allies"+(p.conc?" · 🧠 concentrating":""));}
function toggleFav(i){const c=cur();const f=c.features[i];if(!f)return;
  f.fav=!f.fav;if(f.fav)f.hidden=false;touch();renderTab();
  toast(f.fav?"⭐ "+esc(f.name)+" pinned to the top":"☆ "+esc(f.name)+" unpinned");}
/* Hiding is about clutter, not about switching a feature off: a hidden feature keeps
   granting its bonuses, uses and resistances — it just stops taking up the list. */
function toggleHidden(i){const c=cur();const f=c.features[i];if(!f)return;
  f.hidden=!f.hidden;if(f.hidden)f.fav=false;touch();renderTab();
  toast(f.hidden?"🙈 "+esc(f.name)+" hidden — its bonuses still apply"
                :"👁 "+esc(f.name)+" back in the list");}
/* granted spells and summons point at their feature by id; entries from before v40 without one match by name */
function grantedBy(id,name,f){return id?id===f.id:!!name&&name===f.name;}
function deleteFeature(i){const c=cur();const f=c.features[i];if(!f)return;
  const sp=c.spellcasting.spells.filter(x=>grantedBy(x.fromFeat,x.fromFeature,f));
  const co=(c.companions||[]).filter(x=>grantedBy(x.srcFeat,x.src,f));
  let lk=0;(c.attacks||[]).concat(c.heals||[]).forEach(x=>{if(f.id&&x.featId===f.id){delete x.featId;lk++;}});
  if(lk)toast("🗑️ "+esc(f.name)+" removed — its attack / healing stays on Main (no longer linked)",4000);
  c.features.splice(i,1);
  if(sp.length&&confirm(`Also remove the ${sp.length} spell(s) this feature granted?`))
    c.spellcasting.spells=c.spellcasting.spells.filter(x=>!sp.includes(x));
  if(co.length&&confirm(`Also remove the ${co.length} creature(s) it summoned?`))
    c.companions=c.companions.filter(x=>!co.includes(x));
  touch();closeModal();renderTab();}
function useFeature(i){const c=cur();const f=c.features[i];const mx=maxUses(c,f);
  if(isFeat(f,/^healing light$/i)&&mx>0){healingLightModal(i);return;}
  if(isFeat(f,/^searing vengeance$/i)&&mx>0){searingVengeance(i);return;}
  const isRage=f===rageFeature(c);
  if(isRage&&buffOn(c,"Rage")){toast("Already raging — turn 😡 Rage off in Active effects (Main) to end it");return;}
  if(f.usesLeft===undefined)f.usesLeft=mx;
  if(f.usesLeft<=0){toast("No uses left — "+(f.recharge==="short"?"short or long":"long")+" rest to recover");return;}
  f.usesLeft--;
  if(isRage){toggleBuff("Rage",{spent:true});return;} /* the use is spent: also start the rage (and its Wild Surge) */
  const cr=/^magical cunning$/i.test(String(f.name||"").trim())?celestialResilience(c):0; /* 2024: Magical Cunning also triggers it */
  touch();renderTab();openFeatureUse(c,f);toast(esc(f.name)+": "+f.usesLeft+"/"+mx+" left"+(cr?" · ☀️ "+cr+" temp HP (Celestial Resilience)":""));}
/* ---- The Celestial / Celestial Patron (warlock) ---- */
function isFeat(f,re){return !!f&&re.test(String(f.name||"").trim());}
function classLv(c,name){return ((c.classes||[]).find(k=>k.name===name)||{}).level||0;}
function celestialFeat(c,re){return (c.features||[]).find(f=>f.cls==="Warlock"&&isFeat(f,re))||null;}
/* Healing Light: one Use spends 1..cap dice, where cap = Cha modifier (min 1) and never more than the pool has left */
function healingLightCap(c,f){const mx=maxUses(c,f);const left=f.usesLeft??mx;
  return Math.max(0,Math.min(left,Math.max(1,amod(c,"cha"))));}
function healingLightModal(i){const c=cur();const f=c.features[i];const mx=maxUses(c,f);const left=f.usesLeft??mx;
  if(left<=0){toast("No Healing Light dice left — long rest to refill the pool");return;}
  const cap=healingLightCap(c,f);
  openModal(`<h2>☀️ Healing Light ${XBTN}</h2>
   <p>Pool: <b>${left}/${mx}</b> d6 left. Spend up to <b>${cap}</b> at once (Charisma modifier, minimum 1).</p>
   <p class="dim">Bonus action: heal one creature you can see within 60 ft. How many dice?</p>
   <div class="row" style="flex-wrap:wrap">${Array.from({length:cap},(_,k)=>`<button class="btn" onclick="closeModal();healingLightRoll(${i},${k+1})">${k+1}d6</button>`).join("")}</div>`);}
function healingLightRoll(i,n){const c=cur();const f=c.features[i];if(!f)return 0;
  n=Math.floor(+n);const cap=healingLightCap(c,f);
  if(!(n>=1&&n<=cap)){toast("You can spend 1–"+cap+" dice right now");return 0;}
  const mx=maxUses(c,f);f.usesLeft=(f.usesLeft??mx)-n;
  const r=rollExpr(n+"d6")||{total:0,detail:"?"};
  logRoll("Healing Light ("+n+"d6)",r.total,r.detail);
  touch();renderTab();
  toast(`<div><b>☀️ Healing Light</b></div>${bigHtml(r.total)}
    <div class="dim">${esc(r.detail)} · ${f.usesLeft}/${mx} dice left</div>
    <div class="dice-adv"><button class="pill on" onclick="applyHealing(${r.total});toast('💚 You regain ${r.total} HP')">💚 Heal me</button>
      <button class="pill" onclick="toast('Healing given to someone else')">Someone else</button></div>`,9000);
  return r.total;}
/* Celestial Resilience: temp HP = warlock level + Cha mod. Temp HP don't stack — keep the higher. Returns what you now get (0 = nothing changed). */
function celestialResilience(c){if(!celestialFeat(c,/^celestial resilience$/i))return 0;
  const v=classLv(c,"Warlock")+amod(c,"cha");
  if(v<=0||v<=(+c.hp.temp||0))return 0;
  c.hp.temp=v;return v;}
/* Searing Vengeance: instead of a death save (2014: your own; 2024: yours or an ally's within 60 ft) */
function searingVengeanceReady(c){const f=celestialFeat(c,/^searing vengeance$/i);
  return f&&maxUses(c,f)>0&&(f.usesLeft??maxUses(c,f))>0?f:null;}
function searingVengeance(i){const c=cur();const f=c.features[i];const mx=maxUses(c,f);
  if((f.usesLeft??mx)<=0){toast("Searing Vengeance is spent — long rest to recover it");return;}
  const self=c.hp.current<=0;
  if(!self&&c.edition!=="2024"){toast("Searing Vengeance works only when you are making a death save (at 0 HP)");return;}
  f.usesLeft=(f.usesLeft??mx)-1;
  let healTxt;
  if(self){const heal=Math.floor(maxHP(c)/2);applyHealing(heal);c.deathSaves={s:0,f:0};
    c.conditions=(c.conditions||[]).filter(x=>x!=="Unconscious"&&x!=="Prone");
    healTxt=`You regain <b>${heal}</b> HP (half your max) and stand up — tap Prone on Main if you stay down.`;}
  else healTxt="Your ally regains hit points equal to half <i>their</i> hit point maximum and can end Prone.";
  const r=rollExpr("2d8")||{total:0,detail:"?"};const cha=amod(c,"cha");const dmg=Math.max(0,r.total+cha);
  logRoll("Searing Vengeance (radiant)",dmg,r.detail+" "+fmt(cha));
  touch();renderTab();
  toast(`<div><b>☀️ Searing Vengeance</b></div><div>${healTxt}</div>${bigHtml(dmg)}
    <div class="dim">2d8 ${esc(r.detail)} ${fmt(cha)} Cha — radiant damage to each creature of your choice within 30 ft; they are blinded until the end of this turn.</div>`,10000);}
function undoFeature(i){const c=cur();const f=c.features[i];const mx=maxUses(c,f);
  if((f.usesLeft??mx)>=mx){toast("Already at full uses");return;}
  f.usesLeft=Math.min(mx,(f.usesLeft??mx)+1);
  /* undoing an accidental rage also ends it */
  const endRage=f===rageFeature(c)&&buffOn(c,"Rage");
  if(endRage){c.activeBuffs=c.activeBuffs.filter(x=>x!=="Rage");c.wildSurge=null;}
  touch();renderTab();toast("↩ "+esc(f.name)+": "+f.usesLeft+"/"+mx+(endRage?" — rage ended":""));}
function editFeature(i,keepDraft){const c=cur();
  if(!keepDraft||!_ftDraft||_ftDraft.i!==i){
    const src=i>=0?c.features[i]:{name:"",desc:"",uses:0,recharge:"long",effects:[],kind:"",slotCast:false};
    _ftDraft={i,name:src.name,uses:src.uses||0,recharge:src.recharge||"long",kind:src.kind||"",
      slotCast:!!src.slotCast,effects:JSON.parse(JSON.stringify(src.effects||[])),desc:src.desc||"",
      grants:{spells:[...(((src.grants||{}).spells)||[])],
              summons:JSON.parse(JSON.stringify(((src.grants||{}).summons)||[])),
              invocations:+((src.grants||{}).invocations)||0}};}
  const f=_ftDraft;
  const mx=maxUses(c,f);
  openModal(`<h2>${i>=0?"Edit":"New"} feature ${XBTN}</h2>
   <label>Name</label><input id="ft_name" value="${esc(f.name)}"><div class="spacer"></div>
   <div class="grid2">
    <div><label>Max uses (0 = at will)</label><input id="ft_uses" value="${esc(f.uses||0)}">
      <div class="dim" style="margin-top:3px">Number or formula: <b>prof</b>, <b>level</b>, <b>str…cha</b> — e.g. "prof", "1+cha", "level/2"${typeof f.uses==="string"?` · now = ${mx}`:""}</div></div>
    <div><label>Recharges on</label><select id="ft_recharge">
      <option value="long" ${f.recharge!=="short"&&f.recharge!=="short1"?"selected":""}>☀️ Long rest</option>
      <option value="short" ${f.recharge==="short"?"selected":""}>🌙 Short or long rest</option>
      <option value="short1" ${f.recharge==="short1"?"selected":""}>🌙 Regain 1 per short rest</option></select></div>
   </div><div class="spacer"></div>
   <div class="grid2">
    <div><label>Type</label><select id="ft_kind">
      <option value="" ${!f.kind?"selected":""}>Auto-detect</option>
      <option value="passive" ${f.kind==="passive"?"selected":""}>🧬 Passive</option>
      <option value="action" ${f.kind==="action"?"selected":""}>⚡ Action</option>
      <option value="bonus" ${f.kind==="bonus"?"selected":""}>⚡ Bonus action</option>
      <option value="reaction" ${f.kind==="reaction"?"selected":""}>⚡ Reaction</option>
      <option value="active" ${f.kind==="active"?"selected":""}>⚡ Other active</option></select></div>
    <div style="display:flex;align-items:flex-end;padding-bottom:4px"><label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin:0">
      <input type="checkbox" id="ft_slot" ${f.slotCast?"checked":""}> Consumes a spell slot (shows in Spells tab)</label></div>
   </div><div class="spacer"></div>
   ${fxEditor(f.effects)}
   <hr><h3>Grants</h3>
   <p class="dim">What this feature hands you. Spells go to the Spells tab as <b>always prepared</b>; creatures appear on the 🐾 Allies tab with their own HP and attack rolls.</p>
   <label>Spells (${(f.grants.spells||[]).length})</label>
   ${(f.grants.spells||[]).length?(f.grants.spells||[]).map((sp,j)=>`<div class="row" style="margin-bottom:6px;align-items:center">
     <span style="flex:1">✨ ${esc(gsName(sp))}${gsCustom(sp)?` <span class="tag" style="color:var(--gold);border-color:var(--gold)">custom · ${sp.level===0?"cantrip":"lv "+sp.level}</span>`:""}</span>
     ${gsCustom(sp)?`<button class="iconbtn" style="flex:none" title="Edit this custom spell" onclick="ftCustomSpell(${j})">✏️</button>`:""}
     <button class="iconbtn" style="flex:none" onclick="ftRemoveSpell(${j})">✕</button></div>`).join("")
    :'<div class="dim" style="margin-bottom:6px">None yet.</div>'}
   <button class="btn ghost small" type="button" onclick="ftPickSpell()">＋ Add spell</button>
   <div class="spacer"></div>
   <label>Creatures (${(f.grants.summons||[]).length})</label>
   ${(f.grants.summons||[]).length?(f.grants.summons||[]).map((g,j)=>`<div class="row" style="margin-bottom:6px;align-items:center">
     <span style="flex:1">${COMP_KINDS[g.kind]?COMP_KINDS[g.kind].ic:"🐾"} ${esc(g.name)}
       <span class="dim">AC ${+g.ac||10} · ${+g.hpMax||1} HP${g.conc?" · 🧠":""}${(g.attacks||[]).length?" · "+g.attacks.length+" attack"+(g.attacks.length>1?"s":""):""}</span></span>
     <button class="iconbtn" style="flex:none" onclick="ftEditSummon(${j})">✏️</button>
     <button class="iconbtn" style="flex:none" onclick="ftRemoveSummon(${j})">✕</button></div>`).join("")
    :'<div class="dim" style="margin-bottom:6px">None yet.</div>'}
   <button class="btn ghost small" type="button" onclick="ftEditSummon(-1)">＋ Add creature</button>
   <div class="spacer"></div>
   <label>Eldritch Invocations it lets you know</label><input id="ft_inv" type="number" min="0" max="10" value="${+f.grants.invocations||0}" style="max-width:90px">
   <div class="dim" style="margin-top:3px">Added to the Warlock table's count (e.g. 1 for Eldritch Adept).</div>
   <div class="spacer"></div>
   <label>Description</label><textarea id="ft_desc">${esc(f.desc)}</textarea><div class="spacer"></div>
   <div class="row">
   ${i>=0?`<button class="btn danger" onclick="deleteFeature(${i})">Delete</button>`:""}
   <button class="btn" onclick="saveFeature(${i})">Save</button></div>`);}
function saveFeature(i){const c=cur();
  const raw=$("#ft_uses").value.trim();
  const f={name:$("#ft_name").value.trim()||"Feature",
    uses:raw===""||raw==="0"?0:(/^\d+$/.test(raw)?+raw:raw),
    recharge:$("#ft_recharge").value,desc:$("#ft_desc").value,
    kind:$("#ft_kind").value||undefined,slotCast:$("#ft_slot").checked||undefined,
    effects:fxCollect(),
    grants:undefined};
  const inv=Math.max(0,Math.min(10,Math.floor(+$("#ft_inv").value||0)));
  if(_ftDraft&&_ftDraft.grants&&((_ftDraft.grants.spells||[]).length||(_ftDraft.grants.summons||[]).length||inv)){
    f.grants={spells:[..._ftDraft.grants.spells],summons:JSON.parse(JSON.stringify(_ftDraft.grants.summons))};
    if(inv)f.grants.invocations=inv;}
  f.id=i>=0&&c.features[i].id?c.features[i].id:uid(); /* linked attacks / healing follow the id */
  if(i>=0){const old=c.features[i]; /* keep class-feature identity so resync doesn't duplicate */
    if(old.fid){f.fid=old.fid;f.cls=old.cls;f.minLv=old.minLv;f.source=old.source;}
    if(old.fav)f.fav=true; /* a pin survives editing */
    if(old.hidden)f.hidden=true;
    if(old.source)f.source=old.source; /* feat, race, background, invocation… (race/background used to be lost here) */
    if(old.invRef)f.invRef=old.invRef;
    f.fxEdited=true;
    if(old.ph&&!isPhText(f.desc))f.ph=undefined;else if(old.ph)f.ph=true;}
  const mx=maxUses(c,f);
  if(mx)f.usesLeft=i>=0?Math.min(c.features[i].usesLeft??mx,mx):mx;
  if(i>=0){const old=c.features[i];if(old.name!==f.name){ /* the "granted by" labels follow a rename */
    c.spellcasting.spells.forEach(x=>{if(grantedBy(x.fromFeat,x.fromFeature,old)){x.fromFeature=f.name;x.fromFeat=f.id;}});
    (c.companions||[]).forEach(x=>{if(grantedBy(x.srcFeat,x.src,old)){x.src=f.name;x.srcFeat=f.id;}});}}
  i>=0?c.features[i]=f:c.features.push(f);
  _ftDraft=null;
  touch();closeModal();renderTab();}
/* ---- modal queue (level-up flow) ---- */
const _mq=[];
function qPush(fn){_mq.push(fn);}
function qNext(){const fn=_mq.shift();if(fn)fn();else{closeModal();renderTab();}}
/* ---- feats ---- */
let _featBook="mine",_featOther=false,_featCat="";
const FEAT_CATS={O:"Origin",G:"General",FS:"Fighting Style",EB:"Epic Boon",D:"Dragonmark",DG:"Dragonmark (greater)"};
function featPicker(cat){const c=cur();_featBook="mine";_featOther=false;_featCat=c.edition==="2024"&&FEAT_CATS[cat]?cat:"";
  const feats=allFeats().filter(f=>f.ed==="any"||f.ed===c.edition);
  openModal(`<h2>Pick a feat ${lvX()}</h2>
   <div class="searchwrap"><input id="featQ" placeholder="🔍 Search feats…" oninput="renderFeatList(this.value)">
   <div class="row" style="margin-top:6px;align-items:center">${bookSelectHtml(feats.map(f=>featBook(f,c.edition)),"mine","_featBook=this.value;renderFeatList($('#featQ').value)")}
    <label style="display:flex;align-items:center;gap:6px;text-transform:none;font-size:13px;flex:none;margin:0"><input type="checkbox" onchange="_featOther=this.checked;renderFeatList($('#featQ').value)"> Other edition</label></div>
   ${c.edition==="2024"?`<select style="margin-top:6px" onchange="_featCat=this.value;renderFeatList($('#featQ').value)"><option value="">All kinds of feat</option>${Object.entries(FEAT_CATS).map(([k,v])=>`<option value="${k}" ${k===_featCat?"selected":""}>${v} feats</option>`).join("")}</select>`:""}</div>
   <div id="featList"></div>
   <p class="dim">Ability increases, skills, spells and numeric bonuses (initiative, HP, speed…) are applied automatically. Prerequisites are shown, not checked. Feats not listed here can be added as a normal feature.</p>
   ${lvAsiCtx()?`<button class="btn ghost small" onclick="lvAsiBack()">← Back to the ability scores</button>`:""}`);
  renderFeatList("");}
function renderFeatList(q){const c=cur();q=(q||"").toLowerCase();if(!$("#featList"))return;
  const ed=c.edition;
  const list=allFeats().filter(f=>(_featOther||f.ed==="any"||f.ed===ed)&&(!_featCat||f.cat===_featCat)&&bookPass(featBook(f,ed),_featBook)&&(!q||f.name.toLowerCase().includes(q)));
  $("#featList").innerHTML=list.map(f=>{
    const has=!f.rep&&c.features.some(x=>x.source==="feat"&&(x.featRef?x.featRef===originId(f):x.name===f.name));
    const info=[f.pre?"Prerequisite: "+f.pre+".":"",f.m||""].filter(Boolean).join(" ");
    return `<div class="li"><div class="li-head" onclick="this.parentElement.classList.toggle('open')">
     <div class="li-title">${esc(f.name)} ${bookTagHtml(featBook(f,ed))}${f.ed!=="any"&&f.ed!==ed?` <span class="tag">${f.ed}</span>`:""}${f.cat&&FEAT_CATS[f.cat]?` <span class="tag">${FEAT_CATS[f.cat]}</span>`:""}${f.old?' <span class="tag" title="A later book of the same edition reprints it">reprinted</span>':""}${f.custom?' <span class="tag" style="color:var(--gold);border-color:var(--gold)">custom</span>':""}${refLinkHtml(originRefUrl("feat",f))}
       ${f.pre?`<div class="dim" style="font-size:12px;font-weight:400">Needs ${esc(f.pre)}</div>`:""}</div>
     <button class="btn small ${has?"ghost":""}" onclick="event.stopPropagation();${has?"toast('Already taken')":`takeFeat('${jstr(originId(f))}')`}">${has?"✓":"Add"}</button></div>
     <div class="li-body">${f.desc?`<p>${esc(f.desc)}</p>`:`<p class="dim">${esc(info||"Not in the free SRD: read it with 📖.")}</p>`}</div></div>`;}).join("")||'<div class="empty">No matches</div>';
  $("#featList").insertAdjacentHTML("beforeend",'<button class="btn ghost small" style="margin-top:6px" onclick="featEditor(-1)">＋ Create custom feat</button>');}
function takeFeat(ref,ed){const c=cur();
  const f=featByRef(ref)||featByName(ref,ed||c.edition);if(!f)return; /* (a name still works for older callers) */
  if(f.choose)featChoices(f);else applyFeat(f,{});}
function featChoices(f){const c=cur();const ref=jstr(originId(f));
  if(f.choose.abl||f.choose.resilient){
    const opts=f.choose.abl||ABILITIES;
    openModal(`<h2>${esc(f.name)} — choose ability ${lvX()}</h2>
     <p class="dim">${f.choose.resilient?"+1 to the score and proficiency in its saving throws.":"+1 to the chosen ability score."}${f.max?" It can go up to "+f.max+".":""}</p>
     <div class="cond-grid">${opts.map(a=>`<button class="pill" onclick="featAblChosen('${ref}','${a}')">${ABL_NAMES[a]}</button>`).join("")}</div>`);}
  else if(f.choose.skills)featSkillsModal(f,{});}
/* after the ability, a feat may still want its skills */
function featAblChosen(ref,a){const f=featByRef(ref);if(!f)return;if(f.choose.skills)featSkillsModal(f,{abl:a});else applyFeat(f,{abl:a});}
function featSkillsModal(f,ch){const from=f.choose.from||[];const n=f.choose.skills;
  openModal(`<h2>${esc(f.name)} — pick ${n} skill${n>1?"s":""} ${lvX()}</h2>
   <div id="featSk">${SKILLS.filter(([k])=>!from.length||from.includes(k)).map(([k,nm])=>`<label style="display:flex;align-items:center;gap:10px;padding:7px 4px;text-transform:none;font-size:15px;color:var(--txt);border-bottom:1px solid var(--line)">
     <input type="checkbox" value="${k}" ${cur().skills[k]>=1?"disabled":""}> ${nm}${cur().skills[k]>=1?' <span class="dim">(already proficient)</span>':""}</label>`).join("")}</div>
   <div class="spacer"></div><button class="btn" style="width:100%" onclick="applyFeat(featByRef('${jstr(originId(f))}'),{${ch.abl?`abl:'${ch.abl}',`:""}skills:$$('#featSk input').filter(b=>b.checked).map(b=>b.value).slice(0,${+n||1})})">Done</button>`);}
function applyFeat(f,ch){const c=cur();if(!f)return;
  const effects=(f.fx||autoEffects(f.name,f.desc||"")).map(e=>({...e}));
  let extra="";
  if(ch.abl){effects.push({t:"abl."+ch.abl,v:1});extra=" (+1 "+ch.abl.toUpperCase()+")";
    if(f.max>20)effects.push({t:"ablmax."+ch.abl,v:f.max-20}); /* epic boons: the score may go past 20 */
    if(f.choose&&f.choose.resilient){c.saveProf[ch.abl]=true;extra+=" + save proficiency";}}
  (f.skills||[]).forEach(k=>c.skills[k]=Math.max(c.skills[k]||0,1));
  if(ch.skills&&ch.skills.length){ch.skills.forEach(k=>c.skills[k]=Math.max(c.skills[k]||0,1));
    extra+=" ("+ch.skills.length+" skills)";}
  if(ch.note)extra+=" ("+String(ch.note).slice(0,80)+")";
  const nf={id:uid(),name:f.name,source:"feat",featRef:originId(f),
    desc:[f.desc||[f.pre?"Prerequisite: "+f.pre+".":"",f.m||""].filter(Boolean).join(" "),extra?"Chosen:"+extra:"",f.desc||f.custom?"":ORIGIN_PH].filter(Boolean).join("\n\n"),
    uses:f.uses||0,recharge:f.recharge||"long",effects,kind:f.uses?"active":"passive"};
  if(!f.desc&&!f.custom)nf.ph=true;
  if(+f.inv>0)nf.grants={invocations:+f.inv}; /* Eldritch Adept: one more invocation to know */
  if((f.spells||[]).length)nf.grants={...(nf.grants||{}),spells:[...f.spells]};
  c.features.push(nf);if((f.spells||[]).length)grantSpellsTo(c,nf);
  touch();toast("🏅 "+esc(f.name)+" added"+esc(extra));
  if(_featThen){const fn=_featThen;_featThen=null;fn();return;} /* picked from inside another choice (an invocation) */
  if(+f.inv>0){invocationPickModal(invWlNow());return;}       /* choose it now; Done finishes this level-up choice */
  lvDone();}
/* a feat picked from inside another choice returns there instead of finishing the level-up step */
let _featThen=null;
/* ---- ASI prompt (level-up) ---- */
/* the ASI being decided (walkthrough step or pending choice), as {cls,lv}, or null */
function lvAsiCtx(){if(!_lvCtx)return null;
  if(_lvCtx.step)return _lvCtx.step.kind==="asi"?_lvCtx.step:null;
  const c=cur(),p=c&&(c.pending||[]).find(x=>x.id===_lvCtx.pend);return p&&p.kind==="asi"?p:null;}
function lvAsiBack(){const a=lvAsiCtx();if(a)asiPrompt(a.cls,a.lv);}
function asiPrompt(cls,lv){_featThen=null;
  const st=_lvCtx&&_lvCtx.step;
  openModal(`<h2>Level ${lv} ${esc(cls)} — Ability Score Improvement ${lvX()}</h2>${st?wtHead(st):""}
   <p class="dim">Choose +2 to one score / +1 to two scores, or take a feat instead.</p>
   <div class="grid2">
    <div><label>First +1</label><select id="asi1">${ABILITIES.map(a=>`<option value="${a}">${ABL_NAMES[a]}</option>`).join("")}</select></div>
    <div><label>Second +1 (same = +2)</label><select id="asi2">${ABILITIES.map(a=>`<option value="${a}">${ABL_NAMES[a]}</option>`).join("")}</select></div></div>
   <div class="spacer"></div>
   <div class="row">
    <button class="btn" onclick="applyASI()">Apply ASI</button>
    <button class="btn gold" onclick="featPicker()">🏅 Feat instead</button>
    ${_lvCtx?"":`<button class="btn ghost" onclick="qNext()">Later</button>`}</div>${lvSkipHtml()}`);}
function applyASI(){const c=cur();
  const a1=$("#asi1").value,a2=$("#asi2").value;
  const room=a=>ablCap(c,a)-c.abilities[a];
  if(room(a1)<(a1===a2?2:1)||room(a2)<1){toast("⚠️ That would push a score past "+ablCap(c,a1===a2||room(a1)<1?a1:a2)+" — pick another ability"+(c.houseRules?"":" (or turn on 🎲 House rules in Edit character)"),6000);return;}
  c.abilities[a1]=c.abilities[a1]+1;
  c.abilities[a2]=c.abilities[a2]+1;
  touch();toast("💪 "+a1.toUpperCase()+" +1, "+a2.toUpperCase()+" +1");lvDone();}
/* ---- level-up planner (roadmap) ---- */
function plannerModal(){const c=cur();
  /* My books narrows the list; a feat already planned stays offered */
  const planned=new Set(Object.values(c.plan||{}).map(p=>p&&p.feat).filter(Boolean));
  const featNames=allFeats().filter(f=>planned.has(f.name)||(f.ed==="any"||f.ed===c.edition)&&bookOn(featBook(f,c.edition))).map(f=>f.name).filter((n,i,arr)=>arr.indexOf(n)===i);
  const rows=[];
  for(const k of c.classes){
    for(const L of (ASI_LEVELS[k.name]||ASI_DEFAULT)){
      const key=k.name+"|"+L;const p=c.plan[key]||{};
      const reached=L<=k.level;
      rows.push(`<div class="li ${reached?"":"open"}" data-plan="${esc(key)}" style="${reached?"opacity:.55":""}">
       <div class="li-head" onclick="this.parentElement.classList.toggle('open')">
        <div class="li-title">${esc(k.name)} — level ${L} ${reached?'<span class="tag">reached</span>':""}
          <div class="li-sub">${p.type==="asi"?"Planned: ASI +1 "+(p.a1||"?").toUpperCase()+" / +1 "+(p.a2||p.a1||"?").toUpperCase():p.type==="feat"?"Planned: 🏅 "+esc(p.feat||"?"):"No plan — will ask"}</div></div></div>
       <div class="li-body">
        <div class="grid3">
         <div><label>Choice</label><select class="plT" onchange="this.closest('.li-body').querySelector('.plAsi').style.display=this.value==='asi'?'':'none';this.closest('.li-body').querySelector('.plFeat').style.display=this.value==='feat'?'':'none'">
          <option value="" ${!p.type?"selected":""}>Ask me</option>
          <option value="asi" ${p.type==="asi"?"selected":""}>ASI</option>
          <option value="feat" ${p.type==="feat"?"selected":""}>Feat</option></select></div>
         <div class="plAsi" style="display:${p.type==="asi"?"":"none"}"><label>+1 / +1 (same = +2)</label>
          <div class="row"><select class="plA1">${ABILITIES.map(a=>`<option value="${a}" ${p.a1===a?"selected":""}>${a.toUpperCase()}</option>`).join("")}</select>
          <select class="plA2">${ABILITIES.map(a=>`<option value="${a}" ${p.a2===a?"selected":""}>${a.toUpperCase()}</option>`).join("")}</select></div></div>
         <div class="plFeat" style="display:${p.type==="feat"?"":"none"}"><label>Feat</label>
          <select class="plF">${featNames.map(n=>`<option ${p.feat===n?"selected":""}>${esc(n)}</option>`).join("")}</select></div>
        </div></div></div>`);}}
  openModal(`<h2>🗺️ Level-up planner ${XBTN}</h2>
   <p class="dim">Plan ASIs and feats ahead — when you level past these points, the plan is applied automatically instead of asking.</p>
   ${rows.join("")||'<div class="empty">No ASI levels for these classes</div>'}
   <div class="spacer"></div><button class="btn" style="width:100%" onclick="savePlan()">Save plan</button>`);}
function savePlan(){const c=cur();
  $$("#modalBox [data-plan]").forEach(el=>{
    const key=el.dataset.plan;
    const t=el.querySelector(".plT").value;
    if(!t)delete c.plan[key];
    else if(t==="asi")c.plan[key]={type:"asi",a1:el.querySelector(".plA1").value,a2:el.querySelector(".plA2").value};
    else c.plan[key]={type:"feat",feat:el.querySelector(".plF").value};});
  touch();closeModal();toast("🗺️ Plan saved");}

/* ================== ELDRITCH INVOCATIONS ================== */
/* How many you may know: the Warlock table (by edition) plus any feature or feat that grants some (Eldritch Adept,
   or grants.invocations set in the feature editor). Taken ones are features with source "invocation" and an invRef.
   Prerequisites are a hard block unless 🎲 House rules is on. wl = the Warlock level to judge by (the walkthrough
   passes the level being reached, so a level 5 pick isn't offered at level 3). */
function invFeatures(c){return (c.features||[]).filter(f=>f.source==="invocation");}
function invGranted(c){return (c.features||[]).reduce((n,f)=>n+(+((f.grants||{}).invocations)||0),0);}
function invKnownMax(c,wl){wl=wl===undefined?classLv(c,"Warlock"):wl;
  const t=INVOCATIONS_KNOWN[c.edition==="2024"?"2024":"2014"];
  return (wl>0?t[Math.min(20,wl)-1]:0)+invGranted(c);}
function invOpen(c,wl){return Math.max(0,invKnownMax(c,wl)-invFeatures(c).length);}
function hasPact(c,p,without){const n=("pact of the "+p).toLowerCase();
  return (c.features||[]).some(f=>f!==without&&(f.source==="pactboon"||f.source==="invocation")&&String(f.name).toLowerCase()===n);}
function hasInvocation(c,name,without){return invFeatures(c).some(f=>f!==without&&String(f.name).replace(/\s*\(.*\)$/,"").toLowerCase()===name.toLowerCase());}
const INV_SPELL_LABEL={hex:"the Hex spell or a Warlock curse feature",cantrip:"a Warlock cantrip that deals damage",cantripAtk:"a Warlock attack cantrip that deals damage"};
/* why this invocation can't be taken now ("" = it can) */
function invProblem(c,x,o){o=o||{};const wl=o.wl===undefined?classLv(c,"Warlock"):o.wl;
  const spells=(c.spellcasting.spells||[]).map(s=>String(s.name).toLowerCase());
  if(!x.rep&&hasInvocation(c,x.name,o.without))return "already known";
  if((x.lv||x.pact||x.inv||x.spell)&&!wl)return "needs Warlock levels";
  if(x.lv&&wl<x.lv)return "Warlock level "+x.lv;
  if(x.pact&&!hasPact(c,x.pact,o.without))return "Pact of the "+x.pact;
  if(x.inv&&!hasInvocation(c,x.inv,o.without))return x.inv;
  if(x.spell==="hex"){if(!spells.includes("hex")&&!(c.features||[]).some(f=>f.cls==="Warlock"&&/curse/i.test(f.name)))return INV_SPELL_LABEL.hex;}
  else if(x.spell==="cantrip"||x.spell==="cantripAtk"){if(!(c.spellcasting.spells||[]).some(s=>+s.level===0))return INV_SPELL_LABEL[x.spell];}
  else if(x.spell&&!spells.includes(x.spell.toLowerCase()))return x.spell;
  return "";}
function invPrereqText(x){return [x.lv?"Warlock "+x.lv:"",x.pact?"Pact of the "+x.pact:"",x.inv||"",x.spell?(INV_SPELL_LABEL[x.spell]||x.spell):""].filter(Boolean).join(" · ");}
let _invQ="",_invBook="mine",_invOther=false,_invSwap=null,_invWl;
/* the Warlock level to judge by: the level being reached in a walkthrough, else the sheet's */
function invWlNow(){const st=_lvCtx&&_lvCtx.step;return st&&st.at?st.at.Warlock||0:classLv(cur(),"Warlock");}
function invocationPickModal(wl){const c=cur();_invQ="";_invBook="mine";_invOther=false;_invSwap=null;_invWl=wl===undefined?invWlNow():wl;_featThen=null;
  const st=_lvCtx&&_lvCtx.step;
  openModal(`<h2>🔮 Eldritch Invocations ${lvX()}</h2>${st?wtHead(st):""}
   <div id="invHead"></div>
   <div class="searchwrap"><input placeholder="🔍 Search invocations…" oninput="_invQ=this.value;renderInvPick()">
   <div class="row" style="margin-top:6px;align-items:center">${bookSelectHtml(INVOCATIONS.map(x=>bookRef(x.book,x.srd)),"mine","_invBook=this.value;renderInvPick()")}
    <label style="display:flex;align-items:center;gap:6px;text-transform:none;font-size:13px;flex:none;margin:0"><input type="checkbox" onchange="_invOther=this.checked;renderInvPick()"> Other edition</label></div></div>
   <div id="invList"></div>
   <button class="btn" style="width:100%;margin-top:8px" onclick="lvDone()">Done</button>
   ${lvSkipHtml()}`);
  renderInvPick();}
function renderInvPick(){const c=cur();if(!$("#invList"))return;
  const wl=_invWl,open=invOpen(c,wl),known=invFeatures(c),swap=known.find(f=>f.id===_invSwap)||null;
  $("#invHead").innerHTML=`<p style="margin:0 0 6px">You know <b>${known.length}</b> of <b>${invKnownMax(c,wl)}</b>${open?` — choose <b>${open}</b> more`:""}.</p>
   <p class="dim" style="margin:0 0 6px">The rules let you replace one invocation each time you gain a Warlock level. Prerequisites are enforced${c.houseRules?" — 🎲 house rules lift them":" unless 🎲 House rules is on (✏️ Edit character)"}.</p>
   ${c.edition!=="2024"&&classLv(c,"Warlock")>=3?`<div class="skrow"><div class="nm" style="font-size:14px">Pact Boon: <b>${esc(((c.features||[]).find(f=>f.source==="pactboon")||{}).name||"none yet")}</b></div>
     <button class="btn ghost small" style="flex:none" onclick="pactBoonModal(true)">${needsPactBoon(c)?"Choose":"Change"}</button></div>`:""}
   ${swap?`<p class="warn" style="margin:0 0 6px">Replacing <b>${esc(swap.name)}</b>: pick its replacement. <a href="#" onclick="event.preventDefault();_invSwap=null;renderInvPick()">Cancel</a></p>`:""}
   ${known.length?`<div class="dim" style="font-weight:700;margin:8px 0 2px">KNOWN</div>${known.map(f=>`<div class="skrow"><div class="nm" style="font-size:14px">${esc(f.name)} ${bookTagHtml(featureBook(c,f))}</div>
     <button class="btn ghost small" style="flex:none" onclick="_invSwap='${jstr(f.id)}';renderInvPick()">Replace</button></div>`).join("")}`:""}`;
  const q=_invQ.toLowerCase(),ed=c.edition==="2024"?"2024":"2014";
  const list=INVOCATIONS.filter(x=>(_invOther||x.ed===ed)&&bookPass(bookRef(x.book,x.srd),_invBook)&&(!q||x.name.toLowerCase().includes(q)));
  const can=open>0||!!swap||c.houseRules;
  $("#invList").innerHTML=`<div class="dim" style="font-weight:700;margin:10px 0 2px">AVAILABLE</div>`+(list.map(x=>{
    const why=invProblem(c,x,{wl,without:swap}),ok=!why||(c.houseRules&&why!=="already known");
    return `<div class="skrow" style="${ok?"":"opacity:.55"}"><div class="nm" style="font-size:14px">${esc(x.name)} ${bookTagHtml(bookRef(x.book,x.srd))}${x.ed!==ed?` <span class="tag">${x.ed}</span>`:""}${refLinkHtml(invRefUrl(x))}
      ${invPrereqText(x)?`<div class="dim" style="font-size:12px">${why&&why!=="already known"?"⛔ ":""}Needs ${esc(invPrereqText(x))}${why&&ok?" (house rules)":""}</div>`:""}
      ${x.desc?`<div class="dim" style="font-size:12px">${esc(x.desc.length>160?x.desc.slice(0,157)+"…":x.desc)}</div>`:""}</div>
      ${why==="already known"?'<span class="tag" style="color:var(--green);border-color:var(--green)">✓ Known</span>'
       :`<button class="btn small" style="flex:none" ${ok&&can?"":"disabled"} onclick="learnInvocation('${jstr(invRefOf(x))}')">${swap?"Swap in":"Learn"}</button>`}</div>`;}).join("")||'<div class="empty">No invocations match.</div>');}
/* learn one (or swap one in); cantrip = the cantrip a "choose a cantrip" invocation applies to */
function learnInvocation(ref,cantrip){const c=cur();const x=invByRef(ref);if(!x)return;
  const swap=invFeatures(c).find(f=>f.id===_invSwap)||null;
  if(swap){const dep=invDependent(c,swap);if(dep){toast("⛔ "+esc(dep.name)+" needs "+esc(swap.name)+" — replace that one first");return;}}
  const why=invProblem(c,x,{wl:_invWl,without:swap});
  if(why&&!(c.houseRules&&why!=="already known")){toast("⛔ "+esc(x.name)+" needs "+esc(why));return;}
  if(!swap&&invOpen(c,_invWl)<=0&&!c.houseRules){toast("You know all the invocations you can — tap Replace on one first");return;}
  const auto=INVOCATION_FX[x.name]||{};
  if(auto.fx&&auto.cantrip&&x.spell!=="Eldritch Blast"&&!cantrip){
    const cs=(c.spellcasting.spells||[]).filter(s=>+s.level===0);
    if(cs.length>1){openModal(`<h2>${esc(x.name)} — which cantrip? ${lvX()}</h2>
      <div class="cond-grid">${cs.map(s=>`<button class="pill" onclick="learnInvocation('${jstr(ref)}','${jstr(s.name)}')">${esc(s.name)}</button>`).join("")}</div>
      <button class="btn ghost" style="width:100%;margin-top:8px" onclick="invocationPickModal(_invWl)">← Back</button>`);return;}
    cantrip=cs[0]?cs[0].name:"Eldritch Blast";}
  const target=auto.cantrip?(x.spell==="Eldritch Blast"?"Eldritch Blast":cantrip):null;
  if(swap)removeInvocation(c,swap);
  const f={id:uid(),name:x.name+(x.rep&&target?" ("+target+")":""),source:"invocation",invRef:ref,kind:"passive",uses:0,recharge:"long",
    desc:x.desc||"",effects:(auto.fx||[]).map(e=>({...e,...(target?{on:{k:"spell",name:target}}:{})}))};
  if((x.spells||[]).length)f.grants={spells:[...x.spells]};
  (auto.skills||[]).forEach(k=>c.skills[k]=Math.max(c.skills[k]||0,1));
  c.features.push(f);
  if(f.grants)grantSpells(c.features.length-1); /* the spells it lets you cast go to the Spells tab */
  touch();toast("🔮 "+esc(f.name)+(swap?" replaces "+esc(swap.name):" learned")+(f.effects.length?" — bonus applied":""));
  _invSwap=null;
  const wl=_invWl;
  if(x.originFeat){featPicker("O");_featThen=()=>invocationPickModal(wl);return;} /* 2024 Lessons of the First Ones: a feat, then back here */
  invocationPickModal(wl);}
/* a known invocation that needs f (as its pact or its prerequisite invocation), or null */
function invDependent(c,f){const base=String(f.name).replace(/\s*\(.*\)$/,"").toLowerCase();
  if(c.houseRules)return null;
  return invFeatures(c).find(g=>{if(g===f)return false;const x=invByRef(g.invRef);if(!x)return false;
    return (x.inv&&x.inv.toLowerCase()===base)||(x.pact&&("pact of the "+x.pact).toLowerCase()===base);})||null;}
function removeInvocation(c,f){const sp=c.spellcasting.spells.filter(x=>x.fromFeat===f.id);
  c.spellcasting.spells=c.spellcasting.spells.filter(x=>!sp.includes(x));
  c.features=c.features.filter(x=>x!==f);}
/* ---- 2014 Pact Boon (Warlock 3) ---- */
let _boonBack=false; /* opened from the invocation picker: choosing returns there */
function pactBoonModal(fromInv){const c=cur();_boonBack=!!fromInv;const st=!_boonBack&&_lvCtx&&_lvCtx.step;
  const have=(c.features||[]).find(f=>f.source==="pactboon");
  openModal(`<h2>Pact Boon ${lvX()}</h2>${st?wtHead(st):""}
   <p class="dim">Your patron's gift at Warlock level 3. Several invocations need a particular pact.</p>
   ${PACT_BOONS.filter(x=>bookOn(bookRef(x.book,x.srd))||have&&have.invRef===invRefOf(x)).map(x=>`<div class="skrow"><div class="nm" style="font-size:15px">${esc(x.name)} ${bookTagHtml(bookRef(x.book,x.srd))}${refLinkHtml(invRefUrl(x))}
     ${x.desc?`<div class="dim" style="font-size:12px">${esc(x.desc.length>160?x.desc.slice(0,157)+"…":x.desc)}</div>`:""}</div>
     ${have&&have.invRef===invRefOf(x)?'<span class="tag" style="color:var(--green);border-color:var(--green)">✓ Yours</span>':`<button class="btn small" style="flex:none" onclick="pickPactBoon('${jstr(invRefOf(x))}')">Choose</button>`}</div>`).join("")}
   ${_boonBack?`<button class="btn ghost" style="width:100%;margin-top:8px" onclick="invocationPickModal(_invWl)">← Back to invocations</button>`:lvSkipHtml()}`);}
function pickPactBoon(ref){const c=cur();const x=invByRef(ref);if(!x)return;
  const old=(c.features||[]).find(f=>f.source==="pactboon");
  if(old){const dep=invDependent(c,old);if(dep){toast("⛔ "+esc(dep.name)+" needs "+esc(old.name)+" — replace that invocation first");return;}
    if(!confirm("Replace "+old.name+" with "+x.name+"?"))return;removeInvocation(c,old);}
  const f={id:uid(),name:x.name,source:"pactboon",invRef:ref,kind:"passive",uses:0,recharge:"long",desc:x.desc||"",effects:[]};
  if((x.spells||[]).length)f.grants={spells:[...x.spells]};
  c.features.push(f);if(f.grants)grantSpells(c.features.length-1);
  touch();toast("🔮 "+esc(x.name));
  if(_boonBack){_boonBack=false;invocationPickModal(_invWl);return;}
  lvDone();}
function needsPactBoon(c){return c.edition!=="2024"&&classLv(c,"Warlock")>=3&&!(c.features||[]).some(f=>f.source==="pactboon");}
