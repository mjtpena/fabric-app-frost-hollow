import { AppShell } from '@x10/shared/runtime';
import { Callout, PageHeader, Section } from '@x10/shared/ui';

import { FROST_CONFIG } from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
        <PageHeader title="About Frost Hollow" />

        <Section title="The problem">
          <p className="text-sm text-muted leading-relaxed">
            A deep midwinter freeze is a bud-kill risk for a vineyard or orchard, but the damage threshold is not fixed:
            buds harden in sustained cold and lose hardiness in a warm spell. Cold air also drains downhill and pools in
            low blocks on a still, clear night, so a −9 °C regional minimum becomes −12 °C in the hollow. Frost Hollow
            projects each block&apos;s bud hardiness, models nocturnal cold-air drainage from elevation and inversion,
            and computes kill probability and wind-machine or heater start times.
          </p>
        </Section>

        <Section title="Model rules and thresholds">
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted">
            <li>
              <strong>Hardiness projection:</strong> Deacclimation +{FROST_CONFIG.DEACC} °C per degree-day above{' '}
              {FROST_CONFIG.DEACC_THRESHOLD_C} °C; acclimation −{FROST_CONFIG.ACC} °C/day below{' '}
              {FROST_CONFIG.ACC_THRESHOLD_C} °C, floored at crop max hardiness (grape {FROST_CONFIG.MAX_HARDINESS.grape}°C,
              peach {FROST_CONFIG.MAX_HARDINESS.peach}°C, cherry {FROST_CONFIG.MAX_HARDINESS.cherry}°C, apple{' '}
              {FROST_CONFIG.MAX_HARDINESS.apple}°C, plum {FROST_CONFIG.MAX_HARDINESS.plum}°C).
            </li>
            <li>
              <strong>Inversion &amp; block minimum:</strong> ΔT_inv = {FROST_CONFIG.INV_MAX} × (1 − cloud/100) ×
              clamp(1 − wind/{FROST_CONFIG.INV_WIND_ZERO_KMH}, 0, 1). Default G_inv = {FROST_CONFIG.G_INV_DEFAULT} °C/m
              fitted from clear, calm logger nights; lapse rate {FROST_CONFIG.LAPSE_RATE} °C/m above reference elevation.
            </li>
            <li>
              <strong>Kill probability bands:</strong> &lt; 5% safe, 5–20% watch, &gt; 20% act, with σ_f ={' '}
              {FROST_CONFIG.SIGMA_F_LOGGED} °C when ≥ {FROST_CONFIG.LOGGED_MIN_READINGS} logger readings exist (else{' '}
              {FROST_CONFIG.SIGMA_F_DEFAULT} °C).
            </li>
            <li>
              <strong>Protection &amp; governance:</strong> Wind machines add up to {FROST_CONFIG.WIND_MACHINE_MAX_GAIN_C} °C
              (lead {FROST_CONFIG.WIND_MACHINE_LEAD_H} h, requires ΔT_inv ≥ {FROST_CONFIG.WIND_MACHINE_MIN_INV_C} °C);
              heaters add {FROST_CONFIG.HEATER_GAIN_C} °C up to {FROST_CONFIG.HEATER_MAX_WIND_KMH} km/h (lead{' '}
              {FROST_CONFIG.HEATER_LEAD_H} h). Skipping protection above 20% kill requires a{' '}
              {FROST_CONFIG.OVERRIDE_REASON_MIN}-character reason and Vineyard manager approval.
            </li>
          </ul>
        </Section>

        <Callout tone="info" title="Decision support notice">
          Frost Hollow supports vineyard frost-protection planning and record-keeping; it is not agronomic, insurance,
          or compliance advice. Always verify field thermometers before operating frost equipment.
        </Callout>
      </div>
    </AppShell>
  );
}
