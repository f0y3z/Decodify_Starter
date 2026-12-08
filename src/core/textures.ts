import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  npc: 'npc',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
  lightningBolt: 'lightning-bolt',
  hammerArc: 'hammer-arc',
  orb: 'storm-orb',
  bossStormguard: 'boss-stormguard',
  bossThunderlord: 'boss-thunderlord',
  bossStormlord: 'boss-stormlord',
  bossThundergod: 'boss-thundergod',
} as const;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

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

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 0, 32, 32);

  // subtle banding so large ground masses do not look flat
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 10 + Math.floor(rand() * 20), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  ctx.fillStyle = '#4fae56';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 9, 32, 2);

  // little blades poking down into the dirt
  ctx.fillStyle = '#4fae56';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#e8ab63';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 12, 32, 2);
  // a hint of support so the platform reads as solid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#c9d1d9';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 12);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillRect(x + 3, 16, 1, 8);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // base
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(3, 27, 26, 5);
  // coil
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  // top plate
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ff7a99';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#b07a3c';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#d79a55';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#5d3d1c';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  // Power Flash: crystallized living lightning spark
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.fill();
  circle(ctx, 12, 12, 7.5);
  ctx.fillStyle = '#0ea5e9';
  ctx.fill();
  // Lightning bolt inside crystal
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
  // Stone pillar
  ctx.fillStyle = '#334155';
  rounded(ctx, 9, 28, 14, 68, 3);
  ctx.fill();
  ctx.fillStyle = '#475569';
  ctx.fillRect(11, 30, 4, 64);
  // Base pedestal
  ctx.fillStyle = '#1e293b';
  rounded(ctx, 4, 86, 24, 10, 2);
  ctx.fill();
  // Glowing Sky-Seal Ring
  circle(ctx, 16, 18, 12);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.stroke();
  circle(ctx, 16, 18, 7);
  ctx.fillStyle = '#fde047';
  ctx.fill();
  // Crown spark
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(15, 11, 2, 14);
  ctx.fillRect(9, 17, 14, 2);
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // antenna
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(16, 3);
  ctx.stroke();
  circle(ctx, 16, 3, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // body
  ctx.fillStyle = '#5aa9f2';
  rounded(ctx, 7, 7, 18, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8ac6ff';
  rounded(ctx, 9, 8, 14, 8, 5);
  ctx.fill();
  // visor
  ctx.fillStyle = '#122030';
  rounded(ctx, 9, 14, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 13, 17, 1.6);
  ctx.fill();
  circle(ctx, 19, 17, 1.6);
  ctx.fill();
  // feet
  ctx.fillStyle = '#2f5f8f';
  rounded(ctx, 8, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 26, 6, 4, 2);
  ctx.fill();
}

function drawWalker(ctx: Ctx): void {
  // Nimbus Dominion Trooper: two 32×32 frames side by side
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 20 + squash;
    const top = 28 - h;
    // Storm armor body
    ctx.fillStyle = '#334155';
    rounded(ctx, ox + 6, top, 20, h, 6);
    ctx.fill();
    // Pauldrons / helmet highlight
    ctx.fillStyle = '#64748b';
    rounded(ctx, ox + 5, top + 1, 22, 8, 4);
    ctx.fill();
    // Visor glow
    ctx.fillStyle = '#0f172a';
    rounded(ctx, ox + 9, top + 6, 14, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(ox + 11, top + 8, 4, 2);
    ctx.fillRect(ox + 17, top + 8, 4, 2);
    // Dominion crest
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(ox + 15, top - 2, 2, 4);

    // Armored boots
    ctx.fillStyle = '#1e293b';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

function drawHero(ctx: Ctx): void {
  // Thunder Monkey: 8 frames of 32×32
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

    // Monkey tail curling behind
    ctx.strokeStyle = fur;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ox + 8, 22 + bob);
    ctx.quadraticCurveTo(ox + 2, 18 + bob, ox + 4, 12 + bob);
    ctx.stroke();

    // Ears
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

    // Boots
    ctx.fillStyle = boot;
    rounded(ctx, ox + 15 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 15 + offB, footB, 6, 4, 2);
    ctx.fill();

    // Body
    ctx.fillStyle = fur;
    rounded(ctx, ox + 8, 6 + bob, 15, 21, 7);
    ctx.fill();
    ctx.fillStyle = furLight;
    rounded(ctx, ox + 11, 17 + bob, 9, 8, 4);
    ctx.fill();

    // Face mask
    ctx.fillStyle = face;
    rounded(ctx, ox + 10, 9.5 + bob, 12, 7.5, 3.5);
    ctx.fill();

    // Electric cyan headband + trailing tails
    ctx.fillStyle = headband;
    rounded(ctx, ox + 8, 6.5 + bob, 15, 3.5, 1.5);
    ctx.fill();
    ctx.fillRect(ox + 3, 7 + bob, 5, 2.5);

    // Belt
    ctx.fillStyle = belt;
    ctx.fillRect(ox + 9, 18 + bob, 13, 2.5);

    // Eyes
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

    // Stolen Thunder-Hammer held in front hand!
    const hx = ox + 22;
    const hy = index === 5 ? 10 + bob : 14 + bob;
    ctx.fillStyle = '#78350f';
    ctx.fillRect(hx + 2, hy, 2, 10);
    ctx.fillStyle = '#475569';
    rounded(ctx, hx - 1, hy - 4, 8, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(hx, hy - 2, 6, 2);

    // Outline
    ctx.strokeStyle = 'rgba(36, 26, 18, 0.55)';
    ctx.lineWidth = 1;
    rounded(ctx, ox + 8, 6 + bob, 15, 21, 7);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

function drawBossSprite(
  ctx: Ctx,
  armorPrimary: string,
  armorTrim: string,
  visor: string,
  crown: boolean,
): void {
  ctx.clearRect(0, 0, 56, 56);
  // Cape / aura
  ctx.fillStyle = armorTrim;
  rounded(ctx, 8, 16, 40, 32, 10);
  ctx.fill();
  // Heavy armor torso
  ctx.fillStyle = armorPrimary;
  rounded(ctx, 12, 12, 32, 36, 9);
  ctx.fill();
  // Shoulder pauldrons
  ctx.fillStyle = armorTrim;
  rounded(ctx, 6, 13, 12, 14, 5);
  ctx.fill();
  rounded(ctx, 38, 13, 12, 14, 5);
  ctx.fill();
  // Helmet visor
  ctx.fillStyle = '#0f172a';
  rounded(ctx, 17, 17, 22, 10, 4);
  ctx.fill();
  ctx.fillStyle = visor;
  ctx.fillRect(20, 20, 6, 3);
  ctx.fillRect(30, 20, 6, 3);
  // Chest core
  circle(ctx, 28, 35, 5);
  ctx.fillStyle = visor;
  ctx.fill();
  // Crown / horns
  if (crown) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(16, 13);
    ctx.lineTo(20, 3);
    ctx.lineTo(25, 11);
    ctx.lineTo(28, 2);
    ctx.lineTo(31, 11);
    ctx.lineTo(36, 3);
    ctx.lineTo(40, 13);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = armorTrim;
    ctx.beginPath();
    ctx.moveTo(15, 13);
    ctx.lineTo(12, 4);
    ctx.lineTo(21, 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(41, 13);
    ctx.lineTo(44, 4);
    ctx.lineTo(35, 12);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLightningBolt(ctx: Ctx): void {
  ctx.clearRect(0, 0, 28, 220);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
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
  ctx.clearRect(0, 0, 56, 44);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(8, 22, 34, -0.9, 0.9);
  ctx.stroke();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(10, 22, 34, -0.8, 0.8);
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

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.lightningBolt, 28, 220, drawLightningBolt);
  makeCanvas(scene, TEX.hammerArc, 56, 44, drawHammerArc);
  makeCanvas(scene, TEX.orb, 16, 16, drawOrb);

  makeCanvas(scene, TEX.bossStormguard, 56, 56, (ctx) =>
    drawBossSprite(ctx, '#3b5998', '#60a5fa', '#38bdf8', false),
  );
  makeCanvas(scene, TEX.bossThunderlord, 56, 56, (ctx) =>
    drawBossSprite(ctx, '#4c1d95', '#a78bfa', '#fbbf24', false),
  );
  makeCanvas(scene, TEX.bossStormlord, 56, 56, (ctx) =>
    drawBossSprite(ctx, '#7f1d1d', '#f59e0b', '#fef08a', false),
  );
  makeCanvas(scene, TEX.bossThundergod, 56, 56, (ctx) =>
    drawBossSprite(ctx, '#0f172a', '#06b6d4', '#fde047', true),
  );

  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Hero and walker are strips, so we slice them into frames manually.
  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
