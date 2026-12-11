export default () => ({
  app: {
    port: Number.parseInt(process.env.APP_PORT ?? '3000', 10),
    corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:5175,http://localhost:5176').split(
      ',',
    ),
    env: process.env.NODE_ENV ?? 'development',
  },
  database: {
    url: process.env.DATABASE_URL,
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
  },
  storage: {
    driver: process.env.STORAGE_DRIVER ?? 'LOCAL',
    localDir: process.env.STORAGE_LOCAL_DIR ?? './uploads',
  },
  backup: {
    mode: process.env.BACKUP_MODE ?? 'docker',
  },
})
