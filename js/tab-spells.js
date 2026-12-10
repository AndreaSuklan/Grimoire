/* Grimoire — Skills and Spells tabs.
   A classic script sharing globals with the others; index.html loads them in order. */
"use strict";
/* ================== SKILLS TAB ================== */
function renderSkills(){const c=cur();const pb=profBonus(c);
  const pasB=bonusFor(c,"passive");
  const passive=10+skillMod(c,"perception")+pasB;
  const hasFx=t=>bonusDetail(c,t).length?' <span style="color:var(--gold)">✦</span>':"";
  $("#scr-skills").innerHTML=`
  <div class="card">
    <div class="section-head"><h2 style="margin:0">Saving throws</h2><span class="dim">tap name = breakdown</span></div>
    ${ABILITIES.map(a=>`<div class="skrow">
      <div class="prof ${c.saveProf[a]?"p1":""}" onclick="toggleSaveProf('${a}')"></div>
      <div class="nm" onclick="explainSave('${a}')" style="cursor:pointer">${ABL_NAMES[a]}${hasFx("save."+a)}</div>
      <div class="md" onclick="d20Roll('${ABL_NAMES[a]} save',${saveMod(c,a)},'',{kind:'save',ab:'${a}'})">${fmt(saveMod(c,a))}</div></div>`).join("")}
  </div>
  <div class="card">
    <div class="section-head"><h2 style="margin:0">Skills</h2>
      <label style="display:flex;align-items:center;gap:6px;text-transform:none;font-size:13px;margin:0">
      <input type="checkbox" ${c.jack?"checked":""} onchange="cur().jack=this.checked;touch();renderTab()"> Jack of All Trades</label></div>
    <div class="dim" style="margin-bottom:6px">Circle: empty = none · purple = proficient · gold = expertise. Tap name for breakdown, modifier to roll. ✦ = bonus from a feature/item.</div>
    ${SKILLS.map(([k,n,ab])=>`<div class="skrow">
      <div class="prof ${c.skills[k]===1?"p1":c.skills[k]===2?"p2":""}" onclick="cycleSkill('${k}')"></div>
      <div class="nm" onclick="explainSkill('${k}')" style="cursor:pointer">${n}${hasFx("skill."+k)}${hasFx("check."+ab)}${k==="stealth"&&armorStealthDis(c)?`<span class="tag" style="color:var(--red);border-color:var(--red)" title="${esc(armorStealthDis(c))} imposes disadvantage on Stealth">🔻 armour</span>`:""}</div><div class="ab">${ab}</div>
      <div class="md" onclick="d20Roll('${n}',${skillMod(c,k)},'',{kind:'check',ab:'${ab}',skill:'${k}'})">${fmt(skillMod(c,k))}</div></div>`).join("")}
    <hr><div class="row"><div class="statbox" style="flex:1"><div class="v">${passive}</div><div class="l">Passive Perception</div></div>
    <div class="statbox" style="flex:1"><div class="v">${10+skillMod(c,"investigation")+pasB}</div><div class="l">Passive Investigation</div></div>
    <div class="statbox" style="flex:1"><div class="v">${10+skillMod(c,"insight")+pasB}</div><div class="l">Passive Insight</div></div></div>
  </div>`;}
function toggleSaveProf(a){const c=cur();c.saveProf[a]=!c.saveProf[a];touch();renderTab();}
function cycleSkill(k){const c=cur();c.skills[k]=((c.skills[k]||0)+1)%3;touch();renderTab();}

