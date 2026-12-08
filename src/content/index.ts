import { registerEntity } from '@/core/Registry';
import { ArmyEnemy } from '@/entities/ArmyEnemy';
import { Boss } from '@/entities/Boss';
import { Coin } from '@/entities/Coin';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';

/**
 * Entity factory registrations used by level JSON.
 *
 * - `coin` / `power.flash`: Power Flash lightning pickup (+1 Power Energy)
 * - `enemy.army` / `enemy.walker`: Nimbus Dominion soldier minion
 * - `boss`: Stage Commander Boss (Stormguard, Thunderlord, Stormlord, Thunder God)
 * - `goal`: Sky-Seal Shrine
 */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));
registerEntity('power.flash', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new ArmyEnemy(scene, spec.x, spec.y));
registerEntity(
  'enemy.army',
  (scene, spec) =>
    new ArmyEnemy(scene, spec.x, spec.y, {
      hp: typeof spec.hp === 'number' ? spec.hp : undefined,
      speed: typeof spec.speed === 'number' ? spec.speed : undefined,
    }),
);

registerEntity('boss', (scene, spec) => {
  const boss = new Boss(scene, spec.x, spec.y);
  scene.registerBoss(boss);
  return boss;
});

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Lore Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});
