#!/usr/bin/env node
/* Dev-only: builds data/origins.js (races/species, backgrounds, feats) from a 5etools-src checkout.
   Never loaded by the app. Usage: node tools/build-origins.js <path to 5etools-src/data>
   Kept: names, books, editions and game mechanics (ability increases, size, speed, skills, resistances,
   spells, prerequisites, uses). Rules text only for entries in the free SRD (5.1 for 2014, 5.2 for 2024,
   CC-BY-4.0); everything else gets a 📖 link in the app instead. Hand-made parts (automation that the data
   can't express, the homebrew Frost Giant) live in CURATED below, so rerunning the script keeps them. */
"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm");
const dir=process.argv[2];
if(!dir){console.error("usage: node tools/build-origins.js <5etools-src/data>");process.exit(1);}
const read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),"utf8"));
const ctx={};vm.createContext(ctx);
for(const f of ["rules.js","sources.js","links-5etools.js"])
  vm.runInContext(fs.readFileSync(path.join(__dirname,"..","data",f),"utf8").replace(/^const /gm,"var "),ctx);
const SOURCES=ctx.SOURCES;
const SPELL=new Map();Object.values(ctx.SPELL_SOURCES_5ET).forEach(s=>s.split("|").forEach(n=>SPELL.set(n.toLowerCase(),n)));
const spellName=s=>{const k=String(s).split("|")[0].split("#")[0].trim().toLowerCase();return SPELL.get(k)||k.replace(/\b\w/g,m=>m.toUpperCase());};
const SKILL=new Map(ctx.SKILLS.map(([k,n])=>[n.toLowerCase(),k]));
const ABL=["str","dex","con","int","wis","cha"];
const SIZE={T:"Tiny",S:"Small",M:"Medium",L:"Large",H:"Huge",G:"Gargantuan"};
const clone=o=>JSON.parse(JSON.stringify(o));
const plain=s=>String(s).replace(/\{@\w+ ([^}|]*)(\|[^}]*)?\}/g,"$1").replace(/\{@\w+\}/g,"");
function text(e){if(typeof e==="string")return plain(e);if(!e||typeof e!=="object")return "";
  if(Array.isArray(e))return e.map(text).filter(Boolean).join("\n");
  if(e.type==="list")return (e.items||[]).map(i=>"• "+text(i)).join("\n");
  if(e.type==="table")return (e.rows||[]).map(r=>r.map(text).join(" — ")).join("\n");
  if(e.type==="item")return (e.name?e.name+" ":"")+text(e.entry||e.entries);
  const body=text(e.entries||e.entry||[]);return e.name?e.name+". "+body:body;}
const edOf=x=>x.edition==="one"?"2024":x.edition==="classic"?"2014":((SOURCES[x.source]||{}).ed==="2024"?"2024":"2014");
const srdOf=(x,ed)=>!!(ed==="2024"?x.srd52:x.srd);

/* ---- 5etools copies and modifications (only what these files use) ---- */
function applyMod(o,mod){
  for(const [key,ops] of Object.entries(mod||{})){
    for(const op of [].concat(ops)){
      if(key==="*"||op.mode==="replaceTxt"){ /* text replacement everywhere */
        const re=new RegExp(op.replace,op.flags||"g");
        const walk=v=>typeof v==="string"?v.replace(re,op.with):Array.isArray(v)?v.map(walk):v&&typeof v==="object"?Object.fromEntries(Object.entries(v).map(([k,w])=>[k,walk(w)])):v;
        if(key==="*")Object.assign(o,walk(o));else o[key]=walk(o[key]);continue;}
      const arr=o[key]=Array.isArray(o[key])?o[key]:[];const items=[].concat(op.items||[]);
      const idx=n=>arr.findIndex(e=>e&&e.name===n);
      if(op.mode==="appendArr")arr.push(...items);
      else if(op.mode==="prependArr")arr.unshift(...items);
      else if(op.mode==="insertArr")arr.splice(op.index||0,0,...items);
      else if(op.mode==="replaceArr"){const i=typeof op.replace==="object"?op.replace.index:idx(op.replace);if(i>=0)arr.splice(i,1,...items);}
      else if(op.mode==="removeArr"){for(const n of [].concat(op.names||[])){const i=idx(n);if(i>=0)arr.splice(i,1);}
        for(const it of [].concat(op.items||[])){const i=arr.indexOf(it);if(i>=0)arr.splice(i,1);}}}}
  return o;}
