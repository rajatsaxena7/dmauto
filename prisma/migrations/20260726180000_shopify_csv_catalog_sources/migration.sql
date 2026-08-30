-- AlterEnum
ALTER TYPE "CATALOG_SOURCE" ADD VALUE 'CSV';
ALTER TYPE "CATALOG_SOURCE" ADD VALUE 'SHOPIFY';

-- AlterEnum
ALTER TYPE "INTEGRATIONS" ADD VALUE 'SHOPIFY';

-- AlterTable
ALTER TABLE "Integration" ADD COLUMN "shopDomain" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Integration_shopDomain_key" ON "Integration"("shopDomain");
