# Decodify — Thunder Monkey: Chronicles of the Chained Sky (v2 Upgrade Specification)

This document defines the required fixes, visual upgrades, level redesigns, combat polish, and LLM persuasion overhaul for **v2** of **Decodify (Thunder Monkey)**. Follow every section below when refactoring `src/`.

> **Submission Rule (`scripts/verify-submission.ts`):** Keep the name `"Decodify"` in `package.json`, `index.html` `<title>`, the top heading of `README.md`, and the `DECODIFY` title text in `src/scenes/BootScene.ts` so `npm run check` passes.

---

## 1. Purge Legacy Starter Enemies & Generic Robots

* **Delete/Unregister Starter Entities:** Remove `Walker` (`src/entities/enemies/Walker.ts`), `Npc` (`src/entities/Npc.ts`), and their texture generators (`TEX.walker`, `TEX.npc`) from `src/core/textures.ts`, `src/core/animations.ts`, `src/content/index.ts`, and all level JSON files.
* **No Generic Robots or Shared Sprites:** Every enemy minion tier and every end-of-level boss must use custom, lore-accurate sprites and distinct silhouettes. No two bosses may share a sprite, color palette, or attack pattern.

---

## 2. Lore-Accurate Character Art & Distinct Sprites (`src/core/textures.ts`)

Upgrade procedural canvas spritesheets (or load custom sheets in `PreloadScene`) with distinct animations (`idle`, `move`, `telegraph`, `attack`, `hurt`, `kneel/defeat`):

### Minions — Nimbus Dominion Troopers (`32×32`)
Replace robots with armored storm-soldiers matching each level's biome:
* **Level 1 — Gate Sentry:** Slate-iron armor with a bronze spear and storm-visor.
* **Level 2 — Copper Conduit Trooper:** Sun-bleached brass armor carrying an electrified copper rod.
* **Level 3 — Tempest Ravager:** Dark storm-iron armor with jagged wind-blades and violet energy accents.
* **Level 4 — Seraphic Guard:** White-and-gold celestial plate armor with glowing lightning halberds.

### Bosses (`48×48` to `64×64` — Larger & Visually Distinct)

| Level | Boss | Rank | Visual Character Design |
| :--- | :--- | :--- | :--- |
| **1** | **Stormguard** | Guardian | Heavy stone-and-iron gatekeeper in weathered cloud-slate plate armor, horned helm, wielding a massive tower shield and storm-halberd. |
| **2** | **Thunderlord** | General | Sleek, aristocratic commander in polished brass-and-gold armor, spiked war-crest, flowing crimson cape, wielding dual conductor-blades. |
| **3** | **Stormlord** | Warlord | Massive, scarred tempest-chieftain draped in dark hurricane pelts, crackling violet lightning scars, wielding a jagged twin-headed storm-axe. |
| **4** | **Thunder God** | Supreme Ruler | Towering celestial deity hovering above the ground in white-and-gold stratospheric robes, crowned with rotating Sky-Seal rings, wielding the Master Lightning Scepter. |

---

## 3. Personalized Boss Powers & Arena Triggers

### Boss Placement Rule
* **End-of-Level Encounter Only:** Each boss spawns **only at the far right end** of the level inside a dedicated Boss Arena.
* Crossing the arena threshold locks the camera on the arena and raises an energy barrier behind the player so the boss fight cannot be skipped or cheesed.

### Signature Boss Abilities (In Addition to Minion Summoning)
Each boss summons `1` to `4` minions per wave **and** executes unique, telegraphed signature attacks:

1. **Stormguard (Level 1 — Guardian):**
   * *Tectonic Shield Charge:* Telegraphs with a red/amber ground glint, then charges across the arena with his tower shield, dealing knockback.
   * *Phalanx Guard:* Summons **1 Gate Sentry** and raises his shield briefly (taking reduced frontal Hammer damage—rewarding jumping behind him or using **Summon Thunder**).
