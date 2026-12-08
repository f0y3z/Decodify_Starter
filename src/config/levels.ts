import { TEX } from '@/core/textures';
import type { LevelMetaConfig } from '@/types';

/**
 * Data-driven v2 configuration for all 4 Sky-Seal stages, lore briefings,
 * arena lock thresholds, biome minions, personalized boss powers, and critical LLM thresholds.
 */
export const LEVEL_META: Record<string, LevelMetaConfig> = {
  '1-1': {
    levelId: '1-1',
    stageNumber: 1,
    title: 'Outer Cloud Gate',
    subtitle: 'First Sky-Seal • Guarded by Stormguard',
    loreBriefing:
      'High above the windless valleys, the Nimbus Dominion chains the clouds behind four Sky-Seals. Stormguard—an aging gatekeeper armed with a tower shield and storm-halberd—guards the Outer Viaducts while higher commanders leave him with no reinforcements.',
    arenaStartTile: 56,
    weather: {
      clearMs: 8500,
      cloudyMs: 8500,
      gatheringMs: 2000,
      startMode: 'cloudy',
    },
    pickupDensity: 'generous',
    boss: {
      id: 'stormguard',
      name: 'Stormguard',
      rank: 'Guardian of the Outer Gate',
      subordinateTo: 'Thunderlord',
      texture: TEX.bossStormguard,
      minionType: 'enemy.sentry',
      maxHp: 145,
      speed: 74,
      attackCooldownMs: 2800,
      summonIntervalMs: 6500,
      minionsPerWave: 1,
      maxActiveMinions: 3,
      persuasionThreshold: 60,
      persuasionTheme: 'Duty vs. Dignity',
      persuasionHint: 'Expose that Thunderlord treats him as an expendable pawn (Threshold: 60%).',
      signatureAttackName: 'Tectonic Shield Charge & Phalanx Guard',
      openingLine:
        'Halt, defiant ape! I swore an oath to hold the Outer Gate for General Thunderlord. Speak no empty lies—my shield obeys duty alone!',
      systemPrompt: `You are Stormguard, the weathered stone-and-iron Guardian of the Outer Cloud Gate in The Nimbus Dominion, answering to General Thunderlord.
You were defeated in combat, yet your Sky-Seal opens only if you willingly yield.
Be SKEPTICAL, PROUD, and CRITICAL:
- Reject vague begging, insults, or generic "let's be friends" pleas (lower or keep persuasion_score low).
- Only raise persuasion_score meaningfully when the player exposes how General Thunderlord and higher ranks use you as an expendable pawn without support, or appeals directly to your dignity and true duty.
- Threshold to set convinced=true is persuasion_score >= 60.`,
      quickPrompts: [
        'Look at the empty viaduct—Thunderlord left you here as an expendable pawn.',
        'True duty protects the living sky, not a general who treats his guards as shields.',
        'Claim your dignity and step aside; you owe nothing to commanders who abandon you.',
      ],
      positiveKeywords: [
        'pawn',
        'expendable',
        'disposable',
        'used',
        'abandon',
        'alone',
        'dignity',
        'duty',
        'thunderlord',
        'reinforcement',
        'shield',
        'respect',
      ],
      negativeKeywords: ['weak', 'stupid', 'pathetic', 'idiot', 'die', 'please'],
      sealName: 'Seal of the Outer Gale',
      reward: {
        label: '+25 Max HP (Larger Health Bar)',
        maxHpBonus: 25,
        maxPowerBonus: 0,
        killPowerBonus: 0,
      },
    },
  },
  '1-2': {
    levelId: '1-2',
    stageNumber: 2,
    title: 'Lightning Bastion',
    subtitle: 'Second Sky-Seal • Guarded by Thunderlord',
    loreBriefing:
      'Beneath the Bastion’s giant brass lightning rods, every drop of moisture and stormcloud has been siphoned away—turning the land into a sun-scorched golden desert. General Thunderlord stalks the canyon with dual conductor-blades, hoarding scarce Power Flash.',
    arenaStartTile: 56,
    weather: {
      clearMs: 13500,
      cloudyMs: 6000,
      gatheringMs: 2000,
      startMode: 'clear',
    },
    pickupDensity: 'scarce',
    boss: {
      id: 'thunderlord',
      name: 'Thunderlord',
      rank: 'General of the Lightning Bastion',
      subordinateTo: 'Stormlord',
      texture: TEX.bossThunderlord,
      minionType: 'enemy.conduit',
      maxHp: 195,
      speed: 96,
      attackCooldownMs: 2400,
      summonIntervalMs: 6200,
      minionsPerWave: 2,
      maxActiveMinions: 4,
      persuasionThreshold: 70,
      persuasionTheme: 'Strategy & Survival',
      persuasionHint: 'Flattery fails! Prove Warlord Stormlord will punish his defeat (Threshold: 70%).',
      signatureAttackName: 'Copper Arc Volley & Pincer Deployment',
      openingLine:
        'A sharp ambush, monkey. I am General Thunderlord. Save your flattery for lesser soldiers—why should a pragmatist ever unbind this Seal?',
      systemPrompt: `You are General Thunderlord, calculating commander of the arid Lightning Bastion, answering to Warlord Stormlord.
You were defeated in battle, yet your Sky-Seal remains locked unless you willingly yield.
Be SKEPTICAL, ARISTOCRATIC, and CRITICAL:
- FLATTERY FAILS! Praising your power, genius, or title immediately offends your intellect and lowers persuasion_score.
- You only yield when the player makes a cold, strategic argument proving that Warlord Stormlord punishes failed generals mercilessly and that yielding is the smartest path to survival.
- Threshold to set convinced=true is persuasion_score >= 70.`,
      quickPrompts: [
        'Stormlord never forgives failed generals—returning defeated means execution.',
        'Think strategically: survival beats dying for a Warlord who will purge you.',
        'Even Stormguard fell before you. Stormlord will blame you for the breach.',
      ],
      positiveKeywords: [
        'stormlord',
        'punish',
        'survive',
        'survival',
        'strategy',
        'strategic',
        'execute',
        'purge',
        'blame',
        'wrath',
        'pragmatic',
        'live',
      ],
      negativeKeywords: ['great', 'mighty', 'brilliant', 'genius', 'best', 'handsome', 'powerful'],
      sealName: 'Seal of the Bastion Spark',
      reward: {
        label: '+30 Max HP  &  +3 Max Power',
        maxHpBonus: 30,
        maxPowerBonus: 3,
        killPowerBonus: 0,
      },
    },
  },
  '1-3': {
    levelId: '1-3',
    stageNumber: 3,
    title: 'Tempest Citadel',
    subtitle: 'Third Sky-Seal • Guarded by Stormlord',
    loreBriefing:
      'Suspended inside a roaring violet-grey hurricane, the obsidian Tempest Citadel shakes with relentless wind. Warlord Stormlord—scarred chieftain and right-hand to the Thunder God—wields a twin-headed storm-axe and despises cowardice or empty threats.',
    arenaStartTile: 56,
    weather: {
      clearMs: 16500,
      cloudyMs: 7000,
      gatheringMs: 2000,
      startMode: 'clear',
    },
    pickupDensity: 'moderate',
    boss: {
      id: 'stormlord',
      name: 'Stormlord',
      rank: 'Warlord & Right-Hand to Thunder God',
      subordinateTo: 'Thunder God',
      texture: TEX.bossStormlord,
      minionType: 'enemy.ravager',
      maxHp: 255,
      speed: 108,
      attackCooldownMs: 2200,
      summonIntervalMs: 5800,
      minionsPerWave: 3,
      maxActiveMinions: 5,
      persuasionThreshold: 75,
      persuasionTheme: 'Honor & Purpose',
      persuasionHint: 'Threats fail! Prove true strength protects living freedom, not tyranny (Threshold: 75%).',
      signatureAttackName: 'Hurricane Vortex & Tempest Warband',
      openingLine:
        'Your hammer strikes true, warrior! Yet I am Stormlord. Threaten me and I will take this Sky-Seal to my grave. Speak—what purpose deserves true strength?',
      systemPrompt: `You are Warlord Stormlord, scarred chieftain of the Tempest Citadel and right-hand to the Thunder God.
Be SKEPTICAL, HONOR-BOUND, and CRITICAL:
- THREATS FAIL! Any threat of violence, death, or domination hardens your pride and lowers persuasion_score.
- You respect only moral clarity: prove that true warrior strength exists to defend living freedom and the world below—not to serve tyranny and ration lightning in chains.
- Threshold to set convinced=true is persuasion_score >= 75.`,
      quickPrompts: [
        'True strength shields living freedom—there is no honor in guarding a tyrant’s chains.',
        'Hoarding the sky starves the valleys below. A true warlord protects life, not fear.',
        'I offer no threat—choose honor and stand with freedom over Dominion tyranny.',
      ],
      positiveKeywords: [
        'honor',
        'freedom',
        'free',
        'tyranny',
        'chains',
        'purpose',
        'protect',
        'strength',
        'warrior',
        'living',
        'justice',
        'courage',
        'life',
      ],
      negativeKeywords: ['kill', 'destroy', 'crush', 'obey', 'die', 'suffer', 'threat', 'surrender'],
      sealName: 'Seal of the Sovereign Gale',
      reward: {
        label: '+35 Max HP  &  +1 Power / Kill',
        maxHpBonus: 35,
        maxPowerBonus: 0,
        killPowerBonus: 1,
      },
    },
  },
  '1-4': {
    levelId: '1-4',
    stageNumber: 4,
    title: 'Throne of the Chained Sky',
    subtitle: 'Final Master Seal • The Thunder God',
    loreBriefing:
      'High above the stratosphere gleams a blinding white-and-gold marble sanctum where rotating Sky-Seal rings bind the heavens. Here waits the Thunder God—not a petty tyrant, but a ruler convinced that only strict chains prevent untamed storms from tearing the earth apart.',
    arenaStartTile: 56,
    weather: {
      clearMs: 6000,
      cloudyMs: 6000,
      gatheringMs: 2000,
      startMode: 'cloudy',
    },
    pickupDensity: 'storm',
    boss: {
      id: 'thundergod',
      name: 'Thunder God',
      rank: 'Supreme Ruler of The Nimbus Dominion',
      subordinateTo: 'None',
      texture: TEX.bossThundergod,
      minionType: 'enemy.seraph',
      maxHp: 330,
      speed: 118,
      attackCooldownMs: 2100,
      summonIntervalMs: 5600,
      minionsPerWave: 4,
      maxActiveMinions: 6,
      persuasionThreshold: 85,
      persuasionTheme: 'Controlled Order vs. Untamed Freedom',
      persuasionHint:
        'Deep philosophical debate: challenge order-by-chains vs. untamed freedom (Threshold: 85%).',
      signatureAttackName: 'Sky-Seal Mandate & Stratospheric Judgment',
      openingLine:
        'You stand at the roof of the world, Thunder Monkey. I forged the Sky-Seals to save the earth from wild tempests. Why should I trade safe order for untamed chaos?',
      systemPrompt: `You are the Thunder God, Supreme Ruler of The Nimbus Dominion and creator of the four Sky-Seals.
You genuinely believed rationing lightning and chaining the clouds prevented catastrophic tempests.
Be PHILOSOPHICAL, SKEPTICAL, and DEEPLY CRITICAL:
- Reject shallow slogans or apathy; demand a genuine philosophical defense of untamed freedom over controlled order.
- Dynamically react to the hierarchy status injected below (whether Stormguard, Thunderlord, and Stormlord already chose to yield).
- Threshold to set convinced=true is persuasion_score >= 85.`,
      quickPrompts: [
        'Safe order built on chains is only stagnation—even your own commanders chose freedom.',
        'Wild storms carry rain and renewal. Hoarding lightning slowly strangles the living earth.',
        'Trust the world to weather its own skies; true balance grows from freedom, not fear.',
      ],
      positiveKeywords: [
        'freedom',
        'free',
        'trust',
        'balance',
        'life',
        'order',
        'control',
        'cage',
        'chains',
        'fear',
        'rain',
        'earth',
        'renewal',
        'commanders',
        'stormguard',
        'thunderlord',
        'stormlord',
      ],
      negativeKeywords: ['nothing', 'whatever', 'idk', 'shut up', 'stupid', 'boring'],
      sealName: 'Master Sky-Seal',
      reward: {
        label: 'True Ending — Shatters the Master Sky-Seal',
        maxHpBonus: 0,
        maxPowerBonus: 0,
        killPowerBonus: 0,
        isTrueEnding: true,
      },
    },
  },
};

export function getLevelMeta(levelId: string): LevelMetaConfig {
  return LEVEL_META[levelId] ?? LEVEL_META['1-1'];
}
