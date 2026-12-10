"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  MdAdd,
  MdCheckCircle,
  MdCloudSync,
  MdContentCopy,
  MdEdit,
  MdLink,
  MdRefresh,
  MdSave,
  MdSensors,
  MdSettings,
  MdToggleOff,
  MdToggleOn,
  MdWarning,
} from "react-icons/md";
import toast from "react-hot-toast";

import {
  createEnergyDevice,
  deleteEnergyEntityMapping,
  generateHomeAssistantConnectionToken,
  getEnergyDevices,
  getEnergyEntityMappings,
  getHomeAssistantConnectionStatus,
  saveEnergyEntityMapping,
  setEnergyDeviceActive,
  updateEnergyDevice,
} from "@/app/(app)/energia/actions";

type DeviceCategory = "SOLAR" | "HEATING";

type EnergyDevice = {
  id: string;
  category: DeviceCategory;
  name: string;
  manufacturer: string | null;
  model: string | null;
  isActive: boolean;
  mappingsCount: number;
  measurementsCount: number;
  createdAt: string;
  updatedAt: string;
};

type EnergyMetric = {
  key: string;
  category: DeviceCategory;
  label: string;
  description: string;
  unit: string;
};

type EnergyMapping = {
  id: string;
  metricKey: string;
  entityId: string;
  unit: string;
};

type ConnectionStatus = {
  success: boolean;
  connected?: boolean;
  lastSeenAt?: string | null;
  createdAt?: string | null;
  error?: string;
};

type DevicesResult = {
  success: boolean;
  devices?: EnergyDevice[];
  error?: string;
};

type MappingsResult = {
  success: boolean;
  metrics?: EnergyMetric[];
  mappings?: EnergyMapping[];
  error?: string;
};

const categoryLabels: Record<DeviceCategory, string> = {
  SOLAR: "Fotowoltaika",
  HEATING: "Ogrzewanie",
};

const inputClass =
  "mt-2 w-full rounded-xl border border-[#DCE4D9] bg-[#FEFEFA] px-4 py-3 text-sm text-[#263C35] outline-none transition focus:border-[var(--greenText)] focus:ring-2 focus:ring-[var(--greenText)]/10";

