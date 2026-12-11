import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { ConfigService } from '@nestjs/config'

/** 敏感字段对称加密工具。密钥来自环境变量，不硬编码。 */
export class FieldCipher {
  private readonly key: Buffer

  constructor(config: ConfigService) {
    const secret = config.get<string>('jwt.accessSecret') ?? ''
    this.key = createHash('sha256').update(secret).digest()
  }

  encrypt(plain: string): string {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', this.key, iv)
    const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
    const tag = cipher.getAuthTag()
    return `enc:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`
  }

  decrypt(value: string): string {
    if (!value.startsWith('enc:')) return value
    const parts = value.split(':')
    if (parts.length !== 4) return ''
    const [, ivPart, tagPart, dataPart] = parts
    try {
      const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(ivPart, 'base64'))
      decipher.setAuthTag(Buffer.from(tagPart, 'base64'))
      return Buffer.concat([
        decipher.update(Buffer.from(dataPart, 'base64')),
        decipher.final(),
      ]).toString('utf8')
    } catch {
      return ''
    }
  }
}
