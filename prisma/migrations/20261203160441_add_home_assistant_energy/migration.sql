/*
  Warnings:

  - You are about to drop the column `tokenHash` on the `EnergyDevice` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "EnergyDevice_tokenHash_key";

-- AlterTable
ALTER TABLE "EnergyDevice" DROP COLUMN "tokenHash";

-- CreateTable
CREATE TABLE "HomeAssistantConnection" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSeenAt" TIMESTAMP(3),
    "familyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomeAssistantConnection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HomeAssistantConnection_tokenHash_key" ON "HomeAssistantConnection"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "HomeAssistantConnection_familyId_key" ON "HomeAssistantConnection"("familyId");

-- CreateIndex
CREATE INDEX "EnergyEntityMapping_entityId_idx" ON "EnergyEntityMapping"("entityId");

-- AddForeignKey
ALTER TABLE "HomeAssistantConnection" ADD CONSTRAINT "HomeAssistantConnection_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "Family"("id") ON DELETE CASCADE ON UPDATE CASCADE;
