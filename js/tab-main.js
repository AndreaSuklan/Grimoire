/* Grimoire — Main tab: abilities, HP, attacks, healing, allies and summons, damage, death saves, rests, defenses.
   A classic script sharing globals with the others; index.html loads them in order. */
"use strict";
/* ================== MAIN TAB ================== */
function renderMain(){const c=cur();const pb=profBonus(c);
  const nextXp=totalLevel(c)<20?XP_THRESHOLDS[totalLevel(c)]:null;
  const mhp=maxHP(c);
  const hpPend=hpPending.t==="c"?hpPending.d:0;
  const hpPct=Math.max(0,Math.min(100,100*c.hp.current/Math.max(1,mhp)));
  $("#scr-main").innerHTML=`
  <div class="card">
    <div class="abl-grid">${ABILITIES.map(a=>{const eff=abl(c,a);return `
      <div class="abl" onclick="d20Roll('${ABL_NAMES[a]} check',${ablCheckMod(c,a)},'',{kind:'check',ab:'${a}'})" oncontextmenu="event.preventDefault();explainCheck('${a}')">
        <div class="a-name">${a}</div><div class="a-mod">${fmt(ablCheckMod(c,a))}</div>
        <div class="a-score">${eff}${eff!==c.abilities[a]?`<span style="color:var(--gold)" title="base ${c.abilities[a]} + bonuses">*</span>`:""}${ablCheckMod(c,a)!==amod(c,a)?` <span style="color:var(--gold)" title="The big number is your ${ABL_NAMES[a]} CHECK modifier (what tapping rolls). Your plain ${ABL_NAMES[a]} modifier — used for damage, spell DCs and attacks — is still ${fmt(amod(c,a))}.">(${fmt(amod(c,a))})</span>`:""}</div></div>`;}).join("")}
    </div>
    <div class="dim center" style="margin-top:8px">Tap to roll an ability check${ABILITIES.some(a=>ablCheckMod(c,a)!==amod(c,a))?' · <span style="color:var(--gold)">(+n)</span> = plain modifier, still used for damage & DCs':""} · <button class="pill" onclick="checksInfo()">ⓘ Breakdown</button> <button class="pill" onclick="editAbilities()">Edit scores</button></div>
  </div>

  <div class="card">
    <div class="row" style="align-items:stretch">
      <div class="statbox" onclick="d20Roll('Initiative',${initMod(c)})"><div class="v">${fmt(initMod(c))}</div><div class="l">Initiative 🎲 <span onclick="event.stopPropagation();explainInit()" style="cursor:pointer">ⓘ</span></div></div>
      <div class="statbox" onclick="explainAC()"><div class="v">${acVal(c)}</div><div class="l">Armor Class ⓘ</div></div>
      <div class="statbox" onclick="explainSpeed()"><div class="v">${speedVal(c)}</div><div class="l">Speed ⓘ</div></div>
      <div class="statbox" onclick="toggleInspiration()"><div class="v">${c.inspiration?"⭐":"—"}</div><div class="l">Inspiration</div></div>
    </div>
  </div>

  <div class="card">
    <div class="section-head"><h2 style="margin:0">🔆 Active effects</h2>
      ${c.concentration?`<button class="pill on" onclick="dropConcentration()" title="tap to drop">🧠 ${esc(c.concentration)} ✕</button>`:'<span class="dim">buffs & concentration</span>'}</div>
    <div class="cond-grid">${allBuffs(c).map(b=>`<button class="pill ${buffOn(c,b.name)?"on":""}" title="${esc(b.note||"")}" onclick="toggleBuff('${jstr(b.name)}')">${esc(b.ic||"🔆")} ${esc(b.name)}</button>`).join("")}
      <button class="pill" onclick="editCustomBuff(-1)">＋ Custom</button>${(c.customBuffs||[]).length?`<button class="pill" onclick="customBuffsModal()" title="edit or delete your custom buffs">✏️ Edit custom</button>`:""}</div>
    ${(c.activeBuffs||[]).length?`<div class="dim" style="margin-top:6px">${c.activeBuffs.map(bn=>{const b=allBuffs(c).find(x=>x.name===bn);const tg=(c.buffTargets||{})[bn];return b?esc(b.name)+(tg?" → "+esc(scopeLabel(c,tg)):"")+(b.note?": "+esc(b.note):""):"";}).filter(Boolean).join(" · ")}</div>`:""}
  </div>

  <div class="card">
    <div class="section-head"><h2 style="margin:0">Hit Points</h2>
      <button class="pill" onclick="explainHP()">${hpLevelsMissing(c)?`<span class="warn">⚠️ ${hpLevelsMissing(c)} level${hpLevelsMissing(c)>1?"s":""} without HP</span>`:"Edit ⓘ"}</button></div>
    <div class="hp-wrap">
      <button class="stepbtn" onclick="tallyHp('c',-1)">−</button>
      <div style="flex:1">
        <div class="hp-num">${c.hp.current}<span class="mx"> / ${mhp}</span>${c.hp.temp?` <span style="font-size:15px;color:var(--blue)">+${c.hp.temp}</span>`:""}</div>
        <div class="hpbar"><div style="width:${hpPct}%;background:${hpPct>50?"var(--green)":hpPct>25?"var(--gold)":"var(--red)"}"></div></div>
      </div>
      <button class="stepbtn" onclick="tallyHp('c',1)">＋</button>
    </div>
    ${hpPend?`<div class="row" style="margin-top:8px;align-items:center">
      <div style="flex:1;text-align:center;font-weight:800;font-size:18px;color:${hpPend<0?"var(--red)":"var(--green)"}">${fmt(hpPend)} <span class="dim" style="font-weight:400">→ ${previewHp(c,hpPend)} HP</span></div>
      <button class="btn small" style="flex:none" onclick="commitHp()">Apply</button>
      <button class="btn ghost small" style="flex:none" onclick="cancelHp()">Cancel</button></div>`:""}
    <div class="row" style="margin-top:10px">
      <button class="btn ghost small" onclick="damagePrompt()">Damage…</button>
      <button class="btn ghost small" onclick="hpPrompt(1)">Heal…</button>
      <button class="btn ghost small" onclick="tempHpPrompt()">Temp HP…</button>
    </div>
    ${c.hp.current<=0?`<hr><div class="row" style="align-items:center">
      <div><div class="dim">Death saves — successes</div><div class="death-dots">${[1,2,3].map(i=>`<div class="ddot ${c.deathSaves.s>=i?"s":""}" onclick="setDeath('s',${i})"></div>`).join("")}</div></div>
      <div><div class="dim">failures</div><div class="death-dots">${[1,2,3].map(i=>`<div class="ddot ${c.deathSaves.f>=i?"f":""}" onclick="setDeath('f',${i})"></div>`).join("")}</div></div>
      <button class="btn ghost small" style="flex:none" onclick="rollDeathSave()">🎲</button></div>`:""}
  </div>

  <div class="card">
    <div class="section-head"><h2 style="margin:0">Hit Dice & Rest</h2>
      <span class="dim">${hitDicePools(c).map(p=>(p.total-p.used)+"/"+p.total+" "+p.die).join(" · ")}</span></div>
    ${hitDicePools(c).map(p=>`<div class="pips">${hitDicePools(c).length>1?`<span class="dim" style="min-width:34px">${p.die}</span>`:""}${Array.from({length:p.total},(_,i)=>`<div class="pip ${i<p.used?"used":"full"}" onclick="toggleHitDie('${p.die}',${i})"></div>`).join("")}</div>`).join("")}
    <div class="row" style="margin-top:12px">
      <button class="btn ghost" onclick="spendHitDie()">🎲 Spend hit die</button>
      <button class="btn ghost" onclick="shortRest()">🌙 Short rest</button>
      <button class="btn gold" onclick="longRest()">☀️ Long rest</button>
    </div>
  </div>

  <div class="card">
    <div class="section-head"><h2 style="margin:0">Conditions <span onclick="conditionsInfo()" style="cursor:pointer;font-size:14px">ⓘ</span></h2>
      <span class="dim">Exhaustion <select style="width:auto;padding:4px 8px" onchange="cur().exhaustion=+this.value;touch();renderTab()">${[0,1,2,3,4,5,6].map(x=>`<option ${c.exhaustion===x?"selected":""}>${x}</option>`).join("")}</select></span></div>
    <div class="cond-grid">${CONDITIONS.map(cd=>`<button class="pill ${c.conditions.includes(cd)?"on":""}" onclick="toggleCondition('${cd}')">${cd}</button>`).join("")}</div>
    ${c.exhaustion?`<div class="dim" style="margin-top:8px">${c.edition==="2024"
      ? `😵 <b>Exhaustion ${c.exhaustion}</b> — applied automatically: ${fmt(-2*c.exhaustion)} to every d20 test, ${fmt(-5*c.exhaustion)} ft speed.${c.exhaustion>=6?' <span class="warn">Level 6 is death.</span>':""}`
      : `😵 <b>Exhaustion ${c.exhaustion}</b> (2014) — a ladder of conditions, so it is not added to your totals. You'll be warned when you roll: ${[c.exhaustion>=1?"disadvantage on ability checks":"",c.exhaustion>=2?"speed halved":"",c.exhaustion>=3?"disadvantage on attacks & saves":"",c.exhaustion>=4?"HP maximum halved":"",c.exhaustion>=5?"speed 0":"",c.exhaustion>=6?"death":""].filter(Boolean).join(" · ")}`}</div>`:""}
    ${(c.conditions||[]).length?`<div class="dim" style="margin-top:6px">Active conditions colour your rolls automatically — tap ⓘ above for what each one does.</div>`:""}
  </div>

  <div class="card">
    <div class="section-head" onclick="defsOpen=!defsOpen;renderTab()" style="cursor:pointer;margin-bottom:${defsOpen?"10px":"0"}">
      <h2 style="margin:0">${defsOpen?"▾":"▸"} Resistances & Immunities ${defCount(c)?`<span class="tag">${defCount(c)}</span>`:""}</h2>
      ${defsOpen?`<button class="pill" onclick="event.stopPropagation();editDefenses()">Edit</button>`:""}
    </div>
    ${defsOpen?(defSummary(c)||'<div class="empty" style="padding:6px">None — tap Edit to set damage resistances, immunities, vulnerabilities and condition immunities</div>'):""}
  </div>

  <div class="card">
    <div class="section-head"><h2 style="margin:0">Attacks</h2><button class="pill" onclick="editAttack(-1)">＋ Add</button></div>
    <div>${c.attacks.length?c.attacks.map((a,i)=>{
      const hit=attackBonus(c,a);
      const am=ammoItem(c,a);
      return `<div class="li"><div class="li-head">
        <div class="li-title" onclick="explainAttack(${i})" style="cursor:pointer">${esc(a.name)} <span class="tag">${atkKindLabel(a)}</span>${a.mastery?`<span class="tag" style="color:var(--accent2);border-color:var(--accent2)" title="${esc(MASTERIES[a.mastery]||"")}">${esc(a.mastery)}</span>`:""}
          <div class="li-sub">${attackDmgLabel(c,a)} ${spellOutcomeShort(a)?"· "+esc(spellOutcomeShort(a)):""} ${a.notes?"· "+esc(a.notes):""}${am?` · 🏹 ${+am.qty||0} ${esc(am.name)}`:""}${featUsesTxt(c,linkedFeature(c,a))?" · "+featUsesTxt(c,linkedFeature(c,a)):""}</div></div>
        <button class="btn ghost small" onclick="rollAttackHit(${i})">${isSaveAtk(a)||isAutoAtk(a)?attackHitLabel(c,a):fmt(hit)}</button>
        ${(a.dmgParts||[]).length?`<button class="btn ghost small" onclick="rollAttackDamage(${i})">DMG</button>`:""}
        ${(a.dmgParts||[]).length&&!isSaveAtk(a)&&!isAutoAtk(a)?`<button class="iconbtn" title="Critical hit, Smite, Sneak Attack" onclick="extrasModal(${i})">💥</button>`:""}
        <button class="iconbtn" onclick="editAttack(${i})">✏️</button>
      </div></div>`;}).join(""):'<div class="empty">No attacks yet — add manually or equip a weapon in Items</div>'}</div>
  </div>

  <div class="card">
    <div class="section-head"><h2 style="margin:0">Healing</h2><button class="pill" onclick="editHeal(-1)">＋ Add</button></div>
    <div>${(c.heals||[]).length?c.heals.map((h,i)=>{const ft=linkedFeature(c,h),sp=linkedHealSpell(c,h);
      return `<div class="li"><div class="li-head">
        <div class="li-title" onclick="explainHeal(${i})" style="cursor:pointer">${esc(h.name)} ${ft?'<span class="tag">ability</span>':sp||h.spellLevel?'<span class="tag">spell</span>':""}
          <div class="li-sub">${healLabel(c,h)}${h.notes?" · "+esc(h.notes):""}${featUsesTxt(c,ft)?" · "+featUsesTxt(c,ft):""}</div></div>
        <button class="btn ghost small" onclick="rollHeal(${i})">💚</button>
        <button class="iconbtn" onclick="editHeal(${i})">✏️</button>
      </div></div>`;}).join(""):'<div class="empty">No healing yet — add it here, or use 💚 on a feature or a spell</div>'}</div>
  </div>

  <div class="card">
    <div class="section-head" onclick="detOpen=!detOpen;renderTab()" style="cursor:pointer;margin-bottom:${detOpen?"10px":"0"}">
      <h2 style="margin:0">${detOpen?"▾":"▸"} Details & flavour</h2>
      ${detOpen?`<span class="dim">${esc(c.details.size||"")}</span>`:""}
    </div>
    ${detOpen?`
    <div class="grid2">
      <div><label>Size</label><select onchange="cur().details.size=this.value;touch()">${["Tiny","Small","Medium","Large","Huge","Gargantuan"].map(s=>`<option ${c.details.size===s?"selected":""}>${s}</option>`).join("")}</select></div>
      <div><label>Height</label><input value="${esc(c.details.height)}" onchange="cur().details.height=this.value;touch()" placeholder="e.g. 5'9&quot; / 175 cm"></div>
    </div><div class="spacer"></div>
    <div class="grid3">
      <div><label>Weight</label><input value="${esc(c.details.weight)}" onchange="cur().details.weight=this.value;touch()"></div>
      <div><label>Age</label><input value="${esc(c.details.age)}" onchange="cur().details.age=this.value;touch()"></div>
      <div><label>Eyes</label><input value="${esc(c.details.eyes)}" onchange="cur().details.eyes=this.value;touch()"></div>
    </div><div class="spacer"></div>
    <div class="grid2">
      <div><label>Hair</label><input value="${esc(c.details.hair)}" onchange="cur().details.hair=this.value;touch()"></div>
      <div><label>Skin</label><input value="${esc(c.details.skin)}" onchange="cur().details.skin=this.value;touch()"></div>
    </div><div class="spacer"></div>
    <label>Flavour — appearance, personality, quirks</label>
    <textarea onchange="cur().details.flavor=this.value;touch()">${esc(c.details.flavor)}</textarea>`:""}
  </div>

  ${nextXp!==null?`<p class="dim center">XP ${c.xp||0} / ${nextXp} for level ${totalLevel(c)+1}</p>`:""}`;}
/* ================== ABILITY ATTACKS & HEALING (linked to features / spells) ==================
   A damaging feature (Holy Breath, Breath Weapon) gets an "ability" attack on Main → Attacks; a feature or spell that
   heals gets an entry in Main → Healing. Both link by the feature's id (spells: by name, like spell attacks).
   The feature's own uses are the only counter: Use on the feature spends one and opens what it does. The plain roll
   buttons on Main never spend anything. Non-damaging features stay on the Features tab only. */
/* "more dice at levels 5 (2d10), 11 (3d10), and 17" · "+1d6 at levels 6/11/16" → [5,11,17] / [6,11,16] */
function guessTiers(txt){const m=/(?:increases?|\+\s*\d*d\d+)[^.;]*?\blevels?\s+([^.;]*)/i.exec(String(txt||""));if(!m)return [];
  return sanitizeTiers((m[1].replace(/\(?\d*d\d+\)?/gi," ").match(/\b\d{1,2}\b/g))||[]);}
