"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";

import { authOptions } from "@/lib/authOptions";
import { prisma } from "@/lib/prisma";
import {
  EnergyIntegrationSource,
  UtilityType,
  MeterKind,
} from "@prisma/client";

import type {
  EnergyConfiguration,
  UtilityMeter,
  UtilityMeterSummary,
  MeterReadingPeriod,
  MeterMonthlyHistory,
} from "@/lib/energy/types";

type ActionResult = {
  success: boolean;
  error?: string;
};

type EnergyDataResult = {
  success: boolean;
  error?: string;
  configuration?: EnergyConfiguration;
  meters?: UtilityMeterSummary[];
};

type MeterReadingInput = {
  meterId: string;
  value: number;
  readingDate: string;
  note?: string;
};

type MeterSettingsInput = {
  meterId: string;
  name: string;
  kind: MeterKind;
  operator?: string;
  unitPrice: number;
  fixedMonthlyCost: number;
};

const DEFAULT_METERS = [
  {
    name: "Licznik energii elektrycznej",
    type: UtilityType.ELECTRICITY,
    kind: MeterKind.INDUCTION,
    unit: "kWh",
    operator: "Tauron",
  },
  {
    name: "Licznik gazu",
    type: UtilityType.GAS,
    kind: MeterKind.MECHANICAL,
    unit: "m³",
    operator: null,
  },
  {
    name: "Licznik wody",
    type: UtilityType.WATER,
    kind: MeterKind.MECHANICAL,
    unit: "m³",
    operator: null,
  },
];

async function getFamilyContext() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return null;
  }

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

  if (!user?.familyId || !user.familyMember) {
    return null;
  }

  return {
    userId: user.id,
    familyId: user.familyId,
    memberId: user.familyMember.id,
    role: user.familyMember.role,
  };
}

function canManageEnergy(role: string) {
  return role === "HEAD" || role === "ADULT";
}

type ReadingPoint = {
  value: number;
  timestamp: number;
};

function getInterpolatedReading(
  readings: ReadingPoint[],
  timestamp: number,
): { value: number; isEstimated: boolean } | null {
  const exact = readings.find((reading) => reading.timestamp === timestamp);

  if (exact) {
    return { value: exact.value, isEstimated: false };
  }

  const older = [...readings]
    .filter((reading) => reading.timestamp < timestamp)
    .sort((a, b) => b.timestamp - a.timestamp)[0];

  const newer = readings
    .filter((reading) => reading.timestamp > timestamp)
    .sort((a, b) => a.timestamp - b.timestamp)[0];

  if (!older || !newer) return null;

  const ratio =
    (timestamp - older.timestamp) / (newer.timestamp - older.timestamp);

  return {
    value: older.value + (newer.value - older.value) * ratio,
    isEstimated: true,
  };
}

function getMonthlyHistory(
  readings: ReadingPoint[],
  unitPrice: number,
  fixedMonthlyCost: number,
): MeterMonthlyHistory[] {
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth();

  const history: MeterMonthlyHistory[] = [];

  for (let i = 11; i >= 0; i--) {
    const monthStart = new Date(Date.UTC(currentYear, currentMonth - i, 1));

    const nextMonthStart = new Date(
      Date.UTC(currentYear, currentMonth - i + 1, 1),
    );

    const isCurrentMonth =
      monthStart.getUTCFullYear() === currentYear &&
      monthStart.getUTCMonth() === currentMonth;

    const year = monthStart.getUTCFullYear();
    const month = monthStart.getUTCMonth() + 1;

    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    const fixedCost = isCurrentMonth
      ? fixedMonthlyCost * (now.getUTCDate() / daysInMonth)
      : fixedMonthlyCost;

    let periodEnd = nextMonthStart.getTime();

    // Bieżący miesiąc rozliczamy tylko do ostatniego dostępnego odczytu.
    if (isCurrentMonth) {
      const latestReading = readings[readings.length - 1];

      if (!latestReading || latestReading.timestamp < monthStart.getTime()) {
        history.push({
          year,
          month,
          usage: null,
          variableCost: null,
          fixedCost,
          totalCost: null,
          isEstimated: false,
        });

        continue;
      }

      periodEnd = latestReading.timestamp;
    }

    const startReading = getInterpolatedReading(readings, monthStart.getTime());

    const endReading = getInterpolatedReading(readings, periodEnd);

    if (!startReading || !endReading) {
      history.push({
        year,
        month,
        usage: null,
        variableCost: null,
        fixedCost,
        totalCost: null,
        isEstimated: false,
      });

      continue;
    }

    const usage = Math.max(0, endReading.value - startReading.value);
    const variableCost = usage * unitPrice;

    history.push({
      year,
      month,
      usage,
      variableCost,
      fixedCost,
      totalCost: variableCost + fixedCost,
      isEstimated: startReading.isEstimated || endReading.isEstimated,
    });
  }

  return history;
}

