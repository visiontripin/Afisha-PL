import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-30T09:00:00Z'));
  await page.goto('/');
  await expect(page.locator('#cards .card')).toHaveCount(18);
});

test.describe('Фильтры не закрывают карточки', () => {
  test.use({ isMobile: true, hasTouch: true });
  for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
    test(`Лента ${width} × ${height}, панель закрыта и раскрыта`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const toggle = page.locator('[data-action="filters"]');
      for (const open of [false, true]) {
        if (open) await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', String(open));
        await expect(page.locator('#filterPanel')).toBeVisible({ visible: open });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        // Actually scroll past the controls; checking only their initial positions misses sticky regressions.
        await page.locator('#cards .card').nth(3).evaluate(el => el.scrollIntoView({ block: 'start' }));
        const geometry = await page.evaluate(() => {
          const filters = document.querySelector('.filters').getBoundingClientRect();
          const card = document.querySelectorAll('#cards .card')[3].getBoundingClientRect();
          const hit = document.elementFromPoint(card.x + card.width / 2, Math.max(0, card.top) + 50);
          return { filtersBottom: filters.bottom, cardVisible: !!hit?.closest('#cards .card') };
        });
        expect(geometry.filtersBottom).toBeLessThanOrEqual(0);
        expect(geometry.cardVisible).toBe(true);
      }
    });
  }
});

test('Быстрый выбор сочетается с возрастом, категорией и поиском', async ({ page }) => {
  await page.locator('#freeChip').click();
  await expect(page.locator('#cards .card')).toHaveCount(10);
  await page.locator('#winterChip').click();
  await expect(page.locator('#cards .card')).toHaveCount(5);
  await page.locator('[data-action="filters"]').click();
  await page.locator('#ageSel').selectOption('fam');
  await page.locator('#catChips [data-cat="sport"]').click();
  await expect(page.locator('#afCount')).toHaveText('1 событие');
  await page.locator('#showResults').click();
  await expect(page.locator('#filterPanel')).toBeHidden();
  await expect(page.locator('#cards .card-title')).toContainText('Ледяной сказке');
  await page.locator('[data-action="filters"]').click();
  await expect(page.locator('#ageSel')).toHaveValue('fam');
  await expect(page.locator('#catChips [data-cat="sport"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#q').fill('нет такого события');
  await expect(page.locator('#emptyState')).toBeVisible();
  await page.locator('#emptyState [data-action="reset"]').click();
  await expect(page.locator('#cards .card')).toHaveCount(18);
  await expect(page.locator('#qClear')).toBeHidden();
  await expect(page.locator('#ageSel')).toHaveValue('all');
  await expect(page.locator('#allQuick')).toHaveAttribute('aria-pressed', 'true');
});

test('Выбор дня, сортировка и компактный список', async ({ page }) => {
  await page.locator('[data-action="filters"]').click();
  await page.locator('[data-day="2026-12-05"]').click();
  await expect(page.locator('#cards .card')).toHaveCount(3);
  await page.locator('#sortSel').selectOption('pop');
  await expect(page.locator('#cards .card-title').first()).toContainText('Ледяной сказке');
  await page.locator('#showResults').click();
  await page.locator('[data-view="list"]').click();
  await expect(page.locator('#cards')).toHaveClass('list-view');
  await page.reload();
  await expect(page.locator('[data-view="list"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-view="grid"]').click();
  await expect(page.locator('#cards')).not.toHaveClass('list-view');
});

test('Из обложки — в календарь, планы и на карту', async ({ page }) => {
  await page.locator('.cover-caption').click();
  const drawer = page.getByRole('dialog', { name: 'Подробности события' });
  await expect(drawer.locator('h3')).toContainText('Ледяной сказке');
  const downloadPromise = page.waitForEvent('download');
  await drawer.getByRole('button', { name: 'В календарь' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('lesnoe-e4.ics');
  const ics = await readFile(await download.path(), 'utf8');
  expect(ics).toContain('DTSTART:20261205T150000Z'); // 18:00 in Misaylovo
  expect(ics.replace(/\r\n /g, '')).toContain('SUMMARY:Вечернее катание на «Ледяной сказке»');
  expect(ics.split('\r\n').every(line => Buffer.byteLength(line) <= 75)).toBe(true);
  await drawer.getByRole('button', { name: 'В избранное' }).click();
  await drawer.getByRole('button', { name: 'На карте' }).click();
  await expect(page.locator('#mapPop.on')).toContainText('Ледяной сказке');
  await page.reload();
  await page.locator('#navRight [data-action="plans"]').click();
  await expect(page.locator('#plansBody .pl-row')).toContainText('Вечернее катание');
});