/* ================== SPELLS TAB ================== */
function renderSpells(){const c=cur();const sc=c.spellcasting;const pb=profBonus(c);
  const _open=openKeys();
  const dc=spellDC(c), atk=spellAtkMod(c);
  const grouped={};sc.spells.forEach((s,i)=>{(grouped[s.level]=grouped[s.level]||[]).push([s,i]);});
  const levels=Object.keys(grouped).map(Number).sort((a,b)=>a-b);
  const slotRows=[1,2,3,4,5,6,7,8,9].filter(l=>sc.slots[l].max>0).map(l=>`
    <div class="slot-lv"><div class="lv">Lv ${l}</div>
      <div class="pips" style="flex:1">${Array.from({length:sc.slots[l].max},(_,i)=>
        `<div class="pip ${i<sc.slots[l].used?"used":"full"}" onclick="toggleSlot(${l},${i})"></div>`).join("")}</div>
      <span class="dim">${sc.slots[l].max-sc.slots[l].used} left</span></div>`).join("");
  const pactRow=sc.pact.max>0?`<div class="slot-lv"><div class="lv" style="color:var(--gold)">Pact ${sc.pact.level}</div>
      <div class="pips" style="flex:1">${Array.from({length:sc.pact.max},(_,i)=>
        `<div class="pip ${i<sc.pact.used?"used":"full"}" style="border-color:var(--gold);${i>=sc.pact.used?"background:var(--gold)":""}" onclick="togglePact(${i})"></div>`).join("")}</div>
      <span class="dim">${sc.pact.max-sc.pact.used} left</span></div>`:"";
  const slotFeats=c.features.map((f,i)=>[f,i]).filter(([f])=>f.slotCast&&!/channel divinity/i.test(f.name||""));
  const cds=c.features.map((f,i)=>[f,i]).filter(([f])=>/channel divinity/i.test(f.name||""));
  const cdBaseEntry=cds.find(([f])=>/^channel divinity$/i.test((f.name||"").trim())&&maxUses(c,f)>0)||cds.find(([f])=>maxUses(c,f)>0);
  let cdCard="";
  if(cds.length){
    let pips="",sub="";
    if(cdBaseEntry){const [bf,bi]=cdBaseEntry;const mx=maxUses(c,bf);const used=mx-(bf.usesLeft??mx);
      pips=`<div class="pips" style="margin:4px 0 8px">${Array.from({length:mx},(_,i)=>`<div class="pip ${i<used?"used":"full"}" style="border-color:var(--gold);${i>=used?"background:var(--gold)":""}" onclick="cdPip(${bi},${i})"></div>`).join("")}</div>`;
      sub=`${bf.usesLeft??mx}/${mx} uses · ${bf.recharge==="short"?"🌙 short rest":bf.recharge==="short1"?"🌙 +1 per short rest":"☀️ long rest"}`;}
    const opts=cds.filter(e=>e!==cdBaseEntry);
    const hasSub=c.classes.some(k=>(k.name==="Paladin"||k.name==="Cleric")&&k.subclass);
    cdCard=`<div class="card">
    <div class="section-head"><h2 style="margin:0">🕊️ Channel Divinity</h2><div>
      <span class="dim">${sub}</span> <button class="pill" onclick="addCDOption()">＋ Option</button></div></div>
    ${pips}
    ${opts.length?opts.map(([f,i])=>`<div class="li"><div class="li-head" onclick="this.parentElement.classList.toggle('open')">
      <div class="li-title">${esc(f.name.replace(/^channel divinity[: —-]*/i,""))}${refLinkHtml(featureRefUrl(c,f))}${f.cls?` <span class="tag">${esc(f.cls)}</span>`:""}${f.desc===CD_PH?'<span class="tag" style="color:var(--gold);border-color:var(--gold)">paste text</span>':""}</div>
      <button class="btn small" onclick="event.stopPropagation();useCD(${i})">Use</button>
      <button class="iconbtn" onclick="event.stopPropagation();editFeature(${i})">✏️</button></div>
      <div class="li-body"><p>${esc(f.desc||"").replace(/\n+/g,"</p><p>")}</p></div></div>`).join("")
     :`<div class="empty" style="padding:8px">⚠️ No Channel Divinity options found${hasSub?"":" — set your oath/domain (subclass) in ✏️ Edit character, or"} — add them with ＋ Option</div>
      ${cdBaseEntry?`<div class="li"><div class="li-head" onclick="this.parentElement.classList.toggle('open')">
      <div class="li-title">${esc(cdBaseEntry[0].name)}</div>
      <button class="btn small" onclick="event.stopPropagation();useCD(${cdBaseEntry[1]})">Use</button></div>
      <div class="li-body"><p>${esc(cdBaseEntry[0].desc||"").replace(/\n+/g,"</p><p>")}</p></div></div>`:""}`}
    <div class="dim" style="margin-top:4px">Options are added automatically from your oath/domain when known (SRD text auto-fills; others ask you to paste the text). All spend the shared uses above.</div>
  </div>`;}
  const capInfo=preparedInfo(c);
  $("#scr-spells").innerHTML=`
  <div class="card"><div class="row">
    <div class="statbox" onclick="explainSpell('dc')"><div class="v">${dc}</div><div class="l">Spell save DC ⓘ</div></div>
    <div class="statbox" onclick="d20Roll('Spell attack',${atk})"><div class="v">${fmt(atk)}</div><div class="l">Spell attack 🎲 <span onclick="event.stopPropagation();explainSpell('atk')" style="cursor:pointer">ⓘ</span></div></div>
    <div class="statbox"><div class="v"><select style="width:auto;border:none;background:none;font-size:16px;font-weight:700;padding:0;color:var(--txt)" onchange="cur().spellcasting.ability=this.value;touch();renderTab()">
      ${ABILITIES.map(a=>`<option value="${a}" ${sc.ability===a?"selected":""}>${a.toUpperCase()}</option>`).join("")}</select></div><div class="l">Casting ability</div></div>
  </div></div>
  <div class="card">
    <div class="section-head"><h2 style="margin:0">Spell slots</h2><button class="pill" onclick="editSlots()">⚙️ Configure</button></div>
    ${slotRows||pactRow?slotRows+pactRow:'<div class="empty">No slots configured. Tap Configure — auto-fill by caster level or set manually.</div>'}
  </div>
  ${cdCard}
  ${slotFeats.length?`<div class="card">
    <div class="section-head"><h2 style="margin:0">⚡ Slot-powered abilities</h2><span class="dim">features that expend slots</span></div>
    ${slotFeats.map(([f,i])=>`<div class="li"><div class="li-head" onclick="this.parentElement.classList.toggle('open')">
      <div class="li-title">${esc(f.name)}${f.cls?` <span class="tag">${esc(f.cls)}</span>`:""}</div>
      <button class="btn small" onclick="event.stopPropagation();castFeatureSlot(${i})">Cast</button></div>
      <div class="li-body"><p>${esc(f.desc||"").replace(/\n+/g,"</p><p>")}</p></div></div>`).join("")}
  </div>`:""}
  <div class="card">
    <div class="section-head"><h2 style="margin:0">Spells</h2><div>
      <button class="pill" onclick="openSpellBrowser()">📖 SRD</button>
      <button class="pill" onclick="editCustomSpell(-1)">＋ Custom</button></div></div>
    <div class="dim" id="prepInfo" style="margin-bottom:${capInfo?"6px":"0"}">${capInfo}</div>${subChoiceWarning(c)}
    ${sc.spells.length?levels.map(lv=>`
      <div class="dim" style="margin:10px 0 6px;font-weight:700">${lv===0?"CANTRIPS":"LEVEL "+lv}</div>
      ${grouped[lv].map(([s,i])=>`<div class="li" id="sp_${i}" data-k="s:${esc(s.name)}">
        <div class="li-head" onclick="this.parentElement.classList.toggle('open')">
          ${lv>0&&!s.always&&!s.fromItem?`<input type="checkbox" ${s.prepared?"checked":""} onclick="event.stopPropagation()" onchange="setPrepared(${i},this.checked)" title="Prepared">`:""}
          <div class="li-title">${esc(s.name)}${refLinkHtml(spellRefUrl(c,s))} ${s.conc?'<span class="tag c">C</span>':""}${s.ritual?'<span class="tag r">R</span>':""}${s.always?'<span class="tag" style="color:var(--gold);border-color:var(--gold)">always</span>':""}${s.ph&&s.desc===SPELL_PH?'<span class="tag" style="color:var(--gold);border-color:var(--gold)">paste text</span>':""}${s.fromItem?`<span class="tag c">🎁 ${esc(s.fromItem)}</span>`:""}${s.fromFeature?`<span class="tag" style="color:var(--accent2);border-color:var(--accent2)" title="granted by a feature">📜 ${esc(s.fromFeature)}</span>`:""}
            <div class="li-sub">${esc(s.time||"")}${s.range?" · "+esc(s.range):""}${s.uses?` · ${s.usesLeft??s.uses}/${s.uses} uses ${s.recharge==="dawn"?"🌅":s.recharge==="short"?"🌙":"☀️"}`:""}${spellAttackLine(c,s)}${spellHealIndex(c,s)>=0?`<div style="color:var(--green);cursor:pointer;margin-top:2px" onclick="event.stopPropagation();explainHeal(${spellHealIndex(c,s)})">💚 ${healLabel(c,c.heals[spellHealIndex(c,s)])}</div>`:""}</div></div>
          ${s.uses?`<button class="btn small" onclick="event.stopPropagation();castItemSpell(${i})">Cast</button>`
            :lv>0?`<button class="btn small" onclick="event.stopPropagation();${linkedAttackIndex(c,s)>=0||spellHealIndex(c,s)>=0?`castSpellAttack(${i})`:`castSpell(${lv},${s.conc?`'${jstr(s.name)}'`:"null"})`}">Cast</button>`:""}
          <button class="iconbtn" onclick="event.stopPropagation();spellMenu(${i})">⋮</button></div>
        <div class="li-body">
          <div class="dim">${esc(s.school||"")} · ${esc(s.components||"")}${s.duration?" · "+esc(s.duration):""}</div>${bookLineHtml(spellBook(c,s))}
          <p>${esc(s.desc||"").replace(/\n+/g,"</p><p>")}</p>
          ${s.higher?`<p><b>At higher levels.</b> ${esc(s.higher)}</p>`:""}</div>
      </div>`).join("")}`).join(""):'<div class="empty">No spells yet. Add from the SRD library or create custom ones.</div>'}
  </div>`;
  restoreOpen(_open);}
