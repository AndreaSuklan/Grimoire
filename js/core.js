/* Grimoire — Shared foundations: effect/scope/subclass/origin helpers, generic helpers ($, esc, dice), state, storage, migrate().
   A classic script sharing globals with the others; index.html loads them in order. */
"use strict";
/* ================== DATA ==================
   The rules tables (abilities, classes, subclasses, spells lists, races, feats, buffs…) live in data/*.js,
   loaded by the <script> tags above. What follows here is the logic around them. */
/* ================== EFFECT, SCOPE, SUBCLASS AND ORIGIN HELPERS ================== */
const isDefTarget=t=>/^(resist|immune|vuln|condimm)\./.test(t||"");
const fxLabel=e=>{
  if(/^custom\./.test(e.t||""))return ({resist:"Resistant to",immune:"Immune to",vuln:"Vulnerable to"}[e.t.split(".")[1]]||"")+" “"+esc(String(e.v))+"”";
  return esc(EFFECT_LABELS[e.t]||e.t)+(isDefTarget(e.t)?(e.from&&DMG_SOURCES[e.from]?" from "+DMG_SOURCES[e.from]:""):" "+esc(String(e.v))+(e.dType?" "+esc(e.dType):""))+dtLabel(e.dt)+(e.on?" ("+esc(scopeLabel(typeof cur==="function"?cur():null,e.on))+" only)":"");};
/* Damage-type filter on an effect (e.g. Radiant Soul: only radiant or fire damage). Lower-case type names. */
function normDt(v){const a=(Array.isArray(v)?v:String(v||"").split(/[^a-z]+/i)).map(x=>String(x).toLowerCase().trim()).filter(x=>DMG_TYPES.includes(x));
  return a.length?[...new Set(a)]:null;}
/* a malformed damage-type filter becomes [] (matches nothing) — never "no filter", which would apply it everywhere */
function fxSanitize(e){if(e&&e.dt!==undefined)e.dt=normDt(e.dt)||[];
  if(e&&e.from!==undefined&&!(DMG_SOURCES[e.from]&&/^(resist|immune|vuln)\./.test(e.t||"")))delete e.from;
  if(e&&e.on!==undefined&&!scopeValid(e.on))e.on={k:"bad"}; /* a broken target matches nothing — never "everything" */
  if(e&&isDiceVal(e.v)&&!/^dmg\./.test(e.t||""))e.v=0; /* dice only mean something on damage */
  if(e&&e.dType!==undefined){const d=normDt(e.dType);if(d)e.dType=d[0];else delete e.dType;}}
const normDmgType=v=>{const x=String(v||"").toLowerCase().replace(/[^a-z]/g,"");return DMG_TYPES.includes(x)?x:"";};
function scopeValid(on){if(!on||typeof on!=="object")return false;
  const str=x=>typeof x==="string"&&x.length>0;
  switch(on.k){case "self":case "cantrip":return true;
    case "item":return str(on.id);case "spell":return str(on.name);
    case "school":return SCHOOLS.includes(on.v);case "ask":return !!ASK_WHAT[on.what];}
  return false;}
function scopeEnc(on){if(!on)return "";
  return ({self:"self",cantrip:"cantrip",item:"item:"+on.id,spell:"spell:"+on.name,school:"school:"+on.v,ask:"ask:"+on.what})[on.k]||"bad";}
function scopeDec(v){if(!v)return null;if(v==="self"||v==="cantrip")return {k:v};
  const i=v.indexOf(":");if(i<0)return null;const k=v.slice(0,i),r=v.slice(i+1);
  const o=k==="item"?{k,id:r}:k==="spell"?{k,name:r}:k==="school"?{k,v:r}:k==="ask"?{k,what:r}:null;
  return o&&scopeValid(o)?o:null;}
function itemById(c,id){return ((c.inventory||{}).items||[]).find(it=>it.id===id)||null;}
function scopeLabel(c,on){if(!on)return "";
  switch(on.k){case "self":return "this item";case "cantrip":return "cantrips";
    case "item":{const it=c&&itemById(c,on.id);return it?it.name:"a removed item";}
    case "spell":return on.name;case "school":return on.v.charAt(0).toUpperCase()+on.v.slice(1)+" spells";
    case "ask":return "the "+ASK_WHAT[on.what]+" you pick";}
  return "nothing (broken target)";}
/* does a (resolved) scope let this effect count here? ctx.atk marks an attack's own context */
function scopeMatch(c,on,ctx){if(!on)return true;
  if(on.k==="item"){if(ctx&&ctx.atk)return ctx.itemId===on.id;const it=itemById(c,on.id);return !!it&&itemActive(it);}
  if(!ctx||!ctx.atk)return false;
  if(on.k==="spell")return ctx.spell===on.name;
  if(on.k==="school")return !!ctx.school&&ctx.school===on.v;
  if(on.k==="cantrip")return !!ctx.cantrip;
  return false;}
const dtLabel=dt=>dt&&dt.length?" ("+esc(dt.join("/"))+" only)":"";
function normCD(s){return String(s||"").toLowerCase().replace(/^channel divinity[:\s—-]*/,"").trim();}
/* The spell entry for a character's subclass. A choice-based list (Circle of the Land, Genie, Divine Soul)
   resolves through the character's own pick (k.subChoice); without a pick it gives nothing. */
function subclassSpellEntry(ed,cls,sub,choice){const e=SUBCLASS_SPELL_DATA[(ed||"2014")+":"+cls+"|"+normSub(sub)];
  if(!e)return null;
  if(e.ch)return (e.opts||{})[choice]||null;
  return e;}
/* The choice a subclass's spell list needs, if any: {label, options[]} */
function subclassSpellChoice(ed,cls,sub){const e=SUBCLASS_SPELL_DATA[(ed||"2014")+":"+cls+"|"+normSub(sub)];
  return e&&e.ch?{label:e.ch,options:Object.keys(e.opts||{})}:null;}
/* Always-prepared spells by class level (oath/domain/circle spells, bonus cantrips) */
function subclassSpellTable(ed,cls,sub,choice){const e=subclassSpellEntry(ed,cls,sub,choice);return (e&&e.a)||null;}
/* Expanded lists: extra spells you MAY choose (2014 warlock patrons, Divine Soul, dunamancy). Offered in the
   level-up picker and the library's class filter with a ☀️ tag — never added for free. */
function expandedSpellNames(c,cls){const out=new Set();if(!c)return out;
  for(const k of c.classes||[]){if(k.name!==cls||!k.subclass)continue;
    const e=subclassSpellEntry(c.edition||"2014",k.name,k.subclass,k.subChoice);
    if(!e)continue;
    if(e.x)Object.values(e.x).flat().forEach(n=>out.add(n.toLowerCase()));
    if(e.xc&&SRD_CLASS_SPELLS_2014[e.xc])SRD_CLASS_SPELLS_2014[e.xc].split("|").forEach(n=>out.add(n.toLowerCase()));}
  return out;}
/* ---- official spells outside the SRD (data/spell-index.js): offered as placeholders with a 📖 link ---- */
const SPELL_SCHOOLS={A:"Abjuration",C:"Conjuration",D:"Divination",E:"Enchantment",V:"Evocation",I:"Illusion",N:"Necromancy",T:"Transmutation"};
const OFFICIAL_SPELL_PH="This spell isn't in the free SRD: tap 📖 to read it, or ⋮ → Edit to paste it from your book.";
const _offSp={};
/* An edition's own non-SRD spells, plus the other edition's that have no version in it (2024 rules keep using
   older spells that were never reprinted, and the other way round). */
function officialSpells(ed){ed=ed==="2024"?"2024":"2014";if(_offSp[ed])return _offSp[ed];
  const mine=new Set([...SPELL_INDEX.filter(r=>r[4]===ed).map(r=>r[0]),...SPELL_SRD_NAMES[ed].split("|")].map(n=>n.toLowerCase())),seen=new Set();
  return _offSp[ed]=SPELL_INDEX.filter(r=>r[4]===ed||!mine.has(r[0].toLowerCase())).filter(r=>{const k=r[0].toLowerCase()+"|"+r[4];if(seen.has(k))return false;seen.add(k);return true;})
    .map(r=>({name:r[0],level:+r[1]||0,school:SPELL_SCHOOLS[r[2]]||"",book:r[3],ed:r[4],classes:r[5]?r[5].split("|"):[],
      conc:r[6].includes("c"),ritual:r[6].includes("r"),time:"",range:"",components:"",duration:"",desc:OFFICIAL_SPELL_PH,higher:"",ph:true}));}
/* What the spell pickers offer: the downloaded SRD library, then every official spell it doesn't have (null without the library) */
const _spLib=new WeakMap();
function spellLib(c){const lib=spellsFor(c);if(!lib)return null;const ed=c&&c.edition==="2024"?"2024":"2014";
  const hit=_spLib.get(lib);if(hit&&hit.ed===ed)return hit.all;
  const have=new Set(lib.map(s=>String(s.name).toLowerCase()));
  const all=lib.concat(officialSpells(ed).filter(s=>!have.has(s.name.toLowerCase())));
  _spLib.set(lib,{ed,all});return all;}
function isSpellPh(d){return d===SPELL_PH||d===OFFICIAL_SPELL_PH;}
/* a library row as a spell on the sheet (placeholders keep their book and stay "paste text") */
function spellFromLib(s,extra){return {id:uid(),name:s.name,level:+s.level||0,school:s.school||"",time:s.time||"",range:s.range||"",components:s.components||"",
  duration:s.duration||"",conc:!!s.conc,ritual:!!s.ritual,desc:s.desc||"",higher:s.higher||"",source:s.ph?"custom":"srd",...(s.ph?{ph:true,book:s.book}:{}),...(extra||{})};}
let _spSrc=null;
function spellSourceIndex(){if(_spSrc)return _spSrc;const m=new Map();
  for(const [src,str] of Object.entries(SPELL_SOURCES_5ET))for(const n of str.split("|")){const k=n.toLowerCase();if(!m.has(k))m.set(k,[]);m.get(k).push(src);}
  return _spSrc=m;}
function refSite(){return db.refSite==="ddb"?"ddb":"5etools";}
function refSiteName(){return refSite()==="ddb"?"D&D Beyond":"5etools";}
/* Link for an official spell that isn't in the SRD library for this edition; null for SRD and homebrew spells */
function spellRefUrl(c,s){const b=spellBook(c,s);if(!b||b.srd)return null;
  const nm=String(s.name).trim();
  if(refSite()==="ddb")return "https://www.dndbeyond.com/spells?filter-search="+encodeURIComponent(nm);
  return "https://5e.tools/spells.html#"+encodeURIComponent(nm.toLowerCase())+"_"+b.id.toLowerCase();}
/* The class entry whose subclass a feature comes from (built-in summary, placeholder or Channel Divinity option), or null */
function subclassOfFeature(c,f){if(!c||!f||!f.cls)return null;
  const k=(c.classes||[]).find(x=>x.name===f.cls);if(!k||!k.subclass)return null;
  const ed=c.edition||"2014",ns=normSub(k.subclass),nm=String(f.name||"");
  const cd=nm.match(/^channel divinity:\s*(.+)$/i);
  if(cd)return (((CD_OPTIONS[ed]||{})[f.cls]||{})[ns]||[]).some(x=>x.toLowerCase()===cd[1].trim().toLowerCase())?k:null;
  const sub=findSubClass(ed,k.name,k.subclass);
  return f.ph||(sub&&(sub.features||[]).some(x=>x.name===nm))?k:null;}
