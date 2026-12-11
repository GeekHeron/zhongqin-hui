# 中华宗亲汇 — 生产多阶段构建
# 单一 Dockerfile 提供 server / gateway 两个目标；构建上下文为仓库根目录。

# ---------- 依赖安装（所有 workspace 一次装齐）----------
FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache openssl
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/shared-utils/package.json packages/shared-utils/package.json
COPY packages/api-client/package.json packages/api-client/package.json
RUN npm ci --legacy-peer-deps

# ---------- 全量构建 ----------
FROM deps AS builder
ARG VITE_WEB_URL=https://localhost/
ENV VITE_WEB_URL=${VITE_WEB_URL}
COPY . .
RUN npm run prisma:generate -w @zqh/server \
 && npm run build -w @zqh/shared-types \
 && npm run build -w @zqh/shared-utils \
 && npm run build -w @zqh/api-client \
 && npm run build -w @zqh/server \
 && npm run build -w @zqh/web \
 && npm run build -w @zqh/admin

# ---------- API 运行时 ----------
FROM node:22-alpine AS server
ENV NODE_ENV=production
WORKDIR /app
# pg_dump 客户端必须与服务端主版本一致（PostgreSQL 16），否则生成的备份含 18 专有指令，
# 在 16 上恢复会报 unrecognized configuration parameter "transaction_timeout"。
RUN apk add --no-cache openssl postgresql16-client \
 && addgroup -S zqh && adduser -S -G zqh zqh \
 && mkdir -p /app/apps/server/data/uploads /app/apps/server/data/backups \
 && chown -R zqh:zqh /app/apps/server/data
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/server/dist ./apps/server/dist
COPY --from=builder /app/apps/server/package.json ./apps/server/package.json
COPY --from=builder /app/apps/server/prisma ./apps/server/prisma
COPY docker/server/entrypoint.sh /usr/local/bin/zqh-entrypoint.sh
RUN chmod +x /usr/local/bin/zqh-entrypoint.sh
USER zqh
WORKDIR /app/apps/server
EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/zqh-entrypoint.sh"]

# ---------- Nginx 网关（静态资源 + HTTPS + 反向代理）----------
FROM nginx:alpine AS gateway
COPY --from=builder /app/apps/web/dist /usr/share/nginx/web
COPY --from=builder /app/apps/admin/dist /usr/share/nginx/admin
COPY docker/nginx/nginx.conf /etc/nginx/nginx.conf
EXPOSE 80 443 8443 9090 9091