const NOCOPY=["_copy","_versions","srd","srd52","basicRules","basicRules2024","reprintedAs","otherSources","page","hasFluff","hasFluffImages","soundClip","edition"];
function resolveCopies(list){const key=x=>x.name+"|"+x.source,map=new Map(list.map(x=>[key(x).toLowerCase(),x]));
  const done=new Map();
  const res=x=>{const k=key(x);if(done.has(k))return done.get(k);
    if(!x._copy){done.set(k,x);return x;}
    const b=map.get((x._copy.name+"|"+x._copy.source).toLowerCase());
    const base=b?clone(res(b)):{};NOCOPY.forEach(f=>delete base[f]);
    const o=Object.assign(base,clone(x));delete o._copy;applyMod(o,x._copy._mod);done.set(k,o);return o;};
  return list.map(res);}

/* ---- shared mechanics ---- */
function abilityOf(arr){ /* first option only: {asi:{con:2}, choose:{from,count,amount}} */
  const a=(arr||[])[0];if(!a)return {};const out={};
  ABL.forEach(k=>{if(a[k])(out.asi=out.asi||{})[k]=a[k];});
  if(a.choose){const ch=a.choose;
    if(ch.weighted)out.weighted={from:ch.weighted.from,weights:ch.weighted.weights};
    else out.choose={from:ch.from||ABL,count:ch.count||1,amount:ch.amount||1};}
  if(a.max)out.max=a.max;
  return out;}
function skillsOf(arr){const out={};
  for(const s of arr||[]){for(const [k,v] of Object.entries(s)){
    if(k==="any")out.any=(out.any||0)+v;
    else if(k==="choose")out.choose={from:(v.from||[]).map(n=>SKILL.get(n)).filter(Boolean),count:v.count||1};
    else if(v===true&&SKILL.get(k))(out.fixed=out.fixed||[]).push(SKILL.get(k));}
    break;} /* first option only */
  return out;}
function spellsOf(arr){ /* level-1 spells to grant, later ones as a note, choices as a note */
  const now=new Set(),later=[],choice=[];const a=(arr||[])[0];if(!a)return null;
  if(arr.length>1)return {now:[],later:[],choice:["your spells from one of "+arr.length+" options (see 📖)"]};
  const take=(lv,v)=>{if(typeof v==="string"){if(/^[a-z]/i.test(v)&&!v.includes("="))(+lv<=1?now.add(spellName(v)):later.push([+lv,spellName(v)]));}
    else if(Array.isArray(v))v.forEach(w=>take(lv,w));
    else if(v&&typeof v==="object"){if(v.choose&&typeof v.choose==="string"){const m=/level=(\d)/.exec(v.choose),cl=/class=(\w+)/.exec(v.choose);
        choice.push((v.count>1?v.count+" ":"one ")+(cl?cl[1]+" ":"")+(m&&m[1]==="0"?"cantrip":"spell"+(m?" of level "+m[1]:""))+(v.count>1?"s":""));}
      else Object.values(v).forEach(w=>take(lv,w));}};
  for(const kind of ["known","innate","prepared","expanded"])for(const [lv,v] of Object.entries(a[kind]||{}))take(lv.replace(/\D.*/,"")||1,v);
  if(!now.size&&!later.length&&!choice.length)return null;
  later.sort((x,y)=>x[0]-y[0]);
  return {now:[...now],later,choice};}
const spellNote=s=>[s.now.length?"Spells: "+s.now.join(", ")+".":"",
  s.later.length?s.later.map(([l,n])=>"Character level "+l+": "+n).join("; ")+".":"",
  s.choice.length?"Choose "+s.choice.join(", ")+".":""].filter(Boolean).join(" ");