/* Link for a feature that comes from a non-SRD subclass */
function featureRefUrl(c,f){if(f&&f.invRef)return invRefUrl(invByRef(f.invRef));
  if(f&&f.source==="race")return originRefUrl("race",raceOf(c));
  if(f&&f.source==="background")return originRefUrl("background",backgroundOf(c));
  if(f&&f.source==="feat")return originRefUrl("feat",featByRef(f.featRef)||featByName(f.name,c&&c.edition));
  const k=subclassOfFeature(c,f);return k?subclassRefUrl(c.edition,f.cls,k.subclass):null;}
/* Eldritch Invocations and Pact Boons: a stable reference "Name|BOOK" (the same name exists in several books) */
function invRefOf(x){return x?x.name+"|"+x.book:"";}
function invByRef(ref){const [n,b]=String(ref||"").split("|");return [...INVOCATIONS,...PACT_BOONS].find(x=>x.name===n&&x.book===b)||null;}
/* Link for a non-SRD invocation (SRD ones carry their text) */
function invRefUrl(x){if(!x||x.srd)return null;
  return refSite()==="ddb"?"https://www.dndbeyond.com/classes/warlock":"https://5e.tools/optionalfeatures.html#"+encodeURIComponent(x.name.toLowerCase())+"_"+x.book.toLowerCase();}
/* Link for a non-SRD subclass (its page on the reference site); null for SRD and unknown subclasses */
function subclassRefUrl(ed,cls,sub){ed=ed||"2014";const ns=normSub(sub);
  if(!ns||(SRD_SUBS[ed]||[]).includes(ns))return null;
  const anchor=SUBCLASS_5ET[ed+":"+cls+"|"+ns];if(!anchor)return null;
  return refSite()==="ddb"?"https://www.dndbeyond.com/classes/"+cls.toLowerCase():"https://5e.tools/classes.html#"+anchor;}
/* ---- sources: which book every component comes from (SOURCES in data/sources.js) ----
   A book reference is {id, srd}: id = a SOURCES key, srd = the entry is in the free SRD. "My books" (db.booksOff
   lists the books switched off) narrows pick lists only; SRD entries and entries with no book (custom, homebrew
   you wrote) are always offered, and nothing already on a character is ever hidden or removed. */
let _srcIdx=null;
function sourceId(id){if(!id)return "";
  if(!_srcIdx){_srcIdx=new Map();Object.keys(SOURCES).forEach(k=>_srcIdx.set(k.toLowerCase(),k));}
  return _srcIdx.get(String(id).toLowerCase())||"";}
function sourceName(id){const k=sourceId(id);return k?SOURCES[k].n:"";}
function bookRef(id,srd){const k=sourceId(id);return k?{id:k,srd:!!srd}:null;}
function bookOn(b){return !b||b.srd||!(db.booksOff||[]).includes(b.id);}
/* the per-picker filter: "mine" (My books, the default), "all", or one book id */
function bookPass(b,val){if(val==="all")return true;if(!val||val==="mine")return bookOn(b);return !!b&&b.id===val;}
function bookTagHtml(b){if(!b)return "";
  return `<span class="tag book" title="${esc(sourceName(b.id))}${b.srd?" · in the SRD":""}" onclick="event.stopPropagation();bookInfo('${jstr(b.id)}',${b.srd?1:0})">${esc(b.id)}</span>`;}
function bookInfo(id,srd){toast("📚 "+esc(sourceName(id)||id)+(srd?" · in the free SRD":""));}
function bookLineHtml(b){return b?`<p class="dim">📚 ${esc(sourceName(b.id))}${b.srd?" · in the free SRD":""}</p>`:"";}
/* the source select of a picker; books = the book refs of the entries it lists (only those books are offered) */
function bookSelectHtml(books,val,onchange){const order=Object.keys(SOURCES);
  const ids=[...new Set(books.filter(Boolean).map(b=>b.id))].sort((a,b)=>order.indexOf(a)-order.indexOf(b));
  return `<select class="bookSel" title="Filter by source" onchange="${onchange}">
   <option value="mine" ${!val||val==="mine"?"selected":""}>📚 My books</option><option value="all" ${val==="all"?"selected":""}>All books</option>
   ${ids.map(id=>`<option value="${esc(id)}" ${val===id?"selected":""}>${esc(id)} — ${esc(sourceName(id))}</option>`).join("")}</select>`;}
/* <option>s for a type-ahead list, narrowed to My books, each labelled with its book */
function bookOptionsHtml(entries){return entries.filter(e=>bookOn(e.book)).map(e=>`<option value="${esc(e.name)}"${e.book?` label="${esc(e.name+" · "+e.book.id)}"`:""}>`).join("");}
function classBook(ed,cls){if(cls==="Artificer")return bookRef(ed==="2024"?"EFA":"TCE",false);
  return CLASSES.includes(cls)&&cls!=="Other"?bookRef(ed==="2024"?"XPHB":"PHB",true):null;}
function subclassBook(ed,cls,name){ed=ed||"2014";const ns=normSub(name);if(!ns)return null;
  const m=/_([A-Za-z0-9-]+)=b1$/.exec(SUBCLASS_5ET[ed+":"+cls+"|"+ns]||"");
  return m?bookRef(m[1],(SRD_SUBS[ed]||[]).includes(ns)):null;}
/* A spell's book: the SRD library's spells are PHB (2014) or XPHB (2024); other official spells by name */
function spellBook(c,s){const k=String((s&&s.name)||"").trim().toLowerCase(),ed=(c&&c.edition)||"2014";if(!k)return null;
  if(s.book&&SOURCES[s.book])return bookRef(s.book,false); /* an official non-SRD spell offered or added from the index */
  const lib=spellsFor(c);
  if(lib?lib.some(x=>String(x.name).toLowerCase()===k):(ed!=="2024"&&srdClassIndex14().has(k)))return bookRef(ed==="2024"?"XPHB":"PHB",true);
  const srcs=spellSourceIndex().get(k);if(!srcs)return null;
  return bookRef(ed==="2024"&&srcs.includes("xphb")?"xphb":(srcs.find(x=>x!=="xphb")||srcs[0]),false);}
function raceBook(r){return r?bookRef(r.book,r.srd):null;}
function backgroundBook(b){return b?bookRef(b.book,b.srd):null;}
function featBook(f,ed){return f?bookRef(ed==="2024"&&f.book24||f.book,ed==="2024"&&f.srd24!==undefined?f.srd24:f.srd):null;}
function featByName(name,ed){const all=allFeats();
  return all.find(x=>x.name===name&&(x.ed==="any"||x.ed===ed)&&!x.old)||all.find(x=>x.name===name&&(x.ed==="any"||x.ed===ed))||all.find(x=>x.name===name)||null;}
function itemBook(it){return it?bookRef(/^magic/i.test(it.cat||"")?"DMG":"PHB",true):null;}
/* Where a feature on the sheet comes from: its race, background, feat, class or subclass */
function featureBook(c,f){if(!c||!f)return null;const ed=c.edition||"2014";
  if(f.source==="race")return raceBook(raceOf(c));
  if(f.source==="background")return backgroundBook(backgroundOf(c));
  if(f.source==="feat")return featBook(featByRef(f.featRef)||featByName(f.name,ed),ed);
  if(f.invRef){const x=invByRef(f.invRef);return x?bookRef(x.book,x.srd):null;}
  if(f.cls){const k=subclassOfFeature(c,f);return k?subclassBook(ed,k.name,k.subclass):classBook(ed,f.cls);}
  return null;}
/* Every book some component in the app comes from, for the "My books" setting */
function usedBooks(){const s=new Set(["PHB","XPHB","DMG"]);
  Object.values(SUBCLASS_5ET).forEach(a=>{const m=/_([A-Za-z0-9-]+)=b1$/.exec(a);if(m)s.add(sourceId(m[1]));});
  Object.keys(SPELL_SOURCES_5ET).forEach(k=>s.add(sourceId(k)));
  [...RACES,...FEATS,...BACKGROUNDS,...INVOCATIONS,...PACT_BOONS].forEach(x=>{s.add(sourceId(x.book));s.add(sourceId(x.book24));});
  CLASSES.forEach(k=>["2014","2024"].forEach(ed=>{const b=classBook(ed,k);if(b)s.add(b.id);}));
  s.delete("");const order=Object.keys(SOURCES);return [...s].sort((a,b)=>order.indexOf(a)-order.indexOf(b));}
function refLinkHtml(url){return url?`<a class="reflink" href="${esc(url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="Open on ${refSiteName()}">📖</a>`:"";}
let _srdCls14=null;
function srdClassIndex14(){if(_srdCls14)return _srdCls14;const m=new Map();
  for(const [cls,str] of Object.entries(SRD_CLASS_SPELLS_2014))for(const n of str.split("|")){const k=n.toLowerCase();if(!m.has(k))m.set(k,[]);m.get(k).push(cls);}
  return _srdCls14=m;}
/* The base class lists a library spell is on (never subclass spells). 2014: the table above wins;
   a spell it doesn't know falls back to the library's own list. 2024: Open5e v2's list is already clean. */
function spellBaseClasses(s,ed){
  if(ed!=="2024"){const t=srdClassIndex14().get(String(s.name||"").toLowerCase());if(t)return t;}
  return (s.classes||[]).map(x=>String(x).trim()).filter(Boolean);}
/* Every spell your own subclass of that class grants (all levels), lower-cased. */
function subclassSpellNames(c,cls){const out=new Set();if(!c)return out;
  for(const k of c.classes||[]){if(k.name!==cls||!k.subclass)continue;
    const t=subclassSpellTable(c.edition||"2014",k.name,k.subclass,k.subChoice);
    if(t)Object.values(t).flat().forEach(n=>out.add(n.toLowerCase()));}
  return out;}
/* One class-filter rule for the spell library and the level-up picker. Returns a function spell -> why it is
   listed: "base" (class list, exact match), "subclass" (your oath/domain spells), "expanded" (warlock patron
   list you may choose from) or "" (not listed). */
function classSpellFilter(c,cls){const ed=(c&&c.edition)||"2014";
  const sub=subclassSpellNames(c,cls),exp=expandedSpellNames(c,cls);
  return s=>{const nm=String(s.name||"").toLowerCase();
    if(spellBaseClasses(s,ed).includes(cls))return "base";
    if(sub.has(nm))return "subclass";
    if(exp.has(nm))return "expanded";
    return "";};}
function spellReasonTag(why,cls){
  if(why==="subclass")return `<span class="tag" style="color:var(--gold);border-color:var(--gold)">🛡️ ${SUBCLASS_SPELL_WORD[cls]||"subclass"} spell</span>`;
  if(why==="expanded")return '<span class="tag" style="color:var(--gold);border-color:var(--gold)">☀️ patron</span>';
  return "";}
function allRaces(){return [...RACES,...(db.customRaces||[])];}
/* Races, backgrounds and feats have a stable id "name|book" (the same name is in several books and both editions).
   A character keeps raceId / backgroundId; a feat feature keeps featRef. A typed or older name is matched exactly,
   never by a part of it, in the character's edition only (the list offers the other one): a book in My books first,
   then the current printing. */
function originId(x){return x?x.name+"|"+(x.book||"custom"):"";}
function originByName(list,name,ed){const n=String(name||"").toLowerCase().trim();if(!n)return null;
  const rank=x=>(bookOn(bookRef(x.book,x.srd))?0:2)+(x.old?1:0);
  return list.filter(x=>String(x.name).toLowerCase()===n&&(!ed||!x.ed||x.ed==="any"||x.ed===ed)) /* the other edition only from the list */
    .sort((a,b)=>rank(a)-rank(b))[0]||null;}
