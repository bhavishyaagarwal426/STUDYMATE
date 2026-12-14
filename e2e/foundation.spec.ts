import {test, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('landing has a real demo destination and working lesson checks', async ({page}) => {
  await page.goto('/en');
  await expect(page.getByRole('heading', {level: 1})).toContainText('Upload anything.');
  await page.getByRole('link', {name: 'See it in action', exact: true}).first().click();
  await expect(page).toHaveURL(/\/en\/demo/);
  for (let i = 0; i < 4; i++) await page.getByRole('button', {name: 'Next step', exact: true}).click();
  await page.getByRole('button', {name: 'Explain again', exact: true}).click();
  await expect(page.getByRole('status')).toContainText('tiny kitchen');
});

test('themes persist, remain accessible, and survive first paint', async ({page}) => {
  await page.goto('/en');
  await page.getByRole('button', {name: 'Change appearance', exact: true}).click();
  await page.getByRole('button', {name: 'Paper', exact: true}).click();
  await page.getByRole('button', {name: 'Close settings', exact: true}).click();
  // Disabling JavaScript after navigation is different from checking the head script.
  // Abort React chunks on reload: the inline bootstrap must still apply the theme.
  await page.route('**/_next/static/**/*.js', route => route.abort());
  await page.reload({waitUntil: 'domcontentloaded'});
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sepia');
});

test('all eight modes have no automated accessibility violations', async ({page}) => {
  await page.goto('/en');
  for (const theme of ['Light','Dark','AMOLED','Paper','Night reading','High contrast','System','Auto schedule']) {
    await page.getByRole('button', {name: 'Change appearance', exact: true}).click();
    await page.getByRole('button', {name: theme, exact: true}).click();
    expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
    await page.getByRole('button', {name: 'Close settings', exact: true}).click();
    expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  }
});

test('language links preserve the current screen and Urdu is RTL', async ({page}) => {
  await page.goto('/en/demo');
  await page.getByLabel('Interface language').selectOption('ur');
  await expect(page).toHaveURL(/\/ur\/demo/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
});

test('keyboard can open and dismiss appearance settings', async ({page}) => {
  await page.goto('/en');
  await page.getByRole('button', {name: 'Change appearance', exact: true}).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', {name: 'Change appearance', exact: true})).toBeFocused();
});

test('no horizontal scrolling at phone widths, larger text, or 200% equivalent viewport', async ({page}) => {
  for (const width of [320,360,480,640,768,1024,1280,1536]) {
    await page.setViewportSize({width,height:900});
    await page.goto('/en');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.setViewportSize({width:360,height:800});
  await page.getByRole('button', {name: 'Change appearance', exact: true}).click();
  await page.getByLabel('Text size').focus();
  await page.keyboard.press('End');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
