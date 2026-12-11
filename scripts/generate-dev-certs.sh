#!/usr/bin/env bash
# 生成开发/本地验证用的自签名证书（仅用于本地验证，生产必须使用项目方提供的正式证书）。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CERT_DIR="${ROOT}/certs"
mkdir -p "${CERT_DIR}"

if [ -f "${CERT_DIR}/fullchain.pem" ] && [ -f "${CERT_DIR}/privkey.pem" ]; then
  echo "证书已存在，跳过生成：${CERT_DIR}"
  exit 0
fi

openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout "${CERT_DIR}/privkey.pem" \
  -out "${CERT_DIR}/fullchain.pem" \
  -subj "/C=CN/ST=Guangdong/L=Shenzhen/O=ZhongqinHui/OU=Dev/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"

chmod 600 "${CERT_DIR}/privkey.pem"
echo "自签名证书已生成：${CERT_DIR}（浏览器会提示不受信任，本地验证请选择继续）"
