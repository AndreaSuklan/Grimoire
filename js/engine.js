/* Grimoire — Effects engine: formulas, active effects, bonuses, buffs, concentration, AC, abilities, breakdown popups, effects editor.
   A classic script sharing globals with the others; index.html loads them in order. */
"use strict";
/* ================== EFFECTS ENGINE ================== */
/* lvCls: the class a class feature belongs to — then `level` means that class's level (Rage, Lay on Hands…),
   otherwise the character level (feats, races, custom entries). */
function evalFormula(c,v,raw,lvCls){ /* number | formula with prof, level, str…cha (modifiers) */
  if(v==null||v==="")return 0;
  if(typeof v==="number")return Number.isFinite(v)?Math.floor(v):0;
  const gm=raw?(a=>mod(c.abilities[a])):(a=>amod(c,a));
  const vars={prof:profBonus(c),pb:profBonus(c),level:totalLevel(c),lv:totalLevel(c),
    str:gm("str"),dex:gm("dex"),con:gm("con"),int:gm("int"),wis:gm("wis"),cha:gm("cha")};
  /* class levels by name (barbarian, fighter…): 0 for classes you don't have, so multiclass formulas stay right */
  CLASSES.forEach(k=>{if(k!=="Other")vars[k.toLowerCase()]=0;});
  (c.classes||[]).forEach(k=>{const n=String(k.name||"").toLowerCase();if(CLASSES.some(x=>x.toLowerCase()===n))vars[n]+=(+k.level||0);});
  if(lvCls){const k=(c.classes||[]).find(x=>x.name===lvCls);if(k)vars.level=vars.lv=+k.level||0;}
  const r=calcFormula(String(v),vars);
  return Number.isFinite(r)?Math.floor(r):0;}
/* A tiny arithmetic parser for formulas typed by players or carried by imported files. It knows numbers, the
   named values in `vars`, min()/max(), + - * / %, comparisons, && || !, and a ? b : c — nothing else, so a
   formula can never run code (the old Function() version could be tricked with letter-free JavaScript).
   Anything it doesn't understand (unknown names, stray symbols) gives NaN, which callers turn into 0. */
function calcFormula(src,vars){
  const toks=[],re=/\s*(\d+(?:\.\d+)?|[a-z_]+|>=|<=|===|!==|==|!=|&&|\|\||[-+*\/%()<>?:!,])/giy;
  let m,pos=0;src=String(src).toLowerCase();
  while(pos<src.length){re.lastIndex=pos;m=re.exec(src);
    if(!m){if(/^\s*$/.test(src.slice(pos)))break;return NaN;}
    toks.push(m[1]);pos=re.lastIndex;}
  if(!toks.length||toks.length>200)return NaN;
  let i=0;const peek=()=>toks[i],next=()=>toks[i++];
  const fail=()=>{throw new Error("formula");};
  const expect=t=>{if(next()!==t)fail();};
  const num=x=>typeof x==="boolean"?+x:x;
  function ternary(){const c=or();if(peek()==="?"){next();const a=ternary();expect(":");const b=ternary();return c?a:b;}return c;}
  function or(){let a=and();while(peek()==="||"){next();const b=and();a=a||b;}return a;}
  function and(){let a=cmp();while(peek()==="&&"){next();const b=cmp();a=a&&b;}return a;}
  function cmp(){let a=add();
    while(["<",">","<=",">=","==","===","!=","!=="].includes(peek())){const o=next(),b=num(add());a=num(a);
      a=o==="<"?a<b:o===">"?a>b:o==="<="?a<=b:o===">="?a>=b:(o==="=="||o==="===")?a===b:a!==b;}
    return a;}
  function add(){let a=mul();while(peek()==="+"||peek()==="-"){const o=next(),b=num(mul());a=o==="+"?num(a)+b:num(a)-b;}return a;}
  function mul(){let a=unary();while(["*","/","%"].includes(peek())){const o=next(),b=num(unary());a=num(a);a=o==="*"?a*b:o==="/"?a/b:a%b;}return a;}
  function unary(){const t=peek();
    if(t==="-"){next();return -num(unary());}
    if(t==="+"){next();return +num(unary());}
    if(t==="!"){next();return !num(unary());}
    return atom();}
  function atom(){const t=next();if(t===undefined)fail();
    if(/^\d/.test(t))return +t;
    if(t==="("){const v=ternary();expect(")");return v;}
    if(t==="min"||t==="max"){expect("(");const args=[num(ternary())];while(peek()===","){next();args.push(num(ternary()));}expect(")");
      return t==="min"?Math.min(...args):Math.max(...args);}
    if(/^[a-z_]+$/.test(t)&&Object.prototype.hasOwnProperty.call(vars,t))return vars[t];
    fail();}
  try{const v=ternary();if(i!==toks.length)return NaN;return num(v);}catch(e){return NaN;}}
function itemActive(it){return it.equipped&&!(it.needsAttune&&!it.attuned);}
function activeEffects(c){
  const out=[];
  /* owner: the carrying item's id (resolves "this item only"); buff: the buff's name (resolves "ask when switched on") */
  const add=(src,e,extra,owner,buff)=>{if(!e||!e.t)return;
    if(e.when==="armored"&&!equippedArmor(c))return;
    if(e.when==="unarmored"&&equippedArmor(c))return;
    if(e.ed&&e.ed!==(c.edition||"2014"))return; /* edition-specific rule */
    let on=e.on;
    if(on&&on.k==="self"){if(!owner)return;on={k:"item",id:owner,self:true};}
    else if(on&&on.k==="ask"){const tg=buff&&(c.buffTargets||{})[buff];if(!tg)return;on={...tg};}
    const o={src,t:e.t,v:e.v,origin:owner?"item":buff?"buff":"feature"};if(e.ab)o.ab=e.ab;if(e.from)o.from=e.from;if(e.dt)o.dt=e.dt;if(e.dType)o.dType=e.dType;if(on)o.on=on;if(extra)Object.assign(o,extra);
    out.push(o);};
  (c.features||[]).forEach(f=>(f.effects||[]).forEach(e=>add(f.name,e,f.cls?{cls:f.cls}:null)));
  ((c.inventory||{}).items||[]).forEach(it=>{if(itemActive(it))(it.effects||[]).forEach(e=>add(it.name,e,null,it.id));});
  (c.activeBuffs||[]).forEach(bn=>{const b=allBuffs(c).find(x=>x.name===bn);
    if(b)(b.fx||[]).forEach(e=>add((b.ic||"🔆")+" "+b.name,e,{buff:b.name,ic:b.ic||"🔆"},null,b.name));});
  {const ws=surgeNow(c);if(ws&&ws.n===6)add("💠 Wild Surge: protective lights",{t:"ac",v:1});}
  ruleEffects(c).forEach(e=>out.push(e)); /* rules the app applies for you — same pipeline, so they show in every ⓘ breakdown */
  return out;}
/* Penalties that come from the rules rather than from a feature or an item. They are pushed
   through the ordinary effects pipeline so every breakdown popup explains them for free. */
let _ruleDepth=0;
function ruleEffects(c){
  const out=[];
  /* 2024 exhaustion (PHB 2024): every D20 Test is reduced by 2 per level and Speed by 5 ft per
     level. DCs are NOT affected. The 2014 ladder is a set of conditions rather than a number,
     so it is surfaced as a roll-time warning instead — see rollAdvice(). */
  const ex=Math.max(0,+c.exhaustion||0);
  if(ex&&c.edition==="2024"){
    const src="😵 Exhaustion "+ex;
    out.push({src,t:"check.all",v:-2*ex},{src,t:"save.all",v:-2*ex},{src,t:"atk.all",v:-2*ex},
             {src,t:"spell.atk",v:-2*ex},{src,t:"speed",v:-5*ex});} /* initiative is a Dex check: check.all covers it */
  if(_ruleDepth)return out; /* the rules below read derived stats — one level deep is enough */
  _ruleDepth++;
  try{
    const ar=equippedArmor(c);
    if(ar&&ar.armor&&+ar.armor.strReq>0&&abl(c,"str")<+ar.armor.strReq)
      out.push({src:ar.name+" (needs Str "+ar.armor.strReq+")",t:"speed",v:-10});
    if(c.encVariant){const e=encumbrance(c);
      if(e.level===2)out.push({src:"🎒 Heavily encumbered",t:"speed",v:-20});
      else if(e.level===1)out.push({src:"🎒 Encumbered",t:"speed",v:-10});}
  }finally{_ruleDepth--;}
  return out;}
/* An item's count: a missing qty means one, an explicit 0 (an empty quiver) means none. */
function itemQty(it){if(!it||it.qty===undefined||it.qty===null||it.qty==="")return 1;const n=+it.qty;return Number.isFinite(n)?Math.max(0,Math.floor(n)):1;}
/* Carrying capacity & the optional variant thresholds (Str×5 / ×10 / ×15). */
function encumbrance(c){
  const heavy=(c.features||[]).some(f=>/powerful build/i.test(f.name||""))?2:1;
  const st=abl(c,"str")*heavy;
  const w=((c.inventory||{}).items||[]).reduce((a,it)=>a+(+it.weight||0)*itemQty(it),0);
  return {w,st,cap:st*15,t1:st*5,t2:st*10,level:w>st*10?2:w>st*5?1:0};}
function armorStealthDis(c){const ar=equippedArmor(c);
  return (ar&&ar.armor&&ar.armor.stealthDis)?ar.name:null;}
