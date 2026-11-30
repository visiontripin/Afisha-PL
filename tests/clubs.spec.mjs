import { test, expect } from '@playwright/test';

test('Справочник содержит источники и контакты, но не создаёт события в календаре', async ({ page }) => {
  await page.goto('/');
  await page.locator('#navLinks').getByRole('button', { name: 'Кружки', exact: true }).click();
  const guide = page.getByRole('region', { name: 'Кружки и секции района' });
  await expect(guide.getByRole('heading', { level: 2 })).toBeInViewport();
  await expect(guide.getByRole('article')).toHaveCount(6);
  await expect(page.locator('#cards .card')).toHaveCount(18);
  await expect(page.locator('#pins .pin')).toHaveCount(12);
  await expect(guide.locator('[data-action="calendar"]')).toHaveCount(0);

  const club = name => guide.getByRole('article', { name, exact: true });
  await expect(club('«Ливингстон»').getByRole('link', { name: /Написать клубу/ })).toHaveAttribute('href', 'https://vk.me/club_livingston');
  await expect(club('«БАРС»').getByRole('link', { name: /916/ })).toHaveAttribute('href', 'tel:+79162172854');
  await expect(club('«СпортЗал»').getByRole('link', { name: /993/ })).toHaveAttribute('href', 'tel:+79935920308');
  const sources = {
    '«БАРС»': 'https://akademia-bars.ru/training',
    '«Ливингстон»': 'https://club-livingston.orgs.biz/',
    '«СпортЗал»': 'https://uchistancevat.ru/gym/misajlovo/sportzal-236745640196',
    'XFIT Point': 'https://www.xfit.ru/club/moskva/xfit-point-prigorod-lesnoe/',
    '«На спорте»': 'https://nasporte-fitness.ru/prigorod',
    '«СТАРТ»': 'https://stupenisport.ru/start',
  };
  for (const [name, url] of Object.entries(sources)) {
    const link = club(name).locator(`.club-sources a[href="${url}"]`);
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('rel', /noopener/);
  }
  await guide.locator('summary').click();
  await expect(guide.getByRole('link', { name: /Октябрьская программа/ })).toBeVisible();
});

test('Поиск и возрастная подборка справочника независимы от демо-афиши', async ({ page }) => {
  await page.goto('/#afisha');
  await page.locator('#freeChip').click();
  const guide = page.locator('#clubs');
  const results = guide.getByRole('article');
  const query = guide.getByRole('searchbox');
  await guide.getByRole('button', { name: 'Детям', exact: true }).click();
  await expect(guide.getByRole('status')).toHaveText('5 клубов');
  await query.fill('ГИМНАСТИКА старт');
  await expect(results).toHaveCount(1);
  await expect(results.getByRole('heading')).toHaveText('«СТАРТ»');
  await guide.getByRole('button', { name: 'Взрослым', exact: true }).click();
  await expect(guide.getByRole('status')).toHaveText('0 клубов');
  await guide.getByRole('button', { name: 'Сбросить поиск и фильтр' }).click();
  await expect(query).toBeFocused();
  await expect(query).toHaveValue('');
  await expect(results).toHaveCount(6);
  await expect(guide.getByRole('button', { name: 'Все клубы' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#afCount')).toHaveText('10 событий');
});

test('На телефоне меню ведёт к клубам, фильтры прокручиваются вместе с карточками', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Меню', exact: true }).click();
  await page.locator('#mobileMenu').getByRole('button', { name: 'Кружки и секции' }).click();
  await expect(page.locator('#mobileMenu')).toBeHidden();
  await expect(page.locator('#clubsTitle')).toBeInViewport();
  await page.locator('#clubs .club-card').nth(2).evaluate(el => el.scrollIntoView({ block: 'start' }));
  expect(await page.locator('#clubTools').evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