function findRace(name,ed){return originByName(allRaces(),name,ed);}
function raceById(id){return id?allRaces().find(r=>originId(r)===id)||null:null;}
function raceOf(c){return c?raceById(c.raceId)||findRace(c.race,c.edition):null;}
function bgById(id){return id?BACKGROUNDS.find(b=>originId(b)===id)||null:null;}
function backgroundOf(c){return c?bgById(c.backgroundId)||findBackground(c.background,c.edition):null;}
function allFeats(){return [...FEATS,...(db.customFeats||[])];}
function featByRef(ref){return ref?allFeats().find(f=>originId(f)===ref)||null:null;}
/* 📖 links for non-SRD origins (SRD ones carry their text); u = the 5etools page a lineage or version lives on */
function originRefUrl(kind,x){if(!x||x.srd||!x.book||x.book==="HB")return null;
  const page={race:"races",background:"backgrounds",feat:"feats"}[kind];
  if(refSite()==="ddb")return "https://www.dndbeyond.com/"+{race:"species",background:"backgrounds",feat:"feats"}[kind];
  return "https://5e.tools/"+page+".html#"+encodeURIComponent(String(x.u||x.name).toLowerCase())+"_"+x.book.toLowerCase();}
/* what a non-SRD origin entry does, in our words, for its feature card */
function originDesc(x,text){return x.desc||[text,x.m,x.book==="HB"?"":ORIGIN_PH].filter(Boolean).join("\n\n");}
/* ---- race / background pick list (inside the new-character and edit dialogs) ---- */
let _orgQ="",_orgBook="mine",_orgOther=false,_orgKind="",_orgInput="";
function originEd(){return $("#nw_ed")?nwEdition():(($("#edEdition")||{}).value||(cur()||{}).edition||"2014");}
function toggleOriginPick(kind,inputId){const el=$("#orgPick");if(!el)return;
  if(_orgKind===kind&&el.innerHTML){el.innerHTML="";_orgKind="";return;}
  _orgKind=kind;_orgInput=inputId;_orgQ="";_orgBook="mine";_orgOther=false;
  const list=kind==="race"?allRaces():BACKGROUNDS;
  el.innerHTML=`<div class="card" style="margin:8px 0;padding:10px">
   <div class="row" style="align-items:center"><b style="flex:1">${kind==="race"?"Races & species":"Backgrounds"}</b><button class="iconbtn sm" style="flex:none" onclick="$('#orgPick').innerHTML='';_orgKind=''">✕</button></div>
   <input placeholder="🔍 Search…" oninput="_orgQ=this.value;renderOriginPick()" style="margin-top:6px">
   <div class="row" style="margin-top:6px;align-items:center">${bookSelectHtml(list.map(x=>bookRef(x.book,x.srd)),"mine","_orgBook=this.value;renderOriginPick()")}
    <label style="display:flex;align-items:center;gap:6px;text-transform:none;font-size:13px;flex:none;margin:0"><input type="checkbox" onchange="_orgOther=this.checked;renderOriginPick()"> Other edition</label></div>
   <div id="orgList" style="max-height:320px;overflow:auto;margin-top:6px"></div></div>`;
  renderOriginPick();}
function renderOriginPick(){const el=$("#orgList");if(!el)return;const ed=originEd(),q=_orgQ.toLowerCase().trim();
  const list=(_orgKind==="race"?allRaces():BACKGROUNDS).filter(x=>(_orgOther||!x.ed||x.ed===ed)&&bookPass(bookRef(x.book,x.srd),_orgBook)&&(!q||x.name.toLowerCase().includes(q)));
  el.innerHTML=list.map(x=>`<div class="skrow"><div class="nm" style="font-size:14px">${esc(x.name)} ${bookTagHtml(bookRef(x.book,x.srd))}${x.ed&&x.ed!==ed?` <span class="tag">${x.ed}</span>`:""}${x.old?' <span class="tag" title="A later book of the same edition reprints it">reprinted</span>':""}${x.custom||!x.book?' <span class="tag" style="color:var(--gold);border-color:var(--gold)">custom</span>':""}${refLinkHtml(originRefUrl(_orgKind,x))}</div>
    <button class="btn small" style="flex:none" onclick="pickOrigin('${jstr(originId(x))}')">Choose</button></div>`).join("")||'<div class="empty">Nothing matches — try "All books" or "Other edition", or just type a name.</div>';}
function pickOrigin(id){const x=_orgKind==="race"?raceById(id):bgById(id);const inp=$("#"+_orgInput);if(!x||!inp)return;
  inp.value=x.name;inp.dataset.id=id;$("#orgPick").innerHTML="";_orgKind="";}
/* the id for what is in a race/background field: the entry picked from the list, else an exact name match */
function originIdFromInput(el,kind,ed){const v=String(el&&el.value||"").trim();if(!v)return undefined;
  const picked=kind==="race"?raceById(el.dataset.id):bgById(el.dataset.id);
  if(picked&&picked.name===v)return originId(picked);
  const x=kind==="race"?findRace(v,ed):findBackground(v,ed);return x?originId(x):undefined;}
/* ---- homebrew race & feat builders (stored app-wide, reusable on every character) ---- */
function raceEditor(i){const r=i>=0?db.customRaces[i]:{name:"",size:"Medium",speed:30,asi:{},traits:[]};
  openModal(`<h2>${i>=0?"Edit":"New"} custom race ${XBTN}</h2>
   <div class="grid3">
    <div><label>Name</label><input id="cr_name" value="${esc(r.name)}"></div>
    <div><label>Size</label><select id="cr_size">${["Tiny","Small","Medium","Large","Huge"].map(s=>`<option ${r.size===s?"selected":""}>${s}</option>`).join("")}</select></div>
    <div><label>Speed</label><input id="cr_speed" type="number" value="${r.speed||30}"></div></div>
   <div class="spacer"></div><label>Ability increases (2014-style)</label>
   <div class="abl-grid">${ABILITIES.map(a=>`<div style="text-align:center"><label style="margin:0">${a}</label><input id="cr_${a}" type="number" min="0" max="3" value="${(r.asi||{})[a]||0}" style="text-align:center;padding:6px 2px"></div>`).join("")}</div>
   <div class="spacer"></div><label>Traits — one per line: "Name: description"</label>
   <textarea id="cr_traits" style="min-height:120px">${esc((r.traits||[]).map(t=>t.name+": "+t.desc).join("\n"))}</textarea>
   <div class="dim" style="margin-top:3px">Known trait names (Darkvision, resistances like "Hellish Resistance", "Powerful Build"…) get automatic effects. You can fine-tune effects on the character afterwards.</div>
   <div class="spacer"></div><div class="row">
   ${i>=0?`<button class="btn danger" onclick="db.customRaces.splice(${i},1);save();closeModal();openSrdManager()">Delete</button>`:""}
   <button class="btn" onclick="saveCustomRace(${i})">Save race</button></div>`);}
function saveCustomRace(i){
  const asi={};ABILITIES.forEach(a=>{const v=+$("#cr_"+a).value||0;if(v)asi[a]=v;});
  const traits=$("#cr_traits").value.split("\n").map(l=>l.trim()).filter(Boolean).map(l=>{
    const m=/^([^:—-]+)[:—-]\s*(.*)$/.exec(l);
    const t={name:(m?m[1]:l).trim(),desc:(m?m[2]:"").trim()};
    const fx=autoEffects(t.name,t.desc);if(fx.length)t.fx=fx;
    const rm=/resist(?:ance)?\s+(?:to\s+)?(\w+)/i.exec(t.name+" "+t.desc);
    if(!t.fx&&rm&&DMG_TYPES.includes(rm[1].toLowerCase()))t.fx=[{t:"resist."+rm[1].toLowerCase(),v:1}];
    return t;});
  const r={name:$("#cr_name").value.trim()||"Custom race",size:$("#cr_size").value,speed:+$("#cr_speed").value||30,asi,traits};
  if(i>=0)db.customRaces[i]=r;else db.customRaces.push(r);
  save();closeModal();toast("🧬 "+esc(r.name)+" saved — pick it as a race on any character");}
function featEditor(i){const f=i>=0?db.customFeats[i]:{name:"",desc:"",uses:0,recharge:"long",fx:[]};
  openModal(`<h2>${i>=0?"Edit":"New"} custom feat ${XBTN}</h2>
   <label>Name</label><input id="cf_name" value="${esc(f.name)}"><div class="spacer"></div>
   <div class="grid2">
    <div><label>Uses (0 = passive)</label><input id="cf_uses" value="${esc(f.uses||0)}"></div>
    <div><label>Recharge</label><select id="cf_rech"><option value="long" ${f.recharge!=="short"?"selected":""}>☀️ Long rest</option><option value="short" ${f.recharge==="short"?"selected":""}>🌙 Short rest</option></select></div></div>
   <div class="spacer"></div>
   ${fxEditor(f.fx)}
   <div class="spacer"></div><label>Description</label><textarea id="cf_desc">${esc(f.desc)}</textarea>
   <div class="spacer"></div><div class="row">
   ${i>=0?`<button class="btn danger" onclick="db.customFeats.splice(${i},1);save();closeModal();openSrdManager()">Delete</button>`:""}
   <button class="btn" onclick="saveCustomFeat(${i})">Save feat</button></div>`);}
function saveCustomFeat(i){
  const raw=$("#cf_uses").value.trim();
  const f={name:$("#cf_name").value.trim()||"Custom feat",ed:"any",custom:true,
    uses:raw===""||raw==="0"?0:(/^\d+$/.test(raw)?+raw:raw),recharge:$("#cf_rech").value,
    fx:fxCollect(),desc:$("#cf_desc").value};
  if(i>=0)db.customFeats[i]=f;else db.customFeats.push(f);
  save();closeModal();toast("🏅 "+esc(f.name)+" saved — available in the feat picker");}
/* Race traits become features. prev = {race, r} before an edit (undefined on a new character): a different race
   (or the same name from another book) replaces the old traits. Returns the number of traits added; choices
   (abilities, skills, size, resistance) queue as prompts. 2024 characters take ability increases from their
   background, so a race's increases are skipped for them. */
function applyRace(c,prev){
  if(prev&&(prev.race!==c.race||prev.r!==raceOf(c)))c.features=c.features.filter(f=>f.source!=="race");
  const r=raceOf(c);if(!r){if(!c.race)delete c.raceId;return 0;}
  c.raceId=originId(r);
  const ch=r.choose||{},old=c.edition!=="2024";
  let added=0;
  if(old&&(r.asi||ch.abl||ch.lineage)&&!c.features.some(f=>f.source==="race"&&/^Ability Score Increase/.test(f.name))){
    c.features.push({id:uid(),name:"Ability Score Increase ("+r.name+")",source:"race",kind:"passive",
      desc:"Racial ability score increase — applied automatically to your scores.",
      effects:Object.entries(r.asi||{}).map(([a,v])=>({t:"abl."+a,v}))});added++;}
  if(r.speed)c.speed=r.speed;
  if(r.size&&c.details)c.details.size=Array.isArray(r.size)?r.size[r.size.length-1]:r.size;
  (r.skills||[]).forEach(k=>c.skills[k]=Math.max(c.skills[k]||0,1));
  for(const t of r.traits||[]){
    if(c.features.some(f=>f.source==="race"&&f.name===t.name))continue;
    if(t.skill)c.skills[t.skill]=Math.max(c.skills[t.skill]||0,1);
    const f={id:uid(),name:t.name,source:"race",desc:t.desc||[t.m,r.book==="HB"||!r.book?"":ORIGIN_PH].filter(Boolean).join("\n\n"),
      uses:t.uses||0,recharge:t.recharge||"long",kind:t.kind,effects:t.fx?t.fx.map(e=>({...e})):autoEffects(t.name,t.desc||"")};
    if(!t.desc&&r.book&&r.book!=="HB")f.ph=true;
    if((t.spells||[]).length)f.grants={spells:[...t.spells]};
    c.features.push(f);if(f.grants)grantSpellsTo(c,f);added++;}
  if(added){
    if(ch.dragon)qPush(()=>raceDragonPrompt());
    if(ch.resist)qPush(()=>raceResistPrompt(ch.resist));
    if(old&&ch.abl)qPush(()=>raceAblPrompt(r.name,ch.abl));
    if(old&&ch.lineage)qPush(()=>raceLineagePrompt(r.name));
    if(ch.skills)qPush(()=>raceSkillsPrompt(ch.skills.count,ch.skills.from));
    if(Array.isArray(r.size))qPush(()=>raceSizePrompt(r.size));
    (r.traits||[]).filter(t=>t.feat).forEach(t=>qPush(()=>originFeatPrompt(r.name+" — "+t.name,t.feat==="O"&&c.edition==="2024"?"O":"")));}
  return added;}
