import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { BadRequestException, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PrismaService } from '../../prisma/prisma.service'

export interface UploadResult {
  id: string
  url: string
  originalName: string
  mimeType: string
  size: number
}

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
])
const MAX_SIZE = 5 * 1024 * 1024

/** 本地磁盘存储适配器（开发环境）；生产可切换 COS 适配器。 */
@Injectable()
export class FilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async upload(file: Express.Multer.File, userId?: string): Promise<UploadResult> {
    if (!file) throw new BadRequestException('未找到上传文件')
    if (!ALLOWED_MIME.has(file.mimetype)) {
      throw new BadRequestException('不支持的文件类型，仅允许 JPG/PNG/WebP/GIF/PDF')
    }
    if (file.size > MAX_SIZE) throw new BadRequestException('文件大小不能超过 5MB')

    const checksum = createHash('sha256').update(file.buffer).digest('hex')
    const existing = await this.prisma.fileAsset.findFirst({ where: { checksum } })
    if (existing) {
      return {
        id: existing.id,
        url: existing.url,
        originalName: existing.originalName,
        mimeType: existing.mimeType,
        size: existing.sizeBytes,
      }
    }

    const ext =
      file.originalname
        .split('.')
        .pop()
        ?.replace(/[^a-zA-Z0-9]/g, '') || 'bin'
    const storedKey = `${Date.now()}-${checksum.slice(0, 12)}.${ext}`
    const uploadDir = resolve(
      process.cwd(),
      this.config.get<string>('storage.localDir') ?? './uploads',
    )
    await mkdir(uploadDir, { recursive: true })
    await writeFile(resolve(uploadDir, storedKey), file.buffer)

    const asset = await this.prisma.fileAsset.create({
      data: {
        originalName: file.originalname,
        storedKey,
        url: `/uploads/${storedKey}`,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        driver: 'LOCAL',
        checksum,
        uploadedBy: userId,
      },
    })
    return {
      id: asset.id,
      url: asset.url,
      originalName: asset.originalName,
      mimeType: asset.mimeType,
      size: asset.sizeBytes,
    }
  }
}
