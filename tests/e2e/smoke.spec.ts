import { expect, test, type Page } from '@playwright/test';

/**
 * End-to-end smoke tests for Decodify v2: Thunder Monkey — Chronicles of the Chained Sky.
 */

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

async function bootToTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: { isBooted?: boolean } }).__DECODIFY__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(700);
  await expect.poll(() => activeScenes(page)).toContain('Title');
}

async function bootToLevel(page: Page): Promise<void> {
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect(await activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);

  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');

  // Dismiss skippable Level Lore Intro Overlay
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game?.scene.getScene('Game');
    return scene && scene.introActive === false;
  });
}

test('boots, dismisses Lore Intro on 1-1, and survives movement + Cloud-Hop + skills', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(250);
  await page.keyboard.press('Space');
  await page.waitForTimeout(160);
  // Nimbus Cloud-Hop double jump
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyL');
  await page.waitForTimeout(200);
  await page.keyboard.up('ArrowRight');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('defeating Stormguard keeps arena visible above docked Persuasion Gate, unlocks 1-2, and advances cleanly', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  // Defeat Stormguard directly to test Boss Defeat -> Docked Persuasion Gate -> Seal Blessing -> Next Level
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.boss.takeDamage(999, 0, 0, 'thunder');
  });

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Persuasion'),
    null,
    { timeout: 8000 },
  );

  await page.waitForSelector('#persuasion-dock button');

  // Verify character-side speech bubbles (left player, right boss) & compact bottom dock
  const layout = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const canvasRect = game.canvas.getBoundingClientRect();
    const playerBubble = document.getElementById('persuasion-bubble-player')!.getBoundingClientRect();
    const bossBubble = document.getElementById('persuasion-bubble-boss')!.getBoundingClientRect();
    const dockRect = document.getElementById('persuasion-dock')!.getBoundingClientRect();
    return {
      playerCenterRatioX: (playerBubble.left + playerBubble.width / 2 - canvasRect.left) / canvasRect.width,
      bossCenterRatioX: (bossBubble.left + bossBubble.width / 2 - canvasRect.left) / canvasRect.width,
      dockTopRatio: (dockRect.top - canvasRect.top) / canvasRect.height,
      dockHeightRatio: dockRect.height / canvasRect.height,
      gameActive: game.scene.isActive('Game'),
    };
  });
  expect(layout.gameActive).toBe(true);
  expect(layout.playerCenterRatioX).toBeLessThan(0.45);
  expect(layout.bossCenterRatioX).toBeGreaterThan(0.55);
  expect(layout.dockTopRatio).toBeGreaterThanOrEqual(0.7);
  expect(layout.dockHeightRatio).toBeLessThanOrEqual(0.28);

  // Click persuasive quick argument chips inside #persuasion-dock until convinced (offline fallback works with gateway off)
  for (let i = 0; i < 3; i++) {
    const advance = page.locator('#persuasion-dock button', { hasText: 'Advance to' });
    if ((await advance.count()) > 0) break;
    await page.locator('#persuasion-dock button').first().click();
    await page.waitForTimeout(250);
  }

  const advanceBtn = page.locator('#persuasion-dock button', { hasText: 'Advance to' });
  await expect(advanceBtn).toBeVisible({ timeout: 5000 });
  await advanceBtn.click();

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  const result = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Result');
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return {
      outcome: scene?.result?.outcome ?? null,
      gameStillActive: game.scene.isActive('Game'),
      unlocked: save?.unlocked ?? [],
      best: save?.best ?? {},
    };
  });

  expect(result.outcome).toBe('complete');
  expect(result.gameStillActive).toBe(false);
  expect(result.unlocked).toContain('1-2');
  expect(result.best['1-1']).toBeTruthy();

  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '1-2';
    },
    null,
    { timeout: 8000 },
  );

  expect(await activeScenes(page)).toContain('Hud');
  expect(errors, errors.join('\n')).toEqual([]);
});