function serializeMeter(meter: {
  id: string;
  name: string;
  type: UtilityType;
  kind: MeterKind;
  unit: string;
  operator: string | null;
  unitPrice: { toNumber(): number };
  fixedMonthlyCost: { toNumber(): number };
  isActive: boolean;
  readings: {
    id: string;
    value: { toNumber(): number };
    readingDate: Date;
    note: string | null;
  }[];
}): UtilityMeterSummary {
  const readings = meter.readings.map((reading) => ({
    id: reading.id,
    value: reading.value.toNumber(),
    readingDate: reading.readingDate.toISOString().slice(0, 10),
    note: reading.note,
  }));

  const readingPoints: ReadingPoint[] = meter.readings
    .map((reading) => ({
      value: reading.value.toNumber(),
      timestamp: new Date(
        `${reading.readingDate.toISOString().slice(0, 10)}T00:00:00.000Z`,
      ).getTime(),
    }))
    .sort((a, b) => a.timestamp - b.timestamp);

  const current = readings[0] ?? null;
  const previous = readings[1] ?? null;

  const monthlyUsage =
    current && previous ? current.value - previous.value : null;

  const unitPrice = meter.unitPrice.toNumber();
  const fixedMonthlyCost = meter.fixedMonthlyCost.toNumber();

  const monthlyHistory = getMonthlyHistory(
    readingPoints,
    unitPrice,
    fixedMonthlyCost,
  );

  const variableCost = monthlyUsage !== null ? monthlyUsage * unitPrice : null;
  const latestPeriod: MeterReadingPeriod | null =
    current && previous
      ? {
          fromDate: previous.readingDate,
          toDate: current.readingDate,
          fromValue: previous.value,
          toValue: current.value,
          usage: current.value - previous.value,
          variableCost: (current.value - previous.value) * unitPrice,
          days: Math.round(
            (new Date(current.readingDate).getTime() -
              new Date(previous.readingDate).getTime()) /
              (1000 * 60 * 60 * 24),
          ),
        }
      : null;

  return {
    id: meter.id,
    name: meter.name,
    type: meter.type,
    kind: meter.kind,
    unit: meter.unit,
    operator: meter.operator,
    unitPrice,
    fixedMonthlyCost,
    isActive: meter.isActive,
    readings,
    currentReading: current?.value ?? null,
    previousReading: previous?.value ?? null,
    monthlyUsage,
    variableCost,
    totalCost: variableCost !== null ? variableCost + fixedMonthlyCost : null,
    lastReadingDate: current?.readingDate ?? null,
    latestPeriod,
    monthlyHistory,
  };
}

// Pobieranie konfiguracji i liczników.
// Przy pierwszym wejściu tworzy domyślną konfigurację.
export async function getEnergyData(): Promise<EnergyDataResult> {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    const { configuration, meters } = await prisma.$transaction(async (tx) => {
      const configuration = await tx.energyConfiguration.upsert({
        where: {
          familyId: context.familyId,
        },
        create: {
          familyId: context.familyId,
        },
        update: {},
      });

      const existingMeters = await tx.utilityMeter.findMany({
        where: {
          familyId: context.familyId,
        },
        select: {
          type: true,
        },
      });

      const existingTypes = new Set(existingMeters.map((meter) => meter.type));

      const missingMeters = DEFAULT_METERS.filter(
        (meter) => !existingTypes.has(meter.type),
      );

      if (missingMeters.length > 0) {
        await tx.utilityMeter.createMany({
          data: missingMeters.map((meter) => ({
            ...meter,
            familyId: context.familyId,
          })),
        });
      }

      const meters = await tx.utilityMeter.findMany({
        where: {
          familyId: context.familyId,
        },
        include: {
          readings: {
            orderBy: {
              readingDate: "desc",
            },
          },
        },
        orderBy: {
          createdAt: "asc",
        },
      });

      return { configuration, meters };
    });

    return {
      success: true,
      configuration: {
        id: configuration.id,
        solarSource: configuration.solarSource,
        heatingSource: configuration.heatingSource,
      },
      meters: meters.map(serializeMeter),
    };
  } catch (error) {
    console.error("getEnergyData error:", error);

    return {
      success: false,
      error: "Nie udało się pobrać danych modułu Energia.",
    };
  }
}

