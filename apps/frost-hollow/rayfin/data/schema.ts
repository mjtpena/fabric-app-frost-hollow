import { AppMarker } from './AppMarker.js';
import { FrostDecision } from './FrostDecision.js';
import { HardinessSample } from './HardinessSample.js';
import { LoggerReading } from './LoggerReading.js';
import { NightForecast } from './NightForecast.js';
import { Person } from './Person.js';
import { VineBlock } from './VineBlock.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  VineBlock: VineBlock;
  HardinessSample: HardinessSample;
  NightForecast: NightForecast;
  LoggerReading: LoggerReading;
  FrostDecision: FrostDecision;
};

export const schema = [
  Person,
  AppMarker,
  VineBlock,
  HardinessSample,
  NightForecast,
  LoggerReading,
  FrostDecision,
];
