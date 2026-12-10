/* Grimoire — App shell: navigation, status strip, modal, dice roller, character list, export and print.
   A classic script sharing globals with the others; index.html loads them in order. */
"use strict";
/* ================== NAVIGATION ================== */
function showList(){db.currentId=null;save();
  $("#topbar").style.display="none";$("#nav").style.display="none";$("#statusbar").className="";
  $$(".screen").forEach(s=>s.classList.remove("active"));$("#scr-list").classList.add("active");
  renderList();}
function openChar(id){db.currentId=id;save();
  const c=cur();if(c){try{syncClassFeatures(c);save();}catch(e){}} /* quiet: pull new auto features (CD options…) */
  $("#topbar").style.display="flex";$("#nav").style.display="grid";setTab(curTab||"main");}
function setTab(tab){curTab=tab;
  $$(".screen").forEach(s=>s.classList.remove("active"));
  $("#scr-"+tab).classList.add("active");
  $$("#nav button").forEach(b=>b.classList.toggle("on",b.dataset.tab===tab));
  renderTab();window.scrollTo(0,0);}
function renderTab(){const c=cur();if(!c){showList();return;}
  try{
    $("#tbName").textContent=c.name;
    $("#tbSub").textContent=classStr(c)+" · Lv "+totalLevel(c)+" · PB "+fmt(profBonus(c));
    renderStatusBar();
    const fn=({main:renderMain,skills:renderSkills,spells:renderSpells,comp:renderComp,inv:renderInv,feat:renderFeat})[curTab];
    if(!fn){curTab="main";renderMain();return;}
    fn();
  }catch(err){ /* one bad field must not leave a blank tab with no way back */
    reportError("Drawing the "+curTab+" tab",err);
    const el=$("#scr-"+curTab);
    if(el)el.innerHTML='<div class="card"><h2>⚠️ This tab could not be drawn</h2>'
      +'<p class="dim">'+esc((err&&err.message)||String(err))+'</p>'
      +'<p class="dim">Your data is safe on the device. Export it (⋮ → Export JSON) before making changes.</p>'
      +'<div class="row"><button class="btn ghost" onclick="renderTab()">Try again</button>'
      +'<button class="btn ghost" onclick="showList()">👥 All characters</button></div></div>';}}
$$("#nav button").forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
$("#btnBack").onclick=showList;

/* ================== ALWAYS-VISIBLE STATUS STRIP ==================
   Conditions, exhaustion and concentration are the three kinds of state that silently change
   how you roll, so they follow you onto every tab instead of living only on Main.
   Hidden entirely when there is nothing to show. */
function renderStatusBar(){
  const el=$("#statusbar");if(!el)return;
  const c=cur();
  if(!c){el.className="";el.innerHTML="";return;}
  const bits=[];
  (c.conditions||[]).forEach(cd=>bits.push(
    `<span class="sb cond" onclick="conditionsInfo()" title="${esc(CONDITION_TEXT[cd]||"")} — tap for the full rules">${esc(cd)}</span>`));
  if(c.exhaustion>0)bits.push(
    `<span class="sb exh" onclick="conditionsInfo()" title="${c.edition==="2024"?`${fmt(-2*c.exhaustion)} to every d20 test, ${fmt(-5*c.exhaustion)} ft speed`:"2014: a ladder of conditions — you are warned when you roll"}">😵 Exhaustion ${c.exhaustion}</span>`);
  if(buffOn(c,"Rage")&&hasWildSurge(c)){const ws=surgeNow(c);bits.push(ws
    ?`<span class="sb surge" onclick="surgeInfo()" title="Wild Surge in play — tap for details${hasFeat(c,"Barbarian","Unstable Backlash")?" or Unstable Backlash":""}">${ws.ic} ${esc(ws.name)}</span>`
    :`<span class="sb surge" onclick="surgeChoice()" title="You are raging but no Wild Surge has been chosen yet">🌀 Wild Surge</span>`);}
  if(c.concentration)bits.push(
    `<span class="sb conc" onclick="dropConcentration()" title="tap to drop concentration">🧠 ${esc(c.concentration)} ✕</span>`);
  el.className=bits.length?"on":"";
  el.innerHTML=bits.join("");}