function setPrepared(i,v){const c=cur();const s=c.spellcasting.spells[i];if(!s)return;
  s.prepared=!!v;touch();
  const el=$("#prepInfo");if(el)el.innerHTML=preparedInfo(c); /* update the counter in place, don't collapse open spells */}
function toggleSlot(l,i){const s=cur().spellcasting.slots[l];s.used=i<s.used?i:i+1;touch();renderTab();}
function togglePact(i){const p=cur().spellcasting.pact;p.used=i<p.used?i:i+1;touch();renderTab();}
function castSpell(lv,concName){const sc=cur().spellcasting;
  if(concName&&concentrationBlocked(concName))return; /* declined: no slot is spent */
  // find lowest available slot >= lv
  for(let l=lv;l<=9;l++){const s=sc.slots[l];
    if(s.max-s.used>0){s.used++;if(concName)setConcentration(concName);touch();renderTab();toast(`✨ Cast with level ${l} slot (${s.max-s.used} left)${concName?" · 🧠 concentrating":""}`);return;}}
  if(sc.pact.max-sc.pact.used>0&&sc.pact.level>=lv){sc.pact.used++;if(concName)setConcentration(concName);touch();renderTab();toast(`✨ Cast with pact slot (${sc.pact.max-sc.pact.used} left)${concName?" · 🧠":""}`);return;}
  toast("⚠️ No slots of level "+lv+"+ left");}
function addCDOption(){
  openModal(`<h2>New Channel Divinity option ${XBTN}</h2>
   <p class="dim">For homebrew or non-listed oaths/domains. It will appear in the Channel Divinity card and spend the shared uses.</p>
   <label>Option name</label><input id="cdo_name" placeholder="e.g. Sacred Weapon"><div class="spacer"></div>
   <label>Description (paste from your book)</label><textarea id="cdo_desc"></textarea><div class="spacer"></div>
   <button class="btn" style="width:100%" onclick="saveCDOption()">Add</button>`);}
function saveCDOption(){const c=cur();
  const nm=$("#cdo_name").value.trim();if(!nm){toast("Give the option a name");return;}
  c.features.push({name:"Channel Divinity: "+nm,desc:$("#cdo_desc").value,uses:0,recharge:"long",kind:"action",effects:[]});
  touch();closeModal();renderTab();toast("🕊️ "+esc(nm)+" added");}
function cdPip(bi,i){const c=cur();const f=c.features[bi];const mx=maxUses(c,f);
  const used=mx-(f.usesLeft??mx);
  const nu=i<used?i:i+1;
  f.usesLeft=mx-nu;touch();renderTab();}
function useCD(i){const c=cur();
  const bi=c.features.findIndex(f=>/^channel divinity$/i.test((f.name||"").trim())&&maxUses(c,f)>0);
  const target=bi>=0?bi:i;
  const f=c.features[target];const mx=maxUses(c,f);
  if(!mx){toast("No uses configured — set uses on the Channel Divinity feature");return;}
  if((f.usesLeft??mx)<=0){toast("No Channel Divinity uses left — rest to recover");return;}
  f.usesLeft=(f.usesLeft??mx)-1;touch();renderTab();
  toast("🕊️ "+esc(c.features[i].name)+" — "+f.usesLeft+"/"+mx+" left");}
function castFeatureSlot(i){const c=cur();const sc=c.spellcasting;const f=c.features[i];
  const avail=[1,2,3,4,5,6,7,8,9].filter(l=>sc.slots[l].max-sc.slots[l].used>0);
  const pact=sc.pact.max-sc.pact.used>0;
  if(!avail.length&&!pact){toast("⚠️ No spell slots left");return;}
  openModal(`<h2>${esc(f.name)} — expend a slot ${XBTN}</h2>
   <div class="cond-grid">${avail.map(l=>`<button class="pill" onclick="useSlotExact(${l},false,'${jstr(f.name)}')">Level ${l} (${sc.slots[l].max-sc.slots[l].used})</button>`).join("")}
   ${pact?`<button class="pill" style="border-color:var(--gold)" onclick="useSlotExact(${sc.pact.level},true,'${jstr(f.name)}')">Pact ${sc.pact.level} (${sc.pact.max-sc.pact.used})</button>`:""}</div>`);}
