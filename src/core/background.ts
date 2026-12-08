import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { Theme, ThemeName } from '@/types';

/**
 * Biome-specific parallax backdrops:
 * - gate: misty viaduct arches & silver clouds
 * - desert: sun-scorched golden dunes & giant brass lightning rods
 * - tempest: raging indigo/violet hurricane spires
 * - sanctum: celestial marble pillars & distant rotating Sky-Seal rings
 */
export function createBackground(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  themeName: ThemeName = 'gate',
): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  // Celestial body / atmospheric glow
  const sun = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.hills - 1);
  if (themeName === 'desert') {
    sun.fillStyle(0xfef08a, 0.22);
    sun.fillCircle(GAME.WIDTH - 140, 100, 95);
    sun.fillStyle(0xfde047, 0.48);
    sun.fillCircle(GAME.WIDTH - 140, 100, 52);
  } else if (themeName === 'sanctum') {
    sun.lineStyle(3, 0xfde047, 0.45);
    sun.strokeCircle(GAME.WIDTH / 2, 160, 120);
    sun.lineStyle(2, 0x38bdf8, 0.4);
    sun.strokeCircle(GAME.WIDTH / 2, 160, 88);
    sun.fillStyle(0xfef9c3, 0.25);
    sun.fillCircle(GAME.WIDTH / 2, 160, 54);
  } else if (themeName === 'tempest') {
    sun.fillStyle(0xc084fc, 0.14);
    sun.fillCircle(GAME.WIDTH - 170, 115, 86);
  } else {
    sun.fillStyle(0xe0f2fe, 0.18);
    sun.fillCircle(GAME.WIDTH - 150, 105, 76);
    sun.fillStyle(0xffffff, 0.32);
    sun.fillCircle(GAME.WIDTH - 150, 105, 44);
  }

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);

  if (themeName === 'desert') {
    // Sweeping sand dunes + brass lightning rods in the distance
    for (let x = -80; x < farWidth + 200; x += 220) {
      far.fillEllipse(x, GAME.HEIGHT - 20, 400, 210);
      far.fillStyle(0xd97706, 0.7);
      far.fillRect(x + 60, 120, 8, 280);
      far.fillCircle(x + 64, 116, 9);
      far.fillStyle(theme.hillFar, 1);
    }
  } else if (themeName === 'sanctum') {
    // Radiant marble pillars
    for (let x = 20; x < farWidth + 200; x += 180) {
      far.fillRect(x, 80, 34, GAME.HEIGHT - 80);
      far.fillStyle(0xfef08a, 0.35);
      far.fillRect(x - 6, 74, 46, 12);
      far.fillStyle(theme.hillFar, 1);
    }
  } else if (themeName === 'tempest') {
    // Jagged dark storm spires
    for (let x = -40; x < farWidth + 200; x += 170) {
      far.fillTriangle(x, GAME.HEIGHT, x + 85, 175, x + 170, GAME.HEIGHT);
    }
  } else {
    // Mist-shrouded viaduct arches
    for (let x = -60; x < farWidth + 200; x += 180) {
      far.fillEllipse(x, GAME.HEIGHT - 16, 320, 220);
      far.fillRect(x + 40, 220, 24, 240);
    }
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add.graphics().setScrollFactor(0.45).setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 10, 420, 210);
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, themeName === 'desert' ? 0.35 : 0.72);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 250) {
    const y = 72 + ((seed = (seed * 7 + 5) % 11) / 11) * 100;
    clouds.fillEllipse(x, y, 150, 32);
    clouds.fillEllipse(x + 50, y - 12, 100, 28);
  }
}
