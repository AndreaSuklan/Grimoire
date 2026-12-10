/* Grimoire data — Effect targets (what a bonus can apply to), effects recognised from feature names, class uses tables, extra class features, built-in buffs.
   Plain data, loaded by index.html before the app script (order matters: see the <script> tags). */
"use strict";
const EFFECT_GROUPS=[
 ["Ability score",ABILITIES.map(a=>["abl."+a,ABL_NAMES[a]+" score"])],
 ["Ability score: set or raise the maximum",[...ABILITIES.map(a=>["ablset."+a,ABL_NAMES[a]+" becomes (if higher)"]),...ABILITIES.map(a=>["ablmax."+a,ABL_NAMES[a]+" maximum +"])]],
 ["Saving throws",[["save.all","All saving throws"],...ABILITIES.map(a=>["save."+a,ABL_NAMES[a]+" save"])]],
 ["Ability checks",[["check.all","All ability checks"],...ABILITIES.map(a=>["check."+a,ABL_NAMES[a]+" checks"])]],
 ["Skills",[["skill.all","All skill checks"],...SKILLS.map(s=>["skill."+s[0],s[1]])]],
 ["Combat",[["ac","Armor Class"],["init","Initiative"],["speed","Speed"],["speedmul","Speed multiplier (×)"],["hpmax","Max HP"],["passive","Passive senses"],
  ["atk.all","All weapon attack rolls"],["atk.melee","Melee attack rolls"],["atk.ranged","Ranged attack rolls"],
  ["dmg.all","All weapon damage"],["dmg.melee","Melee damage"],["dmg.ranged","Ranged damage"],
  ["dmg.any","Any attack damage (weapons, spells, abilities that hit)"],
  ["crit","Critical hit range (lower by N: 1 = crit on 19–20)"],["dmg.smite","Smite damage (Divine Smite)"]]],
 ["Spellcasting",[["spell.dc","Spell save DC"],["spell.atk","Spell attack rolls"],["dmg.spell","Spell damage (Spell attacks)"]]],
 ["Abilities (damaging features)",[["ability.dc","Ability save DC"],["ability.atk","Ability attack rolls"],["dmg.ability","Ability damage"]]],
 ["Healing",[["heal","Healing you give (Healing section)"]]],
 ["Resistances & immunities",[["resist.all","Resist all damage"],["immune.all","Immune to all damage"],["vuln.all","Vulnerable to all damage"],...DMG_TYPES.map(t=>["resist."+t,"Resist "+t]),...DMG_TYPES.map(t=>["immune."+t,"Immune to "+t]),...DMG_TYPES.map(t=>["vuln."+t,"Vulnerable to "+t])]],
 ["Condition immunities",CONDITIONS.map(cd=>["condimm."+cd,"Immune: "+cd])],
 ["Custom defenses (type the text as value)",[["custom.resist","Custom resistance…"],["custom.immune","Custom immunity…"],["custom.vuln","Custom vulnerability…"]]]];
