"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  MdBolt,
  MdCheckCircle,
  MdCloudSync,
  MdOutlineElectricBolt,
  MdOutlineSolarPower,
  MdThermostat,
  MdWaterDrop,
  MdSettings,
  MdClose,
  MdAdd,
} from "react-icons/md";
import { FaGripfire } from "react-icons/fa";
import toast from "react-hot-toast";

import type {
  EnergyConfiguration,
  EnergyIntegrationSource,
  MeterKind,
  UtilityMeterSummary,
  UtilityType,
} from "@/lib/energy/types";

import {
  addMeterReading,
  updateEnergyConfiguration,
  updateMeterSettings,
} from "@/app/(app)/energia/actions";

type EnergyPageContentProps = {
  initialData: {
    success: boolean;
    error?: string;
    configuration?: EnergyConfiguration;
    meters?: UtilityMeterSummary[];
  };
};

const utilityLabels: Record<UtilityMeterSummary["type"], string> = {
  ELECTRICITY: "Prąd",
  GAS: "Gaz",
  WATER: "Woda",
};

const utilityIcons = {
  ELECTRICITY: MdOutlineElectricBolt,
  GAS: FaGripfire,
  WATER: MdWaterDrop,
};

const meterKindLabels: Record<MeterKind, string> = {
  INDUCTION: "Indukcyjny",
  MECHANICAL: "Mechaniczny",
  ELECTRONIC: "Elektroniczny",
  OTHER: "Inny",
};

const sourceLabels: Record<EnergyIntegrationSource, string> = {
  NONE: "Brak instalacji / integracji",
  HOME_ASSISTANT: "Home Assistant",
  PROVIDER_API: "API dostawcy",
};

const inputClass =
  "mt-2 w-full rounded-xl border border-[#DCE4D9] bg-[#FEFEFA] px-4 py-3 text-sm text-[#263C35] outline-none transition focus:border-[#287969] focus:ring-2 focus:ring-[#287969]/10";

function formatNumber(value: number | null | undefined, decimals = 1) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }

  return new Intl.NumberFormat("pl-PL", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

function formatCurrency(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }

  return new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: "PLN",
  }).format(value);
}

function getLocalDateString() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatReadingDate(date: string | null) {
  if (!date) return "Brak danych";

  const [year, month, day] = date.split("-");

  if (!year || !month || !day) return "Brak danych";

  return `${day}.${month}.${year}`;
}