/* ---- automation the data can't express (trait / feat names; "Name|2024" for one edition only) ---- */
const CURATED={
 trait:{
  "Dwarven Toughness":{fx:[{t:"hpmax",v:"level"}]},
  "Breath Weapon":{uses:1,recharge:"short",kind:"action"},
  "Breath Weapon|2024":{uses:"prof",recharge:"long",kind:"action"},
  "Relentless Endurance":{uses:1,recharge:"long",kind:"passive"},
  "Healing Hands":{uses:1,recharge:"long",kind:"action"},
  "Stone's Endurance":{uses:1,recharge:"short",kind:"reaction"},
  "Stone's Endurance|2024":{uses:"prof",recharge:"long",kind:"reaction"},
  "Large Form|2024":{uses:1,recharge:"long",kind:"bonus"},
  "Versatile|2024":{feat:"O"},   /* 2024 Human: an origin feat */
  "Feat|2014":{feat:"any"}},     /* Variant Human, Custom Lineage: a feat */
 race:{ /* whole-race extras, by "name|book" */
  "Dragonborn|PHB":{choose:{dragon:true}}},
 feat:{
  "Alert|2014":{fx:[{t:"init",v:5}]},
  "Alert|2024":{fx:[{t:"init",v:"prof"}]},
  "Tough":{fx:[{t:"hpmax",v:"2*level"}]},
  "Mobile|2014":{fx:[{t:"speed",v:10}]},
  "Speedy|2024":{fx:[{t:"speed",v:10}]},
  "Observant|2014":{fx:[{t:"passive",v:5}]},
  "Lucky|2014":{uses:3,recharge:"long"},
  "Lucky|2024":{uses:"prof",recharge:"long"},
  "Martial Adept":{uses:1,recharge:"short"},
  "Resilient":{resilient:true},
  "Eldritch Adept":{inv:1}}};
const cur=(kind,name,ed)=>CURATED[kind][name+"|"+ed]||CURATED[kind][name]||null;
/* the homebrew race the app always had */
const HOMEBREW_RACES=[
 {name:"Frost Giant",book:"HB",ed:"2014",size:"Large",speed:30,asi:{str:2,con:1},traits:[
  {name:"Giant Stature",desc:"You are Large. Your weapons and gear are sized for you; you occupy a 10-ft space and can wield oversized weapons at your DM's discretion."},
  {name:"Powerful Build",desc:"You count as one size larger when determining carrying capacity and the weight you can push, drag or lift (doubled in this app)."},
  {name:"Frost Resilience",desc:"You have resistance to cold damage.",fx:[{t:"resist.cold",v:1}]},
  {name:"Born of Ice",desc:"You are acclimated to extreme cold and ignore the drawbacks of frigid environments and high altitude."}]}];

/* ================= RACES ================= */
const R=read("races.json");
const races0=resolveCopies(R.race||[]);
const LORE=/^(age|alignment|size|speed|languages?|creature type|ability score (increase|increases)|height and weight|lineage traits?)$/i;
function mergeSub(race,sub){const o=clone(race);
  o.name=sub.name?race.name+" ("+sub.name+")":race.name;o.source=sub.source||race.source;
  ["srd","srd52","basicRules","reprintedAs"].forEach(k=>{delete o[k];if(sub[k]!==undefined)o[k]=sub[k];});
  const ow=sub.overwrite||{};
  for(const [k,v] of Object.entries(sub)){
    if(["name","source","raceName","raceSource","entries","overwrite","page","srd","srd52","basicRules","reprintedAs","_copy","_versions","hasFluff","hasFluffImages"].includes(k))continue;
    if(ow[k]||o[k]===undefined)o[k]=clone(v);
    else if(k==="ability"&&Array.isArray(o[k])&&Array.isArray(v))o[k]=[Object.assign({},o[k][0]||{},v[0]||{})];
    else if(Array.isArray(o[k])&&Array.isArray(v))o[k]=[...o[k],...clone(v)];
    else o[k]=clone(v);}
  o.entries=clone(race.entries||[]);
  for(const e of sub.entries||[]){const w=e&&e.data&&e.data.overwrite;
    const i=w?o.entries.findIndex(x=>x&&x.name===w):-1;if(i>=0)o.entries[i]=e;else o.entries.push(e);}
  return o;}
