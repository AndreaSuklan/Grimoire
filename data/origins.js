/* Grimoire data — Races, feats and backgrounds.
   Plain data, loaded by index.html before the app script (order matters: see the <script> tags). */
"use strict";
/* Races (2014 SRD): book = source (SOURCES id; HB = homebrew), srd = in the free SRD. Ability increases applied as automatic effects; traits become features. 2024: increases come from backgrounds, traits still apply. */
const RACES=[
 {name:"Dwarf (Hill)",book:"PHB",srd:true,speed:25,asi:{con:2,wis:1},traits:[
  {name:"Darkvision",desc:"You can see in dim light within 60 feet as if it were bright light, and in darkness as if it were dim light (shades of grey)."},
  {name:"Dwarven Resilience",desc:"Advantage on saving throws against poison; resistance against poison damage.",fx:[{t:"resist.poison",v:1}]},
  {name:"Stonecunning",desc:"Double proficiency on History checks related to stonework."},
  {name:"Dwarven Toughness",desc:"Your hit point maximum increases by 1 per level.",fx:[{t:"hpmax",v:"level"}]}]},
 {name:"Dwarf (Mountain)",book:"PHB",speed:25,asi:{con:2,str:2},traits:[
  {name:"Darkvision",desc:"See in dim light within 60 ft as bright, darkness as dim."},
  {name:"Dwarven Resilience",desc:"Advantage on saves vs poison; resistance to poison damage.",fx:[{t:"resist.poison",v:1}]},
  {name:"Stonecunning",desc:"Double proficiency on History checks related to stonework."},
  {name:"Dwarven Armor Training",desc:"Proficiency with light and medium armor."}]},
 {name:"Elf (High)",book:"PHB",srd:true,speed:30,asi:{dex:2,int:1},traits:[
  {name:"Darkvision",desc:"See in dim light within 60 ft as bright, darkness as dim."},
  {name:"Keen Senses",desc:"Proficiency in Perception.",skill:"perception"},
  {name:"Fey Ancestry",desc:"Advantage on saves against being charmed; magic can't put you to sleep."},
  {name:"Trance",desc:"You don't sleep; 4 hours of semiconscious meditation suffice."},
  {name:"High Elf Cantrip",desc:"You know one wizard cantrip of your choice (Intelligence is the casting ability) — add it in the Spells tab."}]},
 {name:"Elf (Wood)",book:"PHB",speed:35,asi:{dex:2,wis:1},traits:[
  {name:"Darkvision",desc:"See in dim light within 60 ft as bright, darkness as dim."},
  {name:"Keen Senses",desc:"Proficiency in Perception.",skill:"perception"},
  {name:"Fey Ancestry",desc:"Advantage on saves against being charmed; magic can't put you to sleep."},
  {name:"Trance",desc:"You don't sleep; 4 hours of meditation suffice."},
  {name:"Mask of the Wild",desc:"You can hide when only lightly obscured by natural phenomena."}]},
 {name:"Elf (Drow)",book:"PHB",speed:30,asi:{dex:2,cha:1},traits:[
  {name:"Superior Darkvision",desc:"Darkvision 120 ft."},
  {name:"Keen Senses",desc:"Proficiency in Perception.",skill:"perception"},
  {name:"Fey Ancestry",desc:"Advantage on saves against being charmed; magic can't put you to sleep."},
  {name:"Sunlight Sensitivity",desc:"Disadvantage on attacks and Perception (sight) when you or the target is in direct sunlight."},
  {name:"Drow Magic",desc:"Dancing Lights cantrip; Faerie Fire at 3rd level, Darkness at 5th (1/long rest each, Cha)."}]},
 {name:"Halfling (Lightfoot)",book:"PHB",srd:true,size:"Small",speed:25,asi:{dex:2,cha:1},traits:[
  {name:"Lucky",desc:"Reroll 1s on d20 attack rolls, checks and saves (use the new roll)."},
  {name:"Brave",desc:"Advantage on saves against being frightened."},
  {name:"Halfling Nimbleness",desc:"Move through the space of larger creatures."},
  {name:"Naturally Stealthy",desc:"You can hide behind creatures one size larger than you."}]},
 {name:"Halfling (Stout)",book:"PHB",size:"Small",speed:25,asi:{dex:2,con:1},traits:[
  {name:"Lucky",desc:"Reroll 1s on d20 attack rolls, checks and saves."},
  {name:"Brave",desc:"Advantage on saves against being frightened."},
  {name:"Halfling Nimbleness",desc:"Move through the space of larger creatures."},
  {name:"Stout Resilience",desc:"Advantage on saves vs poison; resistance to poison damage.",fx:[{t:"resist.poison",v:1}]}]},
 {name:"Human",book:"PHB",srd:true,speed:30,asi:{str:1,dex:1,con:1,int:1,wis:1,cha:1},traits:[]},
 {name:"Dragonborn",book:"PHB",srd:true,speed:30,asi:{str:2,cha:1},choose:{dragon:true},traits:[
  {name:"Draconic Ancestry",desc:"Choose a dragon type — it sets your breath weapon shape and your damage resistance."},
  {name:"Breath Weapon",desc:"Action: exhale destructive energy (2d6, +1d6 at levels 6/11/16; Dex or Con save DC 8 + Con mod + prof for half). Type/shape from your ancestry.",uses:1,recharge:"short",kind:"action"}]},
 {name:"Gnome (Rock)",book:"PHB",srd:true,size:"Small",speed:25,asi:{int:2,con:1},traits:[
  {name:"Darkvision",desc:"See in dim light within 60 ft as bright, darkness as dim."},
  {name:"Gnome Cunning",desc:"Advantage on Intelligence, Wisdom and Charisma saves against magic."},
  {name:"Artificer's Lore",desc:"Double proficiency on History checks about magic items, alchemy or technology."},
  {name:"Tinker",desc:"Construct tiny clockwork devices (see book)."}]},
 {name:"Half-Elf",book:"PHB",srd:true,speed:30,asi:{cha:2},choose:{abl2:true,skills:2},traits:[
  {name:"Darkvision",desc:"See in dim light within 60 ft as bright, darkness as dim."},
  {name:"Fey Ancestry",desc:"Advantage on saves against being charmed; magic can't put you to sleep."},
  {name:"Skill Versatility",desc:"Proficiency in two skills of your choice."}]},
 {name:"Half-Orc",book:"PHB",srd:true,speed:30,asi:{str:2,con:1},traits:[
  {name:"Darkvision",desc:"See in dim light within 60 ft as bright, darkness as dim."},
  {name:"Menacing",desc:"Proficiency in Intimidation.",skill:"intimidation"},
  {name:"Relentless Endurance",desc:"When reduced to 0 HP but not killed outright, drop to 1 HP instead.",uses:1,recharge:"long",kind:"passive"},
  {name:"Savage Attacks",desc:"On a melee weapon crit, roll one extra weapon damage die."}]},
 {name:"Tiefling",book:"PHB",srd:true,speed:30,asi:{cha:2,int:1},traits:[
  {name:"Darkvision",desc:"See in dim light within 60 ft as bright, darkness as dim."},
  {name:"Hellish Resistance",desc:"Resistance to fire damage.",fx:[{t:"resist.fire",v:1}]},
  {name:"Infernal Legacy",desc:"Thaumaturgy cantrip; Hellish Rebuke at 3rd level, Darkness at 5th (1/long rest each, Cha)."}]},
 {name:"Frost Giant",book:"HB",size:"Large",speed:30,asi:{str:2,con:1},traits:[
  {name:"Giant Stature",desc:"You are Large. Your weapons and gear are sized for you; you occupy a 10-ft space and can wield oversized weapons at your DM's discretion."},
  {name:"Powerful Build",desc:"You count as one size larger when determining carrying capacity and the weight you can push, drag or lift (doubled in this app)."},
  {name:"Frost Resilience",desc:"You have resistance to cold damage.",fx:[{t:"resist.cold",v:1}]},
  {name:"Born of Ice",desc:"You are acclimated to extreme cold and ignore the drawbacks of frigid environments and high altitude."}]}];
