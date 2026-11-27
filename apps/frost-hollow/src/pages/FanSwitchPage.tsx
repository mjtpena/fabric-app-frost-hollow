import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  ErrorPanel,
  Field,
  InlineError,
  PageHeader,
  Section,
  Select,
  Skeleton,
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import { assessNight, loadFrostState, recordFrostDecision } from '../domain/store';
import type { ProtectionKind, Schema } from '../model';

export function FanSwitchPage() {
  const { store, viewer, isAdmin } = useApp<Schema>();
  const load = useCallback(() => loadFrostState(store), [store]);
  const { data: state, loading, error, reload } = useAsync(load, [load]);

  const [blockId, setBlockId] = useState('');
  const [action, setAction] = useState<ProtectionKind>('wind-machine');
  const [reason, setReason] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const tonight = useMemo(() => {
    if (!state?.forecasts.length) return null;
    return state.forecasts.find((f) => f.cloudPct < 30) ?? state.forecasts[0];
  }, [state]);

  const assessments = useMemo(() => {
    if (!state || !tonight) return [];
    return assessNight(state, tonight);
  }, [state, tonight]);

  const selectedAssessment = useMemo(
    () => assessments.find((a) => a.block.id === blockId) ?? assessments.find((a) => a.band === 'act') ?? assessments[0] ?? null,
    [assessments, blockId],
  );

  const handleDecide = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAssessment || !tonight) return;
    setFormErr(null);
    setNotice(null);
    setSaving(true);
    try {
      await recordFrostDecision(store, {
        assessment: selectedAssessment,
        night: tonight.night,
        action,
        reason,
        decidedBy: viewer.sub,
        isAdmin,
      });
      setReason('');
      setNotice(`Decision recorded for ${selectedAssessment.block.name}.`);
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
        <PageHeader title="Fan switch" />
        {loading && !state ? (
          <Skeleton className="h-48 w-full" />
        ) : error ? (
          <ErrorPanel error={error} onRetry={reload} />
        ) : state && tonight ? (
          <>
            {formErr && <InlineError error={formErr} />}
            {notice && <Badge tone="ok">{notice}</Badge>}

            <Section title="Record protection call">
              <form onSubmit={handleDecide} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Block" htmlFor="fs-block">
                    <Select
                      id="fs-block"
                      value={selectedAssessment?.block.id ?? ''}
                      onChange={(e) => setBlockId(e.target.value)}
                    >
                      {assessments.map((a) => (
                        <option key={a.block.id} value={a.block.id}>
                          {a.block.name} · {Math.round(a.killFraction * 100)}% kill (model: {a.modelAction})
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Action" htmlFor="fs-action">
                    <Select
                      id="fs-action"
                      value={action}
                      onChange={(e) => setAction(e.target.value as ProtectionKind)}
                    >
                      <option value="wind-machine">Run wind machine</option>
                      <option value="heaters">Light heaters</option>
                      <option value="none">Skip protection (none)</option>
                    </Select>
                  </Field>
                </div>
                <Field label="Reason (30+ chars required when skipping protection above 20% kill)" htmlFor="fs-reason">
                  <TextArea
                    id="fs-reason"
                    rows={2}
                    placeholder="Document why protection is skipped or adjusted..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </Field>
                <Button type="submit" variant="primary" disabled={saving}>
                  Record decision
                </Button>
              </form>
            </Section>

            <Section title="Decision log">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Block</Th>
                      <Th>Night</Th>
                      <Th>Model</Th>
                      <Th>Call</Th>
                      <Th>Reason</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {state.decisions.map((d) => (
                      <Tr key={d.id}>
                        <Td className="font-medium text-fg">{blockName(d.blockId)}</Td>
                        <Td className="font-mono text-muted">{d.night.slice(0, 10)}</Td>
                        <Td>{d.modelAction}</Td>
                        <Td>
                          <Badge tone={d.action !== d.modelAction ? 'warn' : 'ok'}>{d.action}</Badge>
                        </Td>
                        <Td className="text-muted">{d.reason ?? '—'}</Td>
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
