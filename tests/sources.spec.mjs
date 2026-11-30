import { test, expect } from '@playwright/test';

const archive = 'https://github.com/visiontripin/Afisha-PL/blob/7026cde41306d88e026f2eb4d823245c0bcf85ca/index.html';

test('Карточки, компактный список и подробности ведут к источнику выбранного события', async ({ page, context }) => {
  await page.goto('/');
  const cards = page.locator('#cards .card');
  await expect(cards).toHaveCount(18);
  for (const card of await cards.all()) {
    const id = await card.locator('.card-title').getAttribute('data-id');
    const link = card.getByRole('link', { name: /Источник: демо-программа/ });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', `${archive}#L${854 + Number(id.slice(1))}`);
  }

  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator('[data-view="list"]').click();
  await page.locator('#q').fill('Ледяной сказке');
  await expect(cards).toHaveCount(1);
  const source = cards.getByRole('link', { name: /Источник/ });
  await expect(source).toBeVisible();
  // Check real link behaviour without making CI depend on the external site.
  await context.route(archive, route => route.fulfill({ contentType: 'text/plain', body: 'Демо-программа' }));
  const popupPromise = context.waitForEvent('page');
  await source.click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(`${archive}#L858`);
  await popup.close();
  await expect(page.locator('#ovEvent')).toBeHidden();
  await cards.locator('.card-title').click();
  await expect(page.locator('#evBody').getByRole('link', { name: /Источник/ })).toHaveAttribute('href', `${archive}#L858`);
});

test('Заявка требует ссылку на анонс и сохраняет её в «Моих планах»', async ({ page }) => {
  await page.goto('/');
  await page.locator('#navRight [data-action="add"]').click();
  const form = page.locator('#evForm');
  await form.getByLabel('Название').fill('Зимняя прогулка');
  await form.getByLabel('Описание').fill('Семейная прогулка по лесопарку.');
  await form.getByLabel('Email для связи').fill('organiser@example.org');
  const source = form.getByLabel('Ссылка на анонс');
  await expect(source).toHaveJSProperty('required', true);
  await source.fill('ftp://example.org/walk');
  await form.locator('[type="submit"]').click();
  expect(await source.evaluate(el => el.validity.customError)).toBe(true);
  const url = 'https://example.org/announcements/walk?day=5&group=family';
  await source.fill(url);
  await form.locator('[type="submit"]').click();
  const announcement = page.locator('#plansBody').getByRole('link', { name: /Источник: анонс организатора/ });
  await expect(announcement).toHaveAttribute('href', url);
  await page.reload();
  await page.locator('#navRight [data-action="plans"]').click();
  await expect(announcement).toHaveAttribute('href', url);
});
