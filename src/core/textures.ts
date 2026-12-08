import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';

/**
 * Procedural pixel-art generator for Decodify: Thunder Monkey v2.
 * All legacy starter robot/walker/npc sprites are purged in favor of
 * biome-specific Dominion troopers, 4 distinct 64x64 Boss spritesheets,
 * biome tiles, and high-impact storm VFX.
 */

export const TEX = {
  hero: 'hero',
  sentry: 'enemy-sentry',
  conduit: 'enemy-conduit',
  ravager: 'enemy-ravager',
  seraph: 'enemy-seraph',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileGateTop: 'tile-gate-top',
  tileGateFill: 'tile-gate-fill',
  tileDesertTop: 'tile-desert-top',
  tileDesertFill: 'tile-desert-fill',
  tileTempestTop: 'tile-tempest-top',
  tileTempestFill: 'tile-tempest-fill',
  tileSanctumTop: 'tile-sanctum-top',
  tileSanctumFill: 'tile-sanctum-fill',
  tileOneway: 'tile-oneway',
  lightningBolt: 'lightning-bolt',
  hammerArc: 'hammer-arc',
  orb: 'storm-orb',
  copperArc: 'copper-arc',
  cloudPuff: 'cloud-puff',
  barrier: 'arena-barrier',
  runeWarning: 'rune-warning',
  bossStormguard: 'boss-stormguard',
  bossThunderlord: 'boss-thunderlord',
  bossStormlord: 'boss-stormlord',
  bossThundergod: 'boss-thundergod',
} as const;

export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;
export const MINION_FRAME_SIZE = 32;
export const MINION_FRAME_COUNT = 4;
export const BOSS_FRAME_SIZE = 64;
export const BOSS_FRAME_COUNT = 6;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ biome tiles */