function raceDragonPrompt(){
  const types=[["Black/Copper","acid"],["Blue/Bronze","lightning"],["Brass/Gold/Red","fire"],["Silver/White","cold"],["Green","poison"]];
  openModal(`<h2>Draconic Ancestry — choose your dragon ${XBTN}</h2>
   <p class="dim">Sets your breath weapon damage type and your resistance.</p>
   <div class="cond-grid">${types.map(([l,t])=>`<button class="pill" onclick="raceDragonPick('${t}','${l}')">${l} — ${t}</button>`).join("")}</div>`);}
function raceDragonPick(ty,label){const c=cur();
  const f=c.features.find(x=>x.source==="race"&&x.name==="Draconic Ancestry");
  if(f){f.effects=[{t:"resist."+ty,v:1}];f.desc="Dragon: "+label+". Breath weapon deals "+ty+" damage; you have resistance to "+ty+" damage.";f.fxEdited=true;}
  touch();toast("🐉 "+label+" ancestry — resist "+ty);qNext();}
/* a resistance chosen from a list (dragon ancestry, Genasi…): it goes on the trait that talks about it */
function raceResistPrompt(types){
  openModal(`<h2>Choose your damage resistance ${XBTN}</h2>
   <p class="dim">Your race lets you pick one. It also sets the damage type of related traits (see 📖 or the trait's text).</p>
   <div class="cond-grid">${types.filter(t=>DMG_TYPES.includes(t)).map(t=>`<button class="pill" onclick="raceResistPick('${t}')">${t}</button>`).join("")}</div>`);}
function raceResistPick(ty){const c=cur();if(!DMG_TYPES.includes(ty))return;
  const R=c.features.filter(x=>x.source==="race");
  const f=R.find(x=>/resist/i.test(x.name))||R.find(x=>/ancestry|legacy|heritage/i.test(x.name))||R.find(x=>!/^Ability Score/.test(x.name));
  if(f){f.effects=(f.effects||[]).filter(e=>!/^resist\./.test(e.t)).concat([{t:"resist."+ty,v:1}]);f.desc=(f.desc?f.desc+"\n\n":"")+"Chosen resistance: "+ty+".";f.fxEdited=true;}
  touch();toast("🛡️ Resistance to "+ty);qNext();}
/* +1 (or +amount) to `count` different abilities from a list (Half-Elf, Variant Human…) */
function raceAblPrompt(rn,a){const from=a.from||ABILITIES,n=Math.max(1,Math.min(3,a.count||1)),amt=a.amount||1;
  openModal(`<h2>${esc(rn)} — +${amt} to ${n>1?n+" abilities":"one ability"} ${XBTN}</h2>
   <div class="grid2">${Array.from({length:n},(_,i)=>`<div><label>${i+1}.</label><select class="raAbl">${from.map((x,j)=>`<option value="${x}" ${j===i?"selected":""}>${ABL_NAMES[x]}</option>`).join("")}</select></div>`).join("")}</div>
   <div class="spacer"></div><button class="btn" style="width:100%" onclick="raceAblPick(${amt})">Apply</button>`);}
function raceAblPick(amt){const c=cur();
  const picks=[...new Set($$(".raAbl").map(x=>x.value))].filter(a=>ABILITIES.includes(a));
  const f=c.features.find(x=>x.source==="race"&&/^Ability Score Increase/.test(x.name));
  if(f){picks.forEach(a=>f.effects.push({t:"abl."+a,v:amt}));f.fxEdited=true;}
  touch();toast("💪 "+picks.map(a=>"+"+amt+" "+a.toUpperCase()).join(", "));qNext();}
/* Tasha's / Monsters of the Multiverse races: +2 and +1, or three +1, to any abilities */
function raceLineagePrompt(rn){
  openModal(`<h2>${esc(rn)} — ability scores ${XBTN}</h2>
   <p class="dim">Increase one score by 2 and another by 1, or three scores by 1.</p>
   <div class="grid2">
    <div><label>+2 (or first +1)</label><select id="rl1">${ABILITIES.map(a=>`<option value="${a}">${ABL_NAMES[a]}</option>`).join("")}</select></div>
    <div><label>+1</label><select id="rl2">${ABILITIES.map(a=>`<option value="${a}" ${a==="con"?"selected":""}>${ABL_NAMES[a]}</option>`).join("")}</select></div></div>
   <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin-top:8px"><input type="checkbox" id="rlMode"> +1/+1/+1 instead (third: <select id="rl3" style="width:auto">${ABILITIES.map(a=>`<option value="${a}" ${a==="wis"?"selected":""}>${a.toUpperCase()}</option>`).join("")}</select>)</label>
   <div class="spacer"></div><button class="btn" style="width:100%" onclick="raceLineagePick()">Apply</button>`);}
function raceLineagePick(){const c=cur();
  const three=$("#rlMode").checked,a1=$("#rl1").value,a2=$("#rl2").value,a3=$("#rl3").value;
  if(new Set(three?[a1,a2,a3]:[a1,a2]).size<(three?3:2)){toast("Pick different abilities");return;}
  const fx=three?[{t:"abl."+a1,v:1},{t:"abl."+a2,v:1},{t:"abl."+a3,v:1}]:[{t:"abl."+a1,v:2},{t:"abl."+a2,v:1}];
  const f=c.features.find(x=>x.source==="race"&&/^Ability Score Increase/.test(x.name));
  if(f){f.effects.push(...fx);f.fxEdited=true;}
  touch();toast("💪 Racial ability scores applied");qNext();}
/* n skills, from a list (empty = any skill) */
function raceSkillsPrompt(n,from){const opts=SKILLS.filter(([k])=>!(from||[]).length||from.includes(k));
  openModal(`<h2>Pick ${n} skill${n>1?"s":""} ${XBTN}</h2>
   <div id="raceSk">${opts.map(([k,nm])=>`<label style="display:flex;align-items:center;gap:10px;padding:7px 4px;text-transform:none;font-size:15px;color:var(--txt);border-bottom:1px solid var(--line)">
     <input type="checkbox" value="${k}" ${cur().skills[k]>=1?"disabled":""}> ${nm}${cur().skills[k]>=1?' <span class="dim">(already proficient)</span>':""}</label>`).join("")}</div>
   <div class="spacer"></div><button class="btn" style="width:100%" onclick="raceSkillsPick(${+n||1})">Done</button>`);}
function raceSkillsPick(n){const c=cur();
  $$("#raceSk input").filter(b=>b.checked).slice(0,n).forEach(b=>c.skills[b.value]=Math.max(c.skills[b.value]||0,1));
  touch();toast("🎯 Skills added");qNext();}
function raceSizePrompt(sizes){
  openModal(`<h2>Choose your size ${XBTN}</h2>
   <div class="cond-grid">${sizes.map(z=>`<button class="pill" onclick="cur().details.size='${jstr(z)}';touch();qNext()">${esc(z)}</button>`).join("")}</div>`);}
/* ---- backgrounds ---- */
function findBackground(name,ed){return originByName(BACKGROUNDS,name,ed);}
function applyBackground(c,prev){
  if(prev&&(prev.background!==c.background||prev.b!==backgroundOf(c)))c.features=c.features.filter(f=>f.source!=="background");
  const b=backgroundOf(c);if(!b){if(!c.background)delete c.backgroundId;return 0;}
  c.backgroundId=originId(b);
  if(c.features.some(f=>f.source==="background"))return 0;
  const sk=n=>(SKILLS.find(s=>s[0]===n)||[n,n])[1];
  (b.skills||[]).forEach(k=>c.skills[k]=Math.max(c.skills[k]||0,1));
  const facts=[(b.skills||[]).length?"Skill proficiencies: "+b.skills.map(sk).join(", ")+".":"",
    b.choose&&b.choose.skills?"Choose "+b.choose.skills.count+" skill"+(b.choose.skills.count>1?"s":"")+(b.choose.skills.from.length?" from "+b.choose.skills.from.map(sk).join(", "):"")+".":"",
    b.tools?"Tools: "+b.tools+".":"",b.langs?"Languages: "+b.langs+".":"",
    (b.abl||[]).length?"Ability scores: "+b.abl.map(a=>a.toUpperCase()).join(", ")+".":"",b.feat?"Origin feat: "+b.feat+".":""].filter(Boolean).join("\n");
  const f={id:uid(),name:b.feature?b.feature+" ("+b.name+")":b.name+" (background)",source:"background",kind:"passive",
    desc:[b.desc,facts,b.m,b.srd?"":ORIGIN_PH].filter(Boolean).join("\n\n"),effects:[]};
  if(!b.srd)f.ph=true;
  if((b.spells||[]).length)f.grants={spells:[...b.spells]};
  c.features.push(f);if(f.grants)grantSpellsTo(c,f);
  if(b.choose&&b.choose.skills)qPush(()=>raceSkillsPrompt(b.choose.skills.count,b.choose.skills.from));
  if(c.edition==="2024"){ /* 2024: the background gives the ability increases and an origin feat */
    qPush(()=>bgAsiPrompt(b.name,b.ed==="2024"&&(b.abl||[]).length===3?b.abl:null));
    qPush(()=>originFeatPrompt(b.name+" — origin feat","O",b.ed==="2024"?b.feat:""));}
  return 1;}
/* 2024 background ability scores: +2 and +1, or +1 to all three, among the background's three abilities.
   A background without that list (an older or typed one) lets you choose any abilities. */
function bgAsiPrompt(bg,abl){const from=abl||ABILITIES;
  openModal(`<h2>${esc(bg)} — ability scores (2024) ${XBTN}</h2>
   <p class="dim">${abl?"This background raises "+abl.map(a=>ABL_NAMES[a]).join(", ")+": +2 to one and +1 to another, or +1 to all three."
     :"This background has no 2024 ability list: +2 to one ability and +1 to another, or +1 to three (as your DM allows)."}</p>
   <div class="grid2">
    <div><label>+2</label><select id="bga1">${from.map(a=>`<option value="${a}">${ABL_NAMES[a]}</option>`).join("")}</select></div>
    <div><label>+1</label><select id="bga2">${from.map((a,i)=>`<option value="${a}" ${i===1?"selected":""}>${ABL_NAMES[a]}</option>`).join("")}</select></div></div>
   <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin-top:8px"><input type="checkbox" id="bgaMode"> ${abl?"+1 to each of "+abl.map(a=>a.toUpperCase()).join(", ")+" instead"
     :`+1/+1/+1 instead (third: <select id="bga3" style="width:auto">${from.map(a=>`<option value="${a}" ${a==="wis"?"selected":""}>${a.toUpperCase()}</option>`).join("")}</select>)`}</label>
   <div class="spacer"></div><div class="row">
   <button class="btn" onclick="bgAsiApply(${abl?`'${abl.join(",")}'`:"''"})">Apply</button>
   <button class="btn ghost" onclick="qNext()">Skip</button></div>`);}
