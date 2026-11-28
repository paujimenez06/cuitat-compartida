// Task 032: the IPO metrics measured in a real browser (docs/ipo/IPO.md §5, UI-SPEC §1–2).
// happy-dom has no layout engine, so sizes, overlaps and visible map area are only trustworthy here.
import { expect, test, type Page } from '@playwright/test';

const PC = { width: 1280, height: 720 };
const PHONE = { width: 844, height: 390 };

/** Open the game at a size, with default accessibility settings, and wait for the interface. */
async function open(page: Page, path: string, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(path);
  await page.evaluate(() => localStorage.removeItem('cc-a11y'));
  await page.reload();
  await page.locator('.game-hud').waitFor();
  await page.waitForTimeout(1500);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `e2e/__screenshots__/${name}.png` });
}

/** The jury-demo step "1 · Terrassa a la plaça": a forecast with its localized layer and legend. */
async function terrace(page: Page): Promise<void> {
  await page.locator('.demo-panel button', { hasText: 'Terrassa' }).click();
  await page.locator('.game-sheet:not(.is-leaving):not([hidden])').waitFor();
  await page.waitForTimeout(400);
}

test('≤ 14 controls visible at rest (1280 × 720)', async ({ page }) => {
  await open(page, '/', PC);
  await page.keyboard.press('Escape'); // the category drawer starts open on "Carrers"
  await page.waitForTimeout(300);
  const count = await page.evaluate(() => {
    const visible = (e: Element) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('[hidden]'); };
    // Persistent chrome only: the tutorial card, the notices and the presenter panel come and go.
    const controls = [...document.querySelectorAll('.game-shell button, .game-shell [role=button]')]
      .filter(visible).filter(e => !e.closest('.game-mission, .game-toast, .demo-panel'));
    // A group of equivalent options is one decision (Hick): the speed buttons and the category tabs.
    const groups = new Set<string>();
    for (const e of controls) groups.add(e.closest('[role=group]') ? 'speed' : e.closest('.game-tabs') && e.matches('[data-category]') ? 'categories' : `c${controls.indexOf(e)}`);
    return { raw: controls.length, grouped: groups.size };
  });
  console.log(`controls at rest: ${count.raw} buttons, ${count.grouped} once groups count once`);
  await shot(page, '1-controls');
  expect(count.grouped).toBeLessThanOrEqual(14);
});

test('only one side panel at a time', async ({ page }) => {
  await open(page, '/?demo', PC);
  const panels = () => page.locator('.game-sheet:not(.is-leaving):not([hidden])');
  await page.getByRole('button', { name: 'Menú de partida' }).click();
  await expect(panels()).toHaveCount(1);
  await page.locator('.game-notices').click();
  await expect(panels()).toHaveCount(1);
  await terrace(page);
  await expect(panels()).toHaveCount(1);
  await shot(page, '2-one-panel');
});

test('the map keeps ≥ 60 % of the screen on a phone with the forecast open (844 × 390)', async ({ page }) => {
  await open(page, '/?demo', PHONE);
  await page.waitForTimeout(3000); // let the welcome notice go
  await terrace(page);
  const share = await page.evaluate(() => {
    document.querySelector<HTMLElement>('.demo-panel')?.style.setProperty('display', 'none'); // presenter aid, not game UI
    let map = 0, total = 0;
    for (let y = 2; y < innerHeight; y += 6) for (let x = 2; x < innerWidth; x += 6) {
      total++;
      const hit = document.elementFromPoint(x, y);
      if (hit && (hit.tagName === 'CANVAS' || hit.closest('.world-label'))) map++;
    }
    return map / total;
  });
  console.log(`map visible with the forecast open: ${(share * 100).toFixed(1)} %`);
  await shot(page, '3-map-share');
  expect(share).toBeGreaterThanOrEqual(0.6);
});

