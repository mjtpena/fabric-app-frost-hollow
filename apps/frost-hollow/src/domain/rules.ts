export class RuleError extends Error {
  readonly category = 'validation';
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

export class PermissionError extends Error {
  readonly category = 'permission';
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

import type {
  CropKind,
  FrostDecision,
  HardinessSample,
  LoggerReading,
  NightForecast,
  ProtectionKind,
  VineBlock,
} from '../model';
import { FROST_CONFIG } from './config';

export type RiskBand = 'safe' | 'watch' | 'act';

export interface ProjectedHardiness {
  lt10C: number;
  lt50C: number;
  lt90C: number;
  deltaC: number;
}

export interface BlockAssessment {
  block: VineBlock;
  latestSample: HardinessSample | null;
  sampleAgeDays: number | null;
  hardiness: ProjectedHardiness;
  deltaTInvC: number;
  refTempC: number;
  blockMinC: number;
  protectedMinC: number;
  protectionGainC: number;
  killFraction: number;
  protectedKillFraction: number;
  band: RiskBand;
  marginC: number;
  modelAction: ProtectionKind;
  callHourFromSunset: number | null;
  callClockLabel: string | null;
  loggerCount: number;
  lastLoggerAt: string | null;
  loggerSilent: boolean;
  decision: FrostDecision | null;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** Standard normal CDF Φ(z) via Abramowitz & Stegun 7.1.26 (max error < 1.5e-7). */
export function normalCdf(z: number): number {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

/**
 * Rule 1: Project bud hardiness from the latest sample across daily mean temperatures.
 * - Tmean > 5 °C: LT50 += DEACC * (Tmean - 5)
 * - Tmean < 0 °C: LT50 -= ACC, floored at MAX_HARDINESS[crop]
 * - LT10 and LT90 keep their offsets from LT50.
 */
export function projectHardiness(
  sample: Pick<HardinessSample, 'lt10C' | 'lt50C' | 'lt90C'>,
  dailyMeanTempsC: number[],
  crop: CropKind,
): ProjectedHardiness {
  const floor = FROST_CONFIG.MAX_HARDINESS[crop];
  const off10 = sample.lt10C - sample.lt50C;
  const off90 = sample.lt90C - sample.lt50C;
  let lt50 = sample.lt50C;

  for (const tMean of dailyMeanTempsC) {
    if (tMean > FROST_CONFIG.DEACC_THRESHOLD_C) {
      lt50 += FROST_CONFIG.DEACC * (tMean - FROST_CONFIG.DEACC_THRESHOLD_C);
    } else if (tMean < FROST_CONFIG.ACC_THRESHOLD_C) {
      lt50 = Math.max(floor, lt50 - FROST_CONFIG.ACC);
    }
  }

  return {
    lt10C: lt50 + off10,
    lt50C: lt50,
    lt90C: lt50 + off90,
    deltaC: lt50 - sample.lt50C,
  };
}

/**
 * Rule 2a: Nocturnal inversion strength ΔT_inv = INV_MAX * (1 - cloud/100) * clamp(1 - wind/12, 0, 1).
 */
export function computeInversion(cloudPct: number, windKmh: number): number {
  const skyFactor = clamp(1 - cloudPct / 100, 0, 1);
  const windFactor = clamp(1 - windKmh / FROST_CONFIG.INV_WIND_ZERO_KMH, 0, 1);
  return FROST_CONFIG.INV_MAX * skyFactor * windFactor;
}

/**
 * Rule 2b: Reference minimum temperature. On clear, calm nights, T_ref = min(tempMinC, dewPointC - 1.5).
 */
export function computeRefTemp(
  forecast: Pick<NightForecast, 'tempMinC' | 'dewPointC' | 'cloudPct' | 'windKmh'>,
): number {
  const isClearCalm =
    forecast.cloudPct <= FROST_CONFIG.CLEAR_CLOUD_MAX_PCT &&
    forecast.windKmh <= FROST_CONFIG.CALM_WIND_MAX_KMH;
  if (isClearCalm) {
    return Math.min(forecast.tempMinC, forecast.dewPointC - FROST_CONFIG.DEW_POINT_OFFSET_C);
  }
  return forecast.tempMinC;
}

/**
 * Rule 2c: Block minimum temperature T_b from elevation and inversion.
 * - Below referenceElevM: T_ref - min(ΔT_inv, gInv * (ref - elev))
 * - Above referenceElevM: T_ref - 0.0065 * (elev - ref)
 */
export function computeBlockMin(
  forecast: Pick<NightForecast, 'tempMinC' | 'dewPointC' | 'cloudPct' | 'windKmh' | 'referenceElevM'>,
  elevationM: number,
  gInv: number = FROST_CONFIG.G_INV_DEFAULT,
): { refTempC: number; deltaTInvC: number; blockMinC: number } {
  const refTempC = computeRefTemp(forecast);
  const deltaTInvC = computeInversion(forecast.cloudPct, forecast.windKmh);

  let blockMinC: number;
  if (elevationM < forecast.referenceElevM) {
    const dropM = forecast.referenceElevM - elevationM;
    blockMinC = refTempC - Math.min(deltaTInvC, gInv * dropM);
  } else {
    const riseM = elevationM - forecast.referenceElevM;
    blockMinC = refTempC - FROST_CONFIG.LAPSE_RATE * riseM;
  }

  return { refTempC, deltaTInvC, blockMinC };
}

/**
 * Rule 2d: Fit inversion gradient G_INV (°C/m) by least squares over past clear, calm nights.
 * Uses readings for blocks below referenceElevM where ΔT_obs = T_ref - T_logger and Δh = ref - elev.
 */
export function fitInversionGradient(
  blocks: VineBlock[],
  forecasts: NightForecast[],
  readings: LoggerReading[],
): { gInv: number; samplePairs: number } {
  const blockById = new Map(blocks.map((b) => [b.id, b]));
  const forecastByDate = new Map(forecasts.map((f) => [f.night.slice(0, 10), f]));

  let sumDhDt = 0;
  let sumDh2 = 0;
  let pairs = 0;

  for (const r of readings) {
    const block = blockById.get(r.blockId);
    if (!block) continue;
    const fc = forecastByDate.get(r.at.slice(0, 10));
    if (!fc) continue;
    // Only clear, calm nights contribute to the radiation inversion fit.
    if (fc.cloudPct > FROST_CONFIG.CLEAR_CLOUD_MAX_PCT || fc.windKmh > FROST_CONFIG.CALM_WIND_MAX_KMH) {
      continue;
    }
    const dh = fc.referenceElevM - block.elevationM;
    if (dh <= 0) continue;
    const tRef = computeRefTemp(fc);
    const dt = tRef - r.tempC;
    if (dt < 0) continue;
    sumDhDt += dh * dt;
    sumDh2 += dh * dh;
    pairs += 1;
  }

  if (pairs < 3 || sumDh2 <= 0) {
    return { gInv: FROST_CONFIG.G_INV_DEFAULT, samplePairs: pairs };
  }

  const fitted = clamp(sumDhDt / sumDh2, 0.01, 0.15);
  return { gInv: fitted, samplePairs: pairs };
}

/**
 * Rule 3: Kill fraction K = Φ((LT50 - T_b) / sqrt(σ_b² + σ_f²))
 * where σ_b = (LT10 - LT50) / 1.2816 and σ_f = 1.0 (≥5 logger readings) or 1.5.
 */
export function computeKillFraction(
  lt10C: number,
  lt50C: number,
  blockMinC: number,
  loggerCount: number,
  sigmaFOverride?: number,
): { killFraction: number; band: RiskBand; sigmaB: number; sigmaF: number } {
  const sigmaB = Math.max(0.1, (lt10C - lt50C) / FROST_CONFIG.Z_LT10);
  const sigmaF =
    sigmaFOverride !== undefined
      ? sigmaFOverride
      : loggerCount >= FROST_CONFIG.LOGGED_MIN_READINGS
        ? FROST_CONFIG.SIGMA_F_LOGGED
        : FROST_CONFIG.SIGMA_F_DEFAULT;
  const denom = Math.sqrt(sigmaB * sigmaB + sigmaF * sigmaF);
  const killFraction = denom > 0 ? normalCdf((lt50C - blockMinC) / denom) : blockMinC <= lt50C ? 1 : 0;
  const band: RiskBand =
    killFraction > FROST_CONFIG.KILL_ACT
      ? 'act'
      : killFraction >= FROST_CONFIG.KILL_WATCH
        ? 'watch'
        : 'safe';
  return { killFraction, band, sigmaB, sigmaF };
}

/**
 * Rule 4a: Protection temperature gain (°C).
 * - wind-machine: min(2, 0.5 * ΔT_inv) only when ΔT_inv >= 1
 * - heaters: 2.5 °C only when wind <= 20 km/h
 */
export function computeProtectionGain(
  protection: ProtectionKind,
  deltaTInvC: number,
  windKmh: number,
): number {
  if (protection === 'wind-machine') {
    return deltaTInvC >= FROST_CONFIG.WIND_MACHINE_MIN_INV_C
      ? Math.min(FROST_CONFIG.WIND_MACHINE_MAX_GAIN_C, FROST_CONFIG.WIND_MACHINE_INV_FACTOR * deltaTInvC)
      : 0;
  }
  if (protection === 'heaters') {
    return windKmh <= FROST_CONFIG.HEATER_MAX_WIND_KMH ? FROST_CONFIG.HEATER_GAIN_C : 0;
  }
  return 0;
}

/**
 * Rule 4b: Night cooling curve T(t) = T_b + (T_sunset - T_b) * cos²(π/2 * t / duration).
 */
export function nightTempAtHour(
  hourFromSunset: number,
  tSunset: number,
  tMin: number,
  durationH: number = FROST_CONFIG.NIGHT_DURATION_H,
): number {
  const frac = clamp(hourFromSunset / durationH, 0, 1);
  const c = Math.cos((Math.PI / 2) * frac);
  return tMin + (tSunset - tMin) * c * c;
}

/** Format an hour offset from sunset (18:00) as HH:MM. */
export function formatNightHour(hourFromSunset: number): string {
  const totalMinutes = Math.round((FROST_CONFIG.SUNSET_HOUR + hourFromSunset) * 60);
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = Math.floor(wrapped / 60);
  const mm = wrapped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Rule 4c: Call time — hour the night curve crosses LT10 + 1 °C, minus start lead.
 * Returns null if the block never drops below LT10 + 1 °C.
 */
export function computeCallTime(
  protection: ProtectionKind,
  tSunset: number,
  tMin: number,
  lt10C: number,
  durationH: number = FROST_CONFIG.NIGHT_DURATION_H,
): { callHourFromSunset: number | null; callClockLabel: string | null } {
  const threshold = lt10C + FROST_CONFIG.CALL_MARGIN_C;
  if (tMin > threshold) {
    return { callHourFromSunset: null, callClockLabel: null };
  }
  let crossHour = 0;
  if (tSunset > threshold && tSunset > tMin) {
    const ratio = clamp((threshold - tMin) / (tSunset - tMin), 0, 1);
    crossHour = (2 / Math.PI) * Math.acos(Math.sqrt(ratio)) * durationH;
  }
  const lead =
    protection === 'wind-machine'
      ? FROST_CONFIG.WIND_MACHINE_LEAD_H
      : protection === 'heaters'
        ? FROST_CONFIG.HEATER_LEAD_H
        : 0;
  const callHour = Math.max(0, crossHour - lead);
  return { callHourFromSunset: callHour, callClockLabel: formatNightHour(callHour) };
}

/**
 * Evaluate a single VineBlock for a given NightForecast.
 */
export function evaluateBlock(params: {
  block: VineBlock;
  samples: HardinessSample[];
  forecasts: NightForecast[];
  targetForecast: NightForecast;
  readings: LoggerReading[];
  gInv: number;
  decision: FrostDecision | null;
  nowIso: string;
}): BlockAssessment {
  const { block, samples, forecasts, targetForecast, readings, gInv, decision, nowIso } = params;

  const blockSamples = samples
    .filter((s) => s.blockId === block.id)
    .sort((a, b) => b.sampledOn.localeCompare(a.sampledOn));
  const latestSample = blockSamples[0] ?? null;

  const targetDate = targetForecast.night.slice(0, 10);
  const sampleAgeDays = latestSample
    ? Math.max(
        0,
        Math.round(
          (Date.parse(targetDate) - Date.parse(latestSample.sampledOn.slice(0, 10))) / 86_400_000,
        ),
      )
    : null;

  // Daily mean temperatures between latest sample and target night
  const dailyMeans = latestSample
    ? forecasts
        .filter(
          (f) =>
            f.night.slice(0, 10) > latestSample.sampledOn.slice(0, 10) &&
            f.night.slice(0, 10) <= targetDate,
        )
        .sort((a, b) => a.night.localeCompare(b.night))
        .map((f) => f.tempMeanC)
    : [];

  const baseSample = latestSample ?? { lt10C: -11, lt50C: -14, lt90C: -17 };
  const hardiness = projectHardiness(baseSample, dailyMeans, block.crop);

  const { refTempC, deltaTInvC, blockMinC } = computeBlockMin(targetForecast, block.elevationM, gInv);

  const blockReadings = readings
    .filter((r) => r.blockId === block.id)
    .sort((a, b) => b.at.localeCompare(a.at));
  const loggerCount = blockReadings.length;
  const lastLoggerAt = blockReadings[0]?.at ?? null;
  const loggerSilent =
    lastLoggerAt === null ||
    (Date.parse(nowIso) - Date.parse(lastLoggerAt)) / 3_600_000 > FROST_CONFIG.LOGGER_SILENT_HOURS;

  const { killFraction, band } = computeKillFraction(
    hardiness.lt10C,
    hardiness.lt50C,
    blockMinC,
    loggerCount,
  );

  const protectionGainC = computeProtectionGain(block.protection, deltaTInvC, targetForecast.windKmh);
  const protectedMinC = blockMinC + protectionGainC;
  const { killFraction: protectedKillFraction } = computeKillFraction(
    hardiness.lt10C,
    hardiness.lt50C,
    protectedMinC,
    loggerCount,
  );

  const modelAction: ProtectionKind =
    band === 'act' && block.protection !== 'none' && protectionGainC > 0 ? block.protection : 'none';

  const tSunset = targetForecast.dewPointC + FROST_CONFIG.SUNSET_DEW_OFFSET_C;
  const { callHourFromSunset, callClockLabel } = computeCallTime(
    block.protection,
    tSunset,
    blockMinC,
    hardiness.lt10C,
  );

  return {
    block,
    latestSample,
    sampleAgeDays,
    hardiness,
    deltaTInvC,
    refTempC,
    blockMinC,
    protectedMinC,
    protectionGainC,
    killFraction,
    protectedKillFraction,
    band,
    marginC: blockMinC - hardiness.lt10C,
    modelAction,
    callHourFromSunset,
    callClockLabel,
    loggerCount,
    lastLoggerAt,
    loggerSilent,
    decision,
  };
}

/**
 * Rule 5: Validate a frost protection decision.
 * Skipping protection (action = 'none') on a block with K > 20% and protection available
 * requires a reason of 30+ characters and manager (admin) approval.
 */
export function validateDecision(params: {
  assessment: Pick<BlockAssessment, 'killFraction' | 'block'>;
  action: ProtectionKind;
  reason: string | null | undefined;
  isAdmin: boolean;
}): void {
  const { assessment, action, reason, isAdmin } = params;
  const isSkipAtHighRisk =
    action === 'none' &&
    assessment.killFraction > FROST_CONFIG.KILL_ACT &&
    assessment.block.protection !== 'none';

  if (isSkipAtHighRisk) {
    const trimmed = (reason ?? '').trim();
    if (trimmed.length < FROST_CONFIG.OVERRIDE_REASON_MIN) {
      throw new RuleError(
        `Skipping protection above 20% kill risk requires a reason of at least ${FROST_CONFIG.OVERRIDE_REASON_MIN} characters.`,
      );
    }
    if (!isAdmin) {
      throw new PermissionError('Only a Vineyard manager can approve skipping protection above 20% kill risk.');
    }
  }
}
