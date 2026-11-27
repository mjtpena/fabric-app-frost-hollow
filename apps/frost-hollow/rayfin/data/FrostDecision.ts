import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

import type { ProtectionKind } from './VineBlock.js';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.decidedBy) })
export class FrostDecision {
  @uuid()
  id!: string;

  @uuid()
  blockId!: string;

  @date()
  night!: Date;

  @set('none', 'wind-machine', 'heaters')
  action!: ProtectionKind;

  @set('none', 'wind-machine', 'heaters')
  modelAction!: ProtectionKind;

  @text({ max: 300, optional: true })
  reason?: string;

  @text({ max: 100 })
  decidedBy!: string;

  @date()
  decidedAt!: Date;
}
