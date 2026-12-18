"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";

import { authOptions } from "@/lib/authOptions";
import { prisma } from "@/lib/prisma";

import {
  SecurityDeviceType,
  SecurityIntegrationSource,
  SecurityMeasurementType,
} from "@prisma/client";

type ActionResult = {
  success: boolean;
  error?: string;
  deviceId?: string;
};

type SecurityDeviceInput = {
  name: string;
  type: SecurityDeviceType;
  location: string;
  manufacturer?: string;
  model?: string;
  source: SecurityIntegrationSource;
};

type UpdateSecurityDeviceInput = SecurityDeviceInput & {
  deviceId: string;
};

type SaveSecurityEntityMappingInput = {
  deviceId: string;
  measurementType: SecurityMeasurementType;
  entityId: string;
  unit?: string | null;
};

const SECURITY_PATH = "/bezpieczenstwo";

async function getFamilyContext() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      familyId: true,
      familyMember: {
        select: {
          id: true,
          role: true,
        },
      },
    },
  });

  if (!user?.familyId || !user.familyMember) return null;

  return {
    userId: user.id,
    familyId: user.familyId,
    memberId: user.familyMember.id,
    role: user.familyMember.role,
  };
}

function canManageSecurity(role: string) {
  return role === "HEAD" || role === "ADULT";
}

function isValidEntityId(entityId: string) {
  return entityId.length <= 255 && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(entityId);
}

function validateDeviceInput(input: SecurityDeviceInput) {
  const name = input.name?.trim();
  const location = input.location?.trim();
  const manufacturer = input.manufacturer?.trim() || null;
  const model = input.model?.trim() || null;

  if (
    !name ||
    name.length < 2 ||
    name.length > 80 ||
    !location ||
    location.length < 2 ||
    location.length > 100 ||
    !Object.values(SecurityDeviceType).includes(input.type) ||
    !Object.values(SecurityIntegrationSource).includes(input.source)
  ) {
    return null;
  }

  if (
    (manufacturer && manufacturer.length > 80) ||
    (model && model.length > 80)
  ) {
    return null;
  }

  return { name, location, manufacturer, model };
}

// Pobieranie urządzeń i ich ostatnich pomiarów.
export async function getSecurityData() {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    const [devices, events, connection] = await Promise.all([
      prisma.securityDevice.findMany({
        where: { familyId: context.familyId },
        include: {
          _count: {
            select: {
              mappings: true,
              measurements: true,
            },
          },
          measurements: {
            orderBy: { recordedAt: "desc" },
            take: 20,
          },
        },
        orderBy: { createdAt: "asc" },
      }),

      prisma.securityEvent.findMany({
        where: { familyId: context.familyId },
        include: {
          device: {
            select: {
              name: true,
            },
          },
        },
        orderBy: { occurredAt: "desc" },
        take: 100,
      }),

      prisma.homeAssistantConnection.findUnique({
        where: { familyId: context.familyId },
        select: {
          isActive: true,
          lastSeenAt: true,
        },
      }),
    ]);

    return {
      success: true,
      devices: devices.map((device) => ({
        id: device.id,
        name: device.name,
        type: device.type,
        location: device.location,
        manufacturer: device.manufacturer,
        model: device.model,
        source: device.source,
        isActive: device.isActive,
        mappingsCount: device._count.mappings,
        measurementsCount: device._count.measurements,
        measurements: device.measurements.map((measurement) => ({
          id: measurement.id,
          type: measurement.type,
          value: measurement.value,
          recordedAt: measurement.recordedAt.toISOString(),
        })),
        createdAt: device.createdAt.toISOString(),
        updatedAt: device.updatedAt.toISOString(),
      })),
      events: events.map((event) => ({
        id: event.id,
        title: event.title,
        description: event.description,
        severity: event.severity,
        acknowledged: event.acknowledged,
        occurredAt: event.occurredAt.toISOString(),
        deviceId: event.deviceId,
        deviceName: event.device?.name ?? null,
      })),
      homeAssistantConnection: connection
        ? {
            isActive: connection.isActive,
            lastSeenAt: connection.lastSeenAt?.toISOString() ?? null,
          }
        : null,
    };
  } catch (error) {
    console.error("getSecurityData error:", error);

    return {
      success: false,
      error: "Nie udało się pobrać danych bezpieczeństwa.",
    };
  }
}

