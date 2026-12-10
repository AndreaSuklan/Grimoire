# 🐉 Grimoire — D&D Character Manager

An offline-first Progressive Web App (PWA) for managing D&D 5e characters on Android (works on iOS and desktop too). No app store, no account — installs from the browser and updates instantly when you change the code.

## Features

- **Multiple characters** with quick switching, duplicate, JSON export/import (backup or share with your party)
- **Main**: ability checks & saves with one-tap d20 rolls (advantage/disadvantage), HP with temp HP & damage/heal prompts, death saves, AC, initiative, speed, inspiration, conditions & exhaustion, hit dice, short/long rest automation, attacks with auto to-hit and damage rolls
- **Skills**: proficiency/expertise toggles, Jack of All Trades, auto-calculated modifiers, passive Perception/Investigation/Insight
- **Spells**: spell slots with tap-to-spend pips, auto-fill by caster level (full/half/third) + Warlock pact magic, "Cast" button that spends the right slot, save DC & spell attack auto-calc, prepared toggles, concentration/ritual tags
- **Inventory**: quantities, weight & encumbrance, currency (auto gp total), equipped/attuned tracking (warns past 3 attunements)
- **Features**: limited-use abilities with **short-rest or long-rest recharge**, auto-calculated max uses (formulas like `prof`, `1+cha`, `level/2`; well-known features like Rage, Channel Divinity, Second Wind are detected automatically), an **undo** button for accidental uses, plus proficiencies, languages, notes
- **All official subclasses**: every official subclass name (2014 incl. Xanathar's/Tasha's, and 2024 PHB) is selectable. SRD subclasses auto-fill full text; for the others the app scaffolds feature entries at the correct levels — paste the text from your own book once, or import a **subclass pack** (⚙️ → SRD database → Import pack) to fill them on every character. A template JSON is downloadable there; packs can be exported and shared.
- **SRD library**: downloads the full 5e SRD once from [Open5e](https://open5e.com) — 2014 **and** 2024 spells, class & subclass features, weapons, armor, gear, magic items — then works fully offline. Search & filter, one tap to add to your sheet.
- **Edition choice per character**: pick 2014 or 2024 rules when creating a character (switchable later in Edit). The spell library and class features follow the character's edition.
- **Automatic class setup**: the creation wizard sets saving throws, armor/weapon proficiencies, hit die and spell slots from your class, walks you through your class skill choices, and adds every class & subclass feature up to your level. Level up later and new features appear automatically (with cleanup prompts if you change class or edition).
- Multiclass support; proficiency bonus, hit dice and combined caster slots follow your levels.

### New in v1.1

- **Effects engine**: features, feats and equipped items can carry automatic bonuses (to saving throws, skills, ability scores, AC, initiative, speed, max HP, passive senses, weapon attack/damage, spell DC/attack). Values can be formulas (`prof`, `max(1,cha)`, `2*level`). Known features (Aura of Protection, fighting styles, Alert, Tough…) get their effects attached automatically.
- **Breakdown popups**: tap any save/skill name, AC, initiative, speed, HP "Edit", spell DC, or an attack's name to see exactly where the number comes from.
- **Equipment classes**: items are typed (Weapon / Armor / Shield / …) with structured data. Equip armor & shield → AC is calculated automatically (incl. Unarmored Defense, Defense style, magic +N); equip a weapon → it's offered as an attack with the right ability (finesse/ranged aware).
- **Split damage**: attacks support multiple damage parts (e.g. 1d8 slashing + 2d6 fire), rolled and totaled per type.
- **Feats**: built-in picker with ~40 feats; +1 ability / skills / Resilient choices prompted and bonuses applied automatically. ASI-or-feat prompt appears when you level past an ASI level.
- **Active vs passive**: the Features tab is split into ⚡ Active (actions, limited uses) and 🧬 Passive (always on).
- **Slot-powered abilities**: features that expend spell slots (Divine Smite & co.) are detected and get a Cast button in the Spells tab that spends the slot level you choose.
- **Channel Divinity** is always added for Paladins & Clerics with correct per-class/per-edition uses (incl. 2024 "regain 1 on short rest").
- **Subclass spells**: every official subclass with a spell list (domains, oaths, circles, patrons, Aberrant/Clockwork, rangers, artificers…) adds its spells as always prepared; expanded lists (2014 patrons, Divine Soul, dunamancy) are offered in the spell picker with a ☀️ tag. Lists that depend on a choice (Circle of the Land, Genie, Divine Soul) get a picker in ✏️ Edit character. Spells missing from the SRD become "paste text" placeholders.
- **📖 Reference links**: non-SRD spells and subclass features show a small 📖 link to 5etools (or D&D Beyond — ⚙️ → SRD database).
- **Level-up spell choice**: when a level grants new spells/cantrips or unlocks a new slot level, a picker opens with your class's spell list and the suggested number to learn/prepare.
- **Resistances & Immunities**: a collapsible Main-tab section (tap to expand, badge shows the count) tracks damage resistances / immunities / vulnerabilities (tap to cycle), condition immunities, and free-text "flavour" entries (e.g. "nonmagical bludgeoning"). Items and features can grant all of them — including condition immunities — via their Effects (shown with ✦, active while equipped/attuned).
- 🎆 Rolls that total exactly **14** get fireworks. You know why.

### New in v1.2

- **🧠 Concentration tracker**: casting a concentration spell (or toggling a concentration buff) sets it; taking damage prompts the CON save with the right DC; tap the badge to drop it. Cleared on long rest.
- **🔆 Active effects quick-bar** (Main): one-tap toggles for Rage, Shield, Shield of Faith, Bless/Bane/Guidance (their d4 is rolled into your d20 results automatically), Haste, Enlarge/Reduce — plus fully custom buffs with numeric effects, d20 dice and damage dice.
- **Condition reference**: ⓘ next to Conditions shows what each condition (and exhaustion) actually does.
- **Backgrounds**: pick from the 2014 list — skills and the background feature apply automatically; 2024 characters are prompted for the +2/+1 and origin feat.
- **Point buy & standard array** modes in the ability score editor (with live 27-point budget).
- **🗺️ Level-up planner**: plan ASIs/feats per class level in advance; leveling past a planned point applies it automatically.
- **🖨️ Print / PDF**: generates a clean printable sheet (browser print → save as PDF).
- **Homebrew builders**: create custom races and feats once (⚙️ → Homebrew), use them on every character; custom feats appear in the feat picker.
- **Roll history** in the dice roller (last rolls with timestamps).
- **📖 Journal**: dated entries on the Features tab for sessions, quests and NPCs.
- **🐾 Companions & forms** (Main): pets, familiars, wild-shape forms and summons with their own AC/HP trackers and attack rolls.
- **⚔️ Weapon Mastery (2024)**: tag weapons/attacks with Cleave, Graze, Nick, Push, Sap, Slow, Topple or Vex — shown on the attack card, rule text in the breakdown popup.
- **Artificer multiclass rounding**: rounds up per RAW in multiclass caster-level math (toggle in slot configuration).
- **Custom defenses from items/features**: Effects also offer "Custom resistance/immunity/vulnerability…" — type the text as the value (e.g. "nonmagical slashing"), shown in italics with ✦ while the item is equipped.
- **Race selection with automation**: pick a race in the wizard or character editor (2014 SRD list with subraces, plus Frost Giant). Ability increases are applied as automatic effects (cleanly removed if you change race), speed and size are set, and traits — Darkvision, poison/cold/fire resistance, Breath Weapon with uses, skill proficiencies, Powerful Build (doubles carry capacity) — are added as tagged features. Choices (draconic ancestry, Half-Elf +1s and skills) are prompted. In 2024 the ability increases are skipped (they come from backgrounds).
- **Details & flavour**: collapsible card at the bottom of Main with size, height, weight, age, eyes/hair/skin and a free-text flavour box.
- **Ammunition tracking**: arrows/bolts/bullets are an Ammo item category; link one to an attack (auto-linked when you equip a bow/crossbow/sling) and every attack roll spends 1, with the remaining count shown in the Attacks list and the roll toast. Rolling at 0 warns "out of ammo".
- **Weapon items with split damage**: items carry multiple damage parts (1d8 slashing + 2d6 fire) that flow into the linked attack.
- **Spell sources**: mark a spell **always prepared** (domain/oath) or **granted by an item** with free uses and a recovery mode (long rest / short rest / dawn) — Cast then spends a use instead of a slot.
- **Oath of the Ancients built in**: full feature scaffold with mechanical summaries (paraphrased — paste your book's exact text via ✏️ if preferred), Channel Divinity options, Aura of Warding as an automatic custom resistance, Undying Sentinel/Elder Champion uses, and **oath spells auto-added as always prepared** (Ancients, Devotion and Vengeance lists — all SRD spells) once the SRD library is downloaded.
- **Channel Divinity card** in the Spells tab: shared uses as gold pips, with your oath/domain options listed under it, each spending the shared pool. Options are added automatically for all official oaths & domains (SRD text auto-fills; the rest scaffold a paste-your-text entry). Homebrew options via ＋ Option.

### New in v49 — every official spell

- **The spell library and the level-up spell picker now list every official spell outside the free SRD** (380 more: 206 for 2014, 174 for 2024), with its level, school, class lists and book, alongside the SRD spells. Each shows its book tag and a 📖 link to read it.
- **Adding one puts a "paste text" placeholder on your sheet**: name, level and school are filled in; tap ⋮ → Edit to paste the rest from your book. The book filter (My books / one book) works on them too.
- A spell reprinted in the 2024 rules shows only once, in your edition's version. A spell that exists only in the other edition is offered too, tagged with its edition.
- Spells granted by a feat, race or feature (e.g. Magic Initiate) now find their level even for non-SRD spells, and even before the SRD library is downloaded.

### New in v48 — 2024 origins by the 2024 rules

- **2024 backgrounds raise their own three abilities** (Acolyte: Intelligence, Wisdom, Charisma): +2 to one and +1 to another, or +1 to all three. Picking the same ability twice is refused. A background from an older book still lets you choose any abilities.
- **Each 2024 background offers its own origin feat** (Acolyte: Magic Initiate, Cleric spell list noted on it). You can still pick a different origin feat if your DM allows it, or skip.
- **Races that grant a feat ask for it:** the 2024 Human (an origin feat), Variant Human and Custom Lineage (any feat). The 2024 feat list opens on origin feats there, and for Lessons of the First Ones.
- 2014 characters are unchanged: their race gives the increases, and backgrounds ask for neither.

### New in v47 — every race, background and feat

- **All official races and species (289), backgrounds (175) and feats (316)**, from every book, both editions. Each shows its book; reprints are tagged "reprinted". SRD ones come with their full text; the others with their mechanics and a 📖 link (tap ✏️ on a trait to paste it from your book).
- **📚 list** next to Race / species and Background (new character and ✏️ Edit character): search, My books / All books / one book, your edition by default and "Other edition" on request. You can still type any name.
- **Automated** from the data: ability increases (fixed, a choice, or +2/+1 for Tasha's-style races), size and speed, skill proficiencies (fixed or to choose), damage and condition resistances, darkvision, and innate spells (level-1 ones go on the Spells tab; later ones are noted on the trait).
- **Feat picker:** both editions ("Other edition"), 2024 kinds (Origin, General, Fighting Style, Epic Boon…), prerequisites shown, 📖 links. Feats add their skills and spells; Epic Boons let the score go to 30.
- A race or background name is now matched exactly: "Elf" no longer picks some elf. The same name from another book counts as a different choice.

### New in v46 — Eldritch Invocations

- **🔮 Eldritch Invocations** (Features tab, and asked at every Warlock level in the walkthrough): a pick list of all 89 invocations from every book, each with its book and 📖 link. It shows your edition's by default; tick "Other edition" for the rest. The count follows the Warlock table of your edition (2014: 2 at level 2 up to 8; 2024: 1 at level 1 up to 10).
- **Prerequisites are enforced** (Warlock level, pact, a spell such as Eldritch Blast, another invocation). 🎲 House rules lifts them. Replace one with another (its granted spells go with it); one that another invocation needs can't be replaced.
- **Automated:** Agonizing Blast adds your Charisma modifier to Eldritch Blast damage (2024: to the cantrip you choose; take it again for another cantrip), shown as its own line in the damage breakdown. Invocations that let you cast a spell (Armor of Shadows, Mask of Many Faces…) put it on the Spells tab. Beguiling Influence adds its skill proficiencies.
- **Pact Boon** (2014, Warlock level 3): Chain, Blade, Tome or Talisman, asked in the walkthrough and changeable from the invocation list. Pact of the Chain adds Find Familiar.
- **Eldritch Adept** feat (2014) and any feature can add invocations to the count: set "Eldritch Invocations it lets you know" in the feature editor.
- Unchosen invocations and a missing Pact Boon show in ⏳ Pending choices.
- Fixed: editing a race or background trait no longer loses where it came from.

### New in v45 — level up one level at a time

- **Level-by-level walkthrough.** After creating a character, or raising levels in ✏️ Edit character, every new level is shown in order (class by class): what's new (features with their book and 📖 link, a higher proficiency bonus), then that level's choices one at a time: your subclass when it's due, hit points, Ability Score Improvement or feat, and new spells (only spell levels you can cast at that class level).
- **Skip what you like:** "Skip this", "Skip the rest of" the level, or "Skip everything left" (✕ does the same). Plans from the 🗺️ level-up planner are still applied without asking.
- **⏳ Pending choices** on the Features tab: every skipped choice waits there (subclass, hit points, ASI or feat, spells) until you finish or drop it. Lowering a level drops the choices that belonged to it.
- The subclass can now be left empty in the new-character wizard: it is asked at the level your class gets it, from a list with each subclass's book and a source filter.

### New in v44 — every option shows its book

- **Sources everywhere.** Subclasses, spells, races, backgrounds, feats and library items show the book they come from as a short code (PHB, XGE, TCE…). Tap it for the full name and whether it is in the free SRD. On your sheet, open a feature or spell to see its book.
- **📚 My books** (⚙️): tick the books you use. Pick lists (subclass, race and background suggestions, the feat picker, the spell library, the level-up spell picker, the item library, the level-up planner) only offer what comes from those books. SRD content is free and always offered, and nothing already on a character is hidden or removed.
- **Source filter** in the feat picker, spell library, level-up spell picker and item library: My books, All books, or one book.
- 48 official books and adventures are known (core, supplements, settings, adventures, other official releases). Frost Giant is marked Homebrew.

### New in v43 — critical hits, Smite, Sneak Attack

- **Critical hits.** An attack roll in your crit range shows CRIT! and offers 🎲 Roll damage right there. Crit damage doubles every die (weapon, spell, Hex, Smite, Sneak Attack) but not flat bonuses. Champions crit on 19–20 from level 3 and 18–20 from level 15, and a new "Critical hit range" effect covers homebrew. On 2014 rules, Brutal Critical and Savage Attacks add their extra weapon dice.
- **Roll damage asks about extras, only when one could apply:** critical hit, ✨ Smite (pick the slot; pact slots and the 2024 free cast count; tick undead/fiend for +1d8), 🗡️ Sneak Attack (Rogues, finesse or ranged weapons). Each has "don't ask again" for this character (reset in ⚙️), and 💥 on the attack opens the step any time.
- **Smite damage effect:** any feature, item or buff can add dice or a flat bonus to Smite, shown as its own line. Paladin 11's extra 1d8 radiant on melee hits (Improved Divine Smite / Radiant Strikes) is automatic.
- **Uses:** Bardic Inspiration recharges on a short rest from Bard 5 (Font of Inspiration); 2024 Second Wind (2/3/4) and Wild Shape (2/3/4) scale and regain one use on a short rest; 2024 Rage regains one on a short rest; 2014 Rage and Wild Shape become unlimited at level 20; 2024 Paladin's Smite tracks its free cast.

### New in v42 — code split by tab

- The app logic moved out of `index.html` into `js/*.js`, one file per area (core, effects engine, app shell, levels, and one per tab), so changes are smaller and easier to review. Everything is cached for offline use as before. Nothing changes in how the app works.

### New in v41 — lighter app

- The self-tests moved out of `index.html` into `tests/selftest.js`, loaded only with `?selftest=1`, so the app your phone downloads is about 22% smaller (642 KB → 503 KB).
- The rules tables (classes, subclasses, spell lists, races, feats, buffs…) moved into `data/*.js`, one entry per line, so changes to them are easy to review. They are cached for offline use like the rest of the app. Nothing changes in how the app works.

### New in v40 — links that survive renames

- **Spells have their own id.** Spell attacks and healing entries link to the spell itself, not its name, so editing the spell can't break the link. Old saves are converted when you open the app.
- **Granted spells and summons remember their feature by id.** Renaming the feature keeps the link (and updates the "granted by" label), so deleting it still offers to remove what it gave you.
- **Editing a granted or subclass spell keeps its origin.** Before, saving the spell editor dropped the subclass/feature tag, so the spell no longer counted as granted.
- **Custom buffs can be edited and deleted** (✏️ Edit custom in Active effects). Buff names are unique (a custom buff can't be called Rage), and renaming or deleting one carries through to what's active, its target and your concentration. Renaming a spell or a summon you're concentrating on keeps the concentration.

### New in v39 — small fixes

- **Empty means empty.** An item at quantity 0 (an empty quiver) weighs nothing, ＋ takes it to 1 (not 2), and the item editor saves 0 instead of quietly turning it into 1. Lowering a count to 0 asks whether to remove the item; if you keep it, it stays at 0.
- **Deleting an item cleans up after itself.** Attacks that used it as ammo stop counting it, its own weapon attack is removed if you agree (or kept as a standalone attack), and buffs aimed at it (Magic Weapon) lose their target instead of pointing at nothing.
- **Starting skills:** ticking one too many now undoes the box you just ticked, not the last one in the list.
- **Print** tells you when the browser blocked the print window instead of failing silently.
- **Concentration checks** on 2024 rules cap the DC at 30.
- A long rest also forgets the targets of the buffs it ends.

### New in v38 — damage that knows your defenses, and dying by the rules

- **💥 Damage…** now asks for the amount, and optionally the damage type and where it came from (nonmagical weapon or natural attack, magic weapon, spell, other). Your resistances, immunities and vulnerabilities are applied and shown line by line before you confirm. Type names are matched without caring about case or spaces. With no type picked, it lists the defenses you have. Defenses written as free text are shown as a reminder to check yourself. Tick "just ask for the amount" to go back to the quick prompt (reset in ⚙️ → Remembered answers).
- **Defenses limited to a source:** effects and the Resistances & Immunities editor can say "only from nonmagical attacks" or "only from spells", or cover all damage at once. Rage's resistance is now real bludgeoning, piercing and slashing resistance, not text.
- **Taking damage at 0 HP** adds a death-save failure (two on a critical hit). **Massive damage** kills outright: what's left after reaching 0 HP is at least your max HP, or any hit at 0 HP that big. ↩ Undo restores the death saves too.

### New in v37 — rules fixes

- **Uses follow the right class level.** Rage, Lay on Hands, Action Surge, Indomitable, Portent and Channel Divinity count the level of their own class, not your total level (Barbarian 3 / Fighter 14 has 3 Rages, not 6). In any class feature's formula, `level` now means that class's level. In feats, races and custom entries it still means your character level.
- **Spell slots.** 2014 Paladins and Rangers get their first slots at level 2. 2024 multiclassing rounds Paladin/Ranger levels up. Eldritch Knights and Arcane Tricksters get their slots automatically (Intelligence). One casting class plus non-casting classes uses that class's own table.
- **Ability scores stop at 20** for ASIs, feats and racial increases (🎲 House rules lifts this to 30, and Primal Champion raises Str/Con to 24). Magic items still add on top. New effects: "becomes (if higher)" for Amulet of Health, Gauntlets of Ogre Power, Headband of Intellect and the Belts of Giant Strength, which now set the score themselves. "Maximum +" raises the cap. The Amulet of Health no longer adds its note to the description every time the app starts.
- **Initiative** is a Dexterity check: Jack of All Trades and Dexterity-check bonuses now count.
- **Monk Unarmored Defense** no longer applies while you hold a shield.
- **Long rest** ends buffs before restoring HP, so a buff's extra maximum doesn't stay.
- **Concentration:** starting a new concentration spell dismisses the previous spell's summons.
- **Built-in buffs:** Bane needs concentration. Haste doubles your speed through a new "Speed multiplier" effect.

### New in v36 — hit points and hit dice follow your levels

- **Max HP is calculated.** New characters start with the full hit die + CON. Every new level asks for its hit points, pre-filled with the fixed average (🎲 rolls instead). Tick "don't ask again" to always take the average. Constitution changes count for every level, and each level gives at least 1 HP. Tap the HP card's ⓘ to see the sum, edit rolls or add an adjustment.
- **Existing characters keep their typed max HP.** In the HP ⓘ, tap 🧮 "Calculate from my levels" to switch. Your current maximum is kept (the difference becomes an adjustment), and future levels add HP by themselves.
- **One hit-die pool per die size.** A Fighter 5 / Wizard 3 has 5 d10 and 3 d6. "Spend hit die" asks which one. The long rest gives back half your hit dice in 2014 (largest first) and all of them in 2024.
- **The level editor refuses impossible classes:** the same class on two rows, or a total level above 20. Tick 🎲 House rules in the editor to allow going past 20.
- **🔁 Remembered answers** (⚙️, with a character open) lists the questions you told the app not to ask again, each with an "Ask again" button.

### New in v35 — your data is safer

- **Damaged saves are never overwritten.** If the stored data can't be read, Grimoire doesn't load it and doesn't save over it. A dialog lets you download it, go back to the last good copy (taken every time the app starts), or start fresh with the damaged data kept aside.
- **Two windows no longer overwrite each other.** If the installed app and a browser tab are both open, each one picks up the other's changes instead of erasing them.
- **💾 Back up everything / 📥 Restore backup** (⚙️ → Your data): one file with every character, your homebrew races, feats and subclass packs, and settings. Restoring can add to what's on the device or replace it. A backup file also works with 📥 Import character.
- **🗑️ Delete all app data** (⚙️ → Your data): removes characters, settings, the downloaded SRD library and the offline copy, ready for uninstalling.
- **Safer imports.** Formulas are now read by a small calculator that only understands numbers, the named values and `min`/`max`, so a shared file can't run code. Imported colours, weapon masteries, buff icons and hit dice are checked too.

### New in v1.13 — Damaging features as attacks, and a Healing section
- **Ability attacks**: on Main → Attacks the type can now be **Ability (feature)**, for features that deal damage (Holy Breath, Breath Weapon). Open the feature on the Features tab and press **⚔️ Set up attack**: the editor is filled in from the feature's text (save, DC ability, dice, damage type, half on save, scaling levels, area) for you to check. It can be an attack roll, a saving throw or an automatic hit. The save DC is 8 + the ability you pick + proficiency (if Proficient is ticked).
- **One more die at character levels**: e.g. `5, 11, 17` turns 1d10 into 2d10, 3d10 and 4d10. The extra die is the same size as the row's own dice, so 2d6 becomes 3d6.
- **Uses come from the feature**: **Use** on the feature spends one use and opens the attack (and its healing). The attack on Main shows the uses left and has a ✨ Use button in its breakdown. The plain to-hit, DMG and 💚 buttons never spend anything.
- **Bonuses**: an ability gets only the new **Ability attack rolls / Ability save DC / Ability damage** targets. Weapon bonuses, spell bonuses (Radiant Soul, a spell DC item) and magic +N don't apply. "Any attack damage" (Hex) only counts when the ability makes an attack roll, because a saving throw doesn't hit.
- **Healing section** on Main, under Attacks. An entry can be linked to a feature (**💚 Set up healing** on its card) or a spell (⋮ → **Set up healing**). Its amount uses the same values as damage (`1d10`, `1d4+wis`, `level*5`). It can scale at character levels (features) or with upcast dice (spells), and it can give temporary HP instead. Rolling offers **Heal me / Someone else**, and temp HP never stack. Casting a spell that has healing asks which slot to use and shows the healing at that level. Use the new **Healing you give** effect target for healing bonuses, which appear as named lines.
- Features now have a stable id, so renaming a feature keeps its attack and healing linked. Removing the feature keeps them on Main, no longer linked.

### New in v1.12 — Values in damage rows
- An attack's damage row (weapons and spells, and weapon items) can mix dice, numbers and values from your sheet: `1d8+cha`, `2d6+prof`, `max(1,wis)`, `warlock`, or just `3`. Values use your current stats, are added to every hit (each beam or dart), and each one is its own named line in the breakdown ("Charisma modifier +3").
- **Fix:** `1d8+cha` used to roll only `1d8`, with the `cha` silently dropped. The editor now refuses anything it doesn't understand and says which part. An old row that has such text shows a ⚠️ line in the breakdown.
- Ticking "Add ability mod to damage" while the same ability is already in a damage row shows a warning, because it would count twice.

### New in v1.11 — Dice bonuses and spell buffs
- A damage bonus can now be **dice** (`1d6`, `-1d4`) with an optional damage type ("dice deal: necrotic"). The dice are rolled with each hit (once per ray or beam), shown in the attack's damage, and named in the breakdown. Mixing dice and a number in one bonus (`1d6+2`) is refused, and so are dice on non-damage targets.
- New target **Any attack damage (weapons and spells)**. "All weapon damage" still doesn't reach spells.
- **New built-in buffs** in Active effects: 🕯️ Hex (+1d6 necrotic, any attack), 🎯 Hunter's Mark (+1d6 on weapon hits; force in 2024), 🌟 Divine Favor (+1d4 radiant on weapon hits), 🪄 Magic Weapon (+1 to hit and damage with the weapon you pick), 🔥 Elemental Weapon (+1 to hit and +1d4 with the weapon you pick). Divine Favor and Magic Weapon don't need concentration on 2024 sheets.
- 🦣 Enlarge / 🐭 Reduce and the old custom-buff "Weapon damage dice" field now use the same dice bonuses. Existing custom buffs are converted automatically.

### New in v1.10 — Bonuses that target one item or spell
- Every bonus in an Effects editor (features, items, custom buffs) has **Applies to**: everything (as before), *this item only* (items), one weapon, one armor or shield, one spell, spells of a school (Empowered Evocation), or cantrips only (Potent Cantrip).
- **New bonuses on a weapon default to "this item only"**, so a Flame Tongue's bonus no longer spills onto every other weapon. Bonuses you already have keep applying to everything until you change them.
- A custom buff can **ask when switched on** ("which weapon?" for Magic Weapon). The chosen target shows next to the buff on Main and is forgotten when the buff ends.
- Targeted bonuses are named in the breakdown with their target ("🔆 Magic Weapon → Longsword"). A bonus for one spell's DC changes that spell's attack, not the Spells tab DC. An armor or shield target counts only while it's equipped.
- Renaming a spell carries its targeted bonuses along. A removed item or a broken target matches nothing rather than everything.

### New in v1.9 — Spell attacks linked to your spells
- **⚔️ Set up attack** (spell ⋮ menu on the Spells tab) creates the spell's attack on Main → Attacks, prefilled from the spell's text: damage dice and type, attack roll / saving throw / hits automatically, half damage on a save, upcast dice, rays or darts, cantrip upgrade, condition. Check it and save — nothing is saved without you seeing it.
- **Cast picks the slot**: Cast on a spell with an attack lists the slots you can spend with the damage at each level, spends the one you pick, and opens the attack at that level. The roll buttons on Main never spend slots; the breakdown has level pills to see or roll any level for free.
- **Scaling**: upcast dice per damage type ("+1d6 per slot level above"), extra rays/darts per level (Scorching Ray, Magic Missile), cantrip upgrades at levels 5/11/17 (more dice, or one more beam for Eldritch Blast). Each is a named line in the Damage breakdown.
- **Use my spellcasting stats** (default for new spell attacks): the DC and to-hit are exactly the Spells tab's. Misc bonus counts towards the DC for save spells.
- **Save outcome and conditions** (half / none / custom text, plus a condition with duration) show on the attack, in the breakdown and in the damage roll as reminders — the app doesn't track enemies.
- Renaming a spell keeps its attack linked; removing it keeps the attack on Main, unlinked, still upcasting from its level.

### New in v1.8 — The Celestial warlock, spell attacks

- **☀️ The Celestial (Warlock, 2014 / Xanathar's) and Celestial Patron (2024) built in**: every feature at the right levels, written as summaries in our own words (paste your book's text via ✏️ if you prefer).
  - **2014 spells**: Light and Sacred Flame are added as always prepared. The expanded spells (Cure Wounds, Guiding Bolt, Flaming Sphere…) are *not* free: they appear in the Warlock spell picker and in the SRD library's Warlock filter, tagged ☀️ patron. **2024**: the Celestial Spells are always prepared, added automatically up to your warlock level.
  - **Healing Light**: the pool has 1 + warlock level d6s. Use opens a picker for 1 up to your Charisma modifier (minimum 1) dice. The app rolls them, and 💚 Heal me applies the total to you.
  - **Radiant Soul**: you get radiant resistance automatically, and +Cha appears as its own line on radiant/fire **spell** damage (see below).
  - **Celestial Resilience**: your temp HP (warlock level + Cha) arrive at the end of every short and long rest (2024: also when you Use Magical Cunning). If your current temp HP are higher, you keep those.
  - **Searing Vengeance**: tapping 🎲 for a death save while it's ready offers it instead of the roll. It heals you to half your max HP, stands you up and rolls the 2d8 + Cha radiant burst. On 2024 characters, Use on the card covers an ally.
- **Spell attacks**: on Main → Attacks, the type can now be **Spell**. A spell uses your spell attack bonus, or with *Resolved by* set to a save, shows your **save DC** instead of a to-hit. It gets spell bonuses (Spell attack rolls, Spell save DC, the new **Spell damage**) and never weapon ones (All weapon attack/damage, magic weapon, 🦣 Enlarge dice). ✨ Bless still helps spell attack rolls.
- **Damage bonuses limited to damage types**: any damage effect can now say "only for radiant, fire…" (new optional field in the effects editor). The bonus counts only when the attack deals that type, and it is added to the matching damage row.
- **Cantrips known no longer count always-prepared cantrips** (subclass bonus cantrips, racial cantrips).
- **Fix**: saving a feature in the editor no longer drops hidden effect settings (such as Rage's "Strength attacks only").

### New in v1.7 — clearer attack numbers, roll your own Wild Surge

- **Attack breakdown with To hit and Damage**: tap an attack's name on Main to see two sections, each bonus on its own named line (ability, proficiency, magic, every feature/item bonus and every active effect: flat bonuses like 😡 Rage, d20 dice like ✨ Bless or 😖 Bane, damage dice like 🦣 Enlarge, plus your custom buffs). Only what applies right now is listed, and there are 🎲 buttons for both rolls.
- **The attack line keeps the full total** and shows the icons of the active effects inside it (e.g. `1d12+5 slashing 😡` while raging), so you can tell at a glance when a buff is part of the number.
- **Rage follows the rules**: its damage bonus only applies to attacks made with **Strength** (2014: melee only; 2024: thrown weapons too), and it scales with your **Barbarian level**, not your total level, so multiclass characters get the right number. Formulas can now use class levels by name (`barbarian`, `fighter`, …; 0 if you don't have the class).
- **Wild Surge: roll it or pick it, every time**: entering a rage, Unstable Backlash and the status chip all ask whether to 🎲 roll in the app or to pick the d8 result you rolled at the table. Picked results go in the roll history marked "rolled at table". With Controlled Surge, "Roll for me" rolls twice; if you roll at the table, just pick the effect you chose.

### New in v1.6 — Path of Wild Magic, roomier cards

- **🌀 Path of Wild Magic (Barbarian, 2014 / Tasha's) built in**: Magic Awareness, Wild Surge, Bolstering Magic, Unstable Backlash and Controlled Surge at the right levels, written as summaries in our own words (paste your book's text via ✏️ if you prefer). Magic Awareness and Bolstering Magic get uses equal to your proficiency bonus, recharging on a long rest. The 2024 PHB doesn't reprint this subclass, so it's 2014-only.
- **Wild Surge is tracked for you**: raging rolls the d8 Wild Magic table (since v1.7 you can also pick a result rolled at the table) and shows the effect as a chip in the status strip until the rage ends. Tap it for the full effect, the save DC (8 + prof + Con) and dice buttons for its damage or temp HP. From level 10 the damage pop-up while raging offers **Unstable Backlash** (reroll, replaces the current effect); from level 14 **Controlled Surge** rolls twice and lets you pick (any effect on doubles). Protective lights adds +1 AC to your sheet automatically while you rage; the other effects are shown, not calculated.
- **Feature and item cards**: the buttons moved to the right-hand side, so the action type, uses and recharge (and item quantity) get the full width and a larger font.
- **Rage is one thing now**: pressing Use on the Rage feature turns on the Rage effect, and turning on the effect spends a rage (it asks first if none are left). ↩ on the feature refunds the use and ends the rage. No double spending either way.
- **Main Damage… / Heal…** now goes through the same commit as the ± buttons: one toast with ↩ Undo, the concentration check, and (while raging) Unstable Backlash.
- **Feature and item cards** (update): Use / ↩ (or − / ＋ on items) sit top-right, pin / hide / edit in a row bottom-right.
- **Allies: Damage… / Heal…** buttons to apply an exact amount, with the same toast, ↩ Undo and 0-HP / concentration handling as the ± buttons.

### New in v1.5 — tidier feature list, simpler grant editing

- **🙈 Hide a feature** you're done reading. It drops into a collapsed **Hidden** section at the bottom of the Features tab — but it keeps working: bonuses, resistances, limited uses and grants all stay live. This is about clutter, not about switching something off. Pinning (⭐) and hiding are opposites: doing one clears the other.
- **Granting spells is its own menu now.** Instead of a comma-separated text box, ＋ Add spell opens a searchable picker over the SRD library, and what you've chosen shows as a tidy list you can remove from.
- **Custom granted spells.** A spell that isn't in the SRD can be written out in full — name, level, school, casting time, range, components, duration, concentration, ritual, description, at-higher-levels — and it's stored inside the feature itself, so it travels with it and needs no library. It lands on the Spells tab with its real details instead of a "fill in later" placeholder.
- **Describing a creature is its own menu too.** ＋ Add creature opens a proper statblock form (type, AC, HP, speed, initiative, concentration, notes, and attacks as name / to-hit / damage rows) rather than eight boxes squeezed onto one line.
- Half-finished feature edits survive opening those menus — type a name, go pick a spell, come back, and everything you'd written is still there.

### New in v1.4 — allies, grants, and things that stay in sight

- **🐾 Allies tab** (between Spells and Items). Companions, familiars, summons and Wild Shape forms are no longer a collapsed card at the bottom of Main — they have their own tab, grouped by type, each with its own HP bar, AC, initiative and attack rolls.
- **Summons are wired to concentration.** Tick "needs concentration" on a creature and summoning it claims your concentration; losing concentration — by dropping it, by a failed save, by being knocked to 0 HP, or by taking a long rest — dismisses it automatically. A summon or a form reduced to 0 HP ends and releases the concentration it was holding; a downed pet stays on your sheet.
- **Features can hand you things.** Any feature can carry a list of **spells** (added to the Spells tab as always-prepared and tagged with the feature that granted them) and **creature statblocks** (one tap to summon onto the Allies tab). Deleting the feature offers to take its grants with it. Useful for oath and domain spells, Find Familiar, Conjure Animals, Wild Shape forms and Pact of the Chain.
- **HP buttons tally up.** Tapping ± builds a running total you can see — `−7 → 30 HP` — before it lands, then commits after a pause or when you tap Apply. Seven taps is now one damage event with **one** concentration check instead of seven, and the toast carries an ↩ Undo that restores HP, temp HP, death saves and concentration together. Works for allies too.
- **Conditions follow you.** Active conditions, exhaustion and concentration sit in a strip under the top bar on *every* tab, tappable to inspect or drop. It disappears entirely when you have none.
- **⭐ Pin a feature** and it moves to a Pinned section above Active and Passive. Any feature can be pinned, not just passive ones, and the pin survives editing and class resync.
- Expanded cards no longer slam shut when you act on them — pressing a button inside a feature, spell or item keeps it open.

### New in v1.3 — the sheet now knows the rules it was already tracking

Conditions, exhaustion and armour were recorded but never affected a single number. They do now.

- **😵 Exhaustion (2024)** is applied automatically: −2 per level on every d20 test (checks, saves, attacks, spell attacks, initiative) and −5 ft of speed per level. Your **DCs are not affected** — that matches the 2024 PHB. It flows through the same effects pipeline as everything else, so tap any modifier and you'll see the exhaustion row in the breakdown.
- **😵 Exhaustion (2014)** is a ladder of *conditions*, not a number, so nothing is added to your totals. Instead you get a warning at roll time naming exactly which rungs apply ("disadvantage on ability checks; speed halved").
- **Conditions colour your rolls.** Poisoned, Blinded, Prone, Restrained and the rest now pre-select the Disadvantage pill and say which condition caused it. Conditional rules (Frightened only applies while the source is in sight) are shown as a warning and left to you. Advantage and disadvantage cancel to a straight roll, as they should. Auto-failing saves (Paralyzed, Stunned, Petrified, Unconscious on Str/Dex) are called out.
- **Ability checks are now a real thing.** The number on each ability box is your ability *check* modifier — what tapping actually rolls — with the plain modifier shown beside the score as `13 (+1)` whenever they differ. Damage, spell DCs and attack rolls still use the plain modifier. There's a new **check.\*** effect target, so a feature or item can grant "+2 to all ability checks" or "+1 to Dexterity checks", and ⓘ Breakdown explains every ability check.
- **Armour you're too weak for** costs 10 ft of speed (RAW), named in the speed breakdown. A Belt of Giant Strength that lifts you to the requirement removes the penalty automatically.
- **Stealth-disadvantage armour** is tagged on the Stealth row and warns when you roll it.
- **🎒 Variant encumbrance** (optional, per character): Str×5 = encumbered (−10 ft), Str×10 = heavily encumbered (−20 ft). Off by default; the thresholds are always shown so you know where you stand.
- **Death saves** are rolled and read for you — natural 20 puts you back on 1 HP, natural 1 counts as two failures, DC 10 otherwise — but you tap **Record it** to commit, so the dots stay yours to correct. 2024 exhaustion applies to the roll.
- **Multiclass spell capacity** lists one allowance per casting class instead of silently reporting only the first.

## Get it on your phone (one-time setup, ~10 minutes)

The app must be served over HTTPS to install. Easiest free way: **GitHub Pages**.

1. Create a free account at [github.com](https://github.com), then a new **public repository** (e.g. `grimoire`).
2. Upload the files in this folder (`index.html`, the `data` and `js` folders, `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png`; `tests` is optional) — drag & drop via "Add file → Upload files".
3. In the repo: **Settings → Pages → Source: Deploy from a branch → Branch: main / (root) → Save**.
4. After ~1 minute your app is live at `https://<your-username>.github.io/grimoire/`.
5. Open that URL in **Chrome on your Android phone** → menu (⋮) → **"Add to Home screen" / "Install app"**.

It now behaves like a native app: home-screen icon, fullscreen, works offline. First thing to do in the app: tap **⬇️ Download SRD library** (needs internet once).

## Updating the app

1. Edit the files (yourself, or ask Claude for changes) and re-upload to GitHub.
2. **Important:** in `sw.js`, bump the version string, e.g. `grimoire-v34` → `grimoire-v35`, and the last line of `index.html` to match (`<!-- Grimoire v35 -->`). This tells installed phones to fetch the new files. The number is the app's release number.
3. On the phone, close and reopen the app (twice at most). Done — no reinstall ever needed.

## Test locally on your PC

```
cd dnd-character-manager
python -m http.server 8080
```

Open http://localhost:8080. (Opening `index.html` directly also works, minus offline caching.)

### Self-tests

Open `http://localhost:8080/index.html?selftest=1` — the app runs its built-in regression
suite (dice, formulas, AC, spell slots, rests, damage & concentration, save-file migration)
and shows a pass/fail report over the app. It never touches localStorage and restores your
characters when it finishes. The suite lives in `tests/selftest.js` and is only downloaded with
the `?selftest=1` flag, so the installed app doesn't carry it.
Run it after every change, and add a check whenever you fix a bug.

Headless, from a terminal (needs Node.js): `npm install` once, then `npm test`. The same check runs
automatically on every pull request (GitHub Actions), together with a check that `sw.js` was bumped.
Developer notes (architecture, data model, conventions) are in [CLAUDE.md](CLAUDE.md).

## Your data

Characters are stored on-device (localStorage), the SRD library in IndexedDB. Nothing leaves your phone. Use **⋮ → Export JSON** regularly as a backup — clearing browser data for the site deletes characters.

## Credits

- SRD content via the [Open5e API](https://api.open5e.com) (2024 rules, spells, items) and the [5e-bits SRD database](https://github.com/5e-bits/5e-database) (2014 class features) — 5e SRD © Wizards of the Coast, licensed CC-BY-4.0 / OGL 1.0a.
- Note: the free SRD legally includes **one subclass per class** (Thief, Champion, Life Domain…). Other subclasses can be typed freely; add their features manually.
- App: vanilla HTML/JS, no dependencies, single file.
