import Link from "next/link";
import {
  MdAccessTime,
  MdInfoOutline,
  MdOutlineDevicesOther,
  MdOutlineSolarPower,
  MdThermostat,
} from "react-icons/md";
import { getEnergyDeviceDashboard } from "@/app/(app)/energia/actions";

type DashboardResult = Awaited<ReturnType<typeof getEnergyDeviceDashboard>>;

type Props = {
  category: "SOLAR" | "HEATING";
  data: DashboardResult;
};

function formatValue(value: number) {
  return new Intl.NumberFormat("pl-PL", {
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function EnergyDeviceDashboard({ category, data }: Props) {
  const isSolar = category === "SOLAR";

  const title = isSolar ? "Fotowoltaika" : "Ogrzewanie";
  const description = isSolar
    ? "Monitoruj produkcję energii i aktualną moc instalacji."
    : "Monitoruj parametry pracy instalacji grzewczej.";

  const Icon = isSolar ? MdOutlineSolarPower : MdThermostat;

  if (!data.success) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {data.error || "Nie udało się pobrać danych."}
      </div>
    );
  }

  const latestMeasurement = (data.metrics ?? [])
    .filter((metric) => metric.recordedAt)
    .map((metric) => metric.recordedAt as string)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
  return (
    <div className="space-y-6 py-5 px-2 xl:py-0 xl:px-0">
      {/* Nagłówek */}
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#E2F0EB] text-[var(--greenText)]">
          <Icon size={30} />
        </div>

        <div>
          <h1 className="text-2xl font-bold text-[#19483D]">{title}</h1>
          <p className="mt-1 text-sm text-[#718078]">{description}</p>
        </div>
      </div>

      {/* Brak integracji */}
      {data.source === "NONE" && (
        <div className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-6">
          <div className="flex items-start gap-3">
            <MdInfoOutline
              size={24}
              className="mt-0.5 shrink-0 text-[#718078]"
            />

            <div>
              <h2 className="font-semibold text-[#19483D]">
                Brak skonfigurowanej integracji
              </h2>

              <p className="mt-1 text-sm text-[#718078]">
                {isSolar
                  ? "Nie skonfigurowano jeszcze instalacji fotowoltaicznej."
                  : "Nie skonfigurowano jeszcze integracji z systemem ogrzewania."}
              </p>

              <Link
                href="/energia/integracje"
                className="mt-4 inline-flex cursor-pointer items-center rounded-xl bg-[var(--greenText)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#205F53]"
              >
                Przejdź do integracji
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Home Assistant */}
      {data.source === "HOME_ASSISTANT" && (
        <>
          <div className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#718078]">
                  Źródło danych
                </p>
                <p className="mt-1 font-semibold text-[#19483D]">
                  Home Assistant
                </p>
              </div>

              <span className="rounded-full bg-[#E2F0EB] px-3 py-1.5 text-xs font-semibold text-[var(--greenText)]">
                Integracja wybrana
              </span>
            </div>

            {data.device ? (
              <div className="mt-5 flex items-center gap-3 border-t border-[#E8EDE6] pt-5">
                <MdOutlineDevicesOther
                  size={24}
                  className="text-[var(--greenText)]"
                />

                <div>
                  <p className="font-semibold text-[#19483D]">
                    {data.device.name}
                  </p>
                  <p className="text-sm text-[#718078]">
                    {[data.device.manufacturer, data.device.model]
                      .filter(Boolean)
                      .join(" · ") || "Brak dodatkowych informacji"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 border-t border-[#E8EDE6] pt-4">
                <p className="text-sm text-[#718078]">
                  Nie dodano jeszcze urządzenia dla tej kategorii.
                </p>
              </div>
            )}
          </div>

          {/* Pomiary */}
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-center xl:justify-between gap-2">
              <h2 className="text-lg font-bold text-[#19483D]">
                Parametry urządzenia
              </h2>

              {latestMeasurement && (
                <div className="flex items-center gap-1.5 text-xs text-[#718078]">
                  <MdAccessTime size={16} />
                  Ostatni pomiar: {formatDate(latestMeasurement)}
                </div>
              )}
            </div>

            {data.metrics.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.metrics.map((metric) => (
                  <div
                    key={metric.key}
                    className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-5"
                  >
                    <p className="text-sm font-medium text-[#718078]">
                      {metric.label}
                    </p>

                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-[#19483D]">
                        {metric.value !== null
                          ? formatValue(metric.value)
                          : "—"}
                      </span>

                      <span className="text-sm font-medium text-[#718078]">
                        {metric.unit}
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-[#94A19A]">
                      {metric.description}
                    </p>

                    {metric.recordedAt && (
                      <p className="mt-3 border-t border-[#E8EDE6] pt-3 text-xs text-[#718078]">
                        Odczyt: {formatDate(metric.recordedAt)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#C9D7CC] bg-[#FEFEFA] p-8 text-center">
                <p className="font-medium text-[#19483D]">
                  Brak zdefiniowanych parametrów
                </p>
              </div>
            )}

            {!data.device && (
              <Link
                href="/energia/integracje"
                className="mt-5 inline-flex cursor-pointer items-center rounded-xl bg-[var(--greenText)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#205F53]"
              >
                Skonfiguruj urządzenie
              </Link>
            )}

            {data.device && (
              <Link
                href="/energia/integracje"
                className="mt-5 inline-flex cursor-pointer items-center rounded-xl border border-[#DCE4D9] px-4 py-2.5 text-sm font-semibold text-[var(--greenText)] transition hover:bg-[#E2F0EB]"
              >
                Zarządzaj integracją
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}