const raceList=[];
for(const r of races0){
  const subs=(R.subrace||[]).filter(s=>s.raceName===r.name&&s.raceSource===r.source);
  if(subs.length)subs.forEach(s=>raceList.push({x:mergeSub(r,s),u:mergeSub(r,s).name}));
  else{const vers=(r._versions||[]).filter(v=>!v._abstract);
    if(vers.length)vers.forEach(v=>{const o=Object.assign(clone(r),clone(v));delete o._versions;delete o._mod;applyMod(o,v._mod);
      const [base,tail]=String(v.name).split(/;\s*/);o.name=tail?(/\)$/.test(r.name)?r.name.replace(/\)$/,"; "+tail+")"):r.name+" ("+tail+")"):v.name;
      if(/^variant$/i.test(base))o.name=r.name+" ("+tail+")";
      o.source=v.source||r.source;raceList.push({x:o,u:r.name});});
    else raceList.push({x:r,u:r.name});}}
function raceEntry({x,u}){
  if(!SOURCES[x.source])return null;
  const ed=edOf(x),srd=srdOf(x,ed);
  const o={name:x.name,book:x.source,ed};if(srd)o.srd=true;if(u!==x.name)o.u=u;
  const sz=(x.size||[]).map(s=>SIZE[s]).filter(Boolean);if(sz.length)o.size=sz.length>1?sz:sz[0];
  const sp=typeof x.speed==="number"?{walk:x.speed}:x.speed||{};if(sp.walk)o.speed=sp.walk;
  const ab=abilityOf(x.ability);if(ab.asi)o.asi=ab.asi;
  if(ab.choose&&!x.lineage)o.choose={...(o.choose||{}),abl:ab.choose};
  if(x.lineage)o.choose={...(o.choose||{}),lineage:true}; /* Tasha's/MPMM style: +2 and +1 (or three +1) where you like */
  const sk=skillsOf(x.skillProficiencies);if(sk.fixed)o.skills=sk.fixed;
  if(sk.choose)o.choose={...(o.choose||{}),skills:sk.choose};if(sk.any)o.choose={...(o.choose||{}),skills:{from:[],count:sk.any}};
  const rc=(x.resist||[]).find(v=>v&&v.choose);if(rc)o.choose={...(o.choose||{}),resist:rc.choose.from};
  const extra=cur("race",x.name+"|"+x.source,"");if(extra){Object.assign(o.choose=o.choose||{},extra.choose);if(extra.choose.dragon)delete o.choose.resist;}
  /* traits: the named entries that are rules, with their mechanics */
  const traits=(x.entries||[]).filter(e=>e&&typeof e==="object"&&e.name&&!LORE.test(e.name)).map(e=>{
    const t={name:e.name.replace(/\s*\((Abyssal|Chthonic|Infernal|Cloud|Fire|Frost|Hill|Stone|Storm)\)$/,m=>m)},tx=text(e.entries||[]).toLowerCase();
    if(srd)t.desc=text(e.entries||[]);
    t._tx=tx;return t;});
  const find=re=>traits.find(t=>re.test(t._tx));
  const note=(t,s)=>{t.m=(t.m?t.m+" ":"")+s;};
  const addFx=(re,fx,label,fallback)=>{let t=find(re);if(!t){t=traits.find(z=>z.name===fallback);if(!t)traits.push(t={name:fallback,_tx:""});}
    (t.fx=t.fx||[]).push(fx);note(t,label);};
  for(const d of (x.resist||[]).filter(v=>typeof v==="string"&&ctx.DMG_TYPES.includes(v)))addFx(new RegExp("resistance[^.]*"+d+"|"+d+"[^.]*resistance"),{t:"resist."+d,v:1},"Resistance: "+d+".","Damage Resistance");
  for(const d of (x.immune||[]).filter(v=>typeof v==="string"&&ctx.DMG_TYPES.includes(v)))addFx(new RegExp("immun[^.]*"+d),{t:"immune."+d,v:1},"Immunity: "+d+".","Damage Immunity");
  for(const d of (x.vulnerable||[]).filter(v=>typeof v==="string"&&ctx.DMG_TYPES.includes(v)))addFx(new RegExp("vulnerab[^.]*"+d),{t:"vuln."+d,v:1},"Vulnerability: "+d+".","Damage Vulnerability");
  for(const d of (x.conditionImmune||[]).filter(v=>typeof v==="string")){const C=ctx.CONDITIONS.find(c=>c.toLowerCase()===d);
    if(C)addFx(new RegExp("immun[^.]*"+d+"|can't be "+d),{t:"condimm."+C,v:1},"Immune to "+d+".","Condition Immunity");
    else{const t=find(new RegExp(d))||traits[0];if(t)note(t,"Immune to "+d+".");}}
  if(x.darkvision){const t=traits.find(z=>/darkvision/i.test(z.name))||find(/darkvision/);if(t)note(t,"Darkvision "+x.darkvision+" ft.");else traits.unshift({name:"Darkvision",m:"Darkvision "+x.darkvision+" ft.",_tx:""});}
  for(const k of o.skills||[]){const n=ctx.SKILLS.find(s=>s[0]===k)[1];const t=find(new RegExp(n.toLowerCase()));if(t)note(t,"Proficiency: "+n+".");}
  const sp1=spellsOf(x.additionalSpells);
  if(sp1){const first=sp1.now[0]||(sp1.later[0]||[])[1]||"";
    const has=first?new RegExp("\\b"+first.toLowerCase().replace(/[^a-z ]/g,".")+"\\b"):null,magic=/magic|legacy|spell|cantrip|lineage|heritage|bearer|ancestry/i;
    let t=traits.find(z=>magic.test(z.name)&&(!has||has.test(z._tx)))||(has&&traits.find(z=>has.test(z._tx)&&!/darkvision/i.test(z.name)))||traits.find(z=>magic.test(z.name));
    if(!t)traits.push(t={name:"Innate Spellcasting",_tx:""});
    if(sp1.now.length)t.spells=[...new Set([...(t.spells||[]),...sp1.now])];note(t,spellNote(sp1));}
  const extraSpd=Object.entries(sp).filter(([k])=>k!=="walk").map(([k,v])=>({fly:"Flying",swim:"Swimming",climb:"Climbing",burrow:"Burrowing"}[k]||k)+" speed "+(v===true?"equal to your walking speed":v+" ft"));
  if(extraSpd.length){const t=traits.find(z=>/flight|swim|climb|amphibious|wings/i.test(z.name));if(t)note(t,extraSpd.join("; ")+".");else traits.push({name:"Speed",m:extraSpd.join("; ")+".",_tx:""});}
  for(const t of traits){const c=cur("trait",t.name,ed);if(c)Object.assign(t,clone(c));delete t._tx;}
  o.traits=traits;
  if(srd){const asiE=(x.entries||[]).find(e=>e&&e.name&&/^ability score/i.test(e.name));if(asiE)o.asiText=text(asiE.entries);}
  return o;}
