import { TEX } from '@/core/textures';
import type { Theme, ThemeName } from '@/types';

/**
 * Visual biome themes for the 4 Sky-Seal worlds + legacy aliases.
 */
export const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
    tileTopKey: TEX.tileGrass,
    tileFillKey: TEX.tileDirt,
  },
  cave: {
    sky: 0x191a2b,
    hillFar: 0x2b2d46,
    hillNear: 0x3a3d5c,
    cloud: 0x4b4e73,
    accent: 0x8f7bd8,
    tileTopKey: TEX.tileTempestTop,
    tileFillKey: TEX.tileTempestFill,
  },
  dusk: {
    sky: 0x3b2b57,
    hillFar: 0x5b3f74,
    hillNear: 0x7c4f7e,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
    tileTopKey: TEX.tileDesertTop,
    tileFillKey: TEX.tileDesertFill,
  },
  gate: {
    sky: 0x3a5a78,
    hillFar: 0x547896,
    hillNear: 0x354f68,
    cloud: 0xdbeafe,
    accent: 0x38bdf8,
    tileTopKey: TEX.tileGateTop,
    tileFillKey: TEX.tileGateFill,
  },
  desert: {
    sky: 0x92400e,
    hillFar: 0xb45309,
    hillNear: 0x78350f,
    cloud: 0xfde68a,
    accent: 0xf59e0b,
    tileTopKey: TEX.tileDesertTop,
    tileFillKey: TEX.tileDesertFill,
  },
  tempest: {
    sky: 0x17142b,
    hillFar: 0x2e2356,
    hillNear: 0x1e183b,
    cloud: 0x6d589c,
    accent: 0xc084fc,
    tileTopKey: TEX.tileTempestTop,
    tileFillKey: TEX.tileTempestFill,
  },
  sanctum: {
    sky: 0x1e293b,
    hillFar: 0x475569,
    hillNear: 0x334155,
    cloud: 0xfef9c3,
    accent: 0xfde047,
    tileTopKey: TEX.tileSanctumTop,
    tileFillKey: TEX.tileSanctumFill,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.gate;
}
