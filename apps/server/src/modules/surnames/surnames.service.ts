import { Injectable, NotFoundException } from '@nestjs/common'
import type { PagedResult } from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'

export interface SurnameView {
  id: string
  name: string
  pinyin: string | null
  verificationStatus: string
}

export interface SurnameDetail extends SurnameView {
  origin: string | null
  history: string | null
  hallNames: string[]
  ancestralSeats: string[]
  generationPoems: string[]
  /** 资料来源；为空表示尚未核实，前端必须标注「待核实」 */
  source: string | null
  verified: boolean
  relatedClans: Array<{ id: string; name: string; hallName: string | null }>
  relatedOrganizations: Array<{
    id: string
    name: string
    orgType: string
    province: string | null
  }>
  viewCount: number
}

export interface SurnameCategory {
  letter: string
  count: number
}

@Injectable()
export class SurnamesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(params: {
    page: number
    pageSize: number
    keyword?: string
    letter?: string
  }): Promise<PagedResult<SurnameView>> {
    const page = Number(params.page) || 1
    const pageSize = Number(params.pageSize) || 20
    const where: Record<string, unknown> = { deletedAt: null, status: 'ACTIVE' }
    if (params.keyword) {
      where.OR = [{ name: { contains: params.keyword } }, { pinyin: { contains: params.keyword } }]
    }
    if (params.letter) {
      const upper = params.letter.toUpperCase()
      if (upper === '其他') {
        where.pinyin = null
      } else {
        where.pinyin = { startsWith: upper }
      }
    }

    const [items, total] = await Promise.all([
      this.prisma.surname.findMany({
        where,
        select: { id: true, name: true, pinyin: true, verificationStatus: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.surname.count({ where }),
    ])
    return {
      items: items.map((item) => ({
        ...item,
        verificationStatus: String(item.verificationStatus),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  /** 按拼音首字母统计，仅用于筛选导航，不产生任何史料内容。 */
  async categories(): Promise<SurnameCategory[]> {
    const surnames = await this.prisma.surname.findMany({
      where: { deletedAt: null, status: 'ACTIVE' },
      select: { pinyin: true },
    })
    const counts = new Map<string, number>()
    for (const item of surnames) {
      const letter = item.pinyin?.[0]?.toUpperCase() ?? '其他'
      counts.set(letter, (counts.get(letter) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([letter, count]) => ({ letter, count }))
      .sort((a, b) => a.letter.localeCompare(b.letter))
  }

  async detail(id: string): Promise<SurnameDetail> {
    const surname = await this.prisma.surname.findFirst({ where: { id, deletedAt: null } })
    if (!surname) throw new NotFoundException('姓氏不存在')

    const [clans, organizations] = await Promise.all([
      this.prisma.clan.findMany({
        where: { surnameId: id, status: 'ACTIVE', deletedAt: null },
        select: { id: true, name: true, hallName: true },
        take: 20,
      }),
      this.prisma.organization.findMany({
        where: { surnameId: id, status: 'ACTIVE', deletedAt: null },
        select: { id: true, name: true, orgType: true, province: true },
        take: 20,
      }),
    ])

    await this.prisma.surname.update({ where: { id }, data: { viewCount: { increment: 1 } } })

    return {
      id: surname.id,
      name: surname.name,
      pinyin: surname.pinyin,
      verificationStatus: String(surname.verificationStatus),
      origin: surname.origin,
      history: surname.history,
      hallNames: surname.hallNames,
      ancestralSeats: surname.ancestralSeats,
      generationPoems: surname.generationPoems,
      source: surname.source,
      verified: Boolean(surname.source && surname.verificationStatus === 'VERIFIED'),
      relatedClans: clans.map((item) => ({
        id: item.id,
        name: item.name,
        hallName: item.hallName,
      })),
      relatedOrganizations: organizations.map((item) => ({
        ...item,
        orgType: String(item.orgType),
      })),
      viewCount: surname.viewCount + 1,
    }
  }
}