function drawStoneTile(
  ctx: Ctx,
  base: string,
  speck: string,
  topCap?: string,
  topHighlight?: string,
): void {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 32, 32);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(11);
  ctx.fillStyle = speck;
  for (let i = 0; i < 10; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 8 + Math.floor(rand() * 22), 4, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);

  if (topCap && topHighlight) {
    ctx.fillStyle = topCap;
    ctx.fillRect(0, 0, 32, 8);
    ctx.fillStyle = topHighlight;
    ctx.fillRect(0, 0, 32, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 8, 32, 2);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(4, 9, 6, 2);
  ctx.fillRect(22, 9, 6, 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(0, 14, 32, 2);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#334155';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 11);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#334155';
  ctx.fillRect(3, 27, 26, 5);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  ctx.fillStyle = '#eab308';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#334155';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = '#38bdf8';
  [12, 48, 84].forEach((x) => {
    circle(ctx, x, 11, 2.5);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- pickups & goal */

function drawCoin(ctx: Ctx): void {
  // Power Flash: crystallized living lightning spark
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
  ctx.fill();
  circle(ctx, 12, 12, 7.5);
  ctx.fillStyle = '#0284c7';
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(13, 4);
  ctx.lineTo(7, 13);
  ctx.lineTo(11.5, 13);
  ctx.lineTo(10, 20);
  ctx.lineTo(17, 10.5);
  ctx.lineTo(12.5, 10.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawGoal(ctx: Ctx): void {
  // Sky-Seal Shrine Monolith
  ctx.clearRect(0, 0, 32, 96);
  ctx.fillStyle = '#334155';
  rounded(ctx, 9, 28, 14, 68, 3);
  ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.fillRect(11, 30, 4, 64);
  ctx.fillStyle = '#1e293b';
  rounded(ctx, 4, 86, 24, 10, 2);
  ctx.fill();
  circle(ctx, 16, 18, 12);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.stroke();
  circle(ctx, 16, 18, 7);
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(15, 11, 2, 14);
  ctx.fillRect(9, 17, 14, 2);
}

/* ------------------------------------------------------------------- 4 Minion Spritesheets (128x32) */

interface MinionPalette {
  armor: string;
  trim: string;
  visor: string;
  cape?: string;
  weapon: 'spear' | 'rod' | 'blades' | 'halberd';
}

function drawMinionSheet(ctx: Ctx, p: MinionPalette): void {
  ctx.clearRect(0, 0, MINION_FRAME_SIZE * MINION_FRAME_COUNT, MINION_FRAME_SIZE);

  for (let frame = 0; frame < MINION_FRAME_COUNT; frame++) {
    const ox = frame * MINION_FRAME_SIZE;
    const step = frame === 1 ? -2 : frame === 0 ? 1 : 0;
    const attack = frame === 2;
    const hurt = frame === 3;
    const bob = frame === 1 ? 1 : 0;

    // Optional cape/wings
    if (p.cape) {
      ctx.fillStyle = p.cape;
      rounded(ctx, ox + 4, 11 + bob, 8, 13, 3);
      ctx.fill();
    }

    // Boots
    ctx.fillStyle = '#0f172a';
    rounded(ctx, ox + 7 + step, 26, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - step, 26, 6, 4, 2);
    ctx.fill();

    // Armor torso
    ctx.fillStyle = hurt ? '#f87171' : p.armor;
    rounded(ctx, ox + 8, 10 + bob, 16, 17, 5);
    ctx.fill();

    // Shoulder / Helm trim
    ctx.fillStyle = p.trim;
    rounded(ctx, ox + 6, 7 + bob, 20, 9, 4);
    ctx.fill();

    // Visor
    ctx.fillStyle = '#0f172a';
    rounded(ctx, ox + 10, 11 + bob, 13, 5, 2);
    ctx.fill();
    ctx.fillStyle = hurt ? '#ffffff' : p.visor;
    ctx.fillRect(ox + 12, 13 + bob, 4, 2);
    ctx.fillRect(ox + 18, 13 + bob, 4, 2);

    // Distinct Weapon per Biome Trooper
    const wx = attack ? ox + 24 : ox + 22;
    const wy = attack ? 12 : 14 + bob;
    if (p.weapon === 'spear') {
      // Level 1 Gate Sentry: bronze spear
      ctx.fillStyle = '#78350f';
      ctx.fillRect(wx, wy - 7, 2, 18);
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(wx + 1, wy - 12);
      ctx.lineTo(wx - 2, wy - 6);
      ctx.lineTo(wx + 4, wy - 6);
      ctx.closePath();
      ctx.fill();
    } else if (p.weapon === 'rod') {
      // Level 2 Copper Conduit: electrified copper rod
      ctx.fillStyle = '#b45309';
      ctx.fillRect(wx, wy - 5, 3, 15);
      circle(ctx, wx + 1.5, wy - 6, 3.5);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
    } else if (p.weapon === 'blades') {
      // Level 3 Tempest Ravager: jagged wind-blades
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.moveTo(wx, wy - 4);
      ctx.lineTo(wx + 7, wy - 9);
      ctx.lineTo(wx + 3, wy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(ox + 6, wy);
      ctx.lineTo(ox + 1, wy - 6);
      ctx.lineTo(ox + 7, wy + 5);
      ctx.closePath();
      ctx.fill();
    } else {
      // Level 4 Seraphic Guard: celestial wings + lightning halberd
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 3, 8 + bob, 4, 8);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(wx, wy - 8, 2, 20);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(wx - 2, wy - 9, 6, 5);
    }
  }
}

/* ------------------------------------------------------------------- Hero: Thunder Monkey */

function drawHero(ctx: Ctx): void {
  const ink = '#241a12';
  const fur = '#c97a2b';
  const furLight = '#f4b860';
  const face = '#fde6c4';
  const headband = '#38bdf8';
  const belt = '#eab308';
  const boot = '#1e293b';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 2;

    if (isRun) {
      const swing = [0, 2, 0, -2][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -6 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6) {
      offA = -8;
      offB = 4;
    } else if (hurt) {
      footA = 25;
      footB = 25;
      offA = -8;
      offB = 4;
    }

    ctx.strokeStyle = fur;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ox + 8, 22 + bob);
    ctx.quadraticCurveTo(ox + 2, 18 + bob, ox + 4, 12 + bob);
    ctx.stroke();

    ctx.fillStyle = fur;
    circle(ctx, ox + 7.5, 11 + bob, 3.2);
    ctx.fill();
    circle(ctx, ox + 23.5, 11 + bob, 3.2);
    ctx.fill();
    ctx.fillStyle = face;
    circle(ctx, ox + 7.5, 11 + bob, 1.6);
    ctx.fill();
    circle(ctx, ox + 23.5, 11 + bob, 1.6);
    ctx.fill();

    ctx.fillStyle = boot;
    rounded(ctx, ox + 15 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 15 + offB, footB, 6, 4, 2);
    ctx.fill();

    ctx.fillStyle = fur;
    rounded(ctx, ox + 8, 6 + bob, 15, 21, 7);
    ctx.fill();
    ctx.fillStyle = furLight;
    rounded(ctx, ox + 11, 17 + bob, 9, 8, 4);
    ctx.fill();

    ctx.fillStyle = face;
    rounded(ctx, ox + 10, 9.5 + bob, 12, 7.5, 3.5);
    ctx.fill();

    ctx.fillStyle = headband;
    rounded(ctx, ox + 8, 6.5 + bob, 15, 3.5, 1.5);
    ctx.fill();
    ctx.fillRect(ox + 3, 7 + bob, 5, 2.5);

    ctx.fillStyle = belt;
    ctx.fillRect(ox + 9, 18 + bob, 13, 2.5);

    if (hurt) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      [13, 19].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(ox + x - 1.5, 11 + bob);
        ctx.lineTo(ox + x + 1.5, 14 + bob);
        ctx.moveTo(ox + x + 1.5, 11 + bob);
        ctx.lineTo(ox + x - 1.5, 14 + bob);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = ink;
      circle(ctx, ox + 13.5, 12.8 + bob, 1.5);
      ctx.fill();
      circle(ctx, ox + 19.5, 12.8 + bob, 1.5);
      ctx.fill();
    }

    const hx = ox + 22;
    const hy = index === 5 ? 10 + bob : 14 + bob;
    ctx.fillStyle = '#78350f';
    ctx.fillRect(hx + 2, hy, 2, 10);
    ctx.fillStyle = '#475569';
    rounded(ctx, hx - 1, hy - 4, 8, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(hx, hy - 2, 6, 2);

    ctx.strokeStyle = 'rgba(36, 26, 18, 0.55)';
    ctx.lineWidth = 1;
    rounded(ctx, ox + 8, 6 + bob, 15, 21, 7);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/* ------------------------------------------------------------------- 4 Distinct 64x64 Boss Sheets (384x64) */
// Frame order: 0 idle | 1 move | 2 telegraph | 3 attack | 4 hurt | 5 kneel/defeat

function drawStormguardSheet(ctx: Ctx): void {
  ctx.clearRect(0, 0, BOSS_FRAME_SIZE * BOSS_FRAME_COUNT, BOSS_FRAME_SIZE);
  for (let f = 0; f < BOSS_FRAME_COUNT; f++) {
    const ox = f * BOSS_FRAME_SIZE;
    const kneel = f === 5;
    const dy = kneel ? 12 : f === 1 ? -2 : 0;
    const telegraph = f === 2;
    const attack = f === 3;
    const hurt = f === 4;

    // Heavy slate boots
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ox + 18, 52, 11, 10);
    ctx.fillRect(ox + 34, 52, 11, 10);

    // Broad cloud-slate plate torso
    ctx.fillStyle = hurt ? '#f87171' : '#475569';
    rounded(ctx, ox + 15, 16 + dy, 34, kneel ? 28 : 38, 8);
    ctx.fill();

    // Weathered stone pauldrons
    ctx.fillStyle = '#64748b';
    rounded(ctx, ox + 8, 17 + dy, 13, 16, 5);
    ctx.fill();
    rounded(ctx, ox + 43, 17 + dy, 13, 16, 5);
    ctx.fill();

    // Horned helm + storm visor
    ctx.fillStyle = '#334155';
    rounded(ctx, ox + 21, 8 + dy, 22, 14, 5);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(ox + 21, 12 + dy);
    ctx.lineTo(ox + 13, 3 + dy);
    ctx.lineTo(ox + 24, 9 + dy);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox + 43, 12 + dy);
    ctx.lineTo(ox + 51, 3 + dy);
    ctx.lineTo(ox + 40, 9 + dy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = telegraph ? '#fbbf24' : '#38bdf8';
    ctx.fillRect(ox + 25, 14 + dy, 6, 3);
    ctx.fillRect(ox + 34, 14 + dy, 6, 3);

    // Storm-Halberd (back hand)
    ctx.fillStyle = '#78350f';
    ctx.fillRect(ox + 49, 6 + dy, 3, 40);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox + 46, 4 + dy, 9, 8);

    // Massive Tower Shield (front)
    const sx = attack ? ox + 5 : ox + 8;
    ctx.fillStyle = telegraph ? '#f59e0b' : '#334155';
    rounded(ctx, sx, 20 + dy, 16, 32, 3);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx + 2, 22 + dy, 12, 28);
  }
}

function drawThunderlordSheet(ctx: Ctx): void {
  ctx.clearRect(0, 0, BOSS_FRAME_SIZE * BOSS_FRAME_COUNT, BOSS_FRAME_SIZE);
  for (let f = 0; f < BOSS_FRAME_COUNT; f++) {
    const ox = f * BOSS_FRAME_SIZE;
    const kneel = f === 5;
    const dy = kneel ? 12 : f === 1 ? -2 : 0;
    const telegraph = f === 2;
    const attack = f === 3;
    const hurt = f === 4;

    // Flowing crimson cape
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.moveTo(ox + 22, 16 + dy);
    ctx.lineTo(ox + 54, 24 + dy);
    ctx.lineTo(ox + 50, 56);
    ctx.lineTo(ox + 20, 52);
    ctx.closePath();
    ctx.fill();

    // Boots
    ctx.fillStyle = '#451a03';
    ctx.fillRect(ox + 22, 52, 8, 10);
    ctx.fillRect(ox + 34, 52, 8, 10);

    // Sleek brass-and-gold aristocratic armor
    ctx.fillStyle = hurt ? '#fca5a5' : '#d97706';
    rounded(ctx, ox + 19, 16 + dy, 26, kneel ? 28 : 36, 7);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(ox + 23, 22 + dy, 18, 5);

    // Spiked war-crest helm
    ctx.fillStyle = '#b45309';
    rounded(ctx, ox + 23, 8 + dy, 18, 13, 5);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(ox + 32, 1 + dy);
    ctx.lineTo(ox + 27, 10 + dy);
    ctx.lineTo(ox + 37, 10 + dy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = telegraph ? '#ffffff' : '#38bdf8';
    ctx.fillRect(ox + 26, 14 + dy, 4, 2.5);
    ctx.fillRect(ox + 33, 14 + dy, 4, 2.5);

    // Dual conductor-blades
    ctx.fillStyle = '#fef08a';
    const reach = attack ? 12 : 4;
    ctx.fillRect(ox + 8 - reach * 0.4, 26 + dy, 14, 3);
    ctx.fillRect(ox + 42 + reach * 0.4, 26 + dy, 14, 3);
  }
}

function drawStormlordSheet(ctx: Ctx): void {
  ctx.clearRect(0, 0, BOSS_FRAME_SIZE * BOSS_FRAME_COUNT, BOSS_FRAME_SIZE);
  for (let f = 0; f < BOSS_FRAME_COUNT; f++) {
    const ox = f * BOSS_FRAME_SIZE;
    const kneel = f === 5;
    const dy = kneel ? 12 : f === 1 ? -2 : 0;
    const telegraph = f === 2;
    const attack = f === 3;
    const hurt = f === 4;

    // Massive dark hurricane pelts
    ctx.fillStyle = '#312e81';
    rounded(ctx, ox + 10, 14 + dy, 44, 24, 10);
    ctx.fill();

    // Boots
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ox + 18, 52, 11, 10);
    ctx.fillRect(ox + 36, 52, 11, 10);

    // Muscular storm-chieftain torso with crackling violet scars
    ctx.fillStyle = hurt ? '#f87171' : '#1e1b4b';
    rounded(ctx, ox + 16, 18 + dy, 32, kneel ? 26 : 36, 8);
    ctx.fill();
    ctx.strokeStyle = telegraph ? '#fef08a' : '#c084fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox + 22, 24 + dy);
    ctx.lineTo(ox + 30, 32 + dy);
    ctx.lineTo(ox + 25, 40 + dy);
    ctx.stroke();

    // Warlord horned mask
    ctx.fillStyle = '#1e293b';
    rounded(ctx, ox + 22, 8 + dy, 20, 13, 5);
    ctx.fill();
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(ox + 26, 13 + dy, 5, 3);
    ctx.fillRect(ox + 34, 13 + dy, 5, 3);

    // Jagged twin-headed storm-axe
    const ax = attack ? ox + 5 : ox + 46;
    ctx.fillStyle = '#475569';
    ctx.fillRect(ax + 4, 8 + dy, 3, 42);
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.moveTo(ax, 10 + dy);
    ctx.lineTo(ax - 7, 18 + dy);
    ctx.lineTo(ax + 12, 22 + dy);
    ctx.lineTo(ax + 16, 10 + dy);
    ctx.closePath();
    ctx.fill();
  }
}

function drawThunderGodSheet(ctx: Ctx): void {
  ctx.clearRect(0, 0, BOSS_FRAME_SIZE * BOSS_FRAME_COUNT, BOSS_FRAME_SIZE);
  for (let f = 0; f < BOSS_FRAME_COUNT; f++) {
    const ox = f * BOSS_FRAME_SIZE;
    const kneel = f === 5;
    const hover = kneel ? 10 : f === 1 ? -4 : -2;
    const telegraph = f === 2;
    const hurt = f === 4;

    // Rotating Sky-Seal Halo Rings behind head
    ctx.strokeStyle = kneel ? '#94a3b8' : '#fde047';
    ctx.lineWidth = 2.5;
    circle(ctx, ox + 32, 22 + hover, 20);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    circle(ctx, ox + 32, 22 + hover, 15);
    ctx.stroke();

    // White-and-gold stratospheric flowing robes
    ctx.fillStyle = hurt ? '#fecaca' : '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(ox + 20, 18 + hover);
    ctx.lineTo(ox + 44, 18 + hover);
    ctx.lineTo(ox + 50, 56 + (kneel ? 4 : 0));
    ctx.lineTo(ox + 14, 56 + (kneel ? 4 : 0));
    ctx.closePath();
    ctx.fill();

    // Gold sash & shoulder crest
    ctx.fillStyle = '#eab308';
    rounded(ctx, ox + 17, 17 + hover, 30, 8, 4);
    ctx.fill();
    ctx.fillRect(ox + 29, 24 + hover, 6, 26);

    // Celestial head + radiant eyes
    ctx.fillStyle = '#e2e8f0';
    circle(ctx, ox + 32, 12 + hover, 7);
    ctx.fill();
    ctx.fillStyle = telegraph ? '#ffffff' : '#38bdf8';
    ctx.fillRect(ox + 28, 11 + hover, 3, 2);
    ctx.fillRect(ox + 34, 11 + hover, 3, 2);

    // Master Lightning Scepter
    ctx.fillStyle = '#eab308';
    ctx.fillRect(ox + 50, 6 + hover, 3, 44);
    circle(ctx, ox + 51.5, 6 + hover, 5);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
  }
}

/* ------------------------------------------------------------------- VFX */

function drawLightningBolt(ctx: Ctx): void {
  ctx.clearRect(0, 0, 28, 220);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.fillRect(6, 0, 16, 220);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(7, 50);
  ctx.lineTo(21, 95);
  ctx.lineTo(8, 145);
  ctx.lineTo(19, 185);
  ctx.lineTo(13, 220);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawHammerArc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 48);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(8, 24, 38, -0.95, 0.95);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(10, 24, 38, -0.85, 0.85);
  ctx.stroke();
}

function drawOrb(ctx: Ctx): void {
  ctx.clearRect(0, 0, 16, 16);
  circle(ctx, 8, 8, 7);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
  ctx.fill();
  circle(ctx, 8, 8, 4.5);
  ctx.fillStyle = '#fb7185';
  ctx.fill();
  circle(ctx, 8, 8, 2);
  ctx.fillStyle = '#fef08a';
  ctx.fill();
}

function drawCopperArc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 28, 16);
  ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
  rounded(ctx, 0, 2, 28, 12, 6);
  ctx.fill();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(2, 8);
  ctx.lineTo(9, 4);
  ctx.lineTo(17, 12);
  ctx.lineTo(26, 8);
  ctx.stroke();
}

function drawCloudPuff(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 12);
  ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
  circle(ctx, 7, 7, 5);
  ctx.fill();
  circle(ctx, 13, 6, 5.5);
  ctx.fill();
  circle(ctx, 18, 7.5, 4);
  ctx.fill();
}

