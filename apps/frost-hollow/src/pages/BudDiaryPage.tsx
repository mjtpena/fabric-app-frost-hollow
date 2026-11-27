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
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { addHardinessSample, loadFrostState } from '../domain/store';
import type { Schema } from '../model';

export function BudDiaryPage() {
  const { store, viewer } = useApp<Schema>();
  const load = useCallback(() => loadFrostState(store), [store]);
  const { data: state, loading, error, reload } = useAsync(load, [load]);

  const [blockId, setBlockId] = useState('');
  const [lt10C, setLt10C] = useState('-10.5');
  const [lt50C, setLt50C] = useState('-13.2');
  const [lt90C, setLt90C] = useState('-16.0');
  const [buds, setBuds] = useState('30');
  const [formErr, setFormErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!state) return;
    const targetBlock = blockId || state.blocks[0]?.id;
    if (!targetBlock) return;
    setFormErr(null);
    setNotice(null);
    setSaving(true);
    try {
      await addHardinessSample(store, {
        blockId: targetBlock,
        sampledOn: new Date().toISOString(),
        lt10C: Number(lt10C),
        lt50C: Number(lt50C),
        lt90C: Number(lt90C),
        buds: Number(buds),
        createdBy: viewer.sub,
      });
      setNotice('Hardiness sample saved.');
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
        <PageHeader title="Bud diary" />
        {loading && !state ? (
          <Skeleton className="h-48 w-full" />
        ) : error ? (
          <ErrorPanel error={error} onRetry={reload} />
        ) : state ? (
          <>
            {formErr && <InlineError error={formErr} />}
            {notice && <Badge tone="ok">{notice}</Badge>}

            <Section title="Record DTA bud sample">
              <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <Field label="Block" htmlFor="diary-block">
                  <Select
                    id="diary-block"
                    value={blockId || state.blocks[0]?.id || ''}
                    onChange={(e) => setBlockId(e.target.value)}
                  >
                    {state.blocks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.variety})
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="LT10 (°C)" htmlFor="diary-lt10">
                  <Input id="diary-lt10" type="number" step="0.1" value={lt10C} onChange={(e) => setLt10C(e.target.value)} required />
                </Field>
                <Field label="LT50 (°C)" htmlFor="diary-lt50">
                  <Input id="diary-lt50" type="number" step="0.1" value={lt50C} onChange={(e) => setLt50C(e.target.value)} required />
                </Field>
                <Field label="LT90 (°C)" htmlFor="diary-lt90">
                  <Input id="diary-lt90" type="number" step="0.1" value={lt90C} onChange={(e) => setLt90C(e.target.value)} required />
                </Field>
                <Field label="Buds tested" htmlFor="diary-buds">
                  <Input id="diary-buds" type="number" min={5} value={buds} onChange={(e) => setBuds(e.target.value)} required />
                </Field>
                <div className="sm:col-span-2 lg:col-span-5">
                  <Button type="submit" variant="primary" disabled={saving}>
                    Save sample
                  </Button>
                </div>
              </form>
            </Section>

            <Section title="Measured hardiness samples">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Block</Th>
                      <Th>Sampled</Th>
                      <Th numeric>LT10 (°C)</Th>
                      <Th numeric>LT50 (°C)</Th>
                      <Th numeric>LT90 (°C)</Th>
                      <Th numeric>Buds</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {state.samples.map((s) => (
                      <Tr key={s.id}>
                        <Td className="font-medium text-fg">{blockName(s.blockId)}</Td>
                        <Td className="font-mono text-muted">{s.sampledOn.slice(0, 10)}</Td>
                        <Td numeric>{s.lt10C.toFixed(1)}</Td>
                        <Td numeric>{s.lt50C.toFixed(1)}</Td>
                        <Td numeric>{s.lt90C.toFixed(1)}</Td>
                        <Td numeric>{s.buds}</Td>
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
