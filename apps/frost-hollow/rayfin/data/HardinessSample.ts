import { date, decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
  exclude: ['createdBy'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
export class HardinessSample {
  @uuid()
  id!: string;

  @uuid()
  blockId!: string;

  @date()
  sampledOn!: Date;

  @decimal()
  lt10C!: number;

  @decimal()
  lt50C!: number;

  @decimal()
  lt90C!: number;

  @int()
  buds!: number;

  @text({ max: 100 })
  createdBy!: string;
}
