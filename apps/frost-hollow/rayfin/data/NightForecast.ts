import { date, decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
  exclude: ['createdBy'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
export class NightForecast {
  @uuid()
  id!: string;

  @date()
  night!: Date;

  @decimal()
  tempMinC!: number;

  @decimal()
  tempMeanC!: number;

  @decimal()
  dewPointC!: number;

  @decimal()
  windKmh!: number;

  @int()
  cloudPct!: number;

  @decimal()
  referenceElevM!: number;

  @text({ max: 100 })
  createdBy!: string;
}
