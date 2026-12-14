import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('local material preview reads real submitted text', async ({ page }) => {
    await page.goto('/en/demo/materials');
    await page.getByRole('button', { name: 'Pasted text', exact: true }).click();
    await page.getByLabel('Paste your learning material', { exact: true }).fill('# Photosynthesis\nPlants use light energy.\n\nChapter 2: Roots\nRoots absorb water.');
    await page.getByRole('button', { name: 'Preview the structure', exact: true }).click();
    await expect(page.locator('.local-structure')).toContainText('Chapter 2: Roots');
    await expect(page.locator('.local-structure')).toContainText('Plants use light energy.');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
test('local file preview clearly distinguishes server processing', async ({ page }) => {
    await page.goto('/en/demo/materials');
    await page.getByRole('button', { name: 'PDF', exact: true }).click();
    await page.getByRole('button', { name: 'Preview the structure', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('This local demo reads pasted text and topic names.');
});
test('each live tool reaches its material input and a text source becomes reviewable', async ({ page }) => {
    test.skip(!process.env.E2E_ACCOUNT_EMAIL || !process.env.E2E_ACCOUNT_PASSWORD, 'Requires a configured disposable Supabase project and a running worker.');
    await page.goto('/en/account');
    await page.getByLabel('Email address', { exact: true }).fill(process.env.E2E_ACCOUNT_EMAIL!);
    await page.getByLabel('Password', { exact: true }).fill(process.env.E2E_ACCOUNT_PASSWORD!);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/en\/home/);
    for (const tool of ['learn', 'exam', 'notes', 'homework', 'test']) {
        await page.goto(`/en/materials/new?tool=${tool}`);
        await expect(page.getByRole('heading', { name: 'Bring your material. We’ll take it from here.', exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Pasted text', exact: true }).click();
    await page.getByLabel('Paste your learning material', { exact: true }).fill('# Test source\nThis is a disposable integration source.');
    await page.getByRole('button', { name: 'Prepare my material', exact: true }).click();
    await expect(page).toHaveURL(/\/en\/materials\/[a-f0-9-]+$/);
    await expect(page.getByLabel('Material title', { exact: true })).toBeVisible({ timeout: 60000 });
    await page.getByRole('button', { name: 'Confirm this structure', exact: true }).click();
    await expect(page.getByText('Structure saved. Your material is ready for the teaching engine.', { exact: true })).toBeVisible();
    await page.getByText('Remove this material', { exact: true }).click();
    await page.getByRole('button', { name: 'Yes, remove this material', exact: true }).click();
    await expect(page).toHaveURL(/\/en\/home/);
});
