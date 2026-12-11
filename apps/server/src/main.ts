import 'reflect-metadata'
import { ValidationPipe, VersioningType } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import { join } from 'node:path'
import { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter'
import { ResponseInterceptor } from './common/interceptors/response.interceptor'

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  const config = app.get(ConfigService)

  app.use(helmet())
  app.use(cookieParser())
  app.enableCors({
    origin: config.get<string[]>('app.corsOrigins') ?? [],
    credentials: true,
  })
  app.setGlobalPrefix('api')
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' })
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  )
  app.useGlobalFilters(new AllExceptionsFilter())
  app.useGlobalInterceptors(new ResponseInterceptor())
  app.useStaticAssets(join(process.cwd(), config.get<string>('storage.localDir') ?? './uploads'), {
    prefix: '/uploads/',
  })

  const swaggerConfig = new DocumentBuilder()
    .setTitle('中华宗亲汇 API')
    .setDescription('统一前缀 /api/v1；用户端与后台管理端权限分离；前后端共用 shared-types 契约')
    .setVersion('1.0')
    .addBearerAuth()
    .build()
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig))

  const port = config.get<number>('app.port') ?? 3000
  await app.listen(port)
  console.log(`中华宗亲汇 API 已启动：http://localhost:${port}/api/v1（文档 /api/docs）`)
}

void bootstrap()
