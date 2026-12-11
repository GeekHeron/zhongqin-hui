#!/usr/bin/env bash
# 中华宗亲汇 — 生产数据库备份脚本
# 通过生产 server 容器内版本匹配的 pg_dump 生成 SQL，落盘到宿主机并计算 SHA-256。
# 用法：bash scripts/backup-db.sh [输出目录，默认 ./backups]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${1:-${ROOT}/backups}"
COMPOSE="docker-compose.prod.yml"
SERVER="zqh-server-prod"
ENV_FILE="${ROOT}/.env.production"

if [ ! -f "${ENV_FILE}" ]; then
  echo "缺少 .env.production，请先从 .env.production.example 复制并填写" >&2
  exit 1
fi

mkdir -p "${OUT_DIR}"

# 读取容器内 DATABASE_URL（已由 env_file 注入且主机名为 postgres），从中解析连接参数。
DB_URL="$(docker exec "${SERVER}" sh -c 'printf %s "$DATABASE_URL"')"
DB_URL_NO_SCHEMA="${DB_URL%%\?*}"
# 形如 postgresql://user:password@postgres:5432/dbname
PROTO_REST="${DB_URL_NO_SCHEMA#*://}"
CRED_HOST="${PROTO_REST%/*}"
DB_NAME="${PROTO_REST##*/}"
USERINFO="${CRED_HOST%@*}"
HOSTPORT="${CRED_HOST##*@}"
DB_USER="${USERINFO%%:*}"
DB_PASS="${USERINFO#*:}"
DB_HOST="${HOSTPORT%%:*}"
DB_PORT="${HOSTPORT##*:}"
[ "${DB_PORT}" = "${HOSTPORT}" ] && DB_PORT=5432

STAMP="$(date +%Y%m%d%H%M%S)"
OUT_FILE="${OUT_DIR}/zqh-backup-${STAMP}.sql"

echo "[backup] 容器=${SERVER} 数据库=${DB_HOST}:${DB_PORT}/${DB_NAME} 用户=${DB_USER}"
echo "[backup] 生成中：${OUT_FILE}"

docker exec -e PGPASSWORD="${DB_PASS}" "${SERVER}" \
  pg_dump -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" \
    --no-owner --clean --if-exists --format=plain > "${OUT_FILE}"

SIZE="$(wc -c < "${OUT_FILE}" | tr -d ' ')"
SHA="$(sha256sum "${OUT_FILE}" | awk '{print $1}')"
printf '%s  %s\n' "${SHA}" "$(basename "${OUT_FILE}")" > "${OUT_FILE}.sha256"

if [ "${SIZE}" -lt 1000 ]; then
  echo "[backup] 异常：备份文件过小（${SIZE} 字节）" >&2
  exit 1
fi

echo "[backup] 完成：${SIZE} 字节"
echo "[backup] SHA-256：${SHA}"
echo "[backup] 校验文件：${OUT_FILE}.sha256"