/* ================== MODAL ================== */
/* Re-rendering a tab rebuilds its cards, which would slam shut whatever the player had
   expanded — including the buttons they were about to press. Remember what was open and
   put it back. Any .li carrying data-k takes part. */
function openKeys(){return new Set($$(".li.open[data-k]").map(el=>el.dataset.k));}
function restoreOpen(keys){if(!keys||!keys.size)return;
  $$(".li[data-k]").forEach(el=>{if(keys.has(el.dataset.k))el.classList.add("open");});}
function openModal(html){$("#modalBox").innerHTML=html;$("#modalBg").classList.add("open");}
function closeModal(){$("#modalBg").classList.remove("open");if(typeof _lvCtx!=="undefined"&&_lvCtx&&_lvCtx.pend)_lvCtx=null; /* a pending choice closed unfinished stays pending */}
$("#modalBg").onclick=e=>{if(e.target.id==="modalBg")closeModal();};
const XBTN='<button class="iconbtn" onclick="closeModal()">✕</button>';

/* ================== DICE ROLLER ================== */
function bigHtml(n){ /* total display; 14 gets fireworks 🎆 */
  if(+n!==14)return `<div class="big">${n}</div>`;
  const sp=[[-34,-20],[32,-24],[-38,16],[36,14],[0,-34],[-16,28],[18,26]]
    .map(([x,y],i)=>`<span class="sp" style="--dx:${x}px;--dy:${y}px;animation-delay:${(i*0.13).toFixed(2)}s">🎆</span>`).join("");
  return `<div class="big fw14">✨14✨${sp}</div>`;}
function logRoll(label,total,detail){
  if(!db.rollLog)db.rollLog=[];
  const entry={ts:Date.now(),label:String(label||""),total,detail:detail||""};
  db.rollLog.unshift(entry);
  if(db.rollLog.length>60)db.rollLog.length=60;
  save();return entry;}
function relogRoll(entry,total,detail){ /* the d20 toast lets you switch adv/dis after the roll — keep history truthful */
  if(!entry)return;
  entry.total=total;if(detail!==undefined)entry.detail=detail;save();}
let lastRoll=null;
function d20Roll(label,modifier,note,meta){
  const r1=rollDie(20),r2=rollDie(20);
  let extra=0,extraTxt=[];
  const c=cur();
  meta=meta||{};
  const kind=meta.kind||rollKind(label);
  if(c)buffD20Extras(c,kind).forEach(b=>{const r=rollExpr(b.dice);
    if(r){extra+=r.total;extraTxt.push(esc(b.name)+" "+esc(b.dice)+" ["+(r.total>=0?"+":"")+r.total+"]");}});
  const advice=c?rollAdvice(c,kind,meta):{dis:[],adv:[],notes:[]};
  /* advantage and disadvantage cancel out to a straight roll (PHB) */
  const start=(advice.dis.length&&advice.adv.length)?"normal"
    :advice.dis.length?"dis":advice.adv.length?"adv":"normal";
  lastRoll={label,modifier,r1,r2,note:note||"",extra,extraTxt:extraTxt.join(" · "),advice,atk:meta.atk,critAt:meta.critAt||20};
  lastRoll.entry=logRoll(label,r1+modifier+extra,"d20 "+r1+" "+fmt(modifier));
  showRoll(start);}
