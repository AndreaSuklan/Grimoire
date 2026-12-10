/* Grimoire — Inventory tab.
   A classic script sharing globals with the others; index.html loads them in order. */
"use strict";
/* ================== INVENTORY TAB ================== */
function coinsToGp(cu){return cu.pp*10+cu.gp+cu.ep*0.5+cu.sp*0.1+cu.cp*0.01;}
function renderInv(){const c=cur();const inv=c.inventory;
  const _open=openKeys();
  const enc=encumbrance(c);
  const totW=enc.w,cap=enc.cap;
  const attuned=inv.items.filter(i=>i.attuned).length;
  $("#scr-inv").innerHTML=`
  <div class="card">
    <div class="section-head"><h2 style="margin:0">Currency</h2><span class="dim">≈ ${coinsToGp(inv.currency).toFixed(1)} gp</span></div>
    <div class="row">${["pp","gp","ep","sp","cp"].map(k=>`<div><label>${k}</label>
      <input type="number" min="0" value="${inv.currency[k]}" onchange="cur().inventory.currency.${k}=Math.max(0,+this.value||0);touch();renderTab()"></div>`).join("")}</div>
  </div>
  <div class="card">
    <div class="section-head"><h2 style="margin:0">Items</h2><div>
      <button class="pill" onclick="openItemBrowser()">📖 SRD</button>
      <button class="pill" onclick="editItem(-1)">＋ Add</button></div></div>
    <div class="dim" style="margin-bottom:8px">Weight ${totW.toFixed(1)} / ${cap} lb ${totW>cap?'<span class="warn">— over your carrying capacity!</span>':""} · Attuned ${attuned}/3${attuned>3?' <span class="warn">(!)</span>':""}</div>
    <div class="row" style="margin-bottom:8px;align-items:center">
      <button class="pill ${c.encVariant?"on":""}" style="flex:none" onclick="cur().encVariant=!cur().encVariant;touch();renderTab()" title="Optional PHB rule: Str×5 = encumbered (−10 ft), Str×10 = heavily encumbered (−20 ft)">🎒 Variant encumbrance</button>
      <span class="dim">${c.encVariant
        ? (enc.level===2?`<span class="warn">Heavily encumbered</span> (over ${enc.t2} lb) — speed −20 ft, applied`
          :enc.level===1?`<span style="color:var(--gold)">Encumbered</span> (over ${enc.t1} lb) — speed −10 ft, applied`
          :`Unencumbered — next threshold ${enc.t1} lb`)
        : `off — thresholds would be ${enc.t1} / ${enc.t2} lb`}</span>
    </div>
    <input placeholder="🔍 Filter items…" oninput="filterItems(this.value)" id="invFilter">
    <div class="spacer"></div>
    <div id="itemList">${inv.items.length?inv.items.map((it,i)=>itemRow(it,i)).join(""):'<div class="empty">Backpack is empty</div>'}</div>
  </div>`;
  restoreOpen(_open);}