function useSlotExact(l,isPact,label){const sc=cur().spellcasting;
  if(isPact)sc.pact.used++;else sc.slots[l].used++;
  touch();closeModal();renderTab();
  toast("⚡ "+esc(label||"Ability")+" — "+(isPact?"pact":"level "+l)+" slot spent");}
/* ---- spells known / prepared capacity ---- */
function spellCap(c,cls,lv){ /* {spells,cantrips,mode} for a class at level lv */
  if(lv<1)return {spells:0,cantrips:0,mode:"known"};
  const ab={Bard:"cha",Sorcerer:"cha",Warlock:"cha",Paladin:"cha",Cleric:"wis",Druid:"wis",Ranger:"wis",Wizard:"int",Artificer:"int"}[cls];
  const cant=cantripsKnown(cls,lv);
  if(SPELLS_KNOWN[cls])return {spells:SPELLS_KNOWN[cls][Math.min(20,lv)]||0,cantrips:cant,mode:"known"};
  if(cls==="Cleric"||cls==="Druid"||cls==="Wizard")return {spells:Math.max(1,amod(c,ab)+lv),cantrips:cant,mode:"prepared"};
  if(cls==="Paladin"||cls==="Artificer")return lv>=(cls==="Paladin"?2:1)?{spells:Math.max(1,amod(c,ab)+Math.floor(lv/2)),cantrips:cant,mode:"prepared"}:{spells:0,cantrips:cant,mode:"prepared"};
  return {spells:0,cantrips:0,mode:"known"};}
/* Reminder when a subclass's spells depend on a choice that hasn't been made yet */
function subChoiceWarning(c){
  return (c.classes||[]).map(k=>{const ch=k.subclass&&subclassSpellChoice(c.edition,k.name,k.subclass);
    return ch&&!ch.options.includes(k.subChoice)?`<div style="color:var(--gold);font-size:13px;margin:4px 0">⚠️ ${esc(k.subclass)}: choose your ${esc(ch.label)} in <a href="#" onclick="event.preventDefault();editIdentity()">✏️ Edit character</a> to get its spells.</div>`:"";}).join("");}
function preparedInfo(c){
  const ks=(c.classes||[]).filter(x=>CASTER_KIND[x.name]).map(k=>[k,spellCap(c,k.name,k.level)])
    .filter(([,cap])=>cap.spells||cap.cantrips);
  if(!ks.length)return "";
  const sc=c.spellcasting;
  const known=sc.spells.filter(s=>s.level>0&&!s.always&&!s.fromItem).length;
  const prep=sc.spells.filter(s=>s.level>0&&!s.always&&!s.fromItem&&s.prepared).length;
  const cant=sc.spells.filter(s=>s.level===0&&!s.fromItem&&!s.always).length; /* bonus cantrips (always) don't count */
  const rows=ks.map(([k,cap])=>`${esc(k.name)} — ${cap.mode==="known"?"known":"prepared"} <b>${cap.mode==="known"?known:prep}/${cap.spells}</b>`
    +(cap.cantrips?` · cantrips <b>${cant}/${cap.cantrips}</b>`:""));
  /* spells aren't tagged with the class that granted them, so in a multiclass build each
     allowance is listed on its own rather than pretending we can split the list */
  return rows.join(" &nbsp;|&nbsp; ")+` <span class="dim">(${ks.length>1?"one allowance per class — spells aren't tagged by class":"suggestion"})</span>`;}
function maxSlotLv(c){const sc=c.spellcasting;let m=0;
  for(let l=1;l<=9;l++)if(sc.slots[l].max>0)m=l;
  if(sc.pact.max>0)m=Math.max(m,sc.pact.level);return m;}
/* ---- level-up: choose new spells ---- */
function checkLevelUpChoices(c,prev){ /* prev = {levels:{cls:lv}, maxLv} — queues ASI prompts & spell pickers */
  for(const k of c.classes){
    const pl=prev.levels[k.name]||0;
    if(k.level>pl){
      const asis=(ASI_LEVELS[k.name]||ASI_DEFAULT).filter(L=>L>pl&&L<=k.level);
      asis.forEach(L=>{
        const p=(c.plan||{})[k.name+"|"+L];
        if(p&&p.type==="asi"&&p.a1){
          c.abilities[p.a1]=Math.min(ablCap(c,p.a1),c.abilities[p.a1]+1);
          c.abilities[p.a2||p.a1]=Math.min(ablCap(c,p.a2||p.a1),c.abilities[p.a2||p.a1]+1);
          touch();toast("🗺️ Planned ASI applied ("+k.name+" "+L+"): +1 "+p.a1.toUpperCase()+", +1 "+(p.a2||p.a1).toUpperCase());}
        else if(p&&p.type==="feat"&&p.feat){
          qPush(()=>{const f=[...FEATS,...(db.customFeats||[])].find(x=>x.name===p.feat);
            if(!f){asiPrompt(k.name,L);return;}
            toast("🗺️ Planned feat: "+esc(p.feat));
            if(f.choose)featChoices(f);else applyFeat(f,{});});}
        else qPush(()=>asiPrompt(k.name,L));});}}
  if(spellsFor(c))for(const k of c.classes){
    if(!CASTER_KIND[k.name])continue;
    const pl=prev.levels[k.name]||0;
    if(k.level<=pl)continue;
    const before=spellCap(c,k.name,pl),after=spellCap(c,k.name,k.level);
    const dS=Math.max(0,(after.spells||0)-(before.spells||0));
    const dC=Math.max(0,(after.cantrips||0)-(before.cantrips||0));
    const newLv=maxSlotLv(c)>(prev.maxLv||0);
    if(dS>0||dC>0||newLv)qPush(()=>spellPickModal(k.name,dS,dC,after.mode));}
  if(_mq.length)qNext();}
