import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { CommonStatus, Prisma, VerificationStatus } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminSurnameDetail,
  AdminSurnameView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminSurnameQueryDto,
  CreateSurnameDto,
  UpdateSurnameDto,
} from './dto/admin-surnames.dto'

const SURNAME_INCLUDE = {
  _count: { select: { clans: true, organizations: true } },
} satisfies Prisma.SurnameInclude

type SurnameWithCounts = Prisma.SurnameGetPayload<{ include: typeof SURNAME_INCLUDE }>

interface AuditRow {
  id: string
  action: string
  module: string
  actorName: string | null
  result: string
  reason: string | null
  createdAt: Date
}

interface SurnameContent {
  name: string
  pinyin: string | null
  origin: string | null
  history: string | null
  hallNames: string[]
  ancestralSeats: string[]
  generationPoems: string[]
  source: string | null
  verificationStatus: string
  status: string
  sortOrder: number
}

@Injectable()
export class AdminSurnamesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AdminSurnameQueryDto): Promise<PagedResult<AdminSurnameView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where: Prisma.SurnameWhereInput = {
      deletedAt: null,
      ...(query.verificationStatus
        ? { verificationStatus: query.verificationStatus as VerificationStatus }
        : {}),
      ...(query.status ? { status: query.status as CommonStatus } : {}),
      ...(query.hasSource === 'true'
        ? { AND: [{ source: { not: null } }, { source: { not: '' } }] }
        : {}),
      ...(query.hasSource === 'false' ? { OR: [{ source: null }, { source: '' }] } : {}),
      ...(keyword
        ? {
            OR: [
              { name: { contains: keyword } },
              { pinyin: { contains: keyword, mode: 'insensitive' } },
              { source: { contains: keyword } },
            ],
          }
        : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.surname.findMany({
        where,
        include: SURNAME_INCLUDE,
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.surname.count({ where }),
    ])

    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string): Promise<AdminSurnameDetail> {
    const surname = await this.findSurname(id)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'SURNAME', targetId: id },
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
    })
    return {
      ...this.toView(surname),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(dto: CreateSurnameDto, auth: UserAuthorization): Promise<AdminSurnameDetail> {
    const duplicate = await this.prisma.surname.findUnique({ where: { name: dto.name } })
    if (duplicate) throw new BadRequestException('该姓氏已存在')

    const content: SurnameContent = {
      name: dto.name,
      pinyin: this.text(dto.pinyin),
      origin: this.text(dto.origin),
      history: this.text(dto.history),
      hallNames: this.stringList(dto.hallNames),
      ancestralSeats: this.stringList(dto.ancestralSeats),
      generationPoems: this.stringList(dto.generationPoems),
      source: this.text(dto.source),
      verificationStatus: dto.verificationStatus ?? 'UNVERIFIED',
      status: dto.status ?? 'ACTIVE',
      sortOrder: dto.sortOrder ?? 0,
    }
    this.assertSource(content)

    const surname = await this.prisma.$transaction(async (tx) => {
      const created = await tx.surname.create({
        data: this.toPrismaCreateContent(content),
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'surname',
          action: 'surname:create',
          targetType: 'SURNAME',
          targetId: created.id,
          afterData: { ...content },
          result: 'SUCCESS',
        },
      })
      return created
    })

    return this.detail(surname.id)
  }

  async update(
    id: string,
    dto: UpdateSurnameDto,
    auth: UserAuthorization,
  ): Promise<AdminSurnameDetail> {
    const existing = await this.findSurname(id)
    const before = this.fromEntity(existing)
    const content: SurnameContent = {
      ...before,
      ...(dto.pinyin !== undefined ? { pinyin: this.text(dto.pinyin) } : {}),
      ...(dto.origin !== undefined ? { origin: this.text(dto.origin) } : {}),
      ...(dto.history !== undefined ? { history: this.text(dto.history) } : {}),
      ...(dto.hallNames !== undefined ? { hallNames: this.stringList(dto.hallNames) } : {}),
      ...(dto.ancestralSeats !== undefined
        ? { ancestralSeats: this.stringList(dto.ancestralSeats) }
        : {}),
      ...(dto.generationPoems !== undefined
        ? { generationPoems: this.stringList(dto.generationPoems) }
        : {}),
      ...(dto.source !== undefined ? { source: this.text(dto.source) } : {}),
      ...(dto.verificationStatus !== undefined
        ? { verificationStatus: dto.verificationStatus }
        : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
    }
    this.assertSource(content)

    await this.prisma.$transaction(async (tx) => {
      await tx.surname.update({ where: { id }, data: this.toPrismaContent(content) })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'surname',
          action: 'surname:update',
          targetType: 'SURNAME',
          targetId: id,
          beforeData: { ...before },
          afterData: { ...content },
          result: 'SUCCESS',
        },
      })
    })

    return this.detail(id)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const surname = await this.findSurname(id)
    if (surname._count.clans > 0 || surname._count.organizations > 0) {
      throw new BadRequestException('该姓氏已关联家族或组织，不能直接删除')
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.surname.update({
        where: { id },
        data: { deletedAt: new Date(), status: CommonStatus.INACTIVE },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'surname',
          action: 'surname:delete',
          targetType: 'SURNAME',
          targetId: id,
          beforeData: { name: surname.name },
          result: 'SUCCESS',
        },
      })
    })

    return { id }
  }

  /** 史料纪律：任何史料内容或“已核实”状态都必须有来源，不录入无来源史料。 */
  private assertSource(content: SurnameContent): void {
    const hasHistoricalContent = Boolean(
      content.origin ||
      content.history ||
      content.hallNames.length ||
      content.ancestralSeats.length ||
      content.generationPoems.length,
    )
    if ((hasHistoricalContent || content.verificationStatus === 'VERIFIED') && !content.source) {
      throw new BadRequestException('史料内容或“已核实”状态必须填写资料来源')
    }
  }

  private text(value: string | undefined | null): string | null {
    const trimmed = value?.trim()
    return trimmed ? trimmed : null
  }

  private stringList(values: string[] | undefined): string[] {
    return (values ?? []).map((value) => value.trim()).filter(Boolean)
  }

  private fromEntity(surname: SurnameWithCounts): SurnameContent {
    return {
      name: surname.name,
      pinyin: surname.pinyin,
      origin: surname.origin,
      history: surname.history,
      hallNames: surname.hallNames,
      ancestralSeats: surname.ancestralSeats,
      generationPoems: surname.generationPoems,
      source: surname.source,
      verificationStatus: String(surname.verificationStatus),
      status: String(surname.status),
      sortOrder: surname.sortOrder,
    }
  }

  private toPrismaCreateContent(content: SurnameContent): Prisma.SurnameUncheckedCreateInput {
    return {
      name: content.name,
      pinyin: content.pinyin,
      origin: content.origin,
      history: content.history,
      hallNames: content.hallNames,
      ancestralSeats: content.ancestralSeats,
      generationPoems: content.generationPoems,
      source: content.source,
      verificationStatus: content.verificationStatus as VerificationStatus,
      status: content.status as CommonStatus,
      sortOrder: content.sortOrder,
    }
  }

  private toPrismaContent(content: SurnameContent): Prisma.SurnameUncheckedUpdateInput {
    return {
      pinyin: content.pinyin,
      origin: content.origin,
      history: content.history,
      hallNames: content.hallNames,
      ancestralSeats: content.ancestralSeats,
      generationPoems: content.generationPoems,
      source: content.source,
      verificationStatus: content.verificationStatus as VerificationStatus,
      status: content.status as CommonStatus,
      sortOrder: content.sortOrder,
    }
  }

  private async findSurname(id: string): Promise<SurnameWithCounts> {
    const surname = await this.prisma.surname.findFirst({
      where: { id, deletedAt: null },
      include: SURNAME_INCLUDE,
    })
    if (!surname) throw new NotFoundException('姓氏不存在')
    return surname
  }

  private toView(surname: SurnameWithCounts): AdminSurnameView {
    return {
      id: surname.id,
      name: surname.name,
      pinyin: surname.pinyin,
      origin: surname.origin,
      history: surname.history,
      hallNames: surname.hallNames,
      ancestralSeats: surname.ancestralSeats,
      generationPoems: surname.generationPoems,
      source: surname.source,
      verificationStatus: String(surname.verificationStatus),
      status: String(surname.status),
      sortOrder: surname.sortOrder,
      viewCount: surname.viewCount,
      clanCount: surname._count.clans,
      organizationCount: surname._count.organizations,
      createdAt: surname.createdAt.toISOString(),
      updatedAt: surname.updatedAt.toISOString(),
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
