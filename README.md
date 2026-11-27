# Frost Hollow

Track each vineyard or orchard block's measured bud hardiness, project it through the forecast, estimate each block's nocturnal minimum from elevation and inversion, and calculate bud-kill probability and start times for wind machines or heaters.

![Screenshot](apps/frost-hollow/docs/screenshot.png)


## This repository

```text
apps/frost-hollow/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## Problem & Standard

A deep midwinter freeze threatens dormant buds, but hardiness shifts daily: buds acclimate in sustained cold and deacclimate during warm spells. On clear, calm nights, cold air drains downhill and pools in low blocks, turning a −9 °C regional minimum into −12 °C in the hollow. Frost Hollow implements a transparent differential-thermal-analysis (DTA) hardiness projection and nocturnal radiation-inversion model so growers run wind machines and heaters on data rather than hunches.

## What It Looks Like

- **Centrepiece (The Cold Lake):** A midwinter valley cross-section SVG drawn from the 14 blocks' elevations along a 2 km transect, with vineyard trellises, orchard trees, and a shimmering cold lake that drains away on cloudy, windy nights.
- **Lenses (1–5):** Block min (`T_b`), Kill %, Hardiness margin, Protection coverage, and Elevation.
- **Tools:** Thermometer shed (logger readings & CSV import), Bud diary (DTA samples), Night watch (forecast entry), Fan switch (protection calls & manager override governance), and Frost log (forecast vs logger chart).
- **Fallbacks:** Full accessible List view (`ViewToggle`), reduced-motion support, and responsive 390 px mobile layout.

## Prerequisites

- Microsoft Fabric Apps workload on a Fabric capacity with Edit permission
- Node.js 20+

## Run Locally

```bash
npm install # at repo root
cd apps/frost-hollow
npm run dev        # Demo mode with deterministic seed & persona switcher (port 5331)
npm run dev:fabric # Connected to Microsoft Fabric
```

## Deploy

```bash
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
npm run seed:fabric -- --admin-email you@org.com
```

Assign the Vineyard manager role (`isAdmin: true`) in the `Person` table for override approvals.

## How It Works

| Entity | Purpose | Row Security |
| --- | --- | --- |
| `VineBlock` | Block elevation, transect, crop, protection | Read all authenticated; write owner (`createdBy`) |
| `HardinessSample` | Measured LT10/LT50/LT90 DTA samples | Read all authenticated; write owner (`createdBy`) |
| `NightForecast` | Regional min/mean/dew/wind/cloud forecast | Read all authenticated; write owner (`createdBy`) |
| `LoggerReading` | Field thermometer readings for `G_inv` fit | Read all authenticated; write owner (`createdBy`) |
| `FrostDecision` | Append-only protection calls & overrides | Read all authenticated; create owner (`decidedBy`), no update/delete |

## Known Limits

- Manager-only approval for skipping protection above 20% kill is enforced in `src/domain/rules.ts` (`validateDecision`), as Rayfin's row policy DSL does not evaluate cross-entity risk thresholds.
- Illustrative midwinter model; does not model spring budbreak phenology or labour scheduling.

## Later

- Direct IoT telemetry ingestion from field thermistors.
- Multi-valley estate selector.

## Gallery

**12 Days of Fabric Apps: Day 10.9 – Frost Hollow**

Midwinter cold air pools in low vineyard blocks, turning a regional freeze into a localised bud-kill event. Frost Hollow projects each block's bud hardiness through warm and cold spells, fits the valley's nocturnal inversion gradient from field loggers, and visualises the cold lake across a 2 km transect. Switch nights to watch the lake drain, scrub through the cooling curve, and govern wind-machine and heater calls with auditable manager overrides—built on Microsoft Fabric Apps for AI at Work.

Tags: `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