2. **Thunderlord (Level 2 — General):**
   * *Copper Arc Volley:* Fires fast horizontal brass-lightning bolts along the floor that the player must jump over.
   * *Pincer Deployment:* Summons **2 Conduit Troopers** (spawning on opposite sides of the arena) to flank the player.
3. **Stormlord (Level 3 — Warlord):**
   * *Hurricane Vortex:* Creates a swirling wind pull that drags the Thunder Monkey inward while dropping localized lightning bolts.
   * *Tempest Warband:* Summons **3 Tempest Ravagers** in aggressive waves.
4. **Thunder God (Level 4 — Supreme Ruler):**
   * *Sky-Seal Mandate (Weather Override):* Periodically locks the Sky-Seal to **force Clear Skies**, temporarily suppressing the player's Cloudy Sky Ultimate until the seal pulses fade.
   * *Stratospheric Judgment:* Marks 3–4 vertical columns on the arena floor with glowing warning runes before calling down massive divine lightning pillars.
   * *Celestial Legion:* Summons **4 Seraphic Guards** at once.

---

## 4. Level Geometry, Traversal & Distinct Lore Biomes

### Fix Map Gaps & Unreachable High Ground
* **No Minion-Trapping Gaps:** Rebuild all 4 level maps so enemy patrol zones and boss arenas have continuous, navigable floors. Minions must never get stuck in pits or fall off endless edges.
* **No Unreachable Platforms:** Ensure every elevated platform sits cleanly within normal jump height (`TUNING.jumpVelocity`), and place **Power Flash** pickups along clear, readable arcs.
* **Nimbus Cloud-Hop (Double Jump):** Give the Thunder Monkey a responsive **double-jump / cloud-step** (spawning a small storm-cloud puff beneath his feet) so vertical platforming feels smooth and never traps the player.

### 4 Distinct Biome Themes (`src/config/theme.ts` & `src/core/background.ts`)
Replace the identical meadow visuals with four distinct, lore-driven environments:

| Level | Title | Theme Key | Visual Direction & Lore Justification |
| :--- | :--- | :--- | :--- |
| **1** | **Outer Cloud Gate** | `gate` | Mist-shrouded stone viaducts, mossy slate tiles, cool silver-blue sky, drifting low clouds. |
| **2** | **Lightning Bastion** | `desert` | **Sun-scorched golden desert canyon.** Because the Bastion's copper spires siphon all moisture and stormclouds away, the land below is arid sand and sandstone with warm amber skies, sand dunes, and giant brass lightning rods. |
| **3** | **Tempest Citadel** | `tempest` | Dark indigo-and-obsidian fortress suspended inside a raging violet-grey hurricane, with swirling wind streaks and turbulent stormclouds. |
| **4** | **Throne of the Chained Sky** | `sanctum` | Blinding white-and-gold celestial sanctum above the stratosphere, radiant marble pillars, and distant rotating Sky-Seal rings. |

---

## 5. Definitive Thunder Visuals & Clear Weather Telegraphing

### High-Impact Attack Effects
* **Hammer Strike (`1` Power):** Wide, crisp golden-white melee arc slash, spark particles, and brief hit-stop/micro-shake on enemy contact.
* **Summon Thunder (`3` Power):** Thick, multi-segment jagged cyan-and-gold lightning bolt striking vertically from the top of the screen onto the target enemy/boss, accompanied by a brief screen flash (`cameras.main.flash(90, 200, 235, 255)`) and camera shake.
* **Cloudy Sky Ultimate:** Expanding electric shockwave ring radiating from the Thunder Monkey plus simultaneous vertical lightning bolts obliterating all surrounding army minions (and stunning/damaging the boss).

### Unmistakable Cloudy Weather Indicators
* **World Visuals:** When **Cloudy** weather activates, smoothly darken the upper sky backdrop, drift dark stormclouds with crackling static sparks across the upper screen, and surround the Thunder Monkey with a subtle glowing storm-aura.
* **Clear Telegraphing:** Show a 2-second visual cloud-gathering transition before Cloudy state triggers, and display a bold status badge in the top HUD (`☁ CLOUDY — ULTIMATE READY` vs. `☀ CLEAR SKY`).

---

