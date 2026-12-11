import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import type { PagedResult } from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { CreateBranchDto, CreateClanDto, QueryClanDto, UpdateClanDto } from './dto/clan.dto'

export interface ClanView {
  id: string
  name: string
  surnameId: string
  surnameName: string | null
  ancestor: string | null
  nativePlace: string | null
  hallName: string | null
  generationPoem: string | null
  introduction: string | null
  visibility: string
  status: string
  branchCount: number
  memberCount: number
  personCount: number
  createdAt: string
}

export interface BranchView {
  id: string
  clanId: string
  parentId: string | null
  name: string
  description: string | null
  children: BranchView[]
}

@Injectable()
export class ClansService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: QueryClanDto, viewerId?: string): Promise<PagedResult<ClanView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    // 可见性条件与非成员可见的 PUBLIC 条件用 AND 组合，避免多个 OR 互相覆盖
    const visibilityCondition = viewerId
      ? {
          OR: [
            { visibility: 'PUBLIC' },
            { members: { some: { userId: viewerId, joinStatus: 'APPROVED' } } },
          ],
        }
      : { visibility: 'PUBLIC' }
    const where: Record<string, unknown> = {
      deletedAt: null,
      status: 'ACTIVE',
      AND: [visibilityCondition],
      ...(query.surnameId ? { surnameId: query.surnameId } : {}),
      ...(query.keyword
        ? {
            OR: [
              { name: { contains: query.keyword } },
              { nativePlace: { contains: query.keyword } },
            ],
          }
        : {}),
    }

    const [clans, total] = await Promise.all([
      this.prisma.clan.findMany({
        where,
        include: {
          surname: { select: { name: true } },
          _count: { select: { branches: true, members: true, persons: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.clan.count({ where }),
    ])
    return {
      items: clans.map((clan) => ({
        id: clan.id,
        name: clan.name,
        surnameId: clan.surnameId,
        surnameName: clan.surname?.name ?? null,
        ancestor: clan.ancestor,
        nativePlace: clan.nativePlace,
        hallName: clan.hallName,
        generationPoem: clan.generationPoem,
        introduction: clan.introduction,
        visibility: String(clan.visibility),
        status: String(clan.status),
        branchCount: clan._count.branches,
        memberCount: clan._count.members,
        personCount: clan._count.persons,
        createdAt: clan.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, viewerId?: string): Promise<ClanView & { canManage: boolean }> {
    const clan = await this.prisma.clan.findFirst({ where: { id, deletedAt: null } })
    if (!clan) throw new NotFoundException('家族不存在')

    const membership = viewerId
      ? await this.prisma.clanMember.findFirst({
          where: { clanId: id, userId: viewerId, joinStatus: 'APPROVED', deletedAt: null },
        })
      : null
    const canManage = Boolean(
      membership && (membership.role === 'ADMIN' || membership.role === 'FOUNDER'),
    )
    const isMember = Boolean(membership)
    if (clan.visibility !== 'PUBLIC' && !isMember && !canManage) {
      throw new ForbiddenException('该家族资料不公开，仅成员可查看')
    }

    const [surname, counts] = await Promise.all([
      this.prisma.surname.findUnique({ where: { id: clan.surnameId } }),
      this.prisma.clan.findUniqueOrThrow({
        where: { id },
        include: { _count: { select: { branches: true, members: true, persons: true } } },
      }),
    ])
    return {
      id: clan.id,
      name: clan.name,
      surnameId: clan.surnameId,
      surnameName: surname?.name ?? null,
      ancestor: clan.ancestor,
      nativePlace: clan.nativePlace,
      hallName: clan.hallName,
      generationPoem: clan.generationPoem,
      introduction: clan.introduction,
      visibility: String(clan.visibility),
      status: String(clan.status),
      branchCount: counts._count.branches,
      memberCount: counts._count.members,
      personCount: counts._count.persons,
      createdAt: clan.createdAt.toISOString(),
      canManage,
    }
  }

  async create(userId: string, dto: CreateClanDto): Promise<ClanView> {
    const surname = await this.prisma.surname.findUnique({ where: { id: dto.surnameId } })
    if (!surname) throw new NotFoundException('姓氏不存在')

    const clan = await this.prisma.clan.create({
      data: {
        name: dto.name,
        surnameId: dto.surnameId,
        ancestor: dto.ancestor,
        nativePlace: dto.nativePlace,
        hallName: dto.hallName,
        generationPoem: dto.generationPoem,
        introduction: dto.introduction,
        visibility: (dto.visibility as 'PUBLIC' | 'MEMBERS_ONLY' | 'PRIVATE') ?? 'PUBLIC',
        status: 'PENDING',
        createdBy: userId,
        members: {
          create: { userId, role: 'FOUNDER', joinStatus: 'APPROVED' },
        },
      },
    })
    return this.detail(clan.id, userId)
  }

  async update(id: string, userId: string, dto: UpdateClanDto): Promise<ClanView> {
    await this.assertCanManage(id, userId)
    const data: Record<string, unknown> = {}
    for (const key of [
      'name',
      'ancestor',
      'nativePlace',
      'hallName',
      'generationPoem',
      'introduction',
      'visibility',
      'status',
    ] as const) {
      if (dto[key] !== undefined) data[key] = dto[key]
    }
    await this.prisma.clan.update({ where: { id }, data })
    return this.detail(id, userId)
  }

  async branches(clanId: string, viewerId?: string): Promise<BranchView[]> {
    await this.detail(clanId, viewerId)
    const branches = await this.prisma.clanBranch.findMany({
      where: { clanId, deletedAt: null },
      orderBy: { sortOrder: 'asc' },
    })
    const build = (parentId: string | null): BranchView[] =>
      branches
        .filter((branch) => branch.parentId === parentId)
        .map((branch) => ({
          id: branch.id,
          clanId: branch.clanId,
          parentId: branch.parentId,
          name: branch.name,
          description: branch.description,
          children: build(branch.id),
        }))
    return build(null)
  }

  async createBranch(clanId: string, userId: string, dto: CreateBranchDto): Promise<BranchView> {
    await this.assertCanManage(clanId, userId)
    if (dto.parentId) {
      const parent = await this.prisma.clanBranch.findFirst({
        where: { id: dto.parentId, clanId, deletedAt: null },
      })
      if (!parent) throw new BadRequestException('上级支系不存在')
    }
    const branch = await this.prisma.clanBranch.create({
      data: {
        clanId,
        parentId: dto.parentId,
        name: dto.name,
        description: dto.description,
      },
    })
    return {
      id: branch.id,
      clanId: branch.clanId,
      parentId: branch.parentId,
      name: branch.name,
      description: branch.description,
      children: [],
    }
  }

  async applyMembership(
    clanId: string,
    userId: string,
    note?: string,
  ): Promise<{ id: string; status: string }> {
    const clan = await this.prisma.clan.findFirst({ where: { id: clanId, deletedAt: null } })
    if (!clan) throw new NotFoundException('家族不存在')
    const existing = await this.prisma.clanMember.findFirst({ where: { clanId, userId } })
    if (existing) throw new BadRequestException('已提交申请或已是家族成员')

    const member = await this.prisma.clanMember.create({
      data: { clanId, userId, joinStatus: 'PENDING', applicationNote: note },
    })
    return { id: member.id, status: String(member.joinStatus) }
  }

  async reviewMembership(
    memberId: string,
    reviewerId: string,
    approve: boolean,
  ): Promise<{ id: string; status: string }> {
    const member = await this.prisma.clanMember.findUnique({ where: { id: memberId } })
    if (!member || member.joinStatus !== 'PENDING')
      throw new BadRequestException('申请不存在或已处理')
    await this.assertCanManage(member.clanId, reviewerId)
    const status = approve ? 'APPROVED' : 'REJECTED'
    await this.prisma.clanMember.update({
      where: { id: memberId },
      data: { joinStatus: status, approvedBy: reviewerId, approvedAt: new Date() },
    })
    await this.prisma.auditLog.create({
      data: {
        actorId: reviewerId,
        module: 'clan',
        action: approve ? 'clan:member_approve' : 'clan:member_reject',
        targetType: 'CLAN_MEMBER',
        targetId: memberId,
        result: 'SUCCESS',
      },
    })
    return { id: memberId, status }
  }

  private async assertCanManage(clanId: string, userId: string): Promise<void> {
    const membership = await this.prisma.clanMember.findFirst({
      where: { clanId, userId, joinStatus: 'APPROVED', deletedAt: null },
    })
    if (!membership || (membership.role !== 'ADMIN' && membership.role !== 'FOUNDER')) {
      throw new ForbiddenException('仅家族管理员可执行此操作')
    }
  }
}
