import { Injectable, NotFoundException } from '@nestjs/common'
import type { PagedResult } from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { QueryCharityDto } from './dto/charity.dto'

export const CHARITY_DISCLAIMER = '本平台不具备公开募捐资格，不开展资金募集'

export interface CharityProjectView {
  id: string
  title: string
  category: string
  organizer: string
  partnerOrgId: string | null
  targetGroup: string | null
  goalDescription: string | null
  progressDescription: string | null
  disclaimer: string
  status: string
  createdAt: string
}

export interface CharityProjectDetail extends CharityProjectView {
  updates: Array<{
    id: string
    title: string
    content: string
    progressPercent: number | null
    createdAt: string
  }>
}

@Injectable()
export class CharityService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: QueryCharityDto): Promise<PagedResult<CharityProjectView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const where: Record<string, unknown> = {
      deletedAt: null,
      status: 'PUBLISHED',
      ...(query.category ? { category: query.category } : {}),
      ...(query.keyword
        ? {
            OR: [
              { title: { contains: query.keyword } },
              { organizer: { contains: query.keyword } },
            ],
          }
        : {}),
    }
    const [items, total] = await Promise.all([
      this.prisma.charityProject.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.charityProject.count({ where }),
    ])
    return {
      items: items.map((item) => this.toView(item)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string): Promise<CharityProjectDetail> {
    const project = await this.prisma.charityProject.findFirst({ where: { id, deletedAt: null } })
    if (!project || project.status !== 'PUBLISHED') throw new NotFoundException('公益项目不存在')
    const updates = await this.prisma.charityUpdate.findMany({
      where: { projectId: id },
      orderBy: { createdAt: 'desc' },
    })
    return {
      ...this.toView(project),
      updates: updates.map((item) => ({
        id: item.id,
        title: item.title,
        content: item.content,
        progressPercent: item.progressPercent,
        createdAt: item.createdAt.toISOString(),
      })),
    }
  }

  private toView(project: {
    id: string
    title: string
    category: string
    organizer: string
    partnerOrgId: string | null
    targetGroup: string | null
    goalDescription: string | null
    progressDescription: string | null
    disclaimer: string
    status: string
    createdAt: Date
  }): CharityProjectView {
    return {
      id: project.id,
      title: project.title,
      category: project.category,
      organizer: project.organizer,
      partnerOrgId: project.partnerOrgId,
      targetGroup: project.targetGroup,
      goalDescription: project.goalDescription,
      progressDescription: project.progressDescription,
      disclaimer: project.disclaimer,
      status: project.status,
      createdAt: project.createdAt.toISOString(),
    }
  }
}