function bgAsiApply(abl){const c=cur();const L=abl?String(abl).split(",").filter(a=>ABILITIES.includes(a)):null;
  const three=$("#bgaMode").checked;
  const a1=$("#bga1").value,a2=$("#bga2").value,a3=L?null:$("#bga3").value;
  const picks=three?(L||[a1,a2,a3]):[a1,a2];
  if(picks.some(a=>!ABILITIES.includes(a)||(L&&!L.includes(a)))||new Set(picks).size<picks.length){toast("Pick different abilities");return;}
  const fx=three?picks.map(a=>({t:"abl."+a,v:1})):[{t:"abl."+a1,v:2},{t:"abl."+a2,v:1}];
  c.features=c.features.filter(f=>!(f.source==="background"&&f.name==="Ability Scores (Background)"));
  c.features.push({id:uid(),name:"Ability Scores (Background)",source:"background",kind:"passive",
    desc:"2024 background ability increase — applied automatically.",effects:fx});
  touch();toast("💪 Background scores applied");qNext();}
/* A feat that an origin grants: the 2024 background's own feat (feat = "Magic Initiate (Cleric)"), or one to
   choose (cat "O" = origin feats only). Taking it, or skipping, moves the queue on. */
function originFeatPrompt(title,cat,feat){
  const base=String(feat||"").replace(/\s*\(.*\)$/,""),f=base?featByName(base,"2024"):null;
  openModal(`<h2>${esc(title)} ${XBTN}</h2>
   ${f?`<p>This background gives you <b>${esc(feat)}</b>.</p>
     <button class="btn" style="width:100%" onclick="takeOriginFeat('${jstr(originId(f))}','${jstr(feat)}')">🏅 Take ${esc(feat)}</button>
     <button class="btn ghost small" style="width:100%;margin-top:6px" onclick="featPicker('O')">Pick a different origin feat (if your DM allows it)</button>`
    :`<p class="dim">${cat==="O"?"You gain an origin feat of your choice.":"You gain a feat of your choice."}</p>
     <button class="btn" style="width:100%" onclick="featPicker('${cat||""}')">🏅 Pick a feat</button>`}
   <button class="btn ghost" style="width:100%;margin-top:6px" onclick="qNext()">Skip</button>`);}
/* the background's feat; what is in brackets ("Cleric") is noted on it */
function takeOriginFeat(ref,label){const f=featByRef(ref);if(!f)return;
  const m=/\(([^)]+)\)$/.exec(label||"");
  if(f.choose)featChoices(f);else applyFeat(f,m?{note:m[1]+" spell list"}:{});}
/* concentration can differ by edition (Divine Favor and Magic Weapon dropped it in 2024): conc24 overrides on 2024 sheets */
function buffConc(c,b){return !!b&&(c&&c.edition==="2024"&&b.conc24!==undefined?!!b.conc24:!!b.conc);}
function cantripsKnown(cls,lv){
 const t={Bard:[2,4,10],Cleric:[3,4,10],Druid:[2,4,10],Sorcerer:[4,4,10],Warlock:[2,4,10],Wizard:[3,4,10]}[cls];
 if(!t)return 0;let n=t[0];if(lv>=t[1])n++;if(lv>=t[2])n++;return n;}