/* ---- temporary buffs ---- */
function allBuffs(c){return [...BUFFS,...((c&&c.customBuffs)||[])];}
function buffOn(c,name){return (c.activeBuffs||[]).includes(name);}
/* Rage is both a limited-use feature (uses per long rest) and a buff (damage + resistance). Turning the
   buff on spends a use; pressing Use on the feature turns the buff on. Either way it's one rage. */
function rageFeature(c){return (c.features||[]).find(f=>/^rage$/i.test(String(f.name||"").trim())&&maxUses(c,f)>0)||null;}
function toggleBuff(name,opts){const c=cur();opts=opts||{};
  c.activeBuffs=c.activeBuffs||[];
  const b=allBuffs(c).find(x=>x.name===name);
  if(buffOn(c,name)){
    c.activeBuffs=c.activeBuffs.filter(x=>x!==name);
    if(c.buffTargets)delete c.buffTargets[name];
    if(buffConc(c,b)&&c.concentration===name)c.concentration=null;
    if(name==="Rage")c.wildSurge=null; /* the surge ends with the rage */
    toast("◻️ "+esc(name)+" off");}
  else{
    const what=buffAsk(b);
    if(what&&!opts.target){buffTargetPicker(name,what);return;} /* "ask when switched on": pick first, then activate */
    if(buffConc(c,b)&&concentrationBlocked(name))return;
    if(what){c.buffTargets=c.buffTargets||{};c.buffTargets[name]=opts.target;}
    let rageNote="";
    if(name==="Rage"){const rf=rageFeature(c);
      if(rf){const mx=maxUses(c,rf);const left=rf.usesLeft??mx;
        if(!opts.spent){
          if(left<=0&&!confirm("No rages left until a long rest. Turn Rage on anyway?"))return;
          if(left>0)rf.usesLeft=left-1;}
        rageNote=" · "+(rf.usesLeft??mx)+"/"+mx+" rages left";}}
    c.activeBuffs.push(name);
    if(buffConc(c,b))setConcentration(name);
    toast(esc(b&&b.ic||"🔆")+" "+esc(name)+" active"+(opts.target?" on "+esc(scopeLabel(c,opts.target)):"")+(b&&b.note?" — "+esc(b.note):"")+rageNote);
    if(name==="Rage"&&hasWildSurge(c)){c.wildSurge=null;touch();renderTab();surgeChoice("rage");return;}}
  touch();renderTab();}
/* A buff whose bonuses say "ask when switched on" needs a target before it can be active. */
function buffAsk(b){const e=((b&&b.fx)||[]).find(x=>x&&x.on&&x.on.k==="ask");return e?e.on.what:null;}
function buffTargetChoices(c,what){
  if(what==="spell")return ((c.spellcasting||{}).spells||[]).map(s=>({on:{k:"spell",name:s.name},label:s.name,sub:s.level?"level "+s.level:"cantrip"}));
  const cats=what==="weapon"?["Weapon"]:["Armor","Shield"];
  return ((c.inventory||{}).items||[]).filter(it=>cats.includes(it.cat))
    .map(it=>({on:{k:"item",id:it.id},label:it.name,sub:(it.equipped?"equipped":"not equipped")+(it.needsAttune&&!it.attuned?" · not attuned":"")}));}
function buffTargetPicker(name,what){const c=cur();const ch=buffTargetChoices(c,what);
  if(!ch.length){toast("No "+ASK_WHAT[what]+(what==="spell"?" on the Spells tab":" in Items")+" to put "+esc(name)+" on — add one first",4000);return;}
  openModal(`<h2>${esc(name)} — which ${esc(ASK_WHAT[what])}? ${XBTN}</h2>
   ${ch.map((x,k)=>`<button class="li" style="display:block;width:100%;text-align:left" onclick="pickBuffTarget('${jstr(name)}','${what}',${k})">
     <div style="font-weight:600">${esc(x.label)}</div><div class="li-sub">${esc(x.sub)}</div></button>`).join("")}`);}
function pickBuffTarget(name,what,k){const c=cur();const x=buffTargetChoices(c,what)[k];if(!x)return;
  closeModal();toggleBuff(name,{target:x.on});}
/* ---- Wild Surge (Path of Wild Magic barbarian) ----
   The surge lives in c.wildSurge = {n:1..8} but only counts while the Rage buff is on, so anything
   that ends the rage (toggling it off, a long rest, an undo) also ends the surge without extra bookkeeping. */
const WILD_SURGE=[
 {n:1,ic:"🌑",name:"Shadowy tendrils",save:"Con",rolls:[["1d12 necrotic","1d12"]],temp:"1d12",
  txt:"Each creature of your choice you can see within 30 ft makes a Constitution save or takes 1d12 necrotic damage. You gain 1d12 temporary HP."},
 {n:2,ic:"🌀",name:"Teleport",bonus:true,
  txt:"You teleport up to 30 ft to an unoccupied space you can see. Until the rage ends, you can do it again as a bonus action on each of your turns."},
 {n:3,ic:"👻",name:"Exploding spirit",save:"Dex",bonus:true,rolls:[["1d6 force","1d6"]],
  txt:"An intangible spirit that looks like a flumph or a pixie (your choice) appears within 5 ft of a creature you can see within 30 ft. At the end of the current turn it explodes: each creature within 5 ft of it makes a Dexterity save or takes 1d6 force damage. Until the rage ends, you can summon another as a bonus action on each of your turns."},
 {n:4,ic:"🗡️",name:"Infused weapon",
  txt:"One weapon you're holding is infused: until the rage ends its damage type becomes force and it gains the light and thrown properties (range 20/60 ft). If it leaves your hand, it reappears there at the end of the current turn."},
 {n:5,ic:"⚡",name:"Retribution",rolls:[["1d6 force (to the attacker)","1d6"]],
  txt:"Until the rage ends, any creature that hits you with an attack roll takes 1d6 force damage."},
 {n:6,ic:"💠",name:"Protective lights",
  txt:"Until the rage ends you have +1 AC (added to your sheet automatically), and allies within 10 ft of you get the same bonus."},
 {n:7,ic:"🌿",name:"Flowers and vines",
  txt:"Until the rage ends, the ground within 15 ft of you is difficult terrain for your enemies."},
 {n:8,ic:"🔆",name:"Bolt of light",save:"Con",bonus:true,rolls:[["1d6 radiant","1d6"]],
  txt:"Another creature you can see within 30 ft makes a Constitution save or takes 1d6 radiant damage and is blinded until the start of your next turn. Until the rage ends, you can do it again as a bonus action on each of your turns."}];
function barbLevel(c){const k=(c.classes||[]).find(x=>x.name==="Barbarian");return k?(+k.level||0):0;}
function hasWildSurge(c){return !!c&&(c.features||[]).some(f=>f.cls==="Barbarian"&&/^wild surge$/i.test(String(f.name||"").trim()));}
function hasFeat(c,cls,name){return (c.features||[]).some(f=>f.cls===cls&&String(f.name||"").trim().toLowerCase()===name.toLowerCase());}
function surgeDC(c){return 8+profBonus(c)+mod(abl(c,"con"));}
function surgeNow(c){ /* the effect currently in play, or null */
  if(!c||!buffOn(c,"Rage")||!c.wildSurge)return null;
  return WILD_SURGE[(+c.wildSurge.n||0)-1]||null;}
/* Every surge (entering rage, Unstable Backlash, the chip) asks first: roll in the app, or pick the
   result you rolled at the table. A picked result is logged as "rolled at table". With Controlled Surge
   you simply pick the effect you ended up with — the app doesn't ask for both dice. */
function surgeChoice(why){const c=cur();if(!c)return;
  if(!buffOn(c,"Rage")){toast("Wild Surge only lasts while you rage — turn on 😡 Rage first");return;}
  const title=why==="backlash"?"Unstable Backlash":"Wild Surge";
  const controlled=hasFeat(c,"Barbarian","Controlled Surge");
  openModal(`<h2>🌀 ${title} ${XBTN}</h2>
   ${why==="backlash"?`<p class="dim">The new effect replaces your current one.</p>`:""}
   <button class="btn" style="width:100%" onclick="closeModal();rollWildSurge('${why||""}')">🎲 Roll for me${controlled?" (twice — Controlled Surge)":""}</button>
   <h3 style="margin:14px 0 4px">…or pick what you rolled</h3>
   <p class="dim" style="margin-top:0">${controlled?"Controlled Surge: pick the effect you chose from your two dice (any effect on doubles).":"Tap the d8 result you rolled at the table."}</p>
   ${WILD_SURGE.map(s=>`<button class="li" style="display:block;width:100%;text-align:left" onclick="pickSurge(${s.n},'${why||""}')">
     <div style="font-weight:600">${s.n}. ${s.ic} ${esc(s.name)}</div></button>`).join("")}`);}
function pickSurge(n,why){n=Math.floor(+n);
  if(!(n>=1&&n<=8)){toast("Pick a result from 1 to 8");return;}
  logRoll((why==="backlash"?"Unstable Backlash":"Wild Surge")+" (rolled at table)",n,"d8 ["+n+"] — picked");
  setSurge(n,why);}