function drawBarrier(ctx: Ctx): void {
  ctx.clearRect(0, 0, 16, 32);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.3)';
  ctx.fillRect(2, 0, 12, 32);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(6, 0, 4, 32);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(7, 4, 2, 8);
  ctx.fillRect(7, 20, 2, 8);
}

function drawRuneWarning(ctx: Ctx): void {
  ctx.clearRect(0, 0, 40, 16);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 3, 36, 10);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
  ctx.fillRect(4, 5, 32, 6);
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  // Legacy-compatible fallback tiles
  makeCanvas(scene, TEX.tileDirt, 32, 32, (ctx) => drawStoneTile(ctx, '#7a5230', 'rgba(0,0,0,0.16)'));
  makeCanvas(scene, TEX.tileGrass, 32, 32, (ctx) =>
    drawStoneTile(ctx, '#7a5230', 'rgba(0,0,0,0.16)', '#4fae56', '#6fd272'),
  );

  // 4 Biome Tiles
  makeCanvas(scene, TEX.tileGateFill, 32, 32, (ctx) =>
    drawStoneTile(ctx, '#334155', 'rgba(148,163,184,0.22)'),
  );
  makeCanvas(scene, TEX.tileGateTop, 32, 32, (ctx) =>
    drawStoneTile(ctx, '#334155', 'rgba(148,163,184,0.22)', '#475569', '#6ee7b7'),
  );

  makeCanvas(scene, TEX.tileDesertFill, 32, 32, (ctx) =>
    drawStoneTile(ctx, '#b45309', 'rgba(254,240,138,0.2)'),
  );
  makeCanvas(scene, TEX.tileDesertTop, 32, 32, (ctx) =>
    drawStoneTile(ctx, '#b45309', 'rgba(254,240,138,0.2)', '#d97706', '#fde047'),
  );

  makeCanvas(scene, TEX.tileTempestFill, 32, 32, (ctx) =>
    drawStoneTile(ctx, '#1e1b4b', 'rgba(192,132,252,0.22)'),
  );
  makeCanvas(scene, TEX.tileTempestTop, 32, 32, (ctx) =>
    drawStoneTile(ctx, '#1e1b4b', 'rgba(192,132,252,0.22)', '#312e81', '#a855f7'),
  );

  makeCanvas(scene, TEX.tileSanctumFill, 32, 32, (ctx) =>
    drawStoneTile(ctx, '#cbd5e1', 'rgba(234,179,8,0.28)'),
  );
  makeCanvas(scene, TEX.tileSanctumTop, 32, 32, (ctx) =>
    drawStoneTile(ctx, '#cbd5e1', 'rgba(234,179,8,0.28)', '#f8fafc', '#fde047'),
  );

  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.lightningBolt, 28, 220, drawLightningBolt);
  makeCanvas(scene, TEX.hammerArc, 64, 48, drawHammerArc);
  makeCanvas(scene, TEX.orb, 16, 16, drawOrb);
  makeCanvas(scene, TEX.copperArc, 28, 16, drawCopperArc);
  makeCanvas(scene, TEX.cloudPuff, 24, 12, drawCloudPuff);
  makeCanvas(scene, TEX.barrier, 16, 32, drawBarrier);
  makeCanvas(scene, TEX.runeWarning, 40, 16, drawRuneWarning);

  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Hero sheet
  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, drawHero);
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  // 4 Biome Minion Sheets (4 frames of 32x32)
  const minionSpecs: Array<[string, MinionPalette]> = [
    [TEX.sentry, { armor: '#475569', trim: '#64748b', visor: '#38bdf8', weapon: 'spear' }],
    [TEX.conduit, { armor: '#b45309', trim: '#fbbf24', visor: '#38bdf8', weapon: 'rod' }],
    [TEX.ravager, { armor: '#1e1b4b', trim: '#4338ca', visor: '#c084fc', weapon: 'blades' }],
    [TEX.seraph, { armor: '#f8fafc', trim: '#fde047', visor: '#38bdf8', cape: '#eab308', weapon: 'halberd' }],
  ];
  for (const [key, palette] of minionSpecs) {
    makeCanvas(scene, key, MINION_FRAME_SIZE * MINION_FRAME_COUNT, MINION_FRAME_SIZE, (ctx) =>
      drawMinionSheet(ctx, palette),
    );
    addStripFrames(scene, key, MINION_FRAME_COUNT, MINION_FRAME_SIZE);
  }

  // 4 Distinct Boss Sheets (6 frames of 64x64)
  makeCanvas(scene, TEX.bossStormguard, BOSS_FRAME_SIZE * BOSS_FRAME_COUNT, BOSS_FRAME_SIZE, drawStormguardSheet);
  addStripFrames(scene, TEX.bossStormguard, BOSS_FRAME_COUNT, BOSS_FRAME_SIZE);

  makeCanvas(scene, TEX.bossThunderlord, BOSS_FRAME_SIZE * BOSS_FRAME_COUNT, BOSS_FRAME_SIZE, drawThunderlordSheet);
  addStripFrames(scene, TEX.bossThunderlord, BOSS_FRAME_COUNT, BOSS_FRAME_SIZE);

  makeCanvas(scene, TEX.bossStormlord, BOSS_FRAME_SIZE * BOSS_FRAME_COUNT, BOSS_FRAME_SIZE, drawStormlordSheet);
  addStripFrames(scene, TEX.bossStormlord, BOSS_FRAME_COUNT, BOSS_FRAME_SIZE);

  makeCanvas(scene, TEX.bossThundergod, BOSS_FRAME_SIZE * BOSS_FRAME_COUNT, BOSS_FRAME_SIZE, drawThunderGodSheet);
  addStripFrames(scene, TEX.bossThundergod, BOSS_FRAME_COUNT, BOSS_FRAME_SIZE);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
