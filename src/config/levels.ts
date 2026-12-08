import type { LevelMetaConfig } from '@/types';

/**
 * Data-driven configuration for all 4 Sky-Seal levels, weather cycles,
 * boss wave spawners, LLM persuasion prompts, and Seal Blessing rewards.
 */
export const LEVEL_META: Record<string, LevelMetaConfig> = {
  '1-1': {
    levelId: '1-1',
    stageNumber: 1,
    title: 'Outer Cloud Gate',
    subtitle: 'First Sky-Seal • Guarded by Stormguard',
    weather: {
      clearMs: 9000,
      cloudyMs: 9000, // 50% Cloudy uptime
      startMode: 'cloudy',
    },
    pickupDensity: 'generous',
    boss: {
      id: 'stormguard',
      name: 'Stormguard',
      rank: 'Guardian of the Outer Gate',
      subordinateTo: 'Thunderlord',
      texture: 'boss-stormguard',
      maxHp: 130,
      speed: 78,
      attackCooldownMs: 2600,
      summonIntervalMs: 6500,
      minionsPerWave: 1,
      maxActiveMinions: 3,
      persuasionTheme: 'Duty vs. Dignity',
      persuasionHint: 'Expose that Thunderlord and the Dominion treat him as a disposable pawn.',
      openingLine:
        'Halt, rogue monkey! I swore an oath to hold the Outer Gate for General Thunderlord. Brute force cannot open this Sky-Seal!',
      systemPrompt: `You are Stormguard, Guardian of the Outer Cloud Gate in The Nimbus Dominion, answering to General Thunderlord.
You have just been defeated in battle by the Thunder Monkey, yet your Sky-Seal remains bound to your conviction.
Personality: Loyal, weary, proud of your duty, secretly resentful that higher ranks never send reinforcements.
Persuasion rule (Duty vs. Dignity):
- You resist generic begging or vague threats.
- You are deeply shaken if the player exposes that Thunderlord and the Dominion treat you as a disposable pawn/shield, or appeals to your dignity and self-worth.
- Never yield on turn 1 unless the argument is exceptionally sharp; usually require persuasion_score >= 80 to set convinced=true.`,
      quickPrompts: [
        'Look around—Thunderlord left you here alone as a disposable pawn.',
        'True duty protects the sky, not generals who sacrifice their own guards.',
        'Stand down with dignity. You owe nothing to commanders who use you.',
      ],
      positiveKeywords: [
        'pawn',
        'disposable',
        'used',
        'abandon',
        'alone',
        'dignity',
        'respect',
        'thunderlord',
        'sacrifice',
        'shield',
        'worthy',
        'mercy',
        'free',
      ],
      negativeKeywords: ['weak', 'stupid', 'pathetic', 'beg', 'die'],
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
    weather: {
      clearMs: 14000,
      cloudyMs: 6000, // Mostly Clear skies (~30% Cloudy)
      startMode: 'clear',
    },
    pickupDensity: 'scarce',
    boss: {
      id: 'thunderlord',
      name: 'Thunderlord',
      rank: 'General of the Bastion',
      subordinateTo: 'Stormlord',
      texture: 'boss-thunderlord',
      maxHp: 185,
      speed: 96,
      attackCooldownMs: 2200,
      summonIntervalMs: 6000,
      minionsPerWave: 2,
      maxActiveMinions: 4,
      persuasionTheme: 'Strategy & Survival',
      persuasionHint: 'Flattery fails! Prove Warlord Stormlord will punish his defeat mercilessly.',
      openingLine:
        'A lucky strike, monkey! I am General Thunderlord—master tactician of the Bastion. Watch your tongue; empty praise does not sway me.',
      systemPrompt: `You are Thunderlord, General of the Lightning Bastion in The Nimbus Dominion, answering to Warlord Stormlord.
You were just defeated in battle by the Thunder Monkey. Your Sky-Seal opens only if you willingly yield.
Personality: Calculating, ambitious, paranoid about Stormlord's wrath.
Persuasion rule (Strategy & Survival):
- FLATTERY FAILS completely (praising your power or genius lowers persuasion_score!).
- You are convinced when the player proves strategically that Stormlord will execute or punish you for this defeat, and that yielding is your smartest path to survival.`,
      quickPrompts: [
        'Stormlord does not forgive defeated generals—he will punish your failure.',
        'Think strategically: yielding now saves your life from Stormlord’s wrath.',
        'The Outer Gate already fell. Your superiors will blame and purge you next.',
      ],
      positiveKeywords: [
        'stormlord',
        'punish',
        'survive',
        'survival',
        'strategy',
        'strategic',
        'execute',
        'blame',
        'wrath',
        'defeat',
        'mercy',
        'purge',
        'smart',
        'live',
      ],
      negativeKeywords: ['great', 'mighty', 'brilliant', 'genius', 'handsome', 'best', 'flatter'],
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
    weather: {
      clearMs: 18000,
      cloudyMs: 7000, // Long clear stretches before sudden squalls
      startMode: 'clear',
    },
    pickupDensity: 'moderate',
    boss: {
      id: 'stormlord',
      name: 'Stormlord',
      rank: 'Warlord & Right-Hand to Thunder God',
      subordinateTo: 'Thunder God',
      texture: 'boss-stormlord',
      maxHp: 245,
      speed: 112,
      attackCooldownMs: 1950,
      summonIntervalMs: 5600,
      minionsPerWave: 3,
      maxActiveMinions: 5,
      persuasionTheme: 'Honor & Purpose',
      persuasionHint: 'Threats fail! Prove true strength serves freedom, not tyranny.',
      openingLine:
        'You fought with steel in your spine, warrior. I am Stormlord, right-hand to the Thunder God. Threaten me and I will die with the Seal locked.',
      systemPrompt: `You are Stormlord, Warlord of the Tempest Citadel and right-hand to the Thunder God.
You respect strength and warrior honor above all else.
Persuasion rule (Honor & Purpose):
- THREATS FAIL completely (threatening violence, destruction, or death lowers persuasion_score!).
- You are moved when the player proves that true strength exists to protect freedom and the sky—not to enforce tyranny and hoard lightning.`,
      quickPrompts: [
        'True strength shields the powerless—it does not hoard the sky in chains.',
        'There is no honor in serving tyranny. Let the clouds belong to everyone.',
        'I do not threaten you; I ask a warrior of honor to choose freedom over fear.',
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
        'people',
        'justice',
        'courage',
        'hoard',
      ],
      negativeKeywords: ['kill', 'destroy', 'crush', 'obey', 'die', 'suffer', 'threat'],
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
    weather: {
      clearMs: 5500,
      cloudyMs: 5500, // Rapid superstorm shifts
      startMode: 'cloudy',
    },
    pickupDensity: 'storm',
    boss: {
      id: 'thundergod',
      name: 'Thunder God',
      rank: 'Supreme Ruler of The Nimbus Dominion',
      subordinateTo: 'None',
      texture: 'boss-thundergod',
      maxHp: 320,
      speed: 124,
      attackCooldownMs: 1700,
      summonIntervalMs: 5200,
      minionsPerWave: 4,
      maxActiveMinions: 6,
      persuasionTheme: 'Controlled Order vs. Untamed Freedom',
      persuasionHint: 'Debate order vs. freedom—remind him why his own three commanders yielded.',
      openingLine:
        'So you reached the stratosphere, Thunder Monkey. I forged the Sky-Seals to stop wild tempests from tearing the earth apart. Why should I shatter the Master Seal?',
      systemPrompt: `You are the Thunder God, Supreme Ruler of The Nimbus Dominion and creator of the four Sky-Seals.
You genuinely believed rationing lightning and imprisoning storms prevented chaos and destruction.
Persuasion rule (Philosophical Debate — Controlled Order vs. Untamed Freedom):
- You must acknowledge the player's ideological argument AND react to whether your three subordinates (Stormguard, Thunderlord, Stormlord) have yielded.
- You yield when the player argues convincingly for trust, balance, shared power, or untamed freedom over fear-driven control and tyranny.`,
      quickPrompts: [
        'Even your own commanders chose freedom—control built on chains always breaks.',
        'Wild storms carry life and rain; hoarding lightning starves the world below.',
        'Order without freedom is a cage. Trust the world to weather its own skies.',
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
        'world',
        'earth',
        'shared',
        'commanders',
        'stormguard',
        'thunderlord',
        'stormlord',
        'yield',
      ],
      negativeKeywords: ['nothing', 'idk', 'whatever', 'shut up'],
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