function rollWildSurge(why){const c=cur();if(!c)return;
  const controlled=hasFeat(c,"Barbarian","Controlled Surge");
  const a=rollDie(8);
  if(!controlled){logRoll("Wild Surge",a,"d8 ["+a+"]");setSurge(a,why);return;}
  const b=rollDie(8);
  logRoll("Wild Surge (Controlled)",a,"d8 ["+a+", "+b+"]");
  const opts=a===b?WILD_SURGE:[WILD_SURGE[a-1],WILD_SURGE[b-1]];
  openModal(`<h2>🌀 ${why==="backlash"?"Unstable Backlash":"Wild Surge"} ${XBTN}</h2>
   <p class="dim">Controlled Surge rolled ${a} and ${b}. ${a===b?"Doubles: choose <b>any</b> effect.":"Choose which one to unleash."}</p>
   ${opts.map(s=>`<button class="li" style="display:block;width:100%;text-align:left" onclick="setSurge(${s.n},'${why||""}')">
     <div style="font-weight:600">${s.n}. ${s.ic} ${esc(s.name)}</div><div class="li-sub" style="font-size:13px">${esc(s.txt)}</div></button>`).join("")}`);}
function setSurge(n,why){const c=cur();if(!c)return;
  if(!buffOn(c,"Rage")){toast("Wild Surge only lasts while you rage — turn on 😡 Rage first");return;}
  c.wildSurge={n:+n};touch();renderTab();surgeInfo(why);}
function surgeInfo(why){const c=cur();if(!c)return;
  const s=surgeNow(c);
  if(!s){ if(buffOn(c,"Rage")&&hasWildSurge(c)){surgeChoice();return;}
    toast("No Wild Surge in play — it starts when you enter your rage");return;}
  const dc=surgeDC(c);
  const backlash=hasFeat(c,"Barbarian","Unstable Backlash");
  openModal(`<h2>${s.ic} Wild Surge: ${esc(s.name)} ${XBTN}</h2>
   <p class="dim">${why==="backlash"?"Unstable Backlash — this replaces your previous effect. ":""}d8 result ${s.n} · lasts until your rage ends</p>
   <p>${esc(s.txt)}</p>
   ${s.save?`<p><b>${s.save} save DC ${dc}</b> <span class="dim">(8 + prof ${profBonus(c)} + Con ${fmt(mod(abl(c,"con")))})</span></p>`:""}
   ${s.bonus?`<p class="dim">⚡ Repeatable as a bonus action on each of your turns while the rage lasts.</p>`:""}
   <div class="row" style="flex-wrap:wrap;gap:6px">
    ${(s.rolls||[]).map(r=>`<button class="btn ghost small" style="flex:none" onclick="damageRoll('Wild Surge: ${jstr(r[0])}','${r[1]}')">🎲 ${esc(r[0])}</button>`).join("")}
    ${s.temp?`<button class="btn ghost small" style="flex:none" onclick="surgeTempHp()">🎲 Gain ${s.temp} temp HP</button>`:""}
   </div>
   ${backlash?`<hr><button class="btn ghost" style="width:100%" onclick="surgeChoice('backlash')">🌀 Unstable Backlash — new effect (reaction)</button>
     <p class="dim" style="margin-top:6px">Use it right after you take damage or fail a saving throw while raging.</p>`:""}`);}
function surgeTempHp(){const c=cur();if(!c)return;
  const r=rollExpr("1d12");logRoll("Wild Surge temp HP",r.total,r.detail);
  /* temporary HP don't stack: keep whichever is higher */
  const was=+c.hp.temp||0;c.hp.temp=Math.max(was,r.total);touch();renderTab();closeModal();
  toast(`<div><b>Wild Surge temp HP</b></div>${bigHtml(r.total)}<div class="dim">${esc(r.detail)}${r.total>was?"":" — you keep your "+was+" temp HP (they don't stack)"}</div>`,5000);}
/* What each condition does to YOUR OWN d20 rolls.
   `dis`/`adv` are listed only where the rule has no "if" clause — those pre-select the pill.
   `sug` is a conditional rule (Frightened needs the source in sight): warn, never decide. */
const COND_ROLL={
 Blinded:{dis:["attack"],note:"you can't see — checks that need sight fail automatically"},
 Charmed:{note:"you can't attack the charmer or target them with harmful effects"},
 Deafened:{note:"checks that need hearing fail automatically"},
 Frightened:{sug:["attack","check"],note:"disadvantage while the source of your fear is in sight"},
 Grappled:{note:"your speed is 0"},
 Incapacitated:{note:"you can't take actions or reactions"},
 Invisible:{adv:["attack"]},
 Paralyzed:{dis:["attack"],saveFail:["str","dex"],note:"you can't act"},
 Petrified:{saveFail:["str","dex"],note:"you can't act"},
 Poisoned:{dis:["attack","check"]},
 Prone:{dis:["attack"],note:"melee attacks against you have advantage, ranged have disadvantage"},
 Restrained:{dis:["attack"],saveDis:["dex"],note:"your speed is 0"},
 Stunned:{dis:["attack"],saveFail:["str","dex"],note:"you can't act"},
 Unconscious:{dis:["attack"],saveFail:["str","dex"],note:"you can't act"}};
/* Everything the app knows that should colour this roll but is not a number. */
function rollAdvice(c,kind,meta){
  const dis=[],adv=[],notes=[];meta=meta||{};
  (c.conditions||[]).forEach(cd=>{const r=COND_ROLL[cd];if(!r)return;
    let said=false;
    if((r.dis||[]).includes(kind)){dis.push(cd);said=true;}
    if((r.adv||[]).includes(kind)){adv.push(cd);said=true;}
    if(kind==="save"&&meta.ab&&(r.saveDis||[]).includes(meta.ab)){dis.push(cd);said=true;}
    if(kind==="save"&&meta.ab&&(r.saveFail||[]).includes(meta.ab)){
      notes.push("<b>"+cd+"</b> — this save fails automatically");said=true;}
    if((r.sug||[]).includes(kind)){notes.push("<b>"+cd+"</b> — "+(r.note||"disadvantage"));said=true;}
    if(!said&&r.note)notes.push("<b>"+cd+"</b> — "+r.note);});
  /* 2014 exhaustion is a ladder of conditions, not a modifier — warn, never apply */
  const ex=Math.max(0,+c.exhaustion||0);
  if(ex&&c.edition!=="2024"){
    const l=[];
    if(kind==="check")l.push("disadvantage on ability checks");
    if(ex>=3&&kind==="attack")l.push("disadvantage on attack rolls");
    if(ex>=3&&kind==="save")l.push("disadvantage on saving throws");
    if(ex>=4)l.push("hit point maximum halved");
    if(ex>=5)l.push("speed reduced to 0");
    if(l.length)notes.push("<b>Exhaustion "+ex+"</b> (2014) — "+l.join("; "));}
  if(meta.skill==="stealth"){const ar=armorStealthDis(c);
    if(ar)notes.push("<b>"+esc(ar)+"</b> — disadvantage on Stealth checks");}
  return {dis:[...new Set(dis)],adv:[...new Set(adv)],notes};}
function rollKind(label){const l=String(label||"").toLowerCase();
  if(/attack/.test(l))return "attack";
  if(/\bsave\b|saving/.test(l))return "save";
  return "check";}
function buffD20Extras(c,kind){const out=[];
  (c.activeBuffs||[]).forEach(bn=>{const b=allBuffs(c).find(x=>x.name===bn);
    if(b&&b.d20&&b.d20.on.includes(kind)&&b.d20.dice)out.push({name:b.name,dice:b.d20.dice,ic:b.ic||"🔆"});});
  return out;}
/* ---- concentration ---- */
function concentrationBlocked(name){ /* ask BEFORE spending the slot/use — cancelling must cost nothing */
  const c=cur();if(!c||!c.concentration||c.concentration===name)return false;
  return !confirm("Already concentrating on "+c.concentration+". Replace with "+name+"?");}
function setConcentration(name){const c=cur();
  if(c.concentration&&c.concentration!==name&&buffOn(c,c.concentration))
    c.activeBuffs=c.activeBuffs.filter(x=>x!==c.concentration);
  if(c.concentration&&c.concentration!==name){let n=0; /* the old concentration's creatures leave with it */
    (c.companions||[]).forEach(p=>{if(p.conc&&compActive(p)&&p.name!==name){p.active=false;n++;}});
    if(n)toast("🧠 "+n+" concentration summon"+(n>1?"s":"")+" dismissed");}
  c.concentration=name;touch();return true;}
function endConcentration(reason){ /* silent version — RAW end, not a player choice */
  const c=cur();if(!c||!c.concentration)return;
  const was=c.concentration;
  if(buffOn(c,was))c.activeBuffs=c.activeBuffs.filter(x=>x!==was);
  c.concentration=null;
  const n=dismissConcSummons(c);
  touch();
  toast("🧠 Concentration on "+esc(was)+" ended"+(reason?" — "+esc(reason):"")+(n?" · "+n+" summon"+(n>1?"s":"")+" dismissed":""));}
function dropConcentration(){const c=cur();
  if(c.concentration&&buffOn(c,c.concentration))c.activeBuffs=c.activeBuffs.filter(x=>x!==c.concentration);
  c.concentration=null;
  const n=dismissConcSummons(c);
  touch();renderTab();toast("🧠 Concentration dropped"+(n?" — "+n+" summon"+(n>1?"s":"")+" dismissed":""));}
