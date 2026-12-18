"use client";

import { useState, type FormEvent } from "react";
import { MdClose, MdSave } from "react-icons/md";

import {
  createSecurityDevice,
  saveSecurityEntityMapping,
} from "@/app/(app)/bezpieczenstwo/actions";

type DeviceType =
  | "SMOKE"
  | "GAS"
  | "CO"
  | "WATER"
  | "MOTION"
  | "DOOR"
  | "OTHER";

type Props = {
  onClose: () => void;
  onCreated: () => void;
};

const deviceTypes: { value: DeviceType; label: string }[] = [
  { value: "SMOKE", label: "Czujnik dymu" },
  { value: "GAS", label: "Czujnik gazu" },
  { value: "CO", label: "Czujnik tlenku węgla" },
  { value: "WATER", label: "Czujnik zalania" },
  { value: "MOTION", label: "Czujnik ruchu" },
  { value: "DOOR", label: "Czujnik otwarcia drzwi" },
  { value: "OTHER", label: "Inne urządzenie" },
];

const detectionTypes: Partial<Record<DeviceType, string>> = {
  SMOKE: "SMOKE_DETECTED",
  GAS: "GAS_DETECTED",
  CO: "CO_DETECTED",
  WATER: "WATER_DETECTED",
  MOTION: "MOTION_DETECTED",
  DOOR: "DOOR_OPEN",
};

const inputClassName =
  "mt-1.5 w-full rounded-xl border border-[#DCE4D9] bg-white px-3.5 py-3 text-sm text-[#263C35] outline-none transition focus:border-[#287969] focus:ring-2 focus:ring-[#287969]/10";