for (const [label, size] of [['PC', PC], ['phone', PHONE]] as const)
  test(`the legend is never covered (${label})`, async ({ page }) => {
    await open(page, '/?demo', size);
    await terrace(page);
    const overlaps = await page.evaluate(() => {
      const legend = document.querySelector('.game-legend')!;
      const a = legend.getBoundingClientRect();
      if (legend.closest('[hidden]') || !a.width) return ['legend not visible'];
      const others = ['.game-hud', '.game-sheet:not(.is-leaving)', '.layer-rail', '.game-mission', '.game-tabs', '.game-palette', '.game-toast-notice'];
      return others.flatMap(selector => [...document.querySelectorAll(selector)].filter(e => {
        const b = e.getBoundingClientRect(); const s = getComputedStyle(e);
        if (!b.width || s.display === 'none' || e.closest('[hidden]')) return false;
        return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      }).map(() => selector));
    });
    await shot(page, `4-legend-${label}`);
    expect(overlaps).toEqual([]);
  });

test('the status bar never clips or overflows from 667 to 1280 px', async ({ page }) => {
  const problems: string[] = [];
  for (let width = 667; width <= 1280; width += 50) for (const w of width + 50 > 1280 ? [width, 1280] : [width]) {
    await open(page, '/?demo', { width: w, height: w > 900 ? 720 : 390 });
    const result = await page.evaluate(() => {
      const hud = document.querySelector('.game-hud')!; const r = hud.getBoundingClientRect();
      const outside = [...hud.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e);
        return b.width > 0 && s.visibility !== 'hidden' && !e.closest('[hidden]') && (b.right > r.right + 1 || b.left < r.left - 1); }).length;
      return { overflow: hud.scrollWidth > hud.clientWidth + 1, outside };
    });
    if (result.overflow || result.outside) problems.push(`${w}px: overflow=${result.overflow} outside=${result.outside}`);
  }
  expect(problems).toEqual([]);
});

test('touch targets ≥ 44 px on a phone (844 × 390)', async ({ page }) => {
  await open(page, '/?demo', PHONE);
  const checkNow = () => page.evaluate(() => {
    const visible = (e: Element) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('[hidden]'); };
    const owns = (e: Element, x: number, y: number) => { const hit = document.elementFromPoint(x, y); return !!hit && (hit === e || e.contains(hit)); };
    // The touchable area: the box plus any invisible hit area (::after), measured through the centre lines.
    const span = (e: Element, horizontal: boolean) => {
      const r = e.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let a = 0, b = 0;
      while (a < 30 && owns(e, horizontal ? r.left - a - 1 : cx, horizontal ? cy : r.top - a - 1)) a++;
      while (b < 30 && owns(e, horizontal ? r.right + b : cx, horizontal ? cy : r.bottom + b)) b++;
      return (horizontal ? r.width : r.height) + a + b;
    };
    return [...document.querySelectorAll('.game-shell button, .game-shell [role=button], .game-shell select, .demo-panel button')]
      .filter(visible).filter(e => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth; })
      .map(e => ({ name: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 28), w: Math.round(span(e, true)), h: Math.round(span(e, false)) }))
      .filter(t => t.w < 43.5 || t.h < 43.5);
  });
  const atRest = await checkNow();
  await terrace(page);
  const withForecast = await checkNow();
  await shot(page, '6-touch');
  expect([...atRest, ...withForecast]).toEqual([]);
});

test('status bar height: ≤ 44 px on PC, ≤ 40 px on a phone', async ({ page }) => {
  await open(page, '/?demo', PC);
  const pc = await page.locator('.game-hud').boundingBox();
  await open(page, '/?demo', PHONE);
  const phone = await page.locator('.game-hud').boundingBox();
  console.log(`status bar: ${pc!.height} px on PC, ${phone!.height} px on a phone`);
  expect(pc!.height).toBeLessThanOrEqual(44);
  expect(phone!.height).toBeLessThanOrEqual(40);
});