/* DC 10 or half the damage, whichever is higher; 2024 caps it at 30. */
function concDC(c,dmg){const dc=Math.max(10,Math.floor((+dmg||0)/2));return c&&c.edition==="2024"?Math.min(30,dc):dc;}
function concCheckModal(dmg){const c=cur();
  const dc=concDC(c,dmg);
  openModal(`<h2>🧠 Concentration check ${XBTN}</h2>
   <p>You took <b>${dmg}</b> damage while concentrating on <b>${esc(c.concentration)}</b>.</p>
   <p>Make a <b>Constitution saving throw, DC ${dc}</b> (your CON save: ${fmt(saveMod(c,"con"))}).</p>
   <div class="row">
    <button class="btn" onclick="closeModal();d20Roll('Concentration save (DC ${dc})',${saveMod(c,"con")})">🎲 Roll</button>
    <button class="btn danger" onclick="closeModal();dropConcentration()">Drop it</button>
    <button class="btn ghost" onclick="closeModal()">Kept it</button></div>`);}
/* ctx = {ab, dt} for one attack: effects tied to an ability (Rage: Strength) count only when the attack uses it,
   and effects tied to damage types (Radiant Soul: radiant/fire) only when the attack deals one of them. */
/* A damage bonus can be dice ("1d6", "-1d4", "2d6") instead of a number: Hex, Divine Favor, Enlarge…
   Dice bonuses are rolled with the damage (one set per hit) and never added to flat totals. e.dType = the damage
   type those dice deal (empty: same as the attack). */
const DICE_VAL=/^\s*[+-]?\s*\d*d\d+(\s*[+-]\s*\d*d\d+)*\s*$/i;
const isDiceVal=v=>typeof v==="string"&&DICE_VAL.test(v);
/* every active effect that reaches this target in this context — the single filter behind numbers AND dice */
function effectsFor(c,target,ctx){
  const [dom]=target.split(".");
  return activeEffects(c).filter(e=>{
    if(e.on&&!scopeMatch(c,e.on,ctx))return false;
    if(e.ab&&!(ctx&&ctx.ab===e.ab))return false;
    if(e.dt&&!(ctx&&ctx.dt&&e.dt.some(x=>ctx.dt.includes(x))))return false;
    if(e.t===target)return true;
    const [d,k]=e.t.split(".");
    if(d==="dmg"&&k==="any"&&target==="dmg.ability")return !!(ctx&&ctx.roll); /* abilities: only when they hit with an attack roll */
    if(d==="dmg"&&k==="any")return dom==="dmg"&&target!=="dmg.any"; /* any attack damage: weapons and spells */
    if(target==="dmg.spell"||target==="dmg.ability")return false; /* "All weapon damage" (dmg.all) is for weapons only */
    return d===dom&&k==="all"&&target!==dom+".all";});}
const fxSrc=(c,e)=>e.src+(e.on&&!e.on.self?" → "+scopeLabel(c,e.on):"");
function bonusDetail(c,target,ctx){
  const raw=target.startsWith("abl.");
  return effectsFor(c,target,ctx).filter(e=>!isDiceVal(e.v))
   .map(e=>({src:fxSrc(c,e),v:evalFormula(c,e.v,raw,e.cls),buff:e.buff,ic:e.ic,dt:e.dt,on:e.on,origin:e.origin})).filter(b=>b.v);}
/* dice bonuses for a damage target: {label, dice ("+1d6" / "-1d4"), t (type or ""), ic (buffs only)} */
function diceDetail(c,target,ctx){
  return effectsFor(c,target,ctx).filter(e=>isDiceVal(e.v)).map(e=>{const d=String(e.v).replace(/\s+/g,"");
    return {label:fxSrc(c,e),dice:/^[+-]/.test(d)?d:"+"+d,t:e.dType||"",ic:e.buff?e.ic:undefined,buff:e.buff};});}
function bonusFor(c,target,ctx){return bonusDetail(c,target,ctx).reduce((s,b)=>s+b.v,0);}
/* Ability score. Increases from features, feats and races stop at 20 (RAW), unless an effect raises the
   maximum (Primal Champion) or the character uses 🎲 house rules (30). A base already typed above the cap stays.
   Items and buffs add on top; "becomes" effects (Amulet of Health: 19) set a floor. Never above 30. */
function ablBreakdown(c,a){
  const base=+c.abilities[a]||10,rows=[["Base score",base]];
  const det=bonusDetail(c,"abl."+a);
  const featAdd=det.filter(b=>b.origin!=="item"&&b.origin!=="buff"),otherAdd=det.filter(b=>b.origin==="item"||b.origin==="buff");
  const cap=(c.houseRules?30:20)+bonusFor(c,"ablmax."+a);
  let v=base;featAdd.forEach(b=>{rows.push([esc(b.src),b.v]);v+=b.v;});
  const capped=base>cap?base:Math.min(v,cap);
  if(capped<v)rows.push(["Maximum "+cap+(c.houseRules?"":" (rules)"),capped-v]);
  v=capped;otherAdd.forEach(b=>{rows.push([esc(b.src),b.v]);v+=b.v;});
  if(v>30){rows.push(["Maximum 30",30-v]);v=30;}
  const sets=bonusDetail(c,"ablset."+a).filter(b=>b.v>v);
  if(sets.length){const top=sets.reduce((m,b)=>b.v>m.v?b:m);rows.push([esc(top.src)+" (becomes "+top.v+")",top.v-v]);v=top.v;}
  return {rows,total:Math.max(1,v)};}
function abl(c,a){return ablBreakdown(c,a).total;}
/* the most an ASI or feat can raise a base score to */
function ablCap(c,a){return (c.houseRules?30:20)+bonusFor(c,"ablmax."+a);}
function amod(c,a){return mod(abl(c,a));}
function maxHP(c){return Math.max(1,hpBase(c)+bonusFor(c,"hpmax"));}
/* Initiative is a Dexterity check (both editions): Dex-check bonuses and Jack of All Trades count. */
function initMod(c){return ablCheckMod(c,"dex")+(c.jack?Math.floor(profBonus(c)/2):0)+(+c.initMisc||0)+bonusFor(c,"init");}
function speedMul(c){return effectsFor(c,"speedmul").reduce((m,e)=>{const v=+e.v;return v>0&&v<=4?m*v:m;},1);}
function speedVal(c){return Math.max(0,Math.floor(((+c.speed||0)+bonusFor(c,"speed"))*speedMul(c)));}
function spellDC(c){return 8+profBonus(c)+amod(c,c.spellcasting.ability)+bonusFor(c,"spell.dc");}
function spellAtkMod(c){return profBonus(c)+amod(c,c.spellcasting.ability)+bonusFor(c,"spell.atk");}
/* ---- AC ---- */
function equippedArmor(c){return (c.inventory.items||[]).find(it=>it.equipped&&it.cat==="Armor");}
function equippedShield(c){return (c.inventory.items||[]).find(it=>it.equipped&&it.cat==="Shield");}
/* Barbarian (CON) allows a shield; Monk (WIS) needs no armor and no shield. With both, the better valid one. */
function unarmoredBonus(c){
  const fs=(c.features||[]).filter(x=>/unarmored defense/i.test(x.name||""));if(!fs.length)return null;
  const opts=[];
  fs.forEach(f=>{const d=f.desc||"",cls=f.cls||"";
    if(cls==="Barbarian"||/constitution/i.test(d)||(!cls&&c.classes.some(k=>k.name==="Barbarian")))opts.push(["Unarmored Defense (CON)",amod(c,"con")]);
    else if(cls==="Monk"||/wisdom/i.test(d)||(!cls&&c.classes.some(k=>k.name==="Monk"))){if(!equippedShield(c))opts.push(["Unarmored Defense (WIS)",amod(c,"wis")]);}});
  return opts.length?opts.reduce((m,o)=>o[1]>m[1]?o:m):null;}
function acBreakdown(c){
  const rows=[];
  if(c.acMode==="auto"){
    const ar=equippedArmor(c);
    if(ar&&ar.armor){const a=ar.armor;
      rows.push([ar.name+(ar.magic?" +"+ar.magic:""),(+a.base||10)+(+ar.magic||0)]);
      let dex=amod(c,"dex");
      if(a.dexCap===0)dex=0;else if(a.dexCap)dex=Math.min(dex,+a.dexCap);
      if(a.dexCap!==0)rows.push(["Dex"+(a.dexCap?" (max +"+a.dexCap+")":""),dex]);}
    else{rows.push(["Base",10],["Dex",amod(c,"dex")]);
      const ub=unarmoredBonus(c);if(ub&&ub[1])rows.push(ub);}
    const sh=equippedShield(c);
    if(sh)rows.push([sh.name+(sh.magic?" +"+sh.magic:""),2+(+sh.magic||0)]);}
  else rows.push(["Base AC (manual)",+c.ac||10]);
  bonusDetail(c,"ac").forEach(b=>rows.push([b.src,b.v]));
  return {rows,total:rows.reduce((s,r)=>s+r[1],0)};}