function formatDate(value: string | null | undefined) {
  if (!value) return "Jeszcze nie przesłano danych";

  return new Intl.DateTimeFormat("pl-PL", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function EnergyIntegrations() {
  const router = useRouter();

  const [connection, setConnection] = useState<ConnectionStatus | null>(null);
  const [devices, setDevices] = useState<EnergyDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [token, setToken] = useState<string | null>(null);
  const [generatingToken, setGeneratingToken] = useState(false);

  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);

  const [addingCategory, setAddingCategory] = useState<DeviceCategory | null>(
    null,
  );

  const [editingDevice, setEditingDevice] = useState<EnergyDevice | null>(null);

  const [savingDevice, setSavingDevice] = useState(false);
  const [changingDeviceId, setChangingDeviceId] = useState<string | null>(null);

  const selectedDevice =
    devices.find((device) => device.id === selectedDeviceId) ?? null;

  const loadData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);

    try {
      const [connectionResult, devicesResult] = await Promise.all([
        getHomeAssistantConnectionStatus(),
        getEnergyDevices(),
      ]);

      if (!connectionResult.success) {
        toast.error(
          connectionResult.error ?? "Nie udało się pobrać statusu HA.",
        );
      } else {
        setConnection(connectionResult);
      }

      if (!devicesResult.success) {
        toast.error(devicesResult.error ?? "Nie udało się pobrać urządzeń.");
      } else {
        setDevices(devicesResult.devices ?? []);
      }
    } catch {
      toast.error("Nie udało się pobrać danych integracji.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const deviceCategories = useMemo(
    () => ({
      SOLAR: devices.find((device) => device.category === "SOLAR"),
      HEATING: devices.find((device) => device.category === "HEATING"),
    }),
    [devices],
  );

  async function handleGenerateToken() {
    const confirmed =
      !connection?.connected ||
      window.confirm(
        "Wygenerowanie nowego tokenu unieważni poprzedni. Home Assistant będzie wymagał aktualizacji konfiguracji. Kontynuować?",
      );

    if (!confirmed) return;

    setGeneratingToken(true);

    try {
      const result = await generateHomeAssistantConnectionToken();

      if (!result.success || !result.token) {
        toast.error(result.error ?? "Nie udało się wygenerować tokenu.");
        return;
      }

      setToken(result.token);
      toast.success("Wygenerowano nowy token.");
      await loadData();
      router.refresh();
    } catch {
      toast.error("Wystąpił błąd podczas generowania tokenu.");
    } finally {
      setGeneratingToken(false);
    }
  }

  async function handleCopyToken() {
    if (!token) return;

    try {
      await navigator.clipboard.writeText(token);
      toast.success("Token skopiowany do schowka.");
    } catch {
      toast.error("Nie udało się skopiować tokenu.");
    }
  }

  async function handleDeviceSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const name = String(formData.get("name") ?? "").trim();
    const manufacturer = String(formData.get("manufacturer") ?? "").trim();
    const model = String(formData.get("model") ?? "").trim();

    if (name.length < 2) {
      toast.error("Nazwa urządzenia musi mieć co najmniej 2 znaki.");
      return;
    }

    setSavingDevice(true);

    try {
      const result = editingDevice
        ? await updateEnergyDevice({
            deviceId: editingDevice.id,
            name,
            manufacturer,
            model,
          })
        : addingCategory
          ? await createEnergyDevice({
              category: addingCategory,
              name,
              manufacturer,
              model,
            })
          : null;

      if (!result?.success) {
        toast.error(result?.error ?? "Nie udało się zapisać urządzenia.");
        return;
      }

      toast.success(
        editingDevice ? "Zaktualizowano urządzenie." : "Dodano urządzenie.",
      );

      setEditingDevice(null);
      setAddingCategory(null);

      await loadData();
      router.refresh();
    } catch {
      toast.error("Wystąpił błąd podczas zapisywania urządzenia.");
    } finally {
      setSavingDevice(false);
    }
  }

  async function handleToggleDevice(device: EnergyDevice) {
    const nextActive = !device.isActive;

    setChangingDeviceId(device.id);

    try {
      const result = await setEnergyDeviceActive(device.id, nextActive);

      if (!result.success) {
        toast.error(result.error ?? "Nie udało się zmienić statusu.");
        return;
      }

      toast.success(
        nextActive ? "Urządzenie aktywowane." : "Urządzenie wyłączone.",
      );

      await loadData();
      router.refresh();
    } catch {
      toast.error("Nie udało się zmienić statusu urządzenia.");
    } finally {
      setChangingDeviceId(null);
    }
  }

  if (loading) {
    return (
      <section className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-6">
        <p className="text-sm text-[#839087]">
          Ładowanie konfiguracji Home Assistant...
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-5 ">
      {/* Połączenie Home Assistant */}
      <div className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E2F0EB] text-[var(--greenText)]">
              <MdCloudSync size={26} />
            </div>

            <div>
              <h3 className="font-extrabold text-[#19483D]">
                Połączenie Home Assistant
              </h3>

              <p className="mt-1 text-sm leading-6 text-[#839087]">
                Jedno bezpieczne połączenie dla wszystkich urządzeń
                energetycznych w gospodarstwie.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#DCE4D9] px-4 py-2.5 text-sm font-bold text-[var(--greenText)] transition hover:bg-[#E2F0EB] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MdRefresh size={18} className={refreshing ? "animate-spin" : ""} />
            Odśwież
          </button>
        </div>

        <div className="mt-5 rounded-xl bg-[#F5F6EE] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#839087]">
                Status konfiguracji
              </p>

              <div className="mt-2 flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    connection?.connected
                      ? "bg-[var(--greenText)]"
                      : "bg-[#B7BDB7]"
                  }`}
                />

                <span className="font-bold text-[#19483D]">
                  {connection?.connected
                    ? "Token aktywny"
                    : "Brak aktywnego połączenia"}
                </span>
              </div>
            </div>

            {connection?.connected && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E2F0EB] px-3 py-1.5 text-xs font-bold text-[var(--greenText)]">
                <MdCheckCircle size={16} />
                Skonfigurowano
              </span>
            )}
          </div>

          <div className="mt-4 border-t border-[#DCE4D9] pt-3">
            <p className="text-xs text-[#839087]">
              Ostatni kontakt z Home Assistant
            </p>

            <p className="mt-1 text-sm font-semibold text-[#263C35]">
              {formatDate(connection?.lastSeenAt)}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-[#19483D]">Token dostępu</p>

            <p className="mt-1 text-xs leading-5 text-[#839087]">
              Token jest przechowywany w bazie wyłącznie w postaci skrótu.
              Możesz go zobaczyć tylko bezpośrednio po wygenerowaniu.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerateToken}
            disabled={generatingToken}
            className="flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--greenText)] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#19483D] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MdRefresh size={19} />
            {generatingToken
              ? "Generowanie..."
              : connection?.connected
                ? "Rotuj token"
                : "Wygeneruj token"}
          </button>
        </div>

        {token && (
          <div className="mt-5 rounded-xl border border-[#B7CFC2] bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--greenText)]">
              <MdCheckCircle size={19} />
              Nowy token — skopiuj go teraz
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                readOnly
                value={token}
                className="min-w-0 flex-1 rounded-xl border border-[#DCE4D9] bg-[#F5F6EE] px-3 py-3 font-mono text-xs text-[#263C35]"
              />

              <button
                type="button"
                onClick={handleCopyToken}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--greenText)] px-4 py-3 text-sm font-bold text-white hover:bg-[#19483D]"
              >
                <MdContentCopy size={18} />
                Kopiuj
              </button>
            </div>

            <p className="mt-3 text-xs leading-5 text-[#839087]">
              Po opuszczeniu tej strony token nie będzie już dostępny do
              odczytu. Zapisz go w bezpiecznym miejscu przed zamknięciem tego
              widoku.
            </p>
          </div>
        )}

        <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#E8E2CD] bg-[#FBF8EE] p-4">
          <MdWarning className="mt-0.5 shrink-0 text-[#B18A43]" size={20} />

          <p className="text-xs leading-5 text-[#83754F]">
            Sam aktywny token nie oznacza jeszcze, że Home Assistant przesyła
            pomiary. Rzeczywisty status komunikacji będzie potwierdzany przez
            datę ostatniego kontaktu.
          </p>
        </div>
      </div>

      {/* Urządzenia */}
      <div className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between ">
          <div>
            <h3 className="font-extrabold text-[#19483D]">
              Urządzenia energetyczne
            </h3>

            <p className="mt-1 text-sm text-[#839087]">
              Maksymalnie jedno urządzenie fotowoltaiczne i jedno urządzenie
              ogrzewania.
            </p>
          </div>

          <MdSensors
            size={25}
            className="text-[var(--greenText)] hidden xl:block"
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {(["SOLAR", "HEATING"] as DeviceCategory[]).map((category) => {
            const device = deviceCategories[category];

            return (
              <div
                key={category}
                className="rounded-xl border border-[#DCE4D9] bg-white p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-[#19483D]">
                    {categoryLabels[category]}
                  </h4>

                  {device ? (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        device.isActive
                          ? "bg-[#E2F0EB] text-[var(--greenText)]"
                          : "bg-[#F5F6EE] text-[#839087]"
                      }`}
                    >
                      {device.isActive ? "Aktywne" : "Nieaktywne"}
                    </span>
                  ) : null}
                </div>

                {device ? (
                  <>
                    <div className="mt-4">
                      <p className="font-bold text-[#263C35]">{device.name}</p>

                      <p className="mt-1 text-sm text-[#839087]">
                        {[device.manufacturer, device.model]
                          .filter(Boolean)
                          .join(" · ") || "Nie podano producenta ani modelu"}
                      </p>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-lg bg-[#F5F6EE] p-3">
                        <p className="text-xs text-[#839087]">Mapowania</p>
                        <p className="mt-1 font-extrabold text-[#19483D]">
                          {device.mappingsCount}
                        </p>
                      </div>

                      <div className="rounded-lg bg-[#F5F6EE] p-3">
                        <p className="text-xs text-[#839087]">Pomiary</p>
                        <p className="mt-1 font-extrabold text-[#19483D]">
                          {device.measurementsCount}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedDeviceId(device.id)}
                        className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--greenText)] px-3 py-2.5 text-sm font-bold text-white hover:bg-[#19483D]"
                      >
                        <MdLink size={18} />
                        Mapuj encje
                      </button>

                      <button
                        type="button"
                        onClick={() => setEditingDevice(device)}
                        aria-label="Edytuj urządzenie"
                        className="flex cursor-pointer items-center justify-center rounded-lg border border-[#DCE4D9] px-3 py-2.5 text-[var(--greenText)] hover:bg-[#E2F0EB]"
                      >
                        <MdEdit size={19} />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleDevice(device)}
                        disabled={changingDeviceId === device.id}
                        aria-label={
                          device.isActive
                            ? "Wyłącz urządzenie"
                            : "Aktywuj urządzenie"
                        }
                        className="flex cursor-pointer items-center justify-center rounded-lg border border-[#DCE4D9] px-3 py-2.5 text-[var(--greenText)] hover:bg-[#E2F0EB] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {device.isActive ? (
                          <MdToggleOn size={21} />
                        ) : (
                          <MdToggleOff size={21} />
                        )}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-3 text-sm leading-6 text-[#839087]">
                      Nie dodano jeszcze urządzenia tej kategorii.
                    </p>

                    <button
                      type="button"
                      onClick={() => setAddingCategory(category)}
                      className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#B7CFC2] px-3 py-3 text-sm font-bold text-[var(--greenText)] transition hover:bg-[#E2F0EB]"
                    >
                      <MdAdd size={19} />
                      Dodaj urządzenie
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Formularz urządzenia */}
      {(addingCategory || editingDevice) && (
        <DeviceForm
          category={addingCategory ?? editingDevice!.category}
          device={editingDevice}
          saving={savingDevice}
          onClose={() => {
            setAddingCategory(null);
            setEditingDevice(null);
          }}
          onSubmit={handleDeviceSubmit}
        />
      )}

      {/* Mapowanie encji */}
      {selectedDevice && (
        <EnergyMappingPanel
          device={selectedDevice}
          onClose={() => setSelectedDeviceId(null)}
        />
      )}
    </section>
  );
}

