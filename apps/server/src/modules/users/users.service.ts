import { Injectable, NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { FieldCipher } from '../../common/crypto.util'
import { PrismaService } from '../../prisma/prisma.service'
import { maskName } from '@zqh/shared-utils'
import type { UpdateProfileDto } from './dto/update-profile.dto'

export interface ProfileView {
  userId: string
  username: string
  email: string | null
  realName: string | null
  avatarUrl: string | null
  gender: string
  birthday: string | null
  surnameId: string | null
  surnameName: string | null
  nativePlace: string | null
  bio: string | null
  verificationStatus: string | null
  roles: string[]
}

@Injectable()
export class UsersService {
  private readonly cipher: FieldCipher

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.cipher = new FieldCipher(config)
  }

  async getProfile(userId: string): Promise<ProfileView> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: { include: { surname: { select: { name: true } } } },
        roles: { include: { role: { select: { code: true } } } },
        verifications: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { reviewStatus: true },
        },
      },
    })
    if (!user || user.deletedAt) throw new NotFoundException('用户不存在')

    return {
      userId: user.id,
      username: user.username,
      email: user.email,
      realName: user.profile?.realName
        ? maskName(this.cipher.decrypt(user.profile.realName))
        : null,
      avatarUrl: user.profile?.avatarUrl ?? null,
      gender: user.profile?.gender ?? 'UNKNOWN',
      birthday: user.profile?.birthday ? user.profile.birthday.toISOString().slice(0, 10) : null,
      surnameId: user.profile?.surnameId ?? null,
      surnameName: user.profile?.surname?.name ?? null,
      nativePlace: user.profile?.nativePlace ?? null,
      bio: user.profile?.bio ?? null,
      verificationStatus: user.verifications[0]?.reviewStatus ?? null,
      roles: user.roles.map((item) => item.role.code),
    }
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<ProfileView> {
    if (dto.surnameId) {
      const surname = await this.prisma.surname.findUnique({ where: { id: dto.surnameId } })
      if (!surname) throw new NotFoundException('姓氏不存在')
    }

    await this.prisma.userProfile.upsert({
      where: { userId },
      create: {
        userId,
        realName: dto.realName ? this.cipher.encrypt(dto.realName) : null,
        gender: dto.gender ?? 'UNKNOWN',
        birthday: dto.birthday ? new Date(dto.birthday) : null,
        surnameId: dto.surnameId,
        nativePlace: dto.nativePlace,
        bio: dto.bio,
      },
      update: {
        ...(dto.realName !== undefined
          ? { realName: dto.realName ? this.cipher.encrypt(dto.realName) : null }
          : {}),
        ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
        ...(dto.birthday !== undefined
          ? { birthday: dto.birthday ? new Date(dto.birthday) : null }
          : {}),
        ...(dto.surnameId !== undefined ? { surnameId: dto.surnameId } : {}),
        ...(dto.nativePlace !== undefined ? { nativePlace: dto.nativePlace } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio } : {}),
      },
    })

    return this.getProfile(userId)
  }
}