function acVal(c){return acBreakdown(c).total;}
/* ---- item enrichment: guess category, structure & bonuses from name/description ---- */
const ITEM_CATS=["Gear","Weapon","Ammo","Armor","Shield","Wondrous","Potion","Other"];
function enrichItem(it,force){
  if(!it.effects)it.effects=[];
  const nm=String(it.name||""),d=String(it.desc||"");
  if(!it.cat||force){
    if(/\b(arrows?|bolts?|sling bullets?|blowgun needles?|ammunition)\b/i.test(nm))it.cat="Ammo";
    else if(/^shield\b/i.test(nm)&&!/of missile/i.test(nm))it.cat="Shield";
    else if(/\bAC[: ]\s*\d|^AC\b/i.test(d)||/\b(plate|chain mail|chain shirt|scale mail|half plate|breastplate|studded leather|leather armor|hide armor|ring mail|splint|padded)\b/i.test(nm))it.cat="Armor";
    else if(/\d+d\d+[^.]*damage/i.test(d)||/\b(sword|axe|mace|bow|dagger|spear|hammer|flail|glaive|halberd|javelin|lance|maul|morningstar|pike|rapier|scimitar|sickle|trident|whip|blowgun|crossbow|sling|club|quarterstaff|greatclub|handaxe)\b/i.test(nm))it.cat="Weapon";
    else if(/potion|elixir/i.test(nm))it.cat="Potion";
    else it.cat=it.cat||"Gear";}
  if(it.magic===undefined){const m=/\+\s*([123])\b/.exec(nm);it.magic=m?+m[1]:0;}
  if(it.needsAttune===undefined)it.needsAttune=/requires attunement/i.test(d)||!!it.attunement;
  if(it.cat==="Armor"&&!it.armor){
    const m=/(\d+)\s*(\+\s*Dex modifier)?\s*(?:\(max\s*\+?(\d+)\))?/i.exec((/AC[: ]*([^.]*)/i.exec(d)||[])[1]||"");
    if(m)it.armor={base:+m[1],dexCap:m[2]?(m[3]?+m[3]:null):0};
    else it.armor={base:10,dexCap:null};
    if(/stealth disadvantage/i.test(d))it.armor.stealthDis=true;}
  if(it.cat==="Weapon"&&!it.weapon){
    const m=/(\d+d\d+)\s+(\w+)\s+damage/i.exec(d);
    it.weapon={dmg:m?m[1]:"1d6",type:m?m[2]:"",
      kind:/\b(ammunition|range \(?\d|bow|crossbow|sling|blowgun|dart)\b/i.test(d+" "+nm)&&!/thrown/i.test(d)?"ranged":"melee",
      finesse:/finesse/i.test(d)};
    const extra=/(?:plus|and) an extra (\d+d\d+)\s+(\w+)\s+damage|\+\s*(\d+d\d+)\s+(\w+)\s+damage/i.exec(d);
    if(extra)it.weapon.parts=[{d:it.weapon.dmg,t:it.weapon.type},{d:extra[1]||extra[3],t:extra[2]||extra[4]}];}
  if(it.weapon&&!(it.weapon.parts&&it.weapon.parts.length))
    it.weapon.parts=[{d:it.weapon.dmg||"1d6",t:it.weapon.type||""}];
  if(!it.effects.length){ /* known magic item bonuses */
    if(/^(ring|cloak) of protection/i.test(nm))it.effects=[{t:"ac",v:1},{t:"save.all",v:1}];
    const rm=/(?:of|to) (\w+) resistance|resistance to (\w+)/i.exec(nm);
    if(rm){const ty=(rm[1]||rm[2]||"").toLowerCase();if(DMG_TYPES.includes(ty))it.effects=[{t:"resist."+ty,v:1}];}
    if(/rod of the pact keeper|wand of the war mage/i.test(nm)&&it.magic)it.effects=[{t:"spell.atk",v:it.magic},...(/pact keeper/i.test(nm)?[{t:"spell.dc",v:it.magic}]:[])];
    const setTo=[[/amulet of health/i,"con",19],[/gauntlets of ogre power/i,"str",19],[/headband of intellect/i,"int",19],
      [/belt of hill giant strength/i,"str",21],[/belt of (stone|frost) giant strength/i,"str",23],[/belt of fire giant strength/i,"str",25],
      [/belt of cloud giant strength/i,"str",27],[/belt of storm giant strength/i,"str",29]].find(([re])=>re.test(nm));
    if(setTo)it.effects=[{t:"ablset."+setTo[1],v:setTo[2]}];
    if(/bracers of defense/i.test(nm))it.effects=[{t:"ac",v:2,when:"unarmored"}];}
  return it;}
/* ---- feature kind / slot-cast detection ---- */
function featKind(f){
  if(f.kind)return f.kind;
  if(f.slotCast||f.uses)return "action";
  const d=(f.desc||"").toLowerCase();
  if(/as a bonus action|use a bonus action|bonus action,/.test(d))return "bonus";
  if(/your reaction|as a reaction/.test(d))return "reaction";
  if(/as an action|use your action|take the .* action|you can use your action/.test(d))return "action";
  return "passive";}
function isActiveFeat(f){return featKind(f)!=="passive";}
function detectSlotCast(desc){return /expend (one|a|an unexpended|any|1)?\s*(unexpended\s*)?(warlock\s*)?spell slot/i.test(desc||"");}
function autoEffects(name,desc){
  for(const k of KNOWN_EFFECTS){if(k.re.test(String(name||"")))return JSON.parse(JSON.stringify(k.e));}
  const m=/bonus to (all )?saving throws equal to your (\w+) modifier/i.exec(desc||"");
  if(m){const ab=m[2].slice(0,3).toLowerCase();if(ABILITIES.includes(ab))return [{t:"save.all",v:"max(1,"+ab+")"}];}
  return [];}
/* ---- breakdown popups ---- */
function fxRows(rows){return rows.map(r=>`<div class="skrow"><div class="nm" style="font-size:14px">${r[0]}</div><div class="md" style="cursor:default">${typeof r[1]==="number"?fmt(r[1]):esc(String(r[1]))}</div></div>`).join("");}
function explainTotal(rows){return rows.reduce((s,r)=>s+(typeof r[1]==="number"?r[1]:0),0);}
function explainModal(title,rows,total,extra){
  openModal(`<h2>${title} ${XBTN}</h2>${fxRows(rows)}
   <div class="skrow" style="border-top:2px solid var(--line)"><div class="nm"><b>Total</b></div><div class="md">${total}</div></div>
   ${extra||""}<p class="dim" style="margin-top:10px">Bonuses come from features, feats and equipped items (Effects section of each). Formulas like <b>prof</b> or <b>cha</b> are calculated automatically.</p>`);}
function explainCheck(a){const c=cur();const sb=ablBreakdown(c,a);
  const rows=[[ABL_NAMES[a]+" modifier"+(sb.rows.length>1?' <span class="dim">(score '+sb.total+": "+sb.rows.map(r=>r[0]+" "+(r===sb.rows[0]?r[1]:fmt(r[1]))).join(" · ")+")</span>":""),amod(c,a)]];
  bonusDetail(c,"check."+a).forEach(b=>rows.push([esc(b.src),b.v]));
  explainModal(ABL_NAMES[a]+" check",rows,fmt(ablCheckMod(c,a)),
   `<button class="btn ghost" style="width:100%;margin-top:8px" onclick="closeModal();d20Roll('${ABL_NAMES[a]} check',${ablCheckMod(c,a)},'',{kind:'check',ab:'${a}'})">🎲 Roll</button>`);}
function checksInfo(){const c=cur();
  openModal(`<h2>Ability checks ${XBTN}</h2>
   <p class="dim">The number on each ability box is your <b>ability check</b> modifier. Damage, spell DCs and attack rolls still use the plain ability modifier — they differ when something (like 2024 exhaustion) penalises checks only.</p>
   ${ABILITIES.map(a=>`<div class="skrow">
     <div class="nm" onclick="closeModal();explainCheck('${a}')" style="cursor:pointer">${ABL_NAMES[a]}${bonusDetail(c,"check."+a).length?' <span style="color:var(--gold)">✦</span>':""}
       ${ablCheckMod(c,a)!==amod(c,a)?`<div class="li-sub" style="display:block">plain modifier ${fmt(amod(c,a))}</div>`:""}</div>
     <div class="md" onclick="closeModal();d20Roll('${ABL_NAMES[a]} check',${ablCheckMod(c,a)},'',{kind:'check',ab:'${a}'})">${fmt(ablCheckMod(c,a))}</div></div>`).join("")}`);}
function explainSave(a){const c=cur();
  const rows=[[ABL_NAMES[a]+" modifier",amod(c,a)]];
  if(c.saveProf[a])rows.push(["Proficiency",profBonus(c)]);
  bonusDetail(c,"save."+a).forEach(b=>rows.push([esc(b.src),b.v]));
  explainModal(ABL_NAMES[a]+" save",rows,fmt(saveMod(c,a)),
   `<button class="btn ghost" style="width:100%;margin-top:8px" onclick="closeModal();d20Roll('${ABL_NAMES[a]} save',${saveMod(c,a)},'',{kind:'save',ab:'${a}'})">🎲 Roll</button>`);}
function explainSkill(k){const c=cur();const [,nm,ab]=SKILLS.find(s=>s[0]===k);const p=c.skills[k]||0;
  const rows=[[ABL_NAMES[ab]+" modifier",amod(c,ab)]];
  if(p>=1)rows.push(["Proficiency",profBonus(c)]);
  if(p===2)rows.push(["Expertise",profBonus(c)]);
  if(p===0&&c.jack)rows.push(["Jack of All Trades",Math.floor(profBonus(c)/2)]);
  bonusDetail(c,"skill."+k).forEach(b=>rows.push([esc(b.src),b.v]));
  bonusDetail(c,"check."+ab).forEach(b=>rows.push([esc(b.src),b.v]));
  const sd=k==="stealth"?armorStealthDis(c):null;
  explainModal(nm,rows,fmt(skillMod(c,k)),
   `${sd?`<p class="warn" style="margin-top:8px">🔻 ${esc(sd)} imposes disadvantage on Stealth checks.</p>`:""}
    <button class="btn ghost" style="width:100%;margin-top:8px" onclick="closeModal();d20Roll('${jstr(nm)}',${skillMod(c,k)},'',{kind:'check',ab:'${ab}',skill:'${k}'})">🎲 Roll</button>`);}
function explainAC(){const c=cur();const b=acBreakdown(c);
  explainModal("Armor Class",b.rows,b.total,`
   <div class="row" style="margin-top:10px">
    <button class="pill ${c.acMode==="auto"?"on":""}" onclick="cur().acMode='auto';touch();closeModal();renderTab();explainAC()">✨ Auto (equipment)</button>
    <button class="pill ${c.acMode!=="auto"?"on":""}" onclick="cur().acMode='manual';touch();closeModal();renderTab();explainAC()">✍️ Manual</button>
   </div>
   ${c.acMode!=="auto"?`<div class="spacer"></div><label>Base AC</label><input type="number" value="${+c.ac||10}" onchange="cur().ac=+this.value||10;touch();renderTab()">`:
   `<p class="dim" style="margin-top:8px">Auto uses your equipped armor & shield (Items tab). Unarmored Defense is applied if you have the feature.</p>`}`);}
function explainInit(){const c=cur();
  const rows=[["Dex modifier",amod(c,"dex")]];
  bonusDetail(c,"check.dex").forEach(b=>rows.push([esc(b.src)+' <span class="dim">(Dex check)</span>',b.v]));
  if(c.jack)rows.push(["Jack of All Trades",Math.floor(profBonus(c)/2)]);
  if(+c.initMisc)rows.push(["Misc bonus",+c.initMisc]);
  bonusDetail(c,"init").forEach(b=>rows.push([esc(b.src),b.v]));
  explainModal("Initiative",rows,fmt(initMod(c)),`
   <div class="row" style="margin-top:8px"><div><label>Misc bonus</label><input type="number" value="${+c.initMisc||0}" onchange="cur().initMisc=+this.value||0;touch();renderTab()"></div>
   <button class="btn" style="flex:none;align-self:flex-end" onclick="closeModal();d20Roll('Initiative',${initMod(c)})">🎲 Roll</button></div>`);}
function explainSpeed(){const c=cur();
  const rows=[["Base speed",+c.speed||30]];
  bonusDetail(c,"speed").forEach(b=>rows.push([esc(b.src),b.v]));
  effectsFor(c,"speedmul").forEach(e=>{const m=+e.v;if(m>0&&m<=4&&m!==1)rows.push([esc(e.src)+" (×"+m+")",speedVal(c)-Math.floor(speedVal(c)/m)]);});
  explainModal("Speed",rows,speedVal(c)+" ft",`
   <div class="spacer"></div><label>Base speed (ft)</label><input type="number" value="${+c.speed||30}" onchange="cur().speed=+this.value||30;touch();renderTab()">`);}
function explainSpell(which){const c=cur();const ab=c.spellcasting.ability;
  const rows=which==="dc"?[["Base",8],["Proficiency",profBonus(c)],[ABL_NAMES[ab]+" modifier",amod(c,ab)]]
    :[["Proficiency",profBonus(c)],[ABL_NAMES[ab]+" modifier",amod(c,ab)]];
  bonusDetail(c,"spell."+(which==="dc"?"dc":"atk")).forEach(b=>rows.push([esc(b.src),b.v]));
  explainModal(which==="dc"?"Spell save DC":"Spell attack",rows,which==="dc"?spellDC(c):fmt(spellAtkMod(c)),
   which==="dc"?"":`<button class="btn ghost" style="width:100%;margin-top:8px" onclick="closeModal();d20Roll('Spell attack',${spellAtkMod(c)})">🎲 Roll</button>`);}
/* Tap an attack: two sections, To hit and Damage, with every bonus on its own named line. Only what is
   active right now is listed (Rage shows only while raging and only for Strength attacks), so the totals
   here always match the numbers on Main and what the dice buttons roll. */
function attackBreakdown(c,a,lvl){const ctx=atkCtx(a,c);const spell=isSpellAtk(a),abil=isAbilityAtk(a);const plan=spellPlan(c,a,lvl);
  const hit=[];
  if(isSaveAtk(a)){ /* resolved by the target's saving throw: explain the DC instead of a to-hit */
    hit.push(["Base",8]);if(dcProf(c,a))hit.push(["Proficiency",profBonus(c)]);
    if(ctx.ab)hit.push([ABL_NAMES[ctx.ab]+" modifier"+(spell&&a.useCasting?" (casting ability)":""),amod(c,ctx.ab)]);
    if(+a.bonusMisc)hit.push(["Misc",+a.bonusMisc]);
    bonusDetail(c,dcTarget(a),ctx).forEach(b=>hit.push([esc(b.src),b.v]));}
  else if(!isAutoAtk(a)){
    if(ctx.ab)hit.push([ABL_NAMES[ctx.ab]+" modifier"+(spell&&a.useCasting?" (casting ability)":""),amod(c,ctx.ab)]);
    if(attackProf(c,a))hit.push(["Proficiency",profBonus(c)]);
    if(+a.bonusMisc)hit.push(["Misc",+a.bonusMisc]);
    if(+a.magic&&isWeaponAtk(a))hit.push(["Magic weapon",+a.magic]);
    bonusDetail(c,atkTarget(a),ctx).forEach(b=>hit.push([esc(b.src),b.v]));}
  const hitDice=isSaveAtk(a)||isAutoAtk(a)?[]:buffD20Extras(c,"attack");
  hitDice.forEach(b=>hit.push([esc(b.ic+" "+b.name),b.dice.startsWith("-")?b.dice:"+"+b.dice]));
  const dmg=[];
  (a.dmgParts||[]).forEach((p,j)=>{const r=parseDmg(c,p.d); /* base dice: scaling gets its own lines below */
    if(r.dice)dmg.push([j===0?(spell?"Spell dice":abil?"Dice":"Weapon dice"):"Extra dice",r.dice+(p.t?" "+p.t:"")]);
    r.terms.forEach(t=>dmg.push([esc(t.label)+(r.dice?"":p.t?" ("+esc(p.t)+")":""),t.v]));
    if(r.bad.length)dmg.push(["⚠️ Not understood, ignored: "+esc(r.bad.join(", "))+" — edit the attack","—"]);});
  if(abil&&plan.steps>0)dmg.push(["Character level "+totalLevel(c)+" (more dice at "+a.tiers.join(", ")+")","+"+plan.steps+" di"+(plan.steps>1?"ce":"e")+" per row"]);
  if(spell&&plan.tier>1&&a.cantripScale==="dice")dmg.push(["Cantrip upgrade (character level "+totalLevel(c)+")","×"+plan.tier+" dice"]);
  if(spell&&plan.above>0&&(a.dmgParts||[]).some(p=>p.up))
    dmg.push(["Upcast: level "+plan.lvl+" slot (+"+plan.above+")",a.dmgParts.filter(p=>p.up).map(p=>"+"+scaleDice(p.up,plan.above)+(p.t?" "+p.t:"")).join(", ")]);
  if(ctx.ab&&a.addAbility)dmg.push([ABL_NAMES[ctx.ab]+" modifier",amod(c,ctx.ab)]);
  if(+a.magic&&isWeaponAtk(a))dmg.push(["Magic weapon",+a.magic]);
  bonusDetail(c,dmgTarget(a),ctx).forEach(b=>dmg.push([esc(b.src)+dtLabel(b.dt),b.v]));
  attackDiceExtras(c,a).forEach(b=>dmg.push([esc(b.label),b.dice+(b.t?" "+b.t:"")]));
  if(plan.rays>1){const why=[];
    if(plan.tier>1&&a.cantripScale==="rays")why.push("cantrip upgrade");
    if(plan.above>0&&+a.upRays)why.push("upcast +"+plan.above*(+a.upRays));
    dmg.push(["Number of hits (rays, beams, darts…)"+(why.length?" — "+why.join(", "):""),"×"+plan.rays]);}
  return {hit,hitTotal:isSaveAtk(a)?attackHitLabel(c,a):isAutoAtk(a)?"Hits automatically":fmt(attackBonus(c,a))+hitDice.map(b=>b.dice.startsWith("-")?" "+b.dice:" +"+b.dice).join(""),
    hitTitle:isSaveAtk(a)?"🎯 Save DC":"🎯 To hit",
    dmg,dmgTotal:attackDmgLabel(c,a,true,lvl)||"—",plan};}
/* lvl: the slot level to show (spell attacks); cast: it was just cast with that slot (from Cast on the Spells tab) */
function explainAttack(i,lvl,cast){const c=cur();const a=c.attacks[i];if(!a)return;const b=attackBreakdown(c,a,lvl);const plan=b.plan;
  const sect=(title,rows,total)=>`<h3 style="margin:12px 0 4px">${title}</h3>${fxRows(rows)}
   <div class="skrow" style="border-top:2px solid var(--line)"><div class="nm"><b>Total</b></div><div class="md" style="cursor:default">${total}</div></div>`;
  const ws=surgeNow(c);
  const rageNoStr=buffOn(c,"Rage")&&atkCtx(a,c).ab!=="str"&&isWeaponAtk(a);
  const ft=linkedFeature(c,a);const fi=ft?c.features.indexOf(ft):-1;const fu=featUsesTxt(c,ft);
  const hi=ft?featHealIndex(c,ft):isSpellAtk(a)&&a.spellRef?spellHealIndex(c,linkedSpell(c,a)):-1;
  const scales=isSpellAtk(a)&&plan.base>0&&((a.dmgParts||[]).some(p=>p.up)||+a.upRays>0);
  const lvPills=scales?`<div class="filter-pills" style="margin-top:6px">${Array.from({length:10-plan.base},(_,k)=>plan.base+k).map(l=>
    `<button class="pill ${l===plan.lvl?"on":""}" onclick="explainAttack(${i},${l})">Lv ${l}</button>`).join("")}</div>
    <div class="dim">Slot level — changes the damage shown and rolled here, spends nothing.</div>`:"";
  const sp=linkedSpell(c,a);const out=spellOutcome(a);
  openModal(`<h2>${esc(a.name)} ${XBTN}</h2>
   ${isSpellAtk(a)?`<div class="dim">${plan.base===0?"Cantrip":"Level "+plan.base+" spell"}${cast?` · ✨ cast with a level ${plan.lvl} slot`:""}${sp?" · 🔗 "+esc(sp.name)+" (Spells tab)":""}</div>`:""}
   ${isAbilityAtk(a)?`<div class="dim">Ability${ft?" · 🔗 "+esc(ft.name)+" (Features)":a.featId?" · ⚠️ its feature is no longer on the Features tab":""}${cast==="use"?" · ✨ 1 use spent":""}${fu?" · "+fu+" left":""}</div>`:""}
   ${lvPills}
   <div class="brk">${sect(b.hitTitle,b.hit,b.hitTotal)}
   ${sect("💥 Damage",b.dmg,b.dmgTotal)}</div>
   ${out?`<p><b>${isSaveAtk(a)?ABL_NAMES[a.save]+" save":"Effect"}:</b> ${esc(out)}</p>`:""}
   ${ws&&ws.n===4?`<p class="dim">🗡️ Wild Surge — infused weapon: if this is the weapon you infused, its damage type is force until the rage ends.</p>`:""}
   ${rageNoStr?`<p class="dim">😡 Rage adds no damage here: it only applies to attacks made with Strength.</p>`:""}
   ${a.mastery?`<p><b>⚔️ ${esc(a.mastery)} (mastery).</b> ${esc(MASTERIES[a.mastery]||"")}</p>`:""}
   ${isSaveAtk(a)?`<p class="dim">Each target makes a ${ABL_NAMES[a.save]} saving throw against your DC — there is no attack roll.</p>`:""}
   ${isAutoAtk(a)?`<p class="dim">No attack roll and no save: it hits automatically.</p>`:""}
   ${plan.rays>1&&!isAutoAtk(a)&&!isSaveAtk(a)?`<p class="dim">${plan.rays} separate attacks — roll to hit once for each; the damage roll rolls every one.</p>`:""}
   <div class="row" style="margin-top:10px">
    ${isSaveAtk(a)||isAutoAtk(a)?"":`<button class="btn ghost" onclick="closeModal();rollAttackHit(${i})">🎲 Roll to hit</button>`}
    ${(a.dmgParts||[]).length?`<button class="btn ghost" onclick="closeModal();rollAttackDamage(${i},${plan.lvl||0})">🎲 Roll damage</button>`:""}
    ${fu&&cast!=="use"?`<button class="btn" onclick="useFeature(${fi})">✨ Use</button>`:""}</div>
   ${hi>=0?healSection(c,hi,plan.lvl||undefined):""}
   <p class="dim" style="margin-top:10px">Bonuses come from features, feats, equipped items and active effects (Main). Only what applies right now is listed.</p>`);}
function explainHP(){const c=cur();const auto=c.hp.mode==="auto";const rows=[];
  if(auto){const con=amod(c,"con");
    c.classes.forEach(k=>{const rs=(c.hp.rolls||[]).filter(r=>r.cls===k.name);if(!rs.length)return;
      rows.push([esc(k.name)+" "+rs.length+" × "+classDie(k.name)+' <span class="dim">('+rs.map(r=>r.v).join(", ")+")</span>",rs.reduce((s2,r)=>s2+r.v,0)]);});
    const n=(c.hp.rolls||[]).length;
    if(n&&con)rows.push(["CON "+fmt(con)+" × "+n+" level"+(n>1?"s":"")+(con<0?' <span class="dim">(at least 1 HP per level)</span>':""),
      (c.hp.rolls||[]).reduce((s2,r)=>s2+Math.max(1,r.v+con),0)-(c.hp.rolls||[]).reduce((s2,r)=>s2+r.v,0)]);
    if(c.hp.adj)rows.push(["Adjustment",c.hp.adj]);}
  else rows.push(["Base max HP (typed)",+c.hp.max||1]);
  bonusDetail(c,"hpmax").forEach(b=>rows.push([esc(b.src),b.v]));
  const missing=hpGainsNeeded(c);
  explainModal("Hit points",rows,maxHP(c),auto?`
   ${missing.length?`<p class="warn">⚠️ ${missing.length} level${missing.length>1?"s have":" has"} no hit points yet.</p><button class="btn" style="width:100%;margin-bottom:8px" onclick="hpGainModal()">❤️ Add hit points for ${missing.length} level${missing.length>1?"s":""}</button>`:""}
   <p class="dim">Calculated from your levels: the first level takes the full hit die, each later level its roll or the fixed average, plus your Constitution modifier for every level.</p>
   <div class="row"><button class="btn ghost small" onclick="hpRollsEditor()">✏️ Edit rolls</button>
    <button class="btn ghost small" onclick="hpSetMode('manual')">Type max HP myself</button></div>`:`
   <div class="spacer"></div><label>Base max HP</label><input type="number" value="${+c.hp.max||1}" onchange="cur().hp.max=Math.max(1,+this.value||1);cur().hp.current=Math.min(cur().hp.current,maxHP(cur()));touch();renderTab()">
   <div class="spacer"></div><button class="btn ghost small" onclick="hpSetMode('auto')">🧮 Calculate from my levels</button>
   <p class="dim">Automatic HP adds hit points when you level up and follows Constitution changes. Your current maximum is kept: any difference becomes an adjustment you can edit.</p>`);}
/* manual ↔ automatic. Going automatic keeps today's maximum: the gap to the calculated value becomes the adjustment. */
function hpSetMode(m){const c=cur();const before=hpBase(c);
  if(m==="auto"){c.hp.mode="auto";c.hp.rolls=[];delete c.hp.adj;
    hpGainsNeeded(c).forEach(g=>addHpRoll(c,g,hdAvg(g.d)));
    const gap=before-hpBase(c);if(gap)c.hp.adj=gap;
    toast("🧮 Max HP is now calculated from your levels"+(gap?" (adjustment "+fmt(gap)+" keeps it at "+before+")":""),5000);}
  else{c.hp.max=before;c.hp.mode="manual";delete c.hp.rolls;delete c.hp.adj;toast("Max HP is typed by you now");}
  touch();renderTab();explainHP();}
function hpRollsEditor(){const c=cur();
  openModal(`<h2>Hit point rolls ${XBTN}</h2><p class="dim">One result per level, before Constitution. Your first level always takes the full die.</p>
   ${(c.hp.rolls||[]).map((r,i)=>`<div class="row" style="align-items:center;margin-bottom:6px"><div style="flex:1">${i+1}. ${esc(r.cls)} <span class="dim">${r.d}</span></div>
     <input class="hpRoll" data-i="${i}" type="number" min="1" max="${dieSize(r.d)}" value="${r.v}" style="max-width:80px" ${i===0?"disabled":""}></div>`).join("")}
   <label>Adjustment (anything else that changes your max HP)</label><input id="hpAdj" type="number" value="${+c.hp.adj||0}">
   <div class="spacer"></div><button class="btn" style="width:100%" onclick="saveHpRolls()">Save</button>`);}
function saveHpRolls(){const c=cur();const before=maxHP(c);
  $$(".hpRoll").forEach(el=>{const r=c.hp.rolls[+el.dataset.i];if(!r||+el.dataset.i===0)return;
    r.v=Math.max(1,Math.min(dieSize(r.d),Math.floor(+el.value||hdAvg(r.d))));});
  c.hp.adj=Math.floor(+$("#hpAdj").value||0);if(!c.hp.adj)delete c.hp.adj;
  c.hp.current=Math.min(maxHP(c),c.hp.current+Math.max(0,maxHP(c)-before));
  touch();closeModal();renderTab();}
/* New levels need hit points: the fixed average is pre-filled, 🎲 rolls one, and "don't ask again" makes the
   average automatic for this character (reset in ⚙️). */
function hpGainModal(){const c=cur();const gains=hpGainsNeeded(c);if(!gains.length){qNext();return;}
  if(!c.hp.rolls.length)addHpRoll(c,gains.shift(),0); /* level 1: full die, nothing to ask */
  if(!gains.length){touch();qNext();return;}
  const con=amod(c,"con");
  openModal(`<h2>❤️ Hit points for new levels</h2>
   <p class="dim">Pre-filled with the fixed average. Tap 🎲 to roll instead. Your Constitution modifier (${fmt(con)}) is added to each level.</p>
   ${gains.map((g,i)=>`<div class="row" style="align-items:center;margin-bottom:6px"><div style="flex:1">${esc(g.cls)} level ${g.lv} <span class="dim">${g.d}</span></div>
     <input class="hpGain" data-i="${i}" type="number" min="1" max="${dieSize(g.d)}" value="${hdAvg(g.d)}" style="max-width:80px">
     <button class="iconbtn" style="flex:none" onclick="this.previousElementSibling.value=rollDie(${dieSize(g.d)})">🎲</button></div>`).join("")}
   <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;margin-top:8px"><input type="checkbox" id="hpAlwaysAvg"> Always take the average for this character (don't ask again)</label>
   <div class="spacer"></div><div class="row"><button class="btn" onclick="hpGainApply()">Add hit points</button><button class="btn ghost" onclick="qNext()">Later</button></div>`);}
function hpGainApply(){const c=cur();const gains=hpGainsNeeded(c);const before=maxHP(c);
  const vals=$$(".hpGain").map(el=>+el.value);
  gains.forEach((g,i)=>addHpRoll(c,g,vals[i]));
  if($("#hpAlwaysAvg")&&$("#hpAlwaysAvg").checked)(c.dontAsk=c.dontAsk||{}).hpLevelUp="avg";
  c.hp.current=Math.max(0,c.hp.current+Math.max(0,maxHP(c)-before));
  touch();toast("❤️ Max HP "+before+" → "+maxHP(c));qNext();}
/* after any level change: average automatically when the player said so, otherwise queue the prompt */
function queueHpGains(c){
  if(c.hp.mode!=="auto")return;
  const gains=hpGainsNeeded(c);if(!gains.length)return;
  if(!c.hp.rolls.length)addHpRoll(c,gains.shift(),0);
  if(gains.length&&(c.dontAsk||{}).hpLevelUp==="avg"){const before=maxHP(c);gains.forEach(g=>addHpRoll(c,g,hdAvg(g.d)));
    c.hp.current+=Math.max(0,maxHP(c)-before);toast("❤️ Max HP "+before+" → "+maxHP(c)+" (average, as you chose)");}
  else if(gains.length)qPush(hpGainModal);}
/* ---- effects editor (shared by features & items) ---- */
function fxOptions(sel){return EFFECT_GROUPS.map(([g,list])=>`<optgroup label="${g}">${list.map(([t,l])=>`<option value="${t}" ${t===sel?"selected":""}>${l}</option>`).join("")}</optgroup>`).join("");}
/* Fields the editor has no input for (ab, ed, when…) ride along in data-x so saving a feature never strips them. */
/* mode = what the editor belongs to: "item" (adds "This item only"), "buff" (adds "Ask when switched on"),
   "feature" (character feature or custom feat). New rows on a weapon default to "This item only". */
let _fxMode="feature";
function scopeOptions(sel,mode){const c=cur();
  const items=c?((c.inventory||{}).items||[]):[],spells=c?((c.spellcasting||{}).spells||[]):[];
  let found=!sel;
  const o=(v,l)=>{if(v===sel)found=true;return `<option value="${esc(v)}" ${v===sel?"selected":""}>${esc(l)}</option>`;};
  const grp=(label,list)=>list.length?`<optgroup label="${esc(label)}">${list.join("")}</optgroup>`:"";
  let h=o("","Applies to: everything");
  if(mode==="item")h+=o("self","Applies to: this item only");
  h+=o("cantrip","Applies to: cantrips only");
  h+=grp("One weapon",items.filter(it=>it.cat==="Weapon").map(it=>o("item:"+it.id,it.name)));
  h+=grp("One armor or shield",items.filter(it=>it.cat==="Armor"||it.cat==="Shield").map(it=>o("item:"+it.id,it.name)));
  h+=grp("One spell",spells.map(sp=>o("spell:"+sp.name,sp.name)));
  h+=grp("Spells of a school",SCHOOLS.map(v=>o("school:"+v,v.charAt(0).toUpperCase()+v.slice(1))));
  if(mode==="buff")h+=grp("Ask when switched on",Object.keys(ASK_WHAT).map(w=>o("ask:"+w,"Ask which "+ASK_WHAT[w])));
  if(!found)h+=`<option value="${esc(sel)}" selected>⚠️ ${esc(scopeLabel(c,scopeDec(sel)||{k:"bad"}))} — not available here</option>`;
  return h;}
/* Fields the editor has no input for (ab, ed, when…) ride along in data-x so saving a feature never strips them. */
function fxRow(e,mode,defScope){const {t,v,dt,on,dType,from,...x}=e||{};const isDmg=/^dmg\./.test(t||"");const isDef=/^(resist|immune|vuln)\./.test(t||"");mode=mode||_fxMode;
  const sel=e?scopeEnc(on):(defScope||"");
  return `<div class="fxrow" style="margin-bottom:8px" data-x="${esc(JSON.stringify(x))}"><div class="row">
  <select class="fxT" style="flex:2" onchange="const r=this.closest('.fxrow');r.querySelector('.fxD').style.display=/^dmg\./.test(this.value)?'':'none';r.querySelector('.fxF').style.display=/^(resist|immune|vuln)\./.test(this.value)?'':'none'">${fxOptions(t)}</select>
  <input class="fxV" style="flex:1" placeholder="1, prof, cha, 1d6…" value="${esc(v!=null?v:"")}">
  <button class="iconbtn" style="flex:none" onclick="this.closest('.fxrow').remove()">✕</button></div>
  <div class="row fxD" style="margin-top:4px;${isDmg?"":"display:none"}">
   <input class="fxDF" placeholder="only on attacks dealing (optional): radiant, fire" value="${esc((dt||[]).join(", "))}">
   <input class="fxDT" placeholder="dice deal (optional): necrotic" value="${esc(dType||"")}"></div>
  <select class="fxF" style="margin-top:4px;${isDef?"":"display:none"}" title="Only damage from…"><option value="">From any source</option>${Object.keys(DMG_SOURCES).map(k=>`<option value="${k}" ${from===k?"selected":""}>Only from ${DMG_SOURCES[k]}</option>`).join("")}</select>
  <select class="fxS" style="margin-top:4px" title="What this bonus applies to">${scopeOptions(sel,mode)}</select></div>`;}
function fxAddRow(){const weapon=_fxMode==="item"&&($("#it_cat")||{}).value==="Weapon";
  $('#fxList').insertAdjacentHTML('beforeend',fxRow(null,_fxMode,weapon?"self":""));}
function fxEditor(effects,mode){_fxMode=mode||"feature";return `<label>Effects — automatic bonuses</label>
  <div id="fxList">${(effects||[]).map(e=>fxRow(e,_fxMode)).join("")}</div>
  <button class="btn ghost small" type="button" onclick="fxAddRow()">＋ Add bonus</button>
  <div class="dim" style="margin-top:3px">Value: number or formula (<b>prof</b>, <b>level</b>, <b>str…cha</b>) — e.g. "1", "max(1,cha)". For resistances/immunities just pick the target — no value needed. A damage bonus can be dice (<b>1d6</b>, <b>-1d4</b>), rolled with each hit. <b>Applies to</b> narrows a bonus to one weapon, armor, spell, school or cantrips${_fxMode==="buff"?", or asks you which one each time you switch the buff on":""}.</div>`;}
function fxCollect(){return $$("#fxList .fxrow").map(r=>{
  const t=r.querySelector(".fxT").value,vr=r.querySelector(".fxV").value.trim();
  let x={};try{x=JSON.parse(r.dataset.x||"{}")||{};}catch(e){x={};}
  const {on:_old,dType:_dt,from:_fr,...rest}=x;x=rest;
  const fEl=r.querySelector(".fxF");if(fEl&&fEl.value&&DMG_SOURCES[fEl.value]&&/^(resist|immune|vuln)\./.test(t))x.from=fEl.value;
  const sEl=r.querySelector(".fxS");const on=sEl?scopeDec(sEl.value):null;
  if(sEl&&sEl.value&&!on)x.on={k:"bad"}; /* unknown target kept broken (matches nothing), never widened */
  if(on)x.on=on;
  if(!vr){if(isDefTarget(t))return {...x,t,v:1};return null;}
  const isDmg=/^dmg\./.test(t);
  if(isDiceVal(vr)&&!isDmg){toast("⚠️ Dice (“"+esc(vr)+"”) only work on damage bonuses — that row was not saved",4500);return null;}
  if(!isDiceVal(vr)&&/\d\s*d\s*\d/i.test(vr)){toast("⚠️ “"+esc(vr)+"”: use dice alone (1d6) or a number — not both; that row was not saved",4500);return null;}
  const e={...x,t,v:/^-?\d+$/.test(vr)?+vr:isDiceVal(vr)?vr.replace(/\s+/g,""):vr};
  const dtTxt=isDmg?r.querySelector(".fxDF").value.trim():"";
  const dTypeTxt=isDmg&&isDiceVal(vr)?r.querySelector(".fxDT").value.trim():"";
  if(dTypeTxt){const d=normDt(dTypeTxt);if(d)e.dType=d[0];else toast("⚠️ “"+esc(dTypeTxt)+"” is not a damage type — the dice keep the attack's type",4500);}
  if(dtTxt){const dt=normDt(dtTxt);e.dt=dt||[]; /* nothing recognised: the bonus stays off rather than applying to everything */
    if(!dt)toast("⚠️ No known damage type in “"+esc(dtTxt)+"” — that bonus won't apply until you fix it",4500);}
  return e;}).filter(Boolean);}