function formatMonth(year: number, month: number) {
  return new Intl.DateTimeFormat("pl-PL", {
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

type MonthlyCostSummary = {
  total: number | null;
  byType: Record<UtilityType, number | null>;
  missingMeters: number;
};

function getMonthlyCostSummary(
  meters: UtilityMeterSummary[],
  year: number,
  month: number,
): MonthlyCostSummary {
  const types: UtilityType[] = ["ELECTRICITY", "GAS", "WATER"];

  const entries = meters.map((meter) => ({
    meter,
    entry: meter.monthlyHistory.find(
      (item) => item.year === year && item.month === month,
    ),
  }));

  const missingMeters = entries.filter(
    ({ entry }) => !entry || entry.totalCost === null,
  ).length;

  const byType = {} as Record<UtilityType, number | null>;

  for (const type of types) {
    const typeEntries = entries.filter(({ meter }) => meter.type === type);

    const availableEntries = typeEntries.filter(
      ({ entry }) => entry?.totalCost !== null && entry !== undefined,
    );

    byType[type] =
      availableEntries.length > 0
        ? availableEntries.reduce(
            (sum, { entry }) => sum + entry!.totalCost!,
            0,
          )
        : null;
  }

  const availableCosts = entries
    .filter(({ entry }) => entry?.totalCost !== null && entry !== undefined)
    .map(({ entry }) => entry!.totalCost!);

  return {
    total:
      availableCosts.length > 0
        ? availableCosts.reduce((sum, cost) => sum + cost, 0)
        : null,
    byType,
    missingMeters,
  };
}

export default function EnergyPageContent({
  initialData,
}: EnergyPageContentProps) {
  const router = useRouter();

  const [editingMeterId, setEditingMeterId] = useState<string | null>(null);
  const [addingReadingMeterId, setAddingReadingMeterId] = useState<
    string | null
  >(null);
  const [showConfiguration, setShowConfiguration] = useState(false);
  const [expandedHistory, setExpandedHistory] = useState<
    Record<string, boolean>
  >({});
  const [selectedMonthlyMeterId, setSelectedMonthlyMeterId] = useState("");
  const [visibleCostSeries, setVisibleCostSeries] = useState<
    Record<UtilityType, boolean>
  >({
    ELECTRICITY: true,
    GAS: true,
    WATER: true,
  });

  if (
    !initialData.success ||
    !initialData.configuration ||
    !initialData.meters
  ) {
    return (
      <div className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-6">
        <h2 className="text-xl font-extrabold text-[#19483D]">
          Nie udało się załadować danych energii
        </h2>

        <p className="mt-2 text-sm text-[#839087]">
          {initialData.error ?? "Wystąpił nieoczekiwany błąd."}
        </p>

        <button
          type="button"
          onClick={() => router.refresh()}
          className="mt-4 cursor-pointer rounded-xl bg-[#287969] px-5 py-3 text-sm font-bold text-white hover:bg-[#19483D]"
        >
          Spróbuj ponownie
        </button>
      </div>
    );
  }

  const configuration = initialData.configuration;
  const meters = initialData.meters;

  const editingMeter = meters.find((meter) => meter.id === editingMeterId);
  const addingReadingMeter = meters.find(
    (meter) => meter.id === addingReadingMeterId,
  );

  const utilityCosts = meters.filter((meter) => meter.isActive);

  const monthlyMeter =
    utilityCosts.find((meter) => meter.id === selectedMonthlyMeterId) ??
    utilityCosts[0] ??
    null;

  const monthlyHistory = monthlyMeter?.monthlyHistory ?? [];

  const currentMonthSummary = monthlyHistory[monthlyHistory.length - 1] ?? null;

  const currentMonthReference =
    utilityCosts[0]?.monthlyHistory[
      utilityCosts[0].monthlyHistory.length - 1
    ] ?? null;

  const previousMonthDate = currentMonthReference
    ? new Date(
        Date.UTC(
          currentMonthReference.year,
          currentMonthReference.month - 2,
          1,
        ),
      )
    : null;

  const currentMonthCosts = currentMonthReference
    ? getMonthlyCostSummary(
        utilityCosts,
        currentMonthReference.year,
        currentMonthReference.month,
      )
    : null;

  const previousMonthCosts = previousMonthDate
    ? getMonthlyCostSummary(
        utilityCosts,
        previousMonthDate.getUTCFullYear(),
        previousMonthDate.getUTCMonth() + 1,
      )
    : null;

  const totalMonthlyCost = currentMonthCosts?.total ?? null;

  const costDifference =
    currentMonthCosts?.total !== null &&
    currentMonthCosts?.total !== undefined &&
    previousMonthCosts?.total !== null &&
    previousMonthCosts?.total !== undefined
      ? currentMonthCosts.total - previousMonthCosts.total
      : null;

  const monthlyChartData =
    utilityCosts[0]?.monthlyHistory.map((item) => {
      const summary = getMonthlyCostSummary(
        utilityCosts,
        item.year,
        item.month,
      );

      const electricity = summary.byType.ELECTRICITY ?? 0;
      const gas = summary.byType.GAS ?? 0;
      const water = summary.byType.WATER ?? 0;

      const total =
        (visibleCostSeries.ELECTRICITY ? electricity : 0) +
        (visibleCostSeries.GAS ? gas : 0) +
        (visibleCostSeries.WATER ? water : 0);

      return {
        year: item.year,
        month: item.month,
        electricity: visibleCostSeries.ELECTRICITY ? electricity : 0,
        gas: visibleCostSeries.GAS ? gas : 0,
        water: visibleCostSeries.WATER ? water : 0,
        total,
      };
    }) ?? [];

  const maxChartCost = Math.max(
    1,
    ...monthlyChartData.map((item) => item.total),
  );

  return (
    <div className="space-y-8 pb-10">
      {/* Nagłówek */}
      <section className="relative overflow-hidden rounded-3xl bg-[#F5F6EE] p-6 sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-[#E2EBD9]" />
        <div className="pointer-events-none absolute -bottom-24 right-36 h-48 w-48 rounded-full bg-[#E2F0EB]" />

        <div className="relative flex min-h-[230px] flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="z-10 max-w-2xl">
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#287969]">
              <MdOutlineSolarPower size={21} />
              <span>Inteligentny dom</span>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-[#19483D] sm:text-5xl">
              Energia i media
            </h1>

            <p className="mt-4 max-w-3xl text-base leading-7 text-[#718078]">
              Kontroluj ogrzewanie, produkcję energii i zużycie mediów.
              Wszystkie najważniejsze informacje o Twoim domu w jednym miejscu.
            </p>
          </div>

          <div className="z-10 flex shrink-0 flex-col items-center justify-center rounded-2xl bg-white p-6">
            <p className="mb-2 text-sm font-medium uppercase text-[#839087]">
              Szacowany koszt w tym miesiącu
            </p>

            <p className="text-2xl font-extrabold text-[#19483D]">
              {formatCurrency(totalMonthlyCost)}
            </p>
          </div>
        </div>
      </section>

      {/* Zbiorcze koszty mediów */}
      {utilityCosts.length > 0 && currentMonthReference && (
        <section>
          <SectionHeading
            title="Koszty utrzymania domu"
            description={`Zestawienie kosztów za ${formatMonth(
              currentMonthReference.year,
              currentMonthReference.month,
            )}.`}
            icon={<MdBolt size={23} />}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {(
              [
                {
                  type: "ELECTRICITY",
                  label: "Energia elektryczna",
                  icon: MdOutlineElectricBolt,
                },
                {
                  type: "GAS",
                  label: "Gaz",
                  icon: FaGripfire,
                },
                {
                  type: "WATER",
                  label: "Woda",
                  icon: MdWaterDrop,
                },
              ] as const
            ).map(({ type, label, icon: Icon }) => (
              <div
                key={type}
                className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-5"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E2F0EB] text-[#287969]">
                    <Icon size={23} />
                  </div>

                  <div>
                    <p className="text-sm font-medium text-[#839087]">
                      {label}
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-[#19483D]">
                      {formatCurrency(currentMonthCosts?.byType[type])}
                    </p>
                  </div>
                </div>
              </div>
            ))}

            <div className="rounded-2xl border border-[#287969]/20 bg-[#E2F0EB] p-5">
              <p className="text-sm font-semibold text-[#287969]">
                Łączne koszty mediów
              </p>

              <p className="mt-2 text-2xl font-extrabold text-[#19483D]">
                {formatCurrency(totalMonthlyCost)}
              </p>

              <div className="mt-3 border-t border-[#287969]/15 pt-3">
                <p className="text-xs text-[#718078]">
                  W porównaniu z poprzednim miesiącem
                </p>

                <p className="mt-1 text-sm font-bold text-[#19483D]">
                  {costDifference === null
                    ? "Brak danych do porównania"
                    : `${costDifference > 0 ? "+" : ""}${formatCurrency(costDifference)}`}
                </p>
              </div>
            </div>
          </div>

          {currentMonthCosts && currentMonthCosts.missingMeters > 0 && (
            <p className="mt-3 rounded-xl bg-[#F5F6EE] p-3 text-sm text-[#839087]">
              Suma obejmuje wyłącznie liczniki, dla których dostępne są dane
              rozliczeniowe. Brakujące dane nie są uwzględniane w zestawieniu.
            </p>
          )}
        </section>
      )}

      {/* Wykres kosztów miesięcznych */}
      <section>
        <SectionHeading
          title="Analityka kosztów"
          description="Porównanie miesięcznych wydatków na media z ostatnich 12 miesięcy."
          icon={<MdBolt size={23} />}
        />

        <div className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-extrabold text-[#19483D]">
                Koszty miesięczne
              </h3>
              <p className="mt-1 text-sm text-[#839087]">
                Łączne wydatki na poszczególne media.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  {
                    type: "ELECTRICITY",
                    label: "Prąd",
                    color: "#287969",
                  },
                  {
                    type: "GAS",
                    label: "Gaz",
                    color: "#9BAF78",
                  },
                  {
                    type: "WATER",
                    label: "Woda",
                    color: "#7BA6A1",
                  },
                ] as const
              ).map((series) => (
                <button
                  key={series.type}
                  type="button"
                  aria-pressed={visibleCostSeries[series.type]}
                  onClick={() =>
                    setVisibleCostSeries((current) => ({
                      ...current,
                      [series.type]: !current[series.type],
                    }))
                  }
                  className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition ${
                    visibleCostSeries[series.type]
                      ? "border-[#DCE4D9] bg-[#F5F6EE] text-[#263C35]"
                      : "border-transparent bg-white text-[#A0AAA3] opacity-60"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: visibleCostSeries[series.type]
                        ? series.color
                        : "#C5CCC5",
                    }}
                  />
                  {series.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8">
            <div className="flex h-[230px] items-end gap-2 border-b border-[#DCE4D9] px-1 sm:gap-3">
              {monthlyChartData.map((item) => {
                const segments = [
                  {
                    value: item.electricity,
                    color: "#287969",
                    label: "Prąd",
                  },
                  {
                    value: item.gas,
                    color: "#9BAF78",
                    label: "Gaz",
                  },
                  {
                    value: item.water,
                    color: "#7BA6A1",
                    label: "Woda",
                  },
                ];

                return (
                  <div
                    key={`${item.year}-${item.month}`}
                    className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                    title={`${formatMonth(item.year, item.month)}: ${formatCurrency(item.total)}`}
                  >
                    <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden whitespace-nowrap rounded-lg bg-[#19483D] px-3 py-2 text-xs font-semibold text-white shadow-lg group-hover:block">
                      {formatMonth(item.year, item.month)}
                      <br />
                      Łącznie: {formatCurrency(item.total)}
                      {segments
                        .filter((segment) => segment.value > 0)
                        .map((segment) => (
                          <div key={segment.label}>
                            {segment.label}: {formatCurrency(segment.value)}
                          </div>
                        ))}
                    </div>

                    <div className="flex w-full max-w-12 flex-col justify-end overflow-hidden rounded-t-md transition-all">
                      {segments.map((segment) =>
                        segment.value > 0 ? (
                          <div
                            key={segment.label}
                            style={{
                              height: `${(segment.value / maxChartCost) * 180}px`,
                              backgroundColor: segment.color,
                            }}
                            className="w-full min-h-[2px] transition-all"
                          />
                        ) : null,
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex gap-2 px-1">
              {monthlyChartData.map((item) => (
                <div
                  key={`${item.year}-${item.month}`}
                  className="min-w-0 flex-1 text-center text-[10px] font-medium text-[#839087] sm:text-xs"
                >
                  {new Intl.DateTimeFormat("pl-PL", {
                    month: "short",
                  }).format(new Date(Date.UTC(item.year, item.month - 1, 1)))}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE4D9] pt-4">
            <p className="text-sm text-[#839087]">Suma widocznych mediów</p>

            <p className="text-xl font-extrabold text-[#19483D]">
              {formatCurrency(
                monthlyChartData.reduce((sum, item) => sum + item.total, 0),
              )}
            </p>
          </div>

          <p className="mt-3 text-xs leading-5 text-[#839087]">
            Wykres przedstawia dostępne dane. Brakujące odczyty nie są
            traktowane jako rzeczywiste zużycie zerowe. Koszty mają charakter
            szacunkowy.
          </p>
        </div>
      </section>

      {/* Ogrzewanie */}
      <section>
        <SectionHeading
          title="Ogrzewanie"
          description="Konfiguracja źródła danych dotyczących ogrzewania."
          icon={<MdThermostat size={23} />}
        />

        <IntegrationCard
          title="System ogrzewania"
          description="Dane o temperaturze i pracy kotła."
          source={configuration.heatingSource}
          icon={<MdThermostat size={28} />}
        />
      </section>

      {/* Fotowoltaika */}
      <section>
        <SectionHeading
          title="Fotowoltaika i energia"
          description="Konfiguracja źródła danych instalacji fotowoltaicznej."
          icon={<MdOutlineSolarPower size={23} />}
        />

        <IntegrationCard
          title="Instalacja fotowoltaiczna"
          description="Produkcja energii, pobór z sieci i oddawanie energii."
          source={configuration.solarSource}
          icon={<MdOutlineSolarPower size={28} />}
        />
      </section>

      {/* Liczniki */}
      <section>
        <SectionHeading
          title="Liczniki i koszty mediów"
          description="Odczyty, zużycie i orientacyjne koszty bieżącego okresu."
          icon={<MdWaterDrop size={23} />}
        />

        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[#839087]">Szacowany koszt łącznie</p>

          <p className="text-2xl font-extrabold text-[#19483D]">
            {formatCurrency(totalMonthlyCost)}
            <span className="ml-2 text-xs font-medium text-[#839087]">
              / miesiąc
            </span>
          </p>
        </div>

        {utilityCosts.length === 0 ? (
          <div className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-6 text-sm text-[#839087]">
            Brak aktywnych liczników.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            {utilityCosts.map((meter) => {
              const Icon = utilityIcons[meter.type];

              return (
                <article
                  key={meter.id}
                  className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 transition hover:border-[#B7CFC2]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E2F0EB] text-[#287969]">
                        <Icon size={25} />
                      </div>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#839087]">
                          {utilityLabels[meter.type]}
                        </p>

                        <h3 className="mt-1 font-bold text-[#19483D]">
                          {meter.name}
                        </h3>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditingMeterId(meter.id)}
                      aria-label={`Edytuj ustawienia licznika: ${meter.name}`}
                      title="Ustawienia licznika"
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#839087] transition hover:bg-[#E2F0EB] hover:text-[#287969]"
                    >
                      <MdSettings size={21} />
                    </button>
                  </div>

                  <div className="mt-5">
                    <p className="text-sm text-[#839087]">
                      Bieżący stan licznika
                    </p>

                    <p className="mt-1 text-3xl font-extrabold tracking-tight text-[#19483D]">
                      {meter.currentReading !== null
                        ? `${formatNumber(meter.currentReading, 3)} ${meter.unit}`
                        : "Brak odczytu"}
                    </p>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#F5F6EE] p-3">
                      <p className="text-xs text-[#839087]">
                        Od poprzedniego odczytu
                      </p>

                      <p className="mt-1 font-extrabold text-[#263C35]">
                        {meter.monthlyUsage !== null
                          ? `${formatNumber(meter.monthlyUsage, 3)} ${meter.unit}`
                          : "Brak danych"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F5F6EE] p-3">
                      <p className="text-xs text-[#839087]">
                        Koszt ostatniego okresu
                      </p>

                      <p className="mt-1 font-extrabold text-[#287969]">
                        {formatCurrency(meter.totalCost)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-[#DCE4D9] pt-4 text-sm">
                    <DetailRow
                      label="Poprzedni odczyt"
                      value={
                        meter.previousReading !== null
                          ? `${formatNumber(meter.previousReading, 3)} ${meter.unit}`
                          : "Brak danych"
                      }
                    />

                    <DetailRow
                      label="Koszt zmienny"
                      value={formatCurrency(meter.variableCost)}
                    />

                    <DetailRow
                      label="Opłaty stałe"
                      value={formatCurrency(meter.fixedMonthlyCost)}
                    />

                    <DetailRow
                      label="Data odczytu"
                      value={formatReadingDate(meter.lastReadingDate)}
                    />

                    <DetailRow
                      label="Rodzaj licznika"
                      value={meterKindLabels[meter.kind]}
                    />

                    {meter.operator && (
                      <DetailRow label="Operator" value={meter.operator} />
                    )}
                  </div>

                  <div className="mt-5 space-y-2">
                    <button
                      type="button"
                      onClick={() => setAddingReadingMeterId(meter.id)}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#287969] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#19483D]"
                    >
                      <MdAdd size={20} />
                      Dodaj odczyt
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHistory((current) => ({
                          ...current,
                          [meter.id]: !current[meter.id],
                        }))
                      }
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#DCE4D9] px-4 py-3 text-sm font-bold text-[#287969] transition hover:bg-[#E2F0EB]"
                    >
                      {expandedHistory[meter.id]
                        ? "Ukryj historię"
                        : "Historia odczytów"}

                      <span className="rounded-full bg-[#E2F0EB] px-2 py-0.5 text-xs">
                        {Math.min(meter.readings.length, 10)}
                      </span>

                      <span>{expandedHistory[meter.id] ? "−" : "+"}</span>
                    </button>
                  </div>

                  {expandedHistory[meter.id] && (
                    <div className="mt-4 border-t border-[#DCE4D9] pt-4">
                      <h4 className="mb-3 font-bold text-[#19483D]">
                        Historia odczytów
                      </h4>

                      {meter.readings.length === 0 ? (
                        <p className="rounded-xl bg-[#F5F6EE] p-4 text-sm text-[#839087]">
                          Nie dodano jeszcze żadnych odczytów.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {meter.readings.slice(0, 10).map((reading, index) => {
                            const olderReading = meter.readings[index + 1];

                            const usage = olderReading
                              ? reading.value - olderReading.value
                              : null;

                            return (
                              <div
                                key={reading.id}
                                className="rounded-xl bg-[#F5F6EE] p-3"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="text-xs font-medium text-[#839087]">
                                      {formatReadingDate(reading.readingDate)}
                                    </p>

                                    <p className="mt-1 font-extrabold text-[#19483D]">
                                      {formatNumber(reading.value, 3)}{" "}
                                      {meter.unit}
                                    </p>
                                  </div>

                                  <div className="text-right">
                                    <p className="text-xs text-[#839087]">
                                      Zużycie od poprzedniego odczytu
                                    </p>

                                    <p className="mt-1 text-sm font-bold text-[#287969]">
                                      {usage !== null
                                        ? `${formatNumber(usage, 3)} ${meter.unit}`
                                        : "—"}
                                    </p>
                                  </div>
                                </div>

                                {reading.note && (
                                  <div className="mt-3 border-t border-[#DCE4D9] pt-2">
                                    <p className="text-xs text-[#839087]">
                                      Notatka
                                    </p>

                                    <p className="mt-1 whitespace-pre-wrap text-sm text-[#263C35]">
                                      {reading.note}
                                    </p>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                          {meter.readings.length > 10 && (
                            <p className="pt-2 text-center text-xs text-[#839087]">
                              Wyświetlono 10 najnowszych odczytów. Starsze
                              odczyty są zachowane w historii rozliczeń.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <p className="mt-4 text-xs leading-5 text-[#839087]">
          Koszty mają charakter poglądowy. Nie uwzględniają wszystkich możliwych
          opłat taryfowych, dystrybucyjnych ani indywidualnych zasad rozliczania
          fotowoltaiki.
        </p>
      </section>

      {/* Rozliczenia miesięczne */}
      {utilityCosts.length > 0 && (
        <section>
          <SectionHeading
            title="Rozliczenia miesięczne"
            description="Zużycie i szacowane koszty mediów w ujęciu miesięcznym."
            icon={<MdOutlineElectricBolt size={23} />}
          />

          <div className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-extrabold text-[#19483D]">
                  Historia rozliczeń
                </h3>
                <p className="mt-1 text-sm text-[#839087]">
                  Wybierz licznik, aby zobaczyć jego miesięczne zestawienie.
                </p>
              </div>

              <select
                value={monthlyMeter?.id ?? ""}
                onChange={(event) =>
                  setSelectedMonthlyMeterId(event.target.value)
                }
                className="w-full cursor-pointer rounded-xl border border-[#DCE4D9] bg-[#FEFEFA] px-4 py-3 text-sm font-semibold text-[#19483D] outline-none focus:border-[#287969] sm:w-auto"
              >
                {utilityCosts.map((meter) => (
                  <option key={meter.id} value={meter.id}>
                    {meter.name}
                  </option>
                ))}
              </select>
            </div>

            {currentMonthSummary && (
              <div className="mt-5 rounded-2xl bg-[#F5F6EE] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold capitalize text-[#19483D]">
                    {formatMonth(
                      currentMonthSummary.year,
                      currentMonthSummary.month,
                    )}
                  </p>

                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#287969]">
                    {currentMonthSummary.isEstimated
                      ? "Dane szacowane"
                      : "Dane rzeczywiste"}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div>
                    <p className="text-xs text-[#839087]">Zużycie</p>
                    <p className="mt-1 text-lg font-extrabold text-[#19483D]">
                      {currentMonthSummary.usage !== null
                        ? `${formatNumber(currentMonthSummary.usage, 3)} ${monthlyMeter?.unit}`
                        : "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#839087]">Koszt zmienny</p>
                    <p className="mt-1 text-lg font-extrabold text-[#19483D]">
                      {formatCurrency(currentMonthSummary.variableCost)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#839087]">Opłaty stałe</p>
                    <p className="mt-1 text-lg font-extrabold text-[#19483D]">
                      {formatCurrency(currentMonthSummary.fixedCost)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#839087]">Koszt całkowity</p>
                    <p className="mt-1 text-lg font-extrabold text-[#287969]">
                      {formatCurrency(currentMonthSummary.totalCost)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6">
              <h4 className="mb-3 font-bold text-[#19483D]">
                Historia miesięczna
              </h4>

              {monthlyHistory.length === 0 ? (
                <p className="rounded-xl bg-[#F5F6EE] p-4 text-sm text-[#839087]">
                  Brak danych do rozliczenia.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-sm">
                    <thead>
                      <tr className="border-b border-[#DCE4D9] text-left text-xs text-[#839087]">
                        <th className="px-3 py-3 font-semibold">Miesiąc</th>
                        <th className="px-3 py-3 text-right font-semibold">
                          Zużycie
                        </th>
                        <th className="px-3 py-3 text-right font-semibold">
                          Koszt zmienny
                        </th>
                        <th className="px-3 py-3 text-right font-semibold">
                          Opłaty stałe
                        </th>
                        <th className="px-3 py-3 text-right font-semibold">
                          Razem
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {[...monthlyHistory].reverse().map((item) => (
                        <tr
                          key={`${item.year}-${item.month}`}
                          className="border-b border-[#EDF0E9] last:border-0"
                        >
                          <td className="px-3 py-4">
                            <div className="font-semibold capitalize text-[#263C35]">
                              {formatMonth(item.year, item.month)}
                            </div>

                            {item.isEstimated && (
                              <span className="mt-1 inline-block text-xs text-[#B18A43]">
                                Szacowane
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-4 text-right font-semibold text-[#263C35]">
                            {item.usage !== null
                              ? `${formatNumber(item.usage, 3)} ${monthlyMeter?.unit}`
                              : "—"}
                          </td>

                          <td className="px-3 py-4 text-right text-[#263C35]">
                            {formatCurrency(item.variableCost)}
                          </td>

                          <td className="px-3 py-4 text-right text-[#263C35]">
                            {formatCurrency(item.fixedCost)}
                          </td>

                          <td className="px-3 py-4 text-right font-bold text-[#287969]">
                            {formatCurrency(item.totalCost)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <p className="mt-4 text-xs leading-5 text-[#839087]">
              Wartości miesięczne mogą być szacowane na podstawie interpolacji
              odczytów. Nie stanowią oficjalnego rozliczenia dostawcy mediów.
            </p>
          </div>
        </section>
      )}

      {/* Konfiguracja integracji */}
      <section className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-extrabold text-[#19483D]">
              Konfiguracja integracji
            </h2>

            <p className="mt-1 text-sm text-[#839087]">
              Wybierz źródła danych dla instalacji w swoim domu.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowConfiguration(true)}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#DCE4D9] px-4 py-3 text-sm font-bold text-[#287969] transition hover:bg-[#E2F0EB]"
          >
            <MdSettings size={19} />
            Ustawienia integracji
          </button>
        </div>
      </section>

      {/* Modale */}
      {editingMeter && (
        <MeterSettingsModal
          meter={editingMeter}
          onClose={() => setEditingMeterId(null)}
          onSuccess={() => {
            setEditingMeterId(null);
            router.refresh();
          }}
        />
      )}

      {addingReadingMeter && (
        <AddReadingModal
          meter={addingReadingMeter}
          onClose={() => setAddingReadingMeterId(null)}
          onSuccess={() => {
            setAddingReadingMeterId(null);
            router.refresh();
          }}
        />
      )}

      {showConfiguration && (
        <EnergyConfigurationModal
          configuration={configuration}
          onClose={() => setShowConfiguration(false)}
          onSuccess={() => {
            setShowConfiguration(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------- */
/* KOMPONENTY POMOCNICZE                              */
/* -------------------------------------------------- */

function SectionHeading({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E2F0EB] text-[#287969]">
        {icon}
      </div>

      <div>
        <h2 className="text-xl font-extrabold text-[#19483D]">{title}</h2>

        <p className="mt-1 text-sm text-[#839087]">{description}</p>
      </div>
    </div>
  );
}

function IntegrationCard({
  title,
  description,
  source,
  icon,
}: {
  title: string;
  description: string;
  source: EnergyIntegrationSource;
  icon: ReactNode;
}) {
  const isConfigured = source !== "NONE";

  return (
    <div className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#E2F0EB] text-[#287969]">
            {icon}
          </div>

          <div>
            <h3 className="font-extrabold text-[#19483D]">{title}</h3>

            <p className="mt-1 text-sm text-[#839087]">{description}</p>
          </div>
        </div>

        <span
          className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-2 text-xs font-bold ${
            isConfigured
              ? "bg-[#E2F0EB] text-[#287969]"
              : "bg-[#F5F6EE] text-[#839087]"
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-current" />
          {isConfigured ? "Źródło wybrane" : "Nie skonfigurowano"}
        </span>
      </div>

      <div className="mt-5 rounded-xl bg-[#F5F6EE] p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#839087]">
          Źródło danych
        </p>

        <p className="mt-1 font-bold text-[#19483D]">{sourceLabels[source]}</p>

        <p className="mt-2 text-sm leading-6 text-[#839087]">
          {source === "NONE"
            ? "Nie wybrano źródła danych. Moduł nie wyświetla obecnie pomiarów tej instalacji."
            : source === "HOME_ASSISTANT"
              ? "Wybrano Home Assistant. Dane pomiarowe pojawią się po skonfigurowaniu integracji."
              : "Wybrano API dostawcy. Dane pomiarowe pojawią się po skonfigurowaniu połączenia."}
        </p>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-[#839087]">{label}</span>
      <span className="text-right font-semibold text-[#263C35]">{value}</span>
    </div>
  );
}

/* -------------------------------------------------- */
/* MODAL USTAWIEŃ LICZNIKA                            */
/* -------------------------------------------------- */

function MeterSettingsModal({
  meter,
  onClose,
  onSuccess,
}: {
  meter: UtilityMeterSummary;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [name, setName] = useState(meter.name);
  const [kind, setKind] = useState<MeterKind>(meter.kind);
  const [operator, setOperator] = useState(meter.operator ?? "");
  const [unitPrice, setUnitPrice] = useState(String(meter.unitPrice));
  const [fixedMonthlyCost, setFixedMonthlyCost] = useState(
    String(meter.fixedMonthlyCost),
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const price = Number(unitPrice.replace(",", "."));
    const fixed = Number(fixedMonthlyCost.replace(",", "."));

    if (
      name.trim().length < 2 ||
      !Number.isFinite(price) ||
      !Number.isFinite(fixed) ||
      price < 0 ||
      fixed < 0
    ) {
      toast.error("Sprawdź poprawność wprowadzonych danych.");
      return;
    }

    setSaving(true);

    try {
      const result = await updateMeterSettings({
        meterId: meter.id,
        name: name.trim(),
        kind,
        operator: operator.trim(),
        unitPrice: price,
        fixedMonthlyCost: fixed,
      });

      if (!result.success) {
        toast.error(result.error ?? "Nie udało się zapisać ustawień.");
        return;
      }

      toast.success("Ustawienia licznika zostały zapisane.");
      onSuccess();
    } catch {
      toast.error("Wystąpił błąd podczas zapisywania ustawień.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalWrapper onClose={onClose} title="Ustawienia licznika">
      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <label className="text-sm font-medium text-[#718078]">
            Nazwa licznika
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputClass}
            />
          </label>
        </div>

        <div>
          <label className="text-sm font-medium text-[#718078]">
            Rodzaj licznika
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value as MeterKind)}
              className={inputClass}
            >
              {Object.entries(meterKindLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <label className="text-sm font-medium text-[#718078]">
            Operator / dostawca
            <input
              type="text"
              maxLength={100}
              value={operator}
              onChange={(event) => setOperator(event.target.value)}
              placeholder="Np. Tauron"
              className={inputClass}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-[#718078]">
            Cena za jednostkę (zł/{meter.unit})
            <input
              type="number"
              min="0"
              step="any"
              required
              value={unitPrice}
              onChange={(event) => setUnitPrice(event.target.value)}
              className={inputClass}
            />
          </label>

          <label className="text-sm font-medium text-[#718078]">
            Opłaty stałe (zł/mies.)
            <input
              type="number"
              min="0"
              step="any"
              required
              value={fixedMonthlyCost}
              onChange={(event) => setFixedMonthlyCost(event.target.value)}
              className={inputClass}
            />
          </label>
        </div>

        <div className="rounded-xl bg-[#F5F6EE] p-4">
          <p className="text-sm text-[#839087]">Aktualny odczyt</p>

          <p className="mt-1 text-xl font-extrabold text-[#19483D]">
            {meter.currentReading !== null
              ? `${formatNumber(meter.currentReading, 3)} ${meter.unit}`
              : "Brak odczytu"}
          </p>

          <p className="mt-2 text-xs text-[#839087]">
            Odczyty dodaje się osobno, za pomocą przycisku „Dodaj odczyt”.
          </p>
        </div>

        <ModalActions
          onClose={onClose}
          saving={saving}
          submitLabel="Zapisz ustawienia"
        />
      </form>
    </ModalWrapper>
  );
}

/* -------------------------------------------------- */
/* MODAL DODAWANIA ODCZYTU                            */
/* -------------------------------------------------- */

function AddReadingModal({
  meter,
  onClose,
  onSuccess,
}: {
  meter: UtilityMeterSummary;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [value, setValue] = useState("");
  const [readingDate, setReadingDate] = useState(getLocalDateString());
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const numericValue = Number(value.replace(",", "."));

  const valid =
    value.trim() !== "" &&
    Number.isFinite(numericValue) &&
    numericValue >= 0 &&
    readingDate !== "" &&
    note.length <= 500;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!valid) {
      toast.error("Sprawdź poprawność odczytu.");
      return;
    }

    setSaving(true);

    try {
      const result = await addMeterReading({
        meterId: meter.id,
        value: numericValue,
        readingDate,
        note: note.trim(),
      });

      if (!result.success) {
        toast.error(result.error ?? "Nie udało się zapisać odczytu.");
        return;
      }

      toast.success("Odczyt został zapisany.");
      onSuccess();
    } catch {
      toast.error("Wystąpił błąd podczas zapisywania odczytu.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalWrapper onClose={onClose} title="Nowy odczyt licznika">
      <div className="mt-3 rounded-xl bg-[#F5F6EE] p-4">
        <p className="text-xs font-semibold uppercase text-[#839087]">
          Licznik
        </p>

        <p className="mt-1 font-bold text-[#19483D]">{meter.name}</p>

        <p className="mt-1 text-sm text-[#839087]">
          Poprzedni odczyt:{" "}
          {meter.currentReading !== null
            ? `${formatNumber(meter.currentReading, 3)} ${meter.unit}`
            : "Brak danych"}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        <label className="block text-sm font-medium text-[#718078]">
          Nowy stan licznika ({meter.unit})
          <input
            type="number"
            min="0"
            step="any"
            required
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Wprowadź wskazanie licznika"
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium text-[#718078]">
          Data odczytu
          <input
            type="date"
            required
            value={readingDate}
            max={getLocalDateString()}
            onChange={(event) => setReadingDate(event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium text-[#718078]">
          Notatka (opcjonalnie)
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Dodatkowe informacje..."
            className={inputClass}
          />
        </label>

        {meter.currentReading !== null &&
          value.trim() !== "" &&
          Number.isFinite(numericValue) &&
          numericValue < meter.currentReading && (
            <p className="text-sm text-[#B34D3D]">
              Nowy odczyt nie może być mniejszy od poprzedniego.
            </p>
          )}

        <ModalActions
          onClose={onClose}
          saving={saving}
          submitLabel="Zapisz odczyt"
          disabled={!valid}
        />
      </form>
    </ModalWrapper>
  );
}

/* -------------------------------------------------- */
/* MODAL KONFIGURACJI INTEGRACJI                      */
/* -------------------------------------------------- */

function EnergyConfigurationModal({
  configuration,
  onClose,
  onSuccess,
}: {
  configuration: EnergyConfiguration;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [solarSource, setSolarSource] = useState<EnergyIntegrationSource>(
    configuration.solarSource,
  );

  const [heatingSource, setHeatingSource] = useState<EnergyIntegrationSource>(
    configuration.heatingSource,
  );

  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);

    try {
      const result = await updateEnergyConfiguration({
        solarSource,
        heatingSource,
      });

      if (!result.success) {
        toast.error(result.error ?? "Nie udało się zapisać konfiguracji.");
        return;
      }

      toast.success("Konfiguracja została zapisana.");
      onSuccess();
    } catch {
      toast.error("Wystąpił błąd podczas zapisywania konfiguracji.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalWrapper onClose={onClose} title="Konfiguracja integracji">
      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <label className="block text-sm font-medium text-[#718078]">
          Źródło danych fotowoltaiki
          <select
            value={solarSource}
            onChange={(event) =>
              setSolarSource(event.target.value as EnergyIntegrationSource)
            }
            className={inputClass}
          >
            {Object.entries(sourceLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-medium text-[#718078]">
          Źródło danych ogrzewania
          <select
            value={heatingSource}
            onChange={(event) =>
              setHeatingSource(event.target.value as EnergyIntegrationSource)
            }
            className={inputClass}
          >
            {Object.entries(sourceLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <div className="rounded-xl bg-[#F5F6EE] p-4 text-sm leading-6 text-[#839087]">
          Wybór źródła określa sposób pozyskiwania danych. Samo wybranie Home
          Assistant lub API dostawcy nie uruchamia jeszcze integracji.
        </div>

        <ModalActions
          onClose={onClose}
          saving={saving}
          submitLabel="Zapisz konfigurację"
        />
      </form>
    </ModalWrapper>
  );
}

/* -------------------------------------------------- */
/* WSPÓLNY MODAL                                      */
/* -------------------------------------------------- */

function ModalWrapper({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-[#19483D]/35 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 shadow-xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#287969]">
              Energia i media
            </p>

            <h2 className="mt-1 text-2xl font-extrabold text-[#19483D]">
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#839087] transition hover:bg-[#F5F6EE] hover:text-[#19483D]"
          >
            <MdClose size={22} />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

function ModalActions({
  onClose,
  saving,
  submitLabel,
  disabled = false,
}: {
  onClose: () => void;
  saving: boolean;
  submitLabel: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onClose}
        disabled={saving}
        className="cursor-pointer rounded-xl border border-[#DCE4D9] px-5 py-3 text-sm font-bold text-[#718078] transition hover:bg-[#F5F6EE] disabled:cursor-not-allowed disabled:opacity-50"
      >
        Anuluj
      </button>

      <button
        type="submit"
        disabled={saving || disabled}
        className="cursor-pointer rounded-xl bg-[#287969] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#19483D] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? "Zapisywanie..." : submitLabel}
      </button>
    </div>
  );
}
