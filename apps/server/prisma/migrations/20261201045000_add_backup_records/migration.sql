-- CreateTable
CREATE TABLE "backup_records" (
    "id" UUID NOT NULL,
    "file_name" VARCHAR(256) NOT NULL,
    "file_path" VARCHAR(512) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "checksum" VARCHAR(128) NOT NULL,
    "status" VARCHAR(32) NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "note" TEXT,

    CONSTRAINT "backup_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "backup_records_created_at_idx" ON "backup_records"("created_at");