## 6. UI Layout: Top Subtitles, Raised Ground & Skippable Lore Intro

### Subtitles & Ground Framing
* **Move Subtitles/Toasts to the Top:** Relocate all dialogue subtitles, boss taunts, weather alerts, and combat notifications from the bottom/center of the screen to a **top banner zone** (`y = 64px–96px`, directly beneath the HUD bar) with a clean semi-transparent pill background.
* **Lift Playable Ground:** Position the main floor height higher in the camera frame so the Thunder Monkey, minions, ground hazards, and boss attacks are never covered by bottom UI elements.

### Skippable Level Lore Intro Overlay
At the start of every level (`1` through `4`), display a clean, atmospheric **Lore Intro Card** before combat begins:
* **Content:** Level number & title, Boss name/rank & hierarchy link, and a concise 2–3 sentence lore briefing (e.g., explaining why Level 2 has dried into a desert under the Bastion's copper spires).
* **Controls:** Allow instant dismissal at any time via `SPACE`, `ENTER`, `ESC`, or clicking a prominent **`[ Skip Intro ▶ ]`** button.

---

## 7. Artistic, Non-Obstructive & Critical LLM Boss Persuasion (`PersuasionScene` + `src/ai/client.ts`)

### Visual Design — Blend Into the Playground
* **Keep Player & Boss Visible:** When the boss is defeated, keep the camera framed on the arena so the **Thunder Monkey (left)** and the **kneeling/defeated Boss (right)** remain clearly visible in the upper 60% of the screen.
* **Artistic Docked Dialogue UI:** Render the persuasion interface as a sleek, translucent stormglass-and-gold parchment panel docked along the **bottom ~38% of the screen** (`background: rgba(11, 17, 30, 0.78)` with subtle lightning/gold borders), featuring:
  * Boss Name, Rank Crest, and live **Persuasion Meter** (`0–100%`) + remaining turns counter.
  * Scrollable compact dialogue log showing the boss's responses and player arguments.
  * Clean text input box + `Speak` button that blends into the scene rather than covering the entire canvas.

### Dynamic & Critical LLM Integration (No Canned Responses)
* **Connect Live LLM API:** Use `src/ai/client.ts` (`/llm/v1/chat/completions` via Vite proxy or `VITE_AI_BASE_URL` / `VITE_AI_API_KEY` / `VITE_AI_MODEL` in `.env.local`), sending the full multi-turn `messages` history on every turn. Only fall back to offline mode if the network request itself fails (`ask()` returns `null`).
* **Strict Structured JSON Response:** Enforce JSON output from the LLM:
  ```json
  {
    "boss_reply": "In-character critical response from the boss",
    "persuasion_score": 55,
    "convinced": false
  }
  ```
* **Critical Evaluation & Hierarchy Continuity:**
  * Instruct each boss via their `systemPrompt` to be **skeptical, proud, and critical**—penalizing or refusing lazy flattery, threats, or off-topic replies, and raising `persuasion_score` only when the player directly addresses their lore motivation:
    * **Level 1 (Stormguard — Guardian):** Duty vs. being treated as an expendable pawn by higher ranks (`threshold: 60`).
    * **Level 2 (Thunderlord — General):** Pragmatic strategy & fear of Warlord Stormlord punishing failure (`threshold: 70`).
    * **Level 3 (Stormlord — Warlord):** True strength protecting living freedom rather than enforcing tyranny (`threshold: 75`).
    * **Level 4 (Thunder God — Supreme Ruler):** Deep **philosophical debate** (*safe, controlled order under chains vs. dangerous, untamed freedom*) (`threshold: 85`).
  * Inject hierarchy state into higher bosses' prompts (e.g., telling the Thunder God that his Stormguard, General, and Warlord already chose to yield) so his replies dynamically reference his fallen chain of command.
  * **Stat Rewards on Convince:** Grant `+25 Max HP` (Level 1), `+30 Max HP & +3 Max Power` (Level 2), `+35 Max HP & +1 Power/Kill` (Level 3), and the **True Ending** freeing the sky (Level 4).