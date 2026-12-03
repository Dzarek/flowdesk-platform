/*
  Warnings:

  - The values [PROVIDER_API] on the enum `EnergyIntegrationSource` will be removed. If these variants are still used in the database, this will fail.

*/
-- CreateEnum
CREATE TYPE "EnergyDeviceCategory" AS ENUM ('SOLAR', 'HEATING');

-- AlterEnum
BEGIN;
CREATE TYPE "EnergyIntegrationSource_new" AS ENUM ('NONE', 'HOME_ASSISTANT');
ALTER TABLE "public"."EnergyConfiguration" ALTER COLUMN "heatingSource" DROP DEFAULT;
ALTER TABLE "public"."EnergyConfiguration" ALTER COLUMN "solarSource" DROP DEFAULT;
ALTER TABLE "EnergyConfiguration" ALTER COLUMN "solarSource" TYPE "EnergyIntegrationSource_new" USING ("solarSource"::text::"EnergyIntegrationSource_new");
ALTER TABLE "EnergyConfiguration" ALTER COLUMN "heatingSource" TYPE "EnergyIntegrationSource_new" USING ("heatingSource"::text::"EnergyIntegrationSource_new");
ALTER TYPE "EnergyIntegrationSource" RENAME TO "EnergyIntegrationSource_old";
ALTER TYPE "EnergyIntegrationSource_new" RENAME TO "EnergyIntegrationSource";
DROP TYPE "public"."EnergyIntegrationSource_old";
ALTER TABLE "EnergyConfiguration" ALTER COLUMN "heatingSource" SET DEFAULT 'NONE';
ALTER TABLE "EnergyConfiguration" ALTER COLUMN "solarSource" SET DEFAULT 'NONE';
COMMIT;

-- CreateTable
CREATE TABLE "EnergyDevice" (
    "id" TEXT NOT NULL,
    "category" "EnergyDeviceCategory" NOT NULL,
    "name" TEXT NOT NULL,
    "manufacturer" TEXT,
    "model" TEXT,
    "tokenHash" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "familyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EnergyDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EnergyEntityMapping" (
    "id" TEXT NOT NULL,
    "metricKey" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EnergyEntityMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EnergyMeasurement" (
    "id" TEXT NOT NULL,
    "metricKey" TEXT NOT NULL,
    "value" DECIMAL(16,4) NOT NULL,
    "unit" TEXT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL,
    "deviceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnergyMeasurement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EnergyDevice_tokenHash_key" ON "EnergyDevice"("tokenHash");

-- CreateIndex
CREATE INDEX "EnergyDevice_familyId_idx" ON "EnergyDevice"("familyId");

-- CreateIndex
CREATE UNIQUE INDEX "EnergyDevice_familyId_category_key" ON "EnergyDevice"("familyId", "category");

-- CreateIndex
CREATE INDEX "EnergyEntityMapping_deviceId_idx" ON "EnergyEntityMapping"("deviceId");

-- CreateIndex
CREATE UNIQUE INDEX "EnergyEntityMapping_deviceId_metricKey_key" ON "EnergyEntityMapping"("deviceId", "metricKey");

-- CreateIndex
CREATE INDEX "EnergyMeasurement_deviceId_metricKey_recordedAt_idx" ON "EnergyMeasurement"("deviceId", "metricKey", "recordedAt");

-- AddForeignKey
ALTER TABLE "EnergyDevice" ADD CONSTRAINT "EnergyDevice_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "Family"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnergyEntityMapping" ADD CONSTRAINT "EnergyEntityMapping_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "EnergyDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnergyMeasurement" ADD CONSTRAINT "EnergyMeasurement_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "EnergyDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
