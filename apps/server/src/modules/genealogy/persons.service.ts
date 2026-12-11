import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Visibility } from '@prisma/client'
import type { PagedResult } from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type {
  CreatePersonDto,
  CreateRelationDto,
  QueryPersonDto,
  UpdatePersonDto,
} from './dto/person.dto'
import { ClansService } from './clans.service'

export interface PersonView {
  id: string
  clanId: string
  branchId: string | null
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
  linkedUserId: string | null
}

export interface TreeView {
  persons: PersonView[]
  relations: Array<{ id: string; from: string; to: string; type: string }>
}

@Injectable()
export class PersonsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clans: ClansService,
  ) {}

  async list(
    clanId: string,
    query: QueryPersonDto,
    viewerId?: string,
    canManageOverride = false,
  ): Promise<PagedResult<PersonView>> {
    await this.clans.detail(clanId, viewerId).catch(() => {
      throw new ForbiddenException('无权访问该家族族谱')
    })
    const canManage = canManageOverride || (await this.isManager(clanId, viewerId))
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20

    const privacyCondition = canManage
      ? {}
      : viewerId
        ? { OR: [{ privacyLevel: Visibility.PUBLIC }, { privacyLevel: Visibility.MEMBERS_ONLY }] }
        : { privacyLevel: Visibility.PUBLIC }

    const where: Record<string, unknown> = {
      clanId,
      deletedAt: null,
      AND: [privacyCondition],
      ...(query.keyword ? { name: { contains: query.keyword } } : {}),
      ...(query.isLiving !== undefined ? { isLiving: query.isLiving } : {}),
    }
    const [persons, total] = await Promise.all([
      this.prisma.genealogyPerson.findMany({
        where,
        orderBy: [{ generationNo: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.genealogyPerson.count({ where }),
    ])
    return {
      items: persons.map((person) => this.toView(person)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async findOne(id: string, viewerId?: string, canManageOverride = false): Promise<PersonView> {
    const person = await this.prisma.genealogyPerson.findFirst({ where: { id, deletedAt: null } })
    if (!person) throw new NotFoundException('族谱人物不存在')

    const canManage = canManageOverride || (await this.isManager(person.clanId, viewerId))
    if (!canManage && person.privacyLevel === 'PRIVATE') {
      throw new ForbiddenException('该人物资料为私密，未经授权不可查看')
    }
    if (!canManage && person.privacyLevel === 'MEMBERS_ONLY' && !viewerId) {
      throw new ForbiddenException('该人物资料仅家族成员可见')
    }
    return this.toView(person)
  }

  async create(clanId: string, userId: string, dto: CreatePersonDto): Promise<PersonView> {
    await this.assertCanManage(clanId, userId)

    // 隐私铁律：在世人物不得设为 PUBLIC
    if (dto.isLiving && dto.privacyLevel === 'PUBLIC') {
      throw new BadRequestException('在世人物不得公开，请选择私密或仅成员可见')
    }
    const privacyLevel = dto.isLiving
      ? (dto.privacyLevel ?? 'PRIVATE')
      : (dto.privacyLevel ?? 'PUBLIC')

    const person = await this.prisma.genealogyPerson.create({
      data: {
        clanId,
        branchId: dto.branchId,
        name: dto.name,
        gender: dto.gender ?? 'UNKNOWN',
        birthYear: dto.birthYear,
        deathYear: dto.deathYear,
        isLiving: dto.isLiving ?? false,
        generationNo: dto.generationNo,
        biography: dto.biography,
        nativePlace: dto.nativePlace,
        privacyLevel,
        source: dto.source,
        verificationStatus: 'UNVERIFIED',
        createdBy: userId,
      },
    })
    return this.toView(person)
  }

  async update(id: string, userId: string, dto: UpdatePersonDto): Promise<PersonView> {
    const person = await this.prisma.genealogyPerson.findFirst({ where: { id, deletedAt: null } })
    if (!person) throw new NotFoundException('族谱人物不存在')
    await this.assertCanManage(person.clanId, userId)

    const isLiving = dto.isLiving ?? person.isLiving
    const privacyLevel = dto.privacyLevel ?? person.privacyLevel
    if (isLiving && privacyLevel === 'PUBLIC') {
      throw new BadRequestException('在世人物不得公开，请选择私密或仅成员可见')
    }

    const data: Record<string, unknown> = {}
    for (const key of [
      'name',
      'gender',
      'birthYear',
      'deathYear',
      'isLiving',
      'generationNo',
      'biography',
      'privacyLevel',
      'verificationStatus',
      'source',
    ] as const) {
      if (dto[key] !== undefined) data[key] = dto[key]
    }
    await this.prisma.genealogyPerson.update({ where: { id }, data })
    return this.findOne(id, userId, true)
  }

  /** 成员认领：把族谱人物关联到当前用户账号，需家族管理员审核时另行处理。 */
  async claim(id: string, userId: string): Promise<PersonView> {
    const person = await this.prisma.genealogyPerson.findFirst({ where: { id, deletedAt: null } })
    if (!person) throw new NotFoundException('族谱人物不存在')
    if (!person.isLiving) throw new BadRequestException('仅可在世人物可认领')
    if (person.linkedUserId) throw new BadRequestException('该人物已被认领')

    const membership = await this.prisma.clanMember.findFirst({
      where: { clanId: person.clanId, userId, joinStatus: 'APPROVED', deletedAt: null },
    })
    if (!membership) throw new ForbiddenException('需先成为家族成员才能认领')

    await this.prisma.genealogyPerson.update({ where: { id }, data: { linkedUserId: userId } })
    return this.findOne(id, userId)
  }

  async addRelation(
    clanId: string,
    userId: string,
    dto: CreateRelationDto,
  ): Promise<{ id: string }> {
    await this.assertCanManage(clanId, userId)
    if (dto.fromPersonId === dto.toPersonId) throw new BadRequestException('不能建立自身关系')

    const persons = await this.prisma.genealogyPerson.findMany({
      where: { id: { in: [dto.fromPersonId, dto.toPersonId] }, clanId, deletedAt: null },
    })
    if (persons.length !== 2) throw new BadRequestException('人物不属于该家族')

    const relation = await this.prisma.genealogyRelation.create({
      data: {
        clanId,
        fromPersonId: dto.fromPersonId,
        toPersonId: dto.toPersonId,
        relationType: dto.relationType,
        source: dto.source,
      },
    })
    return { id: relation.id }
  }

  /** 世系树：只返回当前用户可见的人物与关系。 */
  async tree(clanId: string, viewerId?: string, canManageOverride = false): Promise<TreeView> {
    await this.clans.detail(clanId, viewerId).catch(() => {
      throw new ForbiddenException('无权访问该家族族谱')
    })
    const canManage = canManageOverride || (await this.isManager(clanId, viewerId))
    const privilege = canManage
      ? {}
      : viewerId
        ? { OR: [{ privacyLevel: Visibility.PUBLIC }, { privacyLevel: Visibility.MEMBERS_ONLY }] }
        : { privacyLevel: Visibility.PUBLIC }

    const [persons, relations] = await Promise.all([
      this.prisma.genealogyPerson.findMany({
        where: { clanId, deletedAt: null, ...privilege },
        orderBy: { generationNo: 'asc' },
      }),
      this.prisma.genealogyRelation.findMany({ where: { clanId, deletedAt: null } }),
    ])
    const visibleIds = new Set(persons.map((person) => person.id))
    return {
      persons: persons.map((person) => this.toView(person)),
      relations: relations
        .filter(
          (relation) =>
            visibleIds.has(relation.fromPersonId) && visibleIds.has(relation.toPersonId),
        )
        .map((relation) => ({
          id: relation.id,
          from: relation.fromPersonId,
          to: relation.toPersonId,
          type: String(relation.relationType),
        })),
    }
  }

  private async isManager(clanId: string, userId?: string): Promise<boolean> {
    if (!userId) return false
    const membership = await this.prisma.clanMember.findFirst({
      where: { clanId, userId, joinStatus: 'APPROVED', deletedAt: null },
    })
    return Boolean(membership && (membership.role === 'ADMIN' || membership.role === 'FOUNDER'))
  }

  private async assertCanManage(clanId: string, userId: string): Promise<void> {
    if (!(await this.isManager(clanId, userId))) {
      throw new ForbiddenException('仅家族管理员可管理族谱人物')
    }
  }

  private toView(person: {
    id: string
    clanId: string
    branchId: string | null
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
    linkedUserId: string | null
  }): PersonView {
    return {
      id: person.id,
      clanId: person.clanId,
      branchId: person.branchId,
      name: person.name,
      gender: person.gender,
      birthYear: person.birthYear,
      deathYear: person.deathYear,
      isLiving: person.isLiving,
      generationNo: person.generationNo,
      biography: person.biography,
      nativePlace: person.nativePlace,
      privacyLevel: person.privacyLevel,
      source: person.source,
      verificationStatus: person.verificationStatus,
      linkedUserId: person.linkedUserId,
    }
  }
}
