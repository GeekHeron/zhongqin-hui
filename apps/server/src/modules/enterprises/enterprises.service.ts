import { createHash } from 'node:crypto'
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import type {
  AdminAuditLogView,
  AdminEnterpriseApplicationDetail,
  AdminReviewRecordView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type {
  ApplyEnterpriseDto,
  ApproveEnterpriseDto,
  CreateJobDto,
  CreateProjectDto,
  QueryApplicationDto,
  QueryEnterpriseDto,
  ReviewEnterpriseDto,
} from './dto/enterprise.dto'

export interface EnterpriseView {
  id: string
  name: string
  categoryId: string
  categoryName: string | null
  industry: string | null
  province: string | null
  city: string | null
  introduction: string | null
  website: string | null
  isCommercial: boolean
  status: string
  jobCount: number
  projectCount: number
  createdAt: string
}

export interface EnterpriseDetail extends EnterpriseView {
  jobs: Array<{
    id: string
    title: string
    jobType: string
    location: string | null
    salaryMin: number | null
    salaryMax: number | null
  }>
  projects: Array<{
    id: string
    title: string
    projectType: string
    region: string | null
    budget: string | null
  }>
  canManage: boolean
}

export interface ApplicationView {
  id: string
  userId: string
  applicantName: string
  companyName: string
  categoryName: string | null
  region: string
  reviewStatus: string
  reviewNote: string | null
  createdAt: string
}

@Injectable()
export class EnterprisesService {
  constructor(private readonly prisma: PrismaService) {}

  async categories(): Promise<Array<{ id: string; name: string }>> {
    const items = await this.prisma.enterpriseCategory.findMany({ orderBy: { sortOrder: 'asc' } })
    return items.map((item) => ({ id: item.id, name: item.name }))
  }

  async list(query: QueryEnterpriseDto): Promise<PagedResult<EnterpriseView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const where: Record<string, unknown> = {
      deletedAt: null,
      status: 'ACTIVE',
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.province ? { province: query.province } : {}),
      ...(query.keyword
        ? {
            OR: [
              { name: { contains: query.keyword } },
              { introduction: { contains: query.keyword } },
            ],
          }
        : {}),
    }
    const [items, total] = await Promise.all([
      this.prisma.enterprise.findMany({
        where,
        include: {
          category: { select: { name: true } },
          _count: { select: { jobs: true, projects: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.enterprise.count({ where }),
    ])
    return {
      items: items.map((item) => this.toView(item)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, viewerId?: string): Promise<EnterpriseDetail> {
    const enterprise = await this.prisma.enterprise.findFirst({ where: { id, deletedAt: null } })
    if (!enterprise || enterprise.status !== 'ACTIVE')
      throw new NotFoundException('企业不存在或未公开')
    const [jobs, projects] = await Promise.all([
      this.prisma.job.findMany({
        where: { enterpriseId: id, status: 'PUBLISHED', deletedAt: null },
        take: 20,
      }),
      this.prisma.businessProject.findMany({
        where: { enterpriseId: id, status: 'PUBLISHED', deletedAt: null },
        take: 20,
      }),
    ])
    return {
      ...this.toView(
        await this.prisma.enterprise.findUniqueOrThrow({
          where: { id },
          include: {
            category: { select: { name: true } },
            _count: { select: { jobs: true, projects: true } },
          },
        }),
      ),
      jobs: jobs.map((job) => ({
        id: job.id,
        title: job.title,
        jobType: String(job.jobType),
        location: job.location,
        salaryMin: job.salaryMin,
        salaryMax: job.salaryMax,
      })),
      projects: projects.map((project) => ({
        id: project.id,
        title: project.title,
        projectType: String(project.projectType),
        region: project.region,
        budget: project.budget,
      })),
      canManage: Boolean(viewerId && enterprise.ownerUserId === viewerId),
    }
  }

  async apply(userId: string, dto: ApplyEnterpriseDto): Promise<ApplicationView> {
    if (dto.categoryId) {
      const category = await this.prisma.enterpriseCategory.findUnique({
        where: { id: dto.categoryId },
      })
      if (!category) throw new BadRequestException('企业分类不存在')
    }
    const existing = await this.prisma.enterpriseApplication.findFirst({
      where: { userId, companyName: dto.companyName, reviewStatus: 'PENDING' },
    })
    if (existing) throw new BadRequestException('已有相同名称的待审核申请')

    const application = await this.prisma.enterpriseApplication.create({
      data: {
        userId,
        companyName: dto.companyName,
        categoryId: dto.categoryId,
        licenseNo: dto.licenseNo ? createHash('sha256').update(dto.licenseNo).digest('hex') : null,
        contactPhone: dto.contactPhone
          ? createHash('sha256').update(dto.contactPhone).digest('hex')
          : null,
        province: dto.province,
        city: dto.city,
        description: dto.description,
        reviewStatus: 'PENDING',
      },
    })
    await this.prisma.reviewRecord.create({
      data: {
        targetType: 'ENTERPRISE_APPLICATION',
        targetId: application.id,
        action: 'SUBMIT',
        toStatus: 'PENDING',
        reviewerId: userId,
        note: '提交企业入驻申请',
      },
    })
    return this.applicationView(application.id)
  }

  async myApplications(userId: string): Promise<ApplicationView[]> {
    const items = await this.prisma.enterpriseApplication.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    })
    return Promise.all(items.map((item) => this.applicationView(item.id)))
  }

  async listApplications(
    query: QueryApplicationDto,
    scopeWhere: Record<string, unknown> = {},
  ): Promise<PagedResult<ApplicationView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where = {
      deletedAt: null,
      ...scopeWhere,
      ...(query.reviewStatus ? { reviewStatus: query.reviewStatus } : {}),
      ...(keyword
        ? {
            OR: [
              { companyName: { contains: keyword } },
              { description: { contains: keyword } },
              { user: { username: { contains: keyword } } },
            ],
          }
        : {}),
    }
    const [items, total] = await Promise.all([
      this.prisma.enterpriseApplication.findMany({
        where,
        include: { user: { select: { username: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.enterpriseApplication.count({ where }),
    ])
    return {
      items: await Promise.all(items.map((item) => this.applicationView(item.id))),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  /** 后台入驻审核详情：申请资料、审核轨迹与审计日志，仍受地区数据范围约束。 */
  async applicationDetail(
    id: string,
    scopeWhere: Record<string, unknown> = {},
  ): Promise<AdminEnterpriseApplicationDetail> {
    const item = await this.prisma.enterpriseApplication.findFirst({
      where: { id, deletedAt: null, ...scopeWhere },
      include: { user: { select: { username: true } }, category: { select: { name: true } } },
    })
    if (!item) throw new NotFoundException('入驻申请不存在或不在您的管理范围内')

    const reviewer = item.reviewerId
      ? await this.prisma.user.findUnique({
          where: { id: item.reviewerId },
          select: { username: true },
        })
      : null
    const [reviews, audits] = await Promise.all([
      this.prisma.reviewRecord.findMany({
        where: { targetType: 'ENTERPRISE_APPLICATION', targetId: id },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.findMany({
        where: { targetType: 'ENTERPRISE_APPLICATION', targetId: id },
        orderBy: { createdAt: 'desc' },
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
    ])

    const reviewRecords: AdminReviewRecordView[] = reviews.map((row) => ({
      id: row.id,
      action: String(row.action),
      fromStatus: row.fromStatus,
      toStatus: row.toStatus,
      reviewerName: reviewer?.username ?? null,
      note: row.note,
      createdAt: row.createdAt.toISOString(),
    }))
    const auditLogs: AdminAuditLogView[] = audits.map((row) => ({
      id: row.id,
      action: row.action,
      module: row.module,
      actorName: row.actorName,
      result: String(row.result),
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    }))

    return {
      id: item.id,
      userId: item.userId,
      applicantName: item.user.username,
      companyName: item.companyName,
      categoryName: item.category?.name ?? null,
      region: [item.province, item.city].filter(Boolean).join(' / '),
      description: item.description,
      reviewStatus: String(item.reviewStatus),
      reviewNote: item.reviewNote,
      reviewerName: reviewer?.username ?? null,
      reviewedAt: item.reviewedAt ? item.reviewedAt.toISOString() : null,
      createdAt: item.createdAt.toISOString(),
      reviewRecords,
      auditLogs,
    }
  }

  async review(
    applicationId: string,
    reviewerId: string,
    approve: boolean,
    approveDto: ApproveEnterpriseDto,
    reviewDto: ReviewEnterpriseDto,
    scopeWhere: Record<string, unknown> = {},
  ): Promise<ApplicationView> {
    const application = await this.prisma.enterpriseApplication.findFirst({
      where: { id: applicationId, deletedAt: null, ...scopeWhere },
    })
    if (!application) throw new NotFoundException('入驻申请不存在或不在管理范围内')
    if (application.reviewStatus !== 'PENDING') throw new BadRequestException('该申请已处理')

    const toStatus = approve ? 'APPROVED' : 'REJECTED'
    const categoryId =
      application.categoryId ?? (await this.prisma.enterpriseCategory.findFirstOrThrow({})).id
    await this.prisma.$transaction(async (tx) => {
      await tx.enterpriseApplication.update({
        where: { id: applicationId },
        data: {
          reviewStatus: toStatus,
          reviewerId,
          reviewedAt: new Date(),
          reviewNote: reviewDto.note ?? null,
        },
      })
      if (approve) {
        await tx.enterprise.create({
          data: {
            name: application.companyName,
            categoryId,
            province: application.province,
            city: application.city,
            introduction: approveDto.introduction ?? application.description,
            contactName: approveDto.contactName,
            contactPhone: application.contactPhone,
            website: approveDto.website,
            isCommercial: approveDto.isCommercial,
            ownerUserId: application.userId,
            status: 'ACTIVE',
            reviewerId,
            reviewedAt: new Date(),
          },
        })
      }
      await tx.reviewRecord.create({
        data: {
          targetType: 'ENTERPRISE_APPLICATION',
          targetId: applicationId,
          action: approve ? 'APPROVE' : 'REJECT',
          fromStatus: 'PENDING',
          toStatus,
          reviewerId,
          note: reviewDto.note ?? null,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: reviewerId,
          module: 'enterprise',
          action: approve ? 'enterprise:approve' : 'enterprise:reject',
          targetType: 'ENTERPRISE_APPLICATION',
          targetId: applicationId,
          result: 'SUCCESS',
          reason: reviewDto.note ?? null,
        },
      })
    })
    return this.applicationView(applicationId)
  }

  async createJob(
    enterpriseId: string,
    userId: string,
    dto: CreateJobDto,
  ): Promise<{ id: string }> {
    const enterprise = await this.prisma.enterprise.findFirst({
      where: { id: enterpriseId, deletedAt: null },
    })
    if (!enterprise) throw new NotFoundException('企业不存在')
    if (enterprise.ownerUserId !== userId) throw new ForbiddenException('仅企业负责人可发布招聘')
    if (dto.salaryMin != null && dto.salaryMax != null && dto.salaryMin > dto.salaryMax) {
      throw new BadRequestException('薪资区间无效')
    }
    const job = await this.prisma.job.create({
      data: {
        enterpriseId,
        title: dto.title,
        jobType: dto.jobType,
        location: dto.location,
        salaryMin: dto.salaryMin,
        salaryMax: dto.salaryMax,
        requirement: dto.requirement,
        status: 'PENDING',
      },
    })
    return { id: job.id }
  }

  async createProject(
    enterpriseId: string,
    userId: string,
    dto: CreateProjectDto,
  ): Promise<{ id: string }> {
    const enterprise = await this.prisma.enterprise.findFirst({
      where: { id: enterpriseId, deletedAt: null },
    })
    if (!enterprise) throw new NotFoundException('企业不存在')
    if (enterprise.ownerUserId !== userId)
      throw new ForbiddenException('仅企业负责人可发布合作项目')
    const project = await this.prisma.businessProject.create({
      data: {
        enterpriseId,
        title: dto.title,
        projectType: dto.projectType,
        region: dto.region,
        budget: dto.budget,
        description: dto.description,
        isCommercial: true,
        status: 'PENDING',
      },
    })
    return { id: project.id }
  }

  private toView(enterprise: {
    id: string
    name: string
    categoryId: string
    industry: string | null
    province: string | null
    city: string | null
    introduction: string | null
    website: string | null
    isCommercial: boolean
    status: string
    createdAt: Date
    category?: { name: string } | null
    _count: { jobs: number; projects: number }
  }): EnterpriseView {
    return {
      id: enterprise.id,
      name: enterprise.name,
      categoryId: enterprise.categoryId,
      categoryName: enterprise.category?.name ?? null,
      industry: enterprise.industry,
      province: enterprise.province,
      city: enterprise.city,
      introduction: enterprise.introduction,
      website: enterprise.website,
      isCommercial: enterprise.isCommercial,
      status: enterprise.status,
      jobCount: enterprise._count.jobs,
      projectCount: enterprise._count.projects,
      createdAt: enterprise.createdAt.toISOString(),
    }
  }

  private async applicationView(id: string): Promise<ApplicationView> {
    const item = await this.prisma.enterpriseApplication.findUniqueOrThrow({
      where: { id },
      include: { user: { select: { username: true } }, category: { select: { name: true } } },
    })
    return {
      id: item.id,
      userId: item.userId,
      applicantName: item.user.username,
      companyName: item.companyName,
      categoryName: item.category?.name ?? null,
      region: [item.province, item.city].filter(Boolean).join(' / '),
      reviewStatus: String(item.reviewStatus),
      reviewNote: item.reviewNote,
      createdAt: item.createdAt.toISOString(),
    }
  }
}
