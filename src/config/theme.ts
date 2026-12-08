import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes. A level picks one with `"theme": "bastion"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 */
export const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
  },
  cave: {
    sky: 0x191a2b,
    hillFar: 0x2b2d46,
    hillNear: 0x3a3d5c,
    cloud: 0x4b4e73,
    accent: 0x8f7bd8,
  },
  dusk: {
    sky: 0x3b2b57,
    hillFar: 0x5b3f74,
    hillNear: 0x7c4f7e,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
  },
  gate: {
    sky: 0x2a547e,
    hillFar: 0x416d96,
    hillNear: 0x294866,
    cloud: 0xdbeeff,
    accent: 0x48cae4,
  },
  bastion: {
    sky: 0x2c2448,
    hillFar: 0x433568,
    hillNear: 0x2a2042,
    cloud: 0xb8a8e6,
    accent: 0xf4a261,
  },
  citadel: {
    sky: 0x182b3a,
    hillFar: 0x25445b,
    hillNear: 0x172b3d,
    cloud: 0x8fb8d6,
    accent: 0xffb703,
  },
  throne: {
    sky: 0x140f24,
    hillFar: 0x2a1b4a,
    hillNear: 0x1d1136,
    cloud: 0x9d7ce8,
    accent: 0x00f5d4,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.gate;
}
