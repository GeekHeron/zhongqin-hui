import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Gender, Prisma, VerificationStatus, Visibility } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminGenealogyPersonDetail,
  AdminGenealogyPersonView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminPersonQueryDto,
  CreateAdminPersonDto,
  UpdateAdminPersonDto,
} from './dto/admin-genealogy-persons.dto'

const PERSON_INCLUDE = {
  clan: { select: { name: true } },
  branch: { select: { name: true } },
  _count: { select: { relationsFrom: true, relationsTo: true } },
} satisfies Prisma.GenealogyPersonInclude

type PersonWithRelations = Prisma.GenealogyPersonGetPayload<{ include: typeof PERSON_INCLUDE }>

interface AuditRow {
  id: string
  action: string
  module: string
  actorName: string | null
  result: string
  reason: string | null
  createdAt: Date
}

interface PersonContent {
  clanId: string
  name: string
  gender: string
  birthYear: number | null
  deathYear: number | null
  isLiving: boolean
  generationNo: number | null
  biography: string | null
  nativePlace: string | null
  privacyLevel: string
  source: string | null
  verificationStatus: string
  branchId: string | null
}

@Injectable()
export class AdminGenealogyPersonsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminPersonQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminGenealogyPersonView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const andConditions: Prisma.GenealogyPersonWhereInput[] = [this.scopeWhere(auth)]
    const orConditions: Prisma.GenealogyPersonWhereInput[] = []
    if (query.hasSource === 'true') {
      andConditions.push({ source: { not: null } }, { source: { not: '' } })
    }
    if (query.hasSource === 'false') {
      orConditions.push({ source: null }, { source: '' })
    }
    if (keyword) {
      orConditions.push(
        { name: { contains: keyword } },
        { biography: { contains: keyword } },
        { nativePlace: { contains: keyword } },
      )
    }

    const where: Prisma.GenealogyPersonWhereInput = {
      deletedAt: null,
      AND: andConditions,
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.clanId ? { clanId: query.clanId } : {}),
      ...(query.branchId ? { branchId: query.branchId } : {}),
      ...(query.isLiving !== undefined ? { isLiving: query.isLiving } : {}),
      ...(query.privacyLevel ? { privacyLevel: query.privacyLevel as Visibility } : {}),
      ...(query.verificationStatus
        ? { verificationStatus: query.verificationStatus as VerificationStatus }
        : {}),
      ...(query.gender ? { gender: query.gender as Gender } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.genealogyPerson.findMany({
        where,
        include: PERSON_INCLUDE,
        orderBy: [{ clanId: 'asc' }, { generationNo: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.genealogyPerson.count({ where }),
    ])

    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminGenealogyPersonDetail> {
    const person = await this.findScopedPerson(id, auth)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'GENEALOGY_PERSON', targetId: id },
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
      ...this.toView(person),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(
    dto: CreateAdminPersonDto,
    auth: UserAuthorization,
  ): Promise<AdminGenealogyPersonDetail> {
    await this.assertClan(dto.clanId, auth)
    await this.assertBranch(dto.clanId, dto.branchId)

    const isLiving = dto.isLiving ?? false
    const content: PersonContent = {
      clanId: dto.clanId,
      name: dto.name,
      gender: dto.gender ?? 'UNKNOWN',
      birthYear: dto.birthYear ?? null,
      deathYear: dto.deathYear ?? null,
      isLiving,
      generationNo: dto.generationNo ?? null,
      biography: this.text(dto.biography),
      nativePlace: this.text(dto.nativePlace),
      privacyLevel: dto.privacyLevel ?? (isLiving ? 'PRIVATE' : 'PUBLIC'),
      source: this.text(dto.source),
      verificationStatus: dto.verificationStatus ?? 'UNVERIFIED',
      branchId: dto.branchId ?? null,
    }
    this.assertPrivacyAndSource(content)

    const person = await this.prisma.$transaction(async (tx) => {
      const created = await tx.genealogyPerson.create({
        data: {
          ...this.toPrismaCreateContent(content),
          createdBy: auth.userId,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'genealogy',
          action: 'genealogy:person_create',
          targetType: 'GENEALOGY_PERSON',
          targetId: created.id,
          afterData: { ...content },
          result: 'SUCCESS',
        },
      })
      return created
    })

    return this.detail(person.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminPersonDto,
    auth: UserAuthorization,
  ): Promise<AdminGenealogyPersonDetail> {
    const person = await this.findScopedPerson(id, auth)
    if (dto.branchId !== undefined) await this.assertBranch(person.clanId, dto.branchId)

    const before = this.fromEntity(person)
    const content: PersonContent = {
      ...before,
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
      ...(dto.birthYear !== undefined ? { birthYear: dto.birthYear } : {}),
      ...(dto.deathYear !== undefined ? { deathYear: dto.deathYear } : {}),
      ...(dto.isLiving !== undefined ? { isLiving: dto.isLiving } : {}),
      ...(dto.generationNo !== undefined ? { generationNo: dto.generationNo } : {}),
      ...(dto.biography !== undefined ? { biography: this.text(dto.biography) } : {}),
      ...(dto.nativePlace !== undefined ? { nativePlace: this.text(dto.nativePlace) } : {}),
      ...(dto.privacyLevel !== undefined ? { privacyLevel: dto.privacyLevel } : {}),
      ...(dto.source !== undefined ? { source: this.text(dto.source) } : {}),
      ...(dto.verificationStatus !== undefined
        ? { verificationStatus: dto.verificationStatus }
        : {}),
      ...(dto.branchId !== undefined ? { branchId: dto.branchId } : {}),
    }
    this.assertPrivacyAndSource(content)

    await this.prisma.$transaction(async (tx) => {
      await tx.genealogyPerson.update({
        where: { id },
        data: this.toPrismaUpdateContent(content),
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'genealogy',
          action: 'genealogy:person_update',
          targetType: 'GENEALOGY_PERSON',
          targetId: id,
          beforeData: { ...before },
          afterData: { ...content },
          result: 'SUCCESS',
        },
      })
    })

    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const person = await this.findScopedPerson(id, auth)
    await this.prisma.$transaction(async (tx) => {
      await tx.genealogyPerson.update({ where: { id }, data: { deletedAt: new Date() } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'genealogy',
          action: 'genealogy:person_delete',
          targetType: 'GENEALOGY_PERSON',
          targetId: id,
          beforeData: { name: person.name, clanId: person.clanId },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  /** 在世人物不得公开；标记已核实必须有来源。 */
  private assertPrivacyAndSource(content: PersonContent): void {
    if (content.isLiving && content.privacyLevel === 'PUBLIC') {
      throw new BadRequestException('在世人物不得公开，请选择私密或仅成员可见')
    }
    if (content.verificationStatus === 'VERIFIED' && !content.source) {
      throw new BadRequestException('标记已核实必须填写资料来源')
    }
  }

  private async assertClan(clanId: string, auth: UserAuthorization): Promise<void> {
    const clan = await this.prisma.clan.findFirst({
      where: { id: clanId, deletedAt: null, AND: [this.clanScope(auth)] },
      select: { id: true },
    })
    if (!clan) throw new BadRequestException('家族不存在或不在您的管理范围内')
  }

  private async assertBranch(clanId: string, branchId: string | undefined): Promise<void> {
    if (!branchId) return
    const branch = await this.prisma.clanBranch.findFirst({
      where: { id: branchId, clanId, deletedAt: null },
      select: { id: true },
    })
    if (!branch) throw new BadRequestException('支系不属于该家族')
  }

  private async findScopedPerson(
    id: string,
    auth: UserAuthorization,
  ): Promise<PersonWithRelations> {
    const person = await this.prisma.genealogyPerson.findFirst({
      where: { id, deletedAt: null, AND: [this.scopeWhere(auth)] },
      include: PERSON_INCLUDE,
    })
    if (!person) throw new NotFoundException('族谱人物不存在或不在您的管理范围内')
    return person
  }

  private scopeWhere(auth: UserAuthorization): Prisma.GenealogyPersonWhereInput {
    return { clan: this.clanScope(auth) }
  }

  private clanScope(auth: UserAuthorization): Prisma.ClanWhereInput {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return {}

    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (region) {
      const parts = (region.scopeValue ?? '')
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
      if (parts.length > 0) {
        return { AND: parts.map((part) => ({ nativePlace: { contains: part } })) }
      }
    }

    const clan = auth.scopes.find((item) => item.scopeType === 'CLAN' && item.scopeId)
    if (clan?.scopeId) return { id: clan.scopeId }

    if (auth.roles.length > 0) return { createdBy: auth.userId }
    return { id: '__NO_SCOPE__' }
  }

  private text(value: string | undefined | null): string | null {
    const trimmed = value?.trim()
    return trimmed ? trimmed : null
  }

  private fromEntity(person: PersonWithRelations): PersonContent {
    return {
      clanId: person.clanId,
      name: person.name,
      gender: String(person.gender),
      birthYear: person.birthYear,
      deathYear: person.deathYear,
      isLiving: person.isLiving,
      generationNo: person.generationNo,
      biography: person.biography,
      nativePlace: person.nativePlace,
      privacyLevel: String(person.privacyLevel),
      source: person.source,
      verificationStatus: String(person.verificationStatus),
      branchId: person.branchId,
    }
  }

  private toPrismaCreateContent(
    content: PersonContent,
  ): Prisma.GenealogyPersonUncheckedCreateInput {
    return {
      clanId: content.clanId,
      name: content.name,
      gender: content.gender as Gender,
      birthYear: content.birthYear,
      deathYear: content.deathYear,
      isLiving: content.isLiving,
      generationNo: content.generationNo,
      biography: content.biography,
      nativePlace: content.nativePlace,
      privacyLevel: content.privacyLevel as Visibility,
      source: content.source,
      verificationStatus: content.verificationStatus as VerificationStatus,
      branchId: content.branchId,
    }
  }

  private toPrismaUpdateContent(
    content: PersonContent,
  ): Prisma.GenealogyPersonUncheckedUpdateInput {
    return {
      name: content.name,
      gender: content.gender as Gender,
      birthYear: content.birthYear,
      deathYear: content.deathYear,
      isLiving: content.isLiving,
      generationNo: content.generationNo,
      biography: content.biography,
      nativePlace: content.nativePlace,
      privacyLevel: content.privacyLevel as Visibility,
      source: content.source,
      verificationStatus: content.verificationStatus as VerificationStatus,
      branchId: content.branchId,
    }
  }

  private toView(person: PersonWithRelations): AdminGenealogyPersonView {
    return {
      id: person.id,
      clanId: person.clanId,
      clanName: person.clan?.name ?? null,
      branchId: person.branchId,
      branchName: person.branch?.name ?? null,
      name: person.name,
      gender: String(person.gender),
      birthYear: person.birthYear,
      deathYear: person.deathYear,
      isLiving: person.isLiving,
      generationNo: person.generationNo,
      biography: person.biography,
      nativePlace: person.nativePlace,
      privacyLevel: String(person.privacyLevel),
      source: person.source,
      verificationStatus: String(person.verificationStatus),
      linkedUserId: person.linkedUserId,
      createdBy: person.createdBy,
      relationCount: person._count.relationsFrom + person._count.relationsTo,
      createdAt: person.createdAt.toISOString(),
      updatedAt: person.updatedAt.toISOString(),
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