function showRoll(adv){
  const {label,modifier,r1,r2,note,extra,extraTxt}=lastRoll;
  const advice=lastRoll.advice||{dis:[],adv:[],notes:[]};
  let use=r1;if(adv==="adv")use=Math.max(r1,r2);if(adv==="dis")use=Math.min(r1,r2);
  relogRoll(lastRoll.entry,use+modifier+(extra||0),
    (adv==="adv"?"adv ":adv==="dis"?"dis ":"")+"d20 "+(adv==="normal"?use:r1+"/"+r2)+" "+fmt(modifier)+(extra?" "+fmt(extra):""));
  const critAt=lastRoll.critAt||20,isCrit=use>=critAt;
  const crit=isCrit?' <span class="good">CRIT!</span>'+(use<20?' <span class="dim">('+critAt+'–20)</span>':""):use===1?' <span class="warn">Nat 1</span>':"";
  const atkI=lastRoll.atk,ca=cur(),atkA=ca&&atkI!==undefined?ca.attacks[atkI]:null;
  if(atkA)_lastAtkRoll={cid:ca.id,i:atkI,crit:isCrit}; /* the damage step pre-ticks "critical hit" from this */
  const why=[];
  if(advice.dis.length&&advice.adv.length)
    why.push('<span class="dim">'+advice.adv.join(", ")+" vs "+advice.dis.join(", ")+" — they cancel, roll straight</span>");
  else if(advice.dis.length)why.push('<span class="warn">🔻 Disadvantage: '+advice.dis.join(", ")+"</span>");
  else if(advice.adv.length)why.push('<span class="good">🔺 Advantage: '+advice.adv.join(", ")+"</span>");
  advice.notes.forEach(n=>why.push('<span class="dim">⚠️ '+n+"</span>"));
  toast(`<div><b>${esc(label)}</b>${crit}</div>${bigHtml(use+modifier+(extra||0))}
    <div class="dim">d20: ${adv==="normal"?use:r1+" / "+r2} ${fmt(modifier)}</div>
    ${extraTxt?`<div class="dim">🔆 ${extraTxt}</div>`:""}
    ${note?`<div class="dim">${note}</div>`:""}
    ${why.length?`<div style="font-size:13px;margin-top:4px">${why.join("<br>")}</div>`:""}
    <div class="dice-adv">
      <button class="pill ${adv==="normal"?"on":""}" onclick="showRoll('normal')">Normal</button>
      <button class="pill ${adv==="adv"?"on":""}" onclick="showRoll('adv')">Advantage</button>
      <button class="pill ${adv==="dis"?"on":""}" onclick="showRoll('dis')">Disadv.</button>
    </div>${atkA&&(atkA.dmgParts||[]).length?`<button class="btn ghost small" style="width:100%;margin-top:6px" onclick="rollAttackDamage(${atkI})">🎲 Roll damage${isCrit?" (crit)":""}</button>`:""}`,why.length?9000:6000);}
function damageRoll(label,expr){const r=rollExpr(expr);
  if(!r){toast("Can't parse dice: "+esc(expr));return;}
  logRoll(label,r.total,r.detail);
  toast(`<div><b>${esc(label)}</b></div>${bigHtml(r.total)}<div class="dim">${esc(r.detail)}</div>`,5000);}
$("#btnDice").onclick=()=>{
  const log=(db.rollLog||[]).slice(0,15);
  openModal(`<h2>Dice roller ${XBTN}</h2>
    <div class="grid3">${[4,6,8,10,12,20].map(d=>`<button class="btn ghost" onclick="damageRoll('d${d}','1d${d}')">d${d}</button>`).join("")}</div>
    <div class="spacer"></div><label>Custom (e.g. 2d6+3)</label>
    <div class="row"><input id="diceExpr" placeholder="2d6+3">
    <button class="btn" style="flex:none" onclick="damageRoll('Custom',$('#diceExpr').value)">Roll</button></div>
    ${log.length?`<hr><div class="section-head"><h3>Roll history</h3>
      <button class="pill" onclick="db.rollLog=[];save();closeModal()">Clear</button></div>
    ${log.map(r=>`<div class="skrow"><div class="nm" style="font-size:13px">${esc(r.label)}<span class="dim"> · ${new Date(r.ts).toTimeString().slice(0,5)}${r.detail?" · "+esc(r.detail):""}</span></div>
      <div class="md" style="cursor:default">${r.total}</div></div>`).join("")}`:""}`);};

