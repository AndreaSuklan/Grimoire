/* Grimoire self-tests — loaded by index.html only when the URL has ?selftest=1 (see init()), so phones
   never download them. A classic script: it shares the app's globals, so tests call app functions
   directly and may swap them for stubs (save, toast, openModal…), which runSelfTests restores at the end.
   Run headless with `npm test`. */
/* Regression harness for the pure logic. Never touches localStorage, and restores your real characters
   when it finishes. */
function runSelfTests(){
  const results=[];
  const t=(name,fn)=>{try{fn();results.push({name,ok:true});}
    catch(e){results.push({name,ok:false,msg:(e&&e.message)||String(e)});}};
  const eq=(a,b,m)=>{if(a!==b)throw new Error((m?m+": ":"")+"expected "+JSON.stringify(b)+", got "+JSON.stringify(a));};
  const ok=(v,m)=>{if(!v)throw new Error(m||"expected truthy");};
  const rng=(a,lo,hi,m)=>{if(!(a>=lo&&a<=hi))throw new Error((m?m+": ":"")+a+" not in ["+lo+"–"+hi+"]");};

  /* isolate: snapshot the real db and stub every side effect */
  const snapshot=JSON.stringify(db);
  const real={save,toast,openModal,closeModal,renderTab,confirm:window.confirm,prompt:window.prompt};
  save=()=>{};toast=()=>{};openModal=()=>{};closeModal=()=>{};renderTab=()=>{};
  window.confirm=()=>true;window.prompt=()=>null;
  const mk=mut=>{const c=migrate(newCharacter());db.characters=[c];db.currentId=c.id;if(mut)mut(c);return c;};

  try{
  /* ---- dice ---- */
  t("d20 stays in range",()=>{for(let i=0;i<400;i++)rng(rollDie(20),1,20);});
  t("d1 always rolls 1",()=>eq(rollDie(1),1));
  t("every face of a d6 is reachable",()=>{const seen=new Set();
    for(let i=0;i<600;i++)seen.add(rollDie(6));eq(seen.size,6);});
  t("rollExpr parses 2d6+3",()=>{const r=rollExpr("2d6+3");ok(r);rng(r.total,5,15);});
  t("rollExpr handles a negative modifier",()=>{const r=rollExpr("1d4-1");ok(r);rng(r.total,0,3);});
  t("rollExpr rejects text with no dice",()=>eq(rollExpr("no dice here"),null));

  /* ---- core maths ---- */
  t("ability modifiers",()=>{eq(mod(10),0);eq(mod(11),0);eq(mod(20),5);eq(mod(7),-2);eq(mod(1),-5);});
  t("proficiency bonus by level",()=>{const c=mk();
    [[1,2],[4,2],[5,3],[9,4],[13,5],[17,6],[20,6]].forEach(([lv,pb])=>{
      c.classes[0].level=lv;eq(profBonus(c),pb,"level "+lv);});});
  t("formula evaluation",()=>{const c=mk(x=>{x.classes[0].level=8;x.abilities.cha=18;});
    eq(evalFormula(c,3),3);eq(evalFormula(c,"prof"),3);eq(evalFormula(c,"level"),8);
    eq(evalFormula(c,"2*level"),16);eq(evalFormula(c,"max(1,cha)"),4);
    eq(evalFormula(c,"level>=17?6:level>=12?5:level>=6?4:level>=3?3:2"),4);});
  t("formulas cannot run arbitrary code",()=>{const c=mk();
    eq(evalFormula(c,"alert(1)"),0);eq(evalFormula(c,"window"),0);eq(evalFormula(c,"fetch('x')"),0);});
  t("escaping blocks HTML injection",()=>{
    eq(esc("<img src=x onerror=alert(1)>"),"&lt;img src=x onerror=alert(1)&gt;");
    eq(esc("Tom's"),"Tom&#39;s");});

  /* ---- skills & saves ---- */
  t("skill modifier: proficiency, expertise, jack of all trades",()=>{
    const c=mk(x=>{x.classes[0].level=5;x.abilities.dex=16;});
    eq(skillMod(c,"stealth"),3,"untrained");
    c.skills.stealth=1;eq(skillMod(c,"stealth"),6,"proficient");
    c.skills.stealth=2;eq(skillMod(c,"stealth"),9,"expertise");
    c.skills.stealth=0;c.jack=true;eq(skillMod(c,"stealth"),4,"jack of all trades");});
  t("saving throws add proficiency",()=>{const c=mk(x=>{x.classes[0].level=5;x.abilities.con=14;});
    eq(saveMod(c,"con"),2);c.saveProf.con=true;eq(saveMod(c,"con"),5);});

  /* ---- effects engine ---- */
  t("effects stack and '.all' reaches every member",()=>{
    const c=mk(x=>{x.classes[0].level=5;x.abilities.cha=16;
      x.features.push({name:"Aura of Protection",effects:[{t:"save.all",v:"max(1,cha)"}]},
                      {name:"Test ring",effects:[{t:"save.dex",v:1}]});});
    eq(bonusFor(c,"save.dex"),4,"aura 3 + specific 1");
    eq(bonusFor(c,"save.con"),3,"aura only");});
  t("item effects need the item equipped and attuned",()=>{
    const c=mk(x=>{x.inventory.items.push({id:"i1",name:"Cloak of Protection",cat:"Wondrous",qty:1,
      needsAttune:true,equipped:false,attuned:false,effects:[{t:"ac",v:1},{t:"save.all",v:1}]});});
    eq(bonusFor(c,"save.str"),0,"unequipped");
    c.inventory.items[0].equipped=true;eq(bonusFor(c,"save.str"),0,"equipped, not attuned");
    c.inventory.items[0].attuned=true;eq(bonusFor(c,"save.str"),1,"equipped and attuned");});
  t("ability-score effects feed through to the modifier",()=>{
    const c=mk(x=>{x.abilities.str=16;x.features.push({name:"Belt",effects:[{t:"abl.str",v:2}]});});
    eq(abl(c,"str"),18);eq(amod(c,"str"),4);});
  t("Tough raises max HP by 2 per level",()=>{
    const c=mk(x=>{x.classes[0].level=6;x.hp.max=40;
      x.features.push({name:"Tough",effects:[{t:"hpmax",v:"2*level"}]});});
    eq(maxHP(c),52);});

  /* ---- armour class ---- */
  t("AC: manual mode uses the typed number",()=>{const c=mk(x=>{x.acMode="manual";x.ac=17;});eq(acVal(c),17);});
  t("AC: unarmored is 10 + Dex",()=>{const c=mk(x=>{x.acMode="auto";x.abilities.dex=16;});eq(acVal(c),13);});
  t("AC: medium armour caps Dex and a shield adds 2",()=>{
    const c=mk(x=>{x.acMode="auto";x.abilities.dex=18;
      x.inventory.items.push({id:"a",name:"Half Plate",cat:"Armor",qty:1,equipped:true,armor:{base:15,dexCap:2},effects:[]},
                             {id:"s",name:"Shield",cat:"Shield",qty:1,equipped:true,effects:[]});});
    eq(acVal(c),19,"15 + 2 Dex + 2 shield");});
  t("AC: heavy armour ignores Dex",()=>{
    const c=mk(x=>{x.acMode="auto";x.abilities.dex=18;
      x.inventory.items.push({id:"a",name:"Plate",cat:"Armor",qty:1,equipped:true,armor:{base:18,dexCap:0},effects:[]});});
    eq(acVal(c),18);});
  t("AC: Unarmored Defense (Barbarian)",()=>{
    const c=mk(x=>{x.acMode="auto";x.classes=[{name:"Barbarian",subclass:"",level:3}];
      x.abilities.dex=14;x.abilities.con=16;
      x.features.push({name:"Unarmored Defense",desc:"AC equals 10 + Dex + your Constitution modifier",effects:[]});});
    eq(acVal(c),15,"10 + 2 Dex + 3 Con");});
  t("AC: the Defense style only counts while armoured",()=>{
    const c=mk(x=>{x.acMode="auto";x.abilities.dex=10;
      x.features.push({name:"Fighting Style: Defense",effects:[{t:"ac",v:1,when:"armored"}]});});
    eq(acVal(c),10,"no armour: style inactive");
    c.inventory.items.push({id:"a",name:"Chain Shirt",cat:"Armor",qty:1,equipped:true,armor:{base:13,dexCap:2},effects:[]});
    eq(acVal(c),14,"13 + 0 Dex + 1 Defense");});

  /* ---- spell slots ---- */
  t("slots: full caster table",()=>{const c=mk(x=>{x.classes=[{name:"Wizard",subclass:"",level:5}];});
    autoSlotsFromClasses(c);const sl=c.spellcasting.slots;
    eq(sl[1].max,4);eq(sl[2].max,3);eq(sl[3].max,2);eq(sl[4].max,0);});
  t("slots: a single-classed half caster rounds up",()=>{
    const c=mk(x=>{x.classes=[{name:"Paladin",subclass:"",level:5}];});
    autoSlotsFromClasses(c);const sl=c.spellcasting.slots;
    eq(sl[1].max,4);eq(sl[2].max,2);eq(sl[3].max,0);eq(c.spellcasting.ability,"cha");});
  t("slots: warlocks use pact magic, not normal slots",()=>{
    const c=mk(x=>{x.classes=[{name:"Warlock",subclass:"",level:5}];});
    autoSlotsFromClasses(c);
    eq(c.spellcasting.slots[1].max,0);eq(c.spellcasting.pact.max,2);eq(c.spellcasting.pact.level,3);});
  t("slots: multiclass halves round down",()=>{
    const c=mk(x=>{x.classes=[{name:"Wizard",subclass:"",level:4},{name:"Cleric",subclass:"",level:1},{name:"Paladin",subclass:"",level:3}];});
    autoSlotsFromClasses(c); /* 4 + 1 + floor(3/2) = caster level 6 */
    eq(c.spellcasting.slots[3].max,3);eq(c.spellcasting.slots[4].max,0);});
  t("casting spends the lowest slot at or above the level",()=>{
    const c=mk(x=>{x.classes=[{name:"Wizard",subclass:"",level:5}];});
    autoSlotsFromClasses(c);c.spellcasting.slots[1].used=4;
    castSpell(1,null);
    eq(c.spellcasting.slots[2].used,1,"upcast into level 2");
    eq(c.spellcasting.slots[1].used,4,"level 1 untouched");});
  t("declining a concentration swap costs no slot",()=>{
    const c=mk(x=>{x.classes=[{name:"Wizard",subclass:"",level:5}];});
    autoSlotsFromClasses(c);c.concentration="Haste";
    window.confirm=()=>false;
    castSpell(1,"Fly");
    eq(c.spellcasting.slots[1].used,0,"no slot spent");
    eq(c.concentration,"Haste","old spell kept");
    window.confirm=()=>true;
    castSpell(1,"Fly");
    eq(c.spellcasting.slots[1].used,1);eq(c.concentration,"Fly");});
  t("spells known / prepared capacity",()=>{
    const c=mk(x=>{x.abilities.int=16;x.abilities.cha=16;});
    eq(spellCap(c,"Bard",5).spells,8);eq(spellCap(c,"Bard",5).mode,"known");
    const w=spellCap(c,"Wizard",5);eq(w.mode,"prepared");eq(w.spells,8,"Int 3 + level 5");});

  /* ---- damage, healing, concentration ---- */
  t("temporary HP absorbs damage first",()=>{const c=mk(x=>{x.hp={max:20,current:20,temp:5};});
    applyDamage(3);eq(c.hp.temp,2);eq(c.hp.current,20);
    applyDamage(6);eq(c.hp.temp,0);eq(c.hp.current,16);});
  t("the − button and the Damage prompt behave identically",()=>{
    const a=mk(x=>{x.hp={max:20,current:20,temp:2};});
    tallyHp("c",-1);commitHp();eq(a.hp.temp,1,"− button eats temp HP");
    const b=mk(x=>{x.hp={max:20,current:20,temp:2};});
    applyDamage(1);eq(b.hp.temp,1,"prompt does the same");});
  t("the − button also triggers the concentration save",()=>{
    const c=mk(x=>{x.hp={max:20,current:10,temp:0};x.concentration="Bless";});
    let asked=0;openModal=()=>{asked++;};
    try{tallyHp("c",-1);commitHp();}finally{openModal=()=>{};}
    eq(asked,1,"− button prompts the CON save, exactly like Damage…");
    eq(c.hp.current,9);});
  t("the − button ends concentration when it drops you to 0",()=>{
    const c=mk(x=>{x.hp={max:20,current:1,temp:0};x.concentration="Bless";x.activeBuffs=["Bless"];});
    tallyHp("c",-1);commitHp();
    eq(c.hp.current,0);eq(c.concentration,null,"unconscious ends concentration");
    eq(c.activeBuffs.length,0);});
  t("dropping to 0 HP ends concentration and its buff",()=>{
    const c=mk(x=>{x.hp={max:10,current:4,temp:0};x.concentration="Bless";x.activeBuffs=["Bless"];});
    applyDamage(9);
    eq(c.hp.current,0);eq(c.concentration,null);eq(c.activeBuffs.length,0);});
  t("healing above 0 clears death saves",()=>{
    const c=mk(x=>{x.hp={max:10,current:0,temp:0};x.deathSaves={s:2,f:1};});
    applyHealing(4);eq(c.hp.current,4);eq(c.deathSaves.f,0);});
  t("damage never pushes HP below 0",()=>{const c=mk(x=>{x.hp={max:10,current:3,temp:0};});
    applyDamage(999);eq(c.hp.current,0);});
  t("toggling a concentration buff off drops concentration",()=>{
    const c=mk();
    toggleBuff("Shield of Faith");eq(c.concentration,"Shield of Faith");
    toggleBuff("Shield of Faith");eq(c.concentration,null);eq(c.activeBuffs.length,0);});
  t("Bless applies to attacks and saves but not checks",()=>{
    const c=mk();
    eq(buffD20Extras(c,"attack").length,0);
    c.activeBuffs=["Bless"];
    eq(buffD20Extras(c,"attack").length,1);
    eq(buffD20Extras(c,"save").length,1);
    eq(buffD20Extras(c,"check").length,0);});
  t("roll labels are classified correctly",()=>{
    eq(rollKind("Longsword attack"),"attack");
    eq(rollKind("Dexterity save"),"save");
    eq(rollKind("Stealth"),"check");});

  /* ---- rests ---- */
  t("long rest restores HP, slots, uses and half the hit dice",()=>{
    const c=mk(x=>{x.classes=[{name:"Wizard",subclass:"",level:5}];x.hp={max:30,current:4,temp:7};
      x.hitDice={used:{d6:5}};
      x.features.push({name:"Arcane Recovery",uses:1,recharge:"long",usesLeft:0,effects:[]});
      x.activeBuffs=["Bless"];x.concentration="Bless";});
    autoSlotsFromClasses(c);c.spellcasting.slots[1].used=4;
    longRest();
    eq(c.hp.current,30);eq(c.hp.temp,0);eq(c.spellcasting.slots[1].used,0);
    eq(hitDicePools(c)[0].used,3,"regain half the total");
    eq(c.features[0].usesLeft,1);
    eq(c.concentration,null);eq(c.activeBuffs.length,0);});
  t("short rest restores pact slots and short-rest features only",()=>{
    const c=mk(x=>{x.classes=[{name:"Warlock",subclass:"",level:5}];
      x.features.push({name:"Second Wind",uses:1,recharge:"short",usesLeft:0,effects:[]},
                      {name:"Rage",uses:3,recharge:"long",usesLeft:0,effects:[]});});
    autoSlotsFromClasses(c);c.spellcasting.pact.used=2;
    shortRest();
    eq(c.spellcasting.pact.used,0);
    eq(c.features[0].usesLeft,1,"short-rest feature restored");
    eq(c.features[1].usesLeft,0,"long-rest feature untouched");});
  t("'regain 1 per short rest' regains exactly one",()=>{
    const c=mk(x=>{x.features.push({name:"Channel Divinity",uses:3,recharge:"short1",usesLeft:0,effects:[]});});
    shortRest();eq(c.features[0].usesLeft,1);
    shortRest();eq(c.features[0].usesLeft,2);});

  /* ---- attacks & ammunition ---- */
  t("to-hit adds ability, proficiency and magic",()=>{
    const c=mk(x=>{x.classes[0].level=5;x.abilities.str=18;
      x.attacks.push({name:"Longsword",ability:"str",proficient:true,kind:"melee",magic:1,
        addAbility:true,bonusMisc:0,dmgParts:[{d:"1d8",t:"slashing"}]});});
    eq(attackBonus(c,c.attacks[0]),8,"4 Str + 3 prof + 1 magic");
    eq(attackDmgExtra(c,c.attacks[0]),5,"4 Str + 1 magic");});
  t("the Archery style only helps ranged attacks",()=>{
    const c=mk(x=>{x.abilities.dex=14;x.abilities.str=14;
      x.features.push({name:"Fighting Style: Archery",effects:[{t:"atk.ranged",v:2}]});
      x.attacks.push({name:"Bow",ability:"dex",proficient:false,kind:"ranged",dmgParts:[]},
                     {name:"Club",ability:"str",proficient:false,kind:"melee",dmgParts:[]});});
    eq(attackBonus(c,c.attacks[0]),4,"2 Dex + 2 Archery");
    eq(attackBonus(c,c.attacks[1]),2,"melee unaffected");});
  t("ammunition is spent and cannot go negative",()=>{
    const c=mk(x=>{x.inventory.items.push({id:"am",name:"Arrows",cat:"Ammo",qty:2,effects:[]});
      x.attacks.push({name:"Longbow",ability:"dex",kind:"ranged",ammoId:"am",dmgParts:[{d:"1d8",t:"piercing"}]});});
    rollAttackHit(0);eq(c.inventory.items[0].qty,1);
    rollAttackHit(0);eq(c.inventory.items[0].qty,0);
    rollAttackHit(0);eq(c.inventory.items[0].qty,0,"blocked at zero");});

  /* ---- roll history ---- */
  t("history records the die actually used, not the first roll",()=>{
    db.rollLog=[];const c=mk();
    d20Roll("Harness roll",3);
    const r1=lastRoll.r1,r2=lastRoll.r2;
    eq(db.rollLog[0].total,r1+3,"normal");
    showRoll("adv");eq(db.rollLog[0].total,Math.max(r1,r2)+3,"advantage rewrites the entry");
    showRoll("dis");eq(db.rollLog[0].total,Math.min(r1,r2)+3,"disadvantage rewrites the entry");
    eq(db.rollLog.length,1,"one entry, not three");});

  /* ---- defences ---- */
  t("granted resistances are listed with their source marker",()=>{
    const c=mk(x=>{x.features.push({name:"Hellish Resistance",effects:[{t:"resist.fire",v:1}]});});
    eq(defCount(c),1);ok(/fire/.test(defSummary(c)));ok(/Resistant/.test(defSummary(c)));});
  t("a manual and a granted resistance count once, not twice",()=>{
    const c=mk(x=>{x.defenses.dmg.fire="resist";
      x.features.push({name:"Hellish Resistance",effects:[{t:"resist.fire",v:1}]});});
    eq(defCount(c),1,"badge matches the list");
    eq((defSummary(c).match(/fire/g)||[]).length,1);});
  t("an empty defences block renders without throwing",()=>{
    const c=mk();eq(typeof defSummary(c),"string");eq(defCount(c),0);});

  /* ---- save-file robustness ---- */
  t("migrate repairs a half-built character",()=>{
    const c=migrate({name:"Rusty",abilities:{str:14},defenses:{dmg:{fire:"resist"}},
      classes:[{name:"Rogue",level:"7"}],inventory:{items:[{name:"Dagger"}]},
      attacks:[{name:"Dagger",itemId:"Dagger"}],spellcasting:{}});
    ok(Array.isArray(c.defenses.condimm),"condimm array created");
    ok(Array.isArray(c.defenses.custom),"custom array created");
    eq(c.abilities.dex,10,"missing scores default to 10");
    eq(c.classes[0].level,7,"string level coerced");
    eq(c.skills.stealth,0);
    eq(c.spellcasting.slots[9].max,0,"all nine slot levels exist");
    eq(c.spellcasting.pact.max,0);
    eq(c.inventory.currency.gp,0);
    ok(c.inventory.items[0].id,"item was given an id");
    eq(c.attacks[0].itemId,c.inventory.items[0].id,"attack re-pointed to that id");
    eq(c.schema,SCHEMA_VERSION);});
  t("migrate is idempotent",()=>{
    const a=migrate(newCharacter());const before=JSON.stringify(a);
    migrate(a);eq(JSON.stringify(a),before);});
  t("migrate survives outright garbage",()=>{
    const c=migrate({name:"Broken",classes:"nonsense",skills:5,attacks:null,
      features:[null,{name:"Real"}],inventory:{items:[null,{name:"Rope"}]}});
    eq(c.classes.length,1,"fell back to a default class");
    eq(c.features.length,1,"null feature dropped");
    eq(c.inventory.items.length,1,"null item dropped");});


  /* ---- 2024 exhaustion: applied as a number, visible in every breakdown ---- */
  t("2024 exhaustion penalises every d20 test by 2 per level",()=>{
    const c=mk(x=>{x.edition="2024";x.classes[0].level=5;x.abilities.dex=14;x.abilities.con=14;
      x.saveProf.con=true;x.skills.stealth=1;});
    const base={save:saveMod(c,"con"),skill:skillMod(c,"stealth"),chk:ablCheckMod(c,"dex"),
                init:initMod(c),spatk:spellAtkMod(c),speed:speedVal(c),dc:spellDC(c)};
    c.exhaustion=2;
    eq(saveMod(c,"con"),base.save-4,"saving throws");
    eq(skillMod(c,"stealth"),base.skill-4,"skill checks");
    eq(ablCheckMod(c,"dex"),base.chk-4,"raw ability checks");
    eq(initMod(c),base.init-4,"initiative");
    eq(spellAtkMod(c),base.spatk-4,"spell attacks");
    eq(speedVal(c),base.speed-10,"speed −5 ft per level");
    eq(spellDC(c),base.dc,"DCs are NOT affected in the 2024 rules");});
  t("2024 exhaustion hits weapon attacks too",()=>{
    const c=mk(x=>{x.edition="2024";x.abilities.str=16;
      x.attacks.push({name:"Axe",ability:"str",proficient:false,kind:"melee",dmgParts:[]});});
    const before=attackBonus(c,c.attacks[0]);
    c.exhaustion=3;
    eq(attackBonus(c,c.attacks[0]),before-6);});
  t("2024 exhaustion appears in the breakdown, not just the total",()=>{
    const c=mk(x=>{x.edition="2024";x.exhaustion=1;});
    const rows=bonusDetail(c,"save.str");
    eq(rows.length,1);eq(rows[0].v,-2);
    ok(/Exhaustion/.test(rows[0].src),"named so the ⓘ popup can explain it");});
  t("2014 exhaustion changes no totals",()=>{
    const c=mk(x=>{x.edition="2014";x.abilities.dex=14;});
    const before=[saveMod(c,"dex"),skillMod(c,"stealth"),speedVal(c),ablCheckMod(c,"dex")];
    c.exhaustion=4;
    eq(JSON.stringify([saveMod(c,"dex"),skillMod(c,"stealth"),speedVal(c),ablCheckMod(c,"dex")]),
       JSON.stringify(before),"2014 is a ladder of conditions — warning only");});
  t("2014 exhaustion warns at roll time instead",()=>{
    const c=mk(x=>{x.edition="2014";x.exhaustion=3;});
    ok(rollAdvice(c,"check",{}).notes.some(n=>/Exhaustion 3/.test(n)),"warns on checks");
    ok(rollAdvice(c,"attack",{}).notes.some(n=>/disadvantage on attack rolls/.test(n)),"warns on attacks");
    eq(rollAdvice(c,"attack",{}).dis.length,0,"but never decides for you");});
  t("speed never goes below 0",()=>{
    const c=mk(x=>{x.edition="2024";x.speed=25;x.exhaustion=5;}); /* halfling speed */
    eq(speedVal(c),0,"25 − 25 = 0");
    c.exhaustion=6;
    eq(speedVal(c),0,"25 − 30 would be −5: clamped, not negative");
    c.exhaustion=2;eq(speedVal(c),15,"and still arithmetic when it fits");});

  /* ---- conditions colour the roll ---- */
  t("Poisoned imposes disadvantage on attacks and checks, not saves",()=>{
    const c=mk(x=>{x.conditions=["Poisoned"];});
    eq(rollAdvice(c,"attack",{}).dis.join(),"Poisoned");
    eq(rollAdvice(c,"check",{}).dis.join(),"Poisoned");
    eq(rollAdvice(c,"save",{ab:"con"}).dis.length,0);});
  t("Restrained hits attacks and Dexterity saves only",()=>{
    const c=mk(x=>{x.conditions=["Restrained"];});
    eq(rollAdvice(c,"attack",{}).dis.join(),"Restrained");
    eq(rollAdvice(c,"save",{ab:"dex"}).dis.join(),"Restrained");
    eq(rollAdvice(c,"save",{ab:"wis"}).dis.length,0);});
  t("Frightened is a warning, not an automatic penalty",()=>{
    const c=mk(x=>{x.conditions=["Frightened"];});
    const a=rollAdvice(c,"attack",{});
    eq(a.dis.length,0,"only applies while the source is in sight");
    ok(a.notes.some(n=>/Frightened/.test(n)));});
  t("Paralyzed makes Strength and Dexterity saves fail automatically",()=>{
    const c=mk(x=>{x.conditions=["Paralyzed"];});
    ok(rollAdvice(c,"save",{ab:"str"}).notes.some(n=>/fails automatically/.test(n)));
    ok(!rollAdvice(c,"save",{ab:"cha"}).notes.some(n=>/fails automatically/.test(n)));});
  t("advantage and disadvantage cancel to a straight roll",()=>{
    const c=mk(x=>{x.conditions=["Invisible","Poisoned"];});
    const a=rollAdvice(c,"attack",{});
    eq(a.adv.join(),"Invisible");eq(a.dis.join(),"Poisoned");
    d20Roll("Test attack",0,"",{kind:"attack"});
    eq(db.rollLog[0].detail.slice(0,3),"d20","cancelled: neither adv nor dis prefix");});
  t("a rolled condition pre-selects the disadvantage pill",()=>{
    const c=mk(x=>{x.conditions=["Poisoned"];});
    db.rollLog=[];
    d20Roll("Test attack",0,"",{kind:"attack"});
    eq(db.rollLog[0].total,Math.min(lastRoll.r1,lastRoll.r2),"lower die used");
    eq(db.rollLog[0].detail.slice(0,3),"dis");});
  t("no conditions means no interference",()=>{
    const c=mk();db.rollLog=[];
    d20Roll("Clean roll",2,"",{kind:"attack"});
    eq(db.rollLog[0].total,lastRoll.r1+2);});

  /* ---- armour ---- */
  t("armour you lack the Strength for costs 10 ft of speed",()=>{
    const c=mk(x=>{x.acMode="auto";x.speed=30;x.abilities.str=12;
      x.inventory.items.push({id:"pl",name:"Plate",cat:"Armor",qty:1,equipped:true,
        armor:{base:18,dexCap:0,strReq:15},effects:[]});});
    eq(speedVal(c),20,"Str 12 < 15 required");
    ok(bonusDetail(c,"speed").some(b=>/Plate/.test(b.src)),"named in the breakdown");
    c.abilities.str=15;eq(speedVal(c),30,"requirement met");});
  t("a Strength-boosting item can satisfy the armour requirement",()=>{
    const c=mk(x=>{x.acMode="auto";x.speed=30;x.abilities.str=13;
      x.inventory.items.push({id:"pl",name:"Plate",cat:"Armor",qty:1,equipped:true,armor:{base:18,dexCap:0,strReq:15},effects:[]},
        {id:"belt",name:"Belt of Hill Giant Strength",cat:"Wondrous",qty:1,equipped:false,attuned:false,
         needsAttune:true,effects:[{t:"abl.str",v:2}]});});
    eq(speedVal(c),20,"belt not attuned yet");
    c.inventory.items[1].equipped=true;c.inventory.items[1].attuned=true;
    eq(speedVal(c),30,"Str 15 with the belt — no penalty");});
  t("stealth-disadvantage armour is surfaced",()=>{
    const c=mk(x=>{x.inventory.items.push({id:"pl",name:"Splint",cat:"Armor",qty:1,equipped:true,
      armor:{base:17,dexCap:0,stealthDis:true},effects:[]});});
    eq(armorStealthDis(c),"Splint");
    ok(rollAdvice(c,"check",{skill:"stealth"}).notes.some(n=>/Splint/.test(n)));
    eq(rollAdvice(c,"check",{skill:"acrobatics"}).notes.length,0,"only Stealth");});

  /* ---- encumbrance ---- */
  t("encumbrance thresholds follow Strength",()=>{
    const c=mk(x=>{x.abilities.str=14;
      x.inventory.items.push({id:"a",name:"Loot",qty:1,weight:60,effects:[]});});
    const e=encumbrance(c);
    eq(e.t1,70);eq(e.t2,140);eq(e.cap,210);eq(e.w,60);eq(e.level,0);});
  t("Powerful Build doubles carrying capacity",()=>{
    const c=mk(x=>{x.abilities.str=14;x.features.push({name:"Powerful Build",effects:[]});});
    eq(encumbrance(c).cap,420);});
  t("the variant rule is opt-in and then applies to speed",()=>{
    const c=mk(x=>{x.abilities.str=10;x.speed=30;
      x.inventory.items.push({id:"a",name:"Loot",qty:1,weight:60,effects:[]});});
    eq(encumbrance(c).level,1,"60 lb is over Str×5 = 50");
    eq(speedVal(c),30,"variant off by default");
    c.encVariant=true;
    eq(speedVal(c),20,"encumbered: −10 ft");
    c.inventory.items[0].weight=120;
    eq(encumbrance(c).level,2);eq(speedVal(c),10,"heavily encumbered: −20 ft");});
  t("weight counts quantity",()=>{
    const c=mk(x=>{x.inventory.items.push({id:"a",name:"Rations",qty:10,weight:2,effects:[]});});
    eq(encumbrance(c).w,20);});

  /* ---- death saves ---- */
  t("a death save is read correctly and only applied when recorded",()=>{
    const c=mk(x=>{x.hp={max:10,current:0,temp:0};});
    applyDeathSave("succ");eq(c.deathSaves.s,1);
    applyDeathSave("fail");eq(c.deathSaves.f,1);
    applyDeathSave("fail2");eq(c.deathSaves.f,3,"a natural 1 is two failures");});
  t("a natural 20 on a death save puts you back on 1 HP",()=>{
    const c=mk(x=>{x.hp={max:10,current:0,temp:0};x.deathSaves={s:1,f:2};});
    applyDeathSave("revive");
    eq(c.hp.current,1);eq(c.deathSaves.s,0);eq(c.deathSaves.f,0);});
  t("death saves never overshoot three",()=>{
    const c=mk(x=>{x.deathSaves={s:2,f:2};});
    applyDeathSave("succ");applyDeathSave("succ");eq(c.deathSaves.s,3);
    applyDeathSave("fail2");eq(c.deathSaves.f,3);});
  t("2024 exhaustion penalises death saves, 2014 does not",()=>{
    const a=mk(x=>{x.edition="2024";x.exhaustion=2;});eq(deathSavePenalty(a),-4);
    const b=mk(x=>{x.edition="2014";x.exhaustion=2;});eq(deathSavePenalty(b),0);});
  t("rolling a death save does not silently change the dots",()=>{
    const c=mk(x=>{x.hp={max:10,current:0,temp:0};});
    rollDeathSave();
    eq(c.deathSaves.s,0);eq(c.deathSaves.f,0,"you tap Record it");
    eq(db.rollLog[0].label,"Death save","but it is logged");});

  /* ---- ability checks as a first-class thing ---- */
  t("check.* effects reach both raw ability checks and skills",()=>{
    const c=mk(x=>{x.abilities.dex=14;x.skills.stealth=1;x.classes[0].level=5;
      x.features.push({name:"Test charm",effects:[{t:"check.dex",v:3}]});});
    eq(ablCheckMod(c,"dex"),5,"2 dex + 3");
    eq(skillMod(c,"stealth"),8,"2 dex + 3 prof + 3");
    eq(ablCheckMod(c,"str"),0,"other abilities untouched");});
  t("check.all reaches every ability",()=>{
    const c=mk(x=>{x.features.push({name:"Test",effects:[{t:"check.all",v:1}]});});
    ABILITIES.forEach(a=>eq(ablCheckMod(c,a),1,a));});
  t("the plain ability modifier is never changed by check effects",()=>{
    const c=mk(x=>{x.edition="2024";x.abilities.str=18;x.exhaustion=2;
      x.attacks.push({name:"Axe",ability:"str",proficient:false,kind:"melee",addAbility:true,magic:0,dmgParts:[{d:"1d8",t:""}]});});
    eq(amod(c,"str"),4,"damage and DCs keep using the plain modifier");
    eq(ablCheckMod(c,"str"),0,"but the check is penalised");
    eq(attackDmgExtra(c,c.attacks[0]),4,"damage is not double-penalised");});
  t("check bonuses do not leak into saves or attacks",()=>{
    const c=mk(x=>{x.abilities.dex=14;
      x.features.push({name:"Test",effects:[{t:"check.all",v:5}]});
      x.attacks.push({name:"Bow",ability:"dex",proficient:false,kind:"ranged",dmgParts:[]});});
    eq(saveMod(c,"dex"),2,"saves unaffected");
    eq(attackBonus(c,c.attacks[0]),2,"attacks unaffected");});

  /* ---- multiclass spell capacity ---- */
  t("multiclass casters get one allowance line each",()=>{
    const c=mk(x=>{x.classes=[{name:"Bard",subclass:"",level:5},{name:"Wizard",subclass:"",level:3}];
      x.abilities.int=16;x.abilities.cha=16;});
    const info=preparedInfo(c);
    ok(/Bard/.test(info)&&/Wizard/.test(info),"both classes named");
    ok(/known/.test(info)&&/prepared/.test(info),"each with its own mode");});
  t("a non-caster gets no capacity line",()=>{
    const c=mk(x=>{x.classes=[{name:"Fighter",subclass:"",level:5}];});
    eq(preparedInfo(c),"");});


  /* ---- batched HP: taps accumulate, then land once ---- */
  t("taps accumulate into one pending total",()=>{
    const c=mk(x=>{x.hp={max:40,current:40,temp:0};});
    tallyHp("c",-1);tallyHp("c",-1);tallyHp("c",-1);
    eq(hpPending.d,-3,"three taps, one pending total");
    eq(c.hp.current,40,"nothing applied yet");
    commitHp();
    eq(c.hp.current,37);eq(hpPending.d,0,"tally cleared");});
  t("seven taps make ONE concentration check, not seven",()=>{
    const c=mk(x=>{x.hp={max:40,current:40,temp:0};x.concentration="Bless";});
    let asked=0;openModal=()=>{asked++;};
    try{for(let i=0;i<7;i++)tallyHp("c",-1);commitHp();}finally{openModal=()=>{};}
    eq(asked,1,"one prompt for the whole 7 damage");
    eq(c.hp.current,33);});
  t("cancelling a tally changes nothing",()=>{
    const c=mk(x=>{x.hp={max:40,current:40,temp:0};});
    tallyHp("c",-5);cancelHp();
    eq(c.hp.current,40);eq(hpPending.d,0);});
  t("tapping back to zero clears the tally",()=>{
    const c=mk(x=>{x.hp={max:40,current:40,temp:0};});
    tallyHp("c",-1);tallyHp("c",1);
    eq(hpPending.d,0);eq(hpPending.t,null);eq(c.hp.current,40);});
  t("the preview accounts for temporary HP",()=>{
    const c=mk(x=>{x.hp={max:40,current:30,temp:5};});
    eq(previewHp(c,-8),27,"5 absorbed, 3 through");
    eq(previewHp(c,-4),30,"fully absorbed");
    eq(previewHp(c,6),36);
    eq(previewHp(c,50),40,"capped at max");});
  t("undo restores HP, death saves and concentration together",()=>{
    const c=mk(x=>{x.hp={max:20,current:3,temp:2};x.concentration="Bless";x.activeBuffs=["Bless"];
      x.deathSaves={s:1,f:1};});
    for(let i=0;i<9;i++)tallyHp("c",-1);
    commitHp();
    eq(c.hp.current,0);eq(c.concentration,null);
    undoHp();
    eq(c.hp.current,3);eq(c.hp.temp,2);eq(c.concentration,"Bless");
    eq(c.activeBuffs.join(),"Bless");eq(c.deathSaves.f,1);});
  t("switching target commits the tally already in flight",()=>{
    const c=mk(x=>{x.hp={max:40,current:40,temp:0};
      x.companions.push({id:"w1",name:"Wolf",kind:"companion",ac:13,hpMax:11,hpCur:11,attacks:[]});});
    tallyHp("c",-4);
    tallyHp("w1",-2);
    eq(c.hp.current,36,"the character's tally landed when the target changed");
    commitHp();
    eq(c.companions[0].hpCur,9);});

  /* ---- allies: companions, familiars, summons, forms ---- */
  t("old untyped companions migrate to the new model",()=>{
    const c=migrate({name:"Old",classes:[{name:"Druid",level:4}],
      companions:[{name:"Bear",ac:11,hpMax:19,hpCur:12,attacks:[{name:"Bite",hit:5,dmg:"1d8+3"}]},null]});
    eq(c.companions.length,1,"null entry dropped");
    const p=c.companions[0];
    eq(p.kind,"companion");eq(p.active,true);eq(p.conc,false);ok(p.id,"got an id");
    eq(p.hpCur,12,"current HP preserved");});
  t("a summon claims concentration and losing it dismisses the summon",()=>{
    const c=mk(x=>{x.companions.push({id:"s1",name:"Fey Spirit",kind:"summon",conc:true,
      ac:13,hpMax:20,hpCur:20,active:false,attacks:[]});});
    toggleCompActive(0);
    eq(c.concentration,"Fey Spirit");eq(c.companions[0].active,true);
    dropConcentration();
    eq(c.concentration,null);eq(c.companions[0].active,false,"summon dismissed with the concentration");});
  t("declining a concentration swap summons nothing",()=>{
    const c=mk(x=>{x.concentration="Haste";
      x.companions.push({id:"s1",name:"Fey Spirit",kind:"summon",conc:true,ac:13,hpMax:20,hpCur:20,active:false,attacks:[]});});
    window.confirm=()=>false;
    try{toggleCompActive(0);}finally{window.confirm=()=>true;}
    eq(c.companions[0].active,false);eq(c.concentration,"Haste");});
  t("a summon reduced to 0 HP ends and releases concentration",()=>{
    const c=mk(x=>{x.concentration="Fey Spirit";
      x.companions.push({id:"s1",name:"Fey Spirit",kind:"summon",conc:true,ac:13,hpMax:20,hpCur:4,active:true,attacks:[]});});
    compHp(0,-4);
    eq(c.companions[0].hpCur,0);eq(c.companions[0].active,false);eq(c.concentration,null);});
  t("a wild shape form at 0 HP reverts, a pet at 0 HP does not vanish",()=>{
    const c=mk(x=>{x.companions.push(
      {id:"f1",name:"Dire Wolf form",kind:"form",conc:false,ac:14,hpMax:37,hpCur:3,active:true,attacks:[]},
      {id:"p1",name:"Mastiff",kind:"companion",conc:false,ac:12,hpMax:5,hpCur:3,active:true,attacks:[]});});
    compHp(0,-3);eq(c.companions[0].active,false,"form reverts");
    compHp(1,-3);eq(c.companions[1].active,true,"a downed pet stays on the sheet");});
  t("a long rest dismisses concentration summons",()=>{
    const c=mk(x=>{x.concentration="Fey Spirit";
      x.companions.push({id:"s1",name:"Fey Spirit",kind:"summon",conc:true,ac:13,hpMax:20,hpCur:20,active:true,attacks:[]},
                        {id:"p1",name:"Mastiff",kind:"companion",conc:false,ac:12,hpMax:5,hpCur:5,active:true,attacks:[]});});
    longRest();
    eq(c.companions[0].active,false,"summon gone");
    eq(c.companions[1].active,true,"the pet is still there");});
  t("re-summoning restores a creature to full HP",()=>{
    const c=mk(x=>{x.companions.push({id:"s1",name:"Spirit",kind:"summon",conc:false,ac:13,hpMax:20,hpCur:0,active:false,attacks:[]});});
    toggleCompActive(0);
    eq(c.companions[0].hpCur,20);});

  /* ---- features that hand you things ---- */
  t("a feature can grant spells, and unknown ones become fill-in stubs",()=>{
    const keep=SRD.spells2014;
    SRD.spells2014=[{name:"Misty Step",level:2,school:"conjuration",time:"1 bonus action",range:"Self",
      components:"V",duration:"Instantaneous",conc:false,ritual:false,desc:"teleport",higher:"",classes:["Paladin"]}];
    try{
      const c=mk(x=>{x.edition="2014";
        x.features.push({name:"Oath Spells",effects:[],grants:{spells:["Misty Step","Made Up Spell"],summons:[]}});});
      grantSpells(0);
      const sp=c.spellcasting.spells;
      eq(sp.length,2);
      const ms=sp.find(x=>x.name==="Misty Step");
      eq(ms.level,2,"details pulled from the library");
      eq(ms.always,true,"added as always prepared");
      eq(ms.fromFeature,"Oath Spells","tagged with its source");
      ok(/isn't in the downloaded SRD library/.test(sp.find(x=>x.name==="Made Up Spell").desc));
      grantSpells(0);
      eq(c.spellcasting.spells.length,2,"granting twice does not duplicate");
    }finally{SRD.spells2014=keep;}});
  t("granted spells stay out of the prepared count",()=>{
    const c=mk(x=>{x.classes=[{name:"Wizard",subclass:"",level:5}];x.abilities.int=16;
      x.features.push({name:"Boon",effects:[],grants:{spells:["Something"],summons:[]}});});
    grantSpells(0);
    ok(!/1\//.test(preparedInfo(c).split("prepared")[1]||""),"always-prepared grants are not counted");});
  t("a feature can summon a creature onto the Allies tab",()=>{
    const c=mk(x=>{x.features.push({name:"Find Familiar",effects:[],grants:{spells:[],summons:[
      {name:"Pseudodragon",kind:"familiar",ac:13,hpMax:7,speed:15,init:2,conc:false,
       attacks:[{name:"Sting",hit:4,dmg:"1d4+2"}]}]}});});
    summonFromFeature(0,0);
    eq(c.companions.length,1);
    const p=c.companions[0];
    eq(p.name,"Pseudodragon");eq(p.kind,"familiar");eq(p.hpCur,7,"summoned at full HP");
    eq(p.src,"Find Familiar","knows which feature made it");
    eq(p.attacks[0].dmg,"1d4+2");
    summonFromFeature(0,0);
    eq(c.companions.length,2,"summoning twice gives you two creatures");});
  t("a summoned creature that needs concentration claims it",()=>{
    const c=mk(x=>{x.features.push({name:"Summon Fey",effects:[],grants:{spells:[],summons:[
      {name:"Fey Spirit",kind:"summon",ac:13,hpMax:30,speed:40,conc:true,attacks:[]}]}});});
    summonFromFeature(0,0);
    eq(c.concentration,"Fey Spirit");
    eq(c.companions[0].conc,true);});
  t("deleting a feature offers to take its grants with it",()=>{
    const c=mk(x=>{x.features.push({name:"Find Familiar",effects:[],grants:{spells:[],summons:[
      {name:"Owl",kind:"familiar",ac:11,hpMax:1,speed:5,conc:false,attacks:[]}]}});});
    summonFromFeature(0,0);
    eq(c.companions.length,1);
    deleteFeature(0); /* confirm is stubbed to true */
    eq(c.features.length,0);eq(c.companions.length,0,"the owl went with it");});

  /* ---- favourites ---- */
  t("pinning a feature puts it above everything else",()=>{
    const c=mk(x=>{x.features.push({name:"Zeta Passive",effects:[]},{name:"Alpha Pinned",effects:[]});});
    toggleFav(1);
    eq(c.features[1].fav,true);
    renderFeat();
    const html=document.getElementById("scr-feat").innerHTML;
    ok(/PINNED/.test(html),"pinned section drawn");
    ok(html.indexOf("Alpha Pinned")<html.indexOf("Zeta Passive"),"pinned entry comes first");
    toggleFav(1);
    eq(c.features[1].fav,false);});
  t("an active feature can be pinned too, not just passives",()=>{
    const c=mk(x=>{x.features.push({name:"Second Wind",uses:1,recharge:"short",effects:[],desc:"as a bonus action"});});
    eq(isActiveFeat(c.features[0]),true);
    toggleFav(0);
    renderFeat();
    ok(/PINNED/.test(document.getElementById("scr-feat").innerHTML));});
  t("a pin survives a class resync",()=>{
    const c=mk(x=>{x.features.push({name:"Aura",source:"class",fid:"Paladin|Aura",cls:"Paladin",minLv:6,fav:true,effects:[]});});
    syncClassFeatures(c);
    eq(c.features.find(f=>f.name==="Aura").fav,true);});
  t("a pin survives editing the feature",()=>{
    const c=mk(x=>{x.features.push({name:"Aura of Courage",source:"class",fid:"Paladin|Aura of Courage",
      cls:"Paladin",minLv:10,fav:true,effects:[],desc:"You and allies can't be frightened."});});
    openModal=real.openModal;
    try{editFeature(0);saveFeature(0);}          /* full editor round-trip: the object is rebuilt */
    finally{real.closeModal();openModal=()=>{};}
    eq(c.features[0].fav,true,"still pinned after saving");
    eq(c.features[0].fid,"Paladin|Aura of Courage","class identity kept too");
    eq(c.features[0].name,"Aura of Courage");});

  t("a card the player expanded survives a re-render",()=>{
    const c=mk(x=>{x.features.push({name:"Conjure Animals",effects:[],desc:"text",
      grants:{spells:["Something"],summons:[]}});});
    renderFeat();
    const sel='#scr-feat .li[data-k="f:Conjure Animals"]';
    document.querySelector(sel).classList.add("open");
    renderFeat(); /* acting on a feature re-renders the tab */
    ok(document.querySelector(sel).classList.contains("open"),
       "the card holding the buttons you are pressing stays open");
    document.querySelector(sel).classList.remove("open");
    renderFeat();
    ok(!document.querySelector(sel).classList.contains("open"),"and a closed card stays closed");});


  /* ---- hiding a feature you're done reading ---- */
  t("hiding moves a feature out of the list but keeps it working",()=>{
    const c=mk(x=>{x.classes[0].level=5;x.abilities.cha=16;
      x.features.push({name:"Aura of Protection",effects:[{t:"save.all",v:"max(1,cha)"}]});});
    const before=saveMod(c,"dex");
    toggleHidden(0);
    eq(c.features[0].hidden,true);
    eq(saveMod(c,"dex"),before,"a hidden feature still grants its bonus");
    renderFeat();
    const html=document.getElementById("scr-feat").innerHTML;
    ok(/HIDDEN \(1\)/.test(html),"counted in its own section");
    ok(!/PASSIVE/.test(html),"and gone from the passive list");});
  t("hidden features keep their uses and grants",()=>{
    const c=mk(x=>{x.features.push({name:"Second Wind",uses:1,recharge:"short",usesLeft:0,hidden:true,effects:[]});});
    shortRest();
    eq(c.features[0].usesLeft,1,"a rest still recharges it");});
  t("pinning and hiding are mutually exclusive",()=>{
    const c=mk(x=>{x.features.push({name:"Darkvision",effects:[]});});
    toggleFav(0);eq(c.features[0].fav,true);
    toggleHidden(0);
    eq(c.features[0].hidden,true);eq(c.features[0].fav,false,"hiding un-pins");
    toggleFav(0);
    eq(c.features[0].fav,true);eq(c.features[0].hidden,false,"pinning un-hides");});
  t("hidden features reveal on demand and survive editing",()=>{
    const c=mk(x=>{x.features.push({name:"Druidic",desc:"secret language",hidden:true,effects:[]});});
    hiddenOpen=false;renderFeat();
    ok(!/Druidic/.test(document.getElementById("scr-feat").innerHTML),"collapsed by default");
    hiddenOpen=true;renderFeat();
    ok(/Druidic/.test(document.getElementById("scr-feat").innerHTML),"revealed when opened");
    hiddenOpen=false;
    openModal=real.openModal;
    try{editFeature(0);saveFeature(0);}finally{real.closeModal();openModal=()=>{};}
    eq(c.features[0].hidden,true,"still hidden after an edit");});

  /* ---- the grants sub-menus ---- */
  t("opening a sub-menu does not lose what you typed",()=>{
    const keep=SRD.spells2014;
    SRD.spells2014=[{name:"Misty Step",level:2,school:"conjuration",time:"1 bonus action",range:"Self",
      components:"V",duration:"Instantaneous",conc:false,ritual:false,desc:"teleport",higher:"",classes:["Druid"]}];
    const c=mk(x=>{x.edition="2014";x.features.push({name:"Old name",desc:"old desc",effects:[]});});
    openModal=real.openModal;
    try{
      editFeature(0);
      document.getElementById("ft_name").value="Conjure Woodland Beings";
      document.getElementById("ft_desc").value="Summons fey creatures.";
      ftPickSpell();                    /* the editor's DOM is replaced by the picker */
      ftAddSpell("Misty Step");
      editFeature(_ftDraft.i,true);     /* back */
      eq(document.getElementById("ft_name").value,"Conjure Woodland Beings","the name you typed survived");
      eq(document.getElementById("ft_desc").value,"Summons fey creatures.","so did the description");
      ok(/Misty Step/.test(document.getElementById("modalBox").innerHTML),"and the spell is listed");
      saveFeature(0);
    }finally{real.closeModal();openModal=()=>{};SRD.spells2014=keep;}
    eq(c.features[0].name,"Conjure Woodland Beings");
    eq(gsName(c.features[0].grants.spells[0]),"Misty Step");});
  t("removing a grant also keeps your typing",()=>{
    const c=mk(x=>{x.features.push({name:"Boon",effects:[],grants:{spells:["A","B"],summons:[]}});});
    openModal=real.openModal;
    try{
      editFeature(0);
      document.getElementById("ft_name").value="Renamed boon";
      ftRemoveSpell(0);
      eq(document.getElementById("ft_name").value,"Renamed boon","name kept while the list re-drew");
      eq(_ftDraft.grants.spells.length,1);
      eq(gsName(_ftDraft.grants.spells[0]),"B","the right one was removed");
    }finally{real.closeModal();openModal=()=>{};}});
  t("a granted spell can be written by hand and keeps its details",()=>{
    const c=mk(x=>{x.features.push({name:"Pact Boon",effects:[]});});
    openModal=real.openModal;
    try{
      editFeature(0);
      ftCustomSpell(-1);
      document.getElementById("fcs_name").value="Thornwhip Surge";
      document.getElementById("fcs_lv").value="3";
      document.getElementById("fcs_desc").value="A lash of bramble.";
      document.getElementById("fcs_conc").checked=true;
      ftCustomSpellSave(-1);
      saveFeature(0);
    }finally{real.closeModal();openModal=()=>{};}
    const sp=c.features[0].grants.spells[0];
    eq(gsCustom(sp),true,"stored as a full definition, not a bare name");
    eq(sp.level,3);eq(sp.conc,true);
    grantSpells(0);
    const on=c.spellcasting.spells[0];
    eq(on.name,"Thornwhip Surge");eq(on.level,3,"lands with its real level");
    eq(on.conc,true);eq(on.always,true);eq(on.fromFeature,"Pact Boon");
    ok(!/isn't in the downloaded SRD/.test(on.desc),"not a fill-in stub");});
  t("plain SRD names still work alongside custom ones",()=>{
    const keep=SRD.spells2014;
    SRD.spells2014=[{name:"Moonbeam",level:2,school:"evocation",time:"1 action",range:"120 ft",
      components:"V,S,M",duration:"1 minute",conc:true,ritual:false,desc:"a beam",higher:"",classes:["Druid"]}];
    try{
      const c=mk(x=>{x.edition="2014";x.features.push({name:"Circle Spells",effects:[],
        grants:{spells:["Moonbeam",{name:"Homebrew Bolt",level:1,conc:false,desc:"zap"}],summons:[]}});});
      grantSpells(0);
      eq(c.spellcasting.spells.length,2);
      eq(c.spellcasting.spells.find(x=>x.name==="Moonbeam").level,2,"name resolved from the library");
      eq(c.spellcasting.spells.find(x=>x.name==="Homebrew Bolt").level,1,"custom used as written");
    }finally{SRD.spells2014=keep;}});
  t("a creature is described in its own menu and lands intact",()=>{
    const c=mk(x=>{x.features.push({name:"Find Familiar",effects:[]});});
    openModal=real.openModal;
    try{
      editFeature(0);
      ftEditSummon(-1);
      document.getElementById("fsm_name").value="Pseudodragon";
      document.getElementById("fsm_kind").value="familiar";
      document.getElementById("fsm_ac").value="13";
      document.getElementById("fsm_hp").value="7";
      document.getElementById("fsm_init").value="2";
      const row=document.querySelector("#compAtks .compatk");
      row.querySelector(".caN").value="Sting";row.querySelector(".caH").value="4";row.querySelector(".caD").value="1d4+2";
      ftSummonSave(-1);
      saveFeature(0);
    }finally{real.closeModal();openModal=()=>{};}
    const g=c.features[0].grants.summons[0];
    eq(g.name,"Pseudodragon");eq(g.kind,"familiar");eq(g.ac,13);eq(g.hpMax,7);eq(g.init,2);
    eq(g.attacks[0].dmg,"1d4+2");
    summonFromFeature(0,0);
    eq(c.companions[0].name,"Pseudodragon");
    eq(c.companions[0].attacks[0].hit,4);});
  t("a feature with no grants stores none",()=>{
    const c=mk(x=>{x.features.push({name:"Plain",effects:[]});});
    openModal=real.openModal;
    try{editFeature(0);saveFeature(0);}finally{real.closeModal();openModal=()=>{};}
    eq(c.features[0].grants,undefined,"no empty grants object left behind");});
  t("migrate accepts both grant shapes",()=>{
    const c=migrate({name:"X",classes:[{name:"Druid",level:3}],
      features:[{name:"F",grants:{spells:["Moonbeam",{name:"Custom",level:2},"",null,{}],summons:[{name:"Wolf"},null]}}]});
    eq(c.features[0].grants.spells.length,2,"blank and malformed entries dropped");
    eq(c.features[0].grants.summons.length,1);});

  /* ---- the status strip ---- */
  t("the status bar shows transient state and hides when there is none",()=>{
    const c=mk();
    renderStatusBar();
    const el=document.getElementById("statusbar");
    eq(el.className,"","nothing to show for a healthy character");
    c.conditions=["Poisoned"];c.exhaustion=2;c.concentration="Bless";
    renderStatusBar();
    eq(el.className,"on");
    ok(/Poisoned/.test(el.innerHTML));ok(/Exhaustion 2/.test(el.innerHTML));ok(/Bless/.test(el.innerHTML));
    c.conditions=[];c.exhaustion=0;c.concentration=null;
    renderStatusBar();
    eq(el.className,"","hidden again");});
  t("every tab renders without throwing",()=>{
    const c=mk(x=>{x.conditions=["Poisoned"];x.exhaustion=1;
      x.companions.push({id:"w",name:"Wolf",kind:"companion",ac:13,hpMax:11,hpCur:11,active:true,attacks:[{name:"Bite",hit:4,dmg:"2d4+2"}]});
      x.features.push({name:"Pinned thing",fav:true,effects:[]});});
    ["main","skills","spells","comp","inv","feat"].forEach(tab=>{
      curTab=tab;
      ({main:renderMain,skills:renderSkills,spells:renderSpells,comp:renderComp,inv:renderInv,feat:renderFeat})[tab]();
      ok(document.getElementById("scr-"+tab).innerHTML.length>50,tab+" tab drew something");});
    curTab="main";});

  /* ---- homebrew reaches every picker ---- */
  t("homebrew races are offered in the character editor",()=>{
    const keep=db.customRaces;
    db.customRaces=[{name:"Testling",size:"Small",speed:25,asi:{dex:2},traits:[]}];
    mk();
    ok(allRaces().some(r=>r.name==="Testling"),"allRaces includes homebrew");
    ok(!!findRace("Testling"),"findRace resolves it");
    openModal=real.openModal;
    try{
      editIdentity();_orgKind="";toggleOriginPick("race","edRace");
      ok(/Testling/.test($("#orgList").innerHTML),"Edit character lists the homebrew race");
      real.closeModal();
      newCharWizard();_orgKind="";toggleOriginPick("race","nw_race");
      ok(/Testling/.test($("#orgList").innerHTML),"the creation wizard lists it too");
    }finally{real.closeModal();openModal=()=>{};db.customRaces=keep;}});

  /* ---- Path of Wild Magic ---- */
  const wildBarb=lv=>mk(x=>{x.classes=[{name:"Barbarian",subclass:"Path of Wild Magic",level:lv}];x.abilities.con=16;
    for(const f of expectedClassFeatures(x).values()){const au=classUses(x,f.cls,f.name,f.desc,f.uses,f.recharge);
      x.features.push({name:f.name,desc:f.desc,uses:au.uses,recharge:au.recharge,source:"class",fid:f.fid,cls:f.cls,minLv:f.minLv,kind:f.kindHint,effects:JSON.parse(JSON.stringify(f.fx||[]))});}});
  t("Path of Wild Magic is built in for 2014 at the right levels",()=>{const c=wildBarb(14);
    eq(c.features.map(f=>f.name+"@"+f.minLv).join(),"Magic Awareness@3,Wild Surge@3,Bolstering Magic@6,Unstable Backlash@10,Controlled Surge@14");
    ok(!c.features.some(f=>f.ph),"no paste-your-text placeholders");});
  t("Magic Awareness & Bolstering Magic use proficiency bonus, long rest",()=>{const c=wildBarb(6);
    ["Magic Awareness","Bolstering Magic"].forEach(n=>{const f=c.features.find(x=>x.name===n);
      eq(maxUses(c,f),3,n);eq(f.recharge,"long",n);});});
  t("Wild Surge DC is 8 + prof + Con",()=>{const c=wildBarb(5);eq(surgeDC(c),8+3+3);});
  t("entering rage asks for the Wild Surge; rolling sets it; ending the rage clears it",()=>{const c=wildBarb(3);
    let shown="";const keep=openModal;openModal=h=>{shown=h;};
    try{toggleBuff("Rage");}finally{openModal=keep;}
    ok(/Roll for me/.test(shown)&&/pick what you rolled/.test(shown),"both choices offered");eq(c.wildSurge,null,"nothing chosen yet");
    rollWildSurge("rage");ok(c.wildSurge&&c.wildSurge.n>=1&&c.wildSurge.n<=8,"surge rolled");ok(surgeNow(c),"surge in play");
    toggleBuff("Rage");eq(c.wildSurge,null);eq(surgeNow(c),null);});
  t("protective lights (6) gives +1 AC only while raging",()=>{const c=wildBarb(3);const base=acVal(c);
    toggleBuff("Rage");setSurge(6);eq(acVal(c),base+1);
    c.activeBuffs=[];eq(acVal(c),base,"a surge without rage counts for nothing");});
  t("a long rest ends the surge",()=>{const c=wildBarb(3);toggleBuff("Rage");setSurge(2);longRest();eq(c.wildSurge,null);});
  t("non-Wild-Magic barbarians never surge",()=>{const c=mk(x=>{x.classes=[{name:"Barbarian",subclass:"Path of the Berserker",level:5}];});
    toggleBuff("Rage");eq(c.wildSurge||null,null);});
  t("Wild Surge can't be set without rage",()=>{const c=wildBarb(3);setSurge(4);eq(c.wildSurge||null,null);});
  t("malformed wildSurge in a save is cleaned",()=>{const c=migrate({...newCharacter(),wildSurge:{n:"x"}});eq(c.wildSurge,null);
    eq(migrate({...newCharacter(),wildSurge:{n:9}}).wildSurge,null);eq(migrate({...newCharacter(),wildSurge:{n:3}}).wildSurge.n,3);});
  t("surge temp HP never lowers existing temp HP",()=>{const c=wildBarb(3);c.hp.temp=20;surgeTempHp();eq(c.hp.temp,20);});

  /* ---- Rage: feature uses and the buff are one thing ---- */
  const rager=left=>mk(x=>{x.classes=[{name:"Barbarian",subclass:"",level:3}];
    x.features.push({name:"Rage",uses:3,recharge:"long",usesLeft:left,effects:[],source:"class",cls:"Barbarian"});});
  t("turning on the Rage buff spends a rage; turning it off refunds nothing",()=>{const c=rager(3);
    toggleBuff("Rage");ok(buffOn(c,"Rage"));eq(c.features[0].usesLeft,2);
    toggleBuff("Rage");ok(!buffOn(c,"Rage"));eq(c.features[0].usesLeft,2);});
  t("Use on the Rage feature turns the buff on, spending exactly one",()=>{const c=rager(3);
    useFeature(0);ok(buffOn(c,"Rage"),"raging");eq(c.features[0].usesLeft,2);
    useFeature(0);eq(c.features[0].usesLeft,2,"no second spend while already raging");});
  t("undoing a rage use refunds it and ends the rage",()=>{const c=rager(3);
    useFeature(0);undoFeature(0);eq(c.features[0].usesLeft,3);ok(!buffOn(c,"Rage"));});
  t("no rages left: the buff asks first and declining changes nothing",()=>{const c=rager(0);
    const keep=window.confirm;try{window.confirm=()=>false;toggleBuff("Rage");ok(!buffOn(c,"Rage"));
      window.confirm=()=>true;toggleBuff("Rage");ok(buffOn(c,"Rage"));eq(c.features[0].usesLeft,0);}finally{window.confirm=keep;}});
  t("Use on the Rage feature also rolls the Wild Surge",()=>{const c=wildBarb(3);
    c.features.push({name:"Rage",uses:3,recharge:"long",effects:[],source:"class",cls:"Barbarian"});
    useFeature(c.features.length-1);ok(buffOn(c,"Rage"));eq(c.wildSurge,null,"waits for the choice");
    pickSurge(5,"rage");eq(surgeNow(c).n,5);});
  t("a Wild Surge rolled at the table is picked and logged as such",()=>{const c=wildBarb(3);toggleBuff("Rage");
    pickSurge(7,"rage");eq(surgeNow(c).n,7);ok(/rolled at table/.test(db.rollLog[0].label),"logged");eq(db.rollLog[0].total,7);});
  t("picking a surge rejects anything outside 1–8 and needs rage",()=>{const c=wildBarb(3);
    pickSurge(4);eq(c.wildSurge||null,null,"no rage, no surge");toggleBuff("Rage");
    pickSurge(9);pickSurge(0);pickSurge("x");eq(c.wildSurge,null);pickSurge(3);eq(surgeNow(c).n,3);});
  t("Unstable Backlash picked at the table replaces the current effect",()=>{const c=wildBarb(10);toggleBuff("Rage");
    pickSurge(2,"rage");pickSurge(8,"backlash");eq(surgeNow(c).n,8);});
  t("Controlled Surge at the table: any effect can be picked",()=>{const c=wildBarb(14);toggleBuff("Rage");
    pickSurge(1);eq(surgeNow(c).n,1);});

  /* ---- The Celestial (2014) / Celestial Patron (2024) ---- */
  const celWar=(lv,ed,more)=>mk(x=>{x.edition=ed||"2014";x.classes=[{name:"Warlock",subclass:ed==="2024"?"Celestial Patron":"The Celestial",level:lv}];
    x.abilities.cha=16;x.spellcasting.ability="cha";x.hp={max:40,current:40,temp:0};if(more)more(x);
    for(const f of expectedClassFeatures(x).values()){const au=classUses(x,f.cls,f.name,f.desc,f.uses,f.recharge);
      x.features.push({name:f.name,desc:f.desc,uses:au.uses,recharge:au.recharge,source:"class",fid:f.fid,cls:f.cls,minLv:f.minLv,kind:f.kindHint,effects:JSON.parse(JSON.stringify(f.fx||[]))});}});
  const feat=(c,n)=>c.features.findIndex(f=>f.name===n);
  const spellAtk=(name,parts,more)=>Object.assign({name,ability:"cha",proficient:true,kind:"spell",magic:0,addAbility:false,bonusMisc:0,dmgParts:parts},more||{});
  t("The Celestial (2014) is built in at levels 1/6/10/14",()=>{const c=celWar(14);
    eq(c.features.filter(f=>f.cls==="Warlock").map(f=>f.name+"@"+f.minLv).join(),"Expanded Spell List@1,Bonus Cantrips@1,Healing Light@1,Radiant Soul@6,Celestial Resilience@10,Searing Vengeance@14");
    ok(!c.features.some(f=>f.ph),"no paste-your-text placeholders");});
  t("Celestial Patron (2024) is built in at levels 3/6/10/14",()=>{const c=celWar(14,"2024");
    eq(c.features.filter(f=>f.cls==="Warlock").map(f=>f.name+"@"+f.minLv).join(),"Celestial Spells@3,Healing Light@3,Radiant Soul@6,Celestial Resilience@10,Searing Vengeance@14");
    eq(celWar(2,"2024").features.filter(f=>f.cls==="Warlock").length,0,"nothing before level 3");});
  t("Healing Light pool = 1 + warlock level (not character level)",()=>{
    const c=celWar(5,"2014",x=>{x.classes.push({name:"Fighter",subclass:"",level:3});});
    const f=c.features[feat(c,"Healing Light")];eq(maxUses(c,f),6);eq(f.recharge,"long");});
  t("Healing Light spends 1..Cha-mod dice, never more than the pool has",()=>{const c=celWar(1);const i=feat(c,"Healing Light");const f=c.features[i];
    eq(maxUses(c,f),2);eq(healingLightCap(c,f),2,"Cha 16 → 3, but only 2 dice in the pool");
    eq(healingLightRoll(i,3),0,"over the cap is refused");eq(f.usesLeft??2,2,"nothing spent");
    eq(healingLightRoll(i,0),0);eq(healingLightRoll(i,"x"),0);
    rng(healingLightRoll(i,1),1,6);eq(f.usesLeft,1);eq(healingLightCap(c,f),1);
    c.abilities.cha=8;f.usesLeft=2;eq(healingLightCap(c,f),1,"negative Cha still allows one die");});
  t("Healing Light's Use opens the dice picker instead of spending one use",()=>{const c=celWar(5);const i=feat(c,"Healing Light");
    let shown="";const keep=openModal;openModal=h=>{shown=h;};
    try{useFeature(i);}finally{openModal=keep;}
    ok(/1d6/.test(shown)&&/3d6/.test(shown)&&!/4d6/.test(shown),"1–3 dice offered (Cha +3)");eq(c.features[i].usesLeft??6,6);});
  t("Radiant Soul: radiant resistance and +Cha on radiant/fire spell damage only",()=>{const c=celWar(6,"2014",x=>{
      x.attacks.push(spellAtk("Guiding Bolt",[{d:"4d6",t:"radiant"}]));
      x.attacks.push(spellAtk("Eldritch Blast",[{d:"1d10",t:"force"}]));
      x.attacks.push({name:"Sun blade",ability:"str",proficient:true,kind:"melee",magic:0,addAbility:true,bonusMisc:0,dmgParts:[{d:"1d8",t:"radiant"}]});
      x.attacks.push(spellAtk("Mixed",[{d:"1d10",t:"force"},{d:"2d6",t:"Fire"}]));});
    ok(grantedDefs(c).some(d=>d.s==="resist"&&d.t==="radiant"),"resists radiant");
    eq(attackDmgExtra(c,c.attacks[0]),3,"Guiding Bolt +3");
    eq(attackDmgExtra(c,c.attacks[1]),0,"force spell: nothing");
    eq(attackDmgExtra(c,c.attacks[2]),0+0,"weapons never get it (Str 10)");
    eq(attackDmgFlats(c,c.attacks[3]).join(),"0,3","rides on the fire part");
    ok(attackBreakdown(c,c.attacks[0]).dmg.some(r=>/Radiant Soul/.test(r[0])&&r[1]===3),"named line in the breakdown");
    ok(/4d6\+3 radiant/.test(attackDmgLabel(c,c.attacks[0],true)),"label shows it");
    const low=celWar(5,"2014",x=>x.attacks.push(spellAtk("Guiding Bolt",[{d:"4d6",t:"radiant"}])));
    eq(attackDmgExtra(low,low.attacks[0]),0,"not before level 6");});
  t("Spell attacks use spell bonuses, never weapon ones",()=>{const c=celWar(5,"2014",x=>{
      x.attacks.push(spellAtk("Guiding Bolt",[{d:"4d6",t:"radiant"}],{magic:2}));
      x.customBuffs=[{name:"Weapon blessing",ic:"🔆",fx:[{t:"atk.all",v:1},{t:"dmg.all",v:2}],d20:null,dmgDice:""}];
      x.features.push({name:"Rod",effects:[{t:"spell.atk",v:1}]});});
    const a=c.attacks[0];
    eq(attackBonus(c,a),3+3+1,"Cha + prof + Rod; magic weapon ignored");
    c.activeBuffs=["Weapon blessing","Enlarge","Bless"];
    eq(attackBonus(c,a),7,"atk.all is for weapons");eq(attackDmgExtra(c,a),0,"dmg.all is for weapons");
    ok(!/1d4/.test(attackDmgLabel(c,a,true)),"Enlarge dice are weapon damage");
    ok(/\+1d4/.test(attackBreakdown(c,a).hitTotal),"Bless still helps spell attack rolls");});
  t("Save spells show the save DC instead of a to-hit",()=>{const c=celWar(5,"2014",x=>{
      x.attacks.push(spellAtk("Sacred Flame",[{d:"1d8",t:"radiant"}],{save:"dex"}));x.features.push({name:"Rod",effects:[{t:"spell.dc",v:1}]});});
    const a=c.attacks[0];eq(attackHitLabel(c,a),"DC "+(8+3+3+1)+" DEX");eq(attackSaveDC(c,a),spellDC(c),"same as the Spells tab");
    const b=attackBreakdown(c,a);eq(b.hitTitle,"🎯 Save DC");ok(b.hit.some(r=>r[0]==="Rod"),"DC bonus listed");});
  t("Celestial Resilience: temp HP after rests, keeping the higher value",()=>{const c=celWar(10);
    shortRest();eq(c.hp.temp,10+3);
    c.hp.temp=20;shortRest();eq(c.hp.temp,20,"temp HP don't stack");
    longRest();eq(c.hp.temp,13,"long rest clears temp HP, then the patron grants them");
    const plain=mk(x=>{x.classes=[{name:"Warlock",subclass:"The Fiend",level:10}];x.abilities.cha=16;});shortRest();eq(plain.hp.temp||0,0,"other patrons get nothing");});
  t("Celestial Resilience (2024) also triggers on Magical Cunning",()=>{const c=celWar(10,"2024");
    c.features.push({name:"Magical Cunning",uses:1,recharge:"long",cls:"Warlock"});useFeature(c.features.length-1);eq(c.hp.temp,13);});
  t("death save at 0 HP offers Searing Vengeance; using it heals half and spends the use",()=>{const c=celWar(14);
    c.hp.current=0;c.deathSaves={s:1,f:2};c.conditions=["Unconscious","Prone","Poisoned"];
    let shown="";const keep=openModal;openModal=h=>{shown=h;};
    try{rollDeathSave();}finally{openModal=keep;}
    ok(/Searing Vengeance/.test(shown)&&/Roll the death save/.test(shown),"both choices offered");
    const i=feat(c,"Searing Vengeance");searingVengeance(i);
    eq(c.hp.current,20);eq(c.deathSaves.f,0);eq(c.conditions.join(),"Poisoned");eq(c.features[i].usesLeft,0);
    eq(db.rollLog[0].label,"Searing Vengeance (radiant)");rng(db.rollLog[0].total,2+3,16+3);
    c.hp.current=0;shown="";openModal=h=>{shown=h;};
    try{rollDeathSave();}finally{openModal=keep;}
    ok(!/Searing Vengeance/.test(shown),"spent: no offer, just the roll");});
  t("Searing Vengeance: 2014 is self-only, 2024 also works for an ally",()=>{
    const c=celWar(14);const i=feat(c,"Searing Vengeance");searingVengeance(i);eq(c.features[i].usesLeft??1,1,"2014 at full HP: refused");
    const d=celWar(14,"2024");const j=feat(d,"Searing Vengeance");searingVengeance(j);eq(d.features[j].usesLeft,0);eq(d.hp.current,40,"your HP unchanged");});
  t("bonus cantrips / patron spells are added as always prepared and don't count as cantrips known",()=>{
    const keep=SRD.spells2014,keep24=SRD.spells2024;
    const sp=(name,level)=>({name,level,school:"evocation",time:"1 action",range:"60 ft",components:"V, S",duration:"Instant",conc:false,ritual:false,desc:"",classes:["Cleric"]});
    try{const lib=[sp("Light",0),sp("Sacred Flame",0),sp("Cure Wounds",1),sp("Aid",2),sp("Daylight",3),sp("Revivify",3),sp("Guardian of Faith",4)];
      SRD.spells2014=lib;SRD.spells2024=lib;
      const c=celWar(5);addSubclassSpells(c);
      eq(c.spellcasting.spells.map(s=>s.name).sort().join(),"Light,Sacred Flame","2014: only the cantrips are free");
      ok(c.spellcasting.spells.every(s=>s.always),"always prepared");
      ok(/cantrips <b>0\//.test(preparedInfo(c)),"not counted as cantrips known");
      const d=celWar(5,"2024");addSubclassSpells(d);
      eq(d.spellcasting.spells.map(s=>s.name).sort().join(),"Aid,Cure Wounds,Daylight,Guiding Bolt,Lesser Restoration,Light,Revivify,Sacred Flame","2024 up to level 5");
      eq(d.spellcasting.spells.filter(s=>s.ph).map(s=>s.name).sort().join(),"Guiding Bolt,Lesser Restoration","ones missing from the library become paste-text placeholders");
    }finally{SRD.spells2014=keep;SRD.spells2024=keep24;}});
  t("the expanded spell list is offered only to 2014 Celestial warlocks",()=>{
    const e=expandedSpellNames(celWar(1),"Warlock");ok(e.has("cure wounds")&&e.has("flame strike")&&e.size===10);
    eq(expandedSpellNames(celWar(1),"Cleric").size,0);eq(expandedSpellNames(celWar(3,"2024"),"Warlock").size,0,"2024 spells are always prepared instead");});
  t("attack kind, save and damage-type filters are sanitised on load",()=>{
    const c=migrate({...newCharacter(),attacks:[{name:"A",kind:"psychic",save:"dex"},{name:"B",kind:"spell",save:"luck"},{name:"C",kind:"spell",save:"wis"}],
      features:[{name:"F",effects:[{t:"dmg.spell",v:2,dt:"Fire, banana"},{t:"dmg.spell",v:2,dt:["banana"]}]}]});
    eq(c.attacks[0].kind,"melee");eq(c.attacks[0].save,undefined);eq(c.attacks[1].save,undefined);eq(c.attacks[2].save,"wis");
    eq(c.features[0].effects[0].dt.join(),"fire");eq(c.features[0].effects[1].dt.length,0,"unknown types: matches nothing");});
  /* ---- spell attacks linked to spells: upcast, cantrip upgrade, rays, save outcome, casting stats ---- */
  const wiz=(lv,more)=>mk(x=>{x.classes=[{name:"Wizard",subclass:"",level:lv}];x.abilities.int=18;x.spellcasting.ability="int";
    for(let l=1;l<=9;l++)x.spellcasting.slots[l]={max:l<=5?2:0,used:0};if(more)more(x);});
  const fb={name:"Fireball",level:3,conc:false,desc:"Each creature in a 20-foot-radius sphere centered on that point must make a Dexterity saving throw. A target takes 8d6 fire damage on a failed save, or half as much damage on a successful one.",
    higher:"When you cast this spell using a spell slot of 4th level or higher, the damage increases by 1d6 for each slot level above 3rd."};
  const fbAtk=more=>Object.assign({name:"Fireball",kind:"spell",ability:"str",proficient:false,useCasting:true,addAbility:false,magic:0,bonusMisc:0,
    spellRef:"Fireball",spellLevel:3,save:"dex",onSave:"half",dmgParts:[{d:"8d6",t:"fire",up:"1d6"}]},more||{});
  t("upcasting adds the per-level dice; the linked spell's level is the base",()=>{const c=wiz(9,x=>{x.spellcasting.spells.push({...fb});x.attacks.push(fbAtk());});
    const a=c.attacks[0];eq(spellPlan(c,a).parts[0].d,"8d6");eq(spellPlan(c,a,5).parts[0].d,"10d6");eq(spellPlan(c,a,9).parts[0].d,"14d6");
    eq(spellPlan(c,a,1).parts[0].d,"8d6","below the spell's level is clamped up");
    ok(/^10d6 fire/.test(attackDmgLabel(c,a,true,5)),"label at level 5");
    c.spellcasting.spells[0].level=4;eq(spellPlan(c,a,5).parts[0].d,"9d6","editing the spell's level moves the base");
    ok(attackBreakdown(c,a,6).dmg.some(r=>/^Upcast: level 6 slot \(\+2\)/.test(r[0])&&r[1]==="+2d6 fire"),"named upcast line");
    eq(addDice("1d8+5","1d6",2),"1d8+5+2d6","different dice are added on");});
  t("casting stats: the DC and to-hit equal the Spells tab, misc adds to the DC",()=>{const c=wiz(5,x=>{x.spellcasting.spells.push({...fb});x.attacks.push(fbAtk());
      x.attacks.push(fbAtk({name:"Ray",save:undefined,onSave:undefined,spellRef:undefined}));});
    eq(attackSaveDC(c,c.attacks[0]),spellDC(c));eq(attackBonus(c,c.attacks[1]),spellAtkMod(c),"Str + not proficient are ignored");
    c.attacks[0].bonusMisc=1;eq(attackSaveDC(c,c.attacks[0]),spellDC(c)+1);
    c.spellcasting.ability="wis";eq(attackSaveDC(c,c.attacks[0]),spellDC(c)+1,"follows a changed casting ability");
    delete c.attacks[1].useCasting;eq(attackBonus(c,c.attacks[1]),0,"without it: the attack's own Str 10, not proficient");});
  t("cantrip upgrade: more dice or more beams at levels 5/11/17",()=>{const c=wiz(11,x=>{
      x.attacks.push({name:"Fire Bolt",kind:"spell",useCasting:true,spellLevel:0,cantripScale:"dice",dmgParts:[{d:"1d10",t:"fire"}]});
      x.attacks.push({name:"Eldritch Blast",kind:"spell",useCasting:true,spellLevel:0,cantripScale:"rays",dmgParts:[{d:"1d10",t:"force"}]});});
    eq(spellPlan(c,c.attacks[0]).parts[0].d,"3d10");eq(spellPlan(c,c.attacks[1]).rays,3);eq(spellPlan(c,c.attacks[1]).parts[0].d,"1d10");
    ok(/1d10 force ×3/.test(attackDmgLabel(c,c.attacks[1],true)));
    c.classes[0].level=4;eq(spellPlan(c,c.attacks[0]).parts[0].d,"1d10","level 4: no upgrade yet");
    c.classes[0].level=17;eq(spellPlan(c,c.attacks[0]).parts[0].d,"4d10");
    ok(attackBreakdown(c,c.attacks[1]).dmg.some(r=>/^Number of hits/.test(r[0])&&r[1]==="×4"),"named rays line");});
  t("rays upcast and auto-hit (Magic Missile, Scorching Ray)",()=>{const c=wiz(9,x=>{x.spellcasting.ability="int";
      x.attacks.push({name:"Magic Missile",kind:"spell",useCasting:true,spellLevel:1,autoHit:true,rays:3,upRays:1,dmgParts:[{d:"1d4+1",t:"force"}]});
      x.attacks.push({name:"Scorching Ray",kind:"spell",useCasting:true,spellLevel:2,rays:3,upRays:1,dmgParts:[{d:"2d6",t:"fire"}]});
      x.activeBuffs=["Bless"];});
    eq(spellPlan(c,c.attacks[0],3).rays,5);eq(spellPlan(c,c.attacks[1],4).rays,5);eq(spellPlan(c,c.attacks[1]).rays,3);
    eq(attackHitLabel(c,c.attacks[0]),"Auto");eq(attackBreakdown(c,c.attacks[0]).hit.length,0,"no to-hit, Bless doesn't show");
    ok(attackBreakdown(c,c.attacks[1]).hit.some(r=>/Bless/.test(r[0])),"Bless on an attack-roll spell");
    let shown="";const keep=openModal;openModal=h=>{shown=h;};
    try{rollAttackHit(0);}finally{openModal=keep;}
    ok(/hits automatically/i.test(shown),"auto-hit opens the breakdown instead of rolling");});
  t("save outcome and condition read as plain text",()=>{const a=fbAtk({cond:"Prone",condNote:"until it stands"});
    eq(spellOutcome(a),"half damage on a successful save · on a failed save: Prone — until it stands");
    eq(spellOutcome({kind:"spell",cond:"Blinded",dmgParts:[]}),"on a hit: Blinded");eq(spellOutcome({kind:"melee",cond:"Prone"}),"");});
  t("spell-attack fields are sanitised on load",()=>{
    const c=migrate({...newCharacter(),attacks:[
      {name:"A",kind:"spell",save:"dex",autoHit:true,onSave:"maybe",cond:"Sleepy",rays:"50",upRays:-1,cantripScale:"x",spellLevel:12,dmgParts:[{d:"1d6",t:"fire",up:"lots"}]},
      {name:"B",kind:"melee",rays:3,useCasting:true,spellRef:"Fireball",dmgParts:[{d:"1d8",t:"",up:"1d6"}]},
      {name:"C",kind:"spell",autoHit:1,rays:"3",upRays:"1",cantripScale:"rays",spellLevel:"2",dmgParts:[{d:"1d6",t:"",up:"1d6"}]}]});
    const [A,B,C]=c.attacks;
    eq(A.autoHit,undefined,"a save wins over auto-hit");eq(A.onSave,undefined);eq(A.cond,undefined);eq(A.rays,undefined);eq(A.upRays,undefined);
    eq(A.cantripScale,undefined);eq(A.spellLevel,undefined);eq(A.dmgParts[0].up,undefined);
    eq(B.rays,undefined);eq(B.useCasting,undefined);eq(B.spellRef,undefined);eq(B.dmgParts[0].up,undefined,"weapons don't upcast");
    eq(C.autoHit,true);eq(C.rays,3);eq(C.upRays,1);eq(C.spellLevel,2);eq(C.dmgParts[0].up,"1d6");});
  t("guessing an attack from spell text (2014 and 2024 wording)",()=>{const c=wiz(5);
    const g=guessSpellAttack(c,fb);eq(g.save,"dex");eq(g.onSave,"half");eq(JSON.stringify(g.dmgParts),'[{"d":"8d6","t":"fire","up":"1d6"}]');
    eq(g.useCasting,true);eq(g.spellRef,fb.id,"links by id");eq(g.spellLevel,3);
    const mm=guessSpellAttack(c,{name:"Magic Missile",level:1,desc:"You create three glowing darts of magical force. Each dart hits a creature of your choice that you can see within range. A dart deals 1d4 + 1 force damage to its target.",
      higher:"When you cast this spell using a spell slot of 2nd level or higher, the spell creates one more dart for each slot level above 1st."});
    eq(mm.autoHit,true);eq(mm.rays,3);eq(mm.upRays,1);eq(mm.dmgParts[0].d,"1d4+1");
    eq(guessSpellAttack(c,{name:"Fire Bolt",level:0,desc:"Make a ranged spell attack against the target. On a hit, the target takes 1d10 fire damage. This spell's damage increases by 1d10 when you reach 5th level (2d10), 11th level (3d10), and 17th level (4d10)."}).cantripScale,"dice");
    eq(guessSpellAttack(c,{name:"Eldritch Blast",level:0,desc:"Make a ranged spell attack against the target. On a hit, the target takes 1d10 force damage. The spell creates more than one beam when you reach higher levels: two beams at 5th level."}).cantripScale,"rays");
    const hp=guessSpellAttack(c,{name:"Hold Person",level:2,desc:"The target must succeed on a Wisdom saving throw or be paralyzed for the duration."});
    eq(hp.save,"wis");eq(hp.cond,"Paralyzed");eq(hp.onSave,"none");eq(hp.autoHit,undefined);
    const fb24=guessSpellAttack(c,{name:"Fireball",level:3,desc:"Each creature in a 20-foot-radius Sphere centered on that point makes a Dexterity saving throw, taking 8d6 Fire damage on a failed save or half as much damage on a successful one.\n\nUsing a Higher-Level Spell Slot. The damage increases by 1d6 for each spell slot level above 3."});
    eq(fb24.save,"dex");eq(fb24.dmgParts[0].up,"1d6");eq(fb24.dmgParts[0].t,"fire");});
  t("Cast spends exactly the chosen slot and shows the attack at that level",()=>{const c=wiz(9,x=>{x.spellcasting.spells.push({...fb});x.attacks.push(fbAtk());});
    let shown="";const keep=openModal;openModal=h=>{shown=h;};
    try{castSpellAttack(0);ok(/Level 3 slot/.test(shown)&&/Level 5 slot/.test(shown)&&!/Level 2 slot/.test(shown),"offers level 3+ only");
      ok(/10d6 fire/.test(shown),"each option shows its damage");
      castAttackAt(0,5,false);}finally{openModal=keep;}
    eq(c.spellcasting.slots[5].used,1);eq(c.spellcasting.slots[3].used,0,"not the lowest slot");
    ok(/cast with a level 5 slot/.test(shown)&&/10d6/.test(shown),"opens at level 5");
    c.spellcasting.slots[4].used=2;openModal=h=>{};try{castAttackAt(0,4,false);}finally{openModal=keep;}
    eq(c.spellcasting.slots[4].used,2,"no slot left: nothing spent");});
  t("declining to drop concentration spends no slot",()=>{const c=wiz(9,x=>{x.spellcasting.spells.push({...fb,conc:true});x.attacks.push(fbAtk());x.concentration="Bless";});
    const kc=confirm;confirm=()=>false;const keep=openModal;openModal=h=>{};
    try{castAttackAt(0,3,false);}finally{confirm=kc;openModal=keep;}
    eq(c.spellcasting.slots[3].used,0);eq(c.concentration,"Bless");});
  t("removing a spell keeps its attack, unlinked, with its level",()=>{const c=wiz(9,x=>{x.spellcasting.spells.push({...fb});x.attacks.push(fbAtk());});
    removeSpell(0);eq(c.spellcasting.spells.length,0);eq(c.attacks.length,1);eq(c.attacks[0].spellRef,undefined);
    eq(spellPlan(c,c.attacks[0],5).parts[0].d,"10d6","still upcasts from level 3");});
  t("weapons are untouched by the spell pipeline",()=>{const c=wiz(9,x=>{x.attacks.push({name:"Axe",kind:"melee",ability:"str",proficient:true,addAbility:true,magic:1,bonusMisc:0,dmgParts:[{d:"1d8",t:"slashing"}]});});
    const p=spellPlan(c,c.attacks[0],9);eq(p.parts[0].d,"1d8");eq(p.rays,1);eq(attackBonus(c,c.attacks[0]),profBonus(c)+1);});
  /* ---- targeted effects ("Applies to") ---- */
  const tgt=more=>mk(x=>{x.classes=[{name:"Wizard",subclass:"",level:5}];x.abilities.int=16;x.abilities.str=14;x.spellcasting.ability="int";
    x.inventory.items.push({id:"sw",name:"Longsword",cat:"Weapon",qty:1,equipped:true,effects:[]},
      {id:"ax",name:"Handaxe",cat:"Weapon",qty:1,equipped:true,effects:[]},
      {id:"sh",name:"Shield",cat:"Shield",qty:1,equipped:true,effects:[]});
    x.attacks.push({name:"Longsword",itemId:"sw",kind:"melee",ability:"str",proficient:true,addAbility:true,magic:0,bonusMisc:0,dmgParts:[{d:"1d8",t:"slashing"}]},
      {name:"Handaxe",itemId:"ax",kind:"melee",ability:"str",proficient:true,addAbility:true,magic:0,bonusMisc:0,dmgParts:[{d:"1d6",t:"slashing"}]});
    x.spellcasting.spells.push({name:"Fire Bolt",level:0,school:"Evocation"},{name:"Fireball",level:3,school:"Evocation"},{name:"Ray of Sickness",level:1,school:"Necromancy"});
    x.attacks.push({name:"Fire Bolt",kind:"spell",useCasting:true,spellRef:"Fire Bolt",spellLevel:0,dmgParts:[{d:"1d10",t:"fire"}]},
      {name:"Fireball",kind:"spell",useCasting:true,spellRef:"Fireball",spellLevel:3,save:"dex",dmgParts:[{d:"8d6",t:"fire"}]},
      {name:"Ray of Sickness",kind:"spell",useCasting:true,spellRef:"Ray of Sickness",spellLevel:1,dmgParts:[{d:"2d8",t:"poison"}]});
    if(more)more(x);});
  t("no target = everything (old behaviour kept)",()=>{const c=tgt(x=>{x.features.push({name:"Dueling-ish",effects:[{t:"dmg.melee",v:2}]});});
    eq(attackDmgExtra(c,c.attacks[0]),2+2);eq(attackDmgExtra(c,c.attacks[1]),2+2);});
  t("this item only: a weapon's own bonus stays on that weapon",()=>{const c=tgt(x=>{x.inventory.items[0].effects=[{t:"dmg.melee",v:3,on:{k:"self"}},{t:"atk.melee",v:1,on:{k:"self"}}];});
    eq(attackDmgExtra(c,c.attacks[0]),2+3,"Longsword");eq(attackDmgExtra(c,c.attacks[1]),2,"Handaxe untouched");
    eq(attackBonus(c,c.attacks[0])-attackBonus(c,c.attacks[1]),1);
    ok(!attackBreakdown(c,c.attacks[0]).dmg.some(r=>/→/.test(r[0])),"own item: no arrow label");
    c.inventory.items[0].equipped=false;eq(attackDmgExtra(c,c.attacks[0]),2,"unequipped: gone");});
  t("one weapon / one shield from a feature",()=>{const c=tgt(x=>{x.features.push({name:"Pact Blade",effects:[{t:"dmg.all",v:1,on:{k:"item",id:"ax"}},{t:"ac",v:1,on:{k:"item",id:"sh"}}]});});
    eq(attackDmgExtra(c,c.attacks[1]),2+1);eq(attackDmgExtra(c,c.attacks[0]),2);
    ok(attackBreakdown(c,c.attacks[1]).dmg.some(r=>r[0]==="Pact Blade → Handaxe"&&r[1]===1),"named with its target");
    eq(bonusFor(c,"ac"),1,"shield equipped");c.inventory.items[2].equipped=false;eq(bonusFor(c,"ac"),0,"shield off: no AC bonus");});
  t("one spell, a school, cantrips only",()=>{const c=tgt(x=>{x.features.push({name:"Agonizing",effects:[{t:"dmg.spell",v:"cha",on:{k:"spell",name:"Fire Bolt"}}]},
      {name:"Empowered Evocation",effects:[{t:"dmg.spell",v:"int",on:{k:"school",v:"evocation"}}]},
      {name:"Potent",effects:[{t:"spell.atk",v:1,on:{k:"cantrip"}}]},{name:"Focus",effects:[{t:"spell.dc",v:1,on:{k:"spell",name:"Fireball"}}]});x.abilities.cha=14;});
    const [,,fb,fbl,ray]=c.attacks;
    eq(attackDmgExtra(c,fb),2+3,"Fire Bolt: Agonizing + Evocation");eq(attackDmgExtra(c,fbl),3,"Fireball: Evocation only");eq(attackDmgExtra(c,ray),0,"Necromancy: nothing");
    eq(attackBonus(c,fb)-attackBonus(c,ray),1,"cantrips only");
    eq(attackSaveDC(c,fbl),spellDC(c)+1,"DC bonus only for that spell");eq(bonusFor(c,"spell.dc"),0,"Spells tab DC unchanged");
    eq(spellAtkMod(c),profBonus(c)+3,"Spells tab spell attack ignores scoped bonuses");
    c.spellcasting.spells[1].school="Abjuration";eq(attackDmgExtra(c,fbl),0,"school follows the spell");});
  t("broken or removed targets match nothing",()=>{const c=tgt(x=>{x.features.push({name:"Gone",effects:[{t:"dmg.all",v:5,on:{k:"item",id:"nope"}}]});});
    const m=migrate({...newCharacter(),features:[{name:"F",effects:[{t:"dmg.all",v:5,on:{k:"potato"}},{t:"dmg.all",v:5,on:{k:"school",v:"cooking"}},{t:"dmg.all",v:5,on:"x"}]}]});
    ok(m.features[0].effects.every(e=>e.on.k==="bad"),"sanitised to a never-matching target");
    eq(attackDmgExtra(c,c.attacks[0]),2,"removed item: no bonus");ok(scopeLabel(c,{k:"item",id:"nope"})==="a removed item");});
  t("buff that asks: the picked target gets it, switching off forgets it",()=>{const c=tgt(x=>{x.customBuffs.push({name:"Magic Weapon (test)",ic:"🔆",conc:true,fx:[{t:"atk.all",v:1,on:{k:"ask",what:"weapon"}},{t:"dmg.all",v:1,on:{k:"ask",what:"weapon"}}]});});
    let shown="";const keep=openModal;openModal=h=>{shown=h;};
    try{toggleBuff("Magic Weapon (test)");}finally{openModal=keep;}
    ok(!buffOn(c,"Magic Weapon (test)"),"not active until a target is picked");ok(/Longsword/.test(shown)&&/Handaxe/.test(shown)&&!/Shield/.test(shown),"weapons offered");
    pickBuffTarget("Magic Weapon (test)","weapon",1);
    ok(buffOn(c,"Magic Weapon (test)"));eq(c.buffTargets["Magic Weapon (test)"].id,"ax");eq(c.concentration,"Magic Weapon (test)");
    eq(attackDmgExtra(c,c.attacks[1]),2+1);eq(attackDmgExtra(c,c.attacks[0]),2);
    ok(attackBreakdown(c,c.attacks[1]).hit.some(r=>/Magic Weapon \(test\) → Handaxe/.test(r[0])));
    toggleBuff("Magic Weapon (test)");eq(c.buffTargets["Magic Weapon (test)"],undefined);eq(attackDmgExtra(c,c.attacks[1]),2);});
  t("asking with nothing to pick refuses and stays off",()=>{const c=tgt(x=>{x.inventory.items=[];x.customBuffs.push({name:"B",fx:[{t:"ac",v:1,on:{k:"ask",what:"armor"}}]});});
    toggleBuff("B");ok(!buffOn(c,"B"));});
  t("buff targets are sanitised on load",()=>{const m=migrate({...newCharacter(),buffTargets:{A:{k:"item",id:"x"},B:{k:"school",v:"evocation"},C:"junk",D:{k:"spell",name:""}}});
    eq(JSON.stringify(m.buffTargets),'{"A":{"k":"item","id":"x"}}');eq(JSON.stringify(migrate({...newCharacter(),buffTargets:[1]}).buffTargets),"{}");});
  t("renaming a spell carries its targeted bonuses along",()=>{const c=tgt(x=>{x.features.push({name:"Ag",effects:[{t:"dmg.spell",v:2,on:{k:"spell",name:"Fire Bolt"}}]});
      x.buffTargets={Z:{k:"spell",name:"Fire Bolt"}};});
    renameSpellScopes(c,"Fire Bolt","Flame Bolt");c.spellcasting.spells[0].name="Flame Bolt";c.attacks[2].spellRef="Flame Bolt";
    eq(c.features[0].effects[0].on.name,"Flame Bolt");eq(c.buffTargets.Z.name,"Flame Bolt");eq(attackDmgExtra(c,c.attacks[2]),2);});
  t("the effects editor round-trips targets",()=>{tgt();
    const box=document.createElement("div");box.id="fxList";box.style.display="none";document.body.appendChild(box);
    try{box.innerHTML=fxRow({t:"dmg.all",v:1,on:{k:"item",id:"sw"}},"feature")+fxRow({t:"dmg.spell",v:2,on:{k:"school",v:"evocation"}},"feature")
        +fxRow({t:"ac",v:1,on:{k:"ask",what:"armor"}},"buff")+fxRow({t:"dmg.melee",v:1},"item")+fxRow({t:"dmg.all",v:1,on:{k:"item",id:"gone"}},"feature");
      const out=fxCollect();eq(JSON.stringify(out.map(e=>e.on||null)),'[{"k":"item","id":"sw"},{"k":"school","v":"evocation"},{"k":"ask","what":"armor"},null,{"k":"item","id":"gone"}]');
      box.innerHTML=fxRow(null,"item","self");eq(box.querySelector(".fxS").value,"self","new weapon rows default to this item");
    }finally{box.remove();}});
  /* ---- dice damage effects & the dice buffs (Hex, Hunter's Mark, Divine Favor, Magic Weapon, Elemental Weapon) ---- */
  const dz=(ed,more)=>tgt(x=>{x.edition=ed||"2014";if(more)more(x);});
  t("Enlarge/Reduce still add ±1d4 to weapons only, now as dice effects",()=>{const c=dz("2014",x=>{x.activeBuffs=["Enlarge"];});
    eq(JSON.stringify(attackDiceExtras(c,c.attacks[0]).map(b=>b.dice)),'["+1d4"]');eq(attackDiceExtras(c,c.attacks[2]).length,0,"not on spells");
    ok(/1d8\+2 slashing \+ 1d4/.test(attackDmgLabel(c,c.attacks[0],true)));
    ok(attackBreakdown(c,c.attacks[0]).dmg.some(r=>r[0]==="🦣 Enlarge"&&r[1]==="+1d4"),"named line");
    c.activeBuffs=["Reduce"];ok(/− 1d4/.test(attackDmgLabel(c,c.attacks[0],true)),"minus shown");
    eq(attackDmgExtra(c,c.attacks[0]),2,"dice never enter flat totals");});
  t("Hex: +1d6 necrotic on weapon AND spell attacks",()=>{const c=dz("2014",x=>{x.activeBuffs=["Hex"];});
    ok(/\+ 1d6 necrotic/.test(attackDmgLabel(c,c.attacks[0],true)),"weapon");ok(/\+ 1d6 necrotic/.test(attackDmgLabel(c,c.attacks[2],true)),"Fire Bolt");
    ok(attackBreakdown(c,c.attacks[2]).dmg.some(r=>r[0]==="🕯️ Hex"&&r[1]==="+1d6 necrotic"));
    ok(attackBuffIcons(c,c.attacks[2],"dmg").includes("🕯️"),"icon on the attack");});
  t("Divine Favor and Hunter's Mark are weapon-only; types and concentration follow the edition",()=>{
    const c=dz("2014",x=>{x.activeBuffs=["Divine Favor","Hunter's Mark"];});
    eq(attackDiceExtras(c,c.attacks[2]).length,0,"no spell gets them");
    eq(attackDiceExtras(c,c.attacks[0]).map(b=>b.dice+" "+b.t).join("|"),"+1d4 radiant|+1d6 ");
    const c24=dz("2024",x=>{x.activeBuffs=["Hunter's Mark"];});eq(attackDiceExtras(c24,c24.attacks[0])[0].t,"force");
    const df=BUFFS.find(b=>b.name==="Divine Favor");ok(buffConc(c,df),"2014: concentration");ok(!buffConc(c24,df),"2024: none");
    toggleBuff("Magic Weapon");pickBuffTarget("Magic Weapon","weapon",0);eq(c24.concentration,null,"2024 Magic Weapon doesn't take concentration");});
  t("Magic Weapon / Elemental Weapon only touch the weapon you pick",()=>{const c=dz("2014");
    const keep=openModal;openModal=()=>{};
    try{toggleBuff("Elemental Weapon");pickBuffTarget("Elemental Weapon","weapon",1);}finally{openModal=keep;}
    eq(attackDiceExtras(c,c.attacks[1]).map(b=>b.dice).join(),"+1d4");eq(attackDiceExtras(c,c.attacks[0]).length,0);
    eq(attackBonus(c,c.attacks[1])-attackBonus(c,c.attacks[0]),1);
    ok(attackBreakdown(c,c.attacks[1]).dmg.some(r=>r[0]==="🔥 Elemental Weapon → Handaxe"));eq(c.concentration,"Elemental Weapon");});
  t("dice are rolled once per hit (rays)",()=>{const c=dz("2014",x=>{x.activeBuffs=["Hex"];
      x.attacks.push({name:"Magic Missile",kind:"spell",useCasting:true,spellLevel:1,autoHit:true,rays:3,dmgParts:[{d:"1d4+1",t:"force"}]});});
    let tot=null;const kl=logRoll,kt=toast;logRoll=(n,v)=>{tot=v;};toast=()=>{};
    try{for(let k=0;k<30;k++){rollAttackDamage(c.attacks.length-1);rng(tot,3*(2+1),3*(5+6),"3 × (1d4+1 + 1d6)");}}finally{logRoll=kl;toast=kt;}});
  t("any-attack damage reaches spells; all-weapon damage still doesn't",()=>{const c=dz("2014",x=>{x.features.push({name:"Any",effects:[{t:"dmg.any",v:1}]},{name:"Weap",effects:[{t:"dmg.all",v:10}]});});
    eq(attackDmgExtra(c,c.attacks[2]),1);eq(attackDmgExtra(c,c.attacks[0]),2+1+10);});
  t("dice effects are sanitised; old custom-buff damage dice are converted",()=>{
    const m=migrate({...newCharacter(),customBuffs:[{name:"Old",dmgDice:"1d6",fx:[]},{name:"Bad",dmgDice:"lots"}],
      features:[{name:"F",effects:[{t:"ac",v:"1d4"},{t:"dmg.all",v:"1d6",dType:"Necrotic"},{t:"dmg.all",v:"1d6",dType:"banana"}]}]});
    eq(JSON.stringify(m.customBuffs[0].fx),'[{"t":"dmg.all","v":"1d6"}]');eq(m.customBuffs[0].dmgDice,undefined);eq(m.customBuffs[1].fx.length,0);
    eq(m.features[0].effects[0].v,0,"dice on AC: off");eq(m.features[0].effects[1].dType,"necrotic");eq(m.features[0].effects[2].dType,undefined);});
  t("the effects editor keeps dice and their type, refuses dice where they can't work",()=>{tgt();
    const box=document.createElement("div");box.id="fxList";box.style.display="none";document.body.appendChild(box);
    const kt=toast;toast=()=>{};
    try{box.innerHTML=fxRow({t:"dmg.any",v:"1d6",dType:"necrotic"},"buff")+fxRow({t:"ac",v:"1d4"},"buff")+fxRow({t:"dmg.all",v:"1d6+2"},"buff")+fxRow({t:"dmg.all",v:"-1d4"},"buff");
      const out=fxCollect();eq(JSON.stringify(out),'[{"t":"dmg.any","v":"1d6","dType":"necrotic"},{"t":"dmg.all","v":"-1d4"}]');
    }finally{box.remove();toast=kt;}});
  /* ---- damage rows with values (1d8+cha, 2d6+prof, max(1,wis), 3) ---- */
  const dv=more=>mk(x=>{x.classes=[{name:"Warlock",subclass:"",level:5}];x.abilities.cha=16;x.abilities.wis=8;x.spellcasting.ability="cha";if(more)more(x);});
  t("damage text: dice, numbers and values are read apart",()=>{const c=dv();
    const r=parseDmg(c,"1d8 + cha + 2 - 1d4");eq(r.diceOnly,"1d8-1d4");eq(r.num,2);eq(r.dice,"1d8-1d4+2");eq(r.terms.length,1);eq(r.terms[0].label,"Charisma modifier");eq(r.terms[0].v,3);
    eq(parseDmg(c,"max(1,wis)").terms[0].v,1,"max() with a negative Wis");eq(parseDmg(c,"-prof").terms[0].v,-3);
    eq(parseDmg(c,"warlock").terms[0].label,"Warlock level");eq(parseDmg(c,"warlock").terms[0].v,5);
    eq(parseDmg(c,"3").dice,"3");eq(parseDmg(c,"1d4+1").dice,"1d4+1");
    eq(JSON.stringify(parseDmg(c,"1d8+chr").bad),'["chr"]');eq(JSON.stringify(parseDmg(c,"1d8 slashing").bad),'["1d8slashing"]');
    eq(parseDmg(c,"max(1d4,2)").bad.length,1,"dice inside a formula");});
  t("values in a damage row reach the label, the breakdown and the roll",()=>{const c=dv(x=>{
      x.attacks.push({name:"Blade",kind:"melee",ability:"cha",proficient:true,addAbility:false,magic:0,bonusMisc:0,dmgParts:[{d:"1d8+cha",t:"slashing"},{d:"prof",t:"radiant"}]});});
    const a=c.attacks[0];ok(/^1d8\+3 slashing \+ 3 radiant/.test(attackDmgLabel(c,a,true)),attackDmgLabel(c,a,true));
    const b=attackBreakdown(c,a).dmg;ok(b.some(r=>r[0]==="Weapon dice"&&r[1]==="1d8 slashing"));ok(b.some(r=>r[0]==="Charisma modifier"&&r[1]===3));
    ok(b.some(r=>r[0]==="Proficiency (radiant)"&&r[1]===3));
    let tot=null;const kl=logRoll,kt=toast;logRoll=(n,v)=>{tot=v;};toast=()=>{};
    try{for(let k=0;k<20;k++){rollAttackDamage(0);rng(tot,1+3+3,8+3+3);}}finally{logRoll=kl;toast=kt;}
    c.abilities.cha=20;ok(/^1d8\+5/.test(attackDmgLabel(c,a,true)),"follows the current score");});
  t("values ride on every hit and survive cantrip scaling",()=>{const c=dv(x=>{
      x.attacks.push({name:"Eldritch Blast",kind:"spell",useCasting:true,spellLevel:0,cantripScale:"rays",dmgParts:[{d:"1d10+cha",t:"force"}]});
      x.attacks.push({name:"Toll",kind:"spell",useCasting:true,spellLevel:0,cantripScale:"dice",dmgParts:[{d:"1d8+cha",t:"necrotic"}]});});
    eq(spellPlan(c,c.attacks[1]).parts[0].d,"2d8+cha");ok(/^2d8\+3 necrotic/.test(attackDmgLabel(c,c.attacks[1],true)));
    let tot=null;const kl=logRoll,kt=toast;logRoll=(n,v)=>{tot=v;};toast=()=>{};
    try{for(let k=0;k<20;k++){rollAttackDamage(0);rng(tot,2*(1+3),2*(10+3),"2 beams × (1d10+3)");}}finally{logRoll=kl;toast=kt;}});
  t("old rows that aren't understood show a warning line instead of rolling less silently",()=>{const c=dv(x=>{
      x.attacks.push({name:"Old",kind:"melee",ability:"str",proficient:true,addAbility:false,magic:0,bonusMisc:0,dmgParts:[{d:"1d8+chr",t:""}]});});
    ok(attackBreakdown(c,c.attacks[0]).dmg.some(r=>/Not understood, ignored: chr/.test(r[0])));ok(/⚠️/.test(attackDmgLabel(c,c.attacks[0],true)));});
  t("the editor check names what it doesn't understand",()=>{eq(dmgRowsBad([{d:"1d8+cha"},{d:"2d6+prof"},{d:"max(1,wis)"},{d:"3"}]),"");
    ok(/chr/.test(dmgRowsBad([{d:"1d8+chr"}])));ok(/potato/.test(dmgRowsBad([{d:"potato"}])));});
  t("editing effects keeps fields the editor doesn't show (ability, damage types)",()=>{
    const box=document.createElement("div");box.id="fxList";box.style.display="none";document.body.appendChild(box);
    try{box.innerHTML=fxRow({t:"dmg.melee",v:"barbarian>=9?3:2",ab:"str",ed:"2014"})+fxRow({t:"dmg.spell",v:"cha",dt:["radiant","fire"]});
      const out=fxCollect();eq(out[0].ab,"str");eq(out[0].ed,"2014");eq(out[0].v,"barbarian>=9?3:2");eq(out[1].dt.join(),"radiant,fire");
    }finally{box.remove();}});

  /* ---- attack breakdown & Rage rules ---- */
  const brute=(str,dex,lv,more)=>mk(x=>{x.classes=[{name:"Barbarian",subclass:"",level:lv||3}];x.abilities.str=str;x.abilities.dex=dex;
    x.attacks.push({name:"Greataxe",ability:"str",proficient:true,kind:"melee",magic:0,addAbility:true,bonusMisc:0,dmgParts:[{d:"1d12",t:"slashing"}]});
    x.attacks.push({name:"Rapier",ability:"dex",proficient:true,kind:"melee",magic:0,addAbility:true,bonusMisc:0,dmgParts:[{d:"1d8",t:"piercing"}]});
    x.attacks.push({name:"Handaxe (thrown)",ability:"str",proficient:true,kind:"ranged",magic:0,addAbility:true,bonusMisc:0,dmgParts:[{d:"1d6",t:"slashing"}]});
    if(more)more(x);});
  t("Rage adds damage only to Strength attacks",()=>{const c=brute(16,16);c.activeBuffs=["Rage"];
    eq(attackDmgExtra(c,c.attacks[0]),3+2,"Str greataxe gets +2");
    eq(attackDmgExtra(c,c.attacks[1]),3,"Dex rapier gets nothing");});
  t("2014 Rage skips thrown (ranged) attacks; 2024 Rage includes them",()=>{const c=brute(16,10);c.activeBuffs=["Rage"];
    eq(attackDmgExtra(c,c.attacks[2]),3,"2014: ranged attack, no rage");
    c.edition="2024";eq(attackDmgExtra(c,c.attacks[2]),5,"2024: any Strength attack");});
  t("Rage damage follows the Barbarian level, not the total level",()=>{
    const c=brute(10,10,8,x=>x.classes.push({name:"Fighter",subclass:"",level:8}));c.activeBuffs=["Rage"];
    eq(attackDmgExtra(c,c.attacks[0]),2,"Barbarian 8 / Fighter 8 → +2");
    c.classes[0].level=9;eq(attackDmgExtra(c,c.attacks[0]),3,"Barbarian 9 → +3");
    c.classes[0].level=16;eq(attackDmgExtra(c,c.attacks[0]),4);});
  t("class names work in formulas and are 0 when you lack the class",()=>{const c=brute(10,10,5);
    eq(evalFormula(c,"barbarian"),5);eq(evalFormula(c,"wizard"),0);eq(evalFormula(c,"barbarian+prof"),5+3);});
  t("attack breakdown names Rage under Damage only while raging",()=>{const c=brute(16,10);
    const off=attackBreakdown(c,c.attacks[0]);ok(!off.dmg.some(r=>/Rage/.test(r[0])),"not raging: no row");
    c.activeBuffs=["Rage"];const on=attackBreakdown(c,c.attacks[0]);
    ok(on.dmg.some(r=>/😡 Rage/.test(r[0])&&r[1]===2),"raging: a 😡 Rage +2 row");
    ok(!on.hit.some(r=>/Rage/.test(r[0])),"Rage never touches to hit");
    eq(on.dmgTotal,"1d12+5 slashing");
    ok(!attackBreakdown(c,c.attacks[1]).dmg.some(r=>/Rage/.test(r[0])),"Dex attack: no Rage row");});
  t("every buff type shows in the breakdown: flat bonuses, d20 dice and damage dice",()=>{const c=brute(16,10);
    c.customBuffs=[{name:"War blessing",ic:"🔆",fx:[{t:"atk.all",v:1},{t:"dmg.melee",v:2}],d20:null,dmgDice:""}];
    c.activeBuffs=["Bless","Enlarge","Bane","War blessing"];const b=attackBreakdown(c,c.attacks[0]);
    ok(b.hit.some(r=>/Bless/.test(r[0])&&r[1]==="+1d4"),"Bless die on to hit");
    ok(b.hit.some(r=>/Bane/.test(r[0])&&r[1]==="-1d4"),"Bane die on to hit");
    ok(b.hit.some(r=>/War blessing/.test(r[0])&&r[1]===1),"custom flat to hit");
    ok(b.dmg.some(r=>/Enlarge/.test(r[0])&&r[1]==="+1d4"),"Enlarge die on damage");
    ok(b.dmg.some(r=>/War blessing/.test(r[0])&&r[1]===2),"custom flat damage");
    eq(b.hitTotal,fmt(attackBonus(c,c.attacks[0]))+" +1d4 -1d4");});
  t("the attack line keeps the total and marks the buffs in it",()=>{const c=brute(16,10);
    eq(attackDmgLabel(c,c.attacks[0]),"1d12+3 slashing","no buffs: no marks");
    c.activeBuffs=["Rage"];ok(/^1d12\+5 slashing .*😡/.test(attackDmgLabel(c,c.attacks[0])),"raging: total and 😡");
    eq(attackDmgLabel(c,c.attacks[1]),"1d8 piercing","Dex rapier: unchanged, no 😡");
    c.activeBuffs=["Reduce"];ok(/^1d12\+3 slashing − 1d4/.test(attackDmgLabel(c,c.attacks[0])),"negative dice read cleanly");});
  t("Main Damage… goes through the commit: temp HP first, then undo",()=>{const c=mk(x=>{x.hp={max:20,current:20,temp:3};});
    const keep=window.prompt;try{window.prompt=()=>"5";hpPrompt(-1);eq(c.hp.temp,0);eq(c.hp.current,18);
      undoHp();eq(c.hp.current,20);eq(c.hp.temp,3);
      window.prompt=()=>"x";hpPrompt(-1);eq(c.hp.current,20,"junk ignored");}finally{window.prompt=keep;}});

  /* ---- allies: exact damage / healing ---- */
  t("ally Damage…/Heal… applies the typed amount with undo",()=>{
    const c=mk(x=>{x.companions=[{id:"w1",name:"Wolf",kind:"pet",ac:13,hpMax:11,hpCur:11,speed:40,attacks:[]}];});
    const keep=window.prompt;
    try{window.prompt=()=>"4";compHpPrompt("w1",-1);eq(c.companions[0].hpCur,7);
      window.prompt=()=>"99";compHpPrompt("w1",1);eq(c.companions[0].hpCur,11,"healing caps at max");
      undoHp();eq(c.companions[0].hpCur,7,"undo restores");
      window.prompt=()=>"abc";compHpPrompt("w1",-1);eq(c.companions[0].hpCur,7,"junk input ignored");
      window.prompt=()=>"-5";compHpPrompt("w1",-1);eq(c.companions[0].hpCur,2,"sign comes from the button");
    }finally{window.prompt=keep;}});
  t("ally Damage… lands pending ± taps separately",()=>{
    const c=mk(x=>{x.companions=[{id:"w1",name:"Wolf",kind:"pet",ac:13,hpMax:11,hpCur:11,speed:40,attacks:[]}];});
    const keep=window.prompt;
    try{tallyHp("w1",-1);window.prompt=()=>"3";compHpPrompt("w1",-1);eq(c.companions[0].hpCur,7);
      undoHp();eq(c.companions[0].hpCur,10,"undo only reverts the typed amount");}finally{window.prompt=keep;}});

  /* ---- v30: ability attacks linked to features, Healing section ---- */
  const HB_TXT="When you take the Attack action on your turn, you can replace one of the attacks with a blast of Holy energy in a 15-foot Cone. Each creature of your choice in the Cone regains 1d10 Hit Points. Each other creature in the Cone makes a Dexterity saving throw (DC 8 plus your Constitution modifier and your Proficiency Bonus), taking 1d10 Radiant damage on a failed save or half as much damage on a successful one. Both the damage and the healing increase by 1d10 when you reach character levels 5 (2d10), 11 (3d10), and 17 (4d10). You can use this ability a number of times equal to your Proficiency Bonus, and you regain all expended uses when you finish a Long Rest.";
  const hb=(lv,more)=>mk(x=>{x.classes=[{name:"Fighter",subclass:"",level:lv||1}];x.abilities.con=14;x.abilities.cha=16;
    x.features.push({id:"hbf",name:"Holy Breath",uses:"prof",recharge:"long",desc:HB_TXT,source:"race"});
    x.attacks.push({name:"Holy Breath",kind:"ability",featId:"hbf",ability:"con",proficient:true,addAbility:false,save:"dex",onSave:"half",tiers:[5,11,17],dmgParts:[{d:"1d10",t:"radiant"}]},
      {name:"Claw",kind:"ability",ability:"str",proficient:true,addAbility:true,dmgParts:[{d:"1d6",t:"slashing"}]});
    x.heals.push({name:"Holy Breath",amt:"1d10",featId:"hbf",tiers:[5,11,17]});
    if(more)more(x);});
  t("Holy Breath is read from its text: Dex save, DC from Con, half on save, 1d10 radiant, 5/11/17, 15 ft cone",()=>{
    const c=mk(x=>{x.features.push({name:"Holy Breath",uses:"prof",recharge:"long",desc:HB_TXT});});const f=c.features[c.features.length-1];
    const a=guessFeatureAttack(c,f);eq(a.kind,"ability");eq(a.save,"dex");eq(a.onSave,"half");eq(a.ability,"con");eq(a.proficient,true);
    eq(JSON.stringify(a.dmgParts),'[{"d":"1d10","t":"radiant"}]');eq(JSON.stringify(a.tiers),"[5,11,17]");eq(a.notes,"15 ft cone");eq(a.featId,f.id);
    const h=guessFeatureHeal(c,f);eq(h.amt,"1d10");eq(JSON.stringify(h.tiers),"[5,11,17]");eq(h.featId,f.id);
    eq(JSON.stringify(guessTiers("Action: exhale destructive energy (2d6, +1d6 at levels 6/11/16; Dex or Con save DC 8 + Con mod + prof for half).")),"[6,11,16]","Breath Weapon");});
  t("ability DC = 8 + chosen ability + proficiency (only if ticked); dice grow at the character levels",()=>{
    let c=hb(1);const a=c.attacks[0];eq(attackSaveDC(c,a),12);eq(attackHitLabel(c,a),"DC 12 DEX");ok(/^1d10 radiant/.test(attackDmgLabel(c,a,true)));
    c=hb(5);eq(attackSaveDC(c,c.attacks[0]),13);ok(/^2d10 radiant/.test(attackDmgLabel(c,c.attacks[0],true)),"level 5");
    ok(attackBreakdown(c,c.attacks[0]).dmg.some(r=>/Character level 5/.test(r[0])),"named scaling line");
    c=hb(11);ok(/^3d10 radiant/.test(attackDmgLabel(c,c.attacks[0],true)),"level 11");
    c=hb(17);ok(/^4d10 radiant/.test(attackDmgLabel(c,c.attacks[0],true)),"level 17");
    c.attacks[0].proficient=false;eq(attackSaveDC(c,c.attacks[0]),10,"no proficiency when unticked");
    eq(addTierDice("2d6+con",1),"3d6+con");eq(addTierDice("1d10",0),"1d10");});
  t("abilities get Ability bonuses only — no weapon, spell or Radiant Soul bonuses",()=>{
    const c=hb(1,x=>{x.features.push({name:"Radiant Soul",effects:[{t:"dmg.spell",v:3,dt:["radiant"]}]},{name:"Weap",effects:[{t:"dmg.all",v:5},{t:"atk.all",v:5}]},
      {name:"Robe",effects:[{t:"spell.dc",v:2}]},{name:"Breath training",effects:[{t:"ability.dc",v:1},{t:"dmg.ability",v:2},{t:"ability.atk",v:1}]});});
    const a=c.attacks[0];eq(attackSaveDC(c,a),13,"only ability.dc");eq(attackDmgExtra(c,a),2,"only dmg.ability");
    ok(attackBreakdown(c,a).hit.some(r=>r[0]==="Breath training"&&r[1]===1),"DC line named");
    ok(attackBreakdown(c,a).dmg.some(r=>r[0]==="Breath training"&&r[1]===2),"damage line named");
    eq(attackBonus(c,c.attacks[1]),0+2+1,"attack-roll ability: STR 10 + prof + ability.atk, no atk.all");});
  t("Hex (any attack damage) only reaches abilities that hit with an attack roll",()=>{const c=hb(1,x=>{x.activeBuffs=["Hex"];});
    eq(attackDiceExtras(c,c.attacks[0]).length,0,"save ability: no");eq(attackDiceExtras(c,c.attacks[1]).length,1,"attack roll: yes");});
  t("Use on the feature spends one use and opens the attack; Main's roll buttons never spend",()=>{const c=hb(5);let shown="";
    const keep=openModal;openModal=h=>{shown=h;};
    try{const f=c.features.find(x=>x.id==="hbf");f.usesLeft=3;
      useFeature(c.features.indexOf(f));eq(f.usesLeft,2);ok(/1 use spent/.test(shown)&&/2\/3/.test(shown),"opened with uses left");
      ok(/💚/.test(shown),"its healing is in the same window");
      rollAttackDamage(0);rollAttackHit(0);rollHeal(0);eq(f.usesLeft,2,"rolls don't spend");
      shown="";explainAttack(0);ok(/✨ Use/.test(shown),"Use button from Main");
      f.usesLeft=0;useFeature(c.features.indexOf(f));eq(f.usesLeft,0,"no uses: nothing spent");}finally{openModal=keep;}});
  t("feature link is by id: migrate backfills ids, deleting the feature unlinks (attack and healing stay)",()=>{
    const m=migrate({...newCharacter(),features:[{name:"Old"}],attacks:[{name:"X",kind:"ability",featId:"zz",magic:2,ammoId:"a",spellRef:"s",cantripScale:"dice",tiers:"17, 5, junk, 5, 99",dmgParts:[{d:"1d6",t:"fire",up:"1d6"}]},
      {name:"Y",kind:"melee",save:"dex",featId:"zz",tiers:[5]}]});
    ok(typeof m.features[0].id==="string"&&m.features[0].id.length>0,"id backfilled");
    const a=m.attacks[0];eq(a.magic,undefined);eq(a.ammoId,undefined);eq(a.spellRef,undefined);eq(a.cantripScale,undefined);eq(a.dmgParts[0].up,undefined);
    eq(JSON.stringify(a.tiers),"[5,17]","tiers cleaned");eq(a.featId,"zz","dangling link kept, shown as a warning");
    eq(m.attacks[1].save,undefined,"weapons don't save");eq(m.attacks[1].featId,undefined);eq(m.attacks[1].tiers,undefined);
    const c=hb(1);const keepC=window.confirm;window.confirm=()=>false;
    try{c.features[c.features.length-1].name="Renamed";eq(featAttackIndex(c,c.features[c.features.length-1]),0,"rename keeps the link");
      deleteFeature(c.features.length-1);eq(c.attacks[0].featId,undefined);eq(c.heals[0].featId,undefined);eq(c.attacks.length,2);eq(c.heals.length,1);}
    finally{window.confirm=keepC;}});
  t("Healing: scales with the feature's levels, named Healing bonuses, temp HP doesn't stack",()=>{
    let c=hb(5);eq(healLabel(c,c.heals[0]),"2d10 HP");
    c=hb(1,x=>{x.features.push({name:"Disciple-ish",effects:[{t:"heal",v:2}]});});eq(healLabel(c,c.heals[0]),"1d10+2 HP");
    ok(healBreakdown(c,c.heals[0]).rows.some(r=>r[0]==="Disciple-ish"&&r[1]===2),"named line");
    for(let k=0;k<40;k++){const n=rollHeal(0);rng(n,3,12);}
    c.hp.temp=5;eq(applyTempHP(3),0,"lower: kept 5");eq(c.hp.temp,5);eq(applyTempHP(8),8);eq(c.hp.temp,8);});
  t("Healing linked to a spell: upcast dice, cast spends the slot and shows it; rename and removal follow",()=>{
    const c=mk(x=>{x.abilities.wis=16;x.spellcasting.ability="wis";x.spellcasting.slots[1].max=2;x.spellcasting.slots[3].max=1;
      x.spellcasting.spells.push({name:"Cure Wounds",level:1,desc:"A creature you touch regains a number of hit points equal to 1d8 + your spellcasting ability modifier.",higher:"When you cast this spell using a spell slot of 2nd level or higher, the healing increases by 1d8 for each slot level above 1st."});});
    const g=guessSpellHeal(c,c.spellcasting.spells[0]);eq(g.amt,"1d8+wis");eq(g.up,"1d8");
    c.heals.push({name:"Cure Wounds",amt:"1d8+wis",spellRef:"Cure Wounds",spellLevel:1,up:"1d8"});
    eq(healLabel(c,c.heals[0]),"1d8+3 HP");eq(healLabel(c,c.heals[0],3),"3d8+3 HP");eq(growDice("1d4+wis","1d4",2),"3d4+wis");
    let shown="";const keep=openModal;openModal=h=>{shown=h;};
    try{castSpellAttack(0);ok(/Level 3 slot/.test(shown)&&/3d8\+3/.test(shown),"slot list shows the healing");
      castAttackAt(0,3,false);eq(c.spellcasting.slots[3].used,1);ok(/cast with a level 3 slot/.test(shown));}finally{openModal=keep;}
    removeSpell(0);eq(c.heals[0].spellRef,undefined);eq(c.heals[0].spellLevel,1,"level kept for upcasting");
    const h={name:"Both",amt:"1d4",featId:"f",spellRef:"s",up:"1d4",tiers:"5"};sanitizeHeal(h);eq(h.spellRef,undefined);eq(h.up,undefined);eq(JSON.stringify(h.tiers),"[5]");});

  /* ---- v31: class spell lists without subclass spells, oath tag, non-SRD oath spell placeholders ---- */
  t("2014 class lists: oath/domain/patron spells from Open5e's dnd_class don't leak into the base list",()=>{
    const o5=(name,cls)=>({name,level:3,classes:cls});
    eq(spellBaseClasses(o5("Counterspell",["Paladin","Sorcerer","Warlock","Wizard"]),"2014").join(),"Sorcerer,Warlock,Wizard");
    ok(!spellBaseClasses(o5("Haste",["Druid","Paladin","Sorcerer","Wizard"]),"2014").includes("Paladin"),"Haste");
    ok(!spellBaseClasses(o5("Hold Person",["Paladin","Cleric"]),"2014").includes("Paladin"),"Hold Person");
    ok(spellBaseClasses(o5("Divination",["Druid"]),"2014").includes("Cleric"),"Divination is a cleric spell");
    ok(spellBaseClasses(o5("Faerie Fire",[]),"2014").includes("Bard"),"Faerie Fire is a bard spell");
    eq(SRD_CLASS_SPELLS_2014.Paladin.split("|").length,31);
    eq(JSON.stringify(Object.fromEntries(Object.entries(SRD_CLASS_SPELLS_2014).map(([k,v])=>[k,v.split("|").length]))),
      '{"Bard":112,"Cleric":105,"Druid":105,"Paladin":31,"Ranger":37,"Sorcerer":120,"Warlock":64,"Wizard":204}',"SRD 5.1 list sizes");
    eq(spellBaseClasses(o5("Homebrew Bolt",["Wizard"]),"2014").join(),"Wizard","unknown 2014 spell keeps its own list");
    eq(spellBaseClasses(o5("Counterspell",["Sorcerer","Warlock","Wizard"]),"2024").join(),"Sorcerer,Warlock,Wizard","2024 uses its own list");});
  t("class filter: exact match, own oath spells tagged, level-up picker offers only real picks",()=>{
    const c=mk(x=>{x.edition="2014";x.classes=[{name:"Paladin",subclass:"Oath of the Ancients",level:12}];});
    const why=classSpellFilter(c,"Paladin");
    eq(why({name:"Bless",classes:[]}),"base");eq(why({name:"Moonbeam",classes:["Paladin","Druid"]}),"subclass","own oath spell");
    eq(why({name:"Counterspell",classes:["Paladin"]}),"","Redemption spell is gone");eq(why({name:"Hold Person",classes:["Paladin"]}),"","Vengeance spell is gone");
    ok(/oath spell/.test(spellReasonTag("subclass","Paladin")),"oath tag");
    eq(classSpellFilter(mk(x=>{x.edition="2014";x.classes=[{name:"Paladin",subclass:"",level:12}];}),"Paladin")({name:"Moonbeam"}),"","no oath, no tag");
    eq(classSpellFilter(c,"Cleric")({name:"Moonbeam"}),"","oath spells only under the oath's own class");});
  t("non-SRD oath spells become always-prepared placeholders at the right level, once",()=>{
    const keep=SRD.spells2014;
    SRD.spells2014=[{name:"Speak with Animals",level:1,school:"divination",time:"1 action",range:"Self",components:"V, S",duration:"10 minutes",conc:false,ritual:true,desc:"talk",higher:"",classes:["Paladin"]}];
    try{const c=mk(x=>{x.edition="2014";x.classes=[{name:"Paladin",subclass:"Oath of the Ancients",level:3}];});
      addSubclassSpells(c);const es=c.spellcasting.spells.find(x=>x.name==="Ensnaring Strike");
      ok(es,"placeholder added");eq(es.level,1);eq(es.always,true);eq(es.ph,true);eq(es.desc,SPELL_PH);
      ok(c.spellcasting.spells.some(x=>x.name==="Speak with Animals"&&x.source==="srd"),"SRD one from the library");
      const n=c.spellcasting.spells.length;addSubclassSpells(c);eq(c.spellcasting.spells.length,n,"no duplicates");
    }finally{SRD.spells2014=keep;}});

  /* ---- v32: library marks spells already on the sheet ---- */
  t("spell library: spells on the sheet show their state instead of Add; hide toggle; Add flips the badge",()=>{
    const keep=SRD.spells2014;const sp=(name,level)=>({name,level,school:"x",time:"",range:"",components:"",duration:"",conc:false,ritual:false,desc:"",higher:"",classes:["Wizard"]});
    SRD.spells2014=[sp("Light",0),sp("Shield",1),sp("Sleep",1),sp("Fly",3),sp("Haste",3),sp("Web",2)];
    const keepOff=officialSpells;officialSpells=()=>[]; /* only the six library spells here (placeholders have their own test) */
    try{const c=mk(x=>{x.edition="2014";x.classes=[{name:"Wizard",subclass:"",level:5}];x.spellcasting.spells.push(
        {name:"light",level:0},{name:"Shield",level:1,prepared:true},{name:"Sleep",level:1,prepared:false},{name:"Fly",level:3,always:true},{name:"Haste",level:3,prepared:true,fromItem:"Wand"});});
      eq(["Light","Shield","Sleep","Fly","Haste","Web"].map(n=>spellOwnState(c,{name:n})).join(),"known,prepared,known,always,item,","states (case-insensitive)");
      openModal=real.openModal;openSpellBrowser();const html=$("#spResults").innerHTML;
      ok(/✓ Prepared/.test(html)&&/✓ Always/.test(html)&&/✓ Known/.test(html),"badges shown");
      eq((html.match(/addSrdSpell\(/g)||[]).length,1,"only Web keeps its Add button");
      browserFilter.hide=true;renderSpellResults();ok(!/Shield/.test($("#spResults").innerHTML)&&/Web/.test($("#spResults").innerHTML),"hide toggle");
      browserFilter.hide=false;addSrdSpell("Web");eq(spellOwnState(c,{name:"Web"}),"known","added unprepared");
      ok(!/addSrdSpell\(/.test($("#spResults").innerHTML),"list re-rendered with the new badge");
      const n=c.spellcasting.spells.length;addSrdSpell("Web");eq(c.spellcasting.spells.length,n,"no duplicate");
    }finally{real.closeModal();openModal=()=>{};SRD.spells2014=keep;officialSpells=keepOff;}});

  /* ---- v33: spell lists for every subclass, choice-based lists, 📖 reference links ---- */
  t("subclass spell data: every list belongs to a catalog subclass and every spell is SRD or has a known level",()=>{
    const bad=[];
    for(const [key,e] of Object.entries(SUBCLASS_SPELL_DATA)){
      const m=key.match(/^(2014|2024):(\w+)\|(.+)$/);
      if(!m||!((SUBCLASS_CATALOG[m[1]]||{})[m[2]]||[]).some(n=>normSub(n)===m[3]))bad.push("orphan "+key);
      const lists=e.ch?Object.values(e.opts):[e];
      for(const l of lists)for(const part of [l.a,l.x])for(const names of Object.values(part||{}))for(const n of names)
        if(!srdClassIndex14().has(n.toLowerCase())&&NON_SRD_SPELL_LEVEL[n.toLowerCase()]===undefined)bad.push(key+": "+n);}
    eq(bad.join("; "),"");
    ok(Object.keys(SUBCLASS_SPELL_DATA).length>=80,"lists for all spell-granting subclasses");
    eq(JSON.stringify(subclassSpellTable("2014","Paladin","Oath of the Ancients")[3]),'["Ensnaring Strike","Speak with Animals"]');
    eq(subclassSpellTable("2014","Cleric","Light Domain")[1].join(),"Burning Hands,Faerie Fire,Light","domain spells + bonus cantrip");});
  t("choice-based lists: nothing until chosen, then the chosen list; picker only offers valid options",()=>{
    const keep=SRD.spells2014;SRD.spells2014=[];
    try{const c=mk(x=>{x.edition="2014";x.classes=[{name:"Druid",subclass:"Circle of the Land",level:3}];});
      eq(subclassSpellTable("2014","Druid","Circle of the Land"),null,"no choice → nothing");
      ok(/choose your Land/.test(subChoiceWarning(c)),"reminder on the Spells tab");
      c.classes[0].subChoice="Arctic";eq(subChoiceWarning(c),"");
      addSubclassSpells(c);eq(c.spellcasting.spells.map(s=>s.name).sort().join(),"Hold Person,Spike Growth");
      ok(c.spellcasting.spells.every(s=>s.always&&s.fromSubclass==="Druid"),"tagged always + source");
      ok(/selected>Arctic/.test(subChoiceHtml("2014","Druid","Circle of the Land","Arctic")),"select shows the pick");
      eq(subChoiceHtml("2014","Paladin","Oath of the Ancients",""),"","no picker when there is no choice");
      c.classes[0].subChoice="Coast";eq(staleSubclassSpells(c).map(s=>s.name).sort().join(),"Hold Person,Spike Growth","old Land's spells are stale");
      const d=mk(x=>{x.edition="2014";x.classes=[{name:"Sorcerer",subclass:"Divine Soul",level:1,subChoice:"Good"}];});
      eq(subclassSpellTable("2014","Sorcerer","Divine Soul","Good")[1].join(),"Cure Wounds");
      ok(expandedSpellNames(d,"Sorcerer").has("spiritual weapon"),"Divine Soul may choose cleric spells");
      eq(classSpellFilter(d,"Sorcerer")({name:"Spiritual Weapon"}),"expanded");
    }finally{SRD.spells2014=keep;}});
  t("a subclass spell you picked by hand becomes always prepared, and goes back if the subclass changes",()=>{
    const keep=SRD.spells2014;SRD.spells2014=[];
    try{const c=mk(x=>{x.edition="2014";x.classes=[{name:"Paladin",subclass:"Oath of the Ancients",level:5}];
        x.spellcasting.spells.push({name:"Misty Step",level:2,prepared:false});});
      addSubclassSpells(c);const ms=c.spellcasting.spells.find(s=>s.name==="Misty Step");
      eq(ms.always,true);eq(ms.wasPicked,true);eq(c.spellcasting.spells.filter(s=>s.name==="Misty Step").length,1,"no duplicate");
      c.classes[0].subclass="Oath of Glory";const keepC=window.confirm;window.confirm=()=>false;
      try{syncClassFeaturesUI(c,true);}finally{window.confirm=keepC;}
      eq(ms.always,false,"back to a normal pick");eq(ms.fromSubclass,undefined);
      ok(c.spellcasting.spells.some(s=>s.name==="Ensnaring Strike"),"declined removal keeps the app-added ones");
    }finally{SRD.spells2014=keep;}});
  t("📖 links: non-SRD spells and subclass features only, 5etools by default, D&D Beyond as a setting",()=>{
    const keep=SRD.spells2014,keep24=SRD.spells2024,keepSite=db.refSite;
    SRD.spells2014=[{name:"Speak with Animals",level:1,classes:["Bard"]}];
    try{const c=mk(x=>{x.edition="2014";x.classes=[{name:"Paladin",subclass:"Oath of the Ancients",level:3}];});
      db.refSite="5etools";
      eq(spellRefUrl(c,{name:"Ensnaring Strike"}),"https://5e.tools/spells.html#ensnaring%20strike_phb");
      eq(spellRefUrl(c,{name:"Speak with Animals"}),null,"SRD spell: no link");
      eq(spellRefUrl(c,{name:"Homebrew Zap"}),null,"homebrew: no link");
      c.edition="2024";SRD.spells2024=[];eq(spellRefUrl(c,{name:"Ensnaring Strike"}),"https://5e.tools/spells.html#ensnaring%20strike_xphb","2024 → XPHB");c.edition="2014";
      eq(featureRefUrl(c,{name:"Channel Divinity: Nature's Wrath",cls:"Paladin",ph:true}),"https://5e.tools/classes.html#paladin_phb,state:sub_ancients_phb=b1");
      eq(featureRefUrl(c,{name:"Divine Smite",cls:"Paladin"}),null,"base class feature: no link");
      c.classes[0].subclass="Oath of Devotion";eq(featureRefUrl(c,{name:"Sacred Weapon",cls:"Paladin",ph:true}),null,"SRD subclass: no link");
      c.classes[0].subclass="Oath of the Ancients";db.refSite="ddb";
      ok(/dndbeyond\.com\/spells\?filter-search=Ensnaring%20Strike/.test(spellRefUrl(c,{name:"Ensnaring Strike"})),"D&D Beyond spell");
      eq(featureRefUrl(c,{name:"Channel Divinity: Nature's Wrath",cls:"Paladin",ph:true}),"https://www.dndbeyond.com/classes/paladin");
      ok(/class="reflink"/.test(refLinkHtml("https://x.test")),"small link");eq(refLinkHtml(null),"");
    }finally{SRD.spells2014=keep;SRD.spells2024=keep24;db.refSite=keepSite;}});

  /* ---- storage safety, safe formulas, import checks, backups (v35) ---- */
  t("formulas: arithmetic, names, min/max, comparisons and ternaries still work",()=>{const c=mk(x=>{x.classes[0].level=8;x.abilities.cha=18;});
    eq(evalFormula(c,"1+2*3"),7);eq(evalFormula(c,"level/3"),2,"floored");eq(evalFormula(c,"min(3,level)"),3);eq(evalFormula(c,"max(1,cha,2)"),4);
    eq(evalFormula(c,"10%3"),1);eq(evalFormula(c,"-2+level"),6);eq(evalFormula(c,"(level>=5)+1"),2,"a comparison counts as 1");
    eq(evalFormula(c,"level>=5&&cha>=4?2:1"),2);eq(evalFormula(c,"fighter"),8,"class level by name");eq(evalFormula(c,"wizard"),0);
    eq(evalFormula(c," 2 * ( prof + 1 ) "),8,"spaces");eq(evalFormula(c,"PROF"),3,"any case");});
  t("formulas: anything else is 0 and never runs (letter-free JavaScript included)",()=>{const c=mk();
    window.__fxRan=0;
    ["[]+[]","(![]+[])[+[]]","[][(![]+[])[+[]]]()","1/0","(1","1+","level level","x=1","window.__fxRan=1","`1`","1;2","constructor","__proto__"]
      .forEach(f=>eq(evalFormula(c,f),0,f));
    eq(window.__fxRan,0,"nothing executed");delete window.__fxRan;
    ok(Number.isNaN(calcFormula("1+",{})),"parser says NaN");ok(Number.isNaN(calcFormula("toString",{})),"no inherited names");});
  t("import checks: colour, mastery, hit die and buff icon can't carry markup",()=>{
    const c=migrate({name:"Evil",abilities:{},color:'red" onmouseover="x',hitDice:{die:"banana",total:2},
      attacks:[{name:"Sword",kind:"melee",mastery:"<img src=x onerror=alert(1)>"},{name:"Axe",kind:"melee",mastery:"Topple"}],
      customBuffs:[{name:"B",ic:"<img src=x>",fx:[]},{name:"C",ic:"🔥",fx:[]}],
      inventory:{items:[{name:"Longsword",cat:"Weapon",weapon:{dmg:"1d8",mastery:"<b>"}}]}});
    eq(c.color,AVATAR_COLORS[0]);eq(hitDicePools(c)[0].die,"d10","dice come from the class");eq(c.attacks[0].mastery,undefined);eq(c.attacks[1].mastery,"Topple");
    eq(c.customBuffs[0].ic,"🔆");eq(c.customBuffs[1].ic,"🔥");eq(c.inventory.items[0].weapon.mastery,undefined);
    eq(migrate({name:"Ok",abilities:{},color:"#5dc98a"}).color,"#5dc98a","a real colour stays");});
  t("homebrew from storage or backups is reshaped: feats can't inject, broken entries go",()=>{
    const d=normalizeDb({characters:[],customFeats:[{name:"X",ed:"');alert(1);('",uses:"[]+[]",fx:[{t:"ac",v:1}]},{nope:1}],
      customRaces:[{name:"Elfish",size:"Gigantic",speed:"fast",asi:{dex:2,str:9},traits:[{name:"Keen",desc:"x"}]},{name:""}],
      customSubs:[{name:"Pack",class:"Fighter",features:[{name:"A",levels:[3,99]}]},{name:"Bad",class:"Fighter",features:[]}]});
    eq(d.customFeats.length,1);eq(d.customFeats[0].ed,"any");eq(d.customRaces.length,1);eq(d.customRaces[0].size,"Medium");
    eq(d.customRaces[0].speed,30);eq(JSON.stringify(d.customRaces[0].asi),'{"dex":2}');
    eq(d.customSubs.length,1);eq(JSON.stringify(d.customSubs[0].features[0].levels),"[3]");});
  t("storage: damaged data is never overwritten; the last good copy brings it back",()=>{
    const keep={store,_lastRaw,_storeLocked,_lockWarned,showList};const mem={};
    store={get:k=>k in mem?mem[k]:null,set:(k,v)=>{mem[k]=String(v);},del:k=>{delete mem[k];},keys:()=>Object.keys(mem)};
    showList=()=>{};
    try{
      _lastRaw=undefined;_storeLocked=null;
      mem[STORE_KEY]=JSON.stringify({characters:[{name:"Kept",abilities:{}}],currentId:null});
      load();eq(db.characters[0].name,"Kept");eq(mem[PREV_KEY],mem[STORE_KEY],"last good copy taken at start-up");
      mem[STORE_KEY]='{"characters":[{"name":"Precious"'; /* truncated */
      _lastRaw=undefined;load();eq(_storeLocked,"unreadable");eq(db.characters.length,0);
      real.save();eq(mem[STORE_KEY],'{"characters":[{"name":"Precious"',"save refused to overwrite it");
      recoverFrom("prev");real.save();eq(_storeLocked,null);eq(db.characters[0].name,"Kept");
      eq(mem[DAMAGED_KEY],'{"characters":[{"name":"Precious"',"damaged text kept aside");
      eq(JSON.parse(mem[STORE_KEY]).characters[0].name,"Kept","saved again");
    }finally{store=keep.store;_lastRaw=keep._lastRaw;_storeLocked=keep._storeLocked;_lockWarned=keep._lockWarned;showList=keep.showList;}});
  t("storage: a save from another window is adopted, not overwritten",()=>{
    const keep={store,_lastRaw,_storeLocked,showList};const mem={};
    store={get:k=>k in mem?mem[k]:null,set:(k,v)=>{mem[k]=String(v);},del:k=>{delete mem[k];},keys:()=>Object.keys(mem)};
    showList=()=>{};
    try{
      _storeLocked=null;mem[STORE_KEY]=JSON.stringify({characters:[{name:"A",abilities:{}}],currentId:null});_lastRaw=undefined;load();
      mem[STORE_KEY]=JSON.stringify({characters:[{name:"A",abilities:{}},{name:"B from the other tab",abilities:{}}],currentId:null});
      db.characters[0].name="A edited here";real.save();
      eq(JSON.parse(mem[STORE_KEY]).characters.length,2,"the other window's character survives");
      eq(db.characters.length,2,"and this window now shows it");
      db.characters[0].name="A again";real.save();eq(JSON.parse(mem[STORE_KEY]).characters[0].name,"A again","normal saves continue");
    }finally{store=keep.store;_lastRaw=keep._lastRaw;_storeLocked=keep._storeLocked;showList=keep.showList;}});
  t("storage: a character that can't be read is set aside, never dropped",()=>{
    const d=normalizeDb({characters:[{name:"Fine",abilities:{}},"not a character",null]});
    eq(d.characters.length,1);eq(d.broken.length,2);});
  t("backup restore: add keeps what's here, replace swaps everything",()=>{const keep=showList;showList=()=>{};
    try{const c=mk(x=>{x.name="Mine";});db.customFeats=[{name:"Lucky-ish",ed:"any",custom:true,uses:0,recharge:"long",fx:[],desc:""}];
      const bk={grimoireBackup:1,data:{characters:[JSON.parse(JSON.stringify(c)),{name:"Theirs",abilities:{}}],customFeats:[{name:"Lucky-ish"},{name:"New feat"}]}};
      ok(isBackup(bk));ok(!isBackup({name:"x",abilities:{}}),"a character file isn't a backup");
      restoreBackupModal(bk);applyRestore(false);
      eq(db.characters.length,3);ok(db.characters.some(x=>x.name==="Mine (restored)"),"same id comes back as a copy");
      eq(new Set(db.characters.map(x=>x.id)).size,3,"ids stay unique");eq(db.customFeats.length,2,"same-name homebrew skipped");
      restoreBackupModal(bk);applyRestore(true);eq(db.characters.length,2);eq(db.customFeats.length,2);
    }finally{showList=keep;}});

  /* ---- levels, hit points, hit dice (v36) ---- */
  t("hit dice: one pool per die size, totals from class levels",()=>{const c=mk(x=>{x.classes=[{name:"Fighter",subclass:"",level:5},{name:"Wizard",subclass:"",level:3}];});
    eq(JSON.stringify(hitDicePools(c)),'[{"die":"d10","total":5,"used":0},{"die":"d6","total":3,"used":0}]');
    spendHitDie("d6");eq(hitDicePools(c)[1].used,1);eq(hitDiceLeft(c),7);
    c.classes[1].level=1;c.hitDice.used.d6=3;eq(hitDicePools(c)[1].used,1,"spent dice never exceed the pool");});
  t("hit dice: old single-die saves migrate (old die first, then the largest)",()=>{
    const c=migrate({name:"Old",abilities:{},classes:[{name:"Fighter",level:5},{name:"Wizard",level:5}],hitDice:{die:"d6",total:10,used:7}});
    eq(c.hitDice.used.d6,5);eq(c.hitDice.used.d10,2);});
  t("long rest: 2014 regains half the hit dice (largest first), 2024 all of them",()=>{
    let c=mk(x=>{x.classes=[{name:"Fighter",subclass:"",level:3},{name:"Wizard",subclass:"",level:3}];x.hitDice={used:{d10:3,d6:3}};});
    longRest();eq(c.hitDice.used.d10,undefined,"3 back: all d10 first");eq(c.hitDice.used.d6,3);
    c=mk(x=>{x.edition="2024";x.classes=[{name:"Fighter",subclass:"",level:3},{name:"Wizard",subclass:"",level:3}];x.hitDice={used:{d10:3,d6:3}};});
    longRest();eq(hitDiceLeft(c),6,"2024: every die back");});
  t("automatic HP: full die at level 1, average or roll later, CON on every level",()=>{
    const c=mk(x=>{x.classes=[{name:"Fighter",subclass:"",level:1}];x.abilities.con=14;x.hp={mode:"auto",rolls:[],current:1,temp:0,max:1};});
    queueHpGains(c);eq(maxHP(c),12,"10 + 2");
    c.dontAsk.hpLevelUp="avg";c.classes[0].level=3;queueHpGains(c);eq(maxHP(c),12+8+8,"6+2 per level");
    c.abilities.con=16;eq(maxHP(c),10+6+6+9,"CON change counts for every level");
    c.abilities.con=1;eq(maxHP(c),5+1+1,"at least 1 HP per level (CON −5)");c.abilities.con=14;
    c.classes[0].level=2;hpGainsNeeded(c);eq(c.hp.rolls.length,2,"a removed level drops its roll");});
  t("automatic HP: new levels without 'don't ask' are queued, nothing guessed",()=>{
    const c=mk(x=>{x.classes=[{name:"Wizard",subclass:"",level:1}];x.hp={mode:"auto",rolls:[{cls:"Wizard",d:"d6",v:6}],current:6,temp:0,max:1};});
    c.classes.push({name:"Cleric",subclass:"",level:2});queueHpGains(c);
    eq(c.hp.rolls.length,1,"waits for the player");eq(JSON.stringify(hpGainsNeeded(c).map(g=>g.cls+g.lv+g.d)),'["Cleric1d8","Cleric2d8"]');
    while(_mq.length)_mq.shift();});
  t("automatic HP: switching from typed HP keeps today's maximum",()=>{
    const c=mk(x=>{x.classes=[{name:"Paladin",subclass:"",level:4}];x.abilities.con=12;x.hp={max:37,current:37,temp:0};});
    hpSetMode("auto");eq(c.hp.mode,"auto");eq(maxHP(c),37);eq(c.hp.adj,37-(10+1+3*(6+1)));
    hpSetMode("manual");eq(c.hp.max,37);eq(c.hp.rolls,undefined);});
  t("level editor refuses duplicate classes and totals above 20 unless house rules",()=>{
    ok(identityProblem([{name:"Wizard",level:3},{name:"Wizard",level:2}],false));
    ok(identityProblem([{name:"Fighter",level:20},{name:"Wizard",level:1}],false));
    eq(identityProblem([{name:"Fighter",level:20},{name:"Wizard",level:1}],true),"");
    eq(identityProblem([{name:"Fighter",level:15},{name:"Wizard",level:5}],false),"");});

  /* ---- rules math (v37) ---- */
  t("uses count the feature's class level, not the character level",()=>{
    const c=mk(x=>{x.classes=[{name:"Barbarian",subclass:"",level:3},{name:"Fighter",subclass:"",level:14}];});
    eq(maxUses(c,{uses:KNOWN_USES["Rage"].uses}),3,"Rage");eq(maxUses(c,{uses:KNOWN_USES["Action Surge"].uses}),1,"Action Surge at fighter 14");
    eq(maxUses(c,{uses:"level>=6?4:3",cls:"Barbarian"}),3,"a class feature's own formula: level = class level");
    eq(maxUses(c,{uses:"level"}),17,"no class: character level");
    const p=mk(x=>{x.classes=[{name:"Paladin",subclass:"",level:3},{name:"Fighter",subclass:"",level:10}];});
    eq(maxUses(p,{uses:KNOWN_USES["Lay on Hands"].uses}),15,"Lay on Hands = paladin level × 5");
    p.edition="2024";eq(maxUses(p,{uses:CLASS_USES["Paladin|Channel Divinity"]["2024"].uses,cls:"Paladin"}),2);});
  t("effects on a class feature use that class's level too (Draconic Resilience style)",()=>{
    const c=mk(x=>{x.classes=[{name:"Sorcerer",subclass:"",level:2},{name:"Fighter",subclass:"",level:6}];x.hp={max:40,current:40,temp:0};
      x.features.push({name:"Draconic Resilience",cls:"Sorcerer",effects:[{t:"hpmax",v:"level"}]});});
    eq(maxHP(c),42);});
  t("spell slots: 2014 half casters start at level 2, 2024 at level 1",()=>{
    const sl=(ed,classes)=>{const c=mk(x=>{x.edition=ed;x.classes=classes;});autoSlotsFromClasses(c);return [1,2,3,4].map(l=>c.spellcasting.slots[l].max).join(",");};
    eq(sl("2014",[{name:"Paladin",subclass:"",level:1}]),"0,0,0,0");eq(sl("2024",[{name:"Paladin",subclass:"",level:1}]),"2,0,0,0");
    eq(sl("2014",[{name:"Ranger",subclass:"",level:2}]),"2,0,0,0");eq(sl("2014",[{name:"Paladin",subclass:"",level:5}]),"4,2,0,0");
    eq(sl("2024",[{name:"Paladin",subclass:"",level:5},{name:"Sorcerer",subclass:"",level:1}]),"4,3,0,0","2024 multiclass rounds half casters up");
    eq(sl("2014",[{name:"Paladin",subclass:"",level:5},{name:"Sorcerer",subclass:"",level:1}]),"4,2,0,0","2014 rounds down");
    eq(sl("2014",[{name:"Paladin",subclass:"",level:5},{name:"Fighter",subclass:"",level:3}]),"4,2,0,0","one casting class: its own table");});
  t("spell slots: Eldritch Knight and Arcane Trickster are third casters",()=>{
    const sl=classes=>{const c=mk(x=>{x.classes=classes;});autoSlotsFromClasses(c);return [[1,2,3,4].map(l=>c.spellcasting.slots[l].max).join(","),c.spellcasting.ability];};
    eq(sl([{name:"Fighter",subclass:"Eldritch Knight",level:2}])[0],"0,0,0,0");
    eq(JSON.stringify(sl([{name:"Fighter",subclass:"Eldritch Knight",level:3}])),'["2,0,0,0","int"]');
    eq(sl([{name:"Rogue",subclass:"Arcane Trickster",level:7}])[0],"4,2,0,0");
    eq(sl([{name:"Fighter",subclass:"Eldritch Knight",level:3},{name:"Wizard",subclass:"",level:2}])[0],"4,2,0,0","1 + 2 = caster level 3");});
  t("long rest ends buffs before restoring HP",()=>{
    const c=mk(x=>{x.hp={max:20,current:10,temp:0};x.customBuffs=[{name:"Aid-ish",fx:[{t:"hpmax",v:5}]}];x.activeBuffs=["Aid-ish"];});
    longRest();eq(c.hp.current,20);eq(maxHP(c),20);});
  t("ability scores: feats and races stop at 20, items and house rules can go higher",()=>{
    const c=mk(x=>{x.abilities.str=20;x.abilities.dex=19;x.abilities.con=12;
      x.features.push({name:"Heavily Armored",effects:[{t:"abl.str",v:1}]},{name:"Elf",effects:[{t:"abl.dex",v:2}]});});
    eq(abl(c,"str"),20);eq(abl(c,"dex"),20);
    c.houseRules=true;eq(abl(c,"str"),21,"house rules");delete c.houseRules;
    c.features.push({name:"Primal Champion",effects:[{t:"abl.str",v:4},{t:"ablmax.str",v:4}]});eq(abl(c,"str"),24,"Primal Champion raises the maximum");
    c.inventory.items.push({id:"am",name:"Amulet of Health",cat:"Wondrous",qty:1,equipped:true,effects:[{t:"ablset.con",v:19}]});
    eq(abl(c,"con"),19,"becomes 19");c.abilities.con=20;eq(abl(c,"con"),20,"never lowers a higher score");
    c.inventory.items.push({id:"bt",name:"Tome-ish",cat:"Wondrous",qty:1,equipped:true,effects:[{t:"abl.dex",v:2}]});eq(abl(c,"dex"),22,"items add past 20");
    eq(ablCap(c,"str"),24);eq(ablCap(c,"wis"),20);});
  t("magic items that set a score get the effect, and the old note stops growing",()=>{
    const it=enrichItem({name:"Amulet of Health",desc:"x"});eq(JSON.stringify(it.effects),'[{"t":"ablset.con","v":19}]');enrichItem(it);eq(it.desc,"x");
    eq(enrichItem({name:"Belt of Fire Giant Strength"}).effects[0].v,25);
    const c=migrate({name:"Old",abilities:{},inventory:{items:[{name:"Amulet of Health",desc:"Nice.\n(Sets CON to 19 — adjust manually if needed.)\n(Sets CON to 19 — adjust manually if needed.)"}]}});
    eq(c.inventory.items[0].desc,"Nice.");});
  t("initiative is a Dexterity check: Jack of All Trades and Dex-check bonuses count",()=>{
    const c=mk(x=>{x.classes=[{name:"Bard",subclass:"",level:5}];x.jack=true;});eq(initMod(c),1);
    c.features.push({name:"Lucky charm",effects:[{t:"check.dex",v:2}]});eq(initMod(c),3);});
  t("Monk Unarmored Defense needs no shield; Barbarian's allows one",()=>{
    const c=mk(x=>{x.classes=[{name:"Monk",subclass:"",level:2}];x.acMode="auto";x.abilities.dex=16;x.abilities.wis=16;
      x.features.push({name:"Unarmored Defense",cls:"Monk",desc:"Wisdom"});});
    eq(acVal(c),16);c.inventory.items.push({id:"sh",name:"Shield",cat:"Shield",qty:1,equipped:true,effects:[]});eq(acVal(c),15);
    const b=mk(x=>{x.classes=[{name:"Barbarian",subclass:"",level:2}];x.acMode="auto";x.abilities.dex=14;x.abilities.con=16;
      x.features.push({name:"Unarmored Defense",cls:"Barbarian",desc:"Constitution"});x.inventory.items.push({id:"sh",name:"Shield",cat:"Shield",qty:1,equipped:true,effects:[]});});
    eq(acVal(b),17);});
  t("a new concentration dismisses the old one's summons",()=>{
    const c=mk(x=>{x.companions=[{id:"s1",name:"Spirit",kind:"summon",conc:true,active:true,hpMax:5,hpCur:5,attacks:[]}];x.concentration="Spirit";});
    setConcentration("Bless");eq(c.companions[0].active,false);});
  t("Bane needs concentration; Haste doubles speed",()=>{
    const c=mk();ok(buffConc(c,BUFFS.find(b=>b.name==="Bane")));
    c.activeBuffs=["Haste"];eq(speedVal(c),60);c.exhaustion=0;});

  /* ---- damage types, sources, resistances, dying (v38) ---- */
  t("damage types match whatever the case or spacing",()=>{eq(normDmgType(" Fire "),"fire");eq(normDmgType("BLUDGEONING"),"bludgeoning");
    eq(normDmgType("thun der"),"thunder");eq(normDmgType("fyre"),"");eq(normDmgType(null),"");});
  t("resistance halves (down), immunity zeroes, vulnerability doubles, both apply in order",()=>{
    const c=mk(x=>{x.defenses.dmg={fire:"resist",cold:"immune",psychic:"vuln"};});
    eq(damageAfterDefenses(c,7,"Fire","").final,3);eq(damageAfterDefenses(c,7,"cold","").final,0);eq(damageAfterDefenses(c,7,"psychic","").final,14);
    eq(damageAfterDefenses(c,7,"acid","").final,7);eq(damageAfterDefenses(c,7,"","").final,7,"no type: nothing applied");
    eq(damageAfterDefenses(c,7,"","").all.length,3,"but every defense is listed");
    c.features.push({name:"Cursed",effects:[{t:"vuln.fire",v:1}]});eq(damageAfterDefenses(c,7,"fire","").final,6,"7 → 3 → 6");
    c.features.push({name:"Ring",effects:[{t:"resist.fire",v:1}]});eq(damageAfterDefenses(c,7,"fire","").final,6,"resistances don't stack");});
  t("defenses limited to a source wait until the source is known",()=>{
    const c=mk(x=>{x.features.push({name:"Stoneskin-ish",effects:[{t:"resist.slashing",v:1,from:"nonmagical"}]},
      {name:"Warding",effects:[{t:"resist.all",v:1,from:"spell"}]});});
    let r=damageAfterDefenses(c,10,"slashing","");eq(r.final,10);eq(r.maybe.length,2,"both listed as might apply");
    eq(damageAfterDefenses(c,10,"slashing","weapon").final,5,"nonmagical weapon");
    eq(damageAfterDefenses(c,10,"slashing","magicweapon").final,10,"magic weapon: no");
    eq(damageAfterDefenses(c,10,"fire","spell").final,5,"all damage from spells");eq(damageAfterDefenses(c,10,"fire","other").final,10);});
  t("Rage resists bludgeoning, piercing and slashing; typed defenses and text entries",()=>{
    const c=mk(x=>{x.activeBuffs=["Rage"];x.defenses.custom=[{t:"poison from spells",s:"immune",dt:"poison",from:"spell"},{t:"silvered weapons",s:"vuln"}];});
    eq(damageAfterDefenses(c,9,"piercing","").final,4);eq(damageAfterDefenses(c,9,"poison","spell").final,0);
    eq(damageAfterDefenses(c,9,"poison","").text.length,1,"free text shown as a reminder");
    const m=migrate({name:"x",abilities:{},defenses:{custom:[{t:"a",s:"resist",dt:"FIRE",from:"nope"},{t:"b",s:"weird"},{s:"resist"}]}});
    eq(JSON.stringify(m.defenses.custom),'[{"t":"a","s":"resist","dt":"fire"}]');});
  t("damage at 0 HP adds a death-save failure (two on a crit); massive damage kills",()=>{
    const c=mk(x=>{x.hp={max:20,current:0,temp:0};x.deathSaves={s:1,f:0};});
    ok(/failure/.test(applyDamage(5)));eq(c.deathSaves.f,1);
    _nextDmgCrit=true;applyDamage(3);eq(c.deathSaves.f,3,"critical hit: two");
    const d=mk(x=>{x.hp={max:20,current:5,temp:0};});ok(!/Massive/.test(applyDamage(24)),"5 to 0, 19 left: not massive");
    eq(d.deathSaves.f,0);
    const e=mk(x=>{x.hp={max:20,current:5,temp:0};});ok(/Massive/.test(applyDamage(25)),"20 left over");eq(e.deathSaves.f,3);
    const f=mk(x=>{x.hp={max:20,current:0,temp:0};});applyDamage(20);eq(f.deathSaves.f,3,"at 0 HP: damage ≥ max kills");});
  t("💥 Damage… applies defenses, goes through the commit, undo restores death saves",()=>{
    const keepO=openModal,keepC=closeModal;openModal=real.openModal;closeModal=real.closeModal;
    try{const c=mk(x=>{x.hp={max:20,current:20,temp:0};x.defenses.dmg={fire:"resist"};});
      damagePrompt();$("#dmgN").value="9";dmgPick("type","fire");ok(/Damage you take/.test($("#dmgOut").innerText));dmgApply();
      eq(c.hp.current,16,"9 fire halved to 4");
      c.hp.current=0;c.deathSaves={s:0,f:0};damagePrompt();$("#dmgN").value="2";$("#dmgCrit").checked=true;dmgApply();
      eq(c.deathSaves.f,2);undoHp();eq(c.deathSaves.f,0,"undo");
      damagePrompt();$("#dmgN").value="4";$("#dmgSkip").checked=true;dmgApply();eq(c.dontAsk.dmgDetails,true,"don't ask again remembered");
    }finally{openModal=keepO;closeModal=keepC;real.closeModal();}});

  /* ---- v39 small fixes ---- */
  t("item counts: missing qty is one, 0 is none (weight, + after empty)",()=>{
    eq(itemQty({}),1);eq(itemQty({qty:0}),0);eq(itemQty({qty:"3"}),3);eq(itemQty({qty:-2}),0);eq(itemQty({qty:"x"}),1);
    const c=mk(x=>{x.inventory.items.push({id:"q",name:"Quiver of arrows",cat:"Ammo",qty:0,weight:1,effects:[]},{id:"r",name:"Rope",weight:10,effects:[]});});
    eq(encumbrance(c).w,10,"empty quiver weighs nothing, rope without qty counts once");
    qtyDelta(0,1);eq(c.inventory.items[0].qty,1,"+ from 0 gives 1, not 2");});
  t("qty to 0: keeping the item leaves 0, removing it cleans its links",()=>{
    const c=mk(x=>{x.inventory.items.push({id:"am",name:"Arrows",cat:"Ammo",qty:1,effects:[]});
      x.attacks.push({name:"Longbow",ability:"dex",kind:"ranged",ammoId:"am",dmgParts:[{d:"1d8",t:"piercing"}]});});
    window.confirm=()=>false;try{qtyDelta(0,-1);}finally{window.confirm=()=>true;}
    eq(c.inventory.items.length,1);eq(c.inventory.items[0].qty,0,"kept at 0");
    qtyDelta(0,-1);eq(c.inventory.items.length,0,"removed");eq(c.attacks[0].ammoId,undefined,"ammo link cleared");eq(c.attacks.length,1,"the bow stays");});
  t("deleting an item removes or frees its attack and drops buff targets on it",()=>{
    const c=mk(x=>{x.inventory.items.push({id:"ax",name:"Axe",cat:"Weapon",qty:1,equipped:true,weapon:{parts:[{d:"1d8",t:"slashing"}],kind:"melee"},effects:[]},
        {id:"sw",name:"Sword",cat:"Weapon",qty:1,equipped:true,weapon:{parts:[{d:"1d8",t:"slashing"}],kind:"melee"},effects:[]});
      x.attacks.push({name:"Axe",ability:"str",kind:"melee",itemId:"ax",dmgParts:[{d:"1d8",t:"slashing"}]},
        {name:"Sword",ability:"str",kind:"melee",itemId:"Sword",dmgParts:[{d:"1d8",t:"slashing"}]});
      x.buffTargets={"Magic Weapon":{k:"item",id:"ax"},"Other":{k:"item",id:"zz"}};});
    const m1=deleteItemAt(c,0,true);ok(/1 attack removed/.test(m1),m1);ok(/lost its target/.test(m1),m1);
    eq(c.attacks.map(a=>a.name).join(),"Sword");eq(Object.keys(c.buffTargets).join(),"Other");
    deleteItemAt(c,0,false);eq(c.attacks.length,1,"kept as standalone");eq(c.attacks[0].itemId,undefined,"old name link cleared too");});
  t("a same-named twin keeps name links",()=>{
    const c=mk(x=>{x.inventory.items.push({id:"a1",name:"Arrows",cat:"Ammo",qty:5,effects:[]},{id:"a2",name:"Arrows",cat:"Ammo",qty:5,effects:[]});
      x.attacks.push({name:"Bow",ability:"dex",kind:"ranged",ammoId:"Arrows",dmgParts:[{d:"1d8",t:"piercing"}]});});
    deleteItemAt(c,0,true);eq(c.attacks[0].ammoId,"Arrows");});
  t("item editor saves 0, blank means 1",()=>{
    const keepO=openModal,keepC=closeModal;openModal=real.openModal;closeModal=real.closeModal;
    try{const c=mk(x=>{x.inventory.items.push({id:"am",name:"Arrows",cat:"Ammo",qty:7,effects:[]});});
      editItem(0);$("#it_qty").value="0";saveItem(0);eq(c.inventory.items[0].qty,0);
      editItem(0);$("#it_qty").value="";saveItem(0);eq(c.inventory.items[0].qty,1);
    }finally{openModal=keepO;closeModal=keepC;real.closeModal();}});
  t("starting skills: the box you just ticked is the one undone",()=>{
    const keepO=openModal;openModal=real.openModal;
    try{const c=mk(x=>{x.classes=[{name:"Fighter",level:1}];});nwSkillPick(c);
      const b=$$("#nwSkills input");b[3].checked=true;nwSkillLimit(2,b[3]);b[0].checked=true;nwSkillLimit(2,b[0]);
      b[5].checked=true;nwSkillLimit(2,b[5]);
      eq(b.filter(x=>x.checked).map(x=>x.value).join(),[b[0].value,b[3].value].join(),"5 refused, 0 and 3 kept");
    }finally{openModal=keepO;real.closeModal();}});
  t("print with pop-ups blocked shows a message instead of crashing",()=>{
    const keep=window.open;window.open=()=>null;let msg="";const kt=toast;toast=m=>{msg=m;};
    try{mk();printSheet();ok(/blocked/.test(msg),msg);}finally{window.open=keep;toast=kt;}});
  t("concentration DC: 10 or half, capped at 30 in 2024 only",()=>{
    eq(concDC({edition:"2014"},9),10);eq(concDC({edition:"2014"},44),22);
    eq(concDC({edition:"2014"},80),40);eq(concDC({edition:"2024"},80),30);});
  t("long rest forgets the targets of the buffs it ends",()=>{
    const c=mk(x=>{x.activeBuffs=["Magic Weapon"];x.buffTargets={"Magic Weapon":{k:"item",id:"ax"}};});
    longRest();eq(JSON.stringify(c.buffTargets),"{}");eq(c.activeBuffs.length,0);});

  /* ---- v40 stable ids ---- */
  t("old saves: spell links by name become links by id",()=>{
    const m=migrate({...newCharacter(),spellcasting:{spells:[{name:"Fire Bolt",level:0},{name:"Cure Wounds",level:1,id:"dup"},{name:"Shield",level:1,id:"dup"}]},
      attacks:[{name:"Fire Bolt",kind:"spell",spellRef:"Fire Bolt",dmgParts:[{d:"1d10",t:"fire"}]},{name:"Gone",kind:"spell",spellRef:"Lost Spell",dmgParts:[{d:"1d6",t:"fire"}]}],
      heals:[{name:"Cure",amt:"1d8",spellRef:"Cure Wounds"}]});
    const sp=m.spellcasting.spells;ok(sp.every(x=>x.id),"every spell has an id");ok(sp[1].id!==sp[2].id,"duplicate ids split");
    eq(m.attacks[0].spellRef,sp[0].id);eq(m.heals[0].spellRef,sp[1].id);eq(m.attacks[1].spellRef,"Lost Spell","orphans keep the name");});
  t("renaming a spell keeps its attack, healing, scopes and concentration",()=>{
    const keepO=openModal;openModal=real.openModal;
    try{const c=mk(x=>{x.spellcasting.spells.push({id:"s1",name:"Fire Bolt",level:0,source:"custom",desc:""});
        x.attacks.push({name:"FB",kind:"spell",spellRef:"s1",dmgParts:[{d:"1d10",t:"fire"}]});
        x.features.push({name:"Boost",effects:[{t:"dmg.spell",v:2,on:{k:"spell",name:"Fire Bolt"}}]});
        x.concentration="Fire Bolt";});
      editCustomSpell(0);$("#cs_name").value="Flame Bolt";saveCustomSpell(0);
      const s=c.spellcasting.spells[0];eq(s.id,"s1","id kept");eq(linkedSpell(c,c.attacks[0]),s);
      eq(c.features[0].effects[0].on.name,"Flame Bolt");eq(c.concentration,"Flame Bolt");
    }finally{openModal=keepO;real.closeModal();}});
  t("editing a granted spell keeps where it came from",()=>{
    const keepO=openModal;openModal=real.openModal;
    try{const c=mk(x=>{x.features.push({id:"f1",name:"Oath Spells",effects:[]});
        x.spellcasting.spells.push({id:"s1",name:"Ensnaring Strike",level:1,always:true,prepared:true,source:"custom",ph:true,desc:SPELL_PH,fromSubclass:"Ranger",fromFeature:"Oath Spells",fromFeat:"f1"});});
      editCustomSpell(0);saveCustomSpell(0);let s=c.spellcasting.spells[0];
      eq(s.fromSubclass,"Ranger");eq(s.fromFeat,"f1");eq(s.ph,true,"still a placeholder");
      editCustomSpell(0);$("#cs_desc").value="pasted text";saveCustomSpell(0);s=c.spellcasting.spells[0];
      eq(s.ph,undefined,"text pasted");eq(s.fromSubclass,"Ranger");
    }finally{openModal=keepO;real.closeModal();}});
  t("a renamed feature still takes its granted spells and summons with it",()=>{
    const keepO=openModal;openModal=real.openModal;
    try{const c=mk(x=>{x.features.push({name:"Find Familiar",effects:[],grants:{spells:["Odd Spell"],summons:[{name:"Owl",kind:"familiar",ac:11,hpMax:1,attacks:[]}]}});});
      grantSpells(0);summonFromFeature(0,0);
      editFeature(0);$("#ft_name").value="Owl Friend";saveFeature(0);
      eq(c.spellcasting.spells[0].fromFeature,"Owl Friend","label follows");eq(c.companions[0].src,"Owl Friend");
      deleteFeature(0);eq(c.spellcasting.spells.length,0);eq(c.companions.length,0);
    }finally{openModal=keepO;real.closeModal();}});
  t("old saves: granted-by names become feature ids, ambiguous names stay unlinked",()=>{
    const m=migrate({...newCharacter(),features:[{id:"a",name:"Boon"},{id:"b",name:"Twin"},{id:"c",name:"Twin"}],
      spellcasting:{spells:[{name:"X",level:1,fromFeature:"Boon"},{name:"Y",level:1,fromFeature:"Twin"}]},companions:[{name:"Owl",src:"Boon"}]});
    eq(m.spellcasting.spells[0].fromFeat,"a");eq(m.spellcasting.spells[1].fromFeat,undefined);eq(m.companions[0].srcFeat,"a");});
  t("custom buffs: unique names, renames and deletes follow through",()=>{
    const m=migrate({...newCharacter(),customBuffs:[{name:"Bless"},{name:"Mine"},{name:"mine"}]});
    eq(m.customBuffs.map(b=>b.name).join("|"),"Bless (2)|Mine|mine (2)");
    const keepO=openModal;openModal=real.openModal;
    try{const c=mk(x=>{x.customBuffs=[{name:"Aura",ic:"🌀",conc:true,fx:[{t:"atk.all",v:1,on:{k:"ask",what:"weapon"}}]}];
        x.activeBuffs=["Aura"];x.buffTargets={Aura:{k:"item",id:"w"}};x.concentration="Aura";});
      editCustomBuff(0);$("#cb_name").value="Haste";saveCustomBuff(0);eq(c.customBuffs[0].name,"Aura","clash with a built-in refused");
      editCustomBuff(0);$("#cb_name").value="Big Aura";saveCustomBuff(0);
      eq(c.activeBuffs.join(),"Big Aura");eq(c.buffTargets["Big Aura"].id,"w");eq(c.concentration,"Big Aura");eq(c.customBuffs[0].ic,"🌀","icon kept");
      deleteCustomBuff(0);eq(c.activeBuffs.length,0);eq(JSON.stringify(c.buffTargets),"{}");eq(c.concentration,null);
    }finally{openModal=keepO;real.closeModal();}});
  t("renaming a concentration summon keeps the concentration",()=>{
    const keepO=openModal,kt=setTab;openModal=real.openModal;setTab=()=>{};
    try{const c=mk(x=>{x.companions=[{id:"p",name:"Fey Spirit",kind:"summon",conc:true,hpMax:30,hpCur:30,attacks:[]}];x.concentration="Fey Spirit";});
      compEditor(0);$("#cp_name").value="Pixie";compSave(0);eq(c.concentration,"Pixie");
    }finally{openModal=keepO;setTab=kt;real.closeModal();}});

  /* ---- v43 crits, Smite, Sneak Attack, uses tables ---- */
  const sword=(x,extra)=>{x.inventory.items.push({id:"rap",name:"Rapier",cat:"Weapon",qty:1,equipped:true,weapon:{parts:[{d:"1d8",t:"piercing"}],kind:"melee",finesse:true},effects:[]});
    x.attacks.push({name:"Rapier",ability:"str",kind:"melee",itemId:"rap",proficient:true,dmgParts:[{d:"1d8",t:"piercing"}],...(extra||{})});};
  const spyRolls=fn=>{const keep=rollExpr,seen=[];rollExpr=e=>{seen.push(String(e));return {total:1,detail:""};};try{fn();}finally{rollExpr=keep;}return seen;};
  t("crit range: Champion 19 then 18 on weapons, the generic effect lowers it, spells stay at 20",()=>{
    const c=mk(x=>{x.classes=[{name:"Fighter",level:15}];sword(x);x.attacks.push({name:"Bolt",kind:"spell",dmgParts:[{d:"1d10",t:"fire"}]});
      x.features.push({name:"Improved Critical",cls:"Fighter",effects:[]});});
    eq(critRange(c,c.attacks[0]),19);eq(critRange(c,c.attacks[1]),20,"spell attacks: Champion is weapons only");
    c.features.push({name:"Superior Critical",cls:"Fighter",effects:[]});eq(critRange(c,c.attacks[0]),18);
    c.features.push({name:"Homebrew",effects:[{t:"crit",v:1}]});eq(critRange(c,c.attacks[0]),17);eq(critRange(c,c.attacks[1]),19);});
  t("a roll in the crit range ticks the damage step; a crit doubles every die, not flat bonuses",()=>{
    const c=mk(x=>{x.classes=[{name:"Fighter",level:3}];x.abilities.str=16;sword(x,{addAbility:true});x.features.push({name:"Improved Critical",cls:"Fighter",effects:[]});
      x.activeBuffs=["Hex"];});
    const kd=rollDie;rollDie=()=>19;try{rollAttackHit(0);}finally{rollDie=kd;}
    eq(_lastAtkRoll.crit,true,"19 crits for a Champion");
    let asked=0;const keepO=openModal;openModal=()=>{asked++;};try{rollAttackDamage(0);}finally{openModal=keepO;}
    eq(asked,1,"a crit opens the damage step");
    c.dontAsk.critAsk=true; /* "don't ask again": crits are applied automatically */
    const seen=spyRolls(()=>rollAttackDamage(0));
    ok(seen.includes("2d8"),"weapon die doubled: "+seen.join(" "));ok(seen.includes("+2d6"),"Hex doubled too");
    eq(_lastAtkRoll,null,"the crit is used up");
    const again=spyRolls(()=>rollAttackDamage(0));ok(again.includes("1d8")&&!again.includes("2d8"),"next roll is normal");});
  t("2014 crit riders: Brutal Critical by Barbarian level, Savage Attacks; none in 2024",()=>{
    const c=mk(x=>{x.edition="2014";x.classes=[{name:"Barbarian",level:13}];x.attacks.push({name:"Greataxe",ability:"str",kind:"melee",dmgParts:[{d:"1d12",t:"slashing"}]});
      x.features.push({name:"Brutal Critical",cls:"Barbarian",effects:[]},{name:"Savage Attacks",effects:[]});});
    eq(critRiders(c,c.attacks[0]).map(r=>r.dice).join(),"2d12,1d12");
    const seen=spyRolls(()=>rollAttackDamage(0,undefined,{crit:true}));ok(seen.includes("2d12")&&seen.includes("1d12"),seen.join(" "));
    c.edition="2024";eq(critRiders(c,c.attacks[0]).length,0);});
  t("Smite dice: 2d8 +1d8 per level, 2014 capped at 5d8, +1d8 against undead or fiends",()=>{
    const c14={edition:"2014"},c24={edition:"2024"};
    eq(smiteDice(c14,1,false),"2d8");eq(smiteDice(c14,4,false),"5d8");eq(smiteDice(c14,5,false),"5d8");eq(smiteDice(c14,4,true),"6d8");
    eq(smiteDice(c24,5,false),"6d8");});
  t("Smite: Paladins only, melee weapons only, spends the slot you pick; 2024 free cast first",()=>{
    const c=mk(x=>{x.edition="2014";x.classes=[{name:"Paladin",level:5}];sword(x);x.attacks.push({name:"Bow",ability:"dex",kind:"ranged",dmgParts:[{d:"1d8",t:"piercing"}]});
      x.spellcasting.slots[1]={max:4,used:0};x.spellcasting.slots[2]={max:2,used:0};});
    eq(smiteInfo(c,c.attacks[0]),null,"no Divine Smite feature, no smite");
    c.features.push({name:"Divine Smite",cls:"Paladin",effects:[]});
    eq(smiteInfo(c,c.attacks[0]).opts.map(o=>o.key).join(),"s1,s2");eq(smiteInfo(c,c.attacks[1]),null,"not with a bow");
    c.features.push({name:"Bless the blade",effects:[{t:"dmg.smite",v:"1d4",dType:"radiant"}]});
    const seen=spyRolls(()=>rollAttackDamage(0,undefined,{smite:"s2",undead:true}));
    eq(c.spellcasting.slots[2].used,1,"slot spent");ok(seen.includes("4d8"),"2d8+1d8 (level 2) +1d8 undead: "+seen.join(" "));ok(seen.includes("+1d4"),"Smite damage effect added");
    const d=mk(x=>{x.edition="2024";x.classes=[{name:"Paladin",level:2}];sword(x);x.spellcasting.slots[1]={max:2,used:0};
      x.features.push({name:"Paladin's Smite",cls:"Paladin",uses:1,recharge:"long",effects:[]});});
    const info=smiteInfo(d,d.attacks[0]);eq(info.opts[0].key,"f");
    rollAttackDamage(0,undefined,{smite:"f"});eq(d.features[0].usesLeft,0);eq(d.spellcasting.slots[1].used,0,"free cast spends no slot");
    eq(smiteInfo(d,d.attacks[0]).opts.map(o=>o.key).join(),"s1","free cast used up");});
  t("Sneak Attack: Rogues with finesse or ranged weapons, half the Rogue level in d6",()=>{
    const c=mk(x=>{x.classes=[{name:"Rogue",level:5}];sword(x);x.attacks.push({name:"Club",ability:"str",kind:"melee",dmgParts:[{d:"1d4",t:"bludgeoning"}]},
      {name:"Shortbow",ability:"dex",kind:"ranged",dmgParts:[{d:"1d6",t:"piercing"}]});x.features.push({name:"Sneak Attack",cls:"Rogue",effects:[]});});
    eq(sneakDice(c,c.attacks[0]),"3d6","finesse rapier");eq(sneakDice(c,c.attacks[1]),null,"club isn't finesse");eq(sneakDice(c,c.attacks[2]),"3d6","ranged");
    const seen=spyRolls(()=>rollAttackDamage(2,undefined,{sneak:true,crit:true}));ok(seen.includes("6d6"),"doubled on a crit: "+seen.join(" "));
    const b=mk(x=>{x.classes=[{name:"Barbarian",level:5}];sword(x);});eq(sneakDice(b,b.attacks[0]),null,"not a Rogue");});
  t("the damage step asks only when something applies, and 'don't ask again' is remembered",()=>{
    let opened=0;const keepO=openModal;openModal=()=>{opened++;};
    try{const c=mk(x=>{x.classes=[{name:"Rogue",level:3}];sword(x);x.features.push({name:"Sneak Attack",cls:"Rogue",effects:[]});});
      rollAttackDamage(0);eq(opened,1,"Sneak Attack possible: asks");
      c.dontAsk.sneakAsk=true;spyRolls(()=>rollAttackDamage(0));eq(opened,1,"remembered: rolls straight away");
      const b=mk(x=>{x.classes=[{name:"Barbarian",level:3}];sword(x);});spyRolls(()=>rollAttackDamage(0));eq(opened,1,"a Barbarian is never asked");
    }finally{openModal=keepO;}
    const keep2=openModal;openModal=real.openModal;
    try{const c=mk(x=>{x.classes=[{name:"Rogue",level:3}];sword(x);x.features.push({name:"Sneak Attack",cls:"Rogue",effects:[]});});
      extrasModal(0);$("#xSneak").checked=true;$$(".xAsk").find(b=>b.value==="sneakAsk").checked=true;
      const seen=spyRolls(()=>extrasRoll(0));ok(seen.includes("2d6"),"Sneak Attack rolled");eq(c.dontAsk.sneakAsk,true);
    }finally{openModal=keep2;real.closeModal();}});
  t("uses tables: Font of Inspiration, 2024 Second Wind and Wild Shape, Rage",()=>{
    const bard=lv=>mk(x=>{x.classes=[{name:"Bard",level:lv}];});
    eq(classUses(bard(4),"Bard","Bardic Inspiration").recharge,"long");eq(classUses(bard(5),"Bard","Bardic Inspiration").recharge,"short");
    const f=mk(x=>{x.edition="2024";x.classes=[{name:"Fighter",level:4}];x.features.push({name:"Second Wind",cls:"Fighter",...classUses(x,"Fighter","Second Wind"),effects:[]});});
    eq(maxUses(f,f.features[0]),3);eq(f.features[0].recharge,"short1");
    const d=mk(x=>{x.edition="2024";x.classes=[{name:"Druid",level:17}];x.features.push({name:"Wild Shape",cls:"Druid",...classUses(x,"Druid","Wild Shape"),effects:[]});});
    eq(maxUses(d,d.features[0]),4);
    const r=mk(x=>{x.edition="2014";x.classes=[{name:"Barbarian",level:20}];x.features.push({name:"Rage",cls:"Barbarian",...classUses(x,"Barbarian","Rage"),effects:[]});});
    eq(maxUses(r,r.features[0]),0,"unlimited at 20 (no counter)");r.classes[0].level=17;eq(maxUses(r,r.features[0]),6);
    eq(classUses(mk(x=>{x.edition="2024";}),"Barbarian","Rage").recharge,"short1");});
  t("Paladin 11: Improved Divine Smite / Radiant Strikes add 1d8 radiant to melee hits",()=>{
    const fx=autoEffects("Improved Divine Smite","");eq(fx[0].t,"dmg.melee");eq(fx[0].v,"1d8");eq(fx[0].dType,"radiant");
    eq(autoEffects("Radiant Strikes","")[0].v,"1d8");});


  /* ---- sources (v44) ---- */
  t("every source in the book table is complete and grouped",()=>{
    for(const [id,b] of Object.entries(SOURCES)){ok(b.n&&typeof b.n==="string",id+" name");ok(SOURCE_GROUPS[b.g],id+" group "+b.g);
      ok(typeof b.y==="number",id+" year");ok(["2014","2024","any"].includes(b.ed),id+" edition");}
    eq(sourceId("xge"),"XGE");eq(sourceId("idrotf"),"IDRotF");eq(sourceId("nope"),"");eq(sourceName("PHB"),"Player's Handbook (2014)");});
  t("every catalog subclass has a book; SRD ones are marked SRD",()=>{
    for(const ed in SUBCLASS_CATALOG)for(const cls in SUBCLASS_CATALOG[ed])for(const n of SUBCLASS_CATALOG[ed][cls]){
      const b=subclassBook(ed,cls,n);ok(b,ed+" "+cls+" "+n);eq(b.srd,(SRD_SUBS[ed]||[]).includes(normSub(n)),n+" srd");}
    eq(subclassBook("2014","Barbarian","Path of the Zealot").id,"XGE");
    eq(subclassBook("2014","Barbarian","Zealot").id,"XGE","typed short name");
    eq(subclassBook("2024","Warlock","Archfey Patron").id,"XPHB");
    eq(subclassBook("2014","Cleric","Death Domain").id,"DMG");
    eq(subclassBook("2014","Rogue","My Homebrew Path"),null,"unknown subclass: no book");});
  t("every spell-name book and origin entry points at a known source",()=>{
    Object.keys(SPELL_SOURCES_5ET).forEach(k=>ok(sourceId(k),"spell source "+k));
    [...RACES,...FEATS,...BACKGROUNDS].forEach(x=>{ok(sourceId(x.book),x.name+" book");if(x.book24)ok(sourceId(x.book24),x.name+" book24");});
    eq(raceBook(findRace("Frost Giant")).id,"HB");eq(raceBook(findRace("Tiefling")).srd,true);eq(raceBook(findRace("Elf (Wood)")).srd,false);
    eq(backgroundBook(findBackground("Acolyte")).srd,true);eq(backgroundBook(findBackground("Sage")).srd,false);});
  t("a feat's book follows the character's edition",()=>{
    eq(featBook(featByName("Actor","2014"),"2014").id,"PHB");eq(featBook(featByName("Actor","2024"),"2024").id,"XPHB");
    eq(featByName("Martial Adept","2024").ed,"2014","not reprinted in 2024: the 2014 one");
    eq(featBook(featByName("Skilled","2014"),"2014").srd,false);eq(featBook(featByName("Skilled","2024"),"2024").srd,true);
    eq(featBook(featByName("Grappler","2014"),"2014").srd,true);
    eq(featBook({name:"My feat",custom:true},"2014"),null,"custom feat: no book");});
  t("spell books: SRD library spells are PHB/XPHB, others by name; links unchanged",()=>{
    const keep14=SRD.spells2014,keep24=SRD.spells2024;
    try{SRD.spells2014=null;SRD.spells2024=null;
      const c=mk(x=>{x.edition="2014";});
      const fb=spellBook(c,{name:"Fireball"});eq(fb.id,"PHB");eq(fb.srd,true);
      const bb=spellBook(c,{name:"Booming Blade"});eq(bb.id,"TCE");eq(bb.srd,false);
      eq(spellBook(c,{name:"Homebrew Zap"}),null);
      eq(spellRefUrl(c,{name:"Booming Blade"}),"https://5e.tools/spells.html#booming%20blade_tce");
      /* the links built from the book are exactly what the old code built, for every official name */
      const old=(c,nm)=>{const k=nm.toLowerCase(),ed=c.edition;const lib=spellsFor(c);
        if(lib?lib.some(x=>String(x.name).toLowerCase()===k):(ed!=="2024"&&srdClassIndex14().has(k)))return null;
        const srcs=spellSourceIndex().get(k);if(!srcs)return null;
        const src=ed==="2024"&&srcs.includes("xphb")?"xphb":(srcs.find(x=>x!=="xphb")||srcs[0]);
        return "https://5e.tools/spells.html#"+encodeURIComponent(k)+"_"+src;};
      const names=new Set(Object.values(SPELL_SOURCES_5ET).flatMap(v=>v.split("|")));
      for(const ed of ["2014","2024"]){c.edition=ed;for(const nm of names)eq(spellRefUrl(c,{name:nm}),old(c,nm),ed+" "+nm);}
      c.edition="2024";SRD.spells2024=[{name:"Fireball",level:3}];const f24=spellBook(c,{name:"Fireball"});eq(f24.id,"XPHB");eq(f24.srd,true);
    }finally{SRD.spells2014=keep14;SRD.spells2024=keep24;}});
  t("feature books: class, subclass, race, background, feat; none for your own",()=>{
    const c=mk(x=>{x.edition="2014";x.classes=[{name:"Barbarian",subclass:"Path of the Zealot",level:3}];x.race="Frost Giant";x.background="Sage";});
    const cb=featureBook(c,{name:"Rage",cls:"Barbarian",source:"class"});eq(cb.id,"PHB");eq(cb.srd,true);
    eq(featureBook(c,{name:"Path of the Zealot — level 3 feature",cls:"Barbarian",source:"class",ph:true}).id,"XGE");
    eq(featureBook(c,{name:"Giant Stature",source:"race"}).id,"HB");
    eq(featureBook(c,{name:"Researcher (Sage)",source:"background"}).id,"PHB");
    c.edition="2024";eq(featureBook(c,{name:"Alert",source:"feat"}).id,"XPHB");
    eq(featureBook(c,{name:"My notes"}),null);
    eq(classBook("2014","Artificer").id,"TCE");eq(classBook("2024","Wizard").id,"XPHB");});
  t("My books narrows pick lists, never SRD or custom entries",()=>{
    db.booksOff=["XGE"];
    eq(bookOn(bookRef("XGE")),false);eq(bookOn(bookRef("TCE")),true);eq(bookOn(bookRef("PHB",true)),true);eq(bookOn(null),true);
    db.booksOff=["PHB"];eq(bookOn(bookRef("PHB",true)),true,"SRD entry");eq(bookOn(bookRef("PHB",false)),false);
    eq(bookPass(bookRef("PHB",false),"all"),true);eq(bookPass(bookRef("XGE"),"XGE"),true);eq(bookPass(bookRef("TCE"),"XGE"),false);eq(bookPass(null,"XGE"),false);
    db.booksOff=["XGE"];
    const html=bookOptionsHtml([{name:"Path of the Zealot",book:bookRef("XGE")},{name:"Path of the Berserker",book:bookRef("PHB",true)},{name:"Mine",book:null}]);
    ok(!/Zealot/.test(html),"switched-off book hidden");ok(/label="Path of the Berserker · PHB"/.test(html),"labelled");ok(/value="Mine"/.test(html),"custom kept");
    db.booksOff=[];});
  t("the feat picker shows books and filters by My books and by its own source filter",()=>{
    const c=mk(x=>{x.edition="2024";});db.customFeats=[{name:"House Feat",ed:"any",custom:true,uses:0,recharge:"long",fx:[],desc:""}];
    const box=document.createElement("div");box.id="featList";document.body.appendChild(box);
    try{db.booksOff=["XPHB"];_featBook="mine";renderFeatList("");
      ok(!/li-title">Actor\b/.test(box.innerHTML),"non-SRD 2024 feat hidden");ok(/li-title">Skilled\b/.test(box.innerHTML),"SRD feat kept");ok(/House Feat/.test(box.innerHTML),"custom kept");
      _featBook="all";renderFeatList("");ok(/li-title">Actor\b/.test(box.innerHTML),"All books");ok(/class="tag book"[^>]*>XPHB</.test(box.innerHTML),"book tag");
      _featBook="PHB";_featOther=true;renderFeatList("");ok(/li-title">Martial Adept\b/.test(box.innerHTML),"one book (other edition)");_featOther=false;ok(!/>XPHB</.test(box.innerHTML)&&!/House Feat/.test(box.innerHTML),"others hidden");
    }finally{box.remove();db.booksOff=[];_featBook="mine";}});
  t("My books survives load and backups, and bad values are dropped",()=>{
    const d=normalizeDb({characters:[],booksOff:["xge","XGE","nope",5,null,"TCE"]});
    eq(JSON.stringify(d.booksOff),JSON.stringify(["XGE","TCE"]));
    eq(JSON.stringify(normalizeDb({characters:[],booksOff:"XGE"}).booksOff),"[]");
    const u=usedBooks();ok(u.includes("XGE")&&u.includes("PHB")&&u.includes("HB")&&u.includes("TCE"),"used books listed");ok(u.every(id=>SOURCES[id]),"all known");});

  /* ---- level-up walkthrough (v45) ---- */
  const wtReset=()=>{_mq.splice(0);_wt=null;_lvCtx=null;};
  t("walkthrough: every new level in order, class by class, with its choices",()=>{wtReset();
    const c=mk(x=>{x.edition="2014";x.classes=[{name:"Fighter",subclass:"",level:4},{name:"Wizard",subclass:"",level:1}];x.dontAsk.hpLevelUp="avg";});
    startWalkthrough(c,{levels:{Fighter:1}});
    eq(_wt.steps.map(s=>s.key+":"+s.kind).join(" "),"Fighter|2:level Fighter|2:hp Fighter|3:subclass Fighter|3:level Fighter|3:hp Fighter|4:level Fighter|4:hp Fighter|4:asi Wizard|1:level Wizard|1:hp Wizard|1:spells :end");
    eq(JSON.stringify(_wt.steps[0].at),'{"Fighter":2,"Wizard":0}',"later classes still at their old level");
    eq(_lvCtx.step.kind,"level","waits on the first screen");wtReset();});
  t("walkthrough: hit points one level at a time (first level full die, then average when asked to)",()=>{wtReset();
    const c=mk(x=>{x.edition="2014";x.classes=[{name:"Fighter",subclass:"Champion",level:3}];x.abilities.con=14;x.hp={mode:"auto",rolls:[],current:1,temp:0,max:1};x.dontAsk.hpLevelUp="avg";});
    startWalkthrough(c,{levels:{}});
    for(let i=0;i<20&&_wt;i++)lvDone();
    eq(_wt,null,"finished");eq(c.hp.rolls.length,3);eq(maxHP(c),12+8+8);eq(c.hp.current,maxHP(c),"current HP follows");wtReset();});
  t("walkthrough: skip one choice, the rest of a level, or everything left; skipped choices wait as pending",()=>{wtReset();
    const c=mk(x=>{x.edition="2014";x.classes=[{name:"Fighter",subclass:"Champion",level:8}];
      x.hp={mode:"auto",rolls:[{cls:"Fighter",d:"d10",v:10},{cls:"Fighter",d:"d10",v:6},{cls:"Fighter",d:"d10",v:6}],current:30,temp:0,max:1};});
    startWalkthrough(c,{levels:{Fighter:3}});
    eq(_lvCtx.step.key+":"+_lvCtx.step.kind,"Fighter|4:level");
    lvDone();eq(_lvCtx.step.kind,"hp","hit points ask");
    wtSkip("level");eq(_lvCtx.step.key,"Fighter|5","level 4 skipped entirely, now at 5");
    ok((c.pending||[]).some(p=>p.kind==="asi"&&p.lv===4),"the level-4 ASI is pending");
    wtSkip("all");eq(_wt,null,"everything left skipped");
    eq(JSON.stringify(c.pending.map(p=>p.kind+p.lv)),'["asi4","asi6","asi8"]');
    ok(pendingList(c).some(x=>x.kind==="hp"),"missing hit points listed");wtReset();});
  t("walkthrough: a planned ASI is applied without asking",()=>{wtReset();
    const c=mk(x=>{x.edition="2014";x.classes=[{name:"Rogue",subclass:"Thief",level:4}];x.dontAsk.hpLevelUp="avg";x.abilities.dex=15;x.plan={"Rogue|4":{type:"asi",a1:"dex",a2:"dex"}};});
    startWalkthrough(c,{levels:{Rogue:3}});for(let i=0;i<10&&_wt;i++)lvDone();
    eq(c.abilities.dex,17);eq((c.pending||[]).length,0);wtReset();});
  t("walkthrough: the spell levels offered follow each class level",()=>{wtReset();const keep=SRD.spells2014;
    try{SRD.spells2014=[];
      const c=mk(x=>{x.edition="2014";x.classes=[{name:"Wizard",subclass:"",level:3}];});
      eq(wtSpellNeed(c,{cls:"Wizard",lv:3,at:{Wizard:3}}).maxLv,2,"Wizard 3 opens level 2");
      eq(wtSpellNeed(c,{cls:"Wizard",lv:1,at:{Wizard:1}}).maxLv,1);
      const p=mk(x=>{x.edition="2014";x.classes=[{name:"Paladin",subclass:"",level:2}];});
      eq(wtSpellNeed(p,{cls:"Paladin",lv:1,at:{Paladin:1}}),null,"2014 Paladin 1: no spells yet");
      ok(wtSpellNeed(p,{cls:"Paladin",lv:2,at:{Paladin:2}}),"Paladin 2: first slots");
    }finally{SRD.spells2014=keep;wtReset();}});
  t("pending choices: finishing one crosses it off; removed levels drop theirs",()=>{wtReset();
    const c=mk(x=>{x.edition="2014";x.classes=[{name:"Fighter",subclass:"Champion",level:6}];
      x.pending=[{id:"a",kind:"asi",cls:"Fighter",lv:4},{id:"b",kind:"asi",cls:"Fighter",lv:6}];});
    _lvCtx={pend:"a"};lvDone();eq(c.pending.map(p=>p.id).join(),"b");
    c.classes[0].level=5;startWalkthrough(c,{levels:{Fighter:6}});eq(c.pending.length,0,"level 6 is gone");
    const s=mk(x=>{x.edition="2014";x.classes=[{name:"Cleric",subclass:"",level:2}];});
    ok(pendingList(s).some(x=>x.kind==="subclass"),"a missing subclass is listed");wtReset();});
  t("pending choices survive any JSON: bad entries dropped, numbers clamped, duplicates merged",()=>{
    const c=migrate({name:"P",abilities:{},classes:[{name:"Wizard",level:4}],pending:[
      {kind:"asi",cls:"Wizard",lv:4},{kind:"asi",cls:"Wizard",lv:4},{kind:"asi",cls:"Wizard",lv:9},{kind:"hack",cls:"Wizard",lv:2},
      {kind:"spells",cls:"Wizard",lv:3,dS:99,dC:-4,mode:"x",maxLv:42},{kind:"asi",cls:"Bard",lv:1},null,"x"]});
    eq(c.pending.length,2);eq(c.pending[1].dS,20);eq(c.pending[1].dC,0);eq(c.pending[1].mode,"known");eq(c.pending[1].maxLv,9);
    ok(c.pending.every(p=>typeof p.id==="string"&&p.id),"ids");
    eq(JSON.stringify(migrate({name:"Q",abilities:{},classes:[{name:"Wizard",level:1}],pending:"nope"}).pending),"[]");});

  /* ---- Eldritch Invocations (v46) ---- */
  const wl=(lv,ed,more)=>mk(x=>{x.edition=ed||"2014";x.classes=[{name:"Warlock",subclass:"",level:lv}];x.abilities.cha=16;x.spellcasting.ability="cha";if(more)more(x);});
  const invX=(n,ed)=>INVOCATIONS.find(x=>x.name===n&&x.ed===(ed||"2014"));
  t("invocations: how many you know follows the Warlock table of each edition",()=>{
    eq(invKnownMax(wl(1)),0,"2014 level 1: none");eq(invKnownMax(wl(2)),2);eq(invKnownMax(wl(5)),3);eq(invKnownMax(wl(20)),8);
    eq(invKnownMax(wl(1,"2024")),1,"2024 level 1: one");eq(invKnownMax(wl(2,"2024")),3);eq(invKnownMax(wl(20,"2024")),10);
    eq(invKnownMax(mk(x=>{x.classes=[{name:"Wizard",subclass:"",level:5}];})),0,"not a Warlock");
    eq(invKnownMax(wl(9),3),2,"judged at the level being reached");});
  t("invocations: data has both editions, a book on every entry, and text only for SRD ones",()=>{
    ok(INVOCATIONS.length>=80,"all of them");ok(INVOCATIONS.every(x=>SOURCES[x.book]),"known books");
    ok(INVOCATIONS.every(x=>x.srd||!x.desc),"no book text for non-SRD invocations");
    ok(invX("Agonizing Blast","2014")&&invX("Agonizing Blast","2024"),"both editions");
    eq(PACT_BOONS.filter(x=>x.srd).map(x=>x.name).sort().join(),"Pact of the Blade,Pact of the Chain,Pact of the Tome");
    eq(invByRef(invRefOf(invX("Thirsting Blade"))).name,"Thirsting Blade");eq(invByRef("Nope|PHB"),null);});
  t("invocations: prerequisites are a hard block (level, pact, spell, other invocation); house rules lift them",()=>{
    const c=wl(2);
    eq(invProblem(c,invX("Thirsting Blade")),"Warlock level 5");
    eq(invProblem(c,invX("Agonizing Blast")),"Eldritch Blast","needs the cantrip");
    c.spellcasting.spells.push({id:"eb",name:"Eldritch Blast",level:0});eq(invProblem(c,invX("Agonizing Blast")),"");
    c.classes[0].level=5;eq(invProblem(c,invX("Thirsting Blade")),"Pact of the Blade");
    c.features.push({id:"pb",name:"Pact of the Blade",source:"pactboon",invRef:"Pact of the Blade|PHB",effects:[]});
    eq(invProblem(c,invX("Thirsting Blade")),"");
    eq(invProblem(c,invX("Book of Ancient Secrets")),"Pact of the Tome");
    const a=mk(x=>{x.classes=[{name:"Wizard",subclass:"",level:5}];});
    eq(invProblem(a,invX("Armor of Shadows")),"","no prerequisite: anyone with a free slot");
    eq(invProblem(a,invX("Agonizing Blast")),"needs Warlock levels");
    const h=wl(2,"2014",x=>{x.houseRules=true;});_invWl=2;_invSwap=null;
    learnInvocation(invRefOf(invX("Thirsting Blade")));ok(h.features.some(f=>f.name==="Thirsting Blade"),"house rules: allowed");});
  t("invocations: learning one adds a feature with its source, its spells and its bonus",()=>{
    const c=wl(2,"2014",x=>{x.spellcasting.spells.push({id:"eb",name:"Eldritch Blast",level:0,school:"Evocation"});
      x.attacks.push({name:"Eldritch Blast",kind:"spell",useCasting:true,spellRef:"eb",spellLevel:0,dmgParts:[{d:"1d10",t:"force"}]});});
    _invWl=2;_invSwap=null;
    eq(attackDmgExtra(c,c.attacks[0]),0,"before");
    learnInvocation(invRefOf(invX("Agonizing Blast")));
    const f=c.features.find(x=>x.source==="invocation");ok(f&&f.invRef==="Agonizing Blast|PHB","feature with its reference");
    eq(attackDmgExtra(c,c.attacks[0]),3,"Charisma to Eldritch Blast damage");
    ok(bonusDetail(c,"dmg.spell",{atk:true,spell:"Eldritch Blast"}).some(b=>b.src.startsWith("Agonizing Blast")),"its own named line");
    learnInvocation(invRefOf(invX("Armor of Shadows")));
    ok(c.spellcasting.spells.some(s=>s.name==="Mage Armor"&&s.fromFeat),"Mage Armor granted");
    eq(invOpen(c),0,"both slots used");const n=c.features.length;
    learnInvocation(invRefOf(invX("Beguiling Influence")));eq(c.features.length,n,"no free slot: refused");
    eq(featureBook(c,f).id,"PHB");});
  t("invocations: replacing one removes it and its spells; one that others need can't be replaced",()=>{
    const c=wl(7);c.features.push({id:"pb",name:"Pact of the Blade",source:"pactboon",invRef:"Pact of the Blade|PHB",effects:[]});
    _invWl=7;_invSwap=null;
    learnInvocation(invRefOf(invX("Armor of Shadows")));learnInvocation(invRefOf(invX("Thirsting Blade")));
    const ar=c.features.find(f=>f.name==="Armor of Shadows");
    _invSwap=ar.id;learnInvocation(invRefOf(invX("Beguiling Influence")));
    ok(!c.features.includes(ar),"swapped out");ok(!c.spellcasting.spells.some(s=>s.name==="Mage Armor"),"its spell goes too");
    eq(c.skills.persuasion,1,"Beguiling Influence: proficiency");
    pickPactBoon("Pact of the Tome|PHB");ok(c.features.some(f=>f.name==="Pact of the Blade"),"Thirsting Blade still needs the Blade");});
  t("invocations: 2024 repeatable ones pick a cantrip and can be taken again",()=>{
    const c=wl(2,"2024",x=>{x.spellcasting.spells.push({id:"eb",name:"Eldritch Blast",level:0},{id:"fb",name:"Fire Bolt",level:0});});
    _invWl=2;_invSwap=null;const r=invRefOf(invX("Agonizing Blast","2024"));
    learnInvocation(r,"Fire Bolt");learnInvocation(r,"Eldritch Blast");
    eq(c.features.filter(f=>f.source==="invocation").map(f=>f.name).join(),"Agonizing Blast (Fire Bolt),Agonizing Blast (Eldritch Blast)");
    eq(c.features[c.features.length-1].effects[0].on.name,"Eldritch Blast");});
  t("invocations: Eldritch Adept and the feature editor add to the count",()=>{wtReset();
    const c=mk(x=>{x.edition="2014";x.classes=[{name:"Wizard",subclass:"",level:4}];});
    applyFeat(FEATS.find(f=>f.name==="Eldritch Adept"),{});
    eq(invKnownMax(c),1);eq(invOpen(c),1);
    _invWl=0;_invSwap=null;learnInvocation(invRefOf(invX("Armor of Shadows")));eq(invOpen(c),0);
    const f=c.features.find(x=>x.name==="Eldritch Adept");eq(f.grants.invocations,1);
    openModal=real.openModal;const i=c.features.indexOf(f);
    try{_ftDraft=null;editFeature(i);eq($("#ft_inv").value,"1","editor shows it");$("#ft_inv").value="2";saveFeature(i);}finally{real.closeModal();openModal=()=>{};}
    eq(c.features[i].grants.invocations,2,"editor saves it");eq(invKnownMax(c),2);wtReset();});
  t("walkthrough: a 2014 Warlock picks a Pact Boon at 3 and invocations at each level; skipped ones show as pending",()=>{wtReset();
    const c=wl(3,"2014",x=>{x.dontAsk.hpLevelUp="avg";x.classes[0].subclass="The Fiend";});
    startWalkthrough(c,{levels:{Warlock:1}});
    ok(_wt.steps.some(s=>s.key==="Warlock|3"&&s.kind==="boon"),"Pact Boon at 3");
    ok(_wt.steps.filter(s=>s.kind==="invocations").length===2,"invocations at 2 and 3");
    wtSkip("all");eq(_wt,null);
    const P=pendingList(c);ok(P.some(x=>x.kind==="boon"),"Pact Boon pending");ok(P.some(x=>x.kind==="invocations"&&/choose 2/.test(x.label)),"2 invocations pending");
    const d=wl(3,"2024");startWalkthrough(d,{levels:{Warlock:2}});ok(!_wt.steps.some(s=>s.kind==="boon"),"2024: pacts are invocations");wtReset();});
  t("invocations: references and grants survive any JSON",()=>{
    const c=migrate({name:"I",abilities:{},classes:[{name:"Warlock",level:2}],features:[
      {name:"A",source:"invocation",invRef:"Agonizing Blast|PHB",grants:{invocations:"3"}},{name:"B",invRef:{x:1},grants:{invocations:99}},{name:"C",grants:{invocations:-2}}]});
    eq(c.features[0].invRef,"Agonizing Blast|PHB");eq(c.features[0].grants.invocations,3);
    eq(c.features[1].invRef,undefined);eq(c.features[1].grants.invocations,10);eq(c.features[2].grants,undefined);});
  t("editing a feature keeps where it came from (race, background, invocation)",()=>{
    const c=mk(x=>{x.features.push({id:"r",name:"Darkvision",source:"race",effects:[]},{id:"i",name:"Agonizing Blast",source:"invocation",invRef:"Agonizing Blast|PHB",effects:[]});});
    openModal=real.openModal;
    try{[0,1].forEach(i=>{_ftDraft=null;editFeature(i);saveFeature(i);});}finally{real.closeModal();openModal=()=>{};}
    eq(c.features[0].source,"race");eq(c.features[1].source,"invocation");eq(c.features[1].invRef,"Agonizing Blast|PHB");});

  /* ---- all races, backgrounds and feats (v47) ---- */
  const byId=(L,id)=>L.find(x=>originId(x)===id);
  t("origins: every race, background and feat, each with a book and an edition; book text only for SRD entries",()=>{
    ok(RACES.length>=250&&BACKGROUNDS.length>=150&&FEATS.length>=280,"all of them");
    [RACES,BACKGROUNDS,FEATS].forEach(L=>{ok(L.every(x=>SOURCES[x.book]&&(x.ed==="2014"||x.ed==="2024")),"book and edition");
      eq(new Set(L.map(originId)).size,L.length,"ids unique");
      ok(L.every(x=>x.srd||x.book==="HB"||!x.desc),"no book text outside the SRD");});
    ok(RACES.every(r=>r.srd||r.book==="HB"||(r.traits||[]).every(t=>!t.desc)),"no trait text outside the SRD");
    eq(byId(RACES,"Frost Giant|HB").book,"HB","the homebrew race stays");
    ok(byId(RACES,"Dwarf (Hill)|PHB").srd&&byId(RACES,"Tiefling (Abyssal Legacy)|XPHB").srd,"SRD 5.1 and 5.2");
    ok(byId(RACES,"Elf (Eladrin)|MTF").old,"a reprint in a later book of the same edition is tagged");});
  t("origins: names match exactly, never by a part, in the character's edition; an id picks the book",()=>{
    eq(findRace("Elf","2014"),null,"'Elf' no longer matches some elf");eq(findBackground("Acol","2014"),null);
    eq(findRace("Elf (High)","2014").book,"PHB");eq(findRace("dwarf (hill)","2014").book,"PHB","case doesn't matter");
    eq(findBackground("Acolyte","2014").book,"PHB");eq(findBackground("Acolyte","2024").book,"XPHB");
    eq(findRace("Human","2024").ed,"2024");eq(findRace("Human","2014").ed,"2014");
    eq(findRace("Tiefling (Abyssal Legacy)","2014"),null,"a typed name stays in the character's edition");
    const c=mk(x=>{x.edition="2014";x.race="Goblin";x.raceId="Goblin|GGR";});eq(raceOf(c).book,"GGR");
    delete c.raceId;ok(!raceOf(c).old,"without an id: the current printing");});
  t("a non-SRD race: its mechanics, a 📖 link and no book text",()=>{_mq.splice(0);
    const c=mk(x=>{x.edition="2014";x.race="Yuan-Ti";x.raceId="Yuan-Ti|MPMM";});
    ok(applyRace(c)>0);const R=c.features.filter(f=>f.source==="race");
    const pr=R.find(f=>f.name==="Poison Resilience");ok(pr.effects.some(e=>e.t==="resist.poison"),"poison resistance");
    ok(pr.ph&&pr.desc.endsWith(ORIGIN_PH),"paste-text placeholder, no book text");
    ok(c.spellcasting.spells.some(s=>s.name==="Poison Spray"&&s.fromFeat),"innate spell on the Spells tab");
    ok(/Character level 3: Suggestion/.test(R.find(f=>f.name==="Serpentine Spellcasting").desc),"later spells noted");
    ok(/5e\.tools\/races\.html#yuan-ti_mpmm/.test(featureRefUrl(c,pr)),"📖 link");eq(featureBook(c,pr).id,"MPMM");
    ok(R.some(f=>/^Ability Score Increase/.test(f.name)),"ability increase feature");eq(_mq.length,2,"asked: lineage ability scores, then size");
    _mq.splice(0);});
  t("a 2024 species: no racial increases; its lineage spells and resistance",()=>{_mq.splice(0);
    const c=mk(x=>{x.edition="2024";x.race="Tiefling (Abyssal Legacy)";});applyRace(c);
    eq(c.raceId,"Tiefling (Abyssal Legacy)|XPHB","id stored");
    ok(!c.features.some(f=>/^Ability Score Increase/.test(f.name)),"increases come from the background");
    ok(c.features.some(f=>f.source==="race"&&f.effects.some(e=>e.t==="resist.poison")),"poison resistance");
    ok(["Thaumaturgy","Poison Spray"].every(n=>c.spellcasting.spells.some(s=>s.name===n)),"level-1 spells");
    ok(!c.spellcasting.spells.some(s=>s.name==="Hold Person"),"level-5 spell not yet");
    ok(!c.features.some(f=>f.source==="race"&&f.ph),"SRD 5.2: full text");_mq.splice(0);});
  t("the same race name from another book replaces the traits; the same race doesn't",()=>{_mq.splice(0);
    const c=mk(x=>{x.edition="2014";x.race="Goblin";x.raceId="Goblin|GGR";});applyRace(c);
    const before=c.features.filter(f=>f.source==="race").map(f=>f.id).join();
    applyRace(c,{race:"Goblin",r:raceOf(c)});eq(c.features.filter(f=>f.source==="race").map(f=>f.id).join(),before,"unchanged");
    const prev={race:"Goblin",r:raceOf(c)};c.raceId="Goblin|MPMM";applyRace(c,prev);
    ok(c.features.filter(f=>f.source==="race").every(f=>!before.includes(f.id)),"replaced");
    eq(c.features.filter(f=>/^Ability Score Increase/.test(f.name)).length,1,"one increase feature");_mq.splice(0);});
  t("backgrounds: the 2014 feature, skills to choose, and a 2024 background named properly",()=>{_mq.splice(0);
    const c=mk(x=>{x.edition="2014";x.background="Far Traveler";});applyBackground(c);
    const f=c.features.find(x=>x.source==="background");eq(f.name,"All Eyes on You (Far Traveler)");
    eq(c.skills.insight,1);eq(c.skills.perception,1);ok(f.ph&&/Tools: /.test(f.desc),"mechanics in our words");
    ok(/backgrounds\.html#far%20traveler_scag/.test(featureRefUrl(c,f)),"📖 link");_mq.splice(0);
    const d=mk(x=>{x.edition="2024";x.background="Sage";});applyBackground(d);
    const g=d.features.find(x=>x.source==="background");eq(g.name,"Sage (background)");ok(/Origin feat: Magic Initiate \(Wizard\)/.test(g.desc));
    eq(d.backgroundId,"Sage|XPHB");_mq.splice(0);});
  t("feats: both editions and their kinds; taking one keeps its reference, spells and limits",()=>{wtReset();
    const c=mk(x=>{x.edition="2024";});
    const box=document.createElement("div");box.id="featList";document.body.appendChild(box);
    try{_featBook="all";_featCat="O";_featOther=false;renderFeatList("");
      ok(/li-title">Alert\b/.test(box.innerHTML)&&!/li-title">Great Weapon Master\b/.test(box.innerHTML),"Origin feats only");
      ok(!/li-title">Mobile\b/.test(box.innerHTML),"2014 feats hidden");
      _featCat="";_featOther=true;renderFeatList("mobile");ok(/li-title">Mobile\b/.test(box.innerHTML),"other edition on request");
    }finally{box.remove();_featBook="mine";_featCat="";_featOther=false;}
    const e=mk(x=>{x.edition="2014";});applyFeat(featByName("Fey Touched","2014"),{abl:"wis"});
    const f=e.features.find(x=>x.name==="Fey Touched");eq(f.featRef,"Fey Touched|TCE");ok(f.effects.some(x=>x.t==="abl.wis"&&x.v===1));
    ok(e.spellcasting.spells.some(s=>s.name==="Misty Step"),"Misty Step granted");eq(featureBook(e,f).id,"TCE");
    const g=mk(x=>{x.edition="2024";x.classes=[{name:"Fighter",subclass:"",level:19}];});applyFeat(featByName("Boon of Fate","2024"),{abl:"dex"});
    eq(ablCap(g,"dex"),30,"epic boon: up to 30");wtReset();});
  t("origin ids survive any JSON",()=>{
    const c=migrate({name:"O",abilities:{},classes:[{name:"Fighter",level:1}],raceId:"Goblin|GGR",backgroundId:5,
      features:[{name:"Alert",source:"feat",featRef:"Alert|PHB"},{name:"X",featRef:{a:1}}]});
    eq(c.raceId,"Goblin|GGR");eq(c.backgroundId,undefined);eq(c.features[0].featRef,"Alert|PHB");eq(c.features[1].featRef,undefined);
    eq(migrate({name:"P",abilities:{},classes:[{name:"Fighter",level:1}],raceId:"nopipe"}).raceId,undefined);});
  t("the race and background list: the character's edition, other edition on request, and the pick is kept",()=>{
    openModal=real.openModal;
    try{newCharWizard();_orgKind="";toggleOriginPick("race","nw_race");
      ok(!/Tiefling \(Abyssal Legacy\)/.test($("#orgList").innerHTML),"2014 by default");
      _orgOther=true;renderOriginPick();ok(/Tiefling \(Abyssal Legacy\)/.test($("#orgList").innerHTML),"other edition");
      pickOrigin("Goblin|GGR");eq($("#nw_race").value,"Goblin");eq(originIdFromInput($("#nw_race"),"race","2014"),"Goblin|GGR");
      $("#nw_race").value="Elf (High)";eq(originIdFromInput($("#nw_race"),"race","2014"),"Elf (High)|PHB","typed: exact name");
      $("#nw_race").value="Something homebrew";eq(originIdFromInput($("#nw_race"),"race","2014"),undefined);
    }finally{real.closeModal();openModal=()=>{};_orgKind="";}});

  /* ---- 2024 origin rules (v48) ---- */
  const runQ=()=>{const fn=_mq.shift();if(fn)fn();};
  t("2024 background: ability increases only among its own three abilities",()=>{wtReset();openModal=real.openModal;
    try{const c=mk(x=>{x.edition="2024";x.background="Acolyte";x.abilities.wis=14;});applyBackground(c);
      runQ();const opts=[...document.querySelectorAll("#bga1 option")].map(o=>o.value);eq(opts.join(),"int,wis,cha","only the background's abilities");
      $("#bga1").value="wis";$("#bga2").value="wis";bgAsiApply("int,wis,cha");ok(!c.features.some(f=>f.name==="Ability Scores (Background)"),"same ability twice refused");
      $("#bga2").value="cha";bgAsiApply("int,wis,cha");eq(abl(c,"wis"),16);eq(abl(c,"cha"),11);
      _mq.splice(0);bgAsiPrompt("Acolyte",["int","wis","cha"]);$("#bgaMode").checked=true;bgAsiApply("int,wis,cha");
      eq(c.features.filter(f=>f.name==="Ability Scores (Background)").length,1,"applied once (a redo replaces it)");eq(abl(c,"wis"),15);eq(abl(c,"int"),11);
    }finally{real.closeModal();openModal=()=>{};wtReset();}});
  t("2024 background: its own origin feat, with the spell list it names",()=>{wtReset();openModal=real.openModal;
    try{const c=mk(x=>{x.edition="2024";x.background="Acolyte";});applyBackground(c);_mq.shift();
      runQ();ok(/Take Magic Initiate \(Cleric\)/.test($("#modal,.modal")?document.body.innerHTML:""),"offers the background's feat");
      takeOriginFeat("Magic Initiate|XPHB","Magic Initiate (Cleric)");
      const f=c.features.find(x=>x.source==="feat");eq(f.featRef,"Magic Initiate|XPHB");ok(/Cleric spell list/.test(f.desc));
    }finally{real.closeModal();openModal=()=>{};wtReset();}});
  t("2024 character, older background: any abilities and an origin feat of your choice",()=>{wtReset();openModal=real.openModal;
    try{const c=mk(x=>{x.edition="2024";x.background="Far Traveler";x.backgroundId="Far Traveler|SCAG";});applyBackground(c);
      runQ();eq(document.querySelectorAll("#bga1 option").length,6,"any ability");
      _mq.shift();runQ();ok(!/Take /.test(document.body.innerHTML.match(/<h2>[\s\S]*?Skip<\/button>/)[0]),"no fixed feat");
      featPicker("O");eq(_featCat,"O","the list opens on origin feats");
    }finally{real.closeModal();openModal=()=>{};_featCat="";wtReset();}});
  t("a 2014 character's background asks for neither (its race gives the increases)",()=>{wtReset();
    const c=mk(x=>{x.edition="2014";x.background="Acolyte";});applyBackground(c);eq(_mq.length,0);wtReset();});
  t("races that grant a feat ask for it: 2024 Human (origin), Variant Human (any)",()=>{wtReset();openModal=real.openModal;
    try{const c=mk(x=>{x.edition="2024";x.race="Human";x.raceId="Human|XPHB";});applyRace(c);
      ok(_mq.length>=1);while(_mq.length>1)_mq.shift();runQ();ok(/origin feat of your choice/.test(document.body.innerHTML),"origin feat asked");wtReset();
      const d=mk(x=>{x.edition="2014";x.race="Human (Variant)";});applyRace(d);while(_mq.length>1)_mq.shift();runQ();
      ok(/a feat of your choice/.test(document.body.innerHTML),"Variant Human: a feat");
    }finally{real.closeModal();openModal=()=>{};wtReset();}});

  /* ---- official non-SRD spells as placeholders (v49) ---- */
  t("spell index: official spells outside the SRD, facts only",()=>{
    ok(SPELL_INDEX.length>=300,"all of them");ok(SPELL_INDEX.every(r=>SOURCES[r[3]]&&(r[4]==="2014"||r[4]==="2024")&&r[1]>=0&&r[1]<=9&&r.length===7),"shape");
    ok(!SPELL_INDEX.some(r=>r[0]==="Fireball"),"SRD spells come from the library");
    ok(SPELL_INDEX.some(r=>r[0]==="Toll the Dead"&&r[3]==="XGE")&&SPELL_INDEX.some(r=>r[0]==="Toll the Dead"&&r[3]==="XPHB"),"both editions");
    ok(SPELL_SRD_NAMES["2024"].split("|").includes("Hex")&&!SPELL_SRD_NAMES["2014"].split("|").includes("Hex"),"Hex: SRD 5.2 only");});
  t("official spells by edition: its own, plus older ones never reprinted",()=>{
    const a=officialSpells("2014"),b=officialSpells("2024");
    eq(a.find(s=>s.name==="Hex").book,"PHB");ok(!b.some(s=>s.name==="Hex"),"2024: Hex is in the SRD 5.2 library, not a placeholder");
    eq(b.find(s=>s.name==="Toll the Dead").book,"XPHB");eq(b.filter(s=>s.name==="Toll the Dead").length,1,"one Toll the Dead for 2024");
    const bb=b.find(s=>s.name==="Booming Blade");ok(bb&&bb.ed==="2014","a 2014 spell with no 2024 version is offered to 2024");
    const tt=a.find(s=>s.name==="Toll the Dead");eq(tt.level,0);eq(tt.school,"Necromancy");ok(tt.classes.includes("Wizard")&&tt.ph);});
  t("spell pickers: SRD library first, then placeholders with their class lists, book and 📖",()=>{wtReset();const keep=SRD.spells2014;
    try{SRD.spells2014=[{name:"Fire Bolt",level:0,school:"Evocation",classes:["Wizard"],desc:"x"},{name:"Hex",level:1,school:"Enchantment",classes:["Warlock"],desc:"lib"}];
      const c=mk(x=>{x.edition="2014";x.classes=[{name:"Wizard",subclass:"",level:1}];});
      const L=spellLib(c);eq(L[0].name,"Fire Bolt");eq(L.filter(s=>s.name==="Hex").length,1,"the library's own copy wins");eq(L.find(s=>s.name==="Hex").desc,"lib");
      eq(classSpellFilter(c,"Wizard")(L.find(s=>s.name==="Toll the Dead")),"base","class list from the index");
      openModal=real.openModal;spellPickModal("Wizard",0,1,"known",1);
      ok(/Toll the Dead/.test($("#spkList").innerHTML)&&/spells\.html#toll%20the%20dead_xge/.test($("#spkList").innerHTML),"offered with 📖");
      $$(".spkBox").filter(b=>b.value==="Toll the Dead").forEach(b=>b.checked=true);applySpellPick();
      const s=c.spellcasting.spells.find(x=>x.name==="Toll the Dead");ok(s&&s.ph&&s.desc===OFFICIAL_SPELL_PH,"placeholder on the sheet");
      eq(s.level,0);eq(s.book,"XGE");eq(spellBook(c,s).id,"XGE");ok(/5e\.tools\/spells\.html#toll%20the%20dead_xge/.test(spellRefUrl(c,s)));
    }finally{real.closeModal();openModal=()=>{};SRD.spells2014=keep;wtReset();}});
  t("a granted official spell gets its real level even without the library",()=>{const keep=SRD.spells2014;
    try{SRD.spells2014=null;const c=mk(x=>{x.edition="2014";x.features.push({id:"f1",name:"Gift",grants:{spells:["Toll the Dead","Made Up Spell"]},effects:[]});});
      grantSpellsTo(c,c.features[0]);const t1=c.spellcasting.spells.find(x=>x.name==="Toll the Dead");
      eq(t1.level,0);ok(t1.ph&&t1.always);eq(c.spellcasting.spells.find(x=>x.name==="Made Up Spell").level,1,"unknown: a stub as before");
    }finally{SRD.spells2014=keep;}});
  t("a spell's book survives load only when it is a known book",()=>{
    const c=migrate({name:"S",abilities:{},classes:[{name:"Wizard",level:1}],spellcasting:{spells:[{name:"A",book:"XGE"},{name:"B",book:"NOPE"},{name:"C",book:{}}]}});
    eq(c.spellcasting.spells.map(s=>s.book===undefined?"-":s.book).join(),"XGE,-,-");});
  }finally{
    cancelHp(); /* never leave a timer that would fire against the restored db */
    save=real.save;toast=real.toast;openModal=real.openModal;closeModal=real.closeModal;renderTab=real.renderTab;
    window.confirm=real.confirm;window.prompt=real.prompt;
    db=JSON.parse(snapshot);
    try{cur()?renderTab():showList();}catch(_){}
  }

  const failed=results.filter(r=>!r.ok);
  window.__selftest={total:results.length,failed:failed.length,results};
  console.log("Grimoire self-tests: "+(results.length-failed.length)+"/"+results.length+" passed");
  failed.forEach(f=>console.error("FAIL — "+f.name+" — "+f.msg));
  const box=document.createElement("div");
  box.id="selftestReport";
  box.style.cssText="position:fixed;inset:0;z-index:9999;overflow:auto;background:var(--bg);padding:16px";
  box.innerHTML='<h1 style="color:'+(failed.length?"var(--red)":"var(--green)")+'">'
    +(failed.length?"❌ "+failed.length+" failed":"✅ All passed")
    +' <span class="dim" style="font-size:15px">('+results.length+" checks)</span></h1>"
    +'<button class="btn ghost" style="width:100%;margin:8px 0" onclick="this.parentElement.remove()">Close and use the app</button>'
    +results.map(r=>'<div class="skrow"><div class="nm" style="font-size:14px">'+(r.ok?"✅":"❌")+" "+esc(r.name)
      +(r.ok?"":'<div class="dim" style="color:var(--red)">'+esc(r.msg)+"</div>")+"</div></div>").join("");
  document.body.appendChild(box);
  return window.__selftest;}
