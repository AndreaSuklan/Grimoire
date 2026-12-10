# Grimoire — developer notes

Offline D&D 5e character manager (2014 and 2024 rules) for phones. A PWA served from GitHub Pages:
plain HTML/CSS/JS, **no build step, no runtime dependencies**. The owner pulls changes with GitHub
Desktop; every change arrives as a small pull request.

## Standing rules (from the owner)

- **All UI text in English**, consistently.
- **Bonuses are generic.** Any bonus (Rage, Bless, an item, a feat…) goes through the effects engine and
  shows as its own named line in the To hit / Damage / ⓘ breakdowns. Never special-case one class or buff.
- **Ask before assuming** on rules interpretation, scope, data model or UX. Batch questions, ranked by impact.
  No implementation before the plan is approved. No sweeping refactors without approval.
- **Small, independently shippable PRs.** Each fix gets a self-test that fails before and passes after.
- **Never describe an app setting without checking the code** for it first.
- **Coherence:** match existing naming, data model and UI patterns. If something existing is inconsistent,
  flag it instead of silently copying or "fixing" it.
- **Non-SRD content** (subclasses, spells outside the SRD): names, levels and our own "(Summary)" paraphrases
  only — never book text. Every non-SRD item gets a 📖 link (5etools by default, D&D Beyond as a setting).
- **Both editions:** when a subclass or rule exists in 2014 and 2024, support both (`c.edition`).

## Files

| File | What |
| --- | --- |
| `index.html` | CSS, HTML shell, `<script>` tags, INIT |
| `js/*.js` | App logic, split by area (see Map of the code) |
| `data/*.js` | Rules data as plain `const` tables, loaded by `<script>` tags before the app, in this order: `rules` (abilities, skills, classes, hit dice, uses formulas, slots, gear, masteries), `effects` (`EFFECT_GROUPS`, `KNOWN_EFFECTS`, `CLASS_USES`, `BUFFS`), `subclasses` (catalog, `BUILTIN_SUBS`, `SUBCLASS_SPELL_DATA`, Channel Divinity), `spells` (SRD class lists, non-SRD levels), `links-5etools` (📖 link ids), `origins` (`RACES`, `FEATS`, `BACKGROUNDS`). A file may use tables from earlier files, never app functions. Big tables are one entry per line |
| `tests/selftest.js` | The self-test suite, loaded by `index.html` only with `?selftest=1` (never shipped to phones, never cached by the service worker) |
| `sw.js` | Service worker. `CACHE_VERSION` is the app's **one release number** |
| `manifest.webmanifest`, `icon-*.png` | PWA install metadata |
| `tests/run-selftests.js` | Runs the built-in self-tests in headless Chromium (`npm test`) |
| `tests/check-version.js` | Checks the release number is consistent / bumped |
| `.github/workflows/selftest.yml` | CI: both checks on every PR and on main |

## Every change: release checklist

1. Bump `CACHE_VERSION` in `sw.js` (`grimoire-v34` → `grimoire-v35`) **and** the last line of `index.html`
   (`<!-- Grimoire v35 -->`). Installed phones only pick up new files when the cache name changes.
   CI fails a PR that changes app files without a bump.
   A new file the app loads needs a `<script src>` tag **and** an entry in `ASSETS` in `sw.js` (CI checks both).
2. Add or update self-tests (see Testing). Run `npm test`.
3. Add a "New in v35" section to `README.md` for user-visible changes (older headings say v1.x; the
   number now matches `CACHE_VERSION`).

## Map of the code

`index.html` holds the CSS, the HTML shell, the `<script>` tags and the small INIT block. The logic is in
`js/*.js`, plain classic scripts (no modules, no build) that share one global scope and load in this order.
Each file keeps the original banner comments: `grep -n "/\* =\{10,\}" js/*.js` lists them.

