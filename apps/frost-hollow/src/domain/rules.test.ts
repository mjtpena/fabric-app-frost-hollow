import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@x10/shared/data';

import { defs, type NightForecast, type Schema } from '../model';
import { seed } from '../seed';
import { FROST_CONFIG } from './config';
import {
  computeBlockMin,
  computeCallTime,
  computeInversion,
  computeKillFraction,
  computeProtectionGain,
  fitInversionGradient,
  nightTempAtHour,
  PermissionError,
  projectHardiness,
  RuleError,
  validateDecision,
} from './rules';
import { loadFrostState } from './store';

describe('Frost Hollow pure domain rules', () => {
  it('AC1: clear calm night pools cold in lower blocks; cloudy windy night gives lapse-corrected temp', () => {
    const clearCalm: NightForecast = {
      id: 'f1',
      night: '2026-01-15T00:00:00.000Z',
      tempMinC: -9,
      tempMeanC: -3,
      dewPointC: -7.5,
      windKmh: 0,
      cloudPct: 0,
      referenceElevM: 240,
      createdBy: 'admin',
    };
    const lowClear = computeBlockMin(clearCalm, 180, 0.05);
    const highClear = computeBlockMin(clearCalm, 260, 0.05);
    expect(lowClear.deltaTInvC).toBeCloseTo(5, 5);
    expect(lowClear.blockMinC).toBeCloseTo(-12, 5); // -9 - min(5, 0.05 * 60) = -12
    expect(lowClear.blockMinC).toBeLessThan(lowClear.refTempC);
    expect(highClear.blockMinC).toBeCloseTo(-9 - 0.0065 * 20, 4);

    const cloudyWindy: NightForecast = {
      ...clearCalm,
      cloudPct: 100,
      windKmh: 20,
    };
    const lowCloudy = computeBlockMin(cloudyWindy, 180, 0.05);
    const refCloudy = computeBlockMin(cloudyWindy, 240, 0.05);
    expect(lowCloudy.deltaTInvC).toBe(0);
    expect(lowCloudy.blockMinC).toBeCloseTo(refCloudy.blockMinC, 5);
  });

  it('AC2: K equals 0.10 at T_b = LT10 and 0.50 at T_b = LT50 when sigma_f = 0', () => {
    const atLt10 = computeKillFraction(-10, -14, -10, 0, 0);
    expect(atLt10.killFraction).toBeCloseTo(0.1, 3);

    const atLt50 = computeKillFraction(-10, -14, -14, 0, 0);
    expect(atLt50.killFraction).toBeCloseTo(0.5, 4);
  });

  it('AC3: fitting G_INV on seed loggers recovers the planted 0.05 ± 0.01', async () => {
    const store = createMemoryStore<Schema>(defs);
    const now = new Date('2026-01-20T18:00:00.000Z');
    await seed(store, {
      now,
      personas: [],
      people: [
        { id: 'p1', sub: 'demo-admin', displayName: 'Elena Vance', email: 'elena@example.com', isAdmin: true, createdAt: now.toISOString() },
        { id: 'p2', sub: 'demo-hand', displayName: 'Tomas Lind', email: 'tomas@example.com', isAdmin: false, createdAt: now.toISOString() },
      ],
    });
    const state = await loadFrostState(store);
    const { gInv, samplePairs } = fitInversionGradient(state.blocks, state.forecasts, state.readings);
    expect(samplePairs).toBeGreaterThan(20);
    expect(gInv).toBeGreaterThanOrEqual(0.04);
    expect(gInv).toBeLessThanOrEqual(0.06);
  });

  it('AC4: projecting through a warm spell raises LT50 by 0.3 °C per degree-day above 5 °C', () => {
    const base = { lt10C: -11, lt50C: -15, lt90C: -18 };
    // 3 warm days: 8°C (+3 DD), 10°C (+5 DD), 7°C (+2 DD) => 10 DD => +3.0 °C
    const projected = projectHardiness(base, [8, 10, 7], 'grape');
    expect(projected.lt50C).toBeCloseTo(-12, 5);
    expect(projected.lt10C).toBeCloseTo(-8, 5);
    expect(projected.lt90C).toBeCloseTo(-15, 5);

    // Cold days acclimate down by 0.15/day, floored at MAX_HARDINESS
    const cold = projectHardiness({ lt10C: -19, lt50C: -21.9, lt90C: -24 }, [-4, -5], 'peach');
    expect(cold.lt50C).toBe(FROST_CONFIG.MAX_HARDINESS.peach);
  });

  it('AC5: skipping protection at K > 20% is refused without a 30-character reason and admin role', () => {
    const highRisk = {
      killFraction: 0.34,
      block: {
        id: 'b1',
        name: 'Hollow South',
        variety: 'Pinot Noir',
        crop: 'grape' as const,
        elevationM: 185,
        transectM: 400,
        hectares: 3.2,
        protection: 'wind-machine' as const,
        createdBy: 'demo-admin',
      },
    };

    expect(() =>
      validateDecision({ assessment: highRisk, action: 'none', reason: 'Too short', isAdmin: true }),
    ).toThrow(RuleError);

    expect(() =>
      validateDecision({
        assessment: highRisk,
        action: 'none',
        reason: 'Wind machine gearbox under maintenance until tomorrow morning.',
        isAdmin: false,
      }),
    ).toThrow(PermissionError);

    expect(() =>
      validateDecision({
        assessment: highRisk,
        action: 'none',
        reason: 'Wind machine gearbox under maintenance until tomorrow morning.',
        isAdmin: true,
      }),
    ).not.toThrow();
  });

  it('Rule 4: protection gain, cosine cooling curve, and call time lead', () => {
    expect(computeInversion(0, 0)).toBe(5);
    expect(computeProtectionGain('wind-machine', 4, 2)).toBe(2);
    expect(computeProtectionGain('wind-machine', 0.8, 2)).toBe(0);
    expect(computeProtectionGain('heaters', 0, 15)).toBe(2.5);
    expect(computeProtectionGain('heaters', 0, 22)).toBe(0);

    expect(nightTempAtHour(0, -4, -12)).toBeCloseTo(-4, 5);
    expect(nightTempAtHour(12, -4, -12)).toBeCloseTo(-12, 5);

    const call = computeCallTime('wind-machine', -4, -12, -10);
    expect(call.callHourFromSunset).not.toBeNull();
    expect(call.callClockLabel).toMatch(/^\d{2}:\d{2}$/);
  });
});
