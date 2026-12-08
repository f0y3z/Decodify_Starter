import Phaser from 'phaser';
import { TEX } from '@/core/textures';
import type { PlayerSpec } from '@/content/player';

/**
 * Registers player, 4 biome minion, and 4 boss animations.
 */
export function registerAnimations(scene: Phaser.Scene, spec: PlayerSpec): void {
  const frames = (indices: number[]) => indices.map((frame) => ({ key: spec.texture, frame }));

  create(scene, 'player-idle', frames(spec.anims.idle), 3, -1);
  create(scene, 'player-run', frames(spec.anims.run), spec.runFrameRate, -1);
  create(scene, 'player-jump', frames(spec.anims.jump), 1, 0);
  create(scene, 'player-fall', frames(spec.anims.fall), 1, 0);
  create(scene, 'player-hurt', frames(spec.anims.hurt), 1, 0);

  for (const key of [TEX.sentry, TEX.conduit, TEX.ravager, TEX.seraph]) {
    create(
      scene,
      `${key}-move`,
      [
        { key, frame: 0 },
        { key, frame: 1 },
      ],
      6,
      -1,
    );
    create(scene, `${key}-attack`, [{ key, frame: 2 }], 1, 0);
    create(scene, `${key}-hurt`, [{ key, frame: 3 }], 1, 0);
  }

  for (const key of [
    TEX.bossStormguard,
    TEX.bossThunderlord,
    TEX.bossStormlord,
    TEX.bossThundergod,
  ]) {
    create(scene, `${key}-idle`, [{ key, frame: 0 }], 2, -1);
    create(
      scene,
      `${key}-move`,
      [
        { key, frame: 0 },
        { key, frame: 1 },
      ],
      5,
      -1,
    );
    create(scene, `${key}-telegraph`, [{ key, frame: 2 }], 1, 0);
    create(scene, `${key}-attack`, [{ key, frame: 3 }], 1, 0);
    create(scene, `${key}-hurt`, [{ key, frame: 4 }], 1, 0);
    create(scene, `${key}-kneel`, [{ key, frame: 5 }], 1, 0);
  }
}

function create(
  scene: Phaser.Scene,
  key: string,
  frames: Phaser.Types.Animations.AnimationFrame[],
  frameRate: number,
  repeat: number,
): void {
  if (scene.anims.exists(key)) return;
  scene.anims.create({ key, frames, frameRate, repeat });
}
