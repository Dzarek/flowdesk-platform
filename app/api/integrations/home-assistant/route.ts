import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { hashHomeAssistantToken } from "@/lib/energy/home-assistant";
import type { SecurityMeasurementType } from "@prisma/client";

type SecurityRecord = {
  type: SecurityMeasurementType;
  value: string;
  recordedAt: Date;
  deviceId: string;
};

export const runtime = "nodejs";

const MAX_MEASUREMENTS = 50;
const MAX_VALUE = 999999999999.9999;

type IncomingMeasurement = {
  entity_id?: unknown;
  value?: unknown;
  unit?: unknown;
  timestamp?: unknown;
};

type EnergyRecord = {
  metricKey: string;
  value: number;
  unit: string;
  recordedAt: Date;
  deviceId: string;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json({ success: false, error: message }, { status });
}

function isValidTimestamp(value: unknown): value is string {
  if (typeof value !== "string") return false;

  const isoPattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

  return isoPattern.test(value) && !Number.isNaN(new Date(value).getTime());
}

function isValidEntityId(value: string) {
  return value.length <= 255 && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(value);
}

function isValidSecurityValue(value: unknown): value is string | number {
  if (typeof value === "number") {
    return Number.isFinite(value) && Math.abs(value) <= MAX_VALUE;
  }

  return typeof value === "string" && value.length > 0 && value.length <= 100;
}