/* ================== CHARACTER LIST ================== */
function renderList(){
  const wrap=$("#charList");
  if(!db.characters.length){wrap.innerHTML='<div class="empty">No characters yet.<br>Create your first hero!</div>';}
  else{
    wrap.innerHTML=db.characters.sort((a,b)=>b.updated-a.updated).map(c=>`
    <div class="charcard" onclick="openChar('${c.id}')">
      <div class="avatar" style="background:${esc(c.color)}">${esc((c.name||"?")[0].toUpperCase())}</div>
      <div class="info"><div class="cnm">${esc(c.name)}</div>
      <div class="csub">${esc(c.race||"")} ${esc(classStr(c))} · Level ${totalLevel(c)} · ${c.edition==="2024"?"’24":"’14"} rules</div>
      <div class="csub">HP ${c.hp.current}/${maxHP(c)} · AC ${acVal(c)}</div></div>
      <button class="iconbtn" onclick="event.stopPropagation();charMenu('${c.id}')">⋮</button>
    </div>`).join("");}
  renderSrdStatus();}
function charMenu(id){const c=db.characters.find(x=>x.id===id);if(!c)return;
  openModal(`<h2>${esc(c.name)} ${XBTN}</h2>
    <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="exportChar('${id}')">📤 Export JSON</button>
    <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="duplicateChar('${id}')">📄 Duplicate</button>
    <button class="btn danger" style="width:100%" onclick="deleteChar('${id}')">🗑️ Delete</button>`);}
function deleteChar(id){if(!confirm("Delete this character permanently?"))return;
  db.characters=db.characters.filter(c=>c.id!==id);save();closeModal();renderList();}
function duplicateChar(id){const c=db.characters.find(x=>x.id===id);if(!c)return;
  const copy=JSON.parse(JSON.stringify(c));copy.id=uid();copy.name=c.name+" (copy)";copy.updated=Date.now();
  db.characters.push(copy);save();closeModal();renderList();}
