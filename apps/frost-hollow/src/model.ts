import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type CropKind = 'grape' | 'peach' | 'cherry' | 'apple' | 'plum';
export type ProtectionKind = 'none' | 'wind-machine' | 'heaters';

export const CROPS: CropKind[] = ['grape', 'peach', 'cherry', 'apple', 'plum'];
export const PROTECTIONS: ProtectionKind[] = ['none', 'wind-machine', 'heaters'];

export const limits = {
  blockNameMin: 3,
  blockNameMax: 60,
  varietyMax: 40,
  reasonMin: 30,
  reasonMax: 300,
} as const;

export interface VineBlock {
  id: string;
  name: string;
  variety: string;
  crop: CropKind;
  elevationM: number;
  transectM: number;
  hectares: number;
  protection: ProtectionKind;
  createdBy: string;
}

export interface HardinessSample {
  id: string;
  blockId: string;
  sampledOn: string;
  lt10C: number;
  lt50C: number;
  lt90C: number;
  buds: number;
  createdBy: string;
}

export interface NightForecast {
  id: string;
  night: string;
  tempMinC: number;
  tempMeanC: number;
  dewPointC: number;
  windKmh: number;
  cloudPct: number;
  referenceElevM: number;
  createdBy: string;
}

export interface LoggerReading {
  id: string;
  blockId: string;
  at: string;
  tempC: number;
  createdBy: string;
}

export interface FrostDecision {
  id: string;
  blockId: string;
  night: string;
  action: ProtectionKind;
  modelAction: ProtectionKind;
  reason: string | null;
  decidedBy: string;
  decidedAt: string;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  VineBlock: VineBlock;
  HardinessSample: HardinessSample;
  NightForecast: NightForecast;
  LoggerReading: LoggerReading;
  FrostDecision: FrostDecision;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  VineBlock: {
    name: 'VineBlock',
    fields: {
      id: 'uuid',
      name: 'text',
      variety: 'text',
      crop: 'set',
      elevationM: 'decimal',
      transectM: 'int',
      hectares: 'decimal',
      protection: 'set',
      createdBy: 'text',
    },
  },
  HardinessSample: {
    name: 'HardinessSample',
    fields: {
      id: 'uuid',
      blockId: 'uuid',
      sampledOn: 'date',
      lt10C: 'decimal',
      lt50C: 'decimal',
      lt90C: 'decimal',
      buds: 'int',
      createdBy: 'text',
    },
  },
  NightForecast: {
    name: 'NightForecast',
    fields: {
      id: 'uuid',
      night: 'date',
      tempMinC: 'decimal',
      tempMeanC: 'decimal',
      dewPointC: 'decimal',
      windKmh: 'decimal',
      cloudPct: 'int',
      referenceElevM: 'decimal',
      createdBy: 'text',
    },
  },
  LoggerReading: {
    name: 'LoggerReading',
    fields: {
      id: 'uuid',
      blockId: 'uuid',
      at: 'date',
      tempC: 'decimal',
      createdBy: 'text',
    },
  },
  FrostDecision: {
    name: 'FrostDecision',
    fields: {
      id: 'uuid',
      blockId: 'uuid',
      night: 'date',
      action: 'set',
      modelAction: 'set',
      reason: 'text',
      decidedBy: 'text',
      decidedAt: 'date',
    },
  },
};
