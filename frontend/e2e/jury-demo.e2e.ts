// The jury demo script (docs/DEMO.md) from start to end in a real browser, without AI:
// terrace with forecast → night conflict → assembly with the jury's proposal → festival → mandate review.
import { expect, test, type Page } from '@playwright/test';

const step = (page: Page, text: string) => page.locator('.demo-panel button', { hasText: text }).click();

test('the jury demo runs end to end and every voice says something different', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?demo');
  await page.locator('.game-hud').waitFor();
  await page.waitForTimeout(1200);

  // A clean screen to present: no category drawer and no Aplec on load.
  await expect(page.locator('.game-palette:not([hidden])')).toHaveCount(0);
  await expect(page.locator('.lleida-aplec, [data-kind="aplec"]')).toHaveCount(0);

  // 1 · Terrace: the forecast names Montse and the decision is confirmed.
  await step(page, 'Terrassa');
  const sheet = page.locator('.game-sheet:not([hidden]):not(.is-leaving)');
  await expect(sheet).toContainText('Montse');
  await sheet.getByRole('button', { name: 'Confirmar' }).click();

  // 2 · Night: the noise conflict opens and leads to an assembly.
  await step(page, 'nit');
  await expect(sheet).toContainText('Soroll a la plaça de nit', { timeout: 8000 });
  await sheet.getByRole('button', { name: /Convocar una assemblea/ }).click();
  const assembly = page.locator('.asm-overlay');
  await expect(assembly.locator('.asm-bubble')).toHaveCount(3, { timeout: 15000 });
  const positions = await assembly.locator('.asm-bubble').allInnerTexts();
  expect(new Set(positions).size).toBe(3);

  // The jury's mixed proposal reaches consensus.
  await assembly.locator('textarea').fill('Una hora de silenci a la plaça a partir de les 23 h i un espai per a joves al parc');
  await assembly.getByRole('button', { name: 'Proposar' }).click();
  await expect(assembly).toContainText('Consens', { timeout: 15000 });
  await assembly.getByRole('button', { name: /Tornar a la ciutat/ }).click();

  // 3 · Festival, then 4 · the mandate review lists both decisions and three distinct voices.
  await step(page, 'festa');
  await page.waitForTimeout(2500);
  await step(page, 'Balanç');
  const review = page.locator('.mandate-overlay');
  await expect(review).toContainText('Consens a l’assemblea', { timeout: 15000 });
  await expect(review).toContainText('Terrassa');
  await expect(review).not.toContainText('Encara no hi ha decisions');
  await expect(review).toContainText('No hi ha resposta correcta. Conviure és decidir.');
  const text = await review.innerText();
  const voices = text.split('\n').filter(line => /^El que més|^Igual que|^A mi també|^Aquest mandat/.test(line));
  expect(voices.length).toBeGreaterThanOrEqual(3);
  expect(new Set(voices).size).toBe(voices.length);
  await page.screenshot({ path: 'e2e/__screenshots__/7-jury-review.png' });
});