| File | Banners | What lives there |
| --- | --- | --- |
| `js/core.js` | DATA, EFFECT/SCOPE/SUBCLASS/ORIGIN HELPERS, HELPERS, STATE & STORAGE | effect labels and sanitising, scopes (`scopeMatch`), subclass spell lookups, 📖 links, class spell filter, race/feat/background editors; `$`, `esc`, `jstr`, `uid`, `toast`, dice; `db`, `save`, `load`, `migrate`, `newCharacter`, core maths |
| `js/engine.js` | EFFECTS ENGINE | `evalFormula`, `activeEffects`, `ruleEffects`, `effectsFor`, `bonusFor`/`bonusDetail`/`diceDetail`, buffs, concentration, AC, item enrichment, breakdown popups, effects editor |
| `js/shell.js` | NAVIGATION, STATUS STRIP, MODAL, DICE ROLLER, CHARACTER LIST | screens, `renderTab`, `openModal`, `d20Roll`, roll log, list, export, print |
| `js/levels.js` | CLASS AUTOMATION ENGINE, NEW CHARACTER WIZARD, IDENTITY / LEVEL EDITOR | `syncClassFeatures`, subclass spells, `autoSlotsFromClasses`, creation flow, `editIdentity` |
| `js/tab-main.js` | MAIN TAB, ABILITY ATTACKS & HEALING, COMPANIONS…, CRITS/SMITE/SNEAK ATTACK | abilities, HP, attacks, healing, allies, damage & death saves, rests, defenses; the damage step (`damageExtras`, `extrasModal`, `critRange`, `smiteInfo`, `sneakDice`) |
| `js/tab-spells.js` | SKILLS TAB, SPELLS TAB | skills; spells, slots, level-up spell picker |
| `js/tab-inventory.js` | INVENTORY TAB | items, coins, encumbrance |
| `js/tab-features.js` | FEATURES TAB | features, feats, ASI, level-up queue (`qPush`/`qNext`), planner |
| `js/srd.js` | SRD DATABASE, SRD BROWSERS | IndexedDB cache of the downloaded SRD (Open5e + 5e-bits), library browsers |
| `index.html` | SELF-TESTS, INIT | `loadSelfTests()`; `load()` → `loadSrd()` → open last character → register service worker |

Load order matters only for code that **runs while loading** (top-level statements such as
`$("#btnDice").onclick=…` or `const X=f()`): it can use what earlier files define, not later ones. Code inside
functions runs later and can call anything. A new file needs a `<script src>` tag and an `ASSETS` entry in `sw.js`.

Everything is a global function (inline `onclick="…"` handlers call them by name), so keep new code global too.

## Data model

`db` (localStorage key `grimoire_v1`): `{characters[], currentId, customSubs[], customRaces[], customFeats[],
rollLog[] (max 60), refSite: "5etools"|"ddb"}`. The SRD library is separate, in IndexedDB `grimoire_srd`.

A character (see `newCharacter()` for defaults, `migrate()` for every accepted shape):

- identity: `id`, `name`, `edition` ("2014"|"2024"), `race`, `background`, `alignment`, `xp`, `color`, `updated`
- `classes[]`: `{name, subclass, level, subChoice?}` — first entry is the starting class (saves, hit die)
- `abilities{str…cha}` (base scores; effects add on top via `abl()`), `saveProf{}`, `skills{key: 0|1|2}`, `jack`
- `hp{mode, max, rolls[], adj, current, temp}`: `mode` "auto" means base max HP = Σ max(1, roll + CON mod) over `rolls[{cls,d,v}]` (one per character level, the first the full die) + `adj`, see `hpBase()`. With "manual", base = `max` (what the player typed; older saves). Effects (`hpmax`) add on top in `maxHP()`.
- `hitDice{used{d10:n,…}}`: only spent dice are stored. Pools and totals come from class levels via `hitDicePools()`. `deathSaves{s,f}`
- `houseRules` (lifts the total-level cap), `dontAsk{key: answer}` (per-character "don't ask again"; labels in `DONT_ASK_LABELS`, reset in ⚙️)
- `ac` + `acMode` ("auto" from equipment | "manual"), `initMisc`, `speed`, `conditions[]`, `exhaustion`, `inspiration`
- `defenses{dmg{type: "resist"|"immune"|"vuln"}, condimm[], custom[]}`
- `spellcasting{ability, auto, artUp, slots{1..9: {max,used}}, pact{level,max,used}, spells[]}` — spells have a stable `id` (`spellKey(s)` assigns one lazily); granted ones carry `fromFeat` (feature id) + `fromFeature` (label), subclass ones `fromSubclass`
- `inventory{items[], currency{cp,sp,ep,gp,pp}}` — items have a stable `id`, `cat`, `qty`, `equipped`, `attuned`, `effects[]`, `armor{}`/`weapon{}`
- `features[]` — stable `id`, `uses` (number or formula), `usesLeft`, `recharge` ("long"|"short"|"short1"), `effects[]`, `source`/`fid`/`cls` for class features, `grants{spells,summons}`
- `attacks[]` — `kind` "melee"|"ranged"|"spell"|"ability", `dmgParts[{d,t,up?}]`, links: `itemId`, `ammoId`, `spellRef` (spell id; resolve with `spellByRef`, which falls back to a name), `featId`
- `heals[]` — Healing section entries, linked by `featId` or `spellRef`
- `activeBuffs[]` (buff names), `customBuffs[]`, `buffTargets{buffName: scope}`, `concentration` (name or null), `wildSurge`
- `companions[]` (allies, summons, forms; summons from a feature carry `srcFeat` (feature id) + `src` (label)), `journal[]`, `plan{}` (level-up planner), `notes`, `details{}`, `profs{}`, `encVariant`

