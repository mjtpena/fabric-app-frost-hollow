import type { DataStore } from '@x10/shared/data';

import {
  limits,
  type CropKind,
  type FrostDecision,
  type HardinessSample,
  type LoggerReading,
  type NightForecast,
  type ProtectionKind,
  type Schema,
  type VineBlock,
} from '../model';
import { evaluateBlock, fitInversionGradient, RuleError, validateDecision, type BlockAssessment } from './rules';

export interface FrostState {
  blocks: VineBlock[];
  samples: HardinessSample[];
  forecasts: NightForecast[];
  readings: LoggerReading[];
  decisions: FrostDecision[];
  gInv: number;
  gInvPairs: number;
}

export async function loadFrostState(store: DataStore<Schema>): Promise<FrostState> {
  const [blocks, samples, forecasts, readings, decisions] = await Promise.all([
    store.repo('VineBlock').list(),
    store.repo('HardinessSample').list(),
    store.repo('NightForecast').list(),
    store.repo('LoggerReading').list(),
    store.repo('FrostDecision').list(),
  ]);

  blocks.sort((a, b) => a.transectM - b.transectM);
  forecasts.sort((a, b) => b.night.localeCompare(a.night));
  samples.sort((a, b) => b.sampledOn.localeCompare(a.sampledOn));
  readings.sort((a, b) => b.at.localeCompare(a.at));
  decisions.sort((a, b) => b.decidedAt.localeCompare(a.decidedAt));

  const { gInv, samplePairs } = fitInversionGradient(blocks, forecasts, readings);

  return {
    blocks,
    samples,
    forecasts,
    readings,
    decisions,
    gInv,
    gInvPairs: samplePairs,
  };
}

export function assessNight(
  state: FrostState,
  forecast: NightForecast,
  nowIso: string = new Date().toISOString(),
): BlockAssessment[] {
  const nightKey = forecast.night.slice(0, 10);
  const decisionByBlock = new Map<string, FrostDecision>();
  for (const d of state.decisions) {
    if (d.night.slice(0, 10) === nightKey && !decisionByBlock.has(d.blockId)) {
      decisionByBlock.set(d.blockId, d);
    }
  }

  return state.blocks.map((block) =>
    evaluateBlock({
      block,
      samples: state.samples,
      forecasts: state.forecasts,
      targetForecast: forecast,
      readings: state.readings,
      gInv: state.gInv,
      decision: decisionByBlock.get(block.id) ?? null,
      nowIso,
    }),
  );
}

export async function addVineBlock(
  store: DataStore<Schema>,
  input: {
    name: string;
    variety: string;
    crop: CropKind;
    elevationM: number;
    transectM: number;
    hectares: number;
    protection: ProtectionKind;
    createdBy: string;
  },
): Promise<VineBlock> {
  const name = input.name.trim();
  if (name.length < limits.blockNameMin || name.length > limits.blockNameMax) {
    throw new RuleError(`Block name must be ${limits.blockNameMin}–${limits.blockNameMax} characters.`);
  }
  return store.repo('VineBlock').create({
    ...input,
    name,
    variety: input.variety.trim().slice(0, limits.varietyMax),
  });
}

export async function addHardinessSample(
  store: DataStore<Schema>,
  input: {
    blockId: string;
    sampledOn: string;
    lt10C: number;
    lt50C: number;
    lt90C: number;
    buds: number;
    createdBy: string;
  },
): Promise<HardinessSample> {
  if (!(input.lt10C > input.lt50C && input.lt50C > input.lt90C)) {
    throw new RuleError('Hardiness temperatures must satisfy LT10 > LT50 > LT90 (e.g. -11 > -14 > -17).');
  }
  if (input.buds < 5) {
    throw new RuleError('Sample at least 5 buds for a reliable hardiness reading.');
  }
  return store.repo('HardinessSample').create(input);
}

export async function addNightForecast(
  store: DataStore<Schema>,
  input: {
    night: string;
    tempMinC: number;
    tempMeanC: number;
    dewPointC: number;
    windKmh: number;
    cloudPct: number;
    referenceElevM: number;
    createdBy: string;
  },
): Promise<NightForecast> {
  if (input.cloudPct < 0 || input.cloudPct > 100) {
    throw new RuleError('Cloud cover must be between 0% and 100%.');
  }
  if (input.windKmh < 0) {
    throw new RuleError('Wind speed cannot be negative.');
  }
  return store.repo('NightForecast').create(input);
}

export async function addLoggerReading(
  store: DataStore<Schema>,
  input: {
    blockId: string;
    at: string;
    tempC: number;
    createdBy: string;
  },
): Promise<LoggerReading> {
  return store.repo('LoggerReading').create(input);
}

export async function importLoggerCsv(
  store: DataStore<Schema>,
  csvText: string,
  blocks: VineBlock[],
  createdBy: string,
): Promise<number> {
  const byName = new Map(blocks.map((b) => [b.name.toLowerCase(), b.id]));
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  let imported = 0;
  for (const line of lines) {
    if (line.toLowerCase().startsWith('block,')) continue;
    const parts = line.split(',').map((p) => p.trim());
    if (parts.length < 3) continue;
    const [blockName, atRaw, tempRaw] = parts;
    const blockId = byName.get(blockName.toLowerCase());
    const tempC = Number(tempRaw);
    if (!blockId || !Number.isFinite(tempC) || Number.isNaN(Date.parse(atRaw))) continue;
    await store.repo('LoggerReading').create({
      blockId,
      at: new Date(atRaw).toISOString(),
      tempC,
      createdBy,
    });
    imported += 1;
  }
  if (imported === 0) {
    throw new RuleError('No valid rows found. Expected CSV columns: block,at,tempC');
  }
  return imported;
}

export async function recordFrostDecision(
  store: DataStore<Schema>,
  params: {
    assessment: BlockAssessment;
    night: string;
    action: ProtectionKind;
    reason?: string;
    decidedBy: string;
    isAdmin: boolean;
    nowIso?: string;
  },
): Promise<FrostDecision> {
  validateDecision({
    assessment: params.assessment,
    action: params.action,
    reason: params.reason,
    isAdmin: params.isAdmin,
  });

  return store.repo('FrostDecision').create({
    blockId: params.assessment.block.id,
    night: params.night,
    action: params.action,
    modelAction: params.assessment.modelAction,
    reason: params.reason?.trim() ? params.reason.trim().slice(0, limits.reasonMax) : null,
    decidedBy: params.decidedBy,
    decidedAt: params.nowIso ?? new Date().toISOString(),
  });
}
