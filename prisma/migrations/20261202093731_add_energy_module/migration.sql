-- CreateEnum
CREATE TYPE "UtilityType" AS ENUM ('ELECTRICITY', 'GAS', 'WATER');

-- CreateEnum
CREATE TYPE "MeterKind" AS ENUM ('INDUCTION', 'MECHANICAL', 'ELECTRONIC', 'OTHER');

-- CreateEnum
CREATE TYPE "EnergyIntegrationSource" AS ENUM ('NONE', 'HOME_ASSISTANT', 'PROVIDER_API');

-- CreateTable
CREATE TABLE "EnergyConfiguration" (
    "id" TEXT NOT NULL,
    "solarSource" "EnergyIntegrationSource" NOT NULL DEFAULT 'NONE',
    "heatingSource" "EnergyIntegrationSource" NOT NULL DEFAULT 'NONE',
    "familyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EnergyConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UtilityMeter" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "UtilityType" NOT NULL,
    "kind" "MeterKind" NOT NULL,
    "unit" TEXT NOT NULL,
    "operator" TEXT,
    "unitPrice" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "fixedMonthlyCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "familyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UtilityMeter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeterReading" (
    "id" TEXT NOT NULL,
    "value" DECIMAL(14,3) NOT NULL,
    "readingDate" DATE NOT NULL,
    "note" TEXT,
    "meterId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MeterReading_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EnergyConfiguration_familyId_key" ON "EnergyConfiguration"("familyId");

-- CreateIndex
CREATE INDEX "UtilityMeter_familyId_idx" ON "UtilityMeter"("familyId");

-- CreateIndex
CREATE INDEX "UtilityMeter_familyId_type_idx" ON "UtilityMeter"("familyId", "type");

-- CreateIndex
CREATE INDEX "MeterReading_meterId_readingDate_idx" ON "MeterReading"("meterId", "readingDate");

-- AddForeignKey
ALTER TABLE "EnergyConfiguration" ADD CONSTRAINT "EnergyConfiguration_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "Family"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UtilityMeter" ADD CONSTRAINT "UtilityMeter_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "Family"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeterReading" ADD CONSTRAINT "MeterReading_meterId_fkey" FOREIGN KEY ("meterId") REFERENCES "UtilityMeter"("id") ON DELETE CASCADE ON UPDATE CASCADE;
