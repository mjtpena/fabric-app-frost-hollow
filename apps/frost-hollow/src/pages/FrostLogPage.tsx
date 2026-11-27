import { useCallback, useMemo } from 'react';
import { SimpleLineChart } from '@x10/shared/charts';
import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import { ErrorPanel, PageHeader, Section, Skeleton, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import { computeBlockMin } from '../domain/rules';
import { loadFrostState } from '../domain/store';
import type { Schema } from '../model';

export function FrostLogPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadFrostState(store), [store]);
  const { data: state, loading, error } = useAsync(load, [load]);

  const rows = useMemo(() => {
    if (!state) return [];
    const hollow = state.blocks.find((b) => b.name === 'Hollow Floor') ?? state.blocks[0];
    if (!hollow) return [];
    const readingByDay = new Map<string, number>();
    for (const r of state.readings) {
      if (r.blockId === hollow.id) {
        readingByDay.set(r.at.slice(0, 10), r.tempC);
      }
    }
    return [...state.forecasts]
      .sort((a, b) => a.night.localeCompare(b.night))
      .map((f) => {
        const day = f.night.slice(0, 10);
        const predicted = computeBlockMin(f, hollow.elevationM, state.gInv).blockMinC;
        const observed = readingByDay.get(day) ?? null;
        return {
          day: day.slice(5),
          fullDay: day,
          predicted: Number(predicted.toFixed(1)),
          observed: observed !== null ? Number(observed.toFixed(1)) : null,
          windKmh: f.windKmh,
          cloudPct: f.cloudPct,
        };
      });
  }, [state]);

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <PageHeader title="Frost log" />
        {loading && !state ? (
          <Skeleton className="h-48 w-full" />
        ) : error ? (
          <ErrorPanel error={error} />
        ) : state ? (
          <>
              <Section title="Hollow Floor · forecast vs logger (°C)">
                <SimpleLineChart
                  title="Hollow Floor temperatures"
                  summary="Comparison of modelled nocturnal minimum and field logger readings"
                  data={rows.filter((r) => r.observed !== null)}
                  xKey="day"
                  series={[
                    { key: 'predicted', label: 'Model T_b (°C)' },
                    { key: 'observed', label: 'Logger (°C)' },
                  ]}
                  height={240}
                />
              </Section>

              <Section title="Past nights">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Night</Th>
                        <Th numeric>Model T_b (°C)</Th>
                        <Th numeric>Logger (°C)</Th>
                        <Th numeric>Wind (km/h)</Th>
                        <Th numeric>Cloud %</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {[...rows].reverse().slice(0, 14).map((r) => (
                        <Tr key={r.fullDay}>
                          <Td className="font-mono font-medium text-fg">{r.fullDay}</Td>
                          <Td numeric>{r.predicted.toFixed(1)}</Td>
                          <Td numeric>{r.observed !== null ? r.observed.toFixed(1) : '—'}</Td>
                          <Td numeric>{r.windKmh.toFixed(1)}</Td>
                          <Td numeric>{r.cloudPct}%</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