/* Feats: ed = "any"|"2014"|"2024"; book = source (SOURCES id), book24 = its source for a 2024 character when that differs; srd / srd24 = in the free SRD; inv = Eldritch Invocations it grants; choose = {abl:[...]} pick +1 ability, {ablAny:1}, {skills:n}, {resilient:true}; effects auto-applied */
const FEATS=[
 {name:"Actor",ed:"any",book:"PHB",book24:"XPHB",fx:[{t:"abl.cha",v:1}],desc:"+1 Charisma. Advantage on Deception/Performance checks to pass yourself off as another person; mimic speech or sounds."},
 {name:"Alert",ed:"2014",book:"PHB",fx:[{t:"init",v:5}],desc:"+5 to initiative. You can't be surprised while conscious; hidden attackers gain no advantage against you."},
 {name:"Alert",ed:"2024",book:"XPHB",srd:true,fx:[{t:"init",v:"prof"}],desc:"Add your proficiency bonus to initiative; you may swap your initiative with a willing ally's at the start of combat."},
 {name:"Athlete",ed:"any",book:"PHB",book24:"XPHB",choose:{abl:["str","dex"]},desc:"+1 Strength or Dexterity. Standing up uses less movement; climbing doesn't cost extra; running jumps after 5 ft."},
 {name:"Charger",ed:"any",book:"PHB",book24:"XPHB",desc:"When you Dash (2014) or take the Attack action (2024) and move in a straight line, gain a bonus melee attack rider (+damage or push)."},
 {name:"Crossbow Expert",ed:"any",book:"PHB",book24:"XPHB",desc:"Ignore loading; no disadvantage in melee range with ranged attacks; bonus-action hand crossbow attack."},
 {name:"Defensive Duelist",ed:"any",book:"PHB",book24:"XPHB",desc:"Reaction: add your proficiency bonus to AC against one melee hit while wielding a finesse weapon."},
 {name:"Dual Wielder",ed:"any",book:"PHB",book24:"XPHB",desc:"+1 AC while wielding two melee weapons; two-weapon fighting with non-light weapons; draw two weapons at once."},
 {name:"Durable",ed:"any",book:"PHB",book24:"XPHB",fx:[{t:"abl.con",v:1}],desc:"+1 Constitution. Minimum hit-die healing (2014) / advantage on death saves & bonus-action hit die (2024)."},
 {name:"Eldritch Adept",ed:"2014",book:"TCE",inv:1,desc:"Prerequisite: the Spellcasting or Pact Magic feature. You learn one Eldritch Invocation (one with a prerequisite only if you are a Warlock who meets it)."},
 {name:"Elemental Adept",ed:"any",book:"PHB",book24:"XPHB",desc:"Spells ignore resistance to a chosen damage type; treat 1s on damage dice as 2s for that type."},
 {name:"Grappler",ed:"any",book:"PHB",book24:"XPHB",srd:true,desc:"Advantage on attacks vs a creature you grapple; grapple as part of an unarmed strike (2024: +1 Str or Dex)."},
 {name:"Great Weapon Master",ed:"any",book:"PHB",book24:"XPHB",desc:"Bonus-action attack on crit/kill (2014: optional −5 to hit/+10 damage; 2024: +1 Str, add prof to heavy-weapon damage)."},
 {name:"Healer",ed:"any",book:"PHB",book24:"XPHB",desc:"Stabilize with a healer's kit restores 1 HP; use a kit to restore HP as an action; 2024: reroll 1s on healing dice."},
 {name:"Heavily Armored",ed:"any",book:"PHB",book24:"XPHB",fx:[{t:"abl.str",v:1}],desc:"+1 Strength. Gain heavy armor proficiency."},
 {name:"Heavy Armor Master",ed:"any",book:"PHB",book24:"XPHB",fx:[{t:"abl.str",v:1}],desc:"+1 Strength. While in heavy armor, reduce non-magical bludgeoning/piercing/slashing damage (3 or prof)."},
 {name:"Inspiring Leader",ed:"any",book:"PHB",book24:"XPHB",desc:"Spend 10 minutes to grant temp HP equal to your level + Cha modifier to up to six creatures."},
 {name:"Keen Mind",ed:"any",book:"PHB",book24:"XPHB",fx:[{t:"abl.int",v:1}],desc:"+1 Intelligence. Always know north and time of day; recall anything seen or heard in the last month."},
 {name:"Lightly Armored",ed:"any",book:"PHB",book24:"XPHB",choose:{abl:["str","dex"]},desc:"+1 Strength or Dexterity. Gain light armor proficiency."},
 {name:"Lucky",ed:"any",book:"PHB",book24:"XPHB",uses:3,recharge:"long",desc:"3 luck points (2024: points = prof). Spend one to roll an extra d20 for an attack, check or save, or to force a reroll against you."},
 {name:"Mage Slayer",ed:"any",book:"PHB",book24:"XPHB",desc:"Punish nearby casters: reaction attack on cast (2014); advantage/auto-save perks vs spells (see book)."},
 {name:"Magic Initiate",ed:"any",book:"PHB",book24:"XPHB",srd24:true,desc:"Learn two cantrips and one 1st-level spell from a chosen class list (1/long rest free casting)."},
 {name:"Martial Adept",ed:"any",book:"PHB",uses:1,recharge:"short",desc:"Learn two Battle Master maneuvers; gain one superiority die (d6)."},
 {name:"Medium Armor Master",ed:"any",book:"PHB",book24:"XPHB",desc:"Medium armor allows Dex +3 (2014) and no stealth disadvantage."},
 {name:"Mobile",ed:"2014",book:"PHB",fx:[{t:"speed",v:10}],desc:"+10 ft speed. Dash ignores difficult terrain; no opportunity attacks from creatures you attacked."},
 {name:"Moderately Armored",ed:"any",book:"PHB",book24:"XPHB",choose:{abl:["str","dex"]},desc:"+1 Strength or Dexterity. Gain medium armor & shield proficiency."},
 {name:"Observant",ed:"any",book:"PHB",book24:"XPHB",choose:{abl:["int","wis"]},fx:[{t:"passive",v:5}],desc:"+1 Int or Wis. +5 to passive Perception and passive Investigation; read lips."},
 {name:"Polearm Master",ed:"any",book:"PHB",book24:"XPHB",desc:"Bonus-action butt-end attack (d4) with glaive/halberd/quarterstaff; opportunity attacks when creatures enter reach."},
 {name:"Resilient",ed:"any",book:"PHB",book24:"XPHB",choose:{resilient:true},desc:"+1 to a chosen ability score and gain saving-throw proficiency with it."},
 {name:"Ritual Caster",ed:"any",book:"PHB",book24:"XPHB",desc:"Learn rituals from a chosen class and cast them from a ritual book."},
 {name:"Savage Attacker",ed:"any",book:"PHB",book24:"XPHB",srd24:true,desc:"Once per turn, reroll a melee weapon's damage dice and use either result."},
 {name:"Sentinel",ed:"any",book:"PHB",book24:"XPHB",desc:"Opportunity attacks stop movement; hit creatures that attack your allies; ignore Disengage."},
 {name:"Sharpshooter",ed:"any",book:"PHB",book24:"XPHB",desc:"No disadvantage at long range; ignore half/three-quarters cover (2014: optional −5/+10; 2024: +1 Dex)."},
 {name:"Shield Master",ed:"any",book:"PHB",book24:"XPHB",desc:"Bonus-action shove with shield; add shield AC to Dex saves vs single-target effects; negate damage on success."},
 {name:"Skilled",ed:"any",book:"PHB",book24:"XPHB",srd24:true,choose:{skills:3},desc:"Gain proficiency in any three skills."},
 {name:"Skulker",ed:"any",book:"PHB",book24:"XPHB",desc:"Hide when lightly obscured; missing with a ranged attack doesn't reveal you; dim light doesn't impose disadvantage on Perception."},
 {name:"Spell Sniper",ed:"any",book:"PHB",book24:"XPHB",desc:"Double spell attack range; ignore half/three-quarters cover; learn an attack cantrip."},
 {name:"Tavern Brawler",ed:"any",book:"PHB",book24:"XPHB",choose:{abl:["str","con"]},desc:"+1 Str or Con. Improved unarmed strikes; proficiency with improvised weapons; bonus-action grapple after hitting."},
 {name:"Tough",ed:"any",book:"PHB",book24:"XPHB",fx:[{t:"hpmax",v:"2*level"}],desc:"Your hit point maximum increases by 2 per character level (now and each level after)."},
 {name:"War Caster",ed:"any",book:"PHB",book24:"XPHB",desc:"Advantage on concentration saves; somatic components with hands full; cast a spell as an opportunity attack (2024: +1 Int/Wis/Cha)."},
 {name:"Weapon Master",ed:"any",book:"PHB",book24:"XPHB",choose:{abl:["str","dex"]},desc:"+1 Strength or Dexterity. Gain proficiency with four weapons of your choice (2024: weapon mastery)."}];