/* ================== HELPERS ================== */
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mod=v=>Math.floor((v-10)/2);
const fmt=n=>n>=0?"+"+n:String(n);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const jstr=s=>esc(String(s??"").replace(/\\/g,"\\\\").replace(/'/g,"\\'")); /* safe string for inline JS in attributes */
function toast(html,ms=2200){const t=$("#toast");t.innerHTML=html;t.classList.add("show");clearTimeout(t._tm);t._tm=setTimeout(()=>t.classList.remove("show"),ms);}
/* A thrown handler on a phone has no console to inspect — surface it instead of dying silently. */
function reportError(where,err){
  try{console.error(where,err);
    toast('<b>⚠️ Something went wrong</b><div class="dim">'+esc(where)+" — "+esc((err&&err.message)||err)+"</div>",7000);}catch(_){}}
window.addEventListener("error",e=>reportError("Unexpected error",e.error||e.message));
window.addEventListener("unhandledrejection",e=>reportError("Background task failed",e.reason));
/* Dice use crypto.getRandomValues (CSPRNG) with rejection sampling — unbiased,
   far better than Math.random(). Falls back to Math.random() if crypto is missing. */
const _rndBuf=new Uint32Array(64);let _rndIdx=_rndBuf.length;
function rnd32(){
  if(typeof crypto==="undefined"||!crypto.getRandomValues)return Math.floor(Math.random()*4294967296);
  if(_rndIdx>=_rndBuf.length){crypto.getRandomValues(_rndBuf);_rndIdx=0;}
  return _rndBuf[_rndIdx++];}
function rollDie(n){
  n=Math.max(1,Math.floor(n));if(n===1)return 1;
  const limit=4294967296-(4294967296%n);
  let x;do{x=rnd32();}while(x>=limit); /* rejection sampling: no modulo bias */
  return 1+(x%n);}
function rollExpr(expr){ /* "2d6+3" etc */
  let total=0,parts=[],m,re=/([+-]?)\s*(?:(\d*)d(\d+)|(\d+))/g,any=false;
  while((m=re.exec(expr))!==null){ any=true; const sign=m[1]==="-"?-1:1;
    if(m[3]){const cnt=parseInt(m[2]||"1"),die=parseInt(m[3]);let s=0,rs=[];for(let i=0;i<cnt;i++){const r=rollDie(die);s+=r;rs.push(r);}total+=sign*s;parts.push((sign<0?"-":"")+cnt+"d"+die+" ["+rs.join(",")+"]");}
    else{const v=parseInt(m[4]);total+=sign*v;parts.push((sign<0?"-":"+")+v);}}
  return any?{total,detail:parts.join(" ")}:null;}
/* ================== STATE & STORAGE ================== */
const STORE_KEY="grimoire_v1";
let db={characters:[],currentId:null};
let curTab="main";
let hiddenOpen=false; /* 🙈 Hidden features section on the Features tab */
let defsOpen=false; /* Resistances & Immunities toggle on Main */
let detOpen=false; /* Details & flavour toggle on Main */
let _saveFailed=false;
/* Storage safety. _lastRaw is the exact text this window last read from or wrote to localStorage.
   - If the stored text can't be read (damaged), saving is locked so it is never overwritten; the player
     chooses what to do in a recovery dialog (download it, go back to the last good copy, or start fresh).
   - If another window (a browser tab next to the installed app) saved in the meantime, this window adopts
     that newer data instead of overwriting it. Every change is saved at once, so nothing else is pending. */
const PREV_KEY="grimoire_v1_prev",DAMAGED_KEY="grimoire_v1_damaged";
/* all localStorage access goes through here, so the self-tests can swap in a fake */
let store={get:k=>localStorage.getItem(k),set:(k,v)=>localStorage.setItem(k,v),del:k=>localStorage.removeItem(k),keys:()=>Object.keys(localStorage)};
let _lastRaw,_storeLocked=null,_lockWarned=false;
function save(){
  if(_storeLocked){if(!_lockWarned){_lockWarned=true;
      try{toast("⚠️ Not saved: "+(_storeLocked==="deleted"?"Grimoire's data was deleted in another window. Reload the app.":"your saved data couldn't be read. Choose what to do in the recovery dialog."),8000);}catch(_){}}
    return;}
  try{
    const now=store.get(STORE_KEY);
    if(_lastRaw!==undefined&&now!==null&&now!==_lastRaw){adoptStored(now,true);return;}
    const json=JSON.stringify(db);
    store.set(STORE_KEY,json);_lastRaw=json;_saveFailed=false;}
  catch(e){ /* quota exceeded / private mode: characters are the player's session — never fail silently */
    console.error("save failed",e);
    if(!_saveFailed){_saveFailed=true;
      try{toast("⚠️ Could not save — device storage is full or blocked.<div class=\"dim\">Back up your data (⚙️ → Back up everything) before closing the app.</div>",9000);}catch(_){}}}}
/* parse stored text into a db object, or null when it isn't one */
function parseStore(raw){try{const d=JSON.parse(raw);return d&&typeof d==="object"&&Array.isArray(d.characters)?d:null;}catch(e){return null;}}
/* fill in app-wide fields and upgrade every character; a character that can't be upgraded is set aside, never dropped */
function normalizeDb(d){
  d.customSubs=_arr(d.customSubs,[]).map(sanitizePack).filter(Boolean);
  d.customRaces=_arr(d.customRaces,[]).map(sanitizeRace).filter(Boolean);
  d.customFeats=_arr(d.customFeats,[]).map(sanitizeFeat).filter(Boolean);
  d.rollLog=_arr(d.rollLog,[]);
  if(d.refSite!=="ddb")d.refSite="5etools";
  d.booksOff=[...new Set(_arr(d.booksOff,[]).map(sourceId).filter(Boolean))]; /* "My books": the books switched off */
  d.broken=_arr(d.broken,[]);
  const ok=[];
  d.characters.forEach(c=>{try{if(!c||typeof c!=="object")throw new Error("not a character");migrate(c);ok.push(c);}
    catch(e){console.error("character could not be read",e);d.broken.push(c);}});
  d.characters=ok;
  if(!d.broken.length)delete d.broken;
  return d;}
function load(){
  db={characters:[],currentId:null};
  let raw=null;try{raw=store.get(STORE_KEY);}catch(e){}
  if(raw!==null){
    const d=parseStore(raw);
    if(d){db=d;_lastRaw=raw;try{if(store.get(PREV_KEY)!==raw)store.set(PREV_KEY,raw);}catch(e){} /* last good copy */}
    else _storeLocked="unreadable";}
  normalizeDb(db);}
/* after start-up: say what load() couldn't do */
function loadNotices(){
  if(_storeLocked==="unreadable")recoveryModal();
  else if(db.broken)toast("⚠️ "+db.broken.length+" character(s) couldn't be read and were set aside. They are kept in ⚙️ → Back up everything.",9000);}
/* Another window saved newer data: take it (and say so) instead of overwriting it. */
function adoptStored(raw,fromSave){
  const d=parseStore(raw);if(!d)return false;
  const open=db.currentId;
  db=normalizeDb(d);_lastRaw=raw;db.currentId=open&&db.characters.some(c=>c.id===open)?open:null;
  try{closeModal();}catch(_){}
  try{if(db.currentId)renderTab();else showList();}catch(_){}
  toast(fromSave?"🔄 Grimoire was changed in another window, so that newer data is loaded. Your last change wasn't saved: please redo it."
    :"🔄 Updated with changes made in another Grimoire window.",7000);
  return true;}
window.addEventListener("storage",e=>{
  if(e.storageArea&&e.storageArea!==window.localStorage)return;
  if(e.key===null){_storeLocked="deleted";return;} /* "Delete all app data" in another window */
  if(e.key!==STORE_KEY||_storeLocked)return;
  if(e.newValue===null){_storeLocked="deleted";return;}
  if(e.newValue!==_lastRaw)adoptStored(e.newValue,false);});
/* The stored data couldn't be read. Nothing has been overwritten; the player picks a way out. */
function recoveryModal(){
  let prev=null;try{prev=store.get(PREV_KEY);}catch(e){}
  const pd=prev&&parseStore(prev);
  openModal(`<h2>⚠️ Saved data couldn't be read</h2>
   <p>Grimoire found saved data on this device but it is damaged, so it was <b>not</b> loaded and nothing has been overwritten.</p>
   <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="downloadText(store.get(STORE_KEY)||'','grimoire-damaged-data.json')">📤 Download the damaged data</button>
   ${pd?`<button class="btn" style="width:100%;margin-bottom:8px" onclick="recoverFrom('prev')">↩ Use the last good copy (${pd.characters.length} character${pd.characters.length===1?"":"s"})</button>`:""}
   <button class="btn danger" style="width:100%;margin-bottom:8px" onclick="recoverFrom('fresh')">Start fresh (the damaged data is kept aside)</button>
   <p class="dim">You can also restore a backup file afterwards (⚙️ → Restore backup).</p>`);}
function recoverFrom(how){
  let raw=null;try{raw=store.get(STORE_KEY);}catch(e){}
  try{if(raw!==null)store.set(DAMAGED_KEY,raw);}catch(e){toast("⚠️ Couldn't keep a copy of the damaged data. Download it first.");return;}
  const pd=how==="prev"?parseStore(store.get(PREV_KEY)):null;
  db=normalizeDb(pd||{characters:[],currentId:null});db.currentId=null;
  _storeLocked=null;_lockWarned=false;_lastRaw=undefined;
  save();closeModal();showList();
  toast(pd?"↩ Last good copy restored":"Started fresh. The damaged data is kept aside on this device.");}
/* "Don't ask again" answers live per character in c.dontAsk[key]; ⚙️ lists them with an "Ask again" button. */
const DONT_ASK_LABELS={hpLevelUp:"Hit points on level-up: always take the average",dmgDetails:"Damage taken: just ask for the amount (no type or source)",
  critAsk:"Critical hits: double the dice without asking",smiteAsk:"Smite: don't offer it when rolling damage (💥 on the attack still does)",sneakAsk:"Sneak Attack: don't offer it when rolling damage (💥 on the attack still does)"};
function resetDontAsk(k){const c=cur();if(!c)return;delete c.dontAsk[k];touch();openSrdManager();toast("The app will ask again");}
/* ---- homebrew shapes (stored app-wide, also restored from backups): anything else is dropped ---- */
const _str=(v,d="")=>typeof v==="string"?v:d;
const _uses=v=>typeof v==="number"&&Number.isFinite(v)?Math.max(0,Math.floor(v)):typeof v==="string"&&v.trim()?v.trim().slice(0,120):0;
function _fxList(v){return _arr(v,[]).filter(e=>e&&typeof e==="object"&&typeof e.t==="string"&&e.t.length<40).map(e=>{fxSanitize(e);return e;});}
function sanitizePack(p){
  if(!p||typeof p!=="object"||typeof p.name!=="string"||!p.name.trim()||typeof p.class!=="string"||!Array.isArray(p.features))return null;
  const features=p.features.filter(f=>f&&typeof f==="object").map(f=>({name:_str(f.name,"Feature")||"Feature",desc:_str(f.desc),
    levels:(Array.isArray(f.levels)?f.levels:[f.level||1]).map(Number).filter(x=>Number.isInteger(x)&&x>=1&&x<=20),
    uses:_uses(f.uses),recharge:f.recharge==="short"?"short":"long"})).filter(f=>f.levels.length);
  if(!features.length)return null;
  return {edition:["2014","2024","any"].includes(p.edition)?p.edition:"any",class:p.class,name:p.name.trim(),features};}
function sanitizeRace(r){
  if(!r||typeof r!=="object"||typeof r.name!=="string"||!r.name.trim())return null;
  const asi={};const a=_obj(r.asi,{});ABILITIES.forEach(k=>{const v=Math.floor(+a[k]||0);if(v>=1&&v<=3)asi[k]=v;});
  return {name:r.name.trim(),size:["Tiny","Small","Medium","Large","Huge"].includes(r.size)?r.size:"Medium",
    speed:Math.max(0,Math.min(120,Math.floor(+r.speed||30))),asi,
    traits:_arr(r.traits,[]).filter(t=>t&&typeof t.name==="string"&&t.name.trim()).map(t=>{const o={name:t.name.trim(),desc:_str(t.desc)};
      const fx=_fxList(t.fx);if(fx.length)o.fx=fx;return o;})};}
function sanitizeFeat(f){
  if(!f||typeof f!=="object"||typeof f.name!=="string"||!f.name.trim())return null;
  return {name:f.name.trim(),ed:"any",custom:true,uses:_uses(f.uses),recharge:f.recharge==="short"?"short":"long",fx:_fxList(f.fx),desc:_str(f.desc)};}
/* ---- 💾 back up everything / restore / delete all app data ---- */
function exportAll(){
  const data={characters:db.characters,customSubs:db.customSubs,customRaces:db.customRaces,customFeats:db.customFeats,refSite:db.refSite,booksOff:db.booksOff};
  if(db.broken&&db.broken.length)data.broken=db.broken;
  const d=new Date(),day=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  downloadText(JSON.stringify({grimoireBackup:1,exported:d.toISOString(),data},null,1),"grimoire-backup-"+day+".json");
  toast("💾 Backup downloaded: "+db.characters.length+" character"+(db.characters.length===1?"":"s")+" and your homebrew");}
const isBackup=o=>!!(o&&typeof o==="object"&&o.grimoireBackup&&o.data&&Array.isArray(o.data.characters));
let _pendingRestore=null;
function restoreBackupModal(o){
  _pendingRestore=o.data;const d=o.data,n=d.characters.length;
  const hb=[_arr(d.customSubs,[]).length&&_arr(d.customSubs,[]).length+" subclass pack(s)",_arr(d.customRaces,[]).length&&_arr(d.customRaces,[]).length+" race(s)",
    _arr(d.customFeats,[]).length&&_arr(d.customFeats,[]).length+" feat(s)"].filter(Boolean).join(", ");
  openModal(`<h2>📥 Restore backup ${XBTN}</h2>
   <p>This backup${o.exported?" from "+esc(String(o.exported).slice(0,10)):""} has <b>${n} character${n===1?"":"s"}</b>${hb?" and homebrew: "+esc(hb):""}.</p>
   <button class="btn" style="width:100%;margin-bottom:8px" onclick="applyRestore(false)">➕ Add to what's on this device</button>
   <p class="dim" style="margin-top:0">Keeps everything you have. Characters already here are added again as copies; homebrew with the same name is skipped.</p>
   <button class="btn danger" style="width:100%;margin-bottom:8px" onclick="applyRestore(true)">♻️ Replace everything on this device</button>
   <p class="dim" style="margin-top:0">Your current ${db.characters.length} character(s) and homebrew are replaced. Back them up first if unsure.</p>
   <button class="btn ghost small" onclick="exportAll()">💾 Back up current data first</button>`);}
function applyRestore(replace){
  const d=_pendingRestore;if(!d)return;
  const inc=normalizeDb(JSON.parse(JSON.stringify({characters:d.characters,customSubs:d.customSubs,customRaces:d.customRaces,customFeats:d.customFeats,refSite:d.refSite,booksOff:d.booksOff,broken:d.broken,currentId:null})));
  if(replace){
    if(!confirm("Replace all characters and homebrew on this device with the backup?"))return;
    db=inc;db.currentId=null;}
  else{
    inc.characters.forEach(c=>{if(db.characters.some(x=>x.id===c.id)){c.id=uid();c.name+=" (restored)";}db.characters.push(c);});
    inc.customSubs.forEach(p=>{if(!db.customSubs.some(x=>x.class===p.class&&normSub(x.name)===normSub(p.name)&&x.edition===p.edition))db.customSubs.push(p);});
    inc.customRaces.forEach(r=>{if(!db.customRaces.some(x=>x.name===r.name))db.customRaces.push(r);});
    inc.customFeats.forEach(f=>{if(!db.customFeats.some(x=>x.name===f.name))db.customFeats.push(f);});
    if(inc.broken)db.broken=[...(db.broken||[]),...inc.broken];}
  _pendingRestore=null;save();closeModal();showList();
  toast("📥 Backup restored: "+inc.characters.length+" character"+(inc.characters.length===1?"":"s"));}
function pickBackupFile(){
  const inp=document.createElement("input");inp.type="file";inp.accept=".json,application/json";
  inp.onchange=()=>{const f=inp.files[0];if(!f)return;const rd=new FileReader();
    rd.onload=()=>{let o=null;try{o=JSON.parse(rd.result);}catch(e){}
      if(isBackup(o))restoreBackupModal(o);else toast("⚠️ That isn't a Grimoire backup file (for one character, use 📥 Import character).");};
    rd.readAsText(f);};
  inp.click();}
function deleteAllDataModal(){
  openModal(`<h2>🗑️ Delete all app data ${XBTN}</h2>
   <p>Removes everything Grimoire stored on this device: <b>all ${db.characters.length} character(s)</b>, homebrew, settings, the downloaded SRD library and the offline copy of the app. Do this before uninstalling.</p>
   <button class="btn ghost" style="width:100%;margin-bottom:8px" onclick="exportAll()">💾 Back up everything first</button>
   <label>Type DELETE to confirm</label><input id="delAllTxt" autocomplete="off">
   <div class="spacer"></div><button class="btn danger" style="width:100%" onclick="deleteAllData()">Delete everything</button>`);}
async function deleteAllData(){
  if((($("#delAllTxt")||{}).value||"").trim().toUpperCase()!=="DELETE"){toast("Type DELETE to confirm");return;}
  _storeLocked="deleted";_lockWarned=true; /* nothing may be written back after this */
  const done=[];
  try{store.keys().filter(k=>k.startsWith("grimoire")).forEach(k=>store.del(k));done.push("characters & settings");}catch(e){}
  try{if(typeof indexedDB!=="undefined")await new Promise(res=>{const rq=indexedDB.deleteDatabase("grimoire_srd");rq.onsuccess=rq.onerror=rq.onblocked=()=>res();});
    SRD.spells2014=SRD.spells2024=SRD.items=SRD.classes=null;done.push("SRD library");}catch(e){}
  try{if(typeof caches!=="undefined"){const ks=await caches.keys();await Promise.all(ks.filter(k=>k.startsWith("grimoire")).map(k=>caches.delete(k)));done.push("offline copy");}}catch(e){}
  try{if(navigator.serviceWorker){const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()));}}catch(e){}
  db={characters:[],currentId:null};
  openModal(`<h2>All Grimoire data deleted</h2><p>Removed: ${esc(done.join(", "))}.</p>
   <p>You can uninstall the app now. Opening it again starts Grimoire empty.</p>
   <button class="btn" style="width:100%" onclick="location.reload()">Start again</button>`);}
function downloadText(text,name){
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"application/json"}));
  a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
