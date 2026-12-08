import { beforeEach, describe, expect, it } from 'vitest';
import { getLevelMeta } from '@/config/levels';
import {
  evaluateOfflinePersuasion,
  parsePersuasionJson,
} from '@/services/llmService';
import { BASE_STATS, gameState } from '@/systems/GameState';
import { WeatherCycle } from '@/systems/WeatherSystem';

describe('WeatherCycle', () => {
  it('cycles clear -> 2s gathering telegraph -> cloudy -> clear, and supports forceClear lock', () => {
    const cycle = new WeatherCycle({
      clearMs: 10000,
      cloudyMs: 5000,
      gatheringMs: 2000,
      startMode: 'clear',
    });
    expect(cycle.mode).toBe('clear');
    expect(cycle.isCloudy).toBe(false);
    expect(cycle.advance(4000)).toBe(false);
    expect(cycle.remainingMs).toBe(4000);

    // After 8000ms total clear, enters 2000ms gathering telegraph
    expect(cycle.advance(4000)).toBe(true);
    expect(cycle.mode).toBe('gathering');
    expect(cycle.isGathering).toBe(true);
    expect(cycle.isCloudy).toBe(false);
    expect(cycle.remainingMs).toBe(2000);

    // After 2000ms gathering, enters cloudy
    expect(cycle.advance(2000)).toBe(true);
    expect(cycle.mode).toBe('cloudy');
    expect(cycle.isCloudy).toBe(true);
    expect(cycle.remainingMs).toBe(5000);

    // Thunder God Sky-Seal Mandate overrides cloudy into locked_clear
    cycle.forceClear(3000);
    expect(cycle.isLockedClear).toBe(true);
    expect(cycle.isCloudy).toBe(false);
    expect(cycle.advance(3000)).toBe(true);
    expect(cycle.isLockedClear).toBe(false);
    expect(cycle.mode).toBe('clear');
  });
});

describe('GameState Seal Blessings', () => {
  beforeEach(() => {
    gameState.reset();
  });

  it('applies permanent Max HP, Max Power, and Power/Kill upgrades idempotently', () => {
    expect(gameState.maxHp).toBe(BASE_STATS.maxHp);
    expect(gameState.maxPower).toBe(BASE_STATS.maxPower);
    expect(gameState.powerPerKill).toBe(BASE_STATS.powerPerKill);

    const l1 = getLevelMeta('1-1').boss;
    expect(gameState.grantSeal(l1.id, l1.reward)).toBe(true);
    expect(gameState.maxHp).toBe(BASE_STATS.maxHp + 25);

    // Re-granting the same seal does not double-stack stats
    expect(gameState.grantSeal(l1.id, l1.reward)).toBe(false);
    expect(gameState.maxHp).toBe(BASE_STATS.maxHp + 25);

    const l2 = getLevelMeta('1-2').boss;
    gameState.grantSeal(l2.id, l2.reward);
    expect(gameState.maxHp).toBe(BASE_STATS.maxHp + 55);
    expect(gameState.maxPower).toBe(BASE_STATS.maxPower + 3);

    const l3 = getLevelMeta('1-3').boss;
    gameState.grantSeal(l3.id, l3.reward);
    expect(gameState.maxHp).toBe(BASE_STATS.maxHp + 90);
    expect(gameState.powerPerKill).toBe(BASE_STATS.powerPerKill + 1);
  });
});

describe('llmService JSON parsing & offline fallback', () => {
  it('parses fenced and prose-wrapped persuasion JSON cleanly with boss threshold', () => {
    const raw = `Here is the JSON:\n\`\`\`json\n{"boss_reply":"You speak truth.","persuasion_score":65,"convinced":false}\n\`\`\``;
    const parsedL1 = parsePersuasionJson(raw, 40, getLevelMeta('1-1').boss.persuasionThreshold);
    expect(parsedL1).toEqual({
      boss_reply: 'You speak truth.',
      persuasion_score: 65,
      convinced: true,
    });

    const parsedL4 = parsePersuasionJson(raw, 40, getLevelMeta('1-4').boss.persuasionThreshold);
    expect(parsedL4).toEqual({
      boss_reply: 'You speak truth.',
      persuasion_score: 65,
      convinced: false,
    });
  });

  it('rejects invalid JSON and returns null', () => {
    expect(parsePersuasionJson('not json at all', 20)).toBeNull();
  });

  it('penalizes flattery for Thunderlord and rewards survival strategy (threshold 70)', () => {
    const boss = getLevelMeta('1-2').boss;
    const flattery = evaluateOfflinePersuasion({
      boss,
      history: [],
      playerMessage: 'You are so great and mighty, a brilliant genius!',
      currentScore: 30,
      turnNumber: 1,
      maxTurns: 5,
      sealsYielded: ['stormguard'],
    });
    expect(flattery.persuasion_score).toBeLessThan(30);
    expect(flattery.convinced).toBe(false);

    const strategy = evaluateOfflinePersuasion({
      boss,
      history: [],
      playerMessage: 'Stormlord will punish your defeat. Yielding is your smartest survival strategy.',
      currentScore: 40,
      turnNumber: 2,
      maxTurns: 5,
      sealsYielded: ['stormguard'],
    });
    expect(strategy.persuasion_score).toBeGreaterThanOrEqual(boss.persuasionThreshold);
    expect(strategy.convinced).toBe(true);
  });

  it('penalizes threats for Stormlord and rewards honor/freedom arguments (threshold 75)', () => {
    const boss = getLevelMeta('1-3').boss;
    const threat = evaluateOfflinePersuasion({
      boss,
      history: [],
      playerMessage: 'I will destroy and crush you if you do not obey!',
      currentScore: 30,
      turnNumber: 1,
      maxTurns: 5,
      sealsYielded: ['stormguard', 'thunderlord'],
    });
    expect(threat.persuasion_score).toBeLessThan(30);

    const honor = evaluateOfflinePersuasion({
      boss,
      history: [],
      playerMessage: 'True warrior honor serves freedom and living life, not tyranny.',
      currentScore: 40,
      turnNumber: 2,
      maxTurns: 5,
      sealsYielded: ['stormguard', 'thunderlord'],
    });
    expect(honor.persuasion_score).toBeGreaterThanOrEqual(boss.persuasionThreshold);
    expect(honor.convinced).toBe(true);
  });

  it('reacts to yielded subordinates in Thunder God philosophical debate (threshold 85)', () => {
    const boss = getLevelMeta('1-4').boss;
    const result = evaluateOfflinePersuasion({
      boss,
      history: [],
      playerMessage:
        'All your commanders yielded. Control built on chains and fear cannot match freedom and trust.',
      currentScore: 35,
      turnNumber: 1,
      maxTurns: 5,
      sealsYielded: ['stormguard', 'thunderlord', 'stormlord'],
    });
    expect(result.persuasion_score).toBeGreaterThanOrEqual(boss.persuasionThreshold);
    expect(result.convinced).toBe(true);
    expect(result.source).toBe('offline');
  });
});