let spQ="",spLvF="all",spBookF="mine";
function spellPickModal(cls,dS,dC,mode){const c=cur();
  spQ="";spLvF="all";spBookF="mine";
  const mx=Math.max(1,maxSlotLv(c));
  openModal(`<h2>New spells — ${esc(cls)} ${XBTN}</h2>
   <p class="dim">${mode==="known"?"You can learn":"You can prepare"} <b>${dS}</b> new spell${dS===1?"":"s"}${dC?` and <b>${dC}</b> cantrip${dC===1?"":"s"}`:""} (suggested). Pick from the ${esc(cls)} list up to spell level ${mx}.</p>
   <div class="searchwrap"><input placeholder="🔍 Search…" oninput="spQ=this.value;debounced(renderSpellPick)">
   <div class="filter-pills" id="spkLv">${["all",0,...Array.from({length:mx},(_,i)=>i+1)].map(l=>`<button class="pill ${l==="all"?"on":""}" onclick="spLvF='${l}';$$('#spkLv .pill').forEach(p=>p.classList.remove('on'));this.classList.add('on');renderSpellPick()">${l==="all"?"All":l===0?"Cantrips":"Lv "+l}</button>`).join("")}</div></div>
   <div style="margin-top:6px">${bookSelectHtml((spellsFor(c)||[]).map(s=>spellBook(c,s)),"mine","spBookF=this.value;renderSpellPick()")}</div>
   <div id="spkList" data-cls="${esc(cls)}"></div>
   <div class="spacer"></div>
   <button class="btn" style="width:100%" onclick="applySpellPick()">Add selected (<span id="spkCnt">0</span>)</button>
   <button class="btn ghost" style="width:100%;margin-top:8px" onclick="qNext()">Skip</button>`);
  renderSpellPick();}
function renderSpellPick(){const c=cur();const cls=$("#spkList").dataset.cls;
  const mx=Math.max(1,maxSlotLv(c));const q=spQ.toLowerCase();
  const known=new Set(c.spellcasting.spells.map(s=>s.name));
  const why=classSpellFilter(c,cls);
  const list=(spellsFor(c)||[]).filter(s=>
    s.level<=mx&&!known.has(s.name)&&
    /* oath/domain spells are added for free as always prepared, so they aren't offered as picks */
    ["base","expanded"].includes(why(s))&&
    (spLvF==="all"||s.level===+spLvF)&&
    bookPass(spellBook(c,s),spBookF)&&
    (!q||s.name.toLowerCase().includes(q)))
   .sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name)).slice(0,200);
  $("#spkList").innerHTML=list.map(s=>`<label style="display:flex;align-items:center;gap:10px;padding:7px 4px;text-transform:none;font-size:15px;color:var(--txt);border-bottom:1px solid var(--line)">
    <input type="checkbox" class="spkBox" value="${esc(s.name)}" onchange="$('#spkCnt').textContent=$$('.spkBox').filter(b=>b.checked).length">
    <span style="flex:1">${esc(s.name)} ${s.conc?'<span class="tag c">C</span>':""}${s.ritual?'<span class="tag r">R</span>':""}${spellReasonTag(why(s),cls)} ${bookTagHtml(spellBook(c,s))}</span>
    <span class="dim">${s.level===0?"cantrip":"lv "+s.level}</span></label>`).join("")||'<div class="empty">No matches</div>';}
function applySpellPick(){const c=cur();
  const names=$$(".spkBox").filter(b=>b.checked).map(b=>b.value);
  let n=0;
  names.forEach(nm=>{const s=(spellsFor(c)||[]).find(x=>x.name===nm);
    if(s&&!c.spellcasting.spells.some(x=>x.name===nm)){
      c.spellcasting.spells.push({id:uid(),name:s.name,level:s.level,school:s.school,time:s.time,range:s.range,components:s.components,
        duration:s.duration,conc:s.conc,ritual:s.ritual,prepared:true,desc:s.desc,higher:s.higher,source:"srd"});n++;}});
  touch();if(n)toast("✨ "+n+" spell"+(n>1?"s":"")+" added");qNext();}
function spellMenu(i){const c=cur();const s=c.spellcasting.spells[i];const ai=linkedAttackIndex(c,s);
  openModal(`<h2>${esc(s.name)} ${XBTN}</h2>
    <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="closeModal();editCustomSpell(${i})">✏️ Edit</button>
    <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="closeModal();setupSpellAttack(${i})">⚔️ ${ai>=0?"Edit attack":"Set up attack (damage, save, upcast…)"}</button>
    <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="closeModal();setupSpellHeal(${i})">💚 ${spellHealIndex(c,s)>=0?"Edit healing":"Set up healing (amount, upcast…)"}</button>
    <button class="btn danger" style="width:100%" onclick="removeSpell(${i})">🗑️ Remove</button>`);}
/* "Applies to: <spell>" follows a renamed spell — in features, items, custom buffs and the active buff targets. */
function renameSpellScopes(c,from,to){
  const fix=e=>{if(e&&e.on&&e.on.k==="spell"&&e.on.name===from)e.on.name=to;};
  (c.features||[]).forEach(f=>(f.effects||[]).forEach(fix));
  ((c.inventory||{}).items||[]).forEach(it=>(it.effects||[]).forEach(fix));
  (c.customBuffs||[]).forEach(b=>(b.fx||[]).forEach(fix));
  Object.values(c.buffTargets||{}).forEach(o=>{if(o.k==="spell"&&o.name===from)o.name=to;});}
