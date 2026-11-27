import { date, decimal, entity, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
  exclude: ['createdBy'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
export class LoggerReading {
  @uuid()
  id!: string;

  @uuid()
  blockId!: string;

  @date()
  at!: Date;

  @decimal()
  tempC!: number;

  @text({ max: 100 })
  createdBy!: string;
}
