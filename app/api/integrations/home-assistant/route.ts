import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { hashHomeAssistantToken } from "@/lib/energy/home-assistant";

export const runtime = "nodejs";

const MAX_MEASUREMENTS = 50;
const MAX_VALUE = 999999999999.9999;

type IncomingMeasurement = {
  entity_id?: unknown;
  value?: unknown;
  unit?: unknown;
  timestamp?: unknown;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    { status },
  );
}

function isValidTimestamp(value: unknown): value is string {
  if (typeof value !== "string") return false;

  // Wymagamy ISO 8601 ze strefą czasową.
  const isoPattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

  if (!isoPattern.test(value)) return false;

  return !Number.isNaN(new Date(value).getTime());
}

export async function POST(request: NextRequest) {
  try {
    // 1. Pobranie tokenu Bearer.
    const authorization = request.headers.get("authorization");

    if (!authorization) {
      return errorResponse("Brak tokenu autoryzacyjnego.", 401);
    }

    const tokenMatch = authorization.match(/^Bearer\s+(\S+)$/i);

    if (!tokenMatch) {
      return errorResponse("Nieprawidłowy token autoryzacyjny.", 401);
    }

    const token = tokenMatch[1];

    if (token.length > 512) {
      return errorResponse("Nieprawidłowy token autoryzacyjny.", 401);
    }

    // 2. Hash tokenu i weryfikacja połączenia.
    const tokenHash = hashHomeAssistantToken(token);

    const connection = await prisma.homeAssistantConnection.findUnique({
      where: {
        tokenHash,
      },
      select: {
        id: true,
        familyId: true,
        isActive: true,
      },
    });

    if (!connection || !connection.isActive) {
      return errorResponse("Nieprawidłowy lub nieaktywny token.", 401);
    }

    // 3. Odczyt payloadu.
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

    // 4. Pobranie mapowań należących do rodziny.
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

    const mappings = await prisma.energyEntityMapping.findMany({
      where: {
        entityId: {
          in: entityIds,
        },
        device: {
          is: {
            familyId: connection.familyId,
            isActive: true,
          },
        },
      },
      select: {
        id: true,
        entityId: true,
        metricKey: true,
        unit: true,
        deviceId: true,
      },
    });

    // Jedna encja może mieć więcej niż jedno mapowanie.
    // Takie przypadki traktujemy jako niejednoznaczne.
    const mappingsByEntity = new Map<string, (typeof mappings)[number][]>();

    for (const mapping of mappings) {
      const current = mappingsByEntity.get(mapping.entityId) ?? [];
      current.push(mapping);
      mappingsByEntity.set(mapping.entityId, current);
    }

    // 5. Walidacja każdego pomiaru osobno.
    const recordsToSave: {
      metricKey: string;
      value: number;
      unit: string;
      recordedAt: Date;
      deviceId: string;
    }[] = [];

    const results: {
      entity_id: string | null;
      success: boolean;
      error?: string;
    }[] = [];

    for (const measurement of measurements) {
      const entityId =
        typeof measurement.entity_id === "string"
          ? measurement.entity_id.trim().toLowerCase()
          : "";

      if (
        !entityId ||
        entityId.length > 255 ||
        !/^[a-z0-9_]+\.[a-z0-9_]+$/.test(entityId)
      ) {
        results.push({
          entity_id: entityId || null,
          success: false,
          error: "Nieprawidłowy identyfikator encji.",
        });
        continue;
      }

      if (
        typeof measurement.value !== "number" ||
        !Number.isFinite(measurement.value) ||
        Math.abs(measurement.value) > MAX_VALUE
      ) {
        results.push({
          entity_id: entityId,
          success: false,
          error: "Nieprawidłowa wartość pomiaru.",
        });
        continue;
      }

      if (
        typeof measurement.unit !== "string" ||
        measurement.unit.length === 0 ||
        measurement.unit.length > 20
      ) {
        results.push({
          entity_id: entityId,
          success: false,
          error: "Nieprawidłowa jednostka pomiaru.",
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

      const matchingMappings = mappingsByEntity.get(entityId);

      if (!matchingMappings || matchingMappings.length === 0) {
        results.push({
          entity_id: entityId,
          success: false,
          error: "Encja nie jest przypisana do urządzenia.",
        });
        continue;
      }

      if (matchingMappings.length > 1) {
        results.push({
          entity_id: entityId,
          success: false,
          error: "Encja posiada niejednoznaczne mapowanie.",
        });
        continue;
      }

      const mapping = matchingMappings[0];

      if (measurement.unit !== mapping.unit) {
        results.push({
          entity_id: entityId,
          success: false,
          error: `Nieprawidłowa jednostka. Oczekiwano: ${mapping.unit}.`,
        });
        continue;
      }

      recordsToSave.push({
        deviceId: mapping.deviceId,
        metricKey: mapping.metricKey,
        value: measurement.value,
        unit: mapping.unit,
        recordedAt: new Date(measurement.timestamp),
      });

      results.push({
        entity_id: entityId,
        success: true,
      });
    }

    // 6. Zapis pomiarów i aktualizacja ostatniej aktywności.
    await prisma.$transaction(async (tx) => {
      if (recordsToSave.length > 0) {
        await tx.energyMeasurement.createMany({
          data: recordsToSave,
        });
      }

      if (recordsToSave.length > 0) {
        await tx.homeAssistantConnection.update({
          where: {
            id: connection.id,
          },
          data: {
            lastSeenAt: new Date(),
          },
        });
      }
    });

    const saved = recordsToSave.length;
    const rejected = measurements.length - saved;

    return NextResponse.json({
      success: true,
      received: measurements.length,
      saved,
      rejected,
      results,
    });
  } catch (error) {
    console.error("Home Assistant API error:", error);

    return errorResponse("Wystąpił błąd podczas przetwarzania pomiarów.", 500);
  }
}