function itemRow(it,i){const c=cur();
  const sub=[it.cat||"",it.cat==="Armor"&&it.armor?"AC "+it.armor.base+(it.armor.dexCap===0?"":it.armor.dexCap?" +Dex(max "+it.armor.dexCap+")":" +Dex"):"",
    it.cat==="Weapon"&&it.weapon?(it.weapon.parts&&it.weapon.parts.length?it.weapon.parts.map(p=>esc(p.d)+(p.t?" "+esc(p.t):"")).join(" + "):esc(it.weapon.dmg||"")+" "+esc(it.weapon.type||"")):"",
    it.magic?"+"+it.magic:"",it.weight?it.weight+" lb":"",it.cost?esc(it.cost):""].filter(Boolean).join(" · ");
  const fx=(it.effects||[]).length?` <span style="color:var(--gold)" title="grants bonuses">✦</span>`:"";
  return `<div class="li" data-nm="${esc(it.name.toLowerCase())}" data-k="i:${esc(it.id||it.name)}">
  <div class="li-head rc" onclick="this.parentElement.classList.toggle('open')">
    <div class="rc-main"><div class="li-title">${esc(it.name)}${fx}
      ${it.equipped?'<span class="tag" style="color:var(--green);border-color:var(--green)">equipped</span>':""}
      ${it.attuned?'<span class="tag c">attuned</span>':""}</div>
      <div class="rc-meta"><span class="uses-txt"><b>×${+it.qty||0}</b></span>${sub?`<span class="uses-txt">${sub}</span>`:""}</div></div>
    <div class="rc-side">
     <div class="rc-top"><button class="iconbtn sm" title="One less" onclick="event.stopPropagation();qtyDelta(${i},-1)">−</button>
      <button class="iconbtn sm" title="One more" onclick="event.stopPropagation();qtyDelta(${i},1)">＋</button></div>
     <div class="rc-opts"><button class="iconbtn sm" title="Edit" onclick="event.stopPropagation();editItem(${i})">✏️</button></div></div></div>
  <div class="li-body">${it.desc?`<p>${esc(it.desc).replace(/\n+/g,"</p><p>")}</p>`:""}
    ${(it.effects||[]).length?`<p class="dim">Bonuses: ${it.effects.map(fxLabel).join(", ")}${it.needsAttune?" (needs attunement)":""} — active while equipped.</p>`:""}
    <div class="row"><button class="pill ${it.equipped?"on":""}" onclick="toggleEquip(${i})">Equipped</button>
    <button class="pill ${it.attuned?"on":""}" onclick="cur().inventory.items[${i}].attuned=!${!!it.attuned};touch();renderTab()">Attuned</button></div>
    ${it.notes?`<p class="dim">${esc(it.notes)}</p>`:""}</div></div>`;}
function toggleEquip(i){const c=cur();const it=c.inventory.items[i];
  it.equipped=!it.equipped;
  if(it.equipped){
    if(it.cat==="Armor"||it.cat==="Shield"){
      c.inventory.items.forEach((o,j)=>{if(j!==i&&o.equipped&&o.cat===it.cat)o.equipped=false;});
      if(c.acMode!=="auto"&&confirm("Switch AC to automatic calculation from equipment?"))c.acMode="auto";}
    if(it.cat==="Weapon"&&it.weapon&&!c.attacks.some(a=>a.itemId===(it.id||it.name))){
      if(confirm("Add \""+it.name+"\" to your attacks?"))createAttackFromItem(c,it);}}
  else if(it.cat==="Weapon"){
    const ai=c.attacks.findIndex(a=>a.itemId===(it.id||it.name));
    if(ai>=0&&confirm("Remove the linked attack \""+c.attacks[ai].name+"\" too?"))c.attacks.splice(ai,1);}
  touch();renderTab();}
function createAttackFromItem(c,it){const w=it.weapon||{};
  let ability="str";
  if(w.kind==="ranged")ability="dex";
  else if(w.finesse&&amod(c,"dex")>amod(c,"str"))ability="dex";
  const atk={name:it.name,ability,proficient:true,kind:w.kind||"melee",magic:+it.magic||0,addAbility:true,mastery:w.mastery,
    bonusMisc:0,dmgParts:(w.parts&&w.parts.length?w.parts:[{d:w.dmg||"1d6",t:w.type||""}]).map(p=>({...p})),notes:"",itemId:it.id||it.name};
  if(w.kind==="ranged"){ /* auto-link matching ammunition */
    const key=/crossbow/i.test(it.name)?"bolt":/\bbow\b|longbow|shortbow/i.test(it.name)?"arrow":/sling/i.test(it.name)?"bullet":/blowgun/i.test(it.name)?"needle":null;
    if(key){const am=(c.inventory.items||[]).find(x=>x.cat==="Ammo"&&new RegExp(key,"i").test(x.name));
      if(am)atk.ammoId=am.id||am.name;}}
  c.attacks.push(atk);
  toast("⚔️ Attack added — Main tab"+(atk.ammoId?" (🏹 linked)":""));}
function filterItems(q){q=q.toLowerCase();$$("#itemList .li").forEach(el=>el.style.display=el.dataset.nm.includes(q)?"":"none");}
function qtyDelta(i,d){const c=cur(),it=c.inventory.items[i];if(!it)return;
  it.qty=Math.max(0,itemQty(it)+d);
  /* at zero you may remove it; keeping it leaves 0 (an empty quiver is still a quiver) */
  if(it.qty===0&&d<0&&confirm("Remove "+it.name+"?")){const msg=deleteItemAt(c,i);if(msg)toast(msg,6000);}
  touch();renderTab();}
