-- PostgreSQL 复合唯一约束中 NULL 互不相等，原 @@unique([user_id, role_id, scope_type, scope_id])
-- 无法阻止 scope_id IS NULL 的重复授权。补充部分唯一索引覆盖该场景。
CREATE UNIQUE INDEX "user_roles_user_role_scope_null_key"
    ON "user_roles" ("user_id", "role_id", "scope_type")
    WHERE "scope_id" IS NULL;