const ABL_WORD=/(strength|dexterity|constitution|intelligence|wisdom|charisma|str|dex|con|int|wis|cha)\b/i;
/* Best guess at a feature's attack from its text — always shown in the editor to confirm, never saved silently. */
function guessFeatureAttack(c,f){const txt=String(f.desc||"");
  const a={name:f.name,kind:"ability",ability:"none",proficient:true,addAbility:false,bonusMisc:0,dmgParts:[],notes:"",
    featId:featKey(f),_guessed:true};
  const sv=/\b(strength|dexterity|constitution|intelligence|wisdom|charisma) saving throw/i.exec(txt);
  if(sv){a.save=sv[1].slice(0,3).toLowerCase();a.onSave=/half as much damage|half damage|damage is halved|for half/i.test(txt)?"half":"none";}
  const dc=new RegExp("DC\\s*(?:=|equals|of)?\\s*8\\s*(?:\\+|plus)\\s*(?:your\\s*)?"+ABL_WORD.source,"i").exec(txt);
  if(dc){a.ability=dc[1].slice(0,3).toLowerCase();a.proficient=/proficiency|\bprof\b/i.test(txt.slice(dc.index,dc.index+90));}
  const seen=new Set();const re=/(\d+d\d+(?:\s*\+\s*\d+)?)\s+(acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder) damage/gi;let m;
  while((m=re.exec(txt))!==null){const t=m[2].toLowerCase();if(seen.has(t))continue;seen.add(t);a.dmgParts.push({d:m[1].replace(/\s+/g,""),t});}
  if(!a.dmgParts.length){const d=/(\d+d\d+)/i.exec(txt);if(d)a.dmgParts.push({d:d[1],t:""});}
  const tiers=guessTiers(txt);if(tiers.length)a.tiers=tiers;
  const cd=new RegExp("\\b(?:is|be|becomes|become|are|falls?|knocked) (?:also )?("+CONDITIONS.join("|")+")\\b","i").exec(txt);
  if(cd)a.cond=CONDITIONS.find(x=>x.toLowerCase()===cd[1].toLowerCase());
  const area=/(\d+)[- ](?:foot|feet|ft\.?)[- ](cone|line|radius|sphere|cube|emanation)/i.exec(txt);
  if(area)a.notes=area[1]+" ft "+area[2].toLowerCase();
  if(!a.dmgParts.length)a.dmgParts=[{d:"",t:""}];
  return a;}
function guessFeatureHeal(c,f){const txt=String(f.desc||"");
  const h={name:f.name,amt:"",featId:featKey(f),_guessed:true};
  const m=/regains?\s+(\d+d\d+(?:\s*\+\s*\d+)?)\s+hit points/i.exec(txt);if(m)h.amt=m[1].replace(/\s+/g,"");
  if(/temporary hit points/i.test(txt)&&!m){const t=/(\d+d\d+(?:\s*\+\s*\d+)?)\s+temporary hit points/i.exec(txt);if(t){h.amt=t[1].replace(/\s+/g,"");h.temp=true;}}
  if(/heal\w*[^.]*increase|both the damage and the healing/i.test(txt)){const tiers=guessTiers(txt);if(tiers.length)h.tiers=tiers;}
  return h;}
function guessSpellHeal(c,s){const txt=String(s.desc||"")+"\n"+String(s.higher||"");
  const h={name:s.name,amt:"",spellRef:spellKey(s),spellLevel:+s.level||undefined,_guessed:true};
  const m=/regains?\s+(?:a number of )?(?:hit points equal to )?(\d+d\d+)/i.exec(txt);
  if(m)h.amt=m[1]+(/\+\s*your spellcasting ability modifier|plus your spellcasting ability modifier/i.test(txt)&&c.spellcasting.ability?"+"+c.spellcasting.ability:"");
  const up=/(?:healing|hit points)[^.]*increases? by (\d+d\d+) for each (?:spell )?slot level above/i.exec(txt);if(up)h.up=up[1];
  return h;}
function setupFeatureAttack(fi){const c=cur();const f=c.features[fi];if(!f)return;
  const ai=featAttackIndex(c,f);if(ai>=0){editAttack(ai);return;}
  _atkDraft=guessFeatureAttack(c,f);editAttack(-1);}
function setupFeatureHeal(fi){const c=cur();const f=c.features[fi];if(!f)return;
  const hi=featHealIndex(c,f);if(hi>=0){editHeal(hi);return;}
  _healDraft=guessFeatureHeal(c,f);editHeal(-1);}
function setupSpellHeal(si){const c=cur();const s=c.spellcasting.spells[si];if(!s)return;
  const hi=spellHealIndex(c,s);if(hi>=0){editHeal(hi);return;}
  _healDraft=guessSpellHeal(c,s);editHeal(-1);}
/* After Use on a feature: show what it does (attack first, its healing inside the same window) */
function openFeatureUse(c,f){const ai=featAttackIndex(c,f),hi=featHealIndex(c,f);
  if(ai>=0)explainAttack(ai,undefined,"use");else if(hi>=0)explainHeal(hi,undefined,"use");}
/* The feature's attack / healing on its card (visible while the card is closed); tap for the breakdown */
function featLinkLines(c,f){const ai=featAttackIndex(c,f),hi=featHealIndex(c,f);let h="";
  if(ai>=0){const a=c.attacks[ai];const dmg=attackDmgLabel(c,a,true);
    h+=`<div style="color:var(--accent2);cursor:pointer;margin-top:2px" title="Attack: tap for DC / to hit and damage" onclick="event.stopPropagation();explainAttack(${ai})">⚔️ ${esc(attackHitLabel(c,a))}${dmg?" · "+dmg:""}${isSaveAtk(a)&&a.onSave==="half"?" · half on save":""}</div>`;}
  if(hi>=0)h+=`<div style="color:var(--green);cursor:pointer;margin-top:2px" title="Healing: tap for the breakdown" onclick="event.stopPropagation();explainHeal(${hi})">💚 ${healLabel(c,c.heals[hi])}</div>`;
  return h;}
/* ---- healing math ---- */
function linkedHealSpell(c,h){return h&&h.spellRef?spellByRef(c,h.spellRef):null;}
function healSpellLevel(c,h){const s=linkedHealSpell(c,h);return Math.max(0,Math.min(9,Math.floor(s?(+s.level||0):(+h.spellLevel||0))));}
/* add n dice of size S: grows a matching die already in the expression ("1d4+wis" + 1d4 → "2d4+wis"), else appends */
function growDice(expr,up,n){if(!up||!(n>0))return expr;const u=DIE_RE.exec(up);if(!u)return expr;
  const k=(+u[1]||1)*n;let done=false;
  const out=String(expr||"").replace(new RegExp("(\\d*)d"+u[2]+"(?!\\d)","i"),(m,q)=>{done=true;return ((+q||1)+k)+"d"+u[2];});
  return done?out:(expr?expr+"+":"")+k+"d"+u[2];}
function healCtx(c,h){const sp=linkedHealSpell(c,h);
  return {atk:true,heal:true,ab:null,dt:[],itemId:null,spell:sp?sp.name:null,cantrip:sp?(+sp.level||0)===0:false,
    school:sp&&sp.school?String(sp.school).toLowerCase().trim():null};}
function healPlan(c,h,lvl){let d=h.amt||"";const base=healSpellLevel(c,h);
  const L=base>0?Math.max(base,Math.min(9,Math.floor(+lvl||base))):0;const above=L-base;
  const steps=h.spellRef||h.spellLevel?0:tierSteps(c,h.tiers);
  d=addTierDice(d,steps);if(above>0&&h.up)d=growDice(d,h.up,above);
  return {d,base,lvl:L,above,steps};}
function healFlat(c,h,plan){const r=parseDmg(c,plan.d);return r.num+r.terms.reduce((s,t)=>s+t.v,0)+bonusFor(c,"heal",healCtx(c,h));}
function healLabel(c,h,lvl){const plan=healPlan(c,h,lvl);const r=parseDmg(c,plan.d);const f=healFlat(c,h,plan);
  const txt=r.diceOnly?r.diceOnly+(f?fmt(f):""):String(f);
  return esc(txt)+(r.bad.length?" ⚠️":"")+(h.temp?" temp HP":" HP");}
function healBreakdown(c,h,lvl){const plan=healPlan(c,h,lvl);const rows=[];const r=parseDmg(c,h.amt||"");
  if(r.dice)rows.push(["Dice",r.dice]);
  r.terms.forEach(t=>rows.push([esc(t.label),t.v]));
  if(r.bad.length)rows.push(["⚠️ Not understood, ignored: "+esc(r.bad.join(", "))+" — edit the healing","—"]);
  if(plan.steps>0)rows.push(["Character level "+totalLevel(c)+" (more dice at "+h.tiers.join(", ")+")","+"+plan.steps+" di"+(plan.steps>1?"ce":"e")]);
  if(plan.above>0&&h.up)rows.push(["Upcast: level "+plan.lvl+" slot (+"+plan.above+")","+"+scaleDice(h.up,plan.above)]);
  bonusDetail(c,"heal",healCtx(c,h)).forEach(b=>rows.push([esc(b.src),b.v]));
  return {rows,total:healLabel(c,h,lvl),plan};}
function healSection(c,hi,lvl){const h=c.heals[hi];if(!h)return "";const b=healBreakdown(c,h,lvl);
  return `<h3 style="margin:12px 0 4px">💚 ${h.temp?"Temporary hit points":"Healing"}</h3>${fxRows(b.rows)}
   <div class="skrow" style="border-top:2px solid var(--line)"><div class="nm"><b>Total</b></div><div class="md" style="cursor:default">${b.total}</div></div>
   ${h.notes?`<p class="dim">${esc(h.notes)}</p>`:""}
   <div class="row" style="margin-top:8px"><button class="btn ghost" onclick="closeModal();rollHeal(${hi},${b.plan.lvl||0})">🎲 Roll ${h.temp?"temp HP":"healing"}</button></div>`;}
function explainHeal(hi,lvl,cast){const c=cur();const h=c.heals[hi];if(!h)return;const plan=healPlan(c,h,lvl);
  const ft=linkedFeature(c,h);const fi=ft?c.features.indexOf(ft):-1;const fu=featUsesTxt(c,ft);const sp=linkedHealSpell(c,h);
  const lvPills=plan.base>0&&h.up?`<div class="filter-pills" style="margin-top:6px">${Array.from({length:10-plan.base},(_,k)=>plan.base+k).map(l=>
    `<button class="pill ${l===plan.lvl?"on":""}" onclick="explainHeal(${hi},${l})">Lv ${l}</button>`).join("")}</div>
    <div class="dim">Slot level — changes the healing shown and rolled here, spends nothing.</div>`:"";
  openModal(`<h2>${esc(h.name)} ${XBTN}</h2>
   <div class="dim">${ft?"🔗 "+esc(ft.name)+" (Features)":sp?"🔗 "+esc(sp.name)+" (Spells tab)":h.featId||h.spellRef?"⚠️ no longer linked":"Not linked"}${cast==="use"?" · ✨ 1 use spent":cast?` · ✨ cast with a level ${plan.lvl} slot`:""}${fu?" · "+fu+" left":""}</div>
   ${lvPills}<div class="brk">${healSection(c,hi,lvl)}</div>
   ${fu&&cast!=="use"?`<div class="row" style="margin-top:8px"><button class="btn" onclick="useFeature(${fi})">✨ Use</button></div>`:""}
   <p class="dim" style="margin-top:10px">Bonuses to healing come from features, items and active effects with the target “Healing you give”.</p>`);}
function applyTempHP(n){const c=cur();if(!c)return 0;n=Math.max(0,Math.floor(+n||0));
  if(n<=(+c.hp.temp||0)){toast("🛡️ You keep your "+(+c.hp.temp||0)+" temp HP — temporary hit points don't stack");return 0;}
  c.hp.temp=n;touch();renderTab();toast("🛡️ You now have "+n+" temp HP");return n;}
function rollHeal(hi,lvl){const c=cur();const h=c.heals[hi];if(!h)return 0;
  const plan=healPlan(c,h,lvl);const pr=parseDmg(c,plan.d);
  if(!pr.diceOnly&&!healFlat(c,h,plan)){toast("No healing amount set");return 0;}
  const r=(pr.diceOnly&&rollExpr(pr.diceOnly))||{total:0,detail:""};const flat=healFlat(c,h,plan);
  const total=Math.max(0,r.total+flat);const lvTxt=plan.above>0?" (level "+plan.lvl+")":"";
  logRoll(h.name+(h.temp?" temp HP":" healing")+lvTxt,total,r.detail);
  toast(`<div><b>💚 ${esc(h.name)}${lvTxt}</b></div>${bigHtml(total)}
    <div class="dim">${esc(r.detail)}${flat?" "+fmt(flat):""}</div>
    <div class="dice-adv">${h.temp?`<button class="pill on" onclick="applyTempHP(${total})">🛡️ Temp HP to me</button>`
      :`<button class="pill on" onclick="applyHealing(${total});toast('💚 You regain ${total} HP')">💚 Heal me</button>`}
      <button class="pill" onclick="toast('${h.temp?"Temp HP":"Healing"} given to someone else')">Someone else</button></div>`,9000);
  return total;}
/* ---- Healing editor ---- */
let _healDraft=null;
function editHeal(i){const c=cur();const h=i>=0?c.heals[i]:(_healDraft||{name:"",amt:""});const guessed=i<0&&_healDraft&&_healDraft._guessed;_healDraft=null;
  const feats=c.features||[],spells=(c.spellcasting.spells||[]);
  const hsp=h.spellRef?spellByRef(c,h.spellRef):null;
  const link=h.featId?"f:"+h.featId:hsp?"s:"+spellKey(hsp):h.spellRef?"s:?":"";
  const lost=link&&!(h.featId?featById(c,h.featId):hsp);
  openModal(`<h2>${i>=0?"Edit":"New"} healing ${XBTN}</h2>
   ${guessed?`<p class="dim" style="margin-top:0">✨ Filled in from the text — check the amount and the scaling before saving.</p>`:""}
   <label>Name</label><input id="hlName" value="${esc(h.name)}"><div class="spacer"></div>
   <label>Linked to</label><select id="hlLink" onchange="healEdShow()"><option value="">Not linked</option>
    ${feats.length?`<optgroup label="Features (Use spends its uses)">${feats.map(f=>`<option value="f:${esc(featKey(f))}" ${link==="f:"+f.id?"selected":""}>${esc(f.name)}</option>`).join("")}</optgroup>`:""}
    ${spells.length?`<optgroup label="Spells (Cast spends a slot)">${spells.map(s=>`<option value="s:${esc(spellKey(s))}" data-lv="${+s.level||0}" ${link==="s:"+s.id?"selected":""}>${esc(s.name)} (${s.level?"lv "+s.level:"cantrip"})</option>`).join("")}</optgroup>`:""}
    ${lost?`<option value="" selected>⚠️ ${esc(h.featId?"its feature":"its spell")} — no longer on your sheet</option>`:""}</select>
   <div class="spacer"></div>
   <div class="grid2">
    <div><label>Amount</label><input id="hlAmt" value="${esc(h.amt||"")}" placeholder="1d10, 1d4+wis, level*5…"></div>
    <div style="display:flex;align-items:flex-end;padding-bottom:4px"><label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin:0">
      <input type="checkbox" id="hlTemp" ${h.temp?"checked":""}> Gives temporary HP instead</label></div></div>
   <div class="spacer"></div>
   <div class="hlTierBox"><label>One more die at character levels</label><input id="hlTiers" value="${esc((h.tiers||[]).join(", "))}" placeholder="e.g. 5, 11, 17 — empty = doesn't scale"></div>
   <div class="hlUpBox"><label>Upcast: + dice per slot level above the spell's level</label><input id="hlUp" value="${esc(h.up||"")}" placeholder="e.g. 1d8"></div>
   <div class="spacer"></div><label>Notes</label><input id="hlNotes" value="${esc(h.notes||"")}" placeholder="e.g. creatures of your choice in the cone">
   <div class="spacer"></div><div class="row">
   ${i>=0?`<button class="btn danger" onclick="cur().heals.splice(${i},1);touch();closeModal();renderTab()">Delete</button>`:""}
   <button class="btn" onclick="saveHeal(${i})">Save</button></div>`);
  healEdShow();}
function healEdShow(){const sel=$("#hlLink");if(!sel)return;const v=sel.value;const opt=sel.selectedOptions[0];
  const sp=v.startsWith("s:");const lv=sp?+(opt&&opt.dataset.lv||0):0;
  $(".hlTierBox").style.display=sp?"none":"";$(".hlUpBox").style.display=sp&&lv>0?"":"none";}