/* Removes an item and everything that pointed at it, so nothing is left linked to a ghost:
   ammo links are cleared (the attack stays, without counting), a weapon's own attack is removed
   if you agree (otherwise it becomes a standalone attack), and "ask"-buff targets on it are dropped. */
function deleteItemAt(c,i,dropAttack){const it=c.inventory.items[i];if(!it)return "";
  const key=x=>x&&(x===it.id||x===it.name);
  c.inventory.items.splice(i,1);
  /* another item with the same name still answers to name links */
  const twin=c.inventory.items.some(o=>o.name===it.name);
  const notes=[];
  const own=c.attacks.filter(a=>key(a.itemId)&&!(twin&&a.itemId===it.name));
  if(own.length){
    const drop=dropAttack!==undefined?dropAttack:confirm("Also remove the attack "+own.map(a=>a.name).join(", ")+" made from "+it.name+"?\n(Cancel keeps it as a standalone attack.)");
    if(drop){c.attacks=c.attacks.filter(a=>!own.includes(a));notes.push(own.length+" attack"+(own.length>1?"s":"")+" removed");}
    else{own.forEach(a=>delete a.itemId);notes.push("its attack is now standalone");}}
  let am=0;c.attacks.forEach(a=>{if(key(a.ammoId)&&!(twin&&a.ammoId===it.name)){delete a.ammoId;am++;}});
  if(am)notes.push(am+" attack"+(am>1?"s":"")+" no longer use"+(am>1?"":"s")+" it as ammo");
  let bt=0;Object.keys(c.buffTargets||{}).forEach(k=>{const o=c.buffTargets[k];if(o&&o.k==="item"&&o.id===it.id){delete c.buffTargets[k];bt++;}});
  if(bt)notes.push(bt+" buff"+(bt>1?"s":"")+" lost "+(bt>1?"their":"its")+" target (switch "+(bt>1?"them":"it")+" off and on to pick another)");
  return "🗑️ "+esc(it.name)+" deleted"+(notes.length?" — "+notes.join("; ")+".":".");}
function deleteItemFromEditor(i){const c=cur();const msg=deleteItemAt(c,i);touch();closeModal();renderTab();if(msg)toast(msg,6000);}
function itCatUI(){const v=$("#it_cat").value;
  $("#it_armorBox").style.display=v==="Armor"?"":"none";
  $("#it_weaponBox").style.display=v==="Weapon"?"":"none";}
