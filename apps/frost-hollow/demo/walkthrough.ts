import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Frost Hollow — Vineyard Cold Damage',
  scenes: [
    {
      name: 'Cold lake overview',
      say: 'On a still midwinter night, cold air drains downhill and pools in the valley floor.',
      act: async (page) => {
        await page.goto('/');
        await page.getByTestId('cold-lake-stage').waitFor();
      },
    },
    {
      name: 'Inversion drainage',
      say: 'Frost Hollow maps all fourteen blocks along the transect, showing the pale cold lake filling the hollow.',
      act: async (page) => {
        await page.getByLabel('Forecast night').selectOption({ index: 0 });
      },
    },
    {
      name: 'Lens switch',
      say: 'Switch to the Kill % lens to see which low blocks cross the twenty percent bud-kill threshold.',
      act: async (page) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Kill/ }).click();
      },
    },
    {
      name: 'Today focus',
      say: 'The Today panel ranks unaddressed high-risk blocks, upcoming fan start times, stale samples, and silent loggers.',
      act: async (page) => {
        await page.getByRole('button', { name: /Hollow Floor|Creek Bend/ }).first().click();
      },
    },
    {
      name: 'View-as switch',
      say: 'Toggle between Vineyard manager and Vineyard hand to inspect field checks versus override approvals.',
      act: async (page) => {
        await page.getByRole('radio', { name: 'Hand' }).click();
        await page.getByRole('radio', { name: 'Manager' }).click();
      },
    },
    {
      name: 'Fan switch governance',
      say: 'In Fan switch, skipping protection above twenty percent kill is blocked unless a manager enters a thirty-character reason.',
      act: async (page) => {
        await page.goto('/#/switch');
        await page.getByRole('heading', { name: 'Fan switch' }).waitFor();
      },
    },
  ],
};
