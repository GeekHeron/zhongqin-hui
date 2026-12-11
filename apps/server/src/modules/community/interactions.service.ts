import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type { CommentDto, FavoriteDto, LikeDto, ReportDto } from './dto/interaction.dto'

export interface CommentView {
  id: string
  postId: string
  userId: string
  userName: string
  parentId: string | null
  content: string
  likeCount: number
  createdAt: string
}

@Injectable()
export class InteractionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** 点赞/取消点赞（切换），并同步更新计数。 */
  async toggleLike(userId: string, dto: LikeDto): Promise<{ liked: boolean; count: number }> {
    const existing = await this.prisma.like.findFirst({
      where: { userId, targetType: dto.targetType, targetId: dto.targetId },
    })
    if (existing) {
      await this.prisma.$transaction([
        this.prisma.like.delete({ where: { id: existing.id } }),
        this.prisma.post.update({
          where: { id: dto.targetId },
          data: { likeCount: { decrement: 1 } },
        }),
      ])
      const post = await this.prisma.post.findUniqueOrThrow({ where: { id: dto.targetId } })
      return { liked: false, count: Math.max(0, post.likeCount) }
    }

    await this.prisma.$transaction([
      this.prisma.like.create({
        data: { userId, targetType: dto.targetType, targetId: dto.targetId },
      }),
      this.prisma.post.update({
        where: { id: dto.targetId },
        data: { likeCount: { increment: 1 } },
      }),
    ])
    const post = await this.prisma.post.findUniqueOrThrow({ where: { id: dto.targetId } })
    return { liked: true, count: post.likeCount }
  }

  /** 收藏/取消收藏（切换）。 */
  async toggleFavorite(userId: string, dto: FavoriteDto): Promise<{ favorited: boolean }> {
    const existing = await this.prisma.favorite.findFirst({
      where: { userId, targetType: dto.targetType, targetId: dto.targetId },
    })
    if (existing) {
      await this.prisma.$transaction([
        this.prisma.favorite.delete({ where: { id: existing.id } }),
        this.prisma.post.update({
          where: { id: dto.targetId },
          data: { favoriteCount: { decrement: 1 } },
        }),
      ])
      return { favorited: false }
    }
    await this.prisma.$transaction([
      this.prisma.favorite.create({
        data: { userId, targetType: dto.targetType, targetId: dto.targetId },
      }),
      this.prisma.post.update({
        where: { id: dto.targetId },
        data: { favoriteCount: { increment: 1 } },
      }),
    ])
    return { favorited: true }
  }

  async addComment(postId: string, userId: string, dto: CommentDto): Promise<CommentView> {
    const post = await this.prisma.post.findFirst({ where: { id: postId, deletedAt: null } })
    if (!post) throw new NotFoundException('动态不存在')
    if (dto.parentId) {
      const parent = await this.prisma.comment.findFirst({
        where: { id: dto.parentId, postId, deletedAt: null },
      })
      if (!parent) throw new BadRequestException('回复的评论不存在')
    }

    const comment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.comment.create({
        data: { postId, userId, content: dto.content, parentId: dto.parentId, status: 'PUBLISHED' },
      })
      await tx.post.update({
        where: { id: postId },
        data: { commentCount: { increment: 1 } },
      })
      return created
    })
    return this.commentView(comment.id)
  }

  async listComments(postId: string): Promise<CommentView[]> {
    const comments = await this.prisma.comment.findMany({
      where: { postId, deletedAt: null, status: 'PUBLISHED' },
      include: { user: { select: { username: true } } },
      orderBy: { createdAt: 'asc' },
    })
    return comments.map((comment) => ({
      id: comment.id,
      postId: comment.postId,
      userId: comment.userId,
      userName: comment.user.username,
      parentId: comment.parentId,
      content: comment.content,
      likeCount: comment.likeCount,
      createdAt: comment.createdAt.toISOString(),
    }))
  }

  async deleteComment(commentId: string, userId: string, isAdmin = false): Promise<void> {
    const comment = await this.prisma.comment.findFirst({
      where: { id: commentId, deletedAt: null },
    })
    if (!comment) throw new NotFoundException('评论不存在')
    if (!isAdmin && comment.userId !== userId) throw new ForbiddenException('只能删除自己的评论')
    await this.prisma.$transaction([
      this.prisma.comment.update({
        where: { id: commentId },
        data: { deletedAt: new Date(), status: 'DELETED' },
      }),
      this.prisma.post.update({
        where: { id: comment.postId },
        data: { commentCount: { decrement: 1 } },
      }),
    ])
  }

  async report(userId: string, dto: ReportDto): Promise<{ id: string; status: string }> {
    const report = await this.prisma.report.create({
      data: {
        reporterId: userId,
        targetType: dto.targetType,
        targetId: dto.targetId,
        reason: dto.reason,
        description: dto.description,
        status: 'PENDING',
      },
    })
    return { id: report.id, status: String(report.status) }
  }

  private async commentView(id: string): Promise<CommentView> {
    const comment = await this.prisma.comment.findUniqueOrThrow({
      where: { id },
      include: { user: { select: { username: true } } },
    })
    return {
      id: comment.id,
      postId: comment.postId,
      userId: comment.userId,
      userName: comment.user.username,
      parentId: comment.parentId,
      content: comment.content,
      likeCount: comment.likeCount,
      createdAt: comment.createdAt.toISOString(),
    }
  }
}
