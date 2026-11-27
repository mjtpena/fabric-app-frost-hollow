import { useCallback, useState, type FormEvent } from 'react';
import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  ErrorPanel,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Skeleton,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { computeInversion } from '../domain/rules';
import { addNightForecast, loadFrostState } from '../domain/store';
import type { Schema } from '../model';

export function NightWatchPage() {
  const { store, viewer } = useApp<Schema>();
  const load = useCallback(() => loadFrostState(store), [store]);
  const { data: state, loading, error, reload } = useAsync(load, [load]);

  const [nightDate, setNightDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [tempMinC, setTempMinC] = useState('-9.5');
  const [tempMeanC, setTempMeanC] = useState('-3.0');
  const [dewPointC, setDewPointC] = useState('-8.0');
  const [windKmh, setWindKmh] = useState('2.0');
  const [cloudPct, setCloudPct] = useState('10');
  const [referenceElevM, setReferenceElevM] = useState('245');
  const [formErr, setFormErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setNotice(null);
    setSaving(true);
    try {
      await addNightForecast(store, {
        night: new Date(`${nightDate}T00:00:00.000Z`).toISOString(),
        tempMinC: Number(tempMinC),
        tempMeanC: Number(tempMeanC),
        dewPointC: Number(dewPointC),
        windKmh: Number(windKmh),
        cloudPct: Number(cloudPct),
        referenceElevM: Number(referenceElevM),
        createdBy: viewer.sub,
      });
      setNotice('Night forecast saved.');
      reload();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <PageHeader title="Night watch" />
        {loading && !state ? (
          <Skeleton className="h-48 w-full" />
        ) : error ? (
          <ErrorPanel error={error} onRetry={reload} />
        ) : state ? (
          <>
            {formErr && <InlineError error={formErr} />}
            {notice && <Badge tone="ok">{notice}</Badge>}

            <Section title="Enter night forecast">
              <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Night" htmlFor="nw-night">
                  <Input id="nw-night" type="date" value={nightDate} onChange={(e) => setNightDate(e.target.value)} required />
                </Field>
                <Field label="Min temp (°C)" htmlFor="nw-min">
                  <Input id="nw-min" type="number" step="0.1" value={tempMinC} onChange={(e) => setTempMinC(e.target.value)} required />
                </Field>
                <Field label="Mean temp (°C)" htmlFor="nw-mean">
                  <Input id="nw-mean" type="number" step="0.1" value={tempMeanC} onChange={(e) => setTempMeanC(e.target.value)} required />
                </Field>
                <Field label="Evening dew point (°C)" htmlFor="nw-dew">
                  <Input id="nw-dew" type="number" step="0.1" value={dewPointC} onChange={(e) => setDewPointC(e.target.value)} required />
                </Field>
                <Field label="Dawn wind (km/h)" htmlFor="nw-wind">
                  <Input id="nw-wind" type="number" step="0.5" min={0} value={windKmh} onChange={(e) => setWindKmh(e.target.value)} required />
                </Field>
                <Field label="Cloud cover (%)" htmlFor="nw-cloud">
                  <Input id="nw-cloud" type="number" min={0} max={100} value={cloudPct} onChange={(e) => setCloudPct(e.target.value)} required />
                </Field>
                <Field label="Ref elevation (m)" htmlFor="nw-elev">
                  <Input id="nw-elev" type="number" value={referenceElevM} onChange={(e) => setReferenceElevM(e.target.value)} required />
                </Field>
                <div className="flex items-end">
                  <Button type="submit" variant="primary" disabled={saving}>
                    Save forecast
                  </Button>
                </div>
              </form>
            </Section>

            <Section title="Forecast ledger">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Night</Th>
                      <Th numeric>Min (°C)</Th>
                      <Th numeric>Mean (°C)</Th>
                      <Th numeric>Dew (°C)</Th>
                      <Th numeric>Wind (km/h)</Th>
                      <Th numeric>Cloud %</Th>
                      <Th numeric>ΔT_inv (°C)</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {state.forecasts.slice(0, 12).map((f) => (
                      <Tr key={f.id}>
                        <Td className="font-mono font-medium text-fg">{f.night.slice(0, 10)}</Td>
                        <Td numeric>{f.tempMinC.toFixed(1)}</Td>
                        <Td numeric>{f.tempMeanC.toFixed(1)}</Td>
                        <Td numeric>{f.dewPointC.toFixed(1)}</Td>
                        <Td numeric>{f.windKmh.toFixed(1)}</Td>
                        <Td numeric>{f.cloudPct}%</Td>
                        <Td numeric>{computeInversion(f.cloudPct, f.windKmh).toFixed(1)}</Td>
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
