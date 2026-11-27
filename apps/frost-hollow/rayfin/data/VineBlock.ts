import { decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type CropKind = 'grape' | 'peach' | 'cherry' | 'apple' | 'plum';
export type ProtectionKind = 'none' | 'wind-machine' | 'heaters';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
  exclude: ['createdBy'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
export class VineBlock {
  @uuid()
  id!: string;

  @text({ min: 3, max: 60 })
  name!: string;

  @text({ max: 40 })
  variety!: string;

  @set('grape', 'peach', 'cherry', 'apple', 'plum')
  crop!: CropKind;

  @decimal()
  elevationM!: number;

  @int()
  transectM!: number;

  @decimal()
  hectares!: number;

  @set('none', 'wind-machine', 'heaters')
  protection!: ProtectionKind;

  @text({ max: 100 })
  createdBy!: string;
}