// Zmiana źródła danych fotowoltaiki i ogrzewania.
export async function updateEnergyConfiguration(input: {
  solarSource: EnergyIntegrationSource;
  heatingSource: EnergyIntegrationSource;
}): Promise<ActionResult> {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    if (!canManageEnergy(context.role)) {
      return {
        success: false,
        error: "Nie masz uprawnień do zmiany konfiguracji energii.",
      };
    }

    const validSources = Object.values(EnergyIntegrationSource);

    if (
      !validSources.includes(input.solarSource) ||
      !validSources.includes(input.heatingSource)
    ) {
      return {
        success: false,
        error: "Nieprawidłowe źródło danych.",
      };
    }

    await prisma.energyConfiguration.upsert({
      where: {
        familyId: context.familyId,
      },
      create: {
        familyId: context.familyId,
        solarSource: input.solarSource,
        heatingSource: input.heatingSource,
      },
      update: {
        solarSource: input.solarSource,
        heatingSource: input.heatingSource,
      },
    });

    revalidatePath("/energia");

    return { success: true };
  } catch (error) {
    console.error("updateEnergyConfiguration error:", error);

    return {
      success: false,
      error: "Nie udało się zapisać konfiguracji energii.",
    };
  }
}

// Dodawanie kolejnego ręcznego odczytu.
export async function addMeterReading(
  input: MeterReadingInput,
): Promise<ActionResult> {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    if (!canManageEnergy(context.role)) {
      return {
        success: false,
        error: "Nie masz uprawnień do dodawania odczytów.",
      };
    }

    if (
      !input.meterId ||
      !Number.isFinite(input.value) ||
      input.value < 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(input.readingDate)
    ) {
      return {
        success: false,
        error: "Sprawdź poprawność odczytu.",
      };
    }

    const readingDate = new Date(`${input.readingDate}T12:00:00.000Z`);

    if (
      Number.isNaN(readingDate.getTime()) ||
      readingDate.toISOString().slice(0, 10) !== input.readingDate
    ) {
      return {
        success: false,
        error: "Nieprawidłowa data odczytu.",
      };
    }

    const note = input.note?.trim() || null;

    if (note && note.length > 500) {
      return {
        success: false,
        error: "Notatka może mieć maksymalnie 500 znaków.",
      };
    }

    const meter = await prisma.utilityMeter.findFirst({
      where: {
        id: input.meterId,
        familyId: context.familyId,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    if (!meter) {
      return {
        success: false,
        error: "Nie znaleziono aktywnego licznika.",
      };
    }

    const latestReading = await prisma.meterReading.findFirst({
      where: {
        meterId: meter.id,
      },
      orderBy: {
        readingDate: "desc",
      },
    });

    if (latestReading) {
      if (readingDate < latestReading.readingDate) {
        return {
          success: false,
          error:
            "Data nowego odczytu nie może być wcześniejsza od poprzedniego.",
        };
      }

      if (input.value < latestReading.value.toNumber()) {
        return {
          success: false,
          error: "Nowy odczyt nie może być mniejszy od poprzedniego.",
        };
      }

      if (
        readingDate.toISOString().slice(0, 10) ===
        latestReading.readingDate.toISOString().slice(0, 10)
      ) {
        return {
          success: false,
          error: "Dla tego dnia istnieje już odczyt.",
        };
      }
    }

    await prisma.meterReading.create({
      data: {
        meterId: meter.id,
        value: input.value,
        readingDate,
        note,
      },
    });

    revalidatePath("/energia");

    return { success: true };
  } catch (error) {
    console.error("addMeterReading error:", error);

    return {
      success: false,
      error: "Nie udało się zapisać odczytu.",
    };
  }
}

// Edycja ustawień licznika.
export async function updateMeterSettings(
  input: MeterSettingsInput,
): Promise<ActionResult> {
  try {
    const context = await getFamilyContext();

    if (!context) {
      return {
        success: false,
        error: "Nie znaleziono członkostwa w rodzinie.",
      };
    }

    if (!canManageEnergy(context.role)) {
      return {
        success: false,
        error: "Nie masz uprawnień do edycji licznika.",
      };
    }

    const name = input.name.trim();
    const operator = input.operator?.trim() || null;

    if (
      !input.meterId ||
      name.length < 2 ||
      name.length > 80 ||
      !Object.values(MeterKind).includes(input.kind) ||
      !Number.isFinite(input.unitPrice) ||
      !Number.isFinite(input.fixedMonthlyCost) ||
      input.unitPrice < 0 ||
      input.fixedMonthlyCost < 0
    ) {
      return {
        success: false,
        error: "Sprawdź poprawność danych licznika.",
      };
    }

    if (operator && operator.length > 100) {
      return {
        success: false,
        error: "Nazwa operatora jest zbyt długa.",
      };
    }

    const result = await prisma.utilityMeter.updateMany({
      where: {
        id: input.meterId,
        familyId: context.familyId,
      },
      data: {
        name,
        kind: input.kind,
        operator,
        unitPrice: input.unitPrice,
        fixedMonthlyCost: input.fixedMonthlyCost,
      },
    });

    if (result.count !== 1) {
      return {
        success: false,
        error: "Nie znaleziono licznika.",
      };
    }

    revalidatePath("/energia");

    return { success: true };
  } catch (error) {
    console.error("updateMeterSettings error:", error);

    return {
      success: false,
      error: "Nie udało się zaktualizować licznika.",
    };
  }
}
