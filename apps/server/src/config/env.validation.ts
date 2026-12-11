import * as Joi from 'joi'
import type { StandardSchemaV1 } from '@standard-schema/spec'

/** 启动时校验环境变量，缺失或非法立即失败，避免带病运行。 */
const joiSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  APP_PORT: Joi.number().default(3000),
  WEB_PORT: Joi.number().default(5175),
  ADMIN_PORT: Joi.number().default(5176),
  CORS_ORIGIN: Joi.string().default('http://localhost:5175,http://localhost:5176'),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgresql', 'postgres'] })
    .required(),
  REDIS_URL: Joi.string().default('redis://localhost:6381'),
  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  JWT_REFRESH_SECRET: Joi.string().min(16).required(),
  JWT_ACCESS_TTL: Joi.string().default('15m'),
  JWT_REFRESH_TTL: Joi.string().default('7d'),
  SEED_ADMIN_USERNAME: Joi.string().default('admin'),
  SEED_ADMIN_EMAIL: Joi.string()
    .email({ tlds: { allow: false } })
    .default('admin@example.com'),
  SEED_ADMIN_PASSWORD: Joi.string().min(12).default('replace_with_a_strong_unique_password'),
  STORAGE_DRIVER: Joi.string().valid('LOCAL', 'COS').default('LOCAL'),
  STORAGE_LOCAL_DIR: Joi.string().default('./uploads'),
  BACKUP_DIR: Joi.string().default('./backups'),
  BACKUP_CONTAINER: Joi.string().default('zqh-postgres'),
  BACKUP_MODE: Joi.string().valid('docker', 'pg_dump').default('docker'),
  SMS_DRIVER: Joi.string().default('console'),
  MAIL_DRIVER: Joi.string().default('console'),
}).unknown(true)

/** NestJS 12 要求 Standard Schema；此处将 Joi 适配为标准接口，保留 Joi 的校验能力。 */
export const envValidationSchema: StandardSchemaV1<
  Record<string, unknown>,
  Record<string, unknown>
> = {
  '~standard': {
    version: 1,
    vendor: 'joi',
    validate: (value: unknown): StandardSchemaV1.Result<Record<string, unknown>> => {
      const { error, value: validated } = joiSchema.validate(value ?? {}, {
        abortEarly: false,
        allowUnknown: true,
        convert: true,
      })
      if (error) {
        return {
          issues: error.details.map((detail) => ({
            message: detail.message,
            path: detail.path,
          })),
        }
      }
      return { value: validated as Record<string, unknown> }
    },
  },
}
