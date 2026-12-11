#!/usr/bin/env bash
# 中华宗亲汇 — 备份恢复演练脚本
# 在【独立临时库】上恢复备份，并逐表比对源库与恢复库的行数，验证数据一致性。
# 演练结束后自动清理临时库，绝不触碰生产库。
# 用法：bash scripts/restore-drill.sh <备份文件.sql> [逗号分隔的例外表名]
# 例外表：用后台「创建备份」接口生成的备份，pg_dump 快照发生在写入该备份自身的
#        backup_records / audit_logs 之前，因此这两张表会比源库少若干行，属于预期差异。
#        传第二个参数 "audit_logs,backup_records" 可跳过其严格比对（其余表仍逐一严格比对）。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_FILE="${1:-}"
IGNORE_TABLES="${2:-}"
PG_CONTAINER="zqh-postgres-prod"
DB_USER="zqh"
DB_NAME="zhongqin_hui"
DRILL_DB="zqh_restore_drill_$(date +%s)"
# 不使用 /tmp 绝对路径：Git Bash 会把 /tmp/... 改写成 Windows 临时路径，导致容器内找不到文件。
# 使用容器工作目录（/）下的相对文件名。
CONTAINER_SQL="${DRILL_DB}.sql"

if [ -z "${BACKUP_FILE}" ] || [ ! -f "${BACKUP_FILE}" ]; then
  echo "用法：bash scripts/restore-drill.sh <备份文件.sql> [逗号分隔的例外表名]" >&2
  exit 1
fi

is_ignored() {
  [ -z "${IGNORE_TABLES}" ] && return 1
  case ",${IGNORE_TABLES}," in
    *",$1,"*) return 0 ;;
    *) return 1 ;;
  esac
}

# 校验和自检（若存在 .sha256 文件）
if [ -f "${BACKUP_FILE}.sha256" ]; then
  echo "[drill] 校验备份文件 SHA-256..."
  (cd "$(dirname "${BACKUP_FILE}")" && sha256sum -c "$(basename "${BACKUP_FILE}.sha256")")
fi

echo "[drill]  copying backup into ${PG_CONTAINER} ..."
docker cp "${BACKUP_FILE}" "${PG_CONTAINER}:${CONTAINER_SQL}"

cleanup() {
  echo "[drill] 清理临时库 ${DRILL_DB}"
  docker exec "${PG_CONTAINER}" psql -U "${DB_USER}" -d postgres \
    -c "DROP DATABASE IF EXISTS \"${DRILL_DB}\";" >/dev/null 2>&1 || true
  docker exec "${PG_CONTAINER}" sh -c "rm -f ${CONTAINER_SQL}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "[drill] 创建独立临时库 ${DRILL_DB}（生产库 ${DB_NAME} 不受影响）"
docker exec "${PG_CONTAINER}" psql -U "${DB_USER}" -d postgres \
  -c "DROP DATABASE IF EXISTS \"${DRILL_DB}\";" >/dev/null
docker exec "${PG_CONTAINER}" psql -U "${DB_USER}" -d postgres \
  -c "CREATE DATABASE \"${DRILL_DB}\";" >/dev/null

echo "[drill] 恢复备份到临时库..."
RESTORE_LOG="$(docker exec "${PG_CONTAINER}" psql -U "${DB_USER}" -d "${DRILL_DB}" -f "${CONTAINER_SQL}" 2>&1)"
# pg_dump/psql 主版本一致时不应出现 ERROR；出现则视为演练失败
if echo "${RESTORE_LOG}" | grep -qi "ERROR"; then
  echo "${RESTORE_LOG}" | grep -i "ERROR" | head -20 >&2
  echo "[drill] 恢复过程中出现 ERROR，演练失败" >&2
  exit 1
fi
echo "[drill] 恢复完成：无 ERROR"

# 逐表比对行数：从源库取所有业务表名，逐一 count(*) 对比。
TABLES="$(docker exec "${PG_CONTAINER}" psql -U "${DB_USER}" -d "${DB_NAME}" -tAc \
  "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename;")"

FAILED=0
CHECKED=0
for table in ${TABLES}; do
  if is_ignored "${table}"; then
    echo "[drill] 跳过例外表 ${table}（快照后写入的审计/元数据）"
    continue
  fi
  src="$(docker exec "${PG_CONTAINER}" psql -U "${DB_USER}" -d "${DB_NAME}" -tAc "SELECT count(*) FROM \"${table}\";" | tr -d ' ')"
  dst="$(docker exec "${PG_CONTAINER}" psql -U "${DB_USER}" -d "${DRILL_DB}" -tAc "SELECT count(*) FROM \"${table}\";" | tr -d ' ')"
  CHECKED=$((CHECKED + 1))
  if [ "${src}" != "${dst}" ]; then
    echo "[drill] 不一致：${table} 源库=${src} 恢复库=${dst}" >&2
    FAILED=$((FAILED + 1))
  fi
done

echo "[drill] 比对 ${CHECKED} 张表，不一致 ${FAILED} 张"

# 关键业务字段抽样比对：管理员账号、角色、权限、姓氏首末记录。
echo "[drill] 关键数据抽样："
for sql in \
  "SELECT username,status FROM users ORDER BY username" \
  "SELECT code,level FROM roles ORDER BY code" \
  "SELECT count(*) FROM permissions" \
  "SELECT name FROM surnames ORDER BY name LIMIT 3"; do
  src="$(docker exec "${PG_CONTAINER}" psql -U "${DB_USER}" -d "${DB_NAME}" -tAc "${sql}")"
  dst="$(docker exec "${PG_CONTAINER}" psql -U "${DB_USER}" -d "${DRILL_DB}" -tAc "${sql}")"
  if [ "${src}" = "${dst}" ]; then
    echo "  ✓ ${sql}"
  else
    echo "  ✗ ${sql}（源=[${src}] 恢复=[${dst}]）" >&2
    FAILED=$((FAILED + 1))
  fi
done

if [ "${FAILED}" -ne 0 ]; then
  echo "[drill] 演练失败：${FAILED} 项不一致" >&2
  exit 1
fi

echo "[drill] 演练成功：独立库恢复数据与源库完全一致（${CHECKED} 张表）"
