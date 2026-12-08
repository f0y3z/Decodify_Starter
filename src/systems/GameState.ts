import { LEVEL_META } from '@/config/levels';
import { bus } from '@/core/EventBus';
import type { BossId, SealReward } from '@/types';

export const BASE_STATS = {
  maxHp: 100,
  maxPower: 10,
  powerPerKill: 1,
  startingPower: 4,
  lives: 3,
} as const;

/**
 * Persistent run state across levels & scene restarts:
 * Thunder Monkey's HP, Power Flash capacity, kill absorption rate,
 * yielded Sky-Seals, plus score and pickups.
 */
class GameState {
  lives: number = BASE_STATS.lives;
  coins = 0;
  score = 0;
  levelCoins = 0;
  currentLevelId = '';

  maxHp: number = BASE_STATS.maxHp;
  hp: number = BASE_STATS.maxHp;
  maxPower: number = BASE_STATS.maxPower;
  power: number = BASE_STATS.startingPower;
  powerPerKill: number = BASE_STATS.powerPerKill;

  sealsYielded: BossId[] = [];
  lastSealReward: string | null = null;

  startRun(levelId: string): void {
    this.lives = BASE_STATS.lives;
    this.coins = 0;
    this.score = 0;
    this.recomputeStatsFromSeals();
    this.hp = this.maxHp;
    this.power = Math.min(this.maxPower, BASE_STATS.startingPower);
    this.startLevel(levelId);
  }

  /** Entering a new level keeps Seal Blessings & score, restores HP, and resets per-level counters. */
  startLevel(levelId: string): void {
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.recomputeStatsFromSeals();
    this.hp = this.maxHp;
    this.power = Math.min(this.maxPower, Math.max(this.power, BASE_STATS.startingPower));
    bus.emit('hp:changed', { hp: this.hp, maxHp: this.maxHp });
    bus.emit('power:changed', {
      power: this.power,
      maxPower: this.maxPower,
      perKill: this.powerPerKill,
    });
  }

  /** Recompute permanent upgrades idempotently from yielded Sky-Seals. */
  recomputeStatsFromSeals(): void {
    let maxHp: number = BASE_STATS.maxHp;
    let maxPower: number = BASE_STATS.maxPower;
    let powerPerKill: number = BASE_STATS.powerPerKill;

    for (const meta of Object.values(LEVEL_META)) {
      if (this.sealsYielded.includes(meta.boss.id)) {
        maxHp += meta.boss.reward.maxHpBonus;
        maxPower += meta.boss.reward.maxPowerBonus;
        powerPerKill += meta.boss.reward.killPowerBonus;
      }
    }

    this.maxHp = maxHp;
    this.maxPower = maxPower;
    this.powerPerKill = powerPerKill;
  }

  /** Apply a boss's Seal Blessing permanently for the rest of the run. */
  grantSeal(bossId: BossId, reward: SealReward): boolean {
    const alreadyHad = this.sealsYielded.includes(bossId);
    if (!alreadyHad) {
      this.sealsYielded.push(bossId);
    }
    this.recomputeStatsFromSeals();
    this.hp = this.maxHp;
    this.power = Math.min(this.maxPower, Math.max(this.power, BASE_STATS.startingPower));
    this.lastSealReward = reward.label;

    bus.emit('seals:changed', { sealsYielded: [...this.sealsYielded] });
    bus.emit('hp:changed', { hp: this.hp, maxHp: this.maxHp });
    bus.emit('power:changed', {
      power: this.power,
      maxPower: this.maxPower,
      perKill: this.powerPerKill,
    });

    return !alreadyHad;
  }

  /** Collect a Power Flash crystal (+1 energy & score). */
  addPowerFlash(amount = 1): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.gainPower(amount);
    this.addScore(15);
    bus.emit('coins:changed', { coins: this.coins });
  }

  /** Backward-compatible alias for coin pickups. */
  addCoin(): void {
    this.addPowerFlash(1);
  }

  gainPower(amount: number): void {
    const next = Math.min(this.maxPower, this.power + amount);
    if (next !== this.power) {
      this.power = next;
      bus.emit('power:changed', {
        power: this.power,
        maxPower: this.maxPower,
        perKill: this.powerPerKill,
      });
    }
  }

  spendPower(cost: number): boolean {
    if (this.power < cost) return false;
    this.power -= cost;
    bus.emit('power:changed', {
      power: this.power,
      maxPower: this.maxPower,
      perKill: this.powerPerKill,
    });
    return true;
  }

  healHp(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
    bus.emit('hp:changed', { hp: this.hp, maxHp: this.maxHp });
  }

  damageHp(amount: number): boolean {
    this.hp = Math.max(0, this.hp - amount);
    bus.emit('hp:changed', { hp: this.hp, maxHp: this.maxHp });
    return this.hp > 0;
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = BASE_STATS.lives;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.currentLevelId = '';
    this.sealsYielded = [];
    this.lastSealReward = null;
    this.recomputeStatsFromSeals();
    this.hp = this.maxHp;
    this.power = BASE_STATS.startingPower;
  }
}

export const gameState = new GameState();