export async function POST(request: NextRequest) {
  try {
    // 1. Autoryzacja Home Assistant.
    const authorization = request.headers.get("authorization");

    if (!authorization) {
      return errorResponse("Brak tokenu autoryzacyjnego.", 401);
    }

    const tokenMatch = authorization.match(/^Bearer\s+(\S+)$/i);

    if (!tokenMatch || tokenMatch[1].length > 512) {
      return errorResponse("Nieprawidłowy token autoryzacyjny.", 401);
    }

    const tokenHash = hashHomeAssistantToken(tokenMatch[1]);

    const connection = await prisma.homeAssistantConnection.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        familyId: true,
        isActive: true,
      },
    });

    if (!connection || !connection.isActive) {
      return errorResponse("Nieprawidłowy lub nieaktywny token.", 401);
    }

    // 2. Odczyt payloadu.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return errorResponse("Nieprawidłowy format JSON.", 400);
    }

    if (
      typeof body !== "object" ||
      body === null ||
      !("measurements" in body) ||
      !Array.isArray(body.measurements)
    ) {
      return errorResponse("Brak tablicy measurements.", 400);
    }

    const measurements = body.measurements as IncomingMeasurement[];

    if (measurements.length === 0 || measurements.length > MAX_MEASUREMENTS) {
      return errorResponse(
        `Liczba pomiarów musi wynosić od 1 do ${MAX_MEASUREMENTS}.`,
        400,
      );
    }

    // 3. Pobranie identyfikatorów encji.
    const entityIds = [
      ...new Set(
        measurements
          .map((measurement) =>
            typeof measurement.entity_id === "string"
              ? measurement.entity_id.trim().toLowerCase()
              : "",
          )
          .filter(Boolean),
      ),
    ];

    // 4. Pobranie mapowań Energii.
    const energyMappings = await prisma.energyEntityMapping.findMany({
      where: {
        entityId: { in: entityIds },
        device: {
          is: {
            familyId: connection.familyId,
            isActive: true,
          },
        },
      },
      select: {
        entityId: true,
        metricKey: true,
        unit: true,
        deviceId: true,
      },
    });

    // 5. Pobranie mapowań Bezpieczeństwa.
    const securityMappings = await prisma.securityEntityMapping.findMany({
      where: {
        entityId: { in: entityIds },
        device: {
          is: {
            familyId: connection.familyId,
            isActive: true,
          },
        },
      },
      select: {
        entityId: true,
        measurementType: true,
        unit: true,
        deviceId: true,
      },
    });

    const energyByEntity = new Map<string, typeof energyMappings>();

    for (const mapping of energyMappings) {
      const current = energyByEntity.get(mapping.entityId) ?? [];
      current.push(mapping);
      energyByEntity.set(mapping.entityId, current);
    }

    const securityByEntity = new Map<string, typeof securityMappings>();

    for (const mapping of securityMappings) {
      const current = securityByEntity.get(mapping.entityId) ?? [];
      current.push(mapping);
      securityByEntity.set(mapping.entityId, current);
    }

    // 6. Walidacja i przygotowanie rekordów.
    const energyRecords: EnergyRecord[] = [];
    const securityRecords: SecurityRecord[] = [];

    const results: {
      entity_id: string | null;
      success: boolean;
      module?: "ENERGY" | "SECURITY";
      error?: string;
    }[] = [];

    for (const measurement of measurements) {
      const entityId =
        typeof measurement.entity_id === "string"
          ? measurement.entity_id.trim().toLowerCase()
          : "";

      if (!entityId || !isValidEntityId(entityId)) {
        results.push({
          entity_id: entityId || null,
          success: false,
          error: "Nieprawidłowy identyfikator encji.",
        });
        continue;
      }

      if (!isValidTimestamp(measurement.timestamp)) {
        results.push({
          entity_id: entityId,
          success: false,
          error: "Nieprawidłowy znacznik czasu.",
        });
        continue;
      }

      const energyMatches = energyByEntity.get(entityId) ?? [];
      const securityMatches = securityByEntity.get(entityId) ?? [];

      if (energyMatches.length + securityMatches.length === 0) {
        results.push({
          entity_id: entityId,
          success: false,
          error: "Encja nie jest przypisana do urządzenia.",
        });
        continue;
      }

      if (energyMatches.length + securityMatches.length > 1) {
        results.push({
          entity_id: entityId,
          success: false,
          error: "Encja posiada niejednoznaczne mapowanie.",
        });
        continue;
      }

      const recordedAt = new Date(measurement.timestamp);

      // Energia: wyłącznie wartości liczbowe.
      if (energyMatches.length === 1) {
        const mapping = energyMatches[0];

        if (
          typeof measurement.value !== "number" ||
          !Number.isFinite(measurement.value) ||
          Math.abs(measurement.value) > MAX_VALUE
        ) {
          results.push({
            entity_id: entityId,
            success: false,
            error: "Nieprawidłowa wartość pomiaru energii.",
          });
          continue;
        }

        if (
          typeof measurement.unit !== "string" ||
          measurement.unit.length === 0 ||
          measurement.unit.length > 20 ||
          measurement.unit !== mapping.unit
        ) {
          results.push({
            entity_id: entityId,
            success: false,
            error: `Nieprawidłowa jednostka. Oczekiwano: ${mapping.unit}.`,
          });
          continue;
        }

        energyRecords.push({
          deviceId: mapping.deviceId,
          metricKey: mapping.metricKey,
          value: measurement.value,
          unit: mapping.unit,
          recordedAt,
        });

        results.push({
          entity_id: entityId,
          success: true,
          module: "ENERGY",
        });

        continue;
      }

      // Bezpieczeństwo: wartości tekstowe i liczbowe.
      const mapping = securityMatches[0];

      if (!isValidSecurityValue(measurement.value)) {
        results.push({
          entity_id: entityId,
          success: false,
          error: "Nieprawidłowa wartość pomiaru bezpieczeństwa.",
        });
        continue;
      }

      const incomingUnit =
        typeof measurement.unit === "string" ? measurement.unit : null;

      if (mapping.unit !== incomingUnit) {
        results.push({
          entity_id: entityId,
          success: false,
          error: `Nieprawidłowa jednostka. Oczekiwano: ${mapping.unit ?? "brak jednostki"}.`,
        });
        continue;
      }

      securityRecords.push({
        deviceId: mapping.deviceId,
        type: mapping.measurementType,
        value: String(measurement.value),
        recordedAt,
      });

      results.push({
        entity_id: entityId,
        success: true,
        module: "SECURITY",
      });
    }

    // 7. Zapis obu modułów w jednej transakcji.
    await prisma.$transaction(async (tx) => {
      if (energyRecords.length > 0) {
        await tx.energyMeasurement.createMany({
          data: energyRecords,
        });
      }

      if (securityRecords.length > 0) {
        await tx.securityMeasurement.createMany({
          data: securityRecords,
        });
      }

      if (energyRecords.length > 0 || securityRecords.length > 0) {
        await tx.homeAssistantConnection.update({
          where: { id: connection.id },
          data: { lastSeenAt: new Date() },
        });
      }
    });

    const saved = energyRecords.length + securityRecords.length;

    return NextResponse.json({
      success: true,
      received: measurements.length,
      saved,
      rejected: measurements.length - saved,
      results,
    });
  } catch (error) {
    console.error("Home Assistant API error:", error);

    return errorResponse("Wystąpił błąd podczas przetwarzania pomiarów.", 500);
  }
}