const EFFECT_LABELS=Object.fromEntries(EFFECT_GROUPS.flatMap(g=>g[1]));
/* Auto-attached effects for well-known features (matched on feature name) */
const KNOWN_EFFECTS=[
 {re:/aura of protection/i,e:[{t:"save.all",v:"max(1,cha)"}]},
 {re:/^(fighting style[:( ].*)?archery/i,e:[{t:"atk.ranged",v:2}]},
 {re:/^(fighting style[:( ].*)?dueling/i,e:[{t:"dmg.melee",v:2}]},
 {re:/^(fighting style[:( ].*)?defense/i,e:[{t:"ac",v:1,when:"armored"}]},
 {re:/jack of all trades/i,e:[]},
 {re:/^alert$/i,e:[{t:"init",v:5}]},
 {re:/^tough$/i,e:[{t:"hpmax",v:"2*level"}]},
 {re:/^(improved divine smite|radiant strikes)$/i,e:[{t:"dmg.melee",v:"1d8",dType:"radiant"}]},
 {re:/^primal champion$/i,e:[{t:"abl.str",v:4},{t:"abl.con",v:4},{t:"ablmax.str",v:4},{t:"ablmax.con",v:4}]}];
/* Class+edition specific uses (overrides KNOWN_USES). recharge "short1" = regain 1 use on a short rest */
const CLASS_USES={
 "Paladin|Channel Divinity":{"2014":{uses:1,recharge:"short"},"2024":{uses:"paladin>=11?3:2",recharge:"short1"}},
 "Cleric|Channel Divinity":{"2014":{uses:"cleric>=18?3:cleric>=6?2:1",recharge:"short"},"2024":{uses:"cleric>=18?4:cleric>=6?3:2",recharge:"short1"}},
 /* uses 0 = unlimited (no counter): 2014 Rage at Barbarian 20, 2014 Wild Shape at Druid 20 (Archdruid) */
 "Barbarian|Rage":{"2014":{uses:"barbarian>=20?0:barbarian>=17?6:barbarian>=12?5:barbarian>=6?4:barbarian>=3?3:2",recharge:"long"},"2024":{uses:"barbarian>=17?6:barbarian>=12?5:barbarian>=6?4:barbarian>=3?3:2",recharge:"short1"}},
 /* shortFrom: from that class level the feature recharges on a short rest (Font of Inspiration, Bard 5) */
 "Bard|Bardic Inspiration":{"2014":{uses:"max(1,cha)",recharge:"long",shortFrom:5},"2024":{uses:"max(1,cha)",recharge:"long",shortFrom:5}},
 "Fighter|Second Wind":{"2014":{uses:1,recharge:"short"},"2024":{uses:"fighter>=10?4:fighter>=4?3:2",recharge:"short1"}},
 "Druid|Wild Shape":{"2014":{uses:"druid>=20?0:2",recharge:"short"},"2024":{uses:"druid>=17?4:druid>=6?3:2",recharge:"short1"}},
 /* 2024: one free Divine Smite per long rest */
 "Paladin|Paladin's Smite":{"2014":{uses:1,recharge:"long"},"2024":{uses:1,recharge:"long"}}};
/* Features guaranteed even if the SRD library misses them */
const EXTRA_CLASS_FEATURES={
 Paladin:[{name:"Channel Divinity",levels:[3],slotCast:false,
  desc:"You can channel divine energy to fuel magical effects. Each Channel Divinity option provided by your oath explains how to use it (e.g. Sacred Weapon, Turn the Unholy for Devotion). When you use it, choose which option to use; some effects require a saving throw against your spell save DC.\n\n2014: regain the use after a short or long rest. 2024: 2 uses (3 at level 11), regain one on a short rest, all on a long rest."}],
 Cleric:[{name:"Channel Divinity",levels:[2],
  desc:"You can channel divine energy to fuel magical effects, such as Turn Undead and your domain's option. When you use it, choose which effect to create. Some effects require a saving throw against your spell save DC.\n\nUses recharge on a short or long rest (2024: regain one per short rest, all on a long rest)."}]};
/* Toggleable temporary buffs (quick-bar on Main) */
const BUFFS=[
 {name:"Rage",ic:"😡",conc:false,fx:[ /* uses the Barbarian level, so multiclassing doesn't inflate it; Strength attacks only */
   {t:"dmg.melee",v:"barbarian>=16?4:barbarian>=9?3:2",ab:"str",ed:"2014"}, /* 2014: melee weapon attacks using Strength */
   {t:"dmg.all",v:"barbarian>=16?4:barbarian>=9?3:2",ab:"str",ed:"2024"}, /* 2024: any attack using Strength (thrown included) */
   {t:"resist.bludgeoning",v:1},{t:"resist.piercing",v:1},{t:"resist.slashing",v:1}],note:"damage bonus on Strength attacks & resistance while raging"},
 {name:"Shield (spell)",ic:"🛡️",fx:[{t:"ac",v:5}],note:"+5 AC until the start of your next turn"},
 {name:"Shield of Faith",ic:"✝️",conc:true,fx:[{t:"ac",v:2}],note:"+2 AC (concentration)"},
 {name:"Bless",ic:"✨",conc:true,d20:{on:["attack","save"],dice:"1d4"},note:"+1d4 to attacks & saves (concentration)"},
 {name:"Bane",ic:"😖",conc:true,d20:{on:["attack","save"],dice:"-1d4"},note:"−1d4 to attacks & saves (concentration)"},
 {name:"Guidance",ic:"🧭",conc:true,d20:{on:["check"],dice:"1d4"},note:"+1d4 to ability checks (concentration)"},
 {name:"Haste",ic:"💨",conc:true,fx:[{t:"ac",v:2},{t:"speedmul",v:2}],note:"+2 AC, speed doubled, advantage on Dexterity saves, one extra limited action (concentration)"},
 {name:"Enlarge",ic:"🦣",conc:true,fx:[{t:"dmg.all",v:"1d4"}],note:"+1d4 weapon damage, advantage on Str checks & saves (concentration)"},
 {name:"Reduce",ic:"🐭",conc:true,fx:[{t:"dmg.all",v:"-1d4"}],note:"−1d4 weapon damage, disadvantage on Str checks & saves (concentration)"},
 {name:"Hex",ic:"🕯️",conc:true,fx:[{t:"dmg.any",v:"1d6",dType:"necrotic"}],note:"+1d6 necrotic on your attack hits against the cursed target (concentration)"},
 {name:"Hunter's Mark",ic:"🎯",conc:true,fx:[{t:"dmg.all",v:"1d6",ed:"2014"},{t:"dmg.all",v:"1d6",dType:"force",ed:"2024"}],note:"+1d6 on weapon hits against the marked target (concentration)"},
 {name:"Divine Favor",ic:"🌟",conc:true,conc24:false,fx:[{t:"dmg.all",v:"1d4",dType:"radiant"}],note:"+1d4 radiant on weapon hits"},
 {name:"Magic Weapon",ic:"🪄",conc:true,conc24:false,fx:[{t:"atk.all",v:1,on:{k:"ask",what:"weapon"}},{t:"dmg.all",v:1,on:{k:"ask",what:"weapon"}}],note:"+1 to attack and damage with the chosen weapon (a higher slot gives more: make a custom buff)"},
 {name:"Elemental Weapon",ic:"🔥",conc:true,fx:[{t:"atk.all",v:1,on:{k:"ask",what:"weapon"}},{t:"dmg.all",v:"1d4",on:{k:"ask",what:"weapon"}}],note:"+1 to hit and +1d4 damage of the chosen element with the chosen weapon (concentration)"}];
/* Invocations the effects engine can apply for you (by name, both editions). fx on a cantrip: 2014 Eldritch Blast,
   2024 the cantrip you choose. skills: proficiencies gained. Spells an invocation lets you cast come from its data. */
const INVOCATION_FX={
 "Agonizing Blast":{fx:[{t:"dmg.spell",v:"cha"}],cantrip:true},
 "Beguiling Influence":{skills:["deception","persuasion"]}};