/* Removing a spell keeps its attack on Main (you may still want it) but unlinks it; its level is kept for upcasting. */
function removeSpell(i){const c=cur();const s=c.spellcasting.spells[i];if(!s)return;
  let n=0;(c.attacks||[]).forEach(a=>{if(isSpellAtk(a)&&refIsSpell(c,a.spellRef,s)){a.spellLevel=+s.level||0;delete a.spellRef;n++;}});
  (c.heals||[]).forEach(h=>{if(refIsSpell(c,h.spellRef,s)){if(+s.level>0)h.spellLevel=+s.level;delete h.spellRef;n++;}});
  c.spellcasting.spells.splice(i,1);touch();closeModal();renderTab();
  if(n)toast("🗑️ "+esc(s.name)+" removed — its attack stays on Main (no longer linked)",4000);}
/* One-line summary of a spell's attack, shown inside the spell card on the Spells tab. */
/* The spell's attack in its subtitle (visible while the card is closed); tap it for the full breakdown. */
function spellAttackLine(c,s){const ai=linkedAttackIndex(c,s);if(ai<0)return "";const a=c.attacks[ai];
  const dmg=attackDmgLabel(c,a,true);
  return `<div style="color:var(--accent2);cursor:pointer;margin-top:2px" title="Attack: tap for to hit / DC and damage" onclick="event.stopPropagation();explainAttack(${ai})">⚔️ ${esc(attackHitLabel(c,a))}${dmg?" · "+dmg:""}${isSaveAtk(a)&&a.onSave==="half"?" · half on save":""}</div>`;}
function setupSpellAttack(i){const c=cur();const s=c.spellcasting.spells[i];if(!s)return;
  const ai=linkedAttackIndex(c,s);
  if(ai>=0){editAttack(ai);return;}
  _atkDraft=guessSpellAttack(c,s);editAttack(-1);}
/* Best guess at a spell's attack from its text (SRD prose has no structured damage). Always shown in the editor
   for the player to confirm — never saved silently. Handles 2014 and 2024 wording. */
