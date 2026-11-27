import { expect, test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

const ADMIN = 'Elena Vance';

test.describe('Frost Hollow E2E', () => {
  test('renders cold lake centrepiece, switches lenses, focuses Today item, and shows list view', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await openApp(page, '/', ADMIN);
    await expect(page.getByTestId('cold-lake-stage')).toBeVisible();
    await expect(page.getByTestId('cold-lake-mist')).toBeVisible();

    // Switch lens to Kill %
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Kill/ }).click();

    // Focus a Today item
    const phone = info.project.name === 'phone';
    if (phone) {
      await page.getByRole('button', { name: /^Today/ }).click();
      await page.getByRole('dialog').getByRole('button', { name: /Hollow Floor|Creek Bend/ }).first().click();
      await page.keyboard.press('Escape');
    } else {
      await page.getByRole('button', { name: /Hollow Floor|Creek Bend/ }).first().click();
      await expect(page.getByTestId('block-inspector')).toBeVisible();
    }

    // Switch to List view and verify table has block data
    await page.getByRole('radio', { name: 'List' }).click();
    await expect(page.getByRole('cell', { name: /Hollow Floor/ })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('AC5: Fan switch refuses skipping protection at K > 20% without a 30-character reason', async ({ page }) => {
    await openApp(page, '/switch', ADMIN);
    await expect(page.getByRole('heading', { name: 'Fan switch' })).toBeVisible();

    await page.getByLabel('Action').selectOption('none');
    await page.getByLabel('Reason').fill('Too short');
    await page.getByRole('button', { name: 'Record decision' }).click();
    await expect(page.getByText(/at least 30 characters/i)).toBeVisible();

    await page
      .getByLabel('Reason')
      .fill('Wind machine gearbox under inspection; accepting moderate bud loss on outer rows.');
    await page.getByRole('button', { name: 'Record decision' }).click();
    await expect(page.getByText(/Decision recorded/i)).toBeVisible();
  });

  test('Thermometer shed records a new logger reading', async ({ page }) => {
    await openApp(page, '/shed', ADMIN);
    await expect(page.getByRole('heading', { name: 'Thermometer shed' })).toBeVisible();
    await page.getByLabel('Minimum temperature').fill('-12.3');
    await page.getByRole('button', { name: 'Record reading' }).click();
    await expect(page.getByText(/Logger reading recorded/i)).toBeVisible();
  });
});
