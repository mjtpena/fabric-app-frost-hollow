import { useId } from 'react';
import { useReducedMotion, useThemeColors } from '@x10/shared/ui';

import { FROST_CONFIG } from '../domain/config';
import { formatNightHour, nightTempAtHour, type BlockAssessment } from '../domain/rules';
import type { NightForecast } from '../model';

export type ColdLakeLens = 'min' | 'kill' | 'margin' | 'protection' | 'elevation';

interface ColdLakeSceneProps {
  assessments: BlockAssessment[];
  forecast: NightForecast;
  gInv: number;
  lens: ColdLakeLens;
  hourOffset: number;
  selectedId: string | null;
  onSelect: (blockId: string) => void;
}

const VB_W = 1000;
const VB_H = 560;
const PAD_L = 56;
const PAD_R = 56;
const RIDGE_Y = 200;
const FLOOR_Y = 445;

export function ColdLakeScene({
  assessments,
  forecast,
  gInv,
  lens,
  hourOffset,
  selectedId,
  onSelect,
}: ColdLakeSceneProps) {
  const uid = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
  const colors = useThemeColors();
  const dark = colors.dark;

  if (assessments.length === 0) return null;

  const sorted = [...assessments].sort((a, b) => a.block.transectM - b.block.transectM);
  const minT = Math.min(...sorted.map((a) => a.block.transectM));
  const maxT = Math.max(...sorted.map((a) => a.block.transectM));
  const minE = Math.min(...sorted.map((a) => a.block.elevationM)) - 8;
  const maxE = Math.max(...sorted.map((a) => a.block.elevationM)) + 10;

  const xOf = (transectM: number) =>
    PAD_L + ((transectM - minT) / Math.max(1, maxT - minT)) * (VB_W - PAD_L - PAD_R);
  const yOf = (elevM: number) =>
    FLOOR_Y - ((elevM - minE) / Math.max(1, maxE - minE)) * (FLOOR_Y - RIDGE_Y);

  const tSunset = forecast.dewPointC + FROST_CONFIG.SUNSET_DEW_OFFSET_C;
  const deltaTInv = sorted[0]?.deltaTInvC ?? 0;

  // Cold lake level: rises as inversion strengthens and night cools toward 06:00
  const coolFraction = Math.sin((Math.PI / 2) * (hourOffset / FROST_CONFIG.NIGHT_DURATION_H));
  const effectiveInv = deltaTInv * (0.2 + 0.8 * coolFraction);
  const lakeDepthM = effectiveInv > 0.35 ? Math.min(forecast.referenceElevM - minE - 12, effectiveInv / Math.max(0.02, gInv) * 0.52) : 0;
  const lakeTopElevM = minE + 8 + lakeDepthM;
  const lakeY = yOf(lakeTopElevM);

  // Terrain polygon path
  const pts = sorted.map((a) => ({
    x: xOf(a.block.transectM),
    y: yOf(a.block.elevationM),
    a,
  }));

  const terrainLine = pts
    .map((p, i) => {
      if (i === 0) return `M 0 ${p.y - 12} L ${p.x} ${p.y}`;
      const prev = pts[i - 1];
      const cx = (prev.x + p.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(' ');
  const lastPt = pts[pts.length - 1];
  const terrainArea = `${terrainLine} L ${VB_W} ${lastPt.y - 12} L ${VB_W} ${VB_H} L 0 ${VB_H} Z`;

  // Palette tuned for both dusk-light and aurora-dark themes (no red+green kitsch)
  const skyTop = dark ? '#08111e' : '#cfe0f0';
  const skyMid = dark ? '#102238' : '#e4eef7';
  const skyLow = dark ? '#18334c' : '#f4f8fc';
  const terrainTop = dark ? '#1b2b3d' : '#8ea6bc';
  const terrainBot = dark ? '#0d1724' : '#5f7890';
  const lakeFillTop = dark ? 'rgba(110, 224, 240, 0.36)' : 'rgba(56, 152, 198, 0.30)';
  const lakeFillBot = dark ? 'rgba(58, 158, 214, 0.56)' : 'rgba(30, 108, 160, 0.44)';
  const lakeEdge = dark ? '#7ee8fa' : '#2c82b5';
  const moonFill = dark ? '#e8f4ff' : '#fffdf5';
  const labelFg = dark ? '#e6f1fa' : '#122436';
  const mutedFg = dark ? '#90aec8' : '#4a647c';

  const bandColor = (a: BlockAssessment) => {
    if (lens === 'protection') {
      if (a.block.protection === 'wind-machine') return dark ? '#7ee8fa' : '#0b7ea8';
      if (a.block.protection === 'heaters') return dark ? '#f6b868' : '#b86214';
      return dark ? '#64798e' : '#7a8ea1';
    }
    if (lens === 'elevation') {
      return a.block.elevationM < 205 ? (dark ? '#7ee8fa' : '#1478a8') : dark ? '#a7c0d8' : '#4c6882';
    }
    if (a.band === 'act') return dark ? '#f59e6c' : '#c2521a';
    if (a.band === 'watch') return dark ? '#e9c46a' : '#a87612';
    return dark ? '#7ee8fa' : '#1c7c9e';
  };

  const lensReadout = (a: BlockAssessment, currentTempC: number) => {
    switch (lens) {
      case 'min':
        return `${currentTempC.toFixed(1)}°`;
      case 'kill':
        return `${Math.round(a.killFraction * 100)}%`;
      case 'margin':
        return `${a.marginC >= 0 ? '+' : ''}${a.marginC.toFixed(1)}°`;
      case 'protection':
        return a.block.protection === 'wind-machine'
          ? 'Fan'
          : a.block.protection === 'heaters'
            ? 'Heat'
            : 'Open';
      case 'elevation':
        return `${Math.round(a.block.elevationM)}m`;
    }
  };

  // Deterministic stars for dark mode
  const stars = [
    [95, 42, 1.4], [180, 74, 1.1], [270, 36, 1.6], [360, 62, 1.0],
    [475, 48, 1.3], [560, 82, 1.2], [650, 38, 1.5], [740, 66, 1.1],
    [840, 44, 1.4], [910, 78, 1.2], [140, 108, 1.0], [420, 102, 1.1],
  ];

  return (
    <div
      className="relative h-full w-[calc(100%-var(--side-w,0px))] select-none overflow-hidden"
      data-testid="cold-lake-stage"
    >
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        role="img"
        aria-label={`Cold lake valley cross-section at ${formatNightHour(hourOffset)} showing ${assessments.length} vineyard and orchard blocks`}
      >
        <defs>
          <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={skyTop} />
            <stop offset="55%" stopColor={skyMid} />
            <stop offset="100%" stopColor={skyLow} />
          </linearGradient>
          <linearGradient id={`terrain-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={terrainTop} />
            <stop offset="100%" stopColor={terrainBot} />
          </linearGradient>
          <linearGradient id={`lake-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={lakeFillTop} />
            <stop offset="100%" stopColor={lakeFillBot} />
          </linearGradient>
          <linearGradient id={`aurora-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="40%" stopColor="#5eead4" stopOpacity={dark ? '0.16' : '0.07'} />
            <stop offset="70%" stopColor="#818cf8" stopOpacity={dark ? '0.14' : '0.05'} />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`valley-clip-${uid}`}>
            <rect x="0" y={lakeY} width={VB_W} height={VB_H - lakeY} />
          </clipPath>
        </defs>

        {/* Sky */}
        <rect x="0" y="0" width={VB_W} height={VB_H} fill={`url(#sky-${uid})`} />

        {/* Subtle aurora ribbon on clear nights */}
        {forecast.cloudPct < 50 && (
          <path
            d={`M 0 110 Q 260 52, 520 96 T ${VB_W} 78 L ${VB_W} 152 Q 700 128, 480 156 T 0 148 Z`}
            fill={`url(#aurora-${uid})`}
          />
        )}

        {/* Stars (visible when clear) */}
        {dark &&
          forecast.cloudPct < 60 &&
          stars.map(([sx, sy, sr], idx) => (
            <circle
              key={idx}
              cx={sx}
              cy={sy}
              r={sr}
              fill="#e2f1ff"
              opacity={0.45 + (idx % 3) * 0.2}
            />
          ))}

        {/* Low crescent moon */}
        <g transform="translate(835, 92)" opacity={forecast.cloudPct > 70 ? 0.25 : 0.92}>
          <circle cx="0" cy="0" r="18" fill={moonFill} />
          <circle cx="7" cy="-4" r="15" fill={skyTop} />
        </g>

        {/* Cloud deck on cloudy nights */}
        {forecast.cloudPct >= 50 && (
          <g opacity={Math.min(0.65, forecast.cloudPct / 120)}>
            <ellipse cx="260" cy="94" rx="180" ry="26" fill={dark ? '#2b3e54' : '#b7cadc'} />
            <ellipse cx="560" cy="84" rx="220" ry="30" fill={dark ? '#25374c' : '#c2d3e2'} />
            <ellipse cx="820" cy="100" rx="160" ry="24" fill={dark ? '#2b3e54' : '#b7cadc'} />
          </g>
        )}

        {/* Reference elevation dashed line */}
        <line
          x1={PAD_L - 20}
          y1={yOf(forecast.referenceElevM)}
          x2={VB_W - PAD_R + 20}
          y2={yOf(forecast.referenceElevM)}
          stroke={mutedFg}
          strokeDasharray="4 6"
          strokeOpacity="0.45"
        />
        <text
          x={VB_W - PAD_R + 18}
          y={yOf(forecast.referenceElevM) - 6}
          textAnchor="end"
          fontSize="11"
          fontFamily="var(--font-mono)"
          fill={mutedFg}
        >
          Ref {forecast.referenceElevM}m · T_ref {(sorted[0]?.refTempC ?? forecast.tempMinC).toFixed(1)}°C
        </text>

        {/* Cold lake mist filling the valley bowl */}
        {lakeDepthM > 1 && (
          <g data-testid="cold-lake-mist">
            <rect
              x="0"
              y={lakeY}
              width={VB_W}
              height={VB_H - lakeY}
              fill={`url(#lake-${uid})`}
            />
            <path
              d={`M 0 ${lakeY} Q 250 ${lakeY - (reduced ? 0 : 4)}, 500 ${lakeY} T ${VB_W} ${lakeY}`}
              fill="none"
              stroke={lakeEdge}
              strokeWidth="2"
              strokeOpacity="0.85"
            />
            <text
              x={VB_W / 2}
              y={lakeY - 8}
              textAnchor="middle"
              fontSize="11"
              fontFamily="var(--font-mono)"
              fill={lakeEdge}
            >
              Cold lake · ΔT_inv {effectiveInv.toFixed(1)}°C · {formatNightHour(hourOffset)}
            </text>
          </g>
        )}

        {/* Valley terrain cross-section */}
        <path d={terrainArea} fill={`url(#terrain-${uid})`} />
        <path d={terrainLine} fill="none" stroke={dark ? '#4b6884' : '#4a647c'} strokeWidth="2" />

        {/* Frost glaze along submerged terrain */}
        {lakeDepthM > 1 && (
          <path
            d={terrainLine}
            fill="none"
            stroke={lakeEdge}
            strokeWidth="3.5"
            strokeOpacity="0.65"
            clipPath={`url(#valley-clip-${uid})`}
          />
        )}

        {/* Blocks along the transect */}
        {pts.map(({ x, y, a }, idx) => {
          const isSelected = a.block.id === selectedId;
          const submerged = lakeDepthM > 1 && a.block.elevationM <= lakeTopElevM;
          const currentTempC = nightTempAtHour(hourOffset, tSunset, a.blockMinC);
          const tone = bandColor(a);
          const staggerY = idx % 2 === 0 ? -52 : -76;

          return (
            <g
              key={a.block.id}
              transform={`translate(${x}, ${y})`}
              className="cursor-pointer"
              onClick={() => onSelect(a.block.id)}
              role="button"
              tabIndex={0}
              aria-label={`${a.block.name}: ${currentTempC.toFixed(1)}°C, ${Math.round(a.killFraction * 100)}% kill`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(a.block.id);
                }
              }}
            >
              {/* Vine trellis or orchard tree silhouette */}
              {a.block.crop === 'grape' ? (
                <g stroke={submerged ? lakeEdge : mutedFg} strokeWidth="1.4" opacity="0.9">
                  <line x1="-10" y1="0" x2="-10" y2="-16" />
                  <line x1="10" y1="0" x2="10" y2="-16" />
                  <line x1="-12" y1="-11" x2="12" y2="-11" />
                  <line x1="-12" y1="-6" x2="12" y2="-6" />
                </g>
              ) : (
                <g stroke={submerged ? lakeEdge : mutedFg} strokeWidth="1.5" fill="none" opacity="0.9">
                  <line x1="0" y1="0" x2="0" y2="-16" />
                  <path d="M 0 -10 L -8 -18 M 0 -12 L 8 -19 M 0 -16 L -4 -22" />
                </g>
              )}

              {/* Wind machine tower or heater glow indicator */}
              {a.block.protection === 'wind-machine' && (
                <g transform="translate(15, 0)" opacity="0.85">
                  <line x1="0" y1="0" x2="0" y2="-24" stroke={dark ? '#a6c8e0' : '#35546e'} strokeWidth="1.5" />
                  <circle cx="0" cy="-24" r="3" fill={tone} />
                </g>
              )}
              {a.block.protection === 'heaters' && (
                <circle cx="-14" cy="-4" r="3.5" fill="#f59e6c" opacity="0.85" />
              )}

              {/* Selection ring */}
              {isSelected && (
                <circle
                  cx="0"
                  cy="-10"
                  r="20"
                  fill="none"
                  stroke={tone}
                  strokeWidth="2"
                  strokeDasharray="3 3"
                />
              )}

              {/* Stem to thermometer readout */}
              <line x1="0" y1="-18" x2="0" y2={staggerY + 14} stroke={tone} strokeWidth="1" strokeOpacity="0.6" />

              {/* Compact thermometer & readout pill */}
              <g transform={`translate(0, ${staggerY})`}>
                <rect
                  x="-26"
                  y="-12"
                  width="52"
                  height="24"
                  rx="6"
                  fill={dark ? 'rgba(12, 24, 38, 0.88)' : 'rgba(255, 255, 255, 0.92)'}
                  stroke={tone}
                  strokeWidth={isSelected ? '2' : '1.2'}
                />
                <circle cx="-18" cy="0" r="3.2" fill={tone} />
                <text
                  x="4"
                  y="4"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="var(--font-mono)"
                  fill={labelFg}
                >
                  {lensReadout(a, currentTempC)}
                </text>
              </g>

              {/* Block name below terrain line */}
              <text
                x="0"
                y={idx % 2 === 0 ? 18 : 31}
                textAnchor="middle"
                fontSize="10"
                fill={dark ? '#b6cfe4' : '#f4f8fc'}
                fontWeight={isSelected ? '700' : '500'}
              >
                {a.block.name.split(' ')[0]}
              </text>
            </g>
          );
        })}

        {/* Transect axis footer */}
        <text x={PAD_L} y={VB_H - 14} fontSize="11" fontFamily="var(--font-mono)" fill={dark ? '#89a8c4' : '#e6f0f8'}>
          0 m · West Ridge
        </text>
        <text
          x={VB_W / 2}
          y={VB_H - 14}
          textAnchor="middle"
          fontSize="11"
          fontFamily="var(--font-mono)"
          fill={dark ? '#89a8c4' : '#e6f0f8'}
        >
          Valley transect (2.0 km) · G_inv = {gInv.toFixed(3)} °C/m
        </text>
        <text
          x={VB_W - PAD_R}
          y={VB_H - 14}
          textAnchor="end"
          fontSize="11"
          fontFamily="var(--font-mono)"
          fill={dark ? '#89a8c4' : '#e6f0f8'}
        >
          2,000 m · East Crest
        </text>
      </svg>
    </div>
  );
}