/* Backgrounds (2014 skill grants + feature name, summarized); book = source, srd = in the free SRD */
const BACKGROUNDS=[
 {name:"Acolyte",book:"PHB",srd:true,skills:["insight","religion"],feature:"Shelter of the Faithful",desc:"Two languages. You command respect at temples of your faith: free healing, care and support from those who share it."},
 {name:"Charlatan",book:"PHB",skills:["deception","sleight"],feature:"False Identity",desc:"Disguise kit & forgery kit. You maintain a second identity, with documentation and disguises to match."},
 {name:"Criminal",book:"PHB",skills:["deception","stealth"],feature:"Criminal Contact",desc:"One gaming set, thieves' tools. You have a reliable contact in the criminal underworld."},
 {name:"Entertainer",book:"PHB",skills:["acrobatics","performance"],feature:"By Popular Demand",desc:"Disguise kit, one musical instrument. You can always find a place to perform for free lodging and food."},
 {name:"Folk Hero",book:"PHB",skills:["animal","survival"],feature:"Rustic Hospitality",desc:"One artisan's tools, vehicles (land). Common folk shelter and hide you."},
 {name:"Guild Artisan",book:"PHB",skills:["insight","persuasion"],feature:"Guild Membership",desc:"One artisan's tools, one language. Your guild offers lodging, legal aid and connections."},
 {name:"Hermit",book:"PHB",skills:["medicine","religion"],feature:"Discovery",desc:"Herbalism kit, one language. Your seclusion gave you a unique and powerful discovery."},
 {name:"Noble",book:"PHB",skills:["history","persuasion"],feature:"Position of Privilege",desc:"One gaming set, one language. High society treats you as one of its own."},
 {name:"Outlander",book:"PHB",skills:["athletics","survival"],feature:"Wanderer",desc:"One musical instrument, one language. Excellent memory for geography; you can find food and water for six people daily."},
 {name:"Sage",book:"PHB",skills:["arcana","history"],feature:"Researcher",desc:"Two languages. When you don't know a piece of lore, you know where to find it."},
 {name:"Sailor",book:"PHB",skills:["athletics","perception"],feature:"Ship's Passage",desc:"Navigator's tools, vehicles (water). Free sea passage for you and companions."},
 {name:"Soldier",book:"PHB",skills:["athletics","intimidation"],feature:"Military Rank",desc:"One gaming set, vehicles (land). Soldiers of your former organization recognize your rank."},
 {name:"Urchin",book:"PHB",skills:["sleight","stealth"],feature:"City Secrets",desc:"Disguise kit, thieves' tools. You can travel through cities twice as fast using hidden ways."}];
