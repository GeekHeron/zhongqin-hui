import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { JobStatus, JobType, Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminJobDetail,
  AdminJobView,
  AdminReviewRecordView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type { AdminJobQueryDto, ReviewJobDto } from './dto/admin-jobs.dto'

const JOB_INCLUDE = {
  enterprise: { select: { name: true, province: true, city: true } },
} satisfies Prisma.JobInclude

type JobWithEnterprise = Prisma.JobGetPayload<{ include: typeof JOB_INCLUDE }>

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
export class AdminJobsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AdminJobQueryDto, auth: UserAuthorization): Promise<PagedResult<AdminJobView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const andConditions: Prisma.JobWhereInput[] = [this.scopeWhere(auth)]
    const orConditions: Prisma.JobWhereInput[] = []
    if (keyword) {
      orConditions.push(
        { title: { contains: keyword } },
        { description: { contains: keyword } },
        { requirement: { contains: keyword } },
      )
    }
    const where: Prisma.JobWhereInput = {
      deletedAt: null,
      AND: andConditions,
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.enterpriseId ? { enterpriseId: query.enterpriseId } : {}),
      ...(query.status ? { status: query.status as JobStatus } : {}),
      ...(query.jobType ? { jobType: query.jobType as JobType } : {}),
      ...(query.province ? { enterprise: { province: query.province } } : {}),
      ...(query.city ? { enterprise: { city: query.city } } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.job.findMany({
        where,
        include: JOB_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.job.count({ where }),
    ])
    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminJobDetail> {
    const job = await this.findScopedJob(id, auth)
    const [auditRows, reviewRows] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'JOB', targetId: id },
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
      this.prisma.reviewRecord.findMany({
        where: { targetType: 'JOB', targetId: id },
        orderBy: { createdAt: 'desc' },
      }),
    ])
    const reviewerIds = [...new Set(reviewRows.map((row) => row.reviewerId))]
    const reviewers = reviewerIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: reviewerIds } },
          select: { id: true, username: true },
        })
      : []
    const reviewerNames = new Map(reviewers.map((item) => [item.id, item.username]))

    return {
      ...this.toView(job),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
      reviewRecords: reviewRows.map((row): AdminReviewRecordView => ({
        id: row.id,
        action: String(row.action),
        fromStatus: row.fromStatus,
        toStatus: row.toStatus,
        reviewerName: reviewerNames.get(row.reviewerId) ?? null,
        note: row.note,
        createdAt: row.createdAt.toISOString(),
      })),
    }
  }

  async approve(id: string, auth: UserAuthorization): Promise<AdminJobDetail> {
    const job = await this.findScopedJob(id, auth)
    const reviewable: JobStatus[] = [JobStatus.DRAFT, JobStatus.PENDING]
    if (!reviewable.includes(job.status)) {
      throw new BadRequestException('仅草稿或待审核招聘可以审核通过')
    }
    return this.changeStatus(id, JobStatus.PUBLISHED, null, 'job:approve', auth)
  }

  async reject(id: string, dto: ReviewJobDto, auth: UserAuthorization): Promise<AdminJobDetail> {
    const job = await this.findScopedJob(id, auth)
    const reviewable: JobStatus[] = [JobStatus.DRAFT, JobStatus.PENDING]
    if (!reviewable.includes(job.status)) {
      throw new BadRequestException('该招聘已处理，不能驳回')
    }
    return this.changeStatus(id, JobStatus.REJECTED, dto.note?.trim() ?? null, 'job:reject', auth)
  }

  async close(id: string, auth: UserAuthorization): Promise<AdminJobDetail> {
    const job = await this.findScopedJob(id, auth)
    if (job.status !== JobStatus.PUBLISHED) {
      throw new BadRequestException('仅已发布招聘可以关闭')
    }
    return this.changeStatus(id, JobStatus.CLOSED, null, 'job:close', auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const job = await this.findScopedJob(id, auth)
    await this.prisma.$transaction(async (tx) => {
      await tx.job.update({ where: { id }, data: { deletedAt: new Date() } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'job',
          action: 'job:delete',
          targetType: 'JOB',
          targetId: id,
          beforeData: { title: job.title, status: String(job.status) },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private async changeStatus(
    id: string,
    toStatus: JobStatus,
    note: string | null,
    action: string,
    auth: UserAuthorization,
  ): Promise<AdminJobDetail> {
    const job = await this.findScopedJob(id, auth)
    await this.prisma.$transaction(async (tx) => {
      await tx.job.update({ where: { id }, data: { status: toStatus } })
      await tx.reviewRecord.create({
        data: {
          targetType: 'JOB',
          targetId: id,
          action: toStatus === JobStatus.PUBLISHED ? 'APPROVE' : 'REJECT',
          fromStatus: String(job.status),
          toStatus: String(toStatus),
          reviewerId: auth.userId,
          note,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'job',
          action,
          targetType: 'JOB',
          targetId: id,
          beforeData: { status: String(job.status) },
          afterData: { status: String(toStatus) },
          result: 'SUCCESS',
          reason: note,
        },
      })
    })
    return this.detail(id, auth)
  }

  private async findScopedJob(id: string, auth: UserAuthorization): Promise<JobWithEnterprise> {
    const job = await this.prisma.job.findFirst({
      where: { id, deletedAt: null, AND: [this.scopeWhere(auth)] },
      include: JOB_INCLUDE,
    })
    if (!job) throw new NotFoundException('招聘不存在或不在您的管理范围内')
    return job
  }

  private scopeWhere(auth: UserAuthorization): Prisma.JobWhereInput {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return {}
    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (region) {
      const parts = (region.scopeValue ?? '')
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
      if (parts.length > 0) {
        return {
          enterprise: {
            AND: [{ province: parts[0] }, ...(parts[1] ? [{ city: parts[1] }] : [])],
          },
        }
      }
    }
    if (auth.roles.length > 0) {
      return { enterprise: { ownerUserId: auth.userId } }
    }
    return { id: '__NO_SCOPE__' }
  }

  private toView(job: JobWithEnterprise): AdminJobView {
    return {
      id: job.id,
      enterpriseId: job.enterpriseId,
      enterpriseName: job.enterprise?.name ?? null,
      title: job.title,
      jobType: String(job.jobType),
      location: job.location,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      salaryUnit: job.salaryUnit ? String(job.salaryUnit) : null,
      requirement: job.requirement,
      description: job.description,
      status: String(job.status),
      expiresAt: job.expiresAt ? job.expiresAt.toISOString() : null,
      province: job.enterprise?.province ?? null,
      city: job.enterprise?.city ?? null,
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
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