const RACES=raceList.map(raceEntry).filter(Boolean);
/* reprints: an entry that 5etools says was reprinted in a book of the same edition is the older version */
function markReprints(list,src){const ed=new Map();src.forEach(x=>ed.set((x.name+"|"+x.source).toLowerCase(),edOf(x)));
  const re=new Map(src.map(x=>[(x.name+"|"+x.source).toLowerCase(),x.reprintedAs||[]]));
  list.forEach(o=>{const r=(re.get(((o.u||o.name)+"|"+o.book).toLowerCase())||re.get((o.name+"|"+o.book).toLowerCase())||[]).map(v=>String(typeof v==="string"?v:v.uid||"").toLowerCase());
    if(r.some(k=>{const t=ed.get(k);return t?t===o.ed:(SOURCES[(k.split("|")[1]||"").toUpperCase()]||{}).ed===o.ed;}))o.old=1;});}
markReprints(RACES,[...races0,...(R.subrace||[]).map(s=>({...s,name:s.name?s.raceName+" ("+s.name+")":s.raceName}))]);

/* ================= BACKGROUNDS ================= */
const bgs0=resolveCopies(read("backgrounds.json").background||[]);
const BACKGROUNDS=bgs0.map(x=>{if(!SOURCES[x.source])return null;
  const ed=edOf(x),srd=srdOf(x,ed);const o={name:x.name,book:x.source,ed};if(srd)o.srd=true;
  const sk=skillsOf(x.skillProficiencies);o.skills=sk.fixed||[];
  if(sk.choose)o.choose={skills:sk.choose};if(sk.any)o.choose={skills:{from:[],count:sk.any}};
  const tools=(x.toolProficiencies||[])[0];if(tools){const t=Object.entries(tools).map(([k,v])=>k==="choose"?"one of "+v.from.join(", "):k==="any"?v+" of your choice":v===true?k:"").filter(Boolean);if(t.length)o.tools=t.join(", ");}
  const langs=(x.languageProficiencies||[])[0];if(langs){const n=Object.entries(langs).map(([k,v])=>k==="anyStandard"||k==="any"?v+" of your choice":v===true?k.replace(/\b\w/g,m=>m.toUpperCase()):"").filter(Boolean);if(n.length)o.langs=n.join(", ");}
  if(ed==="2024"){const ab=abilityOf(x.ability);if(ab.weighted)o.abl=ab.weighted.from;
    const f=Object.keys((x.feats||[])[0]||{})[0];if(f){const [n,src]=f.split("|");o.feat=n.replace(/; (\w+)/,(m,w)=>" ("+w.charAt(0).toUpperCase()+w.slice(1)+")").replace(/(^|\s)\w/g,m=>m.toUpperCase());}}
  const fe=(x.entries||[]).find(e=>e&&e.data&&e.data.isFeature)||(x.entries||[]).find(e=>e&&/^feature:/i.test(e.name||""));
  if(fe)o.feature=String(fe.name).replace(/^feature:\s*/i,"");
  if(srd&&fe)o.desc=text(fe.entries||[]);
  const sp=spellsOf(x.additionalSpells);if(sp){if(sp.now.length)o.spells=sp.now;o.m=spellNote(sp);}
  return o;}).filter(Boolean);