export default function SecurityDeviceModal({ onClose, onCreated }: Props) {
  const [name, setName] = useState("");
  const [type, setType] = useState<DeviceType>("SMOKE");
  const [location, setLocation] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [model, setModel] = useState("");
  const [source, setSource] = useState<"MANUAL" | "HOME_ASSISTANT">(
    "HOME_ASSISTANT",
  );

  const [detectionEntity, setDetectionEntity] = useState("");
  const [batteryEntity, setBatteryEntity] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError(null);

    try {
      const result = await createSecurityDevice({
        name,
        type,
        location,
        manufacturer,
        model,
        source,
      });

      if (!result.success || !result.deviceId) {
        setError(result.error ?? "Nie udało się dodać urządzenia.");
        return;
      }

      if (source === "HOME_ASSISTANT") {
        const measurementType = detectionTypes[type];

        if (detectionEntity.trim() && measurementType) {
          const mappingResult = await saveSecurityEntityMapping({
            deviceId: result.deviceId,
            measurementType: measurementType as
              | "SMOKE_DETECTED"
              | "GAS_DETECTED"
              | "CO_DETECTED"
              | "WATER_DETECTED"
              | "MOTION_DETECTED"
              | "DOOR_OPEN",
            entityId: detectionEntity.trim(),
            unit: null,
          });

          if (!mappingResult.success) {
            setError(
              `Urządzenie dodano, ale nie udało się zapisać encji wykrywania: ${
                mappingResult.error ?? "Nieznany błąd."
              }`,
            );
            onCreated();
            return;
          }
        }

        if (batteryEntity.trim()) {
          const batteryResult = await saveSecurityEntityMapping({
            deviceId: result.deviceId,
            measurementType: "BATTERY_STATUS",
            entityId: batteryEntity.trim(),
            unit: null,
          });

          if (!batteryResult.success) {
            setError(
              `Urządzenie dodano, ale nie udało się zapisać encji baterii: ${
                batteryResult.error ?? "Nieznany błąd."
              }`,
            );
            onCreated();
            return;
          }
        }
      }

      onCreated();
      onClose();
    } catch (error) {
      console.error("SecurityDeviceModal error:", error);
      setError("Wystąpił nieoczekiwany błąd podczas zapisywania.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-[#19483D]/40 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="security-device-title"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 shadow-xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="security-device-title"
              className="text-2xl font-extrabold text-[#19483D]"
            >
              Dodaj urządzenie
            </h2>
            <p className="mt-2 text-sm text-[#839087]">
              Dodaj czujnik do systemu bezpieczeństwa.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Zamknij"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#839087] transition hover:bg-[#F5F6EE] hover:text-[#19483D] disabled:cursor-not-allowed"
          >
            <MdClose size={22} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-sm font-semibold text-[#263C35]">
              Nazwa urządzenia
            </label>
            <input
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="np. Czujnik dymu"
              className={inputClassName}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-semibold text-[#263C35]">
                Typ urządzenia
              </label>
              <select
                value={type}
                onChange={(event) => setType(event.target.value as DeviceType)}
                className={inputClassName}
              >
                {deviceTypes.map((deviceType) => (
                  <option key={deviceType.value} value={deviceType.value}>
                    {deviceType.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-semibold text-[#263C35]">
                Lokalizacja
              </label>
              <input
                required
                minLength={2}
                maxLength={100}
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="np. Kuchnia"
                className={inputClassName}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-semibold text-[#263C35]">
                Producent
                <span className="ml-1 font-normal text-[#839087]">
                  (opcjonalnie)
                </span>
              </label>
              <input
                maxLength={80}
                value={manufacturer}
                onChange={(event) => setManufacturer(event.target.value)}
                placeholder="np. Spacetronik"
                className={inputClassName}
              />
            </div>

            <div>
              <label className="text-sm font-semibold text-[#263C35]">
                Model
                <span className="ml-1 font-normal text-[#839087]">
                  (opcjonalnie)
                </span>
              </label>
              <input
                maxLength={80}
                value={model}
                onChange={(event) => setModel(event.target.value)}
                placeholder="Model urządzenia"
                className={inputClassName}
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold text-[#263C35]">
              Źródło danych
            </label>
            <select
              value={source}
              onChange={(event) =>
                setSource(event.target.value as "MANUAL" | "HOME_ASSISTANT")
              }
              className={inputClassName}
            >
              <option value="HOME_ASSISTANT">Home Assistant</option>
              <option value="MANUAL">Ręczne</option>
            </select>
          </div>

          {source === "HOME_ASSISTANT" && (
            <div className="space-y-4 rounded-2xl border border-[#DCE4D9] bg-[#F5F6EE] p-4">
              <div>
                <h3 className="font-bold text-[#19483D]">
                  Mapowanie encji Home Assistant
                </h3>
                <p className="mt-1 text-xs leading-5 text-[#839087]">
                  Wpisz identyfikatory encji z Home Assistant. Możesz
                  skonfigurować je również później.
                </p>
              </div>

              {detectionTypes[type] && (
                <div>
                  <label className="text-sm font-semibold text-[#263C35]">
                    Encja wykrywania
                  </label>
                  <input
                    value={detectionEntity}
                    onChange={(event) => setDetectionEntity(event.target.value)}
                    placeholder="binary_sensor.nazwa_encji"
                    className={inputClassName}
                  />
                </div>
              )}

              <div>
                <label className="text-sm font-semibold text-[#263C35]">
                  Encja stanu baterii
                </label>
                <input
                  value={batteryEntity}
                  onChange={(event) => setBatteryEntity(event.target.value)}
                  placeholder="sensor.nazwa_baterii"
                  className={inputClassName}
                />
              </div>

              <p className="text-xs leading-5 text-[#839087]">
                Dla encji binarnych i tekstowych jednostka pozostaje pusta. Home
                Assistant nie musi być teraz uruchomiony.
              </p>
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-[#FBE9E5] p-3 text-sm text-[#B34D3D]">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="cursor-pointer rounded-xl border border-[#DCE4D9] px-5 py-3 text-sm font-bold text-[#52645A] transition hover:bg-[#F5F6EE] disabled:cursor-not-allowed"
            >
              Anuluj
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--greenText)] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#19483D] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <MdSave size={19} />
              {saving ? "Zapisywanie..." : "Zapisz urządzenie"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
