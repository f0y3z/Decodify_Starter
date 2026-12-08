# Decodify — Thunder Monkey: Chronicles of the Chained Sky

A 2D Phaser 3 + TypeScript action-platformer built on the **Decodify** starter kit for the **Decode December: Online Preliminary Hackathon**.

You play as the **Thunder Monkey**, wielding a stolen thunder-hammer against **The Nimbus Dominion** across four Sky-Seal stages. Brute force alone cannot break a Sky-Seal—you must defeat each rank commander in battle, then dismantle their conviction in a post-boss **LLM Persuasion Gate** (with a complete offline chronicle fallback) to claim permanent **Seal Blessings** and liberate the sky.

## Quickstart

```bash
npm install
npm run dev
```

Open the printed URL, press `Enter` twice to jump into **1-1 Outer Cloud Gate** (or press `U` on Level Select to unlock all 4 stages immediately for judging).

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `A` / `D` or `ArrowLeft` / `ArrowRight` |
| Jump | `Space`, `W`, `Z`, or `ArrowUp` |
| **Hammer Strike** (Costs 1 Power) | `J` or `X` |
| **Summon Thunder** (Costs 3 Power) | `K` or `C` |
| **Cloudy Sky Ultimate** (Cloudy Weather + Cooldown) | `L` or `Q` |
| Pause | `Esc` or `P` |
| Restart Stage | `R` |
| Unlock All Levels (on Level Select) | `U` |
| Live Physics Tuning Panel | `~` (backtick) |
| Erase Saved Progress (on Title Screen) | `R` twice |

## Levels & Boss Hierarchy

| Stage | Level Name | Boss & Rank | Weather & Wave Twist | Persuasion Challenge | Seal Blessing Reward |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `1-1` | **Outer Cloud Gate** | **Stormguard** (Guardian) | 50% Cloudy uptime; generous pickups; summons **1** minion/wave | *Duty vs. Dignity* (Expose he is a disposable pawn) | **+25 Max HP** |
| `1-2` | **Lightning Bastion** | **Thunderlord** (General) | Mostly Clear skies; scarce pickups; summons **2** minions/wave | *Strategy & Survival* (Flattery fails; prove Stormlord will punish defeat) | **+30 Max HP, +3 Max Power** |
| `1-3` | **Tempest Citadel** | **Stormlord** (Warlord) | Long Clear stretches before squalls; summons **3** minions/wave | *Honor & Purpose* (Threats fail; prove strength serves freedom) | **+35 Max HP, +1 Power / Kill** |
| `1-4` | **Throne of the Chained Sky** | **Thunder God** (Supreme Ruler) | Rapid superstorms; high density; summons **4** minions/wave | *Controlled Order vs. Untamed Freedom* (Reacts to yielded subordinates) | **True Ending (Master Seal Shattered)** |

## Key Custom Mechanics & Architecture

- **Power Flash Energy (`src/systems/GameState.ts`, `src/entities/ThunderMonkey.ts`):** Replaces coins with collectible lightning crystals plus `+powerPerKill` energy gained on every enemy kill (with a slow passive recovery trickle at 0 Power so players never soft-lock).
- **Dynamic Weather System (`src/systems/WeatherSystem.ts`):** Cycles between `Clear` and `Cloudy` skies per stage schedule with storm tint, rain streaks, and HUD countdown. During `Cloudy`, `[L]`/`[Q]` unleashes **Cloudy Sky Ultimate**, vaporizing surrounding minions and shocking/stunning the boss without one-shotting it.
- **Boss Wave Spawners & Minion AI (`src/entities/Boss.ts`, `src/entities/ArmyEnemy.ts`):** Each commander engages in the stage arena, fires storm orbs, and summons 1–4 Dominion troopers per wave (capped on screen).
- **LLM Persuasion Gate & Offline Fallback (`src/services/llmService.ts`, `src/scenes/PersuasionScene.ts`):**
  - Calls any OpenAI-compatible `/v1/chat/completions` endpoint configured via `.env.local` (`VITE_AI_BASE_URL`, `VITE_AI_API_KEY`, `VITE_AI_MODEL`), enforcing structured JSON (`{ boss_reply, persuasion_score, convinced }`).
  - **Offline Guarantee:** If the AI gateway is off, times out, or returns invalid JSON, `evaluateOfflinePersuasion` runs a boss-specific psychological evaluator that responds to each commander's unique weaknesses (and tracks yielded subordinates for the Thunder God debate), ensuring the full 4-level campaign is 100% playable offline.
- **Procedural Pixel Art & Web Audio Synth (`src/core/textures.ts`, `src/core/audio.ts`):** Original canvas-generated Thunder Monkey, Power Flash crystals, Dominion troopers, four distinct Boss sprites, lightning bolts, and zero-dependency Web Audio API combat SFX.

## Verification

```bash
npm run check
```

Runs the Decodify identity check, secret scan, level JSON validation (`npm run validate`), strict TypeScript typecheck (`npm run typecheck`), Vitest unit suite (`npm test`), and Vite production build (`npm run build`).
