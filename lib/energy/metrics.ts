export type EnergyMetricCategory = "SOLAR" | "HEATING";

export type EnergyMetricDefinition = {
  key: string;
  category: EnergyMetricCategory;
  label: string;
  description: string;
  unit: string;
};

export const ENERGY_METRICS: EnergyMetricDefinition[] = [
  // Fotowoltaika
  {
    key: "energy_produced_today",
    category: "SOLAR",
    label: "Energia wyprodukowana dzisiaj",
    description: "Całkowita energia wyprodukowana w bieżącym dniu",
    unit: "kWh",
  },
  {
    key: "energy_produced_total",
    category: "SOLAR",
    label: "Energia wyprodukowana łącznie",
    description: "Całkowita energia wyprodukowana przez instalację",
    unit: "kWh",
  },
  {
    key: "current_power",
    category: "SOLAR",
    label: "Aktualna moc",
    description: "Aktualna moc generowana przez instalację",
    unit: "W",
  },

  // Ogrzewanie
  {
    key: "flow_temperature",
    category: "HEATING",
    label: "Temperatura zasilania",
    description: "Temperatura wody na zasilaniu instalacji",
    unit: "°C",
  },
  {
    key: "return_temperature",
    category: "HEATING",
    label: "Temperatura powrotu",
    description: "Temperatura wody wracającej do urządzenia",
    unit: "°C",
  },
  {
    key: "outside_temperature",
    category: "HEATING",
    label: "Temperatura zewnętrzna",
    description: "Temperatura powietrza na zewnątrz",
    unit: "°C",
  },
];

export function getEnergyMetrics(category: EnergyMetricCategory) {
  return ENERGY_METRICS.filter((metric) => metric.category === category);
}

export function getEnergyMetric(category: EnergyMetricCategory, key: string) {
  return ENERGY_METRICS.find(
    (metric) => metric.category === category && metric.key === key,
  );
}
