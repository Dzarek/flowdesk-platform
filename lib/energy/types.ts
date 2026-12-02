export type UtilityType = "ELECTRICITY" | "GAS" | "WATER";

export type MeterKind = "INDUCTION" | "MECHANICAL" | "ELECTRONIC" | "OTHER";

export type EnergyIntegrationSource =
  | "NONE"
  | "HOME_ASSISTANT"
  | "PROVIDER_API";

export type EnergyConfiguration = {
  id: string;
  solarSource: EnergyIntegrationSource;
  heatingSource: EnergyIntegrationSource;
};

export type MeterReading = {
  id: string;
  value: number;
  readingDate: string;
  note: string | null;
};

/** Zużycie pomiędzy dwoma kolejnymi odczytami. */
export type MeterReadingPeriod = {
  fromDate: string;
  toDate: string;
  fromValue: number;
  toValue: number;
  usage: number;
  variableCost: number;
  days: number;
};

/** Zużycie i koszt przypisane do miesiąca kalendarzowego. */
export type MeterMonthlyHistory = {
  year: number;
  month: number;
  usage: number | null;
  variableCost: number | null;
  fixedCost: number;
  totalCost: number | null;
  isEstimated: boolean;
};

export type UtilityMeter = {
  id: string;
  name: string;
  type: UtilityType;
  kind: MeterKind;
  unit: string;
  operator: string | null;
  unitPrice: number;
  fixedMonthlyCost: number;
  isActive: boolean;
  readings: MeterReading[];
};

export type UtilityMeterSummary = UtilityMeter & {
  currentReading: number | null;
  previousReading: number | null;

  /** Różnica pomiędzy dwoma ostatnimi odczytami. */
  monthlyUsage: number | null;

  variableCost: number | null;
  totalCost: number | null;
  lastReadingDate: string | null;

  /** Ostatni okres pomiędzy odczytami. */
  latestPeriod: MeterReadingPeriod | null;

  /** Historia zużycia w miesiącach kalendarzowych. */
  monthlyHistory: MeterMonthlyHistory[];
};