function DeviceForm({
  category,
  device,
  saving,
  onClose,
  onSubmit,
}: {
  category: DeviceCategory;
  device: EnergyDevice | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="rounded-2xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-extrabold text-[#19483D]">
            {device ? "Edytuj urządzenie" : "Dodaj urządzenie"}
          </h3>

          <p className="mt-1 text-sm text-[#839087]">
            {categoryLabels[category]}
          </p>
        </div>

        <MdSettings size={23} className="text-[var(--greenText)]" />
      </div>

      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        <label className="block text-sm font-medium text-[#718078]">
          Nazwa urządzenia
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            defaultValue={device?.name ?? ""}
            placeholder={
              category === "SOLAR"
                ? "Np. Instalacja fotowoltaiczna"
                : "Np. Kocioł gazowy"
            }
            className={inputClass}
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-[#718078]">
            Producent
            <input
              name="manufacturer"
              maxLength={80}
              defaultValue={device?.manufacturer ?? ""}
              placeholder="Np. Viessmann"
              className={inputClass}
            />
          </label>

          <label className="block text-sm font-medium text-[#718078]">
            Model
            <input
              name="model"
              maxLength={80}
              defaultValue={device?.model ?? ""}
              placeholder="Np. Vitodens 050"
              className={inputClass}
            />
          </label>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="cursor-pointer rounded-xl border border-[#DCE4D9] px-5 py-3 text-sm font-bold text-[#718078] hover:bg-[#F5F6EE] disabled:cursor-not-allowed"
          >
            Anuluj
          </button>

          <button
            type="submit"
            disabled={saving}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--greenText)] px-5 py-3 text-sm font-bold text-white hover:bg-[#19483D] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MdSave size={18} />
            {saving ? "Zapisywanie..." : "Zapisz urządzenie"}
          </button>
        </div>
      </form>
    </div>
  );
}

