import { Injectable } from '@nestjs/common'
import type { UserAuthorization } from './permission.service'

export interface ScopeFields {
  region?: { province?: string; city?: string; county?: string }
  userId?: string
  clanId?: string
  organizationId?: string
}

export interface ScopeCondition {
  where: Record<string, unknown>
  unlimited: boolean
  label: string
}

/**
 * 数据范围过滤：根据 user_roles 的 scope_type/scope_id/scope_value，
 * 生成 Prisma where 条件，由业务查询强制注入，杜绝越权查询。
 *
 * 优先级：全站 > 地区 > 家族 > 组织 > 本人 > 拒绝（无任何范围）。
 */
@Injectable()
export class DataScopeService {
  resolve(auth: UserAuthorization, fields: ScopeFields = {}): ScopeCondition {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) {
      return { where: {}, unlimited: true, label: '全站' }
    }

    const region = auth.scopes.find((s) => s.scopeType === 'REGION')
    if (region && fields.region) {
      const value = region.scopeValue ?? ''
      const [province, city, county] = value
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
      const condition: Record<string, unknown> = {}
      if (province && fields.region.province) condition[fields.region.province] = province
      if (city && fields.region.city) condition[fields.region.city] = city
      if (county && fields.region.county) condition[fields.region.county] = county
      if (Object.keys(condition).length > 0) {
        return { where: condition, unlimited: false, label: `地区：${value}` }
      }
    }

    const clan = auth.scopes.find((s) => s.scopeType === 'CLAN' && s.scopeId)
    if (clan && fields.clanId) {
      return { where: { [fields.clanId]: clan.scopeId }, unlimited: false, label: '授权家族' }
    }

    const org = auth.scopes.find((s) => s.scopeType === 'ORGANIZATION' && s.scopeId)
    if (org && fields.organizationId) {
      return {
        where: { [fields.organizationId]: org.scopeId },
        unlimited: false,
        label: '授权组织',
      }
    }

    const selfScopes = auth.scopes.filter((s) => s.scopeType === 'SELF')
    if ((selfScopes.length > 0 || auth.roles.length > 0) && fields.userId) {
      return { where: { [fields.userId]: auth.userId }, unlimited: false, label: '仅本人' }
    }

    // 有登录态但无可用范围时，返回永不匹配的条件，避免数据泄露
    return { where: { id: '__NO_SCOPE__' }, unlimited: false, label: '无数据范围' }
  }
}
