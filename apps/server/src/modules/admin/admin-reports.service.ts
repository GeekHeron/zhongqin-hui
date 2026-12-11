import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma, ReportReason, ReportStatus, ReportTargetType } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminReportDetail,
  AdminReportView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type { AdminReportQueryDto, HandleAdminReportDto } from './dto/admin-reports.dto'

interface AuditRow {
  id: string
  action: string
  module: string
  actorName: string | null
  result: string
  reason: string | null
  createdAt: Date
}

@Injectable()
export class AdminReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminReportQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminReportView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const allowedIds = await this.scopedReportIds(auth)
    const orConditions: Prisma.ReportWhereInput[] = []
    if (keyword) {
      orConditions.push(
        { description: { contains: keyword } },
        { handleNote: { contains: keyword } },
      )
    }
    const where: Prisma.ReportWhereInput = {
      ...(allowedIds ? { id: { in: allowedIds } } : {}),
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.status ? { status: query.status as ReportStatus } : {}),
      ...(query.targetType ? { targetType: query.targetType as ReportTargetType } : {}),
      ...(query.reason ? { reason: query.reason as ReportReason } : {}),
      ...(query.reporterId ? { reporterId: query.reporterId } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.report.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.report.count({ where }),
    ])
    const summaries = await this.loadTargetSummaries(rows)
    const userNames = await this.loadUserNames([
      ...rows.map((row) => row.reporterId),
      ...rows.map((row) => row.handlerId),
    ])
    return {
      items: rows.map((row) => this.toView(row, summaries, userNames)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminReportDetail> {
    const report = await this.findScopedReport(id, auth)
    const [auditRows, summaries, userNames] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'REPORT', targetId: id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          action: true,
          module: true,
          actorName: true,
          result: true,
          reason: true,
          createdAt: true,
        },
      }),
      this.loadTargetSummaries([report]),
      this.loadUserNames([report.reporterId, report.handlerId]),
    ])
    return {
      ...this.toView(report, summaries, userNames),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async handle(
    id: string,
    dto: HandleAdminReportDto,
    auth: UserAuthorization,
  ): Promise<AdminReportDetail> {
    const report = await this.findScopedReport(id, auth)
    if (report.status === ReportStatus.RESOLVED || report.status === ReportStatus.REJECTED) {
      throw new BadRequestException('该举报已处理完成，不能重复处理')
    }
    if (dto.status === ReportStatus.PROCESSING && report.status === ReportStatus.PROCESSING) {
      throw new BadRequestException('该举报已受理')
    }
    const note = dto.note?.trim() ?? null
    if (dto.status !== ReportStatus.PROCESSING && !note) {
      throw new BadRequestException('处理结论必须填写处理说明')
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.report.update({
        where: { id },
        data: {
          status: dto.status as ReportStatus,
          handlerId: auth.userId,
          handledAt: new Date(),
          handleNote: note,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'report',
          action: `report:${String(dto.status).toLowerCase()}`,
          targetType: 'REPORT',
          targetId: id,
          beforeData: { status: String(report.status) },
          afterData: { status: dto.status },
          result: 'SUCCESS',
          reason: note,
        },
      })
    })
    return this.detail(id, auth)
  }

  private async findScopedReport(id: string, auth: UserAuthorization) {
    const allowedIds = await this.scopedReportIds(auth)
    const report = await this.prisma.report.findFirst({
      where: {
        AND: [{ id }, ...(allowedIds ? [{ id: { in: allowedIds } }] : [])],
      },
    })
    if (!report) throw new NotFoundException('举报不存在或不在您的管理范围内')
    return report
  }

  /**
   * 举报表本身没有地区字段，无法直接用 SQL 关联目标对象地区。
   * 非平台角色按「目标动态/评论在授权范围内 + 本人举报」两条路径计算可见 ID，
   * 未纳入的目标类型一律不可见，遵循最小权限原则。
   */
  private async scopedReportIds(auth: UserAuthorization): Promise<string[] | null> {
    if (
      auth.isSuperAdmin ||
      auth.roles.includes('PLATFORM_ADMIN') ||
      auth.roles.includes('CONTENT_REVIEWER')
    ) {
      return null
    }
    const postWhere: Prisma.PostWhereInput = { deletedAt: null }
    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (region) {
      const parts = (region.scopeValue ?? '')
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
      if (parts.length > 0) {
        postWhere.regionProvince = parts[0]
        if (parts[1]) postWhere.regionCity = parts[1]
      }
    } else {
      const organization = auth.scopes.find(
        (item) => item.scopeType === 'ORGANIZATION' && item.scopeId,
      )
      const clan = auth.scopes.find((item) => item.scopeType === 'CLAN' && item.scopeId)
      if (organization?.scopeId) postWhere.organizationId = organization.scopeId
      else if (clan?.scopeId) postWhere.clanId = clan.scopeId
      else postWhere.authorId = auth.userId
    }

    const [posts, comments] = await Promise.all([
      this.prisma.post.findMany({ where: postWhere, select: { id: true } }),
      this.prisma.comment.findMany({
        where: { deletedAt: null, post: postWhere },
        select: { id: true },
      }),
    ])
    const rows = await this.prisma.report.findMany({
      where: {
        OR: [
          { targetType: ReportTargetType.POST, targetId: { in: posts.map((item) => item.id) } },
          {
            targetType: ReportTargetType.COMMENT,
            targetId: { in: comments.map((item) => item.id) },
          },
          { reporterId: auth.userId },
        ],
      },
      select: { id: true },
    })
    return rows.map((item) => item.id)
  }

  private async loadTargetSummaries(
    rows: Array<{ targetType: ReportTargetType; targetId: string }>,
  ): Promise<Map<string, string>> {
    const result = new Map<string, string>()
    const byType = {
      POST: [
        ...new Set(rows.filter((row) => row.targetType === 'POST').map((row) => row.targetId)),
      ],
      COMMENT: [
        ...new Set(rows.filter((row) => row.targetType === 'COMMENT').map((row) => row.targetId)),
      ],
      USER: [
        ...new Set(rows.filter((row) => row.targetType === 'USER').map((row) => row.targetId)),
      ],
      ENTERPRISE: [
        ...new Set(
          rows.filter((row) => row.targetType === 'ENTERPRISE').map((row) => row.targetId),
        ),
      ],
      ARTICLE: [
        ...new Set(rows.filter((row) => row.targetType === 'ARTICLE').map((row) => row.targetId)),
      ],
    }
    const [posts, comments, users, enterprises, articles] = await Promise.all([
      byType.POST.length
        ? this.prisma.post.findMany({
            where: { id: { in: byType.POST } },
            select: { id: true, title: true, content: true },
          })
        : [],
      byType.COMMENT.length
        ? this.prisma.comment.findMany({
            where: { id: { in: byType.COMMENT } },
            select: { id: true, content: true },
          })
        : [],
      byType.USER.length
        ? this.prisma.user.findMany({
            where: { id: { in: byType.USER } },
            select: { id: true, username: true },
          })
        : [],
      byType.ENTERPRISE.length
        ? this.prisma.enterprise.findMany({
            where: { id: { in: byType.ENTERPRISE } },
            select: { id: true, name: true },
          })
        : [],
      byType.ARTICLE.length
        ? this.prisma.article.findMany({
            where: { id: { in: byType.ARTICLE } },
            select: { id: true, title: true },
          })
        : [],
    ])
    for (const post of posts) {
      result.set(`POST:${post.id}`, post.title ?? post.content.slice(0, 80))
    }
    for (const comment of comments)
      result.set(`COMMENT:${comment.id}`, comment.content.slice(0, 80))
    for (const user of users) result.set(`USER:${user.id}`, user.username)
    for (const enterprise of enterprises) result.set(`ENTERPRISE:${enterprise.id}`, enterprise.name)
    for (const article of articles) result.set(`ARTICLE:${article.id}`, article.title)
    return result
  }

  private async loadUserNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const uniqueIds = [...new Set(ids.filter((id): id is string => Boolean(id)))]
    if (uniqueIds.length === 0) return new Map()
    const users = await this.prisma.user.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, username: true },
    })
    return new Map(users.map((item) => [item.id, item.username]))
  }

  private toView(
    report: {
      id: string
      reporterId: string
      targetType: ReportTargetType
      targetId: string
      reason: ReportReason
      description: string | null
      status: ReportStatus
      handlerId: string | null
      handledAt: Date | null
      handleNote: string | null
      createdAt: Date
      updatedAt: Date
    },
    summaries: Map<string, string>,
    userNames: Map<string, string>,
  ): AdminReportView {
    return {
      id: report.id,
      reporterId: report.reporterId,
      reporterName: userNames.get(report.reporterId) ?? null,
      targetType: String(report.targetType),
      targetId: report.targetId,
      targetSummary: summaries.get(`${String(report.targetType)}:${report.targetId}`) ?? null,
      reason: String(report.reason),
      description: report.description,
      status: String(report.status),
      handlerName: report.handlerId ? (userNames.get(report.handlerId) ?? null) : null,
      handledAt: report.handledAt ? report.handledAt.toISOString() : null,
      handleNote: report.handleNote,
      createdAt: report.createdAt.toISOString(),
      updatedAt: report.updatedAt.toISOString(),
    }
  }

  private toAuditView(row: AuditRow): AdminAuditLogView {
    return {
      id: row.id,
      action: row.action,
      module: row.module,
      actorName: row.actorName,
      result: String(row.result),
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    }
  }
}
