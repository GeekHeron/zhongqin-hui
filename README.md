# 中华宗亲汇（ZHONGQIN-HUI）

> 天下宗亲一家亲 —— 连接天下宗亲，传承中华家风，共享宗亲资源。

全国性、多姓氏、跨地区的宗亲综合服务平台。Web V1.0 采用 API 优先的模块化单体架构，为后续微信小程序、公众号与独立 APP 预留统一业务接口。

## 当前状态

**第一阶段至第六阶段全部完成并通过验收检查（A–G 规划 → 初始化 → UI → 基础业务 → 核心业务 → 后台 → 测试与部署）。**

- ✅ A 环境检查 · B 实施计划 · C 目录骨架 · D 数据库 ER 设计 · E UI 规范 · F 第一期功能清单 · G 阶段验收标准
- ✅ 阶段一：Monorepo 工程、47 张表 Prisma schema 与迁移、种子数据、NestJS API 与 Swagger（阶段五新增备份记录表）
- ✅ 阶段二：统一设计令牌与 Element Plus 主题、公共组件库、首页 16 个区块、前台/后台布局、响应式与 SEO 基础
- ✅ 阶段三：基础业务 —— 登录/令牌、用户资料、宗亲认证、RBAC 权限守卫与数据范围过滤
- ✅ 阶段四：核心业务 —— 社区/姓氏/族谱/组织/企业/公益/活动/文化全部完成
- ✅ 阶段五：后台管理全部完成 —— 驾驶舱、用户/认证/角色/权限、姓氏/家族/族谱人物/支系、组织与企业管理和入驻审核、招聘、商务合作、公益项目、活动与报名、社区动态/评论/举报、文章与新闻、Banner/导航/友链、消息通知、操作日志、系统配置与数据备份共 26 个模块
- ✅ 阶段六：测试与部署 —— Vitest 64/64、Playwright 114/114、Docker 生产部署与 HTTPS、备份恢复演练（独立库 49 表一致）全部完成

## 技术栈

| 端                 | 技术                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| 前台 `apps/web`    | Vue 3 · TypeScript · Vite · Vue Router · Pinia · Tailwind CSS · Element Plus · Axios · ECharts · Vue Flow |
| 后台 `apps/admin`  | Vue 3 · TypeScript · Vite · Element Plus（独立后台布局）                                                  |
| 服务 `apps/server` | NestJS · TypeScript · RESTful API · Prisma · PostgreSQL 16 · Redis 7 · JWT · RBAC · Swagger               |
| 部署               | Docker · Docker Compose · 多阶段构建 · Nginx · HTTPS · Linux                                              |

## 环境要求

Node ≥ 20（实测 22.22.2）、npm ≥ 10（实测 10.9.7）、Docker ≥ 24、Docker Compose ≥ 2.20。包管理使用 npm workspaces，无需 pnpm/yarn。

## 文档索引

| 文档                        | 内容                               |
| --------------------------- | ---------------------------------- |
| `docs/00-环境检查报告.md`   | 本机环境实测结果与开发策略         |
| `docs/01-项目实施计划.md`   | 技术选型、六阶段路线、风险与交付物 |
| `docs/02-项目目录结构.md`   | 目录树、包边界与命名规范           |
| `docs/03-数据库ER设计.md`   | Mermaid ER 图与全量表结构明细      |
| `docs/04-UI设计规范.md`     | 色彩、字体、间距、组件与页面模板   |
| `docs/05-第一期功能清单.md` | P0/P1/P2 功能分级与依赖            |
| `docs/06-阶段验收标准.md`   | 各阶段可验证的验收清单             |
| `docs/07-问题与假设.md`     | 待确认问题与采用的合理假设         |
| `docs/08-开发进度追踪.md`   | 阶段状态与每阶段五段式汇报         |
| `docs/09-交付物清单.md`     | 最终交付物逐项状态                 |

## 快速开始

```bash
npm install --legacy-peer-deps    # 依赖解析兼容模式（NestJS 12 的 peer 约束）
cp .env.example .env              # 填写密钥（不要提交）；apps/server/.env 同步填写
docker compose up -d postgres redis
npm run prisma:migrate
npm run prisma:seed               # 管理员密码来自 SEED_ADMIN_PASSWORD，不硬编码
npm run dev                       # 并行启动 server / web / admin
```

访问：前台 `http://localhost:5175`、后台 `http://localhost:5176`、API `http://localhost:3000/api/v1`、Swagger `http://localhost:3000/api/docs`。

> 端口说明：本机 5432、6379、5173 已被其他项目占用，本项目开发端口调整为 PostgreSQL 5433、Redis 6381、前台 5175、后台 5176。生产环境可改回标准端口。
>
> 数据备份：`BACKUP_DIR`（默认 `./backups`）与 `BACKUP_CONTAINER`（默认 `zqh-postgres`）控制备份落盘目录与 pg_dump 所在容器；首次使用请确认 Docker 容器运行中。

## 开发纪律

真实 API、真实数据库、后端强制鉴权、TypeScript 零错误；不用 Mock 冒充业务，不放无功能按钮，不留死链，不虚构史料与统计数据，不硬编码密钥，不绕过后端权限校验。详见 `docs/01-项目实施计划.md` 第九节。

## 生产部署

```bash
cp .env.production.example .env.production   # 填写真实密钥（禁止用开发默认值）
cp /path/to/fullchain.pem certs/fullchain.pem
cp /path/to/privkey.pem certs/privkey.pem
docker compose -f docker-compose.prod.yml up -d --build
```

前台 `https://域名/`、后台 `https://域名:8443/`、API 经网关 `/api` 反代；生产卷与开发卷隔离。本地自签证书被浏览器拦截时，改用 HTTP 预览：`http://localhost:9090/`（前台）、`http://localhost:9091/`（后台）。详见 `docs/operations/部署手册.md`。

## 下一步

✅ 阶段六已完成：功能/接口/权限/数据库约束/安全测试（Vitest 64/64）、移动端 375/320px 测试（Playwright 114/114）、Docker 生产部署与 HTTPS 实测、备份恢复演练（独立库 49 表数据一致）。运维文档：`docs/operations/部署手册.md`、`docs/operations/管理员手册.md`、`docs/operations/备份与恢复手册.md`。测试命令：先启动 API 服务，再执行 `npm test` 与 `npm run test:mobile`；备份演练见 `scripts/backup-db.sh` 与 `scripts/restore-drill.sh`。
