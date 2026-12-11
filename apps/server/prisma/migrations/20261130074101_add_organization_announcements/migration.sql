-- CreateTable
CREATE TABLE "organization_announcements" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "title" VARCHAR(256) NOT NULL,
    "content" TEXT NOT NULL,
    "published_at" TIMESTAMP(3),
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "organization_announcements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "organization_announcements_organization_id_published_at_idx" ON "organization_announcements"("organization_id", "published_at");

-- AddForeignKey
ALTER TABLE "organization_announcements" ADD CONSTRAINT "organization_announcements_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