function printSheet(){const c=cur();if(!c)return;
  const sk=SKILLS.map(([k,n,ab])=>`<tr><td>${c.skills[k]===2?"◉◉":c.skills[k]===1?"◉":"○"}</td><td>${n} <small>(${ab.toUpperCase()})</small></td><td><b>${fmt(skillMod(c,k))}</b></td></tr>`).join("");
  const sv=ABILITIES.map(a=>`<tr><td>${c.saveProf[a]?"◉":"○"}</td><td>${ABL_NAMES[a]}</td><td><b>${fmt(saveMod(c,a))}</b></td></tr>`).join("");
  const atts=c.attacks.map(a=>`<tr><td>${esc(a.name)}</td><td>${attackHitLabel(c,a)}</td><td>${attackDmgLabel(c,a)}</td><td>${esc(a.mastery||"")}</td></tr>`).join("");
  const feats=c.features.map(f=>{const mx=maxUses(c,f);return `<li><b>${esc(f.name)}</b>${mx?` (${mx} uses/${f.recharge==="short"?"SR":"LR"})`:""}${f.cls?` <small>[${esc(f.cls)}]</small>`:""}</li>`;}).join("");
  const sp=c.spellcasting.spells.slice().sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name))
    .map(s=>`<li>${s.level===0?"C":s.level} — ${esc(s.name)}${s.always?" (always)":s.prepared?" ✓":""}${s.conc?" ©":""}</li>`).join("");
  const inv=c.inventory.items.map(it=>`<li>${esc(it.name)}${itemQty(it)!==1?" ×"+itemQty(it):""}${it.equipped?" [E]":""}</li>`).join("");
  const w=window.open("","_blank");
  if(!w){toast("🖨️ Your browser blocked the print window — allow pop-ups for this site and try again.",6000);return;}
  w.document.write(`<!DOCTYPE html><html><head><title>${esc(c.name)} — character sheet</title><style>
   body{font-family:Georgia,serif;color:#111;margin:24px;font-size:12px}
   h1{margin:0;font-size:24px} h2{border-bottom:2px solid #111;font-size:14px;margin:14px 0 6px;text-transform:uppercase;letter-spacing:.06em}
   .head{display:flex;justify-content:space-between;align-items:baseline;border-bottom:3px double #111;padding-bottom:6px}
   .cols{display:flex;gap:20px} .col{flex:1}
   table{border-collapse:collapse;width:100%} td{padding:2px 6px;border-bottom:1px dotted #999}
   .stats{display:flex;gap:10px;margin:10px 0;flex-wrap:wrap}
   .box{border:2px solid #111;border-radius:8px;padding:6px 12px;text-align:center;min-width:64px}
   .box b{font-size:18px;display:block} ul{margin:4px 0;padding-left:18px} li{margin:2px 0}
   @media print{button{display:none}}</style></head><body>
   <div class="head"><div><h1>${esc(c.name)}</h1>${esc(c.race||"")} · ${esc(classStr(c))} · ${esc(c.background||"")} · ${esc(c.alignment||"")}</div>
   <div>Level ${totalLevel(c)} · PB ${fmt(profBonus(c))} · ${EDITIONS[c.edition]}</div></div>
   <div class="stats">
    ${ABILITIES.map(a=>`<div class="box">${a.toUpperCase()}<b>${abl(c,a)}</b>${fmt(amod(c,a))}</div>`).join("")}
    <div class="box">AC<b>${acVal(c)}</b></div><div class="box">HP<b>${c.hp.current}/${maxHP(c)}</b></div>
    <div class="box">Init<b>${fmt(initMod(c))}</b></div><div class="box">Speed<b>${speedVal(c)}</b></div>
   </div>
   <div class="cols"><div class="col">
    <h2>Saving throws</h2><table>${sv}</table>
    <h2>Skills</h2><table>${sk}</table>
    <h2>Defenses</h2><div>${defSummary(c)||"—"}</div>
   </div><div class="col">
    <h2>Attacks</h2><table><tr><td><b>Name</b></td><td><b>Hit</b></td><td><b>Damage</b></td><td><b>Mastery</b></td></tr>${atts||""}</table>
    <h2>Features & traits</h2><ul>${feats}</ul>
   </div><div class="col">
    <h2>Spellcasting</h2><div>DC ${spellDC(c)} · Attack ${fmt(spellAtkMod(c))} · ${(c.spellcasting.ability||"").toUpperCase()}</div>
    <div>Slots: ${[1,2,3,4,5,6,7,8,9].filter(l=>c.spellcasting.slots[l].max>0).map(l=>"L"+l+"×"+c.spellcasting.slots[l].max).join(" · ")||"—"}${c.spellcasting.pact.max?" · Pact "+c.spellcasting.pact.level+"×"+c.spellcasting.pact.max:""}</div>
    <ul>${sp||""}</ul>
    <h2>Equipment</h2><ul>${inv||""}</ul>
    <div>💰 ${["pp","gp","ep","sp","cp"].map(k=>c.inventory.currency[k]+" "+k).join(" · ")}</div>
   </div></div>
   <h2>Details</h2><div>${esc(c.details.size)} · ${esc(c.details.height)} ${esc(c.details.weight)} · Age ${esc(c.details.age)} · ${esc(c.details.flavor||"").slice(0,400)}</div>
   <h2>Notes</h2><div>${esc(c.notes||"").replace(/\n/g,"<br>")}</div>
   <br><button onclick="window.print()" style="font-size:16px;padding:8px 20px">🖨️ Print / Save as PDF</button>
   </body></html>`);
  w.document.close();closeModal();}
function exportChar(id){const c=db.characters.find(x=>x.id===id);if(!c)return;
  const blob=new Blob([JSON.stringify(c,null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download=(c.name||"character").replace(/\W+/g,"_")+".json";a.click();closeModal();}
$("#btnNewChar").onclick=()=>newCharWizard();
