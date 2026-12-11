#!/bin/sh
# 生产启动入口：先应用迁移并幂等初始化种子数据，再启动 API。
# 迁移与 seed 失败时立即退出，避免带病启动（Compose depends_on: service_healthy 会阻断网关）。
set -e

echo "[zqh] 等待数据库迁移..."
npx --no-install prisma migrate deploy --schema ./prisma/schema.prisma

echo "[zqh] 初始化种子数据（已存在则跳过，不覆盖管理员密码）..."
npx --no-install prisma db seed --schema ./prisma/schema.prisma

echo "[zqh] 启动 API：http://0.0.0.0:${APP_PORT:-3000}/api/v1"
exec node dist/main.js
