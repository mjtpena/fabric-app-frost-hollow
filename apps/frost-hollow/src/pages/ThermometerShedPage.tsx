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
  Select,
  Skeleton,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import { addLoggerReading, importLoggerCsv, loadFrostState } from '../domain/store';
import type { Schema } from '../model';

export function ThermometerShedPage() {
  const { store, viewer } = useApp<Schema>();
  const load = useCallback(() => loadFrostState(store), [store]);
  const { data: state, loading, error, reload } = useAsync(load, [load]);

  const [blockId, setBlockId] = useState('');
  const [tempC, setTempC] = useState('-11.4');
  const [csvText, setCsvText] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!state) return;
    const targetBlock = blockId || state.blocks[0]?.id;
    if (!targetBlock) return;
    setFormErr(null);
    setNotice(null);
    setSaving(true);
    try {
      await addLoggerReading(store, {
        blockId: targetBlock,
        at: new Date().toISOString(),
        tempC: Number(tempC),
        createdBy: viewer.sub,
      });
      setNotice('Logger reading recorded.');
      reload();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCsvImport = async (e: FormEvent) => {
    e.preventDefault();
    if (!state) return;
    setFormErr(null);
    setNotice(null);
    setSaving(true);
    try {
      const count = await importLoggerCsv(store, csvText, state.blocks, viewer.sub);
      setCsvText('');
      setNotice(`Imported ${count} logger readings.`);
      reload();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const blockName = (id: string) => state?.blocks.find((b) => b.id === id)?.name ?? 'Unknown';

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <PageHeader title="Thermometer shed" />
        {loading && !state ? (
          <Skeleton className="h-48 w-full" />
        ) : error ? (
          <ErrorPanel error={error} onRetry={reload} />
        ) : state ? (
          <>
            <StatStrip>
              <Stat label="Fitted G_inv" value={`${state.gInv.toFixed(3)} °C/m`} />
              <Stat label="Calibration pairs" value={String(state.gInvPairs)} />
              <Stat label="Total readings" value={String(state.readings.length)} />
              <Stat label="Blocks" value={String(state.blocks.length)} />
            </StatStrip>

            {formErr && <InlineError error={formErr} />}
            {notice && <Badge tone="ok">{notice}</Badge>}

            <div className="grid gap-6 md:grid-cols-2">
              <Section title="Log single reading">
                <form onSubmit={handleAdd} className="space-y-3">
                  <Field label="Block" htmlFor="shed-block">
                    <Select
                      id="shed-block"
                      value={blockId || state.blocks[0]?.id || ''}
                      onChange={(e) => setBlockId(e.target.value)}
                    >
                      {state.blocks.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.elevationM} m)
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Minimum temperature (°C)" htmlFor="shed-temp">
                    <Input
                      id="shed-temp"
                      type="number"
                      step="0.1"
                      value={tempC}
                      onChange={(e) => setTempC(e.target.value)}
                      required
                    />
                  </Field>
                  <Button type="submit" variant="primary" disabled={saving}>
                    Record reading
                  </Button>
                </form>
              </Section>

              <Section title="Import logger CSV">
                <form onSubmit={handleCsvImport} className="space-y-3">
                  <Field label="CSV rows (block,at,tempC)" htmlFor="shed-csv">
                    <TextArea
                      id="shed-csv"
                      rows={4}
                      placeholder="Hollow Floor,2026-01-19T06:00:00Z,-11.8"
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                    />
                  </Field>
                  <Button type="submit" variant="secondary" disabled={saving || !csvText.trim()}>
                    Import CSV
                  </Button>
                </form>
              </Section>
            </div>

            <Section title="Recent logger readings">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Block</Th>
                      <Th>Recorded at</Th>
                      <Th numeric>Temp (°C)</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {state.readings.slice(0, 25).map((r) => (
                      <Tr key={r.id}>
                        <Td className="font-medium text-fg">{blockName(r.blockId)}</Td>
                        <Td className="font-mono text-muted">{r.at.slice(0, 16).replace('T', ' ')}</Td>
                        <Td numeric>{r.tempC.toFixed(1)}</Td>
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
