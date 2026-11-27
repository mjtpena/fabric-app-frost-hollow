import type { DataStore } from '@x10/shared/data';
import { addDays } from '@x10/shared/lib';
import type { SeedContext } from '@x10/shared/runtime';

import type { CropKind, ProtectionKind, Schema, VineBlock } from './model';

/** Deterministic PRNG (Mulberry32) so seed is 100% reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface BlockSpec {
  name: string;
  variety: string;
  crop: CropKind;
  elevationM: number;
  transectM: number;
  hectares: number;
  protection: ProtectionKind;
  lt10C: number;
  lt50C: number;
  lt90C: number;
  sampleAgeDays: number;
}

const BLOCK_SPECS: BlockSpec[] = [
  { name: 'West Ridge', variety: 'Riesling', crop: 'grape', elevationM: 258, transectM: 80, hectares: 3.4, protection: 'none', lt10C: -14.0, lt50C: -17.5, lt90C: -20.5, sampleAgeDays: 4 },
  { name: 'Upper Terrace', variety: 'Honeycrisp', crop: 'apple', elevationM: 248, transectM: 240, hectares: 2.8, protection: 'none', lt10C: -16.0, lt50C: -19.5, lt90C: -22.5, sampleAgeDays: 5 },
  { name: 'North Bench', variety: 'Chardonnay', crop: 'grape', elevationM: 236, transectM: 410, hectares: 4.1, protection: 'wind-machine', lt10C: -12.5, lt50C: -15.5, lt90C: -18.5, sampleAgeDays: 3 },
  { name: 'Stony Slope', variety: 'Bing', crop: 'cherry', elevationM: 222, transectM: 580, hectares: 2.2, protection: 'wind-machine', lt10C: -12.0, lt50C: -15.0, lt90C: -18.0, sampleAgeDays: 6 },
  { name: 'Mill Draw', variety: 'Pinot Noir', crop: 'grape', elevationM: 204, transectM: 760, hectares: 3.6, protection: 'wind-machine', lt10C: -10.8, lt50C: -13.4, lt90C: -16.0, sampleAgeDays: 7 },
  { name: 'Creek Bend', variety: 'Redhaven', crop: 'peach', elevationM: 188, transectM: 920, hectares: 2.5, protection: 'heaters', lt10C: -9.8, lt50C: -12.2, lt90C: -14.8, sampleAgeDays: 7 },
  { name: 'Hollow Floor', variety: 'Merlot', crop: 'grape', elevationM: 180, transectM: 1060, hectares: 3.9, protection: 'heaters', lt10C: -10.0, lt50C: -12.5, lt90C: -15.0, sampleAgeDays: 4 },
  { name: 'Alder Basin', variety: 'Elberta', crop: 'peach', elevationM: 184, transectM: 1210, hectares: 2.1, protection: 'wind-machine', lt10C: -9.6, lt50C: -12.0, lt90C: -14.6, sampleAgeDays: 8 },
  { name: 'Lower Meadow', variety: 'Pinot Gris', crop: 'grape', elevationM: 196, transectM: 1360, hectares: 3.2, protection: 'wind-machine', lt10C: -10.5, lt50C: -13.0, lt90C: -15.8, sampleAgeDays: 12 },
  { name: 'East Swale', variety: 'Stanley', crop: 'plum', elevationM: 212, transectM: 1510, hectares: 1.9, protection: 'none', lt10C: -12.5, lt50C: -15.8, lt90C: -18.8, sampleAgeDays: 5 },
  { name: 'Orchard Rise', variety: 'Lapins', crop: 'cherry', elevationM: 228, transectM: 1650, hectares: 2.7, protection: 'wind-machine', lt10C: -13.0, lt50C: -16.0, lt90C: -19.0, sampleAgeDays: 4 },
  { name: 'Birch Knoll', variety: 'Cabernet Franc', crop: 'grape', elevationM: 242, transectM: 1790, hectares: 3.5, protection: 'none', lt10C: -13.8, lt50C: -17.0, lt90C: -20.0, sampleAgeDays: 6 },
  { name: 'High Spur', variety: 'Gala', crop: 'apple', elevationM: 252, transectM: 1900, hectares: 2.4, protection: 'none', lt10C: -16.5, lt50C: -20.0, lt90C: -23.0, sampleAgeDays: 5 },
  { name: 'East Crest', variety: 'Riesling', crop: 'grape', elevationM: 260, transectM: 1990, hectares: 3.0, protection: 'none', lt10C: -14.5, lt50C: -18.0, lt90C: -21.0, sampleAgeDays: 3 },
];

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const [admin, hand] = ctx.people;
  const rand = mulberry32(10092026);
  const blockRepo = store.repo('VineBlock');
  const sampleRepo = store.repo('HardinessSample');
  const forecastRepo = store.repo('NightForecast');
  const loggerRepo = store.repo('LoggerReading');
  const decisionRepo = store.repo('FrostDecision');

  const createdBlocks: VineBlock[] = [];
  for (const spec of BLOCK_SPECS) {
    const b = await blockRepo.create({
      name: spec.name,
      variety: spec.variety,
      crop: spec.crop,
      elevationM: spec.elevationM,
      transectM: spec.transectM,
      hectares: spec.hectares,
      protection: spec.protection,
      createdBy: admin.sub,
    });
    createdBlocks.push(b);

    await sampleRepo.create({
      blockId: b.id,
      sampledOn: addDays(ctx.now, -spec.sampleAgeDays),
      lt10C: spec.lt10C,
      lt50C: spec.lt50C,
      lt90C: spec.lt90C,
      buds: 30,
      createdBy: hand.sub,
    });
  }

  // 20 past nights of forecasts + loggers (with warm spell at days -6..-4, clear calm nights for G_INV = 0.05 fit)
  const refElev = 245;
  for (let d = 20; d >= 1; d -= 1) {
    const nightIso = addDays(ctx.now, -d);
    const isWarmSpell = d >= 4 && d <= 6;
    const isClearCalm = !isWarmSpell && d % 3 !== 0;
    const tempMinC = isWarmSpell ? 2.5 : isClearCalm ? -7.5 - (d % 3) * 0.8 : -4.5;
    const tempMeanC = isWarmSpell ? 8.5 : isClearCalm ? -2.0 : -1.0;
    const dewPointC = isWarmSpell ? 1.0 : tempMinC + 1.5;
    const windKmh = isClearCalm ? 1.5 : 16;
    const cloudPct = isClearCalm ? 8 : 80;

    await forecastRepo.create({
      night: nightIso,
      tempMinC,
      tempMeanC,
      dewPointC,
      windKmh,
      cloudPct,
      referenceElevM: refElev,
      createdBy: admin.sub,
    });

    // Logger readings on past nights: plant G_INV = 0.05 °C/m on clear, calm nights
    if (isClearCalm) {
      const tRef = Math.min(tempMinC, dewPointC - 1.5);
      for (let bi = 0; bi < createdBlocks.length; bi += 1) {
        const b = createdBlocks[bi];
        // Make East Swale logger silent for the last 5 days so TodayPanel catches it
        if (b.name === 'East Swale' && d <= 5) continue;
        // Record readings on representative blocks below and above ref
        if (bi % 2 !== 0 && b.elevationM > 220) continue;
        const dh = Math.max(0, refElev - b.elevationM);
        const noise = (rand() - 0.5) * 0.25;
        const obsTemp =
          b.elevationM < refElev
            ? tRef - Math.min(5, 0.05 * dh) + noise
            : tRef - 0.0065 * (b.elevationM - refElev) + noise;
        await loggerRepo.create({
          blockId: b.id,
          at: nightIso,
          tempC: Number(obsTemp.toFixed(2)),
          createdBy: hand.sub,
        });
      }
    }
  }

  // Tonight: clear and calm, -9 °C reference minimum, cold lake pooling in lowest four blocks
  const tonightIso = addDays(ctx.now, 0);
  await forecastRepo.create({
    night: tonightIso,
    tempMinC: -9.0,
    tempMeanC: -3.2,
    dewPointC: -7.5,
    windKmh: 1.5,
    cloudPct: 5,
    referenceElevM: refElev,
    createdBy: admin.sub,
  });

  // Tomorrow night: cloudy & windy (drains the cold lake visibly when selected)
  await forecastRepo.create({
    night: addDays(ctx.now, 1),
    tempMinC: -7.0,
    tempMeanC: -2.0,
    dewPointC: -6.5,
    windKmh: 22.0,
    cloudPct: 90,
    referenceElevM: refElev,
    createdBy: admin.sub,
  });

  // One decision to skip protection on Alder Basin with a valid 30+ char reason
  const alderBasin = createdBlocks.find((b) => b.name === 'Alder Basin');
  if (alderBasin) {
    await decisionRepo.create({
      blockId: alderBasin.id,
      night: tonightIso,
      action: 'none',
      modelAction: 'wind-machine',
      reason: 'Tower bearing inspection scheduled at dawn; accepting moderate bud loss on outer rows.',
      decidedBy: admin.sub,
      decidedAt: ctx.now.toISOString(),
    });
  }
}
