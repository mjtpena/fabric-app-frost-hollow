/**
 * Capture the 6 required high-signal screenshots into docs/redesign/.
 * Run: SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts
 */
import { test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

const ADMIN = 'Elena Vance';

test.describe('Frost Hollow screenshots', () => {
  test.skip(!process.env.SCREENSHOTS, 'Set SCREENSHOTS=1 to capture screenshots.');

  test('desktop light stage, lens, and tool', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop only');
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await openApp(page, '/', ADMIN);
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'docs/redesign/desktop-light-stage.png' });

    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Kill/ }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/redesign/desktop-lens.png' });

    await page.getByRole('link', { name: 'Fan switch' }).click();
    await page.getByRole('heading', { name: 'Fan switch' }).waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/redesign/desktop-tool.png' });
  });

  test('desktop dark stage', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop only');
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await openApp(page, '/', ADMIN);
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'docs/redesign/desktop-dark-stage.png' });
  });

  test('phone light stage', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone only');
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await openApp(page, '/', ADMIN);
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'docs/redesign/phone-light-stage.png' });
  });

  test('phone dark stage', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone only');
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await openApp(page, '/', ADMIN);
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'docs/redesign/phone-dark-stage.png' });
  });
});