function saveHeal(i){const c=cur();const old=i>=0?c.heals[i]:{};
  const h={name:$("#hlName").value.trim()||"Healing",amt:$("#hlAmt").value.trim(),notes:$("#hlNotes").value.trim()||undefined};
  if($("#hlTemp").checked)h.temp=true;
  if(!h.amt){toast("⚠️ Set how much it heals (e.g. 1d10)");return;}
  {const bad=dmgRowsBad([{d:h.amt}]);if(bad){toast(bad.replace("Damage not understood","Amount not understood"),6000);return;}}
  const v=$("#hlLink").value;
  if(v.startsWith("f:")){const f=featById(c,v.slice(2));if(f){const o=featHealIndex(c,f);
      if(o>=0&&o!==i){toast("⚠️ "+esc(f.name)+" already has a healing entry — edit that one instead");return;}h.featId=f.id;}}
  else if(v.startsWith("s:")){const s=(c.spellcasting.spells||[]).find(x=>x.id===v.slice(2));if(s){const o=spellHealIndex(c,s);
      if(o>=0&&o!==i){toast("⚠️ "+esc(s.name)+" already has a healing entry — edit that one instead");return;}
      h.spellRef=spellKey(s);if(+s.level>0)h.spellLevel=+s.level;}}
  else if(old.spellLevel&&!v&&old.spellRef===undefined)h.spellLevel=old.spellLevel; /* kept from a removed spell */
  if(h.spellRef||h.spellLevel){const u=$("#hlUp").value.trim();
    if(u){if(DIE_RE.test(u))h.up=u.replace(/\s+/g,"");else toast("⚠️ Upcast dice must look like 1d8 — ignored “"+esc(u)+"”",4500);}}
  else{const t=sanitizeTiers($("#hlTiers").value);if(t.length)h.tiers=t;}
  sanitizeHeal(h);
  i>=0?c.heals[i]=h:c.heals.push(h);touch();closeModal();renderTab();}
/* ================== COMPANIONS / FAMILIARS / SUMMONS / FORMS ================== */
const COMP_KINDS={
 companion:{ic:"🐺",label:"Companions",one:"Companion",hint:"beast companions, mounts, hirelings"},
 familiar:{ic:"🦉",label:"Familiars",one:"Familiar",hint:"Find Familiar, Pact of the Chain"},
 summon:{ic:"✨",label:"Summons",one:"Summon",hint:"conjured creatures — usually concentration"},
 form:{ic:"🐻",label:"Forms",one:"Form",hint:"Wild Shape, Polymorph, alternate shapes"}};
const COMP_ORDER=["companion","familiar","summon","form"];
function compKind(p){return COMP_KINDS[p.kind]?p.kind:"companion";}
function compActive(p){return p.active!==false;}
function renderComp(){const c=cur();
  const list=(c.companions||[]).map((p,i)=>[p,i]);
  const live=list.filter(([p])=>compActive(p)).length;
  const concSummons=list.filter(([p])=>p.conc&&compActive(p)).length;
  const groups=COMP_ORDER.map(k=>[k,list.filter(([p])=>compKind(p)===k)]).filter(([,g])=>g.length);
  $("#scr-comp").innerHTML=`
  <div class="card">
    <div class="section-head"><h2 style="margin:0">🐾 Allies & forms</h2>
      <button class="pill" onclick="compEditor(-1)">＋ Add</button></div>
    <div class="dim">${list.length?`${live} active of ${list.length}`:"Nothing summoned yet"}${c.concentration?` · 🧠 concentrating on <b>${esc(c.concentration)}</b>`:""}</div>
    ${concSummons?`<div class="spacer"></div><button class="btn ghost small" style="width:100%" onclick="dropConcentration()">🧠 Drop concentration — dismisses ${concSummons} summon${concSummons>1?"s":""}</button>`:""}
  </div>
  ${groups.length?groups.map(([k,g])=>`
   <div class="card">
    <h2 style="margin:0">${COMP_KINDS[k].ic} ${COMP_KINDS[k].label}</h2>
    <div class="dim" style="margin:2px 0 10px">${COMP_KINDS[k].hint}</div>
    ${g.map(([p,i])=>compCard(c,p,i)).join("")}
   </div>`).join("")
  :`<div class="card"><div class="empty">Beast companions, familiars, conjured creatures and Wild Shape forms live here — each with its own HP, AC and attack rolls.<div class="spacer"></div>
     ${COMP_ORDER.map(k=>`<div style="margin:4px 0">${COMP_KINDS[k].ic} <b>${COMP_KINDS[k].one}</b> — ${COMP_KINDS[k].hint}</div>`).join("")}</div>
     <button class="btn" style="width:100%" onclick="compEditor(-1)">＋ Add your first</button></div>`}
  <p class="dim center">A feature can carry a statblock and summon it here in one tap — see 📜 Features.</p>`;}
function compCard(c,p,i){
  const on=compActive(p);
  const mx=Math.max(1,+p.hpMax||1),cu=Math.max(0,+p.hpCur||0);
  const pct=Math.max(0,Math.min(100,100*cu/mx));
  const pend=hpPending.t===p.id?hpPending.d:0;
  return `<div class="li open" style="${on?"":"opacity:.55"}">
   <div style="display:flex;align-items:flex-start;gap:8px;flex-wrap:wrap">
     <div style="flex:1 1 55%;min-width:0">
       <div style="font-weight:600">${esc(p.name)}</div>
       <div style="margin:3px 0;display:flex;gap:4px;flex-wrap:wrap">
         <span class="tag">${COMP_KINDS[compKind(p)].ic} ${COMP_KINDS[compKind(p)].one}</span>
         ${p.conc?`<span class="tag c" title="requires concentration">🧠 conc.</span>`:""}
         ${p.src?`<span class="tag" style="color:var(--accent2);border-color:var(--accent2)" title="granted by a feature">📜 ${esc(p.src)}</span>`:""}
         ${on?"":'<span class="tag">dismissed</span>'}</div>
       <div class="li-sub">AC ${+p.ac||10} · Speed ${+p.speed||30} ft${p.init?` · Init ${fmt(+p.init)}`:""}</div>
       ${p.notes?`<div class="li-sub">${esc(p.notes)}</div>`:""}</div>
     <div style="display:flex;gap:6px;flex:none;margin-left:auto">
       <button class="pill ${on?"on":""}" onclick="toggleCompActive(${i})">${on?"Active":"Summon"}</button>
       <button class="iconbtn" onclick="compEditor(${i})">✏️</button></div></div>
   <div class="li-body">
    <div class="row" style="align-items:center">
      <button class="stepbtn" onclick="tallyHp('${jstr(p.id)}',-1)">−</button>
      <div style="flex:1;text-align:center">
        <div class="hp-num" style="font-size:22px">${cu}<span class="mx"> / ${mx}</span>${pend?`<span style="font-size:15px;color:${pend<0?"var(--red)":"var(--green)"}"> ${fmt(pend)}</span>`:""}</div>
        <div class="hpbar"><div style="width:${pct}%;background:${pct>50?"var(--green)":pct>25?"var(--gold)":"var(--red)"}"></div></div>
      </div>
      <button class="stepbtn" onclick="tallyHp('${jstr(p.id)}',1)">＋</button>
    </div>
    ${pend?`<div class="row" style="margin-top:6px"><button class="btn small" onclick="commitHp()">Apply ${fmt(pend)}</button>
      <button class="btn ghost small" onclick="cancelHp()">Cancel</button></div>`:""}
    <div class="row" style="margin-top:6px">
      <button class="btn ghost small" onclick="compHpPrompt('${jstr(p.id)}',-1)">Damage…</button>
      <button class="btn ghost small" onclick="compHpPrompt('${jstr(p.id)}',1)">Heal…</button></div>
    ${p.init!==undefined&&p.init!==""?`<div class="row" style="margin-top:6px"><button class="btn ghost small" onclick="d20Roll('${jstr(p.name)} initiative',${+p.init||0},'',{kind:'check',ab:'dex'})">🎲 Initiative ${fmt(+p.init||0)}</button></div>`:""}
    ${(p.attacks||[]).map(a=>`<div class="row" style="margin-top:6px">
      <span style="flex:1">${esc(a.name)}${a.dmg?` <span class="dim">${esc(a.dmg)}</span>`:""}</span>
      <button class="btn ghost small" style="flex:none" onclick="d20Roll('${jstr(p.name)}: ${jstr(a.name)}',${+a.hit||0},'',{kind:'attack'})">${fmt(+a.hit||0)}</button>
      ${a.dmg?`<button class="btn ghost small" style="flex:none" onclick="damageRoll('${jstr(p.name)}: ${jstr(a.name)}','${jstr(a.dmg)}')">DMG</button>`:""}</div>`).join("")}
   </div></div>`;}
function compHp(i,d){const c=cur();const p=c.companions[i];if(!p)return;
  const mx=Math.max(1,+p.hpMax||1);
  p.hpCur=Math.max(0,Math.min(mx,(+p.hpCur||0)+d));
  /* a summon or a form that hits 0 is gone — and it releases the concentration it was holding */
  if(p.hpCur<=0&&compActive(p)&&(compKind(p)==="summon"||compKind(p)==="form")){
    p.active=false;
    if(p.conc&&c.concentration===p.name)c.concentration=null;
    toast((compKind(p)==="form"?"🐻 ":"✨ ")+esc(p.name)+" dropped to 0 HP — "+(compKind(p)==="form"?"you revert to your own form":"the summon ends"),5000);}
  touch();renderTab();}
function toggleCompActive(i){const c=cur();const p=c.companions[i];if(!p)return;
  if(!compActive(p)){
    if(p.conc&&concentrationBlocked(p.name))return; /* declined: nothing is summoned */
    p.active=true;
    if((+p.hpCur||0)<=0)p.hpCur=Math.max(1,+p.hpMax||1); /* re-summoned at full health */
    if(p.conc)setConcentration(p.name);
    toast(COMP_KINDS[compKind(p)].ic+" "+esc(p.name)+(p.conc?" — 🧠 concentrating":""));}
  else{
    p.active=false;
    if(p.conc&&c.concentration===p.name)c.concentration=null;
    toast("◻️ "+esc(p.name)+" dismissed");}
  touch();renderTab();}
/* Concentration ending takes every concentration summon with it. */
function dismissConcSummons(c){let n=0;
  (c.companions||[]).forEach(p=>{if(p.conc&&compActive(p)){p.active=false;n++;}});
  return n;}
function compAtkRow(a){return `<div class="row compatk" style="margin-bottom:6px">
  <input class="caN" placeholder="Bite" value="${esc(a&&a.name||"")}">
  <input class="caH" type="number" placeholder="+5" value="${a&&a.hit!=null?a.hit:""}" style="max-width:70px">
  <input class="caD" placeholder="1d8+3" value="${esc(a&&a.dmg||"")}">
  <button class="iconbtn" style="flex:none" onclick="this.parentElement.remove()">✕</button></div>`;}
function compEditor(i){const c=cur();
  const p=i>=0?c.companions[i]:{name:"",kind:"companion",ac:12,speed:30,hpMax:10,hpCur:10,init:0,conc:false,notes:"",attacks:[]};
  openModal(`<h2>${i>=0?"Edit":"New"} ally ${XBTN}</h2>
   <label>Name</label><input id="cp_name" value="${esc(p.name)}" placeholder="Wolf / Bear form / Pseudodragon"><div class="spacer"></div>
   <label>Type</label>
   <select id="cp_kind">${COMP_ORDER.map(k=>`<option value="${k}" ${compKind(p)===k?"selected":""}>${COMP_KINDS[k].ic} ${COMP_KINDS[k].one} — ${COMP_KINDS[k].hint}</option>`).join("")}</select>
   <div class="spacer"></div>
   <div class="grid3">
    <div><label>AC</label><input id="cp_ac" type="number" value="${p.ac}"></div>
    <div><label>Max HP</label><input id="cp_hp" type="number" value="${p.hpMax}"></div>
    <div><label>Speed</label><input id="cp_speed" type="number" value="${p.speed||30}"></div></div>
   <div class="spacer"></div>
   <div class="grid2">
    <div><label>Initiative modifier</label><input id="cp_init" type="number" value="${+p.init||0}"></div>
    <div style="display:flex;align-items:flex-end;padding-bottom:4px"><label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin:0">
      <input type="checkbox" id="cp_conc" ${p.conc?"checked":""}> Needs concentration</label></div></div>
   <div class="dim" style="margin-top:3px">With concentration ticked, summoning claims your concentration and losing it dismisses this creature automatically.</div>
   <div class="spacer"></div><label>Notes (senses, traits…)</label><input id="cp_notes" value="${esc(p.notes||"")}">
   <div class="spacer"></div><label>Attacks — name / to-hit / damage</label>
   <div id="compAtks">${(p.attacks&&p.attacks.length?p.attacks:[{}]).map(compAtkRow).join("")}</div>
   <button class="btn ghost small" onclick="$('#compAtks').insertAdjacentHTML('beforeend',compAtkRow())">＋ Attack</button>
   <div class="spacer"></div><div class="row">
   ${i>=0?`<button class="btn danger" onclick="cur().companions.splice(${i},1);touch();closeModal();renderTab()">Delete</button>`:""}
   <button class="btn" onclick="compSave(${i})">Save</button></div>`);}
function compSave(i){const c=cur();
  const attacks=$$("#compAtks .compatk").map(r=>({name:r.querySelector(".caN").value.trim(),hit:+r.querySelector(".caH").value||0,dmg:r.querySelector(".caD").value.trim()})).filter(a=>a.name);
  const old=i>=0?c.companions[i]:{};
  const mx=Math.max(1,+$("#cp_hp").value||1);
  const p={id:old.id||uid(),name:$("#cp_name").value.trim()||"Companion",
    kind:$("#cp_kind").value,conc:$("#cp_conc").checked,
    ac:+$("#cp_ac").value||10,hpMax:mx,hpCur:Math.min(old.hpCur??mx,mx),
    init:+$("#cp_init").value||0,active:old.active!==false,src:old.src,srcFeat:old.srcFeat,
    speed:+$("#cp_speed").value||30,notes:$("#cp_notes").value.trim(),attacks};
  if(i>=0&&old.conc&&c.concentration===old.name&&old.name!==p.name)c.concentration=p.name;
  i>=0?c.companions[i]=p:c.companions.push(p);
  touch();closeModal();setTab("comp");}
function ammoItem(c,a){if(!a.ammoId)return null;
  return (c.inventory.items||[]).find(it=>(it.id||it.name)===a.ammoId)||null;}
/* ---- damage text: dice + values ----
   A damage row can mix dice, numbers and values worked out from the sheet every time: "1d8+cha", "2d6+prof",
   "max(1,wis)", "3". Dice and plain numbers stay on the dice line ("1d4+1"); each value gets its own named line
   in the breakdown. Anything not understood is never silently dropped: the editor refuses it, and old data shows
   a ⚠️ line instead of quietly rolling less. */
