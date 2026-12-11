import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { AuditResult, Prisma } from '@prisma/client'
import type { AdminAuditLogView, PagedResult } from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type { AdminAuditLogQueryDto } from './dto/admin-audit-logs.dto'

@Injectable()
export class AdminAuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminAuditLogQueryDto,
    _auth: UserAuthorization,
  ): Promise<PagedResult<AdminAuditLogView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const startAt = query.startDate ? new Date(query.startDate) : undefined
    const endAt = query.endDate ? new Date(query.endDate) : undefined
    if (startAt && endAt && endAt < startAt) {
      throw new BadRequestException('结束时间不能早于起始时间')
    }

    const orConditions: Prisma.AuditLogWhereInput[] = []
    if (keyword) {
      orConditions.push(
        { action: { contains: keyword } },
        { module: { contains: keyword } },
        { reason: { contains: keyword } },
      )
    }
    const where: Prisma.AuditLogWhereInput = {
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.module ? { module: query.module } : {}),
      ...(query.action ? { action: { contains: query.action } } : {}),
      ...(query.actorName ? { actorName: { contains: query.actorName } } : {}),
      ...(query.result ? { result: query.result as AuditResult } : {}),
      ...(query.targetType ? { targetType: query.targetType } : {}),
      ...(query.targetId ? { targetId: query.targetId } : {}),
      ...(startAt || endAt
        ? {
            createdAt: {
              ...(startAt ? { gte: startAt } : {}),
              ...(endAt ? { lte: endAt } : {}),
            },
          }
        : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ])
    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, _auth: UserAuthorization): Promise<AdminAuditLogView> {
    const row = await this.prisma.auditLog.findUnique({ where: { id } })
    if (!row) throw new NotFoundException('操作日志不存在')
    return this.toView(row)
  }

  private toView(row: {
    id: string
    actorId: string | null
    actorName: string | null
    module: string
    action: string
    targetType: string | null
    targetId: string | null
    beforeData: Prisma.JsonValue | null
    afterData: Prisma.JsonValue | null
    ip: string | null
    userAgent: string | null
    result: AuditResult
    reason: string | null
    createdAt: Date
  }): AdminAuditLogView {
    return {
      id: row.id,
      actorId: row.actorId,
      actorName: row.actorName,
      module: row.module,
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      beforeData: row.beforeData,
      afterData: row.afterData,
      ip: row.ip,
      userAgent: row.userAgent,
      result: String(row.result),
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    }
  }
}
