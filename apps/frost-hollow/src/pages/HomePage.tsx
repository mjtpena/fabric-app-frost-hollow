import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  ErrorPanel,
  FloatingPanel,
  Legend,
  LensBar,
  Skeleton,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
  type TodayItem,
} from '@x10/shared/ui';

import { FROST_CONFIG } from '../domain/config';
import { formatNightHour, type BlockAssessment } from '../domain/rules';
import { assessNight, loadFrostState } from '../domain/store';
import type { Schema } from '../model';
import { ColdLakeScene, type ColdLakeLens } from '../stage/ColdLakeScene';

const LENSES: { value: ColdLakeLens; label: string; key: string }[] = [
  { value: 'min', label: 'Block min', key: '1' },
  { value: 'kill', label: 'Kill %', key: '2' },
  { value: 'margin', label: 'Margin', key: '3' },
  { value: 'protection', label: 'Protection', key: '4' },
  { value: 'elevation', label: 'Elevation', key: '5' },
];

export function HomePage() {
  const { store, isAdmin } = useApp<Schema>();
  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<ColdLakeLens>('min');
  const [roleView, setRoleView] = useState<'manager' | 'hand'>(isAdmin ? 'manager' : 'hand');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [forecastId, setForecastId] = useState<string | null>(null);
  const [hourOffset, setHourOffset] = useState<number>(12); // 06:00 minimum by default

  const load = useCallback(() => loadFrostState(store), [store]);
  const { data: state, loading, error, reload } = useAsync(load, [load]);
  usePolling(reload, 5000);

  // Pick tonight (or selected forecast) from the upcoming/most recent forecasts
  const recentForecasts = useMemo(() => (state?.forecasts ?? []).slice(0, 4), [state]);
  const activeForecast = useMemo(() => {
    if (!recentForecasts.length) return null;
    if (forecastId) {
      const found = recentForecasts.find((f) => f.id === forecastId);
      if (found) return found;
    }
    // Prefer the clear/calm tonight forecast (second from top since tomorrow is +1 day)
    return recentForecasts.find((f) => f.cloudPct < 30) ?? recentForecasts[0];
  }, [recentForecasts, forecastId]);

  const assessments = useMemo<BlockAssessment[]>(() => {
    if (!state || !activeForecast) return [];
    return assessNight(state, activeForecast);
  }, [state, activeForecast]);

  const selected = useMemo(
    () => assessments.find((a) => a.block.id === selectedId) ?? null,
    [assessments, selectedId],
  );

  // TodayPanel: 3–5 ranked items
  const todayItems = useMemo<TodayItem[]>(() => {
    const items: TodayItem[] = [];
    for (const a of assessments) {
      if (a.band === 'act' && !a.decision) {
        items.push({
          id: `act-${a.block.id}`,
          title: `${a.block.name} · ${Math.round(a.killFraction * 100)}% kill`,
          meta: `No decision yet · T_b ${a.blockMinC.toFixed(1)}°C`,
          severity: 'bad',
        });
      }
    }
    for (const a of assessments) {
      if (a.callHourFromSunset !== null && a.callHourFromSunset <= FROST_CONFIG.CALL_SOON_HOURS && a.block.protection !== 'none') {
        items.push({
          id: `call-${a.block.id}`,
          title: `Start ${a.block.protection === 'wind-machine' ? 'fan' : 'heaters'} · ${a.block.name}`,
          meta: `Call by ${a.callClockLabel} · ${a.block.variety}`,
          severity: 'warn',
        });
      }
    }
    for (const a of assessments) {
      if (a.sampleAgeDays !== null && a.sampleAgeDays > FROST_CONFIG.SAMPLE_STALE_DAYS) {
        items.push({
          id: `stale-${a.block.id}`,
          title: `Resample ${a.block.name}`,
          meta: `Bud sample is ${a.sampleAgeDays} days old`,
          severity: 'warn',
        });
      }
    }
    for (const a of assessments) {
      if (a.loggerSilent) {
        items.push({
          id: `silent-${a.block.id}`,
          title: `Logger silent · ${a.block.name}`,
          meta: 'No reading in 36+ hours',
          severity: 'info',
        });
      }
    }
    return items.slice(0, 5);
  }, [assessments]);

  const handleTodaySelect = (item: TodayItem) => {
    const blockId = item.id.replace(/^(act|call|stale|silent)-/, '');
    setSelectedId(blockId);
  };

  useHotkeys({
    '1': () => setLens('min'),
    '2': () => setLens('kill'),
    '3': () => setLens('margin'),
    '4': () => setLens('protection'),
    '5': () => setLens('elevation'),
    v: () => setRoleView((r) => (r === 'manager' ? 'hand' : 'manager')),
    Escape: () => setSelectedId(null),
  });

  const actCount = assessments.filter((a) => a.band === 'act').length;
  const watchCount = assessments.filter((a) => a.band === 'watch').length;

  return (
    <AppShell immersive>
      {loading && !state ? (
        <div className="p-6"><Skeleton className="h-[60vh] w-full" /></div>
      ) : error ? (
        <div className="p-6"><ErrorPanel error={error} onRetry={reload} /></div>
      ) : state && activeForecast ? (
          <StagePage
            label="Cold lake valley cross-section"
            view={view}
            title="Cold lake"
            meta={`${actCount} act · ${watchCount} watch · ΔT_inv ${(assessments[0]?.deltaTInvC ?? 0).toFixed(1)}°C`}
            breadcrumb={[
              { label: 'Frost Hollow', onClick: () => setSelectedId(null) },
              ...(selected ? [{ label: selected.block.name }] : []),
            ]}
            topRight={
              <div className="flex items-center gap-2">
                <select
                  aria-label="Forecast night"
                  value={activeForecast.id}
                  onChange={(e) => setForecastId(e.target.value)}
                  className="h-8 rounded-md border border-border bg-surface/90 px-2 text-xs text-fg backdrop-blur"
                >
                  {recentForecasts.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.night.slice(0, 10)} · {f.cloudPct < 30 ? 'Clear' : 'Cloudy'} ({f.tempMinC}°C, {f.windKmh} km/h)
                    </option>
                  ))}
                </select>
                <ViewToggle value={view} onChange={setView} stageLabel="Cold lake" glass={view === 'stage'} />
              </div>
            }
            lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} />}
            legend={
              <Legend
                title="Risk bands"
                collapsible
                items={[
                  { color: 'var(--status-bad)', label: '> 20% kill (Act)' },
                  { color: 'var(--status-warn)', label: '5–20% kill (Watch)' },
                  { color: 'var(--accent-9)', label: '< 5% kill (Safe)' },
                ]}
              />
            }
            bottomRight={
              <div className="flex items-center gap-2">
                <FloatingPanel className="flex items-center gap-2 px-3 py-1.5">
                  <label htmlFor="night-scrubber" className="font-mono text-xs text-muted">
                    {formatNightHour(hourOffset)}
                  </label>
                  <input
                    id="night-scrubber"
                    data-testid="night-scrubber"
                    type="range"
                    min={0}
                    max={12}
                    step={0.5}
                    value={hourOffset}
                    onChange={(e) => setHourOffset(Number(e.target.value))}
                    className="w-24 accent-[var(--accent-9)]"
                  />
                </FloatingPanel>
                <ViewAsSwitch
                  options={[
                    { value: 'manager', label: 'Manager' },
                    { value: 'hand', label: 'Hand' },
                  ]}
                  value={roleView}
                  onChange={(v) => setRoleView(v as 'manager' | 'hand')}
                />
              </div>
            }
            side={
              <div className="space-y-3">
                <TodayPanel
                  bare
                  items={todayItems}
                  activeId={selectedId ? `act-${selectedId}` : undefined}
                  onSelect={handleTodaySelect}
                />
                {selected && (
                  <div className="rounded-lg border border-border bg-surface p-3 text-xs space-y-2" data-testid="block-inspector">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-fg">{selected.block.name}</div>
                        <div className="text-muted">
                          {selected.block.variety} · {selected.block.crop} · {selected.block.elevationM} m
                        </div>
                      </div>
                      <Badge tone={selected.band === 'act' ? 'bad' : selected.band === 'watch' ? 'warn' : 'ok'}>
                        {Math.round(selected.killFraction * 100)}% kill
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-muted">
                      <span>Block min T_b</span>
                      <span className="text-right text-fg">{selected.blockMinC.toFixed(1)} °C</span>
                      <span>Projected LT10 / LT50</span>
                      <span className="text-right text-fg">
                        {selected.hardiness.lt10C.toFixed(1)} / {selected.hardiness.lt50C.toFixed(1)} °C
                      </span>
                      <span>Protection</span>
                      <span className="text-right text-fg">
                        {selected.block.protection} (+{selected.protectionGainC.toFixed(1)}°C)
                      </span>
                      <span>Call time</span>
                      <span className="text-right text-fg">{selected.callClockLabel ?? 'Not needed'}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-muted">
                        {roleView === 'manager' ? 'Manager view: approve skips' : 'Hand view: field checks'}
                      </span>
                      <Link to="/switch">
                        <Button size="sm" variant="primary">
                          Fan switch
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            }
            sideCount={todayItems.length}
            stage={
              <ColdLakeScene
                assessments={assessments}
                forecast={activeForecast}
                gInv={state.gInv}
                lens={lens}
                hourOffset={hourOffset}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            }
            list={
              <div className="p-4 sm:p-6">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Block</Th>
                        <Th>Crop</Th>
                        <Th numeric>Elev (m)</Th>
                        <Th numeric>T_b (°C)</Th>
                        <Th numeric>LT50 (°C)</Th>
                        <Th numeric>Kill %</Th>
                        <Th>Protection</Th>
                        <Th>Call</Th>
                        <Th>Band</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {assessments.map((a) => (
                        <Tr key={a.block.id} onClick={() => setSelectedId(a.block.id)}>
                          <Td className="font-medium text-fg">
                            {a.block.name}
                            <div className="text-xs text-muted">{a.block.variety}</div>
                          </Td>
                          <Td>{a.block.crop}</Td>
                          <Td numeric>{a.block.elevationM}</Td>
                          <Td numeric>{a.blockMinC.toFixed(1)}</Td>
                          <Td numeric>{a.hardiness.lt50C.toFixed(1)}</Td>
                          <Td numeric>{Math.round(a.killFraction * 100)}%</Td>
                          <Td>{a.block.protection}</Td>
                          <Td className="font-mono">{a.callClockLabel ?? '—'}</Td>
                          <Td>
                            <Badge tone={a.band === 'act' ? 'bad' : a.band === 'watch' ? 'warn' : 'ok'}>
                              {a.band}
                            </Badge>
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </div>
            }
          />
      ) : null}
    </AppShell>
  );
}
