-- CreateEnum
CREATE TYPE "SecurityDeviceType" AS ENUM ('SMOKE', 'GAS', 'CO', 'WATER', 'MOTION', 'DOOR', 'CAMERA', 'OTHER');

-- CreateEnum
CREATE TYPE "SecurityIntegrationSource" AS ENUM ('MANUAL', 'HOME_ASSISTANT');

-- CreateEnum
CREATE TYPE "SecurityMeasurementType" AS ENUM ('SMOKE_DETECTED', 'GAS_DETECTED', 'CO_DETECTED', 'WATER_DETECTED', 'MOTION_DETECTED', 'DOOR_OPEN', 'BATTERY_LEVEL', 'BATTERY_STATUS', 'CONNECTION_STATUS', 'OTHER');

-- CreateEnum
CREATE TYPE "SecurityEventSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateTable
CREATE TABLE "SecurityDevice" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "SecurityDeviceType" NOT NULL,
    "manufacturer" TEXT,
    "model" TEXT,
    "location" TEXT NOT NULL,
    "source" "SecurityIntegrationSource" NOT NULL DEFAULT 'MANUAL',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "familyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SecurityDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecurityEntityMapping" (
    "id" TEXT NOT NULL,
    "measurementType" "SecurityMeasurementType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "unit" TEXT,
    "deviceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SecurityEntityMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecurityMeasurement" (
    "id" TEXT NOT NULL,
    "type" "SecurityMeasurementType" NOT NULL,
    "value" TEXT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL,
    "deviceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SecurityMeasurement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecurityEvent" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "severity" "SecurityEventSeverity" NOT NULL,
    "acknowledged" BOOLEAN NOT NULL DEFAULT false,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "familyId" TEXT NOT NULL,
    "deviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SecurityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SecurityDevice_familyId_idx" ON "SecurityDevice"("familyId");

-- CreateIndex
CREATE INDEX "SecurityDevice_familyId_type_idx" ON "SecurityDevice"("familyId", "type");

-- CreateIndex
CREATE INDEX "SecurityEntityMapping_entityId_idx" ON "SecurityEntityMapping"("entityId");

-- CreateIndex
CREATE UNIQUE INDEX "SecurityEntityMapping_deviceId_measurementType_key" ON "SecurityEntityMapping"("deviceId", "measurementType");

-- CreateIndex
CREATE INDEX "SecurityMeasurement_deviceId_type_recordedAt_idx" ON "SecurityMeasurement"("deviceId", "type", "recordedAt");

-- CreateIndex
CREATE INDEX "SecurityEvent_familyId_occurredAt_idx" ON "SecurityEvent"("familyId", "occurredAt");

-- CreateIndex
CREATE INDEX "SecurityEvent_deviceId_idx" ON "SecurityEvent"("deviceId");

-- AddForeignKey
ALTER TABLE "SecurityDevice" ADD CONSTRAINT "SecurityDevice_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "Family"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecurityEntityMapping" ADD CONSTRAINT "SecurityEntityMapping_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "SecurityDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecurityMeasurement" ADD CONSTRAINT "SecurityMeasurement_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "SecurityDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecurityEvent" ADD CONSTRAINT "SecurityEvent_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "Family"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecurityEvent" ADD CONSTRAINT "SecurityEvent_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "SecurityDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
