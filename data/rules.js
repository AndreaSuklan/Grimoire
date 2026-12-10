/* Grimoire data — Core rules tables: abilities, skills, conditions, damage types, classes, hit dice, proficiencies, uses formulas, slot and XP tables, gear, masteries, point buy.
   Plain data, loaded by index.html before the app script (order matters: see the <script> tags). */
"use strict";
const ABILITIES=["str","dex","con","int","wis","cha"];
const ABL_NAMES={str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",cha:"Charisma"};
const SKILLS=[
 ["acrobatics","Acrobatics","dex"],["animal","Animal Handling","wis"],["arcana","Arcana","int"],
 ["athletics","Athletics","str"],["deception","Deception","cha"],["history","History","int"],
 ["insight","Insight","wis"],["intimidation","Intimidation","cha"],["investigation","Investigation","int"],
 ["medicine","Medicine","wis"],["nature","Nature","int"],["perception","Perception","wis"],
 ["performance","Performance","cha"],["persuasion","Persuasion","cha"],["religion","Religion","int"],
 ["sleight","Sleight of Hand","dex"],["stealth","Stealth","dex"],["survival","Survival","wis"]];
const CONDITIONS=["Blinded","Charmed","Deafened","Frightened","Grappled","Incapacitated","Invisible","Paralyzed","Petrified","Poisoned","Prone","Restrained","Stunned","Unconscious"];
const DMG_TYPES=["acid","bludgeoning","cold","fire","force","lightning","necrotic","piercing","poison","psychic","radiant","slashing","thunder"];
const DEF_STATES={resist:["Resistant","var(--green)"],immune:["Immune","var(--gold)"],vuln:["Vulnerable","var(--red)"]};
const CLASSES=["Artificer","Barbarian","Bard","Cleric","Druid","Fighter","Monk","Paladin","Ranger","Rogue","Sorcerer","Warlock","Wizard","Other"];
const HIT_DIE={Barbarian:"d12",Fighter:"d10",Paladin:"d10",Ranger:"d10",Artificer:"d8",Bard:"d8",Cleric:"d8",Druid:"d8",Monk:"d8",Rogue:"d8",Warlock:"d8",Sorcerer:"d6",Wizard:"d6",Other:"d8"};
const EDITIONS={"2014":"5e (2014)","2024":"5e (2024)"};
const SAVE_PROFS={Barbarian:["str","con"],Bard:["dex","cha"],Cleric:["wis","cha"],Druid:["int","wis"],Fighter:["str","con"],Monk:["str","dex"],Paladin:["wis","cha"],Ranger:["str","dex"],Rogue:["dex","int"],Sorcerer:["con","cha"],Warlock:["wis","cha"],Wizard:["int","wis"],Artificer:["con","int"]};
const CASTER_KIND={Bard:"full",Cleric:"full",Druid:"full",Sorcerer:"full",Wizard:"full",Paladin:"half",Ranger:"half",Artificer:"half",Warlock:"pact"};
const CLASS_PROFS={
 Barbarian:{armor:"Light armor, medium armor, shields",weapons:"Simple & martial weapons",tools:""},
 Bard:{armor:"Light armor",weapons:"Simple weapons",tools:"Three musical instruments"},
 Cleric:{armor:"Light armor, medium armor, shields",weapons:"Simple weapons",tools:""},
 Druid:{armor:"Light armor, medium armor, shields (nonmetal)",weapons:"Simple weapons",tools:"Herbalism kit"},
 Fighter:{armor:"All armor, shields",weapons:"Simple & martial weapons",tools:""},
 Monk:{armor:"None",weapons:"Simple weapons, shortswords / martial weapons with Light property",tools:"One artisan's tools or musical instrument"},
 Paladin:{armor:"All armor, shields",weapons:"Simple & martial weapons",tools:""},
 Ranger:{armor:"Light armor, medium armor, shields",weapons:"Simple & martial weapons",tools:""},
 Rogue:{armor:"Light armor",weapons:"Simple weapons, hand crossbows, longswords, rapiers, shortswords / martial weapons with Finesse or Light",tools:"Thieves' tools"},
 Sorcerer:{armor:"None",weapons:"Simple weapons",tools:""},
 Warlock:{armor:"Light armor",weapons:"Simple weapons",tools:""},
 Wizard:{armor:"None",weapons:"Simple weapons",tools:""}};
/* Known auto-calculated uses (formulas use: prof, level, str…cha modifiers) */
const KNOWN_USES={
 "Rage":{uses:"barbarian>=17?6:barbarian>=12?5:barbarian>=6?4:barbarian>=3?3:2",recharge:"long"},
 "Bardic Inspiration":{uses:"max(1,cha)",recharge:"long"},
 "Channel Divinity":{uses:"level>=18?3:level>=6?2:1",recharge:"short"},
 "Wild Shape":{uses:"2",recharge:"short"},
 "Second Wind":{uses:"1",recharge:"short"},
 "Action Surge":{uses:"fighter>=17?2:1",recharge:"short"},
 "Indomitable":{uses:"fighter>=17?3:fighter>=13?2:1",recharge:"long"},
 "Divine Sense":{uses:"1+cha",recharge:"long"},
 "Lay on Hands":{uses:"paladin*5",recharge:"long"},
 "Arcane Recovery":{uses:"1",recharge:"long"},
 "Natural Recovery":{uses:"1",recharge:"long"},
 "Stroke of Luck":{uses:"1",recharge:"short"},
 "Portent":{uses:"wizard>=14?3:2",recharge:"long"},
 "Magic Awareness":{uses:"prof",recharge:"long"}};
const CLASS_SKILL_CHOICES={
 Barbarian:{n:2,from:["animal","athletics","intimidation","nature","perception","survival"]},
 Bard:{n:3,from:"any"},
 Cleric:{n:2,from:["history","insight","medicine","persuasion","religion"]},
 Druid:{n:2,from:["arcana","animal","insight","medicine","nature","perception","religion","survival"]},
 Fighter:{n:2,from:["acrobatics","animal","athletics","history","insight","intimidation","perception","persuasion","survival"]},
 Monk:{n:2,from:["acrobatics","athletics","history","insight","religion","stealth"]},
 Paladin:{n:2,from:["athletics","insight","intimidation","medicine","persuasion","religion"]},
 Ranger:{n:3,from:["animal","athletics","insight","investigation","nature","perception","stealth","survival"]},
 Rogue:{n:4,from:["acrobatics","athletics","deception","insight","intimidation","investigation","perception","performance","persuasion","sleight","stealth"]},
 Sorcerer:{n:2,from:["arcana","deception","insight","intimidation","persuasion","religion"]},
 Warlock:{n:2,from:["arcana","deception","history","intimidation","investigation","nature","religion"]},
 Wizard:{n:2,from:["arcana","history","insight","investigation","medicine","religion"]}};
const FULL_CASTER_SLOTS={1:[2],2:[3],3:[4,2],4:[4,3],5:[4,3,2],6:[4,3,3],7:[4,3,3,1],8:[4,3,3,2],9:[4,3,3,3,1],10:[4,3,3,3,2],11:[4,3,3,3,2,1],12:[4,3,3,3,2,1],13:[4,3,3,3,2,1,1],14:[4,3,3,3,2,1,1],15:[4,3,3,3,2,1,1,1],16:[4,3,3,3,2,1,1,1],17:[4,3,3,3,2,1,1,1,1],18:[4,3,3,3,3,1,1,1,1],19:[4,3,3,3,3,2,1,1,1],20:[4,3,3,3,3,2,2,1,1]};
const XP_THRESHOLDS=[0,300,900,2700,6500,14000,23000,34000,48000,64000,85000,100000,120000,140000,165000,195000,225000,265000,305000,355000];
const AVATAR_COLORS=["#a06cd5","#e35d6a","#5dc98a","#5da9e3","#e0b45c","#d569b0","#6cd5c4","#e08a5c"];
/* Common adventuring gear: [name, cost, weight lb] */
const GEAR=[["Abacus","2 gp",2],["Acid (vial)","25 gp",1],["Alchemist's fire (flask)","50 gp",1],["Arrows (20)","1 gp",1],["Antitoxin (vial)","50 gp",0],["Backpack","2 gp",5],["Ball bearings (bag of 1,000)","1 gp",2],["Bedroll","1 gp",7],["Bell","1 gp",0],["Blanket","5 sp",3],["Bolts, crossbow (20)","1 gp",1.5],["Book","25 gp",5],["Bottle, glass","2 gp",2],["Caltrops (bag of 20)","1 gp",2],["Candle","1 cp",0],["Chain (10 feet)","5 gp",10],["Chalk (1 piece)","1 cp",0],["Climber's kit","25 gp",12],["Clothes, common","5 sp",3],["Clothes, fine","15 gp",6],["Clothes, traveler's","2 gp",4],["Component pouch","25 gp",2],["Crowbar","2 gp",5],["Flask or tankard","2 cp",1],["Grappling hook","2 gp",4],["Hammer","1 gp",3],["Healer's kit","5 gp",3],["Holy symbol","5 gp",1],["Holy water (flask)","25 gp",1],["Hourglass","25 gp",1],["Ink (1 ounce bottle)","10 gp",0],["Ink pen","2 cp",0],["Lantern, bullseye","10 gp",2],["Lantern, hooded","5 gp",2],["Lock","10 gp",1],["Magnifying glass","100 gp",0],["Manacles","2 gp",6],["Mess kit","2 sp",1],["Mirror, steel","5 gp",0.5],["Oil (flask)","1 sp",1],["Paper (one sheet)","2 sp",0],["Parchment (one sheet)","1 sp",0],["Perfume (vial)","5 gp",0],["Piton","5 cp",0.25],["Poison, basic (vial)","100 gp",0],["Pole (10-foot)","5 cp",7],["Pot, iron","2 gp",10],["Potion of healing","50 gp",0.5],["Pouch","5 sp",1],["Quiver","1 gp",1],["Rations (1 day)","5 sp",2],["Rope, hempen (50 feet)","1 gp",10],["Rope, silk (50 feet)","10 gp",5],["Sack","1 cp",0.5],["Shovel","2 gp",5],["Signal whistle","5 cp",0],["Spellbook","50 gp",3],["Spikes, iron (10)","1 gp",5],["Spyglass","1,000 gp",1],["Tent, two-person","2 gp",20],["Thieves' tools","25 gp",1],["Tinderbox","5 sp",1],["Torch","1 cp",1],["Waterskin","2 sp",5],["Whetstone","1 cp",1]];
/* ---- effect targets ("Applies to") ----
   e.on narrows an effect to: the item that carries it ({k:"self"}), one inventory item ({k:"item",id}), one spell
   ({k:"spell",name}), a school ({k:"school",v}), cantrips ({k:"cantrip"}), or — on a buff — something you pick when
   you switch it on ({k:"ask",what:"weapon"|"armor"|"spell"}, stored in c.buffTargets[buff name]). No e.on = everything.
   Attack-type targets (to hit, damage, spell DC for that spell) are matched against the attack; any other target
   with an item scope counts while that item is equipped (and attuned if it needs it). */
/* Where damage comes from, for defenses that only work against some sources ("nonmagical attacks", "spells") */
const DMG_SOURCES={nonmagical:"nonmagical attacks",spell:"spells"};
const SCHOOLS=["abjuration","conjuration","divination","enchantment","evocation","illusion","necromancy","transmutation"];
const ASK_WHAT={weapon:"weapon",armor:"armor or shield",spell:"spell"};
/* Condition rules (SRD, condensed) */
const CONDITION_TEXT={
 Blinded:"You can't see and automatically fail checks that require sight. Attack rolls against you have advantage; your attack rolls have disadvantage.",
 Charmed:"You can't attack the charmer or target them with harmful abilities or magic. The charmer has advantage on ability checks to interact socially with you.",
 Deafened:"You can't hear and automatically fail checks that require hearing.",
 Frightened:"Disadvantage on ability checks and attack rolls while the source of fear is in sight. You can't willingly move closer to it.",
 Grappled:"Your speed is 0. Ends if the grappler is incapacitated or you're moved out of its reach.",
 Incapacitated:"You can't take actions or reactions.",
 Invisible:"You can't be seen without magic or special senses (you're heavily obscured). Attacks against you have disadvantage; your attacks have advantage.",
 Paralyzed:"Incapacitated; you can't move or speak. Auto-fail Strength and Dexterity saves. Attacks against you have advantage; hits from within 5 ft are critical hits.",
 Petrified:"Transformed to stone: incapacitated, unaware, weight ×10. Attacks against you have advantage; auto-fail Str/Dex saves; resistance to all damage; immune to poison and disease.",
 Poisoned:"Disadvantage on attack rolls and ability checks.",
 Prone:"You can only crawl until you stand up (costs half your movement). Your attacks have disadvantage. Melee attacks against you have advantage; ranged have disadvantage.",
 Restrained:"Your speed is 0. Attacks against you have advantage; your attacks have disadvantage. Disadvantage on Dexterity saves.",
 Stunned:"Incapacitated; can't move; can barely speak. Auto-fail Strength and Dexterity saves. Attacks against you have advantage.",
 Unconscious:"Incapacitated, prone, unaware; you drop what you're holding. Auto-fail Str/Dex saves. Attacks against you have advantage; hits from within 5 ft are critical hits."};
const EXHAUSTION_TEXT="2014 — 1: disadvantage on ability checks · 2: speed halved · 3: disadvantage on attack rolls & saving throws · 4: hit point maximum halved · 5: speed reduced to 0 · 6: death. These are conditions, not numbers, so Grimoire warns you at roll time instead of changing the total.\n2024 — every d20 test is reduced by 2 per level and your speed by 5 ft per level (6: death). Your DCs are NOT affected. Grimoire applies this automatically — tap any modifier to see it in the breakdown.";
/* 2024 Weapon Masteries */
const MASTERIES={
 Cleave:"On a melee hit, make one extra attack against a second creature within 5 ft of the first (no ability modifier to the damage). Once per turn.",
 Graze:"If your attack misses, the target still takes damage equal to your ability modifier (no other bonuses).",
 Nick:"The extra attack of the Light property is made as part of the Attack action instead of a bonus action. Once per turn.",
 Push:"On a hit, push the target (Large or smaller) up to 10 feet straight away from you.",
 Sap:"On a hit, the target has disadvantage on its next attack roll before the start of your next turn.",
 Slow:"On a hit, reduce the target's speed by 10 feet until the start of your next turn.",
 Topple:"On a hit, the target must succeed on a Constitution save (DC 8 + your ability mod + prof) or fall prone.",
 Vex:"On a hit, you have advantage on your next attack roll against that target before the end of your next turn."};
/* Point buy & standard array */
const POINT_COSTS={8:0,9:1,10:2,11:3,12:4,13:5,14:7,15:9};
const STD_ARRAY=[15,14,13,12,10,8];
/* ASI levels per class (defaults [4,8,12,16,19]) */
const ASI_LEVELS={Fighter:[4,6,8,12,14,16,19],Rogue:[4,8,10,12,16,19]};
const ASI_DEFAULT=[4,8,12,16,19];
/* Eldritch Invocations a Warlock knows, by Warlock level (index 0 = level 1) */
const INVOCATIONS_KNOWN={"2014":[0,2,2,2,3,3,4,4,5,5,5,6,6,6,7,7,7,8,8,8],"2024":[1,3,3,3,5,5,6,6,7,7,7,8,8,8,9,9,9,10,10,10]};
/* Spells known / cantrips known (2014 tables; used as suggestion for 2024) — index = class level */
const SPELLS_KNOWN={
 Bard:[0,4,5,6,7,8,9,10,11,12,14,15,15,16,18,19,19,20,22,22,22],
 Sorcerer:[0,2,3,4,5,6,7,8,9,10,11,12,12,13,13,14,14,15,15,15,15],
 Warlock:[0,2,3,4,5,6,7,8,9,10,10,11,11,12,12,13,13,14,14,15,15],
 Ranger:[0,0,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11]};
