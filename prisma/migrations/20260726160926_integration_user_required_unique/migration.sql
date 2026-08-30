-- AlterTable
ALTER TABLE "Integration" ALTER COLUMN "userId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Integration_userId_name_key" ON "Integration"("userId", "name");