const SCHEMA_VERSION=2;
const HIT_DIE_SIZES=["d4","d6","d8","d10","d12"];
/* An icon is a short emoji: anything longer or carrying markup falls back to the default */
const safeIcon=v=>typeof v==="string"&&v.length&&v.length<=8&&!/[<>&"'\\`]/.test(v)?v:"🔆";
const _arr=(v,d)=>Array.isArray(v)?v:d;
const _obj=(v,d)=>(v&&typeof v==="object"&&!Array.isArray(v))?v:d;
/* what a skipped level-up choice can be (stored in c.pending); hit points and subclass are worked out from the sheet */
const PENDING_KINDS=["asi","spells"];
function migrate(c){ /* upgrade older saves in place — must survive partial, old or hand-edited JSON */
  c.id=c.id||uid();
  c.name=(typeof c.name==="string"&&c.name.trim())?c.name:"Unnamed";
  if(c.edition!=="2024")c.edition="2014";
  if(c.acMode!=="auto")c.acMode="manual";
  /* classes */
  c.classes=_arr(c.classes,[]).filter(k=>k&&k.name);
  if(!c.classes.length)c.classes=[{name:"Fighter",subclass:"",level:1}];
  c.classes.forEach(k=>{k.subclass=k.subclass||"";k.level=Math.min(20,Math.max(1,+k.level||1));
    if(typeof k.subChoice!=="string"||!k.subChoice)delete k.subChoice;});
  /* core numbers */
  c.abilities=_obj(c.abilities,{});
  ABILITIES.forEach(a=>c.abilities[a]=Math.max(1,Math.min(30,+c.abilities[a]||10)));
  c.saveProf=_obj(c.saveProf,{});
  ABILITIES.forEach(a=>c.saveProf[a]=!!c.saveProf[a]);
  c.skills=_obj(c.skills,{});
  SKILLS.forEach(([k])=>c.skills[k]=[0,1,2].includes(+c.skills[k])?+c.skills[k]:0);
  c.jack=!!c.jack;
  c.hp=_obj(c.hp,{});
  c.hp.max=Math.max(1,+c.hp.max||1);
  if(c.hp.mode==="auto"){ /* automatic max HP: one hit-die result per character level (+ CON, + adjustment) */
    c.hp.rolls=_arr(c.hp.rolls,[]).filter(r=>r&&typeof r.cls==="string"&&HIT_DIE_SIZES.includes(r.d))
      .map(r=>({cls:r.cls,d:r.d,v:Math.max(1,Math.min(dieSize(r.d),Math.floor(+r.v||1)))}));
    c.hp.adj=Math.floor(+c.hp.adj||0);if(!c.hp.adj)delete c.hp.adj;}
  else{c.hp.mode="manual";delete c.hp.rolls;delete c.hp.adj;}
  c.hp.current=Number.isFinite(+c.hp.current)?+c.hp.current:c.hp.max;
  c.hp.temp=Math.max(0,+c.hp.temp||0);
  /* hit dice: one pool per die size; totals always come from the class levels, only the spent dice are stored */
  {const hd=_obj(c.hitDice,{}),pools=hitDicePools({classes:c.classes,hitDice:{used:{}}});c.hitDice={used:{}};
   if(hd.used&&typeof hd.used==="object")pools.forEach(p=>{const n=Math.floor(+hd.used[p.die]||0);if(n>0)c.hitDice.used[p.die]=Math.min(p.total,n);});
   else{let left=Math.max(0,Math.floor(+hd.used||0)); /* pre-v36: one die for the whole character — the old die first, then the largest */
     pools.slice().sort((a,b)=>(b.die===hd.die)-(a.die===hd.die)).forEach(p=>{const n=Math.min(p.total,left);if(n){c.hitDice.used[p.die]=n;left-=n;}});}}
  c.deathSaves=_obj(c.deathSaves,{});
  c.deathSaves.s=Math.max(0,Math.min(3,+c.deathSaves.s||0));
  c.deathSaves.f=Math.max(0,Math.min(3,+c.deathSaves.f||0));
  c.ac=+c.ac||10;c.initMisc=+c.initMisc||0;c.speed=+c.speed||30;c.xp=Math.max(0,+c.xp||0);
  c.inspiration=!!c.inspiration;
  c.conditions=_arr(c.conditions,[]).filter(x=>CONDITIONS.includes(x));
  c.exhaustion=Math.max(0,Math.min(6,+c.exhaustion||0));
  /* defenses — every sub-field, not just the parent: a half-built object used to throw */
  const d=c.defenses=_obj(c.defenses,{});
  d.dmg=_obj(d.dmg,{});d.condimm=_arr(d.condimm,[]);
  d.custom=_arr(d.custom,[]).filter(x=>x&&typeof x.t==="string"&&DEF_STATES[x.s]).map(x=>{const o={t:x.t,s:x.s};
    const dt=x.dt==="all"?"all":normDmgType(x.dt);if(dt){o.dt=dt;if(DMG_SOURCES[x.from])o.from=x.from;}return o;});
  /* origin ids ("name|book"): a string, or gone (a typed race is then matched by its name) */
  ["raceId","backgroundId"].forEach(k=>{if(c[k]!==undefined&&!(typeof c[k]==="string"&&c[k].length<120&&c[k].includes("|")))delete c[k];});
  /* details */
  c.details=_obj(c.details,{});
  ["height","weight","age","eyes","hair","skin","flavor"].forEach(k=>c.details[k]=c.details[k]||"");
  c.details.size=c.details.size||"Medium";
  /* spellcasting */
  const sc=c.spellcasting=_obj(c.spellcasting,{});
  if(!ABILITIES.includes(sc.ability))sc.ability="int";
  sc.slots=_obj(sc.slots,{});
  for(let l=1;l<=9;l++){const sl=sc.slots[l]=_obj(sc.slots[l],{});
    sl.max=Math.max(0,+sl.max||0);sl.used=Math.max(0,Math.min(sl.max,+sl.used||0));}
  sc.pact=_obj(sc.pact,{});
  sc.pact.level=Math.max(1,Math.min(5,+sc.pact.level||1));
  sc.pact.max=Math.max(0,+sc.pact.max||0);
  sc.pact.used=Math.max(0,Math.min(sc.pact.max,+sc.pact.used||0));
  sc.spells=_arr(sc.spells,[]).filter(x=>x&&x.name);
  {const seen=new Set();sc.spells.forEach(x=>{x.level=Math.max(0,Math.min(9,+x.level||0));
    if(typeof x.id!=="string"||!x.id||seen.has(x.id))x.id=uid();seen.add(x.id);
    if(x.book!==undefined&&!(typeof x.book==="string"&&SOURCES[x.book]))delete x.book;});} /* stable ids, unique even in a hand-copied file */
  /* inventory */
  const inv=c.inventory=_obj(c.inventory,{});
  inv.items=_arr(inv.items,[]).filter(it=>it&&it.name);
  inv.currency=_obj(inv.currency,{});
  ["cp","sp","ep","gp","pp"].forEach(k=>inv.currency[k]=Math.max(0,+inv.currency[k]||0));
  /* lists */
  c.attacks=_arr(c.attacks,[]).filter(a=>a&&a.name);
  c.features=_arr(c.features,[]).filter(f=>f&&f.name);
  c.heals=_arr(c.heals,[]).filter(h=>h&&typeof h.name==="string"&&h.name.trim());
  c.profs=_obj(c.profs,{});
  ["armor","weapons","tools","languages"].forEach(k=>c.profs[k]=c.profs[k]||"");
  c.notes=typeof c.notes==="string"?c.notes:"";
  c.activeBuffs=_arr(c.activeBuffs,[]);
  c.customBuffs=_arr(c.customBuffs,[]).filter(b=>b&&b.name);
  {const taken=new Set(BUFFS.map(b=>b.name.toLowerCase())); /* a custom buff can't share a name: buffs are found by name */
   c.customBuffs.forEach(b=>{b.name=String(b.name).trim()||"Buff";let nm=b.name,k=2;
     while(taken.has(nm.toLowerCase()))nm=b.name+" ("+(k++)+")";
     taken.add(nm.toLowerCase());b.name=nm;});}
  c.customBuffs.forEach(b=>{b.fx=Array.isArray(b.fx)?b.fx:[];
    b.ic=safeIcon(b.ic);
    if(b.dmgDice!==undefined){const d=String(b.dmgDice||"").replace(/\s+/g,""); /* old "Weapon damage dice" field → an ordinary dice effect */
      if(isDiceVal(d))b.fx.push({t:"dmg.all",v:d});delete b.dmgDice;}
    b.fx.forEach(fxSanitize);});
  {const bt=c.buffTargets&&typeof c.buffTargets==="object"&&!Array.isArray(c.buffTargets)?c.buffTargets:{};c.buffTargets={};
   Object.keys(bt).forEach(k=>{const o=bt[k];if(o&&(o.k==="item"||o.k==="spell")&&scopeValid(o))c.buffTargets[k]=o.k==="item"?{k:"item",id:o.id}:{k:"spell",name:o.name};});}
  if(c.concentration===undefined)c.concentration=null;
  if(!c.wildSurge||typeof c.wildSurge!=="object"||!(+c.wildSurge.n>=1&&+c.wildSurge.n<=8))c.wildSurge=null;
  c.journal=_arr(c.journal,[]);
  c.companions=_arr(c.companions,[]).filter(p=>p&&p.name);
  c.companions.forEach(p=>{
    p.id=p.id||uid();
    if(!COMP_KINDS[p.kind])p.kind="companion"; /* pre-v1.4 entries were all untyped companions */
    p.conc=!!p.conc;
    if(p.active===undefined)p.active=true;
    p.hpMax=Math.max(1,+p.hpMax||1);
    p.hpCur=Math.max(0,Math.min(p.hpMax,Number.isFinite(+p.hpCur)?+p.hpCur:p.hpMax));
    p.attacks=_arr(p.attacks,[]).filter(a=>a&&a.name);});
  /* v40: links by name become links by id (spellRef → spell id, granted spells/summons → feature id) */
  {const spl=sc.spells,ids=new Set(spl.map(x=>x.id));
   const toId=r=>{if(typeof r!=="string"||!r||ids.has(r))return r;const m=spl.find(x=>x.name===r);return m?m.id:r;};
   (c.attacks||[]).forEach(a=>{if(a&&a.spellRef)a.spellRef=toId(a.spellRef);});
   (c.heals||[]).forEach(h=>{if(h&&h.spellRef)h.spellRef=toId(h.spellRef);});
   const fIds=new Set(c.features.map(f=>f.id));
   const fid=(id,name)=>{if(typeof id==="string"&&fIds.has(id))return id;
     const m=name?c.features.filter(f=>f.name===name):[];return m.length===1?m[0].id:undefined;}; /* ambiguous names stay unlinked */
   spl.forEach(x=>{if(x.fromFeat!==undefined||x.fromFeature){const v=fid(x.fromFeat,x.fromFeature);if(v)x.fromFeat=v;else delete x.fromFeat;}});
   c.companions.forEach(p=>{if(p.srcFeat!==undefined||p.src){const v=fid(p.srcFeat,p.src);if(v)p.srcFeat=v;else delete p.srcFeat;}});}
  c.plan=_obj(c.plan,{});
  /* level-up choices skipped in the walkthrough, finished later from the Features tab; only for levels the class still has */
  {const lv={},seen=new Set(),n=(v,lo,hi)=>Math.max(lo,Math.min(hi,Math.floor(+v)||0));c.classes.forEach(k=>lv[k.name]=+k.level||0);
   c.pending=_arr(c.pending,[]).filter(p=>p&&typeof p==="object"&&PENDING_KINDS.includes(p.kind)&&lv[p.cls]>0&&+p.lv>=1&&+p.lv<=lv[p.cls])
    .map(p=>{const o={id:typeof p.id==="string"&&p.id?p.id.slice(0,40):uid(),kind:p.kind,cls:p.cls,lv:n(p.lv,1,20)};
      if(p.kind==="spells"){o.dS=n(p.dS,0,20);o.dC=n(p.dC,0,10);o.mode=p.mode==="prepared"?"prepared":"known";o.maxLv=n(p.maxLv,0,9);}
      return o;}).filter(o=>{const k=o.kind+"|"+o.cls+"|"+o.lv;if(seen.has(k))return false;seen.add(k);return true;});}
  c.encVariant=!!c.encVariant;
  c.houseRules=!!c.houseRules;if(!c.houseRules)delete c.houseRules;
  {const da=_obj(c.dontAsk,{});c.dontAsk={};Object.keys(da).forEach(k=>{if(typeof da[k]==="string"||typeof da[k]==="boolean")c.dontAsk[k]=da[k];});}
  if(!(typeof c.color==="string"&&/^#[0-9a-f]{3,8}$/i.test(c.color)))c.color=AVATAR_COLORS[0]; /* it goes into a style attribute */
  c.updated=+c.updated||Date.now();
  /* per-entry upgrades */
  c.features.forEach(f=>{
    if(typeof f.id!=="string"||!f.id)f.id=uid(); /* stable id: ability attacks and healing link to it, so renaming is safe */
    f.fav=!!f.fav;f.hidden=!!f.hidden;
    if(f.hidden)f.fav=false;
    if(f.grants){
      f.grants.spells=_arr(f.grants.spells,[]).filter(x=>typeof x==="string"?x.trim():(x&&x.name));
      f.grants.summons=_arr(f.grants.summons,[]).filter(x=>x&&x.name);
      const inv=Math.max(0,Math.min(10,Math.floor(+f.grants.invocations)||0));if(inv)f.grants.invocations=inv;else delete f.grants.invocations;
      if(!f.grants.spells.length&&!f.grants.summons.length&&!inv)delete f.grants;}
    ["invRef","featRef"].forEach(k=>{if(f[k]!==undefined&&!(typeof f[k]==="string"&&f[k].length<120))delete f[k];});
    if(f.uses&&!f.recharge)f.recharge="long";
    if(!f.effects)f.effects=autoEffects(f.name,f.desc);
    if(Array.isArray(f.effects))f.effects.forEach(fxSanitize);
    if(f.slotCast===undefined&&detectSlotCast(f.desc))f.slotCast=true;});
  c.attacks.forEach(a=>{
    if(!a.dmgParts){a.dmgParts=a.damage?[{d:a.damage,t:a.type||""}]:[];delete a.damage;delete a.type;}
    if(!["melee","ranged","spell","ability"].includes(a.kind))a.kind="melee";
    if(a.mastery!==undefined&&!Object.prototype.hasOwnProperty.call(MASTERIES,a.mastery))delete a.mastery;
    if(!resolvesLikeSpell(a)||!ABILITIES.includes(a.save))delete a.save;
    sanitizeSpellAtk(a);});
  c.heals.forEach(sanitizeHeal);
  /* Items need a stable id: attacks used to link by name, so the first rename or re-save
     orphaned the link. Backfill the id and re-point any attack that used the old key. */
  inv.items.forEach(it=>{
    if(typeof it.desc==="string"&&it.desc.includes("(Sets CON to 19"))it.desc=it.desc.split("\n(Sets CON to 19 — adjust manually if needed.)").join(""); /* pre-v37 note, appended on every load */
    if(!it.id){const oldKey=it.name;it.id=uid();
      c.attacks.forEach(a=>{if(a.itemId===oldKey)a.itemId=it.id;});}
    enrichItem(it,false);
    if(it.weapon&&it.weapon.mastery!==undefined&&!Object.prototype.hasOwnProperty.call(MASTERIES,it.weapon.mastery))delete it.weapon.mastery;});
  c.schema=SCHEMA_VERSION;
  return c;}
/* Spell-attack fields only live on spell attacks, and only in a shape the math understands — a bad value is
   dropped (the attack falls back to the plain behaviour) instead of turning into NaN dice or endless rays. */
function sanitizeSpellAtk(a){
  const SP=["spellRef","spellLevel","useCasting","upRays","cantripScale"],RES=["autoHit","onSave","onSaveText","cond","condNote","rays"],AB=["featId","tiers"];
  (a.dmgParts||[]).forEach(p=>{if(a.kind!=="spell"||typeof p.up!=="string"||!/^\s*\d*d\d+\s*$/i.test(p.up))delete p.up;});
  if(!resolvesLikeSpell(a))RES.forEach(k=>delete a[k]);
  if(a.kind!=="ability")AB.forEach(k=>delete a[k]);
  else{if(typeof a.featId!=="string"||!a.featId)delete a.featId;
    if(a.tiers!==undefined){a.tiers=sanitizeTiers(a.tiers);if(!a.tiers.length)delete a.tiers;}
    delete a.magic;delete a.ammoId;delete a.mastery;}
  if(a.kind!=="spell"){SP.forEach(k=>delete a[k]);
    if(a.kind!=="ability")return;}
  if(typeof a.spellRef!=="string"||!a.spellRef.trim())delete a.spellRef;
  if(a.spellLevel!==undefined){const l=Math.floor(+a.spellLevel);if(l>=0&&l<=9)a.spellLevel=l;else delete a.spellLevel;}
  if(a.useCasting!==undefined)a.useCasting=!!a.useCasting;
  if(!a.autoHit||ABILITIES.includes(a.save))delete a.autoHit;else a.autoHit=true;
  if(!ABILITIES.includes(a.save)||!["half","none","text"].includes(a.onSave))delete a.onSave;
  if(a.onSave!=="text"||typeof a.onSaveText!=="string")delete a.onSaveText;
  if(!CONDITIONS.includes(a.cond))delete a.cond;
  if(typeof a.condNote!=="string")delete a.condNote;
  if(a.rays!==undefined){const r=Math.floor(+a.rays);if(r>1&&r<=20)a.rays=r;else delete a.rays;}
  if(a.upRays!==undefined){const r=Math.floor(+a.upRays);if(r>0&&r<=10)a.upRays=r;else delete a.upRays;}
  if(!["dice","rays"].includes(a.cantripScale))delete a.cantripScale;}
/* Healing section entry: {name, amt ("1d10", "1d4+wis"), temp (gives temporary HP), featId | spellRef (+spellLevel),
   tiers (feature: more dice at character levels), up (spell: dice per slot level above), notes}. */
function sanitizeHeal(h){
  h.name=h.name.trim();h.amt=typeof h.amt==="string"?h.amt.trim():"";
  h.temp=!!h.temp;if(!h.temp)delete h.temp;
  if(typeof h.notes!=="string"||!h.notes)delete h.notes;
  if(typeof h.featId!=="string"||!h.featId)delete h.featId;
  if(typeof h.spellRef!=="string"||!h.spellRef.trim()||h.featId)delete h.spellRef;
  if(h.spellLevel!==undefined){const l=Math.floor(+h.spellLevel);if(l>=1&&l<=9&&!h.featId)h.spellLevel=l;else delete h.spellLevel;}
  if(typeof h.up!=="string"||!DIE_RE.test(h.up)||!(h.spellRef||h.spellLevel))delete h.up;
  if(h.tiers!==undefined){h.tiers=h.spellRef||h.spellLevel?[]:sanitizeTiers(h.tiers);if(!h.tiers.length)delete h.tiers;}}
function cur(){return db.characters.find(c=>c.id===db.currentId)||null;}

function newCharacter(){
  return {id:uid(),name:"New Hero",edition:"2014",race:"",background:"",alignment:"",xp:0,acMode:"auto",
    classes:[{name:"Fighter",subclass:"",level:1}],
    abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},
    saveProf:{str:false,dex:false,con:false,int:false,wis:false,cha:false},
    skills:Object.fromEntries(SKILLS.map(s=>[s[0],0])), jack:false,
    hp:{max:10,current:10,temp:0}, hitDice:{used:{}},
    ac:10, initMisc:0, speed:30,
    deathSaves:{s:0,f:0}, inspiration:false, conditions:[], exhaustion:0,
    defenses:{dmg:{},condimm:[],custom:[]},
    attacks:[],heals:[],
    spellcasting:{ability:"int",slots:Object.fromEntries([1,2,3,4,5,6,7,8,9].map(l=>[l,{max:0,used:0}])),pact:{level:1,max:0,used:0},spells:[]},
    inventory:{items:[],currency:{cp:0,sp:0,ep:0,gp:0,pp:0}},
    features:[], profs:{armor:"",weapons:"",tools:"",languages:""}, notes:"",
    details:{size:"Medium",height:"",weight:"",age:"",eyes:"",hair:"",skin:"",flavor:""},
    activeBuffs:[], customBuffs:[], concentration:null, journal:[], companions:[], plan:{}, pending:[], dontAsk:{},
    color:AVATAR_COLORS[Math.floor(Math.random()*AVATAR_COLORS.length)], updated:Date.now()};
}
function totalLevel(c){return c.classes.reduce((a,k)=>a+(+k.level||0),0)||1;}
function profBonus(c){return Math.ceil(totalLevel(c)/4)+1;}
/* ---- hit dice & hit points ---- */
const dieSize=d=>+String(d).slice(1)||8;
const hdAvg=d=>Math.floor(dieSize(d)/2)+1; /* the fixed value: d6 4, d8 5, d10 6, d12 7 */
const classDie=name=>HIT_DIE[name]||"d8";
/* [{die,total,used}] largest die first; totals from class levels, spent dice clamped to them */
function hitDicePools(c){const t={};(c.classes||[]).forEach(k=>{const d=classDie(k.name);t[d]=(t[d]||0)+(+k.level||0);});
  const u=(c.hitDice&&c.hitDice.used)||{};
  return Object.keys(t).sort((a,b)=>dieSize(b)-dieSize(a)).map(d=>({die:d,total:t[d],used:Math.max(0,Math.min(t[d],Math.floor(+u[d]||0)))}));}
function hitDiceLeft(c){return hitDicePools(c).reduce((s,p)=>s+p.total-p.used,0);}
/* Base max HP before effects. Automatic: every level's hit-die result + CON modifier (at least 1 per level, and the
   current CON counts for every level, RAW) + an adjustment. Manual: the number the player typed. */
function hpBase(c){
  if(c.hp.mode!=="auto")return Math.max(1,+c.hp.max||1);
  const con=amod(c,"con");
  return Math.max(1,(c.hp.rolls||[]).reduce((s,r)=>s+Math.max(1,r.v+con),0)+(+c.hp.adj||0));}
/* Make the stored rolls match the class levels: extra ones (levels removed) go, newest first.
   Returns the levels that still need a hit-die result, in class order: [{cls,d,lv}] */
function hpGainsNeeded(c){
  if(c.hp.mode!=="auto")return [];
  const rolls=c.hp.rolls=c.hp.rolls||[];
  for(let i=rolls.length-1;i>=0;i--){const r=rolls[i],k=c.classes.find(x=>x.name===r.cls);
    if(!k||rolls.filter(x=>x.cls===r.cls).length>(+k.level||0))rolls.splice(i,1);}
  const out=[];
  c.classes.forEach(k=>{const have=rolls.filter(x=>x.cls===k.name).length;
    for(let lv=have+1;lv<=(+k.level||0);lv++)out.push({cls:k.name,d:classDie(k.name),lv});});
  return out;}
/* levels that have no hit-die result yet (read-only, safe while drawing) */
function hpLevelsMissing(c){if(c.hp.mode!=="auto")return 0;
  return c.classes.reduce((n,k)=>n+Math.max(0,(+k.level||0)-(c.hp.rolls||[]).filter(r=>r.cls===k.name).length),0);}
/* the very first level of a character always takes the maximum of its die */
function addHpRoll(c,g,v){const first=!c.hp.rolls.length;
  c.hp.rolls.push({cls:g.cls,d:g.d,v:first?dieSize(g.d):Math.max(1,Math.min(dieSize(g.d),Math.floor(+v||hdAvg(g.d))))});}
function classStr(c){return c.classes.map(k=>k.name+(k.subclass?" ("+k.subclass+")":"")+" "+k.level).join(" / ");}
function skillMod(c,key){const [,,ab]=SKILLS.find(s=>s[0]===key);const p=c.skills[key]||0;
  let b=amod(c,ab)+(p>=1?profBonus(c):0)+(p===2?profBonus(c):0);
  if(p===0&&c.jack)b+=Math.floor(profBonus(c)/2);
  /* a skill check IS an ability check, so check.* bonuses (and 2024 exhaustion) apply too */
  return b+bonusFor(c,"skill."+key)+bonusFor(c,"check."+ab);}
function ablCheckMod(c,a){return amod(c,a)+bonusFor(c,"check."+a);}
function saveMod(c,ab){return amod(c,ab)+(c.saveProf[ab]?profBonus(c):0)+bonusFor(c,"save."+ab);}
function touch(){const c=cur();if(c)c.updated=Date.now();save();}
