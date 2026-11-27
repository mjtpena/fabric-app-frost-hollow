import type { CropKind } from '../model';

/**
 * Pure domain thresholds & constants for Frost Hollow (Day 10.9).
 * Illustrative midwinter bud-hardiness and nocturnal inversion model.
 */
export const FROST_CONFIG = {
  /** Deacclimation rate (°C per degree-day above 5 °C). */
  DEACC: 0.3,
  /** Deacclimation threshold mean temperature (°C). */
  DEACC_THRESHOLD_C: 5,
  /** Acclimation rate (°C per day below 0 °C). */
  ACC: 0.15,
  /** Acclimation threshold mean temperature (°C). */
  ACC_THRESHOLD_C: 0,
  /** Maximum midwinter bud hardiness LT50 (°C) per crop. */
  MAX_HARDINESS: {
    grape: -26,
    peach: -22,
    cherry: -24,
    apple: -28,
    plum: -26,
  } satisfies Record<CropKind, number>,

  /** Maximum nocturnal radiation inversion (°C) on a clear, calm night. */
  INV_MAX: 5,
  /** Wind speed (km/h) at which inversion is fully mixed out. */
  INV_WIND_ZERO_KMH: 12,
  /** Default inversion gradient (°C per metre below reference elevation). */
  G_INV_DEFAULT: 0.05,
  /** Standard environmental lapse rate above reference elevation (°C/m). */
  LAPSE_RATE: 0.0065,
  /** Clear/calm thresholds for dew-point depression adjustment. */
  CLEAR_CLOUD_MAX_PCT: 25,
  CALM_WIND_MAX_KMH: 5,
  DEW_POINT_OFFSET_C: 1.5,

  /** Standard normal quantile for 10% (LT10 vs LT50). */
  Z_LT10: 1.2816,
  /** Forecast uncertainty σ_f (°C) without local logger calibration. */
  SIGMA_F_DEFAULT: 1.5,
  /** Forecast uncertainty σ_f (°C) with ≥ 5 logger readings. */
  SIGMA_F_LOGGED: 1.0,
  LOGGED_MIN_READINGS: 5,

  /** Kill fraction band thresholds. */
  KILL_WATCH: 0.05,
  KILL_ACT: 0.2,

  /** Protection parameters. */
  WIND_MACHINE_MAX_GAIN_C: 2.0,
  WIND_MACHINE_INV_FACTOR: 0.5,
  WIND_MACHINE_MIN_INV_C: 1.0,
  WIND_MACHINE_LEAD_H: 2,
  HEATER_GAIN_C: 2.5,
  HEATER_MAX_WIND_KMH: 20,
  HEATER_LEAD_H: 1,

  /** Night cooling curve defaults (18:00 sunset to 06:00 minimum = 12 h). */
  SUNSET_HOUR: 18,
  NIGHT_DURATION_H: 12,
  SUNSET_DEW_OFFSET_C: 2,
  CALL_MARGIN_C: 1,

  /** Governance & Today panel thresholds. */
  OVERRIDE_REASON_MIN: 30,
  SAMPLE_STALE_DAYS: 10,
  CALL_SOON_HOURS: 6,
  LOGGER_SILENT_HOURS: 36,
} as const;