const DMG_WORDS=()=>["prof","pb","level","lv","min","max",...ABILITIES,...CLASSES.filter(k=>k!=="Other").map(k=>k.toLowerCase())];
function splitTerms(expr){const out=[];let cur="",depth=0;
  for(const ch of String(expr||"").replace(/\s+/g,"")){
    if(ch==="(")depth++;if(ch===")")depth--;
    if((ch==="+"||ch==="-")&&depth===0&&cur!==""&&!/[*\/(,]$/.test(cur)){out.push(cur);cur=ch;}else cur+=ch;}
  if(cur!=="")out.push(cur);return out;}
function termLabel(t){const w=t.replace(/^[+-]/,"").toLowerCase();
  if(ABILITIES.includes(w))return ABL_NAMES[w]+" modifier";
  if(w==="prof"||w==="pb")return "Proficiency";
  if(w==="level"||w==="lv")return "Character level";
  const k=CLASSES.find(x=>x.toLowerCase()===w);if(k)return k+" level";
  return w;}
/* c may be null (editor check without a character): values are then not evaluated */
function parseDmg(c,expr){const r={dice:"",diceOnly:"",num:0,terms:[],bad:[]};const dice=[];
  splitTerms(expr).forEach(t=>{const sign=t.startsWith("-")?-1:1;const body=t.replace(/^[+-]/,"");
    if(!body)return;
    if(/^\d*d\d+$/i.test(body)){dice.push((sign<0?"-":"+")+body.toLowerCase());return;}
    if(/^\d+$/.test(body)){r.num+=sign*(+body);return;}
    const words=(body.toLowerCase().match(/[a-z]+/g)||[]);
    if(!/^[0-9a-z+\-*\/(),.]+$/i.test(body)||!words.length||words.some(w=>!DMG_WORDS().includes(w))||/\d*d\d+/i.test(body.replace(/[a-z]{2,}/gi,""))){r.bad.push(body);return;}
    r.terms.push({label:termLabel(t),src:body,v:c?sign*evalFormula(c,body):0});});
  r.diceOnly=dice.join("").replace(/^\+/,"");
  r.dice=(r.diceOnly+(r.num?fmt(r.num):"")).replace(/^\+/,"")||(r.num?String(r.num):"");
  return r;}
const partFlat=(c,p)=>{const r=parseDmg(c,p.d);return r.num+r.terms.reduce((s,t)=>s+t.v,0);};
function rollAttackHit(i){const c=cur();const a=c.attacks[i];
  if(isSaveAtk(a)||isAutoAtk(a)){explainAttack(i);return;} /* nothing to roll: the targets save, or it just hits */
  const am=ammoItem(c,a);
  let note="";
  if(am){
    if((+am.qty||0)<=0){toast("🏹 Out of "+esc(am.name)+"!");return;}
    am.qty=(+am.qty||0)-1;touch();renderTab();
    note="🏹 "+am.qty+" "+esc(am.name)+" left";}
  const n=spellPlan(c,a).rays;
  if(n>1)note=(note?note+" · ":"")+"×"+n+" — roll once for each";
  d20Roll(a.name+" attack",attackBonus(c,a),note,{atk:i,critAt:critRange(c,a)});}
/* Spell attacks (kind "spell") use the spellcasting pipeline: spell.atk / spell.dc / dmg.spell, never the weapon
   bonuses (atk.*, dmg.all, magic weapon, weapon damage dice). How a spell attack resolves:
   a.save = ability → the targets make a saving throw · a.autoHit → it simply hits (Magic Missile) · else an attack roll.
   a.useCasting → ability and proficiency follow the Spells tab (casting ability, always proficient), so the DC here
   is exactly the spell save DC. a.spellRef links the attack to a spell on the Spells tab by name: the spell's level
   drives upcasting, and Cast on the spell opens this attack at the slot level spent. */
const isSpellAtk=a=>!!a&&a.kind==="spell";
/* Ability attacks (kind "ability") are damaging features — Holy Breath, Breath Weapon. They resolve like spells
   (attack roll / saving throw / automatic hit) but use their own bonus pipeline: ability.atk / ability.dc /
   dmg.ability — never weapon bonuses (atk.all, dmg.all, magic) nor spell bonuses (Radiant Soul, spell DC items).
   a.featId links the attack to its feature (by the feature's id), whose Use spends one of the feature's uses.
   a.tiers = character levels at which each damage row gains one more die of its own size (5,11,17 → 2d10, 3d10…). */
const isAbilityAtk=a=>!!a&&a.kind==="ability";
const isWeaponAtk=a=>!!a&&!isSpellAtk(a)&&!isAbilityAtk(a);
const resolvesLikeSpell=a=>isSpellAtk(a)||isAbilityAtk(a); /* attack roll, saving throw or automatic hit */
const isSaveAtk=a=>resolvesLikeSpell(a)&&ABILITIES.includes(a.save);
const isAutoAtk=a=>resolvesLikeSpell(a)&&!isSaveAtk(a)&&!!a.autoHit;
const atkTarget=a=>isSpellAtk(a)?"spell.atk":isAbilityAtk(a)?"ability.atk":"atk."+(a.kind||"melee");
const dmgTarget=a=>isSpellAtk(a)?"dmg.spell":isAbilityAtk(a)?"dmg.ability":"dmg."+(a.kind||"melee");
const dcTarget=a=>isAbilityAtk(a)?"ability.dc":"spell.dc";
const atkKindLabel=a=>isSpellAtk(a)?"spell":isAbilityAtk(a)?"ability":a.kind==="ranged"?"ranged":"melee";
function attackAbility(c,a){
  if(isSpellAtk(a)&&a.useCasting)return ABILITIES.includes(c.spellcasting.ability)?c.spellcasting.ability:null;
  return a.ability&&a.ability!=="none"?a.ability:null;}
function attackProf(c,a){return isSpellAtk(a)&&a.useCasting?true:!!a.proficient;}
/* a spell save DC always includes proficiency; an ability's DC only when it says so (the Proficient box) */
const dcProf=(c,a)=>isSpellAtk(a)||!!a.proficient;
/* The attack's own context: which ability it uses and which damage types it deals.
   Effects tied to an ability (Rage → Strength) or to damage types (Radiant Soul → radiant/fire) read it. */
function atkCtx(a,c){c=c||cur();const dt=[...new Set((a.dmgParts||[]).flatMap(p=>normDt(p.t)||[]))];
  const ctx={atk:true,ab:attackAbility(c,a),dt,itemId:a.itemId||null};
  if(isSpellAtk(a)){const sp=linkedSpell(c,a);ctx.spell=sp?sp.name:null;ctx.cantrip=spellLevelOf(c,a)===0;
    ctx.school=sp&&sp.school?String(sp.school).toLowerCase().trim():null;}
  if(isAbilityAtk(a))ctx.roll=!isSaveAtk(a)&&!isAutoAtk(a); /* "any attack damage" (Hex) needs a hit: attack rolls only */
  return ctx;}
/* Spells have stable ids (s.id, given lazily like features). Attacks and healing link to a spell with
   spellRef = the spell's id. A spellRef that matches no id is read as a spell name: saves from before v40
   are converted on load, and an orphaned link re-attaches if a spell of that name comes back. */
function spellKey(s){if(!s.id)s.id=uid();return s.id;}
function spellByRef(c,ref){if(!ref)return null;const l=((c&&c.spellcasting)||{}).spells||[];
  return l.find(s=>s.id===ref)||l.find(s=>s.name===ref)||null;}
function refIsSpell(c,ref,s){return !!ref&&!!s&&spellByRef(c,ref)===s;}
function linkedSpell(c,a){return isSpellAtk(a)&&a.spellRef?spellByRef(c,a.spellRef):null;}
function linkedAttackIndex(c,s){if(!s)return -1;if(typeof s==="string")s=spellByRef(c,s);
  return s?(c.attacks||[]).findIndex(a=>isSpellAtk(a)&&refIsSpell(c,a.spellRef,s)):-1;}
/* features get their id lazily too: some code paths push features without one */
function featKey(f){if(!f.id)f.id=uid();return f.id;}
function featById(c,id){return id?(c.features||[]).find(f=>f.id===id)||null:null;}
function linkedFeature(c,x){return x&&x.featId?featById(c,x.featId):null;}
function featAttackIndex(c,f){return f&&f.id?(c.attacks||[]).findIndex(a=>isAbilityAtk(a)&&a.featId===f.id):-1;}
function featHealIndex(c,f){return f&&f.id?(c.heals||[]).findIndex(h=>h.featId===f.id):-1;}
function spellHealIndex(c,s){if(!s)return -1;if(typeof s==="string")s=spellByRef(c,s);
  return s?(c.heals||[]).findIndex(h=>refIsSpell(c,h.spellRef,s)):-1;}
/* "2/3 ☀️" for a linked feature that has uses ("" when it is at will) */
function featUsesTxt(c,f){const mx=maxUses(c,f);if(!f||!mx)return "";
  return (f.usesLeft??mx)+"/"+mx+" "+(f.recharge==="short"?"🌙":f.recharge==="short1"?"🌙+1":"☀️");}
/* the linked spell's level wins (it can be edited on the Spells tab); a.spellLevel is the fallback for unlinked attacks */
function spellLevelOf(c,a){const s=linkedSpell(c,a);
  return Math.max(0,Math.min(9,Math.floor(s?(+s.level||0):(+a.spellLevel||0))));}
/* character-level tiers for ability attacks / feature healing: [5,11,17] at level 11 → 2 extra dice */
function tierSteps(c,tiers){const l=totalLevel(c);return (tiers||[]).filter(t=>l>=t).length;}
/* one more die of the row's own size per step: 1d10 → 3d10, 2d6+con → 3d6+con (the first dice term grows) */
function addTierDice(expr,steps){if(!(steps>0))return expr;let done=false;
  return String(expr||"").replace(/(\d*)d(\d+)/i,(m,k,d)=>{done=true;return ((+k||1)+steps)+"d"+d;});}
function sanitizeTiers(v){const a=(Array.isArray(v)?v:String(v||"").split(/[^0-9]+/)).map(x=>Math.floor(+x)).filter(x=>x>=1&&x<=20);
  return [...new Set(a)].sort((x,y)=>x-y).slice(0,6);}
function cantripTier(c){const l=totalLevel(c);return l>=17?4:l>=11?3:l>=5?2:1;}
const DIE_RE=/^\s*(\d*)d(\d+)\s*$/i;
function scaleDice(expr,n){return String(expr||"").replace(/(\d*)d(\d+)/gi,(m,k,d)=>((+k||1)*n)+"d"+d);}
/* "8d6" + 2×"1d6" → "10d6"; different dice are added on: "1d8+5" + 1×"1d6" → "1d8+5+1d6" */
function addDice(expr,up,times){if(!up||!(times>0))return expr;
  const m=DIE_RE.exec(expr||""),u=DIE_RE.exec(up);if(!u)return expr;
  const add=((+u[1]||1)*times)+"d"+u[2];
  if(m&&m[2]===u[2])return ((+m[1]||1)+(+u[1]||1)*times)+"d"+m[2];
  return expr?expr+"+"+add:add;}
/* What a spell attack does at a given slot level: final dice per damage part, number of rays/beams/darts,
   and the reasons (upcast, cantrip upgrade) so the breakdown can name them. Weapons pass through unchanged. */
function spellPlan(c,a,lvl){const parts=(a.dmgParts||[]).map(p=>({...p}));
  if(isAbilityAtk(a)){const steps=tierSteps(c,a.tiers);parts.forEach(p=>p.d=addTierDice(p.d,steps));
    return {parts,rays:Math.max(1,Math.floor(+a.rays||1)),base:0,lvl:0,above:0,tier:1,steps};}
  if(!isSpellAtk(a))return {parts,rays:1,base:0,lvl:0,above:0,tier:1};
  const base=spellLevelOf(c,a);
  const L=base>0?Math.max(base,Math.min(9,Math.floor(+lvl||base))):0;
  const above=L-base,tier=base===0?cantripTier(c):1;
  parts.forEach(p=>{let d=p.d;
    if(tier>1&&a.cantripScale==="dice")d=scaleDice(d,tier);
    if(above>0&&p.up)d=addDice(d,p.up,above);
    p.d=d;});
  let rays=Math.max(1,Math.floor(+a.rays||1));
  if(tier>1&&a.cantripScale==="rays")rays+=tier-1;
  if(above>0)rays+=above*Math.max(0,Math.floor(+a.upRays||0));
  return {parts,rays,base,lvl:L,above,tier};}
function attackBonus(c,a){let b=+a.bonusMisc||0;const ab=attackAbility(c,a);
  if(ab)b+=amod(c,ab);
  if(attackProf(c,a))b+=profBonus(c);
  b+=(isWeaponAtk(a)?(+a.magic||0):0)+bonusFor(c,atkTarget(a),atkCtx(a,c));return b;}
/* misc bonus means "to hit" on an attack roll and "to the DC" on a save spell */
function attackSaveDC(c,a){const ab=attackAbility(c,a);
  return 8+(dcProf(c,a)?profBonus(c):0)+(ab?amod(c,ab):0)+(+a.bonusMisc||0)+bonusFor(c,dcTarget(a),atkCtx(a,c));}
function attackHitLabel(c,a){return isSaveAtk(a)?"DC "+attackSaveDC(c,a)+" "+a.save.toUpperCase():isAutoAtk(a)?"Auto":fmt(attackBonus(c,a));}
function attackDiceExtras(c,a){return diceDetail(c,dmgTarget(a),atkCtx(a,c));} /* Hex, Enlarge… — scoped like any effect */
/* Flat damage per damage part. Ordinary bonuses ride on the first part; a bonus limited to damage types
   (Radiant Soul) rides on the first part of a matching type, so it is shown — and rolled — where it belongs. */
function attackDmgFlats(c,a){const parts=a.dmgParts||[];const out=parts.map(()=>0);if(!parts.length)return out;
  const ctx=atkCtx(a,c);
  out[0]+=isWeaponAtk(a)?(+a.magic||0):0;
  if(a.addAbility&&ctx.ab)out[0]+=amod(c,ctx.ab);
  bonusDetail(c,dmgTarget(a),ctx).forEach(b=>{
    let j=0;if(b.dt){const k=parts.findIndex(p=>(normDt(p.t)||[]).some(x=>b.dt.includes(x)));if(k>=0)j=k;}
    out[j]+=b.v;});
  return out;}
function attackDmgExtra(c,a){ /* total flat bonus across the damage parts */
  if(!(a.dmgParts||[]).length){ /* no dice yet: still report the flat bonus (used by the breakdown tests) */
    const ab=attackAbility(c,a);
    let x=(isWeaponAtk(a)?(+a.magic||0):0)+bonusFor(c,dmgTarget(a),atkCtx(a,c));
    if(a.addAbility&&ab)x+=amod(c,ab);return x;}
  return attackDmgFlats(c,a).reduce((s,x)=>s+x,0);}
/* Icons of the temporary effects (buffs) that are changing this attack right now, e.g. 😡 while raging. */
function attackBuffIcons(c,a,which){
  const ics=[];const push=ic=>{if(ic&&!ics.includes(ic))ics.push(ic);};
  if(which!=="dmg"&&!isSaveAtk(a)&&!isAutoAtk(a)){bonusDetail(c,atkTarget(a),atkCtx(a,c)).forEach(b=>b.buff&&push(b.ic));
    buffD20Extras(c,"attack").forEach(b=>push(b.ic));}
  if(which!=="hit"){bonusDetail(c,dmgTarget(a),atkCtx(a,c)).forEach(b=>b.buff&&push(b.ic));
    attackDiceExtras(c,a).forEach(b=>push(b.ic));}
  return ics;}
function attackDmgLabel(c,a,noIcons,lvl){const plan=spellPlan(c,a,lvl);const parts=plan.parts;if(!parts.length)return "";
  const fl=attackDmgFlats(c,a);
  let txt=parts.map((p,j)=>{const r=parseDmg(c,p.d);const f=partFlat(c,p)+(fl[j]||0);
      return (r.diceOnly?esc(r.diceOnly)+(f?fmt(f):""):String(f))+(r.bad.length?" ⚠️":"")+(p.t?" "+esc(p.t):"");})
    .concat(attackDiceExtras(c,a).map(b=>esc(b.dice).replace(/^\+/,"").replace(/^-/,"− ")+(b.t?" "+esc(b.t):"")))
    .join(" + ").replace(/\+ − /g,"− ");
  if(plan.rays>1)txt=(parts.length>1?"("+txt+")":txt)+" ×"+plan.rays;
  const ics=noIcons?[]:attackBuffIcons(c,a,"dmg");
  return txt+(ics.length?` <span title="includes temporary effects — tap the attack for the breakdown">${ics.join("")}</span>`:"");}
/* What happens beyond the damage: half on a save, a condition on a hit / failed save. Plain text — the app
   doesn't track enemies, so nothing is applied to anyone. */
function spellOutcome(a){if(!resolvesLikeSpell(a))return "";const l=[];
  if(isSaveAtk(a))l.push(a.onSave==="half"?"half damage on a successful save":a.onSave==="text"&&a.onSaveText?"on a successful save: "+a.onSaveText:"no damage on a successful save");
  if(a.cond||a.condNote)l.push((isSaveAtk(a)?"on a failed save: ":"on a hit: ")+[a.cond,a.condNote].filter(Boolean).join(" — "));
  return l.join(" · ");}
function spellOutcomeShort(a){if(!resolvesLikeSpell(a))return "";
  return [isSaveAtk(a)&&a.onSave==="half"?"half on save":"",a.cond||""].filter(Boolean).join(" · ");}
/* ================== CRITS, SMITE, SNEAK ATTACK ==================
   Roll damage on an attack first asks about the extras that could apply, only when one could: a critical hit
   (pre-ticked when the last attack roll was in the crit range), Smite, Sneak Attack. Each has a per-character
   "don't ask again" (c.dontAsk critAsk / smiteAsk / sneakAsk); 💥 on the attack opens the step any time.
   A crit doubles every damage die (weapon, spell, Hex, Smite, Sneak Attack), never flat bonuses. */
let _lastAtkRoll=null; /* {cid, i, crit} from the last attack roll shown */
function featNamed(c,re){return (c.features||[]).find(f=>re.test(String(f.name||"").trim()))||null;}
/* lowest natural d20 that crits: Champion 19 / 18 on weapon attacks, minus the generic "crit" effect */
function critRange(c,a){let r=20;
  if(isWeaponAtk(a)){if(featNamed(c,/^superior critical$/i))r=18;else if(featNamed(c,/^improved critical$/i))r=19;}
  r-=Math.max(0,Math.floor(bonusFor(c,"crit",atkCtx(a,c))));
  return Math.max(2,Math.min(20,r));}
const isMeleeWeapon=a=>isWeaponAtk(a)&&a.kind!=="ranged";
/* the weapon's own die, for "one extra weapon damage die" (Brutal Critical, Savage Attacks) */
function weaponDie(a){const m=/(\d*)d(\d+)/i.exec(((a.dmgParts||[])[0]||{}).d||"");return m?"1d"+m[2]:null;}
/* 2014 crit riders: Brutal Critical (Barbarian 9/13/17) and Savage Attacks, melee weapon crits only */
function critRiders(c,a){const out=[];if(c.edition==="2024"||!isMeleeWeapon(a)||!weaponDie(a))return out;
  if(featNamed(c,/^brutal critical$/i)){const b=classLv(c,"Barbarian"),n=b>=17?3:b>=13?2:b>=9?1:0;
    if(n)out.push({label:"Brutal Critical",dice:n+weaponDie(a).slice(1)});}
  if(featNamed(c,/^savage attacks$/i))out.push({label:"Savage Attacks",dice:weaponDie(a)});
  return out;}
/* Smite: 2014 Divine Smite (feature); 2024 Divine Smite (spell on the sheet, or Paladin's Smite with its free cast).
   Melee weapon hits only. Returns the ways to pay for it right now, or null. */
function smiteInfo(c,a){if(!isMeleeWeapon(a))return null;
  const e24=c.edition==="2024";
  const spell=((c.spellcasting||{}).spells||[]).some(s=>/^divine smite$/i.test(String(s.name||"").trim()));
  const free=e24?featNamed(c,/^paladin'?s smite$/i):null;
  if(!(e24?(spell||free):featNamed(c,/^divine smite$/i)))return null;
  const sc=c.spellcasting||{},opts=[];
  for(let l=1;l<=9;l++){const s=(sc.slots||{})[l];if(s&&s.max-s.used>0)opts.push({key:"s"+l,lvl:l,label:"Level "+l+" slot",left:s.max-s.used});}
  const p=sc.pact||{};if(p.max-p.used>0&&p.level>0)opts.push({key:"p",lvl:p.level,label:"Pact slot (level "+p.level+")",left:p.max-p.used});
  if(free&&maxUses(c,free)>0&&(free.usesLeft??maxUses(c,free))>0)opts.unshift({key:"f",lvl:1,label:"Free cast (Paladin's Smite)",left:free.usesLeft??maxUses(c,free),feat:free});
  return opts.length?{opts,e24}:null;}
/* 2d8 at 1st level, +1d8 per level above; 2014 caps at 5d8; +1d8 against undead or fiends */
function smiteDice(c,lvl,undead){let n=1+Math.max(1,lvl);if(c.edition!=="2024")n=Math.min(5,n);return (n+(undead?1:0))+"d8";}
function spendSmite(c,info,key){const o=info.opts.find(x=>x.key===key);if(!o)return null;const sc=c.spellcasting;
  if(o.key==="f")o.feat.usesLeft=(o.feat.usesLeft??maxUses(c,o.feat))-1;
  else if(o.key==="p")sc.pact.used++;else sc.slots[o.lvl].used++;
  return o;}
/* Sneak Attack: Rogues, finesse or ranged weapons (an unlinked attack using Dexterity counts as finesse) */
function sneakDice(c,a){if(!isWeaponAtk(a)||!featNamed(c,/^sneak attack$/i))return null;
  const r=classLv(c,"Rogue");if(!r)return null;
  const it=a.itemId?itemById(c,a.itemId):null;
  const ok=a.kind==="ranged"||!!(it&&it.weapon&&it.weapon.finesse)||attackAbility(c,a)==="dex";
  return ok?Math.ceil(r/2)+"d6":null;}
function damageExtras(c,a,i){const rollable=!isSaveAtk(a)&&!isAutoAtk(a);
  const last=rollable&&_lastAtkRoll&&_lastAtkRoll.cid===c.id&&_lastAtkRoll.i===i&&_lastAtkRoll.crit;
  const smite=rollable?smiteInfo(c,a):null,sneak=rollable?sneakDice(c,a):null,da=c.dontAsk||{};
  return {rollable,lastCrit:!!last,smite,sneak,ask:(last&&!da.critAsk)||(!!smite&&!da.smiteAsk)||(!!sneak&&!da.sneakAsk)};}
function extrasModal(i,lvl){const c=cur();const a=c.attacks[i];if(!a)return;const ex=damageExtras(c,a,i);
  const lbl=(id,txt,on)=>`<label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin:6px 0"><input type="checkbox" id="${id}" ${on?"checked":""}><span>${txt}</span></label>`;
  const asks=[];
  let h=`<h2>🎲 ${esc(a.name)} damage ${XBTN}</h2>`;
  if(ex.rollable){h+=lbl("xCrit","💥 Critical hit <span class=\"dim\">— every damage die doubled"+(ex.lastCrit?"; your roll was in your crit range":"")+"</span>",ex.lastCrit);
    asks.push(["critAsk","crits"]);}
  if(ex.smite){const und=lbl("xUndead","Target is undead or a fiend (+1d8)",false);
    h+=`<div class="card" style="background:var(--card2);margin:8px 0"><b>✨ Smite</b>${ex.smite.e24?' <span class="dim">(Divine Smite spell, once per turn)</span>':""}
      <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin:6px 0"><input type="radio" name="xSm" value="" checked style="width:auto;flex:none"><span>No smite</span></label>
      ${ex.smite.opts.map(o=>`<label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin:6px 0"><input type="radio" name="xSm" value="${o.key}" style="width:auto;flex:none"><span>${esc(o.label)} <span class="dim">· ${o.left} left · ${smiteDice(c,o.lvl,false)} radiant</span></span></label>`).join("")}
      ${und}</div>`;asks.push(["smiteAsk","Smite"]);}
  if(ex.sneak){h+=lbl("xSneak","🗡️ Sneak Attack ("+ex.sneak+") <span class=\"dim\">— once per turn; you need advantage, or an ally next to the target</span>",false);asks.push(["sneakAsk","Sneak Attack"]);}
  if(!ex.smite&&!ex.sneak&&!ex.rollable){toast("No extras apply to this attack");return;}
  h+=`<div class="dim" style="margin-top:8px">Don't ask again when rolling damage: ${asks.map(([k,n])=>`<label style="display:inline-flex;align-items:center;gap:4px;text-transform:none;font-size:13px;margin:0 8px 0 0"><input type="checkbox" class="xAsk" value="${k}" ${(c.dontAsk||{})[k]?"checked":""}>${n}</label>`).join("")}</div>
   <div class="spacer"></div><button class="btn" style="width:100%" onclick="extrasRoll(${i},${+lvl||0})">🎲 Roll damage</button>`;
  openModal(h);}
function extrasRoll(i,lvl){const c=cur();c.dontAsk=c.dontAsk||{};
  $$(".xAsk").forEach(b=>{if(b.checked)c.dontAsk[b.value]=true;else delete c.dontAsk[b.value];});
  const sm=$$('input[name="xSm"]').find(r=>r.checked);
  const opt={crit:!!($("#xCrit")&&$("#xCrit").checked),smite:sm?sm.value:"",undead:!!($("#xUndead")&&$("#xUndead").checked),sneak:!!($("#xSneak")&&$("#xSneak").checked)};
  touch();closeModal();rollAttackDamage(i,lvl||undefined,opt);}
function rollAttackDamage(i,lvl,opt){const c=cur();const a=c.attacks[i];if(!a)return;
  const plan=spellPlan(c,a,lvl);const parts=plan.parts;if(!parts.length){toast("No damage set");return;}
  if(!opt){const ex=damageExtras(c,a,i);if(ex.ask){extrasModal(i,lvl);return;}opt={crit:ex.lastCrit};}
  _lastAtkRoll=null; /* a crit is used up by its damage roll */
  const crit=!!opt.crit,dbl=d=>crit?scaleDice(d,2):d,ctx=atkCtx(a,c);
  let total=0;const lines=[];const fl=attackDmgFlats(c,a);
  const roll=(dice,label,t)=>{const r=rollExpr(dbl(dice));if(r){total+=r.total;lines.push(`<div><b>${r.total}</b> ${t?esc(t)+" ":""}<span class="dim">${esc(label)} ${esc(r.detail)}</span></div>`);}};
  for(let k=0;k<plan.rays;k++){let sub=0;
    if(plan.rays>1)lines.push(`<div class="dim" style="margin-top:4px">#${k+1}</div>`);
    parts.forEach((p,j)=>{const pr=parseDmg(c,p.d);const r=(pr.diceOnly&&rollExpr(dbl(pr.diceOnly)))||{total:0,detail:""};
      const extra=(fl[j]||0)+partFlat(c,p);
      const t=r.total+extra;sub+=t;
      lines.push(`<div><b>${t}</b> ${esc(p.t||"damage")} <span class="dim">${esc(r.detail)}${extra?" "+fmt(extra):""}</span></div>`);});
    total+=sub;
    attackDiceExtras(c,a).forEach(b=>roll(b.dice,b.label,b.t));}
  if(crit)critRiders(c,a).forEach(b=>{const r=rollExpr(b.dice);if(r){total+=r.total;lines.push(`<div><b>${r.total}</b> <span class="dim">${esc(b.label)} ${esc(r.detail)}</span></div>`);}}); /* extra dice, not doubled */
  let spent="";
  if(opt.smite){const info=smiteInfo(c,a);const o=info&&spendSmite(c,info,opt.smite);
    if(o){roll(smiteDice(c,o.lvl,opt.undead),"Smite ("+o.label+(opt.undead?", undead/fiend":"")+")","radiant");
      diceDetail(c,"dmg.smite",ctx).forEach(b=>roll(b.dice,b.label,b.t||"radiant"));
      bonusDetail(c,"dmg.smite",ctx).forEach(b=>{total+=b.v;lines.push(`<div><b>${fmt(b.v)}</b> <span class="dim">${esc(b.src)} (smite)</span></div>`);});
      spent=" · ✨ "+o.label+" spent";}}
  if(opt.sneak){const sd=sneakDice(c,a);if(sd)roll(sd,"Sneak Attack",(parts[0]||{}).t||"");}
  const lvTxt=plan.above>0?" (level "+plan.lvl+")":"";
  logRoll(a.name+" damage"+lvTxt+(crit?" (crit)":""),total);
  if(spent){touch();renderTab();}
  const out=spellOutcome(a);
  toast(`<div><b>${esc(a.name)} damage${lvTxt}</b>${crit?' <span class="good">CRIT</span>':""}</div>`+bigHtml(total)+(plan.rays>1?`<div class="dim">${plan.rays} total — each one hits separately</div>`:"")+lines.join("")+(out?`<div class="dim" style="margin-top:4px">${esc(out)}</div>`:"")+(spent?`<div class="dim">${spent.slice(3)}</div>`:""),plan.rays>1||opt.smite||opt.sneak||crit?9000:6000);}
function editAbilities(mode){const c=cur();mode=mode||"manual";
  const pills=["manual","array","pointbuy"].map(m=>`<button class="pill ${mode===m?"on":""}" onclick="editAbilities('${m}')">${m==="manual"?"✍️ Manual":m==="array"?"📋 Standard array":"🧮 Point buy"}</button>`).join("");
  let body="";
  if(mode==="manual")body=`<div class="grid3">
    ${ABILITIES.map(a=>`<div><label>${ABL_NAMES[a]}</label><input type="number" id="ab_${a}" value="${c.abilities[a]}" min="1" max="30"></div>`).join("")}
   </div><div class="spacer"></div><button class="btn" style="width:100%" onclick="saveAbilities()">Save</button>`;
  else if(mode==="array")body=`<p class="dim">Assign 15, 14, 13, 12, 10, 8 — each exactly once.</p>
   <div class="grid3">${ABILITIES.map(a=>`<div><label>${ABL_NAMES[a]}</label><select id="ar_${a}">${STD_ARRAY.map(v=>`<option ${c.abilities[a]===v?"selected":""}>${v}</option>`).join("")}</select></div>`).join("")}
   </div><div class="spacer"></div><button class="btn" style="width:100%" onclick="applyArray()">Apply array</button>`;
  else body=`<p class="dim">27 points. Costs: 8→0, 9→1, 10→2, 11→3, 12→4, 13→5, 14→7, 15→9. Racial bonuses apply on top automatically.</p>
   <div class="grid3">${ABILITIES.map(a=>`<div><label>${ABL_NAMES[a]}</label><input type="number" id="pb_${a}" min="8" max="15" value="${Math.min(15,Math.max(8,c.abilities[a]))}" oninput="pbUpdate()"></div>`).join("")}
   </div><div class="dim center" style="margin-top:8px">Points used: <b id="pbUsed">?</b> / 27</div>
   <div class="spacer"></div><button class="btn" style="width:100%" onclick="applyPointBuy()">Apply point buy</button>`;
  openModal(`<h2>Ability scores ${XBTN}</h2>
   <div class="filter-pills">${pills}</div>
   <p class="dim" style="margin:2px 0 8px">These are your <b>base</b> scores — racial/feat/item bonuses are added automatically on top.</p>${body}`);
  if(mode==="pointbuy")pbUpdate();}
function pbCost(v){return POINT_COSTS[v]??99;}
function pbUpdate(){let t=0;ABILITIES.forEach(a=>{const v=+($("#pb_"+a)||{}).value||8;t+=pbCost(Math.min(15,Math.max(8,v)));});
  const el=$("#pbUsed");if(el){el.textContent=t;el.style.color=t>27?"var(--red)":t===27?"var(--green)":"var(--txt)";}}
function applyArray(){const c=cur();
  const vals=ABILITIES.map(a=>+$("#ar_"+a).value);
  if([...vals].sort((x,y)=>y-x).join(",")!==[...STD_ARRAY].sort((x,y)=>y-x).join(",")){toast("⚠️ Use each of 15/14/13/12/10/8 exactly once");return;}
  ABILITIES.forEach((a,i)=>c.abilities[a]=vals[i]);touch();closeModal();renderTab();toast("📋 Standard array applied");}
function applyPointBuy(){const c=cur();
  let t=0;const vals={};
  for(const a of ABILITIES){const v=Math.min(15,Math.max(8,+$("#pb_"+a).value||8));vals[a]=v;t+=pbCost(v);}
  if(t>27){toast("⚠️ "+t+" points — max is 27");return;}
  ABILITIES.forEach(a=>c.abilities[a]=vals[a]);touch();closeModal();renderTab();toast("🧮 Point buy applied ("+t+"/27)");}
function editAbility(a){editAbilities();}
function saveAbilities(){const c=cur();ABILITIES.forEach(a=>c.abilities[a]=Math.max(1,Math.min(30,+$("#ab_"+a).value||10)));touch();closeModal();renderTab();}
function editStat(which){which==="ac"?explainAC():explainSpeed();}
function toggleInspiration(){const c=cur();c.inspiration=!c.inspiration;touch();renderTab();if(c.inspiration)toast("⭐ Inspiration gained!");}
/* Single damage/healing path — the ± buttons and the Damage…/Heal… prompts must behave identically. */
/* Returns a note for the toast when the damage hit a dying character: a death-save failure (two on a critical hit),
   or instant death from massive damage (what's left after reaching 0 HP is at least your max HP). */
function applyDamage(n){const c=cur();if(!c)return "";
  const crit=_nextDmgCrit;_nextDmgCrit=false;
  n=Math.max(0,Math.floor(+n||0));if(!n)return "";
  const before=c.hp.current,mhp=maxHP(c);
  const absorbed=Math.min(+c.hp.temp||0,n),rest=n-absorbed;
  c.hp.temp=(+c.hp.temp||0)-absorbed;
  c.hp.current=Math.max(0,before-rest);
  let note="";
  if(rest>0&&(before<=0?rest>=mhp:c.hp.current===0&&rest-before>=mhp)){c.deathSaves.f=3;note="💀 Massive damage — instant death";}
  else if(rest>0&&before<=0){c.deathSaves.f=Math.min(3,c.deathSaves.f+(crit?2:1));
    note=c.deathSaves.f>=3?"💀 Three death-save failures — your character has died":"❌ Death-save failure"+(crit?" ×2 (critical hit)":"")+" ("+c.deathSaves.f+"/3)";}
  touch();renderTab();
  if(c.hp.current<=0){ /* unconscious: concentration ends outright, no save */
    if(c.concentration)endConcentration("you dropped to 0 HP");
    dropConcentrationBuffs();}
  else if(c.concentration)concCheckModal(n);
  return note;}
function dropConcentrationBuffs(){const c=cur();if(!c||!(c.activeBuffs||[]).length)return;
  const keep=c.activeBuffs.filter(bn=>{const b=allBuffs(c).find(x=>x.name===bn);return !buffConc(c,b);});
  if(keep.length!==c.activeBuffs.length){c.activeBuffs=keep;touch();renderTab();}}
function applyHealing(n){const c=cur();if(!c)return;
  n=Math.max(0,Math.floor(+n||0));if(!n)return;
  const was=c.hp.current;
  c.hp.current=Math.min(maxHP(c),c.hp.current+n);
  if(was<=0&&c.hp.current>0)c.deathSaves={s:0,f:0};
  touch();renderTab();}
/* Tapping ± used to apply immediately, so seven taps meant seven damage events — and seven
   concentration prompts. Taps now accumulate into one visible pending total that commits
   together, either after a pause or when you tap Apply. Works for the character and for
   anything on the Allies tab. */
let hpPending={t:null,d:0,timer:null};
let lastHpUndo=null;
const HP_COMMIT_MS=1500;
function previewHp(c,d){
  if(d>=0)return Math.min(maxHP(c),c.hp.current+d);
  const absorbed=Math.min(+c.hp.temp||0,-d);
  return Math.max(0,c.hp.current-((-d)-absorbed));}
function tallyHp(target,d){
  if(hpPending.t&&hpPending.t!==target)commitHp(); /* changing target commits the previous tally */
  hpPending.t=target;hpPending.d+=d;
  clearTimeout(hpPending.timer);
  if(!hpPending.d){hpPending={t:null,d:0,timer:null};renderTab();return;}
  hpPending.timer=setTimeout(commitHp,HP_COMMIT_MS);
  renderTab();}
function cancelHp(){clearTimeout(hpPending.timer);hpPending={t:null,d:0,timer:null};renderTab();}
function commitHp(){
  clearTimeout(hpPending.timer);
  const t=hpPending.t,d=hpPending.d;
  hpPending={t:null,d:0,timer:null};
  const c=cur();
  if(!t||!d||!c){renderTab();return;}
  if(t==="c"){
    lastHpUndo={t:"c",hp:{...c.hp},death:{...c.deathSaves},conc:c.concentration,
      buffs:[...(c.activeBuffs||[])],comps:(c.companions||[]).map(p=>p.active!==false)};
    const hadConc=!!c.concentration;
    const dying=d<0?applyDamage(-d):(applyHealing(d),"");
    const lost=hadConc&&!c.concentration;
    /* Unstable Backlash: right after taking damage while raging */
    const backlash=d<0&&c.hp.current>0&&buffOn(c,"Rage")&&hasFeat(c,"Barbarian","Unstable Backlash");
    toast(`<div><b>${d<0?"Damage":"Healing"} ${fmt(d)}</b></div>
      <div class="big">${c.hp.current}<span style="font-size:16px;color:var(--dim)"> / ${maxHP(c)}</span></div>
      ${c.hp.temp?`<div class="dim">+${c.hp.temp} temp HP left</div>`:""}
      ${lost?'<div class="dim">🧠 concentration ended</div>':""}
      ${dying?`<div class="warn">${esc(dying)}</div>`:""}
      <div class="dice-adv"><button class="pill" onclick="undoHp()">↩ Undo</button>${backlash?`<button class="pill" onclick="surgeChoice('backlash')" title="reaction: a new Wild Surge effect">🌀 Unstable Backlash</button>`:""}</div>`,backlash?8000:5000);}
  else{
    const i=(c.companions||[]).findIndex(x=>x.id===t);
    if(i<0){renderTab();return;}
    const p=c.companions[i];
    lastHpUndo={t,hp:+p.hpCur||0,active:p.active,conc:c.concentration};
    compHp(i,d);
    toast(`<div><b>${esc(p.name)} ${fmt(d)}</b></div>
      <div class="big">${p.hpCur}<span style="font-size:16px;color:var(--dim)"> / ${p.hpMax}</span></div>
      <div class="dice-adv"><button class="pill" onclick="undoHp()">↩ Undo</button></div>`,5000);}
  renderTab();}
function undoHp(){const c=cur();const u=lastHpUndo;
  if(!c||!u){toast("Nothing to undo");return;}
  lastHpUndo=null;
  if(u.t==="c"){
    c.hp={...u.hp};c.deathSaves={...u.death};c.concentration=u.conc;c.activeBuffs=[...u.buffs];
    (c.companions||[]).forEach((p,j)=>{if(u.comps&&u.comps[j]!==undefined)p.active=u.comps[j];});}
  else{const p=(c.companions||[]).find(x=>x.id===u.t);
    if(p){p.hpCur=u.hp;p.active=u.active;}
    c.concentration=u.conc;}
  touch();renderTab();toast("↩ Undone");}
/* Damage… / Heal… for an ally: type an exact amount. It goes through the same commit as the ± buttons,
   so the toast, ↩ Undo, 0-HP dismissal and concentration release all behave identically. */
function compHpPrompt(id,sign){const c=cur();const p=c&&(c.companions||[]).find(x=>x.id===id);if(!p)return;
  const v=prompt((sign<0?"Damage to ":"Healing for ")+p.name);if(v===null)return;
  const n=Math.abs(Math.floor(+v||0));
  if(!n){toast("Enter a whole number above 0");return;}
  if(hpPending.t)commitHp(); /* land any ± taps first, so the typed amount is its own event */
  tallyHp(id,sign*n);commitHp();}
/* Damage… / Heal… for the character: same commit as the ± buttons (toast, ↩ Undo, concentration
   check, Unstable Backlash offer) — and the same as the allies' version below. */
function hpPrompt(sign){const v=prompt(sign<0?"Damage taken":"Healing received");if(v===null)return;
  const n=Math.abs(Math.floor(+v||0));
  if(!n){toast("Enter a whole number above 0");return;}
  if(hpPending.t)commitHp(); /* land any ± taps first, so the typed amount is its own event */
  tallyHp("c",sign*n);commitHp();}
function tempHpPrompt(){const v=prompt("Temporary HP");if(v===null)return;cur().hp.temp=Math.max(0,+v||0);touch();renderTab();}
function editHp(){explainHP();}
function setDeath(k,i){const c=cur();c.deathSaves[k]=c.deathSaves[k]===i?i-1:i;touch();renderTab();
  if(c.deathSaves.s>=3)toast("💚 Stabilized!");if(c.deathSaves.f>=3)toast("💀 Character has died…");}
/* Death saves: the app rolls and reads the result, but you tap to record it —
   the dots stay yours to correct. */
function deathSavePenalty(c){return c.edition==="2024"?-2*Math.max(0,+c.exhaustion||0):0;}
function rollDeathSave(skipOffer){const c=cur();if(!c)return;
  const sv=!skipOffer&&c.hp.current<=0&&searingVengeanceReady(c);
  if(sv){const i=c.features.indexOf(sv);
    openModal(`<h2>Death save ${XBTN}</h2>
     <p>☀️ <b>Searing Vengeance</b> is ready: instead of rolling, spring back up with half your HP and blast nearby foes with radiant light.</p>
     <div class="row"><button class="btn" onclick="closeModal();searingVengeance(${i})">☀️ Searing Vengeance</button>
      <button class="btn ghost" onclick="closeModal();rollDeathSave(true)">🎲 Roll the death save</button></div>`);
    return;}
  const pen=deathSavePenalty(c);
  const r=rollDie(20),total=r+pen;
  let outcome,act;
  if(r===20){outcome='<span class="good">Natural 20 — you regain 1 hit point and are conscious.</span>';act="revive";}
  else if(r===1){outcome='<span class="warn">Natural 1 — that counts as two failures.</span>';act="fail2";}
  else if(total>=10){outcome='<span class="good">Success</span> (DC 10).';act="succ";}
  else{outcome='<span class="warn">Failure</span> (DC 10).';act="fail";}
  logRoll("Death save",total,"d20 "+r+(pen?" "+fmt(pen):""));
  toast(`<div><b>Death save</b></div>${bigHtml(total)}
    <div class="dim">d20: ${r}${pen?" "+fmt(pen)+" (exhaustion)":""} · DC 10</div>
    <div style="margin-top:4px">${outcome}</div>
    <div class="dice-adv"><button class="pill on" onclick="applyDeathSave('${act}')">Record it</button>
      <button class="pill" onclick="toast('Not recorded')">Ignore</button></div>`,9000);}
function applyDeathSave(act){const c=cur();if(!c)return;
  if(act==="revive"){c.deathSaves={s:0,f:0};c.hp.current=Math.max(1,c.hp.current);touch();renderTab();
    toast("💚 Back on your feet with 1 HP");return;}
  if(act==="succ")c.deathSaves.s=Math.min(3,c.deathSaves.s+1);
  if(act==="fail")c.deathSaves.f=Math.min(3,c.deathSaves.f+1);
  if(act==="fail2")c.deathSaves.f=Math.min(3,c.deathSaves.f+2);
  touch();renderTab();
  if(c.deathSaves.s>=3)toast("💚 Stabilised — you stop dying (still unconscious at 0 HP).",5000);
  else if(c.deathSaves.f>=3)toast("💀 Three failures — your character has died.",6000);
  else toast("Death saves: "+c.deathSaves.s+" ✅ / "+c.deathSaves.f+" ❌");}
function toggleCondition(cd){const c=cur();
  c.conditions.includes(cd)?c.conditions=c.conditions.filter(x=>x!==cd):c.conditions.push(cd);
  touch();renderTab();}
/* ---- condition reference & custom buffs ---- */
function conditionsInfo(){const c=cur();
  openModal(`<h2>Conditions ${XBTN}</h2>
   ${CONDITIONS.map(cd=>`<div class="li ${c&&c.conditions.includes(cd)?"open":""}">
     <div class="li-head" onclick="this.parentElement.classList.toggle('open')">
       <div class="li-title">${cd}${c&&c.conditions.includes(cd)?' <span class="tag" style="color:var(--red);border-color:var(--red)">active</span>':""}</div></div>
     <div class="li-body"><p>${esc(CONDITION_TEXT[cd]||"")}</p></div></div>`).join("")}
   <div class="li open"><div class="li-head"><div class="li-title">Exhaustion</div></div>
     <div class="li-body"><p>${esc(EXHAUSTION_TEXT).replace(/\n/g,"</p><p>")}</p></div></div>`);}
function editCustomBuff(i){const c=cur();
  const b=i>=0?c.customBuffs[i]:{name:"",note:"",conc:false,fx:[],d20:null};
  openModal(`<h2>${i>=0?"Edit":"New"} buff ${XBTN}</h2>
   <div class="grid2"><div><label>Name</label><input id="cb_name" value="${esc(b.name)}"></div>
   <div><label>Note (shown when toggled)</label><input id="cb_note" value="${esc(b.note||"")}"></div></div>
   <div class="spacer"></div>
   <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px"><input type="checkbox" id="cb_conc" ${b.conc?"checked":""}> Requires concentration</label>
   <div class="spacer"></div>
   ${fxEditor(b.fx,"buff")}
   <div class="spacer"></div>
   <div class="grid2">
    <div><label>d20 dice (e.g. 1d4, -1d4)</label><input id="cb_d20" value="${esc(b.d20?b.d20.dice:"")}"></div>
    <div><label>Applies to</label><div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:6px">
      ${["attack","save","check"].map(k=>`<label style="display:flex;align-items:center;gap:4px;text-transform:none;font-size:13px;margin:0"><input type="checkbox" class="cb_on" value="${k}" ${b.d20&&b.d20.on.includes(k)?"checked":""}>${k}s</label>`).join("")}</div></div>
</div>
   <div class="dim" style="margin-top:3px">Extra damage dice (Hex, Enlarge…): add a damage bonus above with a dice value such as 1d6.</div>
   <div class="spacer"></div><div class="row">
   ${i>=0?`<button class="btn danger" onclick="deleteCustomBuff(${i})">Delete</button>`:""}
   <button class="btn" onclick="saveCustomBuff(${i})">Save</button></div>`);}
/* Custom buffs: pick one to edit or delete */
function customBuffsModal(){const c=cur();const l=c.customBuffs||[];
  if(!l.length){editCustomBuff(-1);return;}
  openModal(`<h2>🔆 Your custom buffs ${XBTN}</h2>
   ${l.map((b,i)=>`<button class="btn ghost" style="width:100%;margin-bottom:6px;text-align:left" onclick="editCustomBuff(${i})">${esc(b.ic||"🔆")} ${esc(b.name)}${buffOn(c,b.name)?' <span class="dim">· active</span>':""}</button>`).join("")}
   <div class="spacer"></div><button class="btn" style="width:100%" onclick="editCustomBuff(-1)">＋ New custom buff</button>`);}
/* A buff that goes away (deleted) or changes name takes its active state, target and concentration with it. */
function renameBuffRefs(c,from,to){
  c.activeBuffs=(c.activeBuffs||[]).map(x=>x===from?to:x).filter(Boolean);
  if(c.buffTargets&&c.buffTargets[from]){if(to)c.buffTargets[to]=c.buffTargets[from];delete c.buffTargets[from];}
  if(c.concentration===from)c.concentration=to||null;}
function deleteCustomBuff(i){const c=cur();const b=c.customBuffs[i];if(!b)return;
  c.customBuffs.splice(i,1);renameBuffRefs(c,b.name,null);touch();closeModal();renderTab();toast("🗑️ "+esc(b.name)+" deleted");}
function saveCustomBuff(i){const c=cur();
  const on=$$(".cb_on").filter(x=>x.checked).map(x=>x.value);
  const d20d=$("#cb_d20").value.trim();
  const old=i>=0?c.customBuffs[i]:{};
  const b={name:$("#cb_name").value.trim()||"Buff",ic:safeIcon(old.ic)||"🔆",note:$("#cb_note").value.trim(),
    conc:$("#cb_conc").checked,fx:fxCollect(),
    d20:d20d&&on.length?{on,dice:d20d}:null};
  const clash=allBuffs(c).find(x=>x!==old&&x.name.toLowerCase()===b.name.toLowerCase());
  if(clash){toast("⚠️ There is already a buff called "+esc(clash.name)+" — pick another name");return;}
  if(i>=0&&old.name!==b.name)renameBuffRefs(c,old.name,b.name);
  if(i>=0&&old.conc&&!b.conc&&c.concentration===b.name)c.concentration=null; /* no longer a concentration buff */
  i>=0?c.customBuffs[i]=b:c.customBuffs.push(b);
  touch();closeModal();renderTab();}
/* ---- resistances / immunities / vulnerabilities ---- */
function grantedDefs(c){ /* from item/feature effects like resist.fire */
  const out=[];
  activeEffects(c).forEach(e=>{const m=/^(resist|immune|vuln)\.([a-z]+)$/.exec(e.t||"");
    if(m)out.push({s:m[1],t:m[2]+(e.from&&DMG_SOURCES[e.from]?" from "+DMG_SOURCES[e.from]:""),src:e.src});});
  return out;}
/* Every damage defense the character has, in one shape: {s:"resist"|"immune"|"vuln", t:type|"all", from?, src}.
   Free-text entries (no type) can't be applied automatically and come back in `text`. */
function defenseEntries(c){
  const d=c.defenses||{},list=[],text=[];
  Object.keys(d.dmg||{}).forEach(t=>{const s=d.dmg[t],ty=normDmgType(t);if(DEF_STATES[s]&&ty)list.push({s,t:ty,src:"Resistances & Immunities"});});
  (d.custom||[]).forEach(x=>{const ty=x.dt==="all"?"all":normDmgType(x.dt);
    if(ty&&DEF_STATES[x.s])list.push({s:x.s,t:ty,from:DMG_SOURCES[x.from]?x.from:undefined,src:x.t});else text.push({s:x.s,t:x.t,src:"Resistances & Immunities"});});
  activeEffects(c).forEach(e=>{const m=/^(resist|immune|vuln)\.([a-z]+)$/.exec(e.t||"");
    if(m){const ty=m[2]==="all"?"all":normDmgType(m[2]);if(ty)list.push({s:m[1],t:ty,from:DMG_SOURCES[e.from]?e.from:undefined,src:e.src});}
    const cm=/^custom\.(resist|immune|vuln)$/.exec(e.t||"");if(cm&&e.v)text.push({s:cm[1],t:String(e.v),src:e.src});});
  return {list,text};}
const DEF_TO={resist:"Resistant to",immune:"Immune to",vuln:"Vulnerable to"};
const defLine=e=>DEF_TO[e.s]+" "+(e.t==="all"?"all damage":e.t)+(e.from?" from "+DMG_SOURCES[e.from]:"")+" ("+e.src+")";
/* Damage after your defenses. type: any spelling of a damage type (case and spaces don't matter); source: "" (not
   sure), "weapon" (nonmagical attack), "magicweapon", "spell", "other". Immunity → 0; resistance halves (round down);
   vulnerability doubles; resistance and vulnerability both apply, in that order. Several resistances don't stack.
   A defense limited to a source is only used when the source is known ("maybe" otherwise). */
function damageAfterDefenses(c,n,type,source){
  n=Math.max(0,Math.floor(+n||0));const T=normDmgType(type);const {list,text}=defenseEntries(c);
  const r={final:n,type:T,applied:[],maybe:[],text,all:list};
  if(!T)return r;
  const rel=list.filter(e=>e.t===T||e.t==="all");
  const srcOk=e=>!e.from||(e.from==="nonmagical"?source==="weapon":e.from===source);
  r.maybe=source?[]:rel.filter(e=>e.from);
  const on=rel.filter(srcOk);
  const imm=on.find(e=>e.s==="immune"),rs=on.find(e=>e.s==="resist"),vu=on.find(e=>e.s==="vuln");
  if(imm){r.applied.push([defLine(imm),-n]);r.final=0;return r;}
  let v=n;
  if(rs){const h=Math.floor(v/2);r.applied.push([defLine(rs),h-v]);v=h;}
  if(vu){r.applied.push([defLine(vu),v]);v*=2;}
  r.final=v;return r;}
/* 💥 Damage taken: amount, optional type and source, critical hit while at 0 HP. "Don't ask again" brings back the
   plain amount prompt (reset in ⚙️). */
let _dmgForm={type:"",source:""};
const DMG_SRC_OPTS=[["weapon","Weapon or natural attack (nonmagical)"],["magicweapon","Magic weapon"],["spell","Spell"],["other","Other"]];
function damagePrompt(){const c=cur();if(!c)return;
  if((c.dontAsk||{}).dmgDetails){hpPrompt(-1);return;}
  _dmgForm={type:"",source:""};
  openModal(`<h2>💥 Damage taken ${XBTN}</h2>
   <label>Amount</label><input id="dmgN" type="number" min="1" inputmode="numeric" oninput="dmgPreview()">
   <div class="spacer"></div><label>Damage type <span class="dim">(optional)</span></label>
   <div class="cond-grid" id="dmgT">${DMG_TYPES.map(t=>`<button class="pill" data-v="${t}" onclick="dmgPick('type','${t}')">${t}</button>`).join("")}</div>
   <div class="spacer"></div><label>Where it came from <span class="dim">(optional)</span></label>
   <div class="cond-grid" id="dmgS">${DMG_SRC_OPTS.map(([k,l])=>`<button class="pill" data-v="${k}" onclick="dmgPick('source','${k}')">${l}</button>`).join("")}</div>
   ${c.hp.current<=0?`<label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin-top:8px"><input type="checkbox" id="dmgCrit"> Critical hit (two death-save failures)</label>`:""}
   <div id="dmgOut" class="card" style="background:var(--card2);margin-top:10px"></div>
   <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px"><input type="checkbox" id="dmgSkip"> Next time just ask for the amount (don't ask again)</label>
   <div class="spacer"></div><button class="btn danger" style="width:100%" onclick="dmgApply()">Apply damage</button>`);
  dmgPreview();setTimeout(()=>{const el=$("#dmgN");if(el)el.focus();},50);}
function dmgPick(k,v){_dmgForm[k]=_dmgForm[k]===v?"":v; /* tap again to clear */
  $$(k==="type"?"#dmgT .pill":"#dmgS .pill").forEach(p=>p.classList.toggle("on",p.dataset.v===_dmgForm[k]));dmgPreview();}
function dmgPreview(){const c=cur();const out=$("#dmgOut");if(!c||!out)return;
  const n=Math.max(0,Math.floor(+($("#dmgN")||{}).value||0));const r=damageAfterDefenses(c,n,_dmgForm.type,_dmgForm.source);
  const li=x=>`<div class="dim" style="margin:2px 0">${x}</div>`;
  let h="";
  if(!r.type){h+=r.all.length||r.text.length?`<div><b>Your defenses</b> — pick a damage type to apply them:</div>${r.all.map(e=>li(esc(defLine(e)))).join("")}`:`<div class="dim">You have no resistances, immunities or vulnerabilities.</div>`;}
  else{h+=r.applied.length?r.applied.map(([l,v])=>`<div class="skrow"><div class="nm">${esc(l)}</div><div class="md">${fmt(v)}</div></div>`).join(""):`<div class="dim">No defense against ${esc(r.type)} damage${_dmgForm.source?" from this source":""}.</div>`;
    if(r.maybe.length)h+=`<div style="margin-top:6px"><b>Might apply</b> — pick where it came from:</div>${r.maybe.map(e=>li(esc(defLine(e)))).join("")}`;}
  if(r.text.length)h+=`<div style="margin-top:6px"><b>Check yourself</b> (written as text):</div>${r.text.map(e=>li(esc(DEF_TO[e.s]+" "+e.t+" ("+e.src+")"))).join("")}`;
  h+=`<div class="skrow" style="border-top:2px solid var(--line);margin-top:6px"><div class="nm"><b>Damage you take</b></div><div class="md">${r.final}</div></div>`;
  out.innerHTML=h;}
let _nextDmgCrit=false;
function dmgApply(){const c=cur();if(!c)return;
  const n=Math.floor(+($("#dmgN")||{}).value||0);if(!(n>0)){toast("Enter the damage first");return;}
  const r=damageAfterDefenses(c,n,_dmgForm.type,_dmgForm.source);
  if($("#dmgSkip")&&$("#dmgSkip").checked)(c.dontAsk=c.dontAsk||{}).dmgDetails=true;
  const crit=!!($("#dmgCrit")&&$("#dmgCrit").checked);
  closeModal();
  if(!r.final){touch();toast("🛡️ No damage — "+esc(r.applied.length?r.applied[0][0]:"immune"));return;}
  if(hpPending.t)commitHp();
  _nextDmgCrit=crit;tallyHp("c",-r.final);commitHp();}
function grantedCondImm(c){ /* from item/feature effects like condimm.Charmed */
  const out=[];
  activeEffects(c).forEach(e=>{const m=/^condimm\.(\w+)$/.exec(e.t||"");
    if(m)out.push({t:m[1],src:e.src});});
  return out;}
function grantedCustomDefs(c){ /* from item/feature effects like custom.resist with free text value */
  const out=[];
  activeEffects(c).forEach(e=>{const m=/^custom\.(resist|immune|vuln)$/.exec(e.t||"");
    if(m&&e.v)out.push({s:m[1],t:String(e.v),src:e.src});});
  return out;}
function defCount(c){const d=c.defenses||{dmg:{},condimm:[],custom:[]};
  /* dedupe against granted entries so the badge matches the list defSummary draws */
  const dmg=new Set(Object.keys(d.dmg||{}).map(t=>d.dmg[t]+"|"+t));
  grantedDefs(c).forEach(x=>dmg.add(x.s+"|"+x.t));
  const ci=new Set(d.condimm||[]);
  grantedCondImm(c).forEach(x=>ci.add(x.t));
  const cust=new Set((d.custom||[]).map(x=>x.s+"|"+x.t));
  grantedCustomDefs(c).forEach(x=>cust.add(x.s+"|"+x.t));
  return dmg.size+ci.size+cust.size;}
function defSummary(c){const d=c.defenses||{dmg:{},condimm:[],custom:[]};
  const g=grantedDefs(c);
  const rows=[];
  const gx=grantedCustomDefs(c);
  for(const key of ["resist","immune","vuln"]){
    const manual=DMG_TYPES.filter(t=>d.dmg[t]===key);
    const granted=[...new Set(g.filter(x=>x.s===key&&!manual.includes(x.t)).map(x=>x.t))].map(t=>t+' <span style="color:var(--gold)">✦</span>');
    const custom=(d.custom||[]).filter(x=>x.s===key).map(x=>"<i>"+esc(x.t)+"</i>");
    const grantedCustom=[...new Set(gx.filter(x=>x.s===key).map(x=>x.t))].map(t=>'<i>'+esc(t)+'</i> <span style="color:var(--gold)">✦</span>');
    const list=[...manual,...granted,...custom,...grantedCustom];
    if(list.length)rows.push(`<div style="margin:3px 0"><span style="color:${DEF_STATES[key][1]};font-weight:600">${DEF_STATES[key][0]}:</span> ${list.join(", ")}</div>`);}
  const manualCI=d.condimm||[];
  const grantedCI=[...new Set(grantedCondImm(c).filter(x=>!manualCI.includes(x.t)).map(x=>x.t))].map(t=>t+' <span style="color:var(--gold)">✦</span>');
  const ci=[...manualCI,...grantedCI];
  if(ci.length)rows.push(`<div style="margin:3px 0"><span style="color:var(--blue);font-weight:600">Condition immune:</span> ${ci.join(", ")}</div>`);
  return rows.join("");}
function editDefenses(){const c=cur();const d=c.defenses;
  const g=grantedDefs(c);
  openModal(`<h2>Resistances & Immunities ${XBTN}</h2>
   <p class="dim">Tap a damage type to cycle: none → <span style="color:var(--green)">resistant</span> → <span style="color:var(--gold)">immune</span> → <span style="color:var(--red)">vulnerable</span>.</p>
   <div class="cond-grid">${DMG_TYPES.map(t=>{const s=d.dmg[t];
     const st=s?`border-color:${DEF_STATES[s][1]};color:${DEF_STATES[s][1]}`:"";
     return `<button class="pill" style="${st}" onclick="cycleDef('${t}')">${t}${s?" · "+DEF_STATES[s][0][0]:""}</button>`;}).join("")}</div>
   ${g.length?`<p class="dim" style="margin-top:8px">✦ From items & features (automatic): ${[...new Set(g.map(x=>DEF_STATES[x.s][0]+" "+x.t+" ("+esc(x.src)+")"))].join(" · ")}</p>`:""}
   <hr><h3>Custom / flavour</h3>
   <p class="dim">Non-standard entries — e.g. "bludgeoning from nonmagical attacks".</p>
   ${(d.custom||[]).map((x,i)=>`<div class="row" style="margin-bottom:6px">
     <span class="pill" style="flex:1;justify-content:space-between">${esc(x.t)} <b style="color:${DEF_STATES[x.s][1]}">${DEF_STATES[x.s][0]}</b></span>
     <button class="iconbtn" style="flex:none" onclick="cur().defenses.custom.splice(${i},1);touch();editDefenses()">✕</button></div>`).join("")}
   <div class="row"><select id="cdf_s" style="max-width:140px"><option value="resist">Resistant</option><option value="immune">Immune</option><option value="vuln">Vulnerable</option></select>
     <select id="cdf_dt"><option value="all">all damage</option>${DMG_TYPES.map(t=>`<option>${t}</option>`).join("")}<option value="">(other — type it)</option></select></div>
   <div class="row" style="margin-top:6px"><select id="cdf_from"><option value="">from any source</option>${Object.keys(DMG_SOURCES).map(k=>`<option value="${k}">from ${DMG_SOURCES[k]}</option>`).join("")}</select>
     <input id="cdf_t" placeholder="note or other text (optional)">
     <button class="btn small" style="flex:none" onclick="addCustomDef()">Add</button></div>
   <p class="dim">Entries with a damage type are applied by 💥 Damage…; free text is shown there as a reminder.</p>
   <hr><h3>Condition immunities</h3><div class="spacer"></div>
   <div class="cond-grid">${CONDITIONS.map(cd=>`<button class="pill ${d.condimm.includes(cd)?"on":""}" onclick="toggleCondImm('${cd}')">${cd}</button>`).join("")}</div>
   ${grantedCondImm(c).length?`<p class="dim" style="margin-top:8px">✦ From items & features: ${[...new Set(grantedCondImm(c).map(x=>x.t+" ("+esc(x.src)+")"))].join(" · ")}</p>`:""}
   <div class="spacer"></div>
   <p class="dim">Items and features can also grant all of these automatically — add a "Resist …" or "Immune: condition" entry in their Effects section.</p>
   <button class="btn" style="width:100%" onclick="closeModal();renderTab()">Done</button>`);}
function addCustomDef(){const s=$("#cdf_s").value,dt=$("#cdf_dt").value,from=$("#cdf_from").value,note=$("#cdf_t").value.trim();
  if(!dt&&!note){toast("Pick a damage type or describe it");return;}
  const e={s,t:note||((dt==="all"?"all damage":dt)+(from?" from "+DMG_SOURCES[from]:""))};
  if(dt){e.dt=dt;if(DMG_SOURCES[from])e.from=from;}
  cur().defenses.custom.push(e);touch();editDefenses();}
function cycleDef(t){const d=cur().defenses;
  const order=[undefined,"resist","immune","vuln"];
  d.dmg[t]=order[(order.indexOf(d.dmg[t])+1)%4];
  if(!d.dmg[t])delete d.dmg[t];
  touch();editDefenses();}
function toggleCondImm(cd){const d=cur().defenses;
  d.condimm.includes(cd)?d.condimm=d.condimm.filter(x=>x!==cd):d.condimm.push(cd);
  touch();editDefenses();}
function toggleHitDie(die,i){const c=cur();const p=hitDicePools(c).find(x=>x.die===die);if(!p)return;
  c.hitDice.used[die]=i<p.used?i:i+1;touch();renderTab();}
/* Spend a hit die: with several sizes (multiclass) you pick which one. */
function spendHitDie(die){const c=cur();
  const avail=hitDicePools(c).filter(p=>p.used<p.total);
  if(!avail.length){toast("No hit dice left");return;}
  if(!die&&avail.length>1){openModal(`<h2>🎲 Spend which hit die? ${XBTN}</h2>${avail.map(p=>`<button class="btn ghost" style="width:100%;margin-bottom:6px" onclick="closeModal();spendHitDie('${p.die}')">${p.die} <span class="dim">· ${p.total-p.used} left · average ${hdAvg(p.die)} ${fmt(amod(c,"con"))}</span></button>`).join("")}`);return;}
  const p=die?avail.find(x=>x.die===die):avail[0];if(!p){toast("No "+esc(die)+" left");return;}
  const r=rollDie(dieSize(p.die));const heal=Math.max(1,r+amod(c,"con"));
  c.hitDice.used[p.die]=p.used+1;c.hp.current=Math.min(maxHP(c),c.hp.current+heal);touch();renderTab();
  toast(`<b>Hit die</b><div class="big">+${heal} HP</div><div class="dim">${p.die}: ${r} ${fmt(amod(c,"con"))} CON</div>`,4000);}
/* Long rest: 2024 gives back every spent hit die; 2014 half your total (at least one), largest dice first. */
function regainHitDice(c){const pools=hitDicePools(c);
  let back=c.edition==="2024"?Infinity:Math.max(1,Math.floor(pools.reduce((s2,p)=>s2+p.total,0)/2));
  pools.forEach(p=>{const n=Math.min(p.used,back);back-=n;c.hitDice.used[p.die]=p.used-n;if(!c.hitDice.used[p.die])delete c.hitDice.used[p.die];});}
function shortRest(){const c=cur();
  if(c.spellcasting.pact.max>0){c.spellcasting.pact.used=0;}
  let n=0;c.features.forEach(f=>{if(!f.uses)return;const mx=maxUses(c,f);
    if(f.recharge==="short"){f.usesLeft=mx;n++;}
    else if(f.recharge==="short1"&&(f.usesLeft??mx)<mx){f.usesLeft=Math.min(mx,(f.usesLeft??mx)+1);n++;}});
  c.spellcasting.spells.forEach(s=>{if(s.uses&&s.recharge==="short"&&(s.usesLeft??s.uses)<s.uses){s.usesLeft=+s.uses;n++;}});
  const cr=celestialResilience(c);
  touch();renderTab();toast("🌙 Short rest — pact slots"+(n?" and "+n+" feature"+(n>1?"s":""):"")+" restored. Spend hit dice to heal."+(cr?" ☀️ "+cr+" temp HP (Celestial Resilience).":""));}
function longRest(){if(!confirm("Take a long rest? Restores HP, spell slots and "+(((cur()||{}).edition==="2024")?"all":"half")+" your hit dice."))return;
  const c=cur();
  c.activeBuffs=[];c.buffTargets={};c.concentration=null;c.wildSurge=null; /* temporary effects end first, so a buff's extra max HP doesn't linger */
  c.hp.current=maxHP(c);c.hp.temp=0;
  for(let l=1;l<=9;l++)c.spellcasting.slots[l].used=0;
  c.spellcasting.pact.used=0;
  regainHitDice(c);
  c.deathSaves={s:0,f:0};c.exhaustion=Math.max(0,c.exhaustion-1);
  c.features.forEach(f=>{if(f.uses)f.usesLeft=maxUses(c,f);});
  c.spellcasting.spells.forEach(s=>{if(s.uses)s.usesLeft=+s.uses;}); /* incl. 🌅 dawn & 🌙 */
  const gone=dismissConcSummons(c);
  const cr=celestialResilience(c); /* after temp HP reset: the rest ends, then the patron's gift arrives */
  touch();renderTab();toast("☀️ Long rest complete!"+(gone?" ("+gone+" summon"+(gone>1?"s":"")+" dismissed)":"")+(cr?" ☀️ "+cr+" temp HP (Celestial Resilience).":""));}
function dmgPartRow(p){return `<div class="row dmgpart" style="margin-bottom:6px">
  <input class="dpD" placeholder="1d8+cha, 2d6+1, prof…" value="${esc(p&&p.d||"")}">
  <input class="dpT" placeholder="type (slashing, fire…)" value="${esc(p&&p.t||"")}">
  <button class="iconbtn" style="flex:none" onclick="this.parentElement.remove()">✕</button></div>`;}
/* Editor check for damage rows: returns a message naming what isn't understood, or "" when every row is fine. */
function dmgRowsBad(parts){const bad=[];
  (parts||[]).forEach(p=>{const r=parseDmg(null,p.d);if(r.bad.length)bad.push("“"+r.bad.join("”, “")+"” in "+p.d);});
  return bad.length?"⚠️ Damage not understood: "+esc(bad.join("; "))+". Use dice (1d8), numbers, or prof, level, str…cha, a class level, min()/max() — e.g. 1d8+cha.":"";}
/* attack editor damage row: weapons use dmgPartRow's two fields; spells add "+dice per slot level above" */
function atkPartRow(p){return `<div class="dmgpart" style="margin-bottom:6px"><div class="row">
  <input class="dpD" placeholder="1d8+cha, 2d6+1, prof…" value="${esc(p&&p.d||"")}">
  <input class="dpT" placeholder="type (slashing, fire…)" value="${esc(p&&p.t||"")}">
  <button class="iconbtn" style="flex:none" onclick="this.closest('.dmgpart').remove()">✕</button></div>
  <input class="dpU atkSpellOnly" style="margin-top:4px" placeholder="upcast: + dice per slot level above the spell's level, e.g. 1d6" value="${esc(p&&p.up||"")}"></div>`;}
let _atkDraft=null; /* a prefilled new attack (⚔️ Set up attack on a spell) */
const ATK_NEW=()=>({name:"",ability:"str",proficient:true,bonusMisc:0,kind:"melee",addAbility:true,magic:0,dmgParts:[{d:"",t:""}],notes:""});
function editAttack(i){const c=cur();const a=i>=0?c.attacks[i]:(_atkDraft||ATK_NEW());const guessed=i<0&&_atkDraft&&_atkDraft._guessed;_atkDraft=null;
  const spells=(c.spellcasting.spells||[]);
  const res=isSaveAtk(a)?a.save:isAutoAtk(a)?"auto":"";
  openModal(`<h2>${i>=0?"Edit":"New"} attack ${XBTN}</h2>
   ${guessed?`<p class="dim" style="margin-top:0">✨ Filled in from the ${a.kind==="ability"?"feature":"spell"}'s text — check the dice, the save and the ${a.kind==="ability"?"scaling":"upcast"} before saving.</p>`:""}
   <label>Name</label><input id="atkName" value="${esc(a.name)}"><div class="spacer"></div>
   <div class="grid3">
    <div><label>Ability</label><select id="atkAb"><option value="none" ${a.ability==="none"?"selected":""}>None</option>${ABILITIES.map(x=>`<option value="${x}" ${a.ability===x?"selected":""}>${ABL_NAMES[x]}</option>`).join("")}</select></div>
    <div><label>Type</label><select id="atkKind" onchange="atkKindChanged(${i})"><option value="melee" ${a.kind!=="ranged"&&a.kind!=="spell"&&a.kind!=="ability"?"selected":""}>Melee</option><option value="ranged" ${a.kind==="ranged"?"selected":""}>Ranged</option><option value="spell" ${a.kind==="spell"?"selected":""}>Spell</option><option value="ability" ${a.kind==="ability"?"selected":""}>Ability (feature)</option></select></div>
    <div class="atkWeaponOnly"><label>Magic (+N)</label><input id="atkMagic" type="number" value="${a.magic||0}"></div></div>
   <div class="atkResolve" style="margin-top:8px">
     <div class="atkAbilOnly"><div class="grid2">
      <div><label>Feature on the Features tab</label><select id="atkFeatRef"><option value="">Not linked</option>${(c.features||[]).map(f=>`<option value="${esc(featKey(f))}" ${a.featId===f.id?"selected":""}>${esc(f.name)}${maxUses(c,f)?" ("+maxUses(c,f)+" uses)":""}</option>`).join("")}${a.featId&&!featById(c,a.featId)?`<option value="" selected>⚠️ its feature is no longer on the Features tab</option>`:""}</select></div>
      <div><label>One more die at character levels</label><input id="atkTiers" value="${esc((a.tiers||[]).join(", "))}" placeholder="e.g. 5, 11, 17 — empty = doesn't scale"></div></div>
      <div class="dim" style="margin-top:3px">Linked: Use on the feature spends one of its uses and opens this attack. Abilities get only “Ability…” bonuses — not weapon or spell ones.</div>
      <div class="spacer"></div></div>
     <div class="atkSpellOnly">
     <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px"><input type="checkbox" id="atkUseCast" ${a.useCasting?"checked":""} onchange="atkKindShow()"> Use my spellcasting stats (${esc(String(c.spellcasting.ability||"").toUpperCase())}, proficient — same as the Spells tab)</label>
     <div class="spacer"></div>
     <div class="grid2">
      <div><label>Spell on the Spells tab</label><select id="atkSpellRef" onchange="atkKindShow()"><option value="">Not linked</option>${spells.map(s=>`<option value="${esc(spellKey(s))}" ${linkedSpell(c,a)===s?"selected":""}>${esc(s.name)} (${s.level?"lv "+s.level:"cantrip"})</option>`).join("")}${a.spellRef&&!linkedSpell(c,a)?`<option value="" selected>⚠️ its spell — no longer on the Spells tab</option>`:""}</select></div>
      <div class="atkSpLvBox"><label>Spell level</label><select id="atkSpLv">${[0,1,2,3,4,5,6,7,8,9].map(l=>`<option value="${l}" ${(+a.spellLevel||0)===l?"selected":""}>${l===0?"Cantrip":l}</option>`).join("")}</select></div></div>
     <div class="spacer"></div></div>
     <label>Resolved by</label><select id="atkSave" onchange="atkKindShow()">
      <option value="">Attack roll</option>${ABILITIES.map(x=>`<option value="${x}" ${res===x?"selected":""}>${ABL_NAMES[x]} saving throw</option>`).join("")}
      <option value="auto" ${res==="auto"?"selected":""}>Hits automatically (no roll, no save)</option></select>
     <div class="dim" id="atkDcNote" style="margin-top:3px"></div>
     <div class="atkSaveOnly" style="margin-top:6px"><div class="grid2">
      <div><label>On a successful save</label><select id="atkOnSave" onchange="atkKindShow()">
       <option value="half" ${a.onSave==="half"?"selected":""}>Half damage</option>
       <option value="none" ${a.onSave!=="half"&&a.onSave!=="text"?"selected":""}>No damage</option>
       <option value="text" ${a.onSave==="text"?"selected":""}>Other…</option></select></div>
      <div class="atkOnSaveTxt"><label>What happens</label><input id="atkOnSaveTxt" value="${esc(a.onSaveText||"")}" placeholder="e.g. pushed 5 ft, no other effect"></div></div></div>
     <div class="spacer"></div>
     <div class="grid2">
      <div><label id="atkCondLbl">Condition</label><select id="atkCond"><option value="">None</option>${CONDITIONS.map(x=>`<option ${a.cond===x?"selected":""}>${x}</option>`).join("")}</select></div>
      <div><label>Duration / details</label><input id="atkCondNote" value="${esc(a.condNote||"")}" placeholder="e.g. until the end of your next turn"></div></div>
     <div class="dim" style="margin-top:3px">Shown as a reminder — the app doesn't track enemies, so nothing is applied to them.</div>
     <div class="spacer"></div>
     <div class="grid3">
      <div><label>Rays / beams / darts</label><input id="atkRays" type="number" min="1" max="20" value="${Math.max(1,+a.rays||1)}"></div>
      <div class="atkUpRaysBox atkSpellOnly"><label>+ per slot level above</label><input id="atkUpRays" type="number" min="0" max="10" value="${+a.upRays||0}"></div>
      <div class="atkCantripBox atkSpellOnly"><label>Cantrip upgrade (5/11/17)</label><select id="atkCantrip">
       <option value="">None</option><option value="dice" ${a.cantripScale==="dice"?"selected":""}>More damage dice</option>
       <option value="rays" ${a.cantripScale==="rays"?"selected":""}>One more beam each tier</option></select></div></div>
     <div class="dim atkSpellOnly" style="margin-top:3px">Spells use your spell attack bonus or save DC and get spell bonuses (e.g. Radiant Soul on radiant/fire damage) — not weapon bonuses.</div></div>
   <div class="spacer"></div>
   <div class="grid2">
    <div><label id="atkMiscLbl">Misc to-hit bonus</label><input id="atkMisc" type="number" value="${a.bonusMisc||0}"></div>
    <div class="atkWeaponOnly"><label>Mastery (2024)</label><select id="atkMastery"><option value="">None</option>${Object.keys(MASTERIES).map(m=>`<option ${a.mastery===m?"selected":""}>${m}</option>`).join("")}</select></div></div>
   <div class="spacer"></div>
   <div class="grid2 atkWeaponOnly">
    <div><label>Ammunition (auto −1 per attack)</label><select id="atkAmmo">
      <option value="">None</option>
      ${(c.inventory.items||[]).filter(it=>it.cat==="Ammo").map(it=>`<option value="${esc(it.id||it.name)}" ${a.ammoId===(it.id||it.name)?"selected":""}>${esc(it.name)} (×${+it.qty||0})</option>`).join("")}</select></div></div>
   <div class="spacer"></div>
   <div class="row">
     <label class="atkManualStats" style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin:0"><input type="checkbox" id="atkProf" ${a.proficient?"checked":""}> Proficient (${fmt(profBonus(c))})</label>
     <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin:0"><input type="checkbox" id="atkAddAb" ${a.addAbility?"checked":""}> Add ability mod to damage</label></div>
   <div class="spacer"></div>
   <label>Damage — one row per type (split damage)</label>
   <div id="dmgParts">${(a.dmgParts&&a.dmgParts.length?a.dmgParts:[{d:"",t:""}]).map(atkPartRow).join("")}</div>
   <button class="btn ghost small" onclick="$('#dmgParts').insertAdjacentHTML('beforeend',atkPartRow());atkKindShow()">＋ Add damage type</button>
   <div class="spacer"></div><label>Notes</label><input id="atkNotes" value="${esc(a.notes||"")}">
   <div class="spacer"></div><div class="row">
   ${i>=0?`<button class="btn danger" onclick="cur().attacks.splice(${i},1);touch();closeModal();renderTab()">Delete</button>`:""}
   <button class="btn" onclick="saveAttack(${i})">Save</button></div>`);
  atkKindShow();}
/* Show the fields that make sense for the chosen attack type (weapons: magic, ammo, mastery; spells: link, how it
   resolves, save outcome, condition, rays, upcast, cantrip upgrade). */
function atkKindShow(){const k=($("#atkKind")||{}).value;const sp=k==="spell",abil=k==="ability";const show=(sel,on)=>$$(sel).forEach(e=>e.style.display=on?"":"none");
  show(".atkResolve",sp||abil);show(".atkSpellOnly",sp);show(".atkAbilOnly",abil);show(".atkWeaponOnly",!sp&&!abil);
  if(!sp&&!abil){show(".atkManualStats",true);const ab=$("#atkAb");if(ab)ab.disabled=false;const m=$("#atkMiscLbl");if(m)m.textContent="Misc to-hit bonus";return;}
  {const save=ABILITIES.includes($("#atkSave").value);
   show(".atkSaveOnly",save);show(".atkOnSaveTxt",save&&$("#atkOnSave").value==="text");
   $("#atkCondLbl").textContent=save?"Condition on a failed save":"Condition on a hit";
   $("#atkMiscLbl").textContent=save?"Misc DC bonus":"Misc to-hit bonus";
   $("#atkDcNote").textContent=!save?"":sp?"Targets save against your spell save DC.":"DC = 8 + the Ability chosen above + proficiency if Proficient is ticked (e.g. 8 + CON + prof).";}
  if(abil){show(".atkManualStats",true);$("#atkAb").disabled=false;return;}
  const c=cur();const useCast=$("#atkUseCast").checked;
  const ab=$("#atkAb");ab.disabled=useCast;if(useCast)ab.value=c.spellcasting.ability||ab.value;
  show(".atkManualStats",!useCast);
  const ref=$("#atkSpellRef").value;const s=ref?(c.spellcasting.spells||[]).find(x=>x.name===ref):null;
  show(".atkSpLvBox",!s);
  const lv=s?(+s.level||0):(+$("#atkSpLv").value||0);
  const res=$("#atkSave").value;const save=ABILITIES.includes(res);
  show(".atkSaveOnly",save);show(".atkOnSaveTxt",save&&$("#atkOnSave").value==="text");
  $("#atkCondLbl").textContent=save?"Condition on a failed save":"Condition on a hit";
  $("#atkMiscLbl").textContent=save?"Misc DC bonus":"Misc to-hit bonus";
  show(".atkCantripBox",lv===0);show(".atkUpRaysBox",lv>0);show(".dpU",lv>0);}
function atkKindChanged(i){const c=cur();
  if(i<0&&$("#atkKind").value==="ability"){$("#atkProf").checked=true;$("#atkAddAb").checked=false;}
  if(i<0&&$("#atkKind").value==="spell"){ /* sensible defaults for a new spell: casting stats, no ability mod on damage */
    $("#atkUseCast").checked=true;$("#atkAb").value=c.spellcasting.ability||"cha";$("#atkProf").checked=true;$("#atkAddAb").checked=false;}
  atkKindShow();}
function saveAttack(i){const c=cur();
  let badUp=[];
  const parts=$$("#dmgParts .dmgpart").map(r=>{const p={d:r.querySelector(".dpD").value.trim(),t:r.querySelector(".dpT").value.trim()};
    const u=(r.querySelector(".dpU")||{value:""}).value.trim();
    if(u){if(DIE_RE.test(u))p.up=u.replace(/\s+/g,"");else badUp.push(u);}
    return p;}).filter(p=>p.d);
  const a={name:$("#atkName").value.trim()||"Attack",ability:$("#atkAb").value,proficient:$("#atkProf").checked,
    kind:$("#atkKind").value,magic:+$("#atkMagic").value||0,addAbility:$("#atkAddAb").checked,
    bonusMisc:+$("#atkMisc").value||0,dmgParts:parts,notes:$("#atkNotes").value.trim(),
    ammoId:$("#atkAmmo").value||undefined,mastery:$("#atkMastery").value||undefined};
  if(a.kind==="spell"||a.kind==="ability"){ /* weapon-only fields don't apply to spells and abilities */
    a.magic=0;delete a.ammoId;delete a.mastery;
    const sv=$("#atkSave").value;
    if(ABILITIES.includes(sv)){a.save=sv;a.onSave=$("#atkOnSave").value;
      if(a.onSave==="text"){a.onSaveText=$("#atkOnSaveTxt").value.trim();if(!a.onSaveText)a.onSave="none";}}
    else if(sv==="auto")a.autoHit=true;
    const cd=$("#atkCond").value;if(CONDITIONS.includes(cd))a.cond=cd;
    const cn=$("#atkCondNote").value.trim();if(cn)a.condNote=cn;
    const rays=Math.max(1,Math.min(20,Math.floor(+$("#atkRays").value||1)));if(rays>1)a.rays=rays;}
  if(a.kind==="ability"){
    if(!parts.length){toast("⚠️ An ability attack needs a damage row — abilities that don't deal damage stay on the Features tab",6000);return;}
    const f=featById(c,$("#atkFeatRef").value);
    if(f){const other=featAttackIndex(c,f);
      if(other>=0&&other!==i){toast("⚠️ "+esc(f.name)+" already has an attack — edit that one instead");return;}
      a.featId=f.id;}
    const t=sanitizeTiers($("#atkTiers").value);if(t.length)a.tiers=t;
    a.dmgParts.forEach(p=>delete p.up);}
  else if(a.kind==="spell"){
    if($("#atkUseCast").checked){a.useCasting=true;a.ability=c.spellcasting.ability||a.ability;a.proficient=true;}
    const ref=$("#atkSpellRef").value;const s=ref?(c.spellcasting.spells||[]).find(x=>x.id===ref):null;
    if(s){const other=linkedAttackIndex(c,s);
      if(other>=0&&other!==i){toast("⚠️ "+esc(s.name)+" already has an attack — edit that one instead");return;}
      a.spellRef=spellKey(s);}
    a.spellLevel=s?(+s.level||0):Math.max(0,Math.min(9,+$("#atkSpLv").value||0)); /* fallback if the spell is removed later */
    if(a.spellLevel>0){const ur=Math.max(0,Math.min(10,Math.floor(+$("#atkUpRays").value||0)));if(ur)a.upRays=ur;}
    else{const cs=$("#atkCantrip").value;if(cs==="dice"||cs==="rays")a.cantripScale=cs;
      a.dmgParts.forEach(p=>delete p.up);} /* cantrips don't upcast */
  }else a.dmgParts.forEach(p=>delete p.up);
  {const bad=dmgRowsBad(parts);if(bad){toast(bad,6000);return;}}
  if(badUp.length)toast("⚠️ Upcast dice must look like 1d6 — ignored “"+esc(badUp.join(", "))+"”",4500);
  {const ab=attackAbility(c,a);
   if(a.addAbility&&ab&&parts.some(p=>parseDmg(null,p.d).terms.some(t=>t.src.toLowerCase()===ab)))
     toast("⚠️ "+ABL_NAMES[ab]+" is both in a damage row and ticked “Add ability mod to damage” — it counts twice. Untick one if that's not intended.",6000);}
  if(i>=0&&c.attacks[i].itemId)a.itemId=c.attacks[i].itemId;
  i>=0?c.attacks[i]=a:c.attacks.push(a);touch();closeModal();renderTab();}