**Identity:** items, features, spells and companions link by stable `id`; `migrate()` converts old name links
(v40). Deliberately **by name** (user decision): buffs (`activeBuffs`, `buffTargets` keys) and `concentration`,
because a spell and a buff with the same name (Bless) are one concentration. So buff names are unique (custom
buffs can't reuse a built-in or another custom name) and `renameBuffRefs()` carries renames/deletes; spell and
summon renames update `concentration` too. Effect scopes `{k:"spell",name}` stay by name because they travel in
feats/packs between characters; `renameSpellScopes()` follows renames. Don't add new name-based links.

## Effects engine

An effect is `{t, v, on?, ab?, dt?, dType?, ed?, when?}`:

- `t` target, from `EFFECT_GROUPS` (`abl.str`, `save.all`, `skill.stealth`, `check.dex`, `ac`, `init`, `speed`, `hpmax`,
  `atk.melee`, `dmg.all`, `dmg.any`, `spell.dc`, `dmg.spell`, `ability.dc`, `dmg.ability`, `heal`, `resist.fire`, `condimm.Prone`, `custom.resist`…). `x.all` reaches every `x.*`.
- `v` number, formula string (`prof`, `level`, `str`…`cha` modifiers, class names = class level, `min`/`max`, ternaries; parsed by `calcFormula`, never `eval`). In a class feature (`f.cls`), `level` means that class's level,
  or dice (`"1d6"`, `"-1d4"`, damage targets only). Dice are rolled with the damage, never added to flat totals.
- `on` scope: `{k:"self"}` (carrying item), `{k:"item",id}`, `{k:"spell",name}`, `{k:"school",v}`, `{k:"cantrip"}`,
  `{k:"ask",what}` (buff target picked when switched on). A broken scope matches nothing, never everything.
- `from` on resist/immune/vuln: "nonmagical" | "spell" (`DMG_SOURCES`), applied by `damageAfterDefenses()` only when the damage source is known; `resist.all` etc. cover every type. All defenses in one list: `defenseEntries()`.
- `ab` only for attacks using that ability (Rage: str); `dt` damage-type filter; `dType` damage type of dice;
  `ed` edition-only; `when` "armored"|"unarmored".

Ability scores go through `ablBreakdown()`: feature/feat/race increases stop at `ablCap()` (20, house rules 30, `ablmax.*` raises it); items and buffs add after; `ablset.*` sets a floor. Speed multipliers: `speedmul`.

Sources, all through `activeEffects(c)`: features, equipped (and attuned if needed) items, active buffs, Wild
Surge, and `ruleEffects(c)` (2024 exhaustion, armour Str requirement, variant encumbrance). Read numbers with
`bonusFor` / `bonusDetail` (named lines for breakdowns) / `diceDetail`. A new rule that changes a number
belongs in `ruleEffects` so it shows up in every breakdown for free.

## Conventions

- **Escaping:** any text from the player, an import or the SRD goes through `esc()` in HTML. Strings inside
  inline JS attributes use `jstr()`. Never interpolate a raw field into markup, even a "safe" one like a colour.
- **Mutations:** change `cur()`, then `touch()` (stamps `updated` and saves), then `renderTab()`.
- **`migrate()` must survive any JSON** (partial, old, hand-edited, hostile): coerce types, clamp numbers,
  validate enums, drop what can't be understood. It runs on every load and on import.
- **Never fail silently:** `reportError` / `toast` for problems; destructive actions `confirm()` first;
  cancelling must cost nothing (ask before spending a slot or a use).
- **Modals:** `openModal(html)` / `closeModal()`; level-up prompts queue with `qPush` / `qNext`.
- **Rules data** lives in the `data/*.js` tables, not in logic. Uses formulas: `KNOWN_USES`, `CLASS_USES` (edition-aware).

## Testing

- Suite: `runSelfTests()` in `tests/selftest.js` (a classic script sharing the app's globals). Add tests with `t("what it guards", () => { … })`,
  using `mk(c => { … })` for a fresh character and `eq` / `ok` / `rng` asserts. Side effects (save, toast,
  modals, confirm, prompt) are stubbed; the real `db` is restored afterwards.
- Run: `npm install` once, then `npm test` (headless Chromium, exits non-zero on any failure or page error).
  Or open `index.html?selftest=1` in a browser served over http (the test file is fetched, so `file://` won't do).
- Ad-hoc probing with Playwright: app functions are globals, so `page.evaluate(() => { const c = migrate(newCharacter()); … })` works.
  `syncClassFeatures` needs `SRD.classes` set (e.g. `{}`) when the library isn't downloaded.
- From the cloud container, `api.open5e.com` is blocked; `raw.githubusercontent.com` works.
