import { registerEntity } from '@/core/Registry';
import { TEX } from '@/core/textures';
import { ArmyEnemy } from '@/entities/ArmyEnemy';
import { Boss } from '@/entities/Boss';
import { Coin } from '@/entities/Coin';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';

/**
 * v2 Entity factory registrations:
 * Legacy starter `enemy.walker` and `npc.keeper` have been purged.
 */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));
registerEntity('power.flash', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity(
  'enemy.sentry',
  (scene, spec) =>
    new ArmyEnemy(scene, spec.x, spec.y, {
      texture: TEX.sentry,
      hp: 32,
      speed: 68,
      points: 110,
    }),
);

registerEntity(
  'enemy.conduit',
  (scene, spec) =>
    new ArmyEnemy(scene, spec.x, spec.y, {
      texture: TEX.conduit,
      hp: 38,
      speed: 78,
      points: 130,
    }),
);

registerEntity(
  'enemy.ravager',
  (scene, spec) =>
    new ArmyEnemy(scene, spec.x, spec.y, {
      texture: TEX.ravager,
      hp: 44,
      speed: 86,
      points: 150,
    }),
);

registerEntity(
  'enemy.seraph',
  (scene, spec) =>
    new ArmyEnemy(scene, spec.x, spec.y, {
      texture: TEX.seraph,
      hp: 50,
      speed: 92,
      points: 180,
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