// Dodawanie urządzenia.
export async function createSecurityDevice(
  input: SecurityDeviceInput,
): Promise<ActionResult> {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    if (!canManageSecurity(context.role)) {
      return {
        success: false,
        error: "Nie masz uprawnień do dodawania urządzeń.",
      };
    }

    const validated = validateDeviceInput(input);

    if (!validated) {
      return {
        success: false,
        error: "Sprawdź poprawność danych urządzenia.",
      };
    }

    const device = await prisma.securityDevice.create({
      data: {
        ...validated,
        type: input.type,
        source: input.source,
        familyId: context.familyId,
      },
      select: {
        id: true,
      },
    });

    revalidatePath(SECURITY_PATH);

    return {
      success: true,
      deviceId: device.id,
    };
  } catch (error) {
    console.error("createSecurityDevice error:", error);

    return {
      success: false,
      error: "Nie udało się dodać urządzenia.",
    };
  }
}

// Edycja urządzenia.
export async function updateSecurityDevice(
  input: UpdateSecurityDeviceInput,
): Promise<ActionResult> {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    if (!canManageSecurity(context.role)) {
      return {
        success: false,
        error: "Nie masz uprawnień do edycji urządzeń.",
      };
    }

    const validated = validateDeviceInput(input);

    if (!input.deviceId?.trim() || !validated) {
      return {
        success: false,
        error: "Sprawdź poprawność danych urządzenia.",
      };
    }

    const result = await prisma.securityDevice.updateMany({
      where: {
        id: input.deviceId,
        familyId: context.familyId,
      },
      data: {
        ...validated,
        type: input.type,
        source: input.source,
      },
    });

    if (result.count !== 1) {
      return {
        success: false,
        error: "Nie znaleziono urządzenia.",
      };
    }

    revalidatePath(SECURITY_PATH);

    return { success: true };
  } catch (error) {
    console.error("updateSecurityDevice error:", error);

    return {
      success: false,
      error: "Nie udało się zaktualizować urządzenia.",
    };
  }
}

// Aktywacja lub dezaktywacja urządzenia.
export async function setSecurityDeviceActive(
  deviceId: string,
  isActive: boolean,
): Promise<ActionResult> {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    if (!canManageSecurity(context.role)) {
      return {
        success: false,
        error: "Nie masz uprawnień do zarządzania urządzeniami.",
      };
    }

    if (
      typeof deviceId !== "string" ||
      !deviceId.trim() ||
      typeof isActive !== "boolean"
    ) {
      return {
        success: false,
        error: "Nieprawidłowe dane urządzenia.",
      };
    }

    const result = await prisma.securityDevice.updateMany({
      where: {
        id: deviceId,
        familyId: context.familyId,
      },
      data: { isActive },
    });

    if (result.count !== 1) {
      return {
        success: false,
        error: "Nie znaleziono urządzenia.",
      };
    }

    revalidatePath(SECURITY_PATH);

    return { success: true };
  } catch (error) {
    console.error("setSecurityDeviceActive error:", error);

    return {
      success: false,
      error: "Nie udało się zmienić statusu urządzenia.",
    };
  }
}

// Usuwanie urządzenia.
export async function deleteSecurityDevice(
  deviceId: string,
): Promise<ActionResult> {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    if (!canManageSecurity(context.role)) {
      return {
        success: false,
        error: "Nie masz uprawnień do usuwania urządzeń.",
      };
    }

    if (!deviceId?.trim()) {
      return {
        success: false,
        error: "Nieprawidłowe urządzenie.",
      };
    }

    const result = await prisma.securityDevice.deleteMany({
      where: {
        id: deviceId,
        familyId: context.familyId,
      },
    });

    if (result.count !== 1) {
      return {
        success: false,
        error: "Nie znaleziono urządzenia.",
      };
    }

    revalidatePath(SECURITY_PATH);

    return { success: true };
  } catch (error) {
    console.error("deleteSecurityDevice error:", error);

    return {
      success: false,
      error: "Nie udało się usunąć urządzenia.",
    };
  }
}

// Pobieranie mapowań Home Assistant dla urządzenia.
export async function getSecurityEntityMappings(deviceId: string) {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    if (!deviceId?.trim()) {
      return {
        success: false,
        error: "Nieprawidłowe urządzenie.",
      };
    }

    const device = await prisma.securityDevice.findFirst({
      where: {
        id: deviceId,
        familyId: context.familyId,
      },
      select: {
        id: true,
        source: true,
        type: true,
      },
    });

    if (!device) {
      return {
        success: false,
        error: "Nie znaleziono urządzenia.",
      };
    }

    const mappings = await prisma.securityEntityMapping.findMany({
      where: { deviceId: device.id },
      orderBy: { createdAt: "asc" },
    });

    return {
      success: true,
      device,
      mappings,
    };
  } catch (error) {
    console.error("getSecurityEntityMappings error:", error);

    return {
      success: false,
      error: "Nie udało się pobrać mapowań encji.",
    };
  }
}