function EnergyMappingPanel({
  device,
  onClose,
}: {
  device: EnergyDevice;
  onClose: () => void;
}) {
  const [metrics, setMetrics] = useState<EnergyMetric[]>([]);
  const [mappings, setMappings] = useState<EnergyMapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [entityValues, setEntityValues] = useState<Record<string, string>>({});

  const loadMappings = useCallback(async () => {
    setLoading(true);

    try {
      const result = (await getEnergyEntityMappings(
        device.id,
      )) as MappingsResult;

      if (!result.success) {
        toast.error(result.error ?? "Nie udało się pobrać mapowań.");
        return;
      }

      const nextMetrics = result.metrics ?? [];
      const nextMappings = result.mappings ?? [];

      setMetrics(nextMetrics);
      setMappings(nextMappings);

      setEntityValues(
        Object.fromEntries(
          nextMetrics.map((metric) => [
            metric.key,
            nextMappings.find((mapping) => mapping.metricKey === metric.key)
              ?.entityId ?? "",
          ]),
        ),
      );
    } catch {
      toast.error("Wystąpił błąd podczas pobierania mapowań.");
    } finally {
      setLoading(false);
    }
  }, [device.id]);

  useEffect(() => {
    void loadMappings();
  }, [loadMappings]);

  async function handleSave(metric: EnergyMetric) {
    const entityId = (entityValues[metric.key] ?? "").trim();

    if (!entityId) {
      toast.error("Wprowadź identyfikator encji.");
      return;
    }

    setSavingKey(metric.key);

    try {
      const result = await saveEnergyEntityMapping({
        deviceId: device.id,
        metricKey: metric.key,
        entityId,
      });

      if (!result.success) {
        toast.error(result.error ?? "Nie udało się zapisać mapowania.");
        return;
      }

      toast.success("Mapowanie zostało zapisane.");
      await loadMappings();
    } catch {
      toast.error("Wystąpił błąd podczas zapisywania mapowania.");
    } finally {
      setSavingKey(null);
    }
  }

  async function handleDelete(mapping: EnergyMapping) {
    const confirmed = window.confirm(
      `Usunąć przypisanie encji ${mapping.entityId}?`,
    );

    if (!confirmed) return;

    setDeletingId(mapping.id);

    try {
      const result = await deleteEnergyEntityMapping(mapping.id);

      if (!result.success) {
        toast.error(result.error ?? "Nie udało się usunąć mapowania.");
        return;
      }

      toast.success("Mapowanie zostało usunięte.");
      await loadMappings();
    } catch {
      toast.error("Wystąpił błąd podczas usuwania mapowania.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="rounded-2xl border border-[#B7CFC2] bg-[#FEFEFA] p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-extrabold text-[#19483D]">
            Mapowanie encji Home Assistant
          </h3>

          <p className="mt-1 text-sm text-[#839087]">
            {device.name} · {categoryLabels[device.category]}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border border-[#DCE4D9] px-4 py-2 text-sm font-bold text-[#718078] hover:bg-[#F5F6EE]"
        >
          Zamknij
        </button>
      </div>

      <div className="mt-4 rounded-xl bg-[#F5F6EE] p-4">
        <p className="text-sm font-bold text-[#19483D]">
          Jak znaleźć identyfikator encji?
        </p>

        <p className="mt-1 text-sm leading-6 text-[#839087]">
          W Home Assistant otwórz Narzędzia deweloperskie → Stany. Skopiuj
          identyfikator encji, np.{" "}
          <code className="rounded bg-white px-1.5 py-0.5 text-[var(--greenText)]">
            sensor.energy_today
          </code>
          . Wprowadź go przy odpowiednim parametrze.
        </p>
      </div>

      {loading ? (
        <p className="mt-5 text-sm text-[#839087]">Ładowanie parametrów...</p>
      ) : (
        <div className="mt-5 space-y-4">
          {metrics.map((metric) => {
            const mapping = mappings.find(
              (item) => item.metricKey === metric.key,
            );

            return (
              <div
                key={metric.key}
                className="rounded-xl border border-[#DCE4D9] p-4"
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-bold text-[#19483D]">{metric.label}</p>

                    <p className="mt-1 text-sm text-[#839087]">
                      {metric.description}
                    </p>
                  </div>

                  <span className="w-fit rounded-full bg-[#E2F0EB] px-3 py-1 text-xs font-bold text-[var(--greenText)]">
                    {metric.unit}
                  </span>
                </div>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={entityValues[metric.key] ?? ""}
                    onChange={(event) =>
                      setEntityValues((current) => ({
                        ...current,
                        [metric.key]: event.target.value,
                      }))
                    }
                    placeholder="Np. sensor.energy_today"
                    maxLength={255}
                    className="min-w-0 flex-1 rounded-xl border border-[#DCE4D9] bg-[#FEFEFA] px-4 py-3 text-sm text-[#263C35] outline-none focus:border-[var(--greenText)]"
                  />

                  <button
                    type="button"
                    onClick={() => handleSave(metric)}
                    disabled={savingKey === metric.key}
                    className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--greenText)] px-4 py-3 text-sm font-bold text-white hover:bg-[#19483D] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <MdSave size={18} />
                    {savingKey === metric.key
                      ? "Zapisywanie..."
                      : mapping
                        ? "Zapisz"
                        : "Przypisz"}
                  </button>
                </div>

                {mapping && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#E2F0EB] px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-xs text-[#718078]">
                        Aktualnie przypisana encja
                      </p>

                      <p className="mt-1 break-all font-mono text-sm font-semibold text-[var(--greenText)]">
                        {mapping.entityId}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(mapping)}
                      disabled={deletingId === mapping.id}
                      className="cursor-pointer rounded-lg px-3 py-2 text-xs font-bold text-[#A34F42] hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {deletingId === mapping.id ? "Usuwanie..." : "Usuń"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {metrics.length === 0 && (
            <p className="rounded-xl bg-[#F5F6EE] p-4 text-sm text-[#839087]">
              Brak zdefiniowanych parametrów dla tego urządzenia.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