markReprints(BACKGROUNDS,bgs0);

/* ================= FEATS ================= */
const ABN={str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",cha:"Charisma"};
function prereqText(pre){if(!pre||!pre.length)return "";
  return pre.map(p=>Object.entries(p).map(([k,v])=>{
    if(k==="level")return "level "+(v.level||v)+(v.class?" "+v.class.name:"");
    if(k==="ability")return v.map(a=>Object.entries(a).map(([s,n])=>ABN[s]+" "+n).join(" or ")).join(" or ");
    if(k==="race")return v.map(r=>r.displayEntry?plain(r.displayEntry):(r.name.replace(/\b\w/g,m=>m.toUpperCase())+(r.subrace?" ("+r.subrace+")":""))).join(" or ");
    if(k==="spellcasting"||k==="spellcasting2020")return "the ability to cast a spell";
    if(k==="spellcastingFeature")return "the Spellcasting feature";
    if(k==="spellcastingPrepared")return "the ability to prepare spells";
    if(k==="feat")return v.map(f=>f.split("|")[0].replace(/\b\w/g,m=>m.toUpperCase())).join(", ");
    if(k==="feature")return v.join(", ");
    if(k==="proficiency")return v.map(q=>Object.entries(q).map(([a,b])=>b+" "+a+" proficiency").join(", ")).join(" or ");
    if(k==="background")return v.map(b=>b.name).join(" or ")+" background";
    if(k==="other")return plain(v);
    if(k==="otherSummary")return plain(v.entrySummary||v.entry||"");
    if(k==="campaign")return v.join(" or ")+" campaign";
    if(k==="exclusiveFeatCategory"||k==="note")return "";
    return "";}).filter(Boolean).join(", ")).filter(Boolean).join("; or ");}
const FEATS=resolveCopies(read("feats.json").feat||[]).map(x=>{if(!SOURCES[x.source])return null;
  if(/^ability score improvement$/i.test(x.name))return null; /* the level-up ASI itself */
  const ed=edOf(x),srd=srdOf(x,ed);const o={name:x.name,ed,book:x.source};if(srd)o.srd=true;
  if(x.category)o.cat=x.category.replace(/:.*/,"");
  const pre=prereqText(x.prerequisite);if(pre)o.pre=pre;
  if(x.repeatable)o.rep=true;
  const ab=abilityOf(x.ability);
  if(ab.asi)o.fx=Object.entries(ab.asi).map(([a,v])=>({t:"abl."+a,v}));
  if(ab.choose&&ab.choose.count<=1&&ab.choose.amount<=1)o.choose={abl:ab.choose.from};
  if(ab.max)o.max=ab.max;
  const sk=skillsOf(x.skillProficiencies);if(sk.fixed)o.skills=sk.fixed;
  const stl=(x.skillToolLanguageProficiencies||[])[0];const anyN=sk.any||(stl&&stl.choose&&stl.choose[0]&&stl.choose[0].count)||0;
  if(sk.choose)o.choose={...(o.choose||{}),skills:sk.choose.count,from:sk.choose.from};else if(anyN)o.choose={...(o.choose||{}),skills:anyN};
  for(const d of (x.resist||[]).filter(v=>typeof v==="string"))(o.fx=o.fx||[]).push({t:"resist."+d,v:1});
  const sp=spellsOf(x.additionalSpells);if(sp){if(sp.now.length)o.spells=sp.now;o.m=spellNote(sp);}
  const c=cur("feat",x.name,ed);if(c){const {resilient,...rest}=clone(c);Object.assign(o,rest);if(rest.fx)o.fx=rest.fx;if(resilient)o.choose={...(o.choose||{}),resilient:true};}
  if(srd)o.desc=text(x.entries||[]);
  return o;}).filter(Boolean);
markReprints(FEATS,read("feats.json").feat||[]);

const by=(a,b)=>a.name.localeCompare(b.name)||a.ed.localeCompare(b.ed)||((SOURCES[a.book]||{}).y||0)-((SOURCES[b.book]||{}).y||0);
[RACES,BACKGROUNDS,FEATS].forEach(l=>l.sort(by));
const ids=l=>{const s=new Set();l.forEach(o=>{const k=o.name+"|"+o.book;if(s.has(k))console.warn("duplicate id",k);s.add(k);});};
[RACES,BACKGROUNDS,FEATS].forEach(ids);
const line=o=>" "+JSON.stringify(o);
fs.writeFileSync(path.join(__dirname,"..","data","origins.js"),`/* Grimoire data — Races/species, backgrounds and feats from every official book.
   Generated by tools/build-origins.js from 5etools-src: names, books, editions and mechanics. Rules text (desc)
   only for SRD entries (CC-BY-4.0); others are read through their 📖 link. Don't edit by hand: rerun the script
   (hand-made automation and the homebrew Frost Giant live in the script's CURATED / HOMEBREW_RACES).
   Plain data, loaded by index.html before the app script (order matters: see the <script> tags).
   Common: name, book (SOURCES id), ed "2014"|"2024", srd (in the free SRD), old (a later book of the same edition
   reprints it), id = "name|book". m = a short mechanics note written by the script (never book text).
   Races: size (or [sizes] to choose), speed, asi {abl:n} (2014 only), skills [keys], choose {abl:{from,count,amount},
   lineage, skills:{from,count}, resist:[types], dragon}, u = 5etools page name, traits [{name, desc?, m?, fx?, spells?,
   uses?, recharge?, kind?, feat? ("O" origin / "any": the trait grants a feat)}]. Backgrounds: skills, choose {skills}, tools, langs, feature (2014), abl + feat (2024),
   spells. Feats: cat (O origin, G general, FS fighting style, EB epic boon, D dragonmark…), pre (prerequisites),
   rep (repeatable), fx, choose {abl:[...], skills:n, from:[...], resilient}, max (ability cap it allows), spells,
   uses/recharge, inv (Eldritch Invocations it grants). */
"use strict";
const RACES=[
${[...RACES,...HOMEBREW_RACES].map(line).join(",\n")}];
const BACKGROUNDS=[
${BACKGROUNDS.map(line).join(",\n")}];
const FEATS=[
${FEATS.map(line).join(",\n")}];
const ORIGIN_PH="Not in the free SRD: tap 📖 to read it, or ✏️ to paste it from your book.";
`);
const size=fs.statSync(path.join(__dirname,"..","data","origins.js")).size;
console.log("data/origins.js:",RACES.length+HOMEBREW_RACES.length,"races,",BACKGROUNDS.length,"backgrounds,",FEATS.length,"feats,",Math.round(size/1024)+" KB");