function editItem(i){const inv=cur().inventory;
  const it=i>=0?inv.items[i]:{name:"",cat:"Gear",qty:1,weight:"",cost:"",magic:0,needsAttune:false,equipped:false,attuned:false,desc:"",notes:"",effects:[]};
  const ar=it.armor||{base:10,dexCap:null},w=it.weapon||{dmg:"",type:"",kind:"melee",finesse:false};
  openModal(`<h2>${i>=0?"Edit":"New"} item ${XBTN}</h2>
   <label>Name</label><input id="it_name" value="${esc(it.name)}"><div class="spacer"></div>
   <div class="grid3">
    <div><label>Category</label><select id="it_cat" onchange="itCatUI()">${ITEM_CATS.map(k=>`<option ${it.cat===k?"selected":""}>${k}</option>`).join("")}</select></div>
    <div><label>Magic bonus (+N)</label><input id="it_magic" type="number" value="${it.magic||0}"></div>
    <div><label>Qty</label><input id="it_qty" type="number" min="0" value="${itemQty(it)}"></div></div>
   <div class="spacer"></div>
   <div id="it_armorBox" style="display:${it.cat==="Armor"?"":"none"}">
    <div class="grid3">
     <div><label>Base AC</label><input id="it_acBase" type="number" value="${ar.base??10}"></div>
     <div><label>Dex bonus</label><select id="it_acDex">
      <option value="full" ${ar.dexCap==null?"selected":""}>Full (light)</option>
      <option value="2" ${ar.dexCap===2?"selected":""}>Max +2 (medium)</option>
      <option value="0" ${ar.dexCap===0?"selected":""}>None (heavy)</option></select></div>
     <div><label>Str required</label><input id="it_acStr" type="number" value="${ar.strReq||0}"></div></div>
    <div class="spacer"></div></div>
   <div id="it_weaponBox" style="display:${it.cat==="Weapon"?"":"none"}">
    <label>Damage — one row per type (split damage)</label>
    <div id="it_wParts">${((w.parts&&w.parts.length?w.parts:[{d:w.dmg||"",t:w.type||""}])).map(dmgPartRow).join("")}</div>
    <button class="btn ghost small" onclick="$('#it_wParts').insertAdjacentHTML('beforeend',dmgPartRow())">＋ Add damage type</button>
    <div class="spacer"></div>
    <div class="row">
     <div><label>Kind</label><select id="it_wKind"><option value="melee" ${w.kind!=="ranged"?"selected":""}>Melee</option><option value="ranged" ${w.kind==="ranged"?"selected":""}>Ranged</option></select></div>
     <div><label>Mastery (2024)</label><select id="it_wMastery"><option value="">None</option>${Object.keys(MASTERIES).map(m=>`<option ${w.mastery===m?"selected":""}>${m}</option>`).join("")}</select></div></div>
    <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin-top:6px"><input type="checkbox" id="it_wFin" ${w.finesse?"checked":""}> Finesse (best of Str/Dex)</label>
    <div class="spacer"></div></div>
   <div class="grid2"><div><label>Weight (lb)</label><input id="it_w" type="number" step="0.1" value="${it.weight}"></div>
   <div><label>Cost</label><input id="it_cost" value="${esc(it.cost||"")}"></div></div>
   <div class="spacer"></div>
   <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px"><input type="checkbox" id="it_att" ${it.needsAttune?"checked":""}> Bonuses require attunement</label>
   <div class="spacer"></div>
   ${fxEditor(it.effects,"item")}
   <div class="spacer"></div><label>Description</label><textarea id="it_desc">${esc(it.desc||"")}</textarea>
   <div class="spacer"></div><label>Notes</label><input id="it_notes" value="${esc(it.notes||"")}">
   <div class="spacer"></div><div class="row">
   ${i>=0?`<button class="btn danger" onclick="deleteItemFromEditor(${i})">Delete</button>`:""}
   <button class="btn" onclick="saveItem(${i})">Save</button></div>`);}
function saveItem(i){const inv=cur().inventory;
  const old=i>=0?inv.items[i]:{};
  const cat=$("#it_cat").value;
  const it={id:old.id||uid(),name:$("#it_name").value.trim()||"Item",cat,qty:$("#it_qty").value.trim()===""?1:Math.max(0,Math.floor(+$("#it_qty").value||0)),
   magic:+$("#it_magic").value||0,needsAttune:$("#it_att").checked,
   weight:+$("#it_w").value||0,cost:$("#it_cost").value.trim(),
   equipped:old.equipped||false,attuned:old.attuned||false,
   effects:fxCollect(),desc:$("#it_desc").value,notes:$("#it_notes").value.trim()};
  if(cat==="Armor"){const dx=$("#it_acDex").value;
    it.armor={base:+$("#it_acBase").value||10,dexCap:dx==="full"?null:+dx,strReq:+$("#it_acStr").value||0};}
  if(cat==="Weapon"){
    const parts=$$("#it_wParts .dmgpart").map(r=>({d:r.querySelector(".dpD").value.trim(),t:r.querySelector(".dpT").value.trim()})).filter(p=>p.d);
    {const bad=dmgRowsBad(parts);if(bad){toast(bad,6000);return;}}
    it.weapon={parts:parts.length?parts:[{d:"1d6",t:""}],dmg:(parts[0]||{}).d||"1d6",type:(parts[0]||{}).t||"",
      kind:$("#it_wKind").value,finesse:$("#it_wFin").checked,mastery:$("#it_wMastery").value||undefined};}
  i>=0?inv.items[i]=it:inv.items.push(it);
  /* keep the linked attack in sync — match on id, falling back to the pre-edit name so
     items created before ids existed re-attach instead of silently orphaning their attack */
  const atk=cur().attacks.find(a=>a.itemId===it.id||(old.name&&a.itemId===old.name));
  if(atk){
    atk.itemId=it.id;
    if(old.name&&atk.name===old.name)atk.name=it.name; /* renaming the item renames its attack */
    if(it.weapon){atk.magic=it.magic;atk.kind=it.weapon.kind;atk.mastery=it.weapon.mastery;
      atk.dmgParts=it.weapon.parts.map(p=>({...p}));}}
  touch();closeModal();renderTab();}