const NUM_WORDS={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
function guessSpellAttack(c,s){
  const txt=String(s.desc||"")+"\n"+String(s.higher||"");const lv=+s.level||0;
  const a={name:s.name,kind:"spell",ability:c.spellcasting.ability||"cha",proficient:true,useCasting:true,addAbility:false,
    magic:0,bonusMisc:0,dmgParts:[],notes:"",spellRef:spellKey(s),spellLevel:lv,_guessed:true};
  const sv=/\b(strength|dexterity|constitution|intelligence|wisdom|charisma) saving throw/i.exec(txt);
  if(sv)a.save=sv[1].slice(0,3).toLowerCase();
  if(a.save)a.onSave=/half as much damage|half damage|damage is halved/i.test(txt)?"half":"none";
  const seen=new Set();const re=/(\d+d\d+(?:\s*\+\s*\d+)?)\s+(acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder) damage/gi;let m;
  const main=String(s.desc||"");
  while((m=re.exec(main))!==null){const t=m[2].toLowerCase();if(seen.has(t))continue;seen.add(t);a.dmgParts.push({d:m[1].replace(/\s+/g,""),t});}
  /* no attack roll and no save, yet it deals damage (Magic Missile) → it just hits */
  if(!a.save&&!/spell attack/i.test(txt)&&a.dmgParts.length)a.autoHit=true;
  if(lv>0){ /* "the damage increases by 1d6 for each slot level above 3rd" · "the cold damage increases by 1d8…" */
    const up=/(?:(\w+) )?damage increases by (\d+d\d+) for each (?:spell )?slot level above/i.exec(txt);
    if(up&&a.dmgParts.length){const t=(up[1]||"").toLowerCase();const k=a.dmgParts.findIndex(p=>p.t===t);a.dmgParts[k>=0?k:0].up=up[2];}
    const more=/(?:one|an) (?:additional|more|extra) (ray|dart|beam|bolt|missile)s? for each (?:spell )?slot level above/i.exec(txt);
    if(more){a.upRays=1;const n=new RegExp("\\b(two|three|four|five|six|\\d+) (?:glowing )?(?:"+more[1]+")s\\b","i").exec(main);
      if(n)a.rays=NUM_WORDS[n[1].toLowerCase()]||(+n[1]||1);}}
  else{
    if(/\bbeams?\b/i.test(txt)&&/(more than one beam|additional beam|beams when you reach|two beams)/i.test(txt))a.cantripScale="rays";
    else if(/(increases by \d+d\d+ when you reach 5th level|\(\d+d\d+\) at 5th level|reach levels? 5|at 5th level \(\d+d\d+\))/i.test(txt)||/cantrip upgrade/i.test(txt))a.cantripScale="dice";}
  const cd=new RegExp("\\b(?:is|be|becomes|become|are|falls?|knocked) (?:also )?("+CONDITIONS.join("|")+")\\b","i").exec(main);
  if(cd)a.cond=CONDITIONS.find(x=>x.toLowerCase()===cd[1].toLowerCase());
  if(!a.dmgParts.length)a.dmgParts=[{d:"",t:""}];
  return a;}
/* Cast on a spell that has an attack: pick the slot level (the damage scales with it), spend it, then show the
   attack at that level. Cancelling (or declining to drop concentration) spends nothing. */
function castSpellAttack(si){const c=cur();const s=c.spellcasting.spells[si];if(!s)return;const sc=c.spellcasting;const lv=+s.level||0;
  const ai=linkedAttackIndex(c,s),hi=spellHealIndex(c,s);if((ai<0&&hi<0)||lv<1){castSpell(lv,s.conc?s.name:null);return;}
  const what=l=>[ai>=0?attackDmgLabel(c,c.attacks[ai],true,l)||"no damage set":"",hi>=0?"💚 "+healLabel(c,c.heals[hi],l):""].filter(Boolean).join(" · ");
  const opts=[];
  for(let l=lv;l<=9;l++){const sl=sc.slots[l];if(sl&&sl.max-sl.used>0)opts.push(`<button class="btn ghost" style="width:100%;margin-bottom:6px" onclick="castAttackAt(${si},${l},false)">Level ${l} slot <span class="dim">· ${sl.max-sl.used} left · ${what(l)}</span></button>`);}
  if(sc.pact.max-sc.pact.used>0&&sc.pact.level>=lv)opts.push(`<button class="btn ghost" style="width:100%;margin-bottom:6px;border-color:var(--gold)" onclick="castAttackAt(${si},${sc.pact.level},true)">Pact slot (level ${sc.pact.level}) <span class="dim">· ${sc.pact.max-sc.pact.used} left · ${what(sc.pact.level)}</span></button>`);
  if(!opts.length){toast("⚠️ No slots of level "+lv+"+ left");return;}
  openModal(`<h2>✨ Cast ${esc(s.name)} ${XBTN}</h2><p class="dim">Choose the slot to spend — higher slots scale the damage.</p>${opts.join("")}`);}
function castAttackAt(si,l,pact){const c=cur();const s=c.spellcasting.spells[si];if(!s)return;const sc=c.spellcasting;
  if(s.conc&&concentrationBlocked(s.name))return;
  if(pact){if(sc.pact.max-sc.pact.used<=0||sc.pact.level<(+s.level||0)){toast("⚠️ No pact slot left");return;}sc.pact.used++;}
  else{const sl=sc.slots[l];if(!sl||sl.max-sl.used<=0||l<(+s.level||0)){toast("⚠️ No level "+l+" slot left");return;}sl.used++;}
  if(s.conc)setConcentration(s.name);
  touch();renderTab();
  const ai=linkedAttackIndex(c,s),hi=spellHealIndex(c,s);
  if(ai>=0)explainAttack(ai,l,true);else if(hi>=0)explainHeal(hi,l,true);else closeModal();
  toast(`✨ ${esc(s.name)} cast with a level ${l} ${pact?"pact ":""}slot${s.conc?" · 🧠 concentrating":""}`);}
function editSlots(){const c=cur();const sc=c.spellcasting;
  openModal(`<h2>Spell slots ${XBTN}</h2>
   <div class="card" style="background:var(--card2)"><h3>Auto-fill</h3><div class="spacer"></div>
    <div class="row"><div><label>Caster level</label><input id="casterLv" type="number" min="0" max="20" value="${totalLevel(c)}"></div>
    <div><label>Type</label><select id="casterType">
      <option value="full">Full (Wizard, Cleric…)</option><option value="half">Half (Paladin, Ranger)</option>
      <option value="third">Third (EK, AT)</option></select></div></div>
    <div class="dim" style="margin-top:4px">Multiclass: full + half÷2 + third÷3 (rounded down), use as caster level with Full.</div>
    <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin-top:8px">
      <input type="checkbox" id="slotArtUp" ${sc.artUp!==false?"checked":""} onchange="cur().spellcasting.artUp=this.checked;if(cur().spellcasting.auto!==false){autoSlotsFromClasses(cur());touch();}"> Artificer rounds <b>up</b> in multiclass (RAW)</label>
    <div class="spacer"></div><button class="btn small" onclick="autoSlots()">Apply</button></div>
   <h3>Manual (max per level)</h3><div class="spacer"></div>
   <div class="grid3">${[1,2,3,4,5,6,7,8,9].map(l=>`<div><label>Level ${l}</label><input id="sl_${l}" type="number" min="0" max="9" value="${sc.slots[l].max}"></div>`).join("")}</div>
   <hr><h3 style="color:var(--gold)">Pact magic (Warlock)</h3><div class="spacer"></div>
   <div class="row"><div><label>Warlock level (0 = none)</label><input id="pactWl" type="number" min="0" max="20" value="0"></div>
   <div><label>Slots</label><input id="pactMax" type="number" min="0" value="${sc.pact.max}"></div>
   <div><label>Slot level</label><input id="pactLv" type="number" min="1" max="5" value="${sc.pact.level}"></div></div>
   <div class="dim" style="margin-top:4px">Enter Warlock level to auto-fill, or set slots/level manually.</div>
   <hr><button class="btn" style="width:100%" onclick="saveSlots()">Save</button>`);}
function autoSlots(){const lv=Math.max(0,Math.min(20,+$("#casterLv").value||0));const t=$("#casterType").value;
  let eff=t==="full"?lv:t==="half"?Math.floor(lv/2):Math.floor(lv/3);
  const table=eff>0?FULL_CASTER_SLOTS[eff]||[]:[];
  for(let l=1;l<=9;l++)$("#sl_"+l).value=table[l-1]||0;
  toast("Slots filled — press Save");}
function saveSlots(){const sc=cur().spellcasting;
  for(let l=1;l<=9;l++){const m=Math.max(0,+$("#sl_"+l).value||0);sc.slots[l].max=m;sc.slots[l].used=Math.min(sc.slots[l].used,m);}
  const wl=+$("#pactWl").value||0;
  if(wl>0){sc.pact.max=wl===1?1:wl<11?2:wl<17?3:4;sc.pact.level=Math.min(5,Math.ceil(wl/2));}
  else{sc.pact.max=Math.max(0,+$("#pactMax").value||0);sc.pact.level=Math.max(1,Math.min(5,+$("#pactLv").value||1));}
  sc.pact.used=Math.min(sc.pact.used,sc.pact.max);
  sc.auto=false; /* manual config wins; level-ups won't overwrite */
  touch();closeModal();renderTab();}
function editCustomSpell(i){const sc=cur().spellcasting;
  const s=i>=0?sc.spells[i]:{name:"",level:0,school:"",time:"1 action",range:"",components:"V, S",duration:"",conc:false,ritual:false,prepared:true,desc:"",higher:""};
  openModal(`<h2>${i>=0?"Edit":"Custom"} spell ${XBTN}</h2>
   <label>Name</label><input id="cs_name" value="${esc(s.name)}"><div class="spacer"></div>
   <div class="grid3"><div><label>Level</label><select id="cs_lv">${[0,1,2,3,4,5,6,7,8,9].map(l=>`<option value="${l}" ${s.level===l?"selected":""}>${l===0?"Cantrip":l}</option>`).join("")}</select></div>
   <div><label>School</label><input id="cs_school" value="${esc(s.school)}"></div>
   <div><label>Casting time</label><input id="cs_time" value="${esc(s.time)}"></div></div><div class="spacer"></div>
   <div class="grid3"><div><label>Range</label><input id="cs_range" value="${esc(s.range)}"></div>
   <div><label>Components</label><input id="cs_comp" value="${esc(s.components)}"></div>
   <div><label>Duration</label><input id="cs_dur" value="${esc(s.duration)}"></div></div><div class="spacer"></div>
   <div class="row"><label style="display:flex;align-items:center;gap:6px;text-transform:none"><input type="checkbox" id="cs_conc" ${s.conc?"checked":""}>Concentration</label>
   <label style="display:flex;align-items:center;gap:6px;text-transform:none"><input type="checkbox" id="cs_rit" ${s.ritual?"checked":""}>Ritual</label></div>
   <hr><h3>Source & recovery</h3><div class="spacer"></div>
   <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px"><input type="checkbox" id="cs_always" ${s.always?"checked":""}> Always prepared (domain/oath/racial spells)</label>
   <div class="spacer"></div>
   <div class="grid3">
    <div><label>Granted by item</label><input id="cs_item" value="${esc(s.fromItem||"")}" placeholder="e.g. Staff of Healing"></div>
    <div><label>Free uses (0 = slots)</label><input id="cs_uses" type="number" min="0" value="${s.uses||0}"></div>
    <div><label>Uses recover on</label><select id="cs_rech">
      <option value="long" ${s.recharge!=="short"&&s.recharge!=="dawn"?"selected":""}>☀️ Long rest</option>
      <option value="short" ${s.recharge==="short"?"selected":""}>🌙 Short rest</option>
      <option value="dawn" ${s.recharge==="dawn"?"selected":""}>🌅 Dawn</option></select></div></div>
   <div class="dim" style="margin-top:3px">With free uses set, Cast spends a use instead of a spell slot — e.g. an item that casts a spell 1/day.</div>
   <div class="spacer"></div><label>Description</label><textarea id="cs_desc">${esc(s.desc)}</textarea>
   <div class="spacer"></div><label>At higher levels</label><input id="cs_higher" value="${esc(s.higher||"")}">
   <div class="spacer"></div><button class="btn" style="width:100%" onclick="saveCustomSpell(${i})">Save</button>`);}
function saveCustomSpell(i){const sc=cur().spellcasting;
  const old=i>=0?sc.spells[i]:{};
  const uses=Math.max(0,+$("#cs_uses").value||0);
  const s={name:$("#cs_name").value.trim()||"Spell",level:+$("#cs_lv").value,school:$("#cs_school").value.trim(),
   time:$("#cs_time").value.trim(),range:$("#cs_range").value.trim(),components:$("#cs_comp").value.trim(),
   duration:$("#cs_dur").value.trim(),conc:$("#cs_conc").checked,ritual:$("#cs_rit").checked,
   always:$("#cs_always").checked||undefined,fromItem:$("#cs_item").value.trim()||undefined,
   uses:uses||undefined,recharge:uses?$("#cs_rech").value:undefined,
   prepared:i>=0?old.prepared:true,desc:$("#cs_desc").value,higher:$("#cs_higher").value.trim(),source:old.source||"custom"};
  if(uses)s.usesLeft=Math.min(old.usesLeft??uses,uses);
  if(sc.spells.some((x,j)=>j!==i&&x.name.toLowerCase()===s.name.toLowerCase())){toast("⚠️ You already have a spell called "+esc(s.name));return;}
  /* editing keeps who the spell is and where it came from: links, the feature or subclass that granted it */
  s.id=i>=0?spellKey(old):uid();
  ["fromFeature","fromFeat","fromSubclass","wasPicked"].forEach(k=>{if(old[k]!==undefined)s[k]=old[k];});
  if(old.ph&&s.desc===SPELL_PH)s.ph=true; /* still the placeholder text: keep offering to paste it */
  const c=cur();
  if(i>=0&&old.name&&old.name!==s.name){ /* attacks and healing follow the id; name-based things follow the rename */
    (c.attacks||[]).concat(c.heals||[]).forEach(x=>{if(x.spellRef===old.name)x.spellRef=s.id;}); /* pre-id links */
    renameSpellScopes(c,old.name,s.name);
    if(c.concentration===old.name)c.concentration=s.name;}
  i>=0?sc.spells[i]=s:sc.spells.push(s);
  (c.heals||[]).forEach(h=>{if(refIsSpell(c,h.spellRef,s)){if(+s.level>0)h.spellLevel=+s.level;else{delete h.spellLevel;delete h.up;}}});
  (c.attacks||[]).forEach(a=>{if(isSpellAtk(a)&&refIsSpell(c,a.spellRef,s))a.spellLevel=s.level;}); /* keep the fallback level in step */
  touch();closeModal();renderTab();}
function castItemSpell(i){const s=cur().spellcasting.spells[i];const mx=+s.uses||0;
  if(s.conc&&concentrationBlocked(s.name))return; /* declined: no use is spent */
  if((s.usesLeft??mx)<=0){toast("No uses left — recovers "+(s.recharge==="dawn"?"🌅 at dawn":s.recharge==="short"?"🌙 on a short rest":"☀️ on a long rest"));return;}
  s.usesLeft=(s.usesLeft??mx)-1;if(s.conc)setConcentration(s.name);touch();renderTab();
  {const ai=linkedAttackIndex(cur(),s),hi=spellHealIndex(cur(),s);if(ai>=0)explainAttack(ai,+s.level||0,true);else if(hi>=0)explainHeal(hi,+s.level||0,true);}
  toast("✨ "+esc(s.name)+(s.fromItem?" ("+esc(s.fromItem)+")":"")+" — "+s.usesLeft+"/"+mx+" uses left");}
