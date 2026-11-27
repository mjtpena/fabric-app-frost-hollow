/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  {
    sub: 'demo-admin',
    name: 'Elena Vance',
    email: 'elena@frosthollow.example',
    isAdmin: true,
    role: 'Vineyard manager',
  },
  {
    sub: 'demo-hand',
    name: 'Tomas Lind',
    email: 'tomas@frosthollow.example',
    isAdmin: false,
    role: 'Vineyard hand',
  },
];

export const config: AppConfig<Schema> = {
  appId: 'frost-hollow',
  title: 'Frost Hollow',
  tagline: 'Vineyard cold-air drainage & bud hardiness',
  accent: 'aurora',
  logoPaths: [
    'M2 15 Q7 19 12 19 Q17 19 22 15',
    'M3 18 L21 18',
    'M12 4 L12 14',
    'M8.5 7.5 L15.5 11.5',
    'M15.5 7.5 L8.5 11.5',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Cold lake', end: true },
    { to: '/shed', label: 'Thermometer shed' },
    { to: '/diary', label: 'Bud diary' },
    { to: '/watch', label: 'Night watch' },
    { to: '/switch', label: 'Fan switch' },
    { to: '/log', label: 'Frost log' },
    { to: '/about', label: 'About' },
  ],
};
