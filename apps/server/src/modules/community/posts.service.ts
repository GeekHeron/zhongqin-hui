import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { PostVisibility, PostStatus } from '@prisma/client'
import type { PagedResult } from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { CreatePostDto, QueryPostDto, UpdatePostDto } from './dto/post.dto'

export interface PostView {
  id: string
  authorId: string
  authorName: string
  title: string | null
  content: string
  status: string
  visibility: string
  regionProvince: string | null
  regionCity: string | null
  topicId: string | null
  likeCount: number
  commentCount: number
  favoriteCount: number
  shareCount: number
  images: string[]
  createdAt: string
  publishedAt: string | null
}

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreatePostDto): Promise<PostView> {
    const status = (dto.status ?? 'DRAFT') as PostStatus
    const visibility = (dto.visibility ?? 'PUBLIC') as PostVisibility
    const post = await this.prisma.post.create({
      data: {
        authorId: userId,
        title: dto.title,
        content: dto.content,
        status,
        visibility,
        topicId: dto.topicId,
        regionProvince: dto.regionProvince,
        regionCity: dto.regionCity,
        publishedAt: status === 'PUBLISHED' ? new Date() : null,
        images: dto.imageIds?.length
          ? { create: dto.imageIds.map((fileId, index) => ({ fileId, sortOrder: index })) }
          : undefined,
      },
    })
    return this.toView(post.id)
  }

  async list(
    query: QueryPostDto,
    viewerId?: string,
    scopeWhere: Record<string, unknown> = {},
    includeAllStatus = false,
  ): Promise<PagedResult<PostView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const where: Record<string, unknown> = {
      deletedAt: null,
      ...scopeWhere,
      ...(query.filter === 'following' && viewerId
        ? { authorId: { in: await this.followingIds(viewerId) } }
        : {}),
      ...(query.topicId ? { topicId: query.topicId } : {}),
      ...(query.province ? { regionProvince: query.province } : {}),
      ...(query.city ? { regionCity: query.city } : {}),
      ...(query.authorId ? { authorId: query.authorId } : {}),
      ...(query.keyword
        ? { OR: [{ title: { contains: query.keyword } }, { content: { contains: query.keyword } }] }
        : {}),
      // 管理端可见全部状态；公开列表仅显示已发布
      ...(includeAllStatus || query.authorId === viewerId ? {} : { status: 'PUBLISHED' }),
    }

    const [posts, total] = await Promise.all([
      this.prisma.post.findMany({
        where,
        include: {
          author: { select: { username: true } },
          images: {
            orderBy: { sortOrder: 'asc' },
            include: { file: { select: { url: true } } },
          },
        },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.post.count({ where }),
    ])

    return {
      items: posts.map((post) => ({
        id: post.id,
        authorId: post.authorId,
        authorName: post.author.username,
        title: post.title,
        content: post.content,
        status: String(post.status),
        visibility: String(post.visibility),
        regionProvince: post.regionProvince,
        regionCity: post.regionCity,
        topicId: post.topicId,
        likeCount: post.likeCount,
        commentCount: post.commentCount,
        favoriteCount: post.favoriteCount,
        shareCount: post.shareCount,
        images: post.images.map((image) => image.file.url),
        createdAt: post.createdAt.toISOString(),
        publishedAt: post.publishedAt?.toISOString() ?? null,
      })),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async findOne(id: string): Promise<PostView> {
    const post = await this.prisma.post.findFirst({ where: { id, deletedAt: null } })
    if (!post) throw new NotFoundException('动态不存在')
    return this.toView(id)
  }

  async update(id: string, userId: string, dto: UpdatePostDto, isAdmin = false): Promise<PostView> {
    const post = await this.prisma.post.findFirst({ where: { id, deletedAt: null } })
    if (!post) throw new NotFoundException('动态不存在')
    if (!isAdmin && post.authorId !== userId) throw new ForbiddenException('只能编辑自己的动态')

    await this.prisma.post.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.content !== undefined ? { content: dto.content } : {}),
        ...(dto.visibility !== undefined ? { visibility: dto.visibility as PostVisibility } : {}),
        ...(dto.status !== undefined
          ? {
              status: dto.status,
              ...(dto.status === 'PUBLISHED' && !post.publishedAt
                ? { publishedAt: new Date() }
                : {}),
            }
          : {}),
      },
    })
    return this.toView(id)
  }

  /** 软删除（可恢复），作者本人或管理员可操作。 */
  async softDelete(id: string, userId: string, isAdmin = false): Promise<void> {
    const post = await this.prisma.post.findFirst({ where: { id, deletedAt: null } })
    if (!post) throw new NotFoundException('动态不存在')
    if (!isAdmin && post.authorId !== userId) throw new ForbiddenException('只能删除自己的动态')
    await this.prisma.post.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'DELETED' },
    })
  }

  /** 审核：仅管理员可用；审核记录写入 review_records 与 audit_logs。 */
  async review(id: string, reviewerId: string, approve: boolean, note?: string): Promise<PostView> {
    const post = await this.prisma.post.findFirst({ where: { id, deletedAt: null } })
    if (!post) throw new NotFoundException('动态不存在')
    if (post.status !== 'PENDING') throw new BadRequestException('该动态不在待审核状态')

    await this.prisma.$transaction(async (tx) => {
      await tx.post.update({
        where: { id },
        data: {
          status: approve ? 'PUBLISHED' : 'REJECTED',
          reviewedBy: reviewerId,
          reviewedAt: new Date(),
          reviewNote: note ?? null,
          ...(approve && !post.publishedAt ? { publishedAt: new Date() } : {}),
        },
      })
      await tx.reviewRecord.create({
        data: {
          targetType: 'POST',
          targetId: id,
          action: approve ? 'APPROVE' : 'REJECT',
          fromStatus: String(post.status),
          toStatus: approve ? 'PUBLISHED' : 'REJECTED',
          reviewerId,
          note: note ?? null,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: reviewerId,
          module: 'post',
          action: approve ? 'post:approve' : 'post:reject',
          targetType: 'POST',
          targetId: id,
          result: 'SUCCESS',
          reason: note ?? null,
        },
      })
    })
    return this.toView(id)
  }

  private async followingIds(userId: string): Promise<string[]> {
    // 阶段四先以本人动态代替关注列表，后续可扩展关注表
    return [userId]
  }

  private async toView(id: string): Promise<PostView> {
    const post = await this.prisma.post.findUniqueOrThrow({
      where: { id },
      include: {
        author: { select: { username: true } },
        images: {
          orderBy: { sortOrder: 'asc' },
          include: { file: { select: { url: true } } },
        },
      },
    })
    return {
      id: post.id,
      authorId: post.authorId,
      authorName: post.author.username,
      title: post.title,
      content: post.content,
      status: String(post.status),
      visibility: String(post.visibility),
      regionProvince: post.regionProvince,
      regionCity: post.regionCity,
      topicId: post.topicId,
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      favoriteCount: post.favoriteCount,
      shareCount: post.shareCount,
      images: post.images.map((image) => image.file.url),
      createdAt: post.createdAt.toISOString(),
      publishedAt: post.publishedAt?.toISOString() ?? null,
    }
  }
}