// Dodawanie lub aktualizacja mapowania.
export async function saveSecurityEntityMapping(
  input: SaveSecurityEntityMappingInput,
): Promise<ActionResult> {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    if (!canManageSecurity(context.role)) {
      return {
        success: false,
        error: "Nie masz uprawnień do zarządzania mapowaniami.",
      };
    }

    if (
      !input.deviceId?.trim() ||
      !input.entityId?.trim() ||
      !Object.values(SecurityMeasurementType).includes(input.measurementType)
    ) {
      return {
        success: false,
        error: "Uzupełnij poprawnie wymagane dane.",
      };
    }

    const entityId = input.entityId.trim().toLowerCase();
    const unit = input.unit?.trim() || null;

    if (!isValidEntityId(entityId)) {
      return {
        success: false,
        error: "Nieprawidłowy identyfikator encji Home Assistant.",
      };
    }

    if (unit && unit.length > 20) {
      return {
        success: false,
        error: "Jednostka może mieć maksymalnie 20 znaków.",
      };
    }

    const device = await prisma.securityDevice.findFirst({
      where: {
        id: input.deviceId,
        familyId: context.familyId,
        isActive: true,
        source: SecurityIntegrationSource.HOME_ASSISTANT,
      },
      select: { id: true },
    });

    if (!device) {
      return {
        success: false,
        error: "Nie znaleziono aktywnego urządzenia Home Assistant.",
      };
    }

    // Ta sama encja nie może obsługiwać dwóch parametrów urządzenia.
    const existingMapping = await prisma.securityEntityMapping.findFirst({
      where: {
        deviceId: device.id,
        entityId,
        measurementType: {
          not: input.measurementType,
        },
      },
    });

    if (existingMapping) {
      return {
        success: false,
        error: "Ta encja jest już przypisana do innego parametru.",
      };
    }

    // Ta sama encja nie może być przypisana do innego urządzenia
    // w module Bezpieczeństwo tej rodziny.
    const mappingInFamily = await prisma.securityEntityMapping.findFirst({
      where: {
        entityId,
        device: {
          familyId: context.familyId,
        },
        NOT: {
          deviceId: device.id,
          measurementType: input.measurementType,
        },
      },
    });

    if (mappingInFamily) {
      return {
        success: false,
        error: "Ta encja jest już przypisana do innego urządzenia.",
      };
    }

    await prisma.securityEntityMapping.upsert({
      where: {
        deviceId_measurementType: {
          deviceId: device.id,
          measurementType: input.measurementType,
        },
      },
      create: {
        deviceId: device.id,
        measurementType: input.measurementType,
        entityId,
        unit,
      },
      update: {
        entityId,
        unit,
      },
    });

    revalidatePath(SECURITY_PATH);

    return { success: true };
  } catch (error) {
    console.error("saveSecurityEntityMapping error:", error);

    return {
      success: false,
      error: "Nie udało się zapisać mapowania encji.",
    };
  }
}

// Usuwanie mapowania.
export async function deleteSecurityEntityMapping(
  mappingId: string,
): Promise<ActionResult> {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    if (!canManageSecurity(context.role)) {
      return {
        success: false,
        error: "Nie masz uprawnień do usuwania mapowań.",
      };
    }

    if (!mappingId?.trim()) {
      return {
        success: false,
        error: "Nieprawidłowe mapowanie.",
      };
    }

    const result = await prisma.securityEntityMapping.deleteMany({
      where: {
        id: mappingId,
        device: {
          familyId: context.familyId,
        },
      },
    });

    if (result.count !== 1) {
      return {
        success: false,
        error: "Nie znaleziono mapowania.",
      };
    }

    revalidatePath(SECURITY_PATH);

    return { success: true };
  } catch (error) {
    console.error("deleteSecurityEntityMapping error:", error);

    return {
      success: false,
      error: "Nie udało się usunąć mapowania.",
    };
  }
}

// Oznaczenie zdarzenia jako sprawdzonego.
export async function acknowledgeSecurityEvent(
  eventId: string,
): Promise<ActionResult> {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    if (!eventId?.trim()) {
      return {
        success: false,
        error: "Nieprawidłowe zdarzenie.",
      };
    }

    const result = await prisma.securityEvent.updateMany({
      where: {
        id: eventId,
        familyId: context.familyId,
      },
      data: {
        acknowledged: true,
      },
    });

    if (result.count !== 1) {
      return {
        success: false,
        error: "Nie znaleziono zdarzenia.",
      };
    }

    revalidatePath(SECURITY_PATH);

    return { success: true };
  } catch (error) {
    console.error("acknowledgeSecurityEvent error:", error);

    return {
      success: false,
      error: "Nie udało się oznaczyć zdarzenia.",
    };
  }
}
