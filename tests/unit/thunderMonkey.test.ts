import { beforeEach, describe, expect, it } from 'vitest';
import { getLevelMeta } from '@/config/levels';
import {
  CONVINCE_THRESHOLD,
  evaluateOfflinePersuasion,
  parsePersuasionJson,
} from '@/services/llmService';
import { BASE_STATS, gameState } from '@/systems/GameState';
import { WeatherCycle } from '@/systems/WeatherSystem';

describe('WeatherCycle', () => {
  it('cycles between clear and cloudy according to schedule', () => {
    const cycle = new WeatherCycle({ clearMs: 10000, cloudyMs: 5000, startMode: 'clear' });
    expect(cycle.isCloudy).toBe(false);
    expect(cycle.advance(5000)).toBe(false);
    expect(cycle.remainingMs).toBe(5000);

    expect(cycle.advance(5000)).toBe(true);
    expect(cycle.isCloudy).toBe(true);
    expect(cycle.remainingMs).toBe(5000);

    expect(cycle.advance(5000)).toBe(true);
    expect(cycle.isCloudy).toBe(false);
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
  it('parses fenced and prose-wrapped persuasion JSON cleanly', () => {
    const raw = `Here is the JSON:\n\`\`\`json\n{"boss_reply":"You speak truth.","persuasion_score":85,"convinced":true}\n\`\`\``;
    const parsed = parsePersuasionJson(raw, 40);
    expect(parsed).toEqual({
      boss_reply: 'You speak truth.',
      persuasion_score: 85,
      convinced: true,
    });
  });

  it('rejects invalid JSON and returns null', () => {
    expect(parsePersuasionJson('not json at all', 20)).toBeNull();
  });

  it('penalizes flattery for Thunderlord and rewards survival strategy', () => {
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
    expect(strategy.persuasion_score).toBeGreaterThanOrEqual(CONVINCE_THRESHOLD);
    expect(strategy.convinced).toBe(true);
  });

  it('penalizes threats for Stormlord and rewards honor/freedom arguments', () => {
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
      playerMessage: 'True warrior honor serves freedom and the people, not tyranny.',
      currentScore: 40,
      turnNumber: 2,
      maxTurns: 5,
      sealsYielded: ['stormguard', 'thunderlord'],
    });
    expect(honor.persuasion_score).toBeGreaterThanOrEqual(CONVINCE_THRESHOLD);
    expect(honor.convinced).toBe(true);
  });

  it('reacts to yielded subordinates in Thunder God philosophical debate', () => {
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
    expect(result.persuasion_score).toBeGreaterThanOrEqual(CONVINCE_THRESHOLD);
    expect(result.convinced).toBe(true);
    expect(result.source).toBe('offline');
  });
});
